// Lane fix-m90-gen (train 6): the repairs of the m90-gen review (U:/Temp/gsfpv-train4/reviews/m90-gen.md).
// 1. BLOCKER: Shift+G, Here, Build on a scan whose walls are built in the browser, Esc while they build, then Shift+G, Here,
//    Build again: the second press's job must run when the walls come in (the old wallsFirst dropped it and ran the
//    cancelled one, which returned at generate's live check and left the flight paused with no box).
// 2. MAJOR: the walls' arrival kept the craft at the spawn (installCollision rebuilt the model there): a flying craft that
//    waits for its course must stay where it is, or move the least distance out of a wall, never back to the spawn.
// 3. minor: the course's box shows from Build on with the walls as its first step; the course's steps go on in it.
// Negative control: on 621ad004 walls-first.ts has no WallsWait, session has no takeQueuedHere, ProgressClock no `since`.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { S, replayLives } from '../../../packages/sim-core/src';
import type { Runner } from '../../../packages/sim-core/src';
import { openVoxelCollision } from '../../../packages/collision/src';
import type { VoxelMetadata } from '../../../packages/collision/src';
import { FlightSession } from '../../../apps/fly/src/session';
import type { SessionOptions } from '../../../apps/fly/src/session';
import { depsFor } from '../../../apps/fly/src/session/replay';
import { CoursePress, type AnchorFrom } from '../../../apps/fly/src/course/anchor';
import { WallsWait, withWalls } from '../../../apps/fly/src/walls-first';
import { ProgressClock, WALLS_FIRST_MS, planSteps, stepText } from '../../../apps/fly/src/course/progress';
import { fakeDocument } from './helpers/fake-dom';

const ROOT = join(__dirname, '..', '..', '..');
const flush = (): Promise<void> => new Promise((r) => setTimeout(r, 0));

/** the flight's hold, counted */
function flight() {
    const log: string[] = [];
    return { log, hold: { pause: () => void log.push('pause'), resume: () => void log.push('resume') } };
}

/**
 * The course's press path as course.ts wires it: the dialog's build holds the flight and calls generate; generate drops a
 * cancelled press (live), waits for the walls through ONE WallsWait (wallsFirst), and with walls lays the course and ends
 * the hold. `finish` resolves the walls build.
 */
function pressPath() {
    const f = flight();
    const presses = new CoursePress(f.hold);
    const wait = new WallsWait();
    let has = false;
    let finish: (ok: boolean) => void = () => undefined;
    const laid: number[] = [];
    const idOf = (from: AnchorFrom): number => (from.kind === 'pressed' ? from.place.id : -1);
    const wallsFirst = (go: () => void): void => {
        if (!wait.want(go)) return;
        void withWalls({ has: () => has, build: () => new Promise<boolean>((r) => { finish = (ok) => { has = ok; r(ok); }; }), scene: () => 'd752c7bd' }, () => wait.run())
            .then(() => wait.ended());
    };
    const generate = (from: AnchorFrom): void => {
        if (!presses.live(from)) return;
        if (!has) return wallsFirst(() => generate(from));
        laid.push(idOf(from));
        presses.laid();
    };
    const build = (): AnchorFrom => {
        const from = presses.press(new Float64Array(64), [0, 0, 0], { s: 1, t: [0, 0, 0] });
        presses.hold();
        generate(from);
        return from;
    };
    return { f, presses, laid, build, finish: (ok: boolean) => finish(ok), idOf };
}

