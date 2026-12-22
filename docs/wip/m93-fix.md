# Lane m93-fix (train 7): the faults of the pilot paths that no other lane covers

The list is docs/wip/m93-findings.md of lane m93-paths. Start of this lane: 0a8e4693 (m92-gen with m92-type). No browser starts on
the owner's computer: every page run below is a run of `.github/workflows/pages.yml` on GitHub's machines (5 runs at most).

## Status

- [x] S1
  - [x] the covered faults replayed on the start's build (run 1, 51047593382): the table below
  - [x] M3, M4, M6 repaired, unit tests `tools/bench/test/m93-fix.test.ts`; negative control on 0a8e4693: NEG OK, 10 of 11 fail
  - [x] run 2 (51049507833): `tools/bench/scripts/m93-fix-accept.mjs` on the head, M3 and M4 3 runs PASS; on the start every case FAILS;
    replays on the head: M3, B3, B4 0 of 2
  - [x] run 3 (51050721715): M6 on the head 3 runs PASS (60 steps), on the start FAIL, after the pause menu's keys were repaired
- [x] S2 (runs 4 and 5 of 5: 51054442023, 51061173862)
  - [x] the list read again: nothing new since S1; NONE in Covers and major: M7, M8 with M8b. All three are repaired here
  - [x] N1 to N4, M7, M8, M8b repaired; unit tests `tools/bench/test/m93-fix-s2.test.ts`; negative control on 8c0577a2: NEG OK
  - [x] the page check has their cases (n1, n2, n3 with n4, m7, m7p, m8), 3 runs PASS on 356c7e68; every case FAILS on the start
  - [x] all cases of S1 again on 356c7e68, 3 runs PASS; the read-only variant by an address PASS
  - [x] the gates: see Claims 10

### S1: the covered faults on the start's build (the walker's own paths, 2 walks each)

| Fault | Came again | Steps done | Verdict |
|---|---|---|---|
| B1 page stands while a course is made | 0 of 2 | 6 of 8 | gone |
| B2 'finding the free space' without an end | 0 of 2 | 4 of 4 | gone |
| B3 letters lost in the form over the editor | 0 of 2; run 2: 0 of 2 | run 2: 6 of 6, the editor open | gone |
| B4 the form over the test flight cannot be closed | 0 of 2; run 2: 0 of 2 | run 2: 8 of 10, the editor open | gone as far as walked; m92-type's own check presses that cross |
| M2, M2b Escape closes no window | 0 of 2, 0 of 2 | all | gone |
| M5 gaps with room for them refused | 0 of 2 | 2 of 2 | gone |
| M6, M6b hotkeys behind Share | 0 of 2, 0 of 2 | all | not shown by this path; the page check shows it on the start behind the messages and the key list |
| M3 Escape does not stop a making | 2 of 2 | 6 of 6 | still there, repaired here |
| M4 by the walker's path | 0 of 2 | all | not shown by this path; the page check shows on the start that 'to' changes under the pilot's hands |
| N1, N2, N3 | 0 of 2 each; run 2: N3 0 of 2 | run 2: N3 8 of 8 | not shown by these paths; the page check shows all three on the start: S2 |

The editor did not open in run 1: the walker started Chrome with its software WebGPU, which could not copy pictures there. With WebGL
alone (run 2) it opened.

Found on the way, not in the list: with m92-type's rule the pause menu's own keys were dead (P, R, O and the rest, all but Escape),
because the video export's size list in the menu made it a window with a field. Repaired in `app/key-owner.ts`; it is on no live page.

## The place of the rules

- Escape: `apps/fly/src/app/escape.ts`. The header names the whole order; `ESCAPE_ORDER` is the list of what lies over the flight
  without being a window: the making, the box that says why there is no course, the editor's test flight. A feature says with `ctx.escape.add(thing, take)` how its thing goes, and has no Escape listener.
- Hotkeys and windows: `apps/fly/src/app/key-owner.ts` `hotkeysTaken`, read by `app/keys.ts` (`windowOver`). A handler with `own` may
  close the window it opened.

## How a pilot uses it

1. A course is being made: by Shift+G, by Shift+B or Shift+T with no course, or by the box's 'Build with the level's distances'. The
   drone waits where he pressed. One Escape: the line goes, 'Course building cancelled' is said, he flies on. No course and no
   editor come later. The next Shift+B makes a course and the editor opens on it.
   It is the same with the mouse captured by a click in the scene. While the course is made the mouse is free, so the box's Cancel can
   be pressed; after it the mouse is captured again, or the page says to click.
