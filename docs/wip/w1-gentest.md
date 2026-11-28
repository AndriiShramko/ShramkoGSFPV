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
- [x] S3 b291f67a docs/gen-quality.md (the reference: command, sets, table/summary/ledger, thresholds with why, when to
      run, how to extend) + one line in docs/agent-map.md section 5; gates typecheck, vitest, architecture, i18n, b18,
      leaks all PASS (typecheck and vitest after the sound package was put on its pin 9ac7876, see Not verified);
      dist removed; the tree is clean.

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
7. The reference exists and the repository gates hold: `python -X utf8 C:/Users/andri/.claude/skills/gsfpv/scripts/gates.py
   --repo C:/dev/gsfpv-t7-n-route --only typecheck,vitest,architecture,i18n,b18,leaks` -> all PASS (vitest 5846 passed,
   4 skipped; typecheck and vitest rerun once after the submodule fix, the other four from the first run).

## Not verified

- No person, phone or real controller took part; there is no page change in this lane.
- The eye build used the work copy's checked-out sound package (packages/sonic-fpv at 719aaf5, not the pinned
  9ac7876): the course and the picture do not depend on it, the build's sound was not judged.
- Lublin 2f1ddf5f's judge frame check is weak (0.08 vs 0.01 at LOD 5): its ranks are less sure than the other scans'.
- S3: the first gate run failed typecheck (apps/fly src/sonic/moment-*.ts, sound-tour.ts) and 6 sonic tests only
  because the copy's sound package stood at 719aaf5; its remote is another lane's copy (not touched), so the pin
  9ac7876 was fetched read-only from the public GitHub repository and checked out (no edit of the package). Rerun PASS.
- The rotating scan of the full set (7a475d38 this ISO week) was judged once; next week's scan is not yet known.
- No picture was judged by a person; the agent looked at the top views and the two eye pictures once (Status S2).

## For the lead

1. Command: `cd tools/bench && npx tsx src/gen-quality.ts --set quick|full [--versions head,ref:<sha>,old] [--no-ledger]`; reference docs/gen-quality.md.
2. head breaks today (full, 36): gate1ToAnchorM over 10 m on Wroclaw 4 (12.5-20.3), eb5f51dc 2 (12.45), Tunis 7 (12.0-20.4), Lublin 6 (33-40, every level at the good anchor), winter garden 7a475d38 5 (11.1-13.6) -> n-route2; poorShare at the good anchor room 39e63ce9 4 (0.13-0.25), winter garden 5 (0.07-0.29), minRankAtPoorAnchor room 2, garden 1 -> w1-forbid. Walls, path legs, refusals, hangs, crashes 0; slowest 60.5 s.
3. Controls: ref:078805f0 exit 1 (gate 1 489 m on eb5f51dc); control:poor-tiles, control:wall-leg exit 1; audit --hang-ms 800 HANGS 2. Files outside tools/bench and docs/wip: .gitattributes (ledger merge=union), docs/agent-map.md (one line), docs/gen-quality.md, evidence/gen-quality/ledger.jsonl; w1-diag-measure.ts moved into gen-quality.ts. Deploy: nothing (test tooling only). Not verified: next week's rotating scan, no person looked at the pictures, Lublin's ranks less sure.
4. Skill lines (gsfpv), ten:
   - Course generator changed (packages/tracks/src, apps/fly/src/course)? Run gen-quality.
   - Inside a stage: `cd tools/bench && npx tsx src/gen-quality.ts --set quick` (about 1.5 min, splats cached on U:).
   - Once before LANE-DONE: `--set full` (about 13 min) as one blocking command, output to a file.
   - Last line `GEN-QUALITY <set> PASS|FAIL`; exit 1 = a course of head broke a threshold.
   - The breaks: summary.json `breaks` (scan, level, spread, seed, anchor, number, value, limit) in the out folder.
   - Per scan the run prints better/same/worse against the last ledger line of the same scan, set and version.
   - Ledger: evidence/gen-quality/ledger.jsonl, append-only; commit its new lines (and set.json if anchors were added).
   - Thresholds: tools/bench/gen-quality/thresholds.json; never soften one to pass, report the break as a finding.
   - Look at top-*.png (gates on shaded poor tiles? gate 1 at the anchor?) and record what you saw: `--note "<scan> <text>"`.
   - Compare generators: `--versions head,ref:<sha> --no-ledger`; a new rule needs a control:<name> that fails it.

## Cost notes

- S1: the most replies went to writing the runner whole (one big Write, then fixing the picture); a smaller first cut of the picture would have been cheaper. The neg_control script needs `npx.cmd` on Windows.
- S2: the most replies went to the ref copy that did not load (a whole-folder junction across drives does not resolve
  under ESM) and to the runner's start deadline found by the audit control; a 10-second smoke run of every new version
  kind before the real run would have caught both at once.
- S3: the most replies went to the sound package off its pin (gates failed, its remote was another copy); checking
  `git submodule status` before the gates and fetching the pin from GitHub first would have saved a gate run.
- Review: the most turns went to waiting (a new scan's 3-minute splat read, the eye build and the shared GPU lock); a
  `--temp` from the start and a progress line in densityMap would have made the waits shorter and visible.

## Review

Verdict: SHIP (independent check, 2026-11-28; full text U:/Temp/gsfpv-train4/reviews/w1-gentest.md).
- Claims (a)-(f) hold against the diff and in runs: one runner, the judge imports nothing of packages/tracks, every
  threshold has value and why, the ledger appends with merge=union and prints the change, a hang is cut and counted
  (`--hang-ms 1500`: 4 HANG, the run went on), every flag of docs/gen-quality.md ran once (not `--set full`).
- Own recount of two Tunis courses from coordinates equals the table (11.97 m, 20.41 m, poor gates 0).
- New controls: `--scans 70b50d42 --versions ref:f6cb45ef^` exit 1, gate1ToAnchorM 12 of 12 (41-58 m); gate1ToAnchorMaxM
  tightened 10 -> 5 by hand: 8 named breaks on eb5f51dc, exit 1; unused scan ba7aa29d ran through, no hang.
- Repaired 223af4d3: `--temp DIR` (the cache and ref copies were written into this lane's temp folder by every run).
- DOUBT, for the next lanes: no gate-count threshold (887f27aa spawn pro wide is ok with 1 gate); a `--scans` trial of a
  new scan rewrites set.json under --no-ledger; no progress line while a scan's splats are read (about 3 min).
- Gates typecheck, vitest, architecture, b18, leaks PASS after the repair.
