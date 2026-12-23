// Lane m94-save, repair 3 (the fourth review of m92-start, finding 1): after a crash of the editor's test flight on a page with
// long frames the drone lay upside down on its start's place, and the next test flight began that way. The real FlightSession,
// StartLog and modeStep, as course.ts editFrame runs them. NEG: with a9beefc0's start-log.ts the flights begin at 180 degrees.
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { MODE_CHANNEL, S } from '../../../packages/sim-core/src';
import { getLesson } from '../../../packages/sonic-fpv/src';
import { FlightSession } from '../../../apps/fly/src/session';
import type { SessionOptions } from '../../../apps/fly/src/session';
import { lessonWorldOf } from '../../../apps/fly/src/sonic/lesson-world';
import { modeStep } from '../../../apps/fly/src/course/editor/fly-mode';
import type { EditMode } from '../../../apps/fly/src/course/editor/fly-mode';
import { StartLog } from '../../../apps/fly/src/course/start-log';
import type { CourseStart } from '../../../apps/fly/src/course/start-log';

const START: CourseStart = { gate: { pos: [0, 2, -11.5] }, pose: { pos: [0, 2, -10], yawDeg: 0 }, shortened: null };
const app = { on() { /* none */ }, off() { /* none */ } };
const renderer = new Proxy({}, { get: (_t, k) => (k === 'app' ? app : k === 'then' ? undefined : () => undefined) }) as NonNullable<SessionOptions['renderer']>;

const cases = [[0, 0], [1, 1], [-1, 1], [1, 0], [0, 1]].flatMap(([r, p]) => [34, 100, 300].map((fr) => [r!, p!, fr] as const));
it.each(cases)('a test flight after a crash begins upright: sticks %d %d, frames of %d ms', async (r, p, FR) => {
    const heldMs = 300;
    const lw = lessonWorldOf(getLesson('corridor'))!;
    const ses = await FlightSession.start({} as HTMLCanvasElement, { sceneId: lw.builtin.scene.id, world: lw.builtin, renderer, crashOn: false, windSeed: 5 });
    const log = new StartLog(), lives: string[] = [];
    ses.onLife = (l) => { lives.push(String((l as { header: { life: { reason: string } } }).header.life.reason)); };
    let t = 0, sw = -1, mode: EditMode = 'edit', hold = false, sticks: [number, number] = [0, 0];
    const drone = (): number[] => [ses.sim.s[S.px]!, ses.sim.s[S.py]!, ses.sim.s[S.pz]!];
    const what = { course: 'c', source: 'server' as const, from: 'editor' as const };
    const run = (ms: number): void => {
        for (let i = 0; i < ms; i += 2) {
            if (t % 10 === 0) ses.runner.enqueue({ tUs: t * 1000, ch: [sticks[0], sticks[1], -1, 0, sw, MODE_CHANNEL.acro, 0, 0] });
            t += 2;
            ses.runner.advanceTo(t * 1000);
            if (t % FR !== 0) continue;
            // course.ts editFrame, its start part
            const st = modeStep(mode, ses.sim.armed, ses.sim.crashed, hold);
            hold = st.hold;
            if (st.respawn) ses.respawnStart();
            if (st.change === 'to-fly') { mode = 'fly'; log.begin(ses, START, { ...what, drone: drone() }); }
            else if (mode === 'edit' && st.change === null && ses.sim.armed) { sw = -1; log.wait(ses, START, drone()); }
            else if (st.change === 'to-edit') mode = 'edit';
        }
    };
    const pose = (): { offDeg: number; upY: number; offM: number } => {
        const q = ses.sim.s, [w, x, y, z] = [q[6]!, q[7]!, q[8]!, q[9]!];
        const n = [-2 * (x * z + w * y), -(1 - 2 * (x * x + y * y))], f = Math.hypot(n[0]!, n[1]!) || 1;
        return { offDeg: Math.round((Math.acos(Math.max(-1, Math.min(1, -n[1]! / f))) * 180) / Math.PI), upY: Math.round((1 - 2 * (x * x + z * z)) * 100) / 100, offM: Math.round(Math.hypot(...drone().map((v, k) => v - START.pose.pos[k]!)) * 100) / 100 };
    };
    log.wait(ses, START, drone());
    run(1000); sw = 1; run(1000);
    expect(mode).toBe('fly');
    lives.length = 0;
    sticks = [r, p];
    ses.sim.s[S.crashed] = 1; ses.sim.s[S.armed] = 0;
    run(heldMs); sticks = [0, 0];
    run(1000 - heldMs); 
    sw = 1; run(48 + 2 * FR); const next1 = { mode, ...pose() };
    // the same again, the pilot waiting 6 s before he starts the next flight
    sw = -1; run(100); run(6000); sw = 1; run(48 + 2 * FR);
    const next6 = { mode, ...pose() };
    for (const p6 of [next1, next6]) {
        expect(p6.mode).toBe('fly');
        expect(p6.upY).toBeGreaterThan(0.95);
        expect(p6.offDeg).toBeLessThanOrEqual(10);
        expect(p6.offM).toBeLessThanOrEqual(1);
    }
    ses.dispose();
});

it('Fly pressed before the frame that sees the crashed drone disarmed begins the flight: the press lifts the hold', () => {
    const crash = modeStep('fly', true, true, false);
    expect(crash).toMatchObject({ change: 'to-edit', hold: true, respawn: true });
    // the respawn keeps the arm: with the hold the next frame stays in the edit view, and the editor stops the motors there
    expect(modeStep('edit', true, false, crash.hold).change).toBeNull();
    // the press (course.ts testFlight) lifts it, also when the drone still lies crashed at the press
    expect(modeStep('edit', true, false, false).change).toBe('to-fly');
    const lying = modeStep('edit', true, true, false);
    expect(lying).toMatchObject({ hold: false, respawn: true });
    expect(modeStep('edit', true, false, lying.hold).change).toBe('to-fly');
    const course = readFileSync(new URL('../../../apps/fly/src/app/builtin/course.ts', import.meta.url), 'utf8');
    expect(course.slice(course.indexOf('const testFlight = ')).slice(0, 1400)).toMatch(/if \(on\) crashHold = false;\s+setKeyboardArm\(on\);/);
});
