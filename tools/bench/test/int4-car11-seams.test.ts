// Integration car 11 (train 5): lane n-level2 (the one level switch: the pause menu's Course row, the Generate window, the
// course chip; the editor's Generate and Add by the route) against the lanes it meets:
// - n-save (car 7): a gate the editor's Add puts on a route course's leg (placeCandidates with the route, the page's filter:
//   placeWarnings at the course's level and the check worker's addClear) is a gate the Save verdict names nothing about
//   (courseWarnings of the whole course: in-scan, under-ground, same-place, too-close, wrong-way; saveVerdict's blockers).
// - menu4 (Simple / Sim / Expert): the Course row is a row of the summary panel, drawn at every menu level; a pilot of the
//   plain menu (level 'first') finds the switch without "More".
// - the tutorial's first visit (tutor lanes, cars 4 and 5): a fresh profile is Beginner, the setting is shown at the first
//   menu level, and no first-visit module imports the switch (no new screen or question).
// - w1-dialog (car 7): the editor's Generate with the dialog's Add here starts no wait (the old gates stay).
// - the four locale files: every word of the row and of Add's 'placing' line, the {level} placeholder kept.
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { courseWarnings, edit, isRouteCourse, marginOf, openEditor, planCourse, route, routeGates, saveVerdict, toTrackV1, upgradeTrack, wallsCheck } from '../../../packages/tracks/src';
import type { Course, CourseRequest, PlanInput, TrackFile } from '../../../packages/tracks/src';
import { IDENTITY } from '../../../packages/tracks/test/worlds';
import { cityFromAbove } from '../../../packages/tracks/test/scan-worlds';
import { SCHEMA } from '../../../packages/prefs/src';
import type { MenuLevel, SettingDef } from '../../../packages/prefs/src';
import { KEYMAP } from '../../../packages/prefs/src/keymap';
import { KeyRouter } from '../../../apps/fly/src/app/keys';
import { addAction, addLift, placeCandidates, type Placement } from '../../../apps/fly/src/course/editor/add-place';
import { addClear, type AddTry } from '../../../apps/fly/src/course/editor/check-core';
import { gateFlownPose, type V3 } from '../../../apps/fly/src/course/editor/drag';
import { placeWarnings, type RouteRule } from '../../../apps/fly/src/course/editor/warn';
import { regenStart } from '../../../apps/fly/src/course/editor/regen-wait';
import { pathRouteOf } from '../../../apps/fly/src/course/light-path';
import { LOWER_SHARE } from '../../../apps/fly/src/course/light-path-geom';
import en from '../../../packages/i18n/locales/fly/course/en.json';
import es from '../../../packages/i18n/locales/fly/course/es.json';
import pl from '../../../packages/i18n/locales/fly/course/pl.json';
import ru from '../../../packages/i18n/locales/fly/course/ru.json';

const ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const COURSE_TS = readFileSync(`${ROOT}apps/fly/src/app/builtin/course.ts`, 'utf8');

const walls = cityFromAbove();
const TR = IDENTITY as unknown as [number, number, number, number];
const CRAFT = 0.0425;

/** the course the pause row's Pro lays (course.ts buildAtLevel: courseAsk compact from the pilot's place, generation 3) */
function laid(level: CourseRequest['level']): TrackFile {
    const request: CourseRequest = { seed: 4242, level, spread: 'compact', anyQuality: false, anchor: [27, 3, -27], generation: 3, forbid: 'mass' };
    const input: PlanInput = { walls, transform: IDENTITY, spawn: [0, 1, 0], scene: { id: 'abcdef12', version: 1 }, created: '2026-12-03T00:00:00.000Z', craftRadiusM: CRAFT, request, elements: false };
    const r = planCourse(input);
    if (!('track' in r) || !r.track) throw new Error(`no ${level} course on cityFromAbove`);
    return r.track as TrackFile;
}

/** the page's addTry (course.ts): the edit, the live warnings at the course's rule, the few gates the worker checks */
function addTry(course: Course, p: Placement, margin: number, rule: RouteRule): AddTry | null {
    const st = openEditor(course, () => [], 0);
    const full = edit(st, addAction(p.pos, p.quat, TR, p.after), () => []);
    if (!full.ok) return null;
    const c = full.state.course;
    const gates = c.gates;
    const old = new Set(course.gates.map((g) => g.id));
    const k0 = gates.findIndex((g) => !old.has(g.id));
    if (k0 < 0) return null;
    if (placeWarnings(c, k0, gateFlownPose(gates[k0]!, TR), TR, walls, margin, rule).length > 0) return null;
    const closed = c.laps > 1;
    const sub = gates.slice(Math.max(0, k0 - 1), Math.min(gates.length, k0 + 2));
    if (k0 + 1 >= gates.length && closed && gates.length > sub.length) sub.push(gates[0]!);
    const nextId = k0 + 1 < gates.length ? gates[k0 + 1]!.id : closed ? gates[0]!.id : null;
    return { course: { ...c, gates: sub, laps: 1 }, fresh: [gates[k0]!.id], nextId, empty: false };
}