describe('fix-m90-gen 1: press, Esc while the walls build, press again', () => {
    it('the second press is laid when the walls come in and its hold ends (old: nothing laid, the flight stayed paused)', async () => {
        const p = pressPath();
        p.build();
        expect(p.presses.held).toBe(true);
        p.presses.cancel(); // Esc 1.2 s later, the walls still build
        expect(p.presses.held).toBe(false);
        const second = p.build();
        expect(p.presses.held).toBe(true);
        p.finish(true); // the walls arrive after the cancel
        await flush();
        await flush();
        expect(p.laid).toEqual([p.idOf(second)]);
        expect(p.presses.held).toBe(false);
        expect(p.f.log).toEqual(['pause', 'resume', 'pause', 'resume']);
    });

    it('a press cancelled with no press after it builds nothing and holds nothing when its walls come', async () => {
        const p = pressPath();
        p.build();
        p.presses.cancel();
        p.finish(true);
        await flush();
        await flush();
        expect(p.laid).toEqual([]);
        expect(p.presses.held).toBe(false);
    });

    it('WallsWait: one wait, the latest action runs once; a failed build keeps it for walls that come later', () => {
        const w = new WallsWait();
        const ran: string[] = [];
        expect(w.want(() => ran.push('a'))).toBe(true);
        expect(w.want(() => ran.push('b'))).toBe(false);
        expect(w.waiting).toBe(true);
        w.ended(); // the build failed
        expect(w.waiting).toBe(false);
        w.run(); // the walls button brought them later
        w.run();
        expect(ran).toEqual(['b']);
    });

    it('course.ts waits for the walls through WallsWait and runs the latest press (the wiring above)', () => {
        const src = readFileSync(join(ROOT, 'apps/fly/src/app/builtin/course.ts'), 'utf8');
        expect(src).toMatch(/if \(!wallsWait\.want\(go\)\) return;/);
        expect(src).toMatch(/wallsWait\.run\(\);/);
        expect(src).not.toMatch(/if \(wallsWait\) return;/);
    });
});

// ---- 2: the walls' arrival and the craft (the real FlightSession, as tools/bench/test/wind-session.test.ts starts it)
const SCENE = '39e63ce9';
const FIX = join(ROOT, 'fixtures', SCENE);
const settingsJson = readFileSync(join(FIX, 'settings.json'), 'utf8');
const json1 = new Uint8Array(readFileSync(join(FIX, 'scene.voxel.json')));
const binRaw = new Uint8Array(readFileSync(join(FIX, 'scene.voxel.bin')));
const bin = binRaw[0] === 0x1f && binRaw[1] === 0x8b ? new Uint8Array(gunzipSync(binRaw)) : binRaw;
const meta1 = JSON.parse(new TextDecoder().decode(json1)) as VoxelMetadata;
const walls = openVoxelCollision(meta1, bin);
const SHA1 = 'c'.repeat(64);

async function cdn(url: string | URL | Request): Promise<Response> {
    const u = String(url instanceof Request ? url.url : url);
    if (u.includes(`/${SCENE}/v1/settings.json`)) return new Response(settingsJson, { status: 200, headers: { 'Content-Type': 'application/json' } });
    if (u.includes(`/${SCENE}/v1/lod-meta.json`)) return new Response(null, { status: 200 });
    return new Response(null, { status: 403 });
}

function nullRenderer(): NonNullable<SessionOptions['renderer']> {
    const app = { on() { /* no frames */ }, off() { /* no frames */ } };
    return new Proxy({}, { get: (_t, k) => (k === 'app' ? app : k === 'then' ? undefined : () => undefined) }) as NonNullable<SessionOptions['renderer']>;
}

/** arm and fly `ms` of sim time without walls (nothing to hit) */
function fly(r: Runner, ms: number): void {
    const t0 = r.sim.tick;
    for (let i = 0; i < ms; i++) r.enqueue({ tUs: (t0 + i) * 1000, ch: [0, 0, i < 300 ? -1 : 0.1, 0, i < 100 ? -1 : 1, -1, 0, 0] });
    for (let t = t0 + 50; t <= t0 + ms; t += 50) r.advanceTo(t * 1000);
}

const free = (p: readonly number[], r: number): boolean => !walls.querySphere(p[0]!, p[1]!, p[2]!, r, { x: 0, y: 0, z: 0 });
const pos = (s: FlightSession): number[] => [s.sim.s[S.px]!, s.sim.s[S.py]!, s.sim.s[S.pz]!];
const dist = (a: readonly number[], b: readonly number[]): number => Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!);

