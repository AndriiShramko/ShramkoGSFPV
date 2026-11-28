// Lane w1-forbid (train 5), stage S4: the acceptance by the MOUSE at 1536x730, device scale 1.25. Where NOT to lay gates is
// read from the splats (design C:/dev/.gsfpv-lanes/designs/w1-diag.md, R3; the owner's brief message 77: the obstacles stood
// at the edge of the scan, where it is poorly scanned). Scan eb5f51dc; the drone is held by a probe hook (it sets the craft's
// place each physics step, as course-finish-probe.mjs) in the dark empty field 484 m from the author's camera: the scan's
// core (analyzeScan a.core, judge rank 0), where the live generator laid every course before car 6 (w1-diag S2). A Node sweep
// of 2026-11-28 from this place, level medium compact, seeds 1-5: the old roughness rule (a request without 'forbid', what
// the live page asks) puts 2-5 of 14 gates on judge-poor tiles, the map 0 (gate 1 10-13 m from the drone). A spot 107 m
// west of the camera (-115.9, 22, -22.7) did not separate them: live kept every gate on dense tiles there too.
// Two maps judge the gates, both computed in Node from the same splats: the generator's own (tools/bench/src/forbid-map.ts
// cache, a tile is allowed at FORBID_SHARE 1 x its median) and the judge's (tools/bench/src/splat-rank.ts cache: poor = rank
// under 0.2, thresholds.json poorRank): two independent counts. Steps (distances flat, on x and z):
//   1 here      the drone held in the field (both maps call its place poor), a click into the scene (the pointer lock), Escape
//               (the pause), key Shift+G, the mouse clicks Here and Build: the page's map has the expected hash, every gate
//               stands on a tile both maps allow, gate 1 lies within one generator tile (TILE_M, 25.6 m on this scan: analyzeScan's
//               grain, the unit anchorOf moves by) of the map cell nearest to the drone that the map allows, and nearer to the
//               drone than the author's camera is (the course came to the pilot, not to the camera); the distance to that cell is
//               reported (gate1ToNearestAllowedM). The drone is held at the core's own height (-20 m; the voxels' ground under
//               it, -226 m, is the floor of the floaters)
//   2 wholeScan the pause menu's course item, Whole scan, the main button: the course is replaced, no gate on a tile either
//               map forbids
//   3 link      the pause menu's Share: the address says the map was used ('.m2'); a fresh context opens it, waits for the map
//               and lays the same gates (positions to 1 cm)
// Usage: node tools/bench/scripts/w1-forbid-accept.mjs <base with /en> <out.json> <generator map json> <judge map json> [hash]
// env: RENDER=on draws (hold the GPU lock C:/dev/.gpu-lock around the run), SHOT=<png> one picture from above after step 1,
// COURSE_MS. Read only: every request that is not a GET, HEAD or OPTIONS, and analytics, are aborted (listed in the JSON); no
// save button is pressed. Against the live site (before train 5) step 1 must FAIL (the negative control). Exit 1 on a failure.
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { pickBrowser } from '../src/chrome.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const [base, outFile, genFile, judgeFile, hash = '2:dee595df'] = process.argv.slice(2);
if (!base || !outFile || !genFile || !judgeFile) { console.error('usage: w1-forbid-accept.mjs <base with /en> <out.json> <gen map> <judge map> [hash]'); process.exit(2); }
const scene = 'eb5f51dc';
const FIELD = [-429.9, -20, 217.7];
/** analyzeScan's tile on eb5f51dc (scan.ts; printed by a Node sweep, 2026-11-28) */
const TILE_M = 25.6;
const RENDER = process.env.RENDER === 'on';
const COURSE_MS = Number(process.env.COURSE_MS ?? 240000);
const POOR_RANK = 0.2;
/** the author's camera of eb5f51dc (tools/bench/gen-quality/set.json) */
const SPAWN = [-8.59, 5.89, -21.18];

