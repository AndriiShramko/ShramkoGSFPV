# Lane fix-gen4 (train 5): Here is measured from the place asked

The repair of lane fix-gen3, held by its independent check (U:/Temp/gsfpv-train4/reviews/fix-gen3.md, finding 1). The
lead's decision of 2026-12-04 (docs/wip/train5-lead.md): the owner's rule of 2026-11-25 wins over lane w1-forbid's moved
anchor for the choice Here; the mass map only forbids, it never pulls the course away; when the course does not fit here,
say so. Base: fix-gen3 head 5c9d4c66.

## Status

- [x] S1 points 1-2 (7775c845, and the S1 done commit): plan.ts planCourse measures the Here bound from request.anchor; docs/course-levels.md Here
      exception; unit test tools/bench/test/fix-gen4-here.test.ts (2f1ddf5f, [84,14,-72], Beginner, 12 seeds) with a
      negative control on fix-gen3's head
- [x] S2 points 3-5 (d0b32159, cd633574, 337e64e4, and the S2 done commit): gen-quality-here.ts measures hereFarShareMax
      from the place asked; judgeCourse judges a Here course (CourseNumbers.here) from the place asked at the poor anchor
      too; askedPlace (whole metres, as the page asks); set.json expect 2f1ddf5f good 'not-here' with its proof; ledger
      lines of 337e64e4; n-route2-accept step 5 'poorEdge' expects a course within 10 m of the place asked or the
      'not-here' box whose button builds over the whole scan (FIXED list kept); g2/g3 shared addresses and the a6 hash hold
- [x] S3 points 6-7 (fd1246cb probe, 7ca18903 the cursor fix, 5f7f7d5c evidence, and the S3 done commit): probe
      tools/bench/scripts/fix-gen4-here.mjs by the mouse at 1536x730@1.25 on 2f1ddf5f [84,14,-72], Beginner, Here: 3 of
      3 PASS on the release build of 7ca18903, FAIL on the live site; it found the not-here box could not be pressed by
      the mouse (the pointer lock) and 7ca18903 repairs that; n-route2-accept eb5f51dc 9 of 9 PASS (step 5 too); picture
      U:/Temp/gsfpv-train4/shots/fix-gen4-here.png; gates.py; gen-quality --set quick; status file parts

## Progress

S1, S2 and S3 done. Nothing left. dist/ deleted at the end of S3.

S3 numbers (logs in U:/Temp/gsfpv-train4/fix-gen4, JSON in evidence/2026-11-19/fix-gen4):
- First drawn run (release build of fd1246cb, RENDER=on, GPU lock): steps 1 and 2 PASS (the box at 125.0 s), step 3
  FAIL: the mouse pressed 'Build over the whole scan' and nothing happened in 240 s. A render-off rerun with a timeline
  showed the element under the pointer was the button itself, yet its handler never ran: the dialog's Build resumes
  the flight and takes the pointer lock back, the box comes ~100 s later and was not a window that needs the cursor, so
  every mouse event went to the locked canvas. A pilot with a mouse saw the box, no cursor, and could not press it.
- 7ca18903: '.gen-noroom' joins CURSOR_WINDOWS (apps/fly/src/play/mouse-look.ts); the frame loop's mouse.sync() lets
  the lock go within 250 ms of the box. Test tools/bench/test/app-mouse-free.test.ts (+1 case): 19 passed with
  tracks-editor-ui; NEG OK on fix-gen3 (neg_control.py --files apps/fly/src/play/mouse-look.ts); apps/fly typecheck clean.
- Release build of 7ca18903, render off: fix-gen4-here 3 of 3 PASS (s3-head2.json): asked [84,14,-72], 'not here' after
  99.6 s, the lock let go, the box's button by the mouse built 13 gates, spread wide, level beginner, in 12.5 s.
- The same probe on the live site (render off, read only, s3-live.json): steps 2 and 3 FAIL: a course with gate 1
  36.58 m from the place asked (12 gates, 37 s), the review's number.
- n-route2-accept on eb5f51dc against the release build of 7ca18903 (render off, the w1-forbid maps): 9 of 9 PASS; step
  5 poorEdge: asked [-430,-20,218], a course of 6 gates, gate 1 9.62 m from the place asked, 0 gates off the maps
  (lowest rank 0.808), 52 s; the FIXED steps 6.1-6.4 PASS.

S2 numbers (logs and run folders in U:/Temp/gsfpv-train4/fix-gen4):
- `npx vitest run tools/bench/test/gen-quality.test.ts`: 32 passed. Negative control `neg_control.py --repo . --ref
  fix-gen3 --files tools/bench/src/gen-quality-here.ts tools/bench/src/gen-quality-core.ts -- npx.cmd vitest run
  tools/bench/test/gen-quality.test.ts`: NEG OK (the two new tests fail on fix-gen3: far measured from row.ground, the
  poor anchor judged by gate1ToUsableM).
