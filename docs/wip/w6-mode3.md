# w6-mode3: stick modes 1 to 4 (train 5)

A pilot who flies Mode 3 asked for it (Facebook, 2026-11-28). Branch w6-mode3 from origin/main eecefe1d.

## Status

- [x] S1 inventory (below), the setting 1..4 and the mapping, unit tests, negative control NEG OK (commit 012aab44)
- [x] S2 drawings and texts follow the setting (HUD, controls card, wizard pictures and texts, first-minute touch hint), the setting easy to find (72561085); acceptance at 1536x730 scale 1.25 on a local release build with a simulated gamepad and the live negative control (c80635af); gates (Claim 8)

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

### S2 built

- `apps/fly/src/ui/stick-words.ts` (new, pure): what each stick does in words by the mode (`stickText`, `sticksLine`), a drawn well's label (`wellLabel`), the touch arm line naming the pad that carries the throttle (`throttleDownText`). Every text that names a stick goes through it.
- Wizard (`ui/radio.ts`): the stir screen asks "Which stick mode do you fly?" with four buttons (2x2, each names what its left stick does) and the line "You can change it later: Settings, Controls, Stick mode."; the header button names the mode short and steps 1, 2, 3, 4. The well labels of its pictures follow the mode (`ui/radio-art.ts`); the "Left stick up" lines already did (sideOf).
- HUD: the arm card's knobs already followed the setting (S1); the touch arm line names the right pad in Mode 1 and 3 (`ui/hud.ts`).
- Controls card (`ui/controls-card-logic.ts`, `app/builtin/how-to-fly.ts`): the touch pads' texts by the mode; the Sticks row of the radio and gamepad card says the mode, what each stick does and where to change it.
- Touch hint over the pads (`devices/touch.ts`, the first-minute line): by the mode.
- Texts: new keys stick.pair.*, stick.line, stick.where, wizard.mode.3/4, wizard.modeWhere, arm.blocked.throttleTouchRight; wizard.mode.1/2 and wizard.modeAsk reworded; removed (now composed): touch.hint, play.touch.hint.climb/throttle, play.card.padLeftClimb/padLeftThrottle/padRightText, play.card.radioSticks. In en, es, pl, ru.
- Design note: there is no separate first-minute menu that names sticks; the first minute shows the touch hint and the controls card, both covered.

## What the owner does

Answer to the pilot (the path of clicks): open the simulator, press key Esc (or click Pause at the top right), click Settings, click Controls on the left; the first row is Stick mode: click Mode 3. It applies at once and is remembered. The same question is on the first screen of setting up a gamepad or radio ("Which stick mode do you fly?").

What the pilot gets: with a gamepad (and with the on-screen sticks of a phone) the left stick is pitch and roll, the right stick throttle and yaw; the sticks on the HUD card, the setup pictures and the "How to fly" card draw and name them that way. A real radio already sends by its own mode (set on the radio); for it the setting only changes how the simulator draws the sticks. The keyboard layout does not change.

To see it yourself: the steps above with a gamepad; push the left stick up: the drone pitches forward and the left stick on the HUD card goes up; the right stick up: the throttle rises. Reload: still Mode 3. Click Mode 2: as before.

Screenshot looked at once (U:/Temp/gsfpv-train4/shots/w6-mode3-after-set.png): the Settings panel on the Controls group, the Stick mode row first with Mode 1 / Mode 2 / Mode 3 / Mode 4 side by side and Mode 3 marked, the Switches line of the Xbox pad under it; nothing overlaps.

## Claims

1. For each mode, the left stick up and the right stick up of a standard gamepad give the right function with + sign, Mode 2 is the profile untouched; a radio is never remapped. `npx vitest run packages/input/test/stick-mode.test.ts`: 10 passed.
2. The on-screen sticks follow the mode; Mode 2 is the old layout; the setting offers 1..4 with default 2. `npx vitest run tools/bench/test/w6-stick-mode.test.ts`: passed.
3. Both S1 test files fail on origin/main: neg_control.py --ref origin/main ... -- npx.cmd vitest run packages/input/test/stick-mode.test.ts tools/bench/test/w6-stick-mode.test.ts: NEG OK.
4. The determinism hash holds: `npx vitest run tools/bench/test/a6-reference.test.ts`: 1 passed (run again in S2).
5. Every text that names a stick follows the mode, Mode 2 says what it said, every text is in en es pl ru: `npx vitest run tools/bench/test/w6-stick-words.test.ts tools/bench/test/app-controls-card.test.ts`: passed; NEG OK against the S1 head (neg_control.py --ref HEAD on stick-words.ts, controls-card-logic.ts and the en locales, before the S2 commit).
6. The pilot's path on a local release build (72561085 plus the probe), 1536x730 at scale 1.25, a simulated standard gamepad, Mode 3 picked by mouse (key Esc, then clicks: Settings, Controls, Mode 3, the panel's cross): `node tools/bench/scripts/w6-mode3-probe.mjs http://localhost:7560/en <out>`: 8/8 PASS (base, set3, left3 with the HUD's left knob up, right3, fly3, reload3, fly2same: the craft tips the same way as with Mode 2's right stick, cosine 0.79, back2 identical to base). evidence/2026-11-19/w6-mode3/accept-local.json.
7. The same probe on the live site fails the lane's steps: set3, left3, right3, fly3, reload3 FAIL; base and back2 PASS (they are "as before"); fly2same fails there only because fly3 never armed. evidence/2026-11-19/w6-mode3/accept-live-negative.json.
8. Gates: `gates.py --only typecheck,vitest,architecture,i18n,b18,leaks,catalog` on c80635af: typecheck, architecture, i18n, catalog, b18, leaks PASS; vitest reported FAIL with code 1, but its log shows 462 test files passed, 1 skipped, 5856 tests passed, 0 failed: the code comes from one "Unhandled Error: [vitest-pool]: Timeout starting forks runner" (a worker that did not start on the shared, loaded machine), not from a test. Not re-run (one gates run per tree); the merged train's run and CI repeat it.

