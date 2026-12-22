# m93-findings: what the path walker found on 79a57eff

Source: 176 walks (seeds 1 to 177), 3571 steps, every catalogue scene, the build of 79a57eff. This file is written by a script from the
logs, so the numbers are the runs' own. `Walks`: how many walks met it. `Again`: the shortest path, by hand, on the old build
(times it came again of times walked). `m92-start`: the same path on that lane's build e23cd724, which has no repair of the other lanes.

All shortest paths in one command, from tools/bench (`B5,M1` after `--paths` for some of them):
`npx tsx src/explore-paths.ts --build <dist> --paths --times 3 --profiles U:/Temp/gsfpv-train7/m93-paths/profiles`; exit 0 when none comes again.
`<out>` is U:/Temp/gsfpv-train7/m93-paths; its `faults/` holds steps, state, console and picture of each sighting.


## Blockers: the pilot cannot do what he set out to

| # | Fault | Shortest steps | Invariant, numbers, place | Walks | Again | m92-start | Covers |
|---|---|---|---|---|---|---|---|
| B1 | A course being made fills the browser's memory until the page stands or ends | eb5f51dc at size 2.3: Ctrl+Shift+G, pro, gaps 12 to 13, Build; in the box 'Build with the level's distances' | I3 page-stands: no answer for 90 s; 0.2 to 4.3 GB in 40 s. Replay: `--replay <out>/faults/1-3-I3-page-stands-grow/fault.json` (1 of 2 on the processor, 1 of 1 on the graphics card). Only seed 1 was looked at; that the other walks have the same cause is not shown | 13 | not walked | not walked | m92-gen (`packages/tracks/src/plan.ts:1521`); likely, not shown by a replay |
| B2 | The generator goes round 'finding the free space' without an end | d752c7bd: load a saved course; Shift+G, pro, Add here, gaps 10 to 17, Build | I2: the same step 3 to 24 times in 36 s, then ended by the walker | 24 | 3 of 3 | not walked | m92-gen |
| B3 | Words typed into the report form over the course editor lose letters and fly the edit camera | load a course, Shift+B, Feedback, type | I6: 'We was generating here, press P and G' became 'gnrtng hr pr P n G'; `course/editor/view-mouse.ts:1042` | 20 | 3 of 3 | not walked | m92-type |
| B4 | The report form over the editor's test flight cannot be closed: its cross lies under the editor's bar, Escape does nothing | load a course, Shift+B, Space, key B, press the cross | I3 covered, I7 | 17 | 3 of 3 | not walked | m92-type |
| B5 | The course editor opens dead: its title only, no bar, no list; Fly, Save, Exit and Escape do nothing, only a reload helps | load a course; P, Escape, at once Shift+B (it hangs on a moment: the drone picture of the menu is just going away) | I1 'Cannot read properties of null (reading systems)', then I7 editor-not-closed. `course/editor/view-mouse.ts:229` makes the handles in the engine's current app, which is none after the picture's app has ended | 4 | 2 of 3 | not walked | m92-start |

## Major: a wrong result

