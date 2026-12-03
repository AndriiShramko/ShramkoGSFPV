// Integration car 10 (train 5): lane n-route2 (every course the page asks is the level's route, link 'g3.') against the
// lanes it meets:
// - race rooms (lane race, gap-gen): the host's generated course travels as its 'g3.' id; the room server's pattern takes
//   it, every racer's page reads it back to the host's very ask (level, spread, anchor, map marker, generation 3) and lays
//   the same gates. Negative control: on car 9's head + n-route2 (6b42d29c) rooms/race.ts parseCourse knew 'g2.' only,
//   a 'g3.' id was no course at all (null): the guests never built the host's course.
// - Fly by Sound (lane onecourse, course4 CU-1): the sound mode's course (elements off) is the route too, single upright
//   gates only, the same gates as the eyes' mode lays for the same ask.
// - old links (gen4b, w1-anchor, w1-forbid): a 'g2.' link stays the walk (no generation 3), a 'g3.' link is path first.
// - the three settings course.level, course.lightPath, course.arrows: a label, a help line and every option in en, es,
//   pl and ru.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { RoomBoard } from '../../../apps/fly/src/rooms/board';
import { adoptOf, courseFor, parseCourse } from '../../../apps/fly/src/rooms/race';
import type { CourseNow } from '../../../apps/fly/src/rooms/race';
import { courseElements } from '../../../apps/fly/src/course/finish';
import { courseLinkId, parseCourseLink, planCourse } from '../../../packages/tracks/src';
import type { CourseRequest, PlanInput, VoxelCollision } from '../../../packages/tracks/src';
import { IDENTITY } from '../../../packages/tracks/test/worlds';
import { cityFromAbove } from '../../../packages/tracks/test/scan-worlds';

const ROOT = fileURLToPath(new URL('../../../', import.meta.url));
/** the room server's own pattern (apps/rooms/protocol.py COURSE_RE), read from the file so the two never part */
const ROOMS_RE = ((): RegExp => {
    const m = /COURSE_RE = re\.compile\(r"([^"]+)"\)/.exec(readFileSync(`${ROOT}apps/rooms/protocol.py`, 'utf8'));
    if (!m) throw new Error('apps/rooms/protocol.py: COURSE_RE not found');
    return new RegExp(`^(?:${m[1]})$`);
})();

/** what the page asks (course.ts remembered(): courseAsk, generation 3), from the host's place, with the splat map */
const HOST: CourseRequest = { seed: 4242, level: 'pro', spread: 'compact', anyQuality: false, anchor: [27, 3, -27], generation: 3, forbid: 'mass' };
const hostNow: CourseNow = { on: true, source: 'generated', track: { id: 'x', version: 1 }, seed: HOST.seed, request: HOST };

const input = (walls: VoxelCollision, request: CourseRequest, elements: boolean): PlanInput => ({
    walls, transform: IDENTITY, spawn: [0, 1, 0], scene: { id: 'abcdef12', version: 1 }, created: '2026-12-03T00:00:00.000Z', craftRadiusM: 0.0425, request, elements
});

describe('car 10 seam: a room races the host\'s route course', () => {
    const id = courseFor(hostNow, [{ id: 'cd', version: 2 }], 7);

    it('the host proposes its g3 id; the room server\'s pattern takes it, the longest anchor too', () => {
        expect(id.startsWith('g3.')).toBe(true);
        expect(ROOMS_RE.test(id)).toBe(true);
        const longest = courseLinkId({ ...HOST, seed: 0xffffffff, anchor: [-999999, -999999, -999999] });
        expect(longest.startsWith('g3.')).toBe(true);
        expect(ROOMS_RE.test(longest)).toBe(true);
    });

    it('every racer reads it back to the host\'s ask (the proposal and the board) and adopts that ask', () => {
        const ref = parseCourse(id);
        expect(ref).not.toBeNull();
        expect(ref!.kind).toBe('request');
        const adopted = adoptOf(ref!);
        expect('request' in adopted && adopted.request).toEqual(HOST);
        const board = new RoomBoard(() => 1);
        const onBoard = board.onBoard({ type: 'board', course: id, by: 0, rows: [] });
        expect(onBoard && onBoard.kind === 'request' ? onBoard.request : null).toEqual(HOST);
    });

    it('host and guest lay the same gates from that ask', () => {
        const walls = cityFromAbove();
        const ref = parseCourse(id)!;
        const guestAsk = ref.kind === 'request' ? ref.request : null;
        const { forbid: _f, ...noMap } = HOST;
        const { forbid: _g, ...guestNoMap } = guestAsk!;
        // no density in a unit world: the map marker is laid as the page lays it without a map
        const host = planCourse(input(walls, noMap, true));
        const guest = planCourse(input(walls, guestNoMap, true));
        expect(host.ok && guest.ok).toBe(true);
        if (host.ok && guest.ok) expect(guest.track.gates.map((g) => g.pos)).toEqual(host.track.gates.map((g) => g.pos));
    });
});

