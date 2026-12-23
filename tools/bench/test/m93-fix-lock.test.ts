// Lane m93-fix, the repair after its review (U:/Temp/gsfpv-train4/reviews/m93-fix.md). The page's half, with the system's own keys,
// is tools/bench/scripts/m93-fix-accept.mjs (cases k*, t*).
//   finding 1  a captured mouse: the browser keeps Escape and only lets the mouse go. That loss is the press (app/escape.ts lockLost),
//              and a making lets the mouse go at its start (app/builtin/play.ts CURSOR_PAUSES)
//   finding 2  a button of the top row is never dead (app/top-press.ts)
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
    const g = globalThis as Record<string, unknown>;
    g.location = { pathname: '/en/', search: '', href: 'http://localhost/en/' };
    g.document ??= { cookie: '', documentElement: { lang: '' } };
});

const SRC = fileURLToPath(new URL('../../../apps/fly/src/', import.meta.url));
const source = (f: string): string => readFileSync(`${SRC}${f}`, 'utf8').replace(/\r\n/g, '\n');

describe('finding 1: the Escape the browser kept', () => {
    let focus = true;
    const sent: { type: string; code: string }[] = [];
    class Key { code: string; repeat = false; constructor(readonly type: string, o: { code: string }) { this.code = o.code; } }
    beforeEach(() => {
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] });
        focus = true;
        sent.length = 0;
        vi.stubGlobal('KeyboardEvent', Key);
        vi.stubGlobal('document', { hasFocus: () => focus, activeElement: null, body: { dispatchEvent: (e: Key) => { sent.push(e); return true; } }, querySelector: () => null });
    });
    afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
    const rule = async (): Promise<{ lose: () => number[]; key: () => void; up: () => void; after: (f: () => void) => void }> => {
        const { EscapeRule } = await import('../../../apps/fly/src/app/escape');
        const r = new EscapeRule(() => false);
        const on: Record<string, (e: Event) => void> = {};
        r.attach({ addEventListener: (type: string, f: (e: Event) => void) => { on[type] = f; }, removeEventListener: () => undefined } as never);
        const other: number[] = [];
        return { lose: () => { r.lockLost(() => other.push(1)); return other; }, key: () => on.keydown!({ code: 'Escape', repeat: false, defaultPrevented: false } as never), up: () => on.keyup!({ code: 'Escape' } as never), after: (f) => r.afterPress(f) };
    };

    it('the page has the focus: the press is played to the page once, nothing else happens', async () => {
        const { lose } = await rule();
        const other = lose();
        vi.advanceTimersByTime(1000);
        expect(sent.map((e) => `${e.type} ${e.code}`)).toEqual(['keydown Escape', 'keyup Escape']);
        expect(other).toEqual([]);
    });

    it('another window has the focus, told before or just after the loss: no Escape, the flight pauses as before', async () => {
        const { lose } = await rule();
        focus = false;
        expect(lose()).toEqual([1]);
        focus = true;
        const other = lose();
        focus = false;
        vi.advanceTimersByTime(1000);
        expect(other).toEqual([1, 1]);
        expect(sent).toEqual([]);
    });

    it('a browser that lets the mouse go and sends the key too: one press, not two', async () => {
        const { lose, key } = await rule();
        key();
        lose();
        vi.advanceTimersByTime(1000);
        expect(sent).toEqual([]);
        key(); // a press the page heard long before is another press
        vi.advanceTimersByTime(400);
        lose();
        vi.advanceTimersByTime(1000);
        expect(sent).toHaveLength(2);
    });

    it('another window took the focus while Escape was down: its keyup never comes, the next window closed asks for the mouse at once', async () => {
        const { EscapeRule } = await import('../../../apps/fly/src/app/escape');
        const r = new EscapeRule(() => false);
        const on: Record<string, (e: Event) => void> = {};
        r.attach({ addEventListener: (type: string, f: (e: Event) => void) => { on[type] = f; }, removeEventListener: () => undefined } as never);
        const asked: number[] = [];
        on.keydown!({ code: 'Escape', repeat: false, defaultPrevented: false } as never);
        r.afterPress(() => asked.push(1));
        on.blur?.({} as never);
        expect(asked).toEqual([]);
        r.afterPress(() => asked.push(2));
        expect(asked).toEqual([2]);
    });

    it('the mouse is asked for again only when the Escape that closed the window is up', async () => {
        const { key, up, after } = await rule();
        const asked: number[] = [];
        after(() => asked.push(1));
        expect(asked).toEqual([1]);
        key();
        after(() => asked.push(2));
        expect(asked).toEqual([1]);
        up();
        expect(asked).toEqual([1, 2]);
        expect(source('app/builtin/play.ts')).toMatch(/else if \(gameOn\(\)\) ctx\.escape\.afterPress\(/);
    });

    it('play.ts: a making and a scene being loaded let the mouse go, and a lost capture goes to the one order', () => {
        const s = source('app/builtin/play.ts');
        const set = /CURSOR_PAUSES[^=]*= new Set<PauseReason>\(\[([^\]]*)\]/.exec(s)?.[1] ?? '';
        for (const r of ['menu', 'panel', 'controls', 'export', 'course', 'scene']) expect(set).toContain(`'${r}'`);
        expect(s).toMatch(/reasons\.some\(\(r\) => CURSOR_PAUSES\.has\(r\)\)\) mouse\.unlock\(\)/);
        expect(s).toMatch(/onLost: \(\) => \{ ctx\.escape\.lockLost\(/);
    });
});

