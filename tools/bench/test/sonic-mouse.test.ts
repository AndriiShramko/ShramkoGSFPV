// Lane fix-sonic-mouse (the owner's message 84): in Fly by Sound flown with W A S D and the mouse, the mouse turned only the view's
// pitch, never the craft. The mouse went to GamePilot's own GameAssist, which flies nothing while a lesson runs; the lesson pilot
// flew with its own, and its heading loop was bounded by the lesson's turn cap. Here the real Sim in an open lesson world, the real
// Controls with the keyboard as the source, GamePilot passing W on as an intent, and the lesson pilot in Controls.assist (as
// app/input.ts setLesson wires them):
//  - in every lesson the pilot flies (caps 60, 90, 120 and the free flight's template), one mouse movement of 30 degrees turns the
//    craft by 30 (within 3) and the camera's gimbal by the movement's pitch; a fast 90 degree movement is followed within 0.6 s even
//    where the turn keys are capped at 60 deg/s (the cap bounds the keys, not the mouse);
//  - the turn keys still keep the lesson's cap;
//  - a lesson that holds the craft still (the ears-* ones) takes neither axis: no aim, no gimbal; every other lesson takes both;
//  - with no lesson the game scheme's mouse goes to GamePilot's own assist, as before.
// Controls reads document and performance.now: the document is stubbed, the clock is the rig's.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { S, Sim } from '../../../packages/sim-core/src';
import { SHIPPED_LESSON_IDS, getLesson, makeSpec } from '../../../packages/sonic-fpv/src';
import type { LessonAssists } from '../../../packages/sonic-fpv/src';
import { FakeStorage, REPO } from '../../../packages/prefs/test/helpers';
import { buildLessonWorld, lessonSceneId } from '../../../apps/fly/src/sonic/lesson-world';
import type { LessonWorld } from '../../../apps/fly/src/sonic/lesson-world';
import { headingDeg, wrap180 } from '../../../apps/fly/src/play/game';
import type { GameKeys } from '../../../apps/fly/src/play/game';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { params } from './game-loop';

type AppControls = typeof import('../../../apps/fly/src/controls');
type Pilot = typeof import('../../../apps/fly/src/play/lesson-pilot');
type GamePilotMod = typeof import('../../../apps/fly/src/play/game-pilot');

let C: AppControls, LP: Pilot, GP: GamePilotMod;
const doc = { cookie: '', documentElement: { lang: '' }, visibilityState: 'visible' };
let open: LessonWorld;

beforeAll(async () => {
    vi.stubGlobal('location', { search: '', pathname: '/fly/', href: 'http://127.0.0.1/fly/', origin: 'http://127.0.0.1' });
    vi.stubGlobal('document', doc);
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    vi.stubGlobal('localStorage', new FakeStorage());
    C = await import('../../../apps/fly/src/controls');
    LP = await import('../../../apps/fly/src/play/lesson-pilot');
    GP = await import('../../../apps/fly/src/play/game-pilot');
    const L = getLesson('walls-hall');
    open = buildLessonWorld(makeSpec('open', { startHeightM: L.start.pos[1] }), lessonSceneId(L.id), L.start);
});
afterEach(() => { vi.restoreAllMocks(); });

/** The page around the model: the Sim at 1 kHz, the keys every 10 ms through GamePilot and Controls, a frame tick every 16 ms. */
class Rig {
    readonly sim: Sim;
    readonly controls: InstanceType<AppControls['Controls']>;
    readonly game: InstanceType<GamePilotMod['GamePilot']>;
    readonly lesson: InstanceType<Pilot['LessonPilot']> | null;
    keys: GameKeys = { forward: 0, strafe: 0, turn: 0, lift: 0 };
    t = 0;
    maxYawDps = 0;
    private pending: Float32Array | null = null;

    constructor(assists: LessonAssists | null) {
        this.sim = new Sim(params('pavo20pro-3s', { crashOn: false }), open.builtin.contact!);
        this.sim.reset(0, 1.5, 0, 0, { platform: true });
        // eslint-disable-next-line @typescript-eslint/no-this-alias
        const rig = this;
        const session = { get sim() { return rig.sim; }, paused: false, input: (ch: ArrayLike<number>) => { this.pending = Float32Array.from(ch); }, beforeStep: null };
        this.controls = new C.Controls(session as never);
        this.controls.setProfile(null);
        this.controls.source = 'keyboard';
        this.controls.play = 'easy';
        this.game = new GP.GamePilot(this.controls, { session: () => session as never, speed: () => 'normal' });
        this.lesson = null;
        if (assists) {
            // as app/input.ts setLesson does
            const p = new LP.LessonPilot({ sim: () => this.sim, paused: () => false, ground: (sim) => LP.rayClearance(open.collision, sim) }, assists);
            this.lesson = p;
            this.controls.assist = (ch, out, tt) => p.apply(ch, out, tt);
            this.controls.forcedMode = LP.lessonMode(assists);
            this.game.intents = true;
            (this.game as { lesson: unknown }).lesson = p;
        }
        vi.spyOn(performance, 'now').mockImplementation(() => this.t);
    }

    /** The mouse, as devices/keyboard.ts mouse() passes it on (degrees). */
    look(yawDeg: number, pitchDeg: number): void {
        this.game.look(yawDeg, pitchDeg);
    }

    get heading(): number {
        return headingDeg(this.sim.s);
    }

