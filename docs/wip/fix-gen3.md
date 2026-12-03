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
- [ ] S2 HERE IS HERE: the repair, a unit test with seed iviw32 that fails on the base, the sweep again (far share 0).
- [ ] S3 ADD HERE ON 887f27aa AND THE START POSE.
- [ ] S4 A GATE THAT TESTS THE SAME COURSES EVERY RUN.
- [ ] S5 THE ACCEPTANCE.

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

## What the owner does

(written at S5)

## Claims

(written as the stages land)

## Not verified

No person, phone or real controller took part.

## For the lead

(written at S5)

## Cost notes

- S1 (about 45 replies): the base sweep (28 min, 1278 plans) and finding why a seed lays far (a temporary counter in
  layByRoute) took the most. A CPU profile showed 70 % of a plan is the free space flood; it depends on the seed through
  the lap reach, so it cannot be cached exactly. Cheaper next time: run the sweep with --seeds 0 (the live seeds) as a
  smoke test, then the full sweep in the background.
