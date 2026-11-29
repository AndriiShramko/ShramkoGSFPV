// Lane n-route2 S4 (B): where no closed lap of the level fits (a room, an object scan, a small yard) the level's OPEN course
// (plan.ts openTurns and openLayout, laps 1, generator version '6.<letters>.o<variant>') is laid before the walk, so a
// pilot there gets the level's turns, not the walk's (n-route S5a measured 112-157 deg on 39e63ce9, ab5efa0e, d10c5638,
// eb5f51dc). The real-scan proof is gen-quality (d10c5638 and ab5efa0e beginner: open courses of 5-7 gates).
// NEG: on the S3 commit openTurns does not exist and the 5 inch pro course in the scanned room is the walk ('5.*').
import { describe, expect, it } from 'vitest';
import { LEVEL_TABLE, levelLimits, openTurns, planCourse, route, routeGates, routeLayout } from '../src';
import type { CourseLevel, CourseRequest, PlanInput, Vec3 } from '../src';
import { IDENTITY } from './worlds';
import { ROOM_IN, scannedRoom } from './scan-worlds';

const LEVELS: CourseLevel[] = ['beginner', 'medium', 'pro'];
const HEADING_STEP_DEG = 11.25;

describe('n-route2 S4: the open course of each level', () => {
    for (const level of LEVELS)
        it(`${level}: openTurns keeps the open row's gates and every turn within the level; a layout lays at every seed`, () => {
            const T = LEVEL_TABLE[level];
            for (const seed of [1, 2, 3]) {
                let laid = 0;
                for (let v = 0; v < 4; v++) {
                    const t = openTurns(level, seed, v);
                    expect(t.length).toBeGreaterThanOrEqual(T.open.gatesMin);
                    expect(t.length).toBeLessThanOrEqual(T.open.gatesMax);
                    for (const x of t) expect(Math.abs(x) * HEADING_STEP_DEG).toBeLessThanOrEqual(T.maxTurnDeg);
                    const L = routeLayout(level, seed, v, levelLimits(level, 1, true), 1, 1, true);
                    if (!L) continue;
                    laid++;
                    expect(L.open).toBe(true);
                    const r = route(L.gates, levelLimits(level, 1, false));
                    // no leg back: one leg fewer than gates; every leg within the level; the length by the open row (+-30 %)
                    expect(r.legs.length).toBe(L.gates.length - 1);
                    for (const l of r.legs) expect(l.feasible).toBe(true);
                    expect(r.lengthM).toBeGreaterThan(0.7 * T.open.lengthMinM);
                    expect(r.lengthM).toBeLessThan(1.3 * T.open.lengthMaxM);
                }
                expect(laid, `seed ${seed}`).toBeGreaterThan(0);
            }
        });

    it('the 5 inch pro course in a scanned room 10 x 8 x 4 m (no pro lap fits): the open course, not the walk; gate 1 by the pilot', () => {
        const at: Vec3 = [(ROOM_IN[0][0] + ROOM_IN[1][0]) / 2, 1.5, (ROOM_IN[0][2] + ROOM_IN[1][2]) / 2];
        const request: CourseRequest = { seed: 1, level: 'pro', spread: 'compact', anyQuality: false, anchor: at, generation: 3, forbid: 'none' };
        const input: PlanInput = { walls: scannedRoom(), transform: IDENTITY, spawn: at, scene: { id: 'abcdef12', version: 1 }, created: '2026-11-29T00:00:00.000Z', craftRadiusM: 0.18, request, elements: true, density: null };
        const r = planCourse(input);
        expect(r.ok).toBe(true);
        if (!r.ok) return;
        const version = String(r.track.generator?.version);
        expect(version, version).toMatch(/^6\.pc\.o\d+$/);
        expect(r.track.laps).toBe(1);
        expect(r.track.gates.length).toBeGreaterThanOrEqual(LEVEL_TABLE.pro.open.gatesMin);
        const g = r.track.gates[0]!.pos;
        expect(Math.hypot(g[0] - at[0], g[2] - at[2])).toBeLessThanOrEqual(10);
        const legs = route(routeGates(r.track, IDENTITY), levelLimits('pro', 1, false)).legs;
        expect(legs.length).toBe(r.track.gates.length - 1);
    }, 240_000);
});
