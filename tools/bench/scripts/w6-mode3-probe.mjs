// Lane w6-mode3 acceptance: stick modes 1 to 4 with a game controller (a fake standard-mapping pad on the Gamepad API,
// NOT a real one), on a laptop-size window (1536x730 at device scale 1.25). The pilot's path:
//   base     Mode 2 (the default) with a setup the wizard made in Mode 2: the left stick up is the throttle (as before)
//   set3     Settings (pause menu, by mouse) -> Controls -> Stick mode -> Mode 3, by mouse
//   left3    the left stick up: the pitch goes to +1 (forward), the throttle does not move, the HUD's left stick shows it
//   right3   the right stick up: the throttle rises
//   fly3     armed, the right stick lifts off, the left stick up tilts the craft forward (it rotates, it moves)
//   reload3  after a reload the mode is still 3 and the left stick up is still the pitch
//   back2    Mode 2 again by mouse: the left stick up is the throttle again, as in `base`
// Prints one JSON verdict; exit 1 on a failure. Usage: node w6-mode3-probe.mjs <base with the locale> <out.json>
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { pickBrowser, describeBrowser } from '../src/chrome.mjs';
const ROOT = fileURLToPath(new URL('../../../', import.meta.url)).replace(/\\/g, '/').replace(/\/$/, '');
const require = createRequire(ROOT + '/tools/bench/package.json');
const { chromium } = require('playwright');
const base = process.argv[2] ?? 'http://localhost:7560/en';
const outFile = process.argv[3] ?? 'U:/Temp/gsfpv-train4/w6-mode3/probe.json';
mkdirSync(dirname(outFile), { recursive: true });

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
    // a pad's stick up reads -1 on its y axis (the standard mapping)
    const s = { axes: [0, 0, 0, 0], buttons: 0, ts: performance.now() };
    window.__pad = { set(axes, buttons) { if (axes) s.axes = axes.slice(); if (buttons !== undefined) s.buttons = buttons; s.ts = performance.now(); } };
    const buttons = Array.from({ length: 17 }, (_, i) => ({ get pressed() { return ((s.buttons >> i) & 1) === 1; }, get value() { return (s.buttons >> i) & 1; }, touched: false }));
    const pad = { id, index: 0, connected: true, mapping: 'standard', vibrationActuator: null, get axes() { return s.axes; }, buttons, get timestamp() { return s.ts; } };
    Object.defineProperty(Navigator.prototype, 'getGamepads', { value: () => [pad, null, null, null], configurable: true });
}

const out = { what: 'stick modes with a simulated standard gamepad (w6-mode3-probe.mjs; no real controller)', base, viewport: '1536x730@1.25', steps: {} };
let failed = 0;
const ok = (name, pass, detail) => { if (!pass) failed++; out.steps[name] = { pass, ...detail }; console.log(name, pass ? 'PASS' : 'FAIL', JSON.stringify(detail)); };

