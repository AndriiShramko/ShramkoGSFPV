// Lane m93-fix, the repair after its review: what ONE press of the system's own Escape does while the mouse may be captured. These
// are the k cases of m93-fix-accept.mjs (it hands over its check() and its addresses). Two things are different here from the other
// cases, and both matter:
//  - the keys and the mouse are the system's (xdotool on an X display: xvfb-run and openbox). Chrome keeps the Escape that frees a
//    captured mouse for itself; Playwright's keys go to the page past the browser and never show that;
//  - Chrome is started plainly and spoken to over its DevTools address, without Playwright: Playwright tells every page that it has
//    the focus, so a press of Alt+Tab could not be told from an Escape.
// Every case has a Chrome and a profile of its own.
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const x = (...a) => execFileSync('xdotool', a.map(String), { encoding: 'utf8' }).trim();
const key = (...k) => x('key', '--clearmodifiers', ...k);

/** in the page before its own code: the Escapes it hears, where its view lies on the screen, a making made slow or refused */
function before(slow) {
    window.__slow = slow;
    window.__refuse = null;
    window.__esc = 0;
    window.__repeats = 0;
    // what happened, for a step that fails: the captures asked for and answered, Escape, the pause menu
    const log = (window.__log = []);
    const say = (...a) => { log.push([Math.round(performance.now()), ...a].join(' ')); };
    const ask = Element.prototype.requestPointerLock;
    Element.prototype.requestPointerLock = function (o) {
        say('ask', o ? 'raw' : 'plain', navigator.userActivation.isActive ? 'active' : 'inactive');
        const p = ask.call(this, o);
        p?.then(() => say('granted'), (e) => say('refused', e.name, e.message));
        return p;
    };
    const exit = Document.prototype.exitPointerLock;
    Document.prototype.exitPointerLock = function () { say('let go'); return exit.call(this); };
    document.addEventListener('pointerlockchange', () => say(document.pointerLockElement ? 'captured' : 'free'));
    for (const t of ['keydown', 'keyup']) addEventListener(t, (e) => { if (e.code === 'Escape' && !e.repeat) say(t, e.isTrusted ? 'system' : 'page'); }, true);
    let menu = false;
    new MutationObserver(() => { const m = !!document.querySelector('.pause-menu'); if (m !== menu) say((menu = m) ? 'menu open' : 'menu gone'); }).observe(document, { childList: true, subtree: true });
    addEventListener('keydown', (e) => { if (e.code === 'Escape' && e.isTrusted) { if (e.repeat) window.__repeats++; else window.__esc++; } }, true);
    addEventListener('mousemove', (e) => { if (!document.pointerLockElement) window.__off = [e.screenX - e.clientX, e.screenY - e.clientY]; }, true);
    const Real = window.Worker;
    window.Worker = class extends Real {
        set onmessage(f) { this.heard = f; super.onmessage = f; }
        get onmessage() { return this.heard; }
        terminate() { this.heard = null; super.terminate(); }
        postMessage(m, transfer) {
            if (!m || m.t !== 'generate') return super.postMessage(m, transfer);
            // every worker of the press refuses, as in m93-fix-accept.mjs installRefusal
            const plan = window.__refuse;
            if (plan) plan.job ??= m.job;
            if (plan && plan.job !== m.job) window.__refuse = null;
            else if (plan) return void setTimeout(() => this.heard && this.heard({ data: { t: 'track', job: m.job, track: null, plan } }), 400);
            setTimeout(() => super.postMessage(m, transfer), window.__slow);
        }
    };
}
function look() {
    const g = window.__gsfpv || {};
    const c = g.course || {};
    const e = c.editor || {};
    const seen = (s) => [...document.querySelectorAll(s)].filter((n) => n.getClientRects().length && (!n.checkVisibility || n.checkVisibility()));
    const box = c.box ? c.box() : null;
    return {
        windows: seen('.panel, .screen, .life-ask').map((n) => n.getAttribute('data-testid') || n.className.replace('interactive', '').replace(/\s+/g, ' ').trim()),
        making: !!c.progress, box: box ? box.kind : null, course: c.source || 'none', editor: !!e.open, testFlight: !!e.flying, loading: seen('.loading').length > 0,
        sceneSwitch: (g.sceneSwitch && g.sceneSwitch.state) || null,
        paused: !!(g.session && g.session.paused), lock: !!document.pointerLockElement, says: seen('.game-hint').length > 0 ? 'pill' : /[Cc]lick to fly|[Cc]lick the view|click/i.test(seen('.hud')[0]?.innerText ?? '') ? 'ground line' : null, full: !!document.fullscreenElement,
        focus: document.hasFocus(), escHeard: window.__esc, repeats: window.__repeats
    };
}

