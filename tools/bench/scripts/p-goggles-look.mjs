// Lane p-goggles: the look of the 'goggles' verdict of "Look for my DJI controller" without real USB.
// A fake navigator.usb (an init script, as mouse-free-probe.mjs does) hands the page the pilot's own record of the
// reports R-20261202-0001/-0002: 2CA3:0020 "Goggles3-1234567", interfaces 02.02.01, 0A.00.00, FF.42.01.
// Per viewport (1366x768, 844x390) and language: the verdict text is shown whole, the link to Shramko Goggles Link points
// to /<lang>/dji-goggles/ and opens a new tab, no main "Send this list" button exists, the small report link does, both
// are targets of at least 44 px, nothing of the block is cut by the screen's edges and no two of its parts overlap.
// Logic-only (?render=off). The page language comes from the NEXT_LOCALE cookie. Nothing is sent: no button is pressed
// but the look. Usage: node p-goggles-look.mjs <base e.g. http://localhost:7980> <out.json> [--shot <dir>] [--langs en,ru]
// Prints PASS/FAIL lines and, as the LAST line, JSON {pass, checks}; exit 0 only on pass.
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { dirname } from 'node:path';
import { mkdirSync, writeFileSync } from 'node:fs';
import { browserRecord, pickHarnessBrowser } from './visual-browser.mjs';
const ROOT = fileURLToPath(new URL('../../../', import.meta.url)).replace(/\\/g, '/').replace(/\/$/, '');
const require = createRequire(ROOT + '/tools/bench/package.json');
const { chromium } = require('playwright');
const args = process.argv.slice(2);
const flag = (name) => { const i = args.indexOf(name); if (i < 0) return null; const v = args[i + 1]; args.splice(i, 2); return v; };
const shotDir = flag('--shot');
const langs = flag('--langs')?.split(',') ?? ['en'];
const base = (args[0] ?? 'http://localhost:7980').replace(/\/$/, '');
const outFile = args[1] ?? ROOT + '/.cache/p-goggles-look.json';
mkdirSync(dirname(outFile), { recursive: true });
if (shotDir) mkdirSync(shotDir, { recursive: true });
const VIEWS = [{ w: 1366, h: 768 }, { w: 844, h: 390 }];

function installUsb() {
    const iface = (c, s, p) => ({ alternates: [{ interfaceClass: c, interfaceSubclass: s, interfaceProtocol: p }] });
    const dev = { vendorId: 0x2ca3, productId: 0x0020, productName: 'Goggles3-1234567', configurations: [{ interfaces: [iface(0x02, 0x02, 0x01), iface(0x0a, 0, 0), iface(0xff, 0x42, 0x01)] }] };
    Object.defineProperty(Navigator.prototype, 'usb', { value: { requestDevice: async () => dev, getDevices: async () => [] }, configurable: true });
}

const checks = [];
const check = (name, pass, detail) => {
    checks.push({ name, pass: !!pass, detail: detail ?? null });
    console.log(`  ${pass ? 'PASS' : 'FAIL'} ${name} ${JSON.stringify(detail ?? '').slice(0, 300)}`);
};

const pick = pickHarnessBrowser({ expected: chromium.executablePath() }, false);
const browser = await chromium.launch({ ...pick.launch, headless: pick.launch.headless });
const out = { what: "the 'goggles' verdict of the USB look (p-goggles-look.mjs)", base };
{
    const probe = await browser.newContext();
    out.browser = await browserRecord(pick, await probe.newPage(), { visual: false, version: browser.version() });
    await probe.close();
}

