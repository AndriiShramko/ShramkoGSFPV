// Lane n-level2 S5: S4's Add test (does a place stand clear) ran wallsCheck on the page's thread, up to 25 times a click,
// which lane editor3 E2.1 forbids (tools/bench/test/editor3-check.test.ts). It moves to the editor's check worker: placeFor
// stays pure (placeCandidates: the places out in the order they are tried; pickPlacement: the chosen one in), the page sends
// the tries in one 'holds' message and takes the index the worker answers.
// NEG: on the base d1f3525d check-core.ts has no 'holds' message, addClear or CheckQueue.holds and add-place.ts no
// placeCandidates or pickPlacement: every case here fails.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { edit, freeSpace, generateCourse, openEditor, upgradeTrack, wallsCheck } from '@gsfpv/tracks';
import type { CourseCheck } from '@gsfpv/tracks';
import { IDENTITY, SPAWN_A, threeRooms } from '../../../packages/tracks/test/worlds';
import { CheckQueue, addClear, checkAnswerer } from '../../../apps/fly/src/course/editor/check-core';
import type { AddTry, ToCheckWorker } from '../../../apps/fly/src/course/editor/check-core';
import { facingFrom, placeCandidates, placeFor, pickPlacement, type Placement } from '../../../apps/fly/src/course/editor/add-place';
import type { V3 } from '../../../apps/fly/src/course/editor/drag';

const COURSE_TS = readFileSync(join(__dirname, '../../../apps/fly/src/app/builtin/course.ts'), 'utf8');

const walls = threeRooms();
const track = generateCourse(freeSpace(walls, { spawn: SPAWN_A }), walls, { seed: 7, scene: { id: '0000aaaa', version: 1 }, transform: IDENTITY, created: '2026-11-13T00:00:00.000Z' });
const course = upgradeTrack(track);
const off: CourseCheck = () => [];
const grid = { flip: false, min: [0, 0, 0] as [number, number, number], res: 1, n: [1, 1, 1] as [number, number, number], leafSize: 4, treeDepth: 1 };
const TR = IDENTITY as [number, number, number, number];
const MARGIN = 0.3;

/** the Add try of a gate at `pos` after gate 0, facing the way from gate 0 (the page's addTry without its warnings) */
function tryAt(pos: V3): AddTry {
    const st = openEditor(course, off, 0);
    const out = edit(st, { kind: 'add', pos, quat: facingFrom(course.gates[0]!.pos as V3, pos), after: 0 }, off);
    expect(out.ok).toBe(true);
    if (!out.ok) throw new Error('refused');
    const old = new Set(course.gates.map((g) => g.id));
    const fresh = out.state.course.gates.filter((g) => !old.has(g.id)).map((g) => g.id);
    const next = out.state.course.gates[2]?.id ?? null;
    return { course: out.state.course, fresh, nextId: next, empty: false };
}
const g0 = course.gates[0]!.pos;
const g1 = course.gates[1]!.pos;
/** in the floor under gate 0: red */
const BAD = tryAt([g0[0], -2, g0[2]]);
/** places along leg 0-1 */
const ALONG = [0.25, 0.5, 0.75].map((f) => tryAt([g0[0] + (g1[0] - g0[0]) * f, g0[1] + (g1[1] - g0[1]) * f, g0[2] + (g1[2] - g0[2]) * f]));
/** what S4's addHolds said on the page for each try */
const onPage = (at: AddTry): boolean => addClear(wallsCheck(walls, IDENTITY, MARGIN)(at.course), at);