2. In the Generate window he types 15 over 'from' and 30 over 'to'. Nothing changes under his hands; 15 to 30 is kept. When he
   leaves both fields, or presses Build, with a pair that cannot be, the page names what it changed: 'to' is now 40 m: it
   must be at least 'from'.
3. With the messages, the key list, Share or Settings open no hotkey does anything behind the window. Escape closes the window, and
   so does the key that opened it.
4. In the pause menu the keys beside the items work: P goes on with the flight, O opens the settings.

5. He scrolls the report form to its end, on the computer or a phone: the title and the cross stay at the top of the window.
6. No course fits and the box says why. One Escape closes the box. The next Escape opens the pause menu.
7. In the editor he presses Space and flies. Escape brings him back to editing, with no menu. The next Escape leaves the editor. In the
   test flight the pause menu is on key P; the line at the top names key Esc.
8. A message with a cross stands there when that box comes: the message goes under the box (on a phone on its side the box stands
   beside it). Both can be closed. The lap clock is away while the box is up.
9. He presses Space in the editor: the test flight starts at the first press, whatever the motors did before and whatever button of the
   top row he clicked last. The editor always opens on its edit view, also when Shift+B comes right after Space.
10. He makes a course, makes the scene larger with Shift+], and loads the page again: the same gates at the same places of the scan.
    Whoever opens his Share link has the same course.
11. In the top row a second press on a button closes its window. Pause beside any window closes it and opens the pause menu; over the
    editor a line says which keys lead on. A report he began is still there when he opens the form again.

## Claims

1. `npx vitest run tools/bench/test/m93-fix.test.ts`: 11 of 11; on 0a8e4693's sources 10 of 11 fail (neg_control.py: NEG OK), and the
   11th (the pause menu's keys) fails with key-owner.ts and keys.ts of 0a8e4693.
2. `SOFTWARE=1 RUNS=3 node tools/bench/scripts/m93-fix-accept.mjs <dist> <out.json>` on GitHub's machines, a machine a case: m3b, m3t, m3g,
   m4 on 6669ade1 and m6 on 48ae6264, 3 runs each, all PASS (`evidence/2026-12-22/m93-fix/head-*.json`).
3. The same script on the start's build fails in every case (`start-m3.json`, `start-m4-m6.json`, `start-m6.json`): after Escape the
   pause menu opened, the course came and the editor opened by itself.
4. The walker's own paths on S1's head: M3, B3, B4 0 of 2 each (run 2, job head-walk).
5. The flight physics is unchanged: `tools/bench/test/a6-reference.test.ts` passes. The architecture rules are ok, the four languages
   have the same keys.
6. The unit tests that import a changed file (`vitest --changed 0a8e4693`, without fix-gen4-here): 113 files; 3 tests failed. Two read
   the build handler's source text and follow it now; the third (app-dji-rc2, a timing test) passes alone, 15 of 15.

7. S2 unit tests: `npx vitest run tools/bench/test/m93-fix-s2.test.ts`; they fail with the changed files of 8c0577a2 (NEG OK).
8. S2 page check on 356c7e68, 3 runs each, all PASS: n1, n2, n3 with n4, m7, m7p, m8 and S1's m3b, m3t, m3g, m4, m6
   (`evidence/2026-12-22/m93-fix/s2-head-*.json`, 240 steps). On the start (`s2-start-*.json`) every one of the S2 cases fails: the cross of the
   form at y = -189; the pause menu over the box and over the test flight; the box over the message; Space after Sound does nothing;
   the editor opens in flight; the reloaded and the shared course 2.7 m off.
9. The walker's own paths on 356c7e68: N1, N2, N3, M3, M7, M8, M8b 0 of 2 each; on the start M8 and M8b 2 of 2 (`s2-walks.json`).
10. The gates of S2 by gates.py: typecheck, api-unittest, architecture, i18n and b18, exit 0. vitest ran beside it without one file:
    585 files, 6727 tests passed, none failed; the file `fix-gen4-here.test.ts` ran alone: 12 of 12 passed, 19 minutes.

## Not verified

- No person, phone or real controller took part. The machines have no graphics card, so the scan was not drawn (`?render=off`).
- m3g plays the generator's refusal to the page in place of the worker's answer: today's generator seldom refuses distances.
- N1, N2, N3 and M7 by the walker's paths prove little: they do not come again on the start either (N2 and M7 were walked there: 0 of
  2). For these the page check is the proof, it fails on the start.
