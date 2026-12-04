// Lane fix-gen4 (the lead's decision of 2026-12-04, docs/wip/train5-lead.md): the Here bound is measured from the place
// ASKED, not from the anchor the mass map moved. The review of fix-gen3 (U:/Temp/gsfpv-train4/reviews/fix-gen3.md, finding
// 1) laid Beginner, Here at the pilot's place [84, 14, -72] on scan 2f1ddf5f (Lublin, gen-quality's 'good' place): the map
// forbids that tile, w1-forbid's anchorOf moved the anchor, and gate 1 stood 36.58-38.49 m from the pilot, 12 of 12 seeds,
// with no box shown. Here: for the same 12 seeds gate 1 stands within ANCHOR_GATE_M of [84, 14, -72] or the answer is
// 'not-here' (the dialog's box with its 'Build over the whole scan' button). Each plan runs under the page's deadline.
// Needs the scan's baked voxels (gen-quality's BAKED folder) and the generator's mass map of gen-quality's
// cache (U:/Temp/gsfpv-train4/w1-forbid/cache): skipped where they are missing (CI).
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { openVoxelCollision } from '@gsfpv/collision';
import type { VoxelMetadata } from '@gsfpv/collision';
import { compileParams } from '@gsfpv/sim-core';
import { ANCHOR_GATE_M, FIT_BUDGET_MS, densityFromJson, parseCourseLink, planCourse } from '@gsfpv/tracks';
import type { PlanAnswer, SceneTransform } from '@gsfpv/tracks';
import { REPO } from '../src/evidence';

const SCAN = '2f1ddf5f';
const AT = [84, 14, -72] as const;
const MAP = `U:/Temp/gsfpv-train4/w1-forbid/cache/forbid-v2-${SCAN}.json`;
/** the walls gen-quality lays by (gen-quality.ts BAKED: the release's baked voxels of the scan, v1) */
const WALLS = `U:/Temp/gsfpv-train3/walls/release/${SCAN}/v1`;
const ready = existsSync(join(WALLS, 'scene.voxel.bin')) && existsSync(MAP);
const T: SceneTransform = [1, 0, 0, 0];
/** the review's 12 seeds (its LCG), each laid 36.58 or 38.49 m from the pilot by fix-gen3's head */
const SEEDS = ['1ossqao', 'xo2g29', '6jc5tu', '1efpxkj', 'naznc4', '1v7df2t', '142n4ue', 'cxwulz', '1kuamco', 'tpkc49', '2ku1vu', '1ah7tmj'];

async function lay(id: string): Promise<PlanAnswer> {
    const meta = JSON.parse(readFileSync(join(WALLS, 'scene.voxel.json'), 'utf8')) as VoxelMetadata;
    let bin: Uint8Array = readFileSync(join(WALLS, 'scene.voxel.bin'));
    if (bin[0] === 0x1f && bin[1] === 0x8b) bin = gunzipSync(bin);
    const walls = openVoxelCollision(meta, bin);
    const craftR = compileParams(JSON.parse(readFileSync(join(REPO, 'packages/sim-core/presets/pavo20pro-3s.json'), 'utf8'))).boundRadius;
    const density = densityFromJson((JSON.parse(readFileSync(MAP, 'utf8')) as { density: Parameters<typeof densityFromJson>[0] }).density);
    const l = parseCourseLink(id);
    if (!l || l.kind !== 'request') throw new Error(id);
    const now = (): number => performance.now();
    return planCourse({ walls, transform: T, spawn: [AT[0], AT[1], AT[2]], scene: { id: SCAN, version: 1 }, created: '2026-12-04T00:00:00.000Z', craftRadiusM: craftR, request: l.request, elements: true, density }, { deadline: { at: now() + FIT_BUDGET_MS, now } });
}
/** gate 1's flat distance from the place asked (identity transform) */
const gate1M = (r: PlanAnswer): number => (r.ok ? Math.hypot(r.track.gates[0]!.pos[0]! - AT[0], r.track.gates[0]!.pos[2]! - AT[2]) : -1);

describe.skipIf(!ready)('fix-gen4: Here is measured from the place asked (2f1ddf5f, [84, 14, -72], Beginner)', () => {
    it.each(SEEDS)('g4.%s: gate 1 within 10 m of the pilot, or not-here', async (seed) => {
        const t0 = performance.now();
        const r = await lay(`g4.${seed}.bc.${AT.join('.')}.m2`);
        // one line a seed to the file FIXGEN4_LOG names (vitest's config keeps console lines out of its report)
        if (process.env.FIXGEN4_LOG) appendFileSync(process.env.FIXGEN4_LOG, JSON.stringify({ seed, ok: r.ok, reason: r.ok ? null : r.reason, gates: r.ok ? r.track.gates.length : 0, gate1M: +gate1M(r).toFixed(2), s: Math.round((performance.now() - t0) / 1000) }) + '\n');
        if (!r.ok) expect(r.reason).toBe('not-here');
        else expect(gate1M(r)).toBeLessThanOrEqual(ANCHOR_GATE_M);
    }, FIT_BUDGET_MS + 60_000);
});
