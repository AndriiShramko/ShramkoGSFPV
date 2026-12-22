# m93-paths (train 7): the pilot-path test system

The owner's message 93: why did nobody test making, changing and adding courses as a pilot does it; design tests that find the
faults he has not met yet. This lane builds a walker that takes random pilot paths, checks invariants after every step, and
shrinks each fault to its shortest steps. It repairs no product code.

## Status

- [x] S1 the map: `docs/course-flows.md` (states, keys, buttons, flows, storage and frames, invariants I1-I10)
- [x] S2 the walker `tools/bench/src/explore-paths.ts` with `explore/page.ts` (the eyes), `explore/steps.ts` (the steps),
  `explore/rules.ts` (judges, shrinker; `tools/bench/test/explore-rules.test.ts`). Negative control passed (Claims 2).
- [x] S3 the hunt: seeds 1 to 200 on 79a57eff on the card (199 walks, 4094 steps), docs/wip/m93-findings.md, one short path a finding
  (`src/explore/paths.json`), the unexplained ones as suspects (`src/explore/suspects.json`)
- [x] S4 the gates: `--gate quick`, `--gate full`, the walker as jobs on GitHub's machines (`scripts/explore-cloud.sh`,
  `explore-jobs.json`), its own tests; run on the old build, on the live site and on this train's repairs merged. All 5 runs of the
  lane are used: the last edits of the walker (Not verified 1) wait for the next run

### How to run it

On GitHub's machines (no browser may start on the owner's computer):

- `python -X utf8 <vault>/.claude/tools/gsfpv/cloud_pages.py run --repo <work copy> --jobs <work copy>/tools/bench/explore-jobs.json --out <folder> --no-wait`,
  then `wait --run <ID> --out <folder>`: the full gate (60 walks in 7 jobs) and every short path (2 jobs). Red names the fault; its steps, state,
  console and picture are in `out-<job>/faults/`.
- One path in a job: `bash tools/bench/scripts/explore-cloud.sh --paths B6 --times 3`; add `--shrink` to make a path shorter, `--list
  src/explore/suspects.json` for the unexplained ones, `--replay <fault.json>` for a fault of a run (the file must be in the commit).
- A machine without a card: WebGL2, no mouse lock, three times the time, no I9 (long frames).

On a computer with a card, from tools/bench: `npx tsx src/explore-paths.ts --build <dist> --seeds 1-100 --name h1`; `<out>` is
U:/Temp/gsfpv-train7/m93-paths; a second run beside the first needs `--port 8894 --out <out>/alt`.

### What made the walker see wrongly (repaired; keep it so)

- Browser data belongs to an address with its port: every worker's page is http://localhost:8890, mapped to its own server.
- The live site ships walls of d752c7bd that U:/Temp/gsfpv-train3/walls/release has not: they are read by GET into the build.
- The owner flies d752c7bd at his own size (2.297): the step `returning` puts a pilot's stored size in the browser.
- A share link of a record goes on to a page without `render=off`, which drew the scan and ended the browser.
- The software renderer's note lay over the middle of the scene and took the clicks; a time limit of one step fired in a later one.
- F6 is the way into the editor's window, Space flies the course.
- GitHub's Chrome: WebGPU on the processor copies no canvas (a course half laid, the editor never open) and the mouse lock is granted
  there (no pointer, every press falls into the scene); on the card it never was.
