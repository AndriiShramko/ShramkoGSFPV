// Lane m92-type (the owner's message 92 of 2026-12-21): "I want to send a bug report and cannot write anything: I press W
// and it moves me in the simulator". The pilot's own path with the MOUSE and the keyboard at 1536x730, device scale 1.25,
// fresh profiles. Five parts, side by side in one browser (render=off):
//   flight   keyboard pilot: the report form opened by the top button, by key B in the air (pointer locked, W held) and by the
//            pause menu; a sentence with every letter, digit and hotkey into the text and the e-mail field; the other tabs;
//            the keys with the focus on a tick box; the report sent to a LOCAL API and read back from its reports.jsonl
//   editor   a pilot with a (stubbed) gamepad: sticks and buttons move while the form is open; then Shift+G, a course, Shift+B,
//            and the form opened by the mouse over the course editor (the owner's case): English and Russian text, W held;
//            the course's name and title fields; the Generate dialog's distances over the editor
//   windows  every other window of the pause menu: each text, number and select field in it (found in the page, not listed here)
//   settings every group of the Settings window, the same way, on two pages
//   site     the landing pages: every field of the page and the site's own Feedback form
// A field passes when it holds exactly what was typed and nothing behind it changed: the drone (< 1 cm, < 0.5 degree), the edit
// camera, the course's gates, the windows on the screen, the scene's size, the walls, the flight mode.
// Usage: node tools/bench/scripts/m92-type-accept.mjs <dist folder | https address> <out.json> [part,part]
// With a dist folder the probe serves it (serve-csp.mjs, PORT or 8720) and starts apps/api/server.py (API_PORT or 8721) on a
// fresh DATA_DIR. With an address (the live site) it is READ ONLY: every request that is not a GET, HEAD or OPTIONS is aborted,
// the form is closed without sending, and only the parts flight, editor and site run (4 page loads).
// env: SCENE (d10c5638), COURSE_MS (120000), SHOT=<png> (the form over the editor). Exit 1 on a failure.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pickBrowser } from '../src/chrome.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const [where, outFile, partArg] = process.argv.slice(2);
if (!where || !outFile) { console.error('usage: m92-type-accept.mjs <dist folder | https address> <out.json> [part,part]'); process.exit(2); }
const env = process.env;
const LOCAL = !/^https?:/.test(where);
const PORT = Number(env.PORT ?? 8720);
const API_PORT = Number(env.API_PORT ?? 8721);
const ORIGIN = LOCAL ? `http://localhost:${PORT}` : where.replace(/\/+$/, '').replace(/\/en$/, '');
const SCENE = env.SCENE ?? 'd10c5638'; // a small scan with walls and a course in about 20 s
const COURSE_MS = Number(env.COURSE_MS ?? 120000);
const PARTS = (partArg ?? (LOCAL ? 'flight,editor,windows,settings,site' : 'flight,editor,site')).split(',').filter((p) => LOCAL || ['flight', 'editor', 'site'].includes(p));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const t0 = Date.now();

const out = { probe: 'm92-type-accept', where: LOCAL ? 'local build' : ORIGIN, live: !LOCAL, scene: SCENE, viewport: '1536x730@1.25', date: new Date().toISOString(), parts: PARTS, steps: [], blocked: [], errors: [] };
const check = (part, name, pass, detail = {}) => {
    out.steps.push({ part, name, pass: !!pass, at: Math.round((Date.now() - t0) / 1000), ...detail });
    console.log(`${part} | ${name} ${pass ? 'PASS' : `FAIL ${JSON.stringify(detail).slice(0, 420)}`}`);
};

