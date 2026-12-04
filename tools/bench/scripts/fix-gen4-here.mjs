// Lane fix-gen4 S3 (train 5): the choice Here measured from the place ASKED (the lead's decision of 2026-12-04, docs/wip/train5-lead.md;
// the owner's rule of 2026-11-25: the mass map only forbids, it never pulls the course away; when the course does not fit
// here, say so). The pilot's own path with the MOUSE at 1536x730, device scale 1.25, on scan 2f1ddf5f:
//   1 lock    a click into the scene takes the pointer lock
//   2 here    the drone stands at PLACE ([84, 14, -72]); key Escape (the pause), key Shift+G, the mouse clicks Beginner, Here,
//             Build: the page asks at the drone's place (within 1 m of PLACE), and either gate 1 lies within 10 m of the place
//             asked, or the 'not-here' box shows its words and its one button, the pointer lock let go (the cursor to press it)
//   3 grow    (when the box showed) the mouse presses the box's button: a beginner course over the whole scan comes up
//             ('wide'); when a course came up in step 2 this step passes with nothing to press
// Before lane fix-gen4 (the live site) step 2 FAILS: gate 1 laid 36-38 m from the place asked (the review of fix-gen3).
// Usage: node tools/bench/scripts/fix-gen4-here.mjs <base with /en> <out.json>
// env: RENDER=on draws (hold the GPU lock C:/dev/.gpu-lock around the run); SHOT=<png>: one picture when the answer of step 2
// is on the screen (the box or the course); COURSE_MS (default 240 s). Read only: every request that is not a GET, HEAD or
// OPTIONS, and analytics, are aborted (listed in the JSON); no save button is pressed. Exit 1 on a failure.
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { pickBrowser } from '../src/chrome.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const [base, outFile] = process.argv.slice(2);
const RENDER = process.env.RENDER === 'on';
const SHOT = process.env.SHOT || '';
const COURSE_MS = Number(process.env.COURSE_MS ?? 240000);
// VIA=switch (int4 car 12b): step 2 asks through the pause menu's Course row (key Escape, the mouse on Beginner) instead of
// key Shift+G and the dialog; steps 2 and 3 judge the same answer
// VIA=editor (int4 car 12b): a course over the whole scan first (key Shift+G, Whole scan, Build), then the drone at PLACE, key
// Shift+B (the editor), its Course menu's Generate, Yes, and the same dialog's Beginner, Here, Build: the editor's ask meets the
// same answer; the box must show over the editor
const VIA = ['switch', 'editor'].includes(process.env.VIA) ? process.env.VIA : 'dialog';
const SCENE = '2f1ddf5f';
const PLACE = [84, 14, -72];
const ANCHOR_M = 10;
const PARAMS = `nowarn=1&set.input.howToFly=false&set.input.play=easy${RENDER ? '' : '&render=off'}`;

const out = { probe: 'fix-gen4-here', base, scene: SCENE, place: PLACE, live: !/localhost|127\.0\.0\.1/.test(base), via: VIA, render: RENDER, viewport: '1536x730@1.25', date: new Date().toISOString(), steps: [], blocked: [], errors: [] };
const save = () => outFile && writeFileSync(outFile, JSON.stringify(out, null, 1));
const check = (step, name, pass, detail) => {
    out.steps.push({ step, name, pass: !!pass, detail });
    console.log(`${step} ${name} ${pass ? 'PASS' : 'FAIL'} ${JSON.stringify(detail).slice(0, 500)}`);
    save();
};

