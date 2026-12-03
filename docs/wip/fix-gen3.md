# fix-gen3: Here is here (train 5, car 12)

Base (the OLD of every diff and negative control): origin/main 62e07d7d (62e07d7dbca9fa54ab6df74374a4bd63b43fe64c).
Work copy C:/dev/gsfpv-t7-n-route, branch fix-gen3. Temp U:/Temp/gsfpv-train4/fix-gen3.

## Status

- [ ] S1 THE NUMBERS, no repair: (a) the far course reproduced without a browser; (b) the rule that moved it; (c) the
  Here seed sweep in gen-quality, the table below, the JSON under evidence; (d) the start pose cone share; (e) which quick
  breaks share the cause.
  - [x] (a) reproduced: `cd tools/bench && npx tsx src/fix-gen3-repro.ts 887f27aa g3.iviw32.bc.0.2.0.m2 --why` lays
    the very course of the live log: 11 gates, version 6.bc.v3, gate 1 41.51 m from [0, 2, 0], laid by `layByRoute`
    itself (opening 1.152); the control seed g3.rk5t19 lays 12 gates, gate 1 3.76 m (as on the live site).
  - [x] (b) the rule: see 'S1 findings'.
  - [ ] (c) sweep, (d) cone, (e) quick breaks.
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

## What the owner does

(written at S5)

## Claims

(written as the stages land)

## Not verified

No person, phone or real controller took part.

## For the lead

(written at S5)

## Cost notes

- S1: a CPU profile showed 70 % of a plan is the free space flood (seed dependent through the lap's reach, so not
  cacheable exactly); the sweep runs plans in parallel children instead.
