# Lane fix-gen4 (train 5): Here is measured from the place asked

The repair of lane fix-gen3, held by its independent check (U:/Temp/gsfpv-train4/reviews/fix-gen3.md, finding 1). The
lead's decision of 2026-12-04 (docs/wip/train5-lead.md): the owner's rule of 2026-11-25 wins over lane w1-forbid's moved
anchor for the choice Here; the mass map only forbids, it never pulls the course away; when the course does not fit here,
say so. Base: fix-gen3 head 5c9d4c66.

## Status

- [ ] S1 points 1-2: plan.ts planCourse measures the Here bound from request.anchor; docs/course-levels.md Here
      exception; unit test tools/bench/test/fix-gen4-here.test.ts (2f1ddf5f, [84,14,-72], Beginner, 12 seeds) with a
      negative control on fix-gen3's head
- [ ] S2 points 3-5: gen-quality-here.ts measures hereFarShareMax from the place asked; poor/good anchor expectations
      corrected with ledger proof; n-route2-accept step 5 'poorEdge' expects 'not-here' + button or a course within the
      bound (fixed address list kept); g2/g3 shared addresses and the a6-reference hash hold
- [ ] S3 points 6-7: browser on a release build (mouse, 1536x730): 2f1ddf5f near [84,14,-72], Here, Beginner; picture
      U:/Temp/gsfpv-train4/shots/fix-gen4-here.png; gates.py exit 0; gen-quality --set quick exit 0; status file parts

## Progress

S1 in work: the code change and the test are written; the 12-seed run is next.

## What the owner does

## Claims

## Not verified

## For the lead

## Cost notes
