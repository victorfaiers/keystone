#!/usr/bin/env bash
# Restore all accounts and workspaces from a backup file made by scripts/backup.sh.
# Stop Keystone first (Ctrl+C in its window), then run: npm run restore -- --from <file>
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
BIN=target/release/keystone-server
[ -x "$BIN" ] || BIN=target/release/keystone-server.exe
[ -x "$BIN" ] || BIN=target/release/keystone
[ -x "$BIN" ] || BIN=target/release/keystone.exe
[ -x "$BIN" ] || BIN=target/debug/keystone-server
[ -x "$BIN" ] || BIN=target/debug/keystone-server.exe
[ -x "$BIN" ] || { echo "The Keystone server is not built yet. Run: npm run setup" >&2; exit 1; }
"$BIN" restore "$@"
