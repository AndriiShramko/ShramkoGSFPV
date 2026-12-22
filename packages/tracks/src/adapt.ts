// Lane m92-gen (train 7, the owner's message 92 of 2026-12-21): what a pilot asks for is made, here and now. layCourse is what
// the page asks for a new course or for Add here: it comes back with a course whenever one fits within reach, and says what
// it had to change. The ladder, in the owner's order:
//
//   1. as asked, at the drone's place
//   2. fewer gates, down to the level's least       (leastGates, never under COUNT_MIN)
//   3. other distances, within the room             (gapSteps: closer, down to what the smallest gate needs)
//   4. a near place, the nearest first              (NEAR_M)
//   5. the most gates any of these had, from COUNT_MIN up
//      (the pilot's own number of gates not reached: MORE_SEEDS other searches where the course stands, then it is said)
//   6. no course within reach: the nearest place further off that holds one, for the page's one key (FAR_SHARE of the time is its own)
//      Add here: a small part by the kept course instead (the kept course is never given up for a new one)
//
// The first course is grown (grow.ts) in a second or two by step counts and handed over at once (hooks.onCourse), so the page
// has it if the rest is cut. Then, when the pilot asked no number of gates, the route planner (planCourse, generation 4) has
// the time that is left: its closed lap is the better course, and a plain ask gets the same course it always got. The lap takes
// the grown course's place only when it is whole (lapBeats): a press never ends with fewer gates than it had already found.
// What was laid is named by its own request (LaidCourse.request): the link and a room's guest lay the same course, whatever the
// clock said here; a lap its time cut short is not such a course, so it is laid only where nothing was grown.
import { flownStart } from './check';
import { joinPart } from './bridge';
import { addRoom, occupiedOf } from './extend';
import { SMALLEST_DRONE_RADIUS_M } from './fit';
import type { FitDeadline } from './fit';
import { LOW_EDGE_M, RING_DIAMETER_M, RING_MIN_FREE_M } from './generate';
import { HERE_M, growCourse, growWorld } from './grow';
import type { GrowWorld, Grown } from './grow';
import { overlapsFast } from './occupancy';
import { gapsHold, placementStats, planCourse, planRules } from './plan';
import { COUNT_MAX, COUNT_MIN, GAPS_MAX_M, GAPS_MIN_M, LEVELS, ROUTE_GENERATION, VOXEL_VIEW_GATES, addedLinkId, countValid, courseAnchor, gapsValid, levelGaps } from './request';
import type { CourseAnchor, CourseGaps, CourseRequest, PlanAnswer, PlanInput, PlanStats, ScanKind } from './request';
import { LEVEL_TABLE, craftScaleOf } from './route';
import { analyzeScan } from './scan';
import type { ScanAnalysis } from './scan';
import type { TrackFile, Vec3 } from './types';

/** a near place is at most this far from the drone, flown m over the ground (the lane's brief: "within about 60 m") */
export const NEAR_M = 60;
/** near places tried, and further ones for the page's one key (ESTIMATES: a place without room costs 10 to 100 ms) */
export const NEAR_PLACES = 14;
export const FAR_PLACES = 24;
/** two places tried stand at least this far apart, flown m */
const PLACE_STEP_M = 8;
/** restarts of the search at a place that is not the drone's */
const PLACE_RESTARTS = 3;
/** other searches (seeds) tried at the same place and distances when the pilot's own number of gates was not reached */
export const MORE_SEEDS = 8;
/** other searches at the asked distances before the distances are changed, when the first found some gates but under the least */
export const RETRY_SEEDS = 3;
/** the shares of a press's time after which a search that has found nothing at the drone's place gives way to the next step: one search
 *  of a hard place took 9 of the 12 s and the pilot was sent elsewhere, where every other seed found 4 to 6 gates (ESTIMATE) */
