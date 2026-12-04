// lane fix-gen3 S1 one-off: lay a course link on a scan in Node, as the page asks it, and say which step of planCourse laid it.
// npx tsx src/fix-gen3-repro.ts <scan> <link id> [more link ids]
import { readFileSync } from 'node:fs';
import { compileParams } from '@gsfpv/sim-core';
import { analyzeScan, densityFromJson, layByRoute, parseCourseLink, planCourse, routeGround, routeOverScan } from '@gsfpv/tracks';
import type { SceneTransform } from '@gsfpv/tracks';
import { loadScene } from './scenes';
import { REPO } from './evidence';
import { join } from 'node:path';

const T = [1, 0, 0, 0] as unknown as SceneTransform;
const [scan, ...links] = process.argv.slice(2).filter((x) => !x.startsWith('--'));
const s = await loadScene(scan!);
const craftR = compileParams(JSON.parse(readFileSync(join(REPO, 'packages/sim-core/presets/pavo20pro-3s.json'), 'utf8'))).boundRadius;
const density = densityFromJson((JSON.parse(readFileSync(`U:/Temp/gsfpv-train4/w1-forbid/cache/forbid-v2-${scan}.json`, 'utf8')) as { density: Parameters<typeof densityFromJson>[0] }).density);
const flat = (a: readonly number[], b: readonly number[]): number => Math.hypot(a[0]! - b[0]!, a[2]! - b[2]!);
for (const id of links) {
    const l = parseCourseLink(id!);
    if (!l || l.kind !== 'request') throw new Error(`no link ${id}`);
    const request = l.request;
    const input = { walls: s.collision, transform: T, spawn: request.anchor as [number, number, number], scene: { id: scan!, version: 1 }, created: '2026-12-03T00:00:00.000Z', craftRadiusM: craftR, request, elements: true, density };
    const t0 = performance.now();
    const r = planCourse(input);
    const ms = Math.round(performance.now() - t0);
    const anchor = request.anchor!;
    const g = r.ok ? r.track.gates : [];
    const d1 = g.length ? flat(g[0]!.pos, anchor) : -1;
    const dmin = g.length ? Math.min(...g.map((x) => flat(x.pos, anchor))) : -1;
    console.log(JSON.stringify({ id, ok: r.ok, trackId: r.ok ? r.track.id : null, version: r.ok ? r.track.generator?.version : null, gates: g.length, gate1M: +d1.toFixed(2), nearestM: +dmin.toFixed(2), ms }));
    if (process.argv.includes('--why')) {
        const a = analyzeScan(s.collision, T);
        const ground = routeGround(input, a);
        const late = (): boolean => false;
        const near = layByRoute(input, a, craftR, late, ground);
        const nearD = near ? flat(near.track.gates[0]!.pos, anchor) : -1;
        console.log(JSON.stringify({ step: 'layByRoute', anchor: ground.anchor, laid: !!near, gates: near?.track.gates.length ?? 0, gate1M: +nearD.toFixed(2), opening: near?.opening }));
        if (!near) {
            const over = routeOverScan(input, a, craftR, late, ground);
            console.log(JSON.stringify({ step: 'routeOverScan', laid: !!over, gates: over?.track.gates.length ?? 0, gate1M: over ? +flat(over.track.gates[0]!.pos, anchor).toFixed(2) : -1 }));
        }
    }
}
