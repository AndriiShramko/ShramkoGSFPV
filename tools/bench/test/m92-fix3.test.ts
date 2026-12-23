// Lane fix3-m92-gen (the third check of m92-gen): the page's side of a press that has no course at its limit: it goes on, the first
// course of either worker ends it, and the box after the hard end never says that nothing fits when only the time ended.
// NEG: on c20c2d35 the watchdog's refusal was the answer, with the box "No gate your drone passes fits".
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import type { CourseRequest, LayAnswer, PressPart } from '@gsfpv/tracks';
import { PressParts, nothingInTime, pressAnswer } from '../../../apps/fly/src/course/press-parts';
import { PRESS_HARD_MS, PRESS_LIMIT_MS, PRESS_MORE_MS, PRESS_WORK_MS } from '../../../apps/fly/src/course/progress';
import en from '../../../packages/i18n/locales/fly/course/en.json';
import es from '../../../packages/i18n/locales/fly/course/es.json';
import pl from '../../../packages/i18n/locales/fly/course/pl.json';
import ru from '../../../packages/i18n/locales/fly/course/ru.json';

// the box's file reads the page when it is loaded (ui/dom.ts)
vi.stubGlobal('location', new URL('http://localhost/en/fly/'));
vi.stubGlobal('document', { documentElement: {}, querySelector: () => null });
const { noCourseInTimeModel } = await import('../../../apps/fly/src/course/progress-box');

const asked: CourseRequest = { seed: 5, level: 'beginner', spread: 'compact', anyQuality: false, generation: 4, anchor: [1, 2, 3], forbid: 'mass' };
const track = (n: number) => ({ gates: Array.from({ length: n }, (_, i) => ({ id: `g${i}` })) }) as never;
const lap = (n: number, timeOut = false): PressPart => ({ course: n ? ({ ok: true, track: track(n), request: asked, changed: null }) as never : null, tries: [{ how: 'plan', got: n } as never], ...(timeOut ? { timeOut: true } : {}) });
const grown = (n: number): LayAnswer => ({ ok: true, track: track(n), request: { ...asked, generation: 5 }, changed: null, tries: [{ how: 'grow', got: n }] }) as never;
const none = (timeOut = false): LayAnswer => ({ ok: false, noJoin: false, near: null, nearM: 0, kind: 'street', tries: [], ...(timeOut ? { timeOut: true } : {}) });
const gates = (a: LayAnswer | null): number | null => (a?.ok ? a.track.gates.length : null);
const words = (dict: Record<string, string>) => (key: string, p: Record<string, string | number> = {}): string => (dict[key] ?? `?${key}`).replace(/\{(\w+)\}/g, (_, k: string) => String(p[k] ?? `?${k}`));

