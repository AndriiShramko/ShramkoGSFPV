// gen-quality (train 5, lane w1-gentest; grown from lane w1-diag's w1-diag-measure.ts): the course generator's test
// system. One command lays courses over a fixed set of catalogue scans from fixed anchors, judges every gate against the
// splats themselves (splat-rank.ts, never the generator's own quality), checks the thresholds of
// tools/bench/gen-quality/thresholds.json, writes a table, a summary and pictures to the out folder, appends one ledger line
// per scan and version to evidence/gen-quality/ledger.jsonl and exits 1 when a course of version 'head' breaks a threshold.
// Each scan and version is planned in a child process with a per-job hang deadline (a hanging plan is killed, counted and
// the child restarts after it) and resumes from its rows file. Node only, no browser. Reference: docs/gen-quality.md.
//
//   npx tsx src/gen-quality.ts --set quick|full [--versions head,ref:<sha>,old,dir:<path>] [--scans a,b] [--out DIR]
//       [--temp DIR] [--no-ledger] [--hang-ms 150000] [--date YYYY-MM-DD] [--report-only] [--eye [--eye-port 7620]]
//   npx tsx src/gen-quality.ts --set quick|full --against ref:<site's sha>[,press:<sha>] [--versions press] --no-ledger
//       (what a press lays held to what the site lays, ask by ask: gen-quality-against.ts; it alone decides the exit code)
//   npx tsx src/gen-quality.ts --note "<scan> <text>"          (appends a finding to the ledger)
//   npx tsx src/gen-quality.ts --set full --calibrate        (lane w1-forbid: the generator's mass map against the judge's
//       ranks per forbid share, <out>/calibrate.json; no planning)
//   (internal) --child <jobs file>
import { execFileSync, spawn as spawnServer, spawnSync } from 'node:child_process';
import { appendFileSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmdirSync, symlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { deflateSync, gunzipSync } from 'node:zlib';
import { openVoxelCollision, placeStart, sphereOverlaps } from '@gsfpv/collision';
import type { VoxelCollision, VoxelMetadata } from '@gsfpv/collision';
import { compileParams } from '@gsfpv/sim-core';
// the head generator and the page's path: what the page lays and shows (the judge below never reads them)
import { ROUTE_GENERATION, analyzeScan, coursePath, courseStartPose, densityFromJson, frameRadiusOf, massAt as genMassAt, planCourse, routeGround } from '@gsfpv/tracks';
import * as tracks from '@gsfpv/tracks';
import type { CourseGeneration, CourseLevel, CourseSpread, SceneTransform, TrackFile } from '@gsfpv/tracks';
import { loadScene, sceneSettings } from './scenes';
import { REPO } from './evidence';
import { askedPlace, decidingVersions, expectedRefusal, tempDirOf, judgeCourse, compareRun, findingOf, lastRun, ledgerText, parseLedger, pickAnchors, rotatingScan, scanNumbers } from './gen-quality-core';
import type { AnchorKind, Break, CourseNumbers, Expectation, RankedTile, RunLine, Thresholds } from './gen-quality-core';
import { densityMap, massAt, rankAt, rankedTiles, scannedSorted } from './splat-rank';
import { forbidMap, forbidMapFile } from './forbid-map';
import type { ForbidMap } from './forbid-map';
import { doneKeys, pool, runChild } from './job-runner';
import type { Density } from './splat-rank';
import { levelChecks, measureRoute } from './route-measure';
import { hereCells, hereKey, hereSeeds, judgeHereCells } from './gen-quality-here';
import { pressPlan } from './gen-quality-press';
import { againstText, judgeAgainst } from './gen-quality-against';
import { PRESS_WORK_MS } from '../../../apps/fly/src/course/progress';
import type { HereCell, HereRow } from './gen-quality-here';

function arg(name: string): string | null {
    const i = process.argv.indexOf(name);
    return i >= 0 && process.argv[i + 1] ? process.argv[i + 1]! : null;
}
const r2 = (n: number): number => Math.round(n * 100) / 100;
type V3 = [number, number, number];
const dist = (a: readonly number[], b: readonly number[]): number => Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!);
const flat = (a: readonly number[], b: readonly number[]): number => Math.hypot(a[0]! - b[0]!, a[2]! - b[2]!);

const TEMP = tempDirOf(process.argv);
const BAKED = 'U:/Temp/gsfpv-train3/walls/release';
const SET_FILE = join(REPO, 'tools/bench/gen-quality/set.json');
const THRESHOLDS_FILE = join(REPO, 'tools/bench/gen-quality/thresholds.json');
const LEDGER = join(REPO, 'evidence/gen-quality/ledger.jsonl');
/** the site's catalogue (written at the site's build from /api/catalog): the pool of the full set's rotating scan */
const CATALOGUE = join(REPO, 'apps/site/src/generated/catalog.json');
/** the generator of the release of 2026-11-16 (main efd17add: qualityMap -> qualityBounds -> freeSpace -> fitCourse) */
const OLD_SHA = 'efd17add';
const LEVELS: CourseLevel[] = ['beginner', 'medium', 'pro'];
const SPREADS: CourseSpread[] = ['compact', 'wide'];
const T = [1, 0, 0, 0] as unknown as SceneTransform;
const CREATED = '2026-11-26T00:00:00.000Z';
/** the page's deadline (packages/tracks/src/fit.ts FIT_BUDGET_MS); the thresholds file holds the same number */
const PAGE_DEADLINE_MS = 120_000;

interface Walls { walls: VoxelCollision; meta: VoxelMetadata; version: number; flip: boolean; cam: V3; target: V3 }

async function openWalls(id: string): Promise<Walls> {
    if (existsSync(join(BAKED, id))) {
        const dir = join(BAKED, id);
        const v = Math.max(...readdirSync(dir).map((d) => Number(/^v(\d+)$/.exec(d)?.[1] ?? 0)));
        const meta = JSON.parse(readFileSync(join(dir, `v${v}`, 'scene.voxel.json'), 'utf8')) as VoxelMetadata;
        let bin: Uint8Array = readFileSync(join(dir, `v${v}`, 'scene.voxel.bin'));
        if (bin[0] === 0x1f && bin[1] === 0x8b) bin = gunzipSync(bin);
        const walls = openVoxelCollision(meta, bin);
        const s = await sceneSettings(id, v);
        return { walls, meta, version: v, flip: walls.flipXY, cam: s.position, target: s.target };
    }
    const s = await loadScene(id);
    return { walls: s.collision, meta: s.metadata, version: 1, flip: s.collision.flipXY, cam: s.settings.position, target: s.settings.target };
}

// ------------------------------------------------------------------------------------------------------- versions

/** a version of the generator: 'head' the work tree, 'ref:<sha>' packages/tracks of a commit, 'old' the 2026-11-16 flow
 *  (efd17add), 'dir:<path>' a scratch copy holding packages/tracks/src (a negative control) */
interface Version { name: string; file: string; src: string | null; flow: 'plan' | 'old'; /** asked as a pilot's press (gen-quality-press.ts), not as planCourse; 'one': by one worker alone */ press?: boolean | 'one' }

/** packages/tracks of a commit as a scratch copy under the temp folder (git show per file: the repository is only read);
 *  its node_modules holds one junction a dependency, to the work tree's package (Node's ESM resolver does not follow a
 *  junction of the whole node_modules folder across drives), so it runs on today's collision and sound package */