- Point 5: `npx vitest run tools/bench/test/fix-gen3-here.test.ts tools/bench/test/a6-reference.test.ts packages/tracks`:
  51 files, 429 passed (s2-p5.log): the g2/g3 shared addresses and the a6-reference hash hold.
- `gen-quality --set full --scans 2f1ddf5f,70b50d42,9baef54b` on 337e64e4 (gq-s2b, ledger lines committed): exit 1, 31
  breaks; the Here sweep far 0 on every scan and level (worst gate 1 9.99 m), lost 0. Against fix-gen3's S5 run of the
  same scans (28-30 breaks): 2f1ddf5f 12 -> 9 (the 3 good compact gate1ToAnchorM 31-37 m are now the proved 'not-here';
  left: good wide 36.6-37.4 m and Add here 31.7-33.1 m, w1-forbid's rule kept for those choices); 70b50d42 10 -> 15 and
  9baef54b 6 -> 7: the poor compact gate1ToUsableM breaks are gone, in their place 'level.*' breaks of a walk laid by
  the pilot (see For the lead) and one seed-dependent 'not-here' at 70b50d42 poor beginner (119.76 s).
- A first run on d0b32159 (gq-s2) read 70b50d42 poor pro at 10.4 m: the set's place [-32.7, 3.12, -17.7] is not in whole metres,
  the plan is asked at the rounded place and its bound holds there; askedPlace now measures from the place as asked.

S1 numbers (logs in U:/Temp/gsfpv-train4/fix-gen4):
- head (this lane): `npx vitest run tools/bench/test/fix-gen4-here.test.ts`: 12 of 12 PASS, 1169 s (s1-12.log). Seeds
  1ossqao and naznc4 logged: both 'not-here', 98-99 s each (head-seeds.jsonl): every seed runs to near the page's
  120 s deadline before the answer.
- negative control: `neg_control.py --repo . --ref fix-gen3 --files packages/tracks/src/plan.ts -- npx.cmd vitest run
  tools/bench/test/fix-gen4-here.test.ts`: NEG OK (exit 1 on fix-gen3); fix-gen3's plan.ts laid all 12 seeds with gate 1
  36.58 m (10 seeds) or 38.49 m (naznc4, 2ku1vu) from the pilot in 4-5 s each (neg-seeds.jsonl), the review's numbers.
- typecheck packages/tracks and tools/bench clean; packages/tracks/test/here-bound.test.ts 4 of 4.
- Design difference: the walls of 2f1ddf5f are not in .cache/scenes here; the test reads gen-quality's baked walls
  (U:/Temp/gsfpv-train3/walls/release/2f1ddf5f/v1), so it skips where they are missing (CI).

## What the owner does

1. Open fly/?scene=2f1ddf5f (the scan of the first findings), pick the keyboard on the radio screen, click into the
   scene, fly to the place near [84, 14, -72] (the narrow part where the course used to start 36 m away).
2. Key Esc (the pause), key Shift+G: the course dialog. Click Beginner, Here, Build.
3. The progress box counts up for about 100 seconds. Then either gate 1 stands within 10 m of the drone, or the box
   says "No course of this level fits round the drone here. Fly to a more open place, press key Esc, then key Shift+G.
   Or build it over the whole scan", with the cursor free (no click needed to get it back).
4. Click "Build over the whole scan": in about 12 seconds a beginner course of about 13 gates comes up over the whole
   scan. Or click Close (or the cross), fly to a more open place, and ask again.
5. In an open place (as the dark field of eb5f51dc in the check), Here lays gate 1 within 10 m of the drone.

The picture U:/Temp/gsfpv-train4/shots/fix-gen4-here.png (the first drawn run, before the cursor fix): the not-here
box at the top middle with its text, Close and the green 'Build over the whole scan' button, over a dark part of the
scan; the line 'Click to fly' at the bottom (with 7ca18903 that line is hidden while the box shows, the cursor is free).

## Claims

1. Here (generation 4) is measured from the place asked: on 2f1ddf5f at [84, 14, -72], Beginner, Here, 12 of 12 seeds
   answer 'not-here' or lay gate 1 within 10 m. Proof: `npx vitest run tools/bench/test/fix-gen4-here.test.ts`; last
   result 12 passed (1169 s); on fix-gen3 it fails (NEG OK).
2. gen-quality measures Here from the place asked: the Here sweep (hereFarShareMax) and the set's compact courses at
   every anchor, the poor one too. Proof: `npx vitest run tools/bench/test/gen-quality.test.ts`: 32 passed, NEG OK on
   fix-gen3; `cd tools/bench && npx tsx src/gen-quality.ts --set full --scans 2f1ddf5f,70b50d42,9baef54b`: Here far 0
   on every scan and level (337e64e4, the ledger lines of that commit).
3. Here at 2f1ddf5f's good place answers 'not-here' at every level, recorded as a proved expectation (set.json
   `expect`), no break; the same place's whole scan and Add here are judged as before. Proof: the run of claim 2 and
   gen-quality.test.ts 'lane fix-gen4: Here at the good place of 2f1ddf5f'.
