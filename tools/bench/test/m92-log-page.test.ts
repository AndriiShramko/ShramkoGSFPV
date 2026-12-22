// Lane m92-log: what fills the page's trail (apps/fly/src/app/trail): what a text field is, the key of a line, the action of a
// key, the changes of the course editor. The real page: tools/bench/scripts/m92-log-accept.mjs.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { trail } from '../../../apps/fly/src/app/trail/trail';
import { fakeDocument } from './helpers/fake-dom';

describe('the parts of the page', () => {
    let page: typeof import('../../../apps/fly/src/app/trail/page');
    beforeAll(async () => {
        vi.stubGlobal('document', { ...fakeDocument(), documentElement: { lang: '' }, cookie: '' });
        vi.stubGlobal('location', { pathname: '/en/fly/', search: '' });
        page = await import('../../../apps/fly/src/app/trail/page');
    });
    afterEach(() => { trail.setPose(null); });

    it('knows a text field from a setting', () => {
        const el = (tagName: string, type?: string): EventTarget => ({ tagName, type }) as unknown as EventTarget;
        for (const t of ['text', 'email', 'url', 'search', 'password', 'tel', '']) expect(page.textField(el('INPUT', t)), t).not.toBeNull();
        expect(page.textField(el('TEXTAREA'))).not.toBeNull();
        for (const t of ['number', 'range', 'checkbox', 'radio']) expect(page.textField(el('INPUT', t)), t).toBeNull();
        expect(page.textField(el('BUTTON'))).toBeNull();
        expect(page.textField(null)).toBeNull();
    });

    it('finds the key and the arguments of a line', async () => {
        const { t, textSource } = await import('../../../apps/fly/src/i18n');
        expect(textSource(t('course.gen.notHere'))).toEqual({ key: 'course.gen.notHere' });
        expect(textSource(t('course.gen.gapsNone', { min: 10, max: 17 }))).toEqual({ key: 'course.gen.gapsNone', vars: { min: 10, max: 17 } });
        expect(textSource('words of nobody')).toBeNull();
    });

    it('writes down the action a key ran, before it runs, and no repeat', async () => {
        const { KeyRouter } = await import('../../../apps/fly/src/app/keys');
        const keys = new KeyRouter({ isText: () => false });
        const seen: number[] = [];
        const count = (): number => trail.report().events.filter((e) => e.k === 'key' && e.n === 'course.generate').length;
        keys.on('course.generate', () => { seen.push(count()); });
        const press = (repeat: boolean): KeyboardEvent => ({ code: 'KeyG', shiftKey: true, ctrlKey: false, altKey: false, metaKey: false, repeat, target: null, preventDefault: () => undefined }) as unknown as KeyboardEvent;
        keys.route(press(false));
        keys.route(press(true));
        expect(seen[0]).toBe(1);
        expect(count()).toBe(1);
    });

    it('writes down what a change in the editor moved, where from and where to in the flown frame', async () => {
        const { trailEditor } = await import('../../../apps/fly/src/app/trail/editor');
        const { SeamBus } = await import('../../../apps/fly/src/course/editor/seam');
        const bus = new SeamBus();
        trailEditor({ on: (k, f) => bus.on(k, f), flown: () => [2.297, -36, -3, -4] } as never,
            (g, tr) => ({ pos: [tr[0] * g.pos[0] + tr[1], tr[0] * g.pos[1] + tr[2], tr[0] * g.pos[2] + tr[3]], quat: g.quat, opening: 1 }));
        const gate = (id: string, x: number): unknown => ({ id, pos: [x, 1, 2], quat: [1, 0, 0, 0], shape: { kind: 'square', width: 1, height: 1 } });
        const course = (...gates: unknown[]): never => ({ gates }) as never;
        bus.emit('opened', { course: course(gate('a', 0), gate('b', 5)), source: 'server' });
        bus.emit('changed', { course: course(gate('a', 10), gate('b', 5)), by: 'drag' });
        const e = trail.report().events.filter((x) => x.k === 'editor').slice(-2);
        expect(e[0]).toMatchObject({ n: 'opened', d: { source: 'server', gates: 2, start: { id: 'a', pos: [-36, -0.7, 0.59] } } });
        expect(e[1]).toMatchObject({ n: 'changed.drag', d: { gates: 2, changed: [{ gate: 0, id: 'a', from: { pos: [-36, -0.7, 0.59] }, to: { pos: [-13.03, -0.7, 0.59] } }] } });
    });
});
