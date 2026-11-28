// The judge of 'well scanned' for gen-quality (moved from lane w1-diag's w1-diag-measure.ts): read from the splats on the
// CDN, never from the generator. It imports nothing from @gsfpv/tracks (the generator decides where gates go; the judge
// must not share its idea of quality). Per horizontal tile of side tileM (the walls' footprint / 100, clamped to 0.2-3 m)
// the opacity mass (the sum of the linear opacity of the splats whose centre falls in the tile column, at every height)
// is summed over the 3 x 3 tiles around. `rank` = the share of scanned tiles (any splat) poorer than the point: 0 the
// poorest, 1 the richest, a uniform pick scores 0.5; `good` = at least the median.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { sphereOverlaps } from '@gsfpv/collision';
import type { VoxelCollision, VoxelMetadata } from '@gsfpv/collision';
import type { RankedTile } from './gen-quality-core';
import { REPO } from './evidence';

const CDN = 'https://d28zzqy0iyovbz.cloudfront.net';
const ORIGIN = { Origin: 'https://gsfpv.flyreelstudio.eu' };
const r2 = (n: number): number => Math.round(n * 100) / 100;

export interface Density {
    id: string; x0: number; z0: number; tileM: number; nx: number; nz: number; mass: number[]; count: number[]; median: number;
    splats: number; level: number | null; url: string; bboxP01: number[]; bboxP99: number[];
    /** opaque splats on the walls in the mapping used, and in the other (its negative control) */
    frame: { used: number; other: number };
}
export interface JudgedWalls { walls: VoxelCollision; meta: VoxelMetadata; flip: boolean }

async function contentOf(id: string): Promise<{ url: string; kind: 'lod-meta' | 'meta' } | null> {
    for (let v = 8; v >= 1; v--) for (const kind of ['lod-meta', 'meta'] as const) {
        const url = `${CDN}/${id}/v${v}/${kind}.json`;
        const r = await fetch(url, { method: 'HEAD', headers: ORIGIN });
        if (r.ok) return { url, kind };
    }
    return null;
}

