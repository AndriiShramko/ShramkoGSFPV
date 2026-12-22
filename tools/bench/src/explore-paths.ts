// Lane m93-paths: THE PATH WALKER. Random pilot paths through making, editing, saving, loading, sharing and flying courses, by the
// mouse and the keys at 1536x730, with the invariants of docs/course-flows.md after every step; a fault is saved and shrunk to
// its shortest steps. Run from tools/bench:
//   npx tsx src/explore-paths.ts --build <dist> --prepare                     walls of every catalogue scene into browser profiles, once
//   npx tsx src/explore-paths.ts --build <dist> --seeds 1-200 [--shrink]      the hunt, on servers of its own (ports from --port 8890)
//   npx tsx src/explore-paths.ts --build <dist> --replay <fault.json> [--times 3]
//   npx tsx src/explore-paths.ts --build <dist> --paths [B5,M1] [--times 3]  the shortest path of each finding (src/explore/paths.json)
//       --list <file> takes the paths from another file (src/explore/suspects.json), --shrink makes those that come again shorter
//   npx tsx src/explore-paths.ts --build <dist> --shrink-only <summary.json>  shrinks the faults a hunt found
//   npx tsx src/explore-paths.ts --build <dist> --replay-all <summary.json> [--times 2]  which faults of a hunt come again
//   npx tsx src/explore-paths.ts --site https://... --read-only --seeds 1-8   any site; every POST is refused there
//   npx tsx src/explore-paths.ts --site https://... --gate quick              paths-explore-quick: seeds 1-8, 12 steps, nothing stored
//   npx tsx src/explore-paths.ts --build <dist> --gate full                   paths-explore-full: seeds 1-60 on a local API
// A gate replays each fault it met (--confirm <most faults replayed>) and is red only for those that come again and are not in
// src/explore/known.json (or --known 'name|name'); its last line is one JSON verdict (rules.ts verdict).
// Options: --max-loads <pages of a site opened at most>, --steps 15-30, --pages 2, --scenes a,b, --minutes <cap of the hunt>, --out <folder>, --budget <replays a shrink may use>.
// The local mode needs a data copy (scripts/explore-data.mjs) in .cache/m93/live; each worker walks on a copy of its own, set
// back before every walk, so a walk never meets the courses another one saved.
// WALK_SOFTWARE=1, or a GitHub machine: no graphics card, the pages draw on the processor and long frames (I9) are not judged.
// The last line of --paths names as `unfinished` what did not come again but was not walked to its end either: no proof that it is gone.
// --focus start: walks of one round over and over, for the start far from gate 1 (I5): a course, away from it, the editor, a change, Fly.
// Exit 0: no fault; 1: faults (named on the last line); 2: could not run, or a gate that found nothing but saw too little: under half of
// its steps, or cut short (--max-loads, --minutes, a crash, a stop from outside: `cut`, `walks` made of asked).
// `notJudged` on the last line: presses whose answer the walker could not see, by name and reason; no pass is meant by them.
import { spawn } from 'node:child_process';
import type { ChildProcess } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import type { BrowserContext, Page } from 'playwright';
import { SOFTWARE_GL } from '../scripts/visual-browser.mjs';
import { pickBrowser } from './chrome.mjs';
import { install } from './explore/page';
import { errorName, exitCode, faultName, LIMITS, rng, shrink, verdict, weighted } from './explore/rules';
import type { Fault, Met, Step } from './explore/rules';
import { ACTS, byCross, draw, LOADS, looks, probe, read, sleep, SLOW, SOFTWARE, until } from './explore/steps';
import type { Walk } from './explore/steps';

const REPO = fileURLToPath(new URL('../../../', import.meta.url));
const argv = process.argv.slice(2);
const has = (n: string): boolean => argv.includes(`--${n}`);
const opt = (n: string, d = ''): string => { const i = argv.indexOf(`--${n}`); return i >= 0 ? argv[i + 1] ?? d : d; };
const range = (s: string): [number, number] => { const [a, b] = s.split('-').map(Number); return [a!, b ?? a!]; };

const OUT = resolve(opt('out', 'U:/Temp/gsfpv-train7/m93-paths'));
const DATA = resolve(opt('data', join(REPO, '.cache/m93/live')));
const PROFILES = resolve(opt('profiles', join(OUT, 'profiles')));
const BUILD = opt('build');
const SITE = opt('site').replace(/\/$/, '');
/** a gate's own seeds and steps; an option given by hand goes before them */
const GATE = opt('gate');
const GATES: Record<string, { seeds: string; steps: string; confirm: string }> = { quick: { seeds: '1-8', steps: '12', confirm: '6' }, full: { seeds: '1-60', steps: '15-30', confirm: '30' } };
if (GATE && !GATES[GATE]) { console.error('explore-paths: --gate quick or --gate full'); process.exit(2); }
const plan = GATES[GATE] ?? { seeds: '1-10', steps: '15-30', confirm: '0' };
const READ_ONLY = has('read-only') || GATE === 'quick' || (!!SITE && !/localhost|127\.0\.0\.1/.test(SITE));
const FOCUS = opt('focus');
if (FOCUS && FOCUS !== 'start') { console.error('explore-paths: --focus start'); process.exit(2); }
const PORT = Number(opt('port', '8890'));
const PAGES = Math.min(2, Number(opt('pages', '2')));
const STEPS = range(opt('steps', plan.steps));
const PARAMS = 'nowarn=1&set.input.howToFly=false&set.input.play=easy&render=off';
if (!BUILD && !SITE) { console.error('explore-paths: --build <dist> or --site <url>'); process.exit(2); }

