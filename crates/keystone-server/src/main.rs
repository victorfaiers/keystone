//! Keystone native command line: serve, Obsidian vault sync, handoff bundles.

use clap::{Args, Parser, Subcommand};
use keystone_core::sync::{export_bundle_json, import_bundle_json, records_from_workspace, merge_records};
use keystone_core::{plan_vault_sync, VaultFile, VaultPlan, Workspace};
use keystone_server::{backup as server_backup, build_router, http_sync, AiConfig, AppState, KEYSTONE_SERVER_URL};
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Component, Path, PathBuf};
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use tracing_subscriber::EnvFilter;

#[derive(Parser, Debug)]
#[command(name = "keystone", version, about = "Keystone: offline-first GCSE study app, sync server and Obsidian vault bridge")]
struct Cli {
    #[command(subcommand)]
    command: Option<Commands>,
}

#[derive(Subcommand, Debug)]
enum Commands {
    /// Run the web app, sync API and AI proxy.
    Serve(ServeArgs),
    /// Two-way sync an Obsidian vault folder with a Keystone workspace (and optionally a sync server).
    VaultSync(VaultSyncArgs),
    /// Create or merge offline handoff bundles.
    Bundle(BundleArgs),
    /// Back up all accounts, sessions and synced workspaces into one file. Safe while the server runs.
    Backup(BackupArgs),
    /// Restore the whole database from a backup file after a bad update or bug. Stop the server first.
    Restore(RestoreArgs),
    /// Give an account a new password. Safe while the server is running.
    SetPassword(SetPasswordArgs),
}

#[derive(Args, Debug)]
struct BackupArgs {
    /// Where to write the backup. Default: <data-dir>/backups/keystone-backup-<timestamp>.db
    #[arg(long)]
    out: Option<PathBuf>,
    /// Keystone data directory (holds keystone.db).
    #[arg(long, env = "KEYSTONE_DATA_DIR", default_value = ".keystone-data")]
    data_dir: PathBuf,
}

#[derive(Args, Debug)]
struct RestoreArgs {
    /// Backup file to restore (made by `keystone backup`).
    #[arg(long)]
    from: PathBuf,
    /// Keystone data directory (holds keystone.db).
    #[arg(long, env = "KEYSTONE_DATA_DIR", default_value = ".keystone-data")]
    data_dir: PathBuf,
    /// Restore even if a server PID file exists. Use only after the server has stopped.
    #[arg(long)]
    force: bool,
}

#[derive(Args, Debug)]
struct SetPasswordArgs {
    /// Email of the account whose password will change.
    #[arg(long)]
    email: String,
    /// New password (at least 8 characters). Leave it out to type it on the next line.
    #[arg(long)]
    password: Option<String>,
    /// Keystone data directory (holds keystone.db).
    #[arg(long, env = "KEYSTONE_DATA_DIR", default_value = ".keystone-data")]
    data_dir: PathBuf,
}

#[derive(Args, Debug, Clone)]
struct ServeArgs {
    /// Port to listen on.
    #[arg(long, env = "KEYSTONE_PORT", default_value_t = 3000)]
    port: u16,
    /// Interface to bind.
    #[arg(long, env = "KEYSTONE_HOST", default_value = "0.0.0.0")]
    host: String,
    /// Directory for persisted sync workspaces.
    #[arg(long, env = "KEYSTONE_DATA_DIR", default_value = ".keystone-data")]
    data_dir: PathBuf,
    /// Built web client directory.
    #[arg(long, env = "KEYSTONE_WEB_DIR", default_value = "web/dist")]
    web_dir: PathBuf,
    /// Folder holding app builds offered on the download page (Android APK, Windows installer).
    #[arg(long, env = "KEYSTONE_DOWNLOADS_DIR", default_value = "downloads")]
    downloads_dir: PathBuf,
    /// GitHub repository (owner/name) whose latest release supplies the Android and Windows downloads.
    #[arg(long, env = "KEYSTONE_GITHUB_REPO", default_value = "victorfaiers/keystone")]
    github_repo: String,
    /// AI provider settings file (provider, base_url, api_key, model). Reloaded when it changes.
    #[arg(long, env = "KEYSTONE_AI_CONFIG", default_value = "ai.config.json")]
    ai_config: PathBuf,
    /// Secret token that turns on the admin server update in Settings. Empty turns it off.
    #[arg(long, env = "KEYSTONE_ADMIN_TOKEN", default_value = "")]
    admin_token: String,
    /// Email of the account that can use the admin server update without a token. Empty or `off` turns it off.
    #[arg(long, env = "KEYSTONE_ADMIN_EMAIL", default_value = "faiersvictor@gmail.com")]
    admin_email: String,
    /// Keystone project folder (git checkout) that the admin update pulls and rebuilds.
    #[arg(long, env = "KEYSTONE_APP_DIR", default_value = ".")]
    app_dir: PathBuf,
}

