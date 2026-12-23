// throwaway diagnostic (never merged): what a drawn shared link waits for on a machine without a graphics card
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';
import { cpus } from 'node:os';
import { pickBrowser } from '../src/chrome.mjs';
const ROOT = fileURLToPath(new URL('../../../', import.meta.url)).replace(/\\/g, '/').replace(/\/$/, '');
const { chromium } = createRequire(ROOT + '/tools/bench/package.json')('playwright');
const [url, out] = process.argv.slice(2);
const pick = pickBrowser({ expected: chromium.executablePath() });
console.log('cpu', cpus()[0].model, cpus().length);
const browser = await chromium.launch({ ...pick.launch, headless: true });
const ctx = await browser.newContext({ viewport: { width: 1536, height: 730 }, deviceScaleFactor: 1.25 });
const page = await ctx.newPage();
const t0 = Date.now(), at = () => ((Date.now() - t0) / 1000).toFixed(0).padStart(4);
page.on('pageerror', (e) => console.log(at(), 'pageerror', String(e.message).slice(0, 200)));
page.on('console', (m) => { if (!/ReadPixels|status of 403|bluetooth/.test(m.text())) console.log(at(), 'console', m.type(), m.text().slice(0, 200)); });
const open = new Map();
page.on('request', (r) => open.set(r, at()));
for (const e of ['requestfinished', 'requestfailed']) page.on(e, (r) => open.delete(r));
await page.addInitScript(() => {
    window.__long = []; window.__raf = 0;
    const tick = () => { window.__raf++; requestAnimationFrame(tick); }; requestAnimationFrame(tick);
    new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__long.push([Math.round(e.startTime / 1000), Math.round(e.duration)]); }).observe({ entryTypes: ['longtask'] });
});
await page.goto(url, { waitUntil: 'commit' });
const press = async (sel, wait) => { const ok = await page.waitForSelector(sel, { timeout: wait }).then(() => true, () => false); if (ok) await page.click(sel, { timeout: 20000 }).catch((e) => console.log(at(), 'click', sel, String(e.message).slice(0, 100))); console.log(at(), 'press', sel, ok); };
await press('button.level-answer', 60000);
await press('[data-action="consent-decline"]', 5000);
await press('.screen.radio [data-action="radio-keyboard"]', 15000);
for (let i = 0; i < 130; i++) {
    const s = await Promise.race([
        page.evaluate(() => { const h = window.__gsfpv, c = h?.course; let load = null; try { load = JSON.stringify(h?.loading?.() ?? h?.loading ?? null)?.slice(0, 160); } catch { load = 'err'; }
            return { status: h?.status, session: !!h?.session, load, gates: c?.gates ?? null, raf: window.__raf, long: window.__long.splice(0).filter((x) => x[1] > 500).slice(-5), text: Array.from(document.querySelectorAll('.loading, .msg, .ld, [class*=load]')).filter((x) => x.offsetParent).map((x) => x.textContent.trim().replace(/\s+/g, ' ')).join(' | ').slice(0, 220) }; }),
        new Promise((r) => setTimeout(() => r('no answer in 8 s'), 8000))
    ]).catch((e) => String(e).slice(0, 120));
    const top = execSync("ps -eo pcpu,etimes,args --sort=-pcpu | grep -v 'ps -eo' | sed -n 2,4p | sed -E 's/ --(type=[a-z-]+).*/ \\1/; s/[^ ]*chrom[^ ]*/chrome/' | cut -c1-60 | tr '\\n' ';'").toString();
    console.log(at(), typeof s === 'string' ? s : JSON.stringify(s), 'open', open.size, [...open.keys()].map((r) => r.url().slice(-40)).slice(0, 3).join(' '), '|', top);
    if (s.gates) break;
    if (i === 12) await Promise.race([page.screenshot({ path: out + '.png' }).catch(() => 0), new Promise((r) => setTimeout(r, 20000))]);
    await new Promise((r) => setTimeout(r, 5000));
}
await Promise.race([page.screenshot({ path: out + '.end.png' }).catch(() => 0), new Promise((r) => setTimeout(r, 20000))]);
await Promise.race([browser.close(), new Promise((r) => setTimeout(r, 10000))]);
process.exit(0);