describe('car 11 seam: a gate Add puts on a route leg is one the Save verdict names nothing about (n-save)', () => {
    for (const level of ['beginner', 'pro'] as const) {
        it(`${level}: every leg clicked at its route's middle`, () => {
            const track = laid(level);
            expect(isRouteCourse(track)).toBe(true);
            const course = upgradeTrack(track);
            const margin = marginOf(track);
            const p = pathRouteOf({ track, craftRadiusM: CRAFT, walls: { col: walls, transform: TR } }, level, track.laps > 1);
            const rule: RouteRule = { limits: p.limits, walls: p.walls };
            const rg = routeGates(toTrackV1(course), TR);
            const pts = route(rg, rule.limits, rule.walls).points;
            const lowerM = LOWER_SHARE * Math.min(...rg.map((g) => g.openingM));
            const st = openEditor(course, () => [], 0);
            const lift = addLift(st, TR, margin);
            const check = wallsCheck(walls, IDENTITY, margin, CRAFT);
            const report: string[] = [];
            let placed = 0;
            for (let leg = 0; leg < course.gates.length - 1; leg++) {
                const on = pts.filter((q) => q.leg === leg);
                if (on.length < 3) continue;
                const mid = on[Math.floor(on.length / 2)]!;
                const o: V3 = [mid.pos[0], mid.pos[1] + 6, mid.pos[2] + 6];
                const l = Math.hypot(mid.pos[0] - o[0], mid.pos[1] - o[1], mid.pos[2] - o[2]);
                const d: V3 = [(mid.pos[0] - o[0]) / l, (mid.pos[1] - o[1]) / l, (mid.pos[2] - o[2]) / l];
                const cands = placeCandidates(st, TR, { o, d, hit: l + 15 }, lift, { route: pts.map((q) => ({ pos: q.pos as V3, tangent: q.tangent as V3, leg: q.leg, s: q.s })), lowerM });
                const chosen = cands.find((c) => {
                    const at = addTry(course, c, margin, rule);
                    return at !== null && addClear(check(at.course), at);
                });
                if (!chosen) {
                    // no place on the leg the page accepts: a short leg (one place, too near its gates) whose place warns
                    // (sharp-turn or too-close); the page adds the clicked place and says why. Nothing to contradict.
                    const c0 = cands[0]!;
                    const full = edit(st, addAction(c0.pos, c0.quat, TR, c0.after), () => []);
                    const cc = full.ok ? full.state.course : null;
                    const k0 = cc ? cc.gates.findIndex((g) => !course.gates.some((x) => x.id === g.id)) : -1;
                    const w = cc ? placeWarnings(cc, k0, gateFlownPose(cc.gates[k0]!, TR), TR, walls, margin, rule) : [];
                    report.push(`leg ${leg}: refused (${cands.length} place, ${w.map((x) => x.code).join(',')})`);
                    expect(!full.ok || w.length > 0, `leg ${leg}`).toBe(true);
                    continue;
                }
                const out = edit(st, addAction(chosen.pos, chosen.quat, TR, chosen.after), () => []);
                expect(out.ok).toBe(true);
                if (!out.ok) continue;
                const c = out.state.course;
                const fresh = c.gates.find((g) => !course.gates.some((x) => x.id === g.id))!;
                const warned = courseWarnings(c, { col: walls, transform: TR, margin, craftRadiusM: CRAFT }).filter((w) => w.gates.includes(fresh.id) && w.kind !== 'leg-blocked');
                const verdict = saveVerdict(c, check(c), warned.flatMap((w) => w.gates.map((gate) => ({ code: w.kind, gate }))));
                report.push(`leg ${leg}: ${warned.map((w) => w.kind).join(',') || 'none'} blockers ${verdict.blockers.length}`);
                expect(warned.map((w) => w.kind), `leg ${leg}`).toEqual([]);
                placed++;
            }
            console.log(`car11 ${level}: ${report.join('; ')}`);
            // the Pro course's legs are long enough for the route's places; the Beginner course of this small world has legs
            // of 2 to 3 m (one place each), which the page's own warning refuses
            if (level === 'pro') expect(placed).toBeGreaterThanOrEqual(3);
        });
    }
});

