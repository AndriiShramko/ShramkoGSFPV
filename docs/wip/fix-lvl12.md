# fix-lvl12: the live check n-level2-accept step 4 after car 12

Train 5, repair lane. Branch fix-lvl12 from origin/main 8a7c2a3d (car 12 head 7655a74c plus the lead's note).

## Status

- [x] S1 reproduce, bisect, name the cause (43abefd0)
- [x] S2 repair (probe), picture, n-level2-accept 3 of 3, p-save-msg-accept, n-save-dialog, gates (this commit)
- [x] S3 status file, For the lead (this commit)

## What the owner does

Nothing changes on the page. The pilot's path the probe now follows (S2): key Esc in flight, the pause menu opens; the
mouse wheel over the menu scrolls it down to "Course: a new random course"; a click opens the 'Generate a course' dialog
with the level the pause row shows.

## Claims

1. The step-4 failure is the probe's, not a car 12 regression: on release builds of car 11 (62e07d7d) and car 12
   (7655a74c) served locally the page behaves the same, and no car 12 commit touches course building, the pause menu or
   key Shift+G (`git diff a059a796 7655a74c -- apps/fly/src` shows only the editor's change mark and note, the reminder's
   key filter and the goggles block). So there is no commit to bisect to. Evidence:
   evidence/2026-11-19/fix-lvl12/s1-cause.json.
2. Cause, from runs (diagnostic copy of the probe, not committed, tools/bench/scripts/fix-lvl12-why.mjs):
   a. After the reload the page rebuilds the Pro course from scratch (timeline: "Building the course 0 %" at ready,
      done about 11 s later locally). The probe presses Shift+G about 18 s after ready without waiting for it. On live the
      rebuild was still running at the press ("Building the course 66 %, About 0:15 left", run live-why.json); a press
      during a build shows the progress by design (apps/fly/src/course/generate-dialog.ts pressAction 'wait'), so no
      dialog. Whether live passes is a race between the live build time and the probe's fixed pauses: car 11 won it once,
      car 12 lost it 3 of 3 (plus my 1).
   b. The probe's fallback (`via: "pause item"`) clicks `.pause-menu [data-action="pause.course"]` at its centre without
      scrolling: at 1536x730 the item's top is y 1220 in a 730 px window (the menu is a scroll box, 1831 px content in
      626 px); elementFromPoint there is null, the click misses. Same on car 11 and car 12 (c11-item, c12-item runs: FAIL
      'via pause item' locally when Shift+G is skipped).
   c. A pilot's path works on both builds: the wheel over the menu brings the item into view in 3 turns, a click opens
      the dialog at Pro, Beginner there and Cancel make the pause row Beginner (c11-wheel, c12-wheel: step 4 PASS).
   Command: `ITEM=1 WHEEL=1 QUERY='&render=off' EDITOR=0 node tools/bench/scripts/fix-lvl12-why.mjs http://localhost:<port>/en 70b50d42 1536x730 1.25 <out>`; last result PASS on both builds (without WHEEL: FAIL on both).

3. Repair, the probe only (tools/bench/scripts/n-level2-accept.mjs; no page file changed): (a) every `press` brings an
   item that lies outside the window into view with the mouse wheel over its scroll box, waiting up to 3 s per turn for
   it to move, and does not click while it stays outside (before, it clicked at an off-screen centre and hit nothing);
   (b) step 4 leaves the pause first, then waits while the course build's progress box shows, then presses Shift+G
   (the pause item is the fallback). Two new switches: STEP4=item (step 4 by the pause item with the mouse only) and
   WHEEL=0 (the negative control). The JSON now records the step-4 build wait and every wheel turn.
4. Runs on release builds (served on localhost by serve-csp.mjs, `?render=off`, 1536x730 x1.25). Evidence:
   evidence/2026-12-04/fix-lvl12/s2-repair.json, built by a script from the run JSONs.
   - Negative control, car 12 7655a74c, STEP4=item WHEEL=0: step 4 FAIL, the item not pressed, the same signature as on
     live (`opened false, via pause item, rowLevel pro`).
   - Head 43abefd0, STEP4=item: PASS. Wheel turns: item top 1220, 1020, 820, then in view. A click opens the dialog at
     Pro, Beginner is chosen there, Cancel, and the pause row shows Beginner. Picture U:/Temp/gsfpv-train4/shots/fix-lvl12.png
     (looked at: "Generate a course", Pro pressed).
   - Head, `SITE=http://localhost:7903 LIVE_ONLY=n-level2-accept,p-save-msg-accept,n-save-dialog bash
     deploy/live-checks.sh` three rounds: n-level2-accept PASS 3 of 3 (by Shift+G), n-save-dialog PASS 3 of 3.
   - p-save-msg-accept: PASS 8 of 8 steps in its local-API mode on the head build (`PORT=7904 API_PORT=7905 node
     tools/bench/scripts/p-save-msg-accept.mjs dist eb5f51dc`, the way car 12 accepted it). In its http mode against a
     static server (the three rounds above) it FAILs noteStays and calmNote with "No connection to the site". Car 12's own
     build fails the same way in that setup, because the server has no API and the probe aborts the Save POST. That
     environment can't run the check, and this lane did not cause it.