    run(ms: number): void {
        for (let i = 0; i < ms; i++) {
            if (this.t % 10 === 0) this.game.send(this.keys, this.t);
            if (this.t % 16 === 0) this.controls.tick(this.t);
            if (this.pending) { this.sim.setChannels(this.pending); this.pending = null; }
            this.sim.step();
            this.t++;
            const s = this.sim.s;
            const qw = s[S.qw], qx = s[S.qx], qy = s[S.qy], qz = s[S.qz];
            const r10 = 2 * (qx * qy + qw * qz), r11 = 1 - 2 * (qx * qx + qz * qz), r12 = 2 * (qy * qz - qw * qx);
            this.maxYawDps = Math.max(this.maxYawDps, Math.abs(r10 * s[S.wx] + r11 * s[S.wy] + r12 * s[S.wz]) * (180 / Math.PI));
        }
    }

    /** W held until the craft is armed and away (the pilot's take-off). */
    takeOff(): void {
        // the game scheme's AutoArm is asked by the keyboard device on a flying key (devices/keyboard.ts); a lesson's pilot asks itself
        if (!this.lesson) this.game.arm.request();
        this.keys = { ...this.keys, forward: 1 };
        this.run(2000);
        expect(this.sim.armed).toBe(true);
    }
}

/** The camera's gimbal and aim: what app/builtin/play.ts aim() reads (GamePilot.aimer). */
function aimer(r: Rig): { aimYawDeg: number | null; gimbalDeg: number } {
    const g = (r.game as unknown as { aimer?: { aimYawDeg: number | null; gimbalDeg: number } }).aimer ?? r.game.game;
    return { aimYawDeg: g.aimYawDeg, gimbalDeg: g.gimbalDeg };
}

const FLOWN = ['move-speed', 'hover-turn', 'free-garden', 'scan-free'] as const;
/** A lesson's assists; scan-free is the free flight's template (LESSON_TEMPLATES), not a shipped lesson, so it is read from its file. */
function assistsOf(id: string): LessonAssists {
    if (id !== 'scan-free') return getLesson(id).assists;
    return (JSON.parse(readFileSync(join(REPO, 'packages', 'sonic-fpv', 'lessons', 'scan-free.json'), 'utf8')) as { assists: LessonAssists }).assists;
}

describe('the mouse turns the craft in every lesson the pilot flies, W held', () => {
    for (const id of FLOWN) {
        const a = assistsOf(id);
        it(`${id} (cap ${a.maxYawDps ?? 'open'}): a 30 degree movement turns the craft by 30 and tilts the gimbal by 5`, () => {
            const r = new Rig(a);
            r.takeOff();
            const before = r.heading;
            const g0 = aimer(r).gimbalDeg;
            r.look(30, 5);
            r.run(1500);
            const turn = wrap180(r.heading - before);
            console.log(`sonic-mouse ${id}: cap ${a.maxYawDps}, asked 30, turned ${turn.toFixed(1)}, gimbal ${(aimer(r).gimbalDeg - g0).toFixed(1)}`);
            expect(Math.abs(turn - 30)).toBeLessThan(3);
            expect(aimer(r).gimbalDeg - g0).toBeCloseTo(5, 5);
        });
    }

    it('move-speed (keys capped at 60 deg/s): a fast 90 degree movement is followed within 0.6 s; the turn key keeps the cap', () => {
        const a = getLesson('move-speed').assists;
        expect(a.maxYawDps).toBe(60);
        const r = new Rig(a);
        r.takeOff();
        const before = r.heading;
        r.look(90, 0);
        r.run(600);
        expect(wrap180(r.heading - before)).toBeGreaterThan(81);
        r.run(1000);
        r.maxYawDps = 0;
        r.keys = { ...r.keys, turn: 1 };
        r.run(3000);
        expect(r.maxYawDps).toBeLessThan(60 * 1.1);
        expect(r.maxYawDps).toBeGreaterThan(60 * 0.9);
    });
});

describe('a lesson that holds the craft still takes neither mouse axis', () => {
    it('ears-walls: the mouse moves neither the aim nor the gimbal; the craft stays where it is', () => {
        const r = new Rig(getLesson('ears-walls').assists);
        r.run(500);
        const before = r.heading;
        r.look(30, 5);
        r.run(1500);
        expect(r.lesson!.holdsStill).toBe(true);
        expect(aimer(r).gimbalDeg).toBe(0);
        expect(Math.abs(wrap180((aimer(r).aimYawDeg ?? r.heading) - before))).toBeLessThan(0.5);
        expect(r.sim.armed).toBe(false);
    });

    it('the shipped lessons: exactly the five ears-* hold still; every other one takes the mouse', () => {
        const still = SHIPPED_LESSON_IDS.filter((id) => LP.lessonHoldsStill(getLesson(id).assists)).sort();
        expect(still).toEqual(['ears-game', 'ears-glossary', 'ears-headphones', 'ears-shapes', 'ears-walls']);
        expect(SHIPPED_LESSON_IDS.length).toBeGreaterThan(still.length + 20);
    });
});

describe('with no lesson the game scheme is as it was', () => {
    it('the mouse goes to GamePilot\'s own assist, which the camera follows; W held, 30 degrees turn the craft by 30', () => {
        const r = new Rig(null);
        r.takeOff();
        const before = r.heading;
        r.look(30, 5);
        expect(aimer(r)).toEqual({ aimYawDeg: r.game.game.aimYawDeg, gimbalDeg: r.game.game.gimbalDeg });
        r.run(1500);
        expect(Math.abs(wrap180(r.heading - before) - 30)).toBeLessThan(3);
        expect(r.game.game.gimbalDeg).toBeCloseTo(5, 5);
    });
});