describe('finding 2: a button of the top row is never dead (app/top-press.ts)', () => {
    /** a page of windows in their order, the last on top (all of one z-index) */
    class Win {
        readonly cross = { disabled: false, getClientRects: () => [1], closest: () => this, click: () => { this.page.wins.splice(this.page.wins.indexOf(this), 1); this.page.closed.push(this.name); } };
        constructor(readonly name: string, readonly page: Page) {}
        matches(sel: string): boolean { return sel === `.${this.name}`; }
        querySelector(): unknown { return this.cross; }
    }
    class Page {
        readonly documentElement = { lang: '' };
        cookie = '';
        wins: Win[] = [];
        closed: string[] = [];
        editing = false;
        open(name: string): void { this.wins.push(new Win(name, this)); }
        querySelector(sel: string): unknown { return sel.startsWith('.course-editor') ? (this.editing ? {} : null) : this.wins.find((w) => w.matches(sel)) ?? null; }
        querySelectorAll(sel: string): unknown[] {
            const not = [...sel.matchAll(/:not\((\.[\w-]+)\)/g)].map((m) => m[1]!);
            return this.wins.filter((w) => !not.some((n) => w.matches(n))).map((w) => w.cross);
        }
        names(): string[] { return this.wins.map((w) => w.name); }
    }
    let page: Page;
    beforeEach(() => { page = new Page(); vi.stubGlobal('document', page); vi.stubGlobal('getComputedStyle', () => ({ zIndex: 'auto' })); });
    afterEach(() => { vi.unstubAllGlobals(); });

    it('a second press closes its own window; over another window that one goes and its own opens', async () => {
        const { pressTop } = await import('../../../apps/fly/src/app/top-press');
        const press = (n: string, o = {}): void => pressTop(page as never, `.${n}`, () => page.open(n), o);
        for (const n of ['share', 'settings', 'feedback', 'messages-panel']) {
            press(n);
            expect(page.names()).toEqual([n]);
            press(n);
            expect(page.names()).toEqual([]);
        }
        press('settings');
        press('share');
        expect(page.names()).toEqual(['share']);
    });

    it('the report form opens over the others; the button of one that lies under it brings that one to sight', async () => {
        const { pressTop } = await import('../../../apps/fly/src/app/top-press');
        const press = (n: string, o = {}): void => pressTop(page as never, `.${n}`, () => page.open(n), o);
        press('settings');
        press('feedback', { over: true });
        expect(page.names()).toEqual(['settings', 'feedback']);
        press('settings');
        expect(page.names()).toEqual(['settings']);
    });

    it('Pause: the menu, away with it, out of a form into the menu; over the editor a line, no menu', async () => {
        const { pressPause } = await import('../../../apps/fly/src/app/top-press');
        const said: string[] = [];
        const ctx = { ui: page, menu: { open: () => page.open('pause-menu') }, hud: { flash: (s: string) => said.push(s) } } as never;
        pressPause(ctx);
        expect(page.names()).toEqual(['pause-menu']);
        pressPause(ctx);
        expect(page.names()).toEqual([]);
        page.open('feedback');
        pressPause(ctx);
        expect([page.names(), page.closed.at(-1)]).toEqual([['pause-menu'], 'feedback']);
        page.wins = [];
        page.editing = true;
        pressPause(ctx);
        expect(page.names()).toEqual([]);
        expect(said).toHaveLength(1);
        expect(said[0]).toMatch(/Space.*Esc/);
    });

    it('every window button of the row goes through the one rule', () => {
        const top = source('app/builtin/top.ts');
        expect(top.match(/onclick: \(\) => (?:pressTop|pressPause)\(/g)).toHaveLength(4); // Settings, Feedback, Controls, Pause
        expect(source('app/builtin/share.ts')).toMatch(/'share-top'.*onclick: \(\) => pressTop\(/);
        expect(source('ui/messages-panel.ts')).toMatch(/'messages-open'.*onclick: \(\) => pressTop\(/);
    });

    it('what was written in the report form is kept when the form goes', () => {
        expect(source('app/builtin/feedback.ts')).toMatch(/const leave = \(\): void => \{ kept = written\(draft\) \? draft : null;/);
    });
});
