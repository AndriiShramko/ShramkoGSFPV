// Reviewer's own probe (r-w6-mode3): Modes 1 and 4 by mouse, all four stick axes each, reload, and the setup
// wizard's header mode button on the check screen of a saved gamepad. Simulated standard pad, 1536x730 at 1.25.
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { pickBrowser, describeBrowser } from '../src/chrome.mjs';
const require = createRequire(new URL('../package.json', import.meta.url));
const { chromium } = require('playwright');
const base = process.argv[2] ?? 'http://localhost:7580/en';
const outFile = process.argv[3] ?? 'U:/Temp/gsfpv-train4/r-w6-mode3/probe.json';
const SHOTS = 'U:/Temp/gsfpv-train4/shots/r-w6-mode3-';
const PAD_ID = 'Xbox 360 Controller (XInput STANDARD GAMEPAD)';
const KEY = `gp:${PAD_ID}:4:17:standard`;
const PROFILE = {
    version: 1, deviceKey: KEY, deviceName: PAD_ID, created: '2026-11-28T10:00:00.000Z', wizard: 2, deadband: 0.02, angleMode: null, mode: 2,
    axes: {
        roll: { index: 2, invert: false, center: 0, min: -1, max: 1 }, pitch: { index: 3, invert: true, center: 0, min: -1, max: 1 },
        throttle: { index: 1, invert: true, center: 0, min: -1, max: 1 }, yaw: { index: 0, invert: false, center: 0, min: -1, max: 1 }
    },
    arm: { kind: 'button', bit: 0, toggle: true }
};
const LAYOUT = { 1: { L: ['yaw', 'pitch'], R: ['roll', 'throttle'] }, 2: { L: ['yaw', 'throttle'], R: ['roll', 'pitch'] },
    3: { L: ['roll', 'pitch'], R: ['yaw', 'throttle'] }, 4: { L: ['roll', 'throttle'], R: ['yaw', 'pitch'] } };