// ------------------------------------------------------------------ the page's state behind a field
const SNAP = () => {
    const g = window.__gsfpv || {};
    const s = g.session && g.session.runner ? g.session.runner.sim.s : null;
    const c = g.course || {};
    let v = null;
    try { v = window.__gsfpvEditView ? window.__gsfpvEditView() : null; } catch { v = null; }
    const e = c.editor || {};
    let poses = [];
    try { poses = c.gatePoses ? c.gatePoses() : []; } catch { poses = []; }
    const r = (x) => Math.round(x * 1e4) / 1e4;
    const ui = document.querySelector('#ui');
    return {
        pos: s ? [s[0], s[1], s[2]].map(r) : null, quat: s ? [s[6], s[7], s[8], s[9]] : null,
        eye: v && v.cam ? [...v.cam.pos, v.cam.yaw, v.cam.pitch].map(r) : null,
        behind: {
            editor: e.open ? `${v ? v.mode : ''} gate ${e.selected}` : null, gates: poses.map((p) => [...p.pos, ...(p.quat || [])].map((x) => Math.round(x * 1e3) / 1e3).join(' ')).join(' | '),
            size: g.session && g.session.transform ? r(g.session.transform.s) : null,
            windows: [...document.querySelectorAll('.panel, .screen, [aria-modal="true"], .life-ask, .ce-menu')].filter((x) => x.getClientRects().length).map((x) => x.className.replace(' searching', '').slice(0, 60)),
            walls: g.walls ? !!g.walls.on : null, hudOff: ui ? ui.classList.contains('hud-off') : null, full: !!document.fullscreenElement,
            chip: (document.querySelector('.mode-chip') || {}).textContent || null, path: location.pathname, scene: new URL(location.href).searchParams.get('scene')
        }
    };
};
const far = (a, b) => (a && b ? Math.hypot(...a.map((x, i) => x - b[i])) : a === b ? 0 : Infinity);
const turn = (a, b) => (a && b ? (4 * Math.asin(Math.min(1, Math.min(far(a, b), far(a, b.map((x) => -x))) / 2)) * 180) / Math.PI : a === b ? 0 : Infinity);
/** what changed behind the field: an empty list is right */
const leaks = (a, b) => {
    const l = [];
    if (far(a.pos, b.pos) >= 0.01) l.push(`drone moved ${far(a.pos, b.pos).toFixed(2)} m`);
    if (turn(a.quat, b.quat) >= 0.5) l.push(`drone turned ${turn(a.quat, b.quat).toFixed(1)} deg`);
    if ((a.eye === null) !== (b.eye === null) || far(a.eye, b.eye) >= 0.01) l.push(`edit camera moved ${a.eye && b.eye ? far(a.eye, b.eye).toFixed(2) : '?'}`);
    for (const k of Object.keys(a.behind)) if (JSON.stringify(a.behind[k]) !== JSON.stringify(b.behind[k])) l.push(`${k}: ${JSON.stringify(a.behind[k]).slice(0, 70)} -> ${JSON.stringify(b.behind[k]).slice(0, 70)}`);
    return l;
};

// ------------------------------------------------------------------ what a pilot types
const SENTENCE = 'The quick brown fox jumps over the lazy dog, WASD pbgkmr [x] 0123456789 -=+.';
/** Russian as the owner writes it (escaped: gate B18), typed as his layout sends it: the key's own code with a Cyrillic letter */
const RUSSIAN = '\u043d\u0435 \u0445\u043e\u0447\u0435\u0442 \u043b\u043e\u043a\u0430\u043b\u044c\u043d\u043e \u0433\u0435\u043d\u0435\u0440\u0438\u0440\u043e\u0432\u0430\u0442\u044c';
const LAYOUT = new Map([
    ...[...'\u0439\u0446\u0443\u043a\u0435\u043d\u0433\u0448\u0449\u0437'].map((c, i) => [c, `Key${'QWERTYUIOP'[i]}`]), ['\u0445', 'BracketLeft'], ['\u044a', 'BracketRight'],
    ...[...'\u0444\u044b\u0432\u0430\u043f\u0440\u043e\u043b\u0434'].map((c, i) => [c, `Key${'ASDFGHJKL'[i]}`]), ['\u0436', 'Semicolon'], ['\u044d', 'Quote'],
    ...[...'\u044f\u0447\u0441\u043c\u0438\u0442\u044c'].map((c, i) => [c, `Key${'ZXCVBNM'[i]}`]), ['\u0431', 'Comma'], ['\u044e', 'Period'], [' ', 'Space']
]);
async function typeRussian(page, text) {
    const cdp = await page.context().newCDPSession(page);
    for (const c of text) {
        const code = LAYOUT.get(c);
        const vk = code.startsWith('Key') ? code.charCodeAt(3) : { BracketLeft: 219, BracketRight: 221, Semicolon: 186, Quote: 222, Comma: 188, Period: 190, Space: 32 }[code];
        await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key: c, code, text: c, unmodifiedText: c, windowsVirtualKeyCode: vk });
        await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: c, code, windowsVirtualKeyCode: vk });
    }
    await cdp.detach();
}
/** a key held as a keyboard does it: one press, then repeats (30 a second) */
async function hold(page, key, ms) {
    await page.keyboard.down(key);
    const end = Date.now() + ms;
    let n = 1;
    while (Date.now() < end) { await sleep(33); await page.keyboard.down(key); n++; }
    await page.keyboard.up(key);
    return n;
}
const FIELD = 'input:not([type=range]):not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit]):not([type=reset]):not([type=file]), textarea, select';
/** marks every field a pilot sees inside `scope` and says what it is */
const MARK = ([scope, sel]) => {
    const list = [];
    document.querySelectorAll('[data-m92]').forEach((x) => x.removeAttribute('data-m92'));
    for (const root of document.querySelectorAll(scope)) for (const el of root.querySelectorAll(sel)) {
        const b = el.getBoundingClientRect();
        if (el.disabled || el.tabIndex < 0 || b.width < 2 || b.height < 2 || getComputedStyle(el).visibility === 'hidden') continue;
        el.setAttribute('data-m92', String(list.length));
        list.push({ tag: el.tagName.toLowerCase(), type: el.type, readonly: !!el.readOnly, max: el.maxLength > 0 ? el.maxLength : null, name: (el.getAttribute('data-testid') || el.className.toString().split(' ')[0] || el.id || el.getAttribute('aria-label') || el.name || '').slice(0, 40) });
    }
    return list;
};
const VALUE = (sel) => { const el = document.querySelector(sel); return el ? { value: el.value, focus: document.activeElement === el } : null; };

