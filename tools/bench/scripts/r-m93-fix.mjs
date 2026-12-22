// The independent check of lane m93-fix: its own probe, written without the lane's (tools/bench/scripts/m93-fix-accept.mjs).
// One rule for every window: an Escape takes away exactly one layer, the topmost, and adds none.
//   typed    M4 by the mouse: other numbers, the other order, an empty field, Enter in a field, a level picked after typing
//   making   M3: Shift+B, Shift+T, Escape at once (the walls still come), Add here over a course, a link's course; then the page works
//   flight   Escape over every window opened by its key, and over a form opened by the mouse over Settings
//   menu     Escape over every window of the pause menu
//   editor   Escape over windows over the editor, the test flight, the menu in it, the editor's own menus and question
//   keys     W A S D, P, B, G, Shift+T, Shift+B behind every window, in the air; then with no window
//   lock     a VISIBLE Chrome on a virtual display with keys of the system (xdotool): the mouse is captured by a click in the
//            scene first, as a pilot flies; then Escape in a making, on the box of no course, in the test flight
// Usage: node tools/bench/scripts/r-m93-fix.mjs <dist folder> <out.json> <case,case>     env: DATA (a filled DATA_DIR), SCENE, PORT
import { createRequire } from 'node:module';
import { spawn, execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pickBrowser } from '../src/chrome.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const [dist, outFile, caseArg] = process.argv.slice(2);
const env = process.env;
const PORT = Number(env.PORT ?? 8900), API = PORT + 1, ORIGIN = `http://localhost:${PORT}`;
const SCENE = env.SCENE ?? 'd10c5638';
const LOCK = caseArg === 'lock';
const MAKE_MS = 200000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const out = { probe: 'r-m93-fix', cases: caseArg, scene: SCENE, steps: [], notes: [], errors: [] };
const check = (part, name, pass, detail = {}) => {
    out.steps.push({ part, name, pass: !!pass, ...detail });
    console.log(`${part} | ${name} ${pass ? 'PASS' : 'FAIL'} ${pass && !detail.show ? '' : JSON.stringify(detail).slice(0, 420)}`);
    return !!pass;
};
const note = (s) => { out.notes.push(s); console.log(`note | ${s}`); };

const SNAP = () => {
    const g = window.__gsfpv || {}, c = g.course || {}, e = c.editor || {};
    const sel = '.panel, .screen, .life-ask, [role="dialog"]:not([data-testid="walls-panel"]), [role="alertdialog"], dialog[open], .ce-menu, .gen-box, .mc-pop:not([hidden])';
    const seen = (x) => x.getClientRects().length > 0 && getComputedStyle(x).visibility !== 'hidden';
    const layers = [...document.querySelectorAll(sel)].filter((x) => seen(x) && !x.parentElement.closest(sel))
        .map((x) => x.getAttribute('data-testid') || x.className.replace(/\binteractive\b/, '').replace(/\s+/g, ' ').trim());
    if (e.open) layers.push('EDITOR');
    if (e.flying) layers.push('TEST-FLIGHT');
    const s = g.session && g.session.runner ? g.session.runner.sim.s : null;
    return {
        layers, course: c.source || 'none', on: !!c.on, gates: c.gates || 0, progress: !!c.progress, problem: c.problem || null, editor: !!e.open, flying: !!e.flying,
        paused: !!(g.session && g.session.paused), lock: !!document.pointerLockElement, pos: s ? [s[0], s[1], s[2]].map((v) => Math.round(v * 1000) / 1000) : null,
        size: g.session && g.session.transform ? g.session.transform.s : null, escSeen: window.__esc || 0
    };
};
const snap = (p) => p.evaluate(SNAP);
async function until(p, ms, ok) {
    const end = Date.now() + ms;
    for (;;) { const s = await snap(p); if (ok(s) || Date.now() > end) return s; await sleep(100); }
}
const vis = (p, sel, ms = 5000) => p.locator(sel).first().waitFor({ state: 'visible', timeout: ms }).then(() => true, () => false);
const dist3 = (a, b) => (a && b ? Math.round(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) * 1000) / 1000 : null);
const minus = (a, b) => { const r = [...b]; return a.filter((x) => { const i = r.indexOf(x); if (i < 0) return true; r.splice(i, 1); return false; }); };

