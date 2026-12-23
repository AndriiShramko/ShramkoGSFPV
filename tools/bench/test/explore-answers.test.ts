// Lane m93-paths: the judge 'a press does something' (I3). The three things it took for an answer of a dead Shift+T are here as the
// review's run 51087707366 recorded them; none of them is one.
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { blindTo, came, effectOf, kindOf, LINES, restless } from '../src/explore/answers';
import type { Own, Seen } from '../src/explore/answers';
import type { PageState } from '../src/explore/page';

const HINT = ['div.msg-text|msg-text|,,,,,|This scene has a course saved by pilots: Shift+T flies it|', 'div.msg|msg msg-info interactive|,,,,,||'];
const SWITCH_OFF = 'action=course-switch|btn course-switch|false,,,,,||';
const SWITCH_ON = 'action=course-switch|btn course-switch on|true,,,,,||';
const X = 'span.||,,,,,|x|';
const base = ['action=pause|btn pause|,,,,,|Pause|', SWITCH_OFF, '@paused|false', '@store|{"a":1}', '@drone|-8.6,5.9,-21.2', 'div.osd|osd tr|,,,,,|12.6 V  0.6 s|'];
const nothing = new Set<string>();

const state = (more: Partial<PageState> = {}): PageState => ({
    status: 'ready', kind: 'flying', lock: false, text: false, paused: false, windows: [], editor: null, on: false, source: 'none', id: null, seed: null, gates: 0,
    serverTracks: 1, saved: null, problem: null, progress: null, box: null, wallsBusy: false, flown: [], scan: null, drone: { pos: [0, 0, 0], quat: [1, 0, 0, 0] }, spawn: [0, 0, 0, 0],
    size: 1, bounds: null, link: null, url: '', messages: [], store: {}, ...more
});
const own = (more: Partial<Own> = {}): Own => ({ shown: true, text: '', state: 'btn|', chosen: false, ...more });
const at = (s: Partial<PageState> = {}, o: Own | null = null, look: string[] = []): Seen => ({ s: state(s), look, own: o });
const told = (what: string, a: Seen, b: Seen) => effectOf(what)!.told(a, b);

describe('what comes after a press', () => {
    it('a hint that faded after 6 s is no answer', () => {
        expect(came([...base, ...HINT], base, nothing)).toEqual([]);
    });
    it('the store\'s own notice is no answer', () => {
        expect(came(base, base.map((x) => (x.startsWith('@store') ? '@store|{"a":2}' : x)), nothing)).toEqual([]);
    });
    it('the tail of a load is no answer: it changed in the equal wait too', () => {
        const tail = [SWITCH_ON, '@drone|6.0,5.6,-28.6', 'div.osd|osd bl|,,,,,|THR 0%  0.0 m/s  ALT -0.0 m|'];
        const loaded = [...base.filter((x) => x !== SWITCH_OFF && !x.startsWith('@drone')), ...tail];
        expect(came(base, loaded, restless([base, loaded, base]))).toEqual([]);
    });
    it('the x that came or went is no answer', () => {
        expect(came(base, [...base, X], nothing)).toEqual([]);
        expect(came([...base, X], base, nothing)).toEqual([]);
    });
    it('a new line, a changed control and a changed state are answers', () => {
        const line = 'div.msg-text|msg-text|,,,,,|Copied|';
        expect(came(base, [...base, line], nothing)).toEqual([line]);
        expect(came(base, [...base.filter((x) => x !== SWITCH_OFF), SWITCH_ON], nothing)).toEqual([SWITCH_ON]);
        expect(came(base, base.map((x) => (x === '@paused|false' ? '@paused|true' : x)), nothing)).toEqual(['@paused|true']);
    });
    it('a hint that came by itself does not hide the line a press brings', () => {
        const line = 'div.msg-text|msg-text|,,,,,|Copied|';
        const noise = restless([base, [...base, ...HINT]]);
        expect(came([...base, ...HINT], [...base, ...HINT, line], noise)).toEqual([line]);
    });
    it('a clock is one kind whatever it shows, two messages are two', () => {
        expect(kindOf('p.clock|clock|,,,,,|0:14|')).toBe(kindOf('p.clock|clock|,,,,,|0:15|'));
        expect(kindOf(HINT[0]!)).not.toBe(kindOf('div.msg-text|msg-text|,,,,,|Copied|'));
    });
});

