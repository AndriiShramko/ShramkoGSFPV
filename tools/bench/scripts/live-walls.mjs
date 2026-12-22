// For a release built on a machine that has no walls of its own (.github/workflows/pages.yml): the walls and the saved courses
// the live site serves, read by GET only, laid into <dist>/walls and, when a second folder is named, into it as
// <course>.v<n>.json with catalog.json (the CACHE of the page probes).
//   node tools/bench/scripts/live-walls.mjs <dist> [cache folder] [origin]
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { gzipSync } from 'node:zlib';

const [dist, cache, origin = 'https://gsfpv.flyreelstudio.eu'] = process.argv.slice(2);
if (!dist) { console.error('usage: live-walls.mjs <dist> [cache folder] [origin]'); process.exit(2); }
const get = (path) => fetch(origin + path, { signal: AbortSignal.timeout(120_000) });
const catalogue = await get('/api/catalog').then((r) => { if (!r.ok) throw new Error(`catalogue: ${r.status}`); return r.json(); });
/** four at a time: the site is a small server */
const each = async (list, fn) => { const q = [...list]; await Promise.all([1, 2, 3, 4].map(async () => { for (let x = q.shift(); x; x = q.shift()) await fn(x); })); };
const rows = [];
await each(catalogue.scenes, async (s) => {
    const got = [];
    for (const v of [s.version ?? s.v ?? 1, 1, 2, 3].filter((x, i, a) => a.indexOf(x) === i)) {
        for (const name of ['scene.voxel.json', 'scene.voxel.bin']) {
            const r = await get(`/walls/${s.id}/v${v}/${name}`);
            if (!r.ok || /text\/html/.test(r.headers.get('content-type') ?? '')) { await r.body?.cancel(); continue; }
            const data = Buffer.from(await r.arrayBuffer()), to = join(dist, 'walls', s.id, `v${v}`, name);
            mkdirSync(dirname(to), { recursive: true });
            writeFileSync(to, data);
            writeFileSync(`${to}.gz`, gzipSync(data));
            got.push(`v${v}/${name} ${data.length}`);
        }
        if (got.length) break;
    }
    rows.push(`${s.id}: ${got.join(', ') || 'none served'}`);
    console.log(rows.at(-1));
});
if (!rows.some((r) => !r.endsWith('none served'))) { console.error('no walls at all'); process.exit(1); }
if (cache) {
    mkdirSync(cache, { recursive: true });
    writeFileSync(join(cache, 'catalog.json'), JSON.stringify(catalogue));
    let n = 0;
    await each(catalogue.scenes, async (s) => {
        const r = await get(`/api/tracks?scene=${s.id}`);
        for (const t of r.ok ? (await r.json()).tracks : []) {
            for (const v of new Set([1, t.version])) {
                const c = await get(`/api/tracks/${t.id}/v${v}`);
                if (c.ok) { writeFileSync(join(cache, `${t.id}.v${v}.json`), JSON.stringify(await c.json())); n++; }
            }
        }
    });
    console.log(`${n} versions of saved courses`);
}