/** In the page: the course, its request, the drone, the not-here box. */
const READ = () => {
    const g = window.__gsfpv || {};
    const c = g.course;
    let poses = [];
    try { poses = c && c.gatePoses ? c.gatePoses() : []; } catch { poses = []; }
    const s = g.session && g.session.runner ? g.session.runner.sim.s : null;
    const b = document.querySelector('[data-testid="gen-noroom"]');
    const grow = b && b.querySelector('[data-action="gen-noroom-grow"]');
    const r = grow && grow.getBoundingClientRect();
    return {
        status: g.status, lock: !!document.pointerLockElement, gates: c ? c.gates : 0, drawn: c ? c.drawn : 0, problem: c ? c.problem ?? null : null,
        poses: poses.map((q) => q.pos.map((v) => Math.round(v * 100) / 100)),
        request: c ? c.request ?? null : null,
        drone: s ? [s[0], s[1], s[2]] : null,
        box: b ? { text: (b.querySelector('.gen-noroom-text') || b).textContent, button: grow ? grow.textContent : null, visible: !!r && r.width > 0 && r.height > 0 } : null
    };
};
/** the probe's hold: the craft's place and attitude set each physics step (as n-route2-accept.mjs) */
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
const flat = (a, b) => (a && b ? Math.round(Math.hypot(a[0] - b[0], a[2] - b[2]) * 100) / 100 : null);
const courseUp = (s) => s.gates > 0 && s.drawn > 0;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const pick = pickBrowser({ expected: chromium.executablePath() });
const browser = await chromium.launch({ ...pick.launch, headless: true });
async function poll(page, ms, ok) {
    const t0 = Date.now();
    for (;;) {
        const s = await page.evaluate(READ);
        if (ok(s) || Date.now() - t0 > ms) return { ...s, ms: Date.now() - t0 };
        await sleep(250);
    }
}
async function press(page, act) {
    const b = page.locator(`[data-testid=gen-dialog] [data-action="${act}"]`);
    if (!(await b.count())) return false;
    await b.first().click();
    await sleep(250);
    return true;
}

