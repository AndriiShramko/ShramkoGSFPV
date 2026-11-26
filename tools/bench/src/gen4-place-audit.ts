// Lane gen4a, stage A3: planCourse (packages/tracks/src/plan.ts) over the baked walls and the CDN walls of the catalogue
// scans, every level x spread x seed, each course judged by the rules of design gen4.md section 6 (G1-G7). Node only, no
// browser. One row per plan: the answer, its stats, the time and PASS/FAIL per rule; a summary per rule at the end.
//   npx tsx src/gen4-place-audit.ts [--walls DIR] [--scenes a,b] [--seeds 1,2,3] [--levels beginner,pro] [--enlarged] [--out FILE]
import { existsSync, readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { openVoxelCollision, sphereOverlaps } from '@gsfpv/collision';
import type { VoxelCollision, VoxelMetadata } from '@gsfpv/collision';
import { FIT_BUDGET_MS, FIVE_INCH_RADIUS_M, GENERATOR_VERSION_ROUTE, LEVELS, LEVEL_TABLE, RING_DIAMETER_M, RING_MIN_DRONE_DIAMETERS, RING_MIN_FREE_M, SMALLEST_DRONE_RADIUS_M, TURN_TOL_DEG, WALL_REACH_OPENINGS, WIDE_EXTENT_SHARE, WIDE_SPAN, analyzeScan, courseRouteLimits, craftScaleOf, flownCollision, gateSpanM, levelLimits, planCourse, planRules, route, routeGates, validateServerTrack, wallWithinReach, yawOfDir } from '@gsfpv/tracks';
import type { CourseLevel, CourseRequest, CourseSpread, SceneTransform, TrackFile, Vec3 } from '@gsfpv/tracks';
import { loadScene } from './scenes';
import { pngBytes } from './sonic-track-check';

function arg(name: string): string | null {
    const i = process.argv.indexOf(name);
    return i >= 0 && process.argv[i + 1] ? process.argv[i + 1]! : null;
}
const r3 = (n: number): number => Math.round(n * 1000) / 1000;

/** the scans read from the CDN as the page does (no baked walls in the release folder) */
const CDN_SCENES = ['5dfeb49b', '7a475d38', '39e63ce9'];
/** the owner flew these enlarged (brief lines 537-540 and 579): --enlarged plans them at x15 too */
const ENLARGED = ['5dfeb49b', 'ab5efa0e'];
/** design section 6 */
const LUBLIN = '2f1ddf5f', WINTER_GARDEN = '7a475d38', SKULL = '5dfeb49b';
const GOOD_COMPACT = 0.8, GOOD_WIDE = 0.6, CITY_NEAR_MAX = 0.2;
/** gap-gen S3 (G6): plants flown at the owner's size keep this share of gates under the leaves' top */
const PLANTS_UNDER_TOP = 0.8;
/** lane n-route S5: `--levels` (alone or with a list) plans generation 3 (the route first) at the 5 inch scale and judges
 *  every course by its level's route limits (docs/course-levels.md); without it the audit is gen4a's, unchanged */
const ROUTE_MODE = process.argv.includes('--levels');
const levelList = arg('--levels');
const LEVEL_NAMES: CourseLevel[] = (levelList && !levelList.startsWith('--') ? (levelList.split(',') as CourseLevel[]) : null) ?? ['beginner', 'medium', 'pro'];
const SPREADS: CourseSpread[] = (arg('--spreads')?.split(',') as CourseSpread[] | undefined) ?? ['compact', 'wide'];
/** route mode: `--shots DIR` writes a top view of the first seed's compact course per scene x level (n-route-<id>-<level>.png) */
const SHOTS = arg('--shots');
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
        infeasibleLegs: legs.filter((l) => !l.feasible).length
    };
}

/** the level rules a course is judged by (route mode); a lap laid smaller than the level's (routeScale < 1, a small scan)
 *  keeps its turns and heights, its radius and lap shrink with it */
