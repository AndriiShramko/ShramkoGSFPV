// Lane n-route S2 (t7 plan Decision 6): where the craft starts a course. Opens each scan with a generated course link
// (?render=off: nothing judged by eye, no GPU lock), waits for the course, then reads the course hook's saveCheck():
// `spawn` (x, y, z, yaw) and `gate1` (flown). PASS when the spawn is within straightM + 2 m of gate 1 and the craft faces it
// within 15 deg. On the live site (the code before this train) the spawn stays the scene's: Lublin about 500 m away.
// usage: node tools/bench/scripts/n-route-start.mjs <base, e.g. http://localhost:6880/en> <out.json> [--link=g2.1.bc] [--scenes=a,b] [--wait-s=400]
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { pickBrowser } from '../src/chrome.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const args = process.argv.slice(2);
const [base, out] = args;
if (!base || !out) { console.error('usage: n-route-start.mjs <base with /en> <out.json> [--link=g2.1.bc] [--scenes=id,id] [--wait-s=400]'); process.exit(2); }
const opt = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const link = opt('link', 'g2.1.bc');
const waitS = Number(opt('wait-s', '400'));
const SCENES = { '2f1ddf5f': 'Lublin', '70b50d42': 'Wroclaw', '7a475d38': 'Winter Garden' };
const scenes = opt('scenes', Object.keys(SCENES).join(',')).split(',');
/** the level's straight before gate 1 (packages/tracks/src/route.ts LEVEL_TABLE at the 5 inch scale; a smaller craft: shorter) */
const STRAIGHT = { b: 6, m: 3, p: 1.5 };
const straightM = STRAIGHT[(/\.([bmp])[cwv]$/.exec(link) ?? [])[1] ?? 'b'] ?? 6;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const checks = [];
const check = (what, pass, detail) => { checks.push({ what, pass: !!pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${what}  ${JSON.stringify(detail).slice(0, 300)}`); };
const r = { base, link, straightM, checks, scenes: {} };
const pick = pickBrowser({ expected: chromium.executablePath() });
const browser = await chromium.launch({ ...pick.launch, headless: true });
const t0 = Date.now();
try {
    for (const id of scenes) {
        const name = SCENES[id] ?? id;
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
        const page = await ctx.newPage();
        page.on('pageerror', (e) => console.log('pageerror ' + String(e.message).slice(0, 200)));
        const s0 = Date.now();
        try {
            await page.goto(`${base}/fly/?scene=${id}&course=${link}&render=off&nowarn=1`);
            await page.waitForFunction(() => ['ready', 'error'].includes(window.__gsfpv?.status), null, { timeout: 240000 });
            try {
                await page.waitForSelector('.screen.radio [data-action="radio-keyboard"]', { timeout: 15000 });
                await page.focus('.screen.radio [data-action="radio-keyboard"]');
                await page.keyboard.press('Enter');
                await page.waitForFunction(() => !document.querySelector('.screen.radio'), null, { timeout: 15000 });
            } catch { /* no Controls screen */ }
            for (let k = 0; ; k++) {
                const st = await page.evaluate(() => { const c = window.__gsfpv?.course, w = window.__gsfpv?.walls; return { done: !!c && (c.source === 'generated' || !!c.problem), source: c?.source ?? null, problem: c?.problem ?? null, walls: w ? `${w.state} ${w.source}` : null }; });
                if (st.done) break;
                if (k % 30 === 0) console.log(`${name}: wait ${Math.round((Date.now() - s0) / 1000)} s ${JSON.stringify(st)}`);
                if (Date.now() - s0 > waitS * 1000) throw new Error(`no course after ${waitS} s: ${JSON.stringify(st)}`);
                await sleep(1000);
            }
            await sleep(1500);
            const v = await page.evaluate(() => { const c = window.__gsfpv.course; const s = c.saveCheck?.(); return { source: c.source, gates: c.gates, spawn: s?.spawn ?? null, gate1: s?.gate1 ?? null, startFlown: s?.startFlown ?? null }; });
            const sp = v.spawn, g = v.gate1;
            let dist = null, offDeg = null;
            if (sp && g) {
                const dx = g[0] - sp[0], dy = g[1] - sp[1], dz = g[2] - sp[2];
                dist = Math.hypot(dx, dy, dz);
                // yaw 0 looks along -z, 90 along +x (route.ts yawOfDir)
                const bearing = (Math.atan2(dx, -dz) * 180) / Math.PI;
                offDeg = Math.abs(((bearing - sp[3] + 540) % 360) - 180);
            }
            r.scenes[id] = { name, ...v, distM: dist === null ? null : +dist.toFixed(2), offDeg: offDeg === null ? null : +offDeg.toFixed(1), seconds: Math.round((Date.now() - s0) / 1000) };
            check(`${name}: the craft starts within ${straightM + 2} m of gate 1`, dist !== null && dist <= straightM + 2, { distM: r.scenes[id].distM, gates: v.gates });
            check(`${name}: the craft faces gate 1 within 15 deg`, offDeg !== null && offDeg <= 15, { offDeg: r.scenes[id].offDeg, yaw: sp?.[3] ?? null });
        } catch (err) {
            check(`${name}: the run finished`, false, String(err).slice(0, 300));
        } finally {
            await ctx.close().catch(() => undefined);
        }
    }
} finally {
    await browser.close().catch(() => undefined);
}
r.seconds = Math.round((Date.now() - t0) / 1000);
r.pass = checks.length > 0 && checks.every((c) => c.pass);
writeFileSync(out, JSON.stringify(r, null, 1));
console.log(JSON.stringify({ pass: r.pass, passed: checks.filter((c) => c.pass).length, of: checks.length, out }));
process.exit(r.pass ? 0 : 1);