describe('fix-m90-gen 2: the walls taken for a waiting course keep a flying craft where it is', () => {
    let ses: FlightSession | null = null;
    beforeEach(() => { vi.stubGlobal('fetch', cdn); });
    afterEach(() => {
        ses?.dispose();
        ses = null;
        vi.unstubAllGlobals();
    });

    /** a session without walls, the craft flying, put at `at` (the place of the press), the walls queued (not parked) */
    const flyingAt = async (at: (spawn: readonly number[]) => number[]): Promise<{ s: FlightSession; at: number[]; swapped: string[] }> => {
        const s = await FlightSession.start({} as HTMLCanvasElement, { sceneId: SCENE, renderer: nullRenderer(), drawScan: false });
        ses = s;
        expect(s.walls).toBe('none');
        fly(s.runner, 1500);
        expect(s.sim.s[S.hold]).toBe(0);
        const p = at(s.spawn);
        s.sim.s[S.px] = p[0]!; s.sim.s[S.py] = p[1]!; s.sim.s[S.pz] = p[2]!;
        const swapped: string[] = [];
        s.queueCollision(json1, bin, SHA1, (sha) => void swapped.push(sha));
        expect(s.wallsPending).toBe(true); // flying: the old path waited for a restart or installCollision put it at the spawn
        return { s, at: p, swapped };
    };

    it('in free air: kept at the pressed place, on the new walls, and the new life replays', async () => {
        const { s, at, swapped } = await flyingAt((sp) => {
            // a spot of the fixture's air near the spawn, at least 0.6 m from it, with room round the craft
            for (const dy of [0.5, 1, 1.5, 0, -0.5]) for (const dx of [0.6, -0.6, 1.2, -1.2]) for (const dz of [0.6, -0.6, 0]) {
                const p = [sp[0]! + dx, sp[1]! + dy, sp[2]! + dz];
                if (free(p, 0.3)) return p;
            }
            throw new Error('no free spot near the spawn in the fixture');
        });
        expect(free(at, s.params.boundRadius + 0.05)).toBe(true); // the fixture's air there
        expect(dist(at, s.spawn)).toBeGreaterThan(0.5); // control: the spawn is elsewhere
        const a = s.takeQueuedHere();
        expect(a).toEqual({ kind: 'kept' });
        expect(swapped).toEqual([SHA1]);
        expect(s.collisionSha256).toBe(SHA1);
        expect(s.wallsPending).toBe(false);
        expect(dist(pos(s), at)).toBeLessThan(0.02);
        const lives = s.lives();
        const last = lives[lives.length - 1]!;
        expect(last.header.collisionSha256).toBe(SHA1);
        fly(s.runner, 300);
        const rec = s.runner.liveLifeHash()!.hash;
        expect(replayLives([last], depsFor(last.header, s.wallsSource), { endTick: s.runner.sim.tick }).hash).toBe(rec);
    });

    it('inside a wall: moved the least distance out (said in metres), never to the spawn', async () => {
        let floor = 0;
        const { s, at } = await flyingAt((sp) => {
            const hit = walls.queryRay(sp[0]! + 0.3, sp[1]!, sp[2]! + 0.3, 0, -1, 0, 500);
            if (!hit) throw new Error('no floor under the spawn in the fixture');
            floor = hit.y;
            return [sp[0]! + 0.3, hit.y - 0.02, sp[2]! + 0.3];
        });
        expect(free(at, s.params.boundRadius)).toBe(false); // control: the place is in the floor
        const a = s.takeQueuedHere();
        expect(a?.kind).toBe('moved');
        const m = a && a.kind === 'moved' ? a.m : -1;
        expect(m).toBeGreaterThan(0);
        expect(m).toBeLessThan(1);
        expect(dist(pos(s), at)).toBeCloseTo(m, 1);
        expect(pos(s)[1]).toBeGreaterThan(floor);
        expect(dist(pos(s), s.spawn)).toBeGreaterThan(0.05);
    });

    it('nothing queued: null', async () => {
        const s = await FlightSession.start({} as HTMLCanvasElement, { sceneId: SCENE, renderer: nullRenderer(), drawScan: false });
        ses = s;
        expect(s.takeQueuedHere()).toBeNull();
    });

    it('walls.ts takes queued walls for a waiting action through takeQueuedHere (never installCollision)', () => {
        const src = readFileSync(join(ROOT, 'apps/fly/src/walls.ts'), 'utf8');
        const take = src.slice(src.indexOf('takeQueued: () => {'), src.indexOf('build: () => startBase()'));
        expect(take).toMatch(/s\.takeQueuedHere\(\)/);
        expect(take).not.toMatch(/installCollision/);
    });
});

