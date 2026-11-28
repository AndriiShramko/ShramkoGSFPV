# Lane w6-latency: latency options of the FPV link

A pilot asked (Facebook, 2026-11-28) for latency options: video and control delay as with DJI, HD and analog systems.
Branch w6-latency, made from w6-mode3 (stick modes; both touch the input path).

## Status

- [x] S1 Design, the two delays, unit tests, negative control (commit: see git log, "w6-latency S1")
- [ ] S2 presets (Off, Analog, HDZero, Walksnail, DJI O3, DJI O4, Custom), the setting, locale texts, recordings note, gates
- [ ] S3 acceptance at 1536x730 scale 1.25 on a local release build (DJI O3 by mouse, yaw step timing by page hooks, Off, reload), live-check probe, For the lead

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

Filled in S2 (the preset table with each number's source).

## What the owner does

Filled in S2 and S3.

## Claims

1. A pose read N ms back from the ring is the pose of that moment within one physics tick; an input step reaches the model N ms later; 0 and 0 gives the same input log and state as before. Proof: `npx vitest run tools/bench/test/fly-latency.test.ts` (7 passed). Negative control on w6-mode3: NEG OK (all three files) and NEG OK (simclock.ts alone).

## Not verified

- No person, phone or real controller took part; no pilot compared the delays with real goggles.

## For the lead

Filled in S3.

## Cost notes

- S1: finding where the pose and the input flow took about 10 replies (agent-map entry points were right); the test of the real session reused the null renderer of sonic-bridge.test.ts. Cheaper: a map line naming `FlightSession.frame` as the only place the live view pose is set.
