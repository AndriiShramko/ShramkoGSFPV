import { afterEach, describe, expect, it, vi } from 'vitest';
import { reducedMotion } from '../src/ui/motion';

// reducedMotion reads the global matchMedia only for 'system'; each test stubs it (or removes it) and
// afterEach puts the real global back.

function stubPrefersReduced(matches: boolean): string[] {
    const queries: string[] = [];
    vi.stubGlobal('matchMedia', (query: string) => {
        queries.push(query);
        return { matches, media: query } as MediaQueryList;
    });
    return queries;
}

afterEach(() => {
    vi.unstubAllGlobals();
});

describe('reducedMotion', () => {
    it("'on' is calm, whatever the system says", () => {
        const queries = stubPrefersReduced(false);
        expect(reducedMotion('on')).toBe(true);
        expect(queries).toEqual([]);
    });

    it("'off' is not calm, whatever the system says", () => {
        const queries = stubPrefersReduced(true);
        expect(reducedMotion('off')).toBe(false);
        expect(queries).toEqual([]);
    });

    it("'system' follows prefers-reduced-motion: reduce", () => {
        const queries = stubPrefersReduced(true);
        expect(reducedMotion('system')).toBe(true);
        expect(queries).toEqual(['(prefers-reduced-motion: reduce)']);
    });

    it("'system' is not calm when the system does not ask for reduced motion", () => {
        stubPrefersReduced(false);
        expect(reducedMotion('system')).toBe(false);
    });

    it("'system' is not calm when matchMedia does not exist", () => {
        vi.stubGlobal('matchMedia', undefined);
        expect(typeof matchMedia).toBe('undefined');
        expect(reducedMotion('system')).toBe(false);
    });
});
