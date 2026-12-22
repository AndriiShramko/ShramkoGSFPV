// gen-quality (train 5, lane w1-gentest): the pure parts of the course generator's test system. No I/O, no generator:
// the threshold verdict, a scan's numbers, the ledger line and its comparison with the last one, the rotating scan of the
// full set, and the rule that picks the two flown anchors from the splat ranks. tools/bench/src/gen-quality.ts runs them.

/** where a course was asked to grow from: the author's camera (parked drone), a well scanned place 30-60 m out, a poor
 *  fringe tile (rank under the poor line); 'add' (lane w1-forbid): the dialog's Add here at the good anchor over the course
 *  laid Here at the spawn (same seed, level and spread), judged on the whole joined course, its gate 1 the new gate nearest
 *  the anchor */
export type AnchorKind = 'spawn' | 'good' | 'poor' | 'add';
export const ANCHOR_KINDS: readonly AnchorKind[] = ['spawn', 'good', 'poor', 'add'];

/** one course's numbers (a refused or hung plan has no gates: its gate numbers are null) */
export interface CourseNumbers {
    scan: string;
    version: string;
    anchor: AnchorKind;
    level: string;
    spread: string;
    seed: number;
    /** crash: the child died inside the job or before it (a load error, a broken import): no answer at all */
    status: 'ok' | 'refused' | 'hang' | 'crash';
    gates: number;
    /** mean splat rank of the gates (0 the poorest scanned tile, 1 the richest) */
    meanRank: number | null;
    /** share of gates on tiles at least the median mass */
    goodShare: number | null;
    /** share of gates on tiles of rank under the poor line */
    poorShare: number | null;
    /** the lowest gate rank */
    minRank: number | null;
    /** horizontal metres from gate 1 to the anchor the course was asked for */
    gate1ToAnchorM: number | null;
    /** lane w1-forbid: horizontal metres from gate 1 to the nearest usable tile (judge's rank at least the poor line) to the
     *  anchor: the anchor itself when its tile is usable */
    gate1ToUsableM?: number | null;
    gatesInWalls: number;
    /** legs (gate to gate, along coursePath: the beacon and chevrons the page shows) that touch a wall */
    legsInWallsPath: number;
    /** the same along straight lines gate to gate (the diagnosis' count, kept as a second column) */
    legsInWallsStraight: number;
    seconds: number;
    /** the anchor's own splat rank and whether the judge calls its tile usable (rank at least the poor line) */
    anchorRank: number;
    gate1: readonly number[] | null;
    /** lane n-route2: 'route' (generation 3 laid the level's route) or 'walk' (its fallback); null: not measured (the old
     *  generator, Add here, no course) */
    laidBy?: 'route' | 'walk' | null;
    /** lane n-route2: the level's rules (route-measure.ts levelChecks); absent: not judged */
    levelChecks?: readonly { rule: string; value: number; limit: string; ok: boolean }[] | null;
    /** lane fix-gen3: the plan's refusal reason (planCourse's `reason`); null when it laid a course or gave none */
    reason?: string | null;
    /** lane fix-gen3: the place the course was asked at (the job's anchor), for an expectation that names its place */
    at?: readonly number[] | null;
    /** lane fix-gen4: the dialog's Here of generation 4 or later (spread compact, a new course: plan.ts hereBoundOf). Its
     *  gate 1 is judged from the place ASKED (gate1ToAnchorM) at every anchor, the poor one too, never from the nearest
     *  usable tile (gate1ToUsableM: lane w1-forbid's rule, kept for every other choice). The lead, 2026-12-04 */
    here?: boolean;
    /** Add here: the gates the ask added to the kept course (gen-quality-against.ts) */
    added?: number | null;
}

/** lane fix-gen3: a refusal that is RIGHT for one place, proved and named (set.json `expect`). It never softens a
 *  threshold: the refusal is not a break only for that scan, anchor kind and place (within 0.5 m) and only with that
 *  reason; any other refusal there, and a course laid there, are judged as always. `proof` names where the measure is. */
export interface Expectation {
    scan: string;
    anchor: AnchorKind;
    at: readonly number[];
    refusal: string;
    why: string;
    proof: string;
}

