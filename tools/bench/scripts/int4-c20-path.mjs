// Integration car 20 (train 7, the owner's message 92), 'Proved on the pilot's path': one pilot, one page, the MOUSE at 1536x730
// (device scale 1.25), a fresh profile, scan d752c7bd with its saved courses. What each lane proves alone meets here:
//   early   the link course's page, the scene's course list held (in the browser; no server is touched): the pointer locked by a
//           click into the scene, key Shift+B (car 19's waiting press: a line, the editor will open), then key B: the report form.
//           A sentence with W A S D and the hotkeys of every lane (Shift+B, P, Shift+G, Ctrl+Shift+G, K, B, H, T) is typed, half
//           of it before the list comes in and half after the editor opened behind the form: the text is whole, no key ran, the
//           drone stood; then the same keys with the focus on a tick box; the cross; the editor is open on the link's course
//   link    in that editor the START gate dragged by its arrow, Fly the course: the drone at START, facing through it
//   loaded  back to the editor, another saved course opened from its list: the same
//   made    the editor left by its Exit, key Shift+G and Build, Shift+B: the same with a generated course
//   menu    in that flight key P (the menu holds the video's size, a field), key P again: the flight goes on; Shift+G
//           with the menu up: the Generate window; then key P, the menu's Feedback: a sentence typed; the cross; the drone stood
//   top     the page's Feedback button: a sentence typed. A LOCAL site: the details ticked, Send
//   report  (local) the stored report, read as report-read.mjs prints it: every step above in order, the sections `start` (three
//           edits, three flights) and, with SECTIONS=start,generator, the generator's; no typed word in the file
// PASS of a START: the drone at most 1 m beside the gate's line, before it and at most 2.5 m from it, at most 15 degrees off (level
// pro: the start straight is 1.5 m).
// Usage: node tools/bench/scripts/int4-c20-path.mjs <site> <out.json>
// A local site (http://localhost..., with-site.mjs) with DATA_DIR sends one report to its own API. Any other site is READ ONLY:
// every request but GET, HEAD and OPTIONS is aborted and the form is closed without sending.
// env: SCENE, LINK, OTHER (the saved courses), WAIT_MS=120000, DEADLINE_S=900, SECTIONS=start. One JSON verdict, exit 1 on a FAIL.
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { pickBrowser } from '../src/chrome.mjs';
import { readReport } from './report-read.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const [siteArg, outPath] = process.argv.slice(2);
if (!siteArg || !outPath) { console.error('usage: int4-c20-path.mjs <site> <out.json>'); process.exit(2); }
const env = process.env;
const site = siteArg.replace(/\/+$/, '').replace(/\/en$/, '');
const LOCAL = /^http:\/\/(localhost|127\.0\.0\.1)[:/]/.test(`${site}/`) && !!env.DATA_DIR;
const SCENE = env.SCENE || 'd752c7bd', LINK = env.LINK || 'd752c7bd-ca576231', OTHER = env.OTHER || 'd752c7bd-82adfc8d';
const WAIT_MS = Number(env.WAIT_MS || 120000);
const SECTIONS = (env.SECTIONS || 'start').split(',');
const W = 1536, H = 730;
const FORM = '.panel.feedback', TEXT = '[data-testid=fb-message]', TOP = '[data-action="open-feedback"]';
const FIRST = 'I press WASD and it flies: wasd pbgkhmtr [0129] ', SECOND = 'then the editor came, was sad quagga';
const KEYS = ['w', 'a', 's', 'd', ' ', 'h', 'w', 'p', 'k', 'b', 'm', 'r', 'n', '9', 'Shift+KeyB', 'Shift+KeyG', 'Control+Shift+KeyG', 'Shift+KeyT', 'Delete', 'ArrowUp'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const r2 = (v) => (typeof v === 'number' ? Math.round(v * 100) / 100 : null);
const len = (a, b) => (a && b ? Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) : null);
const T0 = Date.now();

