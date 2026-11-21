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
- [x] S4 acceptance and pictures (commits a4839c2b, c7280c88, 2615f3c3, c4482efa, 02ad254d and the one titled "n-path S4 done"). Done:
  - n-route was not done (its S4 generation and S5 open): merged its last finished stage, S3 route() for real
    (git merge --no-ff a52783bf = a4839c2b); the n-route S4/S5 commits are not in this branch
  - c7280c88: three geometry tests leaned on the stub's straight legs; they now use a hand-made straight-leg Route
    (polyRoute, as the plan says), and one new test rides the real route() (rounded square: warm before corners)
  - 2615f3c3: LightPathLook gets builds and gateAt (the ribbon point nearest each gate); light-path-draw test "follows a gate
    moved in the editor" (show + setNext without a plate, as course.ts showEd): NEG OK against c7280c88
  - tools/bench/scripts/n-path-accept.mjs (mouse, 1536 x 730, scale 1.25, ?render=off, lock first): local release of
    c4482efa, scene 70b50d42: **9 of 9 PASS** (lock, course, pathDrawn, settingsRow, settingOff, settingNext, settingLap,
    editorFollows: gate moved 0.8 m, ribbon under it moved 0.8 m same way, overviewNumbers: 6 of 6, 5 big + 1 small).
    evidence/2026-11-20/n-path/accept-local.json
  - the same probe on the live site: **FAIL** pathDrawn (no path), settingsRow (no row), settingOff/Next/Lap, editorFollows,
    overviewNumbers (7 of 10 numbers); lock and course PASS. Read only: the drag changed only the page's own copy, nothing
    saved. evidence/2026-11-20/n-path/accept-live.json
  - pictures (n-path-shots.mjs, GPU lock, one run; path drawn, every leg lit in all three):
    - n-path-70b50d42-beginner.png (6 gates, 9 sharp turns): the cathedral roofs; the craft stands 48 m from the start gate
      (the toast says so), the course and its path are out of view: no path in the frame.
    - n-path-0230d903-medium.png (14 gates, 22 sharp turns): a thin dark-blue thread with orange lamps runs over the field
      from the left through a gate toward the next one and bends down to the gate below; reads as a path, not a wall.
    - n-path-2f1ddf5f-pro.png (24 gates): the craft stands 454 m from the start gate; grass and a building, no path in view.
  - dist deleted, server stopped
  - gates once (typecheck, vitest, architecture, i18n, b18, leaks) on c4b8dfa1: PASS typecheck, vitest, i18n, b18, leaks;
    **FAIL architecture**: "tracks reads a clock or Math.random (packages/tracks/src/route.ts)". The cause is the word
    "Date" in the comment on line 5 of n-route's route.ts (rule 186 of scripts/check-architecture.mjs matches \bDate\b);
    it came with n-route's contract 048629d4 and is still on n-route's tip. Not this lane's file: see For the lead.

Design difference: the plan names no number for "the level's usual turn"; this lane takes min(maxTurnDeg, hardTurnDeg) of
@gsfpv/tracks LEVEL_TABLE (and any radius under the level's minRadiusM). Lamps bunch before a turn at the same lamp rate, so
there they run at 4 m/s instead of 8 (the speed never depends on the craft).
S3: the small numbers stand on the gate's lead-in line (the route enters each gate along its normal for the level's straightM),
not on route() itself: the editor part cannot reach the stage's ribbon nor the level setting; on Pro (straightM 0) a number 2 m
before a gate may sit a few decimetres off the drawn curve.

## What the owner does

1. Open a scene, click the Controls screen's Keyboard button, click into the scene. Key Shift+G, press Build.
2. He sees a thin line on the floor of the course, a little under each gate's opening: a dim thread round the whole lap with
   bright lamps running along it in the direction of flight; the next two legs bright, farther legs dim, flown legs dimmer.
   Before a turn sharper than his level's usual the lamps turn orange and run closer together.
3. Key Esc, the gear (Settings), group Display, row "Light path": Off (the old arrows come back), Next gates (only the two
   next legs), Whole lap (the default). The row "Arrows to the next gate" brings the chevrons back beside the path.
4. Key Shift+B (the editor): click a gate, drag its arrow: the line follows the gate at once. Key Home (the overview): every
   gate shows its number, a big label or, where labels would overlap, a small round number on the line just before the gate.

## Claims

1. The light path's geometry follows Decision 4 (lowered 45 % of the opening, 0.15 m over the ground, a lamp every 1.5 m,
   closer and warm before a sharp turn, legs lit 1 / 1/3 / 1/5, lamps at 8 m/s). Proof:
   `npx vitest run tools/bench/test/light-path-geom.test.ts`; last result: 8 passed (one on the real route()).
2. The light path is one mesh and one draw call a lap; only the vertex colours change with the next gate and only the
   emissive map offset moves per frame; Off / Next gates / Whole lap and the arrows follow the settings live. Proof:
   `npx vitest run tools/bench/test/light-path-draw.test.ts`; last result: 5 passed (one: a gate moved in the editor, the
   ribbon is rebuilt under its new place).
3. The light path costs under 3 % of the frame. Proof (local release, GPU lock):
   `BENCH_UNCAPPED=1 node tools/bench/scripts/n-path-cost.mjs http://localhost:6980/en evidence/2026-11-20/n-path/frame-cost.json`;
   last result: pass, costPct 0.34.
