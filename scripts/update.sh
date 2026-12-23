#!/usr/bin/env bash
# Update Keystone to the latest code, rebuild everything, and restart the
# running server automatically. Your data stays in .keystone-data (server) and
# in each browser/app (workspace) and is untouched.
#
#   1. git pull (only when this folder is a git clone with a remote)
#   2. bump the version by +0.01 (node scripts/version.mjs --bump)
#   3. rebuild the WASM engine, website, web app and release server
#   4. stop the old server (from its PID file) and start the new version
#   5. check /api/health and print the version you are now running
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
[ -f "$HOME/.cargo/env" ] && . "$HOME/.cargo/env"
if [ -d "$PWD/.toolchain/cargo/bin" ]; then
  export CARGO_HOME="$PWD/.toolchain/cargo"
  export RUSTUP_HOME="$PWD/.toolchain/rustup"
  export PATH="$CARGO_HOME/bin:$PATH"
fi

if git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  echo "== Pulling the latest version =="
  if ! git pull --ff-only; then
    echo "Could not fast-forward. Commit or stash your local changes, then run the update again." >&2
    exit 1
  fi
else
  echo "== Not a git checkout, so there is nothing to pull. Rebuilding this folder instead. =="
  echo "   (Clone the project from GitHub and run this script in the clone to pull updates automatically.)"
fi

echo "== Bumping the version (+0.01) =="
node scripts/version.mjs --bump
NEW_VERSION="$(node scripts/version.mjs --show)"

PORT="$(grep -E '^[[:space:]]*(export[[:space:]]+)?KEYSTONE_PORT=' .env 2>/dev/null | tail -n 1 | cut -d= -f2- | tr -d ' "'"'"'' || true)"
PORT="${PORT:-3000}"
DATA_DIR="$(grep -E '^[[:space:]]*(export[[:space:]]+)?KEYSTONE_DATA_DIR=' .env 2>/dev/null | tail -n 1 | cut -d= -f2- | tr -d ' "'"'"'' || true)"
DATA_DIR="${DATA_DIR:-.keystone-data}"

OLD_BIN=target/release/keystone
[ -x "$OLD_BIN" ] || OLD_BIN=target/release/keystone.exe
if [ -f "$DATA_DIR/keystone.db" ] && [ -x "$OLD_BIN" ]; then
  echo "== Backing up all accounts before the update =="
  "$OLD_BIN" backup --data-dir "$DATA_DIR" || echo "Warning: automatic backup failed. Continuing with the update." >&2
fi

echo "== Rebuilding engine, website, web app and server =="
KEYSTONE_SKIP_VERSION_BUMP=1 bash scripts/setup.sh

PID_FILE="$DATA_DIR/keystone.pid"
HEALTH_URL="http://127.0.0.1:${PORT}/api/health"

echo "== Restarting the server =="
if [ -f "$PID_FILE" ]; then
  OLD_PID="$(tr -d '[:space:]' < "$PID_FILE" || true)"
  if [ -n "$OLD_PID" ]; then
    if command -v taskkill >/dev/null 2>&1; then
      taskkill //PID "$OLD_PID" //F >/dev/null 2>&1 || true
    else
      kill "$OLD_PID" 2>/dev/null || true
    fi
  fi
  rm -f "$PID_FILE"
fi

BIN=target/release/keystone
[ -x "$BIN" ] || BIN=target/release/keystone.exe
mkdir -p "$DATA_DIR"
nohup "$BIN" serve >> "$DATA_DIR/server.log" 2>&1 &
NEW_PID=$!
echo "  New server pid $NEW_PID (log: $DATA_DIR/server.log)"

READY=0
for _ in $(seq 1 40); do
  if curl -sf --max-time 2 "$HEALTH_URL" >/dev/null 2>&1; then READY=1; break; fi
  sleep 0.5
done

if [ "$READY" = "1" ]; then
  LIVE_VERSION="$(curl -sf "$HEALTH_URL" | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{try{console.log(JSON.parse(s).version||'')}catch{console.log('')}})")"
  echo
  echo "Keystone v${LIVE_VERSION:-$NEW_VERSION} is running on http://localhost:${PORT}"
  if [ -n "$LIVE_VERSION" ] && [ "$LIVE_VERSION" != "$NEW_VERSION" ]; then
    echo "Error: the rebuilt version is ${NEW_VERSION} but the server at ${HEALTH_URL} reports ${LIVE_VERSION}." >&2
    echo "An older server is probably still running. Stop it (pid file ${PID_FILE}) or run npm start, then try again." >&2
    exit 1
  fi
  echo "Reload the website and app to get the new version. Settings -> Data & updates shows both versions."
else
  echo "The server did not answer on ${HEALTH_URL}. Check $DATA_DIR/server.log, then run: npm start" >&2
  exit 1
fi

echo
echo "Website and app: rebuilt (v${NEW_VERSION})"
echo "Windows/Android packages: rebuild with npm run build:desktop  /  npm run build:android"
