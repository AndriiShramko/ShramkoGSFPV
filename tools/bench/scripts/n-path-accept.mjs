// Lane n-path S4 (train 4; brief Decision 4 and Decision 6): the light path's acceptance, walked with the MOUSE as a person
// does it, at 1536 x 730, device scale 1.25, ?render=off (no picture is judged here; n-path-shots.mjs takes the pictures).
// Steps (each PASS or FAIL in one JSON):
//   lock          a click into the scene takes the pointer lock (first, before anything else)
//   course        Shift+G and the dialog's Build (a mouse click) make a course
//   pathDrawn     the light path is drawn by default (Whole lap): one draw call, every leg lit
//   settingsRow   a click on the top bar's gear (Settings), the row found by its setting id `course.lightPath` (never a screen place), three options
//   settingOff    a click on Off: the path is hidden and the chevrons come back
//   settingNext   a click on Next gates: drawn, only the next two legs lit
//   settingLap    a click on Whole lap: drawn, every leg lit; the settings' own cross closes the window
//   editorFollows Shift+B, a click on a gate, key F, a drag of its x arrow: the ribbon is built again under the gate's new place
//   overviewNumbers key Home (the overview): every gate's number is found (a big label or a small one on the path)
// Nothing is saved, sent or created; on an address that is not localhost the editor drag changes only the page's own copy.
//   node tools/bench/scripts/n-path-accept.mjs <address with /en> <scan> <out.json>
// Prints one JSON verdict; exits 1 when a step fails.
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { pickBrowser } from '../src/chrome.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const [base, scan = '70b50d42', outPath] = process.argv.slice(2);
if (!base || !outPath) { console.error('usage: n-path-accept.mjs <address /en> <scan> <out.json>'); process.exit(2); }
const W = 1536, H = 730, DSF = 1.25;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const res = { address: base, scan, size: [W, H], dsf: DSF, live: !/localhost|127\.0\.0\.1/.test(base), date: new Date().toISOString(), steps: {}, log: [] };
const fails = [];
const NAMES = ['lock', 'course', 'pathDrawn', 'settingsRow', 'settingOff', 'settingNext', 'settingLap', 'editorFollows', 'overviewNumbers'];
function judge(step, ok, why = {}) { res.steps[step] = { ok: !!ok, ...why }; if (!ok) fails.push(step); }

const SNAP = `(() => {
    const h = window.__gsfpv || {}; const c = h.course || {}; const e = c.editor || {};
    let look = null; try { look = typeof c.look === 'function' ? c.look() : c.look || null; } catch (x) { look = null; }
    const p = look && look.path ? look.path : null;
    let v = null; try { v = window.__gsfpvEditView ? window.__gsfpvEditView() : null; } catch (x) { v = null; }
    const b = v && v.edit4 ? v.edit4.b || null : null;
    return { status: h.status ?? null, gates: c.gates ?? 0, on: !!c.on, drawn: c.drawn ?? 0, lock: !!document.pointerLockElement,
        path: p ? { mode: p.mode, drawn: p.drawn, drawCalls: p.drawCalls, lit: p.lit, points: p.points, builds: p.builds ?? null, gateAt: p.gateAt ?? null } : null,
        open: !!e.open, mode: v ? v.mode : null, selected: e.selected ?? null, stand: v && v.stand ? { pos: v.stand.pos, screen: v.stand.screen } : null,
        axes: v ? v.axes ?? null : null, vgates: v ? v.gates ?? null : null, numbers: b ? b.numbers ?? null : null };
})()`;

