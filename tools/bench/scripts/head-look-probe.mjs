// Lane head-look (the owner's message 86, 2026-12-06): the goggles' head pose turns the FPV view. Shramko Goggles Link sends
// window events 'shramko-headpose' {yaw, pitch, roll, t} about 100 times a second (the contract: apps/fly/src/play/head-look.ts).
// This probe plays the program: it sends the events from inside the page at 100 Hz and reads where the camera looks
// (window.__gsfpv.headLook().forward and .up, the renderer's camera itself). At 1536x730, device scale 1.25, the switch
// pressed with the MOUSE through the pause menu and Settings, Camera, the way a pilot does:
//   ready    the page has the head look, the switch is on by default, no event yet, the view is the drone's own
//   idle     1 s with no event: the view does not move
//   right    yaw +40: the view turns 40 degrees right (heading), the height of the view stays; the one line about the gyro shows
//   left     yaw -40: 40 degrees left
//   up       pitch +20: the view rises 20 degrees, the heading stays
//   down     pitch -20: the view drops 20 degrees
//   roll     roll +20: the picture leans 20 degrees as the head leans right, the aim stays
//   body     the drone's own pose never moved (render only: the flight never sees the head)
//   lost     the events stop at yaw +40: 0.3 s later the view still holds, 1.4 s later it is back at the drone's view
//   garbage  events with a broken detail are refused (the count stays, no page error)
//   f3       key F3 shows the line with the rate and the pose
//   off      the mouse: Escape, Settings, Camera, the switch "Goggles gyro" off: with events still coming at yaw +40 the view
//            goes back to the drone's view and stays there
//   reload   after a reload the switch is still off and the events do not turn the view
//   on       the mouse turns the switch on again: the view follows the head again
// PLAY=pilot (default): the drone's own camera with its uptilt (a radio pilot); PLAY=easy: the game scheme's gimbal (keyboard
// and mouse). Usage: node tools/bench/scripts/head-look-probe.mjs <base with /en> <out.json>
// env: RENDER=on draws (hold the GPU lock C:/dev/.gpu-lock around the run) and SHOTS=<dir> saves a picture per step;
// SCENE (default 2f1ddf5f). Read only: every request that is not a GET, HEAD or OPTIONS, and analytics, are aborted. Exit 1 on a failure.
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { pickBrowser } from '../src/chrome.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const [base, outFile] = process.argv.slice(2);
const RENDER = process.env.RENDER === 'on';
const SHOTS = process.env.SHOTS || '';
const PLAY = process.env.PLAY === 'easy' ? 'easy' : 'pilot';
const SCENE = process.env.SCENE || '2f1ddf5f';
const PARAMS = `nowarn=1&set.input.howToFly=false&set.input.play=${PLAY}${RENDER ? '' : '&render=off'}`;
const TOL = 2; // degrees
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

