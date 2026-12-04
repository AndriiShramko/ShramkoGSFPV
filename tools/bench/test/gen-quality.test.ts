// Lane w1-gentest (train 5): the pure parts of gen-quality (tools/bench/src/gen-quality-core.ts). Each part has a case
// that must fire (the negative control inside the test) beside the case that must pass. Negative control of the file:
// origin/main has no gen-quality-core.ts.
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { FIT_BUDGET_MS } from '@gsfpv/tracks';
import { runChild } from '../src/job-runner';
import { askedPlace, compareRun, decidingVersions, DEFAULT_TEMP, expectedRefusal, tempDirOf, findingOf, isoWeek, judgeCourse, lastRun, ledgerText, parseLedger, pickAnchors, rotatingScan, scanNumbers } from '../src/gen-quality-core';
import type { CourseNumbers, Expectation, RankedTile, RunLine, Thresholds } from '../src/gen-quality-core';
import { hereCells, hereKey, judgeHereCells } from '../src/gen-quality-here';
import type { HereRow } from '../src/gen-quality-here';
import { LEVEL_RULES, levelChecks } from '../src/route-measure';
import type { RouteMeasure } from '../src/route-measure';
import { craftScaleOf } from '@gsfpv/tracks';

const ROOT = join(import.meta.dirname, '../../..');
const TH = JSON.parse(readFileSync(join(ROOT, 'tools/bench/gen-quality/thresholds.json'), 'utf8')) as Thresholds;

const course = (o: Partial<CourseNumbers> = {}): CourseNumbers => ({
    scan: 'eb5f51dc', version: 'head', anchor: 'spawn', level: 'beginner', spread: 'compact', seed: 1, status: 'ok', gates: 10,
    meanRank: 0.9, goodShare: 1, poorShare: 0, minRank: 0.7, gate1ToAnchorM: 3, gatesInWalls: 0, legsInWallsPath: 0,
    legsInWallsStraight: 0, seconds: 5, anchorRank: 0.95, gate1: [0, 0, 0], ...o
});

describe('gen-quality thresholds file', () => {
    it('every threshold has a number and a why; the deadline is the page deadline', () => {
        for (const [k, v] of Object.entries(TH)) {
            if (k === 'what') continue;
            expect(typeof (v as { value: number }).value, k).toBe('number');
            expect((v as { why: string }).why.length, k).toBeGreaterThan(40);
        }
        expect(TH.secondsMax.value * 1000).toBe(FIT_BUDGET_MS);
    });
});

