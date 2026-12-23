// Lane m93-paths: the steps a pilot takes and what is checked while each is done. A step is data (rules.ts Step): `draw` makes one
// for the state the page is in, `act` does it by the mouse and the keys. What a step finds on the page and picks (a button, a
// saved course) is written back into the step, so a replay presses the same thing though the page around it changed.
import type { Page } from 'playwright';
import { blindTo, came, effectOf, restless } from './answers';
import type { Own, Seen } from './answers';
import type { PageState, Probe } from './page';
import { courseDiff, judgeFlown, judgeStart, LIMITS, moved, judgeProgress, leadsOn, weighted } from './rules';
import type { Fault, Pose, Step } from './rules';

export interface Walk {
    page: Page;
    /** the walk's site with /en */
    base: string;
    /** every POST is refused (the live site): the steps that store something are not drawn */
    readOnly: boolean;
    scenes: string[];
    scene: string;
    /** a scene's own size in the browser of a pilot who flew there before: [s, x, y, z] */
    sizes: Record<string, number[]>;
    fault(inv: string, code: string, detail: Record<string, unknown>): void;
    /** a press the walker cannot judge: named and counted in the walk's result, never taken for a pass */
    notJudged(what: string, why: string): void;
    /** what a press was answered with, for the log of --verbose */
    answered(what: string, by: string): void;
    /** judged after the walk, when its own browser is closed; a fault found there belongs to the step that asked */
    later(check: () => Promise<void>): void;
    /** the scene's browser data in a second browser (only inside `later`): the course a link shows there (scan frame), or why none */
    openFresh(url: string, scene: string): Promise<{ scan: Pose[] | null; why: string | null }>;
    openScene(scene: string): Promise<boolean>;
    settle(): Promise<void>;
}

declare global { interface Window { __walk: { look(): string[]; read(): PageState; begin(): void; watchStart(): void; probe(): Probe; landed(): boolean | null; mark(n: string): boolean; own(): Own | null; buttons(): string[]; off(): string[]; at(n: string): { x: number; y: number; hit: string | null; covered: boolean; window: boolean } | null; cross(): { x: number; y: number; seen: boolean } | null; place(d: number[][]): number[] | null } } }

/** GitHub's machines have no graphics card and nobody works on them: the page draws on the processor and answers later there */
export const SOFTWARE = process.env.WALK_SOFTWARE === '1' || process.env.GITHUB_ACTIONS === 'true';
export const SLOW = SOFTWARE ? 3 : 1;

export const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
export const read = (p: Page): Promise<PageState> => p.evaluate(() => window.__walk.read());
export const probe = (p: Page): Promise<Probe> => p.evaluate(() => window.__walk.probe());

export async function until(p: Page, ms: number, ok: (s: PageState) => boolean, each = 100): Promise<PageState> {
    const t0 = Date.now();
    for (;;) {
        const s = await read(p);
        if (ok(s) || Date.now() - t0 > ms * SLOW) return s;
        await sleep(each);
    }
}

/** The scan's walls come first: they are being built and their box says so, or this machine cannot build them (no WebGPU, one line says it). */
const noWallsYet = (s: PageState): boolean => s.wallsBusy || (SOFTWARE && s.problem === 'walls not built');

/** A click with the mouse where the button is in sight; false when it is not on the page or a window has come over the whole of it (a click
 *  there would press the window: Share's own cross once passed for the answer of Share). Anything else over it is a fault. */
const click = async (w: Walk, name: string, times = 1): Promise<boolean> => (await aim(w, name, times)) === 'hit';

/** The same, and why not: 'gone', or 'missed' when the button moved from under the mouse (the top row jumps while a course is made).
 *  A pilot whose press fell beside it aims once more; a press that landed is never made twice. */
export async function aim(w: Pick<Walk, 'page' | 'fault'>, name: string, times = 1): Promise<'hit' | 'gone' | 'missed'> {
    for (let again = 0; again < 2; again++) {
        const at = await w.page.evaluate((n) => window.__walk.at(n), name);
        if (!at || (at.covered && at.window)) return 'gone';
        if (at.covered) w.fault('I3', `covered:${name}`, { over: at.hit });
        await w.page.mouse.move(at.x, at.y);
        await w.page.mouse.click(at.x, at.y, { clickCount: times });
        // covered: the press was meant to fall on what lies over it; a page that went on to another scene answers nothing
        if (at.covered || (await w.page.evaluate(() => window.__walk.landed()).catch(() => null)) !== false) return 'hit';
    }
    return 'missed';
}

/** Why a press could not be judged, from what `press` gave back; null: it was made. */
const unmade = (made: unknown): string | null => (made === false || made === 'gone' ? 'gone before the press' : made === 'missed' ? 'the button moved from under the mouse twice' : null);

/** The buttons, lists and windows as a pilot sees them: a menu that hangs on a button (the flight mode, Add) is no window of its own,
 *  and Escape that closes it did something. */
export const looks = (w: Walk): Promise<string> => w.page.evaluate(() => window.__walk.look().filter((x) => !x.startsWith('@') && /^(action|top|bar|item|add|ask|exit|testid)=/.test(x)).map((x) => x.split('|').slice(0, 3).join('|')).sort().join('\n'));

const seen = (w: Walk): Promise<Seen> => w.page.evaluate(() => ({ s: window.__walk.read(), look: window.__walk.look(), own: window.__walk.own() }));

/** The page at rest: nothing a known effect is read from changes for a second and a half (the tail of a load lays a course by itself). */
async function atRest(w: Walk): Promise<Seen> {
    const sum = (x: Seen): string => JSON.stringify([x.s.kind, x.s.windows, x.s.on, x.s.id, x.s.gates, !!x.s.progress, x.s.size, x.s.spawn, x.s.serverTracks, x.s.editor?.open, x.s.editor?.flying, x.own?.state]);
    const t0 = Date.now();
    let a = await seen(w);
    for (let since = Date.now(); Date.now() - since < 1500 && Date.now() - t0 < 8000 * SLOW; ) {
        await sleep(250);
        const b = await seen(w);
        if (sum(b) !== sum(a)) since = Date.now();
        a = b;
    }
    return a;
}