const log = (s: string): void => console.log(`${new Date().toISOString().slice(11, 19)} ${s}`);
/** what there is to walk on: the data copy, or a site's own catalogue (read by GET) where a check has no copy */
const fromSite = async (): Promise<{ scenes: string[]; courses: { scene: string }[] }> => {
    const c = await (await fetch(`${SITE}/api/catalog`)).json() as { scenes: { id: string }[] };
    const scenes = c.scenes.map((s) => s.id);
    const lists = await Promise.all(scenes.map(async (s) => ({ scene: s, n: ((await (await fetch(`${SITE}/api/tracks?scene=${s}`)).json()) as { tracks?: unknown[] }).tracks?.length ?? 0 })));
    return { scenes, courses: lists.filter((x) => x.n > 0) };
};
const copy = SITE ? await fromSite() : existsSync(join(DATA, 'explore-data.json')) ? JSON.parse(readFileSync(join(DATA, 'explore-data.json'), 'utf8')) as { scenes: string[]; courses: { scene: string }[] } : { scenes: [], courses: [] };
const scenesAll = copy.scenes;
/** a scene with saved courses has more paths through it (list, load, a second course): it is walked three times as often */
const sceneWeight = (s: string): number => (copy.courses.some((c) => c.scene === s) ? 3 : 1);
const SCENES = opt('scenes') ? opt('scenes').split(',') : scenesAll;

/** One address for every worker's page: a browser's data (the built walls of a profile) belongs to its address, port included. Each
 *  worker's browser is told where that address is (--host-resolver-rules). */
const PAGE_ORIGIN = 'http://localhost:8890';
/** The size a pilot who flew here before comes back with: the one its saved courses were made at ([s, x, y, z]). */
const sizes: Record<string, number[]> = {};
for (const c of (SITE ? [] : copy.courses) as { scene: string; id: string; version: number }[]) {
    const f = join(DATA, 'tracks', c.scene, c.id, `v${c.version}.json`);
    const t = existsSync(f) ? (JSON.parse(readFileSync(f, 'utf8')) as { transform?: number[] }).transform : undefined;
    if (t && t[0] !== 1) sizes[c.scene] = t;
}

interface Worker { n: number; site: string; map: string[]; data: string | null; kids: ChildProcess[] }
interface Found extends Fault { step: number; name: string }
interface Result { seed: number; scene: string; steps: Step[]; faults: Found[]; done: number; ms: number; notJudged: Record<string, number> }
interface FaultFile { name: string; seed: number; scene: string; steps: Step[]; fault: Found; build: string; shrunk?: { runs: number; done: boolean; replays: string } }

/** pages of the simulator opened so far: a site under test is told how often it was asked, and after --max-loads no walk begins */
let loads = 0;
const MAX_LOADS = Number(opt('max-loads', '100000'));
const live = new Set<ChildProcess>();
process.on('exit', () => { for (const k of live) k.kill(); });
/** a gate that is ended from outside or breaks still says what it saw (set by the gate) */
let cutShort: ((why: string) => number) | null = null;
for (const sig of ['SIGINT', 'SIGTERM'] as const) process.on(sig, () => process.exit(cutShort?.(sig) ?? 2));

async function startWorker(n: number): Promise<Worker> {
    if (SITE) return { n, site: SITE, map: [], data: null, kids: [] };
    const [web, api] = [PORT + n * 2, PORT + n * 2 + 1];
    const data = join(OUT, `data-${n}`);
    resetData(data);
    const kids = [
        spawn('python', ['-X', 'utf8', join(REPO, 'tools/bench/scripts/explore-api.py'), data, String(api)], { stdio: 'ignore' }),
        spawn(process.execPath, [join(REPO, 'tools/bench/scripts/serve-csp.mjs'), resolve(BUILD), String(web)], { stdio: 'ignore', env: { ...process.env, API_PROXY: `http://127.0.0.1:${api}` } })
    ];
    for (const k of kids) live.add(k);
    const site = `http://localhost:${web}`;
    const map = [`--host-resolver-rules=MAP ${new URL(PAGE_ORIGIN).host} localhost:${web}`];
    for (let i = 0; i < 240; i++) {
        if (kids.some((k) => k.exitCode !== null)) throw new Error(`a server of worker ${n} ended (port ${web} or ${api} taken?)`);
        if (await fetch(`${site}/api/tracks?scene=${scenesAll[0]}`).then((r) => r.ok, () => false)) return { n, site: PAGE_ORIGIN, map, data, kids };
        await sleep(250);
    }
    throw new Error(`worker ${n}: no answer on ${site}`);
}

/** The worker's own copy of the live data, as it was: only a folder this walker made is ever removed. */
function resetData(data: string): void {
    if (!existsSync(join(DATA, 'explore-data.json'))) throw new Error(`no data copy in ${DATA}: node tools/bench/scripts/explore-data.mjs ${DATA}`);
    if (!existsSync(data)) { cpSync(DATA, data, { recursive: true }); return; }
    if (!existsSync(join(data, 'explore-data.json'))) throw new Error(`${data} is not the walker's`);
    rmSync(join(data, 'tracks'), { recursive: true, force: true, maxRetries: 5 });
    if (existsSync(join(DATA, 'tracks'))) cpSync(join(DATA, 'tracks'), join(data, 'tracks'), { recursive: true });
}

const pick = pickBrowser({ expected: chromium.executablePath() });
// The pages run on the graphics card, never on Chrome's own renderer: one page with render=off takes 0.15 of a core on the card and
// 4.95 on the processor (measured 2026-12-22), and two of those took the owner's computer from him.
const launchFor = (w: Worker): Record<string, unknown> => ({ ...pick.launch, headless: true, args: [...((pick.launch as { args?: string[] }).args ?? []), ...(SOFTWARE ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : []), ...w.map] });
const VIEW = { viewport: { width: 1536, height: 730 }, deviceScaleFactor: 1.25 };
let copies = 0;