function extractTracks(sha: string, cache: string): string {
    const short = execFileSync('git', ['rev-parse', '--short=8', `${sha}^{commit}`], { cwd: REPO }).toString().trim();
    const root = join(cache, `ref-${short}`);
    const tracks = join(root, 'packages/tracks');
    if (!existsSync(join(tracks, 'src/index.ts'))) {
        const files = execFileSync('git', ['ls-tree', '-r', '--name-only', short, 'packages/tracks/src', 'packages/tracks/package.json'], { cwd: REPO }).toString().split('\n').filter(Boolean);
        for (const f of files) {
            mkdirSync(dirname(join(root, f)), { recursive: true });
            writeFileSync(join(root, f), execFileSync('git', ['show', `${short}:${f}`], { cwd: REPO, maxBuffer: 64 << 20 }));
        }
    }
    const pkg = JSON.parse(readFileSync(join(tracks, 'package.json'), 'utf8')) as { dependencies?: Record<string, string> };
    for (const dep of Object.keys(pkg.dependencies ?? {})) {
        const link = join(tracks, 'node_modules', dep);
        const target = [join(REPO, 'packages/tracks/node_modules', dep), join(REPO, 'node_modules', dep)].find((p) => existsSync(p));
        if (existsSync(link) || !target) continue;
        mkdirSync(dirname(link), { recursive: true });
        symlinkSync(realpathSync(target), link, 'junction');
    }
    return root;
}

function resolveVersion(v: string, cache: string): Version {
    if (v === 'head') return { name: 'head', file: 'head', src: null, flow: 'plan' };
    // lane fix-m92-gen: a pilot's press (layCourse within the page's limit), what the page really lays
    if (v === 'press') return { name: 'press', file: 'press', src: null, flow: 'plan', press: true };
    if (v === 'press-one') return { name: v, file: v, src: null, flow: 'plan', press: 'one' };
    if (v.startsWith('press:')) return { ...resolveVersion(`ref:${v.slice(6)}`, cache), name: v, file: v.replace(':', '-'), press: true };
    if (v === 'old') return { name: 'old', file: 'old', src: join(extractTracks(OLD_SHA, cache), 'packages/tracks/src/index.ts'), flow: 'old' };
    if (v.startsWith('ref:')) {
        const root = extractTracks(v.slice(4), cache);
        const short = root.slice(root.lastIndexOf('ref-') + 4);
        return { name: `ref:${short}`, file: `ref-${short}`, src: join(root, 'packages/tracks/src/index.ts'), flow: 'plan' };
    }
    if (v.startsWith('dir:')) {
        const p = v.slice(4).replace(/\\/g, '/').replace(/\/$/, '');
        const base = p.slice(p.lastIndexOf('/') + 1);
        return { name: `dir:${base}`, file: `dir-${base}`, src: join(p, 'packages/tracks/src/index.ts'), flow: 'plan' };
    }
    if (v.startsWith('control:')) {
        // a broken generator of tools/bench/src/gen-quality-controls: the negative control of one threshold
        const name = v.slice(8);
        const src = join(REPO, 'tools/bench/src/gen-quality-controls', `${name}.ts`);
        if (!existsSync(src)) throw new Error(`no control ${name} (${readdirSync(dirname(src)).join(', ')})`);
        return { name: v, file: `control-${name}`, src, flow: 'plan' };
    }
    throw new Error(`unknown version ${v} (head, press, press-one, press:<sha>, old, ref:<sha>, dir:<path>, control:<name>)`);
}

// ------------------------------------------------------------------------------------------------------- the child

/** sweep (lane fix-gen3, --sweep here): a job of the Here sweep, judged by numbers only (its row adds the start, the ground anchor, the
 *  laps, the frames' radii; no route measure) */
interface Job { key: string; anchor: AnchorKind; at: V3; level: CourseLevel | 'old'; spread: CourseSpread | 'old'; seed: number; sweep?: true }
/** density: lane w1-forbid, the cache file of the generator's own splat mass map (forbid-map.ts); a plan version is handed
 *  it with forbid 'mass', as the page does; absent (--no-map, the old flow): the request names no filter */
/** generation: what the page asks (ROUTE_GENERATION, apps/fly courseAsk: 4 since lane fix-gen3), or --generation 2 (the walk
 *  alone) or 3 (the route of lanes n-route and n-route2, before the Here bound) */
interface JobsFile { scan: string; version: Version; spawn: V3; craftR: number; rows: string; jobs: Job[]; density?: string; generation?: CourseGeneration }

function gatesOf(track: { gates: readonly { pos: readonly number[] }[] } | null): V3[] {
    return track ? track.gates.map((g) => [g.pos[0]!, g.pos[1]!, g.pos[2]!] as V3) : [];
}

const R_TEST = 0.05;
/** does the segment a-b touch a wall, sampled every 0.2 m, leaving out `skip` m around each end (the gate's own opening) */
function segmentHits(walls: VoxelCollision, a: readonly number[], b: readonly number[], skipA: number, skipB: number): boolean {
    const L = dist(a, b);
    const n = Math.max(2, Math.ceil(L / 0.2));
    for (let k = 0; k <= n; k++) {
        const s = (k / n) * L;
        if (s < skipA || L - s < skipB) continue;
        const f = k / n;
        if (sphereOverlaps(walls, a[0]! + f * (b[0]! - a[0]!), a[1]! + f * (b[1]! - a[1]!), a[2]! + f * (b[2]! - a[2]!), R_TEST)) return true;
    }
    return false;
}

/** gates in walls, and legs through walls along straight lines gate to gate (the diagnosis' count: the middle 80 %) */
function straightHits(walls: VoxelCollision, gates: V3[], closed: boolean): { gatesIn: number; legsIn: number } {
    let gatesIn = 0, legsIn = 0;
    for (const g of gates) if (sphereOverlaps(walls, g[0], g[1], g[2], R_TEST)) gatesIn++;
    const legs = closed && gates.length > 2 ? gates.length : gates.length - 1;
    for (let i = 0; i < legs; i++) {
        const a = gates[i]!, b = gates[(i + 1) % gates.length]!;
        const L = dist(a, b);
        if (segmentHits(walls, a, b, 0.1 * L, 0.1 * L)) legsIn++;
    }
    return { gatesIn, legsIn };
}

/** legs through walls along coursePath (the beacon the page flies and the chevrons it draws): a leg runs from a gate's
 *  checkpoint (or the start) to the next gate's; 0.3 m around each gate centre is the gate's own opening */
function pathHits(walls: VoxelCollision, track: TrackFile): number {
    let path: { pos: readonly number[]; stage?: number }[];
    try { path = coursePath(track, T); } catch { return -1; }
    let legs = 0, hit = false;
    for (let i = 1; i < path.length; i++) {
        const a = path[i - 1]!, b = path[i]!;
        const aGate = a.stage !== undefined || i - 1 === 0 ? 0.3 : 0, bGate = b.stage !== undefined ? 0.3 : 0;
        if (!hit && segmentHits(walls, a.pos, b.pos, aGate, bGate)) hit = true;
        if (b.stage !== undefined || i === path.length - 1) { if (hit) legs++; hit = false; }
    }
    return legs;
}

type PlanFn = (input: Record<string, unknown>, hooks?: Record<string, unknown>) => { ok: boolean; track?: unknown; stats?: { closed?: boolean }; shrunk?: boolean; fitSize?: unknown; start?: { pos: [number, number, number]; yawDeg: number } };

