// Lane w1-forbid (train 5, design w1-diag R3): the splat mass map, where the scan holds splats and where it does not.
//
// Per column of a horizontal grid over the scan's footprint: the sum of the splats' linear opacity whose centre falls in it,
// at every height, summed again over the 3 x 3 cells around. The generator reads it only to FORBID (plan.ts zoneAt): a tile
// under a share of the scan's median mass takes no gate. The voxel roughness (scan.ts quality) is no measure of capture:
// floaters and broken roofs are rough, and on eb5f51dc it ranked the worst captured place best (w1-diag Cause).
//
// The same splats give the same map in every browser and in Node: every step is + - x / and Math.floor/round on the splats in
// their stored order; each splat's opacity is quantized to OPACITY_STEPS integer steps before it is summed (the sums are
// whole numbers, exact in a double), and the logistic of a logit opacity uses expDet below, not Math.exp (whose last bit is
// the engine's own). Pure: no DOM, no clock, no Math.random. This is the generator's own count: gen-quality's judge
// (tools/bench/src/splat-rank.ts) counts the same thing on its own and neither imports the other.

/** the version of the map's rule; a course link laid with the map names it (request.ts '.m<version>') */
export const DENSITY_VERSION = 1;
/** cells over the longer side of the footprint (the judge uses 100 over the walls' footprint) */
export const DENSITY_CELLS = 128;
/** splat centres read for the footprint's bounds (every n-th, in stored order) */
export const DENSITY_SAMPLE = 65536;
/** share of the sampled centres left outside the bounds on each side: a few floaters km out do not stretch the grid */
export const DENSITY_TRIM = 0.005;
/** the bounds grow by this share of their span on each side (the trimmed fringe stays on the map, thin) */
export const DENSITY_PAD = 0.05;
/** one splat's linear opacity in whole steps of 1 / OPACITY_STEPS (the byte of a SOG file) */
export const OPACITY_STEPS = 255;
/** the data table's x to the walls' frame: SuperSplat's data is (-x, -y, z) in the scene; gen-quality's frame check measured
 *  it on every scan of its set (2026-11-26: on the walls 0.96 to 1.0 of the opaque splats, 0 to 0.11 the other way) */
export const DATA_X_SIGN = -1;

/** the most splats the map reads: the finest LOD level of a streamed scan at or under it (the levels halve: eb5f51dc level 3 of
 *  1.47 M, 2f1ddf5f level 7 of 2.02 M); a page reads it in a few seconds and about 150 MB */
export const DENSITY_MAX_SPLATS = 2_500_000;

/**
 * The fixed part of a scan the map is read from, the same in every browser and in Node (never 'what has streamed so far'):
 * for a streamed scan (lod-meta.json) the finest level whose count (`counts`, finest first) is at most DENSITY_MAX_SPLATS,
 * else the coarsest; a meta without counts (887f27aa) its coarsest level (lodLevels - 1). A single file (meta.json): null,
 * the whole file.
 */
export function densityLevel(meta: { readonly counts?: readonly number[]; readonly lodLevels?: number } | null): number | null {
    if (!meta || !(Number(meta.lodLevels) > 0) && !meta.counts?.length) return null;
    const counts = meta.counts ?? [];
    const levels = Math.min(counts.length || Infinity, Number(meta.lodLevels) || Infinity);
    const fit = counts.findIndex((n) => n <= DENSITY_MAX_SPLATS);
    return fit >= 0 && fit < levels ? fit : levels - 1;
}

/** the splat columns the map reads, in the data table's frame and order (splat-transform: x, z, opacity) */
export interface SplatColumns {
    readonly x: ArrayLike<number>;
    readonly z: ArrayLike<number>;
    /** logit (as PLY and splat-transform store it) or linear 0..1: read from the column itself */
    readonly opacity: ArrayLike<number>;
}

/** the mass map in the walls' frame (the scene's own units, before the flight's transform) */
export interface SplatDensity {
    readonly version: number;
    /** the corner of cell (0, 0), walls' frame x and z */
    readonly x0: number;
    readonly z0: number;
    /** the side of a cell, scene units */
    readonly cell: number;
    readonly nx: number;
    readonly nz: number;
    /** per cell (row z, then x) the 3 x 3 sum of the quantized opacity, in steps of 1 / OPACITY_STEPS: whole numbers */
    readonly mass: Float64Array;
    /** the median mass of the cells that hold a splat of their own */
    readonly median: number;
    readonly splats: number;
}

const LN2 = 0.6931471805599453;

/** e^x by + - x / only (range reduction by ln 2, 14 Taylor terms, the power of two by doubling): bit-equal everywhere */
export function expDet(x: number): number {
    const n = Math.round(x / LN2);
    const r = x - n * LN2;
    let term = 1, sum = 1;
    for (let k = 1; k <= 14; k++) {
        term = (term * r) / k;
        sum += term;
    }
    if (n > 0) for (let i = 0; i < n; i++) sum *= 2;
    else for (let i = 0; i < -n; i++) sum *= 0.5;
    return sum;
}

