// Lane w6-latency acceptance: the FPV link latency setting, on a laptop-size window (1536x730 at device scale 1.25),
// render off (the timing is read from the page's hooks, not from pixels), a simulated standard gamepad (NOT a real one).
// Read-only on any site: nothing is saved, sent or created there (the setting lives in this throwaway browser profile).
// The pilot's path:
//   base    the link Off: a yaw step shows in the drawn camera heading when it shows in the flight model (within one frame)
//   setO3   pause menu -> Settings -> Camera -> FPV link latency -> DJI O3, by mouse; the rows read 30 and 7 ms
//   o3      the same yaw step: the view turns 30 ms after the model (video), the model 7 ms later than in `base`
//           (control), the view 37 ms later than in `base`; each within one frame
//   reload  after a reload the choice is still DJI O3 and the session flies with 30 and 7 ms   (full run only)
//   off     Off again by mouse: no delay again, as in `base`                                    (full run only)
// How a step is timed (the page's own hooks): T is the page time of the first input sample with the yaw stick over
// half that the controls hand to FlightSession.input; every frame (session.onFrame) records the frame's page time,
// the heading of session.lastDrawn (the pose the view was drawn from) and of the flight model. The onset of a turn is
// the page time its heading first passes 1 degree, interpolated between the two frames around it.
// Prints one JSON verdict; exit 1 on a failure.
// Usage: node w6-latency-probe.mjs <base with the locale> <out.json> [full|quick]
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { pickBrowser, describeBrowser } from '../src/chrome.mjs';
const ROOT = fileURLToPath(new URL('../../../', import.meta.url)).replace(/\\/g, '/').replace(/\/$/, '');
const require = createRequire(ROOT + '/tools/bench/package.json');
const { chromium } = require('playwright');
const base = process.argv[2] ?? 'http://localhost:7600/en';
const outFile = process.argv[3] ?? 'U:/Temp/gsfpv-train4/w6-latency/probe.json';
const quick = process.argv[4] === 'quick';
mkdirSync(dirname(outFile), { recursive: true });

/** DJI O3 in apps/fly/src/session/latency.ts LINK_PRESETS */
const O3 = { videoMs: 30, controlMs: 7 };
const PAD_ID = 'Xbox 360 Controller (XInput STANDARD GAMEPAD)';
const KEY = `gp:${PAD_ID}:4:17:standard`;
/** The wizard's setup of a standard pad in Mode 2: left stick throttle (axis 1) + yaw (0), right pitch (3) + roll (2); button 0 arms. */
const PROFILE = {
    version: 1, deviceKey: KEY, deviceName: PAD_ID, created: '2026-11-28T10:00:00.000Z', wizard: 2, deadband: 0.02, angleMode: null, mode: 2,
    axes: {
        roll: { index: 2, invert: false, center: 0, min: -1, max: 1 }, pitch: { index: 3, invert: true, center: 0, min: -1, max: 1 },
        throttle: { index: 1, invert: true, center: 0, min: -1, max: 1 }, yaw: { index: 0, invert: false, center: 0, min: -1, max: 1 }
    },
    arm: { kind: 'button', bit: 0, toggle: true }
};

function installPad(id) {
    const s = { axes: [0, 0, 0, 0], buttons: 0, ts: performance.now() };
    window.__pad = { set(axes, buttons) { if (axes) s.axes = axes.slice(); if (buttons !== undefined) s.buttons = buttons; s.ts = performance.now(); } };
    const buttons = Array.from({ length: 17 }, (_, i) => ({ get pressed() { return ((s.buttons >> i) & 1) === 1; }, get value() { return (s.buttons >> i) & 1; }, touched: false }));
    const pad = { id, index: 0, connected: true, mapping: 'standard', vibrationActuator: null, get axes() { return s.axes; }, buttons, get timestamp() { return s.ts; } };
    Object.defineProperty(Navigator.prototype, 'getGamepads', { value: () => [pad, null, null, null], configurable: true });
}

const out = { what: 'FPV link latency: yaw step timing by the page hooks (w6-latency-probe.mjs; simulated gamepad, no real controller)', base, viewport: '1536x730@1.25', mode: quick ? 'quick' : 'full', steps: {} };
let failed = 0;
const ok = (name, pass, detail) => { if (!pass) failed++; out.steps[name] = { pass, ...detail }; console.log(name, pass ? 'PASS' : 'FAIL', JSON.stringify(detail)); };