const HERE_SHARES = [0.25, 0.4, 0.5] as const;
/** the share of a press's time the look further off (the smaller part, Add here) has for itself while nothing was found (ESTIMATE) */
export const FAR_SHARE = 0.3;
const seedOf = (seed: number, k: number): number => (seed + k * 7919) >>> 0;

/** What the page made different from what was asked; an absent field was kept. */
export interface CourseChange {
    /** the number of gates asked (the pilot's own, or the level's) and laid */
    readonly gates?: { readonly asked: number; readonly made: number };
    /** the distances asked and laid */
    readonly gaps?: { readonly asked: CourseGaps; readonly made: CourseGaps };
    /** the first new gate stands this far from the drone's place, flown m, the height counted (more than HERE_M) */
    readonly movedM?: number;
    /** Add here: the course is now flown once, first gate to last (the ring could not take the new part) */
    readonly oneLap?: boolean;
    /** Add here: no free way led from the kept course to the drone's place, so the part stands movedM away */
    readonly noWay?: boolean;
}

/** One attempt, for the report of a problem: what was tried, where, with what, and what came of it. */
export interface LayTry {
    readonly how: 'grow' | 'plan' | 'join';
    readonly at: CourseAnchor;
    readonly gaps: CourseGaps | null;
    readonly count: number | null;
    /** the gates laid, or why none */
    readonly got: number | string;
    readonly ms: number;
}

export interface LaidCourse {
    readonly ok: true;
    readonly track: TrackFile;
    /** the request that lays this very course again (the link) */
    readonly request: CourseRequest;
    readonly changed: CourseChange | null;
    readonly stats: PlanStats;
    readonly start: { readonly pos: Vec3; readonly yawDeg: number };
    readonly shrunk: boolean;
}
export type LayAnswer =
    | (LaidCourse & { readonly tries: readonly LayTry[] })
    /** no course within NEAR_M; `near`: the nearest place of the scan that holds one (null: none found); `noJoin`: Add here, and
     *  not even a small part by the kept course joins it (`near` is null: another place is no answer to that) */
    | { readonly ok: false; readonly noJoin: boolean; readonly near: CourseAnchor | null; readonly nearM: number; readonly kind: ScanKind; readonly tries: readonly LayTry[] };

/** 'analyse' the scan, 'grow' the course at the drone, 'plan' the level's own lap: each at most once, in this order */
export type LayStep = 'analyse' | 'grow' | 'plan';
export interface LayHooks {
    readonly onStep?: (step: LayStep) => void;
    /** a course the page can show if the answer does not come in time; a later one replaces it */
    readonly onCourse?: (c: LaidCourse) => void;
    /** no course within reach so far, and the nearest place further off that holds one: what the page can say if the answer
     *  does not come in time */
    readonly onFar?: (a: LayAnswer & { readonly ok: false }) => void;
    readonly deadline: FitDeadline;
}

/** the distances tried in turn: the asked ones, then closer gates, down to what `floorM` (the smallest gate's size) needs */
export function gapSteps(asked: CourseGaps, floorM: number): CourseGaps[] {
    const floor = Math.max(GAPS_MIN_M, Math.min(GAPS_MAX_M, Math.ceil(floorM - 1e-9)));
    const near = Math.min(floor, asked.minM);
    const out: CourseGaps[] = [asked];
    for (const [a, b] of [[Math.round(0.6 * asked.minM), asked.maxM], [near, Math.min(asked.maxM, 3 * floor + 2)]] as const) {
        const minM = Math.max(near, a), g: CourseGaps = { minM, maxM: Math.max(minM, b) };
        if (!out.some((x) => x.minM === g.minM && x.maxM === g.maxM)) out.push(g);
    }
    return out;
}

/** the least gates a course of the request may have before its distances or its place are changed */
export function leastGates(r: CourseRequest): number {
    const own = LEVEL_TABLE[r.level].open.gatesMin;
    return Math.max(COUNT_MIN, countValid(r.count) ? Math.min(r.count, own) : own);
}

