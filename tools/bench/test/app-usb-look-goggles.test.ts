// Lane p-goggles (train 5, car 12; reports R-20261202-0001 and R-20261202-0002): a pilot who plugs DJI Goggles 3 in and
// presses "Look for my DJI controller" (after "Connect my controller") was told "This is the drone itself" and offered "Send this list". Goggles carry
// the product id 0x0020 of the Avata 360 drone but the product name "Goggles3-<serial>". The look now has its own
// verdict 'goggles': the goggles send no sticks, the controller itself is the way to fly, Shramko Goggles Link (the
// site's goggles page, in the page's language) is the way to see the simulator inside them, and the report stays as a
// small second link. The existing tests of app-usb-look.test.ts stay as they were (the RC 2 route is not touched).
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { FakeStorage } from '../../../packages/prefs/test/helpers';
import { fakeDocument } from './helpers/fake-dom';
import type { FakeElement } from './helpers/fake-dom';

type LookMod = typeof import('../../../apps/fly/src/devices/usb-look');
type BlockMod = typeof import('../../../apps/fly/src/ui/usb-look-block');
let L: LookMod, B: BlockMod;
const nav: { languages: string[]; language: string; usb?: unknown } = { languages: ['en'], language: 'en' };

function stubPage(lang: string): void {
    vi.stubGlobal('location', { search: '', pathname: `/${lang}/fly/`, href: `http://127.0.0.1/${lang}/fly/`, origin: 'http://127.0.0.1' });
    vi.stubGlobal('document', fakeDocument());
    vi.stubGlobal('navigator', nav);
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    vi.stubGlobal('localStorage', new FakeStorage());
}

beforeAll(async () => {
    stubPage('en');
    L = await import('../../../apps/fly/src/devices/usb-look');
    B = await import('../../../apps/fly/src/ui/usb-look-block');
});
afterEach(() => { delete nav.usb; });

const iface = (c: number, s = 0, p = 0) => ({ alternates: [{ interfaceClass: c, interfaceSubclass: s, interfaceProtocol: p }] });
const dev = (pid: number, name: string, ifs: ReturnType<typeof iface>[]) => ({ vendorId: 0x2ca3, productId: pid, productName: name, configurations: ifs.length ? [{ interfaces: ifs }] : [] });
// the pilot's own report: 02.02.01, 0A.00.00 and FF.42.01
const GOGGLES = dev(0x0020, 'Goggles3-1234567', [iface(0x02, 0x02, 0x01), iface(0x0a), iface(0xff, 0x42, 0x01)]);
const DRONE = dev(0x0020, 'Avata360-xyz', [iface(0xe0, 0x01, 0x03), iface(0x0a), iface(0x08, 0x06, 0x50), iface(0xff)]);
const RC2 = dev(0x1021, 'DJI RC 2', [iface(0xff, 0x43, 0x01), iface(0xff, 0x42, 0x01)]);

const flush = async (): Promise<void> => { for (let i = 0; i < 5; i++) await Promise.resolve(); };
const btn = (el: FakeElement, action: string): FakeElement => el.querySelector(`[data-action="${action}"]`) as FakeElement;

describe('the verdict', () => {
    it('the goggles of the report (name Goggles3-..., 0x0020, three interfaces): goggles', () => {
        expect(L.lookAt(GOGGLES)).toMatchObject({ id: '2CA3:0020', verdict: 'goggles', raw: ['02.02.01', '0A.00.00', 'FF.42.01'] });
    });
    it('the name decides, not the product id and not the letter case', () => {
        expect(L.lookAt(dev(0x0020, 'GOGGLES 3', [iface(0x0a)])).verdict).toBe('goggles');
        expect(L.lookAt(dev(0x1234, 'goggles3-9', [iface(0xff, 0x43, 0x01)])).verdict).toBe('goggles');
        expect(L.lookAt({ ...GOGGLES, vendorId: 0x1234 }).verdict).not.toBe('goggles'); // another vendor: not DJI's goggles
    });
    it('2CA3:0020 with another name stays the drone; the RC 2 stays rc2 with the same route', () => {
        expect(L.lookAt(DRONE).verdict).toBe('drone');
        expect(L.lookAt(dev(0x0020, '', [iface(0x0a)])).verdict).toBe('drone');
        const rc2 = L.lookAt(RC2);
        expect(rc2).toMatchObject({ verdict: 'rc2', untested: false });
        expect(L.routeOf(rc2)).toBe('rc2usb');
        expect(L.routeOf(L.lookAt(GOGGLES))).toBe('report');
    });
});

