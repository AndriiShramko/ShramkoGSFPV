// Lane p-start S1: where every catalogue scan starts, read in Node with render off (nothing drawn, nothing sent anywhere
// but GET requests to the public CDN). For each scan of the list the live check scans-open uses (deploy/live-checks.sh:
// hot-sog3-scans ids + packages/scenes/test/fixtures/superspl-kinds.json): its walls (shipped on the CDN, else published
// in the release folder), the start the page places (packages/collision start.ts placeStart, the craft's bound radius),
// `from`, the height over the ground, inside the walls' box or not, the rank of its tile in the splat mass map
// (massAt / median: the course generator forbids a point under FORBID_SHARE x median, packages/tracks plan.ts) and the
// free air round it.
//   cd tools/bench && npx tsx scripts/p-start-table.mjs [--scenes a,b] [--out f.json] [--cache dir] [--walls dir] [--good]
// --good (S2): the start as the page places it once the map is read (goodStart); movedByMapM is how far the map moved it.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { goodStart, openVoxelCollision, placeStart } from '@gsfpv/collision';
import { FORBID_SHARE, massAt } from '@gsfpv/tracks';
import { forbidMap } from '../src/forbid-map.ts';

const arg = (n) => { const i = process.argv.indexOf(n); return i >= 0 ? process.argv[i + 1] ?? null : null; };
const CDN = 'https://d28zzqy0iyovbz.cloudfront.net';
const ORIGIN = { Origin: 'https://gsfpv.flyreelstudio.eu' };
const CACHE = arg('--cache') ?? 'U:/Temp/gsfpv-train4/p-start/cache';
const MAPS = 'U:/Temp/gsfpv-train4/w1-forbid/cache';
const RELEASE = arg('--walls') ?? 'U:/Temp/gsfpv-train3/walls/release';
/** the scans-open list (hot-sog3 ids, then the storage kinds fixture) */
export const CATALOGUE = ['f924b0f5', '593f8c06', 'a39abad1', '28ad27ed', '98f74d54', '143e76b0', '70b50d42', 'a5d25fb4', 'c67edb74', '2f1ddf5f', '5c0f892e', '5012e205'];
/** the craft's bound radius + 0.03 as the session asks (session/index.ts findSpawn); the default 5-inch preset's 0.17 */
const R = 0.2;
const GOOD = process.argv.includes('--good');
const r2 = (n) => (n === null || n === undefined ? null : Math.round(n * 100) / 100);
mkdirSync(CACHE, { recursive: true });

async function get(url, file) {
    if (file && existsSync(file)) return readFileSync(file);
    const res = await fetch(url, { headers: ORIGIN });
    if (!res.ok) return null;
    const b = Buffer.from(await res.arrayBuffer());
    if (file) writeFileSync(file, b);
    return b;
}

async function newestVersion(id) {
    for (let v = 8; v >= 1; v--) if ((await fetch(`${CDN}/${id}/v${v}/settings.json`, { method: 'HEAD', headers: ORIGIN })).ok) return v;
    return null;
}

/** a walls file of the live site, or null (the site answers a page of its own for a file it has not) */
async function served(id, v, name) {
    const res = await fetch(`${ORIGIN.Origin}/walls/${id}/v${v}/${name}`);
    if (!res.ok || /text\/html/.test(res.headers.get('content-type') ?? '')) return null;
    return Buffer.from(await res.arrayBuffer());
}

async function walls(id, v) {
    let json = await get(`${CDN}/${id}/v${v}/scene.voxel.json`, join(CACHE, `${id}-v${v}.voxel.json`));
    let bin = json && (await get(`${CDN}/${id}/v${v}/scene.voxel.bin`, join(CACHE, `${id}-v${v}.voxel.bin`)));
    let from = 'shipped';
    if (!json || !bin) {
        const dir = join(RELEASE, id, `v${v}`);
        if (existsSync(join(dir, 'scene.voxel.json'))) {
            json = readFileSync(join(dir, 'scene.voxel.json'));
            bin = readFileSync(join(dir, 'scene.voxel.bin'));
        } else {
            // a machine without the release's folder (.github/workflows/pages.yml): the same files as the live site serves them
            json = await served(id, v, 'scene.voxel.json');
            bin = json && (await served(id, v, 'scene.voxel.bin'));
            if (!json || !bin) return null;
        }
        from = 'published';
    }
    if (bin[0] === 0x1f && bin[1] === 0x8b) bin = gunzipSync(bin);
    return { col: openVoxelCollision(JSON.parse(json.toString('utf8')), new Uint8Array(bin)), from };
}

