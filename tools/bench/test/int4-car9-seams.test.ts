// Integration car 9 (train 5): fix-sonic-mouse (the mouse turns the craft in Fly by Sound) against car 8's stick modes
// (w6-mode3) and the FPV link's delays (w6-latency), on the real FlightSession, the real Controls with the keyboard as the
// source, GamePilot and the lesson pilot wired as app/input.ts setLesson does:
// - in the lesson move-speed a 30 degree mouse movement turns the craft by 30 in every stick mode, with and without the
//   control and video delays (the mouse is no stick: no mode moves it);
// - under the control delay the lesson's answer to the mouse reaches the model controlMs later, never earlier;
// - the turn key turns the same way in Mode 2 and Mode 3 (one action, one key in every mode).
// Negative control: on car 8's head the mouse went to GamePilot's own assist, the lesson's turned nothing (turn 0).
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { getLesson, makeSpec } from '../../../packages/sonic-fpv/src';
import type { LessonAssists } from '../../../packages/sonic-fpv/src';
import type { StickMode } from '@gsfpv/input';
import { FakeStorage } from '../../../packages/prefs/test/helpers';
import { buildLessonWorld, lessonSceneId } from '../../../apps/fly/src/sonic/lesson-world';
import type { LessonWorld } from '../../../apps/fly/src/sonic/lesson-world';
import type { FlightSession as Ses } from '../../../apps/fly/src/session';
import type { SessionOptions } from '../../../apps/fly/src/session';
import { headingDeg, wrap180 } from '../../../apps/fly/src/play/game';
import type { GameKeys } from '../../../apps/fly/src/play/game';

type AppControls = typeof import('../../../apps/fly/src/controls');
type Pilot = typeof import('../../../apps/fly/src/play/lesson-pilot');
type GamePilotMod = typeof import('../../../apps/fly/src/play/game-pilot');
type SessionMod = typeof import('../../../apps/fly/src/session');

let C: AppControls, LP: Pilot, GP: GamePilotMod, SM: SessionMod;
let open: LessonWorld;
const live: Ses[] = [];

beforeAll(async () => {
    vi.stubGlobal('location', { search: '', pathname: '/fly/', href: 'http://127.0.0.1/fly/', origin: 'http://127.0.0.1' });
    vi.stubGlobal('document', { cookie: '', documentElement: { lang: '' }, visibilityState: 'visible' });
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    vi.stubGlobal('localStorage', new FakeStorage());
    C = await import('../../../apps/fly/src/controls');
    LP = await import('../../../apps/fly/src/play/lesson-pilot');
    GP = await import('../../../apps/fly/src/play/game-pilot');
    SM = await import('../../../apps/fly/src/session');
    const L = getLesson('walls-hall');
    open = buildLessonWorld(makeSpec('open', { startHeightM: L.start.pos[1] }), lessonSceneId(L.id), L.start);
});
afterEach(() => {
    for (const s of live.splice(0)) s.dispose();
    vi.restoreAllMocks();
});

function silentRenderer(): NonNullable<SessionOptions['renderer']> {
    const app = { on() { /* no frames */ }, off() { /* no frames */ } };
    return new Proxy({}, { get: (_t, k) => (k === 'app' ? app : k === 'then' ? undefined : () => undefined) }) as NonNullable<SessionOptions['renderer']>;
}

interface Flown { turn: number; firstYawTick: number; lookTick: number; keyTurn: number }

