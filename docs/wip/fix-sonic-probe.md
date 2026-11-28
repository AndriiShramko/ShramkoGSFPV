# fix-sonic-probe (train 5, car 9): the flaky live check sonic-course-wroclaw

## Status

- [x] S1 diagnose the probe's flight before the press; repair it (sonic-int-review.ts r11, also used by sonic-course-wroclaw-n and sonic-in-place-tunis); OLD 6 runs against NEW 6 runs on a local release build, render off, sideways speed at the press in one table. Commits a09765b5 (records the attitude, flight unchanged), 2c1defc3 (the repair), the step-3 commit after it (the line bound only where the speed is judged), the S1 done commit (evidence + this file)
- [x] S2 NEW probe 3 times against the live site (LIVE_ONLY=sonic-course-wroclaw), 3 of 3 PASS; gates; dist removed; tree clean. The S2 commit (evidence/2026-11-19/fix-sonic-probe/s2-live-new.json + this file)

### S2 table: NEW probe (2091d5c0) against the live site https://gsfpv.flyreelstudio.eu (release 8e65a181), `LIVE_ONLY=sonic-course-wroclaw bash deploy/live-checks.sh`, 3 runs one after another

| run | vel x,y,z at press m/s | heading deg | roll deg | side across nose m/s | turn stop | free at press m | live check |
|---|---|---|---|---|---|---|---|
| live-1 | 0.39, 0.05, -7.04 | 3.01 | 0.06 | 0.02 | on target | 40 | PASS (all 3 items) |
| live-2 | 0.37, 0.10, -6.92 | 2.98 | 0.02 | 0.01 | on target | 40 | PASS (all 3 items) |
| live-3 | 0.36, 0.06, -6.92 | 2.87 | 0.05 | 0.01 | on target | 40 | PASS (all 3 items) |

Spread of velocity x at the press on live: 0.03 m/s (car 6 on the old probe: -1.92, then 0.10 and -0.62). Gates typecheck, vitest, architecture, i18n, b18, leaks: all PASS (U:/Temp/gsfpv-train4/fix-sonic-probe/gates.log). dist removed.

Base note: `git submodule update` could not fetch the pin 9ac7876 from origin (C:/dev/gsfpv-t7-base); it was fetched read-only from C:/dev/gsfpv-t7-hot/packages/sonic-fpv into this copy's submodule. Nothing in packages/sonic-fpv was edited.

### S1 diagnosis

