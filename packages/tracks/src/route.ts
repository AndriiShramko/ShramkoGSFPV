// Lane n-route (train 4, plan C:/dev/.gsfpv-lanes/designs/t7-plan.md Part C 1 and 7; the owner's wishes 3 and 4 of
// 2026-11-20): the route of a course, the one curve a pilot follows from gate to gate. Pure and deterministic from the
// gates: the stored course format does not change, the generator lays the route first and stands the gates on it, the
// light path draws it, the editor measures its turns. Flown metres, y up. Only + - x / and Math.sqrt (no Math.sin,
// Math.atan2, Math.random, Date): a generated course is the same in every browser of a race room.
//
// The level rules (LEVEL_TABLE) are the brief's table at the 5 inch scale (craftScale 1); levelLimits scales the lengths
// by the flown craft's size. The measured table lives in docs/course-levels.md.
import { quatRotate } from '@shramko/sonic-fpv';
import type { SceneTransform, TrackFile, Vec3, VoxelCollision } from './types';
import { parseCourseLink } from './request';
import type { CourseLevel } from './request';
import { sweeperOf } from './check';

/** A gate as the route sees it: its centre, the direction a pilot crosses it (unit), its opening (flown m). */
export interface RouteGate { readonly pos: Vec3; readonly normal: Vec3; readonly openingM: number }

/** What a route may do between two gates (flown m, degrees). */
export interface RouteLimits {
    /** the smallest radius of a turn */
    readonly minRadiusM: number;
    /** the straight piece through a gate (before and after its centre) */
    readonly straightM: number;
    /** free air between the route and the scan */
    readonly clearanceM: number;
    /** the largest turn from one leg to the next */
    readonly maxTurnDeg: number;
    /** the largest height change gate to gate */
    readonly maxClimbM: number;
    /** a lap: the last gate leads back to the first */
    readonly closed: boolean;
}

/** One point of the route: `tangent` unit, `curvature` 1/radius (0 on a straight), `s` the length from gate 0, `leg` the index of its leg. */
export interface RoutePoint { readonly pos: Vec3; readonly tangent: Vec3; readonly curvature: number; readonly s: number; readonly leg: number }

/** The route from gate `from` to gate `to`: its tightest radius, its turn, its height change; feasible: inside the limits. */
export interface RouteLeg {
    readonly from: number;
    readonly to: number;
    readonly minRadiusM: number;
    readonly turnDeg: number;
    readonly climbM: number;
    readonly feasible: boolean;
}

export interface Route { readonly points: readonly RoutePoint[]; readonly legs: readonly RouteLeg[]; readonly lengthM: number }

/** Where the craft starts a course: `pos` flown m, `yawDeg` the heading it faces (0 = -z, the scene's convention). */
export interface StartPose { readonly pos: Vec3; readonly yawDeg: number }

/** One level of the brief's table at the 5 inch scale (Decision 3). Every number: source 'estimate' until docs/course-levels.md measures it. */
export interface LevelTarget {
    readonly gatesMin: number;
    readonly gatesMax: number;
    /** the opening against the standard gate of the level ladder */
    readonly openingScale: number;
    /** the largest turn from one leg to the next */
    readonly maxTurnDeg: number;
    /** beginner: at most `softTurnsMax` turns may reach `softTurnDeg` (the brief: "at most two up to 50") */
    readonly softTurnDeg: number;
    readonly softTurnsMax: number;
    /** pro: at least this many turns of `hardTurnDeg` or more (the brief: "at least two hard ones") */
    readonly hardTurnDeg: number;
    readonly hardTurnsMin: number;
    readonly minRadiusM: number;
    /** the straight piece before a gate (0: a gate may sit in the turn) */
    readonly straightM: number;
    readonly maxClimbM: number;
    /** dives allowed (a leg going down more than the climb limit) */
    readonly dives: boolean;
    readonly clearanceM: number;
    readonly lapMinM: number;
    readonly lapMaxM: number;
    /** the elements of the brief's table, by name (docs/course-levels.md) */
    readonly elements: readonly string[];
}

export const LEVEL_TABLE: Readonly<Record<CourseLevel, LevelTarget>> = {
    beginner: {
        gatesMin: 5, gatesMax: 7, openingScale: 1.5, maxTurnDeg: 35, softTurnDeg: 50, softTurnsMax: 2, hardTurnDeg: 180, hardTurnsMin: 0,
        minRadiusM: 8, straightM: 6, maxClimbM: 0.5, dives: false, clearanceM: 2.0, lapMinM: 60, lapMaxM: 120,
        elements: ['straight', 'wide arc', 'soft S']
    },
    medium: {
        gatesMin: 8, gatesMax: 12, openingScale: 1, maxTurnDeg: 90, softTurnDeg: 90, softTurnsMax: 0, hardTurnDeg: 180, hardTurnsMin: 0,
        minRadiusM: 4, straightM: 3, maxClimbM: 2, dives: false, clearanceM: 1.2, lapMinM: 120, lapMaxM: 250,
        elements: ['slalom', 'corner', 'chicane', 'climb']
    },
    pro: {
        gatesMin: 12, gatesMax: 20, openingScale: 0.8, maxTurnDeg: 180, softTurnDeg: 180, softTurnsMax: 0, hardTurnDeg: 120, hardTurnsMin: 2,
        minRadiusM: 2, straightM: 0, maxClimbM: 6, dives: true, clearanceM: 0.6, lapMinM: 200, lapMaxM: 500,
        elements: ['hairpin', 'dive gate', 'split-S', 'tight slalom', 'pole and flag']
    }
};