/** A computer that stands for some minutes (other lanes' work) starts no browser: one failed start must not end a hunt of hours. */
async function launch(w: Worker, dir: string): Promise<BrowserContext> {
    for (let i = 1; ; i++) {
        try { return await chromium.launchPersistentContext(dir, { headless: true, serviceWorkers: 'block', ...launchFor(w), ...VIEW }); } catch (e) {
            if (i === 4) throw e;
            log(`  the browser did not start (${i} of 4): ${String((e as Error).message).slice(0, 80)}`);
            await sleep(30_000 * i);
        }
    }
}

/** Chrome draws on the processor by itself when the card does not answer: then nothing is walked. */
async function needCard(w: Worker): Promise<void> {
    const dir = join(OUT, 'run', `card-${process.pid}`);
    const ctx = await launch(w, dir);
    try {
        const name = await (ctx.pages()[0] ?? await ctx.newPage()).evaluate(() => {
            const gl = document.createElement('canvas').getContext('webgl2');
            const info = gl?.getExtension('WEBGL_debug_renderer_info');
            return gl && info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
        });
        if (!name || SOFTWARE_GL.test(name)) throw new Error(`the graphics card does not answer (Chrome draws on '${name || 'nothing'}'); wait some minutes and run again`);
        log(`drawn by ${name}`);
    } finally { await ctx.close().catch(() => undefined); }
}

/** A browser as a returning pilot has it: the scene's built walls and nothing else (no profile yet: a first visit). */
async function openBrowser(w: Worker, scene: string): Promise<{ ctx: BrowserContext; close: () => Promise<void> }> {
    const dir = join(OUT, 'run', `w${w.n}-${process.pid}-${copies++}`);
    const from = join(PROFILES, scene);
    if (!SITE && existsSync(from)) cpSync(from, dir, { recursive: true }); else mkdirSync(dir, { recursive: true });
    const ctx = await launch(w, dir);
    await ctx.addInitScript('globalThis.__name = (f) => f;'); // tsx names the functions it sends into the page
    await ctx.addInitScript(install, READ_ONLY);
    // second review: what the pointer really met, and every change of the speaker
    await ctx.addInitScript(() => {
        const ev: string[] = ((window as any).__ev = []);
        const nm = (t: EventTarget | null): string => { const e = t as HTMLElement | null; const b = e?.closest?.('button') as HTMLElement | null; return b ? `button ${b.dataset.action ?? b.className}` : `${e?.tagName}.${String(e?.className ?? '')}`; };
        for (const k of ['pointerdown', 'pointerup', 'click']) addEventListener(k, (e) => { const p = e as PointerEvent; ev.push(`${Math.round(performance.now())} ${k} ${Math.round(p.clientX)},${Math.round(p.clientY)} ${nm(p.target)}`); }, true);
        addEventListener('DOMContentLoaded', () => new MutationObserver((l) => { for (const m of l) if ((m.target as HTMLElement).matches?.('.speaker')) ev.push(`${Math.round(performance.now())} speaker pressed=${(m.target as HTMLElement).getAttribute('aria-pressed')}`); }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['aria-pressed'] }));
    });
    // a WebSocket does not pass `route`: a room's hello carries a pilot's name into a real pilot's room. A socket routed and not connected
    // never leaves the browser. 47310 is the owner's radio bridge on his own computer: no walk speaks to it
    await ctx.routeWebSocket((u) => READ_ONLY || u.port === '47310', (ws) => { void ws.close({ code: 1008, reason: 'the walker only reads' }); });
    // the processor's WebGPU copies no canvas: a course was half laid and the editor never opened. The page's own WebGL2 way has no such gap
    // and no mouse lock: Chrome grants it on GitHub's machines and never did in the 200 walks on the owner's card. A locked mouse has no
    // pointer, a driver's Escape does not let it go as the browser's own does, and every press on a button then fell into the scene
    if (SOFTWARE) await ctx.addInitScript(() => {
        Object.defineProperty(Navigator.prototype, 'gpu', { get: () => undefined, configurable: true });
        Element.prototype.requestPointerLock = () => Promise.reject(new DOMException('no lock for the walker', 'NotAllowedError'));
    });
    await ctx.route((u) => !/^(localhost|127\.0\.0\.1)$/.test(u.hostname) || READ_ONLY, (route) => {
        const r = route.request();
        if (!['GET', 'HEAD', 'OPTIONS'].includes(r.method()) || /google-analytics|googletagmanager|doubleclick/.test(r.url())) return route.abort();
        return route.continue();
    });
    ctx.on('request', (r) => { if (r.isNavigationRequest() && /\/fly\/?$/.test(new URL(r.url()).pathname) && new URL(r.url()).searchParams.has('render')) loads++; });
    // a share record's page and the page's own links go to the simulator without the walker's settings: they come along, or the scan is drawn
    await ctx.route((u) => /\/fly\/?$/.test(u.pathname) && !u.searchParams.has('render'), (route) => {
        const r = route.request();
        if (!r.isNavigationRequest()) return route.fallback();
        const u = new URL(r.url());
        for (const [k, v] of new URLSearchParams(PARAMS)) if (!u.searchParams.has(k)) u.searchParams.set(k, v);
        return route.fulfill({ status: 302, headers: { location: u.href } });
    });
    return { ctx, close: async () => { await ctx.close().catch(() => undefined); try { rmSync(dir, { recursive: true, force: true, maxRetries: 8, retryDelay: 150 }); } catch { /* the next run's folder has another name */ } } };
}

