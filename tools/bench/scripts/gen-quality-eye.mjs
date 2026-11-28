// gen-quality --eye (lane w1-gentest, point 6): ONE page picture a scan of what the pilot sees when a generated course
// appears. On a served release build with the render ON (the caller holds the GPU lock): the scan's page, the radio
// screen closed with the keyboard, a click into the scene (the pointer lock), Escape, the pause menu's course item, the
// dialog's Build with its own defaults (the pilot's first press), then the picture a few seconds after the course is
// drawn. Prints one JSON verdict line ({ scans: [{ id, gates, gate1, start, refusal, png }] }) and exits 1 when a scan
// has no course. The picture is judged by an agent (docs/gen-quality.md), not by this script. Read-only on any site.
// Usage: node tools/bench/scripts/gen-quality-eye.mjs <base with /en> <out dir> <scan,scan>
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { pickBrowser } from '../src/chrome.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const [base, outDir, scanList] = process.argv.slice(2);
if (!base || !outDir || !scanList) { console.error('usage: gen-quality-eye.mjs <base with /en> <out dir> <scan,scan>'); process.exit(2); }
mkdirSync(outDir, { recursive: true });
const COURSE_MS = Number(process.env.COURSE_MS ?? 240000);
const REFUSAL = /No course fits|No gate your drone passes fits/i;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const pick = pickBrowser({ expected: chromium.executablePath() });
const browser = await chromium.launch({ ...pick.launch, headless: true });
const out = { base, viewport: '1536x730@1.25', scans: [], errors: [] };

for (const id of scanList.split(',')) {
    const row = { id, gates: 0, gate1: null, start: null, refusal: null, png: null };
    out.scans.push(row);
    const ctx = await browser.newContext({ viewport: { width: 1536, height: 730 }, deviceScaleFactor: 1.25 });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => out.errors.push(`${id}: ${String(e.message).slice(0, 160)}`));
    try {
        await page.goto(`${base}/fly/?scene=${id}&nowarn=1&set.input.howToFly=false&set.input.play=easy`, { waitUntil: 'load', timeout: 120000 });
        await page.waitForFunction(() => ['ready', 'error'].includes(window.__gsfpv && window.__gsfpv.status), null, { timeout: 300000 });
        const kb = page.locator('.screen.radio [data-action=radio-keyboard]');
        if (await kb.count()) await kb.first().click();
        await page.waitForFunction(() => !!(window.__gsfpv && window.__gsfpv.session && window.__gsfpv.session.baseCollision), null, { timeout: 180000 }).catch(() => 0);
        const hint = page.locator('[data-action=macro-hint-ok]');
        if (await hint.count()) await hint.first().click().catch(() => 0);
        await page.mouse.click(768, Math.round(730 * 0.6));
        await sleep(500);
        await page.keyboard.press('Escape');
        await page.waitForSelector('.pause-menu', { timeout: 8000 });
        await page.locator('.pause-menu [data-action="pause.course"]').first().click();
        const build = page.locator('[data-testid=gen-dialog] [data-action="gen-build"]');
        if (await build.count()) await build.first().click();
        await page.waitForFunction((re) => {
            const c = window.__gsfpv && window.__gsfpv.course;
            if (c && c.gates > 0 && c.drawn > 0) return true;
            return new RegExp(re, 'i').test(document.body.innerText);
        }, REFUSAL.source, { timeout: COURSE_MS });
        const laid = await page.evaluate(() => {
            const c = window.__gsfpv.course;
            let k = null;
            try { k = c.saveCheck ? c.saveCheck() : null; } catch { k = null; }
            return { gates: c.gates, gate1: k ? k.gate1 : null, start: k ? k.startFlown : null, text: document.body.innerText };
        });
        row.gates = laid.gates;
        row.gate1 = laid.gate1;
        row.start = laid.start;
        row.refusal = REFUSAL.test(laid.text) ? laid.text.match(REFUSAL)[0] : null;
        if (await page.locator('.pause-menu').count()) await page.keyboard.press('Escape');
        await sleep(3000);
        row.png = join(outDir, `eye-${id}.png`);
        await page.screenshot({ path: row.png });
    } catch (e) {
        out.errors.push(`${id}: ${String(e.message ?? e).slice(0, 200)}`);
    }
    await ctx.close();
}
await browser.close();
const fail = out.scans.some((s) => !s.gates || !s.png);
console.log(JSON.stringify({ verdict: fail ? 'FAIL' : 'PASS', ...out }));
process.exit(fail ? 1 : 0);
