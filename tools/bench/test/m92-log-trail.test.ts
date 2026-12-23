// Lane m92-log: the page's trail for bug reports (apps/fly/src/app/trail): the ring's bounds, the privacy rule, the sections,
// the report inside the API's limits, and the reader. The three reports the owner sent from release 79a57eff had none of it.
// What fills it from the page: m92-log-page.test.ts.
import { readFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { EVENT_MAX_CHARS, POSES_MAX, SECTION_MAX_CHARS, TRAIL_MAX_EVENTS, TRAIL_MAX_MS, Trail } from '../../../apps/fly/src/app/trail/trail';
import type { TrailPose } from '../../../apps/fly/src/app/trail/trail';
import * as d from '../../../apps/fly/src/app/trail/fit';

const at = (): { trail: Trail; go: (ms: number) => void } => {
    let t = 0;
    return { trail: new Trail(() => t, () => 1_700_000_000_000 + t), go: (ms) => { t += ms; } };
};

describe('the ring', () => {
    it('holds the newest 3000 events and counts what it let go', () => {
        const { trail: r, go } = at();
        for (let i = 0; i < TRAIL_MAX_EVENTS + 25; i++) { go(10); r.add('press', `k${i}`); }
        const rep = r.report();
        expect(rep.events.length).toBe(TRAIL_MAX_EVENTS);
        expect(rep.dropped).toBe(25);
        expect(rep.events.at(-1)!.n).toBe(`k${TRAIL_MAX_EVENTS + 24}`);
    });

    it('holds the last 15 minutes, also when nothing happened since', () => {
        const { trail: r, go } = at();
        r.add('key', 'old');
        go(TRAIL_MAX_MS - 1000);
        r.add('key', 'new');
        go(2000);
        expect(r.report().events.map((e) => e.n)).toEqual(['new']);
    });

    it('puts the time and the place of the drone on every event, and keeps one pose a second for 3 minutes', () => {
        const { trail: r, go } = at();
        let pose: TrailPose | null = null;
        r.setPose(() => pose);
        r.add('page', 'open');
        go(1500);
        pose = [1.23456, -2, 1500.009, 89.6, -3.2, 4.04];
        r.add('fly', 'start');
        for (let i = 0; i < POSES_MAX + 5; i++) { go(1000); r.keepPose(1); }
        const rep = r.report();
        expect(rep.events[0]).toEqual({ t: 0, k: 'page', n: 'open' });
        expect(rep.events[1]).toEqual({ t: 1500, k: 'fly', n: 'start', at: [1.23, -2, 1500.01, 90, -3, 4] });
        expect(rep.poses.length).toBe(POSES_MAX);
        expect(rep.poses.at(-1)).toEqual([1500 + (POSES_MAX + 5) * 1000, 1.23, -2, 1500.01, 90, -3, 4, 1]);
    });

    it('writes a watched state down before the key or the button pressed after it changed, and before the trail is read', () => {
        const t = new Trail(() => 1000, () => 0);
        let course = 'none', was = 'none';
        const off = t.watch(() => { if (course !== was) t.add('course', (was = course)); });
        course = 'a';
        t.add('key', 'course.edit');
        course = 'b';
        t.add('button', 'gen-build');
        course = 'c';
        t.add('line', 'said');
        expect(t.report().events.map((e) => e.n)).toEqual(['a', 'course.edit', 'b', 'gen-build', 'said', 'c']);
        off();
        course = 'd';
        t.add('key', 'pause');
        expect(t.report().events.at(-1)?.n).toBe('pause');
    });

    it('counts the same error instead of repeating it', () => {
        const { trail: r, go } = at();
        for (let i = 0; i < 40; i++) { go(5); r.error('console', 'layers of null'); }
        const e = r.report().events;
        expect(e.length).toBe(1);
        expect(e[0]).toMatchObject({ x: 40, last: 200, d: { text: 'layers of null' } });
    });

    it('replaces an event or a section that is too long by its size, and a section that fails by why', () => {
        const { trail: r } = at();
        r.add('course', 'asked', { all: 'x'.repeat(EVENT_MAX_CHARS) });
        r.section('generator', () => ['y'.repeat(SECTION_MAX_CHARS)]);
        r.section('start', () => { throw new Error('no start'); });
        r.section('fine', () => ({ n: 1 }));
        expect(r.report().events[0]!.d).toMatchObject({ omitted: 'too long' });
        expect(r.sections()).toMatchObject({ generator: { omitted: 'too long' }, start: { failed: 'Error: no start' }, fine: { n: 1 } });
    });

    it('gives the newest events that fit to the next page of the tab', () => {
        const { trail: r } = at();
        for (let i = 0; i < 500; i++) r.add('button', `b${i}`, { in: 'dialog' });
        const s = r.tail(400, 4000);
        expect(s.length).toBeLessThanOrEqual(4000);
        expect(JSON.parse(s).events.at(-1).n).toBe('b499');
    });
});

describe('privacy', () => {
    it('cuts what was typed, e-mail addresses and names of persons out of everything', () => {
        const { trail: r } = at();
        r.typed('nick', 'Wasp');
        r.typed('nick', 'Wasp Nine');
        r.typed('fb-message', 'the drone flies when I type');
        r.add('line', 'rooms.say', { text: 'Hello Wasp Nine! the drone flies when I type', vars: { nick: 'Somebody', n: 2 } });
        r.add('line', 'x', { text: 'we write to some.one+x@example.co.uk soon' });
        r.section('start', () => ({ note: 'Wasp Nine was here' }));
        const all = JSON.stringify([r.report(), r.sections(), r.tail(50, 1e6)]);
        for (const s of ['Wasp', 'the drone flies when I type', 'example.co.uk', 'Somebody']) expect(all).not.toContain(s);
        expect(all).toContain('[typed]');
        expect(all).toContain('[e-mail]');
        expect(all).toContain('"n":2');
    });

    it('cuts a value out that the field held earlier and out of events written before it was typed', () => {
        const { trail: r } = at();
        r.add('line', 'x', { text: 'Course Banshee saved' });
        r.typed('name', 'Banshee');
        r.typed('name', '');
        r.typed('name', 'Kestrel');
        r.add('line', 'x', { text: 'Course Kestrel saved, Kestrels stay' });
        const all = JSON.stringify(r.report());
        expect(all).not.toContain('Banshee');
        expect(all).toContain('Course [typed] saved, Kestrels stay');
    });
});

describe('the report inside the limits of the API', () => {
    const api = readFileSync(new URL('../../../apps/api/server.py', import.meta.url), 'utf8');
    const nginx = readFileSync(new URL('../../../deploy/nginx.conf', import.meta.url), 'utf8');
    const size = async (v: unknown): Promise<{ wire: number; unpacked: number }> => {
        const b = Buffer.from(JSON.stringify(v));
        return { wire: gzipSync(b).length, unpacked: b.length };
    };
    it('stays under what the API and nginx take', () => {
        expect(api).toContain('MAX_UPLOAD = 512 * 1024');
        expect(api).toContain('MAX_INFLATED = 2 * 1024 * 1024');
        expect(nginx).toMatch(/location = \/api\/report \{[^}]*\{[^}]*\}[^}]*client_max_body_size 512k;/);
        expect(d.WIRE_MAX_BYTES + 8 * 1024).toBeLessThan(512 * 1024);
        expect(d.UNPACKED_MAX_BYTES + 8 * 1024).toBeLessThan(2 * 1024 * 1024);
        expect(readFileSync(new URL('../../../apps/fly/src/app/diagnostics.ts', import.meta.url), 'utf8')).toMatch(/DIAG_ITEMS = \[[^\]]*'trail', 'generator'\]/);
    });

    it('sends a full trail of 15 minutes with a flight log and a picture whole', async () => {
        const { trail: r, go } = at();
        r.setPose(() => [Math.random() * 100, 3, Math.random() * 100, 20, 1, 9]);
        for (let i = 0; i < TRAIL_MAX_EVENTS; i++) { go(300); r.add('line', 'course.progress.place', { text: `Generating the course: placing gate ${i % 20}, step 2 of 3`, vars: { gate: i % 20, step: 2 } }); }
        const report = { flightLog: { b64: randomBytes(100_000).toString('base64'), records: 6000 }, trail: r.report(), screenshot: randomBytes(25_000).toString('base64') };
        expect(await d.fitReport(report, size)).toBe(report);
    });

    it('lets the flight log go first, then the oldest steps, until it fits', async () => {
        const { trail: r, go } = at();
        for (let i = 0; i < TRAIL_MAX_EVENTS; i++) { go(100); r.add('line', `n${i}`, { text: randomBytes(600).toString('base64') }); }
        const out = await d.fitReport({ flightLog: { b64: randomBytes(200_000).toString('base64'), records: 9 }, trail: r.report() }, size);
        const s = await size(out);
        expect(s.wire).toBeLessThanOrEqual(d.WIRE_MAX_BYTES);
        expect(out.flightLog).toEqual({ omitted: 'no room in the report', records: 9 });
        const t = out.trail as { events: { n: string }[]; dropped: number };
        expect(t.events.at(-1)!.n).toBe(`n${TRAIL_MAX_EVENTS - 1}`);
        expect(t.events.length + t.dropped).toBe(TRAIL_MAX_EVENTS);
        expect(t.events.length).toBeGreaterThan(100);
    });
});