/** the expectation that makes this refused course right, or null */
export function expectedRefusal(c: CourseNumbers, expects: readonly Expectation[]): Expectation | null {
    if (c.status !== 'refused' || !c.reason || !c.at) return null;
    return expects.find((e) => e.scan === c.scan && e.anchor === c.anchor && e.refusal === c.reason && e.at.length === c.at!.length && e.at.every((v, i) => Math.abs(v - c.at![i]!) <= 0.5)) ?? null;
}

export interface Threshold { value: number; why: string }
export interface Thresholds {
    poorRank: Threshold;
    gate1ToAnchorMaxM: Threshold;
    gate1ToUsableMaxM: Threshold;
    gatesInWallsMax: Threshold;
    legsInWallsPathMax: Threshold;
    refusalsMax: Threshold;
    hangsMax: Threshold;
    crashesMax: Threshold;
    secondsMax: Threshold;
    poorShareMax: Threshold;
    /** 1: at the poor anchor every gate stands on a better tile than the anchor's own */
    poorAnchorGatesBetter: Threshold;
    /** lane n-route2: 1: a course obeys its level's numbers (LEVEL_TABLE); `rules` gives each rule's why */
    levelRules?: Threshold & { rules: Record<string, string> };
    /** lane fix-gen3 S4: the largest share of Here courses (a scan and level) with gate 1 farther than 10 m from the pilot */
    hereFarShareMax?: Threshold;
}

export interface Break {
    scan: string;
    version: string;
    level: string;
    spread: string;
    seed: number;
    anchor: AnchorKind;
    number: string;
    value: number | string;
    limit: number | string;
}

const r2 = (n: number): number => Math.round(n * 100) / 100;

/** lane fix-gen4: the place a plan is asked at, as the page asks it (request.anchor in whole metres: the course address
 *  carries them, g4.<seed>.bc.84.14.-72). gen-quality asks every plan here and measures gate 1 from here: the plan's Here
 *  bound holds from this place, and a place of the set off whole metres (70b50d42 poor) read 10.4 m for a bound of 10 */
export function askedPlace(at: readonly number[]): [number, number, number] {
    return [Math.round(at[0]!) + 0, Math.round(at[1]!) + 0, Math.round(at[2]!) + 0];
}

/** the anchor's tile is usable when it is not poor by the judge's splat rank */
export function anchorUsable(anchorRank: number, t: Thresholds): boolean {
    return anchorRank >= t.poorRank.value;
}

/** every threshold a course breaks (empty: the course passes) */
export function judgeCourse(c: CourseNumbers, t: Thresholds, expects: readonly Expectation[] = []): Break[] {
    const out: Break[] = [];
    const brk = (number: string, value: number | string, limit: number | string): void => {
        out.push({ scan: c.scan, version: c.version, level: c.level, spread: c.spread, seed: c.seed, anchor: c.anchor, number, value, limit });
    };
    if (c.status === 'hang') brk('hang', 1, t.hangsMax.value);
    if (c.status === 'refused' && !expectedRefusal(c, expects)) brk('refusal', 1, t.refusalsMax.value);
    if (c.status === 'crash') brk('crash', 1, t.crashesMax.value);
    if (c.seconds > t.secondsMax.value) brk('seconds', c.seconds, t.secondsMax.value);
    if (c.status !== 'ok') return out;
    if (c.gatesInWalls > t.gatesInWallsMax.value) brk('gatesInWalls', c.gatesInWalls, t.gatesInWallsMax.value);
    if (c.legsInWallsPath > t.legsInWallsPathMax.value) brk('legsInWallsPath', c.legsInWallsPath, t.legsInWallsPathMax.value);
    // lane fix-gen4: a Here course is judged from the place asked at every anchor (the map only forbids, it never pulls
    // the course away); every other choice keeps w1-forbid's rule (a poor anchor: from the nearest usable tile)
    const fromAsked = c.here === true || anchorUsable(c.anchorRank, t);
    if (fromAsked && c.gate1ToAnchorM !== null && c.gate1ToAnchorM > t.gate1ToAnchorMaxM.value)
        brk('gate1ToAnchorM', c.gate1ToAnchorM, t.gate1ToAnchorMaxM.value);
    if (!fromAsked && c.gate1ToUsableM != null && c.gate1ToUsableM > t.gate1ToUsableMaxM.value)
        brk('gate1ToUsableM', c.gate1ToUsableM, t.gate1ToUsableMaxM.value);
    // lane w1-forbid: no gate on a poor tile from ANY anchor (the poor anchor too: the map forbids, the course leaves the fringe)
    if (c.poorShare !== null && c.poorShare > t.poorShareMax.value) brk('poorShare', c.poorShare, t.poorShareMax.value);
    if (c.anchor === 'poor' && t.poorAnchorGatesBetter.value && c.minRank !== null && c.minRank <= c.anchorRank)
        brk('minRankAtPoorAnchor', c.minRank, `> ${c.anchorRank}`);
    // lane n-route2: the level's numbers (brief items 3 and 4: the level's course, turns one can fly)
    if (t.levelRules?.value) for (const k of c.levelChecks ?? []) if (!k.ok) brk(`level.${k.rule}`, k.value, k.limit);
    return out;
}

