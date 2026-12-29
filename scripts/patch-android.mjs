#!/usr/bin/env node
// Patch the generated Tauri Android project for Keystone.
// Run by scripts/build-android.sh after `tauri android init`. Safe to run again.
//
//   1. Allow HTTP to the Keystone server in release builds (cleartext traffic).
//   2. Allow the app to install its own APK updates (REQUEST_INSTALL_PACKAGES).
//   3. Allow access to the local network (the Keystone server on the LAN) on Android 17+.
//   4. Add UpdatePlugin.kt: the native download, verify and install plugin for auto-update.
//   5. Write MainActivity.kt: edge-to-edge safe areas and the local network permission request.
//   6. Match the Android launch theme/splash to the app colours (no white flash, no spinner).
//   7. Add the Tasks, Calendar and Timetable home screen widgets (WidgetPlugin.kt, providers,
//      layouts, drawables, metadata and manifest receivers).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const project = process.argv[2] || 'apps/keystone-app/src-tauri/gen/android';
const appDir = join(project, 'app');
const manifestPath = join(appDir, 'src/main/AndroidManifest.xml');
const gradlePath = join(appDir, 'build.gradle.kts');
const resDir = join(appDir, 'src/main/res');
const mainActivityPath = join(appDir, 'src/main/java/uk/keystone/study/MainActivity.kt');
const pluginPath = join(appDir, 'src/main/java/uk/keystone/study/UpdatePlugin.kt');
const kotlinDir = join(appDir, 'src/main/java/uk/keystone/study');
const filePathsPath = join(resDir, 'xml/file_paths.xml');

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
  let next = gradle.replace(
    /manifestPlaceholders\["usesCleartextTraffic"\]\s*=\s*"false"/g,
    'manifestPlaceholders["usesCleartextTraffic"] = "true"',
  );
  if (!next.includes('usesCleartextTraffic')) {
    next = next.replace(
      /(defaultConfig\s*\{)/,
      '$1\n        manifestPlaceholders["usesCleartextTraffic"] = "true"',
    );
  }
  if (next !== gradle) write(gradlePath, next);
}

