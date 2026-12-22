// Lane m92-start (docs/wip/m92-start.md), the owner's report of 2026-12-21 (R-20261221-0002, 0003): he edited the start gate,
// pressed fly and the drone was far from the scan. The pilot's own path with the MOUSE at 1536x730 (device scale 1.25), a fresh
// profile per case. In the course editor the START gate is edited in six ways, and after each one Fly the course is pressed:
//   drag    a move arrow of the gate dragged along the floor          height  the up arrow dragged
//   turn    a turn ring dragged                                       far     moved 25 m or more by several drags
//   near    dragged beside gate 2 (4 m at most)       undo    a drag, then the top bar's Undo
// PASS of a way: the drone stands on the edited START gate's own line (at most 1 m beside it), before the gate and at most
// 2.5 m from it (level pro: the start straight is 1.5 m), and faces through it (at most 15 degrees off). Where the gate
// stands in a wall (no room for the drone in the 1.5 m before it, asked of the scan's walls): at most 3 m from the gate.
// Course sources: gen (Shift+G, Build), hand (Course > New empty course, three gates by clicks), loaded (opened from the
// list), link (course=<id>), pad (the DJI pad: armed in flight, the editor opened in that flight, the drone's throttle left
// where it is for EDIT_MS while the start is edited, then the arm button), menu (the editor opened over the pause menu and its
// drone card, the 'layers' errors of the reports), crash (the second review's finding 1: the same pad flies off START, Fly by
// Sound by its key Backslash, a crash, key R: the drone stands at the place sound mode chose, not at START; then sound mode off
// and key R: START again). A drag that moved nothing is tried again, at most twice (`again` in the step). Local runs: `hand` is saved to the local API, the
// page loaded again on it and flown: the same check (step 'saved'). A console error or a page error fails the case.
//   node tools/bench/scripts/m92-start-accept.mjs <dist folder|https://site/en> <out.json>
// With a dist folder the probe serves it (serve-csp.mjs, PORT, default 8800) with the local API (apps/api/server.py, API_PORT,
// default 8801, a fresh DATA_DIR in TEMP_DIR) that holds the courses of CACHE (<id>.v1.json, read from live by GET). With an
// address every request but GET and HEAD is aborted, nothing is saved. A case that could not be carried out (no judged step
// failed) is run once more, named under `repeated`.
// env: SCENES (';' between, <scan>@<s,x,y,z>, default the owner's scene at his size), SOURCES (comma list), WAYS (comma list),
// SAVED (the course id of loaded and link; default the first one of CACHE for the scan, else the one `hand` saved), RUNS=1,
// EDIT_MS=12000, PAGES=2 (pages open at once), RENDER=1 (draw; hold the GPU lock), SHOT=<png> (RENDER=1: the view after the first way of the first case).
// Prints one JSON verdict line; exit 1 when a step fails.
import { createRequire } from 'node:module';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { pickBrowser } from '../src/chrome.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const [where, outPath] = process.argv.slice(2);
if (!where || !outPath) { console.error('usage: m92-start-accept.mjs <dist|https://site/en> <out.json>'); process.exit(2); }
const env = process.env;
const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const LIVE = /^https?:/.test(where);
const PORT = Number(env.PORT || 8800), API_PORT = Number(env.API_PORT || PORT + 1);
const TEMP = env.TEMP_DIR || 'U:/Temp/gsfpv-train7/m92-start';
const CACHE = env.CACHE || join(REPO, '.cache', 'm92');
const base = LIVE ? where.replace(/\/$/, '') : `http://localhost:${PORT}/en`;
const API = `http://127.0.0.1:${API_PORT}`;
const SCENES = (env.SCENES || 'd752c7bd@2.297,-36.425,-3.163,-3.751').split(';').map((x) => { const [scan, tf] = x.split('@'); return { scan, tf: tf || null }; });
const ALL_WAYS = ['drag', 'height', 'turn', 'far', 'near', 'undo'];
const WAYS = env.WAYS ? env.WAYS.split(',') : ALL_WAYS;
const SOURCES = (env.SOURCES || (LIVE ? 'gen,link,pad,menu,crash' : 'gen,hand,loaded,link,pad,menu,crash')).split(',');
const RUNS = Number(env.RUNS || 1), EDIT_MS = Number(env.EDIT_MS || 12000), RENDER = env.RENDER === '1';
const W = 1536, H = 730, DSF = 1.25;
const CASE_MS = Number(env.CASE_MS || 240000);
const BESIDE_M = 1, BEFORE_M = 2.5, FACING_DEG = 15;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const r2 = (v) => (v === null || v === undefined ? null : Math.round(v * 100) / 100);
const len = (a, b) => (a && b ? Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) : null);
async function until(fn, ok, ms, step = 200) {
    const t0 = Date.now();
    let v = await fn();
    while (!ok(v) && Date.now() - t0 < ms) { await sleep(step); v = await fn(); }
    return { ok: ok(v), v, ms: Date.now() - t0 };
}

/** the fake DJI pad (known-controller-probe.mjs): shown once the probe sets it; button bit 2 is its start/stop (the arm) */
function installPad() {
    const s = { axes: [0, 0, -1, 0, 0], buttons: 0x50, ts: performance.now(), present: false };
    window.__pad = { set(a, b) { if (a) s.axes = a.slice(); if (b !== null && b !== undefined) s.buttons = b; s.ts = performance.now(); s.present = true; } };
    const buttons = Array.from({ length: 24 }, (_, i) => ({ get pressed() { return ((s.buttons >> i) & 1) === 1; }, get value() { return (s.buttons >> i) & 1; }, touched: false }));
    const pad = { id: 'HID Interface (Vendor: 2ca3 Product: 1021)', index: 0, connected: true, mapping: '', vibrationActuator: null, get axes() { return s.axes.slice(0, 5); }, buttons, get timestamp() { return s.ts; } };
    Object.defineProperty(Navigator.prototype, 'getGamepads', { value: () => [s.present ? pad : null, null, null, null], configurable: true });
}

