// Lane m92-gen (the owner's message 92 of 2026-12-21): "pressed, and it is generated: the data fits itself to the place".
// The pilot's own path with the MOUSE at 1536x730 (device scale 1.25) on scan d752c7bd with the courses another author saved,
// each case in its own fresh profile: the drone stands at a place, key Shift+G opens the dialog, the mouse types the distances
// (and the number of gates, where the page has the field) and presses the main button; or in the course editor Add here at
// another place. A case PASSES when a new course is on the screen within LIMIT_S (20 s) of the press and, when it is not what
// was asked, one line says what was changed; the progress line never returns to a step it has left.
// Lane fix-m92-gen (the review of 58caa18b): the line is read on the SCREEN (its element has a size, nothing lies over it, none of
// it is cut, 16 px), in the course editor too; no press ends with fewer gates than it had found; off the scan the box offers to
// fly to the nearest place and its button lays a course there; a room's guest lays the host's course gate by gate (cases 'fix').
// Lane fix2-m92-gen (the second review): a plain Shift+G, nothing changed in the dialog, is held to what the site lays for the same
// request ('plain' cases): the planner's own link of it, opened in a second page with the whole 120 s. Where the site has its course
// within the press's own time, the press's has no fewer gates but one, and no gates closer together. SCENE=39e63ce9 'site': that
// scan at its own start, the three levels, by the mouse.
// Lane fix3-m92-gen (the third review): SCENE=7a475d38, at its own start the planner needs longer than a press has. 'tight-*': a press ends with a
// course within HARD_S; past its limit the same box says so on the screen, its percent never goes back and its text never stands still for
// over 3 s; a course laid past the limit is the same from its link and for a room's guest. 'tight-esc': presses until one is still at work at 25 s,
// then Escape: nothing comes after it, no course worker stays; it needs a slow machine (keep its cores busy), or 'tight-esc-held': the workers'
// courses are withheld until the Escape. 'tight-hard': the workers' courses are withheld: at the hard end the box says that
// none was found in the time, never that none fits, and its button builds. 'tight-one': a page with one core.
// Usage: node tools/bench/scripts/m92-gen-accept.mjs <base with /en, or a release folder it serves itself> <out.json> [case,case...]
// A case may be asked more than once: b-key#2. 's1' the reports' seven, 'fix' the review's, 'all' everything.
// env: JOBS (pages at a time, default 3); RENDER=on draws (hold the GPU lock C:/dev/.gpu-lock); SHOT=<png> a picture of the first
// case; WATCH_S how long a case is watched (default 45: a page before this lane is given time to show its circle);
// SCENE and FIXTURES (or CACHE, the folder of the page probes on GitHub's machines) for another scan; PORT of its own server. Read only: every request that is not GET, HEAD or OPTIONS is aborted and listed, no
// save button is pressed. On localhost /api/tracks is answered from .cache/m92 (live's own list and files, read by GET).
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { pickBrowser } from '../src/chrome.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const [where, outFile, only] = process.argv.slice(2);
if (!where || !outFile) { console.error('usage: m92-gen-accept.mjs <base with /en | release folder> <out.json> [cases]'); process.exit(2); }
let server = null, base = where;
if (!/^https?:/.test(where)) {
    if (!statSync(where).isDirectory()) throw new Error(`no release folder: ${where}`);
    const port = Number(process.env.PORT ?? 8790);
    server = spawn(process.execPath, [fileURLToPath(new URL('./serve-csp.mjs', import.meta.url)), where, String(port)], { stdio: 'ignore' });
    process.on('exit', () => server.kill());
    base = `http://localhost:${port}/en`;
    for (let i = 0; i < 60 && !(await fetch(`${base}/fly/`).then((r) => r.ok, () => false)); i++) await new Promise((r) => setTimeout(r, 500));
}
const RENDER = process.env.RENDER === 'on';
const SHOT = process.env.SHOT || '';
const JOBS = Number(process.env.JOBS ?? 3);
const LIMIT_S = 20;
/** the hard end of a press that goes on, from the press (apps/fly progress.ts PRESS_HARD_MS), with the page's own moment to show it */
const HARD_S = 62;
/** the time a press gives its workers (apps/fly progress.ts PRESS_WORK_MS) */
const WORK_S = 13;
const WATCH_S = Number(process.env.WATCH_S ?? 45);
/** a case's hard end: the load, the course that was there, the watch */
/** the page's load, the walls' (slower on a machine without a graphics card) */
const LOAD_MS = Number(process.env.LOAD_MS ?? 60000);
const CASE_S = Number(process.env.CASE_S ?? 150 + WATCH_S);
const SCENE = process.env.SCENE || 'd752c7bd';
const FIX = process.env.FIXTURES || process.env.CACHE || '.cache/m92';
/** the scan's saved courses and their list as the API answers them, from the fixtures (<id>.json or <id>.v<n>.json) */
const TRACKS = new Map((existsSync(FIX) ? readdirSync(FIX) : []).flatMap((f) => { const m = /^([0-9a-f]{8}-[0-9a-f]{8})(?:\.v1)?\.json$/.exec(f); return m && f.startsWith(SCENE) ? [[m[1], JSON.parse(readFileSync(`${FIX}/${f}`, 'utf8'))]] : []; }));
const LIST = existsSync(`${FIX}/list.json`) ? JSON.parse(readFileSync(`${FIX}/list.json`, 'utf8')) : {
    v: 1, sort: 'top', page: 1, pages: 1,
    tracks: [...TRACKS].map(([id, c]) => ({ id, version: 1, title: c.title ?? id, gates: c.gates.length, lengthM: 250, created: c.created, edited: null, creator: { kind: 'generator', name: null }, editor: null, parent: null, origin: null, up: 0, down: 0, broken: 0 }))
};
const LOCAL_HOST = /localhost|127\.0\.0\.1/, LOCAL = LOCAL_HOST.test(base);

