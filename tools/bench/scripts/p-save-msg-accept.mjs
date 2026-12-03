// Lane p-save-msg, stage S3 (docs/wip/p-save-msg.md): the owner's report R-20261128-0003. The pilot's own path with the
// MOUSE at 1536x730, device scale 1.25, the pointer lock first (the steps of n-save-accept.mjs):
//   open        the scene, Keyboard on the Controls screen, a click into the scene (the pointer lock), Shift+B
//   codeless    Chrome's 'keydown' with no key and no code (what a picked suggestion of a text field sends) on the course title
//               field: no page error (the live page of 737cbf3e threw "reading 'startsWith'" in play.ts)
//   seed        (local only) Course menu, New empty course, two gates by Add gate and a click, a title and the name, Save (the
//               Save dialog answered with Save as it is when it comes): the local API stores it (201)
//   calmNote    the page loaded again, the course opened from the list (on the server, unchanged), the top bar's Save: the line
//               says the course is saved already, in its normal colour (no .refused), no problem on the HUD, no report button,
//               no "send it to the author", nothing posted
//   moved       (local only) the selected gate's up arrow dragged by the mouse until the editor names it in the scan, Save:
//               the Save dialog comes (the save goes on; nothing is posted before the pilot answers)
//   node tools/bench/scripts/p-save-msg-accept.mjs <dist|https://live/en> <scan> <out.json>
// With a dist folder the probe serves it (serve-csp.mjs, port PORT or 8121) and starts the local API (apps/api/server.py,
// port API_PORT or 8122, a fresh DATA_DIR under TEMP_DIR). With an https address (the live site: the negative control) every
// request to /api/ but GET is aborted, the course is the first one the list offers for the scene and seed and moved are
// not run: nothing is saved there. ?render=off. Prints one JSON verdict, exit 1 when a step fails.
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { pickBrowser } from '../src/chrome.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const [where, scan, outPath] = process.argv.slice(2);
if (!where || !scan || !outPath) {
    console.error('usage: p-save-msg-accept.mjs <dist|https://site/en> <scan> <out.json>');
    process.exit(2);
}
const env = process.env;
const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const LIVE = /^https?:/.test(where);
const PORT = Number(env.PORT || 8121);
const API_PORT = Number(env.API_PORT || 8122);
const TEMP = env.TEMP_DIR || 'U:/Temp/gsfpv-train4/p-save-msg';
const SHOTS = env.SHOTS || 'U:/Temp/gsfpv-train4/shots';
const base = LIVE ? where.replace(/\/$/, '') : `http://localhost:${PORT}/en`;
const API = `http://127.0.0.1:${API_PORT}`;
const W = 1536, H = 730, DSF = 1.25;
const NAME = 'Probe Pilot';
const TITLE = 'p-save-msg seed';
const WALL = ['gate-wall', 'wall-in-opening', 'outside'];
const TAIL = /send it to the author/i;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const dist3 = (a, b) => (a && b ? Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) : -1);

const res = { address: base, live: LIVE, scan, size: [W, H], dsf: DSF, date: new Date().toISOString(), steps: {}, posts: [], notRun: [], shots: [] };
const fails = [];
const judge = (step, ok, why) => { res.steps[step] = { ok: !!ok, ...why }; if (!ok) fails.push(step); console.log(`${step}: ${ok ? 'PASS' : 'FAIL'} ${JSON.stringify(why).slice(0, 400)}`); };
const kids = [];
const DATA = join(TEMP, `api-data-${Date.now()}`);
async function until(fn, ok, ms, step = 400) {
    const t0 = Date.now();
    let v = await fn();
    while (!ok(v) && Date.now() - t0 < ms) { await sleep(step); v = await fn(); }
    return { ok: ok(v), v, ms: Date.now() - t0 };
}
const health = () => fetch(`${API}/api/health`).then((r) => r.ok).catch(() => false);