- One Escape closes one thing (a list, the name's field, a warning) before the editor or a window.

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
5. The walker is not blind on GitHub's machines (run 5, old build made in the job): B2, B3, B4, B5, M1 3 of 3, B1 2 of 3, and M2, M5, M8
   2 of 2; the control M8c 0 of 2. Jobs old-block and old-rest of run 51071988231.
6. This train's repairs merged (branch ctl-m93-paths 38e854bf) hold: B1 to B5, M1 to M6, M8 0 of 5 each, on machines where the old build
   came again. The full gate there: 60 walks, 1274 steps, 50 walks without a fault (runs 51067475389 and 51071988231).
7. The quick gate on the old build served as a site: red with names (exit 1), and with those names given as known green (exit 0). Job
   old-quick of run 51071988231.
8. The quick gate on the live site, reading only: 8 walks, 95 steps, 10 page loads, 11.9 minutes, red. By itself it named the typing
   leak, the generator's circle, the refused gaps and the Escape that closes nothing. Job live-quick of run 51071988231.
9. B6 without a browser: the id of a course is 28, 54, 81, 108 characters for 1 to 4 parts on both builds; the check allows 80.
10. `gates.py --repo U:/dev/gsfpv-m93-paths --only typecheck,vitest,architecture,i18n,b18` on 5b1fab11: exit 0, all five PASS.

## Findings

docs/wip/m93-findings.md, one line a fault with its shortest steps.

## Not verified

1. The walker's last edits ran on no page (types and unit tests only): no mouse lock on a machine without a card, 'back to the editor'
   means the editor, the full course and an opened list in the way home. In run 5 the step before them dropped presses, so M6, M6b
   and N3 were not walked to their end there. The next run of `explore-jobs.json` on an old build must be red for B1 to B5, M1, M2,
   M4, M5, M6, M8, else the walker has lost sight.
2. The short paths of B6 and N7: the faults came again in the walks' own steps (seeds 60 and 42), the short lists were not walked.
3. That M7, N1, N3 are repaired: without a card the old build does not show them either. N2 and N4 have no short path.
4. Long frames, the drawn scan, WebGPU, and the scene 287fe02f with walls built in the page: no such thing on GitHub's machines.
5. The owner's start 1.5 to 2 km away was not reproduced (the walker's farthest is 80 m): it needs a controller. No person, phone, radio
   or gamepad took part; a fault that needs one is outside the walker.
6. m92-log is not in the merged build of claim 6: it conflicts with m93-fix in 7 files (see For the lead).

## For the lead

- Walked: 199 walks, 4094 steps on 79a57eff; 60 walks, 1274 steps on the repairs. Distinct faults: 6 blockers, 8 major, 7 minor.
- **Nobody repairs these yet**, each a candidate lane with its shortest steps:
  - B6 (blocker, live today too): Shift+G; Add here with gaps 12 to 13, twice; Save: 'The site did not take the course (invalid: id ...)'.
    After a size change between the parts the share link is empty too and nothing says so: the pilot can neither save nor share it.
  - N5 and N6 (minor; repaired since by m93-fix, see "Fix after review"): Share, Settings, Feedback, Messages pressed while its window is open, and Pause beside the open report form (key B,
    then Pause), do nothing and say nothing. One rule for the top row would end both.
  - N7 (minor): a saved course, P, another level: nothing is made and nothing is said.