class Chrome {
    static async start(executable, url, slow, errors) {
        const c = new Chrome();
        const dir = mkdtempSync(join(process.env.TEMP_DIR ?? tmpdir(), 'k-chrome-'));
        c.child = spawn(executable, [`--user-data-dir=${dir}`, '--remote-debugging-port=0', '--no-first-run', '--no-default-browser-check', '--test-type', '--window-position=0,0', '--window-size=1536,860',
            '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-gpu-vsync', ...(process.env.CI ? ['--no-sandbox'] : []), 'about:blank'], { stdio: 'ignore' });
        const at = join(dir, 'DevToolsActivePort');
        for (let i = 0; i < 100 && !existsSync(at); i++) await sleep(200);
        await sleep(300);
        c.port = Number(readFileSync(at, 'utf8').split('\n')[0]);
        let target = null;
        for (let i = 0; i < 50 && !target; i++) { target = (await c.json('list')).find((t) => t.type === 'page'); if (!target) await sleep(200); }
        c.ws = new WebSocket(target.webSocketDebuggerUrl);
        await new Promise((ok, no) => { c.ws.onopen = ok; c.ws.onerror = () => no(new Error('no DevTools')); });
        c.n = 0;
        c.wait = new Map();
        c.ws.onmessage = (m) => {
            const d = JSON.parse(m.data);
            if (d.id) { c.wait.get(d.id)?.(d); c.wait.delete(d.id); } else if (d.method === 'Runtime.exceptionThrown') errors.push(`keys: ${String(d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text).slice(0, 200)}`);
        };
        await c.send('Runtime.enable');
        await c.send('Page.enable');
        await c.send('Page.addScriptToEvaluateOnNewDocument', { source: `(${before})(${slow})` });
        await c.go(url);
        return c;
    }
    json(what, method = 'GET') { return fetch(`http://127.0.0.1:${this.port}/json/${what}`, { method }).then((r) => r.json()); }
    send(method, params = {}) {
        const id = ++this.n;
        return new Promise((ok, no) => {
            const late = setTimeout(() => no(new Error(`${method}: no answer`)), 60000);
            this.wait.set(id, (d) => { clearTimeout(late); if (d.error) no(new Error(`${method}: ${d.error.message}`)); else ok(d.result); });
            this.ws.send(JSON.stringify({ id, method, params }));
        });
    }
    async eval(f, ...args) {
        const r = await this.send('Runtime.evaluate', { expression: `(${f})(...${JSON.stringify(args)})`, awaitPromise: true, returnByValue: true });
        if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
        return r.result.value;
    }
    look() { return this.eval(look); }
    async until(ms, ok) {
        const end = Date.now() + ms;
        for (;;) {
            const s = await this.look();
            if (ok(s) || Date.now() > end) return s;
            await sleep(100);
        }
    }
    /** the flight page, ready to fly: its walls are in */
    async go(url) {
        await this.send('Page.navigate', { url });
        const end = Date.now() + 150000;
        const ready = () => { const g = window.__gsfpv; document.querySelector('.screen.radio [data-action=radio-keyboard]')?.click(); document.querySelector('[data-action=gpu-hint-never]')?.click(); return !!(g && g.status === 'ready' && g.session && g.session.baseCollision && g.course && g.course.generateDialog && !document.querySelector('.screen.radio')); };
        while (!(await this.eval(ready).catch(() => false))) { if (Date.now() > end) throw new Error('the flight page did not get ready'); await sleep(200); }
        await sleep(500);
    }
    /** a click of the system in the scene: the mouse is captured */
    async capture() {
        for (let i = 0; i < 5; i++) {
            x('mousemove', 700, 560); await sleep(150); x('mousemove', 704, 564); await sleep(150);
            x('click', 1);
            if ((await this.until(1500, (s) => s.lock)).lock) return true;
            await sleep(700); // Chrome refuses a capture too soon after an Escape
        }
        return false;
    }
    /** a click of the system on an element */
    async click(sel) {
        x('mousemove', 300, 500); x('mousemove', 304, 504); await sleep(200);
        const p = await this.eval((s) => { const r = document.querySelector(s).getBoundingClientRect(); const o = window.__off || [0, 0]; return [r.left + r.width / 2 + o[0], r.top + r.height / 2 + o[1]]; }, sel);
        x('mousemove', Math.round(p[0]), Math.round(p[1])); await sleep(150);
        x('click', 1);
    }
    async close() { try { this.ws.close(); } catch { /* it is gone */ } this.child.kill(); await sleep(500); }
}