describe('n-route2 S3: the level rules as numbers', () => {
    const craftR = 0.15 / 1; // any radius: craftScaleOf is the same for the measure and the limits
    const k = craftScaleOf(craftR);
    // a beginner lap inside every number of LEVEL_TABLE at the craft's scale
    const good: RouteMeasure = { generation: 'route', routeScale: 1, gates: 12, minRadiusM: 8 * k, maxTurnDeg: 33.75, maxClimbM: 0.2 * k, minAirM: 2, lapM: 250 * k, startM: 6 * k, startFacingDeg: 0, nearShare: 1, spanM: 60, infeasibleLegs: 0 };
    it('every rule has its why in thresholds.json', () => {
        expect(TH.levelRules?.value).toBe(1);
        for (const r of LEVEL_RULES) expect(TH.levelRules!.rules[r]!.length, r).toBeGreaterThan(40);
    });
    it('a beginner lap by the table breaks nothing; each number past its level limit breaks level.<rule>', () => {
        expect(levelChecks(good, 'beginner', craftR).filter((c) => !c.ok)).toEqual([]);
        expect(judgeCourse(course({ laidBy: 'route', levelChecks: levelChecks(good, 'beginner', craftR) }), TH)).toEqual([]);
        const bad: [Partial<RouteMeasure>, string][] = [
            [{ maxTurnDeg: 140, generation: 'walk' }, 'level.turn'], [{ minRadiusM: 2 * k }, 'level.radius'], [{ gates: 7 }, 'level.gates'],
            [{ startM: 30 * k }, 'level.start'], [{ startFacingDeg: 40 }, 'level.start'], [{ lapM: 600 * k }, 'level.lap'], [{ maxClimbM: 3 * k }, 'level.climb']
        ];
        for (const [o, rule] of bad) expect(judgeCourse(course({ levelChecks: levelChecks({ ...good, ...o }, 'beginner', craftR) }), TH).map((b) => b.number), rule).toEqual([rule]);
        // the same 140 deg turn is a professional's: no break there
        expect(levelChecks({ ...good, maxTurnDeg: 140, gates: 14, minRadiusM: 2 * k, startM: 1.5 * k }, 'pro', craftR).filter((c) => !c.ok).map((c) => c.rule)).toEqual([]);
        // lane n-route2 S4: an open course (laps 1) is judged by the level's open row: 6 gates and 90 m hold for a beginner,
        // the same course as a lap breaks 'gates' and 'lap'; an open course of 9 gates breaks 'gates'
        const open: RouteMeasure = { ...good, gates: 6, lapM: 90 * k, closed: false };
        expect(levelChecks(open, 'beginner', craftR).filter((c) => !c.ok).map((c) => c.rule)).toEqual([]);
        expect(levelChecks({ ...open, closed: true }, 'beginner', craftR).filter((c) => !c.ok).map((c) => c.rule)).toEqual(['gates', 'lap']);
        expect(levelChecks({ ...open, gates: 9 }, 'beginner', craftR).filter((c) => !c.ok).map((c) => c.rule)).toEqual(['gates']);
    });
    it('routeShare: the share of measured courses the level route laid', () => {
        const cs = [course({ laidBy: 'route' }), course({ laidBy: 'walk' }), course({ laidBy: null })];
        expect(scanNumbers(cs, 0).routeShare).toBe(0.5);
    });
});

describe('lane fix-gen3 S4: the Here sweep judged by thresholds.json (hereFarShareMax)', () => {
    // the live check's far course (g3.iviw32 at the Tunis spawn, gate 1 41.51 m) and three courses by the pilot
    const rows: HereRow[] = [
        { key: hereKey('spawn', 'beginner', parseInt('iviw32', 36)), ok: true, seconds: 1, gates: [[41.51, 2, 0], [42, 2, 1]] },
        ...['rk5t19', 'jbfukg', 'rm9vad'].map((s) => ({ key: hereKey('spawn', 'beginner', parseInt(s, 36)), ok: true, seconds: 1, gates: [[3.8, 2, 0], [4, 2, 1]] as [number, number, number][] })),
        { key: hereKey('spawn', 'pro', 1), ok: false, note: 'not-here no lap by the pilot', seconds: 1, gates: [] }
    ];
    const cells = hereCells('887f27aa', rows, { spawn: [0, 2, 0] }).map((c) => ({ ...c, version: 'head' }));
    it('the threshold is in thresholds.json at 0 with its why', () => {
        expect(TH.hereFarShareMax?.value).toBe(0);
        expect(TH.hereFarShareMax?.why).toMatch(/iviw32/);
    });
    it('a far course breaks here.far and names its seed; a refusal with its reason is no far course', () => {
        const b = judgeHereCells(cells, TH);
        expect(b.map((x) => `${x.level} ${x.number} ${x.seed.toString(36)}`)).toEqual(['beginner here.far iviw32']);
        expect(cells.find((c) => c.level === 'pro')!.reasons).toEqual({ 'not-here': 1 });
    });
    it('courses by the pilot break nothing; a lost course breaks here.lost', () => {
        const near = hereCells('887f27aa', rows.slice(1), { spawn: [0, 2, 0] }).map((c) => ({ ...c, version: 'head' }));
        expect(judgeHereCells(near, TH)).toEqual([]);
        const lost = hereCells('887f27aa', [{ key: hereKey('good', 'medium', 7), ok: false, hang: true, seconds: 0, gates: [] }], { good: [0, 2, 0] }).map((c) => ({ ...c, version: 'head' }));
        expect(judgeHereCells(lost, TH).map((x) => x.number)).toEqual(['here.lost']);
    });
    it('lane fix-gen4: gate 1 is measured from the place asked, never from the anchor the map moved (row.ground)', () => {
        // 2f1ddf5f good, Beginner, Here before lane fix-gen4 (g4.1ossqao.bc.84.14.-72.m2): the map moved the anchor about
        // 36 m, gate 1 stood 36.58 m from the pilot and 1 m from the moved anchor
        const at: [number, number, number] = [84, 14, -72];
        const moved: [number, number, number] = [84 + 35.6, 14, -72];
        const row: HereRow = { key: hereKey('good', 'beginner', parseInt('1ossqao', 36)), ok: true, seconds: 5, gates: [[84 + 36.58, 14, -72], [125, 14, -70]], ground: moved };
        const c = hereCells('2f1ddf5f', [row], { good: at }).map((x) => ({ ...x, version: 'head' }));
        expect(c[0]!.far).toBe(1);
        expect(c[0]!.worstM).toBe(36.58);
        expect(judgeHereCells(c, TH).map((x) => x.number)).toEqual(['here.far']);
        // the answer 'not-here' there is no far course
        const no = hereCells('2f1ddf5f', [{ key: row.key, ok: false, note: 'not-here', seconds: 98, gates: [], ground: moved }], { good: at }).map((x) => ({ ...x, version: 'head' }));
        expect(judgeHereCells(no, TH)).toEqual([]);
    });
});

