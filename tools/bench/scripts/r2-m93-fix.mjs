// The second independent check of lane m93-fix: its own cases for the captured mouse, with the keys and the mouse of the system.
// Every press has a person's length (the key goes down, 120 ms, the key comes up): the lane's own cases use presses of a few ms.
//   maket makeb makelevel makegen makeadd   a making begun by Shift+T, Shift+B, the pause menu's level, the pause menu's window, Add here:
//          one Escape ends it and nothing else; no late course; then the pilot flies on with the keys and the mouse
//   stand  the course stands: he flies on; Shift+B: the editor, its test flight with a window over it, back to the flight
//   win    windows by key in flight, one of them with a long press; two windows, one long press
//   away   Alt+Tab during a making and back, over a window, in the flight
//   pad    a controller: the mouse is never captured, Escape and the keys as before, the sticks fly
//   topf tope topb   every button of the top row once and twice: in flight and from the pause menu, over the editor, beside the form
// Usage: node tools/bench/scripts/r2-m93-fix.mjs <dist folder> <out.json> <case,case>     (under xvfb-run with openbox)
import { createRequire } from 'node:module';
import { spawn, execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pickBrowser } from '../src/chrome.mjs';
import { Chrome } from './m93-fix-keys.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const [dist, outFile, caseArg] = process.argv.slice(2);
const env = process.env;
const PORT = Number(env.PORT ?? 8900), API = PORT + 1, ORIGIN = `http://localhost:${PORT}`;
const SCENE = env.SCENE ?? 'd10c5638';
const URL0 = `${ORIGIN}/en/fly/?scene=${SCENE}&nowarn=1&render=off&set.input.howToFly=false&set.input.play=easy`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const out = { probe: 'r2-m93-fix', cases: caseArg, steps: [], notes: [], errors: [] };
const check = (part, name, pass, detail = {}) => {
    out.steps.push({ part, name, pass: !!pass, ...detail });
    console.log(`${part} | ${name} ${pass ? 'PASS' : 'FAIL'} ${pass && !detail.show ? '' : JSON.stringify(detail).slice(0, 700)}`);
    return !!pass;
};
const note = (s) => { out.notes.push(s); console.log(`note | ${s}`); };
const x = (...a) => execFileSync('xdotool', a.map(String), { encoding: 'utf8' }).trim();
/** a person's press */
const press = async (k, ms = 120) => { x('keydown', k); await sleep(ms); x('keyup', k); };
const pick = pickBrowser({ expected: chromium.executablePath() });

const brief = (s) => ({ windows: s.windows, making: s.making, box: s.box, course: s.course, editor: s.editor, testFlight: s.testFlight, paused: s.paused, lock: s.lock, says: s.says, focus: s.focus, esc: s.escHeard });
const free = (s) => s.windows.length === 0 && !s.box && !s.paused && !s.making;
const STATE = () => { const s = window.__gsfpv.session.runner.sim.s; return Array.from(s).slice(0, 13).map((v) => Math.round(v * 1000) / 1000); };
const start = async (part, slow = 0, capture = true) => {
    const c = await Chrome.start(pick.executable, URL0, slow, out.errors);
    if (!capture) return c;
    if (check(part, 'a click in the scene captures the mouse', await c.capture(), brief(await c.look()))) return c;
    await c.close();
    return null;
};
/** one press of Escape: what was up, what is up 1.2 s later */
async function esc(c, ms = 120) {
    const a = await c.look();
    await press('Escape', ms);
    await sleep(1200);
    return [a, await c.look()];
}
/** the pilot flies on: a click where the page asks for one, then the keys and the mouse move the drone */
async function flyOn(c, part, name) {
    let s = await c.look();
    const by = s.lock ? 'the mouse was captured already' : `the page says: ${s.says ?? 'nothing'}`;
    const asked = s.lock || !!s.says;
    if (!s.lock) await c.capture();
    s = await c.look();
    const a = await c.eval(STATE);
    await press('space', 1900);
    const b = await c.eval(STATE);
    await press('w', 700);
    const d = await c.eval(STATE);
    await sleep(700);
    const e = await c.eval(STATE);
    for (let i = 0; i < 30; i++) { x('mousemove_relative', '--', 12, 0); await sleep(16); }
    await sleep(700);
    const f = await c.eval(STATE);
    const far = (p, q) => Math.round(Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) * 100) / 100;
    const turn = (p, q) => Math.round(Math.max(...[6, 7, 8, 9].map((i) => Math.abs(p[i] - q[i]))) * 1000) / 1000;
    const end = await c.look();
    check(part, `${name}: he flies on: the page asks for the click or has the mouse, Space and W move the drone, the mouse turns it`,
        asked && s.lock && free(s) && far(a, b) > 0.2 && far(b, d) + far(d, e) > 0.2 && turn(e, f) > 0.05, { by, up: far(a, b), w: far(b, d), idleTurn: turn(d, e), mouseTurn: turn(e, f), end: brief(end), show: 1 });
}
/** Escape in the flight opens the pause menu alone, the next closes it */
async function menuRound(c, part, name) {
    if (!(await c.look()).lock) await c.capture();
    await sleep(1500);
    let [, s] = await esc(c);
    check(part, `${name}: then Escape opens the pause menu alone`, s.paused && s.windows.length === 1 && !s.lock, brief(s));
    [, s] = await esc(c);
    check(part, `${name}: and the next one closes it`, free(s), brief(s));
}
const visible = (c, sel) => c.eval((q) => { const e = document.querySelector(q); return !!e && e.getClientRects().length > 0 && e.checkVisibility(); }, sel);
/** a click of the system on something in the pause menu, brought into sight first */
async function menuClick(c, sel) {
    if (!(await visible(c, sel))) { if (await visible(c, '[data-action=menu-more]')) { await c.click('[data-action=menu-more]'); await sleep(400); } }
    if (!(await c.eval((q) => { const e = document.querySelector(q); e?.scrollIntoView({ block: 'center' }); return !!e; }, sel))) return false;
    await sleep(300);
    await c.click(sel);
    return true;
}

