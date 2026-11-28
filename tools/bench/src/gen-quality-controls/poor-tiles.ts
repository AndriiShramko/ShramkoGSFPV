// gen-quality negative control 'control:poor-tiles' (lane w1-gentest): a broken generator that lays the head course and
// then carries it whole onto the scan's POOR flown anchor of tools/bench/gen-quality/set.json (gate 1 on that tile, the
// rest beside it). A course asked at the spawn or at the good anchor then stands on poor tiles: the threshold poorShareMax
// must fire (and gate1ToAnchorMaxM with it). `npx tsx src/gen-quality.ts --set quick --versions control:poor-tiles
// --no-ledger` must end with exit 1 naming poorShare. Never used by the page.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { planCourse as headPlan } from '@gsfpv/tracks';
import { REPO } from '../evidence';

type Pos = { pos: number[] };
type Plan = (input: Parameters<typeof headPlan>[0], hooks?: Parameters<typeof headPlan>[1]) => ReturnType<typeof headPlan>;

const SET = JSON.parse(readFileSync(join(REPO, 'tools/bench/gen-quality/set.json'), 'utf8')) as { scans: Record<string, { poor: { pos: number[] } | null }> };

export const planCourse: Plan = (input, hooks) => {
    const r = headPlan(input, hooks);
    const poor = SET.scans[input.scene.id]?.poor;
    if (!r.ok || !poor) return r;
    const track = JSON.parse(JSON.stringify(r.track)) as { gates: Pos[]; start?: Pos };
    const g0 = track.gates[0]!.pos;
    const dx = poor.pos[0]! - g0[0]!, dz = poor.pos[2]! - g0[2]!;
    for (const p of [...track.gates, ...(track.start ? [track.start] : [])]) { p.pos[0]! += dx; p.pos[2]! += dz; }
    return { ...r, track } as unknown as ReturnType<typeof headPlan>;
};
