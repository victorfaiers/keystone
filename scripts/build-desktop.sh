#!/usr/bin/env bash
# Build the Windows/macOS/Linux desktop app with Tauri 2.
# Prerequisites: Rust, Node.js, and the Tauri system dependencies for your OS:
#   Windows: Microsoft C++ Build Tools + WebView2 (already on Windows 10/11)
#   https://tauri.app/start/prerequisites/
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
if [ -f "$HOME/.cargo/env" ]; then . "$HOME/.cargo/env"; fi

if [ "${KEYSTONE_SKIP_VERSION_BUMP:-0}" != "1" ]; then
  echo "== Bumping the version (+0.01) =="
  node scripts/version.mjs --bump
fi

echo "== Preparing engine, web bundle and server =="
KEYSTONE_SKIP_VERSION_BUMP=1 bash scripts/setup.sh

echo "== Building the desktop app (Tauri) =="
cd apps/keystone-app
if [ ! -d node_modules ]; then
  npm install --no-audit --no-fund
fi
npx tauri build "$@"
echo
echo "Installers are in apps/keystone-app/src-tauri/target/release/bundle/"
