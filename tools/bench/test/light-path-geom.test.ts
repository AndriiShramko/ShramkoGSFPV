// Lane n-path S1 (t7 plan Part B item 6; brief Decision 4): the light path's geometry, pure. NEG: on the S1 merge (n-route's
// contract, no light path) apps/fly/src/course/light-path-geom.ts does not exist and every test here fails.
import { describe, expect, it } from 'vitest';
import { levelLimits, route } from '@gsfpv/tracks';
import type { Route, RouteGate, RoutePoint, Vec3 } from '@gsfpv/tracks';
import {
    GROUND_GAP_M, LAMP_HEAD, LAMP_RATE_HZ, LAMP_STEP_M, LAMP_STEP_WARM_M, LIGHT_FAR, LIGHT_FLOWN, LOWER_SHARE, THREAD_LEVEL,
    lampHeadU, lampProfile, legLights, ribbonColours, ribbonMesh, ribbonPath, routeTurns, turnRule
} from '../../../apps/fly/src/course/light-path-geom';

const gate = (pos: Vec3, normal: Vec3, openingM = 2): RouteGate => ({ pos, normal, openingM });
/** a square lap of side `a` at height 3, flown counter-clockwise seen from above (four 90 degree corners) */
function square(a: number): RouteGate[] {
    return [gate([0, 3, 0], [1, 0, 0]), gate([a, 3, 0], [0, 0, -1]), gate([a, 3, -a], [-1, 0, 0]), gate([0, 3, -a], [0, 0, 1])];
}
/** a hand-made route: a straight of `l0` m along +x, an arc of `deg` degrees and radius `r` to the left (toward -z), a straight of `l1` m */
function arcRoute(l0: number, r: number, deg: number, l1: number): Route {
    const pts: RoutePoint[] = [];
    let s = 0;
    for (let x = 0; x < l0; x += 0.5) pts.push({ pos: [x, 3, 0], tangent: [1, 0, 0], curvature: 0, s: x, leg: 0 });
    s = l0;
    const th = (deg * Math.PI) / 180;
    const steps = Math.ceil((r * th) / 0.5);
    for (let k = 0; k <= steps; k++) {
        const a = (th * k) / steps;
        pts.push({ pos: [l0 + r * Math.sin(a), 3, -r + r * Math.cos(a)], tangent: [Math.cos(a), 0, -Math.sin(a)], curvature: 1 / r, s: s + r * a, leg: 0 });
    }
    s += r * th;
    const e = pts[pts.length - 1]!;
    for (let d = 0.5; d <= l1; d += 0.5) pts.push({ pos: [e.pos[0] + e.tangent[0] * d, 3, e.pos[2] + e.tangent[2] * d], tangent: e.tangent, curvature: 0, s: s + d, leg: 0 });
    return { points: pts, legs: [{ from: 0, to: 1, minRadiusM: r, turnDeg: deg, climbM: 0, feasible: true }], lengthM: s + l1 };
}
/** a hand-made route of straight legs from centre to centre every 0.5 m (the contract's S1 stub), so the geometry tests do not follow route()'s curve search */
function polyRoute(gates: readonly RouteGate[], closed: boolean): Route {
    const n = gates.length;
    const legCount = closed ? n : n - 1;
    const points: RoutePoint[] = [];
    const legs: Route['legs'] = [];
    let s = 0;
    for (let i = 0; i < legCount; i++) {
        const a = gates[i]!.pos;
        const b = gates[(i + 1) % n]!.pos;
        const d: Vec3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
        const l = Math.hypot(d[0], d[1], d[2]);
        const t: Vec3 = [d[0] / l, d[1] / l, d[2] / l];
        const steps = Math.max(1, Math.ceil(l / 0.5));
        for (let k = 0; k < steps; k++) points.push({ pos: [a[0] + (d[0] * k) / steps, a[1] + (d[1] * k) / steps, a[2] + (d[2] * k) / steps], tangent: t, curvature: 0, s: s + (l * k) / steps, leg: i });
        s += l;
        legs.push({ from: i, to: (i + 1) % n, minRadiusM: Infinity, turnDeg: 0, climbM: b[1] - a[1], feasible: true });
    }
    const last = closed ? gates[0]! : gates[n - 1]!;
    points.push({ pos: last.pos, tangent: points[points.length - 1]!.tangent, curvature: 0, s, leg: legCount - 1 });
    return { points, legs, lengthM: s };
}
const twoGates = [gate([0, 3, 0], [1, 0, 0]), gate([40, 3, 0], [1, 0, 0])];

