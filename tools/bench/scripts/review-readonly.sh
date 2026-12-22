#!/usr/bin/env bash
# Review of lane m93-paths: is the quick gate read-only? Judged by Chrome's own network log and by a server in front of the site.
#   review-readonly.sh live    the quick gate on the live site, stopped after 4 page loads
#   review-readonly.sh local   the quick gate on this build served as a site; a room joined in read-only mode; a save as the control
set -u
cd "$(dirname "$0")/.." || exit 2
real=/opt/google/chrome/chrome
[ -x "$real" ] || real=$(node -e "import('playwright').then((p) => console.log(p.chromium.executablePath()))")
export NETLOGS=""
wrap="$TEMP_DIR/chrome-logged"
printf '#!/usr/bin/env bash\nexec "%s" --log-net-log="$NETLOGS/$$-$RANDOM.json" "$@"\n' "$real" > "$wrap"; chmod +x "$wrap"
export BENCH_BROWSER="$wrap"
logged() { # <name> <walker options>: one run with a log folder of its own
    local name=$1; shift
    export NETLOGS="$TEMP_DIR/net-$name"; mkdir -p "$NETLOGS"
    echo "=== $name"
    npx tsx src/explore-paths.ts --out "$TEMP_DIR/walk-$name" --pages 1 --verbose "$@"
    echo "=== $name: walker exit $?"
    node scripts/review-netlog.mjs "$NETLOGS" "$name"
    mkdir -p "$OUT/$name"; cp -r "$TEMP_DIR/walk-$name"/faults "$TEMP_DIR/walk-$name"/*.json "$OUT/$name"/ 2>/dev/null
}
if [ "$1" = live ]; then
    logged live --site https://gsfpv.flyreelstudio.eu --gate quick --max-loads 4
    exit 0
fi
node scripts/explore-data.mjs "$TEMP_DIR/live" "$CACHE" || exit 2
python -X utf8 scripts/explore-api.py "$TEMP_DIR/live" 8921 > "$OUT/api.log" 2>&1 & a=$!
API_PROXY=http://127.0.0.1:8921 node scripts/serve-csp.mjs "$DIST" 8920 > "$OUT/web.log" 2>&1 & b=$!
node scripts/review-front.mjs 8930 8920 "$OUT/front.jsonl" & c=$!
trap 'kill $a $b $c 2>/dev/null' EXIT
for _ in $(seq 60); do curl -sf http://localhost:8930/api/catalog > /dev/null && break; sleep 1; done
front() { echo "--- reached the site besides reads, $1:"; sort "$OUT/front.jsonl" 2>/dev/null | uniq -c; mv "$OUT/front.jsonl" "$OUT/front-$1.jsonl" 2>/dev/null; }
logged room --site http://localhost:8930 --read-only --paths R1 --list scripts/review-paths.json --times 2
front room
logged save-readonly --site http://localhost:8930 --read-only --paths R2 --list scripts/review-paths.json --times 1
front save-readonly
logged save-allowed --site http://localhost:8930 --paths R2 --list scripts/review-paths.json --times 1
front save-allowed
logged quick --site http://localhost:8930 --gate quick
front quick
exit 0
