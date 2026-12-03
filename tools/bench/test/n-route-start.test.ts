// Lane n-route S2 (t7 plan Decision 6): Session.placeAtStart on a fake session: the pose becomes the spawn (pushed out of
// the walls when it touches one), then the 'start' respawn puts the craft there.
import { describe, expect, it, vi } from 'vitest';
import { analyticCollision } from '../../../packages/collision/src';
import { FlightSession } from '../../../apps/fly/src/session';

/** a wall 1 m thick (x 0..1), 4 m high, in air; voxel 0.1 m */
const wall = () => analyticCollision([-5, -1, -5], [5, 5, 5], 0.1, (x, y) => x >= 0 && x < 1 && y < 4);

function fake(wallsOn: boolean) {
    return { wallsOn, collision: wall(), params: { boundRadius: 0.18 }, spawn: [9, 9, 9, 9] as [number, number, number, number], respawnStart: vi.fn() };
}
const place = (s: ReturnType<typeof fake>, pos: [number, number, number], yawDeg: number): void =>
    (FlightSession.prototype.placeAtStart as (this: unknown, p: { pos: [number, number, number]; yawDeg: number }) => void).call(s, { pos, yawDeg });

describe('n-route S2: Session.placeAtStart', () => {
    it('a free pose becomes the spawn as it is, then the start respawn', () => {
        const s = fake(true);
        place(s, [-3, 2, 0], 90);
        expect(s.spawn).toEqual([-3, 2, 0, 90]);
        expect(s.respawnStart).toHaveBeenCalledTimes(1);
    });

    it('a pose touching the wall is pushed out of it, the yaw kept', () => {
        const s = fake(true);
        place(s, [0.1, 2, 0], -45);
        const [x, y, z, yaw] = s.spawn;
        expect(s.spawn).not.toEqual([0.1, 2, 0, -45]);
        expect(s.collision.querySphere(x, y, z, 0.18, { x: 0, y: 0, z: 0 })).toBe(false);
        expect(Math.hypot(x - 0.1, y - 2, z)).toBeLessThan(3);
        expect(yaw).toBe(-45);
        expect(s.respawnStart).toHaveBeenCalledTimes(1);
    });

    it('walls off: the pose as it is', () => {
        const s = fake(false);
        place(s, [0.4, 2, 0], 10);
        expect(s.spawn).toEqual([0.4, 2, 0, 10]);
    });
});
