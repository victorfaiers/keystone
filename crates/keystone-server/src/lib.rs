//! Keystone server: accounts, SQLite database, sync storage, AI proxy, website host.

pub mod backup;
pub mod db;
pub mod email;
pub mod email_api;
pub mod video;

use crate::db::{Account, AuthError, Db, FriendshipRow, MessageRow, Profile, StudySessionInput, StudyStats, SESSION_COOKIE};
use axum::body::{Body, Bytes};
use axum::http::header::{ACCEPT, AUTHORIZATION, CACHE_CONTROL, CONTENT_DISPOSITION, CONTENT_TYPE, COOKIE, SET_COOKIE};
use axum::extract::{Path, Query, State};
use axum::http::{HeaderMap, HeaderName, HeaderValue, Method, StatusCode};
use futures_util::TryStreamExt;
use axum::response::{IntoResponse, Response};
use axum::routing::{get, post};
use axum::{Json, Router};
use keystone_core::sync::{workspace_id as derive_workspace_id, SyncRecord};
use keystone_core::ai::ChatMessage;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::collections::{BTreeMap, HashMap, HashSet};
use std::path::{Path as FsPath, PathBuf};
use std::sync::{Arc, Mutex as StdMutex};
use std::time::{Duration, Instant, SystemTime};
use tokio::sync::Mutex;
use tower_http::compression::CompressionLayer;
use tower_http::cors::{AllowOrigin, CorsLayer};
use tower_http::trace::TraceLayer;
use uuid::Uuid;

pub const MAX_SYNC_RECORDS: usize = 10_000;
/// The one public Keystone server address. Clients and the CLI always use it over HTTPS.
pub const KEYSTONE_SERVER_URL: &str = "https://keystone.ddnsfree.com";
const PUBLIC_HOST: &str = "keystone.ddnsfree.com";
/// Content-Security-Policy sent on every reply. Inline scripts were moved to /theme-init.js and
/// /snapshot-restore.js so scripts only run from Keystone's own files. Inline styles stay allowed
/// because the app sets style attributes for colours, widths and progress bars.
/// 'wasm-unsafe-eval' lets the bundled Rust WebAssembly engine run; JavaScript eval stays blocked.
const CONTENT_SECURITY_POLICY: &str = "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; media-src 'self' blob: data:; font-src 'self' data:; connect-src 'self' https: wss:; frame-src https://open.spotify.com; worker-src 'self' blob:; manifest-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'";

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct AiConfig {
    /// Display name of the provider, e.g. "Omniroute", "OpenAI", "OpenRouter", "Ollama".
    #[serde(default)]
    pub provider: String,
    /// OpenAI-compatible API root, e.g. https://api.openai.com/v1 (no /chat/completions).
    #[serde(default, alias = "baseUrl")]
    pub base_url: String,
    #[serde(default, alias = "apiKey", alias = "key")]
    pub api_key: String,
    #[serde(default)]
    pub model: String,
    #[serde(default, alias = "timeoutSeconds")]
    pub timeout_seconds: u64,
}

/// Known providers: label, default base URL, default model. Any other provider needs a base_url.
fn provider_preset(key: &str) -> (&'static str, &'static str, &'static str) {
    match key {
        "omniroute" => ("Omniroute", "http://localhost:20128/v1", "auto"),
        "openai" => ("OpenAI", "https://api.openai.com/v1", "gpt-4o-mini"),
        "openrouter" => ("OpenRouter", "https://openrouter.ai/api/v1", "openai/gpt-4o-mini"),
        "groq" => ("Groq", "https://api.groq.com/openai/v1", "llama-3.3-70b-versatile"),
        "gemini" | "google" => ("Google Gemini", "https://generativelanguage.googleapis.com/v1beta/openai", "gemini-2.0-flash"),
        "deepseek" => ("DeepSeek", "https://api.deepseek.com/v1", "deepseek-chat"),
        "mistral" => ("Mistral", "https://api.mistral.ai/v1", "mistral-small-latest"),
        "xai" => ("xAI", "https://api.x.ai/v1", "grok-3-mini"),
        "ollama" => ("Ollama", "http://localhost:11434/v1", "llama3.1"),
        _ => ("", "", "auto"),
    }
}

impl AiConfig {
    pub fn new(base_url: impl Into<String>, api_key: impl Into<String>, model: impl Into<String>, timeout_seconds: u64) -> Self {
        Self {
            provider: "Omniroute".into(),
            base_url: base_url.into(),
            api_key: api_key.into(),
            model: model.into(),
            timeout_seconds: timeout_seconds.max(5),
        }
    }

    /// Read one `ai.config.json` document. Only `api_key` and `provider`/`base_url` are needed;
    /// the provider fills in a sensible URL and model when they are left out.
    pub fn from_json_str(text: &str) -> Result<Self, String> {
        let value: Value = serde_json::from_str(text).map_err(|e| format!("ai.config.json is not valid JSON: {e}"))?;
        if !value.is_object() {
            return Err("ai.config.json must be a JSON object with provider, base_url, api_key and model.".into());
        }
        let field = |key: &str| value.get(key).and_then(|v| v.as_str()).map(str::trim).unwrap_or("").to_string();
        let raw_provider = field("provider");
        let provider_key = raw_provider.to_lowercase();
        let provider_key = if provider_key.is_empty() { "omniroute".to_string() } else { provider_key };
        let (preset_label, preset_base, preset_model) = provider_preset(&provider_key);
        let label = if !preset_label.is_empty() { preset_label.to_string() } else { raw_provider.clone() };
        let mut base_url = field("base_url");
        if base_url.is_empty() {
            base_url = field("baseUrl");
        }
        if base_url.is_empty() {
            base_url = preset_base.to_string();
        }
        let base_url = base_url.trim_end_matches('/').to_string();
        if base_url.is_empty() {
            return Err(format!("ai.config.json: provider '{provider_key}' needs a base_url (for example https://api.openai.com/v1)."));
        }
        if !(base_url.starts_with("http://") || base_url.starts_with("https://")) {
            return Err("ai.config.json: base_url must start with http:// or https://.".into());
        }
        let mut api_key = field("api_key");
        if api_key.is_empty() {
            api_key = field("apiKey");
        }
        if api_key.is_empty() {
            api_key = field("key");
        }
        let mut model = field("model");
        if model.is_empty() {
            model = preset_model.to_string();
        }
        let timeout = value
            .get("timeout_seconds")
            .or_else(|| value.get("timeoutSeconds"))
            .and_then(|v| v.as_u64())
            .unwrap_or(60)
            .max(5);
        Ok(Self { provider: label, base_url, api_key, model, timeout_seconds: timeout })
    }

    pub fn provider_label(&self) -> &str {
        let name = self.provider.trim();
        if name.is_empty() {
            "Omniroute"
        } else {
            name
        }
    }

    pub fn configured(&self) -> bool {
        !self.api_key.trim().is_empty()
    }
}

fn read_ai_file(path: &FsPath) -> Result<(AiConfig, SystemTime), String> {
    let meta = std::fs::metadata(path).map_err(|e| format!("Could not read {}: {e}", path.display()))?;
    let text = std::fs::read_to_string(path).map_err(|e| format!("Could not read {}: {e}", path.display()))?;
    let config = AiConfig::from_json_str(&text)?;
    Ok((config, meta.modified().unwrap_or(SystemTime::UNIX_EPOCH)))
}

#[derive(Clone)]
struct AiRuntime {
    config: AiConfig,
    /// `ai.config.json` to watch for changes. When it is edited the server reloads it without a restart.
    file: Option<PathBuf>,
    modified: Option<SystemTime>,
}

#[derive(Clone)]
pub struct AppState {
    pub data_dir: PathBuf,
    pub web_dir: PathBuf,
    /// Folder scanned by `/api/downloads` and served at `/downloads/<file>` (Android APK, Windows installer).
    pub downloads_dir: PathBuf,
    /// GitHub repository (`owner/name`) whose latest release assets are offered on the download page.
    pub github_repo: String,
    /// Cached answer from GitHub: when it was fetched and the release (or `None` on failure).
    github_cache: Arc<Mutex<Option<(Instant, Option<Value>)>>>,
    ai: Arc<StdMutex<AiRuntime>>,
    pub http: reqwest::Client,
    /// Embedded SQLite database for accounts, sessions and synced workspaces.
    pub db: Arc<Db>,
    store: Arc<Mutex<SyncStore>>,
    /// Secret that allows an admin server update from Settings (empty = turned off).
    admin_token: String,
    /// Email of the account that can use the admin server update without a token (empty = none).
    admin_email: String,
    /// Account matched to `admin_email` at start-up. Accounts created later cannot claim it.
    admin_account_id: Option<String>,
    /// Keystone project folder (git checkout) used by the admin update.
    app_dir: PathBuf,
    /// When the last admin update started (None when idle; stale after a few minutes).
    updating_since: Arc<StdMutex<Option<Instant>>>,
    /// When this server process started (for the admin overview uptime).
    started: Instant,
    /// Server AI requests used today per account: (UTC day key, count). Kept in memory.
    ai_usage: Arc<StdMutex<HashMap<String, (String, u32)>>>,
    /// Recent failed sign-in attempts per email and client address: (first, last, count).
    login_failures: Arc<StdMutex<HashMap<String, (Instant, Instant, u32)>>>,
    /// Feedback submissions in the current window per account or client address: (window start, count).
    feedback_limits: Arc<StdMutex<HashMap<String, (Instant, u32)>>>,
    /// Cached GitHub releases cleaned for the "What's new" panel and update emails.
    pub releases_cache: Arc<Mutex<Option<(Instant, Vec<Value>)>>>,
}

impl AppState {
    pub fn new(data_dir: impl Into<PathBuf>, web_dir: impl Into<PathBuf>, ai: AiConfig) -> Self {
        let data_dir = data_dir.into();
        let db = Db::open(&data_dir.join("keystone.db"))
            .unwrap_or_else(|e| panic!("Keystone database could not start: {e}"));
        let http = reqwest::Client::builder()
            .timeout(Duration::from_secs(ai.timeout_seconds))
            .user_agent(format!("Keystone/{}", keystone_core::VERSION))
            .build()
            .unwrap_or_else(|_| reqwest::Client::new());
        let downloads_dir = data_dir.join("downloads");
        Self {
            data_dir,
            web_dir: web_dir.into(),
            downloads_dir,
            github_repo: String::new(),
            github_cache: Arc::new(Mutex::new(None)),
            ai: Arc::new(StdMutex::new(AiRuntime { config: ai, file: None, modified: None })),
            http,
            db: Arc::new(db),
            store: Arc::new(Mutex::new(SyncStore::default())),
            admin_token: String::new(),
            admin_email: String::new(),
            admin_account_id: None,
            app_dir: std::env::current_dir().unwrap_or_default(),
            updating_since: Arc::new(StdMutex::new(None)),
            started: Instant::now(),
            ai_usage: Arc::new(StdMutex::new(HashMap::new())),
            login_failures: Arc::new(StdMutex::new(HashMap::new())),
            feedback_limits: Arc::new(StdMutex::new(HashMap::new())),
            releases_cache: Arc::new(Mutex::new(None)),
        }
    }

    /// Turn on the admin server update with a secret token (`KEYSTONE_ADMIN_TOKEN`).
    pub fn with_admin_update(mut self, token: impl Into<String>) -> Self {
        self.admin_token = token.into().trim().to_string();
        self
    }

    /// Let one signed-in account use the admin server update without a token (`KEYSTONE_ADMIN_EMAIL`).
    /// The account must already exist when the server starts, so a newly self-registered account
    /// cannot claim the admin email. An empty value, `off`, `none` or `disabled` turns it off.
    pub fn with_admin_account(mut self, email: impl Into<String>) -> Self {
        self.admin_email = normalize_admin_email(&email.into());
        self.admin_account_id = if self.admin_email.is_empty() {
            None
        } else {
            self.db.account_id_by_email(&self.admin_email).ok().flatten()
        };
        if !self.admin_email.is_empty() && self.admin_account_id.is_none() {
            eprintln!(
                "Note: no account with the admin email {} exists yet. Register it, then restart the server to use the admin account.",
                self.admin_email
            );
        }
        // The configured admin account is the server owner: owner role, "Owner" tag, username Victor.
        if self.admin_account_id.is_some() {
            if let Err(e) = self.db.ensure_owner(&self.admin_email, "Victor") {
                eprintln!("Warning: could not set up the owner account: {e:?}");
            }
        }
        // Finish deletions whose 3-day restore window has passed.
        let _ = self.db.purge_expired_deleted();
        self
    }

    /// True when the AI settings are saved to an `ai.config.json` file (so they survive a restart).
    pub fn ai_config_has_file(&self) -> bool {
        self.ai.lock().map(|rt| rt.file.is_some()).unwrap_or(false)
    }

    /// Save AI settings: writes `ai.config.json` when there is one and updates the live config at once.
    pub fn save_ai_config(&self, cfg: &AiConfig) -> Result<bool, String> {
        let Ok(mut rt) = self.ai.lock() else {
            return Err("AI settings are busy. Try again.".into());
        };
        let Some(file) = rt.file.clone() else {
            rt.config = cfg.clone();
            return Ok(false);
        };
        if let Some(parent) = file.parent().filter(|p| !p.as_os_str().is_empty()) {
            let _ = std::fs::create_dir_all(parent);
        }
        let mut doc = serde_json::Map::new();
        doc.insert("provider".into(), json!(cfg.provider_label()));
        doc.insert("base_url".into(), json!(cfg.base_url));
        doc.insert("api_key".into(), json!(cfg.api_key));
        doc.insert("model".into(), json!(cfg.model));
        if cfg.timeout_seconds != 60 {
            doc.insert("timeout_seconds".into(), json!(cfg.timeout_seconds));
        }
        let text = serde_json::to_string_pretty(&Value::Object(doc)).map_err(|e| e.to_string())?;
        let tmp = file.with_extension("json.tmp");
        std::fs::write(&tmp, format!("{text}\n")).map_err(|e| format!("Could not write {}: {e}", file.display()))?;
        std::fs::rename(&tmp, &file).map_err(|e| {
            let _ = std::fs::remove_file(&tmp);
            format!("Could not save {}: {e}", file.display())
        })?;
        rt.config = cfg.clone();
        rt.modified = std::fs::metadata(&file).and_then(|m| m.modified()).ok();
        Ok(true)
    }

    /// The configured server admin email (empty when the admin account is off).
    pub fn admin_email(&self) -> &str {
        &self.admin_email
    }

    /// True when the configured admin account existed when the server started.
    pub fn admin_account_ready(&self) -> bool {
        self.admin_account_id.is_some()
    }

    /// Set the project folder that the admin update pulls and rebuilds.
    pub fn with_app_dir(mut self, dir: impl Into<PathBuf>) -> Self {
        self.app_dir = dir.into();
        self
    }

    /// Point the server at an `ai.config.json` file. A missing file is watched too, so adding
    /// one later switches AI on without a restart. Edits to the file reload automatically.
    pub fn with_ai_config_file(mut self, path: impl Into<PathBuf>) -> Self {
        let path = path.into();
        let runtime = if path.exists() {
            match read_ai_file(&path) {
                Ok((config, modified)) => AiRuntime { config, file: Some(path), modified: Some(modified) },
                Err(message) => {
                    eprintln!("Warning: {message}. Using the environment AI settings instead.");
                    let mut rt = AiRuntime { config: AiConfig::new("", "", "auto", 60), file: None, modified: None };
                    if let Ok(guard) = self.ai.lock() {
                        rt.config = guard.config.clone();
                    }
                    rt
                }
            }
        } else {
            let mut rt = AiRuntime { config: AiConfig::new("", "", "auto", 60), file: Some(path), modified: None };
            if let Ok(guard) = self.ai.lock() {
                rt.config = guard.config.clone();
            }
            rt
        };
        self.ai = Arc::new(StdMutex::new(runtime));
        self
    }

    /// Current AI settings. Re-reads `ai.config.json` when the file changed.
    pub fn ai_config(&self) -> AiConfig {
        if let Ok(mut rt) = self.ai.lock() {
            if let Some(file) = rt.file.clone() {
                let current = std::fs::metadata(&file).and_then(|m| m.modified()).ok();
                let changed = match (&current, &rt.modified) {
                    (Some(now), Some(before)) => now != before,
                    (Some(_), None) => true,
                    _ => false,
                };
                if changed {
                    if let Some(modified) = current {
                        match read_ai_file(&file) {
                            Ok((config, modified)) => {
                                rt.config = config;
                                rt.modified = Some(modified);
                            }
                            Err(message) => {
                                eprintln!("Warning: {message}. Keeping the previous AI settings.");
                                rt.modified = Some(modified);
                            }
                        }
                    }
                }
            }
            return rt.config.clone();
        }
        AiConfig::new("", "", "auto", 60)
    }

    /// Set the folder that holds downloadable app builds (default: `<data_dir>/downloads`).
    pub fn with_downloads(mut self, dir: impl Into<PathBuf>) -> Self {
        self.downloads_dir = dir.into();
        self
    }

    /// Set the GitHub repository (`owner/name`) whose latest release supplies the downloads.
    pub fn with_github_repo(mut self, repo: impl Into<String>) -> Self {
        self.github_repo = repo.into().trim().trim_matches('/').to_string();
        self
    }
}

