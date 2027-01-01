#!/usr/bin/env bash
# Android emulator smoke test for Keystone.
#
# Run on a booted Android emulator (or a USB device) with adb available:
#
#   bash scripts/android-smoke.sh [path/to/Keystone-<version>-android.apk]
#
# What it checks (the part of a release that CI could not check before):
#   1. The signed APK installs.
#   2. The app launches and stays in the foreground (no launch crash, no WebView crash).
#   3. The web app draws on screen, the guest desk opens, Settings -> Personalisation opens.
#   4. Notifications -> Clear all works and, when the build has it, Undo restores the list.
# A screenshot is saved to screenshots/android-emulator.png for the CI artifact.
#
# The UI drive uses `uiautomator dump`. Android WebView usually exposes the page as
# accessibility nodes, but if the device does not, the UI steps are skipped with a
# warning and docs/ANDROID-TESTING.md is the manual checklist. Launch and crash checks
# always run and always fail the build when they fail.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"
PKG="uk.keystone.study"
APK="${1:-}"

if [ -z "$APK" ]; then
  for candidate in "$ROOT"/downloads/Keystone-*-android.apk "$ROOT"/release/Keystone-*-android.apk; do
    if [ -f "$candidate" ]; then APK="$candidate"; fi
  done
fi
if [ -z "$APK" ] || [ ! -f "$APK" ]; then
  echo "No Keystone APK found. Pass one as the first argument, or run scripts/build-android.sh first." >&2
  exit 1
fi
command -v adb >/dev/null 2>&1 || { echo "adb was not found on PATH." >&2; exit 1; }
command -v python3 >/dev/null 2>&1 || { echo "python3 is required to read the UI tree." >&2; exit 1; }

FAILS=0
SKIPS=0
pass() { echo "PASS: $*"; }
skip() { echo "::warning::$*"; SKIPS=$((SKIPS + 1)); }
fail() { echo "FAIL: $*" >&2; FAILS=$((FAILS + 1)); }
note() { echo "== $*"; }

# ------------------------------------------------------------------ UI helpers
# Reads a uiautomator XML dump on stdin. Prints the centre of the first node whose
# text or content-desc matches the regex, or (with --count) the number of matches.
# When KS_UI_PACKAGE is set, only nodes belonging to that package count.
UI_FIND="/tmp/ks-ui-find.py"
cat > "$UI_FIND" <<'PY'
import os
import re
import sys
import xml.etree.ElementTree as ET

regex = sys.argv[1] if len(sys.argv) > 1 else ""
count_only = "--count" in sys.argv[2:]
wanted_pkg = os.environ.get("KS_UI_PACKAGE", "")
raw = sys.stdin.read()
start = raw.find("<?xml")
end = raw.rfind("</hierarchy>")
if start < 0 or end < 0:
    start = raw.find("<hierarchy")
    end = raw.rfind("</hierarchy>")
if start < 0 or end < 0:
    sys.exit(2)
try:
    root = ET.fromstring(raw[start:end + len("</hierarchy>")])
except ET.ParseError:
    sys.exit(2)
pat = re.compile(regex, re.I)
hits = 0
for node in root.iter("node"):
    if wanted_pkg and node.attrib.get("package", "") != wanted_pkg:
        continue
    pieces = [node.attrib.get("text", ""), node.attrib.get("content-desc", "")]
    label = " ".join(p.strip() for p in pieces if p and p.strip()).strip()
    if not label or not pat.search(label):
        continue
    if count_only:
        hits += 1
        continue
    m = re.match(r"\[(-?\d+),(-?\d+)\]\[(-?\d+),(-?\d+)\]", node.attrib.get("bounds", ""))
    if not m:
        continue
    x1, y1, x2, y2 = (int(v) for v in m.groups())
    if x2 <= x1 or y2 <= y1:
        continue
    print(f"{(x1 + x2) // 2} {(y1 + y2) // 2}")
    sys.exit(0)
