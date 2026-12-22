// Integration car 13 (train 5): the pilot's path of the items N-20261023-0001, R-20261121-0002 (part B) by the MOUSE,
// headless Chrome through tools/bench/src/chrome.mjs, 1536 x 730 at device scale 1.25, fresh profiles, the keyboard's game
// keys (Space climbs, W forward, Shift down, letting go holds the place). Path (c), the Drones page, is p-drone-accept.mjs.
// Steps, each PASS or FAIL in one JSON:
//   a.lock        scan 2f1ddf5f (Lublin) DRAWN (render on): Controls, the keyboard, a click in the scene takes the pointer
//   a.ground      the craft stands still at the start for 1 s (it rests on the scan's ground, not in the air): its height
//                 changes < 0.05 m, its speed < 0.2 m/s, not crashed; the start is the scan's (spawnFrom 'scan'); with
//                 SHOT_A the first view is written (judged by a person looking at it once: inside the scan, on the ground)
//   a.takeoff     Space for 1.5 s: the craft climbs at least 2 m and is not crashed (room to take off)
//   b.startHere   (render off from here) a flight of 20 m, Esc, the wheel to the row, a click on "Start here", Continue:
//                 the pose is kept for this scan and the start is that pose
//   b.crashBack   the pointer again, W (then Shift and W) until the craft crashes into the scan (at most 45 s); the crash
//                 toast names "Back to start" on key R; key R: the craft is at his place, turned as he was
//   b.reload      the page again: the start and the craft are his place
//   b.useScanStart Esc, a click on "Use the scan's own start": nothing kept, the start and the craft are the scan's start
//   rows.<W>x<H>  1366x768 and 844x390: the pause menu's rows, each scrolled into view, are what the pointer meets at
//                 their middle (nothing lies over a row: not the top bar, not another row), no two rows overlap, none is
//                 cut by the window's sides
//   course.keep   (only with COURSE=<scene>:<course id>, e.g. d752c7bd:d752c7bd-ca576231; the scan's walls must be
//                 published) the linked course comes on, the craft before gate 1; Esc, "Start here": the start stays
//                 before gate 1 (spawnFrom 'course') and the line says key R starts before gate 1 while a course is on;
//                 the Course switch off: the start is his kept place; on again: before gate 1; Esc, "Use the scan's own
//                 start": nothing kept
// Read only on any site: a local setting is not a save on the server; every non-GET request to /api/ and the usage
// counter /api/e are aborted in the browser and listed. Before car 13 (no "Start here") b.startHere FAILs: the negative
// control. Usage: node tools/bench/scripts/int4-c13-path.mjs <address with /en> <out.json>
// env: SHOT_A=<png> SHOT_ROWS=<dir> COURSE=<scene:course> COURSE_MS (default 240000). Exit 1 when a step fails.
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { pickBrowser } from '../src/chrome.mjs';

const ROOT = fileURLToPath(new URL('../../../', import.meta.url)).replace(/\\/g, '/').replace(/\/$/, '');
const require = createRequire(ROOT + '/tools/bench/package.json');
const { chromium } = require('playwright');
const [base0, outPath] = process.argv.slice(2);
if (!base0 || !outPath) { console.error('usage: int4-c13-path.mjs <address /en> <out.json>'); process.exit(2); }
const base = base0.replace(/\/$/, '');
const env = process.env;
const SCAN = '2f1ddf5f';
const W = 1536, H = 730, DSF = 1.25;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const NAMES = ['a.lock', 'a.ground', 'a.takeoff', 'b.startHere', 'b.crashBack', 'b.reload', 'b.useScanStart', 'rows.1366x768', 'rows.844x390', ...(env.COURSE ? ['course.keep'] : [])];
const res = { probe: 'int4-c13-path', address: base, scan: SCAN, view: `${W}x${H}@${DSF}`, at: new Date().toISOString(), steps: {}, errors: [], sent: [] };
const fails = [];
const judge = (step, ok, facts = {}) => { res.steps[step] = { ok: !!ok, ...facts }; if (!ok) fails.push(step); return !!ok; };
const r2 = (n) => (typeof n === 'number' ? Math.round(n * 100) / 100 : n);
const across = (a, b) => (a && b ? Math.hypot(a[0] - b[0], a[2] - b[2]) : Infinity);
const turn = (a, b) => { const d = (((a - b) % 360) + 540) % 360 - 180; return Math.abs(d); };