/** the number of gates a request without one asks: the level's, the voxels-only view's 40 */
export function ownGates(r: CourseRequest): number {
    return r.anyQuality ? VOXEL_VIEW_GATES : LEVEL_TABLE[r.level].gatesMin;
}

/** `d` over the ground, `away` with the height */
interface Place { readonly p: CourseAnchor; readonly d: number; readonly away: number }

/** places of the scan where a gate has its room, 3 m and further from `at`, the nearest first, PLACE_STEP_M apart */
function placesAround(w: GrowWorld, at: Vec3, openingM: number): Place[] {
    const { a, occ, input } = w;
    const free = (RING_MIN_FREE_M * openingM) / RING_DIAMETER_M;
    const all: { p: Vec3; d: number; away: number }[] = [];
    for (let t = 0; t < a.footprint.length; t++) {
        const g = a.groundTop[t]!;
        if (a.footprint[t] !== 1 || !Number.isFinite(g)) continue;
        const x = a.x0 + ((t % a.nx) + 0.5) * a.tileM, z = a.z0 + (Math.floor(t / a.nx) + 0.5) * a.tileM;
        const d = Math.sqrt((x - at[0]) * (x - at[0]) + (z - at[2]) * (z - at[2]));
        if (d < 3) continue;
        // the drone's own height where that is over the ground there and not far over the scan, else a gate's height
        const low = g + free + LOW_EDGE_M * a.unitM, top = Number.isFinite(a.roofTop[t]!) ? a.roofTop[t]! + 2 * openingM : Infinity;
        const y = Math.max(low, Math.min(top, at[1]));
        all.push({ p: [x, y, z], d, away: Math.sqrt(d * d + (y - at[1]) * (y - at[1])) });
    }
    // the ones within NEAR_M first, each part the nearest first with the height counted
    all.sort((x, y) => Number(x.d > NEAR_M) - Number(y.d > NEAR_M) || x.away - y.away || x.p[0] - y.p[0] || x.p[2] - y.p[2]);
    const out: Place[] = [];
    let near = 0;
    for (const c of all) {
        if (out.length - near >= FAR_PLACES) break;
        if (c.d <= NEAR_M && near >= NEAR_PLACES) continue;
        // near ones PLACE_STEP_M apart, further ones as far apart as they are away: the whole scan in a few places
        const apart = c.d <= NEAR_M ? PLACE_STEP_M : c.d / 4;
        if (out.some((o) => (o.p[0] - c.p[0]) * (o.p[0] - c.p[0]) + (o.p[2] - c.p[2]) * (o.p[2] - c.p[2]) < apart * apart)) continue;
        if (overlapsFast(input.walls, occ, c.p[0], c.p[1], c.p[2], free)) continue;
        out.push({ p: courseAnchor(c.p), d: c.d, away: c.away });
        if (c.d <= NEAR_M) near++;
    }
    return out;
}

/** the scan has a tile within `m` of `at` over the ground (none: the drone is off the scan, no course can stand by it) */
function scanWithin(a: ScanAnalysis, at: Vec3, m: number): boolean {
    for (let t = 0; t < a.footprint.length; t++) {
        if (a.footprint[t] !== 1) continue;
        const x = a.x0 + ((t % a.nx) + 0.5) * a.tileM - at[0], z = a.z0 + (Math.floor(t / a.nx) + 0.5) * a.tileM - at[2];
        if (x * x + z * z <= m * m) return true;
    }
    return false;
}

const keepOf = (input: PlanInput): TrackFile | null => (input.keep && input.keep.gates.length > 0 ? input.keep : null);

/** the walls and the scan of `input`, with the kept course's gates and start taken */
function worldOf(input: PlanInput, a: ScanAnalysis): GrowWorld {
    const keep = keepOf(input);
    return growWorld(input, a, keep ? occupiedOf(keep, input.transform) : []);
}

