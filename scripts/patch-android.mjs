#!/usr/bin/env node
// Patch the generated Tauri Android project for Keystone.
// Run by scripts/build-android.sh after `tauri android init`. Safe to run again.
//
//   1. Block HTTP (cleartext traffic): the app talks only to https://keystone.ddnsfree.com.
//   2. Allow the app to install its own APK updates (REQUEST_INSTALL_PACKAGES).
//   3. Add UpdatePlugin.kt: the native download, verify and install plugin for auto-update (HTTPS only).
//   4. Write MainActivity.kt: edge-to-edge safe areas.
//   6. Match the Android launch theme/splash to the app colours (no white flash, no spinner).
//   7. Add the School day, Tasks and Calendar home screen widgets (WidgetPlugin.kt, providers,
//      layouts, drawables, metadata and manifest receivers).
//   8. Add BackgroundPlugin.kt: a JobScheduler job (about every 6 hours, network only, skipped
//      on low battery) that checks /api/inbox for updates, friend requests and admin alerts
//      while the app is closed, plus the notification bridge.
//   9. Add keep rules so R8 shrinking never removes the plugin classes or the job service.
//  10. Add the app icon switcher: one launcher activity-alias per colour variant, the
//      matching launcher icons (copied from src-tauri/icons/android) and AppIconPlugin.kt.
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = dirname(fileURLToPath(import.meta.url));
const project = process.argv[2] || 'apps/keystone-app/src-tauri/gen/android';
const appDir = join(project, 'app');
const manifestPath = join(appDir, 'src/main/AndroidManifest.xml');
const gradlePath = join(appDir, 'build.gradle.kts');
const resDir = join(appDir, 'src/main/res');
const mainActivityPath = join(appDir, 'src/main/java/uk/keystone/study/MainActivity.kt');
const pluginPath = join(appDir, 'src/main/java/uk/keystone/study/UpdatePlugin.kt');
const kotlinDir = join(appDir, 'src/main/java/uk/keystone/study');
const filePathsPath = join(resDir, 'xml/file_paths.xml');
// Colour variants of the app icon. Keep in step with APP_ICONS in web/src/appIcon.ts
// and the variants list in scripts/android/AppIconPlugin.kt.
const APP_ICON_VARIANTS = ['midnight', 'paper', 'amber', 'pine', 'cobalt', 'plum', 'rose'];
const aliasName = (key) => `.MainActivityIcon${key[0].toUpperCase()}${key.slice(1)}`;

function read(path) {
  return readFileSync(path, 'utf8');
}

function write(path, text) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
  console.log(`patched ${path}`);
}

function writeIfChanged(path, text) {
  if (existsSync(path) && read(path) === text) return;
  write(path, text);
}

