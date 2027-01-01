#!/usr/bin/env bash
# One-command setup for Keystone: checks tools, builds the Rust->WASM study
# engine, builds the web app and compiles the Keystone server in release mode.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

[ -f "$HOME/.cargo/env" ] && . "$HOME/.cargo/env"
# Project-local Rust toolchain (installed by scripts/install-rust.sh on machines without Rust).
if [ -d "$PWD/.toolchain/cargo/bin" ]; then
  export CARGO_HOME="$PWD/.toolchain/cargo"
  export RUSTUP_HOME="$PWD/.toolchain/rustup"
  export PATH="$CARGO_HOME/bin:$PATH"
fi

say() { printf '\n\033[1;32m>\033[0m %s\n' "$*"; }
fail() { printf '\033[1;31mError:\033[0m %s\n' "$*" >&2; exit 1; }

# Every build gets a new patch version (+0.01) unless a parent script already bumped it.
if [ "${KEYSTONE_SKIP_VERSION_BUMP:-0}" != "1" ]; then
  node scripts/version.mjs --bump
fi

for cmd in node npm cargo rustc; do
  command -v "$cmd" >/dev/null 2>&1 || fail "'$cmd' is not installed. Install Node.js 20+ and Rust (https://rustup.rs), then run this again."
done

if [ ! -f .env ]; then
  cp .env.example .env
  echo "Created .env from .env.example (edit it later to add your Omniroute key)."
fi

WASM_JS=web/src/wasm/keystone_wasm.js
WASM_BIN=web/src/wasm/keystone_wasm_bg.wasm
WASM_BINDGEN_VERSION=0.2.130
CURRENT_VERSION="$(node scripts/version.mjs --show)"
NEED_WASM=0
[ -f "$WASM_JS" ] || NEED_WASM=1
[ "${KEYSTONE_REBUILD_WASM:-0}" = "1" ] && NEED_WASM=1
if [ -f "$WASM_JS" ] && find crates/keystone-core/src crates/keystone-wasm/src -name '*.rs' -newer "$WASM_JS" 2>/dev/null | grep -q .; then
  NEED_WASM=1
fi
# The WASM engine embeds keystone_core::VERSION. A version bump changes only the
# Cargo.toml files, so rebuild when the manifests are newer than the engine or
# when the engine still reports a different version.
if [ -f "$WASM_JS" ] && find Cargo.toml crates/keystone-core/Cargo.toml crates/keystone-wasm/Cargo.toml -newer "$WASM_JS" 2>/dev/null | grep -q .; then
  NEED_WASM=1
fi
if [ -f "$WASM_JS" ] && ! grep -aoE '0\.[0-9]+\.[0-9]+' "$WASM_BIN" 2>/dev/null | grep -qx "$CURRENT_VERSION"; then
  NEED_WASM=1
fi

if [ "$NEED_WASM" = "1" ]; then
  say "Building the Rust study engine for the browser (WebAssembly)"
  if ! rustup target list --installed 2>/dev/null | grep -q '^wasm32-unknown-unknown$'; then
    rustup target add wasm32-unknown-unknown
  fi
  if ! command -v wasm-bindgen >/dev/null 2>&1 || ! wasm-bindgen --version 2>/dev/null | grep -q "$WASM_BINDGEN_VERSION"; then
    say "Installing wasm-bindgen-cli $WASM_BINDGEN_VERSION (one-time, takes a minute)"
    cargo install wasm-bindgen-cli --version "$WASM_BINDGEN_VERSION" --locked --force
  fi
  cargo build -p keystone-wasm --target wasm32-unknown-unknown --release
  wasm-bindgen target/wasm32-unknown-unknown/release/keystone_wasm.wasm --out-dir web/src/wasm --target web --out-name keystone_wasm
else
  say "Rust study engine is up to date"
fi

if [ ! -d web/node_modules ] || [ web/package-lock.json -nt web/node_modules ]; then
  say "Installing web dependencies"
  if [ -f web/package-lock.json ]; then
    npm --prefix web ci --no-audit --no-fund
  else
    npm --prefix web install --no-audit --no-fund
  fi
fi

say "Updating content totals in the README and landing page"
node scripts/sync-content-stats.mjs

say "Building the web app"
npm --prefix web run build

say "Compiling the Keystone server (release)"
cargo build -p keystone-server --release

say "Setup complete"
echo "Start Keystone with:  npm start      (or: bash scripts/start.sh)"
echo "Open http://localhost:3000 in your browser."
echo "Optional AI + sync settings live in .env (Omniroute base URL, API key, port)."
