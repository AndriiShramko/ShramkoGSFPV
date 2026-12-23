// Lane m93-fix (the owner's message 93 of 2026-12-21: walk every pilot's path, find and repair what does not work before he meets
// it). One case a finding of docs/wip/m93-findings.md, by the MOUSE and the keyboard at 1536x730, device scale 1.25, a fresh
// profile a case (render=off: nothing here is judged by a picture of the scan):
//   m3b  Shift+B with no course: Escape ends the making, the flight is free, no late course, no late editor; the next press works
//   m3t  Shift+T with no course: the same
//   m3g  the 'no course with these distances' box, its 'Build with the level's distances': the same (the refusal is played to the
//        page in place of the worker's answer: the generator of today seldom refuses)
//   m3f  the box that offers to fly to the nearest place with room, its button (car 21): the same, also with Escape at once
//   m3e  the course editor's Course > Generate, Add here (car 21): Escape ends it, the editor stays on the course as it was
//   m4   the distances typed are the distances kept; the page names the one it changed, also when Build is pressed from a field
//   m6   behind every window (messages, key list, share, settings) no hotkey acts; Escape and its own key close it
//   n1   the report form scrolled to its end (1536x730 and 390x844): its cross is in sight, takes the mouse and closes the form
//   n2   the box that says why there is no course: one Escape closes it and no pause menu comes; the next one opens the menu
//   n3   the editor's test flight: Escape leads back to editing, the next one leaves the editor; no pause menu on the way
//   n4   (in n3's page) a message with a cross, the lap clock and that box: every cross takes the mouse, also at 844x390
//   m7   Space in the editor starts the test flight: after motors that ran, motors only being started, a clicked Sound button;
//   m7p  the same in the pilot scheme with the throttle up
//   m8   a course made, the scene made larger, the page loaded again: the same course; and behind Share's link in a fresh browser
//        (the link part only on a dist folder: it stores a share record in the probe's own server)
// The repair after the lane's review:
//   t1   the top row: a second press on Share, Settings, Feedback, Messages, Pause closes the window of the first
//   t2   Pause over the course editor says why there is nothing to pause; over a window in the editor it closes the window
//   t3   every one of these buttons beside every other window does something, and what was written in the report form is kept
//   k... one press of the SYSTEM's Escape with the mouse captured (m93-fix-keys.mjs: xdotool, a plain Chrome; not in the default list):
//        kfly kmaket kmakeb kmakeg kstand kaway klink kwin kedit kbox kload kroom (kroom: run with `npx tsx`)
//        xvfb-run -a -s "-screen 0 1600x900x24" bash -c 'openbox & sleep 2; exec node tools/bench/scripts/m93-fix-accept.mjs <dist> <out.json> kmaket'
// Playwright's keys (every case without a k) go to the page past the browser: they prove nothing about a captured mouse.
// Usage: node tools/bench/scripts/m93-fix-accept.mjs <dist folder | https address> <out.json> [case,case]
// With a dist folder the probe serves it (serve-csp.mjs, PORT or 8860) and starts apps/api/server.py (API_PORT or 8861) on an
// empty DATA_DIR. With an address (the live site) it is READ ONLY: every request that is not a GET, HEAD or OPTIONS is aborted.
// env: RUNS (1), SCENE (d10c5638; on an address: the first small scan without a saved course), SOFTWARE=1 (a machine with no
// graphics card), LATE_MS (30000: how long a late course is waited for), COURSE_MS (150000). Exit 1 on a failure.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pickBrowser } from '../src/chrome.mjs';
import { keyCases } from './m93-fix-keys.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const [where, outFile, caseArg] = process.argv.slice(2);
if (!where || !outFile) { console.error('usage: m93-fix-accept.mjs <dist folder | https address> <out.json> [case,case]'); process.exit(2); }
const env = process.env;
const LOCAL = !/^https?:/.test(where);
const PORT = Number(env.PORT ?? 8860);
const API_PORT = Number(env.API_PORT ?? 8861);
const ORIGIN = LOCAL ? `http://localhost:${PORT}` : where.replace(/\/+$/, '').replace(/\/en$/, '');
const LATE_MS = Number(env.LATE_MS ?? 30000);
const COURSE_MS = Number(env.COURSE_MS ?? 150000);
const RUNS = Number(env.RUNS ?? 1);
let SCENE = env.SCENE ?? 'd10c5638'; // a small scan with walls
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const t0 = Date.now();
const out = { probe: 'm93-fix-accept', where: LOCAL ? 'local build' : ORIGIN, live: !LOCAL, scene: SCENE, viewport: '1536x730@1.25', date: new Date().toISOString(), runs: RUNS, steps: [], errors: [] };
let run = 1;
const check = (part, name, pass, detail = {}) => {
    out.steps.push({ run, part, name, pass: !!pass, at: Math.round((Date.now() - t0) / 1000), ...detail });
    console.log(`${run} ${part} | ${name} ${pass ? 'PASS' : `FAIL ${JSON.stringify(detail).slice(0, 500)}`}`);
    return !!pass;
};

