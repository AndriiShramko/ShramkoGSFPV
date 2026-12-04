# Course levels: how a generated course is laid by level

The owner's brief (t7, items 3 and 4): a course is beginner, intermediate (medium) or professional, and it is a continuous
path with turns one can fly. Since lane n-route2 the page asks every generated course path first (**generation 3**; since
lane fix-gen3 **generation 4**, the same with a Here ask bound to the pilot, below): the level's
route is laid first (the route curve, then the gates on it); the old walk (generation 2) is only the fallback when no
route of the level can be laid. The code: `packages/tracks/src/route.ts` (the level table, the route curve, its limits)
and `packages/tracks/src/plan.ts` (`planCourse`, `layByRoute`, `routeOverScan`). The measure: `docs/gen-quality.md`.

## The level table

`LEVEL_TABLE` in `route.ts`, at the 5 inch scale. `levelLimits` scales every length (radius, straight, clearance, climb)
by the flown craft's size against the 5 inch craft; turns are never scaled.

| | beginner | medium | professional |
|---|---|---|---|
| largest turn leg to leg | 35 deg (at most 2 soft turns up to 50) | 90 deg | 180 deg (at least 2 of 120 or more) |
| smallest radius | 8 m | 4 m | 2 m |
| straight before a gate | 6 m | 3 m | 0 (the start keeps 1.5 m) |
| largest climb gate to gate | 0.5 m, no dives | 2 m, no dives | 6 m, dives |
| clearance round the path | 2.0 m | 1.2 m | 0.6 m |
| gate opening (x the standard gate) | 1.5 | 1 | 0.8 |
| gates a closed lap | 11-13 | 8-12 | 12-20 |
| lap length | 200-320 m | 120-250 m | 200-500 m |
| open course: gates | 5-7 | 6-8 | 8-12 |
| open course: length | 60-120 m | 60-160 m | 80-250 m |
| elements | straight, wide arc, soft S | slalom, corner, chicane, climb | hairpin, dive gate, split-S, tight slalom, pole and flag |

Why a beginner lap has 11-13 gates and 200-320 m while the brief said 5-7 gates and 60-120 m: a closed lap turns 360 deg;
at 35 deg a leg it needs at least 11 legs, each a 6 m straight out, an arc of 8 m radius and a 6 m straight in (n-route S4
calibration). The brief's own row stands as the beginner's **open** course, which turns no full circle. The medium and
professional open rows are estimates (the closed row less the closing corners).

The level a pilot chooses is one value: the dialog's level (key Shift+G) and the setting `course.level` (default
beginner) are the same field of the request (`REQUEST_DEFAULTS.level`, `courseAsk` in `packages/tracks/src/request.ts`).

## Where a course grows from