/** One Escape: exactly one layer goes, it is `want`, and nothing comes. */
async function esc(p, part, name, want) {
    const a = await snap(p);
    await p.keyboard.press('Escape');
    await until(p, 2500, (x) => JSON.stringify(x.layers) !== JSON.stringify(a.layers));
    await sleep(500);
    const b = await snap(p);
    const gone = minus(a.layers, b.layers), came = minus(b.layers, a.layers);
    return check(part, `${name}: one Escape takes away ${want} alone`, gone.length === 1 && gone[0].includes(want) && came.length === 0, { before: a.layers, after: b.layers });
}
/** All the way out, whatever happened: how many presses a pilot needs until nothing is up. */
async function clear(p, part) {
    let n = 0;
    while (n < 8 && (await snap(p)).layers.length) { await p.keyboard.press('Escape'); await sleep(600); n++; }
    const s = await snap(p);
    if (s.layers.length) check(part, 'Escape leads out of everything', false, s);
    return n;
}
function installRefusal() {
    addEventListener('keydown', (e) => { if (e.code === 'Escape') window.__esc = (window.__esc || 0) + 1; }, true);
    const Real = window.Worker;
    window.__refuse = false;
    window.Worker = class extends Real {
        set onmessage(f) { this.heard = f; super.onmessage = f; }
        get onmessage() { return this.heard; }
        postMessage(m, tr) {
            if (!window.__refuse || !m || m.t !== 'generate') return super.postMessage(m, tr);
            window.__refuse = false;
            setTimeout(() => this.heard && this.heard({ data: { t: 'track', job: m.job, track: null, plan: { ok: false, reason: 'gaps', gaps: { minM: 10, maxM: 12 }, fitSize: null, tries: [] } } }), 1500);
        }
    };
}

const pick = pickBrowser({ expected: chromium.executablePath() });
const args = [...(pick.launch.args ?? []), '--use-angle=swiftshader', '--enable-unsafe-swiftshader', ...(LOCK ? ['--window-position=0,0', '--window-size=1536,860', '--no-first-run'] : [])];
const browser = await chromium.launch({ ...pick.launch, headless: !LOCK, args });
async function open(part, extra = '') {
    const ctx = await browser.newContext(LOCK ? { viewport: null } : { viewport: { width: 1536, height: 730 }, deviceScaleFactor: 1.25 });
    await ctx.route('**/*', (r) => (/google-analytics|googletagmanager|doubleclick/.test(r.request().url()) || !['GET', 'HEAD', 'OPTIONS'].includes(r.request().method()) ? r.abort() : r.continue()));
    await ctx.addInitScript(installRefusal);
    const p = await ctx.newPage();
    p.setDefaultTimeout(15000);
    p.on('pageerror', (e) => out.errors.push(`${part}: ${String(e.message).slice(0, 200)}`));
    await p.goto(`${ORIGIN}/en/fly/?scene=${SCENE}&nowarn=1&render=off&set.input.howToFly=false&set.input.play=easy${extra}`, { waitUntil: 'load', timeout: 90000 });
    await p.waitForFunction(() => ['ready', 'error'].includes(window.__gsfpv && window.__gsfpv.status), null, { timeout: 150000 });
    if (await vis(p, '.screen.radio [data-action=radio-keyboard]', 1500)) await p.locator('.screen.radio [data-action=radio-keyboard]').first().click();
    await p.waitForFunction(() => { const g = window.__gsfpv; return !!(g.session && g.course && g.course.generateDialog); }, null, { timeout: 60000 });
    const hint = p.locator('[data-action=gpu-hint-never]').first();
    if (await hint.isVisible().catch(() => false)) await hint.click().catch(() => undefined);
    return p;
}
const walls = (p) => p.waitForFunction(() => !!window.__gsfpv.session.baseCollision, null, { timeout: 60000 }).then(() => sleep(800));
async function make(p, part) {
    await p.keyboard.press('Shift+KeyG');
    await p.locator('[data-action=gen-build]').click();
    const s = await until(p, MAKE_MS, (x) => x.course !== 'none' && !x.progress);
    await sleep(600);
    return check(part, 'a course is made', s.course !== 'none', s);
}

