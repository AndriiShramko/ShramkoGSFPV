// Lane fix-gen3 S3 one-off: why the page's start (courseStartPose) of a Here course still has another gate before START.
// Lays the sweep's course (Here, compact, generation ROUTE_GENERATION, the mass map) and walks the start's places on gate 1's
// approach: for each, the gates before START in the cone and whether the way to gate 1 is free on the flown walls.
// npx tsx src/fix-gen3-start-why.ts <scan> <x,y,z anchor> <level> <seed> [more seeds]
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { compileParams } from '@gsfpv/sim-core';
import { FIVE_INCH_RADIUS_M, ROUTE_GENERATION, START_SWEEP_EXTRA_M, courseStartPose, densityFromJson, gatesInStartCone, planCourse, routeGates, sweeperOf } from '@gsfpv/tracks';
import type { CourseLevel, SceneTransform } from '@gsfpv/tracks';
import { loadScene } from './scenes';
import { REPO } from './evidence';

const T = [1, 0, 0, 0] as unknown as SceneTransform;
const [scan, anchorS, level, ...seeds] = process.argv.slice(2);
const anchor = anchorS!.split(',').map(Number) as [number, number, number];
const s = await loadScene(scan!);
const set = JSON.parse(readFileSync(join(REPO, 'tools/bench/gen-quality/set.json'), 'utf8')) as { scans: Record<string, { spawn: { pos: [number, number, number] } }> };
const craftR = compileParams(JSON.parse(readFileSync(join(REPO, 'packages/sim-core/presets/pavo20pro-3s.json'), 'utf8'))).boundRadius;
const density = densityFromJson((JSON.parse(readFileSync(`U:/Temp/gsfpv-train4/w1-forbid/cache/forbid-v2-${scan}.json`, 'utf8')) as { density: Parameters<typeof densityFromJson>[0] }).density);
const sw = sweeperOf(s.collision);
const r3 = (x: number): number => Math.round(x * 1000) / 1000;
for (const seedS of seeds) {
    const request = { seed: Number(seedS), level: level as CourseLevel, spread: 'compact' as const, anyQuality: false, anchor: anchor.map((v) => Math.round(v) + 0) as [number, number, number], forbid: 'mass' as const, generation: ROUTE_GENERATION };
    const r = planCourse({ walls: s.collision, transform: T, spawn: set.scans[scan!]!.spawn.pos, scene: { id: scan!, version: 1 }, created: '2026-11-19T00:00:00.000Z', craftRadiusM: craftR, request, elements: true, density });
    if (!r.ok) { console.log(JSON.stringify({ seed: seedS, ok: false })); continue; }
    const gs = routeGates(r.track, T);
    const g = gs[0]!;
    const frames = gs.map((x) => ({ pos: x.pos, radiusM: x.frameM ?? x.openingM / 2 }));
    const page = courseStartPose(r.track, T, level, craftR, s.collision)!;
    const rad = (craftR > 0 ? craftR : FIVE_INCH_RADIUS_M) + START_SWEEP_EXTRA_M;
    const places: unknown[] = [];
    for (let b = 1.5; b >= 0.25 - 1e-9; b -= 0.25) {
        const p = { pos: [g.pos[0] - g.normal[0] * b, g.pos[1] - g.normal[1] * b, g.pos[2] - g.normal[2] * b] as [number, number, number], yawDeg: page.yawDeg };
        places.push({ b, before: gatesInStartCone(frames, p, true).map((i) => i + 1), free: sw.free(p.pos, g.pos, rad) });
    }
    // every other gate in gate 1's frame: along its crossing direction (negative: on the approach side), sideways, its frame
    const lat: [number, number, number] = [-g.normal[2], 0, g.normal[0]];
    const rel = gs.slice(1).map((x, i) => { const d = [x.pos[0] - g.pos[0], x.pos[1] - g.pos[1], x.pos[2] - g.pos[2]]; return { gate: i + 2, along: r3(d[0]! * g.normal[0] + d[1]! * g.normal[1] + d[2]! * g.normal[2]), side: r3(d[0]! * lat[0] + d[2]! * lat[2]), up: r3(d[1]!), frameM: r3(x.frameM ?? 0), kind: r.track.gates[i + 1]!.shape.kind }; }).filter((x) => Math.hypot(x.along, x.side) < 2.5);
    console.log(JSON.stringify({ g1: { frameM: r3(g.frameM ?? 0), kind: r.track.gates[0]!.shape.kind }, near: rel }));
    console.log(JSON.stringify({ seed: seedS, id: r.track.id, gates: gs.length, laps: r.track.laps, pageStartM: r3(Math.hypot(page.pos[0] - g.pos[0], page.pos[1] - g.pos[1], page.pos[2] - g.pos[2])), legs: gs.slice(1).map((x, i) => r3(Math.hypot(x.pos[0] - gs[i]!.pos[0], x.pos[2] - gs[i]!.pos[2]))), places }));
}