/** flown places (scene size 2.297): two by the saved courses' first gates, four in the scan's own open air (m92-gen-fit.ts) */
const PLACES = {
    savedA: [-16.9, 6.7, 19.9], savedB: [-14.2, 6.2, 23.2], open1: [128.3, 33.8, -90.8], open2: [31.8, -17.6, 88.4], open3: [-30.2, -18.5, -90.8], open4: [-23.3, 50.8, 143.5],
    // the review's: a hard high place, two off the scan, two for the editor
    b: [-23.3, 27.8, 109], out150: [220, 40, 20], out: [420, 40, 20], f: [-64.7, 2.6, -28.8], g: [128.3, 28.3, 19.4]
};
/** the first course another author saved here (his reports' address carried a course) */
const SAVED = 'd752c7bd-ca576231';
/** level, distances (null: the level's own), gates asked (null: the default), `add`: by the editor's Add here over a course */
const CASES = {
    'gaps-pro': { at: 'savedA', level: 'pro', gaps: [10, 17] },
    'circle-saved': { at: 'open3', level: 'medium', gaps: [7, 17], saved: true },
    'add-saved': { at: 'open3', level: 'medium', gaps: [7, 17], saved: true, add: true },
    'circle-level': { at: 'open3', level: 'beginner', gaps: null },
    'add-other': { at: 'open2', level: 'pro', gaps: [5, 17], saved: true, add: true, editor: true },
    'high-air': { at: 'open4', level: 'medium', gaps: null },
    'no-level': { at: 'open2', level: 'pro', gaps: [5, 17] }
};
/** S3, the lane's acceptance: at each of the six places the key and the dialog's main button with the level's own, three
 *  distances and 20 gates asked; the editor's Add here of a generated course at three other places over the saved course */
