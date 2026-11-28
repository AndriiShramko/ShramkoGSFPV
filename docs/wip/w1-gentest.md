# w1-gentest (train 5, car 9): the course generator's test system

Branch w1-gentest from origin/main ddc1a19e (the work copy's old branch n-route left as it was). `pnpm install
--frozen-lockfile` was run once on this copy (done, 2026-11-28). Temp U:/Temp/gsfpv-train4/w1-gentest. Ports 7620-7639.

## Status

- [x] S1 the command (points 1-5), 9ab30fe5 + this commit: `tools/bench/src/gen-quality.ts` (w1-diag-measure.ts moved
      into it, git mv), `gen-quality-core.ts` (pure: verdict, scan numbers, ledger, rotating scan, anchor kinds),
      `splat-rank.ts` (the judge, moved), `tools/bench/gen-quality/{set,thresholds}.json` (anchors of eb5f51dc and
      887f27aa found and fixed), `.gitattributes` union merge for the ledger, tests `tools/bench/test/gen-quality.test.ts`
      (14 pass, NEG OK). `--set quick` runs in 1.4 min, exit 1 (see Claims 2); ledger 4 run lines + 1 finding.
      Anchor placement: the first try used placeStart, which slid the poor anchors onto rank 0.88-0.99 tiles; the
      anchor now climbs over its own tile and never slides (quick2 is the run that counts)
- [x] S2 negative controls of the system, `--eye`, the gen4-place-audit hang (point 7), `--set full` once.
  - [x] eb864541 + next commit: one hang-safe runner `tools/bench/src/job-runner.ts` (gen-quality and
        gen4-place-audit both use it); control generators `tools/bench/src/gen-quality-controls/{poor-tiles,wall-leg}.ts`
        run as `--versions control:<name>`; a run without `head` lets its own versions decide the exit code
        (`decidingVersions`); a child that dies before or inside a job is a `crash` (threshold crashesMax), never a
        refusal; the ref copy links each dependency by its own junction (a whole-folder junction across drives did
        not resolve: the first ref run lost every job).
  - [x] ref:078805f0 (no `anchorOf` yet; it has planCourse, so no older commit was needed): alone exit 1,
        `eb5f51dc gate1ToAnchorM` 12 of 12 (488.8-491.5 m), poorShare 8, Tunis gate1 12; head 2 / 4 in the same run.
  - [x] controls: `--versions control:poor-tiles,control:wall-leg` exit 1: poorShare 12 + 12, legsInWallsPath
        18 + 15 (so the path-leg count does fire: its 0 on head is a real 0).
  - [x] 3562208b point 7: the runner gives the child's start its own deadline (max(hangMs, 300 s)) and reports a child
        lost before any job. Control: `gen4-place-audit --scenes 9baef54b --seeds 1 --levels pro --hang-ms 800` ->
        exit 1, PLANS 2 HANGS 2. The real audit of 9baef54b (default 150 s): 18 plans, 0 hangs, 0 failed, slowest
        14.0 s: the 40-minute hang lane n-route saw does not come back at head.
  - [x] 0df45b39 `--eye`: `--set quick --report-only --no-ledger --out <quick2> --eye --eye-port 7621` built dist,
        took the GPU lock, EYE PASS: eb5f51dc 14 gates, the start gate 2 m away, gates in the courtyard in front of
        the drone; Tunis 13 gates, 'the start gate is 12 m away', gate 1 small behind the eagle statue and the
        tables (the same 12 m the gate1ToAnchorM break names).
  - [x] this commit: `--set full` once (out U:/Temp/gsfpv-train4/w1-gentest/full1): 12.68 min (all 3 spawn seeds
        kept), 180 courses, exit 1, head breaks 36; anchors of 70b50d42, 39e63ce9, 2f1ddf5f and the week's rotating
        scan 7a475d38 found and fixed in set.json; 6 ledger lines. Per scan: Wroclaw 70b50d42 gate1ToAnchorM 4
        (12.5-20.3 m, spawn medium/pro and good pro wide); room 39e63ce9 poorShare 4 at the good anchor (0.13-0.25,
        min rank 0-0.08) + minRankAtPoorAnchor 2; eb5f51dc gate1ToAnchorM 2 (12.45 m, good beginner); Tunis 887f27aa
        gate1ToAnchorM 7 (12.0-20.4 m, spawn medium/pro); Lublin 2f1ddf5f gate1ToAnchorM 6 (33-40 m: every level at
        the good anchor 32.7 m from the spawn); winter garden 7a475d38 gate1ToAnchorM 5 (11.1-13.6 m at the spawn) +
        poorShare 5 at the good anchor (0.07-0.29) + minRankAtPoorAnchor 1. Gates in walls 0, path legs in walls 0
        (straight legs 11), refusals, hangs and crashes 0, slowest course 60.5 s.
      `packages/sonic-fpv` shows as modified (the copy's old submodule checkout, not this lane's change): never
      stage it; S3 gates may need `git submodule update --init`.
- [ ] S3 docs/gen-quality.md + agent-map line, gates, dist removed, clean tree

## What the owner does

Nothing by hand: this lane has no screen. An agent runs `cd tools/bench && npx tsx src/gen-quality.ts --set quick`.

## Claims

1. The pure parts judge right and each fires on its bad case: `npx vitest run tools/bench/test/gen-quality.test.ts`
   -> 14 passed; neg_control.py against origin/main -> NEG OK.
2. `--set quick` runs through in under 5 min with cached splats and names its breaks: `cd tools/bench && npx tsx
   src/gen-quality.ts --set quick` -> 1.39 min, exit 1, `GEN-QUALITY quick FAIL: head breaks 6
   {"eb5f51dc gate1ToAnchorM":2,"887f27aa gate1ToAnchorM":4}` (eb5f51dc beginner at the good anchor 12.45 m; Tunis
   medium at the spawn 11.97 / 17.32 m, pro wide 20 m with ONE gate, pro compact at the good anchor 20.41 m). Mean rank
   0.99 / 0.96, poor share 0, gates and path legs in walls 0, refusals and hangs 0.

3. The system's own negative controls fire: `npx tsx src/gen-quality.ts --set quick --versions ref:078805f0
   --no-ledger --report-only --out <s2-ref>` -> exit 1, `eb5f51dc gate1ToAnchorM` 12 (488.8-491.5 m); `--versions
   control:poor-tiles,control:wall-leg` -> exit 1, poorShare 24, legsInWallsPath 33.
4. One hang-safe runner cuts a plan at its deadline in the audit too: `npx tsx src/gen4-place-audit.ts --scenes 9baef54b
   --seeds 1 --levels pro --hang-ms 800 --work <dir> --out <dir>/place.json` -> exit 1, PLANS 2 HANGS 2.
5. `--set full` runs in 12.68 min and names 36 breaks of head (Status S2); its ledger lines are committed.
6. `--eye` makes one picture a scan of what the pilot sees: EYE PASS on eb5f51dc and 887f27aa (Status S2).

## Not verified

- No person, phone or real controller took part; there is no page change in this lane.
- The eye build used the work copy's checked-out sound package (packages/sonic-fpv at 719aaf5, not the pinned
  9ac7876): the course and the picture do not depend on it, the build's sound was not judged.
- Lublin 2f1ddf5f's judge frame check is weak (0.08 vs 0.01 at LOD 5): its ranks are less sure than the other scans'.

## For the lead

(filled in S3)

## Cost notes

- S1: the most replies went to writing the runner whole (one big Write, then fixing the picture); a smaller first cut of the picture would have been cheaper. The neg_control script needs `npx.cmd` on Windows.
- S2: the most replies went to the ref copy that did not load (a whole-folder junction across drives does not resolve
  under ESM) and to the runner's start deadline found by the audit control; a 10-second smoke run of every new version
  kind before the real run would have caught both at once.
