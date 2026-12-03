// Lane n-level2 S5: the acceptance by mouse of the three-way level switch (Beginner, Intermediate, Pro) outside the dialog,
// the pilot's own path, headless, 1536x730 at device scale 1.25 by default, the pointer captured by a click into the scene first:
//   1 pause-switch   key Escape, the pause menu's Course row, [data-testid=course-level] [data-level=pro] (the one confirm
//                    line answered Build when the course shown has a time): a new course is laid at Pro (its track id
//                    changes, the asked level and the light path's level are pro, the gates in Pro's range of
//                    docs/course-levels.md: 12-20 a closed lap, 8-12 an open course; a turn sharper than a beginner's 50 deg)
//   2 chip           the course chip names the level: data-level pro, its words hold the level's name
//   3 reload         a reload keeps Pro: the pause row shows Pro pressed
//   4 dialog         key Shift+G: the dialog's level switch shows Pro; Beginner pressed there, Cancel: the pause row shows Beginner
//   5 fresh          a fresh profile: no level question on the page (no switch shown before the pause), the pause row: Beginner
//   6 editor         the editor's Generate (a progress line within 1 s, the old gates gone), Add on a leg, Add in an empty
//                    course: tools/bench/scripts/n-level2-defects.mjs run on the same address (its steps a, b, c, d); EDITOR=0 skips
// Read only on any address: nothing is saved, sent or created (Save, Share, rooms are never pressed).
//   node tools/bench/scripts/n-level2-accept.mjs <address with /en> <scan> <WxH> <dsf> <out.json>
// Env: QUERY (e.g. '&render=off'), SHOTS (a folder for at most two PNGs), EDITOR=0, COURSE_MS. One JSON verdict; exit 1 on a failure.
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { pickBrowser } from '../src/chrome.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const [base, scan, size = '1536x730', dsfArg = '1.25', outPath] = process.argv.slice(2);
if (!base || !scan || !outPath) {
    console.error('usage: n-level2-accept.mjs <address /en> <scan> <WxH> <dsf> <out.json>');
    process.exit(2);
}
const env = process.env;
const [W, H] = size.split('x').map(Number);
const DSF = Number(dsfArg);
const QUERY = env.QUERY ?? '';
const COURSE_MS = Number(env.COURSE_MS || 480000);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const READ = () => {
    const g = window.__gsfpv || {};
    const c = g.course || {};
    let look = null;
    try { look = typeof c.look === 'function' ? c.look() : null; } catch { look = null; }
    const p = look && look.path ? look.path : null;
    const shown = (q) => [...document.querySelectorAll(q)].filter((x) => x.getClientRects().length && getComputedStyle(x).visibility !== 'hidden');
    const pressedIn = (scope) => {
        const b = document.querySelector(`${scope} [data-testid=course-level] [aria-pressed=true]`);
        return b ? b.getAttribute('data-level') : null;
    };
    const chip = document.querySelector('[data-testid=course-chip]');
    return {
        status: g.status ?? null, lock: !!document.pointerLockElement, gates: c.gates ?? 0, problem: c.problem ?? null,
        track: c.track ? c.track.id : null, request: c.request ? { level: c.request.level ?? null, spread: c.request.spread ?? null } : null,
        path: p ? { level: p.level ?? null, maxTurnDeg: p.maxTurnDeg ?? null, sharpTurns: p.sharpTurns ?? null } : null,
        lastLapMs: c.lastLapMs ?? null, bestLapMs: c.bestLapMs ?? null,
        pause: !!document.querySelector('.pause-menu'), row: shown('[data-testid=course-level-row]').length,
        rowLevel: pressedIn('[data-testid=course-level-row]'), dialog: shown('[data-testid=gen-dialog]').length > 0,
        dialogLevel: pressedIn('[data-testid=gen-dialog]'), switches: shown('[data-testid=course-level]').length,
        confirm: shown('[data-testid=course-level-confirm]').length > 0,
        chip: chip ? { level: chip.getAttribute('data-level'), text: (chip.textContent || '').trim().slice(0, 80) } : null,
        asks: shown('.life-ask, [role=dialog]').map((x) => (x.getAttribute('data-testid') || x.className || '').toString().slice(0, 40))
    };
};

const res = { address: base, scan, size: [W, H], dsf: DSF, query: QUERY, date: new Date().toISOString(), steps: {}, log: [], shots: [] };
const fails = [];
function judge(step, ok, why) {
    res.steps[step] = { ok: !!ok, ...why };
    if (!ok) fails.push(step);
}
async function until(fn, ok, ms, step = 250) {
    const t0 = Date.now();
    let v = await fn();
    while (!ok(v) && Date.now() - t0 < ms) { await sleep(step); v = await fn(); }
    return { ok: ok(v), v, ms: Date.now() - t0 };
}
const pick = pickBrowser({ expected: chromium.executablePath() });
const browser = await chromium.launch({ ...pick.launch, headless: true });