// ------------------------------------------------------------------ M4
async function typed() {
    const part = 'typed', p = await open(part);
    await walls(p);
    const MIN = '[data-testid=gen-gap-min]', MAX = '[data-testid=gen-gap-max]', LINE = '[data-testid=gen-gaps-fixed]';
    const put = async (sel, v) => { await p.locator(sel).click({ clickCount: 3 }); await p.keyboard.press('Control+KeyA'); if (v === '') await p.keyboard.press('Delete'); else await p.keyboard.type(String(v)); };
    const look = async () => ({ from: await p.locator(MIN).inputValue(), to: await p.locator(MAX).inputValue(), line: (await p.locator(LINE).isVisible()) ? await p.locator(LINE).textContent() : null });
    const off = async () => { await p.locator('.gen-dialog h2').first().click(); await sleep(200); };
    await p.keyboard.press('Shift+KeyG');
    await p.locator(MIN).waitFor();
    await p.locator('[data-action=gen-level-pro]').click();
    await put(MIN, 5); await put(MAX, 9); await off();
    let s = await look();
    check(part, '5 to 9 typed: 5 to 9 kept', s.from === '5' && s.to === '9' && !s.line, s);
    await put(MIN, 17); await put(MAX, 33); await off();
    s = await look();
    check(part, '17 over from, 33 over to: 17 to 33 kept, no line', s.from === '17' && s.to === '33' && !s.line, s);
    await put(MAX, 11); await put(MIN, 6); await off();
    s = await look();
    check(part, 'the other order, to first: 6 to 11 kept, no line', s.from === '6' && s.to === '11' && !s.line, s);
    await p.locator(MIN).click({ clickCount: 3 });
    await p.keyboard.press('Control+KeyA'); await p.keyboard.type('20'); await p.keyboard.press('Tab');
    s = await look();
    const mid = s;
    await p.keyboard.press('Control+KeyA'); await p.keyboard.type('28'); await p.keyboard.press('Tab'); await sleep(200);
    s = await look();
    check(part, 'by the Tab key: 20 to 28 kept, nothing moved between', mid.to === '11' && s.from === '20' && s.to === '28' && !s.line, { mid, s });
    await put(MIN, ''); await off();
    s = await look();
    check(part, 'an emptied field gets a value and the page says which', s.from !== '' && /from/i.test(s.line ?? ''), { ...s, show: 1 });
    await put(MIN, 14); await put(MAX, 25);
    await p.locator('[data-action=gen-level-medium], [data-action=gen-level-normal], [data-action=gen-level-easy]').first().click();
    await sleep(300);
    s = await look();
    check(part, 'a level picked right after typing keeps 14 to 25', s.from === '14' && s.to === '25', s);
    await put(MIN, 16); await put(MAX, 27);
    await p.keyboard.press('Enter');
    await until(p, 15000, (x) => x.progress);
    const g = await p.evaluate(() => window.__gsfpv.course.request?.gaps ?? null);
    check(part, 'Enter in the field builds with 16 to 27', g?.minM === 16 && g?.maxM === 27, { g });
    await p.keyboard.press('Escape');
    await sleep(500);
    await p.keyboard.press('Shift+KeyG');
    await p.locator(MIN).waitFor();
    s = await look();
    check(part, 'opened again after a cancelled making: 16 to 27', s.from === '16' && s.to === '27', s);
    await p.context().close();
}