const out = { what: "car 20: the pilot's path (int4-c20-path.mjs)", site, local: LOCAL, scene: SCENE, link: LINK, other: OTHER, size: [W, H], dsf: 1.25, date: new Date().toISOString(), steps: [], errors: [], blocked: 0 };
const step = (name, ok, fact = {}) => {
    out.steps.push({ name, pass: !!ok, at: Math.round((Date.now() - T0) / 1000), ...fact });
    console.log(`[${((Date.now() - T0) / 1000).toFixed(0).padStart(4)}s] ${ok ? 'PASS' : 'FAIL'} ${name} ${JSON.stringify(fact).slice(0, 420)}`);
    return !!ok;
};
let browser = null;
const finish = () => {
    const failed = out.steps.filter((s) => !s.pass).map((s) => s.name);
    out.failed = failed;
    out.pass = failed.length === 0 && !out.error && out.errors.length === 0 && out.steps.length > 0;
    out.seconds = Math.round((Date.now() - T0) / 1000);
    mkdirSync(dirname(resolve(outPath)), { recursive: true });
    writeFileSync(outPath, `${JSON.stringify(out, null, 1).replace(/[^\x00-\x7f]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`)}\n`);
    console.log(JSON.stringify({ pass: out.pass, steps: out.steps.length, failed, error: out.error, errors: out.errors.slice(0, 3), seconds: out.seconds }));
    process.exit(out.pass ? 0 : 1);
};
setTimeout(() => { out.error = `not done after ${env.DEADLINE_S || 900} s`; void browser?.close().catch(() => null); finish(); }, Number(env.DEADLINE_S || 900) * 1000).unref();

/** the page now: the drone, the START gate in the flown world, the editor, the course, what stands on the screen */
const STATE = `(() => {
    const g = window.__gsfpv || {}, c = g.course || {}, e = c.editor || {}, ses = g.session || null, ui = document.querySelector('#ui');
    let v = null; try { v = window.__gsfpvEditView ? window.__gsfpvEditView() : null; } catch (x) { v = null; }
    const s = ses && ses.runner ? ses.runner.sim.s : null, tr = ses ? ses.transform : null, gates = v && v.course ? v.course.gates : null;
    const flown = (p) => (tr && p ? [0, 1, 2].map((k) => tr.s * p[k] + (tr.t[k] || 0)) : null);
    const look = (q) => { const [w, x, y, z] = q; return [-(2 * (x * z + w * y)), -(2 * (y * z - w * x)), -(1 - 2 * (x * x + y * y))]; };
    const shown = (q) => [...document.querySelectorAll(q)].filter((x) => x.getClientRects().length);
    return { status: g.status ?? null, lock: !!document.pointerLockElement, drone: s ? [s[0], s[1], s[2]] : null, nose: s ? look([s[6], s[7], s[8], s[9]]) : null,
        open: !!e.open, mode: v ? v.mode : null, selected: e.selected ?? null, n: gates ? gates.length : null, press: c.editPress ?? null, said: String(e.said || '').slice(0, 120), list: c.serverTracks ?? null,
        gate: gates && gates[0] ? { pos: flown(gates[0].pos), way: look(gates[0].quat) } : null,
        poses: gates ? JSON.stringify(gates.map((x) => [x.pos, x.quat])) : null, cam: v && v.cam ? JSON.stringify([v.cam.pos, v.cam.yaw, v.cam.pitch]) : null,
        track: c.track ? c.track.id : null, gates: c.gates ?? 0, source: c.source ?? null, starts: typeof c.starts === 'function' ? c.starts() : null,
        dialog: shown('[data-testid=gen-dialog]').length, form: shown('${FORM}').length > 0, windows: shown('.panel, .screen, .pause-menu, .life-ask').map((x) => x.className.split(' ').slice(0, 2).join('.')),
        hudOff: ui ? ui.classList.contains('hud-off') : null, size: tr ? tr.s : null, wallsOn: g.walls ? !!g.walls.on : null, chip: (document.querySelector('.mode-chip') || {}).textContent || null,
        text: (document.querySelector('${TEXT}') || {}).value ?? null, focus: document.activeElement ? document.activeElement.getAttribute('data-testid') : null,
        lines: shown('.msg-stack .msg-text').map((x) => (x.textContent || '').trim().slice(0, 120)) };
})()`;

/** where the drone stands to START: before it on its line, beside the line, the nose off its way */
function atStart(s, gate) {
    if (!s.drone || !gate) return { ok: false };
    const d = gate.pos.map((v, k) => v - s.drone[k]);
    const far = Math.hypot(...d), before = d[0] * gate.way[0] + d[1] * gate.way[1] + d[2] * gate.way[2];
    const beside = Math.sqrt(Math.max(0, far * far - before * before)), flat = Math.hypot(gate.way[0], gate.way[2]), nose = Math.hypot(s.nose[0], s.nose[2]);
    const off = flat > 0.2 && nose > 0.2 ? (Math.acos(Math.max(-1, Math.min(1, (s.nose[0] * gate.way[0] + s.nose[2] * gate.way[2]) / (flat * nose)))) * 180) / Math.PI : null;
    return { ok: beside <= 1 && before > 0 && before <= 2.5 && (off === null || off <= 15), beforeM: r2(before), besideM: r2(beside), offDeg: r2(off) };
}

try {
    const pick = pickBrowser({ expected: chromium.executablePath() });
    browser = await chromium.launch({ ...pick.launch, headless: true });
    const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1.25 });
    let letList = null;
    const held = new Promise((r) => { letList = r; });
    await ctx.route('**/*', async (route) => {
        const r = route.request(), u = new URL(r.url());
        const sends = !['GET', 'HEAD', 'OPTIONS'].includes(r.method());
        if (/google-analytics|googletagmanager|doubleclick/.test(u.host) || (sends && !(LOCAL && u.href === `${site}/api/report`))) { out.blocked++; return route.abort(); }
        if (u.pathname === '/api/tracks' && u.searchParams.get('scene') === SCENE) await held;
        return route.continue().catch(() => null);
    });
    const page = await ctx.newPage();
const zz = async (tag) => { try { const s = await page.evaluate(() => { const v = (x) => x.className + '#' + (x.dataset.testid || x.id || '') + (x.offsetParent ? '' : '(hid)'); const a = document.activeElement; const m = document.querySelector('.pause-menu'); const b = m && m.getBoundingClientRect(); return { t: Math.round(performance.now()), now: Date.now() % 1e6, active: a && a.tagName + '.' + a.className, lock: !!document.pointerLockElement, panels: Array.from(document.querySelectorAll('.panel, dialog, [role=dialog], .screen, .msg, [class*=wait]')).map(v).slice(0, 14), menu: b && [b.x, b.y, b.width, b.height].map(Math.round), status: window.__gsfpv?.status, hook: !!window.__gsfpv, long: (window.__long || []).splice(0).filter((x) => x[1] > 150) }; }); console.log('ZZ', tag, JSON.stringify(s)); } catch (e) { console.log('ZZ', tag, String(e).slice(0, 200)); } };
await page.addInitScript(() => { window.__long = []; new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__long.push([Math.round(e.startTime), Math.round(e.duration)]); }).observe({ entryTypes: ['longtask'] }); });
page.on('framenavigated', (f) => { if (f === page.mainFrame()) console.log('ZZ navigated', Date.now() % 1e6, f.url()); });
page.on('crash', () => console.log('ZZ crash'));
    page.on('pageerror', (e) => out.errors.push(String(e.message).slice(0, 200)));
    const state = () => page.evaluate(STATE);
    const until = async (ok, ms = WAIT_MS, every = 200) => {
        const end = Date.now() + ms;
        let s = await state();
        while (!ok(s) && Date.now() < end) { await sleep(every); s = await state(); }
        return { ok: ok(s), s };
    };
    const click = async (sel, ms = 8000) => {
        const ok = await page.locator(sel).first().click({ timeout: ms }).then(() => true, () => false);
        await sleep(300);
        return ok;
    };
    const there = (sel, ms = 8000) => page.waitForSelector(sel, { timeout: ms }).then(() => true, () => false);
    const gone = (sel, ms = 5000) => page.waitForSelector(sel, { state: 'detached', timeout: ms }).then(() => true, () => false);
    /** what changed behind the form: an empty list is right. `editorComes`: the waiting press opens the editor in that time */
    const changed = (a, b) => [
        ...(len(a.drone, b.drone) >= 0.01 ? [`the drone moved ${len(a.drone, b.drone).toFixed(2)} m`] : []),
        ...['open', 'mode', 'selected', 'poses', 'cam', 'track', 'dialog', 'hudOff', 'size', 'wallsOn', 'chip'].filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k])).map((k) => `${k}: ${String(a[k]).slice(0, 60)} -> ${String(b[k]).slice(0, 60)}`),
        ...(a.windows.join() !== b.windows.join() ? [`windows: ${a.windows} -> ${b.windows}`] : [])
    ];
    /** the sentence into the open form, then the hotkeys with the focus on a tick box; `name`: the step */
    async function write(name, text) {
        await sleep(300);
        const a = await state();
        const from = a.text ?? '';
        await page.keyboard.type(text, { delay: 12 });
        await page.keyboard.press('Shift+KeyG');
        await page.keyboard.press('Shift+KeyB');
        await page.keyboard.press('Control+Shift+KeyG');
        await sleep(250);
        const b = await state();
        const lost = changed(a, b);
        step(`${name}: every letter is in the text, nothing behind it moved`, b.text === `${from}${text}GB` && lost.length === 0, { focus: a.focus, ...(b.text === `${from}${text}GB` ? {} : { got: b.text }), changed: lost });
    }
    async function besideTheField(name) {
        await click('[data-testid=fb-kind-bug]');
        const kept = (await state()).text;
        await page.locator('[data-testid=fb-consent]').focus();
        const a = await state();
        for (const k of KEYS.filter((k) => k !== ' ')) await page.keyboard.press(k);
        await sleep(300);
        const b = await state();
        step(`${name}: the focus outside the text, ${KEYS.length - 1} keys run nothing`, changed(a, b).length === 0 && b.text === a.text, { kept: kept?.length ?? null, changed: changed(a, b) });
    }
    const closeForm = async (name) => {
        const x = await click(`${FORM} .panel-x`);
        step(`${name}: the cross closes the form`, x && (await gone(FORM)));
    };

    // ---------------------------------------------------------------- early: the waiting press and the form
    await page.goto(`${site}/en/fly/?scene=${SCENE}&course=${LINK}&nowarn=1&render=off&set.course.level=pro&set.input.howToFly=false`, { waitUntil: 'domcontentloaded', timeout: 120000 });
    const ready = await until((s) => s.status === 'ready' || s.status === 'error', 240000, 300);
    if (ready.s.status !== 'ready') throw new Error(`the scan did not open: ${ready.s.status}`);
    if (await there('.screen.radio [data-action="radio-keyboard"]', 15000)) await click('.screen.radio [data-action="radio-keyboard"]');
    await gone('.screen.radio');
    await page.mouse.click(W / 2, 460);
    const locked = await until((s) => s.lock, 5000);
    step('early: a click into the scene locks the pointer, the course list is still on its way', locked.ok && !(locked.s.list >= 0) && !locked.s.open, { lock: locked.s.lock, list: locked.s.list });
    await page.keyboard.press('Shift+KeyB');
    const waits = await until((s) => s.press !== null, 4000, 60);
    step('early: key Shift+B waits for the course with a line', waits.s.press === 'waits' && waits.s.lines.length > 0 && !waits.s.open, { press: waits.s.press, lines: waits.s.lines });
    await page.keyboard.press('KeyB');
    const form = await there(FORM);
    const b0 = await until((s) => s.focus === 'fb-message', 3000, 60);
    step('early: key B opens the form, the pointer is free, the text has the focus', form && b0.ok && !b0.s.lock && b0.s.text === '', { focus: b0.s.focus, lock: b0.s.lock, text: b0.s.text });
    await write('early, before the course', FIRST);
    letList();
    const came = await until((s) => s.open && s.track === LINK && (s.n ?? 0) > 0);
    step('early: the editor opens behind the form on the link course', came.ok && came.s.form, { open: came.s.open, form: came.s.form, track: came.s.track, windows: came.s.windows });
    await sleep(1500);
    await write('early, the editor behind the form', SECOND);
    await besideTheField('early');
    await closeForm('early');
    const ed = await state();
    step('early: the form closed, the editor is there and no other window', ed.open && ed.track === LINK && ed.dialog === 0 && ed.windows.length === 0, { windows: ed.windows, track: ed.track });

    // ---------------------------------------------------------------- START dragged, then fly
    /** a page point on the arrow `ax` of the selected gate, found by the editor's own hit test */
    const arrow = (ax) => page.evaluate((a) => {
        const v = window.__gsfpvEditView(), s = v && v.stand ? v.stand.screen : null;
        if (!s) return null;
        const dir = v.axes[a];
        let best = null;
        for (let r = 24; r < 200; r += 5) for (let k = 0; k < 72; k++) {
            const x = s[0] + r * Math.cos(k * Math.PI / 36), y = s[1] + r * Math.sin(k * Math.PI / 36);
            if (x < 5 || y < 60 || x > innerWidth - 5 || y > innerHeight - 5 || document.elementFromPoint(x, y)?.tagName !== 'CANVAS') continue;
            const m = window.__gsfpvEditHit(x, y);
            if (!m || m[0] !== 'move' || m[1] !== a) continue;
            const along = (x - s[0]) * dir[0] + (y - s[1]) * dir[1];
            if (!best || along > best.along) best = { x, y, along, dir };
        }
        return best;
    }, ax);
    async function moveStart() {
        await until((s) => s.mode === 'edit' && (s.n ?? 0) > 0, 10000);
        const from = (await state()).gate?.pos ?? null;
        for (let i = 0; i < 6; i++) {
            for (let k = 0; k < 40; k++) {
                const s = await state();
                if (s.selected === 0) break;
                if (!(await page.locator(`.ce-gatebar [data-bar="${s.selected > (s.n ?? 0) / 2 ? 'next' : 'prev'}"]`).first().click({ timeout: 1500 }).then(() => true, () => false))) await page.keyboard.press('Tab');
            }
            await page.keyboard.press('KeyF');
            await sleep(700);
            const p = await arrow(['x', 'z', 'y'][i % 3]);
            if (!p) continue;
            const sign = i < 3 ? 1 : -1;
            await page.mouse.move(p.x, p.y, { steps: 3 });
            await sleep(100);
            await page.mouse.down();
            let m = 0;
            for (let k = 1; k <= 40 && m < 2; k++) {
                const x = p.x + sign * p.dir[0] * 14 * k, y = p.y + sign * p.dir[1] * 14 * k;
                if (x < 8 || y < 70 || x > W - 8 || y > H - 8) break;
                await page.mouse.move(x, y);
                await sleep(40);
                m = len(from, (await state()).gate?.pos) ?? 0;
            }
            await page.mouse.up();
            await sleep(400);
            if ((len(from, (await state()).gate?.pos) ?? 0) > 0.3) break;
        }
        if (await page.locator('[data-warn="keep"]').first().isVisible().catch(() => false)) await click('[data-warn="keep"]', 2000);
        return len(from, (await state()).gate?.pos);
    }
    async function flyFromStart(name, wanted) {
        const s0 = await state();
        const moved = await moveStart();
        const g = await state();
        const pressed = await page.locator('.ce-topbar [data-top="fly"]').first().click({ timeout: 8000 }).then(() => true, () => false);
        const f = await until((s) => s.mode === 'fly', 10000, 40);
        const at = atStart(f.s, g.gate);
        const said = f.s.starts?.flights?.at(-1) ?? null;
        step(`${name}: START dragged by the mouse, Fly: the drone at START, facing through it`, pressed && f.ok && at.ok && moved > 0.3 && wanted(s0), {
            course: g.track, source: said?.source ?? null, gates: g.n, movedM: r2(moved), ...at, gate: g.gate?.pos.map(r2), drone: f.s.drone?.map(r2)
        });
    }
    const backToEdit = async () => { await click('.ce-topbar [data-top="fly"]'); return (await until((s) => s.mode === 'edit', 10000)).ok; };
    const yes = async () => { for (let i = 0; i < 2 && (await there('.life-ask [data-ask="yes"]', 1500)); i++) await click('.life-ask [data-ask="yes"]'); };

    await flyFromStart('link', (s) => s.track === LINK);

    await backToEdit();
    await click('.ce-topbar [data-top="course"]');
    await click('.ce-menu [data-item="courses"]');
    const row = `.ce-list .ce-row[data-id="${OTHER}"] button.ce-open`;
    await there(row, 20000);
    await page.locator(row).first().scrollIntoViewIfNeeded().catch(() => null);
    const pressedRow = await click(row);
    await yes();
    // the START dragged above is not saved: the page says so, and the same press again drops it
    const first = await until((s) => s.track === OTHER, 4000);
    if (!first.ok) await click(row);
    const other = await until((s) => s.open && s.track === OTHER && (s.n ?? 0) > 0, 60000);
    step('loaded: another saved course opens from the list', pressedRow && other.ok && (first.ok || first.s.said !== ''), { track: other.s.track, asked: first.ok ? null : first.s.said });
    await flyFromStart('loaded', (s) => s.track === OTHER);

    await backToEdit();
    await click('.ce-topbar [data-top="exit"]');
    if (await there('.ce-exit-ask [data-exit="leave"]', 3000)) await click('.ce-exit-ask [data-exit="leave"]');
    const left = await until((s) => !s.open, 10000);
    step('made: the editor is left by Exit', left.ok);
    await page.keyboard.press('Shift+KeyG');
    const dialog = await there('[data-action="gen-build"]', 15000);
    const t1 = Date.now();
    await click('[data-action="gen-build"]');
    const made = await until((s) => s.gates > 0 && s.source === 'generated' && s.dialog === 0, WAIT_MS, 250);
    step('made: key Shift+G and Build lay a course', dialog && made.ok, { track: made.s.track, gates: made.s.gates, seconds: Math.round((Date.now() - t1) / 1000), windows: made.s.windows, lines: made.s.lines });
    await sleep(600);
    await page.keyboard.press('Shift+KeyB');
    await until((s) => s.open && (s.n ?? 0) > 0, 30000);
    await sleep(600);
    await flyFromStart('made', (s) => s.source === 'generated');

    // ---------------------------------------------------------------- the form by the menu and by the top button
    // the drone card of the menu holds the page for seconds on a machine without a graphics card
    const menuUp = async () => { await page.keyboard.press('KeyP'); return there('.pause-menu', 45000); };
    const up = await menuUp();
    const size = await page.locator('.pause-menu [data-testid=video-export-size]').count();
    await page.keyboard.press('KeyP');
    step('menu: with the video size in it key P opens the menu and key P goes on flying', up && size === 1 && (await gone('.pause-menu', 20000)), { size });
    if (await page.locator('.pause-menu').count()) await click('.pause-menu .panel-x');
    await menuUp();
    await page.keyboard.press('Shift+KeyG');
    step('menu: key Shift+G beside its item opens the Generate window', await there('[data-testid=gen-dialog]', 20000));
    await page.keyboard.press('Escape');
    await gone('[data-testid=gen-dialog]');
    await menuUp();
    const item = page.locator('[data-action="pause.feedback"]').first();
    if (!(await item.isVisible().catch(() => false))) await click('[data-action="menu-more"]', 3000);
    let why = null;
    await zz('menu up'); await page.screenshot({ path: outPath + '.menu.png' }).catch(() => 0);
    const more = setInterval(() => void zz('while'), 500);
    const byMenu = await item.click({ timeout: 5000 }).then(() => true, (e) => { why = String(e.message || e).slice(0, 700); return false; });
    clearInterval(more); await zz('after'); await page.screenshot({ path: outPath + '.after.png' }).catch(() => 0);
    step('menu: the pause menu opens the form', byMenu && (await there(FORM)), why ? { why } : {});
    await page.locator(TEXT).click({ timeout: 5000 }).catch(() => null);
    await write('menu', FIRST);
    await closeForm('menu');
    for (let i = 0; i < 2 && (await page.locator('.pause-menu').count()); i++) { await page.keyboard.press('Escape'); await sleep(400); }
    step('top: the Feedback button opens the form', (await click(TOP)) && (await there(FORM)));
    await page.locator(TEXT).click({ timeout: 5000 }).catch(() => null);
    await write('top', FIRST);
    if (!LOCAL) {
        await closeForm('top');
    } else {
        // ------------------------------------------------------------ the report, as the lead reads it
        await click('[data-testid="fb-consent"]');
        await click('[data-action="feedback-send"]');
        step('report: sent to the local API', await there('[data-testid=fb-done-id]', 30000));
        const dir = join(env.DATA_DIR, 'reports');
        const files = readdirSync(dir).filter((n) => n.endsWith('.json')).sort();
        const raw = readFileSync(join(dir, files.at(-1)), 'utf8');
        const stored = JSON.parse(raw);
        const text = readReport(stored, {});
        writeFileSync(join(dirname(resolve(outPath)), 'int4-c20-report.txt'), text);
        const events = stored.diagnostics?.trail?.events ?? [];
        const is = (k, n, more = () => true) => (e) => e.k === k && (n instanceof RegExp ? n.test(e.n) : e.n === n) && more(e.d ?? {});
        const formOpened = is('dialog', /feedback/, (d) => d.opened), typed = is('field', 'fb-message', (d) => d.characters > 10 && !d.takenByThePage);
        const drag = is('editor', 'changed.drag', (d) => (Array.isArray(d.changed) ? d.changed[0]?.gate === 0 : false)), flew = is('editor', 'mode.fly');
        const ORDER = [
            ['early: key Shift+B', is('key', 'course.edit')], ['early: key B', is('key', 'feedback.open')], ['early: the form', formOpened], ['early: the editor opened', is('editor', 'opened')], ['early: the text', typed],
            ['link: START dragged', drag], ['link: flown', flew], ['loaded: the other course', is('course', 'on screen', (d) => d.id === OTHER)], ['loaded: START dragged', drag], ['loaded: flown', flew],
            ['made: Exit', is('editor', 'closed')], ['made: key Shift+G', is('key', 'course.generate')], ['made: Build', is('button', 'gen-build')], ['made: the course', is('course', 'on screen', (d) => d.gates > 0)],
            ['made: key Shift+B', is('key', 'course.edit')], ['made: START dragged', drag], ['made: flown', flew],
            ['menu: the form', formOpened], ['menu: the text', typed], ['top: the button', is('button', 'open-feedback')], ['top: the form', formOpened], ['top: Send', is('button', 'feedback-send')]
        ];
        let at = -1;
        const missing = [];
        for (const [name, ok] of ORDER) {
            const i = events.findIndex((e, n) => n > at && ok(e));
            if (i < 0) missing.push(name); else at = i;
        }
        step('report: every step of the path is in the trail, in order', missing.length === 0 && /\nTIMELINE \(/.test(text), { steps: ORDER.length, missing, events: events.length });
        // a hotkey typed into the form must not be in the trail as an action that ran: B and Shift+B once and twice, Shift+G once
        const ran = (n) => events.filter(is('key', n)).length;
        const ids = [...new Set(events.filter((e) => e.k === 'key').map((e) => e.n))];
        step('report: no key typed into the form ran', ran('course.edit') === 2 && ran('feedback.open') === 1 && ran('course.generate') === 2 && !ids.some((n) => /hud|voice|sonic|reset|respawn|course\.toggle|quick/i.test(n)), { keys: ids, edit: ran('course.edit'), generate: ran('course.generate') });
        const start = stored.diagnostics?.start ?? null;
        const flights = start?.flights ?? [];
        step('report: SECTION start holds the three edits and the three flights', start?.count?.edits >= 3 && flights.length >= 3 && flights.every((f) => f.spawnToGateM <= 2.7) && /\nSECTION start\n/.test(text), {
            edits: start?.count?.edits ?? null, flights: flights.map((f) => `${f.source} ${f.spawnToGateM}`)
        });
        for (const s of SECTIONS.filter((x) => x !== 'start')) step(`report: SECTION ${s} is there`, stored.diagnostics?.[s] !== undefined && text.includes(`\nSECTION ${s}\n`), { bytes: JSON.stringify(stored.diagnostics?.[s] ?? null).length });
        const inside = ['quagga', 'it flies', 'pbgkhmtr'].filter((s) => JSON.stringify(stored.diagnostics).includes(s));
        step('report: no typed word in the diagnostics', inside.length === 0, { inside, bytes: raw.length });
    }
} catch (e) {
    out.error = String(e?.stack ?? e).slice(0, 500);
} finally {
    await Promise.race([browser?.close().catch(() => null), sleep(8000)]);
}
finish();
