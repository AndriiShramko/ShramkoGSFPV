// Integration car 21 (train 7, the owner's message 93): the seams joined by hand when m92-gen, m93-fix and m94-save met in
// app/builtin/course.ts. The page's own functions are cut out of the source and run here with the real CoursePress and link code,
// so a change of their text that keeps the behaviour keeps the tests.
// - flyAndBuild (m92-gen's press that flies the drone to a place with room) is a making from the press on (m93-fix, M3): an
//   Escape before the respawn's tick ends it, and nothing is built later.
// - the address of a generated course says where it was laid after a change of the scene's size; a saved course's id never does.
// - m92-log's trail looks at the drone four times a second, also while a scene loads and there is none (m92-gen's making ended by a
//   scene change met it: an error in the page at every look).
// The browser half: m93-fix-accept.mjs, m92-gen-accept.mjs, m94-save-accept.mjs and the path walker (explore-paths.ts).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CoursePress, laidFrame, sameLaid } from '../../../apps/fly/src/course/anchor';
import { withCourse } from '../../../apps/fly/src/course/link';
import { courseOfFlight } from '../../../apps/fly/src/share/flight-link';

const COURSE = readFileSync(join(__dirname, '../../../apps/fly/src/app/builtin/course.ts'), 'utf8').replace(/\r\n/g, '\n');

/** The arrow function `const <name> = ...` of course.ts, with the names it uses given by `scope`. */
function cut<F>(name: string, scope: Record<string, unknown>): F {
    const file = ts.createSourceFile('course.ts', COURSE, ts.ScriptTarget.ES2022, true);
    let found: ts.Expression | undefined;
    const walk = (n: ts.Node): void => {
        if (ts.isVariableDeclaration(n) && n.name.getText(file) === name && n.initializer && ts.isArrowFunction(n.initializer)) found = n.initializer;
        else ts.forEachChild(n, walk);
    };
    walk(file);
    if (!found) throw new Error(`course.ts has no function ${name}`);
    const js = ts.transpileModule(`export const f = ${found.getText(file)};`, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 } }).outputText;
    return new Function(...Object.keys(scope), js.replace('export const f =', 'return'))(...Object.values(scope)) as F;
}

