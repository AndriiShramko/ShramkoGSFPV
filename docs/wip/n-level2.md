# n-level2: the three-way level switch outside the dialog, and the editor's Generate and Add

Lane n-level2 of train 5 (car 11). Work copy C:/dev/gsfpv-t7-n-level, branch n-level2 (branch n-level left as it was).
Base (the OLD of every diff and negative control): origin/main d1f3525dc535befc85883b353a576d0525ea8726 (int4 car 10 S3
done; holds n-route2: `git merge-base --is-ancestor n-route2 origin/main` exit 0). Temp U:/Temp/gsfpv-train4/n-level2,
ports 7840-7859. The sound package pin 9ac7876d was fetched from its public repository (the copy's submodule remote, the
t7-base copy, does not hold it); nothing in it was changed.

## Status

- [x] S1 THE BASE AND THE SWITCH: branch, the two readings, the table of the four editor defects, the component
      (course/level-switch.ts) and the pause menu's Course part (a press rebuilds at that level from the pilot's place, one
      confirm line when a time exists; kept across a reload); tests with a negative control (3fa47b22, this commit)
- [x] S2 THE OTHER PLACES: the dialog's level control is the component (one value with the setting, both ways); one locale
      key per level (set.course.level.opt.*, the dialog's course.gen.level.* removed); the chip in the lap block; the links and
      rooms table (tools/bench/test/level-places.test.ts); NEG OK twice (this commit)
- [x] S3 GENERATE IN THE EDITOR: the old gates go at once on Build (Add here keeps them; Cancel or a failure puts the old
      course back), the progress box counts over the emptied editor; the progress card under the credit's walls chip at
      768x365 x2 (bb650a4d, this commit)
- [x] S4 THE EDITOR BY ROUTE: warn.ts sharp-turn and leg-wall by the route at the course's level; Add on a route course's
      leg puts the gate on the route along its tangent; the first Add of an empty course in free air in front of the eye
      with its start; level-add.test.ts 7 passed, NEG OK on d1f3525d; the defects probe on a release build of 87f6e7b3: 5/5
      PASS (cea19746, 87f6e7b3, this commit)
- [x] S5 THE ACCEPTANCE BY MOUSE: n-level2-accept.mjs on a release build of 152d2379 10/10 PASS, live 5/5 FAIL on the
      page steps (ef67ccda, 71e6334e); status parts (4d732efb); B18 repaired (8d327872); then, in this run:
      1. DONE: the Add test off the page thread. editor3-check failed since S4 cea19746 (addHolds ran wallsCheck on the
         page, up to 25 a click). Now add-place.ts gives placeCandidates (the places in the order tried) and pickPlacement
         (placeFor = pickPlacement of placeCandidates); course.ts whenPlaced filters them by placeWarnings on the page and
         sends the tries in ONE 'holds' message to the check worker (check-core.ts addClear, CheckQueue.holds), takes the
         index it answers, says 'Placing the gate...' meanwhile (course.edit.placing, four locales), drops a click whose
         course changed. level-add-worker.test.ts 5 passed, NEG OK on d1f3525d; `npx vitest run --changed d1f3525d`
         68 files, 748 passed (editor3-check, level-add, editor3-g2, int4-add-eye, editor3-flying among them).
      2. DONE: release build of 2ec814d3 (sha256 0d15c148...), n-level2-accept.mjs 10/10 PASS (Pro laid g3.og2unt, 14
         gates, path pro 180 deg, 2 sharp turns; chip 'Course og2unt - Pro'; b: leg 5, problems [], warn null; c: gate 1
         at the first click, problems [], warn null; evidence accept-s5.json, accept-s5-editor.json); dist removed.
      3. DONE: gates on d3e2a6aa: typecheck, architecture, i18n, catalog, b18 PASS; vitest and leaks first FAILED on the
         shell (no `python` on PATH: rooms tests spawn it, leaks runs it), rerun with Python311 on PATH: PASS (85 s; it holds
         a6-reference). Logs U:/Temp/gsfpv-gates-20261203-183050 and -183301.
      4. gen-quality quick: FAIL 6 breaks, all '887f27aa refusal' (this ISO week's rotating scan Tunis; every Add here
         case, three levels by two spreads: 0 gates, no-join, fit null). The BASE breaks the same: `npx tsx src/gen-quality.ts
         --set quick --versions ref:d1f3525d --scans 887f27aa --no-ledger --temp U:/Temp/gsfpv-train4/n-level2 --out
         U:/Temp/gsfpv-train4/n-level2/gq-base` -> 'GEN-QUALITY quick FAIL: ref:d1f3525d breaks 6 {"887f27aa refusal":6}'.
         gen-quality reads packages/tracks, collision, sim-core and tools/bench/src only; `git diff d1f3525d HEAD` of those
         is empty. Not this lane's (the generator is not this lane's); not softened; named under For the lead.
      The tree is clean, dist removed.

