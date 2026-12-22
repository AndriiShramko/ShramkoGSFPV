// The page's part of the trail (app/trail/trail.ts): what the pilot pressed and what the page showed. It watches the document,
// so a screen needs no code of its own to be in a bug report: a line is what stands in an element of role status or alert (or a
// message of ui/messages.ts), a dialog is an element of role dialog, a button is known by its data-action, test id or id.
//
// Imported first by main.ts: its capture listeners run before any screen's, so a key a dialog takes for itself is still seen.
// Typing: of a text field the trail keeps how many keys were pressed in it, how many of them the page took away from it and how
// many characters it held, never a letter. A key pressed outside the field while a dialog with a text field is open is counted
// in the same way (a pilot who believes he types: the owner's message 92, W flew the drone).
import { textSource } from '../../i18n';
import { trail } from './trail';

/** what counts as a line shown to the pilot */
const LINES = '.msg, [role="alert"], [role="status"], .error';
/** the message stack: its lines are read one by one (.msg) */
const STACKS = '.msg-stack';
const DIALOGS = '[role="dialog"], [role="alertdialog"], .screen';
const PRESSABLE = 'button, a, summary, [role="button"], [role="radio"], [role="tab"], [role="switch"], [role="menuitem"]';
const TEXT_TYPES = new Set(['text', 'email', 'url', 'search', 'password', 'tel']);
/** a line that differs from the one before it in its numbers only (a countdown, a percentage) is written at most this often */
const SAME_LINE_MS = 2000;
const LINE_MAX = 300;
const PARTS_MAX = 12;
const SETTINGS_MAX = 40;
/** the flying keys are held and tapped all the time: one event holds this much of them */
const FLYING_MS = 5000;
const FLYING = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'Space', 'ShiftLeft', 'ShiftRight', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
/** keys that are never a letter of a text */
const NOT_TEXT = /^(Escape|Enter|NumpadEnter|Tab|F\d+|Arrow\w+|Page\w+|Home|End|Delete|Backspace)$/;
/** the tab's session storage: the end of this page's trail for the page after a reload */
const TAB_KEY = 'gsfpv.trail';
const TAIL_EVENTS = 400;
const TAIL_CHARS = 100_000;

type Field = HTMLInputElement | HTMLTextAreaElement | HTMLElement;

/** The text field `el` is, or null: its letters are the pilot's own. A number, a slider or a list is a setting. */
export function textField(el: EventTarget | null): Field | null {
    const e = el as (HTMLElement & { type?: string }) | null;
    if (!e || typeof e.tagName !== 'string') return null;
    const tag = e.tagName.toUpperCase();
    if (tag === 'TEXTAREA' || e.isContentEditable) return e;
    return tag === 'INPUT' && TEXT_TYPES.has((e.type || 'text').toLowerCase()) ? e : null;
}

const holds = (f: Field): string => ('value' in f ? String(f.value) : f.textContent ?? '');

/** what a control of this page is known by, the first that is there (data-top: the editor's top bar, data-item: its menus) */
const NAME_ATTRS = ['data-action', 'data-top', 'data-item', 'data-testid', 'id'];

/** An element's name in the trail: its action, test id or id, else the key of its words, else its class; never its words. */
export function nameOf(el: Element): string {
    for (const a of NAME_ATTRS) {
        const v = el.getAttribute(a);
        if (v) return a === 'data-top' ? `editor.${v}` : v;
    }
    for (const w of [el.getAttribute('aria-label'), el.getAttribute('title'), el.textContent]) {
        const s = w ? textSource(w.trim()) : null;
        if (s) return s.key;
    }
    const name = el.getAttribute('name');
    if (name) return name;
    const cls = (el.getAttribute('class') ?? '').trim().split(/\s+/).filter(Boolean).slice(0, 3).join('.');
    return cls ? `.${cls}` : el.tagName.toLowerCase();
}

/** The pieces of text of a line, in order: a line with a button in it is several of them. */
function partsOf(el: Element): string[] {
    const out: string[] = [];
    const walk = (n: Node): void => {
        if (out.length >= PARTS_MAX) return;
        if (n.nodeType === 3) {
            const s = (n.nodeValue ?? '').trim();
            if (s) out.push(s);
        } else if (n.nodeType === 1 && !(n as HTMLElement).hidden) {
            for (const c of Array.from(n.childNodes)) walk(c);
        }
    };
    walk(el);
    return out;
}

interface Line { name: string; data: Record<string, unknown> }

