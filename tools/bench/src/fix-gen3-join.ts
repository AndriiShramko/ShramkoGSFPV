// lane fix-gen3 S3 one-off: is 'no-join' right for gen-quality's Add here case? For each level and spread it lays the kept
// course Here at the spawn (as gen-quality does), then measures over the walls at the kept course's margin:
//  (1) sight: the free points (a 1 m grid, heights anchor-1 .. anchor+4) a straight leg from some kept gate reaches, swept free and
//      at most MAX_LEG_M long, and the nearest of them to the pilot's place (the add anchor);
//  (2) reach: a flood of free space (the same grid, 26 neighbours, each step swept free) from the kept gates: does it reach the
//      anchor's cell, and over how many metres.
// npx tsx src/fix-gen3-join.ts <scan> <add anchor x,y,z> [--levels beginner,medium,pro] [--spreads compact,wide]
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { compileParams } from '@gsfpv/sim-core';
import { densityFromJson, marginOf, planCourse, sweeperOf, MAX_LEG_M, ROUTE_GENERATION } from '@gsfpv/tracks';
import type { SceneTransform, TrackFile } from '@gsfpv/tracks';
import { loadScene } from './scenes';
import { REPO } from './evidence';

type V3 = [number, number, number];
const T = [1, 0, 0, 0] as unknown as SceneTransform;
const argv = process.argv.slice(2);
const opt = (k: string, d: string): string => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1]! : d; };
const [scan, at] = argv.filter((x, i) => !x.startsWith('--') && !argv[i - 1]?.startsWith('--'));
const add = at!.split(',').map(Number) as V3;
const s = await loadScene(scan!);
const set = JSON.parse(readFileSync(join(REPO, 'tools/bench/gen-quality/set.json'), 'utf8')) as { scans: Record<string, { spawn: { pos: V3 } }> };
const spawn = set.scans[scan!]!.spawn.pos;
const craftR = compileParams(JSON.parse(readFileSync(join(REPO, 'packages/sim-core/presets/pavo20pro-3s.json'), 'utf8'))).boundRadius;
const density = densityFromJson((JSON.parse(readFileSync(`U:/Temp/gsfpv-train4/w1-forbid/cache/forbid-v2-${scan}.json`, 'utf8')) as { density: Parameters<typeof densityFromJson>[0] }).density);
const sw = sweeperOf(s.collision);
const flat = (a: readonly number[], b: readonly number[]): number => Math.hypot(a[0]! - b[0]!, a[2]! - b[2]!);
const dist = (a: readonly number[], b: readonly number[]): number => Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!);
const ask = (anchor: V3, level: string, spread: string, keep: TrackFile | null) => planCourse({ walls: s.collision, transform: T, spawn, scene: { id: scan!, version: 1 }, created: '2026-12-03T00:00:00.000Z', craftRadiusM: craftR, request: { seed: 1, level, spread, anyQuality: false, anchor: anchor.map((v) => Math.round(v) + 0), forbid: 'mass', generation: ROUTE_GENERATION } as never, elements: true, density, ...(keep ? { keep } : {}) });

