// Lane m93-paths: the path walker's judges and its shrinker. Each judge must pass a right case and fail a wrong one, or the
// walker is blind there.
import { describe, expect, it } from 'vitest';
import { courseDiff, errorName, exitCode, faultName, forward, judgeFlown, judgeProgress, judgeStart, leadsOn, progressStep, rng, shrink, verdict, weighted } from '../src/explore/rules';
import { draw } from '../src/explore/steps';
import type { PageState } from '../src/explore/page';

const line = (step: string, s: number): string => `Course: ${step}, 0:0${s % 10} on this step. Step 2 of 4, ${s} %. 0:14 so far, about 0:15 left.`;

/** the ops the focus walk may draw in a state, from many draws */
function focusOps(more: Record<string, unknown>): string[] {
    const s = { kind: 'flying', gates: 12, on: true, serverTracks: 1, source: 'server', drone: { pos: [0, 0, 0], quat: [1, 0, 0, 0] }, spawn: [0, 0, 0, 0], editor: null, ...more } as unknown as PageState;
    const r = rng(1);
    return [...new Set(Array.from({ length: 400 }, () => draw(r, s, { readOnly: false, scenes: ['a'] }, 'start').op))].sort();
}

describe('--focus start', () => {
    const far = { drone: { pos: [30, 0, 0], quat: [1, 0, 0, 0] } };
    it('goes round: a course, away, the editor, a change, Fly, back, out', () => {
        expect(focusOps({ gates: 0, on: false })).toEqual(['generate', 'load']);
        expect(focusOps({})).toEqual(['load', 'place', 'reload']);
        expect(focusOps(far)).toEqual(['edit', 'reset', 'resize', 'toggle']);
        expect(focusOps({ ...far, on: false })).toEqual(['edit', 'resize']);
        expect(focusOps({ ...far, kind: 'editor', editor: { changed: false } })).toEqual(['edExit', 'edFly', 'generate', 'nudge']);
        expect(focusOps({ ...far, kind: 'editor', editor: { changed: true } })).toEqual(['edExit', 'edFly', 'edSave', 'nudge']);
        expect(focusOps({ ...far, kind: 'edfly', editor: { changed: true } })).toEqual(['edBack']);
        // back at the start: Fly again would show nothing
        expect(focusOps({ kind: 'editor', editor: { changed: true } })).toEqual(['edExit']);
    });
});

describe('the draw', () => {
    it('is the same for the same seed and differs for another', () => {
        const a = rng(7), b = rng(7), c = rng(8);
        const x = [a(), a(), a()];
        expect([b(), b(), b()]).toEqual(x);
        expect([c(), c(), c()]).not.toEqual(x);
        expect(x.every((v) => v >= 0 && v < 1)).toBe(true);
    });
    it('never picks an item of weight 0', () => {
        const r = rng(1);
        for (let i = 0; i < 500; i++) expect(weighted(r(), [['a', 1], ['no', 0], ['b', 3]])).not.toBe('no');
    });
});

describe('I2, the progress line', () => {
    it('reads the step without its numbers', () => {
        expect(progressStep(line('finding the free space', 3))).toBe('finding the free space');
        expect(progressStep(line('placing the gates again, try 2', 3))).toBe('placing the gates again');
        expect(progressStep(null)).toBe('');
    });
    it('passes a making that ends, fails one that goes round and one that stands', () => {
        const run = (names: string[], each: number) => names.flatMap((n, i) => [0, 1].map((k) => ({ t: (i * 2 + k) * each, text: line(n, i) as string | null })));
        expect(judgeProgress([...run(['free space', 'placing'], 1000), { t: 9000, text: null }]).code).toBe(null);
        const circle = judgeProgress(run(['free space', 'placing', 'free space', 'placing', 'free space'], 1000));
        expect(circle).toMatchObject({ code: 'circle', step: 'free space', rounds: 3 });
        expect(judgeProgress(run(['free space'], 31_000)).code).toBe('long');
        // a machine without a card has three times the time, and a circle is still a circle there
        expect(judgeProgress(run(['free space'], 31_000), 3).code).toBe(null);
        expect(judgeProgress(run(['free space', 'placing', 'free space', 'placing', 'free space'], 1000), 3).code).toBe('circle');
        expect(judgeProgress([]).code).toBe(null);
    });

    it('a refusal leads on only when one press builds what was asked somewhere else', () => {
        expect(leadsOn('Not even a course of 4 gates fits within 60 m of the drone. The nearest place with room is 64 m away. Close Fly there and build (64 m)')).toBe(true);
        expect(leadsOn('No gate your drone passes fits at Scene size x1. Close Make the scene x2 and build')).toBe(true);
        expect(leadsOn("No course with 10 to 17 m between gates fits here. Close Build with the level's distances (6 to 9 m)")).toBe(false);
        expect(leadsOn('No course of this level fits round the drone here. Close Build over the whole scan')).toBe(false);
    });
});

