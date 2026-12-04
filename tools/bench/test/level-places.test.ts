// Lane n-level2 S2: the other places of the one level. (1) The Generate dialog's level control IS the switch of
// course/level-switch.ts (data-testid course-level, buttons data-level), and its words are the setting's own options: every
// place says Intermediate (ru Srednii) from ONE locale key, set.course.level.opt.medium (car 10's integration: the window said
// "Medium" where Settings said "Intermediate"). (2) The course chip names a generated course's own level beside its name.
// (3) The table: a link made at Pro opens the Pro course in a fresh profile (course.level Beginner), an old g2 link lays what
// it laid on the base gate for gate, a room's guests lay the host's course. NEG: on the base (d1f3525d) the dialog drew its
// own buttons with no course-level group, its labels came from course.gen.level.* ("Medium" in en), and no chip existed.
import { describe, expect, it, vi } from 'vitest';
vi.hoisted(() => {
    const g = globalThis as Record<string, unknown>;
    g.location = { pathname: '/en/', search: '', href: 'http://localhost/en/' };
    g.document ??= { cookie: '', documentElement: { lang: '' } };
});
import { LEVEL_TABLE, courseAsk, courseLinkId, parseCourseLink, planCourse } from '../../../packages/tracks/src';
import type { CourseRequest, PlanInput, TrackFile, VoxelCollision } from '../../../packages/tracks/src';
import { IDENTITY } from '../../../packages/tracks/test/worlds';
import { cityFromAbove } from '../../../packages/tracks/test/scan-worlds';
import { MemoryBackend } from '../../../packages/prefs/src/store';
import { mkStore } from '../../../packages/prefs/test/helpers';
import { COURSE_LEVELS, dialogModel } from '../../../apps/fly/src/course/generate-dialog';
import type { DialogState } from '../../../apps/fly/src/course/generate-dialog';
import { chipLevel, chipText, levelName } from '../../../apps/fly/src/course/level-switch';
import { courseOfLink } from '../../../apps/fly/src/course/link';
import { adoptOf, courseFor, parseCourse } from '../../../apps/fly/src/rooms/race';
import type { CourseNow } from '../../../apps/fly/src/rooms/race';
import { fakeDocument } from './helpers/fake-dom';
import en from '../../../packages/i18n/locales/fly/course/en.json';
import es from '../../../packages/i18n/locales/fly/course/es.json';
import pl from '../../../packages/i18n/locales/fly/course/pl.json';
import ru from '../../../packages/i18n/locales/fly/course/ru.json';

type Dict = Record<string, string>;
const LOCALES: Record<string, Dict> = { en, es, pl, ru };
const tOf = (words: Dict) => (k: string, v: Record<string, string | number> = {}): string => (words[k] ?? k).replace(/\{(\w+)\}/g, (_, n: string) => String(v[n] ?? `{${n}}`));
const t = tOf(en);
const STATE: DialogState = { level: 'beginner', where: 'here', voxelsOnly: false, shownGates: 0, unsaved: false };

describe('one name per level in every place', () => {
    for (const [lang, words] of Object.entries(LOCALES)) {
        it(`${lang}: the dialog, the switch and the chip say what Settings says`, () => {
            const tl = tOf(words);
            const settings = COURSE_LEVELS.map((l) => words[`set.course.level.opt.${l}`]);
            expect(settings.every((s) => !!s)).toBe(true);
            expect(dialogModel(STATE, tl).levels.map((b) => b.label)).toEqual(settings);
            expect(COURSE_LEVELS.map((l) => levelName(l, tl))).toEqual(settings);
            // the dialog's own copies of the names are gone: one key, nothing to drift
            for (const l of COURSE_LEVELS) expect(words[`course.gen.level.${l}`], `${lang} course.gen.level.${l}`).toBeUndefined();
            expect(words['course.chip']).toContain('{level}');
        });
    }
    it('Intermediate in English, Srednii in Russian', () => {
        expect([levelName('medium', t), levelName('medium', tOf(ru))]).toEqual(['Intermediate', '\u0421\u0440\u0435\u0434\u043d\u0438\u0439']);
    });
});

describe('the Generate dialog holds the one switch', () => {
    it('course-level with data-level buttons, preset to the pilot\'s level; a press there is the setting the pause menu shows', async () => {
        const doc = fakeDocument();
        const g = globalThis as Record<string, unknown>;
        const keep = { document: g.document, add: g.addEventListener, rm: g.removeEventListener };
        g.document = doc;
        g.addEventListener = () => undefined;
        g.removeEventListener = () => undefined;
        try {
            const { GenerateDialog } = await import('../../../apps/fly/src/course/generate-dialog');
            type Q = { click: () => void; getAttribute: (k: string) => string | null; querySelector: (s: string) => Q; querySelectorAll: (s: string) => Q[] } | null;
            const parent = doc.createElement('div') as unknown as HTMLElement & { querySelector: (s: string) => Q; querySelectorAll: (s: string) => Q[] };
            // the one value: the setting course.level (a pick writes it, as app/builtin/course.ts does)
            const store = mkStore(new MemoryBackend());
            store.set('course.level', 'pro');
            const dlg = new GenerateDialog(parent, t, { pick: (p) => { if (p.level) store.set('course.level', p.level); }, build: () => undefined, cancel: () => undefined });
            dlg.open({ ...STATE, level: store.get('course.level') });
            const group = parent.querySelector('[data-testid=course-level]');
            expect(group).not.toBeNull();
            expect(group!.querySelectorAll('[data-level]').map((b) => b!.getAttribute('data-level'))).toEqual(['beginner', 'medium', 'pro']);
            expect(group!.querySelector('[data-level=pro]')!.getAttribute('aria-pressed')).toBe('true');
            // the dialog's action names stay (probes of cars 5 to 10 press gen-level-*)
            expect(group!.querySelector('[data-level=medium]')!.getAttribute('data-action')).toBe('gen-level-medium');
            group!.querySelector('[data-level=beginner]')!.click();
            expect(store.get('course.level')).toBe('beginner');
            expect(parent.querySelector('[data-testid=course-level]')!.querySelector('[data-level=beginner]')!.getAttribute('aria-pressed')).toBe('true');
            expect(dlg.model()!.request.level).toBe('beginner');
            dlg.close();
        } finally {
            g.document = keep.document;
            g.addEventListener = keep.add;
            g.removeEventListener = keep.rm;
        }
    });
});