const pick = pickBrowser({ expected: chromium.executablePath() });
const browser = await chromium.launch({ ...pick.launch, headless: true });

/** a fresh profile at w x h with the read-only guard; the page and its helpers */
async function open(w, h, url) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: DSF, isMobile: false });
    await ctx.route((u) => u.pathname.startsWith('/api/'), (r) => {
        const q = r.request();
        if (q.method() !== 'GET' || /\/api\/e$/.test(new URL(q.url()).pathname)) { res.sent.push(`${q.method()} ${q.url().slice(0, 100)} (aborted)`); return r.abort(); }
        return r.continue();
    });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => res.errors.push(String(e.message).slice(0, 200)));
    const P = { ctx, page, w, h };
    P.snap = (scan = SCAN) => page.evaluate((sc) => {
        const g = window.__gsfpv || {};
        const s = g.session;
        if (!s) return { status: g.status ?? null };
        let here = null; try { here = s.here ? s.here() : null; } catch { here = null; }
        const st = s.shownSim?.s ?? s.runner?.sim?.s;
        let kept; try { kept = g.prefs?.get?.('scene.start', { scene: sc }) ?? null; } catch { kept = 'no setting'; }
        const row = document.querySelector('[data-action="pause.startHere"]');
        let hud = null; try { hud = s.hud ? s.hud() : null; } catch { hud = null; }
        const c = g.course || {};
        return { status: g.status ?? null, spawn: s.spawn ? [...s.spawn] : null, spawnFrom: s.spawnFrom ?? null,
            here: here ? [...here] : st ? [st[0], st[1], st[2], null] : null, v: st ? Math.hypot(st[3] ?? 0, st[4] ?? 0, st[5] ?? 0) : null,
            crashed: !!hud?.crashed, kept, row: row ? row.textContent.trim() : null, lock: !!document.pointerLockElement,
            courseOn: !!c.on, gates: c.gates ?? null };
    }, scan);
    P.boxOf = (sel) => page.evaluate((s) => {
        const e = [...document.querySelectorAll(s)].find((x) => x.getClientRects().length && getComputedStyle(x).visibility !== 'hidden');
        if (!e) return null;
        const b = e.getBoundingClientRect();
        return { x: b.left + b.width / 2, y: b.top + b.height / 2 };
    }, sel);
    P.clickAt = async (x, y, after = 600) => { await page.mouse.move(x, y, { steps: 4 }); await page.mouse.click(x, y); await sleep(after); };
    P.press = async (sel, after = 700) => { const b = await P.boxOf(sel); if (b) await P.clickAt(b.x, b.y, after); return !!b; };
    P.lines = () => page.evaluate(() => [...document.querySelectorAll('.msg-text')].map((e) => e.textContent.trim()));
    P.capture = async () => {
        const KB = '.screen.radio [data-action="radio-keyboard"]';
        if (await page.waitForSelector(KB, { timeout: 6000, state: 'visible' }).then(() => true, () => false)) await P.press(KB, 1200);
        for (let i = 0; i < 6; i++) {
            if ((await P.snap()).lock) return true;
            await P.clickAt(w / 2, h / 2 + 40, 500);
            if ((await P.snap()).lock) return true;
            await sleep(800);
        }
        return false;
    };
    /** the row below the window's edge: the wheel over the menu as a person scrolls it (at most 8 turns) */
    P.rowInView = async (sel) => {
        let n = 0;
        for (; n < 8; n++) {
            const b = await page.evaluate((q) => { const e = document.querySelector(q); const r = e?.getBoundingClientRect(); return r ? { top: r.top, bottom: r.bottom } : null; }, sel);
            if (!b || (b.top >= 0 && b.bottom <= h)) break;
            await page.mouse.move(w / 2, h / 2);
            await page.mouse.wheel(0, b.bottom > h ? 240 : -240);
            await sleep(300);
        }
        return n;
    };
    P.go = async (u) => {
        await page.goto(u, { waitUntil: 'load', timeout: 120000 });
        await page.waitForFunction(() => window.__gsfpv?.status === 'ready' && !!window.__gsfpv.session?.runner, null, { timeout: 240000 });
        await page.waitForFunction(() => { const x = window.__gsfpv.walls; return !x || x.state !== 'checking'; }, null, { timeout: 60000 }).catch(() => 0);
        if (await page.waitForSelector('[data-action=consent-decline]', { timeout: 4000, state: 'visible' }).then(() => true, () => false)) await P.press('[data-action=consent-decline]', 500);
    };
    /** Space (`up` ms) then W until `m` metres from where it began, or a crash, or 20 s */
    P.fly = async (m, up = 900) => {
        const a = await P.snap();
        await page.keyboard.down('Space'); await sleep(up); await page.keyboard.up('Space');
        await page.keyboard.down('KeyW');
        const t0 = Date.now();
        let s = await P.snap();
        while (Date.now() - t0 < 20000 && !s.crashed && across(s.here, a.here) < m) { await sleep(80); s = await P.snap(); }
        await page.keyboard.up('KeyW');
        await sleep(1500);
        s = await P.snap();
        return { from: a.here?.map(r2), to: s.here?.map(r2), metres: r2(across(s.here, a.here)), crashed: s.crashed };
    };
    if (url) await P.go(url);
    return P;
}
/** Esc, the row by the wheel, a click on it; the label before the click */
async function rowClick(P, sel) {
    await P.page.keyboard.press('Escape');
    await sleep(900);
    if (!(await P.boxOf('#ui > .panel'))) await P.press('[data-action="pause"]', 900);
    const label = (await P.snap()).row;
    if (!(await P.boxOf(sel)) && (await P.boxOf('[data-action="menu-more"]'))) await P.press('[data-action="menu-more"]', 500);
    await P.rowInView(sel);
    const clicked = await P.press(sel, 900);
    return { label, clicked };
}
const startRowClick = (P) => rowClick(P, '[data-action="pause.startHere"]');
const TOGGLE = '[data-action="pause.course.toggle"], [data-action="course.toggle"]';
/** Esc, the menu's "Course off/on" row, Continue when the menu stays */
async function toggleCourse(P) {
    const c = await rowClick(P, TOGGLE);
    await sleep(1500);
    if (await P.boxOf('[data-action="pause.continue"]')) await P.press('[data-action="pause.continue"]', 800);
    return c.clicked;
}

