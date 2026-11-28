# fix-live7 (train 5, car 9): three live checks that failed on the release of car 7 (release.json sha 737cbf3e)

Branch fix-live7 from origin/main 737cbf3e. Temp U:/Temp/gsfpv-train4/fix-live7. Ports 7800-7819.
The release's logs: U:/Temp/gsfpv-train4/ship-car7/live.log and live/.

## Status

- [x] S1 the diagnosis: each of scans-open, w1-dialog-where, n-save-dialog rerun once on live (LIVE_ONLY) and once on a
      local release build of origin/main; the table below (a09970e5 + this commit)
- [x] S2 the repairs (a CHECK repaired so it still tests what it says; a PAGE defect repaired with a unit test and NEG on
      origin/main); proof on the local release build (c0b6127d, da00b119, 4fb5bad4, 4d6b8388, this commit)
      - [x] S2a scans-open: hot-sog3-scans.mjs names every 429 by host and path; a 429 of a host that is not the site is
        retried once after 60 s and said (`retried`, `firstTry`); ours or an unlisted one fails with its path; per-id
        picture rule `id@minlit`, a5d25fb4@0.005 in live-checks.sh (n-scan S4 rule for the object scan)
      - [x] S2b n-save-dialog: n-save-accept.mjs knows B by its own place (the lone-gate rule took A, under C on the
        screen); the live form judges open, build, dialog and lists asIs.saved and later as not run; live-checks.sh follows.
        Then the bury itself (seen once B was the right gate, live try s2/n-save-live-try.json: B rose 1.2, 0.9, then 0 m):
        with the view circled to look down (for the pull of C) B's up arrow points DOWN the screen and the old 'down'
        (a[1] < 0 ? -1 : 1) dragged along it, raising B until the screen edge held the drag; now always against the arrow.
        Live try 2 (s2/n-save-live-try2.json): B down 2 m in one drag, into the floor; open, build, dialog PASS.
        Why it passed locally before: the lone-gate rule picked gate 0 and gate 0 already stood in a wall (no drag at all).
      - [x] S2c w1-dialog Add here (PAGE): plan.ts ADD_NEAR_M 10, ADD_WALK_VARIANTS 6: a full Add here course with no new
        gate within 10 m of the drone walks the tier's other variants (up to 6) and a near full one is kept; none near: the
        far one stays. eb5f51dc replay (fix-live7-add-replay.ts --seeds 1..20): far 7 of 20 -> 1 of 20 (seed 16, 12.1 m).
        Test packages/tracks/test/add-here-near.test.ts; NEG OK on origin/main (13.29 m at (44, 2.5, 35) seed 1)
      - [x] S2d proof on the local release build of 4d6b8388 (port 7800, walls of U:/Temp/gsfpv-train3/walls/release):
        `SITE=http://localhost:7800 LIVE_ONLY=scans-open,w1-dialog-where,n-save-dialog bash deploy/live-checks.sh
        U:/Temp/gsfpv-train4/fix-live7/local2`: LIVE CHECKS: PASS (scans-open 9 of 9 drawn, a5d25fb4 0.013 at its 0.005
        rule, no 429; w1-dialog-where 6 of 6; n-save-dialog open, build, dialog PASS, asIs.saved listed not run). The
        saving form `n-save-accept.mjs <dist> 70b50d42` (PORT 7801, API_PORT 7802, local API): 11 of 11 PASS
        (s2/n-save-dist.json). npx vitest run packages/tracks: 243 of 248, the 5 failures all in size-flown.test.ts, which
        imports @shramko/sonic-fpv: this copy's sound package stands at 53a56759, not origin/main's pin 9ac7876d (see Not
        verified); plan.ts is not on their path. Dist removed, server stopped.
