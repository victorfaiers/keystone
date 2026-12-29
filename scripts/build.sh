#!/usr/bin/env bash
# Rebuild everything the browser/server app needs: bump the version by +0.01,
# rebuild the WASM engine, web bundle and release server binary. Safe to run
# repeatedly. Set KEYSTONE_NO_BUMP=1 to rebuild without changing the version.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
if [ "${KEYSTONE_NO_BUMP:-0}" != "1" ]; then
  node scripts/version.mjs --bump
fi
KEYSTONE_SKIP_VERSION_BUMP=1 exec bash scripts/setup.sh "$@"
