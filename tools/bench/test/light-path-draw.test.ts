// Lane n-path S2 (train 4; brief Decision 4): the light path drawn by the real CourseStage on the engine's null device (Node,
// no GPU). One mesh and one draw call a lap; the lamps move by the texture offset of the stage's clock, never by new
// geometry; the vertex colours are rewritten only by setNext and by a change of the setting; `course.lightPath` Off / Next
// gates / Whole lap live; the chevrons draw only when `course.arrows` is on or the light path is off; the editor lights all.
import { describe, expect, it } from 'vitest';
import { AppBase, AppOptions, RenderComponentSystem } from '../../../apps/fly/node_modules/playcanvas/build/playcanvas/src/index.js';
import { NullGraphicsDevice } from '../../../apps/fly/node_modules/playcanvas/build/playcanvas/src/platform/graphics/null/null-graphics-device.js';
import { freeSpace, generateCourse } from '@gsfpv/tracks';
import { CourseStage } from '../../../apps/fly/src/course/view';
import type { CoursePrefs } from '../../../apps/fly/src/course/view';
import { CourseRun } from '../../../apps/fly/src/course/run';
import { lampOffset, LIGHT_FAR, LIGHT_FLOWN } from '../../../apps/fly/src/course/light-path-geom';
import { IDENTITY, SPAWN_A, threeRooms } from '../../../packages/tracks/test/worlds';

type Ent = { name: string; enabled: boolean; children: Ent[]; render?: { meshInstances: { mesh: unknown }[] } };

class FakePrefs implements CoursePrefs {
    readonly v = new Map<string, unknown>();
    private readonly cbs: ((c: { id: string }) => void)[] = [];
    get<T = unknown>(id: string): T { return this.v.get(id) as T; }
    set(id: string, value: unknown): void { this.v.set(id, value); for (const cb of this.cbs) cb({ id }); }
    onChange(cb: (c: { id: string }) => void): () => void { this.cbs.push(cb); return () => { this.cbs.splice(this.cbs.indexOf(cb), 1); }; }
}

function stageOf(prefs: FakePrefs): { stage: CourseStage; app: AppBase } {
    const canvas = { width: 16, height: 16, clientWidth: 16, clientHeight: 16, getBoundingClientRect: () => ({ width: 16, height: 16, left: 0, top: 0 }), addEventListener() {}, removeEventListener() {}, style: {} };
    const device = new NullGraphicsDevice(canvas as never, {});
    const app = new AppBase(canvas as never);
    const opts = new AppOptions();
    opts.graphicsDevice = device;
    opts.componentSystems = [RenderComponentSystem];
    app.init(opts);
    return { stage: new CourseStage({ app, device } as never, prefs), app };
}

function find(e: Ent, name: string, out: Ent[] = []): Ent[] {
    if (e.name === name) out.push(e);
    for (const c of e.children) find(c, name, out);
    return out;
}

const walls = threeRooms();
const course = generateCourse(freeSpace(walls, { spawn: SPAWN_A }), walls, { seed: 7, scene: { id: '39e63ce9', version: 1 }, transform: IDENTITY });

