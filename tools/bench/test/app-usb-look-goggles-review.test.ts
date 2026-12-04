// Independent check of lane p-goggles (train 5, car 12): device records the lane did not write, through lookAt and the
// block. Capitals, another goggles model under another product id, and a non-DJI device whose name holds "Goggles".
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { FakeStorage } from '../../../packages/prefs/test/helpers';
import { fakeDocument } from './helpers/fake-dom';
import type { FakeElement } from './helpers/fake-dom';

type LookMod = typeof import('../../../apps/fly/src/devices/usb-look');
type BlockMod = typeof import('../../../apps/fly/src/ui/usb-look-block');
let L: LookMod, B: BlockMod;
const nav: { languages: string[]; language: string; usb?: unknown } = { languages: ['en'], language: 'en' };

beforeAll(async () => {
    vi.stubGlobal('location', { search: '', pathname: '/en/fly/', href: 'http://127.0.0.1/en/fly/', origin: 'http://127.0.0.1' });
    vi.stubGlobal('document', fakeDocument());
    vi.stubGlobal('navigator', nav);
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    vi.stubGlobal('localStorage', new FakeStorage());
    L = await import('../../../apps/fly/src/devices/usb-look');
    B = await import('../../../apps/fly/src/ui/usb-look-block');
});
afterEach(() => { delete nav.usb; });

const iface = (c: number, s = 0, p = 0) => ({ alternates: [{ interfaceClass: c, interfaceSubclass: s, interfaceProtocol: p }] });
type Dev = { vendorId: number; productId: number; productName?: string; configurations: { interfaces: ReturnType<typeof iface>[] }[] };
const dev = (vid: number, pid: number, name: string | undefined, ifs: ReturnType<typeof iface>[]): Dev =>
    ({ vendorId: vid, productId: pid, productName: name, configurations: [{ interfaces: ifs }] });

const CAPS = dev(0x2ca3, 0x0020, 'GOGGLES3-ABC', [iface(0x02, 0x02, 0x01), iface(0x0a), iface(0xff, 0x42, 0x01)]);
const G2 = dev(0x2ca3, 0x0031, 'Goggles 2', [iface(0x0a), iface(0xff, 0x42, 0x01)]);
const CASE = dev(0x1209, 0x0020, 'My Goggles Case', [iface(0x08, 0x06, 0x50)]);

async function block(d: Dev): Promise<FakeElement> {
    nav.usb = { requestDevice: () => Promise.resolve(d) };
    const el = B.usbLookBlock(() => undefined).el as unknown as FakeElement;
    (el.querySelector('[data-action="usb-look"]') as FakeElement).click();
    for (let i = 0; i < 5; i++) await Promise.resolve();
    return el;
}
const verdictOf = (el: FakeElement): string | null => el.querySelector('[data-testid="usb-look-verdict"]')!.getAttribute('data-verdict');

describe('review: records of the check', () => {
    it('GOGGLES3-ABC (capitals): goggles, the link, no helper, route report', async () => {
        const l = L.lookAt(CAPS);
        expect(l.verdict).toBe('goggles');
        expect(L.routeOf(l)).toBe('report');
        expect(L.helperOffered(l, true, false)).toBe(false);
        const el = await block(CAPS);
        expect(verdictOf(el)).toBe('goggles');
        const a = el.querySelector('[data-testid="usb-goggles-link"]')!;
        expect(a.getAttribute('href')).toBe('/en/dji-goggles/');
        expect(a.getAttribute('rel')).toBe('noopener');
        expect(el.querySelector('[data-action="usb-look-send"]')).toBeNull();
        expect(el.querySelector('[data-action="usb-goggles-send"]')).not.toBeNull();
    });
    it('"Goggles 2" under another product id: goggles', async () => {
        expect(L.lookAt(G2).verdict).toBe('goggles');
        expect(verdictOf(await block(G2))).toBe('goggles');
    });
    it('"My Goggles Case" of another vendor is not goggles, keeps the main report button', async () => {
        expect(L.lookAt(CASE).verdict).toBe('none');
        const el = await block(CASE);
        expect(verdictOf(el)).toBe('none');
        expect(el.querySelector('[data-testid="usb-goggles-link"]')).toBeNull();
        expect(el.querySelector('[data-action="usb-look-send"]')).not.toBeNull();
    });
    it('a missing or blank product name does not throw and is not goggles', () => {
        expect(L.lookAt(dev(0x2ca3, 0x0020, undefined, [iface(0x0a)])).verdict).toBe('drone');
        expect(L.lookAt(dev(0x2ca3, 0x0031, '   ', [iface(0x0a)])).verdict).toBe('none');
        expect(L.lookAt(dev(0x2ca3, 0x1021, '', [iface(0xff, 0x43, 0x01)])).verdict).toBe('rc2');
    });
});