/** free air: the clear radius (to 3 m), the 8 horizontal rays (to 50 m) and the one up */
function air(col, p) {
    const o = { x: 0, y: 0, z: 0 };
    let clear = 0;
    for (let r = 0.1; r <= 3.001; r += 0.1) { if (col.querySphere(p[0], p[1], p[2], r, o)) break; clear = r; }
    const rays = [];
    for (let k = 0; k < 8; k++) {
        const a = (k * Math.PI) / 4;
        const h = col.queryRay(p[0], p[1], p[2], Math.sin(a), 0, -Math.cos(a), 50);
        rays.push(h ? r2(Math.sqrt((h.x - p[0]) ** 2 + (h.z - p[2]) ** 2)) : 50);
    }
    const up = col.queryRay(p[0], p[1], p[2], 0, 1, 0, 200);
    return { clearM: r2(clear), minSideM: Math.min(...rays), openSides: rays.filter((d) => d >= 5).length, upM: up ? r2(up.y - p[1]) : null };
}

function inBox(col, p) {
    const res = col.voxelResolution;
    const sx = col.numVoxelsX * res, sy = col.numVoxelsY * res, sz = col.numVoxelsZ * res;
    const x0 = col.flipXY ? -(col.gridMinX + sx) : col.gridMinX;
    return p[0] >= x0 && p[0] <= x0 + sx && p[1] >= col.gridMinY && p[1] <= col.gridMinY + sy && p[2] >= col.gridMinZ && p[2] <= col.gridMinZ + sz;
}

export async function startRow(id, place = placeStart) {
    const v = await newestVersion(id);
    if (!v) return { scene: id, error: 'no settings.json on the CDN' };
    const set = JSON.parse((await get(`${CDN}/${id}/v${v}/settings.json`, join(CACHE, `${id}-v${v}.settings.json`))).toString('utf8'));
    const cam = set.cameras?.[0]?.initial ?? set.camera;
    const w = await walls(id, v);
    if (!w) return { scene: id, v, walls: 'none', from: 'camera (no walls)', cam: cam?.position?.map(r2) ?? null };
    let map = null, why = null;
    try { map = await forbidMap(id, existsSync(join(MAPS, `forbid-v2-${id}.json`)) ? MAPS : CACHE, w.col); } catch (e) { why = String(e?.message ?? e); }
    const base = place(w.col, cam.position, cam.target ?? null, R);
    // --good (S2): the start the page places with the map read (start.ts goodStart over start-map.ts poorAtOf; Node: no transform)
    const poorAt = GOOD && map && map.density.median > 0 ? (x, z) => massAt(map.density, x, z) < FORBID_SHARE * map.density.median : null;
    const st = GOOD ? goodStart(w.col, base, poorAt, R) : base;
    const p = st.pos;
    const movedByMapM = r2(Math.sqrt((p[0] - base.pos[0]) ** 2 + (p[1] - base.pos[1]) ** 2 + (p[2] - base.pos[2]) ** 2));
    const dn = w.col.queryRay(p[0], p[1], p[2], 0, -1, 0, 1000);
    const mass = map ? massAt(map.density, p[0], p[2]) : null;
    const rank = map && map.density.median > 0 ? r2(mass / map.density.median) : null;
    // --ground: the ground's height on a 2 m grid 40 m round the start (a start on a roof stands over most of it)
    let groundAround = undefined;
    if (process.argv.includes('--ground')) {
        const ys = [];
        for (let x = -40; x <= 40; x += 2) for (let z = -40; z <= 40; z += 2) { const h = w.col.queryRay(p[0] + x, p[1] + 200, p[2] + z, 0, -1, 0, 1000); if (h) ys.push(h.y); }
        ys.sort((a, b) => a - b);
        const q = (f) => r2(ys[Math.floor(f * (ys.length - 1))]);
        groundAround = { columns: ys.length, p10: q(0.1), p50: q(0.5), p90: q(0.9), startGround: dn ? r2(dn.y) : null, below: r2(ys.filter((y) => dn && y < dn.y - 2).length / ys.length) };
    }
    return {
        groundAround,
        scene: id, v, walls: w.from, res: w.col.voxelResolution, from: st.from, movedByMapM, yawDeg: st.yawDeg ?? null, cam: cam.position.map(r2), start: p.map(r2),
        movedFromCamM: r2(Math.sqrt((p[0] - cam.position[0]) ** 2 + (p[1] - cam.position[1]) ** 2 + (p[2] - cam.position[2]) ** 2)),
        overGroundM: dn ? r2(p[1] - dn.y) : null, camInBox: inBox(w.col, cam.position), startInBox: inBox(w.col, p),
        rank, poor: rank === null ? null : rank < FORBID_SHARE, map: map ? { hash: map.hash, level: map.level, cell: r2(map.density.cell) } : why, ...air(w.col, p)
    };
}

if (process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('p-start-table.mjs')) {
    const only = arg('--scenes')?.split(',') ?? CATALOGUE;
    const rows = [];
    for (const id of only) {
        let row;
        try { row = await startRow(id); } catch (e) { row = { scene: id, error: String(e?.message ?? e) }; }
        rows.push(row);
        console.log(JSON.stringify(row));
    }
    const poor = rows.filter((r) => r.poor === true).map((r) => r.scene);
    const out = arg('--out');
    if (out) writeFileSync(out, JSON.stringify({ what: 'p-start: the start of every catalogue scan (render off, Node)', R, poor, rows }, null, 1));
    console.log(JSON.stringify({ poor, of: rows.length }));
}
