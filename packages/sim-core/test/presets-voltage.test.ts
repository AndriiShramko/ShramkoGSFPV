// Full throttle on every preset: the pack's voltage sags, settles and stays a real voltage. The model takes each
// step's current from the last step's voltage (sim.ts), so a preset whose sag at full throttle is too large for its
// loaded voltage swings from step to step instead of settling: the thrust, the HUD's volts and the motor sound with it.
import { describe, expect, it } from 'vitest';
import { S, compileParams } from '../src/index';
import type { PresetJson } from '../src/index';
import { PRESET_IDS, hovering, preset } from './model-helpers';

/** The lowest voltage per cell and the largest change within one step (V), over 3 s of full throttle from a hover. */
function fullThrottle(p: PresetJson): { low: number; step: number } {
    const sp = compileParams(p, {});
    const { sim, ch } = hovering(sp, 'angle');
    ch[2] = 1; sim.setChannels(ch);
    let low = Infinity, step = 0, prev = sim.s[S.volt];
    for (let i = 0; i < 3000; i++) {
        sim.step();
        const v = sim.s[S.volt];
        low = Math.min(low, v / sp.cells);
        step = Math.max(step, Math.abs(v - prev));
        prev = v;
    }
    return { low, step };
}

const steady = (r: { low: number; step: number }): boolean => r.low > 2.5 && r.step < 0.5;

describe('pack voltage at full throttle', () => {
    it.each([...PRESET_IDS])('%s: sags, settles, never below 2.5 V per cell', (id) => {
        const r = fullThrottle(preset(id));
        expect(steady(r), JSON.stringify(r)).toBe(true);
    });

    it('control: the 7-inch quad with 0.01 ohm per cell and the torque it was first sent with swings below zero volts', () => {
        const p = preset('chimera7prov2-6s');
        p.fields.pack_resistance_per_cell_ohm.value = 0.01;
        p.fields.motor_kappa_m.value = 0.015;
        const r = fullThrottle(p);
        expect(steady(r)).toBe(false);
        expect(r.low).toBeLessThan(0);
    });
});