function installPad(id) {
    const s = { axes: [0, 0, 0, 0], buttons: 0, ts: performance.now() };
    window.__pad = { set(axes) { s.axes = axes.slice(); s.ts = performance.now(); } };
    const buttons = Array.from({ length: 17 }, () => ({ pressed: false, value: 0, touched: false }));
    const pad = { id, index: 0, connected: true, mapping: 'standard', vibrationActuator: null, get axes() { return s.axes; }, buttons, get timestamp() { return s.ts; } };
    Object.defineProperty(Navigator.prototype, 'getGamepads', { value: () => [pad, null, null, null], configurable: true });
}
const out = { what: 'reviewer probe, simulated standard gamepad, no real controller', base, viewport: '1536x730@1.25', steps: {} };
let failed = 0;
const ok = (name, pass, detail) => { if (!pass) failed++; out.steps[name] = { pass, ...detail }; console.log(name, pass ? 'PASS' : 'FAIL', JSON.stringify(detail).slice(0, 400)); };
const pick = pickBrowser({ expected: chromium.executablePath() });
const browser = await chromium.launch({ ...pick.launch, headless: true });
out.browser = describeBrowser(pick, browser.version());
const ctx = await browser.newContext({ viewport: { width: 1536, height: 730 }, deviceScaleFactor: 1.25 });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e.message).slice(0, 160)));
await page.addInitScript(installPad, PAD_ID);
const wait = (ms) => page.waitForTimeout(ms);
const ready = async () => {
    await page.waitForFunction(() => window.__gsfpv?.status === 'ready', null, { timeout: 120000 });
    await page.waitForFunction(() => window.__gsfpv?.controls?.source === 'gamepad', null, { timeout: 15000 }).catch(() => undefined);
    await wait(800);
};
/** sticks [lx, ly] [rx, ry], up and right +1 */
const hold = async (l, r) => {
    await page.evaluate((a) => window.__pad.set(a), [l[0], -l[1], r[0], -r[1]]);
    await wait(300);
    return page.evaluate(() => {
        const h = window.__gsfpv, c = h.controls, ch = Array.from(c.ch.slice(0, 4)).map((v) => Math.round(v * 100) / 100);
        return { roll: ch[0], pitch: ch[1], throttle: ch[2], yaw: ch[3], mode: h.prefs.get('input.stickMode') };
    });
};
/** each stick up and right, the other stick's up/down at -1 when it is the throttle: the one function moved with + sign */
const axesOf = async (m) => {
    const L = LAYOUT[m], res = {};
    let good = true;
    for (const [side, ax] of [['L', 0], ['L', 1], ['R', 0], ['R', 1]]) {
        const l = [0, L.L[1] === 'throttle' ? -1 : 0], r = [0, L.R[1] === 'throttle' ? -1 : 0];
        (side === 'L' ? l : r)[ax] = 1;
        const got = await hold(l, r);
        const fn = L[side][ax];
        const rest = ['roll', 'pitch', 'yaw'].filter((f) => f !== fn).every((f) => Math.abs(got[f]) < 0.05) && (fn === 'throttle' || got.throttle < -0.9);
        const pass = got[fn] > 0.9 && rest && got.mode === String(m);
        if (!pass) good = false;
        res[`${side}${ax ? 'up' : 'right'}`] = { want: fn, got };
    }
    return { good, res };
};
const pickMode = async (m) => {
    await page.keyboard.press('Escape');
    await page.locator('[data-action="pause.settings"]').click({ timeout: 5000 });
    await page.locator('.set-rail-btn[data-group="input"]').click({ timeout: 5000 }).catch(() => undefined);
    const row = page.locator('[data-testid="setting-input.stickMode"]');
    await row.scrollIntoViewIfNeeded({ timeout: 5000 });
    await row.locator('label', { hasText: `Mode ${m}` }).click({ timeout: 5000 });
    await page.locator('[data-action="settings-close"]').click({ timeout: 5000 });
    await wait(300);
    const cont = page.locator('[data-action="pause.continue"]');
    if (await cont.isVisible().catch(() => false)) await cont.click();
    await wait(500);
};
try {
    await page.goto(`${base}/fly/?scene=39e63ce9&nowarn=1&render=off`, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__gsfpv?.status === 'ready', null, { timeout: 120000 });
    await page.evaluate(([p, key]) => {
        const s = window.__gsfpv.prefs; const f = s.export();
        f.collections.radioProfiles = { v: 1, items: { [key]: p }, last: { kind: 'gamepad', key } };
        s.importFile(f, 'replace'); s.flush();
    }, [PROFILE, KEY]);
    await page.reload({ waitUntil: 'load' });
    await ready();
    await page.mouse.click(768, 365);
    await wait(300);
    const a2 = await axesOf(2); ok('mode2', a2.good, a2.res);
    await pickMode(1); const a1 = await axesOf(1); ok('mode1', a1.good, a1.res);
    await pickMode(4); const a4 = await axesOf(4); ok('mode4', a4.good, a4.res);
    await page.reload({ waitUntil: 'load' }); await ready();
    const r4 = await axesOf(4); ok('reload4', r4.good, r4.res);
    await pickMode(2); const b2 = await axesOf(2); ok('back2', b2.good, b2.res);
    // the setup wizard: Esc, Controls (pause.radio), Reverse channels (the check screen of the saved pad), the header's mode button once
    await page.keyboard.press('Escape');
    await page.locator('[data-action="pause.radio"]').click({ timeout: 5000 });
    await page.locator('[data-action="radio-reverse"]').click({ timeout: 5000 });
    await wait(600);
    const mb = page.locator('[data-action="wizard-mode"]');
    await mb.click({ timeout: 5000 });
    await wait(300);
    const label = await mb.textContent();
    await page.screenshot({ path: `${SHOTS}check-mode3.png` });
    await page.locator('[data-action="wizard-done"]').click({ timeout: 5000 });
    await wait(800);
    const cont = page.locator('[data-action="pause.continue"]');
    if (await cont.isVisible().catch(() => false)) await cont.click();
    await wait(500);
    const w3 = await axesOf(3);
    const saved = await page.evaluate((k) => window.__gsfpv.prefs.export().collections.radioProfiles.items[k], KEY);
    ok('wizardHeader3', w3.good, { headerLabel: label, ...w3.res, savedMode: saved?.mode, savedThrottleAxis: saved?.axes?.throttle?.index });
} catch (e) {
    ok('run', false, { error: String(e.message).slice(0, 300) });
}
out.pageErrors = errors;
out.pass = failed === 0;
writeFileSync(outFile, JSON.stringify(out, null, 2));
console.log(JSON.stringify({ pass: out.pass, failed, steps: Object.fromEntries(Object.entries(out.steps).map(([k, v]) => [k, v.pass])) }));
await browser.close();
process.exit(failed ? 1 : 0);
