#!/usr/bin/env bash
# Download the official Resend CLI for Keystone's email service (Linux and macOS).
# The admin panel runs this from the Email tab when the admin presses "Set up Resend".
# It installs the Resend CLI from npm into .toolchain/resend (no sudo, no global install)
# and prints one JSON line on stdout. The Keystone server then checks the API key, adds
# or verifies the sender domain with the Resend API and sends a test email.
#
#   scripts/setup-resend.sh        install (or refresh) the Resend CLI and print its path
#
# Nothing secret is needed here. The API key stays in the Keystone server database.
set -uo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
ROOT="$PWD"

json_escape() {
  printf '%s' "${1:-}" | sed 's/\\/\\\\/g; s/"/\\"/g' | tr '\n' ' '
}

case "$(uname -s 2>/dev/null || echo unknown)" in
  Linux*) PLATFORM=linux ;;
  Darwin*) PLATFORM=macos ;;
  MINGW*|MSYS*|CYGWIN*) PLATFORM=windows ;;
  *) PLATFORM=other ;;
esac

if [ "$PLATFORM" = "windows" ]; then
  printf '{"ok":true,"platform":"%s","cli_installed":false,"cli_path":"","cli_version":"","message":"The Resend CLI download is for Linux; Windows uses the Resend web API directly."}\n' "$PLATFORM"
  exit 0
fi

if ! command -v node >/dev/null 2>&1 || ! command -v npm >/dev/null 2>&1; then
  printf '{"ok":true,"platform":"%s","cli_installed":false,"cli_path":"","cli_version":"","message":"Node.js was not found, so the Resend CLI was not downloaded. Keystone still uses the Resend web API directly."}\n' "$PLATFORM"
  exit 0
fi

DIR="$ROOT/.toolchain/resend"
mkdir -p "$DIR"
LOG="$DIR/install.log"
BIN="$DIR/node_modules/.bin/resend"

if [ ! -e "$BIN" ]; then
  echo "== Downloading the Resend CLI into .toolchain/resend ==" >&2
  if ! npm install --prefix "$DIR" --no-audit --no-fund --loglevel=error resend-cli@latest >"$LOG" 2>&1; then
    REASON="$(tail -n 2 "$LOG" 2>/dev/null || true)"
    printf '{"ok":false,"platform":"%s","cli_installed":false,"cli_path":"","cli_version":"","message":"The Resend CLI download failed. %s"}\n' "$PLATFORM" "$(json_escape "$REASON")"
    echo "Resend CLI download failed:" >&2
    tail -n 5 "$LOG" >&2 2>/dev/null || true
    exit 0
  fi
fi

if [ ! -e "$BIN" ]; then
  printf '{"ok":false,"platform":"%s","cli_installed":false,"cli_path":"","cli_version":"","message":"The Resend CLI was downloaded but the resend program was not found."}\n' "$PLATFORM"
  exit 0
fi

VERSION="$(node -e "try{console.log(require(process.argv[1]).version||'')}catch{}" "$DIR/node_modules/resend-cli/package.json" 2>/dev/null | tr -d '[:space:]')"
if [ -z "$VERSION" ]; then
  VERSION="$("$BIN" --version 2>/dev/null | head -n 1 | tr -d '[:space:]' || true)"
fi
RELATIVE="${BIN#"$ROOT"/}"
printf '{"ok":true,"platform":"%s","cli_installed":true,"cli_path":"%s","cli_version":"%s","message":"Resend CLI installed in .toolchain/resend."}\n' "$PLATFORM" "$(json_escape "$RELATIVE")" "$(json_escape "$VERSION")"
