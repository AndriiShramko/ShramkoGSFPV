# fix-gen3: Here is here (train 5, car 12)

Base (the OLD of every diff and negative control): origin/main 62e07d7d (62e07d7dbca9fa54ab6df74374a4bd63b43fe64c).
Work copy C:/dev/gsfpv-t7-n-route, branch fix-gen3. Temp U:/Temp/gsfpv-train4/fix-gen3.

## Status

- [x] S1 THE NUMBERS, no repair: (a) the far course reproduced without a browser; (b) the rule that moved it; (c) the
  Here seed sweep in gen-quality, the table below, the JSON under evidence; (d) the start pose cone share; (e) which quick
  breaks share the cause.
  - [x] (a) reproduced: `cd tools/bench && npx tsx src/fix-gen3-repro.ts 887f27aa g3.iviw32.bc.0.2.0.m2 --why` lays
    the very course of the live log: 11 gates, version 6.bc.v3, gate 1 41.51 m from [0, 2, 0], laid by `layByRoute`
    itself (opening 1.152); the control seed g3.rk5t19 lays 12 gates, gate 1 3.76 m (as on the live site).
  - [x] (b) the rule: see 'S1 findings'.
  - [x] (c) sweep, (d) cone, (e) quick breaks: the table and the measures in 'S1 findings'; evidence
    evidence/2026-11-19/fix-gen3/here-sweep-base-62e07d7d.json (run at 8a0ae711, whose packages/ are the base's).
  - S1 done: commits 8c75aabb, 8a0ae711 and the S1 status commit.
- [x] S2 HERE IS HERE: the repair, a unit test with seed iviw32 that fails on the base, the sweep again (far share 0).
  Commits 0b19504b (the repair), 5664aad4 (tests that named generation 3), 105a69ec (gen-quality asks the page's
  generation) and the S2 status commit. The design and the numbers: 'S2 findings'.
- [x] S3 ADD HERE ON 887f27aa AND THE START POSE (runs 1-4; see 'S3 findings'). Last commits 8da33a40 and the S3 status commit.
  - [x] the start pose: route.ts `startPose` moves the start nearer gate 1 on its approach when another gate stands before
    START in the camera's cone (`gatesInStartCone`, the sweep's measure moved into packages/tracks); test
    packages/tracks/test/start-cone.test.ts (recorded course here-spawn-medium-1141340654), NEG OK against 62e07d7d.
  - [x] the Add here proof measured (tools/bench/src/fix-gen3-join.ts): 4 of 6 cases logged, beginner wide and medium wide were running.
  - [x] LEFT 1: the beginner wide and medium wide lines of fix-gen3-join: no-join, 25.52 and 24.81 m (all 6 in the table).
    The ledger finding written (`--note`, evidence/gen-quality/ledger.jsonl).
  - [x] LEFT 2: gen-quality's EXPECTATION for the case '887f27aa add': set.json `expect` (scan, anchor kind, place,
    reason 'no-join', why, proof); gen-quality-core `expectedRefusal`: that refusal alone is no break, any other reason,
    place, anchor or scan still breaks `refusal`; refusalsMax stays 0. The child row carries the plan's `reason`. Test
    tools/bench/test/gen-quality.test.ts 'lane fix-gen3: a refusal proved right', NEG OK against 62e07d7d
    (--files gen-quality-core.ts set.json). The ledger finding: written with the last join line.
  - [x] LEFT 3a: the sweep again on head 8e9dea3e (30 min, exit 0, far 0; evidence/2026-11-19/fix-gen3/here-sweep-s3-8e9dea3e.json):
    'another gate before START' fell from 0.150-0.991 to 0.005-0.089 a level (table in 'S3 findings').
  - [x] run 3, the cause of most of the rest: two measures. The generator sized a frame by its OPENING (openingM / 2), the
    sweep by a default 0.6 m for a square (frameRadius knew no `side`); and the sweep measured the plan's `track.start`,
    while the page flies from `courseStartPose` (route.ts, its own startPose call). Now one: route.ts `frameRadiusOf` (the
    outer edge of a ring, the outer corner of a square or cube frame, (side / 2 + bar) * sqrt 2) feeds startPose
    (RouteGate.frameM) and the sweep; the sweep row's `start` is the page's courseStartPose (`planStart` keeps the plan's).
    Test start-cone.test.ts (a square frame's corner in the cone, its opening not), NEG OK against 8e9dea3e (--files route.ts).
  - [x] LEFT 3c: the sweep again on 5e59bef7 (25.8 min, exit 0, far 0; evidence/2026-11-19/fix-gen3/here-sweep-s3-5e59bef7.json):
    'another gate before START' at the page's start is 0 on 4 of 6 cells; left 23 of 1278 (table 'S3 findings', run 3).
  - [x] LEFT 3d (run 4): option A, generation 4 only. plan.ts `startOnStraight(..., turn)`: when another gate still stands
    before START at the page's own start (courseStartPose), the closed lap is turned (the gate before gate 1 becomes
    gate 1, then the one before it, round the lap; cyclic order kept, ids g1.. renumbered); the first turned lap with a
    clean start that passes the same checks and the Here bound (`hereHolds`, no refusal counted) is kept. `g3.` links get
    no hook (unchanged). route.ts `gatesInStartCone` now uses + - x / sqrt only (this file's rule; it used Math.sin, acos,
    atan): cos(angle) >= (L - r) / (sqrt 2 * sqrt(L^2 + r^2)), the camera facing gate 1 over the ground. Test
    route-start.test.ts 'fix-gen3 S3: a lap whose last gate stands before START is turned', NEG OK against f05ea513
    (--files plan.ts route.ts). The 3 recorded cases: pro 1023621970 now clean (the square is gate 1); medium 3419033239
    clean (start 0.25 m); medium 134846037 (9 gates curling in about 2 m) has no clean turn at all, left as laid.
  - [x] LEFT 3e: the sweep again on 8da33a40 (25.3 min, exit 0, GEN-QUALITY here PASS, far 0;
    evidence/2026-11-19/fix-gen3/here-sweep-s3-8da33a40.json): 'another gate before START' 23 of 1278 -> 2 (table 'S3
    findings', run 4). S3 done.
- [x] S4 A GATE THAT TESTS THE SAME COURSES EVERY RUN. Commits cc6359d0 (gen-quality), 29482fff (the check) and the S4
  status commit; details in 'S4 findings'.
  - [x] gen-quality: thresholds.json `hereFarShareMax` 0 (gen-quality-here.ts `judgeHereCells`: 'here.far', and 'here.lost'
    against crashesMax); `--sweep here` exits by it; every set run (`--set quick|full`, unless --no-here or --anchors) lays
    the four live seeds Here at the spawn, the good and the poor anchor, every level (72 courses on quick) and counts its
    breaks. Test gen-quality.test.ts 'lane fix-gen3 S4', NEG OK against 5c069e30 (--files gen-quality-here.ts
    gen-quality-core.ts thresholds.json gen-quality.ts).
  - [x] `gen-quality --set quick` on cc6359d0: GEN-QUALITY quick PASS, head breaks 0, exit 0, 12.9 min (was 6 breaks on the
    base); its Here cells far 0 on every scan and level (evidence s4-quick-summary.json, ledger +2). The threshold's negative
    control: `--sweep here --seeds 0 --generation 3 --scans 887f27aa` FAIL '887f27aa beginner here.far' (1 of 12, 41.51 m),
    exit 1 (s4-here-neg-generation3.json).
  - [x] n-route2-accept.mjs: steps 6.n lay the script's FIXED addresses a scan in fresh contexts (4 g4 seeds a scan,
    among them g4.iviw32.bc.0.2.0.m2; on 887f27aa also the shared g3.iviw32 with its 11 gates at 41.51 m); the mouse steps
    ask generation 4 (`ROUTE_GEN`), step 4 a g4 address; no assert widened, no retry. deploy/live-checks.sh: the nroute2
    comment only (its function unchanged).
  - [x] local release build of 29482fff (serve-csp, port 7901): 3 of 3 PASS on both scans (887f27aa 9 steps, eb5f51dc 10).
    Live, read only, 887f27aa: FAIL [2, 3, 4, 6.1-6.4], 6.5 PASS (the negative control). dist removed.
- [x] S5 THE ACCEPTANCE. Already done on unchanged inputs (not re-run): `--set quick` exit 0 (S4, cc6359d0; packages/
  unchanged since S3); the mouse acceptance 3 of 3 on the release build of 29482fff.
  - [x] gates (typecheck, vitest, architecture, i18n, b18, leaks, catalog): first run FAIL typecheck (route-start.test.ts's
    hand gate type, a square frame) and vitest (level-places.test.ts: a host's g4 course was no course for the guests,
    race.ts `/^g[23]\./`); both repaired in fc779ec2 (race.ts `/^g[234]\./`, NEG OK against a29bd8e3). Again on fc779ec2:
    typecheck PASS; vitest 6355 passed, 1 failed: app-dji-rc2.test.ts 'answers 60 ms late' (a timing test, run while
    the full set loaded the CPU; alone it passes, with a6-reference.test.ts: 16 passed, the hash kept; no input, flight
    or collision file changed). architecture, i18n, catalog, b18, leaks PASS on the first run.
  - [x] `--set full` once (19.1 min, exit 1, 33 breaks; evidence s5-full-summary.json): 31 of them are the known ones, 3 a
    load artifact, none caused by this lane; table and owners in 'S5 findings'. The lane's 6 '887f27aa refusal' are gone.
  - [x] a finding the full set showed: Here courses far from the place ASKED when the map moves the anchor (2f1ddf5f good:
    36-40 m); not repaired, a decision for the lead (S5 findings, For the lead). dist removed (none left); tree clean.

## S1 findings

(b) The rule that moved the course. `planCourse` (packages/tracks/src/plan.ts) lays a generation 3 Here ask by
`layByRoute`. With the splat map (`anchored`), every opening first tries, at every size of its ladder, only laps grown
from the gate cells within `ANCHOR_GATE_M` 10 m of the anchor (`atSize(z, 'near')`). When no opening holds such a lap, the
`farther` step (lane n-route2 S3) runs `atSize(z, 'all')`: the lap's centres over the WHOLE zone, and that zone is the
wide one (`zoneAt(a, wideReq, ...)`, `zoneBox(a, wideReq, ...)`) even for Here. Nothing then bounds how far gate 1 stands.
For iviw32 on 887f27aa at [0, 2, 0] there are 4 gate cells by the anchor; the seed's lap shapes (its `loopTurns` for
the 4 variants) found no placement grown from them at any of the 5 openings (1.536 down to 0.614 m) and any size (1 down
to 0.063): 0 placements passed `placeScore` in all 180 near tries. The far step then placed a lap at opening 1.152, size
0.197, tier 2, with its nearest gate 41.5 m away. The control seed rk5t19 found its lap by the anchor only at the very
last size (opening 1.536, size 0.063: 7 placements, gate 1 3.8 m): the medina by [0, 2, 0] holds a beginner lap only at
the smallest size and only for some lap shapes, so whether a press lays here or 41 m away depends on the seed's shape.
Two more paths can lay a Here course away from the pilot: `routeOverScan` (a Here ask with no lap laid as a whole scan
ask) and the walk's own `asksOf` (compact, then the same ask 'wide').