- M7: a controller whose arm is a button that stays pressed, or a touch arm button, was not tried. Lane m92-start stops a controller's motors.
- M8: a part added with 'Add here' after a change of the size makes a course no address can name. The address then names no course: Share
  sends the course itself, but after a reload it is gone unless it was saved. A room's host who changed the size after the making still
  sends his guests the recipe (`rooms/race.ts` courseFor), so they may get another course. Old links that were made after a change
  of the size stay as they are.
- The live site was not visited. The read-only variant ran against an address on the test machine only.
- B1's path did 6 of 8 steps: the refusal box it pressed no longer comes. B4's path did 8 of 10.
- Fly by Sound: a making there is ended by Escape too and the line is spoken; no page run went there.
- gates.py did not run vitest as its one command: the suite and `fix-gen4-here.test.ts` ran as two commands on the same code (Claims 10).

## For the lead

- The live check to add after the release (read only, nothing is stored):
  `RUNS=1 node tools/bench/scripts/m93-fix-accept.mjs https://gsfpv.flyreelstudio.eu <out.json>`; all cases must PASS.
- What the pilot now sees, one line a finding:
  - M3 Escape ends the making of a course, whatever started it.
  - M4 the distances he types are kept; a changed one is named.
  - M6 no key acts behind an open window.
  - M7 one Space flies the course in the editor.
  - M8, M8b his course stays the same after a change of the scene's size, after a reload and behind Share's link.
  - N1 the cross of a long window is always in sight.
  - N2 Escape closes the box of no course.
  - N3 Escape leads from the test flight back to the editor.
  - N4 the box and a message do not lie over each other.
- Deploy: the page only; no API file, no nginx, no sound package. The address has a new part `laid=` (`apps/fly/src/course/link.ts`).
- Merge with m92-start: both touch `course.ts` openEdit. Its `waitAtStart` replaces the two `os.respawn` lines; keep this lane's
  `stopKeyboardArm()` before `hook.editPress = 'opened'`, it also stops motors that were only being started.
- B5 (the dead editor) showed once in the walker's N2 path on this head; it is m92-start's repair, not in this branch.
- Tests that follow the new code: `walls-first.test.ts` (the build's new argument), `int4-top-row.test.ts` (its page has addEventListener).

- Merge note: m92-type alone switches off the pause menu's keys (above). If m92-type ships without this lane, take the one line of
  `app/key-owner.ts` `FIELD_IN_WINDOW` with it.
- Shift+B and Shift+T with no course now hold the drone while the course is made, as the Generate window's Build does.
- `tools/bench/test/m92-type.test.ts` lists the new listener `app/escape.ts`; `m90-gaps-dialog.test.ts`, `int4-car11-seams.test.ts` and
  `int4-seams.test.ts` follow the new line and the build's new argument (the text `course.gen.gapsFixed` is replaced by five
  `course.gen.gapsNow.*`).
- Branches on GitHub: lane/m93-fix, lane/ctl-m93-fix (the start with the walker; work copy U:/dev/gsfpv-m93-fix-ctl).

## Review

Independent check of ea1914bc, 2026-12-22: HOLD, one major. Full text: U:/Temp/gsfpv-train4/reviews/m93-fix.md. Runs 51090074826 and 51093920087;
the probe is on branch lane/ctl-m93-fix-review (`tools/bench/scripts/r-m93-fix.mjs`).

- MAJOR: with the mouse captured by a click in the scene, one Escape does not end a making started by Shift+B or Shift+T: Chrome keeps that
  Escape, the mouse is freed and the making goes on; the second Escape ends it. `app/builtin/play.ts:162` does not let the mouse go for the
  hold 'course' of `makeHere`. Seen only with keys of the system in a visible Chrome (job own-lock): Playwright's keys go past the browser.
- minor, on the start too: Pause in the top row over the editor does nothing (`app/menu.ts:68`).
- minor: the typecheck log was older than the last code commit; run again on the head, exit 0.
- Holds: M3 with the mouse free, M4, one Escape one thing over every window walked, the keys behind windows, the acceptance 2 of 2 on
  the head and FAIL in all 12 cases on the start, the gates, the a6 hash, the gitlink.

