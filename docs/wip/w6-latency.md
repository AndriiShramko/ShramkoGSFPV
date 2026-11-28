# Lane w6-latency: latency options of the FPV link

A pilot asked (Facebook, 2026-11-28) for latency options: video and control delay as with DJI, HD and analog systems.
Branch w6-latency, made from w6-mode3 (stick modes; both touch the input path).

## Status

- [x] S1 Design, the two delays, unit tests, negative control (commit 64c79eaa)
- [x] S2 presets (Off, Analog, HDZero, Walksnail, DJI O3, DJI O4, Custom), the setting, locale texts, recordings note, gates (commit 7722d79e)
- [x] S3 acceptance at 1536x730 scale 1.25 on a local release build (DJI O3 by mouse, yaw step timing by page hooks, Off, reload), live-check probe, For the lead (commits 044c58b3, fb0100c8)

## Design

- The setting is one named type, `LinkLatency { videoMs, controlMs }` in `apps/fly/src/session/latency.ts`; both whole ms, 0..250, cleaned by `cleanLatency`. 0 and 0 is the default and changes nothing.
- The page sets it with `FlightSession.setLatency(l)` (`apps/fly/src/session/index.ts`); it never rebuilds the flight model.
- CONTROL latency: `SimClock.delayMs` (`apps/fly/src/simclock.ts`). `SimClock` already is the ring of input samples waiting for the physics; `advance` now stamps each sample at its page time plus `delayMs`, so it reaches `Runner.enqueue` and the model that much later. Every source (radio, gamepad, keyboard, touch, the assists) goes through it, the arm switch too.
- VIDEO latency: `PoseDelay` (`session/latency.ts`), a ring of the last 1024 physics ticks (position, velocity, quaternion, volts, armed, crashed, throttle). `buildSim` sets `Runner.onStep` to `poses.record` (the sound bridge chains onto it and puts it back) and resets the ring for every new flight model.
- `FlightSession.frame` asks `delayedPose(now)`: sim time of `now` (paused: the last step) minus `videoMs`, read from the ring with linear position and normalised quaternion between the two ticks around it. With video 0 the old branch runs unchanged (the live pose extrapolated by velocity up to one tick).
- The game scheme's mouse gimbal turns at once; only its position is delayed (the gimbal is the page's aid, not a camera on the drone).
- `FlightSession.hud()` (the OSD numbers the HUD draws) reads `poses.osdAt` of the same moment: throttle, speed, height, time, volts, roll, pitch, armed and crashed come down the video link with the picture. The crash count, menus, the pause, dialogs, the arm card and sound are not delayed.
- `lastDrawn` holds the pose the view was last drawn from, for the page hooks of S3.
- A replay (`replayFrame`) shows the model's own pose: no video delay. The input log records what reached the model (after the control delay), so a replay flies exactly as flown.
- Tests: `tools/bench/test/fly-latency.test.ts` (ring within one tick, control step N ms later, 0 = base log and state, real `FlightSession` view N ms late, yaw step seen at T + video + control within one frame). `tools/bench/test/sonic-bridge.test.ts` now expects the session's own step hook back after the bridge stops, not null.

### Jitter (not built)

The note's part on variation says analog and HDZero hold a nearly fixed delay (a frame plus 2 to 3 ms, Helico model) while Walksnail swings 23 to 33 ms in Race and 25 to 35 ms in Standard behind obstacles (community, Oscar Liang), and DJI grows with distance and interference with no published ms numbers. No source gives jitter in ms; the note's own guess is +-2 to 3 ms for analog and HDZero and +-5 to 8 ms for Walksnail and DJI (ESTIMATE).
How to add it later: give `LinkLatency` a third field `jitterMs` and give each preset its estimate. The video side needs no new buffer: `delayedPose` would read `videoMs + j(t)` where `j(t)` is a smooth random walk (one new target every 100 to 300 ms, eased, a seeded generator so a probe can repeat it) bounded by `jitterMs`; it must never run the view backwards faster than real time, so clamp the read time to be monotonic (a frame may repeat, as goggles do). Signal-driven jitter would scale `jitterMs` by the distance to the spawn or by walls between the drone and the spawn (a voxel ray), the way Walksnail and DJI worsen behind obstacles. The control side would jitter per sample in `SimClock.advance` the same way, with the stamp kept monotonic so the runner's queue stays in order. All of it stays outside `sim-core`; the log still records what reached the model, so replays stay exact. A freeze or a block artefact for a lost digital signal is a separate render effect, not latency.

