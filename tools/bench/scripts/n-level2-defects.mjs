// Lane n-level2 S1: do the four editor defects the owner saw on 2026-11-20 still happen? One probe, by mouse, headless:
//   a  Course > Generate a new course, Yes, Build: within 1 s a progress box is shown and the old gates are gone
//   b  Add, a click on a leg of the new course (its middle, projected by the eye and one calibration click): the new gate has
//      no problem of the walls check (red) and no warning
//   c  Course > New empty course, Yes, Add, one click into free air in front of the eye (b's seen leg pixel): one gate is added
//   d  the gates b and c put stand level (tilt of the gate's up from the vertical under 2 deg)
//   e  (int4 car 12 seam, p-save-msg x n-level2 S4) the generated route course opens with no change mark, and its first Add
//      (placed by the route) sets it: the top bar's Save then saves, it does not say the course is saved already
// A step PASS means the defect does NOT reproduce. Never presses Save, send, vote or create (nothing is stored).
//   node tools/bench/scripts/n-level2-defects.mjs <address with /en> <scan> <WxH> <device scale> <out.json>
// Prints one JSON verdict; exit 1 when a step fails. Takes no GPU lock itself (run with render=off in QUERY, or wrap it).
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { pickBrowser } from '../src/chrome.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const [base, scan, size, dsfArg, outPath] = process.argv.slice(2);
if (!base || !scan || !size || !outPath) {
    console.error('usage: n-level2-defects.mjs <address /en> <scan> <WxH> <dsf> <out.json>');
    process.exit(2);
}
const env = process.env;
const [W, H] = size.split('x').map(Number);
const DSF = Number(dsfArg || 1);
const QUERY = env.QUERY ?? '';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const SNAP = `(() => {
    const h = window.__gsfpv || {}; const c = h.course || {}; const e = c.editor || {};
    let v = null; try { v = window.__gsfpvEditView ? window.__gsfpvEditView() : null; } catch (x) { v = { err: String(x) }; }
    const shown = (q) => [...document.querySelectorAll(q)].filter((x) => x.getClientRects().length && getComputedStyle(x).visibility !== 'hidden' && getComputedStyle(x).display !== 'none');
    return { open: !!e.open, mode: v && v.mode, said: String(e.said || '').slice(0, 200), refused: e.refused ?? null, changed: e.changed ?? null,
        ids: v && v.course && v.course.gates ? v.course.gates.map((g) => g.id) : null,
        gates: v && v.course ? v.course.gates : null, problems: v && v.course ? v.course.problems : [],
        warn: v ? v.warn : null, place: v ? v.place : null, eye: e.view ? [...e.view.eye, ...e.view.at] : null,
        courseGates: c.gates ?? null, courseOn: !!c.on, progress: c.progress ?? null,
        box: shown('[data-testid=gen-progress], .gen-box').length > 0, ask: shown('.life-ask').length,
        add: (document.querySelector('[data-top="add"]') || { getAttribute: () => null }).getAttribute('aria-pressed'), lock: !!document.pointerLockElement };
})()`;

