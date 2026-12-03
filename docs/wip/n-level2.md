# n-level2: the three-way level switch outside the dialog, and the editor's Generate and Add

Lane n-level2 of train 5 (car 11). Work copy C:/dev/gsfpv-t7-n-level, branch n-level2 (branch n-level left as it was).
Base (the OLD of every diff and negative control): origin/main d1f3525dc535befc85883b353a576d0525ea8726 (int4 car 10 S3
done; holds n-route2: `git merge-base --is-ancestor n-route2 origin/main` exit 0). Temp U:/Temp/gsfpv-train4/n-level2,
ports 7840-7859. The sound package pin 9ac7876d was fetched from its public repository (the copy's submodule remote, the
t7-base copy, does not hold it); nothing in it was changed.

## Status

- [ ] S1 THE BASE AND THE SWITCH: branch, the two readings, the table of the four editor defects, the component
      (course/level-switch.ts) and the pause menu's Course part (a press rebuilds at that level from the pilot's place, one
      confirm line when a time exists; kept across a reload); tests with a negative control
- [ ] S2 THE OTHER PLACES: the dialog's level control is the component; the chip shows the level; links and rooms table test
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

## What the owner does

(written in S5)

## Claims

(written per stage)

## Not verified

- No person, phone or real controller took part in any check of this lane.

## For the lead

- Dropped: the old plan's 'first-minute question' (decided 2026-11-29: the first visit is the tutorial of cars 4 and 5; a
  fresh profile is Beginner by default, one press changes it).

## Cost notes

