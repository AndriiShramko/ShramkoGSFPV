// How long the top bar's line keeps what it was told (lane editor3, train 3 I2, the lead's decision D6): a refusal (a refused
// Save, a new gate that is red) stays until the pilot's next action, never on a timer; what an edit did goes back to the
// standing hint after DONE_MS. The next action is a key or a press that came AFTER the refusal was told (the press that
// caused a refusal does not clear it). Pure: the bar gives the show function and the event times.

/** what an edit did stays this long, ms (as before I2: 3 s) */
export const DONE_MS = 3000;

export class LineHold {
    private timer: ReturnType<typeof setTimeout> | null = null;
    private holding = false;
    private toldAt = -Infinity;
    private leastMs = 0;

    /** show(text, refused): the line's text; null: the standing hint */
    constructor(private readonly show: (text: string | null, refused: boolean) => void) {}

    /**
     * `now`: the page time of the telling (performance.now(), the clock of Event.timeStamp). `stay`: the line stays until the
     * pilot's next action (a refusal always; review of p-save-msg: also a calm answer to a press, such as 'This course is saved
     * already', too long to read in DONE_MS), else it goes back after DONE_MS. `leastMs`: an action sooner than this does not
     * clear it (lane m92-gen: a line that comes seconds after the press meets a pilot who is doing something already).
     */
    tell(text: string, refused: boolean, now: number, stay: boolean = refused, leastMs = 0): void {
        this.stop();
        this.show(text, refused);
        this.holding = stay;
        this.toldAt = now;
        this.leastMs = leastMs;
        if (!stay) this.timer = setTimeout(() => { this.timer = null; this.show(null, false); }, DONE_MS);
    }

    /** the pilot acted (a key down, a press) at `eventTime`; a refusal told after that event started stays */
    acted(eventTime: number): void {
        if (!this.holding || eventTime <= this.toldAt + this.leastMs) return;
        this.holding = false;
        this.show(null, false);
    }

    /** a refusal is on the line */
    get held(): boolean {
        return this.holding;
    }

    /** the line was set by something else (adding, flying): no refusal held, no timer */
    reset(): void {
        this.stop();
        this.holding = false;
    }

    stop(): void {
        if (this.timer !== null) clearTimeout(this.timer);
        this.timer = null;
    }
}