#[derive(Default)]
struct SyncStore {
    loaded: HashSet<String>,
    logs: HashMap<String, WorkspaceLog>,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
struct WorkspaceLog {
    cursor: u64,
    records: BTreeMap<String, StoredRecord>,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
struct StoredRecord {
    seq: u64,
    record: SyncRecord,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct SyncRequest {
    pub workspace: String,
    #[serde(default)]
    pub since: u64,
    #[serde(default)]
    pub records: Vec<SyncRecord>,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct SyncResponse {
    pub cursor: u64,
    pub records: Vec<SyncRecord>,
    pub applied: usize,
    pub ignored: usize,
}

#[derive(Deserialize, Debug)]
pub struct AiChatRequest {
    messages: Vec<ChatMessage>,
    #[serde(default)]
    temperature: Option<f32>,
    #[serde(default)]
    max_tokens: Option<u32>,
    /// When true the proxy asks Omniroute to stream (Server-Sent Events).
    #[serde(default)]
    stream: Option<bool>,
}

fn valid_workspace(workspace: &str) -> bool {
    (16..=80).contains(&workspace.len()) && workspace.chars().all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_')
}

fn error_json(status: StatusCode, code: &str, message: impl Into<String>) -> Response {
    (status, Json(json!({ "error": code, "message": message.into() }))).into_response()
}

/// Older Keystone versions kept each workspace as a JSON file. Read it once so existing
/// data carries over into the database; the old file is left untouched on disk.
fn legacy_log_path(data_dir: &FsPath, workspace: &str) -> PathBuf {
    data_dir.join("workspaces").join(format!("{workspace}.json"))
}

fn load_log(state: &AppState, workspace: &str) -> WorkspaceLog {
    match state.db.load_workspace(workspace) {
        Ok(Some(json)) => serde_json::from_str(&json).unwrap_or_default(),
        _ => std::fs::read(legacy_log_path(&state.data_dir, workspace))
            .ok()
            .and_then(|bytes| serde_json::from_slice(&bytes).ok())
            .unwrap_or_default(),
    }
}

fn persist_log(state: &AppState, workspace: &str, log: &WorkspaceLog) -> Result<(), String> {
    let json = serde_json::to_string(log).map_err(|e| format!("Could not encode workspace: {e}"))?;
    state.db.save_workspace(workspace, &json)
}

/// Clean a `KEYSTONE_ADMIN_EMAIL` value. Empty, `off`, `none` and `disabled` turn the account off.
fn normalize_admin_email(raw: &str) -> String {
    let email = raw.trim().to_lowercase();
    if matches!(email.as_str(), "" | "off" | "none" | "disabled") {
        String::new()
    } else {
        email
    }
}

/// True when Settings → Server admin can be used: an admin account email or an admin token is set.
fn admin_update_enabled(state: &AppState) -> bool {
    !state.admin_email.is_empty() || !state.admin_token.is_empty()
}

/// True when the signed-in account is the server admin matched at start-up.
fn is_admin_account(state: &AppState, account: &Account) -> bool {
    state.admin_account_id.as_deref() == Some(account.id.as_str())
}

/// The configured server admin account is the owner.
fn is_owner_account(state: &AppState, account: &Account) -> bool {
    account.role == "owner" || is_admin_account(state, account)
}

/// Owner, admins created in the admin panel, and the configured admin account can open the panel.
fn can_admin(state: &AppState, account: &Account) -> bool {
    is_admin_account(state, account) || account.role == "admin" || account.role == "owner"
}

fn effective_role(state: &AppState, account: &Account) -> &'static str {
    if is_owner_account(state, account) {
        "owner"
    } else {
        match account.role.as_str() {
            "admin" => "admin",
            "vip" => "vip",
            "pro" => "pro",
            _ => "free",
        }
    }
}

/// What each role gets from the server AI. VIP, Owner and Admin are unrestricted; PRO is
/// lightly limited; the Free Plan gets a small daily taster. Own API keys never touch this.
#[derive(Clone, Copy)]
struct PlanLimits {
    label: &'static str,
    daily_requests: Option<u32>,
    max_output_tokens: u32,
    max_input_chars: usize,
    max_messages: usize,
}

fn plan_for_role(role: &str) -> PlanLimits {
    match role {
        "owner" | "admin" | "vip" => PlanLimits {
            label: match role { "owner" => "Owner", "admin" => "Admin", _ => "VIP" },
            daily_requests: None,
            max_output_tokens: 8192,
            max_input_chars: 80_000,
            max_messages: 40,
        },
        "pro" => PlanLimits { label: "PRO", daily_requests: Some(120), max_output_tokens: 3072, max_input_chars: 36_000, max_messages: 24 },
        _ => PlanLimits { label: "Free Plan", daily_requests: Some(15), max_output_tokens: 1024, max_input_chars: 12_000, max_messages: 12 },
    }
}

fn utc_day() -> String {
    chrono::Utc::now().format("%Y-%m-%d").to_string()
}

fn ai_used_today(state: &AppState, account_id: &str) -> u32 {
    let day = utc_day();
    state
        .ai_usage
        .lock()
        .ok()
        .and_then(|map| map.get(account_id).filter(|(d, _)| *d == day).map(|(_, n)| *n))
        .unwrap_or(0)
}

fn bump_ai_use(state: &AppState, account_id: &str) -> u32 {
    let day = utc_day();
    let Ok(mut map) = state.ai_usage.lock() else { return 0 };
    // Keep the map small: drop entries from earlier days now and then.
    if map.len() > 512 {
        map.retain(|_, (d, _)| *d == day);
    }
    let entry = map.entry(account_id.to_string()).or_insert((day, 0));
    entry.1 = entry.1.saturating_add(1);
    entry.1
}

fn plan_json(state: &AppState, account: Option<&Account>) -> Value {
    let role = account.map(|a| effective_role(state, a)).unwrap_or("free");
    let limits = plan_for_role(role);
    let used = account.map(|a| ai_used_today(state, &a.id)).unwrap_or(0);
    json!({
        "signed_in": account.is_some(),
        "role": role,
        "label": limits.label,
        "daily_limit": limits.daily_requests,
        "used": used,
        "remaining": limits.daily_requests.map(|l| l.saturating_sub(used)),
        "max_output_tokens": limits.max_output_tokens,
        "max_messages": limits.max_messages,
        "max_input_chars": limits.max_input_chars,
        "resets": "daily_utc",
        "own_key_supported": true,
    })
}

fn profile_json(p: &Profile) -> Value {
    json!({
        "friend_code": p.friend_code,
        "bio": p.bio,
        "avatar": p.avatar,
        "tags": p.profile_tags,
        "badges": p.badges,
        "show_badges": p.show_badges,
        "share_study_time": p.share_study_time,
        "allow_friends": p.allow_friends,
        "private_profile": p.private_profile,
        "study_week": p.study_week,
        "study_minutes": p.study_minutes,
    })
}

fn empty_profile(user_id: &str) -> Profile {
    Profile {
        user_id: user_id.to_string(),
        friend_code: String::new(),
        bio: String::new(),
        avatar: String::new(),
        profile_tags: Vec::new(),
        badges: Vec::new(),
        show_badges: true,
        share_study_time: true,
        allow_friends: true,
        private_profile: false,
        study_week: String::new(),
        study_minutes: 0,
    }
}

fn has_permission(state: &AppState, account: &Account, perm: &str) -> bool {
    if is_owner_account(state, account) {
        return true;
    }
    account.permissions.iter().any(|p| p == "*" || p == perm)
}

/// Signed-in admin account with the needed permission (None = any admin).
fn require_panel(state: &AppState, headers: &HeaderMap, perm: Option<&str>) -> Result<Account, Response> {
    let account = require_account(state, headers)?;
    if !can_admin(state, &account) {
        return Err(error_json(StatusCode::FORBIDDEN, "not_admin", "This area is only for admin accounts."));
    }
    if let Some(perm) = perm {
        if !has_permission(state, &account, perm) {
            return Err(error_json(
                StatusCode::FORBIDDEN,
                "missing_permission",
                format!("This admin account does not have the '{perm}' permission."),
            ));
        }
    }
    Ok(account)
}

/// Public health check: status, name and version only. Server details (AI provider, model and
/// setup flags) are added only for a signed-in account, so anonymous visitors learn nothing
/// about the server's internal setup.
pub async fn health(State(state): State<AppState>, headers: HeaderMap) -> Json<Value> {
    let mut body = json!({
        "status": "ok",
        "name": "keystone",
        "version": keystone_core::VERSION,
    });
    let signed_in = session_token(&headers)
        .and_then(|token| state.db.account_for_session(&token).ok().flatten())
        .is_some();
    if signed_in {
        let ai = state.ai_config();
        body["ai_configured"] = json!(ai.configured());
        body["ai_provider"] = json!(ai.provider_label());
        body["ai_model"] = json!(ai.model);
    }
    Json(body)
}

fn valid_record(rec: &SyncRecord) -> bool {
    !rec.key.is_empty() && rec.key.len() <= 300 && rec.kind.len() <= 40 && rec.id.len() <= 160
}

/// Push records and pull everything changed after `since`.
pub async fn sync(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(req): Json<SyncRequest>,
) -> Result<Json<SyncResponse>, Response> {
    if !valid_workspace(&req.workspace) {
        return Err(error_json(StatusCode::BAD_REQUEST, "invalid_workspace", "Workspace id must be 16–80 letters, numbers, - or _."));
    }
    if req.records.len() > MAX_SYNC_RECORDS {
        return Err(error_json(StatusCode::PAYLOAD_TOO_LARGE, "too_many_records", format!("A sync can carry at most {MAX_SYNC_RECORDS} records.")));
    }
    for rec in &req.records {
        if !valid_record(rec) {
            return Err(error_json(StatusCode::BAD_REQUEST, "invalid_record", "A sync record has an invalid key or id."));
        }
    }
    // Accounts can opt out of server storage. Their workspace is deleted and stays private to each device.
    let owned = match state.db.workspace_sync_allowed(&req.workspace) {
        Ok(Some(false)) => {
            return Err(error_json(
                StatusCode::FORBIDDEN,
                "sync_disabled",
                "Cloud sync is off for this account. Turn it on in Account to store your work on the server.",
            ));
        }
        Ok(value) => value,
        Err(message) => return Err(error_json(StatusCode::INTERNAL_SERVER_ERROR, "server_error", message)),
    };
    // A workspace owned by an account only accepts writes from that account's signed-in session.
    if owned == Some(true) && !req.records.is_empty() {
        let account = require_account(&state, &headers)?;
        if account.workspace != req.workspace {
            return Err(error_json(StatusCode::FORBIDDEN, "workspace_forbidden", "This workspace belongs to another account."));
        }
    }

    let mut store = state.store.lock().await;
    if !store.loaded.contains(&req.workspace) {
        let log = load_log(&state, &req.workspace);
        store.logs.insert(req.workspace.clone(), log);
        store.loaded.insert(req.workspace.clone());
    }
    let before = store.logs.get(&req.workspace).cloned().unwrap_or_default();
    let mut log = before.clone();
    let mut applied = 0usize;
    let mut ignored = 0usize;

    for rec in req.records {
        match log.records.get(&rec.key) {
            Some(existing) if rec.rev <= existing.record.rev => {
                ignored += 1;
            }
            _ => {
                log.cursor = log.cursor.saturating_add(1);
                let seq = log.cursor;
                log.records.insert(rec.key.clone(), StoredRecord { seq, record: rec });
                applied += 1;
            }
        }
    }

    if applied > 0 {
        if let Err(message) = persist_log(&state, &req.workspace, &log) {
            store.logs.insert(req.workspace.clone(), before);
            return Err(error_json(StatusCode::INTERNAL_SERVER_ERROR, "persist_failed", message));
        }
    }
    store.logs.insert(req.workspace.clone(), log.clone());

    let mut changed: Vec<StoredRecord> = log.records.values().filter(|r| r.seq > req.since).cloned().collect();
    changed.sort_by_key(|r| r.seq);
    let response = SyncResponse {
        cursor: log.cursor,
        records: changed.into_iter().map(|r| r.record).collect(),
        applied,
        ignored,
    };
    Ok(Json(response))
}

/// Convenience for the CLI: pull + push over HTTP.
pub async fn http_sync(
    client: &reqwest::Client,
    server: &str,
    code: &str,
    since: u64,
    records: Vec<SyncRecord>,
) -> Result<SyncResponse, String> {
    let server = server.trim().trim_end_matches('/');
    if !server.starts_with("https://") {
        return Err("The Keystone server must use https://.".into());
    }
    let workspace = derive_workspace_id(code);
    let url = format!("{server}/api/sync");
    let res = client
        .post(&url)
        .json(&SyncRequest { workspace, since, records })
        .send()
        .await
        .map_err(|e| format!("Could not reach the Keystone server at {server}: {e}"))?;
    let status = res.status();
    if !status.is_success() {
        let text = res.text().await.unwrap_or_default();
        return Err(format!("Sync server returned {status}: {}", text.chars().take(300).collect::<String>()));
    }
    res.json::<SyncResponse>().await.map_err(|e| format!("The sync server sent an unexpected response: {e}"))
}

fn extract_ai_content(value: &Value) -> Result<String, String> {
    let choice = value.get("choices").and_then(|v| v.as_array()).and_then(|a| a.first()).ok_or("The AI service returned no choices.")?;
    if let Some(content) = choice.pointer("/message/content") {
        if let Some(text) = content.as_str() {
            if !text.trim().is_empty() { return Ok(text.to_string()); }
        }
        if let Some(parts) = content.as_array() {
            let joined = parts.iter().filter_map(|p| p.get("text").and_then(|v| v.as_str())).collect::<Vec<_>>().join("\n");
            if !joined.trim().is_empty() { return Ok(joined); }
        }
    }
    if let Some(text) = choice.get("text").and_then(|v| v.as_str()) {
        if !text.trim().is_empty() { return Ok(text.to_string()); }
    }
    Err("The AI service returned no text.".into())
}

/// OpenAI-compatible AI proxy. Uses the server's AI key and enforces the plan limits:
/// Free Plan gets a small daily taster, PRO is lightly limited, VIP/Owner/Admin are unlimited.
/// Callers can skip the server key entirely by using their own API key directly in the app.
pub async fn ai_chat(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(req): Json<AiChatRequest>,
) -> Result<Response, Response> {
    let account = require_account(&state, &headers).map_err(|_| {
        error_json(
            StatusCode::UNAUTHORIZED,
            "sign_in_required",
            "Sign in to your Keystone account to use the server AI, or add your own API key in Settings → AI.",
        )
    })?;
    let limits = plan_for_role(effective_role(&state, &account));
    if req.messages.is_empty() || req.messages.len() > limits.max_messages {
        return Err(error_json(
            StatusCode::BAD_REQUEST,
            "invalid_messages",
            format!("Send between 1 and {} messages.", limits.max_messages),
        ));
    }
    let mut total_chars = 0usize;
    for msg in &req.messages {
        if !matches!(msg.role.as_str(), "system" | "user" | "assistant") {
            return Err(error_json(StatusCode::BAD_REQUEST, "invalid_role", "Message roles must be system, user or assistant."));
        }
        if msg.content.trim().is_empty() {
            return Err(error_json(StatusCode::BAD_REQUEST, "empty_message", "A message was empty."));
        }
        total_chars += msg.content.chars().count();
    }
    if total_chars > limits.max_input_chars {
        let message = match limits.daily_requests {
            None => "This conversation is too long. Start a new chat.".to_string(),
            Some(_) => format!(
                "This conversation is too long for the {} ({} characters per request). Start a new chat, or add your own API key in Settings → AI for longer prompts.",
                limits.label, limits.max_input_chars
            ),
        };
        return Err(error_json(StatusCode::PAYLOAD_TOO_LARGE, "plan_limit", message));
    }
    if let Some(limit) = limits.daily_requests {
        if ai_used_today(&state, &account.id) >= limit {
            return Err(error_json(
                StatusCode::TOO_MANY_REQUESTS,
                "ai_limit_reached",
                format!(
                    "Today's {} AI limit is used up ({limit} requests a day). It resets tomorrow. For unlimited AI now, add your own API key in Settings → AI, or ask the owner for PRO or VIP.",
                    limits.label
                ),
            ));
        }
    }

    // SECURITY: the server's key is only ever sent to the server-configured base URL.
    // No request header can change the key, the URL or the model.
    let ai = state.ai_config();
    let label = ai.provider_label().to_string();
    let key = ai.api_key.trim().to_string();
    let base = ai.base_url.trim().trim_end_matches('/').to_string();
    let model = if ai.model.trim().is_empty() { "auto".to_string() } else { ai.model.trim().to_string() };
    if key.is_empty() {
        return Err(error_json(
            StatusCode::SERVICE_UNAVAILABLE,
            "omniroute_not_configured",
            format!("{label} is not connected. Add your API key to ai.config.json on the Keystone server, or use your own API key in Settings → AI."),
        ));
    }
    if !(base.starts_with("http://") || base.starts_with("https://")) {
        return Err(error_json(StatusCode::BAD_REQUEST, "invalid_base_url", "The AI base URL in ai.config.json must start with http:// or https://."));
    }
    let endpoint = if base.ends_with("/chat/completions") {
        base.clone()
    } else {
        format!("{base}/chat/completions")
    };

    let mut body = json!({
        "model": model,
        "messages": req.messages,
        "temperature": req.temperature.unwrap_or(0.4).clamp(0.0, 2.0),
        "stream": req.stream.unwrap_or(false),
    });
    // The plan caps answer length; a caller can ask for fewer tokens, never more.
    let max_tokens = req.max_tokens.unwrap_or(limits.max_output_tokens).clamp(64, limits.max_output_tokens);
    body["max_tokens"] = json!(max_tokens);

    let upstream = state
        .http
        .post(&endpoint)
        .bearer_auth(&key)
        .header("content-type", "application/json")
        .timeout(Duration::from_secs(ai.timeout_seconds))
        .json(&body)
        .send()
        .await;

    let res = match upstream {
        Ok(r) => r,
        Err(e) if e.is_timeout() => {
            return Err(error_json(StatusCode::GATEWAY_TIMEOUT, "omniroute_timeout", format!("{label} timed out. Try again or use a smaller prompt.")));
        }
        Err(_) => {
            return Err(error_json(
                StatusCode::BAD_GATEWAY,
                "omniroute_unreachable",
                format!("Could not reach {label} at {base}. Check that the AI service is running and the base URL in ai.config.json is correct."),
            ));
        }
    };

    let status = res.status();
    let upstream_type = res
        .headers()
        .get("content-type")
        .and_then(|v| v.to_str().ok())
        .unwrap_or("")
        .to_lowercase();
    // Pass an upstream event stream straight through without buffering. Providers that ignore
    // `stream` (or return JSON errors) fall through to the normal JSON handling below.
    if status.is_success() && req.stream.unwrap_or(false) && upstream_type.contains("text/event-stream") {
        bump_ai_use(&state, &account.id);
        let stream = res
            .bytes_stream()
            .map_err(|e| std::io::Error::new(std::io::ErrorKind::Other, e));
        return Response::builder()
            .status(StatusCode::OK)
            .header("content-type", "text/event-stream; charset=utf-8")
            .header("cache-control", "no-cache, no-transform")
            .header("x-accel-buffering", "no")
            .header("x-ai-plan", limits.label)
            .body(Body::from_stream(stream))
            .map_err(|_| error_json(StatusCode::INTERNAL_SERVER_ERROR, "stream_failed", "Could not start the answer stream."));
    }
    let payload: Value = match res.json::<Value>().await {
        Ok(v) => v,
        Err(_) => {
            return Err(error_json(StatusCode::BAD_GATEWAY, "omniroute_bad_response", format!("{label} returned a response that was not JSON.")));
        }
    };
    if !status.is_success() {
        let upstream_message = payload
            .pointer("/error/message")
            .or_else(|| payload.get("message"))
            .and_then(|v| v.as_str())
            .unwrap_or("The AI provider rejected the request.")
            .chars()
            .take(400)
            .collect::<String>();
        let friendly = match status.as_u16() {
            401 | 403 => "The AI service rejected the API key. Check the key in ai.config.json on the Keystone server.".to_string(),
            429 => "The AI service is rate-limiting requests. Wait a moment and try again.".to_string(),
            _ => upstream_message,
        };
        return Err(error_json(StatusCode::BAD_GATEWAY, "omniroute_error", friendly));
    }

    let content = match extract_ai_content(&payload) {
        Ok(c) => c,
        Err(e) => return Err(error_json(StatusCode::BAD_GATEWAY, "omniroute_empty", e)),
    };
    bump_ai_use(&state, &account.id);
    Ok(Json(json!({
        "content": content,
        "model": payload.get("model").and_then(|v| v.as_str()).unwrap_or(&model),
        "usage": payload.get("usage").cloned().unwrap_or(Value::Null),
        "plan": plan_json(&state, Some(&account)),
    }))
    .into_response())
}

/// Plan and today's usage for the signed-in account (or the Free Plan when signed out).
pub async fn ai_plan(State(state): State<AppState>, headers: HeaderMap) -> Response {
    match require_account(&state, &headers) {
        Ok(account) => Json(json!({ "ok": true, "plan": plan_json(&state, Some(&account)) })).into_response(),
        Err(_) => Json(json!({ "ok": true, "plan": plan_json(&state, None) })).into_response(),
    }
}

// ----------------------------- deep research search -----------------------------

#[derive(Deserialize, Debug)]
pub struct ResearchSearchRequest {
    #[serde(default)]
    query: Option<String>,
    #[serde(default)]
    queries: Option<Vec<String>>,
    #[serde(default)]
    limit: Option<usize>,
}

#[derive(Serialize, Clone, Debug, PartialEq)]
struct ResearchSource {
    id: String,
    title: String,
    authors: Vec<String>,
    year: Option<i32>,
    venue: String,
    url: String,
    #[serde(rename = "abstract")]
    abstract_text: String,
    citations: u64,
    database: String,
    kind: String,
    doi: String,
    open_access: bool,
}

fn clean_inline_text(raw: &str) -> String {
    let mut out = String::with_capacity(raw.len());
    let mut in_tag = false;
    for ch in raw.chars() {
        match ch {
            '<' => in_tag = true,
            '>' => in_tag = false,
            _ if !in_tag => out.push(ch),
            _ => {}
        }
    }
    out.replace("&amp;", "&")
        .replace("&lt;", "<")
        .replace("&gt;", ">")
        .replace("&quot;", "\"")
        .replace("&#39;", "'")
        .replace("&nbsp;", " ")
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ")
}

fn clip_text(text: &str, max: usize) -> String {
    let clean = text.trim();
    if clean.chars().count() <= max {
        return clean.to_string();
    }
    let mut out: String = clean.chars().take(max.saturating_sub(1)).collect();
    out.push('…');
    out
}

fn parse_year(value: Option<&Value>) -> Option<i32> {
    match value {
        Some(Value::Number(n)) => n.as_i64().map(|v| v as i32).filter(|y| (1900..=2100).contains(y)),
        Some(Value::String(s)) => s
            .chars()
            .filter(|c| c.is_ascii_digit())
            .collect::<String>()
            .get(0..4)
            .and_then(|y| y.parse::<i32>().ok())
            .filter(|y| (1900..=2100).contains(y)),
        _ => None,
    }
}

fn string_list(value: Option<&Value>) -> Vec<String> {
    match value {
        Some(Value::Array(items)) => items
            .iter()
            .map(|v| match v {
                Value::String(s) => s.clone(),
                other => other.get("name").and_then(|n| n.as_str()).unwrap_or("").to_string(),
            })
            .filter(|s| !s.is_empty())
            .collect(),
        Some(Value::String(s)) => vec![s.clone()],
        _ => Vec::new(),
    }
}

fn classify_research_kind(types: &[String], title: &str) -> String {
    let t = types.join(" ").to_lowercase();
    let title_l = title.to_lowercase();
    let review = t.contains("review")
        || t.contains("meta-analysis")
        || title_l.contains("systematic review")
        || title_l.contains("meta-analysis")
        || title_l.contains("meta analysis");
    let preprint = t.contains("preprint") || t.contains("posted-content") || title_l.contains("preprint");
    if preprint && !review {
        return "preprint".to_string();
    }
    if review {
        return "review".to_string();
    }
    if t.contains("journal") || t.contains("article") || t.contains("paper") || t.is_empty() {
        return "study".to_string();
    }
    "other".to_string()
}

fn parse_europepmc(payload: &Value) -> Vec<ResearchSource> {
    let items = payload
        .pointer("/resultList/result")
        .and_then(|v| v.as_array())
        .cloned()
        .unwrap_or_default();
    let mut out = Vec::new();
    for (i, item) in items.iter().enumerate() {
        let title = clean_inline_text(item.get("title").and_then(|v| v.as_str()).unwrap_or(""));
        if title.is_empty() {
            continue;
        }
        let subtitle = clean_inline_text(item.get("subtitle").and_then(|v| v.as_str()).unwrap_or(""));
        let title = if !subtitle.is_empty() && !title.to_lowercase().contains(&subtitle.to_lowercase()) {
            format!("{title}: {subtitle}")
        } else {
            title
        };
        let authors = item
            .get("authorString")
            .and_then(|v| v.as_str())
            .map(|s| {
                s.split(',')
                    .map(|a| a.trim().trim_end_matches('.').to_string())
                    .filter(|a| !a.is_empty())
                    .take(4)
                    .collect::<Vec<_>>()
            })
            .unwrap_or_default();
        let year = parse_year(item.get("pubYear"));
        let venue = clean_inline_text(item.get("journalTitle").and_then(|v| v.as_str()).unwrap_or(""));
        let doi = item.get("doi").and_then(|v| v.as_str()).unwrap_or("").trim().to_lowercase();
        let pmid = item.get("pmid").and_then(|v| v.as_str()).unwrap_or("");
        let url = if !doi.is_empty() {
            format!("https://doi.org/{doi}")
        } else if !pmid.is_empty() {
            format!("https://europepmc.org/article/MED/{pmid}")
        } else {
            String::new()
        };
        let abstract_text = clip_text(
            &clean_inline_text(item.get("abstractText").and_then(|v| v.as_str()).unwrap_or("")),
            700,
        );
        let citations = item.get("citedByCount").and_then(|v| v.as_u64()).unwrap_or(0);
        let types = string_list(item.pointer("/pubTypeList/pubType"));
        let kind = classify_research_kind(&types, &title);
        let open_access = match item.get("isOpenAccess") {
            Some(Value::Bool(b)) => *b,
            Some(Value::String(s)) => s.eq_ignore_ascii_case("y") || s.eq_ignore_ascii_case("true"),
            _ => false,
        };
        let id = if !pmid.is_empty() {
            format!("pubmed-{pmid}")
        } else if !doi.is_empty() {
            format!("doi-{doi}")
        } else {
            format!("epmc-{i}")
        };
        out.push(ResearchSource { id, title, authors, year, venue, url, abstract_text, citations, database: "PubMed".into(), kind, doi, open_access });
    }
    out
}

fn openalex_abstract(inv: &Value) -> String {
    let Some(map) = inv.as_object() else {
        return String::new();
    };
    let mut words: Vec<(usize, String)> = Vec::new();
    for (word, positions) in map {
        if let Some(list) = positions.as_array() {
            for p in list {
                if let Some(pos) = p.as_u64() {
                    words.push((pos as usize, word.clone()));
                }
            }
        }
    }
    words.sort_by_key(|(pos, _)| *pos);
    words.into_iter().map(|(_, w)| w).collect::<Vec<_>>().join(" ")
}

fn parse_openalex(payload: &Value) -> Vec<ResearchSource> {
    let items = payload.get("results").and_then(|v| v.as_array()).cloned().unwrap_or_default();
    let mut out = Vec::new();
    for item in &items {
        if item.get("is_retracted").and_then(|v| v.as_bool()) == Some(true) {
            continue;
        }
        let title = clean_inline_text(
            item.get("display_name")
                .or_else(|| item.get("title"))
                .and_then(|v| v.as_str())
                .unwrap_or(""),
        );
        if title.is_empty() {
            continue;
        }
        let authors = item
            .get("authorships")
            .and_then(|v| v.as_array())
            .map(|list| {
                list.iter()
                    .filter_map(|a| a.pointer("/author/display_name").and_then(|v| v.as_str()).map(|s| s.to_string()))
                    .take(4)
                    .collect::<Vec<_>>()
            })
            .unwrap_or_default();
        let year = parse_year(item.get("publication_year"));
        let venue = item
            .pointer("/primary_location/source/display_name")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .to_string();
        let doi = item
            .get("doi")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .trim()
            .trim_start_matches("https://doi.org/")
            .trim_start_matches("http://doi.org/")
            .to_lowercase();
        let landing = item.pointer("/primary_location/landing_page_url").and_then(|v| v.as_str()).unwrap_or("");
        let url = if !doi.is_empty() {
            format!("https://doi.org/{doi}")
        } else if !landing.is_empty() {
            landing.to_string()
        } else {
            item.get("id").and_then(|v| v.as_str()).unwrap_or("").to_string()
        };
        let inv = item.get("abstract_inverted_index");
        let abstract_text = clip_text(&inv.map(openalex_abstract).unwrap_or_default(), 700);
        let citations = item.get("cited_by_count").and_then(|v| v.as_u64()).unwrap_or(0);
        let types = vec![item.get("type").and_then(|v| v.as_str()).unwrap_or("").to_string()];
        let kind = classify_research_kind(&types, &title);
        let open_access = item.pointer("/open_access/is_oa").and_then(|v| v.as_bool()).unwrap_or(false);
        let raw_id = item
            .get("id")
            .and_then(|v| v.as_str())
            .map(|s| s.rsplit('/').next().unwrap_or(s).to_string())
            .unwrap_or_else(|| format!("doi-{doi}"));
        out.push(ResearchSource {
            id: format!("openalex-{raw_id}"),
            title,
            authors,
            year,
            venue,
            url,
            abstract_text,
            citations,
            database: "OpenAlex".into(),
            kind,
            doi,
            open_access,
        });
    }
    out
}

fn parse_semantic_scholar(payload: &Value) -> Vec<ResearchSource> {
    let items = payload.get("data").and_then(|v| v.as_array()).cloned().unwrap_or_default();
    let mut out = Vec::new();
    for (i, item) in items.iter().enumerate() {
        let title = clean_inline_text(item.get("title").and_then(|v| v.as_str()).unwrap_or(""));
        if title.is_empty() {
            continue;
        }
        let authors = item
            .get("authors")
            .and_then(|v| v.as_array())
            .map(|list| {
                list.iter()
                    .filter_map(|a| a.get("name").and_then(|v| v.as_str()).map(|s| s.to_string()))
                    .take(4)
                    .collect::<Vec<_>>()
            })
            .unwrap_or_default();
        let year = parse_year(item.get("year"));
        let venue = item.get("venue").and_then(|v| v.as_str()).unwrap_or("").to_string();
        let doi = item.pointer("/externalIds/DOI").and_then(|v| v.as_str()).unwrap_or("").to_lowercase();
        let url = item
            .get("url")
            .and_then(|v| v.as_str())
            .filter(|s| !s.is_empty())
            .map(|s| s.to_string())
            .unwrap_or_else(|| if !doi.is_empty() { format!("https://doi.org/{doi}") } else { String::new() });
        let abstract_text = clip_text(&clean_inline_text(item.get("abstract").and_then(|v| v.as_str()).unwrap_or("")), 700);
        let citations = item.get("citationCount").and_then(|v| v.as_u64()).unwrap_or(0);
        let types = string_list(item.get("publicationTypes"));
        let kind = classify_research_kind(&types, &title);
        let open_access = item.get("isOpenAccess").and_then(|v| v.as_bool()).unwrap_or(false)
            || item.get("openAccessPdf").map(|v| !v.is_null()).unwrap_or(false);
        let id = item
            .get("paperId")
            .and_then(|v| v.as_str())
            .map(|s| format!("s2-{s}"))
            .unwrap_or_else(|| format!("s2-{i}-{doi}"));
        out.push(ResearchSource { id, title, authors, year, venue, url, abstract_text, citations, database: "Semantic Scholar".into(), kind, doi, open_access });
    }
    out
}

fn normalise_research_title(title: &str) -> String {
    title.to_lowercase().chars().filter(|c| c.is_ascii_alphanumeric()).take(100).collect()
}

fn research_rank_score(src: &ResearchSource) -> i64 {
    let base: i64 = match src.kind.as_str() {
        // Reviews and meta-analyses always rank above single studies.
        "review" => 1000,
        "study" => 180,
        "other" => 80,
        _ => 40,
    };
    let cites = if src.citations == 0 {
        0
    } else {
        (((src.citations as f64) + 1.0).ln() * 60.0) as i64
    };
    let current_year = chrono::Utc::now().format("%Y").to_string().parse::<i64>().unwrap_or(2026);
    let recency = src
        .year
        .map(|y| {
            let age = (current_year - y as i64).clamp(0, 12);
            (12 - age) * 5
        })
        .unwrap_or(0);
    base + cites + recency + if src.open_access { 15 } else { 0 } + if !src.abstract_text.is_empty() { 20 } else { 0 }
}

fn merge_and_rank_sources(sources: Vec<ResearchSource>, limit: usize) -> Vec<ResearchSource> {
    let mut merged: Vec<ResearchSource> = Vec::new();
    let mut index: HashMap<String, usize> = HashMap::new();
    for src in sources {
        let key = if src.doi.is_empty() {
            format!("t:{}", normalise_research_title(&src.title))
        } else {
            format!("d:{}", src.doi)
        };
        if key == "t:" {
            continue;
        }
        if let Some(&i) = index.get(&key) {
            let existing = &mut merged[i];
            if existing.abstract_text.is_empty() && !src.abstract_text.is_empty() {
                existing.abstract_text = src.abstract_text;
            }
            if existing.citations < src.citations {
                existing.citations = src.citations;
            }
            if existing.authors.is_empty() && !src.authors.is_empty() {
                existing.authors = src.authors;
            }
            if existing.year.is_none() {
                existing.year = src.year;
            }
            if existing.venue.is_empty() && !src.venue.is_empty() {
                existing.venue = src.venue;
            }
            if existing.url.is_empty() && !src.url.is_empty() {
                existing.url = src.url;
            }
            existing.open_access = existing.open_access || src.open_access;
            if src.kind == "review" && existing.kind != "review" {
                existing.kind = "review".into();
            }
            if src.database == "PubMed" {
                existing.database = "PubMed".into();
            }
        } else {
            index.insert(key, merged.len());
            merged.push(src);
        }
    }
    merged.sort_by(|a, b| {
        research_rank_score(b)
            .cmp(&research_rank_score(a))
            .then_with(|| b.year.unwrap_or(0).cmp(&a.year.unwrap_or(0)))
            .then_with(|| a.title.cmp(&b.title))
    });
    merged.truncate(limit.max(1));
    merged
}

fn research_user_agent() -> String {
    format!("Keystone/{} (https://keystone.ddnsfree.com)", keystone_core::VERSION)
}

async fn fetch_europepmc(http: &reqwest::Client, query: &str) -> Vec<ResearchSource> {
    let Ok(mut url) = reqwest::Url::parse("https://www.ebi.ac.uk/europepmc/webservices/rest/search") else {
        return Vec::new();
    };
    url.query_pairs_mut()
        .append_pair("query", query)
        .append_pair("format", "json")
        .append_pair("pageSize", "8")
        .append_pair("resultType", "core");
    let res = http
        .get(url)
        .header("user-agent", research_user_agent())
        .timeout(Duration::from_secs(12))
        .send()
        .await;
    match res {
        Ok(r) if r.status().is_success() => r.json::<Value>().await.map(|v| parse_europepmc(&v)).unwrap_or_default(),
        _ => Vec::new(),
    }
}

async fn fetch_openalex(http: &reqwest::Client, query: &str) -> Vec<ResearchSource> {
    let Ok(mut url) = reqwest::Url::parse("https://api.openalex.org/works") else {
        return Vec::new();
    };
    url.query_pairs_mut().append_pair("search", query).append_pair("per-page", "8");
    let res = http
        .get(url)
        .header("user-agent", research_user_agent())
        .timeout(Duration::from_secs(12))
        .send()
        .await;
    match res {
        Ok(r) if r.status().is_success() => r.json::<Value>().await.map(|v| parse_openalex(&v)).unwrap_or_default(),
        _ => Vec::new(),
    }
}

async fn fetch_semantic_scholar(http: &reqwest::Client, query: &str) -> Vec<ResearchSource> {
    let Ok(mut url) = reqwest::Url::parse("https://api.semanticscholar.org/graph/v1/paper/search") else {
        return Vec::new();
    };
    url.query_pairs_mut()
        .append_pair("query", query)
        .append_pair("limit", "6")
        .append_pair("fields", "title,abstract,year,venue,authors,citationCount,url,externalIds,publicationTypes,isOpenAccess,openAccessPdf");
    let res = http
        .get(url)
        .header("user-agent", research_user_agent())
        .timeout(Duration::from_secs(12))
        .send()
        .await;
    match res {
        Ok(r) if r.status().is_success() => r.json::<Value>().await.map(|v| parse_semantic_scholar(&v)).unwrap_or_default(),
        _ => Vec::new(),
    }
}

fn normalise_research_queries(req: &ResearchSearchRequest) -> Result<Vec<String>, (&'static str, &'static str)> {
    let mut list: Vec<String> = Vec::new();
    if let Some(q) = &req.query {
        list.push(q.clone());
    }
    if let Some(qs) = &req.queries {
        for q in qs {
            list.push(q.clone());
        }
    }
    let mut out: Vec<String> = Vec::new();
    for raw in list {
        let q = raw.trim().to_string();
        let len = q.chars().count();
        if len < 2 || len > 300 {
            return Err(("invalid_query", "Each research query must be between 2 and 300 characters."));
        }
        if !out.iter().any(|existing| existing.eq_ignore_ascii_case(&q)) {
            out.push(q);
        }
    }
    if out.is_empty() {
        return Err(("invalid_query", "Add a question or topic to research."));
    }
    if out.len() > 4 {
        return Err(("too_many_queries", "Send at most 4 research queries at once."));
    }
    Ok(out)
}

/// Search free scholarly databases (PubMed via Europe PMC, OpenAlex, Semantic Scholar) for
/// a question and return ranked, de-duplicated sources with abstracts for the Deep research
/// synthesis. Signed-in accounts only.
pub async fn research_search(State(state): State<AppState>, headers: HeaderMap, Json(req): Json<ResearchSearchRequest>) -> Response {
    if let Err(response) = require_account(&state, &headers) {
        return response;
    }
    let queries = match normalise_research_queries(&req) {
        Ok(list) => list,
        Err((code, message)) => return error_json(StatusCode::BAD_REQUEST, code, message),
    };
    let limit = req.limit.unwrap_or(10).clamp(4, 16);
    let mut all: Vec<ResearchSource> = Vec::new();
    for query in &queries {
        let (pubmed, openalex, scholar) = tokio::join!(
            fetch_europepmc(&state.http, query),
            fetch_openalex(&state.http, query),
            fetch_semantic_scholar(&state.http, query)
        );
        all.extend(pubmed);
        all.extend(openalex);
        all.extend(scholar);
    }
    let sources = merge_and_rank_sources(all, limit);
    let note = if sources.is_empty() {
        "The research databases did not answer. Check the connection and try again in a moment."
    } else {
        ""
    };
    Json(json!({
        "ok": true,
        "count": sources.len(),
        "query": queries.join(" | "),
        "note": note,
        "sources": sources,
    }))
    .into_response()
}

// ----------------------------- accounts (website login) -----------------------------

#[derive(Deserialize, Debug)]
pub struct RegisterRequest {
    #[serde(default)]
    name: String,
    email: String,
    password: String,
}

#[derive(Deserialize, Debug)]
pub struct LoginRequest {
    email: String,
    password: String,
}

fn auth_error(err: AuthError) -> Response {
    let status = StatusCode::from_u16(err.status()).unwrap_or(StatusCode::INTERNAL_SERVER_ERROR);
    error_json(status, err.code(), err.message())
}

fn cookie_token(headers: &HeaderMap) -> Option<String> {
    let raw = headers.get(COOKIE)?.to_str().ok()?;
    raw.split(';').find_map(|part| {
        let (name, value) = part.trim().split_once('=')?;
        if name.trim() == SESSION_COOKIE {
            Some(value.trim().to_string())
        } else {
            None
        }
    })
}

/// `Authorization: Bearer <session token>`. The Windows and Android apps use this instead of
/// the cookie, because a WebView origin (`tauri.localhost`) is a different site from a
/// Keystone server, where browsers never send a SameSite=Lax cookie.
fn bearer_token(headers: &HeaderMap) -> Option<String> {
    let raw = headers.get(AUTHORIZATION)?.to_str().ok()?.trim();
    let (scheme, value) = raw.split_once(' ')?;
    if !scheme.eq_ignore_ascii_case("bearer") {
        return None;
    }
    let token = value.trim();
    if token.is_empty() || token.len() > 256 {
        return None;
    }
    Some(token.to_string())
}

/// The session token from the cookie (website) or from the Authorization header (app shells).
fn session_token(headers: &HeaderMap) -> Option<String> {
    cookie_token(headers).or_else(|| bearer_token(headers))
}

/// App shells ask for the session token in the JSON reply (`x-keystone-token: 1`) so they can
/// keep it in their own storage. The website never asks, so its token stays in the HttpOnly cookie.
fn wants_session_token(headers: &HeaderMap) -> bool {
    headers
        .get("x-keystone-token")
        .and_then(|v| v.to_str().ok())
        .map(|v| v.trim() == "1")
        .unwrap_or(false)
}

/// True for plain local development and test requests (no TLS needed there).
fn is_local_host_header(host_header: &str) -> bool {
    host_header.is_empty()
        || host_header == "localhost"
        || host_header.starts_with("localhost:")
        || host_header == "127.0.0.1"
        || host_header.starts_with("127.0.0.1:")
        || host_header.starts_with("[::1]")
}

/// True when the request came over HTTPS: a proxy says `x-forwarded-proto: https`, or the
/// request uses any public host. Plain localhost requests in tests stay usable without TLS.
fn is_https_request(headers: &HeaderMap) -> bool {
    let proto = headers
        .get("x-forwarded-proto")
        .and_then(|v| v.to_str().ok())
        .and_then(|v| v.split(',').next())
        .map(|v| v.trim().to_ascii_lowercase())
        .unwrap_or_default();
    if !proto.is_empty() {
        return proto == "https" || proto == "wss";
    }
    let host = headers
        .get("host")
        .and_then(|v| v.to_str().ok())
        .unwrap_or("")
        .trim()
        .to_ascii_lowercase();
    !is_local_host_header(&host)
}

fn session_cookie(token: &str, headers: &HeaderMap) -> String {
    let secure = if is_https_request(headers) { "; Secure" } else { "" };
    format!("{SESSION_COOKIE}={token}; HttpOnly; SameSite=Lax; Path=/; Max-Age={}{secure}", 365 * 24 * 60 * 60)
}

fn clear_cookie(headers: &HeaderMap) -> String {
    let secure = if is_https_request(headers) { "; Secure" } else { "" };
    format!("{SESSION_COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0{secure}")
}

fn auth_payload(state: &AppState, account: &Account) -> Value {
    let role = effective_role(state, account);
    let permissions: Vec<String> = if role == "owner" { vec!["*".to_string()] } else { account.permissions.clone() };
    let profile = state.db.profile_of(&account.id).unwrap_or_else(|_| empty_profile(&account.id));
    json!({
        "authenticated": true,
        "user": {
            "id": account.id,
            "name": account.name,
            "email": account.email,
            "username": account.username,
            "role": role,
            "tags": account.tags,
        },
        "code": account.code,
        "workspace": account.workspace,
        "settings": { "cloud_sync": account.cloud_sync },
        "is_admin": can_admin(state, account),
        "is_owner": is_owner_account(state, account),
        "role": role,
        "tags": account.tags,
        "permissions": permissions,
        "profile": profile_json(&profile),
        "plan": plan_json(state, Some(account)),
        "restored_from_delete": account.restored_from_delete,
        "delete_grace_days": crate::db::DELETE_GRACE_DAYS,
        "two_factor": state.db.two_factor_enabled(&account.id).unwrap_or(false),
        "email_ready": email::load_config(&state.db).ready(),
        "email_prefs": state.db.email_prefs(&account.id).unwrap_or_default(),
    })
}

fn with_session_cookie(payload: Value, token: &str, headers: &HeaderMap) -> Response {
    let mut response = Json(payload).into_response();
    if let Ok(value) = session_cookie(token, headers).parse() {
        response.headers_mut().insert(SET_COOKIE, value);
    }
    response
}

/// Reply to register/login: the session cookie always, plus the raw token when an app asks.
fn session_reply(state: &AppState, account: &Account, token: &str, headers: &HeaderMap) -> Response {
    let payload = if wants_session_token(headers) {
        let mut payload = auth_payload(state, account);
        payload["token"] = json!(token);
        payload
    } else {
        auth_payload(state, account)
    };
    with_session_cookie(payload, token, headers)
}

/// Create an account and sign it in. Each account owns a workspace with its own sync code.
pub async fn register(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(req): Json<RegisterRequest>,
) -> Response {
    let account = match state.db.register(&req.name, &req.email, &req.password) {
        Ok(a) => a,
        Err(e) => return auth_error(e),
    };
    match state.db.create_session(&account.id) {
        Ok(token) => session_reply(&state, &account, &token, &headers),
        Err(e) => auth_error(e),
    }
}

const LOGIN_WINDOW: Duration = Duration::from_secs(15 * 60);
const LOGIN_LOCK: Duration = Duration::from_secs(5 * 60);
const LOGIN_MAX_FAILURES: u32 = 8;
const LOGIN_MAX_KEYS: usize = 4096;

/// The client address as seen by the reverse proxy. Uses the LAST `x-forwarded-for` entry
/// (the address the proxy appended; earlier entries can be supplied by the client), then
/// `x-real-ip` when no forwarded list is present.
fn client_ip(headers: &HeaderMap) -> Option<String> {
    if let Some(forwarded) = headers
        .get("x-forwarded-for")
        .and_then(|v| v.to_str().ok())
        .and_then(|v| v.split(',').rev().map(str::trim).find(|part| !part.is_empty()))
    {
        return Some(forwarded.to_string());
    }
    headers
        .get("x-real-ip")
        .and_then(|v| v.to_str().ok())
        .map(str::trim)
        .filter(|v| !v.is_empty())
        .map(str::to_string)
}

/// Keys that identify a sign-in attempt: the email, plus the client address when a proxy sends it.
fn login_keys(req: &LoginRequest, headers: &HeaderMap) -> Vec<String> {
    let mut keys = vec![format!("email:{}", req.email.trim().to_ascii_lowercase())];
    if let Some(ip) = client_ip(headers) {
        keys.push(format!("ip:{ip}"));
    }
    keys
}

/// Seconds until this attempt is allowed, when a key had too many recent failures.
fn login_retry_after(state: &AppState, keys: &[String]) -> Option<u64> {
    let map = state.login_failures.lock().ok()?;
    keys.iter().find_map(|key| {
        let (first, last, count) = map.get(key)?;
        if *count >= LOGIN_MAX_FAILURES && first.elapsed() < LOGIN_WINDOW && last.elapsed() < LOGIN_LOCK {
            Some(LOGIN_LOCK.saturating_sub(last.elapsed()).as_secs().max(1))
        } else {
            None
        }
    })
}

fn note_login_failure(state: &AppState, keys: &[String]) {
    let Ok(mut map) = state.login_failures.lock() else { return };
    let now = Instant::now();
    if map.len() > LOGIN_MAX_KEYS {
        map.retain(|_, (first, last, _)| first.elapsed() < LOGIN_WINDOW && last.elapsed() < LOGIN_WINDOW);
    }
    for key in keys {
        let entry = map.entry(key.clone()).or_insert((now, now, 0));
        if entry.0.elapsed() >= LOGIN_WINDOW {
            *entry = (now, now, 0);
        }
        entry.1 = now;
        entry.2 += 1;
    }
}

fn clear_login_failures(state: &AppState, keys: &[String]) {
    if let Ok(mut map) = state.login_failures.lock() {
        for key in keys {
            map.remove(key);
        }
    }
}

/// Sign in with email and password. Sets an HttpOnly session cookie.
pub async fn login(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(req): Json<LoginRequest>,
) -> Response {
    let keys = login_keys(&req, &headers);
    if let Some(wait) = login_retry_after(&state, &keys) {
        return error_json(
            StatusCode::TOO_MANY_REQUESTS,
            "too_many_attempts",
            format!("Too many sign-in attempts. Wait {wait} seconds, then try again."),
        );
    }
    let account = match state.db.login(&req.email, &req.password) {
        Ok(a) => a,
        Err(e) => {
            note_login_failure(&state, &keys);
            return auth_error(e);
        }
    };
    clear_login_failures(&state, &keys);
    // Two-factor sign-in: a new device or a new network gets a code by email first.
    match email_api::finish_login(&state, &account, &headers).await {
        Ok(Some(reply)) => return reply,
        Ok(None) => {}
        Err(reply) => return reply,
    }
    match state.db.create_session(&account.id) {
        Ok(token) => session_reply(&state, &account, &token, &headers),
        Err(e) => auth_error(e),
    }
}

/// End the session and clear the cookie.
pub async fn logout(State(state): State<AppState>, headers: HeaderMap) -> Response {
    if let Some(token) = session_token(&headers) {
        let _ = state.db.delete_session(&token);
    }
    let mut response = Json(json!({ "ok": true })).into_response();
    if let Ok(value) = clear_cookie(&headers).parse() {
        response.headers_mut().insert(SET_COOKIE, value);
    }
    response
}

/// Who is signed in on this browser? The web app calls this on start-up.
pub async fn me(State(state): State<AppState>, headers: HeaderMap) -> Response {
    let Some(token) = session_token(&headers) else {
        return Json(json!({ "authenticated": false })).into_response();
    };
    match state.db.account_for_session(&token) {
        Ok(Some(account)) => Json(auth_payload(&state, &account)).into_response(),
        Ok(None) => Json(json!({ "authenticated": false })).into_response(),
        Err(e) => auth_error(e),
    }
}

fn require_account(state: &AppState, headers: &HeaderMap) -> Result<Account, Response> {
    let Some(token) = session_token(headers) else {
        return Err(error_json(StatusCode::UNAUTHORIZED, "unauthorized", "Sign in to your account first."));
    };
    match state.db.account_for_session(&token) {
        Ok(Some(account)) => Ok(account),
        Ok(None) => Err(error_json(StatusCode::UNAUTHORIZED, "unauthorized", "Your session has ended. Sign in again.")),
        Err(e) => Err(auth_error(e)),
    }
}

#[derive(Deserialize, Debug)]
pub struct SyncSettingsRequest {
    cloud_sync: bool,
}

/// Turn server storage on or off for the signed-in account. Turning it off deletes the server
/// copy of the work; the data on each device stays. Turning it on again accepts a fresh upload.
pub async fn account_sync_settings(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(req): Json<SyncSettingsRequest>,
) -> Response {
    let account = match require_account(&state, &headers) {
        Ok(a) => a,
        Err(response) => return response,
    };
    match state.db.set_cloud_sync(&account, req.cloud_sync) {
        Ok(purged) => {
            if !req.cloud_sync {
                // Drop the cached copy too, so no request can read the old log from memory.
                let mut store = state.store.lock().await;
                store.logs.remove(&account.workspace);
                store.loaded.remove(&account.workspace);
            }
            Json(json!({
                "ok": true,
                "settings": { "cloud_sync": req.cloud_sync },
                "purged": purged,
            }))
            .into_response()
        }
        Err(e) => auth_error(e),
    }
}

#[derive(Deserialize, Debug)]
pub struct AccountRestoreRequest {
    #[serde(default)]
    format: String,
    #[serde(default)]
    version: u32,
    #[serde(default)]
    records: Vec<SyncRecord>,
}

/// Replace the signed-in account's server copy with a backup file's records.
/// The app sends the same records it has restored on the device, so both sides match again.
pub async fn account_restore(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(req): Json<AccountRestoreRequest>,
) -> Response {
    let account = match require_account(&state, &headers) {
        Ok(a) => a,
        Err(response) => return response,
    };
    if req.format != "keystone-account-backup" || req.version != 1 {
        return error_json(StatusCode::BAD_REQUEST, "invalid_backup", "That file is not a Keystone account backup.");
    }
    if req.records.len() > MAX_SYNC_RECORDS {
        return error_json(
            StatusCode::PAYLOAD_TOO_LARGE,
            "too_many_records",
            format!("A backup can carry at most {MAX_SYNC_RECORDS} records."),
        );
    }
    let mut log = WorkspaceLog::default();
    for rec in req.records {
        if !valid_record(&rec) {
            return error_json(StatusCode::BAD_REQUEST, "invalid_record", "The backup has a record with an invalid key or id.");
        }
        log.cursor = log.cursor.saturating_add(1);
        let seq = log.cursor;
        log.records.insert(rec.key.clone(), StoredRecord { seq, record: rec });
    }
    let mut store = state.store.lock().await;
    if let Err(message) = persist_log(&state, &account.workspace, &log) {
        return error_json(StatusCode::INTERNAL_SERVER_ERROR, "persist_failed", message);
    }
    if let Err(e) = state.db.set_cloud_sync(&account, true) {
        return auth_error(e);
    }
    store.logs.insert(account.workspace.clone(), log.clone());
    store.loaded.insert(account.workspace.clone());
    Json(json!({
        "ok": true,
        "cursor": log.cursor,
        "restored": log.records.len(),
        "settings": { "cloud_sync": true },
    }))
    .into_response()
}

// ----------------------------- profile -----------------------------

#[derive(Deserialize, Default)]
pub struct ProfileUpdateRequest {
    #[serde(default)]
    name: Option<String>,
    #[serde(default)]
    username: Option<String>,
    #[serde(default)]
    bio: Option<String>,
    #[serde(default)]
    avatar: Option<String>,
    #[serde(default)]
    tags: Option<Vec<String>>,
    #[serde(default)]
    badges: Option<Vec<String>>,
    #[serde(default)]
    show_badges: Option<bool>,
    #[serde(default)]
    share_study_time: Option<bool>,
    #[serde(default)]
    allow_friends: Option<bool>,
    #[serde(default)]
    private_profile: Option<bool>,
}

/// Save the signed-in account's profile: picture, bio, tags, achievements and privacy toggles.
pub async fn account_profile(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(req): Json<ProfileUpdateRequest>,
) -> Response {
    let account = match require_account(&state, &headers) {
        Ok(a) => a,
        Err(r) => return r,
    };
    let mut profile = match state.db.profile_of(&account.id) {
        Ok(p) => p,
        Err(e) => return auth_error(e),
    };
    let mut name_update: Option<String> = None;
    let mut username_update: Option<String> = None;
    if let Some(raw) = &req.name {
        let clean: String = raw.trim().chars().filter(|c| !c.is_control()).take(60).collect();
        if clean.is_empty() {
            return error_json(StatusCode::BAD_REQUEST, "invalid_name", "Enter your name.");
        }
        if clean != account.name {
            name_update = Some(clean);
        }
    }
    if let Some(raw) = &req.username {
        let clean = raw.trim().trim_start_matches('@').to_string();
        // Older accounts can have a handle that predates the safe-character rule. Keeping the
        // same handle is always allowed, so saving a new display name or bio is never blocked.
        let unchanged = clean.eq_ignore_ascii_case(&account.username);
        if !unchanged {
            let ok_len = (3..=24).contains(&clean.chars().count());
            let ok_chars = clean.chars().all(|c| c.is_ascii_alphanumeric() || matches!(c, '_' | '.' | '-'));
            if !ok_len || !ok_chars {
                return error_json(StatusCode::BAD_REQUEST, "invalid_username", "Usernames use 3–24 letters, numbers, dots, dashes or underscores.");
            }
            let reserved = ["admin", "owner", "keystone", "support", "moderator"];
            if reserved.contains(&clean.to_lowercase().as_str()) {
                return error_json(StatusCode::BAD_REQUEST, "invalid_username", "That username is kept for Keystone. Choose another.");
            }
            match state.db.username_taken(&clean, &account.id) {
                Ok(true) => return error_json(StatusCode::CONFLICT, "username_taken", "That username is already taken. Try another."),
                Err(e) => return auth_error(e),
                Ok(false) => {}
            }
            if clean != account.username {
                username_update = Some(clean);
            }
        }
    }
    if let Some(raw) = &req.bio {
        profile.bio = raw.trim().chars().filter(|c| !c.is_control() || *c == '\n').take(160).collect();
    }
    if let Some(raw) = &req.avatar {
        let a = raw.trim();
        if !a.is_empty() {
            let prefix_ok = ["data:image/png;base64,", "data:image/jpeg;base64,", "data:image/webp;base64,"].iter().any(|p| a.starts_with(p));
            if !prefix_ok || a.len() > 220_000 {
                return error_json(StatusCode::BAD_REQUEST, "invalid_avatar", "That picture is not a small PNG, JPG or WebP image.");
            }
        }
        profile.avatar = a.to_string();
    }
    if let Some(tags) = &req.tags {
        let mut clean: Vec<String> = Vec::new();
        for raw in tags {
            let t: String = raw.trim().chars().filter(|c| c.is_ascii_alphanumeric() || matches!(c, ' ' | '&' | '-' | '+')).take(24).collect();
            let t = t.trim().to_string();
            if t.is_empty() || clean.iter().any(|x| x.eq_ignore_ascii_case(&t)) {
                continue;
            }
            clean.push(t);
            if clean.len() >= 5 {
                break;
            }
        }
        profile.profile_tags = clean;
    }
    if let Some(badges) = &req.badges {
        let mut clean: Vec<String> = Vec::new();
        for raw in badges {
            let id = raw.trim().to_lowercase();
            if id.is_empty() || id.len() > 32 || !id.chars().all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '-') {
                continue;
            }
            if !clean.contains(&id) {
                clean.push(id);
            }
            if clean.len() >= 40 {
                break;
            }
        }
        profile.badges = clean;
    }
    if let Some(v) = req.show_badges {
        profile.show_badges = v;
    }
    if let Some(v) = req.share_study_time {
        profile.share_study_time = v;
    }
    if let Some(v) = req.allow_friends {
        profile.allow_friends = v;
    }
    if let Some(v) = req.private_profile {
        profile.private_profile = v;
    }
    if let Err(e) = state.db.save_profile(&profile) {
        return auth_error(e);
    }
    if name_update.is_some() || username_update.is_some() {
        if let Err(e) = state.db.update_identity(&account.id, name_update.as_deref(), username_update.as_deref()) {
            return auth_error(e);
        }
    }
    let fresh = match state.db.account_by_id(&account.id) {
        Ok(Some(a)) => a,
        _ => account,
    };
    Json(auth_payload(&state, &fresh)).into_response()
}

// ----------------------------- friends -----------------------------

fn week_key_now() -> String {
    chrono::Utc::now().format("%G-W%V").to_string()
}

/// Start of the current UTC day, in milliseconds. Shared sessions use UTC days.
fn utc_day_start_ms() -> i64 {
    let now = chrono::Utc::now();
    chrono::DateTime::<chrono::Utc>::from_naive_utc_and_offset(now.date_naive().and_hms_opt(0, 0, 0).unwrap(), chrono::Utc).timestamp_millis()
}

/// Start of the current ISO week (Monday 00:00 UTC), in milliseconds.
fn utc_week_start_ms() -> i64 {
    use chrono::Datelike;
    let now = chrono::Utc::now();
    let today = now.date_naive();
    let monday = today - chrono::Duration::days(today.weekday().num_days_from_monday() as i64);
    chrono::DateTime::<chrono::Utc>::from_naive_utc_and_offset(monday.and_hms_opt(0, 0, 0).unwrap(), chrono::Utc).timestamp_millis()
}

/// Streak and focus minutes worked out from the study sessions merged on the server.
fn study_stats_for(state: &AppState, user_id: &str) -> StudyStats {
    state.db.study_stats(user_id, utc_week_start_ms(), utc_day_start_ms()).unwrap_or_default()
}

/// A status line is shown to friends for 24 hours after it is set.
const STATUS_TTL_MS: i64 = 24 * 60 * 60 * 1000;
const MESSAGE_MAX_CHARS: usize = 500;
const MESSAGES_PER_MINUTE: i64 = 30;

fn active_status(state: &AppState, user_id: &str) -> Option<(String, i64)> {
    let now = chrono::Utc::now().timestamp_millis();
    state
        .db
        .status_of(user_id)
        .ok()
        .flatten()
        .filter(|(text, at)| !text.trim().is_empty() && now - *at <= STATUS_TTL_MS)
}

fn today_day_number() -> i64 {
    chrono::Utc::now().timestamp_millis().div_euclid(86_400_000)
}

/// Current friend streak, whether both friends studied today, and the best run so far.
/// A friend streak counts the days in a row when both friends logged focus time (UTC days).
fn friend_streak(my_days: &HashSet<i64>, their_days: &HashSet<i64>) -> (i64, bool, i64) {
    let today = today_day_number();
    let both = |day: i64| my_days.contains(&day) && their_days.contains(&day);
    let both_today = both(today);
    // Count today when both have studied today; otherwise yesterday keeps the streak alive.
    let mut expected = if both_today { today } else { today - 1 };
    let mut current = 0i64;
    while both(expected) {
        current += 1;
        expected -= 1;
    }
    let mut shared: Vec<i64> = my_days.iter().filter(|d| their_days.contains(d)).copied().collect();
    shared.sort_unstable();
    let mut best = 0i64;
    let mut run = 0i64;
    let mut prev: Option<i64> = None;
    for day in shared {
        run = if prev == Some(day - 1) { run + 1 } else { 1 };
        if run > best {
            best = run;
        }
        prev = Some(day);
    }
    (current, both_today, best)
}

/// What a friend sees about an account. Hiding switches and the private profile are applied
/// here, on the server, so other apps cannot read hidden details.
fn social_person(state: &AppState, account: &Account, is_friend: bool) -> Value {
    let role = effective_role(state, account);
    let profile = state.db.profile_of(&account.id).unwrap_or_else(|_| empty_profile(&account.id));
    let week = week_key_now();
    let stats = study_stats_for(state, &account.id);
    let legacy = if profile.study_week == week { profile.study_minutes.max(0) } else { 0 };
    let minutes_this_week = stats.week_minutes.max(legacy);
    // A private profile shows only the name, username and plan badge to people who are not friends yet.
    let hidden = profile.private_profile && !is_friend;
    let minutes = if profile.share_study_time && !hidden { json!(minutes_this_week) } else { Value::Null };
    // A status line is for friends only, and it fades after 24 hours.
    let (status_text, status_at) = if is_friend {
        match active_status(state, &account.id) {
            Some((text, at)) => (text, Some(at)),
            None => (String::new(), None),
        }
    } else {
        (String::new(), None)
    };
    json!({
        "id": account.id,
        "name": account.name,
        "username": account.username,
        "role": role,
        "avatar": if hidden { "" } else { profile.avatar.as_str() },
        "badges": if profile.show_badges && !hidden { json!(profile.badges) } else { json!([]) },
        "badges_hidden": !profile.show_badges || hidden,
        "week_minutes": minutes,
        "sharing": profile.share_study_time,
        "private_profile": profile.private_profile,
        // The streak is part of shared study time: hidden when the student does not share time.
        "streak_days": if profile.share_study_time && !hidden { stats.streak_days } else { 0 },
        "status": status_text,
        "status_at": status_at,
    })
}

fn social_payload(state: &AppState, account: &Account) -> Result<Value, AuthError> {
    let me_profile = state.db.profile_of(&account.id)?;
    let rows: Vec<FriendshipRow> = state.db.list_friendships(&account.id)?;
    let week = week_key_now();
    let today_day = today_day_number();
    let my_days: HashSet<i64> = state.db.study_days(&account.id).unwrap_or_default().into_iter().collect();
    let summaries = state.db.conversation_summaries(&account.id).unwrap_or_default();
    let mut friends: Vec<Value> = Vec::new();
    let mut incoming: Vec<Value> = Vec::new();
    let mut outgoing: Vec<Value> = Vec::new();
    for row in rows {
        let other_id = if row.requester == account.id { &row.addressee } else { &row.requester };
        let Some(other) = state.db.account_by_id(other_id)? else { continue };
        if other.deleted_at.is_some() {
            continue;
        }
        // A blocked account never shows up in any list, even if an old row is still present.
        if state.db.either_blocked(&account.id, &other.id).unwrap_or(false) {
            continue;
        }
        let accepted = row.status == "accepted";
        let mut person = social_person(state, &other, accepted);
        if accepted {
            person["friendship_id"] = json!(row.id);
            // Friend streak: days in a row when both friends logged focus time. Hidden when
            // either friend does not share study time.
            let other_profile = state.db.profile_of(&other.id).unwrap_or_else(|_| empty_profile(&other.id));
            let their_days: HashSet<i64> = state.db.study_days(&other.id).unwrap_or_default().into_iter().collect();
            let shares = me_profile.share_study_time && other_profile.share_study_time;
            let (current, both_today, best) = if shares { friend_streak(&my_days, &their_days) } else { (0, false, 0) };
            person["friend_streak_days"] = json!(if shares { current } else { 0 });
            person["friend_streak_best"] = json!(if shares { best } else { 0 });
            person["friend_streak_today"] = json!(both_today);
            person["friend_studied_today"] = json!(shares && their_days.contains(&today_day));
            person["my_studied_today"] = json!(my_days.contains(&today_day));
            if let Some(sum) = summaries.get(&other.id) {
                let preview: String = sum.last_body.chars().take(160).collect();
                person["last_message"] = json!(preview);
                person["last_message_at"] = json!(sum.last_at);
                person["last_message_from_me"] = json!(sum.last_from_me);
                person["unread"] = json!(sum.unread);
                person["message_count"] = json!(sum.total);
            }
            friends.push(person);
        } else if row.addressee == account.id {
            person["request_id"] = json!(row.id);
            incoming.push(person);
        } else {
            person["request_id"] = json!(row.id);
            outgoing.push(person);
        }
    }
    friends.sort_by(|a, b| {
        let am = a["week_minutes"].as_i64().unwrap_or(-1);
        let bm = b["week_minutes"].as_i64().unwrap_or(-1);
        bm.cmp(&am).then_with(|| {
            a["name"].as_str().unwrap_or("").to_lowercase().cmp(&b["name"].as_str().unwrap_or("").to_lowercase())
        })
    });
    let me_stats = study_stats_for(state, &account.id);
    let me_legacy = if me_profile.study_week == week { me_profile.study_minutes.max(0) } else { 0 };
    let blocked: Vec<Value> = state
        .db
        .list_blocked_ids(&account.id)
        .unwrap_or_default()
        .into_iter()
        .filter_map(|id| state.db.account_by_id(&id).ok().flatten())
        .map(|a| json!({ "id": a.id, "name": a.name, "username": a.username }))
        .collect();
    let (my_status, my_status_at) = match active_status(state, &account.id) {
        Some((text, at)) => (text, Some(at)),
        None => (String::new(), None),
    };
    let unread_messages: i64 = summaries.values().map(|s| s.unread).sum();
    Ok(json!({
        "ok": true,
        "week_key": week,
        "me": {
            "friend_code": me_profile.friend_code,
            "study_minutes": me_stats.week_minutes.max(me_legacy),
            "share_study_time": me_profile.share_study_time,
            "allow_friends": me_profile.allow_friends,
            "private_profile": me_profile.private_profile,
            "streak_days": me_stats.streak_days,
            "best_streak": me_stats.best_streak,
            "today_minutes": me_stats.today_minutes,
            "studied_today": my_days.contains(&today_day),
            "status": my_status,
            "status_at": my_status_at,
            "unread_messages": unread_messages,
        },
        "friends": friends,
        "incoming": incoming,
        "outgoing": outgoing,
        "blocked": blocked,
    }))
}

fn social_reply(state: &AppState, account: &Account, message: String) -> Response {
    match social_payload(state, account) {
        Ok(mut value) => {
            value["message"] = json!(message);
            Json(value).into_response()
        }
        Err(e) => auth_error(e),
    }
}

/// The signed-in account's friends, requests and own weekly study time.
pub async fn social_state(State(state): State<AppState>, headers: HeaderMap) -> Response {
    let account = match require_account(&state, &headers) {
        Ok(a) => a,
        Err(r) => return r,
    };
    match social_payload(&state, &account) {
        Ok(value) => Json(value).into_response(),
        Err(e) => auth_error(e),
    }
}

#[derive(Deserialize)]
pub struct SocialRequestBody {
    query: String,
}

/// Send a friend request by friend code or @username. If they already asked you, accept instead.
pub async fn social_request(State(state): State<AppState>, headers: HeaderMap, Json(req): Json<SocialRequestBody>) -> Response {
    let account = match require_account(&state, &headers) {
        Ok(a) => a,
        Err(r) => return r,
    };
    let query = req.query.trim();
    if query.is_empty() {
        return error_json(StatusCode::BAD_REQUEST, "invalid_request", "Enter a friend code or @username.");
    }
    let target_id = match state.db.find_account_by_handle(query) {
        Ok(Some(id)) => id,
        Ok(None) => return error_json(StatusCode::NOT_FOUND, "friend_not_found", "No account matches that friend code or username."),
        Err(e) => return auth_error(e),
    };
    if target_id == account.id {
        return error_json(StatusCode::BAD_REQUEST, "self_friend", "That is your own code. Share it with a friend so they can add you.");
    }
    let target = match state.db.account_by_id(&target_id) {
        Ok(Some(a)) if a.deleted_at.is_none() => a,
        Ok(_) => return error_json(StatusCode::NOT_FOUND, "friend_not_found", "No account matches that friend code or username."),
        Err(e) => return auth_error(e),
    };
    // A block works in both directions: neither account can send the other a request.
    if state.db.either_blocked(&account.id, &target.id).unwrap_or(false) {
        return error_json(StatusCode::FORBIDDEN, "request_blocked", "You cannot send a friend request to this account.");
    }
    let target_profile = match state.db.profile_of(&target.id) {
        Ok(p) => p,
        Err(e) => return auth_error(e),
    };
    match state.db.friendship_with(&account.id, &target.id) {
        Ok(Some(row)) if row.status == "accepted" => {
            return error_json(StatusCode::CONFLICT, "already_friends", format!("You and @{} are already friends.", target.username));
        }
        Ok(Some(row)) if row.requester == account.id => {
            return error_json(StatusCode::CONFLICT, "request_sent", format!("You already sent @{} a friend request.", target.username));
        }
        Ok(Some(row)) => {
            if let Err(e) = state.db.accept_friendship(&row.id) {
                return auth_error(e);
            }
            return social_reply(&state, &account, format!("You are now friends with @{}.", target.username));
        }
        Ok(None) => {}
        Err(e) => return auth_error(e),
    }
    if !target_profile.allow_friends {
        return error_json(StatusCode::FORBIDDEN, "friends_off", format!("@{} does not accept friend requests right now.", target.username));
    }
    // Request limits keep the friend system calm and stop spam before many students join.
    const MAX_PENDING_OUTGOING: i64 = 15;
    const MAX_REQUESTS_PER_DAY: i64 = 20;
    const MAX_PENDING_INCOMING: i64 = 60;
    if state.db.count_outgoing_pending(&account.id).unwrap_or(0) >= MAX_PENDING_OUTGOING {
        return error_json(
            StatusCode::TOO_MANY_REQUESTS,
            "request_limit",
            format!("You already have {MAX_PENDING_OUTGOING} friend requests waiting for an answer. Cancel some or wait for replies before sending more."),
        );
    }
    let day_ago = chrono::Utc::now().timestamp_millis() - 24 * 60 * 60 * 1000;
    if state.db.count_requests_sent_since(&account.id, day_ago).unwrap_or(0) >= MAX_REQUESTS_PER_DAY {
        return error_json(
            StatusCode::TOO_MANY_REQUESTS,
            "request_limit",
            format!("You reached today's friend request limit ({MAX_REQUESTS_PER_DAY}). Try again tomorrow."),
        );
    }
    if state.db.count_incoming_pending(&target.id).unwrap_or(0) >= MAX_PENDING_INCOMING {
        return error_json(StatusCode::TOO_MANY_REQUESTS, "request_limit", format!("@{} has too many friend requests waiting right now. Try again later.", target.username));
    }
    if let Err(e) = state.db.insert_friendship(&account.id, &target.id) {
        return auth_error(e);
    }
    // Tell the receiver by email when they switched friend emails on. Never blocks the reply.
    let hook_state = state.clone();
    let from_name = account.name.clone();
    let from_username = account.username.clone();
    let to_id = target.id.clone();
    tokio::spawn(async move {
        email_api::notify_friend_request(&hook_state, &from_name, &from_username, &to_id).await;
    });
    social_reply(&state, &account, format!("Friend request sent to @{}.", target.username))
}

#[derive(Deserialize)]
pub struct SocialRespondBody {
    id: String,
    #[serde(default)]
    accept: bool,
}

/// Accept or decline a friend request sent to the signed-in account.
pub async fn social_respond(State(state): State<AppState>, headers: HeaderMap, Json(req): Json<SocialRespondBody>) -> Response {
    let account = match require_account(&state, &headers) {
        Ok(a) => a,
        Err(r) => return r,
    };
    let row = match state.db.friendship_by_id(&req.id) {
        Ok(Some(r)) => r,
        Ok(None) => return error_json(StatusCode::BAD_REQUEST, "request_missing", "That friend request no longer exists."),
        Err(e) => return auth_error(e),
    };
    if row.addressee != account.id || row.status != "pending" {
        return error_json(StatusCode::FORBIDDEN, "not_yours", "That friend request is not yours to answer.");
    }
    let other = match state.db.account_by_id(&row.requester) {
        Ok(Some(a)) => a,
        _ => return error_json(StatusCode::BAD_REQUEST, "request_missing", "That account no longer exists."),
    };
    let message = if req.accept {
        if let Err(e) = state.db.accept_friendship(&row.id) {
            return auth_error(e);
        }
        format!("You are now friends with @{}.", other.username)
    } else {
        if let Err(e) = state.db.delete_friendship(&row.id) {
            return auth_error(e);
        }
        format!("Friend request from @{} declined.", other.username)
    };
    social_reply(&state, &account, message)
}

#[derive(Deserialize)]
pub struct SocialRemoveBody {
    id: String,
}

/// Remove a friend, or cancel a request you sent. `id` can be a friendship id or account id.
pub async fn social_remove(State(state): State<AppState>, headers: HeaderMap, Json(req): Json<SocialRemoveBody>) -> Response {
    let account = match require_account(&state, &headers) {
        Ok(a) => a,
        Err(r) => return r,
    };
    let target = req.id.trim();
    if target.is_empty() {
        return error_json(StatusCode::BAD_REQUEST, "invalid_request", "Choose a friend first.");
    }
    let row = match state.db.friendship_by_id(target) {
        Ok(Some(r)) => Some(r),
        Ok(None) => match state.db.friendship_with(&account.id, target) {
            Ok(r) => r,
            Err(e) => return auth_error(e),
        },
        Err(e) => return auth_error(e),
    };
    let Some(row) = row else {
        return error_json(StatusCode::BAD_REQUEST, "friend_missing", "That friend could not be found.");
    };
    if row.requester != account.id && row.addressee != account.id {
        return error_json(StatusCode::FORBIDDEN, "not_yours", "That friendship is not yours.");
    }
    if let Err(e) = state.db.delete_friendship(&row.id) {
        return auth_error(e);
    }
    social_reply(&state, &account, "Removed.".to_string())
}

#[derive(Deserialize)]
pub struct SocialActivityBody {
    #[serde(default)]
    minutes: i64,
}

/// Share this week's focus minutes. The server always uses its own current ISO week key.
pub async fn social_activity(State(state): State<AppState>, headers: HeaderMap, Json(req): Json<SocialActivityBody>) -> Response {
    let account = match require_account(&state, &headers) {
        Ok(a) => a,
        Err(r) => return r,
    };
    let week = week_key_now();
    let minutes = req.minutes.clamp(0, 7 * 24 * 60);
    if let Err(e) = state.db.set_study_activity(&account.id, &week, minutes) {
        return auth_error(e);
    }
    let profile = state.db.profile_of(&account.id).ok();
    let visible = profile.as_ref().map(|p| p.share_study_time).unwrap_or(true);
    Json(json!({ "ok": true, "week_key": week, "study_minutes": minutes, "visible_to_friends": visible })).into_response()
}

// ----------------------------- statuses & messages -----------------------------

#[derive(Deserialize)]
pub struct SocialStatusBody {
    #[serde(default)]
    text: String,
}

/// Set or clear the signed-in account's status line. Friends see it for 24 hours.
pub async fn social_status(State(state): State<AppState>, headers: HeaderMap, Json(req): Json<SocialStatusBody>) -> Response {
    let account = match require_account(&state, &headers) {
        Ok(a) => a,
        Err(r) => return r,
    };
    let clean: String = req.text.trim().chars().filter(|c| !c.is_control()).take(120).collect();
    let clean = clean.trim().to_string();
    if let Err(e) = state.db.set_status(&account.id, &clean) {
        return auth_error(e);
    }
    let message = if clean.is_empty() { "Status cleared.".to_string() } else { "Status updated. Friends can see it for 24 hours.".to_string() };
    social_reply(&state, &account, message)
}

#[derive(Deserialize)]
pub struct SocialMessageQuery {
    #[serde(default)]
    with: String,
}

fn message_friend(state: &AppState, me: &Account, other_id: &str) -> Result<Account, Response> {
    let key = other_id.trim();
    if key.is_empty() {
        return Err(error_json(StatusCode::BAD_REQUEST, "invalid_request", "Choose a friend first."));
    }
    let other = match state.db.account_by_id(key) {
        Ok(Some(a)) if a.deleted_at.is_none() => a,
        _ => return Err(error_json(StatusCode::NOT_FOUND, "friend_not_found", "That account could not be found.")),
    };
    if state.db.either_blocked(&me.id, &other.id).unwrap_or(false) {
        return Err(error_json(StatusCode::FORBIDDEN, "blocked", "You cannot message this account."));
    }
    let friends = state.db.friendship_with(&me.id, &other.id).ok().flatten().map(|r| r.status == "accepted").unwrap_or(false);
    if !friends {
        return Err(error_json(StatusCode::FORBIDDEN, "not_friends", "You can only message accepted friends."));
    }
    Ok(other)
}

fn message_json(row: &MessageRow, me: &str) -> Value {
    json!({
        "id": row.id,
        "from_me": row.sender == me,
        "body": row.body,
        "at": row.created_at,
    })
}

/// Messages between the signed-in account and one accepted friend, oldest first.
/// Their messages are marked as read.
pub async fn social_messages(State(state): State<AppState>, headers: HeaderMap, Query(query): Query<SocialMessageQuery>) -> Response {
    let account = match require_account(&state, &headers) {
        Ok(a) => a,
        Err(r) => return r,
    };
    let other = match message_friend(&state, &account, &query.with) {
        Ok(a) => a,
        Err(r) => return r,
    };
    if let Err(e) = state.db.mark_messages_read(&account.id, &other.id) {
        return auth_error(e);
    }
    let rows = match state.db.messages_between(&account.id, &other.id, 200) {
        Ok(r) => r,
        Err(e) => return auth_error(e),
    };
    let messages: Vec<Value> = rows.iter().map(|m| message_json(m, &account.id)).collect();
    Json(json!({ "ok": true, "messages": messages })).into_response()
}

#[derive(Deserialize)]
pub struct SocialMessageSendBody {
    #[serde(default)]
    to: String,
    #[serde(default)]
    body: String,
}

/// Send a direct message to an accepted friend.
pub async fn social_message_send(State(state): State<AppState>, headers: HeaderMap, Json(req): Json<SocialMessageSendBody>) -> Response {
    let account = match require_account(&state, &headers) {
        Ok(a) => a,
        Err(r) => return r,
    };
    let other = match message_friend(&state, &account, &req.to) {
        Ok(a) => a,
        Err(r) => return r,
    };
    let clean: String = req
        .body
        .trim()
        .chars()
        .filter(|c| !c.is_control() || *c == '\n')
        .take(MESSAGE_MAX_CHARS)
        .collect();
    let clean = clean.trim().to_string();
    if clean.is_empty() {
        return error_json(StatusCode::BAD_REQUEST, "empty_message", "Write a message first.");
    }
    let now = chrono::Utc::now().timestamp_millis();
    if state.db.messages_sent_since(&account.id, now - 60_000).unwrap_or(0) >= MESSAGES_PER_MINUTE {
        return error_json(StatusCode::TOO_MANY_REQUESTS, "message_limit", "You are sending messages very quickly. Wait a minute and try again.");
    }
    let id = format!("msg-{}", Uuid::new_v4().simple());
    if let Err(e) = state.db.insert_message(&id, &account.id, &other.id, &clean, now) {
        return auth_error(e);
    }
    // Email the receiver when they switched social emails on. Never blocks the reply.
    let hook_state = state.clone();
    let from_name = account.name.clone();
    let to_id = other.id.clone();
    let preview: String = clean.chars().take(140).collect();
    tokio::spawn(async move {
        email_api::notify_message(&hook_state, &from_name, &preview, &to_id).await;
    });
    Json(json!({
        "ok": true,
        "message": { "id": id, "from_me": true, "body": clean, "at": now },
    }))
    .into_response()
}

// ----------------------------- friend safety -----------------------------

/// Find the account behind an account id, friend code or @username.
fn resolve_social_target(state: &AppState, raw: &str) -> Result<Account, Response> {
    let key = raw.trim();
    if key.is_empty() {
        return Err(error_json(StatusCode::BAD_REQUEST, "invalid_request", "Choose an account first."));
    }
    let found = match state.db.account_by_id(key) {
        Ok(Some(a)) => Some(a),
        Ok(None) => match state.db.find_account_by_handle(key) {
            Ok(Some(id)) => state.db.account_by_id(&id).map_err(auth_error)?,
            Ok(None) => None,
            Err(e) => return Err(auth_error(e)),
        },
        Err(e) => return Err(auth_error(e)),
    };
    match found {
        Some(a) if a.deleted_at.is_none() => Ok(a),
        _ => Err(error_json(StatusCode::NOT_FOUND, "friend_not_found", "No account matches that code or username.")),
    }
}

/// Block an account. Any friendship or pending request between the two is removed.
pub async fn social_block(State(state): State<AppState>, headers: HeaderMap, Json(req): Json<SocialRemoveBody>) -> Response {
    let account = match require_account(&state, &headers) {
        Ok(a) => a,
        Err(r) => return r,
    };
    let target = match resolve_social_target(&state, &req.id) {
        Ok(a) => a,
        Err(r) => return r,
    };
    if target.id == account.id {
        return error_json(StatusCode::BAD_REQUEST, "self_block", "You cannot block your own account.");
    }
    if let Err(e) = state.db.block_user(&account.id, &target.id) {
        return auth_error(e);
    }
    social_reply(&state, &account, format!("Blocked @{}. They can no longer send you requests or see your profile.", target.username))
}

/// Remove a block. The other account can send a friend request again.
pub async fn social_unblock(State(state): State<AppState>, headers: HeaderMap, Json(req): Json<SocialRemoveBody>) -> Response {
    let account = match require_account(&state, &headers) {
        Ok(a) => a,
        Err(r) => return r,
    };
    let target = match resolve_social_target(&state, &req.id) {
        Ok(a) => a,
        Err(r) => return r,
    };
    if let Err(e) = state.db.unblock_user(&account.id, &target.id) {
        return auth_error(e);
    }
    social_reply(&state, &account, format!("Unblocked @{}. They can send you a friend request again.", target.username))
}

#[derive(Deserialize)]
pub struct SocialReportBody {
    id: String,
    #[serde(default)]
    reason: String,
    #[serde(default)]
    note: String,
}

/// Report an account to the server owner. Reports are limited to stop spam.
pub async fn social_report(State(state): State<AppState>, headers: HeaderMap, Json(req): Json<SocialReportBody>) -> Response {
    let account = match require_account(&state, &headers) {
        Ok(a) => a,
        Err(r) => return r,
    };
    let target = match resolve_social_target(&state, &req.id) {
        Ok(a) => a,
        Err(r) => return r,
    };
    if target.id == account.id {
        return error_json(StatusCode::BAD_REQUEST, "self_report", "You cannot report your own account.");
    }
    let reason = match req.reason.trim().to_lowercase().as_str() {
        "harassment" | "bullying" => "harassment",
        "spam" => "spam",
        "fake_account" | "fake_account_profile" | "fake" => "fake_account",
        "inappropriate" | "inappropriate_name" | "inappropriate_content" => "inappropriate",
        "impersonation" => "impersonation",
        _ => "other",
    };
    let note: String = req.note.trim().chars().filter(|c| !c.is_control() || *c == '\n').take(500).collect();
    let now = chrono::Utc::now().timestamp_millis();
    if state.db.open_report_exists(&account.id, &target.id).unwrap_or(false) {
        return error_json(StatusCode::CONFLICT, "already_reported", "You already reported this account. The server owner will review it.");
    }
    if state.db.reports_since(&account.id, now - 24 * 60 * 60 * 1000).unwrap_or(0) >= 10 {
        return error_json(StatusCode::TOO_MANY_REQUESTS, "report_limit", "You reached the report limit for today. Try again tomorrow.");
    }
    if let Err(e) = state.db.add_report(&account.id, &target.id, reason, &note) {
        return auth_error(e);
    }
    social_reply(&state, &account, format!("Report about @{} sent to the server owner. Thank you.", target.username))
}

/// Admin-only: every safety report, newest open ones first.
pub async fn admin_reports_list(State(state): State<AppState>, headers: HeaderMap) -> Response {
    if let Err(r) = require_panel(&state, &headers, None) {
        return r;
    }
    match state.db.list_reports() {
        Ok(reports) => Json(json!({ "ok": true, "reports": reports })).into_response(),
        Err(e) => auth_error(e),
    }
}

#[derive(Deserialize)]
pub struct AdminReportStatusRequest {
    id: String,
    status: String,
}

/// Admin-only: mark a report as open, resolved or dismissed.
pub async fn admin_reports_status(State(state): State<AppState>, headers: HeaderMap, Json(req): Json<AdminReportStatusRequest>) -> Response {
    if let Err(r) = require_panel(&state, &headers, None) {
        return r;
    }
    let status = match req.status.trim().to_lowercase().as_str() {
        "open" => "open",
        "resolved" => "resolved",
        "dismissed" => "dismissed",
        _ => return error_json(StatusCode::BAD_REQUEST, "invalid_status", "Use open, resolved or dismissed."),
    };
    match state.db.set_report_status(req.id.trim(), status) {
        Ok(true) => match state.db.list_reports() {
            Ok(reports) => Json(json!({ "ok": true, "message": "Report updated.", "reports": reports })).into_response(),
            Err(e) => auth_error(e),
        },
        Ok(false) => error_json(StatusCode::NOT_FOUND, "report_missing", "That report no longer exists."),
        Err(e) => auth_error(e),
    }
}

// ----------------------------- focus sessions -----------------------------

#[derive(Deserialize)]
pub struct StudySessionBody {
    id: String,
    at: i64,
    #[serde(default)]
    minutes: i64,
    #[serde(default)]
    subject_id: String,
    #[serde(default)]
    label: String,
}

#[derive(Deserialize)]
pub struct StudySyncRequest {
    #[serde(default)]
    sessions: Vec<StudySessionBody>,
}

/// Merge the focus sessions recorded on this device. The id of a session is made on the device,
/// so the same block uploaded from two devices (or uploaded twice) counts once.
pub async fn study_sync(State(state): State<AppState>, headers: HeaderMap, Json(req): Json<StudySyncRequest>) -> Response {
    let account = match require_account(&state, &headers) {
        Ok(a) => a,
        Err(r) => return r,
    };
    if req.sessions.len() > 500 {
        return error_json(StatusCode::PAYLOAD_TOO_LARGE, "too_many_sessions", "Send at most 500 focus sessions in one request.");
    }
    let now = chrono::Utc::now().timestamp_millis();
    let oldest = now - 5 * 365 * 24 * 60 * 60 * 1000;
    // A small clock skew is fine; sessions in the future would break streaks and the week total.
    let newest = now + 10 * 60 * 1000;
    let mut clean: Vec<StudySessionInput> = Vec::new();
    let mut total_minutes: i64 = 0;
    for s in req.sessions {
        let id: String = s.id.trim().chars().filter(|c| c.is_ascii_alphanumeric() || matches!(c, ':' | '-' | '_' | '.')).take(90).collect();
        if id.is_empty() || s.at < oldest || s.at > newest {
            continue;
        }
        let minutes = s.minutes.clamp(1, 240);
        total_minutes += minutes;
        let subject_id: String = s.subject_id.trim().chars().filter(|c| !c.is_control()).take(60).collect();
        let label: String = s.label.trim().chars().filter(|c| !c.is_control() && *c != '\n').take(80).collect();
        clean.push(StudySessionInput { id, at: s.at, minutes, subject_id, label });
    }
    // One request can never claim more than a week of round-the-clock focus time.
    if total_minutes > 7 * 24 * 60 {
        return error_json(StatusCode::BAD_REQUEST, "invalid_sessions", "That is more focus time than a week can hold. Check the device clock and try again.");
    }
    let received = clean.len();
    let merged = match state.db.merge_study_sessions(&account.id, &clean) {
        Ok(n) => n,
        Err(e) => return auth_error(e),
    };
    let stats = study_stats_for(&state, &account.id);
    let week = week_key_now();
    // Keep the older weekly number in step, so friend rows from older apps show the same total.
    if let Ok(mut profile) = state.db.profile_of(&account.id) {
        if profile.study_week != week || profile.study_minutes != stats.week_minutes {
            profile.study_week = week.clone();
            profile.study_minutes = stats.week_minutes;
            let _ = state.db.save_profile(&profile);
        }
    }
    Json(json!({
        "ok": true,
        "merged": merged,
        "received": received,
        "week_key": week,
        "week_minutes": stats.week_minutes,
        "today_minutes": stats.today_minutes,
        "streak_days": stats.streak_days,
        "best_streak": stats.best_streak,
        "total_minutes": stats.total_minutes,
        "total_sessions": stats.total_sessions,
    }))
    .into_response()
}

// ----------------------------- background inbox -----------------------------

/// Small summary used by the Android background worker (and available to any signed-in app):
/// friend requests, accepted requests, a newer app build and admin alerts. It does no writes.
pub async fn inbox(State(state): State<AppState>, headers: HeaderMap, Query(params): Query<HashMap<String, String>>) -> Response {
    let account = match require_account(&state, &headers) {
        Ok(a) => a,
        Err(r) => return r,
    };
    let platform = params.get("platform").map(|p| p.to_lowercase()).unwrap_or_else(|| "android".to_string());
    let version = params.get("version").cloned().unwrap_or_default();
    let now_ms = chrono::Utc::now().timestamp_millis();
    let since = params.get("since").and_then(|v| v.parse::<i64>().ok()).unwrap_or(0).max(0);
    let cutoff = if since > 0 { since } else { now_ms - 7 * 24 * 60 * 60 * 1000 };

    let rows = state.db.list_friendships(&account.id).unwrap_or_default();
    let mut requests: Vec<Value> = Vec::new();
    let mut accepts: Vec<Value> = Vec::new();
    for row in rows {
        if state.db.either_blocked(&account.id, &row.requester).unwrap_or(false) || state.db.either_blocked(&account.id, &row.addressee).unwrap_or(false) {
            continue;
        }
        if row.status == "pending" && row.addressee == account.id {
            if let Ok(Some(other)) = state.db.account_by_id(&row.requester) {
                if other.deleted_at.is_none() && requests.len() < 20 {
                    requests.push(json!({ "id": row.id, "name": other.name, "username": other.username, "created_at": row.created_at }));
                }
            }
        } else if row.status == "accepted" && row.requester == account.id && row.accepted_at.unwrap_or(0) > cutoff {
            if let Ok(Some(other)) = state.db.account_by_id(&row.addressee) {
                if other.deleted_at.is_none() && accepts.len() < 20 {
                    accepts.push(json!({ "id": row.id, "name": other.name, "username": other.username, "accepted_at": row.accepted_at }));
                }
            }
        }
    }

    let build = match platform.as_str() {
        "android" => latest_android_build(&state).await,
        "windows" => latest_windows_build(&state).await,
        _ => None,
    };
    let update = match build {
        Some(b) => {
            let available = version.trim().is_empty() || version_is_newer(&b.version, &version);
            json!({ "available": available, "latest_version": b.version, "file": b.file })
        }
        None => json!({ "available": false, "latest_version": Value::Null }),
    };

    let admin = if can_admin(&state, &account) {
        let (open_feedback, new_feedback) = if has_permission(&state, &account, "feedback") {
            state.db.feedback_counts(cutoff).unwrap_or((0, 0))
        } else {
            (0, 0)
        };
        let open_reports = state.db.list_reports().map(|list| list.iter().filter(|r| r.status == "open").count()).unwrap_or(0);
        json!({ "open_feedback": open_feedback, "new_feedback": new_feedback, "open_reports": open_reports })
    } else {
        Value::Null
    };

    Json(json!({
        "ok": true,
        "server_time": now_ms,
        "friend_requests": requests,
        "friend_accepts": accepts,
        "update": update,
        "admin": admin,
    }))
    .into_response()
}

/// Admin-only alerts: new feedback and server updates. Normal accounts get 403.
pub async fn admin_notifications(State(state): State<AppState>, headers: HeaderMap, Query(params): Query<HashMap<String, String>>) -> Response {
    let account = match require_panel(&state, &headers, None) {
        Ok(a) => a,
        Err(r) => return r,
    };
    let since = params.get("since").and_then(|v| v.parse::<i64>().ok()).unwrap_or(0).max(0);
    let (open_feedback, new_feedback) = if has_permission(&state, &account, "feedback") {
        state.db.feedback_counts(since).unwrap_or((0, 0))
    } else {
        (0, 0)
    };
    let update_available = if has_permission(&state, &account, "server") {
        tokio::task::spawn_blocking({
            let state = state.clone();
            move || admin_repo_status(&state).get("update_available").and_then(|v| v.as_bool()).unwrap_or(false)
        })
        .await
        .unwrap_or(false)
    } else {
        false
    };
    Json(json!({
        "ok": true,
        "open_feedback": open_feedback,
        "new_feedback": new_feedback,
        "update_available": update_available,
        "time": chrono::Utc::now().to_rfc3339(),
    }))
    .into_response()
}

// ----------------------------- downloads -----------------------------

fn download_kind(name: &str) -> &'static str {
    let lower = name.to_lowercase();
    if lower.ends_with(".apk") {
        "android"
    } else if lower.ends_with(".exe") || lower.ends_with(".msi") {
        "windows"
    } else {
        "other"
    }
}

fn parse_time_ms(value: &str) -> u64 {
    chrono::DateTime::parse_from_rfc3339(value)
        .ok()
        .and_then(|t| u64::try_from(t.timestamp_millis()).ok())
        .unwrap_or(0)
}

/// Turn the assets of a GitHub release into download items.
/// The Android APK comes before Windows builds, and the installer comes before a portable build.
fn github_release_items(release: &Value) -> Vec<Value> {
    let updated = release
        .get("published_at")
        .and_then(|v| v.as_str())
        .map(parse_time_ms)
        .unwrap_or(0);
    let version = release
        .get("tag_name")
        .and_then(|v| v.as_str())
        .map(|v| v.trim_start_matches('v').to_string())
        .filter(|v| !v.is_empty())
        .unwrap_or_else(|| keystone_core::VERSION.to_string());
    let mut items: Vec<Value> = Vec::new();
    if let Some(assets) = release.get("assets").and_then(|v| v.as_array()) {
        for asset in assets {
            let Some(name) = asset.get("name").and_then(|v| v.as_str()) else { continue };
            let kind = download_kind(name);
            if kind == "other" || name.ends_with(".sig") || name.ends_with(".idsig") {
                continue;
            }
            let Some(url) = asset.get("browser_download_url").and_then(|v| v.as_str()) else { continue };
            let built = asset
                .get("updated_at")
                .and_then(|v| v.as_str())
                .map(parse_time_ms)
                .unwrap_or(updated);
            items.push(json!({
                "kind": kind,
                "name": name,
                "url": url,
                "size": asset.get("size").and_then(|v| v.as_u64()).unwrap_or(0),
                "updated": updated,
                "built": built,
                "version": version.clone(),
                "source": "github",
            }));
        }
    }
    items.sort_by_key(|item| {
        let kind_rank = if item["kind"].as_str() == Some("android") { 0 } else { 1 };
        let name = item["name"].as_str().unwrap_or("").to_lowercase();
        let installer_rank = if name.contains("setup") || name.contains("installer") || name.ends_with(".msi") { 0 } else { 1 };
        (kind_rank, installer_rank)
    });
    items
}

/// Ask GitHub for the latest published release of `repo`. Returns `None` when offline or unpublished.
async fn fetch_github_latest_release(state: &AppState) -> Option<Value> {
    let url = format!("https://api.github.com/repos/{}/releases/latest", state.github_repo);
    let token = std::env::var("KEYSTONE_GITHUB_TOKEN").unwrap_or_default();
    let mut request = state
        .http
        .get(url)
        .header("Accept", "application/vnd.github+json")
        .header("X-GitHub-Api-Version", "2022-11-28")
        .timeout(Duration::from_secs(4));
    if !token.trim().is_empty() {
        request = request.bearer_auth(token.trim());
    }
    let response = request.send().await.ok()?;
    if !response.status().is_success() {
        return None;
    }
    response.json::<Value>().await.ok()
}

/// Cached latest release: fresh for 2 minutes, and failed lookups are retried after 1 minute.
/// The short cache makes a new GitHub release show on the website quickly while keeping
/// page visits below GitHub's unauthenticated API rate limit.
async fn github_latest_release(state: &AppState) -> Option<Value> {
    const TTL: Duration = Duration::from_secs(120);
    const RETRY: Duration = Duration::from_secs(60);
    {
        let cache = state.github_cache.lock().await;
        if let Some((at, cached)) = cache.as_ref() {
            let max_age = if cached.is_some() { TTL } else { RETRY };
            if at.elapsed() < max_age {
                return cached.clone();
            }
        }
    }
    let fetched = fetch_github_latest_release(state).await;
    *state.github_cache.lock().await = Some((Instant::now(), fetched.clone()));
    fetched
}

/// File modification time in milliseconds since the Unix epoch.
fn file_updated_ms(meta: &std::fs::Metadata) -> u64 {
    meta.modified()
        .ok()
        .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

/// Website download list: use the latest GitHub release asset for every platform the
/// release has (its link downloads straight from GitHub), and local files in the
/// downloads folder only for platforms the release is missing or when GitHub cannot
/// be reached. Android items sort first.
fn merge_download_items(local: Vec<Value>, remote: Vec<Value>) -> Vec<Value> {
    let remote_kinds: Vec<String> = remote.iter().filter_map(|item| item["kind"].as_str().map(str::to_string)).collect();
    let mut items = remote;
    for item in local {
        let kind = item["kind"].as_str().unwrap_or("other");
        if !remote_kinds.iter().any(|k| k == kind) {
            items.push(item);
        }
    }
    items.sort_by_key(|item| match item["kind"].as_str() {
        Some("android") => 0,
        Some("windows") => 1,
        _ => 2,
    });
    items
}

/// List app downloads for the website: the newest GitHub release first, so the site
/// always offers the newest published build and downloads straight from GitHub. Local
/// builds in the downloads folder are only a fallback when GitHub has no build or is
/// offline. Android items sort first.
pub async fn downloads(State(state): State<AppState>) -> Json<Value> {
    let mut local: Vec<Value> = Vec::new();
    if let Ok(entries) = std::fs::read_dir(&state.downloads_dir) {
        for entry in entries.flatten() {
            let name = entry.file_name().to_string_lossy().to_string();
            if name.starts_with('.') || name.ends_with(".sig") || name.ends_with(".idsig") {
                continue;
            }
            let Ok(meta) = entry.metadata() else { continue };
            if !meta.is_file() {
                continue;
            }
            let updated = file_updated_ms(&meta);
            local.push(json!({
                "kind": download_kind(&name),
                "name": name,
                "url": format!("/downloads/{}", name.replace(' ', "%20")),
                "size": meta.len(),
                "updated": updated,
                "built": updated,
                "version": filename_version(&name).unwrap_or_else(|| keystone_core::VERSION.to_string()),
            }));
        }
    }
    local.sort_by(|a, b| b["updated"].as_u64().cmp(&a["updated"].as_u64()));

    let mut remote: Vec<Value> = Vec::new();
    if !state.github_repo.is_empty() {
        if let Some(release) = github_latest_release(&state).await {
            remote = github_release_items(&release);
        }
    }
    let items = merge_download_items(local, remote);

    let releases_url = match std::env::var("KEYSTONE_RELEASES_URL") {
        Ok(url) if !url.trim().is_empty() => url,
        _ if !state.github_repo.is_empty() => format!("https://github.com/{}/releases", state.github_repo),
        _ => String::new(),
    };
    Json(json!({
        "items": items,
        "releasesUrl": releases_url,
        "version": keystone_core::VERSION,
    }))
}

fn parse_version(value: &str) -> Option<(u64, u64, u64)> {
    let clean = value.trim().trim_start_matches('v');
    let mut parts = clean.split('.');
    let major = parts.next()?.parse().ok()?;
    let minor = parts.next()?.parse().ok()?;
    let patch: String = parts.next()?.chars().take_while(|c| c.is_ascii_digit()).collect();
    Some((major, minor, patch.parse().ok()?))
}

/// Version written in a download file name, for example `Keystone-0.1.26-android.apk`.
fn filename_version(name: &str) -> Option<String> {
    name.split(|c: char| !(c.is_ascii_digit() || c == '.'))
        .find_map(|part| parse_version(part).map(|_| part.trim_start_matches('v').to_string()))
}

fn version_is_newer(latest: &str, current: &str) -> bool {
    match (parse_version(latest), parse_version(current)) {
        (Some(l), Some(c)) => l > c,
        (Some(_), None) => true,
        _ => false,
    }
}

fn bytes_sha256(bytes: &[u8]) -> String {
    use sha2::{Digest, Sha256};
    Sha256::digest(bytes).iter().map(|b| format!("{b:02x}")).collect()
}

fn file_sha256(path: &FsPath) -> String {
    match std::fs::read(path) {
        Ok(bytes) => bytes_sha256(&bytes),
        Err(_) => String::new(),
    }
}

/// Newest Android app build offered to the website and the in-app updater.
struct AndroidBuild {
    version: String,
    file: String,
    url: String,
    size: u64,
    updated: u64,
    sha256: String,
}

/// Newest APK copied into the downloads folder by the Android build (reads `.android-release.json`).
fn local_android_build(state: &AppState) -> Option<AndroidBuild> {
    let meta_path = state.downloads_dir.join(".android-release.json");
    if let Ok(text) = std::fs::read_to_string(&meta_path) {
        if let Ok(value) = serde_json::from_str::<Value>(&text) {
            let version = value.get("version").and_then(|v| v.as_str()).unwrap_or("").trim().to_string();
            let file = value.get("file").and_then(|v| v.as_str()).unwrap_or("").trim().to_string();
            if !version.is_empty() && safe_download_name(&file) {
                let path = state.downloads_dir.join(&file);
                if let Ok(meta) = std::fs::metadata(&path) {
                    if meta.is_file() {
                        let listed = value.get("sha256").and_then(|v| v.as_str()).unwrap_or("").trim().to_string();
                        let sha256 = if listed.is_empty() { file_sha256(&path) } else { listed };
                        return Some(AndroidBuild {
                            version,
                            url: format!("/downloads/{}", file.replace(' ', "%20")),
                            file,
                            size: meta.len(),
                            updated: file_updated_ms(&meta),
                            sha256,
                        });
                    }
                }
            }
        }
    }
    // Fallback for hand-copied APKs: pick the highest version, then the newest file.
    let mut best: Option<AndroidBuild> = None;
    if let Ok(entries) = std::fs::read_dir(&state.downloads_dir) {
        for entry in entries.flatten() {
            let name = entry.file_name().to_string_lossy().to_string();
            if name.starts_with('.') || !name.to_lowercase().ends_with(".apk") {
                continue;
            }
            let Ok(meta) = entry.metadata() else { continue };
            if !meta.is_file() {
                continue;
            }
            // An APK with no version in its name (for example a hand-copied Keystone-android.apk)
            // gets version 0.0.0, so it never beats a real local build or GitHub release.
            let version = name
                .split(['-', '_'])
                .find_map(|part| parse_version(part).map(|_| part.trim_start_matches('v').to_string()))
                .unwrap_or_else(|| "0.0.0".to_string());
            let candidate = AndroidBuild {
                version,
                url: format!("/downloads/{}", name.replace(' ', "%20")),
                file: name.clone(),
                size: meta.len(),
                updated: file_updated_ms(&meta),
                sha256: file_sha256(&entry.path()),
            };
            let replace = match &best {
                None => true,
                Some(b) => version_is_newer(&candidate.version, &b.version)
                    || (candidate.version == b.version && candidate.updated > b.updated),
            };
            if replace {
                best = Some(candidate);
            }
        }
    }
    best
}

/// Pick the newer of the local build and the GitHub release build (local wins a tie).
fn newer_android(local: Option<AndroidBuild>, remote: Option<AndroidBuild>) -> Option<AndroidBuild> {
    match (local, remote) {
        (Some(local), Some(remote)) => {
            if version_is_newer(&remote.version, &local.version) {
                Some(remote)
            } else {
                Some(local)
            }
        }
        (Some(local), None) => Some(local),
        (None, Some(remote)) => Some(remote),
        (None, None) => None,
    }
}

/// The APK attached to the latest GitHub release, served through this server.
async fn github_android_build(state: &AppState) -> Option<AndroidBuild> {
    if state.github_repo.is_empty() {
        return None;
    }
    let release = github_latest_release(state).await?;
    let version = release
        .get("tag_name")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .trim_start_matches('v')
        .to_string();
    if version.is_empty() {
        return None;
    }
    let updated = release.get("published_at").and_then(|v| v.as_str()).map(parse_time_ms).unwrap_or(0);
    let assets = release.get("assets").and_then(|v| v.as_array())?;
    for asset in assets {
        let Some(name) = asset.get("name").and_then(|v| v.as_str()) else { continue };
        if !name.to_lowercase().ends_with(".apk") {
            continue;
        }
        let sha256 = asset
            .get("digest")
            .and_then(|v| v.as_str())
            .and_then(|d| d.strip_prefix("sha256:"))
            .unwrap_or("")
            .to_string();
        return Some(AndroidBuild {
            version,
            url: format!("/downloads/github/{}", name.replace(' ', "%20")),
            file: name.to_string(),
            size: asset.get("size").and_then(|v| v.as_u64()).unwrap_or(0),
            updated,
            sha256,
        });
    }
    None
}

/// Newest Android build for the website and the in-app updater: the local build or the
/// latest GitHub release, whichever version is newer.
async fn latest_android_build(state: &AppState) -> Option<AndroidBuild> {
    let local = local_android_build(state);
    let remote = github_android_build(state).await;
    newer_android(local, remote)
}

/// Windows installers score lower (better) than portable builds.
fn windows_installer_rank(name: &str) -> u8 {
    let lower = name.to_lowercase();
    if lower.ends_with(".msi") || lower.contains("setup") || lower.contains("installer") {
        0
    } else if lower.contains("portable") {
        2
    } else {
        1
    }
}

/// Pick the best Windows build: installer first, then the highest version, then the newest file.
fn pick_windows_build(candidates: Vec<AndroidBuild>) -> Option<AndroidBuild> {
    let mut best: Option<AndroidBuild> = None;
    for candidate in candidates {
        let replace = match &best {
            None => true,
            Some(b) => {
                let c_rank = windows_installer_rank(&candidate.file);
                let b_rank = windows_installer_rank(&b.file);
                c_rank < b_rank
                    || (c_rank == b_rank
                        && (version_is_newer(&candidate.version, &b.version)
                            || (candidate.version == b.version && candidate.updated > b.updated)))
            }
        };
        if replace {
            best = Some(candidate);
        }
    }
    best
}

/// Newest Windows installer copied into the downloads folder.
fn local_windows_build(state: &AppState) -> Option<AndroidBuild> {
    let mut candidates: Vec<AndroidBuild> = Vec::new();
    if let Ok(entries) = std::fs::read_dir(&state.downloads_dir) {
        for entry in entries.flatten() {
            let name = entry.file_name().to_string_lossy().to_string();
            let lower = name.to_lowercase();
            if name.starts_with('.') || !(lower.ends_with(".exe") || lower.ends_with(".msi")) {
                continue;
            }
            let Ok(meta) = entry.metadata() else { continue };
            if !meta.is_file() {
                continue;
            }
            candidates.push(AndroidBuild {
                version: filename_version(&name).unwrap_or_else(|| "0.0.0".to_string()),
                url: format!("/downloads/{}", name.replace(' ', "%20")),
                file: name,
                size: meta.len(),
                updated: file_updated_ms(&meta),
                sha256: file_sha256(&entry.path()),
            });
        }
    }
    pick_windows_build(candidates)
}

/// The Windows installer attached to the latest GitHub release, served through this server.
async fn github_windows_build(state: &AppState) -> Option<AndroidBuild> {
    if state.github_repo.is_empty() {
        return None;
    }
    let release = github_latest_release(state).await?;
    let version = release
        .get("tag_name")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .trim_start_matches('v')
        .to_string();
    if version.is_empty() {
        return None;
    }
    let updated = release.get("published_at").and_then(|v| v.as_str()).map(parse_time_ms).unwrap_or(0);
    let assets = release.get("assets").and_then(|v| v.as_array())?;
    let mut candidates: Vec<AndroidBuild> = Vec::new();
    for asset in assets {
        let Some(name) = asset.get("name").and_then(|v| v.as_str()) else { continue };
        let lower = name.to_lowercase();
        if !(lower.ends_with(".exe") || lower.ends_with(".msi")) || name.ends_with(".sig") {
            continue;
        }
        let sha256 = asset
            .get("digest")
            .and_then(|v| v.as_str())
            .and_then(|d| d.strip_prefix("sha256:"))
            .unwrap_or("")
            .to_string();
        candidates.push(AndroidBuild {
            version: version.clone(),
            url: format!("/downloads/github/{}", name.replace(' ', "%20")),
            file: name.to_string(),
            size: asset.get("size").and_then(|v| v.as_u64()).unwrap_or(0),
            updated,
            sha256,
        });
    }
    pick_windows_build(candidates)
}

/// Newest Windows build for the in-app updater: local installer or latest GitHub release.
async fn latest_windows_build(state: &AppState) -> Option<AndroidBuild> {
    let local = local_windows_build(state);
    let remote = github_windows_build(state).await;
    newer_android(local, remote)
}

/// `GET /api/app/update?platform=android&version=0.1.9`: newest app build for the in-app updater.
pub async fn app_update(Query(params): Query<HashMap<String, String>>, State(state): State<AppState>) -> Json<Value> {
    let platform = params.get("platform").map(|p| p.to_lowercase()).unwrap_or_else(|| "android".to_string());
    let current = params.get("version").cloned().unwrap_or_default();
    let build = match platform.as_str() {
        "android" => latest_android_build(&state).await,
        "windows" => latest_windows_build(&state).await,
        _ => None,
    };
    if let Some(build) = build {
        let available = current.trim().is_empty() || version_is_newer(&build.version, &current);
        Json(json!({
            "ok": true,
            "platform": platform,
            "latest_version": build.version,
            "current_version": current,
            "available": available,
            "file": build.file,
            "url": format!("{}?v={}", build.url, build.version),
            "size": build.size,
            "updated": build.updated,
            "sha256": build.sha256,
        }))
    } else {
        Json(json!({
            "ok": false,
            "platform": platform,
            "latest_version": Value::Null,
            "current_version": current,
            "available": false,
            "message": "No app build is available on this server yet.",
        }))
    }
}

fn safe_download_name(file: &str) -> bool {
    !(file.is_empty()
        || file.contains('/')
        || file.contains('\\')
        || file.contains("..")
        || file.starts_with('.'))
}

/// Send a downloadable file with the right headers.
fn download_response(file: &str, bytes: Vec<u8>) -> Response {
    let lower = file.to_lowercase();
    let content_type = if lower.ends_with(".apk") {
        "application/vnd.android.package-archive"
    } else {
        "application/octet-stream"
    };
    let mut response = Response::builder()
        .status(StatusCode::OK)
        .header(CONTENT_TYPE, content_type)
        .header(CONTENT_DISPOSITION, format!("attachment; filename=\"{}\"", file.replace('"', "")))
        .header(CACHE_CONTROL, "no-cache")
        .body(Body::from(bytes))
        .unwrap_or_else(|_| error_json(StatusCode::INTERNAL_SERVER_ERROR, "download_failed", "Could not send the file."));
    response.headers_mut().insert("x-content-type-options", "nosniff".parse().unwrap());
    response
}

/// Serve one file from the downloads folder with the right content type.
pub async fn download_file(Path(file): Path<String>, State(state): State<AppState>) -> Response {
    if !safe_download_name(&file) {
        return error_json(StatusCode::BAD_REQUEST, "invalid_file", "That download name is not allowed.");
    }
    let path = state.downloads_dir.join(&file);
    let Ok(bytes) = std::fs::read(&path) else {
        return error_json(StatusCode::NOT_FOUND, "not_found", "That download is not available. Build the app first.");
    };
    download_response(&file, bytes)
}

/// Serve an asset from the latest GitHub release through this server, so a phone only
/// has to reach Keystone. The file is cached in the downloads folder after the first request.
pub async fn download_github(Path(file): Path<String>, State(state): State<AppState>) -> Response {
    if !safe_download_name(&file) {
        return error_json(StatusCode::BAD_REQUEST, "invalid_file", "That download name is not allowed.");
    }
    if state.github_repo.is_empty() {
        return error_json(StatusCode::NOT_FOUND, "not_found", "This server has no GitHub release source set.");
    }
    let Some(release) = github_latest_release(&state).await else {
        return error_json(
            StatusCode::NOT_FOUND,
            "not_found",
            "The latest release could not be found. Try again in a minute, or use the GitHub Releases page.",
        );
    };
    let asset = release
        .get("assets")
        .and_then(|v| v.as_array())
        .and_then(|assets| assets.iter().find(|a| a.get("name").and_then(|v| v.as_str()) == Some(file.as_str())));
    let Some(asset) = asset else {
        return error_json(StatusCode::NOT_FOUND, "not_found", "That file is not part of the latest release.");
    };
    let Some(remote_url) = asset.get("browser_download_url").and_then(|v| v.as_str()) else {
        return error_json(StatusCode::NOT_FOUND, "not_found", "That file has no download link.");
    };
    let expected_size = asset.get("size").and_then(|v| v.as_u64()).unwrap_or(0);
    // Key the cache by the asset's sha256 digest (or GitHub asset id) so a new release
    // that has the same file size never gets an old cached build.
    let expected_sha = asset
        .get("digest")
        .and_then(|v| v.as_str())
        .and_then(|d| d.strip_prefix("sha256:"))
        .map(|d| d.trim().to_lowercase())
        .filter(|d| d.len() == 64 && d.bytes().all(|b| b.is_ascii_hexdigit()));
    let cache_key = expected_sha
        .clone()
        .or_else(|| asset.get("id").and_then(|v| v.as_u64()).map(|id| format!("asset-{id}")))
        .unwrap_or_default();
    // Keep proxy cache files in a hidden subfolder so the downloads folder only
    // holds real local builds and the website never lists stale GitHub copies.
    let cache_dir = state.downloads_dir.join(".github-cache");
    let local = (!cache_key.is_empty()).then(|| cache_dir.join(format!("{cache_key}-{file}")));
    if let (Some(local), true) = (&local, expected_size > 0) {
        if let Ok(meta) = std::fs::metadata(local) {
            if meta.is_file() && meta.len() == expected_size {
                if let Ok(bytes) = std::fs::read(local) {
                    let digest_ok = expected_sha.as_deref().map_or(true, |sha| bytes_sha256(&bytes) == sha);
                    if digest_ok {
                        return download_response(&file, bytes);
                    }
                }
            }
        }
    }
    let fetched = state.http.get(remote_url).timeout(Duration::from_secs(240)).send().await;
    let Ok(response) = fetched else {
        return error_json(
            StatusCode::BAD_GATEWAY,
            "download_failed",
            "The download could not be fetched. Try again, or open the GitHub Releases page on a device with internet.",
        );
    };
    if !response.status().is_success() {
        return error_json(StatusCode::BAD_GATEWAY, "download_failed", "GitHub did not send the file. Try again in a minute.");
    }
    let Ok(bytes) = response.bytes().await else {
        return error_json(StatusCode::BAD_GATEWAY, "download_failed", "The download was interrupted. Try again.");
    };
    if let Some(local) = &local {
        let _ = std::fs::create_dir_all(&cache_dir);
        let tmp = cache_dir.join(format!(".{cache_key}.{file}.part"));
        if std::fs::write(&tmp, &bytes).is_ok() && std::fs::rename(&tmp, local).is_err() {
            let _ = std::fs::remove_file(&tmp);
        }
        // Drop the old size-only cache copy so it cannot confuse later builds.
        let _ = std::fs::remove_file(cache_dir.join(&file));
    }
    download_response(&file, bytes.to_vec())
}

// ----------------------------- admin server update -----------------------------

fn constant_time_eq(a: &[u8], b: &[u8]) -> bool {
    if a.len() != b.len() {
        return false;
    }
    let mut diff = 0u8;
    for (x, y) in a.iter().zip(b.iter()) {
        diff |= x ^ y;
    }
    diff == 0
}

fn admin_authorized(state: &AppState, headers: &HeaderMap) -> Result<(), Response> {
    if !admin_update_enabled(state) {
        return Err(error_json(
            StatusCode::FORBIDDEN,
            "admin_update_disabled",
            "Server updates from Settings are off. Add KEYSTONE_ADMIN_EMAIL or KEYSTONE_ADMIN_TOKEN to .env on the server and restart it.",
        ));
    }
    // The server admin account can update without typing a token: cookie on the website,
    // Bearer token in the Windows and Android apps.
    if let Some(token) = session_token(headers) {
        if let Ok(Some(account)) = state.db.account_for_session(&token) {
            if can_admin(state, &account) {
                return Ok(());
            }
        }
    }
    let given = headers.get("x-keystone-admin").and_then(|v| v.to_str().ok()).unwrap_or("").trim();
    if !state.admin_token.is_empty() && constant_time_eq(given.as_bytes(), state.admin_token.as_bytes()) {
        return Ok(());
    }
    Err(error_json(StatusCode::UNAUTHORIZED, "admin_unauthorized", "Sign in as the server admin or enter the admin token."))
}

fn update_in_progress(state: &AppState) -> bool {
    // If an update script exits before it stops the server (for example a failed
    // git fetch), allow a new update after five minutes.
    match state.updating_since.lock() {
        Ok(mut guard) => match *guard {
            Some(started) if started.elapsed() < Duration::from_secs(300) => true,
            Some(_) => {
                *guard = None;
                false
            }
            None => false,
        },
        Err(_) => false,
    }
}

fn git(dir: &FsPath, args: &[&str]) -> Result<String, String> {
    let out = std::process::Command::new("git")
        .current_dir(dir)
        .args(args)
        .env("GIT_TERMINAL_PROMPT", "0")
        .output()
        .map_err(|e| format!("git could not start: {e}"))?;
    if out.status.success() {
        Ok(String::from_utf8_lossy(&out.stdout).trim().to_string())
    } else {
        let err = String::from_utf8_lossy(&out.stderr).trim().to_string();
        Err(if err.is_empty() { "git failed".to_string() } else { err })
    }
}

/// The remote and the upstream ref (`origin/main`) of the current branch.
fn git_upstream(dir: &FsPath) -> Result<(String, String), String> {
    let branch = git(dir, &["rev-parse", "--abbrev-ref", "HEAD"])?;
    let remote = git(dir, &["config", &format!("branch.{branch}.remote")]).unwrap_or_else(|_| "origin".into());
    let merge = git(dir, &["config", &format!("branch.{branch}.merge")]).unwrap_or_else(|_| format!("refs/heads/{branch}"));
    let branch_name = merge.strip_prefix("refs/heads/").unwrap_or(&merge).to_string();
    Ok((remote.clone(), format!("{remote}/{branch_name}")))
}

/// Read `[workspace.package] version` from a Cargo.toml text.
fn workspace_version_from_toml(text: &str) -> Option<String> {
    let mut in_section = false;
    for line in text.lines() {
        let trimmed = line.trim();
        if trimmed.starts_with('[') {
            in_section = trimmed == "[workspace.package]";
            continue;
        }
        if in_section {
            if let Some(rest) = trimmed.strip_prefix("version") {
                if let Some(rest) = rest.trim_start().strip_prefix('=') {
                    let value = rest.trim().trim_matches('"');
                    if !value.is_empty() {
                        return Some(value.to_string());
                    }
                }
            }
        }
    }
    None
}

fn update_log_tail(data_dir: &FsPath) -> String {
    let Ok(text) = std::fs::read_to_string(data_dir.join("update.log")) else { return String::new(); };
    let lines: Vec<&str> = text.lines().collect();
    let start = lines.len().saturating_sub(25);
    let mut out = lines[start..].join("\n");
    let count = out.chars().count();
    if count > 4000 {
        out = out.chars().skip(count - 4000).collect();
    }
    out
}

/// Compare the server checkout with its GitHub branch (runs git; call from a blocking task).
fn admin_repo_status(state: &AppState) -> Value {
    let dir = &state.app_dir;
    let mut reply = json!({
        "configured": admin_update_enabled(state),
        "updating": update_in_progress(state),
        "version": keystone_core::VERSION,
        "can_update": false,
        "update_available": false,
        "dirty": false,
        "branch": "",
        "commit": "",
        "remote": "",
        "latest_commit": "",
        "latest_version": "",
        "message": "",
        "log_tail": update_log_tail(&state.data_dir),
        "checked_at": chrono::Utc::now().to_rfc3339(),
    });
    let auto_cfg = load_auto_update_config(state);
    reply["auto_update"] = json!(auto_cfg.enabled);
    reply["auto_update_check_seconds"] = json!(auto_update_check_seconds());
    reply["last_auto_update_at"] = json!(auto_cfg.last_checked_at);
    if !dir.join(".git").exists() {
        reply["message"] = json!("The server folder is not a git checkout. Run the server from a clone of the GitHub repository to update from Settings.");
        return reply;
    }
    let branch = git(dir, &["rev-parse", "--abbrev-ref", "HEAD"]).unwrap_or_default();
    reply["branch"] = json!(branch);
    let commit = git(dir, &["rev-parse", "--short", "HEAD"]).unwrap_or_default();
    reply["commit"] = json!(commit);
    let dirty = git(dir, &["status", "--porcelain", "--untracked-files=no"]).map(|s| !s.is_empty()).unwrap_or(false);
    reply["dirty"] = json!(dirty);
    let Ok((remote, upstream)) = git_upstream(dir) else {
        reply["message"] = json!("The server folder has no git branch to update.");
        return reply;
    };
    reply["remote"] = json!(remote);
    let fetch_error = git(dir, &["fetch", "--quiet", "--prune", &remote]).err();
    let latest_commit = git(dir, &["rev-parse", "--short", &upstream]).unwrap_or_default();
    let head_full = git(dir, &["rev-parse", "HEAD"]).unwrap_or_default();
    let upstream_full = git(dir, &["rev-parse", &upstream]).unwrap_or_default();
    let latest_version = git(dir, &["show", &format!("{upstream}:Cargo.toml")])
        .ok()
        .and_then(|text| workspace_version_from_toml(&text))
        .unwrap_or_default();
    let available = !head_full.is_empty() && !upstream_full.is_empty() && head_full != upstream_full;
    reply["latest_commit"] = json!(latest_commit);
    reply["latest_version"] = json!(latest_version);
    reply["update_available"] = json!(available);
    reply["can_update"] = json!(true);
    if let Some(err) = fetch_error {
        let short: String = err.lines().last().unwrap_or("").chars().take(200).collect();
        reply["message"] = json!(if available {
            "Could not reach GitHub. Showing the last known state.".to_string()
        } else {
            format!("Could not check GitHub: {short}")
        });
    } else if dirty {
        reply["message"] = json!("The server folder has local changes. Clean it before updating.");
    }
    reply
}

/// Status for the admin update card: current version, newest GitHub version and update log.
pub async fn admin_update_status(State(state): State<AppState>, headers: HeaderMap) -> Response {
    if let Err(response) = admin_authorized(&state, &headers) {
        return response;
    }
    match tokio::task::spawn_blocking(move || admin_repo_status(&state)).await {
        Ok(status) => Json(status).into_response(),
        Err(_) => error_json(StatusCode::INTERNAL_SERVER_ERROR, "update_check_failed", "Could not check the server folder for updates."),
    }
}

/// Locate Git Bash on Windows (the update script needs bash). `KEYSTONE_BASH` overrides it.
#[cfg(windows)]
fn find_bash() -> String {
    if let Ok(custom) = std::env::var("KEYSTONE_BASH") {
        let custom = custom.trim();
        if !custom.is_empty() && std::path::Path::new(custom).is_file() {
            return custom.to_string();
        }
    }
    let mut candidates: Vec<PathBuf> = Vec::new();
    for var in ["ProgramFiles", "ProgramFiles(x86)", "LOCALAPPDATA"] {
        if let Ok(base) = std::env::var(var) {
            candidates.push(PathBuf::from(&base).join("Git").join("bin").join("bash.exe"));
            candidates.push(PathBuf::from(&base).join("Programs").join("Git").join("bin").join("bash.exe"));
        }
    }
    for candidate in candidates {
        if candidate.is_file() {
            return candidate.to_string_lossy().to_string();
        }
    }
    "bash".to_string()
}

fn spawn_update_script(state: &AppState, log_path: &FsPath) -> Result<std::process::Child, String> {
    use std::process::{Command, Stdio};
    let log = std::fs::File::create(log_path).map_err(|e| format!("Could not create the update log: {e}"))?;
    let log_err = log.try_clone().map_err(|e| format!("Could not create the update log: {e}"))?;
    let pid = std::process::id().to_string();
    #[cfg(windows)]
    let bash = find_bash();
    #[cfg(not(windows))]
    let bash = "bash".to_string();
    let mut cmd = Command::new(bash);
    // Relative to the project folder (current_dir below), so Git Bash reads it cleanly on Windows.
    cmd.arg("scripts/update.sh").args(["--from-server", "--old-pid", &pid]);
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x0800_0000); // CREATE_NO_WINDOW
    }
    #[cfg(unix)]
    {
        use std::os::unix::process::CommandExt;
        cmd.process_group(0);
    }
    cmd.current_dir(&state.app_dir)
        .stdin(Stdio::null())
        .stdout(Stdio::from(log))
        .stderr(Stdio::from(log_err))
        .env("KEYSTONE_SKIP_VERSION_BUMP", "1");
    cmd.spawn().map_err(|e| format!("Could not start the update script: {e}"))
}