/** One field: a click into it, the text, the hotkeys; it must hold what was typed and nothing behind it may change. */
async function typeInto(page, part, name, sel, f, o = {}) {
    const loc = page.locator(sel).first();
    try {
        await loc.scrollIntoViewIfNeeded({ timeout: 10000 });
        // a select is focused by its label's way (a click opens the browser's own list, outside the page)
        if (f.tag === 'select') await loc.focus(); else await loc.click({ timeout: 10000 });
    } catch (e) { return check(part, name, false, { error: String(e.message || e).split('\n')[0].slice(0, 160) }); }
    const before = await page.evaluate(SNAP);
    const text = f.tag === 'textarea' || ['text', 'search', 'url', 'email'].includes(f.type);
    let want = null;
    let got = null;
    if (f.readonly || f.tag === 'select') {
        for (const k of ['w', 'a', 's', 'd', 'g', 'm', 'Shift+KeyG', 'Shift+KeyB']) await page.keyboard.press(k);
    } else if (text) {
        await page.keyboard.press('Control+KeyA');
        await page.keyboard.press('Backspace');
        const all = o.full ? SENTENCE : 'wasd PBGKMR [f] 0129';
        await page.keyboard.type(all);
        await page.keyboard.press('Shift+KeyG');
        await page.keyboard.press('Shift+KeyB');
        await page.keyboard.press('Control+Shift+KeyG');
        want = `${all}GB`;
        if (o.russian) { await page.keyboard.press('Space'); await typeRussian(page, RUSSIAN); want += ` ${RUSSIAN}`; }
        if (f.max) want = want.slice(0, f.max);
        // the arrows move the text cursor: the letter lands before the last one
        await page.keyboard.press('ArrowLeft');
        await page.keyboard.press('Backspace');
        want = want.slice(0, -2) + want.slice(-1);
        await page.keyboard.press('End');
        if (o.holdMs) {
            const n = await hold(page, 'w', o.holdMs);
            want = (want + 'w'.repeat(n)).slice(0, f.max ?? undefined);
        }
        got = (await page.evaluate(VALUE, sel))?.value;
    } else {
        await page.keyboard.press('Control+KeyA');
        await page.keyboard.press('Backspace');
        await page.keyboard.type('w1s2');
        want = '12';
        got = (await page.evaluate(VALUE, sel))?.value;
        await page.keyboard.press('ArrowUp');
        await page.keyboard.press('ArrowDown');
    }
    await sleep(120);
    const after = await page.evaluate(SNAP);
    const l = leaks(before, after);
    const ok = want === null || got === want;
    check(part, name, ok && l.length === 0, { field: `${f.tag}${f.tag === 'input' ? ` ${f.type}` : ''}${f.readonly ? ' (read only)' : ''}`, ...(ok ? {} : { want: want.slice(-90), got: String(got).slice(-90) }), leaks: l });
    return ok;
}
/** Every field of the window `scope`. */
async function typeAll(page, part, label, scope, o = {}) {
    const list = await page.evaluate(MARK, [scope, FIELD]);
    for (let i = 0; i < list.length; i++) await typeInto(page, part, `${label}: ${list[i].name} ${i}`, `[data-m92="${i}"]`, list[i], o);
    return list.length;
}

