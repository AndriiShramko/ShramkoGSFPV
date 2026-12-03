// Lane n-route2 (moved out of gen4-place-audit.ts at the merge of w1-forbid): what a path-first course measures by its
// level's route limits (route.ts LEVEL_TABLE, levelLimits, courseRouteLimits), the level rules it is judged by and a top
// view of it. Used by gen-quality.ts (docs/gen-quality.md); pure but for the PNG.
import { sphereOverlaps } from '@gsfpv/collision';
import type { VoxelCollision } from '@gsfpv/collision';
import { GENERATOR_VERSION_ROUTE, LEVEL_TABLE, RING_DIAMETER_M, RING_MIN_FREE_M, TURN_TOL_DEG, WALL_REACH_OPENINGS, courseRouteLimits, craftScaleOf, gateSpanM, levelLimits, route, routeGates, wallWithinReach, yawOfDir } from '@gsfpv/tracks';
import type { CourseLevel, SceneTransform, TrackFile, Vec3 } from '@gsfpv/tracks';
import { pngBytes } from './sonic-track-check';

const r2 = (n: number): number => Math.round(n * 100) / 100;

/** what the route audit measures of one course (flown m, degrees) */
export interface RouteMeasure {
    readonly generation: 'route' | 'walk';
    readonly routeScale: number;
    readonly gates: number;
    readonly minRadiusM: number;
    readonly maxTurnDeg: number;
    readonly maxClimbM: number;
    readonly minAirM: number;
    readonly lapM: number;
    readonly startM: number;
    readonly startFacingDeg: number;
    readonly nearShare: number;
    readonly spanM: number;
    readonly infeasibleLegs: number;
    /** lane n-route2 S4: a lap (laps over 1); false: the level's open course, judged by LEVEL_TABLE[level].open (absent: a lap) */
    readonly closed?: boolean;
}

/** the largest free sphere at p up to `cap` (bisection, 1 cm) */
function airAt(col: VoxelCollision, p: readonly number[], cap: number): number {
    const o = { x: 0, y: 0, z: 0 };
    if (!col.querySphere(p[0]!, p[1]!, p[2]!, cap, o)) return cap;
    let lo = 0, hi = cap;
    while (hi - lo > 0.01) {
        const m = (lo + hi) / 2;
        if (col.querySphere(p[0]!, p[1]!, p[2]!, m, o)) hi = m;
        else lo = m;
    }
    return lo;
}

/** the route of a planned course and its numbers; `walls` flown (scale 1 here) */
export function measureRoute(track: TrackFile, start: { pos: Vec3; yawDeg: number }, walls: VoxelCollision, T: SceneTransform, level: CourseLevel, craftR: number, closed: boolean): RouteMeasure {
    // the course's own limits: a lap shrunk for a small scan is judged by the radius and straight it was laid by
    const limits = courseRouteLimits(track, level, craftScaleOf(craftR), closed);
    const gates = routeGates(track, T);
    const rt = route(gates, limits, { col: walls, transform: T });
    const legs = rt.legs;
    const cap = 2 * limits.clearanceM;
    let minAir = cap;
    for (const p of rt.points) minAir = Math.min(minAir, airAt(walls, p.pos, cap));
    let near = 0;
    for (const g of gates) {
        const k = g.openingM / RING_DIAMETER_M;
        if (wallWithinReach(walls, g.pos, Math.max(RING_MIN_FREE_M * k, limits.clearanceM) + WALL_REACH_OPENINGS * g.openingM)) near++;
    }
    const g0 = gates[0]!;
    const d: Vec3 = [g0.pos[0] - start.pos[0], g0.pos[1] - start.pos[1], g0.pos[2] - start.pos[2]];
    const startM = Math.sqrt(d[0] * d[0] + d[1] * d[1] + d[2] * d[2]);
    const facing = Math.abs(((yawOfDir(d) - start.yawDeg + 540) % 360) - 180);
    const params = (track.generator?.params ?? {}) as { scale?: number };
    const version = String(track.generator?.version ?? '');
    return {
        generation: version.startsWith(`${GENERATOR_VERSION_ROUTE}.`) ? 'route' : 'walk',
        routeScale: params.scale ?? 0,
        gates: gates.length,
        minRadiusM: r2(Math.min(...legs.map((l) => l.minRadiusM))),
        maxTurnDeg: r2(Math.max(...legs.map((l) => l.turnDeg))),
        maxClimbM: r2(Math.max(...legs.map((l) => Math.abs(l.climbM)))),
        minAirM: r2(minAir),
        lapM: r2(rt.lengthM),
        startM: r2(startM),
        startFacingDeg: r2(facing),
        nearShare: r2(near / gates.length),
        spanM: r2(gateSpanM(gates)),
        infeasibleLegs: legs.filter((l) => !l.feasible).length,
        closed
    };
}