/** What changed of all that a known effect is read from, in one line. */
function brief(a: Seen, b: Seen): string {
    const of = (x: Seen): Record<string, unknown> => ({ kind: x.s.kind, windows: x.s.windows.join('+'), on: x.s.on, course: x.s.id, size: x.s.size, making: !!x.s.progress, editor: x.s.editor?.open, flying: x.s.editor?.flying, said: x.s.editor?.said, selected: x.s.editor?.selected, own: x.own?.shown && x.own.state });
    const [p, q] = [of(a), of(b)];
    const line = b.s.messages.filter((m) => !a.s.messages.includes(m)).map((m) => `'${m.slice(0, 60)}'`);
    return [...Object.keys(p).filter((k) => p[k] !== q[k]).map((k) => `${k} ${p[k]} -> ${q[k]}`), ...line].join(', ').slice(0, 220);
}

/**
 * I3: a key or a button must do something. A press with a known effect is judged by that effect; any other by what it brings, against an
 * equal wait without a press just before (answers.ts). `what`: a button by its name, or 'key:KeyP'.
 */
async function pressed(w: Walk, what: string, press: () => Promise<unknown>, code = `nothing:${what}`): Promise<void> {
    const effect = effectOf(what);
    const blind = blindTo(what, SOFTWARE);
    const limit = LIMITS.answerMs * SLOW;
    if (!what.startsWith('key:')) await w.page.evaluate((n) => window.__walk.mark(n), what);
    if (effect && !blind) {
        const a = await atRest(w);
        const skip = effect.skip?.(a);
        const most = Math.min(limit, (effect.ms ?? LIMITS.answerMs) * SLOW);
        const t0 = Date.now();
        const not = unmade(await press());
        if (not) return w.notJudged(what, not);
        if (skip) return w.notJudged(what, skip);
        for (;;) {
            const b = await seen(w).catch(() => null);
            if (!b || b.s.kind === 'loading') return w.notJudged(what, 'the page loads another scene');
            const told = effect.told(a, b);
            if (told === 'yes') return w.answered(what, brief(a, b));
            if (told !== 'no') return w.notJudged(what, told.why);
            if (b.s.kind === 'crash') return w.notJudged(what, 'the drone crashed meanwhile');
            if (Date.now() - t0 < most) { await sleep(80); continue; }
            if (effect.line && a.s.messages.some((m) => effect.line!.test(m))) return w.notJudged(what, 'the line that answers stood there already');
            if (/course|Key[TGB]$/.test(what) && noWallsYet(b.s)) return w.notJudged(what, 'the scan has no walls yet');
            return w.fault('I3', code, { waitedMs: most, judged: 'its own effect', before: a.own, after: b.own, windows: b.s.windows, on: [a.s.on, b.s.on], messages: b.s.messages, said: b.s.editor?.said });
        }
    }
    if (blind) {
        await press();
        await sleep(500);
        return w.notJudged(what, blind);
    }
    // the equal wait, from a page at rest (the tail of an opening is no noise of the page): what comes and goes in it by itself is no
    // answer afterwards
    const samples = [(await atRest(w)).look];
    for (const t0 = Date.now(); Date.now() - t0 < limit; await sleep(250)) samples.push((await seen(w)).look);
    const a = await seen(w);
    samples.push(a.look);
    const noise = restless(samples);
    const st = a.own?.state.split('|') ?? [];
    const chosen = !!a.own && (a.own.chosen || st[1] === 'true' || st[2] === 'true' || /(^|\s)(active|on)(\s|$)/.test(st[0] ?? ''));
    const t0 = Date.now();
    const not = unmade(await press());
    if (not) return w.notJudged(what, not);
    while (Date.now() - t0 < limit) {
        const b = await seen(w).catch(() => null);
        if (!b || b.s.kind === 'loading') return; // the page is loading another scene: that is an answer
        if (b.s.kind === 'crash') return w.notJudged(what, 'the drone crashed meanwhile');
        const new_ = came(a.look, b.look, noise);
        if (new_.length) return w.answered(what, new_.slice(0, 3).join(' ').slice(0, 160));
        await sleep(80);
    }
    if (chosen) return w.notJudged(what, 'chosen already');
    w.fault('I3', code, { waitedMs: limit, judged: 'nothing came', restless: [...noise].slice(0, 12) });
}

/** Waits for a making to end, judges its line (I2) and its end (I4); a making over the limit is cancelled as a pilot would. */
async function making(w: Walk, before: PageState, asked: Record<string, unknown>): Promise<void> {
    const t0 = Date.now();
    await until(w.page, 4000, (s) => !!s.progress || s.kind === 'noroom' || s.kind === 'question' || s.id !== before.id, 60);
    const ended = (s: PageState): boolean => !s.progress && s.kind !== 'making';
    let s = await until(w.page, LIMITS.progressMs + 6000, ended, 200);
    const j = judgeProgress((await probe(w.page)).progress, SLOW);
    if (noWallsYet(s)) return;
    if (j.code) w.fault('I2', `${j.code}`, { ...j, asked });
    if (!ended(s)) {
        await w.page.keyboard.press('Escape');
        s = await until(w.page, LIMITS.closeMs + 1000, ended);
        if (!ended(s)) w.fault('I7', 'making-not-cancelled', { line: s.progress });
        return;
    }
    s = await until(w.page, 1200, (x) => x.kind === 'noroom' || (x.id !== before.id && x.gates > 0));
    if (s.kind === 'question') return;
    if (!s.box && s.gates > 0) await spawnCheck(w);
    if (s.box && leadsOn(s.box)) return;
    if (s.box) w.fault('I4', 'refused', { text: s.box, asked, ms: Date.now() - t0 });
    else if (s.gates === 0 || (s.id === before.id && s.gates === before.gates)) w.fault('I4', 'no-course', { problem: s.problem, said: s.editor?.said, messages: s.messages, asked, gates: s.gates });
}

/** The dialog, filled as the step says, and the main button. */
async function fillDialog(w: Walk, st: Step): Promise<Record<string, unknown> | null> {
    const s = await until(w.page, 5000, (x) => x.kind === 'dialog' || x.kind === 'question');
    if (s.kind === 'question') {
        await click(w, 'ask=yes');
        if ((await until(w.page, 3000, (x) => x.kind === 'dialog')).kind !== 'dialog') return null;
    } else if (s.kind !== 'dialog') {
        w.fault('I3', 'no-dialog', { kind: s.kind, windows: s.windows, messages: s.messages, said: s.editor?.said });
        return null;
    }
    if (st.level) await click(w, `action=gen-level-${st.level}`);
    if (st.where) await click(w, `action=gen-where-${st.where}`);
    const gaps = st.gaps as [number, number] | null;
    if (gaps) {
        for (const [id, v] of [['gen-gap-min', gaps[0]], ['gen-gap-max', gaps[1]]] as const) {
            if (!(await click(w, `testid=${id}`, 3))) continue;
            await w.page.keyboard.type(String(v));
        }
        // the numbers of a pilot stand as typed, or the page says what it changed them to
        const got = await w.page.evaluate(() => ['gen-gap-min', 'gen-gap-max'].map((i) => (document.querySelector(`[data-testid=${i}]`) as HTMLInputElement | null)?.value ?? null));
        if (got[0] !== null && (got[0] !== String(gaps[0]) || got[1] !== String(gaps[1]))) w.fault('I6', 'gap-field', { typed: gaps, field: got });
    }
    const count = w.page.locator('[data-testid=gen-count], [data-testid=gen-gates]');
    if (st.count && (await count.count())) {
        await count.first().click({ clickCount: 3 });
        await w.page.keyboard.type(String(st.count));
    }
    return { level: st.level ?? null, where: st.where ?? null, gaps, count: st.count ?? null };
}