async function child(jobsFile: string): Promise<void> {
    const J = JSON.parse(readFileSync(jobsFile, 'utf8')) as JobsFile;
    const done = new Set(existsSync(J.rows) ? readFileSync(J.rows, 'utf8').split('\n').filter(Boolean).map((l) => (JSON.parse(l) as { key: string }).key) : []);
    if (J.jobs.every((j) => done.has(j.key))) return;
    const w = await openWalls(J.scan);
    const mod = J.version.src ? await import(pathToFileURL(J.version.src).href) : null;
    const plan: PlanFn = (J.version.press ? pressPlan((mod ?? tracks) as typeof tracks, J.version.press === 'one') : mod?.planCourse ?? planCourse) as PlanFn;
    const density = J.density ? densityFromJson((JSON.parse(readFileSync(J.density, 'utf8')) as { density: Parameters<typeof densityFromJson>[0] }).density) : null;
    // the Here sweep: the anchor the generator grows a course from (anchorOf at the map's first step), once a place
    const grounds = new Map<string, V3 | null>();
    const groundOf = (at: V3, level: CourseLevel): V3 | null => {
        const k = at.join(',');
        if (!grounds.has(k)) {
            try {
                const a = analyzeScan(w.walls, T);
                const g = routeGround({ walls: w.walls, transform: T, spawn: J.spawn, scene: { id: J.scan, version: w.version }, created: CREATED, craftRadiusM: J.craftR, request: { seed: 1, level, spread: 'compact', anyQuality: false, anchor: askedPlace(at), ...(density ? { forbid: 'mass' } : {}), generation: 3 }, elements: true, ...(density ? { density } : {}) }, a);
                grounds.set(k, [g.anchor[0], g.anchor[1], g.anchor[2]]);
            } catch { grounds.set(k, null); }
        }
        return grounds.get(k)!;
    };
    for (const j of J.jobs) {
        if (done.has(j.key)) continue;
        // Add here: the base course is laid under PREP (a clock of its own in the runner), Add here itself under BEGIN
        console.log(`${j.anchor === 'add' && J.version.flow === 'plan' ? 'PREP' : 'BEGIN'} ${j.key}`);
        let track: TrackFile | null = null, note = '', reason: string | null = null;
        let fresh: number[] | undefined;
        let start: { pos: [number, number, number]; yawDeg: number } | null = null, planClosed: boolean | undefined;
        // the page's request (apps/fly/src/course/course.ts generate): the session spawn, the anchor in whole metres
        const ask = (at: readonly number[], keep: TrackFile | null, deadline: { at: number; now: () => number }) => plan({ walls: w.walls, transform: T, spawn: J.spawn, scene: { id: J.scan, version: w.version }, created: CREATED, craftRadiusM: J.craftR, request: { seed: j.seed, level: j.level, spread: j.spread, anyQuality: false, anchor: askedPlace(at), ...(density ? { forbid: 'mass' } : {}), generation: J.generation ?? ROUTE_GENERATION }, elements: true, ...(density ? { density } : {}), ...(keep ? { keep } : {}) }, { deadline });
        // lane w1-forbid, Add here: the course laid Here at the spawn first (not timed: the pilot laid it before), then Add here
        let kept: TrackFile | null = null;
        if (j.anchor === 'add' && J.version.flow === 'plan') {
            const b = ask(J.spawn, null, { at: performance.now() + PAGE_DEADLINE_MS, now: () => performance.now() });
            kept = b.ok ? (b.track as TrackFile) : null;
            console.log(`BEGIN ${j.key}`);
        }
        const t0 = performance.now();
        /** a press says itself how long the page would have waited (two workers) */
        let waited: number | null = null;
        const deadline = { at: t0 + PAGE_DEADLINE_MS, now: () => performance.now() };
        if (J.version.flow === 'plan' && j.anchor === 'add' && !kept) note = 'no base course at the spawn';
        else if (J.version.flow === 'plan') {
            const r = ask(j.at, kept, deadline);
            waited = (r as { seconds?: number }).seconds ?? null;
            if (r.ok) { track = r.track as TrackFile; note = r.shrunk ? 'shrunk' : ''; start = r.start ?? null; planClosed = r.stats?.closed; } else { reason = (r as { reason?: string }).reason ?? 'no-room'; note = `${reason} fit ${String(r.fitSize)}`; }
            if (track && kept) { const old = new Set(kept.gates.map((g) => JSON.stringify(g.pos))); fresh = track.gates.flatMap((g, i) => (old.has(JSON.stringify(g.pos)) ? [] : [i])); }
        } else {
            // the old worker's else branch (git show efd17add:apps/fly/src/course/worker.ts, lines 74-90); it grows from the
            // place it is given, so the anchor is its spawn
            const old = mod!;
            const unitM = old.sceneUnitM(T);
            const quality = old.qualityMap(w.walls, { unitM });
            const box = old.qualityBounds(quality, j.at);
            const freeOpts = { spawn: j.at, bounds: box ?? undefined, goodAt: box ? old.goodForGate(quality) : undefined, unitM };
            const free = old.freeSpace(w.walls, freeOpts);
            const got = old.fitCourse(free, w.walls, { seed: j.seed, scene: { id: J.scan, version: w.version }, transform: T, created: CREATED, quality: box ? quality : undefined, spawn: j.at, elements: true, craftRadiusM: J.craftR }, old.COURSE_DEFAULTS.gatesMin, old.generateCourse, deadline, (m: number) => old.freeAtMargin(w.walls, freeOpts, m));
            track = got.track;
            note = got.track ? (got.short ? 'short' : '') : 'refused';
        }
        const seconds = waited ?? r2((performance.now() - t0) / 1000);
        const gates = gatesOf(track);
        const closed = !!track && (track.laps ?? 1) > 1;
        const st = straightHits(w.walls, gates, closed);
        const legsPath = track ? pathHits(w.walls, track) : 0;
        // lane n-route2: the level's numbers of the route the course is flown by (route-measure.ts); Add here joins a part to a
        // kept course (its gates and lap are the sum) and the old generator has no level: neither is measured
        let levelRow: Record<string, unknown> = {};
        if (j.sweep) {
            // lane fix-gen3 S3: the start the pilot meets is the page's (courseStartPose on the flown walls), measured with the
            // generator's own frame radius (frameRadiusOf)
            const flownStartPose = track ? courseStartPose(track, T, j.level, J.craftR, w.walls) : null;
            levelRow = { start: flownStartPose ? { pos: [...flownStartPose.pos] as V3, yawDeg: flownStartPose.yawDeg } : null, planStart: start, laps: track?.laps ?? null, version: track?.generator?.version ?? null, radii: track ? track.gates.map((g) => frameRadiusOf(g.shape)) : [], ground: groundOf(j.at, j.level as CourseLevel) };
        } else if (track && start && gates.length >= 2 && j.level !== 'old' && j.anchor !== 'add') {
            try {
                const m = measureRoute(track, start, w.walls, T, j.level, J.craftR, planClosed ?? closed);
                levelRow = { laidBy: m.generation, measure: m, checks: levelChecks(m, j.level, J.craftR) };
            } catch (e) {
                levelRow = { measureError: String((e as Error)?.message ?? e) };
            }
        }
        appendFileSync(J.rows, JSON.stringify({ key: j.key, ok: !!track, note, ...(reason ? { reason } : {}), seconds, gates, gatesIn: st.gatesIn, legsStraight: st.legsIn, legsPath, ...(fresh ? { fresh } : {}), ...levelRow }) + '\n');
        console.log(`DONE ${j.key} ${gates.length} gates ${seconds} s ${note}`);
    }
}

// ------------------------------------------------------------------------------------------------------------ parent

interface SetDef { scans: string[]; spawnSeeds: number[]; flown: Partial<Record<'good' | 'poor' | 'add', number[]>>; rotate: boolean }
interface AnchorRec { pos: V3; rank: number; distM?: number }
interface ScanRec { spawn: AnchorRec; good: AnchorRec | null; poor: AnchorRec | null; found: string }
interface SetFile { what: string; sets: Record<string, SetDef>; names: Record<string, string>; scans: Record<string, ScanRec>; expect?: Expectation[] }