const ways = {
    maket: ['Shift+T', async () => press('shift+t')],
    makeb: ['Shift+B', async () => press('shift+b')],
    makelevel: ["the pause menu's level", async (c) => { await press('p'); await c.until(5000, (s) => s.windows.length > 0); await sleep(500); return menuClick(c, '.pause-menu [data-action=course-level-easy], .pause-menu [data-testid=course-level] button'); }],
    makegen: ["the pause menu's window of a new course", async (c) => {
        await press('Escape'); await c.until(5000, (s) => s.windows.length > 0); await sleep(500);
        await menuClick(c, '.pause-menu [data-action="pause.course"]');
        await sleep(900);
        return menuClick(c, '[data-action=gen-build]');
    }],
    makeadd: ['Add here over a course', async (c) => {
        await c.eval(() => { window.__slow = 0; });
        await press('shift+t');
        await c.until(120000, (s) => s.course !== 'none' && !s.making);
        await sleep(1500);
        await c.eval(() => { window.__slow = 8000; });
        if (!(await c.look()).lock) await c.capture();
        await press('shift+g'); await c.until(5000, (s) => s.windows.length > 0); await sleep(500);
        if (!(await visible(c, '[data-action=gen-where-add]'))) return false;
        await c.click('[data-action=gen-where-add]'); await sleep(300);
        return menuClick(c, '[data-action=gen-build]');
    }]
};
const gates = (c) => c.eval(() => window.__gsfpv.course.gates || 0);
const making = (part) => async () => {
    const [name, begin] = ways[part];
    const c = await start(part, 8000);
    if (!c) return;
    const did = await begin(c);
    await c.until(20000, (s) => s.making);
    await sleep(900);
    let a = await c.look(), s;
    const had = await gates(c);
    if (check(part, `${name}: the making is on and the mouse is free for its Cancel`, a.making && !a.lock, { did, had, ...brief(a), buttons: a.making ? undefined : await c.eval(() => [...document.querySelectorAll('.panel [data-action]')].map((e) => e.dataset.action).join(' ').slice(0, 400)) })) {
        [a, s] = await esc(c);
        check(part, `${name}: ONE Escape ends the making, no menu, the flight goes on`, free(s), { before: brief(a), after: brief(s) });
        if (!free(s)) note(`${part}: log ${JSON.stringify(await c.eval(() => window.__log.slice(-16)))}`);
        const late = await c.until(12000, (y) => y.making || y.editor || (had === 0 && y.course !== 'none'));
        const now = await gates(c);
        check(part, `${name}: nothing comes late, the old course is as it was`, !late.making && !late.editor && now === had, { had, now, ...brief(late) });
        await flyOn(c, part, name);
        await menuRound(c, part, name);
        // the same making again, ended by its Cancel with the mouse
        if (part === 'maket') {
            if (!(await c.look()).lock) await c.capture();
            await press('shift+t');
            await c.until(20000, (y) => y.making);
            await sleep(900);
            await c.click('[data-action=gen-progress-cancel]');
            await sleep(1200);
            s = await c.look();
            check(part, 'Cancel pressed with the mouse ends the making, he flies on with the mouse', free(s) && (s.lock || !!s.says), brief(s));
        }
    }
    await c.close();
};