describe('a press with a known effect', () => {
    it('Shift+T: the course goes on or off, or a line says why not; no other change counts', () => {
        const a = at({ messages: ['This scene has a course saved by pilots: Shift+T flies it'] });
        expect(told('key:Shift+KeyT', a, at({ on: true, gates: 12 }))).toBe('yes');
        expect(told('key:Shift+KeyT', a, at({ messages: ['The course is on its way: it shows in a moment.'] }))).toBe('yes');
        expect(told('key:Shift+KeyT', a, at({ progress: 'Course: finding the free space' }))).toBe('yes');
        // the three of the review
        expect(told('key:Shift+KeyT', a, at())).toBe('no');
        expect(told('key:Shift+KeyT', a, at({ ...a.s, store: { 'gsfpv.prefs.v1': 'new' } }))).toBe('no');
        expect(told('key:Shift+KeyT', a, at({ ...a.s, drone: { pos: [6, 5.6, -28.6], quat: [1, 0, 0, 0] } }))).toBe('no');
        expect(effectOf('action=course-switch')).toBe(effectOf('key:Shift+KeyT'));
    });
    it('the lines it knows are the page\'s own', () => {
        const en = JSON.parse(readFileSync(new URL('../../../packages/i18n/locales/fly/course/en.json', import.meta.url), 'utf8')) as Record<string, string>;
        for (const k of ['course.list.none', 'course.coming', 'course.list.coming', 'course.generating']) expect(en[k], k).toMatch(LINES.toggle);
        expect(en['course.edit.coming']).toMatch(LINES.edit);
        expect(en['course.off']).not.toMatch(LINES.toggle);
    });
    it('key M: the mode changes, or a line says who sets it (the game keys do in the walks)', () => {
        const chip = (m: string): string[] => [`span.mc-mode|mc-mode|,,,,,|${m}|`];
        expect(told('key:KeyM', at({}, null, chip('ANGLE')), at({}, null, chip('HORIZON')))).toBe('yes');
        expect(told('key:KeyM', at({}, null, chip('ANGLE')), at({}, null, chip('ANGLE')))).toBe('no');
        const texts = (p: string): Record<string, string> => JSON.parse(readFileSync(new URL(`../../../${p}`, import.meta.url), 'utf8'));
        const en = { ...texts('packages/i18n/locales/fly/play/en.json'), ...texts('packages/i18n/locales/fly/mode/en.json') };
        for (const k of ['play.game.angleOnly', 'mode.radioDecides']) {
            expect(en[k], k).toMatch(LINES.mode);
            expect(told('key:KeyM', at({}, null, chip('ANGLE')), at({ messages: [en[k]!] }, null, chip('ANGLE')))).toBe('yes');
        }
        expect(told('key:KeyM', at(), at({ messages: ['Something else'] }))).toBe('no');
    });
    it('a shape of the gate bar: the editor says it (seed 4020 of run 51123914864: cube was called dead)', () => {
        const ed = (said: string): Partial<PageState> => ({ kind: 'editor', editor: { open: true, flying: false, selected: 0, changed: true, said, eye: null } });
        expect(told('bar=cube', at(ed('Gate 1 of 15: ring, 0.8 m')), at(ed('Shape changed. Gate 1 of 15: cube, 0.8 m')))).toBe('yes');
        expect(told('bar=cube', at(ed('')), at(ed('')))).toBe('no');
        expect(told('bar=cube', at(ed('It is a cube already')), at(ed('It is a cube already')))).toMatchObject({ why: expect.any(String) });
    });
    it('a button of the top row: its own window, not another one', () => {
        expect(told('action=pause', at({ kind: 'form', windows: ['feedback'] }), at({ kind: 'form', windows: ['feedback'] }))).toBe('no');
        expect(told('action=pause', at(), at({ windows: ['settings'] }))).toBe('no');
        expect(told('action=pause', at(), at({ kind: 'menu', windows: ['pause-menu.summary'] }))).toBe('yes');
        expect(told('action=pause', at({ kind: 'editor' }), at({ kind: 'editor', messages: ['You are editing, so there is no flight to pause.'] }))).toBe('yes');
        expect(told('action=share-top', at({ windows: ['share'] }), at())).toBe('yes');
    });
    it('a switch: its own state; a choice made already is not judged', () => {
        expect(told('action=sound-toggle', at({}, own({ state: 'btn|false' })), at({}, own({ state: 'btn muted|true' })))).toBe('yes');
        expect(told('action=sound-toggle', at({}, own()), at({ messages: ['Something else'] }, own()))).toBe('no');
        expect(effectOf('testid=fb-kind-bug')!.skip!(at({}, own({ chosen: true })))).toBe('chosen already');
    });
    it('a cross: what it stands in goes; a making that ended by itself is not its work', () => {
        expect(told('action=settings-close', at({}, own()), at({}, own()))).toBe('no');
        expect(told('action=settings-close', at({}, own()), at({}, own({ shown: false })))).toBe('yes');
        expect(told('action=gen-progress-cancel', at({ progress: 'x', id: 'a' }), at({ id: 'b', gates: 9 }))).toMatchObject({ why: expect.any(String) });
        expect(effectOf('action=message-close')!.ms).toBeLessThan(6000);
    });
    it('key R is not judged where the drone stands at the start already', () => {
        const away = at({ drone: { pos: [30, 0, 0], quat: [1, 0, 0, 0] } });
        expect(effectOf('key:KeyR')!.skip!(at())).toMatch(/already/);
        expect(effectOf('key:KeyR')!.skip!(away)).toBe(null);
        expect(told('key:KeyR', away, away)).toBe('no');
        expect(told('key:KeyR', away, at())).toBe('yes');
    });
});