## Not verified

- No person, phone or real controller took part; all runs are headless Chrome with `?render=off`.
- The live build time after a reload was not measured over many runs; one live diagnostic run showed the race, a second
  live run never built the Pro course in step 1 (480 s) and says nothing about step 4.
- The new wait in step 4 never met a build in progress in S2: in every S2 run on the head build, the reload built no
  course (no progress box shown, wait 3 ms). The S1 local runs did show one. So the wait was not exercised against a
  running build locally. It is proven only by design (it waits while the box shows) and by the S1 timelines. Why the
  reload rebuilds sometimes and not at other times was not traced.
- n-level2-accept with the repair has not run against live (no release, by the lane's rules).
- p-save-msg-accept in its http mode was not run against an https site that has the API; the live site is off limits here.

## For the lead

- Verdict: car 12 broke nothing on the page; the n-level2-accept step-4 FAIL was the probe (a race with the course
  rebuild after the reload, and a click on an off-screen pause item). No page, API or sound-package file changed.
- Files changed (tools, evidence, docs only): tools/bench/scripts/n-level2-accept.mjs (the repair; new env STEP4=item,
  WHEEL=0), evidence/2026-11-19/fix-lvl12/s1-cause.json, evidence/2026-12-04/fix-lvl12/s2-repair.json,
  evidence/2026-12-04/b-repo-b18.json (refreshed by the b18 gate), docs/wip/fix-lvl12.md.
- Not committed on purpose: tools/bench/scripts/fix-lvl12-why.mjs (the S1 diagnostic copy, untracked in the work
  copy); delete it or keep it outside the repository.
- Deploy order: nothing to deploy to the site; merge the branch so deploy/live-checks.sh runs the repaired probe
  (its line in live-checks.sh is unchanged).
- Live checks after the merge, against live: n-level2-accept (expect 3 of 3 PASS; step 4 now records buildMs,
  buildDone and the wheel turns), n-save-dialog, p-save-msg-accept (its http mode needs the site's API; a local static
  server fails it with 'No connection to the site' on car 12 as well).
- If live step 4 still fails: read buildMs/buildDone and `wheel` in its JSON before suspecting the page.

## Review

Independent check of head e8eb23b3 (2026-12-04), by own runs, local release build on port 7920 (render=off, 1536x730
x1.25). `git diff --quiet 7655a74c e8eb23b3 -- apps packages scripts pnpm-lock.yaml` holds, so one build stands for both.
Verdict: SHIP.

1. Cause reproduces: 7 runs at once of the 7655a74c probe (with one added record line, temporary copy, deleted): step 4
   FAIL 7 of 7 with the live signature (opened false, via pause item, rowLevel pro); at the Shift+G press the page showed
   "Building the course 67-71 %" (the rebuild after the reload), the fallback item click missed. Alone the old probe
   passes (no build at the press), so it is a race, as claim 2 says. Under the same load the head's probe: 3 of 3 PASS.
   Car 12's page diff (course.ts, play.ts) touches only the change mark, the note and the reminder key filter.
2. Pilot's path by the mouse (head probe STEP4=item): pause, Course level Pro, reload, pause, the wheel brings the
   pause item into view (top 1220, 1020, 820), a click opens the dialog with Pro pressed, Beginner, Cancel: row Beginner. PASS.
3. `SITE=http://localhost:7920 LIVE_ONLY=n-level2-accept,n-save-dialog bash deploy/live-checks.sh` 3 rounds: both PASS
   3 of 3. p-save-msg-accept dist mode (`PORT=7921 API_PORT=7922 ... dist eb5f51dc <out.json>`): PASS 8 of 8 steps.
   Claim 4's command lacks the out.json argument (exits 2 with usage); the remaining parts of the claim hold.
4. Negative control STEP4=item WHEEL=0 on the 7655a74c page: step 4 FAIL, itemPressed false, the live signature.
5. gates.py typecheck,vitest,architecture,i18n,b18,leaks: exit 0. a6-reference.test.ts: PASS (hash holds).
Not checked: live (off limits); the step-4 build wait was not met by a build in the head's runs here either
(buildMs 3-4): its value rests on the reproduced race and its plain logic.

## Cost notes

- S1: the most replies went to telling the live race from the off-screen click (two live runs, one wasted on a step-1
  build that never ended); a timeline and the item's rect in the probe's own JSON from the start would have named both in
  one local run.
- S2: two runs (about 20 min) were lost to a 480 s wait for a course that a reload did not build. Waiting while the
  progress box shows, not for a track, should have been the first form. p-save-msg-accept needs its dist mode and
  Python 3.11 on PATH (Python312 has no python.exe); node 22 for the release build (node 20 lacks util.styleText).
- S3: four replies; only the b18 gate on the status file ran (git bash has no python: call py or the 3.11 path).
- Review: the most replies went to reproducing the race (the old probe passes alone; 7 runs at once with one record line at the press named it); the probe recording the build box at the press from the start would have saved two runs.
