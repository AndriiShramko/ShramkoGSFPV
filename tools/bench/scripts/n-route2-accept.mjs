// Lane n-route2 S5 (train 5, car 9): the acceptance of the level's route course and its light path, walked with the MOUSE at
// 1536x730, device scale 1.25 (the owner's brief t7 items 3 and 4; message 77: no gate on the poorly scanned part, the course
// where the pilot is). Steps, each PASS or FAIL in one JSON:
//   1 lock       a click into the scene takes the pointer lock
//   2 beginner   key Escape (the pause), key Shift+G, the mouse clicks Beginner, Here, Build: the page asked the route
//                (generation ROUTE_GEN 4 since lane fix-gen3, level beginner); gate 1 within ANCHOR_M of the pilot's place; the craft stands on the straight
//                before gate 1 (within the level's straight + 2 m, on its approach side, facing it within 15 deg); the light
//                path is drawn by the course's own route: level beginner, every leg flyable, pushed off the walls, no turn over
//                the beginner's soft limit (LEVEL_TABLE softTurnDeg 50); with the maps: every gate on a tile both maps allow
//   3 pro        the same with Pro: level pro on the path, a turn sharper than any beginner may fly (visibly harder), none
//                over pro's limit (180)
//   4 link       the pause menu's Share: a g4 address; a fresh context opens it and lays the same gates (1 cm)
//   5 poorEdge   (eb5f51dc with the maps only) the drone held in the dark field 484 m from the author's camera (both maps call it
//                poor, w1-forbid-accept.mjs), Here: no gate on a tile either map forbids; since lane fix-gen4 (Here measured
//                from the place asked) gate 1 within ANCHOR_M of the place asked, or the 'not-here' box whose button, pressed
//                by the mouse, builds the beginner course over the whole scan (no gate on a forbidden tile)
//   6.n fixed    (lane fix-gen3 S4) the same courses at every run: each address of FIXED[scene] opened in a fresh context (no
//                storage: the address lays the course); 'here' addresses (the seeds the live check met, among them g4.iviw32 on
//                887f27aa that laid gate 1 41.51 m away as g3) pass the checks of steps 2 and 3 for their level, the course id
//                named; the 'shared' address g3.iviw32 lays what it laid on the live site (11 gates, gate 1 41.51 m from the pilot)
// Usage: node tools/bench/scripts/n-route2-accept.mjs <base with /en> <scene> <out.json> [<generator map json> <judge map json>]
// env: RENDER=on draws (hold the GPU lock C:/dev/.gpu-lock around the run), SHOTS=<prefix>: after step 2 one picture from the
// pilot's eye (the craft at its start) and one from above (the editor's overview), then the run ends; SHOT_LEVEL=pro takes
// step 2 at pro then; COURSE_MS. Read only: every request that is not a GET, HEAD or
// OPTIONS, and analytics, are aborted (listed in the JSON); no save button is pressed. Against the live site (before this lane)
// steps 2 and 3 must FAIL (the negative control); before lane fix-gen3 steps 2, 3, 4 (generation 3) and every 'here' step 6
// (no g4 address) FAIL. FIXED_MS: the wait for a fixed course (default 120 s). Exit 1 on a failure.
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { pickBrowser } from '../src/chrome.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const [base, scene, outFile, genFile, judgeFile] = process.argv.slice(2);
if (!base || !scene || !outFile) { console.error('usage: n-route2-accept.mjs <base with /en> <scene> <out.json> [<gen map> <judge map>]'); process.exit(2); }
const RENDER = process.env.RENDER === 'on';
const SHOTS = process.env.SHOTS || '';
const COURSE_MS = Number(process.env.COURSE_MS ?? 240000);
/** gen-quality's gate1ToAnchorM limit: gate 1 by the pilot */
const ANCHOR_M = 10;
/** the generation a new course is asked with (packages/tracks request.ts ROUTE_GENERATION; 4 since lane fix-gen3) */
const ROUTE_GEN = 4;
const FIXED_MS = Number(process.env.FIXED_MS ?? 120000);
/** lane fix-gen3 S4: the courses step 6 lays at every run, by scan: the seeds the live check met at the releases of cars 10
 *  and 11 (U:/Temp/gsfpv-train4/ship-car1x/live*), in generation 4; 'shared' an address a pilot may hold, its gates fixed */