/** a scan's numbers over its courses of one version (the ledger's numbers) */
export interface ScanNumbers {
    courses: number;
    meanRank: number | null;
    goodShare: number | null;
    poorShare: number | null;
    /** median gate 1 to anchor, per anchor kind present */
    medGate1ToSpawnM: number | null;
    medGate1ToGoodM: number | null;
    medGate1ToPoorM: number | null;
    /** lane w1-forbid: median gate 1 to the nearest usable tile at the poor anchor; the add case's new gate 1 to its anchor */
    medGate1ToUsableAtPoorM?: number | null;
    medGate1ToAddM?: number | null;
    gatesInWalls: number;
    legsInWallsPath: number;
    legsInWallsStraight: number;
    maxSeconds: number;
    refusals: number;
    hangs: number;
    crashes: number;
    /** the widest spread of gate 1 over the spawn courses (m): small means every seed and level starts at one place */
    spawnStartSpreadM: number | null;
    /** lane n-route2: the share of measured courses laid by the level route (not the walk) */
    routeShare?: number | null;
    breaks: number;
}

/** for each ledger number: 1 higher is better, -1 lower is better, 0 informative only */
export const NUMBER_SENSE: Record<keyof ScanNumbers, 1 | -1 | 0> = {
    courses: 0, meanRank: 1, goodShare: 1, poorShare: -1, medGate1ToSpawnM: -1, medGate1ToGoodM: -1, medGate1ToPoorM: 0,
    medGate1ToUsableAtPoorM: -1, medGate1ToAddM: -1,
    gatesInWalls: -1, legsInWallsPath: -1, legsInWallsStraight: -1, maxSeconds: -1, refusals: -1, hangs: -1, crashes: -1, spawnStartSpreadM: 0, routeShare: 1, breaks: -1
};

const median = (a: number[]): number | null => (a.length ? r2([...a].sort((p, q) => p - q)[Math.floor(a.length / 2)]!) : null);

