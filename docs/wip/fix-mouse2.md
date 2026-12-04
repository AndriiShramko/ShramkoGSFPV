# fix-mouse2 (train 5, car 12)

Lane question: the live check fix-sonic-mouse failed once in five runs on its reference row 'game' (the ordinary game scheme
on scene 39e63ce9). Is the PAGE or the CHECK wrong? Base: origin/main 62e07d7dbca9fa54ab6df74374a4bd63b43fe64c (release 62e07d7d).

## Status

- [x] S1 Q1 and Q2: the two tables and the decision (no repair)
  - [x] probe records the page's state with every trail sample (readState; FSM_REPEAT, FSM_WALLS=off switches)
  - [x] local release build of the base (dist, walls copied), render off
  - [x] Q1: 30 runs of the row game local (0 stand) and 20 live (2 stand)
  - [x] Q2: 30 runs in open air (median 0.6, worst 0.6 degrees)
  - [x] the decision: CHECK is wrong
- [x] S2 repair of the probe by the decision rule, negative control 3 of 3, 20 of 20 local, 5 live runs
  - [x] the probe: the game row flies in open air (walls off) and holds Space until the flying state (armed, not crashed, 1.5 m over ground and over the start); crash or never-lifted row flown again at most twice, said in JSON and line; judge helpers in fix-sonic-mouse-judge.mjs with a unit test (6 pass)
  - [x] negative control: scratch dist (yaw loop gain set to 0 in a copy of the built main js): 3 of 3 FAIL flying-no-follow
  - [x] 20 of 20 PASS local, 0 retries, largest overshoot 0.6 degrees, take-off at most 0.8 s
  - [x] 5 live runs against https://gsfpv.flyreelstudio.eu (release 62e07d7d), LIVE_ONLY=fix-sonic-mouse: 5 of 5 PASS, all six rows each, 0 retries, game overshoot 0.5 to 0.6 degrees; evidence/2026-12-03/fix-mouse2/s2-summary.json (dist and the scratch dist removed, servers stopped)
- [x] S3 gates (typecheck, vitest, architecture, b18, leaks: all pass), dist removed, For the lead written

## Facts from the five live runs (ship-car9/live .. ship-car11/live-r3, row game)

- 4 PASS, 1 FAIL (ship-car11/live): heading before -125.2 (aim -107.2), 12 of 12 samples exactly -125.2, armed true,
  crashed false in every sample (code A). The state letter shows: not crashed and armed, yet the heading never moved.
- The passing trails swing wide: one reaches -16 and -24 (aim after the move -77.2) before settling.

## Q1: the state in which the heading stands

Method: the probe (tools/bench/scripts/fix-sonic-mouse-probe.mjs) records, with every trail sample and once before the move: tick and frame
counters, pause, crashed, armed, position, speed, height over ground (groundM), landed, throttle, the contact, crash and respawn counts
(the page keeps the last 500 events, so the contact count saturates at 500), open cards. The page gives no wall distance. Raw files:
U:/Temp/gsfpv-train4/fix-mouse2/{q1,q1-space3,q1-live,q2}.json. Local = release build of the base (dist, walls from train3), port 7940, render off.

| series | runs | heading stands | FAIL | state when it stands |
|---|---|---|---|---|
| local, probe as it is (Space 0.7 s) | 30 | 0 | 0 | none stands |
| local, Space held 3 s (diagnostic) | 6 | 0 | 1 | run 2: the page rewound the craft in the middle of the mouse move (respawns 1), aim reset: turn 22.6 of 30, heading 20 degrees off before |
| LIVE (read only, the same probe) | 20 | 2 (runs 10 and 14) | 2 | see below |

The state in every row, local and live, at the moment of the move: armed true, crashed false, paused false, the tick moves by about
1000 every 0.1 s sample (the page steps; it did not stop), no card (only the walls panel that is always there), height over ground
0.02 m (on the ground at the spawn, 30 of 30 local and 20 of 20 live), in contact with the scan (117 to 255 contacts counted before the move).
The craft leaves the ground only during the trail, after W is let go (groundM above 0.5 at some sample in 28 of 30 local and 17 of 20 live rows).
The two live rows where the heading stands:
- run 10: position frozen (0.84, 1.87, 0.72) over the whole trail while the speed state reads 3.0 m/s and the throttle 0.03: the craft is
  pinned against the scan's collision by W (heading -85.1 for 12 samples); aim -77.2 and gimbal 5 are right.
- run 14: position frozen (0.88, 1.89, 1.46), speed 0.02, throttle 0.46, never above 0.02 m: the craft sits on the ground wedged in the
  collision (heading -123.3 for 12 samples); aim -77.2 and gimbal 5 are right.
Not crashed in either (crash count 0, no respawn), so "crashed and waits for the respawn", "paused", "a card holds the game" and "the headless
page stopped stepping" are all refuted; the live failure of ship-car11/live (-125.2 for 12 samples, armed, not crashed) is the same state.
Local 0 of 30 against live 2 of 20 is not explained by this lane (same code, sha 62e07d7d; the walls copy or the timing may differ); the
live stands are the proof of the state.

## Q2: the overshoot in open air

Open air = the walls switched off (window.__gsfpv.wallsSwitch.set(false), FSM_WALLS=off): nothing to bump, the craft climbs to 5.1 - 5.4 m.
30 runs, row game, the same path (Space 0.7 s, W held, 300 px right and 50 px up): the heading before the move -107.2 exactly (the aim);
the heading goes to the new aim and stays; the largest sample past the asked 30 degrees: median 0.6, worst 0.6 degrees; the final
turn 29.9 to 30.0 in all 30. With the walls on (the ordinary row) the swing is 21 to 66 degrees past the ask (local median 44, live median 48):
that swing is the craft scraping the scan at the spawn, not the page's turn.

