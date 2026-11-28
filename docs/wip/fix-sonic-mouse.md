# Lane fix-sonic-mouse (train 5)

The owner's message 84 (2026-11-28): in Fly by Sound flown with the keys W A S D and the mouse, the mouse changes only the
pitch and does not turn the craft. His rule: keyboard and mouse fly like an ordinary game everywhere, the sound mode included.

Work copy C:/dev/gsfpv-t7-n-scan, branch fix-sonic-mouse from origin/main 6d57d2c4. Temp U:/Temp/gsfpv-train4/fix-sonic-mouse.
Ports 7820-7839 (7821: the base build).

## Status

- [x] S1 point 1: the table and the cause (this commit). Probe tools/bench/scripts/fix-sonic-mouse-probe.mjs, evidence
  evidence/2026-11-19/fix-sonic-mouse/s1-base.json.
- [x] S2 points 2 to 5 (2b0a270f repair, this commit probe and evidence): the repair in apps/fly, unit test
  tools/bench/test/sonic-mouse.test.ts (NEG OK on origin/main), the hints that name the mouse (en es pl ru), the probe PASS on
  the head (evidence/2026-11-19/fix-sonic-mouse/s2-head.json) and FAIL on the base (s2-base.json: the five sound places).
- [x] S3 (this commit): accept-fly B6 B7 B9-B16 all PASS with `accept-fly target: http://localhost:7820` on the release build
  of d0b223e0 (evidence/2026-11-19/fix-sonic-mouse/s3-accept-fly/); the sound items tutor-air-accept 9 of 9 PASS and
  gap-sound-accept 9 of 9 PASS on the same build (s3-tutor-air.json, s3-gap-sound.json); gates typecheck,vitest,architecture,
  i18n,b18,leaks (result in Claims 6); dist removed; tree clean; For the lead written.

## S1: the table (base build of origin/main 6d57d2c4, headless, 1536x730 at scale 1.25, ?render=off)

The pilot's path: open the place, start it by a mouse click, a click into the scene (the pointer lock: held in every row),
key Space 0.7 s (the motors start), key W held, the mouse moved 300 px right and 50 px up inside the lock (asked: a turn of
30 degrees, a tilt of 5 degrees), W let go 0.3 s later, read 1.5 s after the movement. "turn" is the heading after, from the
aim before the movement (the heading before is still settling after the take-off).

| place | maxYawDps | mouse turn asked | heading turn | aim change | gimbal change | owner's fault |
|---|---|---|---|---|---|---|
| ordinary game scheme (reference) | none (KEY_TURN_DPS 120 for keys only) | 30 | 27.1 | 30 | 5 | no |
| free flight by sound (?sonic=fly, lesson scan-free) | 120 | 30 | 0 | none (null) | 5 | YES |
| ears-walls (listening only: autoArm false, speeds 0) | 0 | 30 | 0 | none (null) | 5 | YES (half alive) |
| move-speed | 60 | 30 | 0 | none (null) | 5 | YES |
| hover-turn | 90 | 30 | 0 | none (null) | 5 | YES |
| free-garden | 120 | 30 | 0 | none (null) | 5 | YES |

## S1: the cause

One cause in every sound place, whatever the lesson's cap: the first look's hypothesis (the cap 0 or 60) is refuted, the yaw is
dead at 120 as at 0.
- Every sound flight, the free flight included, runs a lesson: app/input.ts setLesson installs play/lesson-pilot.ts LessonPilot,
  which flies the craft with its OWN GameAssist (`LessonPilot.game`), fed by the keys as intents (GamePilot.intents: send()
  passes the keys on and returns before its own GameAssist is updated).
- The mouse goes to the OTHER GameAssist: play/mouse-look.ts -> app/builtin/play.ts onMove -> devices/keyboard.ts mouse() ->
  GamePilot.look -> `GamePilot.game.look`. That one is never updated while a lesson runs, so its aimYawDeg stays null and the
  yaw piles up in `pendingYaw`, which nothing reads. The craft's heading loop reads `LessonPilot.game.aimYawDeg`, which only
  the turn keys move.
- The pitch works because the camera reads the gimbal from GamePilot.game (app/builtin/play.ts aim(): gimbalDeg), and its yaw
  falls back to the craft's heading (aimYawDeg null): exactly "pitch works, yaw does not".
- Behind it, once the aim is joined: LessonPilot's GameAssist clamps the heading loop's rate to the lesson's cap
  (play/game.ts update: `rate = clamp(yawGain * err, -caps.yawDps, caps.yawDps)`), so the mouse would follow at 60 deg/s in
  move-speed, hover-height, move-stop and not at all in the five ears-* lessons (cap 0). The cap is one number for the turn
  keys' rate and the heading loop's bound; S2 splits them.
- ears-walls (and the other ears-* lessons: autoArm false, maxSpeedMps 0, maxClimbMps 0, maxYawDps 0) is listening only: the
  craft never arms, yet the gimbal tilts with the mouse: the page is half alive.

## S2: the repair

