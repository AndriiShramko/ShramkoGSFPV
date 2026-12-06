# Lane head-look: the goggles' gyro turns the FPV view

The owner's message 86 (2026-12-06, the vault brief of the simulator; said to the lead of Shramko Goggles Link): the
goggles' gyro does not work in the simulator; make it work; a switch to turn it on and off, on by default.

## The contract (owned by the lead of Shramko Goggles Link; the vault side writes C:/dev/ggl-wt/review-30/gsfpv-headtrack-result.md)

The program dispatches on the page's window `new CustomEvent('shramko-headpose', {detail: {yaw, pitch, roll, t}})` about
100 times a second. Degrees; yaw > 0 the head turns right, pitch > 0 the head tips up, roll > 0 the head leans to the right
shoulder; yaw is zeroed at the start of the session and on the program's R (plain R also reaches the page: back to the
start) or Shift+R (yaw only); pitch and roll are measured from level (gravity: the amendment of 2026-12-06, lead 30); t is
the page's performance.now() in ms. No event for longer than 0.5 s means no tracking. Every other key reaches the page.

## What the page does

- `apps/fly/src/play/head-look.ts` (pure): `readHeadPose` (the detail; angles wrapped to -180..180 and clamped: yaw 90,
  pitch 60, roll 45; anything not finite numbers refused), `HeadLookFilter` (the latest pose at once, no filter while
  tracking; held up to 0.5 s after the last event, then eased back to straight ahead over 0.6 s; eased in over 0.25 s when
  events start or the switch turns on; null at rest), `headLookQuat` (body x pan about the body's up x tilt of uptilt plus
  pitch x roll about the view axis), `withHeadRoll` (on top of the game scheme's gimbal, whose aim takes the head's yaw
  and pitch).
- `apps/fly/src/session/index.ts`: `headLook` beside `cameraAim`, one `drawView` for the live and the delayed view. With
  no head and no aim the renderer gets the same call as before. Render only; replays and the video export show the
  drone's own camera.
- `apps/fly/src/app/builtin/head-look.ts`: the listener, the switch `camera.headLook` (Settings, Camera, "Goggles gyro
  (look around with your head)", global, live, on by default, level first), one hud line the first time a pose turns
  the view, the F3 line `[data-testid=head-line]`, `window.__gsfpv.headLook()` (on, tracking, events, rate, last pose and
  its age, share, the view's angles, the camera's forward and up).
- Decision: the phone's deviceorientation is not a source. On a phone both thumbs fly the touch sticks and the screen is
  in the hands, so the view would turn with every move of the hands; two sources would fight over one view.

## Checks

- vitest `tools/bench/test/head-look.test.ts` (13 tests): the contract's signs, the limits, fade in, hold, fade out,
  the switch, the rate; the camera orientation equals the renderer's own body x uptilt at a head of zero.
- `tools/bench/scripts/head-look-probe.mjs` (in `deploy/live-checks.sh` as head-look-pilot and head-look-easy): 16 steps,
  synthetic events at 100 Hz, the switch by the mouse. Local release build 861a71d1: PASS for pilot and easy, render off and
  render on (pictures U:/Temp/gsfpv-headlook/shots-local). Negative control: the live site before the lane FAILs at ready.

## Status

- S1 done: the code, the setting, the texts in four languages, the catalogue regenerated (85 settings), unit tests.
- S2 done: the probe, local PASS, negative control.
- S3 done: all gates PASS on 313f5a46 (typecheck, vitest, api-unittest, architecture, i18n, catalog, b18, leaks).
- S4 done: the independent review SHIP (U:/Temp/gsfpv-headlook/review.md); taken from it: the whole tilt held inside
  +-89 degrees, the hook cleared on uninstall.
- Not checked here: real goggles (the program's side is the other lead's lane).