/** A line as the trail keeps it: its words with their key and arguments; a line with a person's name in it keeps the key only. */
function lineOf(el: Element): Line | null {
    const parts = partsOf(el);
    if (parts.length === 0) return null;
    const from = parts.map((p) => textSource(p)).filter((s) => s !== null);
    const person = from.some((s) => s.vars && ('nick' in s.vars || 'who' in s.vars));
    return {
        name: from[0]?.key ?? nameOf(el),
        data: {
            text: person ? '[a line with a name]' : parts.join(' | ').slice(0, LINE_MAX),
            ...(from[0]?.vars ? { vars: from[0].vars } : {}),
            ...(from.length > 1 ? { keys: from.slice(1).map((s) => s.key) } : {}),
            ...(el.classList.contains('visually-hidden') ? { spoken: true } : {})
        }
    };
}

/** The first dialog on the page that has a text field in it: a key pressed now may be meant for that field. */
function dialogWithText(): Element | null {
    for (const d of Array.from(document.querySelectorAll(DIALOGS))) {
        if (d.closest('[hidden]')) continue;
        if (Array.from(d.querySelectorAll('textarea, input')).some((i) => textField(i))) return d;
    }
    return null;
}

/** What a dialog is set to: its pressed buttons, its values; of a text field only how long it is. */
function settingsOf(dialog: Element): Record<string, unknown> {
    const out: Record<string, unknown> = {};
    const on: string[] = [];
    let n = 0;
    for (const el of Array.from(dialog.querySelectorAll('input, textarea, select, [aria-pressed="true"], [aria-checked="true"]'))) {
        if (++n > SETTINGS_MAX) break;
        const f = textField(el);
        if (f) { out[nameOf(el)] = `${holds(f).length} characters`; continue; }
        const i = el as HTMLInputElement;
        if (i.tagName === 'INPUT' && (i.type === 'checkbox' || i.type === 'radio')) { if (i.checked) on.push(nameOf(el)); }
        else if (i.tagName === 'INPUT' || i.tagName === 'SELECT') out[nameOf(el)] = i.value;
        else on.push(nameOf(el));
    }
    return { ...(on.length ? { on } : {}), ...out };
}

/** Everything written on the page now that counts as a line or a dialog, for the report's end state. */
function onScreen(): Record<string, unknown> {
    const shown = (el: Element): boolean => !el.closest('[hidden]') && (typeof el.checkVisibility !== 'function' || el.checkVisibility());
    const active = document.activeElement;
    return {
        dialogs: Array.from(document.querySelectorAll(DIALOGS)).filter(shown).map((d) => ({ name: nameOf(d), set: settingsOf(d) })),
        lines: Array.from(document.querySelectorAll(LINES)).filter((el) => !el.matches(STACKS) && shown(el)).map(lineOf).filter((l) => l !== null).map((l) => ({ key: l.name, text: l.data.text })),
        focus: active && active !== document.body ? nameOf(active) : null,
        pointerLock: document.pointerLockElement !== null,
        hidden: document.hidden,
        window: { w: innerWidth, h: innerHeight }
    };
}

class PageWatch {
    private field: { el: Field; name: string; keys: number; taken: number; from: number } | null = null;
    private outside: { dialog: string; keys: number; flying: number; taken: number } | null = null;
    private flying: { t: number; keys: Record<string, number> } | null = null;
    private readonly said = new WeakMap<Element, { shape: string; text: string; t: number }>();
    private readonly open = new Map<Element, string>();