function commitOf(): string {
    const h = execFileSync('git', ['rev-parse', '--short=8', 'HEAD'], { cwd: REPO }).toString().trim();
    const dirty = execFileSync('git', ['status', '--porcelain', '--', 'packages/tracks/src', 'apps/fly/src/course'], { cwd: REPO }).toString().trim();
    return dirty ? `${h}+dirty` : h;
}

/** the pool of the rotating scan: the site's catalogue and the baked release walls */
function cataloguePool(): string[] {
    const ids: string[] = [];
    if (existsSync(CATALOGUE)) for (const s of (JSON.parse(readFileSync(CATALOGUE, 'utf8')) as { scenes: { id: string }[] }).scenes) ids.push(s.id);
    if (existsSync(BAKED)) for (const d of readdirSync(BAKED)) if (/^[0-9a-f]{8}$/.test(d)) ids.push(d);
    return ids;
}

/** a flown anchor: the drone hovering over the tile's centre at the spawn's height, climbing in 0.5 m steps while it
 *  would touch a wall (it never slides sideways: the anchor keeps the tile it was chosen for) */
function placeAnchor(w: Walls, d: Density, sorted: number[], x: number, z: number, spawn: V3, craftR: number): AnchorRec {
    let y = spawn[1];
    for (let k = 0; k < 80 && sphereOverlaps(w.walls, x, y, z, craftR + 0.03); k++) y += 0.5;
    const pos = [r2(x), r2(y), r2(z)] as V3;
    return { pos, rank: r2(rankAt(d, sorted, pos)), distM: r2(flat(pos, spawn)) };
}