How the probe flew before the press (tools/bench/src/sonic-int-review.ts r11): the keyboard choice on the Controls screen (the game scheme, play/game.ts: W flies forward along the AIM heading, Q/E move the aim at up to 120 deg/s ramped in 0.25 s, the body's nose follows the aim through a P loop), then turnToOpenSide: taps of Q/E of 20 or 60 ms of WALL time, read between taps on the body's nose, stopping at the first moment the nose's own tube of rays reached the needed 18 m ("free ahead"), then W held 1.5 s of wall time, then Backslash.

What makes the spread: the heading the turn ends on. The stop rule "free ahead" ends the turn at the EDGE of the free sector, judged on the body's nose, which lags the aim by up to about 8 degrees while the aim turns (120 deg/s over KYAW 14); after the stop the body still turns on to the aim. So the end heading depends on how many frames fell between a tap and the next read: +0.6 to -14.7 degrees in 6 local runs. Across the nose the craft is steady in every run (side speed -0.01 to 0.02 m/s, roll under 0.2 degrees, yaw rate under 0.3 deg/s): the "sideways" speed of the live log (world velocity x) is the forward speed along a heading that differs run to run, and a heading 15 degrees off flies along the side of the street (free way at the press 28.4 m against 40 m on the target line; live car 6: a crash 30 m on).

The page: a craft left alone or held on W does NOT drift sideways (side speed under 0.03 m/s at the press in all 13 runs): the page is not part of it.

The repair (one mechanism, `preflight` and the aim-based turn in r11): the turn ends ON the target direction (the 30-degree ray direction with the most free way, as chosen before), read on the game scheme's aim (window.__gsfpv.play().game.aimYawDeg), with taps sized to the error left and the aim let come to rest before each read (within 1 degree); then the craft must hover on the aim (nose within 1 degree, yaw rate under 3 deg/s, roll under 2 degrees, under 0.3 m/s) within 4000 sim ticks; W is held for 1500 SIM ticks (in-page wait on sim.tick); the press waits (at most 1000 more ticks) until the nose holds its line (the same bounds and under 0.3 m/s across the nose). The item now also requires that steady pre-flight (the line bound where the speed is judged): stricter, no retry.

### S1 table: local release build c2f719dc, render off, `soniccheck wroclaw` settings (Z5_SPEEDS=5, Z5_FLIGHT_S=60, Shift+G), 3 runs at a time

| run | vel x,z at press m/s | heading deg | side across nose m/s | turn stop | free at press m | item "keeps the speed" |
|---|---|---|---|---|---|---|
| old-1 | -1.19, -6.90 | -9.72 | -0.01 | free ahead | 28.9 | PASS |
| old-2 | -1.48, -6.79 | -12.21 | -0.01 | free ahead | 28.5 | PASS |
| old-3 | -1.76, -6.77 | -14.59 | 0.00 | free ahead | 28.4 | PASS |
| old-4 | -1.75, -6.69 | -14.65 | 0.00 | free ahead | 28.8 | PASS |
| old-5 | 0.09, -7.18 | 0.57 | 0.02 | free ahead | 40 | PASS |
| old-6 | -1.23, -6.81 | -10.15 | -0.01 | free ahead | 28.9 | PASS |
| new-1 | 0.49, -6.99 | 3.85 | 0.02 | on target (3.15) | 40 | PASS |
| new-2 | 0.43, -6.86 | 3.45 | 0.02 | on target | 40 | PASS |
| new-3 | 0.41, -7.02 | 3.22 | 0.01 | on target | 40 | PASS |
| new-4 | 0.50, -6.94 | 3.97 | 0.02 | on target | 40 | PASS |
| new-5 | 0.48, -6.91 | 3.86 | 0.02 | on target | 40 | PASS |
| new-6 | 0.44, -6.91 | 3.53 | 0.02 | on target | 40 | PASS |
| new-n-1 (KeyN, the sister check) | 0.52, -7.11 | 4.11 | 0.01 | on target | 40 | PASS ("makes a course" PASS) |

Spread of velocity x at the press: OLD 1.85 m/s (-1.76 to 0.09), heading 15.2 degrees; NEW 0.11 m/s (0.41 to 0.52), heading 0.9 degrees. All three items of the live check (free flight, keeps the speed, makes a course) PASS in all 13 runs; locally the old probe did not crash (the live crash needs the 15-degree heading AND the live cue timing). Every r11 run on Wroclaw also fails "the course was flown to its end" (60 s cap; not an item of the live check) and 3 of 13 fail "the speed is kept on the switch off" (old-5, new-1, new-n-1; not an item of the live check either). new-1..6 ran on 2c1defc3; the step-3 commit changed only the item's condition, new-n-1 ran on it. Evidence: evidence/2026-11-19/fix-sonic-probe/s1-local-old-new.json.

## What the owner does

Nothing: this lane changes a release check only, no page. The next release runs `deploy/live-checks.sh` as before; sonic-course-wroclaw should no longer fail on a lucky or unlucky turn.

## Claims

1. The craft's heading at the press of r11 on Wroclaw no longer depends on frame timing: 0.9 degrees of spread in 7 runs against 15.2 degrees before. Proof: `sh U:/Temp/gsfpv-train4/fix-sonic-probe/runs.sh new 6 3` against a local release on 7740, then summary.mjs; last result in the S1 table.
2. The live check sonic-course-wroclaw passes on the live site with the new probe, the craft steady on its target line at the press. Proof: `sh U:/Temp/gsfpv-train4/fix-sonic-probe/live3.sh` (3 x `LIVE_ONLY=sonic-course-wroclaw bash deploy/live-checks.sh`); last result 3 of 3 PASS, vel x 0.36 to 0.39 m/s (S2 table).

## Not verified

- No person, phone or real controller took part; all runs are headless Chrome with rendering off.
- Tunis (sonic-in-place-tunis) uses the same r11 flight and has no walls in the local release folder: its new turn is not run locally, and S2 ran only sonic-course-wroclaw on live (as the stage says), so the new turn on Tunis is not verified anywhere.
- sonic-course-wroclaw-n ran once locally (new-n-1, PASS), not on live.
- 3 live runs cannot prove the old failure rate (1 in 3 in car 6) is gone; the proof is the spread (heading 15.2 -> 0.9 deg locally, 0.14 deg on live), not the count.

## For the lead

- Cause: r11's turn to the open side stopped at the EDGE of the free sector, read on the body's nose that lags the aim; the end heading depended on frame timing (+0.6 to -14.7 deg), and the "sideways" vel x was forward speed along a skewed heading (15 deg off flies along the street side: the car-6 crash).
- Repair (tools/bench/src/sonic-int-review.ts only): turn ends ON the target read on the game aim, hover on the aim, W for 1500 SIM ticks, press when the nose holds its line (bounds now part of the item; no retry). Same r11 flight serves sonic-course-wroclaw-n and sonic-in-place-tunis.
- Local release, render off: OLD 6 runs vel x spread 1.85 m/s, NEW 6+1 runs 0.11 m/s, all PASS (S1 table, evidence s1-local-old-new.json).
- Live 8e65a181: NEW 3 of 3 PASS, vel x 0.36..0.39 m/s (S2 table, evidence s2-live-new.json).
- The page is not in it: across the nose the craft drifts under 0.03 m/s in all 16 runs.
- Files: tools/bench/src/sonic-int-review.ts, docs/wip/fix-sonic-probe.md, evidence/2026-11-19/fix-sonic-probe/*.json. Deploy: nothing (a release check only). Live checks to run next release: sonic-course-wroclaw, sonic-course-wroclaw-n, sonic-in-place-tunis.
- Not verified: Tunis with the new turn; wroclaw-n on live.

## Cost notes

- S1: about 30 replies; most went to the submodule pin that origin did not have and to the probe's 1650 lines. Cheaper: the probe recording the attitude at the press from the start would have named the cause from the car-6 log alone.
- S2: about 12 replies; the 3 live runs in one blocking script and S1's summary.mjs reused made it cheap. Cheaper: none worth naming.
- Review: about 20 replies; most went to the two release builds and the load scripts for the loaded runs. Cheaper: a ready load script (second page, busy threads) in tools/bench.

## Review

Verdict: SHIP (independent check, 2026-11-28). The diff keeps the item whole and makes it stricter; the turn ends on the aim, and W and the steady wait run on sim ticks. The sister check wroclaw-n runs the same r11. Only the probe, this file and the evidence changed. Own runs on a local release of d2435afb: 4 of 4 PASS under no load, busy threads, a second page, and both; vel x at the press 0.32 to 0.50 m/s; the turn stopped on target every time. Negative control: a scratch build whose switch-on calls respawnStart makes the item FAIL (a new life, 7.13 -> 0.13 m/s). Live 8e65a181, one run: PASS, vel x 0.36 m/s. DOUBT, not proven: a turn that hits its 10 s wall cap ('timeout') or reads no aim does not fail the item; it never happened (3.9 to 4.3 s). Nothing repaired. Full review: U:/Temp/gsfpv-train4/reviews/fix-sonic-probe.md.
