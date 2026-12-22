// Lane m92-start (message 92, the owner: "I edited the start gate, pressed fly and the drone appeared 1.5 km from the scan"):
// where a flight of a course starts. Three things, no DOM and no engine here:
//   guardStart   the place a flight may start from: the course's own start before gate 1, or a place it replaces
//   courseEnds   the START and FINISH gates of a course, in the scan's and in the flown frame
//   StartLog     the record for bug reports: every edit of those gates and every start of a flight, the last RING_MAX of each
import { FIVE_INCH_RADIUS_M, courseStartPose, gridDistance, routeGates, START_FLOOR_M, START_MIN_M, START_STEP_M } from '@gsfpv/tracks';
import type { StartPose } from '@gsfpv/tracks';
import type { VoxelCollision } from '@gsfpv/collision';
import type { TrackFile } from '@shramko/sonic-fpv';
import type { SpawnFrom } from '../session';

type V3 = readonly [number, number, number];
type Flown = readonly [number, number, number, number];

/** A start farther than this from the course's own start place is replaced by it, flown m (the brief's 3 m). */
export const START_GUARD_M = 3;
/** The drone counts as standing at its start this near to it, flown m: an arm in the air elsewhere is no start. */
export const AT_START_M = 1;
/** two starts nearer than this are one: a respawn for nothing would be one more record in the flight's log */
const SAME_START_M = 0.01;
const SAME_START_DEG = 0.1;
/** the records kept, of each kind */
export const RING_MAX = 20;

const dist = (a: readonly number[], b: readonly number[]): number => Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!);
const finite = (p: readonly number[]): boolean => p.every((v) => Number.isFinite(v));
const r2 = (v: number): number => Math.round(v * 100) / 100;
const r4 = (v: number): number => Math.round(v * 1e4) / 1e4;

/** Why a start was replaced: too far from the course's start place, off the scan, or not a place at all. */
export type GuardWhy = 'far' | 'outside' | 'not-a-number';

/** The START gate as a flight sees it: its centre, flown m. */
export interface StartGate {
    readonly pos: V3;
}

/** Why a start stands nearer its gate than the level's straight: a wall in the way, off the scan, or not a place at all. */
export type ShortWhy = 'wall' | 'outside' | 'not-a-number';

export interface CourseStart {
    readonly gate: StartGate;
    readonly pose: StartPose;
    /** null: the level's own straight */
    readonly shortened: ShortWhy | null;
}

/** The flight's side of a start (FlightSession; a fake in the tests). */
export interface StartSession {
    readonly spawn: readonly number[];
    /** whose start it is: the guard replaces a course's only */
    readonly spawnFrom: SpawnFrom;
    readonly collision: VoxelCollision | null;
    placeAtStart(pose: StartPose): void;
}

/** The course's start place now: before gate 1 against its normal (courseStartPose), with the gate; null without a gate. */
export function courseStart(track: TrackFile, tr: Flown, level: unknown, craftRadiusM: number | null | undefined, col: VoxelCollision | null): CourseStart | null {
    const pose = courseStartPose(track, tr, level, craftRadiusM, col);
    const g = routeGates(track, tr)[0];
    if (!pose || !g) return null;
    const gate = { pos: g.pos };
    if (standable(col, pose.pos, gate.pos, craftRadiusM)) return { gate, pose, shortened: null };
    const shortened: ShortWhy = !finite(pose.pos) ? 'not-a-number' : offScan(col, pose.pos, gate.pos) ? 'outside' : 'wall';
    // the level's straight ends in a wall, or past the edge of a small scan while the gate stands on it: the longest shorter
    // one that ends in the air. None (the gate itself is in a wall): the place as it was, and the session pushes it out
    const n = g.normal, L = Math.hypot(n[0], n[1], n[2]);
    const u = L > 1e-9 ? [n[0] / L, n[1] / L, n[2] / L] : [0, 0, -1];
    const yawDeg = Number.isFinite(pose.yawDeg) ? pose.yawDeg : 0;
    const at = (back: number): StartPose => ({ pos: [g.pos[0] - u[0]! * back, g.pos[1] - u[1]! * back, g.pos[2] - u[2]! * back], yawDeg });
    const d = finite(pose.pos) ? dist(pose.pos, g.pos) : START_MIN_M;
    for (let back = Math.min(d, START_MIN_M); back >= START_FLOOR_M - 1e-9; back -= START_STEP_M)
        if (standable(col, at(back).pos, gate.pos, craftRadiusM)) return { gate, pose: at(back), shortened };
    return shortened === 'wall' ? { gate, pose, shortened: null } : { gate, pose: at(START_FLOOR_M), shortened };
}

/** a drone can stand at `p`: a number, on the scan, touching no wall (the session's own room for a start: the craft and 3 cm) */
function standable(col: VoxelCollision | null, p: V3 | readonly number[], gate: V3, craftRadiusM: number | null | undefined): boolean {
    if (!finite(p)) return false;
    if (!col) return true;
    const r = (craftRadiusM && craftRadiusM > 0 ? craftRadiusM : FIVE_INCH_RADIUS_M) + 0.03;
    return !offScan(col, p, gate) && !col.querySphere(p[0]!, p[1]!, p[2]!, r, { x: 0, y: 0, z: 0 });
}

