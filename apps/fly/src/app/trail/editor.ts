// The course editor's part of the trail (app/trail/trail.ts): what was opened, selected, dragged, changed and saved, with the
// places of the gates in the flown frame, the frame of the drone's pose. It listens to the editor's own seam
// (course/editor/seam.ts), one instance for each time the editor opens.
import type { Course } from '@gsfpv/tracks';
import type { EditorSeam, Gate } from '../../course/editor/seam';
import type { gateFlownPose } from '../../course/editor/drag';
import { trail } from './trail';

/** the most gates one change names; a change of the whole course is told by its count and its start */
const GATES_MAX = 4;

const r2 = (v: readonly number[]): number[] => v.map((x) => Math.round(x * 100) / 100);
const r3 = (v: readonly number[]): number[] => v.map((x) => Math.round(x * 1000) / 1000);

/** `flownPose`: drag.ts gateFlownPose, given by the hub that has it (the trail loads nothing of the editor) */
export function trailEditor(seam: Pick<EditorSeam, 'on' | 'flown'>, flownPose: typeof gateFlownPose): void {
    let was: readonly Gate[] = [];
    const place = (g: Gate): { pos: number[]; quat: number[]; opening: number } => {
        const p = flownPose(g, seam.flown());
        return { pos: r2(p.pos), quat: r3(p.quat), opening: Math.round(p.opening * 100) / 100 };
    };
    const start = (c: Course): Record<string, unknown> => (c.gates[0] ? { start: { id: c.gates[0].id, ...place(c.gates[0]) } } : {});
    seam.on('opened', (e) => {
        was = e.course.gates;
        trail.add('editor', 'opened', { source: e.source, gates: was.length, ...start(e.course) });
    });
    seam.on('selected', (e) => trail.add('editor', 'selected', { gate: e.index, id: e.id, by: e.by }));
    seam.on('changed', (e) => {
        const now = e.course.gates;
        const old = new Map(was.map((g) => [g.id, g]));
        const moved = now.map((g, gate) => ({ g, gate, from: old.get(g.id) })).filter((x) => x.from !== x.g && JSON.stringify(x.from) !== JSON.stringify(x.g));
        const left = now.length < was.length ? was.filter((g) => !now.some((x) => x.id === g.id)).map((g) => g.id) : [];
        trail.add('editor', `changed.${e.by}`, {
            gates: now.length,
            changed: moved.length > GATES_MAX ? moved.length : moved.map((x) => ({ gate: x.gate, id: x.g.id, ...(x.from ? { from: place(x.from) } : {}), to: place(x.g) })),
            ...(left.length ? { removed: left.length > GATES_MAX ? left.length : left } : {}),
            ...start(e.course)
        });
        was = now;
    });
    seam.on('mode', (e) => trail.add('editor', `mode.${e.mode}`));
    seam.on('saved', (e) => trail.add('editor', 'saved', { id: e.id, version: e.version }));
    seam.on('closed', () => trail.add('editor', 'closed'));
}
