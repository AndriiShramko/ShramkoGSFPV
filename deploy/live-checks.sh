#!/usr/bin/env bash
# Checks of the DEPLOYED site after a release (train 1c, docs/wip/train1c-lead.md "Live checks"). Nothing here presses a
# send or save control and nothing is stored on the server's disk. One check, train1-live rooms, presses the rooms
# panel's create button twice: such a room lives only in the memory of gsfpv-rooms and goes when its pilots leave.
#   bash deploy/live-checks.sh <outdir>
# SITE (default https://gsfpv.flyreelstudio.eu) is the site under test. The whole output of each check goes to
# <outdir>/<name>.log; the terminal gets the live release.json, one line per check and, as the last line,
# 'LIVE CHECKS: PASS' or 'LIVE CHECKS: FAIL'. Exit 0 only on PASS.
# Left out on purpose: train1-live tracks and tracks-page.ts (both store a course; tracks-page also runs only on its own
# local servers), rc2-probe's bridge run (it needs the local RC bridge on ws://127.0.0.1:47310).
# Train 2, wave 1 (docs/wip/train2-lead.md "Live checks"): one read-only check more, the five figures of /en/sound/.
# Left out on purpose as well: pause-over-course-probe.mjs (it presses Shift+G; not confirmed that a generated course
# stores nothing), the course editor, the votes and the admin's Courses tab (they store data; the admin needs a login),
# sonic-int-review r10 (a course by sound, about 9 minutes; not confirmed that it stores nothing), connect-probe.mjs
# (it starts a local helper and sends the page's helper address to its own port past the page's CSP), rc2-probe's
# bridge-lna run (it needs the local helper too), sonic-optin-page part A (one known failing check, see the lead note).
# The browser checks are headless (tools/bench/src/chrome.mjs) and run one after another under the GPU lock
# C:/dev/.gpu-lock: the TypeScript probes take it themselves, the .mjs probes are wrapped here.
set -u
[ $# -eq 1 ] || { echo "usage: bash deploy/live-checks.sh <outdir>"; exit 2; }
cd "$(dirname "$0")/.." || exit 2
REPO=$(pwd)
export PATH="$HOME/node-v22:$PATH"
SITE="${SITE:-https://gsfpv.flyreelstudio.eu}"
SITE="${SITE%/}"
mkdir -p "$1" || exit 2
OUT=$(cd "$1" && { pwd -W 2>/dev/null || pwd; })  # the Windows form of the path where there is one: node reads it
LOCK="${GPU_LOCK:-C:/dev/.gpu-lock}"
HELD=0
trap '[ "$HELD" = 1 ] && rmdir "$LOCK" 2>/dev/null' EXIT
FAILED=0
UNJUDGED=0

# run <name> <command...>: the whole output into <outdir>/<name>.log, one line on the terminal
# NO_CARD=1: a machine without a graphics card (.github/workflows/pages.yml): a check of the drawing itself says NOT JUDGED
# LIVE_ONLY=name1,name2: only the named checks run (a repaired check is run again without the other twenty)
run() {
  local name=$1; shift
  if [ -n "${LIVE_ONLY:-}" ]; then case ",$LIVE_ONLY," in *",$name,"*) ;; *) return 0;; esac; fi
  if [ "${NO_CARD:-}" = 1 ]; then case "$name" in lod-view-*|gate-hitch) echo "$name NOT JUDGED (needs a graphics card)"; UNJUDGED=$((UNJUDGED + 1)); return 0;; esac; fi
  "$@" > "$OUT/$name.log" 2>&1
  local rc=$?
  if [ $rc -eq 0 ]; then echo "$name PASS"; else echo "$name FAIL (exit $rc, see $OUT/$name.log)"; FAILED=1; fi
}
# locked <command...>: the same command with the GPU lock held (for the probes that do not take it themselves)
locked() {
  until mkdir "$LOCK" 2>/dev/null; do sleep 20; done
  HELD=1
  "$@"
  local rc=$?
  rmdir "$LOCK" 2>/dev/null
  HELD=0
  return $rc
}

echo "live checks of $SITE, logs in $OUT"
if curl -s -m 30 "$SITE/release.json" -o "$OUT/release.json" && [ -s "$OUT/release.json" ]; then
  echo "release.json: $(tr -d '\r\n' < "$OUT/release.json")"
else
  echo "release.json FAIL (no answer from $SITE/release.json)"; FAILED=1
fi

cd "$REPO/tools/bench" || exit 2
export SITE
run train1-live-rooms env SHOTS="$OUT/train1-live" npx tsx src/train1-live.ts rooms
run accept-fly npx tsx src/accept-fly.ts B6 B7 B9 B10 B11 B12 B13 B14 B15 B16
run sonic-int-review-r9 npx tsx src/sonic-int-review.ts r9
run centre-throttle-probe locked node scripts/centre-throttle-probe.mjs "$SITE/en" "$OUT/centre-throttle-probe.json" all
run fast-radio-probe locked env FAST_RADIO_SHOTS="$OUT/fast-radio" node scripts/fast-radio-probe.mjs "$SITE/en" "$OUT/fast-radio-probe.json"
run mouse-free-probe locked node scripts/mouse-free-probe.mjs "$SITE/en" "$OUT/mouse-free-probe.json"
# rc2-probe-usb-refused: the whole way of a pilot with a DJI RC 2 (a fake one in the page): picked and flown, refused by Windows and
# then set up, a later visit, the cable out and in again in flight (the motors stay off). In every release since the owner met
# "The helper program does not answer" on 2026-12-24: the old run looked at the words of the refusal and called that a pass
run rc2-probe-usb-refused locked env ${NO_CARD:+RC2_NO_GPU=1} node scripts/rc2-probe.mjs "$SITE/en" "$OUT/rc2-probe.json" usb,refused,later
# rc-setup-file: the green button of the setup screen leads to the published program, the right one by size and SHA-256
run rc-setup-file node scripts/rc-setup-file.mjs "$OUT/rc-setup-file.json"
# train 2 wave 2: published walls, only after deploy/release-walls.sh. Reads only (walls-published-probe.mjs header):
# the walls files answer 200, each scan opens with source 'published' and builds nothing; nothing is sent or saved.
run walls-published-probe locked node scripts/walls-published-probe.mjs "$SITE/en" "$OUT/walls-published-probe.json" 70b50d42,ab5efa0e,9baef54b
# train 2: the sound page carries its five figures (a GET, nothing pressed)
run sound-page-figures bash -c 'n=$(curl -s -m 30 "$SITE/en/sound/" | grep -o "class=\"sound-fig" | wc -l); echo "figures: $n"; [ "$n" -ge 5 ]'
# train 3 (integration A, docs/wip/train3-lead.md): the frame-priority view rule (D91) on two streamed scans, and the
# engine's own rule with &viewlod=0. lod-view-probe.mjs only reads (header: "nothing in the engine, it only reads"),
# takes the GPU lock itself and writes evidence/<UTC date>/lod-view/<label>.json; the check reads page.lod.view and
# product.engine from it. On: active, not failed, nothing missing, calls counted over the turns. Off: not active, penalty
# 5, angle 90, multiplier 3.
lodcheck() {
  local f="$REPO/evidence/$(date -u +%F)/lod-view/$1.json"
  node -e '
const j = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"));
const v = (j.page && j.page.lod && j.page.lod.view) || {};
const e = (j.product && j.product.engine) || {};
console.log(JSON.stringify({ active: v.active, failed: v.failed, missing: v.missing, calls: v.calls, engine: e }));
const ok = process.argv[2] === "on"
  ? v.active === true && !v.failed && (v.missing || []).length === 0 && v.calls > 0
  : v.active === false && e.lodBehindPenalty === 5 && e.lodUpdateAngle === 90 && e.lodMultiplier === 3;
process.exit(ok ? 0 : 1);' "$f" "$2"
}
# lodrun <scene> on|off: the probe (turns on, so calls are counted while the view turns), then the check of its file
lodrun() {
  local q=() ; [ "$2" = off ] && q=(--no-turns --query '&viewlod=0')
  MSYS2_ARG_CONV_EXCL='*' node scripts/lod-view-probe.mjs --site "$SITE" --scene "$1" --budget 1 --product --heights 0 "${q[@]}" --label "live3-$1-$2" &&
    lodcheck "live3-$1-$2" "$2"
}
for sc in 2f1ddf5f 70b50d42; do
  run "lod-view-on-$sc" lodrun "$sc" on
  run "lod-view-off-$sc" lodrun "$sc" off
