// Independent check of c24-load, drawn without a graphics card: the first visit with 'Fly now' pressed the moment it is offered, then
// a second visit in the same browser; the card's own numbers are kept by the page at each change.
//   node zz-r-drawn.mjs <site> <out.json>
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { pickBrowser } from '../src/chrome.mjs';

const { chromium } = createRequire(fileURLToPath(new URL('../package.json', import.meta.url)))('playwright');
const [site, out] = process.argv.slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ ...pickBrowser({ expected: chromium.executablePath() }).launch, headless: true });
const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
const errors = [];
await ctx.addInitScript(() => {
    const m = window.__d = { walls: null, course: null, ready: null, flyNow: null, reveal: null, card: [] };
    const s = () => Math.round(performance.now() / 100) / 10;
    setInterval(() => {
        const h = window.__gsfpv, q = (x) => document.querySelector(x)?.textContent ?? '';
        const l = h?.loading, row = [q('.load-stage'), q('.load-nums'), q('.load-parts'), q('.load-hint'), l ? `${l.stage} ${Math.round(l.loaded / 1e5) / 10}/${Math.round(l.total / 1e5) / 10} ${Math.round(l.fraction * 100)}%` : ''];
        if (JSON.stringify(m.card.at(-1)?.slice(1)) !== JSON.stringify(row) && m.card.length < 400) m.card.push([s(), ...row]);
        const b = document.querySelector('[data-action=load-fly-now]');
        if (b && !b.hidden && m.flyNow === null && !location.search.includes('second')) { m.flyNow = s(); b.click(); }
        if (l?.reveal && !m.reveal) m.reveal = l.reveal;
        if (m.walls === null && h?.session?.collision) m.walls = s();
        if (m.ready === null && h?.status === 'ready') m.ready = s();
        if (m.course === null && h?.course?.on && h.course.gates > 0) m.course = s();
    }, 100);
});
const visits = [];
for (const more of ['', '&second=1']) {
    const page = await ctx.newPage(), t0 = Date.now();
    page.on('pageerror', (e) => errors.push(String(e.message).slice(0, 160)));
    await page.goto(`${site.replace(/\/$/, '')}/en/fly/?scene=d752c7bd&nowarn=1&set.input.howToFly=false&course=g4.a4dlrk.bc.5.6.4.m2${more}`, { waitUntil: 'commit' });
    for (const [sel, ms] of [['button.level-answer', 30000], ['[data-action="consent-decline"]', 4000], ['.screen.radio [data-action="radio-keyboard"]', 15000]]) {
        if (await page.waitForSelector(sel, { timeout: ms }).then(() => true, () => false)) await page.click(sel, { timeout: 20000 }).catch(() => 0);
    }
    let d = null;
    while (Date.now() - t0 < 150000) {
        d = await page.evaluate(() => window.__d).catch(() => d);
        if (d?.course) break;
        await sleep(3000);
    }
    // the numbers the card showed last while the scan or the view was still on its way, and every tenth change
    if (d) d.card = d.card.filter((_, i, a) => i < 6 || i % Math.ceil(a.length / 14) === 0 || i > a.length - 6);
    visits.push(d);
    console.log(JSON.stringify(d));
    await Promise.race([page.close(), sleep(10000)]);
}
await Promise.race([browser.close().catch(() => 0), sleep(8000)]);
const pass = visits.length === 2 && visits.every((v) => v && v.walls && v.walls < 90 && v.course && v.course < 180) && errors.length === 0;
writeFileSync(out, JSON.stringify({ check: 'zz-r-drawn', pass, visits, errors }, null, 1));
process.exit(pass ? 0 : 1);
