// Lane m90-gen S3 (the owner's message 90: "the generation settings should let me set the minimum distance between obstacles
// and the maximum distance"): the Generate dialog's row 'Distance between gates: from [ ] m to [ ] m', its Reset, the
// correction of typed values, the remembered setting (prefs course.gaps) and the request the main button builds.
// NEG: on 289a80fe the dialog had no such row; its request never carried the pilot's distances.
import { describe, expect, it, vi } from 'vitest';
vi.hoisted(() => {
    const g = globalThis as Record<string, unknown>;
    g.location = { pathname: '/en/', search: '', href: 'http://localhost/en/' };
    g.document ??= { cookie: '', documentElement: { lang: '' } };
});
import { GAPS_MAX_M, LEVELS, courseLinkId, fitGaps, gapsFloorM, gapsValid, levelGaps, parseCourseLink } from '@gsfpv/tracks';
import { SCHEMA } from '../../../packages/prefs/src/index';
import { validateCourseGaps } from '../../../packages/prefs/src/defs/course';
import { MemoryBackend } from '../../../packages/prefs/src/store';
import { mkStore } from '../../../packages/prefs/test/helpers';
import { dialogModel, gapsRow, typedGaps, type DialogState } from '../../../apps/fly/src/course/generate-dialog';
import { fakeDocument } from './helpers/fake-dom';
import en from '../../../packages/i18n/locales/fly/course/en.json';
import es from '../../../packages/i18n/locales/fly/course/es.json';
import pl from '../../../packages/i18n/locales/fly/course/pl.json';
import ru from '../../../packages/i18n/locales/fly/course/ru.json';

const DICT = en as Record<string, string>;
const t = (key: string, vars?: Record<string, string | number>): string => {
    let s = DICT[key] ?? `?${key}`;
    if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
    return s;
};
const base: DialogState = { level: 'medium', where: 'here', voxelsOnly: false, shownGates: 0, unsaved: false };