async function settle(page: Page): Promise<void> {
    await page.waitForFunction(() => ['ready', 'error'].includes((window as any).__gsfpv?.status), null, { timeout: 90_000 * SLOW });
    const radio = page.locator('.screen.radio [data-action=radio-keyboard]');
    if (await radio.first().waitFor({ state: 'visible', timeout: 1500 }).then(() => true, () => false)) await radio.first().click();
    await page.waitForFunction(() => { const g = (window as any).__gsfpv; return g.walls?.state !== 'checking' && (!!g.session?.baseCollision || g.walls?.state === 'offer' || g.walls?.state === 'none'); }, null, { timeout: 40_000 }).catch(() => undefined);
    await sleep(500);
    // a note about slow drawing lies over the middle of the scene: the walker's machine, not the pilot's
    const hint = page.locator('[data-action=gpu-hint-never]');
    if (await hint.first().isVisible().catch(() => false)) await hint.first().click().catch(() => undefined);
}

/** One walk: the steps given, or drawn from the seed as the page goes. */
async function walk(w: Worker, seed: number, scene: string, given: Step[] | null, count: number, onFault?: (f: Found, r: Result, page: Page, consoleLines: string[]) => Promise<void>): Promise<Result> {
    const t0 = Date.now();
    if (w.data) resetData(w.data);
    const r = rng(seed);
    const res: Result = { seed, scene, steps: [], faults: [], done: 0, ms: 0, notJudged: {} };
    const { ctx, close } = await openBrowser(w, scene);
    const lines: string[] = [];
    let at = -1;
    let op = 'open';
    const queue: Found[] = [];
    /** what is judged in a second browser waits until this walk's own is closed: never more pages than --pages */
    const late: { at: number; op: string; check: () => Promise<void> }[] = [];
    const add = (inv: string, code: string, detail: Record<string, unknown>): void => {
        const f: Found = { inv, code, op, detail, step: at, name: '' };
        f.name = faultName(f);
        if (res.faults.some((x) => x.name === f.name)) return;
        res.faults.push(f);
        queue.push(f);
    };
    const flush = async (): Promise<void> => { for (const f of queue.splice(0)) await onFault?.(f, res, page, lines).catch((e) => log(`  could not save ${f.name}: ${String(e).slice(0, 120)}`)); };
    const page = ctx.pages()[0] ?? await ctx.newPage();
    page.setDefaultTimeout(8000 * SLOW);
    // where a page that answers nothing stands: only an open debugger can stop code that runs without an end
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Debugger.enable');
    const standsAt = async (): Promise<string[]> => {
        const stop = new Promise<string[]>((ok) => cdp.once('Debugger.paused', (e) => ok(e.callFrames.slice(0, 12).map((c) => `${c.functionName || '(no name)'} ${c.url.split('/').pop()}:${c.location.lineNumber + 1}:${c.location.columnNumber ?? 0}`))));
        void cdp.send('Debugger.pause').catch(() => undefined);
        const at = await within(stop, 6000);
        void cdp.send('Debugger.resume').catch(() => undefined);
        return at ?? ['no code of the page runs: it waits for the browser'];
    };
    // the machine's, not the page's: no sound device in a headless browser; a missing file is named by its request below
    const NOISE = /AudioContext|Failed to load resource|net::ERR_|WebGPU is experimental|Autofocus processing/;
    page.on('pageerror', (e) => { lines.push(`pageerror ${e.stack ?? e.message}`); add('I1', errorName(e.message), { message: e.message.slice(0, 300), stack: (e.stack ?? '').slice(0, 700) }); });
    page.on('console', (m) => {
        lines.push(`${m.type()} ${m.text()}`.slice(0, 400));
        if (m.type() === 'error' && !NOISE.test(m.text())) add('I1', errorName(m.text()), { message: m.text().slice(0, 500) });
    });
    page.on('response', (q) => { const u = new URL(q.url()); if (q.status() >= 500 && u.pathname.startsWith('/api/')) add('I1', `server ${q.status()} ${u.pathname.replace(/[0-9a-f-]{8,}/g, '#')}`, { url: q.url() }); });
    page.on('dialog', (d) => void d.accept().catch(() => undefined));
    const base = `${w.site}/en`;
    const ground: Walk = {
        page, base, readOnly: READ_ONLY, scenes: SCENES, scene, sizes, fault: add,
        notJudged: (what, why) => { const k = `${what}: ${why}`; res.notJudged[k] = (res.notJudged[k] ?? 0) + 1; },
        answered: (what, by) => { if (has('verbose')) log(`    ${what} answered: ${by}`); },
        settle: () => settle(page),
        openScene: async (id) => {
            await page.goto(`${base}/fly/?scene=${id}&${PARAMS}`, { waitUntil: 'load', timeout: 60_000 });
            await settle(page);
            ground.scene = id;
            return true;
        },
        later: (check) => { late.push({ at, op, check }); },
        openFresh: async (url, on) => {
            const b = await openBrowser(w, on);
            try {
                const p = b.ctx.pages()[0] ?? await b.ctx.newPage();
                p.on('dialog', (d) => void d.accept().catch(() => undefined));
                p.setDefaultTimeout(8000 * SLOW);
                await p.goto(url.replace(/^https?:\/\/[^/]+/, w.site) + (url.includes('?') ? '&' : '?') + PARAMS, { waitUntil: 'load', timeout: 60_000 });
                await settle(p);
                const s = await until(p, 20_000, (x) => x.gates > 0 && !x.progress, 200);
                return { scan: s.gates ? s.scan : null, why: s.gates ? null : s.problem ?? s.messages.join(' / ') };
            } finally { await b.close(); }
        }
    };
    try {
        // a page that is not ready in 90 s is opened once more: twice in a row is the page's fault, once may be the computer's
        await ground.openScene(scene).catch(async (e: Error) => { lines.push(`walker: opened again after ${e.message.slice(0, 120)}`); await sleep(10_000); await ground.openScene(scene); });
        const n = given ? given.length : count;
        for (at = 0; at < n; at++) {
            const s = await within(read(page), 60_000);
            if (!s) { // the page stopped between two steps
                add('I3', 'page-stands', { after: op, waitedMs: 60_000, standsAt: await standsAt() });
                await flush();
                break;
            }
            // a scene whose walls this machine cannot build (no WebGPU) gets no course, so no start: 4 such walks of 40 took 9 to 15 minutes each
            if (FOCUS && !given && SOFTWARE && at > 1 && !s.gates && s.problem === 'walls not built') { log(`  ${seed} ${scene}: no walls without a graphics card, the walk ends`); break; }
            const st: Step = given ? { ...given[at]! } : draw(r, s, ground, FOCUS);
            // a pilot who flew here before: his own scene size is kept in his browser
            // (--focus start: no size the old page runs out of memory at, that ended 5 of its first 10 walks before their first Fly)
            if (!given && at === 0 && !READ_ONLY && r() < 0.4) Object.assign(st, { op: 'returning', size: sizes[scene] ?? [(FOCUS ? [0.5, 0.7, 1.3, 1.6] : [0.5, 1.6, 2.3, 4])[Math.floor(r() * 4)]!, 0, 0, 0] });
            // the browser's profile holds the walls of the first scene only; a way home closes every walk
            if (!given && at === n - 1) Object.assign(st, { op: 'home' });
            op = st.op;
            res.steps.push(st);
            await within(page.evaluate(() => window.__walk.begin()), 10_000);
            const t1 = Date.now();
            const act = st.op === 'home' ? home : ACTS[st.op]!;
            let timer: NodeJS.Timeout | undefined;
            let hung = false;
            const ran = await Promise.race([act(ground, st, s), new Promise<boolean>((ok) => { timer = setTimeout(() => {
                hung = true;
                void within(page.evaluate(() => 1), 3000).then(async (alive) => { add('I3', alive ? 'step-hangs' : 'page-stands', { step: st, waitedMs: 90_000 * SLOW, ...(alive ? {} : { standsAt: await standsAt() }) }); ok(true); });
            }, 90_000 * SLOW); })]);
            clearTimeout(timer);
            if (ran !== false) res.done++;
            if (has('verbose')) log(`  ${seed}#${at} ${s.kind} ${JSON.stringify({ ...st, draws: undefined }).slice(0, 130)} ${ran === false ? 'not done' : ''} ${Date.now() - t1} ms`);
            // a page whose own thread stands answers nothing: every question to it has an end
            const p = await within(probe(page), 5000);
            // `press` reads the whole page over and over: its frames would be the walker's own
            if (!SOFTWARE && p && p.frames.worst > LIMITS.frameMs && !LOADS.has(st.op) && st.op !== 'press' && st.op !== 'addGate' && ran !== false) {
                // a freeze is of a state, not of a step: one name for the editor, one for the flight, one for the windows
                op = s.kind;
                add('I9', p.frames.worst > 1000 ? 'freeze' : 'long-frame', { ms: p.frames.worst, step: st.op });
                op = st.op;
            }
            await flush();
            if (hung || Date.now() - t0 > 330_000 * SLOW) break; // a hung step still runs: what comes after it would be judged with it
        }
    } catch (e) {
        const m = String((e as Error).message ?? e);
        lines.push(`walker: ${m}`);
        add('I3', /crashed/i.test(m) ? 'page-crashed' : 'walker-stopped', { message: m.slice(0, 300) });
        await flush();
    } finally {
        await Promise.race([close(), sleep(15_000)]);
    }
    for (const x of late) {
        at = x.at;
        op = x.op;
        await x.check().catch((e: Error) => { lines.push(`walker: ${e.message.slice(0, 200)}`); });
        await flush();
    }
    res.ms = Date.now() - t0;
    return res;
}

