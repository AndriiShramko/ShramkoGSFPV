# Lane m92-log (train 7): a bug report that can be replayed

Base: 79a57eff. The owner's messages 92 and 93: a report must hold what the lead needs to replay the fault.

## Status

- [x] S1 what is there: the table below
- [x] S2 the trail: core, page watcher, flight watcher, editor watcher, the report, the reader, texts (14c5a43a, 36d05959, 3935b940)
- [x] S3 the proof: vitests, m92-log-accept.mjs 3 of 3 on e89e5193, the three reports of the owner, gates

## What a report carries today (S1)

Collector: `apps/fly/src/app/diagnostics.ts` `collectDiagnostics`, called by the form's submit in `app/builtin/feedback.ts`,
only when the pilot ticked the box (`fb-consent`); without it the page sends no diagnostics, and the API drops any that come
(`apps/api/server.py` `parse_report`: kind bug, `diagnosticsConsent` true).

There is no field `log` in the reports: the form's list names an item 'log', and that is the field `flightLog`. It is not a
ring that was cleared. It is the input log of the current life (one record for every radio or gamepad sample), and it is
dropped whole by a size cap in the page: `LOG_MAX_CHARS` = 300 000 characters.

| Report | records | characters | a record | what was sent |
|---|---|---|---|---|
| 0001 | 50 641 | 2 436 726 | 48.1 | `{omitted, chars, records}` |
| 0002 | 15 089 | 730 227 | 48.4 | `{omitted, chars, records}` |
| 0003 | 49 564 | 2 385 026 | 48.1 | `{omitted, chars, records}` |

So the cap holds about 6 200 records: a life longer than that is never sent, which is nearly every real report. Even a whole
flight log would not hold a key, a dialog, a line or a course: it is stick input alone.

| Field | What it holds | Limit |
|---|---|---|
| release, page | sha, build time; path, names of the switches (not their values) | 20 switches |
| browser | agent, GPU, screen, canvas, input kind | - |
| scene | id, version, title, transform | - |
| walls | on or off, voxel statistics | - |
| settings | the settings changed by the pilot | - |
| errors | `console.error`, uncaught errors, rejections, with the time of day | 20 lines of 400 characters, 2 lines of stack; no warnings |
| frames, lod | frame times, levels of detail | - |
| flightLog | the current life's input log | dropped above 300 000 characters |
| screenshot | 480 px JPEG, when ticked | - |

Size limits on the way: the page sends gzip where the browser has it; nginx `location = /api/report` 512k; the API
`MAX_UPLOAD` 512 KB on the wire, `MAX_INFLATED` 2 MB unpacked, `MAX_BODY` 8 KB for everything but the diagnostics,
`REPORTS_CAP_BYTES` 1 GB for the folder. The three reports were 32 to 36 KB: the way has room for a trail as it is.

What the lead needs for each fault of message 92, and what the reports hold of it:

