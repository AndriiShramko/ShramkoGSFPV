# Train 5: lead note (start here)

Written 2026-11-26 12:50 UTC by the lead of train 4, whose chat had grown to about 60 % of its context. The owner's
rule (vault brief, message 78): a lead whose context grows hands the work to a new chat; the lead keeps the smallest
context it can and gets short, exact results from the workers. History, only when needed: docs/wip/train4-lead.md
(336 lines; read its last State section by slice, never whole). The owner's words are in the vault brief
the verbatim brief in the vault's project folder of the FPV simulator (`01 - Projects/FPV-*3DGS*/`, the one file whose
name ends with `ShramkoGSFPV (...).md`), messages 77 to 80 at its end (read them by slice:
`grep -nE "^## 2026-11-2[56], \S+ (7[789]|80) "`). THIS NOTE STAYS IN LATIN LETTERS: Cyrillic in the repo's docs fails
gate B18 for every lane; name a vault note by words, not by its Russian file name.

## Lead 2, state at 2026-11-26 17:45 UTC (it overrides the sections below where they differ)

- Vault git is repaired: merge 2bd2a8a, backup ref `backup/main-20261126-1828`, `main` level with `origin/main`.
- The week's control: the conductor has a DAILY SHARE (`train4.py plan --share`; skill gsfpv, references/train.md). New
  model runs start only while the weekly percent is under 25 % at 2026-11-26 18:00 UTC plus 8.5 points a day; the plan's
  limit_stop is 80 (the hook's border for work outside publications is 83). The event SHARE (once a day) wakes nobody.
  The reading at 17:40 UTC: 20 %. Agents started inside the lead's chat are NOT held by it: `limit_reserve.py status`
  before each. API credits: none left (both grants burned), everything runs on the subscription.
- W4 is DONE: skills limit-safe-work 2.7.0 (the model table, the lead's ceiling and hand-over, no closing question, the
  line of spend) and gsfpv 2.2.0 (the section about the train's lead); vault commits 1fd4b93 and 032258a.
- Jobs added (prompts C:/dev/.gsfpv-lanes/prompts/t10-*.md; opus, but w5-inv is sonnet):
  - fix-fly (priority 1, copy gsfpv-t7-hot) and r-fix-fly: the accept-fly failure, page or probe.
  - w1-diag (2, copy gsfpv-t7-n-share; its document C:/dev/.gsfpv-lanes/designs/w1-diag.md) and r-w1-diag, which tries
    to refute the diagnosis. S1 (Rule, History) was done at 17:36 UTC.
  - w3-wash (3, copy gsfpv-t7-base, --wake): W3 step 1.
  - w2-pilot (4, copy gsfpv-t8-tutor-air) and r-w2-pilot: W2's three APPLY decisions in ONE lane (the ground default,
    the camera line, the catalogue from the pause menu).
  - w5-inv (5, reads C:/dev/gsfpv-v03, writes one vault note in the project's research folder): W5's inventory.
- The watcher wakes on FAILED, HOLD, END, `DONE r-fix-*`, `WAKE DONE w<N>-*`, `DONE r-w<N>-*`.
- NEXT, at the wakes:
  1. r-fix-fly's verdict. Page: release the repair (ship_chain.sh). Probe only: it rides the next car. The result goes
     into STATE.md's first bullet.
  2. w3-wash done: W3 step 2 is ONE agent with the web inside the lead's chat (model sonnet) that collects sources on
     prop wash and on 65 mm whoops of the Air65 class (mass, motors, props, battery, thrust to weight, rates, public
     blackbox logs) into a vault note; then an opus lane builds the model and the preset (step 3). While such an agent
     runs: `plan --max-parallel 2` (the norm is 3 at once, the conductor counts only its own).
  3. r-w1-diag says SHIP: plan the repair lanes from the design page of the document (the owner's ideas a to d) and the
     next car: n-save and n-scan (both SHIP), W1's repair, w2-pilot, fix-fly.
  4. W5 after w5-inv: two web research agents (sonnet: cutting a splat scan into named objects; physics and breaking
     on splats in a browser), one opus design of the staged plan (a small first stage, the MCP design), one critic pass
     (agent gs-critic, model opus). The plan is a vault note in the project folder. No building.
- The owner: the first report of this chat carried car 5's path and the three questions of t8-plan Part D. One question
  is open with him, by button: whether the lead answers Dawid in the Facebook thread (a group comment, so the rules of
  the fb-engage skill apply).

### 2026-11-26 17:50 UTC: w3-wash is done (one run), W3 step 2 runs

- The finding (C:/dev/gsfpv-t7-base, branch w3-wash, docs/wip/w3-wash.md, 'For the lead'): the prop wash model exists
  since feec5618 (2026-10-16, packages/sim-core/src/wake.ts). Nothing removed it: it is opt-in per preset (D38,
  docs/decisions.md:76) and only nazgulf5v3, machr5sport and taurusx8 carry it. The default craft pavo20pro-3s (the
  default since bcef1bf6) never had it; the setting physics.propWash does nothing on any whoop. A preset air65-1s
  already exists (no prop wash in it). Term ON with the 5-inch estimates on Pavo20: thrust -5.7 %, 2.1 deg/s: too
  weak to feel, so the size needs a model change, not only three preset fields.
- DECIDED (the lead; the owner asked for a physically right prop wash, message 78): prop wash becomes ON by default on
  every craft, scaled by class. That moves the determinism hash of a6-reference (1d01ca5b -> a new one) and needs a
  SIM_CORE_VERSION bump: accepted, the new hash is recorded by the lane of step 3; old recordings become older-build.
- W3 step 2 runs as an agent inside the lead's chat (general-purpose, model sonnet, with the web): sources on prop wash
  by class (the vortex ring state against v_h, the shake band, ducts) and the data of a 65 mm whoop of the Air65
  class, blackbox logs. Its note (W3-SOURCES below): the vault, project folder, research/, the ShramkoGSFPV note about prop wash and
  65 mm whoops with the sources. The conductor is at `--max-parallel 2` while it runs: put it back to 3 after.
- NEXT for W3: step 3 as an opus lane in C:/dev/gsfpv-t7-base on branch w3-wash (prompt to write from the note's last
  table): the model scaled by disc loading, the presets (pavo20pro-3s, air65-1s and the 5-inch ones re-based), a test
  with a negative control, the new a6 hash; its check r-w3-model.

### 2026-11-26 18:05 UTC: W3 step 2 came back, step 3 is queued

- The research note is in the vault (W3-SOURCES, each number
  marked measured, manufacturer, community or estimate). The main numbers: thrust is lost between 0.5 and 1.7 v_c/v_h
  with the peak at 1.2 to 1.4, up to 20 % (Veismann 2022, a 152 mm rotor); fluctuations begin near 0.4 v_h on a 63 g
  quad (arXiv 1909.09069); v_h at hover: whoop 5.68, Pavo20 7.85, 5-inch 7.03 m/s; the Air65 hovers at 35 % throttle,
  17.3 g dry, thrust to weight about 4.7 (the preset's 3.5 is low). Champion editions exist: V1 (30000 KV, 17.9 g)
  and Air65 II Champion (36000 KV, 16.6 g, the maker claims 6.3).
- Its gaps: the size and time scale of the thrust FLUCTUATION, the maker's own pages (HTTP 429), the frequency pilots
  see. A second agent (w3-research-2, sonnet) appends them to the same note; its last action creates
  U:/Temp/gsfpv-train4/w3-research-2.done, the file that releases w3-model.
- Public blackbox logs were not found by the web search: job w3-bbl (opus, priority 4, writes only to
  U:/Temp/gsfpv-train4/w3-bbl and one vault note in the same research folder, about the blackbox logs of 65 mm whoops) looks in GitHub issues with gh,
  decodes with the official viewer's parser taken as source, measures by script. 'No public log exists' is a valid end.
- Queued: w3-model (priority 3, copy gsfpv-t7-base, branch w3-wash, prompt t10-w3-model.md, three stages: the model,
  the presets and the new a6 hash, the numbers and the pilot) and r-w3-model.
- 18:08 UTC: the second pass is back and in the note (three added sections, the table corrected); the
  conductor is at 3 again and w3-model is released. Its numbers: the thrust's standard deviation over hover thrust
  rises from 0.03 to about 0.10 at the peak ratio (Veismann 2022, read off figures); 20 to 50 rotor revolutions a
  cycle (Stack 2004), so about 7 to 23 Hz on a whoop (an estimate); pilots report 20 to 100 Hz on 5-inch quads. The
  maker's pages, opened in the built-in browser: Air65 17.3 g, battery 7.11 g, thrust to weight 5.26 (Freestyle),
  5.82 (Race), 6.4 (Champion); motor 0702SE II 23000 KV 32.0 g at 4 V with the 1219S-3P propeller; camera 25 to 50
  degrees. Still no source: the shake of a 31 mm rotor, the gyro swing in deg/s, a whoop's prop wash frequency.
- State at 18:08 UTC, the week at 23 %: fix-fly in S2, w1-diag in S3 (its last), w2-pilot has S1 and S2, w3-model,
  w3-bbl and w5-inv are ready and wait for a slot.

### 2026-11-26 18:35 UTC: W1's diagnosis stands (r-w1-diag: SHIP), the repair lanes are queued; fix-fly: the probe

- THE CAUSE (C:/dev/.gsfpv-lanes/designs/w1-diag.md; the check U:/Temp/gsfpv-train4/reviews/w1-diag.md): car 3
  (72d4babf) made planCourse walk from `a.core`, the detail-richest window of the voxels (scan.ts:317, plan.ts:311); the
  spawn, which is the camera the scan's author set, is never read. A scan whose roughest place is a badly captured
  fringe gets every course there: scan eb5f51dc, gate 1 at 540 m from the camera; with the anchor at the spawn 2 m,
  and a mean splat rank of 0.99 instead of 0.50. The check repeated it with its own seed (0.45 to 0.99) and on Wroclaw
  (0.82 to 0.96). The picture: U:/Temp/gsfpv-train4/shots/w1-diag-eb5f51dc-live-old-neg.png (sent to the owner).
- DECIDED. R1 is lane w1-anchor (priority 1; copy gsfpv-t7-n-share, branch w1-anchor from w1-diag): the anchor is the
  pilot's place (the spawn when parked), every caller of planCourse is listed, the link carries the anchor, links of
  the old form keep their course. Then r-w1-anchor, then R2, lane w1-dialog (Here, the default; Whole scan; Add here;
  the owner's idea (d) is one line of text), and r-w1-dialog. NOT queued yet: R3 (a forbid map made from the splats,
  the quality map stops attracting; large), n-route rebased on R1, and the test system as one command with a ledger
  and a reference in the gsfpv skill (its seed: tools/bench/src/w1-diag-measure.ts; the document's section Test
  system). Plan them when r-w1-anchor says SHIP.
- fix-fly's answer: the PROBE, not the page. The live page reaches `load` in 0.1 to 0.7 s; with the repaired probe the
  ten items pass twice on the live site. No release is needed; branch fix-fly (copy gsfpv-t7-hot) rides the next car.
  r-fix-fly runs.
- The next car (car 6), when their checks say SHIP: fix-fly, w1-anchor, w2-pilot, n-save, n-scan; w1-dialog and
  w3-model if they are ready by then. Its integration prompt is still to write (patterns: prompts/t6-car4.md,
  prompts/t8-car5.md).
- The week is AT the daily line (25 %): new runs start only as the line climbs, 0.35 points an hour. w1-anchor goes
  first by priority.
- B18: this note held Cyrillic (a vault path) from its first version and failed gate b18 in every lane. It is in
  Latin letters now; a lane on an older base still sees that one failure and train4-common.md tells it to pass by.

- 18:45 UTC: r-fix-fly says SHIP (the probe only, no release); STATE.md has a bullet for it. The week is at 26 %,
  over the line (25.2): everything waits for the line but a job marked `train4.py set --name N --share-free on`
  (new: for the owner's first priority only; the plan's stop still holds). w1-anchor and r-w1-anchor carry the
  mark. Take it off when r-w1-anchor is done; give it to the car's integration job if the line still holds then.

### 2026-11-26 19:45 UTC: w1-anchor is checked (SHIP); car 6 is queued and its job releases it

- w1-anchor (R1): r-w1-anchor says SHIP, no repair was needed. Scan eb5f51dc by mouse: gate 1 at 3.3 m from the camera
  (live: 492.6 m); 30 m away and paused: 3.8 m from the drone; a link lays the same gates in a fresh browser; links of
  the old form lay their old course gate for gate (hashes). Ranks of the gates: eb5f51dc 0.50 to 0.99, Lublin 0.62 to
  0.96, Tunis 0.89 to 0.92. Page only. Left for R3: on Tunis 6 of 18 courses start 12 to 20 m off the anchor.
- w3-model is done (4 runs); r-w3-model waits for the line.
- CAR 6 is fix-fly and w1-anchor ONLY (the lead's order: the generator's repair goes live first; n-save, n-scan,
  w2-pilot, w1-dialog and w3-model ride car 7). Jobs: car6 (prompt prompts/t10-car6.md: a header for this car, then
  the body of t8-car5.md; copy gsfpv-v13-int; share-free) and ship-car6 (a command: ship_handover.py with
  U:/Temp/gsfpv-train4/int4-car6.json, out folder U:/Temp/gsfpv-train4/ship-car6). The watcher wakes on
  `DONE ship-car6`, on FAILED and on RETRY-LATER.
- UNTIL ship-car6 IS DONE: no commit to C:/dev/gsfpv-v03 outside docs/ (ship_handover.py stops with exit 40 when
  origin/main holds a path outside docs/, evidence/ and the locales that the candidate lacks: STATE.md counts), and
  no edit of the lead copy while the ship job itself runs (exit 12).
- AFTER the release: the last lines of U:/Temp/gsfpv-train4/ship-car6/ship.log and live.log; STATE.md's first bullet
  (car 6 live, the checks, what is not verified); the owner's path from docs/wip/train4-int.md, 'What the owner
  should try', Car 6; take share-free off car6; then plan car 7 and W1's R3, the n-route rebase and the test system.
- The week: 29 % at 19:35 UTC (26 % at 18:41: the chain above the line, and other consumers). The line allows 25.6 %:
  w1-dialog, r-w3-model, w2-pilot, w3-bbl and w5-inv wait until about midday of 2026-11-27.

### 2026-11-26 21:15 UTC: CAR 6 IS LIVE (94727c6c); one live check failed and is rerun; disk C; this chat is detached

- Live: release.json sha 94727c6c, built 2026-11-26T20:26:21Z, the sound package 9ac7876 (unchanged). ship.log: CI
  success, 302 checks passed, neighbours equal. Live checks: 8 of 9 PASS (accept-fly, w1-anchor-accept,
  gen4-generate-dialog, one-course, course-path-wroclaw, gate-guide-wroclaw, n-share-sound-link,
  tutor-air-first-flight). FAIL sonic-course-wroclaw, the item 'the switch on in the air starts no new life and keeps
  the speed': at the press the craft already drifted sideways (velocity x -1.92 m/s; in car 5's run -0.03), flew 30 m
  on and crashed before the first cue. No course exists at that moment, so the generator is not in it. The check is
  rerun twice from the int copy in the background of the lead's chat (U:/Temp/gsfpv-train4/ship-car6/live-r2 and
  live-r3). Both PASS: a flaky probe, say so in STATE.md and go on. A FAIL again: a repair lane by the pattern of
  prompts/t10-fix-fly.md (page or probe), priority 1, share-free.
- The owner's path: docs/wip/train4-int.md, 'What the owner should try', Car 6 (scan eb5f51dc, Shift+G; fly, pause,
  Shift+G; the link). Not verified: the same file, 'Not verified', Car 6.
- Disk C fell to 4.9 GB during the car (the watcher's disk floor woke the lead). 21 build folders (apps/fly/dist, dist)
  were removed in the train's lane copies: 6.8 GB free. The watcher runs with a floor of 3 GB now
  (`lead_watch.sh 0 3`). NOT done: removing the work copies of lanes that are merged and released (about 47 worktrees,
  about 1.8 GB each by du; how much is real with pnpm's hard links was not measured). It needs its own careful session
  with the disk-c skill: each copy checked for uncommitted files first; never the lead copy, the int copy, or the copy
  of a job that waits, is ready, held or running.
- The week: 35 % at 21:11 UTC; the line allows 26.1 %. Every job but a share-free one waits for the line: until about
  the evening of 2026-11-27 if nothing else spends. No job that is left carries share-free.
- This chat is a top-level session (the old lead detached it; checked with detach_session 'self'): the end of its
  turns wakes no other chat. A new lead chat checks the same at once.
- NEXT: car 7 is w1-dialog, w2-pilot, w3-model, n-save and n-scan (when their checks say SHIP; its prompt by the
  pattern of prompts/t10-car6-header.txt plus the body of t8-car5.md). W1's R3, the n-route rebase and the test
  system are still to plan. W3: r-w3-model and w3-bbl wait for the line. W5: w5-inv waits for the line; then two web
  research agents, the design and the critic.
- HAND-OVER: this chat has grown; the next wake after a long pause would rewrite its whole context. The next lead is
  a NEW chat started from this note; this chat leaves no watcher behind once the rerun above is answered.

### 2026-11-26 21:30 UTC: the reruns of sonic-course-wroclaw PASS twice; the watcher is quiet now

- Both reruns on the live site say LIVE CHECKS: PASS (live-r2, live-r3): the failure was the probe's flight before the
  press (a sideways drift that depends on timing: -1.92 m/s in the failed run, 0.10 and -0.62 in the two that passed),
  not the page. Car 6 stands: 9 of 9 named checks pass, one of them on the second try. A small repair of that probe
  (hold the heading before the press) is worth a lane when the week allows: it will fail a release again some day.
- The watcher runs as `LEAD_WATCH_QUIET=1 bash lead_watch.sh 0 3`: it wakes only on FAILED, BLOCKED, HOLD, LIMIT, END
  and on a release (not on each lane's end), so that this grown chat is woken once, not six times. At END (every job
  done, failed or held) the lead plans car 7 from the review files in U:/Temp/gsfpv-train4/reviews/.
- A new lead chat is the better place for car 7: start it with 'you are the lead of ShramkoGSFPV, begin with
  C:/dev/gsfpv-v03/docs/wip/train5-lead.md and the gsfpv skill'; this note is complete for that.

### 2026-11-27 00:00 UTC: disk C and the week are eaten by another pipeline, not by the train

- Disk C fell to 1.3 GB at 23:19 UTC with the train idle. A worker (opus) found the cause: the session transcripts of
  the stock pipeline, C:/Users/andri/.claude/projects/U--Stock-anon-S*-names (100 folders, 28 GB, 1.5 to 1.9 GB an
  hour, a new folder about every 10 minutes; unattended `claude -p --model sonnet` runs). It still grows.
- Freed 21 GB (20.5 GB free at 23:55 UTC): 12 simulator copies removed, each merged into origin/main and clean
  (gsfpv-ga, gsfpv-outreach, gsfpv-sonic-beacon, gsfpv-t4-head, gsfpv-t4-menu, gsfpv-t4-tails, gsfpv-t8-tutor-moment,
  gsfpv-train1-base, gsfpv-ui, gsfpv-v12-optin, gsfpv-v13-host, gsfpv-v13-look; no branch deleted; 35 copies remain);
  three folders moved to U: behind junctions by the disk-c skill's offload.py (ms-playwright 2.5 GB, so the bench
  browsers now load from U:; BambuStudioBeta 3.4 GB; Autodesk 7.1 GB). Tables and logs: U:/Temp/claude/disk-c-free/.
  gsfpv-t7-hot (fix-fly, merged and released) may be removed too: it stayed only because it was on the list.
- NOT solved: the transcripts refill C: in about 10 to 13 hours. The disk-c skill forbids touching ~/.claude/projects
  without the owner's word; the owner was told; a note is on the coop board for the stock pipeline's session. The
  watcher's disk floor is 5 GB again.
- THE WEEK: 43 % at 23:55 UTC (35 % at 21:11) with the train idle: about 2.7 points an hour go to other consumers,
  the stock pipeline first of all. The train's line is on the TOTAL reading (26.9 % now), so the train does not start
  while that goes on, and the hook stops all work outside publications at 83 %. The lead does not lift the line by
  himself: which pipeline gets the week is the owner's call. He was told in the report of 2026-11-27 00:00 UTC.

### 2026-11-28 16:30 UTC: the owner's message 81; the lead's own line starved the train for 43 hours; the queue is set to car 8

- THE STALL. From 2026-11-26 21:11 to 2026-11-28 16:04 UTC nothing ran: the daily share stood on the TOTAL weekly
  reading, and other pipelines (the stock pipeline first) raised it from 35 % to 57 %. The owner (message 81, the end
  of the vault brief): why did you stop, where is the automatic continuation until all is done, repair the skills.
  DONE: `plan --share-off` (the plan's stop stays 80; the hook's border is 85 % today). The skills say it now (gsfpv
  2.3.0, limit-safe-work 2.8.0, vault commit e7c95c9): the queue is set up whole and ahead; the line only when the
  queue is bigger than the rest of the week.
- THE QUEUE RUNS BY ITSELF TO CAR 8; a lead is needed only on FAILED, HOLD and a release.
  Car 7: n-scan, n-save, w2-pilot, w3-model, w1-dialog. Job car7 (prompts/t10-car7.md) waits for r-w1-dialog,
  r-w2-pilot and r-w3-model; then ship-car7.
  Car 8: w6-mode3 (stick modes 1 to 4, default 2; copy gsfpv-t7-hot) and w6-latency (video and control latency, off
  by default, presets by FPV system; the same copy, on top of w6-mode3; released by the file
  U:/Temp/gsfpv-train4/w6-latency-research.done, which exists), their checks (prompts t10-r-w6-mode3.md and
  t10-r-w6-latency.md). Job car8 (prompts/t10-car8.md) waits for r-w6-latency and ship-car7; then ship-car8.
  From before: w1-dialog (started 16:04 UTC), r-w3-model, w2-pilot (S3 and S4 left), w3-bbl, w5-inv.
- NOT QUEUED YET; the next lead queues it at once and ahead, as car 9, from C:/dev/.gsfpv-lanes/designs/w1-diag.md:
  W1's R3 (a forbid map from the splats; large), n-route rebased on the anchor, the generator's test system (one
  command, a ledger, a reference for the gsfpv skill; its seed is tools/bench/src/w1-diag-measure.ts), a repair of
  the flaky probe sonic-course-wroclaw. W5 after w5-inv: two web research agents (sonnet), one opus design of the
  staged plan, one critic (agent gs-critic, model opus); the plan is a vault note; no building.
- THE PILOT ON FACEBOOK (message 81): group TINY WHOOP, post 4719458264941818. The engage job had answered him once
  (thanks, use the form). The reply 'taken into work' by the owner's word is item RR-2026-11-28-01 (open) in the
  vault, FB groups area, campaigns/gsfpv/reply-requests.md; the engage job's prompt
  (.claude/tools/fb/engage_prompt.md) reads `open` lines now (vault commit 04bf037). NOT verified that the reply was
  posted: look for `sent` in that item. The reply 'it is live' is automatic: after ship-car8 append to his line in
  the FB groups area, reports/feature-requests.md: `; shipped <date> <release>: <where the settings are, how to
  change them>` (the words: docs/wip/train4-int.md, Car 8, 'For the answer to the pilot').
- Research notes in the vault (project folder, research/): prop wash and whoops; the latency of FPV links (presets:
  analog 20 ms measured, HDZero 15 the maker's model, Walksnail 25 community, DJI O3 30 the maker, DJI O4 28
  measured; control 7 ms is an estimate; no other simulator was found to have such a setting).
- Another session releases on this repository too: lane sr-quiet went live on 2026-11-27 (8e65a181, on top of car 6).
  Cars merge origin/main first; ship_handover.py stops with exit 40 when origin/main holds code the candidate lacks.
- The week: 58 % at 16:00 UTC (the top model alone 11 %); the reset is 2026-12-03 12:00 UTC. The queue to car 8 is
  about 30 runs. Disk C: 45 GB free.
- THIS CHAT IS AT 51 % OF ITS WINDOW (511 thousand tokens): it hands over now and leaves no watcher. The next lead
  is a new chat started by this one.

### 2026-11-28 16:25 UTC (real clock): lead 3 took over; car 9 is queued whole

- LEAD 3 is a new chat (top level, checked). Its watcher: `LEAD_WATCH_QUIET=1 bash lead_watch.sh 0 5`, in its
  background. State at 16:21: w1-dialog (S1 done), w2-pilot (S2 done), w6-mode3 (S1 done) run; r-w3-model is done.
- CAR 9 IS QUEUED: 10 jobs, prompts C:/dev/.gsfpv-lanes/prompts/t10-<job>.md, the car's header t10-car9-header.txt.
  The chain in copy C:/dev/gsfpv-t7-n-route, each branch on the one before:
  w1-gentest (the generator's test system: one command `tools/bench/src/gen-quality.ts`, sets quick and full, anchors
  at the spawn and at flown places, thresholds with an exit code, the ledger evidence/gen-quality/ledger.jsonl, the
  reference docs/gen-quality.md; base origin/main, no dependency, priority 6), then
  w1-forbid (R3: a mass map from the splats forbids poor tiles; the roughness no longer filters or scores; the link
  says that the map was used; it merges the dialog of car 7 first), then
  n-route2 (branch n-route2 from the failed n-route: the merge of w1-forbid, the anchor and the score, the page asks
  for the route, the old S5b left list with an open course before the walk, n-path merged in its S5 with the seam;
  up to 10 runs).
  fix-sonic-probe in copy C:/dev/gsfpv-t7-n-scan (opus, effort medium): the flight before the press without timing.
  Each lane has its check r-<lane>. car9 waits for the four checks and ship-car8; ship-car9 is ship_handover.py with
  U:/Temp/gsfpv-train4/int4-car9.json.
- DECISIONS. (1) The test system goes FIRST: R3 and n-route2 are judged by one command against the ledger; a
  threshold that the generator breaks is a finding and is never softened. (2) The judge's splat measure (tools/bench)
  and the generator's map (packages/tracks/src/splat-density.ts) do not import each other. (3) n-path (SHIP since
  train 4) rides inside n-route2: the car must not merge n-route or n-path by themselves. (4) The old n-level (the
  three-way level switch in the pause menu and the chip) is NOT queued: plan it as car 10 from n-route2's 'For the
  lead'; its prompt t7-n-level.md is older than car 7's dialog and must be written again. (5) One car for the four
  lanes: one more car costs a full check and a release.
- A LANE THAT STANDS ON ANOTHER WAITS FOR ITS SHIP, not for the end of its check: the conductor counts a check that
  said HOLD as done. So the checks r-w1-dialog, r-w1-gentest and r-w1-forbid write
  U:/Temp/gsfpv-train4/reviews/<lane>.ship when they say SHIP (and delete it on HOLD); w1-forbid waits for
  w1-gentest.ship and w1-dialog.ship, n-route2 for w1-forbid.ship. On a HOLD: the repair lane in the same copy, the
  check reset (`set --state wait --reset-runs --after-add fix-<lane>`); the next lane starts by itself when the
  .ship file comes. The conductor does not keep two jobs out of one work copy: jobs of one copy are chained by
  --after (they are).
- AFTER r-w1-gentest says SHIP: the lead writes references/gen-quality.md of the gsfpv skill from the lane's 'For the
  lead' (ten lines) and names it in SKILL.md (the vault's .claude/rules/skills.md; run the lint).
