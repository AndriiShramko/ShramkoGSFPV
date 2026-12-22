// Lane m94-save (the walker's B6, 1 of 3 after the id's repair): Add here closed a course that was open over 65 m (the splice holds
// its two new legs only), and the save refuses a leg over MAX_LEG_M: the pilot had a course on the screen he could not save.
// NEG: with bridge.ts before the repair the joined course is refused.
import { describe, expect, it } from 'vitest';
import { analyticCollision } from '@gsfpv/collision';
import { joinCourses, legsWithinServer, validateServerTrack } from '../src';
import type { PlanInput, TrackFile, TrackGate } from '../src';
import { joinPart } from '../src/bridge';
import { growWorld } from '../src/grow';
import { headingDir, headingQuat } from '../src/plan';
import { IDENTITY } from './worlds';

/** a hall of 96 x 60 m; `middle`: a wall to the roof between its near side (z 10) and the rest */
const hallWith = (middle: boolean): ReturnType<typeof analyticCollision> => analyticCollision([-4, -1, -4], [96, 12, 60], 0.5, (x, y, z) =>
    y < 0 || y > 10 || x < -2 || x > 94 || z < -2 || z > 58 || (middle && x > 14 && x < 73 && z > 14 && z < 18));
const hall = hallWith(true);

/** the heading whose way is nearest to (dx, dz) */
const heading = (dx: number, dz: number): number => Array.from({ length: 72 }, (_, i) => i * 5).reduce((best, h) => {
    const d = (a: number): number => headingDir(a)[0] * dx + headingDir(a)[headingDir(a).length - 1]! * dz;
    return d(h) > d(best) ? h : best;
}, 0);
const gate = (x: number, z: number, dx: number, dz: number): TrackGate => ({ id: '', pos: [x, 3, z], quat: headingQuat(heading(dx, dz)), direction: 'forward', shape: { kind: 'ring', diameter: 1.2, tube: 0.05 } } as TrackGate);
/** a course through these places (x, z), every gate turned to its leg in, the first one to the way back from the last */
const course = (at: [number, number][], laps: number): TrackFile => ({
    format: 'shramko-sonic-track/1', id: `g5.test${laps}`, version: 1, parent: null, title: 'Course 5', scene: { kind: 'scan', id: 'abcdef12', version: 1 }, transform: [1, 0, 0, 0],
    gates: at.map(([x, z], i) => { const [px, pz] = at[(i + at.length - 1) % at.length]!; return { ...gate(x, z, x - px, z - pz), id: `g${i + 1}` }; }),
    laps, start: { pos: [at[0]![0] - 5, 3, at[0]![1]], yawDeg: -90 }, author: { kind: 'generator', name: 'gsfpv-course' },
    generator: { name: 'gsfpv-course', version: '6.g', seed: 5, params: {} }, created: '2026-12-22T10:00:00.000Z'
} as TrackFile);

// an open course round three sides of the hall: its last gate looks at its first one over 63 m of free air
const open = course([[75, 10], [82, 16], [75, 22], [63, 22], [51, 22], [39, 22], [27, 22], [15, 22], [6, 16], [12, 10]], 1);
// the part added beside its far side, flown in laps
const part = course([[43, 30], [38, 36], [45, 42], [56, 40], [60, 32]], 3);
const worldOf = (walls: typeof hall): ReturnType<typeof growWorld> => growWorld({ walls, transform: IDENTITY } as unknown as PlanInput, {} as never);

describe('m94-save: a part added to an open course', () => {
    it('is spliced by joinCourses into a ring closed over more than a saved course may have', () => {
        const ring = joinCourses(open, part, hall, IDENTITY);
        expect(ring?.laps).toBe(3);
        expect(legsWithinServer(ring!)).toBe(false);
        expect(validateServerTrack(ring).ok).toBe(false);
    });

    it('makes a course the save takes: flown once, every kept gate where it was', () => {
        const joined = joinPart(worldOf(hall), open, part, 1.2);
        expect(joined?.laps).toBe(1);
        expect(validateServerTrack(joined)).toMatchObject({ ok: true });
        expect(joined!.gates.slice(0, open.gates.length).map((g) => g.pos)).toEqual(open.gates.map((g) => g.pos));
        expect(joined!.gates.length).toBeGreaterThanOrEqual(open.gates.length + part.gates.length);
    });

    it('keeps the laps of a ring that closes within the limit', () => {
        const near = course([[60, 10], [68, 16], [60, 22], [51, 22], [39, 22], [30, 16], [38, 10]], 3);
        const bare = hallWith(false), ring = joinCourses(near, part, bare, IDENTITY);
        expect(ring?.laps).toBe(3);
        expect(joinPart(worldOf(bare), near, part, 1.2)).toEqual(ring);
        expect(validateServerTrack(ring).ok).toBe(true);
    });
});
