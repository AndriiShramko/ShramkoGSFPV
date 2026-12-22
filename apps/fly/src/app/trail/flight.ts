// The flight's part of the trail (app/trail/trail.ts): the scenes, arming, crashes and starts, the pauses, the walls, the
// input in use, the course on screen at each change, and the drone's pose once a second. It is the first feature installed
// (app/features.ts), so it writes an event down before the feature that answers it. The course is read from the page hook
// (course/hook.ts), the one place that knows it whoever made it: a generator, a link, a room, the editor or the server.
import { S } from '@gsfpv/sim-core';
import type { Feature, FlightContext } from '../context';
import { trail } from './trail';
import type { TrailPose } from './trail';

/** how often the course, the walls and the input are looked at; the pose is kept every fourth time */
const LOOK_MS = 250;
const LOOKS_A_POSE = 4;

const DEG = 180 / Math.PI;
const r2 = (v: readonly number[]): number[] => v.map((x) => Math.round(x * 100) / 100);

function poseOf(ctx: FlightContext): TrailPose | null {
    const s = ctx.session.runner?.sim.s;
    if (!s) return null;
    const w = s[S.qw]!, x = s[S.qx]!, y = s[S.qy]!, z = s[S.qz]!;
    // the craft's nose is -z of its frame; heading 0 looks along -z of the scene and grows to the left, as a gate's turn does
    const fx = -2 * (x * z + w * y), fy = -2 * (y * z - w * x), fz = -(1 - 2 * (x * x + y * y));
    return [s[S.px]!, s[S.py]!, s[S.pz]!, Math.atan2(-fx, -fz) * DEG, Math.asin(Math.max(-1, Math.min(1, fy))) * DEG, Math.hypot(s[S.vx]!, s[S.vy]!, s[S.vz]!)];
}

/** The course on screen now: what it is, where it starts and the box its gates stand in (flown frame). */
function courseOf(ctx: FlightContext): Record<string, unknown> | null {
    const c = ctx.hook.course;
    if (!c || !c.track) return null;
    const g = c.gatePoses?.() ?? [];
    const pos = g.map((x) => x.pos);
    const edge = (f: (...v: number[]) => number): number[] => [0, 1, 2].map((i) => Math.round(f(...pos.map((p) => p[i]!)) * 10) / 10);
    return {
        id: c.track.id, version: c.track.version, source: c.source, seed: c.seed, saved: c.saved, on: c.on, gates: c.gates,
        ...(pos.length ? { start: { pos: r2(pos[0]!), quat: g[0]!.quat.map((q) => Math.round(q * 1000) / 1000) }, bounds: [edge(Math.min), edge(Math.max)] } : {})
    };
}

function wallsOf(ctx: FlightContext): Record<string, unknown> {
    const w = ctx.hook.walls;
    return { has: ctx.walls.has(), on: ctx.walls.on(), state: w?.state ?? null, source: w?.source ?? null, voxelM: w?.voxelM ?? null, voxels: ctx.voxels.mode, voxelState: ctx.voxels.state };
}

/** Says a value again only when it changed. */
class Watched {
    private was: string;
    constructor(private readonly read: () => unknown, private readonly say: (v: never) => void, first: unknown) { this.was = JSON.stringify(first ?? null); }
    look(): void {
        const v = this.read();
        const s = JSON.stringify(v ?? null);
        if (s === this.was) return;
        this.was = s;
        this.say(v as never);
    }
}

export const trailFlight: Feature = {
    id: 'trail',
    install(ctx) {
        const pose = (): TrailPose | null => poseOf(ctx);
        trail.setPose(pose);
        const scene = (n: string): void => trail.add('scene', n, {
            id: ctx.scene.id, version: ctx.session.scene?.version, transform: ctx.session.transform, start: r2(ctx.session.spawn), walls: wallsOf(ctx)
        });
        scene('opened');

        // a start is told from the first frame after it: the respawn event comes before the drone stands at its new place
        let started: string | null = null;
        const gate = (): Record<string, unknown> => {
            const at = pose();
            const g = ctx.hook.course?.on ? ctx.hook.course.gatePoses?.()[0]?.pos : undefined;
            return at && g ? { startGate: r2(g), metresFromIt: Math.round(Math.hypot(at[0] - g[0]!, at[1] - g[1]!, at[2] - g[2]!) * 10) / 10 } : {};
        };
        const offs = [
            ctx.events.on('sim', (e) => {
                if (e.type === 'arm') trail.add('fly', 'armed', gate());
                else if (e.type === 'disarm') trail.add('fly', 'disarmed', { reason: e.reason });
                else if (e.type === 'crash') trail.add('fly', 'crash', { speed: Math.round(e.speed * 10) / 10 });
                else if (e.type === 'respawn') started ??= 'respawn';
            }),
            ctx.events.on('frame', () => {
                if (started === null) return;
                const why = started;
                started = null;
                trail.add('fly', 'start', { why, course: ctx.hook.course?.track?.id ?? null, ...gate() });
            }),
            ctx.events.on('life', (l) => { started = l.reason; }),
            ctx.events.on('session', () => scene('switched')),
            ctx.events.on('pause', (p) => trail.add('pause', p.on ? 'paused' : 'flying', { reasons: [...p.reasons] })),
            ctx.events.on('walls', (w) => trail.add('walls', w.on ? 'on' : 'off'))
        ];

        const ask = (): unknown => {
            const q = ctx.hook.course?.request;
            // the splat mass map in it is large and the same for every ask of the scene
            return q ? { ...q, ...('forbid' in q ? { forbid: typeof q.forbid === 'string' ? q.forbid : 'map' } : {}) } : null;
        };
        const watched = [
            new Watched(() => courseOf(ctx), (v: Record<string, unknown> | null) => trail.add('course', v ? 'on screen' : 'none', v ?? undefined), null),
            new Watched(ask, (v: Record<string, unknown> | null) => { if (v) trail.add('course', 'asked', v); }, null),
            new Watched(() => ctx.hook.course?.problem ?? null, (v: string | null) => { if (v) trail.add('course', 'problem', { text: v }); }, null),
            new Watched(() => wallsOf(ctx), (v: Record<string, unknown>) => trail.add('walls', 'state', v), wallsOf(ctx)),
            new Watched(() => ctx.controls.source, (v: string | null) => trail.add('input', 'source', { now: v }), null),
            new Watched(() => ctx.hook.sceneSwitch ?? null, (v: Record<string, unknown> | null) => { if (v) trail.add('scene', `switch.${String(v.state)}`, v); }, null)
        ];
        const look = (): void => { for (const w of watched) w.look(); };
        offs.push(trail.watch(look));
        let looks = 0;
        const timer = setInterval(() => trail.timed(() => {
            look();
            if (looks++ % LOOKS_A_POSE === 0) trail.keepPose(ctx.session.runner.sim.s[S.armed] ? 1 : 0);
        }), LOOK_MS);

        offs.push(trail.section('course', () => ({ now: courseOf(ctx), asked: ask() })));
        return () => {
            clearInterval(timer);
            for (const off of offs) off();
            trail.setPose(null);
        };
    }
};