#[derive(Args, Debug)]
struct VaultSyncArgs {
    /// Obsidian vault folder (Markdown files are read and written).
    #[arg(long, env = "KEYSTONE_VAULT_DIR")]
    vault: PathBuf,
    /// Local state file. Created if missing. Raw workspace exports are accepted.
    #[arg(long, default_value = ".keystone-vault-state.json")]
    state: PathBuf,
    /// Sync code shared with your devices. Sync uses the fixed Keystone server (https://keystone.ddnsfree.com).
    #[arg(long, env = "KEYSTONE_SYNC_CODE")]
    code: Option<String>,
}

#[derive(Args, Debug)]
struct BundleArgs {
    #[command(subcommand)]
    action: BundleAction,
}

#[derive(Subcommand, Debug)]
enum BundleAction {
    /// Write the workspace to a .keystone handoff file.
    Export {
        #[arg(long)]
        state: PathBuf,
        #[arg(long)]
        out: PathBuf,
    },
    /// Merge a .keystone handoff file into a workspace state file.
    Import {
        #[arg(long)]
        state: PathBuf,
        #[arg(long)]
        bundle: PathBuf,
    },
}

#[derive(Serialize, Deserialize)]
struct CliState {
    #[serde(default)]
    cursor: u64,
    workspace: Workspace,
}

fn now_ms() -> u64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_millis() as u64).unwrap_or(0)
}

fn load_dotenv() {
    let Ok(text) = fs::read_to_string(".env") else { return };
    for raw in text.lines() {
        let line = raw.trim();
        if line.is_empty() || line.starts_with('#') {
            continue;
        }
        let line = line.strip_prefix("export ").unwrap_or(line);
        if let Some((key, value)) = line.split_once('=') {
            let key = key.trim();
            let value = value.trim().trim_matches('"').trim_matches('\'');
            if !key.is_empty() && std::env::var_os(key).is_none() {
                std::env::set_var(key, value);
            }
        }
    }
}

fn env_or(key: &str, default: &str) -> String {
    std::env::var(key).ok().filter(|v| !v.trim().is_empty()).unwrap_or_else(|| default.to_string())
}

fn load_cli_state(path: &Path, now: u64) -> Result<CliState, String> {
    if !path.exists() {
        return Ok(CliState { cursor: 0, workspace: Workspace::new("vault-cli", now) });
    }
    let text = fs::read_to_string(path).map_err(|e| format!("Could not read {}: {e}", path.display()))?;
    let value: serde_json::Value = serde_json::from_str(&text).map_err(|e| format!("{} is not valid JSON: {e}", path.display()))?;
    let mut state: CliState = if value.get("workspace").is_some() && value.get("cursor").is_some() {
        serde_json::from_value(value).map_err(|e| format!("Could not read CLI state: {e}"))?
    } else {
        let workspace: Workspace = serde_json::from_value(value).map_err(|e| format!("Could not read workspace state: {e}"))?;
        CliState { cursor: 0, workspace }
    };
    state.workspace.ensure_device("vault-cli", now);
    Ok(state)
}

