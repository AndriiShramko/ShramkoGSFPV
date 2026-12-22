#!/usr/bin/env bash
# Second review of lane m93-paths, a control branch only: the build served as a site on port 8920, then one of
#   quick   the lane's own line for deploy/live-checks.sh, put into that script and run by it alone
#   cut     gates cut short by --max-loads, by --minutes and by a stop from outside: their last lines and exit codes
set -u
cd "$(dirname "$0")/.." || exit 2
node scripts/explore-data.mjs "$TEMP_DIR/live" "$CACHE" || exit 2
cp -r "$TEMP_DIR/live" "$TEMP_DIR/site-data"
python -X utf8 scripts/explore-api.py "$TEMP_DIR/site-data" 8921 > "$OUT/site-api.log" 2>&1 & api=$!
API_PROXY=http://127.0.0.1:8921 node scripts/serve-csp.mjs "$DIST" 8920 > "$OUT/site-web.log" 2>&1 & web=$!
trap 'kill "$api" "$web" 2>/dev/null' EXIT
for _ in $(seq 60); do curl -sf http://localhost:8920/api/catalog > /dev/null && break; sleep 1; done
export SITE=http://localhost:8920
last() { tail -n 1 "$1" | cut -c1-900; }
if [ "$1" = quick ]; then
    f=../../deploy/live-checks.sh
    n=$(grep -n '^run ' $f | tail -n 1 | cut -d: -f1)
    sed -i "${n}r scripts/r2-quick-line.txt" $f
    mkdir -p "$OUT/live"
    LIVE_ONLY=paths-explore-quick bash $f "$OUT/live"; echo "live-checks exit $?"
    last "$OUT/live/paths-explore-quick.log"
    exit 0
fi
npx tsx src/explore-paths.ts --site "$SITE" --gate quick --pages 1 --max-loads 3 --out "$OUT/cut-loads" > "$OUT/cut-loads.log" 2>&1; echo "--max-loads 3: exit $?"; last "$OUT/cut-loads.log"
npx tsx src/explore-paths.ts --site "$SITE" --gate quick --pages 1 --minutes 1 --out "$OUT/cut-minutes" > "$OUT/cut-minutes.log" 2>&1; echo "--minutes 1: exit $?"; last "$OUT/cut-minutes.log"
npx tsx src/explore-paths.ts --build "$DIST" --data "$TEMP_DIR/live" --gate full --seeds 1-4 --pages 1 --minutes 1 --out "$OUT/cut-full" > "$OUT/cut-full.log" 2>&1; echo "full --minutes 1: exit $?"; last "$OUT/cut-full.log"
npx tsx src/explore-paths.ts --site "$SITE" --gate quick --pages 1 --out "$OUT/cut-stop" > "$OUT/cut-stop.log" 2>&1 & w=$!
sleep 100; pkill -TERM -f 'explore-paths.ts --site'; wait $w; echo "stopped after 100 s: exit $?"; tail -n 2 "$OUT/cut-stop.log" | cut -c1-900
