// Lane fix-m92-gen (the review of 58caa18b, finding 4): a room's guest gets the course the host flies, gate by gate. The room
// named the host's ASK while the page had laid the course fitted to the place, and rooms/race.ts read no 'g5.' id.
// NEG: on 58caa18b parseCourse('g5...') is null and the Add here parts of an id are dropped.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { courseLinkId, layCourse, layGrown, planCourse } from '@gsfpv/tracks';
import type { CourseRequest, LaidCourse, PlanInput, TrackFile } from '@gsfpv/tracks';
import { RoomBoard, courseId } from '../../../apps/fly/src/rooms/board';
import { adoptOf, courseFor, parseCourse } from '../../../apps/fly/src/rooms/race';
import type { CourseNow } from '../../../apps/fly/src/rooms/race';
import { LineHold } from '../../../apps/fly/src/course/editor/line-hold';
import { FRINGE_MOVED, fringeField } from '../../../packages/tracks/test/scan-worlds';

const ROOMS_RE = new RegExp(`^(?:${/COURSE_RE = re\.compile\(r"([^"]+)"\)/.exec(readFileSync(fileURLToPath(new URL('../../../apps/rooms/protocol.py', import.meta.url)), 'utf8'))![1]})$`);
const field = fringeField();
const input = (request: CourseRequest, keep: TrackFile | null = null): PlanInput => ({
    walls: field, transform: [1, 0, 0, 0], spawn: [...FRINGE_MOVED] as [number, number, number], scene: { id: 'abcdef12', version: 1 }, created: '2026-12-22T00:00:00.000Z', craftRadiusM: 0.0425, request, elements: true, keep
});
const ask = (more: Partial<CourseRequest> = {}): CourseRequest => ({ seed: 5, level: 'beginner', spread: 'compact', anyQuality: false, generation: 4, anchor: [42, 3, 42], ...more });
type Clock = { at: number; now: () => number };
const NEVER: Clock = { at: Infinity, now: () => 0 };
const press = (r: CourseRequest, keep: TrackFile | null = null, deadline: Clock = NEVER): LaidCourse => {
    const a = layCourse(input(r, keep), { deadline });
    if (!a.ok) throw new Error('no course');
    return a;
};
/** the page's hook once the course is shown (app/builtin/course.ts show) */
const shown = (l: LaidCourse, link: string | null): CourseNow => ({ on: true, source: 'generated', track: { id: l.track.id, version: 1 }, seed: l.request.seed, request: l.request, link });
/** what a guest's page lays for the room's id: the worker's own choice for a named course, the parts in turn (course.ts adopt) */
function guest(id: string): TrackFile {
    expect(ROOMS_RE.test(id)).toBe(true);
    const ref = parseCourse(id);
    const c = ref ? adoptOf(ref) : null;
    if (!c || !('request' in c)) throw new Error(`the guest knows no course ${id}`);
    let track: TrackFile | null = null;
    for (const r of [c.request, ...(c.adds ?? [])]) {
        const a = r.generation === 5 ? layGrown(input(r, track)) : planCourse(input(r, track));
        if (!a.ok) throw new Error(`the guest lays nothing for ${id}: ${a.reason}`);
        track = a.track;
    }
    return track!;
}
const gates = (t: TrackFile): string[] => t.gates.map((g) => `${g.pos.join()} ${g.quat.join()} ${JSON.stringify(g.shape)}`);

describe('fix-m92-gen 4: the guest\'s course is the host\'s, gate by gate', () => {
    // the host's machine is busy: every look at the clock is 100 ms later, so the planner's time runs out
    const busy = (): Clock => { let ms = 0; return { at: 12_000, now: () => (ms += 100) }; };
    it.each<[string, Partial<CourseRequest>, () => Clock]>([
        ['a plain Shift+G', {}, () => NEVER],
        ['a plain Shift+G on a busy machine', {}, busy],
        ['10 to 17 m, pro', { level: 'pro', gaps: { minM: 10, maxM: 17 } }, () => NEVER],
        ['20 gates, medium', { level: 'medium', count: 20 }, () => NEVER],
        ['7 to 17 m, medium, on a busy machine', { level: 'medium', gaps: { minM: 7, maxM: 17 } }, busy]
    ])('%s', (_name, more, clock) => {
        const host = press(ask(more), null, clock());
        const id = courseFor(shown(host, courseLinkId(host.request)), [], 0);
        expect(gates(guest(id))).toEqual(gates(host.track));
        // the reader without `link` (a page before it) names the same course by the request alone
        expect(courseFor({ ...shown(host, null), link: undefined }, [], 0)).toBe(id);
    });

    it('a course with an Add here part: both, or no name at all when the room takes no id so long', () => {
        const first = press(ask({ seed: 1, level: 'medium', count: 4, gaps: { minM: 5, maxM: 9 }, anchor: [22, 3, 22] }));
        const both = press(ask({ seed: 2, level: 'medium', count: 4, gaps: { minM: 5, maxM: 9 } }), { ...first.track, id: courseLinkId(first.request) });
        const now = shown(both, both.track.id);
        const id = courseId(now as never);
        expect(id).toBe(both.track.id);
        expect(gates(guest(id!))).toEqual(gates(both.track));
        const long = { ...now, link: `${both.track.id}_${'1z141z3.mc.-123456.31.-123456.m2.d10-60.c40'}` };
        expect(courseId(long as never)).toBeNull();
        const board = new RoomBoard(() => 0);
        expect(board.look(long as never)).toBeNull();
    });
});

describe('fix-m92-gen 2: the editor\'s line that says what was changed stays to be read', () => {
    it('an action in its first seconds does not clear it, a later one does; a line without that time goes at once', () => {
        const seen: (string | null)[] = [];
        const h = new LineHold((text) => seen.push(text));
        h.tell('built 22 m away', false, 1000, true, 8000);
        h.acted(1500);
        h.acted(8999);
        expect(seen).toEqual(['built 22 m away']);
        h.acted(9001);
        expect(seen).toEqual(['built 22 m away', null]);
        h.tell('refused', true, 10_000);
        h.acted(10_001);
        expect(seen.at(-1)).toBeNull();
    });
});