// the two maps (walls' frame = flown frame on eb5f51dc: identity transform)
const G = JSON.parse(readFileSync(genFile, 'utf8')).density;
const J = JSON.parse(readFileSync(judgeFile, 'utf8'));
const cellOf = (m, x0, z0, c, nx, nz, x, z) => { const tx = Math.floor((x - x0) / c), tz = Math.floor((z - z0) / c); return tx < 0 || tz < 0 || tx >= nx || tz >= nz ? 0 : m[tz * nx + tx]; };
const genAt = (p) => cellOf(G.mass, G.x0, G.z0, G.cell, G.nx, G.nz, p[0], p[2]);
const sorted = J.mass.filter((_, i) => J.count[i] > 0).sort((a, b) => a - b);
const rankAt = (p) => { const m = cellOf(J.mass, J.x0, J.z0, J.tileM, J.nx, J.nz, p[0], p[2]); let lo = 0, hi = sorted.length; while (lo < hi) { const md = (lo + hi) >> 1; if (sorted[md] < m) lo = md + 1; else hi = md; } return Math.round((lo / sorted.length) * 1000) / 1000; };
const genOk = (p) => genAt(p) >= G.median;
const judgeOk = (p) => rankAt(p) >= POOR_RANK;
const nearestAllowed = (p) => {
    let best = null, bd = Infinity;
    for (let t = 0; t < G.nx * G.nz; t++) {
        if (G.mass[t] < G.median) continue;
        const x = G.x0 + ((t % G.nx) + 0.5) * G.cell, z = G.z0 + (Math.floor(t / G.nx) + 0.5) * G.cell;
        const d = Math.hypot(x - p[0], z - p[2]);
        if (d < bd) { bd = d; best = [x, p[1], z]; }
    }
    return best;
};

