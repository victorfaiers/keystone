//! Keystone native shell (Windows, Android and other Tauri 2 targets).
//!
//! The window loads the app UI bundled inside the binary. Every subject, exam paper,
//! knowledge organiser and revision resource is compiled into the bundle, so the app
//! works offline from the first second without downloading anything.
//!
//! - **Accounts and sync:** every app build talks only to the fixed Keystone server at
//!   https://keystone.ddnsfree.com over HTTPS. No local server is started and no server
//!   address can be entered: the student signs in with email and password and work syncs
//!   through that server.
//! - **Offline:** the app is fully usable offline from bundled assets and syncs when the
//!   connection returns.
//! - **Every platform:** the workspace autosave is kept in a native file in the app data
//!   folder, written atomically, instead of relying only on WebView storage. The study
//!   engine itself is the Rust `keystone-core` compiled for the device.

use std::path::PathBuf;
use std::time::{SystemTime, UNIX_EPOCH};

use keystone_core::Workspace;
use tauri::Manager;
use tauri::{WebviewUrl, WebviewWindowBuilder};

mod notifications;

fn real_now_ms() -> u64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_millis() as u64).unwrap_or(0)
}

// ----------------------------- native workspace autosave -----------------------------

fn state_file(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Could not find the app data folder: {e}"))?;
    std::fs::create_dir_all(&dir).map_err(|e| format!("Could not create the app data folder: {e}"))?;
    Ok(dir.join("workspace-state.json"))
}

/// Read the autosaved workspace from the app data folder. `None` on a first run.
#[tauri::command]
fn native_state_load(app: tauri::AppHandle) -> Result<Option<String>, String> {
    let path = state_file(&app)?;
    match std::fs::read_to_string(&path) {
        Ok(text) if !text.trim().is_empty() => Ok(Some(text)),
        Ok(_) => Ok(None),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(None),
        Err(e) => Err(format!("Could not read the saved workspace: {e}")),
    }
}

/// Save the workspace to the app data folder. Writes a temporary file first and renames it,
/// so a crash or a flat battery never leaves a half-written save behind.
#[tauri::command]
fn native_state_save(app: tauri::AppHandle, state_json: String) -> Result<(), String> {
    if state_json.len() > 64 * 1024 * 1024 {
        return Err("The workspace is too large to save.".into());
    }
    let path = state_file(&app)?;
    let tmp = path.with_extension("json.tmp");
    std::fs::write(&tmp, state_json.as_bytes()).map_err(|e| format!("Could not save the workspace: {e}"))?;
    if std::fs::rename(&tmp, &path).is_err() {
        // Windows can refuse a rename over an existing file; replace it explicitly.
        let _ = std::fs::remove_file(&path);
        std::fs::rename(&tmp, &path).map_err(|e| format!("Could not save the workspace: {e}"))?;
    }
    Ok(())
}

/// Remove the saved workspace (used by Reset this device on a shared computer).
#[tauri::command]
fn native_state_clear(app: tauri::AppHandle) -> Result<(), String> {
    let path = state_file(&app)?;
    match std::fs::remove_file(&path) {
        Ok(()) => Ok(()),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(()),
        Err(e) => Err(format!("Could not clear the saved workspace: {e}")),
    }
}

// ----------------------------- Obsidian vault sync -----------------------------

/// Two-way sync between the web client's workspace and a folder on disk.
/// The web client passes its serialized workspace and receives the merged state back.
#[tauri::command]
async fn sync_vault_folder(path: String, state_json: String) -> Result<serde_json::Value, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let root = PathBuf::from(&path);
        if !root.is_dir() {
            return Err(format!("Vault folder not found: {path}"));
        }
        let now = real_now_ms();
        let device = serde_json::from_str::<serde_json::Value>(&state_json)
            .ok()
            .and_then(|v| v.get("device_id").and_then(|d| d.as_str()).map(str::to_string))
            .filter(|d| !d.trim().is_empty())
            .unwrap_or_else(|| "keystone-app".to_string());
        let mut ws = Workspace::load_state(&state_json, &device, now)?;
        let plan = keystone_core::sync_vault_folder(&mut ws, &root, now)?;
        Ok(serde_json::json!({ "plan": plan, "state": ws }))
    })
    .await
    .map_err(|e| format!("Vault sync task failed: {e}"))?
}

