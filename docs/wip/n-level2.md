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
- [ ] S3 GENERATE IN THE EDITOR (only what reproduced) and the progress card clear of the 'Walls 40 cm' chip at 768x365 x2
- [ ] S4 THE EDITOR BY ROUTE (only what reproduced): warn.ts sharp-turn by level; Add on the route; first Add in free air
- [ ] S5 THE ACCEPTANCE BY MOUSE (n-level2-accept.mjs, local build PASS, live FAIL on the pause switch), gen-quality, gates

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
| a2 Generate in the editor: the old gates stay | YES, 2 of 2 | a-generate-progress oldGatesGoneMs null (old ids in the editor 1.5 s after Build; the new course came 15 s later) | S3 |
| b a gate added on a leg is red | no on a leg: CLOSED for the leg | b-add-on-leg run 2: leg 3, after 3, problems [], warn null (run 1 clicked a handle of the selected gate: 'Turned', no add, a probe fault, repaired) | none for the leg; see c |
| c the first click in an empty course adds nothing | YES, 1 of 2; the other run added a RED gate | c-first-click-empty run 1: gates 0, said 'Click the place for the new gate'; run 2: gates 1, problems leg-wall, gate-wall, gate-direction ('The new gate is red') | S4 |
| d a gate stood tilted in the air | no: CLOSED | d-level-on-leg and d-level-first tilt 0 deg in every placement; every facing of add-place.ts and course-line.ts is a turn about the vertical only (facingFrom, courseFacing, yawFacing) | none |

## What the owner does

(written in S5)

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
   course's title and, for a g2/g3 or route course, its OWN level (`chipLevel`), e.g. "Course 4242 · Pro"; a hand-built or
   g1 course: the title alone. hook.clockText stays the clock's words alone (CourseHud.clockText).
5. S2 table (level-places.test.ts, on cityFromAbove): a Pro link opened by a fresh profile (Beginner) lays the same gates as
   the maker's, in Pro's range, chip Pro; the old link g2.38.pc.27.3.-27 lays its base gates (snapshot; packages/tracks,
   course/link.ts and rooms/ equal the base's: `git diff d1f3525d -- ...` empty); a room's Beginner guest lays the host's Pro
   gates. Proof: 15 passed with level-switch.test.ts; neg_control --ref d1f3525d (7 files) NEG OK; --ref 673e60fa (dialog +
   locales only, the S1 switch kept) NEG OK; the 9 test files that touch the dialog, the HUD or clockText: 77 passed;
   `pnpm --filter ./apps/fly typecheck` exit 0.

## Not verified

- No person, phone or real controller took part in any check of this lane.

## For the lead

- Dropped: the old plan's 'first-minute question' (decided 2026-11-29: the first visit is the tutorial of cars 4 and 5; a
  fresh profile is Beginner by default, one press changes it).

## Cost notes

- S2: the fake DOM has no descendant selectors and the dialog repaints on a press (re-query); Git Bash's node is 20: vitest
  needs C:/Users/andri/node-v22 first on PATH, neg_control needs npx.cmd by full path. A stray `cat` on stdin cost 3 replies.
- S1: the most replies went to the defect probe (the editor's leg had to be projected by a calibration click; the first run
  clicked a gizmo handle) and to the sound package pin (its remote copy lacked the commit; fetched from GitHub). Cheaper:
  a page hook that projects a flown point to the screen, and lane copies made with the pin present.

