"""Lane m93-paths: the site's own API (apps/api/server.py) for the path walker, on this PC only.

The same code and the same answers as on the hub, with two differences: the per-hour limits do not stop hundreds of walks
from one address, and no key of a channel is passed on (no Telegram, no mail, no translator: a report stays in DATA_DIR).

Usage: python -X utf8 tools/bench/scripts/explore-api.py <DATA_DIR> <port>
"""
import os
import sys
from http.server import ThreadingHTTPServer
from pathlib import Path

if len(sys.argv) != 3:
    sys.exit("usage: explore-api.py <DATA_DIR> <port>")
DATA, PORT = Path(sys.argv[1]).resolve(), int(sys.argv[2])
if not (DATA / "explore-data.json").is_file():
    sys.exit(f"{DATA} is no copy made by explore-data.mjs")
for name in ("TG_BOT_TOKEN", "TG_CHAT_ID", "TG_WEBHOOK_SECRET", "GMAIL_APP_PASSWORD", "ADMIN_PASSWORD_HASH", "GEMINI_API_KEY"):
    os.environ.pop(name, None)
os.environ.update(DATA_DIR=str(DATA), PORT=str(PORT), MIN_FREE_GB="0")
sys.path.insert(0, str(Path(__file__).resolve().parents[3] / "apps" / "api"))
import server  # noqa: E402

server._rate = lambda bucket, key, n, window: True
print(f"explore-api on 127.0.0.1:{PORT}, data {DATA}", flush=True)
ThreadingHTTPServer(("127.0.0.1", PORT), server.Handler).serve_forever()
