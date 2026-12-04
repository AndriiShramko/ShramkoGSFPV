// Lane p-save-msg (train 5, car 12), report R-20261128-0003: Save said "Nothing changed: this course is already saved" as an
// error, with "If it comes again, send it to the author". Source checks in the style of int4-seams.test.ts (the course
// feature's closure needs the whole page, so the test reads the calls it must make):
//   - the change mark: every way the editor changes a course goes through the one marking place, markChanged
//   - the true case (nothing changed, the course is on the server) is a calm note with the next step, not a problem
//   - the guard of c35b0035 stays: an unchanged saved course is not posted again
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = join(__dirname, '../../..');
const course = readFileSync(join(ROOT, 'apps/fly/src/app/builtin/course.ts'), 'utf8').replace(/^\s*\/\/.*$/gm, '');
const LANGS = ['en', 'es', 'pl', 'ru'] as const;
const words = (l: string): Record<string, string> =>
    JSON.parse(readFileSync(join(ROOT, `packages/i18n/locales/fly/course/${l}.json`), 'utf8')) as Record<string, string>;

/** The body of `const <name> = ...` up to the closing line at the given indent. */
function body(name: string, indent = '        '): string {
    const start = course.indexOf(`const ${name} = `);
    expect(start, name).toBeGreaterThan(0);
    const end = course.indexOf(`\n${indent}};`, start);
    expect(end, name).toBeGreaterThan(start);
    return course.slice(start, end);
}
/** The text of the keeper's restore hook (an object member, not a const). */
function restoreHook(): string {
    const start = course.indexOf('restore: (tr) => {');
    expect(start).toBeGreaterThan(0);
    return course.slice(start, course.indexOf('\n                },', start));
}

/** Q3's table: each way the editor changes a course, where it runs, and the mark it must set. */
const WAYS: ReadonlyArray<{ way: string; src: () => string; mark: RegExp }> = [
    { way: 'a drag (the gizmo move, turn, size), at the release', src: () => body('dragTo'), mark: /markChanged\('drag'\)/ },
    { way: 'keys and the gate bar: move, turn, size, kind, dive, insert, order, delete, undo, redo', src: () => body('applyKey'), mark: /markChanged\(k\.edit\.kind\)/ },
    { way: 'Add from the list, Add by a click, Add by route (whenPlaced -> addGateAt)', src: () => body('addGateAt'), mark: /markChanged\('add'\)/ },
    { way: 'the ready pieces (whenPlaced -> addPieceAt)', src: () => body('addPieceAt'), mark: /markChanged\('piece'\)/ },
    { way: 'the seam: Delete all gates, a part\'s apply and replace', src: () => body('applyEdit'), mark: /markChanged\(by\)/ },
    { way: 'Fix all and its Undo (through applyEdit)', src: () => body('fixAllAndSave'), mark: /applyEdit\(\{ kind: 'replace'[^\n]*'fix'\)/ },
    { way: 'a restore of a draft', src: restoreHook, mark: /markChanged\('restore', \{ draft: false \}\)/ },
    { way: 'New empty course', src: () => body('startNew'), mark: /markChanged\('new', \{ draft: false \}\)/ },
];

describe('p-save-msg repair 2: every way of changing the course sets the change mark in one place', () => {
    it.each(WAYS)('$way', ({ src, mark }) => {
        expect(src()).toMatch(mark);
    });
    it('the mark is set only by markChanged (no second path sets edChanged = true)', () => {
        const sets = course.match(/edChanged = true/g) ?? [];
        expect(sets).toHaveLength(1);
        expect(body('markChanged')).toMatch(/edChanged = true;/);
    });
    it('the mark is cleared only by a save or by opening a course', () => {
        const clears = [...course.matchAll(/^ +edChanged = false;/gm)].map((m) => m.index ?? 0);
        const inSave = (name: string): boolean => {
            const s = course.indexOf(`const ${name} = `);
            return clears.some((i) => i > s && i < course.indexOf('\n        };', s));
        };
        expect(inSave('saveMine')).toBe(true);
        expect(inSave('saveAdmin')).toBe(true);
        expect(inSave('openEdit')).toBe(true);
        expect(clears.length).toBe(3);
    });
    it('Generate with Add here comes back as a generated course, never one on the server (Nothing changed cannot be said)', () => {
        expect(body('setTrack')).toMatch(/setRun\(track, source, seed\)/);
        expect(body('setRun')).toMatch(/hook\.saved = null;/);
    });
    it('the title is a change by the compare in both saves', () => {
        expect(body('saveMine')).toMatch(/title === edSource\.title/);
        expect(body('saveAdmin')).toMatch(/title === edSource\.title/);
    });
});

describe('p-save-msg repairs 3 and 4: the true "nothing changed" is a calm note, and nothing is stored twice', () => {
    for (const save of ['saveMine', 'saveAdmin'] as const) {
        it(`${save}: an unchanged course says the note at the plain level (no problem, no report tail)`, () => {
            const b = body(save);
            // review of p-save-msg: the calm level 'note' (normal colour, no problem, held until the next action)
            expect(b).toMatch(/return say\(t\('course\.edit\.nothing'\), 'note'\);/);
            expect(b).not.toMatch(/say\(t\('course\.edit\.nothing'\), true\)/);
        });
        it(`${save}: the guard of c35b0035 stays and stands before the post`, () => {
            const b = body(save);
            const guard = b.indexOf("t('course.edit.nothing')");
            const post = save === 'saveMine' ? b.indexOf('store.saveMine(') : b.indexOf('.version(serverId, body');
            expect(guard).toBeGreaterThan(0);
            expect(post).toBeGreaterThan(guard);
            expect(b).toMatch(/if \(!edChanged && (serverId !== null && )?title === edSource\.title\) return say/);
        });
    }
    it('a plain say tells no problem (say: only refused lines become problems with the author tail)', () => {
        const s = body('say');
        expect(s).toMatch(/else if \(refused === true\) tell\(\{ text, kind: 'problem'/);
    });
    it.each(LANGS)('%s: the note says the course is saved and the next step (a gate or the course name)', (l) => {
        const w = words(l);
        const text = w['course.edit.nothing'];
        expect(text).toBeTruthy();
        expect(text).not.toMatch(/author|autor|\u0430\u0432\u0442\u043e\u0440/i);
        // the next step: change a gate or the course name (the field's own word, course.edit.courseTitle)
        const step: Record<string, [string, string]> = {
            en: ['a gate', 'course name'], es: ['una puerta', 'nombre del circuito'], pl: ['bramk\u0119', 'nazw\u0119 toru'], ru: ['\u0432\u043e\u0440\u043e\u0442\u0430', '\u043d\u0430\u0437\u0432\u0430\u043d\u0438\u0435 \u0442\u0440\u0430\u0441\u0441\u044b'],
        };
        for (const part of step[l]!) expect(text).toContain(part);
        const old: Record<string, string> = {
            en: 'Nothing changed: this course is already saved',
            es: 'No hay cambios: este circuito ya est\u00e1 guardado',
            pl: 'Nic si\u0119 nie zmieni\u0142o: ten tor jest ju\u017c zapisany',
            ru: '\u041d\u0438\u0447\u0435\u0433\u043e \u043d\u0435 \u0438\u0437\u043c\u0435\u043d\u0435\u043d\u043e: \u044d\u0442\u0430 \u0442\u0440\u0430\u0441\u0441\u0430 \u0443\u0436\u0435 \u0441\u043e\u0445\u0440\u0430\u043d\u0435\u043d\u0430',
        };
        expect(text).not.toBe(old[l]);
    });
});
