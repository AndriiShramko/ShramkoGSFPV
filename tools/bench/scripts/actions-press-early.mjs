// Lane fix-early-keys (train 6): every pilot action that needs the scene's course list or a course that is on its way,
// pressed EARLY on purpose: is it done (or answered with a line and then done), never dropped, never a random course in
// place of the asked one? The release's live checks failed by chance when a press came before the list (gap-gen-accept
// step 3 'dialog false', step 5 'adopt false', editor-bar-overlap, p-save-msg-accept 'Warnings: 3').
// Each case is one fresh page of the link course (course=COURSE). Two moments to press at:
//   list  the scene's list /api/tracks?scene= is held until LIST_DELAY_MS after the press (the page knows no course yet)
//   load  the list answers at once, the link course's file /api/tracks/<id>/v<n> is held COURSE_DELAY_MS (the page is busy
//         loading it); the press is made as soon as that file is asked
// Cases (CASES, comma list; default all):
//   gen-key-list, gen-key-load    key Shift+G: the 'Generate a course' dialog opens
//   gen-ctrl-load                 key Ctrl+Shift+G (the same action): the dialog opens
//   gen-menu-load                 Esc, the pause menu's 'Generate a course': the dialog opens
//   adopt-list, adopt-load        a room's course (course.adopt, as app/builtin/rooms.ts hands it: seed 4242 pro wide):
//                                 the host's course is laid and stays (not the link course)
//   toggle-list                   key Shift+T: the link course is laid, no random course before it
//   load-list                     the pause menu's 'Fly the course saved for this scene': it takes the press, the link
//                                 course (row 0) is laid
//   list-list                     the pause menu's 'Courses of this scene': it takes the press, the list panel opens
//   edit-list                     key Shift+B (lane fix-overlap-open): the editor opens on the link course
// A press whose result is not there 1 s later must have been answered: a new line in the messages (.msg-text) or the
// course's progress box (a course being made: gen-progress) within 2.5 s. A menu item is scrolled into view, then clicked
// at its centre (item.hit: what was under the pointer). env: MOCK=<dir with list.json, course-v1.json> (a local build has no API), LIST_DELAY_MS=8000,
// COURSE_DELAY_MS=8000, WAIT_MS=60000, COURSE=d752c7bd-ca576231, PAGE_LANG=en, CASES. The page's language is never read from LANG:
// a login shell sets it to its locale (en_US.UTF-8), and the release of car 19 measured the site's 404 page ten times.
// A page that is not the simulator ends the run at once ('not the simulator'), and `measured` counts the presses really made.
// Read-only: every request but GET, HEAD and OPTIONS is aborted. usage: node actions-press-early.mjs <site> <out.json>.
// One JSON verdict on stdout; exit 1 on a FAIL.
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { pickBrowser } from '../src/chrome.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const [site, outPath] = process.argv.slice(2);
if (!site || !outPath) {
    console.error('usage: actions-press-early.mjs <site> <out.json>');
    process.exit(2);
}
const env = process.env;
const COURSE = env.COURSE || 'd752c7bd-ca576231';
const SCENE = COURSE.split('-')[0];
const MOCK = env.MOCK || '';
const LIST_DELAY_MS = Number(env.LIST_DELAY_MS || 8000);
const COURSE_DELAY_MS = Number(env.COURSE_DELAY_MS || 8000);
const WAIT_MS = Number(env.WAIT_MS || 60000);
const PAGE_LANG = env.PAGE_LANG || 'en';
if (!['en', 'es', 'pl', 'ru'].includes(PAGE_LANG)) {
    console.error(`actions-press-early: PAGE_LANG ${PAGE_LANG} is no language of the site (en, es, pl, ru)`);
    process.exit(2);
}
const ALL = ['gen-key-list', 'gen-key-load', 'gen-ctrl-load', 'gen-menu-load', 'adopt-list', 'adopt-load', 'toggle-list', 'load-list', 'list-list', 'edit-list'];
const CASES = env.CASES ? env.CASES.split(',') : ALL;
const HOST = { seed: 4242, level: 'pro', spread: 'wide', anyQuality: false };
const W = 1536, H = 730;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const fx = MOCK ? { list: readFileSync(join(MOCK, 'list.json'), 'utf8'), course: readFileSync(join(MOCK, 'course-v1.json'), 'utf8') } : null;

