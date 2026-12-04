// Review of lane p-save-msg (report R-20261128-0003). The lane made the true 'This course is saved already ...' a plain line, and a
// plain line on the top bar went back to the standing hint after DONE_MS (3 s): a sentence of about twenty words with the next
// step is gone before it is read (the owner's rule: a message stays long enough to read). The repair: the say level 'note',
// the normal colour and no problem, but held on the top bar until the pilot's next action, like a refusal.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DONE_MS, LineHold } from '../../../apps/fly/src/course/editor/line-hold';

const ROOT = join(__dirname, '../../..');
const course = readFileSync(join(ROOT, 'apps/fly/src/app/builtin/course.ts'), 'utf8').replace(/^\s*\/\/.*$/gm, '');

describe('review of p-save-msg: the calm note stays long enough to read', () => {
    beforeEach(() => { vi.useFakeTimers(); });
    afterEach(() => { vi.useRealTimers(); });

    it('a calm note (not refused, stay) is not dropped by the timer and goes at the next action', () => {
        const seen: Array<[string | null, boolean]> = [];
        const hold = new LineHold((text, refused) => seen.push([text, refused]));
        hold.tell('This course is saved already', false, 1000, true);
        expect(seen).toEqual([['This course is saved already', false]]);
        vi.advanceTimersByTime(DONE_MS * 10);
        expect(seen).toHaveLength(1);
        expect(hold.held).toBe(true);
        hold.acted(1500);
        expect(seen.at(-1)).toEqual([null, false]);
    });

    it('what an edit did still goes back after DONE_MS (stay defaults to refused)', () => {
        const seen: Array<[string | null, boolean]> = [];
        const hold = new LineHold((text, refused) => seen.push([text, refused]));
        hold.tell('Moved', false, 0);
        vi.advanceTimersByTime(DONE_MS);
        expect(seen.at(-1)).toEqual([null, false]);
    });

    it("both saves say the true 'nothing changed' at the level 'note', and say holds a note on the top bar in the normal colour", () => {
        expect(course.match(/return say\(t\('course\.edit\.nothing'\), 'note'\);/g)).toHaveLength(2);
        expect(course).toMatch(/const fault = refused === true \|\| refused === 'key';/);
        expect(course).toMatch(/top\?\.tell\(text, fault, refused !== false\);/);
    });
});