async function generate(w: Walk, st: Step): Promise<void> {
    const before = await read(w.page);
    const asked = await fillDialog(w, st);
    if (!asked) return;
    await click(w, 'action=gen-build');
    await making(w, before, asked);
}

/** I5: from `go` on, the first frame that flies gives the start; judged against gate 1 as it stands on screen. */
async function startCheck(w: Walk, go: () => Promise<unknown>): Promise<void> {
    await w.page.evaluate(() => window.__walk.watchStart());
    await go();
    const t0 = Date.now();
    let p = await probe(w.page);
    while (!p.flown && Date.now() - t0 < 4000) { await sleep(60); p = await probe(w.page); }
    const s = await read(w.page);
    if (!p.flown || !s.flown[0]) return;
    // the first frame may still show the drone where it was: the start is judged where the pilot finds himself half a second later
    await sleep(500);
    const now = await read(w.page);
    if (now.kind === 'crash' || !now.drone) return;
    const j = judgeFlown(now.drone, p.flown.pose, spawnPose(s), s.flown[0], s.bounds);
    if (!j.ok) w.fault('I5', j.code!, { ...j, drone: now.drone.pos.map((v) => Math.round(v * 10) / 10), firstFrame: p.flown.pose.pos.map((v) => Math.round(v * 10) / 10), gate1: s.flown[0].pos.map((v) => Math.round(v * 10) / 10), spawn: s.spawn?.map((v) => Math.round(v * 10) / 10), size: s.size });
}

/** The start the page keeps (key R goes there). Its yaw: 0 looks at -z and grows to +x (a turn about -y). */
function spawnPose(s: PageState): Pose | null {
    if (!s.spawn) return null;
    const half = ((s.spawn[3] ?? 0) * Math.PI) / 360;
    return { pos: s.spawn.slice(0, 3), quat: [Math.cos(half), 0, -Math.sin(half), 0] };
}

/** I5 while flying: a course laid under the drone sets the start (key R goes there) and leaves the drone where it is. */
async function spawnCheck(w: Walk): Promise<void> {
    const s = await read(w.page);
    const start = spawnPose(s);
    if (!s.on || !s.flown[0] || !s.spawn || !start || s.editor?.open) return;
    const j = judgeStart(start, s.flown[0], s.bounds);
    if (!j.ok) w.fault('I5', `spawn-${j.code}`, { ...j, spawn: s.spawn.map((v) => Math.round(v * 10) / 10), gate1: s.flown[0].pos.map((v) => Math.round(v * 10) / 10), size: s.size, source: s.source });
}

const TEXT = 'We was generating here, press P and G: 1 gate, SHIFT works? wasd WASD qe 90';

/** Types as a pilot does (each key goes down and up); I6: the words land in the field and nothing else hears them. */
async function typeText(w: Walk, field: string | null): Promise<void> {
    if (field) {
        const f = w.page.locator(field);
        if (!(await f.count())) return;
        await f.first().scrollIntoViewIfNeeded().catch(() => undefined);
        const b = await f.first().boundingBox({ timeout: 1000 }).catch(() => null); // the form may close under the walker (its thanks after a send)
        if (!b) return;
        await w.page.mouse.click(b.x + b.width / 2, b.y + Math.min(b.height / 2, 20));
        await sleep(120);
    }
    const a = await read(w.page);
    if (field && !a.text) w.fault('I6', 'click-no-focus', { field, lock: a.lock });
    const value = (): Promise<string | null> => (field ? w.page.evaluate((f) => (document.querySelector(f) as HTMLInputElement | null)?.value ?? null, field) : Promise.resolve(null));
    const was = await value();
    for (const c of field ? TEXT : 'wasd We') await w.page.keyboard.press(c === ' ' ? 'Space' : c, { delay: 8 });
    await w.page.keyboard.down('w');
    await sleep(500);
    await w.page.keyboard.up('w');
    const b = await read(w.page);
    if (!field && a.windows.length && !b.windows.length) return; // the window closed by itself (the thanks after a send): the last keys were the flight's
    const now = await value();
    if (field && a.text && !((now ?? '').includes(TEXT) && (now ?? '').length === (was ?? '').length + TEXT.length + 1)) w.fault('I6', 'text-lost', { typed: TEXT, field: now });
    const drone = moved(a.drone?.pos, b.drone?.pos);
    const eye = moved(a.editor?.eye, b.editor?.eye);
    if (drone > LIMITS.typeMoveM) w.fault('I6', 'drone-moved', { metres: Math.round(drone * 100) / 100, paused: a.paused, focusInField: a.text, windows: a.windows });
    if (eye > LIMITS.typeMoveM) w.fault('I6', 'camera-moved', { metres: Math.round(eye * 100) / 100, focusInField: a.text, windows: a.windows });
    if (b.kind !== a.kind || b.windows.join() !== a.windows.join() || (b.editor?.open ?? false) !== (a.editor?.open ?? false)) w.fault('I6', 'page-changed', { from: a.kind, to: b.kind, windows: b.windows, progress: b.progress });
}

const openMenu = async (w: Walk): Promise<boolean> => {
    if ((await read(w.page)).kind === 'menu') return true;
    await w.page.keyboard.press('KeyP');
    return (await until(w.page, 2500, (s) => s.kind === 'menu')).kind === 'menu';
};
/** An item of the pause menu, under More when it is not in the first list. */
const menuItem = async (w: Walk, id: string): Promise<boolean> => {
    if (!(await openMenu(w))) return false;
    if (await click(w, `action=${id}`)) return true;
    await click(w, 'action=menu-more');
    await sleep(150);
    return click(w, `action=${id}`);
};

