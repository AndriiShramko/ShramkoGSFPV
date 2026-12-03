// Lane n-level2 S4: the editor by the route (the owner's eye, 2026-11-20: (b) "a gate he added was red: a click on a leg gave
// a red gate", (c) "the first click in an empty course added nothing"; on the head 61ea71ec the probe n-level2-defects.mjs saw
// both: b leg-wall x2, gate-wall, gate-direction; c leg-wall, gate-wall, gate-direction). Pure: placeFor and placeWarnings.
// NEG: on the base d1f3525d placeFor takes no sight (a click on the route's curve lands on the wall behind it, an empty
// course's gate stands at the wall hit with no start), and placeWarnings has no route rule (the straight chord's 35 degrees).
import { describe, expect, it } from 'vitest';
import { freeSpace, generateCourse, levelLimits, openEditor, route, upgradeTrack } from '@gsfpv/tracks';
import type { Course, CourseCheck, RouteGate } from '@gsfpv/tracks';
import { IDENTITY, SPAWN_A, threeRooms } from '../../../packages/tracks/test/worlds';
import { FIRST_NEAR_M, FIRST_RUN_M, placeFor, type Placement, type RouteAt } from '../../../apps/fly/src/course/editor/add-place';
import { nearOnSegment, yawFacing } from '../../../apps/fly/src/course/editor/course-line';
import { gateFlownPose, type Q4, type V3 } from '../../../apps/fly/src/course/editor/drag';
import { placeWarnings } from '../../../apps/fly/src/course/editor/warn';

const walls = threeRooms();
const base = upgradeTrack(generateCourse(freeSpace(walls, { spawn: SPAWN_A }), walls, { seed: 7, scene: { id: '0000aaaa', version: 1 }, transform: IDENTITY, created: '2026-11-19T00:00:00.000Z' }));
const off: CourseCheck = () => [];
const TR = [1, 0, 0, 0] as const;

/** v turned by q (w, x, y, z) */
function rot(q: Q4, v: V3): V3 {
    const [w, x, y, z] = q;
    const cx = y * v[2] - z * v[1], cy = z * v[0] - x * v[2], cz = x * v[1] - y * v[0];
    return [v[0] + 2 * (w * cx + y * cz - z * cy), v[1] + 2 * (w * cy + z * cx - x * cz), v[2] + 2 * (w * cz + x * cy - y * cx)];
}
const heading = (dx: number, dz: number): number => (Math.atan2(dx, -dz) * 180) / Math.PI;
const headingOf = (q: Q4): number => {
    const a = rot(q, [0, 0, -1]);
    return heading(a[0], a[2]);
};
const apart = (a: number, b: number): number => Math.abs(((a - b + 540) % 360) - 180);
const dist = (a: V3, b: V3): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const yawQ = (deg: number): Q4 => yawFacing(Math.sin((deg * Math.PI) / 180), -Math.cos((deg * Math.PI) / 180));

/** a course of upright gates at `at` turned to `deg` (the heading they are passed along), course frame = flown */
function course(at: readonly V3[], deg: readonly number[], laps = 1): Course {
    const g0 = base.gates[0]!;
    const gates = at.map((p, i) => ({ ...g0, id: `g${i + 1}`, pos: [p[0], p[1], p[2]] as [number, number, number], quat: yawQ(deg[i]!) as [number, number, number, number] }));
    return { ...base, laps, gates, start: base.start ? { ...base.start, pos: [at[0]![0], at[0]![1], at[0]![2] + 1] } : null };
}
const openingM = (c: Course): number => {
    const s = c.gates[0]!.shape;
    return s.kind === 'ring' ? s.diameter : 'side' in s ? s.side : 1;
};
/** the route of `c` (flown = course frame) at `level`, as the page's addSight gives it */
function routeOf(c: Course, level: 'beginner' | 'medium' | 'pro'): { at: RouteAt[]; limits: ReturnType<typeof levelLimits> } {
    const rg: RouteGate[] = c.gates.map((g) => ({ pos: [...g.pos] as V3, normal: rot(g.quat as Q4, [0, 0, -1]), openingM: openingM(c) }));
    const limits = levelLimits(level, 1, c.laps > 1);
    return { at: route(rg, limits).points.map((q) => ({ pos: q.pos as V3, tangent: q.tangent as V3, leg: q.leg, s: q.s })), limits };
}