/** a grown course as the answer for the input (Add here: joined to the kept course); null: it does not join */
function asCourse(w: GrowWorld, g: Grown): { track: TrackFile; oneLap: boolean } | null {
    const keep = keepOf(w.input);
    if (!keep) return { track: g.track, oneLap: false };
    const id = addedLinkId(keep.id, g.request);
    const joined = joinPart(w, keep, g.track, g.opening);
    return joined ? { track: { ...joined, id: id ?? keep.id, title: keep.title }, oneLap: keep.laps > 1 && joined.laps <= 1 } : null;
}

const startOf = (track: TrackFile, input: PlanInput): { pos: Vec3; yawDeg: number } => flownStart(track, input.transform) ?? { pos: [input.spawn[0], input.spawn[1], input.spawn[2]], yawDeg: 0 };

const openingsOf = (input: PlanInput, a: ScanAnalysis): readonly number[] => planRules({ ...input.request, spread: 'wide' }, input.craftRadiusM || SMALLEST_DRONE_RADIUS_M, a).openings;

/** A link's grown course (generation 5) laid again: exactly what it names, or 'not-grown'. */
export function layGrown(input: PlanInput): PlanAnswer {
    const a = input.analysis ?? analyzeScan(input.walls, input.transform);
    const w = worldOf(input, a);
    const g = growCourse(w, input.request);
    const c = g ? asCourse(w, g) : null;
    if (!g || !c) return { ok: false, reason: 'not-grown', kind: a.kind, fitSize: null };
    return { ok: true, track: c.track, stats: placementStats(c.track, a, input.transform), start: startOf(c.track, input), shrunk: g.opening < openingsOf(input, a)[0]! - 1e-9, eased: false };
}

/** the least and the greatest distance from gate to gate as the course lies, whole metres outwards */
function legsOf(track: TrackFile, transform: PlanInput['transform']): CourseGaps {
    let lo = Infinity, hi = 0;
    for (let i = 0; i + 1 < track.gates.length; i++) {
        const p = track.gates[i]!.pos, q = track.gates[i + 1]!.pos;
        const x = p[0]! - q[0]!, y = p[1]! - q[1]!, z = p[2]! - q[2]!;
        const m = transform[0] * Math.sqrt(x * x + y * y + z * z);
        lo = Math.min(lo, m);
        hi = Math.max(hi, m);
    }
    return hi > 0 ? { minM: Math.floor(lo), maxM: Math.ceil(hi) } : { minM: 0, maxM: 0 };
}

type Laid = LaidCourse & { readonly made: number };

/** The planner's lap takes the place of the grown course: whole (the level's least gates, no search of it ended by the time, so
 *  its request lays it again), no fewer gates than the grown one, and by the drone where the grown one is. */
export function lapBeats(lap: { readonly gates: number; readonly cut: boolean; readonly here: boolean }, grown: { readonly gates: number; readonly here: boolean }, least: number): boolean {
    return !lap.cut && lap.gates >= least && lap.gates >= grown.gates && (lap.here || !grown.here);
}

/** The course the pilot asks for now, fitted to the place (the file's head). `input.request`: the level, spread and place,
 *  and the pilot's own distances and number of gates when set. */
