// "Fly in Million Moves" (Settings, Data): what is handed to the game holds how the pilot flies and nothing about him, his scans
// or his device; the press copies one line and opens the game; a refused clipboard gives the file. The real Data section, the
// real PrefsStore, a fake document. Negative control: without the button in ui/settings/data.ts every case with a press fails.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryBackend, PrefsStore, SCHEMA } from '../../../packages/prefs/src';
import type { PrefsFile } from '../../../packages/prefs/src';
import { FakeStorage } from '../../../packages/prefs/test/helpers';
import { fakeDocument, FakeElement } from './helpers/fake-dom';

type DataMod = typeof import('../../../apps/fly/src/ui/settings/data');
type I18nMod = typeof import('../../../apps/fly/src/i18n');
let DATA: DataMod, I18N: I18nMod;

const PRO = 'pavo20pro-3s';
const TX = 'hid:1209:4f54:RadioMaster TX16S Joystick:19';
const GOGGLES = 'hid:2ca3:1f:DJI Thing_SN:1ABCDEF0123456:19';
const RATES = { type: 'ACTUAL', roll: { rcRate: 12, rate: 70, expo: 40 }, pitch: { rcRate: 12, rate: 70, expo: 40 }, yaw: { rcRate: 10, rate: 55, expo: 30 }, rateLimit: 1998 };
const URL_ = 'https://moves.flyreelstudio.eu/world/?fly=1';

const stick = (index: number): object => ({ index, invert: false, center: 0, min: -1, max: 1 });
const radio = (deviceKey: string, deviceName: string): object => ({
    version: 1, deviceKey, deviceName, axes: { roll: stick(0), pitch: stick(1), throttle: stick(2), yaw: stick(3) },
    arm: { kind: 'axis', index: 4, threshold: 0, onAbove: true }, angleMode: null, deadband: 0.02, created: '2026-12-01T10:00:00.000Z', mode: 2, wizard: 2, throttleStyle: 'zero'
});

/** A pilot with own values, two radios (one with a serial number in its name), scans he flew and Fly by Sound progress. */
function pilot(last = TX): PrefsStore {
    const s = new PrefsStore(SCHEMA, new MemoryBackend(), { field: () => undefined }, { debounceMs: 0 });
    s.set('drone.current', PRO);
    s.set('flight.mode', 'acro');
    s.set('ui.language', 'pl');
    s.set('display.hud', false);
    s.set('camera.uptiltDeg', 35, { drone: PRO });
    s.set('tune.rates', RATES, { drone: PRO });
    s.set('wind.mode', 'off', { scene: 'abcd1234' });
    const file = JSON.parse(JSON.stringify(s.exportFile())) as PrefsFile;
    Object.assign(file.collections, {
        radioProfiles: { v: 1, items: { [TX]: radio(TX, 'RadioMaster TX16S Joystick'), [GOGGLES]: radio(GOGGLES, 'DJI Thing_SN:1ABCDEF0123456') }, last: { kind: 'hid', key: last } },
        sceneLibrary: { v: 1, history: [{ id: 'abcd1234', version: 1, title: 'My house', lastFlown: 1, flights: 1, airtimeS: 5, hasCollision: true }], favourites: ['abcd1234'], filter: { collisionOnly: true, kind: 'all', flown: 'all', maxMb: null }, versions: { abcd1234: 1 } },
        stats: { v: 1, byDrone: { [PRO]: { flights: 3, airtimeS: 60, distanceM: 100, crashes: 2 } } }
    });
    expect(s.importFile(file).ok).toBe(true);
    return s;
}

const did: { copied: string[]; opened: string[]; saved: { name: string; text: Promise<string> }[]; order: string[] } = { copied: [], opened: [], saved: [], order: [] };
let refuse = false;
let blockTab = false;

beforeAll(async () => {
    const doc = fakeDocument();
    let blob: Blob | null = null;
    doc.createElement = (tag: string) => {
        const e = new FakeElement(tag);
        if (tag === 'a') (e as unknown as { click(): void }).click = () => { did.saved.push({ name: (e as unknown as { download: string }).download, text: blob!.text() }); };
        if (tag === 'textarea') (e as unknown as { select(): void }).select = () => undefined;
        return e;
    };
    vi.stubGlobal('document', Object.assign(doc, { body: doc.page, execCommand: () => false }));
    vi.stubGlobal('location', { search: '', pathname: '/en/fly/', href: 'http://127.0.0.1/en/fly/', origin: 'http://127.0.0.1' });
    vi.stubGlobal('navigator', { languages: ['en'], language: 'en', clipboard: { writeText: async (x: string) => { if (refuse) throw new Error('denied'); did.copied.push(x); did.order.push('copy'); } } });
    vi.stubGlobal('localStorage', new FakeStorage());
    vi.stubGlobal('window', { open: (u: string) => { did.opened.push(u); did.order.push('open'); return blockTab ? null : { opener: 'the simulator' }; } });
    vi.spyOn(URL, 'createObjectURL').mockImplementation((b) => { blob = b as Blob; return 'blob:x'; });
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    DATA = await import('../../../apps/fly/src/ui/settings/data');
    I18N = await import('../../../apps/fly/src/i18n');
});
beforeEach(() => {
    did.copied = []; did.opened = []; did.saved = []; did.order = [];
    refuse = false; blockTab = false;
    I18N.setLocale('en');
});

