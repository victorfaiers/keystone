# Android testing before release

The Android APK is built and signed in CI, but a green build does not prove the app opens.
This page lists the automated emulator check and the short manual checklist to run on a
real phone before an APK is announced to students.

## Automated emulator check (CI)

The `Release Keystone` workflow (`.github/workflows/release.yml`) has a job called
**Android emulator smoke test**. It runs after the `android` job on every tag and on
manual runs:

1. Builds a signed **x86_64** APK from the same commit (the release APK is arm64-only,
   so the x86_64 emulator cannot install it; the source, signing key and Android patches
   are identical).
2. Boots an Android 14 (API 34) Pixel 6 emulator.
3. Installs the APK and launches it.
4. Fails if the process is not running, the activity is not in the foreground, a crash
   appears in the crash log, a `FATAL EXCEPTION` names `uk.keystone.study`, or the
   WebView renderer crashes.
5. Drives the app through the accessibility tree when the emulator exposes it:
   **Try it without an account** → dismiss the tour → **Open settings** →
   **Personalisation** → back → **Notifications** → **Clear all** (and **Undo** if
   shown). A failure in these steps fails the job.
6. Saves screenshots as the `android-emulator` workflow artifact
   (`screenshots/android-*.png`).

If Android WebView does not expose its page to `uiautomator` on the runner, the UI steps
are skipped with a warning and the job still checks launch and crashes. Treat that as a
signal to do the manual checklist below.

The emulator job is not a dependency of the GitHub Release job, so a flaky emulator
cannot block a release — but do not tell students to update until the check has passed
or the manual checklist below is done.

### Run the smoke script locally

On a booted emulator or a USB-connected phone with adb:

```bash
bash scripts/build-android.sh --target x86_64   # emulator build
bash scripts/android-smoke.sh downloads/Keystone-<version>-android.apk
```

The APK path is optional; the script looks in `downloads/` and `release/` first.
A real phone needs an arm64 APK (`bash scripts/build-android.sh --target aarch64`).

## Manual checklist (real phone)

Do this before a release that changes the Android shell, plugins, permissions,
`targetSdk`, the web bundle's start-up path, notifications, the updater or app icons.
Use a fresh install (`adb uninstall uk.keystone.study` first) on at least one real phone.

### Install and open
- [ ] The signed APK installs without a warning about an unknown or mismatched signer.
- [ ] The app opens to the log in screen with no crash, blank screen or white flash.
- [ ] **Try it without an account** opens the guest desk straight away.
- [ ] The one-time tour appears, explains Home, Plan, Timer, Study, Practice and More, and
      can be skipped. Relaunching does not show it again; Settings or Help can replay it.

### Navigation
- [ ] The bottom bar shows six tabs: **Home, Plan, Timer, Study, Practice, More**.
- [ ] Each tab opens its page and is highlighted. On a 360 px wide phone no label is cut off.
- [ ] Home shows today's focus and plan. Plan shows calendar, tasks and RAG previews.
      Timer shows the Pomodoro timer and music. Study shows organisers, flashcards, videos,
      notes and model answers. Practice shows exam questions, AI quiz, essay practice,
      past papers, timing and targets. More shows AI tools, extras and settings.
- [ ] Opening a sub-page shows the Back arrow; the hardware/gesture Back button returns
      to the parent page, then closes an open dialog, then goes Home.
- [ ] The status bar and gesture bar never cover the top bar or the bottom tabs (test a
      phone with a notch or cut-out, and test landscape).

### Personalisation and app icon
- [ ] Settings → Personalisation changes theme, accent colour, text size and corners with
      no flicker or lost state.
- [ ] Colour-blind mode adds letters (R / A / G) beside RAG colours on the RAG tracker,
      subject pages and progress views.
- [ ] App icon picker lists the colour variants; choosing one changes the launcher icon
      after a few seconds. The choice survives a force-stop and relaunch.

### Notifications and Clear all
- [ ] The bell shows the unread count; the inbox opens and lists notifications.
- [ ] **Mark all read** empties the list and the bell count drops to zero.
- [ ] **Clear all** empties the list, shows “All notifications cleared.” and the toast has
      **Undo**; pressing Undo within the toast time restores the same items and bell count.
- [ ] **Send test notification** shows a system notification (allow the permission when
      asked) and adds an inbox item.
- [ ] Quiet hours and category switches still save after leaving the screen.

### Updates
- [ ] When a newer version is on the server, the top bar shows the Update button, the
      in-app updater downloads the APK, verifies it and starts the installer.
- [ ] A web browser tab left open shows “New version ready — Reload” after a release and
      reloading loads the new logo and version.
- [ ] Admin → Server shows **Update after release** (off by default). When on, the server
      checks GitHub, backs up the database, rebuilds and restarts without a manual press.

### Offline and data
- [ ] Turn on airplane mode, force-stop the app and open it again: the desk opens with
      saved work, and the offline banner is shown for online-only features (AI, sync).
- [ ] Review a card, complete a task and finish a practice question offline; all three are
      still there after a relaunch, and sync when the connection returns.
- [ ] Sign-in on the phone restores the account workspace.

### Widgets and extras
- [ ] Add the School day, Tasks and Calendar widgets; each shows current data and tapping
      it opens the right page.
- [ ] Taking a photo/choosing a file (avatar, paper import) opens the system picker and
      returns to the app.

### If something fails
Record the phone model, Android version, app version, the exact steps, a screenshot, and
`adb logcat -d -b crash` output, then fix it before release.