// ------------------------------------------------------------------ the page
/** what a pilot sees and what lies behind it */
const SNAP = () => {
    const g = window.__gsfpv || {};
    const c = g.course || {};
    const e = c.editor || {};
    const s = g.session && g.session.runner ? g.session.runner.sim.s : null;
    const r = (x) => Math.round(x * 100) / 100;
    const ui = document.querySelector('#ui');
    const box = c.box ? c.box() : null;
    return {
        windows: [...document.querySelectorAll('.panel, .screen, .life-ask')].filter((x) => x.getClientRects().length).map((x) => x.getAttribute('data-testid') || x.className.replace('interactive', '').replace(/\s+/g, ' ').trim()),
        course: c.source || 'none', on: !!c.on, flying: !!e.flying, gates: c.gates || 0, progress: c.progress || null, box: box ? box.kind : null, editor: !!e.open,
        paused: !!(g.session && g.session.paused), size: g.session && g.session.transform ? r(g.session.transform.s) : null,
        walls: g.walls ? !!g.walls.on : null, hudOff: ui ? ui.classList.contains('hud-off') : null,
        chip: (document.querySelector('.mc-mode') || {}).textContent || null, pos: s ? [s[0], s[1], s[2]].map(r).join(' ') : null
    };
};
const snap = (page) => page.evaluate(SNAP);
async function until(page, ms, ok) {
    const end = Date.now() + ms;
    for (;;) {
        const s = await snap(page);
        if (ok(s) || Date.now() > end) return s;
        await sleep(100);
    }
}
/** The course workers answer the next ask with this plan instead of making the course (window.__refuse); after that they are themselves.
 *  A press has up to three workers (m92-gen: the planner, the grown course, a spare planner that is heard only when the map is late):
 *  each one it asks says so, else the press goes on with the others. An ended worker says nothing. */
function installRefusal() {
    const Real = window.Worker;
    window.__refuse = null;
    window.Worker = class extends Real {
        set onmessage(f) { this.heard = f; super.onmessage = f; }
        get onmessage() { return this.heard; }
        terminate() { this.heard = null; super.terminate(); }
        postMessage(m, transfer) {
            const plan = window.__refuse;
            if (!plan || !m || m.t !== 'generate') return super.postMessage(m, transfer);
            plan.job ??= m.job;
            if (plan.job !== m.job) { window.__refuse = null; return super.postMessage(m, transfer); }
            setTimeout(() => this.heard && this.heard({ data: { t: 'track', job: m.job, track: null, plan } }), 400);
        }
    };
}

const pick = pickBrowser({ expected: chromium.executablePath() });
const args = env.SOFTWARE === '1' ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : [];
const browser = await chromium.launch({ ...pick.launch, headless: true, args: [...(pick.launch.args ?? []), ...args] });
async function open(part, o = {}) {
    const ctx = await browser.newContext({ viewport: o.view ?? { width: 1536, height: 730 }, deviceScaleFactor: 1.25 });
    await ctx.route('**/*', (route) => {
        const r = route.request();
        if (o.share && LOCAL && r.method() === 'POST' && /\/api\/share$/.test(new URL(r.url()).pathname)) return route.continue();
        if (!['GET', 'HEAD', 'OPTIONS'].includes(r.method()) || /google-analytics|googletagmanager|doubleclick/.test(r.url())) return route.abort();
        return route.continue();
    });
    await ctx.addInitScript(installRefusal);
    const page = await ctx.newPage();
    page.setDefaultTimeout(15000);
    page.on('pageerror', (e) => out.errors.push(`${run} ${part}: ${String(e.message).slice(0, 200)}`));
    const url = o.url ?? `${ORIGIN}/en/fly/?scene=${SCENE}&nowarn=1&render=off&set.input.howToFly=false&set.input.play=${o.play ?? 'easy'}`;
    await page.goto(url, { waitUntil: 'load', timeout: 90000 });
    await page.waitForFunction(() => ['ready', 'error'].includes(window.__gsfpv && window.__gsfpv.status), null, { timeout: 120000 });
    const radio = page.locator('.screen.radio [data-action=radio-keyboard]').first();
    if (await radio.waitFor({ state: 'visible', timeout: 1500 }).then(() => true, () => false)) await radio.click();
    await page.waitForFunction(() => { const g = window.__gsfpv; return !!(g.session && g.session.baseCollision) && !!(g.course && g.course.generateDialog); }, null, { timeout: 60000 });
    const hint = page.locator('[data-action=gpu-hint-never]').first();
    if (await hint.isVisible().catch(() => false)) await hint.click().catch(() => undefined);
    await sleep(800);
    return page;
}
const visible = (page, sel, ms = 4000) => page.locator(sel).first().waitFor({ state: 'visible', timeout: ms }).then(() => true, () => false);