export function scanNumbers(cs: readonly CourseNumbers[], breaks: number): ScanNumbers {
    let gates = 0, rankSum = 0, good = 0, poor = 0;
    for (const c of cs) {
        if (c.status !== 'ok' || !c.gates) continue;
        gates += c.gates;
        rankSum += (c.meanRank ?? 0) * c.gates;
        good += (c.goodShare ?? 0) * c.gates;
        poor += (c.poorShare ?? 0) * c.gates;
    }
    const g1 = (k: AnchorKind): number | null => median(cs.filter((c) => c.anchor === k && c.gate1ToAnchorM !== null).map((c) => c.gate1ToAnchorM!));
    const starts = cs.filter((c) => c.anchor === 'spawn' && c.gate1).map((c) => c.gate1!);
    const laid = cs.filter((c) => c.laidBy);
    let spread: number | null = starts.length ? 0 : null;
    for (const a of starts) for (const b of starts) spread = Math.max(spread!, Math.hypot(a[0]! - b[0]!, a[2]! - b[2]!));
    return {
        courses: cs.length,
        meanRank: gates ? r2(rankSum / gates) : null,
        goodShare: gates ? r2(good / gates) : null,
        poorShare: gates ? r2(poor / gates) : null,
        medGate1ToSpawnM: g1('spawn'), medGate1ToGoodM: g1('good'), medGate1ToPoorM: g1('poor'),
        medGate1ToUsableAtPoorM: median(cs.filter((c) => c.anchor === 'poor' && c.gate1ToUsableM != null).map((c) => c.gate1ToUsableM!)),
        medGate1ToAddM: g1('add'),
        gatesInWalls: cs.reduce((s, c) => s + c.gatesInWalls, 0),
        legsInWallsPath: cs.reduce((s, c) => s + c.legsInWallsPath, 0),
        legsInWallsStraight: cs.reduce((s, c) => s + c.legsInWallsStraight, 0),
        maxSeconds: r2(Math.max(0, ...cs.map((c) => c.seconds))),
        refusals: cs.filter((c) => c.status === 'refused').length,
        hangs: cs.filter((c) => c.status === 'hang').length,
        crashes: cs.filter((c) => c.status === 'crash').length,
        spawnStartSpreadM: spread === null ? null : r2(spread),
        routeShare: laid.length ? r2(laid.filter((c) => c.laidBy === 'route').length / laid.length) : null,
        breaks
    };
}

// ------------------------------------------------------------------------------------------------------------ ledger

export interface RunLine {
    kind: 'run';
    date: string;
    commit: string;
    set: string;
    scan: string;
    version: string;
    numbers: ScanNumbers;
    verdict: 'pass' | 'fail';
}
export interface FindingLine { kind: 'finding'; date: string; commit: string; scan: string; text: string }
export type LedgerLine = RunLine | FindingLine;

/** one ledger line, ASCII only (anything else becomes '?'), no newline inside */
export function ledgerText(l: LedgerLine): string {
    return JSON.stringify(l).replace(/[^\x20-\x7e]/g, '?');
}

/** a finding from `--note "<scan> <text>"` */
export function findingOf(note: string, date: string, commit: string): FindingLine {
    const m = /^\s*(\S+)\s+([\s\S]+?)\s*$/.exec(note);
    if (!m) throw new Error('--note needs "<scan> <text>"');
    return { kind: 'finding', date, commit, scan: m[1]!, text: m[2]!.replace(/\s+/g, ' ') };
}

export function parseLedger(text: string): LedgerLine[] {
    const out: LedgerLine[] = [];
    for (const l of text.split('\n')) {
        if (!l.trim()) continue;
        try { out.push(JSON.parse(l) as LedgerLine); } catch { /* a broken line (a bad union merge) is skipped, never fatal */ }
    }
    return out;
}

/** the last run line of the same scan, set and version name */
export function lastRun(ledger: readonly LedgerLine[], scan: string, set: string, version: string): RunLine | null {
    for (let i = ledger.length - 1; i >= 0; i--) {
        const l = ledger[i]!;
        if (l.kind === 'run' && l.scan === scan && l.set === set && l.version === version) return l;
    }
    return null;
}

export type Change = 'better' | 'same' | 'worse' | 'new';
/** number by number: better, same or worse than the last line (informative numbers and missing ones are left out) */
export function compareRun(now: ScanNumbers, last: RunLine | null): Partial<Record<keyof ScanNumbers, Change>> {
    const out: Partial<Record<keyof ScanNumbers, Change>> = {};
    for (const k of Object.keys(NUMBER_SENSE) as (keyof ScanNumbers)[]) {
        const s = NUMBER_SENSE[k];
        if (!s) continue;
        const a = now[k];
        if (a === null || a === undefined) continue;
        const b = last?.numbers[k];
        if (b === null || b === undefined) { out[k] = 'new'; continue; }
        const d = (a - b) * s;
        out[k] = Math.abs(a - b) < 1e-9 ? 'same' : d > 0 ? 'better' : 'worse';
    }
    return out;
}

// --------------------------------------------------------------------------------------------------- rotating scan