fn save_cli_state(path: &Path, state: &CliState) -> Result<(), String> {
    if let Some(parent) = path.parent().filter(|p| !p.as_os_str().is_empty()) {
        fs::create_dir_all(parent).map_err(|e| format!("Could not create {}: {e}", parent.display()))?;
    }
    let tmp = path.with_extension("tmp");
    let bytes = serde_json::to_vec(state).map_err(|e| format!("Could not encode state: {e}"))?;
    fs::write(&tmp, bytes).map_err(|e| format!("Could not write {}: {e}", tmp.display()))?;
    fs::rename(&tmp, path).map_err(|e| format!("Could not save {}: {e}", path.display()))?;
    Ok(())
}

fn collect_vault_files(root: &Path) -> Result<Vec<VaultFile>, String> {
    fn walk(dir: &Path, root: &Path, out: &mut Vec<VaultFile>) -> Result<(), String> {
        let entries = fs::read_dir(dir).map_err(|e| format!("Could not read {}: {e}", dir.display()))?;
        for entry in entries.flatten() {
            let path = entry.path();
            let name = entry.file_name().to_string_lossy().to_string();
            if name.starts_with('.') || name == "node_modules" || name == "target" {
                continue;
            }
            let Ok(meta) = entry.metadata() else { continue };
            if meta.is_dir() {
                walk(&path, root, out)?;
            } else if meta.is_file() && name.to_lowercase().ends_with(".md") {
                let Ok(rel) = path.strip_prefix(root) else { continue };
                let rel_str = rel.components().filter_map(|c| c.as_os_str().to_str()).collect::<Vec<_>>().join("/");
                let Ok(content) = fs::read_to_string(&path) else { continue };
                let mtime_ms = meta.modified().ok().and_then(|t| t.duration_since(UNIX_EPOCH).ok()).map(|d| d.as_millis() as u64).unwrap_or(0);
                out.push(VaultFile { path: rel_str, content, mtime_ms });
            }
        }
        Ok(())
    }
    let mut out = Vec::new();
    walk(root, root, &mut out)?;
    out.sort_by(|a, b| a.path.cmp(&b.path));
    Ok(out)
}

fn safe_vault_path(root: &Path, rel: &str) -> Result<PathBuf, String> {
    let mut path = root.to_path_buf();
    for part in rel.split('/') {
        if part.is_empty() || part == "." || part == ".." {
            return Err(format!("Unsafe vault path: {rel}"));
        }
        let candidate = Path::new(part);
        if candidate.components().any(|c| !matches!(c, Component::Normal(_))) {
            return Err(format!("Unsafe vault path: {rel}"));
        }
        path.push(part);
    }
    Ok(path)
}

fn apply_vault_plan(root: &Path, plan: &VaultPlan) -> Result<(), String> {
    for rel in &plan.remove_paths {
        let path = safe_vault_path(root, rel)?;
        if path.exists() {
            fs::remove_file(&path).map_err(|e| format!("Could not remove {}: {e}", path.display()))?;
        }
    }
    for write in &plan.writes {
        let path = safe_vault_path(root, &write.path)?;
        if let Some(parent) = path.parent() {
            fs::create_dir_all(parent).map_err(|e| format!("Could not create {}: {e}", parent.display()))?;
        }
        fs::write(&path, &write.content).map_err(|e| format!("Could not write {}: {e}", path.display()))?;
    }
    Ok(())
}