const out = { probe: 'head-look', base, scene: SCENE, play: PLAY, live: !/localhost|127\.0\.0\.1/.test(base), render: RENDER, viewport: '1536x730@1.25', date: new Date().toISOString(), steps: [], blocked: [], errors: [] };
const save = () => outFile && writeFileSync(outFile, JSON.stringify(out, null, 1));
let failed = false;
const check = (name, pass, detail) => {
    out.steps.push({ name, pass: !!pass, detail });
    if (!pass) failed = true;
    console.log(`${name} ${pass ? 'PASS' : 'FAIL'} ${JSON.stringify(detail).slice(0, 400)}`);
    save();
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const r1 = (v) => (v === null || v === undefined ? v : Math.round(v * 10) / 10);

/** In the page: the head look's numbers and where the camera looks (heading right-positive from -z, elevation, roll). */
const READ = () => {
    const g = window.__gsfpv || {};
    const h = g.headLook ? g.headLook() : null;
    if (!h) return { hook: false };
    const [fx, fy, fz] = h.forward, [ux, uy, uz] = h.up;
    const D = 180 / Math.PI;
    const rl = Math.hypot(fz, fx) || 1; // right = forward x world up = (-fz, 0, fx)
    const s = g.session;
    const ld = s && s.lastDrawn;
    return {
        hook: true, on: h.on, tracking: h.tracking, events: h.events, rate: h.rate, view: h.view, share: h.share, told: h.told,
        heading: Math.atan2(fx, -fz) * D, elev: Math.asin(Math.max(-1, Math.min(1, fy))) * D, roll: Math.asin(Math.max(-1, Math.min(1, (-fz * ux + fx * uz) / rl))) * D,
        forward: h.forward, body: ld ? Array.from(ld.quat) : null, aim: !!(s && s.cameraAim && s.cameraAim()),
        flash: (document.querySelector('#ui') || document.body).innerText.includes('Goggles gyro:')
    };
};
/** In the page: the sender that plays Shramko Goggles Link (100 Hz while `on`). */
const SENDER = () => {
    if (window.__hp) return;
    window.__hp = { yaw: 0, pitch: 0, roll: 0, on: false };
    setInterval(() => {
        const p = window.__hp;
        if (p.on) dispatchEvent(new CustomEvent('shramko-headpose', { detail: { yaw: p.yaw, pitch: p.pitch, roll: p.roll, t: performance.now() } }));
    }, 10);
};
const send = (page, p) => page.evaluate((q) => Object.assign(window.__hp, q), p);
const dHead = (a, b) => { let d = a - b; while (d > 180) d -= 360; while (d < -180) d += 360; return d; };
const angle = (a, b) => Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))) * 180 / Math.PI;
const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${PLAY}-${name}.png` }); };

const pick = pickBrowser({ expected: chromium.executablePath() });
const browser = await chromium.launch({ ...pick.launch, headless: true });

async function open(page) {
    await page.goto(`${base}/fly/?scene=${SCENE}&${PARAMS}`, { waitUntil: 'load', timeout: 120000 });
    await page.waitForFunction(() => ['ready', 'error'].includes(window.__gsfpv && window.__gsfpv.status), null, { timeout: 300000 });
    const kb = await page.waitForSelector('.screen.radio [data-action=radio-keyboard]', { timeout: 6000 }).then(() => true, () => false);
    if (kb) await page.locator('[data-action=radio-keyboard]').click();
    else { const x = page.locator('.screen.radio [data-action=radio-close]'); if (await x.count()) await x.first().click(); }
    await page.waitForFunction(() => !document.querySelector('.screen.radio'), null, { timeout: 15000 }).catch(() => 0);
    await page.waitForFunction(() => !!(window.__gsfpv && window.__gsfpv.session && window.__gsfpv.session.baseCollision), null, { timeout: 180000 }).catch(() => 0);
    await sleep(1500);
    await page.evaluate(SENDER);
}
/** The mouse: Escape (the pause menu), Settings, the Camera group, the switch of the head look; then Escape out. */
async function flip(page) {
    await page.keyboard.press('Escape');
    await page.waitForSelector('[data-action="pause.settings"]', { state: 'attached', timeout: 8000 });
    const item = page.locator('[data-action="pause.settings"]').first();
    if (!(await item.isVisible()) && (await page.locator('[data-action=menu-more]').count())) await page.locator('[data-action=menu-more]').first().click();
    await item.click();
    await page.waitForSelector('.set-rail-btn[data-group=camera]', { timeout: 8000 });
    await page.locator('.set-rail-btn[data-group=camera]').first().click();
    await sleep(400);
    const sw = page.locator('[data-testid="setting-camera.headLook"] label.sw');
    const seen = await sw.count();
    if (seen) await sw.first().click();
    await sleep(300);
    const label = seen ? await page.locator('[data-testid="setting-camera.headLook"]').first().innerText() : '';
    await page.keyboard.press('Escape'); // closes Settings
    await sleep(300);
    if (await page.locator('[data-action="pause.settings"]').count()) await page.keyboard.press('Escape'); // closes the pause menu
    await sleep(500);
    return { seen, label: label.replace(/\s+/g, ' ').slice(0, 160) };
}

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
    await open(page);
    out.release = await page.evaluate(() => fetch('/release.json').then((r) => r.json()).then((j) => j.commit || j.sha || j).catch(() => null));

    const s0 = await page.evaluate(READ);
    check('ready', s0.hook && s0.on === true && s0.events === 0 && s0.view === null, { hook: s0.hook, on: s0.on, events: s0.events, view: s0.view, aim: s0.aim, heading: r1(s0.heading), elev: r1(s0.elev), roll: r1(s0.roll) });
    if (!s0.hook) throw new Error('no head look on this page (window.__gsfpv.headLook)');
    await shot(page, '0-straight');
    await sleep(1000);
    const si = await page.evaluate(READ);
    check('idle', angle(si.forward, s0.forward) < 0.3, { moved: r1(angle(si.forward, s0.forward)) });

    const pose = async (name, p, want) => {
        await send(page, { ...p, on: true });
        await sleep(700);
        const s = await page.evaluate(READ);
        const d = { heading: dHead(s.heading, s0.heading), elev: s.elev - s0.elev, roll: s.roll - s0.roll };
        const ok = Math.abs(d.heading - want.heading) <= TOL && Math.abs(d.elev - want.elev) <= TOL && Math.abs(d.roll - want.roll) <= TOL && s.tracking;
        check(name, ok, { want, got: { heading: r1(d.heading), elev: r1(d.elev), roll: r1(d.roll) }, rate: s.rate, view: s.view && { yaw: r1(s.view.yawDeg), pitch: r1(s.view.pitchDeg), roll: r1(s.view.rollDeg) } });
        await shot(page, name);
        return s;
    };
    const sr = await pose('right', { yaw: 40, pitch: 0, roll: 0 }, { heading: 40, elev: 0, roll: 0 });
    check('told', sr.told && sr.flash, { told: sr.told, lineOnScreen: sr.flash });
    await pose('left', { yaw: -40, pitch: 0, roll: 0 }, { heading: -40, elev: 0, roll: 0 });
    await pose('up', { yaw: 0, pitch: 20, roll: 0 }, { heading: 0, elev: 20, roll: 0 });
    await pose('down', { yaw: 0, pitch: -20, roll: 0 }, { heading: 0, elev: -20, roll: 0 });
    const sl = await pose('roll', { yaw: 0, pitch: 0, roll: 20 }, { heading: 0, elev: 0, roll: 20 });
    // the parked drone's own pose: the same as before the first event (control: the idle second without events)
    const diff = (a, b) => (a && b ? Math.max(...a.map((v, i) => Math.abs(v - b[i]))) : null);
    const bodyMoved = diff(s0.body, sl.body), control = diff(s0.body, si.body);
    check('body', bodyMoved !== null && bodyMoved < 1e-4, { bodyQuatDiff: bodyMoved, idleControl: control });

    // the events stop at yaw +40
    await send(page, { yaw: 40, pitch: 0, roll: 0, on: true });
    await sleep(700);
    await send(page, { on: false });
    await sleep(300);
    const h1 = await page.evaluate(READ);
    await sleep(1100);
    const h2 = await page.evaluate(READ);
    check('lost', Math.abs(dHead(h1.heading, s0.heading) - 40) <= TOL && h2.view === null && !h2.tracking && angle(h2.forward, s0.forward) < 0.5,
        { heldAt300ms: r1(dHead(h1.heading, s0.heading)), at1400ms: r1(dHead(h2.heading, s0.heading)), view: h2.view, tracking: h2.tracking });
    await shot(page, 'lost');

    const n0 = h2.events;
    await page.evaluate(() => {
        for (const d of [null, 5, 'x', {}, { yaw: 1 }, { yaw: 'a', pitch: 0 }, { yaw: NaN, pitch: 0 }, { yaw: 1, pitch: Infinity }]) dispatchEvent(new CustomEvent('shramko-headpose', { detail: d }));
        dispatchEvent(new Event('shramko-headpose'));
    });
    await sleep(200);
    const g1 = await page.evaluate(READ);
    check('garbage', g1.events === n0 && g1.view === null && out.errors.length === 0, { events: g1.events, before: n0, errors: out.errors.length });

    // F3 with the events coming
    await send(page, { yaw: 25, pitch: -10, roll: 0, on: true });
    await page.keyboard.press('F3');
    await sleep(800);
    const f3 = await page.evaluate(() => { const e = document.querySelector('[data-testid=head-line]'); return e ? { shown: !e.hidden && e.getClientRects().length > 0, text: e.textContent } : null; });
    check('f3', !!f3 && f3.shown && /\/s/.test(f3.text) && f3.text.includes('+25.0'), f3);
    await shot(page, 'f3');
    await page.keyboard.press('F3');

    // the switch off with the mouse, the events still coming at yaw +40
    await send(page, { yaw: 40, pitch: 0, roll: 0, on: true });
    await sleep(500);
    const fo = await flip(page);
    await sleep(900);
    const so = await page.evaluate(READ);
    check('off', fo.seen && so.on === false && so.view === null && angle(so.forward, s0.forward) < 0.5 && so.tracking,
        { row: fo, on: so.on, view: so.view, heading: r1(dHead(so.heading, s0.heading)), tracking: so.tracking });
    await shot(page, 'off');

    await send(page, { on: false });
    await open(page);
    const s1 = await page.evaluate(READ);
    await send(page, { yaw: 40, pitch: 0, roll: 0, on: true });
    await sleep(800);
    const s2 = await page.evaluate(READ);
    check('reload', s1.on === false && s2.view === null && angle(s2.forward, s1.forward) < 0.5 && s2.events > 30, { on: s1.on, view: s2.view, moved: r1(angle(s2.forward, s1.forward)), events: s2.events });

    const fn = await flip(page);
    await sleep(800);
    const s3 = await page.evaluate(READ);
    check('on', s3.on === true && Math.abs(dHead(s3.heading, s1.heading) - 40) <= TOL, { row: fn, on: s3.on, heading: r1(dHead(s3.heading, s1.heading)) });
    await shot(page, 'on');
    check('errors', out.errors.length === 0, out.errors);
} catch (e) {
    check('run', false, String(e && e.stack || e).slice(0, 400));
} finally {
    await browser.close();
    out.verdict = failed ? 'FAIL' : 'PASS';
    save();
    console.log(`head-look ${PLAY}: ${out.verdict}`);
    process.exit(failed ? 1 : 0);
}