async function stand() {
    const part = 'stand';
    let c = await start(part, 1500), s, a;
    if (!c) return;
    await press('shift+t');
    s = await c.until(120000, (y) => y.course !== 'none' && !y.making);
    await sleep(800);
    s = await c.look();
    if (check(part, 'Shift+T: the course stands and the flight goes on', s.course !== 'none' && free(s), brief(s))) { await flyOn(c, part, 'the course stands'); await menuRound(c, part, 'the course stands'); }
    // the editor by the key over a course, with the mouse captured
    if (!(await c.look()).lock) await c.capture();
    await press('shift+b');
    s = await c.until(60000, (y) => y.editor);
    await sleep(1200); s = await c.look();
    if (check(part, 'Shift+B: the editor is open, the mouse is free', s.editor && !s.lock && s.windows.length === 0, brief(s))) {
        await press('space');
        s = await c.until(8000, (y) => y.testFlight);
        await sleep(600);
        check(part, 'Space: the test flight', s.testFlight, brief(s));
        x('mousemove', 700, 560); x('click', 1); await sleep(700);
        note(`a click in the test flight captures the mouse: ${(await c.look()).lock}`);
        const p = await c.eval(STATE);
        await press('space', 1500); await press('w', 800);
        const q = await c.eval(STATE);
        check(part, 'the keys fly in the test flight', Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) > 0.2, { p: p.slice(0, 3), q: q.slice(0, 3) });
        for (const [k, w] of [['b', 'the report form'], ['p', 'the pause menu']]) {
            await press(k);
            s = await c.until(4000, (y) => y.windows.length > 0);
            await sleep(500); s = await c.look();
            if (!check(part, `${w} opens over the test flight by its key`, s.windows.length === 1 && s.testFlight, brief(s))) continue;
            [a, s] = await esc(c);
            check(part, `one Escape closes ${w} alone, the test flight goes on`, s.windows.length === 0 && s.testFlight && !s.paused, { before: brief(a), after: brief(s) });
        }
        [a, s] = await esc(c);
        check(part, 'one Escape leads from the test flight to the editor', s.editor && !s.testFlight && s.windows.length === 0, { before: brief(a), after: brief(s) });
        [a, s] = await esc(c);
        check(part, 'one Escape leaves the editor, no menu', !s.editor && free(s), { before: brief(a), after: brief(s) });
        await flyOn(c, part, 'after the editor');
    }
    await c.close();
}

async function win() {
    const part = 'win', c = await start(part);
    if (!c) return;
    let s, a;
    for (const [k, w] of [['b', 'feedback'], ['o', 'settings'], ['l', 'share'], ['shift+j', 'messages'], ['9', 'rooms-panel'], ['k', ''], ['shift+g', 'gen-dialog'], ['p', 'pause']]) {
        if (!(await c.look()).lock) await c.capture();
        const had = (await c.look()).lock;
        await press(k);
        s = await c.until(5000, (y) => y.windows.length > 0);
        await sleep(600); s = await c.look();
        if (!check(part, `key ${k}: one window, the mouse is free`, had && s.windows.length === 1 && s.windows[0].includes(w) && !s.lock, { had, ...brief(s) })) { if (s.windows.length) await esc(c); continue; }
        const ms = k === 'o' || k === 'p' ? 900 : 120;
        [a, s] = await esc(c, ms);
        check(part, `key ${k}: one Escape (${ms} ms) closes it and nothing else`, free(s), { before: brief(a), after: brief(s) });
        const t = await c.until(3000, (y) => y.lock || y.says);
        check(part, `key ${k}: he has the mouse again or the page asks for a click`, t.lock || !!t.says, { ...brief(t), show: 1 });
    }
    // two windows and one long press
    if (!(await c.look()).lock) await c.capture();
    await press('o'); await c.until(5000, (y) => y.windows.length > 0); await sleep(500);
    await c.click('.top-actions [data-action=open-feedback]'); await c.until(4000, (y) => y.windows.length > 1); await sleep(400);
    [a, s] = await esc(c, 1100);
    check(part, 'the form over Settings, Escape held for 1.1 s: the form alone goes', a.windows.length === 2 && s.windows.join() === 'settings' || (a.windows.length === 2 && s.windows.length === 1 && /settings/.test(s.windows[0])), { before: brief(a), after: brief(s) });
    [a, s] = await esc(c);
    check(part, 'the next one closes Settings', free(s), { before: brief(a), after: brief(s) });
    await flyOn(c, part, 'after all the windows');
    await menuRound(c, part, 'after all the windows');
    await c.close();
}