// ------------------------------------------------------------------ M3
/** A making is on; Escape; the flight is free, nothing comes later. False: there was nothing to stop, so nothing was judged. */
async function stopped(page, part) {
    const on = await until(page, 20000, (s) => !!s.progress);
    if (!check(part, 'the making starts and says so', !!on.progress, on)) return false;
    await sleep(700);
    const before = await snap(page);
    if (!check(part, 'it is still being made when Escape is pressed', !!before.progress, before)) return false;
    await page.keyboard.press('Escape');
    const s = await until(page, 2000, (x) => !x.progress && !x.box && !x.paused);
    check(part, 'one Escape ends it: no line, no box, no menu, the flight goes on', !s.progress && !s.box && !s.paused && s.windows.length === 0, s);
    if (s.windows.length) await page.keyboard.press('Escape'); // the old page's pause menu
    const late = await until(page, LATE_MS, (x) => x.course !== 'none' || x.editor);
    return check(part, 'no late course and no late editor', late.course === 'none' && !late.editor && !late.progress, late);
}
async function m3b() {
    const page = await open('m3b');
    await page.keyboard.press('Shift+KeyB');
    await stopped(page, 'm3b');
    if ((await snap(page)).course === 'none') {
        await page.keyboard.press('Shift+KeyB');
        const s = await until(page, COURSE_MS, (x) => x.editor);
        check('m3b', 'the next Shift+B makes a course and the editor opens on it', s.editor && s.course !== 'none', s);
    }
    await page.context().close();
}
async function m3t() {
    const page = await open('m3t');
    await page.keyboard.press('Shift+KeyT');
    await stopped(page, 'm3t');
    await page.context().close();
}
async function m3g() {
    const page = await open('m3g');
    await page.keyboard.press('Shift+KeyG');
    await page.locator('[data-action=gen-build]').waitFor();
    await page.evaluate(() => { window.__refuse = { ok: false, reason: 'gaps', gaps: { minM: 10, maxM: 12 }, fitSize: null, tries: [] }; });
    await page.locator('[data-action=gen-build]').click();
    if (check('m3g', 'the box offers the level\'s distances', await visible(page, '[data-action=gen-noroom-grow]', 20000), await snap(page))) {
        await page.locator('[data-action=gen-noroom-grow]').click();
        await stopped(page, 'm3g');
    }
    await page.context().close();
}

/** car 21: the box a press gets where nothing fits near the drone (m92-gen): its button flies there and builds. Escape ends that too,
 *  also between the press and the respawn, when no worker has been asked yet */
async function m3f() {
    const part = 'm3f', page = await open(part);
    const farBox = async () => {
        await page.keyboard.press('Shift+KeyG');
        await page.locator('[data-action=gen-build]').waitFor();
        await page.evaluate(() => { window.__refuse = { ok: false, reason: 'far', near: [...window.__gsfpv.session.spawn].slice(0, 3), nearM: 30, fitSize: null, tries: [] }; });
        await page.locator('[data-action=gen-build]').click();
        return visible(page, '[data-action=gen-noroom-grow]', 20000);
    };
    if (check(part, 'the box offers to fly to the nearest place', await farBox(), await snap(page))) {
        await page.locator('[data-action=gen-noroom-grow]').click();
        if (await stopped(page, part) && check(part, 'the box comes again', await farBox(), await snap(page))) {
            await page.evaluate(() => document.querySelector('[data-action=gen-noroom-grow]').click());
            await page.keyboard.press('Escape');
            const late = await until(page, LATE_MS, (x) => x.course !== 'none' || x.progress || x.paused);
            check(part, 'Escape at once after its button: nothing is made later, no menu', late.course === 'none' && !late.progress && !late.paused && !late.box, late);
        }
    }
    await page.context().close();
}

/** car 21: the course editor's own way: its Course menu, Generate, Add here, Build; Escape ends that making and leaves the editor on
 *  the course as it was, nothing is added later */
async function m3e() {
    const part = 'm3e', page = await open(part);
    if (await editor(page, part)) {
        const was = await snap(page);
        // the question comes only over a course with changes
        for (const q of ['[data-top="course"]', '.ce-menu [data-item="generate"]', '.life-ask [data-ask="yes"]']) await page.locator(q).first().click({ timeout: 3000 }).catch(() => 0);
        await page.locator('[data-action=gen-where-add]').click({ timeout: 10000 });
        await page.locator('[data-action=gen-build]').click();
        const on = await until(page, 20000, (x) => !!x.progress);
        await sleep(300);
        const before = await snap(page);
        if (check(part, 'Add here is being made when Escape is pressed', !!on.progress && !!before.progress && before.gates === was.gates, before)) {
            await page.keyboard.press('Escape');
            const now = await until(page, 2000, (x) => !x.progress && !x.box);
            check(part, 'one Escape ends it and the editor stays open on the same course', !now.progress && !now.box && now.editor && now.gates === was.gates && now.windows.length === 0, now);
            const late = await until(page, LATE_MS, (x) => x.gates !== was.gates || !x.editor || !!x.progress);
            check(part, 'nothing is added later', late.gates === was.gates && late.editor && !late.progress, late);
        }
    }
    await page.context().close();
}