// ----------------------------- automatic server update -----------------------------

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
struct AutoUpdateConfig {
    #[serde(default)]
    enabled: bool,
    #[serde(default)]
    last_checked_at: Option<String>,
}

fn auto_update_config_path(state: &AppState) -> PathBuf {
    state.data_dir.join("auto_update.json")
}

fn load_auto_update_config(state: &AppState) -> AutoUpdateConfig {
    std::fs::read(auto_update_config_path(state))
        .ok()
        .and_then(|bytes| serde_json::from_slice::<AutoUpdateConfig>(&bytes).ok())
        .unwrap_or_default()
}

fn save_auto_update_config(state: &AppState, cfg: &AutoUpdateConfig) -> Result<(), String> {
    let path = auto_update_config_path(state);
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent).map_err(|e| format!("Could not create {}: {e}", parent.display()))?;
    }
    let text = serde_json::to_string_pretty(cfg).map_err(|e| e.to_string())?;
    let tmp = path.with_extension("json.tmp");
    std::fs::write(&tmp, format!("{text}\n")).map_err(|e| format!("Could not write {}: {e}", tmp.display()))?;
    std::fs::rename(&tmp, &path).map_err(|e| {
        let _ = std::fs::remove_file(&tmp);
        format!("Could not save {}: {e}", path.display())
    })
}

