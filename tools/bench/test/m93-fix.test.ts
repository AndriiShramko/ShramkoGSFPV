// Lane m93-fix (the owner's message 93 of 2026-12-21: the agents walk every pilot's path and repair what does not work before he
// meets it). The findings are numbered in docs/wip/m93-findings.md of lane m93-paths. Node only: the page's half is
// tools/bench/scripts/m93-fix-accept.mjs.
//   M3  Escape stops every making, whatever started it, and nothing of it comes later (app/escape.ts, course/anchor.ts)
//   M4  the distances typed are the distances kept (course/generate-dialog.ts)
//   M6  no hotkey runs behind an open window (app/key-owner.ts, app/keys.ts)
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import en from '../../../packages/i18n/locales/fly/course/en.json';
import { fakeDocument } from './helpers/fake-dom';

vi.hoisted(() => {
    const g = globalThis as Record<string, unknown>;
    g.location = { pathname: '/en/', search: '', href: 'http://localhost/en/' };
    g.document ??= { cookie: '', documentElement: { lang: '' } };
});

const SRC = fileURLToPath(new URL('../../../apps/fly/src/', import.meta.url));
const source = (f: string): string => readFileSync(`${SRC}${f}`, 'utf8').replace(/\r\n/g, '\n');
const DICT = en as Record<string, string>;
const t = (key: string, vars?: Record<string, string | number>): string => {
    let s = DICT[key] ?? `?${key}`;
    for (const [k, v] of Object.entries(vars ?? {})) s = s.split(`{${k}}`).join(String(v));
    return s;
};

afterEach(() => { vi.unstubAllGlobals(); });

