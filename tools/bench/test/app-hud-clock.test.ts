// The lap clock's text (apps/fly/src/course/hud-clock.ts): a dash before the first time, always m:ss.cc, the seconds
// roll over into minutes, hundredths are cut and never rounded up, and a negative time shows as zero.
import { describe, expect, it } from 'vitest';
import { lapClock } from '../../../apps/fly/src/course/hud-clock';

describe('lap clock', () => {
    it('no time yet is a dash', () => {
        expect(lapClock(null)).toBe('-');
    });

    it.each([
        [0, '0:00.00'],
        [9_050, '0:09.05'],
        [754_320, '12:34.32'],
    ])('%i ms is shown as m:ss.cc', (ms, text) => {
        expect(lapClock(ms)).toBe(text);
    });

    it('the last millisecond of a minute stays in it, the next one starts a new minute', () => {
        expect(lapClock(59_999)).toBe('0:59.99');
        expect(lapClock(60_000)).toBe('1:00.00');
    });

    it('hundredths are cut, not rounded', () => {
        expect(lapClock(1_239)).toBe('0:01.23');
        expect(lapClock(1_239)).toBe(lapClock(1_230));
    });

    it('a negative time shows as zero', () => {
        expect(lapClock(-1)).toBe('0:00.00');
        expect(lapClock(-61_000)).toBe('0:00.00');
    });
});