if count_only:
    print(hits)
    sys.exit(0 if hits else 1)
sys.exit(1)
PY

dump_ui() {
  local attempt
  for attempt in 1 2 3; do
    if adb shell uiautomator dump /sdcard/ks-ui.xml >/dev/null 2>&1; then
      if adb shell test -s /sdcard/ks-ui.xml >/dev/null 2>&1; then
        adb shell cat /sdcard/ks-ui.xml 2>/dev/null | tr -d '\r'
        return 0
      fi
    fi
    sleep 1
  done
  return 1
}

ui_has() {
  local regex="$1" xml
  xml="$(dump_ui)" || return 1
  printf '%s' "$xml" | KS_UI_PACKAGE="$PKG" python3 "$UI_FIND" "$regex" --count >/dev/null 2>&1
}

wait_for_ui() {
  local regex="$1" timeout="${2:-12}" started
  started=$(date +%s)
  while [ $(( $(date +%s) - started )) -lt "$timeout" ]; do
    if ui_has "$regex"; then return 0; fi
    sleep 1
  done
  return 1
}

tap_ui() {
  local regex="$1" timeout="${2:-12}" started xml coords
  started=$(date +%s)
  while [ $(( $(date +%s) - started )) -lt "$timeout" ]; do
    if xml="$(dump_ui)"; then
      coords="$(printf '%s' "$xml" | KS_UI_PACKAGE="$PKG" python3 "$UI_FIND" "$regex" 2>/dev/null || true)"
      if [ -n "$coords" ]; then
        adb shell input tap $coords >/dev/null 2>&1 || true
        return 0
      fi
    fi
    sleep 1
  done
  return 1
}

screenshot() {
  local out="$1"
  mkdir -p "$(dirname "$out")"
  adb exec-out screencap -p > "$out" 2>/dev/null || true
  if [ -s "$out" ]; then
    echo "Screenshot saved: $out"
  else
    rm -f "$out"
  fi
}

check_crash_logs() {
  local crash_log logcat_log
  crash_log="$(mktemp)"
  logcat_log="$(mktemp)"
  adb logcat -d -b crash -v brief > "$crash_log" 2>/dev/null || true
  adb logcat -d -v brief > "$logcat_log" 2>/dev/null || true
  if grep -q "$PKG" "$crash_log"; then
    fail "Android crash log mentions $PKG"
    tail -n 40 "$crash_log" >&2 || true
  else
    pass "No crash in the Android crash log for $PKG"
  fi
  # A Java crash from another app on the emulator must not fail this test: only a fatal
  # exception from Keystone's own process counts.
  if grep -qE "Process: ${PKG}([ ,]|$)" "$logcat_log"; then
    fail "logcat shows a fatal exception for $PKG"
    grep -nE -B 2 -A 10 "Process: ${PKG}([ ,]|$)" "$logcat_log" | tail -n 50 >&2 || true
  else
    pass "No fatal exception for $PKG in logcat"
  fi
  if grep -qE "RenderProcessGone|render process.*(gone|crash)" "$logcat_log"; then
    fail "The Android WebView renderer crashed"
    grep -nE "RenderProcessGone|render process" "$logcat_log" | tail -n 20 >&2 || true
  fi
  rm -f "$crash_log" "$logcat_log"
}

trap 'screenshot "$ROOT/screenshots/android-emulator.png"' EXIT

