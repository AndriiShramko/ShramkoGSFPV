// The independent check of lane m94-save (train 7): its own probe, on scans and paths the lane's probe did not take. Mouse and keys.
//   evening:<scan>:<adds>    Shift+G, Add here <adds> times with distances of its own each, a gate moved in the editor, Save; a fresh
//                            page has the same gates (1 cm); Add here there, Save, a fresh page again; Share opened by a friend; one
//                            size up, Share; Add here at the new size, Share before the save, Save, Share after it
//   zigzag:<scan>            a course, one size up, Add here, one size down, Add here: the shared link opens the same course
//   old:<id>                 a course saved on the live site: loads gate for gate, is shared, opened in the editor, a gate moved, saved
//   level:<saved|shared|edited|dirty|room>:<quick|slow>   key P, another level: a course of that level, or a line on the screen
//   upright:<frame ms>       the editor's test flight crashed on frames so long, the next one: upright
//   notice:<w>x<h>           a gate standing under the notice's old place is taken by the mouse; the notice's button closes it after
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { pickBrowser } from '../src/chrome.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const [dist, outFile, list] = process.argv.slice(2), env = process.env;
const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const PORT = Number(env.PORT || 8940), API = `http://127.0.0.1:${PORT + 1}`, ORIGIN = `http://localhost:${PORT}`;
const CACHE = env.CACHE, TEMP = env.TEMP_DIR, CASE_S = Number(env.CASE_S || 900), LOAD_MS = Number(env.LOAD_MS || 180000);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn, ok, ms, step = 150) {
    const t0 = Date.now();
    for (;;) { const v = await fn(); if (ok(v) || Date.now() - t0 > ms) return v; await sleep(step); }
}
const READ = () => {
    const g = window.__gsfpv || {}, c = g.course || {}, tr = g.session && g.session.transform;
    let poses = [], v = null;
    try { poses = c.gatePoses ? c.gatePoses() : []; } catch { /* none */ }
    try { v = window.__gsfpvEditView ? window.__gsfpvEditView() : null; } catch { /* closed */ }
    const seen = (q) => [...document.querySelectorAll(q)].filter((e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' && Number(getComputedStyle(e).opacity) > 0.1);
    return {
        source: c.source ?? null, id: c.track ? c.track.id : null, version: c.track ? c.track.version : null, link: c.link ?? null, saved: c.saved ?? null, level: c.request ? c.request.level : null,
        progress: c.progress ?? null, problem: c.problem ?? null, size: tr ? tr.s : null, on: !!c.on,
        gates: tr ? poses.map((q) => q.pos.map((p, i) => (p - (tr.t[i] || 0)) / tr.s)) : [], flown: poses.map((q) => q.pos),
        box: seen('[data-testid="gen-noroom"]').map((e) => e.textContent.trim().slice(0, 160))[0] ?? null, dialog: !!document.querySelector('[data-testid=gen-dialog]'), menu: seen('.pause-menu').length > 0,
        editor: !!(c.editor && c.editor.open), selected: c.editor ? c.editor.selected : null, changed: !!(c.editor && c.editor.changed), mode: v ? v.mode : null, points: v ? v.gates : null,
        lines: seen('.hud-note, .scene-note, .hud-flash, .toast, [data-testid="course-line"]').map((e) => e.textContent.replace(/\s+/g, ' ').trim().slice(0, 160)),
        search: location.search, rooms: g.rooms ? { state: g.rooms.state, link: g.rooms.link ?? null, board: g.rooms.board ? g.rooms.board.course : null } : null
    };
};
/** the farthest a gate stands from its twin, m of the flown world; null: another number of gates */
const apart = (a, b, size) => (!a.length || a.length !== b.length ? null : Math.max(...a.map((g, i) => Math.hypot(...g.map((x, k) => x - b[i][k])) * size)));
const cm = (m) => (m === null ? null : Math.round(m * 1e4) / 1e4);

const kids = [], live = readdirSync(CACHE).map((f) => /^([0-9a-f]+-[0-9a-f]{8})\.v(\d+)\.json$/.exec(f)).filter(Boolean).map((m) => ({ id: m[1], v: Number(m[2]) }));
const newest = (id) => Math.max(...live.filter((x) => x.id === id).map((x) => x.v));
async function serve() {
    const data = join(TEMP, `r-api-${PORT}`);
    for (const { id, v } of live) {
        const d = join(data, 'tracks', id.split('-')[0], id);
        mkdirSync(d, { recursive: true });
        writeFileSync(join(d, `v${v}.json`), readFileSync(join(CACHE, `${id}.v${v}.json`)));
    }
    const meta = `import json, sys
from pathlib import Path
sys.path.insert(0, sys.argv[1])
import tracks
root = Path(sys.argv[2])
st = tracks.TrackStore(lambda: root, free_bytes=lambda: 10 ** 12, min_free_bytes=lambda: 0)
for d in sorted((root / 'tracks').glob('*/*')):
    m = st._meta(d.name)
    got = {int(f.stem[1:]): json.loads(f.read_bytes()) for f in d.glob('v*.json')}
    m['versions'] = [{'n': n, 'created': t.get('created'), 'editor': tracks._mark(t.get('author')), **tracks._summary(t)} for n, t in sorted(got.items())]
    st._put(m)
`;
    writeFileSync(join(TEMP, `meta-${PORT}.py`), meta);
    const { spawnSync } = require('node:child_process');
    const m = spawnSync('python', ['-X', 'utf8', join(TEMP, `meta-${PORT}.py`), join(REPO, 'apps', 'api'), data], { encoding: 'utf8' });
    if (m.status !== 0) throw new Error(`the API's copy: ${m.stderr.slice(-300)}`);
    kids.push(spawn('python', ['-X', 'utf8', join(REPO, 'apps', 'api', 'server.py')], { env: { ...env, DATA_DIR: data, PORT: String(PORT + 1), TG_BOT_TOKEN: '', TG_CHAT_ID: '', MIN_FREE_GB: '0' }, stdio: 'ignore' }));
    kids.push(spawn(process.execPath, [join(REPO, 'tools', 'bench', 'scripts', 'serve-csp.mjs'), resolve(dist), String(PORT)], { env: { ...env, API_PROXY: API }, stdio: 'ignore' }));
    const up = (u) => fetch(u).then((r) => r.ok, () => false);
    if (!(await until(async () => (await up(`${API}/api/health`)) && (await up(`${ORIGIN}/en/fly/`)), (v) => v, 30000, 300))) throw new Error('the local site or its API did not answer');
}

class Page {
    constructor(res, origin = ORIGIN, view = [1536, 730]) { Object.assign(this, { res, origin, view, posts: [] }); }
    async start(browser) {
        this.ctx = await browser.newContext({ viewport: { width: this.view[0], height: this.view[1] }, deviceScaleFactor: 1.25 });
        await this.ctx.route((u) => /google-analytics|googletagmanager|doubleclick/.test(u.host), (r) => r.abort());
        await this.ctx.route((u) => (u.pathname.startsWith('/api/') || /^\/s\//.test(u.pathname)) && !u.pathname.startsWith('/api/rooms'), async (route) => {
            const u = new URL(route.request().url());
            if (u.pathname === '/api/catalog') return route.fulfill({ contentType: 'application/json', body: readFileSync(join(CACHE, 'catalog.json'), 'utf8') });
            try { await route.fulfill({ response: await route.fetch({ url: `${API}${u.pathname}${u.search}` }) }); } catch { await route.abort().catch(() => undefined); }
        });
        this.p = await this.ctx.newPage();
        this.p.on('pageerror', (e) => this.res.errors.push(String(e.message).slice(0, 200)));
        this.p.on('response', async (r) => {
            if (r.request().method() !== 'POST' || !/^\/api\/(tracks|share)/.test(new URL(r.url()).pathname)) return;
            const body = r.request().postDataJSON?.() ?? null, j = await r.json().catch(() => null);
            this.posts.push({ to: new URL(r.url()).pathname, status: r.status(), id: j?.id ?? null, version: j?.version ?? null, error: j?.error ?? null, sentId: body?.id ?? null, course: body?.course ? Object.keys(body.course)[0] : null });
        });
        return this;
    }
    read() { return this.p.evaluate(READ); }
    until(ok, ms) { return until(() => this.read(), ok, ms); }
    async open(address) {
        const u = new URL(address, this.origin);
        for (const [k, v] of Object.entries({ nowarn: '1', render: 'off', 'set.input.howToFly': 'false', 'set.input.play': 'easy' })) u.searchParams.set(k, v);
        await this.p.goto(u.href, { waitUntil: 'load', timeout: LOAD_MS });
        await this.p.waitForFunction(() => ['ready', 'error'].includes(window.__gsfpv && window.__gsfpv.status), null, { timeout: LOAD_MS, polling: 250 });
        if (await this.p.waitForSelector('.screen.radio [data-action=radio-keyboard]', { timeout: 4000 }).then(() => true, () => false)) await this.p.locator('[data-action=radio-keyboard]').click();
        await this.p.waitForFunction(() => !!(window.__gsfpv.session && window.__gsfpv.session.collision), null, { timeout: LOAD_MS, polling: 250 });
        await this.p.evaluate(() => { window.__at = null; const s = window.__gsfpv.session, was = s.runner.onStep; s.runner.onStep = (sim) => { was?.(sim); const p = window.__at, a = sim.s; if (!p) return; [a[0], a[1], a[2]] = p; a[3] = a[4] = a[5] = 0; a[6] = 1; a[7] = a[8] = a[9] = 0; }; });
    }
    at(sel) {
        return this.p.evaluate((q) => {
            const e = [...document.querySelectorAll(q)].find((x) => x.getClientRects().length && !x.disabled);
            if (!e) return null;
            e.scrollIntoView({ block: 'nearest' });
            const b = e.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2, hit = document.elementFromPoint(x, y);
            return { x, y, free: !!hit && (e.contains(hit) || hit.contains(e)), over: hit ? `${hit.tagName}.${hit.className}`.slice(0, 80) : 'outside' };
        }, sel);
    }
    async click(sel, wait = 4000) {
        const a = await until(() => this.at(sel), (v) => !!v && v.free, wait);
        if (!a) return false;
        if (!a.free) (this.res.covered ??= []).push(`${sel} under ${a.over}`);
        await this.p.mouse.click(a.x, a.y);
        await sleep(200);
        return true;
    }
    key(k) { return this.p.keyboard.press(k); }
    async menu(id) {
        if (!(await this.read()).menu) await this.key('KeyP');
        if (!(await this.until((s) => s.menu, 6000)).menu) return false;
        await sleep(900);
        if (await this.click(`.pause-menu [data-action="${id}"]`, 500)) return true;
        await this.click('.pause-menu [data-action="menu-more"]', 500);
        return this.click(`.pause-menu [data-action="${id}"]`, 1500);
    }
    async build(gaps, add) {
        const before = await this.read();
        await this.key('Shift+KeyG');
        if (!(await this.until((s) => s.dialog, 8000)).dialog) throw new Error('no dialog after Shift+G');
        await this.click('[data-testid=gen-dialog] [data-action=gen-level-medium]');
        if (!(await this.click(`[data-testid=gen-dialog] [data-action=${add ? 'gen-where-add' : 'gen-where-here'}]`))) throw new Error(`no ${add ? 'Add here' : 'Here'} in the dialog`);
        for (const [i, id] of ['gen-gap-min', 'gen-gap-max'].entries()) { await this.p.click(`[data-testid=${id}]`, { clickCount: 3, timeout: 6000 }); await this.p.keyboard.type(String(gaps[i])); }
        await this.click('[data-testid=gen-dialog] [data-action=gen-build]');
        const t0 = Date.now(), n = before.gates.length;
        const s = await this.until((x) => !x.dialog && !x.progress && ((add ? x.gates.length > n : x.source === 'generated' && x.gates.length > 0 && x.id !== before.id) || (Date.now() - t0 > 2000 && (x.box || (x.problem && x.problem !== before.problem)))), 70000);
        await sleep(600);
        return s;
    }
    /** Add here at a gate of the course so far, another gate when no part fits there */
    async add(gaps) {
        const was = await this.read(), n = was.gates.length, said = [];
        for (const i of [n - 1, Math.floor(n / 2), 0, Math.floor(n / 4)]) {
            await this.p.evaluate((q) => { window.__at = q; }, was.flown[i]);
            await sleep(500);
            const s = await this.build(gaps, true);
            if (s.gates.length > n) {
                await this.p.evaluate(() => { window.__at = null; });
                const kept = was.gates.every((g) => s.gates.some((h) => Math.hypot(...h.map((x, k) => x - g[k])) * was.size < 0.01));
                if (!kept) this.res.why.push('Add here moved a gate that was there');
                return s;
            }
            said.push(s.box ?? s.problem);
            await this.click('[data-testid=gen-noroom] .panel-x', 300);
        }
        throw new Error(`Add here at 4 places gave nothing: ${JSON.stringify(said).slice(0, 300)}`);
    }
    async editor() {
        await this.key('Shift+KeyB');
        if (!(await this.until((s) => s.editor && s.mode === 'edit', 20000)).editor) throw new Error('the editor did not open');
        await sleep(1200);
    }
    /** a gate chosen by key Tab and moved 3 steps by the arrow */
    async moveGate() {
        const was = await this.read();
        await this.key('Tab');
        await sleep(200);
        for (let i = 0; i < 3; i++) { await this.key('ArrowRight'); await sleep(120); }
        const s = await this.until((x) => x.changed, 4000), moved = apart(was.gates, s.gates, s.size);
        if (!s.changed || !(moved > 0.05)) throw new Error(`no gate moved: ${moved}`);
        return s;
    }
    async saved(from) { return until(() => this.posts.slice(from).find((x) => x.to.startsWith('/api/tracks')) ?? null, (v) => !!v, 20000); }
    async saveInEditor() {
        const from = this.posts.length, posted = () => this.posts.length > from;
        await this.click('.ce-topbar [data-top="save"]');
        await sleep(500);
        const name = this.p.locator('.course-editor .ce-name').first();
        if ((await name.isVisible().catch(() => false)) && !(await name.inputValue())) { await name.click({ timeout: 3000 }); await this.p.keyboard.type('Probe'); await this.click('.ce-topbar [data-top="save"]'); }
        await until(async () => posted() || (await this.click('[data-testid="save-as-is"]', 100)), (v) => v, 12000);
        const p = await this.saved(from);
        await sleep(800);
        return p;
    }
    async saveInMenu() { const from = this.posts.length; if (!(await this.menu('pause.course.save'))) throw new Error('no Save in the pause menu'); const p = await this.saved(from); if ((await this.read()).menu) await this.key('KeyP'); await sleep(500); return p; }
    async share() {
        const from = this.posts.length;
        await this.key('KeyL');
        if (!(await until(() => this.p.evaluate(() => !!document.querySelector('.panel.share')), (v) => v, 6000))) throw new Error('key L opened no Share');
        const r = await until(() => this.p.evaluate(() => ({ fly: document.querySelector('[data-testid="share-fly-url"]')?.value ?? null, url: document.querySelector('[data-testid="share-url"]:not([hidden])')?.value || null, note: document.querySelector('[data-testid="share-note"]')?.textContent ?? null })), (v) => !!v.fly || !!v.url, 60000, 300);
        await this.key('Escape');
        await sleep(400);
        const link = r.fly ?? r.url, post = this.posts.slice(from).find((x) => x.to === '/api/share');
        return { link, course: link ? new URL(link).searchParams.get('course') : null, note: r.note, post: post ? `${post.status} ${post.course}` : null };
    }
    /** 'Leave without saving' of the exit question */
    async without() {
        const b = await until(() => this.p.evaluate(() => { const all = [...document.querySelectorAll('button')].filter((e) => e.getClientRects().length), e = all.find((x) => /without saving/i.test(x.textContent)); if (!e) return { no: all.map((x) => x.textContent.trim().slice(0, 24)).slice(-8) }; const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }), (v) => !v.no, 4000);
        if (b.no) throw new Error(`no Leave without saving: ${JSON.stringify(b.no)}`);
        await this.p.mouse.click(b.x, b.y);
        if ((await this.until((s) => !s.editor, 6000)).editor) throw new Error('the editor stayed');
    }
    async leave() { await this.key('Escape'); await this.until((s) => !s.editor, 6000); return !(await this.read()).editor; }
}

/** a fresh browser on an address has the gates of `was` */
async function same(browser, res, what, address, was, origin = ORIGIN) {
    const f = await new Page(res, origin).start(browser);
    await f.open(address);
    const s = await f.until((x) => x.gates.length === was.gates.length && !x.progress, 150000);
    await sleep(500);
    const m = apart(was.gates, s.gates, Math.max(was.size, s.size));
    (res.steps ??= []).push({ what, gates: `${s.gates.length} of ${was.gates.length}`, apartM: cm(m), source: s.source, id: String(s.id).slice(0, 50) });
    if (m === null || m > 0.01) res.why.push(`${what}: other gates (${s.gates.length} of ${was.gates.length}, ${cm(m)} m)`);
    return f;
}
const took = (res, what, p) => { (res.steps ??= []).push({ what, status: p?.status ?? null, id: p?.id ?? null, sent: p?.sentId ? `${p.sentId.slice(0, 12)}.. (${p.sentId.length})` : null, error: p?.error ?? undefined }); if (p?.status !== 201) throw new Error(`${what}: not saved (${JSON.stringify(p)})`); };

async function resize(a, dir) {
    const was = await a.read();
    if (!(await a.menu(`scale-${dir}`))) throw new Error('no size button in the menu');
    await sleep(500);
    if ((await a.read()).menu) await a.key('KeyP');
    const s = await a.until((x) => !x.menu && x.size !== was.size && x.gates.length === was.gates.length && !x.progress, 90000);
    if (s.size === was.size || s.gates.length !== was.gates.length) throw new Error(`size ${dir}: ${was.size} to ${s.size}, gates ${s.gates.length} of ${was.gates.length}`);
    await sleep(1200);
    return a.read();
}
async function shared(browser, res, a, what) {
    const was = await a.read(), l = await a.share();
    (res.steps ??= []).push({ what, course: l.course ? `${l.course.slice(0, 40)} (${l.course.length})` : null, post: l.post, note: l.note });
    if (!l.course) return l.note ? undefined : res.why.push(`${what}: the link holds no course and nothing says so`);
    const f = await same(browser, res, `${what}, opened`, l.link, was);
    await f.ctx.close();
}

const GAPS = [[10, 17], [9, 14], [12, 13], [8, 15], [11, 16]];
const CASES = {
    async evening({ browser, res }, scan, adds) {
        const a = await new Page(res).start(browser);
        await a.open(`/en/fly/?scene=${scan}`);
        let s = await a.build(GAPS[0], false);
        if (s.source !== 'generated' || !s.gates.length) throw new Error(`no first course: ${s.box ?? s.problem}`);
        for (let i = 1; i <= Number(adds); i++) s = await a.add(GAPS[i]);
        res.course = { gates: s.gates.length, parts: String(s.id).split('_').length, chars: String(s.id).length };
        await a.editor();
        await a.moveGate();
        const p1 = await a.saveInEditor();
        took(res, 'save 1 (editor)', p1);
        const was = await a.read();
        await a.ctx.close();
        const b = await same(browser, res, 'loaded', `/en/fly/?scene=${scan}&course=${p1.id}.v${p1.version}`, was);
        const grown = await b.add(GAPS[3]);
        res.course.after = grown.gates.length;
        const p2 = await b.saveInMenu();
        took(res, 'save 2 (menu, Add here on the loaded course)', p2);
        if (p2.id === p1.id) res.why.push('the second course took the id of the first');
        const c = await same(browser, res, 'loaded again', `/en/fly/?scene=${scan}&course=${p2.id}.v${p2.version}`, grown);
        await c.ctx.close();
        const f = await same(browser, res, 'the first one still is itself', `/en/fly/?scene=${scan}&course=${p1.id}.v${p1.version}`, was);
        await f.ctx.close();
        await shared(browser, res, b, 'share of the saved one');
        const big = await resize(b, 'up');
        res.course.size = [grown.size, big.size];
        await shared(browser, res, b, 'share after the size');
        await b.add(GAPS[2]);
        await shared(browser, res, b, 'share of a part at the new size, not saved');
        const p3 = await b.saveInMenu();
        took(res, 'save 3 (at the new size)', p3);
        await shared(browser, res, b, 'share after save 3');
    },
    /** reload:<scan>:<adds|saved>: a gate moved, the editor's Save, then the page's OWN address: opened by a stranger, and reloaded by the pilot */
    async reload({ browser, res }, scan, way) {
        const a = await new Page(res).start(browser);
        if (way === 'saved') {
            const id = live.find((x) => x.id.startsWith(scan)).id;
            await a.open(`/en/fly/?scene=${scan}&course=${id}.v${newest(id)}`);
            await a.until((s) => s.source === 'server' && s.gates.length > 0, 90000);
        } else {
            await a.open(`/en/fly/?scene=${scan}`);
            const s = await a.build(GAPS[0], false);
            if (s.source !== 'generated' || !s.gates.length) throw new Error(`no first course: ${s.box ?? s.problem}`);
            for (let i = 1; i <= Number(way); i++) await a.add(GAPS[i]);
        }
        const plain = await a.read();
        await a.editor();
        await a.moveGate();
        const p = await a.saveInEditor();
        took(res, 'save (editor)', p);
        const was = await a.read(), named = () => new URL(a.p.url()).searchParams.get('course');
        if (!(await a.leave())) await a.without();
        const course = named();
        res.reload = { savedAs: `${p.id}.v${p.version}`, address: course ? course.slice(0, 60) : null, namesTheSaved: course === `${p.id}.v${p.version}` };
        const here = a.p.url();
        for (const who of ['stranger', 'pilot']) {
            const b = who === 'pilot' ? a : await new Page(res).start(browser);
            await b.open(here);
            const n = await b.until((s) => s.gates.length === was.gates.length && !s.progress, 60000);
            const off = n.gates.length === was.gates.length ? apart(was.gates, n.gates, n.size) : null;
            res.reload[who] = { gates: [was.gates.length, n.gates.length], offM: off, offFromUnedited: n.gates.length === plain.gates.length ? apart(plain.gates, n.gates, n.size) : null, source: n.source, box: n.box ?? null };
            if (off === null || off > 0.01) res.why.push(`${who}: the page's own address opens other gates than the saved ones (${off} m)`);
            if (b !== a) await b.ctx.close();
        }
    },
    async zigzag({ browser, res }, scan) {
        const a = await new Page(res).start(browser);
        await a.open(`/en/fly/?scene=${scan}`);
        await a.build(GAPS[0], false);
        await resize(a, 'up');
        await a.add(GAPS[1]);
        const back = await resize(a, 'down');
        const s = await a.add(GAPS[2]);
        res.course = { gates: s.gates.length, sizes: [back.size, s.size], link: s.link ? s.link.length : null };
        await shared(browser, res, a, 'share after up, Add, down, Add');
    },
    async old({ browser, res }, id) {
        const v = newest(id), t = JSON.parse(readFileSync(join(CACHE, `${id}.v${v}.json`), 'utf8')), scan = id.split('-')[0];
        const a = await same(browser, res, 'loaded', `/en/fly/?scene=${scan}&course=${id}.v${v}`, { gates: t.gates.map((g) => g.pos), size: 1 });
        const s = await a.read();
        if (s.id !== id || s.source !== 'server') res.why.push(`the page names it ${s.id} from ${s.source}`);
        const was = await a.read(), l = await a.share();
        res.steps.push({ what: 'share', course: l.course, post: l.post });
        if (l.course !== `${id}.v${v}`) res.why.push(`the share names ${l.course}`);
        await a.editor();
        await a.moveGate();
        const p = await a.saveInEditor();
        took(res, 'edited and saved', p);
        if (p.id === id) res.why.push('another pilot wrote over a saved course');
        const now = await a.read();
        await (await same(browser, res, 'the edited one', `/en/fly/?scene=${scan}&course=${p.id}.v${p.version}`, now)).ctx.close();
        await (await same(browser, res, 'the old one still is itself', `/en/fly/?scene=${scan}&course=${id}.v${v}`, was)).ctx.close();
    },
    async level({ browser, res }, what, hand) {
        const scan = 'eb5f51dc', id = live.find((x) => x.id.startsWith(scan))?.id, sv = `/en/fly/?scene=${scan}&course=${id}.v${newest(id)}&set.course.level=beginner`;
        const a = await new Page(res).start(browser);
        let g = a, rig = null;
        try {
            if (what === 'saved') { await a.open(sv); await a.until((s) => s.source === 'server' && s.gates.length > 0, 90000); }
            if (what === 'edited' || what === 'dirty') {
                await a.open(sv);
                await a.until((s) => s.source === 'server' && s.gates.length > 0, 90000);
                await a.editor();
                await a.moveGate();
                if (what === 'edited') took(res, 'saved', await a.saveInEditor());
                if (!(await a.leave())) {
                    await a.without();
                }
            }
            if (what === 'shared') {
                await a.open(`/en/fly/?scene=${scan}`);
                await a.build(GAPS[0], false);
                await resize(a, 'up');
                const l = await a.share();
                if (!/^s\./.test(l.course ?? '')) throw new Error(`the share carries ${l.course}`);
                g = await new Page(res).start(browser);
                const u = new URL(l.link);
                u.searchParams.set('set.course.level', 'beginner');
                await g.open(u.pathname + u.search);
                await g.until((s) => s.gates.length > 0 && !s.progress, 90000);
            }
            if (what === 'room') {
                const { tsImport } = await import('tsx/esm/api');
                rig = await (await tsImport('../src/rooms-serve.ts', import.meta.url)).startRoomsRig(resolve(dist));
                a.origin = rig.origin;
                await a.open(`/en/fly/?scene=${scan}&rooms=1`);
                if (!(await a.menu('pause.rooms')) || !(await a.click('[data-action="rooms-create"]', 8000))) throw new Error('no room to open from the pause menu');
                const link = (await a.until((s) => s.rooms?.state === 'joined' && !!s.rooms.link, 25000)).rooms?.link;
                if (!link) throw new Error('no room');
                if ((await a.read()).menu) await a.key('KeyP');
                await sleep(500);
                const host = await a.build(GAPS[0], false);
                g = await new Page(res, rig.origin).start(browser);
                const u = new URL(link);
                u.searchParams.set('set.course.level', 'beginner');
                await g.open(u.pathname + u.search + u.hash);
                const got = await g.until((s) => s.gates.length === host.gates.length && !s.progress, 150000);
                if (got.gates.length !== host.gates.length) throw new Error('the guest did not get the room\'s course');
            }
            await sleep(1500);
            const was = await g.read();
            if (!was.gates.length) throw new Error('no course to press over');
            const lines = new Set(), pick = '.pause-menu [data-level="pro"]';
            await g.key('KeyP');
            const at = await until(() => g.p.evaluate((q) => { const b = document.querySelector(q); if (!b) return null; const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, pick), (v) => !!v, 8000, 10);
            if (!at) throw new Error('no level switch in the menu');
            if (hand === 'quick') { await sleep(120); await g.p.mouse.click(at.x, at.y); } else { await sleep(1500); await g.click(pick); }
            const menuLines = new Set(was.lines);
            const s = await until(async () => { const r = await g.read(); for (const l of [...r.lines, r.box, r.progress].filter(Boolean)) if (!menuLines.has(l)) lines.add(l); return r; }, (r) => (r.source === 'generated' && r.level === 'pro' && r.gates.length > 0 && !r.progress && r.id !== was.id) || r.box, 60000);
            const made = s.source === 'generated' && s.level === 'pro' && s.id !== was.id && s.gates.length > 0;
            await sleep(6000);
            const later = await g.read();
            res.level = { from: was.source, made, menu: s.menu, gates: [was.gates.length, s.gates.length, later.gates.length], said: [...lines].slice(0, 4), later: `${later.source} ${later.level}` };
            if (!made && !lines.size) res.why.push('silence: no course of the picked level and no line');
            if (s.menu && !made) res.why.push('the menu stayed open, nothing made');
            if (made && later.id !== s.id) res.why.push('the picked course was taken away again');
        } finally { await rig?.stop(); }
    },
    async roomlong({ browser, res }, scan) {
        const { tsImport } = await import('tsx/esm/api');
        const rig = await (await tsImport('../src/rooms-serve.ts', import.meta.url)).startRoomsRig(resolve(dist));
        try {
            const a = await new Page(res, rig.origin).start(browser);
            await a.open(`/en/fly/?scene=${scan}&rooms=1`);
            if (!(await a.menu('pause.rooms')) || !(await a.click('[data-action="rooms-create"]', 8000))) throw new Error('no room to open from the pause menu');
            const link = (await a.until((s) => s.rooms?.state === 'joined' && !!s.rooms.link, 25000)).rooms?.link;
            if (!link) throw new Error('no room');
            if ((await a.read()).menu) await a.key('KeyP');
            await sleep(500);
            await a.build(GAPS[0], false);
            await a.add(GAPS[1]);
            await a.add(GAPS[2]);
            const line = await until(async () => (await a.read()).lines.find((l) => /others in the room do not have/i.test(l)) ?? null, (v) => !!v, 6000);
            res.room = { line, board: (await a.read()).rooms.board };
            if (!line) res.why.push('no line on the screen says the room lacks the course');
            const p = await a.saveInMenu();
            took(res, 'saved for the room', p);
            const was = await a.until((s) => s.rooms?.board === `${p.id}.v1`, 15000);
            res.room.after = was.rooms.board;
            const u = new URL(link);
            await (await same(browser, res, 'the guest', u.pathname + u.search + u.hash, was, rig.origin)).ctx.close();
        } finally { await rig.stop(); }
    },
    async upright({ browser, res }, frame) {
        const id = live.find((x) => x.id.startsWith('eb5f51dc')).id, a = await new Page(res).start(browser);
        await a.open(`/en/fly/?scene=eb5f51dc&course=${id}.v${newest(id)}`);
        await a.until((s) => s.source === 'server' && s.gates.length > 0, 90000);
        await a.editor();
        const state = () => a.p.evaluate(() => { const s = window.__gsfpv.session.sim.s, b = document.querySelector('.ce-topbar [data-top="fly"]'); return { armed: s[34], crashed: s[35], sw: s[36], button: b?.textContent.trim().slice(0, 24) ?? null, line: (document.querySelector('.ce-topbar')?.textContent ?? '').replace(/\\s+/g, ' ').slice(-120) }; });
        const fly = async () => {
            const before = await state();
            await a.click('.ce-topbar [data-top="fly"]');
            if ((await a.until((s) => s.mode === 'fly', 9000)).mode === 'fly') return true;
            const lost = { before, after: await state(), again: [] };
            for (let i = 0; i < 3; i++) { await a.click('.ce-topbar [data-top="fly"]'); const f = (await a.until((s) => s.mode === 'fly', 5000)).mode === 'fly'; lost.again.push(f); if (f) break; }
            (res.lost ??= []).push(lost);
            return lost.again.at(-1);
        };
        res.up = [];
        await a.p.evaluate((ms) => { const slow = () => { const t = performance.now(); while (performance.now() - t < ms); requestAnimationFrame(slow); }; requestAnimationFrame(slow); }, Number(frame));
        for (const [k, wait] of [['ArrowRight', 100], ['ArrowUp', 900], ['ArrowLeft', 2500]]) {
            if (!(await fly())) return res.why.push(`the test flight before the crash with ${k} did not begin`);
            await a.p.keyboard.down(k);
            await sleep(500);
            await a.p.evaluate(() => { const s = window.__gsfpv.session.sim.s; s[35] = 1; s[34] = 0; });
            await sleep(400);
            await a.p.keyboard.up(k);
            if ((await a.until((s) => s.mode === 'edit', 8000)).mode !== 'edit') return res.why.push('the crash did not lead back to the edit view');
            await sleep(wait);
            if (!(await fly())) return res.why.push(`the flight ${wait} ms after the crash with ${k} did not begin`);
            const up = await a.p.evaluate(() => { const q = window.__gsfpv.session.sim.s; return 1 - 2 * (q[7] * q[7] + q[9] * q[9]); });
            res.up.push(Math.round(up * 100) / 100);
            if (up < 0.9) res.why.push(`${wait} ms after the crash with ${k} the flight begins turned over (${up.toFixed(2)})`);
            await a.click('.ce-topbar [data-top="fly"]');
            await a.until((s) => s.mode === 'edit', 8000);
            await sleep(500);
        }
        if (res.lost) res.why.push(`${res.lost.length} Fly presses were lost`);
    },
    /** press:<frame ms>:<wait ms>: 8 times a crash of the test flight, then Fly after the wait; a pilot's own pace elsewhere (1 s) */
    async press({ browser, res }, frame, wait) {
        const id = live.find((x) => x.id.startsWith('eb5f51dc')).id, a = await new Page(res).start(browser);
        await a.open(`/en/fly/?scene=eb5f51dc&course=${id}.v${newest(id)}`);
        await a.until((s) => s.source === 'server' && s.gates.length > 0, 90000);
        await a.editor();
        await a.p.evaluate((ms) => {
            const log = window.__log = [], t0 = performance.now(), note = (w) => log.push(`${Math.round(performance.now() - t0)} ${w}`);
            addEventListener('gsfpv:kb-arm-set', (e) => note(`SET ${e.detail}`), true);
            addEventListener('gsfpv:kb-arm-stop', () => note('STOP'), true);
            window.__note = note;
            let was = '';
            const slow = () => {
                const s = window.__gsfpv.session.sim.s, v = window.__gsfpvEditView?.(), now = `${v ? v.mode : '-'} armed${s[34]} crash${s[35]} sw${s[36]}`;
                if (now !== was) note(was = now);
                const t = performance.now();
                while (performance.now() - t < ms);
                requestAnimationFrame(slow);
            };
            requestAnimationFrame(slow);
        }, Number(frame));
        const press = async (want, what) => {
            await a.p.evaluate((w) => window.__note(w), `PRESS ${what}`);
            await a.click('.ce-topbar [data-top="fly"]');
            return (await a.until((s) => s.mode === want, 6000)).mode === want;
        };
        res.press = { flew: 0, lost: 0, upright: 0, startLost: 0, backLost: 0, dropped: 0, startDropped: 0, starts: 0, traces: [] };
        const r = res.press, tail = async (what) => { if (r.traces.length < 4) r.traces.push([what, ...(await a.p.evaluate(() => window.__log.slice(-14)))]); };
        for (let i = 0; i < 8; i++) {
            await sleep(1000);
            if (!(await press('fly', 'start'))) { r.startLost++; await tail('start lost'); if (!(await press('fly', 'start again'))) throw new Error('two presses, no flight'); }
            r.starts++;
            await sleep(1200);
            if ((await a.read()).mode !== 'fly') { r.startDropped++; await tail('start dropped'); await press('fly', 'start after a drop'); await sleep(1200); }
            await a.p.keyboard.down('ArrowRight');
            await sleep(400);
            await a.p.evaluate(() => { const s = window.__gsfpv.session.sim.s; s[35] = 1; s[34] = 0; window.__note('CRASH'); });
            await sleep(300);
            await a.p.keyboard.up('ArrowRight');
            if ((await a.until((s) => s.mode === 'edit', 8000)).mode !== 'edit') { await tail('no edit view'); throw new Error('the crash did not lead back to the edit view'); }
            await sleep(Number(wait));
            const flew = await press('fly', 'after the crash');
            if (!flew) { r.lost++; await tail('lost after the crash'); if (!(await press('fly', 'after the crash again'))) throw new Error('two presses after the crash, no flight'); } else r.flew++;
            const up = await a.p.evaluate(() => { const q = window.__gsfpv.session.sim.s; return 1 - 2 * (q[7] * q[7] + q[9] * q[9]); });
            if (up > 0.9) r.upright++;
            await sleep(1200);
            if (flew && (await a.read()).mode !== 'fly') { r.dropped++; await tail('dropped after the crash'); continue; }
            if (!(await press('edit', 'back'))) { r.backLost++; await tail('back lost'); await press('edit', 'back again'); }
        }
        if (r.lost || r.dropped || r.upright < 8) res.why.push(`${r.lost} of 8 Fly presses after a crash lost, ${r.dropped} flights ended by themselves, ${r.upright} of 8 upright`);
    },
    async notice({ browser, res }, view) {
        const id = live.find((x) => x.id.startsWith('d752c7bd')).id, a = await new Page(res, ORIGIN, view.split('x').map(Number)).start(browser);
        await a.open(`/en/fly/?scene=d752c7bd&course=${id}.v${newest(id)}`);
        await a.until((s) => s.source === 'server' && s.gates.length > 0, 90000);
        const note = () => a.p.evaluate(() => { const e = document.querySelector('[data-testid="gpu-hint"]'); if (!e || !e.getClientRects().length || getComputedStyle(e).visibility === 'hidden') return null; const r = e.getBoundingClientRect(); return { r: [r.left, r.top, r.right, r.bottom].map(Math.round), chars: e.textContent.length }; });
        const first = await until(note, (v) => !!v, 20000);
        if (!first) throw new Error('the notice did not come');
        const [l, t, r, b] = first.r, inside = (p) => p[0] > l + 4 && p[0] < r - 4 && p[1] > t + 4 && p[1] < b - 4;
        await a.editor();
        res.notice = { old: first.r, inEditor: await note() };
        if (res.notice.inEditor) res.why.push('the notice is still drawn in the edit view');
        // a gate is put under the notice's old place by the pilot's own Add gate, then another one is chosen, then that gate is taken by the mouse
        const free = (p) => a.p.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return e ? (e.tagName === 'CANVAS' ? 'canvas' : `${e.tagName}.${e.className}`.slice(0, 60)) : 'outside'; }, p);
        const spots = [0.5, 0.3, 0.7, 0.15, 0.85].flatMap((fx) => [0.5, 0.25, 0.75].map((fy) => [Math.round(l + (r - l) * fx), Math.round(t + (b - t) * fy)]));
        res.notice.over = {};
        for (const p of spots) { const e = await free(p); res.notice.over[e] = (res.notice.over[e] ?? 0) + 1; }
        const taken = async () => {
            const s = await a.read();
            for (const [i, p] of (s.points ?? []).entries()) {
                if (!p || !(p[2] > 0) || !inside(p) || (await free(p)) !== 'canvas') continue;
                if (s.selected === i) { await a.key('Tab'); await sleep(300); }
                const was = (await a.read()).selected;
                const q = (await a.read()).points[i];
                await a.p.mouse.click(q[0], q[1]);
                await sleep(400);
                const now = (await a.read()).selected;
                (res.notice.tried ??= []).push({ gate: i, at: q, was, now });
                if (now === i && was !== i) return true;
            }
            return false;
        };
        let ok = await taken();
        for (let i = 0; i < spots.length && !ok; i++) {
            if ((await free(spots[i])) !== 'canvas') continue;
            const n = (await a.read()).gates.length;
            await a.click('.ce-topbar [data-top="add"]', 1500);
            await sleep(300);
            // Add may ask which piece: a single gate
            await a.click('[data-piece="gate"], [data-piece="ring"], [data-add="ring"]', 400);
            await a.p.mouse.click(...spots[i]);
            await sleep(1200);
            (res.notice.added ??= []).push([n, (await a.read()).gates.length]);
            ok = await taken();
        }
        res.notice.taken = ok;
        if (!ok) res.why.push('no gate under the old place could be taken');
        if (!(await a.leave())) {
            await a.without();
        }
        await sleep(800);
        const after = await until(note, (v) => !!v, 5000);
        res.notice.after = after;
        if (!after || after.chars !== first.chars) res.why.push('after the editor the notice is not back with its text');
        else { await a.click('[data-action="gpu-hint-ok"]'); if (await until(note, (v) => !v, 3000)) res.why.push('its button does not close it'); }
    }
};

const out = { probe: 'r-m94-save-check', cases: [] };
try {
    await serve();
    for (const name of list.split(',')) {
        const [kind, ...args] = name.split(':'), res = { name, pass: false, why: [], errors: [] }, t0 = Date.now();
        const browser = await chromium.launch({ ...pickBrowser({ expected: chromium.executablePath() }).launch, headless: true });
        let timer;
        const end = new Promise((_, no) => { timer = setTimeout(() => no(new Error(`no end after ${CASE_S} s`)), CASE_S * 1000); });
        try { await Promise.race([CASES[kind]({ browser, res }, ...args), end]); } catch (e) { res.why.push(`stopped: ${String(e?.message ?? e).split('\n')[0].slice(0, 400)}`); }
        clearTimeout(timer);
        await Promise.race([browser.close().catch(() => undefined), sleep(8000)]);
        if (res.errors.length) res.why.push(`page errors: ${res.errors[0]}`);
        res.pass = res.why.length === 0;
        res.seconds = Math.round((Date.now() - t0) / 1000);
        out.cases.push(res);
        console.log(`${name} ${res.pass ? 'PASS' : 'FAIL'} ${res.seconds} s ${JSON.stringify(res.why)}`);
    }
} catch (e) { out.error = String(e?.message ?? e); console.log(out.error); }
for (const k of kids) k.kill();
out.pass = !out.error && out.cases.every((c) => c.pass);
mkdirSync(dirname(resolve(outFile)), { recursive: true });
writeFileSync(outFile, JSON.stringify(out, null, 1));
process.exit(out.pass ? 0 : 1);
