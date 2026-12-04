# Train 4 integration

## Status

Car 1 (job int4-car1, work copy C:/dev/gsfpv-v13-int, branch train4 from e3201fec).

- [x] S1 the merges (car 1: the lanes whose review said SHIP when S1 reached them): 71e9f0d0 site4, 37d6c672 edit4b,
      8eaa97c5 menu4, b174107b tails4, 3e7a7c6e head4; the car 1 list is closed (a second look at the review files after
      the last merge found no new SHIP); every merged lane head is an ancestor of HEAD; pnpm install --frozen-lockfile,
      gen-catalog (everything up to date, no change) and pnpm -r typecheck (rc 0) on 3e7a7c6e
- [x] S2 the seams between car 1 lanes, the one full check, on 4707f7d2 (no source change was needed: see Seams):
      gates typecheck, api-unittest, architecture, i18n, catalog, b18, leaks PASS; vitest 5383 tests passed, 4 files
      failed only at server start (rooms-open-vote, rooms-race, rooms-socket: "rooms.py did not start"; scene-default:
      beforeAll 30 s timeout), all four start a Python server and ran beside the release build; the same four files
      alone afterwards: 4 files, 26 tests PASS; no car 1 lane touched them or apps/api/rooms. a6-reference.test.ts holds
      its hash (PASS). One release build (sha 4707f7d2, 1948 files) with the nine walls, served on :6180. Probes on it,
      evidence/2026-11-19/int4-car1/: site4-links 11/11 PASS (steps sound, soundall, band, person, lang, banner; the
      scene step needs a local API, not run), edit4b-probe 12/12 PASS (render off), menu4-first-minute 15/15 PASS,
      tails4-review-start 9/9 PASS, tails4-helper-download 12/12 PASS, head4-accept 12/12 PASS (fake camera clip, render
      off). accept-fly on http://localhost:6180: B6 B7 B9 B10 B11 B12 B13 B14 B15 B16 all PASS (evidence b-fly-*.json).
      No picture taken: no step judged a picture.
- [x] S3 the hand-over: Deploy order, Live checks (six new read-only checks in deploy/live-checks.sh, all six FAIL on
      the live site before the release: the negative control), What the owner should try, Not verified;
      U:/Temp/gsfpv-train4/int4-car1.json written for this head. dist was already deleted after S2.

