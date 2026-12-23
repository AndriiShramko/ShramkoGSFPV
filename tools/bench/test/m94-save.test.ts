// Lane m94-save (B6): what the page sends for a course whose recipe is too long to be an id: the save, the editor's save, the
// share record, and the room's name of it. NEG: on a9beefc0 every one of the first four fails.
import { describe, expect, it } from 'vitest';
import { addedLinkId, courseLinkId, storedTrack, validateServerTrack } from '@gsfpv/tracks';
import type { CourseRequest, TrackFile } from '@gsfpv/tracks';
import { CourseStore } from '../../../apps/fly/src/course/store';
import { courseOfFlight, shareCourseBody } from '../../../apps/fly/src/share/flight-link';
import { RoomBoard, courseId } from '../../../apps/fly/src/rooms/board';
import { raceCourse } from '../../../apps/fly/src/rooms/race';
import type { CourseLook } from '../../../apps/fly/src/rooms/board';

const ask = (seed: number): CourseRequest => ({ seed, level: 'medium', spread: 'compact', anyQuality: false, generation: 5, anchor: [-120, 14, 305], forbid: 'mass', gaps: { minM: 10, maxM: 17 }, count: 12 });
const recipe = [2, 3].reduce((id, n) => addedLinkId(id, ask(4_000_000_000 + n))!, courseLinkId(ask(4_000_000_001)));
const track: TrackFile = {
    format: 'shramko-sonic-track/1', id: recipe, version: 1, parent: null, title: 'Course 5', scene: { kind: 'scan', id: 'd752c7bd', version: 1 }, transform: [2.297, 0, 0, 0],
    gates: [0, 1, 2].map((i) => ({ id: `g${i + 1}`, pos: [0, 2, 9 - 5 * i], quat: [1, 0, 0, 0], direction: 'forward', shape: { kind: 'ring', diameter: 1, tube: 0.05 } })),
    laps: 1, start: { pos: [0, 2, 3], yawDeg: 0 }, author: { kind: 'generator', name: 'gsfpv-course' }, generator: { name: 'gsfpv-course', version: '6.mc.g', seed: 5, params: {} }, created: '2026-12-22T00:00:00.000Z'
} as TrackFile;
const SAVED = 'd752c7bd-0123abcd';

/** a server that takes what the contract takes */
function server(): { store: CourseStore; got: TrackFile[] } {
    const got: TrackFile[] = [];
    const store = new CourseStore(async (_url, init) => {
        const body = JSON.parse(String(init?.body)) as TrackFile;
        const v = validateServerTrack(body);
        if (!v.ok) return new Response(JSON.stringify({ error: 'invalid', issues: v.issues }), { status: 400 });
        got.push(body);
        return new Response(JSON.stringify({ id: SAVED, version: 1, editToken: 'x' }), { status: 201 });
    });
    return { store, got };
}

describe('m94-save: a course of three parts', () => {
    it('has a recipe longer than an id', () => expect(recipe.length).toBeGreaterThan(80));

    it('is saved from the pause menu, with its gates', async () => {
        const { store, got } = server();
        expect(await store.save(track)).toEqual({ ok: true, id: SAVED, version: 1 });
        expect(got[0]!.gates).toEqual(track.gates);
    });

    it('is saved from the editor, with its gates', async () => {
        const { store, got } = server();
        const mine = { ...track, author: { kind: 'person' as const, name: 'Pilot' }, title: 'My course', generator: null };
        expect(await store.saveMine(mine)).toMatchObject({ ok: true, id: SAVED });
        expect(got[0]!.gates).toEqual(track.gates);
    });

    it('goes with a share when its scene has another size now: the course itself, not the recipe', () => {
        const hook = { source: 'generated' as const, track: { id: recipe, version: 1 }, saved: null, shareTrack: () => storedTrack(track) };
        const search = `?course=${recipe}`;
        expect(courseOfFlight({ ...hook, resized: () => false }, search)).toEqual({ kind: 'generated', link: recipe });
        const body = shareCourseBody(courseOfFlight({ ...hook, resized: () => true }, search));
        expect(validateServerTrack(body?.track).ok).toBe(true);
        // saved already: the saved course, whatever the size
        expect(courseOfFlight({ ...hook, saved: SAVED, resized: () => true }, search)).toEqual({ kind: 'served', id: SAVED, version: 1 });
    });

    it('is named in a room by its saved id; before that the room keeps its course and this page keeps its own', () => {
        const look: CourseLook = { on: true, source: 'generated', track: { id: recipe, version: 1 }, seed: 5, laps: 0, lastLapMs: null, link: recipe, saved: null, ...{ request: ask(1) } };
        const board = new RoomBoard(() => 0);
        const old = { type: 'board' as const, course: 'g1.7', rows: [] };
        expect(board.onBoard(old)).not.toBeNull();
        board.look({ ...look, seed: 7, track: { id: 'g1.7', version: 1 }, link: undefined, ...{ request: undefined } });
        expect(board.look(look)).toBeNull();
        expect(board.nameless).toBe(true);
        expect(board.onBoard(old)).toBeNull();
        expect(courseId({ ...look, saved: SAVED })).toBe(`${SAVED}.v1`);
        expect(board.look({ ...look, saved: SAVED })).toEqual({ kind: 'course', course: `${SAVED}.v1` });
        expect(board.nameless).toBe(false);
        // a race is proposed on the course on the screen or on none (it was the newest saved course of the scan)
        const saved = [{ id: 'd752c7bd-99999999', version: 1 }];
        expect(raceCourse(look, saved, 5)).toBeNull();
        expect(raceCourse({ ...look, source: 'new' as never }, saved, 5)).toBeNull();
        expect(raceCourse({ ...look, saved: SAVED }, saved, 5)).toBe(`${SAVED}.v1`);
        expect(raceCourse({ ...look, on: false }, saved, 5)).toBe('d752c7bd-99999999.v1');
        // another course of the room is still built here
        expect(board.onBoard({ ...old, course: 'g1.9' })).not.toBeNull();
    });
});
