// Lane m92-start (docs/wip/m92-start.md), the owner's message 92: the START gate edited, fly pressed, the drone far from the scan.
// The scan here is a scanned room flown as his was: 2.297 times its size and moved. The START goes through the editor, the
// saved file, the load and the link, and each time the flight starts on the gate's own line, facing through it.
// On 79a57eff: no start-log.ts, the editor's fly step never moved the drone, and route() went through walls that are not there.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { courseRouteLimits, edit, FIVE_INCH_RADIUS_M, flownCollision, gridDistance, openEditor, route, routeGates, toTrackV1, upgradeTrack, validateServerTrack } from '@gsfpv/tracks';
import type { EditAction, SceneTransform, TrackFile } from '@gsfpv/tracks';
import { analyticCollision } from '@gsfpv/collision';
import { RING_MAX, StartLog, courseEnds, courseStart, guardStart } from '../../../apps/fly/src/course/start-log';
import type { CourseStart } from '../../../apps/fly/src/course/start-log';
import { REPO } from '../src/evidence';

const T: SceneTransform = [2.297, -36.425, -3.163, -3.751];
const R = FIVE_INCH_RADIUS_M;
/** a room 20 x 6 x 20 inside with walls 0.4 thick, in the scan's own metres; as flown it is 46 m wide */
const room = analyticCollision([-0.4, -0.4, -0.4], [20.4, 6.4, 20.4], 0.1, (x, y, z) => !(x >= 0 && x < 20 && y >= 0 && y < 6 && z >= 0 && z < 20));
const walls = flownCollision(room, T);
const flown = (p: readonly number[]): number[] => [0, 1, 2].map((k) => T[0] * p[k]! + T[k + 1]!);
const dist = (a: readonly number[], b: readonly number[]): number => Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!);

const gate = (id: string, pos: number[], quat = [1, 0, 0, 0]) => ({ id, shape: { kind: 'square', side: 0.6, bar: 0.03 }, pos, quat, direction: 'forward' });
/** three gates of a hand-made course in the scan's own metres; START crossed toward -z */
const base = (): TrackFile => ({
    format: 'shramko-sonic-track/1', id: 'd752c7bd-00000001', version: 1, title: 'm92', parent: null, created: '2026-12-21T00:00:00.000Z',
    author: { kind: 'person', name: 'Probe' }, scene: { id: 'd752c7bd', kind: 'scan', version: 1 }, transform: [...T], laps: 1,
    generator: null, start: { pos: [10, 2, 16], yawDeg: 0 },
    gates: [gate('g1', [10, 2, 14]), gate('g2', [8, 2, 8]), gate('g3', [10, 2, 3.5])]
}) as unknown as TrackFile;

/** where a start stands to gate 1: metres before it along its way, metres beside that line, degrees its heading is off */
function stand(at: { pos: readonly number[]; yawDeg: number }, track: TrackFile): { before: number; beside: number; off: number } {
    const g = routeGates(track, T)[0]!;
    const d = g.pos.map((v, k) => v - at.pos[k]!);
    const before = d[0]! * g.normal[0] + d[1]! * g.normal[1] + d[2]! * g.normal[2];
    const beside = Math.sqrt(Math.max(0, d[0]! ** 2 + d[1]! ** 2 + d[2]! ** 2 - before * before));
    // yaw 0 looks along -z and 90 along +x (route.ts startPose)
    const want = (Math.atan2(g.normal[0], -g.normal[2]) * 180) / Math.PI;
    const off = Math.abs(((((at.yawDeg - want) % 360) + 540) % 360) - 180);
    return { before, beside, off };
}
const expectAtStart = (at: { pos: readonly number[]; yawDeg: number }, track: TrackFile): void => {
    const s = stand(at, track);
    expect(s.beside).toBeLessThan(0.05);
    expect(s.before).toBeGreaterThan(0);
    expect(s.before).toBeLessThanOrEqual(2.5);
    expect(s.off).toBeLessThan(1);
};
const fake = (spawn: readonly number[]) => ({ spawn, spawnFrom: 'course' as const, collision: walls, offStartDeg: 0, placed: 0, placeAtStart(p: { pos: readonly number[]; yawDeg: number }): void { this.spawn = [...p.pos, p.yawDeg]; this.placed++; } });
const asPose = (s: readonly number[]) => ({ pos: s.slice(0, 3), yawDeg: s[3]! });
const start = (t: TrackFile): CourseStart => courseStart(t, T, 'pro', R, walls)!;

/** the editor's steps on START, by the actions its buttons and handles make */
const WAYS: Record<string, EditAction[]> = {
    drag: [{ kind: 'move', axis: 0, steps: 4, stepM: 0.5 }],
    height: [{ kind: 'move', axis: 1, steps: 2, stepM: 0.4 }],
    turn: [{ kind: 'turn', steps: 3 }],
    far: [{ kind: 'move', axis: 0, steps: -8, stepM: 1 }, { kind: 'move', axis: 2, steps: 3, stepM: 0.5 }],
    near: [{ kind: 'move', axis: 0, steps: -3, stepM: 1 }, { kind: 'move', axis: 2, steps: -5, stepM: 1 }],
    undo: [{ kind: 'move', axis: 0, steps: 4, stepM: 0.5 }, { kind: 'undo' }]
};
const check = () => [];
function edited(track: TrackFile, way: EditAction[]): TrackFile {
    let ed = openEditor(upgradeTrack(track), check, 0);
    for (const a of way) {
        const out = edit(ed, a, check);
        expect(out.ok).toBe(true);
        ed = out.state;
    }
    return { ...toTrackV1(ed.course), id: track.id, version: track.version, parent: track.parent, author: track.author, title: track.title, generator: track.generator } as TrackFile;
}

