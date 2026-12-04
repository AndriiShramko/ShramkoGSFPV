// Lane fix-mouse2: the judging helpers of the fix-sonic-mouse probe. A craft pinned on the ground at the spawn is not "flying" and its
// row is flown again; a craft that flew and did not follow the mouse is a FAIL; a row that never lifts is a FAIL with its reason.
import { describe, expect, it } from 'vitest';
// @ts-expect-error plain .mjs helper, no types
import { MAX_RETRIES, attemptKind, crashIndex, crashedBetween, isFlying, openCards, rowVerdict } from '../scripts/fix-sonic-mouse-judge.mjs';

const air = { armed: true, crashed: false, paused: false, cards: ['walls-panel'], groundM: 2.4, pos: [0.7, 4.0, 0.7], crashes: 0, respawns: 0 };
const ground = { ...air, groundM: 0.02, pos: [0.7, 1.88, 0.7] };

describe('fix-sonic-mouse judge', () => {
    it('the flying state: armed, not crashed, in the air over the ground and over the start', () => {
        expect(isFlying(air, 1.58)).toBe(true);
        expect(isFlying(ground, 1.58)).toBe(false);
        expect(isFlying({ ...air, armed: false })).toBe(false);
        expect(isFlying({ ...air, crashed: true })).toBe(false);
        expect(isFlying({ ...air, paused: true })).toBe(false);
        expect(isFlying({ ...air, cards: ['walls-panel', 'crash-card'] })).toBe(false);
        expect(isFlying({ ...air, groundM: null })).toBe(false); // no reading and no start height: nothing proves it
        expect(isFlying({ ...air, groundM: null, pos: [0.7, 52, 0.7] }, 1.58)).toBe(true); // no ground in range below, climbed
        expect(isFlying(null)).toBe(false);
    });

    it('the walls panel is not a card that holds the game', () => {
        expect(openCards({ cards: ['walls-panel'] })).toEqual([]);
        expect(openCards({ cards: ['walls-panel', 'x'] })).toEqual(['x']);
    });

    it('a spawn under the floor reads a long way to the ground: not flying unless the craft climbed', () => {
        const spawn = { ...air, groundM: 1.75, pos: [0.7, 1.58, 0.7] };
        expect(isFlying(spawn, 1.58)).toBe(false);
        expect(isFlying(spawn)).toBe(true); // with no start height the ground reading alone is all there is: the probe always passes y0
    });

    it('a crash or a respawn between two samples is told by the flag or the counts', () => {
        expect(crashedBetween(air, air)).toBe(false);
        expect(crashedBetween(air, { ...air, crashed: true })).toBe(true);
        expect(crashedBetween(air, { ...air, crashes: 1 })).toBe(true);
        expect(crashedBetween(air, { ...air, respawns: 1 })).toBe(true);
    });

    it('an attempt: not flying, crashed, or measured', () => {
        expect(attemptKind(ground, [ground], 1.58)).toBe('not-flying');
        expect(attemptKind(air, [air, { ...air, crashes: 1 }], 1.58)).toBe('crashed');
        expect(attemptKind(air, [air, air], 1.58)).toBe('measure');
    });

    it('a free flight that missed the mouse and then crashed is judged, not flown again (review of fix-mouse2)', () => {
        const crash = { ...air, crashes: 1 };
        expect(attemptKind(air, [air, air, crash], 1.58, -1)).toBe('measure'); // free for 2 samples, never reached the turn
        expect(attemptKind(air, [air, air, crash], 1.58, 5)).toBe('measure'); // reached only after the crash: the scan's doing, not the mouse's
        expect(attemptKind(air, [air, air, crash], 1.58, 0)).toBe('crashed'); // followed, then crashed: flown again
        expect(attemptKind(air, [crash, crash], 1.58, -1)).toBe('crashed'); // crashed at once: nothing to judge, flown again
        expect(crashIndex(air, [air, air, crash])).toBe(2);
    });

    it('the verdict: a flying craft that does not follow the mouse FAILs, a row that never lifted FAILs with its reason', () => {
        expect(rowVerdict('measure', true)).toEqual({ verdict: 'PASS', reason: null });
        expect(rowVerdict('measure', false)).toEqual({ verdict: 'FAIL', reason: 'flying-no-follow' });
        expect(rowVerdict('not-flying', false)).toEqual({ verdict: 'FAIL', reason: 'never-flying' });
        expect(rowVerdict('crashed', true)).toEqual({ verdict: 'FAIL', reason: 'crashed-every-attempt' });
        expect(MAX_RETRIES).toBe(2);
    });
});
