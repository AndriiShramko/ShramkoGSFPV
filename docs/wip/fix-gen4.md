# Lane fix-gen4 (train 5): Here is measured from the place asked

The repair of lane fix-gen3, held by its independent check (U:/Temp/gsfpv-train4/reviews/fix-gen3.md, finding 1). The
lead's decision of 2026-12-04 (docs/wip/train5-lead.md): the owner's rule of 2026-11-25 wins over lane w1-forbid's moved
anchor for the choice Here; the mass map only forbids, it never pulls the course away; when the course does not fit here,
say so. Base: fix-gen3 head 5c9d4c66.

## Status

- [x] S1 points 1-2 (7775c845, and the S1 done commit): plan.ts planCourse measures the Here bound from request.anchor; docs/course-levels.md Here
      exception; unit test tools/bench/test/fix-gen4-here.test.ts (2f1ddf5f, [84,14,-72], Beginner, 12 seeds) with a
      negative control on fix-gen3's head
- [ ] S2 points 3-5: gen-quality-here.ts measures hereFarShareMax from the place asked; poor/good anchor expectations
      corrected with ledger proof; n-route2-accept step 5 'poorEdge' expects 'not-here' + button or a course within the
      bound (fixed address list kept); g2/g3 shared addresses and the a6-reference hash hold
- [ ] S3 points 6-7: browser on a release build (mouse, 1536x730): 2f1ddf5f near [84,14,-72], Here, Beginner; picture
      U:/Temp/gsfpv-train4/shots/fix-gen4-here.png; gates.py exit 0; gen-quality --set quick exit 0; status file parts

## Progress

S1 done. Next run: S2 (points 3-5), starting with tools/bench/src/gen-quality-here.ts.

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

## Not verified

## For the lead

- The 'not-here' answer on 2f1ddf5f [84,14,-72] comes only after about 98 s (the generator walks its whole ladder to
  near the 120 s deadline before it knows no course is by the pilot). The page shows progress meanwhile; a faster
  refusal is not part of this lane.
- tools/bench/test/fix-gen4-here.test.ts takes about 20 minutes on this machine (12 seeds x ~98 s) inside the full
  vitest run; it skips where the baked walls and the map are missing (CI).

## Cost notes

- S1: the 12-seed test runs 20 minutes (each seed to the deadline); the most replies went to finding the scan's walls
  (baked folder, not .cache) and to vitest hiding console lines. Cheaper: give the lane the loader and the log path.
