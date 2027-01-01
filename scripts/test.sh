#!/usr/bin/env bash
# Run the Rust tests, type-check and build the web client, then run the browser
# end-to-end tests when Playwright is installed.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
if [ -f "$HOME/.cargo/env" ]; then . "$HOME/.cargo/env"; fi

[ -f web/src/wasm/keystone_wasm.js ] || { echo "Run 'npm run setup' first (the WebAssembly engine is missing)." >&2; exit 1; }
[ -d web/node_modules ] || { echo "Run 'npm run setup' first (web dependencies are missing)." >&2; exit 1; }

echo "== Rust tests =="
cargo test --workspace

echo "== Web type-check =="
npm --prefix web run typecheck

echo "== Study content check =="
node scripts/check-content.mjs

echo "== AI marking calibration =="
node scripts/check-marking.mjs

echo "== Web production build =="
npm --prefix web run build

echo "== Browser end-to-end tests =="
if node -e "import('playwright').then(() => process.exit(0)).catch(() => process.exit(1))" >/dev/null 2>&1; then
  BIN=target/release/keystone-server
  [ -x "$BIN" ] || BIN=target/release/keystone-server.exe
  [ -x "$BIN" ] || BIN=target/release/keystone
  [ -x "$BIN" ] || BIN=target/debug/keystone-server
  [ -x "$BIN" ] || BIN=target/debug/keystone
  if [ -x "$BIN" ]; then
    E2E_PORT="$(node -e "const net=require('net');const s=net.createServer();s.listen(0,'127.0.0.1',()=>{console.log(s.address().port);s.close();});")"
    E2E_DATA="$(mktemp -d)"
    E2E_LOG="$(mktemp)"
    "$BIN" serve --port "$E2E_PORT" --web-dir "$PWD/web/dist" --data-dir "$E2E_DATA" >"$E2E_LOG" 2>&1 &
    E2E_SERVER_PID=$!
    cleanup_e2e() {
      kill "$E2E_SERVER_PID" 2>/dev/null || true
      rm -rf "$E2E_DATA" "$E2E_LOG"
    }
    trap cleanup_e2e EXIT
    READY=0
    for _ in $(seq 1 40); do
      if curl -sf "http://127.0.0.1:$E2E_PORT/api/health" >/dev/null 2>&1; then READY=1; break; fi
      sleep 0.5
    done
    if [ "$READY" != "1" ]; then
      echo "The browser test server did not start:" >&2
      cat "$E2E_LOG" >&2 || true
      exit 1
    fi
    KEYSTONE_URL="http://127.0.0.1:$E2E_PORT" node scripts/e2e-browser.mjs
    cleanup_e2e
    trap - EXIT
  elif [ "${KEYSTONE_REQUIRE_E2E:-0}" = "1" ]; then
    echo "Playwright is installed, but no Keystone server binary exists. Run 'npm run setup'." >&2
    exit 1
  else
    echo "Skipped: no Keystone server binary exists. Run 'npm run setup' to build it."
  fi
elif [ "${KEYSTONE_REQUIRE_E2E:-0}" = "1" ]; then
  echo "Playwright is not installed. Run: npm install --no-save --no-package-lock playwright && npx playwright install --with-deps chromium" >&2
  exit 1
else
  echo "Skipped browser tests: Playwright is not installed."
  echo "Install with: npm install --no-save --no-package-lock playwright && npx playwright install --with-deps chromium"
  echo "Set KEYSTONE_REQUIRE_E2E=1 to fail instead of skipping."
fi

echo "All checks passed."
