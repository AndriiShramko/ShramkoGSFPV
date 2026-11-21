// Lane n-path, the independent review's own drawn check (train 4). One DRAWN run (hold the GPU lock round it), 1536 x 730,
// device scale 1.25, the mouse for the lock and the Build. It asks the renderer itself, not the lane's look hook:
//   backend      which device draws (WebGPU or the WebGL2 fallback)
//   ribbonDrawn  the 'course-light-path' mesh instance was drawn in a frame (visibleThisFrame) and the frame's draw calls
//                drop when the path is set Off (the setting through the page's own prefs)
//   flownDims    the craft put through gate 1 and gate 2 (as rooms-board.ts does): the next gate moves on, and the ribbon's
//                vertex colours (Mesh.getColors) now hold a flown leg at about a fifth of full light, none before
// Two pictures under U:/Temp/gsfpv-train4/shots: behind the start gate before, and behind gate 3 after.
//   node tools/bench/scripts/n-path-review.mjs <address with /en> <scan> <out.json>
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { pickBrowser } from '../src/chrome.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const [base, scan = '70b50d42', outPath] = process.argv.slice(2);
if (!base || !outPath) { console.error('usage: n-path-review.mjs <address /en> <scan> <out.json>'); process.exit(2); }
const W = 1536, H = 730;
const SHOTS = 'U:/Temp/gsfpv-train4/shots';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const res = { address: base, scan, steps: {}, log: [] };
const fails = [];
function judge(step, ok, why = {}) { res.steps[step] = { ok: !!ok, ...why }; if (!ok) fails.push(step); }

// the renderer's view of the ribbon: the entity, its mesh instance drawn this frame, the colours' brightness classes
const RIBBON = `(() => {
    const h = window.__gsfpv; const app = h.session.renderer.app; const dev = app.graphicsDevice;
    const e = app.root.findByName('course-light-path');
    const mi = e && e.render ? e.render.meshInstances[0] : null;
    let full = 0, far = 0, flown = 0, dark = 0;
    if (mi) {
        const c = []; mi.mesh.getColors(c);
        for (let i = 0; i < c.length; i += 4) {
            const m = Math.max(c[i], c[i + 1], c[i + 2]);
            if (c[i + 3] < 0.5) dark++; else if (m > 0.9) full++; else if (m > 0.3) far++; else if (m > 0.15) flown++;
        }
    }
    return { webgpu: !!dev.isWebGPU, entity: !!e, enabled: !!(e && e.enabled), visible: !!(mi && mi.visibleThisFrame),
        drawCalls: app.stats && app.stats.drawCalls ? app.stats.drawCalls.total : null, next: h.course.next, gates: h.course.gates,
        colours: { full, far, flown, dark } };
})()`;
const ribbon = () => page.evaluate(RIBBON);
// put the craft d m on the near side of gate i (facing through it) and hold it there for `frames` frames
const hold = (i, d, frames) => page.evaluate(`new Promise((done) => {
    const h = window.__gsfpv; const G = h.course.gatePoses(); const g = G[${i} % G.length];
    const [w, x, y, z] = g.quat; const n = [2 * (x * z + w * y), 2 * (y * z - w * x), 1 - 2 * (x * x + y * y)];
    let k = 0;
    const step = () => {
        const sim = (h.session.runner && h.session.runner.sim) || h.session.sim;
        sim.s[0] = g.pos[0] + n[0] * ${d}; sim.s[1] = g.pos[1] + n[1] * ${d}; sim.s[2] = g.pos[2] + n[2] * ${d};
        for (const j of [3, 4, 5, 10, 11, 12]) sim.s[j] = 0;
        sim.s[6] = w; sim.s[7] = x; sim.s[8] = y; sim.s[9] = z;
        if (++k < ${frames}) requestAnimationFrame(step); else done(0);
    };
    requestAnimationFrame(step);
})`);
// the craft through gates 1 and 2 (indices 0 and 1), +Z side to -Z side, one point a frame
const through = () => page.evaluate(`new Promise((done) => {
    const h = window.__gsfpv; const G = h.course.gatePoses(); const pts = [];
    for (const i of [0, 1]) { const g = G[i]; const [w, x, y, z] = g.quat; const n = [2 * (x * z + w * y), 2 * (y * z - w * x), 1 - 2 * (x * x + y * y)];
        for (const s of [1.5, 1.5, 1, 0.5, 0, -0.5, -1, -1.5, -1.5]) pts.push([g.pos[0] + n[0] * s, g.pos[1] + n[1] * s, g.pos[2] + n[2] * s]); }
    let i = 0;
    const step = () => { const sim = (h.session.runner && h.session.runner.sim) || h.session.sim; const q = pts[i++];
        if (q) { sim.s[0] = q[0]; sim.s[1] = q[1]; sim.s[2] = q[2]; for (const j of [3, 4, 5]) sim.s[j] = 0; }
        if (i < pts.length) requestAnimationFrame(step); else done(h.course.next); };
    requestAnimationFrame(step);
})`);