### The readings (S1)

- docs/wip/n-route2.md 'For the lead': course.level is the one value (the dialog's Difficulty); a shown generated course
  keeps its own level (courseLevelOf), so the switch must LAY a new course, not redraw. Links g3.<seed>.<level><spread>.<anchor>.m2.
- docs/course-levels.md: beginner 11-13 gates (35 deg), medium 8-12 (90 deg), pro 12-20 (180 deg, at least 2 of 120 or
  more); measured pro 12-16, 180 deg. Pro's range for the acceptance: 12-20 gates a closed lap, 8-12 an open course.
- Where the old plan (t7-plan section 5) differs: the pause menu has no visible sections (app/menu.ts draws a flat list
  plus whole-width rows, `PauseMenu.addRow`); the 'Course part' is such a row at the top. The progress line of the
  editor's Generate is now gen4b's box (course/progress-box.ts, `.gen-box`), not COURSE_LINE.

### The four editor defects on the base (S1)

Probe: `QUERY='&render=off' node tools/bench/scripts/n-level2-defects.mjs http://localhost:7840/en 70b50d42 1536x730 1.25
<out>` against a release build of the base (3fa47b22 = d1f3525d plus this status file), two runs (U:/Temp/gsfpv-train4/
n-level2/defects-base.json, defects-base2.json). A step PASS means the defect does NOT reproduce.

| defect (2026-11-20) | reproduces on the base | the probe's line | stage |
|---|---|---|---|
| a1 Generate in the editor: no progress about 10 s | no: CLOSED | a-generate-progress boxMs 5 and 4 (gen4b's box, 'Course: finding the best scanned part. Step 1 of 3') | none |
| a2 Generate in the editor: the old gates stay | YES, 2 of 2 | a-generate-progress oldGatesGoneMs null (old ids in the editor 1.5 s after Build; the new course came 15 s later) | S3: REPAIRED, head bb650a4d: oldGatesGoneMs 2, boxMs 2, the editor back on 12 new gates after 17 s |
| b a gate added on a leg is red | S1: no on a leg; S3 run on the head (add-place.ts unchanged): YES (leg 2: leg-wall x2, gate-wall, gate-direction) | b-add-on-leg run 2: leg 3, after 3, problems [], warn null (run 1 clicked a handle of the selected gate: 'Turned', no add, a probe fault, repaired) | S4: REPAIRED, head 87f6e7b3: leg 8, after 8, problems [], warn null, tilt 0 |
| c the first click in an empty course adds nothing | YES, 1 of 2; the other run added a RED gate (S3 head run: a RED gate again) | c-first-click-empty run 1: gates 0, said 'Click the place for the new gate'; run 2: gates 1, problems leg-wall, gate-wall, gate-direction ('The new gate is red') | S4: REPAIRED, head 87f6e7b3: gates 1 at the first click, problems [], warn null, tilt 0 (the probe's c now also asks for no problem) |
| d a gate stood tilted in the air | no: CLOSED | d-level-on-leg and d-level-first tilt 0 deg in every placement; every facing of add-place.ts and course-line.ts is a turn about the vertical only (facingFrom, courseFacing, yawFacing) | none |

## What the owner does

1. In flight, key Esc: the pause menu. Its row "Course level" shows Beginner, Intermediate, Pro; press Pro (with a lap time
   shown, one line asks first: press Build). The menu closes and a new Pro course is laid where the drone is.
2. The lap block's first line names the course and its level, e.g. "Course ... - Pro". A reload keeps Pro.
3. Key Shift+G: the Generate window shows the same switch on Pro; a press on Beginner there is the pause menu's level too.
4. Key Shift+B, Course > Generate a new course: the old gates go at once and the progress box counts until the new course
   stands. Add, a click on a leg you see: a gate on the light path, not red. New empty course, Add, a click into open air: gate 1.

## Claims

1. One level switch exists (apps/fly/src/course/level-switch.ts): Beginner, Intermediate, Pro, `data-testid=course-level`,
   buttons `data-level`; the pause menu's Course row (a whole-width row at the menu's top, `data-testid=course-level-row`)
   holds it; a press sets course.level and lays a new course at that level from the pilot's place (courseAsk compact, as
   the dialog's Here); with a lap time shown, one confirm line first (Keep / Build); course.level survives a reload.
   Proof: `npx vitest run tools/bench/test/level-switch.test.ts` 5 passed; neg_control.py --ref d1f3525d --files
   level-switch.ts + the four locale files: NEG OK. `pnpm --filter ./apps/fly typecheck` exit 0.
2. The label of the code key `medium` is Intermediate (en), Intermedio (es); ru stays Sredni, pl Sredni (same test).
3. S2: every place names a level from ONE key, the setting's option `set.course.level.opt.<level>` (Settings, the pause row,
   the dialog, the chip); the dialog's own copies `course.gen.level.*` are gone in the four locales. The dialog's level
   control is `levelSwitch` (data-testid course-level, data-level buttons, actions gen-level-* kept), preset to course.level;
   a press there writes course.level, the value the pause row reads when the menu opens.
4. S2: the course chip (`data-testid=course-chip`, data-level) is the first line of the lap block (course/hud.ts): the
   course's title and, for a g2/g3 or route course, its OWN level (`chipLevel`), e.g. "Course 4242 - Pro (a middle dot on the page)"; a hand-built or
   g1 course: the title alone. hook.clockText stays the clock's words alone (CourseHud.clockText).
5. S2 table (level-places.test.ts, on cityFromAbove): a Pro link opened by a fresh profile (Beginner) lays the same gates as
   the maker's, in Pro's range, chip Pro; the old link g2.38.pc.27.3.-27 lays its base gates (snapshot; packages/tracks,
   course/link.ts and rooms/ equal the base's: `git diff d1f3525d -- ...` empty); a room's Beginner guest lays the host's Pro
   gates. Proof: 15 passed with level-switch.test.ts; neg_control --ref d1f3525d (7 files) NEG OK; --ref 673e60fa (dialog +
   locales only, the S1 switch kept) NEG OK; the 9 test files that touch the dialog, the HUD or clockText: 77 passed;
   `pnpm --filter ./apps/fly typecheck` exit 0.

6. S3: Build from the editor's Generate empties the editor at once (the same course with no gate; course/editor/
   regen-wait.ts) while gen4b's progress box counts; the new course reopens the editor; Cancel or a failed build puts the
   old course back as it was; Add here keeps the gates. Proof: `npx vitest run tools/bench/test/level-regen.test.ts` 4
   passed (a fake clock: the box counts up 0..12 s, the old gates gone at t 0); neg_control --ref d1f3525d NEG OK; the
   probe `QUERY='&render=off' node tools/bench/scripts/n-level2-defects.mjs http://localhost:7840/en 70b50d42 1536x730
   1.25 <out>` on a release build of bb650a4d: a-generate-progress PASS, oldGatesGoneMs 2, boxMs 2
   (evidence/2026-11-19/n-level2/defects-s3.json).
7. S3: the progress card never lies over the credit's walls chip: ui/top-row.ts writes --gen-top (clearTop: under every
   box the centred card would meet), fly.css .gen-box reads it. Probe line, `QUERY='&render=off' node tools/bench/scripts/
   n-level2-card.mjs <address>/en 70b50d42 768x365 2 <out>`: head card t 113..238, chip 'Walls 10 cm' b 105, overPx 0,
   PASS; live (the negative control) card t 90, chip b 105, overPx 15, FAIL (evidence/2026-11-19/n-level2/card-*.json).