- play/game-pilot.ts: `GamePilot.lesson` (set with `intents` by app/input.ts setLesson) is the lesson pilot while a lesson runs;
  `GamePilot.look` passes the mouse to it (`LessonPilot.look`), and `GamePilot.aimer` is the GameAssist the camera follows (the
  lesson pilot's, else its own). app/builtin/play.ts aim() and the bench hook read `aimer`. With no lesson nothing changes.
- play/game.ts: a lesson's `maxYawDps` (GameCaps.yawDps) bounds the turn KEYS' aim only; the heading loop follows the aim as in the
  game scheme (the clamp `rate = clamp(yawGain * err, -caps.yawDps, caps.yawDps)` is gone).
- play/lesson-pilot.ts: `lessonHoldsStill(a)` (no auto-arm, speed, climb and turn caps all 0: exactly the five ears-* lessons)
  takes neither mouse axis; `setAssists` of such a lesson resets the aim and the gimbal; app/builtin/play.ts says once per such
  lesson, at the first mouse movement, play.game.nothingToSteer.
- Texts: play.game.nothingToSteer (new) and sonic.say.helpFlyTurn (now names the mouse first; spoken by K's help and listed on
  the start screen, sonic/key-hints.ts FLY_HELP), en es pl ru.

| place | maxYawDps | asked | heading turn base | heading turn head | gimbal base / head |
|---|---|---|---|---|---|
| ordinary game scheme (reference) | none | 30 | 29.5 | 27.4 | 5 / 5 |
| free flight by sound (scan-free) | 120 | 30 | -0.3 | 30 | 5 / 5 |
| ears-walls (listening only) | 0 | 30 | 0 (aim none, gimbal 5: half alive) | 0 (aim 0, gimbal 0, note shown) | 5 / 0 |
| move-speed | 60 | 30 | 0 | 30 | 5 / 5 |
| hover-turn | 90 | 30 | 0 | 30 | 5 / 5 |
| free-garden | 120 | 30 | 0 | 30 | 5 / 5 |

## What the owner does

1. Opens a sound page (the free flight by sound, or a lesson from the lesson menu), starts it with a click, clicks into the scene:
   the mouse is captured.
2. Holds key W and moves the mouse left or right: the craft turns with the hand and W flies where it now faces; mouse up or down
   tilts the view. In a lesson whose turn keys are slow (move-speed, 60 deg/s) the mouse is still followed at once.
3. In a listening lesson (ears-walls and the other ears-*), a mouse movement moves nothing and a note says: This lesson is for
   listening: the craft stays still, there is nothing to steer.
4. Key K (the keys' help) and the start screen's key list now say: Mouse left or right: turn on the spot. Or the Left and
   Right arrows, or Q and E. (S3 shortened it to two short sentences: the S2 wording broke the host lines' length rule,
   tools/bench/test/sonic-say-length.test.ts, in en es pl.)

## Claims

1. In every lesson the pilot flies and in the free flight by sound, one mouse movement of 30 degrees with W held turns the craft
   by 30 (within 3) and tilts the gimbal by 5; a 90 degree movement is followed within 0.6 s in move-speed (keys capped at 60),
   whose turn key still keeps 60 deg/s; the game scheme with no lesson is unchanged. Proof: `npx vitest run
   tools/bench/test/sonic-mouse.test.ts`: 8 passed; on origin/main's five source files it fails (neg_control.py: NEG OK).
2. A lesson that holds the craft still (exactly the five ears-* of the shipped lessons) takes neither mouse axis. Proof: the same
   test file (the ears-walls and the shipped-lessons items).
3. On a release build of the head at 1536x730 scale 1.25, headless, inside a real pointer lock, all six places PASS (the mouse
   turns the craft in the five flown places; ears-walls moves nothing and shows the note); on the base build the five sound
   places FAIL and the reference passes. Proof: `node tools/bench/scripts/fix-sonic-mouse-probe.mjs http://localhost:7820
   evidence/2026-11-19/fix-sonic-mouse/s2-head.json` (pass true) and the same on the base build (s2-base.json, pass false).
4. The touched tests and types hold: `npx vitest run --changed origin/main` 87 files, 1054 passed; `pnpm --filter ./apps/fly
   typecheck` rc 0.

5. The flight the change touches is unchanged elsewhere: on the release build of d0b223e0 served at http://localhost:7820,
   `cd tools/bench && SITE=http://localhost:7820 npx tsx src/accept-fly.ts B6 B7 B9 B10 B11 B12 B13 B14 B15 B16` prints
   `accept-fly target: http://localhost:7820` and all ten PASS; `node tools/bench/scripts/tutor-air-accept.mjs
   http://localhost:7820 <out>` pass true (9 of 9) and `node tools/bench/scripts/gap-sound-accept.mjs http://localhost:7820 <out>`
   pass true (9 of 9).
6. The gates hold: `python -X utf8 C:/Users/andri/.claude/skills/gsfpv/scripts/gates.py --repo C:/dev/gsfpv-t7-n-scan --only
   typecheck,vitest,architecture,i18n,b18,leaks` on c1d67108: all PASS but vitest (sonic-say-length: the S2 turn hint too long in
   en es pl); after the shorter hint, `npx vitest run` of the 30 test files that read the sound texts: 413 passed, and the gates
   `--only vitest,i18n,b18,leaks` on 4c6a5315: all PASS (typecheck, architecture: the text change touches neither).

## Not verified

- No person, no real mouse in a visible window, no phone and no real controller took part: the mouse movement is a `mousemove`
  with movementX/Y made by the page inside a real pointer lock of headless Chrome (as tools/bench/src/accept-v09-keys.ts does);
  trusted moves under the lock are dropped and counted (`stray` in the evidence: 0 in five rows, 3 in hover-turn).
- The game scheme's reference row turns 27.1 of 30 degrees at the read moment: the craft bumps the spawn's surroundings in
  scan 39e63ce9 and its heading swings for about 0.5 s (the trail in the evidence), then settles on the aim.

- The probe's reference row (the game scheme) bumps the scan's surroundings near the spawn after it has turned (one sample
  swung to -150 degrees): the probe judges "turned" as the heading reaching the asked turn at some sample (`reachedAt`); a
  dead mouse never reaches it, so the negative control holds.
- The note of a listening lesson is a HUD message (ui/messages.ts tell, info): it is not spoken; a blind pilot does not use the
  mouse to steer.

## For the lead

1. Cause, the same in all five sound places (free flight scan-free cap 120, move-speed 60, hover-turn 90, free-garden 120, ears-walls 0): the mouse fed GamePilot's own GameAssist, while a lesson flies LessonPilot's; behind it the cap clamped the heading loop. Not the lesson values.
2. Repair: GamePilot.look goes to the lesson pilot (GamePilot.lesson, aimer for the camera); maxYawDps bounds the turn keys only; a lesson that holds still (lessonHoldsStill: the five ears-*) takes neither axis and says play.game.nothingToSteer once.
3. Heading turn for a 30 degree mouse move, base -> head: game scheme 29.5 -> 27.4 (bumps the spawn, reaches 30); scan-free -0.3 -> 30; move-speed 0 -> 30; hover-turn 0 -> 30; free-garden 0 -> 30; ears-walls 0 with gimbal 5 (half alive) -> 0 with gimbal 0 and the note.
4. packages/sonic-fpv: nothing needed; no lesson value is changed (maxYawDps 0 in the ears-* lessons is right: they hold still).
5. Files: apps/fly/src/play/{game-pilot,game,lesson-pilot}.ts, apps/fly/src/app/{input,builtin/play}.ts; locales fly/play and fly/sonic (en es pl ru); tools/bench/test/sonic-mouse.test.ts; tools/bench/scripts/fix-sonic-mouse-probe.mjs; evidence/2026-11-19/fix-sonic-mouse/.
6. Deploy: page only (apps/fly and the locales); no API, rooms, nginx or sound package. Live checks after deploy: fix-sonic-mouse-probe.mjs against the live base (must PASS), accept-fly B9-B16, tutor-air-accept, gap-sound-accept.
7. Not verified: a real mouse in a visible window (the moves are page-made inside a real headless pointer lock); the live-site negative control was not run (the base build of origin/main FAILS instead, s2-base.json).
8. build-release needs Node 22 on PATH (C:/Users/andri/node-v22): the default Node 20.10 fails in rolldown (node:util styleText).

## Cost notes

- S1: the most replies went to the probe's measurement (a crash into the spawn's wall with W held from rest, stray trusted
  mouse moves under the lock, the heading not settled at the first read); the probe now takes off with Space and judges from
  the aim. Cheaper: start from accept-v09-keys' stray filter and a take-off before any measured turn.
- S2: the most replies went to the probe's reference row (the game scheme's craft bumps the scan near the spawn, so a single read
  flakes) and to a second base build for the negative control. Cheaper: judge a turn by "reached" from the start and keep the base
  build's dist until both runs are done.
