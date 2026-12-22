# m93-findings: what the path walker found on 79a57eff

Source: 199 walks (seeds 1 to 200), 4094 steps, every catalogue scene, the build of 79a57eff. This file is written by a script from the
logs, so the numbers are the runs' own. `Walks`: how many of these walks met it. `Old, card`: the shortest path on 79a57eff on the
owner's graphics card, times it came again of times walked. `Old, GitHub`: the same on a machine without a card. `Repaired`: the same
path on the repairs of this train merged (m92-gen, m92-start, m92-type, m93-fix; branch ctl-m93-paths; m92-log is not in it), also
without a card. A 0 there is a proof only where the old build came again on the same machines: not for M7, N1, N3 (their proof is
m93-fix's own probe), N2 and N4 (no short path).

All shortest paths in one command, as a job on GitHub's machines: `bash tools/bench/scripts/explore-cloud.sh --paths --times 3`
(`B5,M1` after `--paths` for some of them); exit 0 when none comes again.


## Blockers: the pilot cannot do what he set out to

| # | Fault | Shortest steps | Invariant, numbers, place | Walks | Old, card | Old, GitHub | Repaired | Repaired by |
|---|---|---|---|---|---|---|---|---|
| B1 | A course being made fills the browser's memory until the page stands or ends | eb5f51dc at size 2.3: Ctrl+Shift+G, pro, gaps 12 to 13, Build; in the box 'Build with the level's distances' | I3 page-stands: no answer for 90 s; 0.2 to 4.3 GB in 40 s. Replay: `--replay <out>/faults/1-3-I3-page-stands-grow/fault.json` (1 of 2 on the processor, 1 of 1 on the graphics card). Only seed 1 was looked at; that the other walks have the same cause is not shown | 15 | not walked | 2 of 6 | 0 of 5 | m92-gen (`packages/tracks/src/plan.ts:1521`) |
| B2 | The generator goes round 'finding the free space' without an end | d752c7bd: load a saved course; Shift+G, pro, Add here, gaps 10 to 17, Build | I2: the same step 3 to 24 times in 36 s, then ended by the walker | 31 | 3 of 3 | 5 of 6 | 0 of 5 | m92-gen |
| B3 | Words typed into the report form over the course editor lose letters and fly the edit camera | load a course, Shift+B, Feedback, type | I6: 'We was generating here, press P and G' became 'gnrtng hr pr P n G'; `course/editor/view-mouse.ts:1042` | 22 | 3 of 3 | 4 of 6 | 0 of 5 | m92-type |
| B4 | The report form over the editor's test flight cannot be closed: its cross lies under the editor's bar, Escape does nothing | load a course, Shift+B, Space, key B, press the cross | I3 covered, I7. B5 can come before it: when the editor opens dead there is no test flight and the cross is never reached (1 of 3 in the review), so a missing B4 on 79a57eff is no proof that it is gone | 21 | 3 of 3 | 5 of 6 | 0 of 5 | m92-type |
| B5 | The course editor opens dead: its title only, no bar, no list; Fly, Save, Exit and Escape do nothing, only a reload helps | load a course; P, Escape, at once Shift+B (it hangs on a moment: the drone picture of the menu is just going away) | I1 'Cannot read properties of null (reading systems)', then I7 editor-not-closed. `course/editor/view-mouse.ts:229` makes the handles in the engine's current app, which is none after the picture's app has ended | 5 | 2 of 3 | 6 of 6 | 0 of 5 | m92-start |
| B6 | A course made of three parts (Add here twice, with distances of their own) cannot be saved, and after a size change its share link holds no course | Shift+G; Add here with gaps 12 to 13, twice; Save | I3, I8 (seed 60 on the repairs, came again 1 of 1 replay; not in the first 200 walks): 'The site did not take the course (invalid: id: must be a track id ... at most 80 characters)'. The id is the recipe: 28, 54, 81, 108 characters for 1 to 4 parts, the same on 79a57eff and on the repairs (`packages/tracks/src/request.ts` addedLinkId, MAX_ADDS 4; `packages/sonic-fpv/src/track/validate.ts:84`). The empty link: `app/builtin/course.ts` `mixed`, no word is said **Builds:** its path comes on the repairs only, 6 of 6 (run 51085508686) and 3 of 3 (run 51127827861); on 79a57eff 0 of 3 (run 51087707366), because the walk ends before Save there (the circle, a refusal, the page out of memory). By the length of the id the old code refuses it too | 0 | not walked | 0 of 3, ends before Save | 9 of 9 | **nobody** |

## Major: a wrong result

| # | Fault | Shortest steps | Invariant, numbers, place | Walks | Old, card | Old, GitHub | Repaired | Repaired by |
|---|---|---|---|---|---|---|---|---|
| M1 | Fly in the editor starts far from gate 1 | 887f27aa: fly away from the course, load a course, Shift+T (off), Shift+B, move a gate, Fly (12 steps of seed 7, `M1`; without the flight away 0 of 3) | I5: 16.65 m and 41 degrees off at size 1; 80 m on d752c7bd (seed 128), 38.5 m on 887f27aa at size 0.5 (seed 140). The 12 steps came again 3 of 3 on the card too | 12 | 3 of 3 | 4 of 6 | 0 of 5 | m92-start: those 12 steps on its build 0 of 3 |
| M2 | Escape closes no window: report form, settings (M2b), share, rooms, course list, key list, replays | key B, Escape | I7. `apps/fly/src/ui/panel-head.ts:112` presses the hidden cross of the folded walls menu (click log: 3 of 3) | 153 | 3 of 3, M2b 3 of 3 | 5 of 5, M2b 5 of 5 | 0 of 5, M2b 0 of 5 | m92-type |
| M3 | Escape does not stop a making that the generate key did not start | Shift+B with no course, or the box's 'Build with the level's distances'; Escape | I7 making-not-cancelled. `app/builtin/course.ts:1412` asks `presses.held`. Replay: `--replay <out>/faults/76-2-I7-making-not-cancelled-edit/fault.json` | 9 | not walked | 1 of 5 | 0 of 5 | m93-fix |
| M4 | The gaps typed are not the gaps kept | Generate with 5 to 9, open it again, type 15 over 'from' and 30 over 'to' | I6: 15 to 16 is kept. `course/generate-dialog.ts` `typed()` | 6 | 3 of 3 | 3 of 5 | 0 of 5 | m93-fix |
| M5 | Gaps with room for them are refused | d752c7bd: Shift+G, pro, gaps 10 to 17 | I4 refused | 58 | not walked | 5 of 5 | 0 of 5 | m92-gen |
| M6 | Keys act on the simulator behind an open window (M6b: Shift+B opens the editor under it) | Share open, Shift+T | I6 behind-window | 12 | not walked | 1 of 5, M6b 3 of 5 | 0 of 5, M6b 0 of 5 | m92-type for a window with a field, m93-fix for the others |
| M7 | Space in the editor does not fly the course when the motors were on before; no line says why | load a course, Space, Shift+B, Space | I3. `course/editor/fly-mode.ts` openStep and modeStep hold the flight back until the motors were seen off, so the first Space only stops them | 6 | not walked | 0 of 5 | 0 of 5 | m93-fix |
| M8 | A generated course becomes another course when the scene's size was changed after it: after a reload (M8) and for whoever opens the share link (M8b) | 39e63ce9: Shift+G, pro; Shift+] twice; reload, or Share | I8: 12 gates before, 16 after the reload; gate 3 at another place, 3.15 m off, behind the link (seed 168). Control `M8c`, the same with no size change: 0 of 3. The link is a recipe with its anchor in metres as flown (`packages/tracks/src/request.ts`): at another size it lays another course, and nothing says so | 5 | 3 of 3, M8b 3 of 3 | 5 of 5, M8b 5 of 5 | 0 of 5, M8b 0 of 5 | m93-fix |

## Minor

| # | Fault | Shortest steps | Invariant, numbers, place | Walks | Old, card | Old, GitHub | Repaired | Repaired by |
|---|---|---|---|---|---|---|---|---|
| N1 | The cross of the report form is out of sight once it is scrolled down (1536x730) | key B, a contact typed in the lower field | I7 cross-out-of-sight | 48 | not walked | 0 of 5 | 0 of 5 | m93-fix |
| N2 | Escape over the 'no course fits' box brings the pause menu and takes it away; the box stays | a refused generate, Escape twice | I7 | 6 | not walked | not walked | not walked | m93-fix |
| N3 | Escape in the editor's test flight never leads to the editor | load a course, Shift+B, Space, Escape | I7 | 14 | not walked | 0 of 5 | 0 of 5 | m93-fix |
| N4 | The generator's box lies over the cross of a message and of the course line | a refusal while a message shows | I3 covered | 2 | not walked | not walked | not walked | m93-fix |
| N5 | A button of the top row does nothing while its window is open | Settings, then Settings again (`N5b`); the same with Feedback (`N5c`) and Messages (`N5d`) | I3: its window neither closes nor does a line come. **Real on 79a57eff**: 3 of 3 each, by the mouse (run 51127824249). Share (`N5`) is **the walker's mistake** at 1536x730: when the picture has come, the Share window lies over the whole button, a pilot has nothing to press; the walker pressed the window's own cross there and took that for the answer | 10 | not walked | 9 of 9 without Share | **gone**, 0 of 9 | m93-fix (`app/top-press.ts`) |
| N6 | Pause in the top row, in sight beside the open report form, does nothing and says nothing; Share beside it too (seed 4020) | key B, press Pause | I3: no pause menu, no line. **Real on 79a57eff**: 3 of 3 twice (runs 51123914864, 51127824249); the review's 0 of 3 was the old judge, which took an 'x' for the answer | 2 | not walked | 6 of 6 | **gone**, 0 of 3: the form closes, the pause menu opens | m93-fix (`app/top-press.ts`) |
| N7 | Another level picked in the pause menu on a saved course makes nothing and says nothing | load a course; P; another level | I4: 24 gates before and after, no line (seed 42 on the repairs, seed 171 on the old build) | 4 | not walked | not walked | not walked | **nobody** |

## The repaired train under the walker

The repairs of m92-gen (bcaa1c44), m92-start (0cd79ec4), m92-type (7be5691b) and m93-fix (ea1914bc) merged, on GitHub's machines: 60 walks (seeds 1 to 60), 1274 steps, 50 walks
without a fault.
What came again there, each looked at:

- B6 and N7 above: the page's, and no lane repairs them (3 of 3 each again in run 51127827861). N5 and N6 came there too; m93-fix has
  repaired both since (d3522d5f).
- Generate in the editor with Add on d752c7bd at 58 gates: 'No new gates join the course here. Fly nearer to the course ...' (seed 28). The
  course may hold 60, so the reason named is probably not the real one; not looked into further.
- One Escape closed an opened list of the flight and not the window (seeds 16, 23, 29), 'The course is full' (28): the walker's mistakes,
  repaired after that run.

## Seen, not yet known to be the page's

- Seed 115: the page stood for 90 s after the scene was made larger twice (887f27aa, size 1.6), 2 of 2 on the card; 0 of 2 without a card,
  also in its three short forms (`S1` to `S3` of `src/explore/suspects.json`).
- Duplicate at the gate's bar did nothing, 2 of 2 on the card (95); 0 of 2 and 0 of 3 without a card (`D1`).
- Seed 48: 'This course did not come out' for a beginner course of 6 gates on a machine of 4 cores (time limit), then 0 of 3 (`G1`).
- 0 of 2 when walked again: Exit left the editor in flight (80), Save did nothing (154), no share link (14), a report not sent (119).

I9 (long frames, up to 2.6 s) was judged only before 2026-12-22, partly on the processor: nothing here speaks of a pilot's frame times.

## Taken back: the walker's own mistakes

- 'Key M does nothing' (4024, quick gate seed 5): with the game keys the page answers with a line, 'The game keys fly in angle mode'.
- 'The cube of the gate bar does nothing' (4020): the editor had said 'Shape changed'; the judge had filed that line under noise.
- '+ of the scene size does nothing, covered' (4024 on the repairs): scrolled just under the pause menu's fixed head.
- 'No way back' after a crash with the key list open (4019 on the repairs): it pressed key R again and again under the open window.
- 'A course picked in the list never came', 'no course' in 287fe02f (61, 152): that scene has no walls, the page builds them first and its
  walls box says so; on a machine without WebGPU it says that it cannot.
- 'Feedback in the top row does nothing' (8 of 24 on the repairs): the mouse was locked to the scene, a pilot has no pointer then.
- 'The drone moves while the pilot types' (116): the form had closed after its thanks, the keys were the flight's.
- 'The drone starts 989 m away' (seed 9) and every I5 after key R: read on the first frame, before the page had put the drone at
  the start. The kilometres of the owner's message come from a controller left armed under the editor (m92-start, cause 0:
  175 m in 14 s); the walker has no controller and did not meet them.
- 'The course is gone after a reload' (30, 41, 60): the course came back in 17 s; the walker had waited 15.
- 'Space presses the button that was clicked last': 0 of 3; the cause is M7.
- Seeds 155 to 158 'never ready' and both runs ended at 09:30 local time: the computer stood; the walker now tries again.
- 'Send does nothing', 'no course' after a level chosen with no course on screen, buttons under a question's backdrop.
