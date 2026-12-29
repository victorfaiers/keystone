#!/usr/bin/env bash
# Install a project-local Rust toolchain into .toolchain/ (no admin rights, no
# changes to your system). Used when `cargo` is not already installed.
# After this, scripts/setup.sh and scripts/build.sh pick it up automatically.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

TOOLCHAIN="$PWD/.toolchain"
CARGO_HOME="$TOOLCHAIN/cargo"
RUSTUP_HOME="$TOOLCHAIN/rustup"
export CARGO_HOME RUSTUP_HOME

mkdir -p "$TOOLCHAIN"
if [ -x "$CARGO_HOME/bin/cargo" ]; then
  echo "Local Rust toolchain already installed in .toolchain/."
else
  HOST="x86_64-pc-windows-gnu"
  case "$(uname -s)" in
    Linux*) HOST="x86_64-unknown-linux-gnu" ;;
    Darwin*) HOST="aarch64-apple-darwin" ;;
  esac
  URL="https://static.rust-lang.org/rustup/dist/${HOST}/rustup-init"
  [ "$HOST" = "x86_64-pc-windows-gnu" ] && URL="${URL}.exe"
  FILE="$TOOLCHAIN/rustup-init"
  if [ "$HOST" = "x86_64-pc-windows-gnu" ]; then FILE="$TOOLCHAIN/rustup-init.exe"; fi
  echo "Downloading rustup for ${HOST}..."
  curl -sSL -o "$FILE" "$URL"
  chmod +x "$FILE" 2>/dev/null || true
  "$FILE" -y --no-modify-path --default-toolchain stable --profile minimal --default-host "$HOST"
fi

export PATH="$CARGO_HOME/bin:$PATH"
if ! rustup target list --installed 2>/dev/null | grep -q '^wasm32-unknown-unknown$'; then
  echo "Adding the wasm32-unknown-unknown target..."
  rustup target add wasm32-unknown-unknown
fi
echo
echo "Rust is ready: $(rustc --version)"
echo "Now run: npm run setup"
