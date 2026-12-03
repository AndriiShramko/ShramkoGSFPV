// Lane n-level2 S3 (car 9's integration: at the large-text size, 768x365 at device scale 2, the progress card 'Building the
// course' lay about 10 px over the bottom of the 'Walls 40 cm' chip): Shift+G, Build, then while the card shows, both boxes
// are read and must not meet. Never presses Save, send, vote or create (nothing is stored).
//   node tools/bench/scripts/n-level2-card.mjs <address with /en> <scan> <WxH> <device scale> <out.json>
// Prints one JSON verdict (one line with both boxes); exit 1 when they meet or a box never shows. Takes no GPU lock itself
// (run with render=off in QUERY, or wrap it).
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { pickBrowser } from '../src/chrome.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const [base, scan, size, dsfArg, outPath] = process.argv.slice(2);
if (!base || !scan || !size || !outPath) {
    console.error('usage: n-level2-card.mjs <address /en> <scan> <WxH> <dsf> <out.json>');
    process.exit(2);
}
const [W, H] = size.split('x').map(Number);
const DSF = Number(dsfArg || 1);
const QUERY = process.env.QUERY ?? '';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const res = { address: base, scan, size: [W, H], dsf: DSF, query: QUERY, date: new Date().toISOString() };

const BOXES = `new Promise((done) => requestAnimationFrame(() => setTimeout(done, 0))).then(() => {
    const shown = (q) => [...document.querySelectorAll(q)].find((x) => x.getClientRects().length && getComputedStyle(x).visibility !== 'hidden' && getComputedStyle(x).display !== 'none') || null;
    const box = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return { l: Math.round(b.left), t: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom) }; };
    const card = shown('.gen-box');
    const chip = shown('[data-testid=walls-summary]');
    const credit = document.querySelector('.attribution');
    const ui = card ? card.parentElement : null;
    let o = ui; const chain = []; while (o && chain.length < 5) { chain.push((o.id || o.className || o.tagName) + ':' + (o.style.getPropertyValue('--top-row-bottom') || '-') + ':' + (o.style.getPropertyValue('--gen-top') || '-')); o = o.parentElement; }
    return { credit: box(credit), dbg: ui ? (() => { const g = ui.querySelector(':scope > .gen-box'); return { found: !!g, op: g && g.offsetParent ? (g.offsetParent.id || g.offsetParent.tagName) : null, w: g ? g.offsetWidth : null, h: g ? g.offsetHeight : null, cls: g ? g.className : null }; })() : null, chain, creditInUi: !!(credit && ui && credit.parentElement === ui), genTop: ui ? ui.style.getPropertyValue('--gen-top') : null, card: box(card), chip: box(chip), cardText: card ? card.textContent.slice(0, 40) : null, chipText: chip ? chip.textContent.trim().slice(0, 30) : null };
})`;

const pick = pickBrowser({ expected: chromium.executablePath() });
const browser = await chromium.launch({ ...pick.launch, headless: true });
const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: DSF, isMobile: false });
// Read-only on any site (a live check): every request but GET, HEAD and OPTIONS, and analytics, is aborted and listed
// in res.blocked.
res.blocked = [];
await ctx.route('**/*', (route) => {
    const r = route.request();
    const u = r.url();
    if (!['GET', 'HEAD', 'OPTIONS'].includes(r.method()) || /google-analytics|googletagmanager|doubleclick/.test(u)) {
        res.blocked.push(`${r.method()} ${u.slice(0, 120)}`);
        return route.abort();
    }
    return route.continue();
});
const page = await ctx.newPage();
const cdp = await ctx.newCDPSession(page);
let ok = false;
try {
    await page.goto(`${base}/fly/?scene=${scan}&nowarn=1${QUERY}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
    const t0 = Date.now();
    while (Date.now() - t0 < 300000) {
        const s = await page.evaluate(() => window.__gsfpv?.status ?? null);
        if (s === 'ready' || s === 'error') { res.status = s; break; }
        await sleep(1000);
    }
    if (res.status !== 'ready') throw new Error(`page status ${res.status}`);
    const kb = await page.waitForSelector('.screen.radio [data-action="radio-keyboard"]', { timeout: 20000 }).catch(() => null);
    if (kb) { await kb.click(); await sleep(1500); }
    await page.mouse.click(W / 2, H / 2);
    await sleep(900);
    await cdp.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', code: 'ShiftLeft', key: 'Shift', windowsVirtualKeyCode: 16, modifiers: 8 });
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', code: 'KeyG', key: 'G', text: 'G', unmodifiedText: 'G', windowsVirtualKeyCode: 71, modifiers: 8 });
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', code: 'KeyG', key: 'G', windowsVirtualKeyCode: 71, modifiers: 8 });
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', code: 'ShiftLeft', key: 'Shift', windowsVirtualKeyCode: 16, modifiers: 0 });
    await page.waitForSelector('[data-testid=gen-dialog] [data-action="gen-build"]', { timeout: 6000 });
    await page.locator('[data-testid=gen-dialog] [data-action="gen-build"]').click();
    const t1 = Date.now();
    let v = null;
    let worst = null;
    // the card stays while the course is built: read both boxes for 6 s once both show (the layout settles on the next frame)
    let both = null;
    while (Date.now() - t1 < 180000) {
        v = await page.evaluate(BOXES);
        if (v.card && v.chip) {
            both ??= Date.now();
            const across = Math.min(v.card.r, v.chip.r) - Math.max(v.card.l, v.chip.l);
            const down = Math.min(v.card.b, v.chip.b) - Math.max(v.card.t, v.chip.t);
            const over = across > 0 && down > 0 ? down : 0;
            if (!worst || over > worst.over) worst = { over, ...v };
            if (Date.now() - both > 6000) break;
        }
        await sleep(250);
    }
    res.raf = await page.evaluate(() => new Promise((r) => { requestAnimationFrame(() => r('ran')); setTimeout(() => r('timeout'), 2000); }));
    res.last = v;
    res.worst = worst;
    ok = !!worst && worst.over === 0;
} catch (e) {
    res.error = String(e && e.message ? e.message : e).slice(0, 300);
}
await browser.close();
res.verdict = ok ? 'PASS' : 'FAIL';
mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, JSON.stringify(res, null, 1));
console.log(JSON.stringify({ address: base, size: `${W}x${H}x${DSF}`, verdict: res.verdict, card: res.worst?.card ?? null, chip: res.worst?.chip ?? null, overPx: res.worst?.over ?? null, chipText: res.worst?.chipText ?? null, credit: res.worst?.credit ?? null, creditInUi: res.worst?.creditInUi ?? null, genTop: res.worst?.genTop ?? null, chain: res.worst?.chain ?? null, lastCard: res.last?.card ?? null, lastGenTop: res.last?.genTop ?? null, error: res.error ?? null }));
process.exit(ok ? 0 : 1);
