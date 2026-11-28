// Lane w6-latency: the FPV link's two delays (apps/fly/src/session/latency.ts, SimClock.delayMs, FlightSession.setLatency).
// - the pose ring read N ms back gives the pose of that moment within one physics tick;
// - an input step reaches the flight model N ms later (SimClock), and the view shows a yaw step video + control ms late;
// - 0 and 0 is the base: the same input log as stamping each sample at its own time, the same pose as the live model.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { InputLog, Runner, S, Sim, attitude } from '@gsfpv/sim-core';
import { getLesson } from '../../../packages/sonic-fpv/src';
import { FlightSession } from '../../../apps/fly/src/session';
import type { SessionOptions } from '../../../apps/fly/src/session';
import { MAX_LATENCY_MS, PoseDelay, cleanLatency } from '../../../apps/fly/src/session/latency';
import { SimClock } from '../../../apps/fly/src/simclock';
import { lessonWorldOf } from '../../../apps/fly/src/sonic/lesson-world';
import { FloorWorld, params } from './game-loop';

/** AETR + arm + mode: arm low for 100 ms, throttle low for 300 ms, then a little throttle; yaw `yaw` from `yawAtMs` */
function sticks(tMs: number, yawAtMs: number, yaw = 0.6): number[] {
    return [0, 0, tMs < 300 ? -1 : 0.3, tMs >= yawAtMs ? yaw : 0, tMs < 100 ? -1 : 1, -1, 0, 0];
}

const headingOf = (q: readonly number[]): number => {
    const s = new Float64Array(S.qz + 1);
    s[S.qw] = q[0]; s[S.qx] = q[1]; s[S.qy] = q[2]; s[S.qz] = q[3];
    return attitude(s).yaw;
};

interface Truth { pos: number[]; quat: number[] }

describe('PoseDelay: the pose ring', () => {
    it('a pose read N ms back is the pose of that moment, within one physics tick', () => {
        const sim = new Sim(params(), new FloorWorld());
        sim.reset(0, 0.05, 0, 0);
        const ring = new PoseDelay();
        const truth: Truth[] = [];
        for (let k = 0; k < 2000; k++) {
            sim.setChannels(sticks(k, 600));
            sim.step();
            ring.record(sim);
            const s = sim.s;
            truth[sim.tick] = { pos: [s[S.px], s[S.py], s[S.pz]], quat: [s[S.qw], s[S.qx], s[S.qy], s[S.qz]] };
        }
        const now = sim.tick;
        expect(Math.abs(headingOf(truth[now].quat) - headingOf(truth[600].quat))).toBeGreaterThan(1); // it did turn
        for (const ms of [1, 30, 44.5, 137.25, MAX_LATENCY_MS]) {
            const p = ring.poseAt((now - ms) * 1000)!;
            const k0 = Math.floor(now - ms), k1 = k0 + 1;
            // between the two ticks around that moment, and exactly on them at whole ticks
            for (let i = 0; i < 3; i++) {
                const lo = Math.min(truth[k0].pos[i], truth[k1].pos[i]), hi = Math.max(truth[k0].pos[i], truth[k1].pos[i]);
                expect(p.pos[i]).toBeGreaterThanOrEqual(lo - 1e-12);
                expect(p.pos[i]).toBeLessThanOrEqual(hi + 1e-12);
            }
            const h = headingOf(p.quat), h0 = headingOf(truth[k0].quat), h1 = headingOf(truth[k1].quat);
            expect(h).toBeGreaterThanOrEqual(Math.min(h0, h1) - 1e-9);
            expect(h).toBeLessThanOrEqual(Math.max(h0, h1) + 1e-9);
            if (Number.isInteger(ms)) expect(p.pos).toEqual(truth[now - ms].pos);
        }
        // the OSD numbers of that tick
        const o = ring.osdAt((now - 30) * 1000)!;
        expect(o.tick).toBe(now - 30);
        expect(o.quat).toEqual(truth[now - 30].quat);
        // before anything kept: the oldest; a new model (tick back to 1): the ring starts again
        expect(ring.poseAt(-5e6)!.pos).toEqual(truth[now - ring.size + 1].pos);
        const fresh = new Sim(params(), new FloorWorld());
        fresh.reset(5, 0.05, 5, 0);
        fresh.step();
        ring.record(fresh);
        expect(ring.size).toBe(1);
        expect(ring.poseAt(0)!.pos[0]).toBe(5);
    });

    it('the delays are whole ms in 0..250; anything else is 0', () => {
        expect(cleanLatency({ videoMs: 30.4, controlMs: 7 })).toEqual({ videoMs: 30, controlMs: 7 });
        expect(cleanLatency({ videoMs: 999, controlMs: -3 })).toEqual({ videoMs: 250, controlMs: 0 });
        expect(cleanLatency({ videoMs: Number.NaN })).toEqual({ videoMs: 0, controlMs: 0 });
        expect(cleanLatency(null)).toEqual({ videoMs: 0, controlMs: 0 });
    });
});

