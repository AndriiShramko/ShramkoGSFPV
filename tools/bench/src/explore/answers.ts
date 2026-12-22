// Lane m93-paths: did a press do something (invariant I3)? The pure part, no browser here.
//
// Two judges, the first that fits decides:
//  1. EFFECTS: a key or button whose effect is known (docs/course-flows.md) is judged by that effect and by nothing else.
//  2. `came`: for every other press the answer is only what COMES: a new line, a new or changed control, a changed state. Never what goes
//     away, never the store's own notice, never what changed by itself in an equal wait without a press just before.
// A press whose effect the walker cannot see is 'not judged': counted and named in the result, never a pass.
//
// Why so strict: a build whose Shift+T was dead passed 9 of 9 presses, 'answered' by a hint that faded, by the store and by the tail
// of a load (the review of this lane, run 51087707366). tools/bench/test/explore-answers.test.ts holds those three.
import type { PageState } from './page';

/** The pressed button itself: is it still in sight, its words, its class and aria state. */
export interface Own { shown: boolean; text: string; state: string; chosen: boolean }
export interface Seen { s: PageState; look: string[]; own: Own | null }

/** 'yes', 'no' (not yet), or why it cannot be told */
export type Told = 'yes' | 'no' | { why: string };
export interface Effect {
    /** the press cannot show anything from here (the drone stands at the start, one gate only): why */
    skip?: (a: Seen) => string | null;
    told: (a: Seen, b: Seen) => Told;
    /** the longest wait, when the thing also ends by itself (a message fades) */
    ms?: number;
    /** the line it may answer with: when that line stood there before the press, a second press cannot be told from a dead one */
    line?: RegExp;
}

const yes = (ok: boolean): Told => (ok ? 'yes' : 'no');
const newMessages = (a: Seen, b: Seen): string[] => b.s.messages.filter((m) => !a.s.messages.includes(m));
/** a line of the page that names why the press does not do its usual thing, or that it is on its way; it came with the press */
const says = (a: Seen, b: Seen, line: RegExp): boolean => newMessages(a, b).some((m) => line.test(m));
const asks = (a: Seen, b: Seen): boolean => b.s.kind === 'question' && a.s.kind !== 'question';
const edSaid = (a: Seen, b: Seen): boolean => !!b.s.editor?.said && b.s.editor.said !== a.s.editor?.said;
const has = (s: Seen, name: RegExp): boolean => s.look.some((x) => name.test(x));

