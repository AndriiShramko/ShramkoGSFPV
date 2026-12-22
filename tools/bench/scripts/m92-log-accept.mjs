// Lane m92-log (the owner's message 92): a bug report must hold what the lead needs to replay the fault. A scripted pilot,
// by the MOUSE at 1536 x 730, device scale 1.25, in a fresh profile, on a release build with a LOCAL API of its own:
//   the scan's card in the picker, the keyboard, FLY_S seconds of flight, key P and Generate in the menu with other distances,
//   Shift+G, the editor (Shift+B) and a generated course added in it, the start gate dragged, Fly the course, the report form
//   with a text and an e-mail typed, the technical details ticked, Send.
// Then the report the API stored is read (report-read.mjs): every step is in the timeline, in order, with the drone's place;
// the lines the page showed are there; neither the text nor the e-mail is anywhere in it; its size and the trail's cost are named.
//   node tools/bench/scripts/m92-log-accept.mjs <dist folder> <out.json>      (PORT, default 8840; the API takes PORT + 1)
// Hold C:/dev/.gpu-lock: without the card a frame of the editor takes 5 seconds (GPU=0 leaves the card alone). RENDER=1 draws the
// scan too; without it the page runs with render=off. The generator's seeds are fixed (SEEDS= takes the page's own): at some places
// 79a57eff searches without an end (lane m92-gen), and this check is about the report. Nothing leaves this computer but the
// scan's own files from the CDN; never run it against the live site (it sends a report). One JSON verdict, exit 1 on a failure.
// On a build of 79a57eff every row 'trail.*' fails: its report has no trail (the control of this check).
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { pickBrowser } from '../src/chrome.mjs';
import { readReport } from './report-read.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const [dist, outPath] = process.argv.slice(2);
if (!dist || !outPath || /^https?:/.test(dist)) {
    console.error('usage: m92-log-accept.mjs <dist folder> <out.json> (sends a report to its own local API, never to a site)');
    process.exit(2);
}
const env = process.env;
const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const PORT = Number(env.PORT || 8840), API_PORT = PORT + 1;
const SCENE = env.SCENE || '887f27aa';
const FLY_S = Number(env.FLY_S || 20);
const TEMP = env.TEMP_DIR || 'U:/Temp/gsfpv-train7/m92-log';
const DATA = join(TEMP, `api-${PORT}-${Date.now()}`);
const ORIGIN = `http://localhost:${PORT}`, API = `http://127.0.0.1:${API_PORT}`;
const W = 1536, H = 730;
// W, A, S and D are in it on purpose: they are the flying keys the owner could not type
const TEXT = 'Was sad: wasps swarmed a quagga';
const EMAIL = 'pilot.nobody@example.org';
// distances the generator of 79a57eff can lay (the owner's 10 to 17 m it searches for 40 s and refuses: lane m92-gen)
const GAPS = (env.GAPS || '3,40').split(',').map(Number);
const SEEDS = (env.SEEDS ?? '1413738121,569220895,322381210,1167941229').split(',').filter(Boolean).map(Number);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const T0 = Date.now();
const log = (...a) => console.error(`[${((Date.now() - T0) / 1000).toFixed(0).padStart(4)}s]`, ...a);

const res = { site: ORIGIN, scene: SCENE, size: [W, H], dsf: 1.25, render: env.RENDER === '1', date: new Date().toISOString(), steps: {}, facts: {}, errors: [] };
const fails = [];
const step = (name, ok, fact) => {
    res.steps[name] = ok ? 'PASS' : 'FAIL';
    if (fact !== undefined) res.facts[name] = fact;
    if (!ok) fails.push(name);
    log(res.steps[name], name, JSON.stringify(fact ?? null).slice(0, 300));
    if (!ok && page && name.startsWith('path.')) void page.screenshot({ path: join(TEMP, `fail-${PORT}-${name}.png`), timeout: 5000 }).catch(() => null);
};

