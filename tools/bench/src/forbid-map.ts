// Lane w1-forbid: the generator's splat mass map in Node (packages/tracks/src/splat-density.ts), read from the same fixed part
// of the scan the page reads (densityLevel: one LOD level, or the whole single file), for gen-quality's runner. It shares
// nothing with the judge (splat-rank.ts): two independent counts are the test of both.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { DENSITY_VERSION, densityFootprint, densityFromJson, densityHash, densityLevel, densityToJson, splatDensity } from '@gsfpv/tracks';
import type { DensityWalls, SplatDensity } from '@gsfpv/tracks';
import { REPO } from './evidence';

const CDN = 'https://d28zzqy0iyovbz.cloudfront.net';
const ORIGIN = { Origin: 'https://gsfpv.flyreelstudio.eu' };

/** the scan's content file on the CDN: the newest version, a streamed scan's lod-meta before a single file's meta */
async function contentUrl(id: string): Promise<{ url: string; kind: 'lod-meta' | 'meta' } | null> {
    for (let v = 8; v >= 1; v--)
        for (const kind of ['lod-meta', 'meta'] as const) {
            const url = `${CDN}/${id}/v${v}/${kind}.json`;
            if ((await fetch(url, { method: 'HEAD', headers: ORIGIN })).ok) return { url, kind };
        }
    return null;
}

export interface ForbidMap { readonly density: SplatDensity; readonly hash: string; readonly level: number | null; readonly url: string }

/** the cache file of scan `id`'s map: { density (densityToJson), level, url } */
export function forbidMapFile(id: string, cacheDir: string): string {
    return join(cacheDir, `forbid-v${DENSITY_VERSION}-${id}.json`);
}

/** the map of scan `id` over the footprint of its walls `walls` (as the page: densityFootprint), cached in forbidMapFile (the splats are read once) */
export async function forbidMap(id: string, cacheDir: string, walls: DensityWalls): Promise<ForbidMap> {
    const file = forbidMapFile(id, cacheDir);
    if (existsSync(file)) {
        const j = JSON.parse(readFileSync(file, 'utf8')) as { density: Parameters<typeof densityFromJson>[0]; level: number | null; url: string };
        const density = densityFromJson(j.density);
        return { density, hash: densityHash(density), level: j.level, url: j.url };
    }
    const c = await contentUrl(id);
    if (!c) throw new Error(`${id}: no splat content on the CDN`);
    const st = await import(pathToFileURL(join(REPO, 'apps/fly/node_modules/@playcanvas/splat-transform/dist/index.mjs')).href);
    const base = c.url.slice(0, c.url.lastIndexOf('/') + 1);
    const sources = await st.readFile({ filename: c.url.slice(base.length), inputFormat: c.kind === 'lod-meta' ? 'lod' : 'sog', fileSystem: new st.UrlReadFileSystem(base) });
    const level = c.kind === 'lod-meta' ? densityLevel((await (await fetch(c.url, { headers: ORIGIN })).json()) as { counts?: number[]; lodLevels?: number }) : null;
    const src = level !== null ? st.selectLod(sources[0], level) : sources[0];
    const t = await st.materializeToDataTable(src, st.createChunkDataPool(), new Set(['position', 'geometric']));
    for (const s of sources) await s.close();
    const col = (n: string): Float32Array => t.getColumnByName(n).data;
    const density = splatDensity({ x: col('x'), z: col('z'), opacity: col('opacity') }, densityFootprint(walls));
    writeFileSync(file, JSON.stringify({ density: densityToJson(density), level, url: c.url }));
    return { density, hash: densityHash(density), level, url: c.url };
}
