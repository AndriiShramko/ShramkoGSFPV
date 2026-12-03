# Lane n-route2 (train 5, car 9): the route-first course on the repaired generator, with the light path

History: docs/wip/n-route.md (the old lane n-route, 12 runs, stopped in S5b). Brief: C:/dev/.gsfpv-lanes/designs/t7-brief.md
items 3 and 4; design t7-plan.md section 1 and Part C 1, 2, 6, 7; diagnosis w1-diag.md. Measure: docs/gen-quality.md.

## Status

- [x] S1 THE MERGE (merge commit c5f17990): `git merge --no-ff w1-forbid` onto n-route (branch n-route2 made from n-route a4e508b9). Lockfile
      changed: `pnpm install --frozen-lockfile` ran; `node --import tsx scripts/gen-catalog.ts` everything up to date.
      Typecheck of @gsfpv/tracks, @gsfpv/prefs, fly and tools/bench: 0 errors. `npx vitest run packages/tracks
      packages/prefs`: 55 files, 589 tests, 2 failed after the merge (both n-route's own expectations, fixed below), then
      green. One line a conflict:
  - packages/tracks/src/request.ts: the incoming request (anchor, forbid, CourseAsk, adds) and link forms win;
    `generation` joins them; REQUEST_RE takes `g([23])` with the incoming anchor and map mark, so a g3 link carries both
    through the same codec (requestOf at group 2; a g3 link's Add here parts are path first too); REQUEST_DEFAULTS is the
    incoming CourseAsk plus n-route's `generation: ROUTE_GENERATION` (the page builds its request field by field: S3).
  - packages/tracks/src/index.ts: both exports (route, extend).
  - packages/tracks/src/plan.ts imports: the union. The end of planCourse: the incoming Add here link and forbid-named id;
    a new course still goes through startOnStraight, a joined one keeps the kept course's start; start falls back to the
    anchor, not a.core.
  - apps/fly/src/app/builtin/course.ts imports: the incoming line plus `courseStartPose`.
  - tools/bench/src/gen4-place-audit.ts: the incoming job-runner audit wins whole; n-route's route measures
    (measureRoute, routeRules, routeView) moved unchanged to tools/bench/src/route-measure.ts for gen-quality (S3). The
    audit's old `--levels` route mode is gone (gen-quality is the measure now).
  - Fitted without a conflict marker (compile): layByRoute / routeOverScan take a RouteGround {anchor, filter}
    (plan.ts routeGround: anchorOf and the first filter of the share ladder; planCourse passes its own); zoneBox, zoneAt,
    startsOf and the centres' order use the anchor; the route block is skipped for Add here (S2 decides); filterFor,
    forbidShares, allowedOf moved out of planCourse unchanged. Four route tests got `anchor: null` (an old request), one
    `adds: []`.
- [x] S2 THE ANCHOR AND THE SCORE (commit 8aa38c0d; tracks + prefs suites 55 other files green, route-anchor 45/45). plan.ts layByRoute: a request
      laid by the splat mass map or by none (`filter.by !== 'rough'`, every request the page builds) is `anchored`: its
      laps are grown from the ANCHOR_CELLS zone cells nearest the anchor (one gate of the layout on such a cell, every
      gate, 16 yaws; cells within ANCHOR_GATE_M 10 m), scored only by the distance of the nearest gate to the anchor, the
      largest size of the ladder that holds one wins; only when no size does, the old centres over the zone by the same
      distance. Gate 1 = the gate nearest the anchor (placedTrack). No roughness share, no START_READY_SCORE, no wall
      within reach, no structure size steps for these; tiers [0, 2] only (1 and 3 equal them without the roughness
      filter). Allowed tiles: zoneAt's mass filter holds at every tier (w1-forbid), so placeScore's `zone(q)` keeps every
      gate on one. An old link (no marker: the roughness filter, with or without an anchor) is untouched: pinned hashes.
      Here = compact from the anchor; Whole scan = the wide ladder, still grown from the anchor; Add here = the kept gates
      stay and the walk joins the part (as the dialog does for the walk; a g3 link's add parts are generation 3 in the
      codec). Tests: packages/tracks/test/route-anchor.test.ts (45). Notes:
  - code vs design: zoneAt's object kind rule still measures from `a.core` (the object's own place, the walk's rule too:
    'a course round the skull, not round the pilot'); every start, compact zone and box of the route is the anchor's.
  - per opening the 'near' pass comes before the 'all' pass, but a far lap at the level's opening wins over a near lap at a
    smaller one (the openings are the outer loop: two free spaces per opening would double the time). Measure in S3.
  - LEFT FOR S3: the route block runs to the plan's own deadline; a scan where it uses all of it leaves the walk no time
    (a refusal). The route needs its own slice of the deadline (as shareStepAt gives the share steps).
- [x] S3 THE PAGE ASKS FOR THE ROUTE (run 1: commits 5ad01d53, 1808b439, 1326ced4, 624818f7; tracks + prefs 56 files,
      636 tests green; run 3: 4f40363e, 40050422, the ledger commit after 94891338; tracks 40 files 384 tests green).
      `gen-quality --set quick` (ledger on, run q6 on 94891338, 13.9 min, exit 1): eb5f51dc PASS 0 breaks (every course
      laid by the route, routeShare 1; median gate 1 to the spawn 0.47 m, to the good anchor 4.33 m, Add here 5.67 m;
      slowest plan 29 s, was 8 s: Add here now looks on for a gate by the pilot); 887f27aa 6 breaks, all the named
      Add here no-join refusals below (spawn 0.4 m, good 0.37 m, poor share 0). Done:
  - the page asks generation 3: `courseAsk` (request.ts) builds the dialog's request and `remembered()`; REQUEST_DEFAULTS.level
    = beginner = the setting course.level's default (one value; test in tools/bench/test/generate-dialog.test.ts);
  - the route block has its own deadline slice (plan.ts ROUTE_SHARE 0.5, routeStepAt) so the walk fallback keeps time;
  - gen-quality plans with generation 3 (`--generation 2` for the walk alone) and judges every course but Add here and the
    old generator by its level's numbers (route-measure.ts levelChecks: level.turn, radius, gates, start, lap, climb; whys
    in thresholds.json levelRules); table columns laidBy, maxTurnDeg, minRadiusM, lapM, startM; routeShare per scan;
  - Add here over a route course: joinCourses refused every splice (the kept route's straight leg in lies up to 39 deg off
    a gate's axis, the walk's 35 deg rule); joinHolds keeps a kept gate or leg the splice did not change to what the kept
    course was accepted with (add-here.test.ts medium + pro, NEG OK vs 1808b439);
  - an anchored route tries a lap by the anchor at every opening before a far lap at any (the S2 note measured: Tunis gate 1
    20-36 m out, eb5f51dc beginner wide 66 m).
  - gen-quality --set quick (run q4 on 624818f7, --no-ledger, 13.7 min): every spawn and good course of both scans is
    laid by the route and passes every threshold, the six level rules included (routeShare 1). 8 breaks left, all Add here.
  - S3 run 3 (commits 4f40363e, 40050422): item 2 FIXED: Add here's ladder ranks a joined course with a new gate within
    ANCHOR_GATE_M of the anchor over one without (plan.ts `outranks`, `nearAnchor`; a new course is unchanged); eb5f51dc
    Add here beginner 11.94 -> 9.11 m, `gen-quality --set quick --scans eb5f51dc --anchors add --no-ledger`: 0 breaks.
    Item 4: the ROUTE_SHARE test is done (route-share.test.ts, NEG OK vs 90cbc0c8); the near-first test is NOT done: a
    walled yard 30 m and then 10 m wide beside a field still holds a lap at the level's opening (the size ladder shrinks
    within an opening), so old and new lay the same; the case needs a passage narrower than the level's gate room (Tunis).
    The near-first change stands on gen-quality's numbers only (Tunis gate 1 20-36 m -> by the anchor). Item 1 NAMED (b),
    not fixed: Add here 47 m from the kept course behind the medina's houses has no straight free splice leg, and growing
    the part from the kept gate (a) would lay it by the kept course, not where the pilot is (the owner's 'generate where
    I am'). The page then says course.addNone ('No new gates join the course here. Fly nearer to the course ... Or choose
    Here for a new course'): a way on, not a dead end. These 6 rows stay gen-quality breaks (no threshold softened); the
    same refusals stood on the w1-forbid base (its review: 'the breaks are Add here no-join'). For S4 D: say it in
    docs/course-levels.md.
  - S3 run 2: item 3 done (commit 68c3f81a); item 1 diagnosed, not fixed. LEFT FOR S3 RUN 3 (exact):
    1. 887f27aa (Tunis) Add here at the good anchor refuses (no-join). DIAGNOSED (run 2, temporary prints in joinCourses,
       `gen-quality --set quick --scans 887f27aa --anchors add --no-ledger`, beginner compact, 119 s, log
       U:/Temp/gsfpv-train4/n-route2/dbg2.log): the kept lap (12 gates) now stands by the spawn; the walk at the good anchor
       47 m out lays parts of 1-8 gates (144 of 1, 116 of 2, 123 of 8); every pair is within MAX_LEG_M (nearest kept/new
       gates 31-47 m apart) but NOT ONE splice passes the sweep (11880 'swept' rejections, 0 joinHolds failures): every
       straight line between the two rings runs through the medina's houses. Not the exit turns, not the cap. Before the
       near-first change the kept lap stood 20-36 m out, by chance toward the good anchor. Fix to try (cheapest first):
       (a) when no splice of the part sweeps free, lay the part again grown from the kept gate nearest the anchor (the
       walk's own legs are swept, so its first and last legs join gate i), keeping one new gate within 10 m of the anchor
       (gen-quality's gate1ToAnchorM); (b) else name it in Status and in docs/course-levels.md: Add here behind houses
       from the kept course answers no-join, and say what the page offers then (check the no-join words lead on: Here).
       Test with NEG: a world of two yards split by a wall row (the kept lap in one, the anchor in the other).
    2. eb5f51dc Add here beginner (compact and wide): the new gate nearest the anchor 11.94 m out (limit 10).
    3. DONE (run 2): the editor holds a route course to its route: editor.ts routeAccepted (wallsCheck's last step): a
       'gate-direction' or 'leg-wall' of a route course (route.ts isRouteCourse) stands only where the route's own leg is
       not flyable at the course's level for the flight's craft (route.ts routeFlyable: route() on the walls by
       courseRouteLimits; courseLevelOf now also reads a route course's version letter). The page passes the craft
       (course.ts craftOf: CheckQueue, checkOnPage, saveCheck; CheckMsg.craftRadiusM). Test route-editor.test.ts 4/4,
       NEG OK vs 414d8ce6.
    4. Tests with NEG: the near-first change (a world where the level's opening fits only far and a smaller one by the
       anchor; NEG vs 1326ced4) and ROUTE_SHARE (a route block that runs to its slice still leaves the walk time).
    5. Then `gen-quality --set quick` once more (ledger on) and commit the ledger line; S3 done.
- [x] S4 THE LEFT LIST (B open course of the level; C ab5efa0e enlarged; D docs/course-levels.md; gen-quality --set full)
      Done in run 3: D written (commit 3ef950db, the measured table and the breaks added in the ledger commit); C stated
      there (judged at x1); `gen-quality --set full` ONCE with the ledger (run f1 on 7f1f5d9b, 23.7 min, 6 scans, exit 1):
      49 breaks, NOT ONE a level rule; every spawn, good and poor course at the three levels laid by the route (routeShare
      1 on every scan, 180 courses); the base w1-forbid 7a691131 had 72 on the same scans, no scan worse (70b50d42 18->12,
      39e63ce9 4->4, eb5f51dc 6->0 PASS, 887f27aa 16->8, 2f1ddf5f 12->12, 7a475d38 16->13). Each break is named with its
      scan, number and cause in docs/course-levels.md 'Measured' (no threshold softened); the ones not diagnosed say so.
  - S4 run 1: B DONE (this commit). route.ts LevelTarget.open (OpenTarget: beginner 5-7 gates 60-120 m, the brief's own
    row; medium 6-8, 60-160 m; pro 8-12, 80-250 m, ESTIMATE); plan.ts openTurns (beginner soft S, medium slalom, pro Z of
    two hairpins), openLayout, routeLayout(..., open), layByRoute(..., open): compact sizes, grown from gate 1 only, laps 1,
    version '6.<letters>.o<v>'; planCourse lays it after every closed lap (and routeOverScan) failed, before the walk; the
    closed laps stop at ROUTE_SHARE - OPEN_SHARE (0.4) of the plan's time, the open course runs to ROUTE_SHARE (0.5).
    gen-quality: route-measure.ts RouteMeasure.closed, levelChecks judges an open course by the open row (thresholds.json
    gates and lap whys say so). Test route-open.test.ts 4/4, NEG OK vs c900332a; tracks 42 files 389 tests green.
    Measured (`--set full --scans X --anchors spawn --no-map --no-ledger`, before the open row in gen-quality): 39e63ce9
    every level a closed lap (shrunk: beginner lap 9.5 m R0.5 for the whoop), 0 breaks: the walk no longer comes there;
    d10c5638 and ab5efa0e beginner (all 6 each): the open course, 5-7 gates, max turn 33.75 deg (the walk is gone there
    too); their only level break was `level.gates` by the closed row (fixed by the open row). set.json got anchors for
    d10c5638 and ab5efa0e on that run (gen-quality's rule: kept, committed; they are in no set).
    Known: in the 10 x 8 x 4 m unit room the 5 inch beginner still gets the walk (5.bc.s4, 5 gates): neither a lap nor the
    open S fits (clearance 2 m against a 4 m ceiling above TINY_SCALE). Name it in D.
  - S4 run 2 (commit 9fc259a2): `--report-only` cannot rejudge the o2 rows (they hold no `closed`: measured before the
    open row), so d10c5638 and ab5efa0e were planned again WITH the map at spawn, good and poor (o3, 4.6 min): d10c5638
    every course a route course; ab5efa0e 43 breaks: the good and poor beginner and most medium and pro courses were the
    walk (157 deg turns for a beginner). Cause (debug child run, dbg3.log): at the map's first step (share 1) neither a
    lap nor the open course fits by those anchors; the walk lays 5 gates at share 1; the open course at share 0.5 lays 7.
    FIX: plan.ts, after the open course at share 1, the open course at the map's looser steps (never the last, 'no map'),
    each with its own anchor, before the walk. Test route-open.test.ts 'first step allows only a strip' (5/5), NEG OK vs
    af94fd35 (the walk '5.pc.e2' there). Rerun o4 (`--set full --scans d10c5638,ab5efa0e --anchors spawn,good,poor
    --no-ledger`, 4.9 min): ab5efa0e every one of 30 courses laid by the route, every level rule held; 6 breaks left:
    - ab5efa0e spawn medium seed 3 (compact and wide) poorShare 0.14: the open course laid at share 0.5 (debug run) put 1
      of 7 gates on a judge-poor tile (min rank 0.17, poorRank 0.2). NEW with this fix (it was the walk at share 1, 112
      deg turns against medium's 90).
    - d10c5638 good anchor beginner and medium gate1ToAnchorM 10.58 and 10.52 m (limit 10): stood the same before the
      fix (o3); the housefly scan's good anchor is 17.49 m from the spawn.
  - C (measured, to be written in D): gen-quality plans every scan at Scene size x1, and x1 IS the size the page starts
    ab5efa0e at: no owner default in the repository (apps/fly/public/showcase.json has no entry for it; fix3a: 'no
    catalogue entry has one', the live admin is not read by rule); the scan's unit is about 1 cm of the real 6 cm plot, so
    x1 is already about x100 the real plants; a larger size is the pilot's Scene size (keys [ ]), whose planning is held by
    packages/tracks/test/scaled-scan.test.ts (x15, x20). Exception stated: judged at x1, not enlarged further.
  - S4 run 3: items 1 and 2 NAMED, no code change:
    - item 1 (a) tried and reverted: the open course at a looser step tried first the placements with fewest gates off
      the map's first step (RouteGround.prefer); `--set full --scans ab5efa0e --anchors spawn --no-ledger` (o5, 2 min):
      the same 2 breaks (medium seed 3 compact and wide, 1 of 7 gates at rank 0.17). No placement that holds lies wholly
      on the first step's tiles; a change that changes nothing is not kept. (b): 1 gate of 7 on a poor tile of the plant
      tray, against the walk's 112 deg turns that a medium pilot got there before.
    - item 2 (debug child run dbg4, temporary prints, reverted): by the housefly's good anchor the 4 nearest gate cells lie
      4.3-4.8 m out (the 10 m ring is not the cause), but no lap grown from them scores at any opening or size (the fly's
      body); only the far pass at the smallest opening (0.61 m) holds a lap, a ring 10.5-13 m round the anchor. Gate 1
      10.58 m (beginner) and 10.52 m (medium) against the 10 m limit: the scan's shape, named.
  - LEFT FOR S4 RUN 3 (exact, as it was at the start of run 3):
    1. ab5efa0e spawn medium seed 3 poorShare: cheapest first: (a) the open course at a looser step scores a placement by
       the anchor distance AND, first, by its gates on tiles the map's first step allows (layByRoute anchored score, only
       for si > 0); rerun `--scans ab5efa0e --anchors spawn --no-ledger` (2.5 min); (b) else name it (1 gate at rank
       0.17 against the walk's 112 deg turns at medium).
    2. d10c5638 good gate1ToAnchorM 10.5 m: one debug child run (jobs file filter as in dbg3: key good-beginner-compact-1)
       printing the nearest gate per lap tried; fix if the 10 m cell ring is the cause, else name it.
    3. D: docs/course-levels.md (the level table and its open row; shrinking: shrunkLimits, TINY_SCALE; compact vs whole
       scan: notSmallerThan, WIDE_SPAN; the map's steps for the open course; C's text above; the measured table from the
       full run; where the walk still comes: the 5 inch beginner in a 10 m room, Add here behind houses 887f27aa no-join).
    4. `gen-quality --set full` ONCE (ledger on, 5 scans, about 25-40 min: run_in_background, then one blocking wait),
       exit 0 the goal; name each break; commit the ledger lines; S4 done.
- [x] S5 THE LIGHT PATH AND THE ACCEPTANCE (merge e8f9e12c: `git merge --no-ff n-path`, no conflict, its 18 tests and the
      fly typecheck green; seam 892f3b6c; probe 8f274799; architecture 9df22328; acceptance 29aabbbe; gates in the Status commit).
  - THE SEAM: the stage is given the shown course (view.ts show(..., course: PathCourse); course.ts passes the track, the
    craft's bound radius and the scan's walls in the flight and in the editor); light-path.ts pathRouteOf draws
    route(gates, courseRouteLimits(track, courseLevelOf(track, course.level), craftScaleOf(craft)), walls): the line
    gen-quality's measureRoute judged. A generated course keeps its own level (the setting is the NEXT course's level); a
    course with no level of its own follows course.level live. The look gives level, limitRadiusM, maxTurnDeg, feasible,
    walls. Test tools/bench/test/light-path-route.test.ts 2/2, NEG OK against the n-path merge (light-path.ts, view.ts).
  - Code vs n-path's note: the architecture gate failed on route.ts's comment word and (new) on plan.ts Math.hypot in
    Add here's nearAnchor (my S3 code): both fixed (9df22328, Math.sqrt; add-here 15/15 green), the rule passes.
  - THE THREE SETTINGS, each seen: course.level (status planned: no settings row; chosen in the Shift+G dialog, one value
    with it) changes the course laid: probe steps 2 and 3 (beginner 33.75 deg turns, pro 180 deg hairpins); course.lightPath
    (Settings, Display: Off / Next gates / Whole lap) hides the ribbon, lights two legs or all (n-path's mouse probe 9/9
    and light-path-draw.test.ts); course.arrows (Settings, Display) draws the chevrons with the ribbon on
    (light-path-draw.test.ts). None is taken out.
  - THE ACCEPTANCE (tools/bench/scripts/n-route2-accept.mjs, mouse, 1536x730 at 1.25, pointer lock first, release build of
    9df22328 served on 7701, ?render=off but the drawn run): eb5f51dc 5/5 PASS (twice, once drawn), street scan 887f27aa
    (Tunis medina) 4/4 PASS (no poor-edge step: no field coordinates there). Measured on eb5f51dc: beginner 12 gates,
    gate 1 by the pilot, the craft 2.56 m before gate 1 facing it, path largest turn 33.75 deg, every leg flyable, off the
    walls; pro 14-15 gates, largest turn 180 deg, craft 1.5 m before gate 1; link g3.*.pc.*.m2 in a fresh context: the same
    gates and the same route; drone held in the dark field (rank 0): 11-13 gates, none on a poor tile (least rank 0.81).
    LIVE (the negative control, eb5f51dc, read only, 2 non-GET requests none): FAIL beginner, pro and link (generation
    absent, g2 links, no route level on the path, pro's craft 94 deg off gate 1); PASS lock and poor edge (w1-forbid is
    already live). Evidence evidence/2026-11-19/n-route2/accept-*.json.
  - Pictures (U:/Temp/gsfpv-train4/shots/n-route2-*.png, two drawn commands: the first's nose-down hold showed the
    horizon, so the picture from above is the editor's own overview): beginner-eye: the craft before the checkered
    START / FINISH gate, the orange ribbon running through it and bending gently on through gates 2 to 4 in the courtyard;
    beginner-top: 11 gates in one wide gentle loop round the pilot's place in the scanned courtyard, the ribbon through
    them in order (a different seed from the eye picture); pro-top: 15 gates packed by the start with hairpins and a long
    leg out to a hairpin at gates 9 to 11 on the lawn, visibly harder; pro-eye: gate 1 straight ahead, the ribbon turning
    hard left right after it. Seen, not this lane's: the guide line 'Gates: N. You are at the start gate' and the banner
    'Fly through START to start the clock' lie over the START / FINISH sign (owner's rule: nothing over another thing).
  - Gates (once, on the staged tree of this commit): `gates.py --only typecheck,vitest,architecture,i18n,b18,leaks,catalog`:
    all 7 PASS (typecheck 40 s, vitest 157 s with tools/bench/test/a6-reference.test.ts's hash, architecture, i18n,
    catalog, b18, leaks; logs U:/Temp/gsfpv-gates-20261129-041158). dist removed; the tree is clean after this commit.

## What the owner does

1. Open the simulator on the scan eb5f51dc (or any street scan); on the Controls screen click Keyboard; click into the
   scene (the mouse is captured).
2. Key Shift+G: the window 'Generate a course' opens. Click Beginner, click Here, click Build. You see: about 12 gates
   round the place you stand, on the well scanned part; the drone stands a few metres before the checkered START / FINISH
   gate, facing it; an orange ribbon of light runs from it through every gate in order, in gentle turns only.
3. Key Shift+G again, click Pro, Here, Build: a new course of 13-16 gates by you, with hairpins (the ribbon turns right
   round), short straights; the drone again stands just before gate 1.
4. Key Esc, click Share: the address has a course part starting with g3. Open it in a private window: the same course,
   the same ribbon.
5. Fly far out to a blurry, badly scanned edge, key Shift+G, Here, Build: the gates come on the nearest well scanned
   ground, none on the blur.
6. The settings (the gear, Display): 'Light path' Off hides the ribbon and brings the arrows back, 'To the next gate'
   lights only the next two legs, 'Whole lap' all; 'Arrows to the next gate' on draws the arrows with the ribbon too. The level you clicked in step 2 or
   3 is remembered for the next Shift+G.

## Claims

1. A route course asked with the map or without one (every request the page builds) starts by the pilot: gate 1 within
   10 m of the anchor and the gate nearest it, at every level, Here and Whole scan, three seeds, on the fringe world and
   on a village beside a field with the pilot in the field; with the map no gate on a forbidden tile; the anchor moved,
   the course moves. Proof: `npx vitest run packages/tracks/test/route-anchor.test.ts`: 45 passed. NEG against the S1
   merge 58d1c108 (plan.ts swapped): NEG OK, 35 of 45 failed there (the village: old pro seed 3 laid every gate 27-31 m
   from the pilot among the houses; with the map the old route fell back to the walk). The no-map fringe cases and the
   old-link hashes pass on both (the old links lay the same gates).
2. A g3 link carries the anchor and the map marker through the g2 codec, Add here parts included. Same command (the codec
   describe).
3. Every request the page builds is generation 3 and the default level is the setting's beginner, one value. Proof:
   `npx vitest run tools/bench/test/generate-dialog.test.ts packages/tracks/test/request.test.ts`: 19 passed.
4. Add here over a route course joins (medium, pro) instead of refusing. Proof: `npx vitest run
   packages/tracks/test/add-here.test.ts`: 11 passed; NEG OK against 1808b439 (both new cases fail there).
5. gen-quality judges the level's numbers. Proof: `npx vitest run tools/bench/test/gen-quality.test.ts`: 23 passed; on the
   quick set every spawn and good course holds all six (run q4, see Status).
6. The editor does not block Save on an untouched route course, and still flags a gate the route cannot fly (a gate
   turned round); any other course keeps the old rule. Proof: `npx vitest run packages/tracks/test/route-editor.test.ts`:
   4 passed; NEG OK against 414d8ce6 (editor.ts, route.ts swapped).
7. Add here lays a new gate within 10 m of the pilot when the walk has one (eb5f51dc beginner 9.11 m, was 11.94), and
   joins a beginner route course too. Proof: `npx vitest run packages/tracks/test/add-here.test.ts`: 15 passed; NEG OK
   against 4155a56a (plan.ts swapped: seed 4 laid its nearest new gate 13.5 m out).
8. A route block that finds no lap leaves the walk its time (a course, not a refusal). Proof: `npx vitest run
   packages/tracks/test/route-share.test.ts`: 1 passed; NEG OK against 90cbc0c8.
9. Add here behind houses from the kept course (887f27aa's good anchor) answers no-join with the course.addNone words that
   lead on; it is a named gen-quality break, not fixed (see Status S3 run 3).
10. Where no closed lap of the level fits, the level's open course (laps 1, the level's turns) is laid before the walk.
   Proof: `npx vitest run packages/tracks/test/route-open.test.ts`: 4 passed; NEG OK against c900332a (the 5 inch pro
   course in the 10 m room was the walk there). gen-quality judges it by the open row: `npx vitest run
   tools/bench/test/gen-quality.test.ts`: 23 passed.
11. With the splat map, the open course tries the map's looser steps (never 'no map') before the walk: on the plant tray
   ab5efa0e every course at every level and anchor is laid by the route (was 43 breaks, the walk's 157 deg turns for a
   beginner). Proof: `npx vitest run packages/tracks/test/route-open.test.ts`: 5 passed; NEG OK against af94fd35 (the
   walk there); gen-quality o4 (Status S4 run 2).
12. On the full set (6 scans, three levels, Here and whole scan, spawn, good and poor) every course is laid by the route
   and holds its level's numbers: turn, radius, gates, start, lap, climb (0 level breaks of 180 courses; largest turn
   beginner 33.75, medium 90, pro 180 deg). Proof: `cd tools/bench && npx tsx src/gen-quality.ts --set full` (23.7 min):
   exit 1 with 49 named placement and Add here breaks (base 72), ledger lines of 7f1f5d9b in
   evidence/gen-quality/ledger.jsonl; the table in docs/course-levels.md.

13. The light path draws the course's own route (its level, its limits for the craft, off the walls): the line gen-quality
   judged; the setting course.level does not redraw a generated course by other numbers. Proof: `npx vitest run
   tools/bench/test/light-path-route.test.ts`: 2 passed; NEG OK against the n-path merge e8f9e12c.
14. By the mouse on a release build: Shift+G Beginner / Pro Here lays the level's route by the pilot, the craft on the
   straight before gate 1, the ribbon through the gates with no turn over the level; the link lays it again; from the
   dark field no gate on a poor tile. Proof: `node tools/bench/scripts/n-route2-accept.mjs <base>/en eb5f51dc out.json
   <forbid-v2 map> <judge map>`: local 5/5 PASS, 887f27aa 4/4 PASS; live FAIL steps 2, 3, 4 (evidence/2026-11-19/n-route2).
15. The architecture rule holds (no Math.hypot or clock word in the tracks generator). Proof: `node
   scripts/check-architecture.mjs`: architecture rules: ok.

## Not verified

No person, phone or real controller took part. The pictures are headless Chrome frames, judged by me once each. The
pro picture run and the beginner eye picture come from different seeds than the probe's judged rows. course.arrows and
the light path's Off / To the next gate are proven by n-path's mouse probe and unit tests on its base, not re-walked by
mouse on this head. Medium was not walked by mouse (gen-quality measures it: 60 of 60 by the route). Phones (844x390)
not walked.

## For the lead

- A pilot gets: Shift+G, Beginner / Medium / Pro, Here or Whole scan: the level's route grown from where the drone is, on
  the well scanned part, the craft on the straight before gate 1, a ribbon of light along the very route the rules measured.
- Measured (gen-quality --set full, 6 scans, 180 courses, all by the route, 0 level breaks; docs/course-levels.md):
  beginner 11-13 gates, largest turn 33.75 deg; medium 8-11, 90 deg; pro 12-16, 180 deg. Laps are far shorter than the
  table (medians 16-22 m against 120-500 m): the anchor's dense part is small, the lap shrinks (shrunkLimits). 49 named
  placement / Add here breaks remain (base 72).
- The walk still comes: the 5 inch beginner in a 10 x 8 x 4 m room; Add here behind houses (887f27aa) answers no-join.
- Settings: course.level (planned, the dialog's Difficulty), course.lightPath, course.arrows (Settings, Display). Links:
  g3.<seed>.<level><spread>.<anchor>.m2; g2 and older lay what they laid.
- Live checks after deploy: n-route2-accept.mjs on eb5f51dc (5/5) and 887f27aa (4/4); n-path-accept.mjs (9/9);
  w1-forbid-accept.mjs (3/3); gen-quality ledger unchanged. Deploy: page only (apps/fly).
- Outside packages/tracks (vs w1-forbid): apps/fly (app/builtin/course.ts, session/index.ts, course/{view,light-path*,
  generate-dialog}.ts, course/editor/check-core.ts, parts/gate-numbers.ts), packages/prefs (defs course, levels; tests),
  packages/i18n fly/course x4, README.md, llms.txt x2, features.json, tools/bench (gen-quality, route-measure, probes, tests).
- Next lane (n-level, the three-way switch in the pause menu and the chip): set course.level (one value, the dialog's);
  a shown generated course keeps its own level (courseLevelOf), so the switch must lay a new course, not redraw.
- Not this lane's, seen: the start guide line and 'Fly through START' banner lie over the START / FINISH sign.

## Cost notes

- S1: the most replies went to gen4-place-audit.ts (two full rewrites of one file); taking one side whole and moving the
  other's functions to their own module was the cheap way. The compile fit of the route code to the anchor came with it.
- S2: the most replies went to making the NEG bite: the fringe world's rough corner lies beyond the free space's reach,
  so the old score passed there without a map; the village-beside-a-field world shows the pull. neg_control.py needs
  `npx.cmd` on Windows, and a test must not import a name the old code lacks (use a literal).
- S3 run 1: the most replies went to gen-quality's quick set (13 min a run, over the 10 min tool limit: run it in the
  background from the start, and resume a run by deleting only the rows a change touches) and to two defects it found
  that the page asking for the route exposed (Add here, gate 1 far). Cheaper: a `--anchors spawn,good` quick run first.
- S3 run 2: the most replies went to threading the craft into the editor's checks (four call sites) and to the Tunis debug
  run; counting the debug lines by kind (`grep | awk | uniq -c`) named the cause in one reply. Cheaper: stop the debug run
  after the first case, its numbers were enough.
- S3 run 3: the most replies went to building a world that bites for each test (a probe printing the clock looks and the
  gate distances per world named the right one at once; the yard world for near-first never bit). Cheaper: probe the
  existing worlds first, build a new one last; run gen-quality per scan and anchor kind (`--scans X --anchors add`: 30 s).
- S4 run 1: the most replies went to finding a unit world where no lap fits but the open course does (empty rooms and
  halls hold tiny laps; corridors hold no S). Cheaper: run gen-quality on the named real scans first (3 min, it showed
  the open course working at once), then take the unit world from what the probe already printed (the 5 inch room pro).
- S4 run 2: the most replies went to finding why ab5efa0e fell to the walk with the map (the rows of run 1 were planned
  without it); a child run of a one-job jobs file with env-gated prints named the share at once. Cheaper: plan the named
  scans with the map from the start (`--anchors spawn,good,poor`, 5 min), never `--no-map` for a judgement.
- S4 run 3: the most replies went to waiting on the 24 min full run (the 10 min tool limit cuts a blocking wait into
  three) and to naming 49 breaks; a fix tried for one break (prefer the first step's tiles) changed nothing and was
  reverted. Cheaper: start the full run first thing in the run and write the doc while it runs; print the break rows
  with one awk line and compare per scan with the base's ledger line before reading any row.
- S5: the most replies went to the probe's pictures (a nose-down hold showed the horizon; a second drawn command used the
  editor's overview) and to a paused page that ignored the hold (Share left the pause up). Cheaper: take the picture
  from above with the editor's Home from the start, and close every window before holding the craft.
- Review: the most replies went to waiting on gen-quality (the first run crashed because the negative control swapped
  plan.ts while it loaded) and to reading the base's ledger lines. Cheaper: never run neg_control beside another run in the
  same work copy; read the base's ledger line for a scan before judging a break.

## Review

Verdict: SHIP (independent check, head ac598113, OLD w1-forbid; review file U:/Temp/gsfpv-train4/reviews/n-route2.md).
- The diff holds: no route start, compact zone or box reaches a.core (anchorOf for old links only; zoneAt's object rule is
  tier 0 only, an intersection); an anchored placement scores only by the anchor distance (no roughness, NEAR_SHARE or
  START_READY_SCORE); one g2/g3 codec; course.level one value, light path and arrows read live; no user text outside the
  locales; no flight file changed; thresholds.json only gains levelRules.
- NEG OK: route-anchor, route-open, route-share against w1-forbid's plan.ts (39 of 46 failed there).
- gen-quality --set quick --no-ledger: 6 breaks, all 887f27aa Add here no-join refusals (the base's full run had the same 6).
  Unseen seed 7 on 70b50d42: spawn and good 12 of 12 by the route, gate 1 within 1.6 m, poor share 0, beginner 33.75 deg,
  pro 180 deg, at most 11 s; 6 poor-anchor gate1ToUsableM breaks of 14.8-16.7 m (base median 14.13 m: not new).
- Mouse on a local release, 70b50d42 at 1536x730 x1.25: lock, beginner, pro, link 4/4 PASS.
- DOUBT, not proven: route.ts startPose sets the craft back along gate 1's normal and sweeps only the walls; on a small lap
  (70b50d42 beginner) another gate's frame stood right before the camera in the eye picture and hid half the START gate.
