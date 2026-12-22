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
- [ ] S2, left (3 of the 5 runs are used; one run holds the head's jobs and the start's, `jobs-b.py` in the lane's Temp folder does it):
  - read docs/wip/m93-findings.md of m93-paths again: findings new since 2026-12-22 12:30 with NONE in Covers and blocker or major.
    M7 (Space in the editor stops the motors first) and M8, M8b (a course is another one after a size change) say NONE already
  - N1 the form's cross in sight when it is scrolled (1536x730, 390x844); by the walker's path 0 of 2 on the start: measure it first
  - N2 Escape closes the 'no course fits' box: a thing 'answer' in `ESCAPE_ORDER` after 'making'
  - N3 Escape in the editor's test flight leads back to the editor: a thing 'testFlight' after 'answer'; by the walker's path 0 of 2
    on the start with the editor open (8 of 8 steps): look at what Escape does there first
  - N4 the generator's box and a message never cover each other's cross
  - the cases of S2 in m93-fix-accept.mjs, the read-only variant by an address, the gates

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
| N1, N2, N3 | 0 of 2 each; run 2: N3 0 of 2 | run 2: N3 8 of 8 | S2 |

The editor did not open in run 1: the walker started Chrome with its software WebGPU, which could not copy pictures there. With WebGL
alone (run 2) it opened.

Found on the way, not in the list: with m92-type's rule the pause menu's own keys were dead (P, R, O and the rest, all but Escape),
because the video export's size list in the menu made it a window with a field. Repaired in `app/key-owner.ts`; it is on no live page.

## The place of the rules

- Escape: `apps/fly/src/app/escape.ts`. The header names the whole order; `ESCAPE_ORDER` is the list of what lies over the flight
  without being a window. A feature says with `ctx.escape.add(thing, take)` how its thing goes, and has no Escape listener.
- Hotkeys and windows: `apps/fly/src/app/key-owner.ts` `hotkeysTaken`, read by `app/keys.ts` (`windowOver`). A handler with `own` may
  close the window it opened.

## How a pilot uses it

1. A course is being made: by Shift+G, by Shift+B or Shift+T with no course, or by the box's 'Build with the level's distances'. The
   drone waits where he pressed. One Escape: the line goes, 'Course building cancelled' is said, he flies on. No course and no
   editor come later. The next Shift+B makes a course and the editor opens on it.
2. In the Generate window he types 15 over 'from' and 30 over 'to'. Nothing changes under his hands; 15 to 30 is kept. When he
   leaves both fields, or presses Build, with a pair that cannot be, the page names what it changed: 'to' is now 40 m: it cannot
   be at least 'from'.
3. With the messages, the key list, Share or Settings open no hotkey does anything behind the window. Escape closes the window, and
   so does the key that opened it.
4. In the pause menu the keys beside the items work: P goes on with the flight, O opens the settings.

## Claims

1. `npx vitest run tools/bench/test/m93-fix.test.ts`: 11 of 11; on 0a8e4693's sources 10 of 11 fail (neg_control.py: NEG OK), and the
   11th (the pause menu's keys) fails with key-owner.ts and keys.ts of 0a8e4693.
2. `SOFTWARE=1 RUNS=3 node tools/bench/scripts/m93-fix-accept.mjs <dist> <out.json>` on GitHub's machines, a machine a case: m3b, m3t, m3g,
   m4 on 6669ade1 and m6 on 48ae6264, 3 runs each, all PASS (`evidence/2026-12-22/m93-fix/head-*.json`).
3. The same script on the start's build fails in every case (`start-m3.json`, `start-m4-m6.json`, `start-m6.json`): after Escape the
   pause menu opened, the course came and the editor opened by itself.
4. The walker's own paths on the head: M3, B3, B4 0 of 2 each (run 2, job head-walk).
5. The flight physics is unchanged: `tools/bench/test/a6-reference.test.ts` passes. The architecture rules are ok, the four languages
   have the same keys.
6. The unit tests that import a changed file (`vitest --changed 0a8e4693`, without fix-gen4-here): 113 files; 3 tests failed. Two read
   the build handler's source text and follow it now; the third (app-dji-rc2, a timing test) passes alone, 15 of 15.

## Not verified

- No person, phone or real controller took part. The machines have no graphics card, so the scan was not drawn (`?render=off`).
- m3g plays the generator's refusal to the page in place of the worker's answer: today's generator seldom refuses distances.
- m3b, m3t, m3g, m4 ran on 6669ade1, not again on the last commit; between them only the pause menu's exception changed. S2 runs all.
- B1's path did 6 of 8 steps: the refusal box it pressed no longer comes. B4's path did 8 of 10.
- Fly by Sound: a making there is ended by Escape too and the line is spoken; no page run went there.
- The full gates run in S2.

## For the lead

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
