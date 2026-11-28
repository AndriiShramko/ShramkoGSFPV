// Integration car 8 (train 5): the seams of w6-mode3 (stick modes 1 to 4) and w6-latency (the FPV link's delays).
// - the input path: a game controller's sticks in the pilot's stick mode (profileInMode, mapFrame), then the control
//   delay (SimClock.delayMs): Mode 3's right stick left/right is yaw and reaches the model controlMs late; the same
//   frames in Mode 2 are roll (control); a radio keeps its own channels in every mode;
// - the pilot's view against the sound mode: under a video delay the sound bridge's samples are the real craft's tick
//   for tick, while the view is the delayed one;
// - the cinema camera (cameraOverride) owns the camera: the delayed view draws nothing under it, and comes back after;
// - the course's gates: the lap timer is fed the real model (course.ts run.fromSim(runner.sim)); nothing outside the
//   session reads the delayed view.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { S, attitude } from '@gsfpv/sim-core';
import { mapFrame, profileInMode, sticksFollowMode } from '@gsfpv/input';
import type { AxisMap, Profile, StickMode } from '@gsfpv/input';
import { getLesson } from '../../../packages/sonic-fpv/src';
import type { FlightSample } from '../../../packages/sonic-fpv/src';
import { FlightSession } from '../../../apps/fly/src/session';
import type { SessionOptions } from '../../../apps/fly/src/session';
import { SonicBridge } from '../../../apps/fly/src/sonic/bridge';
import { lessonWorldOf } from '../../../apps/fly/src/sonic/lesson-world';

const ROOT = join(__dirname, '..', '..', '..');

const ax = (index: number, invert: boolean): AxisMap => ({ index, invert, center: 0, min: -1, max: 1 });
/** A standard gamepad (axes LX, LY, RX, RY; up reads -1) as the wizard found it with Mode 2 drawings. */
function pad(key = 'gp:Xbox Wireless Controller:4:17:standard'): Profile {
    return {
        version: 1, deviceKey: key, deviceName: 'pad', deadband: 0, created: '2026-11-28', arm: { kind: 'key' }, angleMode: null,
        axes: { yaw: ax(0, false), throttle: ax(1, true), roll: ax(2, false), pitch: ax(3, true) }
    };
}

const headingOf = (q: ArrayLike<number>): number => {
    const s = new Float64Array(S.qz + 1);
    s[S.qw] = q[0]; s[S.qx] = q[1]; s[S.qy] = q[2]; s[S.qz] = q[3];
    return attitude(s).yaw;
};

interface Drawn { tMs: number; quat: number[] }

function recordingRenderer(out: Drawn[], clock: { t: number }): NonNullable<SessionOptions['renderer']> {
    const app = { on() { /* no frames */ }, off() { /* no frames */ } };
    const setPose = (_x: number, _y: number, _z: number, qw: number, qx: number, qy: number, qz: number): void => { out.push({ tMs: clock.t, quat: [qw, qx, qy, qz] }); };
    return new Proxy({}, { get: (_t, k) => (k === 'app' ? app : k === 'then' ? undefined : k === 'setPose' ? setPose : () => undefined) }) as NonNullable<SessionOptions['renderer']>;
}

const open: FlightSession[] = [];

async function session(drawn: Drawn[], clock: { t: number }, lat: { videoMs: number; controlMs: number }): Promise<FlightSession> {
    vi.spyOn(performance, 'now').mockImplementation(() => clock.t);
    const lw = lessonWorldOf(getLesson('walls-hall'))!;
    const ses = await FlightSession.start({} as HTMLCanvasElement, { sceneId: lw.builtin.scene.id, world: lw.builtin, renderer: recordingRenderer(drawn, clock), crashOn: false, windSeed: 1 });
    open.push(ses);
    ses.setLatency(lat);
    ses.clock.restart(0);
    return ses;
}

const frameOf = (ses: FlightSession): void => (ses as unknown as { frame(): void }).frame();

/** AETR + arm + mode: arm low for 100 ms, throttle low for 300 ms, then a little throttle; yaw 0.6 from `yawAtMs` */
function sticks(tMs: number, yawAtMs: number): number[] {
    return [0, 0, tMs < 300 ? -1 : 0.3, tMs >= yawAtMs ? 0.6 : 0, tMs < 100 ? -1 : 1, -1, 0, 0];
}

afterEach(() => {
    for (const s of open.splice(0)) s.dispose();
    vi.restoreAllMocks();
});