const pick = pickBrowser({ expected: chromium.executablePath() });
const browser = await chromium.launch({ ...pick.launch, headless: true });
const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: DSF, isMobile: false });
// Read only on any site (int4 car 10, the live check): every request but GET, HEAD and OPTIONS, and analytics, is aborted
// and listed in res.blocked.
res.blocked = [];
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
const snap = () => page.evaluate(SNAP);
async function until(ok, ms, step = 250) {
    const t0 = Date.now();
    let v = await snap();
    while (!ok(v) && Date.now() - t0 < ms) { await sleep(step); v = await snap(); }
    return { ok: ok(v), v, ms: Date.now() - t0 };
}
const boxOf = (sel) => page.evaluate((s) => {
    const e = [...document.querySelectorAll(s)].find((x) => x.getClientRects().length && getComputedStyle(x).visibility !== 'hidden');
    if (!e) return null;
    const b = e.getBoundingClientRect();
    return { x: b.left + b.width / 2, y: b.top + b.height / 2 };
}, sel);
async function clickAt(x, y, after = 600) { await page.mouse.move(x, y, { steps: 4 }); await page.mouse.click(x, y); await sleep(after); }
async function press(sel, after = 600) { const b = await boxOf(sel); if (b) await clickAt(b.x, b.y, after); return !!b; }
const r3 = (v) => Math.round(v * 1000) / 1000;
const ROW = '[data-testid="setting-course.lightPath"]';
/** a click on the option `value` of the light path's row (its label, as a person clicks it); the row is scrolled into view first */
async function chooseOption(value) {
    const at = await page.evaluate(([row, value]) => {
        const r = document.querySelector(row);
        if (!r) return null;
        const inp = r.querySelector(`input[type=radio][value="${value}"]`);
        const opt = r.querySelector(`option[value="${value}"]`);
        if (!inp && !opt) return null;
        const rb = r.getBoundingClientRect();
        if (rb.top < 0 || rb.bottom > innerHeight) r.scrollIntoView({ block: 'nearest' });
        const target = inp ? (r.querySelector(`label[for="${inp.id}"]`) || inp) : r.querySelector('select');
        const b = target.getBoundingClientRect();
        return { x: b.left + b.width / 2, y: b.top + b.height / 2, select: !inp };
    }, [ROW, value]);
    if (!at) return false;
    if (at.select) await page.selectOption(`${ROW} select`, value);
    else await clickAt(at.x, at.y, 900);
    return true;
}