## Estimates

Code: `LINK_PRESETS` in `apps/fly/src/session/latency.ts` (every number with its source mark and link). Source: the vault research note on FPV latency, its preset table. Video is glass to glass (camera to goggles screen), the typical value of the default mode; the range is only in this table.

| Preset | Video ms (range) | Video mark | Video source | Control ms | Control mark |
|---|---|---|---|---|---|
| Off | 0 | - | adds nothing | 0 | - |
| Analog | 20 (14-30) | measured | Oscar Liang, whole chain, 240 fps camera, +-4 ms: https://oscarliang.com/betafpv-artlynk/ | 7 | ESTIMATE |
| HDZero | 15 (14 at 90 fps, 20 at 60 fps) | manufacturer | Helico Micro latency model, no independent measurement: https://www.helicomicro.com/wp-content/uploads/2022/09/WhitePaper-LatencyAnalysis-AnalogvsHDZero.pdf | 7 | ESTIMATE |
| Walksnail | 25 (Race 23-24, Standard 25-35) | community | Oscar Liang flight tests, method not stated: https://oscarliang.com/walksnail-avatar-hd-nano-kit-v3 | 7 | ESTIMATE |
| DJI O3 | 30 | manufacturer | DJI specification "up to 30 ms", 1080p 100 fps, open field: https://www.dji.com/o3-air-unit/info | 7 | ESTIMATE |
| DJI O4 | 28 (100 fps; 44 at 60 fps) | measured | Oscar Liang, normal mode, 240 fps camera: https://oscarliang.com/dji-o4-air-unit-pro/ | 7 | ESTIMATE |
| Custom | 0-250 | - | the pilot's number | 0-250 | - |

- Control 7 ms in every preset is ESTIMATE: ExpressLRS at 150 to 250 Hz by its packet interval (https://www.expresslrs.org/info/signal-health/) plus the flight controller; no end-to-end measurement of ExpressLRS by packet rate was found, and the note keeps one number until a pilot can pick the radio too.
- The note's own Custom range is 0-150 video and 0-40 control; the lead's decision is 0-250 for both, kept.
- The browser adds its own frame and display delay on top (one frame at 60 Hz is 16.7 ms); the setting adds the given numbers to what the simulator already has, it does not subtract that.
- DJI O4 Pro in Race mode (15 to 19 ms, manufacturer) is not a preset: the lead's list names O4 only; a pilot sets it with Custom.

## Recordings and replays with latency on

- The flight log (and so a saved flight, a shared flight and "Save this flight as video") stores the sticks as they reached the flight model, after the control delay, and no latency setting: a replay flies exactly as flown and shows the drone's own camera without the video delay (`replayFrame` reads the model's pose). The replay shows the flight, not the late picture the pilot saw.
- A live screen recording (the cinema bar, `cinema.ts`) copies the canvas as drawn, so it holds the delayed view and OSD the pilot saw, like a goggles DVR.

## What the owner does

1. Open a scan on the Fly page, press key O (or the gear) for Settings, pick Camera on the left.
2. FPV link latency: pick DJI O3 (30 + 7 ms). The two rows under it now read Video latency 30 ms and Control latency 7 ms. The view and the flight numbers on screen lag 30 ms, the sticks 7 ms.
3. Change Video latency to 60: the link reads Custom. Pick Off: both numbers go to 0, the flight is as before.
4. Reload: the choice is still there.

## Claims

1. A pose read N ms back from the ring is the pose of that moment within one physics tick; an input step reaches the model N ms later; 0 and 0 gives the same input log and state as before. Proof: `npx vitest run tools/bench/test/fly-latency.test.ts` (7 passed). Negative control on w6-mode3: NEG OK (all three files) and NEG OK (simclock.ts alone).

