# Lane p-goggles (train 5, car 12): DJI Goggles 3 in "Look for my DJI controller"

Reports R-20261202-0001 and R-20261202-0002 (one device, two scenes, release 93e3576a): goggles Goggles3-<serial>, USB 2CA3:0020, interfaces 02.02.01 0A.00.00 FF.42.01, were told "This is the drone itself" and offered "Send this list".

## Status

Base: origin/main 62e07d7dbca9fa54ab6df74374a4bd63b43fe64c (branch p-goggles).

- [x] S1 the verdict 'goggles' (usb-look.ts), the four locale files, the block (usb-look-block.ts + .css), the rc_bridge.py comment, unit tests (app-usb-look-goggles.test.ts); both usb-look test files pass (19 tests); commit 354c6816; negative control on origin/main: NEG OK (5 of the new file's tests fail there, among them the first verdict test and the last block test)
- [x] S2 the look: seam found (a fake navigator.usb handed in by an init script, as mouse-free-probe.mjs does; no switch in the page), new probe tools/bench/scripts/p-goggles-look.mjs, 72 of 72 checks PASS (en, es, pl, ru x 1366x768, 844x390), two pictures looked at; verdict wording corrected (below); gates run once at the end of S2 (result under Claims 6)

Difference from the prompt: the strings test of app-usb-look.test.ts lists every key of locales/fly/usb exactly, so its list of keys got the 3 new keys and the verdict 'goggles' (the only edit to that file; no test was weakened).

S2 finding and fix: the verdict text told the pilot to press "Look for my DJI controller" again, but after a look the Controls screen's main button reads "Connect my controller" again (radio.ts connectAny sets connectStep back to 'hid'). The text now names "Connect my controller" (es "Conectar mi mando", pl "Podlacz moj kontroler", ru "Podklyuchit moj pult", as the locale files spell them); the test follows (it compares with usb.connect.go).

Pictures (U:/Temp/gsfpv-train4/shots/p-goggles-en-1366x768.png and p-goggles-en-844x390.png, taken before the wording fix, which changed 3 words of one sentence): a person sees "Goggles3-1234567 offers:", its two parts, the goggles sentence, then "To see the simulator inside the goggles there is a free tool:" with the Shramko Goggles Link button beside it, and under it the small underlined report link; the text is whole, nothing lies over another thing (at the very bottom the probe's own "TEST MODE ?render=off" label sits beside the small link, a label that exists only in the test mode).

## What the owner does

1. With DJI Goggles 3 plugged into the PC by USB: open the simulator, Controls screen, press "Connect my controller", then "Look for my DJI controller", and choose the goggles (Goggles3-...) in Chrome's list.
2. He reads below: "These are DJI goggles. Goggles do not send the sticks to a computer. To fly, plug the controller itself in with a data cable and switch it on, then press "Connect my controller" again."
3. Under it: "To see the simulator inside the goggles there is a free tool:" and a button "Shramko Goggles Link" (opens the goggles page in a new tab); at the end a small link "I think my goggles should work as a controller: send this list". No big "Send this list" button.

## Claims

1. DJI goggles (vendor 2CA3, product name starting "Goggles", any case, any product id) get the verdict 'goggles'; 2CA3:0020 with another name stays 'drone'; the RC 2 stays 'rc2' with route rc2usb. Proof: `npx vitest run tools/bench/test/app-usb-look.test.ts tools/bench/test/app-usb-look-goggles.test.ts`; last result 19 passed.
2. The block for 'goggles' shows the verdict text, a link to /<lang>/dji-goggles/ (new tab, noopener), a small report link, and no main "Send this list". Same proof as 1.
3. The texts exist in en, es, pl, ru with the same keys (the strings test of app-usb-look.test.ts lists them). Same proof as 1.
4. In a real page (Vite dev server, ?render=off, fake navigator.usb with the pilot's record) at 1366x768 and 844x390 in all four languages: verdict text whole, link and small link at least 44 px high, nothing past the right edge, no overlap, no page error. Proof: `node tools/bench/scripts/p-goggles-look.mjs <base> <out.json> --langs en,es,pl,ru` with a dev server (`npx vite --port 7980` in apps/fly); last result 72 of 72 PASS.
5. Negative control of the unit tests on origin/main: NEG OK (S1, command in the S1 line). The probe has no control of its own on the old code: on the old code the verdict is 'drone' and its first check fails by construction; not run (the unit control covers it).
6. Gates (typecheck, vitest, architecture, i18n, b18, leaks) pass; the line "Gates" below has the command and result.

Gates: `python -X utf8 gates.py --only typecheck,vitest,architecture,i18n,b18,leaks` on commit a191f9ea: all six PASS, rc 0 (typecheck 53 s, vitest 143 s, b18 PASS).

## Not verified

- No person, phone or real DJI Goggles 3 took part; the goggles' record is the one in the two reports, typed into a fake navigator.usb.
- Chrome's own USB chooser cannot be driven by a headless check: the pilot's pick of the goggles in that list is not exercised, only what the page does with the chosen device.
- Whether the goggles carry the remote's sticks at all is not known and is not this lane's subject.
- The link target /<lang>/dji-goggles/ exists in apps/site (GOGGLES_PAGE); the probe checks the address only, the page was not opened (the dev server has no site).

## For the lead

- What a pilot with goggles reads now (English): "These are DJI goggles. Goggles do not send the sticks to a computer. To fly, plug the controller itself in with a data cable and switch it on, then press "Connect my controller" again." then "To see the simulator inside the goggles there is a free tool:" [Shramko Goggles Link], and a small link "I think my goggles should work as a controller: send this list".
- Files: apps/fly/src/devices/usb-look.ts, apps/fly/src/ui/usb-look-block.ts and .css (new), packages/i18n/locales/fly/usb/{en,es,pl,ru}.json, tools/rc-bridge/rc_bridge.py (one comment), tools/bench/test/app-usb-look.test.ts (3 keys + 'goggles' in the exact key list), tools/bench/test/app-usb-look-goggles.test.ts (new), tools/bench/scripts/p-goggles-look.mjs (new probe), this file. Nothing outside the owned list but the new probe and the .css beside the block.
- deploy: the page only. (rc_bridge.py changed in a comment only: no helper release needed.)
- No live check for this lane beyond the unit tests: the browser's own USB chooser cannot be driven by a headless check.
- Answer for the two reports: "Thank you. Those were DJI Goggles, not a controller, and the page wrongly called them the drone. It now says they are goggles, that goggles do not send the sticks, to fly use the controller itself, and to see the simulator inside the goggles use Shramko Goggles Link."
- Not verified: no real goggles took part.

## Cost notes

- S1: the most replies went to reading the block and its test seam; a note of the fake DOM helper's API would make it cheaper.
- Review: the most turns went to neg_control.py (the test command must be one quoted string on Windows, else WinError 2); a note of that in its usage line would make it cheaper.
- S2: the most replies went to finding how to show the block without USB; the init-script seam in mouse-free-probe.mjs is the one to reuse (a Vite dev server with ?render=off needs no build and no GPU lock). A one-line pointer to it in docs/agent-map.md would make it cheaper.

## Review

Verdict: SHIP (independent check, 2026-12-03; full notes in U:/Temp/gsfpv-train4/reviews/p-goggles.md).

- Diff read hunk by hunk against base 62e07d7d: the RC 2 files (dji-rc2-*.ts, dji-duml.ts) unchanged; rc_bridge.py changed in one comment; routeOf and helperOffered untouched ('goggles' routes to 'report', no helper).
- The goggles link /<lang>/dji-goggles/ is a site route (apps/site/src/app/[locale]/dji-goggles), new tab, rel noopener, the same pattern as the privacy and sound links.
- Own records (tools/bench/test/app-usb-look-goggles-review.test.ts): "GOGGLES3-ABC" goggles; "Goggles 2" under 0x0031 goggles; "My Goggles Case" of vendor 0x1209 'none' with the main report button; a missing or blank name does not throw and is not goggles. NEG OK on the base. The three usb-look test files: 23 passed.
- Words (en, ru) read once as a new pilot: clear in one reading; not rewritten.
- DOUBT (does not hold): the real product names of other DJI goggles (Goggles 2, Integra, N3) are not known; a name such as "DJI Goggles 2" would not match /^goggles/i and would get 'none' (with the report), not 'goggles'.
- Gates typecheck, vitest, i18n, b18: all PASS after the review test.