// ------------------------------------------------------------------ Gradle
if (existsSync(gradlePath)) {
  const gradle = read(gradlePath);
  // HTTPS only: never allow cleartext (plain http) traffic in the app.
  let next = gradle.replace(
    /manifestPlaceholders\["usesCleartextTraffic"\]\s*=\s*"true"/g,
    'manifestPlaceholders["usesCleartextTraffic"] = "false"',
  );
  if (!next.includes('usesCleartextTraffic')) {
    next = next.replace(
      /(defaultConfig\s*\{)/,
      '$1\n        manifestPlaceholders["usesCleartextTraffic"] = "false"',
    );
  }
  // The closed-app inbox check uses the Android JobScheduler, so no extra library is needed.
  // Remove the WorkManager line from projects patched by older builds: its startup initializer
  // loads Room classes by name, and R8 shrinking in release builds removed them, which made
  // the app crash at launch.
  next = next.replace(/\n\s*implementation\("androidx\.work:work-runtime[^"]*"\)/g, '');
  if (next !== gradle) write(gradlePath, next);
}

// ---------------------------------------------------------------- Manifest
if (existsSync(manifestPath)) {
  let manifest = read(manifestPath);
  // Older builds asked for local network access for a home server. The app now uses the
  // public HTTPS server only, so remove that permission when patching an old project.
  manifest = manifest.replace(/\s*<uses-permission\s+android:name="android\.permission\.ACCESS_LOCAL_NETWORK"\s*\/>/g, '');
  const permissions = ['ACCESS_NETWORK_STATE', 'REQUEST_INSTALL_PACKAGES', 'RECEIVE_BOOT_COMPLETED', 'VIBRATE', 'POST_NOTIFICATIONS'];
  for (const perm of permissions) {
    if (manifest.includes(`android.permission.${perm}`)) continue;
    const line = `    <uses-permission android:name="android.permission.${perm}" />`;
    if (/<uses-permission\s+android:name="android\.permission\.INTERNET"\s*\/>/.test(manifest)) {
      manifest = manifest.replace(
        /(<uses-permission\s+android:name="android\.permission\.INTERNET"\s*\/>)/,
        `$1\n${line}`,
      );
    } else {
      manifest = manifest.replace(/(<application\b)/, `${line}\n$1`);
    }
  }
  manifest = manifest.replace(/android:usesCleartextTraffic="true"/g, 'android:usesCleartextTraffic="false"');
  if (!manifest.includes('android:usesCleartextTraffic')) {
    manifest = manifest.replace(
      /<application\b/,
      '<application\n        android:usesCleartextTraffic="false"',
    );
  }
  if (!manifest.includes('androidx.core.content.FileProvider')) {
    const provider = [
      '        <provider',
      '            android:name="androidx.core.content.FileProvider"',
      '            android:authorities="${applicationId}.fileprovider"',
      '            android:exported="false"',
      '            android:grantUriPermissions="true">',
      '            <meta-data',
      '                android:name="android.support.FILE_PROVIDER_PATHS"',
      '                android:resource="@xml/file_paths" />',
      '        </provider>',
    ].join('\n');
    manifest = manifest.replace('</application>', `${provider}\n    </application>`);
  }
  const widgetReceivers = [
    ['uk.keystone.study.TasksWidgetProvider', '@xml/widget_tasks_info', 'tasks'],
    ['uk.keystone.study.CalendarWidgetProvider', '@xml/widget_calendar_info', 'calendar'],
    ['uk.keystone.study.TimetableWidgetProvider', '@xml/widget_timetable_info', 'timetable'],
  ];
  for (const [name, info, key] of widgetReceivers) {
    if (manifest.includes(`android:name="${name}"`)) continue;
    const receiver = [
      '        <receiver',
      `            android:name="${name}"`,
      `            android:label="@string/keystone_widget_${key}_label"`,
      '            android:exported="false">',
      '            <intent-filter>',
      '                <action android:name="android.appwidget.action.APPWIDGET_UPDATE" />',
      '                <action android:name="android.intent.action.DATE_CHANGED" />',
      '                <action android:name="android.intent.action.TIME_SET" />',
      '                <action android:name="android.intent.action.TIMEZONE_CHANGED" />',
      '                <action android:name="android.intent.action.BOOT_COMPLETED" />',
      '            </intent-filter>',
      '            <meta-data',
      '                android:name="android.appwidget.provider"',
      `                android:resource="${info}" />`,
      '        </receiver>',
    ].join('\n');
    manifest = manifest.replace('</application>', `${receiver}\n    </application>`);
  }
  // Scrollable collection widgets bind these services to fill their ListView rows.
  const widgetServices = [
    'uk.keystone.study.TasksWidgetService',
    'uk.keystone.study.TimetableWidgetService',
  ];
  for (const name of widgetServices) {
    if (manifest.includes(`android:name="${name}"`)) continue;
    const service = [
      '        <service',
      `            android:name="${name}"`,
      '            android:permission="android.permission.BIND_REMOTEVIEWS"',
      '            android:exported="false" />',
    ].join('\n');
    manifest = manifest.replace('</application>', `${service}\n    </application>`);
  }
  // One lightweight receiver for the daily task reminder and for rescheduling after reboot or clock changes.
  if (!manifest.includes('uk.keystone.study.NotificationReceiver')) {
    const notifyReceiver = [
      '        <receiver',
      '            android:name="uk.keystone.study.NotificationReceiver"',
      '            android:exported="false">',
      '            <intent-filter>',
      '                <action android:name="android.intent.action.BOOT_COMPLETED" />',
      '                <action android:name="android.intent.action.TIME_SET" />',
      '                <action android:name="android.intent.action.TIMEZONE_CHANGED" />',
      '            </intent-filter>',
      '        </receiver>',
    ].join('\n');
    manifest = manifest.replace('</application>', `${notifyReceiver}\n    </application>`);
  }
  // One framework JobService for the closed-app inbox check. BIND_JOB_SERVICE is a system
  // permission, so only Android can bind to it.
  if (!manifest.includes('uk.keystone.study.KeystoneBackgroundJobService')) {
    const jobService = [
      '        <service',
      '            android:name="uk.keystone.study.KeystoneBackgroundJobService"',
      '            android:permission="android.permission.BIND_JOB_SERVICE"',
      '            android:exported="true" />',
    ].join('\n');
    manifest = manifest.replace('</application>', `${jobService}\n    </application>`);
  }
  // App icon switcher: MainActivity stays the real screen, and each colour variant is a
  // launcher activity-alias. Remove the launcher filter from MainActivity itself so only
  // the enabled alias shows; the app turns the saved alias back on at startup.
  manifest = manifest.replace(
    /(<activity\b[^>]*android:name="\.MainActivity"[^>]*>)([\s\S]*?)(<\/activity>)/,
    (all, open, body, close) =>
      open + body.replace(/<intent-filter>[\s\S]*?<\/intent-filter>/g, (filter) =>
        filter.includes('android.intent.action.MAIN') && filter.includes('android.intent.category.LAUNCHER') ? '' : filter,
      ) + close,
  );
  for (const key of APP_ICON_VARIANTS) {
    const name = aliasName(key);
    if (manifest.includes(`android:name="${name}"`)) continue;
    const enabled = key === APP_ICON_VARIANTS[0] ? 'true' : 'false';
    const alias = [
      '        <activity-alias',
      `            android:name="${name}"`,
      '            android:targetActivity=".MainActivity"',
      '            android:exported="true"',
      `            android:enabled="${enabled}"`,
      `            android:icon="@mipmap/ic_launcher_${key}"`,
      `            android:roundIcon="@mipmap/ic_launcher_${key}_round">`,
      '            <intent-filter>',
      '                <action android:name="android.intent.action.MAIN" />',
      '                <category android:name="android.intent.category.LAUNCHER" />',
      '            </intent-filter>',
      '        </activity-alias>',
    ].join('\n');
    manifest = manifest.replace('</application>', `${alias}\n    </application>`);
  }
  writeIfChanged(manifestPath, manifest);
}

// ------------------------------------------------------------- App icon resources
// Copy the generated launcher icons (default + every colour variant) into the Android res folder.
const androidIconsSrc = join(scriptDir, '..', 'apps/keystone-app/src-tauri/icons/android');
if (existsSync(androidIconsSrc) && existsSync(resDir)) {
  cpSync(androidIconsSrc, resDir, { recursive: true, force: true });
}

// ------------------------------------------------------------- FileProvider
const filePaths = `<?xml version="1.0" encoding="utf-8"?>
<paths xmlns:android="http://schemas.android.com/apk/res/android">
  <cache-path name="updates" path="." />
</paths>
`;
if (existsSync(manifestPath)) writeIfChanged(filePathsPath, filePaths);

// ------------------------------------------------------------------ Themes
writeIfChanged(
  join(resDir, 'values/keystone_colors.xml'),
  `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="keystone_paper">#F4F3EE</color>
    <color name="keystone_dark">#0F141A</color>
    <color name="keystone_widget_bg">#FCFBF6</color>
    <color name="keystone_widget_border">#DAD5C7</color>
    <color name="keystone_widget_text">#0B1B2B</color>
    <color name="keystone_widget_muted">#5F6F7B</color>
    <color name="keystone_widget_accent">#245A45</color>
    <color name="keystone_widget_on_accent">#FFFFFF</color>
    <color name="keystone_widget_danger">#B4452F</color>
    <color name="keystone_widget_chip">#DCEBE2</color>
</resources>
`,
);
writeIfChanged(
  join(resDir, 'values-night/keystone_colors.xml'),
  `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="keystone_widget_bg">#12293A</color>
    <color name="keystone_widget_border">#274454</color>
    <color name="keystone_widget_text">#F3F1E8</color>
    <color name="keystone_widget_muted">#A4B4BE</color>
    <color name="keystone_widget_accent">#8AC4A7</color>
    <color name="keystone_widget_on_accent">#0B1B2B</color>
    <color name="keystone_widget_danger">#FF9D89</color>
    <color name="keystone_widget_chip">#1D3B4C</color>
</resources>
`,
);

function themeXml(background, lightStatusBar, splash) {
  const items = [
    `        <item name="android:windowBackground">${background}</item>`,
    '        <item name="android:statusBarColor">@android:color/transparent</item>',
    '        <item name="android:navigationBarColor">@android:color/transparent</item>',
    `        <item name="android:windowLightStatusBar">${lightStatusBar}</item>`,
    '        <item name="android:windowDrawsSystemBarBackgrounds">true</item>',
    '        <item name="android:windowLayoutInDisplayCutoutMode">shortEdges</item>',
  ];
  if (splash) {
    items.push(`        <item name="android:windowSplashScreenBackground">${background}</item>`);
  }
  return `<resources xmlns:tools="http://schemas.android.com/tools">
    <!-- Keystone: dark launch window and Android 12+ splash so the app never flashes white. -->
    <style name="Theme.keystone_app" parent="Theme.Material3.DayNight.NoActionBar">
${items.join('\n')}
    </style>
</resources>
`;
}

// Keystone opens in dark mode by default, so the launch window and splash always use the dark background.
writeIfChanged(join(resDir, 'values/themes.xml'), themeXml('@color/keystone_dark', 'false', false));
writeIfChanged(join(resDir, 'values-night/themes.xml'), themeXml('@color/keystone_dark', 'false', false));
writeIfChanged(join(resDir, 'values-v31/themes.xml'), themeXml('@color/keystone_dark', 'false', true));
writeIfChanged(join(resDir, 'values-night-v31/themes.xml'), themeXml('@color/keystone_dark', 'false', true));

// ------------------------------------------------------------- MainActivity
const mainActivity = `package uk.keystone.study

import android.content.Intent
import android.os.Bundle
import android.view.View
import androidx.activity.enableEdgeToEdge
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat

class MainActivity : TauriActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    enableEdgeToEdge()
    super.onCreate(savedInstanceState)
    WidgetStore.recordLaunch(this, intent)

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

  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    setIntent(intent)
    WidgetStore.recordLaunch(this, intent)
  }
}
`;
writeIfChanged(mainActivityPath, mainActivity);

// ------------------------------------------------------------- UpdatePlugin
const plugin = `package uk.keystone.study

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.core.content.FileProvider
import app.tauri.annotation.Command
import app.tauri.annotation.InvokeArg
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors

@InvokeArg
class InstallUpdateArgs {
    lateinit var url: String
}

@TauriPlugin
class UpdatePlugin(private val activity: Activity) : Plugin(activity) {
    private val executor = Executors.newSingleThreadExecutor()

    @Command
    fun installApk(invoke: Invoke) {
        val args = invoke.parseArgs(InstallUpdateArgs::class.java)
        val url = args.url.trim()
        if (!url.startsWith("https://")) {
            invoke.reject("The update link is not valid.")
            return
        }
        executor.execute {
            try {
                val dir = File(activity.cacheDir, "updates")
                if (!dir.exists() && !dir.mkdirs()) {
                    throw RuntimeException("Could not prepare the update folder.")
                }
                val apk = File(dir, "Keystone-update.apk")
                val part = File(dir, "Keystone-update.apk.part")
                download(url, part)
                if (part.length() < 1000000L) {
                    part.delete()
                    throw RuntimeException("The downloaded update file is not a valid Keystone app.")
                }
                if (apk.exists()) apk.delete()
                if (!part.renameTo(apk)) {
                    part.inputStream().use { input -> apk.outputStream().use { output -> input.copyTo(output) } }
                    part.delete()
                }
                validate(apk)
                activity.runOnUiThread {
                    try {
                        openInstaller(apk, invoke)
                    } catch (e: Exception) {
                        invoke.reject(e.message ?: "Could not open the Android installer.")
                    }
                }
            } catch (e: Exception) {
                activity.runOnUiThread { invoke.reject(e.message ?: "Could not download the update.") }
            }
        }
    }

    private fun download(url: String, target: File) {
        var lastError: Exception? = null
        for (attempt in 1..2) {
            var connection: HttpURLConnection? = null
            try {
                if (target.exists()) target.delete()
                connection = openConnection(url, 0)
                val code = connection.responseCode
                if (code !in 200..299) {
                    throw RuntimeException("The update server returned " + code + ".")
                }
                connection.inputStream.use { input -> target.outputStream().use { output -> input.copyTo(output) } }
                connection.disconnect()
                return
            } catch (e: Exception) {
                lastError = e
                try {
                    connection?.disconnect()
                } catch (_: Exception) {
                }
                if (attempt < 2) Thread.sleep(1200)
            }
        }
        if (target.exists()) target.delete()
        throw lastError ?: RuntimeException("Could not download the update.")
    }

    private fun openConnection(url: String, hops: Int): HttpURLConnection {
        if (hops > 5) throw RuntimeException("The update link redirected too many times.")
        val connection = URL(url).openConnection() as HttpURLConnection
        connection.instanceFollowRedirects = false
        connection.connectTimeout = 20000
        connection.readTimeout = 180000
        connection.setRequestProperty("Accept", "application/vnd.android.package-archive, application/octet-stream, */*")
        connection.setRequestProperty("User-Agent", "Keystone-Android-Updater")
        connection.connect()
        val code = connection.responseCode
        if (code in 300..399) {
            val location = connection.getHeaderField("Location")
            connection.disconnect()
            if (location.isNullOrBlank()) throw RuntimeException("The update server returned an empty redirect.")
            val next = URL(URL(url), location).toString()
            if (!next.startsWith("https://")) {
                throw RuntimeException("The update link redirected to an unsupported address.")
            }
            return openConnection(next, hops + 1)
        }
        return connection
    }

    @Suppress("DEPRECATION")
    private fun validate(apk: File) {
        val archive = activity.packageManager.getPackageArchiveInfo(apk.absolutePath, 0)
            ?: throw RuntimeException("The downloaded file is not a valid Keystone app.")
        if (archive.packageName != activity.packageName) {
            throw RuntimeException("The downloaded file is not a Keystone app for this device.")
        }
        val installedInfo = try {
            activity.packageManager.getPackageInfo(activity.packageName, 0)
        } catch (e: Exception) {
            null
        }
        val installed = if (installedInfo == null) {
            0L
        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            installedInfo.longVersionCode
        } else {
            installedInfo.versionCode.toLong()
        }
        val offered = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            archive.longVersionCode
        } else {
            archive.versionCode.toLong()
        }
        if (offered <= installed) {
            throw RuntimeException("The downloaded file is not a newer Keystone app.")
        }
    }

    private fun openInstaller(apk: File, invoke: Invoke) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !activity.packageManager.canRequestPackageInstalls()) {
            val allow = Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + activity.packageName))
            allow.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            activity.startActivity(allow)
            invoke.reject("Allow Keystone to install apps in Settings, then press Update now again.")
            return
        }
        val uri = FileProvider.getUriForFile(activity, activity.packageName + ".fileprovider", apk)
        val install = Intent(Intent.ACTION_VIEW)
        install.setDataAndType(uri, "application/vnd.android.package-archive")
        install.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
        activity.startActivity(install)
        val ret = JSObject()
        ret.put("ok", true)
        invoke.resolve(ret)
    }
}
`;
writeIfChanged(pluginPath, plugin);

// ---------------------------------------------------------------- Widgets
const widgetStrings = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="keystone_widget_tasks_label">Tasks</string>
    <string name="keystone_widget_calendar_label">Calendar</string>
    <string name="keystone_widget_timetable_label">School day</string>
    <string name="keystone_widget_tasks_description">Homework and tasks due today, overdue and coming up. Scroll for later days.</string>
    <string name="keystone_widget_loading">Open Keystone to update this widget.</string>
    <string name="keystone_widget_calendar_description">Today\u2019s lessons, revision blocks and tasks, with a week strip.</string>
    <string name="keystone_widget_timetable_description">Today\u2019s school lessons, or no lessons today and the next school days. Scroll for later days.</string>
</resources>
`;
writeIfChanged(join(resDir, 'values/keystone_widgets.xml'), widgetStrings);

const widgetBg = `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android"
    android:shape="rectangle">
    <solid android:color="@color/keystone_widget_bg" />
    <corners android:radius="20dp" />
    <stroke
        android:width="1dp"
        android:color="@color/keystone_widget_border" />
</shape>
`;
writeIfChanged(join(resDir, 'drawable/widget_bg.xml'), widgetBg);

const widgetMarkBg = `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android"
    android:shape="rectangle">
    <solid android:color="@color/keystone_widget_accent" />
    <corners android:radius="6dp" />
</shape>
`;
writeIfChanged(join(resDir, 'drawable/widget_mark_bg.xml'), widgetMarkBg);

const widgetDayToday = `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android"
    android:shape="rectangle">
    <solid android:color="@color/keystone_widget_chip" />
    <corners android:radius="10dp" />
</shape>
`;
writeIfChanged(join(resDir, 'drawable/widget_day_today.xml'), widgetDayToday);

const widgetChipBg = `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android"
    android:shape="rectangle">
    <solid android:color="@color/keystone_widget_chip" />
    <corners android:radius="6dp" />
</shape>
`;
writeIfChanged(join(resDir, 'drawable/widget_chip_bg.xml'), widgetChipBg);

const widgetRowNow = `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android"
    android:shape="rectangle">
    <solid android:color="@color/keystone_widget_chip" />
    <corners android:radius="8dp" />
</shape>
`;
writeIfChanged(join(resDir, 'drawable/widget_row_now.xml'), widgetRowNow);

function widgetHeader(title) {
  return `    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:gravity="center_vertical"
        android:orientation="horizontal">

        <TextView
            android:layout_width="20dp"
            android:layout_height="20dp"
            android:background="@drawable/widget_mark_bg"
            android:gravity="center"
            android:text="K"
            android:textColor="@color/keystone_widget_on_accent"
            android:textSize="11sp"
            android:textStyle="bold" />

        <TextView
            android:id="@+id/widget_title"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:layout_marginStart="6dp"
            android:maxLines="1"
            android:text="${title}"
            android:textColor="@color/keystone_widget_text"
            android:textSize="13.5sp"
            android:textStyle="bold" />

        <TextView
            android:id="@+id/widget_meta"
            android:layout_width="0dp"
            android:layout_height="wrap_content"
            android:layout_marginStart="6dp"
            android:layout_weight="1"
            android:ellipsize="end"
            android:gravity="end"
            android:maxLines="1"
            android:textColor="@color/keystone_widget_muted"
            android:textSize="11sp" />
    </LinearLayout>`;
}

function widgetEmptyViews(topMargin) {
  return `    <TextView
        android:id="@+id/widget_empty"
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:layout_marginTop="${topMargin}"
        android:textColor="@color/keystone_widget_text"
        android:textSize="13.5sp"
        android:textStyle="bold"
        android:visibility="gone" />

    <TextView
        android:id="@+id/widget_empty_sub"
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:layout_marginTop="3dp"
        android:ellipsize="end"
        android:maxLines="2"
        android:textColor="@color/keystone_widget_muted"
        android:textSize="11sp"
        android:visibility="gone" />

    <TextView
        android:id="@+id/widget_more"
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:layout_marginTop="4dp"
        android:ellipsize="end"
        android:maxLines="1"
        android:textColor="@color/keystone_widget_muted"
        android:textSize="10.5sp"
        android:visibility="gone" />`;
}

function widgetListLayout(title) {
  return `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@+id/widget_root"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="@drawable/widget_bg"
    android:orientation="vertical"
    android:paddingStart="13dp"
    android:paddingEnd="8dp"
    android:paddingTop="13dp"
    android:paddingBottom="9dp">

${widgetHeader(title)}

    <ListView
        android:id="@+id/widget_list"
        android:layout_width="match_parent"
        android:layout_height="0dp"
        android:layout_marginTop="4dp"
        android:layout_weight="1"
        android:divider="@null"
        android:dividerHeight="0dp"
        android:fadeScrollbars="false"
        android:listSelector="@android:color/transparent"
        android:overScrollMode="ifContentScrolls"
        android:scrollbarStyle="outsideOverlay"
        android:scrollbars="vertical" />

    <TextView
        android:id="@+id/widget_empty"
        android:layout_width="match_parent"
        android:layout_height="0dp"
        android:layout_weight="1"
        android:gravity="center"
        android:paddingStart="5dp"
        android:paddingEnd="5dp"
        android:text="@string/keystone_widget_loading"
        android:textColor="@color/keystone_widget_muted"
        android:textSize="12.5sp"
        android:visibility="gone" />
</LinearLayout>
`;
}
writeIfChanged(join(resDir, 'layout/widget_tasks.xml'), widgetListLayout('Tasks'));
writeIfChanged(join(resDir, 'layout/widget_timetable.xml'), widgetListLayout('School day'));

// Day heading / status row for the scrollable School day and Tasks widgets.
const widgetDayRow = `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@+id/row_wrap"
    android:layout_width="match_parent"
    android:layout_height="wrap_content"
    android:orientation="vertical"
    android:paddingStart="2dp"
    android:paddingEnd="2dp"
    android:paddingTop="7dp"
    android:paddingBottom="2dp">

    <TextView
        android:id="@+id/row_day_title"
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:ellipsize="end"
        android:maxLines="1"
        android:textColor="@color/keystone_widget_text"
        android:textSize="12sp"
        android:textStyle="bold" />

    <TextView
        android:id="@+id/row_day_sub"
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:layout_marginTop="1dp"
        android:ellipsize="end"
        android:maxLines="2"
        android:textColor="@color/keystone_widget_muted"
        android:textSize="10.5sp" />
</LinearLayout>
`;
writeIfChanged(join(resDir, 'layout/widget_day_row.xml'), widgetDayRow);

const widgetLessonRow = `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@+id/row_wrap"
    android:layout_width="match_parent"
    android:layout_height="wrap_content"
    android:gravity="center_vertical"
    android:orientation="horizontal"
    android:paddingStart="2dp"
    android:paddingEnd="2dp"
    android:paddingTop="3dp"
    android:paddingBottom="3dp">

    <TextView
        android:id="@+id/row_time"
        android:layout_width="40dp"
        android:layout_height="wrap_content"
        android:maxLines="1"
        android:textColor="@color/keystone_widget_accent"
        android:textSize="11sp"
        android:textStyle="bold" />

    <TextView
        android:id="@+id/row_dot"
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:layout_marginStart="3dp"
        android:text="&#9679;"
        android:textColor="@color/keystone_widget_accent"
        android:textSize="8sp" />

    <TextView
        android:id="@+id/row_title"
        android:layout_width="0dp"
        android:layout_height="wrap_content"
        android:layout_marginStart="5dp"
        android:layout_weight="1"
        android:ellipsize="end"
        android:maxLines="1"
        android:textColor="@color/keystone_widget_text"
        android:textSize="12.5sp"
        android:textStyle="bold" />

    <TextView
        android:id="@+id/row_sub"
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:layout_marginStart="6dp"
        android:ellipsize="end"
        android:maxLines="1"
        android:maxWidth="96dp"
        android:textColor="@color/keystone_widget_muted"
        android:textSize="10.5sp" />
</LinearLayout>
`;
writeIfChanged(join(resDir, 'layout/widget_lesson_row.xml'), widgetLessonRow);

const widgetTaskRow = `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@+id/row_wrap"
    android:layout_width="match_parent"
    android:layout_height="wrap_content"
    android:gravity="center_vertical"
    android:orientation="horizontal"
    android:paddingTop="4dp"
    android:paddingBottom="4dp">

    <TextView
        android:id="@+id/row_dot"
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:text="&#9679;"
        android:textColor="@color/keystone_widget_accent"
        android:textSize="9sp" />

    <LinearLayout
        android:layout_width="0dp"
        android:layout_height="wrap_content"
        android:layout_marginStart="7dp"
        android:layout_weight="1"
        android:orientation="vertical">

        <LinearLayout
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:gravity="center_vertical"
            android:orientation="horizontal">

            <TextView
                android:id="@+id/row_title"
                android:layout_width="0dp"
                android:layout_height="wrap_content"
                android:layout_weight="1"
                android:ellipsize="end"
                android:maxLines="1"
                android:textColor="@color/keystone_widget_text"
                android:textSize="12.5sp"
                android:textStyle="bold" />

            <TextView
                android:id="@+id/row_week"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:layout_marginStart="5dp"
                android:background="@drawable/widget_chip_bg"
                android:ellipsize="end"
                android:maxLines="1"
                android:paddingStart="5dp"
                android:paddingEnd="5dp"
                android:paddingTop="1dp"
                android:paddingBottom="1dp"
                android:textColor="@color/keystone_widget_accent"
                android:textSize="9sp"
                android:textStyle="bold"
                android:visibility="gone" />
        </LinearLayout>

        <TextView
            android:id="@+id/row_sub"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="1dp"
            android:ellipsize="end"
            android:maxLines="1"
            android:textColor="@color/keystone_widget_muted"
            android:textSize="10sp" />
    </LinearLayout>

    <TextView
        android:id="@+id/row_meta"
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:layout_marginStart="6dp"
        android:ellipsize="end"
        android:maxLines="1"
        android:textColor="@color/keystone_widget_muted"
        android:textSize="10.5sp" />
</LinearLayout>
`;
writeIfChanged(join(resDir, 'layout/widget_task_row.xml'), widgetTaskRow);

const widgetEventRow = `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:layout_width="match_parent"
    android:layout_height="wrap_content"
    android:gravity="center_vertical"
    android:orientation="horizontal"
    android:paddingTop="3dp"
    android:paddingBottom="3dp">

    <TextView
        android:id="@+id/row_time"
        android:layout_width="64dp"
        android:layout_height="wrap_content"
        android:ellipsize="end"
        android:maxLines="1"
        android:textColor="@color/keystone_widget_muted"
        android:textSize="9.5sp" />

    <TextView
        android:id="@+id/row_dot"
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:text="&#9679;"
        android:textColor="@color/keystone_widget_accent"
        android:textSize="9sp" />

    <LinearLayout
        android:layout_width="0dp"
        android:layout_height="wrap_content"
        android:layout_marginStart="5dp"
        android:layout_weight="1"
        android:orientation="vertical">

        <TextView
            android:id="@+id/row_title"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:ellipsize="end"
            android:maxLines="1"
            android:textColor="@color/keystone_widget_text"
            android:textSize="12sp"
            android:textStyle="bold" />

        <TextView
            android:id="@+id/row_sub"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:ellipsize="end"
            android:maxLines="1"
            android:textColor="@color/keystone_widget_muted"
            android:textSize="10sp" />
    </LinearLayout>
</LinearLayout>
`;
writeIfChanged(join(resDir, 'layout/widget_event_row.xml'), widgetEventRow);

const weekCells = Array.from({ length: 7 }, (_, i) => `        <LinearLayout
            android:id="@+id/week_cell_${i}"
            android:layout_width="0dp"
            android:layout_height="wrap_content"
            android:layout_weight="1"
            android:gravity="center_horizontal"
            android:orientation="vertical"
            android:paddingTop="3dp"
            android:paddingBottom="3dp">

            <TextView
                android:id="@+id/week_weekday_${i}"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:textColor="@color/keystone_widget_muted"
                android:textSize="9sp" />

            <TextView
                android:id="@+id/week_day_${i}"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:textColor="@color/keystone_widget_text"
                android:textSize="12sp"
                android:textStyle="bold" />

            <TextView
                android:id="@+id/week_dot_${i}"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:text="&#8226;"
                android:textColor="@color/keystone_widget_accent"
                android:textSize="10sp"
                android:visibility="invisible" />
        </LinearLayout>`).join('\n');

const widgetCalendarLayout = `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@+id/widget_root"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="@drawable/widget_bg"
    android:orientation="vertical"
    android:padding="13dp">

${widgetHeader('Calendar')}

    <LinearLayout
        android:id="@+id/widget_week"
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:layout_marginTop="4dp"
        android:orientation="horizontal">
${weekCells}
    </LinearLayout>

    <LinearLayout
        android:id="@+id/widget_rows"
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:layout_marginTop="2dp"
        android:orientation="vertical" />

${widgetEmptyViews('4dp')}
</LinearLayout>
`;
writeIfChanged(join(resDir, 'layout/widget_calendar.xml'), widgetCalendarLayout);

function widgetInfo(description, layout, minWidth, minHeight, minResizeWidth, minResizeHeight, cellsWide, cellsHigh) {
  return `<?xml version="1.0" encoding="utf-8"?>
<appwidget-provider xmlns:android="http://schemas.android.com/apk/res/android"
    android:description="@string/${description}"
    android:initialLayout="@layout/${layout}"
    android:minWidth="${minWidth}dp"
    android:minHeight="${minHeight}dp"
    android:minResizeWidth="${minResizeWidth}dp"
    android:minResizeHeight="${minResizeHeight}dp"
    android:previewLayout="@layout/${layout}"
    android:resizeMode="horizontal|vertical"
    android:targetCellWidth="${cellsWide}"
    android:targetCellHeight="${cellsHigh}"
    android:updatePeriodMillis="1800000"
    android:widgetCategory="home_screen" />
`;
}
writeIfChanged(
  join(resDir, 'xml/widget_tasks_info.xml'),
  widgetInfo('keystone_widget_tasks_description', 'widget_tasks', 250, 120, 180, 90, 4, 2),
);
writeIfChanged(
  join(resDir, 'xml/widget_calendar_info.xml'),
  widgetInfo('keystone_widget_calendar_description', 'widget_calendar', 250, 180, 200, 140, 4, 3),
);
writeIfChanged(
  join(resDir, 'xml/widget_timetable_info.xml'),
  widgetInfo('keystone_widget_timetable_description', 'widget_timetable', 250, 110, 180, 80, 4, 2),
);

const widgetStore = `package uk.keystone.study

import android.content.Context
import android.content.Intent

// Shared storage for the widget snapshot and the page to open after a widget tap.
object WidgetStore {
    const val ROUTE_EXTRA = "keystone_route"
    private const val PREFS = "keystone_widgets"
    private const val KEY_DATA = "data_json"
    private const val KEY_ROUTE = "launch_route"

    private fun prefs(context: Context) = context.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    fun saveData(context: Context, json: String) {
        prefs(context).edit().putString(KEY_DATA, json).apply()
    }

    fun readData(context: Context): String = prefs(context).getString(KEY_DATA, "") ?: ""

    fun recordLaunch(context: Context, intent: Intent?) {
        val route = intent?.getStringExtra(ROUTE_EXTRA)?.trim().orEmpty()
        if (route.isNotEmpty()) prefs(context).edit().putString(KEY_ROUTE, route).apply()
    }

    fun takeLaunchRoute(context: Context): String {
        val route = prefs(context).getString(KEY_ROUTE, "") ?: ""
        if (route.isNotEmpty()) prefs(context).edit().remove(KEY_ROUTE).apply()
        return route
    }
}
`;
writeIfChanged(join(kotlinDir, 'WidgetStore.kt'), widgetStore);

const widgetPlugin = `package uk.keystone.study

import android.app.Activity
import android.os.Build
import app.tauri.annotation.Command
import app.tauri.annotation.InvokeArg
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin

@InvokeArg
class SaveWidgetArgs {
    lateinit var dataJson: String
}

@InvokeArg
class PinWidgetArgs {
    lateinit var name: String
}

@TauriPlugin
class WidgetPlugin(private val activity: Activity) : Plugin(activity) {
    @Command
    fun saveWidgetData(invoke: Invoke) {
        val args = invoke.parseArgs(SaveWidgetArgs::class.java)
        val json = args.dataJson
        if (json.length > 1_500_000) {
            invoke.reject("The widget data is too large.")
            return
        }
        try {
            WidgetStore.saveData(activity, json)
            WidgetRenderer.updateAll(activity)
            val ret = JSObject()
            ret.put("ok", true)
            invoke.resolve(ret)
        } catch (e: Exception) {
            invoke.reject(e.message ?: "Could not save the widget data.")
        }
    }

    @Command
    fun launchRoute(invoke: Invoke) {
        try {
            val ret = JSObject()
            ret.put("route", WidgetStore.takeLaunchRoute(activity))
            invoke.resolve(ret)
        } catch (e: Exception) {
            invoke.reject(e.message ?: "Could not read the widget launch page.")
        }
    }

    @Command
    fun pinWidget(invoke: Invoke) {
        val args = invoke.parseArgs(PinWidgetArgs::class.java)
        val cls = when (args.name.trim()) {
            "tasks" -> TasksWidgetProvider::class.java
            "calendar" -> CalendarWidgetProvider::class.java
            "timetable" -> TimetableWidgetProvider::class.java
            else -> {
                invoke.reject("Unknown widget.")
                return
            }
        }
        try {
            val ret = JSObject()
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                val manager = android.appwidget.AppWidgetManager.getInstance(activity)
                val component = android.content.ComponentName(activity, cls)
                val requested = manager.requestPinAppWidget(component, null, null)
                ret.put("requested", requested)
                if (!requested) ret.put("message", "Long-press your home screen and choose Widgets, then Keystone.")
            } else {
                ret.put("requested", false)
                ret.put("message", "Long-press your home screen and choose Widgets, then Keystone.")
            }
            invoke.resolve(ret)
        } catch (e: Exception) {
            invoke.reject(e.message ?: "Could not add the widget.")
        }
    }
}
`;
writeIfChanged(join(kotlinDir, 'WidgetPlugin.kt'), widgetPlugin);

const widgetProviders = `package uk.keystone.study

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.content.Intent
import android.os.Bundle

// All three widgets share the same refresh logic. The system delivers updates, date and
// time changes, and boot events to each provider, which redraws every Keystone widget.
open class KeystoneWidgetProvider : AppWidgetProvider() {
    override fun onUpdate(context: Context, appWidgetManager: AppWidgetManager, appWidgetIds: IntArray) {
        WidgetRenderer.updateAll(context)
    }

    override fun onAppWidgetOptionsChanged(context: Context, appWidgetManager: AppWidgetManager, appWidgetId: Int, newOptions: Bundle) {
        WidgetRenderer.updateAll(context)
    }

    override fun onReceive(context: Context, intent: Intent) {
        super.onReceive(context, intent)
        val action = intent.action
        if (action == Intent.ACTION_DATE_CHANGED ||
            action == Intent.ACTION_TIME_CHANGED ||
            action == Intent.ACTION_TIMEZONE_CHANGED ||
            action == Intent.ACTION_BOOT_COMPLETED) {
            WidgetRenderer.updateAll(context)
        }
    }
}

class TasksWidgetProvider : KeystoneWidgetProvider()
class CalendarWidgetProvider : KeystoneWidgetProvider()
class TimetableWidgetProvider : KeystoneWidgetProvider()
`;
writeIfChanged(join(kotlinDir, 'WidgetProviders.kt'), widgetProviders);

const widgetServicesKt = `package uk.keystone.study

import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.view.View
import android.widget.RemoteViews
import android.widget.RemoteViewsService
import androidx.core.content.ContextCompat
import org.json.JSONArray
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale

// Scrollable rows for the Tasks and School day widgets. Each factory turns the saved
// snapshot into a flat list of day headings and rows, so the widget scrolls down to later
// school days and to tasks that are due later.

data class WidgetRow(
    val layout: Int,
    val title: String,
    val sub: String = "",
    val time: String = "",
    val meta: String = "",
    val week: String = "",
    val color: Int = 0,
    val isHeader: Boolean = false,
    val muted: Boolean = false,
    val highlight: Boolean = false,
    val tone: Int = 0,
    val route: String = "home",
)

abstract class KeystoneListFactory(protected val context: Context) : RemoteViewsService.RemoteViewsFactory {
    protected val rows = ArrayList<WidgetRow>()
    protected val accent: Int = ContextCompat.getColor(context, R.color.keystone_widget_accent)
    protected val muted: Int = ContextCompat.getColor(context, R.color.keystone_widget_muted)
    protected val text: Int = ContextCompat.getColor(context, R.color.keystone_widget_text)
    protected val danger: Int = ContextCompat.getColor(context, R.color.keystone_widget_danger)

    protected fun snapshot(): JSONObject? {
        val raw = WidgetStore.readData(context)
        if (raw.isBlank()) return null
        return try {
            JSONObject(raw)
        } catch (e: Exception) {
            null
        }
    }

    protected fun parseColor(value: String?, fallback: Int): Int {
        if (value.isNullOrBlank()) return fallback
        return try {
            Color.parseColor(value.trim())
        } catch (e: Exception) {
            fallback
        }
    }

    protected fun parseDay(key: String): Date? {
        return try {
            val format = SimpleDateFormat("yyyy-MM-dd", Locale.UK)
            format.isLenient = false
            format.parse(key)
        } catch (e: Exception) {
            null
        }
    }

    protected fun formatDay(date: Date, pattern: String): String = SimpleDateFormat(pattern, Locale.UK).format(date)

    protected fun dayLabel(key: String): String {
        val date = parseDay(key) ?: return key
        return formatDay(date, "EEE d MMM")
    }

    protected fun minutesOf(hhmm: String): Int {
        val parts = hhmm.split(":")
        if (parts.size < 2) return -1
        val h = parts[0].trim().toIntOrNull() ?: return -1
        val m = parts[1].trim().toIntOrNull() ?: return -1
        return h * 60 + m
    }

    protected fun nowMinutes(now: Date): Int {
        val calendar = Calendar.getInstance()
        calendar.time = now
        return calendar.get(Calendar.HOUR_OF_DAY) * 60 + calendar.get(Calendar.MINUTE)
    }

    // Due label plus tone: 2 = overdue, 1 = today, 0 = later.
    protected fun dueLabel(due: String, now: Date): Pair<String, Int>? {
        if (due.isBlank()) return null
        val dueDate = parseDay(due) ?: return Pair(due, 0)
        val today = Calendar.getInstance()
        today.time = now
        today.set(Calendar.HOUR_OF_DAY, 0)
        today.set(Calendar.MINUTE, 0)
        today.set(Calendar.SECOND, 0)
        today.set(Calendar.MILLISECOND, 0)
        val diff = Math.round((dueDate.time - today.time.time) / 86400000.0).toInt()
        return when {
            diff < 0 -> Pair("Overdue", 2)
            diff == 0 -> Pair("Today", 1)
            diff == 1 -> Pair("Tomorrow", 0)
            else -> Pair(formatDay(dueDate, "EEE d MMM"), 0)
        }
    }

    protected fun addHeader(title: String, sub: String, route: String, highlight: Boolean = false) {
        rows.add(WidgetRow(R.layout.widget_day_row, title, sub = sub, isHeader = true, highlight = highlight, route = route))
    }

    protected abstract fun buildRows(now: Date)

    override fun onCreate() {}

    override fun onDestroy() {}

    override fun onDataSetChanged() {
        rows.clear()
        buildRows(Date())
    }

    override fun getCount(): Int = rows.size

    override fun getViewAt(position: Int): RemoteViews? {
        val row = rows.getOrNull(position) ?: return null
        val views = RemoteViews(context.packageName, row.layout)
        if (row.isHeader) {
            views.setTextViewText(R.id.row_day_title, row.title)
            if (row.sub.isBlank()) {
                views.setViewVisibility(R.id.row_day_sub, View.GONE)
            } else {
                views.setViewVisibility(R.id.row_day_sub, View.VISIBLE)
                views.setTextViewText(R.id.row_day_sub, row.sub)
            }
            if (row.highlight) views.setInt(R.id.row_wrap, "setBackgroundResource", R.drawable.widget_row_now)
        } else if (row.layout == R.layout.widget_lesson_row) {
            views.setTextViewText(R.id.row_time, row.time)
            views.setTextViewText(R.id.row_title, row.title)
            if (row.sub.isBlank()) {
                views.setViewVisibility(R.id.row_sub, View.GONE)
            } else {
                views.setViewVisibility(R.id.row_sub, View.VISIBLE)
                views.setTextViewText(R.id.row_sub, row.sub)
            }
            views.setTextColor(R.id.row_dot, if (row.color != 0) row.color else accent)
            views.setTextColor(R.id.row_time, if (row.muted) muted else accent)
            views.setTextColor(R.id.row_title, if (row.muted) muted else text)
            if (row.highlight) views.setInt(R.id.row_wrap, "setBackgroundResource", R.drawable.widget_row_now)
        } else {
            views.setTextViewText(R.id.row_title, row.title)
            if (row.week.isBlank()) {
                views.setViewVisibility(R.id.row_week, View.GONE)
            } else {
                views.setViewVisibility(R.id.row_week, View.VISIBLE)
                views.setTextViewText(R.id.row_week, row.week)
            }
            if (row.sub.isBlank()) {
                views.setViewVisibility(R.id.row_sub, View.GONE)
            } else {
                views.setViewVisibility(R.id.row_sub, View.VISIBLE)
                views.setTextViewText(R.id.row_sub, row.sub)
            }
            views.setTextColor(R.id.row_dot, if (row.color != 0) row.color else accent)
            if (row.meta.isBlank()) {
                views.setViewVisibility(R.id.row_meta, View.GONE)
            } else {
                views.setViewVisibility(R.id.row_meta, View.VISIBLE)
                views.setTextViewText(R.id.row_meta, row.meta)
                views.setTextColor(R.id.row_meta, when (row.tone) {
                    2 -> danger
                    1 -> accent
                    else -> muted
                })
            }
        }
        val fill = Intent().putExtra(WidgetStore.ROUTE_EXTRA, row.route)
        views.setOnClickFillInIntent(R.id.row_wrap, fill)
        return views
    }

    override fun getLoadingView(): RemoteViews? = null

    override fun getViewTypeCount(): Int = 3

    override fun getItemId(position: Int): Long = position.toLong()

    override fun hasStableIds(): Boolean = false
}

// Tasks: due and overdue first, then later tasks grouped by the day they are due.
class TasksWidgetFactory(context: Context) : KeystoneListFactory(context) {
    override fun buildRows(now: Date) {
        val snap = snapshot()
        if (snap == null) {
            addHeader("Open Keystone to load your tasks.", "", "tasks")
            return
        }
        val array = snap.optJSONArray("tasks") ?: JSONArray()
        val todayKey = formatDay(now, "yyyy-MM-dd")
        val dueNow = ArrayList<JSONObject>()
        val later = ArrayList<JSONObject>()
        var overdue = 0
        var todayCount = 0
        for (i in 0 until array.length()) {
            val item = array.optJSONObject(i) ?: continue
            val due = item.optString("due", "")
            if (due.isBlank()) continue
            if (due <= todayKey) {
                dueNow.add(item)
                if (due < todayKey) overdue += 1 else todayCount += 1
            } else {
                later.add(item)
            }
        }
        if (dueNow.isEmpty()) {
            val hasAny = snap.optBoolean("hasAnyTasks", false)
            if (later.isNotEmpty()) {
                val next = later[0]
                val due = dueLabel(next.optString("due", ""), now)?.first ?: next.optString("due", "")
                addHeader("Nothing due today", "Next: " + next.optString("title", "Task") + " · " + due, "tasks")
            } else {
                addHeader(
                    if (hasAny) "Nothing due today" else "No tasks yet",
                    if (hasAny) "No overdue homework." else "Add homework in Keystone.",
                    "tasks",
                )
            }
        } else {
            val parts = ArrayList<String>()
            if (overdue > 0) parts.add(overdue.toString() + " overdue")
            if (todayCount > 0) parts.add(todayCount.toString() + " today")
            addHeader("Due now", parts.joinToString(" · "), "tasks", highlight = overdue > 0)
            for (task in dueNow) addTask(task, now)
        }
        var lastDay = ""
        for (task in later) {
            val due = task.optString("due", "")
            if (due != lastDay) {
                lastDay = due
                val count = later.count { it.optString("due", "") == due }
                val label = dueLabel(due, now)?.first ?: dayLabel(due)
                addHeader(label, count.toString() + " " + (if (count == 1) "task" else "tasks"), "tasks")
            }
            addTask(task, now)
        }
    }

    private fun addTask(task: JSONObject, now: Date) {
        val subject = task.optString("subject", "")
        val listName = task.optString("list", "")
        val priority = task.optString("priority", "")
        val details = ArrayList<String>()
        if (subject.isNotBlank()) details.add(subject)
        if (listName.isNotBlank() && listName != subject && listName != "Brain dump") details.add(listName)
        if (priority == "high") details.add("High priority")
        val due = dueLabel(task.optString("due", ""), now)
        rows.add(
            WidgetRow(
                layout = R.layout.widget_task_row,
                title = task.optString("title", "Task"),
                sub = details.joinToString(" · "),
                meta = due?.first ?: "",
                week = task.optString("week", ""),
                color = parseColor(task.optString("color", ""), accent),
                tone = due?.second ?: 0,
                route = "tasks",
            ),
        )
    }
}

// School day: today's lessons, or "No lessons today" and the next school day, then the
// next two weeks of school days with lessons, each with its own heading.
class TimetableWidgetFactory(context: Context) : KeystoneListFactory(context) {
    override fun buildRows(now: Date) {
        val snap = snapshot()
        if (snap == null) {
            addHeader("Open Keystone to load your school day.", "", "timetable")
            return
        }
        val school = snap.optJSONObject("school")
        if (school == null || !school.optBoolean("hasCalendar", false)) {
            addHeader("Add your school timetable", "Import your school calendar in Keystone Settings, then lessons show here.", "timetable")
            return
        }
        if (!school.optBoolean("enabled", true)) {
            addHeader("Timetable is off", "Turn the school timetable on in Keystone settings.", "timetable")
            return
        }
        val today = school.optJSONArray("lessons") ?: JSONArray()
        val upcoming = school.optJSONArray("upcoming") ?: JSONArray()
        val next = school.optJSONObject("next")
        val todayKey = formatDay(now, "yyyy-MM-dd")
        if (today.length() == 0) {
            val sub = if (next != null) {
                val nextLessons = next.optJSONArray("lessons") ?: JSONArray()
                val word = if (nextLessons.length() == 1) "lesson" else "lessons"
                "Next school day: " + dayLabel(next.optString("date", "")) + " · " + nextLessons.length().toString() + " " + word
            } else {
                "No school lessons in the next two weeks."
            }
            addHeader("No lessons today", sub, "timetable")
        } else {
            val nowMin = nowMinutes(now)
            var currentIdx = -1
            var nextIdx = -1
            for (i in 0 until today.length()) {
                val item = today.optJSONObject(i) ?: continue
                val start = minutesOf(item.optString("start", ""))
                val end = minutesOf(item.optString("end", ""))
                if (start >= 0 && end > start && nowMin >= start && nowMin < end) currentIdx = i
                if (start > nowMin && nextIdx == -1) nextIdx = i
            }
            val currentItem = if (currentIdx >= 0) today.optJSONObject(currentIdx) else null
            val nextItem = if (nextIdx >= 0) today.optJSONObject(nextIdx) else null
            val count = today.length().toString()
            val sub = when {
                currentItem != null -> "Now: " + currentItem.optString("title", "") + " · ends " + currentItem.optString("end", "")
                nextItem != null -> count + " lessons · next " + nextItem.optString("start", "")
                else -> count + " lessons · finished"
            }
            addHeader("Today · " + dayLabel(todayKey), sub, "timetable")
            for (i in 0 until today.length()) {
                val lesson = today.optJSONObject(i) ?: continue
                val room = lesson.optString("room", "")
                val tag = when (i) {
                    currentIdx -> "Now"
                    nextIdx -> "Next"
                    else -> ""
                }
                val parts = ArrayList<String>()
                if (room.isNotBlank()) parts.add(room)
                if (tag.isNotBlank()) parts.add(tag)
                val finished = if (currentIdx >= 0) i < currentIdx else if (nextIdx >= 0) i < nextIdx else true
                rows.add(
                    WidgetRow(
                        layout = R.layout.widget_lesson_row,
                        title = lesson.optString("title", ""),
                        sub = parts.joinToString(" · "),
                        time = lesson.optString("start", ""),
                        color = parseColor(lesson.optString("color", ""), accent),
                        muted = finished,
                        highlight = i == currentIdx,
                        route = "timetable",
                    ),
                )
            }
        }
        for (d in 0 until upcoming.length()) {
            val day = upcoming.optJSONObject(d) ?: continue
            val lessons = day.optJSONArray("lessons") ?: JSONArray()
            if (lessons.length() == 0) continue
            val dateKey = day.optString("date", "")
            val first = lessons.optJSONObject(0)
            val firstText = if (first != null && first.optString("start", "").isNotBlank()) " · starts " + first.optString("start", "") else ""
            val word = if (lessons.length() == 1) "lesson" else "lessons"
            val isNext = today.length() == 0 && d == 0
            val prefix = if (isNext) "Next school day · " else ""
            addHeader(prefix + dayLabel(dateKey), lessons.length().toString() + " " + word + firstText, "timetable", highlight = isNext)
            for (i in 0 until lessons.length()) {
                val lesson = lessons.optJSONObject(i) ?: continue
                rows.add(
                    WidgetRow(
                        layout = R.layout.widget_lesson_row,
                        title = lesson.optString("title", ""),
                        sub = lesson.optString("room", ""),
                        time = lesson.optString("start", ""),
                        color = parseColor(lesson.optString("color", ""), accent),
                        route = "timetable",
                    ),
                )
            }
        }
    }
}

class TasksWidgetService : RemoteViewsService() {
    override fun onGetViewFactory(intent: Intent): RemoteViewsFactory = TasksWidgetFactory(applicationContext)
}

class TimetableWidgetService : RemoteViewsService() {
    override fun onGetViewFactory(intent: Intent): RemoteViewsFactory = TimetableWidgetFactory(applicationContext)
}
`;
writeIfChanged(join(kotlinDir, 'WidgetServices.kt'), widgetServicesKt);

const widgetRenderer = `package uk.keystone.study

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.os.Build
import android.util.Log
import android.view.View
import android.widget.RemoteViews
import androidx.core.content.ContextCompat
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale
import org.json.JSONArray
import org.json.JSONObject

// Draws the School day, Tasks and Calendar widgets from the snapshot saved by the web app.
object WidgetRenderer {
    private const val TAG = "KeystoneWidgets"

    fun updateAll(context: Context) {
        try {
            val manager = AppWidgetManager.getInstance(context)
            val snapshot = loadSnapshot(context)
            val now = Date()
            for (id in widgetIds(manager, context, TasksWidgetProvider::class.java)) {
                try {
                    updateTasks(context, manager, id, snapshot, now)
                } catch (e: Exception) {
                    Log.w(TAG, "Could not update the Tasks widget", e)
                }
            }
            for (id in widgetIds(manager, context, CalendarWidgetProvider::class.java)) {
                try {
                    updateCalendar(context, manager, id, snapshot, now)
                } catch (e: Exception) {
                    Log.w(TAG, "Could not update the Calendar widget", e)
                }
            }
            for (id in widgetIds(manager, context, TimetableWidgetProvider::class.java)) {
                try {
                    updateTimetable(context, manager, id, snapshot, now)
                } catch (e: Exception) {
                    Log.w(TAG, "Could not update the School day widget", e)
                }
            }
        } catch (e: Exception) {
            Log.w(TAG, "Could not update the widgets", e)
        }
    }

    private fun widgetIds(manager: AppWidgetManager, context: Context, cls: Class<*>): IntArray {
        return try {
            manager.getAppWidgetIds(ComponentName(context, cls))
        } catch (e: Exception) {
            IntArray(0)
        }
    }

    private fun loadSnapshot(context: Context): JSONObject? {
        val raw = WidgetStore.readData(context)
        if (raw.isBlank()) return null
        return try {
            JSONObject(raw)
        } catch (e: Exception) {
            Log.w(TAG, "Could not read the widget snapshot", e)
            null
        }
    }

    private fun minHeight(manager: AppWidgetManager, id: Int, fallback: Int): Int {
        return try {
            val height = manager.getAppWidgetOptions(id).getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 0)
            if (height > 0) height else fallback
        } catch (e: Exception) {
            fallback
        }
    }

    private fun openApp(context: Context, route: String, requestCode: Int): PendingIntent {
        val intent = Intent(context, MainActivity::class.java).apply {
            putExtra(WidgetStore.ROUTE_EXTRA, route)
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP)
        }
        val flags = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        } else {
            PendingIntent.FLAG_UPDATE_CURRENT
        }
        return PendingIntent.getActivity(context, requestCode, intent, flags)
    }

    private fun parseColor(value: String?, fallback: Int): Int {
        if (value.isNullOrBlank()) return fallback
        return try {
            Color.parseColor(value.trim())
        } catch (e: Exception) {
            fallback
        }
    }

    private fun formatDay(date: Date, pattern: String): String {
        return SimpleDateFormat(pattern, Locale.UK).format(date)
    }

    private fun startOfDay(date: Date): Date {
        val calendar = Calendar.getInstance()
        calendar.time = date
        calendar.set(Calendar.HOUR_OF_DAY, 0)
        calendar.set(Calendar.MINUTE, 0)
        calendar.set(Calendar.SECOND, 0)
        calendar.set(Calendar.MILLISECOND, 0)
        return calendar.time
    }

    private fun parseDay(key: String): Date? {
        return try {
            val format = SimpleDateFormat("yyyy-MM-dd", Locale.UK)
            format.isLenient = false
            format.parse(key)
        } catch (e: Exception) {
            null
        }
    }

    private fun dayLabel(key: String): String {
        val date = parseDay(key) ?: return key
        return formatDay(date, "EEE d MMM")
    }

    private fun minutesOf(hhmm: String): Int {
        val parts = hhmm.split(":")
        if (parts.size < 2) return -1
        val h = parts[0].trim().toIntOrNull() ?: return -1
        val m = parts[1].trim().toIntOrNull() ?: return -1
        return h * 60 + m
    }

    private fun nowMinutes(now: Date): Int {
        val calendar = Calendar.getInstance()
        calendar.time = now
        return calendar.get(Calendar.HOUR_OF_DAY) * 60 + calendar.get(Calendar.MINUTE)
    }

    private fun dueInfo(due: String, now: Date): Pair<String, Int>? {
        if (due.isBlank()) return null
        val dueDate = parseDay(due) ?: return Pair(due, 0)
        val today = startOfDay(now)
        val diff = Math.round((dueDate.time - today.time) / 86400000.0).toInt()
        return when {
            diff < 0 -> Pair("Overdue", 2)
            diff == 0 -> Pair("Today", 1)
            diff == 1 -> Pair("Tomorrow", 0)
            else -> Pair(formatDay(dueDate, "EEE d MMM"), 0)
        }
    }

    private fun setEmpty(views: RemoteViews, title: String, sub: String) {
        views.removeAllViews(R.id.widget_rows)
        views.setViewVisibility(R.id.widget_more, View.GONE)
        views.setViewVisibility(R.id.widget_empty, View.VISIBLE)
        views.setTextViewText(R.id.widget_empty, title)
        if (sub.isBlank()) {
            views.setViewVisibility(R.id.widget_empty_sub, View.GONE)
        } else {
            views.setViewVisibility(R.id.widget_empty_sub, View.VISIBLE)
            views.setTextViewText(R.id.widget_empty_sub, sub)
        }
    }

    private fun hideEmpty(views: RemoteViews) {
        views.setViewVisibility(R.id.widget_empty, View.GONE)
        views.setViewVisibility(R.id.widget_empty_sub, View.GONE)
        views.setViewVisibility(R.id.widget_more, View.GONE)
    }

    // Collection widgets use a mutable click template: each row fills in the page to open.
    private fun listTemplate(context: Context, route: String, requestCode: Int): PendingIntent {
        val intent = Intent(context, MainActivity::class.java).apply {
            putExtra(WidgetStore.ROUTE_EXTRA, route)
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP)
        }
        val flags = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_MUTABLE
        } else {
            PendingIntent.FLAG_UPDATE_CURRENT
        }
        return PendingIntent.getActivity(context, requestCode, intent, flags)
    }

    private fun attachList(context: Context, views: RemoteViews, id: Int, service: Class<*>, snapshot: JSONObject?, route: String) {
        val stamp = snapshot?.optLong("updatedAt", 0L) ?: 0L
        val uri = android.net.Uri.parse("keystone://widget/" + route + "/" + id.toString() + "/" + stamp.toString())
        val intent = Intent(context, service).apply {
            putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id)
            this.data = uri
        }
        views.setRemoteAdapter(R.id.widget_list, intent)
        views.setEmptyView(R.id.widget_list, R.id.widget_empty)
        views.setPendingIntentTemplate(R.id.widget_list, listTemplate(context, route, id * 10 + 5))
        views.setOnClickPendingIntent(R.id.widget_root, openApp(context, route, id * 10 + 1))
    }

    private fun updateTasks(context: Context, manager: AppWidgetManager, id: Int, snapshot: JSONObject?, now: Date) {
        val views = RemoteViews(context.packageName, R.layout.widget_tasks)
        attachList(context, views, id, TasksWidgetService::class.java, snapshot, "tasks")
        if (snapshot == null) {
            views.setTextViewText(R.id.widget_meta, "")
            manager.updateAppWidget(id, views)
            manager.notifyAppWidgetViewDataChanged(id, R.id.widget_list)
            return
        }
        val tasks = snapshot.optJSONArray("tasks") ?: JSONArray()
        val todayKey = formatDay(now, "yyyy-MM-dd")
        var overdueCount = 0
        var todayCount = 0
        var laterCount = 0
        for (i in 0 until tasks.length()) {
            val item = tasks.optJSONObject(i) ?: continue
            val due = item.optString("due", "")
            if (due.isBlank()) continue
            when {
                due < todayKey -> overdueCount += 1
                due == todayKey -> todayCount += 1
                else -> laterCount += 1
            }
        }
        val metaParts = ArrayList<String>()
        if (overdueCount > 0) metaParts.add(overdueCount.toString() + " overdue")
        if (todayCount > 0) metaParts.add(todayCount.toString() + " today")
        if (laterCount > 0) metaParts.add(laterCount.toString() + " later")
        views.setTextViewText(R.id.widget_meta, if (metaParts.isEmpty()) "All clear" else metaParts.joinToString(" · "))
        manager.updateAppWidget(id, views)
        manager.notifyAppWidgetViewDataChanged(id, R.id.widget_list)
    }

    private fun buildEventRow(context: Context, item: JSONObject, emptyTimeLabel: String): RemoteViews {
        val row = RemoteViews(context.packageName, R.layout.widget_event_row)
        val start = item.optString("start", "")
        val end = item.optString("end", "")
        val kind = item.optString("kind", "")
        val timeText = when {
            start.isNotEmpty() && end.isNotEmpty() -> start + "–" + end
            start.isNotEmpty() -> start
            kind == "task" -> emptyTimeLabel
            else -> ""
        }
        if (timeText.isEmpty()) {
            row.setViewVisibility(R.id.row_time, View.GONE)
        } else {
            row.setViewVisibility(R.id.row_time, View.VISIBLE)
            row.setTextViewText(R.id.row_time, timeText)
        }
        row.setTextViewText(R.id.row_title, item.optString("title", ""))
        val subtitle = item.optString("subtitle", "")
        if (subtitle.isBlank()) {
            row.setViewVisibility(R.id.row_sub, View.GONE)
        } else {
            row.setViewVisibility(R.id.row_sub, View.VISIBLE)
            row.setTextViewText(R.id.row_sub, subtitle)
        }
        val fallback = ContextCompat.getColor(context, R.color.keystone_widget_accent)
        row.setTextColor(R.id.row_dot, parseColor(item.optString("color", ""), fallback))
        return row
    }

    private fun updateCalendar(context: Context, manager: AppWidgetManager, id: Int, snapshot: JSONObject?, now: Date) {
        val views = RemoteViews(context.packageName, R.layout.widget_calendar)
        views.setOnClickPendingIntent(R.id.widget_root, openApp(context, "timetable", id * 10 + 2))
        views.setTextViewText(R.id.widget_meta, formatDay(now, "EEE d MMM"))
        val rowCount = ((minHeight(manager, id, 180) - 112) / 36).coerceIn(1, 6)

        val counts = HashMap<String, Int>()
        val dayArray = snapshot?.optJSONObject("calendar")?.optJSONArray("days")
        if (dayArray != null) {
            for (i in 0 until dayArray.length()) {
                val day = dayArray.optJSONObject(i) ?: continue
                val date = day.optString("date", "")
                if (date.isNotEmpty()) counts[date] = day.optInt("count", 0)
            }
        }

        val todayKey = formatDay(now, "yyyy-MM-dd")
        val week = Calendar.getInstance()
        week.time = startOfDay(now)
        val offset = (week.get(Calendar.DAY_OF_WEEK) - Calendar.MONDAY + 7) % 7
        week.add(Calendar.DAY_OF_MONTH, -offset)
        val cellIds = intArrayOf(
            R.id.week_cell_0, R.id.week_cell_1, R.id.week_cell_2, R.id.week_cell_3,
            R.id.week_cell_4, R.id.week_cell_5, R.id.week_cell_6,
        )
        val weekdayIds = intArrayOf(
            R.id.week_weekday_0, R.id.week_weekday_1, R.id.week_weekday_2, R.id.week_weekday_3,
            R.id.week_weekday_4, R.id.week_weekday_5, R.id.week_weekday_6,
        )
        val dayIds = intArrayOf(
            R.id.week_day_0, R.id.week_day_1, R.id.week_day_2, R.id.week_day_3,
            R.id.week_day_4, R.id.week_day_5, R.id.week_day_6,
        )
        val dotIds = intArrayOf(
            R.id.week_dot_0, R.id.week_dot_1, R.id.week_dot_2, R.id.week_dot_3,
            R.id.week_dot_4, R.id.week_dot_5, R.id.week_dot_6,
        )
        val weekdays = arrayOf("M", "T", "W", "T", "F", "S", "S")
        for (i in 0..6) {
            val key = formatDay(week.time, "yyyy-MM-dd")
            views.setTextViewText(weekdayIds[i], weekdays[i])
            views.setTextViewText(dayIds[i], week.get(Calendar.DAY_OF_MONTH).toString())
            views.setViewVisibility(dotIds[i], if ((counts[key] ?: 0) > 0) View.VISIBLE else View.INVISIBLE)
            if (key == todayKey) {
                views.setInt(cellIds[i], "setBackgroundResource", R.drawable.widget_day_today)
            } else {
                views.setInt(cellIds[i], "setBackgroundColor", Color.TRANSPARENT)
            }
            week.add(Calendar.DAY_OF_MONTH, 1)
        }

        views.removeAllViews(R.id.widget_rows)
        views.setViewVisibility(R.id.widget_more, View.GONE)
        if (snapshot == null) {
            setEmpty(views, "Open Keystone to load your calendar.", "")
            manager.updateAppWidget(id, views)
            return
        }
        val todayItems = ArrayList<JSONObject>()
        var nextDate = ""
        var nextCount = 0
        val agendaArray = snapshot.optJSONObject("calendar")?.optJSONArray("agenda")
        if (agendaArray != null) {
            for (i in 0 until agendaArray.length()) {
                val item = agendaArray.optJSONObject(i) ?: continue
                val date = item.optString("date", "")
                if (date == todayKey) {
                    todayItems.add(item)
                } else if (date > todayKey) {
                    if (nextDate.isBlank()) nextDate = date
                    if (date == nextDate) nextCount += 1
                }
            }
        }
        if (todayItems.isEmpty()) {
            val sub = if (nextDate.isNotBlank()) {
                "Next: " + dayLabel(nextDate) + " · " + nextCount.toString() + " " + (if (nextCount == 1) "item" else "items")
            } else {
                "Your week is clear."
            }
            setEmpty(views, "Nothing planned today.", sub)
            manager.updateAppWidget(id, views)
            return
        }
        hideEmpty(views)
        for (item in todayItems.take(rowCount)) {
            views.addView(R.id.widget_rows, buildEventRow(context, item, "Due"))
        }
        val hidden = todayItems.size - rowCount
        if (hidden > 0) {
            views.setViewVisibility(R.id.widget_more, View.VISIBLE)
            views.setTextViewText(R.id.widget_more, "+" + hidden.toString() + " more today")
        }
        manager.updateAppWidget(id, views)
    }

    private fun updateTimetable(context: Context, manager: AppWidgetManager, id: Int, snapshot: JSONObject?, now: Date) {
        val views = RemoteViews(context.packageName, R.layout.widget_timetable)
        attachList(context, views, id, TimetableWidgetService::class.java, snapshot, "timetable")
        views.setTextViewText(R.id.widget_meta, formatDay(now, "EEE d MMM"))
        manager.updateAppWidget(id, views)
        manager.notifyAppWidgetViewDataChanged(id, R.id.widget_list)
    }
}
`;
writeIfChanged(join(kotlinDir, 'WidgetRenderer.kt'), widgetRenderer);

// ------------------------------------------------------------- Notifications
// Smart, battery-friendly notifications: NotificationPlugin.kt posts notifications sent by
// the web app while it runs, and ONE inexact repeating alarm posts the daily task digest.
// No foreground service, no polling and no wake-locks. The Kotlin source lives in
// scripts/android/next to this script so it stays easy to read.
writeIfChanged(join(resDir, 'drawable/ic_stat_keystone.xml'), read(join(scriptDir, 'android/ic_stat_keystone.xml')));
writeIfChanged(join(kotlinDir, 'NotificationPlugin.kt'), read(join(scriptDir, 'android/NotificationPlugin.kt')));

// ------------------------------------------------------------- Background (JobScheduler)
// One periodic JobScheduler job, about every 6 hours, with network + not-low-battery
// constraints. It polls GET /api/inbox and posts a notification only when something is new.
writeIfChanged(join(kotlinDir, 'BackgroundPlugin.kt'), read(join(scriptDir, 'android/BackgroundPlugin.kt')));

// ------------------------------------------------------------- App icon switcher
// Switches the enabled launcher activity-alias when the student picks a colour variant.
writeIfChanged(join(kotlinDir, 'AppIconPlugin.kt'), read(join(scriptDir, 'android/AppIconPlugin.kt')));

// ------------------------------------------------------------- Keep rules (R8)
// Release builds shrink and rename code. Tauri creates the plugin classes by name from Rust,
// Jackson fills the argument classes by field name, and Android creates the JobService and the
// receivers from the manifest. Keep all of them so a release build never loses them.
const keepRules = `# Keystone: native plugin classes, argument classes and manifest components are loaded by name.
-keep class uk.keystone.study.BackgroundPlugin { *; }
-keep class uk.keystone.study.BackgroundConfigureArgs { *; }
-keep class uk.keystone.study.KeystoneBackgroundJobService { *; }
-keep class uk.keystone.study.NotificationPlugin { *; }
-keep class uk.keystone.study.NotifySendArgs { *; }
-keep class uk.keystone.study.NotifyScheduleArgs { *; }
-keep class uk.keystone.study.NotificationReceiver { *; }
-keep class uk.keystone.study.UpdatePlugin { *; }
-keep class uk.keystone.study.InstallUpdateArgs { *; }
-keep class uk.keystone.study.AppIconPlugin { *; }
-keep class uk.keystone.study.SetAppIconArgs { *; }
-keep class uk.keystone.study.WidgetPlugin { *; }
-keep class uk.keystone.study.SaveWidgetArgs { *; }
-keep class uk.keystone.study.PinWidgetArgs { *; }
-keep class uk.keystone.study.KeystoneWidgetProvider { *; }
-keep class uk.keystone.study.TasksWidgetProvider { *; }
-keep class uk.keystone.study.CalendarWidgetProvider { *; }
-keep class uk.keystone.study.TimetableWidgetProvider { *; }
-keep class uk.keystone.study.TasksWidgetService { *; }
-keep class uk.keystone.study.TimetableWidgetService { *; }
`;
writeIfChanged(join(appDir, 'keystone-keep.pro'), keepRules);

console.log('Android project patches applied.');