async function parent(): Promise<void> {
    const date = arg('--date') ?? new Date().toISOString().slice(0, 10);
    const commit = commitOf();
    const note = arg('--note');
    if (note) {
        mkdirSync(dirname(LEDGER), { recursive: true });
        appendFileSync(LEDGER, ledgerText(findingOf(note, date, commit)) + '\n');
        console.log(`finding appended to ${LEDGER}`);
        return;
    }
    const setName = arg('--set') ?? 'quick';
    const setFile = JSON.parse(readFileSync(SET_FILE, 'utf8')) as SetFile;
    const th = JSON.parse(readFileSync(THRESHOLDS_FILE, 'utf8')) as Thresholds;
    const set = setFile.sets[setName];
    if (!set) throw new Error(`unknown set ${setName} (${Object.keys(setFile.sets).join(', ')})`);
    const cache = join(TEMP, 'cache');
    const outDir = arg('--out') ?? join(TEMP, `run-${setName}-${date}`);
    mkdirSync(outDir, { recursive: true });
    mkdirSync(cache, { recursive: true });
    const hangMs = Number(arg('--hang-ms') ?? 150_000);
    // the page asks ROUTE_GENERATION (courseAsk); --generation 2 plans the walk alone, 3 the route before the Here bound
    const g = arg('--generation');
    const generation: CourseGeneration = g === '2' ? 2 : g === '3' ? 3 : ROUTE_GENERATION;
    let ids = arg('--scans')?.split(',') ?? [...set.scans];
    let rotated: string | null = null;
    if (!arg('--scans') && set.rotate) {
        rotated = rotatingScan(cataloguePool(), set.scans, new Date(`${date}T12:00:00Z`));
        if (rotated) ids = [...ids, rotated];
    }
    const against = arg('--against')?.split(',') ?? null;
    const versions = [...new Set([...(arg('--versions') ?? (against ? 'press' : 'head')).split(','), ...(against ?? [])])].map((v) => resolveVersion(v, cache));
    const preset = JSON.parse(readFileSync(join(REPO, 'packages/sim-core/presets/pavo20pro-3s.json'), 'utf8'));
    const craftR = compileParams(preset).boundRadius; // the page's default drone (apps/fly/src/presets.ts DEFAULT_PRESET)

    // the scans, their judge maps and their fixed anchors (found once, then read from set.json)
    const scans: { id: string; w: Walls; d: Density; sorted: number[]; rec: ScanRec; map: ForbidMap | null; usable: RankedTile[] }[] = [];
    // lane w1-forbid: the generator's own map of every scan (not the judge's), unless --no-map (the path of a page without it)
    const noMap = process.argv.includes('--no-map');
    let setChanged = false;
    for (const id of ids) {
        const w = await openWalls(id);
        const d = await densityMap(id, w, cache);
        const sorted = scannedSorted(d);
        let rec = setFile.scans[id];
        if (!rec) {
            const spawn = placeStart(w.walls, w.cam, w.target, craftR + 0.03).pos.map(r2) as V3; // session findSpawn
            const pick = pickAnchors(rankedTiles(d, sorted), spawn, th.poorRank.value);
            rec = {
                spawn: { pos: spawn, rank: r2(rankAt(d, sorted, spawn)) },
                good: pick.good ? placeAnchor(w, d, sorted, pick.good.x, pick.good.z, spawn, craftR) : null,
                poor: pick.poor ? placeAnchor(w, d, sorted, pick.poor.x, pick.poor.z, spawn, craftR) : null,
                found: date
            };
            setFile.scans[id] = rec;
            setChanged = true;
        }
        const map = noMap ? null : await forbidMap(id, cache, w.walls);
        if (map) console.log(`${id}: the generator's mass map ${map.hash}, ${map.density.splats} splats${map.level !== null ? ` (LOD ${map.level})` : ''}, ${map.density.nx} x ${map.density.nz} cells`);
        scans.push({ id, w, d, sorted, rec, map, usable: rankedTiles(d, sorted).filter((t) => t.rank >= th.poorRank.value) });
        console.log(`${id} ${setFile.names[id] ?? (id === rotated ? 'rotating scan of the week' : '')}: ${d.splats} splats${d.level !== null ? ` (LOD ${d.level})` : ''}, tile ${r2(d.tileM)} m, frame ${d.frame.used} vs ${d.frame.other}; spawn rank ${rec.spawn.rank}, good ${rec.good ? `${rec.good.rank} at ${rec.good.distM} m` : 'none'}, poor ${rec.poor ? `${rec.poor.rank} at ${rec.poor.distM} m` : 'none'}`);
    }
    if (process.argv.includes('--calibrate')) { calibrate(scans, th.poorRank.value, outDir); return; }
    // arrays of plain values on one line: the file stays readable by a person
    if (setChanged) writeFileSync(SET_FILE, JSON.stringify(setFile, null, 1).replace(/\[\s+([^[\]{}]*?)\s+\]/g, (_, inner: string) => `[${inner.split(/,\s*/).join(', ')}]`) + '\n');

    if (arg('--sweep') === 'here') { await hereSweep(scans, versions, craftR, cache, outDir, hangMs, date, commit, setName, th); return; }

    // the jobs: every level and spread; the spawn with the set's seeds, each flown anchor with its seeds
    const work: { label: string; jobs: string; rows: string }[] = [];
    for (const s of scans) for (const v of versions) {
        const anchors: [AnchorKind, V3, number[]][] = [['spawn', s.rec.spawn.pos, set.spawnSeeds]];
        for (const k of ['good', 'poor'] as const) if (set.flown[k] && s.rec[k]) anchors.push([k, s.rec[k]!.pos, set.flown[k]!]);
        // lane w1-forbid: Add here at the good anchor over the spawn's course (the plan flow only)
        if (set.flown.add && s.rec.good && v.flow === 'plan') anchors.push(['add', s.rec.good.pos, set.flown.add]);
        const jobs: Job[] = [];
        // --anchors poor,add: only those kinds (a scan-only trial of one case; never with the ledger)
        const only = arg('--anchors')?.split(',') ?? null;
        for (const [anchor, at, seeds] of anchors) {
            if (only && !only.includes(anchor)) continue;
            if (v.flow === 'old') for (const seed of seeds) jobs.push({ key: `${anchor}-old-old-${seed}`, anchor, at, level: 'old', spread: 'old', seed });
            else for (const level of LEVELS) for (const spread of SPREADS) for (const seed of seeds) jobs.push({ key: `${anchor}-${level}-${spread}-${seed}`, anchor, at, level, spread, seed });
        }
        const rows = join(outDir, `rows-${s.id}-${v.file}.jsonl`), jf = join(outDir, `jobs-${s.id}-${v.file}.json`);
        const density = s.map && v.flow === 'plan' ? forbidMapFile(s.id, cache) : undefined;
        writeFileSync(jf, JSON.stringify({ scan: s.id, version: v, spawn: s.rec.spawn.pos, craftR, rows, jobs, density, generation } satisfies JobsFile));
        work.push({ label: `${s.id} ${v.name}`, jobs: jf, rows });
    }
    const t0 = performance.now();
    // a hang (killed at the deadline) or a crash inside a job: its row says so and the child goes on after it
    const lostRow = (rows: string) => (key: string | null, hang: boolean, code: number | null): void => {
        if (key === null) return; // lost at its start: every job of the child stays missing and is judged a crash
        appendFileSync(rows, JSON.stringify({ key, ok: false, hang, crash: !hang, note: hang ? 'hang' : `crash ${code}`, seconds: hang ? hangMs / 1000 : 0, gates: [] }) + '\n');
    };
    if (!process.argv.includes('--report-only')) await pool(work, 6, async (x) => { await runChild({ label: x.label, args: [x.jobs], hangMs, lost: lostRow(x.rows), nodeArgs: ['--max-old-space-size=8192'] }); });
    const wallMin = r2((performance.now() - t0) / 60_000);

    // the report
    const table: string[] = ['scan\tversion\tanchor\tlevel\tspread\tseed\tstatus\tgates\tmeanRank\tgoodShare\tpoorShare\tminRank\tgate1ToAnchorM\tgatesInWalls\tlegsInWallsPath\tlegsInWallsStraight\tseconds\tbreaks\tnote\tlaidBy\tmaxTurnDeg\tminRadiusM\tlapM\tstartM'];
    const perScan: Record<string, unknown>[] = [];
    const breaks: Break[] = [];
    /** the versions whose breaks decide the exit code: head when it runs, else every version asked for (a control alone) */
    const deciding = decidingVersions(versions.map((v) => v.name));
    const otherBreaks: Record<string, Record<string, number>> = {};
    const ledgerOld = existsSync(LEDGER) ? parseLedger(readFileSync(LEDGER, 'utf8')) : [];
    const ledgerNew: RunLine[] = [];
    /** every course by its version's name (--against) */
    const byVersion = new Map<string, CourseNumbers[]>();
    for (const s of scans) {
        const drawn: Record<string, Drawn[]> = {};
        for (const v of versions) {
            const J = JSON.parse(readFileSync(join(outDir, `jobs-${s.id}-${v.file}.json`), 'utf8')) as JobsFile;
            const got = new Map<string, Record<string, unknown>>();
            if (existsSync(J.rows)) for (const l of readFileSync(J.rows, 'utf8').split('\n').filter(Boolean)) { const r = JSON.parse(l) as Record<string, unknown>; got.set(String(r.key), r); }
            const cs: CourseNumbers[] = [];
            const vBreaks: Break[] = [];
            for (const j of J.jobs) {
                const r = got.get(j.key) ?? { ok: false, crash: true, note: 'missing (the child ended before it: see the ERR lines of the log)', seconds: 0, gates: [] };
                const gs = (r.gates as V3[]) ?? [];
                const ranks = gs.map((g) => rankAt(s.d, s.sorted, g));
                const n = gs.length;
                const anchorRank = r2(rankAt(s.d, s.sorted, j.at));
                // Add here: its gate 1 is the new gate nearest the anchor (the kept course's gates stand at the spawn)
                const fresh = (r.fresh as number[] | undefined)?.map((i) => gs[i]!).filter(Boolean) ?? [];
                const first = j.anchor === 'add' && fresh.length ? fresh.reduce((a, b) => (flat(b, j.at) < flat(a, j.at) ? b : a)) : gs[0];
                const usable = anchorRank >= th.poorRank.value ? j.at : nearestUsable(s.usable, j.at);
                const c: CourseNumbers = {
                    scan: s.id, version: v.name, anchor: j.anchor, level: j.level, spread: j.spread, seed: j.seed,
                    status: r.hang ? 'hang' : r.ok ? 'ok' : r.crash ? 'crash' : 'refused', gates: n,
                    meanRank: n ? r2(ranks.reduce((p, q) => p + q, 0) / n) : null,
                    goodShare: n ? r2(gs.filter((g) => massAt(s.d, g) >= s.d.median).length / n) : null,
                    poorShare: n ? r2(ranks.filter((k) => k < th.poorRank.value).length / n) : null,
                    minRank: n ? r2(Math.min(...ranks)) : null,
                    gate1ToAnchorM: first ? r2(flat(first, askedPlace(j.at))) : null,
                    gate1ToUsableM: first && usable ? r2(flat(first, usable)) : null,
                    gatesInWalls: Number(r.gatesIn ?? 0), legsInWallsPath: Number(r.legsPath ?? 0), legsInWallsStraight: Number(r.legsStraight ?? 0),
                    seconds: Number(r.seconds ?? 0), anchorRank, gate1: first ?? null,
                    laidBy: (r.laidBy as CourseNumbers['laidBy']) ?? null, levelChecks: (r.checks as CourseNumbers['levelChecks']) ?? null,
                    reason: (r.reason as string | undefined) ?? null, at: j.at, ...(j.anchor === 'add' && r.ok ? { added: fresh.length } : {}),
                    // lane fix-gen4: the dialog's Here of generation 4 (plan.ts hereBoundOf) is judged from the place asked
                    here: (J.generation ?? ROUTE_GENERATION) >= 4 && j.spread === 'compact' && j.anchor !== 'add'
                };
                const b = judgeCourse(c, th, setFile.expect ?? []);
                vBreaks.push(...b);
                cs.push(c);
                (drawn[v.name] ??= []).push({ anchor: j.anchor, level: j.level, gates: gs });
                table.push([s.id, v.name, j.anchor, j.level, j.spread, j.seed, c.status, n, c.meanRank ?? '', c.goodShare ?? '', c.poorShare ?? '', c.minRank ?? '', c.gate1ToAnchorM ?? '', c.gatesInWalls, c.legsInWallsPath, c.legsInWallsStraight, c.seconds, b.map((x) => x.number).join(',') || (expectedRefusal(c, setFile.expect ?? []) ? 'expected refusal (set.json expect)' : ''), String(r.note ?? ''), c.laidBy ?? '', ...(['maxTurnDeg', 'minRadiusM', 'lapM', 'startM'] as const).map((k) => (r.measure as Record<string, number> | undefined)?.[k] ?? '')].join('\t'));
            }
            if (deciding.includes(v.name)) breaks.push(...vBreaks);
            else for (const b of vBreaks) { const o = (otherBreaks[v.name] ??= {}); o[`${b.scan} ${b.number}`] = (o[`${b.scan} ${b.number}`] ?? 0) + 1; }
            byVersion.set(v.name, [...(byVersion.get(v.name) ?? []), ...cs]);
            const numbers = scanNumbers(cs, vBreaks.length);
            const line: RunLine = { kind: 'run', date, commit, set: setName, scan: s.id, version: v.name, numbers, verdict: vBreaks.length ? 'fail' : 'pass' };
            const change = compareRun(numbers, lastRun(ledgerOld, s.id, setName, v.name));
            ledgerNew.push(line);
            perScan.push({ scan: s.id, name: setFile.names[s.id] ?? null, version: v.name, verdict: line.verdict, numbers, change, breakNumbers: [...new Set(vBreaks.map((x) => x.number))] });
            const changed = Object.entries(change).filter(([, c]) => c !== 'same').map(([k, c]) => `${k} ${c}`).join(', ');
            console.log(`${s.id} ${v.name}: ${line.verdict.toUpperCase()} ${vBreaks.length} breaks; rank ${numbers.meanRank} good ${numbers.goodShare} poor ${numbers.poorShare} gate1->spawn ${numbers.medGate1ToSpawnM} m; vs last: ${changed || 'all same'}`);
        }
        picture(s.d, s.sorted, s.rec, drawn, th.poorRank.value, (v) => join(outDir, `top-${s.id}-${v.replace(/[:/]/g, '-')}.png`));
    }
    writeFileSync(join(outDir, 'table.tsv'), table.join('\n') + '\n');
    // lane fix-gen3 S4: the Here sweep's worst case as a threshold of every set run (hereFarShareMax): the dialog's Here at the
    // spawn, the good and the poor anchor, every level, the seeds the live check met (iviw32 laid gate 1 41.51 m away);
    // --no-here leaves it out (a trial of one case)
    let here: (HereCell & { version: string })[] = [];
    if (!against && !process.argv.includes('--no-here') && !arg('--anchors')) {
        here = await hereRun(scans, versions, craftR, cache, outDir, hangMs, hereSeeds(0, HERE_LIVE_SEEDS), 6);
        for (const b of judgeHereCells(here, th)) {
            if (deciding.includes(b.version)) breaks.push(b);
            else { const o = (otherBreaks[b.version] ??= {}); o[`${b.scan} ${b.number}`] = (o[`${b.scan} ${b.number}`] ?? 0) + 1; }
        }
        for (const c of here) console.log(`${c.scan} ${c.version} Here ${c.level}: ${c.courses} courses, far ${c.far}, worst gate 1 ${c.worstM} m, refused ${c.refused}, lost ${c.lost}`);
    }
    // lane fix2-m92-gen: the press held to the site's planner; the thresholds' breaks are then only told
    const held = against ? judgeAgainst(byVersion.get(versions[0]!.name) ?? [], byVersion.get(resolveVersion(against[0]!, cache).name) ?? [], against[1] ? byVersion.get(resolveVersion(against[1], cache).name) ?? [] : [], PRESS_WORK_MS / 1000) : null;
    const exit = (held ? held.breaks : breaks).length ? 1 : 0;
    const summary = {
        what: 'gen-quality: courses of the generator judged against the splats (tools/bench/gen-quality/thresholds.json); breaks = every threshold a course of head breaks',
        set: setName, date, commit, versions: versions.map((v) => v.name), rotated, wallMinutes: wallMin,
        scans: scans.map((s) => ({ id: s.id, name: setFile.names[s.id] ?? null, splats: s.d.splats, lod: s.d.level, tileM: r2(s.d.tileM), frame: s.d.frame, anchors: s.rec })),
        perScan, here, exit, breaks, otherVersionsBreaks: otherBreaks, ...(held ? { against: { base: against, withinS: PRESS_WORK_MS / 1000, ...held } } : {})
    };
    writeFileSync(join(outDir, 'summary.json'), JSON.stringify(summary, null, 1));
    if (!process.argv.includes('--no-ledger') && !arg('--anchors')) {
        mkdirSync(dirname(LEDGER), { recursive: true });
        appendFileSync(LEDGER, ledgerNew.map(ledgerText).join('\n') + '\n');
    }
    const byNumber: Record<string, number> = {};
    for (const b of breaks) byNumber[`${b.scan} ${b.number}`] = (byNumber[`${b.scan} ${b.number}`] ?? 0) + 1;
    console.log(`GEN-QUALITY ${setName} ${exit ? 'FAIL' : 'PASS'}: ${deciding.join('+')} breaks ${breaks.length} ${JSON.stringify(byNumber)}; other versions ${JSON.stringify(otherBreaks)}; ${wallMin} min; ${outDir}${process.argv.includes('--no-ledger') ? '' : `; ledger +${ledgerNew.length}`}`);
    if (held) {
        console.log(`${againstText(held.cells)}\n${againstText(held.levels)}`);
        for (const b of held.breaks) console.log(`WORSE ${b}`);
        console.log(`GEN-QUALITY AGAINST ${against!.join(' floor ')} ${exit ? 'FAIL' : 'PASS'}: ${versions[0]!.name}, ${held.breaks.length} breaks, ${held.levels.reduce((n, c) => n + c.asks, 0)} asks the base ended within ${PRESS_WORK_MS / 1000} s`);
    }
    process.exitCode = exit;
    if (process.argv.includes('--eye')) await eye(scans.map((s) => s.id), outDir, Number(arg('--eye-port') ?? 7620));
}