/// Plan a vault sync without changing any files (used by “Preview changes”).
#[tauri::command]
async fn preview_vault_folder(path: String, state_json: String) -> Result<serde_json::Value, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let root = PathBuf::from(&path);
        if !root.is_dir() {
            return Err(format!("Vault folder not found: {path}"));
        }
        let now = real_now_ms();
        let device = serde_json::from_str::<serde_json::Value>(&state_json)
            .ok()
            .and_then(|v| v.get("device_id").and_then(|d| d.as_str()).map(str::to_string))
            .filter(|d| !d.trim().is_empty())
            .unwrap_or_else(|| "keystone-app".to_string());
        let mut ws = Workspace::load_state(&state_json, &device, now)?;
        let files = keystone_core::collect_vault_files(&root)?;
        let plan = keystone_core::plan_vault_sync(&mut ws, &files, now);
        Ok(serde_json::json!({ "plan": plan }))
    })
    .await
    .map_err(|e| format!("Vault preview task failed: {e}"))?
}

/// Android in-app updater: talks to `UpdatePlugin.kt` in the generated Android project.
#[cfg(target_os = "android")]
mod android_update {
    use tauri::{
        plugin::{Builder, PluginHandle, TauriPlugin},
        Manager, Runtime,
    };

    pub struct UpdateState<R: Runtime>(pub PluginHandle<R>);

    pub fn init<R: Runtime>() -> TauriPlugin<R> {
        Builder::new("android-updater")
            .setup(|app, api| {
                let handle = api.register_android_plugin("uk.keystone.study", "UpdatePlugin")?;
                app.manage(UpdateState(handle));
                Ok(())
            })
            .build()
    }
}

/// Download the newest APK from the Keystone server and open the Android installer.
#[tauri::command]
async fn install_android_update(app: tauri::AppHandle, url: String) -> Result<(), String> {
    #[cfg(target_os = "android")]
    {
        use tauri::Manager;
        let trimmed = url.trim().to_string();
        if !trimmed.starts_with("https://") {
            return Err("The update link is not valid.".to_string());
        }
        let state = app
            .try_state::<android_update::UpdateState<tauri::Wry>>()
            .ok_or_else(|| "App updates are not ready yet.".to_string())?;
        let _: serde_json::Value = state
            .0
            .run_mobile_plugin("installApk", serde_json::json!({ "url": trimmed }))
            .map_err(|e| format!("{e}"))?;
        Ok(())
    }
    #[cfg(not(target_os = "android"))]
    {
        let _ = (app, url);
        Err("App updates install only in the Windows and Android apps.".to_string())
    }
}

/// Windows in-app updater: download the newest installer from GitHub or the Keystone
/// server, then run a small helper that waits for Keystone to close, installs the
/// update silently and starts Keystone again. Waiting for the app to really exit
/// stops the locked-file race that made the first update or uninstall fail.
#[tauri::command]
async fn install_windows_update(app: tauri::AppHandle, url: String) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        // Do not flash a console window while the download and helper run.
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;

        let trimmed = url.trim().to_string();
        if !trimmed.starts_with("https://") {
            return Err("The update link is not valid.".to_string());
        }
        tauri::async_runtime::spawn_blocking(move || {
            let dir = std::env::temp_dir().join("keystone-update");
            std::fs::create_dir_all(&dir).map_err(|e| format!("Could not prepare the update folder: {e}"))?;
            let installer = dir.join("Keystone-update-setup.exe");
            let _ = std::fs::remove_file(&installer);
            let quote = |s: &str| s.replace('\'', "''");
            let installer_text = quote(&installer.display().to_string());
            let download = format!(
                "$ProgressPreference = 'SilentlyContinue'; [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12; Invoke-WebRequest -Uri '{}' -OutFile '{}' -UseBasicParsing",
                quote(&trimmed),
                installer_text,
            );
            let out = std::process::Command::new("powershell")
                .args(["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-Command", &download])
                .creation_flags(CREATE_NO_WINDOW)
                .output()
                .map_err(|e| format!("Could not start the update download: {e}"))?;
            let small = std::fs::metadata(&installer).map(|m| m.len() < 500_000).unwrap_or(true);
            if !out.status.success() || small {
                let detail = String::from_utf8_lossy(&out.stderr).trim().chars().take(300).collect::<String>();
                let _ = std::fs::remove_file(&installer);
                return Err(if detail.is_empty() {
                    "Could not download the update.".to_string()
                } else {
                    format!("Could not download the update: {detail}")
                });
            }
            let app_exe = std::env::current_exe()
                .map_err(|e| format!("Could not find the Keystone app file: {e}"))?;
            let pid = std::process::id();
            // The helper receives every path as a separate PowerShell argument, so spaces
            // and quotes in folder names cannot break the command.
            let helper = dir.join("apply-update.ps1");
            let script = r#"param([int]$ProcessId, [string]$Installer, [string]$AppExe)
$ErrorActionPreference = 'SilentlyContinue'

# 1. Wait until the running Keystone process has fully closed, so no file is locked.
$deadline = (Get-Date).AddSeconds(40)
while ((Get-Process -Id $ProcessId -ErrorAction SilentlyContinue) -and ((Get-Date) -lt $deadline)) {
  Start-Sleep -Milliseconds 200
}
Start-Sleep -Milliseconds 800

# 2. Run the NSIS installer silently and wait for it to finish. Retry once if the first
#    attempt fails because a file was still being released by Windows.
$install = Start-Process -FilePath $Installer -ArgumentList '/S' -PassThru -Wait
if (-not $install -or $install.ExitCode -ne 0) {
  Start-Sleep -Milliseconds 1500
  $install = Start-Process -FilePath $Installer -ArgumentList '/S' -PassThru -Wait
}
Start-Sleep -Milliseconds 500

# 3. Open the updated app again. Prefer the installed copy, then the original file.
$candidates = @(
  (Join-Path $env:LOCALAPPDATA 'Keystone\Keystone.exe'),
  (Join-Path $env:LOCALAPPDATA 'Keystone\keystone-app.exe'),
  (Join-Path $env:LOCALAPPDATA 'keystone-app\Keystone.exe'),
  (Join-Path $env:LOCALAPPDATA 'keystone-app\keystone-app.exe'),
  $AppExe
)
$target = $AppExe
foreach ($candidate in $candidates) {
  if ($candidate -and (Test-Path -LiteralPath $candidate)) { $target = $candidate; break }
}
if ($target -and (Test-Path -LiteralPath $target)) { Start-Process -FilePath $target }

# 4. Clean up the downloaded installer after a successful update.
if ($install -and $install.ExitCode -eq 0) { Remove-Item -LiteralPath $Installer -Force }
"#;
            std::fs::write(&helper, script).map_err(|e| format!("Could not prepare the update helper: {e}"))?;
            let mut helper_cmd = std::process::Command::new("powershell");
            helper_cmd
                .args(["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-WindowStyle", "Hidden", "-File"])
                .arg(&helper)
                .arg("-ProcessId")
                .arg(pid.to_string())
                .arg("-Installer")
                .arg(&installer)
                .arg("-AppExe")
                .arg(&app_exe)
                .creation_flags(CREATE_NO_WINDOW);
            helper_cmd
                .spawn()
                .map_err(|e| format!("Could not start the update helper: {e}"))?;
            // Let the page settle for a moment before Keystone closes.
            std::thread::sleep(std::time::Duration::from_millis(250));
            app.exit(0);
            Ok(())
        })
        .await
        .map_err(|e| format!("The update task failed: {e}"))?
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = (app, url);
        Err("App updates install only in the Windows and Android apps.".to_string())
    }
}