describe('lane fix-gen3: a refusal proved right for its place (set.json expect)', () => {
    const SET = JSON.parse(readFileSync(join(ROOT, 'tools/bench/gen-quality/set.json'), 'utf8')) as { expect?: Expectation[]; scans: Record<string, { good: { pos: number[] } | null }> };
    const add = (o: Partial<CourseNumbers> = {}): CourseNumbers => course({ scan: '887f27aa', anchor: 'add', status: 'refused', gates: 0, reason: 'no-join', at: [35.47, 2, 30.4], ...o });
    it('set.json names the Add here refusal on 887f27aa at its good anchor, with its why and its proof', () => {
        const e = (SET.expect ?? []).find((x) => x.scan === '887f27aa' && x.anchor === 'add');
        expect(e?.refusal).toBe('no-join');
        expect(e!.at).toEqual(SET.scans['887f27aa']!.good!.pos);
        expect(e!.why.length).toBeGreaterThan(80);
        expect(e!.proof).toMatch(/fix-gen3/);
    });
    it('that refusal is no break; another reason, another place, another anchor or scan still breaks refusal', () => {
        const ex = SET.expect ?? [];
        expect(judgeCourse(add(), TH, ex)).toEqual([]);
        expect(judgeCourse(add({ reason: 'no-room' }), TH, ex).map((b) => b.number)).toEqual(['refusal']);
        expect(judgeCourse(add({ reason: null }), TH, ex).map((b) => b.number)).toEqual(['refusal']);
        expect(judgeCourse(add({ at: [0, 2, 0] }), TH, ex).map((b) => b.number)).toEqual(['refusal']);
        expect(judgeCourse(add({ anchor: 'good' }), TH, ex).map((b) => b.number)).toEqual(['refusal']);
        expect(judgeCourse(add({ scan: 'eb5f51dc' }), TH, ex).map((b) => b.number)).toEqual(['refusal']);
        // without the expectation the same refusal breaks (the threshold itself is unchanged: refusalsMax 0)
        expect(judgeCourse(add(), TH).map((b) => b.number)).toEqual(['refusal']);
        expect(TH.refusalsMax.value).toBe(0);
        // a course laid there is judged as always (the expectation is no pass for its numbers)
        expect(judgeCourse(add({ status: 'ok', gates: 10, reason: null, gatesInWalls: 1 }), TH, ex).map((b) => b.number)).toEqual(['gatesInWalls']);
        expect(expectedRefusal(add(), ex)?.refusal).toBe('no-join');
    });
    it('lane fix-gen4: Here at the good place of 2f1ddf5f answers not-here (proved), no break; a course laid there far still breaks', () => {
        const ex = SET.expect ?? [];
        const e = ex.find((x) => x.scan === '2f1ddf5f' && x.anchor === 'good');
        expect(e?.refusal).toBe('not-here');
        expect(e!.at).toEqual(SET.scans['2f1ddf5f']!.good!.pos);
        expect(e!.proof).toMatch(/fix-gen4/);
        const here = (o: Partial<CourseNumbers> = {}): CourseNumbers => course({ scan: '2f1ddf5f', anchor: 'good', status: 'refused', gates: 0, reason: 'not-here', at: [84.3, 13.7, -72.3], here: true, ...o });
        expect(judgeCourse(here(), TH, ex)).toEqual([]);
        expect(judgeCourse(here({ reason: 'no-room' }), TH, ex).map((b) => b.number)).toEqual(['refusal']);
        expect(judgeCourse(here({ status: 'ok', gates: 12, reason: null, gate1ToAnchorM: 36.58 }), TH, ex).map((b) => b.number)).toEqual(['gate1ToAnchorM']);
    });
    it('lane fix-gen4: gate 1 is measured from the place as the page asks it (whole metres, askedPlace)', () => {
        expect(askedPlace([84.3, 13.7, -72.3])).toEqual([84, 14, -72]);
        expect(askedPlace([-0.4, 2, 0.2]).map((v) => Object.is(v, -0))).toEqual([false, false, false]);
        // a gate 1 the plan laid 10 m from the asked place [10, 0, 0] is no far course though 10.4 m from [9.6, 0, 0]
        const c = hereCells('70b50d42', [{ key: hereKey('poor', 'pro', 1), ok: true, seconds: 1, gates: [[20, 0, 0]] }], { poor: [9.6, 0, 0] });
        expect(c[0]!.far).toBe(0);
    });
});

