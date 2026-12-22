// Lane m92-gen (the owner's message 92 of 2026-12-21): layCourse fits what a pilot asks for to the place. The order it adapts
// in: fewer gates, other distances, a near place; what it says it changed; the end by the deadline; the same course for the
// same request, and the link lays it again.
// NEG: 79a57eff has no layCourse; its planCourse refuses 10 to 17 m for a pro on this open field ("gaps").
import { describe, expect, it } from 'vitest';
import { analyticCollision } from '@gsfpv/collision';
import { COUNT_MIN, NEAR_M, checkTrack, courseLinkId, gapSteps, layCourse, layGrown, leastGates, marginOf, parseCourseLink } from '../src';
import { routeHolds } from '../src/plan';
import { craftScaleOf } from '../src/route';
import type { CourseRequest, LayAnswer, LaidCourse, PlanInput, VoxelCollision } from '../src';
import { IDENTITY } from './worlds';
import { FRINGE_MOVED, crowdedPocket, fringeField } from './scan-worlds';

const input = (walls: VoxelCollision, request: CourseRequest, spawn: readonly number[] = request.anchor!): PlanInput => ({
    walls, transform: IDENTITY, spawn: [spawn[0]!, spawn[1]!, spawn[2]!], scene: { id: 'abcdef12', version: 1 }, created: '2026-12-21T00:00:00.000Z', craftRadiusM: 0.0425, request, elements: true, keep: null
});
const ask = (anchor: readonly [number, number, number], more: Partial<CourseRequest> = {}): CourseRequest => ({ seed: 5, level: 'medium', spread: 'compact', anyQuality: false, generation: 4, anchor, ...more });
/** a deadline that never comes: the answer then depends on step counts alone */
const NEVER = { at: Infinity, now: () => 0 };
const lay = (walls: VoxelCollision, r: CourseRequest, spawn?: readonly number[]): LayAnswer => layCourse(input(walls, r, spawn), { deadline: NEVER });
const laid = (a: LayAnswer): LaidCourse => {
    if (!a.ok) throw new Error(`no course: ${JSON.stringify(a.tries.slice(0, 4))}`);
    return a;
};
const gapsOf = (c: LaidCourse): number[] => c.track.gates.slice(1).map((g, i) => Math.hypot(...g.pos.map((v, k) => v - c.track.gates[i]!.pos[k]!)));

/** a hall 16 x 6 x 16 m closed all round: room for some gates, not for 40 */
const hall = (): VoxelCollision => analyticCollision([-1, -1, -1], [17, 7, 17], 0.2, (x, y, z) => x < 0 || y < 0 || z < 0 || x >= 16 || y >= 6 || z >= 16);

describe('m92-gen: the ladder', () => {
    it('distances: as asked first, then closer, never under what the smallest gate needs', () => {
        expect(gapSteps({ minM: 10, maxM: 17 }, 1.2)).toEqual([{ minM: 10, maxM: 17 }, { minM: 6, maxM: 17 }, { minM: 3, maxM: 17 }, { minM: 2, maxM: 8 }]);
        expect(gapSteps({ minM: 1, maxM: 1 }, 1.2)[0]).toEqual({ minM: 1, maxM: 1 });
        for (const g of gapSteps({ minM: 40, maxM: 60 }, 3)) expect(g.minM).toBeGreaterThanOrEqual(3);
    });

    it('gates: a course may have fewer than asked, never under 4, before anything else is changed', () => {
        for (const level of ['beginner', 'medium', 'pro'] as const) {
            const own = leastGates(ask([0, 0, 0], { level }));
            expect(own).toBeGreaterThanOrEqual(COUNT_MIN);
            expect(leastGates(ask([0, 0, 0], { level, count: 40 }))).toBe(own);
            expect(leastGates(ask([0, 0, 0], { level, count: 4 }))).toBe(4);
        }
    });

    it('fewer gates come before other distances and before another place', () => {
        const c = lay(hall(), ask([8, 3, 8], { gaps: { minM: 3, maxM: 8 }, count: 40 }));
        const l = laid(c);
        expect(l.changed?.gates).toEqual({ asked: 40, made: l.track.gates.length });
        expect(l.track.gates.length).toBeLessThan(40);
        expect(l.track.gates.length).toBeGreaterThanOrEqual(COUNT_MIN);
        expect(l.changed).not.toHaveProperty('gaps');
        expect(l.changed).not.toHaveProperty('movedM');
        // the page looks further before it says that fewer were built: other searches, all as asked and at the drone's own place
        expect(c.tries.length).toBeGreaterThan(1);
        expect(c.tries.every((x) => x.at.join() === '8,3,8' && x.gaps!.minM === 3 && x.gaps!.maxM === 8)).toBe(true);
        expect(Math.max(...c.tries.map((x) => Number(x.got)))).toBe(l.track.gates.length);
    });

    it('then other distances at the drone\'s own place, said', () => {
        const c = lay(hall(), ask([8, 3, 8], { gaps: { minM: 30, maxM: 40 }, count: 6 }));
        const l = laid(c);
        expect(l.changed?.gaps?.asked).toEqual({ minM: 30, maxM: 40 });
        const { minM, maxM } = l.changed!.gaps!.made;
        for (const d of gapsOf(l)) {
            expect(d).toBeGreaterThanOrEqual(minM - 0.05);
            expect(d).toBeLessThanOrEqual(maxM + 0.05);
        }
        // the first try is what was asked, and every one of the drone's own place comes before any other place
        expect(c.tries[0]).toMatchObject({ gaps: { minM: 30, maxM: 40 }, at: [8, 3, 8] });
        const other = c.tries.findIndex((x) => x.at.join() !== '8,3,8');
        if (other >= 0) expect(c.tries.slice(other).every((x) => x.at.join() !== '8,3,8')).toBe(true);
    });

    it('then a near place: a drone in a walled pit gets its course beside it, and the line says how far', () => {
        // an open field with a solid block as high as the scan; the drone stands in a hole of the block that holds no gate
        const walls = analyticCollision([-2, -1, -2], [82, 14, 82], 0.25, (x, y, z) => {
            if (y < 0) return true;
            const block = x >= 20 && x < 50 && z >= 20 && z < 50;
            return block && !(x >= 34 && x < 35 && z >= 34 && z < 35 && y >= 1 && y < 2);
        });
        const l = laid(lay(walls, ask([34, 1, 34], { gaps: { minM: 5, maxM: 12 }, count: 8 }), [34.5, 1.5, 34.5]));
        expect(l.changed?.movedM).toBeGreaterThan(12);
        expect(l.changed!.movedM!).toBeLessThanOrEqual(NEAR_M + 5);
        // proven as every path-first course is: each gate clear, nothing off the scan, the route flown between them free
        const rep = checkTrack(l.track, walls, IDENTITY, marginOf(l.track), false);
        expect([rep.outside.length, rep.gates.every((g) => g.clear), routeHolds(l.track, walls, IDENTITY, 'medium', craftScaleOf(0.0425))]).toEqual([0, true, true]);
    });
});