for (const lang of langs) {
    for (const v of VIEWS) {
        const tag = `${lang} ${v.w}x${v.h}`;
        const ctx = await browser.newContext({ viewport: { width: v.w, height: v.h } });
        await ctx.addCookies([{ name: 'NEXT_LOCALE', value: lang, url: base }]);
        const page = await ctx.newPage();
        const errors = [];
        page.on('pageerror', (e) => errors.push(String(e.message).slice(0, 160)));
        await page.addInitScript(installUsb);
        try {
            await page.goto(`${base}/fly/?scene=39e63ce9&nowarn=1&render=off&set.input.howToFly=false&set.input.play=easy`, { waitUntil: 'load' });
            await page.waitForFunction(() => window.__gsfpv?.status === 'ready', null, { timeout: 120000 });
            await page.waitForSelector('.screen.radio [data-testid=usb-look] summary', { timeout: 15000 });
            await page.locator('.screen.radio [data-testid=usb-look] summary').click();
            await page.locator('[data-action=usb-look]').click();
            await page.waitForSelector('[data-testid=usb-look-verdict]', { timeout: 10000 });
            await page.waitForTimeout(400);
            const r = await page.evaluate(() => {
                const q = (s) => document.querySelector(s);
                const box = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height), r: Math.round(b.right), b: Math.round(b.bottom) }; };
                const verdict = q('[data-testid=usb-look-verdict]'), link = q('[data-testid=usb-goggles-link]'), small = q('[data-action=usb-goggles-send]');
                const out = q('[data-testid=usb-look-out]');
                const parts = [verdict, link, small].filter(Boolean);
                // scrolling parents: the block may scroll, so judge the parts against each other and the width, not the height
                const overlap = [];
                for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) {
                    const a = parts[i].getBoundingClientRect(), b = parts[j].getBoundingClientRect();
                    if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) overlap.push([i, j]);
                }
                return {
                    verdict: verdict?.getAttribute('data-verdict'), text: verdict?.textContent, vbox: box(verdict), link: box(link), small: box(small),
                    href: link?.getAttribute('href'), target: link?.getAttribute('target'), rel: link?.getAttribute('rel'), linkText: link?.textContent,
                    mainSend: !!q('[data-action=usb-look-send]'), smallText: small?.textContent,
                    textCut: verdict ? verdict.scrollWidth > verdict.clientWidth + 1 : null,
                    outBox: box(out), vw: innerWidth, vh: innerHeight, overlap
                };
            });
            check(`${tag}: verdict is goggles`, r.verdict === 'goggles', { verdict: r.verdict });
            check(`${tag}: text whole and not empty`, !!r.text && r.text.length > 40 && !r.textCut && !r.text.startsWith('usb.'), { text: r.text });
            check(`${tag}: link goes to the goggles page of the language, new tab`, r.href === `/${lang}/dji-goggles/` && r.target === '_blank' && /noopener/.test(r.rel ?? ''), { href: r.href, target: r.target });
            check(`${tag}: no main Send this list`, !r.mainSend, { mainSend: r.mainSend });
            check(`${tag}: small report link exists`, !!r.small && !!r.smallText && !r.smallText.startsWith('usb.'), { text: r.smallText });
            check(`${tag}: link and small link are at least 44 px high`, r.link && r.small && r.link.h >= 44 && r.small.h >= 44, { link: r.link, small: r.small });
            check(`${tag}: nothing past the right edge`, [r.vbox, r.link, r.small].every((b) => b && b.x >= 0 && b.r <= r.vw), { vw: r.vw, vbox: r.vbox, link: r.link, small: r.small });
            check(`${tag}: parts do not overlap`, r.overlap.length === 0, r.overlap);
            check(`${tag}: no page error`, errors.length === 0, errors);
            if (shotDir) {
                await page.locator('[data-testid=usb-look-verdict]').scrollIntoViewIfNeeded();
                await page.screenshot({ path: `${shotDir}/p-goggles-${lang}-${v.w}x${v.h}.png` });
            }
        } catch (e) {
            check(`${tag}: the look ran`, false, String(e.message).slice(0, 300));
        }
        await ctx.close();
    }
}
await browser.close();
const pass = checks.every((c) => c.pass);
writeFileSync(outFile, JSON.stringify({ ...out, pass, checks }, null, 2));
console.log(JSON.stringify({ pass, checks: checks.map((c) => ({ name: c.name, pass: c.pass })) }));
process.exit(pass ? 0 : 1);