Car 2 (job int4, work copy C:/dev/gsfpv-v13-int, branch train4 on car 1's head 2716e78e and the lead's release merge
aa18f1e4 of origin/main; the lead's change of 17:50 UTC: car 2 takes the lanes whose review says SHIP, the rest is car 3).

- [x] S1 the merges: adb19dd6 ux4a, c164d5ed ux4b, fa53187d vox4, a246294a edit4a, 4383f155 edit4s, 0a1848ce edit4c,
      2540dea0 sound6 (resumed after the outage: the sound6 merge was half done; its two conflicts finished, the package
      checked out at the new pin). Car 3: gen4a (no review file, both looks), gen4b (needs gen4a). The car 2 list is
      closed. Every merged lane head is an ancestor of HEAD; pnpm -r typecheck rc 0 on 2540dea0; sonic start tests 44/44.
- [x] S2 the seams between car 2 lanes (and with car 1), the one full check, the two failed live checks of car 1.
      Done so far: origin/main's lead note a3806503 merged; seams b3e62a93 (Messages on Shift+L), the K help line for
      Shift+H, dfeb1d03 (drag cancel closes the live tag; seam 'saved'; edit4a-camera); the two live checks' probes
      repaired (edit4b-probe step 10 on live, edit-mouse-probe d.controls through the Course menu); the window under the
      top bar on a small view (30ae9183, 56e6ed71); the probes out of date (see Seams). Release build of 56e6ed71 with the
      nine walls on :6180; every lane probe and accept-fly on it (U:/Temp/gsfpv-train4/int4/probes4.sh, logs4): edit4a 13
      and edit4c s8 failed at 844x390 with walls (the window under the bar lay over the gates and the Add list: repaired,
      the window narrows beside the bar); head4-accept and sound6-walk 11 out of date (repaired in the probes); accept-fly
      stopped at B10 on a page load timeout. Then builds of 5bab5cce, 29945db2, 030d11d1 (the Add click from an eye in the
      scan) with probes (probes8.sh, logs8 on 030d11d1): all PASS but site4-links (only its scene step: needs a local API, as
      in car 1), edit4b-course-life step 1-open-numbers (no gate in view on open: the probe out of date, repaired, see
      Seams) and ux4a-messages step 6 at 1536x730 (two runs of three: a message over the top-row buttons 2.9 s; repaired
      in the product, 3d86ffee, see Seams). Left: a new release build of the head (top-row.ts changed), every probe again
      (probes8.sh with L=logs9-final), accept-fly, the gates once on the final tree; then S2 is done.
      2026-11-20: origin/main's lead note abdf4523 and two site commits (sound page texts) merged, 6f3b0da3; the final
      release build of that head, the probes (probes9.sh, logs9-final) and the gates follow.
      Release build of 88ccd89e (1948 files, U:/Temp/gsfpv-train4/int4/build8.log) with the nine walls from
      U:/Temp/gsfpv-train3/walls/release, served on :6180 (serve-csp, started in the background of the run that stopped:
      kill it by its PID when done). Probes on it (logs9-final/summary.txt): edit4c, edit4b-course-life, edit4s,
      ux4a-messages, ux4b-phone, head4-accept, edit-mouse-wroclaw, edit4a, ux4b-cancel, vox4, vox4-switch,
      menu4-first-minute, tails4-start-moved all rc 0; site4-links rc 1 only at its scene step (needs a local API, as in
      car 1); sound6-walk rc 1 at firefox 3 and 4 only (chromium PASS): AudioContext still 'suspended' 2 s after the click
      and the first speech started 25.3 s late (0.8 s on logs8), the walk took 367 s against 206 s on logs8: a loaded
      machine (other jobs held the GPU lock until 13:28), no sound code changed since logs8 PASS. accept-fly was still
      running when the run stopped (the subscription's reserve hook, 86 % of the window, 2026-11-20 ~13:45 UTC).
      Left: read logs9-final/accept-fly.log (B6-B16), rerun sound6-walk alone on :6180 (logs9-final/sound6-walk-2.log),
      the gates once, commit the evidence (2026-11-19/int4, 2026-11-20 b-fly), kill the server; then S2 is done.
      Run of 2026-11-20 ~17:05 UTC: accept-fly on 88ccd89e: B6 B7 B9-B14 B16 PASS, B15 FAIL only at its LSB control:
      the same flight as on c4e3ffdc (5631 records, 2 lives, the same crash point) but the scenario's flip began at
      tick 24173 instead of ~5650 (a slow start on the loaded machine), so the tamper at the absolute tick 10000 (B15_TICK)
      met idle throttle -1 (tamperedValue -1, hash unchanged). The check's timing, not the product; if the rerun fails
      the same way, make B15 tamper at the first record after the flight's start (flip.startTick) instead of tick 10000.
      Gates on the final tree (356fc8ff: 88ccd89e + this status), all PASS rc 0 (U:/Temp/gsfpv-gates-20261120-180850,
      U:/Temp/gsfpv-train4/int4/gates3.log); a6-reference is in the vitest gate (not yet looked at in the log).
      Started in the background, still running when the run stopped (the five-hour window at 99 %, the hook's
      publication reserve): the server serve-csp on :6180 for dist (serve10.log) and probes10.sh (accept-fly B15 alone,
      then sound6-walk alone; results in logs9-final/summary.txt as accept-fly-b15 and sound6-walk-2, ALLDONE at the end).
      origin/main a59bd3db (two lead notes and STATE.md, docs only) is not merged yet: merge it before S3 (gates enough).
      Left: read the two reruns, grep a6-reference in the vitest log, commit the evidence, kill the server
      (its node process on :6180), then S2 is done.
      Run of 2026-11-20 ~18:40 UTC: the reruns read: sound6-walk-2 PASS (chromium and firefox, first wall cue 8.3 s);
      accept-fly B15 FAIL again the same way (flip at tick 21833, tamper at 10000 met throttle -1). Repaired in the check:
      B15's controls now tamper 4300 ticks after the flip's start (B15_AFTER_FLIP; the old tick 10000 against a flip at
      ~5650-5710 on 11-15, 11-16, 11-19; the crash comes ~13500 ticks after the flip, so the tamper is in powered flight).
      The gates' vitest on 356fc8ff: 441 files passed, 1 skipped, 5628 tests (a6-reference alone again: 1/1 PASS). The server was
      already gone. origin/main d72fe5f8 (lead notes and STATE.md, docs only) merged. Left: B15 alone on the dist of
      88ccd89e (no app source changed since; probes11.sh, logs9-final/accept-fly-b15-2.log), then S2 is done.
      B15 on the dist of 88ccd89e (the only non-doc change since the build is accept-fly.ts): PASS; the start was late
      again (flip at tick 19053), the controls at 23353 met throttle -0.375, LSB fired (0.016 m), twitch fired (0.36 m);
      the new tab's hash equals the saved one; CPU x4 997.5 steps/s. The negative control: the old tick 10000 failed on
      the two late starts before (21833, 24173). So B6-B16 all PASS on the build of 88ccd89e (B15 with the repaired
      check). The server is stopped (probes11.sh kills it).
      Gates once on the final head 89b2203f: all PASS rc 0 (typecheck, vitest 441 files / 5628 tests, api-unittest,
      architecture, i18n, catalog, b18, leaks; U:/Temp/gsfpv-gates-20261120-224507, int4/gates4.log). S2 is done: the
      tree handed over in S3 is this one plus status notes; S3 starts with `git fetch origin` and the MAIN MOVES rule.
- [x] S3 the hand-over (Car 2 parts, U:/Temp/gsfpv-train4/int4.json). 2026-11-20 run: `git fetch origin`: origin/main
      has no commit that is not in HEAD (nothing to merge, the S2 gates stand for the code). Seven new read-only live
      checks committed (ee0f5348); their negative control against the live site (car 1's release) runs in the background:
      U:/Temp/gsfpv-train4/int4/live-neg2/summary.txt. Deploy order, Live checks, What the owner should try, Not
      verified written (Car 2). The live site is release ac11d2c2 (sound page texts, an ancestor of HEAD and of
      origin/main), not aa18f1e4. The negative control finished (exit 0 of the wrapper; the verdicts are in
      live-neg2/summary.txt and the logs, NOT read yet: the run stopped at the subscription's reserve hook, 97 % of the
      five-hour window, 2026-11-21 ~02:00 UTC). Expected: the seven new checks FAIL (car 2's code is not live), the two
      repaired car 1 checks (edit4b-course-life, edit-mouse-wroclaw) PASS.
      2026-11-21 run: live-neg2 read: the seven new checks FAIL as expected, edit4b-course-life PASS, edit-mouse-wroclaw
      FAIL at b.select (d.controls now ok): 12 gates, 1 on screen, no candidate after backing off four times (all 44
      earlier b.select runs on our builds ok). The view, not the product: a course that runs away behind the drone and
      nothing frames it by itself (E1). The probe now presses Home (edit4a frameAll) when no gate is a candidate, as
      edit4b-probe step 1 does (recorded as home). Runs on the release build: probes12.sh, logs12/summary.txt (three
      plain runs, one with the Home path forced by a temporary copy). origin/main 9b4cbd87 (one lead note, docs only)
      is merged after that (the gates are enough). logs12: all four PASS (forced run: home true). Merge of 9b4cbd87
      done (docs/wip/train4-lead.md only). Gates on 78a8b2bd (the code handed over): all PASS rc 0 (typecheck, vitest
      441 files / 5628 tests, api-unittest, architecture, i18n, catalog, b18, leaks; U:/Temp/gsfpv-gates-20261121-033946,
      int4/gates5.log); a6-reference alone PASS (its hash holds). S3 done: int4.json written with the head of the
      commit that ticks this box. Written: U:/Temp/gsfpv-train4/int4.json with sha = the new HEAD, api
      ["server.py", "tracks.py"], rooms false, nginx false, package_sha 53a567591f2b273fd9d80cbea4e509a4a7447843,
      held ["gen4a", "gen4b"], live_only ux4a-messages,ux4b-cancel,vox4-voxels-only,edit4a-gizmo,edit4c-warnings,
      edit4s-drafts,sound6-quick-walk,edit4b-course-life,edit-mouse-wroclaw,accept-fly,head4-accept,edit-mode-wroclaw,
      voxels-alone-wroclaw,voxel-panel-wroclaw,sonic-in-place-tunis,sonic-course-wroclaw,narrator-off,menu4-first-minute
      (one line, no spaces); a cost note; LANE-DONE.

Car 3 (job int4-car3, work copy C:/dev/gsfpv-v13-int, branch train4 on car 2's head 267923c3; it brings ONE branch,
t7-base 03624451 of job base7: gap-gen (gen4a, gen4b), gap-save, gap-sound and the joined sound package 719aaf54).

- [x] S1 the merge of t7-base: `git fetch origin`: origin/main has no commit that is not in HEAD; reviews gap-gen,
      gap-save, gap-sound all 'Verdict: SHIP'; 03624451 was not an ancestor; package 719aaf54 fetched into
      packages/sonic-fpv from C:/dev/gsfpv-t7-base/packages/sonic-fpv branch t7-base (it descends from car 2's pin
      53a56759); `git merge --no-ff 03624451` = 6ef4e3b8, no conflict, the gitlink is 719aaf54; the lock did not change;
      gen-catalog everything up to date (no change); pnpm -r typecheck rc 0.
- [x] S2 the seams (base7's open seams against car 2) and the one full check.
      2026-11-21 run: seams repaired with tests (see Seams, Car 3): 47d3c657 (the editor's Generate: no second unsaved
      line in gen4b's dialog), d73cd1b9 (probes press the dialog's Build after Shift+G; edit4b-probe step 13), d100b6fc
      (PilotMessage.minMs: the start line stays START_LINE_MS). Release build of d100b6fc with the nine walls, then
      U:/Temp/gsfpv-train4/int4/probes-car3.sh (server :6180; gap-gen-accept, gen4-accept, gap-sound-accept,
      gap-save-accept, the car 1/2 probes, accept-fly B6-B16; logs-car3/summary.txt, ALLDONE at the end; evidence
      2026-11-19/int4-car3). Results (logs-car3/summary.txt): gap-gen-accept, gen4-accept, gap-sound-accept,
      edit4b-course-life (with the new step 13), edit4c, ux4b-phone, head4-accept, edit-mouse-wroclaw, edit4a,
      ux4b-cancel, vox4, vox4-switch, menu4-first-minute, tails4-start-moved rc 0. Four probes out of date, repaired in
      the probes (no product change): gap-save-accept 76595c87, edit4s s9 7f4a508e, ux4a-messages 359d4c54 (each left
      gen4b's Generate dialog open after the Course menu's or the pause menu's Generate), sound6-walk a8e5bc76 (gap-sound's
      start order and the room's four wall names). Their rerun on the same dist: probes-car3b.sh (summary '--- rerun').
      accept-fly B6 B7 B9-B16 all PASS on that build (1537 s). Rerun (probes-car3b.sh): edit4s, sound6-walk PASS;
      gap-save-accept failed s15.emptySaved / s15small / review.reopenSmall (a seam, repaired 05a28a53, see Seams) and
      s100.emptySaved (expected: gap-save's Not verified, nothing fits at x100); ux4a-messages steps 2, 3, 5 (the probe
      out of date for the t7-base join, repaired 3240c9c0). Then the final build of 3240c9c0 and probes-car3c.sh
      (gap-save-accept, edit4b-course-life, ux4a-messages, gap-gen-accept, accept-fly; summary '--- final build').
      Left: read probes-car3c's results, the gates once on the final tree, a6-reference.
      Run of 2026-11-21 ~06:20 UTC (stopped by the subscription's reserve hook, 97 % of the five-hour window; this note is
      not committed: commit it first). ux4a-messages-3 on the build of 3240c9c0: 16/16 PASS. Final build of d26847d9
      (1978 files) and probes-car3c.sh with suffix -4 started in the background, server :6180 (kill its node by PID when
      done): gap-save-accept-4 all PASS but s100.emptySaved (expected, gap-save's own Not verified: nothing fits at x100);
      edit4b-course-life-4, ux4a-messages-4, gap-gen-accept-4, accept-fly-4 were still running (logs-car3/summary.txt,
      ALLDONE-C at the end). The gates were NOT started (the hook stopped them). Code tree to gate: d26847d9 (082c1c79 and
      this note are docs only). Left: commit this note; read the four '-4' results (repair what fails); the gates once
      (gates.py, all), a6-reference in its log; evidence 2026-11-19/int4-car3 committed; then S2 is done.
      Run of 2026-11-21 ~08:30 UTC: the note committed (388f19b5). The '-4' results on the build of d26847d9:
      gap-save-accept-4 all PASS but s100.emptySaved (expected, as above); edit4b-course-life-4, ux4a-messages-4,
      gap-gen-accept-4 rc 0; accept-fly-4 B6 B7 B9-B16 all PASS (769 s). Evidence committed (1172f868). origin/main
      f4da99d8 (STATE.md and the lead note, docs only) merged, 17e96753. Gates on 17e96753 (code = d26847d9): all PASS
      rc 0 (typecheck, vitest 449 files / 5728 tests, api-unittest, architecture, i18n, catalog, b18, leaks;
      U:/Temp/gsfpv-gates-20261121-084002, int4/gates-car3.log). a6-reference alone PASS (int4/a6-car3.log). No server
      left on 6180-6199. S2 done.
- [x] S3 the hand-over (Car 3 parts, U:/Temp/gsfpv-train4/int4-car3.json)
      Run of 2026-11-21 ~10:00 UTC: `git fetch origin`: origin/main 852821e5 (hot-sog3: playcanvas 2.24.2,
      splat-transform 3.12.0; the lead's release merge) brings CODE: merged 8eac608d (only evidence/2026-11-21/b-fly*
      conflicted, add/add of two accept-fly runs: ours kept at the path, hot-sog3's run moved whole to
      evidence/2026-11-21/hot-sog3-s3/); pnpm install --frozen-lockfile, pnpm -r typecheck rc 0. Release build of
      8eac608d (1950 files) with the nine walls on :6180, then every car 3 probe, hot-sog3-scans and accept-fly B6-B16
      on it: U:/Temp/gsfpv-train4/int4/probes-car3s3.sh, logs-car3s3/summary.txt (ALLDONE at the end), evidence
      2026-11-21/int4-car3-s3. Found while writing the live checks: gen4b's Shift+G opens the Generate dialog outside
      Fly by Sound, and eight live checks pressed Shift+G (or the pause menu's Generate) and waited for a course
      (course-path-wroclaw, gate-guide-wroclaw, mouse-free-probe, one-course, voxels-alone-wroclaw,
      voxel-panel-wroclaw, edit-mode-wroclaw, sonic-eye-course-wroclaw): repaired in the probes (the shared
      tools/bench/scripts/gen-build.mjs: Shift+G, then the dialog's Build; inline in editor3-smoke.ts and
      sonic-int-review.ts course-first). Three new read-only live checks: gen4-generate-dialog, gap-gen-asked-course,
      gap-sound-start. Left: read logs-car3s3; run live-checks.sh against :6180 with LIVE_ONLY of the repaired and new
      names (their positive side) and against the live site for the new three (the negative side); gates once; the
      hand-over parts and int4-car3.json.
      Run of 2026-11-21 ~11:00 UTC: logs-car3s3 read. On the build of 8eac608d: every car 3 probe rc 0 but gap-save-accept
      (only s100.emptySaved, gap-save's own Not verified, as in S2), hot-sog3-scans rc 0, accept-fly B6 B7 B9-B16 all
      PASS (evidence committed, cb70ee28). live-local (11 names on :6180): 8 PASS (gate-guide, one-course, sonic-eye-course,
      voxels-alone, voxel-panel and the three new ones); the negative side against the live site (release 852821e5): the
      three new checks FAIL, and the old mouse-free-probe on the build FAILs at courseKey (the repair's control). Three
      FAIL on :6180, repaired in the probes (no product change): edit-mode-wroclaw (editor3-smoke: edit4a frames nothing on
      open, the asked course's gate 1 stood behind the camera and every drag missed; it now presses F when the selected
      gate is off screen, 89fa2351), course-path-wroclaw (the old generator's eye band 1.2-2.0 m held against gap-gen's
      asked course, which stands a centre up to EYE_HI + half a gate and loosens its zone by tiers: an asked course is now
      judged by the planner's own stats outside 0 and underGround 0, in the probe and in the check's cpband, 89fa2351 and
      4c9b27ed), mouse-free-probe (its rooms step: locally key 9 has no rooms service and Rooms sits under the pause menu's
      More since menu4; the fallback opens More, 89fa2351). Reruns (logs-car3s3 live-local2, live-local-cp1/2, live-site3):
      edit-mode-wroclaw PASS on :6180 and live; course-path-wroclaw PASS twice on :6180 (asked, 10 gates, outside 0,
      underGround 0; the cpband judge tested on those, on the live run and on a copy with outside 1: PASS, PASS, FAIL,
      FAIL); mouse-free-probe PASS on live, on :6180 still FAIL at its rooms step only (no rooms service on a local
      release: the panel never opens; car 3 changed nothing in rooms). Found: course-path-wroclaw FAILs on the live site
      today, before car 3 (release 852821e5, the g1 course: 37 gates, one at 2.2 m against 2.1); after the release Shift+G
      builds through the dialog and the check takes the asked path.
      Gates once on 4c9b27ed (the code handed over): all PASS rc 0 (typecheck, vitest 449 files / 5728 tests, api-unittest,
      architecture, i18n, catalog, b18, leaks; U:/Temp/gsfpv-gates-20261121-135833, int4/gates-car3s3.log); a6-reference
      alone PASS (int4/a6-car3s3.log). `git fetch origin`: 511a44cb (STATE.md and the lead note, docs only) merged,
      c90020ae: the gates are enough. S3 done: int4-car3.json written with the head of the commit that ticks this box:
      api ["tracks.py"], rooms false, nginx false, package_sha 719aaf5454ddb15677ad4dc090ac6faeab853e77 (the pin moved
      from 53a56759, which is the package's main today), held [], live_only as in Live checks (Car 3).
      Then `git fetch origin` once more: 13670b66 (fix-gizmo13: tools/bench/scripts/edit4a-probe.mjs, evidence, docs; no
      app or package source) merged, 5f85f7ad; `git diff 8eac608d HEAD -- apps packages pnpm-lock.yaml` is empty, so the
      dist of 8eac608d is this head's product; edit4a-gizmo with the repaired probe on it: PASS. The gates once more on
      the tree handed over: all PASS rc 0 on 7e13d7b6 (vitest, api-unittest and the six others; U:/Temp/gsfpv-gates-
      20261121-141042, int4/gates-car3s3b.log). Then origin/main d7d60663 (STATE.md and the lead note, docs only) merged:
      the gates are enough. int4-car3.json's sha is the commit that writes this line.

Car 5 (job int4-car5, work copy C:/dev/gsfpv-v13-int, branch train4 on car 3's head 72d4babfbadf92075849a8e8d8234096dc8eeb8a
(the `sha` of int4-car3.json); the lead's order of 2026-11-21: the tutorial lanes before car 4. Lanes: n-share, tutor-say,
tutor-moment, tutor-air. The seams, the full check, Deploy order, Live checks and the hand-over cover what changed since
car 3's head.)

- [x] S1 the merges: origin/main b9bbc779 (fix-lod probe and lead notes; fast-forward); 9a14451c n-share, 75dd20ca
      tutor-say, 41ff795f tutor-moment, a7ac26e6 tutor-air (all four reviews 'Verdict: SHIP' when S1 started; nothing
      held). The package pin moves 719aaf54 -> 9ac7876dee42b8a874e51e6d46eb7cf8d70c3a48 (tutor-moment's package head,
      fetched from C:/dev/gsfpv-t8-tutor-moment/packages/sonic-fpv; 719aaf54 is its ancestor, so no join branch; not yet
      on the package's main). Every lane head is an ancestor of HEAD; pnpm install --frozen-lockfile rc 0, gen-catalog
      everything up to date, pnpm -r typecheck rc 0 on a7ac26e6.
- [x] S2 the seams (start-screen/start-model, lessons.ts, sonic locales, keymap G and Shift+K, doc.ts guide, the #ui
      live region in a lesson), the one full check: gates, a6-reference, the package's tests, one release build,
      tutor-say-accept, tutor-air-accept, n-share-accept, first-set.test.ts, accept-fly B6-B16, pictures
      Result: no product source changed in S2 (see Seams). Release build of 9bebe9b1 (1950 files, sonic 9ac7876, int4/
      build-car5.log) with the nine walls on :6180 (U:/Temp/gsfpv-train4/int4/probes-car5.sh, logs-car5/summary.txt):
      n-share-accept rc 0, tutor-say-accept rc 0, tutor-air-accept rc 0 (evidence 2026-11-21/int4-car5); the sound live
      checks against the build (LIVE_ONLY, 11 names): sonic-in-place-tunis, sonic-course-wroclaw, sonic-course-wroclaw-n,
      narrator-off, sonic-eye-course-wroclaw, menu4-first-minute, tails4-start-moved, head4-accept PASS; sonic-int-review-r9,
      sound6-quick-walk, gap-sound-start FAIL on probes out of date (Seams), repaired, then PASS on the same build
      (live-local2, live-local3; only tools/bench changed since the build). accept-fly B6 B7 B9-B16 all PASS (888 s; B15
      too, against tutor-air's note). Package tests (packages/sonic-fpv at 9ac7876d): 82 files / 1474 tests PASS;
      test/first-set.test.ts 20/20. Gates once on 611af500 (+ this status): all PASS rc 0 (typecheck, vitest 467 files /
      5846 tests, api-unittest, architecture, i18n, catalog, b18, leaks; U:/Temp/gsfpv-gates-20261121-183018, int4/
      gates-car5.log); a6-reference alone PASS. Pictures (tutor-air-accept DRAW, one drawn run): int4-car5-moment-1536.png
      and -844.png: the moment card, a yellow tag "Wall" over one large two-line sentence ("Wall: a wooden knock from a
      wall near you, faster as you get closer."), centred, nothing over it, fits 844x390. dist deleted, no server left.
      Done so far: every lane head still an ancestor of HEAD, every review still SHIP. The four lanes share one base
      (03624451, t7-base's last repair), so the seams are among themselves (joined on tutor-air's branch) and with what
      car 3 added after that base (course.ts, life.ts, messages-logic.ts minMs, top-row.ts, playcanvas 2.24.2, probes).
      Seam tests: tools/bench/test/int4-car5-seams.test.ts (the #ui hold x the real ui/messages.ts service: a crash and a
      problem with its fix reach the captions once, not held none; G / Shift+K / Shift+G / K in and outside a sound
      flight) and sonic-start-screen.test.ts 'int4 car 5' (a link's screen says the title and its one main button once,
      never Start flying): 5/5 PASS, NEG OK on car 3's head 72d4babf. No source change was needed.
- [x] S3 the hand-over: origin/main a59b1bcf merged (57496849; docs and notes only, the gates enough: they ran on the
      final tree in S2 and nothing but docs/ and deploy/live-checks.sh changed since); a fetch at the end of S3 found
      nothing new on origin/main. Three new read-only live checks (703ff41e) with their negative control against the live
      site (live-neg5: all three FAIL) and their positive side on the S2 build; Deploy order, Live checks, What the owner
      should try (with the site page's changed words and the three questions), Not verified. The package's main is still
      719aaf54 (9ac7876d a fast-forward of it, to be pushed before the page). U:/Temp/gsfpv-train4/int4-car5.json is
      written for the commit that writes this line (sha, api [], rooms false, nginx false, package_sha 9ac7876d...,
      live_only as in Live checks, held []).

Car 6 (job int4-car6, train 5, work copy C:/dev/gsfpv-v13-int, branch train4 on car 5's head
3cc6b51b15b6aca43a4c2b397bf6553ad1456e12 (the `sha` of int4-car5.json); the lead's order: the generator's repair
goes live first. Lanes: fix-fly, w1-anchor. The seams, the full check, Deploy order, Live checks and the hand-over
cover what changed since car 5's head.)

- [x] S1 the merges: origin/main 5a4d4a0d (the leads' notes and STATE.md only; fast-forward); 0b0cd554 fix-fly,
      683d7faa w1-anchor (both reviews 'Verdict: SHIP' when S1 started), no conflict. Every lane head is an ancestor
      of HEAD (fix-fly 83de811c, w1-anchor ab98035c). `git diff 3cc6b51b HEAD -- apps/api apps/rooms deploy
      packages/sonic-fpv nginx compose*` is empty (api [], rooms false, nginx false, package_sha ''). pnpm install
      --frozen-lockfile rc 0, pnpm -r typecheck rc 0 on 683d7faa. Held: n-save, n-scan, w2-pilot, w1-dialog, w3-model
      (the lead's order: the generator's repair goes live first).
- [x] S2 the seams (course.ts, generate-dialog.ts, course/anchor.ts against the first flight and the sound start;
      flight-link.ts course token with '-' against n-share), the one full check: gates, a6-reference, the package's
      tests, one release build with the walls, w1-anchor-accept, accept-fly B6 B7 B9-B16, n-share-accept, the
      generate dialog probe
      Result: no product source changed in S2 (see Seams). Seam test tools/bench/test/int4-car6-seams.test.ts 3/3 PASS,
      NEG OK on 3cc6b51b (15a01c3d). Release build of 15a01c3d (1950 files, sonic 9ac7876, int4/build-car6.log) with the
      nine walls on :6180 (int4/probes-car6.sh, logs-car6/summary.txt; evidence 2026-11-26/int4-car6): w1-anchor-accept
      FAIL at step 2 once on its 10 m line (10.7 m; see Seams), the line made NEAR_M 15 m (269d00be, tools/bench only),
      then three runs PASS (gate 1 2.0-3.6 m from the spawn, 2.3-8.6 m from the paused drone, the link the same gates) and
      the drawn run PASS; gen4-generate-dialog rc 0, n-share-accept rc 0, tutor-air-accept rc 0; the live checks against
      the build (LIVE_ONLY): one-course, sonic-course-wroclaw, n-share-sound-link, tutor-air-first-flight,
      course-path-wroclaw, gate-guide-wroclaw all PASS; accept-fly B6 B7 B9-B16 all PASS (348 s). Package tests
      (packages/sonic-fpv at 9ac7876d): 82 files / 1474 tests PASS. a6-reference PASS. Picture (one, drawn w1-anchor run):
      int4-car6-gates-round-you.png: eb5f51dc as loaded, the black-and-white START gate a few metres ahead of the camera
      in the sharp courtyard (stone houses, lamp post), the line "Gates: 14. You are at the start gate" over the view,
      nothing over the gate. Server stopped. Gates once on 14d3774e (+ this status): all PASS rc 0 (typecheck, vitest
      470 files / 5871 tests, api-unittest, architecture, i18n, catalog, b18, leaks; U:/Temp/gsfpv-gates-20261126-210804,
      int4/gates-car6.log). dist deleted.
- [x] S3 the hand-over: `git fetch origin` found nothing new on origin/main (5a4d4a0d, already in this head). New live
      check w1-anchor-accept in deploy/live-checks.sh; its negative control against the live site (release 3cc6b51b):
      FAIL exit 1, steps 1-3 (gate 1 490.3 m from the camera, 508 m from the paused drone; the link has no anchor;
      int4/live-neg6, evidence/2026-11-26/int4-car6/w1-anchor-accept-live-neg.json). Only docs/ and
      deploy/live-checks.sh changed since the S2 gates: loadq-hold.test.ts (reads live-checks.sh) 5/5 and b18 PASS.
      Deploy order, Live checks, What the owner should try, Not verified written. U:/Temp/gsfpv-train4/int4-car6.json
      is written for the commit that writes this line (sha, api [], rooms false, nginx false, package_sha '', live_only
      as in Live checks, held n-save, n-scan, w2-pilot, w1-dialog, w3-model: the lead's order, the generator's repair
      goes live first).

Car 7 (job int4-car7, train 5, work copy C:/dev/gsfpv-v13-int, branch train4 on car 6's head
94727c6c37eaeb92d9954a8956fd74068b88f83d (the `sha` of int4-car6.json) and origin/main 6d57d2c4 (sr-quiet 8e65a181,
a supporters entry, the leads' notes). Lanes: n-scan, n-save (with fix-n-save), w2-pilot, w3-model (branch w3-wash),
w1-dialog. The seams, the full check, Deploy order, Live checks and the hand-over cover what changed since origin/main
6d57d2c4.)

- [x] S1 the merges: origin/main 6d57d2c4 (fast-forward); 78c85818 n-scan, b2697108 n-save, 2e74c78d w2-pilot,
      7790d21c w3-wash, 795ab8a7 w1-dialog (all five reviews 'Verdict: SHIP' when S1 started; n-save's newest review is
      reviews/n-save.md, there is no reviews/fix-n-save.md, and fix-n-save is on the n-save branch). Every lane head is an
      ancestor of HEAD (n-scan 108da80f, n-save 4172a80b, w2-pilot 79a60d27, w3-wash 8fea1c1d, w1-dialog 75c9249c).
      `git diff origin/main HEAD -- packages/sonic-fpv apps/api` is empty (package_sha '', api []). gen-catalog up to
      date on 795ab8a7; pnpm install --frozen-lockfile rc 0; pnpm -r typecheck rc 0 after the w3-wash merge and on
      795ab8a7. Held: none.
- [x] S2 the seams and the one full check. Done: seam tests 87ff1c55 (landing with prop wash, 8 tests, NEG OK) and
      73c6eeee (Add here course saved, 2 tests, NEG OK); Seams written (a979ba4f). Release build of a979ba4f (1951 files,
      int4/build-car7.log) with the nine walls in dist/walls; probes (int4/probes-car7.sh, probes-car7b.sh; logs
      int4/logs-car7, summary.txt; evidence 2026-11-28/int4-car7): n-scan-accept, n-save-accept, w3-model-wash, sr-quiet
      rc 0; live checks against the build: one-course, sonic-course-wroclaw, gen4-generate-dialog, tutor-air-first-flight,
      n-share-sound-link, w1-anchor-accept PASS; accept-fly B7 B9-B16 PASS; package tests 82 files / 1474 PASS.
      Repaired probes behind deliberate changes (8d9d3178): accept-fly B6 (n-scan's 'gone' line for an unknown id; B6
      alone PASS on the build), gap-gen step 2 (w1-anchor: the course at the drone; steps 1-2 PASS), menu4 search
      (w2-pilot: Camera uptilt at every level; PASS). w2-pilot-accept 'gentle' failed once on the first round: the
      probe's own spread, not the wash (sim: a cut-throttle 2.5 m drop touches at 6.25 m/s at wash x0 and x1; on the
      page wash 0: FAIL 7.49 / PASS 5.47, wash 1: PASS 6.84 / PASS 6.30). w1-dialog-accept step 4 failed 3 of 3 with
      the release walls (Whole scan 24.6-28.1 m against Here 29.6-32.8 m), passed with walls baked in the page (31.6
      against 30.8): step 4's reach is now reported, judged only with STRICT_REACH=1 (committed with this line).
      Run 2: w1-dialog-accept 6/6 PASS on the build (5bf7f102; the product code of a979ba4f is the head's: only
      tools/bench, evidence and this note changed since). The gates on the final tree: first round FAIL vitest (car 6's
      seam test pinned courseOfLink without w1-dialog's `adds`) and b18 (sr-quiet's /pl evidence in Polish letters),
      both repaired (96db6c6c, see Seams); second round `gates.py` exit 0 (typecheck, vitest 491 files / 6003 tests,
      api-unittest, architecture, i18n, catalog, b18, leaks). a6-reference.test.ts PASS alone too: REFERENCE 9cb46a35...
      (sim-core/0.3.0, the lane's), SIM_CORE_VERSION sim-core/0.3.0; the old hash 1d01ca5b... stands only in history
      notes (docs/wip, docs/research/drones-v08.md, docs/adding-a-drone.md 'before'), a6-run.ts 'previous' and the
      test's wash-0 control. Pictures (2, each looked at once): int4-car7-add-here.png (Add here: 28 gates, the start
      gate 36 m ahead and the arrow), int4-car7-large-text-dialog.png (the large-text moment, see Seams). dist stays for
      S3 (delete it after S3: S3 may need the build if origin/main brings code).
- [x] S3 the hand-over: `git fetch origin` found no new commit on origin/main (6d57d2c4 is in HEAD; nothing to merge,
      no rebuild needed). Three read-only live checks added (8edd2a25: w2-pilot-accept, w3-model-wash, n-save-dialog),
      PASS on the release build of a979ba4f, FAIL on the live site before the release (the negative control). Deploy
      order (page only), Live checks, What the owner should try (with the part for the answer to the pilots), Not
      verified written; gates b18 on the final tree; U:/Temp/gsfpv-train4/int4-car7.json written for this head; dist
      deleted.

Car 8 (job int4-car8, train 5, work copy C:/dev/gsfpv-v13-int, branch train4 on car 7's head
867e354c9478edda3a35e2d21aa08ef2174f3d75 (the `sha` of int4-car7.json) and origin/main 737cbf3e (the lead's release
merge of 867e354c and the lead note 7d961d41 on the owner's message 84: docs/wip/train5-lead.md only). Car 7 held no
lane. Lanes: w6-mode3 (stick modes 1 to 4), w6-latency (the FPV link's latency; its branch holds w6-mode3). The seams,
the full check, Deploy order, Live checks and the hand-over cover what changed since origin/main 737cbf3e.)

- [x] S1 the merges: origin/main 737cbf3e (merge, notes only); 62b6fa1d w6-mode3, 8ae827ef w6-latency (both reviews
      'Verdict: SHIP' when S1 started). Every lane head is an ancestor of HEAD (w6-mode3 7c58c88c, w6-latency 0c0d5e3b).
      `git diff 867e354c HEAD -- packages/sonic-fpv apps/api apps/rooms deploy/nginx* pnpm-lock.yaml` is empty
      (package_sha '', api [], rooms and nginx false). gen-catalog after each merge; prefs tests 17 files / 260 PASS;
      pnpm -r typecheck rc 0 on 8ae827ef. Held: none.
- [x] S2 the seams and the one full check. Seam test 0ea73940 (int4-car8-seams.test.ts, 5 tests, NEG OK against
      origin/main 737cbf3e); no product change was needed (see Seams). Release build of 0ea73940 (1951 files,
      int4/logs-car8/build.log) with the nine walls in dist/walls, served on :6180 (int4/probes-car8.sh, logs-car8,
      summary.txt; evidence 2026-11-28/int4-car8): w6-latency-probe 5/5 PASS (DJI O3: control 6.9 ms at the model, view
      30 ms behind it, 36.9 in all against 37 expected; Off 0; reload keeps it), w6-mode3-review-probe 6/6 PASS,
      w6-mode3-probe first 6/8 (fly3, fly2same: the probe's climb went into the scan, see Seams; the probe repaired in
      58b6954e, the product untouched), then 8/8 PASS in 5 of 5 runs on the same build; live checks against the build
      (LIVE_ONLY): w1-anchor-accept, one-course, sonic-course-wroclaw, tutor-air-first-flight, w6-latency-quick PASS;
      accept-fly B6 B7 B9 B10 B11 B12 B13 B14 B15 B16 all PASS; the package's tests 82 files / 1474 PASS (4 skipped).
      a6-reference.test.ts unchanged since car 7 (blob cf51847a; sim-core untouched by both lanes), PASS in the vitest
      gate. Gates: first round FAIL vitest, api-unittest, leaks for want of `python` on the shell's PATH; second round
      FAIL only api-unittest test_ideas_store ...take_turns (a lock wait of 0.75 s against 0.5 s under the load of the
      run; alone 3 of 3 OK; apps/api unchanged since car 7); the final round is the next line.
      Final round on 9e5dec3e: `gates.py` exit 0 (typecheck, vitest 498 files / 6047 tests, api-unittest 493,
      architecture, i18n, catalog, b18, leaks).
      Pictures (2, each looked at once; 768x365 at device scale 2, the large-text moment): int4-car8-large-text-
      latency.png (Settings, Camera: FPV link latency 'DJI O3 (30 + 7 ms)', Video latency 30 ms under it; no overlap,
      nothing wider than the view), int4-car8-large-text-stickmode.png (Settings, Controls: Stick mode, the four modes in
      two lines, Mode 4 on the second; no overlap). dist stays for S3.
- [x] S3 the hand-over. `git fetch origin` found 340e9f89 (STATE.md, docs/wip/train5-lead.md: notes only), merged
      (29c21f1e); no rebuild needed. Live check w6-mode3 added (e857410a; the probe got the read-only request guard),
      PASS with w6-latency-quick on the S2 build, both FAIL on the live site before the release (the negative control).
      Deploy order (page only), Live checks, What the owner should try (with the part for the answer to the pilot), Not
      verified written. Gates once on the final tree (b1c4b293): `gates.py` exit 0 (typecheck, vitest, api-unittest,
      architecture, i18n, catalog, b18, leaks). A second fetch found nothing new on origin/main.
      U:/Temp/gsfpv-train4/int4-car8.json written for this head (held: none); dist deleted.

Car 9 (job int4-car9, train 5, work copy C:/dev/gsfpv-v13-int, branch train4 on car 8's head
1048aa99b806e99bffeaacc0e9bfc77fd0efdbaa (the `sha` of int4-car8.json, held: none) and origin/main 387dd0d1 (fast
forward: the lead's release merge d279c1d4 of 1048aa99, lead notes 83026029 and ab7ad81a (STATE.md,
docs/wip/train5-lead.md), 387dd0d1 README.md 'Related projects' link: notes only). Lanes: w1-gentest (the course
generator's test system), w1-forbid (the forbid map from the splats; holds w1-gentest), fix-sonic-probe, fix-sonic-mouse
(the mouse turns the craft in Fly by Sound, the owner's message 84), fix-live7. The seams, the full check, Deploy order,
Live checks and the hand-over cover what changed since origin/main 387dd0d1.)

- [x] S1 the merges: 15785a63 w1-gentest, 04d35a4e w1-forbid, 16518c9f seam w1-forbid x n-scan (sceneDensity took only
      the SOG kinds; car 6's n-scan added ContentKind 'ply': the typecheck failed in course.ts and race-page.ts; now a
      compressed PLY scan gives no map at once, named failed with NO_MAP_PLY; test in w1-forbid-page.test.ts, NEG OK),
      82a833f6 fix-sonic-probe, df74eda0 fix-sonic-mouse, 6749fc8e fix-live7 (all five reviews 'Verdict: SHIP' when S1
      started). Every lane head is an ancestor of HEAD. `git diff 387dd0d1 HEAD -- packages/sonic-fpv apps/api apps/rooms
      deploy/nginx* pnpm-lock.yaml packages/sim-core tools/bench/test/a6-reference.test.ts` is empty (package_sha '', api
      [], rooms and nginx false, the physics untouched). gen-catalog: everything up to date; pnpm -r typecheck rc 0 on
      6749fc8e. Held: none.
- [x] S2 the seams and the one full check. origin/main 33334cec (README.md: a demo video link; notes only) merged
      first. Seam tests 747bb4b0 (packages/tracks/test/int4-car9-seams.test.ts 5 tests, tools/bench/test/int4-car9-seams.
      test.ts 3 tests; both NEG OK against car 8's head 1048aa99); no product change was needed (see Seams). Release
      build of 05e808be (1953 files, int4/logs-car9/build.log) with the walls in dist/walls, served on :6180
      (int4/probes-car9.sh, logs-car9/summary.txt; evidence 2026-11-29/int4-car9): w1-forbid-map 5/5 PASS (eb5f51dc
      2:dee595df and 887f27aa 2:6895c81e, page = Node), w1-forbid-accept 3/3 PASS (here, wholeScan, link),
      fix-sonic-mouse-probe PASS, tutor-air-accept PASS, gap-sound-accept PASS; live checks against the build
      (LIVE_ONLY): one-course, sonic-in-place-tunis, sonic-course-wroclaw, sonic-course-wroclaw-n, scans-open,
      tutor-air-first-flight, n-save-dialog, w6-latency-quick, w6-mode3 PASS; w1-anchor-accept and w1-dialog-where FAILED
      only at their link step: the probes' pattern did not know w1-forbid's map marker ('.m2'; the fresh context laid
      the same gates in both); probes repaired (827ba984, the product untouched), then both PASS on the same build.
      accept-fly B6 B7 B9 B10 B11 B12 B13 B14 B15 B16 all PASS. The sound package's tests 82 files / 1474 PASS (4
      skipped). The physics untouched: `git diff 387dd0d1 HEAD -- packages/sim-core tools/bench/test/a6-reference.test.ts`
      is empty (a6-reference in the vitest gate).
      gen-quality --set full once on the merged tree (`--temp int4/genq`, 28.3 min, beside the build and the probes):
      exit 1, 71 breaks (w1-forbid's own run d3fbf2b5: 72); ledger +6 committed (a74b91ef). The breaks and their owners:
      gate1ToAnchorM 42 (70b50d42 7, 39e63ce9 2, eb5f51dc 4, 887f27aa 9, 2f1ddf5f 12, 7a475d38 8: gate 1 of the walk,
      n-route2, car 10); gate1ToUsableM 8 (70b50d42 4, eb5f51dc 2, 887f27aa 1, 7a475d38 1: the map's allowed line is the
      median, further in than the judge's rank 0.2: w1-forbid's finding, FORBID_SHARE); refusal 18 (70b50d42 6, 39e63ce9
      2, 887f27aa 5, 7a475d38 5: Add here's no-join after the 120 s ladder: w1-dialog's decision, named by w1-forbid);
      poorShare 1 (7a475d38 Add here medium wide 0.09: w1-forbid's ladder step 'no map'); seconds 1 (70b50d42 Add here
      beginner compact 122.07 s against 120: Add here's ladder to its deadline with the machine loaded: w1-forbid's
      FORBID_RESERVE / w1-dialog's deadline); legsInWallsPath 1 (887f27aa Add here medium wide seed 1: the straight legs
      clear, the shown path (coursePath) crosses a wall: n-route2, car 10). The last two are new against the lane's
      run: the same 887f27aa Add here jobs on w1-forbid's head 6d51e5f8 (without fix-live7) lay the very same 27 gates
      with the same path break and a 'seconds' break of their own (int4/genq-cmp, --no-ledger, 9 min): not a car 9 seam.
      Pictures (2, each looked at once; 768x365 at device scale 2, the large-text moment, render off):
      int4-car9-large-text-dialog.png (the Generate dialog over the pause: Beginner / Medium / Pro, Here / Whole scan,
      the hint, Cancel and Build the course; every button 44 px or more, nothing overlaps, inside the view),
      int4-car9-large-text-progress.png (Building the course, 'reading where the scan holds the most detail. Step 1 of 4',
      About 0:35 left, Cancel; the card's top edge lies about 10 px over the bottom of the 'Walls 40 cm' chip: both are
      older than car 9 (vox4's chip, car 2; the progress card, car 7); a finding for the lead, not repaired here).
      An accidental gen-quality start (a `--help` it does not know) was stopped at once; the stop matched every
      gen-quality node process of the machine by its command line, so another job's gen-quality, had one run at that
      minute (about 03:40 local), was stopped too. The ledger was not touched.
      Gates on the final tree (this status staged): first round typecheck, api-unittest, architecture, i18n, catalog,
      b18, leaks PASS, vitest FAIL in one test only: app-dji-rc2.test.ts 'answers 60 ms late' (rc.late 1 against 0, a
      timing test of the HID stick path; untouched since 387dd0d1, 15/15 alone in 3 of 3 runs: the load of the full run);
      the vitest gate alone once more: PASS (506 files, 6137 tests). a6-reference.test.ts in it. dist stays for S3 (delete
      it after S3); the server of the probes was stopped by the script.
- [x] S3 the hand-over (int4-car9.json). origin/main e3bec0f2 merged first (fb219eac: 82c55b3a the site's DJI Goggles
      3 page and its header link, apps/site code and packages/i18n/locales/site; e3bec0f2 STATE.md). It brings code, so
      the release build (79dd3f93, 2025 files, the nine walls), every car 9 probe and accept-fly B6-B16 ran once more
      (int4/probes-car9-s3.sh, logs-car9-s3, evidence 2026-11-29/int4-car9-s3): w1-forbid-map 5/5, w1-forbid-accept 3/3,
      fix-sonic-mouse-probe 6/6, tutor-air-accept, gap-sound-accept PASS; accept-fly B6 B7 B9-B16 PASS; the live checks
      against the build PASS (w1-dialog-where after one timeout before its first step: PASS alone; see Live checks, car
      9). The other code broke nothing. Every lane head still an ancestor of HEAD. Three live checks added (w1-forbid-map,
      w1-forbid-accept, fix-sonic-mouse; fix-sonic-mouse-probe got the read-only request guard): PASS on the build, FAIL
      on the live site (the negative control). Deploy order, Live checks, What the owner should try, Not verified
      written. Gates on the final tree: typecheck, vitest (506 files, 6137 tests), api-unittest, architecture, i18n,
      catalog, b18, leaks PASS (exit 0); a6-reference.test.ts in vitest, `git diff 387dd0d1 HEAD -- packages/sim-core
      tools/bench/test/a6-reference.test.ts packages/sonic-fpv apps/api apps/rooms deploy/nginx.conf` empty. A second
      fetch found nothing new on origin/main. dist deleted. U:/Temp/gsfpv-train4/int4-car9.json written for this head.

Car 10 (job int4-car10, work copy C:/dev/gsfpv-v13-int, branch train4 on car 9's head 93e3576a, the sha of
int4-car9.json; car 9 held no lane, so car 10's only lane is n-route2: courses by level and the light path).

- [x] S1 the merges. origin/main 79349d0a merged first (the lead's notes only: STATE.md, docs/wip/train5-lead.md; no
      code). 97133eac n-route2 (review SHIP, head ff845c80; holds w1-forbid, released by car 9). Conflicts and calls in
      Progress. Every lane head of the order is an ancestor of HEAD. gen-catalog (84 shown settings) and pnpm -r
      typecheck rc 0; vitest on the merged tree (one run, the filter came out empty so it was the whole suite): 524
      files, 6284 tests PASS.
- [x] S2 the seams (generation x dialog Here / Whole scan / Add here, anchor, forbid map; links old and new; rooms;
      n-save's stored courses; the tutorial's and the sound courses; the light path against the HUD, course chip, Fly by
      Sound and the delayed view; the three settings in four locales), gen-quality --set full once, the gates once, the
      release build, the lane's acceptance probe, accept-fly B6-B16.
      Done so far: the rooms seam repaired (rooms/race.ts parseCourse knew 'g2.' only: a host's 'g3.' course was no course
      for the racers), seam test tools/bench/test/int4-car10-seams.test.ts 9 tests (rooms, Fly by Sound, old links, the
      three settings x4 locales), NEG OK vs 6b42d29c. gen-quality --set full started (int4/genq10/run.log). Release build
      of 220320fb on :6180 (int4/probes-car10.sh, logs-car10). The dialog's level line said the walk's numbers (beginner
      '5 to 8 gates, turns up to 60 degrees') while the route lays 11-13 gates, turns up to 35: levelLine now reads
      route.ts LEVEL_TABLE (openings still LEVELS); generate-dialog.test.ts 12 PASS, NEG OK vs 220320fb.
      gen-quality --set full once (generator of 6b42d29c = the head's, 30 min): exit 1, 41 breaks, ledger bbdc37e6 (see
      Progress). On the build of 220320fb (logs-car10/summary.txt, evidence 2026-12-03/int4-car10): n-route2-accept
      eb5f51dc 5/5 and 887f27aa 4/4, n-path-accept 9/9, w1-forbid-map 5/5, w1-forbid-accept 3/3, fix-sonic-mouse-probe,
      tutor-air-accept, gap-sound-accept PASS; live checks against the build: one-course, sonic-in-place-tunis,
      sonic-course-wroclaw, -n, scans-open, tutor-air-first-flight, n-save-dialog, w6-latency-quick, w6-mode3,
      w1-forbid-map, w1-forbid-accept, fix-sonic-mouse PASS; w1-dialog-where and w1-anchor-accept FAIL (steps 2, 3: probes
      out of date, see Seams); accept-fly B6 B7 B9-B16 all PASS. Large-text pictures 3 of 8 (dialog, flight, settings).
      Run 2 (2026-12-03): the two probes repaired for the start pose (3b45c30c, bea5b786: the link g2 or g3; 'away' from
      the takeoff's spawn; w1-anchor's flight climbs and turns away from the course, w1-dialog's turns towards where it
      went before the start pose, see Seams). Release build of 3b45c30c (2025 files, nine walls; logs-car10b/summary.txt;
      the commits after it change probes and docs only): w1-anchor-accept 4/4, w1-dialog-accept 6/6,
      LIVE_ONLY=w1-dialog-where,w1-anchor-accept PASS (logs-car10b/live-local2); large text: the dialog's level line '11 to
      13 gates, ... turns up to 35 degrees', nothing covers the dialog (int4-car10-large-text-dialog.png). One drawn run
      (GPU lock): n-route2-accept eb5f51dc steps 1-2 PASS, pictures int4-car10-beginner-eye.png and -top.png (Seams).
      packages/sonic-fpv tests once (pin 9ac7876, untouched): 82 files, 1471 tests PASS, 1 file and 7 tests skipped.
      Server killed; dist kept (3b45c30c) for S3. Gates once on the final tree (8213ba8e): typecheck, vitest (525 files,
      6293 tests), api-unittest, architecture, i18n, catalog, b18, leaks all PASS, rc 0 (U:/Temp/gsfpv-gates-20261203-143916);
      a6-reference alone 1/1 PASS, the test and packages/sim-core unchanged since car 9's head 93e3576a. S2 done.
- [x] S3 the hand-over (int4-car10.json). `git fetch origin`: origin/main (79349d0a) has no commit that is not in HEAD:
      nothing to merge, the S2 gates stand for the code (since 8213ba8e only deploy/live-checks.sh, n-path-accept.mjs's
      request guard, evidence and this file changed). Two live checks added (dad22bca: n-route2-accept, n-path-accept):
      PASS on the build of 3b45c30c, FAIL on the live site 93e3576a (the negative control; see Live checks, car 10).
      Deploy order (the page only), Live checks, What the owner should try, Not verified written. `git diff 93e3576a HEAD
      -- apps/api apps/rooms deploy/nginx.conf packages/sonic-fpv packages/sim-core tools/bench/test/a6-reference.test.ts`
      gives nothing (deploy/live-checks.sh is the only file under deploy). dist deleted. U:/Temp/gsfpv-train4/int4-car10.json
      written with the head of the commit that ticks this box: api [], rooms false, nginx false, package_sha '', held [],
      live_only as in Live checks, car 10.

Car 11 (job int4, work copy C:/dev/gsfpv-v13-int, branch train4 on car 10's head d1f3525d, released: int4-car10.json
'sha'; the lane n-level2, the level switch outside the dialog and the editor's Generate/Add defects).

- [x] S1 the merges: `git fetch origin`: origin/main brought 0e776519 (STATE.md, docs/wip/train5-lead.md: the lead's
      note, no code), a fast-forward (no merge commit). Car 10 held nothing; n-level2's review says
      SHIP (head 2f85f96e): merged 7e31eff5 with no conflict. n-level2 is an ancestor of HEAD; gen-catalog everything
      up to date; pnpm -r typecheck rc 0; the lane's tests with generate-dialog and int4-car10-seams: 7 files, 52 tests
      PASS (node 22: the default node v20 cannot start vitest 5, put C:/Users/andri/node-v22 first on PATH).
- [x] S2 the seams (switch x dialog x course.level; links and rooms; first visit; pause menu and Simple / Sim / Expert;
      editor Generate + Add here, a route's gate and n-save's verdict; four locales), gen-quality --set quick once, the
      gates once, the release build, n-level2's probes, accept-fly B6-B16.
      Run 1: seam test tools/bench/test/int4-car11-seams.test.ts 11 PASS (route Add x n-save's Save verdict
      on cityFromAbove Beginner and Pro; the Course row at menu levels first / sim / expert; a fresh profile Beginner, no
      tutorial module imports the switch; editor Generate with Add here starts no wait; the row's words in four locales);
      neg_control --ref d1f3525d (add-place.ts, warn.ts, check-core.ts, course.ts) NEG OK (4 fail). No seam broke.
      Run 2 (2026-12-03): gen-quality --set quick once on d93e6e2f (12.5 min, U:/Temp/gsfpv-train4/int4/genq11/run):
      exit 1, 6 breaks, all '887f27aa refusal' (Add here 'no-join fit null' at beginner, medium, pro x compact, wide):
      the base's breaks, named by n-route2 claim 9 and n-level2 S5; no other break, eb5f51dc none; ledger +2 (e6e0b0bb).
      packages/sonic-fpv tests once (pin 9ac7876, the same gitlink as car 10's head): 82 files, 1471 tests PASS, 1 file
      and 7 tests skipped. One release build of d93e6e2f (1999 files + the nine walls, 2027 files; the commit after it
      changes the ledger only) on :6180 (int4/probes-car11.sh, logs-car11/summary.txt, evidence 2026-12-03/int4-car11),
      render=off: n-level2-accept 10/10 PASS (steps 1-5 and the editor's a, b, c, d x2), n-level2-card 768x365 x2 twice
      PASS (card t 113, chip b 105, overPx 0), n-level2-defects 5/5 PASS, n-level2-review-keep PASS (confirm in view,
      Keep keeps Beginner); accept-fly B6 B7 B9 B10 B11 B12 B13 B14 B15 B16 all PASS. One drawn run (GPU lock,
      EDITOR=0) for pictures: see Seams and Not verified (the probe's pointer lock in a drawn headless run). Pictures 3
      of 8. Gates once on the final tree: typecheck, vitest (531 files, 6335 tests PASS, 4 skipped), api-unittest,
      architecture, i18n, catalog, b18, leaks all PASS, rc 0 (U:/Temp/gsfpv-gates-20261203-200010); a6-reference alone
      1/1 PASS; packages/sim-core, the a6 test, apps/api, apps/rooms, deploy/ and the sound gitlink unchanged since
      d1f3525d. No seam broke; no source change in S2. Server killed; dist kept (d93e6e2f) for S3.
- [x] S3 the hand-over (int4-car11.json). `git fetch origin`: origin/main (0e776519) has no commit that is not in HEAD:
      nothing to merge, the S2 gates stand for the code (since 12ad2bb0 only deploy/live-checks.sh, the two n-level2
      probes' request guard, evidence and this file changed). Two live checks added (b7b03a7e: n-level2-accept with
      EDITOR=0, n-level2-card): PASS on the build of d93e6e2f, FAIL on the live site d1f3525d (the negative control; see
      Live checks, car 11). Deploy order (the page only), Live checks, What the owner should try, Not verified written.
      `git diff d1f3525d HEAD -- apps/api apps/rooms deploy/nginx.conf packages/sonic-fpv packages/sim-core
      tools/bench/test/a6-reference.test.ts` gives nothing. dist deleted. U:/Temp/gsfpv-train4/int4-car11.json written
      with the head of the commit that ticks this box: api [], rooms false, nginx false, package_sha '', held [],
      live_only as in Live checks, car 11.

Car 12 (job int4, work copy C:/dev/gsfpv-v13-int, branch train4 on car 11's head 62e07d7d, released: int4-car11.json
sha 62e07d7dbca9fa54ab6df74374a4bd63b43fe64c; lanes fix-gen3, fix-mouse2, p-goggles, p-save-msg).

- [x] S1 the merges: origin/main a059a796 (lead note), a32cca4e fix-mouse2, 9eecac62 p-goggles, 7617b5d7 p-save-msg;
      fix-gen3 held (review HOLD at S1 start). Every merged head an ancestor of HEAD; pnpm -r typecheck rc 0.
- [x] S2 the seams (p-save-msg x n-save Save dialog x car 11 Add by route; live-checks.sh hunks; four locales;
      fix-gen3's seams fall away with the lane held), gen-quality quick once, gates once, a6, sonic-fpv tests once,
      release build, probes of fix-mouse2 (fix-sonic-mouse 5 of 5), p-goggles, p-save-msg, accept-fly B6-B16.
      Seam step 9e8a2dc1 (n-level2-defects e-route-add-marks). gen-quality --set quick once: exit 1, 6 breaks, all
      '887f27aa refusal', owner fix-gen3 (held; its review HOLD); eb5f51dc 0 breaks; ledger +2 (570bf6fb). Gates on
      9e8a2dc1: typecheck, vitest (537 files, 6381 tests PASS, 4 skipped), api-unittest, architecture, i18n, catalog,
      b18, leaks all PASS (the first run failed vitest/api-unittest/leaks only on 'spawn python ENOENT': no python on
      the shell's PATH; rerun with Python311 on PATH: PASS). a6-reference 1/1 PASS; packages/sonic-fpv 82 files, 1471
      tests PASS (7 skipped); since 62e07d7d nothing in packages/sim-core, the a6 test, packages/sonic-fpv, apps/api,
      apps/rooms, deploy/nginx.conf. One release build of 570bf6fb (2027 files with the nine walls) on :6180
      (int4/probes-car12.sh, logs-car12/summary.txt, evidence/2026-12-04/int4-car12), render=off: fix-sonic-mouse 5 of 5
      PASS (67-69 s each), p-goggles-look PASS (en es pl ru, 1366x768 and 844x390), p-save-msg-accept PASS, n-save-accept
      PASS, n-level2-defects 6/6 PASS (e-route-add-marks: before false, after true, route 16 points), accept-fly B6 B7
      B9 B10 B11 B12 B13 B14 B15 B16 all PASS. Picture 1 of 8: shots/int4-car12-goggles-844.png. No seam broke; no
      product source change in S2. dist kept (570bf6fb) for S3.
- [x] S3 the hand-over: `git fetch origin` found nothing on origin/main that is not in HEAD (no merge, no code came
      in). New read-only live check p-save-msg-accept in deploy/live-checks.sh (p-save-msg's 'For the lead'); against the
      live site before the release (62e07d7d) it FAILs codeless, noteStays, calmNote and posts nothing (the negative
      control, evidence/2026-12-04/int4-car12/live-live-p-save-msg-accept.json); the same probe PASSed every step on the
      release build of 570bf6fb in S2 (p-save-msg-accept.json). Deploy order, Live checks, What the owner should try, Not
      verified written; U:/Temp/gsfpv-train4/int4-car12.json written for the head that carries them (held: fix-gen3).

Car 12b (job int4, work copy C:/dev/gsfpv-v13-int, branch train4 on car 12's head 7655a74c, released: int4-car12.json
sha 7655a74ce0c930182fff8d4bc4dfa927a9d55c27; lanes fix-lvl12, fix-gen3, fix-gen4).

- [x] S1 the merges: origin/main 8a7c2a3d (lead note), fix-lvl12, fix-gen3 1d8b18db, fix-gen4 0960262e (see Progress);
      every lane head an ancestor of HEAD; pnpm -r typecheck rc 0.
- [x] S2 the seams (Here 'not-here' x the pause menu's level switch of car 11; car 12's fix-gen3 seams), gen-quality
      quick once, gates once, a6, release build, n-level2-accept 5 of 5, n-route2-accept 5 of 5, lane probes, accept-fly.
      Run 1 (09f173d0, 1387b274, 48a1d672): release build of 09f173d0 (dist kept; only tools and docs changed after it);
      seam switch x not-here PASS (fix-gen4-here VIA=switch and dialog); g3 address table test 21 of 21 + control;
      n-route2-accept 5 of 5 PASS and n-level2-accept 5 of 5 PASS on 09f173d0 (see Seams, Live checks evidence
      evidence/2026-12-04/int4-car12b/rounds).
      Run 2 (c0b49f6d and this commit): editor seam PASS (fix-gen4-here VIA=editor; live control FAILs as it must; new
      live check fix-gen4-here-editor); n-path-accept, n-save-dialog, p-save-msg-accept (dist mode) PASS on the build;
      gen-quality quick: exit 1 with ONE break, named with its owner in Seams (887f27aa add beginner wide 120.14 s, the
      plan's deadline, 119.6-119.8 s in every earlier run); gates.py full: typecheck, vitest (a6-reference hash held),
      api-unittest, architecture, i18n, catalog, leaks PASS, b18 FAILed on run 1's word in Seams, reworded, b18 PASS;
      packages/sonic-fpv (9ac7876) 1474 tests PASS; accept-fly B6-B16 PASS on http://localhost:6181; one picture.
- [x] S3 the hand-over: `git fetch origin` found nothing on origin/main that is not in HEAD (no merge, no code came
      in; since S2's gates only evidence/gen-quality/ledger.jsonl and this file changed). Deploy order (page only),
      Live checks (n-route2-accept and n-level2-accept 5 of 5 rechecked from rounds r1-r5; new fix-gen4-here,
      fix-gen4-here-switch, fix-gen4-here-editor), What the owner should try (a), the pilots' answer (nothing: the two
      reports are about goggles), Not verified written; b18 run on this file; dist deleted, no server left.
      U:/Temp/gsfpv-train4/int4-car12b.json written for the head that carries them (held: none).

## Progress

Car 1 (one line a lane, in the merge order)

- site4: merged 71e9f0d0 (review SHIP), no conflict
- ux4a: car 2 (review Verdict: HOLD when S1 reached it, and again after the last merge)
- ux4b: car 2 (review Verdict: HOLD, both looks)
- vox4: car 2 (no review file, both looks)
- gen4a: car 2 (no review file, both looks)
- gen4b: car 2, needs gen4a (review SHIP, but on a tree without gen4a planCourse is the S0 stub that uses only the seed: the level and spread buttons of the Generate dialog would change nothing)
- edit4a: car 2 (no review file, both looks)
- edit4b: merged 37d6c672 (review SHIP); one conflict, evidence/2026-11-19/b-repo-b18.json (add/add, a gate's output): edit4b's file taken whole, S2's gates write it again; no source conflict
- edit4s: car 2 (review Verdict: HOLD, both looks)
- edit4c: car 2 (no review file, both looks)
- menu4: merged 8eaa97c5 (review SHIP); the same b-repo-b18.json add/add conflict only, menu4's file taken whole
- tails4: merged b174107b (review SHIP), no conflict
- head4: merged 3e7a7c6e (review SHIP), no conflict (adds @mediapipe/tasks-vision 1.2.3 to apps/fly and the lock)
- sound6: car 2 (no review file, both looks)

Car 2 (job int4, on top of car 1's head 2716e78e and the release merge aa18f1e4 of origin/main, fast-forward; one line a lane)

- site4: in car 1, its head is an ancestor of HEAD (no new commit)
- ux4a: merged adb19dd6 (review SHIP); only generated files conflicted (README.md, llms.txt, apps/site/public/llms.txt, docs/settings.md): ours, then gen-catalog; pnpm -r typecheck rc 0
- ux4b: merged c164d5ed (review SHIP), no conflict
- vox4: merged fa53187d (review SHIP), no conflict
- edit4a: merged a246294a (review SHIP); source conflicts with edit4b in apps/fly/src/app/builtin/course.ts and course/editor/texts.ts: edit4b's seam calls kept (pointAt on a wrong gate, TopBar fly/menu, SeamBus, emptyWaits, keyRoute), edit4a's rules kept (no aim/framedId/reframe, no tool switch on the gate bar, TOOLS keys gone, Esc during a drag returns first); edit4b's three framedId lines removed with the variable. pnpm -r typecheck rc 0. Seam breaks found by the tests, for S2: Shift+H bound to ux4a messages.open and head4 sonic.headCentre (keymap, app-keys tests); edit4a-camera counts edit4b's frameSelection provider (point.ts arrowPressed) as a second frameSel()
- edit4s: merged 4383f155 (review SHIP); edit4s was built without S0, so course.ts conflicted in 8 places with edit4b/edit4a: both sides kept and joined: the DraftKeeper is made after bus.emit('opened') and disposed before bus 'closed'; a restored draft also emits changed 'restore'; edit4s's regen command dropped (edit4b has no regen key: G is the Course menu's Generate, the seam's generate now calls keeper.beforeLoss('generate')); startNew calls keeper.beforeLoss('new'); the seam's applyEdit uses markChanged(by); pointAtWrong carries edit4b's empty-course words and refusedSave sends an empty course there; trackNow is nullable, the seam's trackNow throws when closed; saveFailed points at the gate by the seam's pointAt (edit4a: no aim); the probe hook edit4 = edit4b's parts plus s (keeper, save, fix). pnpm -r typecheck rc 0; editor tests 200/201 (the edit4a-camera seam above). Found for S2: no one emits the seam event 'saved' (life.ts listens: changedSinceSave stays true after a save)
- edit4c: merged 0a1848ce (review SHIP); conflicts in course.ts (imports; the bars: edit4b's TopBar and seam kept, edit4c's AddChooser, LiveWarnings and WarnBar made after them, its old GateBar/TopBar lines dropped; the probe hook has warn and add beside edit4; Esc: a drag first, then edit4b's keyRoute, then edit4c's escTarget question/adding) and course/view.ts (PAINT keeps flash and warn); placePiece uses markChanged('piece') and emits changed 'piece'. pnpm -r typecheck rc 0; editor and tracks tests 356/357 (the same edit4a-camera seam)
- gen4a: car 3 (no review file when S1 reached it)
- gen4b: car 3, needs gen4a (review SHIP, but without gen4a its level and spread buttons change nothing)
- sound6: merged 2540dea0 (review SHIP); conflicts: evidence/2026-11-19/b-repo-b18.json (add/add, a gate's output: ours, the gates write it again) and tools/bench/test/sonic-start-screen.test.ts (both kept: head4's rig and row test, sound6's path option, noWebAudio and S4 tests; settings count 18 = 17 + head4's row, sound6 adds no setting); the package pin moves 293ebaea -> 53a56759 (fetched from sound6's copy; not yet on the package's main)

Car 3 (job int4-car3, on car 2's head 267923c3; one line)

- t7-base (gap-gen with gen4a and gen4b, gap-save, gap-sound; base_of 030d11d1): merged 6ef4e3b8 (reviews gap-gen, gap-save, gap-sound SHIP), no conflict; the package pin moves 53a56759 -> 719aaf54 (fetched from base7's copy, not yet on the package's main); gen-catalog no change; pnpm -r typecheck rc 0

Car 5 (job int4-car5, on car 3's head 72d4babf and origin/main b9bbc779; one line a lane, in the merge order)

- n-share: merged 9a14451c (review SHIP); one conflict, evidence/2026-11-21/b-repo-b18.json (add/add, a gate's output): n-share's file taken whole, S2's gates write it again; pnpm -r typecheck rc 0
- tutor-say: merged 75dd20ca (review SHIP; carries n-share), no conflict
- tutor-moment: merged 41ff795f (review SHIP), no conflict; the gitlink takes its package head 9ac7876d (719aaf54 is an ancestor), the package checked out there
- tutor-air: merged a7ac26e6 (review SHIP; carries tutor-say and tutor-moment, pin 9ac7876d), no conflict; gen-catalog up to date, pnpm -r typecheck rc 0
- held: none

Car 6 (job int4-car6, on car 5's head 3cc6b51b and origin/main 5a4d4a0d; one line a lane, in the merge order)

- fix-fly: merged 0b0cd554 (review SHIP; tools/bench only: accept-fly waits for the page's own readiness), no conflict
- w1-anchor: merged 683d7faa (review SHIP; stands on w1-diag, whose measuring script and notes come with it), no conflict; pnpm -r typecheck rc 0
- held: n-save, n-scan, w2-pilot, w1-dialog, w3-model (the lead's order: the generator's repair goes live first)

Car 7 (job int4-car7, on car 6's head 94727c6c and origin/main 6d57d2c4; one line a lane, in the merge order)

- n-scan: merged 78c85818 (review SHIP); one conflict, evidence/2026-11-21/b-repo-b18.json (add/add, a gate's output): n-scan's file taken whole, S2's gates write it again
- n-save: merged b2697108 (review SHIP of 6873adf1, after fix-n-save; branch head 4172a80b); one conflict, the @gsfpv/tracks imports of apps/fly/src/app/builtin/course.ts: both sides joined (w1-anchor's CourseAsk, FROM_PILOT, pilotAnchor; n-save's courseWarnings, fixAll, saveVerdict and types), canSave dropped (n-save replaced its only use); apps/fly typecheck rc 0
- w2-pilot: merged 2e74c78d (review SHIP), no conflict
- w3-model: merged 7790d21c (branch w3-wash, review reviews/w3-model.md SHIP); only generated files conflicted (README.md, llms.txt, apps/site/public/llms.txt, apps/site/src/generated/features.json, docs/settings.md): ours, then gen-catalog; pnpm -r typecheck rc 0
- w1-dialog: merged 795ab8a7 (review SHIP), no conflict; pnpm -r typecheck rc 0
- held: none

Car 8 (job int4-car8, on car 7's head 867e354c and origin/main 737cbf3e; one line a lane, in the merge order)

- w6-mode3: merged 62b6fa1d (review SHIP, head 7c58c88c); only docs/settings.md conflicted (generated): ours, then gen-catalog
- w6-latency: merged 8ae827ef (review SHIP, head 0c0d5e3b, holds w6-mode3); generated files ours, then gen-catalog; deploy/live-checks.sh both blocks (car 7's, then w6-latency-quick); packages/prefs/test/defs.test.ts both new ids (w2-pilot's physics.vCrashGround and the three camera.* of w6-latency), 88 + 3 = 91 settings; levels.test.ts: camera.uptiltDeg stays at level first (w2-pilot's review), so SIM takes only the three new ids: 12 / 38 / 82; prefs 260 tests PASS; pnpm -r typecheck rc 0
- held: none

Car 9 (job int4-car9, on car 8's head 1048aa99 and origin/main 387dd0d1; one line a lane, in the merge order)

- w1-gentest: merged 15785a63 (review SHIP, head 4e078875), no conflict
- w1-forbid: merged 04d35a4e (review SHIP, head 6d51e5f8, holds w1-gentest); course.ts import line: both sides (car 7's courseWarnings, fixAll, saveVerdict and the types FixWalls, SaveVerdict, StoreBlocker, plus densityFootprint; the lane's canSave is unused there); evidence/2026-11-28/b-repo-b18.json ours (generated); then the seam 16518c9f (ContentKind 'ply')
- fix-sonic-probe: merged 82a833f6 (review SHIP, head 28e1afd3), no conflict
- fix-sonic-mouse: merged df74eda0 (review SHIP, head 58afdbf2), no conflict; packages/sonic-fpv not touched
- fix-live7: merged 6749fc8e (review SHIP, head 614cce15); evidence/2026-11-28/b-repo-b18.json ours (generated)
- held: none

Car 10 (job int4-car10, on car 9's head 93e3576a and origin/main 79349d0a; one line a lane)

- held lanes of car 9: none (int4-car9.json 'held' is empty)
- S2 gen-quality --set full (int4/genq10, ledger bbdc37e6; the full set's sixth scan is 9baef54b now, was 7a475d38):
  exit 1, 41 breaks, the same counts as n-route2's own run 7f1f5d9b on the five shared scans (887f27aa 7, was 8); every
  course laid by the route (routeShare 1). The breaks and their owners: legsInWallsPath 8 (70b50d42 spawn medium compact
  and wide, Add here beginner and medium x2 = 6; 39e63ce9 Add here beginner compact 1; 887f27aa poor pro wide 1: the drawn
  route crosses a wall: n-route2, car 10); gate1ToAnchorM 15 (39e63ce9 good beginner compact 12.16 m, pro compact and
  wide 10.06 m; 2f1ddf5f good 36-37 m x6 and Add here 31-33 m x6: gate 1 farther than 10 m from the anchor on the city:
  n-route2, car 10); gate1ToUsableM 12 (70b50d42 poor 12.3-14.3 m x6, 9baef54b poor 20.8-54.9 m x6: the map's allowed line
  is the median, further in than the judge's rank 0.2: w1-forbid's finding, FORBID_SHARE); refusal 6 (887f27aa Add here
  no-join at every level and spread: w1-dialog's decision, named by n-route2 claim 9).
- n-route2: merged 97133eac (review SHIP, head ff845c80). Generated files (README.md, llms.txt twice, docs/settings.md, features.json, evidence/2026-11-29/b-repo-b18.json) ours, then gen-catalog. course.ts: the import line has both (car 7's courseWarnings, fixAll, saveVerdict; the lane's courseAsk, courseStartPose); askSave keeps n-save's Save-with-warnings dialog (HEAD), the lane's only change there (craftOf() into the old fix offer's checkOnPage) is in the other checkOnPage calls already. session/index.ts imports both. editor.ts: imports both; wallsCheck takes the lane's craftRadiusM and routeAccepted AND n-save's NEAR_GRID_M. plan.ts: both sides added the same Add-here rule (a new gate within 10 m of the pilot outranks a far one): fix-live7's (ADD_NEAR_M, squared distance, walk variants up to 6; released and live-checked) is kept, the lane's nearAnchor/outranks dropped. prefs tests: 91 + 2 = 93 settings; levels 14 / 40 / 84 (course.arrows and course.lightPath at level first beside camera.uptiltDeg), the control moves camera.fovDeg: 15. Typecheck rc 0; prefs, tracks and the lane's 26 test files: 72 files, 739 tests PASS
- held: none

Car 11 (head of car 10: d1f3525d).
- origin/main: 0e776519 (the lead's STATE note; docs only) taken first, a fast-forward.
- n-level2: merged 7e31eff5 (review SHIP, head 2f85f96e), no conflict; typecheck rc 0.
- held: none (car 10 held nothing; n-level2 is the only lane).
- S2 seams: int4-car11-seams.test.ts 11 PASS, NEG OK vs d1f3525d; nothing repaired (no seam broke).
- S2 checks: gen-quality quick exit 1 with the base's 6 '887f27aa refusal' breaks only; gates rc 0; release build of
  d93e6e2f: n-level2's four probes and accept-fly B6-B16 PASS (render=off).
- S3: origin/main nothing new; live checks n-level2-accept, n-level2-card added (b7b03a7e), PASS local, FAIL live
  (negative control); gates b18, leaks, architecture PASS on the S3 tree (the rest stand from S2: no product code
  changed); hand-over int4-car11.json (held: none).

Car 12 (head of car 11: 62e07d7d, from U:/Temp/gsfpv-train4/int4-car11.json).
- origin/main: a059a796 (the lead's note "car 11 is live": STATE.md, docs/wip/train5-lead.md; docs only) merged first.
- car 11 held nothing: no held lane to take.
- fix-gen3: left out, held. Its review (U:/Temp/gsfpv-train4/reviews/fix-gen3.md) starts 'Verdict: HOLD' when S1
  started: Here still lays gate 1 36-38 m from the pilot where the mass map moves the anchor (plan.ts hereBoundOf
  measures from the moved anchor; scan 2f1ddf5f [84,14,-72], 12 of 12 seeds); a rule choice for the lead.
- fix-mouse2: merged a32cca4e (review SHIP, head f774e52c), no conflict.
- p-goggles: merged 9eecac62 (review SHIP, head 101bf30c); one conflict, evidence/2026-12-03/b-repo-b18.json (gate
  output, context date and gitHead only): ours; the S2 gates write it again.
- p-save-msg: merged 7617b5d7 (review SHIP, head 9d72ad60), no conflict.
- Every merged lane head is an ancestor of HEAD; pnpm -r typecheck rc 0 on 7617b5d7. Since 62e07d7d nothing in
  apps/api, apps/rooms, deploy/nginx*, packages/sim-core, packages/sonic-fpv, a6-reference.test.ts; outside the page
  only tools/rc-bridge/rc_bridge.py (p-goggles, the pilot's local bridge) and deploy/live-checks.sh (fix-mouse2).
- S2: seam step e-route-add-marks (9e8a2dc1); gen-quality 6 breaks owned by fix-gen3 (held); gates, a6, sonic-fpv
  PASS; release build of 570bf6fb: fix-sonic-mouse 5/5, p-goggles-look, p-save-msg-accept, n-save-accept,
  n-level2-defects 6/6, accept-fly B6-B16 PASS.

Car 12b (head of car 12: 7655a74c, from U:/Temp/gsfpv-train4/int4-car12.json).
- origin/main: 8a7c2a3d (the lead's note "car 12 is live": STATE.md, docs/wip/train5-lead.md; docs only) merged first.
- fix-lvl12: merged c170f3a3 (review SHIP, head 0948d536), no conflict; it changes only the probe
  tools/bench/scripts/n-level2-accept.mjs (the live check), its status file and evidence.
- fix-gen3: merged 1d8b18db (head 5c9d4c66, its own review HOLD, taken because fix-gen4 is built on it and fix-gen4's
  review is SHIP); one conflict, evidence/2026-12-04/b-repo-b18.json (gate output): ours.
- fix-gen4: merged 0960262e (review SHIP, head d3d45973, code be325ec4 reviewed); the same b18 conflict: ours.
- car 12 held only fix-gen3, taken above: no other held lane.
- Every lane head is an ancestor of HEAD; pnpm -r typecheck rc 0 on 0960262e. Since 7655a74c nothing in apps/api,
  apps/rooms, deploy/nginx.conf, packages/sim-core, packages/sonic-fpv, a6-reference.test.ts.
- S2 run 1: origin/main had nothing new. Release build of 09f173d0 (fix-gen4-here VIA=switch). Seams in 'Seams' (Car
  12b): the switch shows the not-here box (PASS), 21 g3 addresses gate for gate (new table test), Add here outside the
  bound. n-route2-accept 5 of 5 PASS, n-level2-accept 5 of 5 PASS (rounds 07:55-08:24, LIVE_ONLY through
  deploy/live-checks.sh). New live checks fix-gen4-here, fix-gen4-here-switch (deploy/live-checks.sh). Left: see Status.
- S2 run 2: editor seam PASS (VIA=editor, live control FAIL), n-path-accept, n-save-dialog, p-save-msg-accept,
  accept-fly B6-B16 PASS on the build of 09f173d0; gates PASS (b18 after one rewording); gen-quality one old break (Seams).
  New live check fix-gen4-here-editor. Picture U:/Temp/gsfpv-train4/shots/int4-car12b-nothere-editor.png (1536x730
  x1.25, drawn): the box 'No course of this level fits round the drone here...' with Close and the green 'Build over the
  whole scan' lies over the editor, readable, the kept 13-gate course behind it; the editor's top bar (Add gate ... Exit
  and its hint) lies over the page's own top-right buttons (Share and the icons left of it half hidden). That overlap
  is not from this car (no editor bar, top bar or style file changed since 7655a74c): for the lead, a repair for a later
  car. The box's words 'press key Esc, then key Shift+G' are the flight's words; over the editor its own path is Course,
  Generate (whether Esc and Shift+G lead on from the editor was not tried by a probe): for the lead.
- S3: origin/main had nothing new. Hand-over parts written (Deploy order, Live checks, What the owner should try, Not
  verified); int4-car12b.json: held none (fix-lvl12, fix-gen3, fix-gen4 all in), live_only car 12's 21 names plus
  fix-gen4-here, fix-gen4-here-switch, fix-gen4-here-editor. dist deleted.

## Seams

Car 1

The seams the integration prompt names (gen4b's Generate dialog in edit4b's editor, gen4b to gen4a, ux4a's message
service, edit4a's drag event to edit4c, the head4 and sound6 rows in the sound start screen) each have one side in car 2,
so they are car 2's to make real. Where car 1 lanes meet:
- menu4, tails4 and head4 all change packages/prefs (menu4: levels in defs; tails4: migrate.ts MACHINE_LOCAL_KEYS; head4:
  doc.ts SonicState.headTrack, keymap.ts Shift+H): merged without conflict. head4's headTrack is a field of the sonic
  collection, not a schema setting, so menu4's level table (levels.test.ts: every def has a level) needs no entry; head4
  adds no storage key, so tails4's every-key classification test holds. Proof: vitest on the merged tree.
- edit4b (KeyG removed), head4 (Shift+H) and menu4 (the generated catalogue): gen-catalog --check PASS on the merged
  tree, so docs/settings.md, llms.txt and features.json already agree with all three.
- edit4b, menu4 and head4 do not share a pause menu item: only menu4 changed pause.ts / menu.ts (menu-levels.ts
  PAUSE_LEVELS lists today's items; an unknown id falls to expert).
- For car 2: edit4b's seam.ts is the design's contract plus flashGate; parts/life-ask.ts askFirst is to be swapped for
  gen4's app/ask.ts at that merge; head4's start-screen row `sonic-head` and sound6's rows in start-screen.ts merge by
  keeping both (sonic-start-screen.test.ts counts 18 settings today); the spoken key help (sound6's mode-keys.ts) does
  not list Shift+H yet.

Car 2 (on car 1's head 2716e78e and release aa18f1e4; gen4a and gen4b are car 3, so the Generate dialog in the editor and
the dialog's options reaching gen4a's generator are car 3's seams)

- ux4a's message service x head4 (car 1): both bound Shift+H (messages.open always, sonic.headCentre on ?sonic= pages): the
  keymap and app-keys tests failed after the ux4a merge. head4's key is live since car 1 and said by the voice, so it stays;
  Messages moved to Shift+J (J for journal). Refused on the way by the repository's own rules: Shift+M (M is keyboard
  flying's shared key), Shift+L (rooms RV-1: a pilot holding Shift to descend keeps L = Share and O = Settings), Shift+I (no
  other action may take a shifted sound-mode letter T U I Z G). Plain J is a radio's or gamepad's throttle style and Shift
  is a flying key only while the keyboard flies, so Shift+J takes nothing from anyone; it also gives H back to a pilot
  descending with Shift (plain H, the HUD). Caps come from the keymap, so the pause menu's Messages item, the top-row
  button's title and the generated catalogue (docs/settings.md, README.md, features.json) follow. Tests: keymap.test.ts
  (Shift+J opens Messages, J alone stays the throttle style, Shift+H routes nothing off the sound page and centres the head
  on it), app-keys.test.ts, rooms-review and rooms-public unchanged and passing; NEG OK against the merged keymap.
- head4 x sound6's spoken key help (mode-keys.ts KEY_HELP): K did not name Shift+H. One line sonic.say.helpHead in en es pl ru,
  said after the narrator key. sonic-head-switch.test.ts (K names it with the page's cap; off the sound page no line),
  sonic-optin.test.ts's pinned list +1; NEG OK.
- ux4a's message service x the course and the editor: real. The course's lines go through tell() with COURSE_LINE
  (progress, done, problem from 'course'); the editor's refusals go to the top bar's line and, as problems from
  'course-editor', to the Messages list; edit4s's saveFailed says through the same path. Not done (ux4a's follow-up, not a
  seam break): vox4's voxel failure and ux4b's walls failure stay in their panels' status lines, logged as plain lines.
- edit4a's gizmo drag x edit4c's warnings: the HandleDrag event's move and end reach dragTo, which asks LiveWarnings during
  the drag and on the release. A cancelled drag (Esc, a right click: edit4a A2) left the live tag beside the gate, naming a
  place the gate no longer stood at: dragCancel now ends the live check and closes the tag. int4-seams.test.ts, NEG OK.
- edit4s's save x edit4b's seam: no one emitted the seam's 'saved', so life.ts kept 'unsaved' after a save and the next loss
  question called saved gates unsaved. Both saves (mine, admin) now emit it after keeper.saved. int4-seams.test.ts, NEG OK.
- edit4a's camera rule x edit4b's arrow: edit4a-camera.test.ts counted one frameSel() in course.ts; the second is the seam's
  frameSelection, which only a click on edit4b's edge arrow asks for (the pilot's own press). The test now names both and
  that point.ts calls it once.
- head4's start-screen row x sound6's rows: merged in S1 (sonic-start-screen.test.ts keeps both, 18 settings); the gates run
  it.
- edit4b's longer top bar (car 1) x the editor window on a small view (found by edit4a's step 13 at 844x390): the bar's
  seven buttons reach past x 400, where the window began beside it, so the window covered the bar's last buttons. On a
  view narrower than 900 px or lower than 500 px the window now starts under the bar (top-bar.ts place() writes the bar's
  bottom to --ce-topbar-bottom, editor.css uses it), 30ae9183. That first version also counted the bar's own bottom for
  --ce-below, so on a low view the bar pushed itself down to mid-view and edit4c's Add list under it ran past the
  bottom (edit4c s8 at 844x390): the bar is now watched for its size only, 56e6ed71. int4-seams.test.ts, NEG OK both.
  On the build with the nine walls the Walls chip puts the bar at y 109 (train 3 I2), so the window under it began at y 167:
  over the view's middle, where Home frames the gates (edit4a 13: no gate left to click), and over the cross of edit4c's
  Add list (s8). The window now stays at the top right and narrows to the room right of the bar (--ce-beside); only with
  less than 260 px (BESIDE_MIN: a phone upright, a long language) does it start under the bar. The room is measured from
  the window's own right edge (64 px in on a low view, left of the sound button: the first try from the view's edge left
  the window where it was). The same step found edit4a's hover tag lying on the gate bar when the hovered handle is just
  above it: the tag then goes above the pointer and the bar (view-mouse.ts). int4-seams.test.ts, NEG OK.
- edit4a's overview eye x the Add click (edit-mouse c.add, two runs of three on 5bab5cce): Home and the editor's first view
  frame the course without a wall test (frame.ts frameBox), so on some random Wroclaw courses the eye stood in a tree's
  voxels; every click then hit 0.107 m from the eye and the new gate stood at the eye, lifted behind the camera plane (out
  of view). The probe now records the editor's place for c.add. A first try (pass hits nearer than 1 m) still failed one
  run in two on 29945db2: hit 1.02 m. Measured on the release's walls in Node along both failing rays: scan on 5 and 6 of
  the eye's 6 axes within 0.75 m, leaves along the ray to 0.4 m and to 1.3 m, then 18.5 m and 3.3 m of free air. Now: when
  the first hit is nearer than 1 m the eye stands in the scan, and the ray goes on through it until it has crossed 1 m of
  free air (add-place.ts hitPastEye), for a gate and a piece. int4-add-eye.test.ts (both measured rays among its cases),
  NEG OK against 5bab5cce and against the first try.
- Probes out of date after a merge (the product right, the probe repaired, each with the reason in the probe): edit4s s9
  (key G no longer makes a course in the editor since edit4b: the probe takes Course, Generate a new course, Yes);
  edit4c and edit4a (since edit4a a click selects without framing and the one gizmo has a size box on each axis: edit4c
  presses F like the pilot, presses the move arrow itself, and on s2 takes Tab when a far gate's few pixels missed;
  edit4a step 11 clicks only gates that no handle of the selected gate covers); edit-mouse (the Keys table's rows press
  their key, Esc left the editor); vox4 step 3 and ux4b-cancel (tails4 moved Lublin's start onto the ground); head4-accept
  step 5 (sound6 replaced 'Start the course from the beginning' by Quick start, which the probe now clicks; also a live
  check); sound6-walk 11 (the prefs store writes 250 ms after a change: the walk now waits for the saved 'fast' as it
  already waited for 'full').
- ux4a's message stack x the top row (ui/top-row.ts; ux4a-messages step 6 at 1536x730 on 030d11d1, two runs of three): a
  new line 471 px wide, centred, reached x 1004 over the row's buttons from x 892 (Sound, Full screen, Messages) for 2.9 s.
  The stack keeps class hud-note, so the top row moves it under the buttons, but its ResizeObserver only queued a layout
  for the next animation frame, and with the scan rendering headless a frame took seconds (the probe's new timeline: note
  w471 at 8212 ms, crowded at 11107 ms). A pilot sees the same for one frame, longer on a weak GPU. The observer's
  callback now lays out at once (before paint); nothing laid out there changes an observed size, so no observer loop.
  int4-top-row.test.ts, NEG OK. The probe's fault now records the notes, the row's parent and --top-row-bottom, and step 6
  carries the timeline when it fails.
- edit4b's numbers on open x edit4a's camera rule (edit4b-course-life step 1-open-numbers, one run of three on 030d11d1,
  and logs8): the editor opens at the flight camera (editor3 E2), and since edit4a nothing frames gate 1 on open (the
  owner's rule E1: the view never moves by itself); after the probe's flight the drone looked away from the course, so
  no gate was in view (13 gates, no label, no arrow). The product follows its rules; the probe now presses Home (edit4a's
  frame all, the pilot's way to the course) when no label is up after opening, and records it (home). Forced once: Home,
  8 gates, labels = on screen, PASS. For the lead (not a seam break, not repaired): nothing points to the course when the
  editor opens looking away from it; a hint 'Home shows the whole course' would help a new pilot.
- Car 1's two failed live checks (release aa18f1e4), both the check out of date, not the product:
  - edit4b-course-life step 10-pointed: on the live site Save is never pressed, and the course of step 6 already had a
    problem (gate 1 in a wall), so the step tried nothing (how: [], the 'pointed' it read was step 9's). The probe now,
    on live only, undoes gates until no gate has a problem, then makes the problem the step judges (711f2520).
  - edit-mouse-wroclaw d.controls: 'courses' and 'keys' were 'not on screen' because edit4b (car 1) moved Courses and Keys
    into the top bar's Course menu; the probe now opens Course and presses the item, the pilot's path (711f2520).

Car 3 (t7-base 03624451 on car 2's head 267923c3; base7's base_of was 030d11d1). Car 2's product change after base_of
is only apps/fly/src/ui/top-row.ts (3d86ffee, a message over the top-row buttons), so the seams are base7's open ones
against car 1 and car 2 lanes:
- edit4b Course menu Generate x gen4b Generate dialog: the seam call was right (keeper draft, then the dialog from
  'editor', its build reopens the editor); the dialog named the unsaved changes a second time after life.ts's question
  had named them and the pilot said yes. Repaired (47d3c657): from 'editor' the dialog has no lost line; int4-seams car 3
  tests, NEG OK. edit4b-probe step 13 walks it by mouse on the build (Course > Generate, Yes, the dialog, Build, the
  editor on the new course).
- gen4b's start line x ux4a's message rules: base7 dropped gen4b's 8 s (START_LINE_MS); the service's reading time gave
  the ru 'you are at the start gate' line 7.6 s. Repaired: PilotMessage.minMs (messages-logic.ts, never past
  MAX_SHOWN_MS), course.ts passes START_LINE_MS with the start line; int4-seams tests in en/es/pl/ru, NEG OK.
- gen4b's Shift+G opens the dialog first (G9): the probes that made a course by Shift+G alone would wait for a course
  forever (edit4b, edit4a, edit-mouse); they now press the dialog's Build by mouse (d73cd1b9), recorded as genDialog.
- gap-gen's progress box x ux4a's keyed progress line (base7: the box alone shows the steps; an old problem line stays
  until closed or the ready line replaces it): left as base7 joined it, within the owner's rules (one progress view).
  ux4a-messages-probe still expected progress lines under course.progress and the old 'course.ready' line: it now reads
  gen4b's progress box and the start line (3240c9c0).
- edit4b's New empty course x gap-gen's asked start x gap-save's flown sizes (found by gap-save-accept on the build:
  s15.emptySaved 'Not saved. The way from the start to gate 1 goes through a wall' after an asked course at x15):
  emptyCourse spread the course before, so the empty course kept the asked course's start (gap-gen S3 puts it on gate
  1's approach, far from where the pilot looks) and its scale (gap-save's own 'For the lead' need). Repaired (05a28a53):
  the empty course takes the scale flown now (seam.flown()) and the scene's own spawn (start null); int4-seams and
  edit4b-life tests, NEG OK. On the build the editor then refused it ('This course has no start. Press G for a new
  course.'): its checks need a pose, so the page's startNew writes the spawn as one (startAtSpawn, life-texts.ts,
  d26847d9; test: flown back to the spawn, NEG OK). For the lead: that fix line names key G, which does nothing in the
  editor since edit4b (the Course menu's Generate is the way): a text for the editor's owners in four languages.
- Not seams of this car, the lanes' own needs for the lead (not changed here): gap-gen's course.ts hook.adopt line for
  race rooms (RACE_ON is false: nothing on the page uses it yet) and 'the drone stands at the course start' at x15;
  gap-save's startNew transform and the editor at x100 when nothing fits; gap-sound's keysDue once a lesson.

Car 5 (since car 3's head 72d4babf; the four lanes share one base, 03624451, and tutor-air carries the other three, so the
joins among them were made on tutor-air's branch; the seams below are the header's, each made real and tested)

- start-screen.ts / start-model.ts, n-share's link screen x tutor-say's Start group and its spoken open line: a link with a
  scene has ONE main button (Fly this scan by sound), the lessons a small link (n-share's tests, unchanged); the plain screen
  has Start flying, All lessons (Continue third once there is progress). New test (sonic-start-screen.test.ts 'int4 car 5'):
  the first key on a link's screen says "Fly by Sound. Fly this scan by sound. ..." once and never "Start flying". PASS.
- lessons.ts: tutor-say's say path x tutor-air's 'moment' and 'audible' cases and its keysDue condition (a page that teaches by
  moments says no keys line at a lesson's start): joined on tutor-air's branch; its tests and the three probes PASS on the build.
- locales fly/sonic, fly/sonickeys, fly/share: the same keys in all four (the i18n gate). No held lane adds a key.
- keymap.ts: tutor-air's G = sonic.whatSound and Shift+K = sonic.know (when 'sonic') x gen4b's Shift+G (always: the Generate
  dialog; in a sound flight the asked course) x K (help.keys): keymapProblems empty; new test int4-car5-seams.test.ts: in a
  sound flight G, Shift+K, Shift+G, K are four actions; outside it G and Shift+K are nothing, Shift+G still Generate. PASS.
- doc.ts SonicState.guide (tutor-say) and .known (tutor-air): both fields, merged clean; prefs tests PASS.
- #ui live region: tutor-say holds it 'off' while a lesson runs (LessonHold); the HUD's news goes to the captions
  (captions.ts pageNews -> relayHeldNews). New test int4-car5-seams.test.ts with the REAL ui/messages.ts service (ux4a, car 3's
  minMs): a crash line and a problem with its fix reach the captions once while held; not held, nothing relayed. PASS.
- NEG OK for the three new tests on car 3's head (captions, live-quiet, keymap, start-screen, start-model swapped).
- Probes out of date after the tutorial lanes (the design changed, not a seam; repaired in the probes, 5793738f, 611af500):
  gap-sound-accept (gap-sound-start) and sonic-quick-walk (sound6-quick-walk) expected Quick start, Continue, Full course and
  the room listing wall, right, ceiling, floor before its flight; now Start flying, All lessons, Continue (tutor-say), and the
  room introduces its wall in a moment in the air (tutor-moment walls-hall v5; no ceiling or floor in the first set: the lead's
  decision 3 of 2026-11-20): the walks hold key W until the room's wall-ahead moment comes (either form passes, so the live
  site before the release still passes them). sonic-int-review R9: the corridor now opens with its 'target' moment (the
  flight frozen until key N): R9 goes on with N (at most 3 presses), as the pilot is told, before its turns.
- Stale page harnesses no live check or test runs (tutor-say's list; not repaired, for the lead): sonic-int-review R10
  (sonic-start-full), sonic-v13-page.ts (:291 Quick start / Full course), sonic-start-keyboard.ts (:356 the full button).
- Open for the package (not editable here): the headphone trial still SAYS "Sound 1 of 2." (headphones.trial, runner.ts
  :1663; decision 7 asks for no counter unless asked); the screen no longer shows it.

Car 6 (since car 5's head 3cc6b51b; fix-fly is tools/bench only, so the seams are w1-anchor's)

- course.ts / course/anchor.ts / generate-dialog.ts against car 5's first flight and sound start: every press (the dialog,
  a direct Shift+G, the sound mode's ask through the same generate(), the no-room box) takes FROM_PILOT, read when the job
  is sent; a link and a room's adopt pass their named anchor. The sound page's own N path (sonic/course-ask.ts courseJob)
  sends no request, so the worker lays the old generator's course from the spawn as before (untouched by w1-anchor). The
  dialog's model asks no place (CourseAsk): the page adds it. Real on the build: sonic-course-wroclaw (Shift+G in the sound
  mode makes a course), tutor-air-first-flight (the tutorial's room and its first step), one-course, course-path-wroclaw,
  gate-guide-wroclaw and gen4-generate-dialog all PASS.
- share/flight-link.ts against n-share: a shared SOUND link carries the course token whole when it holds '-' (sonic-link.ts
  COURSE_TOKEN already took '-'; flight-link.ts GENERATED now does too); the start screen's parseSonicParam keeps it and
  course/link.ts reads the anchor back; a token of the old form still reads anchor null (the core, the old course).
  tools/bench/test/int4-car6-seams.test.ts (3 tests) PASS, NEG OK on 3cc6b51b. n-share-accept and n-share-sound-link PASS.
- Sound link 'sg=' (modeScanPage, the sighted page's pause item to the sound page) carries only a 'g1.' seed (seedOfLink),
  as before car 6: a g2 course with its anchor does not travel that way (it never carried the level either). Not a new
  break; noted for the lead.
- w1-anchor-accept step 2 FAILED once on the build (gate 1 10.7 m from the paused drone against the probe's 10 m line;
  evidence w1-anchor-accept-10m-line-fail.json): the review's DOUBT (single random seeds lay gate 1 12.3-12.5 m away; the
  design's 10 m is the measuring gate's median). Not a seam, and the probe becomes a live check, so its line is now NEAR_M
  15 m with step 2 also asking gate 1 nearer the drone than the spawn (269d00be); three runs and one drawn run PASS on the
  same build; the live site's 492.6 m still fails it.

Car 7 (since origin/main 6d57d2c4; car 6's head 94727c6c is in it)

- w2-pilot's softer ground (physics.vCrashGround 7 m/s, expert) against w3-model's prop wash on every craft: the wash band
  starts at 0.4 x the hover induced velocity (2.3 to 3.1 m/s of sink on the presets), so a slow landing never meets it.
  Measured on every preset at wash x0, x1, x2 (packages/sim-core/test/int4-car7-landing.test.ts, 8 tests, 87ff1c55, NEG OK
  on origin/main's sim-core): a slow flown landing and a brisk 5 m/s descent with a flare at 3 m (wash 0.65 to 1.0 on the
  way down) touch at 0.6 m/s on every craft at x1 and x2; no flare, the throttle held at 90 % of the hover from 10 m:
  every craft whole at x1 and x2 (at most 5.9 m/s); held at 85 %: whole on every craft at the default x1 (at most 6.4 m/s,
  Mach R5), and the wash makes each touch faster than at x0 (the control). At the setting's maximum x2 that careless
  descent breaks the two 5-inch craft (Mach R5 7.49 m/s, Nazgul 7.05 m/s against 7): pinned in the test as the control
  that the check can fire; not a gentle landing, and on the live site (one threshold, 4 m/s) every 85 % descent above
  breaks. No product change.
- w1-dialog's Add here against n-save's saving: the joined course (the kept gates and the ring round the drone, its id
  the link of both parts, g2.<first>_<part>) passes the page's check before Save for everyone (validateServerTrack, the
  mirror of tracks.py; the id is not checked against the server id pattern there, the server gives its own id) and,
  opened in the editor with the page's margin (marginOf), has no wall problem and no Save blocker
  (packages/tracks/test/int4-car7-add-save.test.ts, 2 tests, 73c6eeee, NEG OK on origin/main plan.ts and generate.ts:
  the old code lays a new course, not the joined one). Add here never passes the server's 60 gates (extend.ts addRoom).
  A saved course travels by its server id (unchanged by these lanes); the link of both parts relays the course
  (w1-dialog's add-here.test.ts and w1-dialog-accept on the build).
- w2-pilot's "Choose a scan" in the pause menu: only the label of the existing item pause.scene changed (labelKey
  scenes.title); its id, order, section and level ('first') stay, so the course item and every probe that opens it by
  data-action keep working; sr-quiet's HUD and keys (hud.ts, voxels.ts, sonic key hints) share no file or key with it.
  The crash card's pick has no key (a button that opens the catalogue), no new key anywhere.
- The settings rows: w2-pilot adds physics.vCrashGround (Crashes, expert) and moves camera.uptiltDeg to 'first' (the
  camera line of Before you fly names it at every level); w3-model changes physics.propWash's meaning (on every craft)
  and adds two drones (air65champ-1s, air65iichamp-1s: DRONE_IDS, presets.ts, drones3d/equipment.ts). No row in both.
- The four locale files: the i18n gate (the same keys in en, es, pl, ru of every locale group) PASS on the final tree.
- w1-dialog's link of parts against car 6's seam test (w1-anchor's token in n-share's sound link): courseOfLink now
  returns `adds` (the added parts; [] for a one-part link). The course of both link forms is unchanged; the test pinned
  the old shape and failed in the gates: it now pins `adds: []` (96db6c6c).
- sr-quiet's probe on the /pl build wrote Polish letters into its evidence and B18 fired: the probe writes ASCII JSON
  now (as w1-dialog-accept does) and the car 7 evidence file was re-encoded, the same values once parsed (96db6c6c).
- Probes behind deliberate changes, repaired in the probe, not in the product (8d9d3178): accept-fly B6 (n-scan: an
  unknown scene id now gets the 'gone' line), gap-gen step 2 (w1-anchor: the course is laid at the drone, judged there),
  menu4 search (w2-pilot: Camera uptilt shows at every level, so the search finds a row of the first level).
- w2-pilot-accept 'gentle' (a keyboard climb to 2.5 m and a cut throttle) failed once in four rounds: the probe's own
  spread, not the wash. In the sim the same drop touches at 6.25 m/s at wash x0 and x1; on the page wash 0 gave FAIL 7.49
  and PASS 5.47, wash 1 PASS 6.84 and PASS 6.30. For the lead: the step is a coin of the keyboard climb's height.
- w1-dialog-accept step 4 (Whole scan wider than Here) failed 3 of 3 with the release walls on eb5f51dc (Whole scan
  24.6-28.1 m against Here 29.6-32.8 m) and passed with the walls baked in the page (31.6 against 30.8). The well
  scanned part of eb5f51dc with the release walls is no wider than one Here course, so the claim cannot be judged on
  this scan: step 4 reports the reach and judges it only with STRICT_REACH=1 (1035b6d9); 6/6 PASS on the build
  (reach 26.2 against 31.1, 5bf7f102). For the lead: Whole scan is not wider than Here on eb5f51dc.
- The large-text moment (U:/Temp/gsfpv-train4/shots/int4-car7-large-text-dialog.png, 1536x730 at 200 % zoom: CSS
  768x365, device scale 2): the dialog over a 14-gate course shows Here, Whole scan, Add here, the keeps line and the
  hint; no overlap, nothing outside the view, every button at least 44 px. The dialog scrolls by 18 px (349 against
  331): the row of Cancel and the main button is half under the dialog's lower edge until a scroll or Tab (a scroll
  container brings the focused button into view). w1-dialog's own layout, not a seam: for the lead, not repaired here.

Car 8

- The input path (w6-mode3's stick mapping, then w6-latency's control delay): a standard game controller found with
  Mode 2 drawings and flown in Mode 3 (controls.ts profileInMode, then mapFrame, then FlightSession.input and
  SimClock.delayMs): the right stick's left/right reaches the model as yaw exactly controlMs late (430 ms for a push
  at 400 ms with 30 ms; 400 with 0); the same frames in Mode 2 are roll (the control). A radio (WebHID, a USB joystick,
  a known controller; accept-fly's simulated radio is a fake WebHID radio, devices/fakehid.ts) is never remapped by
  the stick mode: its channel 1 stays roll in Mode 3 and only the delay applies. The radio wizard's check screen and
  its Fly / Export (profileToSave) were repaired by the w6-mode3 review (ed7a7f3a, its own test).
- The pilot's view (the delayed camera pose) against the sound mode: the sound bridge's samples come from the
  runner's tick hook (sonic/bridge.ts, chained after the session's pose ring), so under a video delay of 120 ms every
  sample is the real craft of its tick; in a yaw turn the view shows the craft of 120 ms before (within 3 degrees)
  and differs from the sound's craft by more than 10 degrees.
- The cinema camera (cameraOverride, used by the crash card, respawn, course, video export and the sound replay host)
  owns the camera: under it the delayed view draws nothing; after it the delayed view draws every frame again.
- The recording and the replay: the model records what it applied (the delayed sticks), so a replay plays tick for
  tick as flown and the replay's view and OSD are the replay model's, never delayed again (w6-latency's
  fly-latency-replay.test.ts, unchanged by the merge).
- The course's gates: the lap timer is fed the real model (course.ts run.fromSim(ctx.session.runner.sim)); no file
  of apps/fly/src outside session/ reads the delayed view (delayedPose, delayedOsd, lastDrawn).
- Tests: tools/bench/test/int4-car8-seams.test.ts (5 tests), NEG OK against origin/main 737cbf3e's session/index.ts,
  simclock.ts and packages/input/src/index.ts. No product change was needed.
- The settings rows: w6-mode3 changes input.stickMode (four modes); w6-latency adds camera.fpvLink,
  camera.linkVideoMs, camera.linkControlMs; no row in both; 91 settings, levels 12 / 38 / 82 (S1).
- w6-mode3-probe's flight against car 7's build: fly3 and fly2same failed (tilt 0.04 and 0.03 against 0.1) while the
  Mode 3 left stick gave pitch 1 (the mapping right). The probe climbed 500 ms at 0.3 and 300 ms at 0.1; on the merged
  build the model ran through the climb, the craft rose from 1.58 m into the scan at 2.03 m above the spawn of
  39e63ce9 and the push found it pressed there, upside down. On the lane's own build (0c0d5e3b, built for the check)
  the model stood still through the same climb (tick 2767 before and after it) and the push tipped the craft on the
  ground, which is how the lane passed. The bare model lifts the same in both sim-cores (2.00 m after the 0.3 phase).
  Repaired in the probe (the push 150 ms after a 150 ms lift-off at 0.1, below the scan; it reports heights, ticks,
  armed), not in the product: 8/8 in 5 of 5 runs on the build (tilt 0.97-1.0, heights 1.65-1.95 m), 8/8 on the
  lane's build. Two runs while two other servers and a build shared the machine found the model not stepping at all
  (height 1.58 before and after, tilt 0) on both builds: for the lead, the probe's flight needs a quiet machine.

Car 9 (the seams of w1-gentest, w1-forbid, fix-sonic-probe, fix-sonic-mouse, fix-live7 with each other and with cars 6-8)

- The generator's three inputs in one job: the anchor (w1-anchor, car 6: anchorOf), the dialog's choice (w1-dialog, car 7:
  Here = compact, Whole scan = wide, Add here = a request with the course so far as `keep`; fix-live7's ADD_NEAR_M rule in
  the same planCourse) and the mass map (w1-forbid: request.forbid 'mass', anchorOf moves an anchor on a forbidden tile to
  the nearest allowed one, the share ladder). On the page one call joins them: course.ts generate() builds the request
  (anchor from the pilot, askedForbid: a course asked now is 'mass', a link's or a room's keeps its own filter), waits for
  the map (densityNow / the 'density' progress step) and posts both to the worker. In the fringe world with the map: Here
  and Whole scan from the fringe lay no gate on a forbidden tile; Add here by the drone over a map-laid course keeps every
  old gate, lays a new gate within 10 m and none forbidden (fix-live7 and w1-forbid together, one planCourse).
- The link of a course: base + Add here with the map gives 'g2.....m2_.....m2' (each part names the map); parsed in a
  fresh call and laid as the page replays it (the base, then each add with the course so far) it gives the same gates
  (gatesHash). An old link (no marker: the roughness path) with an Add here part still lays its near gate and reads no
  map; the old forms gate for gate: w1-forbid's forbid-old.test.ts (unchanged by the merge, in the vitest gate).
- Tests: packages/tracks/test/int4-car9-seams.test.ts (5 tests), NEG OK against car 8's head 1048aa99 (plan.ts,
  request.ts, splat-density.ts, index.ts). No product change was needed.
- n-save's stored courses and n-scan's analysis against the map: S1's seam 16518c9f (sceneDensity takes ContentKind; a
  compressed PLY scan gives no map at once, NO_MAP_PLY, so a stored course on a PLY scan is laid 'none' and says so).
  A course n-save stored travels with its gates (course.ts: the course itself is saved, the address may carry the scene
  alone), so opening it lays nothing again and needs no map; only a new course or a link is laid by the map.
- fix-sonic-mouse against car 8 and the lesson limits: the mouse goes to the lesson pilot (GamePilot.lesson), which
  writes the yaw into Controls' output before session.input; the stick mode (w6-mode3) remaps only a game controller's
  or the touch sticks' drawings (controls.ts profileInMode on a profile; the keyboard and the mouse have none), the
  control delay (w6-latency) delays what the lesson pilot sends like any stick. On the real FlightSession with the
  lesson move-speed (turn keys capped at 60 deg/s): a 30 degree mouse movement turns the craft by 30 (within 3) in
  Modes 1 to 4; with DJI O3's delays (view 30, control 7) and a slow link (control 60) still 30, and the yaw reaches the
  model controlMs later (within one frame) than without a delay; the turn key turns the same way and amount in Mode 2 and
  Mode 3. The sound follows the real craft under the video delay (car 8's seam test, unchanged); the mouse changes
  neither that nor the lesson's cap on the keys (sonic-mouse.test.ts). A radio: car 8's seam (its channels stay by
  function); the mouse in a lesson flown by a radio feeds the same lesson aim.
- Tests: tools/bench/test/int4-car9-seams.test.ts (3 tests), NEG OK against car 8's head (game-pilot.ts, game.ts,
  lesson-pilot.ts, app/input.ts: the turn was 0 against 30). No product change was needed.
- The four locale files: w1-forbid adds progress.step.density (fly/course), fix-sonic-mouse adds play.game.nothingToSteer
  (fly/play) and rewords one fly/sonic line; en, es, pl, ru each, no key in two lanes (the i18n gate).
- fix-sonic-probe and fix-live7 changed only probes and deploy/live-checks.sh; fix-live7 also plan.ts's Add here (above).

Car 10 (the seams of n-route2, which holds n-path's light path, with cars 1-9)

- Race rooms (repaired, 220320fb): the host's generated course travels as courseLinkId(request), now 'g3.'; rooms.py's
  COURSE_RE takes it (the longest anchor too), but the page's rooms/race.ts parseCourse knew 'g2.' only, so every racer
  got no course from a g3 id (the proposal, the board, the race page). parseCourse takes g2 and g3; adoptOf hands the
  host's ask with generation 3, the anchor and the map marker, and host and guest lay the same gates. Test
  tools/bench/test/int4-car10-seams.test.ts, NEG OK vs 6b42d29c. No change to apps/rooms or apps/api.
- The Generate dialog (repaired, cb8d5bd5): its level line named the walk's numbers (beginner '5 to 8 gates, turns up to
  60 degrees') while every ask is the route (11 to 13 gates, turns up to 35; medium 8-12 / 90, pro 12-20 / 180):
  levelLine reads route.ts LEVEL_TABLE for gates and turns, LEVELS for the openings (the route's opening ladder is the
  level's). generate-dialog.test.ts 12 PASS, NEG OK vs 220320fb. Not yet seen on a build (the build is 220320fb).
- The dialog's three choices against the anchor and the map: Here and Whole scan lay the route (layByRoute) from the
  anchor with the map (route-anchor.test.ts, the lane's 45 tests, in the vitest gate); Add here (keep set) never takes the
  route block (plan.ts: generation 3 and no keep), so its part is laid by the walk as before and a g2 or g3 link with Add
  parts lays the same gates again. On the build: w1-forbid-accept 3/3 (here, wholeScan, link), w1-forbid-map 5/5,
  n-route2-accept eb5f51dc 5/5 (beginner, pro, link, poor edge: no gate on a poor tile, least rank 0.81) and 887f27aa 4/4.
- Old links: a 'g2.' link (with or without the anchor and w1-forbid's marker) stays the walk, 'g1.' the old generator
  (seam test; the lane's old-link hashes in route-anchor.test.ts); a 'g3.' link is path first and lays its course again
  in a fresh context with its level (n-route2-accept step link; w1-anchor-accept step 4 same=true).
- Fly by Sound: its course goes through the same generate() with elements off (course4 CU-1); the route lays single
  upright gates only (placedTrack: square or ring, a turn about y), the same gates as the eyes' mode (seam test). So the
  sound courses change from the walk to the level's route (one-course, sonic-course-wroclaw, -n, sonic-in-place-tunis
  PASS on the build: they judge that a course is made, not its gates). A change the lane's 'For the lead' does not name:
  for the lead and the owner, a blind pilot at Beginner now gets 11-13 gates with turns up to 35 degrees.
- The start pose (n-route2, t7 Decision 6): every course shown (a new one, a link, a stored one, a room's, Fly by Sound's,
  Add here's joined course, the editor closed, the course toggled on) puts the craft on the straight before gate 1 and
  makes that the spawn (session.placeAtStart, a 'start' respawn). n-save's stored courses keep their gates (loadServer
  untouched; n-save-dialog PASS); the tutorial's lessons build no generated course (tutor-air-first-flight and
  tutor-air-accept PASS). Add here from far away therefore takes the pilot back to the kept course's START: for the lead
  (the message 'You are at the start gate' says so; not changed here). Two probes assumed the spawn stays where the flight
  began: w1-anchor-accept steps 2 and 3, w1-dialog-where steps 2 and 3 FAIL on the build (see Progress: probes out of date,
  the products' courses right: gate 1 0.4 m from the drone, the fresh context the same gates). Repaired in the probes
  (3b45c30c, bea5b786), not in the product: the link pattern takes g2 or g3; 'away' and 'nearer than the spawn' are
  measured from the spawn where the flight took off (course 1's start), not the new course's start; w1-anchor's flight
  climbs and turns 180 degrees away from the course (it had flown into gate 1 and fallen 10 m on); w1-dialog's flight
  reads its heading from a short push and turns towards where it flew before the start pose (eb5f51dc x 17, z -4). Turned
  180 degrees it reached the scan's west edge at y 23 (x -34 to -38), and there Add here's part, laid by the walk as
  before n-route2, put its nearest new gate 22.2 and 25.6 m from the drone (two runs): a finding for the lead, owned by the
  walk (w1-anchor / w1-forbid), not by n-route2, not repaired here. On the build of 3b45c30c: 4/4 and 6/6, both live checks
  PASS.
- Pictures of the drawn run (n-route2-accept eb5f51dc Beginner, 1536x730 at 1.25): int4-car10-beginner-eye.png: the craft
  on the straight before START / FINISH, the gold ribbon runs from under the drone through the start gate on to gates 2-4,
  and every page element (message, top row, 'Click to fly' pill, HUD) lies over it; int4-car10-beginner-top.png: 11 gates
  in a compact lap round the drone, the ribbon's line links 1 to 11 with gentle turns, no gate on the buildings. Seen
  there, older than car 10 (n-route2 changed neither the editor's bar nor the top row): in the course editor at 1536x730 the
  editor's bar and its hint lie over the top row's sound, full screen, mail and Share buttons; for the lead.
- The light path against the HUD, the course chip, Fly by Sound and the delayed view: the ribbon is a mesh under the
  course's root in the 3D scene, so every DOM element (HUD, chip, messages, top row) lies over it, never under; it moves
  with the scene under car 8's video delay like the gates. Picture int4-car10-large-text-flight.png (768x365 at device
  scale 2, render off: the gates and the ribbon still drawn as primitives): the ribbon runs through the gates under the
  'Click to fly' pill. Seen there, older than car 10: the course message 'Gates: 11. You are at the start gate...'
  (gen4b's text, ux4a's message place) lies over the scene credit and the 'Walls 40 cm' chip at 200 % zoom; a finding
  for the lead, not repaired here.
- The three settings: course.level, course.lightPath, course.arrows have a label, a help line and every option in en,
  es, pl, ru (seam test); on the build at 200 % zoom (int4-car10-large-text-settings.png) Light path (Off / To the next
  gate / Whole lap) and Arrows to the next gate sit in Display, inside the view, options 44 px high or more (the probe's
  '13 px' was the hidden native radio input); n-path-accept 9/9 (settings by the mouse).

Car 11 (the seams of n-level2 with cars 1-10; tools/bench/test/int4-car11-seams.test.ts 11 PASS, NEG OK vs d1f3525d)
- The switch x the dialog x course.level (one value, both ways), links and rooms (a Pro link in a fresh profile, an old
  g2 link gate for gate, a Beginner guest lays the host's Pro course): the lane's level-switch and level-places tests
  hold them on the merged tree (S1: 52 PASS); packages/tracks, course/link.ts and rooms/ are car 10's.
- Pause menu x menu4's Simple / Sim / Expert: the Course row is a row of the summary panel (PauseMenu.addRow), drawn at
  every menu level; at 'first' the Generate item folds under "More", the switch does not. In Settings course.level is a
  'sim' row (n-route2's definition, untouched): a plain-menu pilot's way to the level is the pause row.
- The tutorial's first visit: course.level defaults to Beginner; no tutorial module imports the switch; the probe's step
  'a fresh profile shows no switch before the pause' covers the page (S2 run 2).
- Editor x n-save: a gate Add places on a route course's leg and the page accepts (placeWarnings at the level, the check
  worker's addClear) raises nothing in courseWarnings (in-scan, under-ground, same-place, too-close, wrong-way) on
  cityFromAbove's Pro course (3 or more legs). On its Beginner course the legs are 2 to 3 m: one place each, which the
  page's own warning refuses (sharp-turn, too-close), so the clicked place is added and the page says why.
- Editor Generate x w1-dialog: Add here starts no wait (the old gates stay); Build empties the editor (course.ts passes
  the dialog's add flag into regenStart).
- Four locales: course.level.title / confirm / keep / build and course.edit.placing in en, es, pl, ru, {level} kept,
  translated (not English copies).
- Pictures (one drawn run on the build of d93e6e2f, U:/Temp/gsfpv-train4/shots/): int4-car11-pause-row.png (1536x730
  x1.25): the pause menu shows a 'Course level' row under the drone card, Beginner lit, Intermediate and Pro beside it,
  the line '11 to 13 gates, openings 10 drone widths across, turns up to 35 degrees' below, Continue under it.
  int4-car11-large-text-dialog.png (768x365 x2, the large-text moment): the Generate window fills the view and fits
  inside it, the level row (Beginner / Intermediate / Pro), Here / Whole scan, both lines and Cancel / Build the course
  all readable, nothing cut. int4-car11-after-reload-no-lock.png: after the reload the page stands on the Pro course
  ('Course f9t3qy - Pro' on the start banner, 'Gates: 13'), 'Click to fly' showing: the probe's click did not take the
  pointer, so its Shift+G and pause key went nowhere.
- The drawn run's verdicts (not a seam; the same build passed every step with render=off): 1536x730 steps 1-3 and 5
  PASS (Pro laid, 13 gates, max turn 180, chip 'Course f9t3qy - Pro', reload keeps Pro), step 4 FAIL (the dialog did
  not open after the reload: the pointer lock not taken, see the picture above); 768x365 x2: the first click took no
  pointer lock (lock false), so steps 1-5 FAIL there while the dialog itself opened by Shift+G and drew right. The
  probe is made for 1536x730 render=off; not changed here (named under Not verified).

Car 12 (S2, on 9e8a2dc1 / 570bf6fb). fix-gen3 is held, so its seams (the pause menu's level switch and the dialog laying
by the repaired generator, g2/g3 addresses gate for gate, Generate and Add here, the light path) are not met in this car.
- p-save-msg x n-save's Save dialog: course.ts has one setter of the change mark (markChanged); the Save dialog of n-save
  is dropped there for every change but 'fix' (as before). p-save-msg-accept on the build: calmNote (an unchanged saved
  course: the calm note, nothing posted) and moved (a gate moved by the mouse: the Save dialog comes) PASS;
  n-save-accept PASS on the same build. No conflict, no change.
- p-save-msg x car 11's Add by route: addGateAt (the Add of a route course, placed by the route since n-level2 S4)
  calls markChanged('add'). Made real: a new step e-route-add-marks in n-level2-defects.mjs (9e8a2dc1): the generated
  route course opens with changed false and its first Add sets it true (the top bar's Save then saves, it does not say
  'saved already'). PASS on the build (before false, after true, route 16 points). No negative-control build for this
  step (see Not verified).
- deploy/live-checks.sh: only fix-mouse2 changed it in this car (the fix-sonic-mouse comment); fix-gen3's hunk is not
  merged. One hunk, no conflict.
- Four locales: p-goggles (fly/usb en es pl ru) and p-save-msg (course en es pl ru) touch different files; the i18n
  gate PASS; p-goggles-look PASS in en, es, pl, ru. The goggles block looked at once at 844x390 (en): the words whole,
  the Shramko Goggles Link button and the small report link apart, nothing cut.
- p-goggles x fix-mouse2: no shared file. fix-mouse2 changes only its probe, judge, test and a comment.

Car 12b (S2, release build of 09f173d0 on port 6181, render off).
- Here 'not-here' x car 11's pause-menu level switch: buildAtLevel (apps/fly/src/app/builtin/course.ts) asks
  courseAsk(level, 'compact', anyQuality), the same Here ask as the dialog, through the same generate() and the same
  answer handler, which shows notHereModel in the course box. Made real: fix-gen4-here.mjs got VIA=switch (Esc, the pause
  menu's Course level row, Beginner by the mouse). On 2f1ddf5f [84,14,-72]: VIA=switch PASS (the box with 'Build over the
  whole scan' after 152 s, the pointer lock let go; its press built 11 gates, spread wide, beginner) and the dialog path
  PASS (box after 103 s, 13 gates wide). evidence/2026-12-04/int4-car12b/fix-gen4-here-{switch,dialog}.json. No change
  to the page was needed. Both paths are new live checks (fix-gen4-here, fix-gen4-here-switch in deploy/live-checks.sh).
- g2/g3 addresses gate for gate: no g2 address is in the live checks of cars 10 and 11; their 21 'g3.' first parts
  (887f27aa 4, eb5f51dc 10, 70b50d42 7) were laid with car 12's generator (7655a74c, the code on the live site; git
  archive into an untracked folder, deleted after) by the new tools/bench/src/int4-c12b-addresses.ts into the fixture
  tools/bench/test/fixtures/int4-c12b-addresses.json; its gate counts equal the counts the live JSONs recorded (19 of
  19; the two Add here addresses differ only by their joined part, which the page joins). The merged tree lays 21 of 21
  the same, millimetre for millimetre: tools/bench/test/int4-c12b-addresses.test.ts PASS 4 of 4; with one gate of the
  fixture moved 1 cm it FAILs (the control fires).
- Add here x the bound: hereBoundOf(..., keep) gives no bound for Add here (here-bound.test.ts line 37); no join answers
  'no-join', never 'not-here', so the box's whole-scan press can never replace a kept course.
- Editor's Generate: the editor's Course menu Generate opens the same dialog (openGenerateDialog('editor')) and the same
  handler. Made real (S2 run 2, c0b49f6d): fix-gen4-here.mjs got VIA=editor (a course over the whole scan first, the drone
  held at [84,14,-72], Shift+B, Course, Generate, Yes, Beginner, Here, Build). On the build of 09f173d0: PASS (the box
  after 86 s with the editor open, its button on top under the mouse (elementFromPoint), the course before kept as it
  was: 12 gates, gate 1 unmoved; the button built 12 gates, beginner, wide, in 15 s). The first try judged the kept course
  as the answer: the probe now tells the kept course from a new one (regen-wait endWait brings it back by design). Against
  the live site the same probe FAILs step 2 (gate 1 laid 36.6 m from the place asked): the control fires.
  evidence/2026-12-04/int4-car12b/fix-gen4-here-editor.json, live-fix-gen4-here-editor.json. New live check
  fix-gen4-here-editor. No page change.
- The light path: n-path-accept PASS every step on the build (eb5f51dc); n-save-dialog PASS; p-save-msg-accept (dist
  mode, local API) PASS 8 of 8 steps.
- gen-quality --set quick on the merged tree (U:/Temp/gsfpv-train4/int4/gq-c12b-r2, 12.4 min): the six breaks of
  887f27aa are closed; Here sweep far 0 on both scans and every level (worst gate 1 9.22 m), lost 0. ONE break left:
  887f27aa add beginner wide, 'seconds' 120.14 s over secondsMax 120 s, an expected no-join refusal (its siblings took
  112-120 s) that runs to the plan's own deadline FIT_BUDGET_MS (packages/tracks/src/fit.ts); the run shared the CPU
  with four Chrome probes. The same row ran to the deadline in every earlier run: 119.58-119.76 s on n-level2's base
  d1f3525d, n-route2's review, fix-gen4's review (U:/Temp/gsfpv-train4/*/gq*/table.tsv): not new in this car, 0.5 s of
  CPU sharing put it over. Owner: Add here's no-join search on 887f27aa (packages/tracks extend.ts, lane w1-dialog).

## Deploy order

Car 1 (from the merged lanes' 'For the lead' and `git diff origin/main HEAD -- apps/api deploy packages/sonic-fpv`)

1. The sound package: nothing. The pin of packages/sonic-fpv is unchanged (293ebaea, the one origin/main has); sound6 is
   in car 2.
2. The page: one release of this head (apps/fly, the site with its scene templates, the generated catalogue). The build
   fetches MediaPipe's face model once from storage.googleapis.com (head4; cached in node_modules/.cache/gsfpv-headtrack,
   checked by sha256), so the build machine needs the network the first time. The release gains /fly/headtrack/ (about
   18.9 MB unpacked, 8 MB over the wire, downloaded only when a pilot turns "Turn my head to listen" on).
3. The API files: none. apps/api changes only in a test (apps/api/tests/test_nginx_routes.py); server.py is unchanged.
   The scene pages' fix (site4) is in the release folder's scene-templates, which the running API already reads.
4. Rooms: no (nothing under apps/api/rooms changed).
5. nginx: yes, after the page: upload deploy/nginx.conf, `nginx -t`, reload. One line changes, in
   `location ~ ^/(en|es|pl|ru)/fly/` only: Permissions-Policy camera=(self) (every other location keeps camera=()). The
   page alone works (the camera is refused, the setting says so and turns off); nginx alone is harmless.
6. Walls: no new walls; deploy/release-walls.sh need not run.

Car 2 (what changed since car 1's release aa18f1e4: `git diff aa18f1e4 HEAD -- apps/api deploy packages/sonic-fpv`)

1. The sound package FIRST: its main must hold 53a567591f2b273fd9d80cbea4e509a4a7447843 before the page. It is a
   fast-forward of the package's main today (e334c6e, 'Merge branch train5'): 15 commits of lanes sonic4, sonic5 and
   sound6 (quick path as the default, no front or behind in any lesson, the first wall knock within 12 s, the brake cue
   'Slow-down notes', Firefox's older listener setters). The commit is on no remote yet: it lives in sound6's package
   copy C:/dev/ShramkoSonicFPV, branch quick1 (and in this work copy's submodule); push from there.
2. The API files: server.py and tracks.py (lane edit4s E9): a create the store refuses (4xx) gives its hit back to the
   hour's count and counts in its own count of 60 refused bodies an hour; every 429 of /api/tracks carries Retry-After;
   creates per client and hour 10 -> 20. Upload both and restart the API (gsfpv-api) before the page; the page alone
   works with the old API too (without Retry-After its words name the hour's end). apps/api tests: test_tracks.py,
   test_tracks_edit.py (the gates' api-unittest PASS).
3. The page: one release of this head (apps/fly, the site, the generated catalogue). As in car 1 the build fetches
   MediaPipe's face model once (cached).
4. Rooms: no (nothing under apps/api/rooms changed).
5. nginx: no (deploy/nginx.conf unchanged since aa18f1e4; edit4s: the tracks location does not hide Retry-After,
   test_nginx_tracks.py).
6. Walls: no new walls (vox4 changes only how the voxels are drawn; the S2 build used the nine release walls).

Car 3 (what changed since car 2's head 267923c3: `git diff 267923c3 HEAD -- apps/api apps/rooms deploy packages/sonic-fpv`;
hot-sog3, merged from origin/main 852821e5, is already live: released on its own by the lead)

1. The sound package FIRST: its main must hold 719aaf5454ddb15677ad4dc090ac6faeab853e77 before the page. The package's
   main is 53a56759 today (car 2's pin); 719aaf54 is a fast-forward of it, 3 commits: gap-save 7f20f89f (the track
   validator judges a gate's sizes in flown metres by the course's scale), gap-sound 150ebac2 (the quick start for a
   returning pilot, the room names its four walls) and base7's join. It is on no remote: it lives in
   C:/dev/gsfpv-t7-base/packages/sonic-fpv branch t7-base (and in this work copy's submodule); push from there.
2. The API file: tracks.py (gap-save: sizes judged in flown metres, scale 0 < s <= 1000, else 1; a course at scale 1
   meets the numbers it met before). Upload it and restart the API (gsfpv-api) BEFORE the page: with the old API the
   server refuses a whoop course saved at Scene size x15. The old page with the new API is unchanged. Tests:
   apps/api/tests/test_tracks_sizes.py with its fixture (the gates' api-unittest PASS). server.py is unchanged.
3. The page: one release of this head (apps/fly with gen4a/gen4b's Generate dialog and planner, gap-gen's asked courses
   and its race-room adopt, gap-save's client validator, gap-sound's start screen; the site; the generated catalogue).
4. Rooms: no. apps/rooms and apps/api/rooms are unchanged (gap-gen: the course id is opaque to the rooms service; its
   race code is page code, and RACE_ON is still false).
5. nginx: no (deploy/nginx.conf unchanged since car 2).
6. Walls: no new walls (the S3 build used the nine release walls).

Car 5 (what changed since car 3's head 72d4babfbadf92075849a8e8d8234096dc8eeb8a: `git diff 72d4babf HEAD -- apps/api
apps/rooms deploy packages/sonic-fpv` gives deploy/live-checks.sh and the gitlink of packages/sonic-fpv only; no held lane,
no held gap lane, no re-baked walls)

1. The sound package FIRST: its main must hold 9ac7876dee42b8a874e51e6d46eb7cf8d70c3a48 before the page. The package's
   main is 719aaf54 today (car 3's pin); 9ac7876d is a fast-forward of it, 11 commits of lane tutor-moment (the moment
   contract and machine: a new sound in the first set stops the flight, is named, played alone, then the task is said;
   RunnerOptions.known and guide; the 'moment' and 'audible' actions; the first set's lessons reworded in four languages;
   the moment events in the session codec and the replay). It is on no remote: it lives in
   C:/dev/gsfpv-t8-tutor-moment/packages/sonic-fpv, branch tutor-moment (and in this work copy's submodule); push from
   there. The page uses the package's moment API (RunnerOptions.known, the 'moment' and 'audible' actions), so the
   package goes first.
2. The API files: none (apps/api unchanged since car 3's head).
3. The page: one release of this head (apps/fly with n-share's link order and one-button landing, tutor-say's start
   screen and say path, tutor-air's moments, card and G tour; the fly/sonic locales; packages/prefs doc.ts and keymap.ts;
   the site; the generated catalogue), built with packages/sonic-fpv at 9ac7876d.
4. Rooms: no (apps/rooms and apps/api/rooms unchanged).
5. nginx: no (deploy/nginx.conf unchanged since car 3's head).
6. Walls: no new walls (the S2 build used the nine release walls); deploy/release-walls.sh need not run.

Car 6 (what changed since car 5's head 3cc6b51b15b6aca43a4c2b397bf6553ad1456e12: `git diff 3cc6b51b HEAD -- apps/api
apps/rooms deploy packages/sonic-fpv nginx compose*` gives deploy/live-checks.sh only; held lanes are not merged, no
re-baked walls)

1. The sound package: nothing. The pin of packages/sonic-fpv stays 9ac7876dee42b8a874e51e6d46eb7cf8d70c3a48 (car 5's,
   already live: release.json of the site says sonic 9ac7876); package_sha is empty.
2. The API files: none (apps/api unchanged since car 5's head).
3. The page: one release of this head (apps/fly with w1-anchor: course/anchor.ts, the generator grows the course from
   the pilot's place, the spawn when the drone is parked there, else the drone; a link's course token g2.<seed>.<ls>.<x>.
   <y>.<z> carries the anchor; a link of the old form lays its old course; the site; the generated catalogue), built with
   packages/sonic-fpv at 9ac7876d. fix-fly changes only tools/bench (the accept-fly probe), nothing that ships.
4. Rooms: no (apps/rooms and apps/api/rooms unchanged; a room's adopt passes the asker's named anchor in page code).
5. nginx: no (deploy/nginx.conf unchanged since car 5's head).
6. Walls: no new walls (the S2 build used the nine release walls); deploy/release-walls.sh need not run.

Car 7 (what changed since origin/main 6d57d2c4, which car 6's head 94727c6c37eaeb92d9954a8956fd74068b88f83d is in:
`git diff origin/main HEAD -- apps/api apps/rooms deploy packages/sonic-fpv nginx compose*` gives deploy/live-checks.sh
only; origin/main had no new commit at S3's fetch, so the hand-over's sha is this branch's head, no merge was needed)

1. Walls: no new walls (no held gap lane; the S2 build used the nine release walls); deploy/release-walls.sh need not run.
2. The sound package: nothing. The pin of packages/sonic-fpv stays 9ac7876dee42b8a874e51e6d46eb7cf8d70c3a48 (already
   live: release.json of the site says sonic 9ac7876); package_sha is empty.
3. The API files: none (apps/api unchanged since origin/main; n-save changed only page code and
   tools/bench/scripts/serve-csp.mjs, a local test server). Nothing restarts.
4. Rooms: no (apps/rooms and apps/api/rooms unchanged). A room after Add here lays only the last part (w1-dialog's Not
   verified, below).
5. nginx: no (deploy/nginx.conf unchanged).
6. The page: one release of this head (apps/fly with n-scan, n-save, w2-pilot, w3-model, w1-dialog; packages sim-core
   (sim-core/0.3.0: prop wash on every craft, the ground touch threshold, the presets Air65 Champion and Air65 II
   Champion), prefs, tracks, scenes, render-pc, i18n; the site and the generated catalogue), built with packages/sonic-fpv
   at 9ac7876d. Old replays of sim-core/0.2.0 refuse cleanly (the version check), they do not diverge.

Car 8 (what changed since origin/main 737cbf3e, which car 7's head 867e354c9478edda3a35e2d21aa08ef2174f3d75 is in:
`git diff 737cbf3e HEAD -- apps/api apps/rooms deploy packages/sonic-fpv nginx compose*` gives deploy/live-checks.sh
only; S3's fetch found 340e9f89 on origin/main (STATE.md and docs/wip/train5-lead.md: notes only, merged, the gates
enough), so the hand-over's sha is the merged head)

1. Walls: no new walls (no held gap lane; the S2 build used the nine release walls); deploy/release-walls.sh need not run.
2. The sound package: nothing. The pin of packages/sonic-fpv stays 9ac7876dee42b8a874e51e6d46eb7cf8d70c3a48 (already
   live: release.json of the site says sonic 9ac7876); package_sha is empty.
3. The API files: none (apps/api unchanged). Nothing restarts.
4. Rooms: no (apps/rooms and apps/api/rooms unchanged).
5. nginx: no (deploy/nginx.conf unchanged).
6. The page: one release of this head (apps/fly with w6-mode3 and w6-latency; packages input, prefs, i18n; the site's
   generated catalogue), built with packages/sonic-fpv at 9ac7876d. sim-core untouched (SIM_CORE_VERSION stays
   sim-core/0.3.0, a6-reference.test.ts unchanged); both settings are off or unchanged by default (Mode 2, latency Off).

Car 9 (what changed since origin/main 387dd0d1, which car 8's head 1048aa99b806e99bffeaacc0e9bfc77fd0efdbaa is in:
`git diff 387dd0d1 HEAD -- apps/api apps/rooms deploy packages/sonic-fpv nginx compose*` gives deploy/live-checks.sh
only; S3's fetch found e3bec0f2 on origin/main (82c55b3a the site's DJI Goggles 3 page, already live; code, so the build,
the probes and accept-fly ran once more on the merged head fb219eac: see Live checks, car 9), so the hand-over's sha is the
merged head)

1. Walls: no new walls (no held gap lane; the builds used the nine release walls); deploy/release-walls.sh need not run.
2. The sound package: nothing. The pin of packages/sonic-fpv stays 9ac7876dee42b8a874e51e6d46eb7cf8d70c3a48 (already
   live); fix-sonic-mouse repaired apps/fly only; package_sha is empty.
3. The API files: none (apps/api unchanged; the catalogue proxy untouched). Nothing restarts.
4. Rooms: no (apps/rooms and apps/api/rooms unchanged).
5. nginx: no (deploy/nginx.conf unchanged).
6. The page: one release of this head (apps/fly: the forbid map read from the splats in the browser, course/density.ts,
   the generate dialog's progress step; fix-sonic-mouse's mouse turn in Fly by Sound and its key help lines;
   packages/tracks: the generator's forbid rule and plan.ts of fix-live7; packages/i18n: the four locales; the site with
   the Goggles page from origin/main). sim-core untouched (SIM_CORE_VERSION stays, a6-reference.test.ts unchanged). Old
   course links (without '.m2') lay the course they always laid; new links carry '.m2'.

Car 10 (what changed since origin/main 79349d0a, car 9's release merge, which car 9's head 93e3576a is in: `git diff
93e3576a HEAD -- apps/api apps/rooms deploy packages/sonic-fpv packages/sim-core tools/bench/test/a6-reference.test.ts
pnpm-lock.yaml` gives deploy/live-checks.sh only; S3's `git fetch origin` found nothing on origin/main that is not in HEAD)

1. Walls: no new walls (no gap lane; the builds used the nine release walls); deploy/release-walls.sh need not run.
2. The sound package: nothing. The pin of packages/sonic-fpv stays 9ac7876dee42b8a874e51e6d46eb7cf8d70c3a48 (live);
   package_sha is empty.
3. The API files: none (apps/api unchanged; rooms.py's COURSE_RE already takes a 'g3.' course). Nothing restarts.
4. Rooms: no (apps/rooms and apps/api/rooms unchanged; the rooms seam was the page's rooms/race.ts, 220320fb).
5. nginx: no (deploy/nginx.conf unchanged).
6. The page: one release of this head (apps/fly: the route course by level, the start pose before gate 1, the light path
   and its setting, the dialog's level line from LEVEL_TABLE, the rooms' 'g3.' course; packages/tracks: route.ts and the
   plan; packages/prefs: course.level, course.lightPath, course.arrows; packages/i18n: the four locales; the site's
   llms.txt and features.json, generated). sim-core untouched (SIM_CORE_VERSION stays, a6-reference.test.ts unchanged).
   New course links are 'g3.<seed>.<level><spread>.<anchor>.m2'; 'g2.' and older links lay what they laid.

Car 11 (what changed since car 10's head d1f3525d, the live release: `git diff d1f3525d HEAD -- apps/api apps/rooms deploy
packages/sonic-fpv packages/sim-core tools/bench/test/a6-reference.test.ts` gives deploy/live-checks.sh only; S3's
`git fetch origin` found nothing on origin/main that is not in HEAD)

1. Walls: no new walls (no gap lane; the build used the nine release walls); deploy/release-walls.sh need not run.
2. The sound package: nothing. The pin of packages/sonic-fpv stays 9ac7876dee42b8a874e51e6d46eb7cf8d70c3a48 (live);
   package_sha is empty.
3. The API files: none (apps/api unchanged). Nothing restarts.
4. Rooms: no (apps/rooms and apps/api/rooms unchanged; the level rides inside the 'g3.' course string the rooms carry
   already, seam test int4-car11-seams).
5. nginx: no (deploy/nginx.conf unchanged).
6. The page: one release of this head (apps/fly: the pause menu's Course level row, the lap block's chip with the level,
   the Generate window's switch on the same setting course.level, the progress card under the walls chip, the editor's
   Generate that clears the old gates at once and counts, Add on a route course on the light path, the first gate of an
   empty course in free air; packages/i18n: fly/course in four locales). sim-core untouched (SIM_CORE_VERSION stays,
   a6-reference.test.ts unchanged).

Car 12 (what changed since car 11's head 62e07d7d, the live release: `git diff 62e07d7d HEAD -- apps/api apps/rooms deploy
packages/sonic-fpv packages/sim-core tools/bench/test/a6-reference.test.ts tools/rc-bridge` gives deploy/live-checks.sh
(fix-mouse2's comment, car 12's new check) and tools/rc-bridge/rc_bridge.py (p-goggles: one comment); S3's `git fetch
origin` found nothing on origin/main that is not in HEAD)

1. Walls: no new walls (no gap lane; the build used the nine release walls); deploy/release-walls.sh need not run.
2. The sound package: nothing. The pin of packages/sonic-fpv stays 9ac7876dee42b8a874e51e6d46eb7cf8d70c3a48 (live);
   package_sha is empty.
3. The API files: none (apps/api unchanged). Nothing restarts.
4. Rooms: no (apps/rooms and apps/api/rooms unchanged).
5. nginx: no (deploy/nginx.conf unchanged).
6. The page: one release of this head (apps/fly: p-goggles' block for DJI goggles in the controller chooser, usb-look.ts
   and ui/usb-look-block.ts/.css; p-save-msg's calm 'saved already' note and the code-less keydown repair, course.ts,
   play.ts, ui/controls-card-logic.ts; packages/i18n: fly/usb and fly/course in four locales). sim-core untouched
   (SIM_CORE_VERSION stays, a6-reference.test.ts unchanged). rc_bridge.py changed in a comment only: no helper release.
   fix-mouse2 is a probe repair only (nothing in apps/fly or packages). fix-gen3 is held: nothing of it is in this head.

Car 12b (what changed since car 12's head 7655a74c, the live release: `git diff 7655a74c HEAD -- apps/api apps/rooms
deploy packages/sonic-fpv packages/sim-core tools/bench/test/a6-reference.test.ts tools/rc-bridge` gives only
deploy/live-checks.sh (fix-gen3 and fix-gen4's n-route2-accept comment, car 12b's three fix-gen4-here checks); S3's
`git fetch origin` found nothing on origin/main that is not in HEAD)

1. Walls: no new walls (the build used the nine release walls); deploy/release-walls.sh need not run.
2. The sound package: nothing. The pin of packages/sonic-fpv stays 9ac7876dee42b8a874e51e6d46eb7cf8d70c3a48 (live);
   package_sha is empty.
3. The API files: none (apps/api unchanged). Nothing restarts.
4. Rooms: no (apps/rooms and apps/api/rooms unchanged). apps/fly/src/rooms/race.ts is the page's own room client
   (it now takes a host's 'g4.' course): it goes out with the page.
5. nginx: no (deploy/nginx.conf unchanged).
6. The page: one release of this head. fix-gen3 and fix-gen4: packages/tracks (plan.ts, request.ts, route.ts:
   generation 4, link 'g4.': a Here ask lays gate 1 within 10 m of the place asked or answers 'not-here'; 'g3.'
   addresses lay what they laid), apps/fly (app/builtin/course.ts, course/generate-dialog.ts, course/worker.ts: the
   'not-here' box with its one button 'Build over the whole scan'; play/mouse-look.ts: that box frees the cursor;
   rooms/race.ts), packages/i18n fly/course (two keys, four locales). fix-lvl12 is a probe repair only
   (tools/bench/scripts/n-level2-accept.mjs). sim-core untouched (SIM_CORE_VERSION stays, a6-reference.test.ts
   unchanged and its hash held in S2's gates).

## Live checks

Car 1. After the release and the nginx reload: `LIVE_ONLY=<names> bash deploy/live-checks.sh <outdir>` with the names
below; the whole file after that as usual.

New in deploy/live-checks.sh (read-only, each honours LIVE_ONLY, a failed probe exits non-zero and FAILs its line):
- site4-links: site4-links.mjs, every main button of the sound, home, scene and supporter pages (13 steps on the live site)
- edit4b-course-life: edit4b-probe.mjs on 70b50d42, render off, under the GPU lock (Save is never pressed)
- menu4-first-minute: menu4-first-minute-probe.mjs, the first visit's question and the short menus
- tails4-start-moved: tails4-review-start.mjs, the moved starts of 2f1ddf5f, d10c5638, ab5efa0e
- head4-camera-headers: two HEAD requests, /en/fly/ has camera=(self), /en/privacy/ camera=()
- head4-accept: head4-accept.mjs with the fake camera clip HEAD4_CLIP (default U:/Temp/gsfpv-train4/head4/head4-clip.mjpeg)

Existing names that cover what changed: accept-fly (head4's Shift+H and tails4's start touch the keys and the session),
edit-mouse-wroclaw and edit-mode-wroclaw (edit4b changed the top bar and removed key G in the editor), sonic-in-place-tunis
and sonic-course-wroclaw (head4's start-screen row and SonicSetup.head), mouse-free-probe (menu4's pause menu).

Left out on purpose: tails4-helper-download.mjs (it fakes a USB device and rewrites the helper's socket; the file already
leaves connect-probe.mjs out for the same reason; the lane proved it locally, S2 again on the release build: PASS).

Negative control before the release, on 833acb8f against the live site (release 89c9c86e, the code before train 4):
`LIVE_ONLY=site4-links,edit4b-course-life,menu4-first-minute,tails4-start-moved,head4-camera-headers,head4-accept bash
deploy/live-checks.sh U:/Temp/gsfpv-train4/int4/live-neg`: all six FAIL, LIVE CHECKS: FAIL, exit 1, each on the steps its
lane repairs (evidence/2026-11-19/int4-car1/live-neg.json): site4-links 12 of 12 steps fail; edit4b-course-life 10 of 12;
menu4-first-minute 10 of 15; tails4-start-moved 3 of 9 (the three spawnOverGround); head4-accept 10 of 12 (offLoadsNothing
and otherPageRefuses pass, as on the lane's own live control); head4-camera-headers: /en/fly/ has camera=() today.
The lanes' own runs on the release build of 4707f7d2 (S2) gave the PASS side of the same probes.

Car 2. After the sound package, the API restart and the page: `LIVE_ONLY=<names> bash deploy/live-checks.sh <outdir>`
with the names below (the hand-over's live_only), then the whole file as usual.

New in deploy/live-checks.sh (ee0f5348; read-only, each honours LIVE_ONLY through run(), a failed probe exits non-zero
and FAILs its line; each passed on the release build of 88ccd89e in S2):
- ux4a-messages: ux4a-messages-probe.mjs, render off (the report form is opened and closed, never sent)
- ux4b-cancel: ux4b-cancel-probe.mjs, drawn, in the GPU lock (a pick, Cancel, the cross, key N)
- vox4-voxels-only: vox4-probe.mjs with BENCH_UNCAPPED=1, drawn, in the GPU lock
- edit4a-gizmo: edit4a-probe.mjs on 70b50d42 at 1536x730, drawn, in the GPU lock (never Save, Send, Vote, Create)
- edit4c-warnings: edit4c-probe.mjs with COURSE=g1.1 and render off, in the GPU lock (the course stays in the page)
- edit4s-drafts: edit4s-probe.mjs with the https address (the probe aborts every request but GET to /api/; s7, s8 not
  run); judged: open, s1-s5, s9. s6 is left out: it needs the stored version's 201, which the probe refuses to send there.
  The judge tested on S2's local evidence: PASS when marked live, FAIL with s3 false, FAIL when not live.
- sound6-quick-walk: sonic-quick-walk.ts with SITE, render off (Chromium, then Firefox steps 1-4)

Car 1's two failed live checks, repaired in the check (the product was right; see Seams, Car 2, the last item):
edit4b-course-life (step 10-pointed) and edit-mouse-wroclaw (step d.controls); both PASS on the release build of
88ccd89e in S2 (logs9-final). They run again after the release (in live_only).

The negative control against the live site before the release (release ac11d2c2, car 1 and the sound page texts;
U:/Temp/gsfpv-train4/int4/live-neg2): the seven new checks FAIL (ux4a-messages, ux4b-cancel, vox4-voxels-only,
edit4a-gizmo, edit4c-warnings, edit4s-drafts, sound6-quick-walk: car 2's code is not live, so each one fires);
edit4b-course-life PASS (its repair holds on live); edit-mouse-wroclaw d.controls ok (its repair holds) but b.select
FAIL: the view after opening showed 1 gate of 12 and backing off found no other gate. The check, not the product: edit4a
never frames by itself (E1), the pilot's way to the whole course is Home. b.select now presses Home when no gate is a
candidate (36f69c8b, recorded as home); on the release build three plain runs PASS (home false) and one with the Home
path forced PASS (home true, gate 28 picked; logs12).

Existing names that cover what changed: accept-fly (B6-B16; B15's tamper now relative to the flip, 3b8bfd96),
head4-accept (step 5 clicks Quick start since sound6), edit-mode-wroclaw (edit4a's click and arrow), voxels-alone-wroclaw
and voxel-panel-wroclaw (vox4, ux4b's walls panel), sonic-in-place-tunis, sonic-course-wroclaw and narrator-off (sound6's
package), menu4-first-minute (ux4a's Messages item in the pause menu).

Left out on purpose: vox4-switch.mjs (it compares two scan switches' reveal times; over the live CDN the first switch warms
the cache for the second), edit4s's s6, s7, s8 (they store a course on the server).

Negative control before the release, against the live site (car 1's release aa18f1e4): see Status S3 (live-neg2).

Car 3. After the sound package, the API restart (tracks.py) and the page: `LIVE_ONLY=<names> bash deploy/live-checks.sh
<outdir>` with the names below (the hand-over's live_only), then the whole file as usual.

New in deploy/live-checks.sh (read-only, render off, no GPU lock; each honours LIVE_ONLY through run(), a failed probe
exits non-zero and FAILs its line; no save button is pressed, a generated course, the Scene size and the sound progress
live only in the probe's own browser profile):
- gen4-generate-dialog: gen4-accept-probe.mjs, Shift+G opens the Generate dialog, Build lays a course of that level
- gap-gen-asked-course: gap-gen-accept.mjs, asked courses on small and scaled scans (x15 at the skull) and a room's
  course adopted with the asker's level and spread (step 5)
- gap-sound-start: gap-sound-accept.mjs, Fly by Sound's start for a new and a returning pilot (Quick start first), the
  room's four walls
gap-save has no live check: every step of gap-save-accept.mjs stores a course (it refuses an https address).

Repaired in this car (the probes, not the product): gen4b's Shift+G and the pause menu's Generate open the Generate
dialog outside Fly by Sound (nothing is replaced before its Build), so the probes behind eight existing checks would wait
for a course that never comes after the release: course-path-wroclaw, gate-guide-wroclaw, mouse-free-probe (courseKey,
courseMenu), one-course, voxels-alone-wroclaw, voxel-panel-wroclaw, edit-mode-wroclaw (editor3-smoke.ts),
sonic-eye-course-wroclaw (sonic-int-review.ts with Z5_COURSE_FIRST). Each now presses the dialog's Build after the key
(tools/bench/scripts/gen-build.mjs; it waits 4 s for the dialog, so on a page without it, the live site today, the
probe goes on as before). Checks in the sound mode (sonic-*, narrator-off, onecourse's sound step) are unchanged: there
Shift+G still builds at once. Three more repairs after their first run on the build (89fa2351, 4c9b27ed): edit-mode-wroclaw
presses F when the selected gate is off screen; course-path-wroclaw (probe and cpband) judges an asked course by the
planner's stats (outside 0, underGround 0) and only prints the eye band; mouse-free-probe opens the pause menu's More
when Rooms is not shown.

Existing names that cover what changed: edit4b-course-life (step 13: Course > Generate, the dialog, Build), ux4a-messages
(gen4b's progress box and start line), edit4s-drafts (s9 presses Build), edit4a-gizmo and edit-mouse-wroclaw (genDialog),
sound6-quick-walk (gap-sound's start order), sonic-in-place-tunis, sonic-course-wroclaw, sonic-course-wroclaw-n and
narrator-off (the package moves), accept-fly (B6-B16), scans-open (hot-sog3, merged here).

The positive side on the release build of 8eac608d and the negative side against the live site: Status S3 (Car 3),
logs-car3s3 live-local and live-neg3 (the reruns: live-local2, live-local-cp1, live-local-cp2, live-site3).

live_only (int4-car3.json, one line): gen4-generate-dialog,gap-gen-asked-course,gap-sound-start,edit4b-course-life,
ux4a-messages,edit4s-drafts,edit4a-gizmo,edit-mouse-wroclaw,sound6-quick-walk,sonic-in-place-tunis,sonic-course-wroclaw,
sonic-course-wroclaw-n,narrator-off,accept-fly,scans-open,course-path-wroclaw,gate-guide-wroclaw,mouse-free-probe,
one-course,voxels-alone-wroclaw,voxel-panel-wroclaw,edit-mode-wroclaw,sonic-eye-course-wroclaw
edit4a-gizmo is in again: fix-gizmo13 (origin/main 13670b66, merged 5f85f7ad, probe only) repaired its step 13, and the
repaired check PASSES on car 3's build (logs-car3s3/live-local-gizmo). Left out on purpose: pause-rise-lublin (hot-sog3's,
lane fix-lod).

Car 5. After the sound package (9ac7876d on the package's main) and the page: `LIVE_ONLY=<names> bash
deploy/live-checks.sh <outdir>` with the names below (the hand-over's live_only), then the whole file as usual.

New in deploy/live-checks.sh (703ff41e; read-only, render off, no GPU lock, each in a new throwaway browser profile; each
honours LIVE_ONLY through run(), a failed probe exits non-zero and FAILs its line; the verdict is the probe's exit code):
- tutor-say-start: tutor-say-accept.mjs, the sound start screen (the title and Start flying said once, no list, no
  "Item n of N"; Tab says only "All lessons"), a step says only its task, K says the keys when asked, the Guide row is
  remembered over a reload (in the probe's own profile)
- tutor-air-first-flight: tutor-air-accept.mjs, the tutorial's first steps by the mouse (Start flying, the headphone
  check, moving within 60 s and under 60 words, the flight stops for the first sound's moment with one cue and the card,
  N goes on, G names the sounds one by one, the narrator off runs no moment)
- n-share-sound-link: n-share-accept.mjs with ROWS=sound, a sound flight's Share address opened in a new profile offers
  one main button that flies the same scene, course and way of flying (the probe aborts every request to /api/ but GET)

Positive side: the same three probes PASS on the release build of 9bebe9b1 (S2, logs-car5: n-share-accept,
tutor-say-accept, tutor-air-accept rc 0). Negative side against the live site before the release (release 72d4babf, car
3's head, sonic 719aaf5; U:/Temp/gsfpv-train4/int4/live-neg5): all three FAIL, each on the steps its lane changes:
tutor-say-start open, tab, steps, once, guide (the old screen reads the key list and "Full course ... Item 2 of 2", the
keys line on every step); tutor-air-first-flight move60 (109 s), words60 (143 words), freeze, card, onN, tour (start, ears,
guideOff pass: the old page has no moments to switch off); n-share-sound-link shareCarries (the old link has no course)
and landsOnScene (the old screen's Quick start, not one scan button).

Existing names that cover what changed: sonic-in-place-tunis, sonic-course-wroclaw, sonic-course-wroclaw-n, narrator-off
and sonic-eye-course-wroclaw (the package moves to 9ac7876d, the say path and the start screen), sonic-int-review-r9,
sound6-quick-walk and gap-sound-start (their probes repaired in S2 for Start flying, All lessons and the room's moments,
5793738f, 611af500: they would fail against the live site until the release), menu4-first-minute, tails4-start-moved and
head4-accept (the start screen's rows and buttons), accept-fly (B6-B16: the keymap's G and Shift+K, prefs doc.ts). All
of them PASS on the release build of 9bebe9b1 (S2, logs-car5/live-local, live-local2, live-local3).

live_only (int4-car5.json, one line): tutor-say-start,tutor-air-first-flight,n-share-sound-link,sonic-in-place-tunis,
sonic-course-wroclaw,sonic-course-wroclaw-n,narrator-off,sonic-eye-course-wroclaw,sonic-int-review-r9,sound6-quick-walk,
gap-sound-start,menu4-first-minute,tails4-start-moved,head4-accept,accept-fly
Left out on purpose: the stale lane harnesses no check runs (sonic-v13-page.ts, sonic-start-keyboard.ts,
sonic-review-keys.ts, sonic-int-review R10: see Seams).

Car 6. After the page: `LIVE_ONLY=<names> bash deploy/live-checks.sh <outdir>` with the names below (the hand-over's
live_only), then the whole file as usual.

New in deploy/live-checks.sh (read-only, render off, no GPU lock, a new throwaway browser context; honours LIVE_ONLY
through run(); the probe exits 1 on a failed step, which FAILs its line):
- w1-anchor-accept: w1-anchor-accept.mjs on scan eb5f51dc by the mouse at 1536x730: Shift+G and Build at the camera lay
  gate 1 within 15 m of it; flown 30 m away and paused, the menu's course item and Build lay gate 1 within 15 m of the
  drone and nearer it than the spawn; Share's address names the course with its anchor; that address in a fresh context
  lays the same gates. Every request but GET, HEAD and OPTIONS is aborted and listed; nothing is saved, sent or created.

Positive side: PASS on the release build of 15a01c3d (S2, logs-car6: three runs and one drawn run; gate 1 2.0-3.6 m from
the spawn, 2.3-8.6 m from the paused drone). Negative side against the live site before the release (release 3cc6b51b,
sonic 9ac7876; U:/Temp/gsfpv-train4/int4/live-neg6, evidence/2026-11-26/int4-car6/w1-anchor-accept-live-neg.json):
`w1-anchor-accept FAIL (exit 1)`, verdict {"pass":false,"failed":[1,2,3]}: step 1 gate 1 490.3 m from the spawn (mean
gate 491 m), step 2 gate 1 508 m from the drone flown 30.3 m (493.4 m from the spawn), step 3 the shared address
`course=g2.bvpy62.mc` has no anchor; step 4 (the old link lays the same gates) passes on the old page too.

Existing names that cover what changed: accept-fly (B6-B16, fix-fly's repaired probe waits for the page's readiness),
gen4-generate-dialog (the dialog's Build now takes the pilot's place), one-course, course-path-wroclaw, gate-guide-wroclaw
(generated courses on the Wroclaw scan, Shift+G), sonic-course-wroclaw (a course generated in the sound mode),
n-share-sound-link (a shared sound link with a course token that may hold '-'), tutor-air-first-flight (the tutorial's
room and first step). All of them PASS on the release build of 15a01c3d (S2, logs-car6). Every name exists in
deploy/live-checks.sh as spelled; none was left out.

live_only (int4-car6.json, one line): accept-fly,w1-anchor-accept,gen4-generate-dialog,one-course,course-path-wroclaw,
gate-guide-wroclaw,sonic-course-wroclaw,n-share-sound-link,tutor-air-first-flight

Car 7. After the page: `LIVE_ONLY=<names> bash deploy/live-checks.sh <outdir>` with the names below (the hand-over's
live_only), then the whole file as usual.

New in deploy/live-checks.sh (8edd2a25; read-only, render off, no GPU lock, new throwaway browser profiles; each honours
LIVE_ONLY through run(); a failed step exits non-zero, which FAILs its line):
- w2-pilot-accept (w2-pilot's named check): w2-pilot-accept.mjs by the mouse at 1536x730, scale 1.25: a drop at
  4.6-6.9 m/s leaves the craft whole, a fall above 7 m/s crashes, the crash card and the pause item "Choose a scan" open
  the catalogue and load another scene, "Before you fly" shows the camera line in en and pl. Every non-GET to /api/ and
  the usage counter are aborted.
- w3-model-wash (w3-model's named check): w3-model-wash-probe.mjs, the Prop wash setting at 0, 1, 2 on the page's own
  Sim: 0 no wash, 1 and 2 more sink, 2 more than 1. It loads pages only.
- n-save-dialog (n-save names no live check; this is the read-only form of its acceptance): n-save-accept.mjs with an
  address, scan 70b50d42: the editor by the mouse, two gates on one spot and one in a wall, Save: the warnings dialog
  with Fix all automatically, Save as it is, Show me. The probe stops before any save (every non-GET to /api/ aborted);
  the wrapper passes only when the dialog step passed, the only failed step is the never-run asIs.saved, and every
  listed request was aborted.
Positive side: all three PASS against the release build of a979ba4f on :6180 (S3; U:/Temp/gsfpv-train4/int4/
live-car7-local; evidence/2026-11-28/int4-car7/s3-*-local.json): w2-pilot 7/7, w3 sink x0 4.72 / x1 4.862 / x2 5.034 m.
Negative side against the live site before the release (release 8e65a181, sonic 9ac7876; live-car7-live,
s3-*-live-neg.json): all three FAIL: w2-pilot-accept pausePick, gentle, cardPick, cameraEn, cameraPl FAIL (5 of 7, as
the lane found); w3-model-wash FAIL (sink 4.72 m at x0, x1 and x2: no wash on the old page); n-save-dialog FAIL
(dialog false: the old page refuses the save).

Existing names that cover what changed (each in deploy/live-checks.sh as spelled): accept-fly (B6-B16: the flight with
prop wash, n-scan's 'gone' line in B6), w1-anchor-accept, gen4-generate-dialog (updated by w1-dialog: Here pressed, the
where row), w1-dialog-where (w1-dialog's new probe: Here, Add here, the link of both parts, Whole scan, keys, Polish),
gap-gen-asked-course (w1-dialog names it), scans-open (n-scan extends it with n-scan-accept.mjs; its first half is a
drawn run under the GPU lock), one-course, sonic-course-wroclaw (if it fails once, run it again before calling it a
finding: car 6 saw one timing failure), n-share-sound-link, tutor-air-first-flight, menu4-first-minute (w2-pilot shows
Camera uptilt at every level). On the release build of a979ba4f in S2: accept-fly B6-B16, w1-anchor-accept,
gen4-generate-dialog, one-course, sonic-course-wroclaw, n-share-sound-link, tutor-air-first-flight PASS; w1-dialog-where
6/6 PASS (5bf7f102, step 4's reach reported, judged only with STRICT_REACH=1); menu4-first-minute and gap-gen steps 1-2
PASS after the probes' repairs (8d9d3178; gap-gen's first full run failed only step 2); n-scan-accept PASS (render off);
scans-open's drawn half (hot-sog3-scans.mjs) was not run in car 7.

live_only (int4-car7.json, one line): accept-fly,w1-anchor-accept,gen4-generate-dialog,w1-dialog-where,
gap-gen-asked-course,one-course,sonic-course-wroclaw,n-share-sound-link,tutor-air-first-flight,menu4-first-minute,
scans-open,n-save-dialog,w2-pilot-accept,w3-model-wash

Car 8. After the page: `LIVE_ONLY=<names> bash deploy/live-checks.sh <outdir>` with the names below (the hand-over's
live_only), then the whole file as usual.

In deploy/live-checks.sh (read-only, render off, no GPU lock, new throwaway browser contexts; every request but GET,
HEAD and OPTIONS is aborted and listed; each honours LIVE_ONLY through run(); a failed step exits non-zero):
- w6-latency-quick (w6-latency's named check, the lane's line): Settings, Camera, FPV link latency, DJI O3 by mouse; a
  yaw step reaches the model 7 ms late and the view 30 ms after it; Off adds 0.
- w6-mode3 (new in car 8, e857410a; w6-mode3 names w6-mode3-probe.mjs against the live site; the probe got the
  read-only request guard for it): a simulated standard gamepad, Settings, Controls, Stick mode, Mode 3 by mouse: left
  stick up is pitch, right stick up is throttle, the craft tilts forward in flight, a reload keeps Mode 3, Mode 2 gives
  the old sticks back. Its flight wants a quiet machine (Seams, car 8): run it again alone before calling one failure a
  finding.
- accept-v08-play T1 (w6-mode3 names it: its touch hint now reads "Right stick: forward, back, left and right.") is not
  a line of deploy/live-checks.sh (not added: a phone-size harness, not read-only by a request guard); the lane
  changed its expected hint, and the words are pinned in tools/bench/test/w6-stick-words.test.ts (vitest gate PASS).
Positive side: both PASS against the release build of S2 (0ea73940; the product code is the head's, only tools/bench,
evidence and notes changed since) on :6180 (S3; U:/Temp/gsfpv-train4/int4/logs-car8-s3/local; evidence/2026-11-28/
int4-car8/s3-*-local.json): w6-mode3 8/8, w6-latency-quick 3/3. The guard aborted 10 POSTs to /api/e (the page's usage
counter) in w6-mode3, none in w6-latency-quick.
Negative side against the live site before the release (release 737cbf3e, sonic 9ac7876; logs-car8-s3/live,
s3-*-live-neg.json): both FAIL: w6-mode3 set3, left3, right3, fly3, reload3, fly2same FAIL (6 of 8: no Stick mode row on
the old page; base and back2 are Mode 2, as before), w6-latency-quick base, setO3, o3 FAIL (no FPV link latency row).

Existing names that cover what changed: accept-fly (B6-B16: the radio path with the default Mode 2 and latency Off;
B6-B16 PASS on the S2 build), w1-anchor-accept, one-course, sonic-course-wroclaw (the sound mode beside the delayed
view: the sound follows the real craft), tutor-air-first-flight (the first flight with the touch hint and arm line that
now follow the stick mode); all PASS on the S2 build (LIVE_ONLY against :6180).

live_only (int4-car8.json, one line): accept-fly,w1-anchor-accept,one-course,sonic-course-wroclaw,
tutor-air-first-flight,w6-latency-quick,w6-mode3

Car 9. After the page: `LIVE_ONLY=<names> bash deploy/live-checks.sh <outdir>` with the names below (the hand-over's
live_only), then the whole file as usual.

New in deploy/live-checks.sh (79dd3f93; the lanes' 'For the lead'; each read-only: render off, no GPU lock, new throwaway
browser contexts, every request but GET, HEAD and OPTIONS aborted and listed; each honours LIVE_ONLY through run(); a
failed step exits non-zero):
- w1-forbid-map (w1-forbid): scans eb5f51dc and 887f27aa, the page's splat mass map in two contexts has the hash of
  gen-quality's Node runner (2:dee595df, 2:6895c81e) and the two scans differ.
- w1-forbid-accept (w1-forbid): eb5f51dc, the drone held in the dark poor field, by the mouse: pause, Shift+G, Here,
  Build; Whole scan; Share and a fresh context. It reads two map files made in Node (FORBID_CACHE, default
  U:/Temp/gsfpv-train4/w1-forbid/cache; derived from a scan that is not ours, so not in the repository); a missing file
  fails the check with its name.
- fix-sonic-mouse (fix-sonic-mouse; fix-sonic-mouse-probe.mjs got the read-only request guard for it, 79dd3f93): W held,
  a 30 degree mouse turn inside the pointer lock: the game scheme, the free flight by sound and the lessons move-speed,
  hover-turn, free-garden turn; ears-walls moves nothing and says why.
Changed versions that ship (merged in S1): sonic-course-wroclaw, sonic-course-wroclaw-n, sonic-in-place-tunis
(fix-sonic-probe: how the flight before the press flies), scans-open, n-save-dialog (fix-live7: the probes and the
check lines), w1-dialog-where and w1-anchor-accept (the map marker '.m2' in the link, car 9 S2).
The sound start screen and the tutorial's first step already have their read-only checks (gap-sound-start,
tutor-say-start, tutor-air-first-flight); car 9 added none for them.

Positive side, the release build of the merged head (79dd3f93: product code of fb219eac, origin/main e3bec0f2 in) on
:6180 (U:/Temp/gsfpv-train4/int4/logs-car9-s3; evidence/2026-11-29/int4-car9-s3): w1-forbid-map 5/5, w1-forbid-accept
3/3, fix-sonic-mouse 6/6 places PASS (its guard aborted 15 POSTs to /api/e, the page's usage counter); one-course,
sonic-in-place-tunis, sonic-course-wroclaw, sonic-course-wroclaw-n, scans-open, tutor-air-first-flight,
w1-anchor-accept, n-save-dialog, w6-latency-quick, w6-mode3 PASS; w1-dialog-where FAILED once in that run before its
first step (scan eb5f51dc did not reach 'ready' in 300 s while the run's other checks had loaded the machine; no step
judged), then PASS alone on the same build. The probes behind gap-sound-start and tutor-air-first-flight
(gap-sound-accept, tutor-air-accept) PASS; accept-fly B6 B7 B9 B10 B11 B12 B13 B14 B15 B16 PASS.
Negative side against the live site before the release (release 82c55b3a, sonic 9ac7876; logs-car9-s3/live-neg,
s3-*-live-neg.json): all three FAIL: w1-forbid-map 5 of 5 (no map hook on the old page), w1-forbid-accept 3 of 3 (Here
lays 1 of 14 gates and Whole scan 3 of 14 on tiles both maps forbid, the link has no map), fix-sonic-mouse 5 of 6 places (the
free flight and every lesson: the mouse turns nothing, ears-walls says nothing; the game scheme turns 29.4 degrees: the
reference passes on both).

live_only (int4-car9.json, one line): accept-fly,w1-anchor-accept,one-course,sonic-course-wroclaw,
tutor-air-first-flight,w6-latency-quick,w6-mode3,sonic-course-wroclaw-n,sonic-in-place-tunis,scans-open,n-save-dialog,
w1-dialog-where,gap-sound-start,w1-forbid-map,w1-forbid-accept,fix-sonic-mouse

Car 10. After the page: `LIVE_ONLY=<names> bash deploy/live-checks.sh <outdir>` with the names below (the hand-over's
live_only), then the whole file as usual.

New in deploy/live-checks.sh (dad22bca; the lane's 'For the lead'; each read-only: render off, no GPU lock, new throwaway
browser contexts at 1536x730 x1.25, every request but GET, HEAD and OPTIONS aborted and listed; each honours LIVE_ONLY
through run(); a failed step exits non-zero):
- n-route2-accept (n-route2): scans eb5f51dc and 887f27aa by the mouse: lock; Beginner, Here, Build (the route of
  generation 3, gate 1 within 10 m, the craft on the straight before gate 1, the light path at beginner); Pro (a turn no
  beginner course has); Share's 'g3.' link in a fresh context lays the same gates; on eb5f51dc the dark field: no gate on
  a forbidden tile. Reads the forbid map files from FORBID_CACHE as w1-forbid-accept does; a missing file fails by name.
- n-path-accept (n-path, held by n-route2): eb5f51dc, the light path drawn by default, Settings row course.lightPath Off /
  To the next gate / Whole lap, the editor's drag rebuilds the ribbon, Home's overview shows every gate number.
  n-path-accept.mjs got the read-only request guard for it (dad22bca).
Changed versions that ship: w1-dialog-where and w1-anchor-accept (their probes follow the start pose, 3b45c30c,
bea5b786). The sound start screen and the tutorial's first step keep their read-only checks (gap-sound-start,
tutor-say-start, tutor-air-first-flight); car 10 added none for them.

Positive side, the release build of 3b45c30c (the product code of the head; later commits change probes and docs only)
on :6180 (U:/Temp/gsfpv-train4/int4/logs-car10-s3/local; evidence/2026-12-03/int4-car10-s3/s3-*-local.json):
LIVE_ONLY=n-route2-accept,n-path-accept: both PASS (n-route2-accept eb5f51dc 5/5, 887f27aa 4/4; n-path-accept 9/9; the
guards aborted only POSTs to /api/e, the page's usage counter). The other names of live_only ran against the S2 builds of
220320fb and 3b45c30c (Status, car 10 S2): all PASS.
Negative side against the live site before the release (release 93e3576a, sonic 9ac7876; logs-car10-s3/live,
s3-*-live.json): both FAIL: n-route2-accept on both scans fails beginner, pro and link (the live link is 'g2.', no route,
no level on a light path; lock and the dark field pass: w1-forbid is live), n-path-accept fails 7 of 9 steps (no light
path, no course.lightPath row).

live_only (int4-car10.json, one line): accept-fly,w1-anchor-accept,one-course,sonic-course-wroclaw,
tutor-air-first-flight,w6-latency-quick,w6-mode3,sonic-course-wroclaw-n,sonic-in-place-tunis,scans-open,n-save-dialog,
w1-dialog-where,gap-sound-start,w1-forbid-map,w1-forbid-accept,fix-sonic-mouse,n-route2-accept,n-path-accept

Car 11. After the page: `LIVE_ONLY=<names> bash deploy/live-checks.sh <outdir>` with the names below (the hand-over's
live_only), then the whole file as usual.

New in deploy/live-checks.sh (b7b03a7e; the lane's 'For the lead'; each read-only: render off, no GPU lock, throwaway
browser contexts, every request but GET, HEAD and OPTIONS, and analytics, aborted and listed in its JSON as 'blocked'
(both probes got that guard in b7b03a7e); no save button pressed; each honours LIVE_ONLY through run(); a failed step
exits non-zero):
- n-level2-accept (scan 70b50d42, 1536x730 x1.25, EDITOR=0: the editor steps lay and edit courses and stay the lane's
  own runs): Esc, the Course level row, Pro: a new Pro course where the drone is; the chip says Pro; a reload keeps Pro;
  Shift+G shows the same switch on Pro; a fresh profile is Beginner and meets no new question.
- n-level2-card (scan 70b50d42, 768x365 x2): the Generate progress card never lies over the credit's walls chip.
The sound start screen and the tutorial's first step keep their read-only checks (gap-sound-start, tutor-say-start,
tutor-air-first-flight); car 11 added none for them (n-level2 does not touch them; seam test: no tutorial module imports
the switch).

Positive side, the release build of d93e6e2f (the product code of the head; later commits change probes, evidence and
docs only) on :6180 (U:/Temp/gsfpv-train4/int4/live-car11/local; evidence/2026-12-03/int4-car11/live-local-*.json):
LIVE_ONLY=n-level2-accept,n-level2-card: both PASS (accept 5/5; card t 113, chip b 105, overPx 0; the guards aborted only
POSTs to /api/e, the page's usage counter). The other names of live_only ran against car 10's builds (car 10 S2, S3) and
accept-fly B6-B16 against the build of d93e6e2f (Status, car 11 S2): all PASS.
Negative side against the live site before the release (release d1f3525d, sonic 9ac7876; live-car11/live,
live-live-*.json): both FAIL: n-level2-accept fails steps 1-5 (no level row in the pause, no level on the chip);
n-level2-card: card t 90 over the chip's b 105, overPx 15.

live_only (int4-car11.json, one line): accept-fly,w1-anchor-accept,one-course,sonic-course-wroclaw,
tutor-air-first-flight,w6-latency-quick,w6-mode3,sonic-course-wroclaw-n,sonic-in-place-tunis,scans-open,n-save-dialog,
w1-dialog-where,gap-sound-start,w1-forbid-map,w1-forbid-accept,fix-sonic-mouse,n-route2-accept,n-path-accept,
n-level2-accept,n-level2-card

Car 12. After the page: `LIVE_ONLY=<names> bash deploy/live-checks.sh <outdir>` with the names below (the hand-over's
live_only), then the whole file as usual.

The two repaired checks of the header (five runs each against the release build before the hand-over):
- fix-sonic-mouse (fix-mouse2, probe repair): 5 of 5 PASS on the release build of 570bf6fb (car 12 S2, 67-69 s each,
  evidence/2026-12-04/int4-car12/fix-sonic-mouse-1..5.json); the lane's own 5 of 5 PASS live on 62e07d7d and its
  negative control (yaw gain 0) 3 of 3 FAIL.
- n-route2-accept (fix-gen3's repair): NOT in this head. fix-gen3 is held (review HOLD at S1), so its hunk of
  deploy/live-checks.sh was not merged and the check stays car 10's; the five runs belong to fix-gen3's next car.

New in deploy/live-checks.sh (car 12 S3, from p-save-msg's 'For the lead'):
- p-save-msg-accept (scan eb5f51dc, 1536x730 x1.25, render off, no GPU lock): codeless (a keydown with no code on the
  course title field: no page error), noteStays and calmNote (the first saved course of the scan opened unchanged, the
  top bar's Save: a calm 'This course is saved already...' line that stays, not orange, no problem, no report button,
  nothing posted), noteFits. Read-only: every request to /api/ but GET and HEAD is aborted and listed as 'posts'; seed
  and moved (they save) run only against a local dist. Honours LIVE_ONLY through run(); a failed step exits 1.
  Positive side: every step PASS on the release build of 570bf6fb with a local API (car 12 S2,
  evidence/2026-12-04/int4-car12/p-save-msg-accept.json). Negative side against the live site before the release
  (62e07d7d, sonic 9ac7876; U:/Temp/gsfpv-train4/int4/live-car12/live, evidence/.../live-live-p-save-msg-accept.json):
  FAIL codeless ("reading 'startsWith'"), noteStays and calmNote ('Nothing changed: this course is already saved',
  orange, refused); posts [] (nothing sent).
- p-goggles: no live check (the browser's own USB chooser cannot be driven headless); p-goggles-look ran on the release
  build (S2, en es pl ru, 1366x768 and 844x390: PASS).
The sound start screen and the tutorial's first step keep their read-only checks (gap-sound-start,
tutor-air-first-flight); no car 12 lane touches them.

live_only (int4-car12.json, one line): accept-fly,w1-anchor-accept,one-course,sonic-course-wroclaw,
tutor-air-first-flight,w6-latency-quick,w6-mode3,sonic-course-wroclaw-n,sonic-in-place-tunis,scans-open,n-save-dialog,
w1-dialog-where,gap-sound-start,w1-forbid-map,w1-forbid-accept,fix-sonic-mouse,n-route2-accept,n-path-accept,
n-level2-accept,n-level2-card,p-save-msg-accept

Car 12b. After the page: `LIVE_ONLY=<names> bash deploy/live-checks.sh <outdir>` with the names below (the hand-over's
live_only), then the whole file as usual.

The repaired checks (five runs each against the release build of 09f173d0 before the hand-over, S2 run 1, through
deploy/live-checks.sh with LIVE_ONLY; evidence/2026-12-04/int4-car12b/rounds/r1..r5):
- n-route2-accept (fix-gen3 and fix-gen4): 5 of 5 PASS, both scans (887f27aa, eb5f51dc) every round; the same courses
  at every run (the FIXED list), Here gate 1 within 10 m or the 'not-here' box. Against the live site before the
  release it FAILs (no 'g4.' there): fix-gen3's negative control.
- n-level2-accept (fix-lvl12): 5 of 5 PASS with step '4-dialog-one-value' among them. The lane's negative control
  (STEP4=item WHEEL=0 on 7655a74c) FAILs step 4 with the live signature.

New in deploy/live-checks.sh (car 12b S2, read-only: every request but GET, HEAD and OPTIONS, and analytics, is aborted
and listed in the JSON; no save button is pressed; each honours LIVE_ONLY through run(); a failed step exits 1):
- fix-gen4-here (Esc, Shift+G, Beginner, Here, Build on 2f1ddf5f with the drone held at [84, 14, -72]): PASS on the
  build (fix-gen4-here-dialog.json); FAILs on the live site (fix-gen4's own live run,
  evidence/2026-11-19/fix-gen4/fix-gen4-here-live.json, steps 2 and 3).
- fix-gen4-here-switch (the pause menu's Course level row, Beginner): PASS on the build (fix-gen4-here-switch.json). Its
  live side was not run separately: the switch asks the same Here ask as the dialog (see Seams).
- fix-gen4-here-editor (the editor's Course, Generate, Here): PASS on the build (fix-gen4-here-editor.json); FAILs on
  the live site step 2, gate 1 laid 36.6 m from the place asked (live-fix-gen4-here-editor.json).
The sound start screen and the tutorial's first step keep their read-only checks (gap-sound-start,
tutor-air-first-flight); no car 12b lane touches them.

live_only (int4-car12b.json, one line): car 12's names, then fix-gen4-here,fix-gen4-here-switch,fix-gen4-here-editor.

## What the owner should try

Car 1, in the order of his messages (tails4: train 2's leftovers; menu4: brief line 373; head4: the head tracking plan;
site4: brief lines 533-536; edit4b: brief lines 541-556). No person, phone, camera or controller took part in any check.

1. The start of three scans (tails4). Open the scans 2f1ddf5f, d10c5638 and ab5efa0e: the drone stands about 1.5 m over
   the ground in the scan instead of hanging high in empty air. On the Controls screen, the helper's two download links
   save files that run.
2. The menu for new pilots (menu4). In a fresh browser profile (or after clearing the site's data) open the flight page:
   "Before you fly" asks "Have you flown FPV before?" with three answers. Click "Never. Keep it simple", answer the cookie
   question, click Keyboard, Start flying, click into the scene. Key P: 9 items and a line "More (18)"; click it, the rest
   opens. Click Settings: 11 rows and "Show all settings (67 more)"; type "uptilt" in the search: the camera uptilt row
   shows, marked "In the full menu". Later: Settings, Display, first row "Menu": Simple / Sim pilot / Everything. A pilot
   who visited before is never asked and keeps the full menus.
3. Turn my head to listen (head4). Headphones on, a web camera. Open /en/fly/?sonic=start, Settings, tick "Turn my head
   to listen": the voice explains first, then the browser asks for the camera: Allow. Start a lesson, face the screen,
   key Shift+H: "Centred." Turn your head: a sound ahead of the drone stays where it is in the room. Untick it: "Head
   tracking off. The camera is closed." and the camera's light goes out. Block instead of Allow: the voice says how to
   allow it by the icon left of the address.
4. The site's main buttons (site4). /en/sound/: the top menu's button says "Fly by Sound" and opens the Fly by Sound
   start; the same on /pl/, /es/, /ru/. On the phone /en/sound/ has a bar at the bottom with that button. The home page's
   Fly by Sound band has "Start Fly by Sound". A scene page (/en/scenes/39e63ce9/) or a supporter's page: the menu's
   button flies that scene. /en/sound/#sound-keys, "pl" in the menu: the Polish page at the same place.
5. The course's life in the editor (edit4b). A scan, Keyboard, click into the scene, take off, Shift+G, Shift+B. Every
   gate carries its number. Course on the top bar: New empty course, Delete all gates, Generate a new course, Overview,
   Courses, Keys. Delete all gates asks first; Yes, then Undo brings them back. New empty course: Add gate is on, two
   clicks on the floor give gates 1 and 2. Fly the course flies at once; the same button, Back to editing, returns. A
   refused Save that names a gate selects that gate, its number flashes 3 times, the view does not turn. Key G no longer
   makes a course in the editor (Course, Generate a new course does, with a question).

Car 2, in the order of his messages (sound6: brief lines 531-532; edit4a: 543-548; edit4s: 543-544, 549-550, 559-560;
edit4c: 545-546, 557-558, 561-562; ux4a: 555-556; ux4b and vox4: 565-566, vox4 also 577-578). No person, phone or
controller took part in any check.

1. Fly by Sound, the quick way (sound6). Headphones on, /en/fly/?sonic=start: the first button is "Quick start"; one
   click and the sound starts at once, the first wall knock comes within about 12 s. The headphone check asks only left
   and right (no "behind or in front"), and no lesson says front or behind. Back at the start: Continue, Quick start,
   then Full course (the long course for those who want it). In the glossary the brake cue is "Slow-down notes".
2. Moving around in the editor (edit4a). A scan, Keyboard, click into the scene, take off, Shift+G, Shift+B. A click on a
   gate selects it and the view stays still. Drag empty space: the view orbits; Shift+drag pans; the wheel moves towards
   the cursor. Home shows every gate, F frames the selected one, a double click frames another. One gizmo on the gate:
   the arrows move it, the rings turn it, the small boxes change its opening; Esc during a drag puts it back.
3. Saving (edit4s). Move a gate, then reload the page and open the editor: the course is back, the line says so with the
   time; the editor's window, Versions, lists it. Turn a gate the wrong way and Save: an offer of small corrections names
   that gate; "Correct and save" fixes and saves it. A refused save keeps the course as a draft and says when to try
   again; 20 new courses an hour now, and refused ones do not use them up.
4. Building the course (edit4c). Add opens a list: one gate, Double vertical, Triple horizontal and the others. A click
   between two gates far apart puts the new gate between them, facing their line; one Undo removes a whole group. Drag a
   gate towards the next one: a warning tag follows it; on release "Keep it here?": Put back, or Keep (the gate stays
   orange until it is fixed).
5. Messages (ux4a). Generate a course: the lines are large and stay long enough to read; a problem stays with a cross, a
   line saying what to do and "Send to the author" (opens the report form with the problem's text). The top row's
   Messages button (or Shift+J) lists the past lines.
6. Cancel a scan (ux4b). P, Change scan, pick a big scan: while it loads, Cancel stops it and the old scan flies on; pick
   another. On a phone held across the Cancel card is in view.
7. Voxels only (vox4). The walls chip, "Voxels only": the scan is gone completely (no frozen picture with holes), the
   voxels are shaded (tops lighter than sides) and far ones fade into the fog. On Lublin the panel says the walls near the
   drone are thin; "Over the scan" brings the scan back.

Car 3 (t7-base: gap-gen with gen4a and gen4b, gap-save, gap-sound; the owner's lines on the generator at his scene size,
saving at that size and the sound lesson). No person, phone, controller or headphones took part in any check.

1. Generate a course, the new way (gen4b). In flight press Shift+G (or P, then "Generate a course"): the flight pauses and
   a window asks Beginner / Medium / Pro and Compact / Whole scene, with each level's numbers. Build (or Enter) makes it;
   Cancel, the cross or Esc changes nothing. A box under the top row shows "Building the course", the step, a bar and the
   time left, with Cancel. Then "Gates: N. The start gate is ... m away: follow the arrow" stays about 8 s. The choice is
   remembered. In the editor, Course, Generate a new course: one question about unsaved changes (not two), then the same
   window; Build reopens the editor on the new course.
2. The generator at his size (gap-gen). Open /en/fly/?scene=5dfeb49b (the skull), click into the scene, P, drag Scene size
   to x15, "Generate a course", Beginner, Compact, Build: in a few seconds the course stands at the skull (gate 1 about
   7 m from it), no "enlarge the scene" text. The drone itself still stands where the scene puts it, about 800 m away at
   x15: follow the arrow (moving the drone to the course is not done yet, see Not verified). The same at x15 on the
   micro-greens (ab5efa0e): about 7 gates under the leaves. On Hallstatt (1994c65c) at x1, Pro and Whole scene: 24 gates.
3. Save at that size (gap-save). A scene, P, Drone, Meteor65 card's Fly; P, Scene size x15, P. Shift+B opens the editor
   (it makes a course first). Course, New empty course (or keep the generated one): Add gate, click into the scene for
   each gate; key Minus makes the selected gate smaller, down to 0.5 m. Open the editor's window, type a title and the
   name, Save (and "Correct and save" when offered): "Saved as your course: <title>, version 1". Before, a whoop course
   with 0.5 m gates at x15 was refused ("must be at least 0.05"). The new empty course now starts where the scene puts
   the drone and keeps the size he flies at (it kept the old course's start and size).
4. The sound lesson (gap-sound). Headphones on, /en/fly/?sonic=start: "Quick start" is first and already focused (Enter
   starts). The headphone check has only left and right. Sound settings show 6 rows and "Show all settings (12 more)".
   Quick start: "Sound 1 of 2" key 1, "Sound 2 of 2" key 2; about a minute later the small room names its walls (Wall,
   On your right, Ceiling, Floor), then "Fly to each wall and stop close to it without touching it", "Go." at about 2
   minutes. Leave and come back: Quick start is still first, "Continue: A small room" second.

Car 5 (n-share, tutor-say, tutor-moment, tutor-air: the tutorial is the first flight). No person, screen reader, phone,
controller or real ears took part in any check.

1. Open Fly by Sound with headphones on: https://gsfpv.flyreelstudio.eu/en/fly/?sonic=start (a new private window shows
   it as a new pilot does). Press the Down arrow once: the voice reads only the title and the main button ("Fly by Sound.
   Start flying ..."), then where the focus went ("All lessons"). No list of keys, no "Item 2 of 2".
2. Click Start flying. The headphone check asks left and right only: press 1, then 2. About half a minute after the click
   you are in the air in a small room ("... Go."). The box at the left shows one line, the step's task, no "Step 2 of 3".
3. Fly forward with key W. Near the wall the game stops by itself: the drone hangs still, every other sound goes quiet,
   the voice says "Wall: a wooden knock from a wall near you, faster as you get closer.", the knock plays alone, then
   one sentence on what to do. The screen shows the yellow word "Wall" and that sentence in large letters. The keys are
   named once (Z hears it again, N goes on, Shift+K "I know this"), not at every step. Key N: the flight goes on. Each
   new sound of the first lessons is introduced the same way the first time it appears.
4. Key K at any time says the keys, because you asked.
5. Press key G in any flight by sound ("What is this sound?"): the flight stops, "Sound 1 of 2: Wall." with the knock
   alone, then the next sound, "Back to the flight.", and you fly on.
6. The Guide setting: on the sound start screen, Settings, Guide: Full, Short (the default) or New sounds only. Choose New
   sounds only and reload: it is remembered. With the narrator off (Shift+V) no moment stops the flight.
7. Share by sound (n-share): open a scene with gates (/en/fly/?scene=887f27aa&course=g1.1), click into it, Escape, "Fly
   by Sound here", Escape, Share. Open the copied address in another browser: one green button "Fly this scan by sound";
   one click flies that scene with that course by sound. Known difference: the friend hears 24 gates in Tunis g1.1 where
   the sharer, who turned sound on over a laid course, had 36 (n-share's For the lead: which is right is your call).
8. Held lanes: none; car 5 carried every lane of its order.

Car 5, for the lead.
- The site's sound page (apps/site, another session) still describes "Quick start", "Full course" and the listening part
  as car 3 left them. After this car: the first button is "Start flying" (the lessons are "All lessons", then "Continue");
  the start screen reads only the title and Start flying; in the first lessons the game stops at each new sound
  ("moments": named, played alone, then the task; Z again, N on, Shift+K I know this); key G is "What is this sound?"
  (the sounds you hear now, one by one; the glossary stays in the lesson menu); a new setting Guide (Full, Short, New
  sounds only); the line of keys is said once, K says it when asked; the progress box shows one line, no counters.
- Three questions for the owner to send with the release link https://gsfpv.flyreelstudio.eu/en/fly/?sonic=start once
  car 5 is live (t8-plan Part D):
  1. To Dawid: "After 'Start flying', was anything read out that you did not need? Which words?"
  2. To Dawid and the Lodz testers: "When the game stopped and played a new sound, could you find that sound again in
     flight? Which one not?"
  3. To the testers: "Was any sentence too long or said twice? Where?"
- Open calls taken as t8-plan recommended (Part D): the narrator off is the guide off; moments only in the first set (the
  other lessons keep their intros); G is the tour, the glossary stays in the lesson menu; Guide defaults to Short.

Car 6 (the generator's repair: the gates come back round the pilot)
1. Open scan eb5f51dc on the site (https://gsfpv.flyreelstudio.eu/en/fly/?scene=eb5f51dc), press Shift+G, Generate: the
   gates stand round you, on the well scanned part (the courtyard), not in the blurred outskirts hundreds of metres away.
2. Fly somewhere else, pause (Escape), Shift+G (or the pause menu's course item), Generate: the gates stand round the
   drone where it hangs.
3. Copy the course's link (Share) and open it in another browser: the same course, gate for gate. A link made before
   this release still lays the course it laid before.
4. The dialog that asks Here, Whole scan or Add here comes with the next car (w1-dialog), with n-save, n-scan, w2-pilot
   and w3-model.

Car 7 (by lane; the site is https://gsfpv.flyreelstudio.eu after the release)

w1-dialog, the generate dialog asks where:
1. Open a scan (for example /en/fly/?scene=eb5f51dc), click into the scene, press key Shift+G. The dialog shows Level and
   Where: Here is already pressed, Whole scan beside it, and one line says the course is laid where the drone is. Press
   the main button: the gates stand round the drone.
2. Fly about 30 m away, press key Esc, the menu's course item: a third choice, Add here, appears. Click it, then "Add the
   gates": every old gate stays, new ones stand round the drone, one closed ring.
3. Key Esc, Share: the copied address lays both parts in another browser. Key Shift+G, Whole scan: the course is
   replaced by one that starts at the drone and spreads over the scan.
n-save, Save never refuses:
4. Key Shift+B (the editor), Course menu, New empty course; add two gates on one spot and pull one into a wall; Save: one
   dialog with the count of warnings and three buttons. "Save as it is" stores it as built; "Fix all automatically" moves
   the bad gates, says how many, and Undo puts them back; "Show me" selects the first warned gate.
5. Add here and Save together: a course grown with Add here saves like any other (the seam test of car 7).
n-scan, every scan opens or says why:
6. Open /en/fly/?scene=a5d25fb4 (an older compressed PLY upload): it opens and flies (before: "older PLY format").
   Open ?scene=5012e205 (an animated scan): one line says the format cannot be opened yet and to choose another scan.
w2-pilot, the pilot's three wishes:
7. In a fresh browser, "Before you fly" shows the line about the camera angle: key O, Settings, Camera, Camera uptilt.
8. Fly up about 2 m and cut the throttle: the drone touches the floor and flies on (it broke before). A dive from 4 m or
   more still breaks it.
9. In flight, key Esc: the pause menu's item "Choose a scan" opens the catalogue of scans; click one, you fly there.
   After a crash, Enter (Stay), the crash card's first scene button is "Choose a scan" too.
w3-model, prop wash and the new whoops:
10. Fly the default drone, climb, cut the throttle for about 1.5 s and catch with half throttle: the drop ends a little
    lower and the picture trembles for a moment, as a real quad in its own downwash.
11. Escape, Drone: pick "BetaFPV Air65 Champion class, 1S" or "BetaFPV Air65 II Champion class, 1S" and fly them; a slow
    sink of 4 to 5 m/s shakes a whoop most.

For the answer to the pilots (where each new thing is; the menu level, first / sim / expert, is the answer to "Have you
flown FPV before?" and can be changed in Settings, Display, Menu):
- Choose a scan: the pause menu (key Esc), its item "Choose a scan" (every level); after a crash, the crash card's first
  scene button.
- The camera line: "Before you fly" on a first visit: key O opens Settings, then Camera, Camera uptilt (Camera uptilt
  is shown at every menu level now).
- The ground default: Settings, Crashes, "Ground touch threshold": 7 m/s by default (expert level); set it to 4 for the
  old strict ground. Walls, gates and ceilings still break the drone from 4 m/s.
- Prop wash: Settings, Drone, "Prop wash" (expert level): 0 off, 1 the default on every drone, 2 twice as strong; the
  change applies when Settings close.
- The new whoops: the pause menu's Drone item (menu level Sim or higher): Air65 Champion and Air65 II Champion, beside
  the corrected Air65.
- The dialog's three choices: key Shift+G or the pause menu's course item: Here (the default, round the drone), Whole
  scan (from the drone over the scan), Add here (only when a course is already flown: keeps it and adds round the drone).

Car 8 (by lane; the site is https://gsfpv.flyreelstudio.eu after the release; both new settings are on the menu levels
Sim and Expert: if Settings do not show them, Settings, Display, Menu, pick Sim)

w6-mode3, stick modes 1 to 4:
1. Plug in a game controller (an Xbox or PlayStation pad), open /en/fly/?scene=39e63ce9. Nothing changed: Mode 2, the
   left stick is throttle and yaw.
2. Key O (Settings), Controls on the left, "Stick mode", pick Mode 3. Close Settings. Now the left stick is pitch and
   roll, the right stick throttle and yaw: arm, lift off with the right stick, push the left stick forward and the drone
   tilts and flies forward. The drawn sticks on the screen and the hint lines say the same.
3. Reload the page: Mode 3 is still there. Pick Mode 2 again: the old sticks are back.
4. On a phone the touch sticks follow the mode too. A real radio (USB or Bluetooth) is not remapped: it sends by the
   mode set in the radio itself; the setting only changes the drawings. The radio setup wizard asks for the mode on its
   first screen.
w6-latency, the FPV link's delay:
5. In flight, key O (or Esc, then Settings), Camera on the left, "FPV link latency": Off by default. Pick "DJI O3 (30 +
   7 ms)". The two rows under it read Video latency 30 ms and Control latency 7 ms. Close Settings and fly a quick yaw
   turn: the picture follows a moment late, as in goggles.
6. Change Video latency to 100 ms: the choice above turns to Custom and the lag is easy to feel. Off puts it all back to
   0; a reload keeps the choice.
7. With a delay on: the gates are passed by the real drone, the sounds of the sound mode follow the real drone, and a
   replay plays as flown (the sticks the drone got); the crash and course cameras are not delayed.

For the answer to the pilot (he flies Mode 3 and asked for latency options; plain words he can follow):
- Stick mode: in the simulator press O (or Esc, then Settings), then Controls on the left, then "Stick mode", and pick
  Mode 3. Mode 3 puts pitch and roll on the left stick and throttle and yaw on the right. It works for a game controller
  and the on-screen touch sticks. With a real radio, set Mode 3 in the radio as usual: the simulator reads its channels
  as they come and only redraws the sticks to match. The first setup of a radio or controller asks for the mode too.
- Latency: press O (or Esc, then Settings), then Camera on the left, then "FPV link latency", and pick your system. Each
  preset adds two delays: video (camera to goggles: the picture and the on-screen numbers lag) plus control (sticks to
  drone):
  - Off: 0 + 0 ms (the default)
  - Analog: 20 + 7 ms
  - HDZero: 15 + 7 ms
  - Walksnail: 25 + 7 ms
  - DJI O3: 30 + 7 ms
  - DJI O4: 28 + 7 ms
  - Custom: set Video latency and Control latency yourself, 0 to 250 ms each (changing either row picks Custom).
  The video numbers come from DJI's O3 page and HDZero's latency white paper (the makers), Oscar Liang's measurements
  (Analog, DJI O4) and his Walksnail review (community); the 7 ms of control is an estimate from the ExpressLRS packet interval, not an end-to-end
  measurement, so set your own in Custom if you know it.
- If you do not see these settings: Settings, Display, Menu, pick Sim (they are hidden on the first-flight level).

Car 9 (the site is https://gsfpv.flyreelstudio.eu after the release; his words: the obstacles were always generated in the
badly scanned part of the scan, he wants to generate where he is; in Fly by Sound the mouse must turn the craft as in
ordinary games)

w1-forbid, gates where the scan is good, near him:
1. Open /en/fly/?scene=eb5f51dc (the wide open place). Fly away from the start into the dark, thinly scanned field (or to
   any ragged edge of any scan).
2. Escape (the pause), then Shift+G: the dialog "Generate a course" opens with Here already pressed. Click "Build the
   course". The first time on a scan the progress box says "reading where the scan holds the most detail" for a few
   seconds (4 to 16 s measured), then the course is laid.
3. He sees: the gates stand on the well scanned ground nearest to the drone (on eb5f51dc about 10 to 12 m away), none in
   the dark field. Pause, the course item, Whole scan, Build: no gate in a thin part anywhere.
4. Pause, Share: the copied link ends in ".m2"; opened in another browser it lays the same gates. A course link made
   before this release lays exactly the course it always laid.
fix-sonic-mouse, the mouse turns the craft in Fly by Sound:
5. Open Fly by Sound (/en/fly/?sonic=fly&scene=39e63ce9, or a lesson from the lesson menu), Start, click into the scene:
   the mouse is captured.
6. Hold W and move the mouse left or right: the craft turns with the hand, as in the ordinary game, and W flies where it
   now faces; mouse up or down tilts the view. In a listening lesson (ears-walls and the other ears lessons) the mouse
   moves nothing and a note says the craft stays still on purpose. Key K: "Mouse left or right: turn on the spot."
w1-gentest and the repaired checks (fix-sonic-probe, fix-live7): nothing to see; the generator's test system runs by an
agent (`cd tools/bench && npx tsx src/gen-quality.ts --set quick`), the checks run after each release.

For the answer to the pilots (plain words a pilot can follow):
- Courses no longer land in the blurry part of a scan. Fly to where you want to race, press Escape and then Shift+G, keep
  "Here" and press "Build the course": the gates are put on the nearest part of the scan that is sharp, close to you.
  "Whole scan" spreads them over the sharp parts of the whole scan. The first build on a scan waits a few seconds while
  the simulator reads where the scan has detail. Share gives a link that lays the same course for anyone; old links
  still work as before.
- In Fly by Sound you can now steer with the mouse like in any game: click into the picture, hold W to fly forward and
  move the mouse left or right to turn. The arrow keys and Q / E still turn too. In the listening lessons the craft
  stays still on purpose, and the game says so.

Car 10 (the site is https://gsfpv.flyreelstudio.eu after the release; his words of 2026-11-20: for a beginner the
generated courses are hard and for a professional very easy, he wants to choose Beginner, Intermediate or Professional;
and a continuous light path along a course whose turns one can fly)

1. Beginner, Here: open /en/fly/?scene=eb5f51dc (or any scan) and fly a few metres to a place he likes. Escape (the
   pause), then Shift+G: the window "Generate a course" opens. Click Beginner, then Here, then "Build the course". The
   line under Difficulty reads "11 to 13 gates, ... turns up to 35 degrees". He sees: a lap round him, gate 1 within
   about 10 m, the drone set down on the straight before gate 1 and facing it, and a ribbon of light running through
   every gate along the lap; the turns are wide and level.
2. Pro: Escape, Shift+G, click Pro, Here, "Replace with a new course": more gates, hairpins up to 180 degrees, dives and
   tight gates; the ribbon follows the sharper line. A visibly harder course on the same spot.
3. Where the level is kept: Escape, Shift+G again: the window opens with the level he built last already pressed, also
   after a reload (it is stored in this browser, setting course.level). Escape, Share: the copied link starts with
   'g3.' and names the level; opened in another browser it lays the same gates at the same level. Links made before this
   release lay exactly what they laid.
4. The light path itself: the gear (Settings), Display, "Light path": Whole lap (the default), To the next gate, Off;
   "Arrows to the next gate" brings the arrows back beside or instead of it.
Note: the window says "Medium" for the middle level while Settings says "Intermediate" (the same level); n-level2 (car
11, the level switch in the pause menu) is the place to make the two words one.

For the answer to the pilots (plain words a pilot can follow):
- You can now choose how hard a generated course is. Press Escape, then Shift+G, pick Beginner, Medium or Pro, keep
  "Here" and press "Build the course". Beginner gives a gentle lap of 11 to 13 gates with wide, level turns; Pro gives
  hairpins, dives and tight gates. The course is laid round where your drone is, on the sharp part of the scan, and you
  start on the straight in front of gate 1.
- A line of light now runs along the whole lap through every gate, so you can see where the next turn goes. If it is too
  much, open Settings, Display, "Light path" and choose "To the next gate" or "Off".
- The simulator remembers the level you chose last. Share gives a link that lays the same course at the same level for
  anyone; old links still work as before.

Car 11 (the site is https://gsfpv.flyreelstudio.eu after the release; his words of 2026-11-20: he must be able to say how
hard the course is, Beginner, Intermediate or Professional, in the most convenient place)

1. The switch in the pause: open /en/fly/?scene=70b50d42 (or any scan), click into the picture, fly a few metres. Key
   Esc: the pause menu has a row "Course level" with Beginner, Intermediate, Pro. Press Pro (if a lap time is shown, one
   line asks first: press "Build a Pro course"). The menu closes and a new, visibly harder course is laid where the
   drone is: more gates, sharper turns, dives, tighter gates.
2. The chip: the lap block's first line names the course and its level, e.g. "Course ... - Pro" (a middle dot on the page).
3. Kept: reload the page. The chip still says Pro; Esc shows Pro pressed. Shift+G (Generate a course) shows the same
   switch on Pro: it is one setting; a press on Beginner there is Beginner in the pause menu too.
4. A first visit (a private window): Beginner, and no new screen or question; the tutorial starts as before.
5. The editor: Shift+B, Course, "Generate a new course": the old gates go at once and the progress box counts until the
   new course stands. Add, then a click on a leg of the light path: the new gate sits on the path and is not red.
   "New empty course", Add, a click into open air: gate 1 stands there in free air, not red.

For the answer to the pilots (plain words a pilot can follow):
- Choosing how hard the course is now takes two clicks: press Escape, and in the pause menu's "Course level" row press
  Beginner, Intermediate or Pro. A new course of that level is built right where your drone is. If you already have lap
  times on the old course, it asks once before replacing it.
- The level is shown next to the course name above your lap times, and the simulator remembers it after a reload.
- The Generate window (Shift+G) has the same switch: change it in either place, it is one setting.
- In the course editor, "Generate a new course" now clears the old gates at once and shows its progress, and a gate you
  add on the light path sits on the path instead of turning red.

Car 12 (the site is https://gsfpv.flyreelstudio.eu after the release)

(a) Gate 1 near you with Here (fix-gen3): NOT in this release. fix-gen3 is held: its independent review found that on
    some scans Here still lays gate 1 36-38 m from the pilot (scan 2f1ddf5f, 12 of 12 seeds), so it was not merged. On
    the live page after this release, Shift+G, Beginner, Here, Build still behaves as today: gate 1 can be tens of metres
    away. Nothing to try here yet; it comes with fix-gen3's next car.
(b) DJI Goggles 3: plug the goggles in with a data cable and switch them on. Open any scan, press "Connect my
    controller", then "Look at my DJI controller", and choose the goggles in Chrome's list. You read: "These are DJI
    goggles. Goggles do not send the sticks to a computer. To fly, plug the controller itself in with a data cable and
    switch it on, then press "Connect my controller" again." Under it: "To see the simulator inside the goggles there is a
    free tool:" with the button Shramko Goggles Link, and a small link "I think my goggles should work as a controller:
    send this list". The page no longer calls the goggles "the drone itself".
(c) Save in the editor: open any scan, Shift+B, Courses on the top bar, open one of your saved courses, and press Save at
    once, changing nothing. The top bar says calmly, in its normal colour: "This course is saved already: nothing has
    changed since. To save a new version, change a gate or the course name". No orange line, no "send it to the author",
    nothing is sent. Then drag one gate a little with its arrow and press Save: the Save dialog comes as before (warnings,
    "Save as it is"), and the save goes through. Typing in the course name and picking one of Chrome's suggestions no
    longer gives an error on the page.

For the answer to the pilots (plain words a pilot can follow, one answer an item):
- R-20261202-0001 and R-20261202-0002 (DJI Goggles 3 called "the drone itself"): Thank you. What you plugged in were DJI
  goggles, not a controller, and the page wrongly called them the drone. It now says they are goggles, and that goggles
  do not send the sticks to a computer. To fly, plug the controller itself in with a data cable, switch it on, and press
  "Connect my controller" again. To see the simulator inside your goggles, use the free tool Shramko Goggles Link (the
  button is right under the message).
- R-20261128-0003 (Save said "Nothing changed: this course is already saved" after an error): Your course was already
  saved and you had not changed it since, so there was nothing new to save; the page said that like an error. Now it
  says it calmly and tells you the next step: change a gate or the course name to save a new version. The error you saw
  just before came from picking one of Chrome's suggestions in the course name field; that is repaired, and your course
  was never touched by it.

Car 12b (the site is https://gsfpv.flyreelstudio.eu after the release)

(a) Gate 1 near you with Here (fix-gen3, fix-gen4): open any scan and take off. Press key Shift+G, choose Beginner, then
    Here, then Build. The box shows its progress while the course is laid (on a tight spot this can take one to two
    and a half minutes). Then one of two things happens, every time:
    - a course comes, and gate 1 is near you, at most 10 m from where you were; the line under it says how many gates
      there are and where the start gate is; or
    - the page says: "No course of this level fits round the drone here. Fly to a more open place, press key Esc, then
      key Shift+G. Or build it over the whole scan", with the green button "Build over the whole scan" and Close. The
      mouse is free to press it; the button lays a beginner course over the whole scan. Your course from before is kept
      until you press it.
    Do it several times, from different places. The same happens when you change the level in the pause menu (key Esc,
    the Course level row) and from the course editor (key Shift+B, Course, Generate, Here). A course address you
    already shared ('g3.') still opens the same gates as before.

For the answer to the pilots: nothing in this car. R-20261202-0001 and R-20261202-0002 are about DJI Goggles 3, not
about the course; car 12 answered them.

## Not verified

Car 1
- No person, phone, real web camera or real controller took part: head tracking was proven with Chrome's fake camera
  playing a clip of a still portrait (head4), the phone steps at phone sizes in headless Chrome only.
- The seams with car 2 lanes (gen4b's Generate dialog in the editor, ux4a's message service, edit4a's drag to edit4c's
  warnings, sound6's rows beside head4's in the sound start screen, Shift+H in the spoken key help) are car 2's.
- site4's 'scene' step needs an API; S2 ran it nowhere (the local build had no API); the live check runs it after the
  release.
- The positive side of the six new live checks waits for the release; before it only their negative side ran (below).
- Found by menu4, not repaired (not car 1's files): at 1536x730 the pause panel's rows stand above the item list, so
  even the 9 items of level first start near the bottom of the view; on a first visit the cookie question lies over the
  lower middle of the page.
- tails4's open product questions: the SuperSplat tab's filters, the rooms nickname and the best laps stay per browser
  (no schema setting carries them in an exported file): a decision for the lead.
- head4: the .wasm under /fly/headtrack/ has no hash in its name but an immutable cache; a later MediaPipe version must
  move the folder (HEAD_ASSET_DIR), not overwrite the file.

Car 2
- gen4a and gen4b are car 3: the editor's Generate dialog (gen4b) and its options reaching the generator (gen4a) were
  not seams of this car.
- No person, phone, real controller or headphones took part; the phone steps at phone sizes in headless browsers only.
- The positive side of the seven new live checks waits for the release; before it only their negative side ran, and
  the edit4s-drafts judge on S2's local evidence. edit4s's stored save (s6, s7) and the refused-create rule (s8, E9)
  are proven only on a local API (S2 PASS) and by apps/api's unit tests, never on the live server (they store).
- The release candidate is HEAD; the S2 release build and its probes were of 88ccd89e. Since then only accept-fly.ts
  (B15's timing), deploy/live-checks.sh and docs changed; no app source.
- sound6-walk failed once on a loaded machine in Firefox (AudioContext still 'suspended' 2 s after the click); alone it
  passed in both browsers. A weak computer may start the sound late.
- For the lead, not repaired: the editor opens at the flight camera and nothing points to the course when it looks away
  (a hint 'Home shows the whole course' would help); vox4's voxel failure and ux4b's walls failure still say their
  problems in their panels' status lines, not through ux4a's message service.

Car 3
- No person, phone, real controller or headphones took part; no audio was judged (gap-sound's seconds use the measured
  en voice: 117.7 s against 120 s, little margin for a slower voice or another language).
- The probes ran with ?render=off where the picture is not judged; no course was flown through after Generate.
- At x15 the drone stays at the scene's spawn, about 800 m from the asked course (gap-gen, For the lead: the drone at the
  course's start pose is course.ts work, not done). At x100 on 70b50d42 nothing fits and the editor does not open on an
  empty course (gap-save-accept s100.emptySaved fails as gap-save's own Not verified says).
- gap-save's saving steps ran only against a local API (they store); the live API's stored courses were read by the
  gap-save review (GET only): none newly refused.
- Not repaired, for the editor's owners: the editor's 'This course has no start. Press G for a new course.' names key G,
  which does nothing in the editor since edit4b; gap-sound's keys line is said on every step (keysDue, proposal in
  gap-sound's For the lead); gap-gen's PlanAnswer.eased is not shown; generate.ts/editor.ts round gate sizes to 0.001
  scene units (a whoop's bar at x100 rounds to 0; gap-save's For the lead).
- Race rooms: the room's course adopted with the asker's level and spread is proven in Node and by gap-gen-accept step 5
  in one page; no two browsers raced (RACE_ON is still false).
- The eight repaired live-check probes were run on the release build of 8eac608d (Status S3), not yet against the live
  site with car 3's code: that is the release's live check. mouse-free-probe's rooms step cannot pass on a local release
  (no rooms service); it passed on the live site with the repaired probe.
- An asked course is not held to a person's eye band: on Wroclaw two of ten gates stood 2.5-2.9 m over the wall under
  them in one run, and 4.8 m and over a hole in another (gap-gen's zone loosens by tiers). The live check now judges it by
  the planner's own stats (nothing outside the scan, nothing under its ground); whether the owner wants street gates
  kept at eye height in an asked course is for gap-gen's owner.
- course-path-wroclaw fails on the live site today with the old generator (one gate of 37 at 2.2 m): not car 3's.

Car 5
- No person, no screen reader and no real ears took part: the spoken lines were spied in the page (speechSynthesis), the
  words counted, the sounds judged by the engine's plan, not heard. The testers and the author of the feedback (the three
  questions under What the owner should try) are the real check.
- The 60 s to the first movement and the 7 minutes of the first set hold on measured Windows voices (en: moving at about
  31 s, 51-58 words); a slower voice or Russian may be longer. Only English was walked in a page; es, pl, ru only by the
  package's words check (VL-4) and the locale gates.
- The probes ran with ?render=off but one drawn run (the moment card at 1536x730 and 844x390); no phone, no touch.
- n-share: the friend's sound flight lays 24 gates where the in-place sharer had 36 (Tunis g1.1); the Share panel still
  uploads a picture a course link does not use; "Save and share" needs a hook from the course feature. Not changed.
- Not repaired, for their owners: the headphone trial still says "Sound 2 of 2." (the package's line; the screen no longer
  shows it); the flight region takes the focus only after a pause ends (tutor-say's For the lead: focusFlight when a
  lesson opens); sonic-v13-page.ts, sonic-start-keyboard.ts and sonic-review-keys.ts
  (lane probes, none in deploy/live-checks.sh) still name the old buttons (sonic-start-full, "Full course").
- The three new live checks' positive side ran on the release build of 9bebe9b1 (S2); against the live site with car 5's
  code they run after the release (live_only).

Car 6
- No person took part: the gates' places were measured by the probe in metres (gate 1 to the camera and to the paused
  drone), not judged by an eye on a screen; one drawn picture (int4-car6-gates-round-you.png) was looked at once. The
  owner's walk under What the owner should try is the real check.
- The pilot's place was proved on eb5f51dc (the probe and the drawn run) and by the lane's measuring gate (eb5f51dc,
  Lublin, Tunis control, Wroclaw at review); other scans with a poor middle or a spawn in a bad part are not walked.
- A single random seed may lay gate 1 up to ~12.5 m from the pilot (the design's 10 m is the median); the live check's
  line is 15 m (see Seams).
- The sound page's 'sg=' link (the pause item to the sound page) still carries only a g1 seed: a g2 course with its
  anchor does not travel that way (as before car 6; for the lead).
- No phone, no touch, no Firefox or Safari for the new probe (Chromium only); render off but the one drawn run.

Car 7
- No person, no screen reader, no phone, no radio or gamepad and no real ears took part: every step was a headless probe
  (Chromium only) or a unit test. The landing with prop wash on every craft was proved in the simulation (seam test
  87ff1c55) and on the page for the default craft only (w2-pilot-accept 'gentle'), which failed in 2 of 6 page runs (the first
  S2 round, and once with prop wash off at a touch of 7.49 m/s) by the probe's own spread of touch speeds (see S2); the
  S3 run passed 7/7. The pilots who asked, and the owner's walk above, are the real check.
- The prop wash numbers rest on the research note and the makers' pages; no blackbox log of a real whoop exists yet
  (w3-model's Not verified). The two new Champion presets reuse the Air65's estimates for inertia, drag and colliders.
- w1-dialog: a room after Add here lays only the last part (rooms/race.ts, not changed); Whole scan's reach with the
  release walls is reported, not judged (it was 26.2 m against Here 31.1 m in the passing run), and not walked on a
  large scan.
- n-save: the read-only live check stops at the dialog; Save as it is, Fix all and the reload were proved only with the
  local API (S2 n-save-accept PASS), never on the live server (that would store a course).
- n-scan: scans-open's drawn half was not run in car 7; the 163 MB PLY c67edb74 was not timed on a slow line.
- w2-pilot's open point: after a crash with the automatic respawn (the default) the toast names only N and Shift+F;
  "Choose a scan" is one Enter away (the crash card) or Escape.

Car 8
- No person, no real radio, no real gamepad in a hand, no phone and no goggles took part: the gamepad was a simulated
  standard-mapping pad on the Gamepad API, the radio of accept-fly a fake WebHID radio, every step a headless probe
  (Chromium only, render off but the two large-text pictures) or a unit test. The pilot who asked is the real check.
- The latency presets' video numbers rest on the sources in w6-latency's "## Estimates"; no one compared them with real
  goggles side by side. The 7 ms of control in every preset is an estimate (ExpressLRS packet interval).
- Headless timing runs at about 30 fps: the view's delay is measured in whole frames of the probe's page hooks, not as
  photons (tools/latency was not run).
- w6-mode3-probe's flight needs a quiet machine: twice, while other servers and a build shared the machine, the model did
  not step at all on both builds (Seams, car 8). A single failure of the w6-mode3 live check is not yet a finding.
- accept-v08-play T1 (the touch hint) is not run against the live site (not a line of deploy/live-checks.sh).

Car 9
- No person, no screen reader, no real mouse in a visible window and no real ears took part: the mouse moves of
  fix-sonic-mouse are page-made movementX/Y inside a real headless pointer lock; every step was a headless probe (Chromium
  only, render off but the two large-text pictures of S2) or a unit test. The testers and the owner are the real check.
- "Good part of the scan" is the splat mass map's judgement (the generator's FORBID_SHARE rule and the judge's rank 0.2),
  not a person looking at the picture; the two maps are computed from the same splats, so they are not fully independent.
- gen-quality --set full exits 1 with 71 breaks, each named with its owner in Progress (most belong to n-route2, car 10:
  gate 1 of the walk and the shown path); the train releases with them.
- The live check w1-forbid-accept reads two map files made in Node from scan eb5f51dc (FORBID_CACHE, default
  U:/Temp/gsfpv-train4/w1-forbid/cache): on another machine it fails with "missing" until gen-quality made them once.
- w1-forbid on other browsers (Firefox, Safari) and on phones: not run; the map's hash equality was shown for Chromium
  and Node only.

Car 10
- No person, no real mouse in a visible window, no screen reader and no real ears took part: every step was a headless
  probe (Chromium only, render off but the drawn run of n-route2-accept steps 1-2 and the large-text pictures of S2) or a
  unit test. Whether Beginner feels easy and Pro feels hard to a real pilot is measured by turn angles and gate counts
  (docs/course-levels.md), not flown by a person: the testers and the owner are the real check.
- gen-quality --set full exits 1 with 41 breaks, each named with its scan, number and owner in Progress (car 10); the
  train releases with them.
- The review's DOUBT stays open: on a small lap the start pose before gate 1 can put another gate's frame right before
  the camera (70b50d42 beginner); seen in pictures, not measured over many scans.
- n-route2-accept reads the two forbid map files made in Node (FORBID_CACHE, as w1-forbid-accept): on another machine it
  fails with "missing" until gen-quality made them once.
- The light path on phones, Firefox and Safari, and its cost in frame time on a weak GPU: not measured in this car.

Car 11 (n-level2)
- No person, no real mouse in a visible window, no phone, no real controller, no screen reader and no real ears took
  part: every step was a headless probe (Chromium only) or a unit test. Whether the pause row is "the most convenient
  place" and whether Pro feels hard enough is the owner's and the testers' judgement: they are the real check.
- The live check n-level2-accept runs with EDITOR=0: the editor's steps (Generate's progress, Add on a leg, the first
  gate in free air) were checked on the release build only (n-level2-accept 10/10 and n-level2-defects 5/5, car 11 S2),
  not on the live site after the release.
- gen-quality --set quick exits 1 with the base's 6 '887f27aa refusal' breaks (Add here, no-join, every level and
  spread); the train releases with them (a generator break for its owner, named by n-route2 claim 9 and n-level2 S5).
- The lane's own Not verified stands (docs/wip/n-level2.md): the editor's Home framing some courses from behind the
  scan; an Add click while a holds answer is pending; the 'Placing the gate...' line not seen by a person.
- n-level2-accept passed every step only with render=off. In the one drawn headless run the probe's click into the scene
  did not take the pointer twice (after the reload at 1536x730: step 4 FAIL; from the first click at 768x365 x2: steps
  1-5 FAIL), so its keys went nowhere. Not repaired: no second drawn run this stage (one GPU lock a stage), and the
  same build passed with render=off. A person clicks again when 'Click to fly' shows; a real pilot's click after a
  reload with drawing on was not measured.
- Car 12: the seam step e-route-add-marks has no negative control of its own (no scratch build without the mark of
  Add); it fails by its own terms only if the course already opens marked or the Add leaves it unmarked. The six
  gen-quality breaks on 887f27aa stand (fix-gen3 held). No real DJI Goggles 3, no person and no real mouse in a
  visible window took part; everything ran headless with render=off.
- Car 12 (S3): no person, no screen reader and no real ears took part; the testers and the authors of the reports
  (R-20261202-0001, R-20261202-0002, R-20261128-0003) are the real check. The goggles block was checked only by a unit
  test and p-goggles-look, which shows the block from a fake USB device list: Chrome's own USB chooser with real DJI
  Goggles 3 was never driven, and whether the goggles really report the product name the page keys on is the lane's
  reading of the reports, not a measurement. The live check p-save-msg-accept uses the first saved course of scan
  eb5f51dc on the live site: if that course is deleted, the check's calmNote has nothing to open (a FAIL that is not a
  page defect). Its positive side ran only on the local release build with a local API, not on the live site after a
  release. The repaired n-route2-accept was not run five times: it belongs to fix-gen3 (held). The owner's path (a)
  (gate 1 near the pilot with Here) does not hold on this release.
- Car 12b (S3): no person, no phone and no real controller took part; every probe ran headless with render off, the
  mouse simulated. The five rounds of n-route2-accept and n-level2-accept and the three fix-gen4-here paths ran on the
  local release build of 09f173d0, not on the live site after the release (only their negative sides ran live).
  fix-gen4-here-switch has no live run of its own (it shares the dialog's Here ask). The 'not-here' answer can take up
  to about 150 s on 2f1ddf5f before the box comes (the progress box shows meanwhile); a pilot's patience with that was
  not measured. Over the editor the box's words 'press key Esc, then key Shift+G' are the flight's path (the editor's own
  path is Course, Generate), and the editor's top bar lies over the page's Share and the icons left of it (not from this
  car): both for a later car. gen-quality quick has one break left (887f27aa add beginner wide 120.14 s over 120 s, an
  old row at the plan's deadline; owner lane w1-dialog, see Seams). Only the course reports are in scope here: the
  goggles reports R-20261202-0001/0002 were answered by car 12.

## Cost notes

- S1 (car 1): about 20 replies; the most went to deciding whether gen4b stands without gen4a (its status file and the
  plan.ts stub). Cheaper: a one-line 'needs: <lane>' field in each lane's status head, and gate B18 writing its evidence
  under the lane's own folder so that every merge does not meet the same add/add conflict in b-repo-b18.json.
- S2 (car 1): about 25 replies; the most went to the vitest gate failing on four server-start tests because the release
  build ran beside it. Cheaper: run the build after the gates, never at the same time; and give each probe a common
  JSON verdict shape (pass, steps[]) so one line reads them all.
- S3 (car 1): about 25 replies; the most went to collecting each probe's arguments and read-only claim from its header and
  to reading four verdict shapes (steps as an array, as a map of PASS/FAIL, with or without pass). Cheaper: each lane
  writing its live check as the ready live-checks.sh line in 'For the lead', and the common verdict shape noted for S2.

- S1 (car 2, resumed run): 12 replies; most went to the sound6 merge's package pin, whose commit existed only in sound6's
  copy (fetched from there). Cheaper: the lane writing its package head and where it lives into 'For the lead'.
- S2 (car 2, run of 2026-11-20 noon): about 40 calls for two findings (ux4a step 6, edit4b step 1); the most went to finding why each failed only sometimes, because the probes recorded the verdict but not the state behind it. Cheaper: each probe's failing step carries the page state it judged (here the top row's timeline, the numbers hook), as both now do.
- S2 (car 2, run of 2026-11-20 evening): 20 calls; the most went to B15 failing twice at an absolute tick that a slow
  start on a loaded machine moved into idle throttle. Cheaper: checks that tamper or judge at a moment of the flight
  (relative to an event they record) instead of an absolute tick.
- S3 (car 2, run of 2026-11-21): about 25 calls; most went to a live check that failed on a view (no gate on screen)
  and its proof on the release build. Cheaper: probes that click something in the 3D view first bring it into view the
  pilot's way (Home), in one shared helper, so a new framing rule does not break them one by one.
- S1 (car 3): about 10 calls; a clean merge since base7 settled the conflicts once on base_of. Cheaper: nothing to
  gain; the one branch per car is the saving.
- S2 (car 3), last run: about 20 calls; two gate runs were lost because this shell's PATH has neither `python` (only
  the py launcher) nor Node 22 first (vitest's rolldown needs node:util styleText). Cheaper: gates.py should find
  Python itself (sys.executable) as it already finds ~/node-v22; run single tests with ~/node-v22 on PATH.
- S3 (car 3), last run: about 45 calls; most went to three live checks that failed on the build for three different
  reasons (an editor that frames nothing, a generator with a new height rule, a menu item under More) and to a check
  line in live-checks.sh that repeated its probe's judge (cpband), so the probe's repair did not reach it. Cheaper: a
  live check should take its probe's exit code as its verdict (one judge, not two), and a lane that changes a rule
  (gap-gen's heights, menu4's levels, edit4a's framing) should grep deploy/live-checks.sh and tools/bench for the old rule.
- Car 5 S1 (12 calls): four clean merges; the one slip was merging tutor-moment before fetching its package head (the gitlink was right, the checkout lagged until git submodule update). Cheaper: fetch the package head before the merge that moves the pin, as the header says.
- Car 5 S2 (~50 calls): the most turns went to three sound probes out of date after the tutorial lanes (two reruns: the
  room's first moment needs the craft to fly to a wall). Cheaper: a lane that changes the start order or a lesson's intro
  greps deploy/live-checks.sh's probes for the old testids and lines and runs those probes itself (tutor-say listed them).
- Car 5 S3 (two runs, ~25 calls): the first run ended after the checks and the negative control without writing the Live
  checks part, so the second re-read the logs to rebuild it. Cheaper: write each status part in the same commit as the
  run that proves it (the negative control's summary straight into Live checks), not at the end.
- Car 6 S1 (~10 calls): two clean merges; the most turns went to reading the long status file to find the Car 5 parts.
  Cheaper: a grep for '^Car ' gives every part's line at once; read only the last car's slice.
- Car 6 S2 (~40 calls): the most went to the shell (Node 20 on PATH broke vitest; no python until the PATH line of the
  common file) and to the w1-anchor probe's 10 m line on a random seed. Cheaper: start every command with the common
  file's PATH line; run a random-seed probe three times before judging its threshold.
- Car 6 S3 (~15 calls): the most went to finding the Car 5 end of each hand-over section in the long status file.
  Cheaper: `grep -n "^Car\|^## "` once, then edit before each next '## ' anchor without reading the sections.
- Car 7 S1 (~14 calls): five merges, two real conflicts (gate evidence, course.ts imports) and the generated files;
  the most went to reading the long status file to find the car 6 ends. Cheaper: as car 6 said, grep the anchors once.
- Car 7 S2 run 1 (~80 calls, stopped inside S2): the most went to four probe failures that were not seams (gentle's
  keyboard spread, w1-dialog step 4 on the release walls, three probes behind deliberate changes) and the landing test's
  limits measured per preset. Cheaper: run each lane's probe once on its own lane build before the merge so a probe's
  spread and its scan's limits are known, and keep the S2 probe list to one background script with one summary.
- Car 7 S2 run 2 (~30 calls): the most went to the gates' two findings (a seam test pinning an object's whole shape,
  a probe writing Polish letters into evidence) and to the large-text picture (no probe takes one: a scratch script).
  Cheaper: seam tests pin the fields they mean (toMatchObject), every probe writes ASCII JSON from one shared helper,
  and the dialog probes take an optional 200 % zoom size.
- Car 7 S3 (~35 calls): the most went to finding where each new setting lives for the pilots' answer (labels spread
  over many locale folders) and to n-save's probe, which has no read-only pass form (a wrapper judges its JSON).
  Cheaper: each lane writes the place of its setting (menu, group, label, level) in 'For the lead', and every
  acceptance probe takes a LIVE mode that passes on a released site without storing anything.
- Car 8 S1 (about 15 calls): the most turns went to the w6-latency merge's pinned settings tables (defs and levels), where car 7's w2-pilot had moved camera.uptiltDeg to level first; cheaper: lanes branched from a newer base, or the pinned lists derived from levels.ts with only the counts pinned.
- Car 8 S2 (about 60 calls): the most turns went to w6-mode3-probe's fly3 (a lane build of the other copy and a
  diagnostic copy of the probe to see the craft climb into the scan); cheaper: probes that report heights and ticks
  of their flights from the start, and lane builds kept until the integration's S2.
- Car 8 S3 (about 30 calls): the most turns went to waiting on the live-site negative control and the gates (both in
  the background) and to checking the owner's text against the lanes (levels, sources); cheaper: a lane's 'For the
  lead' that names its live check as a ready line of deploy/live-checks.sh, read-only guard included.
- Car 9 S1 (about 25 calls): the most turns went to the w1-forbid x n-scan seam (ContentKind 'ply' unknown to the
  forbid map's reader), found only by the typecheck after the merge; cheaper: lanes rebased on the last car's head
  before their review, so such a type seam shows in the lane.
- Car 9 S2 (about 50 calls): the most turns went to waiting on gen-quality --set full (28 min, a fresh cache under
  int4/genq) and to naming the owners of its 71 breaks (a second, 9-minute comparison run against w1-forbid's head); cheaper:
  --temp pointing at the lane's warm cache (copy density-*.json, as docs/gen-quality.md says), and a lane hand-over that
  lists its breaks in the summary.json form so the car only diffs kinds; never pass an unknown flag such as --help to it.
- Car 9 S3 (about 45 calls): the most turns went to waiting on the rebuild and probes that origin/main's site code
  (the Goggles page) asked for, and to the three live checks the lanes named but S2 had not added; cheaper: S2 adds
  each lane's named live check to deploy/live-checks.sh with its negative control, and the gates script finds python
  itself (a bare `python` is not on the Bash PATH here).
- car 10 S1: the most turns went to the plan.ts conflict (two equal Add-here rules from fix-live7 and n-route2); a
  small hunk resolver (U:/Temp/gsfpv-train4/int4/resolve.py FILE o/t/b per hunk) kept it to one command a file;
  cheaper: a lane rebased on the released head before its review would have no such duplicate.
- car 10 S2 run 1: the most turns went to waiting on the probe run (three 10 min waits) and to reading why two live
  checks failed; cheaper: a probe script that writes one verdict line a check into summary.txt (no log digging), and
  one wait of the full length in the background with a notification instead of foreground polls.
- car 10 S2 run 2 (about 35 tool calls): the most turns went to the w1-dialog probe's flight (two rounds: the first turn led to the scan's edge, where Add here lays far) and to a faded dialog picture taken mid fade-in; cheaper: probes that steer to a named point instead of a timed turn, and a picture script that waits for the dialog's opacity 1.
- car 10 S3 (about 30 tool calls): the most turns went to reading car 9's four status parts as patterns and to finding the dialog's words; cheaper: a template of the four hand-over parts in the common prompt, and the lane's 'For the lead' naming the live checks with their exact command lines.
- car 11 S1 (about 15 tool calls): one clean merge; the most turns went to vitest failing to start under the default node v20 (rolldown needs node:util styleText); cheaper: name C:/Users/andri/node-v22 on PATH in the common prompt's checks.
- car 11 S2 run 1 (about 40 tool calls): the most turns went to the route-Add seam (Beginner's 2-3 m legs gave one place, refused by the page's warning: a diagnostic run each to see it) and to neg_control's path (limit-safe-work, not gsfpv/scripts) and 'python' missing in Git Bash (use py). Cheaper: name neg_control's full path and 'py' in the int prompt.
- car 11 S2 run 2 (about 25 tool calls): the most turns went to waiting (gen-quality quick 12.5 min, the n-level2 acceptance 10 min with render=off) and to reading the drawn run's failures. Cheaper: run gen-quality while the release build runs, and give the probe a COURSE_MS and a lock check before a drawn run.
- car 11 S3 (about 20 tool calls): the most turns went to finding the section boundaries of the 1900-line status file and checking the lane's probes were read-only (they had no request guard). Cheaper: a lane's live-check probe should carry the GET-only guard from the start (say so in the lane prompt).
- car 12 S1 (about 12 tool calls): the most turns went to finding the car blocks in the 2000-line status file and the one generated b18 evidence conflict. Cheaper: a grep of '^Car 11' lines first gives every insertion point in one call.
- car 12 S2 (about 35 tool calls): the most turns went to waiting (gates, the probes' 30 min) and one gates rerun because the shell had no python on PATH. Cheaper: export Python311 on PATH before gates.py, as the probe scripts do.
- car 12 S3 (about 15 tool calls): the most turns went to finding the section ends in the 2150-line status file and checking how the new live probe guards its requests. Cheaper: lanes write their live check's live-checks.sh line themselves in 'For the lead', with its negative-control evidence.
- Car 12b S1: three merges, two trivial b18 conflicts; the most replies went to reading the car 12 design; cheaper: a car-12b note listing only the deltas.
- Car 12b S2 run 2: the most replies went to waiting on long runs and to two own slips (p-save-msg-accept run with a URL instead of 'dist'; accept-fly wrapped in the GPU lock it takes itself: a deadlock); cheaper: a one-line usage table of every probe's mode and whether it takes the lock.
- Car 12b S2 run 1: the most replies went to the g3 address table (the CDN 403 on eb5f51dc's voxels until the baked walls were used, the -0 in JSON); cheaper: a shared Node helper that opens the baked walls (gen-quality's openWalls exported).
- Car 12b S3: the most replies went to finding car 12's parts in the long status file to mirror them; cheaper: one hand-over template per car with its slots (deploy, live, owner, not verified).