const pick = pickBrowser({ expected: chromium.executablePath() });
const browser = await chromium.launch({ ...pick.launch, headless: true });
out.browser = describeBrowser(pick, browser.version());
const ctx = await browser.newContext({ viewport: { width: 1536, height: 730 }, deviceScaleFactor: 1.25 });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e.message).slice(0, 160)));
// read-only on any site: only GET, HEAD and OPTIONS leave the page
const blocked = [];
await page.route('**/*', (r) => { const m = r.request().method(); if (m === 'GET' || m === 'HEAD' || m === 'OPTIONS') return r.continue(); blocked.push(`${m} ${r.request().url().slice(0, 120)}`); return r.abort(); });
await page.addInitScript(installPad, PAD_ID);
const url = `${base}/fly/?scene=39e63ce9&nowarn=1&render=off`;
const wait = (ms) => page.waitForTimeout(ms);
const ready = async () => {
    await page.waitForFunction(() => window.__gsfpv?.status === 'ready', null, { timeout: 120000 });
    await page.waitForFunction(() => window.__gsfpv?.controls?.source === 'gamepad', null, { timeout: 15000 }).catch(() => undefined);
    await wait(800);
};
/** The pad's sticks [lx, ly, rx, ry] as the pilot holds them (up +1). */
const hold = async (l, r, ms = 400, buttons) => {
    await page.evaluate(([a, b]) => window.__pad.set(a, b), [[l[0], -l[1], r[0], -r[1]], buttons]);
    await wait(ms);
};
const linkNow = () => page.evaluate(() => { const h = window.__gsfpv; const l = h.session?.linkLatency; return { link: h.prefs?.get?.('camera.fpvLink') ?? null, session: l ? { videoMs: l.videoMs, controlMs: l.controlMs } : null }; });

/** Settings by mouse: Esc opens the pause menu, then clicks: Settings, the Camera group, the link's list, the choice. */
const pickLink = async (value) => {
    await page.keyboard.press('Escape');
    await page.locator('[data-action="pause.settings"]').click({ timeout: 5000 });
    await page.locator('.set-rail-btn[data-group="camera"]').click({ timeout: 5000 }).catch(() => undefined);
    const row = page.locator('[data-testid="setting-camera.fpvLink"]');
    await row.scrollIntoViewIfNeeded({ timeout: 5000 });
    const sel = row.locator('select');
    await sel.click({ timeout: 5000 });
    await sel.selectOption(value, { timeout: 5000 });
    await wait(200);
    const num = async (id) => { const r = page.locator(`[data-testid="setting-${id}"] input`).first(); return (await r.count()) ? Number(await r.inputValue()) : null; };
    const rows = { videoMs: await num('camera.linkVideoMs'), controlMs: await num('camera.linkControlMs'), shown: await row.isVisible() };
    await page.locator('[data-action="settings-close"]').click({ timeout: 5000 });
    await wait(300);
    const cont = page.locator('[data-action="pause.continue"]');
    if (await cont.isVisible().catch(() => false)) await cont.click();
    await wait(500);
    return rows;
};

/** Records T and every frame's drawn and model heading (installed once per page load). */
const installRecorder = () => page.evaluate(() => {
    const s = window.__gsfpv.session;
    const rec = { on: false, T: null, frames: [] };
    window.__latRec = rec;
    const input = s.input.bind(s);
    s.input = (ch, tMs, id) => { if (rec.on && rec.T === null && ch[3] > 0.5) rec.T = tMs; return input(ch, tMs, id); };
    // heading of the body's x axis on the ground plane, degrees
    const head = (q) => { const [w, x, y, z] = q; return Math.atan2(2 * (x * z - w * y), 1 - 2 * (y * y + z * z)) * 180 / Math.PI; };
    const prev = s.onFrame;
    s.onFrame = (...a) => {
        prev?.(...a);
        if (!rec.on) return;
        const ft = s.frameTimes, d = s.lastDrawn, m = s.runner?.sim?.s;
        if (!d || !m || !ft?.length) return;
        rec.frames.push({ t: ft[ft.length - 1], view: head(d.quat), model: head([m[6], m[7], m[8], m[9]]) });
    };
});

/** Arm, lift, hover; then the yaw stick from 0 to full. Returns the onsets after T of the model and of the view. */
const yawStep = async () => {
    await hold([0, -1], [0, 0], 400, 0); await hold([0, -1], [0, 0], 400, 1); await hold([0, -1], [0, 0], 400, 0);
    await hold([0, 0.3], [0, 0], 500); await hold([0, 0.1], [0, 0], 400);
    await page.evaluate(() => { const r = window.__latRec; r.on = true; r.T = null; r.frames = []; });
    await wait(250);
    await hold([1, 0.1], [0, 0], 450);
    const r = await page.evaluate(() => { const r = window.__latRec; r.on = false; return { T: r.T, frames: r.frames, block: window.__gsfpv.controls?.block ?? null }; });
    await hold([0, -1], [0, 0], 300, 1); await hold([0, -1], [0, 0], 300, 0);
    if (r.T === null || r.frames.length < 10) return { error: 'no yaw sample or no frames', T: r.T, frames: r.frames.length };
    const before = r.frames.filter((f) => f.t <= r.T);
    const ref = before.length ? before[before.length - 1] : r.frames[0];
    const wrap = (a) => ((a + 540) % 360) - 180;
    const onset = (key) => {
        let p = null;
        for (const f of r.frames) {
            const d = Math.abs(wrap(f[key] - ref[key]));
            if (f.t > r.T && d >= 1) {
                if (!p) return f.t - r.T;
                const dp = Math.abs(wrap(p[key] - ref[key]));
                return p.t - r.T + (f.t - p.t) * (1 - dp) / ((d - dp) || 1);
            }
            p = f.t > r.T ? { ...f } : f;
        }
        return null;
    };
    const dts = r.frames.slice(1).map((f, i) => f.t - r.frames[i].t).sort((a, b) => a - b);
    const frameMs = dts[Math.floor(dts.length / 2)];
    const round = (v) => (v === null ? null : Math.round(v * 10) / 10);
    return { modelMs: round(onset('model')), viewMs: round(onset('view')), frameMs: round(frameMs), frames: r.frames.length, block: r.block };
};