const FIXED = {
    '887f27aa': [
        { id: 'g4.iviw32.bc.0.2.0.m2', kind: 'here' }, { id: 'g4.rk5t19.bc.0.2.0.m2', kind: 'here' },
        { id: 'g4.qu71kv.pc.-15.13.38.m2', kind: 'here' }, { id: 'g4.1gbb5m.pc.0.2.5.m2', kind: 'here' },
        { id: 'g3.iviw32.bc.0.2.0.m2', kind: 'shared', gates: 11, gate1M: 41.51 }
    ],
    eb5f51dc: [
        { id: 'g4.udjcdv.bc.-9.6.-21.m2', kind: 'here' }, { id: 'g4.dolkku.bc.-9.6.-21.m2', kind: 'here' },
        { id: 'g4.1v0y1s.pc.-11.7.-21.m2', kind: 'here' }, { id: 'g4.xfl9sc.pc.-11.7.-21.m2', kind: 'here' }
    ]
}[scene] ?? [];
const LEVEL_OF = { b: 'beginner', m: 'medium', p: 'pro' };
/** packages/tracks/src/route.ts LEVEL_TABLE at the 5 inch scale: the straight before gate 1, the largest turn a level may fly */
const LEVEL = { beginner: { straightM: 6, turnDeg: 50 }, pro: { straightM: 1.5, turnDeg: 180 } };
/** eb5f51dc's dark field (w1-forbid-accept.mjs FIELD) */
const FIELD = scene === 'eb5f51dc' ? [-429.9, -20, 217.7] : null;
const POOR_RANK = 0.2;

const maps = genFile && judgeFile ? { G: JSON.parse(readFileSync(genFile, 'utf8')).density, J: JSON.parse(readFileSync(judgeFile, 'utf8')) } : null;
const cellOf = (m, x0, z0, c, nx, nz, x, z) => { const tx = Math.floor((x - x0) / c), tz = Math.floor((z - z0) / c); return tx < 0 || tz < 0 || tx >= nx || tz >= nz ? 0 : m[tz * nx + tx]; };
const sorted = maps ? maps.J.mass.filter((_, i) => maps.J.count[i] > 0).sort((a, b) => a - b) : [];
const rankAt = (p) => { const J = maps.J; const m = cellOf(J.mass, J.x0, J.z0, J.tileM, J.nx, J.nz, p[0], p[2]); let lo = 0, hi = sorted.length; while (lo < hi) { const md = (lo + hi) >> 1; if (sorted[md] < m) lo = md + 1; else hi = md; } return Math.round((lo / sorted.length) * 1000) / 1000; };
const genOk = (p) => { const G = maps.G; return cellOf(G.mass, G.x0, G.z0, G.cell, G.nx, G.nz, p[0], p[2]) >= G.median; };
const bothOk = (p) => !maps || (genOk(p) && rankAt(p) >= POOR_RANK);