/** I7 at the end of every walk: from wherever the pilot is, Escape and the page's own leave buttons bring the flight back. */
async function home(w: Walk): Promise<void> {
    const trail: string[] = [];
    for (let i = 0; i < 10; i++) {
        const s = await read(w.page);
        trail.push(`${s.kind}${s.windows.length ? `(${s.windows.join()})` : ''}`);
        if ((s.kind === 'flying' || s.kind === 'making') && !s.paused) return; // a course being made leaves the flight free
        if (s.kind === 'question') {
            const all = await w.page.evaluate(() => window.__walk.buttons());
            const b = ['exit=leave', 'ask=no', 'ask=close', 'exit=close'].find((x) => all.includes(x));
            const p = b ? await w.page.evaluate((n) => window.__walk.at(n), b) : null;
            if (p) await w.page.mouse.click(p.x, p.y); else await w.page.keyboard.press('Escape');
        } else if (s.kind === 'crash' && !s.windows.length) await w.page.keyboard.press('KeyR'); // under a window R is not the flight's
        else if (s.kind === 'edfly' && trail.filter((x) => x === 'edfly').length > 2) {
            // one Escape may close an opened list of the flight; after two it is still the flight: the editor's own button leads back
            w.fault('I7', 'escape-leaves-editor-flight', { trail: [...trail] });
            const p = await w.page.evaluate(() => window.__walk.at('top=fly'));
            if (p) await w.page.mouse.click(p.x, p.y);
        } else if (s.kind === 'noroom' && trail.filter((x) => x === 'noroom').length > 1) {
            // Escape opened the pause menu over the box and closed only the menu: the box is still there
            w.fault('I7', 'escape-leaves-box:noroom', { trail: [...trail], box: s.box });
            await byCross(w, s);
        }
        else {
            const seen = await looks(w);
            const warn = (): Promise<string> => w.page.evaluate(() => { const e = document.querySelector<HTMLElement>('[data-testid=ce-warn]'); return e && e.checkVisibility() ? e.innerText.replace(/\s+/g, ' ').slice(0, 160) : 'no warning bar'; });
            const bar = await warn();
            await w.page.keyboard.press('Escape');
            await sleep(300);
            log(`R2 Escape at home in ${s.kind}: before '${bar}', after '${await warn()}'`);
            const e = await until(w.page, 900, (x) => x.kind !== s.kind || x.windows.join() !== s.windows.join());
            if (e.kind === s.kind && e.windows.join() === s.windows.join()) {
                if ((await looks(w)) === seen) w.fault('I7', `escape-does-nothing:${s.windows[s.windows.length - 1] ?? s.kind}`, { kind: s.kind, windows: s.windows, focusInField: s.text });
                await byCross(w, s);
            }
        }
        await sleep(400);
    }
    w.fault('I7', 'no-way-back', { trail });
}