/// Android home screen widgets: talks to `WidgetPlugin.kt` in the generated Android project.
#[cfg(target_os = "android")]
mod android_widget {
    use tauri::{
        plugin::{Builder, PluginHandle, TauriPlugin},
        Manager, Runtime,
    };

    pub struct WidgetState<R: Runtime>(pub PluginHandle<R>);

    pub fn init<R: Runtime>() -> TauriPlugin<R> {
        Builder::new("android-widgets")
            .setup(|app, api| {
                let handle = api.register_android_plugin("uk.keystone.study", "WidgetPlugin")?;
                app.manage(WidgetState(handle));
                Ok(())
            })
            .build()
    }
}

/// Send the widget snapshot JSON to the Android widgets and refresh them.
#[tauri::command]
async fn widget_save(app: tauri::AppHandle, data_json: String) -> Result<(), String> {
    #[cfg(target_os = "android")]
    {
        use tauri::Manager;
        if data_json.len() > 1_500_000 {
            return Err("The widget data is too large.".to_string());
        }
        let state = app
            .try_state::<android_widget::WidgetState<tauri::Wry>>()
            .ok_or_else(|| "Home screen widgets are not ready yet.".to_string())?;
        let _: serde_json::Value = state
            .0
            .run_mobile_plugin("saveWidgetData", serde_json::json!({ "dataJson": data_json }))
            .map_err(|e| format!("{e}"))?;
        Ok(())
    }
    #[cfg(not(target_os = "android"))]
    {
        let _ = (app, data_json);
        Ok(())
    }
}

/// Read and clear the page from the last widget tap, if there was one.
#[tauri::command]
async fn widget_launch_route(app: tauri::AppHandle) -> Result<String, String> {
    #[cfg(target_os = "android")]
    {
        use tauri::Manager;
        let state = app
            .try_state::<android_widget::WidgetState<tauri::Wry>>()
            .ok_or_else(|| "Home screen widgets are not ready yet.".to_string())?;
        let value: serde_json::Value = state
            .0
            .run_mobile_plugin("launchRoute", serde_json::json!({}))
            .map_err(|e| format!("{e}"))?;
        Ok(value
            .get("route")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .to_string())
    }
    #[cfg(not(target_os = "android"))]
    {
        let _ = app;
        Ok(String::new())
    }
}

