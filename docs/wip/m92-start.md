# Lane m92-start (train 7): the flight starts at the START gate as the pilot left it

The owner's message 92 of 2026-12-21: in the editor he edited the START / FINISH gate, pressed fly, and the drone was far from the
scan. Rule: a pilot who edits the start and presses fly starts at that start, facing through it, every time. Base 79a57eff.

## Status

- [x] S1 diagnosis: reproduced on a local release build of 79a57eff with live's walls and courses of d752c7bd; tables and causes below
- [x] S1 rest: two other scans at a size far from 1, and a controller left armed while he edits (cause 0, the kilometres)
- [x] S2 repair (7b1ebae7, 8f363f71, 0ef30327): the drone waits at START while the course is edited and flies from there; the motors
  stop under the edit view; the guard; the record `start` in a report; routes through the walls as flown; the handles only in the
  flight's app; a START close to a wall
- [x] S3 proof: tools/bench/test/m92-start.test.ts (17 tests), tools/bench/scripts/m92-start-accept.mjs, evidence/2026-12-21/m92-start/

### S1: where the drone starts after an edit of START (79a57eff, d752c7bd at 2.297, by the mouse at 1536x730)

`m92-start-accept.mjs`; level pro, whose start place is 1.5 m before gate 1. "Off" is the distance of the drone from the line
through the gate, flown metres; then the angle between the drone's nose and the way through the gate. Right is 0 m, 0 degrees.

| Way of editing | Generated | By hand | Loaded from the server | Link `course=` | Cause |
|---|---|---|---|---|---|
| drag along the ground | 2.1 m, 0 deg | 6.8 m, 23 deg | the drag moved nothing (0 m) | the page froze, no result | 1 |
| height | 2.1 m, 0 deg | 6.7 m, 23 deg | 0.6 m, 0 deg | froze | 1 |
| turn 30 deg | 2.6 m, 30 deg | 7.6 m, 53 deg | over the time limit (frozen by 2) | froze | 1, 2 |
| move far | 31.6 m, 30 deg | 35.4 m, 53 deg | over the time limit | froze | 1, 2 |
| next to another gate | 20.4 m, 30 deg | 15.0 m, 53 deg | over the time limit | froze | 1, 2 |
| undo | 20.4 m, 30 deg | 15.0 m, 53 deg | over the time limit | froze | 1, 2 |

After the hand-made course was saved and the page opened again the start was right (0 m, 0 deg): the file is right, the flight of the
edited course is not. The rows add up because each edit is made on the course the one before left.

The controller case, acro, its throttle resting in the centre, 10 s of editing (`SOURCES=pad`), the first way:

| Scan, size | Drone off START, 79a57eff | Now |
|---|---|---|
| d752c7bd, 2.297 | 175 m and 196 m up | 0 m |
| ab5efa0e, 6 | 208 m up | 0 m |
| 2f1ddf5f, 0.5 | 191 m up | 0 m on the two scans above; not run on this one |

The generated course on ab5efa0e (6) and 2f1ddf5f (0.5), the six ways on 79a57eff: 12 of 12 wrong (2.1 to 42.5 m off), as on d752c7bd.

### Causes