/** Fly the lesson's pilot in a real session: take off with W, then the mouse (30 deg), then the turn key alone. */
async function fly(assists: LessonAssists, mode: StickMode, lat: { videoMs: number; controlMs: number }): Promise<Flown> {
    C.setStickMode(mode);
    const clock = { t: 0 };
    vi.spyOn(performance, 'now').mockImplementation(() => clock.t);
    const ses = await SM.FlightSession.start({} as HTMLCanvasElement, { sceneId: open.builtin.scene.id, world: open.builtin, renderer: silentRenderer(), crashOn: false, windSeed: 1 });
    live.push(ses);
    ses.setLatency(lat);
    ses.clock.restart(0);
    const controls = new C.Controls(ses as never);
    controls.setProfile(null);
    controls.source = 'keyboard';
    controls.play = 'easy';
    const game = new GP.GamePilot(controls, { session: () => ses as never, speed: () => 'normal' });
    const p = new LP.LessonPilot({ sim: () => ses.runner.sim, paused: () => false, ground: (sim) => LP.rayClearance(open.collision, sim) }, assists);
    controls.assist = (ch, out, tt) => p.apply(ch, out, tt);
    controls.forcedMode = LP.lessonMode(assists);
    game.intents = true;
    (game as { lesson: unknown }).lesson = p;
    let keys: GameKeys = { forward: 1, strafe: 0, turn: 0, lift: 0 };
    let lookTick = -1, firstYawTick = -1;
    const own = ses.runner.onStep;
    ses.runner.onStep = (sim) => {
        own?.(sim);
        if (lookTick >= 0 && firstYawTick < 0 && Math.abs(sim.ch[3]) > 0.2) firstYawTick = sim.tick;
    };
    let sent = 0;
    const run = (ms: number): void => {
        const end = clock.t + ms;
        while (clock.t < end) {
            clock.t += 1000 / 60;
            for (; sent <= clock.t; sent += 10) game.send(keys, sent);
            controls.tick(clock.t);
            (ses as unknown as { frame(): void }).frame();
        }
    };
    run(2500);
    expect(ses.runner.sim.armed).toBe(true);
    const h0 = headingDeg(ses.runner.sim.s);
    lookTick = ses.runner.sim.tick;
    game.look(30, 0);
    run(1500);
    const turn = wrap180(headingDeg(ses.runner.sim.s) - h0);
    const h1 = headingDeg(ses.runner.sim.s);
    keys = { ...keys, turn: 1 };
    run(1000);
    return { turn, firstYawTick, lookTick, keyTurn: wrap180(headingDeg(ses.runner.sim.s) - h1) };
}

describe('car 9 seam: the mouse in Fly by Sound x stick modes x the link delays', () => {
    const a = getLesson('move-speed').assists;

    it('every stick mode, no delay: a 30 degree mouse movement turns the craft by 30', async () => {
        for (const m of [1, 2, 3, 4] as StickMode[]) {
            const f = await fly(a, m, { videoMs: 0, controlMs: 0 });
            expect(Math.abs(f.turn - 30)).toBeLessThan(3);
        }
    }, 120000);

    it('Mode 3 under DJI O3 delays (view 30, control 7) and a slow link (control 60): still 30, the answer reaches the model no earlier than the delay', async () => {
        const fast = await fly(a, 3, { videoMs: 0, controlMs: 0 });
        for (const controlMs of [7, 60]) {
            const f = await fly(a, 3, { videoMs: 30, controlMs });
            expect(Math.abs(f.turn - 30)).toBeLessThan(3);
            // the yaw answer was seen at the model in both runs (1 tick = 1 ms), the delayed one controlMs later (one frame's slack)
            expect(fast.firstYawTick).toBeGreaterThan(fast.lookTick);
            expect(f.firstYawTick).toBeGreaterThan(f.lookTick);
            const lag = (f.firstYawTick - f.lookTick) - (fast.firstYawTick - fast.lookTick);
            expect(lag).toBeGreaterThanOrEqual(controlMs - 17);
            expect(lag).toBeLessThanOrEqual(controlMs + 17);
        }
    }, 120000);

    it('the turn key turns the same way in Mode 2 and Mode 3', async () => {
        const m2 = await fly(a, 2, { videoMs: 0, controlMs: 0 });
        const m3 = await fly(a, 3, { videoMs: 0, controlMs: 0 });
        expect(Math.abs(m2.keyTurn)).toBeGreaterThan(20);
        expect(Math.sign(m3.keyTurn)).toBe(Math.sign(m2.keyTurn));
        expect(Math.abs(m3.keyTurn - m2.keyTurn)).toBeLessThan(5);
    }, 120000);
});