# ------------------------------------------------------------------ install
note "Installing $APK"
adb wait-for-device
if [ "$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" != "1" ]; then
  echo "Waiting for the emulator to finish booting..."
  for _ in $(seq 1 60); do
    if [ "$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = "1" ]; then break; fi
    sleep 2
  done
fi
if [ "$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" != "1" ]; then
  echo "The emulator did not finish booting." >&2
  exit 1
fi
adb shell input keyevent 82 >/dev/null 2>&1 || true
# Start from a clean install so the log in screen and first-run tour behave like a new phone.
adb uninstall "$PKG" >/dev/null 2>&1 || true
if ! adb install -r -g "$APK"; then
  echo "The APK did not install." >&2
  exit 1
fi
pass "APK installed ($(basename "$APK"))"

# ------------------------------------------------------------------ launch
note "Launching $PKG"
adb logcat -c >/dev/null 2>&1 || true
adb shell am force-stop "$PKG" >/dev/null 2>&1 || true
RESOLVED="$(adb shell cmd package resolve-activity --brief "$PKG" 2>/dev/null | tr -d '\r' | tail -n 1 || true)"
echo "Launcher activity: ${RESOLVED:-unknown}"
adb shell monkey -p "$PKG" -c android.intent.category.LAUNCHER 1 >/dev/null 2>&1 || true
sleep 2
if [ -z "$(adb shell pidof "$PKG" 2>/dev/null | tr -d '\r')" ]; then
  if [ -n "$RESOLVED" ] && printf '%s' "$RESOLVED" | grep -q "/"; then
    adb shell am start -n "$RESOLVED" >/dev/null 2>&1 || true
  fi
fi

ALIVE=0
for _ in $(seq 1 30); do
  if [ -n "$(adb shell pidof "$PKG" 2>/dev/null | tr -d '\r')" ]; then ALIVE=1; break; fi
  sleep 1
done
if [ "$ALIVE" = "1" ]; then
  pass "App process is running (pid $(adb shell pidof "$PKG" | tr -d '\r'))"
else
  fail "App process is not running after launch"
fi

RESUMED=0
for _ in $(seq 1 20); do
  if adb shell dumpsys activity activities 2>/dev/null | tr -d '\r' | grep -E "mResumedActivity|topResumedActivity" | grep -q "$PKG"; then
    RESUMED=1
    break
  fi
  sleep 1
done
if [ "$RESUMED" = "1" ]; then
  pass "App activity is resumed in the foreground"
else
  fail "App activity is not in the foreground"
  adb shell dumpsys activity activities 2>/dev/null | tr -d '\r' | grep -E "mResumedActivity|topResumedActivity" >&2 || true
fi

# Give the WebView time to parse the bundled app and paint the first screen.
sleep 10
screenshot "$ROOT/screenshots/android-launch.png"

# ------------------------------------------------------------------ UI drive
UI_AVAILABLE=0
if [ "$ALIVE" = "1" ]; then
  note "Looking for the app UI"
  for _ in $(seq 1 20); do
    if ui_has "Keystone|Try it without an account|Log in|Home"; then
      UI_AVAILABLE=1
      break
    fi
    sleep 2
  done
fi

if [ "$UI_AVAILABLE" != "1" ]; then
  skip "The WebView accessibility tree was not readable on this emulator (or the app never drew). UI steps skipped; run the manual checklist in docs/ANDROID-TESTING.md."
  check_crash_logs
  if [ "$FAILS" -gt 0 ]; then exit 1; fi
  echo "Android smoke test finished with $SKIPS warning(s)."
  exit 0
fi
pass "The app UI is on screen"

# 1. First run: take the guest desk ("Try it without an account").
if tap_ui "Try it without an account" 20; then
  pass "Tapped Try it without an account"
  sleep 2
else
  echo "Info: guest button not shown (the app may already be on the desk)."
fi

dismiss_tour() {
  # The first-run tour pops up once per user: skip it so the buttons underneath are free.
  if tap_ui "Skip for now|Skip tour|Finish tour" "${1:-6}"; then
    pass "Dismissed the first-run tour"
    sleep 1
    return 0
  fi
  return 1
}
dismiss_tour 6 || true

if ! wait_for_ui "Open settings|Home|Today's focus|Good (morning|afternoon|evening)|Hello" 15; then
  fail "The home screen did not appear after leaving the login screen"
fi

# 2. Settings -> Personalisation.
SETTINGS_OPEN=0
dismiss_tour 2 || true
if tap_ui "Open settings" 12; then
  SETTINGS_OPEN=1
elif tap_ui "Open menu|Menu and account" 3; then
  if tap_ui "Settings" 6; then SETTINGS_OPEN=1; fi
fi
if [ "$SETTINGS_OPEN" = "1" ] && wait_for_ui "Personalisation" 12; then
  pass "Settings opened"
  if tap_ui "^Personalisation" 10; then
    if wait_for_ui "Theme|Accent colour|Live preview" 10; then
      pass "Personalisation tab opens"
      screenshot "$ROOT/screenshots/android-personalisation.png"
    else
      fail "Personalisation tab did not show its theme controls"
    fi
  else
    fail "Could not tap the Personalisation tab"
  fi
else
  fail "Could not open Settings"
fi
# Back closes the settings dialog (the app pushes a history entry for open overlays).
adb shell input keyevent 4 >/dev/null 2>&1 || true
sleep 2

# 3. Notifications -> Clear all (and Undo when the build has it).
open_inbox() {
  tap_ui "^Notifications" "${1:-12}" || return 1
  wait_for_ui "Clear all|You are all caught up" 10
}
if open_inbox 12; then
  pass "Notifications bell tapped"
  sleep 1
  # A fresh guest install has no notifications yet. Create one with the built-in test so
  # Clear all has something real to remove (and Undo something to restore).
  if ui_has "You are all caught up"; then
    echo "Info: the inbox is empty; sending a test notification first."
    if tap_ui "Notification settings" 8 && wait_for_ui "Send test" 10 && tap_ui "Send test" 10; then
      sleep 2
      pass "Sent a test notification"
    else
      echo "Info: could not send a test notification; Clear all may be disabled."
    fi
    # Back closes the settings panel, then reopen the inbox from the bell.
    adb shell input keyevent 4 >/dev/null 2>&1 || true
    sleep 2
    open_inbox 10 || true
    sleep 1
  fi
  if wait_for_ui "Clear all" 8; then
    if tap_ui "Clear all" 8; then
      pass "Tapped Clear all"
      # The Undo toast is short, so try it first; then clear again for the final state.
      if tap_ui "^Undo$" 4; then
        if wait_for_ui "Keystone notifications are on" 6; then
          pass "Undo restored the notification"
        else
          fail "Undo was offered but the notification did not come back"
        fi
        if tap_ui "Clear all" 6; then sleep 1; fi
      else
        echo "Info: no Undo button found (older build or the toast had already closed)."
      fi
      if wait_for_ui "All notifications cleared|You are all caught up" 8; then
        pass "Notifications were cleared"
      else
        fail "The inbox did not show the cleared state"
      fi
    else
      fail "Could not tap Clear all"
    fi
  else
    fail "Clear all was not available in the notifications inbox"
  fi
else
  fail "Could not tap the Notifications bell"
fi
screenshot "$ROOT/screenshots/android-emulator.png"

# ------------------------------------------------------------------ stability
note "Checking for crashes"
if [ -z "$(adb shell pidof "$PKG" 2>/dev/null | tr -d '\r')" ]; then
  fail "The app process is gone after the UI checks"
else
  pass "App still running at the end"
fi
check_crash_logs
adb shell dumpsys activity activities 2>/dev/null | tr -d '\r' | grep -E "mResumedActivity|topResumedActivity" | grep -q "$PKG" \
  && pass "App still in the foreground" || echo "Info: app is behind a system dialog (for example an Undo toast or permission prompt)."

if [ "$FAILS" -gt 0 ]; then
  echo "Android smoke test FAILED with $FAILS failure(s), $SKIPS warning(s)." >&2
  exit 1
fi
echo "Android smoke test passed (warning/skips: $SKIPS)."