// ------------------------------------------------------------------ pages
const PAD_ID = 'Xbox 360 Controller (XInput STANDARD GAMEPAD)';
const PAD_KEY = `gp:${PAD_ID}:4:17:standard`;
/** the wizard's setup of a standard pad in Mode 2 (scripts/w6-mode3-probe.mjs); button 0 arms */
const PAD_PROFILE = {
    version: 1, deviceKey: PAD_KEY, deviceName: PAD_ID, created: '2026-11-28T10:00:00.000Z', wizard: 2, deadband: 0.02, angleMode: null, mode: 2,
    axes: { roll: { index: 2, invert: false, center: 0, min: -1, max: 1 }, pitch: { index: 3, invert: true, center: 0, min: -1, max: 1 }, throttle: { index: 1, invert: true, center: 0, min: -1, max: 1 }, yaw: { index: 0, invert: false, center: 0, min: -1, max: 1 } },
    arm: { kind: 'button', bit: 0, toggle: true }
};
function installPad(id) {
    const s = { axes: [0, 1, 0, 0], buttons: 0, ts: performance.now() };
    window.__pad = { set(axes, buttons) { if (axes) s.axes = axes.slice(); if (buttons !== undefined) s.buttons = buttons; s.ts = performance.now(); } };
    const buttons = Array.from({ length: 17 }, (_, i) => ({ get pressed() { return ((s.buttons >> i) & 1) === 1; }, get value() { return (s.buttons >> i) & 1; }, touched: false }));
    const pad = { id, index: 0, connected: true, mapping: 'standard', vibrationActuator: null, get axes() { return s.axes; }, buttons, get timestamp() { return s.ts; } };
    Object.defineProperty(Navigator.prototype, 'getGamepads', { value: () => [pad, null, null, null], configurable: true });
}
const pick = pickBrowser({ expected: chromium.executablePath() });
const browser = await chromium.launch({ ...pick.launch, headless: true });
async function newPage(part) {
    const ctx = await browser.newContext({ viewport: { width: 1536, height: 730 }, deviceScaleFactor: 1.25 });
    await ctx.route('**/*', (route) => {
        const r = route.request();
        const u = r.url();
        const sends = !['GET', 'HEAD', 'OPTIONS'].includes(r.method());
        // the one thing this probe sends: a report, to the local API it started
        if (/google-analytics|googletagmanager|doubleclick/.test(u) || (sends && !(LOCAL && u.startsWith(`${ORIGIN}/api/report`)))) {
            out.blocked.push(`${r.method()} ${u.slice(0, 100)}`);
            return route.abort();
        }
        return route.continue();
    });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => out.errors.push(`${part}: ${String(e.message).slice(0, 160)}`));
    return page;
}
const flyUrl = `${ORIGIN}/en/fly/?scene=${SCENE}&nowarn=1&render=off&set.input.howToFly=false`;
async function ready(page) {
    await page.waitForFunction(() => ['ready', 'error'].includes(window.__gsfpv && window.__gsfpv.status), null, { timeout: 90000 });
    await page.waitForFunction(() => !!(window.__gsfpv.session && window.__gsfpv.session.baseCollision), null, { timeout: 60000 }).catch(() => 0);
}
const gone = (page, sel, ms = 3000) => page.waitForSelector(sel, { state: 'detached', timeout: ms }).then(() => true, () => false);
const there = (page, sel, ms = 15000) => page.waitForSelector(sel, { timeout: ms }).then(() => true, () => false);
const FORM = '.panel.feedback';
const TOP = '[data-action="open-feedback"]';
/** what lies over a window: the share of a 16 x 16 grid of its points where the page paints something else, also a layer that
 *  lets the mouse through (a gate's number); the tag of ?render=off is the probe's own */