describe('the course chip names the course\'s own level', () => {
    const track = (id: string, version = '1.0'): Pick<TrackFile, 'id' | 'generator'> => ({ id, generator: { name: 'gsfpv', version, seed: 1, params: {} } });
    it('a g2 or g3 link names its level; a hand-built or g1 course names none', () => {
        expect(chipLevel(track(courseLinkId({ ...courseAsk('pro', 'compact', false), seed: 9 })))).toBe('pro');
        expect(chipLevel(track('g2.38.mc'))).toBe('medium');
        expect(chipLevel(track('g1.12345'))).toBeNull();
        expect(chipLevel({ id: 'cd-ab12', generator: null })).toBeNull();
        expect(chipText('Course 9', 'pro', t)).toBe('Course 9 · Pro');
        expect(chipText('Course 9', 'medium', tOf(ru))).toBe('Course 9 · \u0421\u0440\u0435\u0434\u043d\u0438\u0439');
        expect(chipText('My lap', null, t)).toBe('My lap');
    });
});

// ---------------------------------------------------------------------------------------------- the table: links and rooms
const input = (walls: VoxelCollision, request: CourseRequest): PlanInput => ({
    walls, transform: IDENTITY, spawn: [0, 1, 0], scene: { id: 'abcdef12', version: 1 }, created: '2026-12-03T00:00:00.000Z', craftRadiusM: 0.0425, request, elements: true
});
/** the gates' places to the millimetre: what "gate for gate" compares */
const places = (tr: TrackFile): string => tr.gates.map((g) => g.pos.map((x) => Math.round(x * 1000)).join(',')).join(' ');
/** a fresh browser: a new profile (course.level Beginner) that opens an address */
const fresh = (address: string): { level: unknown; request: CourseRequest | null } => {
    const prefs = mkStore(new MemoryBackend());
    const link = courseOfLink(address);
    return { level: prefs.get('course.level'), request: link && link.kind === 'request' ? link.request : null };
};
/** the old g2 link's places as the base (d1f3525d) laid them; packages/tracks is the base's in this lane */
const OLD_G2 = 'g2.38.pc.27.3.-27';

describe('the table: a level travels with its course', () => {
    const walls = cityFromAbove();
    it('a link made at Pro opens the Pro course in a fresh profile (Beginner there), in Pro\'s range, the chip says Pro', () => {
        // lane fix-gen4: Here is measured from the place asked; at [27, 3, -27] the city has no Pro course by the pilot (fix-gen3
        // laid gate 1 35.5 m away from the moved anchor; now 'not-here'), so the link is made where one fits (gate 1 4.9 m)
        const ask: CourseRequest = { ...courseAsk('pro', 'compact', false), seed: 4242, anchor: [15, 3, 0] };
        const id = courseLinkId(ask);
        const there = fresh(`?scene=abcdef12&course=${id}`);
        expect(there.level).toBe('beginner');
        expect(there.request).toEqual(ask);
        const here = planCourse(input(walls, ask));
        const away = planCourse(input(walls, there.request!));
        expect(here.ok && away.ok).toBe(true);
        if (!here.ok || !away.ok) return;
        expect(places(away.track)).toBe(places(here.track));
        expect(chipLevel(away.track)).toBe('pro');
        const n = away.track.gates.length;
        expect(n).toBeGreaterThanOrEqual(away.track.laps > 1 ? LEVEL_TABLE.pro.gatesMin : 8);
        expect(n).toBeLessThanOrEqual(LEVEL_TABLE.pro.gatesMax);
    });

    it('an old g2 link lays what it laid on the base, gate for gate, whatever the opener\'s level', () => {
        const there = fresh(`?scene=abcdef12&course=${OLD_G2}`);
        expect(there.request).toEqual((parseCourseLink(OLD_G2) as { request: CourseRequest }).request);
        expect(there.request!.generation).not.toBe(3);
        const laid = planCourse(input(walls, there.request!));
        expect(laid.ok).toBe(true);
        if (laid.ok) expect(places(laid.track)).toMatchSnapshot();
    });

    it('a room: the guests (Beginner) lay the host\'s Pro course and their chips say Pro', () => {
        const host: CourseRequest = { ...courseAsk('pro', 'compact', false), seed: 777, anchor: [27, 3, 27] };
        const now: CourseNow = { on: true, source: 'generated', track: { id: courseLinkId(host), version: 1 }, seed: host.seed, request: host };
        const id = courseFor(now, [], 5);
        const ref = parseCourse(id);
        const adopted = ref ? adoptOf(ref) : null;
        const guestAsk = adopted && 'request' in adopted ? adopted.request : null;
        expect(guestAsk).toEqual(host);
        const a = planCourse(input(walls, host));
        const b = planCourse(input(walls, guestAsk!));
        expect(a.ok && b.ok).toBe(true);
        if (a.ok && b.ok) {
            expect(places(b.track)).toBe(places(a.track));
            expect([chipLevel(a.track), chipLevel(b.track)]).toEqual(['pro', 'pro']);
        }
    });
});