/** the answer, or null when it did not come in time or failed */
const within = <T>(p: Promise<T>, ms: number): Promise<T | null> => Promise.race([p.catch(() => null), sleep(ms).then(() => null)]);
const slug = (s: string): string => s.replace(/[^A-Za-z0-9]+/g, '-').slice(0, 70);

/** the seeds asked for */
const asked = (): number => { const [a, b] = range(opt('seeds', plan.seeds)); return b - a + 1; };

async function hunt(workers: Worker[], results: Result[] = []): Promise<{ results: Result[]; files: Map<string, string> }> {
    const [a, b] = range(opt('seeds', plan.seeds));
    const seeds = Array.from({ length: b - a + 1 }, (_, i) => a + i);
    const until_ = Date.now() + Number(opt('minutes', '100000')) * 60_000;
    const files = new Map<string, string>();
    const counts = new Map<string, number>();
    await Promise.all(workers.map(async (w) => {
        for (let seed = seeds.shift(); seed !== undefined && Date.now() < until_ && loads < MAX_LOADS; seed = seeds.shift()) {
            const r0 = rng(seed ^ 0x5eed);
            const scene = weighted(r0(), SCENES.map((x) => [x, sceneWeight(x)] as const));
            const count = STEPS[0] + Math.floor(r0() * (STEPS[1] - STEPS[0] + 1));
            const res = await walk(w, seed, scene, null, count, async (f, so, page, lines) => {
                counts.set(f.name, (counts.get(f.name) ?? 0) + 1);
                if (counts.get(f.name)! > 3) return; // three sightings of a fault are kept, more only counted
                const dir = join(OUT, 'faults', `${seed}-${f.step}-${slug(f.name)}`);
                mkdirSync(dir, { recursive: true });
                const file: FaultFile = { name: f.name, seed, scene, steps: so.steps.map((x) => ({ ...x })), fault: f, build: BUILD || SITE };
                writeFileSync(join(dir, 'fault.json'), JSON.stringify(file, null, 1));
                if (!files.has(f.name)) files.set(f.name, join(dir, 'fault.json'));
                writeFileSync(join(dir, 'console.txt'), lines.slice(-200).join('\n'));
                writeFileSync(join(dir, 'state.json'), JSON.stringify(await within(read(page), 5000), null, 1));
                if (/stands|crashed/.test(f.name)) return; // no picture of a page that answers nothing
                await page.screenshot({ path: join(dir, 'page.png'), timeout: 5000 }).catch(() => undefined);
            });
            results.push(res);
            const blind = Object.values(res.notJudged).reduce((n, x) => n + x, 0);
            log(`seed ${seed} ${scene} ${res.done}/${res.steps.length} steps ${Math.round(res.ms / 1000)} s ${res.faults.map((f) => f.name).join(' ') || 'clean'}${blind ? ` (${blind} presses not judged)` : ''}`);
            writeFileSync(join(OUT, `${opt('name', 'hunt')}.json`), JSON.stringify({ build: BUILD || SITE, walks: results.length, steps: results.reduce((n, x) => n + x.done, 0), notJudged: notJudged(results), counts: Object.fromEntries([...counts].sort((x, y) => y[1] - x[1])), files: Object.fromEntries(files), results }, null, 1));
        }
    }));
    return { results, files };
}

async function shrinkAll(workers: Worker[], files: string[]): Promise<void> {
    const queue = [...files];
    await Promise.all(workers.map(async (w) => {
        for (let f = queue.shift(); f; f = queue.shift()) {
            const file = JSON.parse(readFileSync(f, 'utf8')) as FaultFile;
            const fails = async (steps: Step[]): Promise<boolean> => (await walk(w, file.seed, file.scene, steps, 0)).faults.some((x) => x.name === file.name);
            if (!(await fails(file.steps)) && !(await fails(file.steps))) { log(`not again ${file.name}: 0/2 with all ${file.steps.length} steps (${f})`); continue; }
            const s = await shrink(file.steps, fails, Number(opt('budget', '16')));
            let again = 0;
            for (let i = 0; i < 3; i++) if (await fails(s.steps)) again++;
            const small: FaultFile = { ...file, steps: s.steps, shrunk: { runs: s.runs, done: s.done, replays: `${again}/3` } };
            writeFileSync(f.replace(/fault\.json$/, 'shrunk.json'), JSON.stringify(small, null, 1));
            log(`shrunk ${file.name}: ${file.steps.length} -> ${s.steps.length} steps, replays ${again}/3: ${s.steps.map((x) => x.op).join(' ')}`);
        }
    }));
}

/** The presses nobody judged, all walks together: how many, and which with their reasons, the most frequent first. */
function notJudged(results: readonly Result[]): { count: number; presses: Record<string, number> } {
    const all = new Map<string, number>();
    for (const r of results) for (const [k, n] of Object.entries(r.notJudged)) all.set(k, (all.get(k) ?? 0) + n);
    return { count: [...all.values()].reduce((n, x) => n + x, 0), presses: Object.fromEntries([...all].sort((x, y) => y[1] - x[1])) };
}

