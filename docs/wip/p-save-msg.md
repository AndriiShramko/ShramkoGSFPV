# Lane p-save-msg (train 5, car 12): the owner's report R-20261128-0003, "Nothing changed" on Save

Base: origin/main 62e07d7d (branch p-save-msg made from it on 2026-12-03).

## Status

- [x] S1 Q1, Q2, Q3: the answers with their proofs below; the scratch work tree removed; no repair (9ddaebe3)
- [x] S2 the repairs 1 to 4 with their tests and negative controls (neg_control.py against the base) (f437cc58, see Claims 1-5)
- [x] S3 the acceptance by the mouse on a local release build of the head (da77345a); live negative control (read only);
  gates; dist removed (47090c94 the probe and its evidence; this commit the status, the B18 repair of the test's letters)

S3 acceptance: `node tools/bench/scripts/p-save-msg-accept.mjs dist eb5f51dc <out>` (release build of da77345a, local API,
1536x730 at 1.25, the mouse, the pointer lock first): PASS on two runs in a row, steps open, codeless (Chrome's code-less
keydown on the title field: no page error), seed (a new 2-gate course saved on the local API: 201), calmNote (the page
loaded again, the course opened from the list, the name typed, Save: the note in the normal colour, not `.refused`, no HUD
problem, no report button, no 'send it to the author', nothing posted), noteFits (the note wraps the top bar to two lines;
every button of the top row still takes a press at its centre, the line is not cut), moved (one gate clicked, its up arrow
dragged into the scan, Save: the Save dialog comes, nothing posted before the answer). Evidence:
evidence/2026-11-19/p-save-msg/accept-local.json. Negative control, the same probe read only against the live site
(https://gsfpv.flyreelstudio.eu/en, the first course of the scene's list): FAIL on codeless ("reading 'startsWith'") and
calmNote ("Nothing changed: this course is already saved", `.refused`, colour rgb(255,179,71)); seed and moved not run
there (they would store); the only requests stopped were six POSTs to /api/e; nothing was stored.
Evidence: evidence/2026-11-19/p-save-msg/accept-live.json. Pictures (U:/Temp/gsfpv-train4/shots, looked at):
p-save-msg-nothing.png: the top bar's line and the window's line say the calm note in white, in two lines, nothing red;
p-save-msg-nothing-live.png: the old text in orange on the top bar and in red in the window.
Gates: typecheck, vitest, architecture, i18n, leaks PASS; b18 FAIL at first (the test's Cyrillic and Polish letters, an
indented error line of this file read as prose): letters escaped as \u in the test, the lines fenced; b18 then PASS.

S2 repaired a slip of S1: commit 2985bcea had moved the packages/sonic-fpv pin from the base's 9ac7876d to a stale
checkout 719aaf54 (apps/fly typecheck then failed in src/sonic). The pin is back to 9ac7876d (the base's), fetched read
only from the submodule's public repository; `git diff 62e07d7d -- packages/sonic-fpv` is empty.

The repairs of S2:
1. play.ts: the first-flight reminder's keydown listener calls `upDownPressed(e)` (apps/fly/src/ui/controls-card-logic.ts,
   beside FirstFlightReminder): a repeat or a `code` that is no string is no press, never a throw.
2. The change mark: markChanged is the one place that sets `edChanged = true`; the draft restore and New empty course call
   `markChanged('restore' | 'new', { draft: false })` instead of setting it by hand (`draft: false`: no second draft of a
   course that came from a draft or replaces the one the keeper has just kept). Behaviour is the same; one path.
3. course.edit.nothing is said at the plain level (`say(t('course.edit.nothing'))`): the window line in its normal
   colour, no problem on the HUD, so no "If it comes again, send it to the author" and no report button. The text says
   the next step, en: "This course is saved already: nothing has changed since. To save a new version, change a gate or
   the course name" (es, pl, ru the same).
4. The guard of c35b0035 stays in saveMine and saveAdmin, before the post (tested).

## Q1. Where is `startsWith` called on a missing value?

Proof: release 737cbf3e built in a scratch work tree (`node scripts/build-release.mjs`, rc 0, sha256 dc8853eb...): the
built file is `main-CnsW3G7E.js`, the same name as the live file of that day, so the build is the live one. Line 17923
(204053 characters), the slice before and after column 79163:

    c=new IU,l=e=>{!e.repeat&&(e.code===`Space`||e.code.startsWith(`Shift`))&&c.used()};addEventListener(`keydown`,l)

The function `l` is `onKeyUsed` in apps/fly/src/app/builtin/play.ts:93, the first-flight reminder ("Space up, Shift
down"): a listener on the whole window for every keydown, with no check of the event's kind:

    const onKeyUsed = (e: KeyboardEvent): void => { if (!e.repeat && (e.code === 'Space' || e.code.startsWith('Shift'))) remind.used(); };

It fails when a `keydown` event carries no `code`. A real key press always has one; Chrome sends a plain `Event` named
`keydown` (no key, no code) when the pilot picks one of the browser's own suggestions (autofill) in a text field. The
editor's text fields are the course title and the pilot's name in the Save line: the owner most likely picked his name or
a title from Chrome's list at 21:13:30, then pressed Save. Not in the editor's code: no editor path calls `startsWith`
on this value (the editor's own `startsWith` calls in 737cbf3e: drafts.ts:113, rules.ts:53, store.ts:57-58,
tracks editor.ts:57, server.ts:73: each runs on a string it made or checked itself).

## Q2. Is the error still there on the base?

Yes. play.ts:93 is the same line on 62e07d7d. Proof (one node command, recorded 2026-12-03): the exact listener body,
taken by a regular expression from each version's play.ts, called with `new Event('keydown')`:

```
737cbf3e       TypeError: Cannot read properties of undefined (reading 'startsWith')
base 62e07d7d  TypeError: Cannot read properties of undefined (reading 'startsWith')
(a real Shift press counts once on both)
```

The unit test that fails on the base comes with the repair in S2 (the listener has no export on the base).

## Q3. Why did Save say 'Nothing changed'?

saveMine says it when `!edChanged && serverId !== null && title === edSource.title`: the course is on the server
(opened from the list or saved in this session), no edit was marked since, and the title field holds the same title.
The pilot's name field is not part of that test (a new name alone is no new version).

Every way the editor changes a course, on the base 62e07d7d (course.ts):

| Way | Path | Sets the mark |
|---|---|---|
| drag (move, turn, size of the gizmo) | dragTo end -> markChanged('drag') (1836); live frames change `ed` only until the release, and pointerup and pointercancel always end the drag (view-mouse.ts onUp 922); Esc puts the course back (dragCancel) | yes |
| keys: move, turn, size, kind (shape), dive, insert, order, delete, undo, redo | applyKey -> markChanged(kind) (1882) for every kind but select | yes |
| the gate bar's buttons and Put back | the same applyKey (1488, 1523) | yes |
| Add from the list / Add by a click / Add by route | placeAt -> whenPlaced -> addGateAt -> markChanged('add') (1708) | yes |
| the ready pieces | placePiece -> addPieceAt -> markChanged('piece') (1745) | yes |
| Delete all gates, the parts' edits (seam apply, replace) | applyEdit -> markChanged(by) (1986) | yes |
| Fix all, its Undo | applyEdit(..., 'fix') -> markChanged('fix') (1331, 1341) | yes |
| the title | not a mark: saveMine compares the title field with the saved title (2129) | yes (by the compare) |
| a restore of a draft | keeper restore: `edChanged = true` by hand (1572), not through markChanged | yes (second path) |
| New empty course | startNew: `edChanged = true` by hand (1961), a new id, hook.saved null | yes (second path) |
| Generate, Add here | the new course comes back as a generated one (setTrack: hook.saved null, source generated); edChanged false but serverId null, so 'Nothing changed' cannot be said for it | n/a |
| Generate cancelled or failed | endWait: the course as it was before, the mark as it was | n/a |

Can the error of Q1 stop an edit half way? No. It throws inside its own window keydown listener (bubble phase); a
throwing listener does not stop the other listeners nor the code that dispatched the event, and no edit runs from that
listener. The editor's key edits run in their own listeners; pointer drags never pass through a keydown. So the gates
cannot change on the screen while the mark stays unset because of it.

The answer: the owner had changed nothing in the gates or the title since the course was last saved or opened from
the server (at most his name in the name field, by Chrome's suggestion: that is what fired the error 4 s earlier). The
message was true, but it was said as an error, with "If it comes again, send it to the author", so he did.

## What the owner does

1. In the course editor (key Shift+B), open a course you saved before (Course, Courses, Open), type your name, press Save without changing anything: the top bar says in white "This course is saved already: nothing has changed since. To save a new version, change a gate or the course name"; nothing red, no report button.
2. Pick your name from Chrome's own suggestion list in the name field: no error comes up any more.
3. Drag one gate with its arrow, press Save: the save goes on (the Save dialog when a gate has a warning, else "Saved as your course ...").

## Claims

1. A `keydown` without `code` (Chrome's picked suggestion) no longer throws in play.ts; a new Space or Shift still ends the
   reminder. `npx vitest run tools/bench/test/p-save-msg-key.test.ts`: 3 passed. Negative control:
   `neg_control.py --repo . --ref 62e07d7d --files apps/fly/src/app/builtin/play.ts apps/fly/src/ui/controls-card-logic.ts
   -- npx.cmd vitest run tools/bench/test/p-save-msg-key.test.ts`: NEG OK (3 of 3 fail on the base).
2. Every way of Q3 sets the change mark through markChanged, the only place with `edChanged = true`; the mark is cleared
   only by saveMine, saveAdmin and openEdit. 3. The true 'nothing changed' is a calm note with the next step in en, es,
   pl, ru. 4. The guard stands before the post in both saves. `npx vitest run tools/bench/test/p-save-msg.test.ts`: 21
   passed. Negative control: `neg_control.py --repo . --ref 62e07d7d --files apps/fly/src/app/builtin/course.ts
   packages/i18n/locales/fly/course/{en,es,pl,ru}.json -- npx.cmd vitest run tools/bench/test/p-save-msg.test.ts`: NEG OK
   (9 of 21 fail on the base: the two hand-set marks, the error level in both saves, the old text in four languages).
5. `pnpm --filter ./apps/fly typecheck`: rc 0. `npx vitest run --changed 62e07d7d` with the tests that name the touched
   files (app-centre-throttle-ui, app-controls-card, w6-stick-words, both p-save-msg): 5 files, 75 passed.
6. The pilot's path by the mouse on a release build of the head: `node tools/bench/scripts/p-save-msg-accept.mjs dist
   eb5f51dc <out>`: PASS (open, codeless, seed, calmNote, noteFits, moved), twice. The same probe on the live site, read
   only: FAIL on codeless and calmNote (the negative control). After the B18 repair: the two p-save-msg tests 24 passed,
   `gates.py --only b18` PASS; the full gate run before it: typecheck, vitest, architecture, i18n, leaks PASS.

## Not verified

- That Chrome's autofill was what sent the code-less keydown: the report holds no event details. It is the one known
  source of a `keydown` without `code` in Chrome; any other code-less keydown fails the same way. The probe sends that
  event by script (a headless Chrome shows no autofill list).
- On the live site the probe saw the old note only as the orange top-bar line and the red window line: no HUD problem line
  and no report button showed there in the probe's run, so the "send it to the author" tail the owner read was not seen
  by the probe itself (it is the problem kind's fallback fix, messages-logic.ts; S2's test covers that the note is no
  longer said at the problem level).
- The probe's `moved` step drags the gate into the scan, so its Save shows the Save dialog; a moved gate with no warning
  posts straight away (seen in the seed step, not in moved).
- After the B18 repair (escaped letters in the test, a fenced block in this file) only b18 and the two lane tests ran
  again, not the whole gate set.
- No person, phone or real controller took part.

## For the lead

- The TypeError: play.ts's first-flight reminder listener (`e.code.startsWith` on a keydown with no code: Chrome's picked
  suggestion in a text field); live on 737cbf3e and still live today (the probe's codeless step fails on the live site).
- 'Nothing changed': the owner had changed nothing (every edit path sets the mark, the error cannot stop an edit); the
  true note was said as an error. A pilot now reads a calm white note with the next step.
- Files: course.ts (saves, the mark), play.ts, apps/fly/src/ui/controls-card-logic.ts (outside the owned list: the pure
  `upDownPressed`), the four course locales, two tests, the probe, the evidence, this file. Deploy: the page only.
- Live check to add (read only): p-save-msg-accept, `node tools/bench/scripts/p-save-msg-accept.mjs
  https://gsfpv.flyreelstudio.eu/en eb5f51dc <out.json>`: after the deploy codeless and calmNote must PASS.
- Answer: "Your course was saved already and unchanged, so there was nothing new to save; the page said it like an error.
  Now it says it calmly with the next step. The error before it (a picked Chrome suggestion) is repaired, your course
  was never touched." Not verified: no person; the autofill event is sent by script.

## Cost notes

- S1: the most replies went to reading the editor's edit paths for the Q3 table; the build of 737cbf3e (about 8 min in
  the background) gave the exact place at once. Cheaper: a source map kept beside each release would answer Q1 without a
  build.
- S2: the most replies went to the typecheck failing in src/sonic (S1 had committed a stale submodule pin) and to fitting
  the source checks to course.ts's closure; cheaper: `git add` by file name only, never the whole tree, and
  `git submodule status` before each commit.
- S3: the most replies went to the probe's moved step (a gate under the editor's window took no click) and to B18
  (non-ASCII letters in S2's test); cheaper: run `gates.py --only b18` right after any test with other languages' words.
- Review: the most replies went to reading the probe and waiting for the one release build; cheaper: a behaviour test of
  the top bar's hold time beside every change of a message's level (a plain line lives 3 s, DONE_MS).

## Review

Verdict: SHIP (independent check, 2026-12-03; review file U:/Temp/gsfpv-train4/reviews/p-save-msg.md).

- PROVEN and repaired (commit 6cb15868): the lane made the true note a plain line, and a plain line on the top bar went back
  to the standing hint after DONE_MS (3 s, line-hold.ts): a 20-word sentence with the next step was gone before it was read
  (on the base, as a refusal, it stayed until the next action). Repair: say level 'note' in course.ts (normal colour, no
  HUD problem, no report button) held on the top bar until the pilot's next action (LineHold.tell and TopBar.tell take
  `stay`, default `refused`). Test tools/bench/test/p-save-msg-review.test.ts (3 passed), negative control against the
  lane's head: NEG OK. The lane's own test now expects `say(t('course.edit.nothing'), 'note')` and `refused === true`.
- The probe gained two steps: noteStays (the note is still the line 5 s after Save) and savedAgain (a moved course saved by
  Save as it is, then Save at once: the note, no second POST). Release build of 6cb15868, local API, 1536x730 at 1.25:
  PASS on all 8 steps (evidence/2026-11-19/p-save-msg/accept-review-local.json).
- Not checked: noteStays on a build of the lane's head before the repair (one build a run; the unit negative control
  covers it); the two-row note at 1366x768 and 844x390.
