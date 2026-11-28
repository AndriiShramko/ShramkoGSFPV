# w1-forbid: where NOT to lay gates is read from the splats (train 5, car 9; design w1-diag R3)

Branch w1-forbid = w1-gentest (the test system gen-quality) + one merge of w1-dialog (75c9249c; not on origin/main at the
start, so merged directly; lockfile unchanged). Temp folder U:/Temp/gsfpv-train4/w1-forbid. Ports 7660-7679.

## Status

- [x] S1 the module and the rule (points 1, 3, 4) with unit tests; NEG on the base; gen-quality --set quick --no-ledger with the map
  - [x] 2d8c4a09 splat-density.ts, request forbid + link marker, plan.ts ZoneFilter / allowedTiles / FORBID_LADDER, tests (NEG OK:
    packages/tracks/test/forbid.test.ts + forbid-old.test.ts fail on the base 16567592)
  - [x] 0e19b1b9 densityLevel; gen-quality's runner computes the generator's own map (tools/bench/src/forbid-map.ts, cache
    forbid-v1-<id>.json) and passes it with forbid 'mass'; `--no-map` runs without (point 6 wired early: S3 keeps the
    calibration, the Add here case and the threshold against the nearest allowed tile)
  - [x] quick runs (--no-ledger, FORBID_SHARE 0.35), table below
- [x] S2 the page and the link (points 2, 5, 7): request tests, the probe with ?render=off (map hash equal in two contexts, two scans)
  - [x] 386feb81 course/density-read.ts + density-worker.ts + density.ts (the map read once a scene in a worker, kept for the
    session), course.ts generate (a course asked now: forbid 'mass', waits for the map with the progress step 'density'; a
    link or room keeps its own filter; a failed read lays and links '.n'), rooms/race-page.ts, course/worker.ts passes
    `density`, locale key progress.step.density (en es pl ru); tools/bench/test/w1-forbid-page.test.ts (NEG OK: fails on
    5bfc6338 without course/density.ts and the key)
  - [x] (this commit) probe tools/bench/scripts/w1-forbid-map.mjs on a local release build of 386feb81, ?render=off: PASS 5/5,
    evidence/2026-11-19/w1-forbid/s2-map-probe.json; course-progress key count 19 -> 20; int4-car6-seams expectations take
    w1-dialog's `adds: []` (a seam of the S1 merge, failing before S2)
