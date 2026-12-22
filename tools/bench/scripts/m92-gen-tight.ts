// Lane fix3-m92-gen (the third check of m92-gen, finding 1): plain presses at a scan's own start, where the site's planner needs longer
// than a press's limit: scan 7a475d38, beginner. In Node, with the clock K times as fast as this computer's (a slow machine). One line
// a press: the gates, the seconds of that machine, how it was laid, whether the course's link lays the very same gates.
//   npx tsx scripts/m92-gen-tight.ts <two|one> <level> <from> <presses> [K 1]      env SCAN=7a475d38 AT=0,1,-2 MAPS=<folder of the mass
//   maps> READ=1 (the scan is read before the press's time, as the page does while it waits for the map) TRACKS=<packages/tracks/src/index.ts of
//   another commit>: a negative control
// Exit 1 when a press ends without a course of 4 gates or its link lays another one.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { compileParams } from '@gsfpv/sim-core';
import * as head from '@gsfpv/tracks';
import type { CourseLevel, CourseRequest, PlanInput } from '@gsfpv/tracks';
import { REPO } from '../src/evidence';
import { forbidMap } from '../src/forbid-map';
import { pressOnce } from '../src/gen-quality-press';
import { loadScene } from '../src/scenes';

const tracks = (process.env.TRACKS ? await import(pathToFileURL(process.env.TRACKS).href) : head) as typeof head;
const [how = 'two', level = 'beginner', from = '1', n = '12', k = '1'] = process.argv.slice(2);
const id = process.env.SCAN ?? '7a475d38', at = (process.env.AT ?? '0,1,-2').split(',').map(Number) as [number, number, number], K = Number(k);
const walls = (await loadScene(id)).collision, map = await forbidMap(id, process.env.MAPS ?? join(REPO, '.cache/m92'), walls);
const craftRadiusM = compileParams(JSON.parse(readFileSync(join(REPO, 'packages/sim-core/presets/pavo20pro-3s.json'), 'utf8')) as never).boundRadius;
const analysis = process.env.READ ? tracks.analyzeScan(walls, [1, 0, 0, 0]) : undefined;
let bad = 0;
for (let i = 0; i < Number(n); i++) {
    const request: CourseRequest = { seed: (Number(from) + i) * 15485863, level: level as CourseLevel, spread: 'compact', anyQuality: false, generation: 4, anchor: at, forbid: 'mass' };
    const input: PlanInput = { walls, transform: [1, 0, 0, 0], spawn: at, scene: { id, version: 1 }, created: '2026-12-22T00:00:00.000Z', craftRadiusM, request, elements: true, keep: null, density: map.density, ...(analysis ? { analysis } : {}) };
    const { answer: a, ms } = pressOnce(tracks, input, how === 'one', undefined, () => K * performance.now());
    const link = a.ok ? tracks.parseCourseLink(tracks.courseLinkId(a.request)) : null;
    const again = link?.kind === 'request' ? (link.request.generation === 5 ? tracks.layGrown : tracks.planCourse)({ ...input, request: link.request }) : null;
    const same = !!again?.ok && a.ok && JSON.stringify(again.track.gates) === JSON.stringify(a.track.gates);
    if (!a.ok || a.track.gates.length < 4 || !same) bad++;
    console.log(`${how} ${level} K${K} ${request.seed} ${a.ok ? `${a.track.gates.length} gates by ${a.request.generation === 5 ? 'grow' : 'plan'}` : `REFUSED${a.timeOut ? ' (time)' : ''} near ${a.near}`} ${(ms / 1000).toFixed(1)} s link ${same ? 'same' : 'OTHER'} | ${a.tries.length} tries: ${a.tries.slice(0, 1).concat(a.tries.slice(-2)).map((t) => `${t.how} ${t.gaps ? `${t.gaps.minM}-${t.gaps.maxM}` : ''} ${t.got} ${t.ms}`).join('; ')}`);
}
console.log(`${how} ${level} K${K}: ${bad} of ${n} without a course`);
process.exit(bad ? 1 : 0);