// ------------------------------------------------------------------ M3
async function ended(p, part, name, had = 'none', gates = 0) {
    await p.keyboard.press('Escape');
    const s = await until(p, 2500, (x) => !x.progress);
    await sleep(500);
    const b = await snap(p);
    check(part, `${name}: one Escape ends the making, no menu, the flight goes on`, !s.progress && !b.layers.length && !b.paused, b);
    if (b.layers.length) await clear(p, part);
    const late = await until(p, 30000, (x) => x.editor || x.progress || x.course !== had || x.gates !== gates);
    check(part, `${name}: nothing comes in the next 30 s`, !late.editor && !late.progress && late.course === had && late.gates === gates, late);
}
async function making() {
    const part = 'making';
    let p = await open(part);
    await p.keyboard.press('Shift+KeyB'); // at once: the walls may still be on their way
    let s = await until(p, 20000, (x) => x.progress);
    if (check(part, 'Shift+B right after the load says that it makes', s.progress, s)) await ended(p, part, 'Shift+B at once');
    await walls(p);
    await p.keyboard.press('Shift+KeyT');
    s = await until(p, 20000, (x) => x.progress);
    await sleep(1500);
    if (check(part, 'Shift+T with no course makes', s.progress, s)) await ended(p, part, 'Shift+T');
    await p.keyboard.press('Shift+KeyB');
    await until(p, 20000, (x) => x.progress);
    await p.keyboard.press('Escape');
    await sleep(100);
    await p.keyboard.press('Escape'); // a second, quick one is a pilot's own: the pause menu
    check(part, 'the second Escape opens the pause menu', await vis(p, '.pause-menu', 3000), await snap(p));
    await clear(p, part);
    if (await make(p, part)) {
        const had = await snap(p);
        await p.keyboard.press('Shift+KeyG');
        const add = p.locator('[data-action=gen-where-add], [data-action=gen-add]').first();
        if (await add.isVisible().catch(() => false)) {
            await add.click();
            await p.locator('[data-action=gen-build]').click();
            s = await until(p, 20000, (x) => x.progress);
            await sleep(400);
            if (check(part, 'Add here makes', (await snap(p)).progress, s)) await ended(p, part, 'Add here over a course (it stays)', had.course, had.gates);
        } else { note(`Add here not found: ${await p.evaluate(() => [...document.querySelectorAll('.gen-dialog [data-action]')].map((x) => x.dataset.action).join(' '))}`); await clear(p, part); }
        const link = new URL(p.url()).searchParams.get('course');
        await p.context().close();
        p = await open(part, `&course=${encodeURIComponent(link ?? '')}`);
        s = await until(p, 30000, (x) => x.progress);
        if (check(part, "a link's course is being made", s.progress, { link })) await ended(p, part, "a link's course");
    }
    await p.context().close();
}

// ------------------------------------------------------------------ Escape over the flight's windows
const BY_KEY = [['report', 'KeyB', 'feedback'], ['share', 'KeyL', 'share'], ['settings', 'KeyO', 'settings'], ['rooms', 'Digit9', 'rooms-panel'], ['key list', 'KeyK', ''], ['messages', 'Shift+KeyJ', 'messages'], ["generator's window", 'Shift+KeyG', 'gen-dialog'], ['pause menu', 'KeyP', 'pause']];
async function flight() {
    const part = 'flight', p = await open(part);
    await walls(p);
    if (env.DATA) await until(p, 30000, (x) => x.course !== 'none' && !x.progress);
    for (const [name, key, want] of BY_KEY) {
        await p.keyboard.press(key);
        const s = await until(p, 8000, (x) => x.layers.length > 0);
        await sleep(600);
        if (!check(part, `${name}: opens alone`, s.layers.length === 1 && s.layers[0].includes(want), s)) { await clear(p, part); continue; }
        await esc(p, part, name, want);
        const b = await snap(p);
        check(part, `${name}: the flight goes on after it`, !b.paused && b.layers.length === 0, b);
        await clear(p, part);
    }
    await p.keyboard.press('KeyO');
    await vis(p, '.panel.settings');
    await sleep(500);
    const b = await p.evaluate(() => { const e = document.querySelector('.top-actions [data-action=open-feedback]'); const r = e?.getBoundingClientRect(); const x = r && r.x + r.width / 2, y = r && r.y + r.height / 2; return r ? { x, y, own: e.contains(document.elementFromPoint(x, y)) } : null; });
    if (b?.own) {
        await p.mouse.click(b.x, b.y);
        const s = await until(p, 5000, (x) => x.layers.length > 1);
        if (check(part, 'the report form opens over Settings', s.layers.length === 2, s)) {
            await p.keyboard.type('was here, press P and B');
            await esc(p, part, 'the form over Settings', 'feedback');
            await esc(p, part, 'Settings under it', 'settings');
        }
    } else note(`the Feedback button is covered beside Settings: ${JSON.stringify(b)}`);
    await clear(p, part);
    await p.context().close();
}
const ITEMS = ['radio', 'drone', 'scene', 'import', 'measure', 'replays', 'rooms', 'messages', 'howtofly', 'settings', 'share', 'feedback', 'course.list'];
async function menu() {
    const part = 'menu', p = await open(part);
    await walls(p);
    const c = await until(p, 30000, (x) => x.course !== 'none' && !x.progress);
    note(`course at the start: ${c.course} ${c.gates}`);
    await clear(p, part);
    for (const id of ITEMS) {
        await p.keyboard.press('Escape');
        if (!check(part, `${id}: the pause menu is up`, await vis(p, '.pause-menu', 4000), await snap(p))) { await clear(p, part); continue; }
        await sleep(300);
        const loc = p.locator(`.pause-menu [data-action="pause.${id}"], .pause-menu [data-id="pause.${id}"]`).first();
        if (!(await loc.isVisible().catch(() => false))) await p.locator('[data-action=menu-more]').first().click({ timeout: 2000 }).catch(() => 0);
        await sleep(200);
        if (!(await loc.isVisible().catch(() => false)) || !(await loc.isEnabled().catch(() => false))) {
            note(`pause.${id} is not in this menu`);
            if (id === 'course.list') note(`items: ${await p.evaluate(() => [...document.querySelectorAll('.pause-menu [data-action]')].map((x) => x.dataset.action).join(' '))}`);
            await clear(p, part);
            continue;
        }
        const a = await snap(p);
        await loc.click();
        const s = await until(p, 8000, (x) => minus(x.layers, a.layers).length > 0);
        await sleep(700);
        const w = minus(s.layers, a.layers);
        if (!check(part, `${id}: its window opens`, w.length === 1, s)) { await clear(p, part); continue; }
        await esc(p, part, id, w[0]);
        const n = await clear(p, part);
        const e = await snap(p);
        check(part, `${id}: at most one more press and the pilot flies`, n <= 1 && !e.paused, { n, e });
    }
    await p.context().close();
}