describe('m92-gen: "here" counts the height', () => {
    // roofs 30 m up all round (as place open3 of d752c7bd: skulls 30 m over a gap between them), the drone at the bottom of a
    // shaft 6 x 6 m between them: over the ground the roof is 3 m away, in the air it is 30
    const shaft = (): VoxelCollision => analyticCollision([-2, -1, -2], [62, 45, 62], 0.25, (x, y, z) => y < 0 || (y < 30 && !(x >= 27 && x < 33 && z >= 27 && z < 33)));
    it('a course on the roof over the drone is never given as if it were by it', () => {
        const at: [number, number, number] = [30, 2, 30];
        for (const seed of [1, 2, 3]) for (const count of [undefined, 6]) {
            const l = laid(lay(shaft(), ask(at, { seed, gaps: { minM: 10, maxM: 17 }, ...(count ? { count } : {}) })));
            const away = Math.hypot(...l.track.gates[0]!.pos.map((v, i) => v - at[i]!));
            if (away > 12.6) expect(l.changed?.movedM).toBe(Math.round(away));
            else expect(l.changed).not.toHaveProperty('movedM');
        }
    });
});

describe('m92-gen: the end and the sameness', () => {
    it('pro at 10 to 17 m on an open field is laid as asked (79a57eff refused it)', () => {
        const l = laid(lay(fringeField(), ask([42, 3, 42], { level: 'pro', gaps: { minM: 10, maxM: 17 }, count: 8 }), FRINGE_MOVED));
        expect(l.changed).toBeNull();
        expect(l.track.gates).toHaveLength(8);
        for (const d of gapsOf(l)) {
            expect(d).toBeGreaterThanOrEqual(9.95);
            expect(d).toBeLessThanOrEqual(17.05);
        }
    });

    it('a place that is never free ends with the one answer, each step entered once', () => {
        const steps: string[] = [];
        const r = layCourse(input(crowdedPocket(), ask([1, 1, 1], { gaps: { minM: 10, maxM: 17 }, count: 20 })), { deadline: NEVER, onStep: (s) => steps.push(s) });
        expect(r).toMatchObject({ ok: false, near: null });
        expect(steps).toEqual(['analyse', 'grow']);
        expect(r.tries.length).toBeLessThanOrEqual(4 + 2 * 14);
    });

    it('past the deadline nothing more is tried: the course found so far is the answer', () => {
        let clock = 0;
        const early: number[] = [];
        const r = layCourse(input(hall(), ask([8, 3, 8], { gaps: { minM: 30, maxM: 40 } })), { deadline: { at: 1, now: () => clock }, onCourse: (c) => { early.push(c.track.gates.length); clock = 2; } });
        expect(early).toHaveLength(1);
        expect(laid(r).track.gates).toHaveLength(early[0]!);
        expect(r.tries.every((x) => x.how === 'grow')).toBe(true);
    });

    it('the same request lays the same course, and its link lays it again', () => {
        const field = fringeField(), r = ask([42, 3, 42], { gaps: { minM: 7, maxM: 17 }, count: 12 });
        const a = laid(lay(field, r)), b = laid(lay(field, r));
        expect(b.track).toEqual(a.track);
        const link = parseCourseLink(courseLinkId(a.request));
        if (link?.kind !== 'request') throw new Error('no link');
        const again = layGrown(input(field, link.request));
        expect(again.ok && again.track.gates).toEqual(a.track.gates);
    });
});
