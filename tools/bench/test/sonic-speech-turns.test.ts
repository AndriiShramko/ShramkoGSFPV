// Train 7, lane fix-c19-checks: a queue of spoken lines is over when its last line was SAID (apps/fly/src/sonic/speech-turns.ts).
// The release check tutor-say-start failed at key K after cars 18 and 19: the package's browser voice ends a line at its latest end
// counted from the hand-over, so all 24 lines of the key help "ended" about 20 s after the press, the flight went on and the
// lesson's line cut the rest. The real path here: the page's engine (browserDeps.createEngine) over a browser voice that says one
// line after another at the estimated speed, and key K's own help (KeyHelp, keyHelpLines).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defaultPrefs, resolveTheme } from '../../../packages/sonic-fpv/src';
import type { SpeechLine } from '../../../packages/sonic-fpv/src';
import { browserDeps } from '../../../apps/fly/src/sonic/audio';
import { KeyHelp, keyHelpLines } from '../../../apps/fly/src/sonic/mode-keys';

class FakeUtterance {
    text: string;
    rate = 1;
    pitch = 1;
    volume = 1;
    lang = '';
    voice = null;
    onend: (() => void) | null = null;
    onerror: (() => void) | null = null;
    constructor(text: string) {
        this.text = text;
    }
}

/** A browser's voice: one line at a time, each as long as the package estimates; `mute`: it never says that a line ended. */
class FakeSynth {
    said: string[] = [];
    handed = 0;
    mute = false;
    private queue: FakeUtterance[] = [];
    private current: FakeUtterance | null = null;
    private timer: ReturnType<typeof setTimeout> | undefined;

    get speaking(): boolean {
        return this.current !== null;
    }

    getVoices(): never[] {
        return [];
    }

    speak(u: FakeUtterance): void {
        this.handed++;
        this.queue.push(u);
        this.next();
    }

    cancel(): void {
        const all = [this.current, ...this.queue];
        this.queue = [];
        this.current = null;
        clearTimeout(this.timer);
        // a browser reports a cancelled line a moment later
        setTimeout(() => all.forEach((u) => u?.onerror?.()), 5);
    }

    private next(): void {
        if (this.current || this.queue.length === 0 || this.mute) return;
        const u = (this.current = this.queue.shift()!);
        this.said.push(u.text);
        this.timer = setTimeout(() => {
            this.current = null;
            u.onend?.();
            this.next();
        }, (0.4 + u.text.length * 0.065) * 1000);
    }
}

let synth: FakeSynth;
const engine = () => browserDeps.createEngine({ theme: resolveTheme(defaultPrefs().theme), prefs: defaultPrefs(), locale: 'en', caption: () => undefined });
const HELP = keyHelpLines(() => 'X');

beforeEach(() => {
    vi.useFakeTimers();
    synth = new FakeSynth();
    vi.stubGlobal('speechSynthesis', synth);
    vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance);
});
afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
});

describe('a queue of spoken lines is over when its last line was said', () => {
    it('key K: the flight waits until the last of the keys was said', async () => {
        const e = engine();
        const saidAtHold: [boolean, number][] = [];
        const help = new KeyHelp({
            lines: () => HELP,
            say: (line, interrupt) => e.say(line, { interrupt }),
            hold: (on) => saidAtHold.push([on, synth.said.length]),
            listen: () => () => undefined,
            cutLine: { key: 'sonic.say.helpCut' }
        });
        help.toggle();
        await vi.advanceTimersByTimeAsync(30_000);
        // over a minute of lines: at 30 s the help is still being said and the flight waits
        expect(synth.said.length).toBeLessThan(HELP.length);
        expect(saidAtHold).toEqual([[true, 0]]);
        await vi.advanceTimersByTimeAsync(120_000);
        expect(synth.said.length).toBe(HELP.length);
        expect(new Set(synth.said).size).toBe(HELP.length);
        expect(saidAtHold).toEqual([[true, 0], [false, HELP.length]]);
    });

    it('a line that interrupts is said at once; the lines it cut are over and never said', async () => {
        const e = engine();
        const over: string[] = [];
        const say = (line: SpeechLine, interrupt: boolean): void => void e.say(line, { interrupt }).then(() => over.push(line.key));
        HELP.slice(0, 5).forEach((line) => say(line, false));
        await vi.advanceTimersByTimeAsync(2000);
        const before = synth.said.length;
        say({ key: 'sonic.say.helpCut' }, true);
        say({ key: 'help.digits' }, false);
        await vi.advanceTimersByTimeAsync(20_000);
        expect(synth.said.slice(before)).toEqual(['Back to the flight.', 'Use the number keys to answer a question.']);
        expect(over).toHaveLength(7);
        expect(over.slice(-2)).toEqual(['sonic.say.helpCut', 'help.digits']);
        expect(e.speaking).toBe(false);
    });

    it('a voice that never reports an end holds nothing for minutes: after the first latest end the rest go at once', async () => {
        synth.mute = true;
        const e = engine();
        let over = 0;
        HELP.forEach((line) => void e.say(line).then(() => over++));
        await vi.advanceTimersByTimeAsync(45_000);
        expect(synth.handed).toBe(HELP.length);
        expect(over).toBe(HELP.length);
    });
});
