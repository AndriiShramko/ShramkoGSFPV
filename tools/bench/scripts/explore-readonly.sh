#!/usr/bin/env bash
# Is the walker's read-only mode read-only? A job of .github/workflows/pages.yml ($DIST, $CACHE, $OUT, $TEMP_DIR are the job's own).
# A server in front of the site (explore-front.mjs) notes every request that is not a read and every WebSocket that reaches it, and
# lists one open room. The walker opens the rooms panel (key 9), presses Join, and saves a generated course.
#   bash tools/bench/scripts/explore-readonly.sh          exit 0: nothing but reads reached the site; 1: something did; 2: could not run
#   EXPECT=2 ...                                          the control: that many sockets or writes must have come through
#   ALLOWED=1 PATHS=R2 TIMES=1 EXPECT=1 ...               the control of the save: not read-only, so its POST /api/tracks must be seen (the
#                                                         page's own usage notes, POST /api/e, are not counted there; read-only they are)
set -u
cd "$(dirname "$0")/.." || exit 2
node scripts/explore-data.mjs "$TEMP_DIR/live" "$CACHE" || exit 2
python -X utf8 scripts/explore-api.py "$TEMP_DIR/live" 8911 > "$OUT/api.log" 2>&1 & a=$!
API_PROXY=http://127.0.0.1:8911 node scripts/serve-csp.mjs "$DIST" 8910 > "$OUT/web.log" 2>&1 & b=$!
seen="$OUT/front.jsonl"; : > "$seen"
node scripts/explore-front.mjs 8912 8910 "$seen" & c=$!
trap 'kill $a $b $c 2>/dev/null' EXIT
for _ in $(seq 60); do curl -sf http://localhost:8912/api/catalog > /dev/null && break; sleep 1; done
curl -sf http://localhost:8912/api/rooms | grep -q walkerRoom1 || { echo "no site to ask"; exit 2; }
only=(--read-only); [ "${ALLOWED:-}" = 1 ] && only=()
npx tsx src/explore-paths.ts --site http://localhost:8912 "${only[@]}" --paths "${PATHS:-R1,R2}" --list src/explore/readonly.json --times "${TIMES:-2}" --pages 1 --verbose --out "$TEMP_DIR/walk" | tee "$TEMP_DIR/walk.log"
# read-only the rooms buttons are refused by design, so R1 is never walked to its end (`unfinished`, no pass since car 21): the walk
# failed only when a fault came again or it did not come to its last line; what reached the site is counted below
grep -q '"red":\[\]' "$TEMP_DIR/walk.log" || { echo "the walk itself failed"; exit 2; }
n=$(grep -c "$([ "${ALLOWED:-}" = 1 ] && echo '"/api/tracks"' || echo .)" "$seen")
echo "reached the site besides reads: $n (expected ${EXPECT:-0})"; sort "$seen" | uniq -c
[ "$n" -eq "${EXPECT:-0}" ]
