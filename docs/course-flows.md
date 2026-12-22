# Course flows: every way a pilot makes, changes, keeps and flies a course

The map the path walker (`tools/bench/src/explore-paths.ts`) walks by. Read from the code of release 79a57eff. Main file:
`apps/fly/src/app/builtin/course.ts` (named `course.ts` below); names of functions, not line numbers, unless a line is the point.

## 1. The states of the page and what each accepts

How to read a state from outside: `window.__gsfpv` (hook), and the page itself.

| State | How it is seen | Keys that act | Buttons that act |
|---|---|---|---|
| loading | `status` is not `ready` | Escape | cancel, fly now, retry |
| flying | `status` ready, no window, no pause | all of the key table (`packages/prefs/src/keymap.ts`), W A S D, arrows, Space, mouse look after a click into the scene (pointer lock) | the top row |
| paused | `.panel` with `[data-action="pause.course"]` and the like | Escape or P closes; the caps shown on its items | every menu item; `menu-more` opens the second part |
| generate dialog | `[data-testid=gen-dialog]` | Escape cancels, Enter builds, digits in the two distance fields | level, Here / Whole scan / Add, distances, Reset, Cancel, main button |
| making | `course.progress` is a text; box `[data-testid=gen-progress]` | Escape cancels; another Shift+G says how far it is | `gen-progress-cancel` |
| no-room box | `[data-testid=gen-noroom]` | the flight keys go on | close, cross, the main button (whole scan, other size, or the level's own distances) |
| editor, editing | `course.editor.open`, `course.editor.flying` false | the editor's own table (section 3); every other routed key is answered by one line; Space arms | the top bar, the bar at the gate, the window; the page's top row stays |
| editor, flying | `course.editor.flying` true | the flight keys | Back to editing |
| editor question | `.life-ask-back` | Escape = cross | yes, no, cross; the exit question: save, leave, close |
| report form | `.panel.feedback` | Escape closes; text goes into the focused field | four kinds, send, cross |
| other windows | `.panel`, `.screen.*` (settings, share, scenes, drones, controls, course list) | Escape closes | their own |
| crash | `crash.active` | R, Y, Enter, and the always-keys | the crash window |

Rules that decide who gets a key:

- `app/keys.ts` `KeyRouter.route`: a block (the editor in its edit mode, the Controls screen) stops every routed key; in a
  text field only Escape is routed.
- `devices/keyboard.ts`: the flying keys are left alone in a text field (`typing`), while any window of `DIALOGS` is up
  (`.panel`, `.screen.radio`, `.screen.drones`, `.screen.scenes`) and in the editor's edit mode (`EDIT_MODE`).
- `course/editor/view-mouse.ts`: the edit camera has its OWN keydown listener for W A S D Q E F; it asks only
  `panel.typing(target)`, that is the fields of the editor's window, not those of another window over the editor.
- `course/editor/keys.ts` `keyRoute`: the editor's own listener; `overlay` (a question, a menu) makes it wait.
- `course.ts`, capture listener: Escape while a press is held cancels the making before anything else sees the key.
- `openFeedback` puts the focus on the first kind button, not in the text field: the pilot must click the field first.

## 2. The flows

### 2.1 Generate

| Entry | What happens |
|---|---|
| Shift+G, Ctrl+Shift+G (flying) | `openGenerateDialog('flight')`: the place is read at the press (`CoursePress.press`), the flight pauses (reason `panel`), the dialog opens on Here |
| P, then Generate a course | the same with `from: 'menu'`; the menu closes first |
| P, the level switch | `buildAtLevel`: no dialog, builds at once at the paused place; asks one line first when a lap time stands |
| editor, Course menu, Generate | question when there are unsaved changes, then the dialog with `from: 'editor'`; the editor reopens on the new course |
| Shift+B with no course | `openEdit` plan `generate`: makes a course at the drone, then opens the editor on it |
| no-room box, main button | builds again: whole scan, another scene size, or the level's own distances |

Dialog choices: level (`course.level`: beginner, medium, pro), where (Here, whole scan, Add here when a course is shown),
distances from and to (`course.gaps`, whole metres; empty = the level's own: beginner 12-49, medium 6-46, pro 3-40).
There is NO field for the number of gates in this release.

Then `generate`: the scene has no walls yet: `wallsFirst` builds them and comes back to `generate`; the splat map is read once
a scene; the worker (`course/worker.ts`) lays the course. Lines, in order: building the scan's walls; finding the best scanned
part; finding the free space; placing the gates; placing the gates again, try k; back to finding the free space for each new
try. The page ends the worker after `GENERATE_LIMIT_MS` 150 s; the planner's own budget is 120 s. Ends:

- a course: `setTrack(..., 'generated')`, the address gets `course=g3...`, the start line says how many gates;
- `gapsNone` box (no course with these distances), `notHere` box, `noRoom` box, `addNone` line, or `course.failed`;
- `cancelled` (Escape, Cancel).

Add here (`keep`): the shown course stays and the new gates join it; one course, one id, both parts in the link.

### 2.2 Edit (Shift+B, P then Edit, `edit=1` in a link)

- Shift+B waits with a line when a course is on its way (list, link, default course) and makes one when there is none.
- Opening an armed flight puts the drone back at the start and drops the arm. The pointer lock is not held in the editor.
- Mouse: a click takes a gate; the handles move, turn and size it (left button, snap 0.1 m, 15 degrees); the right button
  looks round; the wheel moves; with Add armed a click puts the chosen piece.
- Keys: arrows (0.1 m steps, Shift 1 m), PageUp / PageDown, [ and ], 1-4 shape, + and -, Insert or I, Delete or Backspace,
  comma and period (order), Tab, Ctrl+Z, Ctrl+Y, Ctrl+S or Enter (save), Space (fly), F6 (the keyboard's way into the editor's window), Escape (leave), W A S D Q E F (camera).
- Top bar `[data-top=...]`: add, undo, redo, fly, save, course, exit. Bar at the gate `[data-bar=...]`: prev, ring, square,
  dive, cube, duplicate, delete, next. Course menu `[data-item=...]`: new, clear, generate, overview, courses, keys, and
  the versions item of `parts/keep.ts`. Add list `[data-add=...]`.
- The start / finish is not a thing of its own on screen: it is gate 1 (or the last gate) with a banner. The track's field
  `start` is a pose kept beside the gates; `courseStartPose` (packages/tracks route.ts) computes the drone's start a short
  straight before gate 1 from the GATES.
- Every edit asks the check worker (`check-worker.ts`); problems are painted, a save asks about them.
- Delete of the last gate leaves an empty course and arms Add.

### 2.3 Fly

| From | What puts the drone at the start |
|---|---|
| a course laid while flying | `draw()` calls `session.placeAtStart(courseStartPose(...))`: the pose becomes the spawn (key R goes there) |
| editor, Fly | `testFlight` arms the keyboard; `editFrame` goes `to-fly`. `showEd` (every edit) does NOT call `placeAtStart`: the drone starts from the spawn that stood when the editor opened |
| editor, Exit, then fly | `closeEdit` makes a `CourseRun` of `edSource` and calls `draw()`, so the start is computed anew |
| hidden course (Shift+T) | `startWithoutCourse`: the pilot's own start or the scan's |
| after a change of the scene size | `proveAgain`: the course is checked again and laid again |

### 2.4 Save, load, share, adopt

| Flow | Steps | Where it goes |
|---|---|---|
| save a generated course | P, Save | POST `/api/tracks` |
| save mine | editor, Save or Ctrl+S or Enter; a pilot name is needed; warnings ask once | POST `/api/tracks` or `/api/tracks/<id>/versions` with the edit token |
| save for everyone | editor window | the same as P, Save; only an unchanged generated course |
| load | P, Load (the best of the list); P, Courses (the list); editor, Courses | GET `/api/tracks/<id>/v<n>`, then the check on this scene's walls |
| on or off | Shift+T, the Course button of the top row | shows the course; with none laid flies the saved one; a press before the list is in is kept (`kept-press.ts`) |
| default course | the catalogue's `defaultCourse`, laid by itself on open unless switched off or a link names a course | |
| share | L or the top row; a hand-built or changed course goes into the share record | POST `/api/share`; link `course=<id>.v<n>`, `g3.<seed>...` or `s.<share id>`, with `tf=` the placement |
| rooms | key 9; a race proposal names a course (`rooms/race.ts courseFor`); each page calls `hook.adopt` | the room service |

## 3. Where a course lives and in which space

| Place | What | Space of the poses |
|---|---|---|
| page, `run.track` / `ed.course` | the course flown / edited | SCAN frame (the file's own coordinates) with `transform` beside it |
| page, `run.gates`, `hook.gatePoses()`, `editor.pose`, the drone, `session.spawn` | what is drawn and flown | FLOWN frame: `flown = t + s * scan` with the session's transform |
| editor, a drag | `dragTo` gets a FLOWN pose and writes a SCAN one | crossing |
| editor, Add | the ray and the place are FLOWN, the gate is SCAN | crossing |
| generator worker | reads the walls and `transform`, answers a track in the SCAN frame | crossing |
| request anchor, `course=` link | the anchor in whole FLOWN metres | crossing at another scene size |
| server, `/api/tracks` | the track file | SCAN frame |
| share record | the track and the placement `tf` | SCAN frame |
| this browser | `gsfpv.course.drafts.v1.<scene>` (10 drafts a scene, 3 scenes), `gsfpv.course.best`, `.offered`, `.off`, `.votes`, `.voter`, `.tokens`; settings `course.level`, `course.gaps`, `course.spread` | drafts: SCAN frame |

Each crossing is a place for a fault at a scale far from 1 (d752c7bd: s 2.297): a value used in the wrong frame is wrong by a
factor and an offset, not by a little.

## 4. The invariants (checked after every step)

| Id | Rule | Measured by | Limit |
|---|---|---|---|
| I1 | no page error, no console error | `pageerror`, `console` of type error (a blocked request of the walker itself does not count) | 0 |
| I2 | progress ends and does not go round | `course.progress` sampled each 250 ms: time from first to null; the steps' names without numbers | 30 s; the same step entered 3 times |
| I3 | a press does something | a key or button of the table in `src/explore/answers.ts` by its own effect; any other only by what COMES (a line, a control, a state) and did not come in an equal wait without a press; what cannot be judged is counted as `notJudged`, never a pass | 5 s |
| I4 | generate ends with a course | gates over 0 and a new seed; else the box's text is recorded as `refused`, or `no course`; a box that builds elsewhere at one press ('Fly there and build', 'Make the scene x2 and build') is no fault | with I2 |
| I5 | the start is right | drone to gate 1 on the first flown frames after fly; heading against the way to gate 1 and gate 1's own axis; inside the walls' bounds plus 20 m | see below |
| I6 | typing types | the field's value equals what was typed; the drone's pose, the edit camera and the page's windows did not change | 0.05 m |
| I7 | Escape and Exit close | the window is gone and, after the last one, the flight goes on | 2 s |
| I8 | the course is the same course | gate count and SCAN-frame poses after save, load, link or adopt against the ones before | 1 cm |
| I9 | no long frame | the longest gap between animation frames in a step that is not a scene load or a making | 100 ms |
| I10 | a reload keeps what was saved | saved courses listed, settings, the course named by the address | equal |

I5, the numbers: the product's own rule puts the drone a level's straight BEFORE gate 1 (`startPose`: beginner 6 m, medium
3 m, pro and any tight place shorter, for the 5-inch craft), not in it, so '2 m from the start gate' would fail a right
beginner start. The walker takes the expected start from the gates on screen: the drone must be within 2 m of the line
through gate 1 along its axis, no farther from gate 1 than 8 m (6 m and the 2 m), and look at gate 1 within 30 degrees. A start
1.5 km away fails by any of them. The walker flies the default 5-inch craft only (a larger craft has a longer straight).

I9 on a shared PC: another lane's load makes long frames too. A frame fault counts only when 3 replays show it.