| # | Fault | Shortest steps | Invariant, numbers, place | Walks | Again | m92-start | Covers |
|---|---|---|---|---|---|---|---|
| M1 | Fly in the editor starts far from gate 1 | 887f27aa: load a course, Shift+T (off), Shift+B, move gate 1, Fly | I5: 16.65 m and 41 degrees off at size 1; 80 m on d752c7bd (seed 128), 38.5 m on 887f27aa at size 0.5 (seed 140). The random walk's own 12 steps came again 3 of 3 | 11 | not walked | not walked | m92-start: those 12 steps on its build 0 of 3 |
| M2 | Escape closes no window: report form, settings (M2b), share, rooms, course list, key list, replays | key B, Escape | I7. `apps/fly/src/ui/panel-head.ts:112` presses the hidden cross of the folded walls menu (click log: 3 of 3) | 135 | not walked | not walked | m92-type |
| M3 | Escape does not stop a making that the generate key did not start | Shift+B with no course, or the box's 'Build with the level's distances'; Escape | I7 making-not-cancelled. `app/builtin/course.ts:1412` asks `presses.held`. Replay: `--replay <out>/faults/76-2-I7-making-not-cancelled-edit/fault.json` | 9 | not walked | not walked | m93-fix |
| M4 | The gaps typed are not the gaps kept | Generate with 5 to 9, open it again, type 15 over 'from' and 30 over 'to' | I6: 15 to 16 is kept. `course/generate-dialog.ts` `typed()` | 6 | not walked | not walked | m93-fix |
| M5 | Gaps with room for them are refused | d752c7bd: Shift+G, pro, gaps 10 to 17 | I4 refused | 47 | not walked | not walked | m92-gen |
| M6 | Keys act on the simulator behind an open window (M6b: Shift+B opens the editor under it) | Share open, Shift+T | I6 behind-window | 9 | not walked | not walked | m92-type for a window with a field, m93-fix for the others |
| M7 | Space in the editor does not fly the course when the motors were on before; no line says why | load a course, Space, Shift+B, Space | I3. `course/editor/fly-mode.ts` openStep and modeStep hold the flight back until the motors were seen off, so the first Space only stops them | 6 | not walked | not walked | NONE by its text; see the last column but one for m92-start's build |
| M8 | A generated course becomes another course when the scene's size was changed after it: after a reload (M8) and for whoever opens the share link (M8b) | 39e63ce9: Shift+G, pro; Shift+] twice; reload, or Share | I8: 12 gates before, 16 after the reload; gate 3 at another place, 3.15 m off, behind the link (seed 168). The link is a recipe with its anchor in metres as flown (`packages/tracks/src/request.ts`): at another size it lays another course, and nothing says so | 5 | not walked | not walked | NONE |

## Minor

| # | Fault | Shortest steps | Invariant, numbers, place | Walks | Again | m92-start | Covers |
|---|---|---|---|---|---|---|---|
| N1 | The cross of the report form is out of sight once it is scrolled down (1536x730) | key B, a contact typed in the lower field | I7 cross-out-of-sight | 40 | not walked | not walked | m93-fix |
| N2 | Escape over the 'no course fits' box brings the pause menu and takes it away; the box stays | a refused generate, Escape twice | I7 | 4 | not walked | not walked | m93-fix |
| N3 | Escape in the editor's test flight never leads to the editor | load a course, Shift+B, Space, Escape | I7 | 14 | not walked | not walked | m93-fix |
| N4 | The generator's box lies over the cross of a message and of the course line | a refusal while a message shows | I3 covered | 2 | not walked | not walked | m93-fix |
| N5 | A button of the top row does nothing while its window is open | Share, then Share again; the same with Settings, Feedback, Messages | I3: no change in 5 s, no line | 9 | not walked | not walked | NONE |

## Seen, not yet known to be the page's

- A course picked in the list never came and no word was said (seeds 61, 152): after a size change, after a change of scene. The
  walker does not check that its click on the row landed.
- Save in the editor after its warning did nothing (97); Exit left the editor in flight (80); no share link (14); Duplicate and Previous at
  the gate's bar (95); the level changed in the menu on a loaded course only set a problem nobody is told (171); a report not
  sent in 15 s (119).

I9 (long frames, up to 2.6 s): the walks draw on the processor, so no frame time here says anything about a pilot's computer.

## Taken back: the walker's own mistakes

- 'The drone starts 989 m away' (seed 9) and every I5 after key R: read on the first frame, before the page had put the drone at
  the start. The kilometres of the owner's message come from a controller left armed under the editor (m92-start, cause 0:
  175 m in 14 s); the walker has no controller and did not meet them.
- 'The course is gone after a reload' (30, 41, 60): the course came back in 17 s; the walker had waited 15.
- 'Space presses the button that was clicked last': 0 of 3; the cause is M7.
- Seeds 155 to 158 'never ready' and both runs ended at 09:30 local time: the computer stood; the walker now tries again.
- 'Send does nothing', 'no course' after a level chosen with no course on screen, buttons under a question's backdrop.