2. The presets carry the note's numbers and a source each; the three Settings rows follow one another (a preset writes its numbers, a changed number is Custom, Off is 0 and 0); the store hands the session the link's delays; a reload keeps the choice. Proof: `npx vitest run tools/bench/test/fly-latency-presets.test.ts` (4 passed). Negative control on the S1 commit: NEG OK.
3. The new rows are in the pinned settings tables and the generated catalogue (docs/settings.md, README block, llms.txt, site features.json; 81 settings). Proof: `npx vitest run packages/prefs/test/` (passed).
4. Gates on the S2 tree: `gates.py --only typecheck,vitest,architecture,i18n,b18,leaks,catalog`: typecheck, architecture, i18n, catalog, b18, leaks PASS; vitest 5869 tests passed, 0 failed, but three files never started under the load of the parallel lanes (hook timeout in rooms-socket and scene-default, worker start timeout in shared-settings-app). The same three run alone: `npx vitest run tools/bench/test/rooms-socket.test.ts tools/bench/test/scene-default.test.ts tools/bench/test/shared-settings-app.test.ts` 33 passed. `npx vitest run tools/bench/test/a6-reference.test.ts`: 1 passed, the determinism hash holds.

5. On a local release build of 044c58b3 (1536x730 at 1.25, render off, a simulated standard gamepad), the pilot's path by mouse: pause menu, Settings, Camera, FPV link latency, DJI O3; the rows read 30 and 7 ms; a full yaw step given at page time T reaches the flight model 7.0 ms after T (the runner's queue) and shows in the drawn camera heading 30.0 ms after the model turned (each drawn frame matched to the model's 1 ms pose history): 37.0 ms in all, expected 37; Off: 0.0 and 0.3 to 0.6 ms (within the physics tick); after a reload the link is still DJI O3 with 30 and 7 ms; Off again by mouse gives 0 and 0. Proof: `node tools/bench/scripts/w6-latency-probe.mjs http://localhost:7600/en <out.json> full` (base, setO3, o3, reload, off all PASS; evidence/2026-11-19/w6-latency/accept-local.json). Tolerances: each part 3 ms, the whole step one frame of a 60 Hz screen (16.7 ms).
6. Negative control of the lane: the same probe against the live site fails all five steps (no setting camera.fpvLink, no pose ring); its 9 analytics POSTs to /api/e were aborted, nothing was sent, saved or created. Proof: evidence/2026-11-19/w6-latency/accept-live-neg.json.
7. The live-check probe `w6-latency-quick` in deploy/live-checks.sh (the same probe, `quick`: base, setO3, o3; about 20 s) passes on the local build: evidence/2026-11-19/w6-latency/quick-local.json.

## Not verified

- No person, phone or real controller took part; no pilot compared the delays with real goggles. The gamepad is simulated in the page.
- The acceptance runs with render off, so no picture was judged and no screenshot was taken: it reads the pose the view was drawn from (session.lastDrawn), not pixels. Headless Chrome draws at 30 fps; a 60 or 144 Hz screen was not tried.
- The model's own reaction to the yaw stick (sample at the model to 0.2 degrees of heading, 2 to 17 ms on a low, wobbling hover) is reported by the probe but not judged; it belongs to the flight model, not the link. The delayed OSD numbers are covered by the unit tests only, not by the page probe.
- The S2 gates ran on the S2 tree; S3 added only the probe, the live-checks line, evidence and this file, so only b18 and leaks ran again (Claims 4 stays the S2 result).

## For the lead

- A pilot gets a setting "FPV link latency" that delays the view and the flight's on-screen numbers (video) and the sticks (control), Off by default; one line says it mimics the delay between the camera and the goggles, and between the sticks and the drone.
- Presets (video + control ms): Analog 20 + 7 (measured), HDZero 15 + 7 (manufacturer), Walksnail 25 + 7 (community), DJI O3 30 + 7 (manufacturer), DJI O4 28 + 7 (measured); Off 0 + 0; Custom 0 to 250 each. Control 7 ms is ESTIMATE in every preset (ExpressLRS packet interval, no end-to-end measurement); sources in "## Estimates".
- The path for the answer to the pilot: in flight press key O for Settings (or Esc, then Settings in the pause menu), Camera on the left, "FPV link latency", pick the system; the two rows under it show the numbers, change either for Custom.
- Files: apps/fly/src/session/latency.ts (new), session/index.ts, simclock.ts, app/prefs.ts, app/builtin/settings.ts; packages/prefs/src/defs/camera.ts, levels.ts and their tests; packages/i18n/locales/fly/latency/{en,es,pl,ru}.json (new); generated: docs/settings.md, README.md block, llms.txt, apps/site/public/llms.txt, apps/site/src/generated/features.json, packages/i18n/locales/site/ru.json; tests tools/bench/test/fly-latency*.test.ts (new), sonic-bridge.test.ts; probe tools/bench/scripts/w6-latency-probe.mjs; deploy/live-checks.sh (one line).
- Deploy: page only (no API, rooms, nginx or sound package). Live check after deploy: `LIVE_ONLY=w6-latency-quick deploy/live-checks.sh`.
- Not verified: no pilot compared it with real goggles; render off, simulated gamepad, 30 fps headless.

## Cost notes

- S1: finding where the pose and the input flow took about 10 replies (agent-map entry points were right); the test of the real session reused the null renderer of sonic-bridge.test.ts. Cheaper: a map line naming `FlightSession.frame` as the only place the live view pose is set.
- S3: the timing method took the most replies: frame onsets were 33 ms coarse at headless 30 fps, and the model's own yaw reaction on a hover varies 2 to 65 ms, so the probe reads the control part at Runner.enqueue and the video part by matching each drawn heading to the 1 ms pose ring. Cheaper: start from that method (a hook that names the sim time a sample was queued would save the enqueue wrap).
- Review: finding the mouse path to Settings took the most turns (the gear hides in flight, the pause menu has no Settings button without a controller, the number row's first input is a slider). Cheaper: a map line naming `[data-action="open-settings"]` after Esc as the mouse entry, and the slider/number pair of a number row.
- S2: the pinned counts (defs.test 90 settings, levels.test 11/38/81) and the neg_control's `npx` (needs `npx.cmd` on Windows) took the extra replies. Cheaper: the agent-map line on a new setting could list levels.test next to defs.test.

## Review

Verdict: SHIP (independent check, 2026-11-28; full text U:/Temp/gsfpv-train4/reviews/w6-latency.md).

- No proven finding. Doubts, not holding the lane: the view interpolates across a respawn jump for one frame; the page's own assists get the control delay too; the live-check line in For the lead lacks the outdir argument (`LIVE_ONLY=w6-latency-quick bash deploy/live-checks.sh <outdir>`).
- Three preset numbers found in the vault note by the reviewer: Analog 20 (measured), DJI O3 30 (manufacturer), DJI O4 28 (measured); control 7 is ESTIMATE in the note's ELRS 150-250 Hz range.
- Lane tests pass on the head; NEG OK on 7c58c88c (six source files).
- Mouse path on a local release build of the head (1536x730 @1.25, render off): gear, Camera, Walksnail 25 + 7; a slider click gave Custom 125 + 7, the view drawn 125 ms behind the model; a reload kept it; Off gave 0 and 0, and a reload kept that. All seven steps were checked by hand from the probe's JSON: default, walksnail-rows and the two Off steps passed outright. The three Custom steps are marked FAIL there only because the probe expected 60, where the slider click set 125 (evidence/2026-11-19/w6-latency/review-mouse.json).
- Added tools/bench/test/fly-latency-replay.test.ts: a flight with video 30 and control 40 replays tick for tick as flown; the OSD is videoMs behind; the preset labels in all four locales carry LINK_PRESETS' numbers (3 passed).
- Gates on the review tree: `gates.py --only typecheck,vitest,b18,leaks`: all PASS.
