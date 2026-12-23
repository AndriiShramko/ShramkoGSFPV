// Lane m90-gen S2 (the owner's message 90 of 2026-12-20: "sometimes the obstacles are generated very close to each other.
// I would like the generation settings to let me set the minimum distance between obstacles and the maximum distance").
// A course request may carry the pilot's distances between gates (CourseRequest.gaps, flown m). Then every two neighbouring
// gates stand within [min, max] by the generator's own leg measure (legsWithinServer: gate centre to gate centre, the last
// to the first when the course has laps) and every two gates at least min apart, or the answer is 'gaps' (the not-fit box
// naming them). Without distances every request and link is exactly as before. The link carries them ('.d<min>-<max>').
// The scan part needs the baked voxels of 2f1ddf5f (gen-quality's BAKED folder) with its mass map and of d752c7bd (lane
// m87-fit's bake) and M90_SCANS=1: skipped otherwise (CI, the gates' vitest run). Log: M90_LOG=<file> writes one line a plan.
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { openVoxelCollision } from '@gsfpv/collision';
import type { VoxelMetadata } from '@gsfpv/collision';
import { compileParams } from '@gsfpv/sim-core';
import { FIT_BUDGET_MS, courseAnchor, courseLinkId, densityFromJson, flownCollision, gapScales, gapsHold, gapsValid, levelGaps, parseCourseLink, planCourse } from '@gsfpv/tracks';
import type { CourseGaps, CourseLevel, CourseRequest, PlanAnswer, SceneTransform, SplatDensity, TrackFile, VoxelCollision } from '@gsfpv/tracks';
import { REPO } from '../src/evidence';

/** the test's own measure: gate centre to gate centre, flown m (identity rotation: flown = s * pos + t) */
function measured(t: TrackFile): { legs: number[]; pairMin: number } {
    const s = t.transform[0];
    const g = t.gates.map((x) => x.pos);
    const d = (a: number, b: number): number => Math.hypot(g[a]![0]! - g[b]![0]!, g[a]![1]! - g[b]![1]!, g[a]![2]! - g[b]![2]!) * s;
    const legs: number[] = [];
    for (let i = 0; i + 1 < g.length; i++) legs.push(d(i, i + 1));
    if ((t.laps ?? 1) > 1 && g.length > 2) legs.push(d(g.length - 1, 0));
    let pairMin = Infinity;
    for (let i = 0; i < g.length; i++) for (let j = i + 1; j < g.length; j++) pairMin = Math.min(pairMin, d(i, j));
    return { legs, pairMin };
}

