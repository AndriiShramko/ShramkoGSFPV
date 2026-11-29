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
- [ ] S3 THE PAGE ASKS FOR THE ROUTE (remembered() carries generation; one level value; gen-quality learns the level rules)
- [ ] S4 THE LEFT LIST (B open course of the level; C ab5efa0e enlarged; D docs/course-levels.md; gen-quality --set full)
- [ ] S5 THE LIGHT PATH AND THE ACCEPTANCE (merge n-path; the seam; the three settings; the mouse probe local and live;
      the gates; dist removed)

## What the owner does

(after S5)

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

## Not verified

No person, phone or real controller took part.

## For the lead

(after S5)

## Cost notes

- S1: the most replies went to gen4-place-audit.ts (two full rewrites of one file); taking one side whole and moving the
  other's functions to their own module was the cheap way. The compile fit of the route code to the anchor came with it.
- S2: the most replies went to making the NEG bite: the fringe world's rough corner lies beyond the free space's reach,
  so the old score passed there without a map; the village-beside-a-field world shows the pull. neg_control.py needs
  `npx.cmd` on Windows, and a test must not import a name the old code lacks (use a literal).