describe('m90-gen S3: the distance between gates in the Generate dialog', () => {
    it('a pilot who never touched them follows the level: the fields show the level\'s values and the request is the level\'s alone', () => {
        for (const level of ['beginner', 'medium', 'pro'] as const) {
            const m = dialogModel({ ...base, level }, t);
            expect(m.gapsRow!.gaps).toEqual(levelGaps(level));
            expect(m.gapsRow!.own).toBe(false);
            expect(m.request).not.toHaveProperty('gaps');
            expect(m.gapsRow!.title).toBe('Distance between gates');
        }
        // the craft scales the level's values (a 2.5 inch flies the shorter legs)
        expect(gapsRow({ ...base, level: 'beginner', craftRadiusM: 0.09 }, t).gaps).toEqual(levelGaps('beginner', 0.5));
        // the voxels-only view lays the whole scene: no row, no distances asked
        const v = dialogModel({ ...base, voxelsOnly: true, gaps: { minM: 8, maxM: 20 } }, t);
        expect([v.gapsRow, 'gaps' in v.request]).toEqual([null, false]);
    });

    it('the pilot\'s own values go into the request (Add here too), Reset is offered and names the level\'s values', () => {
        const m = dialogModel({ ...base, gaps: { minM: 10, maxM: 20 } }, t);
        expect(m.request.gaps).toEqual({ minM: 10, maxM: 20 });
        expect(m.gapsRow!.own).toBe(true);
        expect(m.gapsRow!.resetTip).toBe(`Back to the level's distances (${levelGaps('medium').minM} to ${levelGaps('medium').maxM} m)`);
        const add = dialogModel({ ...base, where: 'add', shownGates: 5, gaps: { minM: 10, maxM: 20 } }, t);
        expect([add.add, add.request.gaps]).toEqual([true, { minM: 10, maxM: 20 }]);
        // the link of such a course carries them, so the same link opens the same gates (S2 codec)
        const id = courseLinkId({ ...m.request, seed: 7, anchor: [1, 2, 3] });
        expect(id).toContain('.d10-20');
        const link = parseCourseLink(id);
        expect(link?.kind === 'request' ? link.request.gaps : null).toEqual({ minM: 10, maxM: 20 });
    });

    it('typed values out of range are corrected with a line saying so: min not below the gate plus margin, max <= 60, max >= min + 1', () => {
        const floor = gapsFloorM('beginner');
        // the gate's own size (beginner opening 10 D of the 5 inch: 3.6 m) plus 1 m, whole metres up
        expect(floor).toBe(Math.ceil(LEVELS.beginner.openingD * 0.36 + 1));
        expect(fitGaps({ minM: 10, maxM: 20 }, floor)).toEqual({ gaps: { minM: 10, maxM: 20 }, fixed: [] });
        expect(fitGaps({ minM: 1, maxM: 20 }, floor)).toEqual({ gaps: { minM: floor, maxM: 20 }, fixed: ['floor'] });
        expect(fitGaps({ minM: 10, maxM: 90 }, floor)).toEqual({ gaps: { minM: 10, maxM: GAPS_MAX_M }, fixed: ['top'] });
        // lane m92-gen: 'from 30 to 30' is an ask too (the owner's message 92: any min <= max)
        expect(fitGaps({ minM: 30, maxM: 20 }, floor)).toEqual({ gaps: { minM: 30, maxM: 30 }, fixed: ['order'] });
        expect(fitGaps({ minM: 70, maxM: 80 }, floor).gaps).toEqual({ minM: 60, maxM: 60 });
        expect(fitGaps({ minM: 8.4, maxM: NaN }, floor)).toEqual({ gaps: { minM: 8, maxM: 60 }, fixed: ['round'] });
        for (const a of [{ minM: -5, maxM: 0 }, { minM: 99, maxM: 3 }, { minM: 12, maxM: 12 }]) expect(gapsValid(fitGaps(a, floor).gaps)).toBe(true);
        const s: DialogState = { ...base, level: 'beginner' };
        const r = typedGaps(s, { minM: 2, maxM: 90 });
        expect(r).toEqual({ gaps: { minM: floor, maxM: 60 }, gapsTyped: { minM: 2, maxM: 90 } });
        const row = gapsRow({ ...s, ...r }, t);
        // lane m93-fix (M4): each value the page changed is named, with why
        expect(row.fixed).toBe(`'from' is now ${floor} m: a gate with a safe margin needs at least that. 'to' is now 60 m: that is the greatest distance`);
        expect(gapsRow({ ...s, gaps: r.gaps }, t).fixed).toBeNull();
    });

    it('the setting course.gaps remembers the pilot\'s values; Reset (the store\'s reset) returns null, the level\'s', () => {
        expect(SCHEMA.byId.get('course.gaps')).toMatchObject({ type: 'json', kind: 'gaps', default: null, scope: 'global' });
        expect(validateCourseGaps({ minM: 8, maxM: 20 })).toEqual({ minM: 8, maxM: 20 });
        for (const bad of [null, 5, { minM: 0, maxM: 20 }, { minM: 8, maxM: 61 }, { minM: 9, maxM: 8 }, { minM: 8.5, maxM: 20 }]) expect(validateCourseGaps(bad)).toBeNull();
        expect(validateCourseGaps({ minM: 8, maxM: 8 })).toEqual({ minM: 8, maxM: 8 });
        const backend = new MemoryBackend();
        const a = mkStore(backend);
        expect(a.get('course.gaps')).toBeNull();
        expect(a.set('course.gaps', { minM: 8, maxM: 20 }).ok).toBe(true);
        a.flush();
        expect(mkStore(backend).get('course.gaps')).toEqual({ minM: 8, maxM: 20 });
        a.reset('course.gaps');
        expect(a.get('course.gaps')).toBeNull();
    });

    it('the texts are in en, es, pl and ru, the same keys', () => {
        const keys = ['course.gen.gapsTitle', 'course.gen.gapsFrom', 'course.gen.gapsTo', 'course.gen.gapsUnit', 'course.gen.gapsReset', 'course.gen.gapsResetTip', 'course.gen.gapsNow.floor', 'course.gen.gapsNow.top', 'course.gen.gapsNow.order', 'course.gen.gapsNow.whole', 'course.gen.gapsNow.empty', 'set.course.gaps', 'set.course.gaps.help'];
        for (const d of [en, es, pl, ru] as Record<string, string>[]) for (const k of keys) expect(d[k], k).toBeTruthy();
    });

    it('the DOM: the row under the level line, typing remembers the corrected values, Enter builds with them, Reset drops them', async () => {
        const doc = fakeDocument();
        const g = globalThis as Record<string, unknown>;
        const keep = { document: g.document, addEventListener: g.addEventListener, removeEventListener: g.removeEventListener };
        const keys: ((e: unknown) => void)[] = [];
        g.document = doc;
        g.addEventListener = (_k: string, f: (e: unknown) => void) => keys.push(f);
        g.removeEventListener = (_k: string, f: (e: unknown) => void) => keys.splice(keys.indexOf(f), 1);
        try {
            const { GenerateDialog } = await import('../../../apps/fly/src/course/generate-dialog');
            const parent = doc.createElement('div') as unknown as HTMLElement;
            const built: unknown[] = [];
            const picks: unknown[] = [];
            const d = new GenerateDialog(parent, t, { pick: (p) => picks.push(p), build: (r) => built.push(r), cancel: () => undefined });
            type El = { value: string; hidden: boolean; textContent: string; click: () => void; listeners: { type: string; fn: (e: unknown) => void }[] };
            const q = (sel: string): El => (parent as unknown as { querySelector: (s: string) => El }).querySelector(sel);
            // the field is left, and the focus goes to no field (lane m93-fix: the pair is judged then, not on a field's change)
            const change = (el: El): void => { for (const l of el.listeners.filter((x) => x.type === 'focusout')) l.fn({ target: el, relatedTarget: null }); };
            d.open({ ...base, level: 'beginner' });
            expect(q('[data-testid=gen-gaps]')).not.toBeNull();
            expect([q('[data-testid=gen-gap-min]').value, q('[data-testid=gen-gap-max]').value]).toEqual([String(levelGaps('beginner').minM), String(levelGaps('beginner').maxM)]);
            expect([q('[data-action=gen-gaps-reset]').hidden, q('[data-testid=gen-gaps-fixed]').hidden]).toEqual([true, true]);
            q('[data-testid=gen-gap-min]').value = '2';
            change(q('[data-testid=gen-gap-min]'));
            const floor = gapsFloorM('beginner');
            expect(picks).toEqual([{ gaps: { minM: floor, maxM: levelGaps('beginner').maxM } }]);
            expect([q('[data-testid=gen-gap-min]').value, q('[data-action=gen-gaps-reset]').hidden, q('[data-testid=gen-gaps-fixed]').hidden]).toEqual([String(floor), false, false]);
            // typed and not yet left: Enter takes what the fields hold
            q('[data-testid=gen-gap-min]').value = '10';
            q('[data-testid=gen-gap-max]').value = '20';
            const ev = { code: 'Enter', repeat: false, preventDefault: () => undefined, stopImmediatePropagation: () => undefined };
            for (const f of [...keys]) f(ev);
            expect(built).toEqual([{ level: 'beginner', spread: 'compact', anyQuality: false, generation: 4, gaps: { minM: 10, maxM: 20 } }]);
            // opened again with the remembered values, Reset returns to the level's and the build asks the level's course
            d.open({ ...base, level: 'beginner', gaps: { minM: 10, maxM: 20 } });
            expect(q('[data-testid=gen-gap-max]').value).toBe('20');
            q('[data-action=gen-gaps-reset]').click();
            expect(picks.at(-1)).toEqual({ gaps: null });
            expect([q('[data-testid=gen-gap-min]').value, q('[data-action=gen-gaps-reset]').hidden]).toEqual([String(levelGaps('beginner').minM), true]);
            for (const f of [...keys]) f(ev);
            expect(built.at(-1)).toEqual({ level: 'beginner', spread: 'compact', anyQuality: false, generation: 4 });
        } finally {
            Object.assign(g, keep);
        }
    });
});
