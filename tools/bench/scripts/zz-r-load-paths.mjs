// Independent check of lane c24-load: every way a scan's walls can come or fail, render=off, seen through a proxy of this probe
// in front of the site (it counts the requests, sends an ETag as the live nginx does, and breaks the walls on demand).
// The same file runs on the old and the new build; the two verdicts are compared.
//   CASES=a,b node zz-r-load-paths.mjs <site> <out.json>
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { pickBrowser } from '../src/chrome.mjs';

const { chromium } = createRequire(fileURLToPath(new URL('../package.json', import.meta.url)))('playwright');
const [site0, out] = process.argv.slice(2);
const site = site0.replace(/\/$/, '');
const CASES = (process.env.CASES || '').split(',').filter(Boolean);
const PUB = 'd752c7bd', SHIP = '7a475d38';
const CDN = 'https://d28zzqy0iyovbz.cloudfront.net';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------------- the proxy
const state = { mode: 'ok', log: [] };
const files = new Map();
const upstream = async (path) => {
    if (!files.has(path)) {
        const r = await fetch(site + path);
        files.set(path, { status: r.status, body: Buffer.from(await r.arrayBuffer()) });
    }
    return files.get(path);
};
const proxy = createServer(async (req, res) => {
    const path = new URL(req.url, 'http://x').pathname;
    try {
        if (path.startsWith('/walls/')) {
            const isBin = path.endsWith('.bin');
            const row = { path: path.split('/').slice(-3).join('/'), inm: req.headers['if-none-match'] ?? null, dest: req.headers['sec-fetch-dest'] ?? null, referer: (req.headers.referer ?? '').replace(/^https?:\/\/[^/]+/, '').slice(0, 60), status: 0, cut: false };
            state.log.push(row);
            res.on('close', () => { if (!res.writableFinished) row.cut = true; });
            const say = (status, headers, body) => { row.status = status; res.writeHead(status, headers); res.end(body); };
            const m = state.mode;
            if (m === '404') return say(404, { 'content-type': 'text/html' }, '<html>404</html>');
            if (m === '500json' && !isBin) return say(500, { 'content-type': 'text/html' }, '<html>500</html>');
            if (m === '500bin' && isBin) return say(500, { 'content-type': 'text/html' }, '<html>500</html>');
            if (m === 'html' && !isBin) return say(200, { 'content-type': 'text/html' }, '<html>a page</html>');
            // 'hang' answers for any scan with the files of PUB (the next scan's own walls are not published)
            const f = await upstream(m === 'hang' ? path.replace(/^\/walls\/[^/]+\/v\d+/, `/walls/${PUB}/v1`) : path);
            if (f.status !== 200) return say(f.status, {}, '');
            const etag = `"${createHash('sha1').update(f.body).digest('hex').slice(0, 12)}"`;
            if (req.headers['if-none-match'] === etag) return say(304, { etag }, undefined);
            const head = { etag, 'cache-control': 'no-cache', 'content-type': isBin ? 'application/octet-stream' : 'application/json' };
            if (m === 'short' && isBin) return say(200, { ...head, 'content-length': f.body.length >> 1 & ~3 }, f.body.subarray(0, f.body.length >> 1 & ~3));
            if ((m === 'cut' || m === 'hang') && isBin) {
                row.status = 200;
                res.writeHead(200, { ...head, 'content-length': f.body.length });
                res.write(f.body.subarray(0, 3_000_000));
                if (m === 'cut') setTimeout(() => res.destroy(), 1500);
                return;
            }
            return say(200, { ...head, 'content-length': f.body.length }, f.body);
        }
        const body = ['GET', 'HEAD'].includes(req.method) ? undefined : await new Promise((ok) => { const c = []; req.on('data', (d) => c.push(d)); req.on('end', () => ok(Buffer.concat(c))); });
        const r = await fetch(site + req.url, { method: req.method, body, redirect: 'manual', headers: { 'content-type': req.headers['content-type'] ?? '', accept: req.headers.accept ?? '*/*' } });
        const h = {};
        for (const [k, v] of r.headers) if (!['content-encoding', 'content-length', 'transfer-encoding', 'connection'].includes(k)) h[k] = v;
        if (/^\/en\/fly\//.test(path)) state.csp = r.headers.get('content-security-policy');
        res.writeHead(r.status, h);
        res.end(Buffer.from(await r.arrayBuffer()));
    } catch (e) { if (!res.headersSent) res.writeHead(502); res.end(String(e.message)); }
});
await new Promise((ok) => proxy.listen(0, '127.0.0.1', ok));
const ME = `http://localhost:${proxy.address().port}`;

// ---------------- the page
const browser = await chromium.launch({ ...pickBrowser({ expected: chromium.executablePath() }).launch, headless: true });
const fresh = async (init) => {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
    const errors = [], cdn = [], failed = [];
    ctx.cdn = { mode: 'ok', held: [], free: null };
    await ctx.route('**/*', async (route) => {
        const r = route.request(), u = new URL(r.url());
        if (/google-analytics|googletagmanager|doubleclick/.test(u.host) || !['GET', 'HEAD', 'OPTIONS'].includes(r.method())) return route.abort();
        if (u.origin === CDN && u.pathname.endsWith('.voxel.bin')) {
            const m = ctx.cdn.mode, cors = { 'access-control-allow-origin': '*', 'content-type': 'application/octet-stream' };
            if (m === 'abort') return route.abort('connectionreset');
            if (m === '500') return route.fulfill({ status: 500, headers: cors, body: 'no' });
            if (m === 'short') return route.fulfill({ status: 200, headers: cors, body: Buffer.alloc(4000) });
            if (m === 'hold') { ctx.cdn.held.push(u.pathname); await new Promise((ok) => { ctx.cdn.free = ok; }); }
        }
        if (ctx.cdn.noWalls && u.origin === CDN && u.pathname.endsWith('.voxel.json')) return route.fulfill({ status: 403, headers: { 'access-control-allow-origin': '*' }, body: '' });
        return route.continue().catch(() => undefined);
    });
    ctx.on('response', (r) => { const u = new URL(r.url()); if (u.origin === CDN && /\.voxel\.(bin|json)$/.test(u.pathname) && r.request().method() === 'GET') cdn.push([u.pathname.split('/').slice(-3).join('/'), r.status()]); });
    ctx.on('requestfailed', (r) => { if (/\.voxel\./.test(r.url())) failed.push([r.url().split('/').slice(-3).join('/'), r.failure()?.errorText]); });
    await ctx.addInitScript(() => {
        window.__v = [];
        document.addEventListener('securitypolicyviolation', (e) => window.__v.push(`${e.violatedDirective} ${e.blockedURI}`));
        window.__hints = []; window.__parts = [];
        setInterval(() => {
            const x = document.querySelector('.load-hint')?.textContent ?? '';
            const k = x.replace(/\d+/g, 'N');
            if (k && window.__hints.at(-1)?.[1] !== k) window.__hints.push([Math.round(performance.now() / 100) / 10, k]);
            const p = document.querySelector('.load-parts')?.textContent ?? '';
            if (p && window.__parts.at(-1) !== p) window.__parts.push(p);
        }, 100);
    });
    if (init) await ctx.addInitScript(init);
    return { ctx, errors, cdn, failed };
};
const open = async (c, scene, more = '') => {
    const page = await c.ctx.newPage();
    page.on('pageerror', (e) => c.errors.push(String(e.message).slice(0, 160)));
    await page.goto(`${ME}/en/fly/?scene=${scene}&nowarn=1&set.input.howToFly=false&set.input.play=easy&render=off${more}`, { waitUntil: 'load', timeout: 60000 });
    return page;
};
const until = (page, f, ms, arg = null) => page.waitForFunction(f, arg, { timeout: ms, polling: 100 }).then(() => true, () => false);
const READY = () => window.__gsfpv?.status === 'ready' && !!window.__gsfpv.session && !window.__gsfpv.session.disposed;
const READ = () => {
    const s = window.__gsfpv?.session;
    return {
        status: window.__gsfpv?.status ?? null, scene: s?.scene?.id ?? null, disposed: s?.disposed ?? null, walls: !!s?.collision, from: s?.wallsFrom ?? null, sha: s?.collisionSha256 ?? null,
        switch: window.__gsfpv?.sceneSwitch ? { state: window.__gsfpv.sceneSwitch.state, code: window.__gsfpv.sceneSwitch.code ?? null } : null,
        error: String(window.__gsfpv?.error ?? '').slice(0, 160), alert: [...document.querySelectorAll('[role=alert]')].map((x) => x.textContent.slice(0, 160)).filter(Boolean),
        card: !!document.querySelector('[data-testid=loading]'), parts: window.__parts?.slice(-3), hints: window.__hints, violations: window.__v
    };
};
const answer = async (page) => {
    const k = page.locator('.screen.radio [data-action=radio-keyboard]');
    if (await k.waitFor({ state: 'visible', timeout: 6000 }).then(() => true, () => false)) await k.click();
};
const shaOf = async (base) => {
    const get = async (u) => Buffer.from(await (await fetch(u)).arrayBuffer());
    return createHash('sha256').update(await get(`${base}/scene.voxel.json`)).update(await get(`${base}/scene.voxel.bin`)).digest('hex');
};
const cases = [];
const done = (name, pass, seen) => { cases.push({ name, pass: !!pass, ...seen }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(seen)); };
const take = () => state.log.splice(0);
const once = (rows) => rows.length === 2 && rows[0].path.endsWith('.json') && rows[1].path.endsWith('.bin');

const ALL = {
    // a first and a second visit, published walls; the digest is counted here from the files themselves
    async published() {
        const want = await shaOf(`${site}/walls/${PUB}/v1`), c = await fresh();
        let p = await open(c, PUB);
        const a = await until(p, READY, 90000), one = await p.evaluate(READ), log1 = take();
        await p.close();
        p = await open(c, PUB);
        const b = await until(p, READY, 90000), two = await p.evaluate(READ), log2 = take();
        done('published', a && b && one.sha === want && two.sha === want && one.from === 'published' && once(log1) && once(log2) && log1.every((r) => r.status === 200) && log2.every((r) => r.status === 304 && r.inm), { want, one, two, log1, log2, errors: c.errors });
        await c.ctx.close();
    },
    async shipped() {
        const want = await shaOf(`${CDN}/${SHIP}/v1`), c = await fresh();
        let p = await open(c, SHIP);
        const a = await until(p, READY, 90000), one = await p.evaluate(READ), log1 = c.cdn.splice(0);
        await p.close();
        p = await open(c, SHIP);
        const b = await until(p, READY, 90000), two = await p.evaluate(READ), log2 = c.cdn.splice(0);
        done('shipped', a && b && one.sha === want && two.sha === want && one.from === 'shipped' && log1.length === 2 && log2.length === 2 && log2.every((r) => r[1] === 304), { want, one, two, log1, log2, own: take(), errors: c.errors });
        await c.ctx.close();
    },
    // published walls missing, broken or cut: only "not published", the flight opens; the next visit has them whole
    async faults() {
        for (const mode of ['404', '500json', '500bin', 'html', 'cut', 'short']) {
            const c = await fresh();
            state.mode = mode;
            let p = await open(c, PUB);
            const a = await until(p, READY, 90000), one = await p.evaluate(READ), log1 = take();
            await p.close();
            state.mode = 'ok';
            p = await open(c, PUB);
            const b = await until(p, READY, 90000), two = await p.evaluate(READ), log2 = take();
            // 'short' is a whole answer of a wrong file: it is kept with its ETag, on the old build too; told apart by the comparison
            done(`fault-${mode}`, a && !one.walls && b && (two.walls || mode === 'short') && c.errors.length === 0, { one, two, log1, log2, failed: c.failed, errors: c.errors });
            await c.ctx.close();
        }
    },
    // shipped walls that fail stay an error with its code
    async shipfaults() {
        for (const mode of ['abort', '500', 'short']) {
            const c = await fresh();
            c.ctx.cdn.mode = mode;
            const p = await open(c, SHIP);
            await until(p, () => window.__gsfpv?.status === 'ready' || [...document.querySelectorAll('[role=alert]')].some((x) => x.textContent) || !!window.__gsfpv?.error, 60000);
            await sleep(1500);
            const one = await p.evaluate(READ);
            done(`ship-${mode}`, one.status !== 'ready' && (one.error || one.alert.length), { one, cdn: c.cdn, errors: c.errors });
            await c.ctx.close();
        }
    },
    // the walls stop after 3 MB: the card's words with a free page, then 'choose another scan' ends the download
    async stall() {
        const c = await fresh();
        state.mode = 'hang';
        const p = await open(c, PUB);
        await sleep(24000);
        const seen = await p.evaluate(READ);
        const back = p.locator('[data-action=load-back]'), vis = await back.isVisible(), retry = await p.locator('[data-action=load-retry]').isVisible();
        if (vis) await back.click();
        await sleep(4000);
        const log = take(), after = await p.evaluate(() => ({ search: location.search, card: !!document.querySelector('[data-testid=loading]') }));
        state.mode = 'ok';
        const h = seen.hints.map((x) => x[1]).join('|');
        done('stall', vis && retry && /server is slow/.test(h) && !/device is busy/.test(h) && !after.card && log.at(-1).cut, { seen, vis, retry, after, log, errors: c.errors });
        await c.ctx.close();
    },
    // the same with a page that works 1.5 s at a time: the page is named, not the server
    async busy() {
        const c = await fresh(() => { setInterval(() => { const t = performance.now(); while (performance.now() - t < 1500); }, 1520); });
        state.mode = 'hang';
        const p = await open(c, PUB);
        await sleep(45000);
        const seen = await p.evaluate(READ), back = await p.locator('[data-action=load-back]').isVisible(), retry = await p.locator('[data-action=load-retry]').isVisible();
        state.mode = 'ok';
        const h = seen.hints.map((x) => x[1]).join('|');
        done('busy', /device is busy/.test(h) && !/server/.test(h) && back, { seen, back, retry, log: take(), errors: c.errors });
        await c.ctx.close();
    },
    // a tab nobody sees: no frame comes
    async hidden() {
        const c = await fresh(() => {
            Object.defineProperty(document, 'hidden', { get: () => true });
            Object.defineProperty(document, 'visibilityState', { get: () => 'hidden' });
            window.requestAnimationFrame = () => 0;
        });
        const p = await open(c, PUB), a = await until(p, () => !!window.__gsfpv?.session?.collision, 90000), one = await p.evaluate(READ);
        done('hidden', a && one.walls && once(state.log), { a, one, log: take(), errors: c.errors });
        await c.ctx.close();
    },
    // key N, the next scan's walls come from this site and hang: Cancel ends the download; the scan list opens; Escape loads the scan back
    async cancel() {
        const c = await fresh(), p = await open(c, SHIP);
        const a = await until(p, READY, 90000);
        await answer(p);
        await p.mouse.click(683, 420);
        await sleep(500);
        take();
        c.ctx.cdn.noWalls = true; state.mode = 'hang';
        await p.keyboard.press('KeyN');
        for (let i = 0; i < 150 && !state.log.some((r) => r.path.endsWith('.bin')); i++) await sleep(100);
        await sleep(1500);
        const during = await p.evaluate(READ), before = state.log.map((r) => ({ ...r }));
        await p.locator('[data-action=load-cancel]').click();
        await sleep(1500);
        const log = take(), after = await p.evaluate(READ), list = await p.locator('.scene-error').count();
        c.ctx.cdn.noWalls = false; state.mode = 'ok';
        await p.keyboard.press('Escape');
        const back = await until(p, READY, 60000), end = await p.evaluate(READ);
        done('cancel', a && before.some((r) => r.path.endsWith('.bin') && !r.cut) && log.filter((r) => r.path.endsWith('.bin')).every((r) => r.cut) && after.switch?.state === 'cancelled' && back && end.scene === SHIP && end.walls && c.errors.length === 0, { a, during, before, log, after, list, back, end, errors: c.errors });
        await c.ctx.close();
    },
    // key N, Shift+G while the next scan's walls hang, Cancel, Escape: does the kept press open the course window in the old scan?
    async kept() {
        const c = await fresh(), p = await open(c, SHIP);
        const a = await until(p, READY, 90000);
        await answer(p);
        await p.mouse.click(683, 420);
        await sleep(500);
        take();
        c.ctx.cdn.noWalls = true; state.mode = 'hang';
        await p.keyboard.press('KeyN');
        for (let i = 0; i < 150 && !state.log.some((r) => r.path.endsWith('.bin')); i++) await sleep(100);
        await p.keyboard.press('Shift+KeyG');
        await sleep(1000);
        const line = await p.evaluate(() => [...document.querySelectorAll('.msg')].map((m) => m.textContent.slice(0, 90)));
        await p.locator('[data-action=load-cancel]').click();
        await sleep(1000);
        c.ctx.cdn.noWalls = false; state.mode = 'ok';
        await p.keyboard.press('Escape');
        const back = await until(p, READY, 60000);
        await sleep(2500);
        const dialog = await p.evaluate(() => !!window.__gsfpv.course.dialog?.()), end = await p.evaluate(READ);
        done('kept', a && back && !dialog && c.errors.length === 0, { a, line, back, dialog, end, errors: c.errors });
        await c.ctx.close();
    },
    // key N, the next scan's walls held: Cancel; and key N again during the load
    async next() {
        for (const act of ['cancel', 'again']) {
            const c = await fresh(), p = await open(c, SHIP);
            const a = await until(p, READY, 90000);
            await answer(p);
            await p.mouse.click(683, 420);
            await sleep(500);
            take();
            c.ctx.cdn.mode = 'hold'; state.mode = 'hang';
            await p.keyboard.press('KeyN');
            const card = await until(p, () => !!document.querySelector('.loading.compact'), 20000);
            for (let i = 0; i < 100 && !c.ctx.cdn.held.length && !state.log.some((r) => r.path.endsWith('.bin') && r.status === 200); i++) await sleep(200);
            await sleep(1000);
            const during = await p.evaluate(READ), held = [...c.ctx.cdn.held], log1 = state.log.map((r) => ({ ...r }));
            if (act === 'cancel') await p.locator('[data-action=load-cancel]').click();
            else await p.keyboard.press('KeyN');
            await sleep(1500);
            const cutNow = state.log.filter((r) => r.path.endsWith('.bin')).map((r) => r.cut);
            c.ctx.cdn.mode = 'ok'; state.mode = 'ok';
            c.ctx.cdn.free?.();
            const back = await until(p, READY, 90000);
            await sleep(1500);
            const end = await p.evaluate(READ);
            done(`next-${act}`, a && card && back && end.walls && !end.card && c.errors.length === 0 && (act !== 'cancel' || end.scene === SHIP), { a, card, during, held, log1, cutNow, back, end, failed: c.failed, errors: c.errors });
            take();
            await c.ctx.close();
        }
    }
};
for (const name of CASES) {
    try { await ALL[name](); } catch (e) { done(name, false, { thrown: String(e.message).slice(0, 300) }); }
    state.mode = 'ok';
    take();
}
await Promise.race([browser.close().catch(() => 0), sleep(8000)]);
const pass = cases.length > 0 && cases.every((x) => x.pass);
writeFileSync(out, JSON.stringify({ check: 'zz-r-load-paths', pass, csp: state.csp ?? null, cases }, null, 1));
process.exit(pass ? 0 : 1);