/** the centre of the usable judge tile nearest to p (flat), at p's height; null when the scan has none */
// ------------------------------------------------------------------------------------------------- the Here sweep

/** the seeds the live check met on 887f27aa beginner Here (car 10 and car 11 releases: iviw32 laid gate 1 41.51 m away) */
const HERE_LIVE_SEEDS = ['iviw32', 'rk5t19', 'jbfukg', 'rm9vad'].map((s) => parseInt(s, 36));

/** lane fix-gen3, `--sweep here [--seeds 67] [--jobs 6]`: the dialog's Here at every level, `--seeds` fixed seeds (and the live
 *  ones) at the spawn, the good and the poor anchor of every scan of the set; numbers only (gen-quality-here.ts). Writes
 *  here-sweep.json in the run folder (and --evidence <file>); exit 1 when a course of head lays gate 1 farther than
 *  HERE_FAR_M from the place asked (lane fix-gen4) */
async function hereSweep(scans: { id: string; rec: ScanRec; map: ForbidMap | null }[], versions: Version[], craftR: number, cache: string, outDir: string, hangMs: number, date: string, commit: string, setName: string, th: Thresholds): Promise<void> {
    const seeds = hereSeeds(Number(arg('--seeds') ?? 67), HERE_LIVE_SEEDS);
    const t0 = performance.now();
    const cells = await hereRun(scans, versions, craftR, cache, outDir, hangMs, seeds, Number(arg('--jobs') ?? 6));
    const deciding = decidingVersions(versions.map((v) => v.name));
    const far = cells.filter((c) => deciding.includes(c.version)).reduce((n, c) => n + c.far, 0);
    // lane fix-gen3 S4: judged by thresholds.json hereFarShareMax (and a lost course by crashesMax)
    const breaks = judgeHereCells(cells.filter((c) => deciding.includes(c.version)), th);
    const out = { what: 'gen-quality --sweep here (lane fix-gen3): the dialog\'s Here at every level, fixed seeds at the spawn, the good and the poor anchor; far = gate 1 farther than 10 m (flat) from the place asked (lane fix-gen4; never the anchor the map moved)', set: setName, date, commit, versions: versions.map((v) => v.name), seedsPerAnchor: seeds.length, wallMinutes: r2((performance.now() - t0) / 60_000), cells, breaks };
    writeFileSync(join(outDir, 'here-sweep.json'), JSON.stringify(out, null, 1));
    const ev = arg('--evidence');
    if (ev) { mkdirSync(dirname(ev), { recursive: true }); writeFileSync(ev, JSON.stringify(out, null, 1) + '\n'); }
    console.log('scan\tversion\tlevel\tcourses\tfar\tworstM\trefused\topen\tcone\tlost');
    for (const c of cells) console.log([c.scan, c.version, c.level, c.courses, c.farShare, c.worstM, c.refusedShare, c.openShare, c.coneShare, c.coneBlockShare, c.lost].join('\t'));
    console.log(`GEN-QUALITY here ${breaks.length ? 'FAIL' : 'PASS'}: far courses ${far}; breaks ${breaks.map((b) => `${b.scan} ${b.level} ${b.number}`).join(', ') || 0}; ${out.wallMinutes} min; ${outDir}`);
    process.exitCode = breaks.length ? 1 : 0;
}