const pick = pickBrowser({ expected: chromium.executablePath() });
const browser = await chromium.launch({ ...pick.launch, headless: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const out = { probe: 'n-route2-accept', base, scene, live: !/localhost|127\.0\.0\.1/.test(base), render: RENDER, maps: !!maps, viewport: '1536x730@1.25', date: new Date().toISOString(), steps: [], blocked: [], errors: [] };
const save = () => writeFileSync(outFile, JSON.stringify(out, null, 1));
const check = (step, name, pass, detail) => {
    out.steps.push({ step, name, pass: !!pass, detail });
    console.log(`${step} ${name} ${pass ? 'PASS' : 'FAIL'} ${JSON.stringify(detail).slice(0, 400)}`);
    save();
};
const PARAMS = `nowarn=1&set.input.howToFly=false&set.input.play=easy${RENDER ? '' : '&render=off'}`;

/** In the page: the course, its request, the light path, the start the craft was put at, the drone. */
const READ = () => {
    const g = window.__gsfpv || {};
    const c = g.course;
    let poses = [];
    try { poses = c && c.gatePoses ? c.gatePoses() : []; } catch { poses = []; }
    let look = null;
    try { look = c && typeof c.look === 'function' ? c.look() : null; } catch { look = null; }
    let sc = null;
    try { sc = c && c.saveCheck ? c.saveCheck() : null; } catch { sc = null; }
    const s = g.session && g.session.runner ? g.session.runner.sim.s : null;
    const p = look && look.path ? look.path : null;
    return {
        status: g.status, lock: !!document.pointerLockElement, gates: c ? c.gates : 0, drawn: c ? c.drawn : 0, problem: c ? c.problem ?? null : null,
        poses: poses.map((q) => ({ pos: q.pos.map((v) => Math.round(v * 100) / 100), quat: q.quat })),
        request: c ? c.request ?? null : null, track: c ? c.track ?? null : null,
        path: p ? { mode: p.mode, drawn: p.drawn, level: p.level ?? null, maxTurnDeg: p.maxTurnDeg ?? null, feasible: p.feasible ?? null, walls: p.walls ?? null, limitRadiusM: p.limitRadiusM ?? null, lit: p.lit, sharpTurns: p.sharpTurns } : null,
        spawn: sc && sc.spawn ? sc.spawn : null, gate1: sc && sc.gate1 ? sc.gate1 : null,
        drone: s ? [s[0], s[1], s[2]] : null, pause: !!document.querySelector('.pause-menu')
    };
};
/** the probe's hold: the craft's place and attitude set each physics step; `on` false lets the craft go */
const HOLD = ([p, q, on]) => {
    const s = window.__gsfpv.session;
    const cp = window.__hold = window.__hold || { p, q, on };
    cp.p = p; cp.q = q; cp.on = on;
    if (!cp.installed) {
        const prev = s.runner.onStep;
        s.runner.onStep = (sim) => {
            prev?.(sim);
            if (!cp.on) return;
            const st = sim.s;
            for (let i = 0; i < 3; i++) { st[i] = cp.p[i]; st[3 + i] = 0; }
            st[49] = 0; st[6] = cp.q[0]; st[7] = cp.q[1]; st[8] = cp.q[2]; st[9] = cp.q[3];
        };
        cp.installed = true;
    }
    return true;
};
const LEVEL_Q = [1, 0, 0, 0];
const flat = (a, b) => (a && b ? Math.round(Math.hypot(a[0] - b[0], a[2] - b[2]) * 100) / 100 : null);
const digest = (s) => s.poses.map((q) => q.pos.join(',')).join(';');
const courseUp = (s) => s.gates > 0 && s.drawn > 0;
/** the way a gate is crossed (its local -z; quat w, x, y, z as packages/sonic-fpv quatRotate) */
function crossing(q) {
    const [w, x, y, z] = q;
    const v = [0, 0, 1];
    const tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]);
    const f = [v[0] + w * tx + (y * tz - z * ty), v[1] + w * ty + (z * tx - x * tz), v[2] + w * tz + (x * ty - y * tx)];
    return [-f[0], -f[1], -f[2]];
}
/** where the craft stands against gate 1: distance, on the approach side (cos of the gate's crossing way and craft-to-gate), facing */
function startOf(s) {
    const sp = s.spawn, g = s.gate1, q = s.poses[0];
    if (!sp || !g || !q) return null;
    const d = [g[0] - sp[0], g[1] - sp[1], g[2] - sp[2]];
    const dist = Math.hypot(...d);
    const n = crossing(q.quat);
    const approach = dist > 0 ? (d[0] * n[0] + d[1] * n[1] + d[2] * n[2]) / dist : 0;
    const bearing = (Math.atan2(d[0], -d[2]) * 180) / Math.PI;
    const offDeg = Math.abs(((bearing - sp[3] + 540) % 360) - 180);
    return { distM: Math.round(dist * 100) / 100, approachCos: Math.round(approach * 1000) / 1000, offDeg: Math.round(offDeg * 10) / 10, droneToStartM: flat(s.drone, sp) };
}

