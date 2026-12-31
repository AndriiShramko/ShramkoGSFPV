// The 7-inch long-range quad (docs/research/chimera7-pro-v2.md): iFlight Chimera7 Pro V2 class, 6S. It flies as
// its numbers say, between the 5-inch freestyle quad and the cinelifter. Every check has a negative control that
// must fail the same predicate. The helpers are those of model-drones-v08.test.ts.

import { describe, expect, it } from 'vitest';
import { MODE_CHANNEL, S, Sim, WAKE_HI, WAKE_LO, WAKE_PEAK, compileParams, hoverSolve, inducedVelocity, setpointRate, wakeIntensity, wakeRotorNoise } from '../src/index';
import type { ParamOverrides, SimParams } from '../src/index';
import { PRESET_IDS, pitch, preset, roll, tracer } from './model-helpers';

const LR = 'chimera7prov2-6s', FREE = 'nazgulf5v3-6s', CINE = 'taurusx8-komodo-6s';
const R2D = 180 / Math.PI;
const p = (id: string, o: ParamOverrides = {}): SimParams => compileParams(preset(id), o);
const field = (id: string, k: string): number => preset(id).fields[k].value as number;

/** Armed and hovering at (0, y, 0) in `mode` with the hover stick for `ms`. */
function hover(sp: SimParams, mode: 'acro' | 'angle', ms = 1500, y = 200): { sim: Sim; ch: number[]; stick: number } {
    const sim = new Sim(sp, null);
    sim.reset(0, y, 0, 0);
    const stick = hoverSolve(sp, 1).stick;
    const ch = [0, 0, -1, 0, -1, MODE_CHANNEL[mode], 0, 0];
    sim.setChannels(ch); sim.step();
    ch[4] = 1; sim.setChannels(ch); sim.step();
    if (!sim.armed) throw new Error('did not arm');
    ch[2] = stick * 2 - 1; sim.setChannels(ch);
    for (let i = 0; i < ms; i++) sim.step();
    return { sim, ch, stick };
}

/** Vertical speed after 8 s of full throttle from a hover, self-levelling, m/s. */
function climb(sp: SimParams): number {
    const { sim, ch } = hover(sp, 'angle');
    ch[2] = 1; sim.setChannels(ch);
    for (let i = 0; i < 8000; i++) sim.step();
    return sim.s[S.vy];
}

/** Level top speed, km/h: full throttle at the tilt where thrust just carries the weight (acos 1/TWR), 20 s. */
function topSpeedKmh(id: string, o: ParamOverrides = {}): number {
    const tilt = Math.acos(1 / p(id, o).twr) * R2D;
    const { sim, ch } = hover(p(id, { ...o, level: { limitDeg: tilt } }), 'angle');
    ch[1] = 1; ch[2] = 1; sim.setChannels(ch);
    for (let i = 0; i < 20000; i++) sim.step();
    return Math.sqrt(sim.s[S.vx] ** 2 + sim.s[S.vz] ** 2) * 3.6;
}

/** Acro roll response to a full stick, instant or with a thumb ramp: t63 (ms), overshoot (%), crossings of +-2 %. */
function rollStep(sp: SimParams, rampMs = 0): { t63: number; over: number; cross: number } {
    const { sim, ch } = hover(sp, 'acro');
    const target = setpointRate(sp.rates.type, 1, sp.rates.roll, sp.rates.rateLimit);
    const tr: number[] = [];
    let t63 = -1, t90 = -1, peak = 0;
    for (let i = 0; i < 900; i++) {
        ch[0] = rampMs > 0 ? Math.min(1, (i + 1) / rampMs) : 1;
        sim.setChannels(ch);
        sim.step();
        const r = -sim.s[S.wz] * R2D;
        tr.push(r);
        if (t63 < 0 && r >= 0.63 * target) t63 = i + 1;
        if (t90 < 0 && r >= 0.9 * target) t90 = i + 1;
        if (r > peak) peak = r;
    }
    let cross = 0, side = 0;
    for (let i = Math.max(0, t90); i < tr.length; i++) {
        const e = tr[i] - target;
        const sgn = e > 0.02 * target ? 1 : e < -0.02 * target ? -1 : 0;
        if (sgn !== 0 && side !== 0 && sgn !== side) cross++;
        if (sgn !== 0) side = sgn;
    }
    return { t63, over: (peak / target - 1) * 100, cross };
}