try {
    await page.goto(url, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__gsfpv?.status === 'ready', null, { timeout: 120000 });
    await page.evaluate(([p, key]) => {
        const s = window.__gsfpv.prefs; const f = s.export();
        f.collections.radioProfiles = { v: 1, items: { [key]: p }, last: { kind: 'gamepad', key } };
        s.importFile(f, 'replace'); s.flush();
    }, [PROFILE, KEY]);
    await page.reload({ waitUntil: 'load' });
    await ready();
    await installRecorder();
    await page.mouse.click(768, 365); // into the scene first (the pointer lock of a mouse pilot)
    await wait(300);

    const b = await yawStep();
    const bLink = await linkNow();
    const bOk = b.viewMs !== null && b.modelMs !== null && Math.abs(b.viewMs - b.modelMs) <= b.frameMs;
    ok('base', bOk && bLink.link !== 'djiO3', { ...b, ...bLink, viewMinusModelMs: bOk ? Math.round((b.viewMs - b.modelMs) * 10) / 10 : null });

    let rows = null, err = null;
    try { rows = await pickLink('djiO3'); } catch (e) { err = String(e.message).slice(0, 200); }
    const sLink = await linkNow();
    ok('setO3', sLink.link === 'djiO3' && rows?.videoMs === O3.videoMs && rows?.controlMs === O3.controlMs && sLink.session?.videoMs === O3.videoMs && sLink.session?.controlMs === O3.controlMs, { rows, ...sLink, err });

    const o = await yawStep();
    const fr = Math.max(o.frameMs ?? 0, b.frameMs ?? 0);
    const have = o.viewMs !== null && o.modelMs !== null && b.viewMs !== null && b.modelMs !== null;
    const video = have ? o.viewMs - o.modelMs : null;
    const control = have ? o.modelMs - b.modelMs : null;
    const total = have ? o.viewMs - b.viewMs : null;
    const r1 = (v) => (v === null ? null : Math.round(v * 10) / 10);
    ok('o3', have && Math.abs(video - O3.videoMs) <= fr && Math.abs(control - O3.controlMs) <= fr && Math.abs(total - O3.videoMs - O3.controlMs) <= fr,
        { ...o, videoMs: r1(video), controlMs: r1(control), viewLaterThanBaseMs: r1(total), expected: { ...O3, total: O3.videoMs + O3.controlMs }, toleranceMs: r1(fr) });

    if (!quick) {
        await page.reload({ waitUntil: 'load' });
        await ready();
        await installRecorder();
        await page.mouse.click(768, 365);
        await wait(300);
        const rl = await linkNow();
        const shownRow = await page.evaluate(() => !!document.querySelector('[data-testid="setting-camera.fpvLink"]'));
        ok('reload', rl.link === 'djiO3' && rl.session?.videoMs === O3.videoMs && rl.session?.controlMs === O3.controlMs, { ...rl, settingsOpen: shownRow });

        let rows2 = null, err2 = null;
        try { rows2 = await pickLink('off'); } catch (e) { err2 = String(e.message).slice(0, 200); }
        const f = await yawStep();
        const oLink = await linkNow();
        const fOk = f.viewMs !== null && f.modelMs !== null && b.viewMs !== null;
        const frf = Math.max(f.frameMs ?? 0, b.frameMs ?? 0);
        ok('off', fOk && oLink.link === 'off' && rows2?.videoMs === 0 && rows2?.controlMs === 0 && oLink.session?.videoMs === 0 && oLink.session?.controlMs === 0
            && Math.abs(f.viewMs - f.modelMs) <= frf && Math.abs(f.viewMs - b.viewMs) <= frf,
            { ...f, rows: rows2, ...oLink, viewMinusModelMs: fOk ? r1(f.viewMs - f.modelMs) : null, viewMinusBaseMs: fOk ? r1(f.viewMs - b.viewMs) : null, err: err2 });
    }
} catch (e) {
    ok('run', false, { error: String(e.message).slice(0, 300) });
}
out.pageErrors = errors;
out.blockedRequests = blocked;
out.pass = failed === 0;
writeFileSync(outFile, JSON.stringify(out, null, 2));
console.log(JSON.stringify({ pass: out.pass, failed, steps: Object.fromEntries(Object.entries(out.steps).map(([k, v]) => [k, v.pass])) }));
await browser.close();
process.exit(failed ? 1 : 0);
