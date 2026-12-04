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
- [ ] S3 points 6-7: browser on a release build (mouse, 1536x730): 2f1ddf5f near [84,14,-72], Here, Beginner; picture
      U:/Temp/gsfpv-train4/shots/fix-gen4-here.png; gates.py exit 0; gen-quality --set quick exit 0; status file parts

## Progress

S1 and S2 done. Next run: S3 (points 6-7): one release build; step 5 of n-route2-accept on eb5f51dc against it (render
off, never run yet: the probe changed in S2); the browser check by the mouse on 2f1ddf5f near [84,14,-72] with the
picture; gates.py; gen-quality --set quick; the status file parts.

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

## Not verified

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

## Cost notes

- S1: the 12-seed test runs 20 minutes (each seed to the deadline); the most replies went to finding the scan's walls
  (baked folder, not .cache) and to vitest hiding console lines. Cheaper: give the lane the loader and the log path.
- S2: two 15-minute gen-quality runs (the first showed the whole-metre mismatch); most replies went to reading
  gen-quality's judge and the probe. Cheaper: name in the prompt that the set's places are not whole metres.