/** The last window closed by its own cross; false when it has none. A cross that does nothing is a fault. */
export async function byCross(w: Walk, s: PageState): Promise<boolean> {
    const at = await w.page.evaluate(() => window.__walk.cross());
    if (!at) return false;
    if (!at.seen) w.fault('I7', `cross-out-of-sight:${s.windows[s.windows.length - 1] ?? s.kind}`, { windows: s.windows });
    await w.page.mouse.click(at.x, at.y);
    const e = await until(w.page, LIMITS.closeMs, (x) => x.windows.join() !== s.windows.join() || x.kind !== s.kind);
    if (e.windows.join() === s.windows.join() && e.kind === s.kind) w.fault('I7', `cross-does-nothing:${s.windows[s.windows.length - 1] ?? s.kind}`, { windows: s.windows });
    return true;
}

/** The gates of a saved course as the server holds them (scan frame). */
const stored = (w: Walk, id: string, version: number): Promise<Pose[] | null> => w.page.evaluate(async ([i, v]) => {
    const r = await fetch(`/api/tracks/${i}/v${v}`);
    return r.ok ? ((await r.json()) as { gates: { pos: number[]; quat: number[] }[] }).gates.map((q) => ({ pos: q.pos, quat: q.quat })) : null;
}, [id, String(version)] as const);

const same = (w: Walk, code: string, a: Pose[] | null, b: Pose[] | null, more: Record<string, unknown> = {}): void => {
    const d = courseDiff(a, b);
    if (d) w.fault('I8', `${code}-${d.code}`, { ...d.detail, ...more });
};