describe('n-path S2: the light path on the stage', () => {
    it('draws one mesh in one draw call a lap, by default, with no chevrons', () => {
        const prefs = new FakePrefs();
        const { stage, app } = stageOf(prefs);
        const run = new CourseRun(course, { s: 1, t: [0, 0, 0] });
        stage.show(run.gates);
        stage.setNext(0, run.path, true);
        const root = app.root as unknown as Ent;
        const ribbons = find(root, 'course-light-path');
        expect(ribbons.length).toBe(1);
        expect(ribbons[0]!.render!.meshInstances.length).toBe(1);
        expect(stage.pathLook).toMatchObject({ mode: 'lap', drawn: true, drawCalls: 1 });
        expect(stage.pathLook.points).toBeGreaterThan(10);
        expect(stage.look.path?.drawn).toBe(true);
        expect(find(root, 'course-chevron').length).toBe(0);
        // whole lap: every leg lit (next two full, the rest a third or a fifth)
        expect(stage.pathLook.lit).toBe(run.gates.length);
        expect(LIGHT_FAR).toBeGreaterThan(LIGHT_FLOWN);
        stage.dispose();
    });

    it('S4: follows a gate moved in the editor (show + setNext without a plate, as course.ts showEd does): rebuilt, moved the same way', () => {
        const prefs = new FakePrefs();
        const { stage } = stageOf(prefs);
        const run = new CourseRun(course, { s: 1, t: [0, 0, 0] });
        stage.show(run.gates);
        stage.setNext(1, run.path, true, false);
        const builds = stage.pathLook.builds;
        expect(builds).toBeGreaterThan(0);
        const flat = (p: readonly number[], q: readonly number[]): number => Math.hypot(p[0]! - q[0]!, p[2]! - q[2]!);
        const g1 = run.gates[1]!.pos;
        expect(flat(stage.pathLook.gateAt[1]!, g1)).toBeLessThan(0.3); // the ribbon runs under gate 1
        const to: [number, number, number] = [g1[0] + 3, g1[1], g1[2]];
        const moved = run.gates.map((g, i) => (i === 1 ? { ...g, pos: to } : g));
        stage.show(moved);
        stage.setNext(1, run.path, true, false);
        expect(stage.pathLook.builds).toBe(builds + 1);
        expect(stage.pathLook.drawn).toBe(true);
        expect(flat(stage.pathLook.gateAt[1]!, to)).toBeLessThan(0.3); // and under its new place
        stage.dispose();
    });

    it('moves the lamps by the clock only: same mesh, colours written by setNext alone', () => {
        const prefs = new FakePrefs();
        const { stage, app } = stageOf(prefs);
        const run = new CourseRun(course, { s: 1, t: [0, 0, 0] });
        stage.show(run.gates);
        stage.setNext(0, run.path, true);
        const root = app.root as unknown as Ent;
        const mesh = find(root, 'course-light-path')[0]!.render!.meshInstances[0]!.mesh;
        const writes = stage.pathLook.colourWrites;
        app.fire('update', 0.1);
        app.fire('update', 0.1);
        expect(stage.pathLook.offset).toBeCloseTo(lampOffset(0.2), 6);
        expect(stage.pathLook.colourWrites).toBe(writes);
        app.fire('update', 0.05);
        expect(stage.pathLook.offset).toBeCloseTo(lampOffset(0.25), 6);
        stage.setNext(1, run.path, true);
        expect(stage.pathLook.colourWrites).toBe(writes + 1);
        expect(find(root, 'course-light-path')[0]!.render!.meshInstances[0]!.mesh).toBe(mesh);
        stage.hide();
        expect(find(root, 'course-light-path').length).toBe(0);
        expect(stage.pathLook.drawn).toBe(false);
        // the clock is off with the course: no tick moves a gone ribbon
        const off = stage.pathLook.offset;
        app.fire('update', 0.1);
        expect(stage.pathLook.offset).toBe(off);
        stage.dispose();
    });

    it('follows course.lightPath and course.arrows live', () => {
        const prefs = new FakePrefs();
        const { stage, app } = stageOf(prefs);
        const run = new CourseRun(course, { s: 1, t: [0, 0, 0] });
        const root = app.root as unknown as Ent;
        stage.show(run.gates);
        stage.setNext(1, run.path, true);
        prefs.set('course.lightPath', 'next');
        expect(stage.pathLook).toMatchObject({ mode: 'next', drawn: true, lit: 2 });
        expect(find(root, 'course-chevron').length).toBe(0);
        prefs.set('course.lightPath', 'off');
        expect(stage.pathLook.drawn).toBe(false);
        expect(find(root, 'course-light-path')[0]?.enabled ?? false).toBe(false);
        expect(find(root, 'course-chevron').length).toBeGreaterThan(0);
        prefs.set('course.lightPath', 'lap');
        expect(stage.pathLook).toMatchObject({ mode: 'lap', drawn: true, lit: run.gates.length });
        expect(find(root, 'course-chevron').length).toBe(0);
        prefs.set('course.arrows', true);
        expect(find(root, 'course-chevron').length).toBeGreaterThan(0);
        expect(stage.pathLook.drawn).toBe(true);
        stage.dispose();
    });

    it('the editor (no plate) lights every leg and follows a moved gate', () => {
        const prefs = new FakePrefs();
        prefs.v.set('course.lightPath', 'next');
        const { stage, app } = stageOf(prefs);
        const run = new CourseRun(course, { s: 1, t: [0, 0, 0] });
        stage.show(run.gates);
        stage.setNext(2, run.path, true, false);
        expect(stage.pathLook.lit).toBe(run.gates.length);
        const first = stage.pathLook.points;
        // a gate moved far: the editor shows the course again, the ribbon is rebuilt along it
        const moved = run.gates.map((g, i) => (i === 1 ? { ...g, pos: [g.pos[0] + 40, g.pos[1], g.pos[2]] as [number, number, number] } : g));
        stage.show(moved);
        stage.setNext(2, run.path, true, false);
        expect(stage.pathLook.drawn).toBe(true);
        expect(stage.pathLook.points).toBeGreaterThan(first);
        expect(find(app.root as unknown as Ent, 'course-light-path').length).toBe(1);
        stage.dispose();
    });
});