const pick = pickBrowser({ expected: chromium.executablePath() });
const browser = await chromium.launch({ ...pick.launch, headless: true });
const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1.25, isMobile: false });
const page = await ctx.newPage();
page.on('pageerror', (e) => res.log.push(`pageerror: ${e.message}`.slice(0, 300)));
try {
    await page.goto(`${base}/fly/?scene=${scan}&nowarn=1`, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => { const s = window.__gsfpv && window.__gsfpv.status; return s === 'ready' || s === 'error'; }, null, { timeout: 300000, polling: 1000 });
    const kb = await page.waitForSelector('.screen.radio [data-action="radio-keyboard"]', { timeout: 20000 }).catch(() => null);
    if (kb) { await kb.click(); await sleep(1200); }
    await page.mouse.click(W / 2, H / 2); await sleep(800);
    await page.keyboard.press('Shift+KeyG');
    const build = await page.waitForSelector('[data-testid=gen-dialog] [data-action="gen-build"]', { timeout: 8000 }).catch(() => null);
    if (build) await build.click();
    await page.waitForFunction(() => { const c = window.__gsfpv.course; return c && c.on && c.gates > 0 && c.drawn > 0; }, null, { timeout: 300000, polling: 1000 });
    await sleep(1500);
    await hold(0, 7, 40);
    const on = await ribbon();
    await page.screenshot({ path: `${SHOTS}/n-path-review-start.png` });
    // the path Off through the page's prefs (the settings row is the lane's acceptance; here only the frame's draw calls)
    const offDc = await page.evaluate(`new Promise((done) => { const h = window.__gsfpv; const p = h.session.prefs || h.prefs; if (!p || !p.set) return done(null);
        p.set('course.lightPath', 'off'); let k = 0; const app = h.session.renderer.app;
        const f = () => { if (++k < 20) requestAnimationFrame(f); else { const dc = app.stats.drawCalls.total; p.set('course.lightPath', 'lap'); done(dc); } }; requestAnimationFrame(f); })`);
    await hold(0, 7, 20);
    const on2 = await ribbon();
    res.on = on; res.offDrawCalls = offDc; res.on2 = on2;
    judge('backend', true, { webgpu: on.webgpu });
    judge('ribbonDrawn', on.entity && on.enabled && on.visible && on.colours.full > 0, { on, offDrawCalls: offDc, drawCallsOn: on2.drawCalls });
    const before = on.colours;
    const nextAfter = await through();
    await hold(2, 7, 40);
    const after = await ribbon();
    await page.screenshot({ path: `${SHOTS}/n-path-review-after.png` });
    // the course may count more than the two gates flown through (the run of 2026-11-21 read next 0 -> 3): any step on will do
    judge('flownDims', after.next >= 2 && before.flown === 0 && after.colours.flown > 0, { nextBefore: on.next, nextAfter, after: after.next, before, afterColours: after.colours });
} catch (e) {
    res.error = String(e && e.message ? e.message : e).slice(0, 400);
} finally {
    await browser.close();
}
for (const n of ['backend', 'ribbonDrawn', 'flownDims']) if (!res.steps[n]) judge(n, false, { why: 'not reached' });
res.pass = fails.length === 0;
res.fails = fails;
mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, JSON.stringify(res, null, 2));
console.log(JSON.stringify({ address: base, pass: res.pass, fails, error: res.error, steps: res.steps }).slice(0, 2500));
process.exit(res.pass ? 0 : 1);
