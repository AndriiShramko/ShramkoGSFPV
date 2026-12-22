// A release build as a whole site of its own, for the probes that take an address: serve-csp.mjs (the policy of nginx.conf) and
// apps/api/server.py on a fresh data folder that holds the live site's catalogue and saved courses (the CACHE folder
// live-walls.mjs writes). Then the command runs with SITE=http://localhost:<PORT>, DATA_DIR and CACHE in its environment, and
// this script ends with the command's exit code, its servers stopped. Nothing leaves the machine: no mail, no Telegram.
//   node tools/bench/scripts/with-site.mjs <dist> <cache> -- bash -c 'LIVE_ONLY=a,b bash deploy/live-checks.sh "$OUT"'
// env: PORT (6180; the API takes PORT + 1), TEMP_DIR (where the data folder goes, default the system's).
import { spawn } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const cut = process.argv.indexOf('--');
const [dist, cache] = process.argv.slice(2, cut);
const command = process.argv.slice(cut + 1);
if (cut < 4 || !cache || !command.length) { console.error("usage: with-site.mjs <dist> <cache> -- <command...>"); process.exit(2); }
const env = process.env;
const PORT = Number(env.PORT || 6180), API_PORT = PORT + 1;
const SITE = `http://localhost:${PORT}`, API = `http://127.0.0.1:${API_PORT}`;
if (env.TEMP_DIR) mkdirSync(env.TEMP_DIR, { recursive: true });
const DATA = mkdtempSync(join(env.TEMP_DIR || tmpdir(), 'site-data-'));

// every version of every saved course, as the store keeps them (apps/api/tracks: tracks/<scan>/<course>/v<n>.json)
let courses = 0;
for (const f of readdirSync(cache)) {
    const m = /^([0-9a-f]+)-([0-9a-f]{8})\.v(\d+)\.json$/.exec(f);
    if (!m) continue;
    const to = join(DATA, 'tracks', m[1], `${m[1]}-${m[2]}`);
    mkdirSync(to, { recursive: true });
    copyFileSync(join(cache, f), join(to, `v${m[3]}.json`));
    courses++;
}
const catalogue = join(cache, 'catalog.json');
if (existsSync(catalogue)) copyFileSync(catalogue, join(DATA, 'catalog.json'));

const kids = [
    spawn(process.execPath, [join(REPO, 'tools', 'bench', 'scripts', 'serve-csp.mjs'), resolve(dist), String(PORT)], { env: { ...env, API_PROXY: API }, stdio: 'ignore' }),
    spawn('python', [join(REPO, 'apps', 'api', 'server.py')], { env: { ...env, DATA_DIR: DATA, PORT: String(API_PORT), PUBLIC_ORIGIN: SITE, TG_BOT_TOKEN: '', TG_CHAT_ID: '', MIN_FREE_GB: '0' }, stdio: 'ignore' })
];
const end = (code) => { for (const k of kids) k.kill(); process.exit(code); };
for (const u of [`${API}/api/health`, `${SITE}/en/fly/`]) {
    for (let i = 0; !(await fetch(u).then((r) => r.ok, () => false)); i++) {
        if (i > 100) { console.error(`no answer from ${u}`); end(1); }
        await new Promise((r) => setTimeout(r, 300));
    }
}
const scenes = await fetch(`${API}/api/catalog`).then((r) => r.json()).then((c) => c.scenes?.length ?? 0, () => 0);
console.log(`the site ${SITE}: ${scenes} scans in the catalogue, ${courses} versions of saved courses, data in ${DATA}`);
if (existsSync(catalogue) && !scenes) { console.error('the API did not take the catalogue'); end(1); }
spawn(command[0], command.slice(1), { env: { ...env, SITE, DATA_DIR: DATA, CACHE: resolve(cache) }, stdio: 'inherit' }).on('exit', (code) => end(code ?? 1)).on('error', (e) => { console.error(String(e)); end(1); });