/** The lines of the page, in English, as packages/i18n/locales/fly has them (the unit test reads them there). */
export const LINES = Object.freeze({
    /** Shift+T with nothing to show, or with the course or the list on its way (course/kept-press.ts, course.ts listAct) */
    toggle: /^(No course is saved for this scene yet|The course is on its way|The list of this scene's courses is on its way|Building a course in the free space)/,
    edit: /^The course is on its way/,
    /** m93-fix: Pause over the course editor */
    pause: /no flight to pause/,
    /** key M where the flight mode is not the pilot's to choose: the game keys, or a switch of the radio */
    mode: /^(The game keys fly in angle mode|Your radio's switch )/
});

/** The button's or key's own window opens; pressed again it closes. */
const window_ = (own: RegExp, line?: RegExp): Effect => ({
    ...(line ? { line } : {}),
    told: (a, b) => yes(a.s.windows.some((x) => own.test(x)) !== b.s.windows.some((x) => own.test(x)) || (!!line && says(a, b, line)))
});
/** A switch, a list's head, one of several choices: its own state changes, or it goes with the menu it closes. */
const own: Effect = {
    skip: (a) => (a.own?.chosen ? 'chosen already' : null),
    told: (a, b) => yes(!!a.own && !!b.own && (!b.own.shown || b.own.state !== a.own.state))
};
/** A cross, Close, Cancel: what it stands in goes. */
const closes: Effect = { told: (_a, b) => yes(!!b.own && !b.own.shown) };
/** with no course saved Shift+T builds one: its progress line comes */
const toggled: Effect = { line: LINES.toggle, told: (a, b) => yes(b.s.on !== a.s.on || (!!b.s.progress && !a.s.progress) || says(a, b, LINES.toggle) || asks(a, b)) };
const sized: Effect = { told: (a, b) => yes(b.s.size !== a.s.size) };
const paused = window_(/^pause-menu/, LINES.pause);
const generates: Effect = { told: (a, b) => yes((b.s.kind === 'dialog' && a.s.kind !== 'dialog') || asks(a, b) || (!!b.s.progress && !a.s.progress)) };
const edits: Effect = { line: LINES.edit, told: (a, b) => yes((!!b.s.editor?.open && !a.s.editor?.open) || asks(a, b) || (!!b.s.progress && !a.s.progress) || b.s.kind === 'noroom' || says(a, b, LINES.edit)) };
/** a command of the editor on its course: the gates change, or the editor says why not */
const gatesChange: Effect = { told: (a, b) => yes(JSON.stringify(b.s.scan) !== JSON.stringify(a.s.scan) || edSaid(a, b)) };
const list = (item: RegExp): Effect => ({ told: (a, b) => yes(has(a, item) !== has(b, item) || edSaid(a, b)) });
const modeSaid = (s: Seen): string => s.look.filter((x) => /\bmc-mode\b/.test(x)).join();
const far = (s: PageState): number | null => (s.drone && s.spawn ? Math.hypot(...[0, 1, 2].map((i) => s.drone!.pos[i]! - s.spawn![i]!)) : null);

const EFFECTS: readonly (readonly [RegExp, Effect])[] = [
    // keys, pressed while the drone flies and nothing is open
    [/^key:Shift\+KeyT$|^action=(course-switch|pause\.course\.toggle)$/, toggled],
    [/^key:(Control\+)?Shift\+KeyG$|^action=pause\.course$/, generates],
    [/^key:Shift\+KeyB$|^action=pause\.course\.edit$/, edits],
    [/^key:KeyP$|^action=pause$/, paused],
    [/^key:KeyB$|^action=(open-feedback|pause\.feedback)$/, window_(/^feedback/)],
    [/^key:KeyL$|^action=(share-top|pause\.share)$/, window_(/^share/)],
    [/^key:KeyK$/, window_(/^how-to-fly/)],
    [/^key:Digit9$|^action=pause\.rooms$/, window_(/^rooms-panel/)],
    [/^key:(Shift\+)?Bracket(Left|Right)$|^action=scale-(up|down)$/, sized],
    // the button of the flight mode says the mode; so does a pilot's screen reader
    [/^key:KeyM$/, { line: LINES.mode, told: (a, b) => yes(modeSaid(a) !== modeSaid(b) || says(a, b, LINES.mode)) }],
    [/^key:KeyR$/, {
        skip: (a) => (far(a.s) === null || far(a.s)! < 1.5 ? 'the drone stands at the start already' : null),
        told: (a, b) => yes(far(b.s) !== null && far(b.s)! < Math.min(1, far(a.s)!))
    }],
    // the top row and the pause menu
    [/^action=(open-settings|pause\.settings)$/, window_(/^settings/)],
    [/^action=open-controls$/, window_(/^radio/)],
    [/^action=(messages-open|messages-more|pause\.messages)$/, window_(/^messages-panel/)],
    [/^action=pause\.course\.list$/, { told: (a, b) => yes(b.s.windows.includes('course-list') || says(a, b, LINES.toggle)) }],
    [/^action=pause\.continue$/, { told: (_a, b) => yes(b.s.kind !== 'menu') }],
    [/^action=(sound-toggle|mode-chip|walls-toggle|gpu-line-how|voxels-mode-.*|mode-(acro|angle|horizon)|throttle-.*)$/, own],
    [/^testid=(walls-summary|fb-kind-.*)$|^summary\./, own],
    [/^action=(gen-level|gen-where|course-level)-(beginner|medium|pro|here|scan|add)$/, own],
    // what stands over the flight goes
    [/^action=gen-progress-cancel$/, { told: (a, b) => (b.s.id !== a.s.id && b.s.gates > 0 ? { why: 'the course came before the press' } : yes(!b.s.progress)) }],
    // a message fades by itself after some seconds: its cross has less time
    [/^action=message-close$/, { ...closes, ms: 1000 }],
    [/^action=course-hud-close$/, { told: (a, b) => yes(b.s.on !== a.s.on || (!!b.own && !b.own.shown)) }],
    [/^(action=.*-(close|cancel|x)|button\.panel-x|exit=.*|ask=.*|item=close)$/, closes],
    // the course editor
    [/^bar=(next|prev)$/, {
        skip: (a) => (a.s.gates < 2 ? 'one gate only' : null),
        told: (a, b) => yes(b.s.editor?.selected !== a.s.editor?.selected || edSaid(a, b))
    }],
    [/^bar=(delete|duplicate)$|^top=(undo|redo)$|^add-click$/, gatesChange],
    // the shape is in no pose of the course: the editor says it, also when the gate has it already ('same')
    [/^bar=(ring|square|dive|cube)$/, { told: (a, b) => (edSaid(a, b) ? 'yes' : a.s.editor?.said ? { why: 'the editor said the same line before the press' } : 'no') }],
    [/^top=fly$/, { told: (a, b) => yes(b.s.editor?.flying !== a.s.editor?.flying || asks(a, b) || edSaid(a, b)) }],
    [/^top=exit$/, { told: (a, b) => yes(!b.s.editor?.open || b.s.editor.flying !== a.s.editor?.flying || asks(a, b)) }],
    [/^top=save$/, { told: (a, b) => yes(edSaid(a, b) || asks(a, b) || newMessages(a, b).length > 0 || (b.s.text && !a.s.text) || b.s.saved !== a.s.saved) }],
    [/^top=add$/, list(/^add=/)],
    [/^top=course$/, list(/^item=/)]
];

/** The known effect of a press, or null: then `came` judges. `what`: a button by its name, a key as 'key:Shift+KeyT'. */
export const effectOf = (what: string): Effect | null => EFFECTS.find(([re]) => re.test(what))?.[1] ?? null;

/** What a press does outside the page's reach: a file, the system's own share window, the clipboard; the walker sees nothing of it. */
const OUTSIDE = /^action=(stats-save|stats-save-json|stats-copy|share-(instagram|native|save|copy|fly-copy))$/;
/** Only the drawn scan shows it, or it needs WebGPU: nothing of it on a machine without a card. */
const DRAWN = /^action=(floaters-open|floaters-clean|refine|voxel-legend-off|pause\.measure)$/;
/** Why this button's press is not judged here, or null. */
export const blindTo = (what: string, noCard: boolean): string | null =>
    (OUTSIDE.test(what) ? 'its effect is outside the page' : noCard && DRAWN.test(what) ? 'its effect needs the graphics card' : null);

// --- the second judge: what comes -------------------------------------------------------------------------------------------------

/** A line of `look()`: name|class|aria|own words|value, or @state|value. */
const parts = (x: string): string[] => x.split('|');
/** What a line is about, without what it says: a clock is one kind whatever it shows. A message is known by its words, or one hint that
 *  came by itself would hide the line a press brings. */
export function kindOf(x: string): string {
    const p = parts(x);
    if (x.startsWith('@')) return p[0]!;
    return (/\bmsg-text\b/.test(p[1] ?? '') ? [p[0], p[1], p[3]] : [p[0], p[1]]).join('|').replace(/\d+/g, '#');
}

/** What is never an answer, however it changes: the store's notice, the flight's own numbers, a mark with no name and no word (the 'x'). */
function idle(x: string): boolean {
    if (/^@(store|drone)\|/.test(x)) return true;
    const [name = '', cls = '', aria = '', words = '', value = ''] = parts(x);
    if (x.startsWith('@')) return false;
    if (/\bosd\b/.test(cls)) return true;
    return !/=/.test(name) && !cls.trim() && !/[^,]/.test(aria) && !value && words.replace(/[^\p{L}]/gu, '').length < 2;
}

/** The kinds that came, went or changed while nobody pressed anything: `samples` are looks one after another. */
export function restless(samples: readonly (readonly string[])[]): Set<string> {
    const out = new Set<string>();
    for (let i = 1; i < samples.length; i++) {
        const [a, b] = [new Set(samples[i - 1]), new Set(samples[i])];
        for (const x of a) if (!b.has(x)) out.add(kindOf(x));
        for (const x of b) if (!a.has(x)) out.add(kindOf(x));
    }
    return out;
}

/** What the press brought: lines of `after` that were not there before it, without the restless and the idle. Empty: no answer. */
export function came(before: readonly string[], after: readonly string[], noise: ReadonlySet<string>): string[] {
    const was = new Set(before);
    return after.filter((x) => !was.has(x) && !idle(x) && !noise.has(kindOf(x)));
}
