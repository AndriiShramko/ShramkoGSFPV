// Lane fix-m92-gen (train 7, the review of 58caa18b): what a press ends with, at layCourse itself.
// - a planner's lap its time cut short (1 gate) took the place of a grown course of 10 (finding 1): never fewer gates than found;
// - off the scan the planner used the time up before the look further off, so the offer to fly there never came (finding 3);
// - Add here ended in "no gate fits" when no part of the asked size joined (finding 5).
// The planner and the join are stood in for where a case needs them to fail in a certain way; the grown courses are real.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { analyticCollision, openVoxelCollision, transformCollision } from '@gsfpv/collision';
import type { VoxelMetadata } from '@gsfpv/collision';
import { compileParams } from '../../sim-core/src';
import type { CourseRequest, LaidCourse, LayAnswer, PlanAnswer, PlanInput, TrackFile, VoxelCollision } from '../src';
import type { GrowWorld } from '../src/grow';

type Plan = (input: PlanInput, hooks?: { readonly deadline?: { readonly at: number; readonly now: () => number } }) => PlanAnswer;
type Join = (w: GrowWorld, kept: TrackFile, part: TrackFile, openingM: number) => TrackFile | null;
const stand = vi.hoisted(() => ({ plan: null as null | ((real: unknown, ...a: unknown[]) => unknown), join: null as null | ((real: unknown, ...a: unknown[]) => unknown) }));
vi.mock('../src/plan', async (original) => {
    const real = await original<typeof import('../src/plan')>();
    return { ...real, planCourse: (...a: unknown[]) => (stand.plan ? stand.plan(real.planCourse, ...a) : (real.planCourse as (...x: unknown[]) => unknown)(...a)) };
});
vi.mock('../src/bridge', async (original) => {
    const real = await original<typeof import('../src/bridge')>();
    return { ...real, joinPart: (...a: unknown[]) => (stand.join ? stand.join(real.joinPart, ...a) : (real.joinPart as (...x: unknown[]) => unknown)(...a)) };
});
import { COUNT_MIN, NEAR_M, analyzeScan, courseLinkId, densityFromJson, growCourse, growWorld, layCourse, layGrowing, layGrown, layPlan, leastGates, parseCourseLink, pickLaid, plainAsk, planCourse } from '../src';
import { IDENTITY } from './worlds';
import { FRINGE_MOVED, fringeField } from './scan-worlds';

afterEach(() => { stand.plan = null; stand.join = null; });
const planBy = (f: (real: Plan, ...a: Parameters<Plan>) => PlanAnswer): void => { stand.plan = f as never; };
const joinBy = (f: (real: Join, ...a: Parameters<Join>) => TrackFile | null): void => { stand.join = f as never; };

const AT: [number, number, number] = [42, 3, 42];
const ask = (anchor: readonly [number, number, number], more: Partial<CourseRequest> = {}): CourseRequest => ({ seed: 5, level: 'beginner', spread: 'compact', anyQuality: false, generation: 4, anchor, ...more });
const input = (walls: VoxelCollision, request: CourseRequest, spawn: readonly number[] = request.anchor!, keep: TrackFile | null = null): PlanInput => ({
    walls, transform: IDENTITY, spawn: [spawn[0]!, spawn[1]!, spawn[2]!], scene: { id: 'abcdef12', version: 1 }, created: '2026-12-22T00:00:00.000Z', craftRadiusM: 0.0425, request, elements: true, keep
});
const NEVER = { at: Infinity, now: () => 0 };
const laid = (a: LayAnswer): LaidCourse => {
    if (!a.ok) throw new Error(`no course: ${JSON.stringify(a.tries.slice(0, 6))}`);
    return a;
};
const most = (a: LayAnswer): number => Math.max(...a.tries.map((x) => Number(x.got) || 0));
const grownOf = (a: LayAnswer): number => Math.max(...a.tries.filter((x) => x.how === 'grow').map((x) => Number(x.got) || 0));
const field = fringeField();

