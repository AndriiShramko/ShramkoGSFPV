// Lane head-look (the owner's message 86): the goggles' head pose turns the FPV view. The pure part: the contract's signs,
// the limits, the fade in and back to centre, and the camera orientation the renderer gets.
import { describe, expect, it } from 'vitest';
import { gimbalQuat } from '../../../apps/fly/src/play/gimbal';
import {
    HEAD_FADE_IN_MS, HEAD_FADE_OUT_MS, HEAD_LIMIT_DEG, HEAD_STALE_MS, HeadLookFilter, headLookQuat, qmul, readHeadPose, rotate, withHeadRoll, wrapDeg
} from '../../../apps/fly/src/play/head-look';
import type { Quat4 } from '../../../apps/fly/src/play/head-look';

const FWD: [number, number, number] = [0, 0, -1];
const UP: [number, number, number] = [0, 1, 0];
const ID: Quat4 = [1, 0, 0, 0];
const close = (a: readonly number[], b: readonly number[], eps = 1e-9): void => {
    expect(a.length).toBe(b.length);
    a.forEach((v, i) => expect(Math.abs(v - b[i])).toBeLessThan(eps));
};
/** the renderer's own composition (render-pc setPose): body * rotX(uptilt) */
const rendererPose = (body: Quat4, uptiltDeg: number): Quat4 => {
    const h = (uptiltDeg * Math.PI) / 360;
    return qmul(body, [Math.cos(h), Math.sin(h), 0, 0]);
};
const yawBody = (deg: number): Quat4 => [Math.cos((-deg * Math.PI) / 360), 0, Math.sin((-deg * Math.PI) / 360), 0];

describe('the event detail (the contract)', () => {
    it('reads yaw, pitch, roll and t; roll may be missing', () => {
        expect(readHeadPose({ yaw: 10, pitch: -5, roll: 2, t: 1234.5 })).toEqual({ yawDeg: 10, pitchDeg: -5, rollDeg: 2, t: 1234.5 });
        expect(readHeadPose({ yaw: 10, pitch: -5 })).toEqual({ yawDeg: 10, pitchDeg: -5, rollDeg: 0, t: null });
    });
    it('refuses what is not the contract', () => {
        for (const d of [null, undefined, 5, 'x', {}, { yaw: 1 }, { yaw: '1', pitch: 0 }, { yaw: NaN, pitch: 0 }, { yaw: 1, pitch: Infinity }, { yaw: 1, pitch: 0, roll: 'a' }]) {
            expect(readHeadPose(d)).toBeNull();
        }
    });
    it('wraps and clamps to the limits', () => {
        expect(wrapDeg(359)).toBeCloseTo(-1, 9);
        expect(wrapDeg(-190)).toBeCloseTo(170, 9);
        expect(wrapDeg(180)).toBe(180);
        const p = readHeadPose({ yaw: 359, pitch: 170, roll: -200 })!;
        expect(p.yawDeg).toBeCloseTo(-1, 9);
        expect(p.pitchDeg).toBe(HEAD_LIMIT_DEG.pitchDeg);
        expect(p.rollDeg).toBeCloseTo(HEAD_LIMIT_DEG.rollDeg, 9); // -200 is +160: past the limit, held at +45
        expect(readHeadPose({ yaw: 150, pitch: 0 })!.yawDeg).toBe(HEAD_LIMIT_DEG.yawDeg);
        expect(readHeadPose({ yaw: -150, pitch: 0 })!.yawDeg).toBe(-HEAD_LIMIT_DEG.yawDeg);
    });
});

