//! Keystone native shell (Windows, Android and other Tauri 2 targets).
//!
//! The window loads the same bundled web client as the browser app. On desktop
//! an in-process API server (sync store, encrypted P2P relay and AI proxy from
//! `keystone-server`) starts on a random localhost port, and the client is told
//! its address through `window.__KEYSTONE_LOCAL_API__`. That makes sync, AI and
//! P2P work without installing a separate server.
//!
//! On Android/iOS no local HTTP server is started: the app is fully usable
//! offline from bundled assets, and online features use the Keystone server URL
//! entered in Sync & devices.

use std::path::PathBuf;
use std::time::{SystemTime, UNIX_EPOCH};

use keystone_core::Workspace;
#[cfg(not(any(target_os = "android", target_os = "ios")))]
use keystone_server::{api_router, AiConfig, AppState};
#[cfg(not(any(target_os = "android", target_os = "ios")))]
use tauri::Manager;
use tauri::{WebviewUrl, WebviewWindowBuilder};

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
    let state = AppState::new(data_dir, PathBuf::new(), ai);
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
        Err("App updates install only in the Android app.".to_string())
    }
}

/// Entry point used by desktop and by the Android/iOS webview shells.
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default().plugin(tauri_plugin_dialog::init());
    #[cfg(target_os = "android")]
    let builder = builder.plugin(android_update::init());
    builder
        .invoke_handler(tauri::generate_handler![sync_vault_folder, preview_vault_folder, install_android_update])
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
                let script = format!("window.__KEYSTONE_LOCAL_API__ = 'http://127.0.0.1:{port}';");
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
                    "window.__KEYSTONE_MOBILE__ = true; window.__KEYSTONE_DEFAULT_SERVER__ = '{}';",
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
