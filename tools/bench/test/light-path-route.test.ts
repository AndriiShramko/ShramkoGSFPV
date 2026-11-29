// Lane n-route2 S5 (the seam of n-path and n-route): the light path draws the course's OWN route, the line gen-quality
// measured (route-measure.ts measureRoute: route(routeGates, courseRouteLimits(track, level, craft), walls)): a generated
// course by the level it was laid at (not the pilot's course.level of now), by its limits for the flight's craft, pushed off
// the scan's walls. A course the generator did not lay (no level in it) still follows course.level.
// NEG: on the S4 commit the stage ignores the course and draws the 'pro' course by the setting's beginner limits, no walls.
import { describe, expect, it } from 'vitest';
import { AppBase, AppOptions, RenderComponentSystem } from '../../../apps/fly/node_modules/playcanvas/build/playcanvas/src/index.js';
import { NullGraphicsDevice } from '../../../apps/fly/node_modules/playcanvas/build/playcanvas/src/platform/graphics/null/null-graphics-device.js';
import { LEVEL_TABLE, TURN_TOL_DEG, courseRouteLimits, planCourse, route, routeGates } from '@gsfpv/tracks';
import type { CourseRequest, PlanInput, Vec3 } from '@gsfpv/tracks';
import { CourseStage } from '../../../apps/fly/src/course/view';
import type { CoursePrefs } from '../../../apps/fly/src/course/view';
import { CourseRun } from '../../../apps/fly/src/course/run';
import { IDENTITY } from '../../../packages/tracks/test/worlds';
import { ROOM_IN, scannedRoom } from '../../../packages/tracks/test/scan-worlds';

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

describe('n-route2 S5: the light path draws the course route', () => {
    it('a pro course shown while course.level is beginner: drawn by pro, its own limits, off the walls; the setting does not redraw it', () => {
        const walls = scannedRoom();
        const at: Vec3 = [(ROOM_IN[0][0] + ROOM_IN[1][0]) / 2, 1.5, (ROOM_IN[0][2] + ROOM_IN[1][2]) / 2];
        const request: CourseRequest = { seed: 1, level: 'pro', spread: 'compact', anyQuality: false, anchor: at, generation: 3, forbid: 'none' };
        const input: PlanInput = { walls, transform: IDENTITY, spawn: at, scene: { id: 'abcdef12', version: 1 }, created: '2026-11-29T00:00:00.000Z', craftRadiusM: 0.18, request, elements: true, density: null };
        const r = planCourse(input);
        expect(r.ok).toBe(true);
        if (!r.ok) return;
        const track = r.track;
        const closed = track.laps > 1;
        const prefs = new FakePrefs();
        prefs.set('course.level', 'beginner');
        const stage = stageOf(prefs);
        const run = new CourseRun(track, { s: 1, t: [0, 0, 0] });
        stage.show(run.gates, [], undefined, undefined, { track, craftRadiusM: 0.18, walls: { col: walls, transform: IDENTITY } });
        stage.setNext(0, run.path, closed);
        const look = stage.pathLook;
        expect(look.drawn).toBe(true);
        expect(look.level).toBe('pro');
        expect(look.walls).toBe(true);
        // the very line gen-quality measured: same limits, same walls, same largest turn
        const limits = courseRouteLimits(track, 'pro', 1, closed);
        const measured = route(routeGates(track, IDENTITY), limits, { col: walls, transform: IDENTITY });
        expect(look.limitRadiusM).toBe(limits.minRadiusM);
        const maxTurn = Math.round(Math.max(...measured.legs.map((l) => l.turnDeg)) * 100) / 100;
        expect(look.maxTurnDeg).toBe(maxTurn);
        expect(look.feasible).toBe(true);
        expect(look.maxTurnDeg).toBeLessThanOrEqual(LEVEL_TABLE.pro.maxTurnDeg + TURN_TOL_DEG);
        // the pilot's course.level is the NEXT course's level: it does not redraw this one by other numbers
        const builds = look.builds;
        prefs.set('course.level', 'medium');
        expect(look.builds).toBe(builds);
        expect(look.level).toBe('pro');
        stage.dispose();
    }, 240_000);

    it('a course with no level of its own (hand-made, no generator) follows course.level, live', () => {
        const track = { id: 'my-course', gates: [], laps: 2 } as never;
        const g = (x: number, z: number, yaw: number) => ({ id: `g${x}${z}`, kind: 'gate', pos: [x, 1.5, z] as Vec3, quat: [0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2)] as [number, number, number, number], shape: { kind: 'ring' as const, diameter: 1.5, tube: 0.1 } });
        const gates = [g(0, 0, 0), g(-10, -20, Math.PI / 2), g(-20, 0, Math.PI), g(-10, 20, -Math.PI / 2)] as never[];
        const prefs = new FakePrefs();
        prefs.set('course.level', 'beginner');
        const stage = stageOf(prefs);
        stage.show(gates, [], undefined, undefined, { track, craftRadiusM: 0.18, walls: null });
        stage.setNext(0, [], true);
        expect(stage.pathLook.level).toBe('beginner');
        const builds = stage.pathLook.builds;
        prefs.set('course.level', 'pro');
        expect(stage.pathLook.level).toBe('pro');
        expect(stage.pathLook.builds).toBe(builds + 1);
        stage.dispose();
    });
});