describe('n-level2 S5: the Add test in the check worker', () => {
    it('the worker answers the first try that stands clear, as the check on the page judged it', () => {
        expect(onPage(BAD)).toBe(false);
        const want = [BAD, ...ALONG].findIndex(onPage);
        expect(want).toBeGreaterThan(0);
        const answer = checkAnswerer(() => walls, () => 0);
        expect(answer({ t: 'walls', walls: 1, grid, nodes: new Uint32Array(1), leaf: new Uint32Array(2) })).toBeNull();
        const a = answer({ t: 'holds', seq: 4, walls: 1, tries: [BAD, ...ALONG], transform: TR, margin: MARGIN, craftRadiusM: null });
        expect(a).toEqual({ t: 'held', seq: 4, index: want, ms: 0 });
        expect(answer({ t: 'holds', seq: 5, walls: 1, tries: [BAD], transform: TR, margin: MARGIN, craftRadiusM: null })).toEqual({ t: 'held', seq: 5, index: -1, ms: 0 });
        // on walls it does not hold: an error, never a place
        expect(answer({ t: 'holds', seq: 6, walls: 2, tries: [BAD], transform: TR, margin: MARGIN, craftRadiusM: null })?.t).toBe('error');
    });

    it('an empty course try is clear only with no problem at all; a new gate in a wall is never clear', () => {
        expect(addClear([{ code: 'no-start' }], { course, fresh: [], nextId: null, empty: true })).toBe(false);
        expect(addClear([{ code: 'no-start' }], { course, fresh: ['x'], nextId: null, empty: false })).toBe(true);
        expect(addClear([{ code: 'gate-wall', gate: 'x' }] as never, { course, fresh: ['x'], nextId: null, empty: false })).toBe(false);
        expect(addClear([{ code: 'gate-direction', gate: 'n' }] as never, { course, fresh: ['x'], nextId: 'n', empty: false })).toBe(false);
    });

    it('the queue sends a holds ask at once beside a flying check and routes its answer; a dead worker answers null', async () => {
        const posted: ToCheckWorker[] = [];
        const q = new CheckQueue((m) => posted.push(m));
        q.walls(grid, new Uint32Array(1), new Uint32Array(2));
        const c1 = q.ask(course, TR, MARGIN);
        const h = q.holds([BAD, ...ALONG], TR, MARGIN);
        const sent = posted.find((m) => m.t === 'holds');
        expect(sent && sent.t === 'holds' ? sent.tries.length : 0).toBe(4);
        if (!sent || sent.t !== 'holds') return;
        expect(q.answer({ t: 'held', seq: sent.seq, index: 2, ms: 1 })).toBeNull();
        await expect(h).resolves.toBe(2);
        // the course check still waits for its own answer
        expect(q.pending).toBe(true);
        expect(q.answer({ t: 'checked', seq: c1, problems: [], ms: 1 })).toEqual({ ok: true, problems: [] });
        const h2 = q.holds([BAD], TR, MARGIN);
        q.drop();
        await expect(h2).resolves.toBeNull();
        const h3 = q.holds([BAD], TR, MARGIN);
        const s3 = posted.filter((m) => m.t === 'holds').at(-1)!;
        q.answer({ t: 'error', seq: s3.t === 'holds' ? s3.seq : -1, message: 'no walls' });
        await expect(h3).resolves.toBeNull();
    });

    it('placeFor is pickPlacement of placeCandidates: the first that holds, else the first', () => {
        const st = openEditor({ ...course, gates: [] }, off, 0);
        const click = { o: [0, 1.5, 0] as V3, d: [0, 0, -1] as V3, hit: 10 };
        const cands = placeCandidates(st, TR, click, 0.8);
        expect(cands.length).toBeGreaterThan(5);
        const holds = (p: Placement): boolean => p.pos[2] > -5;
        expect(placeFor(st, TR, click, 0.8, { holds })).toEqual(pickPlacement(cands, holds));
        expect(pickPlacement(cands, () => false)).toEqual(cands[0]);
        expect(pickPlacement(cands)).toEqual(cands[0]);
    });

    it('the page asks the worker for the place and runs no walls check of its own on an Add', () => {
        expect(COURSE_TS).toMatch(/q\.holds\(tries\.map\(\(x\) => x\.at\), flownTransform\(\), edMargin\)/);
        expect(COURSE_TS).toMatch(/placeCandidates\(st0, tr, \{ o: ray\.o, d: ray\.d, hit \}, addLift\(ed, flownTransform\(\), edMargin\), look\.sight\)/);
        expect(COURSE_TS).toMatch(/whenPlaced\(st0, cands, 'gate', look\.rule, \(p\) => addGateAt\(ray, hit, tr, p\)\)/);
        expect(COURSE_TS).toMatch(/whenPlaced\(st0, cands, what, look\.rule, \(p\) => addPieceAt\(ray, hit, what, tr, p\)\)/);
        expect(COURSE_TS).not.toMatch(/const addHolds/);
    });
});