## Fix after review

- [x] findings 1 and 2 repaired, unit tests `tools/bench/test/m93-fix-lock.test.ts` (10; NEG OK on 9c48a53d) (9a6ba5a8, 089b387e)
- [x] the page check: k cases with the system's own keys (`tools/bench/scripts/m93-fix-keys.mjs`), t cases of the top row, both run by
  `m93-fix-accept.mjs` (7719c77e, f3f48cf9, 0665827b)
- [x] cloud runs, 4 of 5 used: 51106074701 and 51108438180 (finding out), 51109591853 and 51114495847 (the proof)
- [x] the gates; this section

### What was wrong and what holds now

- Chrome keeps the Escape that frees a captured mouse. The page now takes that loss of the mouse as the press it was
  (`app/escape.ts` lockLost), so Escape goes through the one order with a captured mouse as with a free one.
- A making, and a scene being loaded, let the mouse go at their start (`app/builtin/play.ts` CURSOR_PAUSES): their Cancel can be pressed.
- The mouse is asked for again when the Escape has come up (`afterPress`). On 9c48a53d it was asked for while the key was down, and
  the same press then closed a window AND opened the pause menu.
- Alt+Tab or another window is no Escape: the page has no focus then. The flight waits in the pause menu, as before, and a making goes on.
- When the course stands Chrome gives the mouse back without a click only shortly after the pilot's last key (seen: yes after 1 to 3 s, no after 16 s). Later it
  refuses, and the page says so as always: 'Click to fly' on the ground, the pill in the air.
- An Escape held down is one press; it opened and closed the pause menu as long as it was held.

### One press of the system's Escape, by place

Each row was tried with xdotool in a visible Chrome with the mouse captured first; "after" 3 times, "before" (9c48a53d) at least once.

| Where | Before | After | Case |
|---|---|---|---|
| Flight | pause menu | the same | kfly |
| Flight, Escape held 1.4 s | the menu opened and closed again and again | pause menu | kfly |
| Flight in full screen | pause menu | the same | kfly |
| A making by Shift+T, Shift+B | only the mouse was freed, the course came | the making ends, he flies on | kmaket, kmakeb |
| A making by the window of Shift+G | the making ended AND the pause menu opened | the making ends, he flies on | kmakeg |
| A link's course being made while he flies | pause menu, the making went on | the making ends, he flies on | klink |
| Windows by key: Shift+G, B, O, L, Shift+J, 9, K | often the window closed AND the pause menu opened | the window closes | kwin |
| Pause menu by key P | closes | the same | kwin |
| The box of no course | closes | the same | kbox |
| The editor's test flight, then the editor | back to editing, then out of the editor | the same | kedit |
| Another scan being loaded (Shift+N) | the mouse was captured under the card, its Cancel out of reach | the load ends, the list of scans opens, as after Cancel | kload |
| In a room; the panel of the room | pause menu; the panel closed AND the pause menu opened | pause menu; the panel closes | kroom |
| A race's countdown | none in the release: `rooms/race.ts` RACE_ON is false | the same | - |
| Key F | full screen, no window; the mouse stays usable | the same | kfly |

### The top row (`app/top-press.ts`, one rule)

- A second press on Share, Settings, Feedback, Messages or Pause closes its own window.
- Beside another window the button closes that one and opens its own. The report form alone opens over the others.
- Pause beside a window closes it and opens the pause menu. Over the editor one line says there is no flight to pause and names keys
  Space and Esc.
- What was written in the report form is kept when the form goes, by any way, and is there when it opens again (until the page is
  left; the consent of the cooperation form is asked anew). Before, the cross, Escape and the gear threw it away.

### Claims

1. `node tools/bench/scripts/m93-fix-accept.mjs <dist> <out.json> <k cases>` under `xvfb-run` with openbox (kroom with `npx tsx`): 12 cases
   on the head, 3 runs each, 249 steps, all PASS (`evidence/2026-12-22/m93-fix/r-head-k1..k4.json`, `r-head-kroom.json`).
2. The same on 9c48a53d (`r-start-k1.json`, `r-start-k2.json`, `r-start-kroom.json`): kfly, kmaket, kmakeb, kmakeg, kstand, klink, kwin, kload and
   kroom FAIL. kaway, kedit and kbox pass there too: they held before and are here so that they stay.
