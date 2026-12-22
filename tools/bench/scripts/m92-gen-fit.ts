// Lane m92-gen S1/S2 (the owner's message 92): what planCourse answers on scan d752c7bd at the owner's size (x2.297, his
// offset) at six places, with the page's own budget, so a repair is judged by numbers. One child process a place, in parallel.
// Usage: npx tsx tools/bench/scripts/m92-gen-fit.ts <out.jsonl> [--levels beginner,medium,pro] [--gaps none,10-17] [--places p1,open1]
//        [--count 20] [--ms 120000] [--seed 7,8] [--keep] (Add here: joined to the first saved course) [--map none]
// Run from the repository root; the walls and the splat map are cached under .cache (read from the public CDN once).
// A row: { place, level, gaps, count, ok, reason, gates, asked, ms, steps, firstM (gate 1 from the drone), note }.
import { spawn } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { sphereOverlaps, transformCollision } from '@gsfpv/collision';
import type { VoxelCollision } from '@gsfpv/collision';
import { compileParams } from '@gsfpv/sim-core';
import { LEVELS, LEVEL_TABLE, analyzeScan, craftScaleOf, growCourse, growWorld, layCourse, levelLimits, planCourse, scanTile } from '@gsfpv/tracks';
import type { CourseLevel, CourseRequest, PlanInput, TrackFile } from '@gsfpv/tracks';
import { loadScene } from '../src/scenes';
import { forbidMap } from '../src/forbid-map';

const SCENE = 'd752c7bd';
const S = 2.297, OFF: [number, number, number] = [-36.425, -3.163, -3.751];
const args = process.argv.slice(2);
const opt = (n: string, d: string): string => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1]! : d; };
const outFile = args[0]!;
const saved = (id: string): TrackFile => JSON.parse(readFileSync(`.cache/m92/${id}.json`, 'utf8')) as TrackFile;
const flown = (p: readonly number[]): [number, number, number] => [p[0]! * S + OFF[0], p[1]! * S + OFF[1], p[2]! * S + OFF[2]];

/** the places of the review of 58caa18b: b, where a lap cut short left a course of 1 gate, and two off the scan (asked by name) */
const REVIEW: Record<string, [number, number, number]> = { b: [-23.3, 27.8, 109], out150: [220, 40, 20], out: [420, 40, 20] };
/** the places the drone stands at: by two saved courses' gates, and four of the scan's own openest cells (found by `--find`) */
const PLACES = (): Record<string, [number, number, number]> => {
    const a = saved('d752c7bd-ca576231'), b = saved('d752c7bd-82adfc8d');
    const open = existsSync('.cache/m92/open.json') ? (JSON.parse(readFileSync('.cache/m92/open.json', 'utf8')) as Record<string, [number, number, number]>) : {};
    return { savedA: flown(a.gates[0]!.pos), savedB: flown(b.gates[0]!.pos), ...open, ...REVIEW };
};

async function world(): Promise<{ walls: VoxelCollision }> {
    const sc = await loadScene(SCENE);
    return { walls: transformCollision(sc.collision, S, OFF) };
}

/** the four openest places of the scan, 25 m or more apart: over scanned ground, with the most free air round a drone 3 m up */
function findOpen(walls: VoxelCollision): void {
    const a = analyzeScan(walls, [S, ...OFF]);
    const cand: { p: [number, number, number]; r: number }[] = [];
    for (let t = 0; t < a.footprint.length; t++) {
        const y = a.groundTop[t]! + 3;
        if (a.footprint[t] !== 1 || !Number.isFinite(y)) continue;
        const p: [number, number, number] = [a.x0 + ((t % a.nx) + 0.5) * a.tileM, y, a.z0 + (Math.floor(t / a.nx) + 0.5) * a.tileM];
        let r = 0;
        while (r < 3 && !sphereOverlaps(walls, p[0], p[1], p[2], r + 0.5)) r += 0.5;
        if (r < 1) continue;
        // open air over the ground: free balls of 1 m round the place at 5, 10 and 15 m
        let n = 0;
        for (const d of [5, 10, 15, 20]) for (let k = 0; k < 16; k++) if (!sphereOverlaps(walls, p[0] + d * Math.cos(k * Math.PI / 8), p[1], p[2] + d * Math.sin(k * Math.PI / 8), 1)) n++;
        cand.push({ p, r: n + r });
    }
    cand.sort((x, y) => y.r - x.r);
    const got: [number, number, number][] = [];
    for (const c of cand) if (got.length < 4 && got.every((g) => Math.hypot(g[0] - c.p[0], g[2] - c.p[2]) >= 25)) got.push(c.p);
    writeFileSync('.cache/m92/open.json', JSON.stringify(Object.fromEntries(got.map((p, i) => [`open${i + 1}`, p.map((v) => Math.round(v * 10) / 10)]))));
    console.log(JSON.stringify({ kind: a.kind, extentM: Math.round(a.extentM), coreRadiusM: Math.round(a.coreRadiusM), tiles: cand.length, open: got.map((p) => p.map(Math.round)) }));
}