// ------------------------------------------------------------------ the editor
async function editor() {
    const part = 'editor', p = await open(part);
    await walls(p);
    await p.keyboard.press('Shift+KeyB');
    let s = await until(p, MAKE_MS, (x) => x.editor);
    await sleep(1500);
    if (!check(part, 'Shift+B makes a course and opens the editor', s.editor, s)) return void (await p.context().close());
    for (const [act, want] of [['open-feedback', 'feedback'], ['open-settings', 'settings'], ['messages-open', 'messages']]) { // Pause over the editor says a line now: r2-m93-fix.mjs tope
        const b = p.locator(`.top-actions [data-action="${act}"]`).first();
        const did = await b.click({ timeout: 4000 }).then(() => true, () => false);
        s = await until(p, 5000, (x) => x.layers.length > 1);
        await sleep(500);
        if (!did || !check(part, `${want} opens over the editor`, s.layers.length === 2, s)) { note(`${act} over the editor: clicked ${did}`); continue; }
        await esc(p, part, `${want} over the editor`, want);
    }
    await p.keyboard.press('Shift+KeyG');
    s = await until(p, 3000, (x) => x.layers.length > 1);
    if (s.layers.length > 1) { await sleep(400); await esc(p, part, "the generator's window over the editor", 'gen-dialog'); } else note('Shift+G opens nothing over the editor');
    await p.evaluate(() => document.activeElement?.blur());
    await p.keyboard.press('Space');
    s = await until(p, 8000, (x) => x.flying);
    if (check(part, 'Space flies the course', s.flying, s)) {
        await sleep(800);
        for (const [key, want] of [['KeyB', 'feedback'], ['KeyK', ''], ['KeyO', 'settings'], ['KeyP', 'pause']]) {
            await p.keyboard.press(key);
            s = await until(p, 6000, (x) => x.layers.length > 2);
            await sleep(500);
            const w = s.layers.find((x) => x !== 'EDITOR' && x !== 'TEST-FLIGHT');
            if (check(part, `${key} opens a window over the test flight`, s.layers.length === 3 && !!w && w.includes(want), s)) await esc(p, part, `${key}'s window over the test flight`, w);
        }
        if ((await snap(p)).flying) await esc(p, part, 'the test flight', 'TEST-FLIGHT');
    }
    const m = p.locator('[data-top=course]').first();
    if (await m.isVisible().catch(() => false)) {
        await m.click();
        s = await until(p, 3000, (x) => x.layers.length > 1);
        await sleep(300);
        if (s.layers.length > 1) await esc(p, part, "the editor's Course menu", minus(s.layers, ['EDITOR'])[0]); else note('the Course menu is not a layer the probe sees');
    }
    await p.evaluate(() => document.activeElement?.blur());
    await p.keyboard.press('Tab');
    await p.keyboard.press('ArrowUp');
    await sleep(600);
    const a = await snap(p);
    await p.keyboard.press('Escape');
    await sleep(800);
    s = await snap(p);
    note(`Escape in a changed course: ${JSON.stringify(a.layers)} -> ${JSON.stringify(s.layers)}`);
    if (s.layers.length > 1) {
        check(part, 'a changed course asks before it is left, nothing else comes', s.layers.length === 2 && s.editor, s);
        await esc(p, part, 'the question', minus(s.layers, ['EDITOR'])[0]);
        await p.keyboard.press('Escape');
        await sleep(600);
        const names = await p.evaluate(() => [...document.querySelectorAll('.life-ask button, [role=dialog]:not([data-testid=walls-panel]) button, [role=alertdialog] button')].filter((x) => x.getClientRects().length).map((x) => x.textContent.trim()));
        note(`the question's buttons: ${names.join(' | ')}`);
        const leave = p.locator('.life-ask button, [role=dialog]:not([data-testid=walls-panel]) button, [role=alertdialog] button').filter({ hasText: /without|leave|discard/i }).first();
        if (await leave.isVisible().catch(() => false)) { await leave.click(); s = await until(p, 4000, (x) => !x.editor); check(part, 'the question lets the pilot out by its button', !s.editor, s); }
    } else check(part, 'Escape leaves the editor, no menu', !s.editor && s.layers.length === 0, s);
    // the box of no course over a course, a message window over the box
    await clear(p, part);
    await p.keyboard.press('Shift+KeyG');
    await p.locator('[data-action=gen-build]').waitFor();
    await p.evaluate(() => { window.__refuse = true; });
    await p.locator('[data-action=gen-build]').click();
    if (check(part, 'the box of no course is up', await vis(p, '[data-testid=gen-noroom]', 30000), await snap(p))) {
        await sleep(400);
        await p.keyboard.press('Shift+KeyJ');
        s = await until(p, 4000, (x) => x.layers.length > 1);
        await sleep(400);
        if (s.layers.length > 1) await esc(p, part, 'the messages over the box', 'messages');
        await esc(p, part, 'the box of no course', 'gen-noroom');
        await p.keyboard.press('Escape');
        check(part, 'the next Escape opens the pause menu', await vis(p, '.pause-menu', 3000), await snap(p));
    }
    await p.context().close();
}