export function routeRules(m: RouteMeasure, level: CourseLevel, craftR: number): Record<string, boolean> {
    const t = LEVEL_TABLE[level];
    const k = craftScaleOf(craftR);
    const lim = levelLimits(level, k, true);
    const s = m.routeScale > 0 ? Math.min(1, m.routeScale) : 1;
    return {
        route: m.generation === 'route',
        gatesN: m.gates >= t.gatesMin && m.gates <= t.gatesMax,
        radius: m.minRadiusM >= lim.minRadiusM * s - 0.05,
        turn: m.maxTurnDeg <= lim.maxTurnDeg + TURN_TOL_DEG,
        climb: m.maxClimbM <= lim.maxClimbM + 0.01,
        lap: m.lapM <= t.lapMaxM * k * Math.max(1, m.routeScale) + 1 && (s < 1 || m.lapM >= t.lapMinM * k - 1),
        startAt: m.startM <= lim.straightM + 2 && m.startFacingDeg <= 15
    };
}

function wallsFromDir(dir: string): VoxelCollision {
    const meta = JSON.parse(readFileSync(join(dir, 'scene.voxel.json'), 'utf8')) as VoxelMetadata;
    let bin: Uint8Array = readFileSync(join(dir, 'scene.voxel.bin'));
    if (bin[0] === 0x1f && bin[1] === 0x8b) bin = gunzipSync(bin);
    return openVoxelCollision(meta, bin);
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

async function main(): Promise<void> {
    const root = arg('--walls') ?? 'U:/Temp/gsfpv-train3/walls/release';
    const out = arg('--out') ?? join(import.meta.dirname, '../../../evidence/2026-11-19/gen4/place.json');
    const only = arg('--scenes')?.split(',') ?? null;
    const seeds = (arg('--seeds') ?? '1,2,3').split(',').map(Number);
    // a 65 mm whoop: the owner's smallest craft, the hardest fit (G1); the route audit flies the level table's 5 inch
    const craftR = ROUTE_MODE ? Number(arg('--craft') ?? FIVE_INCH_RADIUS_M) : SMALLEST_DRONE_RADIUS_M;
    /** route mode: the compact span of each scene x level x seed, for the wide course's ratio */
    const compactSpan = new Map<string, number>();
    const D = 2 * craftR;
    const baked = existsSync(root) ? readdirSync(root).filter((d) => /^[0-9a-f]{8}$/.test(d)) : [];
    const newest = (id: string): { dir: string; version: number } => {
        const v = Math.max(...readdirSync(join(root, id)).map((d) => /^v(\d+)$/.exec(d)).filter((m): m is RegExpExecArray => !!m).map((m) => Number(m[1])));
        return { dir: join(root, id, `v${v}`), version: v };
    };
    const all = [...baked.map((id) => ({ id, ...newest(id) })), ...CDN_SCENES.map((id) => ({ id, dir: null as string | null, version: 1 }))];
    const rows: Record<string, unknown>[] = [];
    const tally: Record<string, { pass: number; fail: number }> = {};
    const judge = (rules: Record<string, boolean>): void => {
        for (const [k, v] of Object.entries(rules)) {
            tally[k] ??= { pass: 0, fail: 0 };
            tally[k]![v ? 'pass' : 'fail']++;
        }
    };
    for (const s of all) {
        if (only && !only.includes(s.id)) continue;
        let base: VoxelCollision;
        try {
            base = s.dir ? wallsFromDir(s.dir) : (await loadScene(s.id)).collision;
        } catch (e) {
            rows.push({ id: s.id, error: String(e) });
            console.log(`${s.id} ERROR ${String(e).slice(0, 120)}`);
            continue;
        }
        for (const scale of process.argv.includes('--enlarged') && ENLARGED.includes(s.id) ? [1, 15] : [1]) {
            const T = [scale, 0, 0, 0] as unknown as SceneTransform;
            const walls = scale === 1 ? base : flownCollision(base, T);
            const a = analyzeScan(walls, T);
            for (const level of LEVEL_NAMES)
                for (const spread of SPREADS)
                    for (const seed of seeds) {
                        const request: CourseRequest = { seed, level, spread, anyQuality: false, ...(ROUTE_MODE ? { generation: 3 as const } : {}) };
                        const t0 = performance.now();
                        // the route mode plans as the page's worker does (apps/fly/src/course/worker.ts): with its deadline (one
                        // walk fallback on 9baef54b ran past 40 min without it)
                        const hooks = ROUTE_MODE ? { deadline: { at: t0 + FIT_BUDGET_MS, now: () => performance.now() } } : {};
                        const r = planCourse({ walls, transform: T, spawn: a.core, scene: { id: s.id, version: s.version }, created: '2026-11-19T00:00:00.000Z', craftRadiusM: craftR, request, elements: true }, hooks);
                        const ms = Math.round(performance.now() - t0);
                        const head = { id: s.id, scale, level, spread, seed, kind: a.kind, ms };
                        if (!r.ok) {
                            const rules = { course: false, time: ms <= FIT_BUDGET_MS, ...(s.id === SKULL && scale === 1 ? { x1: false } : {}) };
                            judge(rules);
                            rows.push({ ...head, ok: false, fitSize: r.fitSize, rules });
                            console.log(`${s.id} x${scale} ${level} ${spread} ${seed} NO-ROOM fit ${r.fitSize} ${ms} ms`);
                            continue;
                        }
                        const st = r.stats;
                        if (ROUTE_MODE) {
                            const m = measureRoute(r.track, r.start, walls, T, level, craftR, st.closed);
                            if (SHOTS && spread === 'compact' && seed === seeds[0]) {
                                mkdirSync(SHOTS, { recursive: true });
                                writeFileSync(join(SHOTS, `n-route-${s.id}-${level}.png`), routeView(r.track, r.start, walls, T, level, craftR, st.closed));
                            }
                            const rules: Record<string, boolean> = { ...routeRules(m, level, craftR), inside: st.outside === 0, ground: st.underGround === 0, server: validateServerTrack(r.track).ok, time: ms <= FIT_BUDGET_MS };
                            const key = `${s.id}.${scale}.${level}.${seed}`;
                            let ratio: number | null = null;
                            if (spread === 'compact') compactSpan.set(key, m.spanM);
                            else if (compactSpan.has(key)) {
                                const c = compactSpan.get(key)!;
                                ratio = c > 0 ? r2(m.spanM / c) : null;
                                // the scan allows a 1.6 x span when 1.6 x the compact span is within 0.8 of its extent (plan.ts)
                                if (ratio !== null && WIDE_SPAN * c <= WIDE_EXTENT_SHARE * a.extentM) rules.wide = ratio >= WIDE_SPAN - 0.02;
                            }
                            judge(rules);
                            const failed = Object.entries(rules).filter(([, v]) => !v).map(([k]) => k);
                            rows.push({ ...head, ok: true, shrunk: r.shrunk, extentM: r2(a.extentM), measure: m, wideRatio: ratio, rules, failed });
                            console.log(`${s.id} ${level[0]}${spread[0]} s${seed} ${a.kind} ${m.generation} x${m.routeScale} g${m.gates} R${m.minRadiusM} T${m.maxTurnDeg} C${m.maxClimbM} air${m.minAirM} lap${m.lapM} st${m.startM}/${m.startFacingDeg} near${m.nearShare} span${m.spanM}${ratio !== null ? ' ratio' + ratio : ''} inf${m.infeasibleLegs} ${ms}ms ${failed.length ? 'FAIL ' + failed.join(',') : 'PASS'}`);
                            continue;
                        }
                        const L = LEVELS[level];
                        const pr = planRules(request, craftR, a);
                        // a size is stored to the mm in scene units (generate.ts r3): flown at Scene size s it is off by up to
                        // s / 2 mm (the skull at x15: a 1.0625 m square stored as 0.071 flies as 1.065 m)
                        const tol = 1e-3 + 5e-4 * scale;
                        const minOpen = (r.shrunk ? RING_MIN_DRONE_DIAMETERS : L.openingD) * D - tol;
                        const rules: Record<string, boolean> = {
                            course: st.gates >= 1,
                            inside: st.outside === 0,
                            ground: st.underGround === 0,
                            detail: st.goodShare >= (spread === 'compact' ? GOOD_COMPACT : GOOD_WIDE),
                            nearCore: st.startToCoreM <= Math.max(a.coreRadiusM, pr.zoneR),
                            loop: st.closed || st.startFinishM <= pr.legMaxM,
                            opening: st.openingM >= minOpen && st.openingM <= 1.25 * L.openingD * D + tol,
                            // under gatesMin only at the ladder's floor (shrunk, or a level whose opening is 4 D): the
                            // course that fits instead of a refusal; counted as 'short' in the row
                            gates: st.gates <= L.gatesMax && (st.gates >= L.gatesMin || r.shrunk || L.openingD <= RING_MIN_DRONE_DIAMETERS),
                            server: validateServerTrack(r.track).ok,
                            time: ms <= FIT_BUDGET_MS
                        };
                        // gap-gen S1 (G7): a beginner course has the level's gatesMin, shrunk or not
                        if (level === 'beginner') rules.beginnerMin = st.gates >= L.gatesMin;
                        if (s.id === LUBLIN) rules.cityLow = st.nearGroundShare <= CITY_NEAR_MAX;
                        // gap-gen S3: at the owner's size the course stays in the detailed part: the finish as near the
                        // core as the start (compact), and plants keep their gates between the leaves
                        if (scale !== 1 && spread === 'compact') rules.finishNearCore = st.finishToCoreM <= Math.max(a.coreRadiusM, pr.zoneR);
                        // at x1 a plant tray's leaves stand lower than the smallest gate (4 D = 0.34 m): planCourse lays it
                        // without the plants rule there (never a refusal), so the rule is judged where the owner flies it
                        if (a.kind === 'plants' && scale !== 1) rules.underTop = st.underTopShare >= PLANTS_UNDER_TOP;
                        if (s.id === SKULL && scale === 1) rules.x1 = st.gates >= 1;
                        if (s.id === WINTER_GARDEN) {
                            // every gate under a ceiling of the analysis (G5: the course inside the glass house)
                            let under = 0;
                            for (const g of r.track.gates) {
                                const p = [g.pos[0]! * scale, g.pos[1]! * scale, g.pos[2]! * scale];
                                const tx = Math.floor((p[0]! - a.x0) / a.tileM), tz = Math.floor((p[2]! - a.z0) / a.tileM);
                                const t = tx >= 0 && tz >= 0 && tx < a.nx && tz < a.nz ? tz * a.nx + tx : -1;
                                if (t >= 0 && Number.isFinite(a.ceiling[t]!) && p[1]! < a.ceiling[t]!) under++;
                            }
                            rules.room = under === r.track.gates.length;
                        }
                        judge(rules);
                        const failed = Object.entries(rules).filter(([, v]) => !v).map(([k]) => k);
                        rows.push({ ...head, ok: true, shrunk: r.shrunk, eased: r.eased, short: st.gates < L.gatesMin, stats: { ...st, startFinishM: r3(st.startFinishM), startToCoreM: r3(st.startToCoreM), finishToCoreM: r3(st.finishToCoreM), underTopShare: r3(st.underTopShare), goodShare: r3(st.goodShare), nearGroundShare: r3(st.nearGroundShare), openingM: r3(st.openingM) }, coreRadiusM: r3(a.coreRadiusM), zoneR: r3(pr.zoneR), rules, failed });
                        console.log(`${s.id} x${scale} ${level} ${spread} ${seed} ${a.kind} gates ${st.gates} open ${r3(st.openingM)}${r.shrunk ? ' shrunk' : ''} good ${r3(st.goodShare)} top ${r3(st.underTopShare)} core ${r3(st.startToCoreM)}/${r3(st.finishToCoreM)} of ${r3(Math.max(a.coreRadiusM, pr.zoneR))} ${ms} ms ${failed.length ? 'FAIL ' + failed.join(',') : 'PASS'}`);
                    }
        }
    }
    const plans = rows.filter((r) => !('error' in r)).length;
    const failedPlans = rows.filter((r) => Array.isArray(r.failed) ? (r.failed as string[]).length > 0 : r.ok === false).length;
    mkdirSync(dirname(out), { recursive: true });
    const what = ROUTE_MODE
        ? 'n-route S5 gen4-place-audit --levels: generation 3 (route first) over the catalogue scans at the 5 inch scale, each course judged by its level (LEVEL_TABLE, docs/course-levels.md)'
        : 'gen4a A3 gen4-place-audit: planCourse over the catalogue scans, rules of design gen4.md section 6';
    writeFileSync(out, JSON.stringify({ what, craftRadiusM: craftR, seeds, ...(ROUTE_MODE ? { levelTable: LEVEL_TABLE } : {}), plans, failedPlans, tally, rows }, null, 1));
    console.log(`PLANS ${plans} FAILED ${failedPlans} ${JSON.stringify(tally)} -> ${out}`);
    process.exitCode = failedPlans ? 1 : 0;
}

void main();