describe('m90-gen: the pilot\'s distances between gates in the request and the link', () => {
    const base: CourseRequest = { seed: 12345, level: 'medium', spread: 'compact', anyQuality: false, anchor: [84, 14, -72], forbid: 'mass', generation: 4 };

    it('a link without distances is exactly as before; with them it ends in .d<min>-<max> and opens the same request', () => {
        expect(courseLinkId(base)).toBe('g4.9ix.mc.84.14.-72.m2');
        const asked: CourseRequest = { ...base, gaps: { minM: 8, maxM: 20 } };
        const id = courseLinkId(asked);
        expect(id).toBe('g4.9ix.mc.84.14.-72.m2.d8-20');
        const back = parseCourseLink(id);
        expect(back?.kind === 'request' ? back.request : null).toEqual(asked);
        const old = parseCourseLink('g4.9ix.mc.84.14.-72.m2');
        expect(old?.kind === 'request' ? old.request.gaps : 'none').toBeUndefined();
        expect(parseCourseLink('g4.9ix.mc.84.14.-72.d15-40')?.kind).toBe('request');
    });

    it('an Add here part carries its own distances; distances out of bounds name no course', () => {
        const add = courseLinkId({ ...base, gaps: { minM: 15, maxM: 40 } }).slice(3);
        const l = parseCourseLink(`g4.9ix.mc.84.14.-72.m2_${add}`);
        expect(l?.kind === 'request' ? l.adds[0]!.gaps : null).toEqual({ minM: 15, maxM: 40 });
        for (const bad of ['d0-20', 'd8-61', 'd30-12']) expect(parseCourseLink(`g4.9ix.mc.84.14.-72.m2.${bad}`)).toBeNull();
        // lane m92-gen: 'from 20 to 20' is an ask too
        expect(parseCourseLink('g4.9ix.mc.84.14.-72.m2.d20-20')).not.toBeNull();
        expect(gapsValid({ minM: 8, maxM: 9 })).toBe(true);
        expect(gapsValid({ minM: 8.5, maxM: 20 })).toBe(false);
    });

    it('gapsHold judges neighbouring legs (the closing one of a lap too) and every pair', () => {
        const tr = (pos: [number, number, number][], laps: number, s = 1): TrackFile => ({ transform: [s, 0, 0, 0], laps, gates: pos.map((p) => ({ pos: p })) }) as unknown as TrackFile;
        const g: CourseGaps = { minM: 8, maxM: 20 };
        expect(gapsHold(tr([[0, 0, 0], [10, 0, 0], [20, 0, 0]], 1), g)).toBe(true);
        expect(gapsHold(tr([[0, 0, 0], [10, 0, 0], [20, 0, 0]], 3), g)).toBe(true);
        expect(gapsHold(tr([[0, 0, 0], [10, 0, 0], [31, 0, 0]], 1), g)).toBe(false);
        expect(gapsHold(tr([[0, 0, 0], [15, 0, 0], [15, 0, 15], [3, 0, 3]], 1), g)).toBe(false);
        expect(gapsHold(tr([[0, 0, 0], [15, 0, 0], [30, 0, 0]], 3), g)).toBe(false);
        expect(gapsHold(tr([[0, 0, 0], [5, 0, 0]], 1, 2), g)).toBe(true);
        expect(gapsHold(tr([[0, 0, 0], [1, 0, 0]], 1), undefined)).toBe(true);
        const sc = gapScales([{ pos: [0, 0, 0] }, { pos: [10, 0, 0] }, { pos: [10, 0, 10] }], false, g, 0)!;
        expect(sc.lo).toBeCloseTo(0.8);
        expect(sc.hi).toBeCloseTo(20 / Math.hypot(10, 10));
        expect(levelGaps('beginner')).toEqual({ minM: 12, maxM: 49 });
    });
});

const FIVE_INCH = compileParams(JSON.parse(readFileSync(join(REPO, 'packages/sim-core/presets/pavo20pro-3s.json'), 'utf8'))).boundRadius;
interface Scan { id: string; walls: string; map: string | null; T: SceneTransform; at: readonly [number, number, number] }
const SCANS: Scan[] = [
    // Lublin: gen-quality's 'spawn' place (set.json; its 'good' place [84, 14, -72] is not-here at every level without
    // distances too, fix-gen4, so it proves only the boxes: run 1 of this test there, 36 of 36 not-here or gaps), walls, mass map
    { id: '2f1ddf5f', walls: 'U:/Temp/gsfpv-train3/walls/release/2f1ddf5f/v1', map: 'U:/Temp/gsfpv-train4/w1-forbid/cache/forbid-v2-2f1ddf5f.json', T: [1, 0, 0, 0], at: courseAnchor([92.35, 13.7, -104.01]) },
    // the owner's scan of m87-fit at the transform and start of his saved course d752c7bd-ca576231 (no map: forbid 'none')
    { id: 'd752c7bd', walls: 'U:/Temp/gsfpv-train6/m87-fit/walls/d752c7bd/v1', map: null, T: [2.297396659851074, -36.42832946777344, -3.1644339561462402, -3.755133628845215], at: courseAnchor([2.297396659851074 * 8.962 - 36.42832946777344, 2.297396659851074 * 4.3 - 3.1644339561462402, 2.297396659851074 * 10.762 - 3.755133628845215]) }
];
/** the scan part lays 72 courses of up to FIT_BUDGET_MS each (about 40 minutes): run only when asked (M90_SCANS=1) */
const ready = (s: Scan): boolean => process.env.M90_SCANS === '1' && existsSync(join(s.walls, 'scene.voxel.json')) && (!s.map || existsSync(s.map));
const LEVELS: CourseLevel[] = ['beginner', 'medium', 'pro'];
const ASKED: CourseGaps[] = [{ minM: 8, maxM: 20 }, { minM: 15, maxM: 40 }];
const SEEDS = Array.from({ length: 12 }, (_, i) => (Math.imul(i + 1, 0x9e3779b1) >>> 0) % 0x7fffffff);