// ------------------------------------------------------------------ M4
async function m4() {
    const part = 'm4';
    const page = await open(part);
    const MIN = '[data-testid=gen-gap-min]';
    const MAX = '[data-testid=gen-gap-max]';
    const LINE = '[data-testid=gen-gaps-fixed]';
    const type = async (sel, v) => { await page.locator(sel).click({ clickCount: 3 }); await page.keyboard.type(String(v)); };
    const leave = async () => { await page.locator('.gen-dialog h2').click(); await sleep(150); };
    const look = async () => ({ from: await page.locator(MIN).inputValue(), to: await page.locator(MAX).inputValue(), line: (await page.locator(LINE).isVisible()) ? await page.locator(LINE).textContent() : null });
    const dialog = async () => { await page.keyboard.press('Shift+KeyG'); await page.locator(MIN).waitFor(); };
    await dialog();
    await page.locator('[data-action=gen-level-pro]').click();
    await type(MIN, 5);
    await type(MAX, 9);
    await leave();
    let s = await look();
    check(part, '5 to 9 is kept', s.from === '5' && s.to === '9' && !s.line, s);
    await type(MIN, 15);
    await page.locator(MAX).click({ clickCount: 3 });
    s = await look();
    check(part, "'to' stands as it was while the pilot goes from 'from' to it", s.from === '15' && s.to === '9' && !s.line, s);
    await page.keyboard.type('30');
    await leave();
    s = await look();
    check(part, '15 to 30 is kept and nothing is said to be changed', s.from === '15' && s.to === '30' && !s.line, s);
    await page.locator('[data-action=gen-x]').click();
    await dialog();
    s = await look();
    check(part, 'the window opens with 15 to 30 again', s.from === '15' && s.to === '30', s);
    await type(MIN, 40);
    await leave();
    s = await look();
    check(part, "'to' below 'from' is raised, and the page names it", s.from === '40' && s.to === '40' && /'to' is now 40 m/.test(s.line ?? ''), s);
    await type(MIN, 12);
    await type(MAX, 90);
    await page.locator('[data-action=gen-build]').click();
    const b = await until(page, 10000, (x) => !!x.progress);
    const got = await page.evaluate(() => ({ gaps: window.__gsfpv.course.request?.gaps ?? null, says: /'to' is now 60 m/.test(document.body.innerText) }));
    check(part, 'Build pressed straight from the field builds with 12 to 60 and says what it changed', !!b.progress && got.gaps?.minM === 12 && got.gaps?.maxM === 60 && got.says, { ...got, progress: b.progress, windows: b.windows });
    await page.keyboard.press('Escape');
    await page.context().close();
}

// ------------------------------------------------------------------ M6
const HOTKEYS = ['Shift+KeyT', 'Shift+KeyB', 'Shift+BracketRight', 'KeyM', 'KeyC', 'KeyH', 'KeyV', 'KeyR', 'Shift+KeyG'];
async function m6() {
    const part = 'm6';
    const page = await open(part);
    const a0 = await snap(page);
    await page.keyboard.press('KeyH');
    const a1 = await until(page, 3000, (x) => x.hudOff !== a0.hudOff);
    check(part, 'control: with no window key H hides the texts of the flight', a1.hudOff !== a0.hudOff, { before: a0.hudOff, after: a1.hudOff });
    await page.keyboard.press('KeyH');
    await sleep(300);
    for (const [name, key, sel] of [['messages', 'Shift+KeyJ', '.messages-panel'], ['key list', 'KeyK', '.panel'], ['share', 'KeyL', '.panel.share'], ['settings', 'KeyO', '.panel.settings']]) {
        await page.keyboard.press(key);
        if (!check(part, `${name}: opens`, await visible(page, sel, 6000), await snap(page))) continue;
        await sleep(400);
        const before = await snap(page);
        const did = [];
        for (const k of HOTKEYS) {
            await page.keyboard.press(k);
            await sleep(350);
            const s = await snap(page);
            for (const f of Object.keys(before)) if (JSON.stringify(s[f]) !== JSON.stringify(before[f])) did.push(`${k}: ${f} ${JSON.stringify(before[f])} -> ${JSON.stringify(s[f])}`.slice(0, 160));
            if (did.length) break;
        }
        check(part, `${name}: no hotkey acts behind it`, did.length === 0, { did });
        if (did.length) { for (let i = 0; i < 4 && (await snap(page)).windows.length; i++) { await page.keyboard.press('Escape'); await sleep(300); } if ((await snap(page)).progress) await page.keyboard.press('Escape'); if ((await snap(page)).editor) break; continue; }
        await page.keyboard.press('Escape');
        let s = await until(page, 2000, (x) => x.windows.length === 0);
        check(part, `${name}: one Escape closes it and nothing else happens`, s.windows.length === 0 && !s.paused, s);
        await page.keyboard.press(key);
        await visible(page, sel, 6000);
        await sleep(400);
        // the focus out of a field first: there the key is a letter
        await page.evaluate(() => document.activeElement?.blur());
        await page.keyboard.press(key);
        s = await until(page, 2000, (x) => x.windows.length === 0);
        check(part, `${name}: its own key closes it too`, s.windows.length === 0, s);
        for (let i = 0; i < 3 && (await snap(page)).windows.length; i++) { await page.keyboard.press('Escape'); await sleep(300); }
    }
    await page.keyboard.press('KeyP');
    check(part, 'the pause menu opens', await visible(page, '.pause-menu', 4000));
    await sleep(400);
    await page.keyboard.press('KeyP');
    let s = await until(page, 3000, (x) => x.windows.length === 0);
    check(part, 'its keys work: P goes on with the flight', s.windows.length === 0 && !s.paused, s);
    if (s.windows.length === 0) { await page.keyboard.press('KeyP'); await visible(page, '.pause-menu', 4000); await sleep(400); }
    await page.keyboard.press('KeyO');
    check(part, 'its keys work: O opens the settings from it', await visible(page, '.panel.settings', 4000), await snap(page));
    await page.context().close();
}