/** Opens Settings, Data and presses the button. */
async function press(s: PrefsStore): Promise<FakeElement> {
    const el = DATA.dataSection({ store: s, say: () => undefined, reload: () => undefined }).el as unknown as FakeElement;
    const b = el.querySelector('[data-action=settings-moves]');
    expect(b, 'the button stands in Settings, Data').not.toBeNull();
    b!.click();
    await new Promise((r) => setTimeout(r, 0));
    return el;
}

describe('Fly in Million Moves', () => {
    it('copies one line with the drone, rates, camera angle and the radio, then opens the game; nothing of it is in the address', async () => {
        const el = await press(pilot());
        expect(did.order).toEqual(['copy', 'open']);
        expect(did.opened).toEqual([URL_]);
        expect(did.copied[0]).not.toMatch(/[\r\n]/);
        const f = JSON.parse(did.copied[0]) as PrefsFile;
        expect(f.format).toBe('gsfpv-prefs');
        expect(f.settings.global).toEqual({ 'drone.current': PRO, 'flight.mode': 'acro' });
        expect(f.settings.drone[PRO]).toEqual({ 'camera.uptiltDeg': 35, 'tune.rates': RATES });
        expect(f.collections.radioProfiles!.items[TX]).toMatchObject({ deviceKey: TX, axes: { yaw: stick(3) }, arm: { kind: 'axis', index: 4 }, throttleStyle: 'zero' });
        expect(f.collections.radioProfiles!.last).toEqual({ kind: 'hid', key: TX });
        expect(el.querySelector('[data-testid=moves-msg]')!.textContent).toBe('Copied. Now paste it in the game.');
        expect(did.saved).toEqual([]);
    });

    it('leaves out scans, stats, page flags, sound progress, the screen and language of this device, times, origin and serial numbers', async () => {
        await press(pilot(GOGGLES));
        const text = did.copied[0];
        const f = JSON.parse(text) as PrefsFile;
        expect(Object.keys(f).sort()).toEqual(['app', 'collections', 'format', 'settings', 'version']);
        expect(Object.keys(f.collections)).toEqual(['radioProfiles']);
        expect(f.settings.scene).toEqual({});
        for (const no of ['abcd1234', 'My house', 'ui.language', 'display.', 'wind.', '1ABCDEF0123456', 'created', '127.0.0.1', 'savedAt']) expect(text, no).not.toContain(no);
        // the radio flown last stayed here, so nothing points to it
        expect(f.collections.radioProfiles!.last).toBeNull();
        expect(Object.keys(f.collections.radioProfiles!.items)).toEqual([TX]);
    });

    it('a refused clipboard: the same settings as a file, the line says which button of the game takes it, the game is one press away', async () => {
        refuse = true;
        const s = pilot();
        const el = await press(s);
        expect(did.opened).toEqual([]);
        expect(did.saved.map((x) => x.name)).toEqual(['gsfpv-for-million-moves.json']);
        const f = JSON.parse(await did.saved[0].text) as PrefsFile;
        expect(f.settings.drone[PRO]['camera.uptiltDeg']).toBe(35);
        expect(Object.keys(f.collections)).toEqual(['radioProfiles']);
        const msg = el.querySelector('[data-testid=moves-msg]')!;
        expect(msg.textContent).toContain('gsfpv-for-million-moves.json');
        expect(msg.textContent).toContain('My settings from the simulator');
        expect(msg.querySelector('a')!.getAttribute('href')).toBe(URL_);
    });

    it('a new tab the browser kept closed: the settings are copied and a link opens the game', async () => {
        blockTab = true;
        const el = await press(pilot());
        expect(did.copied).toHaveLength(1);
        expect(el.querySelector('[data-testid=moves-msg]')!.querySelector('a')!.getAttribute('href')).toBe(URL_);
    });

    it('says before the press what to press there, in the words of the game: Russian in Russian, English in the other languages', () => {
        const how = (l: 'en' | 'es' | 'pl' | 'ru'): string => {
            I18N.setLocale(l);
            const el = DATA.dataSection({ store: pilot(), say: () => undefined, reload: () => undefined }).el as unknown as FakeElement;
            return el.querySelector('[data-testid=moves]')!.textContent;
        };
        for (const l of ['en', 'es', 'pl'] as const) for (const w of ['Set up everything', 'Your profiles', 'Paste the line of a profile', 'Use it']) expect(how(l), l).toContain(w);
        // living/client/lang/ru.json of the game: fsAll, fsMine, fsPaste, fsUse
        for (const w of ['\u041d\u0430\u0441\u0442\u0440\u043e\u0438\u0442\u044c \u0432\u0441\u0451', '\u0422\u0432\u043e\u0438 \u043f\u0440\u043e\u0444\u0438\u043b\u0438', '\u0412\u0441\u0442\u0430\u0432\u044c \u0441\u0442\u0440\u043e\u043a\u0443 \u043f\u0440\u043e\u0444\u0438\u043b\u044f', '\u041f\u0440\u0438\u043c\u0435\u043d\u0438\u0442\u044c']) expect(how('ru')).toContain(w);
    });
});