for (const level of opt('--levels', 'beginner,medium,pro').split(',')) for (const spread of opt('--spreads', 'compact,wide').split(',')) {
    const t0 = performance.now();
    const k = ask(spawn, level, spread, null);
    if (!k.ok) { console.log(JSON.stringify({ level, spread, kept: null })); continue; }
    const kept = k.track as TrackFile;
    const r = ask(add, level, spread, kept);
    const m = marginOf(kept);
    const G = kept.gates.map((g) => g.pos as V3);
    // the grid: a 1 m lattice over the box of the kept gates and the anchor, 6 m round it, heights anchor-1 .. anchor+4
    const xs = [...G.map((g) => g[0]), add[0]], zs = [...G.map((g) => g[2]), add[2]];
    const x0 = Math.floor(Math.min(...xs)) - 6, x1 = Math.ceil(Math.max(...xs)) + 6, z0 = Math.floor(Math.min(...zs)) - 6, z1 = Math.ceil(Math.max(...zs)) + 6;
    const y0 = Math.round(add[1]) - 1, ny = 6, nx = x1 - x0 + 1, nz = z1 - z0 + 1;
    const P = (i: number, j: number, l: number): V3 => [x0 + i, y0 + l, z0 + j];
    const idx = (i: number, j: number, l: number): number => (l * nz + j) * nx + i;
    const free = new Uint8Array(nx * nz * ny);
    for (let l = 0; l < ny; l++) for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const p = P(i, j, l); free[idx(i, j, l)] = sw.free(p, p, m) ? 1 : 0; }
    // (1) sight
    let seen = 0, nearSeen = Infinity;
    for (let l = 0; l < ny; l++) for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
        if (!free[idx(i, j, l)]) continue;
        const p = P(i, j, l);
        if (flat(p, add) >= flat(p, spawn)) continue; // only the pilot's half: nearer the add anchor than the kept course's spawn
        if (G.some((g) => dist(g, p) <= MAX_LEG_M && sw.free(g, p, m))) { seen++; nearSeen = Math.min(nearSeen, flat(p, add)); }
    }
    // (2) reach: Dijkstra-free BFS by steps (each step 1 to 1.73 m), the path length summed
    const seenAt = new Float64Array(nx * nz * ny).fill(Infinity);
    const q: number[] = [];
    for (const g of G) {
        const i = Math.round(g[0] - x0), j = Math.round(g[2] - z0), l = Math.min(ny - 1, Math.max(0, Math.round(g[1] - y0)));
        if (free[idx(i, j, l)] && seenAt[idx(i, j, l)] === Infinity) { seenAt[idx(i, j, l)] = 0; q.push(idx(i, j, l)); }
    }
    for (let h = 0; h < q.length; h++) {
        const c = q[h]!, l = Math.floor(c / (nx * nz)), j = Math.floor((c % (nx * nz)) / nx), i = c % nx;
        for (let dl = -1; dl <= 1; dl++) for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
            const I = i + di, J = j + dj, L = l + dl;
            if ((!di && !dj && !dl) || I < 0 || J < 0 || L < 0 || I >= nx || J >= nz || L >= ny) continue;
            const n = idx(I, J, L);
            if (!free[n] || seenAt[n] !== Infinity || !sw.free(P(i, j, l), P(I, J, L), m)) continue;
            seenAt[n] = seenAt[c]! + Math.hypot(di, dj, dl);
            q.push(n);
        }
    }
    let reachNear = Infinity, reachPath = Infinity;
    for (let c = 0; c < seenAt.length; c++) {
        if (seenAt[c] === Infinity) continue;
        const l = Math.floor(c / (nx * nz)), j = Math.floor((c % (nx * nz)) / nx), i = c % nx, d = flat(P(i, j, l), add);
        if (d < reachNear || (d === reachNear && seenAt[c]! < reachPath)) { reachNear = d; reachPath = seenAt[c]!; }
    }
    const kg1 = flat(G[0]!, spawn), keptFar = Math.min(...G.map((g) => flat(g, add)));
    console.log(JSON.stringify({ level, spread, keptId: kept.id, keptGates: G.length, keptGate1M: +kg1.toFixed(2), keptNearestToAddM: +keptFar.toFixed(2), marginM: m, add: r.ok ? { ok: true, gates: r.track.gates.length } : { ok: false, reason: (r as { reason: string }).reason },
        grid: { nx, nz, ny, free: free.reduce((a, b) => a + b, 0) }, sight: { points: seen, nearestToAddM: nearSeen === Infinity ? null : +nearSeen.toFixed(2) },
        reach: { nearestToAddM: reachNear === Infinity ? null : +reachNear.toFixed(2), pathM: reachPath === Infinity ? null : +reachPath.toFixed(1), cells: q.length }, s: Math.round((performance.now() - t0) / 1000) }));
}