// ------------------------------------------------------------------ N1
async function n1() {
    for (const view of [{ width: 1536, height: 730 }, { width: 390, height: 844 }]) {
        const part = 'n1';
        const name = `${view.width}x${view.height}`;
        const page = await open(part, { view });
        await page.keyboard.press('KeyB');
        if (check(part, `${name}: the report form opens`, await visible(page, '.panel.feedback #fb-contact', 8000), await snap(page))) {
            await page.locator('#fb-contact').click();
            await page.keyboard.type('a pilot');
            const box = await page.locator('.panel.feedback').boundingBox();
            await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
            await page.mouse.wheel(0, 3000);
            await sleep(500);
            const s = await page.evaluate(() => {
                const p = document.querySelector('.panel.feedback');
                const r = p.querySelector('.panel-x').getBoundingClientRect();
                const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
                return { scrolled: Math.round(p.scrollTop), room: p.scrollHeight - p.clientHeight, x: r.x + r.width / 2, y: r.y + r.height / 2, own: !!top && !!top.closest('.panel.feedback .panel-x') };
            });
            check(part, `${name}: the form is longer than the page and scrolled to its end`, s.room > 20 && s.scrolled > 20, s);
            check(part, `${name}: its cross is in sight and nothing lies over it`, s.own, s);
            await page.mouse.click(s.x, s.y);
            const e = await until(page, 2000, (x) => x.windows.length === 0);
            check(part, `${name}: the cross closes the form`, e.windows.length === 0, e);
        }
        await page.context().close();
    }
}

// ------------------------------------------------------------------ N2, N4: the box of no course
/** Shift+G, Build; the course worker's answer is 'no course with these distances' */
async function refused(page) {
    await page.keyboard.press('Shift+KeyG');
    await page.locator('[data-action=gen-build]').waitFor();
    await page.evaluate(() => { window.__refuse = { ok: false, reason: 'gaps', gaps: { minM: 10, maxM: 12 }, fitSize: null, tries: [] }; });
    await page.locator('[data-action=gen-build]').click();
    return visible(page, '[data-testid=gen-noroom]', 30000);
}
async function n2() {
    const part = 'n2';
    const page = await open(part);
    if (check(part, 'the box says why there is no course', await refused(page), await snap(page))) {
        await sleep(300);
        await page.keyboard.press('Escape');
        let s = await until(page, 2000, (x) => !x.box);
        await sleep(300);
        s = await snap(page);
        check(part, 'one Escape closes the box and nothing else happens', !s.box && !s.paused && s.windows.length === 0, s);
        if (s.windows.length) await page.keyboard.press('Escape');
        await page.keyboard.press('Escape');
        check(part, 'the next Escape opens the pause menu', await visible(page, '.pause-menu', 3000), await snap(page));
    }
    await page.context().close();
}
/** every cross in the top centre: is it the thing under the mouse there; and does the box lie over the messages */
const crosses = (page) => page.evaluate(() => {
    const seen = (e) => !!e && e.getClientRects().length > 0 && (!e.checkVisibility || e.checkVisibility());
    const all = [...document.querySelectorAll('.msg-x, .gen-box .panel-x, .course-hud .course-hud-x')].filter(seen).map((e) => {
        const r = e.getBoundingClientRect();
        const t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        return { cross: e.dataset.action || e.className, own: t === e || e.contains(t), over: t && t !== e ? String(t.className).slice(0, 40) : null };
    });
    const b = document.querySelector('.gen-box').getBoundingClientRect();
    const lines = [...document.querySelectorAll('.hud-note .msg')].filter(seen).map((e) => e.getBoundingClientRect());
    const meet = lines.filter((r) => Math.min(r.right, b.right) - Math.max(r.left, b.left) > 1 && Math.min(r.bottom, b.bottom) - Math.max(r.top, b.top) > 1).length;
    return { all, lines: lines.length, meet, message: all.some((x) => x.cross === 'message-close'), inPage: b.left >= 0 && b.right <= innerWidth && b.bottom <= innerHeight };
});

