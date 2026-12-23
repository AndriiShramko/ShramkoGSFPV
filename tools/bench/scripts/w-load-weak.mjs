// Lane c24-load: a shared link opened for the first time, DRAWN, on a machine without a graphics card. A drawn frame takes
// 1 to 2 s there; the walls (40.9 MB) must arrive at the network's pace all the same, not one pipe's worth a frame.
//   node tools/bench/scripts/w-load-weak.mjs <site> <out.json>
// Passes when the walls are in the flight within WALLS_S (90) seconds of the address and the course is on within COURSE_S (180).
// Read-only: nothing is saved, sent or created. It draws: on a machine with a graphics card it needs the GPU lock.
// env: WALLS_S, COURSE_S, WATCH_S (how long it goes on looking, default COURSE_S; longer to measure how late a slow build is),
//      INIT_SCRIPT (a file run in the page before its own scripts: the experiments of docs/wip/c24-load.md).
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { fileURLToPath } from 'node:url';
import { pickBrowser } from '../src/chrome.mjs';

const { chromium } = createRequire(fileURLToPath(new URL('../package.json', import.meta.url)))('playwright');
const [site, out] = process.argv.slice(2);
if (!site || !out) { console.error('usage: w-load-weak.mjs <site> <out.json>'); process.exit(2); }
const WALLS_S = Number(process.env.WALLS_S || 90), COURSE_S = Number(process.env.COURSE_S || 180);
const WATCH_S = Math.max(COURSE_S, Number(process.env.WATCH_S || 0));
const url = `${site.replace(/\/$/, '')}/en/fly/?scene=d752c7bd&course=g4.a4dlrk.bc.5.6.4.m2`;

const browser = await chromium.launch({ ...pickBrowser({ expected: chromium.executablePath() }).launch, headless: true });
const ctx = await browser.newContext({ viewport: { width: 1536, height: 730 }, deviceScaleFactor: 1.25 });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e.message).slice(0, 200)));
if (process.env.INIT_SCRIPT) await ctx.addInitScript({ path: process.env.INIT_SCRIPT });
// the page keeps its own marks (seconds since the address was opened): a question from outside waits behind a long frame
await ctx.addInitScript(() => {
    const m = window.__weak = { wallsBytes: null, walls: null, course: null, ready: null, gates: 0, frames: 0, longest: 0, busyS: 0, hints: [], bytes: [] };
    const s = () => Math.round(performance.now() / 100) / 10;
    const tick = () => { m.frames++; requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
    new PerformanceObserver((l) => { for (const e of l.getEntries()) { m.longest = Math.max(m.longest, Math.round(e.duration)); m.busyS += e.duration / 1000; } }).observe({ entryTypes: ['longtask'] });
    setInterval(() => {
        const h = window.__gsfpv;
        const parts = document.querySelector('.load-parts')?.textContent ?? '';
        const w = /Walls (.*)$/.exec(parts)?.[1];
        if (w && m.bytes.at(-1)?.[1] !== w) m.bytes.push([s(), w]);
        if (m.wallsBytes === null && w?.startsWith(String.fromCharCode(0x2713))) m.wallsBytes = s();
        const hint = document.querySelector('.load-hint')?.textContent ?? '';
        const kind = hint.replace(/\d+/g, 'N');
        if (hint && m.hints.at(-1)?.[1] !== kind) m.hints.push([s(), kind]);
        if (m.walls === null && h?.session?.collision) m.walls = s();
        if (m.ready === null && h?.status === 'ready') m.ready = s();
        if (m.course === null && h?.course?.on && h.course.gates > 0) { m.course = s(); m.gates = h.course.gates; }
    }, 200);
});

const t0 = Date.now(), at = () => Math.round((Date.now() - t0) / 1000);
const within = (p, ms, other) => Promise.race([p, new Promise((r) => setTimeout(() => r(other), ms))]);
const press = async (sel, wait) => {
    const there = await page.waitForSelector(sel, { timeout: wait }).then(() => true, () => false);
    const pressed = there && await page.click(sel, { timeout: 30000 }).then(() => true, () => false);
    console.log(at(), 's press', sel, pressed);
};
await page.goto(url, { waitUntil: 'commit' });
await press('button.level-answer', 60000);
await press('[data-action="consent-decline"]', 5000);
await press('.screen.radio [data-action="radio-keyboard"]', 15000);
let marks = null;
while (at() < WATCH_S + 10) {
    const m = await within(page.evaluate(() => window.__weak).catch(() => null), 20000, null);
    if (m) marks = m;
    console.log(at(), 's', m ? JSON.stringify({ walls: m.walls, course: m.course, frames: m.frames, bytes: m.bytes.at(-1), hint: m.hints.at(-1) }) : 'no answer in 20 s');
    if (m?.course) break;
    await new Promise((r) => setTimeout(r, 5000));
}
await within(browser.close().catch(() => 0), 10000, 0);
const ok = !!marks && marks.walls !== null && marks.walls <= WALLS_S && marks.course !== null && marks.course <= COURSE_S;
if (marks) marks.busyS = Math.round(marks.busyS);
// a few of the counts are enough to see the pace
if (marks && marks.bytes.length > 12) marks.bytes = marks.bytes.filter((_, i, a) => i % Math.ceil(a.length / 12) === 0 || i === a.length - 1);
const verdict = { check: 'w-load-weak', pass: ok, wallsWithinS: WALLS_S, courseWithinS: COURSE_S, ...marks, errors, cpu: `${cpus().length} x ${cpus()[0]?.model}` };
writeFileSync(out, JSON.stringify(verdict, null, 1));
console.log(JSON.stringify(verdict));
process.exit(ok ? 0 : 1);