describe('I5, the start', () => {
    // gate 1 and the spawn as release 79a57eff gave them on scene eb5f51dc (a right start, read from the page)
    const gate = { pos: [-8.8, 7.2, -21.6], quat: [0.77301, 0, -0.634393, 0] };
    const right = { pos: [-10.683, 7.2, -21.225], quat: gate.quat };
    const box = { min: [-60, -5, -60], max: [60, 40, 60] };
    it('passes the page\'s own right start', () => {
        expect(forward(gate.quat)[0]).toBeCloseTo(0.981, 2);
        expect(judgeStart(right, gate, box)).toMatchObject({ ok: true, code: null });
    });
    it('fails a start 1.5 km away, a turned one, one beside and one past the gate', () => {
        expect(judgeStart({ ...right, pos: [1500, 7, 0] }, gate, box).code).toBe('outside-scan');
        expect(judgeStart({ ...right, pos: [-30, 7.2, -17.3] }, gate, box).code).toBe('far');
        expect(judgeStart({ ...right, quat: [1, 0, 0, 0] }, gate, box).code).toBe('turned');
        expect(judgeStart({ ...right, pos: [-8.8, 7.2, -18] }, gate, box).code).toBe('beside');
        expect(judgeStart({ ...right, pos: [-6.9, 7.2, -21.97] }, gate, box).code).toBe('behind');
    });
    it('a right start the drone left by itself has a name of its own; a wrong start keeps its name', () => {
        const past = { ...right, pos: [-6.9, 7.2, -21.97] };
        const far = { ...right, pos: [-30, 7.2, -17.3] };
        expect(judgeFlown(right, right, right, gate, box).ok).toBe(true);
        expect(judgeFlown(past, right, right, gate, box)).toMatchObject({ ok: false, code: 'leaves-start' });
        // the start the page keeps is wrong, or the drone never stood there: the place is the fault
        expect(judgeFlown(far, far, far, gate, box).code).toBe('far');
        expect(judgeFlown(far, far, right, gate, box).code).toBe('far');
        expect(judgeFlown(past, right, null, gate, box).code).toBe('behind');
    });
});

describe('I8, the same course', () => {
    const g = (x: number) => ({ pos: [x, 1, 2], quat: [1, 0, 0, 0] });
    it('passes equal courses, names a lost gate and a moved one', () => {
        expect(courseDiff([g(1), g(2)], [g(1), g(2.005)])).toBe(null);
        expect(courseDiff([g(1), g(2)], [g(1)])).toMatchObject({ code: 'count' });
        expect(courseDiff([g(1), g(2)], [g(1), g(2.3)])).toMatchObject({ code: 'moved', detail: { gate: 2, metres: 0.3 } });
        expect(courseDiff([g(1)], null)).toMatchObject({ code: 'missing' });
    });
});

describe('the names of faults', () => {
    it('gives two sightings of one error one name', () => {
        expect(errorName('TypeError: x at main-DvCKOi2S.js:12:7')).toBe(errorName('TypeError: x at main-AbCdEf12.js:99:1'));
        expect(faultName({ inv: 'I5', code: 'far', op: 'edFly' })).toBe('I5:far@edFly');
    });
});

describe('the shrinker', () => {
    const run = async (steps: string[], need: string[], budget?: number) => {
        // the fault needs these steps in this order
        const fails = async (s: string[]) => { let i = 0; for (const x of s) if (x === need[i]) i++; return i === need.length; };
        return shrink(steps, fails, budget);
    };
    it('finds the steps a fault needs, wherever they stand', async () => {
        const steps = 'a b c d e f g h i j k l'.split(' ');
        expect((await run(steps, ['l'])).steps).toEqual(['l']);
        expect((await run(steps, ['b', 'l'], 60)).steps).toEqual(['b', 'l']);
        expect((await run(steps, ['c', 'g', 'l'], 60)).steps).toEqual(['c', 'g', 'l']);
    });
    it('gives a list that still fails when its runs are used up', async () => {
        const r = await run('a b c d e f g h i j k l'.split(' '), ['a', 'f', 'l'], 5);
        expect(r.runs).toBe(5);
        expect(r.done).toBe(false);
        expect(r.steps).toEqual(expect.arrayContaining(['a', 'f', 'l']));
    });
});

describe('the verdict of a gate', () => {
    const met = (name: string, again: boolean | null = true) => ({ name, again });
    const all = { made: 8, asked: 8 };
    it('is green for clean walks and for a fault that did not come again', () => {
        expect(verdict([], [], 96, 96, all)).toMatchObject({ pass: true, blind: false, faults: [] });
        expect(verdict([met('I4:refused@generate', false)], [], 96, 96, all)).toMatchObject({ pass: true, once: ['I4:refused@generate'] });
    });
    it('is red for a fault that came again and for one nobody could replay', () => {
        expect(verdict([met('I5:far@edFly')], [], 96, 96, all)).toMatchObject({ pass: false, faults: ['I5:far@edFly'] });
        expect(verdict([met('I5:far@edFly', null)], [], 96, 96, all).pass).toBe(false);
    });
    it('names a known fault without going red, and only that one', () => {
        expect(verdict([met('I2:long@edit'), met('I5:far@edFly')], ['I2:long@edit'], 96, 96, all)).toMatchObject({ pass: false, known: ['I2:long@edit'], faults: ['I5:far@edFly'] });
    });
    it('never passes walks that did too little', () => {
        expect(verdict([], [], 40, 96, all)).toMatchObject({ pass: false, blind: true });
        expect(verdict([], [], 0, 0, all).pass).toBe(false);
    });
    it('a gate cut short is blind, says how many walks it made and has not the exit code of a green one', () => {
        const three = verdict([], [], 36, 36, { made: 3, asked: 8 });
        expect(three).toMatchObject({ pass: false, blind: true, cut: true, walks: '3 of 8' });
        expect(exitCode(three)).toBe(2);
        expect(exitCode(verdict([met('I5:far@edFly')], [], 36, 36, { made: 3, asked: 8 }))).toBe(1);
        expect(verdict([], [], 96, 96, all)).toMatchObject({ cut: false, walks: '8 of 8' });
        expect(exitCode(verdict([], [], 96, 96, all))).toBe(0);
        expect(exitCode(verdict([met('I5:far@edFly')], [], 96, 96, all))).toBe(1);
    });
});
