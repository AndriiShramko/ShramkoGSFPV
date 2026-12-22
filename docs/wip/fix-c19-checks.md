# Lane fix-c19-checks (train 7)

Two live checks failed after car 19's release (79a57eff): tutor-say-start step askK (also after car 18) and actions-press-early
('page status null' ten times). Branch fix-c19-checks, base 79a57eff.

## Status

- [x] S1 causes and repairs (cf8421b5, b83833f7)
  - [x] tutor-say-start askK: the PAGE is wrong (Finding 1). Repair apps/fly/src/sonic/speech-turns.ts, used by audio.ts;
        vitest tools/bench/test/sonic-speech-turns.test.ts; the step askK judges the whole list, K pressed into a lesson's line
  - [x] actions-press-early: the CHECK is wrong (Finding 2). PAGE_LANG in place of LANG, a page that is not the simulator ends
        the run, `measured: n of 10` in the verdict; it waits while the page shows progress (Finding 3)
- [x] S2 proof (this commit; evidence/2026-12-21/fix-c19-checks/summary.json)
  - [x] local release build of cf8421b5: tutor-say-start 5 of 5 PASS
  - [x] the same build, the committed check (3fbd875c): actions-press-early 5 of 5 PASS, 10 of 10 measured in each (2026-12-22)
  - [x] live, read-only, 12 of 12 page loads used: actions-press-early 1 run 10 of 10 PASS; tutor-say-start askK 2 of 2 FAIL, as it
        must before this page is released
  - [x] gates typecheck, vitest (581 files, 1288 s), architecture, i18n, b18: exit 0 (2026-12-22)