describe('judgeCourse', () => {
    it('a good course breaks nothing', () => {
        expect(judgeCourse(course(), TH)).toEqual([]);
    });
    it('gate 1 far from a usable anchor breaks gate1ToAnchorM and names the course', () => {
        const b = judgeCourse(course({ gate1ToAnchorM: 540.6 }), TH);
        expect(b).toEqual([{ scan: 'eb5f51dc', version: 'head', level: 'beginner', spread: 'compact', seed: 1, anchor: 'spawn', number: 'gate1ToAnchorM', value: 540.6, limit: 10 }]);
    });
    it('gate 1 far from an unusable (poor) anchor is not a gate1 break', () => {
        expect(judgeCourse(course({ anchor: 'poor', anchorRank: 0.05, gate1ToAnchorM: 80, minRank: 0.3 }), TH)).toEqual([]);
    });
    it('poor tiles: no anchor allows any (lane w1-forbid: the poor anchor and Add here too); the poor anchor needs every gate better than its own tile', () => {
        expect(judgeCourse(course({ poorShare: 0.1 }), TH).map((b) => b.number)).toEqual(['poorShare']);
        expect(judgeCourse(course({ anchor: 'good', poorShare: 0.1 }), TH).map((b) => b.number)).toEqual(['poorShare']);
        expect(judgeCourse(course({ anchor: 'add', poorShare: 0.1 }), TH).map((b) => b.number)).toEqual(['poorShare']);
        expect(judgeCourse(course({ anchor: 'poor', anchorRank: 0.1, poorShare: 0, minRank: 0.3, gate1ToAnchorM: 50 }), TH)).toEqual([]);
        expect(judgeCourse(course({ anchor: 'poor', anchorRank: 0.1, poorShare: 0.5, minRank: 0.12, gate1ToAnchorM: 50 }), TH).map((b) => b.number)).toEqual(['poorShare']);
        expect(judgeCourse(course({ anchor: 'poor', anchorRank: 0.1, poorShare: 0.5, minRank: 0.05, gate1ToAnchorM: 50 }), TH).map((b) => b.number)).toEqual(['poorShare', 'minRankAtPoorAnchor']);
    });
    it('lane w1-forbid: asked on a poor tile, gate 1 within 10 m of the nearest usable tile, else gate1ToUsableM breaks', () => {
        expect(judgeCourse(course({ anchor: 'poor', anchorRank: 0.1, minRank: 0.3, gate1ToAnchorM: 14, gate1ToUsableM: 4 }), TH)).toEqual([]);
        expect(judgeCourse(course({ anchor: 'poor', anchorRank: 0.1, minRank: 0.3, gate1ToAnchorM: 40, gate1ToUsableM: 31 }), TH).map((b) => b.number)).toEqual(['gate1ToUsableM']);
        // a usable anchor is judged by gate1ToAnchorM alone
        expect(judgeCourse(course({ gate1ToAnchorM: 3, gate1ToUsableM: 31 }), TH)).toEqual([]);
    });
    it('lane fix-gen4: a Here course (here) is judged from the place asked at the poor anchor too; other choices keep w1-forbid', () => {
        const poorHere = course({ anchor: 'poor', anchorRank: 0.1, minRank: 0.3, gate1ToAnchorM: 14, gate1ToUsableM: 4, here: true });
        expect(judgeCourse(poorHere, TH).map((b) => b.number)).toEqual(['gate1ToAnchorM']);
        expect(judgeCourse({ ...poorHere, gate1ToAnchorM: 6 }, TH)).toEqual([]);
        // the whole scan (not Here) at the same place: w1-forbid's rule, from the nearest usable tile
        expect(judgeCourse({ ...poorHere, here: false, spread: 'wide' }, TH)).toEqual([]);
        // a usable anchor: the same either way
        expect(judgeCourse(course({ anchor: 'good', gate1ToAnchorM: 36.58, here: true }), TH).map((b) => b.number)).toEqual(['gate1ToAnchorM']);
    });
    it('walls, path legs, seconds, refusal and hang each break', () => {
        expect(judgeCourse(course({ gatesInWalls: 1, legsInWallsPath: 2, seconds: 121 }), TH).map((b) => b.number).sort()).toEqual(['gatesInWalls', 'legsInWallsPath', 'seconds']);
        expect(judgeCourse(course({ status: 'refused', gates: 0, meanRank: null, gate1ToAnchorM: null }), TH).map((b) => b.number)).toEqual(['refusal']);
        expect(judgeCourse(course({ status: 'hang', gates: 0, seconds: 150 }), TH).map((b) => b.number)).toEqual(['hang', 'seconds']);
        // a child that died (a broken import) is a crash, never a quiet refusal
        expect(judgeCourse(course({ status: 'crash', gates: 0, seconds: 0 }), TH).map((b) => b.number)).toEqual(['crash']);
        // straight legs through walls are a second column, never a break
        expect(judgeCourse(course({ legsInWallsStraight: 5 }), TH)).toEqual([]);
    });
});

