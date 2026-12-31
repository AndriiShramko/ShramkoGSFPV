// A drone's own page picture and first climb, for a drone that is new in the picker (docs/wip/c31-people.md).
//   node scripts/drone-picture.mjs <site/en> <out folder> <drone id>[,<drone id>...]
// For each drone: `view-<id>` the picker's "View in 3D" of its card draws that drone, every part of its legend is named, and the
// stage is saved as <id>.png for somebody to look at (a picture is judged by eye, not here). `fly-<id>`: "Fly" on its card makes
// it the flown drone, Space held for a second climbs, and the pack's voltage on the screen sags without a jump. Name a drone that
// is live already beside the new one: what both do is the place's doing, not the new drone's. The scan is an open one (the square
// before Wroclaw's cathedral): the default scan has a ceiling 0.3 m over its start.
// Read-only on any site: every request but GET, HEAD and OPTIONS is aborted. A new throwaway browser context, render off.
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pickBrowser, describeBrowser } from '../src/chrome.mjs';
const require = createRequire(fileURLToPath(new URL('../package.json', import.meta.url)));
const { chromium } = require('playwright');

const [base = 'http://localhost:7560/en', outDir = 'drone-picture', list = 'chimera7prov2-6s'] = process.argv.slice(2);
const ids = list.split(',').filter(Boolean);
const JUMP_V = 2; // volts between two looks 50 ms apart; the preset's first numbers swung by more than 40 V
mkdirSync(outDir, { recursive: true });
const pick = pickBrowser({ expected: chromium.executablePath() });
const browser = await chromium.launch({ ...pick.launch, headless: true });
const out = { what: 'drone-picture', base, ids, browser: describeBrowser(pick), steps: {}, pageErrors: [], blocked: [] };
let failed = 0;
const ok = (name, pass, data) => { out.steps[name] = { pass: !!pass, ...data }; if (!pass) failed++; console.log(name, pass ? 'PASS' : 'FAIL', JSON.stringify(data).slice(0, 900)); };

try {
    const page = await (await browser.newContext({ viewport: { width: 1536, height: 900 }, deviceScaleFactor: 1.25 })).newPage();
    page.on('pageerror', (e) => out.pageErrors.push(String(e.message).slice(0, 160)));
    await page.route('**/*', (r) => {
        if (['GET', 'HEAD', 'OPTIONS'].includes(r.request().method())) return r.continue();
        out.blocked.push(`${r.request().method()} ${r.request().url().slice(0, 120)}`);
        return r.abort();
    });
    await page.goto(`${base}/fly/?scene=70b50d42&nowarn=1&render=off`, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__gsfpv?.status === 'ready', null, { timeout: 120000 });
    if (await page.waitForSelector('[data-action=consent-decline]', { timeout: 4000 }).then(() => true, () => false)) await page.locator('[data-action=consent-decline]').click();
    if (await page.waitForSelector('.screen.radio [data-action=radio-keyboard]', { timeout: 3000 }).then(() => true, () => false)) await page.locator('[data-action=radio-keyboard]').click();
    await page.waitForTimeout(3000);
    const slot = page.locator('[data-testid="drone-stage-slot"]');
    const look = () => page.evaluate(() => { const h = window.__gsfpv.session.hud(); return { t: Math.round(performance.now()), v: +h.volts.toFixed(2), alt: +h.altitude.toFixed(2), thr: h.throttlePct, armed: h.armed, crashed: h.crashed, crashes: h.crashes }; });

    for (const id of ids) {
        await page.keyboard.press('Escape');
        await page.locator('[data-action="pause.drone"]').click({ timeout: 45000 });
        await slot.locator('.d3-view').waitFor({ timeout: 30000 });
        const card = page.locator(`.drone-card[data-preset="${id}"]`);
        const words = (await card.innerText({ timeout: 10000 })).replace(/\s+/g, ' ').slice(0, 400);
        await card.locator('[data-action="drone-view3d"]').click({ timeout: 15000 });
        const drawn = await page.waitForFunction((d) => window.__gsfpvDrones3d?.infos().some((i) => i.drone === d && i.ready && !i.unavailable), id, { timeout: 90000 }).then(() => true, () => false);
        await page.waitForTimeout(4000);
        const info = await page.evaluate((d) => { const i = window.__gsfpvDrones3d?.infos().find((x) => x.drone === d); return i ? { rows: i.rows.length, none: i.rows.filter((r) => r.none).map((r) => r.id), tally: i.tally } : null; }, id);
        const legend = await slot.locator('.d3-row').allInnerTexts();
        await slot.scrollIntoViewIfNeeded();
        await slot.screenshot({ path: join(outDir, `${id}.png`), timeout: 60000 });
        ok(`view-${id}`, drawn && !!info && info.rows > 3 && legend.length > 3 && legend.every((x) => x.trim().length > 2), { drawn, words, info, legend: legend.map((x) => x.replace(/\s+/g, ' ').slice(0, 160)) });

        // the drone in use has "Keep" in place of "Fly"
        await card.locator('[data-action="drone-pick"], [data-action="drone-keep"]').first().click({ timeout: 15000 });
        const flown = await page.waitForFunction((d) => window.__gsfpv?.session?.presetId === d && !document.querySelector('.screen.drones'), id, { timeout: 60000 }).then(() => true, () => false);
        await page.waitForTimeout(1500);
        if (await page.locator('[data-action="pause.continue"]').isVisible().catch(() => false)) await page.locator('[data-action="pause.continue"]').click();
        await page.waitForTimeout(500);
        const start = await look();
        await page.keyboard.down('Space');
        const seen = [];
        for (const t0 = Date.now(); Date.now() - t0 < 1000;) { seen.push(await look()); await page.waitForTimeout(40); }
        await page.keyboard.up('Space');
        for (let i = 0; i < 10; i++) { await page.waitForTimeout(200); seen.push({ ...(await look()), up: true }); }
        const held = seen.filter((x) => !x.up && x.armed);
        // the first look with the motors on is still the resting pack; from the second on the sag only grows slowly
        const jump = held.slice(2).reduce((m, x, i) => Math.max(m, Math.abs(x.v - held[i + 1].v)), 0);
        const low = Math.min(...seen.map((x) => x.v));
        const climb = Math.max(...seen.map((x) => x.alt)) - start.alt;
        ok(`fly-${id}`, flown && held.length > 3 && climb > 2 && !seen.some((x) => x.crashed) && low > 0 && jump < JUMP_V, { flown, start, climb: +climb.toFixed(1), low, jump: +jump.toFixed(2), seen: seen.map((x) => [x.t - seen[0].t, x.v, x.alt, x.thr, x.armed ? 1 : 0, x.crashed ? 1 : 0]) });
        await page.keyboard.press('KeyR');
        await page.waitForTimeout(1500);
    }
} catch (e) {
    ok('run', false, { error: String(e.message).slice(0, 500) });
}
if (out.pageErrors.length) ok('pageErrors', false, { errors: out.pageErrors.slice(0, 5) });
out.pass = failed === 0;
writeFileSync(join(outDir, 'drone-picture.json'), JSON.stringify(out, null, 2));
console.log(JSON.stringify({ pass: out.pass, failed }));
await browser.close();
process.exit(failed ? 1 : 0);