(c) The share, on the base generator (packages/ identical to 62e07d7d). Command: `cd tools/bench && npx tsx
src/gen-quality.ts --set quick --sweep here --seeds 67 --jobs 10 --temp U:/Temp/gsfpv-train4/fix-gen3 --out
U:/Temp/gsfpv-train4/fix-gen3/sweep-base --evidence ../../evidence/2026-11-19/fix-gen3/here-sweep-base-62e07d7d.json`
(28 min, exit 1: 1 far course). The dialog's Here (spread compact, generation 3, the splat map, the page's craft
pavo20pro-3s, no deadline cut met) at three places a scan (set.json: the spawn, the good and the poor anchor), 71 seeds
each (67 fixed spread seeds and the four live ones iviw32, rk5t19, jbfukg, rm9vad): 213 courses a scan and level, 1278 in
all. Far: gate 1 farther than 10 m (flat) from the anchor the course grew from (anchorOf: the asked place, moved to the
nearest allowed tile at a poor anchor).

| scan | level | courses | far share | worst gate 1, m | refusals | open courses | another gate in the 6 m cone | another gate before START |
|---|---|---|---|---|---|---|---|---|
| eb5f51dc | beginner | 213 | 0 | 7.02 | 0 | 0 | 1.000 | 0.746 |
| eb5f51dc | medium | 213 | 0 | 7.16 | 0 | 0.014 | 0.920 | 0.150 |
| eb5f51dc | pro | 213 | 0 | 7.10 | 0 | 0 | 0.761 | 0.413 |
| 887f27aa | beginner | 213 | 0.005 (1: iviw32 at the spawn) | 41.51 | 0 | 0 | 0.995 | 0.991 |
| 887f27aa | medium | 213 | 0 | 2.55 | 0 | 0.014 | 1.000 | 0.869 |
| 887f27aa | pro | 213 | 0 | 2.47 | 0 | 0 | 1.000 | 0.357 |