const STATE = `(() => {
    const g = window.__gsfpv || {}; const c = g.course || null;
    const vis = (e) => !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
    return { status: g.status ?? null, hook: !!c, serverTracks: c ? c.serverTracks : null, track: c && c.track ? c.track.id : null,
        source: c ? c.source : null, request: c && c.request ? { seed: c.request.seed, level: c.request.level, spread: c.request.spread, anyQuality: c.request.anyQuality } : null,
        dialog: vis(document.querySelector('[data-testid=gen-dialog]')), open: !!(c && c.editor && c.editor.open),
        listPanel: vis(document.querySelector('.course-list')) || vis(document.querySelector('[data-testid=course-list]')),
        pressWait: c ? c.pressWait ?? null : null, box: vis(document.querySelector('[data-testid=gen-progress]'))
            // integration car 19 (review minor 1): the walls box answers too where the scene's walls are made in the page;
            // an empty bake-status has a rect, so it counts only with text
            || (vis(document.querySelector('[data-testid=bake-status]')) && !!(document.querySelector('[data-testid=bake-status]').textContent || '').trim())
            || vis(document.querySelector('[data-testid=walls-busy]')),
        // what the boxes say of their progress: while it changes the page is at work on the press
        progress: ['gen-progress', 'bake-status', 'walls-note'].map((id) => document.querySelector('[data-testid=' + id + ']')).filter(vis).map((e) => (e.textContent || '').trim()).join(' | ').slice(0, 300),
        lines: [...document.querySelectorAll('.msg-stack .msg-text')].map((e) => (e.textContent || '').trim().slice(0, 120)) };
})()`;

/** what the case wants to see, from one state read */
const DONE = {
    gen: (s) => s.dialog,
    adopt: (s) => !!s.request && s.request.seed === HOST.seed && s.request.level === HOST.level && s.request.spread === HOST.spread && !!s.track && s.track !== COURSE,
    toggle: (s) => s.track === COURSE,
    load: (s) => s.track === COURSE,
    list: (s) => s.listPanel,
    edit: (s) => s.open && s.track === COURSE
};

const res = { site, course: COURSE, mock: !!MOCK, listDelayMs: LIST_DELAY_MS, courseDelayMs: COURSE_DELAY_MS, date: new Date().toISOString(), cases: [], blocked: [], log: [] };
const pick = pickBrowser({ expected: chromium.executablePath() });
const browser = await chromium.launch({ ...pick.launch, headless: true });