describe('light path geometry (n-path S1)', () => {
    it('lies 45 % of the gate opening under the route, and at least 0.15 m over the known ground', () => {
        const gs = [gate([0, 3, 0], [1, 0, 0], 2), gate([30, 3, 0], [1, 0, 0], 4)];
        const r = polyRoute(gs, false);
        const p = ribbonPath(r, gs, { rule: turnRule('medium'), closed: false });
        expect(p.pos[0]![1]).toBeCloseTo(3 - LOWER_SHARE * 2, 6);
        expect(p.pos[p.pos.length - 1]![1]).toBeCloseTo(3 - LOWER_SHARE * 4, 6);
        const mid = p.s.findIndex((s) => s >= 15);
        expect(p.pos[mid]![1]).toBeCloseTo(3 - LOWER_SHARE * 3, 6);
        // just above the gate's lower edge, never through the middle of the view
        expect(p.pos[0]![1]).toBeGreaterThan(3 - 1);
        const high = ribbonPath(r, gs, { rule: turnRule('medium'), closed: false, ground: () => 2.5 });
        for (const q of high.pos) expect(q[1]).toBeGreaterThanOrEqual(2.5 + GROUND_GAP_M - 1e-9);
        const unknown = ribbonPath(r, gs, { rule: turnRule('medium'), closed: false, ground: () => null });
        expect(unknown.pos[0]![1]).toBeCloseTo(3 - LOWER_SHARE * 2, 6);
    });

    it('puts a lamp every 1.5 m on a straight, and a whole number of lamps round a lap', () => {
        const r = route(twoGates, levelLimits('beginner', 1, false));
        const p = ribbonPath(r, twoGates, { rule: turnRule('beginner'), closed: false });
        expect(p.u[p.u.length - 1]).toBeCloseTo(40 / LAMP_STEP_M, 6);
        expect(p.warm.every((w) => w === 0)).toBe(true);
        const sq = square(23);
        const lap = ribbonPath(route(sq, levelLimits('beginner', 1, true)), sq, { rule: turnRule('beginner'), closed: true });
        const end = lap.u[lap.u.length - 1]!;
        expect(Math.abs(end - Math.round(end))).toBeLessThan(1e-9);
    });

    it('rides the real route() (n-route S3): a rounded square lap, warm before its corners, lamps a whole number round it', () => {
        const sq = square(30);
        const r = route(sq, levelLimits('beginner', 1, true));
        expect(r.points.some((q) => q.curvature > 0)).toBe(true); // the real curve, not straight legs
        const p = ribbonPath(r, sq, { rule: turnRule('beginner'), closed: true });
        expect(p.pos.every((q) => q.every(Number.isFinite))).toBe(true);
        expect(p.turns.filter((t) => t.sharp).length).toBeGreaterThanOrEqual(4); // 90 degree corners are past Beginner's usual
        expect(p.warm.some((w) => w === 1)).toBe(true);
        expect(p.warm.some((w) => w === 0)).toBe(true);
        const end = p.u[p.u.length - 1]!;
        expect(Math.abs(end - Math.round(end))).toBeLessThan(1e-9);
        expect(ribbonMesh(p).vertexCount).toBe(4 * p.pos.length);
    });

    it('warms and bunches the lamps in the metres before a turn sharper than the level allows, calm elsewhere', () => {
        const sq = square(30);
        const r = polyRoute(sq, true);
        const p = ribbonPath(r, sq, { rule: turnRule('beginner'), closed: true });
        // four corners, all sharp (a corner of straight legs has no radius); the lap's seam at gate 0 is one of them
        expect(p.turns.filter((t) => t.sharp).length).toBe(4);
        const w = (s: number): number => p.warm[p.s.findIndex((v) => v >= s)]!;
        expect(w(25)).toBe(1); // 5 m before the corner at 30 m
        expect(w(15)).toBe(0); // the middle of a side
        expect(w(115)).toBe(1); // before the seam corner at gate 0 (120 m)
        const du = (s: number): number => { const i = p.s.findIndex((v) => v >= s); return (p.u[i + 1]! - p.u[i]!) / (p.s[i + 1]! - p.s[i]!); };
        expect(du(25)).toBeGreaterThan(du(15) * 1.6);
        expect(1 / du(15)).toBeCloseTo(LAMP_STEP_M, 1);
        expect(1 / du(25)).toBeCloseTo(LAMP_STEP_WARM_M, 1);
    });

    it('takes the level into account: a 60 degree arc of radius 5 is usual for Intermediate, sharp for Beginner', () => {
        const r = arcRoute(20, 5, 60, 20);
        const med = routeTurns(r, turnRule('medium'));
        expect(med.length).toBe(1);
        expect(med[0]!.deg).toBeCloseTo(60, 0);
        expect(med[0]!.minRadiusM).toBeGreaterThan(4.5);
        expect(med[0]!.sharp).toBe(false);
        expect(routeTurns(r, turnRule('beginner'))[0]!.sharp).toBe(true);
        expect(routeTurns(arcRoute(20, 5, 120, 20), turnRule('medium'))[0]!.sharp).toBe(true);
        expect(routeTurns(arcRoute(20, 40, 20, 20), turnRule('pro')).length).toBe(0);
        // the warm stretch starts before the arc, not in it
        const gs = [gate([0, 3, 0], [1, 0, 0]), gate([40, 3, -40], [0, 0, -1])];
        const p = ribbonPath(arcRoute(20, 5, 120, 20), gs, { rule: turnRule('medium'), closed: false });
        expect(p.warm[p.s.findIndex((v) => v >= 14)]).toBe(1);
        expect(p.warm[p.s.findIndex((v) => v >= 5)]).toBe(0);
    });

    it('lights the next two legs full, farther legs a third, flown legs a fifth; Next gates only the two; Off none', () => {
        expect(legLights(5, 5, 2, true, 'lap')).toEqual([LIGHT_FLOWN, 1, 1, LIGHT_FAR, LIGHT_FAR]);
        expect(legLights(5, 5, 0, true, 'lap')).toEqual([1, LIGHT_FAR, LIGHT_FAR, LIGHT_FAR, 1]);
        expect(legLights(5, 5, 4, true, 'lap')).toEqual([LIGHT_FLOWN, LIGHT_FLOWN, LIGHT_FLOWN, 1, 1]);
        expect(legLights(5, 5, 2, true, 'next')).toEqual([0, 1, 1, 0, 0]);
        expect(legLights(5, 5, 2, true, 'off')).toEqual([0, 0, 0, 0, 0]);
        expect(legLights(3, 4, 4, false, 'lap')).toEqual([LIGHT_FLOWN, LIGHT_FLOWN, LIGHT_FLOWN]);
        expect(legLights(3, 4, -1, false, 'lap')).toEqual([1, 1, 1]);
        expect(LIGHT_FAR).toBeCloseTo(1 / 3, 6);
        expect(LIGHT_FLOWN).toBeCloseTo(1 / 5, 6);
    });

    it('builds one mesh (strip and fin) and colours it per leg without rebuilding it', () => {
        const sq = square(20);
        const p = ribbonPath(polyRoute(sq, true), sq, { rule: turnRule('medium'), closed: true });
        const m = ribbonMesh(p);
        const n = p.pos.length;
        expect(m.vertexCount).toBe(4 * n);
        expect(m.positions.length).toBe(12 * n);
        expect(m.indices.length).toBe(12 * (n - 1));
        expect(Math.max(...m.indices)).toBeLessThan(m.vertexCount);
        const c1 = ribbonColours(p, legLights(p.legCount, 4, 1, true, 'lap'));
        const c2 = ribbonColours(p, legLights(p.legCount, 4, 3, true, 'lap'), c1);
        expect(c2).toBe(c1); // the same buffer rewritten when the next gate changes
        const calm = p.warm.findIndex((w) => w === 0);
        const warm = p.warm.findIndex((w) => w === 1);
        expect(c1[calm * 16 + 2]!).toBeGreaterThan(c1[calm * 16]!); // calm: blue over red
        expect(c1[warm * 16]!).toBeGreaterThan(c1[warm * 16 + 2]!); // warm: red over blue
        // S2: an unlit leg (mode 'next') has alpha 0, so the material's alpha test drops it in the same draw call
        const lights = legLights(p.legCount, 4, 1, true, 'next');
        const c3 = ribbonColours(p, lights);
        const dark = p.leg.findIndex((l) => lights[l] === 0);
        const lit = p.leg.findIndex((l) => lights[l]! > 0);
        expect(c3[dark * 16 + 3]).toBe(0);
        expect(c3[lit * 16 + 3]).toBe(1);
    });

    it('runs the lamps forward along the flight at 8 m/s on a straight, a bright head with a short tail behind it', () => {
        const dt = 0.01;
        const du = lampHeadU(1 + dt, 0) - lampHeadU(1, 0);
        expect((du / dt) * LAMP_STEP_M).toBeCloseTo(8, 6);
        expect(LAMP_RATE_HZ * LAMP_STEP_M).toBeCloseTo(8, 6);
        expect(lampProfile(LAMP_HEAD)).toBeCloseTo(1, 6);
        expect(lampProfile(LAMP_HEAD - 0.1)).toBeGreaterThan(lampProfile(LAMP_HEAD + 0.1));
        expect(lampProfile(LAMP_HEAD - 0.6)).toBe(THREAD_LEVEL);
        expect(THREAD_LEVEL).toBeGreaterThan(0); // the dim thread shows the whole lap between lamps
    });
});
