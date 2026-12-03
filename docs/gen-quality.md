# gen-quality: the course generator's test system

One command lays courses with the generator over fixed scans from fixed anchors, judges every gate against the splats
themselves (`tools/bench/src/splat-rank.ts`; it imports nothing from `packages/tracks/src`), checks the thresholds and
exits 1 when a course of version `head` breaks one. Node only, no browser (except `--eye`).

```bash
cd tools/bench
npx tsx src/gen-quality.ts --set quick                        # 2 scans, 1 seed, spawn + good anchor: ~1.5 min
npx tsx src/gen-quality.ts --set full                         # 6 scans, 3 spawn seeds + good + poor anchor: ~13 min
npx tsx src/gen-quality.ts --set quick --versions head,ref:<sha>,old --no-ledger   # compare generators
npx tsx src/gen-quality.ts --set quick --scans eb5f51dc --out <dir> [--report-only] [--eye [--eye-port 7621]]
npx tsx src/gen-quality.ts --set full --scans 70b50d42 --anchors poor --no-ledger   # one anchor kind (spawn, good, poor, add) alone; never into the ledger
npx tsx src/gen-quality.ts --note "<scan> <text>"             # append a finding to the ledger
npx tsx src/gen-quality.ts --set quick --generation 2 --no-ledger   # the walk alone (the page asks generation 3, the level's route)
```

`--temp <dir>`: your own temp folder for the cache (splat maps, ref copies) and the default out folder; without it the
run writes under U:/Temp/gsfpv-train4/w1-gentest. A new `--temp` starts with an empty cache: copy the `density-*.json`
of that folder's `cache/` into `<dir>/cache/` to skip reading the splats again.

Sets live in `tools/bench/gen-quality/set.json`. `quick`: eb5f51dc and 887f27aa (Tunis). `full`: the five scans of the
diagnosis plus one more from the site's catalogue, chosen by the ISO week (`rotatingScan`): the set meets new scans
without a person choosing. Every level (beginner, medium, pro) and spread (compact, wide) on each anchor.
Anchors per scan: `spawn` (the session's start), `good` (a well scanned tile 30-60 m away, in a room as far as it
allows) and `poor` (a fringe tile with rank under 0.2). A scan without anchors gets them on its first run and the file
is rewritten: commit it; after that they stay fixed. Versions: `head` (the work tree), `ref:<sha>` (packages/tracks of a
commit, a scratch copy under the temp folder), `old` (the generator of 2026-11-16), `dir:<path>` (a scratch copy),
`control:<name>` (a deliberately broken generator, `tools/bench/src/gen-quality-controls/`). Each scan and version is
planned in a child process (`tools/bench/src/job-runner.ts`): a plan past `--hang-ms` (150 s) is killed and counted,
a child that dies is a crash; a run resumes from its rows file, `--report-only` rejudges without planning.

## Reading the output (out folder, default U:/Temp/gsfpv-train4/w1-gentest/run-<set>-<date>)

- Last line: `GEN-QUALITY <set> PASS|FAIL: head breaks N {"<scan> <number>": count}; other versions {...}`. Exit 1 = FAIL.
- `table.tsv`: one row a course: scan, version, anchor, level, spread, seed, status, gates, meanRank, goodShare,
  poorShare, minRank, gate1ToAnchorM, gatesInWalls, legsInWallsPath, legsInWallsStraight, seconds, breaks, note,
  laidBy (route or walk: the level's route or its fallback), maxTurnDeg, minRadiusM, lapM, startM (the level numbers).
- `summary.json`: `breaks` names every break of the deciding version (scan, level, spread, seed, anchor, number,
  value, limit); `perScan` holds the scan numbers and `change` against the ledger. A run without `head` lets its own
  versions decide the exit code (so a control or an old commit run alone can fail).
- `top-<scan>-<version>.png`: from above; poor tiles shaded, anchors marked, gates in order, gate 1 marked.
- `eye-*.png` + `eye.json` (`--eye`): the page at the start of the course, on a local release build, in the GPU lock.
- Numbers: rank = the tile's place among the scanned tiles by linear opacity mass (0 worst, 1 best). Legs in walls are
  counted along `coursePath` (the beacon and chevrons the page shows and flies: the path the pilot follows);
  the straight gate-to-gate count stays as a second column for comparison only.

## Thresholds (`tools/bench/gen-quality/thresholds.json`, each with its why)

| Number | Limit | Why, in short |
|---|---|---|
| gate1ToAnchorM | <= 10 m when the anchor's tile has rank >= 0.2 | the course appears where the pilot is |
| poorShare | 0 at spawn and good anchor | owner: no obstacles in the badly scanned part |
| minRankAtPoorAnchor | every gate above the anchor's rank | asked in a poor place, the course leaves it |
| gatesInWalls, legsInWallsPath | 0 | a gate or a shown leg in a wall cannot be flown |
| refusal, hang, crash | 0 | never a dead end; a plan always answers |
| seconds | <= 120 | the page's deadline FIT_BUDGET_MS |
| level.turn, level.radius, level.gates, level.start, level.lap, level.climb | the asked level's numbers in `LEVEL_TABLE` (packages/tracks/src/route.ts) at the craft's scale | owner, t7 brief items 3 and 4: the level's course, turns one can fly; measured on the route the page flies (`route-measure.ts` levelChecks); not for Add here and the old generator |

Never soften a number to make today's generator pass: a break is a finding for the next lane.

## The ledger (`evidence/gen-quality/ledger.jsonl`)

Append-only ASCII, `merge=union`. Kind `run`: date, commit (`+dirty` when tracks or course sources are changed),
set, scan, version, numbers, verdict. Kind `finding`: a thing someone saw. Each run prints per scan the change against
the last line of the same scan, set and version: better, same, worse or new, number by number. `--no-ledger` for trials.

## When to run what

- A change in `packages/tracks/src` or `apps/fly/src/course`: `--set quick` inside the stage; `--set full` once before
  LANE-DONE as one blocking command with its output in a file; commit the ledger lines (and set.json if it changed).
- Judging pictures is an agent's step: look at `top-*.png` (gates on shaded tiles? gate 1 at the anchor?) and, with
  `--eye`, at `eye-*.png` (is gate 1 visible from the start?). Write what you saw with `--note`.

## Extending it

- A scan: add its id to a set in set.json (and a name); the first run finds and writes its anchors.
- A number: compute it per course in `parent()` of gen-quality.ts into `CourseNumbers`, aggregate in `scanNumbers`
  and give its sense in `NUMBER_SENSE` (gen-quality-core.ts); add a test in `tools/bench/test/gen-quality.test.ts`.
- A threshold: an entry with `value` and `why` in thresholds.json and one check in `judgeCourse`; a test that fires.
- A negative control: a file in `src/gen-quality-controls/` exporting `planCourse` that breaks one rule; run
  `--versions control:<name> --no-ledger` and see exit 1 naming that number. Known controls: `ref:078805f0`
  (before the anchor: gate1ToAnchorM ~490 m on eb5f51dc), `control:poor-tiles`, `control:wall-leg`.
- `tools/bench/src/gen4-place-audit.ts` uses the same runner (`job-runner.ts`); do not add a second one.