describe('the camera orientation', () => {
    it('a head at zero is exactly the drone camera with its uptilt', () => {
        const body = qmul(yawBody(37), [Math.cos(0.2), 0.1, 0, Math.sin(0.2) * 0.9]);
        const n = Math.hypot(...body);
        const b: Quat4 = [body[0] / n, body[1] / n, body[2] / n, body[3] / n];
        close(headLookQuat(b, 25, { yawDeg: 0, pitchDeg: 0, rollDeg: 0 }), rendererPose(b, 25), 1e-12);
    });
    it('yaw > 0 turns the view right, pitch > 0 up, roll > 0 leans the picture as the head leans right', () => {
        const right = rotate(headLookQuat(ID, 0, { yawDeg: 90, pitchDeg: 0, rollDeg: 0 }), FWD);
        close(right, [1, 0, 0], 1e-12); // the scene's +x is to the right of a view along -z
        const up = rotate(headLookQuat(ID, 0, { yawDeg: 0, pitchDeg: 30, rollDeg: 0 }), FWD);
        expect(up[1]).toBeCloseTo(0.5, 12);
        const lean = rotate(headLookQuat(ID, 0, { yawDeg: 0, pitchDeg: 0, rollDeg: 20 }), UP);
        expect(lean[0]).toBeGreaterThan(0.3); // the camera's up tips to the right, like the head's
        close(rotate(headLookQuat(ID, 0, { yawDeg: 0, pitchDeg: 0, rollDeg: 20 }), FWD), FWD, 1e-12); // roll never moves the aim
    });
    it('the head turns relative to the drone: yaw about the body, pitch on top of the uptilt', () => {
        const body = yawBody(90); // the drone faces +x
        const f = rotate(headLookQuat(body, 20, { yawDeg: -90, pitchDeg: 10, rollDeg: 0 }), FWD);
        // head 90 left of a drone facing +x looks along -z, raised by uptilt + pitch = 30 degrees
        close(f, [0, 0.5, -Math.sqrt(3) / 2], 1e-12);
    });
    it('the whole tilt stays inside 89 degrees: a 50 degree uptilt and a head 60 up never look past the vertical', () => {
        const f = rotate(headLookQuat(ID, 50, { yawDeg: 0, pitchDeg: 60, rollDeg: 0 }), FWD);
        expect(f[2]).toBeLessThan(0); // still forward of the vertical
        expect(Math.asin(f[1]) * 180 / Math.PI).toBeCloseTo(89, 9);
        const g = rotate(headLookQuat(ID, 0, { yawDeg: 0, pitchDeg: -60, rollDeg: 0 }), FWD);
        expect(Math.asin(g[1]) * 180 / Math.PI).toBeCloseTo(-60, 9);
    });
    it('the game scheme gimbal: the head adds to the aim; the roll is about the view axis', () => {
        const g = gimbalQuat({ yawDeg: 10 + 30, pitchDeg: -5 + 15 });
        const f = rotate(withHeadRoll(g, 12), FWD);
        close(f, rotate(g, FWD), 1e-12);
        const r = rotate(withHeadRoll(gimbalQuat({ yawDeg: 0, pitchDeg: 0 }), 12), UP);
        expect(r[0]).toBeGreaterThan(0.2);
    });
});

describe('the filter: follows at once, eases back to centre when the events stop or the switch turns off', () => {
    const P = { yawDeg: 40, pitchDeg: -20, rollDeg: 10 };
    const run = (f: HeadLookFilter, from: number, to: number, on: boolean, feed: boolean): ReturnType<HeadLookFilter['sample']>[] => {
        const out: ReturnType<HeadLookFilter['sample']>[] = [];
        for (let t = from; t <= to; t += 10) {
            if (feed) f.push(P, t);
            out.push(f.sample(t, on));
        }
        return out;
    };
    it('nothing before an event, and nothing with the switch off', () => {
        const f = new HeadLookFilter();
        expect(f.sample(0, true)).toBeNull();
        expect(run(new HeadLookFilter(), 0, 1000, false, true).every((v) => v === null)).toBe(true);
    });
    it('fades in over the fade-in time, then the pose itself, no lag', () => {
        const f = new HeadLookFilter();
        const out = run(f, 0, HEAD_FADE_IN_MS + 100, true, true);
        const mid = out[Math.round(HEAD_FADE_IN_MS / 20)]!;
        expect(Math.abs(mid.yawDeg)).toBeGreaterThan(0);
        expect(Math.abs(mid.yawDeg)).toBeLessThan(P.yawDeg);
        expect(out[out.length - 1]).toEqual(P);
        f.push({ yawDeg: -15, pitchDeg: 5, rollDeg: 0 }, HEAD_FADE_IN_MS + 110);
        expect(f.sample(HEAD_FADE_IN_MS + 111, true)).toEqual({ yawDeg: -15, pitchDeg: 5, rollDeg: 0 });
    });
    it('holds the last pose up to the stale time, then eases back to null', () => {
        const f = new HeadLookFilter();
        run(f, 0, 500, true, true);
        expect(f.tracking(500 + HEAD_STALE_MS)).toBe(true);
        expect(f.tracking(500 + HEAD_STALE_MS + 1)).toBe(false);
        const held = run(f, 510, 500 + HEAD_STALE_MS, true, false);
        expect(held.every((v) => v !== null && v.yawDeg === P.yawDeg)).toBe(true);
        const back = run(f, 510 + HEAD_STALE_MS, 500 + HEAD_STALE_MS + HEAD_FADE_OUT_MS + 50, true, false);
        const yaws = back.map((v) => v?.yawDeg ?? 0);
        for (let i = 1; i < yaws.length; i++) expect(yaws[i]).toBeLessThanOrEqual(yaws[i - 1]);
        expect(back[back.length - 1]).toBeNull();
        expect(f.share).toBe(0);
    });
    it('the switch turned off in flight eases back too, and on again eases in', () => {
        const f = new HeadLookFilter();
        run(f, 0, 500, true, true);
        const off = run(f, 510, 510 + HEAD_FADE_OUT_MS + 20, false, true);
        expect(off[0]!.yawDeg).toBeGreaterThan(P.yawDeg * 0.9);
        expect(off[off.length - 1]).toBeNull();
        const again = run(f, 1200, 1200 + HEAD_FADE_IN_MS + 20, true, true);
        expect(again[again.length - 1]).toEqual(P);
    });
    it('counts the rate over the last second', () => {
        const f = new HeadLookFilter();
        for (let t = 0; t < 2000; t += 10) f.push(P, t);
        expect(f.rate(1990)).toBe(101);
        expect(f.count).toBe(200);
        expect(f.rate(4000)).toBe(0);
    });
});
