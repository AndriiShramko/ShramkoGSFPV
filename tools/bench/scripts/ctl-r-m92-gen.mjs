// Independent review probe of lane m92-gen: my own places, four languages, the mouse at 1536x730 x1.25.
// Run with tsx from a clone: npx tsx rv-probe.mjs <repo> <http://localhost:port> <out.json> <case,case|all>   env JOBS, WATCH_S, FIX
import { createRequire } from 'node:module';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { gunzipSync } from 'node:zlib';
const [repo, dist, outFile, only] = process.argv.slice(2);
const server = spawn(process.execPath, [`${repo}/tools/bench/scripts/serve-csp.mjs`, dist, '8791'], { stdio: 'ignore' });
process.on('exit', () => server.kill());
const site = 'http://localhost:8791';
for (let i = 0; i < 80 && !(await fetch(`${site}/en/fly/`).then((r) => r.ok, () => false)); i++) await new Promise((r) => setTimeout(r, 500));
const require = createRequire(`${repo}/tools/bench/package.json`);
const { chromium } = require('playwright');
const { pickBrowser } = await import(pathToFileURL(`${repo}/tools/bench/src/chrome.mjs`));
const race = await import(pathToFileURL(`${repo}/apps/fly/src/rooms/race.ts`));
const JOBS = Number(process.env.JOBS ?? 4), WATCH = Number(process.env.WATCH_S ?? 45), FIX = process.env.CACHE;
const fixOf = (id) => [`${FIX}/${id}.json`, `${FIX}/${id}.v1.json`].find((f) => existsSync(f));
const SCENE = 'd752c7bd';
const SAVED = 'd752c7bd-ca576231';
const P = { a: [45.6, -12.1, -42.6], b: [-23.3, 27.8, 109], c: [-154.3, 1.2, 5.7], d: [38.7, -9.4, 12.6], e: [11.1, -7.1, -118.4],
    f: [-64.7, 2.6, -28.8], g: [128.3, 28.3, 19.4], h: [52.5, 3, 67.7], out: [420, 40, 20] };
