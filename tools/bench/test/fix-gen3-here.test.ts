// Lane fix-gen3 S2: the live far course, laid in Node. Shift+G, Beginner, Here, Build at the Tunis spawn (887f27aa, anchor
// [0, 2, 0]) gave 'g3.iviw32.bc.0.2.0.m2' with gate 1 41.51 m from the pilot (release of car 11, 2026-12-03). The same ask
// of generation 4 lays gate 1 by the pilot or answers 'not-here'; the shared 'g3.' address lays its course gate for gate.
// Needs the scan's voxels (.cache/scenes/887f27aa, fetched by tools/bench) and the generator's mass map of gen-quality's
// cache (U:/Temp/gsfpv-train4/w1-forbid/cache): skipped where they are missing (CI).
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { compileParams } from '@gsfpv/sim-core';
import { ANCHOR_GATE_M, densityFromJson, parseCourseLink, planCourse } from '@gsfpv/tracks';
import type { PlanAnswer, SceneTransform } from '@gsfpv/tracks';
import { REPO } from '../src/evidence';
import { loadScene } from '../src/scenes';

const SCAN = '887f27aa';
const MAP = `U:/Temp/gsfpv-train4/w1-forbid/cache/forbid-v2-${SCAN}.json`;
const ready = existsSync(join(REPO, '.cache', 'scenes', SCAN, 'scene.voxel.bin')) && existsSync(MAP);
const T: SceneTransform = [1, 0, 0, 0];

async function lay(id: string): Promise<PlanAnswer> {
    const s = await loadScene(SCAN);
    const craftR = compileParams(JSON.parse(readFileSync(join(REPO, 'packages/sim-core/presets/pavo20pro-3s.json'), 'utf8'))).boundRadius;
    const density = densityFromJson((JSON.parse(readFileSync(MAP, 'utf8')) as { density: Parameters<typeof densityFromJson>[0] }).density);
    const l = parseCourseLink(id);
    if (!l || l.kind !== 'request') throw new Error(id);
    const anchor = l.request.anchor!;
    return planCourse({ walls: s.collision, transform: T, spawn: [anchor[0], anchor[1], anchor[2]], scene: { id: SCAN, version: 1 }, created: '2026-12-03T00:00:00.000Z', craftRadiusM: craftR, request: l.request, elements: true, density });
}
const gate1M = (r: PlanAnswer): number => (r.ok ? Math.hypot(r.track.gates[0]!.pos[0]!, r.track.gates[0]!.pos[2]!) : -1);

describe.skipIf(!ready)('fix-gen3: Here is here on 887f27aa', () => {
    it('g4.iviw32 (Beginner, Here, the Tunis spawn) lays gate 1 within 10 m of the pilot or answers not-here', async () => {
        const r = await lay('g4.iviw32.bc.0.2.0.m2');
        if (!r.ok) expect(r.reason).toBe('not-here');
        else {
            expect(r.track.id).toBe('g4.iviw32.bc.0.2.0.m2');
            expect(gate1M(r)).toBeLessThanOrEqual(ANCHOR_GATE_M);
        }
    }, 240_000);

    it('the shared address g3.iviw32 lays the course it laid on the live site, gate for gate (11 gates, gate 1 41.51 m)', async () => {
        const r = await lay('g3.iviw32.bc.0.2.0.m2');
        expect(r.ok && r.track.gates.length).toBe(11);
        expect(gate1M(r).toFixed(2)).toBe('41.51');
    }, 240_000);
});