describe('the start after an edit, on a scan flown at 2.297 with an offset', () => {
    it.each(Object.keys(WAYS))('%s: the editor flight, the saved file loaded again and the link start at START, facing through it', (way) => {
        const before = base();
        const track = edited(before, WAYS[way]!);
        if (way === 'undo') expect(track.gates[0]!.pos).toEqual(before.gates[0]!.pos);
        else expect(JSON.stringify(track.gates[0])).not.toBe(JSON.stringify(before.gates[0]));
        // the drone stood where the course was opened, then drifted off under the edit view: 1.5 km
        const ses = fake([...start(before).pose.pos, start(before).pose.yawDeg]);
        const log = new StartLog();
        log.begin(ses, start(track), { course: track.id, source: 'new', from: 'editor', drone: [1500, 3, 0] });
        expect(ses.placed).toBe(1);
        expectAtStart(asPose(ses.spawn), track);
        // saved and loaded: the server's own check reads the file, the start is the same
        const file = JSON.parse(JSON.stringify(track)) as unknown;
        const v = validateServerTrack(file);
        expect(v.ok, JSON.stringify(v).slice(0, 300)).toBe(true);
        const loaded = file as TrackFile;
        expect(start(loaded).pose).toEqual(start(track).pose);
        for (const source of ['server', 'link', 'room'] as const) {
            const s2 = fake([0, 0, 0, 0]);
            log.begin(s2, start(loaded), { course: loaded.id, source, from: 'flight', drone: [0, 0, 0] });
            expectAtStart(asPose(s2.spawn), track);
        }
    });

    it('the start stored in the file by an older page never decides: the gate does', () => {
        const t = { ...base(), start: { pos: [900, 50, 900], yawDeg: 12 } } as unknown as TrackFile;
        expectAtStart(start(t).pose, t);
    });
});

describe('START left close to a wall', () => {
    const at = (back: number): TrackFile => ({ ...base(), gates: [gate('g1', [10, 2, 20 - back / T[0]]), ...base().gates.slice(1)] }) as unknown as TrackFile;
    it('the drone starts nearer the gate on its line, never inside the wall behind it', () => {
        // the room's wall is `back` flown metres behind the gate: 1.5 m of straight would end in it
        for (const back of [1.45, 1, 0.7, 0.5]) {
            const t = at(back), p = start(t).pose;
            expectAtStart(p, t);
            expect(stand(p, t).before).toBeLessThan(back);
            expect(walls.querySphere(p.pos[0], p.pos[1], p.pos[2], R, { x: 0, y: 0, z: 0 })).toBe(false);
        }
    });
    it('with the gate itself inside a wall the start stays before it, for the session to push out', () => {
        const t = at(-0.4);
        const s = stand(start(t).pose, t);
        expect(s.before).toBeGreaterThan(0);
        expect(s.beside).toBeLessThan(0.05);
    });
});

describe('the guard', () => {
    const at = start(base());
    const p = at.pose.pos;
    it('3 m off is replaced, less is not; off the scan and no number are replaced', () => {
        expect(guardStart(at, [p[0] + 2.9, p[1], p[2]], 'course', walls)).toBeNull();
        expect(guardStart(at, [p[0] + 3.1, p[1], p[2]], 'course', walls)).toBe('far');
        const off = flown([-3, 2, 10]);
        expect(gridDistance(walls, off as [number, number, number])).toBeGreaterThan(3);
        expect(guardStart(at, off, 'course', walls)).toBe('outside');
        expect(guardStart(at, [Number.NaN, 0, 0], 'course', walls)).toBe('not-a-number');
    });

    it('a replaced start is recorded with its reason; a good one stands, a drone armed on its way stays', () => {
        const log = new StartLog(() => 'now');
        const bad = fake([1500, 0, 0, 0]);
        log.begin(bad, at, { course: 'c', source: 'server', from: 'flight', drone: [1500, 0, 0] });
        expect(bad.placed).toBe(1);
        expect(log.view().flights[0]).toMatchObject({ replaced: 'outside', was: { spawn: [1500, 0, 0, 0] }, source: 'server' });
        expect(log.view().flights[0]!.spawnToGateM).toBeLessThanOrEqual(2.5);
        const good = fake([...p, at.pose.yawDeg]);
        log.begin(good, at, { course: 'c', source: 'server', from: 'flight', drone: p });
        expect(good.placed).toBe(0);
        const onItsWay = fake([1500, 0, 0, 0]);
        log.begin(onItsWay, at, { course: 'c', source: 'server', from: 'flight', drone: [20, 2, 5] });
        expect(onItsWay.placed).toBe(0);
        expect(log.view().count).toEqual({ edits: 0, flights: 2, replaced: 1 });
    });
});