/// How often the background worker checks GitHub while auto-update is on (default 5 minutes).
fn auto_update_check_seconds() -> u64 {
    std::env::var("KEYSTONE_AUTO_UPDATE_SECS")
        .ok()
        .and_then(|v| v.trim().parse::<u64>().ok())
        .map(|secs| secs.max(30))
        .unwrap_or(300)
}

/// True only when an automatic update should start now.
fn should_auto_update(enabled: bool, admin_enabled: bool, in_progress: bool, can_update: bool, update_available: bool, dirty: bool) -> bool {
    enabled && admin_enabled && !in_progress && can_update && update_available && !dirty
}

#[derive(Deserialize, Debug)]
pub struct AutoUpdateRequest {
    pub enabled: bool,
}

/// Auth for turning auto-update off: allowed for an admin even when server updates were disabled.
fn admin_off_authorized(state: &AppState, headers: &HeaderMap) -> Result<(), Response> {
    if let Some(token) = session_token(headers) {
        if let Ok(Some(account)) = state.db.account_for_session(&token) {
            if can_admin(state, &account) {
                return Ok(());
            }
        }
    }
    let given = headers.get("x-keystone-admin").and_then(|v| v.to_str().ok()).unwrap_or("").trim();
    if !state.admin_token.is_empty() && constant_time_eq(given.as_bytes(), state.admin_token.as_bytes()) {
        return Ok(());
    }
    Err(error_json(StatusCode::UNAUTHORIZED, "admin_unauthorized", "Sign in as the server admin or enter the admin token."))
}

