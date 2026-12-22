// Lane m92-gen (train 7, the owner's message 92 of 2026-12-21: "pressed, and it is generated: the data fits itself to the
// place"): a course grown gate by gate from the pilot's place. The route planner (plan.ts layByRoute) owns a few rigid loops
// a seed and only rescales them, so distances of 10 to 17 m had no pro course on any scan and a number of gates could not be
// asked at all. Here every next gate is chosen in the free space round the last one: any distances and any number of gates
// the place has room for. Generation 5 (link 'g5.<seed>.<level><spread>.<x>.<y>.<z>.<map>.d<min>-<max>.c<gates>').
//
//   grow      restarts of a bounded depth-first search. A step is a gate at one of the level's turns, a distance within the
//             pilot's and a climb; it stands when the gate has its free ball in the scan's zone, its leg is clear, crosses no
//             earlier leg and passes no earlier gate, and the route of the leg (route.ts, pushed off the walls) keeps the
//             level. The bounds are STEP COUNTS, never the clock: the same request lays the same course on every machine.
//   prove     the course as a file, rounded, held to what the page and the Save ask: checkTrack, the route, the distances,
//             the server's longest leg, no gate off the scan.
//
// The search does not read the number of gates it is asked for (only when to stop), so the course of n gates found while more
// were asked is the very course a request for n lays (adapt.ts names it in the link).
// Pure: no DOM, no clock, no Math.random; + - * / and Math.sqrt only.
import { checkTrack, sweeperOf } from './check';
import type { Sweeper } from './check';
import { COURSE_DEFAULTS, GENERATOR_NAME, RING_DIAMETER_M, RING_MIN_FREE_M, RING_TUBE_M, SQUARE_BAR_M, SQUARE_MIN_FREE_M, SQUARE_SIDE_M, courseTitle } from './generate';
import { SMALLEST_DRONE_RADIUS_M, scaledParams } from './fit';
import { overlapsFast, occupancyOf } from './occupancy';
import type { Occupancy } from './occupancy';
import { ANCHOR_GATE_M, HEADING_STEP_DEG, LOOSEST_TIER, filterFor, forbidOf, gapSlackM, gapsHold, headingDir, headingQuat, legsWithinServer, letters, lowEdgeM, planRules, routeHolds, startOnStraight, zoneAt } from './plan';
import type { ZoneFilter } from './plan';
import { createRng } from './rng';
import { GENERATOR_VERSION_ROUTE, START_MIN_M, craftScaleOf, levelLimits, route, shrunkLimits } from './route';
import type { RouteLimits } from './route';
import { COUNT_MIN, courseLinkId, countValid, gapsRange, gapsValid } from './request';
import type { CourseLevel, CourseRequest, PlanInput } from './request';
import { scanTile } from './scan';
import type { ScanAnalysis } from './scan';
import { MAX_LEG_M } from './server';
import type { TrackFile, TrackGate, Vec3 } from './types';

/** restarts of the search for one opening and one map step, by effort. ESTIMATES (measured on d752c7bd, docs/wip/m92-gen.md) */
export const GROW_RESTARTS = 10;
/** gate places looked at in one restart */
export const GROW_STEPS = 700;
/** legs whose route is laid in one restart (a route costs about a hundred gate places) */
export const GROW_ROUTES = 60;
/** gate places looked at from one gate before the search steps back */
const NODE_STEPS = 60;
/** a first gate up to this far from the pilot's place, the height counted, is "here"; further is said (adapt.ts) */
export const HERE_M = 12;
/** the parts of [least, most] tried as the next distance; HOME_PART is the wanted one */
const DIST_PARTS = [0.04, 0.3, 0.55, 0.85] as const;
const HOME_PART: Readonly<Record<CourseRequest['spread'], number>> = { compact: 0.3, wide: 0.7 };
/** the largest turn from gate to gate the search uses, in heading steps of 11.25 deg (each within the level's own) */
const TURN_STEPS: Readonly<Record<CourseLevel, number>> = { beginner: 3, medium: 7, pro: 10 };
/** the turn a leg at the wanted distance must hold: under it the route's radius and straights shrink (shrunkLimits) */
const EASY_STEPS: Readonly<Record<CourseLevel, number>> = { beginner: 3, medium: 5, pro: 7 };

/** One gate of a grown course, flown frame: `head` its heading step (0..31), `square` its shape. */
export interface GrownGate {
    readonly pos: Vec3;
    readonly head: number;
    readonly square: boolean;
}