const SNAP = `(() => {
    const h = window.__gsfpv || {}; const c = h.course || {}; const e = c.editor || {};
    let v = null; try { v = window.__gsfpvEditView ? window.__gsfpvEditView() : null; } catch (x) { v = null; }
    const ln = document.querySelector('.ce-topbar .ce-tb-line');
    const ids = v && v.course ? v.course.gates.map((g) => g.id) : [];
    return { status: h.status ?? null, open: !!e.open, selected: e.selected ?? null, said: String(e.said || '').slice(0, 260),
        topLine: ln ? String(ln.textContent || '').slice(0, 260) : null, refused: ln ? ln.classList.contains('refused') : null,
        lineColour: ln ? getComputedStyle(ln).color : null, saved: c.saved ?? null,
        stand: v && v.stand ? v.stand.screen : null, axes: v ? v.axes : null,
        egates: v && v.course ? v.course.gates.map((g) => g.pos) : null,
        problems: v && v.course ? v.course.problems.map((p) => ({ code: p.code, gate: p.gate !== undefined ? ids.indexOf(p.gate) : null })) : null,
        hud: [...document.querySelectorAll('.msg')].filter((m) => m.getClientRects().length).map((m) => ({ kind: m.dataset.kind || null, text: String(m.textContent || '').slice(0, 200), send: !!m.querySelector('[data-action="message-send"]') })),
        lock: document.pointerLockElement ? document.pointerLockElement.tagName : null };
})()`;