/** another window of the system over the page */
const other = (c) => c.json('version').then(async (v) => {
    const w = new WebSocket(v.webSocketDebuggerUrl);
    await new Promise((ok) => { w.onopen = ok; });
    w.send(JSON.stringify({ id: 1, method: 'Target.createTarget', params: { url: 'about:blank', newWindow: true } }));
    await sleep(1500);
    w.close();
});
async function away() {
    const part = 'away', c = await start(part, 25000);
    if (!c) return;
    await other(c);
    let s = await c.look(), a;
    check(part, 'a window of the system over the captured flight: the pause menu waits', !s.focus && !s.lock && s.paused && s.windows.length === 1, brief(s));
    x('key', 'alt+Tab'); await sleep(1200);
    [a, s] = await esc(c);
    check(part, 'back by Alt+Tab, one Escape closes the menu', a.focus && free(s), { before: brief(a), after: brief(s) });
    if (!(await c.look()).lock) await c.capture();
    x('key', 'alt+Tab'); await sleep(1500);
    s = await c.look();
    check(part, 'Alt+Tab in the flight: the pause menu waits, one window', !s.focus && s.paused && s.windows.length === 1, brief(s));
    x('key', 'alt+Tab'); await sleep(1200);
    await esc(c);
    if (!(await c.look()).lock) await c.capture();
    await press('shift+t');
    await c.until(20000, (y) => y.making); await sleep(600);
    x('key', 'alt+Tab'); await sleep(1500);
    s = await c.look();
    check(part, 'Alt+Tab during a making: it goes on, no menu over it', !s.focus && s.making && s.windows.length === 0, brief(s));
    x('key', 'alt+Tab'); await sleep(1200);
    s = await c.look();
    check(part, 'back during the making: it is still on, nothing opened', s.focus && s.making && s.windows.length === 0, brief(s));
    [a, s] = await esc(c);
    check(part, 'then one Escape ends it, he flies on', a.making && free(s) && (s.lock || !!s.says), { before: brief(a), after: brief(s) });
    if (!(await c.look()).lock) await c.capture();
    await press('o'); await c.until(4000, (y) => y.windows.length > 0); await sleep(400);
    x('key', 'alt+Tab'); await sleep(1300); x('key', 'alt+Tab'); await sleep(1300);
    s = await c.look();
    check(part, 'Alt+Tab and back over Settings: Settings alone is open', s.focus && s.windows.length === 1 && /settings/.test(s.windows[0]), brief(s));
    [a, s] = await esc(c);
    check(part, 'one Escape closes it', free(s), { before: brief(a), after: brief(s) });
    await flyOn(c, part, 'after Alt+Tab');
    await c.close();
}

const PAD_ID = 'Xbox 360 Controller (XInput STANDARD GAMEPAD)', PAD_KEY = `gp:${PAD_ID}:4:17:standard`;
const ax = (index, invert) => ({ index, invert, center: 0, min: -1, max: 1 });
const PAD_PROFILE = { version: 1, deviceKey: PAD_KEY, deviceName: PAD_ID, created: '2026-11-28T10:00:00.000Z', wizard: 2, deadband: 0.02, angleMode: null, mode: 2, axes: { roll: ax(2, false), pitch: ax(3, true), throttle: ax(1, true), yaw: ax(0, false) }, arm: { kind: 'button', bit: 0, toggle: true } };
function installPad(id) {
    const s = { axes: [0, 1, 0, 0], buttons: 0, ts: performance.now() };
    window.__pad = { set(axes, buttons) { if (axes) s.axes = axes.slice(); if (buttons !== undefined && buttons !== null) s.buttons = buttons; s.ts = performance.now(); } };
    const buttons = Array.from({ length: 17 }, (_, i) => ({ get pressed() { return ((s.buttons >> i) & 1) === 1; }, get value() { return (s.buttons >> i) & 1; }, touched: false }));
    const pad = { id, index: 0, connected: true, mapping: 'standard', vibrationActuator: null, get axes() { return s.axes; }, buttons, get timestamp() { return s.ts; } };
    Object.defineProperty(Navigator.prototype, 'getGamepads', { value: () => [pad, null, null, null], configurable: true });
}
async function pad() {
    const part = 'pad', c = await start(part, 6000, false);
    await c.send('Page.addScriptToEvaluateOnNewDocument', { source: `(${installPad})(${JSON.stringify(PAD_ID)})` });
    await c.eval((p, key) => {
        const s = window.__gsfpv.prefs, f = s.export();
        f.collections.radioProfiles = { v: 1, items: { [key]: p }, last: { kind: 'gamepad', key } };
        s.importFile(f, 'replace'); s.flush();
    }, PAD_PROFILE, PAD_KEY);
    await c.go(URL0);
    await sleep(2500);
    const source = await c.eval(() => window.__gsfpv.controls?.source ?? null);
    if (!check(part, 'the controller is the input', source === 'gamepad', { source, ...brief(await c.look()) })) return void (await c.close());
    const set = (axes, buttons) => c.eval((a, b) => window.__pad.set(a, b), axes, buttons ?? null);
    x('mousemove', 700, 560); x('click', 1); await sleep(900);
    let s = await c.look(), a;
    check(part, 'a click in the scene captures nothing', !s.lock && s.windows.length === 0, brief(s));
    const fly = async (name) => {
        const p = await c.eval(STATE);
        await set(null, 1); await sleep(200); await set(null, 0); await sleep(300);
        await set([0, -0.5, 0, -0.4], 0); await sleep(1800);
        const q = await c.eval(STATE);
        await set([0, 1, 0, 0], 0); await sleep(1500);
        await set(null, 1); await sleep(200); await set(null, 0); await sleep(300);
        return check(part, `${name}: the sticks fly the drone`, Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) > 0.1, { p: p.slice(0, 3), q: q.slice(0, 3) });
    };
    await fly('at the start');
    [a, s] = await esc(c);
    check(part, 'Escape opens the pause menu', s.paused && s.windows.length === 1, brief(s));
    [a, s] = await esc(c);
    check(part, 'the next one closes it', free(s), brief(s));
    [a, s] = await esc(c, 900);
    check(part, 'a long press is one press: the menu is open', s.paused && s.windows.length === 1, brief(s));
    await esc(c);
    for (const k of ['b', 'o', 'l', 'shift+g', 'k']) {
        await press(k);
        s = await c.until(5000, (y) => y.windows.length > 0); await sleep(500);
        if (!check(part, `key ${k} opens one window`, s.windows.length === 1, brief(s))) continue;
        [a, s] = await esc(c);
        check(part, `one Escape closes the window of key ${k}`, free(s), { before: brief(a), after: brief(s) });
    }
    for (const k of ['shift+t', 'shift+b']) {
        await press(k);
        await c.until(20000, (y) => y.making); await sleep(700);
        a = await c.look();
        if (!check(part, `${k}: the making is on`, a.making, brief(a))) continue;
        [a, s] = await esc(c);
        const late = await c.until(9000, (y) => y.course !== 'none' || y.editor);
        check(part, `${k}: one Escape ends it, nothing comes late`, free(s) && late.course === 'none' && !late.editor, { after: brief(s), late: brief(late) });
    }
    await c.eval(() => { window.__slow = 0; });
    await press('shift+t');
    s = await c.until(120000, (y) => y.course !== 'none' && !y.making); await sleep(800);
    s = await c.look();
    check(part, 'the course stands and the flight goes on', s.course !== 'none' && free(s) && !s.lock, brief(s));
    await fly('after the course');
    const log = await c.eval(() => window.__log.filter((l) => /ask|captured/.test(l)));
    check(part, 'the page never asked for the mouse', log.length === 0, { log: log.slice(0, 6) });
    await c.close();
}