/** the page now: the START gate and the drone in the flown world, the editor, the course */
const STATE = `(() => {
    const g = window.__gsfpv || {}; const c = g.course || {}; const e = c.editor || {};
    let v = null; try { v = window.__gsfpvEditView ? window.__gsfpvEditView() : null; } catch (x) { v = null; }
    const ses = g.session || null; const s = ses && ses.runner ? ses.runner.sim.s : null; const tr = ses ? ses.transform : null;
    const gates = v && v.course ? v.course.gates : null;
    const flown = (p) => (tr && p ? [tr.s * p[0] + (tr.t[0] || 0), tr.s * p[1] + (tr.t[1] || 0), tr.s * p[2] + (tr.t[2] || 0)] : null);
    const look = (q) => { const [w, x, y, z] = q; return [-(2 * (x * z + w * y)), -(2 * (y * z - w * x)), -(1 - 2 * (x * x + y * y))]; };
    const armed = g.controls && g.controls.gate ? !!g.controls.gate.armed : null; const block = g.controls ? g.controls.block ?? null : null;
    return { status: g.status ?? null, open: !!e.open, mode: v ? v.mode : null, selected: e.selected ?? null, said: String(e.said || '').slice(0, 160),
        n: gates ? gates.length : null, gate: gates && gates[0] ? { pos: flown(gates[0].pos), way: look(gates[0].quat) } : null,
        gate2: gates && gates[1] ? flown(gates[1].pos) : null, axes: v ? v.axes : null, stand: v && v.stand ? v.stand.screen : null,
        drone: s ? [s[0], s[1], s[2]] : null, spawn: ses ? [...ses.spawn] : null, spawnFrom: ses ? ses.spawnFrom : null, armed, block, craft: g.controls ? g.controls.source : null, scale: tr ? tr.s : null,
        source: c.source ?? null, track: c.track ? c.track.id : null, serverTracks: c.serverTracks ?? null, saved: c.saved ?? null, gates: c.gates ?? 0,
        record: typeof c.starts === 'function' ? c.starts() : null, dialog: !!document.querySelector('[data-testid=gen-dialog]'), problem: c.problem ?? null };
})()`;
/** the drone's nose now (sim-core state: x, y, z, vx, vy, vz, then the body quaternion w, x, y, z; the nose is the body's -z) */
const NOSE = `(() => { const ses = window.__gsfpv && window.__gsfpv.session; const a = ses && ses.runner ? ses.runner.sim.s : null; if (!a) return null;
    const [w, x, y, z] = [a[6], a[7], a[8], a[9]]; return { dir: [-2 * (x * z + w * y), -2 * (y * z - w * x), -(1 - 2 * (x * x + y * y))] }; })()`;

/** where the drone stands to a gate (flown world): along its line before it, beside the line, and how far off its way the nose is */
function judgePose(drone, nose, gate) {
    if (!drone || !gate) return { ok: false, far: null };
    const d = [gate.pos[0] - drone[0], gate.pos[1] - drone[1], gate.pos[2] - drone[2]];
    const far = Math.hypot(...d);
    const before = d[0] * gate.way[0] + d[1] * gate.way[1] + d[2] * gate.way[2];
    const beside = Math.sqrt(Math.max(0, far * far - before * before));
    const flat = Math.hypot(gate.way[0], gate.way[2]);
    const off = flat > 0.2 && nose ? (Math.acos(Math.max(-1, Math.min(1, (nose[0] * gate.way[0] + nose[2] * gate.way[2]) / flat))) * 180) / Math.PI : null;
    return { ok: beside <= BESIDE_M && before > 0 && before <= BEFORE_M && (off === null || off <= FACING_DEG), far: r2(far), before: r2(before), beside: r2(beside), offDeg: r2(off) };
}

/** no place within 1.5 m before the gate has room for the drone (the gate stands in a wall): near it and facing through it is right */
const NO_ROOM = (gate) => `(() => { const s = window.__gsfpv.session, c = s.collision, g = ${JSON.stringify(gate)}; if (!c || !g) return false;
    for (let b = 0.25; b <= 1.5; b += 0.25) if (!c.querySphere(...g.pos.map((v, k) => v - g.way[k] * b), (s.params?.boundRadius ?? 0.2) + 0.03, { x: 0, y: 0, z: 0 })) return false;
    return true; })()`;
const inWall = (p) => ({ ...p, noRoom: true, ok: p.far !== null && p.far <= 3 && (p.offDeg === null || p.offDeg <= FACING_DEG) });

const pick = pickBrowser({ expected: chromium.executablePath() });
let browser = null;
const kids = [];
const DATA = join(TEMP, `api-data-${PORT}-${Date.now()}`);
const savedIds = new Map();
let shotDone = false;
/** the browser's own words for a graphics card or a sound device that went away: the computer's, not the page's */
const DEVICE = /external Instance reference no longer exists|AudioContext encountered an error from the audio device/;
/** a case that is done before the editor's part */
const END = new Error('done');