async function runCase(name) {
    const [what, , when] = name.match(/^([a-z]+)(-[a-z]+)?-(list|load)$/).slice(1);
    const r = { name, timeline: [] };
    const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1.25 });
    const t00 = Date.now();
    let courseAsked = false;
    let markPressed = () => undefined;
    /** the time of the press; also resolved when the case ends without one, so that no answer is held for ever */
    const pressed = new Promise((resolve) => { markPressed = () => resolve(Date.now()); });
    await ctx.route('**/*', async (route) => {
        const q = route.request(); const u = q.url();
        if (!['GET', 'HEAD', 'OPTIONS'].includes(q.method()) || /google-analytics|googletagmanager|doubleclick/.test(u)) {
            res.blocked.push(`${q.method()} ${u.slice(0, 120)}`);
            return route.abort();
        }
        if (/\/api\/tracks\?scene=/.test(u)) {
            r.listAskedMs ??= Date.now() - t00;
            if (when === 'list') await sleep(Math.max(0, (await pressed) + LIST_DELAY_MS - Date.now()));
            r.listAnsweredMs ??= Date.now() - t00;
            if (fx) return route.fulfill({ status: 200, contentType: 'application/json', body: fx.list }).catch(() => null);
            return route.continue().catch(() => null);
        }
        if (u.includes(`/api/tracks/${COURSE}/v`)) {
            courseAsked = true;
            r.courseAskedMs ??= Date.now() - t00;
            if (when === 'load') await sleep(COURSE_DELAY_MS);
            if (fx) return route.fulfill({ status: 200, contentType: 'application/json', body: fx.course }).catch(() => null);
            return route.continue().catch(() => null);
        }
        return route.continue().catch(() => null);
    });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => res.log.push(`${name} pageerror: ${e.message}`.slice(0, 300)));
    const cdp = await ctx.newCDPSession(page);
    const key = (type, code, k, vk, mods) => cdp.send('Input.dispatchKeyEvent', { type, code, key: k, windowsVirtualKeyCode: vk, modifiers: mods, ...(type === 'keyDown' ? { text: k, unmodifiedText: k } : {}) });
    /** a key with Shift (8) and maybe Ctrl (2), as a person presses it */
    const chord = async (code, k, vk, ctrl) => {
        const mods = 8 + (ctrl ? 2 : 0);
        if (ctrl) await key('rawKeyDown', 'ControlLeft', 'Control', 17, 2);
        await key('rawKeyDown', 'ShiftLeft', 'Shift', 16, mods);
        await key('keyDown', code, k, vk, mods);
        await sleep(60);
        await key('keyUp', code, k, vk, mods);
        await key('keyUp', 'ShiftLeft', 'Shift', 16, ctrl ? 2 : 0);
        if (ctrl) await key('keyUp', 'ControlLeft', 'Control', 17, 0);
    };
    /** the mouse on the menu item's centre; what is under the pointer there and whether the menu closed are kept */
    const clickItem = async (b) => {
        await b.first().scrollIntoViewIfNeeded({ timeout: 3000 }).catch(() => null);
        const bb = await b.first().boundingBox();
        r.item.box = bb && [Math.round(bb.x), Math.round(bb.y), Math.round(bb.width), Math.round(bb.height)];
        if (!bb) return;
        const x = bb.x + bb.width / 2, y = bb.y + bb.height / 2;
        r.item.hit = await page.evaluate(([px, py]) => { const e = document.elementFromPoint(px, py); const a = e && e.closest('[data-action]'); return a ? a.getAttribute('data-action') : e ? `${e.tagName}.${e.className}` : null; }, [x, y]);
        await page.mouse.click(x, y);
        await sleep(150);
        r.item.menuAfter = await page.evaluate(() => !!document.querySelector('.pause-menu'));
    };
    try {
        const url = `${site}/${PAGE_LANG}/fly/?scene=${SCENE}&nowarn=1&render=off&set.input.howToFly=false&course=${COURSE}`;
        await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 120000 });
        // the simulator's own hook: a page without it (the site's 404 page answers 200) has nothing to measure
        if (!(await page.waitForFunction(() => !!window.__gsfpv, null, { timeout: 60000 }).then(() => true, () => false))) {
            r.notSimulator = true;
            throw new Error(`not the simulator: ${url} (title '${await page.title().catch(() => '')}')`);
        }
        let st = null;
        while (Date.now() - t00 < 300000) { st = await page.evaluate(() => window.__gsfpv?.status ?? null); if (st === 'ready' || st === 'error') break; await sleep(250); }
        r.readyMs = Date.now() - t00;
        if (st !== 'ready') throw new Error(`page status ${st}`);
        const radio = page.locator('.screen.radio [data-action="radio-keyboard"]');
        if (await radio.count()) { await radio.first().click({ timeout: 5000 }).catch(() => null); await sleep(600); }
        await page.mouse.click(W / 2, H * 0.6);
        await sleep(300);
        if (when === 'load') {
            // the press comes while the link course's file is on its way (the page is busy with it)
            const t1 = Date.now();
            while (!courseAsked && Date.now() - t1 < 240000) await sleep(100); // the scan is still loading: waited for, not judged
            if (!courseAsked) throw new Error('the link course was never asked');
            await sleep(300);
        }
        const before = await page.evaluate(STATE);
        r.atPress = { ...before, lines: undefined, progress: undefined };
        r.pressMs = Date.now() - t00;
        markPressed();
        if (what === 'gen' && name.includes('menu')) {
            await page.keyboard.press('Escape');
            await page.waitForSelector('.pause-menu', { timeout: 8000 });
            const b = page.locator('.pause-menu [data-action="pause.course"]');
            r.item = { found: (await b.count()) > 0, enabled: (await b.count()) > 0 && (await b.first().isEnabled()) };
            if (r.item.found) await clickItem(b);
        } else if (what === 'gen') await chord('KeyG', 'G', 71, name.includes('ctrl'));
        else if (what === 'toggle') await chord('KeyT', 'T', 84, false);
        else if (what === 'edit') await chord('KeyB', 'B', 66, false);
        else if (what === 'adopt') {
            r.adoptHook = await page.evaluate((h) => { const c = window.__gsfpv.course; if (!c || !c.adopt) return false; c.adopt({ seed: h.seed, request: { ...h } }); return true; }, HOST);
        } else {
            await page.keyboard.press('Escape');
            await page.waitForSelector('.pause-menu', { timeout: 8000 });
            const id = what === 'load' ? 'pause.course.load' : 'pause.course.list';
            const more = page.locator('.pause-menu [data-action="menu-more"]');
            let b = page.locator(`.pause-menu [data-action="${id}"]`);
            if ((await b.count()) && !(await b.first().isVisible()) && (await more.count())) { await more.first().click(); await sleep(300); b = page.locator(`.pause-menu [data-action="${id}"]`); }
            r.item = { found: (await b.count()) > 0, enabled: (await b.count()) > 0 && (await b.first().isEnabled()) };
            if (r.item.found) await clickItem(b);
        }
        const tp = Date.now();
        const seen = new Set(before.lines);
        let m = null, last = '', wrong = null;
        // WAIT_MS counts from the press or from the last progress the page showed: a scene without ready walls makes them in the page
        // behind its progress box, and how long that takes is the machine's; a box that stands still, or 240 s in all, is a FAIL
        let alive = tp, progress = before.progress;
        while (Date.now() - alive < WAIT_MS && Date.now() - tp < Math.max(WAIT_MS, 240000)) {
            m = await page.evaluate(STATE);
            const ms = Date.now() - tp;
            if (m.progress && m.progress !== progress) { alive = Date.now(); progress = m.progress; r.lastProgressMs = ms; }
            m.progress = undefined;
            const fresh = m.lines.filter((l) => !seen.has(l));
            if (fresh.length && r.lineMs === undefined) { r.lineMs = ms; r.line = fresh[0]; }
            if (m.box && r.boxMs === undefined) r.boxMs = ms;
            for (const l of m.lines) seen.add(l);
            // a random course in place of the asked one (toggle, load, edit: the link course is the asked one)
            if (['toggle', 'load', 'edit'].includes(what) && m.track && m.track !== COURSE && !wrong) wrong = m.track;
            if (what === 'adopt' && m.track === COURSE && !wrong) wrong = m.track;
            const sig = JSON.stringify({ ...m, lines: m.lines.length });
            if (sig !== last) r.timeline.push({ s: Math.round(ms / 100) / 10, ...m, lines: undefined });
            last = sig;
            if (DONE[what](m)) { r.doneMs ??= ms; if (ms - r.doneMs >= (what === 'adopt' ? 4000 : 0)) break; } else r.doneMs = undefined;
            await sleep(250);
        }
        r.final = { ...m, lines: m?.lines.slice(-3) };
        const done = !!m && DONE[what](m);
        const answered = r.doneMs !== undefined && r.doneMs <= 1000 || (r.lineMs !== undefined && r.lineMs <= 2500) || (r.boxMs !== undefined && r.boxMs <= 2500);
        r.ok = done && !wrong && answered;
        if (!r.ok) r.why = !done ? `not done in ${Date.now() - tp} ms, the last ${Date.now() - alive} ms without progress${r.item && !r.item.enabled ? ' (menu item disabled)' : ''}` : wrong ? `wrong course ${wrong} laid` : 'no line while it waited';
        if (wrong) r.wrong = wrong;
    } catch (e) {
        r.ok = false;
        r.why = String(e && e.message || e).slice(0, 200);
    }
    markPressed();
    await ctx.close();
    return r;
}