// ------------------------------------------------------------------ the top row
const ROW = () => [...document.querySelectorAll('.top-actions .btn, .top-actions button')].filter((b, i, l) => l.indexOf(b) === i && b.getClientRects().length && b.checkVisibility()).map((b, i) => {
    const r = b.getBoundingClientRect();
    b.dataset.r2 = b.dataset.action || b.className.replace(/\s+/g, '.') || String(i);
    let at = null;
    for (const k of [0.5, 0.15, 0.85]) for (const m of [0.5, 0.2, 0.8]) { const px = r.left + r.width * k, py = r.top + r.height * m; if (!at && b.contains(document.elementFromPoint(px, py))) at = [px, py]; }
    return { id: b.dataset.r2, at, disabled: b.disabled, text: `${b.textContent.trim()}|${b.getAttribute('aria-pressed') ?? ''}|${b.getAttribute('aria-label') ?? ''}|${b.className}` };
});
async function sig(c) {
    const s = await c.look();
    const more = await c.eval(() => ({ says: (document.querySelector('.msg-stack')?.innerText ?? '').replace(/\s+/g, ' ').slice(0, 160), on: !!window.__gsfpv.course?.on }));
    return { windows: s.windows, full: s.full, editor: s.editor, testFlight: s.testFlight, paused: s.paused, making: s.making, lock: s.lock, ...more };
}
const core = (v) => JSON.stringify([v.windows, v.full, v.editor, v.testFlight, v.making, v.on, v.says]);
async function pressRow(c, id) {
    const b = (await c.eval(ROW)).find((y) => y.id === id);
    if (!b) return { gone: true };
    if (!b.at) return { covered: true };
    x('mousemove', 300, 700); x('mousemove', 304, 704); await sleep(150);
    const o = await c.eval(() => window.__off || [0, 0]);
    x('mousemove', Math.round(b.at[0] + o[0]), Math.round(b.at[1] + o[1])); await sleep(150);
    x('click', 1);
    await sleep(1100);
    return { was: b.text, disabled: b.disabled };
}
/** one button once and twice from the state the page is in */
async function pair(c, part, where, id) {
    const a = await sig(c);
    const p1 = await pressRow(c, id), b = await sig(c), t1 = (await c.eval(ROW)).find((y) => y.id === id)?.text;
    const p2 = await pressRow(c, id), d = await sig(c), t2 = (await c.eval(ROW)).find((y) => y.id === id)?.text;
    const did1 = p1.covered || p1.gone ? null : core(a) !== core(b) || t1 !== p1.was;
    const did2 = p2.covered || p2.gone ? null : core(b) !== core(d) || t2 !== p2.was;
    check(part, `${where}: ${id}: the first press does something, the second too`, did1 !== false && did2 !== false, { did1, did2, before: a.windows, once: b.windows, twice: d.windows, says: [b.says, d.says], full: [a.full, b.full, d.full], button: [p1.was, t1, t2].map((t) => (t ?? '').split('|').slice(0, 2).join('|')), show: 1 });
    return d;
}
const down = async (c, ok) => { for (let i = 0; i < 6; i++) { const s = await c.look(); if (ok(s)) return true; await press('Escape'); await sleep(1100); } return ok(await c.look()); };
async function topf() {
    const part = 'topf';
    let c = await start(part, 0, false);
    const ids = (await c.eval(ROW)).map((b) => b.id);
    note(`the top row in flight: ${ids.join(' ')}`);
    for (const id of ids) {
        // the pilot who has not clicked into the scene yet: a fresh page
        await c.go(URL0);
        const s = await pair(c, part, 'in flight', id);
        if (['share-top', 'messages-open', 'open-settings', 'open-feedback', 'pause'].includes(id)) check(part, `${id} pressed twice: its window is gone and he flies on`, s.windows.length === 0 && !s.paused, s);
        // and the pilot who flew: his Escape frees the mouse and opens the pause menu, the button is pressed beside it
        await down(c, (y) => y.windows.length === 0 && !y.paused && !y.full);
        if (!(await c.look()).lock) await c.capture();
        await sleep(1300);
        await press('Escape'); await sleep(1000);
        const m = await c.look();
        if (check(part, 'the pause menu is open', m.windows.length === 1 && m.paused, brief(m))) await pair(c, part, 'from the pause menu', id);
        check(part, `${id}: Escape leads back to the flight`, await down(c, (y) => y.windows.length === 0 && !y.paused), brief(await c.look()));
    }
    await c.close();
}
async function tope() {
    const part = 'tope', c = await start(part);
    if (!c) return;
    await press('shift+b');
    let s = await c.until(120000, (y) => y.editor);
    await sleep(1500);
    if (!check(part, 'the editor is open', s.editor, brief(s))) return void (await c.close());
    const ids = (await c.eval(ROW)).map((b) => b.id);
    note(`the top row over the editor: ${ids.join(' ')}`);
    for (const id of ids) {
        const d = await pair(c, part, 'over the editor', id);
        if (['share-top', 'messages-open', 'open-settings', 'open-feedback', 'pause'].includes(id)) check(part, `${id} pressed twice over the editor: no window, the editor stays`, d.windows.length === 0 && d.editor, d);
        await down(c, (y) => y.windows.length === 0 && !y.full);
        s = await c.look();
        if (!check(part, `${id}: the editor is still open`, s.editor, brief(s))) { await press('shift+b'); await c.until(60000, (y) => y.editor); await sleep(1200); }
    }
    await c.close();
}
async function topb() {
    const part = 'topb', c = await start(part);
    if (!c) return;
    const ids = (await c.eval(ROW)).map((b) => b.id);
    const TEXT = 'gate four is in the wall';
    let wrote = false;
    for (const id of ids) {
        await down(c, (y) => y.windows.length === 0 && !y.paused && !y.full);
        await press('b');
        let s = await c.until(5000, (y) => y.windows.length > 0);
        await sleep(600);
        if (!check(part, 'key B opens the form', s.windows.join().includes('feedback'), brief(s))) continue;
        if (!wrote) { x('type', '--delay', 40, TEXT); await sleep(400); wrote = true; }
        const text = await c.eval(() => document.querySelector('[data-testid=fb-message]')?.value ?? null);
        check(part, `the form has what he wrote (before ${id})`, text === TEXT, { text });
        await pair(c, part, 'beside the form', id);
        check(part, `${id}: Escape leads out`, await down(c, (y) => y.windows.length === 0 && !y.paused && !y.full), brief(await c.look()));
    }
    await flyOn(c, part, 'after the top row');
    await c.close();
}