/** a logit beyond this is fully opaque or clear at OPACITY_STEPS (the logistic of 20 is 1 - 2e-9) */
const LOGIT_MAX = 20;

/** one splat's opacity in whole steps (0..OPACITY_STEPS) */
export function opacitySteps(o: number, logit: boolean): number {
    if (!(o === o)) return 0;
    const lin = logit ? 1 / (1 + expDet(-Math.max(-LOGIT_MAX, Math.min(LOGIT_MAX, o)))) : Math.max(0, Math.min(1, o));
    return Math.round(lin * OPACITY_STEPS);
}

function trimmed(v: ArrayLike<number>, sign: number, stride: number): [number, number] {
    const m = Math.ceil(v.length / stride);
    const s = new Float64Array(m);
    for (let i = 0, j = 0; i < v.length; i += stride, j++) s[j] = sign * v[i]!;
    s.sort();
    const lo = s[Math.floor(DENSITY_TRIM * (m - 1))]!, hi = s[Math.ceil((1 - DENSITY_TRIM) * (m - 1))]!;
    const pad = DENSITY_PAD * Math.max(hi - lo, 1e-6);
    return [lo - pad, hi + pad];
}

/** the map of a scan's splats; `onProgress(share)` is called about every million splats (a worker posts it on) */
export function splatDensity(cols: SplatColumns, onProgress?: (share: number) => void): SplatDensity {
    const n = Math.min(cols.x.length, cols.z.length, cols.opacity.length);
    if (n === 0) return { version: DENSITY_VERSION, x0: 0, z0: 0, cell: 1, nx: 1, nz: 1, mass: new Float64Array(1), median: 0, splats: 0 };
    let logit = false;
    for (let i = 0; i < n && !logit; i++) {
        const o = cols.opacity[i]!;
        if (o < 0 || o > 1) logit = true;
    }
    const stride = Math.max(1, Math.floor(n / DENSITY_SAMPLE));
    const [xa, xb] = trimmed(cols.x, DATA_X_SIGN, stride);
    const [za, zb] = trimmed(cols.z, 1, stride);
    const cell = Math.max(xb - xa, zb - za) / DENSITY_CELLS;
    const nx = Math.max(1, Math.ceil((xb - xa) / cell)), nz = Math.max(1, Math.ceil((zb - za) / cell));
    const raw = new Float64Array(nx * nz);
    const own = new Uint8Array(nx * nz);
    const step = 1 << 20;
    for (let i = 0; i < n; i++) {
        if (onProgress && i % step === 0) onProgress(i / n);
        const tx = Math.floor((DATA_X_SIGN * cols.x[i]! - xa) / cell), tz = Math.floor((cols.z[i]! - za) / cell);
        if (tx < 0 || tz < 0 || tx >= nx || tz >= nz) continue;
        raw[tz * nx + tx] += opacitySteps(cols.opacity[i]!, logit);
        own[tz * nx + tx] = 1;
    }
    const mass = new Float64Array(nx * nz);
    for (let tz = 0; tz < nz; tz++)
        for (let tx = 0; tx < nx; tx++) {
            let m = 0;
            for (let dz = -1; dz <= 1; dz++)
                for (let dx = -1; dx <= 1; dx++) {
                    const u = tx + dx, v = tz + dz;
                    if (u >= 0 && v >= 0 && u < nx && v < nz) m += raw[v * nx + u]!;
                }
            mass[tz * nx + tx] = m;
        }
    const filled: number[] = [];
    for (let t = 0; t < nx * nz; t++) if (own[t]) filled.push(mass[t]!);
    filled.sort((p, q) => p - q);
    onProgress?.(1);
    return { version: DENSITY_VERSION, x0: xa, z0: za, cell, nx, nz, mass, median: filled[Math.floor(filled.length / 2)] ?? 0, splats: n };
}

/** the mass at a point of the walls' frame (x, z); 0 off the map */
export function massAt(d: SplatDensity, x: number, z: number): number {
    const tx = Math.floor((x - d.x0) / d.cell), tz = Math.floor((z - d.z0) / d.cell);
    return tx < 0 || tz < 0 || tx >= d.nx || tz >= d.nz ? 0 : d.mass[tz * d.nx + tx]!;
}

/** FNV-1a 32 of the map (its grid and every cell): two browsers that read the same splats print the same hash */
export function densityHash(d: SplatDensity): string {
    let h = 0x811c9dc5;
    const add = (s: string): void => {
        for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0;
    };
    add(`${d.version}|${d.x0}|${d.z0}|${d.cell}|${d.nx}|${d.nz}|${d.median}|`);
    for (let t = 0; t < d.mass.length; t++) add(`${d.mass[t]},`);
    return `${d.version}:${h.toString(16).padStart(8, '0')}`;
}

/** the map as plain JSON (a cache file, a test fixture) and back */
export function densityToJson(d: SplatDensity): object {
    return { ...d, mass: Array.from(d.mass) };
}
export function densityFromJson(j: { version: number; x0: number; z0: number; cell: number; nx: number; nz: number; mass: readonly number[]; median: number; splats: number }): SplatDensity {
    return { ...j, mass: Float64Array.from(j.mass) };
}
