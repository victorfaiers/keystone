#!/usr/bin/env bash
# Keep the Keystone server running on Linux / macOS (beta / home server).
# Run it at boot with systemd (Restart=always) or by hand. It restarts the server
# if it stops, and pauses while an update runs (scripts/update.sh writes
# target/keystone-update.lock).
set -u
cd "$(dirname "${BASH_SOURCE[0]}")/.."
ROOT="$PWD"
read_env() {
  local value
  value="$(grep -E "^[[:space:]]*(export[[:space:]]+)?$1=" .env 2>/dev/null | tail -n 1 | cut -d= -f2- | tr -d ' "'"'"'' || true)"
  printf '%s' "$value"
}
PORT="${KEYSTONE_PORT:-$(read_env KEYSTONE_PORT)}"; PORT="${PORT:-3000}"
DATA_DIR="${KEYSTONE_DATA_DIR:-$(read_env KEYSTONE_DATA_DIR)}"; DATA_DIR="${DATA_DIR:-.keystone-data}"
HEALTH_URL="http://127.0.0.1:${PORT}/api/health"
LOCK="$ROOT/target/keystone-update.lock"
BIN="$ROOT/target/release/keystone-server"
[ -x "$BIN" ] || BIN="$ROOT/target/release/keystone-server.exe"
[ -x "$BIN" ] || BIN="$ROOT/target/release/keystone"
[ -x "$BIN" ] || BIN="$ROOT/target/release/keystone.exe"

port_up() { curl -sf --max-time 2 "$HEALTH_URL" >/dev/null 2>&1; }

mkdir -p "$DATA_DIR"
while true; do
  if [ -f "$LOCK" ]; then
    sleep 1
    continue
  fi
  if [ ! -x "$BIN" ]; then
    sleep 10
    continue
  fi
  if ! port_up && [ ! -f "$LOCK" ]; then
    nohup "$BIN" serve >> "$DATA_DIR/server.log" 2>&1 < /dev/null &
    wait $!
  fi
  sleep 5
done
