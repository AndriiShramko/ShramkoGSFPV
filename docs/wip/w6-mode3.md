# w6-mode3: stick modes 1 to 4 (train 5)

A pilot who flies Mode 3 asked for it (Facebook, 2026-11-28). Branch w6-mode3 from origin/main eecefe1d.

## Status

- [x] S1 inventory (below), the setting 1..4 and the mapping, unit tests, negative control NEG OK (commit: see git log, "w6-mode3 S1")
- [ ] S2 drawings and texts follow the setting (HUD, controls card, wizard pictures and texts, first-minute menu), the setting easy to find, acceptance at 1536x730 scale 1.25 on a local release build with a simulated gamepad, gates

### S1 inventory: where a stick's axis becomes throttle, yaw, pitch or roll (origin/main eecefe1d)

- Gamepads (`apps/fly/src/devices/gamepad.ts` GamepadSource) and radios on WebHID (`devices/hid.ts`): raw axes only. The axis of each function comes from the pilot's profile (`packages/input/src/calib.ts` Profile.axes, `mapFrame`), made by the wizard, or from a known controller's table (`packages/input/src/known-devices.ts`: the DJI virtual joystick, by function; EdgeTX by name only). There is no built-in gamepad layout.
- The wizard (`apps/fly/src/ui/radio.ts` + calib.ts CalibrationWizard): asks for throttle, yaw, pitch, roll in turn and records the axis that moved, so the channel order (`channelOrder`, AETR...) is detected. The mode question sits on the stir screen (Mode 1 / Mode 2 buttons); the picture and the line "Left stick up" come from `ui/radio-art.ts` sideOf(fn, mode). The chosen mode is saved in Profile.mode and in the setting.
- On-screen sticks of a phone (`devices/touch.ts` TouchSticks): fixed: left throttle + yaw, right pitch + roll (Mode 2), whatever the setting.
- Keyboard: `devices/keyboard.ts` + `play/keys.ts` MODE2_KEYS (pilot profile: W/S throttle, A/D yaw, arrows pitch/roll) and GAME_KEYS (easy play). Not a stick; not changed by this lane.
- HUD stick display (`ui/hud.ts` arm card): radio-art knobsFrom(ch, mode), mode = Profile.mode, else the setting.
- Controls card (`ui/controls-card-logic.ts`, `ui/controls-card.ts`): keyboard caps (MODE2_KEYS) and two touch pads (S2 checks their texts).
- The setting: prefs `input.stickMode`, options 1 and 2, default 2 (`packages/prefs/src/defs/input.ts`), on the Controls settings screen with the Switches row under it (`app/builtin/settings.ts`).
- What a pilot can choose today: Mode 1 or Mode 2, and only for the drawings (wizard, HUD). Touch is always Mode 2, the keyboard always the Mode 2 layout; a gamepad or radio flies whatever the pilot pushed in the wizard. Mode 3 and Mode 4 do not exist.

### S1 built

- `packages/input/src/stick-mode.ts` (new): StickMode 1..4, STICK_LAYOUT, parseStickMode, sideOf, knobsFrom, fnsFromSticks, sticksFollowMode, profileInMode.
- Setting `input.stickMode` options 1..4, default 2. `controls.ts` getStickMode() returns 1..4; the HUD draws by the setting (not the profile's old mode).
- On-screen sticks: `play/touch-map.ts` TouchPads (pure) lays the pads out by the mode; `devices/touch.ts` uses it, a new mode takes the pads at the next touch with no finger down.
- Game controller (Gamepad API, standard mapping, no known table): `Controls.raw` flies `profileInMode(profile, mode)`; the wizard opens a saved profile in the current mode. A radio (WebHID, a USB joystick without the standard mapping, a known controller) is never remapped.
- Help text and option labels 3 and 4 in en, es, pl, ru (`packages/i18n/locales/fly/mode/*.json`); docs/settings.md and apps/site features.json rebuilt by scripts/gen-catalog.ts.

## What the owner does

(S2)

## Claims

1. For each mode, the left stick up and the right stick up of a standard gamepad give the right function with + sign, Mode 2 is the profile untouched; a radio is never remapped. `npx vitest run packages/input/test/stick-mode.test.ts`: 10 passed.
2. The on-screen sticks follow the mode; Mode 2 is the old layout; the setting offers 1..4 with default 2. `npx vitest run tools/bench/test/w6-stick-mode.test.ts`: passed.
3. Both test files fail on origin/main: neg_control.py ... -- npx.cmd vitest run packages/input/test/stick-mode.test.ts tools/bench/test/w6-stick-mode.test.ts: NEG OK.
4. The determinism hash holds: `npx vitest run tools/bench/test/a6-reference.test.ts`: 1 passed.

## Not verified

(S2)

## For the lead

(S2)

## Cost notes

- S1: the most replies went to finding that a gamepad has no built-in layout (the wizard maps it), which decided the remap design; a line in docs/agent-map.md on "stick mode" would have saved four greps.
