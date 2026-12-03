// Lane p-save-msg (train 5, car 12), report R-20261128-0003: "TypeError: Cannot read properties of undefined (reading
// 'startsWith')" in the course editor, 4 s before the owner's Save. The release 737cbf3e (main-CnsW3G7E.js 17923:79163) was
// play.ts's first-flight reminder: `e.code.startsWith('Shift')` on every window keydown. Chrome sends a plain Event named
// 'keydown' with no `code` when a suggestion of its own is picked in a text field (the editor's course name, the pilot's
// name), so the listener threw. The test calls the same path with that event.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { upDownPressed } from '../../../apps/fly/src/ui/controls-card-logic';

const play = readFileSync(join(__dirname, '../../../apps/fly/src/app/builtin/play.ts'), 'utf8');

describe('p-save-msg Q1/Q2: the first-flight reminder hears a keydown without a code', () => {
    it('a keydown with no code (Chrome picks a suggestion) is no press and never throws', () => {
        const e = new Event('keydown');
        expect(() => upDownPressed(e as unknown as KeyboardEvent)).not.toThrow();
        expect(upDownPressed(e as unknown as KeyboardEvent)).toBe(false);
        expect(upDownPressed({})).toBe(false);
        expect(upDownPressed({ code: undefined })).toBe(false);
        expect(upDownPressed({ code: null })).toBe(false);
    });
    it('a new Space or Shift is a press; a repeat or another key is not', () => {
        expect(upDownPressed({ code: 'Space', repeat: false })).toBe(true);
        expect(upDownPressed({ code: 'ShiftLeft' })).toBe(true);
        expect(upDownPressed({ code: 'ShiftRight' })).toBe(true);
        expect(upDownPressed({ code: 'Space', repeat: true })).toBe(false);
        expect(upDownPressed({ code: 'KeyA' })).toBe(false);
        expect(upDownPressed({ code: '' })).toBe(false);
    });
    it('play.ts listens through it: no `.code.startsWith` left on a raw event', () => {
        const at = play.indexOf('const onKeyUsed = ');
        expect(at).toBeGreaterThan(0);
        const line = play.slice(at, play.indexOf('\n', at));
        expect(line).toMatch(/upDownPressed\(e\)/);
        expect(play).not.toMatch(/\be\.code\.startsWith\(/);
    });
});