async fn run_vault_sync(args: VaultSyncArgs) -> Result<(), String> {
    if !args.vault.is_dir() {
        return Err(format!("Vault folder not found: {}", args.vault.display()));
    }
    let code = args.code.as_deref().map(str::trim).unwrap_or("");
    let cloud = if code.is_empty() {
        None
    } else {
        Some((KEYSTONE_SERVER_URL.to_string(), code.to_string()))
    };
    let now = now_ms();
    let mut state = load_cli_state(&args.state, now)?;
    let client = reqwest::Client::builder().timeout(Duration::from_secs(30)).build().map_err(|e| e.to_string())?;

    if let Some((server, code)) = &cloud {
        let pulled = http_sync(&client, server, code, state.cursor, Vec::new()).await?;
        let summary = merge_records(&mut state.workspace, &pulled.records);
        state.cursor = pulled.cursor;
        println!("Cloud pull: {} record(s) received, {} applied.", pulled.records.len(), summary.applied);
    }

    let files = collect_vault_files(&args.vault)?;
    let plan = plan_vault_sync(&mut state.workspace, &files, now);
    apply_vault_plan(&args.vault, &plan)?;
    println!(
        "Vault sync: {} imported, {} exported, {} unchanged, {} removed.",
        plan.imported.len(),
        plan.exported.len(),
        plan.unchanged,
        plan.remove_paths.len()
    );
    for item in &plan.imported {
        println!("  imported  {} ({})", item.path, item.reason);
    }
    for item in &plan.exported {
        println!("  exported  {} ({})", item.path, item.reason);
    }
    for conflict in &plan.conflicts {
        println!("  note      {conflict}");
    }

    if let Some((server, code)) = &cloud {
        let records = records_from_workspace(&state.workspace);
        let pushed = http_sync(&client, server, code, state.cursor, records).await?;
        let summary = merge_records(&mut state.workspace, &pushed.records);
        state.cursor = pushed.cursor;
        println!("Cloud push: server applied {}, pulled {} newer record(s).", pushed.applied, summary.applied);
    }
    save_cli_state(&args.state, &state)?;
    println!("State saved to {}.", args.state.display());
    Ok(())
}

fn load_ai_config(path: &Path) -> AiConfig {
    if path.is_file() {
        match fs::read_to_string(path)
            .map_err(|e| format!("Could not read {}: {e}", path.display()))
            .and_then(|text| AiConfig::from_json_str(&text))
        {
            Ok(config) => return config,
            Err(message) => eprintln!("Warning: {message}. Using OMNIROUTE_* from .env instead."),
        }
    }
    AiConfig::new(
        env_or("OMNIROUTE_BASE_URL", "http://localhost:20128/v1"),
        env_or("OMNIROUTE_API_KEY", ""),
        env_or("OMNIROUTE_MODEL", "auto"),
        env_or("OMNIROUTE_TIMEOUT_SECONDS", "60").parse::<u64>().unwrap_or(60),
    )
}

fn run_backup(args: BackupArgs) -> Result<(), String> {
    let path = server_backup::create_backup(&args.data_dir, "keystone-backup", args.out.as_deref())?;
    let size = fs::metadata(&path).map(|m| m.len()).unwrap_or(0);
    println!("Backup written to {} ({:.1} KB).", path.display(), size as f64 / 1024.0);
    println!("It holds every account, session and synced workspace in one file.");
    println!("Restore it later with: keystone restore --from \"{}\"", path.display());
    Ok(())
}

fn run_restore(args: RestoreArgs) -> Result<(), String> {
    server_backup::validate_backup(&args.from)?;
    let pid_path = args.data_dir.join("keystone.pid");
    if !args.force {
        if let Ok(raw) = fs::read_to_string(&pid_path) {
            let pid = raw.trim().to_string();
            if !pid.is_empty() {
                return Err(format!(
                    "Keystone is running (pid {pid}). Stop the server first (Ctrl+C in its window), then run restore again. Use --force only when the server is already stopped."
                ));
            }
        }
    }
    let safety = server_backup::restore_backup(&args.data_dir, &args.from)?;
    if args.force {
        let _ = fs::remove_file(&pid_path);
    }
    println!("Restored {} over {}.", args.from.display(), server_backup::db_path(&args.data_dir).display());
    if let Some(path) = safety {
        println!("The database from before the restore was saved to {}.", path.display());
    }
    println!("Start Keystone again with: npm start");
    Ok(())
}

/// Read one password line from the terminal without showing it (Unix). Returns (password, hidden).
/// When input is a pipe, the line is read as usual and shown by the caller.
fn read_password_line() -> Result<(String, bool), String> {
    use std::io::{BufRead, Write};
    let _ = std::io::stderr().flush();
    #[cfg(unix)]
    let hidden = std::process::Command::new("stty")
        .arg("-echo")
        .stderr(std::process::Stdio::null())
        .status()
        .map(|s| s.success())
        .unwrap_or(false);
    #[cfg(not(unix))]
    let hidden = false;
    let mut line = String::new();
    let read = std::io::stdin().lock().read_line(&mut line);
    #[cfg(unix)]
    if hidden {
        let _ = std::process::Command::new("stty").arg("echo").stderr(std::process::Stdio::null()).status();
        eprintln!();
    }
    read.map_err(|e| format!("Could not read the password: {e}"))?;
    Ok((line.trim_end_matches(['\r', '\n']).to_string(), hidden))
}

