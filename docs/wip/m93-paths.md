# m93-paths (train 7): the pilot-path test system

The owner's message 93: why did nobody test making, changing and adding courses as a pilot does it; design tests that find the
faults he has not met yet. This lane builds a walker that takes random pilot paths, checks invariants after every step, and
shrinks each fault to its shortest steps. It repairs no product code.

## Status

- [x] S1 the map: `docs/course-flows.md` (states, keys, buttons, flows, storage and frames, invariants I1-I10)
- [x] S2 the walker `tools/bench/src/explore-paths.ts` with `explore/page.ts` (the eyes), `explore/steps.ts` (the steps),
  `explore/rules.ts` (judges, shrinker; `tools/bench/test/explore-rules.test.ts`). Negative control passed (Claims 2).
- [ ] S3 the hunt. Done: seeds 1-163 (`h1`, `h2a`, `h2` `.json`), the list docs/wip/m93-findings.md, the shortest path of each finding as
  one command (`--paths`, `src/explore/paths.json`), two lanes' repairs checked by it. Running since 2026-12-22 11:29 local time:
  seeds 164-200 (`h3.log`, `h3.json`) and the queue `q1.sh` (`p-old.log`, `p-m8.log`, `c-m8control.log`, `p-start.log`, then the shrinker
  `s3.log` over the faults still unexplained). Left:
  - `python -X utf8 <out>/findings.py` writes the list again from the logs: run it when `p-start.log` and `h3.json` are whole
  - `c-m8control.log` must say 0/3 (no size change, no fault): else the cause named for M8 is wrong
  - `s3.log`: what comes again of 'Seen, not yet known' becomes a finding with a path; new names of h3 likewise
- [ ] S4. Done: `--gate quick` and `--gate full` with the verdict (`rules.ts verdict`, its tests), `src/explore/known.json` (empty). Left:
  - `--gate quick --site http://localhost:<port>` on the old build: red with names; the same with `--known <all of them>`: green; its
    `pageLoads` says what a run costs a site
  - `--gate quick` on live once (at most 19 page loads left in this lane), then its command line to For the lead
  - `--gate full` on a build of 79a57eff in the background, its time to For the lead
  - gates.py --only typecheck,vitest,architecture,i18n,b18

### How to run it (from tools/bench, python and node on PATH)

- `npx tsx src/explore-paths.ts --build <dist> --seeds 1-100 --verbose --name h1`: the hunt; log to a file of its own, summary
  in `<out>/h1.json`, faults in `<out>/faults/`. `<out>` is U:/Temp/gsfpv-train7/m93-paths.
- `--prepare --gpu --pages 1` builds the walls profiles (only 287fe02f builds walls in the page; under C:/dev/.gpu-lock).
- `bash U:/Temp/gsfpv-train7/m93-paths/stop.sh` ends a run and its servers (killing npx alone leaves them).

- `--paths [B5,M1] --times 3 --profiles <out>/profiles`: the shortest path of each finding; for a lane that repairs one.
- A second run beside the first needs its own ports and folder: `--port 8894 --out <out>/alt --profiles <out>/profiles --pages 1`.

### What made the walker see wrongly (repaired; keep it so)

- Browser data belongs to an address with its port: every worker's page is http://localhost:8890, mapped to its own server.
- The live site ships walls of d752c7bd that U:/Temp/gsfpv-train3/walls/release has not: they are read by GET into the build.
- The owner flies d752c7bd at his own size (2.297): the step `returning` puts a pilot's stored size in the browser.
- A share link of a record goes on to a page without `render=off`, which drew the scan and ended the browser.
- The software renderer's note lay over the middle of the scene and took the clicks; a time limit of one step fired in a later one.
- F6 is the way into the editor's window, Space flies the course.

### Suspects read in the code (not proven; the walker must find them without a hint, S3 names them if it does)

- W A S D into another window's text field over the editor: `course/editor/view-mouse.ts:1042` asks only the editor's own
  fields (`panel.typing`). The report form can come up there from a message's report button (`app/builtin/hud.ts:25`).
- Fly inside the editor starts from the spawn that stood when the editor opened: `showEd` never calls `placeAtStart`.
- Generate limits are 120 s and 150 s, and each try goes back to 'finding the free space': I2 (30 s, 3 rounds) must fire.

## Claims

1. `docs/course-flows.md` names the flows, states, frames and invariants from the code of 79a57eff. Proof: reading only.
2. The walker is not blind (negative control, 79a57eff's product code, seeds from 1 up, all catalogue scenes, no hint):
   - wrong start after an edited start: seed 7, 887f27aa: 16.65 m from gate 1, turned 41 degrees, replayed 1 of 1 (the scan's own
     start instead of the course's). The 988.85 m of seed 9 was the walker's mistake (read on the first frame) and is taken
     back: the owner's 1.5 to 2 km is NOT reproduced;
   - typing leak: seed 9, report form over the editor: 'We was generating here, press P and G' became
     'gnrtng hr pr P n G', and the edit camera flew;
   - generator circle on d752c7bd with its saved courses: seed 28, level pro, add, gaps 10 to 17 m: 7 rounds of 'finding the free space' in 36 s;
   - the same circle elsewhere: seed 2, 887f27aa (a saved course): 24 rounds of 'finding the free space' in 36 s.
   Command: `npx tsx src/explore-paths.ts --build <dist of 79a57eff> --seeds 1-28`.

3. m92-start repairs two of the findings (the walker on its build e23cd724): the far start after an edit, 12 steps, 0 of 3 (3 of 3 on
   79a57eff); the editor that opens dead, 0 of 3 (2 of 3 and 1 of 1 on 79a57eff).
4. A gate is red only for a fault that comes again, and never green after walks that did under half of their steps.
   Command: `npx vitest run tools/bench/test/explore-rules.test.ts`, 15 of 15.

## Findings

docs/wip/m93-findings.md, one line a fault with its shortest steps.

## Not verified

- M3 and N2, N4 have no short path of their own; B1 was replayed 3 times on the walk's own steps.
- m92-gen, m92-type and m93-fix: no path was run on their builds; 'Covers' is read from their code and their prompt.
- The map is read from the code; no page was opened in S1. A row the walker shows wrong is corrected in S2.
- No person, phone or real controller took part. The owner flew with a radio (`hid`) and a gamepad; the walker uses the
  keyboard and the mouse, so a fault that needs a radio is outside it until a fake radio step is added.

## For the lead

- Live data on 2026-12-21, by GET: 15 catalogue scenes, 6 saved courses (d752c7bd 2; 887f27aa, 39e63ce9, 287fe02f and
  eb5f51dc 1 each; the other ten 0). 1 of the 20 live page loads used.
- I5 differs from the prompt: the product starts the drone up to 6 m before gate 1 by design, so the walker allows 8 m along
  the gate's axis and 2 m beside it, not 2 m from the gate.
- The page has no field for the number of gates in 79a57eff, so the walker cannot set one until m92-gen lands.

## Cost notes

- S1: about 15 tool calls; most of the context went on `app/builtin/course.ts` (2733 lines). S2 should start from the notes above.
- S2: over 40 calls. Most went on restarting the hunt after each thing the walker itself saw wrongly. Cheaper: look at the
  screenshots of the first ten faults at once, repair all, then start the long run.
- S3: most went on two causes guessed from code that a direct path then denied or proved. Cheaper: write the path of three steps
  first, then explain it. Shrinking a random walk costs about 10 minutes a fault and leaves 11 to 19 steps.