const pick = pickBrowser({ expected: chromium.executablePath() });
let browser = null;
const log = [];
try {
    if (!LIVE) {
        kids.push(spawn(process.execPath, [join(REPO, 'tools', 'bench', 'scripts', 'serve-csp.mjs'), resolve(where), String(PORT)], { env: { ...env, API_PROXY: API }, stdio: 'ignore' }));
        mkdirSync(DATA, { recursive: true });
        kids.push(spawn('python', [join(REPO, 'apps', 'api', 'server.py')], { env: { ...env, DATA_DIR: DATA, PORT: String(API_PORT), TG_BOT_TOKEN: '', TG_CHAT_ID: '', MIN_FREE_GB: '0' }, stdio: 'ignore' }));
        if (!(await until(health, (v) => v, 30000, 300)).ok) throw new Error('the local API did not answer /api/health');
        if (!(await until(() => fetch(`${base}/fly/`).then((r) => r.ok).catch(() => false), (v) => v, 30000, 300)).ok) throw new Error('the local site did not answer');
    }
    browser = await chromium.launch({ ...pick.launch, headless: true });
    const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: DSF });
    // the live site: nothing is saved, sent or created (every request to /api/ but GET is aborted)
    await ctx.route((u) => u.pathname.startsWith('/api/'), (route) => {
        const m = route.request().method();
        if (LIVE && m !== 'GET' && m !== 'HEAD') { res.posts.push({ aborted: route.request().url().slice(0, 120), method: m, at: Date.now() }); return route.abort(); }
        return route.continue();
    });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => log.push({ at: Date.now(), text: `pageerror: ${e.message}`.slice(0, 300) }));
    page.on('response', async (r) => {
        const q = r.request();
        if (q.method() !== 'POST' || !new URL(r.url()).pathname.startsWith('/api/tracks')) return;
        res.posts.push({ path: new URL(r.url()).pathname, status: r.status(), at: Date.now() });
    });
    const snap = () => page.evaluate(SNAP);
    const boxOf = (sel) => page.evaluate((s) => { const e = document.querySelector(s); if (!e || !e.getClientRects().length || e.closest('[hidden]')) return null; const b = e.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2, w: b.width, h: b.height }; }, sel);
    const inView = (b) => b && b.y > 4 && b.y < H - 4 && b.x > 4 && b.x < W - 4;
    async function click(x, y, after = 600) { await page.mouse.move(x, y, { steps: 4 }); await page.mouse.click(x, y); await sleep(after); }
    async function clickSel(sel, after = 600) { const b = await boxOf(sel); if (!b) return null; await click(b.x, b.y, after); return b; }
    async function wheelTo(sel, after = 600) {
        for (let n = 0; n < 16; n++) {
            const b = await boxOf(sel);
            if (inView(b)) { await click(b.x, b.y, after); return b; }
            const win = await boxOf('.course-editor');
            await page.mouse.move(win ? win.x : W / 2, win ? Math.min(H - 20, Math.max(20, win.y)) : H / 2);
            await page.mouse.wheel(0, b && b.y < 0 ? -250 : 250);
            await sleep(250);
        }
        return null;
    }
    const shot = async (name) => { const p = join(SHOTS, `p-save-msg-${name}${LIVE ? '-live' : ''}.png`); await page.screenshot({ path: p }); res.shots.push(p); };
    const postsSince = (t0) => res.posts.filter((p) => p.at >= t0).map((p) => p.status ?? `aborted ${p.method}`);
    const errorsSince = (t0) => log.filter((l) => l.at >= t0).map((l) => l.text);
    const dialogOf = () => page.evaluate(() => { const d = document.querySelector('[data-testid="save-warnings"]'); return d && !d.hidden && d.getClientRects().length ? String(d.textContent || '').trim().slice(0, 200) : null; });

    async function openPage(url) {
        if (url) await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 120000 });
        else await page.reload({ waitUntil: 'domcontentloaded', timeout: 120000 });
        const ready = await until(snap, (s) => s.status === 'ready' || s.status === 'error', 300000, 1000);
        const KB = '.screen.radio [data-action="radio-keyboard"]';
        if (await page.waitForSelector(KB, { timeout: 15000 }).then(() => true).catch(() => false)) await clickSel(KB, 1500);
        await click(W / 2, H / 2, 900);
        const lock = (await snap()).lock;
        await page.keyboard.press('Shift+KeyB');
        const op = await until(snap, (s) => (s.open && Array.isArray(s.egates)) || s.status === 'error', 300000, 1000);
        await sleep(1500);
        return { status: ready.v.status, lock, open: op.v.open, gates: op.v.egates?.length ?? null };
    }
    async function addAt(x, y) {
        const pressed = await page.evaluate(() => document.querySelector('.ce-topbar [data-top="add"]')?.getAttribute('aria-pressed') === 'true');
        if (!pressed) await clickSel('.ce-topbar [data-top="add"]', 400);
        const n0 = (await snap()).egates?.length ?? 0;
        await click(x, y, 900);
        const s = await snap();
        return (s.egates?.length ?? 0) > n0 ? s.selected : null;
    }
    /** the editor's window opened, then the field (title or name) clicked by the mouse */
    async function field(sel) {
        const opened = await page.evaluate(() => document.querySelector('.course-editor')?.classList.contains('ce-open') ?? false);
        if (!opened) await clickSel('.course-editor .ce-drawer', 500);
        return wheelTo(sel, 200);
    }
    /** the top bar's Course menu, Courses, then Open on the row with this title (or the first row when title is null) */
    async function openRow(title) {
        await clickSel('.ce-topbar [data-top="course"]', 500);
        await clickSel('.ce-menu [data-item="courses"]', 800);
        const rid = await until(() => page.evaluate((ti) => [...document.querySelectorAll('.ce-list .ce-row')].find((li) => ti === null || li.querySelector('.ce-row-head b')?.textContent === ti)?.dataset.id ?? null, title), (v) => !!v, 15000, 400);
        if (!rid.v) return { row: false };
        const sel = `.ce-list .ce-row[data-id="${rid.v}"] button.ce-open`;
        let pressed = false;
        for (let n = 0; n < 20 && !pressed; n++) {
            const [bb, win] = [await boxOf(sel), await boxOf('.course-editor')];
            if (bb && win && bb.y > win.y - win.h / 2 + 8 && bb.y < Math.min(H, win.y + win.h / 2) - 8) {
                const was = JSON.stringify((await snap()).egates);
                await click(bb.x, bb.y, 600);
                pressed = true;
                if (!(await until(snap, (x) => JSON.stringify(x.egates) !== was, 4000, 300)).ok && (await boxOf(sel))) await clickSel(sel, 600);
                break;
            }
            const list = await boxOf('.course-editor .ce-list');
            if (!list) break;
            await page.mouse.move(list.x, Math.max(10, Math.min(H - 10, list.y)));
            await page.mouse.wheel(0, bb && win && bb.y < win.y ? -200 : 200);
            await sleep(250);
        }
        for (let i = 0; i < 2; i++) { const y = await boxOf('.life-ask [data-ask="yes"]'); if (!y) break; await click(y.x, y.y, 800); }
        await until(snap, (x) => x.open && (x.egates?.length ?? 0) > 0, 20000, 400);
        await sleep(1200);
        const s = await snap();
        return { row: true, id: rid.v, pressed, gates: s.egates?.length ?? null, saved: s.saved };
    }
    async function arrowTip(s, ax) {
        const a = s.axes?.[ax];
        const m = await page.evaluate(() => { try { return window.__gsfpvEditMeasure ? window.__gsfpvEditMeasure() : null; } catch (x) { return null; } });
        if (!a || !s.stand || !m?.parts) return null;
        let best = null;
        for (const p of m.parts) {
            const cx = p.rect[0] + p.rect[2] / 2 - s.stand[0], cy = p.rect[1] + p.rect[3] / 2 - s.stand[1];
            const along = cx * a[0] + cy * a[1];
            const off = Math.abs(cx * a[1] - cy * a[0]);
            if (off < 10 && along > 50 && (!best || along > best.along)) best = { along, x: s.stand[0] + cx, y: s.stand[1] + cy };
        }
        return best;
    }
    /** the selected gate's up arrow dragged down by the mouse until the editor names it in the scan (n-save-accept.mjs) */
    async function buryByGizmo(i) {
        const tries = [];
        for (let n = 0; n < 10; n++) {
            const s = await snap();
            if (s.problems?.some((p) => p.gate === i && WALL.includes(p.code))) return { ok: true, tries };
            const a = s.axes?.y;
            const tip = s.selected === i && a ? await arrowTip(s, 'y') : null;
            if (!tip) { tries.push({ n, selected: s.selected, tip: null }); break; }
            await page.mouse.move(tip.x, tip.y, { steps: 3 });
            await sleep(120);
            await page.mouse.down();
            await page.mouse.move(Math.max(5, Math.min(W - 5, tip.x - a[0] * 90)), Math.max(5, Math.min(H - 5, tip.y - a[1] * 90)), { steps: 10 });
            await page.mouse.up();
            await sleep(600);
            const t = await snap();
            tries.push({ n, moved: Math.round(dist3(s.egates?.[i], t.egates?.[i]) * 1000) / 1000 });
        }
        const s = await snap();
        return { ok: !!s.problems?.some((p) => p.gate === i && WALL.includes(p.code)), tries };
    }

    // ---- open
    const o = await openPage(`${base}/fly/?scene=${scan}&render=off&nowarn=1`);
    judge('open', o.status === 'ready' && o.open, o);
    if (!o.open) throw new Error('the editor did not open');

    // ---- codeless: Chrome's keydown of a picked suggestion, sent on the course title field
    const tf = await field('.course-editor .ce-course-title');
    const tk = Date.now();
    await page.evaluate(() => { const f = document.querySelector('.course-editor .ce-course-title'); (f || window).dispatchEvent(new Event('keydown', { bubbles: true })); });
    await sleep(500);
    const kErr = errorsSince(tk);
    judge('codeless', !!tf && kErr.length === 0, { field: !!tf, errors: kErr });

    let title = null;
    if (!LIVE) {
        // ---- seed: a new course with two gates, saved on the local API
        await clickSel('.ce-topbar [data-top="course"]', 500);
        await clickSel('.ce-menu [data-item="new"]', 800);
        for (let i = 0; i < 2; i++) { const y = await boxOf('.life-ask [data-ask="yes"]'); if (!y) break; await click(y.x, y.y, 800); }
        await until(snap, (s) => (s.egates?.length ?? -1) === 0, 10000, 300);
        const added = [await addAt(W * 0.5, H * 0.5), await addAt(W * 0.3, H * 0.62)];
        if (await page.evaluate(() => document.querySelector('.ce-topbar [data-top="add"]')?.getAttribute('aria-pressed') === 'true')) await clickSel('.ce-topbar [data-top="add"]', 400);
        if (await field('.course-editor .ce-course-title')) { await page.keyboard.press('Control+A'); await page.keyboard.type(TITLE); }
        if (await field('.course-editor .ce-name')) { await page.keyboard.press('Control+A'); await page.keyboard.type(NAME); }
        const t0 = Date.now();
        await clickSel('.ce-topbar [data-top="save"]', 800);
        const d0 = await until(async () => ((await dialogOf()) ? 'dialog' : postsSince(t0).length ? 'post' : null), (v) => !!v, 15000, 300);
        if (d0.v === 'dialog') await clickSel('[data-testid="save-as-is"]', 500);
        const sv = await until(() => postsSince(t0), (p) => p.includes(201), 20000, 300);
        title = TITLE;
        judge('seed', sv.ok, { added, dialog: d0.v === 'dialog', posts: sv.v, line: (await snap()).topLine });
    } else res.notRun.push('seed: nothing is saved on the live site; the first course the list offers for the scene is used');

    // ---- calmNote: the course opened from the list (on the server, unchanged), Save
    const o2 = await openPage(null);
    const row = await openRow(title);
    // the pilot's name (the Save button asks for it first; a name is no change of the course, the owner had typed his)
    const nf = await field('.course-editor .ce-name');
    if (nf) { await page.keyboard.press('Control+A'); await page.keyboard.type(NAME); }
    let s = await snap();
    const t1 = Date.now();
    const saveB = await clickSel('.ce-topbar [data-top="save"]', 1500);
    s = await snap();
    // review of p-save-msg: the note stays long enough to read (the owner's rule): 5 s later, with no action, it is still the line
    await sleep(5000);
    const sLate = await snap();
    await shot('nothing');
    judge('noteStays', /saved already|already saved/i.test(sLate.topLine ?? '') && sLate.refused === false, { line: sLate.topLine, refused: sLate.refused, afterMs: 5000 + 1500 });
    const probs = s.hud.filter((m) => m.kind === 'problem');
    const noteShown = /saved already|already saved/i.test(s.topLine ?? '') || /saved already|already saved/i.test(s.said);
    judge('calmNote', o2.open && row.row && !!saveB && noteShown && s.refused === false && probs.length === 0 && !s.hud.some((m) => m.send) && !TAIL.test(`${s.topLine} ${s.said} ${s.hud.map((m) => m.text).join(' ')}`) && postsSince(t1).length === 0 && !(await dialogOf()),
        { row, pressed: !!saveB, line: s.topLine, said: s.said, refused: s.refused, colour: s.lineColour, hudProblems: probs, reportButton: s.hud.some((m) => m.send), posts: postsSince(t1), errors: errorsSince(t1) });

    // ---- noteFits: the note wraps the top bar's line; every button of the page's top row still takes a press at its centre
    // (the rule of n-save-accept.mjs MEASURE_TOP) and the line is not cut
    const fit = await page.evaluate(() => {
        const bar = document.querySelector('.ce-topbar')?.getBoundingClientRect();
        const line = document.querySelector('.ce-topbar .ce-tb-line');
        const row = [...document.querySelectorAll('#ui > .top-actions button, #ui > .top-actions a')].map((e) => ({ e, r: e.getBoundingClientRect() })).filter(({ r }) => r.width > 0 && r.height > 0);
        return { bar: bar ? [Math.round(bar.left), Math.round(bar.top), Math.round(bar.right), Math.round(bar.bottom)] : null, lineCut: line ? line.scrollHeight > line.clientHeight + 1 : null,
            row: row.map(({ e, r }) => { const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return { name: (e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 20), top: Math.round(r.top), reaches: !!hit && (hit === e || e.contains(hit)) }; }) };
    });
    judge('noteFits', fit.row.length >= 4 && fit.row.every((b) => b.reaches) && fit.lineCut === false, fit);

    if (!LIVE) {
        // ---- moved: one gate moved by its gizmo, Save: the Save dialog comes
        // the first gate clicked by the mouse on its own spot (the edit view names the gates' screen points): its gizmo comes
        // a gate in the open picture: not under the editor's window nor the top bar; else the view turned by the middle button
        let gp = null;
        for (let n = 0; n < 4 && !gp; n++) {
            const pts = await page.evaluate(() => { try { return window.__gsfpvEditView().gates; } catch (x) { return null; } });
            const win = await page.evaluate(() => { const r = document.querySelector('.course-editor')?.getBoundingClientRect(); return r ? [r.left, r.top, r.right, r.bottom] : null; });
            gp = pts?.find((p) => p && p[0] > 20 && p[0] < W - 20 && p[1] > 100 && p[1] < H - 120 && !(win && p[0] > win[0] - 30 && p[1] > win[1] - 30 && p[1] < win[3] + 30)) ?? null;
            if (!gp) { await page.mouse.move(W * 0.4, H * 0.4); await page.mouse.down({ button: 'middle' }); await page.mouse.move(W * 0.4 + 220, H * 0.4, { steps: 12 }); await page.mouse.up({ button: 'middle' }); await sleep(700); }
        }
        if (gp) await click(gp[0], gp[1], 800);
        s = await snap();
        const gi = s.selected;
        const before = s.egates;
        const bury = gi !== null ? await buryByGizmo(gi) : { ok: false, tries: [], selected: null };
        const after = (await snap()).egates;
        const t2 = Date.now();
        const saveC = await clickSel('.ce-topbar [data-top="save"]', 800);
        // the course changed: the save goes on: the Save dialog (a gate in the scan warns), or straight to the API when no
        // warning stands (n-save: warnings ask once, nothing else stops the save)
        const d = await until(async () => (await dialogOf()) ?? (postsSince(t2).includes(201) ? 'posted' : null), (x) => !!x, 15000, 300);
        if (d.ok) await shot('dialog');
        s = await snap();
        judge('moved', gi !== null && dist3(before?.[gi], after?.[gi]) > 1e-3 && !!saveC && d.ok && !/saved already|already saved/i.test(s.topLine ?? ''),
            { clicked: gp, gate: gi, stand: !!s.stand, moved: gi !== null ? Math.round(dist3(before?.[gi], after?.[gi]) * 1000) / 1000 : null, bury, dialog: d.v, posts: postsSince(t2), line: s.topLine });
        // ---- savedAgain (review of p-save-msg): the moved course saved (Save as it is), then Save again at once: the calm note,
        // nothing posted a second time
        if (d.v !== 'posted') await clickSel('[data-testid="save-as-is"]', 500);
        const sv2 = await until(() => postsSince(t2), (p) => p.includes(201), 20000, 300);
        await sleep(800);
        const t3 = Date.now();
        await clickSel('.ce-topbar [data-top="save"]', 1500);
        s = await snap();
        judge('savedAgain', sv2.ok && /saved already|already saved/i.test(s.topLine ?? '') && s.refused === false && postsSince(t3).length === 0,
            { saved: sv2.v, line: s.topLine, refused: s.refused, postsAfter: postsSince(t3) });
    } else res.notRun.push('moved: a moved gate and Save on the live site could store a course; not run there');
} catch (e) {
    res.error = String(e).slice(0, 400);
    fails.push('error');
}
res.fails = fails;
res.log = log.slice(0, 30);
mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, JSON.stringify(res, null, 1));
await browser?.close().catch(() => {});
for (const k of kids) k.kill();
console.log(JSON.stringify({ verdict: fails.length ? 'FAIL' : 'PASS', address: base, fails, steps: Object.fromEntries(Object.entries(res.steps).map(([k, v]) => [k, v.ok ? 'PASS' : 'FAIL'])), notRun: res.notRun, error: res.error ?? null }));
process.exit(fails.length ? 1 : 0);
