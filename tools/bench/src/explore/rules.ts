// Lane m93-paths: the path walker's pure part: the seeded draw, the judges of the invariants (docs/course-flows.md section 4),
// the name of a fault and the shrinker. No browser here: tools/bench/test/explore-rules.test.ts proves each judge on a right
// and on a wrong case.

export type Vec3 = [number, number, number];
/** a gate as the page gives it: centre and rotation (w, x, y, z) */
export interface Pose { pos: number[]; quat: number[] }

/** One step of a walk: what is done and the values drawn for it, so a replay does the same. */
export interface Step { op: string; [arg: string]: unknown }

export interface Fault {
    /** the invariant of the map: I1..I10 */
    inv: string;
    /** what went wrong, in a fixed word: with `inv` and `op` it names the fault */
    code: string;
    op: string;
    detail: Record<string, unknown>;
}

export const LIMITS = Object.freeze({
    progressMs: 30_000, rounds: 3, answerMs: 5_000, closeMs: 2_000, frameMs: 100,
    /** I5: beside gate 1's axis, and from gate 1 (the product's longest straight 6 m and 2 m) */
    startSideM: 2, startFarM: 8, startTurnDeg: 30,
    /** I6: how far a paused drone or the edit camera may move while the pilot types */
    typeMoveM: 0.05, samePoseM: 0.01
});