/** the most gates (to `want`) a chain grown from the drone holds: every gap within [minM, maxM], every two gates minM apart, each
 *  turn and climb within the level's, a ball of the opening free at every gate and of the level's clearance along every leg, the gates over the
 *  scanned ground. A bounded depth-first search (`budget` steps): a lower bound of what fits, by the walls alone, not by a layout. */
function most(walls: VoxelCollision, a: ReturnType<typeof analyzeScan>, at: readonly number[], level: CourseLevel, minM: number, maxM: number, craftR: number, want = 24, budget = 6000): number {
    const lim = levelLimits(level, craftScaleOf(craftR), false), T = LEVEL_TABLE[level], gateR = LEVELS[level].openingD * craftR;
    const free = (p: readonly number[], r: number): boolean => !sphereOverlaps(walls, p[0]!, p[1]!, p[2]!, r);
    const over = (p: readonly [number, number, number]): boolean => { const t = scanTile(a, p); return t >= 0 && a.footprint[t] === 1 && p[1] - gateR > a.groundTop[t]!; };
    const maxStep = Math.floor(T.maxTurnDeg / 11.25 + 1e-9);
    const turns = Array.from({ length: 2 * maxStep + 1 }, (_, i) => i - maxStep).filter((t) => Math.abs(t) <= 8).sort((x, y) => Math.abs(x) - Math.abs(y));
    let best = 0, left = budget;
    const grow = (g: [number, number, number][], h: number): void => {
        best = Math.max(best, g.length);
        if (best >= want || left <= 0) return;
        const p = g[g.length - 1]!;
        for (const d of [minM + 0.2 * (maxM - minM), (minM + maxM) / 2, maxM - 0.1]) for (const t of turns) for (const up of [0, lim.maxClimbM * 0.8, -lim.maxClimbM * 0.8]) {
            if (best >= want || left-- <= 0) return;
            const ang = ((h + t / 2) * 11.25 * Math.PI) / 180, flat = Math.sqrt(Math.max(1, d * d - up * up));
            const q: [number, number, number] = [p[0] + flat * Math.cos(ang), p[1] + up, p[2] + flat * Math.sin(ang)];
            if (!free(q, gateR) || !over(q) || g.some((x) => Math.hypot(x[0] - q[0], x[1] - q[1], x[2] - q[2]) < minM)) continue;
            const n = Math.ceil(d / 0.5);
            let ok = true;
            for (let k = 1; k < n && ok; k++) ok = free([p[0] + ((q[0] - p[0]) * k) / n, p[1] + ((q[1] - p[1]) * k) / n, p[2] + ((q[2] - p[2]) * k) / n], lim.clearanceM);
            if (ok) grow([...g, q], h + t);
        }
    };
    for (const dy of [0, 2, 4]) for (const [dx, dz] of [[0, 0], [5, 0], [-5, 0], [0, 5], [0, -5]] as const) for (let h = 0; h < 32 && best < want; h += 8) {
        const p: [number, number, number] = [at[0]! + dx, at[1]! + dy, at[2]! + dz];
        if (free(p, gateR) && over(p)) { left = budget / 60; grow([p], h); }
    }
    return best;
}