// ---------------------------------------------------------------- Manifest
if (existsSync(manifestPath)) {
  let manifest = read(manifestPath);
  const permissions = ['ACCESS_NETWORK_STATE', 'ACCESS_LOCAL_NETWORK', 'REQUEST_INSTALL_PACKAGES', 'RECEIVE_BOOT_COMPLETED'];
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
  if (!manifest.includes('android:usesCleartextTraffic')) {
    manifest = manifest.replace(
      /<application\b/,
      '<application\n        android:usesCleartextTraffic="${usesCleartextTraffic}"',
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
  writeIfChanged(manifestPath, manifest);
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
    <color name="keystone_dark">#0B1B2B</color>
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
    <!-- Keystone: match the app background so the window and Android 12+ splash never flash white. -->
    <style name="Theme.keystone_app" parent="Theme.Material3.DayNight.NoActionBar">
${items.join('\n')}
    </style>
</resources>
`;
}

writeIfChanged(join(resDir, 'values/themes.xml'), themeXml('@color/keystone_paper', 'true', false));
writeIfChanged(join(resDir, 'values-night/themes.xml'), themeXml('@color/keystone_dark', 'false', false));
writeIfChanged(join(resDir, 'values-v31/themes.xml'), themeXml('@color/keystone_paper', 'true', true));
writeIfChanged(join(resDir, 'values-night-v31/themes.xml'), themeXml('@color/keystone_dark', 'false', true));

// ------------------------------------------------------------- MainActivity
const mainActivity = `package uk.keystone.study

import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.view.View
import androidx.activity.enableEdgeToEdge
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat

// Android 17 (API 37) blocks local network (LAN) connections unless this permission is granted.
private const val LOCAL_NETWORK_PERMISSION = "android.permission.ACCESS_LOCAL_NETWORK"

class MainActivity : TauriActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    enableEdgeToEdge()
    super.onCreate(savedInstanceState)
    WidgetStore.recordLaunch(this, intent)

    // Without this permission the app cannot reach the Keystone server at a 192.168.x.x address.
    // The permission name is a string so the build works with any compileSdk version.
    if (Build.VERSION.SDK_INT >= 37 &&
      ContextCompat.checkSelfPermission(this, LOCAL_NETWORK_PERMISSION) != PackageManager.PERMISSION_GRANTED
    ) {
      ActivityCompat.requestPermissions(this, arrayOf(LOCAL_NETWORK_PERMISSION), 1001)
    }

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
        if (!url.startsWith("http://") && !url.startsWith("https://")) {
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
            if (!next.startsWith("http://") && !next.startsWith("https://")) {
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
    <string name="keystone_widget_timetable_label">Timetable</string>
    <string name="keystone_widget_tasks_description">Your open tasks, homework weeks and lists.</string>
    <string name="keystone_widget_calendar_description">School events, revision blocks, tasks and homework weeks for today, with a week strip.</string>
    <string name="keystone_widget_timetable_description">School lessons for today from your timetable.</string>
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

function widgetListLayout(title) {
  return `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@+id/widget_root"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="@drawable/widget_bg"
    android:orientation="vertical"
    android:padding="14dp">

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:gravity="center_vertical"
        android:orientation="horizontal">

        <TextView
            android:layout_width="22dp"
            android:layout_height="22dp"
            android:background="@drawable/widget_mark_bg"
            android:gravity="center"
            android:text="K"
            android:textColor="@color/keystone_widget_on_accent"
            android:textSize="12sp"
            android:textStyle="bold" />

        <TextView
            android:id="@+id/widget_title"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:layout_marginStart="7dp"
            android:text="${title}"
            android:textColor="@color/keystone_widget_text"
            android:textSize="14sp"
            android:textStyle="bold" />

        <TextView
            android:layout_width="0dp"
            android:layout_height="1dp"
            android:layout_weight="1" />

        <TextView
            android:id="@+id/widget_meta"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:textColor="@color/keystone_widget_muted"
            android:textSize="11sp" />
    </LinearLayout>

    <LinearLayout
        android:id="@+id/widget_rows"
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:layout_marginTop="8dp"
        android:orientation="vertical" />

    <TextView
        android:id="@+id/widget_empty"
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:layout_marginTop="8dp"
        android:textColor="@color/keystone_widget_muted"
        android:textSize="12sp"
        android:visibility="gone" />
</LinearLayout>
`;
}
writeIfChanged(join(resDir, 'layout/widget_tasks.xml'), widgetListLayout('Tasks'));
writeIfChanged(join(resDir, 'layout/widget_timetable.xml'), widgetListLayout('Timetable'));

const widgetTaskRow = `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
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
                android:textSize="12sp"
                android:textStyle="bold" />

            <TextView
                android:id="@+id/row_week"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:layout_marginStart="6dp"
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
        android:textSize="10sp" />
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
        android:layout_width="72dp"
        android:layout_height="wrap_content"
        android:ellipsize="end"
        android:maxLines="1"
        android:textColor="@color/keystone_widget_muted"
        android:textSize="10sp" />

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
    android:padding="14dp">

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:gravity="center_vertical"
        android:orientation="horizontal">

        <TextView
            android:layout_width="22dp"
            android:layout_height="22dp"
            android:background="@drawable/widget_mark_bg"
            android:gravity="center"
            android:text="K"
            android:textColor="@color/keystone_widget_on_accent"
            android:textSize="12sp"
            android:textStyle="bold" />

        <TextView
            android:id="@+id/widget_title"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:layout_marginStart="7dp"
            android:text="Calendar"
            android:textColor="@color/keystone_widget_text"
            android:textSize="14sp"
            android:textStyle="bold" />

        <TextView
            android:layout_width="0dp"
            android:layout_height="1dp"
            android:layout_weight="1" />

        <TextView
            android:id="@+id/widget_meta"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:textColor="@color/keystone_widget_muted"
            android:textSize="11sp" />
    </LinearLayout>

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

    <TextView
        android:id="@+id/widget_empty"
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:layout_marginTop="4dp"
        android:textColor="@color/keystone_widget_muted"
        android:textSize="12sp"
        android:visibility="gone" />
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

// Draws the Tasks, Calendar and Timetable widgets from the snapshot saved by the web app.
object WidgetRenderer {
    private const val TAG = "KeystoneWidgets"
    private const val NEUTRAL_COLOR = "#64748b"
    private val WEEKDAY_LETTERS = arrayOf("M", "T", "W", "T", "F", "S", "S")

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
                    Log.w(TAG, "Could not update the Timetable widget", e)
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

    private fun showEmpty(views: RemoteViews, message: String) {
        views.removeAllViews(R.id.widget_rows)
        views.setViewVisibility(R.id.widget_empty, View.VISIBLE)
        views.setTextViewText(R.id.widget_empty, message)
    }

    private fun updateTasks(context: Context, manager: AppWidgetManager, id: Int, snapshot: JSONObject?, now: Date) {
        val views = RemoteViews(context.packageName, R.layout.widget_tasks)
        views.setOnClickPendingIntent(R.id.widget_root, openApp(context, "tasks", id * 10 + 1))
        val rowCount = ((minHeight(manager, id, 120) - 60) / 36).coerceIn(1, 8)
        views.removeAllViews(R.id.widget_rows)
        if (snapshot == null) {
            views.setTextViewText(R.id.widget_meta, "")
            showEmpty(views, "Open Keystone to load your tasks.")
            manager.updateAppWidget(id, views)
            return
        }
        val tasks = snapshot.optJSONArray("tasks") ?: JSONArray()
        val todayKey = formatDay(now, "yyyy-MM-dd")
        var dueToday = 0
        for (i in 0 until tasks.length()) {
            val item = tasks.optJSONObject(i) ?: continue
            if (item.optString("due", "") == todayKey) dueToday += 1
        }
        views.setTextViewText(R.id.widget_meta, if (dueToday > 0) tasks.length().toString() + " open · " + dueToday.toString() + " today" else tasks.length().toString() + " open")
        if (tasks.length() == 0) {
            val hasAny = snapshot.optBoolean("hasAnyTasks", false)
            showEmpty(views, if (hasAny) "All tasks done." else "No tasks yet. Add one in Keystone.")
            manager.updateAppWidget(id, views)
            return
        }
        views.setViewVisibility(R.id.widget_empty, View.GONE)
        val accent = ContextCompat.getColor(context, R.color.keystone_widget_accent)
        val muted = ContextCompat.getColor(context, R.color.keystone_widget_muted)
        val danger = ContextCompat.getColor(context, R.color.keystone_widget_danger)
        val limit = minOf(tasks.length(), rowCount)
        for (i in 0 until limit) {
            val task = tasks.optJSONObject(i) ?: continue
            val row = RemoteViews(context.packageName, R.layout.widget_task_row)
            row.setTextViewText(R.id.row_title, task.optString("title", "Task"))
            val week = task.optString("week", "")
            if (week.isBlank()) {
                row.setViewVisibility(R.id.row_week, View.GONE)
            } else {
                row.setViewVisibility(R.id.row_week, View.VISIBLE)
                row.setTextViewText(R.id.row_week, week)
            }
            val subject = task.optString("subject", "")
            val listName = task.optString("list", "")
            val priority = task.optString("priority", "")
            val details = ArrayList<String>()
            if (subject.isNotBlank()) details.add(subject)
            if (listName.isNotBlank() && listName != subject && (subject.isBlank() || listName != "Brain dump")) details.add(listName)
            if (priority == "high") details.add("High priority")
            if (details.isEmpty()) {
                row.setViewVisibility(R.id.row_sub, View.GONE)
            } else {
                row.setViewVisibility(R.id.row_sub, View.VISIBLE)
                row.setTextViewText(R.id.row_sub, details.joinToString(" · "))
            }
            row.setTextColor(R.id.row_dot, parseColor(task.optString("color", ""), accent))
            val due = dueInfo(task.optString("due", ""), now)
            if (due == null) {
                row.setViewVisibility(R.id.row_meta, View.GONE)
            } else {
                row.setViewVisibility(R.id.row_meta, View.VISIBLE)
                row.setTextViewText(R.id.row_meta, due.first)
                row.setTextColor(R.id.row_meta, when (due.second) {
                    2 -> danger
                    1 -> accent
                    else -> muted
                })
            }
            views.addView(R.id.widget_rows, row)
        }
        manager.updateAppWidget(id, views)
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
        val rowCount = ((minHeight(manager, id, 180) - 104) / 36).coerceIn(1, 6)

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
        for (i in 0..6) {
            val key = formatDay(week.time, "yyyy-MM-dd")
            views.setTextViewText(weekdayIds[i], WEEKDAY_LETTERS[i])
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
        if (snapshot == null) {
            showEmpty(views, "Open Keystone to load your calendar.")
            manager.updateAppWidget(id, views)
            return
        }
        val todayItems = ArrayList<JSONObject>()
        val agendaArray = snapshot.optJSONObject("calendar")?.optJSONArray("agenda")
        if (agendaArray != null) {
            for (i in 0 until agendaArray.length()) {
                val item = agendaArray.optJSONObject(i) ?: continue
                if (item.optString("date", "") == todayKey) todayItems.add(item)
            }
        }
        if (todayItems.isEmpty()) {
            showEmpty(views, "Nothing planned today.")
            manager.updateAppWidget(id, views)
            return
        }
        views.setViewVisibility(R.id.widget_empty, View.GONE)
        for (item in todayItems.take(rowCount)) {
            views.addView(R.id.widget_rows, buildEventRow(context, item, "Due"))
        }
        manager.updateAppWidget(id, views)
    }

    private fun updateTimetable(context: Context, manager: AppWidgetManager, id: Int, snapshot: JSONObject?, now: Date) {
        val views = RemoteViews(context.packageName, R.layout.widget_timetable)
        views.setOnClickPendingIntent(R.id.widget_root, openApp(context, "timetable", id * 10 + 3))
        val metaDate = formatDay(now, "EEE d MMM")
        views.setTextViewText(R.id.widget_meta, metaDate)
        val rowCount = ((minHeight(manager, id, 110) - 60) / 36).coerceIn(1, 8)
        views.removeAllViews(R.id.widget_rows)
        if (snapshot == null) {
            showEmpty(views, "Open Keystone to load your timetable.")
            manager.updateAppWidget(id, views)
            return
        }
        val timetable = snapshot.optJSONObject("timetable")
        if (timetable == null || !timetable.optBoolean("hasCalendar", false)) {
            showEmpty(views, "Import your school calendar in Keystone.")
            manager.updateAppWidget(id, views)
            return
        }
        if (!timetable.optBoolean("enabled", true)) {
            showEmpty(views, "Your school timetable is off in Keystone.")
            manager.updateAppWidget(id, views)
            return
        }
        val calendar = Calendar.getInstance()
        calendar.time = now
        val weekday = (calendar.get(Calendar.DAY_OF_WEEK) + 5) % 7
        val days = timetable.optJSONArray("days")
        val lessons = if (days != null && weekday < days.length()) days.optJSONArray(weekday) else null
        if (lessons == null || lessons.length() == 0) {
            showEmpty(views, "No lessons today.")
            manager.updateAppWidget(id, views)
            return
        }
        views.setViewVisibility(R.id.widget_empty, View.GONE)
        views.setTextViewText(R.id.widget_meta, metaDate + " · " + lessons.length().toString() + " lessons")
        val accent = ContextCompat.getColor(context, R.color.keystone_widget_accent)
        val limit = minOf(lessons.length(), rowCount)
        for (i in 0 until limit) {
            val lesson = lessons.optJSONObject(i) ?: continue
            val row = RemoteViews(context.packageName, R.layout.widget_event_row)
            val start = lesson.optString("start", "")
            val end = lesson.optString("end", "")
            val timeText = when {
                start.isNotEmpty() && end.isNotEmpty() -> start + "–" + end
                start.isNotEmpty() -> start
                else -> ""
            }
            if (timeText.isEmpty()) {
                row.setViewVisibility(R.id.row_time, View.GONE)
            } else {
                row.setViewVisibility(R.id.row_time, View.VISIBLE)
                row.setTextViewText(R.id.row_time, timeText)
            }
            row.setTextViewText(R.id.row_title, lesson.optString("title", ""))
            val room = lesson.optString("room", "")
            if (room.isBlank()) {
                row.setViewVisibility(R.id.row_sub, View.GONE)
            } else {
                row.setViewVisibility(R.id.row_sub, View.VISIBLE)
                row.setTextViewText(R.id.row_sub, room)
            }
            row.setTextColor(R.id.row_dot, parseColor(lesson.optString("color", ""), accent))
            views.addView(R.id.widget_rows, row)
        }
        manager.updateAppWidget(id, views)
    }
}
`;
writeIfChanged(join(kotlinDir, 'WidgetRenderer.kt'), widgetRenderer);

console.log('Android project patches applied.');
