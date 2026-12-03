// Lane n-level2 S1: the one level switch (apps/fly/src/course/level-switch.ts) and the pause menu's Course row. NEG: on the
// base (d1f3525d) the component does not exist: the level was chosen only inside the Generate dialog.
import { describe, expect, it, vi } from 'vitest';
// apps/fly/src/i18n.ts reads the page's path when it loads (ui/dom.ts imports it): an English page
vi.hoisted(() => {
    const g = globalThis as Record<string, unknown>;
    g.location = { pathname: '/en/', search: '', href: 'http://localhost/en/' };
    g.document ??= { cookie: '', documentElement: { lang: '' } };
});
import { MemoryBackend } from '../../../packages/prefs/src/store';
import { mkStore } from '../../../packages/prefs/test/helpers';
import { SWITCH_LEVELS, levelOf, rowPress, switchModel } from '../../../apps/fly/src/course/level-switch';
import { fakeDocument } from './helpers/fake-dom';
import en from '../../../packages/i18n/locales/fly/course/en.json';
import es from '../../../packages/i18n/locales/fly/course/es.json';
import pl from '../../../packages/i18n/locales/fly/course/pl.json';
import ru from '../../../packages/i18n/locales/fly/course/ru.json';

const words = en as Record<string, string>;
const t = (k: string, v: Record<string, string | number> = {}): string => (words[k] ?? k).replace(/\{(\w+)\}/g, (_, n: string) => String(v[n] ?? `{${n}}`));

describe('the level switch: one value, three buttons', () => {
    it('Beginner, Intermediate, Pro in that order; the stored level pressed; anything else reads as Beginner', () => {
        expect(SWITCH_LEVELS).toEqual(['beginner', 'medium', 'pro']);
        expect(switchModel('pro', t).map((b) => [b.id, b.label, b.pressed])).toEqual([['beginner', 'Beginner', false], ['medium', 'Intermediate', false], ['pro', 'Pro', true]]);
        for (const v of [undefined, null, 'hard', 3]) expect(levelOf(v)).toBe('beginner');
        expect(switchModel(undefined, t).find((b) => b.pressed)!.id).toBe('beginner');
    });

    it('a press builds at once; with a lap time it asks first, and the second press on the same level builds', () => {
        expect(rowPress('pro', false, null)).toBe('build');
        expect(rowPress('pro', true, null)).toBe('confirm');
        expect(rowPress('pro', true, 'pro')).toBe('build');
        expect(rowPress('medium', true, 'pro')).toBe('confirm');
    });

    it('the row and the confirm line have their words in en, es, pl and ru, the level named', () => {
        for (const loc of [en, es, pl, ru] as Record<string, string>[]) {
            for (const k of ['course.level.title', 'course.level.confirm', 'course.level.keep', 'course.level.build']) expect(loc[k], k).toBeTruthy();
            expect(loc['course.level.confirm']).toContain('{level}');
            expect(loc['course.level.build']).toContain('{level}');
        }
        // the decision: Intermediate (ru Srednii) is the label of the code key medium
        expect([en['set.course.level.opt.medium'], ru['set.course.level.opt.medium']]).toEqual(['Intermediate', '\u0421\u0440\u0435\u0434\u043d\u0438\u0439']);
    });

    it('the setting course.level keeps the level across a reload (a new store on the same storage)', () => {
        const backend = new MemoryBackend();
        const a = mkStore(backend);
        expect(a.get('course.level')).toBe('beginner');
        a.set('course.level', 'pro');
        a.flush();
        expect(mkStore(backend).get('course.level')).toBe('pro');
    });
});

describe('the pause menu Course row (DOM)', () => {
    it('ids course-level and data-level; a press builds; with a time the confirm line first, Keep keeps, Build builds', async () => {
        const doc = fakeDocument();
        const g = globalThis as Record<string, unknown>;
        const keep = g.document;
        g.document = doc;
        try {
            const { levelRow } = await import('../../../apps/fly/src/course/level-switch');
            type Q = { click: () => void; getAttribute: (k: string) => string | null; textContent: string } | null;
            const built: string[] = [];
            let timed = false;
            const row = levelRow({ level: 'beginner', t, timed: () => timed, build: (l) => built.push(l), line: (l) => `line ${l}` }) as unknown as { querySelector: (s: string) => Q; querySelectorAll: (s: string) => Q[] };
            const q = (s: string): Q => row.querySelector(s);
            expect(q('[data-testid=course-level]')).not.toBeNull();
            expect(row.querySelectorAll('[data-level]').map((b) => b!.getAttribute('data-level'))).toEqual(['beginner', 'medium', 'pro']);
            expect(q('[data-level=beginner]')!.getAttribute('aria-pressed')).toBe('true');
            q('[data-level=pro]')!.click();
            expect(built).toEqual(['pro']);
            expect(q('[data-testid=course-level-confirm]')).toBeNull();
            // the course shown has a lap time: one confirm line names the level, nothing is built yet
            timed = true;
            q('[data-level=medium]')!.click();
            expect(built).toEqual(['pro']);
            expect(q('[data-testid=course-level-confirm]')!.textContent).toContain('Intermediate');
            expect(q('[data-level=medium]')!.getAttribute('aria-pressed')).toBe('true');
            q('[data-action=course-level-keep]')!.click();
            expect(q('[data-testid=course-level-confirm]')).toBeNull();
            expect(q('[data-level=beginner]')!.getAttribute('aria-pressed')).toBe('true');
            q('[data-level=pro]')!.click();
            q('[data-action=course-level-build]')!.click();
            expect(built).toEqual(['pro', 'pro']);
            expect(q('[data-testid=course-level-line]')!.textContent).toBe('line pro');
        } finally {
            g.document = keep;
        }
    });
});
