// Independent check of lane m92-gen: six places drawn at random (a fixed draw) over scan d752c7bd with 1 m of free air, 2 to 7 m
// over the ground, and presses there in Node with little time: every lap the clock cut is laid again from its link.
// Usage: npx tsx tools/bench/scripts/ctl-places.ts <places.json> <out.jsonl> [ms,ms]
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { sphereOverlaps, transformCollision } from '@gsfpv/collision';
import { compileParams } from '@gsfpv/sim-core';
import { analyzeScan, courseLinkId, layCourse, layGrown, parseCourseLink, planCourse } from '@gsfpv/tracks';
import type { CourseRequest, PlanInput, TrackFile } from '@gsfpv/tracks';
import { loadScene } from '../src/scenes';
import { forbidMap } from '../src/forbid-map';
import { courseFor, parseCourse } from '../../../apps/fly/src/rooms/race';

const [placesFile, outFile, budgets = '6000,9000,13000'] = process.argv.slice(2) as [string, string, string?];
const S = 2.297, OFF: [number, number, number] = [-36.425, -3.163, -3.751];
const walls = transformCollision((await loadScene('d752c7bd')).collision, S, OFF);
const a = analyzeScan(walls, [S, ...OFF]);
let state = 20261222;
const rnd = (): number => { state = (Math.imul(state, 1103515245) + 12345) & 0x7fffffff; return state / 0x7fffffff; };
const P: Record<string, [number, number, number]> = {};
for (let i = 0; Object.keys(P).length < 6 && i < 20000; i++) {
    const t = Math.floor(rnd() * a.footprint.length), up = 2 + 5 * rnd();
    if (a.footprint[t] !== 1 || !Number.isFinite(a.groundTop[t]!)) continue;
    const p: [number, number, number] = [a.x0 + ((t % a.nx) + 0.5) * a.tileM, a.groundTop[t]! + up, a.z0 + (Math.floor(t / a.nx) + 0.5) * a.tileM];
    if (sphereOverlaps(walls, p[0], p[1], p[2], 1)) continue;
    if (Object.values(P).some((q) => Math.hypot(q[0] - p[0], q[2] - p[2]) < 20)) continue;
    P[`r${Object.keys(P).length + 1}`] = p.map((v) => Math.round(v * 10) / 10) as [number, number, number];
}
writeFileSync(placesFile, JSON.stringify(P));
console.log(JSON.stringify(P));
if (budgets === 'none') process.exit(0);
const map = await forbidMap('d752c7bd', process.env.MAPS ?? '.cache/m92', walls);
const craftRadiusM = compileParams(JSON.parse(readFileSync('packages/sim-core/presets/pavo20pro-3s.json', 'utf8'))).boundRadius;
const gates = (t: TrackFile): string => JSON.stringify(t.gates.map((g) => [g.pos, g.quat]));
const all: Record<string, [number, number, number]> = { ...P, b: [-23.3, 27.8, 109], d: [38.7, -9.4, 12.6] };
for (const [name, at] of Object.entries(all)) for (const ms of budgets.split(',').map(Number)) for (const gaps of [null, { minM: 7, maxM: 17 }]) {
    const request = { seed: 11 + ms, level: 'beginner', spread: 'compact', anyQuality: false, generation: 4, anchor: at.map((v) => Math.round(v) + 0), forbid: 'mass', ...(gaps ? { gaps } : {}) } as never as CourseRequest;
    const input = { walls, transform: [S, ...OFF], spawn: at, scene: { id: 'd752c7bd', version: 1 }, created: '2026-12-22T00:00:00.000Z', craftRadiusM, request, elements: true, density: map?.density ?? null, analysis: a, keep: null } as never as PlanInput;
    const t0 = performance.now();
    const r = layCourse(input, { deadline: { at: t0 + ms, now: () => performance.now() } });
    const row: Record<string, unknown> = { name, ms, gaps, took: Math.round(performance.now() - t0), ok: r.ok, tries: r.tries.map((t) => `${t.how}:${t.got}:${t.ms}`).join(' ') };
    if (r.ok) {
        const link = courseLinkId(r.request), back = parseCourseLink(link);
        Object.assign(row, { gates: r.track.gates.length, version: r.track.generator?.version, link, len: link.length, cut: r.request.cut ?? null, trackId: r.track.id });
        if (back?.kind === 'request') {
            const t1 = performance.now(), i2 = { ...input, request: back.request } as PlanInput;
            const again = back.request.generation === 5 ? layGrown(i2) : planCourse(i2);
            Object.assign(row, { again: again.ok ? again.track.gates.length : again.reason, same: again.ok && gates(again.track) === gates(r.track), againMs: Math.round(performance.now() - t1) });
        } else row.again = 'link not read';
        const id = courseFor({ on: true, source: 'generated', track: { id: r.track.id, version: 1 }, seed: r.request.seed, request: r.request, link }, [], 7);
        Object.assign(row, { roomSame: id === link, roomReads: !!parseCourse(id) });
    }
    appendFileSync(outFile, JSON.stringify(row) + '\n');
}
