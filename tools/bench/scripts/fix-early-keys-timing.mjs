// Lane fix-early-keys (train 6) S1: when does the scene's course list come in, and the course on the screen? Opens the link
// course page PAR times at once (fresh profiles, render off, read-only: every request but GET/HEAD/OPTIONS is aborted) and
// polls the page hook every 200 ms. Per page: ready (status 'ready'), list (course.serverTracks no longer -1), course
// (course.track set), all from navigation; and the page's own requests to /api/ (Resource Timing: start, server wait =
// responseStart - requestStart, end), so a late list shows whether it was asked late (the page's order) or answered late
// (the API).
// env: PAR=1 (pages at once), ROUNDS=1, SCENE=d752c7bd, COURSE=d752c7bd-ca576231 ('' = no link), PAGE_LANG=en, WAIT_MS=240000.
// usage: node fix-early-keys-timing.mjs <site> <out.json>. One JSON line on stdout.
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { pickBrowser } from '../src/chrome.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const [site, outPath] = process.argv.slice(2);
if (!site || !outPath) {
    console.error('usage: fix-early-keys-timing.mjs <site> <out.json>');
    process.exit(2);
}
const env = process.env;
const PAR = Number(env.PAR || 1);
const ROUNDS = Number(env.ROUNDS || 1);
const SCENE = env.SCENE || 'd752c7bd';
const COURSE = env.COURSE ?? 'd752c7bd-ca576231';
const PAGE_LANG = env.PAGE_LANG || 'en'; // never LANG: a login shell sets that to its locale (en_US.UTF-8)
const WAIT_MS = Number(env.WAIT_MS || 240000);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const STATE = `(() => { const g = window.__gsfpv || {}; const c = g.course || {};
    return { status: g.status ?? null, serverTracks: c.serverTracks ?? null, track: c.track ? c.track.id : null }; })()`;
const API = `performance.getEntriesByType('resource').filter((e) => e.name.includes('/api/')).map((e) => ({
    url: e.name.replace(location.origin, '').slice(0, 90), start: Math.round(e.startTime),
    wait: Math.round(e.responseStart - e.requestStart), end: Math.round(e.responseEnd) }))`;

const res = { site, scene: SCENE, course: COURSE, par: PAR, date: new Date().toISOString(), pages: [], blocked: [] };
const pick = pickBrowser({ expected: chromium.executablePath() });
const browser = await chromium.launch({ ...pick.launch, headless: true });

async function one(round, i) {
    const p = { round, i };
    const ctx = await browser.newContext({ viewport: { width: 1536, height: 730 } });
    await ctx.route('**/*', (route) => {
        const r = route.request();
        if (!['GET', 'HEAD', 'OPTIONS'].includes(r.method()) || /google-analytics|googletagmanager|doubleclick/.test(r.url())) {
            res.blocked.push(`${r.method()} ${r.url().slice(0, 100)}`);
            return route.abort();
        }
        return route.continue();
    });
    const page = await ctx.newPage();
    try {
        const t0 = Date.now();
        await page.goto(`${site}/${PAGE_LANG}/fly/?scene=${SCENE}&nowarn=1&render=off${COURSE ? `&course=${COURSE}` : ''}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
        while (Date.now() - t0 < WAIT_MS) {
            const s = await page.evaluate(STATE).catch(() => ({}));
            const ms = Date.now() - t0;
            if (p.readyMs === undefined && s.status === 'ready') p.readyMs = ms;
            if (p.listMs === undefined && typeof s.serverTracks === 'number' && s.serverTracks !== -1) { p.listMs = ms; p.rows = s.serverTracks; }
            if (p.courseMs === undefined && s.track) { p.courseMs = ms; p.track = s.track; }
            if (s.status === 'error') { p.error = true; break; }
            if (p.readyMs !== undefined && p.listMs !== undefined && (p.courseMs !== undefined || !COURSE)) break;
            await sleep(200);
        }
        // the page's clock starts at navigation; the poll above at goto: both within a few ms
        p.api = await page.evaluate(API).catch(() => []);
        p.listAt = p.api.find((a) => a.url.startsWith('/api/tracks?scene=')) ?? null;
    } catch (e) {
        p.error = String(e && e.message || e).slice(0, 200);
    }
    await ctx.close();
    return p;
}

try {
    for (let r = 0; r < ROUNDS; r++) res.pages.push(...await Promise.all(Array.from({ length: PAR }, (_, i) => one(r + 1, i + 1))));
} finally {
    await browser.close();
}
res.summary = res.pages.map((p) => `r${p.round}p${p.i}: ready ${p.readyMs ?? '-'} list ${p.listMs ?? '-'} course ${p.courseMs ?? '-'} | list asked ${p.listAt?.start ?? '-'} server ${p.listAt?.wait ?? '-'} end ${p.listAt?.end ?? '-'}${p.error ? ' ERROR ' + p.error : ''}`);
mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, JSON.stringify(res, null, 1));
console.log(JSON.stringify({ site, par: PAR, blocked: res.blocked.length, summary: res.summary }));