/** A gate's second look: the steps up to each fault once more, twice at most; a fault that stays away is chance or the computer. */
async function confirm(workers: Worker[], results: Result[], most: number): Promise<Met[]> {
    const first = new Map<string, Result>();
    for (const r of results) for (const f of r.faults) if (!first.has(f.name)) first.set(f.name, r);
    const names = [...first.keys()];
    const known = knownFaults();
    const queue = names.filter((n) => !known.includes(n)).slice(0, most);
    const again = new Map<string, boolean>();
    await Promise.all(workers.map(async (w) => {
        for (let name = queue.shift(); name; name = queue.shift()) {
            const r = first.get(name)!;
            const steps = r.steps.slice(0, r.faults.find((f) => f.name === name)!.step + 1);
            let seen = false;
            if (loads >= MAX_LOADS) return; // not replayed: it stays a fault
            for (let i = 0; i < 2 && !seen; i++) seen = (await walk(w, r.seed, r.scene, steps, 0)).faults.some((f) => f.name === name);
            again.set(name, seen);
            log(`${seen ? 'came again' : 'did not come again'}: ${name} (seed ${r.seed}, ${steps.length} steps)`);
        }
    }));
    return names.map((name) => ({ name, again: again.get(name) ?? null }));
}

/** The faults the lead has accepted for now, each with its reason: a gate names them and stays green. */
function knownFaults(): string[] {
    const list = JSON.parse(readFileSync(fileURLToPath(new URL('./explore/known.json', import.meta.url)), 'utf8')) as { faults: { name: string; why: string }[] };
    return [...list.faults.map((f) => f.name), ...opt('known').split('|').filter(Boolean)];
}

/** The walls of every scene, built once in the page as a pilot builds them, kept as a browser profile the walks copy. */
async function prepare(workers: Worker[]): Promise<void> {
    const queue = SCENES.filter((s) => !existsSync(join(PROFILES, s)));
    await Promise.all(workers.map(async (w) => {
        for (let scene = queue.shift(); scene; scene = queue.shift()) {
            const t0 = Date.now();
            const dir = join(OUT, 'run', `prepare-${scene}`);
            const ctx = await chromium.launchPersistentContext(dir, { headless: true, ...launchFor(w), ...VIEW });
            const page = ctx.pages()[0] ?? await ctx.newPage();
            let note = '';
            try {
                await page.goto(`${w.site}/en/fly/?scene=${scene}&${PARAMS}`, { waitUntil: 'load', timeout: 60_000 });
                await settle(page);
                const walls = (): Promise<{ state: string; has: boolean; storing: boolean }> => page.evaluate(() => { const g = (window as any).__gsfpv; return { state: g.walls?.state, has: !!g.session?.baseCollision, storing: !!g.walls?.storing }; });
                let s = await walls();
                note = `walls ${s.state}`;
                if (!s.has) {
                    await page.locator('[data-action=bake]').first().click({ timeout: 4000 });
                    for (const t1 = Date.now(); Date.now() - t1 < 240_000 && (!s.has || s.storing); s = await walls()) await sleep(500);
                    note += `, built: ${s.has}`;
                }
                await sleep(1500);
                // the pilot's settings start clean: only the walls are kept
                await page.evaluate(() => localStorage.clear());
                await ctx.close();
                if (s.has) { mkdirSync(PROFILES, { recursive: true }); cpSync(dir, join(PROFILES, scene), { recursive: true }); }
            } catch (e) { note += ` ${String((e as Error).message).slice(0, 150)}`; await ctx.close().catch(() => undefined); }
            log(`prepare ${scene}: ${note}, ${Math.round((Date.now() - t0) / 1000)} s`);
        }
    }));
}