- w5-inv has priority 2 now (one sonnet run, it writes the inventory note into the vault project folder,
  research/). When the note is there: W5 by the project-kickoff skill, no building: two research agents with the
  web (sonnet), one design of the staged plan (opus), one critic (agent gs-critic, opus); the plan is a vault note.
  While the lead's agents run, narrow the train (`plan --max-parallel N`, three agents at once in all) and put 3 back.
- The pilot's Facebook item RR-2026-11-28-01 was still `open` at 16:22 UTC (it was written about 16:10). Look
  again at each wake; no `sent` by 2026-11-29 16:00 UTC: find with the fb-engage skill why the reply job did not
  take the line.
- The week: 57 % at 16:21 UTC. A run costs about 1.5 USD by the CLI's count (median 8 minutes, 40 replies); the
  queue to car 9 is about 55 runs.

### 2026-11-28 16:55 UTC: W5's staged plan is written; its cheap probes are queued; the train is at 3 again

- W5 (message 79), no building: the inventory (job w5-inv, one sonnet run), two web research agents (sonnet), the
  design of the staged plan (opus), an independent critic (agent gs-critic, opus): ten findings, all accepted by the
  designer after a check against the code. In the vault's project folder: the plan note (its name starts with
  'ShramkoGSFPV', then 'objects and MCP', then 'plan of stages', in Russian) and three notes in research/. Vault
  commit 7eb75e2; the lead's decision stands under message 79 of the brief.