describe('m92-gen x m93-fix: the press that flies the drone to a place with room and builds there', () => {
    beforeEach(() => { vi.useFakeTimers(); });
    afterEach(() => { vi.useRealTimers(); });

    function setup() {
        const presses = new CoursePress({ pause: () => undefined, resume: () => undefined });
        const built: number[] = [];
        const placed: unknown[] = [];
        const fly = cut<(p: readonly [number, number, number]) => void>('flyAndBuild', {
            presses,
            ctx: { session: { placeAtStart: (x: unknown) => { placed.push(x); } } },
            window: { setTimeout: (f: () => void, ms: number) => setTimeout(f, ms) },
            makeHere: (seed: number) => { built.push(seed); },
            randomSeed: () => 7
        });
        return { presses, built, placed, fly };
    }

    it('flies there at once and builds after the respawn', () => {
        const { presses, built, placed, fly } = setup();
        fly([1, 2, 3]);
        expect(placed).toEqual([{ pos: [1, 2, 3], yawDeg: 0 }]);
        expect(presses.making).toBe(true); // Escape's first question (escape.add('making'))
        expect(built).toEqual([]);
        vi.runAllTimers();
        expect(built).toEqual([7]);
    });

    it('an Escape before the respawn ends it: nothing is built later, the next press builds once', () => {
        const { presses, built, fly } = setup();
        fly([1, 2, 3]);
        vi.advanceTimersByTime(100);
        presses.cancel();
        expect(presses.making).toBe(false);
        vi.runAllTimers();
        expect(built).toEqual([]);
        fly([4, 5, 6]);
        vi.runAllTimers();
        expect(built).toEqual([7]);
    });

    it('Escape asks presses.making, and with no job yet the cancel is the waiting one', () => {
        const calls: string[] = [];
        const cancelBuild = cut<() => void>('cancelBuild', {
            checking: null, busy: false, presses: { making: true }, cancelWait: () => { calls.push('wait'); },
            disarm: () => { calls.push('disarm'); }
        });
        cancelBuild();
        expect(calls).toEqual(['wait']);
        expect(COURSE).toMatch(/escape\.add\('making', \(\) => \{\n\s+if \(!presses\.making && busyWith\(\) !== 'make'\) return false;/);
    });
});

describe('m93-fix x m94-save: a course after a change of the scene\'s size', () => {
    const LAID = [1, 0, 0, 0] as const;
    const LARGER = [1.25, 0, -1, 0] as const;
    const track = { id: 'c-1', version: 1, transform: [...LAID] };
    const HREF = 'http://localhost/en/?scene=d752c7bd';

    function setup(now: readonly number[], href = HREF) {
        const page = { href };
        const resized = cut<(t: unknown) => boolean>('resized', { laidFrame, sameLaid, flownTransform: () => now });
        const name = cut<(id: string | null, t: unknown) => void>('nameInAddress', {
            history: { state: null, replaceState: (_s: unknown, _t: string, h: string) => { page.href = h; } },
            location: page, withCourse, resized, laidFrame
        });
        return { page, resized, name, query: () => new URL(page.href).search };
    }

    it('one question for both lanes: another size, or another place, is another placement', () => {
        expect(setup(LAID).resized(track)).toBe(false);
        expect(setup(LARGER).resized(track)).toBe(true);
        expect(setup(LARGER).resized({ id: 'old' })).toBe(false); // a course that does not say where it was laid
    });

    it('a generated course says where it was laid, and its link carries the course itself; back at its size, the recipe alone', () => {
        const recipe = 'g5.d752c7bd.1';
        const flown = (resized: boolean) => ({ source: 'generated' as const, track, saved: null, shareTrack: () => track, resized: () => resized });
        const large = setup(LARGER);
        large.name(recipe, track);
        expect(new URL(large.page.href).searchParams.get('laid')).toBe('1,0,0,0');
        expect(courseOfFlight(flown(true), large.query())).toEqual({ kind: 'unsaved', track });
        const back = setup(LAID, large.page.href);
        back.name(recipe, track);
        expect(new URL(back.page.href).searchParams.has('laid')).toBe(false);
        expect(new URL(back.page.href).searchParams.get('course')).toBe(recipe);
    });

    it('once saved it is named by its id, without the word about the size, and shared by that id', () => {
        const large = setup(LARGER);
        large.name('g5.d752c7bd.1', track);
        const saved = withCourse(large.page.href, 'abc123.v1');
        expect(new URL(saved).searchParams.has('laid')).toBe(false);
        expect(courseOfFlight({ source: 'generated', track, saved: 'abc123', resized: () => true }, new URL(saved).search)).toEqual({ kind: 'served', id: 'abc123', version: 1 });
        // the save writes exactly this address when no recipe lays the course again here
        expect(COURSE).toMatch(/if \(hook\.link === null \|\| resized\(tr\)\) history\.replaceState\(history\.state, '', withCourse\(location\.href, `\$\{r\.id\}\.v\$\{r\.version\}`\)\);/);
        // and a proof on new walls names the size only for a recipe, never for a saved course's id
        expect(COURSE).toMatch(/why\.source === 'generated' && id !== null && servedOfLink\(liveSearch\(\)\) === null\) nameInAddress\(id, tr\);/);
    });
});

describe('m92-log x a scene change: the trail while a scene loads', () => {
    it('keeps no pose and throws nothing without a flight; with the next scene it goes on', async () => {
        vi.useFakeTimers();
        const { trailFlight } = await import('../../../apps/fly/src/app/trail/flight');
        const { trail } = await import('../../../apps/fly/src/app/trail/trail');
        const keep = vi.spyOn(trail, 'keepPose').mockImplementation(() => undefined);
        const flown = { sim: { s: new Float64Array(64) } };
        const session = { scene: null, transform: { s: 1, t: [0, 0, 0] }, spawn: [0, 0, 0], runner: flown as typeof flown | undefined };
        const off = trailFlight.install({
            hook: {}, scene: { id: 'a' }, session, events: { on: () => () => undefined }, controls: { source: null },
            walls: { has: () => false, on: () => false }, voxels: { mode: 'off', state: 'off' }
        } as never) as () => void;
        try {
            vi.advanceTimersByTime(1000);
            expect(keep).toHaveBeenCalledTimes(1);
            session.runner = undefined; // session.dispose()
            expect(() => vi.advanceTimersByTime(3000)).not.toThrow();
            expect(keep).toHaveBeenCalledTimes(1);
            session.runner = flown;
            vi.advanceTimersByTime(1000);
            expect(keep).toHaveBeenCalledTimes(2);
        } finally {
            off();
            keep.mockRestore();
            vi.useRealTimers();
        }
    });
});