/** The least run before the start gate when a level asks for no straight (pro): the craft never starts inside the gate. */
export const START_MIN_M = 1.5;
/** The largest distance of two route points (Part C 1). */
export const ROUTE_STEP_M = 0.5;

/** The route limits of a level for a craft `craftScale` times the 5 inch craft's size; turns are not scaled. */
export function levelLimits(level: CourseLevel, craftScale: number, closed: boolean): RouteLimits {
    const t = LEVEL_TABLE[level];
    const k = craftScale > 0 && Number.isFinite(craftScale) ? craftScale : 1;
    return { minRadiusM: t.minRadiusM * k, straightM: t.straightM * k, clearanceM: t.clearanceM * k, maxTurnDeg: t.maxTurnDeg, maxClimbM: t.maxClimbM * k, closed };
}

// ------------------------------------------------------------------ vectors (local: tracks has no vector module)

const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a: Vec3): number => Math.sqrt(dot(a, a));
function unit(a: Vec3): Vec3 | null {
    const l = len(a);
    return l > 1e-9 ? mul(a, 1 / l) : null;
}

/** atan for x >= 0 with + - x / and sqrt only: three half-angle steps, then the series (error under 1e-12). */
function atanPos(x: number): number {
    let y = x;
    for (let i = 0; i < 3; i++) y = y / (1 + Math.sqrt(1 + y * y));
    const y2 = y * y;
    let term = y;
    let sum = y;
    for (let n = 1; n < 12; n++) {
        term = -term * y2;
        sum += term / (2 * n + 1);
    }
    return sum * 8;
}
const PI = 3.141592653589793;
const DEG = 180 / PI;

/** The angle of y over x in radians (-pi, pi], deterministic (no Math.atan2). */
export function routeAtan2(y: number, x: number): number {
    if (x === 0 && y === 0) return 0;
    const ax = x < 0 ? -x : x;
    const ay = y < 0 ? -y : y;
    const a = ay <= ax ? atanPos(ay / ax) : PI / 2 - atanPos(ax / ay);
    const q = x >= 0 ? a : PI - a;
    return y < 0 ? -q : q;
}

/** The angle between two directions in degrees, deterministic. */
export function angleDeg(a: Vec3, b: Vec3): number {
    const c: Vec3 = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    return routeAtan2(len(c), dot(a, b)) * DEG;
}

/** The heading of a direction in the scene's convention (check.ts: atan2(x, -z)), degrees. */
export function yawOfDir(d: Vec3): number {
    return routeAtan2(d[0], -d[2]) * DEG;
}

// ------------------------------------------------------------------ the gates of a track

/** The opening of a gate's shape (scan m); 0 for shapes a pilot does not fly through. */
function openingOf(shape: TrackFile['gates'][number]['shape']): number {
    switch (shape.kind) {
        case 'ring': return shape.diameter;
        case 'square': return shape.side;
        case 'cube-frame': return shape.side;
        default: return 0;
    }
}

/** The gates of a track in the flown world (`transform`, default the track's own), in course order; obstacles without an opening are left out. */
export function routeGates(track: TrackFile, transform: SceneTransform = track.transform): RouteGate[] {
    const [s, tx, ty, tz] = transform;
    const out: RouteGate[] = [];
    for (const g of track.gates) {
        const opening = openingOf(g.shape);
        if (opening <= 0) continue;
        // the craft crosses a gate toward its local -z (check.ts frame)
        const n = unit(mul(quatRotate(g.quat, [0, 0, 1]), -1)) ?? [0, 0, -1];
        out.push({ pos: [s * g.pos[0] + tx, s * g.pos[1] + ty, s * g.pos[2] + tz], normal: n, openingM: s * opening });
    }
    return out;
}

// ------------------------------------------------------------------ the route (S1 stub: straight legs)

/**
 * The route through `gates` by `limits`: from gate 0 through every gate in order (back to gate 0 when `limits.closed`).
 * S1 contract stub: straight legs from centre to centre, sampled every ROUTE_STEP_M at most, curvature 0. `walls` is the
 * scan (flown through `transform`) the route keeps `limits.clearanceM` from (not read by the stub).
 */