describe('the input path: stick mode, then the control delay', () => {
    /** The pad's frames: everything centred, the right stick's horizontal axis (RX) pushed to 0.6 from `pushAtMs`. */
    async function flyPad(p: Profile, mode: StickMode, controlMs: number, pushAtMs: number): Promise<{ firstYaw: number; firstRoll: number; firstTick: number }> {
        const clock = { t: 0 };
        const ses = await session([], clock, { videoMs: 0, controlMs });
        const flown = profileInMode(p, mode);
        const r = ses.runner;
        const firstTick = r.sim.tick;
        let firstYaw = -1, firstRoll = -1;
        const own = r.onStep;
        r.onStep = (sim) => {
            own?.(sim);
            if (firstYaw < 0 && Math.abs(sim.ch[3]) > 0.1) firstYaw = sim.tick - firstTick;
            if (firstRoll < 0 && Math.abs(sim.ch[0]) > 0.1) firstRoll = sim.tick - firstTick;
        };
        const out = new Float32Array(8);
        let tIn = 0;
        for (let f = 1; f <= 60; f++) {
            clock.t = (f * 1000) / 60;
            for (; tIn <= clock.t; tIn += 4) {
                const raw = new Float32Array([0, 0, tIn >= pushAtMs ? 0.6 : 0, 0, 0, 0, 0, 0]);
                ses.input(Array.from(mapFrame(flown, { t: tIn, axes: raw, buttons: 0 }, out)), tIn);
            }
            frameOf(ses);
        }
        return { firstYaw, firstRoll, firstTick };
    }

    it('Mode 3: the right stick\'s left/right is yaw and reaches the model controlMs late; Mode 2 (control): the same push is roll', async () => {
        const m3 = await flyPad(pad(), 3, 30, 400);
        expect(m3.firstYaw).toBe(430);
        expect(m3.firstRoll).toBe(-1);
        const m3fast = await flyPad(pad(), 3, 0, 400);
        expect(m3fast.firstYaw).toBe(400);
        const m2 = await flyPad(pad(), 2, 30, 400);
        expect(m2.firstRoll).toBe(430);
        expect(m2.firstYaw).toBe(-1);
    });

    it('a radio (the simulated radio of accept-fly is a WebHID radio) keeps its own channels in every mode; only the delay applies', async () => {
        const radio = pad('hid:1209:4f54:Radiomaster TX16S:');
        expect(sticksFollowMode(radio)).toBe(false);
        for (const m of [1, 3, 4] as StickMode[]) expect(profileInMode(radio, m)).toBe(radio);
        const r3 = await flyPad(radio, 3, 30, 400);
        expect(r3.firstRoll).toBe(430); // the radio's channel 1 (roll by its own table) stays roll
        expect(r3.firstYaw).toBe(-1);
    });
});

describe('the pilot\'s view against the sound mode and the cinema camera', () => {
    it('under a video delay the sound bridge hears the real craft tick for tick; the view shows the delayed one', async () => {
        const clock = { t: 0 };
        const drawn: Drawn[] = [];
        const ses = await session(drawn, clock, { videoMs: 120, controlMs: 0 });
        const samples: FlightSample[] = [];
        const bridge = new SonicBridge({ sample: (s) => samples.push(s), event: () => undefined }, () => clock.t);
        bridge.start(ses);
        const truth = new Map<number, number[]>();
        const r = ses.runner;
        const own = r.onStep;
        r.onStep = (sim) => {
            own?.(sim);
            const s = sim.s;
            truth.set(sim.tick, [s[S.qw], s[S.qx], s[S.qy], s[S.qz]]);
        };
        let tIn = 0;
        drawn.length = 0;
        for (let f = 1; f <= 75; f++) {
            clock.t = (f * 1000) / 60;
            for (; tIn <= clock.t; tIn += 4) ses.input(sticks(tIn, 400), tIn);
            frameOf(ses);
            bridge.frame();
        }
        bridge.stop();
        expect(samples.length).toBeGreaterThan(60);
        for (const smp of samples) {
            const t = truth.get(smp.tick);
            if (!t) continue;
            expect(Array.from(smp.quat)).toEqual(t);
        }
        // in the turn: the view is the craft of 120 ms before (within a tick or two), the sound's is the craft of now
        const wrap = (d: number): number => ((((d + 540) % 360) + 360) % 360) - 180;
        const last = samples.at(-1)!;
        const view = drawn.at(-1)!;
        const then = truth.get(last.tick - 120)!;
        expect(Math.abs(wrap(headingOf(view.quat) - headingOf(then)))).toBeLessThan(3);
        expect(Math.abs(wrap(headingOf(last.quat) - headingOf(view.quat)))).toBeGreaterThan(10);
    });

    it('the cinema camera owns the camera: the delayed view draws nothing under it and comes back after it', async () => {
        const clock = { t: 0 };
        const drawn: Drawn[] = [];
        const ses = await session(drawn, clock, { videoMs: 120, controlMs: 0 });
        let tIn = 0;
        const run = (from: number, to: number): void => {
            for (let f = from; f <= to; f++) {
                clock.t = (f * 1000) / 60;
                for (; tIn <= clock.t; tIn += 4) ses.input(sticks(tIn, 400), tIn);
                frameOf(ses);
            }
        };
        run(1, 20);
        expect(drawn.length).toBeGreaterThan(0);
        drawn.length = 0;
        ses.cameraOverride = true;
        run(21, 40);
        expect(drawn.length).toBe(0);
        ses.cameraOverride = false;
        run(41, 50);
        expect(drawn.length).toBe(10);
        expect(ses.delayedPose(clock.t)).not.toBeNull();
    });
});

describe('the course\'s gates: passed by the real craft', () => {
    const files = (dir: string): string[] => readdirSync(dir).flatMap((n) => {
        const p = join(dir, n);
        return statSync(p).isDirectory() ? files(p) : /\.tsx?$/.test(n) ? [p] : [];
    });

    it('the lap timer is fed the real model; nothing outside the session reads the delayed view', () => {
        const course = readFileSync(join(ROOT, 'apps/fly/src/app/builtin/course.ts'), 'utf8');
        expect(course).toContain('run.fromSim(ctx.session.runner.sim)');
        const src = join(ROOT, 'apps/fly/src');
        const readers = files(src)
            .filter((p) => !p.includes(join('src', 'session')))
            .filter((p) => /\bdelayedPose\b|\bdelayedOsd\b|\blastDrawn\b/.test(readFileSync(p, 'utf8')));
        expect(readers).toEqual([]);
    });
});
