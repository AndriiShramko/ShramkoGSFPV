# Lane p-goggles (train 5, car 12): DJI Goggles 3 in "Look for my DJI controller"

Reports R-20261202-0001 and R-20261202-0002 (one device, two scenes, release 93e3576a): goggles Goggles3-<serial>, USB 2CA3:0020, interfaces 02.02.01 0A.00.00 FF.42.01, were told "This is the drone itself" and offered "Send this list".

## Status

Base: origin/main 62e07d7dbca9fa54ab6df74374a4bd63b43fe64c (branch p-goggles).

- [x] S1 the verdict 'goggles' (usb-look.ts), the four locale files, the block (usb-look-block.ts + .css), the rc_bridge.py comment, unit tests (app-usb-look-goggles.test.ts); both usb-look test files pass (19 tests); commit 354c6816; negative control on origin/main: NEG OK (5 of the new file's tests fail there, among them the first verdict test and the last block test)
- [ ] S2 the look (does a seam exist for the block without real USB?), gates, What the owner does, For the lead

Difference from the prompt: the strings test of app-usb-look.test.ts lists every key of locales/fly/usb exactly, so its list of keys got the 3 new keys and the verdict 'goggles' (the only edit to that file; no test was weakened).

## What the owner does

(S2)

## Claims

(S2)

## Not verified

(S2)

## For the lead

(S2)

## Cost notes

- S1: the most replies went to reading the block and its test seam; a note of the fake DOM helper's API would make it cheaper.
