// Lane m92-gen (train 7, the owner's reports R-20261221-0001..0003 carried no trace of what the generator tried): the
// generator's own record for a bug report. Every making of a course the pilot asked for (the key, the dialog, the editor's Add)
// leaves one entry: what was asked, where, each try of the generator with what it got and its time, what was changed, how it
// ended and when. A small ring, kept here, the report's 'generator' section (builtin/course.ts registers it). No DOM.
import type { CourseAnchor, CourseChange, CourseGaps, CourseLevel, LayTry } from '@gsfpv/tracks';

/** entries kept, the newest last (ESTIMATE: a report is sent a few presses after the problem) */
export const GEN_RECORD_SIZE = 8;
/** tries kept an entry (a press makes about 2 to 12; a far search a few more) */
const TRIES_KEPT = 24;

export interface GenEntry {
    /** ISO time of the press */
    readonly at: string;
    readonly asked: { readonly level: CourseLevel; readonly spread: string; readonly gaps: CourseGaps | null; readonly count: number | null; readonly add: boolean };
    /** the place asked (flown m, whole), null: the spawn (an old link) */
    readonly place: CourseAnchor | null;
    readonly tries: readonly LayTry[];
    readonly changed: CourseChange | null;
    /** 'laid' n gates, 'early' (the first course, the answer came late), or why there is none */
    readonly end: string;
    readonly ms: number;
}

const ring: GenEntry[] = [];

export function recordGeneration(e: GenEntry): void {
    ring.push({ ...e, tries: e.tries.slice(-TRIES_KEPT) });
    while (ring.length > GEN_RECORD_SIZE) ring.shift();
}

/** the record as the report carries it (a copy) */
export function generatorRecord(): readonly GenEntry[] {
    return ring.slice();
}

/** tests only */
export function clearGeneratorRecord(): void {
    ring.length = 0;
}
