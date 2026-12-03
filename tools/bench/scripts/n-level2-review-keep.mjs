// Review of lane n-level2 (independent check): ONE step by mouse on a laptop-size window (1536x730 at device scale 1.25 by
// default). A course is laid from the pause menu's Course row (Beginner, no time yet: built at once); the course is then
// given a lap time (the hook's bestLapMs held by a getter: the row's `timed` reads it; flying a real lap by script is not
// this step), key Escape, Pro pressed: the one confirm line shows; Keep pressed: the course stays (same track id, no new
// build), the switch shows Beginner, and after the menu is closed and opened again it still shows Beginner.
// Read only: nothing is saved, sent or created.
//   node tools/bench/scripts/n-level2-review-keep.mjs <address with /en> <scan> <WxH> <dsf> <out.json>
// Env: QUERY (e.g. '&render=off'), SHOT (a PNG path for the confirm line). One JSON verdict; exit 1 on a failure.
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { pickBrowser } from '../src/chrome.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const [base, scan, size = '1536x730', dsfArg = '1.25', outPath] = process.argv.slice(2);
if (!base || !scan || !outPath) { console.error('usage: n-level2-review-keep.mjs <address /en> <scan> <WxH> <dsf> <out.json>'); process.exit(2); }
const [W, H] = size.split('x').map(Number);
const DSF = Number(dsfArg);
const QUERY = process.env.QUERY ?? '';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn, ok, ms, step = 500) {
    const t0 = Date.now();
    let v = await fn();
    while (!ok(v) && Date.now() - t0 < ms) { await sleep(step); v = await fn(); }
    return { ok: ok(v), v, ms: Date.now() - t0 };
}
const READ = () => {
    const c = window.__gsfpv?.course || {};
    const shown = (q) => [...document.querySelectorAll(q)].filter((x) => x.getClientRects().length);
    const b = document.querySelector('[data-testid=course-level-row] [data-testid=course-level] [aria-pressed=true]');
    const ask = shown('[data-testid=course-level-confirm]')[0];
    const r = ask ? ask.getBoundingClientRect() : null;
    return {
        status: window.__gsfpv?.status ?? null, track: c.track ? c.track.id : null, gates: c.gates ?? 0, problem: c.problem ?? null,
        best: c.bestLapMs ?? null, pause: !!document.querySelector('.pause-menu'), rowLevel: b ? b.getAttribute('data-level') : null,
        confirm: ask ? { text: (ask.textContent || '').trim().slice(0, 160), box: [r.left, r.top, r.right, r.bottom].map(Math.round), inView: r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth } : null
    };
};
const res = { address: base, scan, size: [W, H], dsf: DSF, date: new Date().toISOString(), log: [] };
const pick = pickBrowser({ expected: chromium.executablePath() });
const browser = await chromium.launch({ ...pick.launch, headless: true });
let ok = false;
try {
    const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: DSF });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => res.log.push(`pageerror: ${e.message}`.slice(0, 300)));
    await page.goto(`${base}/fly/?scene=${scan}&nowarn=1${QUERY}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
    const rd = await until(() => page.evaluate(() => window.__gsfpv?.status ?? null), (v) => v === 'ready' || v === 'error', 300000, 1000);
    if (rd.v !== 'ready') throw new Error(`page status ${rd.v}`);
    const read = () => page.evaluate(READ);
    const press = async (sel, after = 600) => {
        const b = await page.evaluate((s) => { const e = [...document.querySelectorAll(s)].find((x) => x.getClientRects().length); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, sel);
        if (!b) return false;
        await page.mouse.move(b.x, b.y, { steps: 4 });
        await page.mouse.click(b.x, b.y);
        await sleep(after);
        return true;
    };
    const intoScene = async () => {
        const kb = '.screen.radio [data-action="radio-keyboard"]';
        if (await page.waitForSelector(kb, { timeout: 6000 }).then(() => true, () => false)) await press(kb, 1200);
        await page.mouse.move(W / 2, H / 2, { steps: 4 });
        await page.mouse.click(W / 2, H / 2);
        await sleep(800);
    };
    const pause = async () => {
        if ((await read()).pause) return true;
        await intoScene();
        await page.keyboard.press('Escape');
        const open = await page.waitForSelector('.pause-menu', { timeout: 6000 }).then(() => true, () => false);
        res.lockAtMenu = (res.lockAtMenu ?? []).concat(await page.evaluate(() => !!document.pointerLockElement));
        // a click while the pointer is still captured goes to the scene: wait for the lock to go, as a person's click comes later
        await until(() => page.evaluate(() => !!document.pointerLockElement), (v) => !v, 3000, 100);
        await sleep(400);
        return open;
    };
    const unpause = async () => { for (let i = 0; i < 3 && (await read()).pause; i++) { await page.keyboard.press('Escape'); await sleep(500); } };
    await intoScene();
    res.lock = await page.evaluate(() => !!document.pointerLockElement);
    // a course to keep: Beginner from the pause row (no time yet: built at once)
    const t0 = (await read()).track;
    await pause();
    res.layPressed = await press('[data-testid=course-level-row] [data-testid=course-level] [data-level=beginner]');
    const laid = await until(read, (s) => (s.track !== null && s.track !== t0 && s.gates > 0 && !s.pause) || (!!s.problem && s.problem !== 'cancelled'), 480000, 1000);
    res.laid = laid.v;
    // the course has a lap time
    await page.evaluate(() => Object.defineProperty(window.__gsfpv.course, 'bestLapMs', { get: () => 61234, set: () => {}, configurable: true }));
    const before = await read();
    await unpause();
    res.paused = await pause();
    res.proPressed = await press('[data-testid=course-level-row] [data-testid=course-level] [data-level=pro]');
    const asked = await read();
    if (process.env.SHOT) { mkdirSync(dirname(process.env.SHOT), { recursive: true }); await page.screenshot({ path: process.env.SHOT }); }
    res.keepPressed = await press('[data-testid=course-level-row] [data-action=course-level-keep]', 1000);
    const kept = await read();
    await unpause();
    await sleep(3000);
    const after = await read();
    const reopened = await pause();
    const again = await read();
    res.reads = { before, asked, kept, after, again: { ...again, reopened } };
    ok = !!laid.ok && !laid.v.problem && before.best === 61234 && res.proPressed && !!asked.confirm && asked.confirm.inView && asked.pause
        && asked.track === before.track && res.keepPressed && !kept.confirm && kept.rowLevel === 'beginner' && kept.track === before.track
        && after.track === before.track && after.problem === null && reopened && again.rowLevel === 'beginner';
} catch (e) {
    res.error = String(e && e.message ? e.message : e).slice(0, 300);
}
await browser.close();
res.verdict = ok ? 'PASS' : 'FAIL';
mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, JSON.stringify(res, null, 1));
console.log(JSON.stringify({ address: base, verdict: res.verdict, confirm: res.reads?.asked?.confirm ?? null, kept: res.reads?.kept?.rowLevel ?? null, again: res.reads?.again?.rowLevel ?? null, track: [res.reads?.before?.track, res.reads?.after?.track], error: res.error ?? null }));
process.exit(ok ? 0 : 1);
