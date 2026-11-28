// Lane w1-forbid (train 5), stage S2: the page's splat mass map is THE SAME in every browser for a scan (design w1-diag R3,
// point 2). For each scan: two fresh browser contexts open it with ?render=off (nothing drawn: the map is read from the scan's
// data, not from what was streamed to the screen), open the generate dialog through the page hook (its opening starts the
// read, course/density.ts) and wait for the map. Steps:
//   <scan> sameHash   both contexts read the map ('ready') and print the same hash, level and splat count
//   <scan> nodeHash   (when given) the hash equals the one gen-quality's Node runner computed from the same splats
//                     (tools/bench/src/forbid-map.ts cache): two engines, one map
//   scans differ      the two scans' hashes differ (a constant map would pass the steps above)
// Usage: node tools/bench/scripts/w1-forbid-map.mjs <base with /en> <out.json> <scan>[=<node hash>] ...
// Read only: every request that is not a GET, HEAD or OPTIONS is aborted (listed in the JSON). Exit 1 on a failure.
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { pickBrowser } from '../src/chrome.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const [base, outFile, ...scanArgs] = process.argv.slice(2);
if (!base || !outFile || scanArgs.length < 2) { console.error('usage: w1-forbid-map.mjs <base with /en> <out.json> <scan>[=<hash>] <scan>[=<hash>]'); process.exit(2); }
const MAP_MS = Number(process.env.MAP_MS ?? 240000);
const pick = pickBrowser({ expected: chromium.executablePath() });
const browser = await chromium.launch({ ...pick.launch, headless: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const out = { probe: 'w1-forbid-map', base, steps: [], reads: [], blocked: [], errors: [] };
const save = () => writeFileSync(outFile, JSON.stringify(out, null, 1));
const check = (step, name, pass, detail) => {
    out.steps.push({ step, name, pass, detail });
    console.log(`${step} ${name} ${pass ? 'PASS' : 'FAIL'} ${JSON.stringify(detail).slice(0, 400)}`);
    save();
};

/** one fresh context: the scan, the dialog opened by the hook, the map read; its state and the time it took */
async function readMap(scene) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    await ctx.route('**/*', (route) => {
        const m = route.request().method();
        if (m === 'GET' || m === 'HEAD' || m === 'OPTIONS') return route.continue();
        out.blocked.push(`${m} ${route.request().url().slice(0, 120)}`);
        return route.abort();
    });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => out.errors.push(`${scene}: ${String(e).slice(0, 200)}`));
    const t0 = Date.now();
    try {
        await page.goto(`${base}/fly/?scene=${scene}&nowarn=1&render=off&set.input.howToFly=false&set.input.play=easy`, { waitUntil: 'domcontentloaded' });
        await page.waitForFunction(() => ['ready', 'error'].includes(window.__gsfpv && window.__gsfpv.status) && !!(window.__gsfpv.course && window.__gsfpv.course.generateDialog), null, { timeout: 300000 });
        // the radio screen first (as w1-anchor-accept.mjs): the keyboard, then the dialog can open
        const kb = await page.waitForSelector('.screen.radio [data-action=radio-keyboard]', { timeout: 6000 }).then(() => true, () => false);
        if (kb) await page.locator('[data-action=radio-keyboard]').click();
        else { const x = page.locator('.screen.radio [data-action=radio-close]'); if (await x.count()) await x.first().click(); }
        await page.waitForFunction(() => !document.querySelector('.screen.radio'), null, { timeout: 15000 }).catch(() => 0);
        const asked = Date.now();
        await page.evaluate(() => window.__gsfpv.course.generateDialog('flight'));
        let st = null;
        while (Date.now() - asked < MAP_MS) {
            st = await page.evaluate(() => (window.__gsfpv.course.density ? window.__gsfpv.course.density() : 'no hook'));
            if (st === 'no hook' || (st && st.state !== 'reading')) break;
            await sleep(500);
        }
        const r = { scene, state: st, openS: Math.round((asked - t0) / 100) / 10, readS: Math.round((Date.now() - asked) / 100) / 10 };
        out.reads.push(r);
        save();
        return r;
    } catch (e) {
        out.errors.push(`${scene}: ${String(e).slice(0, 200)}`);
        return { scene, state: null };
    } finally {
        await ctx.close();
    }
}

const hashes = [];
let n = 0;
for (const arg of scanArgs) {
    const [scene, nodeHash] = arg.split('=');
    const a = await readMap(scene);
    const b = await readMap(scene);
    const sa = a.state && typeof a.state === 'object' ? a.state : null, sb = b.state && typeof b.state === 'object' ? b.state : null;
    const same = !!sa && !!sb && sa.state === 'ready' && sb.state === 'ready' && sa.hash === sb.hash && sa.level === sb.level && sa.splats === sb.splats;
    check(++n, `${scene} sameHash`, same, { a: a.state, b: b.state, readS: [a.readS, b.readS] });
    if (nodeHash) check(++n, `${scene} nodeHash`, !!sa && sa.hash === nodeHash, { page: sa?.hash ?? null, node: nodeHash });
    hashes.push(sa?.hash ?? null);
}
check(++n, 'scans differ', hashes.every((h) => h) && new Set(hashes).size === hashes.length, { hashes });
await browser.close();
const ok = out.steps.every((s) => s.pass);
out.verdict = ok ? 'PASS' : 'FAIL';
save();
console.log(JSON.stringify({ probe: out.probe, verdict: out.verdict, steps: out.steps.map((s) => `${s.name}:${s.pass ? 'PASS' : 'FAIL'}`) }));
process.exit(ok ? 0 : 1);