async function runCase({ scan, tf }, source, run, box) {
    const res = { scan, source, run, steps: {}, errors: [], posts: [] };
    box.res = res;
    const c0 = Date.now();
    const mark = (what) => { if (env.TRACE) console.error(`${((Date.now() - c0) / 1000).toFixed(1)} ${source} ${what}`); };
    const judge = (step, ok, why = {}) => { res.steps[step] = { ...why, ok: !!ok }; return ok; };
    const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: DSF });
    await ctx.route((u) => u.pathname.startsWith('/api/'), (route) => {
        const m = route.request().method();
        if (LIVE && m !== 'GET' && m !== 'HEAD') return route.abort();
        if (!LIVE && new URL(route.request().url()).pathname === '/api/catalog' && existsSync(join(CACHE, 'catalog.json'))) return route.fulfill({ contentType: 'application/json', body: readFileSync(join(CACHE, 'catalog.json')) });
        return route.continue();
    });
    const page = await ctx.newPage();
    const cdp = await ctx.newCDPSession(page);
    if (env.PROFILE) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.start'); }
    res.stack = async () => {
        if (env.PROFILE) {
            const { profile: pr } = await cdp.send('Profiler.stop');
            const self = new Map(); const dt = pr.timeDeltas; const by = new Map(pr.nodes.map((n) => [n.id, n]));
            pr.samples.forEach((id, i) => { const f = by.get(id).callFrame; const k = `${f.functionName || '?'} ${f.url.split('/').pop()}:${f.lineNumber + 1}:${f.columnNumber}`; self.set(k, (self.get(k) ?? 0) + dt[i] / 1000); });
            const parent = new Map(); for (const n of pr.nodes) for (const c of n.children ?? []) parent.set(c, n.id);
            const tree = new Map(); pr.samples.forEach((id, i) => { const seen = new Set(); for (let n = id; n; n = parent.get(n)) { const f = by.get(n).callFrame; const k = `${f.functionName || '?'} ${f.url.split('/').pop()}:${f.lineNumber + 1}:${f.columnNumber}`; if (!seen.has(k)) { seen.add(k); tree.set(k, (tree.get(k) ?? 0) + dt[i] / 1000); } } });
            res.profileTotals = [...tree].sort((x, y) => y[1] - x[1]).slice(0, 26).map(([k, v]) => `${Math.round(v)} ms ${k}`);
            return [...self].sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k, v]) => `${Math.round(v)} ms ${k}`);
        }
        const got = new Promise((ok) => cdp.once('Debugger.paused', (e) => ok(e.callFrames.slice(0, 14).map((f) => `${f.functionName || '?'} ${f.url.split('/').pop()}:${f.location.lineNumber + 1}:${f.location.columnNumber}`))));
        await cdp.send('Debugger.enable'); await cdp.send('Debugger.pause');
        return Promise.race([got, sleep(3000).then(() => ['the page is idle'])]);
    };
    const padded = source === 'pad' || source === 'crash';
    if (padded) await page.addInitScript(installPad);
    page.on('pageerror', (e) => res.errors.push(`pageerror: ${e.message}`.slice(0, 240)));
    page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::ERR|Content Security Policy|Content-Security-Policy/.test(m.text())) res.errors.push(`console: ${m.text()}`.slice(0, 240)); });
    page.on('response', (r) => { if (r.request().method() === 'POST' && new URL(r.url()).pathname.startsWith('/api/tracks')) res.posts.push(r.status()); });
    const state = () => page.evaluate(STATE);
    const boxOf = (sel) => page.evaluate((s) => { const e = document.querySelector(s); if (!e || !e.getClientRects().length || e.closest('[hidden]')) return null; const b = e.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; }, sel);
    const click = async (x, y, after = 300) => { await page.mouse.move(x, y, { steps: 3 }); await page.mouse.click(x, y); await sleep(after); };
    const clickSel = async (sel, after = 300) => { const b = await boxOf(sel); if (!b) return false; await click(b.x, b.y, after); return true; };
    const yes = async () => { for (let i = 0; i < 2; i++) if (!(await clickSel('.life-ask [data-ask="yes"]', 500))) break; };

    // the pad in acro (its mode switch at M, buttons 0x90), the owner's way: the throttle rests in the centre, dipped to the
    // bottom it starts the motors (play/centre-pilot.ts), and its start/stop button stops them. Held until the page has read it.
    const pad = (throttle, press = false) => page.evaluate(([t, b]) => window.__pad.set([0, 0, t, 0, 0], b), [throttle, press ? 0x94 : 0x90]);
    const armedNow = () => page.evaluate(() => !!window.__gsfpv.session.sim?.armed);
    const padArm = async () => { await pad(0); await sleep(250); await pad(-1); const r = await until(armedNow, (v) => v, 4000, 30); return r.ok; };
    const padStop = async () => {
        const n = await page.evaluate(() => window.__gsfpv.controls.armPresses);
        await pad(-1, true);
        await until(() => page.evaluate(() => window.__gsfpv.controls.armPresses), (v) => v > n, 4000, 30);
        await pad(-1);
        return (await until(armedNow, (v) => !v, 2000, 30)).ok;
    };

    async function open(course) {
        const q = `scene=${scan}&nowarn=1&set.course.level=pro${tf ? `&tf=${tf}` : ''}${RENDER ? '' : '&render=off'}${course ? `&course=${course}` : ''}`;
        await page.goto(`${base}/fly/?${q}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
        const st = await until(state, (s) => s.status === 'ready' || s.status === 'error', 180000, 300);
        if (st.v.status !== 'ready') throw new Error(`the scene did not open: ${st.v.status}`);
        mark('ready');
        const lt = await until(state, (s) => s.serverTracks !== null && s.serverTracks >= 0, 20000);
        mark(`list ${lt.v.serverTracks}`);
        if (padded) {
            await page.waitForSelector('.screen.radio', { timeout: 15000 });
            await page.evaluate(() => window.__pad.set([0, 0, 0.3, 0, 0], 0x90));
            await page.waitForFunction(() => window.__gsfpv?.radio?.wizard?.state?.id === 'check', null, { timeout: 15000 });
            await page.evaluate(() => window.__pad.set([0, 0, 0, 0, 0], 0x90));
            await sleep(300);
            await page.locator('[data-action=wizard-done]').click();
            await page.waitForFunction(() => window.__gsfpv?.controls?.source === 'gamepad' && !document.querySelector('.screen.radio'), null, { timeout: 15000 });
        } else if (await page.waitForSelector('.screen.radio [data-action="radio-keyboard"]', { timeout: 15000 }).then(() => true).catch(() => false)) await clickSel('.screen.radio [data-action="radio-keyboard"]', 700);
        mark('controls chosen');
        await click(W / 2, H / 2, 500);
        mark(`clicked into the scene ${JSON.stringify({ g: (await state()).gates, p: (await state()).problem })}`);
        if (course) await until(state, (s) => s.gates > 0, 60000, 300);
        if (env.TRACE) mark(`in the scene ${JSON.stringify(await page.evaluate(() => { const c = window.__gsfpv.course; const l = c.look?.(); const s = window.__gsfpv.session; return { path: l?.path ? { points: l.path.points, builds: l.path.builds, writes: l.path.colourWrites, turns: l.path.sharpTurns, walls: l.path.walls } : null, spawn: s.spawn, tr: s.transform, pos: [...s.runner.sim.s].slice(0, 3) }; }))}`);
    }
    async function openEditor() {
        await page.keyboard.press('Shift+KeyB');
        const op = await until(state, (s) => s.open && s.n !== null, 120000, 300);
        if (!op.ok) throw new Error('the editor did not open');
        await sleep(500);
        mark('editor');
    }
    async function generate() {
        await page.keyboard.press('Shift+KeyG');
        if (!(await until(() => boxOf('[data-action="gen-build"]'), (b) => !!b, 15000)).ok) throw new Error('no Generate dialog');
        await clickSel('[data-action="gen-build"]', 300);
        const g = await until(state, (s) => s.gates > 0 && !s.dialog, 90000, 300);
        if (!g.ok) throw new Error(`no course was made: ${g.v.problem}`);
        mark('course made');
        await sleep(400);
    }
    /** what a click at a page point would press: null for the scene itself, else the thing over it (a panel, the gate's handles) */
    const coveredBy = (x, y) => page.evaluate(([px, py]) => {
        const e = document.elementFromPoint(px, py);
        if (e?.tagName !== 'CANVAS') return e ? `${e.tagName.toLowerCase()}.${String(e.className).split(' ')[0]}` : 'nothing';
        const h = window.__gsfpvEditHit?.(px, py) ?? null;
        return h ? `handle ${h.join(' ')}` : null;
    }, [x, y]);
    /** Add gate, then a click at a free point of the scene; what happened, for the result when too few gates came of it */
    async function addAt(x, y) {
        const n0 = (await state()).n ?? 0;
        const on = await page.evaluate(() => document.querySelector('.ce-topbar [data-top="add"]')?.getAttribute('aria-pressed') === 'true');
        if (!on) await clickSel('.ce-topbar [data-top="add"]', 250);
        const over = await coveredBy(x, y);
        if (over) return { x, y, over };
        await click(x, y, 200);
        const r = await until(state, (s) => (s.n ?? 0) > n0, 1500);
        return { x, y, put: r.ok, said: r.v.said };
    }
    async function handMade() {
        await clickSel('.ce-topbar [data-top="course"]', 300);
        await clickSel('.ce-menu [data-item="new"]', 500);
        await yes();
        await until(state, (s) => s.n === 0, 8000);
        const tried = [];
        const points = [[0.5, 0.55], [0.32, 0.62], [0.68, 0.62], [0.5, 0.75], [0.4, 0.45], [0.42, 0.68], [0.58, 0.68], [0.5, 0.65]];
        for (const y of [0.8, 0.7, 0.6, 0.5, 0.4]) for (const x of [0.45, 0.55, 0.35, 0.65, 0.25, 0.75]) points.push([x, y]);
        for (const [x, y] of points) {
            if (((await state()).n ?? 0) >= 3) break;
            const did = await addAt(Math.round(W * x), Math.round(H * y));
            tried.push(did);
            if (!did.put) continue;
            // the page stores no way over 60 m between two gates: one laid farther than 55 m is taken back
            const leg = await page.evaluate(`(() => { const v = window.__gsfpvEditView(), g = v.course.gates, k = window.__gsfpv.session.transform.s; if (g.length < 2) return 0; const [a, b] = g.slice(-2).map((q) => q.pos); return k * Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); })()`);
            did.legM = r2(leg);
            if (leg > 55) { did.back = await clickSel('.ce-topbar [data-top="undo"]', 400); }
        }
        if (await page.evaluate(() => document.querySelector('.ce-topbar [data-top="add"]')?.getAttribute('aria-pressed') === 'true')) await clickSel('.ce-topbar [data-top="add"]', 250);
        const n = (await state()).n;
        mark(`by hand ${n} gates: ${JSON.stringify(tried)}`);
        if (!(n >= 2)) throw new Error(`by hand only ${n} gates: ${JSON.stringify(tried)}`);
    }
    /** the course `id` opened by the mouse from the editor's list */
    async function openRow(id) {
        await clickSel('.ce-topbar [data-top="course"]', 300);
        await clickSel('.ce-menu [data-item="courses"]', 600);
        const sel = `.ce-list .ce-row[data-id="${id}"] button.ce-open`;
        await until(() => boxOf(sel), (b) => !!b, 10000);
        await page.evaluate((s) => document.querySelector(s)?.scrollIntoView({ block: 'center' }), sel);
        await sleep(200);
        if (!(await clickSel(sel, 500))) throw new Error('the course is not in the list');
        await yes();
        const o = await until(state, (s) => s.open && s.track === id && (s.n ?? 0) > 0, 30000);
        if (!o.ok) throw new Error('the course did not open from the list');
        await sleep(400);
    }
    /** the START gate selected and framed */
    async function takeStart() {
        for (let i = 0; i < 40; i++) {
            const s = await state();
            if (s.selected === 0) break;
            await clickSel(s.selected > (s.n ?? 0) / 2 ? '.ce-gatebar [data-bar="next"]' : '.ce-gatebar [data-bar="prev"]', 60) || await page.keyboard.press('Tab');
        }
        await page.keyboard.press('KeyF');
        await sleep(650);
    }
    /** a page point of handle `h`, axis `ax` (a ring: any axis named `ax`), found by the editor's own hit test near the gate */
    const handleAt = (h, ax) => page.evaluate(([hh, a]) => {
        const v = window.__gsfpvEditView(); const s = v && v.stand ? v.stand.screen : null;
        if (!s) return null;
        const ax2 = a === null ? null : v.axes[a];
        let best = null;
        for (let r = 24; r < 200; r += 5) for (let k = 0; k < 72; k++) {
            const x = s[0] + r * Math.cos(k * Math.PI / 36), y = s[1] + r * Math.sin(k * Math.PI / 36);
            if (x < 5 || y < 60 || x > innerWidth - 5 || y > innerHeight - 5) continue;
            if (document.elementFromPoint(x, y)?.tagName !== 'CANVAS') continue;
            const m = window.__gsfpvEditHit(x, y);
            if (!m || m[0] !== hh) continue;
            if (hh === 'move' && m[1] !== a) continue;
            const along = ax2 ? ((x - s[0]) * ax2[0] + (y - s[1]) * ax2[1]) / r : 1;
            const score = hh === 'move' ? along * r : -Math.abs(Math.cos(k * Math.PI / 36));
            if (!best || score > best.score) best = { x, y, score, part: m[1] };
        }
        return best ? { ...best, dir: ax2, stand: s } : null;
    }, [h, ax]);
    /** the arrow `ax` dragged until the gate moved `m` metres (or the view's edge); the metres it moved */
    async function dragArrow(ax, m, sign = 1) {
        const p = await handleAt('move', ax);
        if (!p) return 0;
        const from = (await state()).gate.pos;
        await page.mouse.move(p.x, p.y, { steps: 2 });
        await sleep(80);
        await page.mouse.down();
        let x = p.x, y = p.y, moved = 0;
        const px = m > 5 ? 30 : 14;
        for (let i = 0; i < 60 && moved < m; i++) {
            x += sign * p.dir[0] * px; y += sign * p.dir[1] * px;
            if (x < 8 || y < 70 || x > W - 8 || y > H - 8) break;
            await page.mouse.move(x, y);
            await sleep(25);
            moved = len(from, (await state()).gate?.pos) ?? 0;
        }
        await page.mouse.up();
        mark(`drag ${ax} ${sign > 0 ? '+' : '-'} from ${Math.round(p.x)},${Math.round(p.y)} to ${Math.round(x)},${Math.round(y)}: ${r2(moved)} m of ${r2(m)}`);
        await sleep(250);
        await clickSel('[data-warn="keep"], .ce-warn [data-act="keep"]', 100);
        return len(from, (await state()).gate.pos);
    }
    /** the selected gate framed, then the wheel back a little: an arrow in this view reaches farther */
    async function frameWide(notches = 5) {
        await page.keyboard.press('KeyF');
        await sleep(500);
        await page.mouse.move(W / 2, H / 2);
        for (let i = 0; i < notches; i++) { await page.mouse.wheel(0, 100); await sleep(40); }
        await sleep(150);
    }
    /** the START gate dragged toward `to` (flown) along its floor arrows until it is `gap` metres near */
    async function dragTo(to, gap) {
        let back = 5, turns = 0;
        for (let i = 0; i < 14; i++) {
            const s = await state();
            if (len(s.gate.pos, to) <= gap) break;
            const d = [to[0] - s.gate.pos[0], to[1] - s.gate.pos[1], to[2] - s.gate.pos[2]];
            const way = s.gate.way;                          // local -z, the page's own `axes.z`
            const side = [-way[2], 0, way[0]];               // local x of an upright gate
            const flat = Math.hypot(side[0], side[2]) || 1;
            const parts = [['x', (d[0] * side[0] + d[2] * side[2]) / flat], ['z', d[0] * way[0] + d[1] * way[1] + d[2] * way[2]], ['y', d[1]]].sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
            let did = 0;
            for (const [ax, k] of parts) {
                if (Math.abs(k) < 0.3) continue;
                did = await dragArrow(ax, Math.max(0.2, Math.abs(k) - 0.3), Math.sign(k));
                // the arrow left the view long before the way was done: look from farther away next time
                if (did < Math.abs(k) / 2) back = Math.min(20, back + 5);
                if (did > 0.1) break;
            }
            await frameWide(back);
            // the arrow that is left points at the camera, nothing to take: the view orbits the gate (the middle button)
            if (!(did > 0.1)) {
                if (++turns > 4) break;
                await page.mouse.move(W / 2, H / 2);
                await page.mouse.down({ button: 'middle' });
                await page.mouse.move(W / 2 + 200 * turns, H / 2 + 40, { steps: 8 });
                await page.mouse.up({ button: 'middle' });
                mark('view turned');
                await sleep(200);
            }
        }
    }
    /** a drag that did not take hold of its handle (the gate as it was) is made again from a fresh view, at most twice */
    let again = 0;
    const holding = async (grab) => {
        for (let i = 0; ; i++) {
            const g0 = (await state()).gate;
            await grab();
            const g1 = (await state()).gate;
            if (i === 2 || len(g0.pos, g1.pos) > 0.01 || len(g0.way, g1.way) > 0.01) return;
            again++;
            mark(`the drag moved nothing, again ${again}`);
            await takeStart();
        }
    };
    const edits = {
        drag: () => holding(async () => { if (!(await dragArrow('x', 2))) await dragArrow('z', 2); }),
        height: () => holding(() => dragArrow('y', 1)),
        turn: () => holding(async () => {
            const p = await handleAt('turn', null);
            if (!p) return;
            await page.mouse.move(p.x, p.y, { steps: 2 });
            await page.mouse.down();
            for (let i = 1; i <= 12; i++) { await page.mouse.move(p.x + i * 5 * Math.sign(p.x - p.stand[0] || 1), p.y + i * 5); await sleep(20); }
            await page.mouse.up();
            await sleep(250);
        }),
        far: async () => {
            const from = (await state()).gate.pos;
            await frameWide();
            // each floor arrow both ways once, then the one that takes the gate farthest in this view, until it is 25 m away
            const ways = [['x', 1], ['x', -1], ['z', 1], ['z', -1]].map(([ax, sign]) => ({ ax, sign, m: Infinity }));
            for (let i = 0; i < 16 && len(from, (await state()).gate.pos) < 25; i++) {
                const w = ways.reduce((p, q) => (q.m > p.m ? q : p));
                const at = len(from, (await state()).gate.pos);
                await dragArrow(w.ax, 30, w.sign);
                w.m = len(from, (await state()).gate.pos) - at;
                await frameWide();
            }
        },
        near: async () => {
            // from where it was before the far move (the top bar's Undo): from out there the arrows leave the view too soon
            const g = (await state()).gate.pos;
            await clickSel('.ce-topbar [data-top="undo"]', 500);
            if (len(g, (await state()).gate.pos) > 0.01) await frameWide();
            const s = await state();
            if (s.gate2) await dragTo(s.gate2, 1.5);
            const e = await state();
            return { toGate2: r2(len(e.gate.pos, e.gate2)) };
        },
        undo: async () => {
            const was = (await state()).gate.pos;
            await holding(async () => { if (!(await dragArrow('x', 3))) await dragArrow('z', 3); });
            const mid = (await state()).gate.pos;
            await clickSel('.ce-topbar [data-top="undo"]', 500);
            return { undone: len(was, (await state()).gate.pos) < 0.01 && len(was, mid) > 0.3 };
        }
    };
    /** Fly the course (a pad: its arm button) and the drone's pose the moment the flight view is up */
    async function flyAndMeasure(way, before) {
        const g = await state();
        // a drone still armed under the edit view: the button stops its motors, the dipped stick starts them again
        if (source === 'pad') {
            if (g.armed) await padStop();
            await padArm();
        } else await clickSel('.ce-topbar [data-top="fly"]', 0);
        const f = await until(state, (s) => s.mode === 'fly', 6000, 40);
        const nose = (await page.evaluate(NOSE))?.dir ?? null;
        let p = judgePose(f.v.drone, nose, g.gate);
        if (!p.ok && (await page.evaluate(NO_ROOM(g.gate)))) p = inWall(p);
        if (SHOT_NOW()) { await sleep(700); await page.screenshot({ path: env.SHOT }); shotDone = true; }
        judge(way, f.ok && p.ok && before.changed !== false, { flew: f.ok, ...p, moved: before.moved, ...before.more, gate: g.gate?.pos.map(r2), drone: f.v.drone?.map(r2), driftM: before.driftM, page: f.v.record?.flights?.at(-1) ?? null, spawnNow: f.v.spawn?.map(r2) });
        if (source === 'pad') await padStop();
        else await clickSel('.ce-topbar [data-top="fly"]', 0);
        await until(state, (s) => s.mode === 'edit', 6000);
        await sleep(300);
        mark(`flown ${way}`);
        return f.v.record;
    }
    /** the editor opened in a flight with the motors on: how far from its start the drone still goes, and where it rests after 3 s */
    async function hopWatch() {
        await until(state, (s) => s.open, 120000, 30);
        const t0 = Date.now(), seen = [];
        while (Date.now() - t0 < 3000) { const s = await state(); seen.push([Date.now() - t0, r2(len(s.drone, s.spawn))]); await sleep(40); }
        return { restM: seen.at(-1)[1], hopM: Math.max(...seen.map((x) => x[1])), offUntilMs: seen.filter((x) => x[1] > 0.05).at(-1)?.[0] ?? 0, seen: seen.filter((_, i) => i % 4 === 0).map((x) => x.join(':')).join(' ') };
    }
    /** finding 1 of the second review: key R after a crash in sound mode, and key R once sound mode is off */
    async function crashInSound() {
        const now = () => page.evaluate(`(() => { const g = window.__gsfpv, s = g.session, q = s.runner.sim.s; let l = null; try { l = g.sonic ? g.sonic(false)?.lesson ?? null : null; } catch (x) { l = null; }
            return { drone: [q[0], q[1], q[2]], spawn: s.spawn.slice(0, 3), from: s.spawnFrom, crashed: !!s.sim.crashed, armed: !!s.sim.armed, on: !!g.course.on, sound: l, replaced: g.course.starts ? g.course.starts().count.replaced : null, set: window.__spawnSet ?? [] }; })()`);
        const START = (await now()).spawn;
        const stick = (a, level = false) => page.evaluate(([x, b]) => window.__pad.set(x, b), [a, level ? 0x50 : 0x90]);
        // straight up in acro; under a roof there, sideways in the controller's level mode (`offs` in the step)
        const OFFS = [[0, 0, 0.6], [0, 1, 0], [1, 0, 0], [-1, 0, 0], [0, -1, 0]], offs = [];
        let away = false;
        for (const [i, way] of OFFS.entries()) {
            if (i) { await stick([0, 0, 0, 0, 0], true); await sleep(200); await page.keyboard.press('KeyR'); await sleep(700); }
            else if (!(await padArm())) throw new Error('the motors did not start');
            await stick([...way, 0, 0], i > 0);
            const off = await until(now, (s) => len(s.drone, START) > (i ? 7 : 12) || s.crashed, i ? 6000 : 8000, 40);
            await stick([0, 0, -0.35, 0, 0]);
            away = off.ok && !off.v.crashed;
            offs.push([r2(len(off.v.drone, START)), away ? 'away' : off.v.crashed ? 'crash' : 'held']);
            if (away) break;
        }
        if (!away) throw new Error(`the drone did not fly off START: ${JSON.stringify(offs)}`);
        await page.keyboard.press('Backslash');
        const son = await until(now, (s) => s.sound !== null, 30000, 100);
        if (!son.ok) throw new Error('Fly by Sound did not start');
        await sleep(1000);
        const before = await now();
        // sound mode's pilot help sinks slowly and lands softly: a dive that met nothing on its way is no crash, nor one
        // past the edge of the scan. Then key R and down another way, at most three times more (`dives` in the step)
        const DIVES = [[1, 1], [-1, 1], [-1, -1], [1, -1]], ends = [];
        let hit = false;
        for (const [x, y] of DIVES) {
            if (ends.length) { await stick([0, 0, 0, 0, 0]); await page.keyboard.press('KeyR'); await sleep(700); }
            await stick([x, y, -1, 0, 0]);
            const e = await until(now, (s) => s.crashed || !s.armed, 12000, 30);
            hit = e.v.crashed;
            ends.push([...e.v.drone.map(r2), hit ? 'crash' : e.v.armed ? 'flying' : 'landed']);
            if (hit) break;
        }
        if (!hit) throw new Error(`no crash in ${ends.length} dives: ${JSON.stringify(ends)}`);
        await stick([0, 0, -1, 0, 0]);
        // every start the page sets from here on; the first one after key R is the place sound mode chose
        await page.evaluate(() => { const s = window.__gsfpv.session; let v = s.spawn; window.__spawnSet = []; Object.defineProperty(s, 'spawn', { configurable: true, enumerable: true, get: () => v, set: (x) => { v = x; window.__spawnSet.push([...x].slice(0, 3)); } }); });
        await page.keyboard.press('KeyR');
        await sleep(900);
        const e = await now(), own = e.set[0] ?? null;
        judge('crash', own !== null && len(own, START) > 5 && len(e.spawn, own) < 0.05 && len(e.drone, own) < 3 && len(e.drone, START) > 3 && e.replaced === before.replaced && e.on,
            { sound: before.sound, offs: offs.length, dives: ends.length, ownOffStartM: r2(len(own, START)), droneOffOwnM: r2(len(e.drone, own)), droneOffStartM: r2(len(e.drone, START)), spawnOffStartM: r2(len(e.spawn, START)), from: e.from, sets: e.set.length, replaced: [before.replaced, e.replaced], armed: e.armed });
        await page.keyboard.press('Backslash');
        const quiet = await until(now, (s) => s.sound === null, 10000, 100);
        await page.keyboard.press('KeyR');
        await sleep(300);
        const h = await now();
        judge('soundoff', quiet.ok && h.on && len(h.spawn, START) < 0.05 && len(h.drone, START) < 1.5, { off: quiet.ok, from: h.from, spawnOffStartM: r2(len(h.spawn, START)), droneOffStartM: r2(len(h.drone, START)) });
    }
    const SHOT_NOW = () => RENDER && env.SHOT && !shotDone;

    try {
        let link = null;
        if (source === 'loaded' || source === 'link') link = env.SAVED || savedIds.get(scan) || null;
        if ((source === 'loaded' || source === 'link') && !link) throw new Error('no saved course of this scene');
        await open(source === 'link' ? link : null);
        if (source !== 'link') await generate();
        let drift = null;
        if (source === 'pad') {
            // armed, the stick let go to its rest (half the power in acro): the editor opened in that flight
            const armed = await padArm();
            mark(`armed ${armed}`);
            await pad(0);
            await sleep(600);
        }
        if (source === 'menu') {
            // the pause menu shows the drone card, an app of its own (drones3d/studio.ts): the editor opened over it, five times
            let cards = 0;
            for (let i = 0; i < 5; i++) {
                await page.keyboard.press('KeyP');
                if ((await until(() => page.evaluate(() => !!document.querySelector('[data-testid=your-drone] canvas')), (v) => v, 8000)).ok) cards++;
                await sleep(500 + 37 * i);
                await openEditor();
                await takeStart();
                await page.keyboard.press('Escape');
                await until(state, (s) => !s.open, 5000);
                await sleep(300);
            }
            judge('cards', cards === 5, { cards });
        }
        if (source === 'crash') { await crashInSound(); throw END; }
        const rest = source === 'pad' ? hopWatch() : null;
        await openEditor();
        if (rest) judge('stopped', (await rest).restM <= 0.05, await rest);
        if (source === 'pad') mark(`in the editor ${JSON.stringify(await state().then((s) => ({ armed: s.armed, block: s.block, mode: s.mode, drone: s.drone })))}`);
        if (source === 'hand') await handMade();
        if (source === 'loaded') await openRow(link);
        let last = null;
        for (const way of source === 'pad' || source === 'menu' ? WAYS.slice(0, 1) : WAYS) {
            await takeStart();
            const b = await state();
            mark(`start selected for ${way}`);
            again = 0;
            const more = (await edits[way]()) ?? {};
            mark(`edited ${way}`);
            const a = await state();
            if (source === 'pad') { const d0 = a.drone; await sleep(EDIT_MS); drift = len(d0, (await state()).drone); }
            const turned = b.gate && a.gate ? r2((Math.acos(Math.max(-1, Math.min(1, b.gate.way.reduce((s, v, i) => s + v * a.gate.way[i], 0)))) * 180) / Math.PI) : null;
            const moved = r2(len(b.gate?.pos, a.gate?.pos));
            const changed = way === 'undo' ? more.undone : way === 'turn' ? turned > 2 : way === 'far' ? moved >= 25 : way === 'near' ? moved > 0.2 && more.toGate2 <= 4 : moved > 0.2;
            last = await flyAndMeasure(way, { changed, moved, more: { ...more, turnedDeg: turned, again }, driftM: r2(drift) });
        }
        if (last) res.record = JSON.stringify(last).slice(0, 700);
        if (source === 'hand' && !LIVE) {
            // saved to the local API, the page loaded again on it, flown
            const title = `m92 ${scan} ${run}`;
            const typeIn = async (sel, text) => {
                if (!(await page.evaluate(() => document.querySelector('.course-editor')?.classList.contains('ce-open') ?? false))) await clickSel('.course-editor .ce-drawer', 400);
                await page.evaluate((s) => document.querySelector(s)?.scrollIntoView({ block: 'center' }), sel);
                await sleep(150);
                await clickSel(sel, 100);
                await page.keyboard.press('Control+A');
                await page.keyboard.type(title.slice(0, 24));
            };
            await typeIn('.course-editor .ce-course-title', title);
            await typeIn('.course-editor .ce-name', 'Probe Pilot');
            const g = await state();
            await clickSel('.ce-topbar [data-top="save"]', 600);
            await until(async () => (res.posts.length ? 'post' : (await boxOf('[data-testid="save-as-is"]')) ? 'ask' : null), (v) => !!v, 10000);
            if (!res.posts.length) await clickSel('[data-testid="save-as-is"]', 300);
            await until(() => res.posts, (p) => p.includes(201), 15000);
            const said = (await state()).said;
            const id = (await until(state, (s) => !!s.saved || /^[0-9a-f]+-[0-9a-f]{8}$/.test(s.track ?? ''), 5000)).v.track;
            if (id) savedIds.set(scan, id);
            await open(id);
            const s = await state();
            const nose = (await page.evaluate(NOSE))?.dir ?? null;
            const p = judgePose(s.drone, nose, g.gate);
            judge('saved', res.posts.includes(201) && s.track === id && p.ok, { id, posts: res.posts.slice(0, 4), said, track: s.track, ...p });
        }
    } catch (e) {
        if (e !== END) judge('run', false, { error: String(e?.message ?? e).slice(0, 300), state: await state().then((s) => ({ status: s.status, open: s.open, mode: s.mode, n: s.n, said: s.said, track: s.track, source: s.source })).catch(() => null) });
    }
    judge('errors', res.errors.length === 0, { first: res.errors[0] ?? null, n: res.errors.length });
    delete res.stack;
    await Promise.race([ctx.close(), sleep(5000)]);
    return res;
}
/** one case, ended after CASE_MS (default 240 s: `hand` takes 107 s alone on the big scan): its browser context closes with the browser */
async function limited(s, source, run) {
    let timer;
    const box = {};
    const end = new Promise((r) => { timer = setTimeout(async () => { const stack = await Promise.race([box.res?.stack?.() ?? null, sleep(env.PROFILE ? 60000 : 5000)]).catch((e) => String(e)); r({ scan: s.scan, source, run, steps: { ...(box.res?.steps ?? {}), run: { ok: false, error: 'the case took longer than CASE_MS', stack } }, errors: box.res?.errors ?? [], totals: box.res?.profileTotals }); }, CASE_MS); });
    try { return await Promise.race([runCase(s, source, run, box), end]); } finally { clearTimeout(timer); }
}
/**
 * A case that ended before its end (step 'run': no course, no crash to make, the browser's page or graphics card gone, the
 * time) with every judged step right is run once more; the first try stays in the result (`first`) and in the verdict line
 * (`repeated`). A judged step that failed and an error of the page itself are never tried again.
 */
async function steady(s, source, run) {
    const a = await limited(s, source, run);
    const wrong = Object.entries(a.steps).filter(([k, v]) => !v.ok && k !== 'run' && k !== 'errors');
    if (LIVE || !a.steps.run || wrong.length || a.errors.some((e) => !DEVICE.test(e))) return a;
    const first = { why: a.steps.run.error, errors: a.errors };
    console.log(`${run} ${s.scan} ${source} is run once more: ${JSON.stringify(first).slice(0, 400)}`);
    return { ...(await limited(s, source, run)), first };
}

const out = { what: 'the drone starts at the START gate as edited (m92-start-accept.mjs)', address: base, live: LIVE, size: [W, H], dsf: DSF, date: new Date().toISOString(), cases: [] };
const t0 = Date.now();
try {
    if (!LIVE) {
        mkdirSync(DATA, { recursive: true });
        for (const f of existsSync(CACHE) ? readdirSync(CACHE) : []) {
            const m = /^([0-9a-f]+)-([0-9a-f]{8})\.v1\.json$/.exec(f);
            if (!m) continue;
            const id = `${m[1]}-${m[2]}`;
            mkdirSync(join(DATA, 'tracks', m[1], id), { recursive: true });
            copyFileSync(join(CACHE, f), join(DATA, 'tracks', m[1], id, 'v1.json'));
            if (!savedIds.has(m[1])) savedIds.set(m[1], id);
        }
        kids.push(spawn(process.execPath, [join(REPO, 'tools', 'bench', 'scripts', 'serve-csp.mjs'), resolve(where), String(PORT)], { env: { ...env, API_PROXY: API }, stdio: 'ignore' }));
        kids.push(spawn('python', [join(REPO, 'apps', 'api', 'server.py')], { env: { ...env, DATA_DIR: DATA, PORT: String(API_PORT), TG_BOT_TOKEN: '', TG_CHAT_ID: '', MIN_FREE_GB: '0' }, stdio: 'ignore' }));
        const up = (u) => fetch(u).then((r) => r.ok).catch(() => false);
        if (!(await until(async () => (await up(`${API}/api/health`)) && (await up(`${base}/fly/`)), (v) => v, 30000)).ok) throw new Error('the local site or its API did not answer');
    } else for (const s of SCENES) {
        const j = await fetch(`${new URL(base).origin}/api/tracks?scene=${s.scan}`).then((r) => r.json()).catch(() => null);
        if (j?.tracks?.[0]) savedIds.set(s.scan, j.tracks[0].id);
    }
    browser = await chromium.launch({ ...pick.launch, headless: true });
    const jobs = Array.from({ length: RUNS }, (_, i) => i + 1).flatMap((run) => SCENES.flatMap((s) => SOURCES.map((source) => ({ s, source, run }))));
    // the cases that need a course `hand` saves on a scan without one go after it
    const later = (j) => (j.source === 'loaded' || j.source === 'link') && !env.SAVED && !savedIds.has(j.s.scan);
    for (const queue of [jobs.filter((j) => !later(j)), jobs.filter(later)]) {
        await Promise.all(Array.from({ length: Number(env.PAGES || 2) }, async () => { for (let j = queue.shift(); j; j = queue.shift()) out.cases.push(await steady(j.s, j.source, j.run)); }));
    }
} catch (e) { out.error = String(e?.message ?? e); }
finally {
    await Promise.race([browser?.close().catch(() => undefined), sleep(8000)]);
    for (const k of kids) k.kill();
}
const failed = out.cases.flatMap((c) => Object.entries(c.steps).filter(([, v]) => !v.ok).map(([k]) => `${c.run}:${c.scan}:${c.source}:${k}`));
out.seconds = Math.round((Date.now() - t0) / 1000);
out.failed = failed;
out.repeated = out.cases.filter((c) => c.first).map((c) => `${c.run}:${c.scan}:${c.source}: ${c.first.why}`.slice(0, 200));
out.pass = !out.error && out.cases.length > 0 && failed.length === 0;
mkdirSync(dirname(resolve(outPath)), { recursive: true });
writeFileSync(outPath, JSON.stringify(out, null, 1));
for (const c of out.cases) for (const [k, v] of Object.entries(c.steps)) console.log(`${c.run} ${c.scan} ${c.source.padEnd(6)} ${k.padEnd(6)} ${v.ok ? 'PASS' : 'FAIL'} ${JSON.stringify({ ...v, ok: undefined }).slice(0, 330)}`);
console.log(JSON.stringify({ pass: out.pass, cases: out.cases.length, failed, repeated: out.repeated, seconds: out.seconds, error: out.error }));
process.exit(out.pass ? 0 : 1);
