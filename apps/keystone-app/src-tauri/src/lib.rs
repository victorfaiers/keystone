//! Keystone native shell (Windows, Android and other Tauri 2 targets).
//!
//! The window loads the app UI bundled inside the binary. Every subject, exam paper,
//! knowledge organiser and revision resource is compiled into the bundle, so the app
//! works offline from the first second without downloading anything.
//!
//! - **Windows / desktop:** an in-process API server (accounts, sync store, encrypted P2P
//!   relay and AI proxy from `keystone-server`) starts on a random localhost port, and the
//!   client is told its address through `window.__KEYSTONE_LOCAL_API__`. Sync, AI and P2P
//!   therefore work without installing a separate server.
//! - **Android / iOS:** no local HTTP server is started. The app is fully usable offline
//!   from bundled assets; signing in to a Keystone server (address entered in Account &
//!   sync) brings the account, timetable, calendar, revision plan and practice data in.
//! - **Every platform:** the workspace autosave is kept in a native file in the app data
//!   folder, written atomically, instead of relying only on WebView storage. The study
//!   engine itself is the Rust `keystone-core` compiled for the device.

use std::path::PathBuf;
use std::time::{SystemTime, UNIX_EPOCH};

use keystone_core::Workspace;
#[cfg(not(any(target_os = "android", target_os = "ios")))]
use keystone_server::{api_router, AiConfig, AppState};
use tauri::Manager;
use tauri::{WebviewUrl, WebviewWindowBuilder};

mod notifications;

fn real_now_ms() -> u64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_millis() as u64).unwrap_or(0)
}

/// Read AI settings the same way as the standalone server: `KEYSTONE_AI_CONFIG`
/// (default `ai.config.json`) first, then the OMNIROUTE_* environment fallback.
#[cfg(not(any(target_os = "android", target_os = "ios")))]
fn load_desktop_ai_config() -> AiConfig {
    let path = std::env::var("KEYSTONE_AI_CONFIG").unwrap_or_else(|_| "ai.config.json".to_string());
    let config_path = PathBuf::from(&path);
    if config_path.is_file() {
        match std::fs::read_to_string(&config_path)
            .map_err(|e| format!("Could not read {}: {e}", config_path.display()))
            .and_then(|text| AiConfig::from_json_str(&text))
        {
            Ok(config) => return config,
            Err(message) => eprintln!("Warning: {message}. Using OMNIROUTE_* environment settings instead."),
        }
    }
    AiConfig::new(
        std::env::var("OMNIROUTE_BASE_URL").unwrap_or_else(|_| "http://localhost:20128/v1".to_string()),
        std::env::var("OMNIROUTE_API_KEY").unwrap_or_default(),
        std::env::var("OMNIROUTE_MODEL").unwrap_or_else(|_| "auto".to_string()),
        std::env::var("OMNIROUTE_TIMEOUT_SECONDS").ok().and_then(|v| v.parse().ok()).unwrap_or(60),
    )
}

