// Lane m92-gen: long presses of the generator on the page, by the keys and the mouse, one browser a case (from its fourth check).
//   npx tsx tools/bench/scripts/m92-long-press.mjs <dist> <outfolder> "do=press,scene=7a475d38,level=beginner,k=3,n=8" "do=esc,t=22,..." ...
// k: the course worker is K times as slow a machine (each look at the clock waits K-1 times the time worked since the look before it).
// do: press | esc | cancel | again (Escape, a second press at once) | leave | menu (P, the scene list, another scene) | next (the next scene's key)
//     | hard (nothing found to the end, then the box's first button) | none (one press, a refusal wanted)
// v=844x390, lang=ru, touch=1, at=x/y/z (flown m), size=, cores=1, n: how many times
import { cpSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { pickBrowser } from '../src/chrome.mjs';
import * as race from '../../../apps/fly/src/rooms/race.ts';
const { chromium } = createRequire(import.meta.url)('playwright');
const [dist, outDir, ...specs] = process.argv.slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const servers = new Map();
/** the release with the course worker K times as slow, served on a port of its own */
async function siteOf(k) {
    if (servers.has(k)) return servers.get(k);
    let root = dist;
    if (k > 1) {
        root = join(process.env.TEMP_DIR ?? outDir, `dist-k${k}`);
        cpSync(dist, root, { recursive: true });
        const pre = `(()=>{const n=performance.now.bind(performance);let l=n();performance.now=()=>{const t=n(),e=t+Math.min(t-l,300)*${k - 1};while(n()<e);return l=n();};})();`;
        let done = 0;
        const walk = (d) => { for (const f of readdirSync(d, { withFileTypes: true })) { const p = join(d, f.name); if (f.isDirectory()) walk(p); else if (/^worker-[\w-]+\.js$/.test(f.name)) { writeFileSync(p, pre + readFileSync(p, 'utf8')); done++; } } };
        walk(root);
        if (!done) throw new Error('no course worker file');
    }
    const port = 8790 + servers.size, s = spawn(process.execPath, ['tools/bench/scripts/serve-csp.mjs', root, String(port)], { stdio: 'ignore' }), url = `http://localhost:${port}`;
    process.on('exit', () => s.kill());
    for (let i = 0; i < 80 && !(await fetch(`${url}/en/fly/`).then((r) => r.ok, () => false)); i++) await sleep(500);
    servers.set(k, url);
    return url;
}
const READ = () => {
    const c = (window.__gsfpv || {}).course || {}, txt = (q) => { const e = document.querySelector(q); return e && !e.hidden && e.checkVisibility() ? e.textContent : null; };
    let poses = []; try { poses = c.gatePoses ? c.gatePoses() : []; } catch { poses = []; }
    return { gates: c.gates || 0, poses: JSON.stringify(poses.map((q) => q.pos.map((v) => Math.round(v * 100)))), progress: c.progress ?? null, problem: c.problem ?? null, box: txt('[data-testid="gen-noroom"]'), boxes: document.querySelectorAll('.gen-box').length,
        said: txt('[data-testid="gen-progress"]'), note: txt('[data-testid="gen-progress-note"]'), pct: parseInt(txt('.gen-pct') ?? '', 10), dialog: !!document.querySelector('[data-testid=gen-dialog]'), adapted: c.adapted ?? null,
        on: c.on, source: c.source, link: c.link, seed: c.seed ?? null, track: c.track ? { id: c.track.id, version: c.track.version } : null, request: c.request ?? null, plan: c.plan ? { ok: c.plan.ok, reason: c.plan.reason, timeOut: c.plan.timeOut, tries: c.plan.tries?.length } : null, scene: window.__gsfpv?.session?.scene?.id ?? null };
};
/** what lies over or under the box, what of it is cut or off the screen */
const LIES = (sel) => {
    const box = document.querySelector(sel); if (!box) return { none: true };
    const b = box.getBoundingClientRect(), bad = [], name = (e) => `${e.tagName.toLowerCase()}.${String(e.className?.baseVal ?? e.className).slice(0, 40)}[${(e.textContent || '').trim().slice(0, 40)}]`;
    if (b.left < 0 || b.top < 0 || b.right > innerWidth + 0.5 || b.bottom > innerHeight + 0.5) bad.push(`off the screen ${[b.left, b.top, b.right, b.bottom].map(Math.round)}`);
    for (const e of box.querySelectorAll('*')) { const r = e.getBoundingClientRect(); if (e.checkVisibility() && r.width && (r.right > b.right + 1 || r.bottom > b.bottom + 1 || r.left < b.left - 1 || e.scrollWidth > e.clientWidth + 2 && e.clientWidth && getComputedStyle(e).display !== 'inline')) bad.push(`cut ${name(e)}`); }
    for (const e of document.querySelectorAll('body *')) {
        if (box.contains(e) || e.contains(box) || e.tagName === 'CANVAS' || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
        if (!(e.tagName === 'BUTTON' || [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()))) continue;
        let o = 1; for (let p = e; p; p = p.parentElement) o *= Number(getComputedStyle(p).opacity); if (o < 0.05) continue;
        const r = e.getBoundingClientRect(), w = Math.min(r.right, b.right) - Math.max(r.left, b.left), h = Math.min(r.bottom, b.bottom) - Math.max(r.top, b.top);
        if (w > 2 && h > 2) bad.push(`over ${name(e)}`);
    }
    return { rect: [b.left, b.top, b.width, b.height].map(Math.round), bad: bad.slice(0, 8), buttons: [...box.querySelectorAll('button')].map((x) => `${x.textContent}:${Math.round(x.getBoundingClientRect().height)}`) };
};
/** the seconds of processor the browser's processes used so far (Linux) */
const cpu = () => { let s = 0; for (const p of readdirSync('/proc')) if (/^\d+$/.test(p)) try { const t = readFileSync(`/proc/${p}/stat`, 'utf8'); if (/chrom|headless/i.test(t)) { const f = t.slice(t.lastIndexOf(')') + 2).split(' '); s += (Number(f[11]) + Number(f[12])) / 100; } } catch { /* gone */ } return s; };
const load = async (s) => { const a = cpu(); await sleep(s * 1000); return Math.round(((cpu() - a) / s) * 100) / 100; };
const poll = async (page, ms, ok) => { const t0 = Date.now(); for (;;) { const s = await page.evaluate(READ); if (ok(s) || Date.now() - t0 > ms) return { s, ms: Date.now() - t0 }; await sleep(200); } };
const workers = (page) => page.workers().filter((w) => /\/worker-[\w-]+\.js/.test(w.url())).length;

async function one(C, name) {
    const res = { name, ...C, pass: false, why: [] }, why = res.why, [vw, vh] = (C.v ?? '1536x730').split('x').map(Number), site = await siteOf(Number(C.k ?? 1)), scene = C.scene ?? '7a475d38', lang = C.lang ?? 'en';
    const browser = await chromium.launch({ ...pickBrowser({ expected: chromium.executablePath() }).launch, headless: true });
    const shot = async (page, n) => { await page.screenshot({ path: join(outDir, `${name}-${n}.png`) }).catch(() => undefined); };
    let timer;
    try {
        const ctx = await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: C.touch ? 3 : 1.25, ...(C.touch ? { hasTouch: true, isMobile: true } : {}) });
        const cat = join(process.env.CACHE ?? '', 'catalog.json');
        await ctx.route('**/*', (route) => {
            const r = route.request(), u = new URL(r.url());
            if (/google-analytics|googletagmanager|doubleclick/.test(u.host) || !['GET', 'HEAD', 'OPTIONS'].includes(r.method())) return route.abort();
            if (u.pathname === '/api/catalog') try { return route.fulfill({ contentType: 'application/json', body: readFileSync(cat, 'utf8') }); } catch { return route.continue(); }
            if (u.pathname === '/api/tracks') return route.fulfill({ json: { tracks: [] } });
            return route.continue();
        });
        if (C.cores) await ctx.addInitScript((n) => Object.defineProperty(Navigator.prototype, 'hardwareConcurrency', { get: () => n }), Number(C.cores));
        const open = async (q, l = lang) => {
            const page = await ctx.newPage();
            page.on('pageerror', (e) => why.push(`pageerror ${String(e.message).slice(0, 120)}`));
            await page.goto(`${site}/${l}/fly/?scene=${scene}&nowarn=1&set.input.howToFly=false&set.input.play=easy&render=off${C.size ? `&sz=${C.size}` : ''}${q}`, { waitUntil: 'load', timeout: 200000 });
            await page.waitForFunction(() => ['ready', 'error'].includes(window.__gsfpv?.status), null, { timeout: 200000, polling: 250 });
            if (await page.waitForSelector('.screen.radio [data-action=radio-keyboard]', { timeout: 2500 }).then(() => true, () => false)) await page.locator('[data-action=radio-keyboard]').click();
            await page.waitForFunction(() => !!window.__gsfpv.session?.collision, null, { timeout: 200000, polling: 250 });
            return page;
        };
        const ask = async (page) => {
            for (let i = 0; i < 3 && !(await page.evaluate(READ)).dialog; i++) { await page.keyboard.press('Shift+KeyG'); await poll(page, 3000, (s) => s.dialog); }
            await page.locator('[data-testid=gen-dialog] [data-action=gen-build]').first().click({ timeout: 6000 });
            return Date.now();
        };
        /** a press watched until it ends or `t` s are over */
        const watch = async (page, before, t0, t) => {
            const r = { back: 0, still: 0, note: null, most: 0 }; let pct = 0, said = null, at = Date.now();
            for (;;) {
                const s = await page.evaluate(READ), sec = (Date.now() - t0) / 1000;
                r.most = Math.max(r.most, s.boxes);
                if (s.pct < pct) r.back++; if (s.pct > pct) pct = s.pct;
                if (s.said !== said) { said = s.said; at = Date.now(); } else if (s.said) r.still = Math.max(r.still, (Date.now() - at) / 1000);
                if (s.note && s.note !== r.note && sec > 14) { r.note = s.note; r.noteAt = Math.round(sec * 10) / 10; await sleep(300); r.noteLies = await page.evaluate(LIES, '[data-testid="gen-progress"]'); await shot(page, 'note'); }
                const fresh = s.gates > 0 && !s.progress && s.poses !== before.poses, over = fresh || (!s.progress && sec > 1 && !!(s.box || (s.problem && s.problem !== before.problem)));
                if (over || sec >= t) return { ...r, s, fresh, over, seconds: Math.round(sec * 10) / 10 };
                await sleep(200);
            }
        };
        const held = (r) => {
            if (r.back) why.push(`the percent went back ${r.back} times`); if (r.still > 3) why.push(`silent for ${r.still.toFixed(1)} s`); if (r.most > 1) why.push(`${r.most} boxes`);
            if (r.seconds > 18 && !r.note) why.push('no word that it goes on'); if (r.noteLies?.bad?.length) why.push(`note: ${r.noteLies.bad.join('; ')}`); if (r.over && r.seconds > 61) why.push(`${r.seconds} s`);
        };
        await Promise.race([new Promise((_, no) => { timer = setTimeout(() => no(new Error('the page stopped answering')), 600000); }), (async () => {
            const page = await open(`&set.course.level=${C.level ?? 'beginner'}`);
            await poll(page, 1500, () => false);
            // the help of a machine without a graphics card is closed (its second button), as a pilot does; then the flight starts
            await page.evaluate(() => { for (let e = document.querySelector('.gh-address'); e; e = e.parentElement) { const b = e.querySelectorAll('button'); if (b.length >= 3) { b[1].click(); break; } } }); await sleep(500);
            if (C.touch) await page.touchscreen.tap(vw / 2, vh / 2); else await page.mouse.click(vw / 2, vh * 0.6);
            if (await page.evaluate(() => !!document.querySelector('.gate-msg')?.checkVisibility())) { await page.keyboard.press('KeyW'); await sleep(500); }
            if (C.at) {
                await page.evaluate((p) => { const s = window.__gsfpv.session, prev = s.runner.onStep, q = p.map((v, i) => v * s.transform.s + s.transform.t[i]); s.runner.onStep = (sim) => { prev?.(sim); const st = sim.s; if (window.__free) return; st[0] = q[0]; st[1] = q[1]; st[2] = q[2]; st[3] = st[4] = st[5] = 0; st[6] = 1; st[7] = st[8] = st[9] = 0; }; }, C.at.split('/').map(Number));
                await sleep(700);
            }
            const plain = ['press', 'hard', 'none'].includes(C.do);
            let before = await page.evaluate(READ), t0 = await ask(page), r = await watch(page, before, t0, plain ? 70 : Number(C.t ?? 22));
            for (let i = 0; !plain && r.over && i < 6; i++) { held(r); await sleep(500); before = await page.evaluate(READ); t0 = await ask(page); r = await watch(page, before, t0, Number(C.t ?? 22)); }
            held(r);
            Object.assign(res, { seconds: r.seconds, gates: r.s.gates, note: r.note, noteAt: r.noteAt, noteLies: r.noteLies, still: Math.round(r.still * 10) / 10, box: r.s.box, line: r.s.adapted, plan: r.s.plan, by: r.s.request?.generation, link: r.s.link });
            if (C.do === 'press') {
                if (!r.fresh) return void why.push('REFUSED');
                if (r.s.adapted) { res.lineLies = await page.evaluate((t) => { const e = [...document.querySelectorAll('body *')].filter((x) => x.checkVisibility() && x.textContent.includes(t)).pop(); if (!e) return null; const b = e.getBoundingClientRect(); return { on: b.left >= 0 && b.right <= innerWidth && b.top >= 0 && b.bottom <= innerHeight, px: getComputedStyle(e).fontSize }; }, r.s.adapted); await shot(page, 'line'); }
                if (r.seconds > 16.5 || C.link) {
                    const s = r.s, same = async (p) => { const g = await poll(p, 150000, (x) => (x.gates > 0 && !x.progress) || x.problem || x.box); return g.s.poses === s.poses; };
                    const id = race.courseFor({ on: s.on, source: s.source, track: s.track, seed: s.seed, request: s.request ?? undefined, ...(s.link !== undefined ? { link: s.link } : {}) }, [], 0), ref = race.parseCourse(id);
                    await page.close();
                    const l = await open(`&course=${encodeURIComponent(s.link)}`); res.byLink = await same(l); await l.close();
                    const g = await open('&set.course.level=pro'); await sleep(1500); if (ref) await g.evaluate((c) => window.__gsfpv.course.adopt(c), race.adoptOf(ref)); res.atGuest = !!ref && (await same(g));
                    if (!res.byLink || !res.atGuest) why.push(`other course: link ${res.byLink}, guest ${res.atGuest}`);
                }
                return;
            }
            if (C.do === 'none' || C.do === 'hard') {
                if (r.fresh) return void why.push('a course came');
                await sleep(3000); res.left = workers(page); if (res.left) why.push(`${res.left} workers 3 s after the end`);
                res.boxLies = await page.evaluate(LIES, '[data-testid="gen-noroom"]'); await shot(page, 'box');
                if (res.boxLies.none || res.boxLies.bad.length) why.push(`box: ${JSON.stringify(res.boxLies)}`.slice(0, 400));
                const b = page.locator(`[data-action=gen-noroom-${C.go ?? 'grow'}]`).first(); before = await page.evaluate(READ); await page.evaluate(() => { window.__free = true; });
                if (C.touch) await b.tap({ timeout: 4000 }); else await b.click({ timeout: 4000 });
                const g = await poll(page, 70000, (x) => !!x.progress || x.gates > 0 || !!x.box); res.after = { ms: g.ms, progress: !!g.s.progress, gates: g.s.gates, box: g.s.box };
                if (!g.s.progress && !g.s.gates) why.push('the button did not build');
                return;
            }
            if (r.over) return void why.push(`no press ran for ${C.t ?? 22} s`);
            before = r.s; res.running = workers(page); res.cpuBefore = await load(1);
            if (!res.running) why.push('no course worker at the time');
            if (C.do === 'leave') {
                await page.goto('about:blank'); await sleep(3000);
                res.left = workers(page); res.cpuAfter = await load(4);
                if (res.left || res.cpuAfter > 0.5) why.push('a worker stayed after the page was left');
                return;
            }
            if (C.do === 'menu' || C.do === 'next') {
                if (C.do === 'next') await page.keyboard.press(C.key ?? 'KeyN');
                else {
                    await page.keyboard.press('KeyP'); await sleep(700); res.menu = await page.evaluate(() => [...document.querySelectorAll('button')].filter((b) => b.checkVisibility()).map((b) => b.textContent.trim()).slice(0, 30)); await shot(page, 'menu');
                    const row = page.locator('button', { hasText: C.row ?? 'Change scan' }).first(); if (!(await row.count())) return void why.push('no row for the scenes');
                    await row.click({ timeout: 4000 }); await sleep(800);
                    await page.locator(`.scene-card[data-scene]:not([data-scene="${scene}"])`).first().click({ timeout: 6000 });
                }
                const g = await poll(page, 90000, (x) => x.scene && x.scene !== scene); res.to = g.s.scene; res.loadS = Math.round(g.ms / 100) / 10;
                if (!res.to || res.to === scene) return void why.push('the scene did not change');
                await sleep(3000);
                const s = (await poll(page, 100, () => true)).s; res.left = workers(page); res.said = s.said; res.cpuAfter = await load(3); await shot(page, 'scene');
                if (res.left) why.push(`${res.left} course workers 3 s after the new scene came`);
                if (s.said) {
                    why.push(`the progress box is on the new scene: ${s.said.slice(0, 120)}`);
                    const at = await page.evaluate(() => { const b = document.querySelector('[data-action=gen-progress-cancel]'), r = b.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2, e = document.elementFromPoint(x, y); b.addEventListener('click', () => { window.__cancelHit = true; }, { once: true }); return { x, y, top: e === b || b.contains(e) ? 'Cancel' : `${e?.tagName}.${e?.className}` }; }); await page.mouse.click(at.x, at.y); await sleep(1000); res.cancelTop = at.top; res.cancelHit = await page.evaluate(() => !!window.__cancelHit); res.afterCancel = (await page.evaluate(READ)).said; if (res.afterCancel) why.push('its Cancel does nothing');
                    const end = await poll(page, 60000, (x) => !x.said); res.boxGoneAfterS = end.s.said ? null : Math.round(end.ms / 100) / 10; if (end.s.said) why.push('the box is still there a minute later'); res.leftLater = workers(page);
                }
                const b2 = await page.evaluate(READ), t2 = await ask(page), again = await watch(page, b2, t2, 70); res.again = { gates: again.s.gates, s: again.seconds }; if (!again.fresh) why.push('the next press laid no course');
                return;
            }
            if (C.do === 'cancel') await page.locator('[data-action=gen-progress-cancel]').click({ timeout: 4000 }); else await page.keyboard.press('Escape');
            if (C.do === 'again') {
                await sleep(300);
                const t1 = await ask(page), again = await watch(page, before, t1, 70); held(again);
                res.most = workers(page); res.again = { gates: again.s.gates, s: again.seconds }; await sleep(3000); res.left = workers(page);
                if (!again.fresh) why.push('the second press laid no course');
                const end = await poll(page, 15000, (x) => x.poses !== again.s.poses || !!x.progress || !!x.box); if (end.ms < 15000) why.push('something came after the second course');
                return;
            }
            await sleep(3000); res.left = workers(page); res.cpuAfter = await load(3);
            if (res.left) why.push(`${res.left} course workers stayed`);
            const late = await poll(page, 40000, (x) => x.poses !== before.poses || !!x.progress || !!x.box); if (late.ms < 40000) why.push('something came after it'); res.problem = late.s.problem;
            const b3 = await page.evaluate(READ), t3 = await ask(page), again = await watch(page, b3, t3, 70); res.again = { gates: again.s.gates, s: again.seconds }; held(again); if (!again.fresh) why.push('the next press laid no course');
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
    for (let n = 0; n < Number(C.n ?? 1); n++) {
        const r = await one(C, `${C.do}-${++i}`); all.push(r); if (!r.pass) bad++;
        writeFileSync(join(outDir, 'cases.json'), JSON.stringify(all, null, 1));
        const { name, pass, why, seconds, gates, note, noteAt, still, box, line, by, byLink, atGuest, running, left, cpuBefore, cpuAfter, again, to, said, afterCancel, boxGoneAfterS, cancelTop, cancelHit, leftLater, after, noteLies, boxLies, plan, lineLies } = r;
        console.log(`${pass ? 'PASS' : 'FAIL'} ${name} ${spec} ${seconds}s g${gates} by${by} ${JSON.stringify({ why, note, noteAt, still, box, line, lineLies, plan, byLink, atGuest, running, left, cpuBefore, cpuAfter, again, to, said, afterCancel, boxGoneAfterS, cancelTop, cancelHit, leftLater, after, noteRect: noteLies?.rect, boxLies })}`.slice(0, 1500));
    }
}
console.log(`PASSED ${all.length - bad} of ${all.length}`);
process.exit(bad ? 1 : 0);