const covered = (page, sel) => page.evaluate((q) => {
    const el = document.querySelector(q);
    if (!el) return { over: 1, by: ['no window'] };
    const b = el.getBoundingClientRect();
    const by = {};
    let n = 0;
    const all = new CSSStyleSheet();
    all.replaceSync('* { pointer-events: auto !important; } .test-mode-tag { display: none !important; }');
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, all];
    const paints = (x) => { const s = getComputedStyle(x); return s.visibility !== 'hidden' && s.opacity !== '0' && (s.backgroundColor !== 'rgba(0, 0, 0, 0)' || s.backgroundImage !== 'none' || x instanceof SVGElement || [...x.childNodes].some((c) => c.nodeType === 3 && c.data.trim())); };
    const grid = Array.from({ length: 256 }, (_, i) => {
        const pile = document.elementsFromPoint(b.left + b.width * ((i % 16) + 0.5) / 16, b.top + b.height * ((i >> 4) + 0.5) / 16);
        const own = pile.findIndex((x) => el.contains(x));
        return (own < 0 ? pile : pile.slice(0, own)).find(paints);
    });
    document.adoptedStyleSheets = document.adoptedStyleSheets.filter((x) => x !== all);
    for (const t of grid) {
        if (t) { n++; const c = t.closest('[class]'); const k = c ? `${c.tagName}.${c.getAttribute('class')}`.slice(0, 40) : t.tagName; by[k] = (by[k] ?? 0) + 1; }
    }
    return { over: n / 256, by: Object.entries(by).sort((x, y) => y[1] - x[1]).slice(0, 4).map(([k, v]) => `${k} ${v}`) };
}, sel);
async function onTop(page, part, label, sel) {
    const c = await covered(page, sel);
    check(part, `${label}: nothing lies over the window`, c.over === 0, c);
}
/** the pause menu, then its item (under "more" when the menu is short) */
async function menuItem(page, id) {
    if (!(await page.locator('.pause-menu').count())) await page.keyboard.press('Escape');
    await there(page, '.pause-menu', 45000); // its drone card holds a page without a graphics card for seconds
    const item = page.locator(`[data-action="${id}"]`).first();
    if (!(await item.isVisible().catch(() => false))) await page.locator('[data-action="menu-more"]').first().click({ timeout: 15000 }).catch(() => 0);
    return item.click({ timeout: 20000 }).then(() => true, () => false);
}
async function closeByEscape(page, part, label, sel) {
    const a = await page.evaluate(SNAP);
    const up = () => page.evaluate(() => [...document.querySelectorAll('.panel, [data-panel]')].filter((x) => x.getClientRects().length).map((x) => `${x.className} ${x.dataset.panel ?? ''} z${getComputedStyle(x).zIndex}`.slice(0, 70)));
    const were = await up();
    await page.keyboard.press('Escape');
    const closed = await gone(page, sel, 6000);
    const left = closed ? [] : await up();
    if (!closed) await page.locator(`${sel} .panel-x`).first().click({ timeout: 2000 }).catch(() => 0); // the cross, so the next step starts clean
    await sleep(150);
    const b = await page.evaluate(SNAP);
    check(part, `${label}: Escape closes the window and nothing else`, closed && a.behind.editor === b.behind.editor && a.behind.gates === b.behind.gates, { closed, ...(closed ? {} : { were, left }), editor: [a.behind.editor, b.behind.editor] });
}
/** the text and e-mail field of the open form */
async function formFields(page, part, label, o) {
    await typeInto(page, part, `${label}: text`, '[data-testid=fb-message]', { tag: 'textarea', type: 'textarea', max: null }, { full: true, ...o });
    await typeInto(page, part, `${label}: e-mail`, '[data-testid=fb-contact]', { tag: 'input', type: 'text', max: 200 }, { full: true });
}
/** the form open, the focus on a control that is no field: no key flies and no hotkey fires */
async function offField(page, part, label) {
    await page.locator('[data-testid=fb-kind-bug]').click();
    await page.locator('[data-testid=fb-consent]').focus();
    const a = await page.evaluate(SNAP);
    for (const k of ['w', 'r', 'v', 'c', 'm', 'h', 'n', 'o', 'p', 'l', 'b', '9', '[', ']', 'Shift+KeyG', 'Shift+KeyB', 'Control+Shift+KeyG', 'Shift+KeyT', 'Delete', 'ArrowUp']) await page.keyboard.press(k);
    await hold(page, 'w', 400);
    await sleep(200);
    const l = leaks(a, await page.evaluate(SNAP));
    check(part, `${label}: focus on a tick box, 20 hotkeys and W held: nothing behind`, l.length === 0, { leaks: l });
}

async function flight() {
    const part = 'flight';
    const page = await newPage(part);
    await page.goto(`${flyUrl}&set.input.play=easy`, { waitUntil: 'load', timeout: 60000 });
    await ready(page);
    if (await there(page, '.screen.radio [data-action=radio-keyboard]', 4000)) await page.locator('[data-action=radio-keyboard]').click();
    await gone(page, '.screen.radio');
    await sleep(500);

    // 1 the top button, the pointer free
    await page.locator(TOP).click();
    check(part, 'the top button opens the form', await there(page, FORM));
    await formFields(page, part, 'top button', { russian: true });
    for (const k of ['idea', 'drone', 'coop']) {
        await page.locator(`[data-testid=fb-kind-${k}]`).click();
        await typeAll(page, part, `tab ${k}`, FORM);
    }
    // what he wrote is kept (lane m93-fix): the form comes again on the tab he left, with his text
    await page.locator('[data-testid=fb-kind-bug]').click();
    const wrote = await page.locator('[data-testid=fb-message]').inputValue();
    await closeByEscape(page, part, 'top button', FORM);

    // 2 key B in the air, the pointer locked and W held
    await page.mouse.click(768, 440);
    await sleep(400);
    const lock = await page.evaluate(() => !!document.pointerLockElement);
    await hold(page, 'Space', 900);
    await page.keyboard.down('w');
    await sleep(300);
    await page.keyboard.down('b');
    const open = await there(page, FORM);
    await page.keyboard.down('b'); // the key's own repeat
    await sleep(150);
    const s0 = await page.evaluate(SNAP);
    await sleep(1000);
    const s1 = await page.evaluate(SNAP);
    await page.keyboard.up('b');
    await page.keyboard.up('w');
    const st = await page.evaluate(() => ({ lock: !!document.pointerLockElement, text: document.querySelector('[data-testid=fb-message]')?.value ?? null, focus: document.activeElement?.getAttribute('data-testid') ?? null }));
    check(part, 'key B in the air opens the form, the pointer is free, the drone holds with W down', open && lock && !st.lock && leaks(s0, s1).length === 0, { lock, ...st, leaks: leaks(s0, s1) });
    check(part, 'key B: the text field has the focus, holds what he wrote before and no b', wrote.length > 0 && st.focus === 'fb-message' && st.text === wrote, { ...st, wrote });
    await formFields(page, part, 'key B', { holdMs: 2000 });
    await offField(page, part, 'key B');
    await closeByEscape(page, part, 'key B', FORM);
    await page.mouse.click(768, 440);
    await sleep(500);
    check(part, 'a click into the scene takes the pointer lock back', await page.evaluate(() => !!document.pointerLockElement));

    // 3 the pause menu
    check(part, 'the pause menu opens the form', (await menuItem(page, 'pause.feedback')) && (await there(page, FORM)));
    await formFields(page, part, 'pause menu', {});
    if (!LOCAL) return closeByEscape(page, part, 'pause menu', FORM);

    // 4 the report goes to the local API: Enter in the e-mail field sends it
    await page.locator('[data-testid=fb-message]').click();
    await page.keyboard.press('Control+KeyA');
    await page.keyboard.type(`${SENTENCE} `);
    await typeRussian(page, RUSSIAN);
    await page.keyboard.press('Enter');
    await page.keyboard.type('second line');
    await page.locator('[data-testid=fb-contact]').click();
    await page.keyboard.press('Control+KeyA');
    await page.keyboard.type('pilot.wasd@example.com');
    await page.keyboard.press('Enter');
    const id = await page.waitForSelector('[data-testid=fb-done-id]', { timeout: 15000 }).then((e) => e.textContent(), () => null);
    const file = join(DATA, 'reports.jsonl');
    const rec = existsSync(file) ? readFileSync(file, 'utf8').trim().split('\n').map((x) => JSON.parse(x)).find((r) => r.id === id) : null;
    check(part, 'the report is stored with the full text and the e-mail', !!rec && rec.message === `${SENTENCE} ${RUSSIAN}\nsecond line` && rec.contact === 'pilot.wasd@example.com', { id, stored: rec ? { message: rec.message.slice(0, 200), contact: rec.contact } : null });
}

