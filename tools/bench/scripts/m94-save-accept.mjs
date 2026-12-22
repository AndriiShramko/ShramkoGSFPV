// Lane m94-save (docs/wip/m94-save.md): every course on the screen can be saved, shared, given to a room; another level picked in
// the pause menu always does something; a test flight begins upright; the graphics card's notice leaves the course editor free.
// The pilot's own path with the MOUSE and the keyboard at 1536x730, device scale 1.25, a fresh browser per case.
//   save:<scan>:<from-to>:<parts>:<menu|editor|fly>  a course of 1 to 5 parts with own distances (Shift+G, then Add here), saved
//            from the pause menu, by the editor's Save, or by the editor's Save after a test flight by its Fly (Fly itself sends
//            nothing); the API answers 201 and a fresh page that opens the saved course has the same gates (1 cm)
//   share:<scan>:<from-to>:<parts>   not saved: the Share link opens the same course in a fresh page
//   size:<scan>:<from-to>:<parts>    not saved: the scene one step larger, then Share: the same course, or the panel says why not
//   room:<scan>:<from-to|own>:<parts>  in a room (apps/rooms; the pause menu's Fly with others, its link): the guest gets the same gates; a course with no name
//            a room takes: one line says to save it, a race is not proposed on another course, and after the save the guest has it
//   level:now      a saved course, key P, another level pressed as soon as the menu is up: a course of that level is made
//   level:loading  the same while the saved course is still on its way
//   upright        the editor's test flight crashed on long frames, the next one started within 3 s: the drone begins upright
//   notice:<w>x<h> the notice of a computer without a graphics card: nothing of it over the editor's view, and it is there again
//            with its text and its buttons after the editor
//   sent:<scan>:<from-to>:<parts>    Save pressed, the request kept back: the course in it is one the server takes (its id, its gates)
//   node tools/bench/scripts/m94-save-accept.mjs <dist folder> <out.json> <case,case,...>
//   SITE=https://... node tools/bench/scripts/m94-save-accept.mjs - <out.json> sent:...,level:now      read-only, on a site that is up
// The probe serves the folder (serve-csp.mjs, PORT, default 8860) with the local API (apps/api/server.py, PORT + 1, a fresh DATA_DIR
// in TEMP_DIR); the level, upright and notice cases find the courses of CACHE (<id>.v1.json) there. The notice comes by itself
// only where the browser draws on the processor (GitHub's machines). An API takes 20 saves an hour: at most 10 cases a run.
// env: CASE_S=420 (a case's end), LOAD_MS=120000. Prints one JSON verdict line; exit 1 when a case fails.
import { createRequire } from 'node:module';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { pickBrowser } from '../src/chrome.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const [dist, outFile, list] = process.argv.slice(2);
if (!dist || !outFile || !list) { console.error('usage: m94-save-accept.mjs <dist folder> <out.json> <case,case,...>'); process.exit(2); }
const env = process.env;
const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const PORT = Number(env.PORT || 8860), API = `http://127.0.0.1:${PORT + 1}`;
/** a site that is up already (deploy/live-checks.sh): only READ_ONLY cases, and no request but GET and HEAD ever leaves the page */
const SITE = (env.SITE || '').replace(/\/$/, ''), ORIGIN = SITE || `http://localhost:${PORT}`, READ_ONLY = ['sent', 'level'];
const CACHE = env.CACHE || '', TEMP = env.TEMP_DIR || 'U:/Temp/gsfpv-train7/m94-save';
const CASE_S = Number(env.CASE_S || 420), LOAD_MS = Number(env.LOAD_MS || 120000);
const W = 1536, H = 730;
/** a saved course of d752c7bd made by another author (CACHE) */
const SAVED = 'd752c7bd-ca576231';
/** flown places of d752c7bd at the owner's size (m92-gen-accept.mjs): where Add here is pressed */
const SIZE = { d752c7bd: 2.297 };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn, ok, ms, step = 150) {
    const t0 = Date.now();
    for (;;) {
        const v = await fn();
        if (ok(v) || Date.now() - t0 > ms) return v;
        await sleep(step);
    }
}