const pick = pickBrowser({ expected: chromium.executablePath() });
const browser = await chromium.launch({ ...pick.launch, headless: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const out = { probe: 'w1-forbid-accept', base, scene, field: FIELD, render: RENDER, viewport: '1536x730@1.25', steps: [], blocked: [], errors: [] };
const save = () => writeFileSync(outFile, JSON.stringify(out, null, 1));
const check = (step, name, pass, detail) => {
    out.steps.push({ step, name, pass, detail });
    console.log(`${step} ${name} ${pass ? 'PASS' : 'FAIL'} ${JSON.stringify(detail).slice(0, 500)}`);
    save();
};
const PARAMS = `nowarn=1&set.input.howToFly=false&set.input.play=easy${RENDER ? '' : '&render=off'}`;

/** In the page: the course, its request and plan, the drone, the map, the dialog. */
const READ = () => {
    const g = window.__gsfpv || {};
    const c = g.course;
    const ses = g.session;
    let poses = [];
    try { poses = c && c.gatePoses ? c.gatePoses() : []; } catch { poses = []; }
    const sim = ses && ses.sim ? ses.sim.s : null;
    const dlg = document.querySelector('[data-testid=gen-dialog]');
    let density = null;
    try { density = c && c.density ? c.density() : 'no hook'; } catch { density = 'error'; }
    return {
        status: g.status, lock: !!document.pointerLockElement, gates: c ? c.gates : 0, drawn: c ? c.drawn : 0,
        poses: poses.map((p) => p.pos.map((v) => Math.round(v * 100) / 100)),
        request: c ? c.request ?? null : null, plan: c && c.plan ? { ok: c.plan.ok, eased: c.plan.eased ?? null } : null,
        drone: sim ? [sim[0], sim[1], sim[2]] : null, density,
        pause: !!document.querySelector('.pause-menu'),
        wheres: dlg ? [...dlg.querySelectorAll('[data-action^="gen-where-"]')].map((b) => b.getAttribute('data-action').slice(10)) : null
    };
};

/** the probe's hold: the craft's place (and attitude) set each physics step */
const HOLD = ([p, q]) => {
    const s = window.__gsfpv.session;
    const cp = window.__hold = window.__hold || { p, q };
    cp.p = p; cp.q = q;
    if (!cp.installed) {
        const prev = s.runner.onStep;
        s.runner.onStep = (sim) => {
            prev?.(sim);
            const st = sim.s;
            for (let i = 0; i < 3; i++) { st[i] = cp.p[i]; st[3 + i] = 0; }
            st[49] = 0; st[6] = cp.q[0]; st[7] = cp.q[1]; st[8] = cp.q[2]; st[9] = cp.q[3];
        };
        cp.installed = true;
    }
    return true;
};
const LEVEL = [1, 0, 0, 0];
const flat = (a, b) => (a && b ? Math.round(Math.hypot(a[0] - b[0], a[2] - b[2]) * 10) / 10 : null);
const digest = (s) => s.poses.map((p) => p.join(',')).join(';');
const courseUp = (s) => s.gates > 0 && s.drawn > 0;
const judged = (poses) => poses.map((p) => ({ at: [p[0], p[2]], gen: genAt(p), rank: rankAt(p) }));

async function poll(page, ms, ok) {
    const t0 = Date.now();
    for (;;) {
        const s = await page.evaluate(READ);
        if (ok(s) || Date.now() - t0 > ms) return { ...s, ms: Date.now() - t0 };
        await sleep(200);
    }
}

async function newContext() {
    const ctx = await browser.newContext({ viewport: { width: 1536, height: 730 }, deviceScaleFactor: 1.25, permissions: ['clipboard-read', 'clipboard-write'] });
    await ctx.route('**/*', (route) => {
        const r = route.request();
        const u = r.url();
        if (!['GET', 'HEAD', 'OPTIONS'].includes(r.method()) || /google-analytics|googletagmanager|doubleclick/.test(u)) {
            out.blocked.push(`${r.method()} ${u.slice(0, 120)}`);
            return route.abort();
        }
        return route.continue();
    });
    return ctx;
}

async function openPage(ctx, url) {
    const page = await ctx.newPage();
    page.on('pageerror', (e) => out.errors.push(String(e.message).slice(0, 160)));
    await page.goto(url, { waitUntil: 'load', timeout: 120000 });
    await page.waitForFunction(() => ['ready', 'error'].includes(window.__gsfpv && window.__gsfpv.status), null, { timeout: 300000 });
    const kb = await page.waitForSelector('.screen.radio [data-action=radio-keyboard]', { timeout: 6000 }).then(() => true, () => false);
    if (kb) await page.locator('[data-action=radio-keyboard]').click();
    else { const x = page.locator('.screen.radio [data-action=radio-close]'); if (await x.count()) await x.first().click(); }
    await page.waitForFunction(() => !document.querySelector('.screen.radio'), null, { timeout: 15000 }).catch(() => 0);
    await page.waitForFunction(() => { const w = window.__gsfpv && window.__gsfpv.walls; return !w || w.state !== 'checking'; }, null, { timeout: 120000 }).catch(() => 0);
    await page.waitForFunction(() => !!(window.__gsfpv && window.__gsfpv.session && window.__gsfpv.session.baseCollision), null, { timeout: 180000 }).catch(() => 0);
    await sleep(1000);
    return page;
}

const clickScene = (page) => page.mouse.click(768, 438);
async function press(page, act) {
    const b = page.locator(`[data-testid=gen-dialog] [data-action="${act}"]`);
    if (!(await b.count())) return false;
    await b.first().click();
    await sleep(250);
    return true;
}
const isPaused = (page) => page.evaluate(() => !!document.querySelector('.pause-menu'));
async function pause(page) {
    if (await isPaused(page)) return true;
    await clickScene(page);
    await sleep(400);
    await page.keyboard.press('Escape');
    return page.waitForSelector('.pause-menu', { timeout: 6000 }).then(() => true, () => false);
}
async function menuDialog(page) {
    await pause(page);
    const item = page.locator('.pause-menu [data-action="pause.course"]');
    const has = (await item.count()) > 0;
    if (has) await item.first().click();
    const dlg = await page.waitForSelector('[data-testid=gen-dialog]', { timeout: 5000 }).then(() => true, () => false);
    await sleep(300);
    return { item: has, dialog: dlg };
}

let failed = false;
try {
    const ctx = await newContext();
    const page = await openPage(ctx, `${base}/fly/?scene=${scene}&${PARAMS}`);

    // 1 the drone held in the field; the pointer lock; Escape; Shift+G; Here + Build by the mouse
    await clickScene(page);
    await sleep(500);
    const lock = await page.evaluate(() => !!document.pointerLockElement);
    await page.evaluate(HOLD, [FIELD, LEVEL]);
    await sleep(1500);
    const at = await page.evaluate(READ);
    const paused = await pause(page);
    await page.keyboard.press('Shift+KeyG');
    let opened = await page.waitForSelector('[data-testid=gen-dialog]', { timeout: 5000 }).then(() => true, () => false);
    let how = 'Shift+G in the pause';
    if (!opened) { how = 'the pause menu course item (Shift+G opened nothing)'; opened = (await menuDialog(page)).dialog; }
    await sleep(300);
    const q1 = await page.evaluate(READ);
    const p1 = [await press(page, 'gen-where-here'), await press(page, 'gen-build')];
    const s1 = await poll(page, COURSE_MS, courseUp);
    const drone = at.drone;
    const near = drone ? nearestAllowed(drone) : null;
    const g1 = judged(s1.poses);
    const map1 = s1.density && typeof s1.density === 'object' ? s1.density : null;
    check(1, 'here: from the dark field, Here: every gate on a tile both maps allow, gate 1 on the dense part nearest to the drone',
        !!drone && flat(drone, FIELD) <= 1 && !genOk(drone) && !judgeOk(drone) && opened && p1.every(Boolean) && courseUp(s1) &&
        !!map1 && map1.state === 'ready' && map1.hash === hash &&
        s1.poses.every(genOk) && s1.poses.every(judgeOk) && flat(s1.poses[0], near) <= TILE_M && flat(s1.poses[0], drone) < flat(SPAWN, drone),
        { lock, paused, how, wheres: q1.wheres, pressed: p1, drone, droneGen: drone && genAt(drone), droneRank: drone && rankAt(drone), genMedian: G.median,
          map: s1.density, gates: s1.gates, ms: s1.ms, nearestAllowed: near, gate1ToNearestAllowedM: flat(s1.poses[0], near), gate1ToDroneM: flat(s1.poses[0], drone), spawnToDroneM: flat(SPAWN, drone),
          offGen: s1.poses.filter((p) => !genOk(p)).length, offJudge: s1.poses.filter((p) => !judgeOk(p)).length, minRank: Math.min(...g1.map((g) => g.rank)), gatesJudged: g1, request: s1.request });
    const d1 = digest(s1);

    // the picture from above: out of the pause, the craft held high over the field and the course, nose down
    if (process.env.SHOT && courseUp(s1)) {
        // a built course leaves the pause (2026-11-28 drawn run: an Escape here paused the page again and the picture showed
        // the pause menu): Escape only while the pause menu is up
        if (await isPaused(page)) { await page.keyboard.press('Escape'); await sleep(600); }
        const pts = [FIELD, ...s1.poses];
        const cx = pts.reduce((m, p) => m + p[0], 0) / pts.length, cz = pts.reduce((m, p) => m + p[2], 0) / pts.length;
        const r = Math.max(...pts.map((p) => Math.hypot(p[0] - cx, p[2] - cz)));
        const a = (-100 * Math.PI) / 180;
        await page.evaluate(HOLD, [[cx, FIELD[1] + Math.max(40, r * 1.6), cz], [Math.cos(a / 2), Math.sin(a / 2), 0, 0]]);
        await sleep(8000);
        await page.screenshot({ path: process.env.SHOT });
        out.shot = { file: process.env.SHOT, over: [cx, cz], heightM: Math.max(40, r * 1.6) };
        await page.evaluate(HOLD, [FIELD, LEVEL]);
        await sleep(1500);
    }

    // 2 Whole scan from the pause menu
    const how2 = await menuDialog(page);
    const pScan = await press(page, 'gen-where-scan');
    const pMain = await press(page, 'gen-build');
    const s2 = await poll(page, COURSE_MS, (q) => courseUp(q) && digest(q) !== d1);
    const g2 = judged(s2.poses);
    check(2, 'wholeScan: the course is replaced, no gate on a tile either map forbids',
        how2.dialog && pScan && pMain && courseUp(s2) && digest(s2) !== d1 && s2.poses.every(genOk) && s2.poses.every(judgeOk),
        { how: how2, gates: s2.gates, ms: s2.ms, offGen: s2.poses.filter((p) => !genOk(p)).length, offJudge: s2.poses.filter((p) => !judgeOk(p)).length,
          minRank: g2.length ? Math.min(...g2.map((g) => g.rank)) : null, reachM: Math.max(0, ...s2.poses.map((p) => flat(p, FIELD))), gatesJudged: g2, request: s2.request, eased: s2.plan && s2.plan.eased });
    const d2 = digest(s2);

    // 3 the link: Share; a fresh context opens it
    await sleep(1500);
    await page.evaluate(() => navigator.clipboard.writeText('-')).catch(() => undefined);
    await pause(page);
    const share = page.locator('[data-action="pause.share"]');
    const hasShare = (await share.count()) > 0;
    if (hasShare) await share.first().click();
    let field = null;
    for (let i = 0; i < 40 && !field; i++) {
        field = await page.evaluate(() => { const f = document.querySelector('[data-testid="share-url"]:not([hidden])'); return f && f.value ? f.value : null; });
        if (!field) await sleep(250);
    }
    const clip = await page.evaluate(() => navigator.clipboard.readText()).catch(() => '');
    const url = /^https?:\/\//.test(clip) ? clip : field;
    const course = url ? new URL(url).searchParams.get('course') : null;
    await ctx.close();
    const ctx2 = await newContext();
    const fresh = url ? await openPage(ctx2, `${url}${url.includes('?') ? '&' : '?'}${PARAMS}`) : null;
    const s3 = fresh ? await poll(fresh, COURSE_MS, (q) => courseUp(q) && q.gates >= s2.gates) : null;
    check(3, "link: the address says the map was used ('.m2'); a fresh context waits for the map and lays the same gates",
        !!course && /\.m2$/.test(course) && !!s3 && digest(s3) === d2 && !!s3.density && s3.density.state === 'ready' && s3.density.hash === hash,
        { share: hasShare, course, gates: s3 ? s3.gates : 0, same: !!s3 && digest(s3) === d2, map: s3 && s3.density, ms: s3 ? s3.ms : null });
    await ctx2.close();
} catch (e) { out.fail = String(e).slice(0, 300); console.log('FAIL', out.fail); failed = true; }
const bad = out.steps.filter((q) => !q.pass).map((q) => q.step);
out.verdict = { pass: !failed && bad.length === 0 && out.steps.length === 3, failed: bad };
save();
console.log(JSON.stringify(out.verdict));
await browser.close();
process.exit(out.verdict.pass ? 0 : 1);