describe('scan numbers and the ledger', () => {
    const cs = [course(), course({ seed: 2, gate1: [3, 0, 4], meanRank: 0.5, gates: 10, poorShare: 0.2 }), course({ anchor: 'good', gate1ToAnchorM: 7 }), course({ status: 'refused', gates: 0, meanRank: null })];
    const n = scanNumbers(cs, 2);
    it('pools the gates, keeps the medians per anchor and the start spread', () => {
        expect(n.meanRank).toBe(0.77);
        expect(n.poorShare).toBe(0.07);
        expect(n.medGate1ToGoodM).toBe(7);
        expect(n.spawnStartSpreadM).toBe(5);
        expect(n.refusals).toBe(1);
        expect(n.breaks).toBe(2);
    });
    it('lane w1-forbid: the Add here case and the poor anchor\'s distance to the nearest usable tile have their medians', () => {
        const m = scanNumbers([...cs, course({ anchor: 'add', gate1ToAnchorM: 6 }), course({ anchor: 'poor', anchorRank: 0.1, gate1ToAnchorM: 20, gate1ToUsableM: 4 })], 0);
        expect(m.medGate1ToAddM).toBe(6);
        expect(m.medGate1ToUsableAtPoorM).toBe(4);
        expect(n.medGate1ToAddM).toBeNull();
    });
    const last: RunLine = { kind: 'run', date: '2026-11-27', commit: 'aaaa', set: 'quick', scan: 'eb5f51dc', version: 'head', numbers: { ...n, meanRank: 0.5, refusals: 0, hangs: 0 }, verdict: 'fail' };
    it('compares number by number with the last line of the same scan, set and version', () => {
        const other: RunLine = { ...last, set: 'full', numbers: { ...n, meanRank: 0.99 } };
        const ledger = parseLedger([ledgerText(last), ledgerText(other), 'not json', ledgerText(findingOf('eb5f51dc gate 1 in a field', '2026-11-28', 'bbbb'))].join('\n'));
        expect(ledger).toHaveLength(3);
        const l = lastRun(ledger, 'eb5f51dc', 'quick', 'head');
        expect(l?.set).toBe('quick');
        const c = compareRun(n, l);
        expect(c.meanRank).toBe('better');
        expect(c.refusals).toBe('worse');
        expect(c.gatesInWalls).toBe('same');
        expect(c.spawnStartSpreadM).toBeUndefined(); // informative only
        expect(compareRun(n, lastRun(ledger, 'eb5f51dc', 'quick', 'ref:078805f0')).meanRank).toBe('new');
    });
    it('a ledger line is one ASCII line; a finding needs a scan and a text', () => {
        const t = ledgerText(findingOf('  887f27aa   gates\nover the roof é ', '2026-11-28', 'cccc'));
        expect(t).not.toMatch(/[^\x20-\x7e]/);
        expect(JSON.parse(t)).toEqual({ kind: 'finding', date: '2026-11-28', commit: 'cccc', scan: '887f27aa', text: 'gates over the roof ?' });
        expect(() => findingOf('887f27aa', '2026-11-28', 'c')).toThrow();
    });
});