## Decision (S1)

CHECK is wrong. The page follows the mouse (aim moved 30 and gimbal 5 in every row, both live failures included; open-air overshoot 0.6 degrees,
below the 10 degree line), and the heading stands only while the craft is on the ground at the spawn and pinned or wedged in the scan's
collision: not the flying state, nothing a pilot steers (he presses the respawn key or lifts off and flies on). S2: the probe waits for the
flying state (armed, not crashed, in the air) before it measures, flies the row again after a crash or a pin (at most twice, said in the JSON
and the terminal line), and FAILS a row that is in the flying state and does not follow the mouse, or never reached it (with that reason).
Side note for the lead (not a mouse matter): at this scan's spawn the craft needs several seconds to get off the ground and can pin there.


## Claims

1. The game row of the probe flies in open air and measures only in the flying state. Proof: `FSM_REPEAT=20 node tools/bench/scripts/fix-sonic-mouse-probe.mjs <base> <out.json> 39e63ce9 game` against the local release build: 20 of 20 PASS, 0 retries, overshoot at most 0.6 degrees, take-off at most 0.8 s.
2. It FAILs when the craft flies and does not follow the mouse: a scratch copy of the built main js with the yaw loop gain set to 0: 3 of 3 FAIL (flying-no-follow). Proof: evidence/2026-12-03/fix-mouse2/s2-negative-control.json.
3. The judge helpers are tested: `npx vitest run tools/bench/test/fix-sonic-mouse-judge.test.ts` (6 pass).
4. Live: 5 of 5 runs of `LIVE_ONLY=fix-sonic-mouse bash deploy/live-checks.sh <folder>` PASS (release 62e07d7d).

## Not verified

- No person, no phone and no real mouse in a visible window took part: the mouse moves are page-made events under a real headless pointer lock.

## For the lead

- State: the heading stood while the craft sat on the ground at the spawn, pinned or wedged in the scan's collision (armed, not crashed, not paused, no card, the page stepping): 0 of 30 local, 2 of 20 live, plus the one failure of ship-car11.
- Decision CHECK: the page follows the mouse (aim 30 degrees and gimbal 5 every time); open-air overshoot of the game scheme: median 0.6, worst 0.6 degrees (limit 10). No PAGE DEFECT.
- The probe now: the game row flies with the walls off, holds Space until the flying state, measures only there; after a crash or a craft that never lifted it flies the row again, at most twice, said in the JSON and the terminal line; flying and not following = FAIL flying-no-follow; never flying = FAIL with that reason. No tolerance widened, no assert dropped.
- Proof: negative control (yaw gain 0 in a scratch dist) 3 of 3 FAIL; repaired probe 20 of 20 PASS local; 5 of 5 PASS live (62e07d7d); gates typecheck, vitest, architecture, b18, leaks pass.
- Files: tools/bench/scripts/fix-sonic-mouse-probe.mjs, fix-sonic-mouse-judge.mjs, tools/bench/test/fix-sonic-mouse-judge.test.ts, deploy/live-checks.sh (the fix-sonic-mouse line comment only), docs/wip/fix-mouse2.md, evidence/2026-12-03/fix-mouse2/. Nothing in apps/fly or packages.
- Deploy: no page deploy; the check is a script (live check: fix-sonic-mouse).
- Side note, not a mouse matter: at this scan's spawn the craft needs seconds to get off the ground with the walls on, and can pin there.
- Not verified: no person and no real mouse in a visible window took part; local 0 of 30 against live 2 of 20 stands is unexplained.

## Cost notes

- S3: one gates run, no repeats.
- S1 (so far): the page exposes no wall distance; the probe records position, speed, ground height, counters, pause and cards instead.
- S2: the take-off took most replies: with the walls on the craft never lifts at this spawn (measured 9 s of Space), the ground reading at the spawn is bogus (1.75 m while the craft sits on the surface) and with the walls off it reads null. Reading a short take-off trail into the row first would have saved three runs.
- Review: the most turns went to the two builds and their servers; a ready release dist of the head in the temp folder would save two.

## Review

Verdict: SHIP (independent check, train 5). Recorded live rows 11 and 15 of q1-live.json (the lane wrote 10 and 14, counted from 0) show the held state: groundM 0.02, position frozen 12 of 12 samples, armed, not crashed, aim -77.2 and gimbal 5 right. Own runs: game row 15 of 15 PASS local (release of the head, render off), 0 retries, overshoot 0.5 to 0.6 degrees, take-off 0.7 to 0.8 s; own negative control (the mouse turns the aim and craft only half: look() yaw x0.5 in a scratch copy of the built main js) 3 of 3 FAIL flying-no-follow, turn 15 of 30; live once (LIVE_ONLY=fix-sonic-mouse, release 62e07d7d) PASS, six rows, 0 retries, game overshoot 0.6 degrees at 1536x730 x1.25 with the pointer lock. Repaired (PROVEN by code and a unit test that fails on the old code): a flight that was free and had not reached the turn when it crashed was flown again; it is now judged (FAIL flying-no-follow), and a crash retry records the crash sample (crashAt, crashState) in the JSON. Other five rows unchanged; nothing under apps/ or packages/.