fn run_set_password(args: SetPasswordArgs) -> Result<(), String> {
    let db_file = server_backup::db_path(&args.data_dir);
    if !db_file.is_file() {
        return Err(format!("No account database found at {}. Check --data-dir or KEYSTONE_DATA_DIR.", db_file.display()));
    }
    let password = match args.password {
        Some(password) => password,
        None => {
            eprint!("New password for {}: ", args.email.trim());
            let (first, hidden) = read_password_line()?;
            if !hidden {
                first
            } else {
                eprint!("Type it again: ");
                let (second, _) = read_password_line()?;
                if first != second {
                    return Err("The two passwords do not match. Run the command again.".into());
                }
                first
            }
        }
    };
    let db = keystone_server::db::Db::open(&db_file)?;
    let account = db.set_password(&args.email, &password).map_err(|e| e.message().to_string())?;
    println!("New password saved for {} ({}).", account.name, account.email);
    println!("All older sessions for this account are signed out. Sign in again with the new password.");
    println!("The server keeps running; no restart is needed.");
    Ok(())
}

fn run_bundle(args: BundleArgs) -> Result<(), String> {
    let now = now_ms();
    match args.action {
        BundleAction::Export { state, out } => {
            let cli_state = load_cli_state(&state, now)?;
            let json = export_bundle_json(&cli_state.workspace, now)?;
            if let Some(parent) = out.parent().filter(|p| !p.as_os_str().is_empty()) {
                fs::create_dir_all(parent).map_err(|e| format!("Could not create {}: {e}", parent.display()))?;
            }
            fs::write(&out, json).map_err(|e| format!("Could not write {}: {e}", out.display()))?;
            println!("Wrote handoff bundle to {}.", out.display());
        }
        BundleAction::Import { state, bundle } => {
            let mut cli_state = load_cli_state(&state, now)?;
            let text = fs::read_to_string(&bundle).map_err(|e| format!("Could not read {}: {e}", bundle.display()))?;
            let summary = import_bundle_json(&mut cli_state.workspace, &text)?;
            save_cli_state(&state, &cli_state)?;
            println!("Merged {} record(s): {} applied, {} already up to date.", summary.received, summary.applied, summary.ignored);
        }
    }
    Ok(())
}

async fn shutdown_signal() {
    let ctrl_c = async {
        let _ = tokio::signal::ctrl_c().await;
    };
    #[cfg(unix)]
    let terminate = async {
        if let Ok(mut sig) = tokio::signal::unix::signal(tokio::signal::unix::SignalKind::terminate()) {
            sig.recv().await;
        }
    };
    #[cfg(not(unix))]
    let terminate = std::future::pending::<()>();
    tokio::select! {
        _ = ctrl_c => {},
        _ = terminate => {},
    }
}

