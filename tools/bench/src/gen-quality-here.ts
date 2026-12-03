// lane fix-gen3: the Here sweep of gen-quality (`--sweep here`). Many seeds of the dialog's choice Here (spread
// 'compact') at fixed pilot places, judged by numbers only (no picture): how far gate 1 stands from the pilot, how often
// the plan refuses or lays an open course, and whether the start pose looks at another gate's frame.
// Pure functions over the child's rows; gen-quality.ts runs the plans.

/** a course is far when gate 1 stands farther than this (flat m) from the place the generator grew it from (the
 *  product's rule, docs/course-levels.md 'Where a course grows from': gate 1 within ANCHOR_GATE_M 10 m of the pilot) */
export const HERE_FAR_M = 10;
/** the DOUBT of lane n-route2's review: another gate's frame right before the camera at the start. A gate counts when
 *  its centre is within CONE_NEAR_M of the start position and the angle from the start heading to its centre is at most
 *  CONE_HALF_DEG plus the frame's own angular half size, atan(frame radius / distance) */
export const CONE_NEAR_M = 6;
export const CONE_HALF_DEG = 45;

export type V3 = [number, number, number];

/** one plan of the sweep, as the child writes it */
export interface HereRow {
    readonly key: string;
    readonly ok: boolean;
    readonly note?: string;
    readonly seconds: number;
    readonly gates: V3[];
    /** the frame's radius of every gate, m (0.6 when the shape has no size) */
    readonly radii?: number[];
    readonly start?: { pos: V3; yawDeg: number } | null;
    /** the anchor the generator grew the course from (anchorOf at the map's first step: a poor tile's anchor moves) */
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
    const f = yawDir(start.yawDeg);
    const out: number[] = [];
    const g1 = gates[0];
    const L1 = g1 ? Math.hypot(g1[0] - start.pos[0], g1[1] - start.pos[1], g1[2] - start.pos[2]) : Infinity;
    for (let i = 1; i < gates.length; i++) {
        const g = gates[i]!;
        const d: V3 = [g[0] - start.pos[0], g[1] - start.pos[1], g[2] - start.pos[2]];
        const L = Math.hypot(d[0], d[1], d[2]);
        if (L > CONE_NEAR_M || (before && L >= L1)) continue;
        if (L < 1e-6) { out.push(i); continue; }
        const cos = (d[0] * f[0] + d[1] * f[1] + d[2] * f[2]) / L;
        const ang = (Math.acos(Math.max(-1, Math.min(1, cos))) * 180) / Math.PI;
        const half = (Math.atan((radii[i] ?? 0.6) / L) * 180) / Math.PI;
        if (ang <= CONE_HALF_DEG + half) out.push(i);
    }
    return out;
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

/** the sweep's table of one scan: one cell a level over every anchor and seed; `at` the anchor asked (gate 1 is measured
 *  from the row's ground anchor, the asked one when the row has none) */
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
            const from = r.ground ?? at[k.anchor]!;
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

/** a frame's radius from a gate's shape (the sizes the shape carries; 0.6 m, the standard ring's, when none) */
export function frameRadius(shape: unknown): number {
    const s = (shape ?? {}) as Record<string, unknown>;
    const nums: number[] = [];
    for (const k of ['diameter', 'width', 'height', 'size', 'outer']) {
        const v = s[k];
        if (typeof v === 'number') nums.push(k === 'size' || k === 'outer' ? v : v);
        else if (Array.isArray(v)) for (const x of v) if (typeof x === 'number') nums.push(x);
    }
    if (typeof s.radius === 'number') nums.push(2 * s.radius);
    return nums.length ? Math.max(...nums) / 2 : 0.6;
}