for (const at of ['savedA', 'savedB', 'open1', 'open2', 'open3', 'open4']) {
    CASES[`${at}-key`] = { at, level: 'beginner', gaps: null, enter: true };
    CASES[`${at}-10-17`] = { at, level: 'pro', gaps: [10, 17] };
    CASES[`${at}-7-17`] = { at, level: 'medium', gaps: [7, 17] };
    CASES[`${at}-3-8`] = { at, level: 'pro', gaps: [3, 8] };
    CASES[`${at}-20g`] = { at, level: 'medium', gaps: [10, 17], count: 20 };
}
for (const at of ['open1', 'open4', 'savedB']) CASES[`${at}-add`] = { at, level: 'medium', gaps: null, saved: true, add: true, editor: true };
/** the review of 58caa18b: finding 1 (b), 2 (the editor's line, on a small view too), 3 (off the scan), 4 (a room's guest) */
CASES['b-key'] = { at: 'b', level: 'beginner', gaps: null, enter: true };
for (const at of ['out150', 'out']) CASES[`${at}-key`] = { at, level: 'beginner', gaps: null, enter: true, far: true };
for (const at of ['f', 'g']) CASES[`${at}-edadd`] = { at, level: 'medium', gaps: null, saved: true, add: true, editor: true };
CASES['g-edadd-low'] = { ...CASES['g-edadd'], view: [844, 390] };
CASES['room-key'] = { at: 'savedA', level: 'beginner', gaps: null, enter: true, room: true };
CASES['room-b'] = { at: 'b', level: 'beginner', gaps: null, enter: true, room: true };
CASES['room-10-17'] = { at: 'savedA', level: 'pro', gaps: [10, 17], room: true };
CASES['room-20g'] = { at: 'open1', level: 'medium', gaps: [10, 17], count: 20, room: true };
CASES['room-add'] = { at: 'open1', first: 'savedA', level: 'medium', gaps: null, add: true, room: true };
const FIX_CASES = ['b-key', 'out150-key', 'out-key', 'f-edadd', 'g-edadd', 'g-edadd-low', 'room-key', 'room-b', 'room-10-17', 'room-20g', 'room-add'];
const S1_CASES = ['gaps-pro', 'circle-saved', 'add-saved', 'circle-level', 'add-other', 'high-air', 'no-level'];
/** another scan (SCENE, FIXTURES): where the drone starts, at the scene's own size */
if (SCENE !== 'd752c7bd') {
    for (const k of Object.keys(CASES)) delete CASES[k];
    CASES['start-pro'] = { at: null, level: 'pro', gaps: [10, 17] };
    CASES['start-medium'] = { at: null, level: 'medium', gaps: [7, 17] };
    for (const level of ['beginner', 'medium', 'pro']) CASES[`site-${level}`] = { at: null, level, gaps: null, mouse: true, plain: true };
    // the scan's mass map comes 9 s late (a slow network; a press waits 7 s for it): the planner has had its time without it
    for (const level of ['beginner', 'medium', 'pro']) CASES[`tight-${level}`] = { at: null, level, gaps: null, mouse: true, tight: true };
    CASES['tight-esc'] = { ...CASES['tight-beginner'], escAt: 25 };
    CASES['tight-esc-held'] = { ...CASES['tight-esc'], hold: true };
    CASES['tight-hard'] = { ...CASES['tight-beginner'], hold: true };
    CASES['tight-one'] = { ...CASES['tight-beginner'], cores: 1 };
    for (const level of ['beginner', 'medium', 'pro']) CASES[`late-${level}`] = { ...CASES[`site-${level}`], lateMs: 9000 };
}
// default: the S3 matrix; 's1': the S1 cases (the four reports); else a list
const wanted = !only ? Object.keys(CASES).filter((k) => !S1_CASES.includes(k) && !FIX_CASES.includes(k)) : only === 's1' ? S1_CASES : only === 'fix' ? FIX_CASES : only === 'all' ? Object.keys(CASES) : only === 'site' ? Object.keys(CASES).filter((k) => CASES[k].plain) : only.split(',');
const strange = wanted.filter((n) => !CASES[n.split('#')[0]]);
if (strange.length) { console.error(`no such case: ${strange.join(', ')}`); process.exit(2); }
// the room's own words for a course (rooms/race.ts), read from the sources: the race itself is off in the page
const race = wanted.some((n) => CASES[n.split('#')[0]].room || CASES[n.split('#')[0]].tight) ? await (await import('tsx/esm/api')).tsImport('../../../apps/fly/src/rooms/race.ts', import.meta.url) : null;
const out = { probe: 'm92-gen-accept', base, scene: SCENE, live: !LOCAL, limitS: LIMIT_S, date: new Date().toISOString(), cases: [], blocked: [] };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const READ = () => {
    const g = window.__gsfpv || {}, c = g.course || {};
    let poses = [];
    try { poses = c.gatePoses ? c.gatePoses() : []; } catch { poses = []; }
    const txt = (q) => { const e = document.querySelector(q); return e && !e.hidden ? (e.textContent || '').replace(/\s+/g, ' ').trim() : null; };
    return {
        on: !!c.on, track: c.track ? { id: c.track.id, version: c.track.version } : null, link: c.link,
        gates: c.gates || 0, drawn: c.drawn || 0, seed: c.seed ?? null, id: c.id ?? null, source: c.source ?? null, progress: c.progress ?? null, problem: c.problem ?? null,
        poses: poses.map((q) => q.pos.map((v) => Math.round(v * 100) / 100)), request: c.request ?? null, plan: c.plan ?? null,
        dialog: !!document.querySelector('[data-testid=gen-dialog]'), count: !!document.querySelector('[data-testid=gen-count]'),
        box: txt('[data-testid="gen-noroom"]'), adapted: txt('[data-testid="gen-adapted"]') ?? (c.adapted || null),
        note: txt('[data-testid="gen-progress-note"]'), pct: parseInt(txt('.gen-pct') ?? '', 10), said: txt('[data-testid="gen-progress"]'),
        editor: !!(c.editor && (typeof c.editor === 'function' ? c.editor() : c.editor))
    };
};
/** holds the craft at a flown place, level, each physics step */
const HOLD = (p) => {
    const s = window.__gsfpv.session, d = window.__hold = window.__hold || {};
    d.p = p;
    if (d.on) return true;
    const prev = s.runner.onStep;
    s.runner.onStep = (sim) => { prev?.(sim); const st = sim.s; if (!d.p) return; st[0] = d.p[0]; st[1] = d.p[1]; st[2] = d.p[2]; st[3] = st[4] = st[5] = 0; st[6] = 1; st[7] = st[8] = st[9] = 0; };
    d.on = true;
    return true;
};
/** a text as a person sees it: the element that holds it has a size, lies on the screen whole, nothing covers it, none of it is cut */
const SEEN = (text) => {
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT);
    const all = [];
    for (let e = w.currentNode; e; e = w.nextNode()) if ((e.textContent || '').replace(/\s+/g, ' ').includes(text) && ![...e.children].some((c) => (c.textContent || '').replace(/\s+/g, ' ').includes(text))) all.push(e);
    const rows = all.map((e) => {
        const r = e.getBoundingClientRect(), css = getComputedStyle(e), was = e.style.pointerEvents;
        // a line that lets the mouse through is asked as if it did not
        e.style.pointerEvents = 'auto';
        const at = [[0.5, 0.5], [0.05, 0.2], [0.95, 0.2], [0.05, 0.8], [0.6, 0.8]].map(([x, y]) => document.elementFromPoint(r.left + x * r.width, r.top + y * r.height));
        e.style.pointerEvents = was;
        const over = at.filter((h) => !h || !(h === e || e.contains(h))).map((h) => (h ? `${h.tagName}.${h.className}` : 'nothing'));
        return { where: String(e.className).slice(0, 60), w: Math.round(r.width), h: Math.round(r.height), px: parseFloat(css.fontSize), over, cut: css.overflow !== 'visible' && e.scrollHeight > e.clientHeight + 1, inside: r.width > 0 && r.height > 0 && r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1, visible: css.visibility !== 'hidden' && Number(css.opacity) > 0.5 };
    });
    const good = rows.find((x) => x.inside && x.visible && !x.over.length && !x.cut && x.px >= 16);
    return { seen: !!good, ...(good ?? rows[0] ?? { where: 'no element holds it' }) };
};
async function seen(page, text, ms) {
    const t0 = Date.now();
    for (;;) {
        const r = await page.evaluate(SEEN, text);
        if (r.seen || Date.now() - t0 > ms) return r;
        await sleep(200);
    }
}
/** the step a progress line names, without its times: 'finding the free space' */
const stepOf = (line) => (line ? line.replace(/^[^:]*:\s*/, '').split(',')[0].replace(/\d+/g, '#').trim() : null);

