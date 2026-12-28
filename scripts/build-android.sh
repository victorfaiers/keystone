#!/usr/bin/env bash
# Build the Android app (APK) with Tauri 2, sign it with the stable Keystone key,
# and copy the signed APK to downloads/ so the website and the in-app updater serve it.
#
# Prerequisites:
#   - Android SDK + NDK (ANDROID_HOME and NDK_HOME / ANDROID_NDK_HOME set)
#   - Java 17 or newer, Rust with the Android target(s)
#   - Tauri Android prerequisites: https://tauri.app/start/prerequisites/#android
# Full guide: https://v2.tauri.app/start/mobile/
#
# Pass Tauri flags through, for example:  bash scripts/build-android.sh --target aarch64
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"
if [ -f "$HOME/.cargo/env" ]; then . "$HOME/.cargo/env"; fi

# Project-local Rust toolchain (installed by scripts/install-rust.sh on machines without Rust).
if [ -d "$ROOT/.toolchain/cargo/bin" ]; then
  export CARGO_HOME="$ROOT/.toolchain/cargo"
  export RUSTUP_HOME="$ROOT/.toolchain/rustup"
  export PATH="$CARGO_HOME/bin:$PATH"
fi

if [ -z "${ANDROID_HOME:-}" ] && [ -z "${NDK_HOME:-}" ] && [ -z "${ANDROID_NDK_HOME:-}" ]; then
  echo "Android SDK/NDK not found. Install Android Studio, then set ANDROID_HOME and NDK_HOME." >&2
  echo "See https://tauri.app/start/prerequisites/#android" >&2
  exit 1
fi
command -v java >/dev/null 2>&1 || { echo "Java 17 or newer is required for the Android build." >&2; exit 1; }

# The default Keystone server for the app is compiled in from web/src/serverConfig.ts
# (change it in that one place) unless KEYSTONE_MOBILE_SERVER_URL is already set.
if [ -z "${KEYSTONE_MOBILE_SERVER_URL:-}" ] && [ -f "$ROOT/web/src/serverConfig.ts" ]; then
  KEYSTONE_MOBILE_SERVER_URL="$(sed -n "s/^export const DEFAULT_SERVER_URL = '\\([^']*\\)';.*/\\1/p" "$ROOT/web/src/serverConfig.ts" | head -n 1)"
fi
export KEYSTONE_MOBILE_SERVER_URL="${KEYSTONE_MOBILE_SERVER_URL:-}"
echo "== App server compiled into the Android app: ${KEYSTONE_MOBILE_SERVER_URL:-not set (enter it in Account)} =="

if [ "${KEYSTONE_SKIP_VERSION_BUMP:-0}" != "1" ]; then
  echo "== Bumping the version (+0.01) =="
  node scripts/version.mjs --bump
fi

echo "== Preparing engine and web bundle =="
KEYSTONE_SKIP_VERSION_BUMP=1 bash scripts/setup.sh

# Guard: the bundled WASM engine must report the same version as the app. If it does not,
# the installed app shows an older version and the updater refuses the new APK as "not newer".
APP_VERSION="$(node "$ROOT/scripts/version.mjs" --show)"
WASM_BIN="$ROOT/web/src/wasm/keystone_wasm_bg.wasm"
if ! grep -aoE '0\.[0-9]+\.[0-9]+' "$WASM_BIN" 2>/dev/null | grep -qx "$APP_VERSION"; then
  echo "The web engine (WASM) does not report version $APP_VERSION. Rebuild it with: KEYSTONE_REBUILD_WASM=1 bash scripts/setup.sh" >&2
  exit 1
fi

cd apps/keystone-app
if [ ! -d node_modules ]; then
  npm install --no-audit --no-fund
fi
if [ ! -d src-tauri/gen/android ]; then
  echo "== Creating the Android project (once) =="
  npx tauri android init --ci
fi

# Cleartext HTTP + LAN permission + APK install permission + FileProvider + update plugin
# + safe-area MainActivity + launch theme/splash colours.
echo "== Applying Android patches =="
node "$ROOT/scripts/patch-android.mjs" "$ROOT/apps/keystone-app/src-tauri/gen/android"

echo "== Building the Android APK =="
# Optional target folder without spaces (the Windows NDK linker fails on paths with spaces).
if [ -n "${KEYSTONE_ANDROID_TARGET_DIR:-}" ]; then
  export CARGO_TARGET_DIR="$KEYSTONE_ANDROID_TARGET_DIR"