async function editor() {
    const part = 'editor';
    const page = await newPage(part);
    await page.addInitScript(installPad, PAD_ID);
    // the pad's setup is in the browser before the page starts, as after the wizard: written by a first look at the page's store
    await page.goto(flyUrl, { waitUntil: 'load', timeout: 60000 });
    await ready(page);
    await page.evaluate(([p, key]) => {
        const s = window.__gsfpv.prefs;
        const f = s.export();
        f.collections.radioProfiles = { v: 1, items: { [key]: p }, last: { kind: 'gamepad', key } };
        s.importFile(f, 'replace');
        s.flush();
    }, [PAD_PROFILE, PAD_KEY]);
    await page.reload({ waitUntil: 'load' });
    await ready(page);
    await page.waitForFunction(() => window.__gsfpv.controls && window.__gsfpv.controls.source === 'gamepad', null, { timeout: 15000 }).catch(() => 0);
    await gone(page, '.screen.radio', 2000);
    const pad = (axes, buttons) => page.evaluate(([a, b]) => window.__pad.set(a, b), [axes, buttons]);
    const tap = async () => { await pad(null, 1); await sleep(150); await pad(null, 0); await sleep(150); };
    /** the sticks to their ends and back, the arm button twice, while the form is open */
    const wiggle = async () => { for (const a of [[1, -1, 1, -1], [-1, -1, -1, 1], [0, 1, 0, 0]]) { await pad(a, 0); await sleep(250); } await tap(); await pad([0, -1, 1, 1], 0); await sleep(300); await tap(); await pad([0, 1, 0, 0], 0); };

    // 1 in the air on the pad: the form by the mouse, the sticks move
    await sleep(500);
    await tap();
    await pad([0, -0.2, 0, 0], 0);
    const g0 = await page.evaluate(SNAP);
    let g1 = g0;
    // a loaded machine: up to 20 s; a press of the arm button the page did not see is made again while the motors stand (review, finding 1)
    for (let i = 0; i < 100 && far(g0.pos, g1.pos) <= 0.01; i++) {
        await sleep(200);
        if (i % 15 === 14 && !(await page.evaluate(() => !!window.__gsfpv.session.sim?.armed))) { await pad([0, 1, 0, 0], 0); await sleep(200); await tap(); await pad([0, -0.2, 0, 0], 0); }
        g1 = await page.evaluate(SNAP);
    }
    await page.locator(TOP).click();
    const open = await there(page, FORM);
    await sleep(100);
    const a = await page.evaluate(SNAP);
    await wiggle();
    const l = leaks(a, await page.evaluate(SNAP));
    check(part, 'a gamepad in the air: the drone flew, and holds while the form is open and the sticks move', open && far(g0.pos, g1.pos) > 0.01 && l.length === 0, { flew: far(g0.pos, g1.pos), leaks: l });
    await formFields(page, part, 'gamepad', {});
    await closeByEscape(page, part, 'gamepad', FORM);
    if (await page.evaluate(() => !!window.__gsfpv.session.sim?.armed)) await tap();

    // 2 a course, then the editor over it
    await page.keyboard.press('Shift+KeyG');
    if (await there(page, '[data-testid=gen-dialog]')) {
        await typeAll(page, part, 'Generate dialog', '[data-testid=gen-dialog]');
        await page.locator('[data-action="gen-gaps-reset"]').click({ timeout: 2000 }).catch(() => 0); // the level's own distances again
        await page.locator('[data-testid=gen-dialog] [data-action="gen-build"]').click();
    }
    const made = await page.waitForFunction(() => { const c = window.__gsfpv.course; return c && c.gates > 0 && c.drawn > 0; }, null, { timeout: COURSE_MS }).then(() => true, () => false);
    if (!made) return check(part, 'a course for the editor', false, { ms: COURSE_MS, box: await page.evaluate(() => document.querySelector('[data-testid=gen-noroom]')?.textContent ?? null) });
    await sleep(500);
    await page.keyboard.press('Shift+KeyB');
    await page.waitForFunction(() => window.__gsfpv.course.editor && window.__gsfpv.course.editor.open, null, { timeout: 20000 });
    await sleep(800);

    // 3 the owner's case: the form over the course editor
    await page.keyboard.down('w'); // the edit camera flies: the press on Feedback must stop it
    await sleep(250);
    await page.locator(TOP).click();
    check(part, 'the top button opens the form over the course editor', await there(page, FORM));
    await onTop(page, part, 'over the editor', FORM);
    await sleep(120);
    const e0 = await page.evaluate(SNAP);
    await sleep(700);
    const e1 = await page.evaluate(SNAP);
    await page.keyboard.up('w');
    check(part, 'over the editor: the key held when the form opened is let go', leaks(e0, e1).length === 0, { leaks: leaks(e0, e1) });
    await formFields(page, part, 'over the editor', { russian: true, holdMs: 2000 });
    if (env.SHOT) await page.screenshot({ path: env.SHOT });
    const p0 = await page.evaluate(SNAP);
    await wiggle();
    check(part, 'over the editor: the sticks and the arm button move nothing', leaks(p0, await page.evaluate(SNAP)).length === 0, { leaks: leaks(p0, await page.evaluate(SNAP)) });
    await offField(page, part, 'over the editor');
    for (const k of ['idea', 'drone']) {
        await page.locator(`[data-testid=fb-kind-${k}]`).click();
        await typeAll(page, part, `over the editor, tab ${k}`, FORM);
    }
    await closeByEscape(page, part, 'over the editor', FORM);
    const back = await page.evaluate(SNAP);
    await hold(page, 'w', 300);
    check(part, 'the form closed: key W moves the edit camera again', far(back.eye, (await page.evaluate(SNAP)).eye) > 0.05);

    // 4 the editor's own fields and the other windows over it
    if (!(await page.locator('.ce-name').isVisible().catch(() => false))) await page.locator('.ce-topbar [data-top="save"]').click({ timeout: 3000 }).catch(() => 0);
    check(part, 'the editor shows its name and title fields', (await typeAll(page, part, 'editor window', '.course-editor')) >= 2);
    await page.keyboard.press('Escape');
    for (const [act, sel] of [['open-settings', '.panel.settings'], ['share-top', '.panel.share'], ['open-messages', '.panel.messages-panel']]) {
        const b = page.locator(`.top-actions [data-action="${act}"]`).first();
        if (!(await b.count())) continue;
        await b.click();
        if (!(await there(page, sel))) { check(part, `${act} opens over the editor`, false); continue; }
        await onTop(page, part, `${act} over the editor`, sel);
        if (act === 'open-messages') { await closeByEscape(page, part, `${act} over the editor`, sel); continue; }
        await typeInto(page, part, `${act} over the editor`, act === 'open-settings' ? '[data-testid=settings-search]' : `${sel} .share-url`, act === 'open-settings' ? { tag: 'input', type: 'search', max: null } : { tag: 'input', type: 'text', readonly: true, max: null });
        await closeByEscape(page, part, `${act} over the editor`, sel);
    }
}