/** the Here sweep's plans (the dialog's Here, spread compact, at the spawn, the good and the poor anchor, every level, `seeds`),
 *  `jobsAtOnce` children at a time (none with --report-only: the rows already written are read); its cells a scan, version
 *  and level */
async function hereRun(scans: { id: string; rec: ScanRec; map: ForbidMap | null }[], versions: Version[], craftR: number, cache: string, outDir: string, hangMs: number, seeds: readonly number[], jobsAtOnce: number): Promise<(HereCell & { version: string })[]> {
    const work: { label: string; jobs: string; rows: string; scan: string; version: string; at: Record<string, V3> }[] = [];
    for (const s of scans) for (const v of versions) {
        if (v.flow !== 'plan') continue;
        const density = s.map ? forbidMapFile(s.id, cache) : undefined;
        const at: Record<string, V3> = {};
        for (const k of ['spawn', 'good', 'poor'] as const) {
            const rec = s.rec[k];
            if (!rec) continue;
            at[k] = rec.pos;
            // one child a scan, anchor and level (18 on the quick set: --jobs of them at a time)
            for (const level of LEVELS) {
                const jobs: Job[] = seeds.map((seed) => ({ key: hereKey(k, level, seed), anchor: k, at: rec.pos, level, spread: 'compact', seed, sweep: true }));
                const rows = join(outDir, `here-${s.id}-${v.file}-${k}-${level}.jsonl`), jf = join(outDir, `here-jobs-${s.id}-${v.file}-${k}-${level}.json`);
                writeFileSync(jf, JSON.stringify({ scan: s.id, version: v, spawn: s.rec.spawn.pos, craftR, rows, jobs, density, generation: (arg('--generation') === '3' ? 3 : ROUTE_GENERATION) as CourseGeneration } satisfies JobsFile));
                work.push({ label: `${s.id} ${v.name} ${k} ${level}`, jobs: jf, rows, scan: s.id, version: v.name, at });
            }
        }
    }
    const lostRow = (rows: string) => (key: string | null, hang: boolean, code: number | null): void => {
        if (key !== null) appendFileSync(rows, JSON.stringify({ key, ok: false, hang, crash: !hang, note: hang ? 'hang' : `crash ${code}`, seconds: 0, gates: [] }) + '\n');
    };
    if (!process.argv.includes('--report-only')) await pool(work, jobsAtOnce, async (x) => { await runChild({ label: x.label, args: [x.jobs], hangMs, lost: lostRow(x.rows), nodeArgs: ['--max-old-space-size=8192'] }); });
    const cells: (HereCell & { version: string })[] = [];
    for (const s of scans) for (const v of versions) {
        const mine = work.filter((x) => x.scan === s.id && x.version === v.name);
        if (!mine.length) continue;
        const rows: HereRow[] = mine.flatMap((x) => (existsSync(x.rows) ? readFileSync(x.rows, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l) as HereRow) : []));
        for (const c of hereCells(s.id, rows, mine[0]!.at)) cells.push({ ...c, version: v.name });
    }
    return cells;
}

function nearestUsable(tiles: readonly RankedTile[], p: readonly number[]): V3 | null {
    let best: RankedTile | null = null, bd = Infinity;
    for (const t of tiles) { const e = Math.hypot(t.x - p[0]!, t.z - p[2]!); if (e < bd) { bd = e; best = t; } }
    return best ? [best.x, p[1]!, best.z] : null;
}

/** lane w1-forbid, --calibrate: FORBID_SHARE (packages/tracks/src/plan.ts) against the judge. Per scan and share: of the
 *  judge's poor tiles (rank under the poor line) the share the generator's map still ALLOWS (mass at the tile centre at least
 *  share x its median: gates could stand there), and of the judge's good tiles (rank at least 0.5) the share it FORBIDS
 *  (room lost). Two independent counts: the judge's map (splat-rank.ts) and the generator's (splat-density.ts). */
const CAL_SHARES = [0.1, 0.15, 0.2, 0.25, 0.3, 0.35, 0.4, 0.45, 0.5, 0.6, 0.75, 1];
function calibrate(scans: { id: string; d: Density; sorted: number[]; map: ForbidMap | null }[], poorRank: number, outDir: string): void {
    const rows: { scan: string; share: number; poorAllowed: number; goodForbidden: number; scannedForbidden: number }[] = [];
    for (const s of scans) {
        if (!s.map) continue;
        const g = s.map.density;
        const tiles = rankedTiles(s.d, s.sorted).map((t) => ({ rank: t.rank, m: genMassAt(g, t.x, t.z) }));
        const poor = tiles.filter((t) => t.rank < poorRank), good = tiles.filter((t) => t.rank >= 0.5);
        for (const share of CAL_SHARES) {
            const min = share * g.median;
            rows.push({ scan: s.id, share, poorAllowed: r2(poor.filter((t) => t.m >= min).length / Math.max(1, poor.length)), goodForbidden: r2(good.filter((t) => t.m < min).length / Math.max(1, good.length)), scannedForbidden: r2(tiles.filter((t) => t.m < min).length / Math.max(1, tiles.length)) });
        }
    }
    writeFileSync(join(outDir, 'calibrate.json'), JSON.stringify({ what: 'gen-quality --calibrate: per scan and forbid share, poorAllowed = judge-poor tiles the generator map allows, goodForbidden = judge-good tiles (rank >= 0.5) it forbids, scannedForbidden = all judged tiles it forbids', poorRank, rows }, null, 1));
    for (const share of CAL_SHARES) console.log(`share ${share}: ${rows.filter((r) => r.share === share).map((r) => `${r.scan} poorAllowed ${r.poorAllowed} goodForbidden ${r.goodForbidden} forbidden ${r.scannedForbidden}`).join(' | ')}`);
    console.log(`CALIBRATE ${join(outDir, 'calibrate.json')}`);
}

// ------------------------------------------------------------------------------------------------------ the pilot's eye

const GPU_LOCK = 'C:/dev/.gpu-lock';

/** --eye: one page picture a scan on a local release build, render on, inside the shared GPU lock. Builds dist/ only when
 *  it is missing (delete dist/ when the lane is done); the probe is tools/bench/scripts/gen-quality-eye.mjs. Its verdict
 *  goes to <out>/eye.json; a scan without a course is printed, it does not change the exit code (judging the picture is
 *  an agent's step). */
