// Independent check of c24-load: 'Fly now' pressed early, drawn. One part of the scan (HOLD: the n-th folder of the scan the page asks
// for, from 0) is held, so the view stays incomplete and the button is offered; a real click; the held part is let go after it.
//   HOLD=1 SCENE=d752c7bd node zz-r-flynow.mjs <site> <out.json>
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { pickBrowser } from '../src/chrome.mjs';

const { chromium } = createRequire(fileURLToPath(new URL('../package.json', import.meta.url)))('playwright');
const [site, out] = process.argv.slice(2);
const HOLD = Number(process.env.HOLD ?? 1), SCENE = process.env.SCENE ?? 'd752c7bd';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ ...pickBrowser({ expected: chromium.executablePath() }).launch, headless: true });
const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
const errors = [], dirs = [], held = [], bins = [];
let free = false;
await ctx.route(/cloudfront\.net/, async (route) => {
    const m = new URL(route.request().url()).pathname.match(new RegExp(`/${SCENE}/v\\d+/([^/]+)/`));
    if (m && !dirs.includes(m[1])) dirs.push(m[1]);
    if (m && !free && dirs.indexOf(m[1]) === HOLD) return void held.push(route);
    return route.continue().catch(() => undefined);
});
ctx.on('request', (r) => { if (r.url().endsWith('.voxel.bin')) bins.push(new URL(r.url()).pathname.slice(-28)); });
const page = await ctx.newPage(), t0 = Date.now(), s = () => Math.round((Date.now() - t0) / 100) / 10;
page.on('pageerror', (e) => errors.push(String(e.message).slice(0, 160)));
const see = () => page.evaluate(() => {
    const h = window.__gsfpv, l = h?.loading, b = document.querySelector('[data-action=load-fly-now]');
    return {
        status: h?.status ?? null, walls: !!h?.session?.collision, stage: l?.stage ?? null, reveal: l?.reveal ?? null, view: l?.view ?? null, can: l?.canFlyNow ?? null,
        offered: !!b && !b.hidden && b.checkVisibility(), gates: h?.course?.gates ?? 0, card: document.querySelector('.load-stage')?.textContent ?? '', hint: document.querySelector('.load-hint')?.textContent ?? ''
    };
}).catch(() => null);
await page.goto(`${site.replace(/\/$/, '')}/en/fly/?scene=${SCENE}&nowarn=1&set.input.howToFly=false${SCENE === 'd752c7bd' ? '&course=g4.a4dlrk.bc.5.6.4.m2' : ''}`, { waitUntil: 'commit' });
let offered = null, before = null, ready = null, last = null;
while (s() < 50 && offered === null) {
    last = await see();
    if (last?.offered) { offered = s(); before = last; break; }
    if (last?.reveal) break;
    await sleep(200);
}
if (offered !== null) await page.locator('[data-action=load-fly-now]').click({ timeout: 15000 }).catch((e) => errors.push(`click: ${String(e.message).slice(0, 120)}`));
const pressed = s();
while (s() < pressed + 30 && ready === null) {
    last = await see();
    if (last?.status === 'ready') { ready = s(); break; }
    await sleep(200);
}
const atReady = last;
free = true;
for (const r of held.splice(0)) r.continue().catch(() => undefined);
const k = page.locator('.screen.radio [data-action="radio-keyboard"]');
if (await k.waitFor({ state: 'visible', timeout: 8000 }).then(() => true, () => false)) await k.click().catch(() => 0);
const until = s() + 40;
while (SCENE === 'd752c7bd' && s() < until) {
    last = await see();
    if (last?.gates > 0) break;
    await sleep(500);
}
const course = last?.gates > 0 ? s() : null;
const pass = offered !== null && before.walls && atReady?.reveal === 'pilot' && ready !== null && bins.length <= 1 && (SCENE !== 'd752c7bd' || course !== null) && errors.length === 0;
const seen = { check: 'zz-r-flynow', scene: SCENE, hold: HOLD, pass, offered, before, pressed, ready, atReady, course, end: last, dirs: dirs.slice(0, 8), bins, errors };
writeFileSync(out, JSON.stringify(seen, null, 1));
console.log(JSON.stringify(seen));
await Promise.race([browser.close().catch(() => 0), sleep(8000)]);
process.exit(pass ? 0 : 1);
