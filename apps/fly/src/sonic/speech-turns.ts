// One spoken line at a time (train 7, lane fix-c19-checks). The sound package's browser voice (audio/speech.ts) gives every line
// a latest end, twice its estimated length and 4 s, counted from the moment the line is HANDED to it. A line that waits behind
// others in the browser's queue therefore "ends" while it is still waiting: key K says 24 lines, over a minute, and all of them had
// "ended" about 20 s after the press. The flight went on under the help, and a lesson's line the help had cut was said again and cut
// the rest of the keys. Here a line is handed over when the one before it is over, so its latest end counts from its own start.
//
// No DOM, no clock of its own but `now` (tools/bench/test/sonic-speech-turns.test.ts).
import { estimateSpeechS } from '@shramko/sonic-fpv/audio';
import type { SpeechOut } from '@shramko/sonic-fpv';

type SpeakOptions = Parameters<SpeechOut['speak']>[1];

interface Turn {
    readonly text: string;
    readonly o: SpeakOptions;
    readonly over: () => void;
}

/** The package's latest end of a line, ms from its hand-over (audio/speech.ts: the estimate twice and 4 s). */
const latestEndMs = (text: string, rate: number): number => (estimateSpeechS(text, rate) * 2 + 4) * 1000;

/** A SpeechOut that hands `voice` one line at a time, in order; a line that interrupts ends the one being said and those waiting. */
export class SpeechTurns implements SpeechOut {
    private readonly voice: SpeechOut;
    private readonly now: () => number;
    private waiting: Turn[] = [];
    private current: Turn | null = null;
    /**
     * The last line reached its latest end: this browser's voice reports no ends (it has none installed). Waiting for each line in
     * turn would then hold a lesson for minutes, so the lines go to the voice at once, as it queues them, until one ends in time.
     */
    private unreported = false;

    constructor(voice: SpeechOut, now: () => number = () => performance.now()) {
        this.voice = voice;
        this.now = now;
    }

    get speaking(): boolean {
        return this.current !== null || this.waiting.length > 0 || this.voice.speaking;
    }

    speak(text: string, o: SpeakOptions): Promise<void> {
        if (text.trim() === '') return this.voice.speak(text, o);
        return new Promise<void>((over) => {
            const turn: Turn = { text, o, over };
            if (o.interrupt) {
                this.drop();
                this.hand(turn);
            } else {
                this.waiting.push(turn);
                this.next();
            }
        });
    }

    cancel(): void {
        this.drop();
        this.voice.cancel();
    }

    /** The lines waiting are over unsaid; the one being said is no longer waited for (the voice ends it). */
    private drop(): void {
        const left = this.waiting;
        this.waiting = [];
        this.current = null;
        for (const turn of left) turn.over();
    }

    private next(): void {
        while (this.waiting.length > 0 && (this.current === null || this.unreported)) this.hand(this.waiting.shift()!);
    }

    private hand(turn: Turn): void {
        this.current = turn;
        const from = this.now();
        const ended = (): void => {
            this.unreported = this.now() - from >= latestEndMs(turn.text, turn.o.rate) - 50;
            if (this.current === turn) this.current = null;
            turn.over();
            this.next();
        };
        this.voice.speak(turn.text, turn.o).then(ended, ended);
    }
}
