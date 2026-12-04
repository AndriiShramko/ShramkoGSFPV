// int4 car 12b (train 5), the seam 'a course address a pilot already has lays what it lays on the live site, gate for gate':
// lays every 'g2.'/'g3.' address the live checks of cars 10 and 11 met (U:/Temp/gsfpv-train4/ship-car10/live and
// ship-car11/live) with the generator of the tracks module given by path, and writes each answer's gates (rounded to the
// millimetre). Run once with car 12's generator (the code on the live site, 7655a74c, extracted by `git archive` into an
// untracked folder) to make tools/bench/test/fixtures/int4-c12b-addresses.json; tools/bench/test/int4-c12b-addresses.test.ts
// lays the same addresses with the merged tree and compares gate for gate. Only an address's first part is laid (an Add here
// part is joined by the page). Needs the scans' voxels (.cache/scenes) and gen-quality's maps (FORBID_CACHE).
// Usage: npx tsx src/int4-c12b-addresses.ts <tracks index.ts> <out.json>
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { gunzipSync } from 'node:zlib';
import { openVoxelCollision } from '@gsfpv/collision';
import type { VoxelCollision, VoxelMetadata } from '@gsfpv/collision';
import { compileParams } from '@gsfpv/sim-core';
import type * as Tracks from '@gsfpv/tracks';
import { REPO } from './evidence';
import { loadScene } from './scenes';

const BAKED = 'U:/Temp/gsfpv-train3/walls/release';

/** the addresses of cars 10 and 11's live checks, by scan (first parts only) */
export const LIVE_ADDRESSES: Readonly<Record<string, readonly string[]>> = {
    '887f27aa': ['g3.cl1zth.pc.-1.2.4.m2', 'g3.rk5t19.bc.0.2.0.m2', 'g3.iviw32.bc.0.2.0.m2', 'g3.qu71kv.pc.-15.13.38.m2'],
    eb5f51dc: [
        'g3.1qnbhe.bc.-9.6.-21.m2', 'g3.yqixsp.pc.-11.7.-22.m2', 'g3.5yr0ej.bc.-37.23.-5.m2', 'g3.qwq8w9.bc.-9.6.-21.m2',
        'g3.n3ziig.bw.-430.-20.218.m2', 'g3.1v0y1s.pc.-11.7.-21.m2', 'g3.udjcdv.bc.-9.6.-21.m2', 'g3.1z01b.bc.-37.23.-5.m2',
        'g3.yf7fdf.bc.-9.6.-21.m2', 'g3.idjy2o.bw.-430.-20.218.m2'
    ],
    '70b50d42': ['g3.gs4ayh.bc.-10.3.-21.m2', 'g3.hfig45.bc.-12.3.-17.m2', 'g3.n2a6lj.bc.-10.3.-21.m2', 'g3.1zwdy0.pc.-12.3.-17.m2', 'g3.9axak7.bc.-9.4.-21.m2', 'g3.aeeapu.bc.-12.3.-17.m2', 'g3.wdvwb8.bc.-9.4.-21.m2']
};

export interface LaidAddress {
    readonly ok: boolean;
    readonly reason: string | null;
    /** each gate's JSON with every number rounded to the millimetre */
    readonly gates: readonly unknown[];
}

const round = (v: unknown): unknown =>
    // `+ 0` turns -0 into 0, as JSON does
    typeof v === 'number' ? Math.round(v * 1000) / 1000 + 0 :Array.isArray(v) ? v.map(round) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, round(x)])) : v;

/** lays `id` on `scan` with the given tracks module, as tools/bench/test/fix-gen3-here.test.ts does (identity transform) */
export async function layAddress(t: typeof Tracks, scan: string, id: string): Promise<LaidAddress> {
    const cache = process.env.FORBID_CACHE ?? 'U:/Temp/gsfpv-train4/w1-forbid/cache';
    // the baked walls the page serves (as gen-quality.ts openWalls), else the scan's own voxels
    let walls: VoxelCollision;
    let version = 1;
    const dir = join(BAKED, scan);
    if (existsSync(dir)) {
        version = Math.max(...readdirSync(dir).map((d) => Number(/^v(\d+)$/.exec(d)?.[1] ?? 0)));
        let bin: Uint8Array = readFileSync(join(dir, `v${version}`, 'scene.voxel.bin'));
        if (bin[0] === 0x1f && bin[1] === 0x8b) bin = gunzipSync(bin);
        walls = openVoxelCollision(JSON.parse(readFileSync(join(dir, `v${version}`, 'scene.voxel.json'), 'utf8')) as VoxelMetadata, bin);
    } else walls = (await loadScene(scan)).collision;
    const craftR = compileParams(JSON.parse(readFileSync(join(REPO, 'packages/sim-core/presets/pavo20pro-3s.json'), 'utf8'))).boundRadius;
    const map = JSON.parse(readFileSync(`${cache}/forbid-v2-${scan}.json`, 'utf8')) as { density: Parameters<typeof Tracks.densityFromJson>[0] };
    const l = t.parseCourseLink(id);
    if (!l || l.kind !== 'request') throw new Error(`not a request address: ${id}`);
    const a = l.request.anchor!;
    const r = t.planCourse({
        walls, transform: [1, 0, 0, 0], spawn: [a[0], a[1], a[2]], scene: { id: scan, version }, created: '2026-12-04T00:00:00.000Z',
        craftRadiusM: craftR, request: l.request, elements: true, density: t.densityFromJson(map.density)
    });
    return r.ok ? { ok: true, reason: null, gates: r.track.gates.map(round) } : { ok: false, reason: r.reason, gates: [] };
}

if (process.argv[1] && resolve(process.argv[1]).endsWith('int4-c12b-addresses.ts')) {
    const [mod, out] = process.argv.slice(2);
    if (!mod || !out) { console.error('usage: npx tsx src/int4-c12b-addresses.ts <tracks index.ts> <out.json>'); process.exit(2); }
    const t = (await import(pathToFileURL(resolve(mod)).href)) as typeof Tracks;
    const laid: Record<string, LaidAddress> = {};
    for (const [scan, ids] of Object.entries(LIVE_ADDRESSES)) {
        for (const id of ids) {
            const t0 = Date.now();
            laid[`${scan} ${id}`] = await layAddress(t, scan, id);
            console.log(scan, id, laid[`${scan} ${id}`]!.ok ? `${laid[`${scan} ${id}`]!.gates.length} gates` : laid[`${scan} ${id}`]!.reason, `${Date.now() - t0} ms`);
        }
    }
    writeFileSync(out, `${JSON.stringify({ tracks: mod, date: new Date().toISOString(), laid }, null, 1)}\n`);
}
