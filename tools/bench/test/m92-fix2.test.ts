// Lane fix2-m92-gen (the second review of m92-gen): the two workers of a plain press as the page joins them (press-parts.ts), and the
// comparison that has to see a press worse than the site (gen-quality-against.ts).
// NEG: on f89701dd one worker laid both in turn, neither file was there.
import { describe, expect, it } from 'vitest';
import type { CourseRequest, LayAnswer, PressPart } from '@gsfpv/tracks';
import { PressParts, SparePlan, besideFits, pressAnswer } from '../../../apps/fly/src/course/press-parts';
import { FEWER_SHARE, judgeAgainst } from '../src/gen-quality-against';

const asked: CourseRequest = { seed: 5, level: 'beginner', spread: 'compact', anyQuality: false, generation: 4, anchor: [1, 2, 3], forbid: 'mass' };
const track = (n: number) => ({ gates: Array.from({ length: n }, (_, i) => ({ id: `g${i}` })) }) as never;
const lap = (n: number): PressPart => ({ course: n ? ({ ok: true, track: track(n), request: asked, changed: null }) as never : null, tries: [{ how: 'plan', got: n } as never] });
const grown = (n: number, forbid: 'mass' | 'none' = 'mass'): LayAnswer => ({ ok: true, track: track(n), request: { ...asked, generation: 5, forbid }, changed: null, tries: [{ how: 'grow', got: n }] }) as never;
const far = { ok: false, noJoin: false, near: [9, 9, 9], nearM: 80, kind: 'street', tries: [] } as unknown as LayAnswer;
const gates = (a: LayAnswer | null): number | null => (a?.ok ? a.track.gates.length : null);

describe('fix2-m92-gen: a plain press made by two workers', () => {
    it('the planner\'s course ends the press at once, whatever the grown one has', () => {
        const a = new PressParts(asked);
        expect(a.grew(grown(12))).toBeNull();
        expect(gates(a.planned(lap(5)))).toBe(5);
        expect(gates(new PressParts(asked).planned(lap(12)))).toBe(12);
    });

    it('without one, or under the level\'s least, the grown course is waited for and taken when it has more', () => {
        const none = new PressParts(asked);
        expect(none.planned(lap(0))).toBeNull();
        expect(gates(none.grew(grown(6)))).toBe(6);
        const short = new PressParts(asked);
        expect(short.planned(lap(4))).toBeNull();
        const both = short.grew(grown(6));
        expect(gates(both)).toBe(6);
        // the record of the press has the tries of both
        expect(both!.tries.map((t) => t.how)).toEqual(['plan', 'grow']);
    });

    it('a course grown without the map takes no planner\'s place, and fewer than 4 gates are laid only where there is nothing else', () => {
        const short = new PressParts(asked);
        short.planned(lap(4));
        expect(gates(short.grew(grown(9, 'none')))).toBe(4);
        const two = new PressParts(asked);
        two.planned(lap(2));
        expect(gates(two.grew(grown(9, 'none')))).toBe(9);
        const offer = new PressParts(asked);
        offer.planned(lap(2));
        expect(offer.grew(far)).toMatchObject({ ok: false, near: [9, 9, 9] });
    });

    it('the watchdog has the best of what is there; a worker that ended leaves the press to the other', () => {
        const a = new PressParts(asked);
        expect(a.late()).toBeNull();
        a.growing(grown(7));
        expect(gates(a.late())).toBe(7);
        const b = new PressParts(asked);
        expect(b.lost('plan')).toBeNull();
        expect(b.failed).toBe(false);
        expect(gates(b.grew(grown(5)))).toBe(5);
        const c = new PressParts(asked);
        expect(c.lost('grow')).toBeNull();
        expect(c.planned(lap(0))).toBeNull();
        expect([c.lost('plan'), c.failed]).toEqual([null, true]);
    });

    it('the course planned without the map is heard only once the map is given up, then at once and in order', () => {
        const heard: string[] = [], a = new SparePlan((m) => heard.push(m.t));
        a.hear({ t: 'progress', job: 1, step: 'lay' as never, estMs: 9 });
        a.hear({ t: 'planned', job: 1, part: lap(11) });
        expect([heard, a.taken]).toEqual([[], false]);
        a.take();
        expect([heard, a.taken]).toEqual([['progress', 'planned'], true]);
        a.hear({ t: 'progress', job: 1, step: 'lay' as never, estMs: 9 });
        a.take();
        expect(heard).toEqual(['progress', 'planned', 'progress']);
    });

    it('two workers from two cores on; a refusal names its place', () => {
        expect([undefined, 1, 2, 4, 36].map(besideFits)).toEqual([false, false, true, true, true]);
        expect(pressAnswer(3, far, 10, true)).toMatchObject({ t: 'track', job: 3, track: null, late: true, plan: { ok: false, reason: 'far', near: [9, 9, 9], nearM: 80 } });
    });
});