- The plan in short. Stage 0: a setting 'Debris: off / real / exaggerated': cubes of the wall's colour fly from the
  hit point, in their own Rapier world; nothing is needed from the owner. Stage 1: the wall really breaks (inside the
  1 kHz step, in the replay log, SIM_CORE_VERSION goes up). 2: a named room. 3: a read-only MCP server. 4: objects
  break. 5: an agent edits through OAuth. 6: streets and parts. The main risk: the label 'splat to object' may not
  survive the LOD stream and the SOG packing.
- QUEUED: job w5-probes (opus, effort medium, priority 6, its own limit_stop 75, copy C:/dev/gsfpv-t7-n-path read
  only, prompt t10-w5-probes.md): the plan's probes P7, P1, P6, P2, P5. It writes one vault note in research/
  ('probes before building') and runs only when a slot is idle.
- NOT QUEUED: the building of stage 0. The lead's decision: it waits for the probes' note and for the owner's word
  on the plan (a new direction; the week is narrow). With both: stage 0 as a small train of 6 to 10 runs.
- While the lead's agents ran, the train stood at max_parallel 2 (16:27 to 16:44 UTC); it is 3 again.
- The lead's chat stood at 31 % of its window at 16:35 UTC, after queueing car 9 (nine prompts). The week: 60 %,
  Fable alone 13 %: the lead's own turns cost about 2 points of the week in 35 minutes. Keep the lead's turns short
  and its thinking small; hand over at 50 %.

