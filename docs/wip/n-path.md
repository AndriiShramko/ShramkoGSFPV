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
- [ ] S2 the draw: light-path.ts (one mesh, one draw call a lap, additive emissive, lamp texture from lampProfile,
  emissiveMap offset = lampOffset(t) per frame; vertex colours rewritten by setNext only); view.ts show/setNext/hide call it;
  chevrons only when `course.arrows` or lightPath off; settings Off / Next gates / Whole lap live; frame cost < 3 %.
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

(none yet)

## Cost notes

- S1: 15 calls; reading the plan for "usual turn" (not defined) cost one; neg_control needs `npx.cmd` on Windows, not `npx`.