describe('fix-m90-gen 3: the course box from Build on, the walls first', () => {
    const t = (k: string, p?: Record<string, string | number>): string => (p ? `${k}${JSON.stringify(p)}` : k);

    it('the walls are step 1 of the box; the course steps go on in the same making with the time counted from the press', () => {
        let now = 1000;
        const steps = planSteps(null);
        const walls = new ProgressClock('course', [{ key: 'wallsFirst', estMs: WALLS_FIRST_MS }, ...steps], () => now);
        const v0 = walls.view();
        expect(v0.key).toBe('wallsFirst');
        expect(stepText(v0, t)).toBe('progress.step.wallsFirst');
        expect(v0.n).toBe(1);
        now += 18_000; // the walls came in
        const next = new ProgressClock('course', [{ key: 'wallsFirst', estMs: 18_000 }, ...steps], () => now, { since: 1000 });
        next.enter(steps[0]!.key);
        const v1 = next.view();
        expect(v1.key).toBe(steps[0]!.key);
        expect(v1.n).toBe(2);
        expect(v1.elapsedS).toBe(18);
        expect(v1.pct).toBeGreaterThan(0);
    });

    it('the box carries the walls\' line under the step', async () => {
        // progress-box.ts draws through ui/dom.ts, whose i18n.ts reads the page's path on load
        vi.stubGlobal('document', fakeDocument());
        vi.stubGlobal('location', { pathname: '/en/', search: '', href: 'http://localhost/en/' });
        const { progressBoxModel } = await import('../../../apps/fly/src/course/progress-box');
        vi.unstubAllGlobals();
        const v = new ProgressClock('course', planSteps(null), () => 0).view();
        expect(progressBoxModel(v, t).note).toBeNull();
        expect(progressBoxModel(v, t, 'moved').note).toBe('moved');
    });

    it('the texts are in en, es, pl, ru', () => {
        for (const l of ['en', 'es', 'pl', 'ru']) {
            const j = JSON.parse(readFileSync(join(ROOT, `packages/i18n/locales/fly/course/${l}.json`), 'utf8')) as Record<string, string>;
            for (const k of ['progress.step.wallsFirst', 'course.wallsMoved', 'course.wallsSpawn']) expect(j[k], `${l} ${k}`).toBeTruthy();
            expect(j['course.wallsMoved']).toContain('{m}');
        }
    });
});

describe('fix-m90-gen 5: request.ts fitGaps names a rounded input as rounded', () => {
    it('a value not a whole number is rounded and reported as round, never as order', async () => {
        const { fitGaps } = await import('../../../packages/tracks/src/request');
        expect(fitGaps({ minM: 10.6, maxM: 20 }, 5)).toEqual({ gaps: { minM: 11, maxM: 20 }, fixed: ['round'] });
        expect(fitGaps({ minM: 10, maxM: 19.4 }, 5)).toEqual({ gaps: { minM: 10, maxM: 19 }, fixed: ['round'] });
        // lane m92-gen: from = to is an ask too
        expect(fitGaps({ minM: 30, maxM: 20 }, 5)).toEqual({ gaps: { minM: 30, maxM: 30 }, fixed: ['order'] });
        expect(fitGaps({ minM: 12.2, maxM: 12.4 }, 5)).toEqual({ gaps: { minM: 12, maxM: 12 }, fixed: ['round'] });
    });
});