let code = 0;
try {
    mkdirSync(join(OUT, 'faults'), { recursive: true });
    const workers = await Promise.all(Array.from({ length: PAGES }, (_, i) => startWorker(i)));
    if (SOFTWARE) log('drawn by the processor: long frames are not judged'); else await needCard(workers[0]!);
    if (has('prepare')) await prepare(workers);
    else if (has('paths')) {
        const only = opt('paths').startsWith('--') ? '' : opt('paths');
        const all = (JSON.parse(readFileSync(opt('list') ? resolve(opt('list')) : fileURLToPath(new URL('./explore/paths.json', import.meta.url)), 'utf8')) as { paths: { id: string; name: string; scene: string; note: string; steps: Step[] }[] }).paths;
        const times = Number(opt('times', '3'));
        const tally = all.filter((x) => !only || only.split(',').includes(x.id)).map((x) => ({ x, left: times, again: 0, done: 0, other: new Set<string>(), blind: new Set<string>() }));
        // run by run, not path by path: every page has work until the last run
        const queue = tally.flatMap((t) => Array.from({ length: times }, () => t));
        const red: string[] = [];
        await Promise.all(workers.map(async (w) => {
            for (let t = queue.shift(); t; t = queue.shift()) {
                const { x, other } = t;
                // 'a|b': either name (a page out of memory stands or ends);
                // a name with no step at its end stands for every fault that begins so (I8:reload-count and I8:reload-moved are one)
                const it = (n: string): boolean => x.name.split('|').some((q) => (q.includes('@') || q.startsWith('I1:') ? n === q : n.startsWith(q)));
                const r = await walk(w, 9000, x.scene, x.steps.map((q) => ({ ...q })), 0);
                if (r.faults.some((f) => it(f.name))) t.again++;
                t.done += r.done;
                for (const k of Object.keys(r.notJudged)) t.blind.add(k);
                for (const f of r.faults) if (!it(f.name) && !f.name.startsWith('I9:')) other.add(f.name);
                if (--t.left) continue;
                if (t.again) red.push(x.id);
                if (t.again && has('shrink')) {
                    const s = await shrink(x.steps, async (steps) => (await walk(w, 9000, x.scene, steps.map((q) => ({ ...q })), 0)).faults.some((f) => it(f.name)), Number(opt('budget', '24')));
                    log(`${x.id} shrunk ${x.steps.length} -> ${s.steps.length} in ${s.runs} runs${s.done ? '' : ' (budget used up)'}: ${JSON.stringify(s.steps.map((q) => ({ ...q, draws: undefined })))}`);
                }
                log(`${x.id} ${t.again}/${times} ${x.name} (${x.note}); ${t.done} of ${times * x.steps.length} steps done${other.size ? `; also ${[...other].join(' ')}` : ''}${t.blind.size ? `; not judged: ${[...t.blind].join(', ')}` : ''}`);
            }
        }));
        // a path that never came to its end proves nothing by its 0: named, so that nobody reads it as 'gone'
        const unfinished = tally.filter((t) => !t.again && t.done < times * t.x.steps.length).map((t) => t.x.id);
        console.log(JSON.stringify({ pass: red.length === 0, red: red.sort(), unfinished }));
        code = red.length ? 1 : 0;
    } else if (has('replay')) {
        const f = JSON.parse(readFileSync(opt('replay'), 'utf8')) as FaultFile;
        const times = Number(opt('times', '1'));
        const runs: Result[] = [];
        let left = times;
        await Promise.all(workers.map(async (w) => { while (left-- > 0) runs.push(await walk(w, f.seed, f.scene, f.steps, 0)); }));
        const again = runs.filter((r) => r.faults.some((x) => x.name === f.name)).length;
        for (const x of runs[0]!.faults) console.log(`step ${x.step} ${x.name} ${JSON.stringify(x.detail).slice(0, 700)}`);
        console.log(`replay ${f.name}: ${again}/${times}`);
        code = again ? 1 : 0;
    } else if (opt('replay-all')) {
        // run by run over both pages: what comes again is worth a shrink, the rest was chance or the computer
        const times = Number(opt('times', '2'));
        const all = Object.values((JSON.parse(readFileSync(opt('replay-all'), 'utf8')) as { files: Record<string, string> }).files).map((path) => ({ f: JSON.parse(readFileSync(path, 'utf8')) as FaultFile, path, left: times, again: 0, said: '' }));
        const queue = all.flatMap((t) => Array.from({ length: times }, () => t));
        await Promise.all(workers.map(async (w) => {
            for (let t = queue.shift(); t; t = queue.shift()) {
                const x = (await walk(w, t.f.seed, t.f.scene, t.f.steps, 0)).faults.find((y) => y.name === t!.f.name);
                if (x) { t.again++; t.said = JSON.stringify(x.detail).slice(0, 300); }
                if (--t.left === 0) log(`${t.again}/${times} ${t.f.name} seed ${t.f.seed} ${t.f.steps.length} steps ${t.path.split(/[\\/]/).slice(-2).join("/")} ${t.said}`);
            }
        }));
        code = all.some((t) => t.again) ? 1 : 0;
    } else if (opt('shrink-only')) {
        const only = opt('only');
        await shrinkAll(workers, Object.entries((JSON.parse(readFileSync(opt('shrink-only'), 'utf8')) as { files: Record<string, string> }).files).filter(([n]) => !only || n.includes(only)).map(([, f]) => f));
    } else {
        const t0 = Date.now();
        const results: Result[] = [];
        /** the gate's last line; `met`: the faults with their second look, or as the walks met them when there was no time for one */
        const say = (met: Met[], more: Record<string, unknown> = {}): number => {
            const v = verdict(met, knownFaults(), results.reduce((n, r) => n + r.done, 0), results.reduce((n, r) => n + Math.max(r.steps.length, STEPS[0]), 0), { made: results.length, asked: asked() });
            const where = Object.fromEntries(v.faults.map((n) => { const r = results.find((x) => x.faults.some((f) => f.name === n))!; return [n, `seed ${r.seed}, ${r.scene}, step ${r.faults.find((f) => f.name === n)!.step}`]; }));
            console.log(JSON.stringify({ gate: `paths-explore-${GATE}`, ...v, where, notJudged: notJudged(results), steps: results.reduce((n, r) => n + r.done, 0), pageLoads: loads, minutes: Math.round((Date.now() - t0) / 6000) / 10, ...more }));
            return exitCode(v);
        };
        if (GATE) cutShort = (why) => say([...new Set(results.flatMap((r) => r.faults.map((f) => f.name)))].map((name) => ({ name, again: null })), { stopped: why });
        const { files } = await hunt(workers, results);
        if (has('shrink')) await shrinkAll(workers, [...files.values()]);
        if (GATE) process.exit(say(await confirm(workers, results, Number(opt('confirm', plan.confirm)))));
        const names = [...new Set(results.flatMap((r) => r.faults.map((f) => f.name)))];
        console.log(JSON.stringify({ pass: names.length === 0, walks: results.length, notJudged: notJudged(results), steps: results.reduce((n, r) => n + r.done, 0), minutes: Math.round((Date.now() - t0) / 6000) / 10, faults: names }));
        code = names.length ? 1 : 0;
    }
} catch (e) {
    console.error(`explore-paths: ${String((e as Error).stack ?? e).slice(0, 600)}`);
    // the walks made so far are named all the same; a gate that broke is never green
    code = Math.max(1, cutShort?.(`broke: ${String((e as Error).message ?? e).slice(0, 160)}`) ?? 2);
}
process.exit(code);
