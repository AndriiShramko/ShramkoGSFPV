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
- [ ] S2 the draw (in progress). Done (commit "n-path S2: the draw"):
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
  - STOPPED by the limit hook (subscription window 98 %) in the middle of S2. State at the stop:
    - commits 17eb03ea (the draw), bc25aa84 (cost probe). UNCOMMITTED, to commit first next run: n-path-cost.mjs (Shift+G
      now opens the gen dialog: the probe clicks [data-action=gen-build]; RENDER_OFF=1 dry run), light-path-geom.test.ts
      (alpha 0 on an unlit leg; passes, NEG OK against 54c40289), evidence/2026-11-20/n-path/frame-cost.json (if written)
    - a release of bc25aa84 is in dist/ (walls copied); a server may still run on port 6980 (serve-csp.mjs): kill it
    - first drawn run failed (the probe waited for the course without pressing the dialog's Build: 10 min); a RENDER_OFF dry
      run passed (off: hidden; lap: drawn, 1 draw call, 8 of 8 legs lit; U:/Temp/gsfpv-train4/n-path/cost-dry.json)
    - the measured run (BENCH_UNCAPPED=1, GPU lock) was started in the background; read
      evidence/2026-11-20/n-path/frame-cost.json: costPct is the number for this Status (< 3 % passes). If the file still
      shows the old timeout error, the run did not finish: run it once more under the GPU lock.
  - Left: commit the above, the frame-cost number here, Cost notes line, then LANE-STAGE-DONE S2
- [ ] S3 every gate's number: a small number on the path (pointBefore) where numberSpots drops a big label; 31 gates: 31 numbers + NEG.
- [ ] S4 acceptance and pictures (merge n-route first when it is done; n-path-accept.mjs by mouse; live NEG; gates once; delete dist).

Design difference: the plan names no number for "the level's usual turn"; this lane takes min(maxTurnDeg, hardTurnDeg) of
@gsfpv/tracks LEVEL_TABLE (and any radius under the level's minRadiusM). Lamps bunch before a turn at the same lamp rate, so
there they run at 4 m/s instead of 8 (the speed never depends on the craft).

## What the owner does

(after S2)

## Claims

1. The light path's geometry follows Decision 4 (lowered 45 % of the opening, 0.15 m over the ground, a lamp every 1.5 m,
   closer and warm before a sharp turn, legs lit 1 / 1/3 / 1/5, lamps at 8 m/s). Proof:
   `npx vitest run tools/bench/test/light-path-geom.test.ts`; last result: 7 passed.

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