const scanUrl = (q) => `${base}/fly/?scene=${SCAN}&nowarn=1${q}`;
try {
    // (a) the scan drawn: on the ground, room to take off
    {
        // NO_CARD=1 (.github/workflows/pages.yml): drawn by the processor a second holds one or two frames, and 1.5 s of Space is no take-off
        const P = await open(W, H, scanUrl(env.NO_CARD === '1' ? '&render=off' : ''));
        judge('a.lock', await P.capture());
        await sleep(1500);
        const s0 = await P.snap();
        await sleep(1000);
        const s1 = await P.snap();
        // the first view once the scan has streamed in (12 s more: the first seconds draw the coarse level only)
        if (env.SHOT_A) { mkdirSync(dirname(env.SHOT_A), { recursive: true }); await sleep(12000); await P.page.screenshot({ path: env.SHOT_A }); }
        const dy = s0.here && s1.here ? Math.abs(s1.here[1] - s0.here[1]) : Infinity;
        // the craft's height over the scan's walls below it, and the free height above it (rays of the session's walls)
        const room = await P.page.evaluate(() => { const s = window.__gsfpv.session, p = s.here(), c = s.collision; if (!c) return null; const d = c.queryRay(p[0], p[1], p[2], 0, -1, 0, 80), u = c.queryRay(p[0], p[1], p[2], 0, 1, 0, 80); return { over: d ? p[1] - d.y : null, free: u ? u.y - p[1] : 80 }; });
        judge('a.ground', dy < 0.05 && (s1.v ?? 1) < 0.2 && !s1.crashed && s1.spawnFrom === 'scan' && across(s1.here, s1.spawn) < 0.5 && !!room && room.over !== null && room.over < 2.5 && room.free >= 3,
            { start: s1.spawn?.map(r2), craft: s1.here?.map(r2), dy: r2(dy), v: r2(s1.v), spawnFrom: s1.spawnFrom, overGroundM: r2(room?.over), freeAboveM: r2(room?.free), shot: env.SHOT_A ?? null });
        await P.page.keyboard.down('Space'); await sleep(1500); await P.page.keyboard.up('Space');
        await sleep(600);
        const s2 = await P.snap();
        const climb = s2.here && s1.here ? s2.here[1] - s1.here[1] : -1;
        if (env.SHOT_A) await P.page.screenshot({ path: env.SHOT_A.replace(/\.png$/, '-air.png') });
        judge('a.takeoff', climb >= 2 && !s2.crashed, { climb: r2(climb), craft: s2.here?.map(r2) });
        await P.ctx.close();
    }

    // (b) Start here, a crash, key R, reload, the scan's own start (render off)
    {
        const P = await open(W, H, scanUrl('&render=off'));
        await P.capture();
        const scanStart = (await P.snap()).spawn;
        const f = await P.fly(20);
        const pose = (await P.snap()).here;
        const c = await startRowClick(P);
        let s = await P.snap();
        await P.press('[data-action="pause.continue"]', 800);
        const said = await P.lines();
        const kept = !!s.kept && typeof s.kept === 'object' && Array.isArray(s.kept.p);
        judge('b.startHere', c.clicked && c.label === 'Start here' && kept && across(s.spawn, pose) < 0.3 && turn(s.spawn[3], pose[3]) < 1,
            { flight: f, ...c, kept: s.kept, start: s.spawn?.map(r2), pose: pose?.map(r2), said });
        const mine = kept ? pose : null;

        // a crash into the scan, then key R from the crash toast: the craft turned (keys E/Q) to the nearest wall the
        // scan's walls show (rays across the circle, level and 20 degrees down), then W (and Shift when it lies below)
        if (!(await P.snap()).lock) await P.capture();
        // down (Shift) to about 3 m over the ground: above the roofs no wall stands in reach, and a touch of the ground
        // at the game keys' descent is a landing, not a crash (sim-core vCrashGround)
        const overGround = () => P.page.evaluate(() => { const s = window.__gsfpv.session, p = s.here(); const h = s.collision?.queryRay(p[0], p[1], p[2], 0, -1, 0, 80); return h ? p[1] - h.y : null; });
        res.overGround0 = await overGround();
        await P.page.keyboard.down('ShiftLeft');
        const td = Date.now();
        while (Date.now() - td < 10000) { const g = await overGround(); if (g === null || g < 3) break; await sleep(60); }
        await P.page.keyboard.up('ShiftLeft');
        await sleep(1200);
        res.overGround1 = await overGround();
        const aim = await P.page.evaluate(() => {
            const s = window.__gsfpv.session, col = s.collision, p = s.here();
            if (!col) return null;
            let best = null;
            for (const el of [0, 0.08]) for (let i = 0; i < 36; i++) {
                const a = (i * 10 * Math.PI) / 180, c = Math.cos(el);
                const dx = Math.sin(a) * c, dy = Math.sin(el), dz = -Math.cos(a) * c;
                const hit = col.queryRay(p[0], p[1], p[2], dx, dy, dz, 70);
                if (!hit) continue;
                const m = Math.hypot(hit.x - p[0], hit.y - p[1], hit.z - p[2]);
                if (m >= 8 && (!best || m < best.m)) best = { heading: i * 10, down: el < 0, m };
            }
            return best;
        });
        res.aim = aim;
        const tw = Date.now();
        let sign = 1;
        let lastErr = null;
        while (aim && Date.now() - tw < 12000) {
            const hd = (await P.snap()).here[3];
            const err = (((aim.heading - hd) % 360) + 540) % 360 - 180;
            if (Math.abs(err) < 4) break;
            if (lastErr !== null && Math.abs(err) > Math.abs(lastErr) + 1) sign = -sign;
            lastErr = err;
            const k = err * sign > 0 ? 'KeyE' : 'KeyQ';
            await P.page.keyboard.down(k); await sleep(Math.min(400, Math.max(60, Math.abs(err) * 6))); await P.page.keyboard.up(k);
            await sleep(250);
        }
        res.aimHeading = (await P.snap()).here?.[3];
        await P.page.keyboard.down('KeyW');
        const t0 = Date.now();
        let shift = false;
        if (aim?.down) { await P.page.keyboard.down('ShiftLeft'); shift = true; }
        s = await P.snap();
        while (Date.now() - t0 < 25000 && !s.crashed) { await sleep(40); s = await P.snap(); }
        await P.page.keyboard.up('KeyW');
        if (shift) await P.page.keyboard.up('ShiftLeft');
        const crashedAt = s.here?.map(r2);
        const crashed = s.crashed;
        await sleep(700);
        const toast = await P.page.evaluate(() => { const e = document.querySelector('.crash-toast, [data-testid=crash-toast], .crash-overlay'); return e ? e.textContent.replace(/\s+/g, ' ').trim().slice(0, 200) : null; });
        await P.page.keyboard.press('KeyR');
        await sleep(1200);
        s = await P.snap();
        judge('b.crashBack', crashed && !!mine && across(s.here, mine) < 0.5 && turn(s.here[3], mine[3]) < 3 && /Back to start/.test(toast ?? ''),
            { crashed, crashedAt, crashMs: Date.now() - t0, shift, toast, craft: s.here?.map(r2), mine: mine?.map(r2) });

        await P.page.reload({ waitUntil: 'load', timeout: 120000 });
        await P.page.waitForFunction(() => window.__gsfpv?.status === 'ready' && !!window.__gsfpv.session?.runner, null, { timeout: 240000 });
        await sleep(2000);
        s = await P.snap();
        judge('b.reload', !!mine && across(s.spawn, mine) < 0.3 && across(s.here, mine) < 0.5 && turn(s.here[3], mine[3]) < 3,
            { start: s.spawn?.map(r2), craft: s.here?.map(r2), mine: mine?.map(r2), spawnFrom: s.spawnFrom });

        await P.capture();
        const c2 = await startRowClick(P);
        s = await P.snap();
        judge('b.useScanStart', c2.clicked && c2.label === "Use the scan's own start" && s.kept === null && across(s.spawn, scanStart) < 0.3 && across(s.here, scanStart) < 0.5,
            { ...c2, kept: s.kept, start: s.spawn?.map(r2), craft: s.here?.map(r2), scanStart: scanStart?.map(r2) });
        await P.ctx.close();
    }

    // the pause menu's rows at two windows
    for (const [w, h] of [[1366, 768], [844, 390]]) {
        const P = await open(w, h, scanUrl('&render=off'));
        const locked = await P.capture();
        await P.page.keyboard.press('Escape');
        await sleep(1000);
        // a window where the click does not take the pointer (Esc opens nothing then): the top bar's Pause button
        if (!(await P.boxOf('#ui > .panel'))) await P.press('[data-action="pause"]', 1000);
        const out = await P.page.evaluate(async () => {
            const panel = document.querySelector('#ui > .panel');
            if (!panel) return { panel: false };
            const rows = [...panel.querySelectorAll('[data-action]')].filter((e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden');
            const bad = [];
            const rects = [];
            for (const e of rows) {
                e.scrollIntoView({ block: 'nearest' });
                await new Promise((r) => setTimeout(r, 30));
                const b = e.getBoundingClientRect();
                const name = e.getAttribute('data-action');
                if (b.width < 2 || b.height < 2) continue;
                rects.push([name, b.left, b.top, b.right, b.bottom, e]);
                if (b.left < -0.5 || b.right > innerWidth + 0.5) bad.push(`${name} cut by the window's side (${Math.round(b.left)}..${Math.round(b.right)})`);
                const x = Math.min(Math.max(b.left + b.width / 2, 1), innerWidth - 1), y = Math.min(Math.max(b.top + b.height / 2, 1), innerHeight - 1);
                const t = document.elementFromPoint(x, y);
                if (!t || !(e === t || e.contains(t))) bad.push(`${name} under ${t ? `${t.tagName}.${String(t.className).slice(0, 40)}${t.closest('[data-action]') ? '[' + t.closest('[data-action]').getAttribute('data-action') + ']' : ''}` : 'nothing'}`);
            }
            // no two rows overlap in the panel's own frame (scroll-independent: the offsets inside the panel)
            const pr = panel.getBoundingClientRect();
            const inPanel = rows.map((e) => { const b = e.getBoundingClientRect(); return [e.getAttribute('data-action'), b.left - pr.left, b.top - pr.top + panel.scrollTop, b.right - pr.left, b.bottom - pr.top + panel.scrollTop, e]; });
            for (let i = 0; i < inPanel.length; i++) for (let j = i + 1; j < inPanel.length; j++) {
                const a = inPanel[i], c = inPanel[j];
                if (a[5].contains(c[5]) || c[5].contains(a[5])) continue;
                const ox = Math.min(a[3], c[3]) - Math.max(a[1], c[1]), oy = Math.min(a[4], c[4]) - Math.max(a[2], c[2]);
                if (ox > 1 && oy > 1) bad.push(`${a[0]} over ${c[0]} (${Math.round(ox)}x${Math.round(oy)} px)`);
            }
            return { panel: true, rows: rows.length, bad };
        });
        if (env.SHOT_ROWS) { mkdirSync(env.SHOT_ROWS, { recursive: true }); await P.page.evaluate(() => document.querySelector('#ui > .panel')?.scrollTo(0, 0)); await P.page.screenshot({ path: join(env.SHOT_ROWS, `rows-${w}x${h}.png`) }); }
        judge(`rows.${w}x${h}`, out.panel && out.rows >= 5 && out.bad.length === 0, { ...out, locked });
        await P.ctx.close();
    }

    // a course on: the start stays before gate 1; the switch off gives his start
    if (env.COURSE) {
        const [cs, cid] = env.COURSE.split(':');
        const P = await open(W, H, `${base}/fly/?scene=${cs}&nowarn=1&render=off&course=${cid}`);
        const t0 = Date.now();
        let s = await P.snap(cs);
        while (Date.now() - t0 < Number(env.COURSE_MS || 240000) && !(s.courseOn && s.gates > 0)) { await sleep(1000); s = await P.snap(cs); }
        const facts = { courseOn: s.courseOn, gates: s.gates, onMs: Date.now() - t0 };
        if (s.courseOn) {
            await P.capture();
            const gate1 = (await P.snap(cs)).spawn;
            facts.gate1Start = gate1?.map(r2); facts.fromBefore = (await P.snap(cs)).spawnFrom;
            const f = await P.fly(8);
            const pose = (await P.snap(cs)).here;
            const c = await startRowClick(P);
            s = await P.snap(cs);
            await P.press('[data-action="pause.continue"]', 800);
            const said = await P.lines();
            facts.keep = { flight: f, ...c, kept: !!s.kept, spawnFrom: s.spawnFrom, start: s.spawn?.map(r2), said };
            const keepOk = c.clicked && !!s.kept && s.spawnFrom === 'course' && across(s.spawn, gate1) < 0.5 && said.some((x) => x.includes('key R starts before its gate 1'));
            facts.offClicked = await toggleCourse(P);
            const off = await P.snap(cs);
            facts.off = { courseOn: off.courseOn, start: off.spawn?.map(r2), spawnFrom: off.spawnFrom, pose: pose?.map(r2) };
            const offOk = !off.courseOn && across(off.spawn, pose) < 0.5;
            facts.onClicked = await toggleCourse(P);
            await sleep(1000);
            const on = await P.snap(cs);
            facts.on = { courseOn: on.courseOn, start: on.spawn?.map(r2), spawnFrom: on.spawnFrom };
            const onOk = on.courseOn && on.spawnFrom === 'course' && across(on.spawn, gate1) < 0.5;
            await P.capture();
            const c2 = await startRowClick(P);
            s = await P.snap(cs);
            facts.drop = { ...c2, kept: s.kept, spawnFrom: s.spawnFrom };
            judge('course.keep', keepOk && offOk && onOk && c2.clicked && s.kept === null && s.spawnFrom === 'course', facts);
        } else judge('course.keep', false, { ...facts, why: 'the course did not come on' });
        await P.ctx.close();
    }
} catch (e) {
    res.error = String(e?.message ?? e).slice(0, 400);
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