8. S4: on a route course (isRouteCourse) a click on a leg puts the gate ON the route between its gates (the curve the light
   path draws and the check accepts the course by; the click may hit the ribbon drawn under it), after the leg's first
   gate, upright, turned along the route's tangent there (add-place.ts placeOnRoute). Of the places along the leg (2 m from
   its gates), the nearest to the click that the page accepts: no warning (placeWarnings) and no problem of the editor's
   check on the new gates, their legs and the next gate's way in (course.ts addHolds: wallsCheck on the few gates around
   the place, laps 1, never the whole course). A straight (non-route) course keeps the edit4c placement.
9. S4: the first click in an empty course puts gate 1 on the click's ray in free air (from the wall hit less 1.5 m, at most
   12 m, toward the eye down to 2 m, the first place the page accepts), upright, facing away from the eye, and moves the
   course's start 3 m before it on that line (add-place.ts placeFirst; course.ts withStart). A ready piece: the same
   placeFor, its first gate so placed, all its gates checked by addHolds.
10. S4: warn.ts on a route course judges the legs into the moved gate and into the next one by the route at the course's
   level (RouteRule: pathRouteOf's limits, a generated course's own level, else course.level): 'sharp-turn' when the
   route's turn is over the level's largest or its radius under its smallest, 'leg-wall' when the route cannot be pushed
   clear of the scan; a straight course keeps the check's 35 degree rule. Proof: `npx vitest run tools/bench/test/
   level-add.test.ts` 7 passed (a 30 degree off-chord gate: Beginner sharp-turn, Medium and Pro none, the straight rule
   none); neg_control --ref d1f3525d --files add-place.ts warn.ts NEG OK (6 of 7 fail); the editor's placement and warning
   tests (edit4c-place, -pieces, -warn, editor3-flying, editor3-g2, int4-add-eye): 56 passed with it.
11. S4 on the page: `QUERY='&render=off' node tools/bench/scripts/n-level2-defects.mjs http://localhost:7840/en 70b50d42
   1536x730 1.25 <out>` on a release build of 87f6e7b3: a, b, c, d 5/5 PASS (evidence/2026-11-19/n-level2/defects-s4.json);
   the negative control is the S3 head run (61ea71ec, add-place.ts as the base's): b FAIL, c a red gate.

12. S5, the acceptance by mouse: `QUERY='&render=off' node tools/bench/scripts/n-level2-accept.mjs http://localhost:7840/en
   70b50d42 1536x730 1.25 <out>` on a release build of 152d2379 (pointer captured by a click first; every target by
   data-testid or data-action): 10/10 PASS (evidence/2026-11-19/n-level2/accept-head.json and -editor.json): the pause row's
   Pro laid g3.jt9iz.pc.-12.3.-17.m2, 15 gates, request and light path pro, largest turn 180 deg, 2 sharp turns; chip
   data-level pro; a reload keeps Pro; Shift+G shows Pro, Beginner pressed there and the pause row shows Beginner; a fresh
   profile shows no switch before the pause and Beginner in it; the editor's a, b, c, d PASS (Generate: box and old gates
   gone within 1 s).
13. S5, the negative control: the same probe with EDITOR=0 against https://gsfpv.flyreelstudio.eu/en: steps 1 to 5 FAIL (no
   level row in the pause, no switch in the dialog, no chip level; evidence accept-live.json). The editor steps were not run
   live (they lay and edit courses; nothing would be stored, but they are this lane's S1 base runs already).
14. S5: an Add click runs no walls check on the page's thread (lane editor3 E2.1 holds again): add-place.ts placeCandidates
   gives the places in the order S4 tried them, course.ts whenPlaced drops those with a warning (placeWarnings, sweeps on
   the page) and sends the rest in one 'holds' message to the editor's check worker (check-core.ts: addClear is S4's
   filter); the worker answers the index of the first clear one; the page says 'Placing the gate...' (course.edit.placing)
   meanwhile and drops a click whose course changed. Proof: `npx vitest run tools/bench/test/level-add-worker.test.ts`
   5 passed, neg_control --ref d1f3525d (add-place.ts, check-core.ts, course.ts) NEG OK 5 of 5; editor3-check passes;
   n-level2-accept.mjs on a release build of 2ec814d3 10/10 PASS (evidence/2026-11-19/n-level2/accept-s5*.json).

## Not verified

- S5: the editor's key Home (view-mouse.ts frameAll, not this lane's) framed the S5 runs' regenerated course from an eye
  1.3 to 4 m behind a scan surface: every leg in view was hidden, a click hit the wall and the page added by the wall hit
  (a red gate, said so). Two head runs FAILED b and c that way (U:/Temp/gsfpv-train4/n-level2/accept-head.json,
  defects-s5b.json); the probe now clicks only a leg its ray reaches before the scan, in the view the editor opens with
  first. Not a placement fault; Home framing from inside the scan is a finding for the editor's owner.
- S5 (first run of the stage): gen-quality was run without `--temp`, so its out folder and cache went to the default U:/Temp/gsfpv-train4/w1-gentest
  (run-quick-2026-12-03; the first run was stopped at 33 jobs and rerun). It is another lane's temp folder; nothing there
  was deleted. Next runs pass `--temp U:/Temp/gsfpv-train4/n-level2`.
- S5: gen-quality quick exit 0 was NOT reached: 6 breaks '887f27aa refusal', the same on the base (Status S5 item 4).
- S5: a click into a wall 2 to 4 m from the eye in an empty course still gives a red gate (no free air on that ray): said
  in words, not refused.
- S4: the probe's leg click aims at the route's middle point as the hook gives it (every 4th route point); on the short legs
  of the scan's generated lap (about 2 m) route and chord lie close, so b on 70b50d42 does not separate the two placements
  by itself; the pure test does (a corner whose chord passes 2 m off the route).
- S4, S5: the time the worker's holds answer takes per click was not measured (up to 25 small checks of 3 or 4 gates);
  the 'Placing the gate...' line was not seen by a person (the probe reads the result 2.5 to 3.5 s after the click).
- S5: an Add click while a holds answer is pending is not refused; whichever answer comes for an unchanged course applies.
- S4: the first click's 'nothing added' of the base run 1 was not seen again (two head runs added a gate at the first click);
  its cause was not found.

- No person, phone or real controller took part in any check of this lane.
- S3: while the editor waits on a Generate, its emptied course still takes edits (Add, a piece); they are dropped when the
  new course comes. Not blocked; not seen by a person.
- S3: the card probe reads both boxes after a painted frame; read in the same task as the card's insertion (before the
  page's layout step) the old place (t 90) shows; no frame is painted there (the ResizeObserver runs before paint).

## For the lead

- The pilot gets ONE level switch (Beginner, Intermediate, Pro; data-testid course-level, data-level buttons): the pause
  menu's Course level row (a press lays a new course at that level where the drone is; one confirm line when a lap time
  shows), the Generate window's level row (the same value, course.level), the lap block's chip names the course's level.
- Editor defects of 2026-11-20: a1 no progress: CLOSED (did not reproduce); a2 old gates stayed: REPAIRED (S3); b red gate on
  a leg: REPAIRED (S4); c first click adds nothing or red: REPAIRED (S4); d tilted gate: CLOSED (did not reproduce).
- Live checks to add after the deploy (both must PASS): `QUERY='&render=off' EDITOR=0 node tools/bench/scripts/
  n-level2-accept.mjs https://gsfpv.flyreelstudio.eu/en 70b50d42 1536x730 1.25 <out>` and n-level2-card.mjs (Claims 7).