/** The page's loop on a bare runner: a 250 Hz radio into the SimClock, 60 Hz frames advancing it. */
function flyClock(delayMs: number | null, yawAtMs: number): { log: InputLog; yawTick: number; state: number[] } {
    const sim = new Sim(params(), new FloorWorld());
    sim.reset(0, 0.05, 0, 0);
    const log = new InputLog({ format: 'gsfpv-input-log/1', simCore: 'test', preset: 'pavo20pro-3s', configHash: '', collisionSha256: null, spawn: [0, 0.05, 0, 0], seed: 1 });
    const runner = new Runner(sim, log, true);
    let yawTick = -1;
    runner.onStep = (s) => { if (yawTick < 0 && s.ch[3] !== 0) yawTick = s.tick; };
    const feed = (t: number): void => runner.enqueue({ tUs: Math.round(t * 1000), ch: sticks(t, yawAtMs) });
    const clock = new SimClock();
    if (delayMs !== null) clock.delayMs = delayMs;
    clock.restart(0);
    let tIn = 0;
    for (let f = 1; f <= 90; f++) {
        const now = (f * 1000) / 60;
        for (; tIn <= now; tIn += 4) {
            if (delayMs === null) feed(tIn); // the base: every sample stamped at its own page time
            else clock.push(sticks(tIn, yawAtMs), tIn);
        }
        if (delayMs === null) runner.advanceTo(Math.round(now * 1000));
        else clock.advance(runner, now);
    }
    return { log, yawTick, state: Array.from(sim.s) };
}

describe('SimClock.delayMs: the control delay', () => {
    it('an input step reaches the model N ms later', () => {
        const base = flyClock(0, 500);
        expect(base.yawTick).toBe(500);
        for (const ms of [7, 30, 250]) expect(flyClock(ms, 500).yawTick).toBe(500 + ms);
    });

    it('0 is the base flight: the same log as each sample stamped at its own time', () => {
        const a = flyClock(0, 500), b = flyClock(null, 500);
        expect(a.log.count).toBeGreaterThan(100);
        expect(a.log.bytes()).toEqual(b.log.bytes());
        expect(a.state).toEqual(b.state);
    });
});

// ---------------------------------------------------------------- the real session

interface Drawn { tMs: number; pos: number[]; quat: number[] }

function recordingRenderer(out: Drawn[], clock: { t: number }): NonNullable<SessionOptions['renderer']> {
    const app = { on() { /* no frames */ }, off() { /* no frames */ } };
    const setPose = (x: number, y: number, z: number, qw: number, qx: number, qy: number, qz: number): void => { out.push({ tMs: clock.t, pos: [x, y, z], quat: [qw, qx, qy, qz] }); };
    return new Proxy({}, { get: (_t, k) => (k === 'app' ? app : k === 'then' ? undefined : k === 'setPose' ? setPose : () => undefined) }) as NonNullable<SessionOptions['renderer']>;
}

interface Flown { drawn: Drawn[]; truth: Map<number, Truth>; yawTick: number; firstTick: number }

