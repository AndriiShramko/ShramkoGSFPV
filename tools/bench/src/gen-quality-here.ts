// lane fix-gen3: the Here sweep of gen-quality (`--sweep here`). Many seeds of the dialog's choice Here (spread
// 'compact') at fixed pilot places, judged by numbers only (no picture): how far gate 1 stands from the pilot, how often
// the plan refuses or lays an open course, and whether the start pose looks at another gate's frame.
// Pure functions over the child's rows; gen-quality.ts runs the plans.
import { START_CONE_HALF_DEG, START_CONE_NEAR_M, gatesInStartCone } from '@gsfpv/tracks';
import { askedPlace } from './gen-quality-core';
import type { AnchorKind, Break, Thresholds } from './gen-quality-core';

/** a course is far when gate 1 stands farther than this (flat m) from the place ASKED (lane fix-gen4; the product's rule,
 *  docs/course-levels.md 'Here is measured from the place asked': gate 1 within ANCHOR_GATE_M 10 m of the pilot) */
export const HERE_FAR_M = 10;
/** the DOUBT of lane n-route2's review: another gate's frame right before the camera at the start. A gate counts when
 *  its centre is within CONE_NEAR_M of the start position and the angle from the start heading to its centre is at most
 *  CONE_HALF_DEG plus the frame's own angular half size, atan(frame radius / distance) */
export const CONE_NEAR_M = START_CONE_NEAR_M;
export const CONE_HALF_DEG = START_CONE_HALF_DEG;

export type V3 = [number, number, number];

/** one plan of the sweep, as the child writes it */
export interface HereRow {
    readonly key: string;
    readonly ok: boolean;
    readonly note?: string;
    readonly seconds: number;
    readonly gates: V3[];
    /** the frame's radius of every gate, m (route.ts frameRadiusOf; 0 for a shape without an opening; 0.6 in rows written
     *  before lane fix-gen3 S3 run 3 when missing) */
    readonly radii?: number[];
    /** where the craft starts the course in the flight (route.ts courseStartPose, the page's own call); the plan's start in
     *  rows written before lane fix-gen3 S3 run 3 */
    readonly start?: { pos: V3; yawDeg: number } | null;
    /** the plan's own start (track.start, plan.ts startOnStraight) */
    readonly planStart?: { pos: V3; yawDeg: number } | null;
    /** the anchor the generator grew the course from (anchorOf at the map's first step: a poor tile's anchor moves); kept
     *  in the row for reading only: since lane fix-gen4 gate 1 is measured from the place asked, never from here */
    readonly ground?: V3 | null;
    readonly laps?: number;
    readonly version?: string | null;
    readonly hang?: boolean;
    readonly crash?: boolean;
}

const flat = (a: readonly number[], b: readonly number[]): number => Math.hypot(a[0]! - b[0]!, a[2]! - b[2]!);

/** the start heading as a direction: yaw 0 flies to -z (packages/tracks headingDir), yaw grows towards +x */
export function yawDir(yawDeg: number): V3 {
    const r = (yawDeg * Math.PI) / 180;
    return [Math.sin(r), 0, -Math.cos(r)];
}

/** the indices of the gates other than gate 1 whose frame stands in the camera's cone within CONE_NEAR_M of the start;
 *  `before`: only those nearer the start than gate 1 (between the camera and START: the review's 'frame right before the
 *  camera, hiding half of the START gate'). On a shrunk lap gate 2 stands 2-3 m behind gate 1 in the cone by design */
export function gatesInCone(gates: readonly V3[], radii: readonly number[], start: { pos: V3; yawDeg: number }, before = false): number[] {
    // lane fix-gen3 S3: the generator's own measure (route.ts gatesInStartCone, the start pose avoids it), one mechanism;
    // the radii are route.ts frameRadiusOf, 0 for a shape without an opening: no gate, left out as routeGates leaves it out
    const keep = gates.map((_, i) => i).filter((i) => (radii[i] ?? 0.6) > 0);
    return gatesInStartCone(keep.map((i) => ({ pos: gates[i]!, radiusM: radii[i] ?? 0.6 })), start, before).map((k) => keep[k]!);
}

export interface HereCell {
    readonly scan: string;
    readonly level: string;
    readonly anchors: string[];
    readonly courses: number;
    readonly far: number;
    readonly farShare: number;
    readonly worstM: number | null;
    readonly refused: number;
    readonly refusedShare: number;
    readonly open: number;
    readonly openShare: number;
    readonly coneHit: number;
    readonly coneShare: number;
    /** another gate in the cone nearer the start than gate 1 */
    readonly coneBlock: number;
    readonly coneBlockShare: number;
    /** up to 10 such courses */
    readonly blockCases: { anchor: string; seed: number; gates: number[] }[];
    readonly lost: number;
    /** up to 10 far courses: anchor, seed, gate 1 distance */
    readonly farCases: { anchor: string; seed: number; gate1M: number }[];
    /** the refusals' notes, counted */
    readonly reasons: Record<string, number>;
}

/** the key of a sweep job: here-<anchor>-<level>-<seed> */
export function hereKey(anchor: string, level: string, seed: number): string {
    return `here-${anchor}-${level}-${seed}`;
}
function parseKey(key: string): { anchor: string; level: string; seed: number } | null {
    const m = /^here-([a-z]+)-([a-z]+)-(\d+)$/.exec(key);
    return m ? { anchor: m[1]!, level: m[2]!, seed: Number(m[3]) } : null;
}

