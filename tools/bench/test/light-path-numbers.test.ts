// Lane n-path S3 (train 4; brief Decision 6: "from the overview only 11 of 31 gates carry a number: every gate's number must
// be found"). In the editor a gate whose big label numberSpots drops gets a small number riding the light path just before it
// (pathNumberSpots); in flight the gate after the next shows its number small on the light path (CourseStage look.pathNumber).
import { describe, expect, it, vi } from 'vitest';
import { AppBase, AppOptions, RenderComponentSystem } from '../../../apps/fly/node_modules/playcanvas/build/playcanvas/src/index.js';
import { NullGraphicsDevice } from '../../../apps/fly/node_modules/playcanvas/build/playcanvas/src/platform/graphics/null/null-graphics-device.js';
import { freeSpace, generateCourse } from '@gsfpv/tracks';
import {
    labelPoint, LABEL_BOX_PX, numberSpots, pathNumberPoints, pathNumberSpots, SMALL_BOX_PX, SMALL_NUDGE_RINGS,
    type Box, type NumberPoint, type NumberSpot
} from '../../../apps/fly/src/course/editor/parts/gate-numbers';
import { approachPoint, GROUND_GAP_M, LOWER_SHARE } from '../../../apps/fly/src/course/light-path-geom';
import { afterNext, CourseStage } from '../../../apps/fly/src/course/view';
import type { CoursePrefs } from '../../../apps/fly/src/course/view';
import { CourseRun } from '../../../apps/fly/src/course/run';
import { IDENTITY, SPAWN_A, threeRooms } from '../../../packages/tracks/test/worlds';

vi.mock('../../../apps/fly/src/i18n', () => ({ t: (k: string) => k }));

type V3 = [number, number, number];
type Q = [number, number, number, number];

// ---- a 31-gate course seen from the editor's overview (1536 x 730, the top bar blocked), like the eye-editor's ----
const W = 1536;
const H = 730;
const BLOCKED: Box[] = [[0, 0, W, 44]];
const N = 31;

/** a figure-eight lap of 31 gates, each turned to fly along the lap; quat [w, x, y, z] about +y */
function course31(): { pos: V3; quat: Q; opening: number }[] {
    const out: { pos: V3; quat: Q; opening: number }[] = [];
    for (let i = 0; i < N; i++) {
        const t = (2 * Math.PI * i) / N;
        const pos: V3 = [26 * Math.sin(t), 1.6 + 0.6 * Math.sin(3 * t), 16 * Math.sin(2 * t)];
        const tan: V3 = [26 * Math.cos(t), 0, 32 * Math.cos(2 * t)];
        // the crossing direction is -(q * +z): +z turned to -tangent
        const a = Math.atan2(-tan[0], -tan[2]);
        out.push({ pos, quat: [Math.cos(a / 2), 0, Math.sin(a / 2), 0], opening: 1.5 });
    }
    return out;
}

/** a pinhole camera high over the course, looking down at it */
function camera(eye: V3, at: V3, fovDeg: number): (p: V3) => [number, number, number] | null {
    const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
    const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const norm = (a: V3): V3 => { const l = Math.sqrt(dot(a, a)); return [a[0] / l, a[1] / l, a[2] / l]; };
    const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const f = norm(sub(at, eye));
    const r = norm(cross(f, [0, 1, 0]));
    const u = cross(r, f);
    const focal = H / 2 / Math.tan((fovDeg * Math.PI) / 360);
    return (p) => {
        const v = sub(p, eye);
        const d = dot(v, f);
        return d > 0 ? [W / 2 + (focal * dot(v, r)) / d, H / 2 - (focal * dot(v, u)) / d, d] : null;
    };
}

function overview(): { big: NumberSpot[]; small: NumberSpot[]; cands: (NumberPoint | null)[][] } {
    const project = camera([0, 120, -135], [0, 0, 0], 50);
    const gates = course31();
    const points = gates.map((g, i): NumberPoint | null => {
        const q = project(labelPoint(g.pos, g.opening));
        return q ? { n: i + 1, x: q[0], y: q[1], depth: q[2] } : null;
    });
    const big = numberSpots(points, W, H, BLOCKED);
    const cands = gates.map((g) => pathNumberPoints(g, () => 0).map((p, k): NumberPoint | null => {
        const q = project(p);
        return q ? { n: k, x: q[0], y: q[1], depth: q[2] } : null;
    }));
    return { big, small: pathNumberSpots(cands, big, W, H, BLOCKED), cands };
}

