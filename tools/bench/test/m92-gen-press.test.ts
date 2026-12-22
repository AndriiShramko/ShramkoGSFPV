// Lane m92-gen S3 (the owner's message 92: "pressed, and it is generated: the data fits itself to the place"). The worker the
// page runs answers a pilot's press once, in time, each progress step entered once (his reports R-20261221-0001 and 0002: "in a
// circle without end"); the number of gates field; the link of a fitted course; the line that says what was changed; the record
// the report carries.
// NEG: on 79a57eff the worker knew no press (it walked the ladder again and again up to 120 s), the dialog had no field.
import { afterEach, describe, expect, it, vi } from 'vitest';
const held = vi.hoisted(() => {
    const g = globalThis as Record<string, unknown>;
    g.location = { pathname: '/en/', search: '', href: 'http://localhost/en/' };
    g.document ??= { cookie: '', documentElement: { lang: '' } };
    g.self = g.self ?? g;
    return { walls: null as unknown };
});
// the worker rebuilds the walls from the page's octree: here it is given a drawn world instead
vi.mock('@gsfpv/collision', async (original) => {
    const real = await original<typeof import('@gsfpv/collision')>();
    return { ...real, VoxelCollision: function () { return held.walls; } };
});
import { courseLinkId, parseCourseLink, planCourse } from '@gsfpv/tracks';
import type { CourseRequest, TrackFile } from '@gsfpv/tracks';
import { SCHEMA } from '../../../packages/prefs/src/index';
import { dialogModel, type DialogState } from '../../../apps/fly/src/course/generate-dialog';
import { crowdedPocket, FRINGE_MOVED, FRINGE_SPAWN, fringeField } from '../../../packages/tracks/test/scan-worlds';
import en from '../../../packages/i18n/locales/fly/course/en.json';
import es from '../../../packages/i18n/locales/fly/course/es.json';
import pl from '../../../packages/i18n/locales/fly/course/pl.json';
import ru from '../../../packages/i18n/locales/fly/course/ru.json';

type Msg = { t: string; job: number; step?: string; track?: TrackFile | null; plan?: { ok: boolean; reason?: string; changed?: unknown; request?: CourseRequest; near?: unknown; tries?: { how: string }[] }; message?: string };
const LIMIT_MS = 6000;

/** one press as the page sends it; what the worker posted, and how long it took */
async function press(walls: unknown, spawn: readonly number[], request: CourseRequest, keep: TrackFile | null = null): Promise<{ msgs: Msg[]; ms: number }> {
    held.walls = walls;
    const scope = globalThis.self as unknown as { onmessage: (e: { data: unknown }) => void; postMessage: (m: Msg) => void };
    const msgs: Msg[] = [];
    scope.postMessage = (m) => { msgs.push(m); };
    await import('../../../apps/fly/src/course/worker');
    const t0 = performance.now();
    scope.onmessage({
        data: {
            t: 'generate', job: 1, grid: { flip: false, min: [0, 0, 0], res: 0.25, n: [4, 4, 4], leafSize: 4, treeDepth: 1 }, nodes: new Uint32Array(1), leaf: new Uint32Array(0), spawn: [...spawn], seed: request.seed,
            scene: { id: 'abcdef12', version: 1 }, transform: [1, 0, 0, 0], created: '2026-12-21T00:00:00.000Z', elements: true, craftRadiusM: 0.0425, request, keep, press: { limitMs: LIMIT_MS }
        }
    });
    return { msgs, ms: performance.now() - t0 };
}
const ask = (at: readonly [number, number, number], more: Partial<CourseRequest> = {}): CourseRequest => ({ seed: 5, level: 'medium', spread: 'compact', anyQuality: false, generation: 4, anchor: at, ...more });
const stepsOf = (msgs: Msg[]): string[] => msgs.filter((m) => m.t === 'progress').map((m) => m.step!);
const answers = (msgs: Msg[]): Msg[] => msgs.filter((m) => m.t === 'track' || m.t === 'error');
/** a step past the deadline may still run to its end: the watchdog of the page has 5 s over the worker's limit */
const OVER_MS = 5000;