/**
 * Angle mode (everyone's default) on one axis (0 roll, 1 pitch): from a hover, the full stick with a thumb ramp
 * (`rampMs`), held 1.5 s, then released for 2.5 s. Peak tilt and its overshoot of the angle limit (%), crossings
 * of the limit +-2 % once near it, and how far (deg) the craft swings past level after the release.
 */
function angleStep(sp: SimParams, axis: 0 | 1, rampMs = 80): { peak: number; over: number; cross: number; pastLevel: number } {
    const { sim, ch } = hover(sp, 'angle');
    const tilt = (): number => (axis === 0 ? roll(sim) : pitch(sim));
    const lim = sp.level.limitDeg;
    let peak = 0, cross = 0, side = 0, held = 0;
    for (let i = 0; i < 1500; i++) {
        ch[axis] = Math.min(1, (i + 1) / rampMs);
        sim.setChannels(ch);
        sim.step();
        const a = Math.abs(tilt());
        if (a > peak) peak = a;
        const e = a - lim;
        const sgn = e > 0.02 * lim ? 1 : e < -0.02 * lim ? -1 : 0;
        if (a > 0.9 * lim) {
            if (sgn !== 0 && side !== 0 && sgn !== side) cross++;
            if (sgn !== 0) side = sgn;
        }
        held = tilt();
    }
    let pastLevel = 0;
    ch[axis] = 0;
    sim.setChannels(ch);
    for (let i = 0; i < 2500; i++) {
        sim.step();
        const back = -Math.sign(held) * tilt(); // > 0: on the other side of level
        if (back > pastLevel) pastLevel = back;
    }
    return { peak, over: (peak / lim - 1) * 100, cross, pastLevel };
}

/**
 * Prop wash's classic case: hover, motors to idle for `dropMs` (the craft falls), then the stick at `catchX` x
 * the hover stick (1.3: catch it gently, which keeps it sinking through its wake). Height lost after the catch,
 * the peak wash intensity, and a hash of the whole state trace.
 */
function dropAndCatch(sp: SimParams, dropMs = 2000, catchX = 1.3): { lost: number; peakWash: number; hash: string; rmsRate: number } {
    const { sim, ch, stick } = hover(sp, 'angle');
    const t = tracer(sim);
    ch[2] = -1; sim.setChannels(ch);
    for (let i = 0; i < dropMs; i++) t.step();
    const y0 = sim.s[S.py];
    ch[2] = Math.min(1, stick * catchX) * 2 - 1; sim.setChannels(ch);
    let yMin = y0, peakWash = 0, rr = 0, n = 0;
    for (let i = 0; i < 4000; i++) {
        t.step();
        if (sim.s[S.py] < yMin) yMin = sim.s[S.py];
        if (sim.washNow > peakWash) peakWash = sim.washNow;
        if (sim.washNow > 0.05) { rr += sim.s[S.wz] ** 2 + sim.s[S.wx] ** 2; n++; }
    }
    return { lost: y0 - yMin, peakWash, hash: t.hex(), rmsRate: n ? Math.sqrt(rr / n) * R2D : 0 };
}

describe('7-inch long-range preset: the published numbers add up', () => {
    it('all-up weight is iFlight\'s dry weight + the 8000 mAh pack, within 1 g', () => {
        const sum = field(LR, 'dry_mass_g') + field(LR, 'battery_mass_g');
        expect(Math.abs(sum - field(LR, 'auw_g'))).toBeLessThanOrEqual(1);
        expect(field(LR, 'auw_g')).toBe(1621);
        // control: the dry weight alone is not the take-off weight
        expect(Math.abs(field(LR, 'dry_mass_g') - field(LR, 'auw_g'))).toBeGreaterThan(1);
    });

    it('the model makes exactly the preset\'s TWR, between the cinelifter and the 5-inch freestyle quad', () => {
        const twr = (id: string) => (4 * p(id).tmaxMotorNom) / (p(id).mass * 9.81);
        expect(twr(LR)).toBeCloseTo(5.2, 9);
        expect(twr(LR)).toBeGreaterThan(twr(CINE));
        expect(twr(LR)).toBeLessThan(twr(FREE));
        // control: an override reaches the same number (the check reads the model, not the file)
        expect((4 * p(LR, { twr: 4 }).tmaxMotorNom) / (p(LR).mass * 9.81)).toBeCloseTo(4, 9);
    });

    it('the prop names its blades and the wheelbase fits the 7.5-inch props with clearance', () => {
        expect(/(\d+)\s*-?\s*blade/i.test(String(preset(LR).fields.prop.value))).toBe(true);
        // adjacent motors of a symmetric X sit wheelbase / sqrt 2 apart; the props must not touch
        const gap = (id: string) => field(id, 'wheelbase_mm') / Math.SQRT2 - field(id, 'prop_diameter_mm');
        expect(gap(LR)).toBeGreaterThan(0);
        // control: the same props on the 5-inch frame would overlap
        expect(field(FREE, 'wheelbase_mm') / Math.SQRT2 - field(LR, 'prop_diameter_mm')).toBeLessThan(0);
    });
});