try {
    await page.goto(`${base}/fly/?scene=${scan}&nowarn=1&render=off`, { waitUntil: 'domcontentloaded', timeout: 120000 });
    const ready = await until((s) => s.status === 'ready' || s.status === 'error', 300000, 1000);
    res.ready = { status: ready.v.status, ms: ready.ms };
    if (ready.v.status !== 'ready') throw new Error(`page status ${ready.v.status}`);
    await page.waitForFunction(() => { const w = window.__gsfpv.walls; return !w || w.state !== 'checking'; }, null, { timeout: 60000 }).catch(() => 0);
    const KB = '.screen.radio [data-action="radio-keyboard"]';
    await page.waitForSelector(KB, { timeout: 20000 }).catch(() => null);
    await press(KB, 1500);
    // 1 the pointer lock first: a click into the scene
    await clickAt(W / 2, H / 2, 900);
    judge('lock', (await snap()).lock);

    // 2 Shift+G, then the dialog's Build by the mouse (a page without the dialog makes the course at once)
    await page.keyboard.press('Shift+KeyG');
    const dialog = await page.waitForSelector('[data-testid=gen-dialog] [data-action="gen-build"]', { timeout: 8000 }).then(() => true, () => false);
    if (dialog) await press('[data-testid=gen-dialog] [data-action="gen-build"]', 800);
    const gen = await until((s) => s.gates > 0 && s.on && s.drawn > 0, 300000, 1000);
    judge('course', gen.ok, { gates: gen.v.gates, ms: gen.ms, dialog });
    if (!gen.ok) throw new Error('no course');
    await sleep(1500);
    const N = gen.v.gates;

    // 3 the default: Whole lap
    let s = await snap();
    judge('pathDrawn', !!s.path && s.path.drawn && s.path.drawCalls === 1 && s.path.mode === 'lap' && s.path.lit === N, { path: s.path && { ...s.path, gateAt: undefined }, gates: N });

    // 4 the settings by the mouse: the top bar's gear, the row by its setting id
    // the pointer is still locked from the flight: key Esc frees the cursor (and pauses), as a person does before a click
    res.lockBeforeGear = (await snap()).lock;
    if (res.lockBeforeGear) { await page.keyboard.press('Escape'); await sleep(700); }
    const menu = await press('[data-action="open-settings"]', 1200);
    // the settings screen is loaded on demand: wait for its rows
    await page.waitForSelector('.sr[data-id]', { state: 'attached', timeout: 8000 }).catch(() => null);
    // the row's group is read from the page (the section round the row), then picked on the rail by a click
    const group = await page.evaluate((r) => document.querySelector(r)?.closest('[data-group]')?.getAttribute('data-group') ?? null, ROW);
    if (group) await press(`.set-rail-btn[data-group="${group}"]`, 700);
    let row = await boxOf(ROW);
    if (!row && (await press('[data-action="settings-show-all"]', 800))) row = await boxOf(ROW);
    res.settingsGroup = group;
    const options = await page.evaluate((r) => [...(document.querySelector(r)?.querySelectorAll('input[type=radio], option') ?? [])].map((x) => x.value), ROW);
    judge('settingsRow', menu && options.join() === 'off,next,lap', { menu, row: !!row, options });

    // 5-7 each value by a click; the draw state follows
    const before = await snap();
    const offOk = await chooseOption('off');
    s = await until((x) => !!x.path && x.path.mode === 'off', 3000);
    judge('settingOff', offOk && !!s.v.path && !s.v.path.drawn && s.v.drawn > before.drawn, { clicked: offOk, path: s.v.path && { mode: s.v.path.mode, drawn: s.v.path.drawn }, courseDrawn: [before.drawn, s.v.drawn] });
    const nextOk = await chooseOption('next');
    s = await until((x) => !!x.path && x.path.mode === 'next', 3000);
    judge('settingNext', nextOk && !!s.v.path && s.v.path.drawn && s.v.path.lit === Math.min(2, N) && s.v.path.drawCalls === 1, { clicked: nextOk, path: s.v.path && { mode: s.v.path.mode, drawn: s.v.path.drawn, lit: s.v.path.lit } });
    const lapOk = await chooseOption('lap');
    s = await until((x) => !!x.path && x.path.mode === 'lap', 3000);
    // the window's own cross, brought into view the way a scroll does when the rows moved it
    await page.evaluate(() => { const x = document.querySelector('[data-action="settings-close"]'); const b = x && x.getBoundingClientRect(); if (b && (b.top < 0 || b.bottom > innerHeight)) x.scrollIntoView({ block: 'nearest' }); });
    await press('[data-action="settings-close"]', 800);
    const closed = !(await boxOf('.panel.settings'));
    judge('settingLap', lapOk && !!s.v.path && s.v.path.drawn && s.v.path.lit === N && closed, { clicked: lapOk, closed, path: s.v.path && { mode: s.v.path.mode, drawn: s.v.path.drawn, lit: s.v.path.lit } });

    // the pause the key Esc began: its Continue (a click) when the menu is still up
    res.continued = await press('[data-action="pause.continue"]', 800);

    // 8 the editor: Shift+B, a click on a gate, key F, a drag of the x arrow; the ribbon follows
    await page.keyboard.press('Shift+KeyB');
    let ed = await until((x) => x.open && (x.mode === 'edit' || x.mode === 'fly'), 30000, 400);
    await sleep(1200);
    if ((await snap()).mode === 'fly') await press('[data-top="fly"]', 1200);
    ed = await until((x) => x.open && x.mode === 'edit' && !!x.vgates, 8000);
    const cand = (ed.v.vgates || []).map((g, i) => ({ g, i })).filter(({ g }) => g[2] > 0 && g[0] > 60 && g[0] < W - 60 && g[1] > 110 && g[1] < H - 80).sort((a, b) => a.g[2] - b.g[2]);
    let follow = { why: 'no gate on screen', cands: cand.length };
    let followOk = false;
    const tries = [];
    for (const c of cand.slice(0, 4)) {
        const onCanvas = await page.evaluate(([x, y]) => (document.elementFromPoint(x, y) || {}).tagName === 'CANVAS', c.g);
        if (!onCanvas) continue;
        await clickAt(c.g[0], c.g[1], 900);
        const sel = await until((x) => x.selected === c.i && !!x.stand, 2500);
        if (!sel.ok) continue;
        await page.keyboard.press('KeyF');
        await sleep(1500);
        // the x arrow by the view's own hit test, walking out from the gizmo's centre
        const arrow = await page.evaluate(() => {
            const v = window.__gsfpvEditView(); const hit = window.__gsfpvEditHit;
            if (!v || !v.stand || !hit) return null;
            const [cx, cy] = v.stand.screen;
            const core = (x, y) => [[2, 0], [-2, 0], [0, 2], [0, -2]].every(([dx, dy]) => { const p = hit(x + dx, y + dy); return p && p[0] === 'move' && p[1] === 'x'; });
            for (let r = 4; r <= 170; r += 2) for (let a = 0; a < 360; a += 5) {
                const x = Math.round(cx + r * Math.cos((a * Math.PI) / 180)), y = Math.round(cy + r * Math.sin((a * Math.PI) / 180));
                const p = hit(x, y);
                if (p && p[0] === 'move' && p[1] === 'x' && core(x, y)) return [x, y];
            }
            return null;
        });
        if (!arrow) { follow = { why: 'no x arrow', gate: c.i }; continue; }
        const a = await snap();
        const ax = a.axes && a.axes.x ? a.axes.x : [1, 0];
        await page.mouse.move(arrow[0], arrow[1], { steps: 3 });
        await sleep(300);
        const pre = await page.evaluate(([x, y]) => ({ hit: window.__gsfpvEditHit ? window.__gsfpvEditHit(x, y) : null, lock: !!document.pointerLockElement, top: (() => { const e = document.elementFromPoint(x, y); return e ? e.tagName + '.' + e.className : null; })() }), arrow);
        tries.push({ gate: c.i, arrow, ...pre });
        await page.mouse.down();
        await page.mouse.move(arrow[0] + ax[0] * 25, arrow[1] + ax[1] * 25, { steps: 4 });
        await page.mouse.move(arrow[0] + ax[0] * 100, arrow[1] + ax[1] * 100, { steps: 10 });
        await sleep(150);
        await page.mouse.up();
        const b = await until((x) => !!x.path && (x.path.builds ?? 0) > (a.path?.builds ?? 0), 3000);
        const gi = c.i;
        const dg = a.stand && b.v.stand ? b.v.stand.pos.map((v, k) => v - a.stand.pos[k]) : null;
        const pa = a.path?.gateAt?.[gi], pb = b.v.path?.gateAt?.[gi];
        const dp = pa && pb ? pb.map((v, k) => v - pa[k]) : null;
        const flat = (d) => Math.hypot(d[0], d[2]);
        const cos = dg && dp && flat(dg) > 0 && flat(dp) > 0 ? (dg[0] * dp[0] + dg[2] * dp[2]) / (flat(dg) * flat(dp)) : null;
        followOk = !!b.v.path && b.v.path.drawn && b.ok && !!dg && flat(dg) > 0.05 && cos !== null && cos > 0.9 && flat(dp) > 0.5 * flat(dg);
        follow = { gate: gi, builds: [a.path?.builds ?? null, b.v.path?.builds ?? null], gateMoved: dg && r3(flat(dg)), pathMoved: dp && r3(flat(dp)), cos: cos !== null ? r3(cos) : null, drawn: b.v.path?.drawn ?? null, tries };
        if (followOk) break;
    }
    judge('editorFollows', followOk, follow);

    // 9 key Home: the overview; every gate's number is found
    await page.mouse.move(W / 2, H - 40, { steps: 2 });
    await page.keyboard.press('Home');
    const ov = await until((x) => !!x.numbers && (x.numbers.found ?? x.numbers.labels?.length ?? 0) >= N, 4000);
    const nb = ov.v.numbers;
    judge('overviewNumbers', !!nb && (nb.found ?? -1) === N && nb.gates === N, { gates: N, found: nb ? nb.found ?? null : null, big: nb ? nb.labels?.length ?? null : null, small: nb && nb.small ? nb.small.length : null });
} catch (e) {
    res.error = String(e && e.message ? e.message : e).slice(0, 400);
} finally {
    await browser.close();
}
for (const n of NAMES) if (!res.steps[n]) judge(n, false, { why: 'not reached' });
res.pass = fails.length === 0;
res.fails = fails;
mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, JSON.stringify(res, null, 2));
console.log(JSON.stringify({ address: base, pass: res.pass, fails, steps: Object.fromEntries(NAMES.map((n) => [n, res.steps[n].ok ? 'PASS' : 'FAIL'])), error: res.error }));
process.exit(res.pass ? 0 : 1);