/** What a search is run on: the scan, the craft and the places taken (built once a request's walls). */
export interface GrowWorld {
    readonly input: PlanInput;
    readonly a: ScanAnalysis;
    readonly sweeper: Sweeper;
    readonly occ: Occupancy;
    /** Add here: the kept course's gates and start, flown (no new gate stands on them); empty for a new course */
    readonly taken: readonly Vec3[];
}

export function growWorld(input: PlanInput, a: ScanAnalysis, taken: readonly Vec3[] = []): GrowWorld {
    return { input, a, sweeper: sweeperOf(input.walls), occ: occupancyOf(input.walls), taken };
}

/** The course grown (`request.count` gates, or as many as fit), and the request that lays this very course again. */
export interface Grown {
    readonly track: TrackFile;
    readonly request: CourseRequest;
    readonly opening: number;
}

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const len = (a: Vec3): number => Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]);
const along = (p: Vec3, d: Vec3, m: number): Vec3 => [p[0] + d[0] * m, p[1] + d[1] * m, p[2] + d[2] * m];

/** the plan segments a-b and c-d cross (shared ends are not asked) */
function cross2(a: Vec3, b: Vec3, c: Vec3, d: Vec3): boolean {
    const side = (p: Vec3, q: Vec3, r: Vec3): number => (q[0] - p[0]) * (r[2] - p[2]) - (q[2] - p[2]) * (r[0] - p[0]);
    return side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
}

/** squared distance of point p from the segment a-b */
function segment2(p: Vec3, a: Vec3, b: Vec3): number {
    const d = sub(b, a), w = sub(p, a);
    const l2 = d[0] * d[0] + d[1] * d[1] + d[2] * d[2];
    const t = l2 > 0 ? Math.max(0, Math.min(1, (w[0] * d[0] + w[1] * d[1] + w[2] * d[2]) / l2)) : 0;
    const q = along(a, d, t), e = sub(p, q);
    return e[0] * e[0] + e[1] * e[1] + e[2] * e[2];
}

/** the rules of one search: an opening and a map step of a request */
interface GrowRules {
    readonly level: CourseLevel;
    readonly opening: number;
    /** opening / RING_DIAMETER_M: the size step of the shapes, the margin and the free ball */
    readonly k: number;
    readonly marginM: number;
    readonly gateFreeM: number;
    readonly lo: number;
    readonly hi: number;
    readonly aim: number;
    /** the level's limits, shrunk where the distances are too short for them */
    readonly limits: RouteLimits;
    readonly scale: number;
    readonly zone: (p: Vec3) => boolean;
    /** past this many metres from the anchor a compact course turns home (Infinity: the whole scan) */
    readonly homeM: number;
}

function rulesOf(w: GrowWorld, req: CourseRequest, opening: number, filter: ZoneFilter): GrowRules | null {
    if (!req.anchor || !gapsValid(req.gaps)) return null;
    const { input, a } = w;
    const craftR = input.craftRadiusM || SMALLEST_DRONE_RADIUS_M;
    const wide: CourseRequest = { ...req, spread: 'wide' };
    const k = opening / RING_DIAMETER_M;
    const slack = gapSlackM(input.transform);
    const g = gapsRange(req.gaps);
    const lo = Math.max(g.minM + slack, 1.3 * opening), hi = Math.min(g.maxM, 0.95 * MAX_LEG_M) - slack;
    if (lo > hi) return null;
    const own = levelLimits(req.level, craftScaleOf(craftR), false);
    const aim = lo + (hi - lo) * HOME_PART[req.spread];
    // a leg with an easy turn is two straights and an arc: its chord at the level's own size
    const e = EASY_STEPS[req.level], d0 = headingDir(0), d1 = headingDir(e);
    const chord = 2 * own.straightM + own.minRadiusM * len(sub(d1, d0));
    const scale = Math.floor(Math.min(1, aim / Math.max(chord, 1e-6)) * 1000) / 1000;
    const limits = shrunkLimits(own, scale);
    return {
        level: req.level, opening, k, marginM: scaledParams(k, COURSE_DEFAULTS).marginM, gateFreeM: Math.max(RING_MIN_FREE_M * k, limits.clearanceM), lo, hi, aim, limits, scale,
        zone: zoneAt(a, wide, planRules(wide, craftR, a), opening, LOOSEST_TIER, [req.anchor[0], req.anchor[1], req.anchor[2]], filter),
        homeM: req.spread === 'compact' && !req.anyQuality ? 3 * aim : Infinity
    };
}

