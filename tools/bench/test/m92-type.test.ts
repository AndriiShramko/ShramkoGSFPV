// Lane m92-type (the owner's message 92 of 2026-12-21: "I press W, and instead of writing something, it moves me in the
// simulator; I cannot send the reports"). The one rule (apps/fly/src/app/key-owner.ts): a field that takes text, a number or a
// choice, and a window with such a field, keep their keys from the flight, the edit camera, the editor's key table and every
// hotkey. The browser half is tools/bench/scripts/m92-type-accept.mjs. Node only: the DOM the rule reads is stubbed, so the
// selectors are proven there, and here what each reader does with the answer.
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const SRC = fileURLToPath(new URL('../../../apps/fly/src/', import.meta.url));
const source = (f: string): string => readFileSync(join(SRC, f), 'utf8');

class El { isContentEditable = false; closest(): null { return null; } }
class Input extends El { constructor(readonly type: string) { super(); } }
class TextArea extends El {}
class Select extends El {}

/** What is on the page: a window over the flight, and whether it has a field to fill; the focus. */
const page = { window: false, field: false, active: null as unknown };
const listeners = new Map<string, ((e: unknown) => void)[]>();

beforeEach(() => {
    Object.assign(page, { window: false, field: false, active: null });
    listeners.clear();
    vi.stubGlobal('HTMLElement', El);
    vi.stubGlobal('Element', El);
    vi.stubGlobal('HTMLInputElement', Input);
    vi.stubGlobal('HTMLTextAreaElement', TextArea);
    vi.stubGlobal('HTMLSelectElement', Select);
    vi.stubGlobal('document', {
        addEventListener() { /* */ },
        get activeElement() { return page.active; },
        // the field selector starts with :is(.panel, .screen); the editor's own (.course-editor) is never up here
        querySelector: (sel: string) => (sel.includes('textarea') ? page.field : sel.includes('.panel') && page.window) ? {} : null
    });
    vi.stubGlobal('addEventListener', (type: string, f: (e: unknown) => void) => { listeners.set(type, [...(listeners.get(type) ?? []), f]); });
    vi.stubGlobal('window', { setInterval: () => 0 });
});
afterEach(() => { vi.unstubAllGlobals(); });

const FIELDS: [string, () => El][] = [
    ['a text area (the report)', () => new TextArea()], ['a text input (the e-mail, a course name)', () => new Input('text')], ['an e-mail input', () => new Input('email')],
    ['a number input (gate distances, settings)', () => new Input('number')], ['a search input', () => new Input('search')], ['a link input', () => new Input('url')], ['a select', () => new Select()]
];
interface Press { code: string; key?: string; repeat?: boolean; target?: unknown; shiftKey?: boolean }
const press = (p: Press) => {
    const e = { key: '', repeat: false, shiftKey: false, ctrlKey: false, altKey: false, metaKey: false, target: null, timeStamp: 0, prevented: false, preventDefault() { e.prevented = true; }, stopPropagation() { /* */ }, ...p };
    return e as unknown as KeyboardEvent & { prevented: boolean };
};

describe('hotkeys (app/keys.ts KeyRouter)', () => {
    const CODES: Press[] = [{ code: 'KeyP' }, { code: 'KeyB' }, { code: 'KeyR' }, { code: 'KeyM' }, { code: 'KeyK' }, { code: 'BracketLeft' }, { code: 'Digit9' }, { code: 'KeyG', shiftKey: true }, { code: 'KeyB', shiftKey: true }];
    async function router() {
        const { KeyRouter } = await import('../../../apps/fly/src/app/keys');
        const { KEYMAP } = await import('../../../packages/prefs/src/keymap');
        const r = new KeyRouter();
        const ran: string[] = [];
        for (const b of KEYMAP) if (b.status === 'shipped' && !b.flying) r.on(b.action, () => { ran.push(b.action); });
        return { r, ran };
    }

    it('run none over a window with a field, wherever its focus is; Escape still reaches the page', async () => {
        const { r, ran } = await router();
        for (const c of CODES) r.route(press(c));
        expect(ran).toHaveLength(CODES.length); // control: with no window they all run
        ran.length = 0;
        page.window = page.field = true;
        for (const c of CODES) expect(r.route(press({ ...c, target: new Input('checkbox') }))).toBeNull();
        expect(ran).toEqual([]);
        expect(r.route(press({ code: 'Escape' }))).toBe('pause.toggle');
    });

    it('a radio switch runs nothing behind an open form', async () => {
        const { r, ran } = await router();
        expect(r.trigger('respawn.start')).toBe('respawn.start');
        page.window = page.field = true;
        expect(r.trigger('respawn.start')).toBeNull();
        expect(ran).toEqual(['respawn.start']);
    });

    it('the window a key opened may close on that key (Settings), and only when its handler says so', async () => {
        const { KeyRouter } = await import('../../../apps/fly/src/app/keys');
        const r = new KeyRouter();
        let closed = 0;
        r.on('settings.open', () => { closed++; }, { own: () => page.window });
        page.window = page.field = true;
        expect(r.route(press({ code: 'KeyO', target: new Input('number') }))).toBeNull();
        expect(r.route(press({ code: 'KeyO' }))).toBe('settings.open');
        expect(closed).toBe(1);
        expect(source('app/builtin/feedback.ts')).not.toMatch(/own:/); // the report form: B would throw the text away
    });

    it('the key that opened a form is not its first letter, nor are the repeats of keys held then', async () => {
        const { KeyRouter } = await import('../../../apps/fly/src/app/keys');
        const r = new KeyRouter();
        const text = new TextArea();
        r.on('feedback.open', () => { page.window = page.field = true; page.active = text; });
        const w = press({ code: 'KeyW' });
        r.route(w);
        const b = press({ code: 'KeyB' });
        expect(r.route(b)).toBe('feedback.open');
        expect(b.prevented).toBe(true);
        for (const code of ['KeyB', 'KeyW']) {
            const again = press({ code, repeat: true, target: text });
            r.route(again);
            expect([code, again.prevented]).toEqual([code, true]);
        }
        // typed in the field: the letter and its repeats are text
        for (const repeat of [false, true]) {
            const typed = press({ code: 'KeyB', repeat, target: text });
            expect(r.route(typed)).toBeNull();
            expect(typed.prevented).toBe(false);
        }
    });
});