describe('fix3-m92-gen: a press without a course at the limit', () => {
    it('goes on, and the planner\'s course ends it', () => {
        const a = new PressParts(asked);
        expect(a.planLonger()).toBeNull();
        expect(a.grew(none(true), true)).toBeNull();
        expect(a.limit()).toBeNull();
        expect([a.longer, a.planning]).toEqual([true, true]);
        expect(gates(a.planned(lap(12)))).toBe(12);
    });

    it('goes on, and the first course of the search beside it ends it, however small', () => {
        const a = new PressParts(asked);
        a.planLonger();
        a.grew(none(true), true);
        expect(a.limit()).toBeNull();
        expect(gates(a.growing(grown(4)))).toBe(4);
        const b = new PressParts(asked);
        b.grew(none(true), true);
        b.limit();
        expect(gates(b.grew(grown(5)))).toBe(5);
    });

    it('with a course by the limit it ends as before: the planner has nothing yet, the grown one is taken', () => {
        const a = new PressParts(asked);
        expect(a.growing(grown(6))).toBeNull();
        expect(a.grew(grown(7))).toBeNull();
        expect(gates(a.planLonger())).toBe(7);
        const b = new PressParts(asked);
        b.growing(grown(6));
        expect(gates(b.limit())).toBe(6);
    });

    it('a planner that ended with nothing leaves the press to the searches; both finished: refused at once, "nothing fits"', () => {
        const a = new PressParts(asked);
        expect(a.grew(none(true), true)).toBeNull();
        expect(a.planned(lap(0))).toBeNull();
        expect(gates(a.growing(grown(4)))).toBeNull();
        expect(gates(a.grew(grown(4)))).toBe(4);
        const b = new PressParts(asked);
        expect(b.grew(none(), true)).toBeNull();
        const said = b.planned(lap(0));
        expect(said).toMatchObject({ ok: false });
        expect(pressAnswer(1, said!, 10)).not.toHaveProperty('plan.timeOut');
    });

    it('a worker that ended without a word leaves the press to the other one', () => {
        const a = new PressParts(asked);
        expect(a.grew(none(true), true)).toBeNull();
        expect(a.lost('plan')).toBeNull();
        expect(gates(a.grew(grown(4)))).toBe(4);
        const b = new PressParts(asked);
        b.grew(none(true), true);
        b.planLonger();
        expect(b.lost('grow')).toBeNull();
        expect(gates(b.planned(lap(11)))).toBe(11);
    });

    it('the hard end: whatever the workers said, the answer is that the time ended it', () => {
        const a = new PressParts(asked);
        a.planLonger();
        a.grew(none(), true);
        a.limit();
        for (const said of [a.late(), null, none()]) expect(pressAnswer(3, nothingInTime(false, said), 60_000, true)).toMatchObject({ track: null, late: true, plan: { ok: false, reason: 'far', timeOut: true } });
        expect(gates(nothingInTime(false, grown(4)))).toBe(4);
        expect(PRESS_HARD_MS).toBeLessThanOrEqual(60_000);
        expect(PRESS_MORE_MS).toBeLessThan(PRESS_HARD_MS);
        expect(PRESS_WORK_MS).toBeLessThan(PRESS_LIMIT_MS);
    });
});

describe('fix3-m92-gen: the words', () => {
    it('the time ended it: what helps, each by its button, and never that nothing fits; four languages', () => {
        for (const dict of [en, es, pl, ru] as Record<string, string>[]) {
            const t = words(dict), m = noCourseInTimeModel(60, { at: [9, 9, 9], m: 80 }, 2, t);
            expect(m.text).toContain('60');
            expect(m.text).not.toBe(t('course.gen.noRoom', { s: 1 }));
            expect([m.action, ...m.others!.map((o) => o.action)]).toEqual([t('course.gen.noRoomAgain'), t('course.adapt.farGo', { m: 80 }), t('course.gen.noRoomGrow', { to: 2 })]);
            expect(m.others!.map((o) => o.go)).toEqual([{ by: 'place', at: [9, 9, 9] }, { by: 'size', to: 2 }]);
            expect(noCourseInTimeModel(60, null, null, t).others).toEqual([]);
            expect([m.text, t('course.gen.longer'), t('course.adapt.gates', { asked: 5, made: 4 }), t('course.adapt.moved', { m: 20 })].join(' ')).not.toMatch(/[?{}]/);
            expect(t('course.gen.longer')).toContain('Esc');
        }
        const t = words(en);
        expect(noCourseInTimeModel(60, null, null, t).text).not.toMatch(/fits|no room/i);
        // the third check's finding 2: the lines name what was built and claim no room
        expect(`${t('course.adapt.gates', { asked: 5, made: 4 })} ${t('course.adapt.moved', { m: 20 })}`).toBe('Asked 5 gates: built 4. Built 20 m from the drone.');
    });
});

describe('m92-gen, fourth check: the scene changes while a course is being made', () => {
    // the page's proof is tools/bench/scripts/m92-long-press.mjs (do=next, do=menu); here: the handler ends the making before it clears
    // `busy`, which endJob and Cancel read. NEG: on bc637cee the handler only counted `job` up: both workers and the box stayed.
    it('ends the workers and the progress box before anything of the old scene is cleared', () => {
        const src = readFileSync(new URL('../../../apps/fly/src/app/builtin/course.ts', import.meta.url), 'utf8');
        const from = src.indexOf("ctx.events.on('session', () => {");
        const handler = src.slice(from, src.indexOf("setTrack(null, 'none', null);", from));
        const at = ['endJob();', 'endWorkers();', 'stopProgress();', 'busy = false;'].map((x) => handler.indexOf(x));
        expect(from).toBeGreaterThan(0);
        expect(at.every((x) => x > 0)).toBe(true);
        expect([...at].sort((a, b) => a - b)).toEqual(at);
    });
});