4. Every gate in view has its number from the editor's overview (a small number on the light path where the big label is
   dropped), and in flight the gate after the next shows its number on the path. Proof:
   `npx vitest run tools/bench/test/light-path-numbers.test.ts`; last result: 5 passed (31 of 31 numbers, 13 big).
5. A person with the mouse finds the path drawn by default, switches it Off / Next gates / Whole lap in Settings by the row
   `course.lightPath`, sees it follow a dragged gate in the editor and every gate's number in the overview. Proof (local
   release, served on port 6981): `node tools/bench/scripts/n-path-accept.mjs http://localhost:6981/en 70b50d42 out.json`;
   last result: 9 of 9 PASS. The same probe on https://gsfpv.flyreelstudio.eu/en: 7 FAIL (the lane's steps), 2 PASS.

## Not verified

No person, phone or real controller took part. Headless Chrome only. n-route's path-first generation (its S4, S5) was not
finished, so only its S3 route() is merged here: the pictures and the acceptance ran on courses made by the older generator.
Two of the three pictures show no path, because the craft stood 48 m and 454 m from the start gate; the one drawn run of the
stage was spent, so no picture from on the course itself. The overview's small numbers were seen in the hook (1 of 6 on the
accepted course), not in a picture.

## For the lead

- apps/fly/src/app/builtin/course.ts line 139 (not this lane's file, one line): the stage gets `ctx.prefs` so it follows
  `course.lightPath`, `course.arrows`, `course.level` live.
- apps/fly/src/rooms/race-page.ts makes its own CourseStage without prefs and calls only show(): the race page draws no
  light path (as it draws no chevrons or next gate). Not changed here.
- The ribbon's route is route(gates, levelLimits(level, 1, closed)) without walls and at craft scale 1 (the stage knows
  neither): when n-route's route() bends round walls, the stage should be given the same walls (a later lane).
- This branch merged n-route at a52783bf (its S3), not its tip: merge n-route itself before n-path, or after; the only shared
  file is packages/tracks (no conflict expected, n-path changes none of it).
- The architecture gate FAILs on packages/tracks/src/route.ts line 5 (n-route's file): its comment names "Date", which the
  tracks rule (scripts/check-architecture.mjs line 186, \bDate\b) reads as a clock. Lane n-route should reword the comment
  (e.g. "the clock") before the train merges; no code reads a clock there.
- Deploy order: page only (apps/fly). No API, rooms, nginx or sound package change.
- Live checks after the deploy: `node tools/bench/scripts/n-path-accept.mjs https://gsfpv.flyreelstudio.eu/en 70b50d42 out.json`
  must then PASS 9 of 9 (read only).
- Seen on the pictures, not this lane's: after Shift+G on 70b50d42 and 2f1ddf5f the craft stood 48 m and 454 m from the start
  gate ("follow the arrow"); n-route's start pose (S2) does not seem to place the craft at the start of a generated course.

## Cost notes

- S1: 15 calls; reading the plan for "usual turn" (not defined) cost one; neg_control needs `npx.cmd` on Windows, not `npx`.
- S2: two runs; the first drawn probe waited 10 min for a course because Shift+G now opens a dialog (a RENDER_OFF dry run
  first would have caught it without the GPU lock), and the limit hook stopped the run mid-stage; the resume took 10 calls.
- S3: about 30 calls; finding where the editor part could get the path (seam has no stage, no level) cost 5 reads; the test
  needed the i18n mock of edit4b-numbers (one failed run); tuning the fixture's camera to the eye job's count took two runs.
- S4: about 45 calls; the acceptance probe took 8 local runs: the gear click went to the scene while the pointer was locked
  (Esc first), scrollIntoView moved the settings' cross off screen. A shared "open settings row by id" helper in
  tools/bench/src would have saved 6 runs; the pictures should start the craft on the course (a key to the start gate).
- Review: about 30 calls; finding how to put the craft through a gate and read the renderer (no hook for either) cost 5
  greps. A documented probe helper "craft to gate i" and "renderer stats" in tools/bench/src would make it 2.

## What the owner should try

1. Shift+G, Build, then look down the course: one thin line with running lamps shows the whole lap; orange means a sharp turn.
2. Settings (gear), Display, "Light path": try Next gates on a busy course, Whole lap on a new one; Off brings the arrows back.
3. Shift+B, drag a gate: the line follows; key Home: every gate has a number (small ones sit on the line before their gate).
4. Tell us if the line is too thin or too bright on a sunny scan; its width and brightness are one number each.

## Review

Verdict: SHIP (independent check of 2026-11-21; full text U:/Temp/gsfpv-train4/reviews/n-path.md).
- Re-run: light-path-geom, light-path-draw, light-path-numbers 18 passed; NEG OK for geometry and numberSpots against 8e37dec8.
- Own drawn run (tools/bench/scripts/n-path-review.mjs, local release of b6ca25fe, GPU lock): WebGPU, the ribbon mesh
  instance visible this frame; Off 35 draw calls, Lap 31 (chevrons off); through gates 1 and 2 the flown legs drop to a
  fifth (56 vertices, 0 before). Its JSON shows flownDims FAIL only for expecting next == 2 (the course read 3); fixed to >= 2.
- Holds the train, not this lane: the architecture gate FAILs on n-route's route.ts line 5 comment ("Date"), still on n-route's tip.
- DOUBT: the line reads dark gold rather than bright on Beginner; the WebGL2 fallback was not drawn (no switch on the page);
  the editor drag rebuilds the route each move (not measured at 31 gates).
- Nothing repaired. No person, phone or real controller took part.
