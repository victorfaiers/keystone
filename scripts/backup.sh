#!/usr/bin/env bash
# Back up every account, session and synced workspace into one file.
# Safe while Keystone is running. The newest few live in .keystone-data/backups/.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
BIN=target/release/keystone-server
[ -x "$BIN" ] || BIN=target/release/keystone-server.exe
[ -x "$BIN" ] || BIN=target/release/keystone
[ -x "$BIN" ] || BIN=target/release/keystone.exe
[ -x "$BIN" ] || BIN=target/debug/keystone-server
[ -x "$BIN" ] || BIN=target/debug/keystone-server.exe
[ -x "$BIN" ] || { echo "The Keystone server is not built yet. Run: npm run setup" >&2; exit 1; }
"$BIN" backup "$@"
