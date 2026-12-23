// Lane c23-gen: the Generate window on a phone held across (844x390) with a course shown and the pilot's own numbers on, in one language: the
// line that says what the build replaces is in sight as the window opens, nothing over it (it lay under Cancel and Build, review of car 22,
// finding 5). The course is made by the window itself, at 1536x730, where the same is asked.
// Usage: node tools/bench/scripts/c23-gen-window.mjs <site> <out.json> [en|es|pl|ru] [scan d10c5638]
// env: SHOTS (a folder for one picture), COURSE_MS (180000). Read only: nothing is saved or sent. Render off. Exit 1 on a failure.
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pickBrowser } from '../src/chrome.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const [site, outFile, lang = 'en', scan = 'd10c5638'] = process.argv.slice(2);
if (!site || !outFile) { console.error('usage: c23-gen-window.mjs <site> <out.json> [lang] [scan]'); process.exit(2); }
const COURSE_MS = Number(process.env.COURSE_MS ?? 180000);
const DLG = '[data-testid=gen-dialog]';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const out = { lang, scan, steps: [], errors: [] };
const check = (name, pass, detail) => {
    out.steps.push({ name, pass, detail });
    console.log(`${pass ? 'PASS' : 'FAIL'} ${lang} ${name} ${JSON.stringify(detail).slice(0, 900)}`);
};

/** in the page: the window's parts, and for each whether it is whole in sight and nothing lies over it (five points of it) */
const LOOK = () => {
    const d = document.querySelector('[data-testid=gen-dialog]');
    if (!d) return null;
    const box = d.getBoundingClientRect();
    const seen = (el) => {
        const b = el.getBoundingClientRect();
        const at = [[0.5, 0.5], [0.02, 0.1], [0.98, 0.1], [0.02, 0.9], [0.98, 0.9]].map(([x, y]) => document.elementFromPoint(b.x + b.width * x, b.y + b.height * y));
        return b.top >= Math.max(0, box.top) - 0.5 && b.bottom <= Math.min(innerHeight, box.bottom) + 0.5 && b.left >= -0.5 && b.right <= innerWidth + 0.5 && at.every((e) => !!e && (el === e || el.contains(e)));
    };
    const rect = (el) => { const b = el.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) }; };
    const line = d.querySelector('[data-testid=gen-replaces]');
    const parts = [...d.querySelectorAll('button, input')].filter((e) => e.getClientRects().length);
    const name = (e) => e.getAttribute('data-action') || e.getAttribute('data-testid') || e.tagName;
    return {
        scrollTop: d.scrollTop, scrolls: d.scrollHeight - d.clientHeight, sideways: d.scrollWidth - d.clientWidth,
        line: line ? { text: line.textContent, seen: seen(line), font: getComputedStyle(line).fontSize, ...rect(line) } : null,
        actions: d.querySelector('.gen-actions') ? rect(d.querySelector('.gen-actions')) : null,
        hidden: parts.filter((e) => !seen(e)).map(name), small: parts.filter((e) => e.tagName === 'BUTTON' && (rect(e).h < 44 || rect(e).w < 44)).map(name)
    };
};

const pick = pickBrowser({ expected: chromium.executablePath() });
const browser = await chromium.launch({ ...pick.launch, headless: true });
try {
    const page = await (await browser.newContext({ viewport: { width: 1536, height: 730 } })).newPage();
    page.on('pageerror', (e) => out.errors.push(String(e.message).slice(0, 200)));
    await page.goto(`${site}/${lang}/fly/?scene=${scan}&nowarn=1&render=off&set.input.howToFly=false&set.input.play=easy`, { waitUntil: 'load', timeout: 120000 });
    await page.waitForFunction(() => {
        document.querySelector('.screen.radio [data-action=radio-keyboard]')?.click();
        const g = window.__gsfpv;
        return !!(g && g.status === 'ready' && g.session && g.session.baseCollision && g.course) && !document.querySelector('.screen');
    }, null, { timeout: 240000 });
    await sleep(1500);
    const open = async () => {
        if (await page.locator(DLG).count()) return true;
        await page.keyboard.press('Shift+KeyG');
        return page.waitForSelector(DLG, { timeout: 8000 }).then(() => true, () => false);
    };
    const opened = await open();
    if (opened) await page.locator(`${DLG} [data-action=gen-build]`).click();
    const gates = await page.waitForFunction(() => { const c = window.__gsfpv.course; return c.gates > 0 && c.drawn > 0 && c.gates; }, null, { timeout: COURSE_MS }).then((h) => h.jsonValue(), () => 0);
    check('a course is shown', opened && gates > 0, { opened, gates });
    await sleep(1000);
    if (!(await open())) throw new Error('the window did not open over the course');
    for (const [id, v] of [['gen-count', 9], ['gen-gap-min', 14], ['gen-gap-max', 33]]) {
        const f = page.locator(`${DLG} [data-testid=${id}]`);
        await f.fill(String(v));
        await f.press('Tab');
        await sleep(200);
    }
    for (const [width, height] of [[1536, 730], [844, 390]]) {
        await page.locator(`${DLG} .panel-x`).click();
        await page.setViewportSize({ width, height });
        await sleep(500);
        await open();
        await sleep(300);
        const s = await page.evaluate(LOOK), id = `${width}x${height}`;
        check(`${id}: what the build replaces is in sight as the window opens, nothing over it`, !!s?.line?.seen && s.scrollTop === 0, s);
        check(`${id}: every field and button in sight, 44 px, nothing sideways`, !!s && s.hidden.length === 0 && s.small.length === 0 && s.sideways <= 0, s && { hidden: s.hidden, small: s.small, sideways: s.sideways });
        if (height === 390 && process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, `c23-gen-window-${lang}.png`) });
    }
    check('no page error', out.errors.length === 0, out.errors);
} catch (e) {
    check('the probe ran to its end', false, { error: String(e?.message).slice(0, 300) });
}
await browser.close();
out.verdict = out.steps.every((s) => s.pass) ? 'PASS' : 'FAIL';
writeFileSync(outFile, JSON.stringify(out, null, 1));
console.log(`C23-GEN-WINDOW ${lang} ${out.verdict}`);
process.exit(out.verdict === 'PASS' ? 0 : 1);