### 2026-11-28 17:10 UTC: THE OWNER'S MESSAGE 82: W5 is NOT about splats; the splat plan is cancelled; Unreal scenes come last

- The owner (message 82, the end of the vault brief): he did not ask to work with splat scenes or to break them. He
  wants a 3DGS scan REMODELLED into a normal scene of meshes with textures through MCP servers for Unreal Engine or
  Blender: the splat is only the sketch, the result is a photorealistic Unreal Engine scene made by our skills. It
  is the VERY LAST stage: first every other change of the simulator's functions; only when all of that is done may
  this begin.
- DONE: job w5-probes is parked (hold, 0 runs; do not release it). The plan note of the splat objects is marked
  superseded in the vault and stays as research; the brief holds the message and the decision; the lessons of the
  gsfpv skill hold his words (vault commit 261eb95). The block above ('W5's staged plan is written') is history:
  build nothing from it.
- THE RULE FROM NOW: nothing runs for the Unreal direction until the queue of the simulator's functions is done
  (cars 7, 8, 9, then the level switch of the old n-level and what the owner adds). When its time comes: the
  project-kickoff skill from his words of message 82. The first things to settle then: which MCP (Unreal Engine, or
  Blender with an import), where the result is used (the browser simulator does not load an Unreal Engine scene),
  what 'photorealistic' is measured by. Of the work done, the inventory, the research of how objects in a scan are
  recognised and named, and the survey of MCP servers for Blender and Unreal stay of use.
- THE LESSON: message 79 began with 'this tool' and named no subject; the lead read 'objects' as objects inside the
  splat scene and spent an inventory, two researches, a design and a critic on it. A new direction named by a phrase
  with no clear subject starts with ONE line 'understood as' in the report to the owner and a cheap inventory;
  research and design agents come after his words make the subject clear.
- MESSAGE 83 (the same evening): ALL the physics of objects (glass that breaks, pieces off a wall, the exaggerated
  physics) is to be made later ON THE REBUILT Unreal Engine scene, not on splats. In the simulator nothing of it is
  built: the flight and the drone's collisions with the walls stay as they are.

### 2026-11-28 18:40 UTC: THE OWNER'S MESSAGE 84 (taken by another chat, not by the lead): the mouse does not turn the craft in Fly by Sound

- The owner flew Fly by Sound with W A S D and the mouse: the mouse tilts the view (pitch) and does not turn the craft
  (yaw). His rule: keyboard and mouse fly like an ordinary game everywhere. He asked NOT to repair it in that chat but
  to hand it to the train. His words: the vault brief, message 84.
- First look (code read, no browser run): the mouse moves `aimYawDeg` (play/game.ts `look`), the craft follows under
  `caps.yawDps` = a lesson's `maxYawDps` (play/lesson-pilot.ts `lessonCaps`); the sound lessons carry 0 (the five
  ears-* lessons) or 60 to 120, so the craft never turns or lags. The lessons live in packages/sonic-fpv (not edited
  here): the lane repairs in apps/fly and names the package's values under 'For the lead'.
- QUEUED by that chat: fix-sonic-mouse (opus, effort high, priority 4, --wake, copy C:/dev/gsfpv-t7-n-scan, after
  r-fix-sonic-probe because of the shared copy) and r-fix-sonic-mouse; prompts
  C:/dev/.gsfpv-lanes/prompts/t11-fix-sonic-mouse.md and t11-r-fix-sonic-mouse.md.
- FOR THE LEAD: it is in NO car. At `WAKE DONE fix-sonic-mouse` and its check's SHIP: put it into the next car that
  is not yet started (car 9 when it still waits: add r-fix-sonic-mouse to its --after and the branch to its prompt's
  list; else car 10). After the release: one line to the owner that the mouse turns in Fly by Sound, checked on live.

### 2026-11-28 21:15 UTC: CAR 7 IS LIVE (737cbf3e); three live checks failed: lane fix-live7; car 9 is cut anew, n-route2 moves to car 10

