# w1-gentest (train 5, car 9): the course generator's test system

Branch w1-gentest from origin/main ddc1a19e (the work copy's old branch n-route left as it was). `pnpm install
--frozen-lockfile` was run once on this copy (done, 2026-11-28). Temp U:/Temp/gsfpv-train4/w1-gentest. Ports 7620-7639.

## Status

- [ ] S1 the command (points 1-5): `tools/bench/src/gen-quality.ts` (w1-diag-measure.ts moved into it, git mv),
      `gen-quality-core.ts` (pure: verdict, scan numbers, ledger, rotating scan, anchor kinds), `splat-rank.ts` (the
      judge, moved), `tools/bench/gen-quality/{set,thresholds}.json`, `.gitattributes` union merge for the ledger, unit
      tests `tools/bench/test/gen-quality.test.ts` (14 pass); left: the first `--set quick` run and its ledger line
- [ ] S2 negative controls of the system (ref:078805f0 on eb5f51dc; a scratch generator on poor tiles), `--eye`, the
      gen4-place-audit hang (point 7), `--set full` once
- [ ] S3 docs/gen-quality.md + agent-map line, gates, dist removed, clean tree

## What the owner does

Nothing by hand: this lane has no screen. An agent runs `cd tools/bench && npx tsx src/gen-quality.ts --set quick`.

## Claims

(filled as the stages finish)

## Not verified

- No person, phone or real controller took part; there is no page change in this lane.

## For the lead

(filled in S3)

## Cost notes

