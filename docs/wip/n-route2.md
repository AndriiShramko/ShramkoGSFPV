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
- [ ] S2 THE ANCHOR AND THE SCORE (no roughness in layByRoute / placeScore / START_READY_SCORE; allowed tiles only; Here,
      Whole scan, Add here for a route; g3 link codec tests; the unit tests with NEG against the S1 merge commit)
- [ ] S3 THE PAGE ASKS FOR THE ROUTE (remembered() carries generation; one level value; gen-quality learns the level rules)
- [ ] S4 THE LEFT LIST (B open course of the level; C ab5efa0e enlarged; D docs/course-levels.md; gen-quality --set full)
- [ ] S5 THE LIGHT PATH AND THE ACCEPTANCE (merge n-path; the seam; the three settings; the mouse probe local and live;
      the gates; dist removed)

## What the owner does

(after S5)

## Claims

(after S2)

## Not verified

No person, phone or real controller took part.

## For the lead

(after S5)

## Cost notes

- S1: the most replies went to gen4-place-audit.ts (two full rewrites of one file); taking one side whole and moving the
  other's functions to their own module was the cheap way. The compile fit of the route code to the anchor came with it.