if (opt('place', '') === '') {
    mkdirSync('.cache/m92', { recursive: true });
    if (existsSync(outFile)) rmSync(outFile);
    const { walls } = await world();
    await forbidMap(SCENE, '.cache/m92', walls);
    if (!existsSync('.cache/m92/open.json')) findOpen(walls);
    const all = Object.keys(PLACES()).filter((k) => !(k in REVIEW));
    const places = opt('places', all.join(',')).split(',');
    await Promise.all(places.map((p) => new Promise<void>((res) => {
        const c = spawn(process.execPath, ['--import', 'tsx', process.argv[1]!, outFile, ...args.slice(1), '--place', p], { stdio: 'inherit' });
        c.on('exit', () => res());
    })));
} else {
    const place = opt('place', '');
    const at = PLACES()[place]!;
    const { walls } = await world();
    const map = opt('map', 'mass') === 'none' ? null : await forbidMap(SCENE, '.cache/m92', walls);
    const craftRadiusM = compileParams(JSON.parse(readFileSync('packages/sim-core/presets/pavo20pro-3s.json', 'utf8'))).boundRadius;
    if (args.includes('--most')) {
        const a = analyzeScan(walls, [S, ...OFF]);
        for (const level of ['beginner', 'medium', 'pro'] as CourseLevel[]) {
            const row: Record<string, unknown> = { place, level };
            for (const [lo, hi] of [[3, 8], [5, 17], [7, 17], [10, 17], [15, 30]] as const) row[`${lo}-${hi}`] = most(walls, a, at, level, lo, hi, craftRadiusM);
            appendFileSync(outFile, JSON.stringify(row) + '\n');
        }
        process.exit(0);
    }
    // S2: the grown course alone (packages/tracks grow.ts): the most gates to --count, by each level and distances, and its time
    if (args.includes('--grow')) {
        const a = analyzeScan(walls, [S, ...OFF]);
        const input = { walls, transform: [S, ...OFF], spawn: at, scene: { id: SCENE, version: 1 }, created: '2026-12-21T00:00:00.000Z', craftRadiusM, request: { seed: 1, forbid: map ? 'mass' : 'none' }, elements: true, density: map?.density ?? null } as never as PlanInput;
        const w = growWorld(input, a);
        for (const level of ['beginner', 'medium', 'pro'] as CourseLevel[]) for (const [lo, hi] of [[3, 8], [7, 17], [10, 17]] as const) for (const seed of opt('seed', '1,2,3').split(',').map(Number)) {
            const t0 = performance.now();
            const req = { seed, level, spread: 'compact', anyQuality: false, generation: 5, anchor: at.map((v) => Math.round(v) + 0), forbid: map ? 'mass' : 'none', gaps: { minM: lo, maxM: hi }, count: Number(opt('count', '20')) } as never as CourseRequest;
            const g = growCourse(w, req, LEVELS[level].gatesMin);
            const t1 = performance.now();
            const e = g.track ? g : g.best >= 4 ? growCourse(w, { ...req, count: g.best } as CourseRequest) : g;
            const p = e.track?.gates.map((x) => flown(x.pos));
            appendFileSync(outFile, JSON.stringify({ place, level, gaps: `${lo}-${hi}`, seed, best: g.best, ok: !!e.track, opening: Math.round(e.opening * 100) / 100, firstM: p ? Math.round(Math.hypot(p[0]![0] - at[0], p[0]![2] - at[2]) * 10) / 10 : null, ms: Math.round(t1 - t0), ms2: Math.round(performance.now() - t1) }) + '\n');
        }
        process.exit(0);
    }
    const ms = Number(opt('ms', '120000'));
    const count = Number(opt('count', '0'));
    for (const level of opt('levels', 'beginner,medium,pro').split(',') as CourseLevel[])
        for (const g of opt('gaps', 'none').split(',')) for (const seed of opt('seed', '7').split(',').map(Number)) {
            const [minM, maxM] = g === 'none' ? [0, 0] : g.split('-').map(Number) as [number, number];
            const request = {
                seed, level, spread: opt('spread', 'compact'), anyQuality: false, generation: 4,
                anchor: at.map((v) => Math.round(v) + 0), forbid: map ? 'mass' : 'none',
                ...(g === 'none' ? {} : { gaps: { minM, maxM } }), ...(count > 0 ? { count } : {})
            };
            const steps: Record<string, number> = {};
            const t0 = performance.now();
            const input = { walls, transform: [S, ...OFF], spawn: at, scene: { id: SCENE, version: 1 }, created: '2026-12-21T00:00:00.000Z', craftRadiusM, request, elements: true, density: map?.density ?? null, keep: args.includes('--keep') ? saved('d752c7bd-ca576231') : null } as never;
            const hooks = { onStep: (s: string) => { steps[s] = (steps[s] ?? 0) + 1; }, deadline: { at: t0 + ms, now: () => performance.now() } };
            // S2 --lay: what a press now does (adapt.ts layCourse): a course or the one line, what was changed, the tries
            const lay = args.includes('--lay') ? layCourse(input, hooks) : null;
            const r = (lay ? (lay.ok ? lay : { ok: false, reason: lay.near ? `far ${lay.nearM} ${lay.near.join()}` : lay.noJoin ? 'no-join' : 'nothing' }) : planCourse(input, hooks)) as { ok: boolean; reason?: string; track?: TrackFile; adapted?: unknown };
            if (lay) Object.assign(r, { adapted: lay.ok ? lay.changed : null, tries: lay.tries.map((t) => `${t.how}:${t.got}:${t.ms}`).join(' ') });
            const row: Record<string, unknown> = { place, level, gaps: g, count, seed, ok: r.ok, reason: r.reason ?? null, ms: Math.round(performance.now() - t0), steps };
            if (r.track) {
                const p = r.track.gates.map((x) => flown(x.pos));
                const legs = p.slice(1).map((q, i) => Math.hypot(q[0] - p[i]![0], q[1] - p[i]![1], q[2] - p[i]![2]));
                Object.assign(row, { gates: p.length, laps: r.track.laps, firstM: Math.round(Math.hypot(p[0]![0] - at[0], p[0]![1] - at[1], p[0]![2] - at[2]) * 10) / 10, legMin: Math.round(Math.min(...legs) * 10) / 10, legMax: Math.round(Math.max(...legs) * 10) / 10, ver: r.track.generator?.version });
            }
            if (r.adapted !== undefined) Object.assign(row, { adapted: r.adapted, tries: (r as { tries?: number }).tries });
            appendFileSync(outFile, JSON.stringify(row) + '\n');
        }
}
