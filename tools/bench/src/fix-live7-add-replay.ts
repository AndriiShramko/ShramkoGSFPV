// Lane fix-live7 (train 5, car 9), S1 diagnosis of the live check w1-dialog-where step 2: the course link of a run (both
// parts: the Here course and the Add here part) laid again in Node on the walls of the release, as the page's worker lays
// it (planCourse, PlanInput.keep), and the flat distance from the drone (the part's anchor) to the nearest new gate printed.
// Node only, no browser; reads only the baked walls of U:/Temp/gsfpv-train3/walls/release and the scene settings.
//
//   npx tsx src/fix-live7-add-replay.ts <scene> <course link> [--deadline-ms N]
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { openVoxelCollision, placeStart } from '@gsfpv/collision';
import type { VoxelMetadata } from '@gsfpv/collision';
import { compileParams } from '@gsfpv/sim-core';
import { parseCourseLink, planCourse } from '@gsfpv/tracks';
import type { SceneTransform, TrackFile } from '@gsfpv/tracks';
import { sceneSettings } from './scenes';
import { REPO } from './evidence';

type V3 = [number, number, number];
const BAKED = 'U:/Temp/gsfpv-train3/walls/release';
const T = [1, 0, 0, 0] as unknown as SceneTransform;
const flat = (p: readonly number[], q: readonly number[]): number => Math.hypot(p[0]! - q[0]!, p[2]! - q[2]!);

async function main(): Promise<void> {
    const [id, linkId] = [process.argv[2]!, process.argv[3]!];
    const di = process.argv.indexOf('--deadline-ms');
    const budget = di > 0 ? Number(process.argv[di + 1]) : 0;
    const dir = join(BAKED, id);
    if (!existsSync(dir)) throw new Error(`no baked walls for ${id}`);
    const v = Math.max(...readdirSync(dir).map((d) => Number(/^v(\d+)$/.exec(d)?.[1] ?? 0)));
    const meta = JSON.parse(readFileSync(join(dir, `v${v}`, 'scene.voxel.json'), 'utf8')) as VoxelMetadata;
    let bin: Uint8Array = readFileSync(join(dir, `v${v}`, 'scene.voxel.bin'));
    if (bin[0] === 0x1f && bin[1] === 0x8b) bin = gunzipSync(bin);
    const walls = openVoxelCollision(meta, bin);
    const s = await sceneSettings(id, v);
    const preset = JSON.parse(readFileSync(join(REPO, 'packages/sim-core/presets/pavo20pro-3s.json'), 'utf8'));
    const craftR = compileParams(preset).boundRadius;
    const spawn = placeStart(walls, s.position, s.target, craftR + 0.03).pos as V3;
    const link = parseCourseLink(linkId);
    if (!link || link.kind !== 'request') throw new Error('not a request link');
    const plan = (request: typeof link.request, keep: TrackFile | null) => {
        const t0 = performance.now();
        const r = planCourse({ walls, transform: T, spawn, scene: { id, version: v }, created: '2026-11-28T00:00:00.000Z', craftRadiusM: craftR, request, elements: true, keep },
            budget > 0 ? { deadline: { at: t0 + budget, now: () => performance.now() } } : {});
        return { r, ms: Math.round(performance.now() - t0) };
    };
    const first = plan(link.request, null);
    if (!first.r.ok) throw new Error(`first part not laid: ${first.r.reason}`);
    let kept = first.r.track;
    const out: unknown[] = [{ part: 0, anchor: link.request.anchor, gates: kept.gates.length, gate1ToAnchorM: Math.round(flat(kept.gates[0]!.pos, link.request.anchor!) * 10) / 10, ms: first.ms }];
    // --seeds a,b,c: the last part laid again with each seed in turn (the same kept course and anchor): how often is the
    // nearest new gate past 10 m?
    const si = process.argv.indexOf('--seeds');
    if (si > 0 && link.adds.length > 0) {
        const last = link.adds[link.adds.length - 1]!;
        for (const a of link.adds.slice(0, -1)) { const g = plan(a, kept); if (g.r.ok) kept = g.r.track; }
        const old = new Set(kept.gates.map((g) => JSON.stringify(g.pos)));
        const rows = process.argv[si + 1]!.split(',').map(Number).map((seed) => {
            const g = plan({ ...last, seed }, kept);
            if (!g.r.ok) return { seed, ok: false, reason: g.r.reason };
            const fresh = g.r.track.gates.filter((x) => !old.has(JSON.stringify(x.pos)));
            // the new gates in their order in the joined ring, flat m from the anchor (the walk's order up to the splice turn)
            const ring = g.r.track.gates.filter((x) => !old.has(JSON.stringify(x.pos))).map((x) => Math.round(flat(x.pos, last.anchor!) * 10) / 10);
            const oldNear = kept.gates.map((x, i) => ({ i, m: Math.round(flat(x.pos, last.anchor!) * 10) / 10 })).filter((x) => x.m <= 12);
            return { seed, added: fresh.length, nearestNewM: Math.round(Math.min(...fresh.map((x) => flat(x.pos, last.anchor!))) * 10) / 10, ring, oldWithin12: oldNear, ms: g.ms };
        });
        console.log(JSON.stringify({ scene: id, anchor: last.anchor, oldGates: kept.gates.length, over10: rows.filter((r) => 'nearestNewM' in r && r.nearestNewM! > 10).length, of: rows.length, rows }));
        return;
    }
    for (const [n, add] of link.adds.entries()) {
        const got = plan(add, kept);
        if (!got.r.ok) { out.push({ part: n + 1, ok: false, reason: got.r.reason, ms: got.ms }); break; }
        const old = new Set(kept.gates.map((g) => JSON.stringify(g.pos)));
        const fresh = got.r.track.gates.filter((g) => !old.has(JSON.stringify(g.pos)));
        const anchor = add.anchor!;
        const oldNear = Math.min(...kept.gates.map((g) => flat(g.pos, anchor)));
        out.push({ part: n + 1, anchor, seed: add.seed, gates: got.r.track.gates.length, added: fresh.length, nearestNewToAnchorM: Math.round(Math.min(...fresh.map((g) => flat(g.pos, anchor))) * 10) / 10,
            nearestOldToAnchorM: Math.round(oldNear * 10) / 10, newByDistance: fresh.map((g) => Math.round(flat(g.pos, anchor) * 10) / 10).sort((a, b) => a - b), shrunk: got.r.shrunk, stats: got.r.stats, ms: got.ms });
        kept = got.r.track;
    }
    console.log(JSON.stringify({ scene: id, link: linkId, spawn, budgetMs: budget || null, parts: out }));
}
main().catch((e) => { console.error(String(e)); process.exit(1); });
