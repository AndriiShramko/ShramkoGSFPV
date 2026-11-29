// Lane n-path S4 (train 4; brief Decision 4): pictures of the light path from the flight, at 1536 x 730, device scale 1.25,
// drawn (hold the GPU lock round the ONE run). For each scene:level pair: load with ?set.course.level=<level>, close the
// Controls screen, a click into the scene (the pointer lock), Shift+G and the dialog's Build, a short take-off, then a frame
// from the craft's camera. The last pair also opens the editor (Shift+B) and frames the overview (key Home) for the numbers.
//   node tools/bench/scripts/n-path-shots.mjs <address with /en> <out dir> <scene:level>... [OVERVIEW=1]
// Writes n-path-<scene>-<level>.png (and n-path-overview.png); prints one JSON line. Nothing is saved, sent or created.
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { pickBrowser } from '../src/chrome.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const [base, outDir, ...pairs] = process.argv.slice(2);
if (!base || !outDir || pairs.length === 0) { console.error('usage: n-path-shots.mjs <address /en> <out dir> <scene:level>...'); process.exit(2); }
const W = 1536, H = 730;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
mkdirSync(outDir, { recursive: true });
const pick = pickBrowser({ expected: chromium.executablePath() });
const browser = await chromium.launch({ ...pick.launch, headless: true });
const out = [];
try {
    for (const [k, pair] of pairs.entries()) {
        const [scene, level] = pair.split(':');
        const r = { scene, level };
        out.push(r);
        const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1.25 });
        const page = await ctx.newPage();
        try {
            await page.goto(`${base}/fly/?scene=${scene}&nowarn=1&set.course.level=${level}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
            await page.waitForFunction(() => ['ready', 'error'].includes(window.__gsfpv && window.__gsfpv.status), null, { timeout: 300000 });
            await page.waitForFunction(() => { const w = window.__gsfpv.walls; return !w || w.state !== 'checking'; }, null, { timeout: 60000 }).catch(() => 0);
            const kb = page.locator('.screen.radio [data-action="radio-keyboard"]');
            if (await kb.count()) await kb.first().click();
            await sleep(1200);
            await page.mouse.click(W / 2, H / 2);
            await sleep(600);
            await page.keyboard.press('Shift+KeyG');
            const dialog = await page.waitForSelector('[data-testid=gen-dialog] [data-action="gen-build"]', { timeout: 8000 }).then(() => true, () => false);
            if (dialog) await page.locator('[data-testid=gen-dialog] [data-action="gen-build"]').first().click();
            await page.waitForFunction(() => { const c = window.__gsfpv.course; return c && c.gates > 0 && c.on && c.drawn > 0; }, null, { timeout: 300000, polling: 1000 });
            await sleep(1500);
            // a short take-off: Space arms and lifts (the keyboard radio), then the frame while it climbs toward gate 1
            await page.keyboard.down('Space');
            await sleep(900);
            await page.keyboard.up('Space');
            await sleep(1200);
            const look = await page.evaluate(() => { const c = window.__gsfpv.course; const l = c.look?.(); return { gates: c.gates, path: l && l.path ? { mode: l.path.mode, drawn: l.path.drawn, lit: l.path.lit, sharpTurns: l.path.sharpTurns } : null, level: window.__gsfpv.prefs?.get?.('course.level') ?? null }; });
            Object.assign(r, look);
            r.file = join(outDir, `n-path-${scene}-${level}.png`);
            await page.screenshot({ path: r.file });
            if (k === pairs.length - 1 && process.env.OVERVIEW === '1') {
                await page.keyboard.press('Shift+KeyB');
                await page.waitForFunction(() => { const v = window.__gsfpvEditView && window.__gsfpvEditView(); return v && v.mode; }, null, { timeout: 30000 });
                await sleep(1200);
                const fly = page.locator('[data-top="fly"]');
                if ((await page.evaluate(() => window.__gsfpvEditView().mode)) === 'fly' && (await fly.count())) await fly.first().click();
                await sleep(800);
                await page.mouse.move(W / 2, H - 40);
                await page.keyboard.press('Home');
                await sleep(2500);
                r.numbers = await page.evaluate(() => { const v = window.__gsfpvEditView(); const n = v && v.edit4 && v.edit4.b ? v.edit4.b.numbers : null; return n ? { gates: n.gates, found: n.found, big: n.labels?.length, small: n.small?.length } : null; });
                r.overview = join(outDir, 'n-path-overview.png');
                await page.screenshot({ path: r.overview });
            }
        } catch (e) {
            r.error = String(e && e.message ? e.message : e).slice(0, 300);
        } finally {
            await ctx.close();
        }
    }
} finally {
    await browser.close();
}
const pass = out.every((r) => !r.error && r.path && r.path.drawn);
console.log(JSON.stringify({ pass, shots: out }));
process.exit(pass ? 0 : 1);
