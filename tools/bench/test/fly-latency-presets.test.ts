// Lane w6-latency S2: the FPV link presets and the three Settings rows (Settings, Camera). Every preset's numbers
// carry their source; the store gives the session the link's delays; a picked preset writes its numbers into the
// two number rows, a changed number means Custom; a reload keeps the choice; Off is the flight without any delay.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { FakeStorage, REPO } from '../../../packages/prefs/test/helpers';
import { MemoryBackend, PrefsStore, SCHEMA } from '../../../packages/prefs/src';
import type { EnumDef } from '../../../packages/prefs/src';
import type { ShowcaseScene } from '../../../apps/fly/src/ui/scenes';
import { LINK_PRESETS, latencyOfLink } from '../../../apps/fly/src/session/latency';
import type { LinkLatency } from '../../../apps/fly/src/session/latency';

type AppPrefs = typeof import('../../../apps/fly/src/app/prefs');
type Presets = typeof import('../../../apps/fly/src/presets');

let P: AppPrefs, PR: Presets;
let storage = new FakeStorage();
let href = 'http://127.0.0.1/fly/';

beforeAll(async () => {
    vi.stubGlobal('location', { get href() { return href; }, search: '', pathname: '/fly/', origin: 'http://127.0.0.1' });
    vi.stubGlobal('history', { state: null, replaceState: (_s: unknown, _t: string, u: URL | string) => { href = String(u); } });
    vi.stubGlobal('document', { cookie: '', documentElement: { lang: '' } });
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    vi.stubGlobal('localStorage', storage);
    P = await import('../../../apps/fly/src/app/prefs');
    PR = await import('../../../apps/fly/src/presets');
});

afterEach(() => P.closePagePrefs());

const SHOWCASE = (JSON.parse(readFileSync(join(REPO, 'apps', 'fly', 'public', 'showcase.json'), 'utf8')) as { scenes: ShowcaseScene[] }).scenes;

function memStore(): PrefsStore {
    const s = new PrefsStore(SCHEMA, new MemoryBackend(), P.presetResolver(PR.PRESETS, SHOWCASE), { debounceMs: 0 });
    // what app/builtin/settings.ts does on every camera change
    s.onChange((c) => { if (c.id.startsWith('camera.')) P.syncLinkLatency(s, c.id); });
    return s;
}

function openPage(): PrefsStore {
    P.closePagePrefs();
    href = 'http://127.0.0.1/fly/';
    const s = P.openPagePrefs(SHOWCASE, '', { storage: storage as unknown as Storage, win: null, doc: null, cookieDoc: null, debounceMs: 0, openKv: async () => ({ get: async () => undefined, put: async () => undefined, close: () => undefined }) });
    s.onChange((c) => { if (c.id.startsWith('camera.')) P.syncLinkLatency(s, c.id); });
    return s;
}

const rows = (s: PrefsStore) => [s.get<string>('camera.fpvLink'), s.get<number>('camera.linkVideoMs'), s.get<number>('camera.linkControlMs')];

describe('FPV link presets (lane w6-latency S2)', () => {
    it('the presets are the setting\'s options, each number has a source and a link, all within 0..250 ms', () => {
        const def = SCHEMA.byId.get('camera.fpvLink') as EnumDef;
        expect(def.default).toBe('off');
        expect([...def.options].sort()).toEqual(['custom', 'off', ...Object.keys(LINK_PRESETS)].sort());
        for (const [id, p] of Object.entries(LINK_PRESETS)) {
            for (const n of [p.video, p.control]) {
                expect(['measured', 'manufacturer', 'community', 'estimate'], id).toContain(n.source);
                expect(n.ref, id).toMatch(/^https:\/\//);
                expect(n.ms, id).toBeGreaterThan(0);
                expect(n.ms, id).toBeLessThanOrEqual(250);
            }
        }
        // the note's table (research note, "preset table"), number by number
        const table: Record<string, LinkLatency> = { analog: { videoMs: 20, controlMs: 7 }, hdzero: { videoMs: 15, controlMs: 7 }, walksnail: { videoMs: 25, controlMs: 7 }, djiO3: { videoMs: 30, controlMs: 7 }, djiO4: { videoMs: 28, controlMs: 7 } };
        for (const [id, l] of Object.entries(table)) expect(latencyOfLink(id, { videoMs: 99, controlMs: 99 }), id).toEqual(l);
        expect(latencyOfLink('off', { videoMs: 99, controlMs: 99 })).toEqual({ videoMs: 0, controlMs: 0 });
        expect(latencyOfLink('custom', { videoMs: 40, controlMs: 300 })).toEqual({ videoMs: 40, controlMs: 250 });
        expect(latencyOfLink('nonsense', null)).toEqual({ videoMs: 0, controlMs: 0 });
    });

    it('a fresh store adds no delay, and applyCamera hands the session the link\'s delays', () => {
        const s = memStore();
        expect(P.latencyFor(s)).toEqual({ videoMs: 0, controlMs: 0 });
        const got: LinkLatency[] = [];
        const session = { presetId: Object.keys(PR.PRESETS)[0], setCamera: () => undefined, setLatency: (l: LinkLatency) => { got.push(l); } };
        P.applyCamera(session, s);
        P.pilotSet(s, 'camera.fpvLink', 'djiO3');
        P.applyCamera(session, s);
        expect(got).toEqual([{ videoMs: 0, controlMs: 0 }, { videoMs: 30, controlMs: 7 }]);
    });

    it('a picked preset shows its numbers; a changed number turns the link to Custom; Off puts 0 and 0 back', () => {
        const s = memStore();
        P.pilotSet(s, 'camera.fpvLink', 'djiO3');
        expect(rows(s)).toEqual(['djiO3', 30, 7]);
        P.pilotSet(s, 'camera.fpvLink', 'hdzero');
        expect(rows(s)).toEqual(['hdzero', 15, 7]);
        P.pilotSet(s, 'camera.linkVideoMs', 60);
        expect(rows(s)).toEqual(['custom', 60, 7]);
        expect(P.latencyFor(s)).toEqual({ videoMs: 60, controlMs: 7 });
        P.pilotSet(s, 'camera.linkControlMs', 20);
        expect(rows(s)).toEqual(['custom', 60, 20]);
        P.pilotSet(s, 'camera.fpvLink', 'off');
        expect(rows(s)).toEqual(['off', 0, 0]);
        expect(P.latencyFor(s)).toEqual({ videoMs: 0, controlMs: 0 });
        // a number set to what the preset already has keeps the preset
        P.pilotSet(s, 'camera.fpvLink', 'walksnail');
        P.pilotSet(s, 'camera.linkVideoMs', 25);
        expect(rows(s)).toEqual(['walksnail', 25, 7]);
    });

    it('a reload keeps the picked link and Custom\'s numbers', () => {
        storage = new FakeStorage();
        vi.stubGlobal('localStorage', storage);
        let s = openPage();
        P.pilotSet(s, 'camera.fpvLink', 'djiO3');
        s = openPage();
        expect(rows(s)).toEqual(['djiO3', 30, 7]);
        expect(P.latencyFor(s)).toEqual({ videoMs: 30, controlMs: 7 });
        P.pilotSet(s, 'camera.linkControlMs', 12);
        s = openPage();
        expect(rows(s)).toEqual(['custom', 30, 12]);
        expect(P.latencyFor(s)).toEqual({ videoMs: 30, controlMs: 12 });
    });
});