0. The kilometres. The editor opened in a flight leaves a controller's motors on (`fly-mode.ts` openStep stopped the keyboard's only),
   and nothing holds the drone while the edit view is up. In acro a stick resting in the centre is half the power
   (`play/centre-pilot.ts`), so the drone climbs for as long as he edits: 175 m after about 14 s, faster every second. Fly then
   showed the view from up there, because of cause 1. The owner flies acro with a controller (his reports' settings). His own flight
   log was not kept in the reports, so that this was his way is the best reading of the numbers, not a recording.
1. An edit never moves the drone's start. `apps/fly/src/app/builtin/course.ts:406` in `draw()` was the only caller of
   `session.placeAtStart`; the editor redraws with `showEd()` (`:1704`), which does not call it, and the switch to the test flight in
   `editFrame()` (`to-fly`) only reset the lap. So the flight began wherever the drone stood: at the place the course was opened with,
   or wherever it had flown under the edit view.
2. The scan's transform was applied twice to the walls the route is laid through. `packages/tracks/src/route.ts:354` put `walls.col`
   through `s * p + t` again, though every caller passes `session.collision`, which is as flown already. On a scan at another size than
   1 the route was pushed off walls that are not there. Course ca576231 on d752c7bd in Node: 12,775 m of route with its farthest point
   5,846 m off, against 399 m and 17 m with the right walls. On the page: a light path of 4,000,299 points and about 20 s with the page
   frozen at the opening, and again at every edit (one edit of the loaded course took over 200 s).
3. In the same file `pushOff()` had no bound: a wall touching a join near its fixed end made the gain explode.
4. The same double transform at `course.ts:1807` (where a click meets the scan, and the camera) and `:2428` (the walls the editor's
   parts get).
5. The 'layers' errors: the editor's handles were made in the engine's current app, the one that ticked last. With the drone card of
   the pause menu open that is the card's app; after it is gone `view-mouse.ts:299` could not destroy them. Seen in a browser: the
   editor opened five times over the pause menu gives 40 such errors on 79a57eff and 0 now (`SOURCES=menu`). It does not move the drone.
6. A START left close to a wall: the straight before it ended inside the wall and the drone was squeezed out past the gate.

## How a pilot uses it

1. He opens the course editor (key Shift+B, or the pause menu) at any time, in the air too. The motors stop and the drone waits at the
   START gate.
2. He moves, lifts or turns START, or takes an edit back. The drone goes with the gate each time he lets go.
3. He presses Fly the course, key Space, or starts the motors with his controller. He is 1.5 m before START on level Pro (a longer
   straight on the easier levels, shorter next to a wall), facing through it.
4. Back in the editor and again: the same. Saved and opened again, or opened from the list or a link: the same.
5. A bug report carries the last 20 edits of START and FINISH and the last 20 starts, with nothing for him to do.

## Claims

1. After any of six edits of START (drag, height, turn, far, next to another gate, undo) the flight starts on the gate's line, facing
   through it: generated, hand-made, loaded and link course, two scans, three runs, by the mouse at 1536x730. Saved to a local API and
   opened again: the same. No console error. `RUNS=3 SCENES="d752c7bd@2.297,-36.425,-3.163,-3.751;ab5efa0e@6,3,1,-2" node
   tools/bench/scripts/m92-start-accept.mjs dist <out.json>`: 36 cases, 204 of 204 steps PASS (evidence accept.json, build of 0ef30327).
2. Negative control: the same probe on the build of 79a57eff fails every edit of the generated and hand-made course and the controller
   case; loaded and link do not finish there (evidence old-79a57eff.json, old-other-scans.json). The live site of 79a57eff, read-only, 4 page loads: every edit FAILS, the
   controller case 209 m off (live-79a57eff.json).
3. A controller left with its motors on does not fly off under the edit view: drift 0 m in 12 s (source `pad` of the same run).
4. No 'layers' error with the editor opened over the pause menu's drone card (source `menu`; 40 on 79a57eff, evidence old-menu.json).
5. The start's round trip through edit, save, load and link at 2.297 with an offset, the guard (3 m, off the scan) and the record:
   `npx vitest run tools/bench/test/m92-start.test.ts` 17 of 17. On 79a57eff's route.ts the open room test gives 3,524 m of route for
   about 27 m (NEG OK); course.ts with diagnostics.ts, and view-mouse.ts: NEG OK.
6. Gates: gates.py typecheck, vitest, api-unittest, architecture, i18n, b18, leaks: all PASS, exit 0 (vitest 943 s, run apart).
7. The picture U:/Temp/gsfpv-train7/shots/m92-start.png (START dragged, Fly pressed): the START / FINISH ring stands right ahead of the
   drone, the path runs through it, the other gates behind it.

## Not verified

- No person, phone or real controller took part; the controller is a stand-in for the browser's Gamepad API with the DJI's layout.
- A room's course: the unit test only (its start goes through the same function); no room was joined in a browser.
- A START standing inside a wall, with no room for the drone in the 1.5 m before it: the physics pushes the drone out, near the gate and
  facing the right way but maybe just past it (one of 14 random far drags). The editor's own warning names such a gate.
- Leaving the editor without saving still flies the course as it was before the edit; that rule (review TK-1) was not changed.
- The prompt names the flight hash 1d01ca5b; the repository's reference since sim-core 0.3.0 is 9cb46a35 (a6-reference.test.ts). It is
  unchanged: no file of packages/sim-core was touched.
- The 'layers' error did not show in the read-only run on live (it depends on which app ticked last); it did on the local build of the
  same commit. The live check's step 'errors' is therefore a guard there, not a negative control.

## For the lead

- What the pilot now sees: he edits START, presses fly, and is right before his START gate, facing through it, every time.
- Deploy: page only. No API file, no rooms, no nginx, no texts, no setting, no key.
- Live check to add to deploy/live-checks.sh (read-only: all but GET and HEAD aborted, nothing saved; 4 page loads, about 2 min):
  `run m92-start node scripts/m92-start-accept.mjs "$SITE/en" "$OUT/m92-start.json"`
- Merge with m92-log: my hunk in apps/fly/src/app/diagnostics.ts is one line (`start:`); hook.ts has one new member, `starts`.
- packages/tracks/src/route.ts: on a scan at a size other than 1 the generator's own check (plan.ts routeHolds) now sees the right walls
  too, so a generated link may lay another course there than before. At size 1 nothing changes.
- Seen in the picture, not this lane's and not changed: the line 'You are at the start gate' lies over the START banner, and the
  'Shared settings' box over the scene line and the walls row.
- Tests changed because they pinned replaced source lines: m87-exit, editfix-e2, editfix-e4.
- A path pushed off a wall near a gate can still leave the room (route.ts pushOff, at size 1 too). It is bounded now, not cured.

## Review

Fourth independent check, 2026-12-22, of d9623a06: SHIP with minors. It replaces the second check's HOLD, whose finding 1 is repaired. The
file: U:/Temp/gsfpv-train4/reviews/m92-start.md.

- Fly by Sound with a course on, a crash, key R: 2 of 2 at sound mode's own place, 15 and 16 m from START, nothing replaced. The same probe on
  e23cd724: 2 of 2 FAIL, moved to START. A checkpoint: 1 of 1 in the lesson 'corridor'. A checkpoint together with a course cannot be reached
  by a pilot on a scan (scanCourseLesson has no caller), the unit test holds it.
- START edited by the mouse, saved, flown, a crash, key R without sound: the drone 1.5 m before the edited gate, 0 m beside, 0 degrees off.
- m92-start-accept.mjs: 2 of 2 on both scans, 152 of 152 steps, none repeated (GitHub run 51053849905).
- The table of the start's writers agrees with the code. Architecture, i18n, b18 and 107 of 107 tests pass; the other gates by the lane's logs.
- Minor, new, start-log.ts:242 (wait): after a crash of the test flight with a stick held over, at about 15 frames a second or fewer, the
  drone lies upside down at START for about 3 s, then the page rights it; a test flight started in that time begins upside down. At 60 frames
  a second it does not happen. Wanted: begin from the editor always places the drone, or wait() looks at its attitude too.
- Minor, by reading, start-log.ts:99: with a course on, a start that new walls moved to the scan's own is recorded, not replaced.

## Fix after review

The second review's findings 1-6 (U:/Temp/gsfpv-train7/r-m92-start/third/second-run-review.md), on e23cd724.

- [x] F1 finding 1: sound mode's start is its own (SpawnFrom 'sound'), the guard judges a course's start only, a respawn is no arm
- [x] F2 findings 2, 3, 4: key R with the motors on, a start that is not a number, the reason of a shortened start
- [x] F3 finding 5: the probe tries a drag that moved nothing again (at most twice), its cases `crash` and `soundoff`, step `stopped`
- [x] F4 the negative controls, the probe 3 of 3 with its crash case, the crash case failing on e23cd724, the gates

### Who writes the session's start, and under what name

| Writer | Where | spawnFrom |
|---|---|---|
| a new session (a scan opened, another scan) | session/index.ts constructor | scan, or world for a built-in world |
| new walls or another size put the start into a wall | session/index.ts, setWalls: findSpawn; the other three push it out | scan; pushed out: the name stays |
| the start for every pilot the owner accepted (p-start-server) | useAcceptedStart, baseStart | accepted; it moves a start of the scan only (homeFrom) |
| the pilot's own start | usePilotStart | pilot, or accepted / scan when he drops it |
| a course put on: generated, new, from the list, by a link, in a room | app/builtin/course.ts draw, one place for all of them, through placeAtStart | course |
| the editor open, its test flight | course/start-log.ts wait, through placeAtStart | course |
| the guard replaces a course's wrong start | course/start-log.ts start, through placeAtStart | course |
| Fly by Sound: its own start, its last checkpoint | sonic/mode.ts place, through placeForSound | sound; the start of before comes back when sound mode ends |

No other file writes `spawn` or `spawnFrom` (grep over apps/fly/src).

### Claims

F1c. With a course and Fly by Sound on, a crash and key R put the drone at sound mode's own place, not at START; sound mode off and key R:
   START again. `m92-start-accept.mjs`, source `crash`, both scans, three runs: 6 of 6 PASS, the drone 0 m from sound mode's place and
   about 15 m from START. The same probe on the code of e23cd724: 6 of 6 FAIL, 0 m from START, the guard replaced the start (GitHub run
   51047665444; evidence/2026-12-22/fix-m92-start/old-e23cd724.json).
F2c. The same at a checkpoint, motors stopped and started again after key R, key R at a wrong course start with the motors on, a start that
   is not a number, the reason of a shortened start: `npx vitest run tools/bench/test/fix-m92-start.test.ts` 13 of 13; with the five
   source files of e23cd724, 12 of the 13 fail (NEG OK).
F3c. The whole probe, 3 of 3: every source on both scans three times, 42 cases, 228 of 228 steps PASS, no case repeated (GitHub runs
   51045766884 of 88c2ee7e and 51048861271 of e160a83c, the same app; evidence/2026-12-22/fix-m92-start/accept.json).
F4c. The three jobs of 51045766884 that failed were the probe's fault and are not counted: on a machine with no graphics card the page's
   notice about it lies over the middle of the view, so the clicks for a gate by hand never reached the scene; the small scan has no saved
   course on live, so `loaded` and `link` there need `hand` in the same job. The probe now clicks free points only and names what lay over
   the others.
F5c. Gates: gates.py typecheck, vitest (6718 passed, 89 skipped, 1218 s with 4 workers), api-unittest, architecture, i18n, b18, leaks: all
   PASS, exit 0. The flight hash of a6-reference.test.ts is unchanged (the file too), packages/sonic-fpv stays 9ac7876d.

### Not verified (fix)

- Why the pad case of ab5efa0e showed driftM 0.79 once (second review, quiet-2) stays open. The same run's drag moved nothing, and the drone
  stood at START when fly was pressed. It did not come back: 6 of 6 pad cases rest within 0.01 m of START and drift 0 m. The probe's new
  step `stopped` watches the first 3 s in the editor and would show it.
- The probe's runs drew no scan (no graphics card there): the picture was not judged. No person, phone or real controller took part.
- A crash after a checkpoint in sound mode, and motors stopped and started again there: the unit tests only, not in a browser.

### For the lead (fix)

- Finding 6: the line 'You are at the start gate' lies over the START / FINISH banner. Not this lane's; it needs an owner.
- On a computer with no graphics card the notice about it covers the middle of the editor's view, so gates cannot be added there until it
  is closed. Not this lane's.
- Files of this repair outside the first lane's: apps/fly/src/session/index.ts, apps/fly/src/sonic/mode.ts,
  apps/fly/src/app/builtin/start-here.ts, tools/bench/test/sonic-audio.test.ts (its stand-in session knows endSoundStart).
- Deploy: page only, as before. The live check's default sources now hold `crash`.
- The branch ctl-fix-m92-start and its work copy U:/Temp/gsfpv-train7/fix-m92-start/ctl are the negative control, not for merging.

## Cost notes

- S1: the old page's freezes (cause 2) made one probe run last 8 minutes; run sources apart and give the frozen ones a short limit.
- S2, S3: the most replies went into the probe (the arm of a centred stick, drags that leave the view, a verdict its own detail
  overwrote). Read play/centre-pilot.ts before faking a DJI; fix-gen4-here.test.ts alone takes 19 minutes, run it apart.
- Review: the most time went into vitest, run twice (15 and 19 minutes). Run it apart from browser probes from the start.
- Second review: the most time went into browser runs beside a build; they failed for load alone. Build first, then run the probes.
- Fix: the most time went into page probes on the loaded computer and by-hand clicks tuned blind. Let a probe name what lies under its click
  at once, and send one case a job to GitHub from the start.
- Fourth review: the most time went into the reviewer's own probe (a lost space, an exit question, a rule of the editor it did not know). Try
  the job's command here with node --check first, and read fly-mode.ts and exit-ask.ts before a probe crashes in the editor.
