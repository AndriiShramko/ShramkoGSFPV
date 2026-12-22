// The two maps of a scan that n-route2-accept.mjs and w1-forbid-accept.mjs read (deploy/live-checks.sh, FORBID_CACHE), made
// without gen-quality's whole run: the generator's own mass map (forbid-v2-<id>.json, forbid-map.ts) and the judge's
// (density-<id>.json, splat-rank.ts), over the scan's walls as the CDN or, failing that, the live site serves them. GET only,
// Node only; a map that is there already is kept.
//   cd tools/bench && npx tsx scripts/forbid-cache.ts <cache folder> <scan id> [scan id ...]
import { mkdirSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { openVoxelCollision } from '@gsfpv/collision';
import type { VoxelMetadata } from '@gsfpv/collision';
import { forbidMap, forbidMapFile } from '../src/forbid-map';
import { densityMap } from '../src/splat-rank';

const SITE = 'https://gsfpv.flyreelstudio.eu';
const CDN = 'https://d28zzqy0iyovbz.cloudfront.net';
const [cache, ...ids] = process.argv.slice(2);
if (!cache || !ids.length) { console.error('usage: forbid-cache.ts <cache folder> <scan id> [scan id ...]'); process.exit(2); }
mkdirSync(cache, { recursive: true });

async function bytes(url: string): Promise<Uint8Array | null> {
    const r = await fetch(url, { headers: { Origin: SITE } });
    // the site answers a page of its own for a file it has not
    if (!r.ok || /text\/html/.test(r.headers.get('content-type') ?? '')) { await r.body?.cancel(); return null; }
    const b = new Uint8Array(await r.arrayBuffer());
    return b[0] === 0x1f && b[1] === 0x8b ? gunzipSync(b) : b;
}

for (const id of ids) {
    let done = false;
    for (const root of [`${CDN}/${id}/v1`, `${SITE}/walls/${id}/v1`, `${SITE}/walls/${id}/v2`]) {
        const json = await bytes(`${root}/scene.voxel.json`);
        const bin = json && (await bytes(`${root}/scene.voxel.bin`));
        if (!json || !bin) continue;
        const meta = JSON.parse(new TextDecoder().decode(json)) as VoxelMetadata;
        const walls = openVoxelCollision(meta, bin);
        const judge = await densityMap(id, { walls, meta, flip: walls.flipXY }, cache);
        const own = await forbidMap(id, cache, walls);
        console.log(`${id}: walls of ${root}, judge's map ${judge.splats} splats, generator's ${own.density.splats} (${own.hash}) in ${forbidMapFile(id, cache)}`);
        done = true;
        break;
    }
    if (!done) { console.error(`${id}: no walls on the CDN or the live site`); process.exit(1); }
}
