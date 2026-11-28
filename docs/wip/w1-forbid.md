# w1-forbid: where NOT to lay gates is read from the splats (train 5, car 9; design w1-diag R3)

Branch w1-forbid = w1-gentest (the test system gen-quality) + one merge of w1-dialog (75c9249c; not on origin/main at the
start, so merged directly; lockfile unchanged). Temp folder U:/Temp/gsfpv-train4/w1-forbid. Ports 7660-7679.

## Status

- [ ] S1 the module and the rule (points 1, 3, 4) with unit tests; NEG on the base; gen-quality --set quick --no-ledger with the map
  - [x] splat-density.ts, request forbid + link marker, plan.ts ZoneFilter / allowedTiles / FORBID_LADDER, tests (NEG OK)
  - [ ] gen-quality quick with the map passed by hand
- [ ] S2 the page and the link (points 2, 5, 7): request tests, the probe with ?render=off (map hash equal in two contexts, two scans)
- [ ] S3 point 6 (gen-quality passes the map, Add here as a case), calibration, --set full once, ledger
- [ ] S4 acceptance by mouse (1536x730 @1.25) on eb5f51dc, live negative control, gates, dist removed

## Design notes (S1)

- `CourseRequest.forbid?: CourseForbid` ('rough' | 'mass' | 'none'); absent = 'rough'. The OLD link path is kept on purpose
  this way: a link with no marker (every 'g1.'/'g2.' form before this lane) parses with no `forbid` and planCourse runs the
  base's passes and the GOOD_Q roughness tiers unchanged (`ROUGH_FILTER`). Proven gate for gate by
  packages/tracks/test/forbid-old.test.ts (hashes captured on the base 16567592) and by every older plan test, which pass
  unchanged.
- New links: `g2.<seed>.<letters>.<x>.<y>.<z>.m1` (laid with the map, DENSITY_VERSION 1) or `.n` (no map could be read).
  The marker needs the anchor; a map of another version parses to null (no course this page can lay again).
- 'mass' without `PlanInput.density` lays as 'none' and its link says '.n' (`forbidOf`).
- 'none' = the base's courses with the roughness rule made a no-op (snapshot: the base with GOOD_Q = 0), gate for gate.
- 'mass': `allowedTiles` (mass at the tile centre in the walls' frame >= share x median); forbidden tiles are kept off at
  every tier, out of the compact zone's box (`zoneBox`), and `anchorOf` moves an anchor (or an old core) on a forbidden tile
  to the nearest allowed usable tile. Share ladder `FORBID_LADDER` x `FORBID_SHARE`: 1, 0.5, 0.25, 0 ('no map') while no
  course at all is laid (never a refusal).
- `a.quality` now only feeds the 'rough' path and the reporting number `PlanStats.goodShare`; scan.ts decides the kind from
  its measures, not from quality (no change there).

## What the owner does

(S4)

## Claims

(S4)

## Not verified

(S4)

## For the lead

(S4)

## Cost notes

- S1: the most replies went into reading plan.ts and the judge to choose the contract; capturing the base snapshots by a
  SNAP switch in the test before editing saved a scratch copy.
