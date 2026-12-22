// Lane m92-gen: Add here at any place of the scan. extend.ts joinCourses splices a new part into the kept ring by one straight
// free leg each way (at most MAX_LEG_M), so a part laid across the city never joined and the page went round until its limit
// (the owner's report R-20261221-0002). When the ring cannot take the part, the course goes on instead: after its last gate a
// few gates lead through the free air to the part, and the whole is flown once, first gate to last (laps 1).
// Pure and bounded by a cell count, never the clock; + - * / and Math.sqrt only.
import { checkTrack, insideGrid, marginOf } from './check';
import { joinCourses } from './extend';
import { RING_DIAMETER_M, RING_MIN_FREE_M, RING_TUBE_M } from './generate';
import { overlapsFast } from './occupancy';
import { headingDir, headingQuat, legsWithinServer } from './plan';
import { MAX_LEG_M, SERVER_MAX_GATES } from './server';
import type { GrowWorld } from './grow';
import type { TrackFile, TrackGate, Vec3 } from './types';

/** cells of the way looked at, at most (ESTIMATE) */
export const BRIDGE_CELLS = 40_000;
/** the longest leg of the way, flown m (inside the server's MAX_LEG_M) */
const BRIDGE_LEG_M = 0.8 * MAX_LEG_M;
/** the way's cell side, flown m; a step up or down is half of it over one cell */
const CELL_M = 2;

const dist = (a: Vec3, b: Vec3): number => Math.sqrt((a[0] - b[0]) * (a[0] - b[0]) + (a[1] - b[1]) * (a[1] - b[1]) + (a[2] - b[2]) * (a[2] - b[2]));

interface Cell { readonly i: number; readonly j: number; readonly k: number; readonly g: number; readonly f: number; readonly from: Cell | null }

/** a way of free cells from `a` to `b` (a weighted A* over CELL_M cells), its ends included; null: none within the bound */
export function freeWay(w: GrowWorld, a: Vec3, b: Vec3, radiusM: number): Vec3[] | null {
    const { walls } = w.input;
    const cell = Math.max(CELL_M, dist(a, b) / 100), rise = cell / 2;
    const at = (i: number, j: number, k: number): Vec3 => [a[0] + i * cell, a[1] + j * rise, a[2] + k * cell];
    const cellId = (i: number, j: number, k: number): number => ((i + 512) * 1024 + (j + 512)) * 1024 + (k + 512);
    const heap: Cell[] = [];
    const less = (x: Cell, y: Cell): boolean => x.f < y.f || (x.f === y.f && x.g > y.g);
    const push = (n: Cell): void => {
        let c = heap.push(n) - 1;
        while (c > 0) {
            const p = (c - 1) >> 1;
            if (!less(heap[c]!, heap[p]!)) break;
            [heap[c], heap[p]] = [heap[p]!, heap[c]!];
            c = p;
        }
    };
    const pop = (): Cell => {
        const top = heap[0]!, last = heap.pop()!;
        if (heap.length > 0) {
            heap[0] = last;
            for (let p = 0; ; ) {
                let c = 2 * p + 1;
                if (c >= heap.length) break;
                if (c + 1 < heap.length && less(heap[c + 1]!, heap[c]!)) c++;
                if (!less(heap[c]!, heap[p]!)) break;
                [heap[c], heap[p]] = [heap[p]!, heap[c]!];
                p = c;
            }
        }
        return top;
    };
    const cost = new Map<number, number>([[cellId(0, 0, 0), 0]]);
    push({ i: 0, j: 0, k: 0, g: 0, f: 1.5 * dist(a, b), from: null });
    for (let seen = 0; heap.length > 0 && seen < BRIDGE_CELLS; seen++) {
        const n = pop(), p = at(n.i, n.j, n.k);
        if (dist(p, b) <= 1.6 * cell) {
            const out: Vec3[] = [b];
            for (let x: Cell | null = n; x; x = x.from) out.push(at(x.i, x.j, x.k));
            return out.reverse();
        }
        if (n.g > (cost.get(cellId(n.i, n.j, n.k)) ?? Infinity)) continue;
        for (let di = -1; di <= 1; di++) for (let dk = -1; dk <= 1; dk++) for (let dj = -1; dj <= 1; dj++) {
            if (di === 0 && dk === 0) continue;
            const i = n.i + di, j = n.j + dj, k = n.k + dk;
            if (i < -500 || i > 500 || j < -500 || j > 500 || k < -500 || k > 500) continue;
            const q = at(i, j, k), g = n.g + dist(p, q), id = cellId(i, j, k);
            const had = cost.get(id);
            if (had !== undefined && had <= g) continue;
            // -1: a wall (or outside the walls' grid) there, asked once
            const free = had !== undefined || (insideGrid(walls, q) && !overlapsFast(walls, w.occ, q[0], q[1], q[2], radiusM));
            cost.set(id, free ? g : -1);
            if (free) push({ i, j, k, g, f: g + 1.5 * dist(q, b), from: n });
        }
    }
    return null;
}