/// Turn the opt-in "Update after release" switch on or off (server admin only).
pub async fn admin_auto_update_set(State(state): State<AppState>, headers: HeaderMap, Json(req): Json<AutoUpdateRequest>) -> Response {
    if req.enabled {
        if let Err(response) = admin_authorized(&state, &headers) {
            return response;
        }
        if !state.app_dir.join(".git").exists() {
            return error_json(
                StatusCode::CONFLICT,
                "cannot_update",
                "The server folder is not a git checkout, so it cannot update from GitHub. Run the server from a clone of the repository first.",
            );
        }
    } else if let Err(response) = admin_off_authorized(&state, &headers) {
        return response;
    }
    let mut cfg = load_auto_update_config(&state);
    cfg.enabled = req.enabled;
    if let Err(message) = save_auto_update_config(&state, &cfg) {
        return error_json(StatusCode::INTERNAL_SERVER_ERROR, "auto_update_save_failed", message);
    }
    let minutes = auto_update_check_seconds() / 60;
    let message = if req.enabled {
        format!("Update after release is on. Keystone checks GitHub every {minutes} minutes, backs up the database, rebuilds and restarts when a new release is ready.")
    } else {
        "Update after release is off.".to_string()
    };
    Json(json!({ "ok": true, "enabled": req.enabled, "message": message })).into_response()
}