export function keyCases({ check, origin, scene, executable, errors, dist }) {
    const flight = (extra = '', o = origin()) => `${o}/en/fly/?scene=${scene()}&nowarn=1&render=off&set.input.howToFly=false&set.input.play=easy${extra}`;
    const page = async (part, o = {}) => {
        const c = await Chrome.start(executable, o.url ?? flight(), o.slow ?? 0, errors);
        if (check(part, 'a click in the scene captures the mouse', await c.capture(), await c.look())) return c;
        await c.close();
        return null;
    };
    const free = (s) => s.windows.length === 0 && !s.box && !s.paused && !s.making;
    const back = async (c, part, name) => {
        let s = await c.until(1500, (y) => y.lock);
        if (!s.lock) s = await c.until(2500, (y) => y.lock || y.says);
        const log = await c.eval(() => window.__log.slice(-14));
        check(part, `${name}: the mouse is captured again without a click, or the page says to click`, s.lock || s.says, { by: s.lock ? 'captured' : s.says ?? 'neither', ground: await c.eval(() => (document.querySelector('.hud')?.innerText ?? '').replace(/\s+/g, ' ').slice(0, 200)), log, show: 1 });
    };

    /** flight: Escape opens the menu, Escape closes it, a held Escape is one press; full screen */
    async function kfly() {
        const part = 'kfly', c = await page(part);
        if (!c) return;
        key('Escape');
        let s = await c.until(2000, (y) => y.windows.length > 0);
        await sleep(500); s = await c.look();
        check(part, 'one Escape in the flight: the mouse is free and the pause menu is open', !s.lock && s.paused && s.windows.length === 1, s);
        await sleep(1500);
        key('Escape');
        s = await c.until(2000, free);
        check(part, 'the next Escape closes the menu, the flight goes on', free(s), s);
        await back(c, part, 'after the menu');
        if (!(await c.look()).lock) await c.capture();
        await sleep(1500);
        x('keydown', 'Escape'); await sleep(1400); x('keyup', 'Escape'); await sleep(300);
        s = await c.look();
        check(part, 'an Escape held down for 1.4 s is one press: the menu is open', s.paused && s.windows.length === 1, { log: await c.eval(() => window.__log.slice(-14)), ...s });
        if (s.windows.length) { key('Escape'); await sleep(1500); }
        if (!(await c.look()).lock) await c.capture();
        key('f');
        s = await c.until(3000, (y) => y.full);
        await sleep(800); s = await c.look();
        const lockInFull = s.lock;
        if (!s.lock) await c.capture();
        key('Escape');
        await sleep(1500); s = await c.look();
        check(part, 'full screen with the captured mouse: one Escape and the pause menu is open', s.paused && s.windows.length === 1 && !s.lock, { ...s, lockKeptByF: lockInFull });
        await c.close();
    }

    /** every way a pilot starts a making in the flight */
    const making = (part, name, start) => async () => {
        const c = await page(part, { slow: 6000 });
        if (!c) return;
        await start(c);
        await c.until(20000, (s) => s.making);
        await sleep(900);
        let s = await c.look();
        if (check(part, `${name}: the making is on`, s.making, s)) {
            const was = s;
            key('Escape');
            s = await c.until(2500, free);
            check(part, `${name}: ONE Escape ends the making: no box, no menu, the flight goes on`, free(s), { captured: was.lock, heard: s.escHeard - was.escHeard, ...s });
            if (free(s)) await back(c, part, name);
            s = await c.until(14000, (y) => y.course !== 'none' || y.editor);
            check(part, `${name}: no late course, no late editor`, s.course === 'none' && !s.editor, s);
        }
        await c.close();
    };
    const kmaket = making('kmaket', 'Shift+T', async () => key('shift+t'));
    const kmakeb = making('kmakeb', 'Shift+B', async () => key('shift+b'));
    const kmakeg = making('kmakeg', "Shift+G and the dialog's Build", async (c) => { key('shift+g'); await c.until(5000, (s) => s.windows.length > 0); await sleep(400); await c.click('[data-action=gen-build]'); });

    /** a making that is let to its end; and one with another window on top meanwhile */
    async function kstand() {
        const part = 'kstand', c = await page(part, { slow: 3000 });
        if (!c) return;
        key('shift+t');
        await c.until(20000, (s) => s.making);
        await sleep(500);
        let s = await c.look();
        check(part, 'while the course is made the mouse is free for its Cancel', !s.lock && s.making, s);
        s = await c.until(90000, (y) => y.course !== 'none' && !y.making);
        check(part, 'the course stands and the flight goes on', s.course !== 'none' && free(s), s);
        await back(c, part, 'the course stands');
        await c.close();
    }
    const other = (c) => c.json('version').then(async (v) => {
        const w = new WebSocket(v.webSocketDebuggerUrl);
        await new Promise((ok) => { w.onopen = ok; });
        w.send(JSON.stringify({ id: 1, method: 'Target.createTarget', params: { url: 'about:blank', newWindow: true } }));
        await sleep(1500);
        w.close();
    });
    async function kaway() {
        const part = 'kaway', c = await page(part, { slow: 6000 });
        if (!c) return;
        await other(c); // another window takes the focus from the captured flight
        let s = await c.look();
        check(part, 'another window over the flight: the page has no focus, the pause menu waits', !s.focus && !s.lock && s.paused && s.windows.length === 1, s);
        key('alt+Tab'); await sleep(1200);
        s = await c.look();
        check(part, 'Alt+Tab leads back to it', s.focus && s.windows.length === 1, s);
        key('Escape'); await c.until(2000, free); await sleep(1200);
        if (!(await c.look()).lock) await c.capture();
        key('shift+t');
        await c.until(20000, (y) => y.making);
        await sleep(500);
        key('alt+Tab'); await sleep(1500);
        s = await c.look();
        check(part, 'Alt+Tab during a making: it goes on', !s.focus && s.making, s);
        s = await c.until(90000, (y) => y.course !== 'none' && !y.making);
        check(part, 'its course stands when the pilot comes back', s.course !== 'none', s);
        key('alt+Tab'); await sleep(1200);
        s = await c.look();
        check(part, 'back again: the course is there and the page says how to go on', s.focus && s.course !== 'none' && (s.lock || !!s.says || s.windows.length === 1), s);
        await c.close();
    }
    /** a course named by the page's address is made while the pilot flies already, the mouse captured */
    async function klink() {
        const part = 'klink';
        let c = await page(part);
        if (!c) return;
        key('shift+t');
        await c.until(90000, (y) => y.course !== 'none' && !y.making);
        await sleep(1000);
        const course = await c.eval(() => new URLSearchParams(location.search).get('course') ?? `g${window.__gsfpv.course.seed}`);
        await c.close();
        if (!check(part, 'a course has an address', !!course, { course })) return;
        const url = flight(`&course=${encodeURIComponent(course)}`);
        for (const how of ['another window', 'Escape']) {
            c = await page(part, { url, slow: 25000 });
            if (!c) return;
            const was = await c.look();
            if (check(part, `${how}: the link's course is being made while the pilot flies with a captured mouse`, was.making && was.lock && !was.paused, was)) {
                if (how === 'Escape') {
                    key('Escape');
                    let s = await c.until(2500, (y) => !y.making);
                    await sleep(600); s = await c.look();
                    check(part, 'one Escape ends the making and nothing else: no menu, he flies on, the page says to click', free(s) && !!s.says, { heard: s.escHeard - was.escHeard, ...s });
                } else {
                    await other(c);
                    const s = await c.look();
                    check(part, 'another window: the flight waits in the pause menu, the making is not thrown away', s.making && s.paused && !s.focus, s);
                }
            }
            await c.close();
        }
    }
    /** every window a key opens in the flight */
    async function kwin() {
        const part = 'kwin', c = await page(part);
        if (!c) return;
        for (const [k, sel] of [['shift+g', '.gen-dialog'], ['b', '.panel.feedback'], ['o', '.panel.settings'], ['l', '.panel.share'], ['shift+j', '.messages-panel'], ['9', '[data-testid=rooms-panel]'], ['k', '.panel.how-to-fly'], ['p', '.pause-menu']]) {
            if (!(await c.look()).lock) await c.capture();
            const had = (await c.look()).lock;
            key(k);
            for (let i = 0; i < 40 && !(await c.eval((q) => !!document.querySelector(q), sel)); i++) await sleep(100);
            await sleep(500);
            let s = await c.look();
            if (!check(part, `key ${k}: its window is open and the mouse is free for it`, had && s.windows.length === 1 && !s.lock, { had, ...s })) { if (s.windows.length) { key('Escape'); await sleep(1200); } continue; }
            key('Escape');
            s = await c.until(2000, free);
            await sleep(300); s = await c.look();
            check(part, `key ${k}: one Escape closes it and nothing else`, free(s), s);
            await back(c, part, `key ${k}`);
        }
        await c.close();
    }
    async function kedit() {
        const part = 'kedit', c = await page(part);
        if (!c) return;
        key('shift+b');
        let s = await c.until(90000, (y) => y.editor);
        await sleep(1200);
        if (check(part, 'the editor opens', s.editor, s)) {
            key('space');
            s = await c.until(8000, (y) => y.testFlight);
            check(part, 'Space: the test flight', s.testFlight, s);
            x('mousemove', 700, 560); x('click', 1); await sleep(700);
            const lock = (await c.look()).lock;
            key('Escape'); await sleep(1500);
            s = await c.look();
            check(part, 'one Escape leads from the test flight to the editor', s.editor && !s.testFlight && s.windows.length === 0, { captured: lock, ...s });
            key('Escape'); await sleep(1500);
            s = await c.look();
            check(part, 'the next Escape leaves the editor, no menu', !s.editor && s.windows.length === 0, s);
        }
        await c.close();
    }
    async function kbox() {
        const part = 'kbox', c = await page(part);
        if (!c) return;
        await c.eval(() => { window.__refuse = { ok: false, reason: 'gaps', gaps: { minM: 10, maxM: 12 }, fitSize: null, tries: [] }; });
        key('shift+t');
        let s = await c.until(30000, (y) => y.box === 'noRoom');
        await sleep(1000); s = await c.look();
        if (check(part, 'the box of no course is up and the mouse is free for it', s.box === 'noRoom' && !s.lock, s)) {
            key('Escape'); await sleep(1000);
            s = await c.look();
            check(part, 'one Escape closes the box, no menu', free(s), s);
            await sleep(700);
            key('Escape'); await sleep(1200);
            s = await c.look();
            check(part, 'the next one opens the pause menu', s.paused && s.windows.length === 1, s);
        }
        await c.close();
    }
    /** another scan being loaded over the flight */
    async function kload() {
        const part = 'kload', c = await page(part);
        if (!c) return;
        key('shift+n');
        let s = await c.until(8000, (y) => y.loading);
        await sleep(250); s = await c.look();
        if (check(part, 'the card of the next scan is up, the mouse is free for its Cancel', s.loading && !s.lock, s)) {
            key('Escape');
            s = await c.until(40000, (y) => !y.loading && y.windows.length > 0);
            check(part, 'one Escape cancels the load and the list of scans is open, as after its Cancel', s.sceneSwitch === 'cancelled' && s.windows.join() === 'scenes-in-flight' && !s.lock, s);
            await sleep(500);
            key('Escape');
            s = await c.until(4000, free);
            check(part, 'the next Escape closes the list, the old scan flies on', free(s), s);
            await back(c, part, 'after the list');
        }
        await c.close();
    }
    /** in a room with others (apps/rooms/rooms.py beside the pages). A race in a room is off in the release (rooms/race.ts RACE_ON), so
     *  there is no countdown a pilot could press Escape in */
    async function kroom() {
        const part = 'kroom';
        const { startRoomsRig } = await import('../src/rooms-serve.ts'); // run this case with tsx
        const rig = await startRoomsRig(dist);
        try {
            const c = await page(part, { url: flight('', rig.origin) });
            if (!c) return;
            const room = () => c.eval(() => window.__gsfpv.rooms?.state ?? null);
            // key 9 joins the open room of this scan, or opens the panel where a room is created
            key('9'); await sleep(2500);
            if (await c.eval(() => !!document.querySelector('[data-action=rooms-create]'))) { await c.click('[data-action=rooms-create]'); await sleep(2500); }
            if ((await c.look()).windows.length) { key('Escape'); await sleep(1500); }
            if (!(await c.look()).lock) await c.capture();
            let s = await c.look(), r = await room();
            if (check(part, 'he flies in a room, the mouse captured', r === 'joined' && s.lock && free(s), { room: r, ...s })) {
                key('Escape'); await sleep(1200);
                s = await c.look(); r = await room();
                check(part, 'one Escape in the room: the pause menu, he is still in the room', s.paused && s.windows.length === 1 && r === 'joined', { room: r, ...s });
                key('Escape'); await sleep(1500);
                s = await c.look();
                check(part, 'the next one closes the menu', free(s), s);
                if (!s.lock) await c.capture();
                key('9'); await sleep(1500);
                const open = await c.look();
                key('Escape'); await sleep(1200);
                s = await c.look(); r = await room();
                check(part, 'key 9 opens the panel of the room, one Escape closes it and nothing else', open.windows.join() === 'rooms-panel' && !open.lock && free(s) && r === 'joined', { room: r, open: open.windows, ...s });
            }
            await c.close();
        } finally { await rig.stop(); }
    }
    return { kfly, kmaket, kmakeb, kmakeg, kstand, kaway, klink, kwin, kedit, kbox, kload, kroom };
}