/** the level rules of a course, by name (gen-quality's `level.<rule>` breaks; their why: thresholds.json levelRules) */
export const LEVEL_RULES = ['turn', 'radius', 'gates', 'start', 'lap', 'climb'] as const;
export type LevelRule = (typeof LEVEL_RULES)[number];
/** one level rule of one course: its measured value, its limit as text, kept or broken */
export interface LevelCheck { readonly rule: LevelRule; readonly value: number; readonly limit: string; readonly ok: boolean }

/**
 * The level rules a course is judged by, every number from LEVEL_TABLE at the flown craft's scale (levelLimits): the
 * largest turn, the smallest radius, the gates a lap, the straight before gate 1 (the craft at most 2 m beyond it, facing
 * gate 1 within 15 deg), the lap's length, the largest climb gate to gate. A lap laid smaller than the level's
 * (routeScale < 1, a small scan) keeps its turns, gates and heights; its radius and lap shrink with it. A walk is judged
 * by the same numbers (its turns are what a beginner must never get). An open course (laps 1: the level's open course
 * where no lap fits, or an open walk) has the level's open row for its gates and length (LEVEL_TABLE[level].open).
 */
export function levelChecks(m: RouteMeasure, level: CourseLevel, craftR: number): LevelCheck[] {
    const t = LEVEL_TABLE[level];
    const row = m.closed === false ? { gatesMin: t.open.gatesMin, gatesMax: t.open.gatesMax, lapMinM: t.open.lengthMinM, lapMaxM: t.open.lengthMaxM } : t;
    const k = craftScaleOf(craftR);
    const lim = levelLimits(level, k, true);
    const s = m.routeScale > 0 ? Math.min(1, m.routeScale) : 1;
    const lapMax = r2(row.lapMaxM * k * Math.max(1, m.routeScale) + 1), lapMin = s < 1 ? 0 : r2(row.lapMinM * k - 1);
    const startMax = r2(lim.straightM + 2);
    return [
        { rule: 'turn', value: m.maxTurnDeg, limit: `<= ${lim.maxTurnDeg}`, ok: m.maxTurnDeg <= lim.maxTurnDeg + TURN_TOL_DEG },
        { rule: 'radius', value: m.minRadiusM, limit: `>= ${r2(lim.minRadiusM * s)}`, ok: m.minRadiusM >= lim.minRadiusM * s - 0.05 },
        { rule: 'gates', value: m.gates, limit: `${row.gatesMin}-${row.gatesMax}`, ok: m.gates >= row.gatesMin && m.gates <= row.gatesMax },
        { rule: 'start', value: m.startM, limit: `<= ${startMax} m, facing <= 15 deg (${m.startFacingDeg})`, ok: m.startM <= startMax && m.startFacingDeg <= 15 },
        { rule: 'lap', value: m.lapM, limit: `${lapMin}-${lapMax}`, ok: m.lapM <= lapMax && m.lapM >= lapMin },
        { rule: 'climb', value: m.maxClimbM, limit: `<= ${r2(lim.maxClimbM)}`, ok: m.maxClimbM <= lim.maxClimbM + 0.01 }
    ];
}

/** 3 x 5 digits and the point, one row a string (the radius numbers of the top view) */
const FONT: Record<string, readonly string[]> = {
    '0': ['111', '101', '101', '101', '111'], '1': ['010', '110', '010', '010', '111'], '2': ['111', '001', '111', '100', '111'],
    '3': ['111', '001', '111', '001', '111'], '4': ['101', '101', '111', '001', '001'], '5': ['111', '100', '111', '001', '111'],
    '6': ['111', '100', '111', '101', '111'], '7': ['111', '001', '010', '010', '010'], '8': ['111', '101', '111', '101', '111'],
    '9': ['111', '101', '111', '001', '111'], '.': ['000', '000', '000', '000', '010']
};