// ------------------------------------------------------------------ the keys behind a window
async function keys() {
    const part = 'keys', p = await open(part);
    await walls(p);
    if (!(await make(p, part))) return void (await p.context().close());
    await p.keyboard.down('Space'); await sleep(2500); await p.keyboard.up('Space');
    await sleep(1500);
    const WASD = ['KeyW', 'KeyA', 'KeyS', 'KeyD'];
    const moved = async (k, ms = 700) => { const a = await snap(p); await p.keyboard.down(k); await sleep(ms); await p.keyboard.up(k); const b = await snap(p); return dist3(a.pos, b.pos); };
    const free = {};
    for (const k of WASD) { free[k] = await moved(k); await sleep(500); }
    check(part, 'control: in the air with no window W A S D move the drone', Math.max(...Object.values(free)) > 0.3, { free, show: 1 });
    const up = async () => { await p.keyboard.down('Space'); await sleep(1300); await p.keyboard.up('Space'); await sleep(400); };
    for (const [name, key, want] of BY_KEY) {
        await up();
        await p.keyboard.press(key);
        let s = await until(p, 8000, (x) => x.layers.length > 0);
        await sleep(600);
        if (!check(part, `${name}: opens`, s.layers.length === 1 && s.layers[0].includes(want), s)) { await clear(p, part); continue; }
        for (const focus of ['as opened', 'on no field']) {
            if (focus === 'on no field') await p.evaluate(() => document.activeElement?.blur());
            const a = await snap(p), did = [];
            for (const k of [...WASD, 'KeyG', 'Shift+KeyT', 'Shift+KeyB', ...(name === 'pause menu' ? [] : ['KeyP', ...(name === 'report' ? [] : ['KeyB'])])]) {
                if (WASD.includes(k)) { const d = await moved(k, 400); if (d > 0.02) did.push(`${k} moved ${d}`); } else { await p.keyboard.press(k); await sleep(350); }
                const b = await snap(p);
                for (const f of ['layers', 'course', 'on', 'gates', 'progress', 'editor']) if (JSON.stringify(a[f]) !== JSON.stringify(b[f])) did.push(`${k}: ${f} ${JSON.stringify(a[f])} -> ${JSON.stringify(b[f])}`);
                if (did.length) break;
            }
            // the pause menu lists the hotkeys and runs them: written down, not judged
            if (name === 'pause menu') { note(`pause menu, ${focus}: ${did.join('; ') || 'nothing'}`); if (did.length) break; } else check(part, `${name}, focus ${focus}: W A S D, G, Shift+T, Shift+B, P, B do nothing`, did.length === 0, { did });
            if (did.length) break;
        }
        await clear(p, part);
        if ((await snap(p)).course === 'none') break;
        await sleep(400);
    }
    const a = await snap(p);
    if (!a.on) { await p.keyboard.press('Shift+KeyT'); await sleep(600); }
    const on = await snap(p);
    await p.keyboard.press('Shift+KeyT');
    let s = await until(p, 3000, (x) => x.on !== on.on);
    check(part, 'after all the windows: Shift+T turns the course off', s.on !== on.on, s);
    await p.keyboard.press('Shift+KeyT');
    await until(p, 3000, (x) => x.on === on.on);
    await up();
    const d = Math.max(await moved('KeyW', 1000), await moved('KeyA', 1000), await moved('KeyS', 1000));
    check(part, 'after all the windows W, A, S move the drone', d > 0.2, { d });
    await p.keyboard.press('KeyB');
    check(part, 'B opens the form', await vis(p, '.panel.feedback'), await snap(p));
    await clear(p, part);
    await p.keyboard.press('KeyP');
    check(part, 'P opens the menu', await vis(p, '.pause-menu'), await snap(p));
    await clear(p, part);
    await p.keyboard.press('Shift+KeyB');
    s = await until(p, 10000, (x) => x.editor);
    check(part, 'Shift+B opens the editor', s.editor, s);
    await p.context().close();
}