- S3: the most time went to the release build failing on the default Node 20.10 (rolldown needs node:util styleText) and to
  accept-fly writing its JPGs into evidence/<today>; cheaper: put C:/Users/andri/node-v22 first on PATH before the build and
  move accept-fly's output straight after the run.
- Review: the most replies went to two release builds (head and base, about 4 min each); cheaper: one shared base build per train for every lane's negative control.

## Review



Verdict: SHIP (independent check, 2026-11-28, head f8c45c35). Own runs on release builds of the head and of the base 6d57d2c4,

headless, 1536x730 at scale 1.25, pointer lock by a click, key W held, a 30 degree mouse turn inside the lock: head turns 30 of 30

in the free flight (cap 120), hover-height (cap 60) and corridor (cap 90), gimbal 5; the base turns 0 in all three (aim none, gimbal

5: the owner's fault). The lane's probe: head pass true (6 of 6), base pass false (the five sound places). No flyable lesson has

maxYawDps 0 (only the five ears-*, held still). No test of the game scheme changed; app-game, app-play, sonic-*, a6-reference: 86

passed. packages/sonic-fpv untouched; texts only in the locales, four languages. No proven finding, nothing repaired.

DOUBT (not proven): the heading loop is no longer clamped in a lesson for a radio or gamepad pilot either; the aim still moves at

the cap, so only a transient differs.