describe('fix-m92-gen 1: a press never ends with fewer gates than it had found', () => {
    /** the real lap with only its first `n` gates (as the walk hands over what it has when its time is up) */
    const cutTo = (n: number) => planBy((real, i) => {
        const r = real(i);
        if (!r.ok) throw new Error('the field has a lap');
        return { ...r, track: { ...r.track, laps: 1, gates: r.track.gates.slice(0, n) } };
    });

    it.each([1, 4])('a lap cut short at %i gates, under the level\'s least, does not take the place of the grown course', (n) => {
        cutTo(n);
        const r = lay(ask(AT));
        expect(r.tries.find((x) => x.how === 'plan')).toMatchObject({ got: n });
        expect(grownOf(r)).toBeGreaterThan(n);
        expect(laid(r).track.gates).toHaveLength(grownOf(r));
        // the line's number is the number of gates that stand there
        const said = laid(r).changed?.gates;
        if (said) expect(said.made).toBe(laid(r).track.gates.length);
    });

    it('a lap of the level\'s least gates is the course of a plain ask (fix2: what the site lays), its closed lap whole', () => {
        cutTo(7);
        const seven = lay(ask(AT));
        expect(laid(seven).track.gates).toHaveLength(7);
        expect(grownOf(seven)).toBeGreaterThan(7);
        stand.plan = null;
        const whole = laid(lay(ask(AT)));
        expect(whole.track.laps).toBeGreaterThan(1);
        expect(whole.request.generation).toBe(4);
    });

    it('an ask with distances keeps the grown course when the lap has fewer gates', () => {
        const gaps = { minM: 7, maxM: 17 };
        cutTo(5);
        const r = lay(ask(AT, { gaps }));
        expect(r.tries.at(-1)).toMatchObject({ how: 'plan', got: 5 });
        expect(grownOf(r)).toBeGreaterThan(5);
        expect(laid(r).track.gates).toHaveLength(most(r));
    });

    it('a lap whose search the clock ended stays, and its link lays the very same one without a clock', () => {
        // machines so busy that the clock is over after a few looks at it
        for (const [level, spread, looks] of [['beginner', 'wide', 12], ['medium', 'wide', 5], ['pro', 'compact', 12], ['pro', 'wide', 5]] as const) {
            let n = 0;
            const req = ask(AT, { level, spread });
            const r = planCourse(input(field, req, FRINGE_MOVED), { deadline: { at: looks * 100, now: () => 40 * n++ } });
            if (!r.ok || !r.cut) throw new Error(`${level} ${spread}: the clock ended nothing`);
            const id = courseLinkId({ ...req, cut: r.cut }), link = parseCourseLink(id);
            if (link?.kind !== 'request') throw new Error(`no link ${id}`);
            expect(id).toMatch(/\.t[0-9a-z-]+$/);
            expect(link.request).toEqual({ ...req, cut: r.cut });
            const again = planCourse(input(field, link.request, FRINGE_MOVED));
            expect(again.ok && again.track, id).toEqual(r.track);
            // the same ask with all the time lays another course: without the marks the link would too
            if (level === 'medium') {
                const long = planCourse(input(field, req, FRINGE_MOVED));
                expect(long.ok && long.track.gates.length).toBeGreaterThan(r.track.gates.length);
            }
        }
        // a plan that had its time has no marks, and a link before this lane reads as it did
        const free = planCourse(input(field, ask(AT), FRINGE_MOVED), { deadline: NEVER });
        expect(free.ok && free.cut).toBeUndefined();
        for (const bad of ['g4.5.bc.42.3.42.t1-zzzzz', 'g5.5.bc.42.3.42.d5-9.c8.t3', 'g4.5.bc.t3']) expect(parseCourseLink(bad)).toBeNull();
    });

    it('a press on a busy machine keeps the lap of more gates, and names it whole', () => {
        let ms = 0;
        const r = layCourse(input(field, ask(AT, { spread: 'wide' }), FRINGE_MOVED), { deadline: { at: 12_000, now: () => (ms += 60) } });
        const l = laid(r), lap = r.tries.find((x) => x.how === 'plan');
        expect(l.track.gates.length).toBeGreaterThanOrEqual(Math.max(grownOf(r), Number(lap?.got) || 0));
        const named = (parseCourseLink(courseLinkId(l.request)) as { request: CourseRequest }).request;
        const again = named.generation === 5 ? layGrown(input(field, named)) : planCourse(input(field, named));
        expect(again.ok && again.track.gates).toEqual(l.track.gates);
    });

    it('a search ended by the time hands over its longest chain, and the link of that chain lays it again', () => {
        const hall = analyticCollision([-1, -1, -1], [17, 7, 17], 0.2, (x, y, z) => x < 0 || y < 0 || z < 0 || x >= 16 || y >= 6 || z >= 16);
        const req = ask([8, 3, 8], { level: 'medium', generation: 5, gaps: { minM: 3, maxM: 8 }, count: 40, forbid: 'none' });
        const i = input(hall, req), w = growWorld(i, analyzeScan(hall, IDENTITY));
        const made: number[] = [];
        for (const looks of [60, 300, 900, 2500]) {
            let n = 0;
            const g = growCourse(w, req, COUNT_MIN, undefined, () => n++ >= looks);
            if (!g) continue;
            made.push(g.track.gates.length);
            const again = layGrown(input(hall, g.request));
            expect(again.ok && again.track.gates).toEqual(g.track.gates);
        }
        expect(made.length).toBeGreaterThan(0);
    });
});
const lay = (r: CourseRequest): LayAnswer => layCourse(input(field, r, FRINGE_MOVED), { deadline: NEVER });