describe('7-inch long-range preset flies between the 5-inch quad and the cinelifter', () => {
    it('hover: 12-28 % throttle (fresh pack), below the cinelifter\'s 35-55 % band', () => {
        const t = hoverSolve(p(LR), 1).throttle;
        expect(t).toBeGreaterThan(0.12);
        expect(t).toBeLessThan(0.28);
        // control: the cinelifter does not hover in this band
        expect(hoverSolve(p(CINE), 1).throttle).toBeGreaterThan(0.28);
    });

    it('hover time on 85 % of the 8000 mAh pack: 30-50 min (bench estimate about 34, model about 45)', () => {
        const minutes = (id: string) => {
            const { sim } = hover(p(id), 'angle', 3000);
            return ((0.85 * field(id, 'battery_capacity_mah')) / 1000 / sim.s[S.amps]) * 60;
        };
        const lr = minutes(LR);
        expect(lr).toBeGreaterThan(30);
        expect(lr).toBeLessThan(50);
        // control: the 5-inch quad on its 1480 mAh pack is far below the band
        expect(minutes(FREE)).toBeLessThan(30);
    });

    it('climb after 8 s of full throttle: 25-40 m/s, below the 5-inch quad, above the cinelifter', () => {
        const lr = climb(p(LR));
        expect(lr).toBeGreaterThan(25);
        expect(lr).toBeLessThan(40);
        expect(lr).toBeLessThan(climb(p(FREE)));
        expect(lr).toBeGreaterThan(climb(p(CINE)));
    });

    it('top speed 110-145 km/h; control: with a third of the drag area it runs far faster', () => {
        const v = topSpeedKmh(LR);
        expect(v).toBeGreaterThan(110);
        expect(v).toBeLessThan(145);
        expect(topSpeedKmh(LR, { cdaScale: 1 / 3 })).toBeGreaterThan(145);
    });

    it('acro roll step with Betaflight\'s default PID: under 5 % overshoot, no ringing (instant and 80 ms thumb)', () => {
        for (const ramp of [0, 80]) {
            const r = rollStep(p(LR), ramp);
            expect(r.over, `ramp ${ramp}`).toBeLessThan(5);
            expect(r.cross, `ramp ${ramp}`).toBe(0);
        }
        // control: a doubled motor lag on the same tune is slower to reach 63 %
        expect(rollStep(p(LR, { tauMs: 2 * field(LR, 'motor_tau_ms') })).t63).toBeGreaterThan(rollStep(p(LR)).t63);
    });

    // The predicate of model-drones-v08.test.ts (review R4): overshoot < 5 %, no crossing of the limit +-2 %, < 1 deg past level.
    const clean = (r: ReturnType<typeof angleStep>) => r.over < 5 && r.cross === 0 && r.pastLevel < 1;

    it('angle mode: full stick stops at the 60 deg limit and returns to level without swinging past it, on roll and pitch', () => {
        for (const axis of [0, 1] as const) {
            const r = angleStep(p(LR), axis);
            expect(clean(r), `axis ${axis}: ${JSON.stringify(r)}`).toBe(true);
            expect(r.peak).toBeGreaterThan(0.95 * p(LR).level.limitDeg);
        }
        // a fast and a slow thumb on roll, as for the cinelifter
        for (const ramp of [1, 200]) expect(clean(angleStep(p(LR), 0, ramp)), `ramp ${ramp}`).toBe(true);
        // control: the cinelifter at Betaflight's default angle feed-forward fails the same predicate
        expect(clean(angleStep(p(CINE, { level: { ffGain: 0.5 } }), 0))).toBe(false);
    });
});