So a pilot pressing Here, Beginner at the Tunis spawn meets the far course about once in 71 presses (1 of 71 seeds
there; 0 of 142 at the good and poor anchors); no other scan, level or place met it in this sweep. Its rule is (b), so
any seed whose lap shapes find no placement by the anchor lays far; the sweep's share is a measure, not a bound.

(d) The start pose. Measure (gen-quality-here.ts `gatesInCone`): the start pose's heading (yaw 0 to -z) is the camera's
axis; another gate counts when its centre is within 6 m of the start and the angle from the axis to its centre is at most
45 deg plus the frame's angular half size atan(frame radius / distance). Within 6 m almost every course has one (column
'6 m cone'): the laps here are shrunk (887f27aa's spawn holds a beginner lap only at size 0.063, 12 gates within 2.6 m
of the start), so gate 2 and the following gates stand 1-3 m behind gate 1 in view, by design. The review's DOUBT is the
stricter case, 'another gate's frame right before the camera, hiding half of the START gate': another gate in the cone
NEARER the start than gate 1 (column 'before START'). Its share is far above zero: 0.15 to 0.99 a level. Example
(887f27aa spawn, medium, seed 1141340654): gate 1 1.50 m ahead, gate 12 1.17 m at 9 deg and gate 11 1.09 m at 19 deg,
the lap closing round the start. S3 repairs it (the share is above zero).

(e) The 6 quick breaks ('887f27aa refusal', Add here at the good anchor [35.47, 2, 30.4], every level and spread) do
NOT share the cause of (b). Their kept course is laid Here at the spawn first, and that course stands by the pilot:
`npx tsx src/fix-gen3-repro.ts 887f27aa g3.1.bc.0.2.0.m2 ... g3.1.pw.0.2.0.m2` lays gate 1 3.76, 0.28, 0.24 (Here) and
1.80, 0.40, 0.00 m (whole scan) from [0, 2, 0]. The Add here part is then asked 46.7 m from that kept lap, behind houses;
Add here never enters the route block (`request.generation === 3 && !keep`), the walk lays the part by the good anchor and
`joinCourses` finds no splice leg that sweeps free: `no-join` (docs/course-levels.md 'Where the walk still comes'). A
different place, a different rule: S3 answers it.

