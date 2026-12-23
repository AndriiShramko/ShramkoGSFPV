// Lane m93-fix, stage S2 (the owner's message 93). The findings are numbered in docs/wip/m93-findings.md of lane m93-paths; the
// page's half is tools/bench/scripts/m93-fix-accept.mjs (n1, n2, n3, n4, m7, m8).
//   N2, N3  one press of Escape takes one thing: the making, the box that answers, the editor's test flight (app/escape.ts)
//   N4      the course's box and the messages never lie over each other (ui/top-row.ts boxAndMessages)
//   M7      Space in the editor starts the test flight whatever the motors did before (devices/keyboard.ts KB_ARM_STOP)
//   M8      a course stays the same course after a change of the scene's size (course/link.ts laid=, share/flight-link.ts)
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
    const g = globalThis as Record<string, unknown>;
    g.location = { pathname: '/en/', search: '', href: 'http://localhost/en/' };
    g.document ??= { cookie: '', documentElement: { lang: '' } };
});

const SRC = fileURLToPath(new URL('../../../apps/fly/src/', import.meta.url));
const source = (f: string): string => readFileSync(`${SRC}${f}`, 'utf8').replace(/\r\n/g, '\n');

afterEach(() => { vi.unstubAllGlobals(); });

describe('N2, N3: one Escape takes one thing (app/escape.ts)', () => {
    it('the making goes first, then the answer, then the test flight, then the key is the page\'s', async () => {
        const { ESCAPE_ORDER, EscapeRule } = await import('../../../apps/fly/src/app/escape');
        const up = new Set<string>(ESCAPE_ORDER);
        const rule = new EscapeRule(() => false);
        for (const x of [...ESCAPE_ORDER].reverse()) rule.add(x, () => up.delete(x));
        expect([rule.press(), rule.press(), rule.press(), rule.press()]).toEqual(['making', 'answer', 'testFlight', null]);
    });

    it('course.ts says how each of them goes', () => {
        const s = source('app/builtin/course.ts');
        expect(s).toMatch(/escape\.add\('answer', \(\) => \{\n\s+if \(box\.model\(\)\?\.kind !== 'noRoom'\) return false;\n\s+box\.close\(\);/);
        expect(s).toMatch(/escape\.add\('testFlight', \(\) => \{\n\s+if \(!ed \|\| mode !== 'fly'\) return false;\n\s+testFlight\(false\);/);
    });
});

describe('N4: the course\'s box and the messages (ui/top-row.ts boxAndMessages)', () => {
    it('1536x730: a message in the top centre goes under the box; none, or no box: nothing moves', async () => {
        const { boxAndMessages } = await import('../../../apps/fly/src/ui/top-row');
        expect(boxAndMessages(1536, 460, { left: 534, right: 1002 }, false)).toEqual({ centre: null, under: true });
        expect(boxAndMessages(1536, 460, null, false)).toEqual({ centre: null, under: false });
        expect(boxAndMessages(1536, 0, { left: 534, right: 1002 }, false)).toEqual({ centre: null, under: false });
        expect(boxAndMessages(1536, 460, { left: 20, right: 300 }, true)).toEqual({ centre: null, under: false }); // far apart
    });

    it('a phone on its side: the box stands beside the messages; upright there is no room beside, they go under it', async () => {
        const { boxAndMessages } = await import('../../../apps/fly/src/ui/top-row');
        const p = boxAndMessages(844, 460, { left: 12, right: 265 }, true);
        expect(p.under).toBe(false);
        expect(p.centre! - 230).toBeGreaterThan(265);
        expect(p.centre! + 230).toBeLessThanOrEqual(844);
        expect(boxAndMessages(390, 359, { left: 12, right: 129 }, true)).toEqual({ centre: null, under: true });
    });
});

describe('M7: the editor stops the keyboard pilot\'s motors in both schemes (devices/keyboard.ts)', () => {
    it('the pilot scheme: after the stop one Space arms, with the throttle down', async () => {
        const on: Record<string, (e: unknown) => void> = {};
        class Dummy {}
        for (const n of ['HTMLInputElement', 'HTMLTextAreaElement', 'HTMLSelectElement', 'HTMLElement', 'Element']) vi.stubGlobal(n, Dummy);
        vi.stubGlobal('addEventListener', (type: string, f: (e: unknown) => void) => { on[type] = f; });
        vi.stubGlobal('dispatchEvent', (e: Event) => { on[e.type]?.(e); return true; });
        vi.stubGlobal('window', { setInterval: () => 0 });
        let editor = false;
        vi.stubGlobal('document', { addEventListener: () => undefined, querySelector: (sel: string) => (editor && sel.endsWith('.course-editor:not(.ce-flying)') ? {} : null) });
        const mod = await import('../../../apps/fly/src/devices/keyboard');
        const sent: { arm: number; thr: number }[] = [];
        const controls = { gate: { armed: true, block: null }, channels: (ch: Float32Array) => { sent.push({ arm: ch[4]!, thr: ch[2]! }); } };
        const kb = new mod.KeyboardSource(controls as never);
        kb.profile = 'pilot';
        kb.setActive(true);
        const space = (): void => on.keydown!({ code: 'Space', key: ' ', timeStamp: performance.now(), repeat: false, target: null, preventDefault: () => undefined });
        space();
        expect(sent.at(-1)!.arm).toBe(1);
        (kb as unknown as { throttle: number }).throttle = 0.6;
        mod.stopKeyboardArm();
        expect(sent.at(-1)).toEqual({ arm: -1, thr: -1 });
        editor = true;
        space();
        expect(sent.at(-1)!.arm).toBe(1);
    });

    it('the editor stops them each time it opens, also when they were only being started', () => {
        expect(source('app/builtin/course.ts')).toMatch(/stopKeyboardArm\(\);\n\s+hook\.editPress = 'opened';/);
    });
});

describe('M8: a course stays the same course after a change of the scene\'s size', () => {
    const AT = [2.297396659851074, -36.42832946777344, -3.1644339561462402, 1e-7] as const;

    it('the address keeps the placement the course was laid in to the last digit, and drops it with the course', async () => {
        const { laidOfLink, withCourse } = await import('../../../apps/fly/src/course/link');
        const href = withCourse('http://localhost/en/fly/?scene=39e63ce9', 'g4.1a.pc.1.2.3.m2', AT);
        expect(laidOfLink(new URL(href).search)).toEqual([...AT]);
        expect(new URL(withCourse(href, 'g4.1b.pc.1.2.3.m2')).searchParams.has('laid')).toBe(false);
        expect(new URL(withCourse(href, null)).search).toBe('?scene=39e63ce9');
        for (const bad of ['1,2,3', '0,0,0,0', 'a,0,0,0', '1,0,0,1e9', '1,,0,0']) expect(laidOfLink(`?laid=${bad}`)).toBeNull();
    });

    it('Share sends the course itself when its recipe would lay another one', async () => {
        const { courseOfFlight, shareCourseBody } = await import('../../../apps/fly/src/share/flight-link');
        const track = { id: 'g4.1a.pc.1.2.3.m2', gates: [] };
        const c = { source: 'generated' as const, track: { id: track.id, version: 1 }, shareTrack: () => track };
        expect(shareCourseBody(courseOfFlight(c, `?course=${track.id}`))).toEqual({ link: track.id });
        expect(shareCourseBody(courseOfFlight(c, `?course=${track.id}&laid=${AT.join(',')}`))).toEqual({ track });
    });

    it('a point carried into the placement of the making and back is the same point', async () => {
        const { carried, laidFrame, sameLaid } = await import('../../../apps/fly/src/course/anchor');
        const back = carried(carried([3, 4, 5], [1.5, 1, 2, 3], AT), AT, [1.5, 1, 2, 3]);
        [3, 4, 5].forEach((v, i) => expect(back[i]).toBeCloseTo(v, 9));
        expect(sameLaid(laidFrame({ transform: [...AT] }), AT)).toBe(true);
        expect(sameLaid(laidFrame({ transform: null }), AT)).toBe(false);
    });
});