describe('n-path S3: every gate keeps its number', () => {
    it('31 gates from the overview: the big labels drop some, the light path carries the rest, 31 numbers, none over another', () => {
        const { big, small, cands } = overview();
        // the owner's complaint reproduced: the big labels alone leave gates without a number
        expect(big.length).toBeLessThanOrEqual(15); // 13 of 31 here; the eye job saw 11 of 31
        expect(big.length + small.length).toBe(N);
        const all = [...big.map((s) => ({ ...s, box: LABEL_BOX_PX })), ...small.map((s) => ({ ...s, box: SMALL_BOX_PX }))];
        expect(new Set(all.map((s) => s.n)).size).toBe(N);
        for (const a of all) {
            // inside the view and off the top bar
            expect(a.x - a.box / 2).toBeGreaterThanOrEqual(0);
            expect(a.x + a.box / 2).toBeLessThanOrEqual(W);
            expect(a.y - a.box / 2).toBeGreaterThanOrEqual(44);
            expect(a.y + a.box / 2).toBeLessThanOrEqual(H);
            for (const b of all) {
                if (a === b) continue;
                const gap = (a.box + b.box) / 2;
                expect(Math.abs(a.x - b.x) < gap && Math.abs(a.y - b.y) < gap, `labels ${a.n} and ${b.n} overlap`).toBe(false);
            }
        }
        // each small number stands on (or a few boxes off) one of its own gate's path points
        for (const s of small) {
            const near = cands[s.n - 1]!.filter((p): p is NumberPoint => p !== null)
                .map((p) => Math.max(Math.abs(p.x - s.x), Math.abs(p.y - s.y)));
            expect(Math.min(...near)).toBeLessThanOrEqual(SMALL_NUDGE_RINGS * SMALL_BOX_PX + 1e-6);
        }
    });

    it('a gate that keeps its big label gets no small number; a gate behind the eye gets none', () => {
        const big: NumberSpot[] = [{ n: 1, x: 100, y: 100 }];
        const p = (x: number, y: number): NumberPoint => ({ n: 0, x, y, depth: 5 });
        const small = pathNumberSpots([[p(300, 300)], [p(400, 400)], [null, { n: 0, x: 500, y: 500, depth: -1 }]], big, W, H);
        expect(small).toEqual([{ n: 2, x: 400, y: 400 }]);
    });

    it('the path points lie on the gate\'s lead-in, before it, lowered as the ribbon, over the ground', () => {
        const g = course31()[5]!;
        const pts = pathNumberPoints(g, () => null);
        const tan = [26 * Math.cos((2 * Math.PI * 5) / N), 32 * Math.cos((4 * Math.PI * 5) / N)];
        for (const q of pts) {
            // before the gate: against the flight direction
            expect((q[0] - g.pos[0]) * tan[0]! + (q[2] - g.pos[2]) * tan[1]!).toBeLessThan(0);
            expect(q[1]).toBeCloseTo(g.pos[1] - LOWER_SHARE * g.opening, 6);
        }
        const high = pathNumberPoints(g, () => g.pos[1] - 0.2);
        for (const q of high) expect(q[1]).toBeCloseTo(g.pos[1] - 0.2 + GROUND_GAP_M, 6);
        expect(approachPoint({ pos: [0, 2, 0], normal: [0, 0, -1], openingM: 2 }, 3, null)).toEqual([0, 2 - LOWER_SHARE * 2, 3]);
    });
});

// ---- in flight: the gate after the next shows its number on the light path ----
class FakePrefs implements CoursePrefs {
    readonly v = new Map<string, unknown>();
    private readonly cbs: ((c: { id: string }) => void)[] = [];
    get<T = unknown>(id: string): T { return this.v.get(id) as T; }
    set(id: string, value: unknown): void { this.v.set(id, value); for (const cb of this.cbs) cb({ id }); }
    onChange(cb: (c: { id: string }) => void): () => void { this.cbs.push(cb); return () => { this.cbs.splice(this.cbs.indexOf(cb), 1); }; }
}

function stageOf(prefs: FakePrefs): CourseStage {
    const canvas = { width: 16, height: 16, clientWidth: 16, clientHeight: 16, getBoundingClientRect: () => ({ width: 16, height: 16, left: 0, top: 0 }), addEventListener() {}, removeEventListener() {}, style: {} };
    const device = new NullGraphicsDevice(canvas as never, {});
    const app = new AppBase(canvas as never);
    const opts = new AppOptions();
    opts.graphicsDevice = device;
    opts.componentSystems = [RenderComponentSystem];
    app.init(opts);
    return new CourseStage({ app, device } as never, prefs);
}

describe('n-path S3: the number on the light path in flight', () => {
    it('afterNext: the gate after the next, round a lap, none after an open course\'s last', () => {
        expect(afterNext(0, 5, false)).toBe(1);
        expect(afterNext(4, 5, true)).toBe(0);
        expect(afterNext(4, 5, false)).toBe(-1);
        expect(afterNext(-1, 5, true)).toBe(-1);
        expect(afterNext(0, 1, true)).toBe(-1);
    });

    it('the stage shows it in flight with the path on, not in the editor and not with the path off', () => {
        const walls = threeRooms();
        const course = generateCourse(freeSpace(walls, { spawn: SPAWN_A }), walls, { seed: 7, scene: { id: '39e63ce9', version: 1 }, transform: IDENTITY });
        const prefs = new FakePrefs();
        const stage = stageOf(prefs);
        const run = new CourseRun(course, { s: 1, t: [0, 0, 0] });
        stage.show(run.gates);
        stage.setNext(0, run.path, true);
        expect(stage.look.plate).toBe(0);
        expect(stage.look.pathNumber).toBe(1);
        stage.setNext(2, run.path, true);
        expect(stage.look.pathNumber).toBe(3);
        prefs.set('course.lightPath', 'off');
        expect(stage.look.pathNumber).toBe(-1);
        prefs.set('course.lightPath', 'next');
        expect(stage.look.pathNumber).toBe(3);
        // the editor (no plate): its own labels carry the numbers
        stage.setNext(2, run.path, true, false);
        expect(stage.look.pathNumber).toBe(-1);
        stage.hide();
        expect(stage.look.pathNumber).toBe(-1);
    });
});
