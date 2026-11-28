// Lane w1-forbid S2 (design w1-diag R3, points 2 and 5): the page's side of the splat mass map. A course asked now is laid with
// the map; a link's or a room's request keeps the filter its id names (an old link: none, the roughness path). The map of a scan
// is read once a session (one worker, the same promise for every course); a read that fails lays the course without a map, and
// the link then says '.n', never '.m2' for a course laid without one. The course waits for the map with a progress step of its
// own, in the four locales. Negative control: the base has no course/density.ts.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { courseLinkId, parseCourseLink, splatDensity } from '@gsfpv/tracks';
import type { CourseRequest } from '@gsfpv/tracks';
import { DENSITY_MS, NO_MAP_PLY, askedForbid, densityNow, densityState, densitySteps, forgetDensity, sceneDensity, withMap } from '../../../apps/fly/src/course/density';
import type { MakeWorker, SceneDensity } from '../../../apps/fly/src/course/density';
import { isCourseToken } from '../../../apps/fly/src/share/flight-link';
import { parseCourse } from '../../../apps/fly/src/rooms/race';

const FOOT = { x0: -10, z0: -10, x1: 10, z1: 10 };
const REQ: CourseRequest = { seed: 77, level: 'medium', spread: 'compact', anyQuality: false, anchor: [12, 3, -40] };
const MAP: SceneDensity = (() => {
    const d = splatDensity({ x: [0, -1, -2, -3], z: [0, 1, 2, 3], opacity: [1, 1, 0.5, 0.2] }, FOOT);
    return { density: d, hash: 'h', level: 3, ms: 5 };
})();

type Fake = ReturnType<MakeWorker> & { posted: unknown[]; ended: boolean };
function fakeWorkers(): { make: MakeWorker; made: Fake[] } {
    const made: Fake[] = [];
    const make: MakeWorker = () => {
        const w: Fake = { posted: [], ended: false, onmessage: null, onerror: null, postMessage(m: unknown) { w.posted.push(m); }, terminate() { w.ended = true; } } as unknown as Fake;
        made.push(w);
        return w;
    };
    return { make, made };
}
const reply = (w: Fake, data: unknown): void => w.onmessage!({ data } as MessageEvent);

afterEach(() => forgetDensity());

describe('the filter a course is asked with', () => {
    it('asked now (the dialog, the direct press): with the map, whatever the last link was', () => {
        expect(askedForbid(false, { level: 'pro', spread: 'wide', anyQuality: false })).toBe('mass');
        expect(askedForbid(false, { level: 'pro', spread: 'wide', anyQuality: false, forbid: 'none' })).toBe('mass');
    });
    it('a link or a room names its own: m2 with the map, n without, an old link none (the roughness path, gate for gate)', () => {
        for (const id of [`${courseLinkId(REQ)}.m2`, `${courseLinkId(REQ)}.n`, courseLinkId(REQ), 'g2.25.mc']) {
            const l = parseCourseLink(id);
            expect(l?.kind).toBe('request');
            const { seed: _s, anchor: _a, ...ask } = (l as { request: CourseRequest }).request;
            expect(askedForbid(true, ask)).toBe(id.endsWith('.m2') ? 'mass' : id.endsWith('.n') ? 'none' : undefined);
        }
    });
    it('asked with the map but none read: laid and linked as without one (.n), never .m2', () => {
        const r: CourseRequest = { ...REQ, forbid: 'mass' };
        expect(withMap(r, MAP)).toBe(r);
        expect(courseLinkId(withMap(r, MAP))).toBe(`${courseLinkId(REQ)}.m2`);
        expect(courseLinkId(withMap(r, null))).toBe(`${courseLinkId(REQ)}.n`);
        expect(withMap(REQ, null)).toBe(REQ);
    });
    it('the marker survives the page\'s share token and a room\'s course id', () => {
        const id = `${courseLinkId(REQ)}.m2`;
        expect(isCourseToken(id)).toBe(true);
        expect(parseCourse(id)).toEqual({ kind: 'request', request: { ...REQ, forbid: 'mass' } });
        expect(parseCourse(courseLinkId(REQ))).toEqual({ kind: 'request', request: REQ });
    });
});

