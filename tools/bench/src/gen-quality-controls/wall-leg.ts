// gen-quality negative control 'control:wall-leg' (lane w1-gentest): a broken generator that lays the head course and then
// moves gate 2 to a free place whose straight line from gate 1 runs through a wall (searched around gate 1 at its height,
// 4-24 m out). The leg the page shows (coursePath) then crosses a wall: the threshold legsInWallsPathMax must fire.
// `npx tsx src/gen-quality.ts --set quick --versions control:wall-leg --no-ledger` must end with exit 1 naming
// legsInWallsPath. Never used by the page.
import { sphereOverlaps } from '@gsfpv/collision';
import { planCourse as headPlan } from '@gsfpv/tracks';

type Pos = { pos: number[] };
type Plan = (input: Parameters<typeof headPlan>[0], hooks?: Parameters<typeof headPlan>[1]) => ReturnType<typeof headPlan>;
/** the judge's test sphere (gen-quality.ts R_TEST) */
const R = 0.05;

export const planCourse: Plan = (input, hooks) => {
    const r = headPlan(input, hooks);
    if (!r.ok) return r;
    const track = JSON.parse(JSON.stringify(r.track)) as { gates: Pos[] };
    if (track.gates.length < 2) return r;
    const w = input.walls;
    const a = track.gates[0]!.pos as [number, number, number];
    for (let dM = 4; dM <= 24; dM += 2) {
        for (let k = 0; k < 32; k++) {
            const t = (k / 32) * 2 * Math.PI;
            const b = [a[0] + dM * Math.cos(t), a[1], a[2] + dM * Math.sin(t)];
            if (sphereOverlaps(w, b[0]!, b[1]!, b[2]!, R)) continue;
            let hit = false;
            for (let s = 0.3; s <= 0.7 && !hit; s += 0.02) hit = sphereOverlaps(w, a[0] + s * (b[0]! - a[0]), a[1], a[2] + s * (b[2]! - a[2]), R);
            if (!hit) continue;
            track.gates[1]!.pos = b;
            return { ...r, track } as unknown as ReturnType<typeof headPlan>;
        }
    }
    return r;
};