async function poll(page, ms, ok) {
    const t0 = Date.now();
    for (;;) {
        const s = await page.evaluate(READ);
        if (ok(s) || Date.now() - t0 > ms) return { ...s, ms: Date.now() - t0 };
        await sleep(200);
    }
}
const click = async (page, act) => {
    const b = page.locator(`[data-testid=gen-dialog] [data-action="${act}"]`);
    if (!(await b.count())) return false;
    await b.first().click();
    await sleep(150);
    return true;
};
const type = async (page, id, v) => {
    if (!(await page.locator(`[data-testid=${id}]`).count())) return false;
    await page.click(`[data-testid=${id}]`, { clickCount: 3 });
    await page.keyboard.type(String(v));
    return true;
};

/** each case has its own browser: tabs of one headless browser share the frames and starve each other */
async function runCase(name) {
    let bound = null;
    const browser = await chromium.launch({ ...pickBrowser({ expected: chromium.executablePath() }).launch, headless: true });
    const C = CASES[name.split('#')[0]], res = { name, ...C, pass: false, why: [], errors: [] };
    const viewport = { width: C.view?.[0] ?? 1536, height: C.view?.[1] ?? 730 };
    const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1.25 });
    try {
        // a page that stops answering (79a57eff ran out of memory in Add here) ends the case, never the probe's wait
        const frozen = new Promise((_, no) => { bound = setTimeout(() => no(new Error(`the page stopped answering: no end after ${CASE_S} s`)), (CASE_S + (C.room ? 240 : C.tight ? 700 : 0)) * 1000); });
        await Promise.race([frozen, (async () => {
        await ctx.route('**/*', (route) => {
            const r = route.request(), u = new URL(r.url());
            if (!['GET', 'HEAD', 'OPTIONS'].includes(r.method()) || /google-analytics|googletagmanager|doubleclick/.test(u.host)) {
                out.blocked.push(`${r.method()} ${u.pathname}`.slice(0, 100));
                return route.abort();
            }
            if (LOCAL && u.pathname === '/api/tracks') return route.fulfill({ json: u.searchParams.get('scene') === SCENE ? LIST : { v: 1, sort: 'top', page: 1, pages: 1, tracks: [] } });
            const m = LOCAL ? /^\/api\/tracks\/([0-9a-z-]+)\/v\d+$/.exec(u.pathname) : null;
            if (m && TRACKS.has(m[1])) return route.fulfill({ json: TRACKS.get(m[1]) });
            if (LOCAL && u.pathname === '/api/catalog' && existsSync(`${FIX}/catalog.json`)) return route.fulfill({ contentType: 'application/json', body: readFileSync(`${FIX}/catalog.json`, 'utf8') });
            // from the dialog's opening on (the map's read starts there), the scan's own files only
            if (res.held !== undefined && /\.(webp|json)$/.test(u.pathname) && !LOCAL_HOST.test(u.host)) {
                const left = res.held + C.lateMs - Date.now();
                res.lateFiles = (res.lateFiles ?? 0) + 1;
                if (left > 0) return void setTimeout(() => route.continue().catch(() => undefined), left);
            }
            return route.continue();
        });
        const open = async (query) => {
            const p = await ctx.newPage();
            p.on('pageerror', (e) => res.errors.push(String(e.message).slice(0, 160)));
            await p.goto(`${base}/fly/?scene=${SCENE}&nowarn=1&set.input.howToFly=false&set.input.play=easy${C.at ? '&sz=2.297' : ''}${query}${RENDER ? '' : '&render=off'}`, { waitUntil: 'load', timeout: LOAD_MS });
            await p.waitForFunction(() => ['ready', 'error'].includes(window.__gsfpv && window.__gsfpv.status), null, { timeout: LOAD_MS, polling: 250 });
            if (await p.waitForSelector('.screen.radio [data-action=radio-keyboard]', { timeout: 4000 }).then(() => true, () => false)) await p.locator('[data-action=radio-keyboard]').click();
            await p.waitForFunction(() => !!(window.__gsfpv.session && window.__gsfpv.session.collision), null, { timeout: LOAD_MS, polling: 250 });
            return p;
        };
        if (C.cores) await ctx.addInitScript((n) => Object.defineProperty(Navigator.prototype, 'hardwareConcurrency', { get: () => n }), C.cores);
        // a course worker's courses never reach the page while __withhold is set: the hard end, whatever the machine finds
        if (C.hold) await ctx.addInitScript(() => {
            window.__withhold = true;
            const own = Object.getOwnPropertyDescriptor(Worker.prototype, 'onmessage');
            const laid = (m) => m && ((m.t === 'planned' && m.part.course) || ((m.t === 'grew' || m.t === 'early') && m.answer.ok) || (m.t === 'track' && m.track));
            Object.defineProperty(Worker.prototype, 'onmessage', { configurable: true, get() { return own.get.call(this); }, set(f) { own.set.call(this, f && ((e) => { if (!(window.__withhold && laid(e.data))) f.call(this, e); })); } });
        });
        const page = await open(`${C.saved ? `&course=${SAVED}` : ''}&set.course.level=${C.level}`);
        res.size = await page.evaluate(() => { const t = window.__gsfpv.session.transform; return { s: t.s, t: [...t.t] }; });
        // the scene's own course (the author's default or the first saved one) settles before the drone goes to its place
        const s0 = await poll(page, C.saved ? 30000 : 1000, (s) => s.gates > 0 && !s.progress);
        res.shown = { gates: s0.gates, source: s0.source };
        await page.mouse.click(viewport.width / 2, viewport.height * 0.6);
        if (C.tight) return await runTight(name, C, res, page, open);
        // the places are flown metres in the frame of report R-20261221-0002: carried into the page's own offset
        const off = [-36.425, -3.163, -3.751], k = res.size.s / 2.297, p = PLACES[C.at];
        const flownAt = (q) => q.map((v, i) => (v - off[i]) * k + res.size.t[i]);
        if (C.first) {
            // the pilot's own first course, laid by the key at another place (Add here is asked over it)
            await page.evaluate(HOLD, flownAt(PLACES[C.first]));
            await sleep(600);
            await page.keyboard.press('Shift+KeyG');
            await poll(page, 4000, (s) => s.dialog);
            await page.keyboard.press('Enter');
            const f = await poll(page, 25000, (s) => s.gates > 0 && !s.progress);
            res.first = { gates: f.gates, link: f.link };
            await sleep(1500);
        }
        if (p) await page.evaluate(HOLD, flownAt(p));
        await sleep(600);
        if (C.add && s0.gates === 0 && !res.first?.gates) res.why.push('no course to add to');
        if (C.editor) {
            await page.keyboard.press('Shift+KeyB');
            await sleep(1500);
        }
        const before = await page.evaluate(READ);
        if (C.lateMs) res.held = Date.now();
        if (C.editor) {
            // the editor's own way: its Course menu, Generate (the question about unsaved changes answered yes)
            for (const q of ['[data-top="course"]', '.ce-menu [data-item="generate"]', '.life-ask [data-ask="yes"]'])
                await page.locator(q).first().click({ timeout: 4000 }).catch((e) => res.errors.push(`${q}: ${String(e.message).slice(0, 60)}`));
            await sleep(400);
            res.editorOpen = before.editor;
        } else await page.keyboard.press('Shift+KeyG');
        const d = await poll(page, 4000, (s) => s.dialog);
        if (!d.dialog) res.why.push('no dialog');
        // the key's case leaves the dialog as it opens (Here; Enter on a focused button presses that button, by design)
        res.where = C.enter || C.mouse ? true : await click(page, C.add ? 'gen-where-add' : 'gen-where-here');
        if (C.gaps) { await type(page, 'gen-gap-min', C.gaps[0]); await type(page, 'gen-gap-max', C.gaps[1]); }
        if (C.count) res.countField = await type(page, 'gen-count', C.count);
        // the key's case builds with Enter (the dialog's own key), every other with the mouse on the main button
        if (C.enter) await page.keyboard.press('Enter');
        else await click(page, 'gen-build');
        const t0 = Date.now(), steps = [];
        let s;
        for (;;) {
            s = await page.evaluate(READ);
            const st = stepOf(s.progress);
            if (st && steps[steps.length - 1] !== st) steps.push(st);
            const fresh = s.gates > 0 && !s.progress && JSON.stringify(s.poses) !== JSON.stringify(before.poses);
            if (fresh) res.seenAt = Date.now() - t0;
            if (fresh || (s.box && s.box !== before.box) || (s.problem && s.problem !== before.problem) || Date.now() - t0 > WATCH_S * 1000) { res.course = fresh; break; }
            await sleep(200);
        }
        res.seconds = Math.round((Date.now() - t0) / 100) / 10;
        res.steps = steps;
        res.returns = steps.length - new Set(steps).size;
        Object.assign(res, { gates: s.gates, before: before.gates, box: s.box, problem: s.problem, adapted: s.adapted, request: s.request, plan: s.plan && { ok: s.plan.ok, reason: s.plan.reason ?? null, changed: s.plan.changed ?? null, near: s.plan.near ?? null } });
        // read at once, before anything else: the line as it stands on the screen
        if (res.course && s.adapted) {
            res.line = await seen(page, s.adapted, 3000);
            if (!res.line.seen) res.why.push(`the line is not on the screen: ${JSON.stringify(res.line)}`.slice(0, 260));
            else if (SHOT && name === wanted[0]) await page.screenshot({ path: SHOT });
            if (res.line.seen && C.editor) {
                // the pilot's hand is on the mouse already: a click into the scene does not take the line away unread
                await page.mouse.click(viewport.width * 0.4, viewport.height * 0.8);
                await sleep(4500);
                if (!(await page.evaluate(SEEN, s.adapted)).seen) res.why.push('the editor\'s line went away unread');
            }
        }
        if (C.far) {
            // no course can stand here: the box says how far the nearest place is, and its one button flies there and builds
            const near = s.plan && s.plan.near;
            res.far = { near: near ?? null, nearM: s.plan && s.plan.nearM };
            if (res.course) res.why.push('a course off the scan');
            else if (!near) res.why.push('no offer to fly to a place with room');
            else {
                const box = await seen(page, String(s.plan.nearM), 1500);
                if (!box.seen) res.why.push(`the offer is not on the screen: ${JSON.stringify(box)}`.slice(0, 200));
                // the drone is let go: the button places it
                await page.evaluate(() => { window.__hold.p = null; });
                const t1 = Date.now();
                await page.locator('[data-action=gen-noroom-grow]').click({ timeout: 4000 });
                const g = await poll(page, 40000, (x) => (x.gates > 0 && !x.progress && x.poses.length > 0) || (x.box && Date.now() - t1 > 2000 && !x.progress));
                Object.assign(res.far, { gates: g.gates, seconds: Math.round((Date.now() - t1) / 100) / 10, box: g.box, adapted: g.adapted });
                if (!(g.gates >= 4)) res.why.push('the button laid no course there');
                if (res.far.seconds > LIMIT_S) res.why.push(`the button took over ${LIMIT_S} s`);
            }
        } else if (!res.course) res.why.push('no course on the screen');
        // no press ends with fewer gates than it had found, nor under the least of a course
        const found = Math.max(0, ...((s.plan && s.plan.tries) || []).map((x) => (x.how === 'grow' && Number(x.got)) || 0));
        // (a plain ask: the planner's course of the level's least gates or more is the one the site lays, whatever was grown)
        const planned = C.gaps || C.count || (s.request && s.request.generation) !== 4 ? 0 : s.gates;
        if (res.course && !C.add && s.gates < Math.max(4, planned >= 5 ? 0 : found)) res.why.push(`${s.gates} gates where ${found} were found`);
        if (s.plan && s.plan.tries) res.tries = s.plan.tries.map((x) => `${x.how} ${x.gaps ? `${x.gaps.minM}-${x.gaps.maxM}` : ''} ${x.got} ${x.ms}ms`);
        if (res.seconds > LIMIT_S) res.why.push(`took over ${LIMIT_S} s`);
        if (res.returns > 0) res.why.push(`the progress line went back ${res.returns} times`);
        if (C.count && !res.countField) res.why.push('no field for the number of gates');
        if (C.add && res.course && s.gates <= before.gates) res.why.push('nothing was added');
        const made = C.add ? s.gates - before.gates : s.gates;
        if (res.course && C.count && made !== C.count && !s.adapted) res.why.push('changed without a line');
        if (res.course && s.plan && s.plan.changed && !s.adapted) res.why.push('adapted without a line');
        // measured here, not taken from the page's word: gate to gate as the course lies, against the distances asked
        const legs = s.poses.slice(1).map((q, i) => Math.hypot(...q.map((v, k) => v - s.poses[i][k])));
        res.legs = legs.length ? [Math.min(...legs), Math.max(...legs)].map((v) => Math.round(v * 100) / 100) : null;
        if (res.course && !C.add && C.gaps && res.legs && (res.legs[0] < C.gaps[0] - 0.6 || res.legs[1] > C.gaps[1] + 0.6) && !s.adapted) res.why.push(`gates ${res.legs.join(' to ')} m apart without a line`);
        // by the drone, the height counted (a course on the roof 30 m over the drone is not here), or said with its distance
        if (p && res.course) {
            const old = new Set(before.poses.map((q) => q.join())), place = p.map((v, i) => (v - off[i]) * k + res.size.t[i]);
            const fresh = C.add ? s.poses.filter((q) => !old.has(q.join())) : s.poses.slice(0, 1);
            res.awayM = Math.round(Math.min(...fresh.map((q) => Math.hypot(...q.map((v, i) => v - place[i])))) * 10) / 10;
            if (res.awayM > 14 && !(s.plan && s.plan.changed && s.plan.changed.movedM && s.adapted)) res.why.push(`the nearest new gate is ${res.awayM} m from the drone without a line`);
        }
        // Add here keeps every gate the course had
        const has = new Set(s.poses.map((q) => q.join()));
        if (res.course && C.add && !before.poses.every((q) => has.has(q.join()))) res.why.push('a kept gate moved');
        if (SHOT && name === wanted[0] && !res.line) await page.screenshot({ path: SHOT });
        if (C.plain && res.course && s.request) {
            // the site's course for the same request: the planner's link, without a mark of a cut and without this lane's grown course
            const { seed, level, anchor, forbid } = s.request;
            const id = `g4.${(seed >>> 0).toString(36)}.${level[0]}c.${anchor.join('.')}.${forbid === 'mass' ? 'm2' : 'n'}`;
            if (C.lateMs && forbid !== 'none') res.why.push('the map was not late: the case proves nothing');
            delete res.held;
            await page.close();
            const t1 = Date.now(), site = await open(`&course=${id}&set.course.level=${level}`);
            const g = await poll(site, 180000, (x) => (x.gates > 0 && !x.progress) || x.problem || x.box);
            const far = g.poses.slice(1).map((q, i) => Math.hypot(...q.map((v, k) => v - g.poses[i][k])));
            // how long its planner took: from the page's own first progress line of the making to its course (the page's load is not counted)
            res.site = { id, gates: g.gates, seconds: Math.round(g.ms / 100) / 10, openS: Math.round((Date.now() - t1) / 100) / 10, legs: far.length ? [Math.min(...far), Math.max(...far)].map((v) => Math.round(v * 100) / 100) : null, same: JSON.stringify(g.poses) === JSON.stringify(s.poses) };
            const judged = g.gates > 0 && res.site.seconds <= WORK_S;
            if (!(g.gates > 0)) res.why.push(`the site's course did not come: ${g.problem ?? g.box ?? 'no end'}`);
            if (judged && s.gates < g.gates - 1) res.why.push(`${s.gates} gates where the site lays ${g.gates}`);
            if (judged && res.legs && res.legs[0] < 0.8 * res.site.legs[0]) res.why.push(`gates ${res.legs[0]} m apart where the site's are ${res.site.legs[0]}`);
        }
        if (C.room && res.course) {
            // what the room is told of the host's course (rooms/race.ts on the page's own hook) and what a guest's page builds of it
            const id = race.courseFor({ on: s.on, source: s.source, track: s.track, seed: s.seed, request: s.request ?? undefined, ...(s.link !== undefined ? { link: s.link } : {}) }, [], 0);
            const ref = race.parseCourse(id);
            res.room = { id, link: s.link ?? null, host: s.gates };
            // a course no room id can name (longer than the room service takes) is not given another one's
            if (C.add && s.link && s.link.length > 64) { if (ref && ref.kind === 'request') res.why.push('a room names a part for the whole course'); }
            else if (!ref) res.why.push(`the guest's page knows no course ${id}`);
            else {
                await page.close();
                const guest = await open(`&set.course.level=${C.level === 'pro' ? 'medium' : 'pro'}`);
                await sleep(1500);
                await guest.evaluate((c) => window.__gsfpv.course.adopt(c), race.adoptOf(ref));
                const g = await poll(guest, 180000, (x) => (x.gates > 0 && !x.progress && x.gates >= s.gates) || x.problem || x.box);
                res.room.guest = g.gates;
                res.room.same = JSON.stringify(g.poses) === JSON.stringify(s.poses);
                if (!res.room.same) res.why.push(`the guest has another course: ${g.gates} gates, the host ${s.gates} (${g.problem ?? g.box ?? ''})`);
            }
        }
        })()]);
    } catch (e) {
        res.why.push(String((e && e.message) || e).slice(0, 200));
    } finally {
        clearTimeout(bound);
        await Promise.race([browser.close().catch(() => undefined), sleep(10000)]);
    }
    res.pass = res.why.length === 0;
    out.cases.push(res);
    writeFileSync(outFile, JSON.stringify(out, null, 1));
    console.log(`${name} ${res.pass ? 'PASS' : 'FAIL'} ${res.seconds ?? '-'} s gates ${res.gates ?? '-'} returns ${res.returns ?? '-'} ${JSON.stringify({ why: res.why, box: res.box, problem: res.problem, adapted: res.adapted, far: res.far, room: res.room, site: res.site, legs: C.plain ? res.legs : undefined, line: res.line && res.line.where, errors: res.errors }).slice(0, 620)}`);
}

