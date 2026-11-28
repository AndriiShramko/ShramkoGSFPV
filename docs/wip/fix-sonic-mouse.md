# Lane fix-sonic-mouse (train 5)

The owner's message 84 (2026-11-28): in Fly by Sound flown with the keys W A S D and the mouse, the mouse changes only the
pitch and does not turn the craft. His rule: keyboard and mouse fly like an ordinary game everywhere, the sound mode included.

Work copy C:/dev/gsfpv-t7-n-scan, branch fix-sonic-mouse from origin/main 6d57d2c4. Temp U:/Temp/gsfpv-train4/fix-sonic-mouse.
Ports 7820-7839 (7821: the base build).

## Status

- [x] S1 point 1: the table and the cause (this commit). Probe tools/bench/scripts/fix-sonic-mouse-probe.mjs, evidence
  evidence/2026-11-19/fix-sonic-mouse/s1-base.json.
- [ ] S2 points 2 to 5: the repair in apps/fly with unit tests for the turn logic, the hints that name the mouse (en es pl ru),
  the probe PASS on the head and FAIL on the base.
- [ ] S3 accept-fly (game scheme and sound items, SITE on a local port), gates typecheck,vitest,architecture,i18n,b18; dist
  removed; tree clean; For the lead.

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

## What the owner does

(S2 fills this.)

## Claims

(S2 fills this.)

## Not verified

- No person, no real mouse in a visible window, no phone and no real controller took part: the mouse movement is a `mousemove`
  with movementX/Y made by the page inside a real pointer lock of headless Chrome (as tools/bench/src/accept-v09-keys.ts does);
  trusted moves under the lock are dropped and counted (`stray` in the evidence: 0 in five rows, 3 in hover-turn).
- The game scheme's reference row turns 27.1 of 30 degrees at the read moment: the craft bumps the spawn's surroundings in
  scan 39e63ce9 and its heading swings for about 0.5 s (the trail in the evidence), then settles on the aim.

## For the lead

(S3 fills this.)

## Cost notes

- S1: the most replies went to the probe's measurement (a crash into the spawn's wall with W held from rest, stray trusted
  mouse moves under the lock, the heading not settled at the first read); the probe now takes off with Space and judges from
  the aim. Cheaper: start from accept-v09-keys' stray filter and a take-off before any measured turn.
