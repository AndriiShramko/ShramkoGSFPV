// Review of lane w6-latency: a flight recorded with both delays on replays as flown, and the OSD numbers
// (FlightSession.hud) come from the moment the delayed view shows, not from the live model; the preset labels
// of the four locales carry LINK_PRESETS' own numbers.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { S } from '@gsfpv/sim-core';
import { getLesson } from '../../../packages/sonic-fpv/src';
import { FlightSession } from '../../../apps/fly/src/session';
import type { SessionOptions } from '../../../apps/fly/src/session';
import { replayLivesTrack } from '../../../apps/fly/src/session/replay';
import { LINK_PRESETS } from '../../../apps/fly/src/session/latency';
import { readFileSync } from 'node:fs';
import { lessonWorldOf } from '../../../apps/fly/src/sonic/lesson-world';

/** AETR + arm + mode: armed after 100 ms, a little throttle after 300 ms, roll and yaw from 400 ms */
function sticks(tMs: number): number[] {
    const go = tMs >= 400;
    return [go ? 0.2 * Math.sign(Math.round(tMs / 97) % 2 - 0.5) : 0, 0, tMs < 300 ? -1 : 0.35, go ? 0.5 : 0, tMs < 100 ? -1 : 1, -1, 0, 0];
}

function nullRenderer(): NonNullable<SessionOptions['renderer']> {
    const app = { on() { /* no frames */ }, off() { /* no frames */ } };
    return new Proxy({}, { get: (_t, k) => (k === 'app' ? app : k === 'then' ? undefined : () => undefined) }) as NonNullable<SessionOptions['renderer']>;
}

const open: FlightSession[] = [];

async function fly(lat: { videoMs: number; controlMs: number }, frames: number, clock: { t: number }): Promise<{ ses: FlightSession; truth: Map<number, number[]> }> {
    vi.spyOn(performance, 'now').mockImplementation(() => clock.t);
    const lw = lessonWorldOf(getLesson('walls-hall'))!;
    const ses = await FlightSession.start({} as HTMLCanvasElement, { sceneId: lw.builtin.scene.id, world: lw.builtin, renderer: nullRenderer(), crashOn: false, windSeed: 1 });
    open.push(ses);
    ses.setLatency(lat);
    ses.clock.restart(0);
    const truth = new Map<number, number[]>();
    const r = ses.runner;
    const own = r.onStep;
    r.onStep = (sim) => {
        own?.(sim);
        truth.set(sim.tick, [sim.s[S.px], sim.s[S.py], sim.s[S.pz]]);
    };
    let tIn = 0;
    for (let f = 1; f <= frames; f++) {
        clock.t = (f * 1000) / 60;
        for (; tIn <= clock.t; tIn += 4) ses.input(sticks(tIn), tIn);
        (ses as unknown as { frame(): void }).frame();
    }
    return { ses, truth };
}

describe('lane w6-latency review: recordings and the OSD', () => {
    afterEach(() => {
        for (const s of open.splice(0)) s.dispose();
        vi.restoreAllMocks();
    });

    it('a flight flown with video 30 ms and control 40 ms replays tick for tick as flown', async () => {
        const { ses, truth } = await fly({ videoMs: 30, controlMs: 40 }, 90, { t: 0 });
        const end = ses.runner.sim.tick;
        expect(end).toBeGreaterThan(1000);
        const rep = replayLivesTrack(ses.lives(), ses.wallsSource, end, 1);
        let checked = 0;
        for (let i = 0; i < rep.track.length / 3; i++) {
            const tick = i + 1;
            const t = truth.get(tick);
            if (!t) continue;
            expect([rep.track[i * 3], rep.track[i * 3 + 1], rep.track[i * 3 + 2]]).toEqual(t);
            checked++;
        }
        expect(checked).toBeGreaterThan(1000);
        // the drone moved: the comparison is not of a craft standing still
        const a = truth.get(1)!, b = truth.get(end)!;
        expect(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])).toBeGreaterThan(0.05);
    });

    it('every preset\'s label in the four locales shows the preset\'s own two numbers', () => {
        for (const lang of ['en', 'es', 'pl', 'ru']) {
            const loc = JSON.parse(readFileSync(new URL(`../../../packages/i18n/locales/fly/latency/${lang}.json`, import.meta.url), 'utf8')) as Record<string, string>;
            for (const [id, p] of Object.entries(LINK_PRESETS)) {
                expect(loc[`set.camera.fpvLink.opt.${id}`], `${lang} ${id}`).toContain(`(${p.video.ms} + ${p.control.ms} `);
            }
        }
    });

    it('the OSD time is the delayed view\'s moment: videoMs behind the live model', async () => {
        const clock = { t: 0 };
        const { ses } = await fly({ videoMs: 44, controlMs: 0 }, 75, clock);
        const late = ses.hud();
        ses.setLatency({ videoMs: 0, controlMs: 0 });
        const live = ses.hud();
        expect(live.timeS - late.timeS).toBeGreaterThan(0.042);
        expect(live.timeS - late.timeS).toBeLessThan(0.046);
    });
});
