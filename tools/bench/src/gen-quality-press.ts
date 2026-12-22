// gen-quality version 'press' (lane fix-m92-gen): what a pilot's press lays, packages/tracks adapt.ts layCourse with the page's
// limit, judged by the same thresholds as planCourse. The review of 58caa18b found presses that ended with 1 gate where 10 had
// been grown, which gen-quality could not see: it asked planCourse alone. Here such a press is an error, so it counts as a crash.
// A press that offers to fly further off counts as a refusal.
import { COUNT_MIN, layCourse } from '@gsfpv/tracks';
import type { PlanAnswer, PlanInput } from '@gsfpv/tracks';
import { PRESS_WORK_MS } from '../../../apps/fly/src/course/progress';

export function planCourse(input: PlanInput): PlanAnswer {
    const now = (): number => performance.now();
    const r = layCourse(input, { deadline: { at: now() + PRESS_WORK_MS, now } });
    if (!r.ok) return r.noJoin ? { ok: false, reason: 'no-join', kind: r.kind, fitSize: null } : { ok: false, reason: 'no-room', kind: r.kind, fitSize: null };
    const made = r.track.gates.length, found = input.keep ? 0 : Math.max(...r.tries.map((x) => (typeof x.got === 'number' && x.how === 'grow' ? x.got : 0)));
    if (made < Math.max(COUNT_MIN, found)) throw new Error(`a press laid ${made} gates where ${found} were found`);
    return { ok: true, track: r.track, stats: r.stats, start: r.start, shrunk: r.shrunk, eased: false };
}