describe('flying keys (devices/keyboard.ts)', () => {
    it('no key typed in any kind of field flies, and a key held when a window opens is let go', async () => {
        const { KeyboardSource } = await import('../../../apps/fly/src/devices/keyboard');
        const sent: number[][] = [];
        const src = new KeyboardSource({ channels: (ch: Float32Array) => { sent.push([...ch]); }, gate: { armed: true } } as never);
        src.setActive(true);
        const down = listeners.get('keydown')![0]!;
        const tick = (t: number) => (src as unknown as { tick(t: number): void }).tick(t);
        const held = () => (src as unknown as { down: Set<string> }).down.size;
        for (const [name, make] of FIELDS) {
            down(press({ code: 'KeyD', target: make() }));
            expect([name, held()]).toEqual([name, 0]);
        }
        down(press({ code: 'ArrowRight', target: new El() }));
        expect(held()).toBe(1); // control: outside a field it flies
        tick(100);
        expect(sent.at(-1)![0]).toBeGreaterThan(0.1);
        page.window = true;
        tick(200);
        tick(300);
        expect(held()).toBe(0);
        expect(sent.at(-1)![0]).toBe(0); // the stick is centred again, though no keyup came
    });
});

describe('the course editor (the owner wrote his report over it)', () => {
    it('its keys stand aside for every field of the page and under any window', async () => {
        const { keysTakenFromEditor } = await import('../../../apps/fly/src/app/key-owner');
        for (const [name, make] of FIELDS) expect([name, keysTakenFromEditor(make() as unknown as EventTarget)]).toEqual([name, true]);
        expect(keysTakenFromEditor(new El() as unknown as EventTarget)).toBe(false);
        page.window = true;
        expect(keysTakenFromEditor(new El() as unknown as EventTarget)).toBe(true);
    });

    it('its camera, its key table and its block of the hotkeys read the rule', () => {
        const course = source('app/builtin/course.ts');
        expect(course).toMatch(/typing: \(target\) => keysTakenFromEditor\(target\)/);
        expect(course).toMatch(/if \(windowOpen\(\) \|\| \(typing\(e\.target\) && !panel\.typing\(e\.target\)\)\) return;/);
        // Escape goes past the editor's block to the window over it
        expect(course).toMatch(/keys\.block\(\(e\) => ed !== null && mode === 'edit' && !\(e\?\.code === 'Escape' && windowOpen\(\)\)/);
        expect(source('course/editor/view-mouse.ts')).toMatch(/if \(this\.held\.size > 0 && this\.host\.typing\(null\)\) this\.onBlur\(\);/);
    });
});

describe('a window over the course editor (editor.css)', () => {
    it('lies over every layer of the editor, under the bar\'s own menu and the question before a loss', () => {
        const z = (f: string, sel: string) => {
            const at = source(f).indexOf(`\n${sel} {`);
            expect([f, sel, at >= 0]).toEqual([f, sel, true]);
            return Number(/z-index: (\d+)/.exec(source(f).slice(at).split('}')[0]!)![1]);
        };
        const over = z('course/editor/editor.css', '#ui:has(> .course-editor) > :is(.panel, .screen)');
        for (const f of ['course/editor/editor.css', 'course/editor/pieces.css', 'course/editor/view.css']) {
            for (const m of source(f).replace(/#ui:has[^}]*}/, '').matchAll(/z-index: (\d+)/g)) expect([f, Number(m[1]) < over]).toEqual([f, true]);
        }
        // the gate numbers are outside #ui (a layer of its own): they stand before it and have no z-index
        expect(source('course/editor/parts/gate-numbers.ts')).toMatch(/body\.insertBefore\(this\.root, document\.getElementById\('ui'\)\)/);
        expect(/\n\.cl-nums \{[^}]*}/.exec(source('course/editor/parts/life.css'))![0]).not.toMatch(/z-index/);
        expect(z('course/editor/parts/life.css', '.ce-menu')).toBeGreaterThan(over);
        expect(z('course/editor/parts/life.css', '.life-ask-back')).toBeGreaterThan(over);
    });
});

describe('Escape (ui/panel-head.ts closeTop)', () => {
    interface FakePanel { z: number; shown: boolean; holds: unknown }
    /** the crosses of these panels in page order; `rects` as Chrome has them: also for what a closed <details> holds */
    const scope = (panels: FakePanel[], clicked: number[]) => ({
        querySelectorAll: () => panels.map((p, i) => ({
            disabled: false, getClientRects: () => [{}], checkVisibility: () => p.shown, click: () => { clicked.push(i); },
            closest: () => ({ z: p.z, contains: (n: unknown) => n !== null && n === p.holds })
        }))
    }) as unknown as ParentNode;
    beforeEach(() => { vi.stubGlobal('getComputedStyle', (e: { z: number }) => ({ zIndex: String(e.z) })); });

    it('closes the form, not the walls panel that is folded away behind it', async () => {
        const { closeTop } = await import('../../../apps/fly/src/ui/panel-head');
        const clicked: number[] = [];
        expect(closeTop(scope([{ z: 40, shown: false, holds: null }, { z: 0, shown: true, holds: null }], clicked))).toBe(true);
        expect(clicked).toEqual([1]);
        expect(closeTop(scope([{ z: 40, shown: false, holds: null }], clicked))).toBe(false);
    });

    it('closes the window the pilot types in before one that lies higher', async () => {
        const { closeTop } = await import('../../../apps/fly/src/ui/panel-head');
        const clicked: number[] = [];
        const text = new TextArea();
        const both: FakePanel[] = [{ z: 40, shown: true, holds: null }, { z: 0, shown: true, holds: text }];
        page.active = text;
        closeTop(scope(both, clicked));
        page.active = null;
        closeTop(scope(both, clicked));
        expect(clicked).toEqual([1, 0]);
    });
});

/**
 * Every keydown listener on the window or the document, and how it keeps the rule. A new one fails here until it is listed: read
 * app/key-owner.ts first. 'rule' = the file reads the rule (checked); the others say why they need not.
 */
const LISTENERS: Record<string, string> = {
    'app/builtin/course.ts': 'rule',
    'app/escape.ts': 'rule',
    'app/builtin/play.ts': 'reads only: a reminder that goes away',
    'app/builtin/sound.ts': 'reads only: the first key starts the sound',
    'app/builtin/summary.ts': 'rule',
    'app/builtin/video-export.ts': 'rule',
    'app/scene-host.ts': 'Escape only, of its own window',
    'app/test-modes.ts': 'the latency harness keys F13 to F24',
    'app/trail/page.ts': 'reads only: the trail notes which key it was, and in a field only how many',
    'course/editor/exit-dialog.ts': 'a question with no field, on top',
    'course/editor/parts/life-ask.ts': 'a question with no field, on top',
    'course/editor/top-bar.ts': 'reads only (a held line), and Escape of its own menu',
    'course/editor/view-mouse.ts': 'host.typing is the rule (course.ts)',
    'course/generate-dialog.ts': 'Enter and Escape of its own window',
    'devices/keyboard.ts': 'rule',
    'latency.ts': 'the latency harness keys F13 to F24',
    'sonic/feature.ts': 'rule',
    'sonic/start-screen.ts': 'its own window takes the page keys',
    'sonic/unavailable.ts': 'reads only, a page with no field',
    'ui/ceiling.ts': 'rule',
    'ui/floaters.ts': 'rule',
    'ui/loading.ts': 'Escape only, not under a window',
    'ui/radio.ts': 'its own window takes the page keys',
    'ui/toggletip.ts': 'Escape only, of its own tip',
    'walls.ts': 'Escape only, through closeTop',
    'app/keys.ts': 'rule',
    'sonic-session/survey-keys.ts': 'rule',
    'sonic/lesson-menu.ts': 'its own window takes the page keys'
};
describe('every keydown listener of the page', () => {
    const files = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (e.name === 'admin' ? [] : files(join(d, e.name))) : e.name.endsWith('.ts') ? [join(d, e.name)] : []));
    it('is listed with how it keeps the rule, and those that need it read it', () => {
        // on an element of its own a listener hears only that element's keys; the last three take the target as a parameter
        const page_ = /(?:^|[^.\w])addEventListener\('keydown'|(?:window|document|\btarget|this\.keys)\.addEventListener\('keydown'/m;
        const found = files(SRC).map((f) => [relative(SRC, f).replace(/\\/g, '/'), readFileSync(f, 'utf8')] as const).filter(([, s]) => page_.test(s));
        expect(found.map(([f]) => f).sort()).toEqual(Object.keys(LISTENERS).sort());
        for (const [f, s] of found) if (LISTENERS[f] === 'rule') expect([f, (s.match(/\b(typing|windowOpen|dialogOpen|fieldWindowOpen|keysTakenFromEditor)\b/g) ?? []).length >= 2]).toEqual([f, true]); // the import and a use
    });
});