/** the course workers of a page that still run (course/worker.ts; not the walls', not the map's reader) */
const courseWorkers = (page) => page.workers().filter((w) => /\/worker-[\w-]+\.js/.test(w.url())).length;
/** a press is made by the mouse, and watched until `end(s, seconds)`: what the box said on the way */
async function pressTight(page, end) {
    const before = await page.evaluate(READ);
    await page.keyboard.press('Shift+KeyG');
    await poll(page, 4000, (s) => s.dialog);
    await click(page, 'gen-build');
    const t0 = Date.now(), r = { back: 0, stillS: 0, note: null, noteAt: null };
    let pct = 0, said = null, saidAt = t0;
    for (;;) {
        const s = await page.evaluate(READ), t = (Date.now() - t0) / 1000;
        if (s.pct < pct) r.back++;
        if (s.pct > pct) pct = s.pct;
        if (s.said !== said) { said = s.said; saidAt = Date.now(); } else if (s.said) r.stillS = Math.max(r.stillS, (Date.now() - saidAt) / 1000);
        if (s.note && !r.note) Object.assign(r, { note: s.note, noteAt: Math.round(t * 10) / 10, noteSeen: await page.evaluate(SEEN, s.note) });
        const fresh = s.gates > 0 && !s.progress && JSON.stringify(s.poses) !== JSON.stringify(before.poses);
        const over = fresh || (!s.progress && t > 1 && !!(s.box || s.problem));
        if (over || end(s, t)) return { ...r, s, fresh, over, seconds: Math.round(t * 10) / 10, stillS: Math.round(r.stillS * 10) / 10 };
        await sleep(200);
    }
}
/** what every longer press is held to; `res.why` gets what is wrong */
function judgeTight(res, r) {
    if (r.back) res.why.push(`the percent went back ${r.back} times`);
    if (r.stillS > 3) res.why.push(`the box stood still for ${r.stillS} s`);
    if (r.seconds > 18 && !r.note) res.why.push('past its limit the box does not say that it goes on');
    if (r.note && !r.noteSeen.seen) res.why.push(`the note is not on the screen: ${JSON.stringify(r.noteSeen)}`.slice(0, 200));
    if (r.note && !/minute/.test(r.note)) res.why.push(`the note: ${r.note}`);
}
async function runTight(name, C, res, page, open) {
    if (C.escAt) {
        res.presses = [];
        for (let i = 0; i < 14; i++) {
            const r = await pressTight(page, (s, t) => t >= C.escAt);
            res.presses.push({ seconds: r.seconds, gates: r.s.gates });
            judgeTight(res, r);
            if (r.over) { await sleep(500); continue; }
            const before = JSON.stringify(r.s.poses);
            res.running = courseWorkers(page);
            // from here on a course that still came would reach the page
            if (C.hold) await page.evaluate(() => { window.__withhold = false; });
            await page.keyboard.press('Escape');
            await sleep(3000);
            res.left = courseWorkers(page);
            const late = await poll(page, 40000, (s) => JSON.stringify(s.poses) !== before || !!s.progress || !!s.box);
            Object.assign(res, { seconds: r.seconds, note: r.note, problem: late.problem, came: late.ms < 40000 });
            if (!res.running) res.why.push('no course worker ran at Escape: the count proves nothing');
            if (res.left) res.why.push(`${res.left} course workers stayed 3 s after Escape`);
            if (res.came) res.why.push('something came after Escape');
            if (late.problem !== 'cancelled') res.why.push(`the page says ${late.problem}`);
            const again = await pressTight(page, (s, t) => t > HARD_S + 5);
            res.again = { gates: again.s.gates, seconds: again.seconds };
            if (!again.fresh) res.why.push('the next press laid no course');
            return;
        }
        return void res.why.push(`no press ran for ${C.escAt} s`);
    }
    const r = await pressTight(page, (s, t) => t > HARD_S + 5);
    Object.assign(res, { seconds: r.seconds, gates: r.s.gates, note: r.note, noteAt: r.noteAt, stillS: r.stillS, box: r.s.box, problem: r.s.problem, adapted: r.s.adapted, by: r.s.request?.generation, link: r.s.link, tries: r.s.plan?.tries?.length });
    judgeTight(res, r);
    if (r.seconds > HARD_S) res.why.push(`took over ${HARD_S} s`);
    if (C.hold) {
        if (r.fresh) return void res.why.push('a course came although the workers\' were withheld');
        res.left = courseWorkers(page);
        if (res.left) res.why.push(`${res.left} course workers stayed after the hard end`);
        if (r.seconds < 55) res.why.push('the press ended before its hard end');
        if (!/seconds/.test(r.s.box ?? '') || /fits/.test(r.s.box ?? '')) res.why.push(`the box: ${r.s.box}`);
        res.boxSeen = await seen(page, 'No course was found here', 1500);
        if (!res.boxSeen.seen) res.why.push('the box is not on the screen');
        res.buttons = await page.locator('[data-testid=gen-noroom] button').allTextContents();
        await page.evaluate(() => { window.__withhold = false; });
        await page.locator('[data-action=gen-noroom-grow]').click({ timeout: 4000 });
        const g = await poll(page, (HARD_S + 5) * 1000, (s) => (s.gates > 0 && !s.progress) || !!s.box);
        res.again = { gates: g.gates, seconds: Math.round(g.ms / 100) / 10 };
        if (!(g.gates >= 4)) res.why.push('the box\'s button laid no course');
        return;
    }
    if (!r.fresh) return void res.why.push('no course on the screen');
    if (r.s.gates < 4) res.why.push(`${r.s.gates} gates`);
    if (r.seconds > LIMIT_S && !C.noMate) {
        // laid past the limit: the very same course from its link, and at a room's guest
        const same = async (p) => { const g = await poll(p, 180000, (x) => (x.gates > 0 && !x.progress) || x.problem || x.box); return JSON.stringify(g.poses) === JSON.stringify(r.s.poses); };
        const id = race.courseFor({ on: r.s.on, source: r.s.source, track: r.s.track, seed: r.s.seed, request: r.s.request ?? undefined, ...(r.s.link !== undefined ? { link: r.s.link } : {}) }, [], 0), ref = race.parseCourse(id);
        await page.close();
        const byLink = await open(`&course=${r.s.link}`);
        res.sameByLink = await same(byLink);
        await byLink.close();
        const guest = await open('&set.course.level=pro');
        await sleep(1500);
        if (ref) await guest.evaluate((c) => window.__gsfpv.course.adopt(c), race.adoptOf(ref));
        res.sameAtGuest = !!ref && await same(guest);
        if (!res.sameByLink || !res.sameAtGuest) res.why.push(`another course: by the link ${res.sameByLink}, at the guest ${res.sameAtGuest}`);
    }
}

const queue = [...wanted];
await Promise.all(Array.from({ length: JOBS }, async () => { for (let n = queue.shift(); n; n = queue.shift()) await runCase(n); }));
out.pass = out.cases.length === wanted.length && out.cases.every((c) => c.pass);
writeFileSync(outFile, JSON.stringify(out, null, 1));
console.log(JSON.stringify({ base, pass: out.pass, passed: out.cases.filter((c) => c.pass).length, of: wanted.length }));
process.exit(out.pass ? 0 : 1);