/** the places gate 1 may stand at, the nearest the anchor first: rings within ANCHOR_GATE_M over the ground, at the
 *  pilot's own height, under the zone's top and over its ground */
function firstPlaces(w: GrowWorld, r: GrowRules, at: Vec3): Vec3[] {
    const { a, occ, input } = w;
    const half = (SQUARE_SIDE_M / 2 + SQUARE_BAR_M) * r.k;
    const out: { p: Vec3; d: number }[] = [];
    for (const ring of [0, 0.3, 0.6, 0.9]) for (let h = 0; h < (ring === 0 ? 1 : 8); h++) {
        const d = headingDir(4 * h), x = at[0] + d[0] * ring * ANCHOR_GATE_M, z = at[2] + d[2] * ring * ANCHOR_GATE_M;
        const t = scanTile(a, [x, at[1], z]);
        if (t < 0 || a.footprint[t] !== 1) continue;
        const low = a.groundTop[t]! + lowEdgeM(a, r.opening) + half + 0.01;
        const top = Number.isFinite(a.roofTop[t]!) ? a.roofTop[t]! + 2 * r.opening - 0.01 : Infinity;
        const own = Math.max(low, Math.min(top, at[1]));
        for (const y of [own, Math.max(low, r.gateFreeM + a.groundTop[t]!), own + r.opening, own + 3 * r.opening]) {
            const p: Vec3 = [x, y, z];
            // lane m92-gen: under a roof `low` is the roof's top, tens of metres over the pilot: not here
            if (len(sub(p, at)) > HERE_M || !r.zone(p) || overlapsFast(input.walls, occ, x, y, z, r.gateFreeM)) continue;
            out.push({ p, d: len(sub(p, at)) });
        }
    }
    out.sort((x, y) => x.d - y.d || x.p[0] - y.p[0] || x.p[2] - y.p[2] || x.p[1] - y.p[1]);
    return out.map((x) => x.p);
}

interface Step { readonly q: Vec3; readonly head: number; readonly cost: number }

