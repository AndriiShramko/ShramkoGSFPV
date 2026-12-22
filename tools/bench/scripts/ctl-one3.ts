// Third check of lane m92-gen: scan 7a475d38 at its own start (the page's anchor 0,1,-2): the same seeds laid by one worker for all
// (a page with one core), by two (every other page) and, with TRACKS, by another commit. One line a press.
//   npx tsx tools/bench/scripts/ctl-one3.ts <one|two|plan> <level> <from> <n> [K] [limit ms]      env TRACKS, MAPS, SEEDS=a,b
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { compileParams } from '@gsfpv/sim-core';
import * as head from '@gsfpv/tracks';
import { analyzeScan } from '@gsfpv/tracks';
import type { CourseRequest, PlanInput } from '@gsfpv/tracks';
import { loadScene } from '../src/scenes';
import { forbidMap } from '../src/forbid-map';
import { pressOnce } from '../src/gen-quality-press';

const tracks = (process.env.TRACKS ? await import(pathToFileURL(process.env.TRACKS).href) : head) as typeof head;
const [how = 'one', level = 'beginner', from = '1', n = '6', k = '2', limit = '13000'] = process.argv.slice(2);
const id = process.env.SCAN ?? '7a475d38', at = (process.env.AT ?? '0,1,-2').split(',').map(Number) as [number, number, number], K = Number(k);
const walls = (await loadScene(id)).collision, map = await forbidMap(id, process.env.MAPS!, walls);
const craftRadiusM = compileParams(JSON.parse(readFileSync('packages/sim-core/presets/pavo20pro-3s.json', 'utf8'))).boundRadius;
// READ=1: the scan is read before the press's time, as the page does it while it waits for the map
const analysis = process.env.READ ? analyzeScan(walls, [1, 0, 0, 0]) : undefined;
const seeds = process.env.SEEDS ? process.env.SEEDS.split(',').map(Number) : Array.from({ length: Number(n) }, (_, i) => (Number(from) + i) * 15485863);
for (const seed of seeds) {
    const request = { seed, level, spread: 'compact', anyQuality: false, generation: 4, anchor: at, forbid: 'mass' } as never as CourseRequest;
    const input = { walls, transform: [1, 0, 0, 0], spawn: at, scene: { id, version: 1 }, created: '2026-12-22T00:00:00.000Z', craftRadiusM, request, elements: true, keep: null, density: map.density, ...(analysis ? { analysis } : {}) } as never as PlanInput;
    const now = (): number => K * performance.now(), t0 = now();
    if (how === 'plan') {
        const r = tracks.planCourse(input, { deadline: { at: t0 + 120000, now } });
        console.log(`plan ${level} ${seed} ${r.ok ? `${r.track.gates.length} gates` : r.reason} ${((now() - t0) / 1000).toFixed(1)} s`);
        continue;
    }
    const { answer: r, ms } = pressOnce(tracks, input, how === 'one', Number(limit), now);
    console.log(`${how} ${level} ${seed} ${r.ok ? `${r.track.gates.length} gates` : `REFUSED near ${r.near}`} ${(ms / 1000).toFixed(1)} s | ${r.tries.map((t) => `${t.how}${t.gaps ? ` ${t.gaps.minM}-${t.gaps.maxM}` : ''}:${t.got}:${t.ms}`).slice(0, 8).join(' ')}`);
}