- [x] S3 the proof on live (this commit): `LIVE_ONLY=scans-open,n-save-dialog bash deploy/live-checks.sh
      U:/Temp/gsfpv-train4/fix-live7/s3-live<i>` on https://gsfpv.flyreelstudio.eu (release 737cbf3e), i = 1, 2, 3:
      LIVE CHECKS: PASS 3 of 3 (305 s, 361 s, 382 s). scans-open 9 of 9 each time, no 429 met (none retried),
      a5d25fb4 PASS at its 0.005 rule; n-save-dialog open, build, dialog PASS, stopped at 'Warnings: 4. You can still save
      the course as it is.', asIs.saved and later listed not run, its 3 POSTs to /api/e aborted by the probe (nothing
      sent). w1-dialog-where is a PAGE repair: it can pass on live only after the next release (shown on the local build,
      S2d). Gates `--only typecheck,vitest,architecture,i18n,b18,leaks` (logs U:/Temp/gsfpv-gates-20261128-231246):
      i18n, b18, leaks PASS; architecture FAIL on S2c's own `Math.hypot` in plan.ts (the generator may use only + - * /):
      REPAIRED in this commit by a squared distance (`node scripts/check-architecture.mjs`: ok; tracks typecheck ok;
      `npx vitest run packages/tracks --exclude **/size-flown.test.ts` 227 of 227; NEG OK again on origin/main; the
      eb5f51dc replay over seeds 1..20 unchanged: far 1 of 20, seed 16 12.1 m). typecheck FAIL (apps/fly only) and vitest
      FAIL (15: size-flown, sonic-*, app-dji-rc2): all sonic errors name exports missing from the sound package at 53a56759
      (MomentKey, GuideLevel, setAudible; see Not verified), none on a path of this lane's files; app-dji-rc2 (a 60 ms
      timing test) 15 of 15 alone. The gates were not run again (the same sound checkout fails the same way). The S2d
      local build had the hypot form; the replay shows the same courses. apps/fly/dist, apps/site/out and apps/site/.next of
      the S2 build removed; no dist folder. The tree is clean but for packages/sonic-fpv's checkout (not touched).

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

## What the owner does

After the next release: open a scan (for example /en/fly/?scene=eb5f51dc), press Shift+G, Here, Build; fly about 30 m
away, Esc (pause), Shift+G, Add here, Build. He sees every old gate where it stood and new gates starting a few metres
from the drone (at most 10 m whenever the place allows it), the ring closed. Nothing changes in the editor or in Save.

## Claims

1. Add here lays a new gate within 10 m of the drone whenever one of up to 6 walk variants of the tier can (the far one
   stays when none can). `npx vitest run packages/tracks/test/add-here-near.test.ts`: 3 of 3 PASS; NEG OK on origin/main
   (13.29 m). eb5f51dc replay `npx tsx tools/bench/src/fix-live7-add-replay.ts eb5f51dc
   g2.mpy5a.mc.-9.6.-21_vje6yz.mc.17.15.-4 --seeds 1,...,20`: far 1 of 20 (was 7 of 20).
2. n-save-dialog's live form ends PASS when open, build and dialog pass and nothing is saved; build buries the right gate
   B. `node tools/bench/scripts/n-save-accept.mjs https://gsfpv.flyreelstudio.eu/en 70b50d42 <out>`: verdict PASS (live
   try 2); the saving form on the local build: 11 of 11 PASS.
3. scans-open names the host and path of a 429, retries once only a 429 of a host that is not the site and says so, and
   judges the object scan a5d25fb4 by its own 0.5 % rule. Local build: `SITE=http://localhost:7800
   LIVE_ONLY=scans-open,w1-dialog-where,n-save-dialog bash deploy/live-checks.sh <out>`: LIVE CHECKS: PASS.

## Not verified

- No person, phone or real controller took part.
- packages/sonic-fpv stands checked out at 53a56759 in this work copy (the pin of origin/main is 9ac7876d, not fetched
  here: the rule is not to touch that package). None of the three checks uses the sound package.
  The local builds name sonic 53a5675 in release.json; the 5 failing tests of size-flown.test.ts come from it.