fi
npx tauri android build --apk "$@"

VERSION="$(node "$ROOT/scripts/version.mjs" --show)"
# Tauri 2.13 writes per-ABI builds under outputs/apk/<abi>/release/ (for example
# universal/release/app-universal-release-unsigned.apk); older versions used outputs/apk/release/.
APK_DIR="src-tauri/gen/android/app/build/outputs/apk"
APK_LIST="$(find "$APK_DIR" -maxdepth 4 -type f -name '*.apk' ! -name '*debug*' 2>/dev/null | sort || true)"
APK="$(printf '%s\n' "$APK_LIST" | grep -E 'universal|arm64|aarch64' | head -n 1 || true)"
if [ -z "$APK" ]; then
  APK="$(printf '%s\n' "$APK_LIST" | sed '/^$/d' | head -n 1 || true)"
fi
if [ -z "$APK" ]; then
  echo "No release APK was produced by tauri android build." >&2
  exit 1
fi
echo "Built unsigned APK: $APK"

# Sign with the stable Keystone key (committed in apps/keystone-app/signing/) so Android accepts
# every new APK as an update over the installed app. The same key is used locally and in CI.
SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}"
if [ -z "$SDK" ] && [ -n "${NDK_HOME:-${ANDROID_NDK_HOME:-}}" ]; then
  SDK="$(dirname "$(dirname "${NDK_HOME:-$ANDROID_NDK_HOME}")")"
fi
if [ -z "$SDK" ] || [ ! -d "$SDK/build-tools" ]; then
  echo "Android build-tools not found. Set ANDROID_HOME." >&2
  exit 1
fi
BT="$(ls "$SDK/build-tools" | sort -V | tail -n 1)"
APKSIGNER="$SDK/build-tools/$BT/apksigner"
if [ -f "$APKSIGNER.bat" ]; then APKSIGNER="$APKSIGNER.bat"; fi

KEYSTORE="${KEYSTONE_ANDROID_KEYSTORE:-$ROOT/apps/keystone-app/signing/keystone.keystore}"
KS_PASS="${KEYSTONE_KEYSTORE_PASSWORD:-keystone123}"
KEY_PASS="${KEYSTONE_KEY_PASSWORD:-$KS_PASS}"
KEY_ALIAS="${KEYSTONE_KEY_ALIAS:-keystone}"
if [ ! -f "$KEYSTORE" ]; then
  echo "Signing keystore not found: $KEYSTORE" >&2
  echo "The Keystone update key must exist at apps/keystone-app/signing/keystone.keystore." >&2
  exit 1
fi

mkdir -p "$ROOT/downloads"
APK_NAME="Keystone-${VERSION}-android.apk"
SIGNED="$ROOT/downloads/$APK_NAME"
rm -f "$ROOT"/downloads/Keystone-*-android.apk "$ROOT/downloads/Keystone-android.apk"
"$APKSIGNER" sign --ks "$KEYSTORE" --ks-key-alias "$KEY_ALIAS" \
  --ks-pass "pass:$KS_PASS" --key-pass "pass:$KEY_PASS" \
  --out "$SIGNED" "$APK"
"$APKSIGNER" verify --verbose "$SIGNED" >/dev/null
if [ ! -f "$SIGNED" ]; then
  echo "Signing failed: $SIGNED was not created." >&2
  exit 1
fi
node -e "const fs=require('fs'),crypto=require('crypto');const p=process.argv[1];const data=fs.readFileSync(p);fs.writeFileSync(process.argv[2],JSON.stringify({version:process.argv[3],file:process.argv[4],size:data.length,sha256:crypto.createHash('sha256').update(data).digest('hex'),built_at:Date.now()},null,2)+'\n');" "$SIGNED" "$ROOT/downloads/.android-release.json" "$VERSION" "$APK_NAME"
echo "Signed APK copied to downloads/$APK_NAME (v$VERSION)"
echo
echo "APK files are in apps/keystone-app/src-tauri/gen/android/app/build/outputs/apk/"
echo "Note: on Android the app works offline out of the box with every page and study file bundled."
echo "To sync your timetable, calendar, revision plan and practice data, open Account in the"
echo "app, enter your Keystone server address and sign in. AI features need that server too."
