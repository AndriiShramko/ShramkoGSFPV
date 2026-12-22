// Fifth check of lane m92-gen: what a scene change leaves of a course being made, and what of the new scene it must not end.
//   npx tsx tools/bench/scripts/ctl5-scene.mjs <dist> <outfolder> "do=plain,k=20,t=6,how=key" ...
// do: plain | addfly | addedit | walls | openpress (Shift+B on a scene with no course, then the change) | adds (a link with Add here parts) |
//     savedgone (a saved course's answer is late, the scene goes) | default (the new scene has a default course) | links (one g2 link, saved, shared) |
//     room (guest=adopt | own | check: what the guest's page does while the vote moves the room)
import { cpSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { pickBrowser } from '../src/chrome.mjs';
import { startRoomsRig } from '../src/rooms-serve.ts';
const { chromium } = createRequire(import.meta.url)('playwright');
const [dist, outDir, ...specs] = process.argv.slice(2);
const CACHE = process.env.CACHE, SAVED = { '39e63ce9': '39e63ce9-a6c91c79', '887f27aa': '887f27aa-830e1273' }, KEEP = ['7a475d38', '39e63ce9', '887f27aa', 'd10c5638'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const slow = (k) => {
    if (k <= 1) return dist;
    const root = join(process.env.TEMP_DIR ?? outDir, `dist-k${k}`);
    cpSync(dist, root, { recursive: true });
    const pre = `(()=>{const n=performance.now.bind(performance);let l=n();performance.now=()=>{const t=n(),e=t+Math.min(t-l,300)*${k - 1};while(n()<e);return l=n();};})();`;
    let done = 0;
    const walk = (d) => { for (const f of readdirSync(d, { withFileTypes: true })) { const p = join(d, f.name); if (f.isDirectory()) walk(p); else if (/^worker-[\w-]+\.js$/.test(f.name)) { writeFileSync(p, pre + readFileSync(p, 'utf8')); done++; } } };
    walk(root);
    if (!done) throw new Error('no course worker file');
    return root;
};
const roots = new Map(), rootOf = (k) => { if (!roots.has(k)) roots.set(k, slow(k)); return roots.get(k); };
let port = 8790; const sites = new Map();
async function siteOf(k) {
    if (sites.has(k)) return sites.get(k);
    const p = port++, s = spawn(process.execPath, ['tools/bench/scripts/serve-csp.mjs', rootOf(k), String(p)], { stdio: 'ignore' }), url = `http://localhost:${p}`;
    process.on('exit', () => s.kill());
    for (let i = 0; i < 80 && !(await fetch(`${url}/en/fly/`).then((r) => r.ok, () => false)); i++) await sleep(500);
    sites.set(k, url);
    return url;
}
const READ = () => {
    const g = window.__gsfpv || {}, c = g.course || {}, txt = (q) => { const e = document.querySelector(q); return e && !e.hidden && e.checkVisibility() ? e.textContent : null; };
    let poses = []; try { poses = c.gatePoses ? c.gatePoses() : []; } catch { poses = []; }
    return { gates: c.gates || 0, poses: JSON.stringify(poses.map((q) => q.pos.map((v) => Math.round(v * 100)))), progress: c.progress ?? null, problem: c.problem ?? null, said: txt('[data-testid="gen-progress"]'), box: txt('[data-testid="gen-noroom"]'),
        dialog: !!document.querySelector('[data-testid=gen-dialog]'), source: c.source ?? null, on: c.on ?? null, link: c.link ?? null, track: c.track?.id ?? null, def: c.defaultCourse ?? null, edit: !!c.editor?.open, url: new URL(location.href).searchParams.get('course'),
        scene: g.session?.scene?.id ?? null, walls: !!g.session?.collision, sw: g.sceneSwitch?.state ?? null, paused: g.session?.paused ?? null };
};
const poll = async (page, ms, ok) => { const t0 = Date.now(); for (;;) { const s = await page.evaluate(READ); if (ok(s) || Date.now() - t0 > ms) return { s, ok: !!ok(s), ms: Date.now() - t0 }; await sleep(150); } };
const workers = (page) => page.workers().filter((w) => /\/worker-[\w-]+\.js/.test(w.url())).length;
const cat = (def, bare) => { const c = JSON.parse(readFileSync(join(CACHE, 'catalog.json'), 'utf8')); c.scenes = c.scenes.filter((s) => KEEP.includes(s.id) || (bare && s.id === '287fe02f')); for (const s of c.scenes) if (def && SAVED[s.id] && s.id === def) s.defaultCourse = SAVED[s.id]; return JSON.stringify(c); };

async function context(browser, o = {}) {
    const ctx = await browser.newContext({ viewport: { width: 1536, height: 730 }, deviceScaleFactor: 1.25 });
    const saved = (id, v = 1) => readFileSync(join(CACHE, `${id}.v${v}.json`), 'utf8');
    await ctx.route('**/*', async (route) => {
        const r = route.request(), u = new URL(r.url()), json = (body) => route.fulfill({ contentType: 'application/json', body });
        if (/google-analytics|googletagmanager|doubleclick/.test(u.host)) return route.abort();
        if (/^\/api\/rooms/.test(u.pathname)) return route.continue();
        if (!['GET', 'HEAD', 'OPTIONS'].includes(r.method())) return route.abort();
        if (u.pathname === '/api/catalog') return json(cat(o.def, o.bare));
        if (u.pathname === '/api/tracks') { const s = u.searchParams.get('scene'), id = SAVED[s]; if (!id) return json('{"v":1,"tracks":[]}'); const t = JSON.parse(saved(id)); return json(JSON.stringify({ v: 1, sort: 'top', page: 1, pages: 1, tracks: [{ id, version: 1, title: t.title ?? 'Course', gates: (t.gates ?? []).length, lengthM: 80, created: '2026-11-13T20:22:47Z', edited: null, creator: { kind: 'generator', name: null }, editor: null, parent: null, origin: null, up: 0, down: 0, broken: 0, rating: 0 }] })); }
        const m = /^\/api\/tracks\/([\w-]+)\/v(\d+)$/.exec(u.pathname);
        if (m) { if (o.late) await sleep(o.late); try { return await json(saved(m[1], m[2])); } catch { return route.abort().catch(() => undefined); } }
        if (/^\/s\/[\w-]+\.json$/.test(u.pathname)) return json(saved(SAVED[o.shared]));
        return route.continue();
    });
    return ctx;
}
async function open(ctx, site, scene, q = '', why = [], wantWalls = true) {
    const page = await ctx.newPage();
    page.on('pageerror', (e) => why.push(`pageerror ${String(e.stack ?? e.message).replace(/https?:\/\/[^/]+/g, '').slice(0, 420)}`));
    await page.goto(`${site}/en/fly/?scene=${scene}&nowarn=1&set.input.howToFly=false&set.input.play=easy&render=off&set.course.level=beginner${q}`, { waitUntil: 'load', timeout: 200000 });
    await page.waitForFunction(() => ['ready', 'error'].includes(window.__gsfpv?.status), null, { timeout: 200000, polling: 250 });
    if (await page.waitForSelector('.screen.radio [data-action=radio-keyboard]', { timeout: 2500 }).then(() => true, () => false)) await page.locator('[data-action=radio-keyboard]').click();
    if (wantWalls) await page.waitForFunction(() => !!window.__gsfpv.session?.collision, null, { timeout: 200000, polling: 250 });
    await sleep(1200);
    await page.evaluate(() => { for (let e = document.querySelector('.gh-address'); e; e = e.parentElement) { const b = e.querySelectorAll('button'); if (b.length >= 3) { b[1].click(); break; } } }); await sleep(500);
    return page;
}
const enter = async (page, fly = true) => { await page.mouse.click(768, 440); await sleep(300); if (fly && (await page.evaluate(() => !!document.querySelector('.gate-msg')?.checkVisibility()))) { await page.keyboard.press('KeyW'); await sleep(500); } };
/** the dialog and its build; add: 'fly' (Shift+G, Add here) or 'edit' (the editor's Course menu, Add here) */
const ask = async (page, add = null) => {
    if (add === 'edit') {
        await page.keyboard.press('Shift+KeyB'); await poll(page, 5000, (s) => s.edit); await sleep(1200);
        for (const q of ['[data-top="course"]', '.ce-menu [data-item="generate"]', '.life-ask [data-ask="yes"]']) await page.locator(q).first().click({ timeout: 3000 }).catch(() => undefined);
        if (!(await poll(page, 4000, (s) => s.dialog)).ok) throw new Error('no dialog from the editor');
    } else for (let i = 0; i < 3 && !(await page.evaluate(READ)).dialog; i++) { await page.keyboard.press('Shift+KeyG'); await poll(page, 3000, (s) => s.dialog); }
    if (add) await page.locator('[data-testid=gen-dialog] [data-action=gen-where-add]').first().click({ timeout: 5000 });
    await page.locator('[data-testid=gen-dialog] [data-action=gen-build]').first().click({ timeout: 6000 });
    return Date.now();
};
const laid = (page, before, ms) => poll(page, ms, (s) => (s.gates > 0 && !s.progress && s.poses !== before.poses) || (!s.progress && (s.box || (s.problem && s.problem !== before.problem))));
const change = async (page, C, from, res = {}) => {
    if (C.how === 'menu') {
        await page.keyboard.press('KeyP'); await sleep(700);
        res.menuByP = (await page.locator('button', { hasText: 'Choose a scan' }).count()) > 0;
        if (!res.menuByP) { res.dialogs = await page.evaluate(() => [...document.querySelectorAll('.screen, [role=dialog], dialog')].map((e) => `${e.className}|${e.checkVisibility()}|${(e.textContent || '').slice(0, 60)}`)); res.active = await page.evaluate(() => `${document.activeElement?.tagName}.${document.activeElement?.className}`); await page.screenshot({ path: join(outDir, 'noP.png') }).catch(() => undefined); await page.locator('button', { hasText: /^Pause/ }).first().click({ timeout: 4000 }).catch(() => undefined); await sleep(700); }
        await page.locator('button', { hasText: 'Choose a scan' }).first().click({ timeout: 5000 }); await sleep(800);
        await page.locator(C.to ? `.scene-card[data-scene="${C.to}"]` : `.scene-card[data-scene]:not([data-scene="${from}"])`).first().click({ timeout: 6000 });
    } else await page.keyboard.press('KeyN');
    return poll(page, 120000, (s) => s.scene && s.scene !== from && s.sw === 'done');
};
/** 3 s after the new scene came: nothing of the old one; the next press lays a course and nothing comes after it */
async function after(page, C, res, why, name) {
    await sleep(3000);
    const s = await page.evaluate(READ); res.to = s.scene; res.left = workers(page); res.at3 = { gates: s.gates, progress: s.progress, said: s.said, url: s.url, edit: s.edit, problem: s.problem, walls: s.walls };
    if (res.left) why.push(`${res.left} course workers 3 s after the new scene came`);
    if (s.said || s.progress) why.push(`progress on the new scene: ${(s.said ?? s.progress).slice(0, 100)}`);
    if (s.gates) why.push(`${s.gates} gates on the new scene`); if (s.url) why.push(`the address still names ${s.url.slice(0, 40)}`); if (s.edit) why.push('the editor is open');
    await page.screenshot({ path: join(outDir, `${name}-scene.png`) }).catch(() => undefined);
    const quiet = await poll(page, 8000, (x) => x.gates > 0 || !!x.progress); if (quiet.ok) why.push(`something came by itself: ${quiet.s.gates} gates, ${quiet.s.progress}`);
    await enter(page);
    const b = await page.evaluate(READ), t0 = await ask(page), r = await laid(page, b, 75000);
    res.again = { s: Math.round((Date.now() - t0) / 100) / 10, gates: r.s.gates, problem: r.s.problem, box: r.s.box, source: r.s.source };
    if (!(r.s.gates > 0)) return void why.push('the next press laid no course');
    const late = await poll(page, 20000, (x) => x.poses !== r.s.poses || !!x.progress || !!x.box || x.edit || (x.problem && x.problem !== r.s.problem));
    res.late = late.ok ? { ms: late.ms, gates: late.s.gates, progress: late.s.progress, problem: late.s.problem, edit: late.s.edit, box: late.s.box } : null;
    if (late.ok) why.push(`after the new course: ${JSON.stringify(res.late).slice(0, 200)}`);
}
async function room(C, res, why, name) {
    const rig = await startRoomsRig(rootOf(Number(C.k ?? 1))), from = C.scene ?? '39e63ce9', H = (p, js) => p.evaluate(`(() => { const r = window.__gsfpv.rooms; ${js} })()`);
    const till = async (p, js, ms) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await H(p, js).catch(() => false)) return true; await sleep(150); } return false; };
    const bs = [];
    try {
        const launch = async (o) => { const b = await chromium.launch({ ...pickBrowser({ expected: chromium.executablePath() }).launch, headless: true }); bs.push(b); return context(b, o); };
        const A = await open(await launch({}), rig.origin, from, C.guest === 'check' ? `&course=${SAVED[from]}` : '', why), B = await open(await launch({ late: C.guest === 'check' ? 25000 : 0 }), rig.origin, from, '', why);
        for (const p of [A, B]) { await enter(p); await p.keyboard.press('Digit9'); if (!(await till(p, `return r.state === 'joined' && r.roomScene === '${from}';`, 40000))) return void why.push('not in the room'); }
        await till(A, 'return r.members.length === 2;', 20000);
        if (C.guest !== 'check') { const b = await A.evaluate(READ); await enter(A); await ask(A); const r = await laid(A, b, 75000); res.host1 = r.s.gates; if (!r.s.gates) return void why.push(`the host laid no first course: ${r.s.problem} ${r.s.box}`); }
        else { const r = await poll(A, 60000, (s) => s.gates > 0); res.host1 = r.s.gates; if (!r.ok) return void why.push('the host has no saved course'); }
        if (C.guest === 'own' || C.guest === 'edit') { await poll(B, 90000, (s) => s.gates > 0 && !s.progress); }
        // the host proposes the next scan by the panel
        const P = C.guest === 'edit' ? B : A, Q = P === A ? B : A; await P.bringToFront(); await P.keyboard.press('Digit9'); await P.locator('[data-action=rooms-propose]').click({ timeout: 10000 });
        if (!(await till(Q, 'return !!r.vote && r.vote.mine === false;', 15000))) return void why.push('no vote at the other pilot');
        if (C.guest === 'edit') { await B.keyboard.press('Escape'); await sleep(600); if (await B.evaluate(() => !!document.querySelector('[data-action="pause.continue"]')?.checkVisibility())) { await B.keyboard.press('Escape'); await sleep(400); } await ask(B, 'edit'); await sleep(1500); }
        if (C.guest === 'own') { await enter(B); await ask(B); await sleep(1500); }
        const g = await B.evaluate(READ); res.guestBefore = { gates: g.gates, progress: g.progress, workers: workers(B), edit: g.edit, adopting: await H(B, 'return r.board?.adopting ?? null;') };
        if (C.guest !== 'check' && !g.progress) res.note = 'the guest was not making a course at the vote';
        await Q.keyboard.press('Digit9');
        const moved = await Promise.all([A, B].map((p) => poll(p, 150000, (s) => s.scene && s.scene !== from && s.sw === 'done'))); res.to = moved.map((m) => m.s.scene);
        if (!moved.every((m) => m.ok) || res.to[0] !== res.to[1]) return void why.push(`the room did not move: ${res.to}`);
        await sleep(3000);
        const s = await B.evaluate(READ); res.left = workers(B); res.at3 = { gates: s.gates, said: s.said, progress: s.progress, problem: s.problem, edit: s.edit };
        if (res.left || s.edit || s.said || s.progress || s.gates) why.push(`left at the guest: ${res.left} workers, ${s.said ?? s.progress}, ${s.gates} gates`);
        await B.screenshot({ path: join(outDir, `${name}-guest.png`) }).catch(() => undefined);
        await A.keyboard.press('Escape').catch(() => undefined); await sleep(400);
        if (await A.evaluate(() => !!window.__gsfpv.session?.paused)) { await A.keyboard.press('KeyP'); await sleep(400); }
        await enter(A); const b2 = await A.evaluate(READ); await ask(A); const h = await laid(A, b2, 75000); res.host2 = { gates: h.s.gates, problem: h.s.problem, box: h.s.box };
        if (!h.s.gates) return void why.push('the host laid no course on the new scan');
        const same = await poll(B, 150000, (x) => x.gates > 0 && !x.progress && x.poses === h.s.poses); res.guest2 = { gates: same.s.gates, s: Math.round(same.ms / 100) / 10, problem: same.s.problem, progress: same.s.progress };
        if (!same.ok) why.push('the guest did not get the host\'s course');
    } finally { for (const b of bs) await Promise.race([b.close().catch(() => undefined), sleep(8000)]); await Promise.race([rig.stop(), sleep(5000)]); }
}
async function one(C, name) {
    const res = { name, ...C, pass: false, why: [] }, why = res.why;
    if (C.do === 'room') { try { await room(C, res, why, name); } catch (e) { why.push(String(e?.message ?? e).slice(0, 260)); } res.pass = !why.length; return res; }
    const browser = await chromium.launch({ ...pickBrowser({ expected: chromium.executablePath() }).launch, headless: true });
    let timer;
    try {
        await Promise.race([new Promise((_, no) => { timer = setTimeout(() => no(new Error('the page stopped answering')), 780000); }), (async () => {
            const site = await siteOf(Number(C.k ?? 1)), from = C.scene ?? '7a475d38', t = Number(C.t ?? 4);
            if (C.do === 'links') {
                const ctx = await context(browser, { shared: from }), p0 = await open(ctx, site, from, '', why); await enter(p0);
                const b = await p0.evaluate(READ); await ask(p0); const m = await laid(p0, b, 75000); if (!m.s.gates) return void why.push('no course to link'); res.link = m.s.link; await p0.close();
                res.loads = [];
                for (const [kind, id, n] of (C.only === 'shared' ? [['shared', 's.abcdefgh123', 2]] : [['link', m.s.link, 5], ['saved', SAVED[from], 2], ['shared', 's.abcdefgh123', 2]])) {
                    let first = null;
                    for (let i = 0; id && i < n; i++) { const p = await open(ctx, site, from, `&course=${encodeURIComponent(id)}`, why), g = await poll(p, 90000, (x) => x.gates > 0 && !x.progress); await sleep(2000); const s = await p.evaluate(READ); first ??= s.poses; const ok = s.gates > 0 && s.poses === (kind === 'link' ? m.s.poses : first); res.loads.push(`${kind} ${ok ? 'ok' : 'BAD'} ${s.gates} gates ${Math.round(g.ms / 100) / 10}s ${s.source} ${s.problem ?? ''}`); if (!ok) why.push(`${kind} load ${i + 1}: ${s.gates} gates, ${s.problem}`); await p.close(); }
                }
                return;
            }
            const ctx = await context(browser, { def: C.do === 'default' ? C.to : null, late: C.do === 'savedgone' ? 30000 : 0, bare: C.do === 'walls' });
            let q = C.do === 'addfly' || C.do === 'addedit' || C.do === 'savedgone' ? `&course=${SAVED[from]}` : '';
            if (C.do === 'adds') {
                const fast = await siteOf(1), p0 = await open(ctx, fast, from, '', why); await enter(p0);
                let b = await p0.evaluate(READ); await ask(p0); const m = await laid(p0, b, 75000); if (!m.s.gates) return void why.push('no first course');
                await sleep(1500); b = await p0.evaluate(READ); await ask(p0, 'fly'); const a = await laid(p0, b, 75000); res.made = { first: m.s.gates, added: a.s.gates, link: a.s.link, problem: a.s.problem }; if (!(a.s.gates > m.s.gates) || !a.s.link) return void why.push('no link with an added part');
                await p0.close(); q = `&course=${encodeURIComponent(a.s.link)}`;
            }
            const page = await open(ctx, site, from, q, why, C.do !== 'walls');
            if (C.do === 'addfly' || C.do === 'addedit') { const g = await poll(page, 60000, (s) => s.gates > 0 && !s.progress); if (!g.ok) return void why.push(`no first course: ${g.s.problem}`); }
            await enter(page, C.w !== '0');
            if (C.do === 'walls') await page.evaluate(() => { window.__gsfpv.walls.build = () => new Promise((ok) => setTimeout(() => ok(false), 14000)); });
            if (C.do === 'openpress') await page.keyboard.press('Shift+KeyB'); else if (!['adds', 'savedgone'].includes(C.do) && C.press !== '0') await ask(page, C.do === 'addfly' ? 'fly' : C.do === 'addedit' ? 'edit' : null);
            await sleep(t * 1000);
            const s = await page.evaluate(READ); res.before = { gates: s.gates, progress: s.progress, said: s.said, workers: workers(page), edit: s.edit, walls: s.walls, box: s.box, problem: s.problem };
            if (!s.progress && C.do !== 'savedgone' && C.press !== '0') why.push('nothing was being made at the time');
            if (C.do === 'walls' && s.walls) why.push('the walls were there already');
            await page.screenshot({ path: join(outDir, `${name}-before.png`) }).catch(() => undefined);
            const g = await change(page, C, from, res); if (!g.ok) return void why.push(`the scene did not change: ${g.s.sw}`);
            if (C.do === 'default') {
                const d = await poll(page, 60000, (x) => x.gates > 0 && !x.progress); await sleep(3000); const e = await page.evaluate(READ);
                res.to = e.scene; res.def = { plan: e.def, track: e.track, gates: e.gates, on: e.on, s: Math.round(d.ms / 100) / 10, problem: e.problem, said: e.said };
                if (e.track !== SAVED[C.to] || !e.gates || !e.on || e.said) why.push('the default course is not flown');
                return;
            }
            await after(page, C, res, why, name);
        })()]);
    } catch (e) { why.push(String(e?.message ?? e).slice(0, 260)); }
    finally { clearTimeout(timer); await Promise.race([browser.close().catch(() => undefined), sleep(8000)]); }
    res.pass = !why.length;
    return res;
}
mkdirSync(outDir, { recursive: true });
let bad = 0, i = 0; const all = [];
for (const spec of specs) {
    const C = Object.fromEntries(spec.split(',').map((x) => [x.slice(0, x.indexOf('=')), x.slice(x.indexOf('=') + 1)]));
    const r = await one(C, `${C.do}-${++i}`); all.push(r); if (!r.pass) bad++;
    writeFileSync(join(outDir, 'cases.json'), JSON.stringify(all, null, 1));
    console.log(`${r.pass ? 'PASS' : 'FAIL'} ${JSON.stringify(r)}`.slice(0, 1800));
}
console.log(`PASSED ${all.length - bad} of ${all.length}`);
process.exit(bad ? 1 : 0);