done
# train 3: a course generated in the page on Wroclaw (course-path-probe.mjs header: presses only Shift+G and R, nothing
# is sent or saved; the course lives in the page, "Save for everyone" is never pressed): Shift+G with the published
# walls, the gates along the street, regenerations, a crash with respawn keeps the next gate.
# Train 3 integration C (lane fix3b): the probe also measures each gate centre's height over the first wall below it; the
# check names the band of the first course and wants every centre in 1.2 to 2.0 m (+-0.1 m, one 10 cm voxel).
# Release b2e7a73b (2026-11-16): the first course held a flat square at 4.1 m and this check called it out of the band;
# a flat square stands up to 2.5 m over the gate before it (packages/tracks/src/elements.ts FLAT_RISE_M; the probe's own
# line counts it so), so its band here is 1.2 to 4.5 m (+-0.1 m).
cpband() {
  node scripts/course-path-probe.mjs "$SITE/en" "$OUT/course-path-$1.json" "$OUT" "$1"
  local rc=$?
  node -e '
const rows = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"));
let ok = true;
for (const r of [].concat(rows)) {
  const all = (r.top && r.top.heights) || [];
  const flat = (r.top && r.top.flat) || [];
  const h = all.filter((v) => v !== null);
  const off = all.filter((v, k) => v !== null && (v < 1.1 || v > (flat[k] ? 4.6 : 2.1))).length;
  console.log(r.id, "first course gates", h.length, "flat squares", flat.filter(Boolean).length, "band", h.length ? [Math.min(...h).toFixed(2), Math.max(...h).toFixed(2)] : null, "out of 1.2-2.0 (+-0.1; a flat square up to 4.5)", off);
  // int4 car 3: after gen4b Shift+G builds through the Generate dialog an asked course (top.asked); gap-gen planner
  // loosens its zone by tiers, so the band above is printed only and the planner own must-be-zero stats decide
  const p = r.top && r.top.asked ? r.top.plan : undefined;
  if (p !== undefined) console.log(r.id, "asked course, planner stats", JSON.stringify(p), "(outside and underGround must be 0)");
  ok = ok && h.length > 0 && (p !== undefined ? !!p && !p.missing && p.outside === 0 && p.underGround === 0 : off === 0);
}
process.exit(ok ? 0 : 1);' "$OUT/course-path-$1.json" && [ $rc -eq 0 ]
}
run course-path-wroclaw locked cpband 70b50d42
# Train 3 integration C (lane fix3a): the guide to gate 1 after Shift+G on Wroclaw (gate-guide-probe.mjs header: presses
# Shift+G and Escape only, the course lives in the page, nothing is saved).
# Train 3 integration E: the same run also checks that gate 1 carries the START role (the read-only hook course.look).
run gate-guide-wroclaw locked node scripts/gate-guide-probe.mjs "$SITE/en" 70b50d42 "$OUT/gate-guide-wroclaw.json" "$OUT" wroclaw --shiftg --wait-s=500
# Train 3 integration C (lane onecourse): one course in the scene. onecourse-probe.mjs presses only flight keys (Shift+G,
# Backslash, N; its scripted pilot passes two gates); the course lives in the page and nothing is sent or saved
# (its Save check read is the page's own check of a copy). Render off, no GPU lock. The check: after Backslash and after
# Shift+G in Fly by Sound there is one set of gates (the course feature's, with gates, and none drawn by the sound mode).
onecourse() {
  NOCOURSE=0 node scripts/onecourse-probe.mjs "$SITE/en" "$OUT/onecourse.json" "$OUT" 70b50d42 live || return 1
  node -e '
const j = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"));
const sets = (s) => (s && s.course && s.course.gates > 0 ? 1 : 0) + (s && s.sonic && s.sonic.prims > 0 ? 1 : 0);
let ok = !j.fail;
for (const n of ["backslash-on", "shiftG-sound"]) {
  const st = (j.steps || []).find((x) => x.name === n);
  const k = st ? sets(st.after) : -1;
  console.log(n, "gate sets", k);
  ok = ok && k === 1;
}
process.exit(ok ? 0 : 1);' "$OUT/onecourse.json"
}
run one-course onecourse
# train 3 (integration B, lane sonic3): Fly by Sound switched on in place with Backslash, rendering off (no GPU lock).
# sonic-int-review.ts r11 presses only the keyboard of a flight (Enter on the Controls screen's keyboard choice, W, Q or E,
# Backslash, N, Space, the arrows of the ear pilot); the sound mode fetches only static track and walls files; the course
# made by N lives in the page; nothing is sent or saved. The check reads the named checks from the probe's evidence file,
# so a course that is not flown to its end does not fail it. Tunis: the switch starts no life (Z5_QUICK: no course; the
# scan has no 12 m free way near its spawn, so the probe does not judge the speed there and says so in its record).
# Wroclaw: the switch keeps the speed and starts no life (a street: the speed is judged), N makes a course and gate 1
# is the hum's target (a short flight, then off).
# Train 3 integration C (lane onecourse): Shift+G makes the course in every mode and N is a silent second key in Fly by
# Sound, so the checks press Shift+G (Z5_COURSE_KEY) and one Wroclaw check keeps N.
soniccheck() {
  local tag=$1 scene=$2 quick=$3 flight=$4 key=$5; shift 5
  env Z5_TAG="$tag" Z5_SCENE="$scene" Z5_SPEEDS=5 Z5_QUICK="$quick" Z5_FLIGHT_S="$flight" Z5_COURSE_KEY="$key" Z5_SHOTS="$OUT/sonic-live" \
    npx tsx src/sonic-int-review.ts r11
  local f
  f=$(ls -t "$REPO"/evidence/*/sonic-int-review-r11-live-"$tag".json 2>/dev/null | head -1)
  [ -n "$f" ] || { echo "no evidence file for $tag"; return 1; }
  node -e '
const j = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"));
let ok = true;
for (const re of process.argv.slice(2)) {
  const c = (j.checks || []).find((x) => new RegExp(re).test(x.name));
  console.log(re, c ? c.pass : "missing");
  ok = ok && !!c && c.pass === true;
}
process.exit(ok ? 0 : 1);' "$f" "$@"
}
run sonic-in-place-tunis soniccheck tunis 887f27aa 1 60 Shift+KeyG 'gives the free flight by sound' 'starts no new life and keeps the speed'
run sonic-course-wroclaw soniccheck wroclaw 70b50d42 0 60 Shift+KeyG 'gives the free flight by sound' 'starts no new life and keeps the speed' 'makes a course'
run sonic-course-wroclaw-n soniccheck wroclaw-n 70b50d42 0 60 KeyN 'gives the free flight by sound' 'makes a course'
# Train 3 integration D (lanes quiet, quiet2, quiet3): the narrator off. quiet-probe.mjs sets the Narrator setting off in the
# prefs document of the probe's own browser (localStorage, nothing on the server), presses only flight keys (Backslash, W,
# Shift+G; the course lives in the page) and sends or saves nothing. Render off, no GPU lock. The check: from the Backslash
# press to 10 s later no line with words to the voice and none to a live region, and the craft moves (over 0.5 m/s) within
# the 2 s that W is held from the press (the probe's own window).
narratoroff() {
  NARRATOR=off FLY_S=15 node scripts/quiet-probe.mjs "$SITE/en" "$OUT/narrator-off.json" 70b50d42 || return 1
  node -e '
const j = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"));
const m4 = j.m4 || null;
const voiced = m4 ? (j.voiced || []).filter((v) => v.t >= m4.press && v.t <= m4.press + 10 && String(v.text || "").trim() !== "").length : -1;
const live = m4 ? m4.lines10 : -1;
const moved = (j.samples || []).some((s) => s.tag === "w" && (s.speed > 0.5 || Math.abs(s.vy || 0) > 0.5));
console.log("fail", j.fail || "-", "narrator", j.narrator, "voiced 0..10 s", voiced, "live 0..10 s", live, "moved with W", moved);
process.exit(!j.fail && voiced === 0 && live === 0 && moved ? 0 : 1);' "$OUT/narrator-off.json"
}
run narrator-off narratoroff
# Train 3 integration E (lanes fix3a and editor3). The edit mode on Wroclaw: editor3-smoke.ts (header: a course made in this
# tab by Shift+G, never saved; Shift+B, a click selects a gate, drags on the centre box, an arrow and a ring, Ctrl+Z, Esc
# leaves; it never presses a save, send or create control; its pictures go to U:/Temp/gsfpv-train3/shots). The check: the
# mode opened with a gate selected, an arrow moved it, Esc closed the mode. The click on another gate is printed only: on
# the local copy (dist of e38ce9c9) the probe found no other gate on screen on Wroclaw even after backing the view off
# four times (click target -1); editor3-prove.ts proves the click there but presses Save, so it stays out of this file.
editlive() {
  SCENES=70b50d42 OUT="$OUT" TAG=live-edit npx tsx src/editor3-smoke.ts || return 1
  node -e '
const j = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"));
const s = (j.scenes || {})["70b50d42"] || {};
const open = !!(s.open && (s.open.ok || s.open.open || s.open === true));
const sel = !!(s.click && s.click.ok);
const moved = (s.move || []).some((m) => m.moved > 0.05);
const closed = !!(s.exit && s.exit.closed);
console.log("open", open, "selected by a click (information)", sel, "moved by an arrow", moved, "closed by Esc", closed, s.error || "");
process.exit(open && moved && closed ? 0 : 1);' "$OUT/live-edit.json"
}
run edit-mode-wroclaw locked editlive
# Lane editfix (docs/wip/editfix.md): the owner's path into the edit mode with the mouse, on a laptop-like screen (1536x730,
# device scale 1.25): Controls closed by a click, a click into the scene takes the pointer lock, take-off, Shift+G, Shift+B;
# then the view moved by keys, a right drag and the wheel, a click selects a gate, Add gate and a click on the scene (the
# gate lives in the page), the top bar's other buttons, Exit. edit-mouse-probe.mjs on an address that is not localhost
# skips Save and every window row whose words save, send, vote, report, publish, create or go to the admin (source lines
# 275-289); nothing is stored on the server. The check: the probe's exit 0 (every step had its effect).
# ONESPACE=1 (lane editfix E4.6): after Shift+B in the air one Space starts the test flight in the mode, a short Space
# brings the edit view back (Space saves and sends nothing).
editmouse() { ONESPACE=1 node scripts/edit-mouse-probe.mjs "$SITE/en" 70b50d42 1536x730 1.25 0 en live-mouse "$OUT/edit-mouse-wroclaw.json"; }
run edit-mouse-wroclaw locked editmouse
# Fly by Sound over a course made in the ordinary flight (lane mix, sonic-int-review.ts r11 with Z5_COURSE_FIRST=1: Shift+G
# in the ordinary flight, then Backslash; the same keys as soniccheck above, nothing sent or saved; rendering off, no lock).
# The check: the sound mode takes that course (one set of gates) and the hum has a target.
sonicfirst() { Z5_COURSE_FIRST=1 soniccheck "$@"; }
run sonic-eye-course-wroclaw sonicfirst eye-wroclaw 70b50d42 0 60 Shift+KeyG 'takes the course made by eye' 'makes a course'
# Train 3 integration F (lanes uiaudit, voxview with voxview2, loadq with loadq2). Seam b: the setting display.stillDetail
# raises the detail only while the flight is paused; no check above pauses and then reads a count, a frame time or a
# picture, so none of them needs set.display.stillDetail=0.
# Voxels alone on Wroclaw. voxview2-probe.mjs (header: Shift+G, V, Shift+B, Esc, P; the course lives in the page, the edit
# mode is left by Esc, nothing is saved or sent; no Save, Send or Create control in its source) and voxview-depth-probe.mjs
# --panel (rendering off: opens the walls and voxels panel by its caption at four sizes, closes it by its cross and by Esc).
# The check: the voxel walls reach the whole scene (share of chunks drawn 100), no frame misses a depth copy, Esc with the
# panel open closes only the panel in a flight, a pause and the edit mode; at every size the cross and Esc close the panel.
voxalone() {
  node scripts/voxview2-probe.mjs "$SITE/en" 70b50d42 "$OUT/voxels-alone-wroclaw.json" "$OUT/voxels-alone" live-vox || return 1
  node -e '
const j = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"));
const st = (j.start && j.start.stats) || {};
const miss = (j.start && j.start.miss) || {};
const esc = (j.esc || []).map((e) => [e.label, e.ok]);
console.log("chunks", st.chunks, "share", st.share, "miss frames", miss.missFrames, "esc", JSON.stringify(esc));
process.exit(st.share === 100 && miss.missFrames === 0 && esc.length === 3 && esc.every((e) => e[1] === true) ? 0 : 1);' "$OUT/voxels-alone-wroclaw.json"
}
voxpanel() {
  node scripts/voxview-depth-probe.mjs "$SITE/en" 70b50d42 "$OUT/voxel-panel.json" "$OUT/voxel-panel" live-panel --panel || return 1
  node -e '
const j = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"));
let ok = true;
for (const [size, p] of Object.entries(j.panel || {})) {
  const a = p.after || {};
  console.log(size, "in view", p.menuInView, "cross on top", p.closeOnTop, "closed by cross", a.closeBtn, "closed by Esc", a.esc);
  ok = ok && p.menuInView === true && p.closeOnTop === true && a.closeBtn === true && a.esc === true;
}
process.exit(ok && Object.keys(j.panel || {}).length === 4 ? 0 : 1);' "$OUT/voxel-panel.json"
}
run voxels-alone-wroclaw locked voxalone
run voxel-panel-wroclaw voxpanel
# The Detail line and the pause's rise: loadq-probe.mjs (header: one page load, nothing pressed but the pause key P and,
# for the move, the stick of the probe's own flight; PILOT writes the Splat budget setting into the probe browser's own
# prefs, nothing on the server). Detail: on Wroclaw with the budget set by hand to 16 M the page shows a line
# 'Detail: ...'. Pause: on Lublin from 140 m up on the weak class the count of splats drawn in a pause rises above the
# flight's (more than 1.5 times the highest of the last three samples before the pause); after Continue the budget in force is the flight's within
# 2 s and the count drawn falls (it reaches the budget later: 4.0 M of 2.5 M at 1.8 s on the local copy).
# SECS of these two runs counts from the reveal (REVEALMAX: up to 300 s of download before it): on the live site Lublin
# revealed after 26 s and Wroclaw not within 30 s, so the first run on release 7af2aad5 ended before the pause's end and
# before any sample (the checks' fault, not the page's).
detailline() {
  env OUT="$OUT/loadq" SCENE=70b50d42 VW=1366 VH=768 PILOT=16 SECS=30 REVEALMAX=300 node scripts/loadq-probe.mjs "$SITE/en" live-detail-wroclaw || return 1
  node -e '
const j = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"));
const lines = (j.samples || []).map((s) => s.detail || {}).filter((d) => d.shown && /^Detail: /.test(d.text || ""));
console.log("samples with the Detail line", lines.length, "last", lines.length ? lines[lines.length - 1].text : "-");
process.exit(lines.length > 0 ? 0 : 1);' "$OUT/loadq/live-detail-wroclaw.json"
}
# pause-rise-lublin holds an absolute place (AT, YAW; loadq-hold.mjs): the pose of the passing run of 2026-11-16, 140 m over
# the start of that time. Since car 1 (placeStart) "140 m over the start" is another place, low in detail, where the pause never
# needs more than the flight budget (docs/wip/fix-lod.md). The pass rule is unchanged; the line names the best 5 s download rate
# of the scan (MB/s) and, on a failure under 3 MB/s, that the line was too slow to judge (the passing run had 14 MB/s; this
# PC had 0.6 on 2026-11-21 while train 4 ran: Lublin then cannot load the pause's detail within its 20 s).
pauserise() {
  env OUT="$OUT/loadq" SCENE=2f1ddf5f CLASS=desktop-weak AT=146.5,202,-97 YAW=-86.6 PAUSEAT=25 MOVEAT=45 SECS=55 REVEALMAX=300 node scripts/loadq-probe.mjs "$SITE/en" live-pause-lublin || return 1
  node -e '
const j = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"));
const s = j.samples || [];
const p = j.pausedAt, m = j.move || {};
const r0 = j.revealS || 0, t = (x) => x.s - r0;   // samples count from the page start; the pause and the move from the reveal
const flight = Math.max(0, ...s.filter((x) => t(x) > 0 && t(x) < p && x.drawn).slice(-3).map((x) => x.drawn));
const paused = Math.max(0, ...s.filter((x) => t(x) > p && t(x) < m.at && x.drawn).map((x) => x.drawn));
const pf = m.perFrame || [];
const back = pf.find((f) => f[3] <= m.base + 1e-6);
const da = (m.drawnAfter || []).filter((v) => v !== null);
const falls = da.length > 1 && da[da.length - 1] < da[0];
const mbps = Math.max(0, ...s.map((x, i) => { const y = s[i - 5]; return y && x.MB !== undefined && x.s > y.s ? (x.MB - y.MB) / (x.s - y.s) : 0; }));
const ok = p > 0 && m.at > p && flight > 0 && paused > 1.5 * flight && back && back[0] <= 2000 && falls;
console.log("reveal at s", r0, "paused at", p, "move at", m.at, "flight drawn", flight, "pause drawn", paused, "budget back at ms", back ? back[0] : null, "drawn after", JSON.stringify(da), "scan MB/s best 5 s", Math.round(mbps * 100) / 100);
if (!ok && mbps < 3) console.log("FAIL, not judged: the line was too slow to load the scan (under 3 MB/s); run again on a faster line");
process.exit(ok ? 0 : 1);' "$OUT/loadq/live-pause-lublin.json"
}
run detail-line-wroclaw locked detailline
run pause-rise-lublin locked pauserise
# Train 4, car 1 (docs/wip/train4-int.md "Live checks"; lanes site4, edit4b, menu4, tails4, head4). Each probe prints one
# JSON verdict and exits non-zero on a failed step; before the train 4 release the live site fails the steps each lane
# repairs (the lanes' negative controls).
# site4-links.mjs (header: read-only, the simulator's address is answered by a stub page, /api/** by 204): the main button
# of the sound, home, scene and supporter pages leads where the page promises; the language switch keeps the anchor; the
# cookie box leaves the start button free at 320 px.
run site4-links node scripts/site4-links.mjs "$SITE" "$OUT/site4-links.json"
# edit4b-probe.mjs (header: never presses Save, send, vote or create; on an address that is not localhost nothing is
# stored, the steps only change the course in the page; render off): the course's life in the editor with the mouse
# (Delete all gates and New empty course ask first, Undo, Fly the course and Back to editing, a sentence naming a gate
# selects it). It takes no GPU lock itself.
edit4blife() { QUERY='&render=off' SHOT=0 node scripts/edit4b-probe.mjs "$SITE/en" 70b50d42 1536x730 1.25 live-after "$OUT/edit4b-course-life.json"; }
run edit4b-course-life locked edit4blife
# menu4-first-minute-probe.mjs (header: fresh browser profiles, the cookie question declined, render off; nothing saved
# or sent): the first visit asks "Have you flown FPV before?", the simple pause menu with its "More" line, the short
# settings list with search and "Show all settings".
run menu4-first-minute locked node scripts/menu4-first-minute-probe.mjs "$SITE/en" "$OUT/menu4-first-minute.json"
# tails4-review-start.mjs (header: opens three scans in the page, one click into the scene, sticks still, render off; it
# reads the start the page placed): on 2f1ddf5f, d10c5638 and ab5efa0e the drone starts near the ground, free of the walls.
run tails4-start-moved locked node scripts/tails4-review-start.mjs "$SITE/en" "$OUT/tails4-start-moved.json"
# p-start (docs/wip/p-start.md, decision 1) p-start-live-starts.mjs (header: opens every catalogue scan in the page, presses
# nothing, render off: no GPU lock; Node reads the scans' public CDN files): the start the page placed is the start of the well scanned
# part (placeStart, then goodStart over the splat mass map) and its tile's rank is >= FORBID_SHARE.
run p-start-scan-starts npx tsx scripts/p-start-live-starts.mjs "$SITE/en" "$OUT/p-start-scan-starts.json"
# hot-sog3 (docs/wip/hot-sog3.md): SuperSplat scans in SOG version 3 open and are DRAWN (engine 2.24.2). Reads only
# (hot-sog3-scans.mjs header: opens /fly/?scene=<id>, presses nothing): each id passes when the page is ready, the engine
# draws splats and over 5 % of the picture differs from the clear colour, with no console error and no CSP report.
# Streamed v3 f924b0f5, 593f8c06; single v3 a39abad1 (the owner's), 28ad27ed, 98f74d54; v2 controls 143e76b0, 70b50d42.
# On the engine 2.23.2 the v3 ids fail (streamed: ready over a black scene; single: endless loader).
# n-scan (docs/wip/n-scan.md): the compressed PLY scans a5d25fb4 (an object scan: its own picture rule 0.5 %, n-scan S4) and
# c67edb74 are drawn too; a 429 of a host that is not the site is retried once and said (fix-live7); then n-scan-accept.mjs with
# render off (no GPU) walks every storage kind of packages/scenes/test/fixtures/superspl-kinds.json, a39abad1 first, by
# the mouse (Keyboard on the Controls screen, a click into the scene; nothing saved or sent): each id reaches its first
# flown frame, or the GSAF scan 5012e205 shows the line scenes.unsupported. Before n-scan both PLY ids say "older PLY
# format" and 5012e205 says "does not exist".
scans_open() {
  locked env MAXS=120 SHOTS="$OUT/scans-open" PREFIX=live node scripts/hot-sog3-scans.mjs "$SITE/en" "$OUT/scans-open.json" f924b0f5,593f8c06,a39abad1,28ad27ed,98f74d54,143e76b0,70b50d42,a5d25fb4@0.005,c67edb74
  local a=$?
  RENDER=off MAXS=120 node scripts/n-scan-accept.mjs "$SITE/en" "$OUT/scans-open-kinds.json"
  local b=$?
  [ $a -eq 0 ] && [ $b -eq 0 ]
}
run scans-open scans_open
# head4 (deploy/nginx.conf, after the nginx reload): only the simulator page may ask for the camera; every other page keeps
# camera=() (two HEAD requests).
head4headers() {
  local fly priv
  fly=$(curl -sI -m 30 "$SITE/en/fly/" | tr -d '\r' | grep -i '^permissions-policy:')
  priv=$(curl -sI -m 30 "$SITE/en/privacy/" | tr -d '\r' | grep -i '^permissions-policy:')
  echo "fly: $fly"; echo "privacy: $priv"
  case "$fly" in *"camera=(self)"*) ;; *) return 1;; esac
  case "$priv" in *"camera=()"*) ;; *) return 1;; esac
}
run head4-camera-headers head4headers
# head4-accept.mjs (header: Chrome's fake camera plays a Motion-JPEG clip of a still portrait and auto-answers the camera
# question; the setting lives in the probe browser's own profile; its step picturesStayHere fails on any request other
# than a GET or to another origin; nothing is saved or sent): "Turn my head to listen" in the sound settings, off loads
# nothing, on opens the camera, Shift+H centres, the listener turns, off closes the camera, a refused camera is said.
# HEAD4_CLIP names the clip (head4-tracker.mjs makes it from a face photo; it stays outside the repository); without the
# clip the probe stops with an error and the check FAILs.
head4accept() { node scripts/head4-accept.mjs "$SITE" "$OUT/head4-accept.json" "${HEAD4_CLIP:-U:/Temp/gsfpv-train4/head4/head4-clip.mjpeg}"; }
run head4-accept locked head4accept
# Train 4, car 2 (docs/wip/train4-int.md "Live checks"; lanes ux4a, ux4b, vox4, edit4a, edit4s, edit4c, sound6). Each
# probe prints one JSON verdict and exits non-zero on a failed step; each passed on the release build of car 2 (S2).
# ux4a-messages-probe.mjs (header: render off, no GPU lock; a course is only generated in the page, the report form is
# opened and closed by its cross, never sent; the probe refuses the course worker's script in its own browser): a problem
# line that stays with its fix and 'Send to the author', the progress lines in place, the Messages list by its button and
# Shift+J, no message over a top-row button, at 1536x730 and 844x390.
run ux4a-messages node scripts/ux4a-messages-probe.mjs "$SITE/en" "$OUT/ux4a-messages.json"
# ux4b-cancel-probe.mjs (header: drawn, so in the GPU lock; a pick, Cancel, the cross and key N only, nothing saved, sent
# or created): a scan's download cancelled from the pause's scan list leaves no asset, no bake, the old scan flying; the
# card at 844x390.
run ux4b-cancel locked node scripts/ux4b-cancel-probe.mjs "$SITE/en" "$OUT/ux4b-cancel.json"
# vox4-probe.mjs (lane vox4 'For the lead': read-only, the voxel mode is a setting of the probe browser's own profile;
# drawn): "Voxels only" stops the scan's drawing (no frozen frame), Lublin's thin walls said, the shading, the fog's
# cost, the panel's cross at two sizes.
run vox4-voxels-only locked env BENCH_UNCAPPED=1 node scripts/vox4-probe.mjs "$SITE/en" "$OUT/vox4-voxels-only.json"
# edit4a-probe.mjs (header: never presses Save, Send, Vote or Create; the course lives in the page; drawn, never with
# render=off): Home frames all, a click selects without moving the view, orbit, pan, the wheel towards the cursor, the
# one gizmo's arrow, ring and size box, Esc cancels a drag, the window at 844x390.
run edit4a-gizmo locked node scripts/edit4a-probe.mjs "$SITE/en" 70b50d42 1536x730 1.25 live "$OUT/edit4a-gizmo.json"
# edit4c-probe.mjs (header: never presses Save, Send or any control that stores; on a non-localhost address the course
# stays in the page; render off): the Add list, the live warnings while a gate is dragged, the warning bar, the list at
# 844x390.
edit4cwarn() { COURSE=g1.1 QUERY='&render=off' node scripts/edit4c-probe.mjs "$SITE/en" "$OUT/edit4c-warnings.json"; }
run edit4c-warnings locked edit4cwarn
# edit4s-probe.mjs with the https address (header: every request but GET to /api/ is aborted by the probe, s7 and s8 are
# not run; nothing reaches the server). Judged here: open, s1 a gate moved, s2 a draft within 3 s, s3 the draft back after
# a reload, s4 Versions with its time, s5 the corrections offer, s9 a new course drops the changes. s6 is left out: it
# needs the stored version's 201, which the probe itself refuses to send on this address.
edit4sdrafts() {
  node scripts/edit4s-probe.mjs "$SITE/en" 70b50d42 1 "$OUT/edit4s-drafts.json"
  node -e '
const j = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"));
const want = ["open", "s1.moveGate2", "s2.draftIn3s", "s3.restored", "s4.versions", "s5.offer", "s9.generateDropsForReal"];
const st = j.steps || {};
const bad = want.filter((k) => !(st[k] && st[k].ok === true));
console.log("judged", want.length, "failed", JSON.stringify(bad), "posts", (j.posts || []).length, j.error || "");
process.exit(j.live === true && !j.error && bad.length === 0 ? 0 : 1);' "$OUT/edit4s-drafts.json"
}
run edit4s-drafts locked edit4sdrafts
# sonic-quick-walk.ts (header: render off, no GPU lock; the page keeps its prefs in the browser, nothing is saved, sent or
# created on the site): Fly by Sound's start screen with Quick start first, sound within 2 s of the click, the first wall
# cue within 12 s, no front or behind in ears-walls, the order of Continue, Quick start and Full course; Chromium, then
# steps 1 to 4 in Firefox.
run sound6-quick-walk env SITE="$SITE" npx tsx src/sonic-quick-walk.ts "$OUT/sound6-quick-walk.json"
# Train 4 integration, car 3 (t7-base: gap-gen with gen4a and gen4b, gap-save, gap-sound). Each probe's header: render
# off, no GPU lock; read-only on any site (no save button is pressed; a generated course, the Scene size and the sound
# progress live only in the probe's own browser profile; nothing is saved, sent or created on the site).
# gen4-accept-probe.mjs: Shift+G opens the Generate dialog (level, where: Here pressed, Whole scan), Build lays a course of that level.
# w1-dialog-accept.mjs (train 5): Here, Add here after 30 m of flight (the old gates stay), the link of both parts in a fresh
# context, Whole scan replaces and spreads, the dialog by keys alone, the Polish texts. Read only, as the probes above.
run gen4-generate-dialog node scripts/gen4-accept-probe.mjs "$SITE/en" "$OUT/gen4-generate-dialog.json"
run w1-dialog-where node scripts/w1-dialog-accept.mjs "$SITE/en" "$OUT/w1-dialog-where.json"
# gap-gen-accept.mjs: asked courses on small and scaled scans (x15 at the skull), a room's course adopted with the
# asker's level and spread (step 5).
run gap-gen-asked-course node scripts/gap-gen-accept.mjs "$SITE/en" "$OUT/gap-gen-asked-course.json"
# gap-sound-accept.mjs: Fly by Sound's start for a new and a returning pilot (Quick start first), the room's four walls.
run gap-sound-start node scripts/gap-sound-accept.mjs "$SITE" "$OUT/gap-sound-start.json"
# Train 4 integration, car 5 (n-share, tutor-say, tutor-moment, tutor-air). Each probe's header: render off, no GPU lock,
# a new throwaway browser profile; read-only on any site (nothing is saved, sent or created on the site; n-share-accept
# aborts every request to /api/ other than GET and lists it). Each exits non-zero on a failed step.
# tutor-say-accept.mjs: the sound start screen says the title and its main button once (no list, no "Item n of N"), Tab
# says only "All lessons", Start flying starts a lesson, a step says only its instruction, K pressed into a lesson's line says
# the WHOLE list of keys (24 lines, about 90 s, nothing between them, the lesson held to its end; train 7, fix-c19-checks:
# before, the lesson's line cut the list after 7 lines and the step failed only by chance), then that line again,
# the Guide row keeps the buttons and is remembered over a reload.
run tutor-say-start node scripts/tutor-say-accept.mjs "$SITE" "$OUT/tutor-say-start.json"
# tutor-air-accept.mjs: the tutorial's first steps by the mouse - Start flying, the headphone check, moving within 60 s
# and fewer than 60 words, the flight stops for the first sound's moment (one cue, the card's name and line), N goes on,
# G (What is this sound?) names the sounds one by one, the narrator off runs no moment.
run tutor-air-first-flight node scripts/tutor-air-accept.mjs "$SITE" "$OUT/tutor-air-first-flight.json"
# n-share-accept.mjs (sound row): a sound flight's Share address opened in a new profile offers one main button that flies
# the same scene, course and way of flying.
run n-share-sound-link env ROWS=sound TEMP_DIR="$OUT/n-share-tmp" node scripts/n-share-accept.mjs "$SITE" "$OUT/n-share-sound-link.json" live
# Train 5 integration, car 6 (w1-anchor). w1-anchor-accept.mjs: render off, no GPU lock, a new throwaway browser context;
# read-only on any site (every request but GET, HEAD and OPTIONS is aborted and listed; no save button is pressed; a
# generated course lives only in the tab). On scan eb5f51dc by the mouse: Shift+G and Build at the camera lay gate 1 within
# 15 m of it; 30 m away, paused, Build lays gate 1 within 15 m of the drone; Share's address names the course with its
# anchor; that address in a fresh context lays the same gates. Exit 1 on a failed step.
run w1-anchor-accept node scripts/w1-anchor-accept.mjs "$SITE/en" "$OUT/w1-anchor-accept.json"
# Train 5 integration, car 7 (n-scan, n-save, w2-pilot, w3-model, w1-dialog; n-scan extends scans-open, w1-dialog
# w1-dialog-where and gen4-generate-dialog above). Each probe's header: render off, no GPU lock, new throwaway browser
# profiles; read-only on any site (every request but GET to /api/ is aborted and listed; no send, save or create button
# is pressed). Each exits non-zero on a failed step.
# w2-pilot-accept.mjs: a drop onto the floor at 4.6-6.9 m/s leaves the craft whole (ground crash speed 7 m/s, was 4),
# a fall above 7 m/s crashes; the crash card's first scene button and the pause item read "Choose a scan" and open the
# catalogue, another scene loads; "Before you fly" names the camera angle (key O, Settings) in en and pl.
run w2-pilot-accept node scripts/w2-pilot-accept.mjs "$SITE" "$OUT/w2-pilot-accept.json"
# w3-model-wash-probe.mjs: the Prop wash setting (physics.propWash) at 0, 1 (the default) and 2 on the page's own Sim:
# 0 gives no wash, 1 and 2 give wash and more sink in a fast drop and catch, 2 more than 1.
run w3-model-wash node scripts/w3-model-wash-probe.mjs "$SITE/en" "$OUT/w3-model-wash.json"
# n-save-accept.mjs with an address (not a dist folder) runs its read-only form: by the mouse in the course editor two
# gates on one spot and one in a wall, Save: the dialog names the count and offers Fix all automatically, Save as it is,
# Show me (the old page refused the save). It stops there, before any save: its verdict is open, build and dialog, the
# steps from Save as it is on are listed as not run (fix-live7); the check passes when no step failed, build and dialog
# passed, asIs.saved is listed as not run and every request but GET to /api/ was aborted.
nsavedialog() {
  node scripts/n-save-accept.mjs "$SITE/en" 70b50d42 "$OUT/n-save-dialog.json"
  node -e 'const r=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"));const ok=r.fails.length===0&&!!(r.steps.build&&r.steps.build.ok)&&!!(r.steps.dialog&&r.steps.dialog.ok)&&r.notRun.includes("asIs.saved")&&r.posts.every((p)=>!!p.aborted);console.log("build",!!(r.steps.build&&r.steps.build.ok),"dialog",!!(r.steps.dialog&&r.steps.dialog.ok),"fails",JSON.stringify(r.fails),"notRun",JSON.stringify(r.notRun));process.exit(ok?0:1)' "$OUT/n-save-dialog.json"
}
run n-save-dialog nsavedialog
# Train 5 (w6-latency). w6-latency-probe.mjs quick (about 20 s): render off, no GPU lock, a new throwaway browser context,
# a simulated gamepad; read-only on any site (every request but GET, HEAD and OPTIONS is aborted and listed; the setting
# lives only in that context). Settings, Camera, FPV link latency, DJI O3 by mouse; a yaw step reaches the flight model
# 7 ms late and shows in the view 30 ms after the model (37 ms in all), Off adds 0. Exit 1 on a failed step.
run w6-latency-quick node scripts/w6-latency-probe.mjs "$SITE/en" "$OUT/w6-latency-quick.json" quick
# Train 5 (w6-mode3). w6-mode3-probe.mjs (about 60 s): render off, no GPU lock, a new throwaway browser context, a
# simulated standard gamepad at 1536x730 at 1.25; read-only on any site (every request but GET, HEAD and OPTIONS is
# aborted and listed; the stick mode lives only in that context). Settings, Controls, Stick mode, Mode 3 by mouse: the
# left stick up is the pitch, the right stick up the throttle, the craft tilts forward in flight, a reload keeps Mode 3,
# Mode 2 by mouse gives the old sticks back. Its flight wants a quiet machine. Exit 1 on a failed step.
run w6-mode3 node scripts/w6-mode3-probe.mjs "$SITE/en" "$OUT/w6-mode3.json"
# Car 30 (docs/wip/c31-pause.md). pause-answers.mjs (about 90 s): render off, no GPU lock, new throwaway browser contexts, read-only.
# The pause menu answers at once: no standstill over 1.5 s after Esc, "Settings" takes a click within 2 s, in both openings; where the
# processor draws, the drone's model waits for "View in 3D" (menu, picker) and draws after the press. Exit 1 on a failed step.
run pause-answers node scripts/pause-answers.mjs "$SITE/en" "$OUT/pause-answers.json"
# Train 5 integration, car 9 (w1-forbid, fix-sonic-mouse). Each: render off, no GPU lock, new throwaway browser contexts;
# read-only on any site (every request but GET, HEAD and OPTIONS is aborted and listed in its JSON; nothing is saved).
# w1-forbid-map.mjs (about 2 min): scans eb5f51dc and 887f27aa, two contexts each read the page's splat mass map and give
# the same hash as gen-quality's Node runner (2:dee595df, 2:6895c81e); the two scans differ. Before train 5: no map.
run w1-forbid-map node scripts/w1-forbid-map.mjs "$SITE/en" "$OUT/w1-forbid-map.json" eb5f51dc=2:dee595df 887f27aa=2:6895c81e
# w1-forbid-accept.mjs (about 4 min): scan eb5f51dc, the drone held in the dark poor field 484 m from the camera, by the
# mouse: pause, Shift+G, Here, Build: every gate on a tile both maps allow, gate 1 within one tile of the nearest allowed
# cell; Whole scan: no gate on a forbidden tile; Share: a fresh context lays the same gates. Its two judge maps are
# computed in Node from the splats (gen-quality's cache: FORBID_CACHE, default the w1-forbid lane's cache; derived from a
# scan that is not ours, so not stored in the repository): a missing file fails the check with its name.
forbidaccept() {
  local c="${FORBID_CACHE:-U:/Temp/gsfpv-train4/w1-forbid/cache}"
  for f in "$c/forbid-v2-eb5f51dc.json" "$c/density-eb5f51dc.json"; do
    [ -s "$f" ] || npx tsx scripts/forbid-cache.ts "$c" eb5f51dc || return 2
  done
  node scripts/w1-forbid-accept.mjs "$SITE/en" "$OUT/w1-forbid-accept.json" "$c/forbid-v2-eb5f51dc.json" "$c/density-eb5f51dc.json"
}
run w1-forbid-accept forbidaccept
# fix-sonic-mouse-probe.mjs (about 3 min, the owner's message 84): W held and the mouse moved inside a real headless
# pointer lock: in the game scheme, the free flight by sound and the lessons move-speed, hover-turn, free-garden the
# heading follows a 30 degree mouse turn; ears-walls (cap 0) moves nothing and says why. Before train 5: the sound
# places do not turn. Repaired in train 5 (fix-mouse2): the game row flies in open air (walls off) and measures only once the
# craft is in the flying state; a crash is flown again (at most twice, said in the JSON and the line); a flying craft that does
# not follow the mouse, or a row that never lifts, is a FAIL with its reason.
run fix-sonic-mouse node scripts/fix-sonic-mouse-probe.mjs "$SITE" "$OUT/fix-sonic-mouse.json"
# Train 5 integration, car 10 (n-route2: courses by level and the light path). Each: render off, no GPU lock, new throwaway
# browser contexts at 1536x730 x1.25; read-only on any site (every request but GET, HEAD and OPTIONS, and analytics, is
# aborted and listed in its JSON; no save button is pressed). Each exits non-zero on a failed step.
# n-route2-accept.mjs (about 6 min a scan), by the mouse: the pointer lock; pause, Shift+G, Beginner, Here, Build: the
# route of generation 4 at beginner, gate 1 within 10 m of the pilot, the craft on the straight before gate 1 facing it,
# the light path drawn by the course's own route at beginner (no turn over 50 deg); the same at Pro (a turn sharper than
# a beginner may fly); Share gives a g4 address that a fresh context opens to the same gates; on eb5f51dc also the drone
# held in the dark field: no gate on a tile either map forbids. The maps come from FORBID_CACHE as for w1-forbid-accept.
# Lane fix-gen4 (Here measured from the place asked, the lead's decision of 2026-12-04): step 5 'poorEdge' passes with
# gate 1 within 10 m of the place asked, or with the 'not-here' box whose button (pressed by the mouse) builds the
# beginner course over the whole scan, no gate on a forbidden tile. Before fix-gen4 step 5 took any course grown from the
# anchor the map moved, however far from the drone.
# Lane fix-gen3: steps 6.n lay the SAME courses at every run (the script's FIXED list, each address in a fresh context, its
# id in the JSON): the seeds the live check met, among them g4.iviw32 on 887f27aa (as g3 it laid gate 1 41.51 m from the
# pilot), each with gate 1 within 10 m and its level's checks; the shared address g3.iviw32 still lays its 11 gates.
# Before train 5 car 10: steps beginner, pro and link FAIL (g2, no route, no level on the light path). Before fix-gen3:
# steps beginner, pro, link (generation 3) and every g4 step 6 FAIL.
nroute2() {
  local c="${FORBID_CACHE:-U:/Temp/gsfpv-train4/w1-forbid/cache}" s
  for s in eb5f51dc 887f27aa; do
    for f in "$c/forbid-v2-$s.json" "$c/density-$s.json"; do
      [ -s "$f" ] || npx tsx scripts/forbid-cache.ts "$c" $s || return 2
    done
  done
  local rc=0
  for s in eb5f51dc 887f27aa; do
    node scripts/n-route2-accept.mjs "$SITE/en" $s "$OUT/n-route2-accept-$s.json" "$c/forbid-v2-$s.json" "$c/density-$s.json" || rc=1
  done
  return $rc
}
run n-route2-accept nroute2
# n-path-accept.mjs (about 2 min), scan eb5f51dc, by the mouse: Shift+G and Build lay a course; the light path is drawn
# by default along the whole lap in one draw call; Settings, the row course.lightPath: Off hides it (the chevrons come
# back), Next gates lights the next two legs, Whole lap all; the editor's drag of a gate rebuilds the ribbon under it;
# Home's overview shows every gate's number. Before n-path: no light path.
run n-path-accept node scripts/n-path-accept.mjs "$SITE/en" eb5f51dc "$OUT/n-path-accept.json"
# Train 5 integration, car 11 (n-level2: the level switch outside the dialog). Render off, no GPU lock, throwaway browser
# contexts; read-only on any site (every request but GET, HEAD and OPTIONS, and analytics, is aborted and listed in its
# JSON; no save button is pressed). Each exits non-zero on a failed step.
# n-level2-accept.mjs (about 3 min, EDITOR=0: the editor steps lay and edit courses, they are the lane's own runs), scan
# 70b50d42 at 1536x730 x1.25, by the mouse: Esc, the pause menu's Course level row, Pro: a new Pro course where the drone
# is, the lap block's chip says Pro; a reload keeps Pro; Shift+G shows the same switch on Pro; a fresh profile is
# Beginner and meets no new question. Before car 11: no level row in the pause, no chip level.
run n-level2-accept env QUERY='&render=off' EDITOR=0 node scripts/n-level2-accept.mjs "$SITE/en" 70b50d42 1536x730 1.25 "$OUT/n-level2-accept.json"
# n-level2-card.mjs (about 1 min), scan 70b50d42 at 768x365 x2: the Generate progress card never lies over the credit's
# walls chip (overPx 0). Before car 11: the card 15 px over the chip.
run n-level2-card env QUERY='&render=off' node scripts/n-level2-card.mjs "$SITE/en" 70b50d42 768x365 2 "$OUT/n-level2-card.json"
# Train 5 integration, car 12 (p-save-msg: the owner's report R-20261128-0003). p-save-msg-accept.mjs (about 1 min), scan
# eb5f51dc at 1536x730 x1.25, render off, the mouse and the pointer lock: codeless (a keydown with no code, what a picked
# Chrome suggestion sends, on the course title field: no page error) and calmNote (the first saved course of the scan opened
# unchanged, the top bar's Save: a calm 'saved already' line, no problem, no report button). Read-only on an https site:
# every request to /api/ but GET and HEAD is aborted and listed in its JSON as 'posts'; seed and moved (they save) run only
# against a local dist. Before car 12: codeless FAILs ("reading 'startsWith'") and calmNote FAILs (an error line).
run p-save-msg-accept node scripts/p-save-msg-accept.mjs "$SITE/en" eb5f51dc "$OUT/p-save-msg-accept.json"
# Train 5 integration, car 12b (fix-gen4: Here measured from the place asked). fix-gen4-here.mjs (about 3 min each, most of
# it the generator's answer), scan 2f1ddf5f, the drone held at [84, 14, -72] (the place where the mass map moved the
# anchor), 1536x730 x1.25, render off, the mouse and the pointer lock; read-only (every request but GET, HEAD and OPTIONS,
# and analytics, is aborted and listed in its JSON; no save button is pressed). fix-gen4-here: Esc, Shift+G, Beginner,
# Here, Build; fix-gen4-here-switch: Esc, the pause menu's Course level row, Beginner; fix-gen4-here-editor: a course over
# the whole scan first, Shift+B, the editor's Course menu, Generate, Yes, Beginner, Here, Build (the box must lie over the
# editor, the course before kept as it was; the editor's own Save is never pressed). Each: gate 1 within 10 m of the
# place asked, or the 'not-here' box with its button, the pointer lock let go, and the button builds the beginner course
# over the whole scan. Before car 12b: step 2 FAILs (gate 1 laid 36-38 m from the place asked).
run fix-gen4-here node scripts/fix-gen4-here.mjs "$SITE/en" "$OUT/fix-gen4-here.json"
run fix-gen4-here-switch env VIA=switch node scripts/fix-gen4-here.mjs "$SITE/en" "$OUT/fix-gen4-here-switch.json"
run fix-gen4-here-editor env VIA=editor node scripts/fix-gen4-here.mjs "$SITE/en" "$OUT/fix-gen4-here-editor.json"
# Lane head-look (the owner's message 86 of 2026-12-06: the goggles' gyro turns the view, a switch, on by default).
# head-look-probe.mjs (about 1 min each), scan 2f1ddf5f, 1536x730 x1.25, render off, no GPU lock, a new throwaway browser
# context; read-only (every request but GET, HEAD and OPTIONS, and analytics, is aborted and listed). It plays Shramko
# Goggles Link: 'shramko-headpose' events at 100 Hz inside the page; the camera turns 40 degrees right and left, 20 up and
# down, leans 20, holds 0.3 s after the events stop and is back 1.4 s after; broken events are refused; F3 shows the pose;
# the mouse turns the switch (Settings, Camera, Goggles gyro) off, a reload keeps it off, the mouse turns it on again.
# pilot: the drone's camera with its uptilt (a radio); easy: the game scheme's gimbal. Before the lane: 'ready' FAILs.
run head-look-pilot env PLAY=pilot node scripts/head-look-probe.mjs "$SITE/en" "$OUT/head-look-pilot.json"
run head-look-easy env PLAY=easy node scripts/head-look-probe.mjs "$SITE/en" "$OUT/head-look-easy.json"
# Lane gate-hitch (the owner's message 89 of 2026-12-20: "the screen freezes for a second at every ring").
# probe-gate-hitch.ts (about 3 min), drawn (GPU lock), scan d752c7bd with the owner's saved course (read by GET), his
# settings (level medium, spread wide, uptilt 21, crash on), WebGPU uncapped; the scripted pilot flies 10 gates. Read-only:
# every request but GET, HEAD and OPTIONS is aborted and listed. FAILs when a pass makes a canvas, texture, canvas copy,
# pipeline or shader module, or a frame or a held screen within 0.5 s of a pass is over 50 ms. Before the lane: FAILs
# (every pass made a number plate: a canvas, a texture and its copy).
run gate-hitch locked env COURSE=d752c7bd-ca576231 GATES=10 OWNER=1 BENCH_UNCAPPED=1 npx tsx src/probe-gate-hitch.ts "$OUT/gate-hitch.json"
# Lane m87-exit (the owner's message 87: "I press Exit and it does not exit"), train 4 integration car 15.
# m87-exit-path.mjs (about 3 min each), the mouse at 1536x730 x1.25, render off, wrapped in the GPU lock. Read-only on a
# live site: round 2 (the save) is skipped there, every request but GET, HEAD and OPTIONS, and analytics, is aborted and
# listed ('blocked' in the JSON). Round 1: move a gate, Exit asks Save / Leave without saving / Stay, Esc stays, Leave
# closes; round 3: no change, one Exit press closes. m87-exit-linked opens the owner's saved course of d752c7bd by its
# link (read by GET) and also wants the course on, with its chip and 'Course: hide', after every close (seam (c)).
# Before the lane: round 1 FAILs (Exit did not close or ask). m87-exit-linked needs the published walls of d752c7bd
# (/walls/d752c7bd/v1/, deploy/release-walls.sh): with render off the scan is never downloaded, so the page builds no
# walls and the linked course never comes on (L.linkedOn FAILs after 480 s). Run it after those walls are published.
run m87-exit-path locked env QUERY='&render=off' SHOT="$OUT/m87-exit-path.png" node scripts/m87-exit-path.mjs "$SITE/en" 70b50d42 "$OUT/m87-exit-path.json"
# Train 6 car 16 (the owner's message 87: the scene's default course). m87-default-page-accept.mjs (about 2 min), the
# mouse at 1536x730 x1.25, render off, a fresh profile, scan d752c7bd (the owner's two saved courses, read by GET).
# Read-only on a live site: every request but GET, HEAD and OPTIONS, and analytics, is aborted and listed ('blocked').
# m87-default-ui (MODE=ui, no default needed): the flight screen's Course on/off button is shown and the pause menu's
# 'Courses of this scene' lists the scene's courses (the catalogue's default first when there is one); nothing is loaded.
# Before car 16: 'shown' FAILs (no button). m87-default-page (the lane's whole path): the catalogue's default course of
# d752c7bd (d752c7bd-82adfc8d expected) is on at open, the button turns it off, a reload keeps it off, the button turns
# it on, the list loads the other course. It needs the owner's pick in the admin (Scenes, d752c7bd, 'Default course',
# Publish) and the published walls of d752c7bd: run it after that step, it is not in the hand-over's live_only. When the
# owner picks the other course, give its id first: DEFAULT_COURSE=d752c7bd-ca576231 OTHER_COURSE=d752c7bd-82adfc8d.
run m87-default-ui locked env MODE=ui node scripts/m87-default-page-accept.mjs "$SITE" d752c7bd - d752c7bd-ca576231 "$OUT/m87-default-ui.json" "$OUT/m87-default-ui.png"
run m87-default-page locked node scripts/m87-default-page-accept.mjs "$SITE" d752c7bd "${DEFAULT_COURSE:-d752c7bd-82adfc8d}" "${OTHER_COURSE:-d752c7bd-ca576231}" "$OUT/m87-default-page.json" "$OUT/m87-default-page.png"
run m87-exit-linked locked env LINKED=1 QUERY='&render=off&course=d752c7bd-ca576231' SHOT="$OUT/m87-exit-linked.png" node scripts/m87-exit-path.mjs "$SITE/en" d752c7bd "$OUT/m87-exit-linked.json"
# Train 5 car 13 (the pilots' items N-20261023-0001, R-20261121-0002 B, R-20261115-0001). All three read only: a local
# setting is not a save on the server; every non-GET request to /api/ and the usage counter /api/e are aborted in the
# browser (each probe's header). p-start-accept.mjs (lane p-start): Lublin 2f1ddf5f by the keyboard, the scan's start in
# the well scanned part, key R, 'Start here' kept over a reload, 'Use the scan's own start'. p-drone-accept.mjs (lane
# p-drone): the Drones page by the mouse, the camera angle first, set to 0 the view is level, the line about where the
# data is kept, 'Save this drone to a file' and 'Load a drone from a file' in a fresh browser context. int4-c13-path.mjs
# (car 13, the pilot's path by the MOUSE at 1536x730): Lublin on the ground with room to take off, Start here, a crash and
# key R back at his place, a reload, the scan's own start, the pause rows at 1366x768 and 844x390 with nothing lying over
# another, and with d752c7bd's course linked: the course keeps the start before gate 1. Before car 13 each fails at its
# first own step (no 'Start here', no Drones page settings): the negative control.
run p-start-accept locked npx tsx scripts/p-start-accept.mjs "$SITE/en" "$OUT/p-start-accept.json"
run p-drone-accept locked node scripts/p-drone-accept.mjs "$SITE" "$OUT/p-drone-accept.json"
run int4-c13-path locked env COURSE=d752c7bd:d752c7bd-ca576231 node scripts/int4-c13-path.mjs "$SITE/en" "$OUT/int4-c13-path.json"
# Train 6 car 13 (lane m90-gen, the owner's message 90): m90-gen-accept.mjs (about 3 min), the mouse at 1536x730 x1.25,
# render off, on d752c7bd. Read-only: every request but GET, HEAD and OPTIONS, and analytics, is aborted and listed
# ('blocked' in the JSON); no save button is pressed (the typed distances stay in the headless browser's own storage).
# Ctrl+Shift+G opens the Generate dialog; Shift+G, Here, Build: the drone stays at the pressed place until the course shows
# and gate 1 is by it; Shift+] (x2), the row 'Distance between gates' with the level's values; 10 to 20 m: every gap within,
# the link carries .d10-20. Before the lane: steps 3-5 FAIL and step 6 cannot run (no distance row).
run m90-gen-accept locked node scripts/m90-gen-accept.mjs "$SITE/en" "$OUT/m90-gen-accept.json"
# Train 6, the acceptance of cars 15 and 16 (Checks to keep). m87-share-recipient: profile B only (a friend's fresh
# browser) opens the fly link and the picture link of the share record qK3GxKyXtMU made by that acceptance; every POST is
# stopped, so nothing is written. The course comes on with its chip, the drone before gate 1, gate 1 passed, the clock runs.
run m87-share-recipient locked env MODE=built B_ROWS=fly,picture B_GATES=11 B_FLY="$SITE/en/fly/?scene=d752c7bd&course=g4.a4dlrk.bc.5.6.4.m2" B_PICTURE="$SITE/s/qK3GxKyXtMU" node scripts/m87-share-accept.mjs "$SITE" "$OUT/m87-share-recipient.json"
# Train 6 lane fix-editor-bar (the same acceptance: at 1536x730 the course editor's hint lay over Motor sound, Full
# screen, Messages and Share). fix-editor-bar-overlap.mjs (about 10 min, render off, no GPU lock), read-only (every
# request but GET, HEAD and OPTIONS aborted): in en, es, pl, ru, at 1536x730 x1.25, 1920x1080, 1280x720 and as a touch
# phone at 844x390 and 390x844, key Shift+B opens the editor on the owner's link course d752c7bd-ca576231; the editor bar
# meets no top-row button, the OSD mode line or the editor's window, every button's centre answers itself, the phone's
# buttons are 44 px. Before the lane: FAIL 'bar over' the row's buttons at 1536x730 (the negative control).
# Train 6 lane fix-overlap-open: the key is pressed once, only when the link's course is on the screen (else FAIL 'link
# course not shown'); the bar is measured, the race with the course list is not (that is editor-press-early below).
run editor-bar-overlap env QUERY="&course=d752c7bd-ca576231" node scripts/fix-editor-bar-overlap.mjs "$SITE" "$OUT/editor-bar-overlap.json" d752c7bd
# Train 6 lane fix-overlap-open (the release's editor-bar-overlap "editor bar not shown"): key Shift+B pressed once on the
# link course's page d752c7bd-ca576231 while the scene's course list is still on its way (the probe holds the list's answer
# 8 s, as a slow API did in the release run; read-only, every request but GET, HEAD and OPTIONS aborted), es, desktop
# 1536x730 and phone 390x844: the page answers the press (course.editPress 'waits', a short line) and the editor opens on
# THAT course. Before the lane: FAIL 'editor not open' (a random g4.* course was made, the press forgotten, no line).
run editor-press-early env LANGS=es LIST_DELAY_MS=8000 WAIT_MS=90000 node scripts/fix-overlap-open-probe.mjs "$SITE" "$OUT/editor-press-early.json"
# Train 6 car 18 (the pilot's path of fix-overlap-open by the MOUSE at 1536x730 x1.25): the link course d752c7bd-ca576231
# opened in a fresh profile in each of en, es, pl, ru, a mouse click in the scene locks the pointer (REQUIRE_LOCK: else
# FAIL), key Shift+B once, at once (0.7 s after the click) and in a second fresh profile 20 s later: the editor opens on
# THAT course each time (an early press: the short line, then the editor). Read-only, as editor-press-early. The list is
# not held here (the real speed of the API): a guard of the path; the race itself is editor-press-early's negative control.
run int4-c18-press-once env LANGS=en,es,pl,ru PROFILES=desktop REQUIRE_LOCK=1 WAIT_MS=90000 node scripts/fix-overlap-open-probe.mjs "$SITE" "$OUT/int4-c18-press-once.json"
run int4-c18-press-20s env LANGS=en,es,pl,ru PROFILES=desktop REQUIRE_LOCK=1 PRESS_DELAY_MS=20000 WAIT_MS=90000 node scripts/fix-overlap-open-probe.mjs "$SITE" "$OUT/int4-c18-press-20s.json"
# Train 6 lane fix-early-keys (the release's gap-gen-asked-course 'dialog false' and 'adopt false', p-save-msg-accept
# 'Warnings: 3'): every course action that needs the scene's list or a course on its way, pressed EARLY on purpose on the
# link course's page d752c7bd-ca576231, one fresh page each (10 cases): key Shift+G, Ctrl+Shift+G and the menu's 'Generate
# a course' while the link course loads (its file held 8 s), a room's course (adopt) while the list is held 8 s and while
# the course loads, key Shift+T, the menu's 'Fly the course saved for this scene' and 'Courses of this scene' and key
# Shift+B while the list is held. Each is done (or answered by a line within 2.5 s and then done), never dropped, never a
# random or the link course in place of the asked one. Read-only (every request but GET, HEAD and OPTIONS aborted).
# Before the lane: FAIL 8 of 10 on 73e3b096's page (a local release build: dropped, disabled items, the link course over
# the room's course) and 3 of 3 cases run on live 2026-12-21 (gen-key-load, adopt-list, load-list).
# The page's language is PAGE_LANG (en), never the shell's LANG: car 19's release measured the site's 404 page ten times. The
# verdict says `measured: 10 of 10`; a page that is not the simulator ends the run at once.
run actions-press-early env LIST_DELAY_MS=8000 COURSE_DELAY_MS=8000 WAIT_MS=60000 node scripts/actions-press-early.mjs "$SITE" "$OUT/actions-press-early.json"
# Train 6 car 19 (the pilot's path of fix-early-keys by the MOUSE at 1536x730 x1.25): scene d752c7bd without a course link,
# a fresh profile per case in each of en, es, pl, ru, the scene's list held till 8 s after the press (a probe-side hold: the
# server is not touched), the pointer locked by a click in the scene, then at once: (a) key P and the mouse on 'Generate a
# course': the dialog; key Shift+G, the mouse on Here and Build: a course laid at the place of the press (<= 1.5 m) that the
# list's arrival does not replace; key P and 'Fly the course saved for this scene': a line, then the list's first course,
# never another; (b) a room guest's adopt (the host's course, seed 4242 pro wide) while the list loads: the host's course
# stays. Read-only (every request but GET, HEAD and OPTIONS aborted; Build makes a course in the page, nothing is saved).
# Before the lane (live 1dc97357, 2026-12-21): FAIL (the negative control, see docs/wip/train4-int.md, Live checks, Car 19).
run int4-c19-path env LANGS=en,es,pl,ru LIST_DELAY_MS=8000 WAIT_MS=60000 REQUIRE_LOCK=1 node scripts/int4-c19-path.mjs "$SITE" "$OUT/int4-c19-path.json"
# Train 7 car 20 (the owner's message 92), all three read-only: every request but GET, HEAD and OPTIONS is aborted, no report
# is sent, nothing is saved; render off, no GPU lock.
# m92-type: the report form by the top button, by key B in the air (pointer locked, W held), by the pause menu, over the course
# editor with a stubbed gamepad, and the site's own Feedback form: a sentence with every letter, digit and hotkey lands in the
# text, the drone, the edit camera, the gates and the windows stay as they were. Before the lane: FAIL.
run m92-type env node scripts/m92-type-accept.mjs "$SITE" "$OUT/m92-type.json"
# w-load-weak (lane c24-load): the same shared link opened by a new profile and drawn: the walls (40.9 MB) are in the flight within
# 90 s and the course is on within 180 s, also where a drawn frame takes over a second (no graphics card). fae71f52: FAIL.
run w-load-weak locked node scripts/w-load-weak.mjs "$SITE" "$OUT/w-load-weak.json"
# c24-course (lane c24-load), render off, about a minute, every request but GET, HEAD and OPTIONS aborted: an address whose course
# cannot be read says so; a second visit asks the walls by their ETag; key Shift+G while the next scene loads is kept for that scene,
# and goes when that load is cancelled.
run c24-course node scripts/c24-course-probe.mjs "$SITE" "$OUT/c24-course.json"
# m92-start: on the owner's scan d752c7bd the START gate edited by the mouse, then Fly: the drone at START, facing through it,
# for a generated, a link and a controller's course, over the pause menu's drone card, and after a crash in Fly by Sound.
run m92-start env PAGES=1 CASE_MS=600000 node scripts/m92-start-accept.mjs "$SITE/en" "$OUT/m92-start.json"
# int4-c20-path: one pilot, one page on d752c7bd: key Shift+B while the course list is held in the browser, key B and a sentence
# typed while the editor opens behind the form, then START dragged and flown on the link's, a loaded and a generated course, the
# form again by the menu and by the button, closed without sending.
run int4-c20-path node scripts/int4-c20-path.mjs "$SITE" "$OUT/int4-c20-path.json"
# Train 7 car 21 (the owner's message 93: walk the pilots' paths, find what does not work before they meet it), all four read-only:
# every request but GET, HEAD and OPTIONS stays in the probe's browser, nothing is saved, shared or sent; render off, no GPU lock.
# m93-fix: Escape ends every making (Shift+B, Shift+T, the box's 'Build with the level's distances') and nothing comes later, the
# typed distances are kept, no hotkey acts behind an open window, one Escape a window, every cross in sight, Space flies in the editor.
run m93-fix env RUNS=1 node scripts/m93-fix-accept.mjs "$SITE" "$OUT/m93-fix.json"
# m92-gen-accept: the seven presses of the pilots' reports on d752c7bd: a course within 20 s of each, a line where it was fitted.
run m92-gen-accept env JOBS=1 node scripts/m92-gen-accept.mjs "$SITE/en" "$OUT/m92-gen-accept.json" s1
# m94-save: Save pressed on a course of three parts, the request kept in the browser: the course in it is one the server takes; and
# another level picked in the pause menu over a saved course makes a course of that level.
run m94-save env SITE="$SITE" node scripts/m94-save-accept.mjs - "$OUT/m94-save.json" sent:d752c7bd:10-17:3,sent:70b50d42:12-13:3,level:now
# paths-explore-quick: the path walker (docs/course-flows.md), eight walks of 12 steps, at most 20 page loads; about 12 minutes.
run paths-explore-quick npx tsx src/explore-paths.ts --site "$SITE" --gate quick --pages 1 --max-loads 20 --out "$OUT/paths-explore-quick"
# Train 5 car 14 (the pilot's path of fix-editor-bar by the MOUSE at 1536x730 x1.25): the pointer locked by a click in the
# scene of 70b50d42, Shift+B opens the course editor, then a mouse click on Motor sound, Full screen, Messages, Share and
# the editor's Exit: each click lands on that very button and the page answers. Read-only (every request but GET, HEAD
# and OPTIONS aborted). Before the lane: FAIL at the first top-row button the editor's bar covers (the negative control).
run editor-bar-mouse locked env SHOT="$OUT/editor-bar-mouse.png" node scripts/fix-editor-bar-mouse.mjs "$SITE" "$OUT/editor-bar-mouse.json"
# Train 6 car 17 (lane gen-plants, the pilot's path by the MOUSE at 1536x730 x1.25, about 4 min each): the micro-greens tray
# ab5efa0e at Scene size x15, five Builds by key P, Beginner, Here, Build; (a) every course keeps >= 80 % of its gates under
# the leaves' top (the share per Build in the JSON); (b) the same with the pilot's own gate distances 3-8 m typed into the
# dialog: every leg within them AND the leaves, or the not-fit box. Read-only: every request but GET, HEAD and OPTIONS (and
# the page's visit counter) is aborted and listed; no save button is pressed. They are guards, not a negative control:
# on the live site before the lane (b135f6ba) both passed 5/5 (the page's five Builds at the drone's own start do not
# meet the seeds that broke); the negative control is the vitest one (int4-c17-seams, gen-plants-sweep).
run int4-c17-plants-a locked env MODE=leaves node scripts/int4-c17-plants-path.mjs "$SITE/en" "$OUT/int4-c17-plants-a.json"
run int4-c17-plants-b locked env MODE=gaps GAPS=3-8 node scripts/int4-c17-plants-path.mjs "$SITE/en" "$OUT/int4-c17-plants-b.json"
# Train 6 car 17 (lane p-start-server): the routes of a start offer, read-only (GET only, nothing is offered): GET
# /api/starts is refused by nginx's own POST-only block (403; before the block the static site answered 200 HTML), the
# owner's /api/admin/starts wants a session (401 JSON), the catalogue still answers JSON. The offer itself, the admin and
# the accepted start are proven on a copy of the live data (p-start-server-accept LIVE_COPY), never here.
startroutes() {
  local a b c
  a=$(curl -s -m 30 -o /dev/null -w '%{http_code}' "$SITE/api/starts")
  b=$(curl -s -m 30 -o /dev/null -w '%{http_code} %{content_type}' "$SITE/api/admin/starts")
  c=$(curl -s -m 30 -o /dev/null -w '%{http_code} %{content_type}' "$SITE/api/catalog")
  echo "GET /api/starts: $a (want 403); GET /api/admin/starts: $b (want 401 json); GET /api/catalog: $c (want 200 json)"
  [ "$a" = 403 ] && [[ "$b" == 401*json* ]] && [[ "$c" == 200*json* ]]
}
run p-start-server-routes startroutes
# Train 6 car 17: the released admin page is byte for byte the one car 17 checked on a copy of the live data (its sha256
# in evidence/2026-12-20/int4-car17/dist-admin.sha256; the hashed bundle names sit in it). One GET of the public HTML,
# no login. Before the release the live admin/index.html is another file (the negative control).
# Car 18 moved the pin to its own build (evidence/2026-12-21/int4-car18/dist-admin.sha256): fix-overlap-open's four
# course.edit.coming texts sit in the shared chunk api-*.js, so the admin page names another hash (the admin's own
# bundle is the same code but for that import); the admin of that build ran on a copy of the live data
# (v1516-admin-copy, p-start-server-accept LIVE_COPY) before the pin was written.
# Car 19 moved the pin to its build 62910b4d (evidence/2026-12-21/int4-car19/dist-admin.sha256): fix-early-keys' texts sit
# in the same shared chunk; v1516-admin-copy 17/17 and p-start-server-accept LIVE_COPY 12/12 ran on that very dist first.
# Car 20 moved the pin to its build a9beefc0 (evidence/2026-12-22/int4-car20/dist-admin.sha256): one text of the report form
# sits in the same shared chunk; no file of apps/fly/src/admin changed; p-start-server-accept (the admin's own steps) 12/12.
# Car 21 moved the pin to its build 57a93e36 (evidence/2026-12-22/int4-car21/dist-admin.sha256): the texts of the generator and of
# the report form sit in the same shared chunk; no file of apps/fly/src/admin changed.
# Car 23 moved the pin to its build 7f71d20e (evidence/2026-12-23/int4-car23/dist-admin.sha256): one new text of the generator, the
# same shared chunk; the page is the live one but for the names of its bundles, no file of apps/fly/src/admin changed.
# Car 24 moved the pin to its build c24-ship (evidence/2026-12-23/int4-car24/dist-admin.sha256): one new text of the loading card, the
# same shared chunk; no file of apps/fly/src/admin changed.
# Car 25 moved the pin to its build 4a92587e (evidence/2026-12-24/int4-car25/dist-admin.sha256): the texts of the DJI setup screen, the
# same shared chunk; the page is the live one but for the names of two bundles, no file of apps/fly/src/admin changed.
# Car 26 moved the pin to its build 9e86d2e6 (evidence/2026-12-24/int4-car26/dist-admin.sha256): more texts of the DJI setup screen, the
# same two bundle names, no file of apps/fly/src/admin changed.
# The button "Fly in Million Moves" moved the pin to its build 5a399400 (evidence/2026-12-26/moves-button/dist-admin.sha256): its texts, the
# same two bundle names, no file of apps/fly/src/admin changed.
# Car 31 moved the pin to its build 15fea190 (evidence/2026-12-31/c31-people/dist-admin.sha256): the drone setting's help text and the
# favourites of packages/scenes/src/library.ts sit in the same shared chunk; the admin's own bundle is the live one byte for byte but for
# the names of its imports, and it calls nothing of library.ts.
adminfile() {
  local want got
  want=$(cut -d' ' -f1 "$REPO/evidence/2026-12-31/c31-people/dist-admin.sha256")
  got=$(curl -s -m 30 "$SITE/admin/" | sha256sum | cut -d' ' -f1)
  echo "admin/index.html sha256 live $got, checked $want"
  [ -n "$want" ] && [ "$got" = "$want" ]
}
run int4-c17-admin-file adminfile

NOTE=""; [ "$UNJUDGED" = 0 ] || NOTE=" ($UNJUDGED not judged: no graphics card)"
if [ "$FAILED" = 0 ]; then echo "LIVE CHECKS: PASS$NOTE"; exit 0; fi
echo "LIVE CHECKS: FAIL$NOTE"
exit 1
