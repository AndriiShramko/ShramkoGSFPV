// The walker's data copy (explore-data.mjs layout) from the CACHE of .github/workflows/pages.yml, without a call to the live site.
//   node tools/bench/scripts/m93-fix-data.mjs <CACHE> <DATA_DIR>
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [cache, out] = process.argv.slice(2);
if (!out) { console.error('usage: m93-fix-data.mjs <CACHE> <DATA_DIR>'); process.exit(2); }
const catalog = JSON.parse(readFileSync(join(cache, 'catalog.json'), 'utf8'));
mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'catalog.json'), JSON.stringify(catalog));
const courses = new Map();
for (const f of readdirSync(cache)) {
    const m = /^(.+)\.v(\d+)\.json$/.exec(f);
    if (!m) continue;
    const text = readFileSync(join(cache, f), 'utf8'), t = JSON.parse(text), n = Number(m[2]);
    const at = join(out, 'tracks', t.scene.id, m[1]);
    mkdirSync(at, { recursive: true });
    writeFileSync(join(at, 'v' + n + '.json'), text);
    if (n >= (courses.get(m[1])?.version ?? 0)) courses.set(m[1], { scene: t.scene.id, id: m[1], version: n, gates: t.gates.length });
}
writeFileSync(join(out, 'explore-data.json'), JSON.stringify({ scenes: catalog.scenes.map((s) => s.id), courses: [...courses.values()] }));
console.log(JSON.stringify({ scenes: catalog.scenes.length, courses: courses.size }));