/** the page now; the gates in the scan's own frame, so another scene size does not change them */
const READ = () => {
    const g = window.__gsfpv || {}, c = g.course || {}, tr = g.session && g.session.transform;
    let poses = [];
    try { poses = c.gatePoses ? c.gatePoses() : []; } catch { poses = []; }
    const txt = (q) => { const e = document.querySelector(q); return e && e.getClientRects().length ? (e.textContent || '').replace(/\s+/g, ' ').trim() : null; };
    let v = null;
    try { v = window.__gsfpvEditView ? window.__gsfpvEditView() : null; } catch { v = null; }
    return {
        on: !!c.on, source: c.source ?? null, id: c.track ? c.track.id : null, track: c.track ? { id: c.track.id, version: c.track.version } : null, link: c.link, saved: c.saved ?? null,
        seed: c.seed ?? null, request: c.request ?? null, progress: c.progress ?? null, problem: c.problem ?? null, size: tr ? tr.s : null,
        gates: tr ? poses.map((q) => [...q.pos.map((p, i) => (p - (tr.t[i] || 0)) / tr.s), ...q.quat]) : [],
        box: txt('[data-testid="gen-noroom"]'), dialog: !!document.querySelector('[data-testid=gen-dialog]'), menu: !!document.querySelector('.pause-menu'),
        editor: !!(c.editor && c.editor.open), mode: v ? v.mode : null, said: c.editor ? String(c.editor.said || '') : '', search: location.search.slice(0, 700),
        rooms: g.rooms ? { state: g.rooms.state, said: g.rooms.said, link: g.rooms.link ?? null, board: g.rooms.board ? g.rooms.board.course : null } : null
    };
};
/** the farthest a gate of `b` stands from the same gate of `a`, flown m; null: another number of gates */
function apart(a, b, size) {
    if (!a.length || a.length !== b.length) return null;
    return Math.max(...a.map((g, i) => Math.max(Math.hypot(g[0] - b[i][0], g[1] - b[i][1], g[2] - b[i][2]) * size, Math.min(...[1, -1].map((k) => Math.hypot(...[3, 4, 5, 6].map((j) => g[j] - k * b[i][j])))))));
}

const kids = [];
const DATA = join(TEMP, `api-${PORT}-${Date.now()}`);
async function serve() {
    mkdirSync(DATA, { recursive: true });
    if (CACHE && existsSync(join(CACHE, `${SAVED}.v1.json`))) {
        const dir = join(DATA, 'tracks', SAVED.split('-')[0], SAVED);
        mkdirSync(dir, { recursive: true });
        copyFileSync(join(CACHE, `${SAVED}.v1.json`), join(dir, 'v1.json'));
    }
    kids.push(spawn('python', ['-X', 'utf8', join(REPO, 'apps', 'api', 'server.py')], { env: { ...env, DATA_DIR: DATA, PORT: String(PORT + 1), TG_BOT_TOKEN: '', TG_CHAT_ID: '', MIN_FREE_GB: '0' }, stdio: 'ignore' }));
    kids.push(spawn(process.execPath, [join(REPO, 'tools', 'bench', 'scripts', 'serve-csp.mjs'), resolve(dist), String(PORT)], { env: { ...env, API_PROXY: API }, stdio: 'ignore' }));
    const up = (u) => fetch(u).then((r) => r.ok, () => false);
    if (!(await until(async () => (await up(`${API}/api/health`)) && (await up(`http://localhost:${PORT}/en/fly/`)), (v) => v, 30000, 300))) throw new Error('the local site or its API did not answer');
}