- [x] S3 point 6 (gen-quality passes the map, Add here as a case), calibration, --set full once, ledger (exit 0 not met: the
  thresholds this lane cannot meet are named under 'For the lead'; the full run 2 measured 7a691131, the reserve rule after it
  was measured on 7a475d38 good + Add here only)
  - [x] 5693a80d gen-quality: the Add here case (set flown.add: Add here at the good anchor over the course laid Here at
    the spawn, same seed/level/spread; its gate 1 = the new gate nearest the anchor; base plan not timed), gate1ToUsableM
    (poor anchor: gate 1 within 10 m of the nearest judge tile of rank >= 0.2; threshold gate1ToUsableMaxM), poorShare 0
    from EVERY anchor (the poor one too), `--calibrate` (generator map vs judge ranks per share, no planning); tests, NEG OK
    (gen-quality.test.ts fails on 16567592's core + thresholds)
  - [x] (this commit) FINDING of `--calibrate` on the map of S1/S2 (evidence/2026-11-19/w1-forbid/s3-calibrate-map1.json):
    the map's FOOTPRINT is wrong. splatDensity grids the 0.5 %-trimmed splat extent, not the scan's walls: 70b50d42 1618 m
    wide (cell 13 m, walls 297 m): poorAllowed 0.95 even at share 1; 7a475d38 14 x 35 m (walls 162 x 123 m): goodForbidden
    0.84 already at share 0.1; eb5f51dc covers x -77..541 of the walls' -894..359: goodForbidden 0.77 at 0.1. Only 887f27aa
    and 39e63ce9 fit (poorAllowed 0). Frames agree (the identity lookup separates: eb5f51dc gen mass at judge-good tiles
    73800 vs 205 at poor; U:/Temp/gsfpv-train4/w1-forbid/diag.mjs). No FORBID_SHARE can work on this map.
  - [x] d624b365 items 1 and 2 below: DENSITY_VERSION 2 (links '.m2'; a '.m1' link parses null), densityFootprint +
    densityCell, splatDensity(cols, footprint); forbid-map.ts takes the walls (cache forbid-v2-*); the page's sceneDensity /
    densityNow / the worker request carry the footprint of ctx.session.collision (rooms: the room's walls); tracks exports
    './splat-density' (race-page imports it alone). Tests, NEG OK on 7e8a9e4e; `vitest --changed HEAD` 477 files pass.
  - [ ] LEFT (next run, in this order):
    1. (done) splat-density.ts: `splatDensity(cols, footprint, onProgress?)` with `DensityFootprint {x0,z0,x1,z1}` (walls' frame)
       from a pure `densityFootprint(walls: VoxelCollision)` = the voxel grid's x/z span exactly as scan.ts analyzeScan
       (wx0 = flip ? -(gridMinX + nbx*blockM) : gridMinX; blockDims), no trim; cell = max(span/512, min(span/128, 3));
       median over own cells inside it. DENSITY_VERSION 2 (links '.m2'; '.m1' never shipped: parses null like any other
       version). Update forbid.test.ts / w1-forbid-page.test.ts callers.
    2. (done) Node: forbid-map.ts forbidMap(id, cache, walls) (cache forbid-v2-*). Page: sceneDensity(contentUrl, kind, footprint,
       ...) and the worker request carry the footprint of the session's walls (course.ts:817, :967, rooms/race-page.ts:176).
    3. (done, 408f22cc + the next commit) `--calibrate` again: s3-calibrate-map2.json (v2 footprint) showed two more causes,
       fixed: a lod-meta without counts read its coarsest level (12 % of 7a475d38's cells hold a splat): densityLevel now sums
       the tree's leaves (lodCounts); the median over cells with a splat of their own sat in the dense core: now over cells
       with any mass (the judge's scale). Fresh maps, s3-calibrate-map3.json: FORBID_SHARE 1 (reason in plan.ts).
    4. (quick run done, table under Measurements) FINDING: Add here at the good anchor of 887f27aa lays nothing ('no-join',
       up to the 120 s limit) on 5 of 6 jobs WITH the map and on 6 of 6 WITHOUT it (--no-map): not the map's doing. eb5f51dc
       Add here: 12 of 12 jobs laid.
    LEFT (next run, in this order):
    a. (done) Why Add here at 887f27aa's good anchor does not join: the case is built as the page builds it (planCourse with
       `keep` = the course shown, laid Here at the spawn with the same seed/level/spread; worker.ts passes `keep` the same
       way). The two parts stand in different spaces: of every splice joinCourses tries (beginner compact 5 x 8 = 40 pairs,
       medium wide 14 x 8 = 112), all are under MAX_LEG_M 60 m and NONE has both new legs free of walls (`swept 0`;
       U:/Temp/gsfpv-train4/w1-forbid/diag-join.ts, with and without the map). So it is w1-dialog's no-join, and the ladder
       walks on to the 120 s deadline before it says so: named under 'For the lead'; refusalsMax not softened.
    b. (done) ONE release build of 9607671b + the S2 probe w1-forbid-map.mjs again: PASS 5/5, eb5f51dc 2:dee595df (LOD 3,
       1468531 splats, 4.2-4.6 s), 887f27aa 2:6895c81e (LOD 5, 1337414, 5.1-10.6 s), page = Node, equal in two fresh
       contexts -> evidence s2-map-probe.json; dist removed.
    c. (done, this commit) `--set full` on 747e9229: 24.28 min, exit 1, 80 breaks, ledger +6 (committed); table 'full set'
       under Measurements. The BEFORE reference of every later full run is the 5ad0ff45 lines (w1-gentest), not these:
       the ledger's last line is now this run's, so a later run must be read against the table, not 'vs last'.
    LEFT (next run, in this order; each item a unit test that fails on 747e9229, then `--set quick` or a scan-only run):
    d. (fix committed, this commit: each share step of the ladder gets its slice of what is left of the deadline, so 'no
       map' always runs; forbid.test.ts 'each share step has its slice', NEG OK on 5bd69b83 (the old code refuses);
       gen-quality `--anchors <kinds>` for a one-case trial, never into the ledger) THE MAP'S DOING, 'never a refusal' broken: 70b50d42 poor anchor beginner compact and wide lay nothing after 120 s
       (before: refusals 0, max 7.33 s). The share ladder (FORBID_LADDER 1, 0.5, 0.25, 0) walks the whole opening ladder
       at each share, so the deadline ends it before 'no map'. Fix in plan.ts: choose the share step from the allowed room
       before walking (allowed tiles within the walk's reach of the moved anchor vs `need`), or give each share its slice
       of the deadline so the last step always runs; a plan test with a short deadline on a fringe world.
       RESULT (7eeecc59 alone: 70b50d42 --anchors poor, no refusal but 94-97 s a course: the first share walked 271 lays
       for nothing). Cause found with a scratch planCourse sweep (U:/Temp/gsfpv-train4/w1-forbid/zz-diag-poor.ts): the
       nearest allowed tile to the poor anchor (-32.7, 3.12, -17.7) is -28.8, -23.2, a BUILDING (its ground 14 m, the pilot
       at 3 m): 360 walks lay nothing from there with the map and with every tile allowed. Fix (next commit): anchorOf moves
       a map-moved anchor to the nearest allowed tile whose ground is not above the anchor (the pilot's level), else the
       nearest allowed tile; old path untouched. 70b50d42 poor: 2.0-6.2 s a course, every gate allowed. Tried and dropped:
       the nearest 'inner' tile (8 neighbours: 16.9 m away; 4 neighbours: = level rule) and the tile's point nearest the
       pilot instead of its centre (gate 1 15-26 m: worse).
    e. (measured after d: 70b50d42 poor gate1ToAnchorM 15.9-16.5 m, gate1ToUsableM breaks 4 of 6) gate1ToUsableM at the poor anchor: 70b50d42 medium 14.99 / 15.14 m, eb5f51dc pro 21.46 m (limit 10). Find whether
       anchorOf's allowed tile (the generator's map) is not the judge's nearest usable tile (rank >= 0.2), or gate 1 is one
       long leg from the start (gate1ToAnchorM breaks at spawn/good: 36 before -> 45 now, 9 of them Add here).
       RESULT of e (904867e8, --anchors poor on all six scans, U:/Temp/gsfpv-train4/w1-forbid/e-poor): refusals 0, max
       7.74 s, poorShare 0 everywhere; gate1ToUsableM breaks 7: 70b50d42 beginner/medium 13.2-14.2 m (the nearest allowed
       street tile is 12.4 m from the anchor, the judge's usable spot 2-3 m: the map's allowed line, the median, lies
       further in than the judge's poor line, rank 0.2), eb5f51dc pro 21.46 m (gate 1 of a pro walk, other levels pass),
       7a475d38 pro wide 16.97 m (a 1-gate course). Not met by this lane: under 'For the lead'; threshold kept.
    f. (done, this commit) Cause: the map was read only at the tile's centre (7a475d38 tiles 3.3 m); the poor gate of spawn
       medium seed 2 stood in an allowed edge tile's empty corner (its own mass 0, judge rank 0.05; centre 20 x median;
       U:/Temp/gsfpv-train4/w1-forbid/zz-diag-f.ts). The 'mass' filter now also keeps off a point whose own mass is under
       share x median (ZoneFilter carries the map); forbid.test.ts asserts it on the 18 fixture courses, NEG OK.
       7a475d38 gates on judge-poor tiles: spawn medium compact/wide seed 2 (poorShare 0.13) and poor medium wide (0.10,
       min rank 0.05): print those gates' tiles with both maps' values (FORBID_SHARE 1 allowed them).
    g. (read after run 2: none under the ledger's last line, 747e9229; 70b50d42 0.94 and 887f27aa 0.93 are 0.01 under
       5ad0ff45) mean rank under the 5ad0ff45 line: 70b50d42 0.95 -> 0.93, 887f27aa 0.94 -> 0.92; read again after d-f.
    h. (hangs: done, this commit) the 2 'hangs' were the test system's clock, not planCourse: an Add here job laid the
       spawn's course (untimed, 40-60 s on 7a475d38) and then Add here (up to its 120 s deadline) under ONE 150 s runner
       clock. Now the child prints PREP before the base course and BEGIN before Add here, and job-runner.ts arms a clock on
       each (`runChild` takes `script` for its test; gen-quality.test.ts 'a PREP set-up has a clock of its own' fails with
       the old BEGIN-only parser: job b killed during its set-up). Refusals of Add here stay w1-dialog's no-join (item a).
       Add here (w1-dialog's join, not the map until shown): refusals 16 (70b50d42 6, 887f27aa 5, 7a475d38 3, 39e63ce9 2),
       seconds 5, hangs 2 (7a475d38 add beginner/medium compact ran to the runner's 150 s: planCourse overran its own
       120 s deadline). Attribute with diag-join.ts `nomap` at each scan's good anchor (jobs-*.json); a hang is a page
       risk (the worker's watchdog) for 'For the lead'.
    i. (run on 7a691131, ledger +6 committed here) `--set full`: 24.06 min, exit 1, 72 breaks (80 before): refusals
       outside Add here 0 (2), hangs 0 (2), max seconds outside Add here 68.94 (39e63ce9), mean ranks 0.94 / 0.70 / 0.99 /
       0.93 / 0.92 / 0.83 (none under the ledger's last line); breaks: gate1ToAnchorM 42 (spawn 19, good 15, add 8),
       Add here refusals 19 + seconds 1, gate1ToUsableM 8, poorShare 2 (7a475d38 good medium wide 0.13, add medium wide
       0.09). Cause of the good one: the even slices of d cut 7a475d38's first share (courses 40-60 s) to 30 s and the
       course was laid at share 0.25 (gate mass 0.26 x median, judge rank 0.19). Fixed (this commit): shareStepAt, every
       step but 'no map' may use the deadline minus FORBID_RESERVE (a quarter): the first share gets 90 s. Test, tracks 270.
    j. (done) `--scans 7a475d38 --anchors good,add --no-ledger` on d3fbf2b5 (U:/Temp/gsfpv-train4/w1-forbid/j-good): good
       medium compact / wide 14 gates in 35.63 / 20.54 s (run 2: 3 gates in 118.24 s, 8 in 94.01 s), good poorShare 0; Add
       here medium wide poorShare 0.09: 2 of its 14 new gates on mass 0 (laid by the ladder's last step, no map, after the
       map steps found no join); 5 Add here refusals (no-join). Before/after table under Measurements.
- [x] S4 acceptance by mouse (1536x730 @1.25) on eb5f51dc, live negative control, gates, dist removed
  - [x] 5a274230 probe tools/bench/scripts/w1-forbid-accept.mjs; ONE release build of 5a274230 (dist/walls from train3)
  - [x] 8739b07f the drone held by the probe's step hook at eb5f51dc's core (-429.9, -20, 217.7; the dark empty field 484 m
    from the camera, judge rank 0, the generator's map 0), the pointer lock by a click, Escape, Shift+G, Here, Build by the
    mouse; then Whole scan from the pause menu; then Share and a fresh context: local PASS 3/3
    (evidence/2026-11-19/w1-forbid/s4-accept.json: Here 14 gates, 0 off either map, gate 1 11.6 m from the drone and 9.9 m
    from the nearest allowed map cell; Whole scan 14 gates, 0 off, min rank 0.28; link 'g2.56cleh.mw.-430.-20.218.m2', the
    same 14 gates, the map 2:dee595df read in both contexts). LIVE: FAIL 3/3 (s4-accept-live.json: Here 4 of 14 gates on
    rank-0 tiles, Whole scan 4 of 8, link without a map marker). Both runs ?render=off; Share's POST /api/share aborted.
  - [x] FINDING before 8739b07f: a first spot 107 m west of the camera (-115.9, 22, -22.7) passed on the head but did NOT
    separate: live kept every gate on dense tiles there too (the probe failed live only on the map hook). A Node sweep
    (U:/Temp/gsfpv-train4/w1-forbid/zz-s4-sweep.ts, 57 field spots x 3 seeds, old rule vs map) chose the core: old rule
    2-5 poor gates for seeds 1-5, map 0. At y 8 there the anchor moved 88 m: the pilot's-level rule skipped the dense
    tiles whose ground is 16-18 m (the probe held the drone under the terrain's level); at 22 m it moved 30.5 m.
  - [x] (this commit) gates.py --only typecheck,vitest,architecture,i18n,b18,leaks: typecheck, vitest (144 s, a6-reference
    included), i18n, b18, leaks PASS; architecture FAILED on a comment of splat-density.ts (the words 'Math.exp (' in prose
    match the generator's Math rule; the code uses expDet): comment reworded, architecture alone again: PASS. dist removed
    (server stopped); tree clean after this commit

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

## Entry points on the page (S2)

- One Grep (`materializeToDataTable|selectLod`) found the page's only reader of splats: the walls' bake (apps/fly/src/bake.ts
  bakeCollision, run off the thread by bake-worker.ts). The map reads beside it, the same way: course/density-read.ts uses
  bake.ts `wholeFileSystem` and the same splat-transform calls (position + geometric columns), from the scan's content file
  `session.scene.contentUrl / contentKind` (packages/scenes), the level `densityLevel(lod-meta.json)` (single file: whole).
- Difference from the brief: published walls (dist/walls) are not baked on the page, so there is no walk over the splats to
  ride along; the map is not published beside the walls but computed the same way in every browser (its own worker,
  course/density-worker.ts), and it is a few seconds (eb5f51dc: 19.5 s cold, 4-7 s from the HTTP cache; 887f27aa 3.5-9.4 s).
- Started when the generate dialog opens (density.ts sceneDensity, one promise a scan for the session); a course asked before
  it is ready waits with the progress step 'density' (DENSITY_MS 20 s estimate); DENSITY_LIMIT_MS 120 s, then no map.
- The hook: `__gsfpv.course.density()` = { state, hash, level, splats, ms, why }.
- Probe (S2): page hash == Node hash (gen-quality's forbid-map.ts) on both scans: eb5f51dc 1:3982448b (level 3, 1468531
  splats), 887f27aa 1:85c76352 (level 6, 667803); equal in two fresh contexts each.

## Measurements

gen-quality --set quick --no-ledger (2 scans x 12 courses, version head), out U:/Temp/gsfpv-train4/w1-forbid/quick-*:

| run | eb5f51dc rank / poor / breaks | 887f27aa rank / poor / breaks | max s |
|---|---|---|---|
| with the map (FORBID_SHARE 0.35) | 0.99 / 0 / 2 | 0.95 / 0 / 1 | 6.55 |
| --no-map (no roughness filter, no map) | 0.99 / 0 / 2 | 0.96 / 0 / 4 | 5.41 |

| v2 map, FORBID_SHARE 1 (quick-map2, 9.5 min) | 0.99 / 0 / 4 | 0.94 / 0 / 9 (5 refusals: Add here) | 119.7 (Add here) |
| --no-map, 887f27aa only (quick-nomap2) | - | 0.96 / 0 / 10 (6 refusals: Add here) | 120.1 (Add here) |

v2 maps (s3-calibrate-map3.json): 70b50d42 2:cb3f2029 (LOD 5), 39e63ce9 2:4e753987 (LOD 1), eb5f51dc 2:dee595df (LOD 3, 418 x
320 cells of 3 m), 887f27aa 2:6895c81e (LOD 5), 2f1ddf5f 2:16cb519e (LOD 7), 7a475d38 2:7d5b8486 (LOD 3). eb5f51dc's 4 breaks
are gate1ToAnchorM (the good anchor; 2 of them in the v1 runs too).

gen-quality --set full (6 scans x 30 courses + 6 Add here), before = ledger lines of 5ad0ff45 (no map, roughness filter),
after = 747e9229 (v2 map, FORBID_SHARE 1), out U:/Temp/gsfpv-train4/w1-forbid/full:

| scan | mean rank | poor share | refusals | hangs | max s | breaks |
|---|---|---|---|---|---|---|
| 70b50d42 | 0.95 -> 0.93 | 0 -> 0 | 0 -> 8 (6 Add here, 2 poor) | 0 -> 0 | 7.33 -> 120.78 | 4 -> 22 |
| 39e63ce9 | 0.60 -> 0.70 | 0.12 -> 0 | 0 -> 2 (Add here) | 0 -> 0 | 17 -> 62.57 | 6 -> 2 |
| eb5f51dc | 0.99 -> 0.99 | 0 -> 0 | 0 -> 0 | 0 -> 0 | 4.94 -> 5.5 | 2 -> 6 |
| 887f27aa | 0.94 -> 0.92 | 0 -> 0 | 0 -> 5 (Add here) | 0 -> 0 | 15.16 -> 120.14 | 7 -> 14 |
| 2f1ddf5f | 0.91 -> 0.92 | 0 -> 0 | 0 -> 0 | 0 -> 0 | 6.97 -> 3.76 | 6 -> 12 |
| 7a475d38 | 0.76 -> 0.82 | 0.03 -> 0.01 | 0 -> 3 (Add here) | 0 -> 2 (Add here) | 60.46 -> 150 | 11 -> 24 |

Full run 2 (on 7a691131: the share slices, the pilot's-level anchor, the point test of the map, PREP; ledger lines of
2026-11-28, out U:/Temp/gsfpv-train4/w1-forbid/full2), before (5ad0ff45) -> run 1 (747e9229) -> run 2:

| scan | mean rank | poor share | refusals (Add here) | hangs | max s outside Add here | breaks |
|---|---|---|---|---|---|---|
| 70b50d42 | 0.95 -> 0.93 -> 0.94 | 0 -> 0 -> 0 | 0 -> 8 (6) -> 6 (6) | 0 -> 0 -> 0 | 7.33 -> 120.78 -> 6.98 | 4 -> 22 -> 18 |
| 39e63ce9 | 0.60 -> 0.70 -> 0.70 | 0.12 -> 0 -> 0 | 0 -> 2 (2) -> 2 (2) | 0 | 17 -> 8.33 -> 7.27 | 6 -> 2 -> 4 |
| eb5f51dc | 0.99 -> 0.99 -> 0.99 | 0 | 0 | 0 | 4.94 -> 2.87 -> 2.74 | 2 -> 6 -> 6 |
| 887f27aa | 0.94 -> 0.92 -> 0.93 | 0 | 0 -> 5 (5) -> 6 (6) | 0 | 15.16 -> 8.4 -> 7.96 | 7 -> 14 -> 16 |
| 2f1ddf5f | 0.91 -> 0.92 -> 0.92 | 0 | 0 | 0 | 6.97 -> 3.76 -> 4.1 | 6 -> 12 -> 12 |
| 7a475d38 | 0.76 -> 0.82 -> 0.83 | 0.03 -> 0.01 -> 0.01 | 0 -> 3 (3) -> 5 (5) | 0 -> 2 -> 0 | 60.46 -> 68.47 -> 118.24 (62.49 after j) | 11 -> 24 -> 16 |

(max s outside Add here of runs 1 and 2 read from the rows; the before run had no Add here, so its max is over every
course; the column 'max s' of the table above is over every course. 70b50d42 run 1 120.78 s: the poor anchor, item d.)

The before run had no Add here case and no gate1ToUsableM; breaks after: gate1ToAnchorM 45 (spawn 19, good 17, add 9),
Add here 23 (refusal 16, seconds 5, hang 2), poor anchor 8 (refusal 2, seconds 2, gate1ToUsableM 4), poorShare 3 +
minRankAtPoorAnchor 1 (7a475d38).

Maps (v1): eb5f51dc 1:3982448b (LOD 3, 1468531 splats, 128 x 64 cells); 887f27aa 1:85c76352 (LOD 6, 667803 splats, 128 x 85).
Every break is gate1ToAnchorM: eb5f51dc good anchor beginner 12.45 m in both runs (not the map's doing); 887f27aa spawn
medium wide 12 m with the map, 12-20 m on four courses without it.

## What the owner does

1. Open scan eb5f51dc (the wide open place) and fly away from the start into the dark, thinly scanned field (or stand
   anywhere at the edge of a scan).
2. Key Escape (the pause), key Shift+G: the dialog 'Generate a course' with Here (pressed) and Whole scan. Click Build the
   course. The first time on a scan the progress box shows 'reading where the scan holds the most detail' for a few
   seconds (4-16 s measured on eb5f51dc), then the course is laid.
3. He sees: the gates stand on the nearest well scanned ground next to the drone (on eb5f51dc's core 10-12 m away), none in
   the dark field. With Whole scan: no gate in a thin part anywhere.
4. Pause menu, Share: the copied link ends in '.m2'; opened in another browser it reads the scan the same way and lays the
   same gates. Old links (made before this) lay exactly the course they always laid.

## Claims

1. No gate on a thin fringe at any level, spread or seed, an anchor on the fringe moves to the nearest allowed tile, a
   course without a map lays today's course apart from the roughness rule: `npx vitest run packages/tracks/test/forbid.test.ts`
   (each rule's negative control NEG OK, as noted in Status; passes in the gates of this commit).
2. An old link lays gate for gate what it laid on the base: `npx vitest run packages/tracks/test/forbid-old.test.ts`
   (hashes captured on 16567592; passes in the gates of this commit).
3. The page's map is the same in every browser and equals Node's: `node tools/bench/scripts/w1-forbid-map.mjs <base>/en out.json
   eb5f51dc=2:dee595df 887f27aa=2:6895c81e` on a release build: PASS 5/5 (747e9229, evidence s2-map-probe.json).
4. From eb5f51dc's dark field by the mouse, Here and Whole scan lay no gate on a tile either map forbids and the link lays
   the same course: `node tools/bench/scripts/w1-forbid-accept.mjs <base>/en out.json <forbid-v2 map> <judge map>`: local
   PASS 3/3, live FAIL 3/3 (8739b07f, evidence s4-accept.json, s4-accept-live.json).
5. On the full set no gate stands on a poor tile outside 7a475d38, no refusal or hang outside Add here, no mean rank under
   the ledger: `npx tsx tools/bench/src/gen-quality.ts --set full` (run 2, 7a691131: exit 1, 72 breaks, named under For the
   lead; ledger line committed in d3fbf2b5).
6. The flight is unchanged: tools/bench/test/a6-reference.test.ts keeps its hash (in the vitest gate of this commit).

## Not verified

- No person, phone or real controller took part; every step is a headless Chrome probe.
- No picture from above: the one drawn run of S4 (GPU lock) was spent on the first spot (107 m west, later dropped as not
  separating), and its picture showed the pause menu (the probe pressed Escape after Build had already left the pause;
  fixed in 8739b07f). The rule of one drawn run a stage was kept, so the acceptance at the core ran with ?render=off. What
  the picture should show is in s4-accept.json numerically (every gate's place and both maps' values). Take it with
  `RENDER=on SHOT=<png>` inside the GPU lock.
- gen-quality --set full exit 0 was not reached (For the lead); the reserve rule of shareStepAt was measured on 7a475d38
  good + Add here only, not by a third full run.
- The live check of the site after deploy (the probe against the deployed site) is left to the lead.

## For the lead

- Pilot: Here / Whole scan lay no gate where the scan is thin; asked from a thin place, the course moves to the nearest well scanned tile at the pilot's level (eb5f51dc core: gate 1 11.6 m from the drone; live puts 4 of 14 gates on rank-0 tiles there).
- Set (gen-quality --set full, before 5ad0ff45 -> after 7a691131): mean rank 70b50d42 0.95->0.94, 39e63ce9 0.60->0.70, eb5f51dc 0.99->0.99, 887f27aa 0.94->0.93, 2f1ddf5f 0.91->0.92, 7a475d38 0.76->0.83; poor share 39e63ce9 0.12->0, 7a475d38 0.03->0.01; refusals and hangs outside Add here 0 -> 0.
- Exit 0 NOT met (72 breaks, thresholds kept): gate1ToUsableM 8 (70b50d42 poor 13.2-14.2 m: the map's allowed line, the median, lies further in than the judge's rank 0.2; eb5f51dc pro 21.46 m, 7a475d38 pro 16.97 m: gate 1 of the walk); gate1ToAnchorM 42 (36 on the base: the walk's gate 1); poorShare 7a475d38 good medium wide 0.13 (before the reserve fix d3fbf2b5; 0 after it on that case) and Add here 0.09 (the ladder's 'no map' step).
- Add here refusals 19 (70b50d42 6, 887f27aa 6, 7a475d38 5, 39e63ce9 2), each after the 120 s ladder: w1-dialog's no-join (no straight free splice leg); a pre-test in planCourse is w1-dialog's decision.
- Constant: FORBID_SHARE 1 (plan.ts): a tile is allowed at >= 1 x the scan's median mass; at 1 no judge-poor tile is allowed on any of six scans, at 0.75 eb5f51dc allows 0.18 of its poor tiles (s3-calibrate-map3.json). Ladder 1, 0.5, 0.25, 0 ('no map'), never a refusal; FORBID_RESERVE keeps a quarter of the deadline for 'no map'.
- Map on the page: apps/fly/src/course/density*.ts read the scan's content file at the fixed LOD level densityLevel(lod-meta) in a worker, once a scene, started when the dialog opens (progress step 'density', 4-20 s; limit 120 s); a scan whose splats cannot be read lays without a map (no roughness filter) and links '.n'.
- Links: new '.m2' (opener waits for the map) or '.n'; an old link (no marker) keeps the roughness path gate for gate (forbid-old.test.ts); a '.m1' link parses to null (never shipped).
- Live check to add after deploy: w1-forbid-accept.mjs against the site (must PASS 3/3) and w1-forbid-map.mjs on eb5f51dc + 887f27aa.
- Files outside packages/tracks and the course feature: apps/fly/src/rooms/race-page.ts, apps/fly/src/app/builtin/course.ts, the four course locale files (one key), tools/bench gen-quality (src, set.json, thresholds.json, job-runner.ts, tests), docs/gen-quality.md; deploy: page only (no API, rooms, nginx or sound change).
- apps/rooms/protocol.py COURSE_RE allows 64 characters; an Add here link with parts and '.m2' can pass it (w1-dialog's form).
- Not verified: no picture from above (Not verified), no person or real controller, no third full run after d3fbf2b5.

## Cost notes

- S1: the most replies went into reading plan.ts and the judge to choose the contract; capturing the base snapshots by a
  SNAP switch in the test before editing saved a scratch copy. neg_control.py needs `npx.cmd` (not `npx`) on Windows.
- S2: most replies went into the probe's page set-up (the radio screen blocks the dialog: copy w1-anchor-accept.mjs's
  openPage at once next time) and finding the page's splat reader; the release build took 2.6 min.
- S3 (run 1): reading gen-quality.ts whole (517 lines) to wire the Add here case; the calibration paid off at once: it
  showed the S1 map's footprint is wrong on 3 of 6 scans. A calibrate step in S1 (both maps on the full set) would have
  caught it before the page was built on it.
- S3 (run 2): an offline calibrate from the cached maps (U:/Temp/gsfpv-train4/w1-forbid/diag3.mjs, seconds) found the level
  and median causes without re-reading splats; the two quick runs cost 17 min, mostly Add here jobs running to the 120 s
  limit. Next time: run a new case (Add here) once with --no-map before reading it as the map's result.
- S3 (run 3): the full run (24 min) and its two waits; the Add here join diagnosis was cheap with a scratch script that
  only sweeps the splice legs (seconds). Next time: run the poor anchor of the scan with the widest fringe (70b50d42)
  alone before the full set: it showed the share ladder's 120 s refusal that the quick set does not reach.
- S3 (run 4): the slow 70b50d42 poor anchor took a scratch planCourse sweep per share (minutes each); the cause (a roof
  tile) showed only when the tile heights were printed: print the moved anchor's tile (ground, roof) first next time.
- Review: the most turns went into a mouse probe for a second scan (the lane's probe is tied to eb5f51dc and shares the
  Whole scan course, not the Here one). A probe that takes the scan, spot and spawn as arguments would make it cheaper.
- S4: the most replies went into the drone's spot: the first (107 m west) passed on both live and head, so the drawn run was spent on a spot that proved nothing. Next time: sweep the old rule against the new in Node (zz-s4-sweep.ts, seconds a spot) BEFORE the build and the drawn run, and check the picture's pause state in a render=off run first.

## Review

Verdict: SHIP (independent check of ef1af92e against base 16567592). Nothing repaired.

All claims (a)-(h) were checked against the diff and hold.
- Old links: forbid-old.test.ts was run with the base's plan/request files in place. Its 'rough' hashes equal the
  snapshots, so old links lay the base's courses gate for gate.
- gen-quality --set quick --no-ledger: poor share 0 on both scans. The breaks are Add here no-join and gate1ToAnchorM.
- d10c5638 (never calibrated on, seed 5), head vs base: rank 0.75 vs 0.56, poor share 0 vs 0.12.
- Counted by hand on d10c5638 poor-medium-wide-5: 0 of 10 gates on a poor tile.
- By mouse on 70b50d42 (1536x730 @1.25, local release build) from the poor edge: Here, Share, fresh context, then Whole
  scan. PASS 3/3; the map 2:cb3f2029 is the same on the page and in Node.

DOUBT, not held:
- The first course on a scan waits for the map: 70b50d42 cold 35.7 s, against the 20 s estimate.
- A '.m2' link depends on the time slice of each share step.
- Memory and data on a phone were not measured.
- At 70b50d42's poor edge the live site was also clean.

Full findings: U:/Temp/gsfpv-train4/reviews/w1-forbid.md.