3. t1, t2, t3: 3 runs, 90 steps, all PASS (`r-head-top.json`); on 9c48a53d 16 of 30 steps FAIL, some in each case (`r-start-top.json`).
4. The review's own probe, job own-lock: PASS, 15 of 15, on two machines (`r-own-lock-1.json`, `r-own-lock-2.json`).
5. The old cases m3b, m3t, m3g, m4, m6, n1, n2, n3, m7, m7p, m8: PASS once, 80 steps (`r-head-old1.json`, `r-head-old2.json`).
6. Gates by gates.py: typecheck, vitest, architecture, i18n, b18 PASS. After vitest only the page check and this file changed; the 16
   test files that read scripts ran again: 137 of 137.
7. Older claims that rest on Playwright's keys, which go to the page past the browser: 2, 3, 4, 8 and 9 of `## Claims`. They are true for a
   free mouse only. For a captured one claims 1 and 4 here are the proof.

### Not verified

- No person, phone or real controller took part. The captured mouse was tried in Chrome on Linux only: not on Windows, not in Edge,
  Firefox or Safari. Safari may send the key too; that is covered by a unit test only.
- Fly by Sound: with a captured mouse Escape now does there what it does with a free one (in a lesson the lesson menu, before it the
  pause menu). Read from the code, not walked.
- The controller's pilot: the capture belongs to the game keys alone (`gameOn`). Read from the code, no page run with a controller.
- The pill in the air after a making: the drone stood on the ground in these runs, so the line on the ground was seen.
- The case krace in `r-start-k2.json` is an earlier form of the check: it looked for a race, which the release does not offer.
- Run 51109591853 was cancelled by this lane when all but own-lock had ended: that machine hung before the probe printed a line. It
  ran again in 51114495847.

### For the lead

- Deploy: the page only. New text `top.pause.editing` in the four languages.
- Merge: `app/builtin/settings.ts` makeRoom moved to `app/top-press.ts` closeWindows; `MouseLook` itself is unchanged.
- Live check after the release, read only: `RUNS=1 node tools/bench/scripts/m93-fix-accept.mjs https://gsfpv.flyreelstudio.eu <out.json> t1,t2,t3`.
  The k cases need a dist folder or an address and an X display; kroom needs the dist folder.

## Review of the repair

Independent check of c689e853, 2026-12-22: SHIP, no blocker, no major. Full text: U:/Temp/gsfpv-train4/reviews/m93-fix.md. Runs 51117263817,
51118899415, 51119305463 and 51120624494; the probe is on branch lane/ctl-m93-fix-review (`tools/bench/scripts/r2-m93-fix.mjs`).

- Holds: with the mouse captured one Escape ends a making begun in any of five ways, and closes one window; he flies on with keys and mouse;
  Alt+Tab, the test flight, a simulated controller: 114 of 114 steps of its own. The acceptance: head 386 of 386, the start fails.
- minor: `app/escape.ts:87` and `:95`: a keyup of Escape lost to another window keeps the page from asking for the mouse until the next Escape;
  a click still captures it. Read from the code.
- minor, older: in flight the Settings window covers the gear, so its second press cannot be made there.
- minor, older: a page exception in the engine's addComponent, seen once; the full screen button did not hear the mouse in flight (key F works).

## Cost notes

- S1: most replies went to reading course.ts, 2800 lines in one function; the replays cost one command and no wait.
  Cheaper: read app/key-owner.ts, app/escape.ts and the `presses` lines first; start Chrome there with WebGL only.
- S2: the reading of the code took most of it, and four waits of 10 minutes for vitest. Cheaper: always `--exclude '**/fix-gen4-here.test.ts'`
  with `--reporter=verbose`, and run the tests that read source text (walls-first, int4-*) in the stage that changes course.ts.
- Review: two cloud runs; the first counted the walls box, which is always on the page, as a window. Cheaper: print the windows of an idle
  page before the first case, and test Escape with keys of the system from the start.
- Fix after review: four cloud runs, two of them to learn how Chrome gives a captured mouse back. Cheaper: put a log of the captures
  asked for and refused into the page from the first run, and give the setup of a machine (apt-get) a time limit.
- Review of the repair: four cloud runs, two of them for clicks of its own probe that missed a moving top row. Cheaper: read back what each
  click of the system hit from the first run, and give the top row its own job a button.
