# Lane m92-gen (train 7): pressed, and it is generated

The owner's message 92 of 2026-12-21: what a pilot asks for is made, here and now; the page fits the settings to the place and
says in one line what it changed and why. Base 79a57eff.

## Status

- [x] S1 diagnosis: all four cases reproduced on a local release build of 79a57eff, by keys and mouse at 1536x730; causes below;
      what really fits at six places measured
- [x] S2 repair (what was done and measured: "S2, what was done")
- [x] S3 proof (what was run and what it found: "S3, what was proven and repaired")
- [x] The repairs of the review of 58caa18b ("Fix after review")

### S1: the four cases on 79a57eff

Scene d752c7bd at the owner's size (2.297), live's published walls and live's two saved courses, `m92-gen-accept.mjs`, fresh
profiles. Times are with 2 to 5 pages running at once on this machine, so they are upper values; the watch ended at 45 or 60 s.

| Case (his words) | How reproduced (probe case) | What the page did | Cause | Where |
|---|---|---|---|---|
| 1. Gaps 10 to 17 m "cannot be made" | dialog, pro, 10-17, Here, by the saved course (`gaps-pro`) | after 35.6 s: "No course with 10 to 17 m between gates fits here" | Not the room. The generator owns four rigid loops a seed and only rescales them; a pro lap has two hairpins, so its nearest gates are too close for its longest leg. Of 40 seeds 3 have a pro lap that holds 10-17 m at any size on any scan (medium 71 of 200). The open course is one rigid shape too, tried from 4 cells by the drone. The number of gates is never lowered; the answer is a bare refusal | `packages/tracks/src/plan.ts:404` gapsHold, `:428` gapScales, `:1006` loopTurns, `:787` the refusal without a fallback |
| 2. A scene with another author's courses, Shift+G, a circle | saved course on screen, dialog, Add here at another place, medium 7-17 (`add-saved`) | 60 s, no gate, the line went back to an earlier step 19 times | Add here never uses the route planner: it walks (openings x tiers x variants x shares of the mass map x harder levels), and every rung announces "finding the free space" and "placing the gates" again. Each walked course must also splice into the kept ring; from another place none does. The bound is 120 s in the planner and 150 s in the page | `plan.ts:701` and `:724` onStep in the ladder, `:727` joinCourses, `:755` the route skipped with `keep`; `packages/tracks/src/fit.ts:48` FIT_BUDGET_MS; `apps/fly/src/app/builtin/course.ts:619` GENERATE_LIMIT_MS |
| 3. The editor, one course made, add at another place, a circle | editor open, Course menu, Generate, Add here, pro 5-17 (`add-other`) | 60 s, no gate, 17 returns | The same as case 2 | the same |
| 4. "No course of this level fits around the drone" with room around | dialog, pro 5-17, Here (`no-level`) | after 35.2 s the refusal | One course that kept the distances was laid with gate 1 over 10 m from the drone, so the answer turned from "gaps" into "not here"; no near place and no fewer gates are tried | `plan.ts:556` hereHolds, `:787`, `:823` |

Not the cause: `walls.voxels` state "off" with 0 chunks in the reports is the voxel VIEW, not the walls. The generator reads the
collision octree, which was loaded (the page answers from it). The saved courses' gates are not counted as obstacles for Here;
for Add here the kept gates are (occupiedOf), by design. The scale 2.297 is measured right: the same places answer the same in Node.

