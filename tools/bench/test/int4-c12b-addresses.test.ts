// int4 car 12b (train 5), the seam of fix-gen3 and fix-gen4 (generation 4, Here measured from the place asked) with the
// addresses pilots already hold: every 'g3.' address the live checks of cars 10 and 11 met lays, on the merged tree, the
// course car 12's generator (the code on the live site, 7655a74c) lays, gate for gate (the fixture; its gate counts match
// the counts those live checks recorded). Needs the baked walls (U:/Temp/gsfpv-train3/walls/release), 887f27aa's voxels
// (.cache/scenes) and gen-quality's maps: skipped where they are missing (CI). About 3.5 minutes (two wide asks ~60 s).
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import * as tracks from '@gsfpv/tracks';
import { REPO } from '../src/evidence';
import { LIVE_ADDRESSES, layAddress } from '../src/int4-c12b-addresses';
import type { LaidAddress } from '../src/int4-c12b-addresses';

const fixture = (JSON.parse(readFileSync(join(REPO, 'tools/bench/test/fixtures/int4-c12b-addresses.json'), 'utf8')) as { laid: Record<string, LaidAddress> }).laid;
const CACHE = process.env.FORBID_CACHE ?? 'U:/Temp/gsfpv-train4/w1-forbid/cache';
const ready = (scan: string): boolean =>
    existsSync(`${CACHE}/forbid-v2-${scan}.json`) &&
    (existsSync(join('U:/Temp/gsfpv-train3/walls/release', scan)) || existsSync(join(REPO, '.cache', 'scenes', scan, 'scene.voxel.bin')));

describe('int4 car 12b: a g3 address a pilot holds lays what it lays on the live site', () => {
    it('the table holds every address of the fixture, and the fixture every address of the table', () => {
        const ids = Object.entries(LIVE_ADDRESSES).flatMap(([scan, list]) => list.map((id) => `${scan} ${id}`));
        expect(Object.keys(fixture).sort()).toEqual(ids.sort());
        expect(ids.length).toBe(21);
    });
    for (const [scan, ids] of Object.entries(LIVE_ADDRESSES)) {
        it.skipIf(!ready(scan))(`${scan}: ${ids.length} addresses, gate for gate`, async () => {
            for (const id of ids) {
                const laid = await layAddress(tracks, scan, id);
                expect({ id, ...laid }).toEqual({ id, ...fixture[`${scan} ${id}`] });
            }
        }, 600_000);
    }
});