const cache = new Map<string, { walls: VoxelCollision; density: SplatDensity | null }>();
function load(s: Scan): { walls: VoxelCollision; density: SplatDensity | null } {
    let c = cache.get(s.id);
    if (!c) {
        const meta = JSON.parse(readFileSync(join(s.walls, 'scene.voxel.json'), 'utf8')) as VoxelMetadata;
        let bin: Uint8Array = readFileSync(join(s.walls, 'scene.voxel.bin'));
        if (bin[0] === 0x1f && bin[1] === 0x8b) bin = gunzipSync(bin);
        const base = openVoxelCollision(meta, bin);
        const walls = s.T[0] === 1 && s.T[1] === 0 && s.T[2] === 0 && s.T[3] === 0 ? base : flownCollision(base, s.T);
        const density = s.map ? densityFromJson((JSON.parse(readFileSync(s.map, 'utf8')) as { density: Parameters<typeof densityFromJson>[0] }).density) : null;
        c = { walls, density };
        cache.set(s.id, c);
    }
    return c;
}

for (const scan of SCANS) {
    describe.skipIf(!ready(scan))(`m90-gen: the asked distances hold on ${scan.id} (Here, 12 seeds, every level), or the answer is 'gaps'`, () => {
        for (const level of LEVELS)
            it.each(SEEDS.map((seed, i) => ({ seed, gaps: ASKED[i % 2]! })))(`${level} seed %#`, ({ seed, gaps }) => {
                const { walls, density } = load(scan);
                const request: CourseRequest = { seed, level, spread: 'compact', anyQuality: false, anchor: scan.at, forbid: density ? 'mass' : 'none', generation: 4, gaps };
                const now = (): number => performance.now();
                const t0 = now();
                const r: PlanAnswer = planCourse({ walls, transform: scan.T, spawn: [scan.at[0], scan.at[1], scan.at[2]], scene: { id: scan.id, version: 1 }, created: '2026-12-20T00:00:00.000Z', craftRadiusM: FIVE_INCH, request, elements: true, ...(density ? { density } : {}) }, { deadline: { at: t0 + FIT_BUDGET_MS, now } });
                const m = r.ok ? measured(r.track) : null;
                if (process.env.M90_LOG) appendFileSync(process.env.M90_LOG, JSON.stringify({ scan: scan.id, level, seed, gaps, ok: r.ok, reason: r.ok ? null : r.reason, gates: r.ok ? r.track.gates.length : 0, legMin: m ? +Math.min(...m.legs).toFixed(2) : null, legMax: m ? +Math.max(...m.legs).toFixed(2) : null, pairMin: m ? +m.pairMin.toFixed(2) : null, version: r.ok ? r.track.generator?.version : null, s: Math.round(now() - t0) / 1000 }) + '\n');
                if (!r.ok) {
                    // the not-fit boxes: his distances named ('gaps'), or courses with them fit but none by him ('not-here':
                    // fix-gen4, Lublin beginner at this place is not-here for every seed without distances too)
                    expect(['gaps', 'not-here']).toContain(r.reason);
                    if (r.reason === 'gaps') expect(r.gaps).toEqual(gaps);
                    return;
                }
                for (const L of m!.legs) {
                    expect(L).toBeGreaterThanOrEqual(gaps.minM);
                    expect(L).toBeLessThanOrEqual(gaps.maxM);
                }
                expect(m!.pairMin).toBeGreaterThanOrEqual(gaps.minM);
                expect(r.track.id.endsWith(`.d${gaps.minM}-${gaps.maxM}`)).toBe(true);
            }, FIT_BUDGET_MS + 60_000);
    });
}