// ------------------------------------------------------------------ N3, N4
/** Shift+B with no course: a course is made and the editor opens on it (its edit view, not a flight) */
async function editor(page, part) {
    await page.keyboard.press('Shift+KeyB');
    const s = await until(page, COURSE_MS, (x) => x.editor);
    await sleep(1500);
    return check(part, 'the editor is open on a course', s.editor && s.course !== 'none', s);
}
async function n3() {
    const part = 'n3';
    const page = await open(part);
    if (await editor(page, part)) {
        await page.keyboard.press('Space');
        let s = await until(page, 6000, (x) => x.flying);
        check(part, 'Space flies the course', s.flying, s);
        await sleep(800);
        await page.keyboard.press('Escape');
        s = await until(page, 2500, (x) => !x.flying);
        await sleep(300);
        s = await snap(page);
        check(part, 'Escape leads back to the editor, no menu comes', s.editor && !s.flying && !s.paused && s.windows.length === 0, s);
        if (s.windows.length) { await page.keyboard.press('Escape'); await sleep(400); }
        if ((await snap(page)).flying) { await page.locator('[data-top=fly]').click(); await until(page, 4000, (x) => !x.flying); }
        await sleep(300);
        await page.keyboard.press('Control+KeyZ'); // nothing to undo: a message with a cross stays after the editor
        await sleep(300);
        await page.keyboard.press('Escape');
        s = await until(page, 3000, (x) => !x.editor);
        check(part, 'the next Escape leaves the editor, no menu comes', !s.editor && !s.paused && s.windows.length === 0, s);
        const four = 'n4';
        if (check(four, 'the box of no course is up over a course', await refused(page), await snap(page))) {
            for (const view of [{ width: 1536, height: 730 }, { width: 844, height: 390 }]) {
                await page.setViewportSize(view);
                await sleep(700);
                const c = await crosses(page);
                check(four, `${view.width}x${view.height}: a message with its cross is there too`, c.message, c);
                check(four, `${view.width}x${view.height}: every cross takes the mouse, the box lies over no message`, c.all.length >= 2 && c.all.every((x) => x.own) && c.meet === 0 && c.inPage, c);
            }
            await page.setViewportSize({ width: 1536, height: 730 });
            await sleep(500);
            await page.locator('.msg-x').first().click({ timeout: 3000 }).catch(() => undefined);
            await sleep(300);
            const c = await crosses(page);
            check(four, 'the message closes by its cross while the box stays', !c.message, c);
        }
    }
    await page.context().close();
}

// ------------------------------------------------------------------ M7
async function flies(page, part, name) {
    await sleep(700);
    const before = await snap(page);
    check(part, `${name}: the editor shows the edit view`, before.editor && !before.flying, before);
    await page.keyboard.press('Space');
    const s = await until(page, 5000, (x) => x.flying);
    check(part, `${name}: one Space flies the course`, s.flying && s.editor, s);
    // out by the bar's own buttons, which every build has
    if (s.flying) { await page.locator('[data-top=fly]').click(); await until(page, 4000, (x) => !x.flying); }
    await sleep(400);
}
const leave = async (page) => { await page.locator('[data-top=exit]').click(); await until(page, 4000, (x) => !x.editor); await sleep(500); };
async function m7() {
    const part = 'm7';
    const page = await open(part);
    if (await editor(page, part)) {
        await flies(page, part, 'from a drone at rest');
        const sound = page.locator('[data-action=sound-toggle]').first();
        await sound.click();
        await flies(page, part, 'after a click on the Sound button');
        await leave(page);
        await page.keyboard.press('Space');
        await sleep(1500);
        await page.keyboard.press('Shift+KeyB');
        await until(page, 8000, (x) => x.editor);
        await flies(page, part, 'after motors that ran');
        await leave(page);
        await page.keyboard.press('Space');
        await page.keyboard.press('Shift+KeyB');
        await until(page, 8000, (x) => x.editor);
        await flies(page, part, 'after motors only being started');
        await leave(page);
        await sound.click();
        await page.keyboard.press('Shift+KeyB');
        await until(page, 8000, (x) => x.editor);
        await flies(page, part, 'after Sound was clicked in the flight');
    }
    await page.context().close();
}
async function m7p() {
    const part = 'm7p';
    const page = await open(part, { play: 'pilot' });
    if (await editor(page, part)) {
        await leave(page);
        await page.keyboard.press('Space');
        await sleep(600);
        await page.keyboard.down('KeyW');
        await sleep(400);
        await page.keyboard.up('KeyW');
        await page.keyboard.press('Shift+KeyB');
        await until(page, 8000, (x) => x.editor);
        await flies(page, part, 'pilot scheme, after motors that ran');
    }
    await page.context().close();
}