async fn run_serve(args: ServeArgs) -> Result<(), String> {
    let ai = load_ai_config(&args.ai_config);
    // Keep a daily automatic copy of the whole database, before it is opened or migrated.
    match server_backup::auto_backup_on_start(&args.data_dir) {
        Ok(Some(path)) => println!("  Backup    : {} (automatic)", path.display()),
        Ok(None) => {}
        Err(message) => eprintln!("Warning: automatic database backup failed: {message}"),
    }
    let state = AppState::new(&args.data_dir, &args.web_dir, ai.clone())
        .with_ai_config_file(&args.ai_config)
        .with_downloads(&args.downloads_dir)
        .with_github_repo(&args.github_repo)
        .with_admin_update(&args.admin_token)
        .with_admin_account(&args.admin_email)
        .with_app_dir(&args.app_dir);
    let updates = match (args.admin_token.trim().is_empty(), state.admin_email().is_empty()) {
        (true, true) => "Settings admin update is off (set KEYSTONE_ADMIN_EMAIL or KEYSTONE_ADMIN_TOKEN in .env)".to_string(),
        (true, false) if state.admin_account_ready() => format!("Settings admin update is on (admin account {})", state.admin_email()),
        (true, false) => format!("Settings admin update is on for admin account {} once it is registered and the server restarts", state.admin_email()),
        (false, true) => "Settings admin update is on (admin token)".to_string(),
        (false, false) if state.admin_account_ready() => format!("Settings admin update is on (admin account {} and admin token)", state.admin_email()),
        (false, false) => format!("Settings admin update is on (admin token; admin account {} is not registered yet)", state.admin_email()),
    };
    let app = build_router(state.clone());
    // Background email worker: daily reminders, streak emails and release announcements.
    keystone_server::email_api::spawn_email_worker(state.clone());
    // Opt-in auto-update worker: updates the server by itself after a new release is pushed.
    keystone_server::spawn_auto_update_worker(state);
    let addr = format!("{}:{}", args.host, args.port);
    let listener = tokio::net::TcpListener::bind(&addr).await.map_err(|e| format!("Could not bind {addr}: {e}"))?;
    // PID file so scripts/update.sh can find and restart this server automatically.
    let pid_path = args.data_dir.join("keystone.pid");
    let _ = std::fs::create_dir_all(&args.data_dir);
    let _ = std::fs::write(&pid_path, std::process::id().to_string());
    println!("Keystone v{}", keystone_core::VERSION);
    println!("  App + API : http://localhost:{}", args.port);
    println!("  Web dir   : {}", args.web_dir.display());
    println!("  Data dir  : {} (database: keystone.db, backups: backups/)", args.data_dir.display());
    println!("  Downloads : {}", args.downloads_dir.display());
    println!("  Updates   : {updates}");
    println!("  Releases  : {}", if args.github_repo.trim().is_empty() { "local files only".to_string() } else { format!("https://github.com/{}/releases", args.github_repo.trim()) });
    println!(
        "  AI        : {} ({}, model {}, key {})",
        if args.ai_config.is_file() { args.ai_config.display().to_string() } else { "environment / .env".into() },
        ai.provider_label(),
        ai.model,
        if ai.configured() { "configured" } else { "not set" }
    );
    axum::serve(listener, app).with_graceful_shutdown(shutdown_signal()).await.map_err(|e| format!("Server error: {e}"))?;
    let _ = std::fs::remove_file(&pid_path);
    Ok(())
}

#[tokio::main]
async fn main() -> Result<(), String> {
    load_dotenv();
    tracing_subscriber::fmt()
        .with_env_filter(EnvFilter::try_from_default_env().unwrap_or_else(|_| "keystone_server=info,tower_http=warn".into()))
        .with_target(false)
        .init();
    let cli = Cli::parse();
    match cli.command.unwrap_or(Commands::Serve(ServeArgs {
        port: env_or("KEYSTONE_PORT", "3000").parse().unwrap_or(3000),
        host: env_or("KEYSTONE_HOST", "0.0.0.0"),
        data_dir: PathBuf::from(env_or("KEYSTONE_DATA_DIR", ".keystone-data")),
        web_dir: PathBuf::from(env_or("KEYSTONE_WEB_DIR", "web/dist")),
        downloads_dir: PathBuf::from(env_or("KEYSTONE_DOWNLOADS_DIR", "downloads")),
        github_repo: env_or("KEYSTONE_GITHUB_REPO", "victorfaiers/keystone"),
        ai_config: PathBuf::from(env_or("KEYSTONE_AI_CONFIG", "ai.config.json")),
        admin_token: env_or("KEYSTONE_ADMIN_TOKEN", ""),
        admin_email: std::env::var("KEYSTONE_ADMIN_EMAIL").unwrap_or_else(|_| "faiersvictor@gmail.com".to_string()),
        app_dir: PathBuf::from(env_or("KEYSTONE_APP_DIR", ".")),
    })) {
        Commands::Serve(args) => run_serve(args).await,
        Commands::VaultSync(args) => run_vault_sync(args).await,
        Commands::Bundle(args) => run_bundle(args),
        Commands::Backup(args) => run_backup(args),
        Commands::Restore(args) => run_restore(args),
        Commands::SetPassword(args) => run_set_password(args),
    }
}
