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
  - N5 and N6 (minor): Share, Settings, Feedback, Messages pressed while its window is open, and Pause beside the open report form (key B,
    then Pause), do nothing and say nothing. One rule for the top row would end both.
  - N7 (minor): a saved course, P, another level: nothing is made and nothing is said.
- Quick gate for deploy/live-checks.sh, after its other `run` lines (it runs from tools/bench; about 12 minutes on GitHub's machine):
  `run paths-explore-quick npx tsx src/explore-paths.ts --site "$SITE" --gate quick --pages 1 --max-loads 20 --out "$OUT/paths-explore-quick"`
  It opens 10 to 20 pages of the site and stores nothing. It is red on today's live site, as it should be.
- Full gate for the cars: `cloud_pages.py run --repo <car copy> --jobs <car copy>/tools/bench/explore-jobs.json --out <folder>`: 9 jobs, the
  longest took 17 minutes. It stays red until B6, N5, N6 and N7 are repaired, or listed with a reason in `src/explore/known.json`; their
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

## Fix after review

Head reviewed: 485c15ea, HOLD for two majors (`## Review`). Only the walker, its data, its tests and its documents change here.

- [x] 1 (major) the judge 'a press does something': `explore/answers.ts` (a table of known effects; for the rest only what comes, against
  an equal wait without a press), `notJudged` in every result; `test/explore-answers.test.ts`
- [x] 2 (major) read-only mode: `ctx.routeWebSocket`, no service worker, no beacon, the rooms buttons out; `scripts/explore-readonly.sh`
- [x] 3 a gate cut short: `cut`, `walks` made of asked, `blind: true`, exit 2 (1 when it met faults)
- [ ] controls of 1 and 2 judged, both sides. Started, 2 of the 6 runs of this lane, jobs and results under
  U:/Temp/gsfpv-train7/fix-m93-paths (`jobs-a.json`, `jobs-b.json`; `cloud_pages.py wait --run <ID> --out <folder>/a` or `/b`):
  - run 51123871111, the broken build (branch ctl-m93-paths-dead ac430b96, work copy `break` there: Shift+T, key K and the speaker dead,
    the start 12 m aside). Wanted: `dead-t1`, `dead-t2`, `dead-t3`, `dead-k1-s1`, `dead-c1` name the fault 3 of 3 each (exit 1); one of
    `dead-seed-4017`, `-4021`, `-4024` names Shift+T; `ro-now` 0 came through; `ro-socket-only` (rooms buttons allowed again) 0;
    `ro-before` (both repairs taken out in the job) 2 sockets; `ro-save-allowed` 1 POST. All four ro jobs exit 0 when that is so
  - run 51123914864, the unbroken build (1b5adcdd, product code of 79a57eff). Wanted: `good-t1-t2`, `good-t3-c1`, `good-k1-s1-n` exit 0 (N5
    and N6 on the old code are in the last one's log), no I3 in `good-seeds-*` (4017-4024) that is not a real fault: look at each
    one that comes, repair the table of `answers.ts` where the walker is wrong; `quick-site` in full (`walks` 8 of 8, `cut` false);
    `focus-*` 40 walks: count those with an I5 against 12 of 199
- [ ] 4 (needs a run on the repairs: bring ctl-m93-paths to m92-gen c20c2d35, m92-log 52b3f8c9, m93-fix d3522d5f; m92-start and
  m92-type are in it) findings 3, 4, 6: N5, N6, B6, B4 (`m93-findings.md`, `explore/paths.json`)
- [ ] 5 `--focus start`: its rate on the old code against the ordinary walk (12 of 199); 20 walks are in `explore-jobs.json`
- [ ] the quick gate in full on a build served as a site; the gates; Claims, Not verified, For the lead of this section

## Review

Independent check, 2026-12-22, of 485c15ea: HOLD. In full: U:/Temp/gsfpv-train4/reviews/m93-paths.md. Runs 51081694273, 51081750536, 51084351898,
51085508686, 51087707366.

- [ ] MAJOR 1: the judge of I3 passes a dead key. `src/explore/steps.ts` `answers` takes any change of the page within 5 s (15 s on GitHub) for the answer. On a
  build where Shift+T does nothing 0 of 9 direct presses were named, nor those of seeds 4017, 4021, 4024: a hint that faded, the store and an input
  note stood for the answer. Repair: judge the known effect of a key; do not count what only goes away, `@store`, or what changes in an equal
  wait without a press. Control: branch ctl-m93-paths-break must be red for Shift+T.
- [ ] MAJOR 2: read-only mode lets a room's WebSocket out (`src/explore-paths.ts`, `ctx.route` sees none): key 9 and Join reached the site 2 of 2. Repair:
  `ctx.routeWebSocket` in read-only mode and the rooms buttons in `NO` of `explore/page.ts`. Control: R1 of review-paths.json on ctl-m93-paths-review.
- Minor: N5 and N6 come again 0 of 3 on both builds; B6 0 of 3 on 79a57eff and 6 of 6 on the repairs; a gate cut short by `--max-loads` is not
  blind; B4 2 of 3 (B5 came first once).
- Holds: the map on 6 points; seeds 4017 to 4076 found the circle, the typing leak and the far start by themselves; M1, M4, M8, M6, M6b, N3, N7, B2, B3 3 of 3;
  a start moved 12 m was named at six steps; no POST left on the live site; the five gates pass; no product code changed.
- For the lead: seed 4062 (70b50d42 at size 2: edit, Generate in the editor, Save, Fly) started 416.67 m from gate 1. Not walked on the repairs.