describe('m92-gen S3: a press ends, once, in time', () => {
    it('a press does not wait for a map that is slow to read: the course is laid without it, in time', async () => {
        const { mapWithin, withMap } = await import('../../../apps/fly/src/course/density');
        const { COURSE_WARN_MS, PRESS_LIMIT_MS, PRESS_MAP_MS, PRESS_WORK_MS } = await import('../../../apps/fly/src/course/progress');
        vi.useFakeTimers();
        try {
            let got: unknown = 'waiting';
            void mapWithin(new Promise(() => undefined), PRESS_MAP_MS).then((m) => { got = m; });
            await vi.advanceTimersByTimeAsync(PRESS_MAP_MS - 1);
            expect(got).toBe('waiting');
            await vi.advanceTimersByTimeAsync(1);
            expect(got).toBeNull();
            expect(withMap(ask([1, 1, 1], { forbid: 'mass' }), null).forbid).toBe('none');
            const map = { hash: 'x' } as never;
            expect(await mapWithin(Promise.resolve(map), PRESS_MAP_MS)).toBe(map);
        } finally { vi.useRealTimers(); }
        // the search keeps a real part of the time, and a flying pilot's warning still ends within 20 s of the press
        expect(PRESS_WORK_MS - PRESS_MAP_MS).toBeGreaterThanOrEqual(5000);
        expect(PRESS_LIMIT_MS + COURSE_WARN_MS).toBeLessThan(20_000);
    });

    it('a place that is never free: one answer in time, no step twice, and the answer says so', async () => {
        const { msgs, ms } = await press(crowdedPocket(), [1, 0.6, 1], ask([1, 1, 1], { level: 'pro', gaps: { minM: 10, maxM: 17 } }));
        expect(answers(msgs)).toHaveLength(1);
        expect(ms).toBeLessThan(LIMIT_MS + OVER_MS);
        const steps = stepsOf(msgs);
        expect(steps.length).toBe(new Set(steps).size);
        expect(answers(msgs)[0]!.plan).toMatchObject({ ok: false, reason: 'far', near: null });
        expect(answers(msgs)[0]!.plan!.tries!.length).toBeGreaterThan(0);
    }, 180_000);

    it('a press that waits for the map has its scan read meanwhile: its job lays the same course on it; the parts answer apart', async () => {
        held.walls = fringeField();
        const scope = globalThis.self as unknown as { onmessage: (e: { data: unknown }) => void; postMessage: (m: Msg) => void };
        let msgs: Msg[] = [];
        scope.postMessage = (m) => { msgs.push(m); };
        await import('../../../apps/fly/src/course/worker');
        const grid = { flip: false, min: [0, 0, 0], res: 0.25, n: [4, 4, 4], leafSize: 4, treeDepth: 1 }, none = () => ({ nodes: new Uint32Array(1), leaf: new Uint32Array(0) });
        const send = (work: string, more: object = {}): Msg[] => {
            msgs = [];
            scope.onmessage({ data: { t: 'generate', job: 7, grid, ...none(), spawn: [...FRINGE_MOVED], seed: 5, scene: { id: 'abcdef12', version: 1 }, transform: [1, 0, 0, 0], created: '2026-12-21T00:00:00.000Z', elements: true, craftRadiusM: 0.0425, request: ask([42, 3, 42]), press: { limitMs: 60_000, work }, ...more } });
            return msgs;
        };
        const partOf = (m: Msg[]) => (m.at(-1) as unknown as { part: { course: { track: TrackFile } | null } }).part;
        const plain = send('plan');
        scope.onmessage({ data: { t: 'scan', job: 7, grid, ...none(), transform: [1, 0, 0, 0] } });
        const read = send('plan', { read: true });
        expect([plain.at(-1)!.t, read.at(-1)!.t]).toEqual(['planned', 'planned']);
        expect(partOf(read).course!.track.gates).toEqual(partOf(plain).course!.track.gates);
        expect(stepsOf(read)).toEqual(['analyse', 'lay']);
        // the grown part tells no steps (one progress line), and its first course at once
        const grew = send('grow');
        expect(stepsOf(grew)).toEqual([]);
        expect(grew.map((m) => m.t)).toEqual([...grew.slice(1).map(() => 'early'), 'grew']);
        expect(grew.length).toBeGreaterThan(1);
        // the time a job waited for its worker counts; a job whose scan is not there says so
        const late = send('plan', { press: { limitMs: 60_000, work: 'plan', postedAt: performance.timeOrigin + performance.now() - 60_001 } });
        expect(partOf(late).course).toBeNull();
        expect(send('plan', { read: true }).at(-1)!.t).toBe('error');
    }, 60_000);

    it('Add here at another place over a course: the course with more gates in time, no step twice', async () => {
        const field = fringeField();
        const base = planCourse({
            walls: field, transform: [1, 0, 0, 0], spawn: [...FRINGE_SPAWN], scene: { id: 'abcdef12', version: 1 }, created: '2026-12-21T00:00:00.000Z', craftRadiusM: 0.0425,
            request: { seed: 2, level: 'medium', spread: 'compact', anyQuality: false, anchor: [22, 3, 22] }, elements: true, keep: null
        });
        if (!base.ok) throw new Error('no base course');
        const { msgs, ms } = await press(field, FRINGE_MOVED, ask([42, 3, 42], { gaps: { minM: 7, maxM: 17 } }), base.track);
        expect(ms).toBeLessThan(LIMIT_MS + OVER_MS);
        const steps = stepsOf(msgs);
        expect(steps.length).toBe(new Set(steps).size);
        expect(answers(msgs)).toHaveLength(1);
        const track = answers(msgs)[0]!.track!;
        expect(track.gates.length).toBeGreaterThanOrEqual(base.track.gates.length + 4);
        const now = new Set(track.gates.map((g) => JSON.stringify(g.pos)));
        for (const g of base.track.gates) expect(now.has(JSON.stringify(g.pos))).toBe(true);
    }, 180_000);
});