// a medium corner: gate 1 passed toward -z, gate 2 20 m right and 20 m on, passed toward +x (90 deg: the level's largest)
const corner = course([[0, 2, 0], [20, 2, -20]], [0, 90]);
const cornerRoute = routeOf(corner, 'medium');
/** the route point half way along leg 1 and its distance from the straight chord */
const mid = cornerRoute.at[Math.floor(cornerRoute.at.length / 2)]!;

describe('n-level2 S4 b: a click on a route course leg puts the gate on the route, along its tangent', () => {
    it('the clicked point of the curve, after the leg first gate, turned along the tangent there', () => {
        expect(nearOnSegment(corner.gates[0]!.pos as V3, corner.gates[1]!.pos as V3, mid.pos).dist).toBeGreaterThan(2); // the chord cuts the corner
        const o: V3 = [mid.pos[0] - 4, mid.pos[1] + 6, mid.pos[2] + 6];
        const l = dist(o, mid.pos);
        const d: V3 = [(mid.pos[0] - o[0]) / l, (mid.pos[1] - o[1]) / l, (mid.pos[2] - o[2]) / l];
        const p = placeFor(openEditor(corner, off, 0), TR, { o, d, hit: l + 15 }, 0, { route: cornerRoute.at });
        expect(p.after).toBe(0);
        expect(dist(p.pos, mid.pos)).toBeLessThan(0.05);
        expect(apart(headingOf(p.quat), heading(mid.tangent[0], mid.tangent[2]))).toBeLessThan(1);
        expect(Math.abs(p.quat[1]) + Math.abs(p.quat[3])).toBeLessThan(1e-12); // upright: a turn about the vertical only
    });
    it('the ribbon drawn under the route counts as the route (the click on the lowered light path)', () => {
        const low: V3 = [mid.pos[0], mid.pos[1] - 0.6, mid.pos[2]];
        const o: V3 = [low[0] - 4, low[1] + 6, low[2] + 6];
        const l = dist(o, low);
        const d: V3 = [(low[0] - o[0]) / l, (low[1] - o[1]) / l, (low[2] - o[2]) / l];
        const p = placeFor(openEditor(corner, off, 0), TR, { o, d, hit: l + 15 }, 0, { route: cornerRoute.at, lowerM: 0.6 });
        expect(p.after).toBe(0);
        expect(dist(p.pos, mid.pos)).toBeLessThan(0.05);
    });
    it('of the places along the leg, the nearest one the page accepts; the gate so placed raises no warning at the level', () => {
        const rule = { limits: cornerRoute.limits, walls: null };
        const warnsAt = (p: Placement): number => {
            const g = { ...corner.gates[0]!, id: 'new', pos: [...p.pos] as [number, number, number], quat: [...p.quat] as [number, number, number, number] };
            const c: Course = { ...corner, gates: [corner.gates[0]!, g, corner.gates[1]!] };
            return placeWarnings(c, 1, gateFlownPose(g, TR), TR, null, 0.5, rule).length;
        };
        const o: V3 = [mid.pos[0] - 4, mid.pos[1] + 6, mid.pos[2] + 6];
        const l = dist(o, mid.pos);
        const d: V3 = [(mid.pos[0] - o[0]) / l, (mid.pos[1] - o[1]) / l, (mid.pos[2] - o[2]) / l];
        let asked = 0;
        const p = placeFor(openEditor(corner, off, 0), TR, { o, d, hit: l + 15 }, 0, {
            route: cornerRoute.at,
            holds: (q) => {
                asked++;
                return dist(q.pos, mid.pos) > 1.5 && warnsAt(q) === 0;
            }
        });
        expect(asked).toBeGreaterThan(1);
        expect(dist(p.pos, mid.pos)).toBeGreaterThan(1.5);
        expect(Math.min(...cornerRoute.at.map((q) => dist(q.pos, p.pos)))).toBeLessThan(0.3); // on the route
        expect(warnsAt(p)).toBe(0);
    });
});