// ------------------------------------------------------------------ the top row again, every click told: what the system's click hit
const LISTEN = () => {
    if (window.__hits) return;
    window.__hits = [];
    window.__at = null;
    addEventListener('mousemove', (e) => { window.__at = { sx: e.screenX, sy: e.screenY, cx: e.clientX, cy: e.clientY }; }, true);
    addEventListener('click', (e) => { const n = e.target instanceof Element ? e.target : null; window.__hits.push(`${(n?.closest('[data-action]')?.dataset.action) ?? n?.className ?? n?.tagName} @${Math.round(e.clientX)},${Math.round(e.clientY)} detail ${e.detail}`); }, true);
};
/** the cursor over the button for certain: the offset comes from a movement the page has just heard; null: covered, with what covers it */
async function aim(c, id) {
    await c.eval(LISTEN);
    const b = (await c.eval(ROW)).find((y) => y.id === id);
    if (!b) return { why: 'gone' };
    if (!b.at) return { why: 'covered', by: await c.eval((q) => { const r = document.querySelector(`[data-r2="${q}"]`).getBoundingClientRect(); const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return `${(e?.closest('.panel, .screen') ?? e)?.className} over ${Math.round(r.left)},${Math.round(r.top)} view ${innerWidth}x${innerHeight}`; }, id) };
    for (let i = 0; i < 6; i++) {
        const px = 300 + i * 9, py = 700;
        x('mousemove', px, py);
        let at = null;
        for (let k = 0; k < 20 && !(at && at.sx === px && at.sy === py); k++) { await sleep(60); at = await c.eval(() => window.__at); }
        if (!at || at.sx !== px) continue;
        const now = (await c.eval(ROW)).find((y) => y.id === id);
        if (!now?.at) return { why: 'covered now' };
        const to = [Math.round(now.at[0] + at.sx - at.cx), Math.round(now.at[1] + at.sy - at.cy)];
        x('mousemove', ...to); await sleep(200);
        const over = await c.eval(() => { const a = window.__at; return document.elementFromPoint(a.cx, a.cy)?.closest('[data-r2]')?.dataset.r2 ?? null; });
        if (over === id) return { to, moved: Math.round(now.at[0] - b.at[0]), old: await c.eval(() => window.__off ?? null), real: [at.sx - at.cx, at.sy - at.cy] };
    }
    return { why: 'the page heard no movement', lock: (await c.look()).lock };
}
async function told(c, id) {
    const a = await aim(c, id);
    if (a.why) return { ...a, lock: (await c.look()).lock, windows: (await c.look()).windows };
    const n = await c.eval(() => window.__hits.length);
    x('click', 1); await sleep(1100);
    const s = await sig(c);
    return { hit: await c.eval((k) => window.__hits.slice(k), n), windows: s.windows, full: s.full, lock: s.lock, paused: s.paused, moved: a.moved, old: a.old, real: a.real };
}
const isMenu = (w) => w.length === 1 && w[0].includes('pause-menu');
async function toMenu(c) {
    await down(c, (y) => y.windows.length === 0 && !y.paused && !y.full);
    if (!(await c.look()).lock) await c.capture();
    await sleep(1300);
    await press('Escape'); await sleep(1100);
    return isMenu((await c.look()).windows);
}
async function topm() {
    const part = 'topm', c = await start(part);
    if (!c) return;
    for (const [id, own] of [['messages-open', 'messages'], ['open-feedback', 'feedback']]) for (let r = 1; r <= 2; r++) {
        if (!check(part, `${id} ${r}: the pause menu is open`, await toMenu(c), brief(await c.look()))) continue;
        const one = await told(c, id), two = await told(c, id);
        check(part, `${id} ${r}: beside the pause menu the first press opens its window`, (one.windows ?? []).some((w) => w.includes(own)), { one, show: 1 });
        check(part, `${id} ${r}: the second press closes that window alone, the menu is there`, isMenu(two.windows ?? []), { two, show: 1 });
    }
    await c.close();
}
async function topx() {
    const part = 'topx', c = await start(part, 0, false);
    for (let r = 1; r <= 2; r++) {
        await c.go(URL0);
        const one = await told(c, 'fullscreen-toggle'), two = await told(c, 'fullscreen-toggle');
        check(part, `full screen in flight ${r}: the first press goes full screen`, one.full === true, { one, show: 1 });
        check(part, `full screen in flight ${r}: the second leaves it`, two.full === false && two.windows.length === 0, { two, show: 1 });
        if (check(part, `full screen ${r}: the pause menu is open`, await toMenu(c), brief(await c.look()))) {
            const a = await told(c, 'fullscreen-toggle'), b = await told(c, 'fullscreen-toggle');
            check(part, `full screen from the pause menu ${r}: the first press goes full screen, the menu stays`, a.full === true && isMenu(a.windows), { a, show: 1 });
            check(part, `full screen from the pause menu ${r}: the second leaves it, the menu stays`, b.full === false && isMenu(b.windows ?? []), { b, show: 1 });
        }
    }
    await c.close();
}
async function tops() {
    const part = 'tops', c = await start(part, 0, false);
    for (const id of ['open-settings', 'open-controls', 'pause']) {
        await c.go(URL0);
        const one = await told(c, id), two = await told(c, id);
        check(part, `${id} in flight: the first press opens one window`, one.windows?.length === 1, { one, show: 1 });
        check(part, `${id} in flight: the second closes it, or its window lies over the button`, two.windows?.length === 0 || /covered/.test(two.why ?? ''), { two, show: 1 });
        if (!check(part, `${id}: the pause menu is open`, await toMenu(c), brief(await c.look()))) continue;
        const a = await told(c, id), b = await told(c, id);
        note(`${id} from the pause menu: ${JSON.stringify([a, b])}`);
    }
    await c.close();
}