/** `p` more than START_GUARD_M outside the scan's walls grid while the START gate is not farther out than that itself */
function offScan(col: VoxelCollision | null, p: readonly number[], gate: V3): boolean {
    if (!col) return false;
    const out = gridDistance(col, [p[0]!, p[1]!, p[2]!]);
    return out > START_GUARD_M && gridDistance(col, [gate[0], gate[1], gate[2]]) <= START_GUARD_M;
}

/**
 * Is `spawn` a place a flight of this course may start from? null: yes; else why the course's start place replaces it. Only a
 * start that says it is the course's (`from`) is judged by its place: sound mode's, the pilot's own were set on purpose.
 * One that is not a number is no place, whoever set it.
 */
export function guardStart(at: CourseStart, spawn: readonly number[], from: SpawnFrom, col: VoxelCollision | null): GuardWhy | null {
    if (!finite(spawn)) return 'not-a-number';
    if (from !== 'course') return null;
    if (offScan(col, spawn, at.gate.pos)) return 'outside';
    return dist(spawn, at.pose.pos) > START_GUARD_M ? 'far' : null;
}

/** One gate's place in both frames: the scan's own (as the course file keeps it) and the flown world. */
export interface EndPose {
    readonly gate: number;
    readonly scan: { readonly pos: readonly number[]; readonly quat: readonly number[] };
    readonly world: { readonly pos: readonly number[] };
}

export interface CourseEnds {
    readonly start: EndPose | null;
    /** the FINISH gate of an open course; null when START is the finish too (laps) or there is one gate */
    readonly finish: EndPose | null;
}

export function courseEnds(track: Pick<TrackFile, 'gates' | 'laps'>, tr: Flown): CourseEnds {
    const end = (i: number): EndPose | null => {
        const g = track.gates[i];
        if (!g) return null;
        return {
            gate: i + 1,
            scan: { pos: g.pos.map(r4), quat: g.quat.map(r4) },
            world: { pos: [0, 1, 2].map((k) => r2(tr[0] * g.pos[k]! + tr[k + 1]!)) }
        };
    };
    const n = track.gates.length;
    return { start: end(0), finish: track.laps > 1 || n < 2 ? null : end(n - 1) };
}

/** Where the course came from: made here, the pilot's edit or new one, the server's list, a link, a room. */
export type StartSource = 'generated' | 'new' | 'server' | 'link' | 'room' | 'none';

export interface StartEdit {
    readonly at: string;
    readonly course: string | null;
    readonly source: StartSource;
    readonly by: string;
    readonly end: 'start' | 'finish';
    readonly before: EndPose | null;
    readonly after: EndPose | null;
}

export interface StartFly {
    readonly at: string;
    readonly course: string | null;
    readonly source: StartSource;
    /** the editor's test flight, or a flight of the course */
    readonly from: 'editor' | 'flight';
    /** the START gate, flown m, and the way the start faces */
    readonly gate: readonly number[];
    readonly wanted: { readonly pos: readonly number[]; readonly yawDeg: number };
    /** where the drone starts: x, y, z, yaw */
    readonly spawn: readonly number[];
    /** the start before this press, whose it was, and where the drone was then (the editor lets it fly on under the edit view) */
    readonly was: { readonly spawn: readonly number[]; readonly from: SpawnFrom; readonly drone: readonly number[] };
    readonly spawnToGateM: number;
    /** why the course's start stands nearer the gate than the level's straight; null when it does not */
    readonly shortened: ShortWhy | null;
    /** why the start of before was replaced here; null when it was the course's own */
    readonly replaced: GuardWhy | null;
}

export interface StartView {
    readonly edits: readonly StartEdit[];
    readonly flights: readonly StartFly[];
    /** how many of each there were on this page (the lists hold the last RING_MAX) */
    readonly count: { readonly edits: number; readonly flights: number; readonly replaced: number };
}

const same = (a: EndPose | null, b: EndPose | null): boolean => (!a || !b ? a === b : JSON.stringify([a.scan, a.world]) === JSON.stringify([b.scan, b.world]));

/** What a flight that begins is recorded with. */
export interface StartWhat {
    readonly course: string | null;
    readonly source: StartSource;
    readonly from: 'editor' | 'flight';
    /** where the drone is now, flown m */
    readonly drone: readonly number[];
}

/**
 * When a flight begins, one step a frame: 'arm' when the pilot starts the motors, 'respawn' when a new life (key R, the
 * automatic one after a crash) has them running. A crash stops the motors and a respawn that keeps them on starts them
 * again: that is the flight going on, no arm.
 */
export class ArmWatch {
    private was = false;
    private lived = false;

    /** a new life began (AppEvents 'life') */
    life(): void {
        this.lived = true;
    }

