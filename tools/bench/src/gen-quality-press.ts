// gen-quality versions 'press', 'press-one' and 'press:<sha>' (lanes fix-m92-gen and fix2-m92-gen): what a pilot's press lays,
// packages/tracks adapt.ts with the page's limit, judged by the same thresholds as planCourse. The review of 58caa18b found presses
// that ended with 1 gate where 10 had been grown, which gen-quality could not see: it asked planCourse alone. Here such a press is an
// error, so it counts as a crash. A press that offers to fly further off counts as a refusal.
//   press       as the page with cores to spare: the planner and the grown course beside each other, each with the whole time (here
//               one after the other, each on a clock of its own; the seconds are the longer of the two)
//   press-one   as the page with one worker: layCourse
import { COUNT_MIN } from '@gsfpv/tracks';
import type * as Tracks from '@gsfpv/tracks';
import type { LayAnswer, PlanAnswer, PlanInput } from '@gsfpv/tracks';
import { PRESS_LIMIT_MS, PRESS_MORE_MS, PRESS_WORK_MS } from '../../../apps/fly/src/course/progress';

/** the press of a version of packages/tracks: a version before layPlan has layCourse alone */
export type PressOf = Pick<typeof Tracks, 'layCourse'> & Partial<Pick<typeof Tracks, 'plainAsk' | 'layPlan' | 'layGrowing' | 'joinParts' | 'leastGates' | 'MORE_ROUNDS'>>;

/** the answer of a press and the seconds the page would have waited for it. Lane fix3-m92-gen: a press without a course at the limit goes
 *  on to `moreMs`, the first course of either part ends it (a version before it knows no `more` and refuses at the limit) */
export function pressOnce(mod: PressOf, input: PlanInput, one: boolean, limitMs: number = PRESS_WORK_MS, now: () => number = () => performance.now(), moreMs: number = PRESS_MORE_MS): { answer: LayAnswer; ms: number } {
    const t0 = now(), goesOn = mod.MORE_ROUNDS !== undefined;
    if (one || !mod.layPlan || !mod.layGrowing || !mod.joinParts || !mod.leastGates || !mod.plainAsk?.(input)) {
        const answer = mod.layCourse(input, { deadline: { at: t0 + limitMs, now, ...(goesOn ? { more: { at: t0 + moreMs } } : {}) } });
        return { answer, ms: now() - t0 };
    }
    const { layGrowing, joinParts } = mod, lastMs = limitMs + PRESS_LIMIT_MS - PRESS_WORK_MS;
    let side: Side | null = null;
    /** the grown part on a clock of its own: the ladder's answer, and past the limit the rounds' */
    const beside = (): Side => {
        const t1 = now();
        let first: LayAnswer | null = null, firstMs = 0;
        const last = layGrowing(input, { deadline: { at: t1 + limitMs, now, ...(goesOn ? { more: { at: t1 + moreMs } } : {}) }, onRounds: (a) => { first = a; firstMs = now() - t1; } }), ms = now() - t1;
        return { first: first ?? last, firstMs: first ? firstMs : ms, last, ms };
    };
    // the planner at its limit with nothing: the other part is made now (the planner's clock stands meanwhile) and ends it where it has a course
    let stood = 0, endMs = moreMs;
    const begin = (): void => {
        const t = now();
        side = beside();
        if (side.last.ok) endMs = Math.min(endMs, side.ms);
        stood = now() - t;
    };
    const own = (): number => now() - stood;
    const plan = mod.layPlan(input, { deadline: { at: t0 + limitMs, now: own, ...(goesOn ? { more: { get at() { return t0 + endMs; }, begin } } : {}) } }), planMs = own() - t0;
    // the page ends the other worker when the planner's course is there; a planner past the page's watchdog has no say while there is another course
    const inTime = planMs <= lastMs;
    if (inTime && plan.course && plan.course.track.gates.length >= mod.leastGates(input.request)) return { answer: { ...plan.course, tries: plan.tries }, ms: planMs };
    const { first, firstMs, last, ms } = side ?? beside();
    // the limit: joined as they are, a course of either ends the press; so does a refusal both looked to their end for
    if (!goesOn || first.ok || (inTime && (plan.course || !(first.ok || first.timeOut || plan.timeOut)))) return { answer: joinParts(input.request, inTime ? plan : { ...plan, course: null }, first)!, ms: Math.max(Math.min(planMs, lastMs), firstMs) };
    // past it: the first course of either
    if (last.ok && (!plan.course || ms <= planMs)) return { answer: { ...last, tries: [...plan.tries, ...last.tries] }, ms: Math.max(ms, limitMs) };
    return { answer: joinParts(input.request, plan, last.ok ? null : last)!, ms: plan.course ? planMs : Math.max(planMs, ms) };
}

/** the grown part of a press: the ladder's own answer, and the last one, with their ms */
interface Side { readonly first: LayAnswer; readonly firstMs: number; readonly last: LayAnswer; readonly ms: number }

/** a press of `mod` asked as the page asks it, its answer as planCourse gives one */
export function pressPlan(mod: PressOf, one = false): (input: PlanInput) => PlanAnswer & { readonly seconds: number } {
    return (input) => {
        const { answer: r, ms } = pressOnce(mod, input, one), seconds = Math.round(ms / 10) / 100;
        // every try as the row's log line shows it: what was found and what was laid
        console.log(`  TRIES ${r.tries.map((x) => `${x.how}:${x.gaps ? `${x.gaps.minM}-${x.gaps.maxM}` : ''}:${x.got}:${x.ms}${x.mapless ? ':n' : ''}`).join(' ')} -> ${r.ok ? `${r.track.gates.length} ${r.track.generator?.version ?? ''}` : 'none'}`);
        if (!r.ok) return { ok: false, reason: r.noJoin ? 'no-join' : 'no-room', kind: r.kind, fitSize: null, seconds };
        const made = r.track.gates.length, found = input.keep ? 0 : Math.max(0, ...r.tries.map((x) => (typeof x.got === 'number' && x.how === 'grow' ? x.got : 0)));
        if (made < COUNT_MIN && found > made) throw new Error(`a press laid ${made} gates where ${found} were found`);
        return { ok: true, track: r.track, stats: r.stats, start: r.start, shrunk: r.shrunk, eased: false, seconds };
    };
}