Every course grows from the **anchor**, the pilot's place (`anchorOf`): its laps are grown from the gate cells nearest the
anchor (one gate on such a cell, within `ANCHOR_GATE_M` 10 m), and gate 1 is the gate nearest the anchor. A placement is
scored by that distance alone: the voxel roughness neither filters nor scores. With the splat mass map (lane w1-forbid)
a gate stands only on an allowed tile (mass at least the map's median); the map's looser steps (`FORBID_LADDER` 1, 0.5,
0.25, then no map) come only after the stricter ones failed. The craft starts on the straight before gate 1
(`startOnStraight`).

A lap by the anchor at a smaller gate opening beats a far lap at a larger one: the far laps of every opening are tried
only when no opening holds a lap by the anchor.

## How a small scan shrinks the lap

The lap shrinks by `SCALE_STEP` 0.85 a step, down to 0.85^17 (0.063) of the level's size, when the free space has no room
for it (`routeSizes`). The level's turns and climbs never change; the smallest radius and the straight shrink with the lap
(`shrunkLimits`). The clearance stays the level's down to `TINY_SCALE` (0.85^10 = 0.197) and shrinks below it, so a
21 m room holds a beginner lap of about 10 m for a whoop. Laps under `TINY_SCALE` are tried last, smallest opening first
(`routePasses`). A shrunk course stores its scale in `generator.params.scale`; its route is drawn and judged by
`courseRouteLimits`, the same limits it was laid with.

## Compact (Here) against whole scan

- **Here** (`spread: 'compact'`): the level's lap at the largest size that holds a gate by the anchor. When the anchor's
  zone holds no lap, the same ask is laid over the whole scan (`routeOverScan`) before anything else; the version letters
  stay the asked ones.
- **Here is here** (lane fix-gen3, **generation 4**, link `g4.`, what the page asks since then): every step that lays a
  Here ask (the near and far laps, `routeOverScan`, the open course, the walk) keeps a course only when its gate 1 stands
  within `ANCHOR_GATE_M` 10 m of the anchor over the ground (`HereBound`, `hereHolds`). When courses of the level fit only
  farther away the plan answers `not-here`: the course box says no course of this level fits round the drone, tells the
  pilot to fly to a more open place and press key Shift+G, and its one press builds the same course over the whole scan
  (`course.gen.notHere`). The course is never laid elsewhere by itself: generation 3 laid `g3.iviw32.bc.0.2.0.m2` on
  887f27aa with gate 1 41.5 m from the pilot (its far step, any centre of the wide zone). A `g3.` link lays what it laid
  before, gate for gate.
- **Here is measured from the place asked** (lane fix-gen4, the lead's decision of 2026-12-04, the owner's rule of
  2026-11-25: the map only forbids, it never pulls the course away): the exception to lane w1-forbid's anchor rule above.
  When the map forbids the pilot's own tile, `anchorOf` still moves the anchor to the nearest allowed tile and the course
  may still grow from there, but the Here bound (`hereBoundOf`, 10 m to gate 1) is measured from the place asked
  (`request.anchor`), never from the moved anchor. A course whose gate 1 stands farther than that answers `not-here`
  (the box above, its one press builds over the whole scan). Before it, Beginner Here on 2f1ddf5f at [84, 14, -72] laid
  gate 1 36.6-38.5 m from the pilot on 12 of 12 seeds with no box. Every choice but Here keeps w1-forbid's rule.
- **Whole scan** (`spread: 'wide'`): gate spans from `WIDE_EXTENT_SHARE` 0.8 x the scan's extent down to `WIDE_SPAN` 1.6 x
  the compact course's span, still grown from the anchor. It is never smaller than the compact course of the same link
  (`notSmallerThan`: the compact course is laid when no wider lap places).
- **Add here**: the existing gates are kept and the walk lays a part joined to them, with a new gate within 10 m of the
  pilot when the walk has one (`outranks` in `planCourse`). A kept route course keeps the acceptance it was laid with
  (`joinHolds`).

## When no closed lap fits: the open course

In rooms, object scans and small yards no closed lap of the level may fit. Then the level's **open** course (laps 1:
gate 1 to the last gate, no leg back; the level's turns, radius, straight and climb; the open row's gates and length) is
laid before the walk, grown from gate 1 by the anchor. With the map the open course is tried at the map's looser steps
too (never at its last step, no map). The time: the closed laps stop at `ROUTE_SHARE - OPEN_SHARE` (0.4) of the plan's
time, the open course may run to `ROUTE_SHARE` (0.5), and the walk keeps the rest, so a plan never ends without a course.
An open course's version is `6.<letters>.o<variant>`.

## The plant tray scan (ab5efa0e)

gen-quality plans every scan at Scene size x1, and x1 is the size the page starts ab5efa0e at: the repository holds no
owner default size for it (`apps/fly/public/showcase.json` has no entry), and the live admin is never read. The scan's
unit is about 1 cm of the real 6 cm plot, so x1 is already about x100 the real plants. A larger size is the pilot's Scene
size (keys [ and ]), whose planning `packages/tracks/test/scaled-scan.test.ts` holds (x15, x20). The scan is judged at
x1, not enlarged further.

## Where the walk still comes, and why

- **The 5 inch beginner in a 10 x 8 x 4 m room** (the unit room of `route-open.test.ts`): neither a lap nor the open S
  fits, because the beginner's 2 m clearance against a 4 m ceiling stays whole above `TINY_SCALE`. The walk lays 5 gates.
- **Add here**: the parts are laid by the walk on purpose (they join the kept gates). Behind houses, far from the kept
  course (887f27aa, the medina, the good anchor 47 m from the kept lap), no straight splice leg sweeps free; the page
  then says `course.addNone` and offers Here for a new course. Growing the part from the kept gate would lay it by the
  kept course, not where the pilot is (the owner: "generate where I am"), so it is not done.
