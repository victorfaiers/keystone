#!/usr/bin/env bash
# Start everything Keystone needs: the server (website + web app + sync API +
# SQLite database + P2P relay + AI proxy) and, when it is not already running,
# a local Omniroute AI endpoint.
#
#   bash scripts/start.sh            start server + AI helper
#   bash scripts/start.sh --no-ai    start the server only
#
# Settings come from .env: KEYSTONE_PORT (default 3000), KEYSTONE_HOST,
# KEYSTONE_DATA_DIR, KEYSTONE_WEB_DIR, OMNIROUTE_BASE_URL.
# The server runs in the foreground; press Ctrl+C to stop it.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

if [ ! -f .env ]; then cp .env.example .env; fi
[ -f web/dist/index.html ] || { echo "The website and web app are not built yet. Run: npm run setup" >&2; exit 1; }

BIN=target/release/keystone-server
[ -x "$BIN" ] || BIN=target/release/keystone-server.exe
[ -x "$BIN" ] || BIN=target/release/keystone
[ -x "$BIN" ] || BIN=target/release/keystone.exe
[ -x "$BIN" ] || BIN=target/debug/keystone-server
[ -x "$BIN" ] || BIN=target/debug/keystone-server.exe
[ -x "$BIN" ] || BIN=target/debug/keystone
[ -x "$BIN" ] || BIN=target/debug/keystone.exe
[ -x "$BIN" ] || { echo "The Keystone server is not built yet. Run: npm run setup" >&2; exit 1; }

PORT="$(grep -E '^[[:space:]]*(export[[:space:]]+)?KEYSTONE_PORT=' .env | tail -n 1 | cut -d= -f2- | tr -d ' "'"'"'' || true)"
PORT="${PORT:-3000}"
DATA_DIR="$(grep -E '^[[:space:]]*(export[[:space:]]+)?KEYSTONE_DATA_DIR=' .env | tail -n 1 | cut -d= -f2- | tr -d ' "'"'"'' || true)"
DATA_DIR="${DATA_DIR:-.keystone-data}"
AI_BASE="$(grep -E '^[[:space:]]*(export[[:space:]]+)?OMNIROUTE_BASE_URL=' .env | tail -n 1 | cut -d= -f2- | tr -d ' "'"'"'' || true)"
AI_BASE="${AI_BASE:-http://localhost:20128/v1}"
HEALTH_URL="http://127.0.0.1:${PORT}/api/health"

if curl -sf --max-time 2 "$HEALTH_URL" >/dev/null 2>&1; then
  echo "Keystone is already running on http://localhost:${PORT}"
  echo "To update and restart it automatically, run: npm run update"
  exit 0
fi

mkdir -p "$DATA_DIR"
AI_PID=""
cleanup() {
  if [ -n "$AI_PID" ]; then kill "$AI_PID" 2>/dev/null || true; fi
}
trap cleanup EXIT INT TERM

if [ "${1:-}" != "--no-ai" ]; then
  if [ -f "ai.config.json" ]; then
    echo "AI settings come from ai.config.json. The server loads the provider, URL and key automatically."
  elif ! curl -s -o /dev/null --max-time 2 "$AI_BASE"; then
    if command -v npx >/dev/null 2>&1; then
      echo "Starting local Omniroute AI helper (background, log: $DATA_DIR/omniroute.log)..."
      npx --yes omniroute > "$DATA_DIR/omniroute.log" 2>&1 &
      AI_PID=$!
      AI_READY=0
      for _ in $(seq 1 16); do
        if curl -s -o /dev/null --max-time 1 "$AI_BASE"; then AI_READY=1; break; fi
        sleep 0.5
      done
      echo "  AI helper pid $AI_PID · base URL $AI_BASE"
      if [ "$AI_READY" = "1" ]; then
        echo "  Omniroute is answering at $AI_BASE"
      else
        echo "  Omniroute is still starting (check $DATA_DIR/omniroute.log). The app works without AI until it is ready."
      fi
      echo "  Add your AI key in ai.config.json (see ai.config.json.example), or set OMNIROUTE_API_KEY in .env."
    else
      echo "npx is not available, so the local AI helper was not started. The app still works without AI."
    fi
  else
    echo "Omniroute AI is already reachable at $AI_BASE"
  fi
fi

echo "Starting Keystone v$(node scripts/version.mjs --show). Open http://localhost:${PORT} (Ctrl+C stops it)."
echo "  Website  : http://localhost:${PORT}/"
echo "  Web app  : http://localhost:${PORT}/app/"
echo "  Health   : $HEALTH_URL"
"$BIN" serve &
SERVER_PID=$!
wait "$SERVER_PID" || true