async function fsx() {
    const part = 'fsx', c = await start(part, 0, false);
    const shot = async (n) => { const r = await c.send('Page.captureScreenshot', { format: 'png' }).catch(() => null); if (r) writeFileSync(outFile.replace('.json', `-${n}.png`), Buffer.from(r.data, 'base64')); };
    const state = async (n) => note(`${n}: ${JSON.stringify({ ...(await c.eval(() => ({ full: !!document.fullscreenElement, lock: !!document.pointerLockElement, focus: document.hasFocus(), view: [innerWidth, innerHeight], at: window.__at, heard: window.__ev, log: window.__log.slice(-8), hits: window.__hits?.slice(-3) }))), mouse: x('getmouselocation'), active: x('getactivewindow', 'getwindowname') })}`);
    for (const how of ['button', 'key F']) {
        await c.go(URL0);
        await c.eval(LISTEN);
        await c.eval(() => { window.__ev = {}; for (const t of ['mousemove', 'pointermove', 'mousedown', 'click']) addEventListener(t, () => { window.__ev[t] = (window.__ev[t] ?? 0) + 1; }, true); });
        if (how === 'button') await told(c, 'fullscreen-toggle'); else { await press('f'); await sleep(1500); }
        await state(`${how}: full screen`);
        for (let i = 0; i < 4; i++) { x('mousemove', 400 + 20 * i, 500 + 10 * i); await sleep(400); }
        await state(`${how}: after four movements`);
        await shot(how === 'button' ? 'button' : 'key');
        const b = (await c.eval(ROW)).find((y) => y.id === 'fullscreen-toggle');
        note(`${how}: the button is at ${JSON.stringify(b?.at)}`);
        if (b?.at) { x('mousemove', Math.round(b.at[0]), Math.round(b.at[1])); await sleep(400); x('click', 1); await sleep(1500); }
        await state(`${how}: after a click on the button`);
        const left = await c.eval(() => !document.fullscreenElement);
        check(part, `${how}: a press on the button leaves the full screen`, left, { show: 1 });
        if (!left) { await press('f'); await sleep(1500); check(part, `${how}: key F leaves it`, await c.eval(() => !document.fullscreenElement), {}); }
    }
    await c.close();
}

