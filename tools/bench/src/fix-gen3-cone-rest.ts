// Lane fix-gen3 S3: the courses of a Here sweep (gen-quality --sweep here --out <dir>) on which another gate still stands
// before START in the camera's cone after the start moved (route.ts startPose): how far the start stands from gate 1
// (at START_FLOOR_M the move ran out of room; farther, the moved start was refused and the walk's start stayed).
// Numbers only: npx tsx src/fix-gen3-cone-rest.ts <sweep dir>
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gatesInStartCone, START_FLOOR_M } from '@gsfpv/tracks';

type V3 = [number, number, number];
interface Row { key: string; ok: boolean; gates: V3[]; radii: number[]; start: { pos: V3; yawDeg: number } | null; laps: number | null }
const dir = process.argv[2]!;
const out: Record<string, { courses: number; blocked: number; atFloor: number; farther: number; open: number; startM: number[] }> = {};
for (const f of readdirSync(dir).filter((x) => /^here-.*\.jsonl$/.test(x))) {
    const [, scan, , , level] = f.replace('.jsonl', '').split('-');
    const k = `${scan} ${level}`;
    const o = (out[k] ??= { courses: 0, blocked: 0, atFloor: 0, farther: 0, open: 0, startM: [] });
    for (const l of readFileSync(join(dir, f), 'utf8').split('\n').filter(Boolean)) {
        const r = JSON.parse(l) as Row;
        if (!r.ok || !r.start || r.gates.length < 2) continue;
        o.courses++;
        const frames = r.gates.map((p, i) => ({ pos: p, radiusM: r.radii[i] ?? 0.3 }));
        if (!gatesInStartCone(frames, r.start, true).length) continue;
        o.blocked++;
        if ((r.laps ?? 1) <= 1) o.open++;
        const g = r.gates[0]!, s = r.start.pos;
        const d = Math.sqrt((g[0] - s[0]) ** 2 + (g[2] - s[2]) ** 2);
        o.startM.push(Math.round(d * 100) / 100);
        if (d <= START_FLOOR_M + 0.05) o.atFloor++; else o.farther++;
    }
}
for (const [k, o] of Object.entries(out).sort()) console.log(k, JSON.stringify({ ...o, startM: [...o.startM].sort((a, b) => a - b).slice(0, 40) }));