Found besides:
- Every opening floods the free space again (freeSpace is the largest share of a plan's time in the profile), and the same flood
  is repeated by the compact, wide, open and share passes.
- `plan.ts:1521` keeps an object for every free cell of every tier. High over the city (place open4) Node ended with "heap out of
  memory" twice, and the page stayed silent for 60 s (`high-air`).
- A default beginner ask at open3 went through "free" 8 times and "lay" 23 times and answered "not here" at its limit (60 s, Node).
- The editor error in reports 0002 and 0003 (reading 'layers' at onDisable) belongs to lane m92-start; not met in these runs.

Two other scans, no place chosen (the drone where the scene starts), same build: eb5f51dc (one saved course) and 70b50d42 (none).
Pro 10-17: eb5f51dc refused after 31.5 s, 70b50d42 without an answer at 45 s. Medium 7-17: a course of 7 gates after 26.5 s and
of 6 gates after 43.9 s. So the refusal and the waiting are not special to d752c7bd or to saved courses.

### S1: what really fits (d752c7bd, x2.297)

`m92-gen-fit.ts --most`: the longest chain found (search stops at 24) with every gap in the range, the level's turns and climbs,
a free ball of the opening at each gate and the level's clearance along each leg. A lower bound by the walls alone.

| Place | Beginner 10-17 | Medium 10-17 | Pro 10-17 | Pro 5-17 | Pro 3-8 | 79a57eff, level's own distances (B / M / P) | 79a57eff, 10-17 (B / M / P) |
|---|---|---|---|---|---|---|---|
| savedA | 14 | 20 | 24 | 24 | 24 | 11 / 12 / 13 | 5 / 8 / refused |
| savedB | 15 | 18 | 19 | 24 | 24 | 11 / 8 / 13 | 5 / 8 / refused |
| open1 | 18 | 24 | 24 | 24 | 24 | 11 / 8 / 13 | 5 / 6 / refused |
| open2 (low, a tight place) | 1 | 2 | 2 | 1 | 2 | 6 / 8 / 13 | refused / not run / not run |
| open3 (low, a tight place) | 2 | 3 | 3 | 4 | 6 | refused / 8 / 4 | not run |
| open4 (high) | 24 | 24 | 24 | 24 | 24 | 12 / out of memory / not run | 5 / not run / not run |

"Not run": the run ended on its time limit or on memory. The 13 and 8 gates 79a57eff lays at open2 and open3 stand 0.6 to 2.3 m apart.

### S2, what was done

- `packages/tracks`: `grow.ts` (an open course grown gate by gate from the place, bounded by step counts: the same request lays the
  same course), `adapt.ts` layCourse (as asked; fewer gates; other distances; a near place to 60 m; the most gates any had; else
  the nearest place further off for the one key), `bridge.ts` (Add here at any place: a way of free cells from the kept course,
  first through air with room for a gate at every cell, the whole flown once). Link marker `.c<n>` (generation 5); from = to
  allowed for the distances; the cells of a tier as typed arrays (`plan.ts` layByRoute, the out-of-memory high over the city).
- `route.ts` airTestOf: the route asks the walls as given (flown). `session.collision` is the flown walls
  (`apps/fly/src/session/world.ts:42`), so at Scene size 2.297 every route was pushed off a copy of the scan carried twice.
- Page: the worker runs layCourse for a pilot's press (`press.limitMs` 14 s from the job, the map read counted), sends its first
  course at once (`early`), the watchdog shows it at 19 s from the press; steps analyse / free space / lay, each once. The line
  (`course/adapt-line.ts`, `hook.adapted`) before the start line; the far box flies the drone to the nearest place with room.
  Links and rooms keep planCourse and its long budget; a `g5.` link is laid by layGrown or not at all.
- The dialog: `Gates` field (`data-testid=gen-count`, 4 to 40, the level's number shown, Reset), remembered in `course.count`
  (the 97th setting); the level's number left as shown is a plain ask (the course it always got).
- The record: `apps/fly/src/course/gen-record.ts` (8 entries: asked, place, tries, changed, end, ms), the report's field
  `generator` (`app/diagnostics.ts`, 3 lines; listed to the pilot as `fb.diag.generator`).
- Node, layCourse at the six places with 14 s (`m92-gen-fit.ts --lay`): every ask laid (pro and medium, the level's own, 10-17,
  3-8; Add here at open1, open2, open3, open4, savedB); 2 to 17 s with six processes at once. Page, one build, six cases: 5 PASS
  (savedA 10-17 in 18.8 s, open2 20 gates: 7 laid with the line, open3 7-17 with the line, open1 Add, open4 3-8); the key case
  failed by the probe (it focused the Here button, so Enter pressed that button: fixed in the probe).
- Not done: one memo of the free spaces for a plan (left list item 1 of S1's plan; time only, the press is bounded without it).

### S3, what was proven and repaired

The first matrix run passed, but its table showed three faults the probe did not ask about. Repaired, each with a test:
- "Room here for 14" was said at open1 and open4 where 24 gates have room: one search ended early. When the pilot's own number is
  not reached, up to 8 other searches (seeds) look at the same place and distances; when the first finds some gates but under the
  level's least, 3 others look before the distances change (`adapt.ts` MORE_SEEDS, RETRY_SEEDS). Node, 20 gates at 10-17 m: all 20
  in 7 of 12 asks (medium and pro at six places), at open1 pro 15; the two low tight places get closer gates.
- At open3 the course was laid on the roof 30 m over the drone and no line said so: "here" was the distance over the ground.
  Now it counts the height (`grow.ts` HERE_M 12 m, `adapt.ts` awayOf, near places sorted by it), and a planner's lap that is not by
  the drone does not replace a grown course that is. This one rule also changes a plain ask: where the planner's lap stood over
  12 m from the drone and a course by the drone exists, the pilot gets the one by the drone.
- The page's watchdog ended at 19 s, too near 20 on a busy machine: now 17 s (the worker 13 s).
The probe now measures the distances between gates, gate 1's way from the drone (the height counted) and the kept gates itself, and
a page that freezes ends its case instead of the probe's wait. The five runs were made again from zero on the last code.

## Claims

1. The owner's four cases reproduce on 79a57eff and are gone here. `node tools/bench/scripts/m92-gen-accept.mjs
   http://localhost:<port>/en <out.json> s1`: 7 of 7 PASS on this branch (4.1 to 16.4 s); 0 of 7 on live (79a57eff, 7 page loads,
   read only, 2026-12-22); 0 of 7 on a local build of 79a57eff (S1).
2. Every press ends within 20 s with a course on the screen and, when it was changed, the line. The same command without `s1` (6
   places x key, 10-17, 7-17, 3-8 m, 20 gates; the editor's Add here at 3 other places), 5 runs: 165 of 165 PASS, the slowest 17.6
   s, no progress line went back, gate 1 at most 11.6 m from the drone where no line says otherwise. On 79a57eff's page: 3 of 33.
   evidence/2026-12-21/m92-gen/s3-accept.json.
3. The bounded press, the order (fewer gates, other distances, a near place), the height, the number of gates, the links, the line
   in four languages, the record: `npx vitest run packages/tracks/test/m92-adapt.test.ts tools/bench/test/m92-gen-press.test.ts`,
   17 PASS. neg_control against 79a57eff: NEG OK (the old worker needs 18.2 s where 11 are allowed and has no fitted answer); the
   height rule against the commit before it: NEG OK.
4. The planner's quality is that of 79a57eff. `gen-quality.ts --set full --versions head,ref:79a57eff --no-ledger` (6 scans, 25 min):
   its own verdict is FAIL with 31 breaks of the thresholds, and 79a57eff has the same 31, kind by kind and scan by scan: they are
   older than this lane and are not repaired here. Every other number of the six scans is the same but the seconds; on 887f27aa
   the mean rank is 0.94 (0.93), and the farthest gate 1 of a beginner's Here course 9.87 m (9.01 m; the limit is 10).
   evidence/2026-12-21/m92-gen/s3-gen-quality.json. This tool asks planCourse; the pressed course (layCourse) is held by claim 2.
5. The refusal of 10-17 m was not for lack of room. `npx tsx tools/bench/scripts/m92-gen-fit.ts <out.jsonl> --most`: 24 gates at
   savedA where the old page answers "no course".
6. The live check of lane m90-gen still passes on this page: `m90-gen-accept.mjs`, 6 of 6 steps.

7. Gates typecheck, vitest, api-unittest, architecture, i18n, b18: all PASS on 97df52e4 (2026-12-22); after it only this file, one
   evidence file and the scan set of gen-quality changed, B18 run again on them.

## How a pilot uses it

The pilot presses Shift+G (or Generate in the editor), sets the level, the distances and now the number of gates, and builds.
A course is on the screen within 20 s. When the place has no room for what was asked, the course has fewer gates, closer gates or
stands a little away, and one line says what was changed and why ("Asked 20 gates: room here for 7, built 7. ... For more: another
place or another scene."). When not even 4 gates fit within 60 m, the box names the nearest place with room and its one button
flies the drone there and builds.

## Not verified

- No person, phone or real controller took part. His exact places are not in the reports, so six places of the scan stand in.
- Times were taken with 3 pages at once on this machine; a much slower computer was not tried. There the watchdog shows the first
  course found at 17 s; if none was found by then the press still ends with the
  old line that the course could not be made (text `course.failed`): not met in any run here.
- The same seed can end at another course on a slower machine (the clock decides how many searches are made). The link always
  names the course that was laid, and lays that one.
- The flight reference is 9cb46a35... (sim-core 0.3.0 and later); the 1d01ca5b... of the lane's brief is the 0.2.0 value, kept in
  the same test. Neither was touched: no flight, input or collision file changed.
- The picture was taken in the case "20 gates at open2" only: gate 2 stands by the drone, the course line runs through it, the
  arrow says START 3 m, the line over it says "Asked 20 gates: room here for 8, built 8 ..."; nothing lies over another thing.

## For the lead

Gen-quality ran without the ledger (two versions compared); `tools/bench/gen-quality/set.json` got the places of this week's sixth
scan, ba7aa29d.

Page only: no API file, no rooms, no nginx, no sound package. Pictures: U:/Temp/gsfpv-train7/shots/m92-gen.png.

The live check to add to deploy/live-checks.sh, after m90-gen-accept (7 cases, about 2 min, read only: every request but GET, HEAD
and OPTIONS is aborted and listed, no save button is pressed; on 79a57eff it is 0 of 7):

    run m92-gen-accept locked env JOBS=2 node scripts/m92-gen-accept.mjs "$SITE/en" "$OUT/m92-gen-accept.json" s1

What the pilot now sees, by case:
1. Distances 10 to 17 m: a course at 10 to 17 m (12 gates by the saved course, 10 s).
2. Shift+G at another place over somebody's saved course: a course, or his part added, in 5 to 10 s; the steps go forward only.
3. The editor, Generate, Add here at another place: the part is added in 4 to 7 s, the kept gates stay where they were; the line
   says that the course is now flown once.
4. "No course of this level fits" with room around: a course in 14 s, and the line says which distances the place has room for.

Files other lanes may touch too: `apps/fly/src/app/diagnostics.ts` (one field `generator` and its import; lane m92-log),
`packages/prefs/src/defs/course.ts` and `packages/prefs/test/defs.test.ts` (the 97th setting, `course.count`: a lane that adds a
setting too changes the same count), `packages/i18n/locales/fly/course/*.json`, `packages/i18n/locales/fly/feedback/*.json`.
The error at 16:52:44 in the reports ('layers' at onDisable) is lane m92-start's; not met in any run here.
To know: a course a press fitted is named by a "g5." link; the code of 79a57eff does not read that form (its REQUEST_RE takes g2 to
g4), so such links need this page. What a page before it shows for one was not run.

## Fix after review

The review held 58caa18b with four findings and one seen once. Where this section and the parts above differ, this one is right.

- [x] 1. No press ends with fewer gates than it had found (`packages/tracks/src/adapt.ts` lapBeats): the planner's lap takes the
      grown course's place only when it has the level's least gates and no fewer than the grown one.
      A search that finds nothing at the drone's place gives way after a share of the time (`grow.ts` `late`): one took 9 of 12 s.
- [x] 2. The course editor says what was changed on its own line, whole, in as many rows as it needs, on small views too; it stays 8 s
      at least, then to the next action (`top-bar.ts` tellWhole, `line-hold.ts`). Why nothing came is said there as well.
- [x] 3. The look further off comes before the planner and has 30 % of the time for itself; off the scan the planner is not asked at
      all. The page has the offer before the planner begins, for its watchdog (`onFar`).
- [x] 4. A room names the course that was laid: `hook.request` is the fitted request once the course is shown, `hook.link` its link with
      the Add here parts. A lap whose search the clock ended carries where it ended (`plan.ts` nextPart, `CourseRequest.cut`, the
      link's last mark `.t<n>-<n>`), so its link and a guest lay that very lap without a clock; `rooms/race.ts` reads `g5.` and the parts, `hook.adopt` lays the parts in turn.
- [x] 5. Add here: when no part of the asked size joins, a part of 4 gates by the kept course's last or first gate; when none joins
      either, the line that says that (`course.addNone`), never "no gate fits" and never an offer that would replace the kept course.
- [x] Found by the first cloud run: a press waited for the scan's mass map without a bound and took 21.1 s on a machine of 4 cores.
      It now waits 7 s (`PRESS_MAP_MS`), then lays without the map (its link says `.n`); the watchdog ends at 16 s, not 17.

### Claims after the review

1. `m92-gen-accept.mjs`, three runs of all 51 cases on GitHub's machines (run 51068641163, commit bcaa1c44): 153 of 153 PASS, the
   slowest press 15.5 s. The same probe on 58caa18b (run 51051897710): 1 of 12, the one being a plain Shift+G in a room whose lap was
   not cut that time. evidence/2026-12-22/m92-gen/fix-accept.json. By finding, head against 58caa18b:
   - place b, beginner, 6 presses: 10, 9, 11, 11, 11, 7 gates (1, 1, 4 and 1);
   - the editor's line, 844x390 too: read on the screen by its size, nothing over it, nothing cut, still there 4.5 s and a click later
     (0 x 0 in 3 of 3);
   - [220, 40, 20] and [420, 40, 20]: the offer after 3.1 to 4.1 s, its button lays 8 to 11 gates in 13.9 to 15.4 s, 6 of 6 (no offer
     at one, a course of 2 gates from the button at the other);
   - the guest's course is the host's gate by gate, 15 of 15, a course with an Add here part included (3 of 4 differ).
2. `npx vitest run packages/tracks/test/m92-fix.test.ts tools/bench/test/m92-gen-room.test.ts tools/bench/test/m92-gen-press.test.ts`:
   all PASS. neg_control against 58caa18b: NEG OK, 14 of the 19 tests the first two files had then failed there; place b with the
   planner's time pinned: 7 gates where 11 were found. A lap the clock ended is laid again gate by gate from its link, on the test
   field and at place b; without the marks the same ask lays another (12 gates for 9).
   One older test changed: `forbid.test.ts` asked a plan cut by its clock for a link ending in `.m2`; it now asks for `.m2.t...` and
   that the link lays the same gates without a clock.
3. The planner alone lays what 79a57eff lays: gen-quality quick on bcaa1c44, 36 of 36 courses equal, 0 breaks, PASS. The full set was
   run before the `.t` marks were added: 33 breaks (79a57eff 34), the same kind by kind but one over-long plan that only 79a57eff had.
4. gen-quality now asks a press too: `--versions press,press:58caa18b`, full set, 216 courses each: all 216 laid, none under 4 gates or
   under what was found (58caa18b: 30 such presses, 2 without a course). No level worse than on 58caa18b by breaks: beginner 85
   (87), medium 36 (38), pro 24 (32). evidence/2026-12-22/m92-gen/fix-gen-quality.json.
5. Gates typecheck, vitest, api-unittest, architecture, i18n, b18: all PASS on the commit that holds this text. The flight's reference
   hashes stand (`a6-reference.test.ts`); no flight, input or collision file changed.

### Not verified after the review

- No person, phone, real controller or graphics card took part: pictures of the drawn scan cannot be judged on those machines.
  Two pictures of the editor's line were looked at (1536x730 and 844x390): the bar grows, the page's top row stands under it.
- The room cases ask rooms/race.ts and `hook.adopt` with the page's own hook; no room service and no second pilot took part.
- A press is not as good as the planner with its 120 s: 145 breaks on the full set where the planner alone has 33. Most are lengths and
  numbers of gates outside the level's rules for a lap. On 39e63ce9 14 % of a press's gates stand on badly scanned ground (the planner:
  none; 58caa18b: 15 %), because `grow.ts` MAP_STEPS goes from the full map straight to no map. Older than this repair, not repaired here.
- No case in the cloud ended with a lap the clock had cut, so its `.t` link was proven in Node only, not on the page.
- With little time a press may lay fewer gates than a longer search would (place b: 7 to 11; 20 gates asked at open1: 13 to 15). The
  line names what this press found.
- `fix-editor-bar-overlap.mjs` and the editor's other probes were not run again.

### For the lead after the review

- To decide: whether a press may stand on badly scanned ground when the well scanned part has no room (the first point above). The
  planner's own steps (1, 0.5, 0.25, none) in `grow.ts` would keep more gates off it and cost search time; not tried.
- Page only, as before: no API file, no rooms, no nginx, no sound package. No new text. The gitlink of packages/sonic-fpv is 9ac7876d.
- The room service takes ids of up to 64 characters (`apps/rooms/protocol.py` COURSE_RE). A course with an Add here part laid with the
  mass map has about 66: the room then keeps the course it had, and no guest is given another one under a wrong name (before, guests
  got the added part alone). To carry such courses, raise the limit there and in `rooms/race.ts` together: a deploy of rooms.
- Live check: the `s1` line above stands; the review's cases as a second line (11 cases, about 8 min, read only):

      run m92-gen-fix locked env JOBS=1 node scripts/m92-gen-accept.mjs "$SITE/en" "$OUT/m92-gen-fix.json" fix

- gen-quality has the versions `press` and `press:<sha>` (`tools/bench/src/gen-quality-press.ts`): what a press lays, under the same thresholds; a press
  that ends with fewer gates than it had found counts as a crash.
- The branch `lane/ctl-fix-m92-gen` on GitHub and the worktree U:/Temp/gsfpv-train7/fix-m92-gen/ctl are the negative control's.

## Review

Second independent check, head f89701dd: HOLD. The review's own runs: 51091982927 (its probe, 38 cases), 51092739608 (the acceptance,
51 cases three times: 152 of 153), 51092030518 (both on 79a57eff: the acceptance fails 10 of 10 cases asked).

- [x] 1. (Second fix, S1.1 to S1.3) Blocker: a plain Shift+G lays a worse course than 79a57eff. Scan 39e63ce9 at its start, beginner, on the page: 5, 5, 5 gates in
      13.4 s against 12, 11, 12. In Node: 5 gates in 13 s against 12 to 13 in 4.3 to 6.1 s, 4 of 4. In this lane's own tables, of the 144
      asks 79a57eff ends within 13 s a press lays fewer gates in 55 and puts more on badly scanned ground in 12. So it is not the
      price of the 20 s, as "Not verified after the review" says. `packages/tracks/src/adapt.ts:383` gives the planner what the
      grown searches left, `plan.ts:786` lets its laps use 0.4 of that. A gate for it: gen-quality `press` against `ref:79a57eff`.
- [x] 2. (Second fix, S1.4) Major: place b was refused once more ("Not even a course of 4 gates fits within 60 m", b-key#3): one search took 7.9 s and no
      near place was tried. `packages/tracks/src/grow.ts:306` asks the clock between restarts only.
- [ ] 3. (Lane m94-save's work) Minor: `rooms/race.ts` courseFor names another course in a proposal when the course's id is over 64 characters.
- [x] 4. (Second fix, S1.5) Minor: r2 [-16.4, -32.8, 19.4], 10 to 17 m, pro: "room here for 1 to 5 m" where 4 to 17 m was laid for medium.

Repaired and seen by the review: the editor's line, the offer off the scan, the guest's course (7 of 7), Add here (8 of 8).

### Third check, head c20c2d35: HOLD

Its own runs: 51118002724, 51119799478, 51124351900 (the head, 104 cases), 51119737491 (79a57eff), 51118747401 (unit suite, typecheck).

- [ ] 1. Major: 7a475d38 at its own start, a plain beginner press: 1 of 24 refused on the page ("No gate your drone passes fits at Scene size
      x1"), the others 4 to 7 gates; 79a57eff lays 11 to 12 there in 19 to 36 s. Node, two workers: 1 of 6 refused on this computer, 4 of 6 with
      the clock twice as fast. `packages/tracks/src/adapt.ts:345`, the box `apps/fly/src/app/builtin/course.ts:866`.
- [ ] 2. Minor: the lines "room here for 4" and "No room by the drone" there, where 11 to 12 gates fit by the drone.
- [ ] 3. Minor: with one core the same press is refused more often (Node, clock twice as fast: beginner 6 of 7, medium 4 of 7). `adapt.ts:364`.
- [ ] 4. Minor, to be told: on a scene with a size other than 1 an older g4 link can lay other gates than on 79a57eff (`route.ts:359`, the repair is right).

Seen repaired: the second check's 1 (the site's very gates in 8 of 8 same requests on three scans), 2 at place b (10 of 10), 4. Held: the link
and the guest 23 of 23, Escape 4 of 4, Add here and the editor's add at six new places, the progress line in 104 cases.

## Second fix

The second review held f89701dd with a blocker, a major and a minor for this lane (its finding 3 is lane m94-save's work). Where this section
and the parts above differ, this one is right.

- [x] S1.1 Blocker: a plain Shift+G gets the course the site lays whenever that is ready in the press's time. Two workers lay it at
      once (`apps/fly/src/course/press-parts.ts`): the site's planner with the whole time and the shares of its own 120 s
      (`adapt.ts` layPlan, `FitDeadline.sharesOf`), and the grown course beside it (layGrowing), taken only when the planner ends without
      one or under the level's least (pickLaid). One progress line, the planner's. A page with one core has one worker (layCourse): a grown
      course for at most 30 % of the time, then the planner; the planner first was measured there and left nothing (it ran 8 s past its share).
- [x] S1.2 A course grown without the map is taken only while no course by the map exists, near places included, and never before a
      planner's of 4 gates or more. Its link says so (`.n`); before, one request tried both.
- [x] S1.3 Add here asks as many gates as the site's own walk adds (medium 14, it was 8). Found by the new gate: 17 of 27 were short by 2 or more.
- [x] S1.4 Major: a search looks at the clock at every gate place, not between restarts only; every near place still to be tried has its
      part of the time, 0.4 s at least. The scan is read while the press waits for the mass map (it took 5 s of a slow machine's 13).
- [x] S1.5 Minor: a step between the distances asked and the smallest (10 to 17 m: 6, then 3, then 1). The line says how many gates fit
      at the distances built, no more that only those have room.
- [x] S1.6 The gate: `gen-quality --against ref:<site>[,press:<sha>]`, exit 1 when a press is worse than the site.
- [x] S2.1 Found by the first page run and repaired: a press whose mass map comes late (over 7 s) began its planner after the wait, with 6 s,
      and without the map the planner needs up to 9: 39e63ce9, beginner, 6 gates 2 to 3 m apart where the site lays 11. Now a third worker plans
      without the map from 0.5 s after the press on (`press-parts.ts` SparePlan, `progress.ts` PRESS_SPARE_MS). A map in time ends it unheard;
      when the map is given up its course is the planner's part, mostly ready by then (the press ends at 7 to 8 s).
- [x] S2.2 Page runs on GitHub's machines (5 of 5 used): 9ad47762 (79 of 80), the head, the late map on 9ad47762, the site 79a57eff, the time of the map's read.
- [x] S2.3 The six gates, each PASS on c8b72411 (after it only this file and evidence changed; b18 on the final tree).
- [x] S2.4 Claims, numbers, "For the lead", the cost line.

### Claims of the second fix

1. `cd tools/bench && npx tsx src/gen-quality.ts --set full --scans 70b50d42,39e63ce9,eb5f51dc,887f27aa,2f1ddf5f,ba7aa29d --against
   ref:79a57eff,press:f89701dd --no-ledger`: PASS on c644b35f (after it only the line's text and tests changed), 0 breaks, 144 asks 79a57eff ended within 13 s. The same for the quick set (22 asks).
   The same with `--versions press:f89701dd`: FAIL, 6 breaks (fewer gates by 2 or more in 14 of 32, 18 of 58 and 9 of 54 asks; 38
   gates on badly scanned ground, the site none). evidence/2026-12-22/m92-gen/fix2-gen-quality.json. The rows of 79a57eff and f89701dd are the first repair's own (its source is the same).
   On that set every plain ask 79a57eff ended in 13 s has the same number of gates and the same lap as there.
2. Place b, beginner, the clock three times as fast as this computer's (`tools/bench/scripts/m92-gen-slow.ts`): 20 of 20 presses end with 5 to 11
   gates with 13 s, and 20 of 20 with 6 s (the map read took the rest). Every course's link lays the same gates again.
   f89701dd with 6 s, the same 20 seeds (`TRACKS=`): 7 refused, most others 4 to 6 gates, one link that lays another course.
3. `npx vitest run packages/tracks/test/m92-fix.test.ts packages/tracks/test/m92-adapt.test.ts tools/bench/test/m92-fix2.test.ts
   tools/bench/test/m92-gen-press.test.ts tools/bench/test/m92-gen-room.test.ts`: PASS. neg_control against f89701dd: NEG OK, 8 of the 9 new
   tests of packages/tracks fail there (13 gates where the site lays 16; the clock asked twice in a whole restart). The ninth, the
   near places on a slow machine, passes there too: claim 2 is what proves that repair.

4. The page, on GitHub's machines (4 cores, no graphics card), run 51113190018 of c8b72411: 191 of 191 PASS, the slowest press 16.6 s, no
   progress line went back. In it: the 51 cases 3 times; place b 23 times (5 to 11 gates, 13.7 to 16.6 s, none refused); a plain Shift+G by
   the mouse at 39e63ce9's own start, 3 levels 3 times each with the map as it came and 3 times each with the map 9 s late: 18 of 18 laid
   the very course the site's planner lays for that request. The guest of a room got the host's gates in 15 of 15.
   `node tools/bench/scripts/m92-gen-accept.mjs <release> <out.json> all`, with `SCENE=39e63ce9` the cases `site-*` and `late-*`.
5. The control: the late map cases on 9ad47762 (run 51113271547): beginner 0 of 3, 5 gates where the site lays 11 or 12; medium and pro 6 of 6.
   The site's own times there (79a57eff, run 51109759580): 9 to 15 gates in 2.9 to 4.7 s; the head with the map in time: 12 to 15 in 4.9 to 7 s.
6. The workers of a press do not make the map late: with every file at the CDN its read takes 2.0 s beside a press and 1.7 s without one (62 reads
   on 8 machines, in turn, run 51115768243). It was late only where a file was not at the CDN yet (2 reads, 14 and 16 s).
   All of 4 to 6 in evidence/2026-12-22/m92-gen/fix2-accept.json.

79a57eff -> this head, the asks 79a57eff ended within 13 s (Add here: the gates it added):

| scan | level | asks | courses | gates | mean s | gates on bad ground |
|---|---|---|---|---|---|---|
| 70b50d42 | beginner | 5 | 5 -> 5 | 59 -> 59 | 7.4 -> 7.1 | 0 -> 0 |
| 70b50d42 | medium | 11 | 11 -> 11 | 118 -> 120 | 5.6 -> 4.5 | 0 -> 0 |
| 70b50d42 | pro | 7 | 7 -> 7 | 94 -> 120 | 6.8 -> 5.1 | 0 -> 0 |
| 39e63ce9 | beginner | 6 | 6 -> 6 | 66 -> 65 | 7.6 -> 8.4 | 0 -> 0 |
| 39e63ce9 | medium | 12 | 12 -> 12 | 110 -> 106 | 6.9 -> 7.4 | 0 -> 0 |
| 39e63ce9 | pro | 12 | 12 -> 12 | 145 -> 168 | 5.7 -> 6.2 | 0 -> 0 |
| eb5f51dc | beginner | 11 | 11 -> 11 | 122 -> 128 | 5.5 -> 5.1 | 0 -> 0 |
| eb5f51dc | medium | 12 | 12 -> 12 | 130 -> 132 | 3.6 -> 4.2 | 0 -> 0 |
| eb5f51dc | pro | 12 | 12 -> 12 | 168 -> 186 | 4.6 -> 4.7 | 0 -> 0 |
| 887f27aa | medium | 4 | 4 -> 4 | 38 -> 38 | 10.9 -> 10.4 | 0 -> 0 |
| 887f27aa | pro | 6 | 6 -> 6 | 85 -> 85 | 7.5 -> 7.0 | 0 -> 0 |
| 2f1ddf5f | beginner | 4 | 4 -> 4 | 42 -> 42 | 7.3 -> 6.7 | 0 -> 0 |
| 2f1ddf5f | medium | 7 | 7 -> 7 | 77 -> 75 | 4.6 -> 6.3 | 0 -> 0 |
| 2f1ddf5f | pro | 6 | 6 -> 6 | 103 -> 103 | 5.4 -> 5.3 | 0 -> 0 |
| ba7aa29d | beginner | 6 | 6 -> 6 | 66 -> 68 | 3.8 -> 4.2 | 0 -> 0 |
| ba7aa29d | medium | 12 | 12 -> 12 | 127 -> 129 | 3.7 -> 3.8 | 0 -> 0 |
| ba7aa29d | pro | 11 | 11 -> 11 | 152 -> 174 | 5.4 -> 4.8 | 0 -> 0 |

### Not verified after the second fix

- No person, phone, real controller or graphics card took part; pictures of the drawn scan were not judged (GitHub's machines have no card).
- Place b: the site lays 12 gates there and takes 16.6 to 18.3 s on the same machines, longer than a press has; the press lays 5 to 11 in up to
  16.6 s. So a pilot who would have waited gets fewer gates there than before: the price of the limit, not of a fault.
- A course laid because the map was late may use badly scanned ground: its gates there were not counted on the page. The site waits for the map.
- The page with one core (one worker for all) ran in Node only.
- gen-quality's full set was not run again after c644b35f: packages/tracks changed only in what the line is told (`changed.gaps.gates`).
- Two medium asks of 58 stay short of the site by 2 or more, both Add here: one on 39e63ce9, one on 2f1ddf5f (allowed: a twentieth).
- The planner looks at its clock between its lays only and may end after 13 s; the page's watchdog ends the press at 16 s with the grown course.
- Presses 79a57eff needs more than 13 s for (63 plain asks of the set): the press lays 681 gates where the site lays 739 in up to 120 s
  (f89701dd: 587, 16 of them on badly scanned ground; now none), and none under 4 gates (the site: 4).

### For the lead after the second fix

- Page only: no API file, no rooms, no nginx, no sound package. Four texts changed (`course.adapt.gaps`), no new key. The gitlink is 9ac7876d.
- Files outside the first repair's: `apps/fly/src/course/press-parts.ts`, `packages/tracks/src/fit.ts` (a field), `tools/bench/src/gen-quality-against.ts`,
  `gen-quality-core.ts` (a field), `tools/bench/scripts/m92-gen-slow.ts`.
- S2 added to them: `course.ts` startSpare, `progress.ts` PRESS_SPARE_MS, the probe's `late-*` cases. No new text.
- The a6 hash: a6-reference.test.ts passes with both its hashes; 9cb46a35... is today's, 1d01ca5b... (the prompt's) the one with propWash 0.
  No flight, input or collision file changed in this lane.
- Live checks after the ship: `m92-gen-accept.mjs https://gsfpv.flyreelstudio.eu/en <out.json> b-key` and with SCENE=39e63ce9 `site-beginner`.
- Control branches (pushed, not for the merge): ctl-fix2-m92-gen, ctl-fix2-late-m92-gen, ctl-fix2-map-m92-gen; work copies under the temp folder.
- One step differs from the prompt: with one worker alone the grown course goes first, for 30 % of the time (S1.1 says why).

## Third fix

The third check held c20c2d35 for one major (its finding 1) and two minors for this lane. Where this section and the parts above differ,
this one is right.

- [x] S1.1 Major: a press without a course at its limit goes on instead of refusing (`FitDeadline.more`, `adapt.ts` moreRounds, `press-parts.ts`
      longer): the planner is not ended while it has nothing, short searches with other seeds go on beside it, the first course of
      either ends the press, the hard end is 60 s from the press. The same progress line says so, and that Escape stops it.
- [x] S1.2 Major, the words: a refusal says whether the search was finished or the time ended it (`timeOut`); only the first is "no gate fits".
- [x] S1.3 Minor: one worker: what a part leaves goes to the other, and the press goes on past its limit there too.
- [x] S1.4 Minor: the lines gates and moved name what was built, not how much room there is; four languages.
- [x] S1.5 The vitests of both sides (neg_control against c20c2d35: NEG OK, 13 of 14 fail), the Node runs: 0 of 60 refused.
- [x] S2.1 The page runs on GitHub's machines (3 of 3 used): 51140102029 and 51147763562 the head, 51147832552 the control on c20c2d35.
- [x] S2.2 gen-quality, the quick set: exit 0, 0 breaks against 79a57eff.
- [x] S2.3 The six gates: all PASS (typecheck, vitest with 4 workers, api-unittest, architecture, i18n on 0a553f2d; b18 on the final tree).
- [x] S2.4 Claims, numbers, "For the lead", the cost line.

### Claims of the third fix

1. A plain press at 7a475d38's own start is never refused. By the mouse and keys on GitHub's machines (4 cores), beginner, new page each:
   48 of 48 laid, 4 to 13 gates, the slowest 16.5 s (run 51140102029). The same with four busy loops on the four cores: 24 of 24 laid, 4 to 5
   gates, the slowest 27.0 s, 5 of them after 20 s (run 51147763562). The control, the same probe and load on c20c2d35: 16 of 24 refused with
   "No gate your drone passes fits at Scene size x1" (run 51147832552).
   `SCENE=7a475d38 node tools/bench/scripts/m92-gen-accept.mjs <release> <out.json> 'tight-beginner#1,...'`; evidence/2026-12-22/m92-gen/fix3-accept.json.
2. The same in Node (`tools/bench/scripts/m92-gen-tight.ts`), 12 seeds a row, 0 of 60 refused, every link lays the same gates:

   | workers | clock | gates | slowest s | after 20 s |
   |---|---|---|---|---|
   | two | x1 | 4 to 6 | 17.0 | 0 |
   | two | x2 | 4 to 5 | 30.0 | 3 |
   | two | x3 | 4 | 47.4 | 7 |
   | one | x1 | 4 | 23.3 | 3 |
   | one | x2 | 4 | 34.4 | 8 |

   evidence/2026-12-22/m92-gen/fix3-tight-node.json. On the page with one core (`tight-one`): 3 of 3 laid, 14.3 to 22.0 s.
3. Past the limit the same box says "This place is tight: it takes up to a minute. Key Esc stops it." (seen at 15.8 to 16.0 s); its percent never went
   back and its text never stood still for more than 2.2 s in any case.
4. The hard end (`tight-hard`, the workers' courses withheld from the page): the press ends at 59.9 s, the box says that no course was found in the
   time, never that none fits, no course worker stays, and its button lays a course (8 gates).
5. Escape at 25 s (`tight-esc-held`, 2 of 2; the courses withheld until the key, let through from it on): 3 and 2 course workers ran, none 3 s
   later, nothing came in the next 40 s, and the next press laid a course.
6. A course laid after 20 s is the same from its own link and at a room's guest: 6 of 6 on the page (5 with two workers, 1 with one).
7. The other places as before, 4 presses each: 39e63ce9 11 to 14 gates in 3.8 to 6.6 s, d10c5638 8 to 13 in 3.1 to 10.7 s, place b 11 to 13 in
   12.4 to 13.5 s.
8. `cd tools/bench && npx tsx src/gen-quality.ts --set quick --against ref:79a57eff --no-ledger`: PASS, exit 0, 0 breaks, 22 asks the site ended
   within 13 s: gates 257 -> 283, none on badly scanned ground. The rows of 79a57eff, times too, are the second fix's (its source is the same).
   evidence/2026-12-22/m92-gen/fix3-gen-quality.json.
9. `npx vitest run packages/tracks/test/m92-fix3.test.ts tools/bench/test/m92-fix3.test.ts`: PASS; neg_control against c20c2d35: NEG OK, 13 of 14 fail there.
10. Add here is as on c20c2d35: 6 of 6 asks on 887f27aa, the two versions run side by side, lay the same number of gates with the first new one at
   the same place (`--scans 887f27aa --anchors add --versions press,press:c20c2d35`).
11. The six gates PASS (S2.3); after 0a553f2d only this file and evidence changed.

### Not verified after the third fix

- No person, phone, real controller or graphics card took part. The box was held to be on the screen by its place, not by a picture of the scan.
- Escape at 25 s in a press that was still searching by itself: not met. In two jobs with busy cores (28 presses) none ran 25 s: from
  the fourth on the presses of one page took 5.5 to 11.6 s. The case that passed withholds the workers' courses to reach 25 s.
- The hard end was reached by withholding too. No press of the 72 on the page or the 60 in Node came to it by itself; the longest took 47.4 s.
- gen-quality's full set was not run again; the quick set has two scans. 7a475d38 was not compared with the site there.
- In the quick set two asks of Add here on 887f27aa (medium and pro, wide) break the set's own limit of 10 m for gate 1, as they did in the second
  fix's run and as c20c2d35 does. The medium one was 23.0 m in one run and 10.2 m in the next: the clock decides which part is found.

### For the lead after the third fix

- Page only: no API file, no rooms, no nginx, no sound package. The gitlink is 9ac7876d; request.ts, the readers of a course's id and rooms/race.ts are untouched.
- Finding 4, told: on a scene with a size other than 1 an older g4 link can lay other gates than 79a57eff did, because the route now asks the
  walls as flown (`packages/tracks/src/route.ts`), where before it asked a copy of the scan carried twice.
- The price of the choice: the first course ends a longer press, so on a slow computer a tight place gives 4 to 5 gates where the site gives 11 to 12
  after 19 to 48 s. In Node the short searches were first in 60 of 60, never the planner; the page's rows do not say which was.
- New texts: `course.gen.longer`, `course.gen.timeNone`; changed: `course.adapt.gates`, `course.adapt.moved`. Four languages each.
- The a6 hash: a6-reference.test.ts holds both its hashes (1d01ca5b... with propWash 0, 9cb46a35... today's). No flight, input or collision file changed.
- Live check after the ship: `SCENE=7a475d38 node scripts/m92-gen-accept.mjs https://gsfpv.flyreelstudio.eu/en <out.json> 'tight-beginner#1,tight-beginner#2'`.
- Control branch, not for the merge: ctl-fix3-m92-gen (pushed as lane/ctl-fix3-m92-gen); its work copy is under the temp folder.

## Cost notes

- Third fix S2: the first page run was already made by a run that was cut, found by the workflow's list, not by the status file. Cheaper: write a run's
  number into the checklist when it starts. Four busy loops in a job made the fault come in 16 of 24 presses, where a quiet machine showed 1 of 24.
- Third check: the lane's gate on two scans it had not used (7a475d38, d10c5638) found the refusal; then 24 presses of one case on the page
  proved it. Cheaper: start with new scans in Node, and read the asks the site needs more than 13 s for, which the gate leaves out.
- Second fix S2: one page run of 12 jobs found the late map that Node could not show; the cause took one Node table (limits 120, 13 and 6 s,
  with and without the map). Cheaper: make the network's luck a case of the probe (`lateMs`) before the first run, not after it.
- Second fix S1: `gen-quality --against` paid at once: it found the short Add here nobody had reported. The whole set takes 9 min; `--anchors
  add` alone 1 min. Cheaper: copy the old versions' rows files into the new out folder. neg_control wants `npx.cmd`, not `npx`: with
  `npx` it ends at once without a NEG line.
- Second review: comparing the lane's two quality tables course by course (a minute) found the blocker; do that before any page run.
- Fix after review: gen-quality took the most time (four runs, over an hour of waiting). Its press version found that the first
  repair dropped 53 of 227 laps, which 153 of 153 page cases had not shown. Cheaper: ask it for the press on the quick set first.
- The six gates take over 20 minutes (vitest alone 1050 s): start them in the background with a long limit; a first run was stopped at
  the 20 minute limit without a result.
- S3: the matrix (5 runs, 25 min) was run twice, because its first table showed faults no check asked about. Cheaper: read the
  numbers of one run (distances, places) before starting the other four, and measure in Node (`--lay`) before a build.

- S2: the page wiring was the most calls; one build a stage means the last adapt changes were measured in Node only.
- S1: reading plan.ts whole took the most; the table above names the lines, S2 needs only those. The page probe needs one browser
  a case (tabs of one headless browser starve each other) and live's walls from /walls/d752c7bd/v1/, not the CDN. A release build
  took minutes: start it in the background. The base build is kept in U:/Temp/gsfpv-train7/m92-gen/dist-base (walls inside).