- **An old link** (generation 2, or no generation) lays what it laid before, gate for gate (the pinned hashes); a
  generation 3 link too (generation 4 changed only its own asks).
- **A Here ask of generation 4** reaches the walk too, but keeps its course only with gate 1 by the pilot (above).
- **A route block that runs out of its time slice** leaves the rest of the plan's time to the walk: a course, never a
  refusal.

## Measured (gen-quality --set full, commit 7f1f5d9b, 2026-11-29)

Six scans (70b50d42, 39e63ce9, eb5f51dc, 887f27aa, 2f1ddf5f, 7a475d38), anchors spawn (3 seeds), good and poor, Here and
whole scan, with the splat mass map; Add here rows left out (the walk lays them). gen-quality flies the 0.077 m craft (a
whoop), so every length is the table's times the craft's scale, and a scan too small shrinks the lap further. Run folder
U:/Temp/gsfpv-train4/n-route2/f1, 23.7 min; the ledger lines are in `evidence/gen-quality/ledger.jsonl`.

| level | courses | laid by the route | gates | largest turn, deg | smallest radius, m | lap, m | start to gate 1, m (median) | gate 1 to the pilot, m (median) | level rule breaks |
|---|---|---|---|---|---|---|---|---|---|
| beginner | 60 | 60 | 11-13 (median 12) | 33.75 | 0.33 | 7-47 (median 16) | 2.56 | 2.74 | 0 |
| medium | 60 | 60 | 8-11 (median 10) | 90 | 0.15 | 5-57 (median 19) | 1.50 | 0.49 | 0 |
| pro | 60 | 60 | 12-16 (median 14) | 180 | 0.13 | 8-125 (median 22) | 1.50 | 2.39 | 0 |

The run's exit is 1: 49 breaks, none of them a level rule (the base w1-forbid, 7a691131, had 72 on the same scans; no
scan is worse). eb5f51dc passes with 0. The breaks, by scan and cause:

- 70b50d42 (12): 6 at the poor anchor, `gate1ToUsableM` 14.8-16.7 m at every level (the poor anchor's nearest usable
  tile is far from where the lap by the anchor fits; not diagnosed further); 2 spawn medium seed 1 and 4 Add here
  `legsInWallsPath` (one leg of the flown path touches a wall voxel; not diagnosed).
- 39e63ce9 (4): good anchor beginner (shrunk) 12.16 m and pro 10.06 m `gate1ToAnchorM` (the base's walk laid its gates
  nearer: median 4.54 m against 10.06 m; why no lap of the 21 m room fits by that anchor is not diagnosed); 1 Add here
  `legsInWallsPath`.
- 887f27aa (8): 6 Add here no-join refusals (above, named since S3) and 1 of them over 120 s (`seconds` 120.06); 1 poor
  pro whole scan `legsInWallsPath` (2 legs).
- 2f1ddf5f (12): good anchor, every level and Add here, `gate1ToAnchorM` 31-37 m: the same 12 breaks the base had (its
  median 38.56 m), the anchor's rule, not the route's.
- 7a475d38 (13): good medium and pro 15-20 m `gate1ToAnchorM`; 4 poor `gate1ToUsableM`; 2 poor pro `poorShare` (0.08 and
  0.54 of the gates on poor tiles by the poor anchor; at that anchor the map's first step allows little, the step the
  lap was laid at is not diagnosed); 3 Add here no-join refusals; 1 Add here
  `legsInWallsPath`.

## Named breaks of the route (gen-quality)

- ab5efa0e, spawn, medium, seed 3 (compact and wide): the open course laid at the map's step 0.5 puts 1 of 7 gates on a
  tile of mass rank 0.17 (the judge's poor rank is 0.2). No placement that holds lies wholly on the first step's tiles;
  before, the walk laid 112 deg turns there.
- d10c5638 (the housefly), good anchor, beginner and medium: gate 1 10.58 m and 10.52 m from the pilot (limit 10). The
  gate cells by the anchor lie 4.3-4.8 m out, but no lap grown from them fits beside the fly's body; the nearest lap the
  scan holds is a ring 10.5-13 m round the anchor.
- 887f27aa, Add here at the good anchor: no join (above).
