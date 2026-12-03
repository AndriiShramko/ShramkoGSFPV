# fix-mouse2 (train 5, car 12)

Lane question: the live check fix-sonic-mouse failed once in five runs on its reference row 'game' (the ordinary game scheme
on scene 39e63ce9). Is the PAGE or the CHECK wrong? Base: origin/main 62e07d7dbca9fa54ab6df74374a4bd63b43fe64c (release 62e07d7d).

## Status

- [ ] S1 Q1 and Q2: the two tables and the decision (no repair)
  - [x] probe records the page's state with every trail sample (readState; FSM_REPEAT, FSM_WALLS=off switches)
  - [x] local release build of the base (dist, walls copied), render off
  - [ ] Q1: 30 runs of the row game
  - [ ] Q2: 30 runs in open air
  - [ ] the decision
- [ ] S2 repair of the probe by the decision rule, negative control 3 of 3, 20 of 20 local, 5 live runs
- [ ] S3 gates, dist removed, tree clean, For the lead

## Facts from the five live runs (ship-car9/live .. ship-car11/live-r3, row game)

- 4 PASS, 1 FAIL (ship-car11/live): heading before -125.2 (aim -107.2), 12 of 12 samples exactly -125.2, armed true,
  crashed false in every sample (code A). The state letter shows: not crashed and armed, yet the heading never moved.
- The passing trails swing wide: one reaches -16 and -24 (aim after the move -77.2) before settling.

## Q1: the state in which the heading stands

(to fill)

## Q2: the overshoot in open air

(to fill)

## Claims

(to fill)

## Not verified

- No person, no phone and no real mouse in a visible window took part: the mouse moves are page-made events under a real headless pointer lock.

## For the lead

(to fill)

## Cost notes

- S1 (so far): the page exposes no wall distance; the probe records position, speed, ground height, counters, pause and cards instead.