const CASES = { fsx, topm, topx, tops, ...Object.fromEntries(Object.keys(ways).map((k) => [k, making(k)])), stand, win, away, pad, topf, tope, topb };
const kids = [];
try {
    const data = mkdtempSync(join(env.TEMP_DIR ?? tmpdir(), 'r2-m93-'));
    kids.push(spawn(process.execPath, [join(REPO, 'tools/bench/scripts/serve-csp.mjs'), resolve(dist), String(PORT)], { env: { ...env, API_PROXY: `http://127.0.0.1:${API}` }, stdio: 'ignore' }));
    kids.push(spawn('python', [join(REPO, 'apps/api/server.py')], { env: { ...env, DATA_DIR: data, PORT: String(API), PUBLIC_ORIGIN: ORIGIN, TG_BOT_TOKEN: '', TG_CHAT_ID: '', MIN_FREE_GB: '0' }, stdio: 'ignore' }));
    let up = false;
    for (let i = 0; i < 80 && !up; i++) { up = (await Promise.all([`${ORIGIN}/en/`, `http://127.0.0.1:${API}/api/health`].map((u) => fetch(u).then(() => true, () => false)))).every(Boolean); if (!up) await sleep(250); }
    if (!up) throw new Error('the servers did not start');
    for (const k of caseArg.split(',')) await CASES[k]().catch((e) => check(k, 'the case ran to its end', false, { error: String(e.message || e).split('\n')[0].slice(0, 260) }));
} finally {
    for (const k of kids) k.kill();
}
const failed = out.steps.filter((s) => !s.pass);
out.pass = failed.length === 0 && out.steps.length > 0;
writeFileSync(outFile, JSON.stringify(out, null, 1));
console.log(JSON.stringify({ pass: out.pass, steps: out.steps.length, failed: failed.map((f) => `${f.part}: ${f.name}`), errors: out.errors.filter((e) => !/WebGPU|GPU|copyExternal/.test(e)).slice(0, 4) }));
process.exit(out.pass ? 0 : 1);
