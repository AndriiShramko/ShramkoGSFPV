// scratch probe (control branch only): how long the scan's mass map takes with a press beside it and without one, on one machine in turn
// node m92-map-time.mjs <release folder> <out.json> [rounds]
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { pickBrowser } from '../src/chrome.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const [dist, outFile, rounds = '4'] = process.argv.slice(2), base = 'http://localhost:8791/en';
const server = spawn(process.execPath, [fileURLToPath(new URL('./serve-csp.mjs', import.meta.url)), dist, '8791'], { stdio: 'ignore' });
process.on('exit', () => server.kill());
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
for (let i = 0; i < 60 && !(await fetch(`${base}/fly/`).then((r) => r.ok, () => false)); i++) await sleep(500);
const rows = [];
for (let i = 0; i < Number(rounds) * 2; i++) {
    const press = i % 2 === 0, row = { press, files: [] };
    const browser = await chromium.launch({ ...pickBrowser({ expected: chromium.executablePath() }).launch, headless: true });
    try {
        const ctx = await browser.newContext({ viewport: { width: 1536, height: 730 }, deviceScaleFactor: 1.25 });
        await ctx.route('**/*', (r) => (!['GET', 'HEAD', 'OPTIONS'].includes(r.request().method()) || /google-analytics|googletagmanager|doubleclick/.test(r.request().url()) ? r.abort() : new URL(r.request().url()).pathname === '/api/tracks' ? r.fulfill({ json: { v: 1, sort: 'top', page: 1, pages: 1, tracks: [] } }) : r.continue()));
        const p = await ctx.newPage();
        await p.goto(`${base}/fly/?scene=39e63ce9&nowarn=1&set.input.howToFly=false&set.input.play=easy&render=off&set.course.level=medium`, { waitUntil: 'load', timeout: 180000 });
        await p.waitForFunction(() => window.__gsfpv?.status === 'ready', null, { timeout: 180000, polling: 250 });
        if (await p.waitForSelector('.screen.radio [data-action=radio-keyboard]', { timeout: 4000 }).then(() => true, () => false)) await p.locator('[data-action=radio-keyboard]').click();
        await p.waitForFunction(() => !!window.__gsfpv.session?.collision, null, { timeout: 180000, polling: 250 });
        await sleep(1600);
        await p.mouse.click(768, 438);
        let t0 = 0;
        ctx.on('requestfinished', async (r) => {
            const u = new URL(r.url());
            if (!t0 || /localhost/.test(u.host)) return;
            const t = r.timing(), res = await r.response().catch(() => null), h = res ? res.headers() : {};
            row.files.push({ f: u.pathname.split('/').pop(), from: Math.round(t.startTime - t0), firstByte: Math.round(t.responseStart), end: Math.round(t.responseEnd), kb: Math.round(Number(h['content-length'] ?? 0) / 1024), cache: `${h['x-cache'] ?? h['cf-cache-status'] ?? ''} ${h.age ?? ''}`.trim() });
        });
        await sleep(600);
        t0 = Date.now();
        await p.keyboard.press('Shift+KeyG');
        await p.waitForSelector('[data-testid=gen-dialog]', { timeout: 5000 });
        if (press) await p.locator('[data-testid=gen-dialog] [data-action="gen-build"]').first().click();
        for (;;) {
            const s = await p.evaluate(() => { const c = window.__gsfpv.course || {}, d = typeof c.density === 'function' ? c.density() : c.density; return { d: d ?? null, gates: c.gates || 0, progress: c.progress ?? null, map: c.request?.forbid ?? null }; });
            const ms = Date.now() - t0;
            if (s.d?.state === 'ready' && row.readyMs === undefined) Object.assign(row, { readyMs: ms, readMs: s.d.ms, splats: s.d.splats });
            if (press && s.gates > 0 && !s.progress && row.courseMs === undefined) Object.assign(row, { courseMs: ms, gates: s.gates, map: s.map });
            if ((row.readyMs !== undefined && (!press || row.courseMs !== undefined)) || ms > 60000 || s.d?.state === 'failed') { row.state = s.d?.state ?? null; break; }
            await sleep(100);
        }
        await sleep(300);
    } catch (e) { row.error = String(e.message).slice(0, 200); }
    await browser.close().catch(() => undefined);
    rows.push(row);
    writeFileSync(outFile, JSON.stringify(rows, null, 1));
    const last = Math.max(0, ...row.files.map((f) => f.from + f.end));
    console.log(JSON.stringify({ press, readyMs: row.readyMs, readMs: row.readMs, courseMs: row.courseMs, gates: row.gates, map: row.map, files: row.files.length, kb: row.files.reduce((a, f) => a + f.kb, 0), lastFileMs: last, caches: [...new Set(row.files.map((f) => f.cache.split(' ').slice(0, 1).join()))], error: row.error }));
}
process.exit(0);
