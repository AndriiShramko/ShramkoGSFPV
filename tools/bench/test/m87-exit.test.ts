// Train 6, lane m87-exit (the owner's message 87 of 2026-12-20: "On the course editing page, in the top panel, I press
// Exit and it does not exit. Nothing, the panel just stays."). S1: the editor always closes, the top bar first, whatever
// throws after it; and the cause of R-0002's 20 errors "reading 'layers'" (the handles made in the drone card's app).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { closeInOrder } from '../../../apps/fly/src/course/editor/close';

const ROOT = join(__dirname, '../../..');
const read = (p: string): string => readFileSync(join(ROOT, p), 'utf8');
const COURSE = read('apps/fly/src/app/builtin/course.ts');
const VIEW = read('apps/fly/src/course/editor/view-mouse.ts');

/** closeEdit's body, from its line to the next function of the feature */
const closeEditBody = (): string => {
    const at = COURSE.indexOf('function closeEdit(quiet = false): void {');
    expect(at).toBeGreaterThan(0);
    return COURSE.slice(at, COURSE.indexOf('/** lane editor3 E2: a click took gate', at));
};

describe('m87-exit: the editor closes even when a step throws', () => {
    it('a throw in the middle (the view) leaves no top bar and every later step still runs', () => {
        const page = { topBar: true, panel: true, camera: 'editor', drafts: 'waiting' };
        const log = vi.fn();
        const failed = closeInOrder([
            { name: 'top bar', run: () => { page.topBar = false; } },
            { name: 'camera', run: () => { page.camera = 'flight'; } },
            { name: 'view', run: () => { throw new TypeError("Cannot read properties of null (reading 'layers')"); } },
            { name: 'panel', run: () => { page.panel = false; } },
            { name: 'drafts', run: () => { page.drafts = 'written'; } },
        ], log);
        expect(page).toEqual({ topBar: false, panel: false, camera: 'flight', drafts: 'written' });
        expect(failed).toEqual(['view']);
        expect(log).toHaveBeenCalledTimes(1);
        expect(log.mock.calls[0]?.[0]).toBe('view');
    });
    it('a log that throws does not stop the close; the default log is console.error (it reaches the report)', () => {
        let last = false;
        const failed = closeInOrder([
            { name: 'a', run: () => { throw new Error('a'); } },
            { name: 'b', run: () => { last = true; } },
        ], () => { throw new Error('log'); });
        expect(last).toBe(true);
        expect(failed).toEqual(['a']);
        const err = vi.spyOn(console, 'error').mockImplementation(() => undefined);
        closeInOrder([{ name: 'view', run: () => { throw new Error('x'); } }]);
        expect(err).toHaveBeenCalledTimes(1);
        expect(String(err.mock.calls[0]?.[0])).toContain("step 'view' failed");
        err.mockRestore();
    });
    it('closeEdit runs its parts through closeInOrder with the top bar first and the camera second', () => {
        const body = closeEditBody();
        const names = [...body.matchAll(/\{ name: '([^']+)', run:/g)].map((m) => m[1]);
        expect(names[0]).toBe('top bar');
        expect(names[1]).toBe('camera');
        for (const part of ['panel', 'gate bar', 'warnings bar', 'add chooser', 'drafts', 'parts', 'view', 'keys']) expect(names).toContain(part);
        // every destroy and dispose of the editor's things is inside a step: none of them can skip the others
        const outside = body.replace(/closeInOrder\(\[[\s\S]*?\]\);/g, '');
        expect(outside).not.toMatch(/\.destroy\(\)|\.dispose\(\)|bus\?\.emit/);
        // the editor's state is cleared after the steps, so the guard `!ed` never meets a half-closed editor
        expect(body.indexOf('ed = null;')).toBeGreaterThan(body.indexOf("name: 'view'"));
    });
});

describe('m87-exit: the editor handles live in the flight app (R-0002 "reading \'layers\'")', () => {
    it('the handles are made only while the flight app is the current one, else inside its own update (m92-start)', () => {
        // lane m92-start: made in the drone card's app they could not be destroyed after it either (R-20261221-0002, 0003)
        expect(VIEW).toMatch(/if \(AppBase\.getApplication\(\) === host\.app\) this\.makeHandles\(\);/);
        expect(VIEW).toMatch(/private onUpdate = \(dt: number\): void => \{\s*\n\s*\/\/[^\n]*\n\s*if \(this\.handles\.length === 0 && AppBase\.getApplication\(\) === this\.host\.app\) this\.makeHandlesLate\(\);/);
        expect(VIEW.match(/this\.makeHandles\(\);/g)?.length).toBe(2);
        expect(VIEW).not.toMatch(/the handles made in another app'/);
        // the late handles show the selected gate and keep the gizmos' canvas listeners before ours
        const remake = VIEW.slice(VIEW.indexOf('private makeHandlesLate(): void {'), VIEW.indexOf('    put(p: FlownPose | null'));
        expect(remake).toMatch(/removeEventListener\('pointermove', this\.onHoverMove\);\s*\n\s*this\.makeHandles\(\);\s*\n\s*this\.canvas\.addEventListener\('pointerdown', this\.onDown\);/);
        expect(remake).toMatch(/this\.put\(pose\);/);
        // the gizmos are made in one place only
        expect(VIEW.match(/new TranslateGizmo\(/g)?.length).toBe(1);
    });
});