describe('fix-m92-gen 3: off the scan the offer to fly there comes, whatever the planner does with the time', () => {
    const off: [number, number, number] = [42 + 200, 3, 42];
    it.each(['compact', 'wide'] as const)('%s: the nearest place that holds a course is named, and a press there lays one', (spread) => {
        let clock = 0;
        planBy((_real, _i, h) => { clock = h!.deadline!.at; return { ok: false, reason: 'no-room', kind: 'unknown', fitSize: null }; });
        const told: unknown[] = [];
        const r = layCourse(input(field, ask(off, { spread })), { deadline: { at: 10, now: () => clock }, onFar: (f) => told.push(f.near) });
        if (r.ok) throw new Error('a course 100 m off the scan');
        expect(r.near).not.toBeNull();
        expect(r.nearM).toBeGreaterThan(NEAR_M);
        // the page has it before the planner begins, for the watchdog
        expect(told).toEqual([r.near]);
        stand.plan = null;
        const there = laid(lay(ask([...r.near!] as [number, number, number], { spread })));
        expect(there.track.gates.length).toBeGreaterThanOrEqual(COUNT_MIN);
    });
});

describe('fix-m92-gen 5: Add here ends with a part, or says that none joins', () => {
    const kept = (): TrackFile => laid(layCourse(input(field, ask([22, 3, 22], { level: 'medium', count: 6 })), { deadline: NEVER })).track;
    const add = (keep: TrackFile): LayAnswer => layCourse(input(field, ask(AT, { level: 'medium' }), FRINGE_MOVED, keep), { deadline: NEVER });

    it('no part of the asked size joins: a small one by the kept course is laid, every kept gate stays', () => {
        const keep = kept();
        joinBy((real, w, k, part, o) => (part.gates.length > COUNT_MIN ? null : real(w, k, part, o)));
        const l = laid(add(keep));
        expect(l.track.gates.length).toBeGreaterThanOrEqual(keep.gates.length + COUNT_MIN);
        const now = new Set(l.track.gates.map((g) => g.pos.join()));
        expect(keep.gates.every((g) => now.has(g.pos.join()))).toBe(true);
        expect(l.changed).not.toBeNull();
    });

    it('nothing joins at all: that is what is said, never "no gate fits" and never a new course for the kept one', () => {
        joinBy(() => null);
        expect(add(kept())).toMatchObject({ ok: false, noJoin: true, near: null });
    });
});

describe('fix2-m92-gen 1: a plain ask gets the course the site lays whenever that is ready in the press\'s time', () => {
    /** a clock that goes on by the looks at it, so a plan takes the same time on every machine */
    const ticking = (at: number) => { let ms = 0; return { at, now: () => (ms += 40) }; };
    it.each([['beginner', 'compact'], ['medium', 'wide'], ['pro', 'compact'], ['pro', 'wide']] as const)('%s %s: gate by gate', (level, spread) => {
        const i = input(field, ask(AT, { level, spread }), FRINGE_MOVED), clock = ticking(120_000);
        const site = planCourse(i, { deadline: clock }), needs = clock.now();
        if (!site.ok) throw new Error('the field has a course');
        // by one worker alone the planner has what a short look for a grown course leaves (GROW_SHARE 0.3), by one of its own all of it
        const alone = layCourse(i, { deadline: ticking((1.5 * needs) / 0.7) });
        expect(laid(alone).track.gates.length).toBe(site.track.gates.length);
        expect(laid(alone).track.gates).toEqual(site.track.gates);
        const beside = layPlan(i, { deadline: ticking(1.5 * needs) });
        expect(beside.course?.track.gates).toEqual(site.track.gates);
        expect(beside.course?.request).toEqual(i.request);
    });

    it('the choice: the planner\'s from the level\'s least on; under it the grown one with more gates, without the map only for a course under 4', () => {
        const by = (p: number, g: number, mapless = false) => pickLaid(ask(AT), p ? { gates: p } : null, g ? { gates: g, mapless } : null);
        expect([by(5, 12), by(4, 6), by(4, 4), by(0, 5), by(4, 9, true), by(3, 9, true), by(0, 9, true), by(4, 0), by(3, 0), by(0, 0)])
            .toEqual(['plan', 'grown', 'plan', 'grown', 'plan', 'grown', 'grown', 'plan', null, null]);
    });

    it('off the scan and with a kept course or the pilot\'s own numbers it is no plain ask', () => {
        expect(plainAsk(input(field, ask(AT)))).toBe(true);
        expect([{ gaps: { minM: 7, maxM: 17 } }, { count: 8 }].map((x) => plainAsk(input(field, ask(AT, x))))).toEqual([false, false]);
        expect(layPlan(input(field, ask([42 + 200, 3, 42])), { deadline: NEVER }).course).toBeNull();
    });
});

