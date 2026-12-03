// Lane fix-sonic-mouse (train 5; the owner's message 84): in Fly by Sound flown with the keys and the mouse, the mouse must turn
// the craft as it does in the ordinary game scheme. The pilot's own path on a served release, headless, 1536 x 730 at device
// scale 1.25, ?render=off (no picture is judged): open the place, start it with a mouse click, click into the scene (the
// pointer lock), hold key W, move the mouse sideways (and a little up) inside the lock, and read the craft's heading, the
// aim and the camera gimbal before and after.
//
// The mouse movement is a `mousemove` with movementX/Y made by the page (as tools/bench/src/accept-v09-keys.ts does): the
// page's own handler under the lock is what runs; a real mouse in a visible window is not used. Headless Chrome has no voice:
// speechSynthesis is replaced by a queue that ends every line after 40 ms, so a lesson's spoken intro passes quickly.
//
// Places (argv[4], comma separated; default all): game (the ordinary game scheme, the reference), free (the free flight by
// sound, ?sonic=fly&scene=), and lessons by id (ears-walls cap 0, move-speed 60, hover-turn 90, free-garden 120).
// A place PASSES when the mouse is live there: the heading follows the asked turn (within TURN_TOL of it, inside SETTLE_S),
// or, in a lesson that holds the craft still on purpose (cap 0), neither mouse axis moves anything (no half-alive page).
//
// Usage: node tools/bench/scripts/fix-sonic-mouse-probe.mjs <base, e.g. http://localhost:7820> <out.json> [scene] [places]
// Prints one JSON verdict and exits 1 when a place FAILS. Read only: every request that is not a GET, HEAD or OPTIONS is
// aborted and listed in the verdict ('blocked'), so it runs as a live check (deploy/live-checks.sh, fix-sonic-mouse).
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { pickHarnessBrowser } from './visual-browser.mjs';
import { AIR_M, MAX_RETRIES, TAKEOFF_S, attemptKind, crashIndex, isFlying, rowVerdict } from './fix-sonic-mouse-judge.mjs';