async function eye(ids: string[], outDir: string, port: number): Promise<void> {
    const dist = join(REPO, 'dist');
    if (!existsSync(join(dist, 'fly'))) {
        console.log('eye: building the release (scripts/build-release.mjs)');
        execFileSync(process.execPath, [join(REPO, 'scripts/build-release.mjs')], { cwd: REPO, stdio: 'inherit' });
    }
    if (!existsSync(join(dist, 'walls')) && existsSync(BAKED)) cpSync(BAKED, join(dist, 'walls'), { recursive: true });
    const server = spawnServer(process.execPath, [join(REPO, 'tools/bench/scripts/serve-csp.mjs'), dist, String(port)], { stdio: 'ignore' });
    const base = `http://localhost:${port}/en`;
    try {
        for (let i = 0; i < 60; i++) { if (await fetch(`${base}/fly/`).then((r) => r.ok, () => false)) break; await new Promise((r) => setTimeout(r, 1000)); }
        for (;;) { try { mkdirSync(GPU_LOCK); break; } catch { console.log('eye: waiting for the GPU lock'); await new Promise((r) => setTimeout(r, 15_000)); } }
        try {
            const r = spawnSync(process.execPath, [join(REPO, 'tools/bench/scripts/gen-quality-eye.mjs'), base, outDir, ids.join(',')], { cwd: REPO, encoding: 'utf8', timeout: 20 * 60_000 });
            const line = (r.stdout ?? '').trim().split('\n').pop() ?? '';
            writeFileSync(join(outDir, 'eye.json'), line + '\n');
            console.log(`EYE ${r.status === 0 ? 'PASS' : 'FAIL'}: ${line.slice(0, 600)}`);
        } finally { rmdirSync(GPU_LOCK); }
    } finally { server.kill(); }
}

// ---------------------------------------------------------------------------------------------------------- picture

function png(wd: number, ht: number, rgb: Uint8Array): Buffer {
    const crcT = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
    const crc = (b: Buffer): number => { let c = -1; for (const x of b) c = crcT[(c ^ x) & 255]! ^ (c >>> 8); return (c ^ -1) >>> 0; };
    const chunk = (type: string, data: Buffer): Buffer => {
        const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
        const td = Buffer.concat([Buffer.from(type), data]);
        const c = Buffer.alloc(4); c.writeUInt32BE(crc(td));
        return Buffer.concat([len, td, c]);
    };
    const raw = Buffer.alloc((wd * 3 + 1) * ht);
    for (let y = 0; y < ht; y++) { raw[y * (wd * 3 + 1)] = 0; Buffer.from(rgb.buffer, rgb.byteOffset + y * wd * 3, wd * 3).copy(raw, y * (wd * 3 + 1) + 1); }
    const ih = Buffer.alloc(13); ih.writeUInt32BE(wd, 0); ih.writeUInt32BE(ht, 4); ih[8] = 8; ih[9] = 2;
    return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

const COLORS: Record<string, V3> = { beginner: [40, 220, 60], medium: [250, 220, 30], pro: [240, 40, 40], old: [255, 140, 0] };

/** one picture per scan and version, one panel per anchor kind (left to right spawn, good, poor), north up: the splat
 *  mass in grey, poor tiles shaded red, good tiles tinted green; each course's gates joined in order in its level's
 *  colour, gate 1 a large dot ringed black; the anchor a cyan ring, the spawn a small cyan dot */
interface Drawn { anchor: AnchorKind; level: string; gates: V3[] }
function picture(d: Density, sorted: number[], rec: ScanRec, byVersion: Record<string, Drawn[]>, poorRank: number, fileOf: (v: string) => string): void {
    for (const [v, cs] of Object.entries(byVersion)) {
        const kinds = (['spawn', 'good', 'poor', 'add'] as AnchorKind[]).filter((k) => cs.some((c) => c.anchor === k));
        if (!kinds.length) continue;
        const P = 520, scale = P / Math.max(d.nx, d.nz), pw = Math.ceil(d.nx * scale), ph = Math.ceil(d.nz * scale);
        const W = pw * kinds.length + 10 * (kinds.length - 1), H = ph;
        const img = new Uint8Array(W * H * 3);
        const top = sorted[Math.floor(0.99 * (sorted.length - 1))] || 1;
        const poorMass = sorted[Math.floor(poorRank * sorted.length)] ?? 0;
        const put = (x0: number, x: number, y: number, c: V3): void => {
            if (x < 0 || y < 0 || x >= pw || y >= H) return;
            const o = (y * W + x0 + x) * 3; img[o] = c[0]; img[o + 1] = c[1]; img[o + 2] = c[2];
        };
        const dot = (x0: number, cx: number, cy: number, r: number, c: V3, ring = false): void => {
            for (let y = Math.floor(cy - r - 1); y <= cy + r + 1; y++) for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++) {
                const e = Math.hypot(x - cx, y - cy);
                if (ring ? Math.abs(e - r) <= 1 : e <= r) put(x0, x, y, c);
            }
        };
        const line = (x0: number, ax: number, ay: number, bx: number, by: number, c: V3): void => {
            const n = Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay)));
            for (let k = 0; k <= n; k++) put(x0, Math.round(ax + ((bx - ax) * k) / Math.max(1, n)), Math.round(ay + ((by - ay) * k) / Math.max(1, n)), c);
        };
        const at = (p: readonly number[]): [number, number] => [((p[0]! - d.x0) / d.tileM) * scale, ((p[2]! - d.z0) / d.tileM) * scale];
        kinds.forEach((k, i) => {
            const x0 = i * (pw + 10);
            for (let y = 0; y < ph; y++) for (let x = 0; x < pw; x++) {
                const t = Math.min(d.nz - 1, Math.floor(y / scale)) * d.nx + Math.min(d.nx - 1, Math.floor(x / scale));
                const m = d.mass[t]!, g = Math.round(255 * Math.min(1, Math.log1p(m) / Math.log1p(top)));
                const scanned = d.count[t]! > 0;
                const poor = scanned && m < poorMass, good = scanned && m >= d.median;
                put(x0, x, y, poor ? [Math.max(90, g), Math.round(g * 0.35), Math.round(g * 0.35)] : good ? [Math.round(g * 0.7), g, Math.round(g * 0.7)] : [g, g, g]);
            }
            const mine = cs.filter((q) => q.anchor === k);
            for (const c of mine) {
                const col = COLORS[c.level] ?? [255, 255, 255];
                const ps = c.gates.map(at);
                for (let g = 1; g < ps.length; g++) line(x0, ps[g - 1]![0], ps[g - 1]![1], ps[g]![0], ps[g]![1], col);
                ps.forEach(([x, y], g) => dot(x0, x, y, g === 0 ? 2.5 : 2, col));
            }
            // gate 1 of every course on top: a large dot ringed black
            for (const c of mine) if (c.gates[0]) { const [x, y] = at(c.gates[0]); dot(x0, x, y, 6, [0, 0, 0]); dot(x0, x, y, 4.5, COLORS[c.level] ?? [255, 255, 255]); }
            const anchor = (k === 'add' ? rec.good : rec[k])?.pos ?? rec.spawn.pos;
            const [ax, ay] = at(anchor); dot(x0, ax, ay, 9, [0, 220, 255], true); dot(x0, ax, ay, 8, [0, 220, 255], true);
            const [sx, sy] = at(rec.spawn.pos); dot(x0, sx, sy, 3, [0, 220, 255]);
        });
        writeFileSync(fileOf(v), png(W, H, img));
    }
}

if (process.argv.includes('--child')) {
    void child(arg('--child')!).then(() => process.exit(0), (e) => { console.error(String(e?.stack ?? e)); process.exit(2); });
} else void parent().catch((e) => { console.error(String(e?.stack ?? e)); process.exit(2); });