4. The released g2/g3 addresses keep their gates and the a6 hash holds. Proof: `npx vitest run
   tools/bench/test/fix-gen3-here.test.ts tools/bench/test/a6-reference.test.ts packages/tracks`: 429 passed.
5. In the browser, by the mouse at 1536x730@1.25 on 2f1ddf5f at [84, 14, -72], Beginner, Here answers the not-here box
   with the cursor free, and its button builds the beginner course over the whole scan; the live site lays gate 1
   36.58 m away instead. Proof: `node tools/bench/scripts/fix-gen4-here.mjs http://localhost:<port>/en <out.json>` on a
   release build of 7ca18903: 3 of 3 PASS (evidence/2026-11-19/fix-gen4/fix-gen4-here-head.json); on
   https://gsfpv.flyreelstudio.eu/en steps 2 and 3 FAIL (fix-gen4-here-live.json).
6. A course box that asks a choice ('.gen-noroom': not here, no room) lets the pointer lock go, so the mouse can press
   its button. Proof: `npx vitest run tools/bench/test/app-mouse-free.test.ts`: 19 passed with tracks-editor-ui; NEG OK
   on fix-gen3.
7. n-route2-accept on eb5f51dc passes with step 5 as reworked in S2. Proof: `node tools/bench/scripts/n-route2-accept.mjs
   http://localhost:<port>/en eb5f51dc <out.json> <forbid-v2 map> <density map>` on the release build of 7ca18903: 9 of
   9 PASS, step 5 gate 1 9.62 m from the place asked (evidence/2026-11-19/fix-gen4/n-route2-accept-eb5f51dc.json).
8. The gates and the generator's quick set pass on the lane's head. Proof: `python -X utf8
   C:/Users/andri/.claude/skills/gsfpv/scripts/gates.py --repo C:/dev/gsfpv-t7-n-route`: the full run on 5f7f7d5c failed
   only level-places.test.ts (repaired in 75d9bad8, see For the lead); on 75d9bad8 `--only typecheck,vitest,b18` (the
   gates whose inputs changed) exit 0, vitest 1152 s; api-unittest, architecture, i18n, catalog and leaks passed in the
   full run and nothing of theirs changed since. `cd tools/bench && npx tsx src/gen-quality.ts --set quick`: exit 0,
   PASS 0 breaks on eb5f51dc and 887f27aa, Here far 0 at every level (worst gate 1 9.22 m).

## Not verified

- No person, phone or real controller took part: every browser step is headless Chrome driven by Playwright's mouse.
- The one picture is from the first drawn run (the release build of fd1246cb, before the cursor fix 7ca18903); the
  runs on 7ca18903 were render off, to keep to one drawn run a stage. The box is the same element in both.
- n-route2-accept on 887f27aa was not run (no step of it changed in this lane; step 5 runs on eb5f51dc only).
- The 'not here' answer on 2f1ddf5f came at 99.6 s and 125.0 s in two runs (the drawn one slower): close to and past
  the generator's 120 s budget; it was the box both times, never the generic failure, but a slower machine may differ.

## For the lead

- The 'not-here' answer on 2f1ddf5f [84,14,-72] comes only after about 98 s (the generator walks its whole ladder to
  near the 120 s deadline before it knows no course is by the pilot). The page shows progress meanwhile; a faster
  refusal is not part of this lane.
- tools/bench/test/fix-gen4-here.test.ts takes about 20 minutes on this machine (12 seeds x ~98 s) inside the full
  vitest run; it skips where the baked walls and the map are missing (CI).
- FINDING (S2, not repaired: a generator rule beyond the decision): measured from the place asked, a Here course at a
  poor place is now sometimes the WALK laid by the pilot, which breaks the level's numbers: 70b50d42 poor medium (14
  gates, a 112.5 deg turn, radius 0.11 m, climb 2.8 m) and pro (24 gates), 9baef54b poor beginner (8 gates, a 112.5 deg
  turn). Before, those courses grew from the moved anchor by the level's route (and broke gate1ToUsableM instead). The
  choice is the lead's: keep the walk by the pilot, or let Here answer 'not-here' when only a walk that breaks the level
  fits (the box then builds over the whole scan).
