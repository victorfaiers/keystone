#!/usr/bin/env bash
# Update Keystone to the newest code on GitHub, rebuild everything, and restart
# the running server. Your data stays in .keystone-data (server) and in each
# browser/app workspace and is untouched.
#
#   npm run update     pull, rebuild and restart the server by hand
#   scripts/update.sh --check
#       only report if GitHub has a newer commit
#   scripts/update.sh --from-server --old-pid <pid>
#       used by Settings -> Data & updates -> Server admin. The server answers the
#       request, then this script stops it, pulls, rebuilds and starts the new one.
#
# The version comes from the repository (committed and pushed to GitHub). This
# script never bumps the version, so the checkout stays clean for the next pull.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
ROOT="$PWD"
[ -f "$HOME/.cargo/env" ] && . "$HOME/.cargo/env"
if [ -d "$PWD/.toolchain/cargo/bin" ]; then
  export CARGO_HOME="$PWD/.toolchain/cargo"
  export RUSTUP_HOME="$PWD/.toolchain/rustup"
  export PATH="$CARGO_HOME/bin:$PATH"
fi

FROM_SERVER=0
CHECK_ONLY=0
OLD_PID=""
while [ $# -gt 0 ]; do
  case "$1" in
    --from-server) FROM_SERVER=1; shift ;;
    --old-pid) OLD_PID="${2:-}"; shift 2 ;;
    --check) CHECK_ONLY=1; shift ;;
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
live_version() {
  curl -sf --max-time 2 "$HEALTH_URL" 2>/dev/null | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{try{console.log(JSON.parse(s).version||'')}catch{console.log('')}})" || true
}

# --- git: fetch the newest code first, before stopping anything ---
IS_GIT=0
if ! git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  echo "This folder is not a git checkout, so it cannot pull updates from GitHub."
  echo "Clone the project from GitHub and run this script in the clone."
  if [ "$CHECK_ONLY" = "1" ] || [ "$FROM_SERVER" = "1" ]; then exit 1; fi
