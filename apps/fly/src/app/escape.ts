// What Escape does (lane m93-fix, the owner's message 93: the agents walk every pilot's path before he meets it). THE ONE ORDER, for
// the whole page: Escape takes the topmost thing away, exactly one thing a press.
//  1. a small menu, a tip or a question on top (OWN_ESCAPE): it closes itself, its own listener does it;
//  2. the topmost window (app/key-owner.ts windowOpen): the window's own listener, or ui/panel-head.ts closeTop through
//     app/builtin/pause.ts;
//  3. what a feature laid over the flight without a window, in the order of ESCAPE_ORDER below: the feature says with add() how it
//     is taken away, never with a keydown listener of its own;
//  4. nothing of these is up: the key goes on to the course editor (course/editor/warn.ts escTarget) or opens the pause menu.
// The listener is on the window in the capture phase and is made with the flight, before any feature's.
// While the mouse is captured the browser keeps Escape for itself: it lets the mouse go and the page sees no key. The loss of the
// capture is then the press (lockLost, called by app/builtin/play.ts): it is played to the page as the key it was, so one press does
// the same one thing with a captured mouse and with a free one.
import { windowOpen } from './key-owner';

/** The things of step 3, topmost first. A new one is named here, so the order is read in one place.
 *  making: a course being made (it ends); answer: the course box that says why there is no course (it closes); testFlight: the
 *  course editor's test flight (back to editing; the pause menu stays on key P). All three: app/builtin/course.ts */
export const ESCAPE_ORDER = ['making', 'answer', 'testFlight'] as const;
export type EscapeThing = (typeof ESCAPE_ORDER)[number];

/** What closes itself on Escape and lies over everything else: the mode chip's menu, a tip, the recorder's folder menu, the walls
 *  menu, the editor's menus and questions, a dialog of the browser, and the card of a scene that loads (Cancel). */
export const OWN_ESCAPE = '.mc-pop:not([hidden]), .tip:not([hidden]), .rec-menu:not([hidden]), [data-testid="walls-more"][open], .ce-menu, .life-ask-back, dialog[open], .loading[data-actions]';

/** After a lost capture: how long the page waits to hear that another window took the focus (the browser may tell it second), and how
 *  near a press of Escape the page did hear has to be to be the same press (Safari lets the mouse go and sends the key too). */
export const FOCUS_SETTLE_MS = 50;
export const SAME_PRESS_MS = 150;

const ownUp = (): boolean => typeof document !== 'undefined' && typeof document.querySelector === 'function' && !!document.querySelector(OWN_ESCAPE);

export class EscapeRule {
    private readonly things = new Map<EscapeThing, () => boolean>();

    /** when the page last heard an Escape (performance.now()) */
    private heardAt = -Infinity;
    /** Escape is down now, and what waits for it to come up (afterPress) */
    private down = false;
    private waiting: (() => void)[] = [];

    constructor(private readonly above: () => boolean = () => ownUp() || windowOpen()) {}

    /** `take` takes the thing away and says true; false: it is not up now, the press is for what lies under it */
    add(thing: EscapeThing, take: () => boolean): () => void {
        this.things.set(thing, take);
        return () => {
            if (this.things.get(thing) === take) this.things.delete(thing);
        };
    }

    /** One press: the topmost thing of step 3 goes; null when a window lies over them or none is up. */
    press(): EscapeThing | null {
        if (this.above()) return null;
        return ESCAPE_ORDER.find((x) => this.things.get(x)?.() === true) ?? null;
    }

    /**
     * The captured mouse went away and the page did not ask for it. The page still has the focus: it was the pilot's Escape, and
     * the page gets that press. Another window has the focus (Alt+Tab, a message of the system): no press, `other` decides, and
     * nothing the pilot waits for (a making) is thrown away.
     */
    lockLost(other: () => void): void {
        if (!document.hasFocus()) return other();
        setTimeout(() => {
            if (!document.hasFocus()) return other();
            if (performance.now() - this.heardAt < SAME_PRESS_MS) return;
            const at = document.activeElement ?? document.body;
            for (const type of ['keydown', 'keyup']) at.dispatchEvent(new KeyboardEvent(type, { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }));
        }, FOCUS_SETTLE_MS);
    }

    /**
     * Runs `then` now, or when the Escape that is down has come up. The mouse is captured again this way after a window closed by
     * Escape: a capture that lands while that key is still down is let go by the browser for the same press, and one press closed
     * the window and opened the pause menu.
     */
    afterPress(then: () => void): void {
        if (this.down) this.waiting.push(then);
        else then();
    }

    attach(target: Pick<Window, 'addEventListener' | 'removeEventListener'> = window): () => void {
        const onKey = (ev: Event): void => {
            const e = ev as KeyboardEvent;
            if (e.code === 'Escape') {
                this.heardAt = performance.now();
                this.down = true;
            }
            if (e.code !== 'Escape' || e.repeat || e.defaultPrevented || this.press() === null) return;
            e.preventDefault();
            e.stopImmediatePropagation();
        };
        const onUp = (ev: Event): void => {
            if ((ev as KeyboardEvent).code !== 'Escape') return;
            this.down = false;
            for (const then of this.waiting.splice(0)) then();
        };
        target.addEventListener('keydown', onKey, true);
        target.addEventListener('keyup', onUp, true);
        return () => {
            target.removeEventListener('keydown', onKey, true);
            target.removeEventListener('keyup', onUp, true);
        };
    }
}