describe('n-level2 S4 c: the first click in an empty course: gate 1 in free air in front of the eye, level, facing away', () => {
    const empty = { ...openEditor(corner, off, 0), course: { ...corner, gates: [] }, selected: -1 };
    const o: V3 = [0, 3, 0];
    const raw: V3 = [1, -0.3, -1];
    const n = Math.hypot(...raw);
    const d: V3 = [raw[0] / n, raw[1] / n, raw[2] / n];
    it('the farthest place the page accepts on the ray, the start the run in before it', () => {
        const p = placeFor(empty, TR, { o, d, hit: 10 }, 0.8, { holds: (q) => dist(q.pos, o) <= 5 + 1e-9 });
        expect(p.after).toBe(-1);
        const m = dist(p.pos, o);
        expect(m).toBeLessThanOrEqual(5 + 1e-9);
        expect(m).toBeGreaterThan(4.4); // the farthest of the 0.5 m steps
        expect(m).toBeGreaterThanOrEqual(FIRST_NEAR_M);
        // on the ray: in front of the eye where the pilot clicked
        expect(dist(p.pos, [o[0] + d[0] * m, o[1] + d[1] * m, o[2] + d[2] * m])).toBeLessThan(1e-9);
        expect(Math.abs(p.quat[1]) + Math.abs(p.quat[3])).toBeLessThan(1e-12);
        expect(apart(headingOf(p.quat), heading(d[0], d[2]))).toBeLessThan(1e-6); // away from the eye
        expect(p.start).toBeDefined();
        const h = Math.hypot(d[0], d[2]);
        expect(dist(p.start!.pos, [p.pos[0] - (d[0] / h) * FIRST_RUN_M, p.pos[1], p.pos[2] - (d[2] / h) * FIRST_RUN_M])).toBeLessThan(1e-9);
        expect(apart(p.start!.yawDeg, heading(d[0], d[2]))).toBeLessThan(1e-6);
    });
    it('a ray straight down still faces somewhere level; a ready piece takes the same place (the same placeFor)', () => {
        const p = placeFor(empty, TR, { o, d: [0, -1, 0], hit: 3 }, 0.8, { holds: () => true });
        expect(Math.abs(p.quat[1]) + Math.abs(p.quat[3])).toBeLessThan(1e-12);
        expect(p.start).toBeDefined();
    });
});

describe('n-level2 S4: warn.ts sharp-turn by the route at the course level', () => {
    // gate 2 passed 30 deg off the straight chord (the check's 35 deg let it be) but 56.6 deg off gate 1's way: over
    // Beginner's 35 deg turn, inside Medium's 90
    const chordDeg = heading(20, -40);
    const c = course([[0, 2, 0], [20, 2, -40]], [0, chordDeg + 30]);
    const pose = gateFlownPose(c.gates[1]!, TR);
    it('Beginner: sharp-turn on gate 2; the straight rule (no route rule) says nothing', () => {
        const rule = { limits: levelLimits('beginner', 1, false), walls: null };
        expect(placeWarnings(c, 1, pose, TR, null, 0.5, rule).map((w) => w.code)).toContain('sharp-turn');
        expect(placeWarnings(c, 1, pose, TR, null, 0.5).map((w) => w.code)).not.toContain('sharp-turn');
    });
    it('Medium and Pro: no sharp-turn for the same gates', () => {
        for (const level of ['medium', 'pro'] as const) {
            const rule = { limits: levelLimits(level, 1, false), walls: null };
            expect(placeWarnings(c, 1, pose, TR, null, 0.5, rule).map((w) => w.code)).not.toContain('sharp-turn');
        }
    });
});