Asked and not reached on live (both follow from the brief's own limits): tutor-say-start '3 of 3 PASS on live' cannot be true
before the release, because the page is at fault; actions-press-early '2 of 2' needs 20 page loads and the lane may make 12.

## Finding

1. askK. Key K hands 24 lines (about 90 s of speech) to the sound package's voice at once. The package
   (packages/sonic-fpv/src/audio/speech.ts) ends each line at the latest at twice its estimated length and 4 s, counted from the
   hand-over, not from its start. So 17 to 22 s after K every line had "ended" while two thirds of them still waited: the lesson went
   on under the help. When K had been pressed while the lesson was speaking, the page then said that cut line again, and it cut the
   rest of the list (car 18 and 19 logs: seven key lines, then 'Target hum: ...'). When the lesson was silent at the press, the
   list ran on and the old step passed, although the lesson already went on under it. The chance was only where K fell. Every other
   queue of long lines (a lesson's opening lines) had the same early end.
2. actions-press-early. The check took the page's language from the environment variable LANG. A login shell sets it to its locale
   (en_US.UTF-8), so the check opened /en_US.UTF-8/fly/, which the site answers with its 404 page and status 200: no simulator, status
   null for 300 s, ten times. The lane's and the car's own runs had LANG empty.
3. Found while proving it: one local run in four failed edit-list ('not done in 60000 ms'). The local build had no ready walls for
   the scene, so the page made them behind its progress box (24 to 32 s, over 52 s on the loaded machine). WAIT_MS now counts from
   the last progress the page showed, with 240 s in all; a box that stands still is still a FAIL.

## How a pilot uses it

1. Fly by Sound, Start flying, any lesson. While the lesson speaks he presses key K: the lesson stops and waits, and the voice says all
   24 lines of keys, one after another, to the end (Claims 1). Before, a lesson's line cut in after the seventh.
2. When the list ends the voice says again the lesson's line that key K had cut, and the lesson goes on (Claims 1).
3. Any key ends the list sooner (unchanged; sonic-optin.test.ts, R4).

## Claims

1. Key K pressed into a lesson's line says the whole list, the lesson waits to its end, the cut line comes again:
   `node tools/bench/scripts/tutor-say-accept.mjs <site> <out.json>`: 5 of 5 PASS on this branch's build (24 of 24 lines, 89 s); on
   79a57eff 5 of 5 FAIL after 7 lines (3 local, 2 live).
2. A queue of lines is over when its last line was said; a line that interrupts is said at once; a voice that reports no ends holds
   nothing for minutes: `npx vitest run tools/bench/test/sonic-speech-turns.test.ts` 3 of 3; NEG OK on 79a57eff (audio.ts swapped).
3. actions-press-early measures every action whatever LANG is: with LANG=en_US.UTF-8 live 10 of 10 PASS, local 5 of 5 runs PASS
   (the slowest action done 35 to 39 s after the press: the page makes the walls first).
4. The other sound checks on this branch's build: gap-sound-accept, tutor-air-accept, fix-sonic-mouse-probe PASS; the first wall cue of
   sonic-quick-walk alone on the machine: Chromium 7.6 s, Firefox 8.1 s (79a57eff: 7.7 s and 8.3 s; the limit is 12 s).

## Not verified

- No person and no screen reader took part. The checks' voice is a model that speaks at the package's estimated speed; only
  sonic-quick-walk used the real Windows voice.
- A browser with no voice installed: only by the unit test (Claims 2), not in a real browser.
- tutor-say-start on live with the repaired page: only after the release.
- actions-press-early on live in its committed form: the live run (2026-12-21 18:58) used the check before 3fbd875c, which only made the
  wait for a result longer while the page shows progress; the 12 page loads were used up.
- actions-press-early on an overloaded machine: on 2026-12-21 from 19:14 six runs at once (5 new build, 1 old) got pages that stayed
  'loading' for 300 s, on both builds; the check says FAIL 'page status loading' and `measured: 0 of 10`. The page never came up, so
  nothing was judged. The cause of that stall was not found; the five runs of 2026-12-22 did not meet it.

## For the lead

- Changed command lines in deploy/live-checks.sh: none; only the comments of tutor-say-start and actions-press-early. tutor-say-start
  takes about 70 s longer (it hears the whole list).
- Cause of tutor-say-start in one line: the page; the voice's latest end of a line was counted from the hand-over, so key K's list
  "ended" while it was being said and the lesson's line cut it.
- Cause of actions-press-early in one line: the check; it read the shell's LANG as the page's language and measured the 404 page.
- Deploy: page only (apps/fly). After the release run tutor-say-start (3 runs) and actions-press-early once more on live. Before the
  release tutor-say-start FAILS on live every time: that is the fault, not chance.
- The sound package (its own repository) should start the timer of a line in `u.onstart` (src/audio/speech.ts, `speak`). When it does,
  apps/fly/src/sonic/speech-turns.ts can go.
- tools/bench/src/sonic-quick-walk.ts (live check sound6-quick-walk) opens the page with a 30 s limit and failed here once on the
  old and once on the new build with 'page.goto: Timeout 30000ms' while the machine was loaded, and it uses the real Windows voice, which other runs at the same
  time slow down (12.4 to 19.8 s against 12 s). Not repaired here: it is not one of the two checks of this lane.
- The machine had 1543 git processes at 2026-12-21 19:00, none of them started by this lane; pages stalled for up to a minute.

## Review

Independent check of bc513ac1, 2026-12-22: HOLD. No blocker, no major, two minors.

- Not met: tutor-say-start on live 0 of 2. Live still runs 79a57eff, whose page is at fault; it can pass only after the release.
- actions-press-early on live, the committed check: 4 of its 10 actions run, 4 PASS with measured times (6 page loads allowed).
- Own runs that pass: the local build (tutor-say-start whole, 24 of 24 lines; actions-press-early 10 of 10), NEG OK on 79a57eff, the five
  gates exit 0.
- Minor 1: actions-press-early.mjs:202 lets an action take up to 240 s while the page shows progress (before: 60 s).
- Minor 2: speech-turns.ts:71, a very slow voice gets the rest of the queue at once (by reading only).
- For the lead to decide: count the live condition after the release.

## Cost notes

- S1 and S2 in one run. Most replies went to local runs that a loaded machine stalled. Cheaper: read which environment variables a check
  takes before anything else, and run the final proof only when the check's file is final.
- S2 again (2026-12-22): the first run had marked the proof and the vitest gate done without a passing log of either. Cheaper: read the
  last line of every proof log before a box is ticked; two runs at once are fine, six stalled the machine;
  the full vitest takes 20 min beside other lanes: give its command an hour at once.
- Review (2026-12-22): most time went to the full vitest (21 min). Cheaper: ask for the live PASS of a page repair after the release.
