// Lane fix3-m92-gen (the third check of m92-gen): a press without a course at its limit goes on instead of refusing (FitDeadline.more), and a
// refusal says whether the search was finished or the time ended it. The clock goes on by the looks at it, so every machine sees the same.
// NEG: on c20c2d35 the planner is ended at the limit and the press refuses, with no word about the time.
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CourseRequest, LayAnswer, PlanInput, VoxelCollision } from '../src';

/** growCourse stood in for: a place where the ladder finds nothing, or finds its course late */
const stand = vi.hoisted(() => ({ grow: null as null | ((real: (...a: unknown[]) => unknown, ...a: unknown[]) => unknown) }));
vi.mock('../src/grow', async (original) => {
    const real = await original<typeof import('../src/grow')>();
    return { ...real, growCourse: (...a: unknown[]) => (stand.grow ? stand.grow(real.growCourse as never, ...a) : (real.growCourse as (...x: unknown[]) => unknown)(...a)) };
});
import { COUNT_MIN, courseLinkId, joinParts, layCourse, layGrowing, layGrown, layPlan, parseCourseLink, planCourse } from '../src';
import { crowdedPocket } from './scan-worlds';
import { FRINGE_MOVED, fringeField } from './scan-worlds';

afterEach(() => { stand.grow = null; });
const AT: [number, number, number] = [42, 3, 42];
const ask = (anchor: readonly [number, number, number], more: Partial<CourseRequest> = {}): CourseRequest => ({ seed: 5, level: 'beginner', spread: 'compact', anyQuality: false, generation: 4, anchor, ...more });
const input = (walls: VoxelCollision, request: CourseRequest, spawn: readonly number[] = request.anchor!): PlanInput => ({
    walls, transform: [1, 0, 0, 0], spawn: [spawn[0]!, spawn[1]!, spawn[2]!], scene: { id: 'abcdef12', version: 1 }, created: '2026-12-22T00:00:00.000Z', craftRadiusM: 0.0425, request, elements: true, keep: null
});
/** 40 ms a look; `at` and `more` on that clock */
const ticking = (at: number, more?: number) => { let ms = 0; return { at, now: () => (ms += 40), ...(more === undefined ? {} : { more: { at: more } }) }; };
const field = fringeField(), plain = input(field, ask(AT), FRINGE_MOVED);
/** the looks the site's planner needs here, in ms of the clock */
const needs = ((): number => { const c = ticking(120_000); const r = planCourse(plain, { deadline: c }); if (!r.ok) throw new Error('the field has a course'); return c.now(); })();
const site = planCourse(plain);
const siteGates = site.ok ? site.track.gates : [];
/** the ladder finds nothing, and each look for it takes `ms` */
const noGrow = (clock: { now: () => number }, looks = 1): void => { stand.grow = () => { for (let i = 0; i < looks; i++) clock.now(); return null; }; };

describe('fix3-m92-gen 1: a press without a course at the limit goes on', () => {
    it('the planner is not ended while it has nothing, and lays the site\'s course', () => {
        expect(needs).toBeGreaterThan(200);
        const at = 0.5 * needs;
        expect(layPlan(plain, { deadline: ticking(at) })).toMatchObject({ course: null, timeOut: true });
        let went = 0;
        const c = ticking(at, 3 * needs), part = layPlan(plain, { deadline: { ...c, more: { at: 3 * needs, begin: () => { went++; } } } });
        expect(part.course?.track.gates).toEqual(siteGates);
        expect(went).toBe(1);
        // its link lays it without a clock
        const link = parseCourseLink(courseLinkId(part.course!.request));
        if (link?.kind !== 'request') throw new Error('no link');
        expect(planCourse({ ...plain, request: link.request })).toMatchObject({ ok: true, track: { gates: siteGates } });
    });

    it('one worker: the ladder finds nothing, so the planner lays its course past the limit', () => {
        const c = ticking(0.6 * needs, 8 * needs);
        noGrow(c);
        const r = layCourse(plain, { deadline: c });
        expect(r.ok && r.track.gates).toEqual(siteGates);
    });

    it('one worker past its limit: the short searches have a course while the planner stands, and that ends it', () => {
        const c = ticking(0.6 * needs, 400 * needs);
        let n = 0, over = 0;
        stand.grow = (real, w, req, ...rest) => {
            const late = c.now() > c.at, r = req as CourseRequest;
            if (!late || ++n < 4) return null;
            over ||= r.count!;
            return real(w, req, ...rest.slice(0, 2));
        };
        const r = layCourse(plain, { deadline: c });
        expect(r.ok && r.request.generation).toBe(5);
        expect(over).toBe(COUNT_MIN);
        if (!r.ok) return;
        stand.grow = null;
        expect(layGrown({ ...plain, request: r.request })).toMatchObject({ ok: true, track: { gates: r.track.gates } });
    });

    it('the grown part alone: other seeds follow a ladder without a course', () => {
        // no lap fits (the planner looks to its end or the clock ends it); the ladder finds a course on its 40th search only (the ladder makes fewer)
        const pocket = input(field, ask(AT), FRINGE_MOVED);
        const c = ticking(4000, 60_000), seeds = new Set<number>();
        let n = 0;
        stand.grow = (real, w, req, ...rest) => {
            c.now();
            seeds.add((req as CourseRequest).seed);
            return ++n < 40 ? null : real(w, req, ...rest.slice(0, 2));
        };
        const r = layGrowing(pocket, { deadline: c });
        expect(r.ok && r.track.gates.length).toBeGreaterThanOrEqual(COUNT_MIN);
        expect(seeds.size).toBeGreaterThan(2);
        if (!r.ok) return;
        stand.grow = null;
        expect(layGrown({ ...pocket, request: r.request })).toMatchObject({ ok: true, track: { gates: r.track.gates } });
    });

    it('the hard end: nothing found, the press ends there and says that the time ended it', () => {
        const more = 1.2 * needs * 0.5, c = ticking(0.25 * needs, more);
        // the ladder's looks take the time of a slow machine, so the clock and not the search ends it
        stand.grow = (_real, _w, _req, _least, _restarts, late) => { while (!(late as () => boolean)()); return null; };
        const r = layCourse(plain, { deadline: c });
        expect(r).toMatchObject({ ok: false, timeOut: true });
        expect(c.now()).toBeLessThan(more + 60 * 40);
    });
});

describe('fix3-m92-gen 1: "nothing fits" is the end of a search, never of the time', () => {
    it('a finished search refuses at once, without a word about the time, however long it might go on', () => {
        const i = input(crowdedPocket(), ask([1, 1, 1])), c = ticking(1e7, 1e9);
        const r = layCourse(i, { deadline: c });
        expect(r.ok).toBe(false);
        expect('timeOut' in r).toBe(false);
        expect(c.now()).toBeLessThan(1e7);
    });

    it('both parts must have looked to their end', () => {
        const none = { ok: false, noJoin: false, near: null, nearM: 0, kind: 'street', tries: [] } as LayAnswer, out = { ...none, timeOut: true } as LayAnswer;
        const done = { course: null, tries: [] }, cut = { course: null, tries: [], timeOut: true as const };
        expect([joinParts(ask(AT), done, none), joinParts(ask(AT), cut, none), joinParts(ask(AT), done, out), joinParts(ask(AT), null, none)].map((a) => a && !a.ok && a.timeOut === true)).toEqual([false, true, true, true]);
    });
});