/** one pilot: his own browser context and page */
class Pilot {
    constructor(res, origin) { this.res = res; this.origin = origin; this.posts = []; this.sent = []; this.keepBack = !!SITE; this.view = [W, H]; this.slow = 0; }
    async start(browser) {
        this.ctx = await browser.newContext({ viewport: { width: this.view[0], height: this.view[1] }, deviceScaleFactor: 1.25 });
        await this.ctx.route((u) => /google-analytics|googletagmanager|doubleclick/.test(u.host), (r) => r.abort());
        await this.ctx.route((u) => u.pathname.startsWith('/api/') && (!!SITE || !u.pathname.startsWith('/api/rooms')), async (route) => {
            const u = new URL(route.request().url()), q = route.request();
            if (this.keepBack && !['GET', 'HEAD'].includes(q.method())) {
                if (q.method() === 'POST' && u.pathname === '/api/tracks') this.sent.push(q.postDataJSON());
                return route.fulfill({ status: 503, contentType: 'application/json', body: '{"ok":false,"error":"kept back by the probe"}' });
            }
            if (SITE) {
                if (this.slow && /^\/api\/tracks\/[^/]+\/v\d+$/.test(u.pathname)) await sleep(this.slow);
                return route.continue().catch(() => undefined);
            }
            if (u.pathname === '/api/catalog' && CACHE && existsSync(join(CACHE, 'catalog.json'))) return route.fulfill({ contentType: 'application/json', body: readFileSync(join(CACHE, 'catalog.json'), 'utf8') });
            if (this.slow && /^\/api\/tracks\/[^/]+\/v\d+$/.test(u.pathname)) await sleep(this.slow);
            // the rooms' own front server knows no track API: the local one answers there too
            // asked from here, not by the browser: to it the API's port is another site, and the API refuses such a save (403)
            try { await route.fulfill({ response: await route.fetch({ url: `${API}${u.pathname}${u.search}` }) }); } catch { await route.abort().catch(() => undefined); }
        });
        this.page = await this.ctx.newPage();
        this.page.on('pageerror', (e) => this.res.errors.push(String(e.message).slice(0, 200)));
        this.page.on('response', async (r) => {
            if (r.request().method() !== 'POST' || !/^\/api\/tracks/.test(new URL(r.url()).pathname)) return;
            const j = await r.json().catch(() => null);
            this.posts.push({ status: r.status(), id: j?.id ?? null, version: j?.version ?? null, why: r.status() < 300 ? null : JSON.stringify(j).slice(0, 240) });
        });
        return this;
    }
    read() { return this.page.evaluate(READ); }
    until(ok, ms) { return until(() => this.read(), ok, ms); }
    async open(address) {
        const u = new URL(address, this.origin);
        for (const [k, v] of Object.entries({ nowarn: '1', render: 'off', 'set.input.howToFly': 'false', 'set.input.play': 'easy' })) u.searchParams.set(k, v);
        await this.page.goto(u.href, { waitUntil: 'load', timeout: LOAD_MS });
        await this.page.waitForFunction(() => ['ready', 'error'].includes(window.__gsfpv && window.__gsfpv.status), null, { timeout: LOAD_MS, polling: 250 });
        if (await this.page.waitForSelector('.screen.radio [data-action=radio-keyboard]', { timeout: 4000 }).then(() => true, () => false)) await this.page.locator('[data-action=radio-keyboard]').click();
        await this.page.waitForFunction(() => !!(window.__gsfpv.session && window.__gsfpv.session.collision), null, { timeout: LOAD_MS, polling: 250 });
        await this.page.evaluate(() => { window.__hold = { p: null }; const s = window.__gsfpv.session, was = s.runner.onStep; s.runner.onStep = (sim) => { was?.(sim); const p = window.__hold.p, a = sim.s; if (!p) return; [a[0], a[1], a[2]] = p; a[3] = a[4] = a[5] = 0; a[6] = 1; a[7] = a[8] = a[9] = 0; }; });
    }
    scene(scan, more = '') { return `/en/fly/?scene=${scan}${SIZE[scan] ? `&sz=${SIZE[scan]}` : ''}${more}`; }
    /** the mouse on the middle of an element a pilot sees; false: it is not there */
    async click(sel, wait = 4000) {
        const find = () => until(() => this.page.evaluate((q) => {
            const e = [...document.querySelectorAll(q)].find((x) => x.getClientRects().length && !x.disabled);
            if (!e) return null;
            e.scrollIntoView({ block: 'nearest' });
            const b = e.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2, hit = document.elementFromPoint(x, y);
            return { x, y, over: document.pointerLockElement ? 'the mouse look (locked)' : !hit ? 'nothing (outside the view)' : e.contains(hit) ? null : hit.closest('.scene-notes') ? 'notes' : `${hit.tagName}.${hit.className}`.slice(0, 80) };
        }, sel), (v) => !!v, wait);
        let at = await find();
        if (at?.over === 'notes') {
            for (const b of ['[data-action="gpu-hint-ok"]', '[data-action="shared-keep"]']) if (await this.page.locator(b).first().isVisible().catch(() => false)) await this.page.locator(b).first().click({ timeout: 2000 }).catch(() => undefined);
            await sleep(300);
            at = await find();
        }
        if (!at) return false;
        if (at.over) (this.res.covered ??= []).push(`${sel} under ${at.over}`);
        await this.page.mouse.click(at.x, at.y);
        await sleep(200);
        return true;
    }
    key(k) { return this.page.keyboard.press(k); }
    /** an item of the pause menu, under More when it is not in the first list */
    async menu(id) {
        if (!(await this.read()).menu) await this.key('KeyP');
        if (!(await this.until((s) => s.menu, 5000)).menu) return false;
        await sleep(600);
        if (await this.click(`.pause-menu [data-action="${id}"]`, 500)) return true;
        await this.click('.pause-menu [data-action="menu-more"]', 500);
        return this.click(`.pause-menu [data-action="${id}"]`, 1500);
    }
    /** the drone held at a flown place (null: let go) */
    hold(p) { return this.page.evaluate((q) => { window.__hold.p = q; }, p); }
    async type(id, v) {
        await this.page.click(`[data-testid=${id}]`, { clickCount: 3, timeout: 5000 });
        await this.page.keyboard.type(String(v));
    }
    /** Shift+G, the distances, Build (or Add here): the page after it */
    async generate(gaps, add) {
        const before = await this.read();
        await this.key('Shift+KeyG');
        if (!(await this.until((s) => s.dialog, 6000)).dialog) throw new Error('no dialog after Shift+G');
        await this.click('[data-testid=gen-dialog] [data-action=gen-level-medium]');
        if (!(await this.click(`[data-testid=gen-dialog] [data-action=${add ? 'gen-where-add' : 'gen-where-here'}]`))) throw new Error(`no ${add ? 'Add here' : 'Here'} in the dialog`);
        if (gaps) { await this.type('gen-gap-min', gaps[0]); await this.type('gen-gap-max', gaps[1]); }
        await this.click('[data-testid=gen-dialog] [data-action=gen-build]');
        const t0 = Date.now();
        const s = await this.until((x) => !x.dialog && !x.progress && ((x.gates.length > 0 && x.id !== before.id) || (Date.now() - t0 > 1500 && (x.box || (x.problem && x.problem !== before.problem)))), 60000);
        await sleep(500);
        return s;
    }
    /** a course of `n` parts; Add here is pressed where the drone is, then at gates of the course so far */
    async build(gaps, n) {
        let s = await this.generate(gaps, false);
        if (!s.gates.length) throw new Error(`no first part: ${s.box ?? s.problem}`);
        const parts = (x) => String(x.id ?? '').split('_').length;
        const tries = [];
        while (parts(s) < n) {
            const k = parts(s), flown = await this.page.evaluate(() => window.__gsfpv.course.gatePoses().map((g) => g.pos));
            let grown = false;
            for (const at of [flown.length - 1, Math.floor(flown.length / 2), 0]) {
                await this.hold(flown[at]);
                await sleep(500);
                const r = await this.generate(gaps, true);
                tries.push({ part: k + 1, at, gates: r.gates.length, box: r.box, problem: r.problem });
                if (parts(r) > k) { s = r; grown = true; break; }
                await this.click('[data-testid=gen-noroom] .panel-x', 300);
            }
            if (!grown) break;
        }
        await this.hold(null);
        this.res.course = { parts: parts(s), id: s.id, chars: String(s.id).length, gates: s.gates.length, tries: tries.length };
        if (parts(s) !== n) throw new Error(`only ${parts(s)} of ${n} parts: ${JSON.stringify(tries.slice(-3)).slice(0, 300)}`);
        return s;
    }
    /** saved as the case says; the API's answer */
    async save(way) {
        const had = this.posts.length;
        const line = async () => (await this.page.evaluate(() => [...document.querySelectorAll('.hud-note, .scene-note, .ce-topbar, .course-editor')].filter((e) => e.getClientRects().length).map((e) => e.textContent).join(' | '))).slice(0, 240);
        if (way === 'menu') {
            if (!(await this.menu('pause.course.save'))) throw new Error('no Save in the pause menu');
        } else {
            await this.key('Shift+KeyB');
            if (!(await this.until((s) => s.editor, 15000)).editor) throw new Error('the editor did not open');
            await sleep(1000);
            if (way === 'fly') {
                // the test flight and back: Fly sends nothing, the course is saved after it
                for (const mode of ['fly', 'edit']) {
                    if (!(await this.click('.ce-topbar [data-top="fly"]'))) throw new Error('no Fly in the editor');
                    if ((await this.until((s) => s.mode === mode, 10000)).mode !== mode) throw new Error(`the editor's Fly did not lead to ${mode}`);
                    await sleep(700);
                }
            }
            if (!(await this.click('.ce-topbar [data-top="save"]'))) throw new Error('no Save in the editor');
            await sleep(500);
            // a first save asks for the pilot's name: its field has the focus
            const name = this.page.locator('.course-editor .ce-name').first();
            if ((await name.isVisible().catch(() => false)) && !(await name.inputValue())) {
                await name.click({ timeout: 3000 });
                await this.page.keyboard.type('Probe');
                await this.click('.ce-topbar [data-top="save"]');
            }
            // the question about warnings: saved as it is
            await until(async () => this.posts.length > had || (await this.click('[data-testid="save-as-is"]', 100)), (v) => v, 12000);
        }
        const p = await until(() => this.posts[had] ?? null, (v) => !!v, 20000);
        this.res.save = p ?? { status: null, said: await line() };
        if (!p) { await sleep(500); this.res.state = await this.read().then(({ source, saved, said, mode, menu, problem }) => ({ source, saved, said: said.slice(0, 200), mode, menu, problem })); }
        return p;
    }
    /** the plain flight address of the Share panel, and what the panel says beside it */
    async share() {
        // key L: after a build the mouse flies the view (pointer lock), a click would not reach the top row
        await this.key('KeyL');
        if (!(await until(() => this.page.evaluate(() => !!document.querySelector('.panel.share')), (v) => v, 5000))) {
            const at = await this.page.evaluate(() => ({ lock: !!document.pointerLockElement, focus: document.activeElement?.className ?? null, windows: [...document.querySelectorAll('.panel, .screen, [role=dialog]')].map((e) => `${e.className}${e.getClientRects().length ? '' : ' (not seen)'}`.slice(0, 60)) }));
            throw new Error(`key L opened no Share: ${JSON.stringify(at)}`);
        }
        const r = await until(() => this.page.evaluate(() => ({ fly: document.querySelector('[data-testid="share-fly-url"]')?.value ?? null, url: document.querySelector('[data-testid="share-url"]:not([hidden])')?.value || null, note: document.querySelector('[data-testid="share-note"]')?.textContent ?? null })), (v) => !!v.fly || !!v.url, 60000, 300);
        const link = r.fly ?? r.url;
        this.res.share = { course: link ? new URL(link).searchParams.get('course') : null, note: r.note, made: !!link };
        return link;
    }
}