- Outside apps/fly: packages/i18n/locales/fly/course/{en,es,pl,ru}.json only. Outside the owned list in apps/fly: ui/top-row.ts,
  fly.css, course/hud.css, course/hook.ts, editor/regen-wait.ts (new), warn-live.ts, check-core.ts (Add's 'holds' message to
  the check worker), course.ts's Add helpers and read-only hook __gsfpvEditRoute. Deploy: page only.
- Dropped: the old plan's first-minute question (decided 2026-11-29: the first visit is the tutorial of cars 4 and 5).
- Not verified: no person or real controller; the editor's Home frames some courses from behind the scan (Not verified).
- gen-quality quick FAILS on this week's rotating scan 887f27aa: every Add here case refused (no-join), and the base d1f3525d
  fails the same 6 (`--versions ref:d1f3525d --scans 887f27aa`); inputs equal base. A generator break for its owner.

## Cost notes

- S5 (resume): the most replies went to other lanes' source-text tests pinning `const placeAt = (ray: Ray): void` and
  `addLift(ed, flownTransform(), edMargin)` (an async placeAt broke three); `vitest --changed` found them in one run.
  The shell had no `python` (only `py`): two gates failed on that and ran again. Cheaper: keep a pinned signature, put the
  async step behind it; put Python311 on PATH before the gates. Python edit scripts were written by heredoc (the common
  rules ask for the Write tool).

