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
// A plain ask (plainAsk: no distances, no number of gates, no Add here) gets the route planner's course (planCourse, generation 4),
// the very one the site always laid, whenever that is ready in the press's time: layPlan begins at once with the whole time, the
// ladder grows a course beside it in a worker of its own (layGrowing, grow.ts), and pickLaid takes the grown one only when the
// planner ends without a course or under the level's least. One worker alone (layCourse) looks for a grown course
// for a short share, then the planner has the rest. An ask with
// distances grows first and the planner has the time that is left; its lap is taken only when it is no smaller (lapBeats).
// A search reads the scan's mass map. Without it (its gates may stand on badly scanned ground) it is asked only while no search by the
// map found a course, near places included, and such a course says so in its link ('.n').
// What was laid is named by its own request (LaidCourse.request): the link and a room's guest lay the same course, whatever the
// clock said here; a lap whose search the clock ended carries where it ended (CourseRequest.cut).
//
// Lane fix3-m92-gen: a press that has no course at its limit (FitDeadline.at) goes on to FitDeadline.more instead of refusing: the planner
// is not ended while it has nothing, short searches go on beside it with other seeds (moreRounds), and the first course of either is the
// answer. A refusal says whether the search was finished or the time ended it (`timeOut`): only the first is "nothing fits".
import { flownStart } from './check';
import { joinPart } from './bridge';
import { addRoom, occupiedOf } from './extend';
import { FIT_BUDGET_MS, SMALLEST_DRONE_RADIUS_M } from './fit';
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
const HERE_SHARES = [0.2, 0.28, 0.34, 0.4] as const;
/** a search at a near place has at least this long, ms, however many are left: cut shorter it finds nothing where a course is.
 *  MEASURED at place b (tools/bench/scripts/m92-gen-slow.ts, a machine three times as slow): PLACE_RESTARTS take 160 to 330 ms */
const NEAR_LEAST_MS = 400;
/** one worker alone: a plain press looks for a grown course for this share of its time, then the planner has the rest. The planner
 *  first was measured (m92-gen-slow.ts 'one', place b): it looks at its clock between its lays only, ran 8 s past its share and the
 *  press ended without a course; a grown course takes 0.1 to 1 s where there is room */
export const GROW_SHARE = 0.3;
/** the share of a press's time the look further off has for itself while nothing was found (ESTIMATE; off the scan it has all of it) */
export const FAR_SHARE = 0.15;
/** A press that goes on looks for a course of COUNT_MIN gates in rounds: the drone's place and every near one, each round with a seed of its own.
 *  MEASURED at 7a475d38's own start (Node, this computer): at the smallest distances such a search has a course in 31 of 88 tries of 1.2 s,
 *  the ladder's own (12 gates, the level's distances) in 1 of 8 of 1.5 s */
export const MORE_ROUNDS = 40;
/** one round in so many is made with the asked distances instead */
const WIDE_ROUND = 4;
/** one search of a round takes at most this long, ms (ESTIMATE: three of its restarts on a machine three times as slow) */
const ROUND_LOOK_MS = 4000;
/** the rounds read the scan's map for this share of their time, then go without it (41 of 86 tries): as in the ladder the last resort */
const MAP_ROUNDS_SHARE = 0.55;
/** the first seed of the rounds: the ladder's own other searches (MORE_SEEDS) come before it */
const ROUND_SEEDS = 11;
/** the whole ladder is made once more when this share of the press's time is left before its limit (ESTIMATE) */
const AGAIN_LEAST_SHARE = 0.15;
/** one worker alone goes on in turn: the planner stands still at the limit while the rounds have this share of the time past it, then it goes on
 *  from where it stood. MEASURED (m92-gen-tight.ts 'one', a machine twice as slow): with the planner first, 3 of 12 presses had no course */
const ROUNDS_FIRST_SHARE = 0.8;
/** Add here, no number asked: a part of the level's least gates is made larger until this share of the time (ESTIMATE) */
const ADD_SHARE = 0.5;
const seedOf = (seed: number, k: number): number => (seed + k * 7919) >>> 0;