/** A real FlightSession (lesson world, renderer recording every setPose) flown by page time: 250 Hz input, 60 Hz frames. */
async function flySession(lat: { videoMs: number; controlMs: number }, yawAtMs: number, frames = 75): Promise<Flown> {
    const clock = { t: 0 };
    vi.spyOn(performance, 'now').mockImplementation(() => clock.t);
    const drawn: Drawn[] = [];
    const lw = lessonWorldOf(getLesson('walls-hall'))!;
    const ses = await FlightSession.start({} as HTMLCanvasElement, { sceneId: lw.builtin.scene.id, world: lw.builtin, renderer: recordingRenderer(drawn, clock), crashOn: false, windSeed: 1 });
    open.push(ses);
    ses.setLatency(lat);
    ses.clock.restart(0);
    const r = ses.runner;
    const firstTick = r.sim.tick;
    const truth = new Map<number, Truth>();
    let yawTick = -1;
    const own = r.onStep;
    r.onStep = (sim) => {
        own?.(sim);
        const s = sim.s;
        truth.set(sim.tick, { pos: [s[S.px], s[S.py], s[S.pz]], quat: [s[S.qw], s[S.qx], s[S.qy], s[S.qz]] });
        if (yawTick < 0 && sim.ch[3] !== 0) yawTick = sim.tick;
    };
    drawn.length = 0;
    let tIn = 0;
    for (let f = 1; f <= frames; f++) {
        clock.t = (f * 1000) / 60;
        for (; tIn <= clock.t; tIn += 4) ses.input(sticks(tIn, yawAtMs), tIn);
        (ses as unknown as { frame(): void }).frame();
    }
    return { drawn, truth, yawTick, firstTick };
}

const open: FlightSession[] = [];

describe('FlightSession.setLatency: the view and the sticks', () => {
    afterEach(() => {
        for (const s of open.splice(0)) s.dispose();
        vi.restoreAllMocks();
    });

    it('0 and 0: the view is the live model, as before the setting existed', async () => {
        const f = await flySession({ videoMs: 0, controlMs: 0 }, 400);
        const last = f.drawn.at(-1)!;
        const tick = Math.floor(last.tMs);
        const t = f.truth.get(tick)!;
        expect(last.quat).toEqual(t.quat);
        expect(f.yawTick - f.firstTick).toBe(400);
    });

    it('video N ms: every frame shows the pose of N ms before, within one tick; the OSD with it', async () => {
        const f = await flySession({ videoMs: 44, controlMs: 0 }, 400);
        let checked = 0;
        for (const d of f.drawn) {
            const k = Math.floor(Math.min(d.tMs, f.firstTick + 1e9) - 44);
            if (k < f.firstTick + 1) continue;
            const a = f.truth.get(k)!, b = f.truth.get(k + 1) ?? a;
            const h = headingOf(d.quat), ha = headingOf(a.quat), hb = headingOf(b.quat);
            expect(h).toBeGreaterThanOrEqual(Math.min(ha, hb) - 1e-9);
            expect(h).toBeLessThanOrEqual(Math.max(ha, hb) + 1e-9);
            for (let i = 0; i < 3; i++) expect(Math.abs(d.pos[i] - a.pos[i])).toBeLessThanOrEqual(Math.abs(b.pos[i] - a.pos[i]) + 1e-12);
            checked++;
        }
        expect(checked).toBeGreaterThan(60);
        // the model itself is not delayed
        expect(f.yawTick - f.firstTick).toBe(400);
    });

    it('a yaw step at T turns the view at T + video + control, within one frame', async () => {
        const turnAt = (f: Flown): number => {
            const h0 = headingOf(f.drawn[0].quat);
            return f.drawn.find((d) => Math.abs(headingOf(d.quat) - h0) > 0.5)!.tMs;
        };
        const off = turnAt(await flySession({ videoMs: 0, controlMs: 0 }, 400, 90));
        for (const lat of [{ videoMs: 30, controlMs: 7 }, { videoMs: 100, controlMs: 40 }]) {
            const f = await flySession(lat, 400, 90);
            expect(f.yawTick - f.firstTick).toBe(400 + lat.controlMs);
            const shift = turnAt(f) - off;
            expect(Math.abs(shift - (lat.videoMs + lat.controlMs))).toBeLessThanOrEqual(1000 / 60 + 1);
        }
    });
});