    frame(armed: boolean): 'arm' | 'respawn' | null {
        const { was, lived } = this;
        this.was = armed;
        this.lived = false;
        if (!armed) return null;
        return lived ? 'respawn' : was ? null : 'arm';
    }
}

export class StartLog {
    private edits: StartEdit[] = [];
    private flights: StartFly[] = [];
    private n = { edits: 0, flights: 0, replaced: 0 };
    private ends: CourseEnds | null = null;
    /** the start the drone waits at while its course is edited; null: put it there */
    private waiting: StartPose | null = null;
    /** the last start replaced: where the session put it. Walls may push it out farther than the guard allows, and it stands */
    private put: { readonly want: readonly number[]; readonly spawn: readonly number[] } | null = null;

    constructor(private readonly now: () => string = () => new Date().toISOString()) {}

    /** The editor opened on (or took) a course: its ends as they are, nothing recorded. */
    open(ends: CourseEnds): void {
        this.ends = ends;
        this.waiting = null;
    }

    /** The edited course as it stands after a change: what moved of START and FINISH since the last call. */
    edited(ends: CourseEnds, what: { course: string | null; source: StartSource; by: string }): void {
        const old = this.ends;
        this.ends = ends;
        if (!old) return;
        for (const end of ['start', 'finish'] as const) {
            if (same(old[end], ends[end])) continue;
            this.n.edits++;
            this.edits = [...this.edits, { at: this.now(), ...what, end, before: old[end], after: ends[end] }].slice(-RING_MAX);
        }
    }

    /**
     * The course is being edited: the drone waits at its START gate (a disarmed drone is held where a respawn put it), so it
     * is there when the pilot presses fly. Put there again when a finished edit moved the start, or when it is not there.
     */
    wait(session: StartSession, at: CourseStart, drone: readonly number[]): void {
        const w = this.waiting;
        const moved = !w || dist(w.pos, at.pose.pos) > SAME_START_M || Math.abs(w.yawDeg - at.pose.yawDeg) > SAME_START_DEG;
        if (!moved && session.spawnFrom === 'course' && dist(drone, session.spawn) <= AT_START_M) return;
        this.waiting = at.pose;
        session.placeAtStart(at.pose);
    }

    /**
     * A flight of the course begins (the arm). The editor's test flight always starts at the START gate as it stands now: the
     * drone waits there (wait), and one that does not (a gate still held by a drag) is put there. A
     * flight outside the editor starts where the drone stands: only a course's start that is not this course's is replaced
     * (guardStart), never the place of a drone armed again on its way; a start that is not a number is replaced anywhere.
     */
    begin(session: StartSession, at: CourseStart, what: StartWhat): void {
        const old = [...session.spawn];
        if (what.from === 'flight' && finite(old) && !(dist(what.drone, old) <= AT_START_M)) return;
        this.start(session, at, what, this.wrong(session, at));
    }

    /** A respawn with the motors on (ArmWatch 'respawn'): no flight begins, but one to a wrong start is replaced and recorded. */
    respawned(session: StartSession, at: CourseStart, what: StartWhat): void {
        const why = this.wrong(session, at);
        if (why && (why === 'not-a-number' || dist(what.drone, session.spawn) <= AT_START_M)) this.start(session, at, what, why);
    }

    private wrong(session: StartSession, at: CourseStart): GuardWhy | null {
        const p = this.put;
        if (p && dist(p.want, at.pose.pos) <= SAME_START_M && dist(p.spawn, session.spawn) <= SAME_START_M) return null;
        return guardStart(at, session.spawn, session.spawnFrom, session.collision);
    }

    private start(session: StartSession, at: CourseStart, what: StartWhat, replaced: GuardWhy | null): void {
        const was = { spawn: [...session.spawn], from: session.spawnFrom, drone: what.drone };
        if (what.from === 'editor') this.wait(session, at, what.drone);
        else if (replaced) session.placeAtStart(at.pose);
        if (replaced) this.put = { want: at.pose.pos, spawn: [...session.spawn] };
        this.flew({ course: what.course, source: what.source, from: what.from, gate: at.gate.pos, wanted: at.pose, spawn: [...session.spawn], was, shortened: at.shortened, replaced });
    }

    private flew(f: Omit<StartFly, 'at' | 'spawnToGateM'>): void {
        this.n.flights++;
        if (f.replaced) this.n.replaced++;
        const round = (p: readonly number[]): number[] => p.map(r2);
        this.flights = [
            ...this.flights,
            {
                ...f,
                at: this.now(),
                gate: round(f.gate),
                wanted: { pos: round(f.wanted.pos), yawDeg: r2(f.wanted.yawDeg) },
                spawn: round(f.spawn),
                was: { spawn: round(f.was.spawn), from: f.was.from, drone: round(f.was.drone) },
                spawnToGateM: r2(dist(f.spawn, f.gate))
            }
        ].slice(-RING_MAX);
    }

    view(): StartView {
        return { edits: this.edits, flights: this.flights, count: { ...this.n } };
    }
}