describe('fix2-m92-gen 2: one restart never runs past its share', () => {
    const hall = analyticCollision([-1, -1, -1], [17, 7, 17], 0.2, (x, y, z) => x < 0 || y < 0 || z < 0 || x >= 16 || y >= 6 || z >= 16);
    const req = ask([8, 3, 8], { level: 'medium', generation: 5, gaps: { minM: 3, maxM: 8 }, count: 40, forbid: 'none' });
    it('the time is asked at every gate place, and the search ends with the first look past it', () => {
        const w = growWorld(input(hall, req), analyzeScan(hall, IDENTITY));
        let looks = 0;
        growCourse(w, req, COUNT_MIN, 1, () => { looks++; return false; });
        expect(looks).toBeGreaterThan(100);
        // over from the 50th look on: nothing but the ends of the loops asks again (a chain of up to 40 gates steps back)
        let over = 0;
        growCourse(w, req, 40, 1, () => { if (++over < 50) return false; return true; });
        expect(over).toBeLessThan(50 + 45);
    });
    it('without a course by the drone every near place is still tried, however slow the machine', () => {
        // a walled pit with room beside it, 30 m away; the clock goes on 5 ms a look
        const pit = analyticCollision([-2, -1, -2], [82, 14, 82], 0.25, (x, y, z) => y < 0 || (x >= 20 && x < 50 && z >= 20 && z < 50 && !(x >= 31 && x < 38 && z >= 31 && z < 38 && y < 6)));
        for (const tick of [1, 3, 8]) {
            let ms = 0;
            const r = layCourse(input(pit, ask([34, 2, 34], { level: 'pro', gaps: { minM: 5, maxM: 12 }, count: 12 }), [34.5, 2.5, 34.5]), { deadline: { at: 13_000, now: () => (ms += tick) } });
            expect(laid(r).track.gates.length, `${tick} ms a look`).toBeGreaterThanOrEqual(COUNT_MIN);
            expect(ms).toBeLessThan(13_000 + 400 * tick);
        }
    });
});

/** the review's place b of scan d752c7bd (x2.297), where 3 of 6 presses ended with 1 gate: read from this machine's cache */
const ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const SCAN = join(ROOT, '.cache/scenes/d752c7bd'), MAP = join(ROOT, '.cache/m92/forbid-v2-d752c7bd.json');
const ready = existsSync(join(SCAN, 'scene.voxel.bin')) && existsSync(MAP);
describe.skipIf(!ready)('fix-m92-gen 1: the review\'s place b [-23.3, 27.8, 109], beginner', () => {
    it.each(['uy1g80'])('seed %s: 4 gates or more, a busy machine too, and a cut lap is laid again', (seed36) => {
        let bin: Uint8Array = readFileSync(join(SCAN, 'scene.voxel.bin'));
        if (bin[0] === 0x1f && bin[1] === 0x8b) bin = gunzipSync(bin);
        // the page's own frame (its walls are not shifted): the place the review's presses named in their links
        const s = 2.297, o: [number, number, number] = [0, 0, 0], at: [number, number, number] = [13, 31, 113];
        const walls = transformCollision(openVoxelCollision(JSON.parse(readFileSync(join(SCAN, 'scene.voxel.json'), 'utf8')) as VoxelMetadata, bin), s, o);
        const density = densityFromJson((JSON.parse(readFileSync(MAP, 'utf8')) as { density: Parameters<typeof densityFromJson>[0] }).density);
        const craftRadiusM = compileParams(JSON.parse(readFileSync(join(ROOT, 'packages/sim-core/presets/pavo20pro-3s.json'), 'utf8')) as never).boundRadius;
        const world = { ...input(walls, ask(at, { seed: parseInt(seed36, 36), forbid: 'mass' })), transform: [s, ...o] as PlanInput['transform'], density, craftRadiusM };
        // the grown part alone on a machine three times as slow: the page has it whatever comes of the planner
        const r = layGrowing(world, { deadline: { at: 3 * performance.now() + 13_000, now: () => 3 * performance.now() } });
        expect(laid(r).track.gates.length, JSON.stringify(r.tries.map((x) => [x.how, x.got, x.ms]))).toBeGreaterThanOrEqual(COUNT_MIN);
        expect(leastGates(ask(at))).toBeGreaterThanOrEqual(COUNT_MIN);
        // the lap this machine's clock left the planner with is laid again by its marks
        const t0 = performance.now();
        const lap = planCourse(world, { deadline: { at: t0 + 6500, now: () => performance.now() } });
        if (lap.ok) expect((planCourse({ ...world, request: { ...world.request, ...(lap.cut ? { cut: lap.cut } : {}) } }) as { track?: TrackFile }).track?.gates).toEqual(lap.track.gates);
    }, 60_000);
});