async function windows() {
    const part = 'windows';
    const page = await newPage(part);
    await page.goto(`${flyUrl}&set.input.play=easy&set.ui.menuLevel=expert`, { waitUntil: 'load', timeout: 60000 });
    await ready(page);
    if (await there(page, '.screen.radio [data-action=radio-keyboard]', 4000)) await page.locator('[data-action=radio-keyboard]').click();
    await gone(page, '.screen.radio');
    await sleep(400);
    let n = 0;
    for (const [id, sel] of [['pause.rooms', '.panel'], ['pause.import', '.panel'], ['pause.share', '.panel.share'], ['pause.course', '.gen-dialog'], ['pause.scene', '.screen.scenes'], ['pause.radio', '.screen.radio']]) {
        if (!(await menuItem(page, id)) || !(await there(page, sel))) { check(part, `${id} opens`, false); continue; }
        await sleep(200);
        n += await typeAll(page, part, id, sel);
        await page.keyboard.press('Escape');
        if (!(await gone(page, sel, 6000))) await page.locator(`${sel} .panel-x, ${sel} [data-action$="close"]`).first().click({ timeout: 1500 }).catch(() => 0);
        await sleep(150);
    }
    check(part, 'fields were found', n >= 8, { fields: n });
}

async function settings() {
    const part = 'settings';
    // the groups are shared out over two pages: about 60 fields
    const run = async (half) => {
        const page = await newPage(part);
        await page.goto(`${flyUrl}&set.input.play=easy&set.ui.menuLevel=expert`, { waitUntil: 'load', timeout: 60000 });
        await ready(page);
        if (await there(page, '.screen.radio [data-action=radio-keyboard]', 4000)) await page.locator('[data-action=radio-keyboard]').click();
        await gone(page, '.screen.radio');
        await sleep(400);
        if (!(await menuItem(page, 'pause.settings')) || !(await there(page, '.panel.settings'))) return check(part, 'the settings open', false);
        let n = 0;
        if (half === 0) {
            n += await typeAll(page, part, 'search', '.set-tools');
            await page.locator('[data-testid=settings-search]').fill('');
        }
        const groups = await page.locator('.set-rail-btn').count();
        for (let i = half; i < groups; i += 2) {
            await page.locator('.set-rail-btn').nth(i).click();
            n += await typeAll(page, part, `group ${await page.locator('.set-rail-btn').nth(i).getAttribute('data-group')}`, '.set-main');
        }
        await closeByEscape(page, part, `settings ${half + 1}`, '.panel.settings');
        return n;
    };
    const n = await Promise.all([run(0), run(1)]);
    check(part, 'fields were found', n[0] + n[1] >= 20, { fields: n });
}