const r2 = (n: number): number => Math.round(n * 100) / 100;

/** the sweep's table of one scan: one cell a level over every anchor and seed; `at` the place asked, gate 1 is measured
 *  from it (lane fix-gen4; the row's ground anchor is not used) */
export function hereCells(scan: string, rows: readonly HereRow[], at: Readonly<Record<string, V3>>): HereCell[] {
    const by = new Map<string, HereRow[]>();
    for (const r of rows) {
        const k = parseKey(r.key);
        if (!k) continue;
        (by.get(k.level) ?? by.set(k.level, []).get(k.level)!).push(r);
    }
    const out: HereCell[] = [];
    for (const [level, rs] of by) {
        let far = 0, refused = 0, open = 0, cone = 0, block = 0, lost = 0;
        const blockCases: HereCell['blockCases'] = [];
        let worst: number | null = null;
        const farCases: HereCell['farCases'] = [];
        const reasons: Record<string, number> = {};
        const anchors = new Set<string>();
        for (const r of rs) {
            const k = parseKey(r.key)!;
            anchors.add(k.anchor);
            if (r.hang || r.crash) { lost++; continue; }
            if (!r.ok || r.gates.length === 0) {
                refused++;
                const why = String(r.note ?? 'refused').split(' ')[0]!;
                reasons[why] = (reasons[why] ?? 0) + 1;
                continue;
            }
            // lane fix-gen4 (the lead, 2026-12-04): from the place ASKED, never the anchor the map moved (r.ground): on
            // 2f1ddf5f good [84, 14, -72] the moved anchor hid gate 1 36.6-38.5 m from the pilot
            const from = askedPlace(at[k.anchor]!);
            const d = flat(r.gates[0]!, from);
            worst = worst === null ? d : Math.max(worst, d);
            if (d > HERE_FAR_M) {
                far++;
                if (farCases.length < 10) farCases.push({ anchor: k.anchor, seed: k.seed, gate1M: r2(d) });
            }
            if ((r.laps ?? 2) <= 1) open++;
            if (r.start && gatesInCone(r.gates, r.radii ?? [], r.start).length > 0) cone++;
            const bl = r.start ? gatesInCone(r.gates, r.radii ?? [], r.start, true) : [];
            if (bl.length) {
                block++;
                if (blockCases.length < 10) blockCases.push({ anchor: k.anchor, seed: k.seed, gates: bl.map((i) => i + 1) });
            }
        }
        const n = rs.length;
        const share = (x: number): number => (n ? Math.round((x / n) * 1000) / 1000 : 0);
        out.push({ scan, level, anchors: [...anchors], courses: n, far, farShare: share(far), worstM: worst === null ? null : r2(worst), refused, refusedShare: share(refused), open, openShare: share(open), coneHit: cone, coneShare: share(cone), coneBlock: block, coneBlockShare: share(block), blockCases, lost, farCases, reasons });
    }
    return out;
}

/** lane fix-gen3 S4: the Here sweep's breaks against thresholds.json. A cell whose share of far courses is over
 *  `hereFarShareMax` breaks 'here.far' (its worst case's anchor and seed named); a lost course (hang or crash) breaks
 *  'here.lost' against `crashesMax`. A threshold the file lacks is no break (an older thresholds file) */
export function judgeHereCells(cells: readonly (HereCell & { version: string })[], t: Pick<Thresholds, 'hereFarShareMax' | 'crashesMax'>): Break[] {
    const out: Break[] = [];
    for (const c of cells) {
        const worst = c.farCases.reduce<HereCell['farCases'][number] | null>((a, b) => (a && a.gate1M >= b.gate1M ? a : b), null);
        const base = { scan: c.scan, version: c.version, level: c.level, spread: 'compact', seed: worst ? worst.seed : 0, anchor: (worst ? worst.anchor : 'spawn') as AnchorKind };
        if (t.hereFarShareMax && c.farShare > t.hereFarShareMax.value) out.push({ ...base, number: 'here.far', value: `${c.farShare} (${c.far} of ${c.courses}, worst ${c.worstM} m)`, limit: t.hereFarShareMax.value });
        if (c.lost > t.crashesMax.value) out.push({ ...base, number: 'here.lost', value: c.lost, limit: t.crashesMax.value });
    }
    return out;
}

/** the sweep's seeds: `n` well spread 32-bit seeds (the page draws a random 32-bit seed at every press), fixed, so every run
 *  lays the same courses; `extra` (a seed met on the live site) is added */
export function hereSeeds(n: number, extra: readonly number[] = []): number[] {
    const out: number[] = [...extra];
    let x = 0x9e3779b9;
    for (let i = 0; out.length < n + extra.length; i++) {
        x = (Math.imul(x ^ (x >>> 15), 0x2c1b3c6d) + i) >>> 0;
        x = (Math.imul(x ^ (x >>> 12), 0x297a2d39) >>> 0) ^ (x >>> 15);
        x >>>= 0;
        if (!out.includes(x)) out.push(x);
    }
    return out;
}
