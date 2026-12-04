// Lane fix-gen3 S2: Here's honest answer. When no course of the level fits round the drone (planCourse 'not-here', a Here
// ask of generation 4), the course box says what is wrong and what to do, and its one press builds the same ask over the
// whole scan; the page never lays the course elsewhere by itself. The texts in en, es, pl, ru.
import { describe, expect, it, vi } from 'vitest';
// apps/fly/src/i18n.ts reads the page's path when it loads (ui/dom.ts imports it): an English page
vi.hoisted(() => {
    const g = globalThis as Record<string, unknown>;
    g.location = { pathname: '/en/', search: '', href: 'http://localhost/en/' };
    g.document ??= { cookie: '', documentElement: { lang: '' } };
});
import { courseAsk } from '@gsfpv/tracks';
import { notHereModel, wideOf } from '../../../apps/fly/src/course/generate-dialog';
import en from '../../../packages/i18n/locales/fly/course/en.json';
import es from '../../../packages/i18n/locales/fly/course/es.json';
import pl from '../../../packages/i18n/locales/fly/course/pl.json';
import ru from '../../../packages/i18n/locales/fly/course/ru.json';

const words = (d: Record<string, string>) => (key: string): string => d[key] ?? `?${key}`;

describe('fix-gen3: the not-here box', () => {
    it('says what is wrong, what to do, and offers the whole scan in every language', () => {
        for (const d of [en, es, pl, ru] as Record<string, string>[]) {
            const m = notHereModel(words(d));
            expect(m.kind).toBe('noRoom');
            expect(m.to).toBeNull();
            for (const s of [m.text, m.action, m.close]) expect(s.startsWith('?')).toBe(false);
            // the step the pilot can take himself names its keys
            expect(m.text).toContain('Shift+G');
            expect(m.text).toContain('Esc');
        }
        const m = notHereModel(words(en as Record<string, string>));
        expect(m.text).toMatch(/fits round the drone here/);
        expect(m.action).toBe('Build over the whole scan');
    });

    it('its press asks the same level over the whole scan', () => {
        const here = courseAsk('beginner', 'compact', false);
        expect(wideOf(here)).toEqual({ ...here, spread: 'wide' });
        expect(here.spread).toBe('compact');
    });
});