- Quick gate for deploy/live-checks.sh, after its other `run` lines (it runs from tools/bench; about 12 minutes on GitHub's machine):
  `run paths-explore-quick npx tsx src/explore-paths.ts --site "$SITE" --gate quick --pages 1 --max-loads 20 --out "$OUT/paths-explore-quick"`
  It opens 10 to 20 pages of the site and stores nothing. It is red on today's live site, as it should be.
- Full gate for the cars: `cloud_pages.py run --repo <car copy> --jobs <car copy>/tools/bench/explore-jobs.json --out <folder>`: 9 jobs, the
  longest took 17 minutes (12 jobs now, see "Fix after review"). It stays red until B6, N5, N6 and N7 are repaired, or listed with a reason in `src/explore/known.json`; their
  names there: `I3:nothing:pause.course.save@save`, `I8:link-missing@share`, `I3:nothing:action=pause@press`, `I4:no-course@level`. The two
  jobs of short paths do not read that list: B6, N6 and N7 stay red there until repaired.
- Merging the lanes: m93-fix with m92-start conflicts in `app/builtin/course.ts` and `packages/tracks/src/route.ts` (both repaired the
  double transform: take one), m92-gen's later commits also in `course/hook.ts`; keep `hook.link` and `laidAs` of m92-gen beside
  `nameInAddress` of m93-fix. Branch ctl-m93-paths shows it done. m92-log then conflicts in course.ts, diagnostics.ts, keys.ts and the
  four feedback texts. Not to be merged itself: it is a control branch, its work copy is U:/dev/gsfpv-m93-paths-ctl.
- Changed outside the lane's own files: none. No product code was touched.
- 11 of the 20 live page loads are used, 5 of the 5 runs.
- I5 differs from the prompt: the product starts the drone up to 6 m before gate 1 by design, so the walker allows 8 m along
  the gate's axis and 2 m beside it, not 2 m from the gate. I4: a refusal that builds elsewhere at one press ('Fly there and build') is
  no fault; one that takes back the gaps or the level is.

## Cost notes

- S1: about 15 tool calls; most of the context went on `app/builtin/course.ts` (2733 lines). S2 should start from the notes above.
- S2: over 40 calls. Most went on restarting the hunt after each thing the walker itself saw wrongly. Cheaper: look at the
  screenshots of the first ten faults at once, repair all, then start the long run.
- S3: most went on two causes guessed from code that a direct path then denied or proved. Cheaper: write the path of three steps
  first, then explain it. Shrinking a random walk costs about 10 minutes a fault and leaves 11 to 19 steps.
- S4: most went on what GitHub's Chrome does differently (WebGPU, the mouse lock): two of the five runs were spent before both were known.
  Cheaper: one job of three paths with known answers on the old build first, then the twelve jobs.
- Review: most went on 15 minutes of unit tests and on waiting for machines. Cheaper: the broken build in the first run, with one direct path for
  each thing broken, beside the seeds.
- Repair S1: most went on reading how each button of the page shows its state for the table of known effects. Cheaper: the past walks'
  own list of pressed buttons first (about 100 names, 20 of them make most presses).
- Repair S2: most went on finding out which 'dead' button was the walker's own mistake, eight in all. Cheaper: the log line that says what a
  press was answered with (`--verbose`, since 92e0ab5d) from the first run on, and the pattern of the known far starts read before the weights.
- Repair, last check: most went on a shell that finds Node 20 and no Python. Cheaper: put C:/Users/andri/node-v22 and C:/Python312 first in PATH.

## Fix after review

Head reviewed: 485c15ea, HOLD for two majors (`## Review`). Only the walker, its data, its tests and its documents change here.

- [x] 1 (major) the judge 'a press does something': `explore/answers.ts` (a table of known effects; for the rest only what comes, against
  an equal wait without a press), `notJudged` in every result; `test/explore-answers.test.ts`
- [x] 2 (major) read-only mode: `ctx.routeWebSocket`, no service worker, no beacon, the rooms buttons out; `scripts/explore-readonly.sh`
- [x] 3 a gate cut short: `cut`, `walks` made of asked, `blind: true`, exit 2 (1 when it met faults)
- [x] controls of 1 and 2, both sides (Claims below). The first two runs showed four mistakes of the walker itself, the next three four more;
  each is repaired and listed under 'Taken back' in m93-findings.md
- [x] 4 findings 3, 4, 6: N5 real for Settings, Feedback, Messages, the walker's mistake for Share; N6 real; both gone with the repairs; B6 names
  its builds, B4 says that B5 can come before it
- [x] 5 `--focus start` goes in rounds: 20 walks in `explore-jobs.json` (paths-explore-full-8 and -9)
- [x] the quick gate in full on a build served as a site; the gates

### Claims

All 6 runs of this lane are used: 51123871111, 51123914864 (walker 1b5adcdd), 51127824249, 51127825612, 51127827861 (walker 92e0ab5d),
51131098834 (walker 94afebc0). Jobs and logs: U:/Temp/gsfpv-train7/fix-m93-paths (`jobs-a.json` to `-f.json`, folders `a` to `f`).

1. A dead key or button is named. Broken build (Shift+T, key K and the speaker dead), run 51127825612: Shift+T 9 of 9 direct presses, K 3 of 3, the
   speaker 3 of 3, and Shift+T by all three walks of seeds 4017, 4021, 4024. The same in run 51123871111. Before the repair: 0 of 9.
   Command in a job: `bash tools/bench/scripts/explore-cloud.sh --paths T1,T2,T3,K1,S1 --list src/explore/presses.json --times 3 --verbose`.
2. The same presses on the unbroken build: 0 of 15 (run 51127824249), on the repairs 0 of 15 (run 51127827861). Each I3 of seeds 4017-4024 there was
   looked at: Share beside the open report form (4020; N6's fault), the editor that opened dead and all that follows from it (4022; B5), the
   page that stands while a course is made (4024; B1). All three are real, and none comes on the repairs.
3. Read-only mode lets nothing out: the reviewer's R1 (key 9, Join) and a Save, 0 sockets and 0 writes reached the server in front of the site
   (runs 51123871111, 51127825612, 51131098834). Without both repairs 2 of 2 sockets; with the rooms buttons allowed and only the sockets closed 0.
   The control that may save shows its POST /api/tracks, so the log can see one. Other ways out: no service worker, `sendBeacon` answers
   and sends nothing, EventSource, WebRTC and WebTransport are taken from the page (it uses none of them today).
   Command in a job: `bash tools/bench/scripts/explore-readonly.sh`.
4. A gate cut short is never green: `cut: true`, `walks: "3 of 8"`, `blind: true`, exit 2 (1 when it met faults). Unit tests only.
5. The quick gate on a build served as a site, in full (`walks` 8 of 8, `cut` false): on the repairs exit 0, 96 steps, 8 page loads, 4.6 minutes
   (run 51127827861); on the old code exit 1, 15 faults by name, 16 page loads (run 51131098834).
6. N5 and N6 by direct presses, 3 times each: `m93-findings.md`. Runs 51127824249 (old code) and 51127827861 (repairs).
7. The far start (I5) by `--focus start`, on the old code: a far start in 33 of 40 walks, 83 s a walk (median). The first weighting: 1 of 40 far, 5 of 40 any
   wrong start, 239 s. The ordinary walk: 12 of 199. The farthest: 518 m. Of the seven without one four are scene 287fe02f, which has no walls without
   a card, one ran out of memory, two (5016, 5026) were clean. On the repairs the same ten seeds: 0 of 10, where the old code has 9 of 10. Run 51131098834.
   Nearly all are ONE fault (M1: the pilot flies away, edits, Fly; m92-start repairs it). So these 20 walks guard that repair; they say nothing
   about a start nobody has met yet, nor about the owner's 1.5 km, which needs a controller.
8. On the repairs also: B2, B3, B4, B5, M1, M4, M8 0 of 3 each, all walked to their end. Seeds 4017-4024 there: N7 (4017, 4021);
   two mistakes of the walker (4019, 4024) and the start of Not verified 4 (4022), all three clean in run 51131098834; the others clean.
9. The five gates by gates.py on 820fa6cf: exit 0, all PASS (vitest 993 s). After it only a comment and this file changed; on 7afaf4c9 typecheck,
   architecture, i18n, b18 and the walker's 34 unit tests passed again.

### Not verified

1. The last edits after run 51131098834 ran on no page, types and unit tests only: `unfinished` on the last line of `--paths`, a focus walk ends
   at once where there are no walls, the settings are read 1.2 s (3.6 s on GitHub) later before a reload. That last one answers the only fault of the ten focus walks on the repairs, `I10:settings@reload` (seed
   5005, once in 10): taken for the walker's haste, not walked again. If it comes in paths-explore-full-8, look at it as a real one.
2. A gate really cut on a page (`--max-loads`, a stop from outside): the unit tests judge the verdict and the exit code only.
3. The cube of the gate bar by its direct path (Q1): the press was made in 1 of 3 only (the bar was not in sight). It was pressed and answered in seed
   4020 on both builds.
4. Seen once, not again: on the repairs a test flight began with the motors still on from the flight before, and the drone left the right start by
   itself through gate 1 (seed 4022). 0 of 3 by its short path, clean when walked again. It is `L1` in `suspects.json`, fault `leaves-start`.
5. No person, phone, radio or gamepad; no graphics card, so nothing of the drawn scan, WebGPU, long frames; no run on the live site.

### For the lead

- **Quick gate**, for deploy/live-checks.sh after its other `run` lines (from tools/bench; 5 to 15 minutes on GitHub's machine; reads only):
  `run paths-explore-quick npx tsx src/explore-paths.ts --site "$SITE" --gate quick --pages 1 --max-loads 20 --out "$OUT/paths-explore-quick"`
  Exit 0: all 8 walks made, no fault. 1: a fault that came again, named on the last line. 2: could not run, saw too little, or was cut short.
  live-checks.sh takes anything but 0 for FAIL. A clean site needs 8 page loads, today's code 14 to 19.
- **Full gate**, for the cars: `python -X utf8 <vault>/.claude/tools/gsfpv/cloud_pages.py run --repo <car copy> --jobs <car copy>/tools/bench/explore-jobs.json
  --out <folder> --no-wait`, then `... wait --run <ID> --out <folder> --minutes 9`. `wait` ends with 0: all 12 jobs passed; 1: some failed; 3:
  still running, call it again. A job itself ends with the walker's 0, 1 or 2 as above.
- **What stays red** on the repairs until somebody repairs it, or lists it in `src/explore/known.json`: B6 `I3:nothing:pause.course.save@save` (a blocker:
  a course of three parts cannot be saved) and N7 `I4:no-course@level`. The jobs of short paths do not read that list.
- N5 and N6 need no lane of their own: m93-fix d3522d5f has them.
- An answer of the walker to 'does it do something' is as good as its table (`explore/answers.ts`): a car that adds a key, a window or
  a line that says why not should add it there. `notJudged` on the last line names what was not judged.
- ctl-m93-paths (3002c16d) is now origin/main with m92-gen c20c2d35, m93-fix d3522d5f and this walker. The conflicts were all of the kind 'both sides
  added': `diagnostics.ts`, `key-owner.ts`, `keys.ts`, `course/hook.ts`, the imports of `builtin/course.ts` and the four feedback texts. A control
  branch, not to be merged; ctl-m93-paths-dead is broken on purpose.
- Product code: none changed. Branches pushed: lane/m93-paths and the two control branches, by `cloud_pages.py run` only.

## Review

Independent check, 2026-12-22, of 485c15ea: HOLD. In full: U:/Temp/gsfpv-train4/reviews/m93-paths.md. Runs 51081694273, 51081750536, 51084351898,
51085508686, 51087707366.

- [x] (repaired, "Fix after review") MAJOR 1: the judge of I3 passes a dead key. `src/explore/steps.ts` `answers` takes any change of the page within 5 s (15 s on GitHub) for the answer. On a
  build where Shift+T does nothing 0 of 9 direct presses were named, nor those of seeds 4017, 4021, 4024: a hint that faded, the store and an input
  note stood for the answer. Repair: judge the known effect of a key; do not count what only goes away, `@store`, or what changes in an equal
  wait without a press. Control: branch ctl-m93-paths-break must be red for Shift+T.
- [x] (repaired, "Fix after review") MAJOR 2: read-only mode lets a room's WebSocket out (`src/explore-paths.ts`, `ctx.route` sees none): key 9 and Join reached the site 2 of 2. Repair:
  `ctx.routeWebSocket` in read-only mode and the rooms buttons in `NO` of `explore/page.ts`. Control: R1 of review-paths.json on ctl-m93-paths-review.
- Minor: N5 and N6 come again 0 of 3 on both builds; B6 0 of 3 on 79a57eff and 6 of 6 on the repairs; a gate cut short by `--max-loads` is not
  blind; B4 2 of 3 (B5 came first once).
- Holds: the map on 6 points; seeds 4017 to 4076 found the circle, the typing leak and the far start by themselves; M1, M4, M8, M6, M6b, N3, N7, B2, B3 3 of 3;
  a start moved 12 m was named at six steps; no POST left on the live site; the five gates pass; no product code changed.
- For the lead: seed 4062 (70b50d42 at size 2: edit, Generate in the editor, Save, Fly) started 416.67 m from gate 1. Not walked on the repairs.