describe('car 10 seam: Fly by Sound\'s course is the level\'s route, single upright gates', () => {
    it('the sound mode asks without elements; its course is the same route as the eyes\' one, every gate upright', () => {
        expect(courseElements({})).toBe(false);
        const walls = cityFromAbove();
        const ask: CourseRequest = { seed: 7, level: 'beginner', spread: 'compact', anyQuality: false, anchor: [27, 3, 27], generation: 3 };
        const ear = planCourse(input(walls, ask, false));
        const eye = planCourse(input(walls, ask, true));
        expect(ear.ok && eye.ok).toBe(true);
        if (!ear.ok || !eye.ok) return;
        expect(ear.track.id.startsWith('g3.')).toBe(true);
        expect(ear.track.gates.map((g) => g.pos)).toEqual(eye.track.gates.map((g) => g.pos));
        for (const g of ear.track.gates) {
            // quat (w, x, y, z): a turn about y only
            expect(Math.abs(g.quat[1]!)).toBeLessThan(1e-9);
            expect(Math.abs(g.quat[3]!)).toBeLessThan(1e-9);
        }
    });
});

describe('car 10 seam: old links lay what they laid', () => {
    it('a g2 link (w1-forbid\'s marker included) stays the walk; a g3 link is path first', () => {
        for (const old of ['g2.38.pc', 'g2.38.pc.27.3.-27', 'g2.38.pc.27.3.-27.m2', 'g2.38.bw.1.2.3.n']) {
            const l = parseCourseLink(old);
            expect(l?.kind).toBe('request');
            expect(l && l.kind === 'request' ? l.request.generation : 'none').not.toBe(3);
            expect(parseCourse(old)?.kind).toBe('request');
        }
        const g3 = parseCourseLink('g3.38.pc.27.3.-27.m2');
        expect(g3 && g3.kind === 'request' ? g3.request.generation : null).toBe(3);
        expect(parseCourse('g1.12345')).toEqual({ kind: 'seed', seed: 12345 });
    });
});

describe('car 10 seam: the three settings in the four locales', () => {
    const flat = (o: Record<string, unknown>, p = ''): Record<string, string> =>
        Object.fromEntries(Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' ? Object.entries(flat(v as Record<string, unknown>, `${p}${k}.`)) : [[`${p}${k}`, String(v)]])));
    const need = [
        'set.course.level', 'set.course.level.help', 'set.course.level.opt.beginner', 'set.course.level.opt.medium', 'set.course.level.opt.pro',
        'set.course.lightPath', 'set.course.lightPath.help', 'set.course.lightPath.opt.off', 'set.course.lightPath.opt.next', 'set.course.lightPath.opt.lap',
        'set.course.arrows', 'set.course.arrows.help'
    ];
    for (const lang of ['en', 'es', 'pl', 'ru'])
        it(`${lang}: every label, help line and option is there and not empty`, () => {
            const keys = flat(JSON.parse(readFileSync(`${ROOT}packages/i18n/locales/fly/course/${lang}.json`, 'utf8')) as Record<string, unknown>);
            for (const k of need) expect(keys[k]?.trim().length ?? 0, `${lang} ${k}`).toBeGreaterThan(0);
        });
});