async function site() {
    const part = 'site';
    const page = await newPage(part);
    await page.goto(`${ORIGIN}/en/`, { waitUntil: 'load', timeout: 60000 });
    await sleep(500);
    const n = await typeAll(page, part, 'landing', 'main');
    await page.locator('[data-testid=feedback-open]').first().click();
    check(part, "the site's Feedback button opens its form", await there(page, '[data-testid=feedback]'));
    const m = await typeAll(page, part, 'site form', '[data-testid=feedback]', { full: true, russian: true, holdMs: 500 });
    check(part, 'fields were found', n >= 3 && m >= 2, { landing: n, form: m });
}

// ------------------------------------------------------------------ run
const kids = [];
let DATA = null;
try {
    if (LOCAL) {
        DATA = mkdtempSync(join(env.TEMP_DIR ?? tmpdir(), 'm92-type-'));
        kids.push(spawn(process.execPath, [join(REPO, 'tools', 'bench', 'scripts', 'serve-csp.mjs'), resolve(where), String(PORT)], { env: { ...env, API_PROXY: `http://127.0.0.1:${API_PORT}` }, stdio: 'ignore' }));
        kids.push(spawn('python', [join(REPO, 'apps', 'api', 'server.py')], { env: { ...env, DATA_DIR: DATA, PORT: String(API_PORT), PUBLIC_ORIGIN: ORIGIN, TG_BOT_TOKEN: '', TG_CHAT_ID: '', MIN_FREE_GB: '0' }, stdio: 'ignore' }));
        for (let i = 0; i < 60; i++) {
            const up = await Promise.all([`${ORIGIN}/en/`, `http://127.0.0.1:${API_PORT}/api/health`].map((u) => fetch(u).then(() => true, () => false)));
            if (up.every(Boolean)) break;
            await sleep(250);
        }
    }
    const all = { flight, editor, windows, settings, site };
    await Promise.all(PARTS.map((p) => all[p]().catch((e) => check(p, 'the part ran to its end', false, { error: String(e.message || e).split('\n')[0].slice(0, 240) }))));
} finally {
    await browser.close();
    for (const k of kids) k.kill();
}
const failed = out.steps.filter((s) => !s.pass);
out.pass = failed.length === 0 && out.steps.length > 0 && out.errors.length === 0;
out.seconds = Math.round((Date.now() - t0) / 1000);
mkdirSync(dirname(resolve(outFile)), { recursive: true });
writeFileSync(outFile, JSON.stringify(out, null, 1).replace(/[^\x00-\x7f]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`)); // ASCII, as every file of evidence/
console.log(JSON.stringify({ pass: out.pass, steps: out.steps.length, failed: failed.length, errors: out.errors.slice(0, 3), seconds: out.seconds }));
process.exit(out.pass ? 0 : 1);