    start(): void {
        // the names of the page's switches are in the report's own field `page` (app/diagnostics.ts); only app/env.ts reads the query
        trail.add('page', 'open', { path: location.pathname });
        addEventListener('keydown', (e) => trail.timed(() => this.onKey(e)), { capture: true });
        document.addEventListener('click', (e) => trail.timed(() => this.onClick(e)), { capture: true });
        document.addEventListener('change', (e) => trail.timed(() => this.onChange(e)), { capture: true });
        document.addEventListener('input', (e) => trail.timed(() => { this.hold(textField(e.target)); }), { capture: true });
        document.addEventListener('focusin', (e) => trail.timed(() => this.enter(textField(e.target))), { capture: true });
        document.addEventListener('focusout', () => trail.timed(() => this.leave()), { capture: true });
        addEventListener('blur', (e) => { if (e.target === window) trail.add('focus', 'window.blur'); });
        addEventListener('focus', (e) => { if (e.target === window) trail.add('focus', 'window.focus'); });
        document.addEventListener('visibilitychange', () => trail.add('focus', document.hidden ? 'tab.hidden' : 'tab.shown'));
        document.addEventListener('pointerlockchange', () => trail.add('focus', document.pointerLockElement ? 'pointer.locked' : 'pointer.free'));
        document.addEventListener('fullscreenchange', () => trail.add('focus', document.fullscreenElement ? 'fullscreen.on' : 'fullscreen.off'));
        addEventListener('gamepadconnected', (e) => trail.add('input', 'gamepad.connected', { id: e.gamepad.id, axes: e.gamepad.axes.length }));
        addEventListener('gamepaddisconnected', (e) => trail.add('input', 'gamepad.gone', { id: e.gamepad.id }));
        addEventListener('pagehide', () => this.keepForReload());
        new MutationObserver((l) => trail.timed(() => this.onMutations(l))).observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['hidden'] });
        trail.beforeRead(() => this.flush());
        trail.section('screen', onScreen);
        this.readReload();
    }

    private readonly onKey = (e: KeyboardEvent): void => {
        if (e.repeat) return;
        const f = textField(e.target);
        const code = e.code || 'unknown';
        // who took the key is known only after every listener ran
        const taken = (run: () => void): void => { setTimeout(() => { if (e.defaultPrevented) run(); }, 0); };
        if (f) {
            this.enter(f);
            const now = this.field!;
            now.keys++;
            taken(() => { now.taken++; });
            if (NOT_TEXT.test(code) && !/^(Arrow|Home|End|Delete|Backspace)/.test(code)) trail.add('press', code, { in: now.name });
            return;
        }
        if (/^(Shift|Control|Alt|Meta)/.test(code) && !FLYING.has(code)) return;
        const chord = e.ctrlKey || e.altKey || e.metaKey;
        const d = NOT_TEXT.test(code) || chord ? null : dialogWithText();
        if (d) {
            const name = nameOf(d);
            if (this.outside?.dialog !== name) { this.flushOutside(); this.outside = { dialog: name, keys: 0, flying: 0, taken: 0 }; }
            const o = this.outside!;
            o.keys++;
            if (FLYING.has(code)) o.flying++;
            taken(() => { o.taken++; });
            return;
        }
        if (FLYING.has(code) && !chord) {
            const t = performance.now();
            if (this.flying && t - this.flying.t > FLYING_MS) this.flushFlying();
            this.flying ??= { t, keys: {} };
            this.flying.keys[code] = (this.flying.keys[code] ?? 0) + 1;
            return;
        }
        this.flushFlying();
        const mods = [e.ctrlKey && 'Ctrl', e.altKey && 'Alt', e.metaKey && 'Meta', e.shiftKey && 'Shift'].filter(Boolean).join('+');
        trail.add('press', mods ? `${mods}+${code}` : code);
    };

    private readonly onClick = (e: MouseEvent): void => {
        const el = (e.target as Element | null)?.closest?.(PRESSABLE);
        if (!el) return;
        this.flush();
        const dialog = el.closest(DIALOGS);
        trail.add('button', nameOf(el), {
            by: !e.isTrusted ? 'page' : e.detail === 0 ? 'key' : 'pointer',
            ...(dialog ? { in: nameOf(dialog) } : {}),
            ...(el.hasAttribute('data-scene') ? { scene: el.getAttribute('data-scene') } : {}),
            ...((el as HTMLButtonElement).disabled ? { disabled: true } : {})
        });
    };

    private readonly onChange = (e: Event): void => {
        const el = e.target as HTMLInputElement | null;
        if (!el || typeof el.tagName !== 'string' || textField(el)) return;
        const v = el.type === 'checkbox' || el.type === 'radio' ? el.checked : el.type === 'file' ? `${el.files?.length ?? 0} files` : el.value;
        trail.add('value', nameOf(el), { v });
    };

    private hold(f: Field | null): void {
        if (f) trail.typed(nameOf(f), holds(f));
    }

    private enter(f: Field | null): void {
        if (this.field?.el === f) return;
        this.leave();
        if (!f) return;
        this.flushOutside();
        this.field = { el: f, name: nameOf(f), keys: 0, taken: 0, from: holds(f).length };
        this.hold(f);
        trail.add('field', this.field.name, { focus: true });
    }

    private leave(): void {
        const f = this.field;
        if (!f) return;
        this.field = null;
        this.hold(f.el);
        this.tellField(f);
    }

    private tellField(f: { el: Field; name: string; keys: number; taken: number; from: number }): void {
        const got = holds(f.el).length;
        if (f.keys > 0 || got !== f.from) trail.add('field', f.name, { keys: f.keys, ...(f.taken ? { takenByThePage: f.taken } : {}), characters: got });
    }

    private flushOutside(): void {
        const o = this.outside;
        this.outside = null;
        if (o) trail.add('field', 'keys outside the fields', { in: o.dialog, keys: o.keys, flyingKeys: o.flying, takenByThePage: o.taken });
    }

    private flushFlying(): void {
        const f = this.flying;
        this.flying = null;
        if (f) trail.add('press', 'flying keys', f.keys);
    }

    private flush(): void {
        this.flushFlying();
        this.flushOutside();
        const f = this.field;
        if (!f) return;
        this.hold(f.el);
        this.tellField(f);
        f.keys = f.taken = 0;
        f.from = holds(f.el).length;
    }

    private onMutations(list: MutationRecord[]): void {
        const gone = new Set<Element>();
        const lines = new Set<Element>();
        const come = new Set<Element>();
        for (const m of list) {
            const target = m.target;
            if (m.type === 'childList') {
                let inside = false;
                for (const n of Array.from(m.addedNodes)) {
                    if (n.nodeType !== 1) continue;
                    const el = n as Element;
                    if (el.matches(DIALOGS)) come.add(el);
                    if (el.matches(LINES)) { lines.add(el); inside = true; }
                    if (!el.firstElementChild) continue;
                    for (const d of Array.from(el.querySelectorAll(DIALOGS))) come.add(d);
                    for (const l of Array.from(el.querySelectorAll(LINES))) { lines.add(l); inside = true; }
                }
                if (this.open.size > 0 && m.removedNodes.length > 0) for (const d of this.open.keys()) if (!d.isConnected) gone.add(d);
                if (inside || m.addedNodes.length === 0) continue;
            } else if (m.type === 'attributes') {
                const el = target as Element;
                if (el.matches(DIALOGS)) (el.hasAttribute('hidden') ? gone : come).add(el);
                if (el.hasAttribute('hidden')) { this.said.delete(el); continue; }
                for (const l of Array.from(el.querySelectorAll(LINES))) lines.add(l);
            }
            const el = target.nodeType === 1 ? (target as Element) : target.parentElement;
            const line = el?.closest(LINES);
            if (line) lines.add(line);
        }
        if (gone.size > 0 || come.size > 0) this.dialogs(gone, come);
        for (const l of lines) this.line(l);
    }

    /** A dialog that draws itself again is taken out and put back in one step: that is no closing. */
    private dialogs(gone: Set<Element>, come: Set<Element>): void {
        const fresh = [...come].filter((el) => el.isConnected && !el.closest('[hidden]') && !this.open.has(el));
        const names = new Set(fresh.map(nameOf));
        for (const el of gone) {
            const name = this.open.get(el);
            if (name === undefined) continue;
            this.open.delete(el);
            if (!names.delete(name)) trail.add('dialog', name, { closed: true, set: settingsOf(el) });
            else for (const f of fresh) if (nameOf(f) === name) this.open.set(f, name);
        }
        for (const el of fresh) {
            if (this.open.has(el)) continue;
            const name = nameOf(el);
            this.open.set(el, name);
            trail.add('dialog', name, { opened: true });
        }
    }

    private line(el: Element): void {
        if (!el.isConnected || el.matches(STACKS) || el.closest('[hidden]')) return;
        const text = partsOf(el).join(' | ').slice(0, LINE_MAX);
        if (!text) return;
        const was = this.said.get(el);
        if (was?.text === text) return;
        const shape = text.replace(/\d+/g, '#');
        const t = performance.now();
        if (was && was.shape === shape && t - was.t < SAME_LINE_MS) return;
        this.said.set(el, { shape, text, t });
        const l = lineOf(el);
        if (l) trail.add('line', l.name, l.data);
    }

    private keepForReload(): void {
        trail.add('page', 'left');
        try { sessionStorage.setItem(TAB_KEY, trail.tail(TAIL_EVENTS, TAIL_CHARS)); } catch { /* storage is off: the next page starts without it */ }
    }

    private readReload(): void {
        try {
            const s = sessionStorage.getItem(TAB_KEY);
            if (!s) return;
            sessionStorage.removeItem(TAB_KEY);
            trail.setBefore(JSON.parse(s));
        } catch { /* storage is off, or not ours */ }
    }
}

if (typeof document !== 'undefined' && typeof MutationObserver !== 'undefined') new PageWatch().start();
