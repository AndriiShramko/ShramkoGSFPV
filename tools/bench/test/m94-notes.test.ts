// Lane m94-save, repairs 2 and 4: a scene note's time stands still while the pilot cannot see it (the course editor hides the notes),
// and the pause menu keeps the drone card's place, so a level pressed as the menu opens is the level pressed. NEG: on a9beefc0 the
// note is gone after its time whether it was seen or not, and neither rule is in the styles.
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addSceneNote } from '../../../apps/fly/src/app/scene-notes';

// the page's element maker reads the address as it loads; the strip here is a stand-in, so none is made
vi.mock('../../../apps/fly/src/ui/dom', () => ({ h: () => { throw new Error('no page'); } }));

const fly = resolve(__dirname, '../../../apps/fly/src');
const css = (...p: string[]): string => readFileSync(join(fly, ...p), 'utf8');

describe('a scene note', () => {
    beforeEach(() => { vi.useFakeTimers(); });
    afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

    it('counts only the time it is on the screen', () => {
        let shown = true;
        let there = true;
        vi.stubGlobal('window', globalThis);
        vi.stubGlobal('getComputedStyle', () => ({ visibility: 'visible' }));
        const box = { append() { /* none */ }, childElementCount: 1, remove() { /* none */ } };
        const ui = { querySelector: () => box } as unknown as HTMLElement;
        const note = { classList: { add() { /* none */ } }, getClientRects: () => (shown ? [1] : []), remove() { there = false; } } as unknown as HTMLElement;
        addSceneNote(ui, note, 10_000);
        vi.advanceTimersByTime(4_000);
        shown = false; // the course editor is open
        vi.advanceTimersByTime(60_000);
        expect(there).toBe(true);
        shown = true;
        vi.advanceTimersByTime(5_000);
        expect(there).toBe(true);
        vi.advanceTimersByTime(1_500);
        expect(there).toBe(false);
    });
});

it('the edit view hides the notes, the test flight shows them', () => {
    expect(css('course', 'editor', 'editor.css')).toMatch(/body:has\(\.course-editor:not\(\.ce-flying\)\) \.scene-notes \{ display: none; \}/);
});

it('the pause menu keeps the place of the drone card until it is drawn', () => {
    expect(css('ui', 'summary.css')).toMatch(/\.pause-menu \.d3-waits \{ min-height: \d+px; \}/);
    expect(css('app', 'builtin', 'drone.ts')).toMatch(/classList\.add\('d3-waits'\)[\s\S]*import\('\.\.\/\.\.\/drones3d'\)/);
});