describe('the reader', () => {
    it('prints a step on one line with its place, and says when a report has no trail', async () => {
        const { readReport, eventLine } = (await import('../scripts/report-read.mjs' as string)) as { readReport: (f: unknown, o?: object) => string; eventLine: (e: unknown) => string };
        const { trail: r, go } = at();
        r.setPose(() => [1, 2, 3, 90, 0, 5]);
        go(61_500);
        r.add('line', 'course.gen.notHere', { text: 'No course fits here', vars: { level: 'pro' } });
        expect(eventLine(r.report().events[0])).toBe('  1:01.5  line    "No course fits here"  [course.gen.notHere level=pro]  @ 1.0 2.0 3.0 heading 90 pitch 0 5 m/s');
        const text = readReport({ id: 'R-1', diagnostics: { trail: r.report(), generator: { tries: 3 } } });
        expect(text).toContain('SECTION generator');
        expect(text).toContain('TIMELINE (1 steps');
        for (const p of [10, 20, 30]) r.add('line', 'course.gen.progressTitle', { text: `Building ${p} %` });
        const folded = readReport({ id: 'R-3', diagnostics: { trail: r.report() } });
        expect(folded).toContain('THE LAST 2 LINES SHOWN');
        expect(folded.split('Building 30 %').length).toBe(3);
        expect(folded.split('Building 10 %').length).toBe(2);
        expect(readReport({ id: 'R-2', diagnostics: { release: { sha: '79a57eff' }, errors: ['16:52:44 console: x'] } })).toContain('NO TRAIL in this report');
    });
});