describe('the block for the goggles', () => {
    async function look(report?: (t: string) => void): Promise<FakeElement> {
        nav.usb = { requestDevice: () => Promise.resolve(GOGGLES) };
        const el = B.usbLookBlock(report).el as unknown as FakeElement;
        btn(el, 'usb-look').click();
        await flush();
        return el;
    }
    it('says what these are, how to fly, and links to the goggles page of the page\'s language in a new tab; no main "Send this list"', async () => {
        const sent: string[] = [];
        const el = await look((x) => sent.push(x));
        expect(el.querySelector('[data-testid="usb-look-verdict"]')!.getAttribute('data-verdict')).toBe('goggles');
        const text = el.textContent;
        expect(text).toContain('These are DJI goggles');
        expect(text).toContain('do not send the sticks to a computer');
        expect(text).toContain('plug the controller itself in with a data cable');
        expect(text).not.toContain('the drone itself');
        const a = el.querySelector('[data-testid="usb-goggles-link"]')!;
        expect(a.getAttribute('href')).toBe('/en/dji-goggles/');
        expect(a.getAttribute('target')).toBe('_blank');
        expect(a.textContent).toBe('Shramko Goggles Link');
        expect(btn(el, 'usb-look-send')).toBeNull();
        expect(text).not.toContain('Send this list'); // the small link says it in its own words
        // the report stays reachable as a small second link, with the report the page makes today
        const small = btn(el, 'usb-goggles-send');
        expect(small.className).not.toContain('btn');
        small.click();
        expect(sent).toHaveLength(1);
        expect(sent[0]).toContain('My controller is not in the list: Goggles3-1234567');
        expect(sent[0]).toContain('if: 02.02.01 0A.00.00 FF.42.01');
    });
    it('no report form: no small link either (the link to the goggles page stays)', async () => {
        const el = await look();
        expect(btn(el, 'usb-goggles-send')).toBeNull();
        expect(el.querySelector('[data-testid="usb-goggles-link"]')).not.toBeNull();
    });
    it('control: the drone keeps its text and its main "Send this list"', async () => {
        nav.usb = { requestDevice: () => Promise.resolve(DRONE) };
        const el = B.usbLookBlock(() => undefined).el as unknown as FakeElement;
        btn(el, 'usb-look').click();
        await flush();
        expect(el.textContent).toContain('This is the drone itself');
        expect(btn(el, 'usb-look-send')).not.toBeNull();
        expect(el.querySelector('[data-testid="usb-goggles-link"]')).toBeNull();
    });
    it('the link follows the page\'s language', async () => {
        expect(B.gogglesPage('pl')).toBe('/pl/dji-goggles/');
        for (const lang of ['es', 'pl', 'ru']) {
            vi.resetModules();
            stubPage(lang);
            const mod = await import('../../../apps/fly/src/ui/usb-look-block');
            nav.usb = { requestDevice: () => Promise.resolve(GOGGLES) };
            const el = mod.usbLookBlock(() => undefined).el as unknown as FakeElement;
            btn(el, 'usb-look').click();
            await flush();
            expect(el.querySelector('[data-testid="usb-goggles-link"]')!.getAttribute('href')).toBe(`/${lang}/dji-goggles/`);
        }
        vi.resetModules();
        stubPage('en');
    });
});

describe('the words in every language', () => {
    it('es, pl and ru name the goggles, the controller and Shramko Goggles Link; none says "drone itself"', () => {
        const dir = resolve(__dirname, '../../../packages/i18n/locales/fly/usb');
        for (const l of ['en', 'es', 'pl', 'ru']) {
            const d: Record<string, string> = JSON.parse(readFileSync(resolve(dir, `${l}.json`), 'utf8'));
            expect(d['usb.verdict.goggles'].length).toBeGreaterThan(60);
            expect(d['usb.verdict.goggles']).not.toBe(d['usb.verdict.drone']);
            expect(d['usb.goggles.link']).toBe('Shramko Goggles Link');
            expect(d['usb.goggles.send']).not.toBe(d['usb.send']);
            // the same button name the Controls screen's main button shows after a look (radio.ts connectAny)
            expect(d['usb.verdict.goggles']).toContain(d['usb.connect.go']);
        }
    });
});