| Fault | Needed to replay it | In the report today |
|---|---|---|
| The generator goes round in a circle | the press (key, dialog or the editor's Add), the drone's place then, level, gaps, where, the course on screen, the request with its seed, every progress line with its time, each attempt and why it was refused (section 'generator', lane m92-gen) | level and gaps as remembered settings, nothing else |
| The drone starts 1.5 km from an edited start | the gate edited, its pose before and after, the course's id and source, the fly press, the drone's pose before and after it (section 'start', lane m92-start) | nothing; three console errors, cut at 400 characters |
| Typing W flies the drone | which field had the focus, how many keys were pressed in it and how many characters it got, who took the keys, which dialog was open, pointer lock, input kind | the input kind |
| 'No course of this level fits here' | the drone's place, the request, the line with its key, the walls state | the remembered settings, walls on or off |

## How a pilot uses it

Nothing new to press. In the bug form (Report a bug) tick the technical details, as before, and send. The list under the box
now also names "your steps of the last 15 minutes". The page never writes down what is typed: for a text field it keeps
the field's name, how many keys were pressed in it and how many characters it holds. Without the tick nothing is sent.

## Claims

1. A sent bug report holds every step of the scripted pilot (28 steps: card, flight, key P and Generate, Shift+G, the editor and
   Add here, the start gate dragged, Fly, the form, Send) in order, each with the drone's place.
   `PORT=8840 node tools/bench/scripts/m92-log-accept.mjs dist <out.json>` (hold C:/dev/.gpu-lock): 3 of 3 PASS on e89e5193,
   186 s each, evidence/2026-12-22/m92-log/accept-*.json. By the mouse and the keyboard, 1536x730, scale 1.25, fresh profile.
2. The lines the page showed are in it with their key and arguments, the drone's pose is there once a second, and the end state
   names the open form and the course. Same runs, rows trail.lines, trail.poses, trail.endState.
3. Nothing typed is in it: neither the text, nor its words, nor the e-mail; only how many keys and characters. Row privacy, and
   tools/bench/test/m92-log-trail.test.ts.
4. The stored report of that path is 63 to 65 KB, 12 KB on the wire. A full trail (3000 events) with a flight log and a picture
   fits the limits: the test 'sends a full trail of 15 minutes with a flight log and a picture whole'.
5. The trail costs 0.061 to 0.065 ms a frame, its longest single piece 6.2 ms (limit asked: 0.1 ms a frame). Row trail.cost; every
   report carries its own cost (trail.costMs, trail.worstMs).
6. Control: the same check on a build of 79a57eff fails every trail row but keeps privacy and size
   (evidence/2026-12-22/m92-log/control-79a57eff.json; that run used an earlier state of the check, and its path also failed the
   editor's Add). The reader prints NO TRAIL for the three reports of the owner. The unit tests fail on 79a57eff: NEG OK.
7. The three browser runs found a fault of the trail itself, repaired in e89e5193: a key pressed within 250 ms of a new course
   stood before that course. The watched state is now written down before every key and button (unit test, NEG OK on 2325f9c5).
8. Gates: typecheck, architecture, i18n, b18, api-unittest PASS; vitest PASS, run in parts (three shards without
   fix-gen4-here.test.ts, and that file's 12 cases one by one, 12 of 12).

## Not verified

- No person, phone or real controller took part; the gamepad and radio events of the trail were not seen in a browser run.
- The three runs flew with render=off: the trail's cost beside a drawn scan was not measured.
- The generator's seeds are fixed in the check. With free seeds one of three runs did not finish: see the next part.
- The one-command reading below was run on stored files; the pull from the live hub was not run (no SSH in this lane).
- Live: no page load was used.

## For the lead

**Reading a report** (the hub's ordinary pull, then the reader; from the repository root, `<id>` as `R-20261221-0001`):

```bash
python tools/ideas/ideas.py pull && node tools/bench/scripts/report-read.mjs tools/ideas/inbox/reports/<id>.json
```

`--head` leaves the timeline out, `--poses` adds the pose of every second of the last 3 minutes, `--kind line,course,editor`
keeps some kinds. A report of an older page prints "NO TRAIL in this report" and what little it has.

**Release:** the page only. No file of `apps/api`, no nginx rule and no limit changed, so the API does not restart.
The page keeps a report within the limits by itself: over 480 KB on the wire or 1900 KB unpacked it drops the flight log
first, then the older half of the trail, again until it fits (`apps/fly/src/app/trail/fit.ts`).

**Sibling lanes:** a module adds its own record with one call, `trail.section('generator', () => ring)` or
`trail.section('start', () => record)` from `apps/fly/src/app/trail/trail.ts`; it becomes a field of the diagnostics with that
name, is asked only when a report is made, and is printed by the reader as `SECTION generator`. No other file changes.

**Shared files touched:** `apps/fly/src/app/diagnostics.ts`, `i18n.ts`, `app/keys.ts`, `app/features.ts`, `main.ts` (one import),
`app/builtin/course.ts` (one import, one line), `tools/bench/scripts/serve-csp.mjs` (the local proxy now passes
`Content-Encoding`, as nginx does: without it every gzipped report was answered 400 in a local check).

**Two faults seen on the way, not of this lane, not repaired here:**

- The editor redraws the course's path at every step of a drag: with 13 gates 1 to 5 s a step, the page stands still meanwhile.
  A profile of one drag: 36.6 of 40.9 s in `resolveDeepestPenetration` under `drawPath` (apps/fly/src/course/view.ts).
  The base code; this lane did not change it.
- The generator (lane m92-gen): scan 887f27aa, Beginner, distances 3 to 40 m, Add here in the editor at the course
  `g4.4xtf11.bc.4.11.12.m2.d3-40` gave no course and no refusal in 100 s, three times in a row.

`packages/prefs/src/migrate.ts` also changed: the tab key `gsfpv.trail` is listed as machine-local (session storage; it holds
the last steps over a reload and is removed when the next page has read it).

**Live check after the release:** none can prove the trail read-only, because only a sent report shows it. The next real report
does: the reader prints a TIMELINE. The bug form's list must name nine items (eight before).

## Review

Independent check, 2026-12-22, code of 0b7a1d67: SHIP, minors only. The list: U:/Temp/gsfpv-train4/reviews/m92-log.md.

- The trail holds: own pilot path with the scan drawn, twice, every step in order with its pose, lines and courses; nothing typed in the
  stored file; 0.060 ms a frame, longest piece 2.9 ms; 92 507 bytes stored with a picture. The gates and the whole vitest (in shards) pass.
- m92-log-accept.mjs as committed: 3 of 3 PASS, one after another on a quiet computer. The first pass of this review said HOLD after
  0 of 4; all four of those runs had other browsers or vitest beside them.
- Minor, tools/bench/scripts/m92-log-accept.mjs:155: the script never presses Start flying in the How to fly card. On a loaded computer
  the card can open while Space is held and then takes every key: a false FAIL at path.fly, never a false PASS. The page of the base
  code behaves the same for a pilot. Repair: before the click into the scene wait for `[data-action="htf-start"]` and click it.
- Minor: a typed value is cut out of an event's kind too (trail.ts report()); the cut is case-sensitive and skips values under 3
  characters; takenByThePage misses a key that ran an action without preventDefault (page.ts onKey); one piece of 28.3 ms beside two
  other browsers.

## Cost notes

- S1: one recursive grep over drive U: took more than two minutes; `git grep` over tracked files answers in a second.
- S3: most replies went to the browser check: without the card a frame of the editor takes 5 s, and random seeds made the
  generator's luck decide the verdict. Next time profile the first slow run at once. The whole vitest found two broken rules
  of the repository (the query string, the storage key) that the lane's own tests cannot see: run it before the browser runs.
  fix-gen4-here.test.ts holds one worker for over 15 minutes; its cases side by side take 2.
- Review: most time went to the acceptance check: run beside vitest it failed by a race with the How to fly card and cost a second pass.
  Run it with nothing else on the computer, and look at its failure picture before running it again.