/// Start the update script for an automatic update, reusing the admin update path.
fn launch_auto_update(state: &AppState) -> Result<(), String> {
    let script = state.app_dir.join("scripts").join("update.sh");
    if !script.is_file() {
        return Err("The update script was not found in the server folder.".into());
    }
    let log_path = state.data_dir.join("update.log");
    let _ = std::fs::create_dir_all(&state.data_dir);
    if let Ok(mut guard) = state.updating_since.lock() {
        *guard = Some(Instant::now());
    }
    match spawn_update_script(state, &log_path) {
        Ok(mut child) => {
            let flag = state.updating_since.clone();
            std::thread::spawn(move || {
                let _ = child.wait();
                if let Ok(mut guard) = flag.lock() {
                    *guard = None;
                }
            });
            Ok(())
        }
        Err(message) => {
            if let Ok(mut guard) = state.updating_since.lock() {
                *guard = None;
            }
            Err(message)
        }
    }
}

/// One background check: if the opt-in switch is on and GitHub has a newer release, update.
async fn auto_update_tick(state: &AppState) {
    if !admin_update_enabled(state) {
        return;
    }
    let cfg = load_auto_update_config(state);
    if !cfg.enabled || update_in_progress(state) {
        return;
    }
    let status = {
        let state = state.clone();
        match tokio::task::spawn_blocking(move || admin_repo_status(&state)).await {
            Ok(value) => value,
            Err(_) => return,
        }
    };
    let can_update = status.get("can_update").and_then(|v| v.as_bool()).unwrap_or(false);
    let available = status.get("update_available").and_then(|v| v.as_bool()).unwrap_or(false);
    let dirty = status.get("dirty").and_then(|v| v.as_bool()).unwrap_or(true);
    let mut next = load_auto_update_config(state);
    next.last_checked_at = Some(chrono::Utc::now().to_rfc3339());
    let _ = save_auto_update_config(state, &next);
    if !should_auto_update(next.enabled, admin_update_enabled(state), update_in_progress(state), can_update, available, dirty) {
        return;
    }
    let latest = status.get("latest_version").and_then(|v| v.as_str()).unwrap_or("newer");
    println!("Auto-update: newer release v{latest} found; backing up, rebuilding and restarting.");
    if let Err(message) = launch_auto_update(state) {
        eprintln!("Auto-update could not start: {message}");
    }
}

/// Background worker for the opt-in "Update after release" switch. Never blocks startup.
pub fn spawn_auto_update_worker(state: AppState) {
    tokio::spawn(async move {
        let period = Duration::from_secs(auto_update_check_seconds());
        // Give the server time to finish starting before the first check.
        tokio::time::sleep(Duration::from_secs(20)).await;
        loop {
            auto_update_tick(&state).await;
            tokio::time::sleep(period).await;
        }
    });
}

/// Pull the newest GitHub code, back up, rebuild and restart the server.
/// The reply is sent first; the detached update script then stops this process.
pub async fn admin_update_start(State(state): State<AppState>, headers: HeaderMap) -> Response {
    if let Err(response) = admin_authorized(&state, &headers) {
        return response;
    }
    if update_in_progress(&state) {
        return error_json(StatusCode::CONFLICT, "update_in_progress", "A server update is already running. Wait for the server to restart.");
    }
    let check = tokio::task::spawn_blocking({
        let state = state.clone();
        move || admin_repo_status(&state)
    })
    .await
    .unwrap_or(Value::Null);
    if check.get("can_update").and_then(|v| v.as_bool()) != Some(true) {
        let message = check.get("message").and_then(|v| v.as_str()).unwrap_or("The server folder cannot update from GitHub.");
        return error_json(StatusCode::CONFLICT, "cannot_update", message);
    }
    if check.get("dirty").and_then(|v| v.as_bool()) == Some(true) {
        return error_json(StatusCode::CONFLICT, "dirty_checkout", "The server folder has local changes. Clean it on the server, then try again.");
    }
    if check.get("update_available").and_then(|v| v.as_bool()) != Some(true) {
        return Json(json!({
            "ok": true,
            "started": false,
            "up_to_date": true,
            "message": "The server is already up to date with GitHub.",
        }))
        .into_response();
    }
    let script = state.app_dir.join("scripts").join("update.sh");
    if !script.is_file() {
        return error_json(StatusCode::CONFLICT, "update_script_missing", "The update script was not found in the server folder.");
    }
    let log_path = state.data_dir.join("update.log");
    let _ = std::fs::create_dir_all(&state.data_dir);
    if let Ok(mut guard) = state.updating_since.lock() {
        *guard = Some(Instant::now());
    }
    let mut child = match spawn_update_script(&state, &log_path) {
        Ok(child) => child,
        Err(message) => {
            if let Ok(mut guard) = state.updating_since.lock() {
                *guard = None;
            }
            return error_json(StatusCode::INTERNAL_SERVER_ERROR, "update_start_failed", message);
        }
    };
    // A good update script stops this server. If the script ends while this server is
    // still running (for example git fetch failed), allow the admin to try again at once.
    let flag = state.updating_since.clone();
    std::thread::spawn(move || {
        let _ = child.wait();
        if let Ok(mut guard) = flag.lock() {
            *guard = None;
        }
    });
    (
        StatusCode::ACCEPTED,
        Json(json!({
            "ok": true,
            "started": true,
            "message": "The server is starting the update. It pulls the newest code from GitHub, backs up the database, rebuilds and restarts. This page reloads when the new version is ready.",
        })),
    )
        .into_response()
}

// ----------------------------- admin panel, accounts, backups, feedback -----------------------------

#[derive(Deserialize)]
pub struct DeleteAccountRequest {
    password: String,
}

/// Delete the signed-in account. The account is signed out everywhere and kept for 3 days;
/// signing in again during those days restores it and all its work.
pub async fn account_delete(State(state): State<AppState>, headers: HeaderMap, Json(req): Json<DeleteAccountRequest>) -> Response {
    let account = match require_account(&state, &headers) {
        Ok(a) => a,
        Err(r) => return r,
    };
    match state.db.check_password(&account.id, &req.password) {
        Ok(true) => {}
        Ok(false) => {
            return error_json(
                StatusCode::UNAUTHORIZED,
                "bad_password",
                "That password is not correct. The account was not deleted.",
            )
        }
        Err(e) => return auth_error(e),
    }
    if let Err(e) = state.db.delete_account(&account.id) {
        return auth_error(e);
    }
    let mut response = Json(json!({
        "ok": true,
        "restore_days": crate::db::DELETE_GRACE_DAYS,
        "message": "Your account is deleted. Sign in again within 3 days to restore it and all your work.",
    }))
    .into_response();
    if let Ok(value) = clear_cookie(&headers).parse() {
        response.headers_mut().insert(SET_COOKIE, value);
    }
    response
}

#[derive(Deserialize)]
pub struct FeedbackRequest {
    #[serde(default)]
    kind: String,
    message: String,
    #[serde(default)]
    page: String,
}

const FEEDBACK_WINDOW: Duration = Duration::from_secs(10 * 60);
const FEEDBACK_ANON_LIMIT: u32 = 5;
const FEEDBACK_USER_LIMIT: u32 = 20;
/// Server-wide cap for anonymous feedback per window. Stops someone who rotates a fake client
/// address header from sending unlimited anonymous messages.
const FEEDBACK_ANON_GLOBAL_LIMIT: u32 = 40;
const FEEDBACK_MAX_KEYS: usize = 2048;

fn feedback_key(headers: &HeaderMap, account: Option<&Account>) -> String {
    match account {
        Some(account) => format!("user:{}", account.id),
        None => format!("ip:{}", client_ip(headers).unwrap_or_else(|| "unknown".into())),
    }
}

fn feedback_retry_after(state: &AppState, key: &str, limit: u32) -> Option<u64> {
    let map = state.feedback_limits.lock().ok()?;
    let (start, count) = map.get(key)?;
    if *count >= limit && start.elapsed() < FEEDBACK_WINDOW {
        Some(FEEDBACK_WINDOW.saturating_sub(start.elapsed()).as_secs().max(1))
    } else {
        None
    }
}

fn note_feedback(state: &AppState, key: &str) {
    let Ok(mut map) = state.feedback_limits.lock() else { return };
    if map.len() > FEEDBACK_MAX_KEYS {
        map.retain(|_, (start, _)| start.elapsed() < FEEDBACK_WINDOW);
    }
    let entry = map.entry(key.to_string()).or_insert((Instant::now(), 0));
    if entry.0.elapsed() >= FEEDBACK_WINDOW {
        *entry = (Instant::now(), 0);
    }
    entry.1 = entry.1.saturating_add(1);
}

/// Send feedback to the server owner. Works with or without an account, with a small rate limit
/// so anonymous visitors cannot use it as a spam channel.
pub async fn feedback_submit(State(state): State<AppState>, headers: HeaderMap, Json(req): Json<FeedbackRequest>) -> Response {
    let account = session_token(&headers).and_then(|t| state.db.account_for_session(&t).ok().flatten());
    let limit = if account.is_some() { FEEDBACK_USER_LIMIT } else { FEEDBACK_ANON_LIMIT };
    let key = feedback_key(&headers, account.as_ref());
    let global_key = account.is_none().then(|| "anon:global".to_string());
    if let Some(wait) = feedback_retry_after(&state, &key, limit) {
        return error_json(
            StatusCode::TOO_MANY_REQUESTS,
            "too_many_feedback",
            format!("You have sent a lot of feedback in a short time. Wait {wait} seconds, then try again."),
        );
    }
    if let Some(global_key) = &global_key {
        if feedback_retry_after(&state, global_key, FEEDBACK_ANON_GLOBAL_LIMIT).is_some() {
            return error_json(
                StatusCode::TOO_MANY_REQUESTS,
                "too_many_feedback",
                "Feedback is busy right now. Wait a few minutes, then try again, or sign in and send it from your account.",
            );
        }
    }
    match state.db.add_feedback(account.as_ref(), &req.kind, &req.message, &req.page) {
        Ok(()) => {
            note_feedback(&state, &key);
            if let Some(global_key) = &global_key {
                note_feedback(&state, global_key);
            }
            Json(json!({ "ok": true, "message": "Thank you. Your feedback was sent." })).into_response()
        }
        Err(e) => auth_error(e),
    }
}

fn ai_public(cfg: &AiConfig) -> Value {
    json!({
        "configured": cfg.configured(),
        "provider": cfg.provider_label(),
        "base_url": cfg.base_url,
        "model": cfg.model,
        "timeout_seconds": cfg.timeout_seconds,
        "key_set": !cfg.api_key.trim().is_empty(),
    })
}

fn format_uptime(secs: u64) -> String {
    let days = secs / 86_400;
    let hours = (secs % 86_400) / 3_600;
    let mins = (secs % 3_600) / 60;
    if days > 0 {
        format!("{days}d {hours}h")
    } else if hours > 0 {
        format!("{hours}h {mins}m")
    } else {
        format!("{mins}m {}s", secs % 60)
    }
}

fn dir_size(path: &FsPath, depth: u32) -> u64 {
    let Ok(entries) = std::fs::read_dir(path) else { return 0 };
    let mut total = 0u64;
    for entry in entries.flatten() {
        let Ok(meta) = entry.metadata() else { continue };
        if meta.is_dir() {
            if depth > 0 {
                total += dir_size(&entry.path(), depth - 1);
            }
        } else {
            total += meta.len();
        }
    }
    total
}

fn backup_kind(name: &str) -> &'static str {
    if name.starts_with("auto-") {
        "auto"
    } else if name.starts_with("pre-restore-") {
        "pre-restore"
    } else if name.starts_with("pre-update-") {
        "pre-update"
    } else if name.starts_with("manual-") {
        "manual"
    } else {
        "other"
    }
}

fn list_backup_files(data_dir: &FsPath) -> Vec<Value> {
    let dir = data_dir.join("backups");
    let Ok(entries) = std::fs::read_dir(&dir) else { return Vec::new() };
    let mut items: Vec<(u64, u64, String, &'static str)> = Vec::new();
    for entry in entries.flatten() {
        let path = entry.path();
        let Some(name) = path.file_name().and_then(|n| n.to_str()).map(str::to_string) else { continue };
        if !name.ends_with(".db") {
            continue;
        }
        let Ok(meta) = entry.metadata() else { continue };
        if !meta.is_file() {
            continue;
        }
        let modified = meta
            .modified()
            .ok()
            .and_then(|t| t.duration_since(SystemTime::UNIX_EPOCH).ok())
            .map(|d| d.as_millis() as u64)
            .unwrap_or(0);
        items.push((modified, meta.len(), name.clone(), backup_kind(&name)));
    }
    items.sort_by(|a, b| b.0.cmp(&a.0).then_with(|| b.2.cmp(&a.2)));
    items
        .into_iter()
        .map(|(modified, size, name, kind)| {
            json!({ "name": name, "size_bytes": size, "modified_ms": modified, "kind": kind })
        })
        .collect()
}

fn backup_file_path(data_dir: &FsPath, name: &str) -> Result<PathBuf, String> {
    let name = name.trim();
    if name.is_empty() || name.len() > 160 || name.contains('/') || name.contains('\\') || name.contains("..") || !name.ends_with(".db") {
        return Err("Enter a valid backup file name.".into());
    }
    let path = data_dir.join("backups").join(name);
    if !path.is_file() {
        return Err("That backup file does not exist.".into());
    }
    Ok(path)
}

fn spawn_restart_script(state: &AppState, log_path: &FsPath, restore: Option<&FsPath>) -> Result<std::process::Child, String> {
    use std::process::{Command, Stdio};
    let log = std::fs::File::create(log_path).map_err(|e| format!("Could not create the server log: {e}"))?;
    let log_err = log.try_clone().map_err(|e| format!("Could not create the server log: {e}"))?;
    let pid = std::process::id().to_string();
    #[cfg(windows)]
    let bash = find_bash();
    #[cfg(not(windows))]
    let bash = "bash".to_string();
    let mut cmd = Command::new(bash);
    cmd.arg("scripts/restart.sh").args(["--from-server", "--old-pid", &pid]);
    if let Some(file) = restore {
        let arg = file.to_string_lossy().replace('\\', "/");
        cmd.arg("--restore").arg(arg);
    }
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x0800_0000); // CREATE_NO_WINDOW
    }
    #[cfg(unix)]
    {
        use std::os::unix::process::CommandExt;
        cmd.process_group(0);
    }
    cmd.current_dir(&state.app_dir)
        .stdin(Stdio::null())
        .stdout(Stdio::from(log))
        .stderr(Stdio::from(log_err))
        .env("KEYSTONE_SKIP_VERSION_BUMP", "1");
    cmd.spawn().map_err(|e| format!("Could not start the restart script: {e}"))
}