Notes for S2 (the design of the repair, decided there): the far course comes from three places of a Here ask (the
`farther` step of `layByRoute`, `routeOverScan`, the walk's whole scan ask in `asksOf`); a generation 3 address laid far
today (g3.iviw32.bc.0.2.0.m2) changes under any repair, so the established way is a new generation for new asks. A
generation 4 address must also be accepted by apps/fly/src/rooms/race.ts (`/^g[23]\./`, not this lane's file) and by the
probes' link regexes.

## S2 findings

The repair (packages/tracks): a new generation, 4, link `g4.`; `ROUTE_GENERATION` is 4, so every course the page asks
now is generation 4. A Here ask of generation 4 (compact, not voxels only, no kept course) carries a `HereBound` (plan.ts:
the first anchor, anchorOf at the map's first step). Every step that lays it asks `hereHolds` (gate 1 within
`ANCHOR_GATE_M` 10 m of that anchor over the ground) before it keeps a course: layByRoute's near and far laps (and so
routeOverScan and the open course, which call it, the map's looser steps included) and the walk's `lay`. When a course was
refused for that alone and nothing else was laid, planCourse answers `{ ok: false, reason: 'not-here' }`. A `g3.` or
`g2.` link carries no bound: it lays what it laid, gate for gate.

What a pilot sees on 'not-here' (no new screen: the course box of 'no room', progress-box.ts, with the dialog's
`notHereModel`): "No course of this level fits round the drone here. Fly to a more open place, press key Esc, then key
Shift+G. Or build it over the whole scan" and one button "Build over the whole scan" (the same level and seed, spread
wide; course.ts). New keys `course.gen.notHere`, `course.gen.notHereWide` in en, es, pl, ru. The worker's `PlanNote`
carries the new reason (apps/fly/src/course/worker.ts, one type line).

The far seed: `g4.iviw32.bc.0.2.0.m2` lays 13 gates, gate 1 2.73 m from the pilot (the far step's lap from a centre
by the anchor); `g3.iviw32.bc.0.2.0.m2` still lays its 11 gates, gate 1 41.51 m (`fix-gen3-repro.ts`, and the test).

Tests (each fails on the base, NEG OK: `neg_control.py --repo . --ref 62e07d7d --files packages/tracks/src/plan.ts
packages/tracks/src/request.ts apps/fly/src/course/generate-dialog.ts packages/i18n/locales/fly/course/{en,es,pl,ru}.json
-- npx.cmd vitest run packages/tracks/test/here-bound.test.ts tools/bench/test/fix-gen3-dialog.test.ts
tools/bench/test/fix-gen3-here.test.ts`): here-bound (the codec g2/g3/g4, the bound's conditions, its measure),
fix-gen3-dialog (the box in four languages, its press asks wide), fix-gen3-here (887f27aa: g4.iviw32 by the pilot or
not-here; g3.iviw32 still 11 gates at 41.51 m; skipped where the scan cache or the mass map is missing, so not in CI).
Tests that wrote 'a new course is generation 3' now say 4 (request.test.ts, generate-dialog.test.ts).

The sweep again on head 105a69ec (the same command as S1 with --out .../sweep-s2, 25.7 min, exit 0, GEN-QUALITY here
PASS; evidence/2026-11-19/fix-gen3/here-sweep-s2-105a69ec.json):

| scan | level | courses | far share (base) | far share | worst gate 1, m (base) | worst gate 1, m | refusals | open courses |
|---|---|---|---|---|---|---|---|---|
| eb5f51dc | beginner | 213 | 0 | 0 | 7.02 | 7.02 | 0 | 0 |
| eb5f51dc | medium | 213 | 0 | 0 | 7.16 | 7.16 | 0 | 0.014 |
| eb5f51dc | pro | 213 | 0 | 0 | 7.10 | 7.10 | 0 | 0 |
| 887f27aa | beginner | 213 | 0.005 | 0 | 41.51 | 3.85 | 0 | 0 |
| 887f27aa | medium | 213 | 0 | 0 | 2.55 | 2.55 | 0 | 0.014 |
| 887f27aa | pro | 213 | 0 | 0 | 2.47 | 2.47 | 0 | 0 |

No course of the sweep met 'not-here' (0 refusals in 1278): every far lap the bound refused was followed by a lap by the
pilot. The refusal path is covered by the unit tests only. The cone columns did not change (S3 answers them).

Addresses: generation 4 is the established way (a new generation for new asks, as n-route2 did with g3 against g2), so no
released address changes its gates: `g3.` and `g2.` links carry no bound and the code they run is unchanged.
**A release blocker outside this lane's files**: apps/fly/src/rooms/race.ts `parseCourse` takes `/^g[23]\./` only; a
host's `g4.` course is then no course for the guests (null), as `g3.` was before int4 car 10. One character:
`/^g[234]\./`, and the seam test of int4-car10-seams.test.ts for a `g4.` id. The room server's COURSE_RE
(apps/rooms/protocol.py) is opaque and takes it; share/flight-link.ts takes `g[0-9]`.

## S3 findings

The start pose. On a closed lap the last gate stands on gate 1's own approach line, so any start farther back than the
last leg looks at it (and on 887f27aa's shrunk laps, legs about 0.5 m, START_MIN_M 1.5 m is always farther). Farther
back never helps. An offline what-if over the S2 sweep's 1278 courses (U:/Temp/gsfpv-train4/fix-gen3/cone-what-if.ts, no
walls) of 'another gate before START', moving the start along the approach line:

| scan level | now | 3 m | 1.5 m | 1 m | 0.5 m | search down to 0.25 m (clean share) |
|---|---|---|---|---|---|---|
| 887f27aa beginner | 1.000 | 1.000 | 1.000 | 0.995 | 0.343 | 1.000 |
| 887f27aa medium | 0.869 | 0.986 | 0.869 | 0.568 | 0.146 | 0.986 |
| 887f27aa pro | 0.357 | 0.615 | 0.357 | 0.221 | 0.136 | 0.925 |
| eb5f51dc beginner | 0.746 | 1.000 | 0.235 | 0 | 0 | 1.000 |
| eb5f51dc medium | 0.150 | 0.554 | 0.150 | 0.033 | 0 | 1.000 |
| eb5f51dc pro | 0.413 | 0.695 | 0.413 | 0.291 | 0.113 | 0.977 |

The repair (route.ts `startPose`): the old pose stays whenever no other gate stands before START in the cone (so most
courses keep their start to the millimetre); else the start moves nearer gate 1 on the same line (the ladder's shorter
parts, then 0.25 m steps from START_MIN_M down to START_FLOOR_M 0.25 m) to the first place with no such gate and a clear
way to gate 1. The gates never move, so no address changes its gates; the start of a `g3.` course changes only where a
gate stood before START. The measure is one function (`gatesInStartCone`), used by the generator and by gen-quality's
sweep.

The sweep on head 8e9dea3e (the same command as S1, --jobs 16, --out .../sweep-s3, 30 min, exit 0, GEN-QUALITY here PASS):

| scan level | far share | worst gate 1, m | refusals | open | another gate in the 6 m cone | another gate before START (base, now) |
|---|---|---|---|---|---|---|
| eb5f51dc beginner | 0 | 7.02 | 0 | 0 | 1.000 | 0.746, 0.005 |
| eb5f51dc medium | 0 | 7.16 | 0 | 0.014 | 0.920 | 0.150, 0.033 |
| eb5f51dc pro | 0 | 7.10 | 0 | 0 | 0.582 | 0.413, 0.056 |
| 887f27aa beginner | 0 | 3.85 | 0 | 0 | 1.000 | 0.991, 0.014 |
| 887f27aa medium | 0 | 2.55 | 0 | 0.014 | 1.000 | 0.869, 0.089 |
| 887f27aa pro | 0 | 2.47 | 0 | 0 | 0.953 | 0.357, 0.080 |

Run 3: the rest of the start pose came from two measures, not from the walls. The generator sized a frame by its opening
(openingM / 2); the sweep gave a square a default 0.6 m; and the sweep measured the plan's track.start while the page
flies from courseStartPose. One measure now (route.ts frameRadiusOf, the frame's outer edge; the sweep row's `start` is
courseStartPose). The sweep on 5e59bef7 (25.8 min, exit 0, GEN-QUALITY here PASS), 'another gate before START' at the
page's start:

| scan level | far share | worst gate 1, m | another gate before START (base, 8e9dea3e, 5e59bef7) | left (anchor) |
|---|---|---|---|---|
| eb5f51dc beginner | 0 | 7.02 | 0.746, 0.005, 0 | - |
| eb5f51dc medium | 0 | 7.16 | 0.150, 0.033, 0 | - |
| eb5f51dc pro | 0 | 7.10 | 0.413, 0.056, 0.023 | 5 (all at the poor anchor) |
| 887f27aa beginner | 0 | 3.85 | 0.991, 0.014, 0 | - |
| 887f27aa medium | 0 | 2.55 | 0.869, 0.089, 0.009 | 2 (spawn) |
| 887f27aa pro | 0 | 2.47 | 0.357, 0.080, 0.075 | 16 (spawn) |

(The 8e9dea3e column was measured with the old sweep measure; 5e59bef7's with the one measure.) Every one of the 23 keeps
the 1.5 m start: no nearer place helps (see LEFT 3d: a square frame 0.22-0.34 m before START on its approach line).

Add here on 887f27aa (the 6 quick breaks), `tools/bench/src/fix-gen3-join.ts 887f27aa 35.47,2,30.4` (the kept course laid
Here at the spawn as gen-quality does, then the walls at its margin on a 1 m grid, heights 1-4 m; 'sight': free points on
the pilot's half that a straight leg from a kept gate reaches, free and at most MAX_LEG_M 60 m; 'reach': a flood of free
space from the kept gates):

| level spread | kept gates | kept course to the pilot, m | add | straight leg reaches nearest the pilot, m | free path to the pilot, m |
|---|---|---|---|---|---|
| beginner compact | 12 | 41.23 | no-join | 27.76 | 53.5 (to 0.62 m) |
| beginner wide | 12 | 42.79 | no-join | 25.52 | 52.5 (to 0.62 m) |
| medium compact | 8 | 42.04 | no-join | 24.28 | 50.3 (to 0.62 m) |
| medium wide | 8 | 42.06 | no-join | 24.81 | 50.6 (to 0.62 m) |
| pro compact | 13 | 41.34 | no-join | 25.79 | 55.2 (to 0.62 m) |
| pro wide | 16 | 40.73 | no-join | 25.79 | 55.2 (to 0.62 m) |

So a join by the generator's rule (one straight free leg each way, extend.ts joinCourses) would need the added part to
reach 24-28 m from the pilot toward the course: that is not 'here'. Free space does connect the two (a 50-55 m path
round the houses), so a join over a path of new gates is possible in principle; that would be a new feature of Add here,
not a repair (for the lead). The page's answer to this refusal has its way on (course.addNone: "No new gates join the
course here. Fly nearer to the course, press key Esc, then key Shift+G. Or choose Here for a new course").

Run 4: the lap turned (generation 4, startOnStraight `turn`, see Status LEFT 3d). The sweep on 8da33a40 (the same
command, --jobs 16, --out .../sweep-s3d):

| scan level | far share | worst gate 1, m | another gate before START (base, 5e59bef7, 8da33a40) |
|---|---|---|---|
| eb5f51dc beginner | 0 | 7.02 | 0.746, 0, 0 |
| eb5f51dc medium | 0 | 7.16 | 0.150, 0, 0 |
| eb5f51dc pro | 0 | 7.21 | 0.413, 0.023, 0 |
| 887f27aa beginner | 0 | 3.85 | 0.991, 0, 0 |
| 887f27aa medium | 0 | 2.55 | 0.869, 0.009, 0.005 (1) |
| 887f27aa pro | 0 | 2.47 | 0.357, 0.075, 0.005 (1) |

Refusals 0, open courses as before (0.014 for medium on both scans). The 2 left, the lap as laid because no turned lap
had a clean start that passed the checks: 887f27aa spawn medium 134846037 (9 gates curling in about 2 m, legs 0.24-1.0
m: every gate's start sees a neighbour, measured by the one-off at each of the 8 turns) and 887f27aa good pro 2222926690
(gate 13, a ring 0.26 m before START on its line; which check refused its turns was not traced). The eb5f51dc pro
worst gate 1 grew 7.10 -> 7.21 m (a turned lap; still within the 10 m bound, which every turn is checked against).
The DOUBT of fact 3 is closed for 1276 of 1278 courses; the 2 are named above.

## S4 findings

The page needs nothing stored to lay a course: `?scene=<id>&course=<address>` opened in a fresh browser context lays that
address's course (the probe's step 4 did it already). So the check now lays the same courses at every run
(n-route2-accept.mjs `FIXED`, the seeds the live check met at the releases of cars 10 and 11, in generation 4):

| scan | address | kind | local (3 runs) | live (before this lane) |
|---|---|---|---|---|
| 887f27aa | g4.iviw32.bc.0.2.0.m2 | here, beginner | PASS (13 gates, gate 1 2.73 m in Node) | FAIL (no g4 address) |
| 887f27aa | g4.rk5t19.bc.0.2.0.m2 | here, beginner | PASS | FAIL |
| 887f27aa | g4.qu71kv.pc.-15.13.38.m2 | here, pro | PASS | FAIL |
| 887f27aa | g4.1gbb5m.pc.0.2.5.m2 | here, pro | PASS | FAIL |
| 887f27aa | g3.iviw32.bc.0.2.0.m2 | shared: 11 gates, gate 1 41.51 m | PASS | PASS (the same course) |
| eb5f51dc | g4.udjcdv.bc.-9.6.-21.m2, g4.dolkku.bc.-9.6.-21.m2 | here, beginner | PASS | not run (read only, one scan is enough) |
| eb5f51dc | g4.1v0y1s.pc.-11.7.-21.m2, g4.xfl9sc.pc.-11.7.-21.m2 | here, pro | PASS | not run |

Each 'here' step runs the checks of the mouse steps for its level (gate 1 within 10 m of the address's anchor, the craft on
the straight before gate 1 facing it, the light path of its level, every gate on a tile both maps allow) and names the
course id it got. The mouse steps (the dialog, Here, Build at Beginner and Pro; Share; the dark field) keep every assert;
they now ask generation 4. A run takes about 1.5 min a scan locally (render off). Evidence: s4-accept-local-r1-*.json,
s4-accept-live-887f27aa.json (22 requests aborted there: analytics and non-GET; nothing saved).

## S5 findings

`cd tools/bench && npx tsx src/gen-quality.ts --set full --temp U:/Temp/gsfpv-train4/fix-gen3 --out
U:/Temp/gsfpv-train4/fix-gen3/full-s5` on fc779ec2: exit 1, 33 breaks (car 10's tree: 41). By scan, against car 10:

| scan | car 10 | now | the breaks now and their owner |
|---|---|---|---|
| 70b50d42 | 12 | 10 | legsInWallsPath 4 (spawn medium x2, Add here medium x2) and gate1ToUsableM 6 (poor, 12.3-14.3 m): n-route2 / w1-forbid, as named at car 10 |
| 39e63ce9 | 4 | 2 | gate1ToAnchorM 10.06 m (good pro compact and wide): n-route2, as named |
| eb5f51dc | 0 | 0 | |
| 887f27aa | 7 | 1 | legsInWallsPath 2 legs (poor pro wide): n-route2, as named; the 6 'refusal' (this lane's) are gone: S3's proved expectation |
| 2f1ddf5f | 12 | 12 | gate1ToAnchorM 31-37 m (good, every level and spread, and Add here): the anchor's rule (anchorOf), see below |
| 9baef54b | 6 | 8 | gate1ToUsableM 5 (poor): w1-forbid, as named; poor medium wide level.turn 112.5, level.radius 0.08, level.climb 1.6: a load artifact, see below |

The 3 level breaks of 9baef54b poor medium wide: in the full run that case was laid by the walk after 74.5 s (the route's
own time slice, `routeStepAt` / ROUTE_SHARE, ran out while the gate run loaded the CPU). The same scan alone, generation 4
(`--scans 9baef54b --no-here`): laid by the route in 42.1 s, 6 breaks (all gate1ToUsableM; s5-full-9baef54b-g4-alone.json);
generation 3 alone: the same 6 (s5-full-9baef54b-g3-alone.json). So with a quiet CPU the full set has 31 breaks. Still a
real property, not this lane's: on a slow machine the route's deadline gives a beginner-unfriendly walk course (n-route2).

The finding: Here far from the place ASKED. The Here bound (S2) measures gate 1 from planCourse's first anchor, `anchorOf`:
the pilot's place, or, when the map forbids that tile, the nearest allowed tile. The full run's Here cells (4 live seeds a
place and level; script U:/Temp/gsfpv-train4/fix-gen3/asked.mjs) measured from the place asked: 99 of 108 cells hold
every gate 1 within 10 m; the 9 others are 2f1ddf5f good [84.3, 13.7, -72.3] (12 of 12 courses, 36.2-40.0 m: the map
moves the anchor about 36 m although the judge ranks the place 1) and the poor places of 70b50d42 (12 of 12, 14.8-16.7 m)
and 9baef54b (9 of 12, 10.2-16.7 m), where the move is the design (w1-anchor: a pilot in a badly scanned place gets the
course at the nearest usable tile). The S1-S2 sweep measured from the same moved anchor, so it did not show these. Not
repaired here: measuring the bound from the asked place would answer 'not-here' at those places, which changes w1-anchor's
documented rule for poor places and the gen-quality set's poor-anchor expectations (gate1ToUsableM cases become refusals,
refusalsMax 0): a decision for the lead (For the lead).

## What the owner does

1. Open scan 887f27aa (Tunis), press key Esc, then key Shift+G; choose Beginner, Here, press Build: gate 1 stands a few metres ahead of the drone, every press (the old 41 m course is gone); the course link starts with `g4.`.
2. Where no lap of the level fits round the drone, the course box says "No course of this level fits round the drone here..." with one button, "Build over the whole scan".
3. An old shared link (`g3.` or `g2.`) opens the very course it opened before, gate for gate.

## Claims

1. A Here course of generation 4 never lays gate 1 farther than 10 m from the anchor it grew from (`anchorOf`: the
   pilot's place, or the nearest allowed tile when the map forbids that place): there, or the box 'not-here'.
   `npx vitest run packages/tracks/test/here-bound.test.ts tools/bench/test/fix-gen3-here.test.ts`: 6 passed (S2).
   Measured from the place ASKED it does not hold where the map moves the anchor: 2f1ddf5f good 36-40 m, poor places
   10-17 m (S5 findings; a decision for the lead).
2. The far share is 0 on every scan and level of the quick set (1278 courses): `cd tools/bench && npx tsx
   src/gen-quality.ts --set quick --sweep here --seeds 67 --jobs 10 ...`: GEN-QUALITY here PASS, exit 0 (S2).
3. A released `g3.` address lays its course gate for gate: fix-gen3-here.test.ts 'the shared address g3.iviw32': passed.
4. A Here course's start sees no other gate before START on 1276 of 1278 sweep courses (was 0.15-0.99 a level on the
   base): the sweep command of claim 2 on 8da33a40, exit 0, 'before START' 0 / 0.005 a cell (S3 findings, run 4); the
   turned lap: `npx vitest run packages/tracks/test/route-start.test.ts` passed (NEG OK against f05ea513).

5. gen-quality fails a far Here course by its threshold (hereFarShareMax 0): `npx vitest run
   tools/bench/test/gen-quality.test.ts` 28 passed (NEG OK against 5c069e30); `cd tools/bench && npx tsx src/gen-quality.ts
   --set quick`: PASS, 0 breaks, exit 0 (S4); with `--sweep here --seeds 0 --generation 3 --scans 887f27aa`: FAIL here.far.
6. The release check lays the same courses every run: `node tools/bench/scripts/n-route2-accept.mjs
   http://localhost:<port>/en <scan> <out.json> <forbid map> <density map>` on a release build of 29482fff: 3 of 3 PASS on
   887f27aa and eb5f51dc; against https://gsfpv.flyreelstudio.eu/en (887f27aa): FAIL 2, 3, 4, 6.1-6.4 (S4).

## Not verified

No person, phone or real controller took part. The 887f27aa test needs the local scan cache and the mass map (skipped in
CI). No course of the sweep reached 'not-here'; the page's box for it is checked by unit tests only: no course of the browser runs of S4 met it either. The live run of S4
was on 887f27aa only; eb5f51dc's steps were not run against the live site. S5: the vitest gate on fc779ec2 had one timing
failure (app-dji-rc2.test.ts, under the full set's CPU load; it passes alone), so the whole vitest gate was not seen green
in one run on the final tree; the full set ran once beside other work (its 3 level breaks were load, shown by a quiet rerun).

## For the lead

- Cause: for Here, when no lap of the seed's shape fitted by the pilot, layByRoute's `farther` step laid the lap anywhere in the wide zone (g3.iviw32 on 887f27aa: 41.51 m); repaired as generation 4 (link `g4.`): every step keeps a Here course only with gate 1 within 10 m, else the answer 'not-here'.
- Far share, Here, 213 courses a cell (3 places x 71 seeds): base 887f27aa beginner 0.005 (41.51 m), every other cell 0; head 0 in all 6 cells (worst 7.16 m).
- Not fitting here: the course box 'no room' with the text course.gen.notHere and one button "Build over the whole scan" (same level and seed, wide); no new screen; no course is laid elsewhere silently.
- Shared addresses: no `g2.`/`g3.` address changes its gates (no bound on them; test fix-gen3-here.test.ts 'the shared address g3.iviw32': 11 gates, 41.51 m).
- Outside the lane's named files, done at S5 because the gates caught it: apps/fly/src/rooms/race.ts `parseCourse` took `/^g[23]\./` only, so a host's `g4.` course was no course for the guests; now `/^g[234]\./`. Proof: n-level2's own seam test tools/bench/test/level-places.test.ts 'a room: the guests ... lay the host's Pro course' (NEG OK against HEAD a29bd8e3 --files race.ts).
- Files outside packages/tracks: apps/fly/src/course/generate-dialog.ts, apps/fly/src/app/builtin/course.ts, apps/fly/src/course/worker.ts (one type line: the reason 'not-here', not named in the prompt), packages/i18n/locales/fly/course/{en,es,pl,ru}.json (2 keys), docs/course-levels.md, deploy/live-checks.sh (nroute2 comment only), tools/bench (gen-quality, n-route2-accept.mjs, fix-gen3-*.ts one-offs, tests). Deploy: page only.
- Live check: n-route2-accept (`LIVE_ONLY=n-route2-accept bash deploy/live-checks.sh <outdir>`); against today's live site it FAILS steps 2, 3, 4 and 6.1-6.4 on 887f27aa (no g4 there): the lane's negative control, until this lane is released.
- gen-quality: `--set quick` exit 0 (was 6 breaks, '887f27aa refusal': the Add here refusal proved right, its expectation named in set.json and the ledger; refusalsMax unchanged); new threshold hereFarShareMax 0. `--set full`: 33 breaks against 41 (31 with a quiet CPU; 3 were 9baef54b's route deadline under load), every one named with its owner in 'S5 findings'; none is this lane's.
- DECISION NEEDED: when the map forbids the pilot's own tile, `anchorOf` moves the anchor to the nearest allowed tile and the Here bound is measured from there. On 2f1ddf5f's good place (judge rank 1) every Here course lays gate 1 36-40 m away (12 of 12); at poor places 10-17 m (w1-anchor's design). The owner's rule ('the map only forbids, it never pulls the course away') says: measure the bound from the asked place, so these give 'not-here' with the whole-scan button. That changes w1-anchor's poor-place rule and gen-quality's poor-anchor expectations, so it was not done here.
- Start pose: 'another gate before START' 0.15-0.99 a level on the base, 2 of 1278 now (887f27aa medium, a 9-gate lap curling in 2 m has no clean turn).
- Not verified: no person or phone; the 'not-here' box only by unit tests (no sweep course met it); eb5f51dc's steps not run live.

## Cost notes

- S1 (about 45 replies): the base sweep (28 min, 1278 plans) and finding why a seed lays far (a temporary counter in
  layByRoute) took the most. A CPU profile showed 70 % of a plan is the free space flood; it depends on the seed through
  the lap reach, so it cannot be cached exactly. Cheaper next time: run the sweep with --seeds 0 (the live seeds) as a
  smoke test, then the full sweep in the background.
- S2 (about 45 replies): the page side (a new reason through the worker, the box, four locale files) and two waits on
  the 26 min sweep took the most. Cheaper: start the sweep right after the generator change, before the page side.
- S3 run 2 (about 37 replies, LANE-STAGE-LEFT): waiting on the 30 min sweep and two join plans took the most wall time;
  the bash PATH lacked node 22 at first (vitest failed to start). Cheaper: export the PATH line of the common rules first.
- S3 run 3 (about 40 replies, LANE-STAGE-LEFT): finding that the generator, the sweep and the page each had their own
  start or frame size; the 26 min sweep. Cheaper: measure what the page does (its own call), never a copy of it.
- S3 run 1 (about 40 replies, LANE-STAGE-LEFT): the join proof (6 plans, 2-7 min each, a background job cut at 10 min) and finding that moving the start back never helps took the most. Cheaper: run long one-offs as parallel detached jobs from the start, and test a start rule offline on the sweep's rows before coding it.
- S4 (about 30 replies, done): a quoting slip in a scripted edit (a RegExp in a template string) and waiting on the
  quick set (13 min) took the most. Cheaper: start the long quick run right after the gen-quality commit (done), and
  write small edits with the Edit tool rather than a patch script.
- S3 run 4 (about 30 replies, done): the 25 min sweep and a false alarm (an evidence list capped at 10 names hid a case
  that was already there). Cheaper: print every block case uncapped in the sweep's own log.
- S5 (about 45 replies, done): the gates caught race.ts's g4 gap (a targeted vitest in S2 missed it: run `vitest
  --changed` after a new link form), and the full set's new breaks had to be told from load (a second quiet run of one
  scan). Cheaper: never run the gates beside the full set; measure Here from the place asked from the first sweep.
- Independent check (about 35 replies): the seed sweep (1200 plans, 40 min with 24 shards) and gen-quality quick (13 min)
  took the most wall time. Cheaper: one shared Node harness that lays a link list with the base and the head generator.

## Review

Verdict: HOLD (independent check, head 5145b52d; full text U:/Temp/gsfpv-train4/reviews/fix-gen3.md).
- PROVEN, holds: plan.ts planCourse measures the Here bound from anchorOf's MOVED anchor. On 2f1ddf5f at [84, 14, -72]
  every Here course (g4 as g3, 12 of 12 seeds) lays gate 1 36.58-38.49 m from the place asked. A release build moved the
  drone 34.71 m with no box. This is the same symptom as car 12; it is not worse than live, but it breaks the owner's
  rule of 2026-11-25. hereFarShareMax cannot see it (it measures from the same moved anchor). The fix (bound from
  request.anchor) undoes w1-forbid's anchor rule and n-route2-accept step 5's expectation: a decision for the lead.
- Fine: my own sweep, 300 seeds x beginner and pro on 887f27aa and 7a475d38, has far share 0 (worst 5.51 m), no
  refusals. gen-quality quick PASS 0 breaks, exit 0. 7 shared g3 addresses have the same gates on base and head; DOUBT:
  2 of them get a new start pose (startPose's cone step applies to every generation). No threshold softened. The
  accept-check asserts are kept, with no retry and fixed addresses. Five mouse presses on 887f27aa: gate 1 at 0.2-2.72 m.
  Negative control: a scratch build with the bound off FAILS n-route2-accept step 6.1 (41.51 m).
- Not checked: the 'not-here' box in a browser (no place produced it); the full set; the gates (no code changed).