const words = (dict: Record<string, string>) => (key: string, vars?: Record<string, string | number>): string => {
    let s = dict[key] ?? `?${key}`;
    for (const [k, v] of Object.entries(vars ?? {})) s = s.split(`{${k}}`).join(String(v));
    return s;
};
const t = words(en as Record<string, string>);
const base: DialogState = { level: 'medium', where: 'here', voxelsOnly: false, shownGates: 0, unsaved: false };

describe('m92-gen S3: the number of gates', () => {
    it('the dialog has the field with the level\'s number; the pilot\'s own goes into the request, Here and Add here', () => {
        const plain = dialogModel(base, t);
        expect(plain.countRow).toMatchObject({ title: 'Gates', min: 4, max: 40, own: false });
        expect(plain.request).not.toHaveProperty('count');
        expect(dialogModel({ ...base, count: 20 }, t).request.count).toBe(20);
        const add = dialogModel({ ...base, where: 'add', shownGates: 5, count: 20 }, t);
        expect([add.add, add.request.count, add.countRow!.own]).toEqual([true, 20, true]);
        expect(dialogModel({ ...base, voxelsOnly: true, count: 20 }, t).countRow).toBeNull();
    });

    it('it is remembered in a setting of its own, whole numbers from 4 to 40', () => {
        const def = SCHEMA.defs.find((d) => d.id === 'course.count') as unknown as { default: unknown; validate: (v: unknown) => unknown } | undefined;
        expect(def?.default).toBeNull();
        expect([4, 20, 40, 3, 41, 7.5, '20'].map((v) => def!.validate(v))).toEqual([4, 20, 40, null, null, null, null]);
    });

    it('a fitted course\'s link names its place, distances and number of gates; without one of them it is no link', () => {
        const r = ask([1, -2, 3], { generation: 5, forbid: 'none', gaps: { minM: 10, maxM: 17 }, count: 12 });
        const id = courseLinkId(r);
        expect(id).toMatch(/^g5\..*\.d10-17\.c12$/);
        const link = parseCourseLink(id);
        expect(link?.kind === 'request' ? link.request : null).toEqual(r);
        for (const bad of [id.replace('.c12', ''), id.replace('.d10-17', ''), id.replace('.c12', '.c3'), id.replace('g5.', 'g4.').replace('.d10-17', '')]) expect(parseCourseLink(bad)).toBeNull();
    });
});

describe('m92-gen S3: what was changed is said, and kept for a report', () => {
    afterEach(async () => (await import('../../../apps/fly/src/course/gen-record')).clearGeneratorRecord());

    it('one line in the pilot\'s language: every change, then what to do for more', async () => {
        const { adaptLine } = await import('../../../apps/fly/src/course/adapt-line');
        expect(adaptLine({ gates: { asked: 20, made: 10 } }, t)).toBe('Asked 20 gates: room here for 10, built 10. For more: another place or another scene.');
        // the second review: "room here for 1 to 5 m" was said where a try had shown more room: the line names what stands there
        expect(adaptLine({ gaps: { asked: { minM: 10, maxM: 17 }, made: { minM: 1, maxM: 5 }, gates: 12 } }, t)).toBe('Asked 10 to 17 m between gates: a course of 12 gates fits here at 1 to 5 m, built so. For more: another place or another scene.');
        const all = { gates: { asked: 20, made: 6 }, gaps: { asked: { minM: 10, maxM: 17 }, made: { minM: 5, maxM: 9 }, gates: 11 }, movedM: 31, oneLap: true };
        for (const dict of [en, es, pl, ru]) {
            const s = adaptLine(all, words(dict as Record<string, string>));
            for (const n of ['20', '6', '10', '17', '5', '9', '11', '31']) expect(s).toContain(n);
            expect(s).not.toMatch(/[?{}]/);
        }
    });

    it('the generator\'s record keeps the last presses, the newest last, each with a bounded list of tries', async () => {
        const { GEN_RECORD_SIZE, generatorRecord, recordGeneration } = await import('../../../apps/fly/src/course/gen-record');
        const one = { how: 'grow' as const, at: [1, 2, 3] as const, gaps: null, count: 20, got: 'no-room', ms: 5 };
        for (let i = 0; i < GEN_RECORD_SIZE + 3; i++) recordGeneration({ at: String(i), asked: { level: 'pro', spread: 'compact', gaps: { minM: 10, maxM: 17 }, count: 20, add: false }, place: [1, 2, 3], tries: Array.from({ length: 60 }, () => one), changed: null, end: 'laid 9', ms: 900 });
        const r = generatorRecord();
        expect([r.length, r[0]!.at, r.at(-1)!.at]).toEqual([GEN_RECORD_SIZE, '3', String(GEN_RECORD_SIZE + 2)]);
        expect(r[0]!.tries.length).toBeLessThanOrEqual(24);
    });
});
