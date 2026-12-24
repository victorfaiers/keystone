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
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const project = process.argv[2] || 'apps/keystone-app/src-tauri/gen/android';
const appDir = join(project, 'app');
const manifestPath = join(appDir, 'src/main/AndroidManifest.xml');
const gradlePath = join(appDir, 'build.gradle.kts');
const resDir = join(appDir, 'src/main/res');
const mainActivityPath = join(appDir, 'src/main/java/uk/keystone/study/MainActivity.kt');
const pluginPath = join(appDir, 'src/main/java/uk/keystone/study/UpdatePlugin.kt');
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
  const permissions = ['ACCESS_NETWORK_STATE', 'ACCESS_LOCAL_NETWORK', 'REQUEST_INSTALL_PACKAGES'];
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

console.log('Android project patches applied.');
