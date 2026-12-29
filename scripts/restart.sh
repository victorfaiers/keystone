#!/usr/bin/env bash
# Restart the Keystone server, or restore a database backup and restart.
# Used by the admin panel (Server -> Restart, Backups -> Restore).
#
#   scripts/restart.sh                       stop the running server and start it again
#   scripts/restart.sh --restore <file.db>   save the current database, put a backup back, restart
#   scripts/restart.sh --from-server --old-pid <pid> [--restore <file.db>]
#       used by the admin panel: the server answers first, then this script stops it.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
ROOT="$PWD"

FROM_SERVER=0
OLD_PID=""
RESTORE=""
while [ $# -gt 0 ]; do
  case "$1" in
    --from-server) FROM_SERVER=1; shift ;;
    --old-pid) OLD_PID="${2:-}"; shift 2 ;;
    --restore) RESTORE="${2:-}"; shift 2 ;;
    *) shift ;;
  esac
done

read_env() {
  local value
  value="$(grep -E "^[[:space:]]*(export[[:space:]]+)?$1=" .env 2>/dev/null | tail -n 1 | cut -d= -f2- | tr -d ' "'"'"'' || true)"
  printf '%s' "$value"
}
PORT="${KEYSTONE_PORT:-$(read_env KEYSTONE_PORT)}"; PORT="${PORT:-3000}"
DATA_DIR="${KEYSTONE_DATA_DIR:-$(read_env KEYSTONE_DATA_DIR)}"; DATA_DIR="${DATA_DIR:-.keystone-data}"
HEALTH_URL="http://127.0.0.1:${PORT}/api/health"
LOCK="$ROOT/target/keystone-update.lock"

port_up() { curl -sf --max-time 2 "$HEALTH_URL" >/dev/null 2>&1; }

mkdir -p "$ROOT/target"
touch "$LOCK"
cleanup() { rm -f "$LOCK"; }
trap cleanup EXIT

stop_pid() {
  local pid="$1"
  [ -z "$pid" ] && return 0
  [ "$pid" = "$$" ] && return 0
  case "$(uname -s 2>/dev/null || echo unknown)" in
    MINGW*|MSYS*|CYGWIN*)
      taskkill //PID "$pid" //F >/dev/null 2>&1 || true
      for _ in $(seq 1 20); do
        if ! tasklist //FI "PID eq $pid" 2>/dev/null | grep -q " $pid "; then return 0; fi
        sleep 0.5
      done
      ;;
    *)
      if ! kill -0 "$pid" 2>/dev/null; then return 0; fi
      kill "$pid" 2>/dev/null || true
      for _ in $(seq 1 20); do
        kill -0 "$pid" 2>/dev/null || return 0
        sleep 0.5
      done
      kill -9 "$pid" 2>/dev/null || true
      ;;
  esac
}

echo "== Stopping the Keystone server =="
if [ "$FROM_SERVER" = "1" ]; then sleep 2; fi
if [ -n "$OLD_PID" ]; then stop_pid "$OLD_PID"; fi
PID_FILE="$DATA_DIR/keystone.pid"
if [ -f "$PID_FILE" ]; then
  FILE_PID="$(tr -d '[:space:]' < "$PID_FILE" || true)"
  if [ -n "$FILE_PID" ] && [ "$FILE_PID" != "$OLD_PID" ]; then stop_pid "$FILE_PID"; fi
  rm -f "$PID_FILE"
fi
for _ in $(seq 1 20); do
  port_up || break
  sleep 0.5
done
if port_up; then
  echo "Another Keystone server still answers on $HEALTH_URL. Stop it, then try again." >&2
  exit 1
fi

if [ -n "$RESTORE" ]; then
  if [ ! -f "$RESTORE" ]; then
    echo "Backup file not found: $RESTORE" >&2
    exit 1
  fi
  LIVE="$DATA_DIR/keystone.db"
  echo "== Backing up the current database before restoring =="
  if [ -f "$LIVE" ]; then
    mkdir -p "$DATA_DIR/backups"
    cp "$LIVE" "$DATA_DIR/backups/pre-restore-$(date +%Y%m%d-%H%M%S).db"
  fi
  echo "== Restoring $(basename "$RESTORE") =="
  cp "$RESTORE" "$LIVE"
  rm -f "$LIVE-wal" "$LIVE-shm"
fi

start_server() {
  mkdir -p "$DATA_DIR"
  local bin=target/release/keystone-server
  [ -x "$bin" ] || bin=target/release/keystone-server.exe
  [ -x "$bin" ] || bin=target/release/keystone
  [ -x "$bin" ] || bin=target/release/keystone.exe
  [ -x "$bin" ] || bin=target/debug/keystone-server
  [ -x "$bin" ] || bin=target/debug/keystone-server.exe
  [ -x "$bin" ] || { echo "The Keystone server is not built yet. Run: npm run setup" >&2; return 1; }
  local data_abs log_abs err_abs
  data_abs="$(cd "$ROOT" && cd "$DATA_DIR" && pwd)"
  log_abs="$data_abs/server.log"
  err_abs="$data_abs/server.log.err"
  case "$(uname -s 2>/dev/null || echo unknown)" in
    MINGW*|MSYS*|CYGWIN*)
      local win_bin win_root win_cmd
      win_bin="$(cygpath -w "$ROOT/$bin")"
      win_root="$(cygpath -w "$ROOT")"
      win_cmd="\"$win_bin\" serve"
      KS_CMD="$win_cmd" KS_ROOT="$win_root" \
        powershell.exe -NoProfile -Command "\$r = Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{CommandLine=\$env:KS_CMD; CurrentDirectory=\$env:KS_ROOT}; if (\$r.ReturnValue -ne 0) { exit 1 }" >/dev/null || return 1
      ;;
    *)
      nohup "$ROOT/$bin" serve >> "$log_abs" 2>&1 < /dev/null &
      ;;
  esac
  return 0
}

echo "== Starting the Keystone server =="
if ! start_server; then exit 1; fi
READY=0
for _ in $(seq 1 120); do
  if port_up; then READY=1; break; fi
  sleep 0.5
done
if [ "$READY" = "1" ]; then
  rm -f "$LOCK"
  echo "Keystone is running again on http://localhost:${PORT}"
else
  rm -f "$LOCK"
  echo "The server did not answer on ${HEALTH_URL}. Check $DATA_DIR/server.log and $DATA_DIR/server.log.err." >&2
  tail -n 20 "$DATA_DIR/server.log" 2>/dev/null || true
  tail -n 20 "$DATA_DIR/server.log.err" 2>/dev/null || true
  exit 1
fi
