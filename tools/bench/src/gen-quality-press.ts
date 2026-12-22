// gen-quality versions 'press' and 'press:<sha>' (lane fix-m92-gen): what a pilot's press lays, packages/tracks adapt.ts layCourse
// with the page's limit, judged by the same thresholds as planCourse. The review of 58caa18b found presses that ended with 1
// gate where 10 had been grown, which gen-quality could not see: it asked planCourse alone. Here such a press is an error, so it
// counts as a crash. A press that offers to fly further off counts as a refusal.
import { COUNT_MIN } from '@gsfpv/tracks';
import type { LayAnswer, LayHooks, PlanAnswer, PlanInput } from '@gsfpv/tracks';
import { PRESS_WORK_MS } from '../../../apps/fly/src/course/progress';

/** `layCourse` of a version of packages/tracks asked as the page asks it, its answer as planCourse gives one */
export function pressPlan(layCourse: (input: PlanInput, hooks: LayHooks) => LayAnswer): (input: PlanInput) => PlanAnswer {
    return (input) => {
        const now = (): number => performance.now();
        const r = layCourse(input, { deadline: { at: now() + PRESS_WORK_MS, now } });
        // every try as the row's log line shows it: what was found and what was laid
        console.log(`  TRIES ${r.tries.map((x) => `${x.how}:${x.gaps ? `${x.gaps.minM}-${x.gaps.maxM}` : ''}:${x.got}:${x.ms}`).join(' ')} -> ${r.ok ? `${r.track.gates.length} ${r.track.generator?.version ?? ''}` : 'none'}`);
        if (!r.ok) return r.noJoin ? { ok: false, reason: 'no-join', kind: r.kind, fitSize: null } : { ok: false, reason: 'no-room', kind: r.kind, fitSize: null };
        const made = r.track.gates.length, found = input.keep ? 0 : Math.max(0, ...r.tries.map((x) => (typeof x.got === 'number' && x.how === 'grow' ? x.got : 0)));
        if (made < Math.max(COUNT_MIN, found)) throw new Error(`a press laid ${made} gates where ${found} were found`);
        return { ok: true, track: r.track, stats: r.stats, start: r.start, shrunk: r.shrunk, eased: false };
    };
}