/** a friend's fresh browser on an address: his course against the pilot's */
async function friend(browser, res, name, address, was, ms = 90000) {
    const f = await new Pilot(res, ORIGIN).start(browser);
    try {
        await f.open(address);
        const s = await f.until((x) => x.gates.length === was.gates.length && !x.progress, ms);
        const m = apart(was.gates, s.gates, was.size);
        res[name] = { gates: s.gates.length, of: was.gates.length, source: s.source, id: String(s.id).slice(0, 60), apartM: m === null ? null : Math.round(m * 1e4) / 1e4, problem: s.problem };
        return m !== null && m <= 0.01;
    } finally { await f.ctx.close().catch(() => undefined); }
}
const gapsOf = (x) => (x === 'own' ? null : x.split('-').map(Number));

const CASES = {
    async save({ browser, res, why }, scan, gaps, n, way) {
        const a = await new Pilot(res, ORIGIN).start(browser);
        await a.open(a.scene(scan));
        const was = await a.build(gapsOf(gaps), Number(n));
        const p = await a.save(way);
        if (!p || p.status !== 201) return why.push(`not saved: ${JSON.stringify(res.save)}`);
        if (!(await friend(browser, res, 'again', a.scene(scan, `&course=${p.id}.v${p.version}`), was))) why.push('the saved course has other gates');
    },
    async sent({ browser, res, why }, scan, gaps, n) {
        const { tsImport } = await import('tsx/esm/api');
        const { validateServerTrack } = await tsImport('../../../packages/tracks/src/index.ts', import.meta.url);
        const a = await new Pilot(res, ORIGIN).start(browser);
        a.keepBack = true;
        await a.open(a.scene(scan));
        const was = await a.build(gapsOf(gaps), Number(n));
        await a.save('menu');
        const track = a.sent[0];
        if (!track) return why.push(`Save sent nothing: ${JSON.stringify(res.state ?? res.save)}`);
        const v = validateServerTrack(track);
        res.sent = { idChars: track.id.length, gates: track.gates.length, of: was.gates.length, issues: v.ok ? [] : v.issues.slice(0, 3) };
        if (!v.ok) why.push(`the server would refuse the course: ${v.issues[0]}`);
        if (track.gates.length !== was.gates.length) why.push('the course sent has other gates');
    },
    async share({ browser, res, why }, scan, gaps, n) {
        const a = await new Pilot(res, ORIGIN).start(browser);
        await a.open(a.scene(scan));
        const was = await a.build(gapsOf(gaps), Number(n));
        const link = await a.share();
        if (!link) return why.push('no share link');
        if (!(await friend(browser, res, 'friend', link, was, 150000))) why.push('the link opens another course');
    },
    async size({ browser, res, why }, scan, gaps, n) {
        const a = await new Pilot(res, ORIGIN).start(browser);
        await a.open(a.scene(scan));
        const was = await a.build(gapsOf(gaps), Number(n));
        if (!(await a.menu('scale-up'))) return why.push('no size button in the menu');
        await sleep(400);
        await a.key('KeyP');
        const now = await a.until((s) => !s.menu && s.size !== was.size && s.gates.length > 0 && !s.progress, 60000);
        res.size = { from: was.size, to: now.size, gates: now.gates.length };
        if (now.size === was.size || !now.gates.length) return why.push('the size did not change, or the course is gone');
        await sleep(1500);
        const link = await a.share();
        if (!link) return why.push('no share link');
        if (!res.share.course) return res.share.note ? undefined : why.push('the link holds no course and nothing says so');
        if (!(await friend(browser, res, 'friend', link, { ...was, size: now.size }))) why.push('the link opens another course');
    },
    async room({ browser, res, why }, scan, gaps, n) {
        const { tsImport } = await import('tsx/esm/api');
        const { startRoomsRig } = await tsImport('../src/rooms-serve.ts', import.meta.url);
        const race = await tsImport('../../../apps/fly/src/rooms/race.ts', import.meta.url);
        const rig = await startRoomsRig(resolve(dist));
        const inRoom = async (p) => {
            const s = await p.until((x) => x.rooms?.state === 'joined', 20000);
            if (s.rooms?.state !== 'joined') throw new Error(`not in the room: ${JSON.stringify(s.rooms)}`);
            return s;
        };
        try {
            const a = await new Pilot(res, rig.origin).start(browser);
            await a.open(a.scene(scan, '&rooms=1'));
            // key 9 joins the scan's open room; a room of his own is made from the pause menu's Fly with others
            if (!(await a.menu('pause.rooms')) || !(await a.click('[data-action="rooms-create"]', 8000))) throw new Error('no room to open from the pause menu');
            await inRoom(a);
            const link = (await a.until((x) => !!x.rooms?.link, 10000)).rooms.link;
            if ((await a.read()).menu) await a.key('KeyP');
            await sleep(500);
            const was = await a.build(gapsOf(gaps), Number(n));
            await sleep(1500);
            const others = [{ id: 'd752c7bd-99999999', version: 1 }];
            const proposed = (s) => (race.raceCourse ?? race.courseFor)(s, others, 7);
            let s = await a.read();
            res.room = { chars: String(was.id).length, board: s.rooms.board, race: proposed(s) };
            if (res.room.race !== null && res.room.race !== was.id) why.push(`a race would fly ${res.room.race}`);
            if (res.room.race === null) {
                if (![s.rooms.said].flat().includes('rooms.say.courseUnsaved')) why.push('no line says to save the course for the room');
                const p = await a.save('menu');
                if (!p || p.status !== 201) return why.push(`not saved: ${JSON.stringify(res.save)}`);
                s = await a.until((x) => x.rooms?.board === `${p.id}.v${p.version}`, 15000);
                Object.assign(res.room, { boardAfter: s.rooms.board, raceAfter: proposed(s) });
                if (res.room.raceAfter !== `${p.id}.v${p.version}`) why.push('after the save a race flies another course');
            }
            const b = await new Pilot(res, rig.origin).start(browser);
            await b.open(link);
            await inRoom(b);
            const g = await b.until((x) => x.gates.length === was.gates.length && !x.progress, 150000);
            const m = apart(was.gates, g.gates, was.size);
            res.guest = { gates: g.gates.length, of: was.gates.length, apartM: m, id: String(g.id).slice(0, 60) };
            if (m === null || m > 0.01) why.push('the guest has another course');
        } finally { await rig.stop(); }
    },
    async level({ browser, res, why }, when) {
        const a = await new Pilot(res, ORIGIN).start(browser);
        if (when === 'loading') a.slow = 15000;
        await a.open(a.scene('d752c7bd', `&course=${SAVED}.v1&set.course.level=beginner`));
        const was = when === 'loading' ? await a.read() : await a.until((s) => s.source === 'server' && s.gates.length > 0 && !s.progress, 60000);
        if (when !== 'loading' && was.source !== 'server') return why.push('the saved course did not load');
        if (when === 'loading' && was.gates.length) return why.push('the course was there already: nothing to press over');
        // where the button stands from the first frame of the menu on
        await a.page.evaluate(() => {
            window.__ys = [];
            const look = () => { const b = document.querySelector('.pause-menu [data-level="medium"]'); if (b) window.__ys.push(Math.round(b.getBoundingClientRect().top)); if (window.__ys.length < 400) requestAnimationFrame(look); };
            requestAnimationFrame(look);
        });
        await a.key('KeyP');
        const at = await until(() => a.page.evaluate(() => { const b = document.querySelector('.pause-menu [data-level="medium"]'); if (!b) return null; const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }), (v) => !!v, 6000, 10);
        if (!at) return why.push('no level switch in the menu');
        // a quick hand: the button is pressed where it was seen
        await sleep(150);
        await a.page.mouse.click(at.x, at.y);
        const s = await a.until((x) => (x.source === 'generated' && x.gates.length > 0 && !x.progress) || x.box, 45000);
        const ys = await a.page.evaluate(() => window.__ys);
        res.level = { shiftPx: ys.length ? Math.max(...ys) - Math.min(...ys) : null, menu: s.menu, source: s.source, gates: s.gates.length, before: was.gates.length, asked: s.request?.level ?? null, box: s.box };
        if (!s.box && (s.source !== 'generated' || s.request?.level !== 'medium')) why.push('no course of the picked level and no line');
        if (when === 'loading') {
            await sleep(12000);
            const e = await a.read();
            res.level.after = e.source;
            if (!s.box && e.source !== 'generated') why.push('the course being loaded came over the picked one');
        }
    },
    async upright({ browser, res, why }) {
        const a = await new Pilot(res, ORIGIN).start(browser);
        await a.open(a.scene('d752c7bd', `&course=${SAVED}.v1`));
        if ((await a.until((s) => s.source === 'server' && s.gates.length > 0, 60000)).source !== 'server') return why.push('the saved course did not load');
        await a.key('Shift+KeyB');
        if (!(await a.until((s) => s.editor, 15000)).editor) return why.push('the editor did not open');
        await sleep(1500);
        const fly = async () => { await a.click('.ce-topbar [data-top="fly"]'); return (await a.until((s) => s.mode === 'fly', 8000)).mode === 'fly'; };
        if (!(await fly())) return why.push('the test flight did not begin');
        // frames of 200 ms, a crash with the sticks held over
        await a.page.evaluate(() => { const slow = () => { const t = performance.now(); while (performance.now() - t < 200); requestAnimationFrame(slow); }; requestAnimationFrame(slow); });
        await a.page.keyboard.down('ArrowRight');
        await a.page.keyboard.down('ArrowUp');
        await sleep(700);
        // sim-core's state: 34 the motors, 35 the crash
        await a.page.evaluate(() => { const s = window.__gsfpv.session.sim.s; s[35] = 1; s[34] = 0; });
        await sleep(300);
        await a.page.keyboard.up('ArrowRight');
        await a.page.keyboard.up('ArrowUp');
        if ((await a.until((s) => s.mode !== 'fly', 6000)).mode === 'fly') return why.push('the crash did not lead back to the edit view');
        await sleep(400);
        if (!(await fly())) return why.push('the second test flight did not begin');
        const up = await a.page.evaluate(() => { const q = window.__gsfpv.session.sim.s; return 1 - 2 * (q[7] * q[7] + q[9] * q[9]); });
        res.upright = { up: Math.round(up * 100) / 100 };
        if (up < 0.9) why.push('the test flight begins turned over');
    },
    async notice({ browser, res, why }, view) {
        const a = new Pilot(res, ORIGIN);
        a.view = view.split('x').map(Number);
        await a.start(browser);
        await a.open(a.scene('d752c7bd', `&course=${SAVED}.v1`));
        await a.until((s) => s.source === 'server' && s.gates.length > 0, 60000);
        const note = () => a.page.evaluate(() => {
            const e = document.querySelector('[data-testid="gpu-hint"]'), seen = !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
            let over = 0;
            for (let y = 6; y < innerHeight; y += 12) for (let x = 6; x < innerWidth; x += 12) if (document.elementFromPoint(x, y)?.closest('.scene-notes')) over++;
            return { there: !!e, seen, over, text: seen ? (e.textContent || '').length : 0, ok: seen && !!e.querySelector('[data-action="gpu-hint-ok"]') };
        });
        const first = await until(note, (n) => n.seen, 15000);
        if (!first.seen) return why.push('the notice did not come: this machine has a graphics card');
        await a.key('Shift+KeyB');
        if (!(await a.until((s) => s.editor, 15000)).editor) return why.push('the editor did not open');
        await sleep(1500);
        const edit = await note();
        await a.key('Escape');
        await a.until((s) => !s.editor, 8000);
        await sleep(800);
        const after = await note();
        res.notice = { first, edit, after };
        if (edit.over > 0) why.push(`the notice lies over the editor's view at ${edit.over} of the points asked`);
        if (!after.seen || after.text !== first.text || !after.ok) why.push('after the editor the notice is not there with its text and its button');
        else if (!(await a.click('[data-action="gpu-hint-ok"]')) || (await note()).there) why.push('its button does not close it');
    }
};