/** mulberry32: the same walk for the same seed on every machine. */
export function rng(seed: number): () => number {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/** One of `items`, each as likely as its weight. */
export function weighted<T>(r: number, items: readonly (readonly [T, number])[]): T {
    const sum = items.reduce((n, [, w]) => n + w, 0);
    let at = r * sum;
    for (const [v, w] of items) {
        at -= w;
        if (at < 0) return v;
    }
    return items[items.length - 1]![0];
}

/** The step a progress line names, without its times, numbers and per cent ('' for no line). */
export function progressStep(text: string | null | undefined): string {
    if (!text) return '';
    return text.replace(/^[^:]{1,20}:\s*/, '').split(/[,.]/)[0]!.replace(/\d+/g, '#').trim().toLowerCase();
}

export interface ProgressSample { t: number; text: string | null }

/** I2: how long the line stood and whether its steps went round. */
/** `slow`: how many times longer the machine may take (steps.ts SLOW); a circle is one on every machine. */
export function judgeProgress(samples: readonly ProgressSample[], slow = 1): { ms: number; rounds: number; step: string; steps: string[]; code: 'circle' | 'long' | null } {
    const on = samples.filter((s) => s.text);
    const steps: string[] = [];
    for (const s of on) {
        const n = progressStep(s.text);
        if (steps[steps.length - 1] !== n) steps.push(n);
    }
    const seen = new Map<string, number>();
    for (const s of steps) seen.set(s, (seen.get(s) ?? 0) + 1);
    let step = '';
    let rounds = 0;
    for (const [s, n] of seen) if (n > rounds) [step, rounds] = [s, n];
    const ms = on.length ? on[on.length - 1]!.t - on[0]!.t : 0;
    return { ms, rounds, step, steps, code: rounds >= LIMITS.rounds ? 'circle' : ms > LIMITS.progressMs * slow ? 'long' : null };
}

/**
 * I4: a refusal that names a place or a size with room and builds there at one press ('Fly there and build', 'Make the scene x2 and
 * build') leads the pilot on, as the owner's rule asks. Gaps or a level taken back ('Build with the level's distances') do not:
 * he set out to have those.
 */
export const leadsOn = (box: string): boolean => /Fly there and build|Make the scene x[\d.]+ and build/.test(box);

/** The way a pose looks: -z turned by its quaternion (w, x, y, z). Gates and the drone share it. */
export function forward(q: readonly number[]): Vec3 {
    const [w, x, y, z] = q as [number, number, number, number];
    return [-2 * (x * z + w * y), -2 * (y * z - w * x), -(1 - 2 * (x * x + y * y))];
}

const round = (v: number, d = 2): number => Math.round(v * 10 ** d) / 10 ** d;

export interface StartJudge { ok: boolean; code: string | null; farM: number; sideM: number; behind: boolean; turnDeg: number; outsideM: number }

/** I5: the drone just put at the start against gate 1 on screen and the scan's box (`box` null: no walls to ask). */
export function judgeStart(drone: Pose, gate: Pose, box: { min: number[]; max: number[] } | null): StartJudge {
    const d = [0, 1, 2].map((i) => gate.pos[i]! - drone.pos[i]!) as Vec3;
    const far = Math.hypot(...d);
    const axis = forward(gate.quat);
    const along = d[0] * axis[0] + d[1] * axis[1] + d[2] * axis[2];
    const side = Math.sqrt(Math.max(0, far * far - along * along));
    const look = forward(drone.quat);
    // over the ground only: the camera's own tilt and a climb to the gate are not a wrong heading
    const flat = (a: Vec3): number => Math.hypot(a[0], a[2]);
    const turn = flat(d) < 0.3 || flat(look) < 1e-6 ? 0
        : (Math.acos(Math.max(-1, Math.min(1, (d[0] * look[0] + d[2] * look[2]) / (flat(d) * flat(look))))) * 180) / Math.PI;
    let outside = 0;
    if (box) for (let i = 0; i < 3; i++) outside = Math.max(outside, box.min[i]! - drone.pos[i]!, drone.pos[i]! - box.max[i]!);
    const code = outside > 20 ? 'outside-scan' : far > LIMITS.startFarM ? 'far' : side > LIMITS.startSideM ? 'beside' : along < -0.5 ? 'behind' : turn > LIMITS.startTurnDeg ? 'turned' : null;
    return { ok: code === null, code, farM: round(far), sideM: round(side), behind: along < -0.5, turnDeg: round(turn, 0), outsideM: round(outside) };
}

/**
 * I5 half a second after the start: a wrong place, or a right start the drone left by itself (its motors ran on from the flight before).
 * `spawn`: the start the page set; `first`: the drone on the first frame that flies.
 */
export function judgeFlown(now: Pose, first: Pose, spawn: Pose | null, gate: Pose, box: { min: number[]; max: number[] } | null): StartJudge {
    const j = judgeStart(now, gate, box);
    if (j.ok || !spawn || !judgeStart(spawn, gate, box).ok) return j;
    const apart = (a: Pose, b: Pose): number => Math.hypot(...[0, 1, 2].map((i) => a.pos[i]! - b.pos[i]!));
    return apart(first, spawn) < 1 && apart(now, spawn) > 0.5 ? { ...j, code: 'leaves-start' } : j;
}

/** I8: the same gates at the same places (scan frame); the reason with numbers, or null. */
export function courseDiff(a: readonly Pose[] | null, b: readonly Pose[] | null): { code: 'missing' | 'count' | 'moved'; detail: Record<string, unknown> } | null {
    if (!a || !b) return a === b ? null : { code: 'missing', detail: { before: a?.length ?? null, after: b?.length ?? null } };
    if (a.length !== b.length) return { code: 'count', detail: { before: a.length, after: b.length } };
    let worst = 0;
    let gate = -1;
    a.forEach((p, i) => {
        const m = Math.hypot(...[0, 1, 2].map((k) => p.pos[k]! - b[i]!.pos[k]!));
        if (m > worst) [worst, gate] = [m, i];
    });
    return worst > LIMITS.samePoseM ? { code: 'moved', detail: { gate: gate + 1, metres: round(worst, 3) } } : null;
}

/** How far a pose moved, metres; 0 when either is unknown. */
export function moved(a: readonly number[] | null | undefined, b: readonly number[] | null | undefined): number {
    return a && b ? Math.hypot(...[0, 1, 2].map((i) => a[i]! - b[i]!)) : 0;
}

/** A message with its own numbers, ids and addresses taken out: the same error of two runs has one name. */
export function errorName(text: string): string {
    return text.replace(/https?:\/\/\S+/g, 'URL').replace(/[\w-]+-[A-Za-z0-9_-]{8}\.js\S*/g, 'JS').replace(/\d+(\.\d+)?/g, '#').replace(/\s+/g, ' ').trim().slice(0, 110);
}

/** The name two sightings of one fault share. */
export function faultName(f: Pick<Fault, 'inv' | 'code' | 'op'>): string {
    return f.inv === 'I1' ? `${f.inv}:${f.code}` : `${f.inv}:${f.code}@${f.op}`;
}

/**
 * The shortest list of steps that still fails. The tail first (most faults need only the last few steps), then halves, then one
 * by one. `fails` runs a list; `budget` bounds the runs, and the best list found so far is given when it is used up.
 */
export async function shrink<T>(steps: readonly T[], fails: (s: T[]) => Promise<boolean>, budget = 24): Promise<{ steps: T[]; runs: number; done: boolean }> {
    let best = [...steps];
    let runs = 0;
    const out = (): boolean => runs >= budget;
    const tryIt = async (s: T[]): Promise<boolean> => {
        runs++;
        if (!(await fails(s))) return false;
        best = s;
        return true;
    };
    for (let n = 1; n < steps.length && !out(); n *= 2) if (await tryIt(steps.slice(-n))) break;
    for (let size = Math.floor(best.length / 2); size >= 1; ) {
        let cut = false;
        for (let at = 0; at < best.length && best.length > 1; ) {
            if (out()) return { steps: best, runs, done: false };
            // a cut that keeps the fault leaves the next piece at the same place
            if (await tryIt([...best.slice(0, at), ...best.slice(at + size)])) cut = true;
            else at += size;
        }
        if (size > 1) size = Math.floor(size / 2);
        else if (!cut) break;
    }
    return { steps: best, runs, done: true };
}

/** A fault a gate met: `again` is true when a replay of its steps showed it once more, null when no replay was left for it. */
export interface Met { name: string; again: boolean | null }
/** `cut`: fewer walks were made than asked (--max-loads, --minutes, a crash): such a gate has not seen what it should and is blind. */
export interface Verdict { pass: boolean; blind: boolean; cut: boolean; walks: string; faults: string[]; known: string[]; once: string[] }

/**
 * What a gate says after its walks. Red: a fault that came again, or that nobody could replay, and is not in the list of known ones.
 * Told but not red: one that did not come again (`once`). Walks that did under half of the steps they should have done saw too little to
 * pass (`blind`), and so did a gate that made fewer walks than asked (`cut`): `walks` says how many of how many.
 */
export function verdict(met: readonly Met[], known: readonly string[], done: number, wanted: number, walks: { made: number; asked: number }): Verdict {
    const cut = walks.made < walks.asked;
    const v: Verdict = { pass: false, blind: cut || wanted <= 0 || done < wanted / 2, cut, walks: `${walks.made} of ${walks.asked}`, faults: [], known: [], once: [] };
    for (const m of met) (known.includes(m.name) ? v.known : m.again === false ? v.once : v.faults).push(m.name);
    v.pass = !v.blind && v.faults.length === 0;
    return v;
}

/** A gate's exit code: 0 green; 1 faults (cut short or not); 2 no fault, but it saw too little to say so. */
export const exitCode = (v: Verdict): 0 | 1 | 2 => (v.pass ? 0 : v.faults.length ? 1 : 2);