describe('a press nobody can judge', () => {
    it('is named with its reason, and only on a machine where that is so', () => {
        expect(blindTo('action=stats-save', false)).toMatch(/outside/);
        expect(blindTo('action=refine', true)).toMatch(/card/);
        expect(blindTo('action=refine', false)).toBe(null);
        expect(blindTo('action=pause', true)).toBe(null);
    });
});

describe('a press with the mouse (explore/steps.ts aim)', () => {
    // the top row jumps while a course is made: a press that fell on the text beside the speaker was called a dead speaker
    const walk = async (landed: (boolean | null)[], at: object | null = { x: 1, y: 2, hit: null, covered: false, window: false }) => {
        const { aim } = await import('../src/explore/steps');
        let clicks = 0;
        const faults: string[] = [];
        vi.stubGlobal('window', { __walk: { at: () => at, landed: () => landed[clicks - 1] ?? null } });
        const page = { evaluate: async (f: (a?: unknown) => unknown, a?: unknown) => f(a), mouse: { move: async () => undefined, click: async () => { clicks++; } } };
        const got = await aim({ page, fault: (c: string, n: string) => { faults.push(`${c}:${n}`); } } as never, 'action=x');
        vi.unstubAllGlobals();
        return { got, clicks, faults };
    };
    it('beside its button: once more, and beside it again is no dead button', async () => {
        expect(await walk([false, true])).toMatchObject({ got: 'hit', clicks: 2 });
        expect(await walk([false, false])).toMatchObject({ got: 'missed', clicks: 2 });
    });
    it('a press that landed, or that nobody can tell of, is made once', async () => {
        expect(await walk([true])).toMatchObject({ got: 'hit', clicks: 1 });
        expect(await walk([null])).toMatchObject({ got: 'hit', clicks: 1 });
    });
    it('no button, or a window over it: no press; something else over it is a fault and one press', async () => {
        expect(await walk([], null)).toMatchObject({ got: 'gone', clicks: 0 });
        expect(await walk([], { x: 1, y: 2, hit: 'b', covered: true, window: true })).toMatchObject({ got: 'gone', clicks: 0 });
        expect(await walk([false], { x: 1, y: 2, hit: 'b', covered: true, window: false })).toEqual({ got: 'hit', clicks: 1, faults: ['I3:covered:action=x'] });
    });
});