const res = { address: base, scan, size: [W, H], dsf: DSF, query: QUERY, date: new Date().toISOString(), steps: {}, log: [] };
const fails = [];
function judge(step, ok, why) {
    res.steps[step] = { ok: !!ok, ...why };
    if (!ok) fails.push(step);
}
const pick = pickBrowser({ expected: chromium.executablePath() });
const browser = await chromium.launch({ ...pick.launch, headless: true });
const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: DSF, isMobile: false });
const page = await ctx.newPage();
page.on('pageerror', (e) => res.log.push(`pageerror: ${e.message}`.slice(0, 300)));
const cdp = await ctx.newCDPSession(page);
const snap = () => page.evaluate(SNAP);
async function until(fn, ok, ms, step = 250) {
    const t0 = Date.now();
    let v = await fn();
    while (!ok(v) && Date.now() - t0 < ms) { await sleep(step); v = await fn(); }
    return { ok: ok(v), v, ms: Date.now() - t0 };
}
async function key(code, keyName, { shift = false, hold = 60 } = {}) {
    const vk = code === 'Space' ? 32 : code.slice(3).charCodeAt(0);
    const text = code === 'Space' ? ' ' : shift ? keyName.toUpperCase() : keyName;
    if (shift) await cdp.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', code: 'ShiftLeft', key: 'Shift', windowsVirtualKeyCode: 16, modifiers: 8 });
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', code, key: text, text, unmodifiedText: text, windowsVirtualKeyCode: vk, modifiers: shift ? 8 : 0 });
    await sleep(hold);
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', code, key: text, windowsVirtualKeyCode: vk, modifiers: shift ? 8 : 0 });
    if (shift) await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', code: 'ShiftLeft', key: 'Shift', windowsVirtualKeyCode: 16, modifiers: 0 });
}
const boxOf = (sel) => page.evaluate((s) => {
    const e = document.querySelector(s);
    if (!e || !e.getClientRects().length) return null;
    const b = e.getBoundingClientRect();
    return { x: b.left + b.width / 2, y: b.top + b.height / 2 };
}, sel);
async function press(sel, after = 500) {
    const b = await boxOf(sel);
    if (!b) return null;
    await page.mouse.move(b.x, b.y, { steps: 4 });
    await page.mouse.click(b.x, b.y);
    await sleep(after);
    return b;
}
async function clickAt(x, y, after = 900) {
    await page.mouse.move(x, y, { steps: 4 });
    await page.mouse.click(x, y);
    await sleep(after);
}
async function courseItem(item, answer) {
    const menu = await press('[data-top="course"]', 400);
    const it = menu ? await press(`.ce-menu [data-item="${item}"]`, 500) : null;
    const asked = await until(snap, (s) => s.ask > 0, 1500);
    const ans = asked.ok ? await press(`.life-ask [data-ask="${answer}"]`, 600) : null;
    return { menu: !!menu, item: !!it, asked: asked.ok, answered: !!ans };
}
async function armAdd() {
    if ((await snap()).add !== 'true') await press('[data-top="add"]', 300);
    // the Add chooser (edit4c C2) may ask what to add: a gate
    const g = await boxOf('[data-add="gate"]');
    if (g) await press('[data-add="gate"]', 300);
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a) => { const n = Math.hypot(...a) || 1; return [a[0] / n, a[1] / n, a[2] / n]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** the gate's tilt: its up (0, 1, 0) turned by quat (w, x, y, z) against the vertical, degrees */
const tiltDeg = (q) => (q ? Math.round(Math.acos(Math.max(-1, Math.min(1, 1 - 2 * (q[1] * q[1] + q[3] * q[3])))) * 1800 / Math.PI) / 10 : null);
/** the problems (red) and warnings (orange) that name gate `id` */
const badOf = (s, id) => ({
    problems: (s.problems || []).filter((p) => p.gate === id || p.from === id || p.to === id).map((p) => p.code),
    warn: s.warn ? JSON.stringify(s.warn).includes(String(id)) ? s.warn : null : null
});

try {
    await page.goto(`${base}/fly/?scene=${scan}&nowarn=1${QUERY}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
    const ready = await until(() => page.evaluate(() => window.__gsfpv?.status ?? null), (v) => v === 'ready' || v === 'error', 300000, 1000);
    res.ready = { status: ready.v, ms: ready.ms };
    if (ready.v !== 'ready') throw new Error(`page status ${ready.v}`);
    const KB = '.screen.radio [data-action="radio-keyboard"]';
    await page.waitForSelector(KB, { timeout: 20000 }).catch(() => null);
    await press(KB, 1500);
    await clickAt(W / 2, H / 2, 900);
    await key('Space', ' ', { hold: 1500 });
    await key('KeyG', 'g', { shift: true });
    await page.waitForSelector('[data-testid=gen-dialog]', { timeout: 4000 }).then(() => page.locator('[data-testid=gen-dialog] [data-action="gen-build"]').click(), () => null);
    const gen = await until(snap, (s) => (s.courseGates ?? 0) > 0 && s.courseOn, Number(env.COURSE_MS || 480000), 1000);
    res.course = { ok: gen.ok, ms: gen.ms, gates: gen.v.courseGates };
    if (!gen.ok) throw new Error('no course');
    await sleep(1500);
    await key('KeyB', 'b', { shift: true });
    const op = await until(snap, (s) => s.open && (s.mode === 'edit' || s.mode === 'fly'), 30000, 400);
    if (op.v.mode === 'fly') await press('[data-top="fly"]', 1200);
    await until(snap, (s) => s.open && s.mode === 'edit', 4000);

    // a: Generate in the editor
    {
        const ids0 = (await snap()).ids;
        const r = await courseItem('generate', 'yes');
        const dlg = await page.waitForSelector('[data-testid=gen-dialog]', { timeout: 4000 }).then(() => true, () => false);
        if (dlg) await page.locator('[data-testid=gen-dialog] [data-action="gen-build"]').click();
        const t0 = Date.now();
        let boxMs = null;
        let goneMs = null;
        const seen = [];
        while (Date.now() - t0 < 1500) {
            const s = await snap();
            const ms = Date.now() - t0;
            if (boxMs === null && (s.box || s.progress)) boxMs = ms;
            const old = JSON.stringify(s.ids) === JSON.stringify(ids0);
            if (goneMs === null && !old) goneMs = ms;
            if (seen.length < 6) seen.push({ ms, box: s.box, progress: s.progress ? String(s.progress).slice(0, 60) : null, old, open: s.open });
            await sleep(100);
        }
        judge('a-generate-progress', r.asked && dlg && boxMs !== null && boxMs <= 1000 && goneMs !== null && goneMs <= 1000, { ...r, dialog: dlg, boxMs, oldGatesGoneMs: goneMs, seen });
        const back = await until(snap, (x) => x.open && x.mode === 'edit' && (x.ids?.length ?? 0) > 0 && JSON.stringify(x.ids) !== JSON.stringify(ids0), Number(env.COURSE_MS || 480000), 1000);
        res.regen = { ok: back.ok, ms: back.ms, gates: back.v.ids?.length ?? null };
        await sleep(800);
    }

    // b: Add on a leg (the middle of the leg nearest the view's centre, projected by one calibration click)
    {
        // S5: the view the editor opened with first; key Home (frameAll) only when no leg there is seen in front of the scan
        for (const view of ['opened', 'Home']) {
        if (view === 'Home') { await page.keyboard.press('Home'); await sleep(2500); }
        res.view = view;
        if (res.routeShownAtOpen === undefined) {
            const r0 = await page.evaluate(() => (window.__gsfpvEditRoute ? window.__gsfpvEditRoute() : null)).catch(() => null);
            res.routeShownAtOpen = Array.isArray(r0) ? r0.length : null;
        }
        await armAdd();
        const cx = W * 0.62;
        const cy = H * 0.3;
        const s0 = await snap();
        const n0 = s0.ids?.length ?? 0;
        await clickAt(cx, cy, 1200);
        const s1 = await snap();
        const cal = s1.place;
        // e (int4 car 12 seam): the first Add on the generated route course sets the change mark it opened without
        if (!res.steps['e-route-add-marks'] && (s1.ids?.length ?? 0) > n0) {
            judge('e-route-add-marks', s0.changed === false && s1.changed === true && res.routeShownAtOpen !== null,
                { before: s0.changed, after: s1.changed, routeShown: res.routeShownAtOpen });
        }
        if ((await snap()).ids?.length > n0) { await press('[data-top="undo"]', 800); }
        const s = await snap();
        if (!cal || !s.eye) throw new Error('no calibration click');
        const e = s.eye.slice(0, 3);
        const f = norm(sub(s.eye.slice(3), e));
        const right = norm(cross(f, [0, 1, 0]));
        const up = cross(right, f);
        const kx = (dot(cal.d, right) / dot(cal.d, f)) / (cx - W / 2);
        const ky = (dot(cal.d, up) / dot(cal.d, f)) / (cy - H / 2);
        const tr = cal.tr;
        const flown = (g) => [tr[0] * g.pos[0] + tr[1], tr[0] * g.pos[1] + tr[2], tr[0] * g.pos[2] + tr[3]];
        const proj = (p) => { const v = sub(p, e); const z = dot(v, f); return z > 2 ? [W / 2 + dot(v, right) / z / kx, H / 2 + dot(v, up) / z / ky, z] : null; };
        const gs = s.gates || [];
        const sel = await page.evaluate(() => window.__gsfpv?.course?.editor?.selected ?? 0);
        const cands = [];
        // S4: a route course's leg is its route (the light path), not the straight chord: its middle point, when the page shows one
        const route = await page.evaluate(() => (window.__gsfpvEditRoute ? window.__gsfpvEditRoute() : null)).catch(() => null);
        res.routeShown = Array.isArray(route) ? route.length : null;
        const middleOf = (i, a, b) => {
            const pts = Array.isArray(route) ? route.filter((q) => q.leg === i) : [];
            return pts.length > 2 ? pts[Math.floor(pts.length / 2)].pos : [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
        };
        // a leg away from the selected gate: its handles lie round it, and a click on them turns it (base run 1: 'Turned')
        for (let i = 0; i + 1 < gs.length; i++) {
            if (Math.abs(i - sel) <= 1 || Math.abs(i + 1 - sel) <= 1) continue;
            const a = flown(gs[i]);
            const b = flown(gs[i + 1]);
            const pa = proj(a);
            const pb = proj(b);
            const mid = middleOf(i, a, b);
            const m = proj(mid);
            if (!pa || !pb || !m || m[0] < 80 || m[0] > W - 80 || m[1] < 120 || m[1] > H - 80) continue;
            cands.push({ i, m, len: Math.hypot(pa[0] - pb[0], pa[1] - pb[1]), distM: Math.hypot(...sub(mid, e)) });
        }
        cands.sort((p, q) => q.len - p.len);
        if (!cands.length && view === 'opened') continue;
        if (!cands.length) throw new Error('no leg in view');
        // S5: a leg the pilot SEES: the click's ray must reach the leg's middle before the scan (the Home view of the S5 runs
        // stood about 3 m behind a scan surface: a leg projected behind it is hidden, the click hits the wall, and the page then
        // places by the wall hit, as edit4c C3 means it). A hidden leg's click is undone and the next leg tried, at most 4.
        let best = null;
        res.hiddenLegs = [];
        for (const c of cands.slice(0, 4)) {
            await armAdd();
            await clickAt(c.m[0], c.m[1], 900);
            const x = await snap();
            const hit = x.place?.hit ?? null;
            if (hit !== null && Number.isFinite(hit) && hit < c.distM - 0.5) {
                res.hiddenLegs.push({ leg: c.i, distM: Math.round(c.distM * 10) / 10, hitM: Math.round(hit * 10) / 10 });
                if ((x.ids?.length ?? 0) > gs.length) await press('[data-top="undo"]', 800);
                continue;
            }
            best = c;
            break;
        }
        if (!best && view === 'opened') { res.hiddenOpened = res.hiddenLegs; continue; }
        if (!best) throw new Error(`every leg in view is hidden behind the scan: ${JSON.stringify({ opened: res.hiddenOpened, home: res.hiddenLegs })}`);
        res.seenPx = best.m.slice(0, 2);
        const added = await until(snap, (x) => (x.ids?.length ?? 0) === gs.length + 1, 2000);
        await sleep(3500); // the walls check answers in the worker
        const a = await snap();
        const id = a.place && a.ids ? a.ids[a.place.after + 1] : null;
        const bad = badOf(a, id);
        res.legPlace = { leg: best.i, at: a.place?.at, after: a.place?.after, tilt: tiltDeg(a.place?.quat) };
        judge('b-add-on-leg', added.ok && a.place?.after === best.i && bad.problems.length === 0 && !bad.warn,
            { leg: best.i, px: best.m.slice(0, 2).map(Math.round), added: added.ok, after: a.place?.after ?? null, ...bad, said: a.said, refused: a.refused });
        judge('d-level-on-leg', added.ok && tiltDeg(a.place?.quat) !== null && tiltDeg(a.place?.quat) < 2, { tilt: tiltDeg(a.place?.quat) });
        break;
        }
    }

    // c: a new empty course, one click into the air in front of the eye
    {
        const r = await courseItem('new', 'yes');
        await until(snap, (x) => x.ids?.length === 0, 2000);
        // S5: the click goes into free air the pilot sees: the pixel of the leg b found in front of the scan (the view stays),
        // else the centre
        const [fx, fy] = res.seenPx ?? [W / 2, H * 0.42];
        await armAdd();
        await clickAt(fx, fy, 1500);
        const s = await until(snap, (x) => (x.ids?.length ?? 0) === 1, 2500);
        // the same click once more: does a second click add what the first did not?
        let second = null;
        if (!s.ok) {
            await armAdd();
            await clickAt(fx, fy, 1500);
            const s2 = await snap();
            second = { gates: s2.ids?.length ?? null, said: s2.said, refused: s2.refused, place: s2.place ? { hit: s2.place.hit, after: s2.place.after } : null };
        }
        await sleep(2500);
        const a = await snap();
        const bad = badOf(a, a.ids?.[0]);
        // S4: the first gate must also stand with no problem and no warning (the S3 head run: a red gate)
        judge('c-first-click-empty', r.asked && s.ok && bad.problems.length === 0 && !bad.warn, { ...r, gates: s.v.ids?.length ?? null, said: s.v.said, refused: s.v.refused, ...bad, second });
        judge('d-level-first', s.ok && tiltDeg(a.place?.quat) !== null && tiltDeg(a.place?.quat) < 2, { tilt: tiltDeg(a.place?.quat), at: a.place?.at, hit: a.place?.hit ?? null });
    }
} catch (e) {
    res.error = String(e && e.message ? e.message : e).slice(0, 300);
    fails.push('run');
}
await browser.close();
res.fails = fails;
res.verdict = fails.length ? 'FAIL' : 'PASS';
mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, JSON.stringify(res, null, 1));
console.log(JSON.stringify({ address: base, verdict: res.verdict, steps: Object.fromEntries(Object.entries(res.steps).map(([k, v]) => [k, v.ok ? 'PASS' : 'FAIL'])), error: res.error ?? null }));
process.exit(fails.length ? 1 : 0);
