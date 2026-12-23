// Fix of lane m92-start after its second review (docs/wip/m92-start.md, "Fix after review"): the course's start guard and Fly
// by Sound. The real FlightSession in the corridor lesson's world (a checkpoint 4 m in), the real SonicMode, and the course
// feature's own two objects as course.ts runs them each frame: ArmWatch says when, StartLog says where.
//  - a crash and key R in sound mode: sound mode's own start or its last checkpoint, never the course's START;
//  - motors stopped and started again after key R in sound mode: the same place;
//  - sound mode off: key R is the course's again;
//  - key R with the motors on at a wrong course start, a start that is not a number, a shortened start: replaced, recorded.
// Negative control: on e23cd724 place() leaves spawnFrom at 'course' and every arm after a crash begins a flight.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { analyticCollision } from '@gsfpv/collision';
import { FIVE_INCH_RADIUS_M } from '@gsfpv/tracks';
import type { TrackFile } from '@gsfpv/tracks';
import { MODE_CHANNEL, S } from '../../../packages/sim-core/src';
import { getLesson } from '../../../packages/sonic-fpv/src';
import type { LessonDef } from '../../../packages/sonic-fpv/src';
import { FlightSession } from '../../../apps/fly/src/session';
import type { SessionOptions, SpawnFrom } from '../../../apps/fly/src/session';
import { Bus } from '../../../apps/fly/src/app/context';
import type { AppEvents } from '../../../apps/fly/src/app/context';
import type { ActionHandler } from '../../../apps/fly/src/app/keys';
import { SonicMode } from '../../../apps/fly/src/sonic/mode';
import { lessonWorldOf } from '../../../apps/fly/src/sonic/lesson-world';
import { ArmWatch, StartLog, courseStart } from '../../../apps/fly/src/course/start-log';
import type { CourseStart, StartWhat } from '../../../apps/fly/src/course/start-log';
import { REPO } from '../src/evidence';

const LESSON: LessonDef = { ...getLesson('corridor'), checkpoints: [{ id: 'cp-near', at: [0, 2, -4], radiusM: 1.5, pose: { pos: [0, 2, -4], yawDeg: 0 } }] };
const OWN = LESSON.start.pos;
/** the course's START, 10 m down the corridor from sound mode's own start and 6 m from the checkpoint */
const START: CourseStart = { gate: { pos: [0, 2, -11.5] }, pose: { pos: [0, 2, -10], yawDeg: 0 }, shortened: null };

function nullRenderer(): NonNullable<SessionOptions['renderer']> {
    const app = { on() { /* no frames */ }, off() { /* no frames */ } };
    return new Proxy({}, { get: (_t, k) => (k === 'app' ? app : k === 'then' ? undefined : () => undefined) }) as NonNullable<SessionOptions['renderer']>;
}

class Page {
    readonly clock = { t: 0 };
    readonly keys = new Map<string, ActionHandler[]>();
    readonly mode: SonicMode;
    readonly log = new StartLog();
    readonly arms = new ArmWatch();
    private sw = -1;
    constructor(readonly ses: FlightSession) {
        vi.spyOn(performance, 'now').mockImplementation(() => this.clock.t);
        this.mode = new SonicMode({
            events: new Bus<AppEvents>(),
            prefs: { setSession: (_id: string, v: unknown) => ({ ok: true, value: v }) as never, clearSession: () => undefined },
            session: () => this.ses,
            setLesson: () => undefined,
            onKey: (action, run) => {
                this.keys.set(action, [...(this.keys.get(action) ?? []), run]);
                return () => this.keys.set(action, (this.keys.get(action) ?? []).filter((r) => r !== run));
            },
            note: () => undefined
        });
        ses.onLife = () => this.arms.life();
    }
    drone(): number[] {
        const s = this.ses.sim.s;
        return [s[S.px]!, s[S.py]!, s[S.pz]!];
    }
    /** `ms` of flight, the throttle low, with course.ts watchArm in every frame */
    fly(ms: number, sw = this.sw): void {
        this.sw = sw;
        for (let i = 0; i < ms; i += 2) {
            const t = this.clock.t;
            if (t % 10 === 0) this.ses.runner.enqueue({ tUs: t * 1000, ch: [0, 0, -1, 0, sw, MODE_CHANNEL.angle, 0, 0] });
            this.clock.t += 2;
            this.ses.runner.advanceTo(this.clock.t * 1000);
            if (this.clock.t % 16 !== 0) continue;
            this.mode.frame(this.clock.t);
            const now = this.arms.frame(this.ses.sim.armed && !this.ses.sim.crashed);
            const what: StartWhat = { course: 'c', source: 'server', from: 'flight', drone: this.drone() };
            if (now) this.log[now === 'arm' ? 'begin' : 'respawned'](this.ses, START, what);
        }
    }
    /** a crash as the model leaves it: crashed, the motors off (sim.ts), the arm switch still on */
    crash(): void {
        this.ses.sim.s[S.crashed] = 1;
        this.ses.sim.s[S.armed] = 0;
        this.fly(100);
        expect(this.ses.sim.crashed).toBe(true);
    }
    keyR(): void {
        if (this.mode.active) {
            this.keys.get('respawn.start')!.at(-1)!({ repeat: false, code: 'KeyR' } as KeyboardEvent, 'key');
            this.mode.releaseR();
        } else this.ses.respawnStart();
    }
    near(p: readonly number[]): number {
        return Math.hypot(...this.drone().map((v, k) => v - p[k]!));
    }
}

