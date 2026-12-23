// Integration car 20 (train 7, the owner's message 92): the seams of m92-type (whose key is it), m92-log (the page's trail),
// m92-start (the start's record) with car 19's waiting presses.
// - One rule for EVERY hotkey of the keymap, those of other lanes too (Shift+B, P, Shift+G, Ctrl+Shift+G, K, B, H, Shift+T):
//   behind the report form none runs and the trail names none; with the form closed each runs once and stands once in the trail.
// - A key the editor's screen holds back (KeyRouter.block) is not in the trail as if it had run.
// - The sections of the modules go through one registry and the reader prints each one.
// The browser half: tools/bench/scripts/int4-c20-path.mjs.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { fieldWindowOpen } from '../../../apps/fly/src/app/key-owner';
import { KeyRouter } from '../../../apps/fly/src/app/keys';
import { trail } from '../../../apps/fly/src/app/trail/trail';
import { KEYMAP } from '../../../packages/prefs/src/keymap';

const src = (f: string): string => readFileSync(join(__dirname, '../../../apps/fly/src', f), 'utf8');
const BINDINGS = KEYMAP.filter((b) => b.status === 'shipped' && !b.flying && b.keys.length > 0 && b.action !== 'pause.toggle');

function setup() {
    const page = { form: false };
    // the form is a window over the flight too (lane m93-fix, app/key-owner.ts hotkeysTaken)
    const r = new KeyRouter({ fieldWindow: () => page.form, windowOver: () => page.form });
    const ran: string[] = [];
    for (const b of KEYMAP) if (b.status === 'shipped' && !b.flying) r.on(b.action, () => { ran.push(b.action); });
    const keysInTrail = (): string[] => trail.report().events.filter((e) => e.k === 'key').map((e) => e.n);
    const press = (k: (typeof BINDINGS)[number]['keys'][number], ctrlKey = false) => r.route({
        code: k.code, key: '', shiftKey: !!k.shift, ctrlKey, altKey: false, metaKey: false, repeat: false, target: null, defaultPrevented: false, preventDefault() { /* */ }
    } as unknown as KeyboardEvent);
    return { page, r, ran, press, keysInTrail };
}

describe('every hotkey, the report form and the trail', () => {
    it('knows the keys the other lanes brought', () => {
        const names = BINDINGS.map((b) => b.action as string);
        for (const a of ['course.edit', 'course.generate', 'course.toggle', 'feedback.open', 'hud.toggle']) expect(names).toContain(a);
    });

    it('behind the form none runs and none is in the trail; without it the trail names exactly the ones that ran', () => {
        const { page, ran, press, keysInTrail } = setup();
        const before = keysInTrail().length;
        page.form = true;
        for (const b of BINDINGS) for (const k of b.keys) { press(k); press(k, true); }
        expect(ran).toEqual([]);
        expect(keysInTrail()).toHaveLength(before);
        page.form = false;
        for (const b of BINDINGS) for (const k of b.keys) press(k);
        expect(ran.length).toBeGreaterThan(15);
        expect(keysInTrail().slice(before)).toEqual(ran);
    });

    it('a key the edit view holds back is answered by its line and is not in the trail as a key that ran', () => {
        const { r, ran, press, keysInTrail } = setup();
        const before = keysInTrail().length;
        const refused: string[] = [];
        r.block(() => true, (a) => { refused.push(a); });
        press(BINDINGS.find((b) => b.action === 'course.toggle')!.keys[0]!);
        expect([ran, refused]).toEqual([[], ['course.toggle']]);
        expect(keysInTrail()).toHaveLength(before);
    });
});

describe('the pause menu is no form (found by m92-start-accept on the merge: Shift+B over the menu ran nothing)', () => {
    // the menu holds the video's size, a select; app/menu.ts gives each key beside an item to that item
    it('its field does not take the keys of its items; the report form and Settings do', () => {
        const asked: string[] = [];
        vi.stubGlobal('document', { querySelector: (s: string) => { asked.push(s); return null; } });
        fieldWindowOpen();
        vi.unstubAllGlobals();
        expect(asked).toHaveLength(1);
        expect(asked[0]).toMatch(/^:is\(\.panel:not\(\.pause-menu\), \.screen\) :is\(textarea/);
        expect(src('ui/pause.ts')).toContain("p.root.classList.add('pause-menu'");
    });
});

describe('the sections of a report', () => {
    it('are registered by one call each, no module writes a field of the report by itself', () => {
        expect(src('app/builtin/course.ts')).toContain("trail.section('start', () => starts.view())");
        expect(src('app/builtin/course.ts')).toContain("trail.section('generator', generatorRecord)");
        expect(src('app/diagnostics.ts')).not.toMatch(/^\s*(start|generator)\s*:/m);
        expect(src('app/diagnostics.ts')).toContain('...sections,');
    });

    it('stand beside each other and the reader prints them', async () => {
        const off = [trail.section('start', () => ({ count: { edits: 3 } })), trail.section('generator', () => [{ asked: 1 }])];
        const { readReport } = (await import('../scripts/report-read.mjs' as string)) as { readReport: (f: unknown) => string };
        const text = readReport({ id: 'R-1', diagnostics: { ...trail.sections(), trail: trail.report() } });
        for (const f of off) f();
        expect(text).toContain('\nSECTION start\n');
        expect(text).toContain('\nSECTION generator\n');
        expect(trail.sections()).toEqual({});
    });
});

describe('the live check accept-fly', () => {
    // it exited 0 with B6, B10, B11, B14 and B15 failed: the live check said PASS over them (found by reading its log, car 20)
    it('ends with an error when an item failed, and does not ask a machine without a card for WebGPU', () => {
        const bench = readFileSync(join(__dirname, '../src/accept-fly.ts'), 'utf8');
        expect(bench.trimEnd().endsWith('process.exit(Object.values(summary).every((v) => v === true) ? 0 : 1);')).toBe(true);
        expect(bench).toContain("const RENDER_OFF = process.env.ACCEPT_RENDER === 'off' || NO_CARD;");
    });
});