const ROOT = fileURLToPath(new URL('../../../', import.meta.url)).replace(/\\/g, '/').replace(/\/$/, '');
const require = createRequire(ROOT + '/tools/bench/package.json');
const { chromium } = require('playwright');
const [base = 'http://localhost:7820', outFile = 'U:/Temp/gsfpv-train4/fix-sonic-mouse/probe.json', scene = '39e63ce9', placesArg = ''] = process.argv.slice(2);
const ALL = ['game', 'free', 'ears-walls', 'move-speed', 'hover-turn', 'free-garden'];
const places = placesArg ? placesArg.split(',') : ALL;
/** measuring switches (lane fix-mouse2): FSM_REPEAT=<n> runs the places n times; FSM_WALLS=on flies the game place with the walls ON (a diagnostic: at this scan's spawn the craft is held down by the collision, see the comment at the take-off) */
const REPEAT = Math.max(1, Number(process.env.FSM_REPEAT ?? 1) || 1);
const SPACE_MS = Number(process.env.FSM_SPACE_MS ?? 700) || 700;
/** the game row flies in open air: the walls switched off (the page's own switch), so that the scan cannot hold the craft; the lessons keep their walls */
const WALLS_OFF_FOR = (place) => place === 'game' && process.env.FSM_WALLS !== 'on';
/** the mouse turn asked: px right at sensitivity 1 (play/game.ts MOUSE_DEG_PER_PX 0.1 -> 30 degrees) and px up (-> 5 degrees) */
const DX_PX = 300;
const DY_PX = -50;
const ASK_YAW = 30;
const ASK_PITCH = 5;
/** the heading must come within this of the asked turn, degrees, within SETTLE_S of the movement */
const TURN_TOL = 6;
const SETTLE_S = 1.5;
/** a lesson's maxYawDps as the sound package ships it (packages/sonic-fpv/lessons/<id>.json assists) */
const capOf = (id) => {
    try { return JSON.parse(readFileSync(`${ROOT}/packages/sonic-fpv/lessons/${id}.json`, 'utf8')).assists?.maxYawDps ?? null; } catch { return null; }
};
const T0 = Date.now();
const log = (...a) => console.error(`[${((Date.now() - T0) / 1000).toFixed(0).padStart(4)}s]`, ...a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const wrap = (d) => { let x = d % 360; if (x > 180) x -= 360; else if (x <= -180) x += 360; return x; };
const r1 = (x) => (typeof x === 'number' ? Math.round(x * 10) / 10 : x);

function fastSpeech() {
    // a trusted mousemove under the lock (the browser's own, or a hand on this machine) would move the aim like the probe's
    // events do: dropped in the capture phase and counted, as accept-v09-keys does; the probe's own events are untrusted
    window.__stray = { n: 0, px: 0 };
    window.addEventListener('mousemove', (e) => {
        if (e.isTrusted && document.pointerLockElement) { window.__stray.n++; window.__stray.px += Math.abs(e.movementX) + Math.abs(e.movementY); e.stopImmediatePropagation(); }
    }, true);
    const synth = window.speechSynthesis;
    if (!synth) return;
    let queue = [];
    let current = null;
    let timer = 0;
    const next = () => {
        if (current !== null || queue.length === 0) return;
        const u = (current = queue.shift());
        u.dispatchEvent(new Event('start'));
        timer = setTimeout(() => { current = null; u.dispatchEvent(new Event('end')); next(); }, 40);
    };
    synth.speak = (u) => { queue.push(u); next(); };
    synth.cancel = () => {
        const all = [current, ...queue].filter((x) => x !== null);
        queue = [];
        clearTimeout(timer);
        current = null;
        for (const u of all) u.dispatchEvent(new Event('end'));
    };
    Object.defineProperty(synth, 'speaking', { get: () => current !== null });
    Object.defineProperty(synth, 'pending', { get: () => queue.length > 0 });
}

/** In the page: the craft's heading, the aim the camera looks along, the gimbal, the lock, the sound mode's lesson and phase. */
function read() {
    const h = window.__gsfpv;
    let g = null;
    try { g = h?.play?.()?.game ?? null; } catch { g = null; }
    let s = null;
    try { s = h?.sonic?.(false) ?? null; } catch { s = null; }
    const sim = h?.session?.sim ?? null;
    return {
        status: h?.status ?? null,
        crashed: sim ? !!sim.crashed : null,
        armed: sim ? !!sim.armed : null,
        locked: document.pointerLockElement !== null,
        headingDeg: g ? g.headingDeg : null,
        aimYawDeg: g ? g.aimYawDeg : null,
        gimbalDeg: g ? g.gimbalDeg : null,
        arm: g ? g.arm : null,
        lesson: s ? s.lesson ?? null : null,
        phase: s ? s.phase ?? null : null
    };
}

/**
 * In the page: what the craft is doing, for every trail sample (lane fix-mouse2): crashed, armed, tick and frame counters (the page
 * is stepping when they move), pause, a card or dialog open, position, speed, height over ground, whether it rests on the ground,
 * and the counts of contacts, crashes and respawns so far.
 */
function readState() {
    const h = window.__gsfpv;
    const sim = h?.session?.sim ?? null;
    let g = null;
    try { g = h?.play?.()?.game ?? null; } catch { g = null; }
    const ev = h?.events ?? [];
    const n = (t) => ev.reduce((c, e) => c + (e.type === t ? 1 : 0), 0);
    const vis = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'; };
    const cards = [...document.querySelectorAll('dialog[open], [role=dialog], [aria-modal=true]')].filter(vis).map((el) => (el.id || el.getAttribute('data-testid') || el.className || el.tagName).toString().slice(0, 40));
    const q = (x) => (typeof x === 'number' ? Math.round(x * 100) / 100 : x);
    const speed = sim ? Math.hypot(sim.s[3], sim.s[4], sim.s[5]) : null;
    return {
        tick: sim ? sim.tick : null,
        frames: h?.session?.frames ?? null,
        paused: h?.session ? !!h.session.paused : null,
        crashed: sim ? !!sim.crashed : null,
        armed: sim ? !!sim.armed : null,
        rest: sim ? q(sim.s[38]) : null,
        pos: sim ? [q(sim.s[0]), q(sim.s[1]), q(sim.s[2])] : null,
        speed: q(speed),
        groundM: g ? q(g.groundM) : null,
        landed: g ? g.landed : null,
        throttle: g ? q(g.throttle) : null,
        goal: g ? [q(g.goalForward), q(g.goalRight)] : null,
        contacts: n('contact'),
        crashes: n('crash'),
        respawns: n('respawn'),
        cards,
        hint: g ? [g.hintShown, g.reminderShown] : null
    };
}

const clickCentre = async (page, sel) => {
    const loc = page.locator(sel).first();
    await loc.scrollIntoViewIfNeeded().catch(() => undefined);
    const box = await loc.boundingBox();
    if (!box) return false;
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    return true;
};

const pick = pickHarnessBrowser({ expected: chromium.executablePath() }, false);
const browser = await chromium.launch({ ...pick.launch, args: [...(pick.launch.args ?? []), '--autoplay-policy=no-user-gesture-required'] });
const rows = [];
const errors = [];
const blocked = [];

async function measure(place) {
    const ctx = await browser.newContext({ viewport: { width: 1536, height: 730 }, deviceScaleFactor: 1.25 });
    await ctx.addInitScript(fastSpeech);
    // read-only on any site (a live check, int4 car 9): every request but GET, HEAD and OPTIONS is aborted and listed
    await ctx.route('**/*', (r) => { const m = r.request().method(); if (m === 'GET' || m === 'HEAD' || m === 'OPTIONS') return r.continue(); blocked.push(`${place}: ${m} ${r.request().url().slice(0, 120)}`); return r.abort(); });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(`${place}: ${String(e.message).slice(0, 160)}`));
    const row = { place, cap: null, askYaw: ASK_YAW, askPitch: ASK_PITCH };
    try {
        const cb = Math.random().toString(36).slice(2);
        if (place === 'game') {
            await page.goto(`${base}/en/fly/?scene=${scene}&nowarn=1&render=off&cb=${cb}`, { waitUntil: 'load' });
            await page.waitForFunction(() => window.__gsfpv?.status === 'ready', null, { timeout: 240000 });
            if (await page.waitForSelector('[data-action=radio-keyboard]', { timeout: 6000 }).then(() => true, () => false)) await clickCentre(page, '[data-action=radio-keyboard]');
            await sleep(1000);
        } else {
            const sonic = place === 'free' ? `fly&scene=${scene}` : place;
            await page.goto(`${base}/en/fly/?sonic=${sonic}&nowarn=1&render=off&cb=${cb}`, { waitUntil: 'load' });
            const sel = place === 'free' ? '[data-testid="sonic-start-scan"]' : `button.primary[data-lesson="${place}"]`;
            await page.waitForSelector(sel, { timeout: 60000 });
            await sleep(500);
            await clickCentre(page, sel);
            // the lesson's flight: its phase 'flying' (the pilot is asked to move), or the free flight ready
            const t = Date.now();
            let st = null;
            while (Date.now() - t < 120000) {
                st = await page.evaluate(read);
                if (st.status === 'ready' && st.lesson !== null && (st.phase === 'flying' || st.phase === null)) break;
                await sleep(300);
            }
            row.phaseAtStart = st?.phase ?? null;
            row.lesson = st?.lesson ?? null;
            await sleep(800);
        }
        row.cap = place === 'game' ? null : place === 'free' ? capOf('scan-free') : capOf(place);
        // click into the scene: the pointer lock
        if (WALLS_OFF_FOR(place)) row.wallsOff = await page.evaluate(() => { const w = window.__gsfpv?.wallsSwitch; if (!w) return false; w.set(false); return !w.on(); });
        await page.mouse.click(768, 420);
        await sleep(600);
        // Space: the motors start and the craft climbs. The game row (the reference) flies in open air (the page's walls switch off:
        // with the walls on, the craft at this scan's spawn sits under the collision, in contact with it, whatever Space does, and the
        // page's own rescue puts it back every few seconds: measured 9 s of Space, no lift, docs/wip/fix-mouse2.md) and holds Space
        // until the craft is in the flying state (armed, not crashed, AIR_M over the ground AND over where it started; at most
        // TAKEOFF_S). The lessons keep the short Space of before. Then key W held while the mouse turns, as the owner flew.
        const y0 = place === 'game' ? (await page.evaluate(readState)).pos?.[1] ?? null : null;
        row.y0 = y0;
        await page.keyboard.down('Space');
        if (place === 'game') {
            const t = Date.now();
            let s = null;
            row.takeoff = [];
            while (Date.now() - t < TAKEOFF_S * 1000) {
                await sleep(100);
                s = await page.evaluate(readState);
                row.takeoff.push([s.groundM, s.pos?.[1] ?? null, s.crashed ? 'X' : s.armed ? 'A' : '-']);
                if (isFlying(s, y0) || s.crashed) break;
            }
            row.takeoffS = Math.round((Date.now() - t) / 100) / 10;
        } else await sleep(SPACE_MS);
        await page.keyboard.up('Space');
        await sleep(800);
        await page.keyboard.down('KeyW');
        const a = await page.evaluate(read);
        row.stateBefore = await page.evaluate(readState);
        if (place === 'game' && !isFlying(row.stateBefore, y0)) {
            // never in the flying state: no mouse move (a craft on the ground steers nothing); the attempt is flown again or FAILs
            await page.keyboard.up('KeyW');
            row.kind = 'not-flying';
            row.before = { heading: r1(a.headingDeg), aim: r1(a.aimYawDeg), gimbal: r1(a.gimbalDeg), armed: a.armed, crashed: a.crashed };
            row.locked = a.locked;
            Object.assign(row, rowVerdict(row.kind, false));
            await ctx.close();
            return row;
        }
        for (let i = 0; i < 10; i++) {
            await page.evaluate(([dx, dy]) => { document.dispatchEvent(new MouseEvent('mousemove', { movementX: dx, movementY: dy, bubbles: true })); }, [DX_PX / 10, DY_PX / 10]);
            await sleep(30);
        }
        // a lesson that holds the craft still must say so (play.game.nothingToSteer, en): the page is not half alive, nor silently dead
        await sleep(300);
        row.noted = await page.evaluate(() => document.body.innerText.includes('nothing to steer'));
        const trail = [];
        const states = [];
        for (let i = 0; i < SETTLE_S * 10 - 3; i++) {
            await sleep(100);
            // W is let go 0.3 s after the movement: the craft brakes and hovers (a longer run meets the spawn's wall)
            if (i === 0) await page.keyboard.up('KeyW');
            const x = await page.evaluate(read);
            trail.push([r1(x.headingDeg), r1(x.aimYawDeg), r1(x.gimbalDeg), x.crashed ? 'X' : x.armed ? 'A' : '-']);
            states.push(await page.evaluate(readState));
        }
        const b = await page.evaluate(read);
        row.before = { heading: r1(a.headingDeg), aim: r1(a.aimYawDeg), gimbal: r1(a.gimbalDeg), armed: a.armed, crashed: a.crashed };
        row.trail = trail;
        row.states = states;
        row.stray = await page.evaluate(() => window.__stray);
        row.locked = a.locked;
        row.arm = a.arm;
        row.phase = b.phase;
        row.headingChange = a.headingDeg !== null && b.headingDeg !== null ? r1(wrap(b.headingDeg - a.headingDeg)) : null;
        row.aimChange = a.aimYawDeg !== null && b.aimYawDeg !== null ? r1(wrap(b.aimYawDeg - a.aimYawDeg)) : null;
        row.gimbalChange = a.gimbalDeg !== null && b.gimbalDeg !== null ? r1(b.gimbalDeg - a.gimbalDeg) : null;
        // the turn the craft made, from where it was asked to look before the movement (its aim; with none, its heading): the
        // heading may still be settling on the aim after the take-off when the movement starts
        // and judged on the median of the last six samples (0.6 s): in the game scheme the craft bumps the spawn's surroundings in
        // scan 39e63ce9 and one sample can swing 60 degrees off for 0.1 s while the aim is right
        const from = a.aimYawDeg ?? a.headingDeg;
        const lastTurns = trail.slice(-6).map((x) => x[0]).filter((h) => h !== null && from !== null).map((h) => wrap(h - from)).sort((p, q) => p - q);
        row.turn = lastTurns.length ? r1((lastTurns[(lastTurns.length - 1) >> 1] + lastTurns[lastTurns.length >> 1]) / 2) : null;
        // turned: the heading reached the asked turn at some sample (a bump after it reached it is the scan's, not the mouse's;
        // a dead mouse never reaches it)
        row.reachedAt = trail.findIndex((x) => x[0] !== null && from !== null && Math.abs(wrap(x[0] - from) - ASK_YAW) <= TURN_TOL);
        const turned = row.reachedAt >= 0;
        const still = row.headingChange !== null && Math.abs(row.headingChange) < 2 && Math.abs(row.gimbalChange ?? 0) < 0.5 && Math.abs(row.aimChange ?? 0) < 0.5;
        const pitchLive = row.gimbalChange !== null && Math.abs(row.gimbalChange - ASK_PITCH) < 1;
        // a place is right when both axes act, or (a lesson held still on purpose) neither does and the page says why
        const followed = a.locked && ((turned && pitchLive) || (row.cap === 0 && still && row.noted));
        // the game row: a crash or a respawn in the move is flown again; a craft that flew and did not follow is a FAIL
        row.kind = place === 'game' ? attemptKind(row.stateBefore, states, y0, row.reachedAt) : 'measure';
        row.crashAt = place === 'game' ? crashIndex(row.stateBefore, states) : -1;
        Object.assign(row, rowVerdict(row.kind, followed));
    } catch (e) {
        row.error = String(e).slice(0, 200);
        row.verdict = 'FAIL';
    }
    await ctx.close();
    return row;
}