async function poll(page, ms, ok) {
    const t0 = Date.now();
    for (;;) {
        const s = await page.evaluate(READ);
        if (ok(s) || Date.now() - t0 > ms) return { ...s, ms: Date.now() - t0 };
        await sleep(250);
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
/** key Shift+G in the pause (the pause menu's course item when it opened nothing), the level, Here and Build by the mouse */
async function build(page, level, before) {
    await pause(page);
    await page.keyboard.press('Shift+KeyG');
    let opened = await page.waitForSelector('[data-testid=gen-dialog]', { timeout: 5000 }).then(() => true, () => false);
    if (!opened) {
        const item = page.locator('.pause-menu [data-action="pause.course"]');
        if (await item.count()) await item.first().click();
        opened = await page.waitForSelector('[data-testid=gen-dialog]', { timeout: 5000 }).then(() => true, () => false);
    }
    await sleep(300);
    const pressed = [await press(page, `gen-level-${level}`), await press(page, 'gen-where-here'), await press(page, 'gen-build')];
    const s = await poll(page, COURSE_MS, (q) => (courseUp(q) && digest(q) !== before) || (!!q.problem && q.problem !== 'cancelled'));
    await sleep(1500);
    return { opened, pressed, s: { ...(await page.evaluate(READ)), ms: s.ms } };
}
/** the level's checks of a built course; `lv` the asked level */
function levelChecks(b, lv, anchor) {
    const s = b.s;
    const st = startOf(s);
    const p = s.path;
    const req = s.request;
    const gate1 = s.poses[0] ? s.poses[0].pos : null;
    const lim = LEVEL[lv];
    const d = {
        opened: b.opened, pressed: b.pressed, gates: s.gates, ms: s.ms, problem: s.problem, request: req && { level: req.level, generation: req.generation ?? null, spread: req.spread, forbid: req.forbid ?? null },
        track: s.track, path: p, start: st, gate1ToAnchorM: flat(gate1, anchor), anchor,
        offMap: maps ? s.poses.filter((q) => !bothOk(q.pos)).length : null
    };
    const ok = b.opened && b.pressed.every(Boolean) && courseUp(s) && !!req && req.level === lv && req.generation === ROUTE_GEN &&
        d.gate1ToAnchorM !== null && d.gate1ToAnchorM <= ANCHOR_M &&
        !!st && st.distM <= lim.straightM + 2 && st.approachCos > 0.9 && st.offDeg <= 15 && st.droneToStartM !== null && st.droneToStartM <= 1.5 &&
        !!p && p.drawn && p.level === lv && p.feasible === true && p.walls === true && p.maxTurnDeg !== null && p.maxTurnDeg <= lim.turnDeg + 0.01 &&
        (!maps || d.offMap === 0);
    return { ok, d };
}

let failed = false;
try {
    const ctx = await newContext();
    const page = await openPage(ctx, `${base}/fly/?scene=${scene}&${PARAMS}`);

    // 1 the pointer lock first
    await clickScene(page);
    await sleep(600);
    check(1, 'lock: a click into the scene takes the pointer lock', await page.evaluate(() => !!document.pointerLockElement), {});

    // 2 Beginner, Here
    const at2 = (await page.evaluate(READ)).drone;
    // a picture run (SHOTS) may take step 2 at another level: SHOT_LEVEL=pro
    const lv2 = SHOTS && process.env.SHOT_LEVEL === 'pro' ? 'pro' : 'beginner';
    const b2 = await build(page, lv2, '');
    const c2 = levelChecks(b2, lv2, b2.s.request && b2.s.request.anchor ? b2.s.request.anchor : at2);
    check(2, 'beginner: the route of the level from the pilot, the craft on the straight before gate 1, the light path by the course route within the beginner turns', c2.ok, c2.d);

    if (SHOTS && courseUp(b2.s)) {
        // out of the pause, the craft where the course put it: the pilot's eye
        if (await isPaused(page)) { await page.keyboard.press('Escape'); await sleep(600); }
        const sp = b2.s.spawn;
        const yaw = sp ? (sp[3] * Math.PI) / 180 : 0;
        // the scene's yaw turns about +y, 0 looks along -z: a quaternion about y by -yaw
        if (sp) await page.evaluate(HOLD, [[sp[0], sp[1], sp[2]], [Math.cos(-yaw / 2), 0, Math.sin(-yaw / 2), 0], true]);
        await sleep(6000);
        await page.screenshot({ path: `${SHOTS}-eye.png` });
        // from above: the editor's own overview (key Shift+B, its Edit view, key Home), as a pilot looks at the whole course
        // (a craft held nose down over the course showed the horizon: the 2026-11-29 drawn run)
        await page.keyboard.press('Shift+KeyB');
        await page.waitForFunction(() => { const v = window.__gsfpvEditView && window.__gsfpvEditView(); return v && v.mode; }, null, { timeout: 30000 }).catch(() => 0);
        await sleep(1200);
        const fly = page.locator('[data-top="fly"]');
        if ((await page.evaluate(() => window.__gsfpvEditView && window.__gsfpvEditView() ? window.__gsfpvEditView().mode : null)) === 'fly' && (await fly.count())) await fly.first().click();
        await sleep(800);
        await page.mouse.move(768, 690);
        await page.keyboard.press('Home');
        await sleep(3000);
        await page.screenshot({ path: `${SHOTS}-top.png` });
        out.shots = { eye: `${SHOTS}-eye.png`, top: `${SHOTS}-top.png` };
        // a picture run ends here: the steps after it ran in the runs without pictures
        throw new Error('pictures taken (SHOTS): steps 3 on not run');
    }

    // 3 Pro, Here (from where the craft stands now: the beginner course's start)
    const b3 = await build(page, 'pro', digest(b2.s));
    const c3 = levelChecks(b3, 'pro', b3.s.request && b3.s.request.anchor ? b3.s.request.anchor : null);
    const harder = !!b3.s.path && !!b2.s.path && b3.s.path.maxTurnDeg > LEVEL.beginner.turnDeg && b3.s.path.maxTurnDeg > (b2.s.path.maxTurnDeg ?? 0);
    check(3, 'pro: the route of the level from the pilot, the light path by the course route, a turn no beginner course has (visibly harder)', c3.ok && harder,
        { ...c3.d, harder, beginnerMaxTurnDeg: b2.s.path ? b2.s.path.maxTurnDeg : null });
    const d3 = digest(b3.s);

    // 4 the link: Share in the pause; a fresh context opens it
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
    const ctx2 = await newContext();
    const fresh = url ? await openPage(ctx2, `${url}${url.includes('?') ? '&' : '?'}${PARAMS}`) : null;
    const s4 = fresh ? await poll(fresh, COURSE_MS, (q) => courseUp(q) && q.gates >= b3.s.gates) : null;
    if (s4) await sleep(1500);
    const s4b = fresh ? await fresh.evaluate(READ) : null;
    check(4, 'link: a g4 address; a fresh context lays the same gates and draws the same route',
        !!course && course.startsWith(`g${ROUTE_GEN}.`) && !!s4b && digest(s4b) === d3 && !!s4b.path && s4b.path.level === 'pro' && s4b.path.maxTurnDeg === (b3.s.path && b3.s.path.maxTurnDeg),
        { share: hasShare, course, gates: s4b ? s4b.gates : 0, same: !!s4b && digest(s4b) === d3, path: s4b && s4b.path, ms: s4 ? s4.ms : null });
    await ctx2.close();

    // 5 the poor edge (eb5f51dc with the maps)
    if (FIELD && maps) {
        // the Share window and the pause of step 4 closed first (a paused page runs no physics step, so no hold)
        for (let i = 0; i < 4 && (await page.evaluate(() => !!document.querySelector('.pause-menu, [data-testid="share-url"]:not([hidden])'))); i++) {
            await page.keyboard.press('Escape');
            await sleep(500);
        }
        await page.evaluate(HOLD, [FIELD, LEVEL_Q, true]);
        await sleep(1500);
        const drone = (await page.evaluate(READ)).drone;
        const b5 = await build(page, 'beginner', d3);
        const s5 = b5.s;
        // lane fix-gen4 (the lead, 2026-12-04): Here is measured from the place ASKED. Either a course with gate 1 within
        // ANCHOR_M of it and no gate on a forbidden tile, or the 'not-here' box with its one button; its press builds the
        // same level over the whole scan (a course comes up, no gate on a forbidden tile: never a dead end)
        const asked5 = s5.request && s5.request.anchor ? s5.request.anchor : drone;
        const laid5 = courseUp(s5) && digest(s5) !== d3;
        const near5 = laid5 && flat(s5.poses[0] && s5.poses[0].pos, asked5) !== null && flat(s5.poses[0].pos, asked5) <= ANCHOR_M && s5.poses.every((q) => bothOk(q.pos));
        const box5 = laid5 ? null : await page.evaluate(() => {
            const b = document.querySelector('[data-testid="gen-noroom"]');
            const grow = b && b.querySelector('[data-action="gen-noroom-grow"]');
            const r = grow && grow.getBoundingClientRect();
            return b ? { text: (b.querySelector('.gen-noroom-text') || b).textContent, button: grow ? grow.textContent : null, visible: !!r && r.width > 0 && r.height > 0 } : null;
        });
        let wide5 = null;
        if (box5 && box5.visible && s5.problem === 'not here') {
            // the mouse presses the box's button, as the pilot does
            const g = await page.locator('[data-testid="gen-noroom"] [data-action="gen-noroom-grow"]').first().boundingBox();
            if (g) await page.mouse.click(g.x + g.width / 2, g.y + g.height / 2);
            const w = await poll(page, COURSE_MS, (q) => (courseUp(q) && digest(q) !== d3) || (!!q.problem && q.problem !== 'cancelled' && q.problem !== 'not here'));
            await sleep(1500);
            const sw = await page.evaluate(READ);
            wide5 = { gates: sw.gates, ms: w.ms, problem: sw.problem, spread: sw.request ? sw.request.spread : null, level: sw.request ? sw.request.level : null, offMap: sw.poses.filter((q) => !bothOk(q.pos)).length, ok: courseUp(sw) && digest(sw) !== d3 && !!sw.request && sw.request.spread === 'wide' && sw.request.level === 'beginner' && sw.poses.every((q) => bothOk(q.pos)) };
        }
        const notHere5 = !laid5 && s5.problem === 'not here' && !!box5 && box5.visible && !!box5.button && !!wide5 && wide5.ok;
        check(5, 'poorEdge: the drone in the dark field, Here: gate 1 within 10 m of the place asked and no gate on a tile either map forbids, or the not-here box whose button builds over the whole scan',
            !!drone && flat(drone, FIELD) <= 1 && !bothOk(drone) && b5.pressed.every(Boolean) && (near5 || notHere5),
            { drone, droneRank: drone && rankAt(drone), asked: asked5, answer: laid5 ? 'course' : s5.problem, box: box5, wide: wide5, gates: s5.gates, ms: s5.ms, offMap: s5.poses.filter((q) => !bothOk(q.pos)).length, minRank: s5.poses.length ? Math.min(...s5.poses.map((q) => rankAt(q.pos))) : null, gate1ToAskedM: laid5 ? flat(s5.poses[0] && s5.poses[0].pos, asked5) : null, request: s5.request && { level: s5.request.level, generation: s5.request.generation ?? null, forbid: s5.request.forbid ?? null }, path: s5.path });
    }

    // 6 the fixed courses: each address in a fresh context (the same courses at every run; nothing stored)
    for (const [i, f] of FIXED.entries()) {
        const cx = await newContext();
        const pg = await openPage(cx, `${base}/fly/?scene=${scene}&course=${f.id}&${PARAMS}`);
        const q = await poll(pg, FIXED_MS, (r) => (courseUp(r) && !!r.track && r.track.id === f.id) || (!!r.problem && r.problem !== 'cancelled'));
        if (courseUp(q)) await sleep(1500);
        const s6 = { ...(await pg.evaluate(READ)), ms: q.ms };
        const lv = LEVEL_OF[f.id.split('.')[2]?.[0]];
        const id = s6.track ? s6.track.id : null;
        if (f.kind === 'shared') {
            const at = s6.request && s6.request.anchor ? s6.request.anchor : null;
            const g1 = flat(s6.poses[0] && s6.poses[0].pos, at);
            check(`6.${i + 1}`, `fixed ${f.id}: a shared address lays the course it laid (${f.gates} gates, gate 1 ${f.gate1M} m)`,
                id === f.id && s6.gates === f.gates && g1 !== null && Math.abs(g1 - f.gate1M) <= 0.01, { course: f.id, id, gates: s6.gates, gate1ToAnchorM: g1, anchor: at, problem: s6.problem, ms: s6.ms });
        } else {
            const c6 = levelChecks({ opened: true, pressed: [true], s: s6 }, lv, s6.request && s6.request.anchor ? s6.request.anchor : null);
            check(`6.${i + 1}`, `fixed ${f.id}: the course of the address, gate 1 by the pilot, the craft on the straight before it, the light path of its level`,
                id === f.id && c6.ok, { course: f.id, id, level: lv, ...c6.d });
        }
        await cx.close();
    }
    await ctx.close();
} catch (e) { out.fail = String(e).slice(0, 300); console.log('FAIL', out.fail); failed = true; }
const want = (FIELD && maps ? 5 : 4) + FIXED.length;
const bad = out.steps.filter((q) => !q.pass).map((q) => q.step);
out.verdict = { pass: !failed && bad.length === 0 && out.steps.length === want, failed: bad };
save();
console.log(JSON.stringify(out.verdict));
await browser.close();
process.exit(out.verdict.pass ? 0 : 1);
