# Lane n-path (train 4, t7 plan Part A wish 4, Part B item 6, Part C 1, 2, 6; brief Decision 4 and Decision 6)

Base: t7-base sha=03624451 (U:/Temp/gsfpv-train4/t7-base.txt; merge-base checked). S1 merge of n-route's contract
048629d4: **8e37dec8** (the OLD of every diff and negative control of this lane).

## Status

- [x] S1 the merge and the geometry (commit: the one titled "n-path S1"). Done:
  - merge --no-ff 048629d4 (n-route contract) = 8e37dec8; `pnpm --filter @gsfpv/tracks typecheck`, `pnpm --filter ./apps/fly typecheck` pass
  - apps/fly/src/course/light-path-geom.ts (new, pure): ribbonPath (lowered 0.45 x opening, interpolated along a leg;
    >= 0.15 m over a known ground), routeTurns + turnRule (the level's usual turn = min(maxTurnDeg, hardTurnDeg) of
    LEVEL_TABLE: beginner 35, medium 90, pro 120 degrees, or a radius under minRadiusM; a lap's seam at gate 0 counted),
    warmth from 8 m before a sharp turn (2 m blend), lamp coordinate u (1.5 m, 0.75 m in the warm stretch; a whole number
    round a lap), legLights (next two legs 1, farther 1/3, flown 1/5; mode next: only the two; off: none; -1: all full),
    ribbonMesh (flat strip + thin fin, 4 vertices a point, one index buffer), ribbonColours (rewrites one buffer),
    lampProfile (thread 0.22, head, tail 0.35 of a period), lampOffset / lampHeadU (8 m/s on a straight, by time only)
  - tools/bench/test/light-path-geom.test.ts: 7 tests pass; NEG OK against 8e37dec8
- [x] S2 the draw (commits 17eb03ea, bc25aa84, 3934910e and the one titled "n-path S2: frame cost 0.34 %"). Done:
  - apps/fly/src/course/light-path.ts (new): LightPath.build (route(stageRouteGates(gates), levelLimits(level, 1, closed)) ->
    ribbonPath -> one Mesh, one MeshInstance, entity 'course-light-path'), light() rewrites the vertex colours only,
    tick(dt) moves only emissiveMapOffset (lampOffset of the stage's clock); unlit opaque StandardMaterial with an alpha test
    (an unlit leg has alpha 0), the lamp texture 64x4 RGBA8 from lampProfile, cull none
  - view.ts: CourseStage(renderer, prefs?) reads course.lightPath / course.arrows / course.level live (onChange redraws the
    path and the chevrons, not the gates' paint); setNext -> drawPath (built once a show, again on a lap or level change; the
    editor, plate false, lights every leg) + drawArrows (only when chevronsOn); app 'update' ticks the lamps; hide drops all
  - course.ts line 139: `new CourseStage(ctx.renderer, ctx.prefs)` (one line, see For the lead)
  - tools/bench/test/light-path-draw.test.ts: 4 tests (NullGraphicsDevice, the real stage) pass; NEG OK against 8e37dec8;
    tracks-review, editor3-fixes3, editor3-j1, light-path-geom still pass
  - 3934910e: n-path-cost.mjs presses the gen dialog's Build (Shift+G opens it now), RENDER_OFF=1 dry run;
    light-path-geom.test.ts: an unlit leg has alpha 0 (NEG OK against 54c40289)
  - FRAME COST: **0.34 %** (< 3 %, pass). Local release of bc25aa84, scene 70b50d42 with walls, 6 gates, headless system
    Chrome, BENCH_UNCAPPED=1, GPU lock, one run, 4 rounds off / Whole lap in turns: mean frame 3.213 ms off, 3.224 ms on;
    path drawn with 1 draw call when on, hidden when off. evidence/2026-11-20/n-path/frame-cost.json
  - dist/ deleted after the run (S4 builds again after S3 and the n-route merge)
- [x] S3 every gate's number (commit: the one titled "n-path S3"). Done:
  - light-path-geom.ts approachPoint: the ribbon's point d m before a gate on its lead-in (lowered 45 %, >= 0.15 m over ground)
  - gate-numbers.ts (editor): pathNumberSpots (pure): every gate whose big label numberSpots drops gets a small number
    (20 px, round) on its light path 2 / 1 / 3 / 4 m before it, the first free place, else up to 3 small boxes off it; never
    over a big label, another small one or the editor's bars; pathNumberPoints (flown frame, ground by seam.ray, cached per
    course); the edge arrow counts small numbers as found; hook edit4.b numbers gets `small` and `found`
  - view.ts (flight): afterNext + drawPathNumber: the gate after the next (the next has its plate) shows its number on a small
    plate (0.18 x opening) standing on the ribbon 2 m before it; none in the editor (plate false) or with the path off;
    look.pathNumber
  - tools/bench/test/light-path-numbers.test.ts: 5 tests pass (31-gate figure-eight overview at 1536 x 730: big labels 13 of 31,
    with the path numbers 31 of 31, none overlapping); NEG OK against 8e37dec8; light-path-draw, light-path-geom,
    edit4b-numbers still pass; fly and bench typecheck pass
- [ ] S4 acceptance and pictures (merge n-route first when it is done; n-path-accept.mjs by mouse; live NEG; gates once; delete dist).

Design difference: the plan names no number for "the level's usual turn"; this lane takes min(maxTurnDeg, hardTurnDeg) of
@gsfpv/tracks LEVEL_TABLE (and any radius under the level's minRadiusM). Lamps bunch before a turn at the same lamp rate, so
there they run at 4 m/s instead of 8 (the speed never depends on the craft).
S3: the small numbers stand on the gate's lead-in line (the route enters each gate along its normal for the level's straightM),
not on route() itself: the editor part cannot reach the stage's ribbon nor the level setting; on Pro (straightM 0) a number 2 m
before a gate may sit a few decimetres off the drawn curve.

## What the owner does

(after S2)

## Claims

1. The light path's geometry follows Decision 4 (lowered 45 % of the opening, 0.15 m over the ground, a lamp every 1.5 m,
   closer and warm before a sharp turn, legs lit 1 / 1/3 / 1/5, lamps at 8 m/s). Proof:
   `npx vitest run tools/bench/test/light-path-geom.test.ts`; last result: 7 passed.