/** A top view of a course: the scan between the route's lowest and highest point (dark), the flown route (blue; red on an
 *  infeasible leg), the gates (orange bars, green centre, gate 1 larger), the start (blue dot) and each leg's smallest
 *  radius in m beside its tightest point. */
export function routeView(track: TrackFile, start: { pos: Vec3 }, walls: VoxelCollision, T: SceneTransform, level: CourseLevel, craftR: number, closed: boolean): Buffer {
    const limits = courseRouteLimits(track, level, craftScaleOf(craftR), closed);
    const gates = routeGates(track, T);
    const rt = route(gates, limits, { col: walls, transform: T });
    const pts = [...rt.points.map((p) => p.pos), start.pos];
    const pad = 8;
    const x0 = Math.min(...pts.map((p) => p[0])) - pad, x1 = Math.max(...pts.map((p) => p[0])) + pad;
    const z0 = Math.min(...pts.map((p) => p[2])) - pad, z1 = Math.max(...pts.map((p) => p[2])) + pad;
    const yLo = Math.min(...pts.map((p) => p[1])) - 0.5, yHi = Math.max(...pts.map((p) => p[1])) + 0.5;
    const ppm = Math.min(12, 1400 / Math.max(x1 - x0, z1 - z0));
    const W = Math.ceil((x1 - x0) * ppm), H = Math.ceil((z1 - z0) * ppm);
    const img = new Uint8Array(W * H * 3).fill(235);
    for (let j = 0; j < H; j++)
        for (let i = 0; i < W; i++) {
            const x = x0 + (i + 0.5) / ppm, z = z0 + (j + 0.5) / ppm;
            let hit = false;
            for (let y = yLo; y <= yHi && !hit; y += 0.5) hit = sphereOverlaps(walls, x, y, z, 0.5 / ppm);
            if (hit) img.fill(70, (j * W + i) * 3, (j * W + i) * 3 + 3);
        }
    const put = (i: number, j: number, rgb: readonly number[]): void => {
        if (i < 0 || j < 0 || i >= W || j >= H) return;
        img.set(rgb, (j * W + i) * 3);
    };
    const dot = (x: number, z: number, rgb: readonly number[], r: number): void => {
        const i = Math.round((x - x0) * ppm), j = Math.round((z - z0) * ppm);
        for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) put(i + di, j + dj, rgb);
    };
    const line = (a: Vec3, b: Vec3, rgb: readonly number[], r: number): void => {
        const n = Math.max(2, Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2]) * ppm));
        for (let k = 0; k <= n; k++) dot(a[0] + ((b[0] - a[0]) * k) / n, a[2] + ((b[2] - a[2]) * k) / n, rgb, r);
    };
    const text = (x: number, z: number, t: string, rgb: readonly number[]): void => {
        const i0 = Math.round((x - x0) * ppm) + 6, j0 = Math.round((z - z0) * ppm) - 5;
        [...t].forEach((ch, c) =>
            (FONT[ch] ?? []).forEach((row, rj) => [...row].forEach((bit, ri) => {
                if (bit === '1') for (let q = 0; q < 4; q++) put(i0 + c * 8 + ri * 2 + (q & 1), j0 + rj * 2 + (q >> 1), rgb);
            })));
    };
    for (let i = 0; i + 1 < rt.points.length; i++) line(rt.points[i]!.pos, rt.points[i + 1]!.pos, rt.legs[rt.points[i]!.leg]?.feasible === false ? [210, 30, 30] : [30, 100, 230], 1);
    gates.forEach((g, k) => {
        const ex: Vec3 = [-g.normal[2], 0, g.normal[0]];
        const h = g.openingM / 2;
        line([g.pos[0] - ex[0] * h, 0, g.pos[2] - ex[2] * h], [g.pos[0] + ex[0] * h, 0, g.pos[2] + ex[2] * h], [235, 110, 20], 1);
        dot(g.pos[0], g.pos[2], [20, 160, 60], k === 0 ? 4 : 2);
    });
    dot(start.pos[0], start.pos[2], [20, 40, 200], 4);
    rt.legs.forEach((leg, li) => {
        let best: { pos: Vec3; c: number } | null = null;
        for (const p of rt.points) if (p.leg === li && (!best || p.curvature > best.c)) best = { pos: p.pos, c: p.curvature };
        if (best) text(best.pos[0], best.pos[2], leg.minRadiusM.toFixed(1), leg.feasible ? [0, 0, 0] : [210, 30, 30]);
    });
    return pngBytes(W, H, img);
}