// ------------------------------------------------------------------ the captured mouse, keys of the system
const x = (...a) => execFileSync('xdotool', a, { encoding: 'utf8' }).trim();
async function capture(p) {
    await p.bringToFront();
    for (let i = 0; i < 4; i++) {
        x('mousemove', '760', '520'); await sleep(200);
        x('click', '1');
        const s = await until(p, 2500, (y) => y.lock);
        if (s.lock) return true;
        await sleep(1500); // the browser refuses a lock too soon after a release
    }
    return false;
}
/** a fresh page with the mouse captured by a click of the system in the scene */
async function flying(part, name) {
    const p = await open(part);
    await walls(p);
    if (check(part, `${name}: a click in the scene captures the mouse`, await capture(p), await snap(p))) return p;
    await p.context().close();
    return null;
}
const brief = (s) => ({ layers: s.layers, progress: s.progress, paused: s.paused, lock: s.lock, course: s.course });
async function lock() {
    const part = 'lock';
    let a, s, p = await flying(part, 'control');
    if (!p) return;
    a = await snap(p);
    x('key', 'Escape'); await sleep(1500);
    s = await snap(p);
    check(part, 'control: Escape in the flight frees the mouse and opens the pause menu', !s.lock && s.layers.length === 1 && s.paused, { ...brief(s), keysThePageSaw: s.escSeen - a.escSeen, show: 1 });
    await p.context().close();
    for (const [name, chord] of [['Shift+T', 'shift+t'], ['Shift+B', 'shift+b']]) {
        if (!(p = await flying(part, name))) continue;
        x('key', chord);
        await until(p, 20000, (y) => y.progress);
        await sleep(700);
        a = await snap(p);
        if (check(part, `${name}: the making is on`, a.progress, { ...brief(a), show: 1 })) {
            x('key', 'Escape'); await sleep(1500);
            s = await snap(p);
            check(part, `${name}: ONE Escape of the system ends the making`, !s.progress && s.layers.length === 0, { before: brief(a), after: brief(s), keysThePageSaw: s.escSeen - a.escSeen });
            if (s.progress) { x('key', 'Escape'); await sleep(1500); s = await snap(p); note(`${name}: after the second Escape ${JSON.stringify(brief(s))}`); }
        }
        await p.context().close();
    }
    if ((p = await flying(part, 'box'))) {
        await p.evaluate(() => { window.__refuse = true; });
        x('key', 'shift+t');
        const up = await vis(p, '[data-testid=gen-noroom]', 30000);
        await sleep(1000);
        a = await snap(p);
        if (check(part, 'the box of no course came and the mouse is free for it', up && !a.lock, brief(a))) {
            x('key', 'Escape'); await sleep(1200);
            s = await snap(p);
            check(part, 'one Escape closes the box, no menu', s.layers.length === 0 && !s.paused, brief(s));
        }
        await p.context().close();
    }
    if ((p = await flying(part, 'editor'))) {
        x('key', 'shift+b');
        s = await until(p, MAKE_MS, (y) => y.editor);
        await sleep(1500);
        if (check(part, 'the editor opens', s.editor, brief(s))) {
            x('key', 'space');
            s = await until(p, 8000, (y) => y.flying);
            check(part, 'Space flies the course', s.flying, brief(s));
            note(`the mouse is captured by a click in the test flight: ${await capture(p)}`);
            a = await snap(p);
            x('key', 'Escape'); await sleep(1800);
            s = await snap(p);
            check(part, 'one Escape leads from the test flight to the editor', !s.flying && s.editor && s.layers.length === 1, { lock: a.lock, before: brief(a), after: brief(s), keysThePageSaw: s.escSeen - a.escSeen });
        }
        await p.context().close();
    }
}