/** What the page made different from what was asked; an absent field was kept. */
export interface CourseChange {
    /** the number of gates asked (the pilot's own, or the level's) and laid */
    readonly gates?: { readonly asked: number; readonly made: number };
    /** the distances asked and laid, and how many gates stand at them: what a try has shown, never that wider ones have no room */
    readonly gaps?: { readonly asked: CourseGaps; readonly made: CourseGaps; readonly gates: number };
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
    /** grown without the scan's map although there is one */
    readonly mapless?: true;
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
     *  not even a small part by the kept course joins it (`near` is null: another place is no answer to that); `timeOut`: the time
     *  ended the search, so this is no proof that nothing fits */
    | { readonly ok: false; readonly noJoin: boolean; readonly near: CourseAnchor | null; readonly nearM: number; readonly kind: ScanKind; readonly tries: readonly LayTry[]; readonly timeOut?: true };
export type LayRefusal = LayAnswer & { readonly ok: false };

/** 'analyse' the scan, 'grow' the course at the drone, 'plan' the level's own lap: each at most once, in this order */
export type LayStep = 'analyse' | 'grow' | 'plan';
export interface LayHooks {
    readonly onStep?: (step: LayStep) => void;
    /** a course the page can show if the answer does not come in time; a later one replaces it */
    readonly onCourse?: (c: LaidCourse) => void;
    /** no course within reach so far, and the nearest place further off that holds one: what the page can say if the answer
     *  does not come in time */
    readonly onFar?: (a: LayRefusal) => void;
    /** layGrowing: the ladder ended without a course (`a`) and other searches follow, to `deadline.more` */
    readonly onRounds?: (a: LayRefusal) => void;
    /** `more`: how long the press goes on while it has no course */
    readonly deadline: FitDeadline;
}

/** the distances tried in turn: the asked ones, then closer gates in two steps, then what `floorM` (the smallest gate's size) needs.
 *  The line names the first of them that held a course of the level's least gates, so no step is left out on the way down */
export function gapSteps(asked: CourseGaps, floorM: number): CourseGaps[] {
    const floor = Math.max(GAPS_MIN_M, Math.min(GAPS_MAX_M, Math.ceil(floorM - 1e-9)));
    const near = Math.min(floor, asked.minM);
    const out: CourseGaps[] = [asked];
    for (const [a, b] of [[Math.round(0.6 * asked.minM), asked.maxM], [Math.round(0.3 * asked.minM), asked.maxM], [near, Math.min(asked.maxM, 3 * floor + 2)]] as const) {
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

/** What the planner's part and the grown part of a press both read of the ask. */
interface Fit {
    readonly asked: CourseRequest;
    readonly a: ScanAnalysis;
    readonly askedGaps: CourseGaps | null;
    readonly askedCount: number | null;
    /** the asked request without the pilot's distances and number, never a link's generation */
    readonly bare: CourseRequest;
    /** the place asked */
    readonly at: CourseAnchor;
    readonly here: Vec3;
    /** the gates asked (the pilot's own number, or the level's), the most a search lays and the least a course should have */
    readonly want: number;
    readonly count: number;
    readonly least: number;
    /** a Here ask with no scan within NEAR_M: the planner has no course for it */
    readonly offScan: boolean;
    /** the way from the drone's place to a gate, flown m, the height too: a gate over the roof above the drone is not here */
    readonly awayOf: (gate: readonly number[]) => number;
    readonly changeOf: (made: number, gaps: CourseGaps | null, oneLap: boolean, gate1: readonly number[], noWay?: boolean) => CourseChange | null;
}

function fitOf(input: PlanInput): Fit {
    const asked = input.request;
    const askedGaps = gapsValid(asked.gaps) ? asked.gaps : null, askedCount = countValid(asked.count) ? asked.count : null;
    // a press after a grown course came by link: its generation is the link's, never a new ask's
    const { gaps: _gaps, count: _count, cut: _cut, ...named } = asked;
    const bare: CourseRequest = named.generation === 5 ? { ...named, generation: ROUTE_GENERATION } : named;
    const a = input.analysis ?? analyzeScan(input.walls, input.transform);
    const at: CourseAnchor = asked.anchor ?? courseAnchor(input.spawn), here: Vec3 = [at[0], at[1], at[2]];
    const keep = keepOf(input);
    // Add here without a number: as many as the site's own walk adds (medium 14, not the level's least of 8)
    const want = askedCount ?? (keep ? LEVELS[asked.level].gatesMax : ownGates(asked));
    const count = Math.max(COUNT_MIN, Math.min(COUNT_MAX, want, keep ? addRoom(keep) : COUNT_MAX)), least = Math.min(count, leastGates(asked));
    const awayOf = (gate: readonly number[]): number => {
        const [s, ...o] = input.transform;
        return Math.sqrt([0, 1, 2].reduce((n, i) => { const d = s * gate[i]! + o[i]! - here[i]!; return n + d * d; }, 0));
    };
    const changeOf = (made: number, gaps: CourseGaps | null, oneLap: boolean, gate1: readonly number[], noWay = false): CourseChange | null => {
        const moved = Math.round(awayOf(gate1));
        const c: CourseChange = {
            ...((askedCount !== null ? made !== want : made < Math.min(want, least)) ? { gates: { asked: want, made } } : {}),
            ...(askedGaps && gaps && (gaps.minM !== askedGaps.minM || gaps.maxM !== askedGaps.maxM) ? { gaps: { asked: askedGaps, made: gaps, gates: made } } : {}),
            ...(moved > HERE_M ? { movedM: moved } : {}),
            ...(oneLap ? { oneLap: true } : {}),
            ...(moved > HERE_M && noWay ? { noWay: true } : {})
        };
        return Object.keys(c).length ? c : null;
    };
    return { asked, a, askedGaps, askedCount, bare, at, here, want, count, least, offScan: asked.spread === 'compact' && !asked.anyQuality && !scanWithin(a, here, NEAR_M), awayOf, changeOf };
}

/** the first step of a part: the scan is read */
function beginFit(input: PlanInput, hooks: LayHooks): Fit {
    hooks.onStep?.('analyse');
    return fitOf(input);
}

/** A plain ask: no distances, no number of gates, no course to add to. The site's planner is its course (layPlan). */
export function plainAsk(input: PlanInput): boolean {
    return !gapsValid(input.request.gaps) && !countValid(input.request.count) && keepOf(input) === null;
}

/** What a part of a press laid (null: nothing) and tried. */
export interface PressPart {
    readonly course: LaidCourse | null;
    readonly tries: readonly LayTry[];
    /** no course, and the time ended the search */
    readonly timeOut?: true;
}

/** The planner's part of a press: the level's own lap or open course. Its searches are cut by the end of the press alone, never by
 *  shares of so short a time (FitDeadline.sharesOf): what the page laid with FIT_BUDGET_MS is laid here too, when it is ready. */
export function layPlan(input: PlanInput, hooks: LayHooks, fit: Fit = beginFit(input, hooks)): PressPart {
    const { asked, a, askedGaps, bare, at, here, offScan, changeOf } = fit, { deadline } = hooks;
    if (deadline.now() >= (deadline.more ?? deadline).at) return { course: null, tries: [], timeOut: true };
    hooks.onStep?.('plan');
    if (offScan) return { course: null, tries: [] };
    const t0 = deadline.now();
    let cut = false;
    const onCut = (): void => { cut = true; };
    /** an ask with distances has the shares of its own time (that of a press that goes on, when it may) */
    const sharesOf = askedGaps ? deadline.more?.at : t0 + FIT_BUDGET_MS;
    const request: CourseRequest = askedGaps ? { ...bare, gaps: askedGaps } : bare;
    const r = planCourse({ ...input, analysis: a, request }, { deadline: { ...deadline, ...(sharesOf === undefined ? {} : { sharesOf }), onCut } });
    const tries: LayTry[] = [{ how: 'plan', at, gaps: askedGaps, count: null, got: r.ok ? r.track.gates.length : r.reason, ms: Math.round(deadline.now() - t0) }];
    if (!r.ok) return { course: null, tries, ...(cut ? { timeOut: true } : {}) };
    const gaps = askedGaps && !gapsHold(r.track, askedGaps) ? legsOf(r.track, input.transform) : askedGaps;
    const gate1 = asked.spread === 'compact' ? r.track.gates[0]!.pos : here.map((v, i) => (v - input.transform[i + 1]!) / input.transform[0]);
    return {
        course: { ok: true, track: r.track, request: r.cut ? { ...request, cut: r.cut } : request, changed: changeOf(r.track.gates.length, gaps, false, gate1), stats: r.stats, start: r.start, shrunk: r.shrunk },
        tries
    };
}

/** Which course a plain press ends with: the planner's whenever it has the level's least gates; under that the grown one when it
 *  has more. A grown course that read no map (it may stand on badly scanned ground) never takes the place of a planner's of
 *  COUNT_MIN gates or more. Null: neither has a course of COUNT_MIN gates. */
export function pickLaid(asked: CourseRequest, plan: { readonly gates: number } | null, grown: { readonly gates: number; readonly mapless: boolean } | null): 'plan' | 'grown' | null {
    const least = leastGates(asked), p = plan?.gates ?? 0, g = grown?.gates ?? 0;
    if (p >= least || (p >= COUNT_MIN && (g <= p || grown!.mapless))) return 'plan';
    return g >= COUNT_MIN ? 'grown' : p >= COUNT_MIN ? 'plan' : null;
}

/** a grown course laid without the map although the ask had one */
export function maplessOf(asked: CourseRequest, laid: CourseRequest): boolean {
    return asked.forbid === 'mass' && laid.generation === 5 && laid.forbid !== 'mass';
}

/** The answer of a plain press from its two parts, whichever ended first (`plan` null: that part did not answer in time). */
export function joinParts(asked: CourseRequest, plan: PressPart | null, grown: LayAnswer | null): LayAnswer | null {
    const tries = [...(plan?.tries ?? []), ...(grown?.tries ?? [])], lap = plan?.course ?? null, g = grown?.ok ? grown : null;
    const pick = pickLaid(asked, lap && { gates: lap.track.gates.length }, g && { gates: g.track.gates.length, mapless: maplessOf(asked, g.request) });
    if (pick === 'plan') return { ...lap!, tries };
    if (pick === 'grown') return { ...g!, tries };
    // a planner's course under COUNT_MIN is laid only when there is nothing else anywhere, no place further off either
    if (lap && !(grown && !grown.ok && grown.near)) return { ...lap, tries };
    if (!grown || grown.ok) return grown;
    // nothing fits: only when both parts looked to their end
    const { timeOut, ...none } = grown;
    return { ...none, tries, ...(timeOut || !plan || plan.timeOut ? { timeOut: true } : {}) };
}

/** The course the pilot asks for now, fitted to the place (the file's head), by one worker alone. `input.request`: the level,
 *  spread and place, and the pilot's own distances and number of gates when set. A plain ask on a page with cores to spare is
 *  laid by two workers, layPlan and layGrowing, and joined by joinParts (apps/fly course/press-parts.ts). */
export function layCourse(input: PlanInput, hooks: LayHooks): LayAnswer {
    const { deadline } = hooks, { more, ...limit } = deadline;
    const fit = beginFit(input, hooks), begun = deadline.now();
    /** what the rounds made while the planner stood at the limit */
    let rounds: LayAnswer | null = null;
    /** the planner after the ladder; while there is no course it has the time past the limit too, the rounds first (ROUNDS_FIRST_SHARE) */
    const planAfter = (g: LayAnswer): PressPart => {
        if (g.ok || !more) return layPlan(input, { ...hooks, deadline: limit }, fit);
        let end = more.at;
        const begin = (): void => {
            rounds = moreRounds(input, { ...hooks, deadline: { ...limit, more: { at: deadline.at + ROUNDS_FIRST_SHARE * (more.at - deadline.at) } } }, fit, g, deadline.at - begun);
            if (rounds.ok) end = -Infinity;
        };
        return layPlan(input, { ...hooks, deadline: { ...limit, more: { get at() { return end; }, begin } } }, fit);
    };
    /** the course of the rounds; neither part has one and the time ended one of them: the time that is left goes back to the searches */
    const goOn = (a: LayAnswer): LayAnswer => {
        const r = rounds;
        if (a.ok) return a;
        if (r?.ok) return { ...r, tries: [...r.tries, ...a.tries.filter((t) => t.how === 'plan')] };
        const none = r ? { ...a, tries: [...r.tries, ...a.tries.filter((t) => t.how === 'plan')] } : a;
        return none.timeOut ? moreRounds(input, hooks, fit, none, deadline.at - begun, r ? 1 : 0) : none;
    };
    if (plainAsk(input)) {
        hooks.onStep?.('grow');
        const grown = growing(input, { ...hooks, deadline: { at: begun + GROW_SHARE * (deadline.at - begun), now: deadline.now } }, fit, false);
        return goOn(joinParts(fit.asked, planAfter(grown), grown)!);
    }
    hooks.onStep?.('grow');
    const g = growing(input, hooks, fit, fit.askedCount === null && !keepOf(input));
    // the planner's part of an ask with distances has the time that is left (a loop has its own number of gates)
    if (keepOf(input) || fit.askedCount !== null) return goOn(g);
    const plan = planAfter(g), tries = [...g.tries, ...plan.tries], lap = plan.course;
    if (!lap) return goOn(g.ok ? { ...g, tries } : { ...g, tries, ...(plan.timeOut ? { timeOut: true } : {}) });
    const made = lap.track.gates.length;
    if (!g.ok) return made >= COUNT_MIN || !g.near ? { ...lap, tries } : { ...g, tries };
    // a lap that is not by the drone does not replace a course that is (a lap on the roof 30 m over the drone, no gate in sight)
    const isHere = fit.asked.spread !== 'compact' || fit.asked.anyQuality || fit.awayOf(lap.track.gates[0]!.pos) <= HERE_M;
    const wins = lapBeats({ gates: made, here: isHere }, { gates: g.track.gates.length, here: g.changed?.movedM === undefined }, fit.least);
    return wins || (made >= COUNT_MIN && maplessOf(fit.asked, g.request)) ? { ...lap, tries } : { ...g, tries };
}

/** The planner's lap takes the place of the grown course: it has the level's least gates, no fewer than the grown one, and stands
 *  by the drone where the grown one does. */
export function lapBeats(lap: { readonly gates: number; readonly here: boolean }, grown: { readonly gates: number; readonly here: boolean }, least: number): boolean {
    return lap.gates >= least && lap.gates >= grown.gates && (lap.here || !grown.here);
}

/** The grown part of a press alone: the ladder of the file's head, with the whole time of `hooks.deadline`; without a course the
 *  ladder again with other seeds beside the planner, which is still at work (`deadline.more`). */
export function layGrowing(input: PlanInput, hooks: LayHooks, fit: Fit = beginFit(input, hooks)): LayAnswer {
    const { deadline } = hooks, begun = deadline.now();
    hooks.onStep?.('grow');
    const g = growing(input, hooks, fit, false);
    if (g.ok || !deadline.more) return g;
    hooks.onRounds?.(g);
    return moreRounds(input, hooks, fit, g, deadline.at - begun);
}

/** A press whose ladder has no course goes on: with time left before its limit the whole ladder once more with another seed, then rounds of
 *  short searches (growing's `rounds`) until one has a course or `deadline.more` is over. The first course found is the answer: the pilot
 *  has waited long enough. `turn`: rounds made before, so none is made twice. */
function moreRounds(input: PlanInput, hooks: LayHooks, fit: Fit, none: LayRefusal, limitMs: number, turn = 0): LayAnswer {
    const { deadline } = hooks, { now } = deadline, end = deadline.more?.at ?? deadline.at;
    let last = none;
    if (now() >= end) return last;
    for (const rounds of now() < deadline.at - AGAIN_LEAST_SHARE * limitMs ? [false, true] : [true]) {
        const asked = { ...fit.asked, seed: seedOf(fit.asked.seed, ROUND_SEEDS + turn * MORE_ROUNDS) };
        const g = growing(input, { ...hooks, deadline: { at: rounds ? end : deadline.at, now } }, { ...fit, asked }, false, rounds), tries = [...last.tries, ...g.tries];
        if (g.ok) return { ...g, tries };
        // a search that looked to its end is one, whatever the clock did to the others
        const { timeOut: _timeOut, ...said } = last.near || !g.near ? last : g;
        last = { ...said, tries, ...(last.timeOut && g.timeOut ? { timeOut: true } : {}) };
    }
    return last;
}

/** the ladder; `planAfter`: the planner follows, so the looks for more gates leave it half of the time that is left; `rounds`: no ladder but
 *  its short searches for a course of COUNT_MIN gates, by the drone and at the near places, the seeds in turn (a press past its limit) */
function growing(input: PlanInput, hooks: LayHooks, fit: Fit, planAfter: boolean, rounds = false): LayAnswer {
    const { deadline } = hooks, { asked, a, askedGaps, askedCount, bare, at, here, count, least, offScan, changeOf } = fit;
    const keep = keepOf(input);
    const w = worldOf(input, a);
    const openings = openingsOf(input, a), small = openings[openings.length - 1]!;
    const tries: LayTry[] = [];
    /** the time ended a search: what was not found may still be there */
    let timeOut = false;
    const past = (end: number): boolean => {
        const over = deadline.now() >= end;
        timeOut ||= over;
        return over;
    };
    const late = (): boolean => past(deadline.at);
    const refuse = (near: Place | null): LayRefusal => ({ ok: false, noJoin: keep !== null, near: near ? near.p : null, nearM: near ? Math.round(near.away) : 0, kind: a.kind, tries, ...(timeOut ? { timeOut: true } : {}) });
    // the server keeps so many gates: a full course takes no part more
    if (keep && addRoom(keep) < COUNT_MIN) return refuse(null);
    const steps = gapSteps(askedGaps ?? levelGaps(asked.level, craftScaleOf(input.craftRadiusM || SMALLEST_DRONE_RADIUS_M)), 1.3 * small), last = steps[steps.length - 1]!;
    /** the searches in turn: by the scan's map; and, only while that has no course, without it (its link says so: '.n') */
    const mapped = asked.forbid === 'mass' && !!input.density;
    type Mode = 'mass' | 'none';
    const byMap: Mode = mapped ? 'mass' : 'none';

    /** Add here: a part grown at the drone's place found no way to the kept course (its other distances find none either) */
    let noWay = false;
    const grownRequest = (p: CourseAnchor, gaps: CourseGaps, seed: number, most: number, forbid: Mode): CourseRequest => ({ ...bare, seed, generation: 5, anchor: p, forbid, gaps, count: most });
    /** the full searches made: none is made twice */
    const searched = new Set<string>();
    const searchOf = (p: CourseAnchor, g: CourseGaps, seed: number, forbid: Mode): string => `${p.join()}|${g.minM}-${g.maxM}|${seed}|${forbid}`;
    interface Look { readonly restarts?: number; readonly seed?: number; readonly most?: number; readonly end?: number; readonly forbid?: Mode }
    /** a course grown at a place with these distances, of COUNT_MIN gates or more; joined when a course is kept */
    const growAt = (p: CourseAnchor, gaps: CourseGaps, o: Look = {}): Laid | null => {
        const { restarts, seed = asked.seed, most = count, end = deadline.at, forbid = byMap } = o;
        const t0 = deadline.now(), ended = (): boolean => past(end);
        const request = grownRequest(p, gaps, seed, most, forbid), w2: GrowWorld = { ...w, input: { ...input, request } };
        let g = growCourse(w2, request, COUNT_MIN, restarts, ended);
        // a smaller gate after fewer restarts than a link makes: its link may meet a course of the level's own gates first, so
        // the course is the one the link lays
        if (g && restarts !== undefined && g.opening < openings[0]! - 1e-9) g = growCourse(w2, g.request, undefined, undefined, late);
        const t1 = deadline.now();
        tries.push({ how: 'grow', at: p, gaps, count: most, got: g ? g.track.gates.length : 'no-room', ms: Math.round(t1 - t0), ...(mapped && forbid === 'none' ? { mapless: true } : {}) });
        if (restarts === undefined) searched.add(searchOf(p, gaps, seed, forbid));
        if (!g) return null;
        const c = asCourse(w, g), made = g.track.gates.length;
        if (keep) tries.push({ how: 'join', at: p, gaps, count: made, got: c ? c.track.gates.length : 'no-way', ms: Math.round(deadline.now() - t1) });
        if (!c) {
            if (p === at) noWay = true;
            return null;
        }
        return { ok: true, track: c.track, request: g.request, changed: changeOf(made, gaps, c.oneLap, g.track.gates[0]!.pos, noWay), stats: placementStats(c.track, a, input.transform), start: startOf(c.track, input), shrunk: g.opening < openings[0]! - 1e-9, made };
    };

    /** the course with the most gates so far, by the map, and the one laid without it: used only while the first is not there */
    const top: { best: Laid | null; mapless: Laid | null } = { best: null, mapless: null };
    const found = (): Laid | null => top.best ?? top.mapless;
    /** the ladder: the first course with the level's least gates ends it; until then the one with the most gates is kept */
    const take = (c: Laid | null): boolean => {
        if (!c) return false;
        const slot = mapped && c.request.forbid === 'none' ? 'mapless' : 'best';
        if (!top[slot] || c.made > top[slot].made) {
            top[slot] = c;
            if (found() === c) hooks.onCourse?.(c);
        }
        return c.made >= least;
    };
    const lastGate = keep ? w.taken[keep.gates.length - 1] ?? here : here, gapsNear = [...new Set([steps[0]!, last])];
    /** what is left when no search found a course, or the best of them */
    const answer = (far: Place | null): LayAnswer => {
        const best = found();
        if (!best) return refuse(far);
        const { made: _made, ...c } = best;
        return { ...c, tries };
    };
    if (rounds) {
        const begun = deadline.now(), by = [at, ...[here, ...(keep ? [lastGate] : [])].flatMap((p) => placesAround(w, p, openings[0]!).filter((q) => q.d <= NEAR_M).map((q) => q.p))];
        for (let k = 0; k < MORE_ROUNDS && !late(); k++) {
            const forbid: Mode = mapped && deadline.now() < begun + MAP_ROUNDS_SHARE * (deadline.at - begun) ? 'mass' : 'none', g = k % WIDE_ROUND === WIDE_ROUND - 1 ? steps[0]! : last;
            for (const p of by) {
                if (late()) break;
                if (take(growAt(p, g, { restarts: PLACE_RESTARTS, seed: seedOf(asked.seed, k), most: COUNT_MIN, forbid, end: Math.min(deadline.at, deadline.now() + ROUND_LOOK_MS) })) || found()) return answer(null);
            }
        }
        return refuse(null);
    }
    // while nothing was found the near places leave FAR_SHARE of the time to the look further off
    const begun = deadline.now(), shareEnd = (share: number): number => begun + share * (deadline.at - begun), nearEnd = (): number => (found() ? deadline.at : shareEnd(1 - FAR_SHARE));
    let done = false;
    for (const [i, g] of steps.entries()) {
        done = take(growAt(at, g, { end: shareEnd(HERE_SHARES[i]!) }));
        // some gates but under the level's least: there is room here, the search was unlucky; others before the distances change
        for (let k = 1; g === steps[0] && k <= RETRY_SEEDS && top.best && !done && deadline.now() < shareEnd(HERE_SHARES[1]); k++) done = take(growAt(at, g, { seed: seedOf(asked.seed, k), end: shareEnd(HERE_SHARES[1]) }));
        if (done || noWay || past(shareEnd(HERE_SHARES[HERE_SHARES.length - 1]!))) break;
    }
    // nothing by the map: a course without it at the drone's place, so there is one whatever comes; a near place by the map goes before it
    if (mapped && !top.best && !noWay) for (const [i, g] of [...new Set([steps[0]!, last])].entries()) if (take(growAt(at, g, { end: shareEnd(HERE_SHARES[HERE_SHARES.length - 1]! + 0.04 * (i + 1)), forbid: 'none' })) || noWay) break;
    const places = done || late() ? [] : placesAround(w, here, openings[0]!);
    // Add here: beside the kept course's last gate is a near place too, wherever the drone is; tried after the four nearest the
    // drone (a part far from the kept course may find no way to it: in a low tight place over d752c7bd none of 20 did)
    if (keep && !done && !late()) places.splice(Math.min(4, places.length), 0, ...placesAround(w, lastGate, openings[0]!).slice(0, 4).map((q) => ({ ...q, d: Math.min(q.d, NEAR_M) })));
    const nearby = places.filter((q) => q.d <= NEAR_M);
    /** every near place in turn, each search with its even part of the time that is left: none is left untried because another
     *  took it all, and a place without room (10 to 100 ms) leaves its part to the next */
    const lookNear = (forbid: Mode, until: () => number): void => {
        for (const [i, q] of nearby.entries()) for (const [j, g] of gapsNear.entries()) {
            const now = deadline.now(), left = (nearby.length - i) * gapsNear.length - j;
            if (done || past(until())) return;
            const joins = tries.length;
            done = take(growAt(q.p, g, { restarts: PLACE_RESTARTS, end: Math.min(until(), now + Math.max(NEAR_LEAST_MS, (until() - now) / left)), forbid }));
            // a part that found no way to the kept course here finds none with other distances either
            if (keep && tries[tries.length - 1]?.got === 'no-way' && tries.length > joins) break;
        }
    };
    if (!done) lookNear(byMap, nearEnd);
    if (mapped && !found()) lookNear('none', () => shareEnd(1 - FAR_SHARE / 2));

    if (keep && !found()) {
        // no part of the asked size joined anywhere: a small one by the kept course (its last gate, where the course goes on,
        // then its first, where the ring closes), the nearest places first
        const by = [lastGate, w.taken[0] ?? here].flatMap((g) => placesAround(w, g, small).filter((q) => q.d <= NEAR_M));
        for (const forbid of new Set<Mode>([byMap, 'none'])) for (const [i, q] of by.entries()) for (const [j, g] of [...gapsNear].reverse().entries()) {
            if (found() || late()) break;
            const now = deadline.now(), left = (by.length - i) * gapsNear.length - j + (forbid === 'none' ? 0 : by.length * gapsNear.length);
            take(growAt(q.p, g, { most: COUNT_MIN, forbid, end: now + Math.max(NEAR_LEAST_MS, (4 * (deadline.at - now)) / left) }));
        }
    }

    // the number of gates asked (without one: the level's least) is not there yet: other searches at the same place with the
    // same distances (one search of a wide open place ended at 14 of 20 where 24 have room); without the pilot's own number half of the time left stays for the level's lap. Add here without a number: a
    // part of the least is there, the one as large as the site's own is looked for to ADD_SHARE of the time
    const short = found(), goal = askedCount !== null || keep ? count : least;
    if (short && short.made < goal) {
        const p = short.request.anchor ?? at, gaps = short.request.gaps ?? steps[0]!, forbid: Mode = short.request.forbid === 'mass' ? 'mass' : 'none', now = deadline.now();
        const end = planAfter ? now + (deadline.at - now) / 2 : askedCount === null && short.made >= least ? shareEnd(ADD_SHARE) : deadline.at;
        for (let k = 0; k <= MORE_SEEDS && deadline.now() < end && found()!.made < goal; k++) {
            const seed = seedOf(asked.seed, k);
            if (seed !== short.request.seed && !searched.has(searchOf(p, gaps, seed, forbid))) take(growAt(p, gaps, { seed, end, forbid }));
        }
    }

    // nothing within reach: the nearest place further off that holds a course, for the page's one key. Looked for before the
    // planner, which takes all the time that is left (off the scan it did, and the pilot got a refusal without a way on)
    let far: Place | null = null;
    if (!found() && !keep) for (const q of places) {
        if (q.d <= NEAR_M) continue;
        if (far || late()) break;
        for (const forbid of new Set<Mode>([byMap, 'none'])) {
            const t0 = deadline.now(), request = grownRequest(q.p, last, asked.seed, COUNT_MIN, forbid);
            const g = growCourse({ ...w, input: { ...input, request } }, request, COUNT_MIN, PLACE_RESTARTS, late);
            tries.push({ how: 'grow', at: q.p, gaps: last, count: COUNT_MIN, got: g ? g.track.gates.length : 'no-room', ms: Math.round(deadline.now() - t0), ...(mapped && forbid === 'none' ? { mapless: true } : {}) });
            if (!g) continue;
            far = q;
            hooks.onFar?.(refuse(q));
            break;
        }
    }

    // still nothing: other searches at the drone's place before it is sent elsewhere (half of the time left where the planner follows)
    if (!found() && !keep && !offScan) {
        const now = deadline.now(), end = planAfter ? now + (deadline.at - now) / 2 : deadline.at;
        for (let k = 1; k <= RETRY_SEEDS && !found() && deadline.now() < end; k++) take(growAt(at, steps[0]!, { seed: seedOf(asked.seed, k), end, forbid: 'none' }));
    }
    return answer(far);
}
