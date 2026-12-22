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
import { PRESS_LIMIT_MS, PRESS_WORK_MS } from '../../../apps/fly/src/course/progress';

/** the press of a version of packages/tracks: a version before layPlan has layCourse alone */
export type PressOf = Pick<typeof Tracks, 'layCourse'> & Partial<Pick<typeof Tracks, 'plainAsk' | 'layPlan' | 'layGrowing' | 'joinParts' | 'leastGates'>>;

/** the answer of a press and the seconds the page would have waited for it */
export function pressOnce(mod: PressOf, input: PlanInput, one: boolean, limitMs: number = PRESS_WORK_MS, now: () => number = () => performance.now()): { answer: LayAnswer; ms: number } {
    const t0 = now();
    if (one || !mod.layPlan || !mod.layGrowing || !mod.joinParts || !mod.leastGates || !mod.plainAsk?.(input)) {
        const answer = mod.layCourse(input, { deadline: { at: t0 + limitMs, now } });
        return { answer, ms: now() - t0 };
    }
    const plan = mod.layPlan(input, { deadline: { at: t0 + limitMs, now } }), planMs = now() - t0;
    // the page ends the other worker when the planner's course is there; a planner past the page's watchdog has no say
    const inTime = planMs <= limitMs + PRESS_LIMIT_MS - PRESS_WORK_MS;
    if (inTime && plan.course && plan.course.track.gates.length >= mod.leastGates(input.request)) return { answer: { ...plan.course, tries: plan.tries }, ms: planMs };
    const t1 = now();
    const grown = mod.layGrowing(input, { deadline: { at: t1 + limitMs, now } }), grownMs = now() - t1;
    return { answer: mod.joinParts(input.request, inTime ? plan : { ...plan, course: null }, grown)!, ms: Math.max(planMs, grownMs) };
}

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