describe('the rotating scan', () => {
    const pool = ['887f27aa', '7a475d38', 'b11e45d1', '0230d903', 'eb5f51dc'];
    const fixed = ['887f27aa', 'eb5f51dc'];
    it('ISO weeks across a year boundary', () => {
        expect(isoWeek(new Date('2026-11-28T12:00:00Z'))).toEqual({ year: 2026, week: 48 });
        expect(isoWeek(new Date('2027-01-01T12:00:00Z'))).toEqual({ year: 2026, week: 53 });
        expect(isoWeek(new Date('2027-01-04T12:00:00Z'))).toEqual({ year: 2027, week: 1 });
    });
    it('one scan a week, never a fixed one, and it moves with the week', () => {
        const mon = rotatingScan(pool, fixed, new Date('2026-11-23T12:00:00Z'));
        expect(rotatingScan(pool, fixed, new Date('2026-11-29T12:00:00Z'))).toBe(mon);
        expect(fixed).not.toContain(mon);
        const next = rotatingScan(pool, fixed, new Date('2026-11-30T12:00:00Z'));
        expect(next).not.toBe(mon);
        const seen = new Set([0, 7, 14, 21].map((d) => rotatingScan(pool, fixed, new Date(Date.UTC(2026, 10, 23 + d, 12)))));
        expect(seen.size).toBe(3); // every scan of the pool within three weeks
        expect(rotatingScan(fixed, fixed, new Date())).toBeNull();
    });
});

describe('the anchor kinds', () => {
    // a 100 x 100 m field of 2 m tiles: rich in the middle (rank 0.95), a ring of 0.6 at 30-60 m, poor (0.1) beyond 70 m
    const tiles: RankedTile[] = [];
    for (let x = -100; x <= 100; x += 2) for (let z = -100; z <= 100; z += 2) {
        const d = Math.hypot(x, z);
        tiles.push({ x, z, rank: d < 30 ? 0.95 : d <= 60 ? (x > 0 ? 0.8 : 0.6) : d < 70 ? 0.4 : 0.1 });
    }
    it('good: the richest tile 30-60 m out; poor: the nearest poor tile at least 15 m out', () => {
        const a = pickAnchors(tiles, [0, 1, 0], TH.poorRank.value);
        expect(a.good!.rank).toBe(0.8);
        expect(a.good!.distM).toBeGreaterThanOrEqual(30);
        expect(a.good!.distM).toBeLessThanOrEqual(60);
        expect(a.poor!.rank).toBeLessThan(TH.poorRank.value);
        expect(a.poor!.distM).toBeGreaterThanOrEqual(70);
        expect(a.poor!.distM).toBeLessThan(72);
    });
    it('a room (nothing 30 m out): the farthest good tile; no poor tile: none', () => {
        const room = tiles.filter((t) => Math.hypot(t.x, t.z) < 12).map((t) => ({ ...t, rank: 0.9 }));
        const a = pickAnchors(room, [0, 1, 0], TH.poorRank.value);
        expect(a.good!.distM).toBeGreaterThan(10);
        expect(a.poor).toBeNull();
        // negative control: a poor tile next to the spawn is not the fringe
        const near = [...room, { x: 1, z: 1, rank: 0.05 }, { x: 9, z: 0, rank: 0.05 }];
        expect(pickAnchors(near, [0, 1, 0], TH.poorRank.value).poor!.x).toBe(9);
    });
});