type Row = Parameters<typeof judgeAgainst>[0][number];
const row = (seed: number, gatesN: number, more: Partial<Row> = {}): Row => ({ scan: 'abcdef12', anchor: 'spawn', level: 'beginner', spread: 'compact', seed, status: gatesN ? 'ok' : 'refused', gates: gatesN, poorShare: 0, seconds: 5, ...more });
const base = Array.from({ length: 40 }, (_, i) => row(i, 12));

describe('fix2-m92-gen: gen-quality --against', () => {
    const judge = (press: Row[], floor: Row[] = []) => judgeAgainst(press, base, floor, 13).breaks;

    it('the same courses pass, one gate fewer everywhere too', () => {
        expect(judge(base)).toEqual([]);
        expect(judge(base.map((r) => ({ ...r, gates: 11 })))).toEqual([]);
    });

    it('two gates fewer: up to a twentieth of a level\'s asks, not one more', () => {
        const most = FEWER_SHARE * base.length;
        expect(judge(base.map((r, i) => (i < most ? { ...r, gates: 10 } : r)))).toEqual([]);
        expect(judge(base.map((r, i) => (i < most + 1 ? { ...r, gates: 10 } : r)))).toHaveLength(1);
    });

    it('a course fewer and a gate on badly scanned ground are each a break; more gates elsewhere do not make up for it', () => {
        expect(judge(base.map((r, i) => (i ? { ...r, gates: 20 } : row(0, 0)))).join()).toMatch(/39 courses, the base 40/);
        expect(judge(base.map((r, i) => (i ? r : { ...r, poorShare: 1 / 12 }))).join()).toMatch(/1 gates on badly scanned ground/);
    });

    it('an ask the base took longer for is not compared; one never asked, or nothing compared at all, is no pass', () => {
        const slow = base.map((r, i) => (i ? r : { ...r, seconds: 13.1 }));
        expect(judgeAgainst(base.map((r, i) => (i ? r : row(0, 0))), slow, [], 13).breaks).toEqual([]);
        expect(judge(base.slice(1)).join()).toMatch(/not asked/);
        expect(judgeAgainst(base, [], [], 13).breaks).toHaveLength(1);
    });

    it('Add here is judged by the gates it added, not by the course it was given', () => {
        const add = (gates: number, added: number): Row => row(1, gates, { anchor: 'add', added });
        expect(judgeAgainst([add(14, 8)], [add(21, 8)], [], 13).breaks).toEqual([]);
        expect(judgeAgainst([add(24, 5)], [add(21, 8)], [], 13).breaks).toHaveLength(1);
    });

    it('the floor: no ask under 4 gates where the other press found more, however long the base took', () => {
        expect(judgeAgainst([row(1, 3, { seconds: 13 })], [row(1, 3)], [row(1, 6)], 13).breaks).toHaveLength(1);
        expect(judgeAgainst([row(1, 4)], [row(1, 4)], [row(1, 9)], 13).breaks).toEqual([]);
    });
});
