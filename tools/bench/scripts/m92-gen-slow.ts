// Lane fix2-m92-gen: a plain press at a place of scan d752c7bd as a slow machine makes it, in Node: the clock goes K times as fast
// as this computer's. One line a press: the gates, the seconds of that machine, every try; and whether the course's link lays the
// very same gates. The review's place b was refused once in 9 on a machine of 4 cores: one search had taken 7.9 of its 13 s.
//   npx tsx scripts/m92-gen-slow.ts <from seed> <presses> [K 3] [x,y,z of the anchor] [limit ms] [level] [one]   (env GAPS=10-17; READ=1: the scan is read
//   before the press's time begins, as the page does it while it waits for the mass map; TRACKS=<packages/tracks/src/index.ts of
//   another commit>, as gen-quality extracts it to its cache: a negative control)
// Needs the scan's files in .cache (m92-gen-fit.ts fetches them). Exit 1 when a press ends without a course of 4 gates.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { gunzipSync } from 'node:zlib';
import { openVoxelCollision, transformCollision } from '@gsfpv/collision';
import type { VoxelMetadata } from '@gsfpv/collision';
import { compileParams } from '@gsfpv/sim-core';
import * as head from '@gsfpv/tracks';
import type { CourseLevel, CourseRequest, PlanInput } from '@gsfpv/tracks';
import { PRESS_WORK_MS } from '../../../apps/fly/src/course/progress';
import { REPO } from '../src/evidence';
import { pressOnce } from '../src/gen-quality-press';

const tracks = (process.env.TRACKS ? await import(pathToFileURL(process.env.TRACKS).href) : head) as typeof head;
const [from = '1', n = '5', k = '3', where = '13,31,113', limit = String(PRESS_WORK_MS), level = 'beginner', one = ''] = process.argv.slice(2);
const K = Number(k), S = 2.297, read = (f: string): Buffer => readFileSync(join(REPO, f));
let bin: Uint8Array = read('.cache/scenes/d752c7bd/scene.voxel.bin');
if (bin[0] === 0x1f && bin[1] === 0x8b) bin = gunzipSync(bin);
const walls = transformCollision(openVoxelCollision(JSON.parse(read('.cache/scenes/d752c7bd/scene.voxel.json').toString()) as VoxelMetadata, bin), S, [0, 0, 0]);
const density = tracks.densityFromJson((JSON.parse(read('.cache/m92/forbid-v2-d752c7bd.json').toString()) as { density: Parameters<typeof head.densityFromJson>[0] }).density);
const craftRadiusM = compileParams(JSON.parse(read('packages/sim-core/presets/pavo20pro-3s.json').toString()) as never).boundRadius;
const at = where.split(',').map(Number) as [number, number, number];
const GAPS = process.env.GAPS?.split('-').map(Number);
const t0 = performance.now(), analysis = process.env.READ ? tracks.analyzeScan(walls, [S, 0, 0, 0]) : undefined;
if (analysis) console.log(`the scan read in ${((K * (performance.now() - t0)) / 1000).toFixed(1)} s`);
let bad = 0;
for (let i = 0; i < Number(n); i++) {
    const request: CourseRequest = { seed: (Number(from) + i) * 7919 + 13, level: level as CourseLevel, spread: 'compact', anyQuality: false, generation: 4, anchor: at, forbid: 'mass', ...(GAPS ? { gaps: { minM: GAPS[0]!, maxM: GAPS[1]! } } : {}) };
    const input: PlanInput = { walls, transform: [S, 0, 0, 0], spawn: at, scene: { id: 'd752c7bd', version: 1 }, created: '2026-12-22T00:00:00.000Z', craftRadiusM, request, elements: true, keep: null, density, ...(analysis ? { analysis } : {}) };
    const { answer: a, ms } = pressOnce(tracks, input, one === 'one', Number(limit), () => K * performance.now());
    const link = a.ok ? tracks.parseCourseLink(tracks.courseLinkId(a.request)) : null;
    const again = link?.kind === 'request' ? (link.request.generation === 5 ? tracks.layGrown : tracks.planCourse)({ ...input, request: link.request }) : null;
    const same = !!again?.ok && a.ok && JSON.stringify(again.track.gates) === JSON.stringify(a.track.gates);
    if (!a.ok || a.track.gates.length < 4 || !same) bad++;
    console.log(`${request.seed} ${a.ok ? `${a.track.gates.length} gates` : `none, near ${a.near}`} ${(ms / 1000).toFixed(1)} s link ${same ? 'same' : 'OTHER'} ${a.ok ? `${tracks.courseLinkId(a.request)} ${JSON.stringify(a.changed)}` : ''} | ${a.tries.map((t) => `${t.how}${t.mapless ? ':n' : ''} ${t.gaps ? `${t.gaps.minM}-${t.gaps.maxM}` : ''} ${t.got} ${t.ms}`).join('; ')}`);
}
process.exit(bad ? 1 : 0);