/// Start the API server on 127.0.0.1 with an OS-assigned port. Returns that port.
#[cfg(not(any(target_os = "android", target_os = "ios")))]
fn start_local_api(data_dir: PathBuf) -> Result<u16, String> {
    let ai = load_desktop_ai_config();
    // Lets the desktop app's in-process API report the newest Windows build for the in-app updater.
    let state = AppState::new(data_dir, PathBuf::new(), ai).with_github_repo("victorfaiers/keystone");
    let router = api_router(state);
    let listener = std::net::TcpListener::bind("127.0.0.1:0").map_err(|e| format!("Could not bind local API port: {e}"))?;
    let port = listener.local_addr().map_err(|e| format!("Could not read local API port: {e}"))?.port();
    listener.set_nonblocking(true).map_err(|e| format!("Could not configure local API listener: {e}"))?;
    std::thread::Builder::new()
        .name("keystone-local-api".to_string())
        .spawn(move || {
            let Ok(runtime) = tokio::runtime::Builder::new_current_thread().enable_all().build() else { return };
            runtime.block_on(async move {
                if let Ok(listener) = tokio::net::TcpListener::from_std(listener) {
                    let _ = axum::serve(listener, router).await;
                }
            });
        })
        .map_err(|e| format!("Could not start local API thread: {e}"))?;
    Ok(port)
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
        if !(trimmed.starts_with("http://") || trimmed.starts_with("https://")) {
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
/// server, open it once Keystone has closed, and quit so the installer can replace the app.
#[tauri::command]
async fn install_windows_update(app: tauri::AppHandle, url: String) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        let trimmed = url.trim().to_string();
        if !(trimmed.starts_with("http://") || trimmed.starts_with("https://")) {
            return Err("The update link is not valid.".to_string());
        }
        tauri::async_runtime::spawn_blocking(move || {
            let dir = std::env::temp_dir().join("keystone-update");
            std::fs::create_dir_all(&dir).map_err(|e| format!("Could not prepare the update folder: {e}"))?;
            let exe = dir.join("Keystone-update-setup.exe");
            let _ = std::fs::remove_file(&exe);
            let quote = |s: &str| s.replace('\'', "''");
            let exe_text = quote(&exe.display().to_string());
            let download = format!(
                "$ProgressPreference = 'SilentlyContinue'; [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12; Invoke-WebRequest -Uri '{}' -OutFile '{}' -UseBasicParsing",
                quote(&trimmed),
                exe_text,
            );
            let out = std::process::Command::new("powershell")
                .args(["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-Command", &download])
                .output()
                .map_err(|e| format!("Could not start the update download: {e}"))?;
            let small = std::fs::metadata(&exe).map(|m| m.len() < 500_000).unwrap_or(true);
            if !out.status.success() || small {
                let detail = String::from_utf8_lossy(&out.stderr).trim().chars().take(300).collect::<String>();
                return Err(if detail.is_empty() {
                    "Could not download the update.".to_string()
                } else {
                    format!("Could not download the update: {detail}")
                });
            }
            // Run the installer from a short helper after Keystone has closed.
            let run = format!("Start-Sleep -Milliseconds 1200; Start-Process -FilePath '{exe_text}'");
            std::process::Command::new("powershell")
                .args(["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-Command", &run])
                .spawn()
                .map_err(|e| format!("Could not open the installer: {e}"))?;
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
                let app_dir = app.path().app_data_dir().unwrap_or_else(|_| std::env::temp_dir().join("keystone"));
                let data_dir = app_dir.join("sync-data");
                std::fs::create_dir_all(&data_dir).map_err(|e| {
                    std::io::Error::new(std::io::ErrorKind::Other, format!("Could not create app data folder: {e}"))
                })?;
                let port = start_local_api(data_dir)
                    .map_err(|e| std::io::Error::new(std::io::ErrorKind::Other, e))?;
                let script = format!(
                    "window.__KEYSTONE_LOCAL_API__ = 'http://127.0.0.1:{port}'; window.__KEYSTONE_NATIVE__ = true;"
                );
                WebviewWindowBuilder::new(app, "main", WebviewUrl::App("index.html".into()))
                    .title("Keystone")
                    .inner_size(1320.0, 880.0)
                    .min_inner_size(960.0, 640.0)
                    .initialization_script(&script)
                    .build()?
            };
            #[cfg(any(target_os = "android", target_os = "ios"))]
            let window = {
                // Server compiled into the app (from KEYSTONE_MOBILE_SERVER_URL at build time).
                let default_server = option_env!("KEYSTONE_MOBILE_SERVER_URL").unwrap_or("").trim();
                let script = format!(
                    "window.__KEYSTONE_MOBILE__ = true; window.__KEYSTONE_NATIVE__ = true; window.__KEYSTONE_DEFAULT_SERVER__ = '{}';",
                    default_server.replace('\\', "\\\\").replace('\'', "\\'")
                );
                WebviewWindowBuilder::new(app, "main", WebviewUrl::App("index.html".into()))
                    .title("Keystone")
                    // Tells the web client this shell has no live vault-folder access and which server to use.
                    .initialization_script(&script)
                    .build()?
            };
            let _ = &window;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running Keystone");
}