// ------------------------------------------------------------------ M8
/** the gates as the course holds them (the scan's own frame): the same whatever the scene's size is */
const gatesOf = (page) => page.evaluate(() => {
    const c = window.__gsfpv.course;
    const k = c && c.shareTrack ? c.shareTrack() : null;
    return k ? { n: k.gates.length, pos: k.gates.map((g) => [...g.pos]), size: window.__gsfpv.session.transform.s } : null;
});
function apart(a, b) {
    if (!a || !b || a.n !== b.n) return { same: false, before: a && a.n, after: b && b.n };
    const m = Math.max(...a.pos.map((p, i) => Math.hypot(p[0] - b.pos[i][0], p[1] - b.pos[i][1], p[2] - b.pos[i][2])));
    return { same: m < 0.02, gates: a.n, farthest: Math.round(m * 1000) / 1000, sizes: [a.size, b.size] };
}
async function m8() {
    const part = 'm8';
    const page = await open(part, { share: true });
    await page.keyboard.press('Shift+KeyG');
    await page.locator('[data-action=gen-level-pro]').click();
    await page.locator('[data-action=gen-build]').click();
    let s = await until(page, COURSE_MS, (x) => x.course === 'generated' && !x.progress);
    if (check(part, 'a course is made', s.course === 'generated', s)) {
        const made = await gatesOf(page);
        await page.keyboard.press('Shift+BracketRight');
        await sleep(1500);
        await page.keyboard.press('Shift+BracketRight');
        await sleep(1500);
        s = await until(page, 60000, (x) => x.course === 'generated' && !x.progress);
        const larger = await gatesOf(page);
        check(part, 'the scene is larger and the course is the same', !!larger && larger.size > made.size && apart(made, larger).same, apart(made, larger));
        if (LOCAL) {
            await page.keyboard.press('KeyL');
            const field = page.locator('[data-testid=share-url]');
            const link = await field.waitFor({ state: 'visible', timeout: 20000 }).then(() => sleep(1500)).then(() => field.inputValue(), () => null);
            const html = link ? await fetch(link).then((r) => r.text(), () => '') : '';
            const go = (/id="go" href="([^"]+)"/.exec(html)?.[1] ?? link ?? '').replace(/&amp;/g, '&');
            if (check(part, "Share gives a link that names a course", /[?&]course=/.test(go), { link, go: go.slice(0, 200) })) {
                const u = new URL(go, ORIGIN);
                for (const [k, v] of [['nowarn', '1'], ['render', 'off'], ['set.input.howToFly', 'false']]) u.searchParams.set(k, v);
                const other = await open(part, { url: u.toString() });
                await until(other, COURSE_MS, (x) => x.course !== 'none' && !x.progress);
                const got = await gatesOf(other);
                check(part, "behind Share's link a fresh browser has the same course", apart(larger, got).same, { ...apart(larger, got), course: u.searchParams.get('course') });
                await other.context().close();
            }
            await page.keyboard.press('Escape');
            await sleep(400);
        }
        const address = page.url();
        await page.reload({ waitUntil: 'load', timeout: 90000 });
        await page.waitForFunction(() => window.__gsfpv && window.__gsfpv.status === 'ready', null, { timeout: 120000 });
        s = await until(page, COURSE_MS, (x) => x.course !== 'none' && !x.progress);
        await sleep(1500);
        const again = await gatesOf(page);
        check(part, 'the page loaded again has the same course at the larger size', apart(larger, again).same && Math.abs(again.size - larger.size) < 1e-6, { ...apart(larger, again), query: address.split('?')[1], course: s.course });
    }
    await page.context().close();
}

// ------------------------------------------------------------------ the top row (the walker's N5 and N6)
const TOP = { share: ['[data-action=share-top]', '.panel.share'], settings: ['[data-action=open-settings]', '.panel.settings'], feedback: ['[data-action=open-feedback]', '.panel.feedback'], messages: ['[data-action=messages-open]', '.messages-panel'], pause: ['.top-actions [data-action=pause]', '.pause-menu'] };
/** a press of the mouse on a button of the row where the pilot sees it; false: a window lies over the whole of it */
async function press(page, name) {
    const at = await page.evaluate((sel) => {
        const b = document.querySelector(sel);
        const q = b.getBoundingClientRect();
        for (const k of [0.5, 0.15, 0.85]) for (const m of [0.5, 0.2, 0.8]) {
            const p = [q.left + q.width * k, q.top + q.height * m];
            if (b.contains(document.elementFromPoint(p[0], p[1]))) return p;
        }
        return null;
    }, TOP[name][0]);
    if (!at) return false;
    await page.mouse.click(at[0], at[1]);
    await sleep(500);
    return true;
}
/** the windows in sight, and the one on top at the middle of each */
const tops = (page) => page.evaluate((all) => {
    const up = Object.entries(all).filter(([, [, w]]) => document.querySelector(w));
    const seen = up.filter(([, [, w]]) => { const e = document.querySelector(w); const q = e.getBoundingClientRect(); return e.contains(document.elementFromPoint(q.left + q.width / 2, q.top + 12)); });
    return { up: up.map(([n]) => n).join(' '), seen: seen.map(([n]) => n).join(' ') };
}, TOP);
async function t1() {
    const part = 't1', page = await open(part, { play: 'pilot' }); // the scheme that captures no mouse
    for (const name of Object.keys(TOP)) {
        await press(page, name);
        const a = await tops(page);
        const again = await press(page, name);
        const b = await tops(page), s = await snap(page);
        check(part, `${name}: the first press opens, the second closes, the flight goes on`, a.seen === name && again && b.up === '' && !s.paused, { first: a, second: b, inSight: again });
        for (let i = 0; i < 3 && (await snap(page)).windows.length; i++) { await page.keyboard.press('Escape'); await sleep(300); }
    }
    await page.context().close();
}
async function t2() {
    const part = 't2', page = await open(part);
    await page.keyboard.press('Shift+KeyB');
    const e = await until(page, COURSE_MS, (x) => x.editor);
    await sleep(1000);
    if (check(part, 'the editor opens', e.editor, e)) {
        const line = () => page.evaluate(() => /no flight to pause/.test(document.querySelector('.msg-stack')?.innerText ?? ''));
        await press(page, 'pause');
        let s = await snap(page), said = await line();
        check(part, 'Pause over the editor says why there is nothing to pause and which keys lead on', said && s.editor && s.windows.length === 0, { said, ...s });
        await press(page, 'feedback');
        const form = await tops(page);
        await press(page, 'pause');
        s = await snap(page);
        check(part, 'Pause beside the report form over the editor: the form goes, the editor stays', form.seen === 'feedback' && s.windows.length === 0 && s.editor, { form, ...s });
        await press(page, 'feedback');
        await press(page, 'feedback');
        s = await snap(page);
        check(part, 'Feedback pressed twice over the editor: the form is gone, the editor stays', s.windows.length === 0 && s.editor, s);
    }
    await page.context().close();
}
async function t3() {
    const part = 't3', page = await open(part, { play: 'pilot' });
    const names = Object.keys(TOP);
    for (const first of names) for (const second of names.filter((n) => n !== first)) {
        await press(page, first);
        const a = await tops(page);
        const did = await press(page, second);
        const b = await tops(page);
        check(part, `${second} beside the open ${first}: it opens in sight`, a.seen === first && (!did || b.seen.split(' ').includes(second)), { before: a, after: b, inSight: did });
        for (let i = 0; i < 4 && (await snap(page)).windows.length; i++) { await page.keyboard.press('Escape'); await sleep(250); }
    }
    await press(page, 'feedback');
    await page.locator('[data-testid=fb-message]').fill('three gates are in the wall');
    await press(page, 'pause');
    const menu = await tops(page);
    await page.keyboard.press('Escape');
    await sleep(300);
    await press(page, 'feedback');
    const text = await page.locator('[data-testid=fb-message]').inputValue().catch(() => null);
    check(part, 'Pause beside the report form opens the pause menu, and the text is there when the form opens again', menu.seen === 'pause' && text === 'three gates are in the wall', { menu, text });
    await page.context().close();
}