/** the scan's opacity mass map, cached as density-<id>.json in `cacheDir` (the splats are read once) */
export async function densityMap(id: string, w: JudgedWalls, cacheDir: string): Promise<Density> {
    const file = join(cacheDir, `density-${id}.json`);
    if (existsSync(file)) return JSON.parse(readFileSync(file, 'utf8')) as Density;
    const c = await contentOf(id);
    if (!c) throw new Error(`${id}: no splat content on the CDN`);
    const st = await import(pathToFileURL(join(REPO, 'apps/fly/node_modules/@playcanvas/splat-transform/dist/index.mjs')).href);
    const base = c.url.slice(0, c.url.lastIndexOf('/') + 1);
    const sources = await st.readFile({ filename: c.url.slice(base.length), inputFormat: c.kind === 'lod-meta' ? 'lod' : 'sog', fileSystem: new st.UrlReadFileSystem(base) });
    let level: number | null = null, src = sources[0];
    if (c.kind === 'lod-meta') {
        const meta = await (await fetch(c.url, { headers: ORIGIN })).json() as { counts?: number[] };
        level = Math.max(0, (meta.counts ?? []).findIndex((n) => n <= 16_000_000));
        src = st.selectLod(sources[0], level);
    }
    const t = await st.materializeToDataTable(src, st.createChunkDataPool(), new Set(['position', 'geometric']));
    for (const s of sources) await s.close();
    const col = (n: string): Float32Array => t.getColumnByName(n).data;
    const xs = col('x'), ys = col('y'), zs = col('z'), op = col('opacity');
    let neg = 0;
    for (let i = 0; i < op.length; i += 97) if (op[i]! < 0) neg++;
    const logit = neg > 0; // a logit column has negatives; the linear one never
    // the frame check: opaque splats sit on the walls in the right mapping of the data table into the flown world, and far
    // less in the other one. Measured 2026-11-26: (-x, -y, z) for every scan of the diagnosis set (on walls 0.96 to 1.0
    // against 0 to 0.11), so the mapping is chosen by the check
    const onWalls = (flipIt: boolean): number => {
        let hit = 0, n = 0;
        for (let i = 0; i < xs.length && n < 2000; i += Math.max(1, Math.floor(xs.length / 4000))) {
            const o = logit ? 1 / (1 + Math.exp(-op[i]!)) : op[i]!;
            if (o < 0.5) continue;
            n++;
            const s = flipIt ? -1 : 1;
            if (sphereOverlaps(w.walls, s * xs[i]!, s * ys[i]!, zs[i]!, level ? 1 : 2 * w.meta.voxelResolution)) hit++; // a merged splat of a coarse level sits up to its size off the surface
        }
        return n ? r2(hit / n) : 0;
    };
    const minus = onWalls(true), plus = onWalls(false);
    const sx = minus >= plus ? -1 : 1;
    const frame = { used: Math.max(minus, plus), other: Math.min(minus, plus) };
    // the flown footprint of the walls: a legacy (flipped) grid answers (x, y, z) from its stored (-x, -y, z)
    const gb = w.meta.gridBounds;
    const wx = w.flip ? -1 : 1;
    const xA = [wx * gb.min[0], wx * gb.max[0]].sort((p, q) => p - q), zA = [gb.min[2], gb.max[2]];
    const tileM = Math.min(3, Math.max(0.2, Math.max(xA[1]! - xA[0]!, zA[1]! - zA[0]!) / 100));
    const nx = Math.ceil((xA[1]! - xA[0]!) / tileM), nz = Math.ceil((zA[1]! - zA[0]!) / tileM);
    const raw = new Float64Array(nx * nz), cnt = new Float64Array(nx * nz);
    const fx: number[] = [], fz: number[] = [];
    for (let i = 0; i < xs.length; i++) {
        const x = sx * xs[i]!, z = zs[i]!;
        if (i % 1000 === 0) { fx.push(x); fz.push(z); }
        const tx = Math.floor((x - xA[0]!) / tileM), tz = Math.floor((z - zA[0]!) / tileM);
        if (tx < 0 || tz < 0 || tx >= nx || tz >= nz) continue;
        const o = op[i]!;
        raw[tz * nx + tx] += logit ? 1 / (1 + Math.exp(-o)) : o;
        cnt[tz * nx + tx]++;
    }
    const mass = new Array<number>(nx * nz).fill(0), count = new Array<number>(nx * nz).fill(0);
    for (let tz = 0; tz < nz; tz++) for (let tx = 0; tx < nx; tx++) {
        let m = 0, k = 0;
        for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
            const u = tx + dx, v = tz + dz;
            if (u >= 0 && v >= 0 && u < nx && v < nz) { m += raw[v * nx + u]!; k += cnt[v * nx + u]!; }
        }
        mass[tz * nx + tx] = Math.round(m * 100) / 100;
        count[tz * nx + tx] = k;
    }
    const filled = mass.filter((_, i) => cnt[i]! > 0).sort((p, q) => p - q);
    const pct = (a: number[], q: number): number => { const s = [...a].sort((p, r) => p - r); return r2(s[Math.floor(q * (s.length - 1))]!); };
    const d: Density = { id, x0: xA[0]!, z0: zA[0]!, tileM, nx, nz, mass, count, median: filled[Math.floor(filled.length / 2)] ?? 0, splats: xs.length, level, url: c.url, bboxP01: [pct(fx, 0.01), pct(fz, 0.01)], bboxP99: [pct(fx, 0.99), pct(fz, 0.99)], frame };
    writeFileSync(file, JSON.stringify(d));
    return d;
}

/** the masses of the scanned tiles, sorted: the scale every rank is read on */
export function scannedSorted(d: Density): number[] {
    return d.mass.filter((_, i) => d.count[i]! > 0).sort((p, q) => p - q);
}

export function massAt(d: Density, p: readonly number[]): number {
    const tx = Math.floor((p[0]! - d.x0) / d.tileM), tz = Math.floor((p[2]! - d.z0) / d.tileM);
    return tx >= 0 && tz >= 0 && tx < d.nx && tz < d.nz ? d.mass[tz * d.nx + tx]! : 0;
}

/** share of scanned tiles whose mass is below this point's: 0 the poorest, 1 the richest */
export function rankAt(d: Density, sorted: readonly number[], p: readonly number[]): number {
    const m = massAt(d, p);
    let lo = 0, hi = sorted.length;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (sorted[mid]! < m) lo = mid + 1; else hi = mid; }
    return sorted.length ? lo / sorted.length : 0;
}

/** every scanned tile with its centre and rank (what pickAnchors chooses from) */
export function rankedTiles(d: Density, sorted: readonly number[]): RankedTile[] {
    const out: RankedTile[] = [];
    for (let t = 0; t < d.nx * d.nz; t++) {
        if (!(d.count[t]! > 0)) continue;
        const x = d.x0 + ((t % d.nx) + 0.5) * d.tileM, z = d.z0 + (Math.floor(t / d.nx) + 0.5) * d.tileM;
        out.push({ x, z, rank: rankAt(d, sorted, [x, 0, z]) });
    }
    return out;
}