let page: Page | null = null;
afterEach(() => {
    page?.ses.dispose();
    page = null;
    vi.restoreAllMocks();
});

/** A course on, the motors running at its START, then Fly by Sound switched on in that flight. */
async function inSound(): Promise<Page> {
    const lw = lessonWorldOf(LESSON)!;
    const ses = await FlightSession.start({} as HTMLCanvasElement, { sceneId: lw.builtin.scene.id, world: lw.builtin, renderer: nullRenderer(), crashOn: false, windSeed: 5 });
    const p = (page = new Page(ses));
    ses.placeAtStart(START.pose);
    p.fly(200, -1);
    p.fly(200, 1);
    expect(ses.sim.armed).toBe(true);
    expect(p.near(START.pose.pos)).toBeLessThan(1);
    p.mode.enter({ lesson: LESSON, here: true });
    return p;
}

describe('a course on and Fly by Sound: the start of sound mode is its own', () => {
    it('a crash and key R: sound mode\'s own start, not the course\'s START; no flight is recorded', async () => {
        const p = await inSound();
        const n = p.log.view().count;
        p.crash();
        p.keyR();
        p.fly(300);
        expect(p.ses.sim.armed).toBe(true);
        expect(p.near(OWN)).toBeLessThan(1);
        expect(p.ses.spawnFrom).toBe('sound');
        expect(p.log.view().count).toEqual(n);
    });

    it('a crash and key R after a checkpoint: that checkpoint', async () => {
        const p = await inSound();
        p.ses.sim.s[S.px] = 0; p.ses.sim.s[S.py] = 2; p.ses.sim.s[S.pz] = -4;
        p.fly(32);
        p.crash();
        p.keyR();
        p.fly(300);
        expect(p.near([0, 2, -4])).toBeLessThan(1);
        expect(p.log.view().count.replaced).toBe(0);
    });

    it('motors stopped and started again after key R: the same place, recorded as sound mode\'s', async () => {
        const p = await inSound();
        p.keyR();
        p.fly(200);
        p.fly(200, -1);
        expect(p.ses.sim.armed).toBe(false);
        p.fly(200, 1);
        expect(p.ses.sim.armed).toBe(true);
        expect(p.near(OWN)).toBeLessThan(1);
        expect(p.log.view().flights.at(-1)).toMatchObject({ replaced: null, was: { from: 'sound' } });
    });

    it('sound mode off: the craft stays, key R is the course\'s START again', async () => {
        const p = await inSound();
        p.keyR();
        p.fly(200);
        expect(p.ses.homeFrom).toBe('course');
        p.mode.leave();
        p.fly(32);
        expect(p.near(OWN)).toBeLessThan(1);
        expect(p.ses.spawnFrom).toBe('course');
        p.keyR();
        p.fly(200);
        expect(p.near(START.pose.pos)).toBeLessThan(1);
        // a course laid while sound mode had its start: that START stays
        p.mode.enter({ lesson: LESSON, here: true });
        p.keyR();
        p.ses.placeAtStart({ pos: [0, 2, -8], yawDeg: 0 });
        p.mode.leave();
        expect(p.ses.spawn).toEqual([0, 2, -8, 0]);
    });
});

const fake = (spawn: readonly number[], spawnFrom: SpawnFrom = 'course') => ({ spawn, spawnFrom, collision: null, offStartDeg: 0, placed: 0, placeAtStart(q: { pos: readonly number[]; yawDeg: number }): void { this.spawn = [...q.pos, q.yawDeg]; this.spawnFrom = 'course'; this.placed++; } });
const what = (drone: readonly number[], from: 'editor' | 'flight' = 'flight'): StartWhat => ({ course: 'c', source: 'server', from, drone });

