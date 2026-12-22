// Fourth check of lane m92-gen (not for main): tight places drawn at random over other scans. OLD=<packages/tracks/src/index.ts of c20c2d35>.
//   npx tsx scripts/ctl4-tight.ts find <scan> <places> <K> <draw>      places where the old press (K times as slow a machine) refuses, looked at by the head
//   npx tsx scripts/ctl4-tight.ts at <scan> <x,y,z> <level> <presses> <K>   presses of both versions there
//   npx tsx scripts/ctl4-tight.ts none <scan> <size,size>               the scene made small: a place where the head's search is finished with nothing
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { readFileSync } from 'node:fs';
import { sphereOverlaps, transformCollision } from '@gsfpv/collision';
import { compileParams } from '@gsfpv/sim-core';
import * as head from '@gsfpv/tracks';
import type { CourseRequest, PlanInput } from '@gsfpv/tracks';
import { REPO } from '../src/evidence';
import { forbidMap } from '../src/forbid-map';
import { pressOnce } from '../src/gen-quality-press';
import { loadScene } from '../src/scenes';

type V3 = [number, number, number];
const old = (await import(pathToFileURL(process.env.OLD!).href)) as typeof head;
const [mode, id, a1 = '12', a2 = '2', a3 = '7', a4 = '1'] = process.argv.slice(2) as [string, string, ...string[]];
const raw = (await loadScene(id)).collision;
const craftRadiusM = compileParams(JSON.parse(readFileSync(join(REPO, 'packages/sim-core/presets/pavo20pro-3s.json'), 'utf8')) as never).boundRadius;
const ONE: [number, number, number, number] = [1, 0, 0, 0];
const ask = (mod: typeof head, at: V3, seed: number, K: number, level: string, size = 1, density: unknown = null) => {
    const transform: [number, number, number, number] = [size, 0, 0, 0], walls = size === 1 ? raw : transformCollision(raw, size, [0, 0, 0]);
    const request = { seed, level, spread: 'compact', anyQuality: false, generation: 4, anchor: at, forbid: 'mass' } as CourseRequest;
    const input = { walls, transform, spawn: at, scene: { id, version: 1 }, created: '2026-12-22T00:00:00.000Z', craftRadiusM, request, elements: true, keep: null, ...(density ? { density } : {}) } as never as PlanInput;
    const { answer: a, ms } = pressOnce(mod, input, false, undefined, () => K * performance.now());
    let same: boolean | null = null;
    if (a.ok) {
        const l = mod.parseCourseLink(mod.courseLinkId(a.request));
        const r = l?.kind === 'request' ? (l.request.generation === 5 ? mod.layGrown : mod.planCourse)({ ...input, request: l.request }) : null;
        same = !!r?.ok && JSON.stringify(r.track.gates) === JSON.stringify(a.track.gates);
    }
    return { ok: a.ok, gates: a.ok ? a.track.gates.length : 0, s: Math.round(ms / 100) / 10, same, end: a.ok ? '' : `${a.timeOut ? 'TIME' : 'finished'} near ${a.near ? a.nearM : 'none'}`, by: a.ok ? a.request.generation : null };
};
const show = (r: ReturnType<typeof ask>): string => (r.ok ? `${r.gates}g by${r.by} ${r.s}s ${r.same ? 'same' : 'OTHER'}` : `REFUSED ${r.end} ${r.s}s`);

if (mode === 'none') {
    for (const size of a1.split(',').map(Number)) {
        const at = (process.env.AT ?? '0,1,-2').split(',').map((v) => Number(v) * size) as V3;
        for (const [n, mod] of [['old', old], ['head', head]] as const) console.log(`${id} x${size} ${at.map((v) => v.toFixed(2))} ${n} ${show(ask(mod, at, 77, 1, 'beginner', size))}`);
    }
    process.exit(0);
}
const map = await forbidMap(id, process.env.MAPS!, raw);
if (mode === 'at') {
    const at = a1.split(',').map(Number) as V3;
    for (let i = 0; i < Number(a3); i++) for (const [n, mod] of [['old', old], ['head', head]] as const) if (n === 'head' || !process.env.HEADONLY) console.log(`${id} ${a1} ${a2} K${a4} seed ${i} ${n} ${show(ask(mod, at, 7001 + i * 32452843, Number(a4), a2, 1, map.density))}`);
    process.exit(0);
}
const a = head.analyzeScan(raw, ONE);
let state = Number(a3);
const rnd = (): number => { state = (Math.imul(state, 1103515245) + 12345) & 0x7fffffff; return state / 0x7fffffff; };
const got: V3[] = [];
for (let i = 0; got.length < Number(a1) && i < 60000; i++) {
    const t = Math.floor(rnd() * a.footprint.length), up = 0.5 + 2 * rnd();
    if (a.footprint[t] !== 1 || !Number.isFinite(a.groundTop[t]!)) continue;
    const p: V3 = [a.x0 + ((t % a.nx) + 0.5) * a.tileM, a.groundTop[t]! + up, a.z0 + (Math.floor(t / a.nx) + 0.5) * a.tileM].map((v) => Math.round(v)) as V3;
    if (sphereOverlaps(raw, p[0], p[1], p[2], 0.3) || !sphereOverlaps(raw, p[0], p[1], p[2], 1.8)) continue;
    if (got.some((q) => Math.hypot(q[0] - p[0], q[2] - p[2]) < 3)) continue;
    got.push(p);
    const o = ask(old, p, 5 + got.length, Number(a2), 'beginner', 1, map.density);
    // only the places the old press refuses or needs long for are looked at by the head
    console.log(`${id} ${p.join(',')} old ${show(o)}${o.ok ? '' : ` | head ${show(ask(head, p, 5 + got.length, Number(a2), 'beginner', 1, map.density))}`}`);
}