- FINDING (S2): 'not-here' can take the whole page deadline: 70b50d42 poor beginner answered after 119.76 s (120.11 s
  in the first run, a 'seconds' break); 2f1ddf5f good beginner ~100 s. A plan cut at the deadline on the page may then
  show the generic failure, not the box: S3 looks at the box on 2f1ddf5f only.
- gen-quality now measures gate 1 from the place in whole metres for every anchor (askedPlace): numbers of earlier
  ledger lines differ by up to 0.7 m (39e63ce9 good pro's 10.06 m break may read either side of 10).
- Files outside packages/tracks changed: tools/bench/src/gen-quality*.ts, tools/bench/gen-quality/thresholds.json (why
  texts only, no value), set.json (one expectation), tools/bench/scripts/n-route2-accept.mjs and deploy/live-checks.sh
  (step 5 of n-route2-accept). Deploy: page only; live check n-route2-accept.
- S3 changed apps/fly/src/play/mouse-look.ts (CURSOR_WINDOWS gets '.gen-noroom') and its test
  tools/bench/test/app-mouse-free.test.ts: outside packages/tracks, but without it the not-here box (fix-gen3's own
  answer) was a dead end for every mouse pilot. Lanes that touch CURSOR_WINDOWS merge by adding entries.
- New probe tools/bench/scripts/fix-gen4-here.mjs (about 2 minutes, render off is enough): worth adding to
  deploy/live-checks.sh beside n-route2-accept; on the live site now it FAILS (the old code), after the deploy it must
  pass. Deploy order: page only. Live checks: n-route2-accept, fix-gen4-here.
- S3 built twice (the second after the cursor fix): the one-build rule was broken for a code change the check found.
- The first gates run of S3 (U:/Temp/gsfpv-gates-20261204-051426) failed one test of the full vitest (6372 passed):
  tools/bench/test/level-places.test.ts 'a link made at Pro opens the Pro course': its link asked Pro Here at
  [27, 3, -27] of the synthetic city, where fix-gen3 laid gate 1 35.5 m away from the moved anchor; S1 answers
  'not-here' there, as the lead decided. The test (n-level2's) now makes its link at [15, 3, 0], where a Pro Here course
  fits (gate 1 4.9 m); it tests the same thing (the level travels with the link). S1 and S2 had run only the tests named
  in their stages, not the full suite.

## Review

Independent check (train 5), code at be325ec4: SHIP. Full text: U:/Temp/gsfpv-train4/reviews/fix-gen4.md.
- 2f1ddf5f [84,14,-72], Beginner, Here, the reviewer's own 12 seeds in Node: 12 of 12 'not-here' (95-99 s each).
  Release build, the mouse at 1536x730@1.25: fix-gen4-here 3 of 3 PASS, the box came at 155 s (machine loaded); its
  button built 11 gates wide.
- Negative control: fix-gen4-here.test.ts fails on 5145b52d's plan.ts (NEG OK).
- Base generator 62e07d7d against the head: 9 shared g2/g3 addresses gate for gate; a6 hash holds. Other choices (wide,
  voxels only, g3) at the forbidden place: 5 of 5 the same gates as fix-gen3's head (w1-forbid's rule kept).
- live-checks.sh n-route2-accept against a local serve-csp of be325ec4: PASS, eb5f51dc and 887f27aa 9 of 9; step 5
  gate 1 9.62 m from the place asked, 0 gates off the maps.
- gates.py full: exit 0. gen-quality --set quick in a fresh --out folder: PASS 0 breaks, exit 0.
- Doubts for the lead: the not-here answer takes 95-155 s. Without --out, gen-quality resumes from a shared folder named
  by set and date, so a PASS printed from there can come from rows another tree left.

## Cost notes

- Review: about 30 replies; most time went into waiting (12 Node seeds near the deadline, the full gates of 19 min).
  One gen-quality run was wasted because it resumed a shared run folder. Cheaper: pass --out from the start.

- S1: the 12-seed test runs 20 minutes (each seed to the deadline); the most replies went to finding the scan's walls
  (baked folder, not .cache) and to vitest hiding console lines. Cheaper: give the lane the loader and the log path.
- S2: two 15-minute gen-quality runs (the first showed the whole-metre mismatch); most replies went to reading
  gen-quality's judge and the probe. Cheaper: name in the prompt that the set's places are not whole metres.
- S3: about 45 replies; the most went to the dead box (a drawn run, a timeline rerun, the cursor fix, a second build)
  and to a full-suite failure S1 caused but its stage never ran (level-places). Cheaper: run the full vitest once at the
  end of the stage that changes the planner, not only at the last stage.