- S5: the most replies went to the editor steps b and c failing on the head (the Home view stood behind the scan; the
  probe's place.hit against the leg's distance showed it in one run) and to the gates finding editor3-check late: S4 should
  have run `npx vitest run --changed d1f3525d`, not a hand list. Cheaper: probes that check the ray; --changed for tests.

- S4: a background server stopped at the default 10 min limit under a running probe (one probe run lost); start servers
  with the longest timeout. The pure tests passed at the first run because the route code was read before writing.

- S3: the most replies went to the card probe reading the instant before the layout step (four runs to see it); reading
  after requestAnimationFrame from the start would have saved three. Printing the layout variables in the probe line helped.

- S2: the fake DOM has no descendant selectors and the dialog repaints on a press (re-query); Git Bash's node is 20: vitest
  needs C:/Users/andri/node-v22 first on PATH, neg_control needs npx.cmd by full path. A stray `cat` on stdin cost 3 replies.
- S1: the most replies went to the defect probe (the editor's leg had to be projected by a calibration click; the first run
  clicked a gizmo handle) and to the sound package pin (its remote copy lacked the commit; fetched from GitHub). Cheaper:
  a page hook that projects a flown point to the screen, and lane copies made with the pin present.
- Review (independent check): the most turns went to the acceptance's lost pause-row click (four probe runs to find it was
  timing, not the pointer lock) and to building the base once for the defects probe. Cheaper: a probe that waits a person's
  moment after every menu opens; the lane's base build kept in its temp folder for the reviewer.

