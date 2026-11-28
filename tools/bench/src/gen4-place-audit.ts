// Lane gen4a, stage A3: planCourse (packages/tracks/src/plan.ts) over the baked walls and the CDN walls of the catalogue
// scans, every level x spread x seed, each course judged by the rules of design gen4.md section 6 (G1-G7). Node only, no
// browser. One row per plan: the answer, its stats, the time and PASS/FAIL per rule; a summary per rule at the end.
// Each scan is planned in a child through the one hang-safe runner (job-runner.ts, lane w1-gentest point 7): a plan past
// --hang-ms is killed and counted as a failed plan with the rule 'hang', and the audit goes on after it (lane n-route: one
// plan on 9baef54b ran over 40 min and stalled the whole audit). The generator's quality against the splats themselves
// is gen-quality.ts (docs/gen-quality.md); this audit keeps the plan rules of gen4.md.
//   npx tsx src/gen4-place-audit.ts [--walls DIR] [--scenes a,b] [--seeds 1,2,3] [--levels beginner,pro] [--enlarged] [--out FILE]
//       [--hang-ms 150000] [--work DIR] [--resume]
//   (internal) --child <jobs file>
import { appendFileSync, existsSync, readdirSync, readFileSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { openVoxelCollision } from '@gsfpv/collision';
import type { VoxelCollision, VoxelMetadata } from '@gsfpv/collision';
import { FIT_BUDGET_MS, LEVELS, RING_MIN_DRONE_DIAMETERS, SMALLEST_DRONE_RADIUS_M, analyzeScan, flownCollision, planCourse, planRules, validateServerTrack } from '@gsfpv/tracks';
import type { CourseLevel, CourseRequest, CourseSpread, SceneTransform } from '@gsfpv/tracks';
import { loadScene } from './scenes';
import { doneKeys, runChild } from './job-runner';

function arg(name: string): string | null {
    const i = process.argv.indexOf(name);
    return i >= 0 && process.argv[i + 1] ? process.argv[i + 1]! : null;
}
const r3 = (n: number): number => Math.round(n * 1000) / 1000;

/** the scans read from the CDN as the page does (no baked walls in the release folder) */
const CDN_SCENES = ['5dfeb49b', '7a475d38', '39e63ce9'];
/** the owner flew these enlarged (brief lines 537-540 and 579): --enlarged plans them at x15 too */
const ENLARGED = ['5dfeb49b', 'ab5efa0e'];
/** design section 6 */
const LUBLIN = '2f1ddf5f', WINTER_GARDEN = '7a475d38', SKULL = '5dfeb49b';
const GOOD_COMPACT = 0.8, GOOD_WIDE = 0.6, CITY_NEAR_MAX = 0.2;
/** gap-gen S3 (G6): plants flown at the owner's size keep this share of gates under the leaves' top */
const PLANTS_UNDER_TOP = 0.8;
const SPREADS: CourseSpread[] = ['compact', 'wide'];

function wallsFromDir(dir: string): VoxelCollision {
    const meta = JSON.parse(readFileSync(join(dir, 'scene.voxel.json'), 'utf8')) as VoxelMetadata;
    let bin: Uint8Array = readFileSync(join(dir, 'scene.voxel.bin'));
    if (bin[0] === 0x1f && bin[1] === 0x8b) bin = gunzipSync(bin);
    return openVoxelCollision(meta, bin);
}

interface Jobs { id: string; dir: string | null; version: number; seeds: number[]; levels: CourseLevel[]; enlarged: boolean; rows: string }
type Row = Record<string, unknown> & { key: string };

/** one scan in the child: every scale x level x spread x seed, one row each, resumed by key */
async function child(jobsFile: string): Promise<void> {
    const J = JSON.parse(readFileSync(jobsFile, 'utf8')) as Jobs;
    const done = doneKeys(J.rows);
    const emit = (row: Row): void => appendFileSync(J.rows, JSON.stringify(row) + '\n');
    const craftR = SMALLEST_DRONE_RADIUS_M; // a 65 mm whoop: the owner's smallest craft, the hardest fit (G1)
    const D = 2 * craftR;
    let base: VoxelCollision;
    try {
        base = J.dir ? wallsFromDir(J.dir) : (await loadScene(J.id)).collision;
    } catch (e) {
        if (!done.has('load')) emit({ key: 'load', id: J.id, error: String(e) });
        console.log(`${J.id} ERROR ${String(e).slice(0, 120)}`);
        return;
    }
    for (const scale of J.enlarged && ENLARGED.includes(J.id) ? [1, 15] : [1]) {
        const T = [scale, 0, 0, 0] as unknown as SceneTransform;
        const walls = scale === 1 ? base : flownCollision(base, T);
        const a = analyzeScan(walls, T);
        for (const level of J.levels)
            for (const spread of SPREADS)
                for (const seed of J.seeds) {
                    const key = `${scale}-${level}-${spread}-${seed}`;
                    if (done.has(key)) continue;
                    console.log(`BEGIN ${key}`);
                    // lane w1-anchor: no pilot here (the spawn is the core): anchor null lays from the core, as this audit measured before
                    const request: CourseRequest = { seed, level, spread, anyQuality: false, anchor: null };
                    const t0 = performance.now();
                    const r = planCourse({ walls, transform: T, spawn: a.core, scene: { id: J.id, version: J.version }, created: '2026-11-19T00:00:00.000Z', craftRadiusM: craftR, request, elements: true });
                    const ms = Math.round(performance.now() - t0);
                    const head = { key, id: J.id, scale, level, spread, seed, kind: a.kind, ms };
                    if (!r.ok) {
                        const rules = { course: false, time: ms <= FIT_BUDGET_MS, ...(J.id === SKULL && scale === 1 ? { x1: false } : {}) };
                        emit({ ...head, ok: false, fitSize: r.fitSize, rules });
                        console.log(`DONE ${J.id} x${scale} ${level} ${spread} ${seed} NO-ROOM fit ${r.fitSize} ${ms} ms`);
                        continue;
                    }
                    const st = r.stats;
                    const L = LEVELS[level];
                    const pr = planRules(request, craftR, a);
                    // a size is stored to the mm in scene units (generate.ts r3): flown at Scene size s it is off by up to
                    // s / 2 mm (the skull at x15: a 1.0625 m square stored as 0.071 flies as 1.065 m)
                    const tol = 1e-3 + 5e-4 * scale;
                    const minOpen = (r.shrunk ? RING_MIN_DRONE_DIAMETERS : L.openingD) * D - tol;
                    const rules: Record<string, boolean> = {
                        course: st.gates >= 1,
                        inside: st.outside === 0,
                        ground: st.underGround === 0,
                        detail: st.goodShare >= (spread === 'compact' ? GOOD_COMPACT : GOOD_WIDE),
                        nearCore: st.startToCoreM <= Math.max(a.coreRadiusM, pr.zoneR),
                        loop: st.closed || st.startFinishM <= pr.legMaxM,
                        opening: st.openingM >= minOpen && st.openingM <= 1.25 * L.openingD * D + tol,
                        // under gatesMin only at the ladder's floor (shrunk, or a level whose opening is 4 D): the
                        // course that fits instead of a refusal; counted as 'short' in the row
                        gates: st.gates <= L.gatesMax && (st.gates >= L.gatesMin || r.shrunk || L.openingD <= RING_MIN_DRONE_DIAMETERS),
                        server: validateServerTrack(r.track).ok,
                        time: ms <= FIT_BUDGET_MS
                    };
                    // gap-gen S1 (G7): a beginner course has the level's gatesMin, shrunk or not
                    if (level === 'beginner') rules.beginnerMin = st.gates >= L.gatesMin;
                    if (J.id === LUBLIN) rules.cityLow = st.nearGroundShare <= CITY_NEAR_MAX;
                    // gap-gen S3: at the owner's size the course stays in the detailed part: the finish as near the
                    // core as the start (compact), and plants keep their gates between the leaves
                    if (scale !== 1 && spread === 'compact') rules.finishNearCore = st.finishToCoreM <= Math.max(a.coreRadiusM, pr.zoneR);
                    // at x1 a plant tray's leaves stand lower than the smallest gate (4 D = 0.34 m): planCourse lays it
                    // without the plants rule there (never a refusal), so the rule is judged where the owner flies it
                    if (a.kind === 'plants' && scale !== 1) rules.underTop = st.underTopShare >= PLANTS_UNDER_TOP;
                    if (J.id === SKULL && scale === 1) rules.x1 = st.gates >= 1;
                    if (J.id === WINTER_GARDEN) {
                        // every gate under a ceiling of the analysis (G5: the course inside the glass house)
                        let under = 0;
                        for (const g of r.track.gates) {
                            const p = [g.pos[0]! * scale, g.pos[1]! * scale, g.pos[2]! * scale];
                            const tx = Math.floor((p[0]! - a.x0) / a.tileM), tz = Math.floor((p[2]! - a.z0) / a.tileM);
                            const t = tx >= 0 && tz >= 0 && tx < a.nx && tz < a.nz ? tz * a.nx + tx : -1;
                            if (t >= 0 && Number.isFinite(a.ceiling[t]!) && p[1]! < a.ceiling[t]!) under++;
                        }
                        rules.room = under === r.track.gates.length;
                    }
                    const failed = Object.entries(rules).filter(([, v]) => !v).map(([k]) => k);
                    emit({ ...head, ok: true, shrunk: r.shrunk, eased: r.eased, short: st.gates < L.gatesMin, stats: { ...st, startFinishM: r3(st.startFinishM), startToCoreM: r3(st.startToCoreM), finishToCoreM: r3(st.finishToCoreM), underTopShare: r3(st.underTopShare), goodShare: r3(st.goodShare), nearGroundShare: r3(st.nearGroundShare), openingM: r3(st.openingM) }, coreRadiusM: r3(a.coreRadiusM), zoneR: r3(pr.zoneR), rules, failed });
                    console.log(`DONE ${J.id} x${scale} ${level} ${spread} ${seed} ${a.kind} gates ${st.gates} open ${r3(st.openingM)}${r.shrunk ? ' shrunk' : ''} good ${r3(st.goodShare)} top ${r3(st.underTopShare)} core ${r3(st.startToCoreM)}/${r3(st.finishToCoreM)} of ${r3(Math.max(a.coreRadiusM, pr.zoneR))} ${ms} ms ${failed.length ? 'FAIL ' + failed.join(',') : 'PASS'}`);
                }
    }
}

async function main(): Promise<void> {
    const root = arg('--walls') ?? 'U:/Temp/gsfpv-train3/walls/release';
    const out = arg('--out') ?? join(import.meta.dirname, '../../../evidence/2026-11-19/gen4/place.json');
    const work = arg('--work') ?? join(tmpdir(), 'gen4-place-audit');
    const hangMs = Number(arg('--hang-ms') ?? 150_000);
    const only = arg('--scenes')?.split(',') ?? null;
    const seeds = (arg('--seeds') ?? '1,2,3').split(',').map(Number);
    const levels = (arg('--levels')?.split(',') as CourseLevel[] | undefined) ?? ['beginner', 'medium', 'pro'];
    const baked = existsSync(root) ? readdirSync(root).filter((d) => /^[0-9a-f]{8}$/.test(d)) : [];
    const newest = (id: string): { dir: string; version: number } => {
        const v = Math.max(...readdirSync(join(root, id)).map((d) => /^v(\d+)$/.exec(d)).filter((m): m is RegExpExecArray => !!m).map((m) => Number(m[1])));
        return { dir: join(root, id, `v${v}`), version: v };
    };
    const all = [...baked.map((id) => ({ id, ...newest(id) })), ...CDN_SCENES.map((id) => ({ id, dir: null as string | null, version: 1 }))].filter((s) => !only || only.includes(s.id));
    // a fresh audit forgets the rows of the last one (--resume keeps them: a run cut short goes on)
    if (!process.argv.includes('--resume')) rmSync(work, { recursive: true, force: true });
    mkdirSync(work, { recursive: true });
    const rows: Row[] = [];
    for (const s of all) {
        const rowsFile = join(work, `rows-${s.id}.jsonl`), jobsFile = join(work, `jobs-${s.id}.json`);
        writeFileSync(jobsFile, JSON.stringify({ id: s.id, dir: s.dir, version: s.version, seeds, levels, enlarged: process.argv.includes('--enlarged'), rows: rowsFile } satisfies Jobs));
        // a plan past the deadline: a failed plan with the rule 'hang' (and 'time'), the child goes on after it
        await runChild({
            label: s.id, args: [jobsFile], hangMs,
            lost: (key, hang, code) => {
                // lost at its start: one failed row for the scan (the audit exits 1), no plan of it ran
                if (key === null) { appendFileSync(rowsFile, JSON.stringify({ key: 'load', id: s.id, ok: false, error: hang ? 'the start hung' : `the start failed: exit ${code}` }) + '\n'); return; }
                const [scale, level, spread, seed] = key.split('-');
                appendFileSync(rowsFile, JSON.stringify({ key, id: s.id, scale: Number(scale), level, spread, seed: Number(seed), ok: false, ms: hang ? hangMs : null, note: hang ? 'hang' : `crash ${code}`, rules: { course: false, time: false, hang: false } }) + '\n');
            }
        });
        if (existsSync(rowsFile)) for (const l of readFileSync(rowsFile, 'utf8').split('\n').filter(Boolean)) rows.push(JSON.parse(l) as Row);
    }
    const tally: Record<string, { pass: number; fail: number }> = {};
    for (const r of rows) for (const [k, v] of Object.entries((r.rules as Record<string, boolean> | undefined) ?? {})) {
        tally[k] ??= { pass: 0, fail: 0 };
        tally[k]![v ? 'pass' : 'fail']++;
    }
    const plans = rows.filter((r) => !('error' in r)).length;
    const hangs = rows.filter((r) => r.note === 'hang').length;
    const failedPlans = rows.filter((r) => Array.isArray(r.failed) ? (r.failed as string[]).length > 0 : r.ok === false).length;
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, JSON.stringify({ what: 'gen4a A3 gen4-place-audit: planCourse over the catalogue scans, rules of design gen4.md section 6', craftRadiusM: SMALLEST_DRONE_RADIUS_M, seeds, hangMs, plans, hangs, failedPlans, tally, rows }, null, 1));
    console.log(`PLANS ${plans} FAILED ${failedPlans} HANGS ${hangs} ${JSON.stringify(tally)} -> ${out}`);
    process.exitCode = failedPlans ? 1 : 0;
}

if (process.argv.includes('--child')) void child(arg('--child')!).then(() => process.exit(0), (e) => { console.error(String(e?.stack ?? e)); process.exit(2); });
else void main();
