# fix-lvl12: the live check n-level2-accept step 4 after car 12

Train 5, repair lane. Branch fix-lvl12 from origin/main 8a7c2a3d (car 12 head 7655a74c plus the lead's note).

## Status

- [x] S1 reproduce, bisect, name the cause (this commit)
- [ ] S2 repair (probe), picture, n-level2-accept 3 of 3, p-save-msg-accept, n-save-dialog, gates
- [ ] S3 status file, For the lead

## What the owner does

Nothing changes on the page. The pilot's path the probe now follows (S2): key Esc in flight, the pause menu opens; the
mouse wheel over the menu scrolls it down to "Course: a new random course"; a click opens the 'Generate a course' dialog
with the level the pause row shows.

## Claims

1. The step-4 failure is the probe's, not a car 12 regression: on release builds of car 11 (62e07d7d) and car 12
   (7655a74c) served locally the page behaves the same, and no car 12 commit touches course building, the pause menu or
   key Shift+G (`git diff a059a796 7655a74c -- apps/fly/src` shows only the editor's change mark and note, the reminder's
   key filter and the goggles block). So there is no commit to bisect to. Evidence:
   evidence/2026-11-19/fix-lvl12/s1-cause.json.
2. Cause, from runs (diagnostic copy of the probe, not committed, tools/bench/scripts/fix-lvl12-why.mjs):
   a. After the reload the page rebuilds the Pro course from scratch (timeline: "Building the course 0 %" at ready,
      done about 11 s later locally). The probe presses Shift+G about 18 s after ready without waiting for it. On live the
      rebuild was still running at the press ("Building the course 66 %, About 0:15 left", run live-why.json); a press
      during a build shows the progress by design (apps/fly/src/course/generate-dialog.ts pressAction 'wait'), so no
      dialog. Whether live passes is a race between the live build time and the probe's fixed pauses: car 11 won it once,
      car 12 lost it 3 of 3 (plus my 1).
   b. The probe's fallback (`via: "pause item"`) clicks `.pause-menu [data-action="pause.course"]` at its centre without
      scrolling: at 1536x730 the item's top is y 1220 in a 730 px window (the menu is a scroll box, 1831 px content in
      626 px); elementFromPoint there is null, the click misses. Same on car 11 and car 12 (c11-item, c12-item runs: FAIL
      'via pause item' locally when Shift+G is skipped).
   c. A pilot's path works on both builds: the wheel over the menu brings the item into view in 3 turns, a click opens
      the dialog at Pro, Beginner there and Cancel make the pause row Beginner (c11-wheel, c12-wheel: step 4 PASS).
   Command: `ITEM=1 WHEEL=1 QUERY='&render=off' EDITOR=0 node tools/bench/scripts/fix-lvl12-why.mjs http://localhost:<port>/en 70b50d42 1536x730 1.25 <out>`; last result PASS on both builds (without WHEEL: FAIL on both).

## Not verified

- No person, phone or real controller took part; all runs are headless Chrome with `?render=off`.
- The live build time after a reload was not measured over many runs; one live diagnostic run showed the race, a second
  live run never built the Pro course in step 1 (480 s) and says nothing about step 4.

## For the lead

(S3)

## Cost notes

- S1: the most replies went to telling the live race from the off-screen click (two live runs, one wasted on a step-1
  build that never ended); a timeline and the item's rect in the probe's own JSON from the start would have named both in
  one local run.