const out = { probe: 'm94-save-accept', date: new Date().toISOString(), view: `${W}x${H}@1.25`, cases: [] };
const wanted = list.split(',').filter(Boolean);
for (const c of wanted) if (!CASES[c.split(':')[0]] || (SITE && !READ_ONLY.includes(c.split(':')[0]))) { console.error(`no such case: ${c}`); process.exit(2); }
try {
    if (!SITE) await serve();
    for (const name of wanted) {
        const [kind, ...args] = name.split(':');
        const res = { name, pass: false, why: [], errors: [] }, t0 = Date.now();
        const browser = await chromium.launch({ ...pickBrowser({ expected: chromium.executablePath() }).launch, headless: true });
        let timer;
        const end = new Promise((_, no) => { timer = setTimeout(() => no(new Error(`no end after ${CASE_S} s`)), CASE_S * 1000); });
        try { await Promise.race([CASES[kind]({ browser, res, why: res.why }, ...args), end]); }
        catch (e) { res.why.push(`could not be carried out: ${String(e?.message ?? e).split('\n')[0].slice(0, 400)}`); }
        clearTimeout(timer);
        await Promise.race([browser.close().catch(() => undefined), sleep(8000)]);
        if (res.errors.length) res.why.push(`page errors: ${res.errors[0]}`);
        res.pass = res.why.length === 0;
        res.seconds = Math.round((Date.now() - t0) / 1000);
        out.cases.push(res);
        const { name: _n, pass: _p, seconds: _s, ...more } = res;
        console.log(`${name} ${res.pass ? 'PASS' : 'FAIL'} ${res.seconds} s ${JSON.stringify(more).slice(0, 1400)}`);
    }
} catch (e) { out.error = String(e?.message ?? e); }
for (const k of kids) k.kill();
out.pass = !out.error && out.cases.length === wanted.length && out.cases.every((c) => c.pass);
mkdirSync(dirname(resolve(outFile)), { recursive: true });
writeFileSync(outFile, JSON.stringify(out, null, 1));
console.log(JSON.stringify({ pass: out.pass, cases: out.cases.length, failed: out.cases.filter((c) => !c.pass).map((c) => c.name), error: out.error }));
process.exit(out.pass ? 0 : 1);
