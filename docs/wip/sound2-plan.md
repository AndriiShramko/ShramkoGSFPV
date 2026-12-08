---
type: plan
status: plan
summary: "Fly by Sound stage 2: a course flown by ear (lesson and free flight), scans without a course, other drones heard in a room, the spoken settings list. Owner's words of 2026-11-10 on stage 1: 'we do not understand where to fly'."
created: 2026-11-13
---

# Sound stage 2 plan (R10, R11, R12, R28)

Goals this serves: blind pilots at international FPV competitions (a course, a lap time, other drones in the air), and
a phone program (camera -> sound map): every new input below is a plain field of `SonicFrameInput` or a `SonicWorld`
method, so a phone host that fills `castRay` from a depth map and `others` from nothing can reuse the planner as is.
All line numbers are of the working copy read on 2026-11-13 (main with sonic-beacon merged, pin 96737f3 per the lane).

## 1. What exists today

- Frame of a lesson: `LessonHost.frame()` (`apps/fly/src/sonic/lessons.ts:394-404`) builds `{ sample, world: soundWorld,
  target, beacon: run.beaconTarget(), floorY }` (or the runner's `demoFrame`) and hands it to `SonicMode.hear()`
  (`sonic/mode.ts:205-214`), which builds the same default when no input is given. Bridge: `sonic/bridge.ts` (`world`
  at :113). Package contract: `SonicFrameInput` (`packages/sonic-fpv/src/contract.ts:662-676`: sample, world, target,
  beacon?, floorY). There is no field for other drones.
- Fly by Sound runs only inside a shipped lesson: `mode.enter()` is called from `lessons.ts:288` (and the replay player)
  only, and `LessonHost.open()` refuses any id that is not shipped (`lessons.ts:231`, `isShippedLesson`). Outside the
  lessons a blind pilot hears no sound map of a scan at all.
- Scan lessons: `free-garden` (`packages/sonic-fpv/lessons/free-garden.json`: module 7, scan 7a475d38 at x5, track file
  `7a475d38-rings` v1 from `apps/fly/public/sonic/tracks/`, goal `timed-course` 1 lap, layers safety, height, target,
  room, voice). `buildScanLesson` (`sonic/feature.ts:170`) -> `new ScanSonicWorld(id, version, src, track)`
  (`sonic/scan-lesson.ts:168`): rays against the flown voxels plus the track's gates as obstacles.
- Course in the sound world: `ScanSonicWorld.setCourse()` and the `checkpoints` getter (`sonic/scan-world.ts:76-90`,
  `coursePath` of `@gsfpv/tracks`, points at most 6 m apart, one 1.5 m before each gate) exist, but nothing calls
  `setCourse` and nobody passes `opts.course` (grep of `apps/fly/src`): the train-1 open item is still open.
- Course feature: `app/builtin/course.ts` (Shift+G generate in a worker, Shift+T load the server's course, `CourseRun`
  over `LapTimer` of `packages/tracks/src/laps.ts`: events start, gate, lap, done; a skipped gate stops the lap). Its
  keys do nothing while Fly by Sound is on (`course.ts:309-318`, review TR-7: Shift is the sound mode's "down").
  `hook.beaconPoints` (`course/hook.ts:25`) counts path points; no sound reads them.
- Gate machinery in the package runner (works for any gate list): `timed-course` / `pass-gates` goal
  (`src/lesson/goals.ts:335-389`): the gate note and the preview of the gate after next (`CueEvent.gate.nextDir`),
  `fly.gate`, `fly.lap`, `fly.time`, `fly.best-time` lines, `wrong-side`, `wrong-way`. A near miss of the next gate ends
  the attempt (`goals.ts:370-372`, `reason.gate-missed`): there is no "missed, go back" in flight.
- Beacon (stage 1, live): `runner.beaconTarget()` = the gate for gate goals, else the next track point with a
  line-of-sight step back that needs the world's `sdf` (analytic worlds only, decision D8); a scan has none, so in a
  scan a track point may be heard through a wall. Fold to the front half, octave on course, +2 dB side.
- Free space of a scan: `freeSpace()` (`packages/tracks/src/freespace.ts:130`): cells with clearance, `rooms` with
  `centroid` and `volumeM3`, `startCell`; used by the course generator in `course/worker.ts`.
- Voices: 8 moving voices (`src/cues/voices.ts:7`, `MAX_MOVING_VOICES`), priorities hazard 100 - rank (max 3 hazard
  voices, `sense/sampler.ts:49`), touch 95, free 90, target 80, gateNote 75, shape 60, preview 50, chime 40. Layers
  `LAYER_IDS` = safety, height, speed, target, shape, room, voice (`contract.ts:268`).
- Rooms (R28 today): speech only. `rooms/announce.ts` (joins, leaves, near call within `NEAR_M` 3 m, at most 12 lines
  a minute, through `sayVia` when Fly by Sound runs), `rooms/around.ts` `nearest()` / `whoLine()` (Shift+O: up to 3
  pilots, metres, ahead/behind/left/right, above/below). Poses at 15 Hz with throttle (`rooms-plan.md` 2.4). No motor
  sound of others: `rooms-plan.md` 2.7 designed `SonicFrameInput.others`, layer `others`, cue `others.motor`,
  priority 45, 2 nearest within 15 m, `safety.craft` under 2 m; not built.
- Spoken settings list: `sonic/start-screen.ts:488-598` (`select`, `check`, `range` helpers; 16 stops incl.
  `sonic-beacon`; per-layer volume and pitch rows are generated from `LAYER_IDS`, so a new layer gets rows for free).
  Throttle style: `docs/wip/center-throttle.md` is a plan; `input.throttleStyle` exists nowhere in code (grep).
- Checks: package `pnpm test`, `pnpm proof:audio`, `pnpm listen` (rig `test-audio/page/listen.ts`, jobs
  `tools/listen.ts`, checks `tools/listen/measure.py`, VL-B1..B6), `pnpm listen:words`; simulator page probes
  `tools/bench/src/sonic-int-review.ts` (R1..R9, release build, no /api served). GPU lock `C:/dev/.gpu-lock`: listen,
  listen:words and sonic-int-review take it themselves; proof:audio only if the lock's parent folder exists.

## 2. Design

### 2.1 A course by sound (lesson and free flight) - R11, R12
What the pilot hears, step by step:
1. In any scan with walls, Escape (lesson menu) or the start screen offers "Fly a course in this scan". If the scan has
   a saved course it is proven on the pilot's walls (existing worker `check`), else one is generated (seeded).
   Speech: "Course of 8 gates, one lap. The hum leads to gate 1."
2. Flying: the hum (beacon) sits on the next gate, folded to the front and an octave up on course (stage 1). Where a
   wall is between the craft and the gate, the hum moves to the course path point before it (new: scan line of sight
   by `castRay`). The height note gives the gate's height; walls sound as today.
3. Gate passed: the gate note (melody step k of n) and, 0.4 s later, the hum once from the gate after next (exists).
4. Gate missed (flown past within the near zone, or more than 5 m past its plane): free flight: a new short cue
   `target.miss` (two falling notes, wood timbre, from the gate's side) and "Gate 3 missed. It is behind you, left";
   the hum stays on gate 3 and the clock runs. Lesson mode keeps today's rule (attempt ends).
5. Lap: lap chime, "Lap 1: 34.1 seconds" (`fly.time`), best time line when better. Key I (where am I) answers
   "Gate 3 of 8, 12 metres, left; lap 1, 21 seconds".
Fields and sounds: package lesson templates `course-free` (timed-course, laps from the track, layers safety, height,
target, room, voice, others) and `course-lesson` (the teaching version: intro lines name the hum on a gate, the gate
note, the miss cue). Goal option `timed-course.onMiss?: 'end' | 'return'` (absent = end, so every shipped lesson stays
as is). Cue id `target.miss` (glossary, named in `course-lesson`). `beaconTarget()`: for a gate goal with world
checkpoints, the gate when `lineClear` holds, else the last clear path point before it; `lineClear` falls back to
`world.castRay` when there is no `sdf`. Runner `where` line with gate, distance, side, lap time.
Simulator: `LessonHost.openCourse(track)` (a template lesson with `world` = this scene, its transform and `track` ref,
the TrackFile handed in memory: the `tracks` cache of `feature.ts:140` seeded with it, no fetch); `buildScanLesson`
passes `opts.course` (so `checkpoints` exist) and `feature.ts` calls `setCourse(null)` on `session` change; the course
feature hands its `run.track` to the sound mode through `ctx.hook.course` and its gates are hidden from its own
lap HUD while the sound lesson keeps time (one clock: the runner's). Recording: the TrackFile goes into the session
package as a file (manifest keeps only `track` id and version, `session/manifest.ts:63`), else a generated course
cannot be replayed.
Music, not noise: no new continuous voice; one new one-off cue on the scale; the hum stays the only "where to go"
sound; miss and lap lines go through the speech duck (12 dB).

### 2.2 A scan without a course - R10, R11, R12
What the pilot hears:
1. "Explore this scan": the worker runs `freeSpace()` on the flown walls (no gates). Speech: "5 open spaces. The hum
   leads to the nearest." The hum points at the next room centroid, reached within 2 m: checkpoint chime and
   "Space 2 of 5". The order is a nearest-neighbour tour; between centroids the path is routed through free cells
   (A* over `clearance` above the margin), so the hum never points through a wall.
2. Walls, floor, ceiling and obstacles keep their own timbres (`theme.materials`); the open-way chime marks the way
   past an obstacle (M41-14). Nothing new for R10 in this stage: the shape layer for scan objects needs object
   recognition in a scan, out of scope (Not verified section).
3. No target (owner option): walls only, hum off.
Fields: package template `scan-explore` (goal `track-end`, layers safety, height, target, room, voice, others);
`packages/tracks`: new `exploreTour(free, spawn)` returning world points (same `WorldCheckpoint` shape as
`coursePath`, at most 6 m apart). Simulator: `ScanSonicWorld.setCourse` generalised to `setPath(points)`; a worker job
`explore`. No contract change beyond 2.1.
Music: the existing hum and checkpoint chime only.

### 2.3 Other drones in a room - R28, R12, R13
What the pilot hears:
1. Joining: today's speech lines stay. Flying: up to 2 other drones within 15 m sound as a soft motor, each on its own
   scale note (by slot), pulsing with its throttle (rate 4 to 12 Hz, estimate), placed by HRTF with the true direction
   (no fold); behind the nose it is low-passed (darker), in front it is bright: front/back by timbre, since headphones
   blur it. Level falls with distance; beyond 15 m silent.
2. A third drone within 15 m gets no voice; Shift+O still names it. Closer than 2 m and closing: `safety.craft`, a
   hazard voice like a wall (priority 100 - rank), plus today's near call line.
3. Under speech the others duck 12 dB like every layer. In a race the countdown and lap lines are speech.
Contract (written now, before branching; package `src/contract.ts`):
```
export interface OtherCraft {
    readonly key: string;            // stable per pilot in the room (the slot), keeps its voice and note
    readonly pos: Vec3;              // world, same frame as sample.pos
    readonly vel: Vec3;              // m/s
    readonly throttle: number;       // 0..1
    readonly stale: boolean;         // no pose for 0.5 s: no voice
}
// SonicFrameInput: readonly others?: readonly OtherCraft[];   absent = no others (every recording made so far)
// LAYER_IDS gains 'others' (last); ThemeDef.layers.others optional in the loader (exported themes still load)
// SonicPrefs.othersSound?: boolean   absent or true: on where the lesson's layers have 'others'
// CUE_IDS gains 'others.motor', 'safety.craft', 'target.miss'
// Goal timed-course gains onMiss?: 'end' | 'return'
// constants: OTHERS_MAX_VOICES = 2, OTHERS_RANGE_M = 15, CRAFT_HAZARD_M = 2, PRIORITY.others = 45
```
Package: planner `othersVoices()` (2 nearest non-stale within range, priority 45: below preview 50, above chime 40;
voice budget: 3 hazards + free + target + shape + 2 others = 8, so a preview may take an others voice, never a hazard),
`safety.craft` in the sampler's hazard list, glossary lines, the replay compares `others.motor` like any cue id.
Simulator: `SonicMode.hear()` adds `others` from a provider set by the rooms feature (`rooms/around.ts` input, poses
interpolated, own slot left out), for lesson input and default input alike, so `lessons.ts` is not touched for it.
Recording: `others` per frame into the session frames (else the replay of a room flight fails on cue sets).

### 2.4 The spoken settings list and keys
- New stops in `start-screen.ts` `settingsSection()`, after "sonic-beacon": `sonic-others` (check, "Other drones'
  motors", with a description), and `sonic-throttle` (select: automatic, stick in the centre, from zero; writes the
  simulator pref `input.throttleStyle` of the center-throttle lane; shown only once that lane is merged). Per-layer
  rows for `others` appear by themselves (`LAYER_IDS`). Each stop says its name, value and description, Left/Right
  change, Enter flips, as the existing helpers do.
- Lesson menu (Escape): "Fly a course in this scan", "Explore this scan", "Fly with others" (opens the rooms panel).
- Keys: no new letter. I answers the course state; Shift+O stays the rooms' "who is around" (it is caught before the
  router, so it works while Shift descends: to be confirmed on the page); J stays for the throttle lane. Shift+G and
  Shift+T stay off in the mode (TR-7); the course is opened from the menu.

## 3. Stages

Branches (3). Only `sound2-pkg` touches `ShramkoSonicFPV` and moves the pin; the contract above is committed in the
package first (commit 0 of `sound2-pkg`, types and constants only, defaults off), the pin moved to it, then the two
simulator branches start from that pin.
1. `sound2-pkg` owns: the whole package (contract, planner, runner, goals, beacon, lessons `course-free`,
   `course-lesson`, `scan-explore`, locales, glossary, rig scenarios, measure.py), the pin, `apps/fly/src/sonic/mode.ts`
   (others in `hear()`), `apps/fly/src/rooms/` provider glue, `tools/bench/test/sonic-*` host loops.
2. `sound2-course` owns: `apps/fly/src/sonic/{lessons,feature,scan-lesson,scan-world}.ts`, `apps/fly/src/course/*`,
   `apps/fly/src/app/builtin/course.ts`, `packages/tracks` (`exploreTour`), `tools/bench/src/sonic-int-review.ts`.
3. `sound2-settings` owns: `apps/fly/src/sonic/{start-screen,lesson-menu,key-hints,spoken-list}.ts` and their tests;
   starts after center-throttle is merged (else ships without `sonic-throttle`).

Smallest useful first release (R11, the owner's complaint): `sound2-pkg` commit 0 + `course-free` with `onMiss`,
`target.miss`, scan `lineClear` by `castRay`; `sound2-course` "Fly a course in this scan" from the lesson menu on any
scan with walls. No others, no explore. A blind pilot can fly a generated or saved course in any scan, hear the next
gate, a miss, the lap time.

Tests (every one with a negative control that must fail):
- Package Node: course flight of the truth bot on a scan-like world (voxel fixture of scene 39e63ce9, the repo's only
  stored scan): every flying frame's beacon is clear of walls sampled every 0.1 m (control: `castRay` fallback off ->
  some frames through a wall); `onMiss: 'return'` keeps the attempt and the target on the missed gate (control: absent
  -> attempt ends, as today); every shipped lesson plans identically (hash of every frame, as `beacon.test.ts`; control:
  a lesson with `others` on differs); `others`: 3 drones at 5, 6, 7 m -> exactly 2 `others.motor` voices, the nearest
  (control: cap removed -> 3); a stale drone silent; hazards never lose a voice to others (control: priority 101).
- Simulator vitest: `openCourse` builds a lesson whose world has `checkpoints` (control: no `opts.course` -> undefined);
  a scene change drops the course (control: no `setCourse(null)`); `hear()` carries `others` for lesson input
  (control: old `mode.ts`); the start-screen stop count and the new stops said, saved, read back after reload.
- Listener (`pnpm listen`, new rig scenarios on an analytic gate world; numbers are estimates to confirm):
  VL-C1 gate side: when the next gate is at least 15 degrees off the nose, the target stem's ear on that side is louder
  by 2 dB and leads in time in at least 90 % of half-second windows (control: mirrored flight 0 %).
  VL-C2 miss vs pass: `target.miss` and `target.note` differ by at least 3 scale steps in pitch and their spectral
  centroids by a factor of at least 1.5 (control: miss rendered with the gate note's timbre fails).
  VL-O1 others side: a drone at 5 m, 30 degrees left/right: ILD at least 2 dB and lead in at least 90 % of windows
  (control: panner bypassed). VL-O2 front/back: centroid in front over behind at least 1.5 (control: no low-pass).
  VL-O3 two drones told apart: fundamentals at least 2 scale steps apart. VL-O4 no cacophony: short-term loudness of the
  mix with 2 others at 5 m at most 3 LU over the same flight without them; the beacon hum's band stays at least 12 dB
  over motor + others + room at 20 m (VL-B5 method); hazard stem level unchanged within 0.5 dB (control: others at
  priority 101 steal a hazard voice and fail). VL-O5 third drone: no third `others` stem energy (control: cap 3).
  `pnpm listen:words` for every new line; TTS length fixtures (`measure-tts.ps1`); `proof:audio` once.
- Page probe (`sonic-int-review.ts`): R10 course in a scan: open "Fly a course" on the fixture scan, scripted flight
  through gate 1: `__gsfpv.sonic().hum` points at gate 1 then gate 2, `fly.gate` said, lap time said (control: the live
  build, no menu item). R11 rooms: a fake room socket feeding two poses (the review serves no /api, so the probe
  injects poses through the rooms hook): the plan carries 2 `others.motor`, the third pose none. Both take the GPU lock.

## 4. Risks, owner decisions, not verified

Risks:
- Masking (R13): other motors share the low band with our own motor and the hum; mitigated by scale notes, a pulse
  rate, the 2-voice cap and VL-O4; only listeners can say it is not tiring.
- Front/back by timbre is a learned code; it needs a lesson line and the glossary, or it is noise.
- A scan's coarse walls (16 cm cells at x5) make `castRay` line of sight approximate; a gate behind thin foliage may
  flip between gate and path point (hysteresis needed, same as on-course 8/11 degrees).
- Opening an analytic lesson inside a room swaps the flown session (`lessons.ts:252-254`) and drops the pilot out of
  the room's scan; room mode must offer only scan templates.
- Shift is "down" in the mode and the rooms keys catch Shift+O first: a pilot descending and pressing O hears "who is
  around"; to be checked on the page.
- Recording size: `others` per frame at 60 Hz for 8 pilots (estimate 50 kB a minute); replay of room flights must
  carry them.

Owner decisions (default first):
1. A missed gate in free course flight: default "say it, keep the clock, the hum goes back to the missed gate";
   option "end the attempt" as in lessons.
2. How many other drones sound: default the 2 nearest within 15 m; options 1, or 3 with the hazard cap kept.
3. A scan without a course: default "explore tour of open spaces"; options pilot-placed points, or no target.

Not verified:
- How people hear it: no blind pilot has flown any of this; the listener measures ears of a dummy, not understanding,
  fatigue or speed of learning. First release needs a session with at least two blind pilots and the owner.
- Whether a 15 Hz pose stream interpolated gives a steady enough motor position (rooms-plan 2.4 promises < 5 cm at
  150 ms; not measured with the sound).
- Generated course quality for sound: gates tuned for sight (`packages/tracks/src/generate.ts`); legs may be too
  short for the hum to settle.
- `freeSpace()` time on large scans in the page (course generation took 15-31 s, tracks lane estimate).
- The phone program: no camera host exists; the claim that `SonicWorld.castRay` from a depth map suffices is a design
  statement, not a test.
- Whether center-throttle lands before `sound2-settings`.