- Live: release.json sha 737cbf3e, built 2026-11-28T19:56:49Z (the release merge of car 7's head 867e354c). ship.log:
  CI success, 302 checks passed, neighbours equal. Live checks 11 of 14 PASS. FAILED: scans-open (the first scan
  f924b0f5 got a 429 answer; the rest opened and flew), w1-dialog-where step 2 'Add here' (6 of 6 on the local build),
  n-save-dialog (the pull of a gate; and a step that cannot pass on live). ship-car7 still ended with exit 0 and wrote
  LIVE-CHECKS-FAILED.txt. Page or check: not known. QUEUED: fix-live7 (opus, priority 1, --wake, copy
  C:/dev/gsfpv-t7-n-share, prompt t10-fix-live7.md) and r-fix-live7. STATE.md has the top item for car 7.
- Car 8 runs (S1 done at 21:00 UTC). After ship-car8: the report to the owner, and the line for the Facebook pilot
  in the vault's FB groups area, reports/feature-requests.md (the words: docs/wip/train4-int.md, Car 8, 'For the answer
  to the pilot').
- CAR 9 IS CUT ANEW (its header t10-car9-header.txt and t10-car9.md are rewritten, the job had not started): w1-gentest
  (SHIP), w1-forbid (S3 left, run 5 of 8), fix-sonic-probe (SHIP), fix-sonic-mouse (SHIP; the owner's message 84,
  queued by another chat), fix-live7. It waits for r-w1-forbid, r-fix-live7, ship-car8. WHY: n-route2 needs up to 10
  runs; the mouse in Fly by Sound and the forbid map must not wait for it.
- CAR 10 IS NOT QUEUED YET: n-route2 (with n-path inside; its job waits for w1-forbid.ship and runs by itself) and the
  level switch (the old n-level: the three-way switch in the pause menu and the chip; write its prompt from
  designs/t7-plan.md section 5 and from n-route2's 'For the lead', on car 7's dialog). Then car10 (--after the two
  checks and ship-car9) and ship-car10 by the pattern of car 9.
- The Facebook item RR-2026-11-28-01 was still `open` at 17:36 UTC; look again; the limit is 2026-11-29 16:00 UTC.
- The week: 67 % at 21:00 UTC; the plan stops at 80.

### 2026-11-28 21:25 UTC: FIRST ACTIONS FOR THE NEXT LEAD (lead 3 stands at 41 % of its window; a new chat could not be started from a turn that a service began)

1. Status (jobs not done and not held), the tail of events.log, limit_reserve.py status; `detach_session` self.
2. The old lead's watcher still runs and wakes the heavy chat: freeze it with suspend_tree.ps1 (beside lead_watch.sh),
   then start your own: `LEAD_WATCH_QUIET=1 bash lead_watch.sh 0 5`.
3. fix-live7 and r-fix-live7: on SHIP nothing (car 9 takes it); on HOLD a repair lane by the left list. Read its 'For
   the lead': when the PAGE is wrong, tell the owner in one line what a pilot meets on the live site today.
4. After ship-car8: the tails of ship.log and live.log in U:/Temp/gsfpv-train4/ship-car8/ (exit 0 does NOT mean the
   live checks passed: read the line LIVE CHECKS), the top item of STATE.md, a Daily line, a short report to the owner
   with his path (docs/wip/train4-int.md, Car 8); then the pilot's line in the vault's FB groups area,
   reports/feature-requests.md: `; shipped <date> <release>: <where the setting is and how to change it>`.
5. Queue car 10 ahead: the level switch lane (the old n-level, designs/t7-plan.md section 5, written anew on car 7's
   dialog and on n-route2's 'For the lead'), its check, car10 (--after r-n-route2, the new check, ship-car9),
   ship-car10. A lane that stands on n-route2 also waits for reviews/n-route2.ship: add the line about that file to
   t10-r-n-route2.md before that check starts.
6. After ship-car9: the same as point 4 for car 9, and one line to the owner that the mouse turns the craft in Fly by
   Sound, with what proved it on live (message 84).
7. The Facebook item RR-2026-11-28-01: `sent` by 2026-11-29 16:00 UTC, else the fb-engage skill.
8. Nothing runs for the Unreal Engine direction and for the physics of objects (messages 82, 83); w5-probes stays held.
9. Hand over at 40 %, not at 50: the lead's own turns cost about 6 points of the week in 5 hours on the top model.

### 2026-11-28 19:20 UTC: THE OWNER'S MESSAGE 85 (taken by another chat): the full brief of 'a 3DGS scan into an Unreal Engine scene'

- His words: the vault brief, message 85 (long; read by slice). It is the direction of messages 82 and 83 with goals:
  the scan is the sketch, the result an Unreal Engine scene of meshes and materials with quality levels, changeable
  light and weather (fog, snow, rain, night); Wroclaw (scanned from the ground, scene 70b50d42) identical at eye level
  and clean above the roofs; Lublin (scanned from a drone) good at eye level too; which source is the better
  reference; play in the browser through WebGPU without pixel streaming; scenes downloadable for virtual production;
  a page where a user's own Claude Code converts his PLY locally; a survey of the market (MCP servers, Blender in the
  middle or not, ready converters); intermediate results shown to him before the spend grows; the agent designs the
  visual checks.
- The order of message 82 STANDS: building comes after the simulator's function queue. Research and the plan build
  nothing and were done by that chat: two web researches (sonnet) write two notes into the vault project folder,
  research/ (names begin with 'ShramkoGSFPV', the words 'Unreal' and the date 2026-11-28 in the frontmatter), and the
  staged plan is a vault note in the project folder (type: plan, created 2026-11-28, tags unreal, mcp): three ways
  (a mesh out of the scan; a rebuild by the agent through MCP; a hybrid), the MVP on two tiles of about 60 by 60 m
  (W = Wroclaw, L = Lublin, one pipeline, one set of cameras, one table 'W against L'), nine stages each ending with
  paired frames and a short flight shown to the owner, spend ceilings (the GPU computes by scripts, the agent does not
  model primitive by primitive; a stage above 5 % of the week is shown to him as a number first), eight visual checks.
- FOR THE LEAD, when the function queue is done: stage 1 of that plan (the inventory of the sources: PLY, photos and
  camera poses of Wroclaw and Lublin, the GPU, the disk, whether Unreal Engine is installed) as ONE sonnet job, then
  stage 2 (tile W, the mesh way) as an opus lane with its check. Nothing of it is queued in the conductor yet. The old
  job w5-probes stays parked.

### 2026-11-28 23:05 UTC: CAR 8 IS LIVE (d279c1d4), live checks 7 of 7; fix-live7 says SHIP: one PAGE defect of car 7 is known on live

- Live: release.json sha d279c1d4, built 2026-11-28T22:13:21Z (the release merge of car 8's head 1048aa99). ship.log:
  302 checks passed, neighbours equal. live.log: LIVE CHECKS: PASS, 7 of 7 (accept-fly, one-course,
  sonic-course-wroclaw, tutor-air-first-flight, w1-anchor-accept, w6-latency-quick, w6-mode3). STATE.md has the top
  item; the owner got the report with his path (docs/wip/train4-int.md, Car 8).
- The Facebook pilot: his line in the vault's FB groups area, reports/feature-requests.md, now ends with `; shipped
  2026-11-28 d279c1d4: ...` (where both settings are, the presets with their milliseconds). The reply 'taken into
  work' (RR-2026-11-28-01) was still `open` at 23:00 UTC: the limit stays 2026-11-29 16:00 UTC, then the fb-engage skill.
- fix-live7 (3 runs) and its check: SHIP. scans-open and n-save-dialog were faults of the CHECKS (a pilot meets
  nothing). w1-dialog-where was the PAGE: Add here lays no new gate within 10 m of the drone in about one press of
  three (the nearest 11 to 12 m away); repaired in packages/tracks/src/plan.ts with a test; it is LIVE AS A DEFECT
  until car 9. The owner was told. Its 'For the lead': the lane's copy shows typecheck and vitest FAIL only by that
  copy's checkout of the sound package (53a56759 against the pin 9ac7876d): the car's gates decide.
- w1-forbid: S3 done at run 7; max_runs raised from 8 to 11 (its S4 is the acceptance by mouse).
- Message 85 (the block above, written by another chat): the Unreal Engine direction has its researches and its staged
  plan in the vault; nothing of it is queued and nothing runs before the function queue is done.
- Car 9 waits only for r-w1-forbid now (every other check is done). Car 10 is still to queue (point 5 of the first
  actions above).
- The week: 71 % at 22:49 UTC; the plan stops at 80.

### 2026-11-29 02:55 UTC: CAR 9's RELEASE HAD A BROKEN COMMAND (repaired); THE TRAIN STOPS AT 83 % OF THE WEEK; CARS 10 AND 11 ARE QUEUED

- What happened: car 9 ended LANE-DONE at 01:48 UTC (3 runs; hand-over int4-car9.json: sha 93e3576a, held [], 16 live checks). Job ship-car9 started and died at once with exit 127: its --cmd was stored with paths rewritten by Git Bash (the lead had added it from Git Bash without MSYS_NO_PATHCONV=1). The conductor did not see the death (pid_start None == None passed for 'alive'), so no WAKE came for an hour; the lead found it on the WAKE LIMIT of 02:40.
- Repaired: the job's cmd rewritten under the lock from ship-car8's, runs 0, ready; it started at 02:44 UTC. train4.py: gone() (a process that is in nobody's list is gone, whatever pid_start says), `add` refuses a --cmd with a backslash, the self-test covers both (vault commit 2cacf59). Skill references/train.md: two bullets. ADD A --cmd JOB ONLY WITH `MSYS_NO_PATHCONV=1` IN FRONT and read its cmd back from train4.json.
- Another session released 82c55b3a at 00:37 UTC (the DJI Goggles 3 page and its header link) and committed e3bec0f2 (STATE); car 9's head holds both.
- THE WEEK: 83 % at 02:55 UTC by the app's reading (the conductor's own reading lags: it said 80 %); reset 2026-12-03 12:00 UTC; the hook's border for work outside publications is 86.2 %. DECISION: the train's stop is 83 (the earlier lead's rule: three points under the hook's border; it was 80 under 83). After n-route2's run 9 no model run starts until the reset; command jobs (releases) are not held by the stop. Do NOT raise the stop: the three points under the border are the owner's other work and the lead's own turns (a turn of this chat re-reads 230K tokens). After the reset the conductor goes on by itself.
- CAR 10 IS CUT ANEW: lane n-route2 ALONE (courses by level and the light path), so that it does not wait for the level switch. Jobs: car10 (after r-n-route2, ship-car9 and the file reviews/n-route2.ship; prompt t10-car10.md), ship-car10. The check's prompt t10-r-n-route2.md now writes reviews/n-route2.ship on SHIP.
- CAR 11: lane n-level2 (the old n-level written anew: prompt t10-n-level2.md; copy C:/dev/gsfpv-t7-n-level, branch n-level2 cut from origin/main AFTER car 10's release: the job waits for ship-car10), its check r-n-level2 (writes reviews/n-level2.ship), car11 (after r-n-level2, ship-car10 and that file; prompt t10-car11.md), ship-car11. The old jobs n-level and r-n-level stay on hold: never release them.
- DECISIONS inside n-level2's prompt: ONE switch component in the pause menu's Course part and in the dialog, ONE value with the setting course.level; the chip shows the level; the old plan's 'first-minute question' is DROPPED (the first visit is the tutorial now; a fresh profile is Beginner); the four editor defects of the owner's eye (2026-11-20) are first reproduced on the base: what no longer reproduces is closed with the proof, not rebuilt.
- A car that finds none of its lanes SHIP ends its run with the line CAR-HAS-NOTHING-TO-RELEASE and no LANE marker: three such runs give FAILED and wake the lead (the .ship dependency makes it nearly unreachable).
- Skill: references/gen-quality.md written from w1-gentest's 'For the lead' and named in SKILL.md (vault commit df0fd25).
- The Facebook item RR-2026-11-28-01 was still `open` at 02:52 UTC; the limit for asking why is 2026-11-29 16:00 UTC (skill /fb-engage).
- AFTER CAR 11 the function queue as the lead knows it is empty. Before the Unreal direction starts (messages 82, 83, 85): read the pilots' ideas queue (`ideas_cli.py queue` on the hub) and STATE's left lists; when nothing of the function is left, queue stage 1 of the Unreal plan as ONE sonnet job (the block of message 85 above names the notes).

### 2026-11-29 03:35 UTC: CAR 9 IS LIVE (93e3576a), live checks 16 of 16; the train stands at 83 % until the weekly reset

- release.json: sha 93e3576a, built 2026-11-29T02:50:52Z. ship.log: neighbours equal True, problems [], 303 checks passed. live.log: LIVE CHECKS: PASS, 16 names, among them fix-sonic-mouse (the owner's message 84), w1-forbid-map, w1-forbid-accept, w1-dialog-where (Add here's defect of car 7 is repaired on live), scans-open and n-save-dialog (the repaired checks).
- STATE.md has the top item; the owner got the report with his path (docs/wip/train4-int.md, 'What the owner should try', Car 9) and the line about the mouse of message 84.
- `gen-quality --set full` on car 9's tree exits 1 with 71 breaks, each named with its owner in docs/wip/train4-int.md (most are n-route2's: gate 1 of the walk and the shown path). n-route2 is the lane that closes them: car 10's run of the full set must show them gone or name what is left.
- A finding of car 9's integration given to lane n-level2 (S3 of its prompt): at the large-text size the progress card lies about 10 px over the 'Walls 40 cm' chip.
- n-route2 ended LANE-DONE at 03:17 UTC (9 runs). Its check r-n-route2 is ready and waits for the weekly reset (the stop of 83 %); then car10, ship-car10, n-level2, r-n-level2, car11, ship-car11 follow by themselves.
- FIRST ACTIONS FOR THE NEXT LEAD (or this one after the reset of 2026-12-03 12:00 UTC); they replace the list of 2026-11-28 21:25 UTC: (1) `train4.py status` and the last lines of events.log; (2) the watcher in the background: `LEAD_WATCH_QUIET=1 bash U:/documents/Obsidian/AndriiShramko/.claude/tools/gsfpv/lead_watch.sh 0 5`; (3) on DONE ship-car10: the LIVE CHECKS line of U:/Temp/gsfpv-train4/ship-car10/live.log, STATE's top item, a Daily line, the report to the owner with his path (Car 10); the same for car 11; (4) the Facebook item RR-2026-11-28-01 (see the block above); (5) after car 11: the pilots' ideas queue, then stage 1 of the Unreal plan.

### 2026-12-03 15:10 UTC: CAR 10 IS LIVE (d1f3525d), live checks 18 of 18; the week was reset and the train runs again; n-level2 started

- After the weekly reset of 2026-12-03 12:00 UTC the conductor went on by itself: r-n-route2 (1 run, Verdict: SHIP, its .ship file written), car10 (4 runs), ship-car10 (exit 0 at 15:02 UTC). release.json: sha d1f3525d, built 2026-12-03T14:04:08Z. ship.log: neighbours equal True, problems [], 303 checks passed. live.log: LIVE CHECKS: PASS, 18 names (car 9's sixteen, n-route2-accept, n-path-accept).
- STATE.md has the top item; the owner got the report with his path (docs/wip/train4-int.md, 'What the owner should try', Car 10).
- `gen-quality --set full`: 41 breaks on car 10's tree (71 on car 9's), each named in the status file. The check's DOUBT stays open: on a small lap the start pose before gate 1 can put another gate's frame right before the camera (70b50d42, beginner); not measured over many scans; a small lane after car 11 when the owner or a pilot meets it.
- n-level2 (car 11) started at 15:02 UTC. Its prompt gained one sentence for S2: the window says 'Medium' where Settings says 'Intermediate': one word everywhere after the lane.
- THE WEEK after the reset: 1 % at 15:05 UTC; the hook's border for work outside publications is 83 % again; the train's stop is put back to 80 (three points under the border).
- The Facebook item RR-2026-11-28-01 was STILL `open` on 2026-12-03 15:02 UTC, four days after the owner's words; the lead's watcher of 2026-11-29 did not wake the chat. The lead looks into it in this turn with the skill /fb-engage: the outcome is in the vault's Daily of 2026-12-03.
- Left of the function queue: car 11 (n-level2, r-n-level2, car11, ship-car11: all queued). Then the pilots' ideas queue and stage 1 of the Unreal plan, as the block of 2026-11-29 02:55 UTC says.

### 2026-12-03 21:20 UTC: CAR 11 IS LIVE (62e07d7d), live checks 18 of 20, then 20 of 20 in two reruns; the function queue is set whole: cars 12, 13, 14

- release.json: sha 62e07d7d, built 2026-12-03T19:25:14Z, on the site since 19:52 UTC. ship.log: CI success, neighbours equal True, problems [], 303 checks passed. r-n-level2: Verdict SHIP. live.log: LIVE CHECKS: FAIL, 18 of 20 names PASS (n-level2-accept and n-level2-card among them); FAIL: fix-sonic-mouse and n-route2-accept. The lead reran both twice from the int copy (`cd C:/dev/gsfpv-v13-int && LIVE_ONLY=fix-sonic-mouse,n-route2-accept bash deploy/live-checks.sh U:/Temp/gsfpv-train4/ship-car11/live-r2`, then live-r3): LIVE CHECKS: PASS both times.
- WHAT THE TWO FAILURES ARE (read from the JSON of five live runs over cars 9, 10, 11). n-route2-accept: the page draws a new seed at every press, so the check tests another course every run; on scan 887f27aa, Beginner, Here, the course g3.iviw32.bc.0.2.0.m2 has gate 1 41.51 m from the anchor [0, 2, 0] and the drone is set before it (the rule: 10 m); the seeds rk5t19, jbfukg, rm9vad gave 3.76 to 3.85 m. A real defect of car 10's generator, met at an unknown share of presses. fix-sonic-mouse: only its reference row 'game' (the ORDINARY game scheme on 39e63ce9, not the sound mode) failed: the heading read -125.2 at all 12 samples, 18 degrees off the aim before the move; the four passing runs swing up to 38 degrees past the aim before they settle. lane fix-sonic-mouse's own cost notes say that row bumps the scan near the spawn. Page or check: not known yet.
- THE QUEUE, set whole at 20:46 to 21:05 UTC (prompts C:/dev/.gsfpv-lanes/prompts/t12-<job>.md; every check writes U:/Temp/gsfpv-train4/reviews/<lane>.ship on SHIP):
  - CAR 12 (repairs and two pilots' items): fix-gen3 (opus, copy gsfpv-t7-n-route: the far course, the 6 quick breaks of 887f27aa, the start pose DOUBT of r-n-route2, n-route2-accept with a FIXED list of course addresses; shared addresses keep their gates: a new generation for the repaired generator); fix-mouse2 (sonnet, copy gsfpv-t7-n-scan: 30 runs with the craft's state recorded, 30 in open air, then CHECK repaired or PAGE DEFECT written for the lead; the page is not repaired in that lane); p-goggles (sonnet, copy gsfpv-t7-hot: DJI Goggles 3, USB 2CA3:0020, were called 'the drone itself': their own verdict, text and a link to the site's goggles page; the RC 2 path untouched); p-save-msg (opus, copy gsfpv-t7-n-save: the owner's report R-20261128-0003: a TypeError 'reading startsWith' 4 s before 'Nothing changed: this course is already saved'; the report's files are in U:/Temp/gsfpv-train4/ideas/). Then r-<lane> each (opus), car12 (after the four checks; it takes the lanes with SHIP at its S1), ship-car12.
  - CAR 13: p-start (opus, copy gsfpv-t7-n-path: the scan's start in the well scanned part by the splat mass map, the pilot's own 'Start here' kept in his browser, one press back to the start; Lublin 2f1ddf5f); p-drone (opus, copy gsfpv-t8-tutor-air: the drone's own settings on the Drones page, the camera angle first, a line about where the data is kept, Save this drone to a file / Load a drone from a file). Their checks, car13 (after ship-car12), ship-car13.
  - CAR 14: p-start-server (opus, after ship-car13 and p-start.ship: a start offered to everyone, kept on the server as an offer; the owner's Accept / Reject / Edit in the admin; only an accepted start, written into the catalogue entry through draft and publish, becomes the scan's start). It adds a PUBLIC request that stores data: its check attacks it on a local server. car14 (the hand-over names the API files; the API restarts before the page), ship-car14.
  - Models: sonnet where the prompt is a ready spec (fix-mouse2, p-goggles), opus elsewhere and for every check. max_parallel 3, limit_stop 80, share off. The week was at 3 % at 20:50 UTC (the hook's border for work outside publications: 83 %).
- THE PILOTS' QUEUE ON THE HUB (10 items in progress; the triage with evidence: U:/Temp/gsfpv-train4/ideas-triage-2026-12-03.md, written by a sonnet worker, read only). Closed today through ideas_cli (title in four languages, release d279c1d4, summary): R-20261128-0001 (Mode 3) and R-20261128-0002 (latency): both pilots' drafts, M-9 and M-10, wait for the owner's Send in Telegram. An agent's note on every other item says its lane and car. To close after their cars the same way: R-20261202-0001, R-20261202-0002, R-20261128-0003 (car 12); R-20261121-0002, R-20261115-0001 (car 13); N-20261023-0001 (car 14).
- NOT QUEUED, on purpose: sticks THROUGH DJI Goggles 3 (nobody knows whether the goggles carry them: a capture with real goggles and a remote comes first); the two reports of the DJI remote 2CA3:1021 (R-20261113-0001, -0003: the code path is live since lane rc2, the proof is the owner's real remote); F-pavo20 (waits for the owner's blackbox logs and `diff all`); the obstacle library editor (his words: later).
- THE UNREAL DIRECTION IS NOT QUEUED: the function queue is not done. When ship-car14 is live and verified and the hub's queue holds only what waits for the owner's hardware or logs: stage 1 of the plan (the block of 2026-11-28 19:20 UTC) as ONE sonnet job. w5-probes and the old n-level, r-n-level, r-n-route stay on hold for ever.
- THE FACEBOOK ITEM RR-2026-11-28-01 is still open on 2026-12-03 20:30 UTC. The cause in the engage job is repaired (vault commit 1a442f4: step 4b reads the request file). What holds it now is Facebook: since about 03:20 UTC of 2026-12-03 the profile may not comment (the journal's lines skipped:fb-restricted, the last at 15:45 UTC). The reply goes from the computer that holds the publisher lease (SHRAMKOVR), not from this one. The pilot sent both wishes through the site's form too, so the e-mails M-9 and M-10 tell him as soon as the owner presses Send.
- FIRST ACTIONS FOR THE NEXT LEAD (they replace the list of 2026-11-29 03:35 UTC): (1) `train4.py status` and the last lines of U:/Temp/gsfpv-train4/events.log; (2) the watcher in the background of the chat: `LEAD_WATCH_QUIET=1 bash U:/documents/Obsidian/AndriiShramko/.claude/tools/gsfpv/lead_watch.sh 0 5`, started again after every wake; (3) on WAKE HOLD or FAILED of a lane or a check: the review file's findings (U:/Temp/gsfpv-train4/reviews/<lane>.md), then a repair lane fix-<lane> with its check by the pattern of t12-fix-*.md; the waiting car goes without that lane and names it under 'held'; (4) on DONE ship-car<N>: the LIVE CHECKS line of U:/Temp/gsfpv-train4/ship-car<N>/live.log; on FAIL the two reruns as above before any conclusion; STATE.md's top item and a block here (ASCII only; commit only while no ship job runs); a line in the vault's Daily; the report to the owner with his path (docs/wip/train4-int.md, 'What the owner should try', Car N) and what is not verified; the hub items of that car closed with title, release, summary; (5) fix-mouse2 may end with 'PAGE DEFECT' under 'For the lead': then an opus lane for the game scheme's turn (apps/fly/src/play) with its check, into the next car; (6) after car 14: the Unreal stage 1 as said above; (7) the Facebook item: the request file's line must read `sent`; tell the owner when it went.

## How the lead works (the owner's economy rule; written into the skills on 2026-11-26, W4 done)

- The lead runs on the top model (Fable); every worker is Opus or Sonnet. NEVER leave `model` out of an Agent call or
  a Workflow agent(): left out, it inherits the lead's model, the dearest one. Conductor jobs carry `--model opus`.
- Opus: diagnosis, design, an independent check, an integration, hard code. Sonnet: edits by a finished spec, probe
  and build runs, collecting data and web pages, tables, repeated conversions. No model at all: releases, live checks,
  counting, log reading (scripts).
- Hand over at 50 % of the context (the owner: 59 % is already too much): a lead note like this one, then START the
  new chat yourself (start_session) and detach it. NEVER end a turn of a heavy chat with a question to the owner, not
  in the text and not as wrap_up buttons: his 'yes' makes the heavy chat read its whole context again. He forbade it
  on 2026-11-26 (message 80 in the brief; in short: decide with your agents and go on). The app refused to start a
  session (the turn was begun by a service, not by him): leave the card with no question and keep the work moving by
  conductor jobs and workers; do not wait for an answer.
- Decide yourself and write the decision down. A question to the owner only when the work cannot move without him
  (money, a password, a physical act, a fork with no sane default): one question, in a light chat, with the default
  already being done. Reports: short, by results, no question at the end.
- Wake only for: a release done, FAILED, HOLD, a repair lane done. One status command, small outputs. Do not read
  STATE.md whole (its bullets are 3 to 5 KB each): `sed -n '7p' STATE.md | cut -c1-600`.
- Agents at once: 3 (the conductor's max_parallel). The week was spent in 30 hours last time (49 % to 97 %): decide a
  daily share before releasing lanes; the publications of the owner's Facebook pipeline live on the same week.

## Live (2026-11-26)

`main` 3cc6b51b, sound package 9ac7876, built 2026-11-21 20:36 UTC: car 5 (the tutorial lanes tutor-say, tutor-moment,
tutor-air and n-share) on top of cars 1 to 3 and the hot repair. STATE.md has the entries of every car.
Live checks of car 5: 14 of 15 PASS; FAIL accept-fly, two runs of two (2026-11-21 on a 0.55 MB/s line; 2026-11-26
12:45 UTC on a fast line, no model). The second run: every scene-open line B6 is 'ready' in 1.2 to 1.9 s (nine
forms), then `page.goto: Timeout 30000ms exceeded` (line 24 of the 36 in
U:/Temp/gsfpv-train4/ship-car5/live-r2/accept-fly.log). Not known: which navigation it is, and whether the page or the
probe is at fault (car 5's tutorial changed the first flight; the owner flew the live site on 2026-11-25, message 77,
and did not report a broken flight). FIRST JOB: a repair lane on the live code at priority 1 (the pattern:
prompts/t9-fix-gizmo13.md and its check); then its result into STATE.md's first bullet.

## The conductor now (`python -X utf8 <vault>/.claude/tools/gsfpv/train4.py status`)

- State at 2026-11-26 17:25 UTC: NOTHING RUNS. n-route FAILED at 14:42 UTC (12 runs of 12, stage S5 still left: the
  pro level never lays a route course, one plan hangs). fix-n-save is done and r-n-save says SHIP; n-scan and n-path
  are done, their checks say SHIP. car4, ship-car4 and r-n-route were put on hold by the old lead (see DECIDED).
- PARKED (state hold): n-level, gap-editor, gap-msgs, gap-voxels, gap-ui and their checks r-*. Minecraft: all held.
- DECIDED by the old lead (2026-11-26; the owner: decide yourselves): car 4 as planned is NOT built. n-route and
  n-path change the course generator, which the owner now calls worse than before (W1); no generator change is
  released before W1's diagnosis. n-save and n-scan (free of it, both SHIP) go into the NEXT car together with W1's
  repair and W2's small fixes: one integration and one release instead of two. n-route gets no more runs: its open
  stage S5 is an input of W1's diagnosis (the lane's branch and note). The next car is a new job with its own prompt
  (pattern: prompts/t6-car4.md) whose `after` names only the checks it needs.
- The week: 19 % used at 17:15 UTC, five hours after the reset (the conductor's run logs saw 9 % at 14:33 UTC; the
  rest is the old heavy lead chat and the owner's other pipelines; nobody measured the split). Before any new lane:
  measure it by the limit-safe-work skill and set a daily share. Work outside publications stops at 83 %.
- Commands, the fair queue, own stops, the lead's watcher and the release scripts: the gsfpv skill, references/train.md
  and references/lessons.md. Watcher: `bash <vault>/.claude/tools/gsfpv/lead_watch.sh 0 5` in the background.
- Lessons of train 4 that cost releases: never run gates.py in C:/dev/gsfpv-v03 (the lead copy; ship_chain.sh now puts
  tracked evidence back); do not edit the lead copy while a ship job runs; a release job's log is
  U:/Temp/gsfpv-train4/runs/ship-<car>-*.log.

## The owner's new work (messages 77, 78, 79 of 2026-11-25), as packages

W1, the course generator (message 77; first priority: it is live and he flew it). His finding: since car 3 the gates
are ALWAYS laid in the poorly scanned outskirts of a scan; before it was sometimes good, sometimes bad. Nobody has
looked at the cause yet. Step 1, a diagnosis lane (Opus): which rule picks the place now (gen4a's 'best scanned part':
what it measures), why it prefers the outskirts, what changed against the release of 2026-11-16; pictures from above
with the gates on five scans. His ideas to design in: (a) the camera the scan's author set on SuperSplat stands in a
well scanned place: use it as the anchor; (b) 'generate here', around the drone; (c) Shift+G over an existing course
asks: add more here, where the drone is, or all from scratch; (d) offer to fly to the wanted place, pause, generate
there. The lead's first take: the pilot's place is the default anchor (at the first load that is the author's camera),
the quality map only forbids, never attracts; the dialog offers Here / Whole scan / Add here.
He also asks for a test system the agents run themselves and improve without end, 'a skill or a sub-skill': a fixed
set of scans, seeds and levels; numbers per course (share of gates in the well scanned zone, distance of gate 1 from
the pilot, gates and legs in walls, seconds, refusals, hangs); pictures from above and from the pilot's eye judged by
an Opus agent against his words; negative controls; a ledger of findings. Pieces that exist:
tools/bench/src/gen4-place-audit.ts (it hangs on one plan: n-route's S5b), course-path-probe, save-check-probe,
tools/bench/scripts/gap-gen-accept.mjs, the live check gen4-generate-dialog.

W2, a pilot's feedback (message 77, Polish). He says: flying a 3D scan is great; the better textures load slowly (maybe
his line); he found no way to choose a scene again, only next or random; the camera angle setting was hard to find;
the drone is damaged too fast when it touches the ground, a lower sensitivity near the ground by default would be
better. DECIDED (the owner, 2026-11-26: decide yourselves, do not ask): APPLY a scene chooser in flight (the catalogue from
the pause menu); APPLY a softer default for touching the ground (measure the present thresholds first; walls stay);
APPLY one line that names the camera angle where a new pilot looks (the first-minute menu of menu4); DO NOT change the
loading for his line: detail streams by the line's speed (fix-lod measured it), answer him so.

W3, prop wash and whoops (message 78). 'Why is there no physically right prop wash? We had it and it is gone.' Step 1:
`git log -S` for prop wash in packages/sim-core: was it there, when and why it went (a craft preset at zero, a flight
style that skips it). Step 2, research with sources (Sonnet collects, Opus builds the model): where prop wash shows
(descent through the own wake, a throttle punch after a dive or a flip) and its size by disc loading; a 65 mm whoop of
the class of BetaFPV's Air65 Champion: mass, motors, props, battery, thrust to weight, rates; public Betaflight
blackbox logs of such whoops for step response and thrust curves. Step 3: a craft preset and the model, each number
with its source or marked as an estimate; the determinism test tools/bench/test/a6-reference.test.ts keeps its hash at
default settings.

W4, the economy rule itself (messages 78 and 80): write the part 'How the lead works' above into the skills
limit-safe-work (the lead's context ceiling; the hand-over with no closing question, the new chat started by the lead
itself; the model table with 'when Sonnet') and gsfpv (the lead's routine), by .claude/rules/skills.md (lint after the
edit). His words are already in limit-safe-work/references/lessons.md (two lines: 25.11 and 26.11) and in the memory
note heavy-chat-no-closing-question. When a
new model appears, the table is measured again. Small, do it early: it shapes every later job.

W5, the vision (message 79): the tool turns point clouds into physically right, NAMED objects (cup, spoon, table top,
legs) that an AI agent reaches through an MCP server ('find every metal chain', 'the flowers that bloom red', 'walls of
red brick', 'what stands on the kitchen table') and can change; glass breaks and falls, pieces come off a wall, the
physics can be exaggerated for fun. This is a new direction, not a lane: run the project-kickoff skill (inventory of
what exists: walls voxels, collision, the block worlds of ShramkoSplatCraft; research of 3DGS segmentation and of
physics on splats; an MCP design) and bring the owner a staged plan with a small first stage. No building before it.

## First actions, in order

1. Read the four messages in the brief (77 to 80: the grep of this note's first paragraph). `train4.py status`, first
   lines only: nothing runs. Measure the week's spend (see 'The conductor now').
2. The repair lane for accept-fly (see 'Live'), priority 1.
3. W4 (small). Then W1's diagnosis lane and W3's step 1 as conductor jobs; W2 as lanes by the decision above; W5 by
   the project-kickoff skill (a staged plan as a file in the vault; take its defaults yourself).
4. The owner was told on 2026-11-26 what car 5 gives the pilot and the old lead's take on messages 77 to 79. Not yet
   told: his path through the tutorial ('What the owner should try', the Car 5 part of docs/wip/train4-int.md) and
   the three questions for the feedback's author and the testers (designs/t8-plan.md, Part D). Put them into the
   first report that carries a result, not into a message of their own. The answer to that author in the Facebook
   thread: the lead decides by the rules of the fb-engage skill.
5. The parked lanes stay parked until the next car is planned. Write each decision into this file.

### 2026-12-04 02:40 UTC: LEAD 4 (chat 4) TOOK OVER; r-fix-gen3 HOLD; car 12 goes without fix-gen3; repair fix-gen4 and car 12b queued

- r-fix-gen3 HOLD (U:/Temp/gsfpv-train4/reviews/fix-gen3.md): Here still lays gate 1 36-41 m from the pilot on 2f1ddf5f [84,14,-72], 12 of 12 seeds, because the 10 m bound is measured from the anchor w1-forbid moved. Not worse than live.
- DECISION (lead 4): the owner's rule of 2026-11-25 wins for the choice Here: the bound is measured from the place asked; a course that does not fit answers 'not-here' with 'Build over the whole scan'. w1-forbid's moved anchor stays for the other choices; the exception goes into docs/course-levels.md.
- car12 started at 02:20 UTC with fix-mouse2, p-goggles, p-save-msg (all SHIP); p-goggles was in car 12's order from the start.
- Queued: fix-gen4 (opus, on branch fix-gen3, prompt t12-fix-gen4.md), r-fix-gen4 (opus), car12b (after r-fix-gen4 and ship-car12, prompt t12-car12b.md, hand-over int4-car12b.json), ship-car12b. Cars 13 and 14 stay on hold (the owner's pause of 2026-12-03).

### 2026-12-04 10:30 UTC: CAR 12 (7655a74c) AND CAR 12b (a8a2739d) ARE LIVE; PAUSE BY THE OWNER'S WORD OF 2026-12-03

- The owner, 2026-12-03 (translated): finish the car in work, publish, check, then pause: he works on another project now; the rest continues later.
- LIVE: a8a2739d. Car 12 (fix-mouse2, p-goggles, p-save-msg) live 04:24 UTC; its regression n-level2-accept step 4 repaired by fix-lvl12. Car 12b (fix-gen3 + fix-gen4: Here bound from the place asked, generation g4; fix-lvl12) live 10:04 UTC. Live checks 22 of 24; the two failures were probes that knew only g2/g3 addresses (w1-anchor-accept, w1-dialog-accept): the lead taught them g4, both PASS on live (U:/Temp/gsfpv-train4/ship-car12b/live-r4).
- Hub items closed (title, release 7655a74c, summary): R-20261202-0001, R-20261202-0002 (no e-mail address), R-20261128-0003 (draft M-11 waits for the owner's Send in Telegram).
- ON HOLD (train4.py status: nothing running or ready): p-start, r-p-start, p-drone, r-p-drone, car13, ship-car13, p-start-server, r-p-start-server, car14, ship-car14; the old mc*, w5-probes, n-level, r-n-level, r-n-route hold for ever.
- Car 13's prompt was written on car 11's head: its base is now a8a2739d (car 12b). p-start and p-drone start from origin/main, so they take it themselves; car13's header names car 12's head: read int4-car12b.json instead (edit t12-car13-header.txt point 1 before releasing).
- TO RESUME (the first commands, from the vault root):
  1. `python -X utf8 .claude/tools/gsfpv/train4.py status` and `python -X utf8 ~/.claude/hooks/limit_reserve.py status`.
  2. Edit C:/dev/.gsfpv-lanes/prompts/t12-car13-header.txt: base = int4-car12b.json (a8a2739d).
  3. `for j in p-start r-p-start p-drone r-p-drone car13 ship-car13; do python -X utf8 .claude/tools/gsfpv/train4.py set --name $j --state wait; done` (car 13); after ship-car13 is live the same for p-start-server r-p-start-server car14 ship-car14 (car 14).
  4. The watcher: `LEAD_WATCH_QUIET=1 bash .claude/tools/gsfpv/lead_watch.sh 0 5` in the background of the lead chat.
  5. Then the remaining items of '2026-12-03 21:20 UTC' (Unreal stage 1 after car 14, the Facebook item RR-2026-11-28-01).

### 2026-12-06 03:30 UTC: lane head-look is live (ac84c462), outside the train

- The owner's message 86 (the goggles' gyro in the simulator) came through the lead of Shramko Goggles Link; a separate session did it as one lane (branch head-look, docs/wip/head-look.md) while the train pauses. Live: ac84c462 (STATE.md first item). The train's hold is unchanged: car 13's base is now ac84c462, not a8a2739d (p-start and p-drone start from origin/main; edit t12-car13-header.txt point 1 to name ac84c462).
- The full live suite on ac84c462: 60 PASS, 7 FAIL, none in head-look's files: lod-view-on x2 and gap-gen-asked-course (since 2026-11-27), gen4-generate-dialog, edit4b-course-life, edit4s-drafts, tutor-say-start (probes not run since earlier cars; the generator g4, the editor's save with warnings and the K help of Fly by Sound changed under them). Logs: U:/Temp/gsfpv-headlook/ship/live. For the next lead: judge each against the page's rule (references/traps.md) and repair the probe or the page.