export function layCourse(input: PlanInput, hooks: LayHooks): LayAnswer {
    const { deadline } = hooks;
    const asked = input.request;
    const askedGaps = gapsValid(asked.gaps) ? asked.gaps : null, askedCount = countValid(asked.count) ? asked.count : null;
    // a press after a grown course came by link: its generation is the link's, never a new ask's
    const { gaps: _gaps, count: _count, ...named } = asked, bare: CourseRequest = named.generation === 5 ? { ...named, generation: ROUTE_GENERATION } : named;
    hooks.onStep?.('analyse');
    const a = input.analysis ?? analyzeScan(input.walls, input.transform);
    const at: CourseAnchor = asked.anchor ?? courseAnchor(input.spawn);
    const here: Vec3 = [at[0], at[1], at[2]];
    const keep = keepOf(input);
    const w = worldOf(input, a);
    const openings = openingsOf(input, a), small = openings[openings.length - 1]!;
    const tries: LayTry[] = [];
    const late = (): boolean => deadline.now() >= deadline.at;
    const refuse = (near: Place | null): LayAnswer & { readonly ok: false } => ({ ok: false, noJoin: keep !== null, near: near ? near.p : null, nearM: near ? Math.round(near.away) : 0, kind: a.kind, tries });
    const want = askedCount ?? (keep ? LEVELS[asked.level].gatesMin : ownGates(asked)), room = keep ? addRoom(keep) : COUNT_MAX;
    // the server keeps so many gates: a full course takes no part more
    if (room < COUNT_MIN) return refuse(null);
    const count = Math.max(COUNT_MIN, Math.min(COUNT_MAX, want, room));
    const least = Math.min(count, leastGates(asked));
    const steps = gapSteps(askedGaps ?? levelGaps(asked.level, craftScaleOf(input.craftRadiusM || SMALLEST_DRONE_RADIUS_M)), 1.3 * small);

    /** the way from the drone's place to a gate, flown m, the height too: a gate over the roof above the drone is not here */
    const awayOf = (gate: readonly number[]): number => {
        const [s, ...o] = input.transform;
        return Math.sqrt([0, 1, 2].reduce((n, i) => { const d = s * gate[i]! + o[i]! - here[i]!; return n + d * d; }, 0));
    };
    /** Add here: a part grown at the drone's place found no way to the kept course (its other distances find none either) */
    let noWay = false;
    const changeOf = (made: number, gaps: CourseGaps | null, oneLap: boolean, gate1: readonly number[]): CourseChange | null => {
        const moved = Math.round(awayOf(gate1));
        const c: CourseChange = {
            ...((askedCount !== null ? made !== want : made < Math.min(want, least)) ? { gates: { asked: want, made } } : {}),
            ...(askedGaps && gaps && (gaps.minM !== askedGaps.minM || gaps.maxM !== askedGaps.maxM) ? { gaps: { asked: askedGaps, made: gaps } } : {}),
            ...(moved > HERE_M ? { movedM: moved } : {}),
            ...(oneLap ? { oneLap: true } : {}),
            ...(moved > HERE_M && noWay ? { noWay: true } : {})
        };
        return Object.keys(c).length ? c : null;
    };
    const grownRequest = (p: CourseAnchor, gaps: CourseGaps, seed: number, most: number): CourseRequest => ({ ...bare, seed, generation: 5, anchor: p, forbid: input.density && asked.forbid === 'mass' ? 'mass' : 'none', gaps, count: most });
    /** the full searches made: none is made twice */
    const searched = new Set<string>();
    const searchOf = (p: CourseAnchor, g: CourseGaps, seed: number): string => `${p.join()}|${g.minM}-${g.maxM}|${seed}`;
    /** a course grown at a place with these distances, of COUNT_MIN gates or more; joined when a course is kept */
    const growAt = (p: CourseAnchor, gaps: CourseGaps, restarts?: number, seed: number = asked.seed, most: number = count, end: number = deadline.at): Laid | null => {
        const t0 = deadline.now();
        const request = grownRequest(p, gaps, seed, most);
        const g = growCourse({ ...w, input: { ...input, request } }, request, COUNT_MIN, restarts, () => deadline.now() >= end);
        const t1 = deadline.now();
        tries.push({ how: 'grow', at: p, gaps, count: most, got: g ? g.track.gates.length : 'no-room', ms: Math.round(t1 - t0) });
        if (restarts === undefined) searched.add(searchOf(p, gaps, seed));
        if (!g) return null;
        const c = asCourse(w, g), made = g.track.gates.length;
        if (keep) tries.push({ how: 'join', at: p, gaps, count: made, got: c ? c.track.gates.length : 'no-way', ms: Math.round(deadline.now() - t1) });
        if (!c) {
            if (p === at) noWay = true;
            return null;
        }
        return { ok: true, track: c.track, request: g.request, changed: changeOf(made, gaps, c.oneLap, g.track.gates[0]!.pos), stats: placementStats(c.track, a, input.transform), start: startOf(c.track, input), shrunk: g.opening < openings[0]! - 1e-9, made };
    };

    hooks.onStep?.('grow');
    const top: { best: Laid | null } = { best: null };
    /** the ladder: the first course with the level's least gates ends it; until then the one with the most gates is kept */
    const take = (c: Laid | null): boolean => {
        if (!c) return false;
        if (!top.best || c.made > top.best.made) {
            top.best = c;
            hooks.onCourse?.(c);
        }
        return c.made >= least;
    };
    // while nothing was found the near places leave FAR_SHARE of the time to the look further off
    const begun = deadline.now(), shareEnd = (share: number): number => begun + share * (deadline.at - begun), nearEnd = shareEnd(1 - FAR_SHARE);
    const nearLate = (): boolean => deadline.now() >= (top.best ? deadline.at : nearEnd);
    let done = false;
    for (const [i, g] of steps.entries()) {
        done = take(growAt(at, g, undefined, asked.seed, count, shareEnd(HERE_SHARES[i]!)));
        // some gates but under the level's least: there is room here, the search was unlucky; others before the distances change
        for (let k = 1; g === steps[0] && k <= RETRY_SEEDS && top.best && !done && !late(); k++) done = take(growAt(at, g, undefined, seedOf(asked.seed, k)));
        if (done || nearLate() || noWay) break;
    }
    const lastGate = keep ? w.taken[keep.gates.length - 1] ?? here : here;
    const places = done || late() ? [] : placesAround(w, here, openings[0]!);
    // Add here: beside the kept course's last gate is a near place too, wherever the drone is; tried after the four nearest the
    // drone (a part far from the kept course may find no way to it: in a low tight place over d752c7bd none of 20 did)
    if (keep && !done && !late()) places.splice(Math.min(4, places.length), 0, ...placesAround(w, lastGate, openings[0]!).slice(0, 4).map((q) => ({ ...q, d: Math.min(q.d, NEAR_M) })));
    for (const q of places) {
        if (done || nearLate()) break;
        if (q.d > NEAR_M) continue;
        for (const g of new Set([steps[0]!, steps[steps.length - 1]!])) {
            const joins = tries.length;
            done = take(growAt(q.p, g, PLACE_RESTARTS, asked.seed, count, top.best ? deadline.at : nearEnd));
            // a part that found no way to the kept course here finds none with other distances either
            if (done || nearLate() || (keep && tries[tries.length - 1]?.got === 'no-way' && tries.length > joins)) break;
        }
    }

    if (keep && !top.best) {
        // no part of the asked size joined anywhere: a small one by the kept course (its last gate, where the course goes on,
        // then its first, where the ring closes), the nearest places first
        const by = [lastGate, w.taken[0] ?? here].flatMap((g) => placesAround(w, g, small).filter((q) => q.d <= NEAR_M));
        for (const q of by) {
            for (const g of new Set([steps[steps.length - 1]!, steps[0]!])) if (!top.best && !late()) take(growAt(q.p, g, undefined, asked.seed, COUNT_MIN));
            if (top.best || late()) break;
        }
    }

    // the number of gates asked (without one: the level's least) is not there yet: other searches at the same place with the
    // same distances (one search of a wide open place ended at 14 of 20 where 24 have room), so "room here for n" is said
    // after a real look; without the pilot's own number half of the time left stays for the level's lap
    const short = top.best, goal = askedCount !== null ? count : least;
    if (short && short.made < goal) {
        const p = short.request.anchor ?? at, gaps = short.request.gaps ?? steps[0]!, now = deadline.now();
        const end = askedCount !== null || keep ? deadline.at : now + (deadline.at - now) / 2;
        for (let k = 0; k <= MORE_SEEDS && deadline.now() < end && top.best!.made < goal; k++) {
            const seed = seedOf(asked.seed, k);
            if (seed !== short.request.seed && !searched.has(searchOf(p, gaps, seed))) take(growAt(p, gaps, undefined, seed, count, end));
        }
    }

    // nothing within reach: the nearest place further off that holds a course, for the page's one key. Looked for before the
    // planner, which takes all the time that is left (off the scan it did, and the pilot got a refusal without a way on)
    let far: Place | null = null;
    if (!top.best && !keep) for (const q of places) {
        if (q.d <= NEAR_M) continue;
        if (late()) break;
        const t0 = deadline.now(), gaps = steps[steps.length - 1]!;
        const g = growCourse(w, grownRequest(q.p, gaps, asked.seed, COUNT_MIN), COUNT_MIN, PLACE_RESTARTS);
        tries.push({ how: 'grow', at: q.p, gaps, count: COUNT_MIN, got: g ? g.track.gates.length : 'no-room', ms: Math.round(deadline.now() - t0) });
        if (g) {
            far = q;
            hooks.onFar?.(refuse(q));
            break;
        }
    }

    const compact = asked.spread === 'compact' && !asked.anyQuality, offScan = compact && !scanWithin(a, here, NEAR_M);
    // still nothing: other searches at the drone's place before it is sent elsewhere (half of the time left where the planner follows)
    if (!top.best && !keep && !offScan) {
        const now = deadline.now(), end = askedCount !== null ? deadline.at : now + (deadline.at - now) / 2;
        for (let k = 1; k <= RETRY_SEEDS && !top.best && deadline.now() < end; k++) take(growAt(at, steps[0]!, undefined, seedOf(asked.seed, k), count, end));
    }

    // the level's own lap when no number of gates was asked (a loop has its own number); a Here ask off the scan has none
    /** a planner's course under the least a course has: laid only when there is nothing else anywhere */
    let few: LaidCourse | null = null;
    if (!keep && askedCount === null && !late() && !offScan) {
        hooks.onStep?.('plan');
        const t0 = deadline.now();
        const request: CourseRequest = askedGaps ? { ...bare, gaps: askedGaps } : bare;
        const r = planCourse({ ...input, analysis: a, request }, { deadline });
        tries.push({ how: 'plan', at, gaps: askedGaps, count: null, got: r.ok ? r.track.gates.length : r.reason, ms: Math.round(deadline.now() - t0) });
        const grown = top.best;
        if (r.ok) {
            const made = r.track.gates.length;
            // a lap that is not by the drone does not replace a course that is (a lap on the roof 30 m over the drone, no gate in sight)
            const isHere = !compact || awayOf(r.track.gates[0]!.pos) <= HERE_M;
            const gaps = askedGaps && !gapsHold(r.track, askedGaps) ? legsOf(r.track, input.transform) : askedGaps;
            const lap: LaidCourse = { ok: true, track: r.track, request, changed: changeOf(made, gaps, false, asked.spread === 'compact' ? r.track.gates[0]!.pos : here.map((v, i) => (v - input.transform[i + 1]!) / input.transform[0])), stats: r.stats, start: r.start, shrunk: r.shrunk };
            if (grown ? lapBeats({ gates: made, cut: r.cut === true, here: isHere }, { gates: grown.made, here: grown.changed?.movedM === undefined }, least) : made >= COUNT_MIN) return { ...lap, tries };
            few = lap;
        }
    }
    if (top.best) {
        const { made: _made, ...c } = top.best;
        return { ...c, tries };
    }
    if (far) return refuse(far);
    return few ? { ...few, tries } : refuse(null);
}