fn admin_account_json(state: &AppState, a: &Account) -> Value {
    let now = chrono::Utc::now().timestamp_millis();
    let grace_ms = crate::db::DELETE_GRACE_DAYS * 24 * 60 * 60 * 1000;
    let restore_hours_left = a.deleted_at.map(|at| (((grace_ms - (now - at)).max(0) as f64) / 3_600_000.0).ceil() as i64);
    let role = effective_role(state, a);
    let permissions: Vec<String> = if role == "owner" { vec!["*".to_string()] } else { a.permissions.clone() };
    json!({
        "id": a.id,
        "name": a.name,
        "email": a.email,
        "username": a.username,
        "role": role,
        "tags": if role == "owner" && !a.tags.iter().any(|t| t.eq_ignore_ascii_case("owner")) {
            let mut tags = vec!["Owner".to_string()];
            tags.extend(a.tags.iter().cloned());
            tags
        } else { a.tags.clone() },
        "permissions": permissions,
        "cloud_sync": a.cloud_sync,
        "created_at": a.created_at,
        "deleted": a.deleted_at.is_some(),
        "deleted_at": a.deleted_at,
        "restore_hours_left": restore_hours_left,
    })
}

fn accounts_reply(state: &AppState) -> Result<Json<Value>, Response> {
    let list = state.db.list_accounts().map_err(auth_error)?;
    let items: Vec<Value> = list.iter().map(|a| admin_account_json(state, a)).collect();
    Ok(Json(json!({ "ok": true, "accounts": items, "permissions": crate::db::ADMIN_PERMISSIONS })))
}

fn backups_reply(state: &AppState) -> Json<Value> {
    Json(json!({
        "ok": true,
        "backups": list_backup_files(&state.data_dir),
        "restore_requires_restart": true,
    }))
}

fn feedback_reply(state: &AppState) -> Result<Json<Value>, Response> {
    let list = state.db.list_feedback().map_err(auth_error)?;
    Ok(Json(json!({ "ok": true, "feedback": list })))
}

/// Server, database, AI, backup and update status for the admin overview.
pub async fn admin_overview(State(state): State<AppState>, headers: HeaderMap) -> Response {
    if let Err(r) = require_panel(&state, &headers, None) {
        return r;
    }
    let repo = tokio::task::spawn_blocking({
        let state = state.clone();
        move || admin_repo_status(&state)
    })
    .await
    .unwrap_or(Value::Null);
    let cfg = state.ai_config();
    let (active, deleted, workspaces) = state.db.counts().unwrap_or((0, 0, 0));
    let backups = list_backup_files(&state.data_dir);
    let ai_ok = cfg.configured();
    let email_cfg = email::load_config(&state.db);
    let email_ok = email_cfg.ready();
    let db_ok = backup::db_path(&state.data_dir).is_file();
    let web_ok = state.web_dir.join("index.html").is_file();
    let repo_configured = repo.get("configured").and_then(|v| v.as_bool()).unwrap_or(false);
    let repo_dirty = repo.get("dirty").and_then(|v| v.as_bool()).unwrap_or(false);
    let repo_update = repo.get("update_available").and_then(|v| v.as_bool()).unwrap_or(false);
    let uptime = state.started.elapsed().as_secs();
    let uptime_text = format_uptime(uptime);
    let repo_detail = if !repo_configured {
        "Updates are turned off on this server.".to_string()
    } else if repo_dirty {
        "The server folder has local changes. Clean it before updating.".to_string()
    } else if repo_update {
        format!(
            "Update available: v{} (running v{}).",
            repo.get("latest_version").and_then(|v| v.as_str()).filter(|s| !s.is_empty()).unwrap_or("new"),
            keystone_core::VERSION
        )
    } else {
        format!("Up to date with GitHub (v{}).", keystone_core::VERSION)
    };
    let checks = json!([
        {
            "id": "server",
            "name": "Keystone server",
            "status": "ok",
            "detail": format!("v{} · running for {uptime_text}", keystone_core::VERSION),
        },
        {
            "id": "database",
            "name": "Database",
            "status": if db_ok { "ok" } else { "error" },
            "detail": if db_ok {
                format!("SQLite · {active} active account(s) · {workspaces} stored workspace(s) · {deleted} deleted waiting to be restored")
            } else {
                "The database file was not found.".to_string()
            },
        },
        {
            "id": "ai",
            "name": "AI service",
            "status": if ai_ok { "ok" } else { "off" },
            "detail": if ai_ok {
                format!("{} · {}", cfg.provider_label(), cfg.model)
            } else {
                "Not set up yet. Add a provider in the AI config tab.".to_string()
            },
        },
        {
            "id": "email",
            "name": "Email service",
            "status": if email_ok { "ok" } else { "off" },
            "detail": if email_ok {
                format!("{} · sending as {}", email_cfg.provider_label(), email_cfg.from_email)
            } else if !email_cfg.api_key.trim().is_empty() || !email_cfg.from_email.is_empty() {
                "Email is not finished yet. Open the Email tab and press Set up Resend.".to_string()
            } else {
                "Not set up yet. Open the Email tab and press Set up Resend.".to_string()
            },
        },
        {
            "id": "web",
            "name": "Website and web app",
            "status": if web_ok { "ok" } else { "warn" },
            "detail": if web_ok { "The web app build is ready.".to_string() } else { "The web app is not built yet. Run the update or setup script on the server.".to_string() },
        },
        {
            "id": "backups",
            "name": "Backups",
            "status": if backups.is_empty() { "warn" } else { "ok" },
            "detail": format!("{} backup file(s) stored on the server.", backups.len()),
        },
        {
            "id": "updates",
            "name": "GitHub updates",
            "status": if !repo_configured { "off" } else if repo_dirty || repo_update { "warn" } else { "ok" },
            "detail": repo_detail,
        },
    ]);
    Json(json!({
        "ok": true,
        "version": keystone_core::VERSION,
        "uptime_seconds": uptime,
        "time": chrono::Utc::now().to_rfc3339(),
        "counts": {
            "active_accounts": active,
            "deleted_accounts": deleted,
            "workspaces": workspaces,
            "backups": backups.len(),
        },
        "data_size_bytes": dir_size(&state.data_dir, 3),
        "ai": ai_public(&cfg),
        "repo": repo,
        "checks": checks,
        "permissions": crate::db::ADMIN_PERMISSIONS,
    }))
    .into_response()
}

pub async fn admin_accounts_list(State(state): State<AppState>, headers: HeaderMap) -> Response {
    if let Err(r) = require_panel(&state, &headers, Some("accounts")) {
        return r;
    }
    match accounts_reply(&state) {
        Ok(json) => json.into_response(),
        Err(r) => r,
    }
}

#[derive(Deserialize)]
pub struct AdminCreateAccountRequest {
    #[serde(default)]
    name: String,
    email: String,
    password: String,
    #[serde(default)]
    permissions: Option<Vec<String>>,
}

pub async fn admin_accounts_create(State(state): State<AppState>, headers: HeaderMap, Json(req): Json<AdminCreateAccountRequest>) -> Response {
    if let Err(r) = require_panel(&state, &headers, Some("accounts")) {
        return r;
    }
    if let Err(e) = state.db.create_admin_account(&req.name, &req.email, &req.password, req.permissions.as_deref().unwrap_or(&[])) {
        return auth_error(e);
    }
    match accounts_reply(&state) {
        Ok(Json(mut value)) => {
            value["message"] = json!("Admin account created. They can open the admin panel from Settings.");
            Json(value).into_response()
        }
        Err(r) => r,
    }
}

#[derive(Deserialize)]
pub struct AdminUpdateAccountRequest {
    id: String,
    #[serde(default)]
    username: Option<String>,
    #[serde(default)]
    tags: Option<Vec<String>>,
    #[serde(default)]
    permissions: Option<Vec<String>>,
    #[serde(default)]
    role: Option<String>,
}

pub async fn admin_accounts_update(State(state): State<AppState>, headers: HeaderMap, Json(req): Json<AdminUpdateAccountRequest>) -> Response {
    if let Err(r) = require_panel(&state, &headers, Some("accounts")) {
        return r;
    }
    if let Err(e) = state.db.update_account(&req.id, req.username.as_deref(), req.tags, req.permissions, req.role.as_deref()) {
        return auth_error(e);
    }
    match accounts_reply(&state) {
        Ok(Json(mut value)) => {
            value["message"] = json!("Account saved.");
            Json(value).into_response()
        }
        Err(r) => r,
    }
}

#[derive(Deserialize)]
pub struct AdminAccountIdRequest {
    id: String,
}

pub async fn admin_accounts_delete(State(state): State<AppState>, headers: HeaderMap, Json(req): Json<AdminAccountIdRequest>) -> Response {
    let actor = match require_panel(&state, &headers, Some("accounts")) {
        Ok(a) => a,
        Err(r) => return r,
    };
    let target = match state.db.account_by_id(&req.id) {
        Ok(Some(a)) => a,
        Ok(None) => return error_json(StatusCode::BAD_REQUEST, "account_missing", "That account no longer exists."),
        Err(e) => return auth_error(e),
    };
    if effective_role(&state, &target) == "owner" {
        return error_json(StatusCode::CONFLICT, "owner_protected", "The owner account cannot be deleted.");
    }
    if target.id == actor.id {
        return error_json(StatusCode::CONFLICT, "self_delete", "Use Account → Delete account to delete your own account.");
    }
    if let Err(e) = state.db.delete_account_by_admin(&target.id) {
        return auth_error(e);
    }
    match accounts_reply(&state) {
        Ok(Json(mut value)) => {
            value["message"] = json!("Account deleted. It is kept for 3 days and can be restored from this panel.");
            Json(value).into_response()
        }
        Err(r) => r,
    }
}

pub async fn admin_accounts_restore(State(state): State<AppState>, headers: HeaderMap, Json(req): Json<AdminAccountIdRequest>) -> Response {
    if let Err(r) = require_panel(&state, &headers, Some("accounts")) {
        return r;
    }
    if let Err(e) = state.db.restore_account(&req.id) {
        return auth_error(e);
    }
    match accounts_reply(&state) {
        Ok(Json(mut value)) => {
            value["message"] = json!("Account restored.");
            Json(value).into_response()
        }
        Err(r) => r,
    }
}

pub async fn admin_backups_list(State(state): State<AppState>, headers: HeaderMap) -> Response {
    if let Err(r) = require_panel(&state, &headers, Some("backups")) {
        return r;
    }
    backups_reply(&state).into_response()
}

pub async fn admin_backups_create(State(state): State<AppState>, headers: HeaderMap) -> Response {
    if let Err(r) = require_panel(&state, &headers, Some("backups")) {
        return r;
    }
    match backup::create_backup(&state.data_dir, "manual", None) {
        Ok(path) => {
            let name = path.file_name().and_then(|n| n.to_str()).unwrap_or("backup").to_string();
            let mut value = backups_reply(&state).0;
            value["message"] = json!(format!("Backup created: {name}"));
            Json(value).into_response()
        }
        Err(message) => error_json(StatusCode::INTERNAL_SERVER_ERROR, "backup_failed", message),
    }
}

#[derive(Deserialize)]
pub struct BackupNameRequest {
    name: String,
}

pub async fn admin_backups_delete(State(state): State<AppState>, headers: HeaderMap, Json(req): Json<BackupNameRequest>) -> Response {
    if let Err(r) = require_panel(&state, &headers, Some("backups")) {
        return r;
    }
    let path = match backup_file_path(&state.data_dir, &req.name) {
        Ok(p) => p,
        Err(m) => return error_json(StatusCode::BAD_REQUEST, "backup_missing", m),
    };
    if let Err(e) = std::fs::remove_file(&path) {
        return error_json(StatusCode::INTERNAL_SERVER_ERROR, "backup_delete_failed", format!("Could not delete the backup: {e}"));
    }
    let mut value = backups_reply(&state).0;
    value["message"] = json!(format!("Backup deleted: {}", req.name.trim()));
    Json(value).into_response()
}

pub async fn admin_backups_restore(State(state): State<AppState>, headers: HeaderMap, Json(req): Json<BackupNameRequest>) -> Response {
    if let Err(r) = require_panel(&state, &headers, Some("backups")) {
        return r;
    }
    if update_in_progress(&state) {
        return error_json(StatusCode::CONFLICT, "busy", "A server update or restart is already running. Wait for the server to come back.");
    }
    let path = match backup_file_path(&state.data_dir, &req.name) {
        Ok(p) => p,
        Err(m) => return error_json(StatusCode::BAD_REQUEST, "backup_missing", m),
    };
    if let Err(message) = backup::validate_backup(&path) {
        return error_json(StatusCode::BAD_REQUEST, "backup_invalid", message);
    }
    let script = state.app_dir.join("scripts").join("restart.sh");
    if !script.is_file() {
        return error_json(StatusCode::CONFLICT, "script_missing", "The server restart script was not found in the server folder. Run `npm run update` on the server instead.");
    }
    let log_path = state.data_dir.join("server-restart.log");
    let _ = std::fs::create_dir_all(&state.data_dir);
    if let Ok(mut guard) = state.updating_since.lock() {
        *guard = Some(Instant::now());
    }
    let mut child = match spawn_restart_script(&state, &log_path, Some(&path)) {
        Ok(child) => child,
        Err(message) => {
            if let Ok(mut guard) = state.updating_since.lock() {
                *guard = None;
            }
            return error_json(StatusCode::INTERNAL_SERVER_ERROR, "restore_start_failed", message);
        }
    };
    let flag = state.updating_since.clone();
    std::thread::spawn(move || {
        let _ = child.wait();
        if let Ok(mut guard) = flag.lock() {
            *guard = None;
        }
    });
    (
        StatusCode::ACCEPTED,
        Json(json!({
            "ok": true,
            "started": true,
            "message": format!("Restoring {} now. The server saves the current database first, puts the backup back and restarts. This page reloads when it is ready.", req.name.trim()),
        })),
    )
        .into_response()
}

pub async fn admin_server_restart(State(state): State<AppState>, headers: HeaderMap) -> Response {
    if let Err(r) = require_panel(&state, &headers, Some("server")) {
        return r;
    }
    if update_in_progress(&state) {
        return error_json(StatusCode::CONFLICT, "busy", "A server update or restart is already running. Wait for the server to come back.");
    }
    let script = state.app_dir.join("scripts").join("restart.sh");
    if !script.is_file() {
        return error_json(StatusCode::CONFLICT, "script_missing", "The server restart script was not found in the server folder. Run `npm run update` on the server instead.");
    }
    let log_path = state.data_dir.join("server-restart.log");
    let _ = std::fs::create_dir_all(&state.data_dir);
    if let Ok(mut guard) = state.updating_since.lock() {
        *guard = Some(Instant::now());
    }
    let mut child = match spawn_restart_script(&state, &log_path, None) {
        Ok(child) => child,
        Err(message) => {
            if let Ok(mut guard) = state.updating_since.lock() {
                *guard = None;
            }
            return error_json(StatusCode::INTERNAL_SERVER_ERROR, "restart_start_failed", message);
        }
    };
    let flag = state.updating_since.clone();
    std::thread::spawn(move || {
        let _ = child.wait();
        if let Ok(mut guard) = flag.lock() {
            *guard = None;
        }
    });
    (
        StatusCode::ACCEPTED,
        Json(json!({
            "ok": true,
            "started": true,
            "message": "The server is restarting. This page reloads when it is ready.",
        })),
    )
        .into_response()
}

pub async fn admin_ai_config_get(State(state): State<AppState>, headers: HeaderMap) -> Response {
    if let Err(r) = require_panel(&state, &headers, Some("ai")) {
        return r;
    }
    let cfg = state.ai_config();
    Json(json!({
        "ok": true,
        "ai": ai_public(&cfg),
        "saved_to_file": state.ai_config_has_file(),
    }))
    .into_response()
}

#[derive(Deserialize)]
pub struct AdminAiConfigRequest {
    #[serde(default)]
    provider: String,
    #[serde(default)]
    base_url: String,
    #[serde(default)]
    api_key: String,
    #[serde(default)]
    model: String,
    #[serde(default)]
    timeout_seconds: Option<u64>,
}

pub async fn admin_ai_config_set(State(state): State<AppState>, headers: HeaderMap, Json(req): Json<AdminAiConfigRequest>) -> Response {
    if let Err(r) = require_panel(&state, &headers, Some("ai")) {
        return r;
    }
    let current = state.ai_config();
    let api_key = if req.api_key.trim().is_empty() { current.api_key.clone() } else { req.api_key.trim().to_string() };
    if api_key.trim().is_empty() {
        return error_json(StatusCode::BAD_REQUEST, "api_key_required", "Enter the API key for the AI provider.");
    }
    let mut doc = json!({
        "provider": req.provider.trim(),
        "base_url": req.base_url.trim(),
        "api_key": api_key,
        "model": req.model.trim(),
    });
    if let Some(t) = req.timeout_seconds {
        doc["timeout_seconds"] = json!(t);
    }
    let cfg = match AiConfig::from_json_str(&doc.to_string()) {
        Ok(c) => c,
        Err(message) => return error_json(StatusCode::BAD_REQUEST, "invalid_ai_config", message),
    };
    match state.save_ai_config(&cfg) {
        Ok(saved_to_file) => {
            let live = state.ai_config();
            Json(json!({
                "ok": true,
                "saved_to_file": saved_to_file,
                "ai": ai_public(&live),
                "message": if saved_to_file {
                    "AI settings saved. Every signed-in user gets AI straight away, with no restart."
                } else {
                    "AI settings saved for this run."
                },
            }))
            .into_response()
        }
        Err(message) => error_json(StatusCode::INTERNAL_SERVER_ERROR, "save_failed", message),
    }
}

pub async fn admin_feedback_list(State(state): State<AppState>, headers: HeaderMap) -> Response {
    if let Err(r) = require_panel(&state, &headers, Some("feedback")) {
        return r;
    }
    match feedback_reply(&state) {
        Ok(json) => json.into_response(),
        Err(r) => r,
    }
}

#[derive(Deserialize)]
pub struct AdminFeedbackStatusRequest {
    id: String,
    status: String,
}

pub async fn admin_feedback_status(State(state): State<AppState>, headers: HeaderMap, Json(req): Json<AdminFeedbackStatusRequest>) -> Response {
    if let Err(r) = require_panel(&state, &headers, Some("feedback")) {
        return r;
    }
    match state.db.set_feedback_status(&req.id, &req.status) {
        Ok(true) => match feedback_reply(&state) {
            Ok(Json(mut value)) => {
                value["message"] = json!("Feedback updated.");
                Json(value).into_response()
            }
            Err(r) => r,
        },
        Ok(false) => error_json(StatusCode::NOT_FOUND, "feedback_missing", "That feedback no longer exists."),
        Err(e) => auth_error(e),
    }
}

pub async fn admin_feedback_delete(State(state): State<AppState>, headers: HeaderMap, Json(req): Json<AdminAccountIdRequest>) -> Response {
    if let Err(r) = require_panel(&state, &headers, Some("feedback")) {
        return r;
    }
    match state.db.delete_feedback(&req.id) {
        Ok(true) => match feedback_reply(&state) {
            Ok(Json(mut value)) => {
                value["message"] = json!("Feedback deleted.");
                Json(value).into_response()
            }
            Err(r) => r,
        },
        Ok(false) => error_json(StatusCode::NOT_FOUND, "feedback_missing", "That feedback no longer exists."),
        Err(e) => auth_error(e),
    }
}

// ----------------------------- website + web app -----------------------------

async fn serve_file_html(path: PathBuf) -> Response {
    match read_cached_asset(&path, "text/html; charset=utf-8") {
        Some(bytes) => Response::builder()
            .status(StatusCode::OK)
            .header(CONTENT_TYPE, "text/html; charset=utf-8")
            .header(CACHE_CONTROL, "no-cache")
            .body(Body::from(bytes))
            .unwrap_or_else(|_| error_json(StatusCode::INTERNAL_SERVER_ERROR, "read_failed", "Could not read the page.")),
        None => error_json(
            StatusCode::NOT_FOUND,
            "not_built",
            "The web app is not built yet. Run `npm run build` (or `npm run setup`), then reload.",
        ),
    }
}

/// Public welcome page at `/` (falls back to the app shell if no landing page was built).
async fn landing(web_dir: PathBuf) -> Response {
    let landing = web_dir.join("landing.html");
    if landing.is_file() {
        serve_file_html(landing).await
    } else {
        serve_file_html(web_dir.join("index.html")).await
    }
}

/// Writes that do not need a session: sign-in, password reset, anonymous sync, feedback.
/// Every other API write is checked for a signed-in session BEFORE its JSON body is read, so
/// anonymous callers get 401 and never learn the expected field names from parse errors.
fn is_public_api_write(path: &str) -> bool {
    matches!(
        path,
        "/api/auth/register"
            | "/api/auth/login"
            | "/api/auth/logout"
            | "/api/auth/forgot"
            | "/api/auth/reset"
            | "/api/auth/login/verify"
            | "/api/auth/login/resend"
            | "/api/sync"
            | "/api/feedback"
    )
}

fn admin_header_token_ok(state: &AppState, headers: &HeaderMap) -> bool {
    let given = headers.get("x-keystone-admin").and_then(|v| v.to_str().ok()).unwrap_or("").trim();
    !state.admin_token.is_empty() && constant_time_eq(given.as_bytes(), state.admin_token.as_bytes())
}

async fn api_auth_gate(
    State(state): State<AppState>,
    req: axum::extract::Request,
    next: axum::middleware::Next,
) -> Response {
    let method = req.method().clone();
    if method == Method::POST || method == Method::PUT || method == Method::PATCH || method == Method::DELETE {
        let path = req.uri().path().to_string();
        if path.starts_with("/api/") && !is_public_api_write(&path) {
            let signed_in = session_token(req.headers())
                .and_then(|token| state.db.account_for_session(&token).ok().flatten())
                .is_some();
            if matches!(path.as_str(), "/api/admin/update" | "/api/admin/auto-update") {
                // Legacy admin routes accept the x-keystone-admin token or an admin session.
                // The token is checked HERE so a wrong token cannot trigger a body parse error.
                if !signed_in {
                    if !admin_update_enabled(&state) {
                        return error_json(
                            StatusCode::FORBIDDEN,
                            "admin_update_disabled",
                            "Server updates from Settings are off. Add KEYSTONE_ADMIN_EMAIL or KEYSTONE_ADMIN_TOKEN to .env on the server and restart it.",
                        );
                    }
                    if !admin_header_token_ok(&state, req.headers()) {
                        return error_json(StatusCode::UNAUTHORIZED, "admin_unauthorized", "Sign in as the server admin or enter the admin token.");
                    }
                }
            } else if !signed_in {
                if path.starts_with("/api/admin/") {
                    return error_json(
                        StatusCode::UNAUTHORIZED,
                        "admin_unauthorized",
                        "Sign in as the server admin or enter the admin token.",
                    );
                }
                if path == "/api/ai/chat" {
                    return error_json(
                        StatusCode::UNAUTHORIZED,
                        "sign_in_required",
                        "Sign in to your Keystone account to use the server AI, or add your own API key in Settings → AI.",
                    );
                }
                return error_json(StatusCode::UNAUTHORIZED, "unauthorized", "Sign in to your account first.");
            }
        }
    }
    next.run(req).await
}

/// API-only router (health, accounts, sync, AI proxy) with CORS and compression.
///
/// Used by the standalone server (which adds the website and web app) and by the
/// Tauri desktop app, which runs these services in-process and loads the web
/// client from bundled assets.
pub fn api_router(state: AppState) -> Router {
    let gate_state = state.clone();
    Router::new()
        .route("/api/health", get(health))
        .route("/api/auth/register", post(register))
        .route("/api/auth/login", post(login))
        .route("/api/auth/logout", post(logout))
        .route("/api/auth/me", get(me))
        .route("/api/auth/forgot", post(email_api::auth_forgot))
        .route("/api/auth/reset", post(email_api::auth_reset))
        .route("/api/auth/reset/check", get(email_api::auth_reset_check))
        .route("/api/auth/login/verify", post(email_api::login_verify))
        .route("/api/auth/login/resend", post(email_api::login_resend))
        .route("/api/account/security", get(email_api::account_security).post(email_api::account_security_set))
        .route("/api/account/password", post(email_api::account_password_change))
        .route("/api/account/devices/revoke", post(email_api::account_device_revoke))
        .route("/api/account/emails", get(email_api::account_emails_get).post(email_api::account_emails_set))
        .route("/api/email/unsubscribe", get(email_api::email_unsubscribe))
        .route("/api/whats-new", get(email_api::whats_new))
        .route("/api/admin/email", get(email_api::admin_email_get).post(email_api::admin_email_set))
        .route("/api/admin/email/test", post(email_api::admin_email_test))
        .route("/api/admin/email/setup", post(email_api::admin_email_setup))
        .route("/api/admin/email/send-update", post(email_api::admin_email_send_update))
        .route("/api/account/sync-settings", post(account_sync_settings))
        .route("/api/account/restore", post(account_restore))
        .route("/api/account/delete", post(account_delete))
        .route("/api/account/profile", post(account_profile))
        .route("/api/social", get(social_state))
        .route("/api/social/request", post(social_request))
        .route("/api/social/respond", post(social_respond))
        .route("/api/social/remove", post(social_remove))
        .route("/api/social/activity", post(social_activity))
        .route("/api/social/status", post(social_status))
        .route("/api/social/messages", get(social_messages))
        .route("/api/social/messages/send", post(social_message_send))
        .route("/api/social/block", post(social_block))
        .route("/api/social/unblock", post(social_unblock))
        .route("/api/social/report", post(social_report))
        .route("/api/study/sync", post(study_sync))
        .route("/api/inbox", get(inbox))
        .route("/api/feedback", post(feedback_submit))
        .route("/api/admin/overview", get(admin_overview))
        .route("/api/admin/reports", get(admin_reports_list))
        .route("/api/admin/reports/status", post(admin_reports_status))
        .route("/api/admin/notifications", get(admin_notifications))
        .route("/api/admin/accounts", get(admin_accounts_list))
        .route("/api/admin/accounts/create-admin", post(admin_accounts_create))
        .route("/api/admin/accounts/update", post(admin_accounts_update))
        .route("/api/admin/accounts/delete", post(admin_accounts_delete))
        .route("/api/admin/accounts/restore", post(admin_accounts_restore))
        .route("/api/admin/backups", get(admin_backups_list).post(admin_backups_create))
        .route("/api/admin/backups/delete", post(admin_backups_delete))
        .route("/api/admin/backups/restore", post(admin_backups_restore))
        .route("/api/admin/ai-config", get(admin_ai_config_get).post(admin_ai_config_set))
        .route("/api/admin/server/restart", post(admin_server_restart))
        .route("/api/admin/feedback", get(admin_feedback_list))
        .route("/api/admin/feedback/status", post(admin_feedback_status))
        .route("/api/admin/feedback/delete", post(admin_feedback_delete))
        .route("/api/downloads", get(downloads))
        .route("/api/app/update", get(app_update))
        .route("/api/admin/update", get(admin_update_status).post(admin_update_start))
        .route("/api/admin/auto-update", post(admin_auto_update_set))
        .route("/api/research/search", post(research_search))
        .route("/downloads/{file}", get(download_file))
        .route("/downloads/github/{file}", get(download_github))
        .route("/api/sync", post(sync))
        .route("/api/video/status", get(video::video_status))
        .route("/api/video/setup", post(video::video_setup))
        .route("/api/video/download", post(video::video_download))
        .route("/api/video/download/job", post(video::video_download_job))
        .route("/api/video/job/{id}", get(video::video_job))
        .route("/api/video/file/{id}", get(video::video_file))
        .route("/api/video/captions/{id}", get(video::video_captions))
        .route("/api/ai/plan", get(ai_plan))
        .route("/api/ai/chat", post(ai_chat))
        .with_state(state)
        .layer(axum::middleware::from_fn_with_state(gate_state, api_auth_gate))
        .layer(CompressionLayer::new())
        .layer(cors_layer())
}