/// Ask the Android launcher to pin one of the Keystone widgets.
#[tauri::command]
async fn widget_pin(app: tauri::AppHandle, name: String) -> Result<serde_json::Value, String> {
    #[cfg(target_os = "android")]
    {
        use tauri::Manager;
        let trimmed = name.trim().to_string();
        if !["tasks", "calendar", "timetable"].contains(&trimmed.as_str()) {
            return Err("Unknown widget.".to_string());
        }
        let state = app
            .try_state::<android_widget::WidgetState<tauri::Wry>>()
            .ok_or_else(|| "Home screen widgets are not ready yet.".to_string())?;
        let value: serde_json::Value = state
            .0
            .run_mobile_plugin("pinWidget", serde_json::json!({ "name": trimmed }))
            .map_err(|e| format!("{e}"))?;
        Ok(value)
    }
    #[cfg(not(target_os = "android"))]
    {
        let _ = (app, name);
        Err("Home screen widgets are only available in the Android app.".to_string())
    }
}

/// Android app icon switcher: talks to `AppIconPlugin.kt` in the generated Android project.
#[cfg(target_os = "android")]
mod android_app_icon {
    use tauri::{
        plugin::{Builder, PluginHandle, TauriPlugin},
        Manager, Runtime,
    };

    pub struct AppIconState<R: Runtime>(pub PluginHandle<R>);

    pub fn init<R: Runtime>() -> TauriPlugin<R> {
        Builder::new("android-app-icon")
            .setup(|app, api| {
                let handle = api.register_android_plugin("uk.keystone.study", "AppIconPlugin")?;
                app.manage(AppIconState(handle));
                Ok(())
            })
            .build()
    }
}

/// Show one of the Keystone colour variants as the Android home screen icon.
#[tauri::command]
async fn app_icon_set(app: tauri::AppHandle, icon: String) -> Result<serde_json::Value, String> {
    #[cfg(target_os = "android")]
    {
        use tauri::Manager;
        let key = icon.trim().to_ascii_lowercase();
        let allowed = ["midnight", "paper", "amber", "pine", "cobalt", "plum", "rose"];
        if !allowed.contains(&key.as_str()) {
            return Err("Unknown app icon.".to_string());
        }
        let state = app
            .try_state::<android_app_icon::AppIconState<tauri::Wry>>()
            .ok_or_else(|| "App icons are not ready yet.".to_string())?;
        let value: serde_json::Value = state
            .0
            .run_mobile_plugin("setAppIcon", serde_json::json!({ "icon": key }))
            .map_err(|e| format!("{e}"))?;
        Ok(value)
    }
    #[cfg(not(target_os = "android"))]
    {
        let _ = (app, icon);
        Err("App icons can be changed only in the Android app.".to_string())
    }
}

/// Entry point used by desktop and by the Android/iOS webview shells.
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default().plugin(tauri_plugin_dialog::init());
    #[cfg(target_os = "windows")]
    let builder = builder.plugin(tauri_plugin_notification::init());
    #[cfg(target_os = "android")]
    let builder = builder
        .plugin(android_update::init())
        .plugin(android_widget::init())
        .plugin(android_app_icon::init())
        .plugin(notifications::android_plugin())
        .plugin(notifications::android_background_plugin());
    builder.invoke_handler(tauri::generate_handler![
        sync_vault_folder,
        preview_vault_folder,
        install_android_update,
        install_windows_update,
        widget_save,
        widget_launch_route,
        widget_pin,
        app_icon_set,
        notifications::notify_send,
        notifications::notify_permission,
        notifications::notify_schedule,
        notifications::background_configure,
        native_state_load,
        native_state_save,
        native_state_clear
    ])
        .setup(|app| {
            #[cfg(not(any(target_os = "android", target_os = "ios")))]
            let window = {
                WebviewWindowBuilder::new(app, "main", WebviewUrl::App("index.html".into()))
                    .title("Keystone")
                    .inner_size(1320.0, 880.0)
                    .min_inner_size(960.0, 640.0)
                    .initialization_script("window.__KEYSTONE_NATIVE__ = true;")
                    .build()?
            };
            #[cfg(any(target_os = "android", target_os = "ios"))]
            let window = {
                WebviewWindowBuilder::new(app, "main", WebviewUrl::App("index.html".into()))
                    .title("Keystone")
                    // Tells the web client this shell has no live vault-folder access and always uses the fixed Keystone server.
                    .initialization_script("window.__KEYSTONE_MOBILE__ = true; window.__KEYSTONE_NATIVE__ = true;")
                    .build()?
            };
            let _ = &window;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running Keystone");
}