try {
    for (const c of CASES) {
        if (!ALL.includes(c)) { res.cases.push({ name: c, ok: false, why: 'unknown case' }); continue; }
        const r = await runCase(c);
        res.cases.push(r);
        mkdirSync(dirname(outPath), { recursive: true });
        writeFileSync(outPath, JSON.stringify(res, null, 1));
        if (r.notSimulator) break;
    }
} finally {
    await browser.close();
}
res.measured = `${res.cases.filter((c) => c.atPress).length} of ${CASES.length}`;
res.ok = res.cases.length === CASES.length && res.cases.every((c) => c.ok);
res.summary = res.cases.map((c) => `${c.name}: ${c.ok ? 'PASS' : 'FAIL ' + c.why} (ready ${c.readyMs ?? '-'} ms; press ${c.pressMs ?? '-'} ms; at press serverTracks ${c.atPress?.serverTracks ?? '-'} track ${c.atPress?.track ?? '-'}; line ${c.lineMs ?? '-'} ms; done ${c.doneMs ?? '-'} ms; final track ${c.final?.track ?? '-'})`);
mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, JSON.stringify(res, null, 1).replace(/[\u0080-￿]/g, (ch) => `\\u${ch.charCodeAt(0).toString(16).padStart(4, '0')}`));
console.log(JSON.stringify({ ok: res.ok, site, measured: res.measured, blocked: res.blocked.length, summary: res.summary }));
process.exit(res.ok ? 0 : 1);
