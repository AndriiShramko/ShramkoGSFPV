#!/usr/bin/env bash
# The path walker as one job of .github/workflows/pages.yml (lane m93-paths): $DIST, $CACHE, $OUT and $TEMP_DIR are the job's own.
#   bash tools/bench/scripts/explore-cloud.sh --gate full --seeds 1-5        five walks of the full gate on the build
#   bash tools/bench/scripts/explore-cloud.sh --paths B3,B4 --times 3        the shortest path of findings
#   AS_SITE=1 bash tools/bench/scripts/explore-cloud.sh --gate quick         the build served as a site, as live-checks.sh meets one
#   KNOWN_AGAIN=1 with a gate: a second pass that is told the first one's names, and must be green
# The walker's exit code; its faults (steps, state, console, picture) come back in $OUT.
set -u
cd "$(dirname "$0")/.." || exit 2
node scripts/explore-data.mjs "$TEMP_DIR/live" "$CACHE" || exit 2
W="$TEMP_DIR/walk"; mkdir -p "$W"
target=(--build "$DIST" --data "$TEMP_DIR/live")
if [ "${AS_SITE:-}" = 1 ]; then
    cp -r "$TEMP_DIR/live" "$TEMP_DIR/site-data"
    python -X utf8 scripts/explore-api.py "$TEMP_DIR/site-data" 8901 > "$OUT/site-api.log" 2>&1 & api=$!
    API_PROXY=http://127.0.0.1:8901 node scripts/serve-csp.mjs "$DIST" 8900 > "$OUT/site-web.log" 2>&1 & web=$!
    trap 'kill "$api" "$web" 2>/dev/null' EXIT
    for _ in $(seq 60); do curl -sf http://localhost:8900/api/catalog > /dev/null && break; sleep 1; done
    target=(--site http://localhost:8900)
fi
walk() { npx tsx src/explore-paths.ts "${target[@]}" --out "$W" --pages 1 "$@"; }
walk "$@" | tee "$W/first.log"; rc=${PIPESTATUS[0]}
if [ "${KNOWN_AGAIN:-}" = 1 ]; then
    names=$(tail -n 1 "$W/first.log" | node -e 'const v = JSON.parse(require("fs").readFileSync(0, "utf8")); console.log([...v.faults, ...v.once].join("|"))')
    echo "again, with the names of the first pass as known"
    walk "$@" --known "$names"; echo "with its names known: exit $? (first pass: exit $rc)"
fi
cp -r "$W"/faults "$W"/*.json "$OUT"/ 2>/dev/null
exit "$rc"
