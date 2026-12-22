// Third check of lane m92-gen: presses at places drawn anew over scan d752c7bd (and place b), as a page with cores to spare makes
// them, on this computer's clock and on one K times as fast (a slow machine). One JSON line a press: gates, time, line, link, tries;
// a refusal is looked at again with four minutes: does a course stand within 60 m?
//   npx tsx tools/bench/scripts/ctl-press3.ts <out.jsonl> <part> <parts> [draw seed] [places]      env MAPS
import { appendFileSync, readFileSync } from 'node:fs';
import { sphereOverlaps, transformCollision } from '@gsfpv/collision';
import { compileParams } from '@gsfpv/sim-core';
import { analyzeScan } from '@gsfpv/tracks';
import * as head from '@gsfpv/tracks';
import { pathToFileURL } from 'node:url';
import type { CourseRequest, PlanInput, TrackFile } from '@gsfpv/tracks';
import { loadScene } from '../src/scenes';
import { forbidMap } from '../src/forbid-map';
import { pressOnce } from '../src/gen-quality-press';

// TRACKS: packages/tracks/src/index.ts of another commit; PAIR=1: the asks compared between two versions, Add here among them
const tracks = (process.env.TRACKS ? await import(pathToFileURL(process.env.TRACKS).href) : head) as typeof head;
const { courseLinkId, layGrown, layGrowing, parseCourseLink, planCourse } = tracks;
const [outFile, part = '0', parts = '1', draw = '20261223', many = '14'] = process.argv.slice(2) as [string, ...string[]];
const S = 2.297, OFF: [number, number, number] = [-36.425, -3.163, -3.751];
const walls = transformCollision((await loadScene('d752c7bd')).collision, S, OFF);
const transform: [number, number, number, number] = [S, ...OFF];
const a = analyzeScan(walls, transform);
let state = Number(draw);
const rnd = (): number => { state = (Math.imul(state, 1103515245) + 12345) & 0x7fffffff; return state / 0x7fffffff; };
const P: Record<string, [number, number, number]> = {};
for (let i = 0; Object.keys(P).length < Number(many) && i < 40000; i++) {
    // every third place is a tight one: little free air round the drone
    const n = Object.keys(P).length, tight = n % 3 === 2, t = Math.floor(rnd() * a.footprint.length), up = 1.2 + 6 * rnd();
    if (a.footprint[t] !== 1 || !Number.isFinite(a.groundTop[t]!)) continue;
    const p: [number, number, number] = [a.x0 + ((t % a.nx) + 0.5) * a.tileM, a.groundTop[t]! + up, a.z0 + (Math.floor(t / a.nx) + 0.5) * a.tileM];
    if (sphereOverlaps(walls, p[0], p[1], p[2], tight ? 0.4 : 1)) continue;
    if (tight && !sphereOverlaps(walls, p[0], p[1], p[2], 2)) continue;
    if (Object.values(P).some((q) => Math.hypot(q[0] - p[0], q[2] - p[2]) < 15)) continue;
    P[`s${n + 1}`] = p.map((v) => Math.round(v * 10) / 10) as [number, number, number];
}
if (part === '0') console.log(JSON.stringify(P));
if (outFile === 'none') process.exit(0);
P.b = [-23.3, 27.8, 109];
const map = await forbidMap('d752c7bd', process.env.MAPS ?? '.cache/m92', walls);
const craftRadiusM = compileParams(JSON.parse(readFileSync('packages/sim-core/presets/pavo20pro-3s.json', 'utf8'))).boundRadius;
const gates = (t: TrackFile): string => JSON.stringify(t.gates.map((g) => [g.pos, g.quat]));
const jobs: { name: string; k: number; limit: number; level: string; gaps?: [number, number]; count?: number; seed: number; one?: boolean; add?: boolean }[] = [];
for (const name of Object.keys(P)) {
    for (const seed of name === 'b' ? [1, 2, 3, 4, 5, 6] : [1]) {
        if (process.env.PAIR) { jobs.push({ name, k: 2, limit: 13000, level: 'pro', gaps: [10, 17], seed: seed + 50 }, { name, k: 2, limit: 13000, level: 'medium', count: 20, seed: seed + 50 }, { name, k: 2, limit: 13000, level: 'medium', add: true, seed: seed + 50 }); continue; }
        jobs.push({ name, k: 3, limit: 13000, level: 'beginner', seed }, { name, k: 3, limit: 6000, level: 'beginner', seed });
        jobs.push({ name, k: 1, limit: 13000, level: 'medium', seed }, { name, k: 3, limit: 13000, level: 'medium', seed, one: true });
    }
}
// Add here: the kept course is the planner's of today at place d, the same for both versions
const keep = process.env.PAIR ? (() => { const at = [38.7, -9.4, 12.6]; const r = head.planCourse({ walls, transform, spawn: at, scene: { id: 'd752c7bd', version: 1 }, created: '2026-12-22T00:00:00.000Z', craftRadiusM, request: { seed: 77, level: 'medium', spread: 'compact', anyQuality: false, generation: 4, anchor: [39, -9, 13], forbid: 'mass' }, elements: true, density: map.density } as never as PlanInput); return r.ok ? r.track : null; })() : null;
if (process.env.PAIR && !keep) throw new Error('no kept course');
for (const [i, j] of jobs.entries()) {
    if (i % Number(parts) !== Number(part)) continue;
    const at = P[j.name]!, now = (): number => j.k * performance.now();
    const request = { seed: j.seed * 104729 + at[0] * 10, level: j.level, spread: 'compact', anyQuality: false, generation: 4, anchor: at.map((v) => Math.round(v) + 0), forbid: 'mass', ...(j.gaps ? { gaps: { minM: j.gaps[0], maxM: j.gaps[1] } } : {}), ...(j.count ? { count: j.count } : {}) } as never as CourseRequest;
    (request as { seed: number }).seed = Math.abs(Math.round(request.seed));
    // the page reads the scan before the press's time is spent only while it waits for the map: here it counts, as with the map there
    const input = { walls, transform, spawn: at, scene: { id: 'd752c7bd', version: 1 }, created: '2026-12-22T00:00:00.000Z', craftRadiusM, request, elements: true, keep: j.add ? keep : null, density: map.density } as never as PlanInput;
    const { answer: r, ms } = pressOnce(tracks, input, j.one === true, j.limit, now);
    const row: Record<string, unknown> = { ...j, at, ok: r.ok, s: Math.round(ms / 100) / 10, tries: r.tries.map((t) => `${t.how}${t.gaps ? ` ${t.gaps.minM}-${t.gaps.maxM}` : ''}:${t.got}:${t.ms}${t.mapless ? ':n' : ''}`).slice(0, 30).join(' ') };
    if (r.ok) {
        const link = courseLinkId(r.request), back = parseCourseLink(link);
        Object.assign(row, { gates: r.track.gates.length - (j.add ? keep!.gates.length : 0), changed: r.changed, link });
        if (back?.kind === 'request') {
            const i2 = { ...input, request: back.request } as PlanInput, again = back.request.generation === 5 ? layGrown(i2) : planCourse(i2);
            row.same = again.ok && gates(again.track) === gates(r.track);
        } else row.same = 'link not read';
    } else {
        if (process.env.PAIR) { appendFileSync(outFile, JSON.stringify({ ...row, near: r.near, nearM: r.nearM }) + '\n'); continue; }
        const t0 = performance.now(), long = layGrowing(input, { deadline: { at: t0 + 240000, now: () => performance.now() } });
        Object.assign(row, { near: r.near, nearM: r.nearM, long: long.ok ? `${long.track.gates.length} gates ${JSON.stringify(long.changed)}` : `none, near ${long.nearM}`, longS: Math.round((performance.now() - t0) / 100) / 10 });
    }
    appendFileSync(outFile, JSON.stringify(row) + '\n');
}