describe('the map of a scan, once a session', () => {
    it('one worker for every course of the scene; the second ask gets the same map at once', async () => {
        const { make, made } = fakeWorkers();
        const shares: number[] = [];
        const a = sceneDensity('https://cdn.test/s/v1/lod-meta.json', 'lod-meta', FOOT, (s) => shares.push(s), make);
        const b = sceneDensity('https://cdn.test/s/v1/lod-meta.json', 'lod-meta', FOOT, undefined, make);
        expect(made.length).toBe(1);
        expect(made[0]!.posted).toEqual([{ contentUrl: 'https://cdn.test/s/v1/lod-meta.json', kind: 'lod-meta', footprint: FOOT }]);
        expect(densityState('https://cdn.test/s/v1/lod-meta.json')?.state).toBe('reading');
        expect(densityNow('https://cdn.test/s/v1/lod-meta.json', FOOT)).toBeUndefined();
        reply(made[0]!, { type: 'progress', stage: 'count', share: 0.5 });
        reply(made[0]!, { type: 'done', r: MAP });
        expect(await a).toBe(MAP);
        expect(await b).toBe(MAP);
        expect(shares).toEqual([0.85]);
        expect(made[0]!.ended).toBe(true);
        expect(densityNow('https://cdn.test/s/v1/lod-meta.json', FOOT)).toBe(MAP);
        expect(densityState('https://cdn.test/s/v1/lod-meta.json')).toMatchObject({ state: 'ready', hash: 'h', level: 3 });
        await sceneDensity('https://cdn.test/s/v1/lod-meta.json', 'lod-meta', FOOT, undefined, make);
        expect(made.length).toBe(1);
        // other walls (another footprint) are not this map: not given now, read again
        const other = { ...FOOT, x1: 20 };
        expect(densityNow('https://cdn.test/s/v1/lod-meta.json', other)).toBeUndefined();
        void sceneDensity('https://cdn.test/s/v1/lod-meta.json', 'lod-meta', other, undefined, make);
        expect(made.length).toBe(2);
    });
    it('a failed read gives null (the course is laid without the map), says why, and the next ask reads again', async () => {
        const { make, made } = fakeWorkers();
        const a = sceneDensity('u', 'meta', FOOT, undefined, make);
        reply(made[0]!, { type: 'error', why: 'u: 404' });
        expect(await a).toBe(null);
        expect(densityState('u')).toMatchObject({ state: 'failed', why: 'u: 404' });
        void sceneDensity('u', 'meta', FOOT, undefined, make);
        expect(made.length).toBe(2);
    });
    it('a read past its limit is stopped: null, the worker ended', async () => {
        const { make, made } = fakeWorkers();
        expect(await sceneDensity('slow', 'meta', FOOT, undefined, make, 5)).toBe(null);
        expect(made[0]!.ended).toBe(true);
        expect(densityState('slow')?.why).toBe('time limit');
    });
    it('a worker that cannot start: null, never a hang', async () => {
        expect(await sceneDensity('x', 'meta', FOOT, undefined, () => { throw new Error('no workers'); })).toBe(null);
    });
    it('a compressed PLY scan (n-scan ContentKind ply): null at once, no worker, named failed', async () => {
        const { make, made } = fakeWorkers();
        expect(await sceneDensity('https://cdn.test/p/scene.compressed.ply', 'ply', FOOT, undefined, make)).toBe(null);
        expect(made.length).toBe(0);
        expect(densityState('https://cdn.test/p/scene.compressed.ply')).toMatchObject({ state: 'failed', why: NO_MAP_PLY });
    });
});

describe('the wait for the map shows progress', () => {
    it('its own first step, and its words in en, es, pl and ru', () => {
        const steps = densitySteps([{ key: 'analyse', estMs: 3000 }]);
        expect(steps[0]).toEqual({ key: 'density', estMs: DENSITY_MS });
        expect(steps.length).toBe(2);
        for (const l of ['en', 'es', 'pl', 'ru']) {
            const j = JSON.parse(readFileSync(join(__dirname, `../../../packages/i18n/locales/fly/course/${l}.json`), 'utf8')) as Record<string, string>;
            expect(j['progress.step.density']?.length ?? 0).toBeGreaterThan(5);
        }
    });
});
