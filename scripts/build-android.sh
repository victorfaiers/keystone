#!/usr/bin/env bash
# Build the Android app (APK) with Tauri 2.
# Prerequisites:
#   - Android Studio (SDK + NDK), ANDROID_HOME and NDK_HOME set
#   - Java 17, Rust with the Android targets (rustup target add aarch64-linux-android armv7-linux-androideabi i686-linux-android x86_64-linux-android)
#   - Tauri Android prerequisites: https://tauri.app/start/prerequisites/#android
# Full guide: https://v2.tauri.app/start/mobile/
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
if [ -f "$HOME/.cargo/env" ]; then . "$HOME/.cargo/env"; fi

if [ -z "${ANDROID_HOME:-}" ] && [ -z "${NDK_HOME:-}" ] && [ -z "${ANDROID_NDK_HOME:-}" ]; then
  echo "Android SDK/NDK not found. Install Android Studio, then set ANDROID_HOME and NDK_HOME." >&2
  echo "See https://tauri.app/start/prerequisites/#android" >&2
  exit 1
fi
command -v java >/dev/null 2>&1 || { echo "Java 17 is required for the Android build." >&2; exit 1; }

if [ "${KEYSTONE_SKIP_VERSION_BUMP:-0}" != "1" ]; then
  echo "== Bumping the version (+0.01) =="
  node scripts/version.mjs --bump
fi

echo "== Preparing engine and web bundle =="
KEYSTONE_SKIP_VERSION_BUMP=1 bash scripts/setup.sh

cd apps/keystone-app
if [ ! -d node_modules ]; then
  npm install --no-audit --no-fund
fi
if [ ! -d src-tauri/gen/android ]; then
  echo "== Creating the Android project (once) =="
  npx tauri android init --ci
fi

# Safe-area fix: drawer WebView must sit below the status bar, camera cutout and keyboard.
# Re-applied on every build if the Android project was recreated without it.
MAIN_ACTIVITY="src-tauri/gen/android/app/src/main/java/uk/keystone/study/MainActivity.kt"
if ! grep -q "setOnApplyWindowInsetsListener" "$MAIN_ACTIVITY" 2>/dev/null; then
  echo "== Applying the Android safe-area fix (status bar, camera cutout, keyboard) =="
  mkdir -p "$(dirname "$MAIN_ACTIVITY")"
  cat > "$MAIN_ACTIVITY" <<'KOTLIN'
package uk.keystone.study

import android.os.Bundle
import android.view.View
import androidx.activity.enableEdgeToEdge
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat

class MainActivity : TauriActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    enableEdgeToEdge()
    super.onCreate(savedInstanceState)

    // Pad the WebView container by the system bars, camera cutout and keyboard so the
    // top bar and controls are never hidden behind the camera, status bar or action bar.
    val content = findViewById<View>(android.R.id.content)
    ViewCompat.setOnApplyWindowInsetsListener(content) { view, windowInsets ->
      val bars = windowInsets.getInsets(
        WindowInsetsCompat.Type.systemBars() or
          WindowInsetsCompat.Type.displayCutout() or
          WindowInsetsCompat.Type.ime()
      )
      view.setPadding(bars.left, bars.top, bars.right, bars.bottom)
      WindowInsetsCompat.CONSUMED
    }
    ViewCompat.requestApplyInsets(content)
  }
}
KOTLIN
fi

echo "== Building the Android APK =="
npx tauri android build --apk "$@"
VERSION="$(node ../../scripts/version.mjs --show)"
APK="$(find src-tauri/gen/android/app/build/outputs/apk -name '*.apk' | sort | head -n 1 || true)"
if [ -n "$APK" ]; then
  mkdir -p ../../downloads
  cp "$APK" "../../downloads/Keystone-${VERSION}-android.apk"
  echo "Copied APK to downloads/Keystone-${VERSION}-android.apk"
fi
echo
echo "APK files are in apps/keystone-app/src-tauri/gen/android/app/build/outputs/apk/"
echo "Note: on Android the app works offline out of the box with every page and study file bundled."
echo "To sync your timetable, calendar, revision plan and practice data, open Account & sync in the"
echo "app, enter your Keystone server address and sign in. AI features need that server too."
