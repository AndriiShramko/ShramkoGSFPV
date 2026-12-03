# Lane p-save-msg (train 5, car 12): the owner's report R-20261128-0003, "Nothing changed" on Save

Base: origin/main 62e07d7d (branch p-save-msg made from it on 2026-12-03).

## Status

- [x] S1 Q1, Q2, Q3: the answers with their proofs below; the scratch work tree removed; no repair (9ddaebe3)
- [x] S2 the repairs 1 to 4 with their tests and negative controls (neg_control.py against the base) (this commit, see Claims 1-4)
- [ ] S3 the acceptance by the mouse on a local release build of the head; live negative control (read only); gates; dist removed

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

    737cbf3e       TypeError: Cannot read properties of undefined (reading 'startsWith')
    base 62e07d7d  TypeError: Cannot read properties of undefined (reading 'startsWith')
    (a real Shift press counts once on both)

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

(S3)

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

## Not verified

- That Chrome's autofill was what sent the code-less keydown: the report holds no event details. It is the one known
  source of a `keydown` without `code` in Chrome; any other code-less keydown fails the same way.
- No person, phone or real controller took part.

## For the lead

(S3 writes this part.) Known from S2: one file outside the owned list, apps/fly/src/ui/controls-card-logic.ts (the pure
`upDownPressed`, beside FirstFlightReminder, so the listener of play.ts is testable without the page).

## Cost notes

- S1: the most replies went to reading the editor's edit paths for the Q3 table; the build of 737cbf3e (about 8 min in
  the background) gave the exact place at once. Cheaper: a source map kept beside each release would answer Q1 without a
  build.
- S2: the most replies went to the typecheck failing in src/sonic (S1 had committed a stale submodule pin) and to fitting
  the source checks to course.ts's closure; cheaper: `git add` by file name only, never the whole tree, and
  `git submodule status` before each commit.
