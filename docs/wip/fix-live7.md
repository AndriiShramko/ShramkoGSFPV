# fix-live7 (train 5, car 9): three live checks that failed on the release of car 7 (release.json sha 737cbf3e)

Branch fix-live7 from origin/main 737cbf3e. Temp U:/Temp/gsfpv-train4/fix-live7. Ports 7800-7819.
The release's logs: U:/Temp/gsfpv-train4/ship-car7/live.log and live/.

## Status

- [x] S1 the diagnosis: each of scans-open, w1-dialog-where, n-save-dialog rerun once on live (LIVE_ONLY) and once on a
      local release build of origin/main; the table below (a09970e5 + this commit)
- [ ] S2 the repairs (a CHECK repaired so it still tests what it says; a PAGE defect repaired with a unit test and NEG on
      origin/main); proof on the local release build
      - [x] S2a scans-open: hot-sog3-scans.mjs names every 429 by host and path; a 429 of a host that is not the site is
        retried once after 60 s and said (`retried`, `firstTry`); ours or an unlisted one fails with its path; per-id
        picture rule `id@minlit`, a5d25fb4@0.005 in live-checks.sh (n-scan S4 rule for the object scan)
      - [x] S2b n-save-dialog: n-save-accept.mjs knows B by its own place (the lone-gate rule took A, under C on the
        screen); the live form judges open, build, dialog and lists asIs.saved and later as not run; live-checks.sh follows
      - [x] S2c w1-dialog Add here (PAGE): plan.ts ADD_NEAR_M 10, ADD_WALK_VARIANTS 6: a full Add here course with no new
        gate within 10 m of the drone walks the tier's other variants (up to 6) and a near full one is kept; none near: the
        far one stays. eb5f51dc replay (fix-live7-add-replay.ts --seeds 1..20): far 7 of 20 -> 1 of 20 (seed 16, 12.1 m).
        Test packages/tracks/test/add-here-near.test.ts; NEG OK on origin/main (13.29 m at (44, 2.5, 35) seed 1)
      - [ ] S2d proof on the local release build
- [ ] S3 the proof on live: each repaired CHECK 3 of 3 PASS through deploy/live-checks.sh LIVE_ONLY=<name>; gates; dist
      removed; tree clean; For the lead

S1 table. Runs: release live U:/Temp/gsfpv-train4/ship-car7/live; rerun live (737cbf3e) fix-live7/live1; local release
build of origin/main (a09970e5 = 737cbf3e + the probe's http list; port 7800) fix-live7/local1.

| check | failing assert | release live / rerun live / local | cause | PAGE or CHECK | what a pilot meets |
|---|---|---|---|---|---|
| scans-open f924b0f5 | no console error ('status of 429') | FAIL / PASS / PASS | not reproduced alone: the rerun lists only the CDN's 403 probes; the 429 came in the 14-check row (its host unknown: the old probe kept no URL) | CHECK (names no host; S2: retry once on a foreign 429, FAIL on ours) | nothing on one opening |
| scans-open a5d25fb4 | picture lit >= 5 % | FAIL 1.2 / FAIL 1.2 / FAIL 1.3 | an object scan: one figure in the author's view over grey 102; drawn right (152746 splats) | CHECK (the 5 % rule misjudges a single object) | the figure, small at the bottom |
| w1-dialog-where | step 2 `nearest <= 10` (12.2 m); local: step 1 gate 1 10.8 m | FAIL / PASS 4.3 / FAIL step 1 | the seed (random each press): the same link replays 12.1 m in Node; at that spot 7 of 20 seeds lay no new gate within 10 m; w1-anchor's known R3 (the quality rule pulls the course to rough tiles 11-15 m off) | PAGE (seed-dependent; w1-anchor-accept checks 15 m) | about 1 press in 3 by old gates: new gates begin 11-12 m away |
| n-save-dialog | build: `bury.ok` (bAt 0, selected 1) | FAIL / PASS / PASS | the pull of C onto A never works (Add gate keeps 2 m; the z arrow has no tip): pull.ok false in all 3 runs; with A and C apart the 'lone gate' rule takes A for B; build passes only when a gate already landed in a wall | CHECK (B by its own place; live form ends PASS before Save) | nothing |

The 429 numbers of our host (for the lead): POST /api/e allows 120 a visitor in 10 min (apps/api/server.py:1835),
/api/superspl/explore 60 a visitor a minute (server.py:386); the w1-dialog probe alone sends 10 usage events, n-save 6.

S2 plan (next run): scans-open: a 429 of a host that is not the site's: wait 60 s, that id once more, said in the line;
ours stays FAIL with its path; a5d25fb4: decide the object-scan rule (no bound widened for the other ids).
n-save-accept.mjs: B found by its place after its addAt; live form: asIs.saved to notRun, verdict PASS when every step
before Save passed; live-checks.sh nsavedialog follows. w1-dialog: try in packages/tracks plan.ts a walk with a gate
within reach of the anchor before one without (unit test on a synthetic world with old gates by the drone, seeds swept,
NEG on origin/main); watch pinned digests and old links (a version letter if courses change).

Before the reruns (from the release's logs and Node replays):

- w1-dialog-where step 2: the failing assert is `nearest <= 10` (nearestNewToDroneM 12.2; every other assert held: 14 kept,
  11 added, ring closed, 0 outside). The course link of that run (g2.mpy5a.mc.-9.6.-21_vje6yz.mc.17.15.-4) laid again in
  Node on the release walls (tools/bench/src/fix-live7-add-replay.ts) gives the same 12.1 m: it is the SEED (random per
  press), not live against local. At that spot (an old gate 2.4 m from the drone, four old gates within 7.3 m) 7 of 20
  seeds lay no new gate within 10 m (11.4 or 12.1 m); the whole new ring then lies 11-30 m away. The local SHIP runs drew
  other seeds (2.4 m, 3.2 m).
- n-save-dialog: the judge of step build fails on `bury.ok` (bAt 0, selected 1, no try): the pull of gate C onto A did not
  move it (x arrow moved it 1 unit and back; the z and y arrows had no tip), so A and C stay 2 m apart and the 'lone gate'
  rule takes gate 0 for B. Step asIs.saved is judged false on purpose in the live form.
- scans-open: besides f924b0f5's 429, a5d25fb4 failed too ('picture empty: 1.2 %'). The console line names no host:
  hot-sog3-scans.mjs now lists every answer of 400 or more by host and path (`http`).

## Claims

(none yet)

## Not verified

- No person, phone or real controller took part.
- packages/sonic-fpv stands checked out at 53a56759 in this work copy (the pin of origin/main is 9ac7876d, not fetched
  here: the rule is not to touch that package). None of the three checks uses the sound package.

## For the lead

(at the end)

## Cost notes

- S1: the Add here generator walk took the most replies; a Node replay of a course link on the baked walls answered in one
  command what three browser runs would not have.