2. The light path is one mesh and one draw call a lap; only the vertex colours change with the next gate and only the
   emissive map offset moves per frame; Off / Next gates / Whole lap and the arrows follow the settings live. Proof:
   `npx vitest run tools/bench/test/light-path-draw.test.ts`; last result: 4 passed.
3. The light path costs under 3 % of the frame. Proof (local release, GPU lock):
   `BENCH_UNCAPPED=1 node tools/bench/scripts/n-path-cost.mjs http://localhost:6980/en evidence/2026-11-20/n-path/frame-cost.json`;
   last result: pass, costPct 0.34.
4. Every gate in view has its number from the editor's overview (a small number on the light path where the big label is
   dropped), and in flight the gate after the next shows its number on the path. Proof:
   `npx vitest run tools/bench/test/light-path-numbers.test.ts`; last result: 5 passed (31 of 31 numbers, 13 big).

## Not verified

No person, phone or real controller took part. Until n-route's route() lands, the geometry was tested on the stub route
(straight legs) and on hand-made arcs.

## For the lead

- apps/fly/src/app/builtin/course.ts line 139 (not this lane's file, one line): the stage gets `ctx.prefs` so it follows
  `course.lightPath`, `course.arrows`, `course.level` live.
- apps/fly/src/rooms/race-page.ts makes its own CourseStage without prefs and calls only show(): the race page draws no
  light path (as it draws no chevrons or next gate). Not changed here.
- The ribbon's route is route(gates, levelLimits(level, 1, closed)) without walls and at craft scale 1 (the stage knows
  neither): when n-route's route() bends round walls, the stage should be given the same walls (a later lane).

## Cost notes

- S1: 15 calls; reading the plan for "usual turn" (not defined) cost one; neg_control needs `npx.cmd` on Windows, not `npx`.
- S2: two runs; the first drawn probe waited 10 min for a course because Shift+G now opens a dialog (a RENDER_OFF dry run
  first would have caught it without the GPU lock), and the limit hook stopped the run mid-stage; the resume took 10 calls.
- S3: about 30 calls; finding where the editor part could get the path (seam has no stage, no level) cost 5 reads; the test
  needed the i18n mock of edit4b-numbers (one failed run); tuning the fixture's camera to the eye job's count took two runs.
