// Stick modes 1 to 4 on the on-screen sticks and in the setting (lane w6-mode3). For each mode a push of the
// left pad up and of the right pad up gives the function that mode puts there with + sign; Mode 2 is the
// pads of before (left throttle + yaw, right pitch + roll, the throttle staying where it is left).
import { describe, expect, it } from 'vitest';
import { STICK_MODES } from '@gsfpv/input';
import type { StickMode } from '@gsfpv/input';
import { TouchPads } from '../../../apps/fly/src/play/touch-map';
import { INPUT_DEFS } from '../../../packages/prefs/src/defs/input';

type Ch = [number, number, number, number];
/** roll, pitch, throttle, yaw after the finger pushed `side` to [x, y] (and, with `release`, let go). */
function push(mode: StickMode, side: 'L' | 'R', x: number, y: number, release = false, climb = false): Ch {
    const s = new TouchPads(mode);
    s.climb = climb;
    s.set(side, x, y);
    if (release) s.release(side);
    const ch = new Float32Array(8);
    s.write(ch);
    return [ch[0], ch[1], climb ? s.lift : ch[2], ch[3]];
}

describe('the setting', () => {
    it('input.stickMode offers 1 to 4 and stays 2 by default', () => {
        const d = INPUT_DEFS.find((x) => x.id === 'input.stickMode');
        expect(d && 'options' in d ? d.options : null).toEqual(['1', '2', '3', '4']);
        expect(d?.default).toBe('2');
    });
});

describe('on-screen sticks by the stick mode', () => {
    it('Mode 2 is the pads of before: left up = throttle, left right = yaw, right up = pitch, right right = roll', () => {
        expect(new TouchPads().mode).toBe(2);
        expect(push(2, 'L', 0, 1)).toEqual([0, 0, 1, 0]);
        expect(push(2, 'L', 0.5, -1)).toEqual([0, 0, -1, 0.5]);
        expect(push(2, 'R', 0.25, 1)).toEqual([0.25, 1, -1, 0]);
        // let go: the throttle stays, the spring axes go back
        expect(push(2, 'L', 0.5, 0.5, true)).toEqual([0, 0, 0.5, 0]);
        expect(push(2, 'R', 0.5, 0.5, true)).toEqual([0, 0, -1, 0]);
        // easy play's altitude help: the throttle stick's up/down springs back
        expect(push(2, 'L', 0, 0.5, false, true)).toEqual([0, 0, 0.5, 0]);
        expect(push(2, 'L', 0, 0.5, true, true)).toEqual([0, 0, 0, 0]);
    });

    const UP: Record<StickMode, { left: number; right: number; leftX: number; rightX: number }> = {
        // indices into roll, pitch, throttle, yaw
        1: { left: 1, right: 2, leftX: 3, rightX: 0 },
        2: { left: 2, right: 1, leftX: 3, rightX: 0 },
        3: { left: 1, right: 2, leftX: 0, rightX: 3 },
        4: { left: 2, right: 1, leftX: 0, rightX: 3 }
    };
    for (const m of STICK_MODES) {
        it(`Mode ${m}: each pad up and right gives its function with + sign; the throttle pad keeps its throttle`, () => {
            const expectOnly = (got: Ch, i: number): void => {
                const want: Ch = [0, 0, -1, 0];
                want[i] = 1;
                expect(got).toEqual(want);
            };
            expectOnly(push(m, 'L', 0, 1), UP[m].left);
            expectOnly(push(m, 'R', 0, 1), UP[m].right);
            const thr = new TouchPads(m).throttleSide();
            const restY = (side: 'L' | 'R'): number => (side === thr ? -1 : 0); // the throttle at the bottom, the pitch centred
            expectOnly(push(m, 'L', 1, restY('L')), UP[m].leftX);
            expectOnly(push(m, 'R', 1, restY('R')), UP[m].rightX);
            expect(thr).toBe(UP[m].left === 2 ? 'L' : 'R');
            expect(push(m, thr, 0, 0.5, true)[2]).toBe(0.5);
            expect(push(m, thr === 'L' ? 'R' : 'L', 0, 0.5, true)).toEqual([0, 0, -1, 0]);
        });
    }
});