describe('the temp folder', () => {
    it('--temp gives the run its own folder; without it the default', () => {
        expect(tempDirOf(['node', 'gen-quality.ts', '--set', 'quick', '--temp', 'U:\\Temp\\mine\\'])).toBe('U:/Temp/mine');
        expect(tempDirOf(['node', 'gen-quality.ts', '--set', 'quick'])).toBe(DEFAULT_TEMP);
        expect(readFileSync(join(ROOT, 'tools/bench/src/gen-quality.ts'), 'utf8')).toMatch(/const TEMP = tempDirOf\(process\.argv\)/);
    });
});

describe('the versions that decide the exit code', () => {
    it('head decides when it runs; a control or an old commit alone decides itself', () => {
        expect(decidingVersions(['head', 'ref:078805f0'])).toEqual(['head']);
        // negative control: without head the breaks of the version asked for must count (else a control never fails)
        expect(decidingVersions(['control:poor-tiles'])).toEqual(['control:poor-tiles']);
        expect(decidingVersions(['ref:078805f0', 'old'])).toEqual(['ref:078805f0', 'old']);
    });
});

describe('the one hang-safe runner', () => {
    it('gen-quality and gen4-place-audit both use job-runner.ts and neither keeps its own child protocol', () => {
        for (const f of ['gen-quality.ts', 'gen4-place-audit.ts']) {
            const src = readFileSync(join(ROOT, 'tools/bench/src', f), 'utf8');
            expect(src, f).toMatch(/from '\.\/job-runner'/);
            // no second BEGIN parser and no second job deadline: the protocol lives in job-runner.ts only
            expect(src, f).not.toMatch(/\/\^BEGIN|killed = true/);
        }
    });

    it('a PREP set-up has a clock of its own: Add here\'s base course does not eat the job\'s deadline (7a475d38: 45 s + 120 s > 150 s)', async () => {
        // job a, then job b's set-up (PREP), then job b (BEGIN), each 0.6 of the deadline: a's clock running on over b's set-up kills it
        const dir = mkdtempSync(join(tmpdir(), 'w1-forbid-runner-'));
        const child = join(dir, 'child.mjs');
        const doneB = join(dir, 'done-b');
        writeFileSync(child, [
            "import { writeFileSync } from 'node:fs';",
            'const wait = (ms) => new Promise((r) => setTimeout(r, ms));',
            "console.log('BEGIN a'); await wait(900); console.log('DONE a');",
            `console.log('PREP b'); await wait(900); console.log('BEGIN b'); await wait(900); writeFileSync(${JSON.stringify(doneB)}, 'b'); console.log('DONE b');`
        ].join('\n'));
        const lost: (string | null)[] = [];
        const n = await runChild({ label: 'test', args: [], hangMs: 1500, script: child, maxLost: 1, lost: (k) => lost.push(k) });
        const finished = existsSync(doneB);
        rmSync(dir, { recursive: true, force: true });
        expect(finished).toBe(true);
        expect(lost).toEqual([]);
        expect(n).toBe(0);
    }, 20_000);
});

describe('the judge stays independent of the generator', () => {
    it('splat-rank.ts imports nothing from @gsfpv/tracks', () => {
        const src = readFileSync(join(ROOT, 'tools/bench/src/splat-rank.ts'), 'utf8');
        expect(src).not.toMatch(/from '@gsfpv\/tracks|packages\/tracks/);
        expect(readFileSync(join(ROOT, 'tools/bench/src/gen-quality-core.ts'), 'utf8')).not.toMatch(/^import .*tracks/m);
    });
});
