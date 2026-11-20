// Lane n-path S2 (train 4; brief Decision 4: the light path's frame cost under 3 %). On a local release: one scan with walls,
// Shift+G for a course, then the frame time with `course.lightPath` off and on (Whole lap) in turns, ROUNDS times each, frames
// counted by requestAnimationFrame over WINDOW_MS after a settle. Run with BENCH_UNCAPPED=1 (frames not paced by the display)
// inside the GPU lock. Presses only Shift+G; sets only the page's own course.lightPath (nothing is sent or saved anywhere).
//   node tools/bench/scripts/n-path-cost.mjs http://localhost:6980/en <out.json> [scene=70b50d42]
// Prints one JSON verdict; exits 1 when the path is not drawn or costs 3 % or more.
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { pickBrowser } from '../src/chrome.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const [base, outFile, scene = '70b50d42'] = process.argv.slice(2);
if (!base || !outFile) { console.error('usage: n-path-cost.mjs <base with /en> <out.json> [scene]'); process.exit(2); }
const ROUNDS = 4, SETTLE_MS = 1500, WINDOW_MS = 4000, LIMIT_PCT = 3;
const pick = pickBrowser({ expected: chromium.executablePath() });
const browser = await chromium.launch({ ...pick.launch, headless: true });
const out = { scene, base, browser: pick.kind, uncapped: process.env.BENCH_UNCAPPED === '1', rounds: [] };
try {
    const page = await browser.newPage({ viewport: { width: 1536, height: 730 }, deviceScaleFactor: 1.25 });
    const off = process.env.RENDER_OFF === '1' ? '&render=off' : '';
    out.renderOff = !!off;
    await page.goto(`${base}/fly/?scene=${scene}&nowarn=1&set.input.howToFly=false&simradio=scenario${off}`, { waitUntil: 'load', timeout: 120000 });
    await page.waitForFunction(() => ['ready', 'error'].includes(window.__gsfpv && window.__gsfpv.status), null, { timeout: 300000 });
    out.status = await page.evaluate(() => window.__gsfpv.status);
    await page.waitForFunction(() => { const w = window.__gsfpv.walls; return w && w.state !== 'checking'; }, null, { timeout: 60000 }).catch(() => 0);
    // Shift+G opens the generate dialog (lane gen4b); its Build button makes the course at the remembered level
    await page.keyboard.press('Shift+KeyG');
    const dialog = await page.waitForSelector('[data-testid=gen-dialog] [data-action="gen-build"]', { timeout: 8000 }).then(() => true, () => false);
    if (dialog) await page.locator('[data-testid=gen-dialog] [data-action="gen-build"]').first().click();
    out.dialog = dialog;
    await page.waitForFunction(() => { const c = window.__gsfpv.course; return c && c.gates > 0 && c.drawn > 0; }, null, { timeout: 240000, polling: 500 });
    out.gates = await page.evaluate(() => window.__gsfpv.course.gates);
    const measure = (ms) => page.evaluate((ms) => new Promise((done) => {
        const d = [];
        let last = performance.now();
        const t0 = last;
        const f = (t) => { d.push(t - last); last = t; if (t - t0 < ms) requestAnimationFrame(f); else { d.sort((a, b) => a - b); done({ frames: d.length, meanMs: (t - t0) / d.length, medianMs: d[d.length >> 1] }); } };
        requestAnimationFrame(f);
    }), ms);
    for (let i = 0; i < ROUNDS; i++) {
        for (const mode of ['off', 'lap']) {
            await page.evaluate((m) => window.__gsfpv.prefs.set('course.lightPath', m), mode);
            await page.waitForTimeout(SETTLE_MS);
            const m = await measure(WINDOW_MS);
            const path = await page.evaluate(() => { const l = window.__gsfpv.course.look?.(); return l && l.path ? { drawn: l.path.drawn, points: l.path.points, drawCalls: l.path.drawCalls, lit: l.path.lit } : null; });
            out.rounds.push({ mode, ...m, path });
        }
    }
    const mean = (mode) => { const r = out.rounds.filter((x) => x.mode === mode); return r.reduce((a, x) => a + x.meanMs, 0) / r.length; };
    out.offMs = +mean('off').toFixed(3);
    out.lapMs = +mean('lap').toFixed(3);
    out.costPct = +((100 * (out.lapMs - out.offMs)) / out.offMs).toFixed(2);
    out.drawnOn = out.rounds.filter((r) => r.mode === 'lap').every((r) => r.path && r.path.drawn && r.path.drawCalls === 1);
    out.hiddenOff = out.rounds.filter((r) => r.mode === 'off').every((r) => r.path && !r.path.drawn);
    // RENDER_OFF=1: a dry run of the flow (no picture, no GPU lock): the draw state only, the cost is not judged
    out.pass = out.drawnOn && out.hiddenOff && (out.renderOff || out.costPct < LIMIT_PCT);
} catch (e) {
    out.pass = false;
    out.error = String(e && e.message ? e.message : e).slice(0, 400);
} finally {
    await browser.close();
}
mkdirSync(dirname(outFile), { recursive: true });
writeFileSync(outFile, JSON.stringify(out, null, 2));
console.log(JSON.stringify({ pass: out.pass, costPct: out.costPct, offMs: out.offMs, lapMs: out.lapMs, gates: out.gates, error: out.error }));
process.exit(out.pass ? 0 : 1);
