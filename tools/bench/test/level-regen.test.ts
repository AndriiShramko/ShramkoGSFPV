// Lane n-level2 S3: the editor's Generate (the owner's eye, 2026-11-20: "the old gates stayed"; on the base d1f3525d the
// probe n-level2-defects.mjs saw the old gate ids in the editor 1.5 s after Build, the new course 15 s later) and the
// progress card clear of the credit's walls chip at 768x365 x2 (car 9's integration: about 10 px over it).
// NEG: on the base course/editor/regen-wait.ts and clearTop (ui/top-row.ts) do not exist.
import { describe, expect, it, vi } from 'vitest';
// course/progress-box.ts imports ui/dom.ts, which reads the page's path when it loads: an English page
vi.hoisted(() => {
    const g = globalThis as Record<string, unknown>;
    g.location = { pathname: '/en/', search: '', href: 'http://localhost/en/' };
    g.document ??= { cookie: '', documentElement: { lang: '' } };
});
import { regenEnd, regenStart, waitingCourse } from '../../../apps/fly/src/course/editor/regen-wait';
import { ProgressClock, planSteps } from '../../../apps/fly/src/course/progress';
import { progressBoxModel } from '../../../apps/fly/src/course/progress-box';
import { clearTop } from '../../../apps/fly/src/ui/top-row';
import en from '../../../packages/i18n/locales/fly/course/en.json';

const words = en as Record<string, string>;
const t = (k: string, v: Record<string, string | number> = {}): string => (words[k] ?? k).replace(/\{(\w+)\}/g, (_, n: string) => String(v[n] ?? `{${n}}`));

const old = { id: 'c1', title: 'Course 4242', start: { pos: [1, 2, 3] }, gates: [{ id: 1 }, { id: 2 }, { id: 3 }] };

describe('the editor\'s Generate: the old gates go at once, the box counts until the new course stands', () => {
    it('on Build the editor shows the same course with no gate, counting on a fake clock; the new course ends the wait', () => {
        let now = 0;
        const w = regenStart(old, false, true, 'generated', 4242);
        expect(w).not.toBeNull();
        const shown = waitingCourse(w!);
        // at once (t = 0): no old gate, the rest of the course (scene, start, title) as it was
        expect(shown.gates).toEqual([]);
        expect(shown.title).toBe('Course 4242');
        expect(shown.start).toBe(old.start);
        const clock = new ProgressClock('course', planSteps(null), () => now);
        const seen: { pct: number; title: string; left: string }[] = [];
        for (now = 0; now <= 12_000; now += 3_000) {
            if (now === 6_000) clock.enter('free');
            const m = progressBoxModel(clock.view(), t);
            seen.push({ pct: m.pct, title: m.title, left: m.left });
        }
        expect(seen.every((s) => s.title === 'Building the course')).toBe(true);
        // the percent counts up and never back; the time left changes as the clock runs
        for (let i = 1; i < seen.length; i++) expect(seen[i]!.pct).toBeGreaterThanOrEqual(seen[i - 1]!.pct);
        expect(seen[seen.length - 1]!.pct).toBeGreaterThan(seen[0]!.pct);
        expect(new Set(seen.map((s) => s.left)).size).toBeGreaterThan(1);
        clock.finish();
        expect(progressBoxModel(clock.view(), t).pct).toBe(100);
        // the new course stands: nothing to put back
        expect(regenEnd(w, 'course')).toBeNull();
    });

    it('Cancel or a failed build puts the old course back as it was; Add here and a build that did not start keep the gates', () => {
        const w = regenStart(old, false, true, 'generated', 4242);
        expect(regenEnd(w, 'cancel')?.before).toBe(old);
        expect(regenEnd(w, 'fail')).toEqual({ before: old, source: 'generated', seed: 4242 });
        expect(regenStart(old, true, true, 'generated', 4242)).toBeNull();
        expect(regenStart(old, false, false, 'generated', 4242)).toBeNull();
        expect(regenStart(null, false, true, 'none', null)).toBeNull();
        expect(regenEnd(null, 'cancel')).toBeNull();
    });
});

describe('the progress card clear of the credit and its walls chip', () => {
    // 768x365: the short window puts the credit up under the OSD line, as wide as the view up to the buttons
    const credit = { left: 16, right: 560, top: 44, bottom: 96 };
    it('768x365: the card goes under the credit, never over its walls chip', () => {
        const y = clearTop(768, 460, 150, 86, [credit]);
        expect(y).toBe(104);
        expect(y).toBeGreaterThanOrEqual(credit.bottom);
        // the old place (the row's bottom + 8) lay 10 px over the chip's bottom
        expect(credit.bottom - 86).toBe(10);
    });
    it('a credit at the bottom (1536x730) or beside the card leaves the card where the row puts it; a hidden card moves nowhere', () => {
        expect(clearTop(1536, 460, 150, 86, [{ left: 16, right: 420, top: 640, bottom: 690 }])).toBe(86);
        expect(clearTop(1536, 460, 150, 86, [{ left: 16, right: 500, top: 44, bottom: 96 }])).toBe(86);
        expect(clearTop(768, 0, 0, 86, [credit])).toBe(86);
    });
});