const LANG = { a: 'en', b: 'es', c: 'pl', d: 'ru', e: 'en', f: 'es', g: 'pl', h: 'ru', out: 'ru' };
const CASES = {};
for (const at of ['a', 'b', 'c', 'd', 'e']) {
    CASES[`${at}-key`] = { at, enter: true };
    CASES[`${at}-10-17`] = { at, level: 'pro', gaps: [10, 17] };
    CASES[`${at}-7-17`] = { at, level: 'medium', gaps: [7, 17] };
    CASES[`${at}-15-30`] = { at, level: 'medium', gaps: [15, 30] };
    CASES[`${at}-20g`] = { at, level: 'medium', count: 20 };
}
for (const n of ['d-key', 'c-10-17', 'd-20g', 'e-7-17']) Object.assign(CASES[n], { room: true, link: true });
CASES['d-20g'].report = true;
for (const at of ['f', 'g', 'h']) CASES[`${at}-edadd`] = { at, first: 'd', level: 'medium', add: true, editor: true };
CASES['h-saved-add'] = { at: 'h', level: 'medium', gaps: [7, 17], add: true, saved: true };
CASES['f-saved-here'] = { at: 'f', level: 'medium', gaps: [7, 17], saved: true };
CASES['c-5-17'] = { at: 'c', level: 'pro', gaps: [5, 17] };
CASES['out-key'] = { at: 'out', enter: true, far: true };
for (const at of ['f', 'g', 'h']) CASES[`${at}-linkadd`] = { at, level: 'medium', add: true, course: 'g5.72nvgx.bc.75.-6.16.m2.d1-5.c5' };
CASES['g-linkadd2'] = { at: 'g', level: 'medium', add: true, course: 'g5.gwjs7f.bc.75.-6.16.m2.d5-21.c5' };
P.out150 = [220, 40, 20]; P.sky = [38.7, 130, 12.6]; LANG.out150 = 'en'; LANG.sky = 'en';
CASES['out150-key'] = { at: 'out150', enter: true, far: true }; CASES['sky-key'] = { at: 'sky', enter: true, far: true };
// second check: places of my own drawn at random over the scan (free air), the default scene's own start, small views
Object.assign(P, JSON.parse(readFileSync(new URL('./ctl-places.json', import.meta.url), 'utf8')));
Object.assign(LANG, { r1: 'ru', r2: 'pl', r3: 'es', r4: 'en', r5: 'ru', r6: 'pl' });
for (const at of ['r1', 'r2', 'r3', 'r4', 'r5', 'r6']) {
    CASES[`${at}-key`] = { at, enter: true };
    CASES[`${at}-10-17`] = { at, level: 'pro', gaps: [10, 17] };
    CASES[`${at}-7-17`] = { at, level: 'medium', gaps: [7, 17] };
    CASES[`${at}-15-30`] = { at, level: 'medium', gaps: [15, 30] };
    CASES[`${at}-20g`] = { at, level: 'medium', count: 20 };
    CASES[`${at}-edadd`] = { at, first: 'd', level: 'medium', add: true, editor: true };
}
for (const n of ['r1-key', 'r2-10-17', 'r3-20g', 'r4-7-17']) Object.assign(CASES[n], { room: true, link: true });
for (const l of ['beginner', 'medium', 'pro']) CASES[`home-${l}`] = { at: 'home', scene: '39e63ce9', enter: true, level: l, home: true };
// third check: new places (ctl-press3.ts drew them), two scans at their own start by the mouse, Escape, one core, a late map
Object.assign(LANG, { s1: 'en', s2: 'pl', s3: 'ru', s4: 'es', s5: 'ru', s6: 'pl' });
for (const at of ['s1', 's2', 's3', 's4', 's5', 's6']) {
    CASES[`${at}-key`] = { at, enter: true, room: true, link: true };
    CASES[`${at}-10-17`] = { at, level: 'pro', gaps: [10, 17], room: true, link: true };
    CASES[`${at}-7-17`] = { at, level: 'medium', gaps: [7, 17] };
    CASES[`${at}-15-30`] = { at, level: 'medium', gaps: [15, 30] };
    CASES[`${at}-20g`] = { at, level: 'medium', count: 20 };
    CASES[`${at}-add`] = { at, first: 'd', level: 'medium', add: true };
    CASES[`${at}-edadd`] = { at, first: 'd', level: 'medium', add: true, editor: true };
}
for (const [n, scene] of [['m39', '39e63ce9'], ['m7a', '7a475d38'], ['md1', 'd10c5638']]) for (const level of ['beginner', 'medium', 'pro']) {
    CASES[`${n}-${level}`] = { at: 'home', scene, level, home: true, room: true, link: true };
    CASES[`${n}-${level}-late`] = { at: 'home', scene, level, home: true, lateMs: 9000 };
    CASES[`${n}-${level}-one`] = { at: 'home', scene, level, home: true, cores: 1 };
    CASES[`${n}-${level}-esc`] = { at: 'home', scene, level, home: true, esc: 2500 };
    CASES[`${n}-${level}-esc0`] = { at: 'home', scene, level, home: true, esc: 700, lateMs: 9000 };
}
for (const [n, scene] of [['p7a', '7a475d38'], ['pab', 'ab5efa0e'], ['pb1', 'b11e45d1']]) for (const level of ['beginner', 'medium', 'pro']) CASES[`${n}-${level}`] = { at: 'home', scene, level, home: true };
// a course by its link: old:<scene>:<link>
for (const n of only.split(',')) if (n.startsWith('old:')) CASES[n] = { at: 'home', scene: n.split(':')[1], old: n.split(':')[2] };
const names = only === 'all' ? Object.keys(CASES) : only.split(',');
const out = { site, date: new Date().toISOString(), cases: [] };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const READ = () => {
    const c = (window.__gsfpv || {}).course || {};
    let poses = []; try { poses = c.gatePoses ? c.gatePoses() : []; } catch { poses = []; }
    const e = document.querySelector('[data-testid="gen-noroom"]');
    return { gates: c.gates || 0, on: c.on, source: c.source, link: c.link, seed: c.seed ?? null, track: c.track ? { id: c.track.id, version: c.track.version } : null, request: c.request ?? null, progress: c.progress ?? null, problem: c.problem ?? null,
        adapted: c.adapted ?? null, plan: c.plan ?? null, poses: poses.map((q) => q.pos.map((v) => Math.round(v * 100) / 100)), box: e && !e.hidden ? e.textContent : null, dialog: !!document.querySelector('[data-testid=gen-dialog]'), url: new URL(location.href).searchParams.get('course') };
};
const HOLD = (p) => {
    const s = window.__gsfpv.session, d = (window.__hold = window.__hold || {}); d.p = p; if (d.on) return;
    const prev = s.runner.onStep;
    s.runner.onStep = (sim) => { prev?.(sim); const st = sim.s; if (!d.p) return; st[0] = d.p[0]; st[1] = d.p[1]; st[2] = d.p[2]; st[3] = st[4] = st[5] = 0; st[6] = 1; st[7] = st[8] = st[9] = 0; };
    d.on = true;
};
/** the line as a person sees it: on the screen, its size, nothing of it cut */
const SEEN = (text) => {
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT); let best = null;
    for (let e = w.currentNode; e; e = w.nextNode()) if ((e.textContent || '').includes(text)) best = e;
    if (!best) return null;
    const r = best.getBoundingClientRect(), s = getComputedStyle(best);
    return { on: r.width > 0 && r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth && s.visibility !== 'hidden', px: s.fontSize, w: Math.round(r.width), h: Math.round(r.height), text: best.textContent.slice(0, 330) };
};
async function open(browser, lang, query, posts, scene = SCENE, C = {}) {
    const ctx = await browser.newContext({ viewport: { width: 1536, height: 730 }, deviceScaleFactor: 1.25 });
    await ctx.route('**/*', (route) => {
        const r = route.request(), u = new URL(r.url());
        if (/google-analytics|googletagmanager|doubleclick/.test(u.host)) return route.abort();
        if (!['GET', 'HEAD', 'OPTIONS'].includes(r.method())) { posts.push({ path: u.pathname, body: r.postDataBuffer(), gz: /gzip/.test(r.headers()['content-encoding'] || '') }); return route.abort(); }
        if (u.pathname === '/api/tracks') { const one = (id) => { const c = JSON.parse(readFileSync(fixOf(id), 'utf8')); return { id, version: 1, title: c.title ?? id, gates: c.gates.length, lengthM: 250, created: c.created, edited: null, creator: { kind: 'generator', name: null }, editor: null, parent: null, origin: null, up: 0, down: 0, broken: 0 }; }; return route.fulfill({ json: { v: 1, sort: 'top', page: 1, pages: 1, tracks: u.searchParams.get('scene') === SCENE ? ['d752c7bd-ca576231', 'd752c7bd-82adfc8d'].filter(fixOf).map(one) : [] } }); }
        if (u.pathname === '/api/catalog' && existsSync(`${FIX}/catalog.json`)) return route.fulfill({ contentType: 'application/json', body: readFileSync(`${FIX}/catalog.json`, 'utf8') });
        const m = /^\/api\/tracks\/([0-9a-z-]+)\/v\d+$/.exec(u.pathname);
        if (m && fixOf(m[1])) return route.fulfill({ json: JSON.parse(readFileSync(fixOf(m[1]), 'utf8')) });
        if (C.held !== undefined && /\.(webp|json)$/.test(u.pathname) && !/localhost/.test(u.host)) { C.lateFiles = (C.lateFiles ?? 0) + 1; const left = C.held + C.lateMs - Date.now(); if (left > 0) return void setTimeout(() => route.continue().catch(() => undefined), left); }
        return route.continue();
    });
    if (C.cores) await ctx.addInitScript((n) => Object.defineProperty(Navigator.prototype, 'hardwareConcurrency', { get: () => n }), C.cores);
    const page = await ctx.newPage();
    page.on('worker', (w) => { const u = w.url(); C.started = (C.started ?? 0) + 1; C.live = (C.live ?? 0) + 1; C.most = Math.max(C.most ?? 0, C.live); (C.urls ??= new Set()).add(u.replace(/^.*\//, '')); const n = u.replace(/^.*\//, '').replace(/-[\w-]{8}\.js$/, ''); C.names ??= {}; C.names[n] = (C.names[n] ?? 0) + 1; w.on('close', () => { C.live--; C.names[n]--; }); });
    await page.goto(`${site}/${lang}/fly/?scene=${scene}&nowarn=1&set.input.howToFly=false&set.input.play=easy${scene === SCENE ? '&sz=2.297' : ''}&render=off${query}`, { waitUntil: 'load', timeout: 200000 });
    await page.waitForFunction(() => ['ready', 'error'].includes(window.__gsfpv && window.__gsfpv.status), null, { timeout: 200000, polling: 250 });
    if (await page.waitForSelector('.screen.radio [data-action=radio-keyboard]', { timeout: 3000 }).then(() => true, () => false)) await page.locator('[data-action=radio-keyboard]').click();
    await page.waitForFunction(() => !!(window.__gsfpv.session && window.__gsfpv.session.collision), null, { timeout: 200000, polling: 250 });
    return page;
}
async function until(page, ms, ok) { const t0 = Date.now(); for (;;) { const s = await page.evaluate(READ); if (ok(s) || Date.now() - t0 > ms) return s; await sleep(200); } }
async function place(page, p) {
    const t = await page.evaluate(() => { const x = window.__gsfpv.session.transform; return { s: x.s, t: [...x.t] }; });
    const off = [-36.425, -3.163, -3.751], q = p.map((v, i) => ((v - off[i]) * t.s) / 2.297 + t.t[i]);
    await page.evaluate(HOLD, q); await sleep(600); return q;
}
const act = async (page, a) => { const b = page.locator(`[data-testid=gen-dialog] [data-action="${a}"]`); if (!(await b.count())) return false; await b.first().click({ timeout: 4000 }); await sleep(120); return true; };
const type = async (page, id, v) => { if (!(await page.locator(`[data-testid=${id}]`).count())) return false; await page.click(`[data-testid=${id}]`, { clickCount: 3 }); await page.keyboard.type(String(v)); return true; };
async function press(page, C, res) {
    const before = await page.evaluate(READ);
    if (C.editor) {
        await page.keyboard.press('Shift+KeyB'); await sleep(1500);
        for (const q of ['[data-top="course"]', '.ce-menu [data-item="generate"]', '.life-ask [data-ask="yes"]']) await page.locator(q).first().click({ timeout: 3000 }).catch(() => res.notes.push(`no ${q}`));
    } else { if (C.lateMs) C.held = Date.now(); await page.keyboard.press('Shift+KeyG'); }
    if (!(await until(page, 4000, (s) => s.dialog)).dialog) res.why.push('no dialog');
    if (C.level && !C.enter && !(await act(page, `gen-level-${C.level}`))) res.notes.push('no level button');
    if (C.add && !(await act(page, 'gen-where-add'))) res.why.push('no Add here');
    if (C.gaps) { await type(page, 'gen-gap-min', C.gaps[0]); await type(page, 'gen-gap-max', C.gaps[1]); }
    if (C.count && !(await type(page, 'gen-count', C.count))) res.why.push('no field for the number of gates');
    if (C.live) C.liveBefore = C.live;
    if (C.enter) await page.keyboard.press('Enter'); else await act(page, 'gen-build');
    if (C.esc) {
        await sleep(C.esc);
        const mid = await page.evaluate(READ), live = { ...C.names };
        await page.keyboard.press('Escape'); await sleep(500);
        const after = await page.evaluate(READ), liveAfter = { ...C.names }; let late = 0, live3 = null;
        for (let i = 0; i < 40; i++) { const x = await page.evaluate(READ); if (x.gates > 0 && x.gates !== before.gates) late = x.gates; if (x.progress) late = late || -1; if (i === 6) live3 = { ...C.names }; await sleep(500); }
        res.esc = { live3, live20: { ...C.names }, running: mid.progress, live, liveAfter, liveBefore: C.liveBefore ?? 0, progressAfter: after.progress, problem: after.problem, late };
        if (!mid.progress) res.why.push('no press was running at Escape');
        if (after.progress || late) res.why.push('the press went on after Escape');
        if ((live3.worker ?? 0) > 0) res.why.push('a course worker stayed 3 s after Escape');
        delete C.esc; delete C.held; C.lateMs = 0;
        return press(page, C, res);
    }
    const t0 = Date.now(), steps = []; let s;
    for (;;) {
        s = await page.evaluate(READ);
        const st = s.progress ? s.progress.replace(/^[^:]*:\s*/, '').split(',')[0].replace(/\d+/g, '#').trim() : null;
        if (st && steps[steps.length - 1] !== st) steps.push(st);
        const fresh = s.gates > 0 && !s.progress && JSON.stringify(s.poses) !== JSON.stringify(before.poses);
        if (fresh || (s.box && s.box !== before.box) || (s.problem && s.problem !== before.problem) || Date.now() - t0 > WATCH * 1000) return { s, before, fresh, seconds: Math.round((Date.now() - t0) / 100) / 10, steps };
        await sleep(150);
    }
}
async function run(name) {
    const C = { ...(CASES[name] ?? CASES[name.split('#')[0]]) }, res = { name, ...C, pass: false, why: [], notes: [] }, posts = [];
    const browser = await chromium.launch({ ...pickBrowser({ expected: chromium.executablePath() }).launch, headless: true });
    let timer;
    try {
        await Promise.race([new Promise((_, no) => { timer = setTimeout(() => no(new Error('the page stopped answering')), (700 + WATCH) * 1000); }), (async () => {
            const page = await open(browser, LANG[C.at] ?? 'en', C.level && C.enter ? `&set.course.level=${C.level}` : C.saved ? `&course=${SAVED}` : C.old || C.course ? `&course=${C.old ?? C.course}` : '', posts, C.scene, C);
            page.on('pageerror', (e) => res.notes.push(`pageerror ${String(e.message).slice(0, 140)}`));
            await until(page, C.saved || C.course ? 40000 : 1500, (s) => s.gates > 0 && !s.progress);
            if (C.old) {
                const t0 = Date.now(), first = await until(page, 1, () => true);
                const g = await until(page, 150000, (x) => (x.gates > 0 && !x.progress) || x.problem || x.box);
                Object.assign(res, { seconds: (Date.now() - t0) / 1000, readyAlready: first.gates > 0, gates: g.gates, poses: g.poses, problem: g.problem, box: g.box, plan: g.plan && { ok: g.plan.ok, ms: g.plan.ms } });
                if (!g.gates) res.why.push('no course by the link');
                return;
            }
            await page.mouse.click(768, 440);
            if (C.first) { await place(page, P[C.first]); const f = await press(page, { enter: true }, res); res.firstGates = f.s.gates; res.firstSeconds = f.seconds; if (!f.fresh) res.why.push('no first course'); await sleep(1500); }
            const at = C.scene ? await page.evaluate(() => { const st = (window.__gsfpv.session.sim || window.__gsfpv.session.runner.sim || {}).s || null; return st ? [st[0], st[1], st[2]] : [0, 0, 0]; }) : await place(page, P[C.at]);
            const r = await press(page, C, res), s = r.s;
            Object.assign(res, { seconds: r.seconds, steps: r.steps, gates: s.gates, before: r.before.gates, adapted: s.adapted, box: s.box, problem: s.problem, url: s.url, changed: s.plan && s.plan.changed, tries: s.plan && s.plan.tries ? s.plan.tries.length : null });
            res.triesFull = s.plan && s.plan.tries ? s.plan.tries.map((x) => `${x.how} ${x.at} ${x.gaps ? x.gaps.minM + "-" + x.gaps.maxM : ""} c${x.count} -> ${x.got} ${x.ms}ms`) : null; res.stats = s.plan && s.plan.stats; res.version = await page.evaluate(() => { const t = window.__gsfpv.course.trackFile ? window.__gsfpv.course.trackFile() : null; return t && t.generator ? t.generator.version : null; }).catch(() => null); res.link0 = s.link ?? null; res.idLen = (s.link ?? '').length; res.poses = s.poses; const returns = r.steps.length - new Set(r.steps).size;
            res.returns = returns; res.poses = s.poses; res.request = s.request; res.workers = { most: C.most, started: C.started, live: C.live, urls: [...(C.urls ?? [])], lateFiles: C.lateFiles };
            if (!r.fresh) res.why.push('no course on the screen');
            if (r.seconds > 20) res.why.push('over 20 s');
            if (returns) res.why.push(`progress went back ${returns} times`);
            const old = new Set(r.before.poses.map(String)), fresh = C.add ? s.poses.filter((q) => !old.has(String(q))) : s.poses;
            const legs = fresh.slice(1).map((q, i) => Math.hypot(...q.map((v, k) => v - fresh[i][k])));
            res.legs = legs.length ? [Math.min(...legs), Math.max(...legs)].map((v) => Math.round(v * 10) / 10) : null;
            res.awayM = fresh.length ? Math.round(Math.min(...fresh.slice(0, C.add ? undefined : 1).map((q) => Math.hypot(...q.map((v, i) => v - at[i])))) * 10) / 10 : null;
            if (r.fresh && !s.adapted) {
                if (C.gaps && res.legs && (res.legs[0] < C.gaps[0] - 0.6 || res.legs[1] > C.gaps[1] + 0.6)) res.why.push('other distances, no line');
                if (C.count && fresh.length !== C.count) res.why.push('other number of gates, no line');
                if (res.awayM > 14) res.why.push('away from the drone, no line');
            }
            if (C.add && r.fresh) { if (s.gates <= r.before.gates) res.why.push('nothing added'); const now = new Set(s.poses.map(String)); if (!r.before.poses.every((q) => now.has(String(q)))) res.why.push('a kept gate moved'); }
            await page.screenshot({ path: outFile.replace(/[^/]*$/, `${name.replace('#', '_')}.png`) }).catch(() => undefined);
            if (s.adapted) { for (let k = 0; k < 12; k++) { res.line = await page.evaluate(SEEN, s.adapted); if (res.line && res.line.on) break; await sleep(400); } if (!res.line || !res.line.on) { res.texts = await page.evaluate(() => [...document.querySelectorAll('body *')].filter((e) => !e.children.length && e.textContent.trim().length > 25 && e.getBoundingClientRect().width > 0).map((e) => e.className + ': ' + e.textContent.slice(0, 160)).slice(0, 14)); } if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}-${name.replace('#', '_')}.png` }); if (!res.line || !res.line.on) res.why.push('the line is not on the screen'); }
            if (C.far && s.box) {
                // the one press of the far box
                await page.evaluate(() => { window.__hold.p = null; });
                await page.locator('[data-action=gen-noroom-grow]').click({ timeout: 4000 }).catch(() => res.notes.push('no far button'));
                const t0 = Date.now(), g = await until(page, 30000, (x) => x.gates > 0 && !x.progress && x.poses.length > 0);
                res.farGo = { gates: g.gates, seconds: (Date.now() - t0) / 1000, box: g.box };
            }
            const same = (x) => JSON.stringify(x) === JSON.stringify(s.poses);
            if (C.link && s.url) {
                const p2 = await open(browser, 'en', `&course=${encodeURIComponent(s.url)}`, posts, C.scene), g = await until(p2, 60000, (x) => (x.gates > 0 && !x.progress) || x.problem || x.box);
                res.link = { id: s.url, gates: g.gates, same: same(g.poses), problem: g.problem }; await p2.context().close();
            }
            if (C.room && r.fresh) {
                // what rooms/board.ts names the host's course and what a guest's page then builds (hook.adopt), no service needed
                const id = race.courseFor({ on: true, source: s.source, track: s.track, seed: s.seed, request: s.request ?? undefined, ...(s.link !== undefined ? { link: s.link } : {}) }, [], 0), ref = race.parseCourse(id);
                const p3 = await open(browser, 'en', '', posts, C.scene); await until(p3, 1500, () => false);
                if (ref) await p3.evaluate((c) => window.__gsfpv.course.adopt(c), race.adoptOf(ref));
                const g = await until(p3, 90000, (x) => (x.gates > 0 && !x.progress) || x.problem || x.box);
                res.room = { hostUrl: s.url, roomId: id, guestGates: g.gates, hostGates: s.gates, same: same(g.poses), guestProblem: g.problem ?? g.box, urlIdKnownToRooms: s.url ? !!race.parseCourse(s.url) : null }; await p3.context().close();
            }
            if (C.report) {
                const has = await page.evaluate(() => Object.keys(window.__gsfpv).filter((k) => /feed|report/i.test(k)));
                await page.keyboard.press('Escape'); await sleep(800);
                const b = page.locator('[data-action="open-feedback"], [data-action="feedback.open"]').first();
                let opened = await b.click({ timeout: 3000 }).then(() => true, () => false); if (!opened) { await page.keyboard.press('Escape'); await sleep(500); await page.keyboard.press('KeyB'); opened = await page.waitForSelector('#fb-message', { timeout: 5000 }).then(() => true, () => false); } if (!opened) res.notes.push('actions: ' + (await page.evaluate(() => [...document.querySelectorAll('[data-action]')].filter((e) => e.offsetParent).map((e) => e.dataset.action).join(' '))).slice(0, 600));
                res.report = { opened, has };
                if (opened) {
                    await page.locator('#fb-message').fill('review run, blocked'); await page.locator('#fb-consent').check().catch(() => undefined);
                    res.report.list = await page.locator('[data-testid=fb-diag-list] li').allTextContents();
                    await page.locator('[data-action=feedback-send]').click(); await sleep(4000);
                    const q = posts.filter((x) => x.body && x.body.length > 500).pop();
                    if (q) { const d = JSON.parse((q.gz ? gunzipSync(q.body) : q.body).toString('utf8')), g = (d.diagnostics || {}).generator; res.report.bytes = g ? JSON.stringify(g).length : null; res.report.generator = g ? g.map((e) => ({ ...e, tries: e.tries.length })) : null; }
                }
            }
        })()]);
    } catch (e) { res.why.push(String((e && e.message) || e).slice(0, 220)); }
    finally { clearTimeout(timer); await Promise.race([browser.close().catch(() => undefined), sleep(8000)]); }
    res.pass = !res.why.length;
    out.cases.push(res); writeFileSync(outFile, JSON.stringify(out, null, 1));
    console.log(`${res.pass ? 'PASS' : 'FAIL'} ${name} ${res.seconds}s g${res.gates} legs ${res.legs} away ${res.awayM} ret ${res.returns} ${JSON.stringify({ why: res.why, line: res.adapted, box: res.box, prob: res.problem, link: res.link && res.link.same, room: res.room && [res.room.same, res.room.roomId, res.room.guestGates, res.room.guestProblem], far: res.farGo, notes: res.notes }).slice(0, 620)}`);
}
const q = [...names];
await Promise.all(Array.from({ length: JOBS }, async (_, i) => { await sleep(i * 700); for (let n = q.shift(); n; n = q.shift()) await run(n); }));
console.log(`PASSED ${out.cases.filter((c) => c.pass).length} of ${names.length}`);
process.exit(0);