/** One row, flown again (at most MAX_RETRIES times, each said in the row and on the terminal) after a crash or a craft that never lifted */
async function measureRow(place) {
    const retries = [];
    let row;
    for (let attempt = 1; ; attempt++) {
        row = await measure(place);
        const again = place === 'game' && (row.kind === 'not-flying' || row.kind === 'crashed') && !row.error && attempt <= MAX_RETRIES;
        if (!again) break;
        const why = row.kind === 'crashed' ? 'crashed' : 'not-flying';
        retries.push({ attempt, reason: why, takeoffS: row.takeoffS ?? null, state: row.stateBefore ? { armed: row.stateBefore.armed, crashed: row.stateBefore.crashed, groundM: row.stateBefore.groundM, pos: row.stateBefore.pos } : null, crashAt: row.crashAt ?? -1, crashState: row.crashAt >= 0 ? (({ crashed, crashes, respawns, pos }) => ({ crashed, crashes, respawns, pos }))(row.states[row.crashAt]) : null });
        log(`RETRY ${place}: attempt ${attempt} ${why}; the row is flown again`);
    }
    row.attempts = retries.length + 1;
    row.retries = retries;
    log(row.verdict, JSON.stringify(row));
    rows.push(row);
}

try {
    for (let k = 0; k < REPEAT; k++) for (const p of places) await measureRow(p);
} finally {
    await browser.close();
}
const verdict = { probe: 'fix-sonic-mouse', base, scene, viewport: '1536x730@1.25', asked: { yawDeg: ASK_YAW, pitchDeg: ASK_PITCH, settleS: SETTLE_S, tolDeg: TURN_TOL, airM: AIR_M, takeoffS: TAKEOFF_S, maxRetries: MAX_RETRIES }, retries: rows.flatMap((r) => (r.retries ?? []).map((x) => ({ place: r.place, ...x }))), pass: rows.every((r) => r.verdict === 'PASS'), rows, blocked: blocked.slice(0, 20), errors: errors.slice(0, 10) };
mkdirSync(dirname(outFile), { recursive: true });
writeFileSync(outFile, JSON.stringify(verdict, null, 2));
console.log(JSON.stringify({ pass: verdict.pass, rows: rows.map((r) => `${r.place} cap=${r.cap} lock=${r.locked} turn=${r.turn} head=${r.headingChange} aim=${r.aimChange} gimbal=${r.gimbalChange} reached=${r.reachedAt} noted=${r.noted} ${r.verdict}${r.reason ? ` (${r.reason})` : ''}${r.retries?.length ? ` RETRIED ${r.retries.map((x) => x.reason).join('+')}` : ''}`) }));
process.exit(verdict.pass ? 0 : 1);