/// Send the public site to HTTPS, add strict security headers, and stop other sites from
/// framing Keystone or reading API replies. Local test requests keep working.
async fn https_and_security_headers(
    req: axum::extract::Request,
    next: axum::middleware::Next,
) -> Response {
    let host_header = req
        .headers()
        .get("host")
        .and_then(|v| v.to_str().ok())
        .unwrap_or("")
        .trim()
        .to_ascii_lowercase();
    let host = host_header.split(':').next().unwrap_or("").to_string();
    let proto = req
        .headers()
        .get("x-forwarded-proto")
        .and_then(|v| v.to_str().ok())
        .and_then(|v| v.split(',').next())
        .map(|v| v.trim().to_ascii_lowercase())
        .unwrap_or_default();
    // Only localhost may use plain HTTP. Any public host over HTTP is sent to HTTPS.
    if !is_local_host_header(&host_header) && proto != "https" && proto != "wss" {
        let path = req.uri().path_and_query().map(|p| p.as_str()).unwrap_or("/");
        let target = format!("https://{host_header}{path}");
        if let Ok(value) = HeaderValue::from_str(&target) {
            return Response::builder()
                .status(StatusCode::PERMANENT_REDIRECT)
                .header(axum::http::header::LOCATION, value)
                .body(Body::empty())
                .unwrap_or_else(|_| error_json(StatusCode::PERMANENT_REDIRECT, "https_required", "Use https://keystone.ddnsfree.com."));
        }
    }
    let mut res = next.run(req).await;
    let headers = res.headers_mut();
    headers.insert(HeaderName::from_static("x-content-type-options"), HeaderValue::from_static("nosniff"));
    headers.insert(HeaderName::from_static("x-frame-options"), HeaderValue::from_static("SAMEORIGIN"));
    headers.insert(HeaderName::from_static("referrer-policy"), HeaderValue::from_static("strict-origin-when-cross-origin"));
    headers.insert(HeaderName::from_static("permissions-policy"), HeaderValue::from_static("camera=(), microphone=(), geolocation=(), payment=()"));
    headers.insert(HeaderName::from_static("cross-origin-opener-policy"), HeaderValue::from_static("same-origin"));
    headers.insert(HeaderName::from_static("content-security-policy"), HeaderValue::from_static(CONTENT_SECURITY_POLICY));
    if host == PUBLIC_HOST || proto == "https" {
        headers.insert(HeaderName::from_static("strict-transport-security"), HeaderValue::from_static("max-age=31536000; includeSubDomains"));
    }
    res
}

/// Origins of the Windows and Android app shells (Tauri 2). They call the API from the WebView,
/// which is a different origin from a Keystone server, so the server must name them explicitly
/// and allow credentials; a wildcard `*` is rejected by browsers on signed-in requests.
/// No other site may call the API: the website uses its own origin.
fn app_shell_origins() -> Vec<HeaderValue> {
    [
        "http://tauri.localhost",
        "https://tauri.localhost",
        "tauri://localhost",
    ]
    .iter()
    .filter_map(|origin| HeaderValue::from_str(origin).ok())
    .collect()
}

fn cors_layer() -> CorsLayer {
    CorsLayer::new()
        .allow_origin(AllowOrigin::list(app_shell_origins()))
        .allow_credentials(true)
        .allow_methods([Method::GET, Method::POST, Method::OPTIONS])
        // tower-http requires an explicit header list when credentials are allowed.
        .allow_headers([
            CONTENT_TYPE,
            AUTHORIZATION,
            ACCEPT,
            HeaderName::from_static("x-keystone-token"),
            HeaderName::from_static("x-keystone-admin"),
            HeaderName::from_static("cache-control"),
        ])
}

/// A built static file kept in memory. The cache entry is only reused while the file's
/// modification time and length are unchanged, so rebuilds are picked up at once.
struct CachedAsset {
    modified: SystemTime,
    len: u64,
    content_type: &'static str,
    body: Bytes,
}

const ASSET_CACHE_LIMIT: usize = 128;
static ASSET_CACHE: std::sync::OnceLock<StdMutex<HashMap<PathBuf, CachedAsset>>> = std::sync::OnceLock::new();

/// Content type for one built file, from its extension.
fn asset_content_type(path: &FsPath) -> &'static str {
    let ext = path
        .extension()
        .and_then(|e| e.to_str())
        .map(|e| e.to_ascii_lowercase())
        .unwrap_or_default();
    match ext.as_str() {
        "js" => "text/javascript; charset=utf-8",
        "css" => "text/css; charset=utf-8",
        "wasm" => "application/wasm",
        "html" => "text/html; charset=utf-8",
        "json" => "application/json",
        "webmanifest" => "application/manifest+json",
        "svg" => "image/svg+xml",
        "png" => "image/png",
        "ico" => "image/x-icon",
        "txt" => "text/plain; charset=utf-8",
        "xml" => "application/xml; charset=utf-8",
        "woff2" => "font/woff2",
        "woff" => "font/woff",
        "apk" => "application/vnd.android.package-archive",
        _ => "application/octet-stream",
    }
}

/// Read a built file once and keep it in memory for the next requests. Hashed JS, CSS
/// and WASM files are unchanged after a build, so a warm server skips the disk read.
fn read_cached_asset(path: &FsPath, content_type: &'static str) -> Option<Bytes> {
    let meta = std::fs::metadata(path).ok()?;
    if !meta.is_file() {
        return None;
    }
    let modified = meta.modified().ok()?;
    let len = meta.len();
    let cache = ASSET_CACHE.get_or_init(|| StdMutex::new(HashMap::new()));
    if let Ok(map) = cache.lock() {
        if let Some(hit) = map.get(path) {
            if hit.len == len && hit.modified == modified && hit.content_type == content_type {
                return Some(hit.body.clone());
            }
        }
    }
    let bytes = std::fs::read(path).ok()?;
    let body = Bytes::from(bytes);
    if let Ok(mut map) = cache.lock() {
        if map.len() >= ASSET_CACHE_LIMIT && !map.contains_key(path) {
            map.clear();
        }
        map.insert(
            path.to_path_buf(),
            CachedAsset { modified, len, content_type, body: body.clone() },
        );
    }
    Some(body)
}

/// Serve one built file (JS, CSS, WASM, fonts, icons) with the right content type.
async fn serve_asset(path: PathBuf) -> Response {
    let content_type = asset_content_type(&path);
    let Some(body) = read_cached_asset(&path, content_type) else {
        return error_json(StatusCode::NOT_FOUND, "not_found", "File not found.");
    };
    let hashed_assets = path.components().any(|c| c.as_os_str() == "assets");
    let cache = if hashed_assets { "public, max-age=31536000, immutable" } else { "no-cache" };
    Response::builder()
        .status(StatusCode::OK)
        .header(CONTENT_TYPE, content_type)
        .header(CACHE_CONTROL, cache)
        .body(Body::from(body))
        .unwrap_or_else(|_| error_json(StatusCode::INTERNAL_SERVER_ERROR, "read_failed", "Could not send the file."))
}

/// Resolve a URL path to a real built file inside `web_dir`. Rejects absolute paths, `..`,
/// backslashes and other odd characters, and pushes path parts one at a time so `join` can
/// never replace `web_dir` with an absolute filesystem path (for example `//etc/passwd`).
fn resolve_web_file(web_dir: &FsPath, url_path: &str) -> Option<PathBuf> {
    let rel = url_path.strip_prefix('/').unwrap_or(url_path);
    if rel.is_empty()
        || rel.starts_with('/')
        || rel.contains("..")
        || rel.contains('\\')
        || rel.contains('\0')
    {
        return None;
    }
    if !rel.chars().all(|c| c.is_ascii_alphanumeric() || matches!(c, '/' | '.' | '-' | '_' | '%')) {
        return None;
    }
    let mut path = web_dir.to_path_buf();
    for part in rel.split('/') {
        if part.is_empty() || part == "." || part == ".." {
            return None;
        }
        path.push(part);
    }
    if path.is_file() {
        Some(path)
    } else {
        None
    }
}

/// Serve the web app under `/app/`: real built files first, then the app shell for any route.
async fn app_serve(web_dir: PathBuf, requested: Option<axum::extract::Path<String>>) -> Response {
    let rel = requested.map(|p| p.0).unwrap_or_default();
    if !rel.is_empty() {
        if let Some(file) = resolve_web_file(&web_dir, &rel) {
            return serve_asset(file).await;
        }
        // A missing built file (for example a removed JS bundle) is a real 404, not the app shell.
        let safe_rel = !rel.starts_with('/')
            && !rel.contains("..")
            && !rel.contains('\\')
            && rel.chars().all(|c| c.is_ascii_alphanumeric() || matches!(c, '/' | '.' | '-' | '_' | '%'));
        if safe_rel && rel.rsplit('/').next().is_some_and(|name| name.contains('.')) {
            return error_json(StatusCode::NOT_FOUND, "not_found", "File not found.");
        }
    }
    serve_file_html(web_dir.join("index.html")).await
}

/// Small 404 page for unknown paths, so random URLs do not return the whole app shell.
fn not_found_page() -> Response {
    Response::builder()
        .status(StatusCode::NOT_FOUND)
        .header(CONTENT_TYPE, "text/html; charset=utf-8")
        .header(CACHE_CONTROL, "no-store")
        .body(Body::from(
            "<!doctype html><html lang=\"en-GB\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>Page not found · Keystone</title></head><body><h1>Page not found</h1><p><a href=\"/\">Go to the Keystone home page</a></p></body></html>",
        ))
        .unwrap_or_else(|_| error_json(StatusCode::NOT_FOUND, "not_found", "Page not found."))
}

/// Serve a real built file from the web folder, or the small 404 page when it does not exist.
async fn site_not_found(web_dir: PathBuf, req: axum::extract::Request) -> Response {
    let method = req.method();
    if method != Method::GET && method != Method::HEAD {
        return Response::builder()
            .status(StatusCode::METHOD_NOT_ALLOWED)
            .header(CONTENT_TYPE, "text/plain; charset=utf-8")
            .header(axum::http::header::ALLOW, "GET, HEAD")
            .body(Body::from("Method not allowed.\n"))
            .unwrap_or_else(|_| error_json(StatusCode::METHOD_NOT_ALLOWED, "method_not_allowed", "Method not allowed."));
    }
    let raw = req.uri().path();
    if let Some(file) = resolve_web_file(&web_dir, raw) {
        return serve_asset(file).await;
    }
    not_found_page()
}

/// Build the complete application router: welcome website at `/`, web app at `/app/`,
/// downloads at `/downloads/`, and the API under `/api/`.
pub fn build_router(state: AppState) -> Router {
    let web_dir = state.web_dir.clone();
    let make_handler = || {
        let dir = web_dir.clone();
        move |path: Option<axum::extract::Path<String>>| {
            let dir = dir.clone();
            async move { app_serve(dir, path).await }
        }
    };
    let fallback_dir = web_dir.clone();
    let landing_dir = web_dir.clone();
    api_router(state)
        .route(
            "/",
            get(move || {
                let dir = landing_dir.clone();
                async move { landing(dir).await }
            }),
        )
        .route("/app", get(make_handler()))
        .route("/app/", get(make_handler()))
        .route("/app/{*path}", get(make_handler()))
        .fallback(move |req: axum::extract::Request| {
            let dir = fallback_dir.clone();
            async move { site_not_found(dir, req).await }
        })
        // Compress the built website and app assets too (gzip JS, CSS, WASM and HTML).
        // API routes already carry their own compression layer; a second layer is a no-op.
        .layer(CompressionLayer::new())
        .layer(TraceLayer::new_for_http())
        .layer(axum::middleware::from_fn(https_and_security_headers))
}

#[cfg(test)]
mod admin_update_helpers_tests {
    use super::*;

    #[test]
    fn token_check_is_exact() {
        assert!(constant_time_eq(b"secret", b"secret"));
        assert!(!constant_time_eq(b"secret", b"secreT"));
        assert!(!constant_time_eq(b"secret", b"secret2"));
        assert!(!constant_time_eq(b"", b"x"));
    }

    #[test]
    fn web_file_resolver_blocks_traversal_and_absolute_paths() {
        let dir = tempfile::tempdir().unwrap();
        let web = dir.path().join("web");
        std::fs::create_dir_all(web.join("assets")).unwrap();
        std::fs::write(web.join("index.html"), "shell").unwrap();
        std::fs::write(web.join("assets/app.js"), "js").unwrap();
        std::fs::write(dir.path().join("secret.txt"), "secret").unwrap();
        assert!(resolve_web_file(&web, "/index.html").is_some());
        assert!(resolve_web_file(&web, "/assets/app.js").is_some());
        assert!(resolve_web_file(&web, "theme-init.js").is_none(), "missing file");
        for bad in [
            "//etc/passwd",
            "//secret.txt",
            "/../secret.txt",
            "/..",
            "/assets/../index.html",
            "/assets//app.js",
            "/%2e%2e/secret.txt",
            "\\secret.txt",
            "",
            "/index.html\0.txt",
        ] {
            assert!(resolve_web_file(&web, bad).is_none(), "path must be rejected: {bad:?}");
        }
    }

    #[test]
    fn admin_email_is_cleaned() {
        assert_eq!(normalize_admin_email("  Victor@Example.com "), "victor@example.com");
        assert_eq!(normalize_admin_email("off"), "");
        assert_eq!(normalize_admin_email("none"), "");
        assert_eq!(normalize_admin_email("disabled"), "");
        assert_eq!(normalize_admin_email("  "), "");
    }

    #[test]
    fn workspace_version_is_read_from_cargo_toml() {
        let text = "[workspace]\nmembers = []\n\n[workspace.package]\nversion = \"0.1.12\"\nedition = \"2021\"\n";
        assert_eq!(workspace_version_from_toml(text).as_deref(), Some("0.1.12"));
        assert_eq!(workspace_version_from_toml("[package]\nname = \"x\"\nversion = \"9.9.9\"\n"), None);
    }
}

#[cfg(test)]
mod android_update_choice_tests {
    use super::*;

    fn build(version: &str, url: &str) -> AndroidBuild {
        AndroidBuild {
            version: version.to_string(),
            file: "Keystone-android.apk".to_string(),
            url: url.to_string(),
            size: 1,
            updated: 0,
            sha256: String::new(),
        }
    }

    #[test]
    fn newer_build_wins_between_local_and_github() {
        let local = || Some(build("0.1.10", "/downloads/Keystone-android.apk"));
        let remote = || Some(build("0.1.11", "/downloads/github/Keystone-android.apk"));
        // A newer GitHub release beats an older local APK.
        assert_eq!(newer_android(local(), remote()).unwrap().version, "0.1.11");
        // A newer local build beats the GitHub release.
        assert_eq!(newer_android(local(), Some(build("0.1.9", "/downloads/github/x.apk"))).unwrap().url, "/downloads/Keystone-android.apk");
        // Same version: keep the local build.
        assert_eq!(newer_android(local(), Some(build("0.1.10", "/downloads/github/x.apk"))).unwrap().url, "/downloads/Keystone-android.apk");
        assert_eq!(newer_android(None, remote()).unwrap().version, "0.1.11");
        assert_eq!(newer_android(local(), None).unwrap().version, "0.1.10");
        assert!(newer_android(None, None).is_none());
    }

    #[test]
    fn website_downloads_use_the_github_release_first() {
        let remote = vec![json!({
            "kind": "android",
            "name": "Keystone-android.apk",
            "url": "https://github.com/victorfaiers/keystone/releases/download/v0.2.0/Keystone-android.apk"
        })];
        let local = vec![
            json!({ "kind": "android", "name": "Keystone-0.1.0-android.apk", "url": "/downloads/Keystone-0.1.0-android.apk" }),
            json!({ "kind": "windows", "name": "Keystone-0.1.0-windows-setup.exe", "url": "/downloads/Keystone-0.1.0-windows-setup.exe" }),
        ];
        let items = merge_download_items(local, remote);
        // The GitHub release APK wins over a local APK, with its direct GitHub link.
        assert_eq!(items.len(), 2);
        assert_eq!(items[0]["url"], "https://github.com/victorfaiers/keystone/releases/download/v0.2.0/Keystone-android.apk");
        // A platform the release has no file for still falls back to the local file.
        assert_eq!(items[1]["url"], "/downloads/Keystone-0.1.0-windows-setup.exe");
        // Offline (no release): local files are listed as before.
        let offline = merge_download_items(
            vec![json!({ "kind": "android", "name": "Keystone-0.1.0-android.apk", "url": "/downloads/Keystone-0.1.0-android.apk" })],
            Vec::new(),
        );
        assert_eq!(offline.len(), 1);
        assert_eq!(offline[0]["url"], "/downloads/Keystone-0.1.0-android.apk");
    }
}

#[cfg(test)]
mod auto_update_and_research_tests {
    use super::*;

    #[test]
    fn auto_update_needs_every_condition() {
        assert!(should_auto_update(true, true, false, true, true, false));
        assert!(!should_auto_update(false, true, false, true, true, false));
        assert!(!should_auto_update(true, false, false, true, true, false));
        assert!(!should_auto_update(true, true, true, true, true, false));
        assert!(!should_auto_update(true, true, false, false, true, false));
        assert!(!should_auto_update(true, true, false, true, false, false));
        assert!(!should_auto_update(true, true, false, true, true, true));
    }

    #[test]
    fn auto_update_config_round_trips_and_defaults_to_off() {
        let dir = tempfile::tempdir().unwrap();
        let state = AppState::new(dir.path().join("data"), dir.path().join("web"), AiConfig::new("http://127.0.0.1:1/v1", "", "auto", 5));
        assert!(!load_auto_update_config(&state).enabled);
        let cfg = AutoUpdateConfig { enabled: true, last_checked_at: Some("2027-01-01T00:00:00Z".into()) };
        save_auto_update_config(&state, &cfg).unwrap();
        let loaded = load_auto_update_config(&state);
        assert!(loaded.enabled);
        assert_eq!(loaded.last_checked_at.as_deref(), Some("2027-01-01T00:00:00Z"));
        assert!(auto_update_config_path(&state).is_file());
        // A corrupt file falls back to the safe default (off).
        std::fs::write(auto_update_config_path(&state), "not json").unwrap();
        assert!(!load_auto_update_config(&state).enabled);
    }

    #[test]
    fn research_queries_are_validated_and_deduplicated() {
        let req = |q: Option<&str>, qs: Option<Vec<&str>>| ResearchSearchRequest {
            query: q.map(|s| s.to_string()),
            queries: qs.map(|list| list.into_iter().map(|s| s.to_string()).collect()),
            limit: None,
        };
        assert_eq!(normalise_research_queries(&req(Some(" spaced practice "), None)).unwrap(), vec!["spaced practice"]);
        assert_eq!(
            normalise_research_queries(&req(Some("spaced practice"), Some(vec!["Spaced Practice", "retrieval practice"]))).unwrap(),
            vec!["spaced practice", "retrieval practice"]
        );
        assert_eq!(normalise_research_queries(&req(Some("x"), None)).unwrap_err().0, "invalid_query");
        assert_eq!(normalise_research_queries(&req(None, None)).unwrap_err().0, "invalid_query");
        assert_eq!(
            normalise_research_queries(&req(None, Some(vec!["one", "two", "three", "four", "five"]))).unwrap_err().0,
            "too_many_queries"
        );
        let long = "a".repeat(301);
        assert_eq!(normalise_research_queries(&req(Some(&long), None)).unwrap_err().0, "invalid_query");
    }

    #[test]
    fn europepmc_results_are_parsed_with_abstracts_and_reviews() {
        let payload = json!({
            "resultList": { "result": [
                {
                    "pmid": "12345", "doi": "10.1000/ABC", "title": "Spaced retrieval <i>practice</i> and long-term learning",
                    "authorString": "Smith J, Jones A, Brown B, White C, Green D, Black E.",
                    "pubYear": "2024", "journalTitle": "Educational Psychology Review", "citedByCount": 120,
                    "abstractText": "<h4>Background</h4> Testing improves recall.",
                    "pubTypeList": { "pubType": ["Review", "Journal Article"] }, "isOpenAccess": "Y"
                },
                { "pmid": "", "title": "" }
            ] }
        });
        let sources = parse_europepmc(&payload);
        assert_eq!(sources.len(), 1);
        let s = &sources[0];
        assert_eq!(s.database, "PubMed");
        assert_eq!(s.title, "Spaced retrieval practice and long-term learning");
        assert_eq!(s.authors.len(), 4);
        assert_eq!(s.year, Some(2024));
        assert_eq!(s.citations, 120);
        assert_eq!(s.kind, "review");
        assert!(s.open_access);
        assert_eq!(s.doi, "10.1000/abc");
        assert_eq!(s.url, "https://doi.org/10.1000/abc");
        assert_eq!(s.abstract_text, "Background Testing improves recall.");
        assert_eq!(s.id, "pubmed-12345");
    }

    #[test]
    fn openalex_results_rebuild_the_abstract_and_skip_retracted_work() {
        let payload = json!({
            "results": [
                {
                    "id": "https://openalex.org/W123", "display_name": "Interleaved practice in GCSE mathematics",
                    "publication_year": 2021, "cited_by_count": 55, "doi": "https://doi.org/10.1000/xyz", "type": "article",
                    "is_retracted": false, "open_access": { "is_oa": true },
                    "authorships": [{ "author": { "display_name": "Ada Lovelace" } }],
                    "primary_location": { "source": { "display_name": "British Journal of Educational Psychology" } },
                    "abstract_inverted_index": { "Practice": [0], "matters": [1] }
                },
                { "id": "https://openalex.org/W999", "display_name": "Retracted study", "is_retracted": true }
            ]
        });
        let sources = parse_openalex(&payload);
        assert_eq!(sources.len(), 1);
        let s = &sources[0];
        assert_eq!(s.database, "OpenAlex");
        assert_eq!(s.abstract_text, "Practice matters");
        assert_eq!(s.doi, "10.1000/xyz");
        assert_eq!(s.kind, "study");
        assert_eq!(s.authors, vec!["Ada Lovelace"]);
        assert_eq!(s.url, "https://doi.org/10.1000/xyz");
        assert_eq!(s.id, "openalex-W123");
    }

    #[test]
    fn semantic_scholar_results_are_parsed() {
        let payload = json!({
            "data": [{
                "paperId": "abc123", "title": "Sleep and exam performance in adolescents", "year": 2023, "venue": "Journal of Sleep Research",
                "abstract": "More sleep predicted better scores.", "citationCount": 31, "url": "https://www.semanticscholar.org/paper/abc123",
                "authors": [{ "name": "A. One" }, { "name": "B. Two" }], "externalIds": { "DOI": "10.1000/SLEEP" },
                "publicationTypes": ["JournalArticle"], "isOpenAccess": false, "openAccessPdf": null
            }]
        });
        let sources = parse_semantic_scholar(&payload);
        assert_eq!(sources.len(), 1);
        assert_eq!(sources[0].database, "Semantic Scholar");
        assert_eq!(sources[0].kind, "study");
        assert_eq!(sources[0].citations, 31);
        assert_eq!(sources[0].doi, "10.1000/sleep");
    }

    #[test]
    fn merge_ranks_reviews_first_and_removes_duplicates() {
        let study = ResearchSource {
            id: "a".into(), title: "Spaced practice trial".into(), authors: vec![], year: Some(2024), venue: "Journal".into(),
            url: "https://doi.org/10.1/x".into(), abstract_text: String::new(), citations: 5, database: "OpenAlex".into(),
            kind: "study".into(), doi: "10.1/x".into(), open_access: false,
        };
        let dup = ResearchSource { id: "b".into(), database: "PubMed".into(), citations: 90, abstract_text: "An abstract.".into(), open_access: true, ..study.clone() };
        let review = ResearchSource {
            id: "c".into(), title: "A systematic review of retrieval practice".into(), authors: vec!["R".into()], year: Some(2023), venue: "Review Journal".into(),
            url: "https://doi.org/10.1/r".into(), abstract_text: "Review abstract.".into(), citations: 2, database: "OpenAlex".into(),
            kind: "review".into(), doi: "10.1/r".into(), open_access: true,
        };
        let preprint = ResearchSource { id: "d".into(), title: "A preprint".into(), kind: "preprint".into(), doi: "10.1/p".into(), ..study.clone() };
        let merged = merge_and_rank_sources(vec![study, dup, review, preprint], 10);
        assert_eq!(merged.len(), 3);
        assert_eq!(merged[0].kind, "review");
        let combined = merged.iter().find(|s| s.doi == "10.1/x").unwrap();
        assert_eq!(combined.citations, 90);
        assert_eq!(combined.abstract_text, "An abstract.");
        assert!(combined.open_access);
        assert_eq!(combined.database, "PubMed");
        assert_eq!(merge_and_rank_sources(merged, 2).len(), 2);
    }
}