describe('while the course is edited the drone waits at START', () => {
    it('it is put there once, again after each edit that moves the start, and when it is not there', () => {
        const log = new StartLog();
        const a = base(), b = edited(a, WAYS.far!);
        log.open(courseEnds(a, T));
        const ses = fake([0, 0, 0, 0]);
        log.wait(ses, start(a), [0, 0, 0]);
        expectAtStart(asPose(ses.spawn), a);
        log.wait(ses, start(a), ses.spawn);
        expect(ses.placed).toBe(1);
        log.wait(ses, start(b), ses.spawn);
        expect(ses.placed).toBe(2);
        expectAtStart(asPose(ses.spawn), b);
        // the motors left on by a controller had taken it 175 m up
        log.wait(ses, start(b), [ses.spawn[0]!, ses.spawn[1]! + 175, ses.spawn[2]!]);
        expect(ses.placed).toBe(3);
        // fly pressed: it stands there already, no second respawn (one with 'keep armed' off would stop the motors)
        log.begin(ses, start(b), { course: b.id, source: 'server', from: 'editor', drone: ses.spawn });
        expect(ses.placed).toBe(3);
        expect(log.view().flights[0]).toMatchObject({ from: 'editor', replaced: null });
    });

    it('the editor stops the motors of a controller too, whenever they run under the edit view', () => {
        const src = readFileSync(join(REPO, 'apps/fly/src/app/builtin/course.ts'), 'utf8');
        const wait = src.slice(src.indexOf('const waitAtStart = '), src.indexOf('const arms = new ArmWatch();'));
        expect(wait).toMatch(/if \(ctx\.session\.sim\?\.armed\) \{\s*stopKeyboardArm\(\);\s*ctx\.input\.stopMotors\(\);/);
        expect(src).toMatch(/if \(os\.respawn\) waitAtStart\(run\.track\);/);
        expect(src).toMatch(/mode === 'edit' && st\.change === null && sim\?\.armed\) \{/);
        expect(src).toMatch(/if \(!dragBase\) waitAtStart\(track\);/);
    });
});

describe('the record for a bug report', () => {
    it('an edit of START keeps both poses in the scan and in the flown frame; the ring holds the last ones', () => {
        const log = new StartLog(() => 'now');
        const a = base(), b = edited(a, WAYS.drag!);
        log.open(courseEnds(a, T));
        log.edited(courseEnds(b, T), { course: a.id, source: 'server', by: 'drag' });
        log.edited(courseEnds(b, T), { course: a.id, source: 'server', by: 'select' });
        const [e, ...more] = log.view().edits;
        expect(more).toEqual([]);
        expect(e).toMatchObject({ end: 'start', by: 'drag', before: { scan: { pos: [10, 2, 14] } } });
        for (const x of [e!.before!, e!.after!]) expect(dist(x.world.pos, flown(x.scan.pos))).toBeLessThan(0.02);
        for (let i = 0; i < RING_MAX + 5; i++) log.edited(courseEnds(i % 2 ? b : a, T), { course: a.id, source: 'server', by: 'drag' });
        expect(log.view().edits.length).toBe(RING_MAX);
        expect(log.view().count.edits).toBe(RING_MAX + 6);
    });
});

describe('the route is laid through the walls as flown', () => {
    it('in an open room at 2.297 the walls change nothing and no point leaves the room', () => {
        const t = base();
        const g = routeGates(t, T), lim = courseRouteLimits(t, 'pro', 1, false);
        const free = route(g, lim), held = route(g, lim, { col: walls, transform: T });
        const total = (r: typeof free): number => r.points[r.points.length - 1]!.s;
        expect(total(held)).toBeLessThan(1.2 * total(free) + 1);
        for (const q of held.points) expect(gridDistance(walls, [q.pos[0], q.pos[1], q.pos[2]])).toBe(0);
    });
});

describe('the wiring in the course feature', () => {
    const SRC = readFileSync(join(REPO, 'apps/fly/src/app/builtin/course.ts'), 'utf8');
    it('the editor flight begins by StartLog.begin, and session.collision is never put through the transform again', () => {
        const fly = SRC.slice(SRC.indexOf("if (st.change === 'to-fly') {"), SRC.indexOf("} else if (st.change === 'to-edit') {"));
        expect(fly).toMatch(/if \(now\) flightStarts\('editor', now\);/);
        expect(SRC).not.toMatch(/flownCollision\(/);
    });
    it('the report carries the record', () => {
        // as the section 'start' of the trail's one registry (app/trail/trail.ts), never a second way in
        expect(SRC).toMatch(/trail\.section\('start', \(\) => starts\.view\(\)\);/);
        const diag = readFileSync(join(REPO, 'apps/fly/src/app/diagnostics.ts'), 'utf8');
        expect(diag).toMatch(/\.\.\.sections,/);
        expect(diag).not.toMatch(/^ {8}start:/m);
    });
});