- Whose 429 it was on the release run is not known: the old probe kept no address, and neither the rerun alone nor the
  local build met one. The candidates are named for the lead; the next 429 is named by host and path in scans-open.json.
- The retry path (a 429 of a host that is not the site) has not run: no 429 was met in any run since the repair.
- w1-dialog step 1 (Here: gate 1 within 10 m) is seed-dependent too: local1 FAIL 10.8 m. Not repaired here (w1-anchor R3:
  the quality rule pulls a course to rough tiles; w1-anchor-accept checks 15 m). Add here on an open field past the
  village still lays 16-21 m off (add-here-near.test.ts holds that it is laid at all): R3 as well.
- An Add here link made on the live site since car 7 (2026-11-28) whose first walk lay far lays another course after the
  next release (a link names no generator version); links whose first walk lay near lay the same course.

## For the lead

- scans-open: CHECK. f924b0f5's 429 not reproduced alone (host unknown, old probe kept no URL); a5d25fb4 is an object scan
  the 5 % rule misjudged. Pilot meets nothing. Repaired: tools/bench/scripts/hot-sog3-scans.mjs, deploy/live-checks.sh.
- n-save-dialog: CHECK. The probe took the wrong gate for B and dragged it along its up arrow; the live form asked for a
  save it must not do. Pilot meets nothing. Repaired: tools/bench/scripts/n-save-accept.mjs, deploy/live-checks.sh.
- w1-dialog-where: PAGE. Add here's seed laid no new gate within 10 m in about 1 press in 3 by old gates (11-12 m): what
  a pilot meets on live today. Repaired: packages/tracks/src/plan.ts + test/add-here-near.test.ts (NEG OK).
- Our 429 limits if one returns: POST /api/e 120 a visitor / 10 min, /api/superspl/explore 60 a minute (server.py).
- Deploy: page only. Live checks after it: scans-open, n-save-dialog, w1-dialog-where (and w1-anchor-* for plan.ts).
- Not verified: the foreign-429 retry path never ran; w1 step 1 (Here) stays seed-dependent (R3); no person took part.
- Gates here: typecheck/vitest FAIL only from this copy's sonic checkout 53a56759 (pin 9ac7876d); rerun them on the train.
- Branch is 35 commits behind origin/main; `git merge-tree` with it is clean (live-checks.sh changed on both sides).

## Cost notes

- S1: the Add here generator walk took the most replies; a Node replay of a course link on the baked walls answered in one
  command what three browser runs would not have.
- S2: about 45 replies; most went to the n-save bury (two live tries to see B rise) and to finding a synthetic world
  where the old planner lays far (one sweep over 8 anchors on old and new code answered it). A probe field that logs the
  dragged gate's height change, and a sweep helper in packages/tracks/test, would have saved both.
- S3: about 20 replies; the three live runs (18 min in one background loop) took the time; a one-line summary per run
  printed by live-checks.sh (429 count, retried, posts aborted) would replace the JSON digging.
- Review: about 30 tool calls; the builds and the three run sets (live, local, scratch negative) took the time; running
  the unit negative control while the release build ran forced a second simulator build (never swap files under a build).

## Review

Verdict: SHIP (independent check, 2026-11-28; full text U:/Temp/gsfpv-train4/reviews/fix-live7.md).
- Live (737cbf3e) and a local release build of cafeec1d, `LIVE_ONLY=scans-open,w1-dialog-where,n-save-dialog`: LIVE
  CHECKS: PASS on both (live: no 429 among 60 answers of 400 or more; local: Add here kept 14, added 14, nearest 3.6 m).
- Negative control of the reviewer: a scratch build where Add here drops the old gates: w1-dialog-where FAIL (kept 0 of
  14). Unit NEG on 737cbf3e for add-here-near.test.ts: NEG OK.
- No PROVEN finding, nothing repaired. DOUBT: the 429 retry does not compare console 429 lines with listed answers;
  Add here on an all-far place walks up to 6 variants a tier (not timed); old Add here links may lay another course.