else
  IS_GIT=1
  BRANCH="$(git rev-parse --abbrev-ref HEAD)"
  REMOTE="$(git config "branch.$BRANCH.remote" 2>/dev/null || echo origin)"
  MERGE="$(git config "branch.$BRANCH.merge" 2>/dev/null || echo "refs/heads/$BRANCH")"
  UPSTREAM="${REMOTE}/${MERGE#refs/heads/}"
  echo "== Fetching the latest version from $UPSTREAM =="
  git fetch --quiet --prune "$REMOTE"
  DIRTY="$(git status --porcelain --untracked-files=no)"
  if [ -n "$DIRTY" ]; then
    echo "The server folder has local changes. Clean them first (git status), then try again." >&2
    exit 1
  fi
  HEAD_SHA="$(git rev-parse HEAD)"
  UP_SHA="$(git rev-parse "$UPSTREAM")"
  if [ "$CHECK_ONLY" = "1" ]; then
    if [ "$HEAD_SHA" = "$UP_SHA" ]; then
      echo "Server is up to date (v$(node scripts/version.mjs --show))."
    else
      LATEST_VERSION="$(git show "$UPSTREAM:Cargo.toml" | sed -n '/\[workspace.package\]/,/^\[/s/^version *= *"\([^"]*\)".*/\1/p' | head -n 1)"
      echo "Update available: $(git rev-parse --short HEAD) -> $(git rev-parse --short "$UPSTREAM") (v${LATEST_VERSION:-unknown})."
    fi
    exit 0
  fi
  if [ "$FROM_SERVER" = "1" ] && [ "$HEAD_SHA" = "$UP_SHA" ]; then
    echo "Already up to date with $UPSTREAM."
    exit 0
  fi
  echo "== Pulling the latest version =="
  if ! git merge --ff-only "$UPSTREAM"; then
    echo "Could not fast-forward to $UPSTREAM. Clean or reset the server folder, then try again." >&2
    exit 1
  fi
fi

# Pause the background server runner (scripts/run-server.sh or run-server.ps1).
mkdir -p "$ROOT/target"
touch "$LOCK"
cleanup() { rm -f "$LOCK"; }
trap cleanup EXIT

# Back up all accounts and workspaces before rebuilding, so a bad update can be undone.
OLD_BIN=target/release/keystone-server
[ -x "$OLD_BIN" ] || OLD_BIN=target/release/keystone-server.exe
[ -x "$OLD_BIN" ] || OLD_BIN=target/release/keystone
[ -x "$OLD_BIN" ] || OLD_BIN=target/release/keystone.exe
[ -x "$OLD_BIN" ] || OLD_BIN=target/debug/keystone-server
[ -x "$OLD_BIN" ] || OLD_BIN=target/debug/keystone-server.exe
if [ -f "$DATA_DIR/keystone.db" ] && [ -x "$OLD_BIN" ]; then
  echo "== Backing up all accounts before the update =="
  "$OLD_BIN" backup --data-dir "$DATA_DIR" || echo "Warning: automatic backup failed. Continuing with the update." >&2
fi

stop_pid() {
  local pid="$1"
  [ -z "$pid" ] && return 0
  [ "$pid" = "$$" ] && return 0
  case "$(uname -s 2>/dev/null || echo unknown)" in
    MINGW*|MSYS*|CYGWIN*)
      # Git Bash cannot signal Windows process ids with kill, so use taskkill.
      # Do not use /T: the update script is a child of the old server.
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

echo "== Stopping the old server =="
# Give the admin page a moment to receive the reply before the server stops.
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
      local win_bin win_root win_log win_cmd
      win_bin="$(cygpath -w "$ROOT/$bin")"
      win_root="$(cygpath -w "$ROOT")"
      win_log="$(cygpath -w "$log_abs")"
      win_cmd="cmd.exe /S /c \"\"$win_bin\" serve >> \"$win_log\" 2>&1\""
      # WMI starts the server in its own session: no console window, and it survives this script.
      KS_CMD="$win_cmd" KS_ROOT="$win_root" \
        powershell.exe -NoProfile -Command "\$r = Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{CommandLine=\$env:KS_CMD; CurrentDirectory=\$env:KS_ROOT}; if (\$r.ReturnValue -ne 0) { exit 1 }" >/dev/null || return 1
      ;;
    *)
      nohup "$ROOT/$bin" serve >> "$log_abs" 2>&1 < /dev/null &
      ;;
  esac
  return 0
}

echo "== Rebuilding engine, website, web app and server =="
if ! KEYSTONE_SKIP_VERSION_BUMP=1 bash scripts/setup.sh; then
  echo "Build failed. Starting the existing server binary again..." >&2
  rm -f "$LOCK"
  start_server || true
  exit 1
fi

echo "== Starting the new server =="
if ! start_server; then exit 1; fi
READY=0
for _ in $(seq 1 120); do
  if port_up; then READY=1; break; fi
  sleep 0.5
done

NEW_VERSION="$(node scripts/version.mjs --show)"
if [ "$READY" = "1" ]; then
  LIVE_VERSION="$(live_version)"
  rm -f "$LOCK"
  echo
  echo "Keystone v${LIVE_VERSION:-$NEW_VERSION} is running on http://localhost:${PORT}"
  if [ -n "$LIVE_VERSION" ] && [ "$LIVE_VERSION" != "$NEW_VERSION" ]; then
    echo "Error: the rebuilt version is ${NEW_VERSION} but the server reports ${LIVE_VERSION}." >&2
    exit 1
  fi
  echo "Reload the website and app to get the new version. Settings -> Data & updates shows both versions."
else
  rm -f "$LOCK"
  echo "The server did not answer on ${HEALTH_URL}. Check $DATA_DIR/server.log and $DATA_DIR/server.log.err, then run: npm start" >&2
  tail -n 20 "$DATA_DIR/server.log" 2>/dev/null || true
  tail -n 20 "$DATA_DIR/server.log.err" 2>/dev/null || true
  exit 1
fi

echo
echo "Website and app: rebuilt (v${NEW_VERSION})"
if [ "$IS_GIT" = "1" ]; then
  echo "GitHub server update: ready (the checkout stays clean for the next pull)."
fi