export function route(gates: readonly RouteGate[], limits: RouteLimits, walls?: { col: VoxelCollision; transform: SceneTransform } | null): Route {
    void walls;
    const n = gates.length;
    if (n === 0) return { points: [], legs: [], lengthM: 0 };
    const legCount = n < 2 ? 0 : limits.closed ? n : n - 1;
    const points: RoutePoint[] = [];
    const legs: RouteLeg[] = [];
    let s = 0;
    for (let i = 0; i < legCount; i++) {
        const a = gates[i]!;
        const b = gates[(i + 1) % n]!;
        const d = sub(b.pos, a.pos);
        const l = len(d);
        const t = unit(d) ?? a.normal;
        const steps = Math.max(1, Math.ceil(l / ROUTE_STEP_M));
        for (let k = 0; k < steps; k++) points.push({ pos: add(a.pos, mul(d, k / steps)), tangent: t, curvature: 0, s: s + (l * k) / steps, leg: i });
        s += l;
        const turnDeg = angleDeg(a.normal, b.normal);
        const climbM = b.pos[1] - a.pos[1];
        legs.push({ from: i, to: (i + 1) % n, minRadiusM: Infinity, turnDeg, climbM, feasible: turnDeg <= limits.maxTurnDeg && Math.abs(climbM) <= limits.maxClimbM });
    }
    const last = limits.closed || n < 2 ? gates[0]! : gates[n - 1]!;
    const lastT = points.length > 0 ? points[points.length - 1]!.tangent : last.normal;
    points.push({ pos: last.pos, tangent: lastT, curvature: 0, s, leg: Math.max(0, legCount - 1) });
    return { points, legs, lengthM: s };
}

/** Is the straight from `a` to `b` free for the craft (flown m)? The start's sweep toward gate 0 (courseStartPose: the scan's sweeper). */
export type SegmentClear = (a: Vec3, b: Vec3) => boolean;

/** The parts of the wanted straight tried in turn when the scan blocks it (then START_MIN_M). */
const START_TRIES = [1, 0.75, 0.5, 0.25] as const;

/**
 * The craft's start: max(limits.straightM, START_MIN_M) before gate 0 against its normal, facing it; null without gates.
 * With `clear` the straight is shortened (START_TRIES, then START_MIN_M) until the way to the gate's centre is free; when
 * none is, the shortest pose is returned. The caller pushes it off the walls (Session.placeAtStart).
 */
export function startPose(gates: readonly RouteGate[], limits: RouteLimits, clear?: SegmentClear | null): StartPose | null {
    const g = gates[0];
    if (!g) return null;
    const want = Math.max(limits.straightM, START_MIN_M);
    const n = unit(g.normal) ?? [0, 0, -1];
    const yawDeg = yawOfDir(n);
    const at = (back: number): StartPose => ({ pos: sub(g.pos, mul(n, back)), yawDeg });
    if (!clear) return at(want);
    for (const f of START_TRIES) {
        const back = Math.max(START_MIN_M, want * f);
        const p = at(back);
        if (clear(p.pos, g.pos)) return p;
        if (back <= START_MIN_M) break;
    }
    return at(START_MIN_M);
}

/** The bound radius of the 5 inch craft the level table is written for (machr5sport 0.165 m, nazgulf5v3 0.186 m; estimate). */
export const FIVE_INCH_RADIUS_M = 0.18;

/** levelLimits' craftScale of a craft of bound radius `craftRadiusM` (1 when unknown). */
export function craftScaleOf(craftRadiusM: number | null | undefined): number {
    return craftRadiusM && craftRadiusM > 0 && Number.isFinite(craftRadiusM) ? craftRadiusM / FIVE_INCH_RADIUS_M : 1;
}

const LEVELS_KNOWN: readonly CourseLevel[] = ['beginner', 'medium', 'pro'];

/** The level a course is flown at: a generated course's own (the level its link id names), else `fallback` (the pilot's course.level). */
export function courseLevelOf(track: Pick<TrackFile, 'id'>, fallback: unknown): CourseLevel {
    const link = parseCourseLink(track.id);
    if (link && link.kind === 'request') return link.request.level;
    return LEVELS_KNOWN.includes(fallback as CourseLevel) ? (fallback as CourseLevel) : 'beginner';
}

/** The clearance the start's straight is swept with: the craft and a hand's breadth (flown m). */
export const START_SWEEP_EXTRA_M = 0.1;

/**
 * Where the craft starts `track` in the flight (t7 plan Decision 6): the level's straight before gate 0, facing it, the
 * straight swept free on `col` (the flown walls) at the craft's radius. One call for generated and hand-built courses.
 */
export function courseStartPose(track: TrackFile, transform: SceneTransform, fallbackLevel: unknown, craftRadiusM: number | null | undefined, col?: VoxelCollision | null): StartPose | null {
    const limits = levelLimits(courseLevelOf(track, fallbackLevel), craftScaleOf(craftRadiusM), track.laps > 1);
    const r = (craftRadiusM && craftRadiusM > 0 ? craftRadiusM : FIVE_INCH_RADIUS_M) + START_SWEEP_EXTRA_M;
    const sw = col ? sweeperOf(col) : null;
    return startPose(routeGates(track, transform), limits, sw ? (a, b) => sw.free(a, b, r) : null);
}