const CASES = { typed, making, flight, menu, editor, keys, lock };
const kids = [];
try {
    const data = env.DATA ? resolve(env.DATA) : mkdtempSync(join(env.TEMP_DIR ?? tmpdir(), 'r-m93-'));
    kids.push(spawn(process.execPath, [join(REPO, 'tools/bench/scripts/serve-csp.mjs'), resolve(dist), String(PORT)], { env: { ...env, API_PROXY: `http://127.0.0.1:${API}` }, stdio: 'ignore' }));
    kids.push(spawn('python', [join(REPO, 'apps/api/server.py')], { env: { ...env, DATA_DIR: data, PORT: String(API), PUBLIC_ORIGIN: ORIGIN, TG_BOT_TOKEN: '', TG_CHAT_ID: '', MIN_FREE_GB: '0' }, stdio: 'ignore' }));
    let up = false;
    for (let i = 0; i < 80 && !up; i++) { up = (await Promise.all([`${ORIGIN}/en/`, `http://127.0.0.1:${API}/api/health`].map((u) => fetch(u).then(() => true, () => false)))).every(Boolean); if (!up) await sleep(250); }
    if (!up) throw new Error('the servers did not start');
    if (env.DATA) note(`tracks of ${SCENE}: ${(await fetch(`${ORIGIN}/api/tracks?scene=${SCENE}`).then((r) => r.json()).catch(() => ({}))).tracks?.length}`);
    for (const c of caseArg.split(',')) await CASES[c]().catch((e) => check(c, 'the case ran to its end', false, { error: String(e.message || e).split('\n')[0].slice(0, 260) }));
} finally {
    await browser.close();
    for (const k of kids) k.kill();
}
const failed = out.steps.filter((s) => !s.pass);
out.pass = failed.length === 0 && out.steps.length > 0;
writeFileSync(outFile, JSON.stringify(out, null, 1));
console.log(JSON.stringify({ pass: out.pass, steps: out.steps.length, failed: failed.map((f) => `${f.part}: ${f.name}`), errors: out.errors.filter((e) => !/WebGPU|GPU|copyExternal/.test(e)).slice(0, 4) }));
process.exit(out.pass ? 0 : 1);
