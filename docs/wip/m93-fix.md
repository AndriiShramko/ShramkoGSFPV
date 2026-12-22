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

## Cost notes

- S1: most replies went to reading course.ts, 2800 lines in one function; the replays cost one command and no wait.
  Cheaper: read app/key-owner.ts, app/escape.ts and the `presses` lines first; start Chrome there with WebGL only.
- S2: the reading of the code took most of it, and four waits of 10 minutes for vitest. Cheaper: always `--exclude '**/fix-gen4-here.test.ts'`
  with `--reporter=verbose`, and run the tests that read source text (walls-first, int4-*) in the stage that changes course.ts.