/** the heading (0..31) nearest a direction over the ground */
function headingOf(x: number, z: number): number {
    let best = 0, top = -Infinity;
    for (let h = 0; h < 32; h++) {
        const f = headingDir(h), v = f[0] * x + f[2] * z;
        if (v > top) {
            top = v;
            best = h;
        }
    }
    return best;
}

/** `kept` with the gates of `part` after its last one, a few gates on the way where one leg does not reach; one lap. Null:
 *  no way through the free air, or more gates than the server keeps. The kept gates and the start stay as they are. */
export function carryOn(w: GrowWorld, kept: TrackFile, part: TrackFile, openingM: number): TrackFile | null {
    const { transform, walls } = w.input;
    const [s, tx, ty, tz] = transform;
    const fl = (g: TrackGate): Vec3 => [s * g.pos[0] + tx, s * g.pos[1] + ty, s * g.pos[2] + tz];
    const r3 = (x: number): number => Math.round(x * 1000) / 1000;
    const G = kept.gates, H = part.gates;
    if (!G.length || !H.length || G.length + H.length > SERVER_MAX_GATES) return null;
    const margin = Math.max(marginOf(kept), marginOf(part)), k = openingM / RING_DIAMETER_M;
    const a = fl(G[G.length - 1]!), b = fl(H[0]!);
    const reach = (p: Vec3, q: Vec3): boolean => dist(p, q) <= BRIDGE_LEG_M && w.sweeper.free(p, q, margin);
    const ways: Vec3[] = [];
    if (!reach(a, b)) {
        // the way through air with room for a gate at every cell first (a shortest way hugs the walls, and no gate stands
        // there), else any way the craft passes
        const way = freeWay(w, a, b, Math.max(margin, RING_MIN_FREE_M * k)) ?? freeWay(w, a, b, margin);
        if (!way) return null;
        // the farthest cell in sight each time: as few gates as the walls allow
        for (let i = 0; i < way.length - 1; ) {
            const p = way[i]!;
            let j = way.length - 1;
            for (; j > i; j--) {
                const q = way[j]!;
                if (!reach(p, q)) continue;
                if (j === way.length - 1 || (dist(p, q) >= 1.5 * openingM && !overlapsFast(walls, w.occ, q[0], q[1], q[2], RING_MIN_FREE_M * k))) break;
            }
            if (j === i) return null;
            if (j < way.length - 1) ways.push(way[j]!);
            i = j;
        }
    }
    if (G.length + ways.length + H.length > SERVER_MAX_GATES) return null;
    const pts = [a, ...ways, b];
    const between: TrackGate[] = ways.map((p, n) => {
        // the way through a gate is half its turn off each leg
        const u = pts[n]!, v = pts[n + 2]!;
        const ux = p[0] - u[0], uz = p[2] - u[2], vx = v[0] - p[0], vz = v[2] - p[2];
        const lu = Math.max(1e-6, Math.sqrt(ux * ux + uz * uz)), lv = Math.max(1e-6, Math.sqrt(vx * vx + vz * vz));
        return {
            id: '', pos: [r3((p[0] - tx) / s), r3((p[1] - ty) / s), r3((p[2] - tz) / s)], quat: headingQuat(headingOf(ux / lu + vx / lv, uz / lu + vz / lv)), direction: 'forward',
            shape: { kind: 'ring', diameter: r3(openingM / s), tube: r3((RING_TUBE_M * k) / s) }
        };
    });
    const last = pts[pts.length - 2]!, firstNew = G.length + between.length;
    // the part's first gate as it was laid, else turned to the leg that now comes to it
    for (const turned of [false, true]) {
        const first: TrackGate = turned ? { ...H[0]!, quat: headingQuat(headingOf(b[0] - last[0], b[2] - last[2])) } : H[0]!;
        const gates = [...G, ...between, first, ...H.slice(1)].map((g, n) => ({ ...g, id: `g${n + 1}` }));
        const track: TrackFile = { ...kept, gates, laps: 1 };
        const rep = checkTrack(track, walls, transform, margin, false);
        // the kept gates were accepted when they were laid; every new gate and every new leg is held to the check
        const fresh = new Set(gates.slice(G.length).map((g) => g.id));
        const good = rep.outside.length === 0 && rep.gates.every((g, i) => !fresh.has(g.id) || (g.clear && (turned || i !== firstNew || g.directionOk))) && rep.legs.every((l) => !fresh.has(l.to) || l.clear);
        if (good) return track;
    }
    return null;
}

/** `part` joined to `kept`: spliced into its ring where a leg each way holds (the laps stay), else the course goes on to it.
 *  Lane m94-save: a splice can close a course that was open, over any distance (joinCourses holds its two new legs only); a
 *  leg over the server's MAX_LEG_M cannot be saved, so that course goes on instead */
export function joinPart(w: GrowWorld, kept: TrackFile, part: TrackFile, openingM: number): TrackFile | null {
    const ring = joinCourses(kept, part, w.input.walls, w.input.transform);
    return ring && legsWithinServer(ring) ? ring : carryOn(w, kept, part, openingM);
}