const kids = [];
let browser = null, page = null;
const finish = () => {
    for (const k of kids) k.kill();
    res.fails = fails;
    res.seconds = Math.round((Date.now() - T0) / 1000);
    res.verdict = fails.length ? 'FAIL' : 'PASS';
    mkdirSync(dirname(resolve(outPath)), { recursive: true });
    writeFileSync(outPath, `${JSON.stringify(res, null, 1)}\n`);
    console.log(JSON.stringify({ verdict: res.verdict, fails, seconds: res.seconds, error: res.error, cost: res.facts['trail.cost'], size: res.facts.size, missing: res.facts['trail.steps']?.missing }));
    process.exit(fails.length ? 1 : 0);
};
// a page that hangs ends as a failure, with its servers stopped
setTimeout(() => { fails.push('deadline'); void browser?.close().catch(() => null); finish(); }, Number(env.DEADLINE_S || 240) * 1000).unref();
try {
    mkdirSync(DATA, { recursive: true });
    kids.push(spawn(process.execPath, [join(REPO, 'tools', 'bench', 'scripts', 'serve-csp.mjs'), resolve(dist), String(PORT)], { env: { ...env, API_PROXY: API }, stdio: 'ignore' }));
    kids.push(spawn('python', [join(REPO, 'apps', 'api', 'server.py')], { env: { ...env, DATA_DIR: DATA, PORT: String(API_PORT), PUBLIC_ORIGIN: ORIGIN, TG_BOT_TOKEN: '', TG_CHAT_ID: '', MIN_FREE_GB: '0' }, stdio: 'ignore' }));
    for (const u of [`${API}/api/health`, `${ORIGIN}/en/fly/`]) {
        for (let i = 0; ; i++) {
            if (await fetch(u).then((r) => r.ok, () => false)) break;
            if (i > 60) throw new Error(`no answer from ${u}`);
            await sleep(300);
        }
    }
    const pick = pickBrowser({ expected: chromium.executablePath() });
    browser = await chromium.launch({ ...pick.launch, headless: true, args: [...(pick.launch.args ?? []), ...(env.GPU === '0' ? ['--disable-gpu'] : [])] });
    const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1.25 });
    const posted = [];
    await ctx.route('**/*', (route) => {
        const r = route.request();
        const local = r.url().startsWith(ORIGIN);
        if (local && r.method() === 'POST' && r.url().endsWith('/api/report')) posted.push(r.postDataBuffer()?.length ?? 0);
        if ((!local && !['GET', 'HEAD', 'OPTIONS'].includes(r.method())) || /google-analytics|googletagmanager|doubleclick/.test(r.url())) return route.abort();
        return route.continue();
    });
    page = await ctx.newPage();
    page.on('pageerror', (e) => res.errors.push(String(e.message).slice(0, 200)));
    // the frames of the page and their gaps, to weigh the trail's cost
    await page.addInitScript(() => {
        window.__frames = 0;
        const next = () => { window.__frames++; requestAnimationFrame(next); };
        requestAnimationFrame(next);
    });
    if (SEEDS.length) await page.addInitScript((seeds) => {
        const own = crypto.getRandomValues.bind(crypto);
        // the page asks for one 32-bit number for the wind of the flight (the first), then for each course's seed
        crypto.getRandomValues = (a) => { if (a instanceof Uint32Array && a.length === 1 && seeds.length) { a[0] = seeds.shift(); return a; } return own(a); };
    }, SEEDS);
    const wait = (f, ms, arg) => page.waitForFunction(f, arg ?? null, { timeout: ms, polling: 200 }).then(() => true, () => false);
    const click = async (sel, ms = 5000) => {
        const l = page.locator(sel).first();
        const ok = await l.click({ timeout: ms }).then(() => true, async () => {
            log('no click on', sel, 'the page has', await page.evaluate(() => [...document.querySelectorAll('.panel button, .screen button, .ce-menu button, .ce-topbar button, [role=dialog] button')].filter((b) => b.getClientRects().length).map((b) => b.dataset.action ?? b.dataset.top ?? b.dataset.item ?? b.textContent).join(' ').slice(0, 400)).catch(() => '-'));
            return false;
        });
        await sleep(400);
        return ok;
    };
    /** a row of the pause menu, folded under More when it is not in the first list */
    const menuRow = async (sel) => {
        if (!(await page.locator(sel).first().isVisible().catch(() => false))) await click('[data-action="menu-more"]', 30000);
        return click(sel, 30000);
    };
    const course = () => page.evaluate(() => { const c = window.__gsfpv?.course; return c ? { id: c.track?.id ?? null, gates: c.gates, open: !!c.editor?.open, flying: !!c.editor?.flying, box: !!c.box?.(), problem: c.problem } : null; });
    /**
     * Opens the dialog and builds until a course other than `was` is there, at most 3 times. The generator of 79a57eff may search
     * for a minute or find no room (lane m92-gen); then the pilot closes its box by the mouse and tries again, and the trail holds that too.
     */
    const generate = async (was, open) => {
        let ok = true, tries = 0;
        for (; tries < 3; tries++) {
            const t0 = Date.now();
            ok = (await open()) && ok;
            const t1 = Date.now();
            ok = (await click('[data-action="gen-build"]')) && ok;
            const t2 = Date.now();
            await wait((w) => { const c = window.__gsfpv?.course; return !!c && ((c.gates > 0 && `${c.track?.id}/${c.gates}` !== w && !c.box?.()) || c.box?.()?.kind === 'noRoom'); }, 100000, was);
            const c = await course();
            log(`  try ${tries + 1}: the dialog ${t1 - t0} ms, Build ${t2 - t1} ms, the course ${Date.now() - t2} ms`, c.problem ?? '');
            if (!c.box && c.gates > 0 && sig(c) !== was) return { ok, tries: tries + 1, ...c };
            await click('[data-action="gen-noroom-x"], [data-action="gen-progress-cancel"]', 3000);
        }
        return { ok: false, tries, ...(await course()) };
    };
    const sig = (c) => (c ? `${c.id}/${c.gates}` : '');

    // 1 the picker, the scan's card, the keyboard, the flight
    await page.goto(`${ORIGIN}/en/fly/${res.render ? '' : '?render=off'}`, { waitUntil: 'load', timeout: 60000 });
    await click('[data-action="consent-decline"]', 15000);
    await click('.level-answer', 15000);
    const card = await click(`.scene-card[data-scene="${SCENE}"]`, 20000);
    if (!card) throw new Error('the picker could not be used: no scan was opened');
    const ready = await wait(() => ['ready', 'error'].includes(window.__gsfpv?.status), 90000);
    if (await page.waitForSelector('[data-action=radio-keyboard]', { timeout: 6000 }).then(() => true, () => false)) await click('[data-action=radio-keyboard]');
    await wait(() => !document.querySelector('.screen.radio') && !!window.__gsfpv?.session?.collision && !!window.__gsfpv?.course, 60000);
    step('path.open', card && ready, { status: await page.evaluate(() => window.__gsfpv?.status) });
    // the How to fly card takes every key while it is up: its Start flying is the pilot's press before the flight (review, finding 1)
    if (await page.waitForSelector('[data-action="htf-start"]', { timeout: 4000 }).then(() => true, () => false)) await click('[data-action="htf-start"]');
    await page.mouse.click(W / 2, 520);
    await sleep(500);
    const from = await page.evaluate(() => Array.from(window.__gsfpv.session.runner.sim.s.slice(0, 3)));
    const flown = Date.now();
    await page.keyboard.press('Space');
    let to = from, far = 0;
    // up once, then a round near the start: 25 m above the scan the generator finds no room and searches for minutes
    for (let i = 0; Date.now() - flown < FLY_S * 1000; i++) {
        const k = i === 0 ? 'Space' : ['KeyW', 'KeyD', 'KeyS', 'KeyA'][i % 4];
        await page.keyboard.down(k);
        await sleep(700);
        await page.keyboard.up(k);
        await sleep(150);
        to = await page.evaluate(() => Array.from(window.__gsfpv.session.runner.sim.s.slice(0, 3)));
        far = Math.max(far, Math.hypot(...to.map((v, j) => v - from[j])));
    }
    step('path.fly', far > 0.3, { from, to, farthestM: far, seconds: FLY_S });

    // 2 back to the start (key R), key P, Generate in the menu, other distances
    await page.keyboard.press('KeyR');
    await sleep(800);
    const c1 = await generate('', async () => {
        // its drone card holds a page without a graphics card for seconds; on another try the menu may be up already
        if (!(await page.locator('.pause-menu').count())) await page.keyboard.press('KeyP');
        await page.waitForSelector('.pause-menu', { timeout: 45000 }).catch(() => null);
        const opened = await menuRow('[data-action="pause.course"]');
        const gaps = page.locator('[data-testid=gen-dialog] input[type=number]');
        if (await gaps.count()) { await gaps.nth(0).fill(String(GAPS[0])); await gaps.nth(1).fill(String(GAPS[1])); }
        return opened;
    });
    step('path.generateFromMenu', c1.ok, c1);

    // 3 Shift+G, another level
    await sleep(800);
    const c2 = await generate(sig(c1), async () => {
        await page.keyboard.press('Shift+KeyG');
        return click('[data-action="gen-level-beginner"]');
    });
    step('path.shiftG', c2.ok, c2);

    // 4 the editor, a generated course added in it
    await page.keyboard.press('Shift+KeyB');
    const opened = await wait(() => !!window.__gsfpv?.course?.editor?.open, 20000);
    await sleep(800);
    const c3 = await generate(sig(c2), async () => {
        await click('.ce-topbar [data-top="course"]');
        await click('.ce-menu [data-item="generate"]');
        // the editor asks before a step that may drop a course not saved; the answer is the pilot's own press
        if (await page.waitForSelector('.life-ask [data-ask="yes"]', { timeout: 2500 }).then(() => true, () => false)) await click('.life-ask [data-ask="yes"]');
        return click('[data-action="gen-where-add"]');
    });
    step('path.editorAdd', opened && c3.ok && c3.gates > c2.gates, c3);
    await wait(() => !!window.__gsfpv?.course?.editor?.open, 10000);

    // 5 the start gate, dragged by its arrow
    await page.keyboard.press('Home');
    await sleep(1500);
    const g0 = await page.evaluate(() => window.__gsfpvEditView?.()?.gates?.[0] ?? null);
    if (g0 && g0[2] > 0) { await page.mouse.click(g0[0], g0[1]); await sleep(900); }
    // the handle nearest the gate, ring by ring: a scan of the whole picture takes a minute
    const grip = await page.evaluate(([w, h, cx, cy]) => {
        const end = performance.now() + 12000;
        for (let r = 0; r < 400 && performance.now() < end; r += 8) for (let a = 0; a < Math.max(1, r); a += 8) {
            const u = (a / Math.max(1, r)) * 2 * Math.PI, x = Math.round(cx + r * Math.cos(u)), y = Math.round(cy + r * Math.sin(u));
            if (x < 20 || x > w - 20 || y < 80 || y > h - 20 || document.elementFromPoint(x, y)?.tagName !== 'CANVAS') continue;
            const hit = window.__gsfpvEditHit?.(x, y);
            if (hit && hit[0] === 'move') return [x, y, hit[1]];
        }
        return null;
    }, [W, H, g0?.[0] ?? W / 2, g0?.[1] ?? H / 2]);
    const pose0 = await page.evaluate(() => window.__gsfpv?.course?.editor?.pose?.pos ?? null);
    if (grip) {
        await page.mouse.move(grip[0], grip[1]);
        await page.mouse.down();
        // every step redraws the course's path, 1 to 5 seconds on 79a57eff with 13 gates
        await page.mouse.move(grip[0] + 30, grip[1] - 10, { steps: 2 });
        await page.mouse.move(grip[0] + 70, grip[1] - 25, { steps: 2 });
        await page.mouse.up();
        await sleep(900);
    }
    const pose1 = await page.evaluate(() => ({ at: window.__gsfpv?.course?.editor?.pose?.pos ?? null, selected: window.__gsfpv?.course?.editor?.selected ?? null }));
    step('path.moveStart', pose1.selected === 0 && !!pose0 && !!pose1.at && Math.hypot(...pose0.map((v, i) => v - pose1.at[i])) > 0.05, { grip, from: pose0, to: pose1 });

    // 6 Fly the course
    if (await page.locator('.ce-warnbar button').first().isVisible().catch(() => false)) await click('.ce-warnbar button');
    const f = await click('.ce-topbar [data-top="fly"]');
    const flying = await wait(() => !!window.__gsfpv?.course?.editor?.flying, 8000);
    await page.keyboard.down('KeyW');
    await sleep(1200);
    await page.keyboard.up('KeyW');
    step('path.flyCourse', f && flying, await course());

    // 7 the report form: typed letters, an e-mail, the box, Send
    const form = await click('[data-action="open-feedback"]');
    await click('[data-testid="fb-message"]');
    await page.keyboard.type(TEXT, { delay: 15 });
    await click('[data-testid="fb-contact"]');
    await page.keyboard.type(EMAIL, { delay: 15 });
    const typed = await page.evaluate(() => [document.querySelector('[data-testid=fb-message]')?.value, document.querySelector('[data-testid=fb-contact]')?.value]);
    await click('[data-testid="fb-consent"]');
    if (res.render) await click('[data-testid="fb-picture"]');
    const listed = await page.locator('[data-testid=fb-diag-list] li').count();
    const frames = await page.evaluate(() => window.__frames);
    await click('[data-action="feedback-send"]');
    const sent = await page.waitForSelector('[data-testid=fb-done-id]', { timeout: 15000 }).then(() => true, () => false);
    step('path.report', form && sent && listed === 9 && typed[0] === TEXT && typed[1] === EMAIL, { sent, listed, wireBytes: posted, message: await page.locator('[data-testid=fb-status]').first().textContent().catch(() => null) });

    // 8 what the API stored
    const dir = join(DATA, 'reports');
    if (!sent) throw new Error('the report was not sent: nothing to read');
    const file = readdirSync(dir).find((n) => n.endsWith('.json'));
    const raw = readFileSync(join(dir, file), 'utf8');
    const stored = JSON.parse(raw);
    const d = stored.diagnostics;
    writeFileSync(join(TEMP, `report-${PORT}.json`), raw);
    writeFileSync(join(TEMP, `report-${PORT}.txt`), readReport(stored, { poses: true }));
    const events = d.trail?.events ?? [];
    const is = (k, n, more = () => true) => (e) => e.k === k && (n instanceof RegExp ? n.test(e.n) : e.n === n) && more(e.d ?? {});
    const ORDER = [
        ['page opened', is('page', 'open'), false],
        ['the card pressed', is('button', /./, (x) => x.scene === SCENE && x.by === 'pointer'), false],
        ['the scene opened', is('scene', 'opened', (x) => x.id === SCENE)],
        ['armed', is('fly', 'armed')],
        ['flying keys', is('press', 'flying keys')],
        ['key P', is('key', /pause/)],
        ['the menu opened', is('dialog', /./, (x) => x.opened)],
        ['Generate in the menu', is('button', 'pause.course')],
        ['the dialog opened', is('dialog', 'gen-dialog', (x) => x.opened)],
        ['Build pressed', is('button', 'gen-build')],
        ['its settings', is('dialog', 'gen-dialog', (x) => x.closed && GAPS.every((g) => JSON.stringify(x.set).includes(`"${g}"`)))],
        ['the course asked', is('course', 'asked', (x) => x.gaps?.minM === GAPS[0] && x.gaps?.maxM === GAPS[1])],
        ['key Shift+G', is('key', 'course.generate')],
        ['the level pressed', is('button', 'gen-level-beginner')],
        ['asked again', is('course', 'asked', (x) => x.level === 'beginner')],
        ['the course on screen', is('course', 'on screen', (x) => x.gates > 0 && Array.isArray(x.start?.pos) && x.bounds?.length === 2 && !!x.source && !!x.id)],
        ['key Shift+B', is('key', 'course.edit')],
        ['the editor opened', is('editor', 'opened', (x) => x.gates > 0)],
        ['Generate in the editor', is('button', 'generate')],
        ['Add here pressed', is('button', 'gen-where-add')],
        ['Build in the editor', is('button', 'gen-build')],
        ['the start moved', is('editor', 'changed.drag', (x) => x.changed?.[0]?.gate === 0 && !!x.changed[0].from && !!x.changed[0].to)],
        ['Fly pressed', is('button', 'editor.fly')],
        ['the editor flies', is('editor', 'mode.fly')],
        ['the form opened', is('button', 'open-feedback')],
        ['the text field', is('field', 'fb-message', (x) => x.characters === TEXT.length && x.keys === TEXT.length && !x.takenByThePage)],
        ['the e-mail field', is('field', 'fb-contact', (x) => x.characters === EMAIL.length)],
        ['Send pressed', is('button', 'feedback-send')]
    ];
    let at = -1;
    const missing = [], noPlace = [];
    for (const [name, ok, place = true] of ORDER) {
        const i = events.findIndex((e, n) => n > at && ok(e));
        if (i < 0) { missing.push(name); continue; }
        if (place && !events[i].at) noPlace.push(name);
        at = i;
    }
    step('trail.steps', missing.length === 0, { wanted: ORDER.length, missing, events: events.length });
    step('trail.places', events.length > 0 && noPlace.length === 0, { noPlace });
    const lines = events.filter((e) => e.k === 'line');
    step('trail.lines', lines.some((e) => e.n.startsWith('course.') && e.d.text) && lines.length > 5, { lines: lines.length, last: lines.slice(-3).map((e) => e.d.text) });
    const poses = d.trail?.poses ?? [];
    step('trail.poses', poses.length >= 30 && poses.every((p, i) => i === 0 || p[0] - poses[i - 1][0] >= 700), { poses: poses.length });
    step('trail.endState', d.screen?.dialogs?.some((x) => x.name === 'feedback') === true && !!d.course?.now?.id, { dialogs: d.screen?.dialogs?.map((x) => x.name), course: d.course?.now?.id });
    // privacy: the whole stored file, also piece by piece of the text
    const inside = [TEXT, EMAIL, 'pilot.nobody', 'example.org', 'wasps', 'quagga', 'swarmed'].filter((s) => raw.includes(s));
    step('privacy', inside.length === 0, { inside });
    const cost = d.trail ? { ms: d.trail.costMs, worstMs: d.trail.worstMs, frames, msPerFrame: Math.round((d.trail.costMs / Math.max(1, frames)) * 10000) / 10000 } : null;
    step('trail.cost', !!cost && cost.msPerFrame < 0.1 && cost.worstMs < 16, cost);
    step('size', posted[0] < 480 * 1024, { storedBytes: raw.length, wireBytes: posted[0], gzipOfTrail: gzipSync(JSON.stringify(d.trail ?? null)).length, trailBytes: JSON.stringify(d.trail ?? null).length });
    res.pageErrors = res.errors.length;
} catch (e) {
    res.error = String(e?.stack ?? e).slice(0, 600);
    fails.push('error');
} finally {
    await browser?.close().catch(() => null);
}
finish();