describe('car 11 seam: the Course row at every menu level (menu4)', () => {
    afterEach(() => {
        vi.doUnmock('../../../apps/fly/src/ui/pause');
        vi.unstubAllGlobals();
    });

    it('a pilot of the plain menu (first) gets the row in the summary panel, not under "More"', async () => {
        vi.resetModules();
        const draws: { rows: unknown[]; more: string[] }[] = [];
        vi.doMock('../../../apps/fly/src/ui/pause', () => ({
            pauseMenu: (_ui: unknown, entries: { id: string; more?: boolean }[], _p: unknown, _c: unknown, _s: unknown, rows: unknown[]) => {
                draws.push({ rows: [...rows], more: entries.filter((e) => e.more).map((e) => e.id) });
                return () => undefined;
            }
        }));
        vi.stubGlobal('location', { search: '', pathname: '/fly/', href: 'http://127.0.0.1/fly/', origin: 'http://127.0.0.1' });
        vi.stubGlobal('document', { cookie: '', documentElement: { lang: '' }, visibilityState: 'visible', querySelector: () => null });
        const { PauseMenu } = await import('../../../apps/fly/src/app/menu');
        for (const level of ['first', 'sim', 'expert'] as MenuLevel[]) {
            const menu = new PauseMenu({} as HTMLElement, new KeyRouter({ map: KEYMAP, isText: () => false }), { pause: () => undefined, resume: () => undefined }, { level: () => level, showAll: () => undefined });
            const row = { testid: 'course-level-row' };
            menu.addRow(() => row as unknown as HTMLElement);
            menu.add({ id: 'pause.course', action: null, labelKey: 'x', order: 72, section: 'tools', run: () => undefined });
            menu.open();
            const d = draws.at(-1)!;
            expect(d.rows, level).toEqual([row]);
            // the Generate item is a sim item: under "More" at first, the switch is not
            expect(d.more.includes('pause.course'), level).toBe(level === 'first');
            menu.close();
        }
    });

    it('course.ts gives the switch as a summary row (never an item that a level folds away)', () => {
        expect(COURSE_TS).toMatch(/ctx\.menu\.addRow\(\(\) => levelRow\(\{/);
    });
});

describe('car 11 seam: the first visit (the tutorial) meets no new screen or question', () => {
    it('a fresh profile is Beginner (in Settings the row is a sim row; the pause row above is the plain pilot\'s way)', () => {
        const def = SCHEMA.byId.get('course.level') as SettingDef & { default: unknown; level?: string };
        expect(def.default).toBe('beginner');
        expect(def.level).toBe('sim');
    });

    it('no first-visit or tutorial module imports the switch', () => {
        const dirs = ['apps/fly/src/tutor', 'apps/fly/src/first', 'apps/fly/src/onboarding'].map((d) => `${ROOT}${d}`);
        const files: string[] = [];
        for (const d of dirs) {
            try { for (const f of readdirSync(d, { recursive: true }) as string[]) if (/\.ts$/.test(f)) files.push(`${d}/${f}`); } catch { /* no such folder */ }
        }
        const users = files.filter((f) => /level-switch/.test(readFileSync(f, 'utf8')));
        expect(users).toEqual([]);
    });
});

describe('car 11 seam: the editor\'s Generate with Add here keeps the gates (w1-dialog)', () => {
    it('Add here starts no wait; Build empties the editor', () => {
        const before = { gates: [1, 2, 3] };
        expect(regenStart(before, true, true, 'generated', 1)).toBeNull();
        expect(regenStart(before, false, true, 'generated', 1)?.before).toBe(before);
        expect(COURSE_TS).toMatch(/waitInEditor\(regenStart\(ed \? trackNow\(\) : null, add, busy,/);
        expect(COURSE_TS).toMatch(/build: \(r, add, said\) => \{/);
    });
});

describe('car 11 seam: the four locales', () => {
    const KEYS = ['course.level.title', 'course.level.confirm', 'course.level.keep', 'course.level.build', 'course.edit.placing'];
    for (const [lang, words] of Object.entries({ en, es, pl, ru } as Record<string, Record<string, string>>)) {
        it(`${lang}: the row's words and Add's line, {level} kept`, () => {
            for (const k of KEYS) expect(words[k], `${lang} ${k}`).toBeTruthy();
            expect(words['course.level.confirm']).toContain('{level}');
            expect(words['course.level.build']).toContain('{level}');
            if (lang !== 'en') for (const k of KEYS) expect(words[k], `${lang} ${k}`).not.toBe((en as Record<string, string>)[k]);
        });
    }
});
