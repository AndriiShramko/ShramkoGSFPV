// Lane fix2-m92-gen (the second review of m92-gen, finding 1): a plain press (Shift+G, nothing changed in the dialog) is laid by two
// workers at once: the site's own planner, with the whole time of the press, and the course grown round the drone, which is taken only
// when the planner ends without a course or under the level's least (packages/tracks adapt.ts joinParts). One worker did both in turn
// before, the grown course first: the planner got 5 of its 13 s and scans where it needs 6 got 5 gates instead of 12.
// This file holds what the page has of a press so far and says when it is answered. No DOM, no clock: the page keeps the watchdog.
import { joinParts, leastGates } from '@gsfpv/tracks';
import type { CourseRequest, LayAnswer, PressPart } from '@gsfpv/tracks';
import type { FromCourseWorker } from './worker';

/** what one worker does of a press: all of it, the planner's part or the grown part */
export type PressWork = 'whole' | 'plan' | 'grow';

/** cores from which on the two parts run beside each other (the flight waits paused meanwhile); one worker alone takes them in turn */
export const BESIDE_CORES = 2;
export function besideFits(cores: number | undefined): boolean {
    return (cores ?? 1) >= BESIDE_CORES;
}

/** ms by the clock the page and its workers share */
export const sinceOrigin = (): number => performance.timeOrigin + performance.now();

/** the answer of a press as the page's message (`late`: the watchdog ended the press) */
export function pressAnswer(job: number, a: LayAnswer, ms: number, late = false): FromCourseWorker {
    const said = late ? { late } : {};
    if (a.ok) return { t: 'track', job, track: a.track, ms, ...said, plan: { ok: true, stats: a.stats, shrunk: a.shrunk, request: a.request, changed: a.changed, tries: a.tries } };
    return { t: 'track', job, track: null, ms, ...said, plan: { ok: false, kind: a.kind, fitSize: null, reason: a.noJoin ? 'no-join' : 'far', near: a.near, nearM: a.nearM, tries: a.tries } };
}

/** The planner's part laid without the map while the press still waits for it: what its worker says is kept until the map is given up
 *  (take), then told as if it had been the planner's worker all along. A map that comes in time ends it unheard. */
export class SparePlan {
    private kept: FromCourseWorker[] | null = [];

    constructor(private readonly say: (m: FromCourseWorker) => void) {}

    hear(m: FromCourseWorker): void {
        if (this.kept) this.kept.push(m);
        else this.say(m);
    }

    get taken(): boolean {
        return this.kept === null;
    }

    take(): void {
        const kept = this.kept ?? [];
        this.kept = null;
        for (const m of kept) this.say(m);
    }
}

/** The two parts of one press. Each method answers the press's answer, or null while the page has to wait for the other part. */
export class PressParts {
    private plan: PressPart | null | undefined;
    private grown: LayAnswer | null | undefined;
    /** the grown part's best so far */
    private early: LayAnswer | null = null;

    /** `asked`: the request as the workers have it (without the map when that did not come in time) */
    constructor(public asked: CourseRequest) {}

    planned(part: PressPart): LayAnswer | null {
        this.plan = part;
        return this.settled();
    }

    grew(answer: LayAnswer): LayAnswer | null {
        this.grown = answer;
        return this.settled();
    }

    growing(best: LayAnswer): void {
        this.early = best;
    }

    /** a worker ended without its part (its script did not load, out of memory) */
    lost(part: 'plan' | 'grow'): LayAnswer | null {
        if (part === 'plan') this.plan = null;
        else this.grown = this.early;
        return this.settled();
    }

    /** the time is over: the best of what is there; null: nothing at all */
    late(): LayAnswer | null {
        return joinParts(this.asked, this.plan ?? null, this.grown ?? this.early);
    }

    /** both workers ended without a word */
    get failed(): boolean {
        return this.plan === null && this.grown === null;
    }

    private settled(): LayAnswer | null {
        // the planner's course of the level's least gates is the answer whatever the other part has
        if (this.plan?.course && this.plan.course.track.gates.length >= leastGates(this.asked)) return { ...this.plan.course, tries: this.plan.tries };
        return this.plan !== undefined && this.grown !== undefined ? this.late() : null;
    }
}
