// gen-quality --against <base>[,<floor>] (lane fix2-m92-gen): is what a pilot's press lays never worse than what the site lays?
// The second review of m92-gen found presses of 5 gates where the site's planner lays 12, on a head whose own thresholds and 152 of
// 153 page cases had passed: nothing compared the two, ask by ask. Here the first version asked for (a press) is held to `base` (the
// site's planner) on every ask the base ended within a press's time, by level: no fewer courses, no more gates on badly scanned
// ground, and no more than FEWER_SHARE of the asks with fewer gates by more than one. `floor`: another version of the press; no ask
// at all may end with fewer than COUNT_MIN gates where the floor found more.
import { COUNT_MIN } from '@gsfpv/tracks';
import type { CourseNumbers } from './gen-quality-core';

/** the share of a level's asks that may have fewer gates than the base's by more than FEWER_GATES */
export const FEWER_SHARE = 0.05;
export const FEWER_GATES = 1;

type Row = Pick<CourseNumbers, 'scan' | 'anchor' | 'level' | 'spread' | 'seed' | 'status' | 'gates' | 'poorShare' | 'seconds' | 'added'>;

/** one level or scan: the asks judged, and both sides' sums */
export interface AgainstCell {
    readonly of: string;
    asks: number;
    courses: number;
    baseCourses: number;
    gates: number;
    baseGates: number;
    poorGates: number;
    basePoorGates: number;
    /** asks with fewer gates than the base's by more than FEWER_GATES */
    fewer: number;
    seconds: number;
    baseSeconds: number;
}

export interface Against {
    readonly levels: AgainstCell[];
    /** by scan and level: what the lead's table shows; it breaks nothing */
    readonly cells: AgainstCell[];
    readonly breaks: string[];
}

const keyOf = (r: Row): string => `${r.scan} ${r.anchor} ${r.level} ${r.spread} ${r.seed}`;
/** Add here: the gates it added (each version adds to its own course of the spawn, which is an ask of its own) */
const gatesOf = (r: Row): number => (r.status === 'ok' ? r.added ?? r.gates : 0);
const poorOf = (r: Row): number => (r.status === 'ok' ? Math.round((r.poorShare ?? 0) * r.gates) : 0);

/** `rows` held to `base` on the asks the base ended within `withinS` seconds, and to `floor` on every ask */
export function judgeAgainst(rows: readonly Row[], base: readonly Row[], floor: readonly Row[], withinS: number): Against {
    const mine = new Map(rows.map((r) => [keyOf(r), r])), breaks: string[] = [];
    const levels = new Map<string, AgainstCell>(), cells = new Map<string, AgainstCell>();
    const cellOf = (m: Map<string, AgainstCell>, of: string): AgainstCell => {
        let c = m.get(of);
        if (!c) m.set(of, (c = { of, asks: 0, courses: 0, baseCourses: 0, gates: 0, baseGates: 0, poorGates: 0, basePoorGates: 0, fewer: 0, seconds: 0, baseSeconds: 0 }));
        return c;
    };
    for (const b of base) {
        if (b.status === 'hang' || b.status === 'crash' || b.seconds > withinS) continue;
        const r = mine.get(keyOf(b));
        if (!r) { breaks.push(`${keyOf(b)}: not asked`); continue; }
        for (const c of [cellOf(levels, b.level), cellOf(cells, `${b.scan} ${b.level}`)]) {
            c.asks++;
            c.courses += Number(r.status === 'ok');
            c.baseCourses += Number(b.status === 'ok');
            c.gates += gatesOf(r);
            c.baseGates += gatesOf(b);
            c.poorGates += poorOf(r);
            c.basePoorGates += poorOf(b);
            c.fewer += Number(gatesOf(r) < gatesOf(b) - FEWER_GATES);
            c.seconds += r.seconds;
            c.baseSeconds += b.seconds;
        }
    }
    // nothing compared is no pass
    if (!levels.size) breaks.push('no ask of the base ended in time');
    for (const c of levels.values()) {
        if (c.courses < c.baseCourses) breaks.push(`${c.of}: ${c.courses} courses, the base ${c.baseCourses}`);
        if (c.fewer > FEWER_SHARE * c.asks) breaks.push(`${c.of}: fewer gates than the base by more than ${FEWER_GATES} in ${c.fewer} of ${c.asks} asks`);
        if (c.poorGates > c.basePoorGates) breaks.push(`${c.of}: ${c.poorGates} gates on badly scanned ground, the base ${c.basePoorGates}`);
    }
    for (const f of floor) {
        const r = mine.get(keyOf(f));
        if (r && gatesOf(r) < COUNT_MIN && gatesOf(f) > gatesOf(r)) breaks.push(`${keyOf(f)}: ${gatesOf(r)} gates, the floor ${gatesOf(f)}`);
    }
    return { levels: [...levels.values()], cells: [...cells.values()], breaks };
}

/** the comparison as lines of a table: base against press, seconds as the mean of an ask */
export function againstText(cells: readonly AgainstCell[]): string {
    const s = (n: number, k: number): string => (n / Math.max(1, k)).toFixed(1);
    return ['of | asks | courses | gates | mean s | gates on bad ground | asks with fewer gates by 2 or more', ...cells.map((c) => `${c.of} | ${c.asks} | ${c.baseCourses} -> ${c.courses} | ${c.baseGates} -> ${c.gates} | ${s(c.baseSeconds, c.asks)} -> ${s(c.seconds, c.asks)} | ${c.basePoorGates} -> ${c.poorGates} | ${c.fewer}`)].join('\n');
}