/** one restart: the first chain of every length it reached goes to `seen`; true when `want` said the course is laid */
function restart(w: GrowWorld, r: GrowRules, first: Vec3, at: Vec3, seed: number, count: number, want: (g: readonly GrownGate[]) => boolean): boolean {
    const rng = createRng(seed);
    const { input: { walls }, occ, sweeper } = w;
    const free = (p: Vec3, m: number): boolean => !overlapsFast(walls, occ, p[0], p[1], p[2], m);
    const gateAt = (pos: Vec3, head: number): GrownGate => ({ pos, head, square: free(pos, SQUARE_MIN_FREE_M * r.k) });
    // the first gate looks where the air goes on: one of the headings with a clear leg of the wanted distance
    const open: number[] = [];
    for (let h = 0; h < 32; h += 2) if (sweeper.free(first, along(first, headingDir(h), r.aim), r.marginM)) open.push(h);
    if (!open.length) return false;
    const T = TURN_STEPS[r.level], C = r.limits.maxClimbM;
    const climbs = [0, 0.4 * C, -0.4 * C, 0.85 * C, -0.85 * C];
    const lo2 = r.lo * r.lo, pass2 = (0.75 * r.opening + r.marginM) * (0.75 * r.opening + r.marginM);
    let steps = GROW_STEPS, routes = GROW_ROUTES;
    const chain: GrownGate[] = [gateAt(first, open[rng.int(0, open.length - 1)]!)];
    /** what the next gate costs before the walls are asked: the wanted turn and distance, a level flight, home when far */
    const next = (): Step[] => {
        const p = chain[chain.length - 1]!, dir = headingDir(p.head);
        const wish = rng.int(-T, T), part = 0.15 + 0.3 * rng.next();
        const list: Step[] = [];
        for (let t = -T; t <= T; t++) {
            const o = headingDir(p.head + t), b: Vec3 = [dir[0] + o[0], 0, dir[2] + o[2]], bl = len(b);
            if (bl < 1e-6) continue;
            for (const x of DIST_PARTS) {
                const d = r.lo + (r.hi - r.lo) * x;
                for (const up of climbs) {
                    if (up * up > 0.25 * d * d) continue;
                    const flat = Math.sqrt(d * d - up * up) / bl;
                    const q: Vec3 = [p.pos[0] + b[0] * flat, p.pos[1] + up, p.pos[2] + b[2] * flat];
                    const far = Math.sqrt((q[0] - at[0]) * (q[0] - at[0]) + (q[2] - at[2]) * (q[2] - at[2]));
                    const dt = t - wish, dx = x - part - (r.homeM === Infinity ? 0.4 : 0);
                    list.push({ q, head: p.head + t, cost: 0.02 * dt * dt + dx * dx + (C > 0 ? (0.15 * up * up) / (C * C) : 0) + (far > r.homeM ? (far - r.homeM) / r.aim : 0) + 0.4 * rng.next() });
                }
            }
        }
        return list.sort((x, y) => x.cost - y.cost);
    };
    const stands = (s: Step): boolean => {
        const p = chain[chain.length - 1]!.pos, q = s.q;
        for (const t of w.taken) {
            const d = sub(q, t);
            if (d[0] * d[0] + d[1] * d[1] + d[2] * d[2] < lo2 || segment2(t, p, q) < pass2) return false;
        }
        for (let i = 0; i < chain.length; i++) {
            const c = chain[i]!.pos, d = sub(q, c);
            if (d[0] * d[0] + d[1] * d[1] + d[2] * d[2] < lo2) return false;
            if (i + 1 < chain.length && (segment2(c, p, q) < pass2 || segment2(q, c, chain[i + 1]!.pos) < pass2 || cross2(c, chain[i + 1]!.pos, p, q))) return false;
        }
        if (!r.zone(q) || !free(q, r.gateFreeM) || !sweeper.free(p, q, r.marginM)) return false;
        const n = headingDir(s.head), run = Math.min(3, 0.4 * len(sub(q, p)));
        if (!sweeper.free(along(q, n, -run), along(q, n, run), r.marginM)) return false;
        routes--;
        const legs = route([{ pos: p, normal: headingDir(chain[chain.length - 1]!.head), openingM: r.opening }, { pos: q, normal: n, openingM: r.opening }], r.limits, { col: walls, transform: [1, 0, 0, 0] }).legs;
        return legs.length === 1 && legs[0]!.feasible;
    };
    const go = (): boolean => {
        if (want(chain)) return true;
        if (chain.length >= count) return false;
        let node = NODE_STEPS;
        for (const s of next()) {
            if (steps-- <= 0 || routes <= 0 || node-- <= 0) return false;
            if (!stands(s)) continue;
            chain.push(gateAt(s.q, s.head));
            if (go()) return true;
            chain.pop();
        }
        return false;
    };
    return go();
}

/** the grown gates as a course file of the request (exactly these gates), proven; null when a rule of the page does not hold */
function prove(w: GrowWorld, req: CourseRequest, r: GrowRules, gates: readonly GrownGate[]): TrackFile | null {
    const { input } = w;
    const { transform, walls } = input;
    const [s, tx, ty, tz] = transform;
    const craftR = input.craftRadiusM || SMALLEST_DRONE_RADIUS_M;
    const r3 = (x: number): number => Math.round(x * 1000) / 1000;
    const toScan = (q: Vec3): Vec3 => [r3((q[0] - tx) / s), r3((q[1] - ty) / s), r3((q[2] - tz) / s)];
    const files: TrackGate[] = gates.map((g, i) => ({
        id: `g${i + 1}`, pos: toScan(g.pos), quat: headingQuat(g.head), direction: 'forward',
        shape: g.square ? { kind: 'square', side: r3((SQUARE_SIDE_M * r.k) / s), bar: r3((SQUARE_BAR_M * r.k) / s) } : { kind: 'ring', diameter: r3((RING_DIAMETER_M * r.k) / s), tube: r3((RING_TUBE_M * r.k) / s) }
    }));
    const g0 = gates[0]!, back = Math.max(r.limits.straightM, START_MIN_M);
    const laid: TrackFile = {
        format: 'shramko-sonic-track/1', id: courseLinkId(req), version: 1, parent: null, title: courseTitle(req.seed),
        scene: { kind: 'scan', id: input.scene.id, version: input.scene.version }, transform: [s, tx, ty, tz], gates: files, laps: 1,
        start: { pos: toScan(along(g0.pos, headingDir(g0.head), -back)), yawDeg: (((g0.head % 32) + 32) % 32) * HEADING_STEP_DEG },
        author: { kind: 'generator', name: GENERATOR_NAME },
        // '.g': grown gate by gate; flown and judged along its route as every path-first course (route.ts isRouteCourse)
        generator: { name: GENERATOR_NAME, version: `${GENERATOR_VERSION_ROUTE}.${letters(req)}.g`, seed: req.seed, params: { marginM: r.marginM, scale: r.scale } },
        created: input.created
    };
    const track = startOnStraight(laid, walls, transform, req.level, craftR);
    if (!legsWithinServer(track) || !gapsHold(track, req.gaps)) return null;
    const rep = checkTrack(track, walls, transform, r.marginM, false);
    return rep.outside.length === 0 && rep.gates.every((g) => g.clear) && routeHolds(track, walls, transform, req.level, craftScaleOf(craftR)) ? track : null;
}