let failed = false;
try {
    const ctx = await browser.newContext({ viewport: { width: 1536, height: 730 }, deviceScaleFactor: 1.25 });
    await ctx.route('**/*', (route) => {
        const r = route.request();
        const u = r.url();
        if (!['GET', 'HEAD', 'OPTIONS'].includes(r.method()) || /google-analytics|googletagmanager|doubleclick/.test(u)) {
            out.blocked.push(`${r.method()} ${u.slice(0, 120)}`);
            return route.abort();
        }
        return route.continue();
    });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => out.errors.push(String(e.message).slice(0, 160)));
    await page.goto(`${base}/fly/?scene=${SCENE}&${PARAMS}`, { waitUntil: 'load', timeout: 120000 });
    await page.waitForFunction(() => ['ready', 'error'].includes(window.__gsfpv && window.__gsfpv.status), null, { timeout: 300000 });
    const kb = await page.waitForSelector('.screen.radio [data-action=radio-keyboard]', { timeout: 6000 }).then(() => true, () => false);
    if (kb) await page.locator('[data-action=radio-keyboard]').click();
    else { const x = page.locator('.screen.radio [data-action=radio-close]'); if (await x.count()) await x.first().click(); }
    await page.waitForFunction(() => !document.querySelector('.screen.radio'), null, { timeout: 15000 }).catch(() => 0);
    await page.waitForFunction(() => { const w = window.__gsfpv && window.__gsfpv.walls; return !w || w.state !== 'checking'; }, null, { timeout: 120000 }).catch(() => 0);
    await page.waitForFunction(() => !!(window.__gsfpv && window.__gsfpv.session && window.__gsfpv.session.baseCollision), null, { timeout: 180000 }).catch(() => 0);
    await sleep(1000);

    // 1 the pointer lock first, by a click into the scene
    await page.mouse.click(768, 438);
    await sleep(600);
    check(1, 'lock: a click into the scene takes the pointer lock', await page.evaluate(() => !!document.pointerLockElement), {});

    // 2 the drone at the place, the pause, key Shift+G, Beginner, Here, Build by the mouse
    if (VIA === 'editor') {
        // the editor opens only on a course: one over the whole scan from the spawn first
        await page.keyboard.press('Shift+KeyG');
        await page.waitForSelector('[data-testid=gen-dialog]', { timeout: 5000 }).catch(() => 0);
        await press(page, 'gen-where-scan');
        await press(page, 'gen-build');
        const first = await poll(page, COURSE_MS, (q) => courseUp(q) || (!!q.problem && q.problem !== 'cancelled'));
        out.firstCourse = { gates: first.gates, problem: first.problem, ms: first.ms, gate1: first.poses[0] ?? null };
        await sleep(1500);
        await page.mouse.click(768, 438);
        await sleep(600);
    }
    await page.evaluate(HOLD, [PLACE, [1, 0, 0, 0], true]);
    await sleep(1500);
    const drone = (await page.evaluate(READ)).drone;
    let paused = true;
    if (VIA === 'editor') {
        await page.keyboard.press('Shift+KeyB');
        await page.waitForSelector('[data-top="course"]', { timeout: 30000 }).catch(() => 0);
        await sleep(800);
    } else {
        await page.keyboard.press('Escape');
        paused = await page.waitForSelector('.pause-menu', { timeout: 6000 }).then(() => true, () => false);
    }
    let opened = false;
    let pressed = [];
    if (VIA === 'editor') {
        // the editor's Course menu, Generate, Yes (the unsaved changes are lost), then the dialog as from the flight
        const m = page.locator('[data-top="course"]');
        const hasMenu = (await m.count()) > 0;
        if (hasMenu) { await m.first().click(); await sleep(400); }
        const it = page.locator('.ce-menu [data-item="generate"]');
        const hasItem = (await it.count()) > 0;
        if (hasItem) { await it.first().click(); await sleep(500); }
        const yes = page.locator('.life-ask [data-ask="yes"]');
        if (await yes.count()) { await yes.first().click(); await sleep(600); }
        opened = await page.waitForSelector('[data-testid=gen-dialog]', { timeout: 5000 }).then(() => true, () => false);
        await sleep(300);
        pressed = [hasMenu, hasItem, await press(page, 'gen-level-beginner'), await press(page, 'gen-where-here'), await press(page, 'gen-build')];
        out.editorOpen = await page.evaluate(() => !!(window.__gsfpv && window.__gsfpv.course && window.__gsfpv.course.editor && window.__gsfpv.course.editor.open));
    } else if (VIA === 'switch') {
        // int4 car 12b: the pause menu's Course row (car 11's level switch) lays a Here course at its level from the pilot's
        // place; the 'not-here' answer must come as the same box and button as the dialog's, never a silent far course
        const b = page.locator('.pause-menu [data-testid="course-level-row"] [data-action="course-level-beginner"]');
        opened = (await b.count()) > 0;
        if (opened) { await b.first().click(); await sleep(250); }
        pressed = [opened];
    } else {
        await page.keyboard.press('Shift+KeyG');
        opened = await page.waitForSelector('[data-testid=gen-dialog]', { timeout: 5000 }).then(() => true, () => false);
        if (!opened) {
            const item = page.locator('.pause-menu [data-action="pause.course"]');
            if (await item.count()) await item.first().click();
            opened = await page.waitForSelector('[data-testid=gen-dialog]', { timeout: 5000 }).then(() => true, () => false);
        }
        await sleep(300);
        pressed = [await press(page, 'gen-level-beginner'), await press(page, 'gen-where-here'), await press(page, 'gen-build')];
    }
    const s2 = await poll(page, COURSE_MS, (q) => courseUp(q) || (!!q.problem && q.problem !== 'cancelled'));
    await sleep(1500);
    const a2 = { ...(await page.evaluate(READ)), ms: s2.ms };
    if (SHOT) await page.screenshot({ path: SHOT });
    if (VIA === 'editor') {
        // what lies under the middle of the box's button: the button itself, not the editor over it
        out.editorAtAnswer = await page.evaluate(() => {
            const e = window.__gsfpv && window.__gsfpv.course && window.__gsfpv.course.editor;
            const g = document.querySelector('[data-testid="gen-noroom"] [data-action="gen-noroom-grow"]');
            const r = g && g.getBoundingClientRect();
            const top = r && r.width > 0 ? document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) : null;
            return { open: !!(e && e.open), buttonOnTop: !!top && (top === g || g.contains(top)) };
        });
    }
    const asked = a2.request && a2.request.anchor ? a2.request.anchor : null;
    // in the editor a failed build brings the course before back as it was (regen-wait.ts endWait): that kept course is not
    // an answer; it must be the whole-scan course of the start, gate 1 where it was
    const same = (p, q) => !!p && !!q && p.every((v, i) => Math.abs(v - q[i]) < 0.01);
    const keptBefore = VIA === 'editor' && a2.problem === 'not here' && !!out.firstCourse && a2.gates === out.firstCourse.gates && same(a2.poses[0], out.firstCourse.gate1);
    if (VIA === 'editor') out.keptBefore = keptBefore;
    const laid = courseUp(a2) && !keptBefore;
    const gate1M = laid ? flat(a2.poses[0], asked) : null;
    const near = laid && gate1M !== null && gate1M <= ANCHOR_M;
    // the box asks a choice by the mouse: the pointer lock is let go while it shows (lane fix-gen4 S3, play/mouse-look.ts CURSOR_WINDOWS)
    const notHere = !laid && a2.problem === 'not here' && !!a2.box && a2.box.visible && !!a2.box.button && !a2.lock
        && (VIA !== 'editor' || (!!out.editorAtAnswer && out.editorAtAnswer.buttonOnTop));
    check(2, 'here: asked at the drone\'s place; gate 1 within 10 m of the place asked, or the not-here box with its button',
        paused && opened && pressed.every(Boolean) && flat(drone, PLACE) <= 1 && flat(asked, PLACE) <= 1 && (near || notHere),
        { drone, asked, answer: laid ? 'course' : a2.problem, gate1ToAskedM: gate1M, gates: a2.gates, box: a2.box, lockAtAnswer: a2.lock, ms: a2.ms, paused, opened, pressed, level: a2.request ? a2.request.level : null, spread: a2.request ? a2.request.spread : null });

    // 3 the box's button by the mouse: a beginner course over the whole scan
    if (notHere) {
        const g = await page.locator('[data-testid="gen-noroom"] [data-action="gen-noroom-grow"]').first().boundingBox();
        // what lies under the pointer where the mouse presses (the button itself, or something over it)
        const hit = g ? await page.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return e ? (e.getAttribute('data-action') || e.className || e.tagName) : null; }, [g.x + g.width / 2, g.y + g.height / 2]) : null;
        if (g) await page.mouse.click(g.x + g.width / 2, g.y + g.height / 2);
        // a line every 10 s: which box shows, the problem, the request's spread (where the press led)
        const timeline = [];
        const look = () => page.evaluate(() => {
            const c = (window.__gsfpv || {}).course;
            const box = ['gen-noroom', 'gen-progress'].filter((id) => { const b = document.querySelector(`[data-testid="${id}"]`); return b && b.getBoundingClientRect().height > 0; });
            return { box, problem: c ? c.problem ?? null : null, spread: c && c.request ? c.request.spread : null, gates: c ? c.gates : 0 };
        });
        let last = 0;
        const w = await poll(page, COURSE_MS, (q) => {
            if (Date.now() - last > 10000) { last = Date.now(); look().then((v) => timeline.push(v), () => 0); }
            // the editor shows the kept course while it waits: only a new one (gate 1 moved) or another problem ends the wait
            const kept = VIA === 'editor' && !!out.firstCourse && same(q.poses[0], out.firstCourse.gate1);
            return (courseUp(q) && !kept && !!q.request && q.request.spread === 'wide') || (!!q.problem && q.problem !== 'cancelled' && q.problem !== 'not here');
        });
        out.grow = { hit, button: g, timeline };
        await sleep(1500);
        const sw = await page.evaluate(READ);
        check(3, 'grow: the box\'s button builds the beginner course over the whole scan',
            courseUp(sw) && !!sw.request && sw.request.spread === 'wide' && sw.request.level === 'beginner',
            { gates: sw.gates, problem: sw.problem, spread: sw.request ? sw.request.spread : null, level: sw.request ? sw.request.level : null, ms: w.ms, boxLeft: !!sw.box && sw.box.visible });
    } else {
        check(3, 'grow: a course came up at the place, nothing to press', near, { answer: laid ? 'course' : a2.problem });
    }
    await ctx.close();
} catch (e) { out.fail = String(e).slice(0, 300); console.log('FAIL', out.fail); failed = true; }
const bad = out.steps.filter((q) => !q.pass).map((q) => q.step);
out.verdict = { pass: !failed && bad.length === 0 && out.steps.length === 3, failed: bad };
save();
console.log(JSON.stringify(out.verdict));
await browser.close();
process.exit(out.verdict.pass ? 0 : 1);
