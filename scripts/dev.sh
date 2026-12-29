#!/usr/bin/env bash
# Development mode: Keystone API server on :3000 plus Vite with hot reload on
# http://localhost:5173 (Vite proxies /api and WebSockets to the server).
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

BIN=target/release/keystone-server
[ -x "$BIN" ] || BIN=target/release/keystone-server.exe
[ -x "$BIN" ] || BIN=target/release/keystone
[ -x "$BIN" ] || BIN=target/debug/keystone-server
[ -x "$BIN" ] || BIN=target/debug/keystone
[ -x "$BIN" ] || { echo "Run 'npm run setup' first." >&2; exit 1; }
[ -d web/node_modules ] || { echo "Run 'npm run setup' first." >&2; exit 1; }

echo "Starting Keystone API on http://localhost:3000 (used by Vite's proxy)..."
"$BIN" serve --port 3000 --web-dir web/dist --data-dir .keystone-data &
SERVER_PID=$!
trap 'kill "$SERVER_PID" 2>/dev/null || true' EXIT INT TERM

echo "Starting Vite dev server. Open http://localhost:5173"
npm --prefix web run dev