describe('M3: Escape stops every making (app/escape.ts, CoursePress)', () => {
    const FRAME = { s: 1, t: [0, 0, 0] };
    async function presses() {
        const { CoursePress, FROM_PILOT } = await import('../../../apps/fly/src/course/anchor');
        const log: string[] = [];
        const p = new CoursePress({ pause: () => void log.push('pause'), resume: () => void log.push('resume') });
        return { p, log, FROM_PILOT };
    }

    it('a job without a press (Shift+B with no course, a link) is a making too, and dies with a cancel while it waits', async () => {
        const { p, log, FROM_PILOT } = await presses();
        expect(p.making).toBe(false);
        for (const from of [FROM_PILOT, { kind: 'named' as const, anchor: null }]) {
            const round = p.round;
            p.begin();
            expect(p.making).toBe(true);
            expect(p.live(from, round)).toBe(true);
            p.cancel();
            expect(p.making).toBe(false);
            expect(p.live(from, round)).toBe(false); // the walls come later: nothing is built
            expect(p.live(from, p.round)).toBe(true); // the next one asked is
        }
        expect(log).toEqual([]); // it held no flight, so none is let go
    });

    it('a making ends with its course: Escape is then free for the pause menu', async () => {
        const { p } = await presses();
        p.begin();
        p.laid();
        expect(p.making).toBe(false);
        p.press(new Float64Array(64), [0, 0, 0], FRAME);
        p.hold();
        expect(p.making).toBe(true);
        p.laid();
        expect(p.making).toBe(false);
    });

    it('one press takes one thing: a window over the making keeps the key, the making takes it, then the page', async () => {
        const { EscapeRule } = await import('../../../apps/fly/src/app/escape');
        let window_ = true;
        let making = true;
        const rule = new EscapeRule(() => window_);
        rule.add('making', () => { if (!making) return false; making = false; return true; });
        const heard: { f: ((e: unknown) => void) | null } = { f: null };
        rule.attach({ addEventListener: (type: string, f: (e: unknown) => void, capture: boolean) => { if (type !== 'blur') expect(capture).toBe(true); if (type === 'keydown') heard.f = f; }, removeEventListener: () => undefined } as never);
        const press = (code = 'Escape', repeat = false): boolean => {
            let taken = false;
            heard.f!({ code, repeat, defaultPrevented: false, preventDefault: () => undefined, stopImmediatePropagation: () => { taken = true; } });
            return taken;
        };
        expect([press(), making]).toEqual([false, true]);
        window_ = false;
        expect([press('KeyP'), press('Escape', true), making]).toEqual([false, false, true]); // a held key is no second press
        expect([press(), making]).toEqual([true, false]);
        expect(press()).toBe(false); // the pause menu's
    });

    it('course.ts: no making of the pilot starts without a hold, every wait carries its round, no Escape listener of its own', () => {
        const s = source('app/builtin/course.ts');
        // the presses without the dialog: Shift+T and Shift+B with no course, a kept press, the box's three
        expect(s.match(/\bmakeHere\(/g)!.length).toBeGreaterThanOrEqual(6);
        expect(s).not.toMatch(/generate\(randomSeed\(\)\)/);
        expect(s).toMatch(/generate\(seed, how, from, keep, round\);\n {16}\};\n {16}return wait\(0\);/);
        expect(s).toMatch(/wallsFirst\(\(\) => generate\(seed, how, from, keep, round\)\)/);
        expect(s).toMatch(/ctx\.escape\.add\('making'/);
        expect(s).not.toMatch(/presses\.held \|\| e\.code !== 'Escape'/);
        // the editor that waited for the course does not open on a later one
        expect(s).toMatch(/const cancelled = \(\): void => \{\n\s+presses\.cancel\(\);\n\s+reopenAfter = false;/);
    });
});

describe('M4: the distances typed are the distances kept (course/generate-dialog.ts)', () => {
    type El = { value: string; hidden: boolean; textContent: string; click: () => void; listeners: { type: string; fn: (e: unknown) => void }[] };
    async function dialog() {
        const doc = fakeDocument();
        const wins: { type: string; fn: (e: unknown) => void }[] = [];
        vi.stubGlobal('document', doc);
        vi.stubGlobal('addEventListener', (type: string, fn: (e: unknown) => void) => void wins.push({ type, fn }));
        vi.stubGlobal('removeEventListener', (type: string, fn: unknown) => { const i = wins.findIndex((x) => x.type === type && x.fn === fn); if (i >= 0) wins.splice(i, 1); });
        const { GenerateDialog } = await import('../../../apps/fly/src/course/generate-dialog');
        const parent = doc.createElement('div') as unknown as HTMLElement;
        const picks: unknown[] = [];
        const built: { gaps: unknown; said: unknown }[] = [];
        const d = new GenerateDialog(parent, t, { pick: (p) => picks.push(p), build: (r, _add, said) => built.push({ gaps: r.gaps, said }), cancel: () => undefined });
        const q = (sel: string): El => (parent as unknown as { querySelector: (s: string) => El }).querySelector(sel);
        const fire = (el: El, type: string, e: Record<string, unknown> = {}): void => { for (const l of [...el.listeners].filter((x) => x.type === type)) l.fn({ target: el, ...e }); };
        const min = (): El => q('[data-testid=gen-gap-min]');
        const max = (): El => q('[data-testid=gen-gap-max]');
        /** typed over the field, then the focus goes to `to` (null: to nothing the window knows); the browser's change first */
        const type = (el: El, v: string, to: El | null): void => { el.value = v; fire(el, 'change'); fire(el, 'focusout', { relatedTarget: to }); };
        d.open({ level: 'medium', where: 'here', voxelsOnly: false, shownGates: 0, unsaved: false, gaps: { minM: 5, maxM: 9 } });
        const enter = (): void => { for (const w of [...wins].filter((x) => x.type === 'keydown')) w.fn({ code: 'Enter', repeat: false, preventDefault: () => undefined, stopImmediatePropagation: () => undefined }); };
        return { picks, built, q, fire, min, max, type, wins, enter };
    }

    it('from 15 over a present to of 9, then to 30: 15 to 30 is kept, and nothing is said to be changed', async () => {
        const g = await dialog();
        g.type(g.min(), '15', g.max());
        expect([g.min().value, g.max().value, g.picks]).toEqual(['15', '9', []]); // not judged while the pilot is in the pair
        g.type(g.max(), '30', null);
        expect(g.picks).toEqual([{ gaps: { minM: 15, maxM: 30 } }]);
        expect(g.q('[data-testid=gen-gaps-fixed]').hidden).toBe(true);
        g.enter();
        expect(g.built).toEqual([{ gaps: { minM: 15, maxM: 30 }, said: null }]);
    });

    it('both left with to below from: to is raised, and the line names it', async () => {
        const g = await dialog();
        g.type(g.min(), '15', null);
        expect([g.min().value, g.max().value]).toEqual(['15', '15']);
        const line = g.q('[data-testid=gen-gaps-fixed]');
        expect([line.hidden, line.textContent]).toEqual([false, "'to' is now 15 m: it must be at least 'from'"]);
    });

    it('Enter in a field judges the pair, and what was changed goes to the page: the window is closed by then', async () => {
        const g = await dialog();
        g.min().value = '12';
        g.max().value = '90';
        g.enter();
        expect(g.built).toEqual([{ gaps: { minM: 12, maxM: 60 }, said: "'to' is now 60 m: that is the greatest distance" }]);
        expect(source('app/builtin/course.ts')).toMatch(/if \(said\) ctx\.hud\.flash\(said, 8000\)/);
    });

    it('nothing moves between the button down and up; a level picked straight from a field keeps what was typed', async () => {
        const g = await dialog();
        const root = g.q('[data-testid=gen-dialog]');
        g.fire(root, 'pointerdown');
        const level = g.q('[data-action=gen-level-pro]');
        g.type(g.min(), '15', level);
        expect([g.picks, g.max().value]).toEqual([[], '9']);
        level.click();
        for (const w of [...g.wins].filter((x) => x.type === 'pointerup')) w.fn({});
        expect(g.picks).toEqual([{ gaps: { minM: 15, maxM: 15 } }, { level: 'pro' }]);
        expect([g.min().value, g.max().value, g.q('[data-testid=gen-gaps-fixed]').hidden]).toEqual(['15', '15', false]);
        expect(g.wins.filter((x) => x.type === 'pointerup')).toEqual([]);
    });
});

describe('M6: hotkeys behind an open window (app/key-owner.ts hotkeysTaken, app/keys.ts)', () => {
    /** what is on the page, by the class of the window */
    const page = { panel: false, menu: false, picker: false };
    beforeEach(() => {
        Object.assign(page, { panel: false, menu: false, picker: false });
        vi.stubGlobal('document', {
            activeElement: null,
            querySelector: (sel: string) => {
                // no window here has a field but the pause menu: the video export's size list
                if (sel.includes('textarea')) return page.menu && !sel.includes('.panel:not(.pause-menu)') ? {} : null;
                const hit = sel.split(',').map((x) => x.trim()).some((x) => (x === '.panel:not(.pause-menu)' && page.panel) || (x === '.panel' && (page.panel || page.menu)) || (x === '.screen.drones' && page.picker));
                return hit ? {} : null;
            }
        });
    });
    const key = (code: string, shiftKey = false): KeyboardEvent => ({ code, key: '', repeat: false, shiftKey, ctrlKey: false, altKey: false, metaKey: false, target: null, preventDefault: () => undefined }) as unknown as KeyboardEvent;
    const KEYS: [string, boolean][] = [['KeyT', true], ['KeyB', true], ['KeyG', true], ['KeyR', false], ['KeyM', false], ['KeyV', false], ['BracketRight', true], ['KeyP', false]];
    async function router() {
        const { KeyRouter } = await import('../../../apps/fly/src/app/keys');
        const { KEYMAP } = await import('../../../packages/prefs/src/keymap');
        const r = new KeyRouter();
        const ran: string[] = [];
        for (const b of KEYMAP) if (b.status === 'shipped' && !b.flying) r.on(b.action, () => { ran.push(b.action); });
        return { r, ran };
    }

    it('none runs behind a window without a field, nor by a radio switch; Escape and the pause switch still close it', async () => {
        const { r, ran } = await router();
        for (const w of ['panel', 'picker'] as const) {
            page[w] = true;
            for (const [c, s] of KEYS) expect([w, c, r.route(key(c, s))]).toEqual([w, c, null]);
            expect(r.trigger('respawn.start')).toBeNull();
            expect(ran).toEqual([]);
            expect(r.route(key('Escape'))).toBe('pause.toggle');
            expect(r.trigger('pause.toggle')).toBe('pause.toggle');
            ran.length = 0;
            page[w] = false;
        }
        for (const [c, s] of KEYS) r.route(key(c, s)); // control: with no window they all run
        expect(ran).toHaveLength(KEYS.length);
    });

    it('the pause menu keeps its keys: it shows them beside its items, the size list of the video export in it or not', async () => {
        const { r, ran } = await router();
        page.menu = true;
        for (const [c, s] of KEYS) r.route(key(c, s));
        expect(ran).toHaveLength(KEYS.length);
    });

    it('the key that opened a window closes it: messages, the key list, share, settings', async () => {
        const { KeyRouter } = await import('../../../apps/fly/src/app/keys');
        const r = new KeyRouter();
        let closed = 0;
        r.on('share.open', () => { closed++; }, { own: () => page.panel });
        page.panel = true;
        expect([r.route(key('KeyL')), closed]).toEqual(['share.open', 1]);
        for (const f of ['app/builtin/hud.ts', 'app/builtin/how-to-fly.ts', 'app/builtin/share.ts', 'app/builtin/settings.ts']) expect([f, /\{ own: \(\) =>/.test(source(f))]).toEqual([f, true]);
    });
});