describe('the guard with the motors on', () => {
    it('the watch: an arm by the pilot begins a flight, a respawn that keeps the motors on does not', () => {
        const w = new ArmWatch();
        const seen = [w.frame(false), w.frame(true), w.frame(true)];
        w.life();                                  // key R in flight
        seen.push(w.frame(true), w.frame(false));  // then a crash
        w.life();
        seen.push(w.frame(true), w.frame(false), w.frame(true)); // its respawn, a stop, a start
        expect(seen).toEqual([null, 'arm', null, 'respawn', null, 'respawn', null, 'arm']);
    });

    it('key R at a wrong course start is replaced and recorded once; a right one leaves no record', () => {
        const log = new StartLog();
        const ses = fake([0, 2, 40, 0]);
        log.respawned(ses, START, what([0, 2, 40]));
        expect(ses.spawn).toEqual([0, 2, -10, 0]);
        expect(log.view().flights).toMatchObject([{ replaced: 'far', was: { spawn: [0, 2, 40, 0], from: 'course' } }]);
        log.respawned(ses, START, what([0, 2, -10]));
        expect(ses.placed).toBe(1);
        expect(log.view().count).toEqual({ edits: 0, flights: 1, replaced: 1 });
    });

    it('walls that push the course\'s start out more than 3 m: put there once, not at every respawn', () => {
        const log = new StartLog();
        const ses = { ...fake([0, 2, 40, 0]), placeAtStart(): void { this.spawn = [0, 7, -10, 0]; this.placed++; } };
        for (let i = 0; i < 4; i++) log.respawned(ses, START, what(ses.spawn.slice(0, 3)));
        expect(ses.placed).toBe(1);
    });

    it('a start somebody else set on purpose is left alone', () => {
        for (const from of ['sound', 'pilot', 'accepted', 'scan', 'world'] as const) {
            const ses = fake([0, 2, 40, 0], from);
            new StartLog().begin(ses, START, what([0, 2, 40]));
            new StartLog().respawned(ses, START, what([0, 2, 40]));
            expect(ses.placed).toBe(0);
        }
        // but the editor's flight is always the course's, and so is the wait under the edit view
        const ses = fake([0, 2, 40, 0], 'sound');
        const log = new StartLog();
        log.wait(ses, START, [0, 2, 40]);
        ses.spawn = [0, 2, 0, 0];
        ses.spawnFrom = 'sound';
        log.wait(ses, START, [0, 2, 0]);
        expect(ses.placed).toBe(2);
        expect(ses.spawn).toEqual([0, 2, -10, 0]);
    });
});

describe('a start that is not a number', () => {
    it.each(['arm', 'respawn', 'editor'] as const)('is replaced (%s), wherever the drone is', (how) => {
        for (const drone of [[Number.NaN, Number.NaN, Number.NaN], [5, 2, 5]]) {
            const log = new StartLog();
            const ses = fake([Number.NaN, 2, 0, 0]);
            if (how === 'respawn') log.respawned(ses, START, what(drone));
            else log.begin(ses, START, what(drone, how === 'editor' ? 'editor' : 'flight'));
            expect(ses.spawn).toEqual([0, 2, -10, 0]);
            expect(log.view().flights).toMatchObject([{ replaced: 'not-a-number' }]);
        }
    });
});

describe('a shortened start writes its reason', () => {
    const T = [1, 0, 0, 0] as const;
    const gate = (id: string, z: number) => ({ id, shape: { kind: 'square', side: 1.5, bar: 0.03 }, pos: [10, 2, z], quat: [1, 0, 0, 0], direction: 'forward' });
    const track = (z: number): TrackFile => ({
        format: 'shramko-sonic-track/1', id: 'd752c7bd-00000001', version: 1, title: 'm92', parent: null, created: '2026-12-22T00:00:00.000Z', author: { kind: 'person', name: 'Probe' },
        scene: { id: 'd752c7bd', kind: 'scan', version: 1 }, transform: [...T], laps: 1, generator: null, start: { pos: [10, 2, z + 2], yawDeg: 0 }, gates: [gate('g1', z), gate('g2', z - 6)]
    }) as unknown as TrackFile;
    const at = (z: number, col: Parameters<typeof courseStart>[4], level = 'pro'): CourseStart => courseStart(track(z), T, level, FIVE_INCH_RADIUS_M, col)!;
    it('a wall behind the gate; the edge of the scan; none when there is room', () => {
        const room = analyticCollision([-0.4, -0.4, -0.4], [20.4, 6.4, 20.4], 0.1, (x, y, z) => !(x >= 0 && x < 20 && y >= 0 && y < 6 && z >= 0 && z < 20));
        expect(at(14, room).shortened).toBeNull();
        const byWall = at(19, room);
        expect(byWall.shortened).toBe('wall');
        // an open scan that ends just behind the gate: a level's start place more than 3 m past the edge is off it
        const open = analyticCollision([0, 0, 0], [20, 6, 20], 0.1, () => false);
        const past = [1, 1.5, 2, 2.5, 2.9].flatMap((over) => ['kids', 'easy', 'normal', 'pro', undefined].map((l) => at(20 + over, open, l as string)));
        expect(past.some((s) => s.shortened === 'outside')).toBe(true);
        const log = new StartLog();
        const ses = fake([...byWall.pose.pos, byWall.pose.yawDeg]);
        log.begin(ses, byWall, what(byWall.pose.pos));
        expect(log.view().flights).toMatchObject([{ shortened: 'wall', replaced: null }]);
    });
});

describe('the wiring in course.ts', () => {
    it('each new life reaches the watch, the watch runs each frame, both kinds reach the log', () => {
        const src = readFileSync(join(REPO, 'apps/fly/src/app/builtin/course.ts'), 'utf8');
        expect(src).toMatch(/ctx\.events\.on\('life', \(l\) => \{\s*arms\.life\(\);\s*if \(!run\) return;/);
        expect(src).toMatch(/now === 'arm' \? 'begin' : 'respawned'/);
        expect(src).toMatch(/watchArm\(\);\s*frame\(\);/);
    });
});