/** the least share of the map a grown course tries before it lays without the map: the well scanned tiles first */
const MAP_STEPS: readonly number[] = [1, 0];

/**
 * The course of `req` (generation 5: its anchor, distances and `req.count` gates) grown on `w`; when that many do not fit,
 * the longest one of at least `least` gates, its `request` naming its own number, so the link lays the very same gates
 * (test/m92-adapt.test.ts holds the two equal). Null: not even `least`. A link's request is laid with `least` = its count.
 * `late`: asked before each restart; true ends the search with the longest chain it has (its link meets that chain first too).
 */
export function growCourse(w: GrowWorld, req: CourseRequest, least: number = req.count ?? 0, restarts: number = GROW_RESTARTS, late: () => boolean = () => false): Grown | null {
    if (!req.anchor || !countValid(req.count)) return null;
    const at: Vec3 = [req.anchor[0], req.anchor[1], req.anchor[2]];
    const count = req.count, forbid = forbidOf(w.input);
    const all = planRules({ ...req, spread: 'wide' }, w.input.craftRadiusM || SMALLEST_DRONE_RADIUS_M, w.a).openings;
    const first = all[0]!, small = all[all.length - 1]!;
    /** the longest chain so far, the first found of its length: the search a shorter request makes meets it first too */
    const top: { gates: readonly GrownGate[]; rules: GrowRules | null } = { gates: [], rules: null };
    let used = 0;
    const longest = (): Grown | null => {
        const n = top.gates.length;
        if (!top.rules || n >= count || n < Math.max(COUNT_MIN, least)) return null;
        const request: CourseRequest = { ...req, count: n };
        const track = prove(w, request, top.rules, top.gates);
        if (track) return { track, request, opening: top.rules.opening };
        // past the time as many restarts more as were made: the chain is there, only its proof is wanted
        let left = used;
        // the longest chain breaks a rule of the page: what a request for as many lays, else for one or two fewer
        for (let m = n; m >= Math.max(COUNT_MIN, least, n - 2); m--) {
            const own = growCourse(w, { ...req, count: m }, m, restarts, () => late() && left-- <= 0);
            if (own) return own;
        }
        return null;
    };
    for (const [oi, o] of (small < first - 1e-9 ? [first, small] : [first]).entries())
        for (const share of forbid === 'mass' ? MAP_STEPS : [0]) {
            const r = rulesOf(w, req, o, filterFor(w.input, w.a, forbid === 'rough' ? 'none' : forbid, share));
            if (!r) continue;
            const starts = firstPlaces(w, r, at);
            for (let i = 0; i < restarts && starts.length > 0 && !late(); i++) {
                used++;
                const seed = (Math.imul(req.seed ^ (oi * 977 + share * 131 + i + 1), 0x9e3779b1) + i) >>> 0;
                let track: TrackFile | null = null;
                // which place a restart begins at does not read `restarts`: a link searches longer than a near place's try did
                const done = restart(w, r, starts[i % Math.min(starts.length, GROW_RESTARTS)]!, at, seed, count, (g) => {
                    if (g.length > top.gates.length) {
                        top.gates = g.slice();
                        top.rules = r;
                    }
                    if (g.length < count) return false;
                    track = prove(w, req, r, g);
                    return track !== null;
                });
                if (done && track) return { track, request: req, opening: o };
            }
            // the level's own opening before a smaller one, the well scanned tiles before any
            const g = least < count ? longest() : null;
            if (g) return g;
        }
    return null;
}
