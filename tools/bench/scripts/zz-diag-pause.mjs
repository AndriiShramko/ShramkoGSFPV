// throwaway diagnostic (never merged): what keeps the pause menu from opening after key Escape
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { pickBrowser } from '../src/chrome.mjs';
const ROOT = fileURLToPath(new URL('../../../', import.meta.url)).replace(/\\/g, '/').replace(/\/$/, '');
const { chromium } = createRequire(ROOT + '/tools/bench/package.json')('playwright');
const base = process.argv[2];
const pick = pickBrowser({ expected: chromium.executablePath() });
const browser = await chromium.launch({ ...pick.launch, headless: true });
const ctx = await browser.newContext({ viewport: { width: 1536, height: 730 }, deviceScaleFactor: 1.25 });
const page = await ctx.newPage();
const t0 = Date.now(), at = () => ((Date.now() - t0) / 1000).toFixed(1);
page.on('pageerror', (e) => console.log(at(), 'pageerror', String(e.stack || e.message).slice(0, 400)));
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log(at(), 'console', m.text().slice(0, 200)); });
page.on('framenavigated', (f) => { if (f === page.mainFrame()) console.log(at(), 'navigated', f.url()); });
const open = new Map();
page.on('request', (r) => open.set(r, at()));
for (const e of ['requestfinished', 'requestfailed']) page.on(e, (r) => open.delete(r));
await page.addInitScript(() => {
    window.__long = [];
    new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__long.push([Math.round(e.startTime), Math.round(e.duration)]); }).observe({ entryTypes: ['longtask'] });
});
for (const [scene, key] of [['39e63ce9', 'Escape'], ['d752c7bd', 'KeyP'], ['39e63ce9', 'KeyP']]) {
    await page.goto(`${base}/fly/?scene=${scene}&nowarn=1&render=off`);
    await page.waitForFunction(() => window.__gsfpv?.status === 'ready', null, { timeout: 120000 });
    await page.waitForTimeout(3000);
    console.log(at(), scene, 'ready; requests open:', [...open].map(([r, t]) => t + ' ' + r.url().slice(-70)).join(' | '));
    const before = await page.evaluate(() => { window.__long.length = 0; window.__t = performance.now(); const a = document.activeElement; return { active: a && a.tagName + '.' + a.className, panels: Array.from(document.querySelectorAll('.panel, dialog, [role=dialog]')).map((x) => x.className + '#' + (x.dataset.testid || '')) }; });
    console.log(at(), 'before', JSON.stringify(before));
    const k0 = Date.now();
    await page.keyboard.press(key);
    let last = '';
    while (Date.now() - k0 < 15000) {
        const s = await page.evaluate(() => ({ menu: !!document.querySelector('.pause-menu'), settings: !!document.querySelector('[data-action="pause.settings"]'), feedback: !!document.querySelector('[data-action="pause.feedback"]'), panels: Array.from(document.querySelectorAll('.panel, dialog, [role=dialog]')).map((x) => x.className).join(' ; '), status: window.__gsfpv?.status, long: window.__long.splice(0).filter((x) => x[1] > 200) })).catch((e) => ({ err: String(e).slice(0, 120) }));
        const j = JSON.stringify(s);
        if (j !== last) { console.log(at(), `+${Date.now() - k0} ms`, key, j.slice(0, 500), 'open:', [...open].map(([r]) => r.url().slice(-60)).join(' | ').slice(0, 400)); last = j; }
        await page.waitForTimeout(100);
    }
}
await browser.close();
