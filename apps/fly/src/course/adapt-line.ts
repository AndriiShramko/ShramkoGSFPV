// Lane m92-gen (the owner's message 92): when the page could not make the course exactly as asked it makes the nearest one the
// place has room for and says in one short line what it changed and why (packages/tracks adapt.ts CourseChange). No DOM.
import type { CourseChange } from '@gsfpv/tracks';

type Words = (key: string, vars?: Record<string, string | number>) => string;

/** One line: each change in a short clause, then what to do for more. Example (en): "Asked 20 gates: room here for 10, built 10.
 *  For more: another place or another scene." */
export function adaptLine(c: CourseChange, t: Words): string {
    const parts: string[] = [];
    if (c.gates) parts.push(t('course.adapt.gates', { asked: c.gates.asked, made: c.gates.made }));
    if (c.gaps) parts.push(t('course.adapt.gaps', { min: c.gaps.asked.minM, max: c.gaps.asked.maxM, min2: c.gaps.made.minM, max2: c.gaps.made.maxM, n: c.gaps.gates }));
    if (c.movedM !== undefined) parts.push(t(c.noWay ? 'course.adapt.noWay' : 'course.adapt.moved', { m: c.movedM }));
    if (c.oneLap) parts.push(t('course.adapt.oneLap'));
    if (c.gates || c.gaps || c.movedM !== undefined) parts.push(t('course.adapt.more'));
    return parts.join(' ');
}