// Read-only on any site (a live check): every request but GET, HEAD and OPTIONS, and analytics, is aborted and listed
// in res.blocked.
res.blocked = [];
async function openPage(ctx) {
    await ctx.route('**/*', (route) => {
        const r = route.request();
        const u = r.url();
        if (!['GET', 'HEAD', 'OPTIONS'].includes(r.method()) || /google-analytics|googletagmanager|doubleclick/.test(u)) {
            res.blocked.push(`${r.method()} ${u.slice(0, 120)}`);
            return route.abort();
        }
        return route.continue();
    });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => res.log.push(`pageerror: ${e.message}`.slice(0, 300)));
    await page.goto(`${base}/fly/?scene=${scan}&nowarn=1${QUERY}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
    return page;
}
async function ready(page) {
    const r = await until(() => page.evaluate(() => window.__gsfpv?.status ?? null), (v) => v === 'ready' || v === 'error', 300000, 1000);
    if (r.v !== 'ready') throw new Error(`page status ${r.v}`);
    return r.ms;
}
const read = (page) => page.evaluate(READ);
async function press(page, sel, after = 500) {
    const b = await page.evaluate((s) => {
        const e = [...document.querySelectorAll(s)].find((x) => x.getClientRects().length);
        if (!e) return null;
        const r = e.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    }, sel);
    if (!b) return false;
    await page.mouse.move(b.x, b.y, { steps: 4 });
    await page.mouse.click(b.x, b.y);
    await sleep(after);
    return true;
}
/** the radio screen's keyboard choice when it is asked, then a click into the scene: the pointer captured */
async function intoScene(page) {
    const kb = '.screen.radio [data-action="radio-keyboard"]';
    if (await page.waitForSelector(kb, { timeout: 6000 }).then(() => true, () => false)) await press(page, kb, 1200);
    await page.mouse.move(W / 2, H / 2, { steps: 4 });
    await page.mouse.click(W / 2, H / 2);
    await sleep(800);
}
async function pause(page) {
    if ((await read(page)).pause) return true;
    await intoScene(page);
    await page.keyboard.press('Escape');
    const open = await page.waitForSelector('.pause-menu', { timeout: 6000 }).then(() => true, () => false);
    // review n-level2: a click while the pointer is still captured goes to the scene, not to the menu (a person clicks
    // after the lock is gone); the probe waits for that too, then a moment as a person would
    res.lockAfterPause = (await until(() => page.evaluate(() => !!document.pointerLockElement), (v) => !v, 3000, 100)).v;
    await sleep(400);
    return open;
}
async function unpause(page) {
    for (let i = 0; i < 3 && (await read(page)).pause; i++) { await page.keyboard.press('Escape'); await sleep(500); }
}
async function shot(page, name) {
    if (!env.SHOTS || res.shots.length >= 2) return;
    const p = join(env.SHOTS, `n-level2-${name}.png`);
    mkdirSync(env.SHOTS, { recursive: true });
    await page.screenshot({ path: p });
    res.shots.push(p);
}
const PRO = { lap: [12, 20], open: [8, 12], beginnerTurnDeg: 50 };

try {
    const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: DSF, isMobile: false });
    const page = await openPage(ctx);
    res.readyMs = await ready(page);
    await intoScene(page);
    res.lock = (await read(page)).lock;

    // 1 the pause menu's Course row: Pro
    {
        const before = await read(page);
        const paused = await pause(page);
        const s0 = await read(page);
        if (paused) await shot(page, 'pause-row');
        const pressed = paused && s0.row > 0 ? await press(page, '[data-testid=course-level-row] [data-testid=course-level] [data-level=pro]', 600) : false;
        let confirmed = null;
        if (pressed && (await read(page)).confirm) confirmed = await press(page, '[data-testid=course-level-row] [data-action=course-level-build]', 600);
        const built = pressed
            ? await until(() => read(page), (s) => (s.track !== null && s.track !== before.track && s.gates > 0 && !s.pause) || (!!s.problem && s.problem !== 'cancelled'), COURSE_MS, 1000)
            : { ok: false, v: await read(page), ms: 0 };
        await sleep(1500);
        const s = await read(page);
        const n = s.gates;
        const inRange = (n >= PRO.lap[0] && n <= PRO.lap[1]) || (n >= PRO.open[0] && n <= PRO.open[1]);
        const turn = s.path?.maxTurnDeg ?? null;
        judge('1-pause-switch-pro', paused && s0.row > 0 && pressed && built.ok && !s.problem && s.request?.level === 'pro' && s.path?.level === 'pro' && inRange && turn !== null && turn > PRO.beginnerTurnDeg && turn <= 180,
            { paused, row: s0.row, rowLevelBefore: s0.rowLevel, pressed, confirmed, ms: built.ms, trackBefore: before.track, track: s.track, gates: n, request: s.request, path: s.path, problem: s.problem });
        // 2 the chip
        judge('2-chip-pro', s.chip?.level === 'pro' && /pro/i.test(s.chip?.text ?? ''), { chip: s.chip });
    }

    // 3 a reload keeps Pro
    {
        await page.reload({ waitUntil: 'domcontentloaded', timeout: 120000 });
        await ready(page);
        const paused = await pause(page);
        const s = await read(page);
        judge('3-reload-keeps-pro', paused && s.rowLevel === 'pro', { paused, rowLevel: s.rowLevel });
    }

    // 4 key Shift+G: the dialog shows Pro; Beginner there, then the pause row shows Beginner
    {
        await unpause(page);
        await intoScene(page);
        await page.keyboard.press('Shift+KeyG');
        let opened = await page.waitForSelector('[data-testid=gen-dialog]', { timeout: 5000 }).then(() => true, () => false);
        let via = 'Shift+G';
        if (!opened) {
            via = 'pause item';
            await pause(page);
            await press(page, '.pause-menu [data-action="pause.course"]', 500);
            opened = await page.waitForSelector('[data-testid=gen-dialog]', { timeout: 5000 }).then(() => true, () => false);
        }
        await sleep(300);
        const d0 = await read(page);
        await shot(page, 'dialog');
        const picked = opened ? await press(page, '[data-testid=gen-dialog] [data-testid=course-level] [data-level=beginner]', 400) : false;
        const d1 = await read(page);
        const cancelled = opened ? await press(page, '[data-testid=gen-dialog] [data-action=gen-cancel]', 600) : false;
        await unpause(page);
        const paused = await pause(page);
        const s = await read(page);
        judge('4-dialog-one-value', opened && d0.dialogLevel === 'pro' && picked && d1.dialogLevel === 'beginner' && cancelled && paused && s.rowLevel === 'beginner',
            { opened, via, dialogLevel: d0.dialogLevel, picked, dialogLevelAfter: d1.dialogLevel, cancelled, paused, rowLevel: s.rowLevel });
    }
    await ctx.close();

    // 5 a fresh profile: Beginner, no new question
    {
        const c2 = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: DSF, isMobile: false });
        const p2 = await openPage(c2);
        await ready(p2);
        await sleep(2000);
        const first = await read(p2);
        const paused = await pause(p2);
        const s = await read(p2);
        judge('5-fresh-beginner-no-question', first.switches === 0 && !first.dialog && paused && s.rowLevel === 'beginner',
            { switchesBeforePause: first.switches, dialog: first.dialog, asks: first.asks, paused, rowLevel: s.rowLevel });
        await c2.close();
    }
} catch (e) {
    res.error = String(e && e.message ? e.message : e).slice(0, 300);
    fails.push('run');
}
await browser.close();

// 6 the editor: the defects probe on the same address
if (env.EDITOR !== '0') {
    const here = dirname(fileURLToPath(import.meta.url));
    const out2 = outPath.replace(/\.json$/, '') + '-editor.json';
    const r = spawnSync(process.execPath, [join(here, 'n-level2-defects.mjs'), base, scan, `${W}x${H}`, String(DSF), out2], { env, encoding: 'utf8', timeout: COURSE_MS * 3 });
    let d = null;
    try { d = JSON.parse(readFileSync(out2, 'utf8')); } catch { d = null; }
    res.editorOut = out2;
    if (!d) judge('6-editor', false, { exit: r.status, stderr: String(r.stderr || '').slice(-300) });
    else for (const [k, v] of Object.entries(d.steps)) judge(`6-editor-${k}`, v.ok, v);
    if (d?.error) judge('6-editor-run', false, { error: d.error });
} else res.editor = 'skipped (EDITOR=0)';

res.fails = fails;
res.verdict = fails.length ? 'FAIL' : 'PASS';
mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, JSON.stringify(res, null, 1));
console.log(JSON.stringify({ address: base, verdict: res.verdict, steps: Object.fromEntries(Object.entries(res.steps).map(([k, v]) => [k, v.ok ? 'PASS' : 'FAIL'])), error: res.error ?? null }));
process.exit(fails.length ? 1 : 0);