## Review

Verdict: SHIP (independent check, head b750d118 plus this commit; base d1f3525d). Full text U:/Temp/gsfpv-train4/reviews/n-level2.md.
- Re-run: level-switch, level-places, level-add, level-regen, level-add-worker: 31 passed. Own negative controls on
  d1f3525d: level-switch.ts (pause switch) NEG OK; add-place.ts alone (the Add repair) NEG OK, 5 of level-add's tests fail.
- Release build of the head, n-level2-accept.mjs at 1536x730 x1.25: editor a, b, c, d 5/5 PASS; steps 1-4 FAILED once (the
  probe clicked Pro at the instant the pause menu appeared; the press was lost, nothing built). The probe now waits 400 ms
  after the menu opens (as a person would): 5/5 PASS. Cause in the page not found; a person cannot click that fast (DOUBT).
- Own step tools/bench/scripts/n-level2-review-keep.mjs (lap time given through the hook's bestLapMs; no real lap flown):
  Pro pressed, the confirm line shows inside the window, Keep: same track, the switch shows Beginner, again after reopen: PASS.
- Defects probe on a release build of the base: a1 progress box at 5 ms and d tilt 0 (both CLOSED, confirmed); a2 old gates
  stay, b and c FAIL (reproduce, as the lane's table says).
- packages/tracks, sim-core, collision, input, rooms and link.ts equal the base: generator and flight hash untouched.
- DOUBT: the Course level row is the fifth whole-width row of the pause menu (under drone, scene size, video, graphics), not
  at its top as Claim 1 says; visible without scrolling at 1536x730; 844x390 not checked.
- DOUBT: the confirm line comes only for a finished lap time; during the first lap (clock running) a press replaces the
  course at once.