/** ISO 8601 week of a UTC date: the year that owns the week and its number 1-53 */
export function isoWeek(d: Date): { year: number; week: number } {
    const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
    const day = t.getUTCDay() || 7;
    t.setUTCDate(t.getUTCDate() + 4 - day); // the Thursday of this week decides the year
    const y0 = Date.UTC(t.getUTCFullYear(), 0, 1);
    return { year: t.getUTCFullYear(), week: Math.ceil(((t.getTime() - y0) / 86_400_000 + 1) / 7) };
}

/** the full set's extra scan: the catalogue pool without the fixed scans, sorted, indexed by the ISO week */
export function rotatingScan(pool: readonly string[], fixed: readonly string[], d: Date): string | null {
    const ids = [...new Set(pool)].filter((id) => !fixed.includes(id)).sort();
    if (!ids.length) return null;
    const { year, week } = isoWeek(d);
    return ids[(year * 53 + week) % ids.length]!;
}

/** the folder of the cache (splat maps, ref copies) and the default out folder: `--temp <dir>` (each lane its own temp
 *  folder, so a run never writes into another lane's), else the folder the system was built in */
export const DEFAULT_TEMP = 'U:/Temp/gsfpv-train4/w1-gentest';
export function tempDirOf(argv: readonly string[]): string {
    const i = argv.indexOf('--temp');
    return i >= 0 && argv[i + 1] ? argv[i + 1]!.replace(/\\/g, '/').replace(/\/$/, '') : DEFAULT_TEMP;
}

/** the versions whose breaks decide the exit code: 'head' when it is among them (another version is a comparison), else
 *  every version asked for (a negative control or an old commit run alone must be able to fail the command) */
export function decidingVersions(names: readonly string[]): string[] {
    return names.includes('head') ? ['head'] : [...names];
}

// ------------------------------------------------------------------------------------------------------ anchor kinds

/** a scanned tile of the judge's splat map: centre (flown x, z), rank */
export interface RankedTile { x: number; z: number; rank: number }
export interface AnchorPick { kind: AnchorKind; x: number; z: number; rank: number; distM: number }

export const GOOD_NEAR_M = 30, GOOD_FAR_M = 60, POOR_MIN_M = 15;

/**
 * The two flown anchors from the judge's ranked tiles (never from the generator):
 * good: a tile of rank at least `goodRank` 30-60 m from the spawn, the richest there (ties: nearest to 45 m); when no
 * good tile is that far (a room) the farthest good tile.
 * poor: a tile of rank under `poorRank` at least min(15 m, half the farthest scanned tile) out: the nearest such.
 */
export function pickAnchors(tiles: readonly RankedTile[], spawn: readonly number[], poorRank: number, goodRank = 0.5): { good: AnchorPick | null; poor: AnchorPick | null } {
    const withD = tiles.map((t) => ({ ...t, d: Math.hypot(t.x - spawn[0]!, t.z - spawn[2]!) }));
    const goodAll = withD.filter((t) => t.rank >= goodRank);
    const band = goodAll.filter((t) => t.d >= GOOD_NEAR_M && t.d <= GOOD_FAR_M);
    let g = null as (typeof withD)[number] | null;
    if (band.length) g = band.reduce((a, b) => (b.rank > a.rank || (b.rank === a.rank && Math.abs(b.d - 45) < Math.abs(a.d - 45)) ? b : a));
    else if (goodAll.length) g = goodAll.reduce((a, b) => (b.d > a.d ? b : a));
    const far = Math.max(0, ...withD.map((t) => t.d));
    const minD = Math.min(POOR_MIN_M, far / 2);
    const poorAll = withD.filter((t) => t.rank < poorRank && t.d >= minD);
    const p = poorAll.length ? poorAll.reduce((a, b) => (b.d < a.d ? b : a)) : null;
    const pick = (t: (typeof withD)[number] | null, kind: AnchorKind): AnchorPick | null => (t ? { kind, x: t.x, z: t.z, rank: r2(t.rank), distM: r2(t.d) } : null);
    return { good: pick(g, 'good'), poor: pick(p, 'poor') };
}