const pick = pickBrowser({ expected: chromium.executablePath() });
const browser = await chromium.launch({ ...pick.launch, headless: true });
out.browser = describeBrowser(pick, browser.version());
const ctx = await browser.newContext({ viewport: { width: 1536, height: 730 }, deviceScaleFactor: 1.25 });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e.message).slice(0, 160)));
await page.addInitScript(installPad, PAD_ID);
const url = `${base}/fly/?scene=39e63ce9&nowarn=1&render=off`;
const wait = (ms) => page.waitForTimeout(ms);
const ready = async () => {
    await page.waitForFunction(() => window.__gsfpv?.status === 'ready', null, { timeout: 120000 });
    await page.waitForFunction(() => window.__gsfpv?.controls?.source === 'gamepad', null, { timeout: 15000 }).catch(() => undefined);
    await wait(800);
};
/** The pad's sticks [lx, ly, rx, ry] as the pilot holds them (up +1), then what flies and what the HUD draws. */
const hold = async (l, r, ms = 400, buttons) => {
    await page.evaluate(([a, b]) => window.__pad.set(a, b), [[l[0], -l[1], r[0], -r[1]], buttons]);
    await wait(ms);
    return page.evaluate(() => {
        const h = window.__gsfpv, c = h.controls;
        const ch = Array.from((c.ch ?? c.view?.().ch ?? []).slice(0, 4)).map((v) => Math.round(v * 100) / 100);
        const kn = [...document.querySelectorAll('.rb-mini .rb-kg')].map((k) => { const m = /translate\(([-\d.]+) ([-\d.]+)\)/.exec(k.getAttribute('transform') ?? ''); return m ? [Number(m[1]), Number(m[2])] : null; });
        return { ch: { roll: ch[0], pitch: ch[1], throttle: ch[2], yaw: ch[3] }, knobs: kn, mode: h.prefs?.get?.('input.stickMode') ?? null, source: c.source };
    });
};
const simState = () => page.evaluate(() => { const s = window.__gsfpv?.session?.runner?.sim?.s; return s ? { p: [s[0], s[1], s[2]], q: [s[6], s[7], s[8], s[9]] } : null; });
/** Settings by mouse: Esc opens the pause menu, then clicks: Settings, the Controls group, the mode. */
const pickMode = async (m) => {
    await page.keyboard.press('Escape');
    await page.locator('[data-action="pause.settings"]').click({ timeout: 5000 });
    await page.locator('.set-rail-btn[data-group="input"]').click({ timeout: 5000 }).catch(() => undefined);
    const row = page.locator('[data-testid="setting-input.stickMode"]');
    await row.scrollIntoViewIfNeeded({ timeout: 5000 });
    await row.locator('label', { hasText: `Mode ${m}` }).click({ timeout: 5000 });
    const shown = await row.isVisible();
    await page.keyboard.press('Escape');
    await wait(300);
    if (await page.locator('[data-action="pause.settings"]').isVisible().catch(() => false)) await page.keyboard.press('Escape');
    await wait(500);
    return shown;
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
    await page.mouse.click(768, 365); // into the scene first (the pointer lock of a mouse pilot)
    await wait(300);

    const b0 = await hold([0, -1], [0, 0]);
    const b = await hold([0, 1], [0, 0]);
    ok('base', b.source === 'gamepad' && b.mode === '2' && b.ch.throttle > 0.9 && Math.abs(b.ch.pitch) < 0.05, { down: b0, up: b });

    let shown = false, err = null;
    try { shown = await pickMode(3); } catch (e) { err = String(e.message).slice(0, 200); }
    const m3 = await page.evaluate(() => window.__gsfpv.prefs.get('input.stickMode'));
    ok('set3', m3 === '3', { stored: m3, rowShown: shown, err });

    const l0 = await hold([0, 0], [0, -1]);
    const l1 = await hold([0, 1], [0, -1]);
    const knobUp = !!(l0.knobs[0] && l1.knobs[0] && l1.knobs[0][1] < l0.knobs[0][1] - 5);
    ok('left3', l1.ch.pitch > 0.9 && l1.ch.throttle < -0.9 && knobUp, { centre: l0, up: l1, hudLeftKnobUp: knobUp });

    const r1 = await hold([0, 0], [0, 1]);
    ok('right3', r1.ch.throttle > 0.9 && Math.abs(r1.ch.pitch) < 0.05, { up: r1 });

    // fly: throttle down, arm (button 0), lift off on the right stick, then the left stick up
    await hold([0, 0], [0, -1], 300, 0);
    await hold([0, 0], [0, -1], 300, 1);
    await hold([0, 0], [0, -1], 300, 0);
    await hold([0, 0], [0, 0.4], 1500);
    const s0 = await simState();
    const fl = await hold([0, 1], [0, 0.4], 700);
    const s1 = await simState();
    let turned = null, moved = null;
    if (s0 && s1) {
        const d = Math.abs(s0.q.reduce((n, v, i) => n + v * s1.q[i], 0));
        turned = Math.round((2 * Math.acos(Math.min(1, d)) * 180) / Math.PI);
        moved = Math.round(Math.hypot(s1.p[0] - s0.p[0], s1.p[2] - s0.p[2]) * 100) / 100;
    }
    ok('fly3', fl.ch.pitch > 0.9 && turned !== null && turned >= 10, { ch: fl.ch, attitudeChangeDeg: turned, horizontalMoveM: moved, s0, s1 });
    await hold([0, 0], [0, -1], 300, 1);
    await hold([0, 0], [0, -1], 300, 0);

    await page.reload({ waitUntil: 'load' });
    await ready();
    await hold([0, 0], [0, -1]);
    const rl = await hold([0, 1], [0, -1]);
    ok('reload3', rl.mode === '3' && rl.ch.pitch > 0.9 && rl.ch.throttle < -0.9, { up: rl });

    let err2 = null;
    try { await pickMode(2); } catch (e) { err2 = String(e.message).slice(0, 200); }
    await hold([0, -1], [0, 0]);
    const a = await hold([0, 1], [0, 0]);
    ok('back2', a.mode === '2' && a.ch.throttle > 0.9 && Math.abs(a.ch.pitch) < 0.05 && JSON.stringify(a.ch) === JSON.stringify(b.ch), { up: a, base: b.ch, err: err2 });
} catch (e) {
    ok('run', false, { error: String(e.message).slice(0, 300) });
}
out.pageErrors = errors;
out.pass = failed === 0;
writeFileSync(outFile, JSON.stringify(out, null, 2));
console.log(JSON.stringify({ pass: out.pass, failed, steps: Object.fromEntries(Object.entries(out.steps).map(([k, v]) => [k, v.pass])) }));
await browser.close();
process.exit(failed ? 1 : 0);