/** The steps by name. Each returns false when the page is in no state for it (a replay with fewer steps): then nothing was done. */
export const ACTS: Record<string, (w: Walk, st: Step, s: PageState) => Promise<boolean | void>> = {
    place: async (w, st, s) => {
        if (s.kind !== 'flying') return false;
        return !!(await w.page.evaluate((d) => window.__walk.place(d), st.draws as number[][]));
    },
    returning: async (w, st) => {
        // on a page of the same address that is not the simulator, so nothing writes over it
        const [s, ...t] = st.size as number[];
        await w.page.goto(`${w.base.replace(/\/en$/, '')}/api/health`);
        await w.page.evaluate(([id, v]) => {
            const doc = JSON.parse(localStorage.getItem('gsfpv.prefs.v1') ?? 'null') as { settings?: { scene?: Record<string, Record<string, unknown>> } } | null;
            if (!doc?.settings) throw new Error('returning: no settings of the pilot in this browser');
            const all = (doc.settings.scene ??= {});
            (all[id] ??= {})['scene.transform'] = v;
            localStorage.setItem('gsfpv.prefs.v1', JSON.stringify(doc));
        }, [w.scene, { s, t }] as const);
        await w.openScene(w.scene);
        const e = await read(w.page);
        if (Math.abs((e.size ?? 0) - s!) > 1e-3) w.fault('I10', 'size-not-kept', { stored: s, page: e.size });
    },
    look: async (w) => { await w.page.mouse.click(768, 440); await sleep(250); },
    hold: async (w, st, s) => {
        if (s.kind !== 'flying' && s.kind !== 'edfly' && s.kind !== 'editor') return false;
        if (st.arm) await w.page.keyboard.press('Space');
        await w.page.keyboard.down(st.key as string);
        await sleep(st.ms as number);
        await w.page.keyboard.up(st.key as string);
    },
    generate: async (w, st, s) => {
        if (st.by === 'menu') {
            if (s.kind !== 'flying' && s.kind !== 'menu') return false;
            if (!(await menuItem(w, 'pause.course'))) return void w.fault('I3', 'no-menu-item:pause.course', {});
        } else if (st.by === 'editor') {
            if (s.kind !== 'editor') return false;
            await click(w, 'top=course');
            await sleep(200);
            if (!(await click(w, 'item=generate'))) return void w.fault('I3', 'no-menu-item:generate', {});
        } else {
            if (s.kind !== 'flying') return false;
            await w.page.keyboard.press(st.by as string);
        }
        await generate(w, st);
    },
    grow: async (w, _st, s) => {
        // the box's own way on: 'build with the level's distances', 'a larger scene' ...
        if (s.kind !== 'noroom' || !(await click(w, 'action=gen-noroom-grow'))) return false;
        await making(w, s, { by: 'the button of the box', box: s.box });
    },
    level: async (w, st, s) => {
        if (s.kind !== 'flying' && s.kind !== 'menu') return false;
        if (!(await openMenu(w))) return false;
        const b = (await w.page.evaluate(() => window.__walk.buttons())).find((n) => n.endsWith(`-${st.level}`));
        if (!b) return false;
        await click(w, b);
        // with no course on screen the level is a setting for the next one: nothing is made
        if (s.gates) await making(w, s, { level: st.level, by: 'menu level' });
    },
    edit: async (w, st, s) => {
        if (s.kind !== 'flying') return false;
        const none = s.gates === 0;
        if (st.by === 'menu') { if (!(await menuItem(w, 'pause.course.edit'))) return false; } else await w.page.keyboard.press('Shift+KeyB');
        if (none) await making(w, s, { by: 'edit with no course' });
        const e = await until(w.page, 5000, (x) => x.editor?.open === true || x.kind === 'noroom');
        if (!e.editor?.open && !none && !noWallsYet(e)) w.fault('I3', 'editor-not-open', { messages: e.messages, progress: e.progress, problem: e.problem });
    },
    pick: async (w, st, s) => {
        if (s.kind !== 'editor' || !s.gates) return false;
        // to the gate drawn by the bar's own arrows, at most a few presses: the start is gate 1, reached by Tab or prev
        const n = s.scan?.length ?? s.gates;
        const want = Math.min(n - 1, Math.floor((st.gate as number) * n));
        for (let i = 0; i < 12; i++) {
            const at = (await read(w.page)).editor!.selected;
            if (at === want) return;
            const fwd = ((want - at + n) % n) <= n / 2;
            if (!(await click(w, fwd ? 'bar=next' : 'bar=prev'))) await w.page.keyboard.press(fwd ? 'Tab' : 'Shift+Tab');
            await sleep(60);
        }
    },
    nudge: async (w, st, s) => {
        if (s.kind !== 'editor' || !s.gates) return false;
        for (let i = 0; i < (st.n as number); i++) await w.page.keyboard.press(st.key as string);
        await sleep(300);
        const e = await read(w.page);
        if (!courseDiff(s.scan, e.scan) && JSON.stringify(s.scan) === JSON.stringify(e.scan) && e.editor?.said === s.editor?.said && !s.text) w.fault('I3', `nothing:${st.key}`, { said: e.editor?.said, selected: e.editor?.selected });
    },
    drag: async (w, st, s) => {
        if (s.kind !== 'editor') return false;
        const [x, y, dx, dy] = st.at as number[];
        await w.page.mouse.move(x!, y!);
        await w.page.mouse.down({ button: st.button as 'left' | 'right' });
        await w.page.mouse.move(x! + dx!, y! + dy!, { steps: 6 });
        await w.page.mouse.up({ button: st.button as 'left' | 'right' });
        await sleep(200);
    },
    addGate: async (w, st, s) => {
        if (s.kind !== 'editor') return false;
        await click(w, 'top=add');
        await sleep(200);
        const kinds = (await w.page.evaluate(() => window.__walk.buttons())).filter((n) => n.startsWith('add='));
        const kind = (st.kind as string | undefined) ?? kinds[Math.floor((st.n as number) * kinds.length)];
        if (!kind) {
            const now = await read(w.page);
            if (![now.editor?.said ?? '', ...now.messages].some((x) => /course is full/i.test(x))) w.fault('I3', 'no-add-list', { said: now.editor?.said });
            return;
        }
        st.kind = kind;
        await click(w, kind);
        await sleep(150);
        const [x, y] = st.at as number[];
        await pressed(w, 'add-click', () => w.page.mouse.click(x!, y!));
    },
    undo: async (w, st, s) => {
        if (s.kind !== 'editor') return false;
        const back = JSON.stringify(s.scan);
        await w.page.keyboard.press(st.redo ? 'Control+KeyY' : 'Control+KeyZ');
        await sleep(300);
        const e = await read(w.page);
        if (!st.redo && !s.text && s.editor?.changed && JSON.stringify(e.scan) === back && e.editor?.said === s.editor.said) w.fault('I3', 'nothing:undo', { said: e.editor.said });
    },
    edFly: async (w, st, s) => {
        if (s.kind !== 'editor' || !s.gates || (st.by === 'key' && s.text)) return false; // Space in a field is a letter
        await startCheck(w, async () => {
            if (st.by === 'key') await w.page.keyboard.press('Space'); else await click(w, 'top=fly');
            const e = await until(w.page, LIMITS.answerMs, (x) => x.editor?.flying === true || x.kind === 'question');
            if (!e.editor?.flying && e.kind !== 'question') w.fault('I3', 'nothing:editor-fly', { said: e.editor?.said, kind: e.kind });
        });
    },
    edBack: async (w, st, s) => {
        if (s.kind !== 'edfly') return false;
        if (st.by === 'top') {
            await click(w, 'top=fly');
            const x = await until(w.page, LIMITS.closeMs + 500, (q) => q.kind === 'editor' || q.kind === 'question');
            if (x.kind === 'edfly') w.fault('I7', 'editor-flight-not-left-by-its-button', { kind: x.kind });
            return;
        }
        const seen = await looks(w);
        await w.page.keyboard.press('Escape');
        const back = (x: PageState): boolean => x.kind === 'editor' || x.kind === 'question';
        let e = await until(w.page, LIMITS.closeMs + 500, back);
        if (!back(e) && (await looks(w)) !== seen) { // one Escape closes one thing: the opened walls box first
            await w.page.keyboard.press('Escape');
            e = await until(w.page, LIMITS.closeMs + 500, back);
        }
        if (!back(e)) w.fault('I7', 'editor-flight-not-left', { kind: e.kind });
    },
    edSave: async (w, _st, s) => {
        if (s.kind !== 'editor' || !s.gates) return false;
        const mine = s.scan;
        const name = async (): Promise<boolean> => {
            const f = w.page.locator('.ce-name');
            if (!(await f.count()) || !(await f.first().isVisible()) || (await f.first().inputValue())) return false;
            await f.first().click();
            await w.page.keyboard.type('Walker');
            return true;
        };
        const posted = w.page.waitForResponse((r) => /\/api\/tracks/.test(r.url()) && r.request().method() === 'POST', { timeout: 7000 * SLOW }).then((r) => r.status(), () => null);
        await click(w, 'top=save');
        await sleep(500);
        if (await name()) await click(w, 'top=save');
        let e = await until(w.page, 1500, (x) => x.kind === 'question');
        if (e.kind === 'question') { await click(w, 'ask=yes'); }
        // a course with warnings asks in the editor's own window (panel.ts askSave): saved as it is, as a pilot who knows them
        await click(w, 'testid=save-as-is');
        const code = await posted;
        await sleep(400);
        e = await read(w.page);
        if (code === null) {
            if (e.editor?.said === s.editor?.said && !e.messages.length && e.kind === s.kind) w.fault('I3', 'nothing:save', { said: e.editor?.said, problems: e.problem });
            return;
        }
        if (code >= 400) return void w.fault('I8', 'save-refused', { status: code, said: e.editor?.said });
        const id = e.id ?? e.saved;
        const v = await w.page.evaluate(() => (window as unknown as { __gsfpv: { course: { track: { version: number } | null } } }).__gsfpv.course.track?.version ?? 1);
        if (id) same(w, 'save', mine, await stored(w, id, v), { id });
    },
    edExit: async (w, st, s) => {
        if (s.kind !== 'editor') return false;
        if (st.by === 'key') await w.page.keyboard.press('Escape'); else await click(w, 'top=exit');
        const out = (x: PageState): boolean => x.kind === 'question' || !x.editor?.open;
        let e = await until(w.page, LIMITS.closeMs, out);
        // one Escape does one thing: out of the name's field, the warning away, the gate given up, then the editor
        for (let i = 0; i < 3 && st.by === 'key' && !out(e); i++) { await w.page.keyboard.press('Escape'); e = await until(w.page, LIMITS.closeMs, out); }
        if (e.kind === 'question') {
            await click(w, 'exit=leave');
            e = await until(w.page, LIMITS.closeMs, (x) => !x.editor?.open);
        }
        if (e.editor?.open) w.fault('I7', 'editor-not-closed', { kind: e.kind, said: e.editor.said, windows: e.windows });
    },
    reset: async (w, _st, s) => {
        if (s.kind !== 'flying' || !s.on || !s.gates) return false;
        await startCheck(w, async () => { await w.page.keyboard.press('KeyR'); await sleep(250); });
    },
    save: async (w, _st, s) => {
        if ((s.kind !== 'flying' && s.kind !== 'menu') || !s.gates || s.source !== 'generated') return false;
        const posted = w.page.waitForResponse((r) => /\/api\/tracks$/.test(r.url()) && r.request().method() === 'POST', { timeout: 7000 * SLOW }).then(async (r) => ({ status: r.status(), body: await r.json().catch(() => null) as { id?: string; version?: number } | null }), () => null);
        if (!(await menuItem(w, 'pause.course.save'))) return false;
        const r = await posted;
        if (!r) return void w.fault('I3', 'nothing:pause.course.save', { messages: (await read(w.page)).messages });
        if (r.status >= 400) return void w.fault('I8', 'save-refused', { status: r.status, body: r.body });
        if (r.body?.id) same(w, 'save', s.scan, await stored(w, r.body.id, r.body.version ?? 1), { id: r.body.id });
    },
    load: async (w, st, s) => {
        if ((s.kind !== 'flying' && s.kind !== 'menu') || s.serverTracks < 1) return false;
        if (!(await menuItem(w, 'pause.course.list'))) return false;
        await until(w.page, 3000, (x) => x.kind === 'window');
        const rows = w.page.locator('[data-action="course-list-pick"]:visible');
        const n = await rows.count();
        if (!n) return void w.fault('I3', 'empty-course-list', { serverTracks: s.serverTracks });
        // by the mouse where the row is, as a pilot does: the driver's own click waits for a page that stands still and gives up
        const at = await rows.nth(Math.floor((st.n as number) * n)).boundingBox().catch(() => null);
        if (!at) return void w.fault('I3', 'course-row-gone', { rows: n });
        await w.page.mouse.click(at.x + at.width / 2, at.y + at.height / 2);
        if ((await until(w.page, LIMITS.closeMs, (x) => !x.windows.includes('course-list'))).windows.includes('course-list')) return void w.fault('I3', 'nothing:course-list-pick', { rows: n, at });
        const e = await until(w.page, 12_000, (x) => x.source === 'server' && x.gates > 0 && x.kind === 'flying' && !x.progress);
        if (noWallsYet(e)) return;
        if (e.source !== 'server' || !e.gates) return void w.fault('I3', 'course-not-loaded', { problem: e.problem, messages: e.messages, kind: e.kind, progress: e.progress });
        const [id, v] = await w.page.evaluate(() => { const t = (window as unknown as { __gsfpv: { course: { track: { id: string; version: number } } } }).__gsfpv.course.track; return [t.id, t.version] as const; });
        same(w, 'load', await stored(w, id, v), e.scan, { id });
        await spawnCheck(w);
    },
    toggle: async (w, _st, s) => {
        if (s.kind !== 'flying') return false;
        await pressed(w, 'key:Shift+KeyT', () => w.page.keyboard.press('Shift+KeyT'), 'nothing:Shift+T');
        await until(w.page, 8000, (x) => !x.progress, 200);
    },
    share: async (w, _st, s) => {
        if (s.kind !== 'flying') return false;
        await w.page.keyboard.press('KeyL');
        const f = w.page.locator('[data-testid=share-url]');
        const url = await f.first().waitFor({ state: 'visible', timeout: 6000 * SLOW }).then(() => sleep(900)).then(() => f.first().inputValue(), () => null);
        if (!url) return void w.fault('I3', 'no-share-link', { messages: (await read(w.page)).messages });
        await w.page.keyboard.press('Escape');
        if (!s.gates || !s.on) return;
        const scene = w.scene;
        w.later(async () => {
            const other = await w.openFresh(url, scene).catch((e: Error) => ({ scan: null, why: `the link's page: ${e.message.slice(0, 120)}` }));
            same(w, 'link', s.scan, other.scan, { url: url.replace(/^https?:\/\/[^/]+/, ''), why: other.why });
        });
    },
    report: async (w, st, s) => {
        if (st.by === 'menu') { if (s.kind !== 'flying' && s.kind !== 'menu') return false; if (!(await menuItem(w, 'pause.feedback'))) return false; }
        else if (st.by === 'top') { if (s.kind !== 'flying' && s.kind !== 'editor' && s.kind !== 'edfly') return false; if (!(await click(w, 'action=open-feedback'))) return false; }
        else { if (s.kind !== 'flying' && s.kind !== 'edfly') return false; await w.page.keyboard.press('KeyB'); }
        const f = await until(w.page, 3000, (x) => x.windows.some((n) => /feedback/.test(n)));
        if (!f.windows.some((n) => /feedback/.test(n))) return void w.fault('I3', `nothing:report-${st.by}`, { kind: f.kind, messages: f.messages });
        await sleep(250);
        await typeText(w, st.field as string | null);
    },
    typeMore: async (w, st, s) => {
        if (!s.windows.length) return false; // no window to type into: W A S D then fly the drone, as they should
        await typeText(w, (st.field as string | null) ?? null);
    },
    send: async (w, _st, s) => {
        if (s.windows[s.windows.length - 1] !== 'feedback') return false; // another window lies over the form
        if (s.kind !== 'form' || !(await w.page.locator('[data-action=feedback-send]').count())) return false; // sent already: the thanks stand there
        const text = await w.page.evaluate(() => (document.querySelector('#fb-message') as HTMLTextAreaElement | null)?.value ?? '');
        const got = w.page.waitForRequest((r) => /\/api\/report/.test(r.url()) && r.method() === 'POST', { timeout: 15_000 * SLOW }).then((r) => r.postData() ?? '', () => null);
        const button = w.page.locator('[data-action=feedback-send]');
        if (await button.isDisabled().catch(() => true)) return false; // on its way already
        await click(w, 'action=feedback-send');
        // with no words the form asks for them and sends nothing; with words the button says it is sending while the report is made
        if (!text.trim()) { if (!(await w.page.locator('[data-testid=fb-status]').first().textContent().catch(() => ''))) w.fault('I3', 'nothing:feedback-send', { text }); return; }
        const body = await got;
        const e = await read(w.page);
        if (body !== null && text && !body.includes(JSON.stringify(text.trim()).slice(1, -1).slice(0, 60))) w.fault('I6', 'report-text-lost', { text, sent: body.slice(0, 200) });
        if (body === null && !(await w.page.locator('[data-testid=fb-status]').first().textContent().catch(() => ''))) w.fault('I3', 'report-not-sent', { kind: e.kind, waitedMs: 15_000 });
    },
    hotkey: async (w, st, s) => {
        // a key of the flight's table pressed whatever is open: over a window nothing behind it may answer
        const what = `key:${st.key}`;
        // with nothing open the key's own effect is judged; a key with no known effect is named as not judged
        if (s.kind === 'flying' && !s.paused && !s.text && !s.progress && !s.editor?.open && !s.windows.length) {
            if (effectOf(what)) return pressed(w, what, () => w.page.keyboard.press(st.key as string), `nothing:${st.key}`);
            w.notJudged(what, 'no known effect');
        }
        await w.page.keyboard.press(st.key as string);
        await sleep(500);
        const e = await read(w.page);
        const behind = s.kind === 'form' || s.kind === 'window' || s.kind === 'dialog' || s.kind === 'menu';
        const own = e.kind === s.kind && e.windows.join() === s.windows.join();
        if (behind && s.kind !== 'menu' && own && ((e.editor?.open ?? false) !== (s.editor?.open ?? false) || (!!e.progress && !s.progress) || e.on !== s.on || moved(e.drone?.pos, s.drone?.pos) > 1 || e.size !== s.size)) {
            w.fault('I6', `behind-window:${st.key}`, { over: s.windows, editor: e.editor?.open, progress: e.progress, on: [s.on, e.on], size: [s.size, e.size] });
        }
    },
    press: async (w, st, s) => {
        const all = await w.page.evaluate(() => window.__walk.buttons());
        const off = await w.page.evaluate(() => window.__walk.off());
        for (const n of off) w.notJudged(n, 'switched off');
        const name = (st.button as string | undefined) ?? all[Math.floor((st.n as number) * all.length)];
        if (!name || !all.includes(name)) return false;
        st.button = name;
        if (name === 'button.btn' && s.windows.includes('radio')) return false; // asks the browser for a USB device: no chooser in a headless one
        const at = await w.page.evaluate((n) => window.__walk.at(n), name);
        if (at?.covered && at.window) return false; // behind a window: not there for a pilot
        await pressed(w, name, () => aim(w, name));
    },
    escape: async (w, _st, s) => {
        if (s.kind === 'loading' || s.kind === 'crash') return false;
        const seen = await looks(w);
        await w.page.keyboard.press('Escape');
        const depth = (x: PageState): string => `${x.kind}|${x.windows.join()}|${x.editor?.open}|${x.editor?.flying}|${!!x.progress}`;
        const e = await until(w.page, LIMITS.closeMs, (x) => depth(x) !== depth(s));
        // a chosen gate or an armed Add is given up first: the editor says so
        if (depth(e) !== depth(s) || (s.kind === 'editor' && (e.editor?.said !== s.editor?.said || e.editor?.selected !== s.editor?.selected))) return;
        if ((await looks(w)) !== seen) return;
        w.fault('I7', `escape-does-nothing:${s.windows[s.windows.length - 1] ?? s.kind}`, { kind: s.kind, windows: s.windows, focusInField: s.text });
        // the walk goes on as the pilot would: by the cross
        await byCross(w, s);
    },
    resize: async (w, st, s) => {
        if (s.kind !== 'flying') return false;
        for (let i = 0; i < (st.n as number); i++) { await w.page.keyboard.press(st.key as string); await sleep(120); }
        const e = await until(w.page, 6000, (x) => x.size !== s.size && !x.progress, 200);
        if (e.size === s.size) w.fault('I3', `nothing:${st.key}`, { size: e.size });
        await sleep(600);
    },
    scene: async (w, st, s) => {
        if (s.kind === 'loading') return false;
        await w.openScene(st.scene as string);
    },
    reload: async (w, _st, now) => {
        if (now.kind !== 'flying') return false;
        // a size just changed is stored a moment later: what the reload must keep is read when the page has written it
        await sleep(1200 * SLOW);
        const s = await read(w.page);
        await w.page.reload({ waitUntil: 'load', timeout: 60_000 });
        await w.settle();
        if (s.link && s.on && s.gates) {
            // a link's course is made again, part by part: as long as a making may take, and still for two seconds
            const t0 = Date.now();
            for (let quiet = 0; quiet < 2000 && Date.now() - t0 < 60_000; await sleep(200)) { const x = await read(w.page); quiet = x.gates > 0 && !x.progress && x.kind !== 'making' ? quiet + 200 : 0; }
        }
        else await until(w.page, 4000, (x) => x.serverTracks >= 0, 200);
        const e = await read(w.page);
        // the pilot's settings only: the store's own time and the list of scenes flown change by themselves
        const prefs = (x: PageState): string => { try { return JSON.stringify((JSON.parse(x.store['gsfpv.prefs.v1'] ?? '{}') as { settings?: unknown }).settings ?? null); } catch { return 'unreadable'; } };
        if (prefs(s) !== prefs(e)) w.fault('I10', 'settings', { before: prefs(s).slice(0, 700), after: prefs(e).slice(0, 700) });
        if (e.serverTracks >= 0 && e.serverTracks < s.serverTracks) w.fault('I10', 'saved-courses', { before: s.serverTracks, after: e.serverTracks });
        if (s.link && s.on && s.gates) same(w, 'reload', s.scan, e.scan, { link: s.link, problem: e.problem, progress: e.progress, on: e.on, messages: e.messages });
    }
};