## Not verified

- No person, no phone, no real gamepad and no real radio took part. The gamepad was a fake standard-mapping pad on the Gamepad API (an Xbox id) with a setup seeded as the wizard saves it in Mode 2; the probe did not walk the wizard in Mode 3 (its texts are unit-checked through the locales; its 2x2 mode buttons were not looked at in a picture).
- The on-screen sticks in Mode 1, 3 and 4 are unit-tested (TouchPads), not touched on a page.
- fly3 measures the tilt of the craft's up axis over 400 ms of the pitch stick, compared with Mode 2's right stick; the size depends on the lift-off, so the check is the direction (cosine over 0.7) and a tilt of at least 0.1.
- On the live run, settings were stored only in the headless browser's own storage; nothing was sent to or created on the site.

## For the lead

- A pilot gets stick modes 1 to 4 (default Mode 2: nothing changes for anybody who does not pick). Gamepads (standard mapping, no known table) and the on-screen sticks fly by it; a radio keeps its own channel order and only its drawings follow; the keyboard is unchanged.
- Path for the answer to the pilot: key Esc (or Pause) > Settings > Controls > Stick mode > Mode 3; also asked on the first setup screen of a gamepad or radio.
- Files: packages/input (stick-mode.ts new, calib.ts, index.ts), packages/prefs defs/input.ts, apps/fly (controls.ts, app/prefs.ts, app/builtin/how-to-fly.ts, devices/touch.ts, play/touch-map.ts, ui/radio.ts, ui/radio-art.ts, ui/hud.ts, ui/controls-card-logic.ts, ui/stick-words.ts new, ui/wizard.css), the fly locales (root, play, mode; en es pl ru), docs/settings.md and apps/site features.json (generated), tools/bench/src/accept-v08-play.ts (the expected touch hint), tests and the probe.
- Deploy: page only. No API, rooms, nginx or sound package.
- Live checks after deploy: w6-mode3-probe.mjs against the live site (8 PASS expected), accept-v08-play T1 (its touch hint now reads "Right stick: forward, back, left and right." instead of "Right stick: fly.").
- Not verified: no real radio, no real gamepad in a hand, no phone.

## Cost notes

- S1: the most replies went to finding that a gamepad has no built-in layout (the wizard maps it), which decided the remap design; a line in docs/agent-map.md on "stick mode" would have saved four greps.
- S2: the most replies went to the acceptance probe (the settings panel stays open on key Esc while an option has the focus, which kept the flight paused; and a clean measure of "pitches forward"); a shared probe helper that opens and closes Settings by mouse would make the next lane cheaper.
- Review (r-w6-mode3): the most turns went to the wizard's save path (where Profile.mode is written and what the check screen's state holds) and the two release builds; a note in the lane's status on every place that writes Profile.mode would have saved four reads.

## Review

Verdict: SHIP (independent check r-w6-mode3, 2026-11-28; full text in the reviewer's file reviews/w6-mode3.md).

- PROVEN, repaired (ed7a7f3a): a mode picked with the wizard's header button on its check screen saved the Mode 2 axes labelled with the new mode, so a game controller kept flying Mode 2 while the setting and every drawing said Mode 3. Now `profileToSave` (packages/input stick-mode.ts) moves the sticks from the mode they were found in (`axesMode` in ui/radio.ts mount) on Fly and Export. Unit test in packages/input/test/stick-mode.test.ts, NEG OK; page probe tools/bench/scripts/w6-mode3-review-probe.mjs (Modes 1, 4, reload, Mode 2 again, the wizard header): before 5/6 (wizardHeader3 FAIL), after 6/6 PASS, evidence/2026-11-19/w6-mode3/review-*.json.
- PROVEN, not repaired, not worse than live: right after a mode change on the check screen, that screen draws the old axes under the new labels until Fly (the live site does the same for Modes 1/2).
- DOUBT: a radio exposed by a browser as a standard-mapping gamepad would be remapped; a pre-mode-field profile drawn in Mode 1 would read as Mode 2.
- Gates on the review tree: typecheck, architecture, i18n, b18, leaks PASS; vitest exit 1 from worker timeouts on the loaded machine (9 files, 10 tests, "Test timed out in 120000ms" / "Timeout waiting for worker"); the same 9 files run alone: 182 passed.
- For the lead: the review adds ui/radio.ts and packages/input stick-mode.ts changes; still page only.
