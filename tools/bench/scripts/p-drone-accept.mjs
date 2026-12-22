// Lane p-drone (train 5, car 13), S4: the acceptance by the MOUSE of item R-20261115-0001 ("manual camera angle support.
// set it to 0 degree for cinematic flying?") and the owner's comment: a drone's settings where a pilot looks for them (the
// Drones page), the pilot knows where his data is, the drone saved to a file on his own computer and loaded back on
// another one. Headless Chrome through tools/bench/src/chrome.mjs, 1536 x 730 at device scale 1.25, fresh profiles,
// ?render=off (no scan picture judged), every target by data-testid or data-action.
//
// Steps, each PASS or FAIL in one JSON:
//   drones    a click into the scene takes the pointer, Escape opens the pause menu, a click on Drones opens the Drones
//             page; it has "This drone's settings" with the camera angle row first and the line about the data in sight
//   level     the camera angle set to 0 there by the mouse (the field, select, type 0, Tab): the field reads 0 and the
//             flight's camera is level (session.cameraUptiltDeg = 0; it was not 0 before)
//   save      "Save this drone to a file": the SAVED BYTES on disk (Chrome's own download into a folder of this probe, set
//             through CDP; never the browser's download event; the save dialog removed by an init script, as in a browser
//             without it) are a drone file of this drone with the camera angle 0; the page's line names the file and the
//             downloads folder
//   settings  "All settings of this drone" opens Settings on the drone's rows: its camera angle row reads 0
//   load      a fresh browser context (another computer): the Drones page shows the drone's own angle (not 0), "Load a drone
//             from a file" (the file dialog, answered with the saved file), the preview, apply: the row reads 0 and the
//             flight's camera is level
//   where     (with SHOTS=<dir>) the line about the data is whole and nothing lies over it at 1536x730, 1366x768, 844x390
// Nothing is sent to the site: every non-GET request and the usage counter /api/e are aborted in the browser; the cookie
// question is declined; the files stay in this probe's folder. Against the live site (the code before this lane) the first
// step fails: the negative control.
// Usage: node tools/bench/scripts/p-drone-accept.mjs <base, e.g. http://localhost:8160> <out.json>
// Prints PASS/FAIL lines on stderr and one JSON verdict as the last stdout line; exit 1 on a failure.
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { mkdirSync, writeFileSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { pickBrowser } from '../src/chrome.mjs';

const ROOT = fileURLToPath(new URL('../../../', import.meta.url)).replace(/\\/g, '/').replace(/\/$/, '');
const require = createRequire(ROOT + '/tools/bench/package.json');
const { chromium } = require('playwright');
const [base0 = 'http://localhost:8160', outFile = 'U:/Temp/gsfpv-train4/p-drone/accept.json'] = process.argv.slice(2);
const base = base0.replace(/\/$/, '');
const SHOTS = process.env.SHOTS ?? '';
const TAG = process.env.TAG ?? 'local';
const VIEW = { width: 1536, height: 730 };
const SCENE = '39e63ce9';
const DL = join(dirname(outFile), `downloads-${TAG}`).replace(/\\/g, '/');
const T0 = Date.now();
const log = (...a) => console.error(`[${((Date.now() - T0) / 1000).toFixed(0).padStart(4)}s]`, ...a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const steps = {};
const step = (id, pass, facts) => {
    steps[id] = { pass: !!pass, ...facts };
    log(id, pass ? 'PASS' : 'FAIL', JSON.stringify(facts).slice(0, 500));
};

const pick = pickBrowser({ expected: chromium.executablePath() });
const browser = await chromium.launch({ ...pick.launch });
const errors = [];
const sent = [];
async function fresh(url) {
    const ctx = await browser.newContext({ viewport: VIEW, deviceScaleFactor: 1.25, acceptDownloads: false });
    await ctx.route((u) => u.pathname.startsWith('/api/'), (r) => (r.request().method() !== 'GET' || /\/api\/e$/.test(new URL(r.request().url()).pathname) ? r.abort() : r.continue()));
    ctx.on('request', (r) => { if (r.method() !== 'GET') sent.push({ method: r.method(), url: r.url().slice(0, 120), api: new URL(r.url()).pathname.startsWith('/api/') }); });
    // a browser without the save dialog: the page takes its download path (the bytes land in this probe's folder)
    await ctx.addInitScript(() => { try { delete Window.prototype.showSaveFilePicker; delete window.showSaveFilePicker; } catch { /* none */ } });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(String(e.message).slice(0, 200)));
    await page.goto(url, { waitUntil: 'load', timeout: 120000 });
    return { ctx, page };
}
/** Chrome's own download into DL for this context (CDP, the browser session): the file on disk is what is checked */
async function downloadsTo(ctx, page) {
    const s = await ctx.newCDPSession(page);
    const info = await s.send('Target.getTargetInfo');
    const b = await browser.newBrowserCDPSession();
    await b.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: process.platform === 'win32' ? DL.replace(/\//g, '\\') : DL, browserContextId: info.targetInfo.browserContextId });
}
async function flightPage() {
    const v = await fresh(`${base}/en/fly/?scene=${SCENE}&nowarn=1&render=off&set.input.howToFly=false`);
    await v.page.waitForFunction(() => window.__gsfpv?.status === 'ready', null, { timeout: 180000 });
    const c = await v.page.waitForSelector('[data-action=consent-decline]', { timeout: 4000, state: 'visible' }).then(() => true, () => false);
    if (c) await v.page.locator('[data-action=consent-decline]').click();
    const kb = await v.page.waitForSelector('.screen.radio [data-action=radio-keyboard]', { timeout: 15000 }).then(() => true, () => false);
    if (kb) await v.page.locator('.screen.radio [data-action=radio-keyboard]').click();
    await v.page.waitForFunction(() => !document.querySelector('.screen.radio'), null, { timeout: 15000 }).catch(() => {});
    await sleep(800);
    return v;
}
const locked = (page) => page.evaluate(() => document.pointerLockElement !== null);
async function capture(page) {
    for (let i = 0; i < 6; i++) {
        if (await locked(page)) return true;
        await page.mouse.click(VIEW.width / 2, VIEW.height / 2 + 40);
        await sleep(400);
        if (await locked(page)) return true;
        await sleep(700);
    }
    return false;
}
/** the pointer taken, Escape, the pause menu, a click on Drones: the Drones page is up */
async function openDrones(page) {
    const cap = await capture(page);
    await page.keyboard.press('Escape');
    // the menu's drone card holds a page without a graphics card for seconds: a second Escape at 3 s closed the menu again
    let menu = await page.waitForSelector('.pause-menu', { timeout: 45000, state: 'visible' }).then(() => true, () => false);
    if (!menu) {
        await page.keyboard.press('Escape');
        menu = await page.waitForSelector('.pause-menu', { timeout: 20000, state: 'visible' }).then(() => true, () => false);
    }
    const item = page.locator('.pause-menu [data-action="pause.drone"]').first();
    const hasItem = menu && (await item.isVisible().catch(() => false));
    if (hasItem) await item.click();
    const screen = await page.waitForSelector('.screen.drones', { timeout: 8000, state: 'visible' }).then(() => true, () => false);
    return { pointerLock: cap, menu, hasItem, screen };
}
const FIELD = '[data-testid="drone-setting-camera.uptiltDeg"] input[type=number]';
const camera = (page) => page.evaluate(() => { const s = window.__gsfpv?.session; return s ? { presetId: s.presetId, uptilt: s.cameraUptiltDeg } : null; }).catch(() => null);
const fieldValue = (page, sel) => page.locator(sel).first().inputValue({ timeout: 15000 }).catch(() => null);
/** the line about the data: whole (no clipping), in the view, and the topmost thing at its centre and corners */
const whereGeometry = (page) => page.evaluate(() => {
    const e = document.querySelector('[data-testid=drone-data-where]');
    if (!e) return null;
    e.scrollIntoView({ block: 'center' });
    const r = e.getBoundingClientRect();
    const W = innerWidth;
    const H = innerHeight;
    const pts = [[r.left + r.width / 2, r.top + r.height / 2], [r.left + 2, r.top + 2], [r.right - 2, r.top + 2], [r.left + 2, r.bottom - 2], [r.right - 2, r.bottom - 3]];
    const over = pts.map(([x, y]) => { const t = document.elementFromPoint(x, y); return t === e || e.contains(t) ? null : (t ? `${t.tagName}.${t.className}`.slice(0, 60) : 'none'); }).filter(Boolean);
    return { text: (e.textContent ?? '').trim(), w: Math.round(r.width), h: Math.round(r.height), inView: r.left >= 0 && r.right <= W && r.top >= 0 && r.bottom <= H, clipped: e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1, over, view: `${W}x${H}` };
});
const wholeOk = (g) => !!g && g.inView && !g.clipped && g.over.length === 0 && /kept in this browser on this computer/.test(g.text);

let saved = null;
try {
    mkdirSync(DL, { recursive: true });
    for (const f of readdirSync(DL)) rmSync(join(DL, f), { force: true });
    // ---------------------------------------------------------------- computer 1: the Drones page, the angle 0, the file
    {
        const { ctx, page } = await flightPage();
        await downloadsTo(ctx, page);
        const open = await openDrones(page);
        const part = await page.waitForSelector('[data-testid=drone-settings]', { timeout: 6000, state: 'visible' }).then(() => true, () => false);
        const rows = part ? await page.$$eval('[data-testid=drone-settings] .dset-row', (rs) => rs.map((r) => r.getAttribute('data-id'))) : [];
        const where = part ? await whereGeometry(page) : null;
        const all = part ? await page.locator('[data-testid=drone-data-all]').textContent().catch(() => null) : null;
        step('drones', open.screen && part && rows[0] === 'camera.uptiltDeg' && rows.length <= 4 && wholeOk(where) && /Settings, Data/.test(all ?? ''), { ...open, part, rows, where, all });

        const before = await camera(page);
        let field = null;
        if (part) {
            const f = page.locator(FIELD).first();
            await f.scrollIntoViewIfNeeded();
            await f.click({ clickCount: 3 });
            await page.keyboard.type('0');
            await page.keyboard.press('Tab');
            await sleep(400);
            field = await fieldValue(page, FIELD);
        }
        const after = await camera(page);
        step('level', part && field === '0' && after?.uptilt === 0 && before?.uptilt !== 0, { before, field, after });

        if (SHOTS) {
            for (const [w, hh] of [[1536, 730], [1366, 768], [844, 390]]) {
                await page.setViewportSize({ width: w, height: hh });
                await sleep(400);
                const g = await whereGeometry(page);
                await page.screenshot({ path: `${SHOTS}/p-drone-${w}x${hh}.png` });
                steps.where ??= { pass: true, sizes: [] };
                steps.where.sizes.push(g);
                if (!wholeOk(g)) steps.where.pass = false;
                // every button of the part is a target of at least 44 CSS px (the owner's rule)
                const small = await page.$$eval('[data-testid=drone-settings] button', (bs) => bs.map((b) => { const r = b.getBoundingClientRect(); return { a: b.getAttribute('data-action'), w: Math.round(r.width), h: Math.round(r.height) }; }).filter((b) => b.w < 44 || b.h < 44));
                steps.where.small = [...(steps.where.small ?? []), ...small.map((b) => ({ view: `${w}x${hh}`, ...b }))];
                if (small.length) steps.where.pass = false;
            }
            log('where', steps.where.pass ? 'PASS' : 'FAIL', JSON.stringify(steps.where.sizes.map((g) => g && { view: g.view, inView: g.inView, clipped: g.clipped, over: g.over })));
            await page.setViewportSize(VIEW);
            await sleep(300);
        }

        const saveBtn = page.locator('[data-action=drone-file-save]').first();
        const hasSave = await saveBtn.isVisible().catch(() => false);
        let file = null;
        let bytes = null;
        let msg = null;
        if (hasSave) {
            await saveBtn.scrollIntoViewIfNeeded();
            await saveBtn.click();
            for (let i = 0; i < 40 && !file; i++) {
                await sleep(250);
                file = readdirSync(DL).find((n) => n.endsWith('.json')) ?? null;
            }
            if (file) {
                await sleep(300);
                bytes = readFileSync(join(DL, file), 'utf8');
            }
            msg = (await page.locator('[data-testid=drone-file-msg]').textContent().catch(() => null))?.trim() ?? null;
        }
        let doc = null;
        try { doc = bytes ? JSON.parse(bytes) : null; } catch { doc = null; }
        const id = after?.presetId;
        const angle = doc?.settings?.drone?.[id]?.['camera.uptiltDeg'];
        saved = file ? join(DL, file) : null;
        step('save', hasSave && !!doc && doc.kind === 'drone' && doc.drone === id && angle === 0 && /^gsfpv-drone-.+-\d{4}-\d\d-\d\d\.json$/.test(file ?? '') && msg?.includes(file) && /downloads/.test(msg ?? ''),
            { hasSave, file, size: file ? statSync(join(DL, file)).size : 0, kind: doc?.kind ?? null, drone: doc?.drone ?? null, droneName: doc?.droneName ?? null, format: doc?.format ?? null, angle, entries: doc ? Object.keys(doc.settings?.drone?.[id] ?? {}) : [], otherScopes: doc ? { global: Object.keys(doc.settings?.global ?? {}).length, scene: Object.keys(doc.settings?.scene ?? {}).length } : null, msg });

        const allBtn = page.locator('[data-action=drone-all-settings]').first();
        const hasAll = await allBtn.isVisible().catch(() => false);
        let setVal = null;
        let scope = null;
        if (hasAll) {
            await allBtn.scrollIntoViewIfNeeded();
            await allBtn.click();
            const S = '[data-testid="setting-camera.uptiltDeg"] input.num';
            await page.waitForSelector(S, { timeout: 6000, state: 'visible' }).catch(() => {});
            setVal = await fieldValue(page, S);
            scope = await page.$$eval('.sr[data-id]', (rs) => { const v = rs.filter((r) => r.getBoundingClientRect().height > 0 || r.closest('details')); return { rows: v.length, notDrone: v.filter((r) => r.getAttribute('data-scope') !== 'drone').map((r) => r.getAttribute('data-id')).slice(0, 5) }; }).catch(() => null);
        }
        step('settings', hasAll && setVal === '0', { hasAll, setVal, scope });
        await ctx.close();
    }
    // ---------------------------------------------------------------- computer 2: an empty profile, the file loaded
    {
        const { ctx, page } = await flightPage();
        const open = await openDrones(page);
        const before = await camera(page);
        const field0 = await fieldValue(page, FIELD);
        const loadBtn = page.locator('[data-action=drone-file-load]').first();
        const hasLoad = !!saved && (await loadBtn.isVisible().catch(() => false));
        let preview = false;
        let applied = false;
        let msg = null;
        let field = null;
        if (hasLoad) {
            await loadBtn.scrollIntoViewIfNeeded();
            const [chooser] = await Promise.all([page.waitForEvent('filechooser', { timeout: 6000 }), loadBtn.click()]);
            await chooser.setFiles(saved);
            preview = await page.waitForSelector('[data-testid=drone-file-preview]', { timeout: 6000, state: 'visible' }).then(() => true, () => false);
            if (preview && SHOTS) {
                await page.locator('[data-testid=drone-file-preview]').scrollIntoViewIfNeeded();
                await page.screenshot({ path: `${SHOTS}/p-drone-load-preview.png` });
            }
            const apply = page.locator('[data-testid=drone-file-preview] [data-action=settings-import-apply]').first();
            if (preview && (await apply.isEnabled().catch(() => false))) {
                await apply.click();
                applied = true;
                await sleep(600);
            }
            msg = (await page.locator('[data-testid=drone-file-msg]').textContent().catch(() => null))?.trim() ?? null;
            field = await fieldValue(page, FIELD);
        }
        const after = await camera(page);
        step('load', open.screen && hasLoad && field0 !== '0' && before?.uptilt !== 0 && preview && applied && field === '0' && after?.uptilt === 0, { ...open, before, field0, hasLoad, preview, applied, msg, field, after });
        await ctx.close();
    }
} catch (e) {
    errors.push(`probe: ${String(e).slice(0, 300)}`);
} finally {
    await browser.close().catch(() => undefined);
}
const ORDER = ['drones', 'level', 'save', 'settings', 'load', ...(SHOTS ? ['where'] : [])];
const pass = ORDER.every((id) => steps[id]?.pass);
const verdict = { probe: 'p-drone-accept', base, browser: pick.kind ?? null, view: '1536x730@1.25', at: new Date().toISOString(), pass, steps, errors, sent: { count: sent.length, outsideApi: sent.filter((x) => !x.api), first: sent.slice(0, 5) } };
mkdirSync(dirname(outFile), { recursive: true });
writeFileSync(outFile, JSON.stringify(verdict, null, 1).replace(/[^\x00-\x7f]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`));
console.log(JSON.stringify({ probe: verdict.probe, base, pass, steps: Object.fromEntries(ORDER.map((id) => [id, steps[id] ? (steps[id].pass ? 'PASS' : 'FAIL') : 'NOT RUN'])), errors: errors.slice(0, 5) }));
process.exit(pass ? 0 : 1);