/** Steps that load a scene or build a course: their long frames are the load's (I9 leaves them out). */
export const LOADS = new Set(['returning', 'grow', 'scene', 'reload', 'generate', 'level', 'edit', 'load', 'toggle', 'share', 'resize']);
const STORES = new Set(['save', 'edSave', 'send']);

const GAPS: readonly (readonly [[number, number] | null, number])[] = [[null, 5], [[10, 17], 2], [[7, 17], 2], [[15, 30], 1], [[5, 9], 1], [[12, 13], 1]];
const FIELDS = ['#fb-message', '#fb-message', '#fb-contact', null] as const;

/** The next step for this state, drawn from the seed. */
export function draw(r: () => number, s: PageState, w: Pick<Walk, 'readOnly' | 'scenes'>, focus = ''): Step {
    const one = <T>(a: readonly T[]): T => a[Math.floor(r() * a.length)]!;
    const gen = (by: string): Step => ({ op: 'generate', by, level: one(['beginner', 'medium', 'pro']), where: weighted(r(), [['here', 4], ['scan', 2], [s.gates ? 'add' : 'here', by === 'editor' ? 6 : 3]]), gaps: weighted(r(), GAPS), count: weighted<number | null>(r(), [[null, 3], [6, 1], [20, 1]]) });
    const canvas = (): number[] => [300 + r() * 900, 160 + r() * 420];
    const escape: readonly [() => Step, number] = [() => ({ op: 'escape' }), 3];
    const button: readonly [() => Step, number] = [() => ({ op: 'press', n: r() }), 3];
    const hot: readonly [() => Step, number] = [() => ({ op: 'hotkey', key: one(['Shift+KeyG', 'Shift+KeyB', 'Shift+KeyT', 'KeyP', 'KeyR', 'KeyB', 'KeyL', 'KeyM', 'Shift+BracketRight', 'KeyK', 'Digit9', 'Space']) }), 2];
    const has = s.gates > 0;
    const table: Record<string, (readonly [() => Step, number])[]> = {
        flying: [
            [() => ({ op: 'place', draws: Array.from({ length: 40 }, () => [r(), r() * 0.7 + 0.1, r()]) }), 5], [() => gen(one(['Shift+KeyG', 'Shift+KeyG', 'Control+Shift+KeyG', 'menu'])), 6],
            [() => ({ op: 'edit', by: one(['key', 'key', 'menu']) }), has ? 7 : 2], [() => ({ op: 'load', n: r() }), s.serverTracks > 0 ? 4 : 0],
            [() => ({ op: 'look' }), 2], [() => ({ op: 'hold', key: one(['KeyW', 'KeyA', 'ArrowUp', 'KeyD']), ms: 500 + Math.round(r() * 700), arm: r() < 0.4 }), 3],
            [() => ({ op: 'reset' }), has && s.on ? 3 : 0], [() => ({ op: 'save' }), has && s.source === 'generated' ? 3 : 0], [() => ({ op: 'share' }), has ? 2 : 0.5],
            [() => ({ op: 'toggle' }), 2], [() => ({ op: 'report', by: one(['key', 'top', 'menu']), field: one(FIELDS) }), 3], [() => ({ op: 'resize', key: one(['Shift+BracketRight', 'Shift+BracketLeft', 'BracketRight', 'BracketLeft']), n: 1 + Math.floor(r() * 2) }), 1.5],
            [() => ({ op: 'reload' }), 1.5], [() => ({ op: 'scene', scene: one(w.scenes) }), 0.8], [() => ({ op: 'level', level: one(['beginner', 'medium', 'pro']) }), 0.7], [escape[0], 1], button, hot
        ],
        editor: [
            [() => ({ op: 'pick', gate: r() < 0.4 ? 0 : r() }), 4], [() => ({ op: 'nudge', key: one(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Shift+ArrowUp', 'Shift+ArrowRight', 'PageUp', 'PageDown', 'BracketLeft', 'BracketRight', 'Delete']), n: 1 + Math.floor(r() * 5) }), 7],
            [() => ({ op: 'drag', at: [...canvas(), (r() - 0.5) * 300, (r() - 0.5) * 200], button: one(['left', 'left', 'right']) }), 2],
            [() => ({ op: 'addGate', n: r(), at: canvas() }), 3], [() => ({ op: 'undo', redo: r() < 0.3 }), 3], [() => ({ op: 'edFly', by: one(['top', 'key']) }), 6],
            [() => gen('editor'), 3], [() => ({ op: 'edSave' }), 2], [() => ({ op: 'edExit', by: one(['top', 'key']) }), 3], [() => ({ op: 'hold', key: one(['KeyW', 'KeyD', 'KeyE']), ms: 400, arm: false }), 1],
            [() => ({ op: 'report', by: 'top', field: one(FIELDS) }), 2], button, hot
        ],
        edfly: [[() => ({ op: 'edBack' }), 5], [() => ({ op: 'hold', key: 'KeyW', ms: 700, arm: true }), 2], [() => ({ op: 'report', by: one(['key', 'top']), field: one(FIELDS) }), 2], button, hot],
        noroom: [[() => ({ op: 'press', n: 0, button: 'action=gen-noroom-close' }), 4], [() => ({ op: 'grow' }), 4], [escape[0], 2], button, hot],
        form: [[() => ({ op: 'typeMore', field: one(FIELDS) }), 2], [() => ({ op: 'send' }), 3], [escape[0], 5], button, [hot[0], 3]]
    };
    // --focus start: rounds of what nearly every walk with a far start did (15 of them, runs of 2026-12-22): a course stands, the pilot flies
    // AWAY from its start, opens the editor (often with the course switched off), changes something, Fly. Then out of the editor and again.
    // The first weighting drew these steps without their order: 0 far starts in its first 10 walks.
    const away = !!s.drone && !!s.spawn && Math.hypot(...[0, 1, 2].map((i) => s.drone!.pos[i]! - s.spawn![i]!)) > 8;
    const place = table.flying![0]![0];
    const plain = (by: string): Step => ({ op: 'generate', by, level: one(['beginner', 'medium']), where: 'here', gaps: null, count: null });
    const start: typeof table = {
        flying: !has ? [[() => ({ op: 'load', n: r() }), s.serverTracks > 0 ? 6 : 0], [() => plain('Shift+KeyG'), 3]]
            : !away ? [[place, 9], [() => ({ op: 'reload' }), 0.7], [() => ({ op: 'load', n: r() }), s.serverTracks > 0 ? 0.7 : 0]]
                : [[() => ({ op: 'edit', by: 'key' }), 7], [() => ({ op: 'toggle' }), s.on ? 2.5 : 0], [() => ({ op: 'reset' }), s.on ? 1.5 : 0], [() => ({ op: 'resize', key: one(['Shift+BracketRight', 'Shift+BracketLeft']), n: 1 }), 0.7]],
        editor: [
            [() => ({ op: 'nudge', key: one(['ArrowLeft', 'ArrowUp', 'Shift+ArrowUp', 'Shift+ArrowRight', 'BracketLeft']), n: 1 + Math.floor(r() * 5) }), !away ? 0 : s.editor?.changed ? 1 : 6],
            [() => plain('editor'), away && !s.editor?.changed ? 1.5 : 0], [() => ({ op: 'edSave' }), away && s.editor?.changed ? 1 : 0],
            // at the start already Fly shows nothing: out, and away again
            [() => ({ op: 'edFly', by: one(['top', 'key']) }), away ? (s.editor?.changed ? 8 : 2) : 0], [() => ({ op: 'edExit', by: 'top' }), away ? 0.3 : 8]
        ],
        // by the editor's own button: Escape does not lead back on the code of 79a57eff (N3), and a walk would end here
        edfly: [[() => ({ op: 'edBack', by: 'top' }), 5]],
        noroom: [[() => ({ op: 'press', n: 0, button: 'action=gen-noroom-close' }), 4], [() => ({ op: 'grow' }), 1]]
    };
    const list = ((focus === 'start' ? start : table)[s.kind] ?? [[escape[0], 5], button, hot]).filter(([, n]) => n > 0);
    for (;;) {
        const st = weighted(r(), list)();
        if (!w.readOnly || !STORES.has(st.op)) return st;
    }
}