// ------------------------------------------------------------------ run
const KEYS = keyCases({ check, origin: () => ORIGIN, scene: () => SCENE, executable: pick.executable, errors: out.errors, dist: resolve(where) });
const CASES = { m3b, m3t, m3g, m3f, m3e, m4, m6, n1, n2, n3, m7, m7p, m8, t1, t2, t3, ...KEYS };
const CHOSEN = (caseArg ?? Object.keys(CASES).filter((c) => !KEYS[c]).join(',')).split(',');
for (const c of CHOSEN) if (!CASES[c]) { console.error(`no case ${c}: ${Object.keys(CASES).join(' ')}`); process.exit(2); }
const kids = [];
try {
    if (LOCAL) {
        const data = mkdtempSync(join(env.TEMP_DIR ?? tmpdir(), 'm93-fix-'));
        kids.push(spawn(process.execPath, [join(REPO, 'tools', 'bench', 'scripts', 'serve-csp.mjs'), resolve(where), String(PORT)], { env: { ...env, API_PROXY: `http://127.0.0.1:${API_PORT}` }, stdio: 'ignore' }));
        kids.push(spawn('python', [join(REPO, 'apps', 'api', 'server.py')], { env: { ...env, DATA_DIR: data, PORT: String(API_PORT), PUBLIC_ORIGIN: ORIGIN, TG_BOT_TOKEN: '', TG_CHAT_ID: '', MIN_FREE_GB: '0' }, stdio: 'ignore' }));
        let up = false;
        for (let i = 0; i < 80 && !up; i++) { up = (await Promise.all([`${ORIGIN}/en/`, `http://127.0.0.1:${API_PORT}/api/health`].map((u) => fetch(u).then(() => true, () => false)))).every(Boolean); if (!up) await sleep(250); }
        if (!up) throw new Error('the servers did not start');
    } else if (!env.SCENE) {
        // Shift+B makes a course only on a scan without a saved one
        for (const s of ['d10c5638', '2f1ddf5f', '1994c65c', '887f27aa']) {
            const list = await fetch(`${ORIGIN}/api/tracks?scene=${s}`).then((r) => r.json());
            if ((list.tracks ?? []).length === 0) { SCENE = s; break; }
        }
        out.scene = SCENE;
    }
    for (run = 1; run <= RUNS; run++) {
        for (const c of CHOSEN) await CASES[c]().catch((e) => check(c, 'the case ran to its end', false, { error: String(e.message || e).split('\n')[0].slice(0, 240) }));
    }
} finally {
    await browser.close();
    for (const k of kids) k.kill();
}
const failed = out.steps.filter((s) => !s.pass);
out.failedCases = [...new Set(failed.map((s) => s.part))];
// what a machine without a graphics card says of its own drawing is no fault of the page
const errors = out.errors.filter((e) => !/copyExternalImageToTexture|createBuffer|WebGPU|GPUDevice|GPUQueue/.test(e));
out.pass = failed.length === 0 && out.steps.length > 0 && errors.length === 0;
out.seconds = Math.round((Date.now() - t0) / 1000);
mkdirSync(dirname(resolve(outFile)), { recursive: true });
writeFileSync(outFile, JSON.stringify(out, null, 1).replace(/[^\x00-\x7f]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`)); // ASCII, as every file of evidence/
console.log(JSON.stringify({ pass: out.pass, steps: out.steps.length, failed: failed.length, failedCases: out.failedCases, errors: errors.slice(0, 3), seconds: out.seconds }));
process.exit(out.pass ? 0 : 1);
