//! Embedded SQLite database for Keystone: accounts, sessions and synced workspaces.
//!
//! Everything lives in one `keystone.db` file inside the data directory, so the
//! website, web server and database all start with one command and need no
//! separate database service.

use keystone_core::sync::workspace_id as derive_workspace_id;
use rusqlite::{params, Connection, OptionalExtension};
use serde::Serialize;
use sha2::{Digest, Sha256};
use std::collections::HashMap;
use std::path::Path;
use std::sync::Mutex;
use std::time::{SystemTime, UNIX_EPOCH};

// Sessions last a year so a student who studies offline for months stays signed in.
const SESSION_DAYS: i64 = 365;

/// Days a deleted account can be restored by signing in again (or from the admin panel).
pub const DELETE_GRACE_DAYS: i64 = 3;
const DELETE_GRACE_MS: i64 = DELETE_GRACE_DAYS * 24 * 60 * 60 * 1000;
/// Permissions that can be given to an admin account. The owner always has all of them.
pub const ADMIN_PERMISSIONS: [&str; 6] = ["backups", "accounts", "health", "ai", "server", "feedback"];

fn now_ms() -> u64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_millis() as u64).unwrap_or(0)
}

fn hex(bytes: &[u8]) -> String {
    let mut out = String::with_capacity(bytes.len() * 2);
    for b in bytes {
        out.push_str(&format!("{b:02x}"));
    }
    out
}

fn random_bytes(len: usize) -> Vec<u8> {
    let mut out = Vec::with_capacity(len);
    while out.len() < len {
        out.extend_from_slice(uuid::Uuid::new_v4().as_bytes());
    }
    out.truncate(len);
    out
}

/// Friendlier 80-bit sync code: XXXX-XXXX-XXXX-XXXX, no ambiguous characters.
fn generate_sync_code() -> String {
    const ALPHABET: &[u8] = b"ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let bytes = random_bytes(16);
    let chars: Vec<char> = bytes.iter().map(|b| ALPHABET[(*b as usize) % ALPHABET.len()] as char).collect();
    chars.chunks(4).map(|c| c.iter().collect::<String>()).collect::<Vec<_>>().join("-")
}

/// Public friend code: XXXX-XXXX, no ambiguous characters. Shown in the profile to share.
fn generate_friend_code() -> String {
    const ALPHABET: &[u8] = b"ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let bytes = random_bytes(8);
    let chars: Vec<char> = bytes.iter().map(|b| ALPHABET[(*b as usize) % ALPHABET.len()] as char).collect();
    format!("{}-{}", chars[..4].iter().collect::<String>(), chars[4..].iter().collect::<String>())
}

// ----------------------------- password hashing -----------------------------

fn hmac_sha256(key: &[u8], data: &[u8]) -> [u8; 32] {
    const BLOCK: usize = 64;
    let mut k = [0u8; BLOCK];
    if key.len() > BLOCK {
        let hashed = Sha256::digest(key);
        k[..32].copy_from_slice(&hashed);
    } else {
        k[..key.len()].copy_from_slice(key);
    }
    let mut inner_pad = [0u8; BLOCK];
    let mut outer_pad = [0u8; BLOCK];
    for i in 0..BLOCK {
        inner_pad[i] = k[i] ^ 0x36;
        outer_pad[i] = k[i] ^ 0x5c;
    }
    let mut inner = Sha256::new();
    inner.update(inner_pad);
    inner.update(data);
    let inner_hash = inner.finalize();
    let mut outer = Sha256::new();
    outer.update(outer_pad);
    outer.update(inner_hash);
    let digest = outer.finalize();
    let mut out = [0u8; 32];
    out.copy_from_slice(&digest);
    out
}

fn pbkdf2_iterations() -> u32 {
    // Unoptimised debug builds are much slower, so tests use fewer rounds.
    if cfg!(debug_assertions) {
        4_000
    } else {
        210_000
    }
}

fn pbkdf2_sha256(password: &[u8], salt: &[u8]) -> [u8; 32] {
    let mut first = salt.to_vec();
    first.extend_from_slice(&1u32.to_be_bytes());
    let mut u = hmac_sha256(password, &first);
    let mut out = u;
    for _ in 1..pbkdf2_iterations() {
        u = hmac_sha256(password, &u);
        for (o, x) in out.iter_mut().zip(u.iter()) {
            *o ^= *x;
        }
    }
    out
}

fn hash_token(token: &str) -> String {
    hex(&Sha256::digest(token.as_bytes()))
}

/// Verify a password against a stored hash in constant time.
fn verify_password(password: &str, salt_hex: &str, expected_hex: &str) -> bool {
    let Ok(salt) = decode_hex(salt_hex) else { return false };
    let computed = hex(&pbkdf2_sha256(password.as_bytes(), &salt));
    let a = computed.as_bytes();
    let b = expected_hex.as_bytes();
    if a.len() != b.len() {
        return false;
    }
    let mut diff = 0u8;
    for (x, y) in a.iter().zip(b.iter()) {
        diff |= x ^ y;
    }
    diff == 0
}

fn decode_hex(input: &str) -> Result<Vec<u8>, String> {
    if input.len() % 2 != 0 {
        return Err("Odd hex length".into());
    }
    (0..input.len())
        .step_by(2)
        .map(|i| u8::from_str_radix(&input[i..i + 2], 16).map_err(|e| e.to_string()))
        .collect()
}

// ----------------------------- public types -----------------------------

#[derive(Debug, Clone)]
pub struct Account {
    pub id: String,
    pub name: String,
    pub email: String,
    /// Login handle shown in the app and admin panel. The owner account uses "Victor".
    pub username: String,
    /// The sync code for this account's workspace. Devices enter the same code in Sync & devices.
    pub code: String,
    /// Hashed workspace id derived from `code`.
    pub workspace: String,
    /// When false the account opted out of server storage: no study data is kept on the server.
    pub cloud_sync: bool,
    /// Account creation time (ms since the Unix epoch).
    pub created_at: i64,
    /// "free" (the default), "pro", "vip", "admin" or "owner".
    pub role: String,
    /// Free-form labels set by an admin (for example "Year 11", "Beta tester").
    pub tags: Vec<String>,
    /// Admin-panel permissions: see `ADMIN_PERMISSIONS`, or `*` for everything.
    pub permissions: Vec<String>,
    /// Set when the account was deleted. It can be restored for `DELETE_GRACE_DAYS` days.
    pub deleted_at: Option<i64>,
    /// True only on the login reply that just restored a deleted account.
    pub restored_from_delete: bool,
}

/// Email choices for one account. Every type starts off: nothing is sent until the student turns it on.
#[derive(Debug, Clone, Copy, Default, Serialize, PartialEq)]
pub struct EmailPrefs {
    /// New features and improvements (from GitHub releases).
    pub updates: bool,
    /// A daily revision reminder at `reminder_hour` (UTC, 0-23).
    pub reminders: bool,
    /// New messages and friend requests.
    pub social: bool,
    /// Friend streak and personal streak updates.
    pub streaks: bool,
    /// News and offers.
    pub news: bool,
    pub reminder_hour: i64,
}

/// One row of the outgoing email log shown to admins.
#[derive(Debug, Clone, Serialize)]
pub struct OutboxMail {
    pub id: String,
    pub to: String,
    pub kind: String,
    pub subject: String,
    pub status: String,
    pub error: String,
    pub created_at: i64,
    pub sent_at: Option<i64>,
}

/// One trusted device for two-factor sign-in. `id` is the hashed device token (safe to show).
#[derive(Debug, Clone, Serialize)]
pub struct TrustedDevice {
    pub id: String,
    pub ip: String,
    pub user_agent: String,
    pub created_at: i64,
    pub last_seen_at: i64,
}

/// Extra profile information kept apart from the login row: public friend code, picture,
/// bio, self-chosen tags, achievements, privacy toggles and this week's shared study time.
#[derive(Debug, Clone, Serialize)]
pub struct Profile {
    pub user_id: String,
    /// Short public code friends can type to add this account (never the secret sync code).
    pub friend_code: String,
    pub bio: String,
    /// Small square picture as a data URL (empty = initials).
    pub avatar: String,
    /// Self-chosen tags from the curated list in the app.
    pub profile_tags: Vec<String>,
    /// Unlocked achievement ids.
    pub badges: Vec<String>,
    pub show_badges: bool,
    pub share_study_time: bool,
    pub allow_friends: bool,
    /// When true, only accepted friends can see the photo, bio, badges and focus time.
    pub private_profile: bool,
    /// ISO week key (YYYY-Www) and focus minutes for that week.
    pub study_week: String,
    pub study_minutes: i64,
}

/// One focus session recorded on a device and merged here. The id is made by the device, so
/// the same session uploaded twice (or from two devices with the same synced log) counts once.
pub struct StudySessionInput {
    pub id: String,
    pub at: i64,
    pub minutes: i64,
    pub subject_id: String,
    pub label: String,
}

/// Study totals worked out from the merged focus sessions.
#[derive(Debug, Clone, Copy, Default, Serialize)]
pub struct StudyStats {
    pub week_minutes: i64,
    pub today_minutes: i64,
    pub streak_days: i64,
    pub best_streak: i64,
    pub total_minutes: i64,
    pub total_sessions: i64,
}

/// One safety report sent by a student.
#[derive(Debug, Clone, Serialize)]
pub struct ReportRow {
    pub id: String,
    pub reporter: String,
    pub reporter_name: String,
    pub reporter_username: String,
    pub target: String,
    pub target_name: String,
    pub target_username: String,
    pub reason: String,
    pub note: String,
    pub status: String,
    pub created_at: i64,
}

/// One direct message between two friends.
#[derive(Debug, Clone)]
pub struct MessageRow {
    pub id: String,
    pub sender: String,
    pub recipient: String,
    pub body: String,
    pub created_at: i64,
    pub read_at: Option<i64>,
}

/// Latest message and unread count for one conversation, from one account's point of view.
#[derive(Debug, Clone, Default)]
pub struct ConversationSummary {
    pub last_body: String,
    pub last_at: i64,
    pub last_from_me: bool,
    pub unread: i64,
    pub total: i64,
}

/// One row of the friendships table (pending or accepted).
#[derive(Debug, Clone)]
pub struct FriendshipRow {
    pub id: String,
    pub requester: String,
    pub addressee: String,
    pub status: String,
    pub created_at: i64,
    pub accepted_at: Option<i64>,
}

fn parse_list(raw: &str) -> Vec<String> {
    serde_json::from_str::<Vec<String>>(raw).unwrap_or_else(|_| {
        raw.split(',').map(|s| s.trim().to_string()).filter(|s| !s.is_empty()).collect()
    })
}

fn list_json(list: &[String]) -> String {
    serde_json::to_string(list).unwrap_or_else(|_| "[]".into())
}

fn clean_tags(list: &[String]) -> Vec<String> {
    let mut out: Vec<String> = Vec::new();
    for raw in list {
        let tag: String = raw.trim().chars().take(24).collect();
        if tag.is_empty() || out.iter().any(|t| t.eq_ignore_ascii_case(&tag)) {
            continue;
        }
        out.push(tag);
        if out.len() >= 10 {
            break;
        }
    }
    out
}

fn clean_permissions(list: &[String]) -> Vec<String> {
    let mut out: Vec<String> = Vec::new();
    for raw in list {
        let p = raw.trim().to_lowercase();
        if (p == "*" || ADMIN_PERMISSIONS.contains(&p.as_str())) && !out.contains(&p) {
            out.push(p);
        }
    }
    out
}

fn normalize_role(raw: &str) -> String {
    match raw.trim().to_lowercase().as_str() {
        "admin" => "admin".into(),
        "owner" => "owner".into(),
        "vip" => "vip".into(),
        "pro" => "pro".into(),
        _ => "free".into(),
    }
}

/// Create an empty profile row for an account when it does not have one yet.
fn ensure_profile_row(conn: &Connection, user_id: &str) -> Result<(), AuthError> {
    let exists: Option<String> = conn
        .query_row("SELECT user_id FROM profiles WHERE user_id = ?1", params![user_id], |r| r.get(0))
        .optional()
        .map_err(|e| AuthError::Internal(format!("Could not read the profile: {e}")))?;
    if exists.is_some() {
        return Ok(());
    }
    let now = now_ms() as i64;
    for _ in 0..8 {
        let code = generate_friend_code();
        match conn.execute(
            "INSERT OR IGNORE INTO profiles (user_id, friend_code, updated_at) VALUES (?1, ?2, ?3)",
            params![user_id, code, now],
        ) {
            Ok(_) => return Ok(()),
            Err(e) => {
                // Extremely rare: friend code clash. Try another code.
                if e.to_string().contains("UNIQUE") {
                    continue;
                }
                return Err(AuthError::Internal(format!("Could not create the profile: {e}")));
            }
        }
    }
    Err(AuthError::Internal("Could not create a unique friend code.".into()))
}

fn profile_from_row(r: &rusqlite::Row<'_>) -> rusqlite::Result<Profile> {
    Ok(Profile {
        user_id: r.get(0)?,
        friend_code: r.get(1)?,
        bio: r.get(2)?,
        avatar: r.get(3)?,
        profile_tags: parse_list(&r.get::<_, String>(4)?),
        badges: parse_list(&r.get::<_, String>(5)?),
        show_badges: r.get::<_, i64>(6)? != 0,
        share_study_time: r.get::<_, i64>(7)? != 0,
        allow_friends: r.get::<_, i64>(8)? != 0,
        study_week: r.get(9)?,
        study_minutes: r.get(10)?,
        private_profile: r.get::<_, i64>(11)? != 0,
    })
}

fn clean_username_part(raw: &str) -> String {
    let mut out = String::new();
    let mut sep = false;
    for ch in raw.trim().chars() {
        let c = ch.to_ascii_lowercase();
        if c.is_ascii_alphanumeric() || matches!(c, '_' | '.' | '-') {
            out.push(c);
            sep = false;
        } else if !out.is_empty() && !sep {
            out.push('_');
            sep = true;
        }
    }
    let kept: String = out.chars().take(24).collect();
    kept.trim_matches(|c| matches!(c, '_' | '.' | '-')).to_string()
}

fn default_username(name: &str, email: &str) -> String {
    // Generated usernames must pass the same 3-24 safe-character rule as chosen ones,
    // or the account owner cannot save a display name or bio.
    let from_name = clean_username_part(name);
    let mut base = if from_name.chars().count() >= 3 { from_name } else { clean_username_part(&email_local(email)) };
    if base.chars().count() < 3 {
        base = "student".to_string();
    }
    base
}

#[allow(clippy::too_many_arguments)]
fn account_from_row(
    id: String,
    name: String,
    email: String,
    username: String,
    code: String,
    workspace: String,
    cloud_sync: i64,
    created_at: i64,
    role: String,
    tags: String,
    permissions: String,
    deleted_at: Option<i64>,
) -> Account {
    let workspace = if workspace.trim().is_empty() { derive_workspace_id(&code) } else { workspace };
    let username = if username.trim().is_empty() { default_username(&name, &email) } else { username };
    Account {
        id,
        name,
        email,
        username,
        code,
        workspace,
        cloud_sync: cloud_sync != 0,
        created_at,
        role: normalize_role(&role),
        tags: parse_list(&tags),
        permissions: clean_permissions(&parse_list(&permissions)),
        deleted_at,
        restored_from_delete: false,
    }
}

/// One piece of user feedback shown in the admin panel.
#[derive(Debug, Clone, Serialize)]
pub struct Feedback {
    pub id: String,
    pub user_id: String,
    pub name: String,
    pub email: String,
    pub kind: String,
    pub message: String,
    pub page: String,
    pub status: String,
    pub created_at: i64,
}

fn validate_email(email: &str) -> Result<String, AuthError> {
    let email = email.trim().to_lowercase();
    if email.is_empty() || email.len() > 200 || !email.contains('@') {
        return Err(AuthError::BadRequest("Enter a valid email address.".into()));
    }
    let Some((local, domain)) = email.split_once('@') else {
        return Err(AuthError::BadRequest("Enter a valid email address.".into()));
    };
    let email_ok = !local.is_empty()
        && !domain.is_empty()
        && !domain.starts_with('.')
        && !domain.ends_with('.')
        && !email.contains(char::is_whitespace)
        && email.is_ascii();
    if !email_ok {
        return Err(AuthError::BadRequest("Enter a valid email address.".into()));
    }
    Ok(email)
}

#[derive(Debug, Clone)]
pub enum AuthError {
    /// 400: the request was malformed (bad email, short password, etc).
    BadRequest(String),
    /// 409: an account with that email already exists.
    Conflict(String),
    /// 401: wrong email or password, or an expired session.
    Unauthorized(String),
    /// 500: unexpected storage failure.
    Internal(String),
}

impl AuthError {
    pub fn status(&self) -> u16 {
        match self {
            AuthError::BadRequest(_) => 400,
            AuthError::Conflict(_) => 409,
            AuthError::Unauthorized(_) => 401,
            AuthError::Internal(_) => 500,
        }
    }
    pub fn code(&self) -> &'static str {
        match self {
            AuthError::BadRequest(_) => "invalid_request",
            AuthError::Conflict(_) => "email_taken",
            AuthError::Unauthorized(_) => "unauthorized",
            AuthError::Internal(_) => "server_error",
        }
    }
    pub fn message(&self) -> &str {
        match self {
            AuthError::BadRequest(m) | AuthError::Conflict(m) | AuthError::Unauthorized(m) | AuthError::Internal(m) => m,
        }
    }
}

// ----------------------------- database -----------------------------

pub struct Db {
    conn: Mutex<Connection>,
}

impl Db {
    /// Open (or create) the database file and its tables.
    pub fn open(path: &Path) -> Result<Self, String> {
        if let Some(parent) = path.parent() {
            std::fs::create_dir_all(parent).map_err(|e| format!("Could not create the data directory: {e}"))?;
        }
        let conn = Connection::open(path).map_err(|e| format!("Could not open the database: {e}"))?;
        // Wait a little when the running server holds a write lock (for example `set-password`).
        let _ = conn.busy_timeout(std::time::Duration::from_secs(5));
        conn.execute_batch(
            "PRAGMA journal_mode = WAL;
             PRAGMA synchronous = NORMAL;
             PRAGMA foreign_keys = ON;
             PRAGMA temp_store = MEMORY;
             PRAGMA cache_size = -16000;
             CREATE TABLE IF NOT EXISTS users (
               id TEXT PRIMARY KEY,
               name TEXT NOT NULL,
               email TEXT NOT NULL UNIQUE,
               pass_hash TEXT NOT NULL,
               salt TEXT NOT NULL,
               code TEXT NOT NULL UNIQUE,
               created_at INTEGER NOT NULL,
               workspace TEXT NOT NULL DEFAULT '',
               cloud_sync INTEGER NOT NULL DEFAULT 1
             );
             CREATE TABLE IF NOT EXISTS sessions (
               token_hash TEXT PRIMARY KEY,
               user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
               expires_at INTEGER NOT NULL,
               created_at INTEGER NOT NULL
             );
             CREATE TABLE IF NOT EXISTS workspaces (
               id TEXT PRIMARY KEY,
               log TEXT NOT NULL,
               updated_at INTEGER NOT NULL
             );
             CREATE TABLE IF NOT EXISTS profiles (
               user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
               friend_code TEXT NOT NULL UNIQUE,
               bio TEXT NOT NULL DEFAULT '',
               avatar TEXT NOT NULL DEFAULT '',
               profile_tags TEXT NOT NULL DEFAULT '[]',
               badges TEXT NOT NULL DEFAULT '[]',
               show_badges INTEGER NOT NULL DEFAULT 1,
               share_study_time INTEGER NOT NULL DEFAULT 1,
               allow_friends INTEGER NOT NULL DEFAULT 1,
               study_week TEXT NOT NULL DEFAULT '',
               study_minutes INTEGER NOT NULL DEFAULT 0,
               updated_at INTEGER NOT NULL DEFAULT 0
             );
             CREATE TABLE IF NOT EXISTS study_sessions (
               user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
               id TEXT NOT NULL,
               at INTEGER NOT NULL,
               minutes INTEGER NOT NULL,
               subject_id TEXT NOT NULL DEFAULT '',
               label TEXT NOT NULL DEFAULT '',
               created_at INTEGER NOT NULL,
               PRIMARY KEY (user_id, id)
             );
             CREATE INDEX IF NOT EXISTS idx_study_sessions_user_at ON study_sessions(user_id, at);
             CREATE TABLE IF NOT EXISTS blocks (
               blocker TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
               blocked TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
               created_at INTEGER NOT NULL,
               PRIMARY KEY (blocker, blocked)
             );
             CREATE TABLE IF NOT EXISTS reports (
               id TEXT PRIMARY KEY,
               reporter TEXT NOT NULL,
               target TEXT NOT NULL,
               reason TEXT NOT NULL,
               note TEXT NOT NULL DEFAULT '',
               status TEXT NOT NULL DEFAULT 'open',
               created_at INTEGER NOT NULL
             );
             CREATE TABLE IF NOT EXISTS friendships (
               id TEXT PRIMARY KEY,
               requester TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
               addressee TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
               status TEXT NOT NULL DEFAULT 'pending',
               created_at INTEGER NOT NULL,
               accepted_at INTEGER,
               UNIQUE(requester, addressee)
             );
             CREATE TABLE IF NOT EXISTS feedback (
               id TEXT PRIMARY KEY,
               user_id TEXT NOT NULL DEFAULT '',
               name TEXT NOT NULL DEFAULT '',
               email TEXT NOT NULL DEFAULT '',
               kind TEXT NOT NULL DEFAULT 'idea',
               message TEXT NOT NULL,
               page TEXT NOT NULL DEFAULT '',
               status TEXT NOT NULL DEFAULT 'open',
               created_at INTEGER NOT NULL
             );
             CREATE TABLE IF NOT EXISTS statuses (
               user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
               text TEXT NOT NULL,
               updated_at INTEGER NOT NULL
             );
             CREATE TABLE IF NOT EXISTS messages (
               id TEXT PRIMARY KEY,
               sender TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
               recipient TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
               body TEXT NOT NULL,
               created_at INTEGER NOT NULL,
               read_at INTEGER
             );
             CREATE INDEX IF NOT EXISTS idx_messages_pair ON messages(sender, recipient, created_at);
             CREATE TABLE IF NOT EXISTS server_settings (
               key TEXT PRIMARY KEY,
               value TEXT NOT NULL,
               updated_at INTEGER NOT NULL
             );
             CREATE TABLE IF NOT EXISTS email_outbox (
               id TEXT PRIMARY KEY,
               user_id TEXT NOT NULL DEFAULT '',
               to_email TEXT NOT NULL,
               kind TEXT NOT NULL DEFAULT 'other',
               subject TEXT NOT NULL,
               html TEXT NOT NULL,
               text TEXT NOT NULL,
               status TEXT NOT NULL DEFAULT 'queued',
               error TEXT NOT NULL DEFAULT '',
               created_at INTEGER NOT NULL,
               sent_at INTEGER
             );
             CREATE INDEX IF NOT EXISTS idx_email_outbox_created ON email_outbox(created_at);
             CREATE TABLE IF NOT EXISTS login_challenges (
               id TEXT PRIMARY KEY,
               user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
               code_hash TEXT NOT NULL,
               ip TEXT NOT NULL DEFAULT '',
               user_agent TEXT NOT NULL DEFAULT '',
               expires_at INTEGER NOT NULL,
               attempts INTEGER NOT NULL DEFAULT 0,
               created_at INTEGER NOT NULL
             );
             CREATE TABLE IF NOT EXISTS trusted_devices (
               token_hash TEXT PRIMARY KEY,
               user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
               ip TEXT NOT NULL DEFAULT '',
               user_agent TEXT NOT NULL DEFAULT '',
               created_at INTEGER NOT NULL,
               last_seen_at INTEGER NOT NULL,
               expires_at INTEGER NOT NULL
             );
             CREATE TABLE IF NOT EXISTS password_resets (
               token_hash TEXT PRIMARY KEY,
               user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
               expires_at INTEGER NOT NULL,
               used_at INTEGER,
               created_at INTEGER NOT NULL
             );",
        )
        .map_err(|e| format!("Could not prepare the database: {e}"))?;
        // Older databases were created before accounts had cloud-sync settings.
        ensure_column(&conn, "users", "workspace", "TEXT NOT NULL DEFAULT ''")?;
        ensure_column(&conn, "users", "cloud_sync", "INTEGER NOT NULL DEFAULT 1")?;
        ensure_column(&conn, "users", "username", "TEXT NOT NULL DEFAULT ''")?;
        ensure_column(&conn, "users", "role", "TEXT NOT NULL DEFAULT 'user'")?;
        ensure_column(&conn, "users", "tags", "TEXT NOT NULL DEFAULT '[]'")?;
        ensure_column(&conn, "users", "permissions", "TEXT NOT NULL DEFAULT '[]'")?;
        ensure_column(&conn, "users", "deleted_at", "INTEGER")?;
        ensure_column(&conn, "users", "deleted_by", "TEXT NOT NULL DEFAULT ''")?;
        ensure_column(&conn, "users", "two_factor", "INTEGER NOT NULL DEFAULT 0")?;
        ensure_column(&conn, "users", "email_updates", "INTEGER NOT NULL DEFAULT 0")?;
        ensure_column(&conn, "users", "email_reminders", "INTEGER NOT NULL DEFAULT 0")?;
        ensure_column(&conn, "users", "email_social", "INTEGER NOT NULL DEFAULT 0")?;
        ensure_column(&conn, "users", "email_streaks", "INTEGER NOT NULL DEFAULT 0")?;
        ensure_column(&conn, "users", "email_news", "INTEGER NOT NULL DEFAULT 0")?;
        ensure_column(&conn, "users", "reminder_hour", "INTEGER NOT NULL DEFAULT 17")?;
        ensure_column(&conn, "users", "streak_notified", "INTEGER NOT NULL DEFAULT 0")?;
        ensure_column(&conn, "users", "release_notified", "TEXT NOT NULL DEFAULT ''")?;
        ensure_column(&conn, "profiles", "private_profile", "INTEGER NOT NULL DEFAULT 0")?;
        // Older accounts get a username from their name.
        let unnamed: Vec<(String, String, String)> = {
            let mut stmt = conn
                .prepare("SELECT id, name, email FROM users WHERE username IS NULL OR username = ''")
                .map_err(|e| format!("Could not read accounts: {e}"))?;
            let rows = stmt
                .query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?, r.get::<_, String>(2)?)))
                .map_err(|e| format!("Could not read accounts: {e}"))?;
            rows.filter_map(|r| r.ok()).collect()
        };
        for (id, name, email) in unnamed {
            let username = default_username(&name, &email);
            let _ = conn.execute("UPDATE users SET username = ?1 WHERE id = ?2", params![username, id]);
        }
        let missing: Vec<(String, String)> = {
            let mut stmt = conn
                .prepare("SELECT id, code FROM users WHERE workspace IS NULL OR workspace = ''")
                .map_err(|e| format!("Could not read accounts: {e}"))?;
            let rows = stmt
                .query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?)))
                .map_err(|e| format!("Could not read accounts: {e}"))?;
            rows.filter_map(|r| r.ok()).collect()
        };
        for (id, code) in missing {
            let workspace = derive_workspace_id(&code);
            let _ = conn.execute("UPDATE users SET workspace = ?1 WHERE id = ?2", params![workspace, id]);
        }
        // Older accounts were "user"; the Free Plan is the same thing with a clearer name.
        let _ = conn.execute("UPDATE users SET role = 'free' WHERE role IS NULL OR role = '' OR role = 'user'", []);
        // Every account gets a profile row (friend code, privacy toggles) the first time it is seen.
        let ids: Vec<String> = {
            let mut stmt = conn
                .prepare("SELECT id FROM users")
                .map_err(|e| format!("Could not read accounts: {e}"))?;
            let rows = stmt
                .query_map([], |r| r.get::<_, String>(0))
                .map_err(|e| format!("Could not read accounts: {e}"))?;
            rows.filter_map(|r| r.ok()).collect()
        };
        for id in ids {
            let _ = ensure_profile_row(&conn, &id);
        }
        Ok(Self { conn: Mutex::new(conn) })
    }

    fn lock(&self) -> Result<std::sync::MutexGuard<'_, Connection>, AuthError> {
        self.conn.lock().map_err(|_| AuthError::Internal("The database is busy. Try again.".into()))
    }

    fn insert_account(&self, name: &str, email: &str, password: &str, role: &str, permissions: &[String]) -> Result<Account, AuthError> {
        let name: String = name.trim().chars().take(60).collect();
        let email = validate_email(email)?;
        validate_password(password)?;
        let conn = self.lock()?;
        let exists: Option<String> = conn
            .query_row("SELECT id FROM users WHERE email = ?1", params![email], |r| r.get(0))
            .optional()
            .map_err(|e| AuthError::Internal(format!("Could not check the account: {e}")))?;
        if exists.is_some() {
            return Err(AuthError::Conflict("An account with that email already exists. Sign in instead.".into()));
        }
        let salt = hex(&random_bytes(16));
        let pass_hash = hex(&pbkdf2_sha256(password.as_bytes(), &decode_hex(&salt).unwrap_or_default()));
        let id = format!("user-{}", hex(&random_bytes(10)));
        let code = generate_sync_code();
        let workspace = derive_workspace_id(&code);
        let created = now_ms() as i64;
        let display_name = if name.is_empty() { email_local(&email) } else { name.clone() };
        let username = default_username(&name, &email);
        let perms = if role == "admin" {
            if permissions.is_empty() { ADMIN_PERMISSIONS.iter().map(|p| p.to_string()).collect() } else { clean_permissions(permissions) }
        } else {
            Vec::new()
        };
        conn.execute(
            "INSERT INTO users (id, name, email, pass_hash, salt, code, created_at, workspace, cloud_sync, username, role, tags, permissions) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, 1, ?9, ?10, '[]', ?11)",
            params![id, display_name, email, pass_hash, salt, code, created, workspace, username, role, list_json(&perms)],
        )
        .map_err(|e| AuthError::Internal(format!("Could not create the account: {e}")))?;
        ensure_profile_row(&conn, &id)?;
        Ok(Account {
            id,
            name: name_or_default(name, &email),
            email,
            username,
            code,
            workspace,
            cloud_sync: true,
            created_at: created,
            role: normalize_role(role),
            tags: Vec::new(),
            permissions: perms,
            deleted_at: None,
            restored_from_delete: false,
        })
    }

    pub fn register(&self, name: &str, email: &str, password: &str) -> Result<Account, AuthError> {
        self.insert_account(name, email, password, "user", &[])
    }

    /// Create an admin account from the admin panel. Admins can use the admin tools they are given.
    pub fn create_admin_account(&self, name: &str, email: &str, password: &str, permissions: &[String]) -> Result<Account, AuthError> {
        self.insert_account(name, email, password, "admin", permissions)
    }

    pub fn login(&self, email: &str, password: &str) -> Result<Account, AuthError> {
        let email = email.trim().to_lowercase();
        if email.is_empty() || password.is_empty() {
            return Err(AuthError::BadRequest("Enter your email and password.".into()));
        }
        let conn = self.lock()?;
        let found = conn
            .query_row(
                "SELECT id, name, email, username, pass_hash, salt, code, workspace, cloud_sync, created_at, role, tags, permissions, deleted_at, deleted_by FROM users WHERE email = ?1",
                params![email],
                |r| {
                    Ok((
                        r.get::<_, String>(0)?, r.get::<_, String>(1)?, r.get::<_, String>(2)?, r.get::<_, String>(3)?,
                        r.get::<_, String>(4)?, r.get::<_, String>(5)?, r.get::<_, String>(6)?, r.get::<_, String>(7)?,
                        r.get::<_, i64>(8)?, r.get::<_, i64>(9)?, r.get::<_, String>(10)?, r.get::<_, String>(11)?,
                        r.get::<_, String>(12)?, r.get::<_, Option<i64>>(13)?, r.get::<_, String>(14)?,
                    ))
                },
            )
            .optional()
            .map_err(|e| AuthError::Internal(format!("Could not read the account: {e}")))?;
        let Some((id, name, email, username, pass_hash, salt, code, workspace, cloud_sync, created_at, role, tags, permissions, deleted_at, deleted_by)) = found else {
            return Err(AuthError::Unauthorized("That email and password do not match an account.".into()));
        };
        if !verify_password(password, &salt, &pass_hash) {
            return Err(AuthError::Unauthorized("That email and password do not match an account.".into()));
        }
        let mut restored = false;
        let deleted_at = if let Some(at) = deleted_at {
            // An account deleted by an admin only comes back from the admin panel.
            if deleted_by == "admin" {
                return Err(AuthError::Unauthorized("This account was deleted by an administrator. Contact an administrator to restore it.".into()));
            }
            let now = now_ms() as i64;
            if now - at <= DELETE_GRACE_MS {
                // Signing in during the 3-day window brings the account and its work back.
                conn.execute("UPDATE users SET deleted_at = NULL WHERE id = ?1", params![id])
                    .map_err(|e| AuthError::Internal(format!("Could not restore the account: {e}")))?;
                restored = true;
                None
            } else {
                // The restore window has passed: finish the deletion.
                let _ = conn.execute("DELETE FROM workspaces WHERE id = ?1", params![workspace]);
                let _ = conn.execute("DELETE FROM users WHERE id = ?1", params![id]);
                return Err(AuthError::Unauthorized("That account was deleted and its restore window has ended. Create a new account.".into()));
            }
        } else {
            None
        };
        let mut account = account_from_row(id, name, email, username, code, workspace, cloud_sync, created_at, role, tags, permissions, deleted_at);
        account.restored_from_delete = restored;
        Ok(account)
    }

    /// Set a new password for the account with this email. Closes all of its old sessions.
    pub fn set_password(&self, email: &str, password: &str) -> Result<Account, AuthError> {
        let email = email.trim().to_lowercase();
        if email.is_empty() {
            return Err(AuthError::BadRequest("Enter the account email address.".into()));
        }
        validate_password(password)?;
        let conn = self.lock()?;
        let row = conn
            .query_row(
                "SELECT id, name, email, username, code, workspace, cloud_sync, created_at, role, tags, permissions, deleted_at FROM users WHERE email = ?1",
                params![email],
                |r| {
                    Ok((
                        r.get::<_, String>(0)?, r.get::<_, String>(1)?, r.get::<_, String>(2)?, r.get::<_, String>(3)?,
                        r.get::<_, String>(4)?, r.get::<_, String>(5)?, r.get::<_, i64>(6)?, r.get::<_, i64>(7)?,
                        r.get::<_, String>(8)?, r.get::<_, String>(9)?, r.get::<_, String>(10)?, r.get::<_, Option<i64>>(11)?,
                    ))
                },
            )
            .optional()
            .map_err(|e| AuthError::Internal(format!("Could not read the account: {e}")))?;
        let Some((id, name, email, username, code, workspace, cloud_sync, created_at, role, tags, permissions, deleted_at)) = row else {
            return Err(AuthError::BadRequest(format!("No account uses the email {email}. Check the address and try again.")));
        };
        let salt = hex(&random_bytes(16));
        let pass_hash = hex(&pbkdf2_sha256(password.as_bytes(), &decode_hex(&salt).unwrap_or_default()));
        let tx = conn
            .unchecked_transaction()
            .map_err(|e| AuthError::Internal(format!("Could not start the change: {e}")))?;
        tx.execute("UPDATE users SET pass_hash = ?1, salt = ?2 WHERE id = ?3", params![pass_hash, salt, id])
            .map_err(|e| AuthError::Internal(format!("Could not save the new password: {e}")))?;
        tx.execute("DELETE FROM sessions WHERE user_id = ?1", params![id])
            .map_err(|e| AuthError::Internal(format!("Could not close the old sessions: {e}")))?;
        tx.commit().map_err(|e| AuthError::Internal(format!("Could not save the new password: {e}")))?;
        Ok(account_from_row(id, name, email, username, code, workspace, cloud_sync, created_at, role, tags, permissions, deleted_at))
    }

    /// True when `password` matches the stored password hash of this account.
    pub fn check_password(&self, user_id: &str, password: &str) -> Result<bool, AuthError> {
        let conn = self.lock()?;
        let row: Option<(String, String)> = conn
            .query_row("SELECT salt, pass_hash FROM users WHERE id = ?1", params![user_id], |r| Ok((r.get(0)?, r.get(1)?)))
            .optional()
            .map_err(|e| AuthError::Internal(format!("Could not read the account: {e}")))?;
        Ok(row.map(|(salt, hash)| verify_password(password, &salt, &hash)).unwrap_or(false))
    }

    /// Create a session for the account and return the raw token for the cookie.
    pub fn create_session(&self, user_id: &str) -> Result<String, AuthError> {
        let token = hex(&random_bytes(32));
        let now = now_ms() as i64;
        let expires = now + SESSION_DAYS * 24 * 60 * 60 * 1000;
        let conn = self.lock()?;
        conn.execute(
            "INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?1, ?2, ?3, ?4)",
            params![hash_token(&token), user_id, expires, now],
        )
        .map_err(|e| AuthError::Internal(format!("Could not start the session: {e}")))?;
        // Housekeeping: drop expired sessions now and then.
        let _ = conn.execute("DELETE FROM sessions WHERE expires_at < ?1", params![now]);
        Ok(token)
    }

    pub fn account_for_session(&self, token: &str) -> Result<Option<Account>, AuthError> {
        if token.trim().is_empty() {
            return Ok(None);
        }
        let conn = self.lock()?;
        let now = now_ms() as i64;
        let row = conn
            .query_row(
                "SELECT u.id, u.name, u.email, u.username, u.code, u.workspace, u.cloud_sync, u.created_at, u.role, u.tags, u.permissions, u.deleted_at, s.expires_at FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?1",
                params![hash_token(token)],
                |r| {
                    Ok((
                        account_from_row(
                            r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?, r.get(4)?, r.get(5)?, r.get(6)?, r.get(7)?, r.get(8)?, r.get(9)?, r.get(10)?, r.get(11)?,
                        ),
                        r.get::<_, i64>(12)?,
                    ))
                },
            )
            .optional()
            .map_err(|e| AuthError::Internal(format!("Could not read the session: {e}")))?;
        match row {
            Some((account, expires_at)) if expires_at > now && account.deleted_at.is_none() => Ok(Some(account)),
            Some(_) => {
                let _ = conn.execute("DELETE FROM sessions WHERE token_hash = ?1", params![hash_token(token)]);
                Ok(None)
            }
            None => Ok(None),
        }
    }

    pub fn account_by_id(&self, id: &str) -> Result<Option<Account>, AuthError> {
        let conn = self.lock()?;
        conn.query_row(
            "SELECT id, name, email, username, code, workspace, cloud_sync, created_at, role, tags, permissions, deleted_at FROM users WHERE id = ?1",
            params![id],
            |r| {
                Ok(account_from_row(
                    r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?, r.get(4)?, r.get(5)?, r.get(6)?, r.get(7)?, r.get(8)?, r.get(9)?, r.get(10)?, r.get(11)?,
                ))
            },
        )
        .optional()
        .map_err(|e| AuthError::Internal(format!("Could not read the account: {e}")))
    }

    /// Give the configured server admin account the owner role, the "Owner" tag, all permissions
    /// and the username "Victor" when it has none. Called when the server starts.
    pub fn ensure_owner(&self, email: &str, username_hint: &str) -> Result<bool, AuthError> {
        let email = email.trim().to_lowercase();
        let conn = self.lock()?;
        let row: Option<(String, String, String, String, String)> = conn
            .query_row("SELECT id, name, email, username, tags FROM users WHERE email = ?1", params![email], |r| {
                Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?, r.get(4)?))
            })
            .optional()
            .map_err(|e| AuthError::Internal(format!("Could not read the account: {e}")))?;
        let Some((id, name, email, username, tags_raw)) = row else { return Ok(false) };
        let mut tags = parse_list(&tags_raw);
        if !tags.iter().any(|t| t.eq_ignore_ascii_case("owner")) {
            tags.push("Owner".into());
        }
        // The owner gets the username "Victor" unless they already chose a custom one.
        let generated = default_username(&name, &email);
        let username = if username.trim().is_empty() || username == generated {
            username_hint.trim().chars().take(40).collect::<String>()
        } else {
            username
        };
        conn.execute(
            "UPDATE users SET role = 'owner', username = ?1, tags = ?2, permissions = ?3 WHERE id = ?4",
            params![username, list_json(&tags), list_json(&["*".to_string()]), id],
        )
        .map_err(|e| AuthError::Internal(format!("Could not update the owner account: {e}")))?;
        Ok(true)
    }

    /// Delete an account softly: it is hidden and signed out, and can be restored for 3 days.
    pub fn delete_account(&self, id: &str) -> Result<(), AuthError> {
        let conn = self.lock()?;
        let now = now_ms() as i64;
        let changed = conn
            .execute("UPDATE users SET deleted_at = ?1, deleted_by = 'self' WHERE id = ?2 AND deleted_at IS NULL", params![now, id])
            .map_err(|e| AuthError::Internal(format!("Could not delete the account: {e}")))?;
        if changed == 0 {
            return Err(AuthError::BadRequest("That account no longer exists.".into()));
        }
        conn.execute("DELETE FROM sessions WHERE user_id = ?1", params![id])
            .map_err(|e| AuthError::Internal(format!("Could not close the sessions: {e}")))?;
        Ok(())
    }

    /// Delete an account from the admin panel. Only an admin restore (or the 3-day purge) ends it;
    /// the owner of the account cannot bring it back by signing in.
    pub fn delete_account_by_admin(&self, id: &str) -> Result<(), AuthError> {
        let conn = self.lock()?;
        let now = now_ms() as i64;
        let changed = conn
            .execute("UPDATE users SET deleted_at = ?1, deleted_by = 'admin' WHERE id = ?2 AND deleted_at IS NULL", params![now, id])
            .map_err(|e| AuthError::Internal(format!("Could not delete the account: {e}")))?;
        if changed == 0 {
            return Err(AuthError::BadRequest("That account no longer exists.".into()));
        }
        conn.execute("DELETE FROM sessions WHERE user_id = ?1", params![id])
            .map_err(|e| AuthError::Internal(format!("Could not close the sessions: {e}")))?;
        Ok(())
    }

    /// Bring a deleted account back if it is still inside the 3-day restore window.
    pub fn restore_account(&self, id: &str) -> Result<Account, AuthError> {
        let conn = self.lock()?;
        let deleted: Option<i64> = conn
            .query_row("SELECT deleted_at FROM users WHERE id = ?1", params![id], |r| r.get(0))
            .optional()
            .map_err(|e| AuthError::Internal(format!("Could not read the account: {e}")))?;
        match deleted {
            None => return Err(AuthError::BadRequest("That account no longer exists, or it was already restored.".into())),
            Some(at) if now_ms() as i64 - at > DELETE_GRACE_MS => {
                return Err(AuthError::BadRequest("The 3-day restore window for that account has passed.".into()));
            }
            Some(_) => {}
        }
        conn.execute("UPDATE users SET deleted_at = NULL, deleted_by = '' WHERE id = ?1", params![id])
            .map_err(|e| AuthError::Internal(format!("Could not restore the account: {e}")))?;
        drop(conn);
        self.account_by_id(id)?.ok_or_else(|| AuthError::Internal("The account could not be read after restoring.".into()))
    }

    /// Permanently remove deleted accounts whose 3-day restore window has ended.
    pub fn purge_expired_deleted(&self) -> Result<usize, AuthError> {
        self.purge_deleted_before(now_ms() as i64 - DELETE_GRACE_MS)
    }

    /// Permanently remove every deleted account whose 3-day window ended before `cutoff_ms`.
    pub fn purge_deleted_before(&self, cutoff_ms: i64) -> Result<usize, AuthError> {
        let conn = self.lock()?;
        let _ = conn.execute(
            "DELETE FROM workspaces WHERE id IN (SELECT workspace FROM users WHERE deleted_at IS NOT NULL AND deleted_at < ?1)",
            params![cutoff_ms],
        );
        let _ = conn.execute(
            "DELETE FROM email_outbox WHERE user_id IN (SELECT id FROM users WHERE deleted_at IS NOT NULL AND deleted_at < ?1)",
            params![cutoff_ms],
        );
        let removed = conn
            .execute("DELETE FROM users WHERE deleted_at IS NOT NULL AND deleted_at < ?1", params![cutoff_ms])
            .map_err(|e| AuthError::Internal(format!("Could not purge deleted accounts: {e}")))?;
        Ok(removed)
    }

    /// Every account, newest first, including ones waiting to be restored.
    pub fn list_accounts(&self) -> Result<Vec<Account>, AuthError> {
        let conn = self.lock()?;
        let mut stmt = conn
            .prepare("SELECT id, name, email, username, code, workspace, cloud_sync, created_at, role, tags, permissions, deleted_at FROM users ORDER BY created_at DESC")
            .map_err(|e| AuthError::Internal(format!("Could not read accounts: {e}")))?;
        let rows = stmt
            .query_map([], |r| {
                Ok(account_from_row(
                    r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?, r.get(4)?, r.get(5)?, r.get(6)?, r.get(7)?, r.get(8)?, r.get(9)?, r.get(10)?, r.get(11)?,
                ))
            })
            .map_err(|e| AuthError::Internal(format!("Could not read accounts: {e}")))?;
        Ok(rows.filter_map(|r| r.ok()).collect())
    }

    /// Change an account's username, tags, admin permissions or role (admin panel).
    pub fn update_account(
        &self,
        id: &str,
        username: Option<&str>,
        tags: Option<Vec<String>>,
        permissions: Option<Vec<String>>,
        role: Option<&str>,
    ) -> Result<Account, AuthError> {
        let existing = self.account_by_id(id)?.ok_or_else(|| AuthError::BadRequest("That account no longer exists.".into()))?;
        let is_owner = existing.role == "owner";
        let next_role = match role.map(normalize_role) {
            None => existing.role.clone(),
            Some(r) if is_owner => {
                if r != "owner" {
                    return Err(AuthError::Conflict("The owner account keeps the owner role.".into()));
                }
                "owner".into()
            }
            Some(r) if r == "owner" => return Err(AuthError::BadRequest("Only the configured owner account can have the owner role. Give VIP, PRO or Admin instead.".into())),
            Some(r) => r,
        };
        let next_username = match username {
            Some(raw) => {
                let clean: String = raw.trim().chars().take(40).collect();
                if clean.is_empty() { existing.username.clone() } else { clean }
            }
            None => existing.username.clone(),
        };
        let next_tags = match tags {
            Some(list) => {
                let mut clean = clean_tags(&list);
                if is_owner && !clean.iter().any(|t| t.eq_ignore_ascii_case("owner")) {
                    clean.insert(0, "Owner".into());
                }
                clean
            }
            None => existing.tags.clone(),
        };
        let next_perms = if next_role == "owner" {
            vec!["*".to_string()]
        } else if next_role == "admin" {
            let clean = match permissions {
                Some(list) => clean_permissions(&list),
                None => clean_permissions(&existing.permissions),
            };
            // A new or empty admin always gets every permission until an owner narrows it.
            if clean.is_empty() { ADMIN_PERMISSIONS.iter().map(|p| p.to_string()).collect() } else { clean }
        } else {
            Vec::new()
        };
        let conn = self.lock()?;
        conn.execute(
            "UPDATE users SET username = ?1, role = ?2, tags = ?3, permissions = ?4 WHERE id = ?5",
            params![next_username, next_role, list_json(&next_tags), list_json(&next_perms), id],
        )
        .map_err(|e| AuthError::Internal(format!("Could not save the account: {e}")))?;
        drop(conn);
        self.account_by_id(id)?.ok_or_else(|| AuthError::Internal("The account could not be read after saving.".into()))
    }

    // ----------------------------- profile -----------------------------

    /// Read the profile of an account. Missing rows are created on demand.
    pub fn profile_of(&self, user_id: &str) -> Result<Profile, AuthError> {
        let conn = self.lock()?;
        ensure_profile_row(&conn, user_id)?;
        conn.query_row(
            "SELECT user_id, friend_code, bio, avatar, profile_tags, badges, show_badges, share_study_time, allow_friends, study_week, study_minutes, private_profile FROM profiles WHERE user_id = ?1",
            params![user_id],
            profile_from_row,
        )
        .map_err(|e| AuthError::Internal(format!("Could not read the profile: {e}")))
    }

    /// Save every field of a profile row.
    pub fn save_profile(&self, p: &Profile) -> Result<(), AuthError> {
        let conn = self.lock()?;
        ensure_profile_row(&conn, &p.user_id)?;
        conn.execute(
            "UPDATE profiles SET bio = ?1, avatar = ?2, profile_tags = ?3, badges = ?4, show_badges = ?5, share_study_time = ?6, allow_friends = ?7, updated_at = ?8, private_profile = ?9 WHERE user_id = ?10",
            params![
                p.bio,
                p.avatar,
                list_json(&p.profile_tags),
                list_json(&p.badges),
                if p.show_badges { 1 } else { 0 },
                if p.share_study_time { 1 } else { 0 },
                if p.allow_friends { 1 } else { 0 },
                now_ms() as i64,
                if p.private_profile { 1 } else { 0 },
                p.user_id,
            ],
        )
        .map_err(|e| AuthError::Internal(format!("Could not save the profile: {e}")))?;
        Ok(())
    }

    /// Store this week's focus minutes for an account (shown to friends when sharing is on).
    pub fn set_study_activity(&self, user_id: &str, week: &str, minutes: i64) -> Result<(), AuthError> {
        let conn = self.lock()?;
        ensure_profile_row(&conn, user_id)?;
        conn.execute(
            "UPDATE profiles SET study_week = ?1, study_minutes = ?2, updated_at = ?3 WHERE user_id = ?4",
            params![week, minutes.clamp(0, 7 * 24 * 60), now_ms() as i64, user_id],
        )
        .map_err(|e| AuthError::Internal(format!("Could not save the study time: {e}")))?;
        Ok(())
    }

    /// True when another account already uses this username (case-insensitive).
    pub fn username_taken(&self, username: &str, except_user_id: &str) -> Result<bool, AuthError> {
        let conn = self.lock()?;
        let count: i64 = conn
            .query_row(
                "SELECT COUNT(*) FROM users WHERE LOWER(username) = LOWER(?1) AND id != ?2",
                params![username, except_user_id],
                |r| r.get(0),
            )
            .map_err(|e| AuthError::Internal(format!("Could not check the username: {e}")))?;
        Ok(count > 0)
    }

    /// Change the display name or username of an account (profile settings).
    pub fn update_identity(&self, user_id: &str, name: Option<&str>, username: Option<&str>) -> Result<(), AuthError> {
        let conn = self.lock()?;
        if let Some(name) = name {
            conn.execute("UPDATE users SET name = ?1 WHERE id = ?2", params![name, user_id])
                .map_err(|e| AuthError::Internal(format!("Could not save your name: {e}")))?;
        }
        if let Some(username) = username {
            conn.execute("UPDATE users SET username = ?1 WHERE id = ?2", params![username, user_id])
                .map_err(|e| AuthError::Internal(format!("Could not save your username: {e}")))?;
        }
        Ok(())
    }

    /// Find an account to add as a friend by public friend code or @username.
    pub fn find_account_by_handle(&self, raw: &str) -> Result<Option<String>, AuthError> {
        let handle = raw.trim().trim_start_matches('@').trim();
        if handle.is_empty() {
            return Ok(None);
        }
        let code_key: String = handle.to_uppercase().chars().filter(|c| c.is_ascii_alphanumeric()).collect();
        let conn = self.lock()?;
        let mut stmt = conn
            .prepare(
                "SELECT u.id FROM users u JOIN profiles p ON p.user_id = u.id
                 WHERE u.deleted_at IS NULL AND (
                   (LENGTH(?1) >= 6 AND REPLACE(UPPER(p.friend_code), '-', '') = ?1)
                   OR LOWER(u.username) = LOWER(?2)
                 )
                 ORDER BY u.created_at ASC LIMIT 1",
            )
            .map_err(|e| AuthError::Internal(format!("Could not search accounts: {e}")))?;
        stmt.query_row(params![code_key, handle], |r| r.get::<_, String>(0))
            .optional()
            .map_err(|e| AuthError::Internal(format!("Could not search accounts: {e}")))
    }

    // ----------------------------- friends -----------------------------

    pub fn friendship_by_id(&self, id: &str) -> Result<Option<FriendshipRow>, AuthError> {
        let conn = self.lock()?;
        conn.query_row(
            "SELECT id, requester, addressee, status, created_at, accepted_at FROM friendships WHERE id = ?1",
            params![id],
            |r| Ok(FriendshipRow { id: r.get(0)?, requester: r.get(1)?, addressee: r.get(2)?, status: r.get(3)?, created_at: r.get(4)?, accepted_at: r.get(5)? }),
        )
        .optional()
        .map_err(|e| AuthError::Internal(format!("Could not read the friend request: {e}")))
    }

    pub fn friendship_with(&self, a: &str, b: &str) -> Result<Option<FriendshipRow>, AuthError> {
        let conn = self.lock()?;
        conn.query_row(
            "SELECT id, requester, addressee, status, created_at, accepted_at FROM friendships
             WHERE (requester = ?1 AND addressee = ?2) OR (requester = ?2 AND addressee = ?1) LIMIT 1",
            params![a, b],
            |r| Ok(FriendshipRow { id: r.get(0)?, requester: r.get(1)?, addressee: r.get(2)?, status: r.get(3)?, created_at: r.get(4)?, accepted_at: r.get(5)? }),
        )
        .optional()
        .map_err(|e| AuthError::Internal(format!("Could not read the friendship: {e}")))
    }

    /// Every friendship row where this account is either side.
    pub fn list_friendships(&self, user_id: &str) -> Result<Vec<FriendshipRow>, AuthError> {
        let conn = self.lock()?;
        let mut stmt = conn
            .prepare(
                "SELECT id, requester, addressee, status, created_at, accepted_at FROM friendships
                 WHERE requester = ?1 OR addressee = ?1 ORDER BY created_at ASC",
            )
            .map_err(|e| AuthError::Internal(format!("Could not read friends: {e}")))?;
        let rows = stmt
            .query_map(params![user_id], |r| {
                Ok(FriendshipRow { id: r.get(0)?, requester: r.get(1)?, addressee: r.get(2)?, status: r.get(3)?, created_at: r.get(4)?, accepted_at: r.get(5)? })
            })
            .map_err(|e| AuthError::Internal(format!("Could not read friends: {e}")))?;
        Ok(rows.filter_map(|r| r.ok()).collect())
    }

    pub fn insert_friendship(&self, requester: &str, addressee: &str) -> Result<FriendshipRow, AuthError> {
        let conn = self.lock()?;
        let id = format!("fr-{}", hex(&random_bytes(10)));
        let now = now_ms() as i64;
        conn.execute(
            "INSERT INTO friendships (id, requester, addressee, status, created_at) VALUES (?1, ?2, ?3, 'pending', ?4)",
            params![id, requester, addressee, now],
        )
        .map_err(|e| AuthError::Internal(format!("Could not send the friend request: {e}")))?;
        Ok(FriendshipRow { id, requester: requester.to_string(), addressee: addressee.to_string(), status: "pending".into(), created_at: now, accepted_at: None })
    }

    pub fn accept_friendship(&self, id: &str) -> Result<(), AuthError> {
        let conn = self.lock()?;
        conn.execute("UPDATE friendships SET status = 'accepted', accepted_at = ?1 WHERE id = ?2", params![now_ms() as i64, id])
            .map_err(|e| AuthError::Internal(format!("Could not accept the friend request: {e}")))?;
        Ok(())
    }

    pub fn delete_friendship(&self, id: &str) -> Result<bool, AuthError> {
        let conn = self.lock()?;
        let removed = conn
            .execute("DELETE FROM friendships WHERE id = ?1", params![id])
            .map_err(|e| AuthError::Internal(format!("Could not remove the friend: {e}")))?;
        Ok(removed > 0)
    }

    /// True when either account has blocked the other.
    pub fn either_blocked(&self, a: &str, b: &str) -> Result<bool, AuthError> {
        let conn = self.lock()?;
        let count: i64 = conn
            .query_row(
                "SELECT COUNT(*) FROM blocks WHERE (blocker = ?1 AND blocked = ?2) OR (blocker = ?2 AND blocked = ?1)",
                params![a, b],
                |r| r.get(0),
            )
            .map_err(|e| AuthError::Internal(format!("Could not check blocks: {e}")))?;
        Ok(count > 0)
    }

    /// Block an account and remove any friendship or pending request between the two.
    pub fn block_user(&self, blocker: &str, blocked: &str) -> Result<(), AuthError> {
        let conn = self.lock()?;
        conn.execute(
            "INSERT OR IGNORE INTO blocks (blocker, blocked, created_at) VALUES (?1, ?2, ?3)",
            params![blocker, blocked, now_ms() as i64],
        )
        .map_err(|e| AuthError::Internal(format!("Could not block that account: {e}")))?;
        conn.execute(
            "DELETE FROM friendships WHERE (requester = ?1 AND addressee = ?2) OR (requester = ?2 AND addressee = ?1)",
            params![blocker, blocked],
        )
        .map_err(|e| AuthError::Internal(format!("Could not remove the friendship: {e}")))?;
        Ok(())
    }

    pub fn unblock_user(&self, blocker: &str, blocked: &str) -> Result<bool, AuthError> {
        let conn = self.lock()?;
        let removed = conn
            .execute("DELETE FROM blocks WHERE blocker = ?1 AND blocked = ?2", params![blocker, blocked])
            .map_err(|e| AuthError::Internal(format!("Could not unblock that account: {e}")))?;
        Ok(removed > 0)
    }

    /// Account ids the user has blocked, newest first.
    pub fn list_blocked_ids(&self, user_id: &str) -> Result<Vec<String>, AuthError> {
        let conn = self.lock()?;
        let mut stmt = conn
            .prepare("SELECT blocked FROM blocks WHERE blocker = ?1 ORDER BY created_at DESC")
            .map_err(|e| AuthError::Internal(format!("Could not read your blocked list: {e}")))?;
        let rows = stmt
            .query_map(params![user_id], |r| r.get::<_, String>(0))
            .map_err(|e| AuthError::Internal(format!("Could not read your blocked list: {e}")))?;
        Ok(rows.filter_map(|r| r.ok()).collect())
    }

    /// How many friend requests this account is still waiting on.
    pub fn count_outgoing_pending(&self, user_id: &str) -> Result<i64, AuthError> {
        let conn = self.lock()?;
        conn.query_row(
            "SELECT COUNT(*) FROM friendships WHERE requester = ?1 AND status = 'pending'",
            params![user_id],
            |r| r.get(0),
        )
        .map_err(|e| AuthError::Internal(format!("Could not count friend requests: {e}")))
    }

    /// Friend requests sent since a time (used for the daily request limit).
    pub fn count_requests_sent_since(&self, user_id: &str, since_ms: i64) -> Result<i64, AuthError> {
        let conn = self.lock()?;
        conn.query_row(
            "SELECT COUNT(*) FROM friendships WHERE requester = ?1 AND created_at >= ?2",
            params![user_id, since_ms],
            |r| r.get(0),
        )
        .map_err(|e| AuthError::Internal(format!("Could not count friend requests: {e}")))
    }

    /// Pending requests waiting in an account's inbox.
    pub fn count_incoming_pending(&self, user_id: &str) -> Result<i64, AuthError> {
        let conn = self.lock()?;
        conn.query_row(
            "SELECT COUNT(*) FROM friendships WHERE addressee = ?1 AND status = 'pending'",
            params![user_id],
            |r| r.get(0),
        )
        .map_err(|e| AuthError::Internal(format!("Could not count friend requests: {e}")))
    }

    /// Store a report about another account. Returns the new report id.
    pub fn add_report(&self, reporter: &str, target: &str, reason: &str, note: &str) -> Result<String, AuthError> {
        let conn = self.lock()?;
        let id = format!("rp-{}", hex(&random_bytes(10)));
        conn.execute(
            "INSERT INTO reports (id, reporter, target, reason, note, status, created_at) VALUES (?1, ?2, ?3, ?4, ?5, 'open', ?6)",
            params![id, reporter, target, reason, note, now_ms() as i64],
        )
        .map_err(|e| AuthError::Internal(format!("Could not save the report: {e}")))?;
        Ok(id)
    }

    /// True when this student already has an open report about that account.
    pub fn open_report_exists(&self, reporter: &str, target: &str) -> Result<bool, AuthError> {
        let conn = self.lock()?;
        let count: i64 = conn
            .query_row(
                "SELECT COUNT(*) FROM reports WHERE reporter = ?1 AND target = ?2 AND status = 'open'",
                params![reporter, target],
                |r| r.get(0),
            )
            .map_err(|e| AuthError::Internal(format!("Could not read reports: {e}")))?;
        Ok(count > 0)
    }

    /// Reports sent by one account since a time (rate limit).
    pub fn reports_since(&self, reporter: &str, since_ms: i64) -> Result<i64, AuthError> {
        let conn = self.lock()?;
        conn.query_row(
            "SELECT COUNT(*) FROM reports WHERE reporter = ?1 AND created_at >= ?2",
            params![reporter, since_ms],
            |r| r.get(0),
        )
        .map_err(|e| AuthError::Internal(format!("Could not count reports: {e}")))
    }

    /// Every report, newest first, with the names of the reporter and the reported account.
    pub fn list_reports(&self) -> Result<Vec<ReportRow>, AuthError> {
        let conn = self.lock()?;
        let mut stmt = conn
            .prepare(
                "SELECT r.id, r.reporter, COALESCE(ru.name, ''), COALESCE(ru.username, ''),
                        r.target, COALESCE(tu.name, ''), COALESCE(tu.username, ''),
                        r.reason, r.note, r.status, r.created_at
                 FROM reports r
                 LEFT JOIN users ru ON ru.id = r.reporter
                 LEFT JOIN users tu ON tu.id = r.target
                 ORDER BY CASE WHEN r.status = 'open' THEN 0 ELSE 1 END, r.created_at DESC",
            )
            .map_err(|e| AuthError::Internal(format!("Could not read reports: {e}")))?;
        let rows = stmt
            .query_map([], |r| {
                Ok(ReportRow {
                    id: r.get(0)?,
                    reporter: r.get(1)?,
                    reporter_name: r.get(2)?,
                    reporter_username: r.get(3)?,
                    target: r.get(4)?,
                    target_name: r.get(5)?,
                    target_username: r.get(6)?,
                    reason: r.get(7)?,
                    note: r.get(8)?,
                    status: r.get(9)?,
                    created_at: r.get(10)?,
                })
            })
            .map_err(|e| AuthError::Internal(format!("Could not read reports: {e}")))?;
        Ok(rows.filter_map(|r| r.ok()).collect())
    }

    /// Mark a report as open, resolved or dismissed.
    pub fn set_report_status(&self, id: &str, status: &str) -> Result<bool, AuthError> {
        let conn = self.lock()?;
        let changed = conn
            .execute("UPDATE reports SET status = ?1 WHERE id = ?2", params![status, id])
            .map_err(|e| AuthError::Internal(format!("Could not update the report: {e}")))?;
        Ok(changed > 0)
    }

    // ----------------------------- study sessions -----------------------------

    /// Merge focus sessions recorded on a device. The same session id is stored only once,
    /// so devices that studied offline can upload their sessions in any order. Returns how
    /// many new sessions were added.
    pub fn merge_study_sessions(&self, user_id: &str, sessions: &[StudySessionInput]) -> Result<usize, AuthError> {
        let mut guard = self.lock()?;
        let tx = guard
            .transaction()
            .map_err(|e| AuthError::Internal(format!("Could not save study sessions: {e}")))?;
        let mut added = 0usize;
        {
            let mut stmt = tx
                .prepare(
                    "INSERT OR IGNORE INTO study_sessions (user_id, id, at, minutes, subject_id, label, created_at)
                     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
                )
                .map_err(|e| AuthError::Internal(format!("Could not save study sessions: {e}")))?;
            let now = now_ms() as i64;
            for s in sessions {
                added += stmt
                    .execute(params![user_id, s.id, s.at, s.minutes, s.subject_id, s.label, now])
                    .map_err(|e| AuthError::Internal(format!("Could not save study sessions: {e}")))?;
            }
        }
        tx.commit().map_err(|e| AuthError::Internal(format!("Could not save study sessions: {e}")))?;
        Ok(added)
    }

    /// Total focus minutes for a range [from_ms, to_ms).
    pub fn study_minutes_between(&self, user_id: &str, from_ms: i64, to_ms: i64) -> Result<i64, AuthError> {
        let conn = self.lock()?;
        conn.query_row(
            "SELECT COALESCE(SUM(minutes), 0) FROM study_sessions WHERE user_id = ?1 AND at >= ?2 AND at < ?3",
            params![user_id, from_ms, to_ms],
            |r| r.get(0),
        )
        .map_err(|e| AuthError::Internal(format!("Could not read study sessions: {e}")))
    }

    /// Streak and totals worked out from the merged study sessions (UTC days).
    pub fn study_stats(&self, user_id: &str, week_start_ms: i64, today_start_ms: i64) -> Result<StudyStats, AuthError> {
        let conn = self.lock()?;
        let week_minutes: i64 = conn
            .query_row(
                "SELECT COALESCE(SUM(minutes), 0) FROM study_sessions WHERE user_id = ?1 AND at >= ?2",
                params![user_id, week_start_ms],
                |r| r.get(0),
            )
            .map_err(|e| AuthError::Internal(format!("Could not read study sessions: {e}")))?;
        let today_minutes: i64 = conn
            .query_row(
                "SELECT COALESCE(SUM(minutes), 0) FROM study_sessions WHERE user_id = ?1 AND at >= ?2",
                params![user_id, today_start_ms],
                |r| r.get(0),
            )
            .map_err(|e| AuthError::Internal(format!("Could not read study sessions: {e}")))?;
        let (total_minutes, total_sessions): (i64, i64) = conn
            .query_row(
                "SELECT COALESCE(SUM(minutes), 0), COUNT(*) FROM study_sessions WHERE user_id = ?1",
                params![user_id],
                |r| Ok((r.get(0)?, r.get(1)?)),
            )
            .map_err(|e| AuthError::Internal(format!("Could not read study sessions: {e}")))?;
        let mut stmt = conn
            .prepare("SELECT DISTINCT at / 86400000 AS day FROM study_sessions WHERE user_id = ?1 AND minutes > 0 ORDER BY day DESC LIMIT 400")
            .map_err(|e| AuthError::Internal(format!("Could not read study sessions: {e}")))?;
        let days: Vec<i64> = stmt
            .query_map(params![user_id], |r| r.get::<_, i64>(0))
            .map_err(|e| AuthError::Internal(format!("Could not read study sessions: {e}")))?
            .filter_map(|r| r.ok())
            .collect();
        let today = today_start_ms.div_euclid(86_400_000);
        // A streak counts today when there is a session today, otherwise yesterday keeps it alive.
        let mut expected = if days.first().copied() == Some(today) { today } else { today - 1 };
        let mut streak_days = 0i64;
        for day in &days {
            if *day == expected {
                streak_days += 1;
                expected -= 1;
            } else if *day < expected {
                break;
            }
        }
        let mut best_streak = 0i64;
        let mut run = 0i64;
        let mut prev: Option<i64> = None;
        for day in days.iter().rev() {
            run = match prev {
                Some(p) if *day == p + 1 => run + 1,
                _ => 1,
            };
            if run > best_streak {
                best_streak = run;
            }
            prev = Some(*day);
        }
        Ok(StudyStats { week_minutes, today_minutes, streak_days, best_streak, total_minutes, total_sessions })
    }

    /// UTC day numbers (days since 1970-01-01) on which this account logged focus time.
    pub fn study_days(&self, user_id: &str) -> Result<Vec<i64>, AuthError> {
        let conn = self.lock()?;
        let mut stmt = conn
            .prepare("SELECT DISTINCT at / 86400000 AS day FROM study_sessions WHERE user_id = ?1 AND minutes > 0 ORDER BY day DESC LIMIT 400")
            .map_err(|e| AuthError::Internal(format!("Could not read study sessions: {e}")))?;
        let rows = stmt
            .query_map(params![user_id], |r| r.get::<_, i64>(0))
            .map_err(|e| AuthError::Internal(format!("Could not read study sessions: {e}")))?;
        Ok(rows.filter_map(|r| r.ok()).collect())
    }

    // ----------------------------- statuses & messages -----------------------------

    /// Save a short status line for an account. An empty line clears it.
    pub fn set_status(&self, user_id: &str, text: &str) -> Result<(), AuthError> {
        let conn = self.lock()?;
        if text.trim().is_empty() {
            conn.execute("DELETE FROM statuses WHERE user_id = ?1", params![user_id])
                .map_err(|e| AuthError::Internal(format!("Could not clear the status: {e}")))?;
            return Ok(());
        }
        conn.execute(
            "INSERT INTO statuses (user_id, text, updated_at) VALUES (?1, ?2, ?3)
             ON CONFLICT(user_id) DO UPDATE SET text = excluded.text, updated_at = excluded.updated_at",
            params![user_id, text, now_ms() as i64],
        )
        .map_err(|e| AuthError::Internal(format!("Could not save the status: {e}")))?;
        Ok(())
    }

    /// The status line and when it was set, if any.
    pub fn status_of(&self, user_id: &str) -> Result<Option<(String, i64)>, AuthError> {
        let conn = self.lock()?;
        conn.query_row("SELECT text, updated_at FROM statuses WHERE user_id = ?1", params![user_id], |r| Ok((r.get(0)?, r.get(1)?)))
            .optional()
            .map_err(|e| AuthError::Internal(format!("Could not read the status: {e}")))
    }

    /// Store one direct message between two friends.
    pub fn insert_message(&self, id: &str, sender: &str, recipient: &str, body: &str, created_at: i64) -> Result<(), AuthError> {
        let conn = self.lock()?;
        conn.execute(
            "INSERT INTO messages (id, sender, recipient, body, created_at) VALUES (?1, ?2, ?3, ?4, ?5)",
            params![id, sender, recipient, body, created_at],
        )
        .map_err(|e| AuthError::Internal(format!("Could not send the message: {e}")))?;
        Ok(())
    }

    /// Messages between two accounts, oldest first (the newest `limit` messages).
    pub fn messages_between(&self, a: &str, b: &str, limit: i64) -> Result<Vec<MessageRow>, AuthError> {
        let conn = self.lock()?;
        let mut stmt = conn
            .prepare(
                "SELECT id, sender, recipient, body, created_at, read_at FROM (
                   SELECT id, sender, recipient, body, created_at, read_at FROM messages
                   WHERE (sender = ?1 AND recipient = ?2) OR (sender = ?2 AND recipient = ?1)
                   ORDER BY created_at DESC, id DESC LIMIT ?3
                 ) ORDER BY created_at ASC, id ASC",
            )
            .map_err(|e| AuthError::Internal(format!("Could not read messages: {e}")))?;
        let rows = stmt
            .query_map(params![a, b, limit], |r| {
                Ok(MessageRow { id: r.get(0)?, sender: r.get(1)?, recipient: r.get(2)?, body: r.get(3)?, created_at: r.get(4)?, read_at: r.get(5)? })
            })
            .map_err(|e| AuthError::Internal(format!("Could not read messages: {e}")))?;
        Ok(rows.filter_map(|r| r.ok()).collect())
    }

    /// Mark every unread message from `sender` to `recipient` as read.
    pub fn mark_messages_read(&self, recipient: &str, sender: &str) -> Result<(), AuthError> {
        let conn = self.lock()?;
        conn.execute(
            "UPDATE messages SET read_at = ?1 WHERE recipient = ?2 AND sender = ?3 AND read_at IS NULL",
            params![now_ms() as i64, recipient, sender],
        )
        .map_err(|e| AuthError::Internal(format!("Could not update messages: {e}")))?;
        Ok(())
    }

    /// How many messages one account sent since a time (spam guard).
    pub fn messages_sent_since(&self, sender: &str, since_ms: i64) -> Result<i64, AuthError> {
        let conn = self.lock()?;
        conn.query_row("SELECT COUNT(*) FROM messages WHERE sender = ?1 AND created_at >= ?2", params![sender, since_ms], |r| r.get(0))
            .map_err(|e| AuthError::Internal(format!("Could not count messages: {e}")))
    }

    /// Latest message, unread count and total for each conversation this account is part of.
    pub fn conversation_summaries(&self, user_id: &str) -> Result<HashMap<String, ConversationSummary>, AuthError> {
        let conn = self.lock()?;
        let mut stmt = conn
            .prepare("SELECT sender, recipient, body, created_at, read_at FROM messages WHERE sender = ?1 OR recipient = ?1 ORDER BY created_at ASC, id ASC")
            .map_err(|e| AuthError::Internal(format!("Could not read messages: {e}")))?;
        let rows = stmt
            .query_map(params![user_id], |r| {
                Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?, r.get::<_, String>(2)?, r.get::<_, i64>(3)?, r.get::<_, Option<i64>>(4)?))
            })
            .map_err(|e| AuthError::Internal(format!("Could not read messages: {e}")))?;
        let mut out: HashMap<String, ConversationSummary> = HashMap::new();
        for row in rows.filter_map(|r| r.ok()) {
            let (sender, recipient, body, created_at, read_at) = row;
            let from_me = sender == user_id;
            let other = if from_me { recipient } else { sender };
            let entry = out.entry(other).or_default();
            entry.last_body = body;
            entry.last_at = created_at;
            entry.last_from_me = from_me;
            entry.total += 1;
            if !from_me && read_at.is_none() {
                entry.unread += 1;
            }
        }
        Ok(out)
    }

    /// Feedback counts for admin alerts: (open total, new since the given time).
    pub fn feedback_counts(&self, since_ms: i64) -> Result<(i64, i64), AuthError> {
        let conn = self.lock()?;
        let open: i64 = conn
            .query_row("SELECT COUNT(*) FROM feedback WHERE status != 'done'", [], |r| r.get(0))
            .map_err(|e| AuthError::Internal(format!("Could not count feedback: {e}")))?;
        let new: i64 = conn
            .query_row("SELECT COUNT(*) FROM feedback WHERE created_at >= ?1", params![since_ms], |r| r.get(0))
            .map_err(|e| AuthError::Internal(format!("Could not count feedback: {e}")))?;
        Ok((open, new))
    }

    /// Counts for the admin overview: active accounts, deleted accounts and stored workspaces.
    pub fn counts(&self) -> Result<(i64, i64, i64), AuthError> {
        let conn = self.lock()?;
        let one = |sql: &str| -> Result<i64, AuthError> {
            conn.query_row(sql, [], |r| r.get::<_, i64>(0)).map_err(|e| AuthError::Internal(format!("Could not count rows: {e}")))
        };
        Ok((
            one("SELECT COUNT(*) FROM users WHERE deleted_at IS NULL")?,
            one("SELECT COUNT(*) FROM users WHERE deleted_at IS NOT NULL")?,
            one("SELECT COUNT(*) FROM workspaces")?,
        ))
    }

    /// Save a piece of user feedback for the admin panel.
    pub fn add_feedback(&self, account: Option<&Account>, kind: &str, message: &str, page: &str) -> Result<(), AuthError> {
        let kind = match kind.trim().to_lowercase().as_str() {
            "bug" => "bug",
            "content" => "content",
            "other" => "other",
            _ => "idea",
        };
        let message: String = message.trim().chars().take(4000).collect();
        if message.chars().count() < 5 {
            return Err(AuthError::BadRequest("Write a little more so your feedback is useful (at least 5 characters).".into()));
        }
        let page: String = page.trim().chars().take(200).collect();
        let id = format!("fb-{}", hex(&random_bytes(10)));
        let (user_id, name, email) = match account {
            Some(a) => (a.id.clone(), a.name.clone(), a.email.clone()),
            None => (String::new(), String::new(), String::new()),
        };
        let conn = self.lock()?;
        conn.execute(
            "INSERT INTO feedback (id, user_id, name, email, kind, message, page, status, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, 'open', ?8)",
            params![id, user_id, name, email, kind, message, page, now_ms() as i64],
        )
        .map_err(|e| AuthError::Internal(format!("Could not save your feedback: {e}")))?;
        Ok(())
    }

    pub fn list_feedback(&self) -> Result<Vec<Feedback>, AuthError> {
        let conn = self.lock()?;
        let mut stmt = conn
            .prepare("SELECT id, user_id, name, email, kind, message, page, status, created_at FROM feedback ORDER BY created_at DESC LIMIT 500")
            .map_err(|e| AuthError::Internal(format!("Could not read feedback: {e}")))?;
        let rows = stmt
            .query_map([], |r| {
                Ok(Feedback {
                    id: r.get(0)?, user_id: r.get(1)?, name: r.get(2)?, email: r.get(3)?, kind: r.get(4)?,
                    message: r.get(5)?, page: r.get(6)?, status: r.get(7)?, created_at: r.get(8)?,
                })
            })
            .map_err(|e| AuthError::Internal(format!("Could not read feedback: {e}")))?;
        Ok(rows.filter_map(|r| r.ok()).collect())
    }

    pub fn set_feedback_status(&self, id: &str, status: &str) -> Result<bool, AuthError> {
        let status = if status == "done" { "done" } else { "open" };
        let conn = self.lock()?;
        let changed = conn
            .execute("UPDATE feedback SET status = ?1 WHERE id = ?2", params![status, id])
            .map_err(|e| AuthError::Internal(format!("Could not update the feedback: {e}")))?;
        Ok(changed > 0)
    }

    pub fn delete_feedback(&self, id: &str) -> Result<bool, AuthError> {
        let conn = self.lock()?;
        let changed = conn
            .execute("DELETE FROM feedback WHERE id = ?1", params![id])
            .map_err(|e| AuthError::Internal(format!("Could not delete the feedback: {e}")))?;
        Ok(changed > 0)
    }

    /// The id of the account with this email, if it exists. Used to recognise the server admin
    /// account when the server starts, so a newly self-registered account cannot claim it.
    pub fn account_id_by_email(&self, email: &str) -> Result<Option<String>, AuthError> {
        let email = email.trim().to_lowercase();
        let conn = self.lock()?;
        conn.query_row("SELECT id FROM users WHERE email = ?1", params![email], |r| r.get::<_, String>(0))
            .optional()
            .map_err(|e| AuthError::Internal(format!("Could not read the account: {e}")))
    }

    pub fn delete_session(&self, token: &str) -> Result<(), AuthError> {
        let conn = self.lock()?;
        conn.execute("DELETE FROM sessions WHERE token_hash = ?1", params![hash_token(token)])
            .map_err(|e| AuthError::Internal(format!("Could not end the session: {e}")))?;
        Ok(())
    }

    /// Sign out every session of an account (used when the account data is restored).
    pub fn delete_sessions_for_user(&self, user_id: &str) -> Result<(), AuthError> {
        let conn = self.lock()?;
        conn.execute("DELETE FROM sessions WHERE user_id = ?1", params![user_id])
            .map_err(|e| AuthError::Internal(format!("Could not close the sessions: {e}")))?;
        Ok(())
    }

    /// Turn cloud storage on or off for an account. Turning it off deletes the server copy of the work.
    pub fn set_cloud_sync(&self, account: &Account, enabled: bool) -> Result<bool, AuthError> {
        let conn = self.lock()?;
        conn.execute("UPDATE users SET cloud_sync = ?1 WHERE id = ?2", params![if enabled { 1 } else { 0 }, account.id])
            .map_err(|e| AuthError::Internal(format!("Could not save the sync setting: {e}")))?;
        let mut purged = false;
        if !enabled {
            let removed = conn
                .execute("DELETE FROM workspaces WHERE id = ?1", params![account.workspace])
                .map_err(|e| AuthError::Internal(format!("Could not delete the cloud copy: {e}")))?;
            purged = removed > 0;
        }
        Ok(purged)
    }

    /// Does an account own this workspace? `None` means no account owns it (a legacy share code).
    pub fn workspace_sync_allowed(&self, workspace: &str) -> Result<Option<bool>, String> {
        let conn = self.conn.lock().map_err(|_| "The database is busy.".to_string())?;
        conn.query_row("SELECT cloud_sync FROM users WHERE workspace = ?1", params![workspace], |r| r.get::<_, i64>(0))
            .optional()
            .map(|row| row.map(|v| v != 0))
            .map_err(|e| format!("Could not check the account: {e}"))
    }

    /// Read a stored workspace sync log (JSON) if present.
    pub fn load_workspace(&self, workspace: &str) -> Result<Option<String>, String> {
        let conn = self.conn.lock().map_err(|_| "The database is busy.".to_string())?;
        conn.query_row("SELECT log FROM workspaces WHERE id = ?1", params![workspace], |r| r.get::<_, String>(0))
            .optional()
            .map_err(|e| format!("Could not read the workspace: {e}"))
    }

    /// Insert or replace a workspace sync log (JSON).
    pub fn save_workspace(&self, workspace: &str, log_json: &str) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|_| "The database is busy.".to_string())?;
        conn.execute(
            "INSERT INTO workspaces (id, log, updated_at) VALUES (?1, ?2, ?3)
             ON CONFLICT(id) DO UPDATE SET log = excluded.log, updated_at = excluded.updated_at",
            params![workspace, log_json, now_ms() as i64],
        )
        .map_err(|e| format!("Could not save the workspace: {e}"))?;
        Ok(())
    }

    // ----------------------------- server settings -----------------------------

    /// Read one server-wide setting (email provider, keys and so on).
    pub fn setting(&self, key: &str) -> Result<Option<String>, AuthError> {
        let conn = self.lock()?;
        conn.query_row("SELECT value FROM server_settings WHERE key = ?1", params![key], |r| r.get::<_, String>(0))
            .optional()
            .map_err(|e| AuthError::Internal(format!("Could not read the setting: {e}")))
    }

    pub fn set_setting(&self, key: &str, value: &str) -> Result<(), AuthError> {
        let conn = self.lock()?;
        conn.execute(
            "INSERT INTO server_settings (key, value, updated_at) VALUES (?1, ?2, ?3)
             ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at",
            params![key, value, now_ms() as i64],
        )
        .map_err(|e| AuthError::Internal(format!("Could not save the setting: {e}")))?;
        Ok(())
    }

    /// Read a random secret from the settings table, creating it on first use.
    pub fn setting_secret(&self, key: &str) -> Result<String, AuthError> {
        if let Some(value) = self.setting(key)? {
            if !value.is_empty() {
                return Ok(value);
            }
        }
        let value = hex(&random_bytes(32));
        self.set_setting(key, &value)?;
        Ok(value)
    }

    // ----------------------------- email preferences -----------------------------

    pub fn email_prefs(&self, user_id: &str) -> Result<EmailPrefs, AuthError> {
        let conn = self.lock()?;
        conn.query_row(
            "SELECT email_updates, email_reminders, email_social, email_streaks, email_news, reminder_hour FROM users WHERE id = ?1",
            params![user_id],
            |r| {
                Ok(EmailPrefs {
                    updates: r.get::<_, i64>(0)? != 0,
                    reminders: r.get::<_, i64>(1)? != 0,
                    social: r.get::<_, i64>(2)? != 0,
                    streaks: r.get::<_, i64>(3)? != 0,
                    news: r.get::<_, i64>(4)? != 0,
                    reminder_hour: r.get::<_, i64>(5)?.clamp(0, 23),
                })
            },
        )
        .optional()
        .map_err(|e| AuthError::Internal(format!("Could not read email settings: {e}")))
        .map(|p| p.unwrap_or_default())
    }

    pub fn set_email_prefs(&self, user_id: &str, p: &EmailPrefs) -> Result<(), AuthError> {
        let conn = self.lock()?;
        conn.execute(
            "UPDATE users SET email_updates = ?1, email_reminders = ?2, email_social = ?3, email_streaks = ?4, email_news = ?5, reminder_hour = ?6 WHERE id = ?7",
            params![
                if p.updates { 1 } else { 0 },
                if p.reminders { 1 } else { 0 },
                if p.social { 1 } else { 0 },
                if p.streaks { 1 } else { 0 },
                if p.news { 1 } else { 0 },
                p.reminder_hour.clamp(0, 23),
                user_id
            ],
        )
        .map_err(|e| AuthError::Internal(format!("Could not save email settings: {e}")))?;
        Ok(())
    }

    /// Turn off one email type from an unsubscribe link. `kind` is a column suffix we control.
    pub fn clear_email_pref(&self, user_id: &str, kind: &str) -> Result<bool, AuthError> {
        let column = match kind {
            "updates" => "email_updates",
            "reminders" => "email_reminders",
            "social" => "email_social",
            "streaks" => "email_streaks",
            "news" => "email_news",
            _ => return Ok(false),
        };
        let conn = self.lock()?;
        conn.execute(&format!("UPDATE users SET {column} = 0 WHERE id = ?1"), params![user_id])
            .map_err(|e| AuthError::Internal(format!("Could not save email settings: {e}")))?;
        Ok(true)
    }

    /// Turn off every optional email for an account.
    pub fn clear_all_email_prefs(&self, user_id: &str) -> Result<(), AuthError> {
        let conn = self.lock()?;
        conn.execute(
            "UPDATE users SET email_updates = 0, email_reminders = 0, email_social = 0, email_streaks = 0, email_news = 0 WHERE id = ?1",
            params![user_id],
        )
        .map_err(|e| AuthError::Internal(format!("Could not save email settings: {e}")))?;
        Ok(())
    }

    /// Active accounts that opted in to one email type: (id, name, email, reminder_hour).
    pub fn email_recipients(&self, kind: &str) -> Result<Vec<(String, String, String, i64)>, AuthError> {
        let column = match kind {
            "updates" => "email_updates",
            "reminders" => "email_reminders",
            "social" => "email_social",
            "streaks" => "email_streaks",
            "news" => "email_news",
            _ => return Ok(Vec::new()),
        };
        let conn = self.lock()?;
        let mut stmt = conn
            .prepare(&format!(
                "SELECT id, name, email, COALESCE(reminder_hour, 17) FROM users WHERE {column} = 1 AND deleted_at IS NULL AND email <> ''"
            ))
            .map_err(|e| AuthError::Internal(format!("Could not read email recipients: {e}")))?;
        let rows = stmt
            .query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?, r.get::<_, String>(2)?, r.get::<_, i64>(3)?)))
            .map_err(|e| AuthError::Internal(format!("Could not read email recipients: {e}")))?;
        Ok(rows.filter_map(|r| r.ok()).collect())
    }

    /// Accounts that opted in to release emails and were not told about this version yet.
    pub fn release_recipients(&self, version: &str) -> Result<Vec<(String, String, String)>, AuthError> {
        let conn = self.lock()?;
        let mut stmt = conn
            .prepare("SELECT id, name, email FROM users WHERE email_updates = 1 AND deleted_at IS NULL AND email <> '' AND release_notified <> ?1")
            .map_err(|e| AuthError::Internal(format!("Could not read email recipients: {e}")))?;
        let rows = stmt
            .query_map(params![version], |r| Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?, r.get::<_, String>(2)?)))
            .map_err(|e| AuthError::Internal(format!("Could not read email recipients: {e}")))?;
        Ok(rows.filter_map(|r| r.ok()).collect())
    }

    pub fn mark_release_notified(&self, user_id: &str, version: &str) -> Result<(), AuthError> {
        let conn = self.lock()?;
        conn.execute("UPDATE users SET release_notified = ?1 WHERE id = ?2", params![version, user_id])
            .map_err(|e| AuthError::Internal(format!("Could not save the email log: {e}")))?;
        Ok(())
    }

    // ----------------------------- email outbox -----------------------------

    /// Store an email before sending it, so admins can see what went out and what failed.
    pub fn enqueue_email(&self, id: &str, user_id: &str, to: &str, kind: &str, subject: &str, html: &str, text: &str) -> Result<(), AuthError> {
        let conn = self.lock()?;
        conn.execute(
            "INSERT INTO email_outbox (id, user_id, to_email, kind, subject, html, text, status, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, 'queued', ?8)",
            params![id, user_id, to, kind, subject, html, text, now_ms() as i64],
        )
        .map_err(|e| AuthError::Internal(format!("Could not save the email: {e}")))?;
        Ok(())
    }

    /// Update status after a send attempt: `status` is `sent`, `failed` or `skipped`.
    /// The message body (which can hold a one-time sign-in code or reset link) is dropped
    /// unless `keep_body` is true, so only the short log stays in the database.
    pub fn finish_email(&self, id: &str, status: &str, error: &str, keep_body: bool) -> Result<(), AuthError> {
        let conn = self.lock()?;
        let sent_at: Option<i64> = if status == "sent" { Some(now_ms() as i64) } else { None };
        if keep_body {
            conn.execute(
                "UPDATE email_outbox SET status = ?1, error = ?2, sent_at = COALESCE(?3, sent_at) WHERE id = ?4",
                params![status, error, sent_at, id],
            )
        } else {
            conn.execute(
                "UPDATE email_outbox SET status = ?1, error = ?2, sent_at = COALESCE(?3, sent_at), html = '', text = '' WHERE id = ?4",
                params![status, error, sent_at, id],
            )
        }
        .map_err(|e| AuthError::Internal(format!("Could not update the email log: {e}")))?;
        Ok(())
    }

    /// Remove email log rows older than `before_ms` (the background worker keeps 30 days).
    pub fn prune_emails(&self, before_ms: i64) -> Result<usize, AuthError> {
        let conn = self.lock()?;
        conn.execute("DELETE FROM email_outbox WHERE created_at < ?1", params![before_ms])
            .map_err(|e| AuthError::Internal(format!("Could not tidy the email log: {e}")))
    }

    /// How many emails of one kind were sent (or queued) to an account since `since_ms`.
    pub fn emails_since(&self, user_id: &str, kind: &str, since_ms: i64) -> Result<i64, AuthError> {
        let conn = self.lock()?;
        conn.query_row(
            "SELECT COUNT(*) FROM email_outbox WHERE user_id = ?1 AND kind = ?2 AND status IN ('sent', 'queued') AND created_at >= ?3",
            params![user_id, kind, since_ms],
            |r| r.get::<_, i64>(0),
        )
        .map_err(|e| AuthError::Internal(format!("Could not read the email log: {e}")))
    }

    pub fn list_outbox(&self, limit: i64) -> Result<Vec<OutboxMail>, AuthError> {
        let conn = self.lock()?;
        let mut stmt = conn
            .prepare("SELECT id, to_email, kind, subject, status, error, created_at, sent_at FROM email_outbox ORDER BY created_at DESC LIMIT ?1")
            .map_err(|e| AuthError::Internal(format!("Could not read the email log: {e}")))?;
        let rows = stmt
            .query_map(params![limit.clamp(1, 200)], |r| {
                Ok(OutboxMail {
                    id: r.get(0)?,
                    to: r.get(1)?,
                    kind: r.get(2)?,
                    subject: r.get(3)?,
                    status: r.get(4)?,
                    error: r.get(5)?,
                    created_at: r.get(6)?,
                    sent_at: r.get(7)?,
                })
            })
            .map_err(|e| AuthError::Internal(format!("Could not read the email log: {e}")))?;
        Ok(rows.filter_map(|r| r.ok()).collect())
    }

    /// Most recent message of one kind for an address (used by the server tests to read codes).
    pub fn latest_email(&self, to: &str, kind: &str) -> Result<Option<(String, String, String)>, AuthError> {
        let conn = self.lock()?;
        conn.query_row(
            "SELECT subject, html, status FROM email_outbox WHERE to_email = ?1 AND kind = ?2 ORDER BY created_at DESC, rowid DESC LIMIT 1",
            params![to.trim().to_lowercase(), kind],
            |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)),
        )
        .optional()
        .map_err(|e| AuthError::Internal(format!("Could not read the email log: {e}")))
    }

    /// Last personal streak length that got its own email, so each streak sends at most one.
    pub fn streak_notified(&self, user_id: &str) -> Result<i64, AuthError> {
        let conn = self.lock()?;
        let value: Option<i64> = conn
            .query_row("SELECT streak_notified FROM users WHERE id = ?1", params![user_id], |r| r.get(0))
            .optional()
            .map_err(|e| AuthError::Internal(format!("Could not read the streak log: {e}")))?;
        Ok(value.unwrap_or(0))
    }

    pub fn set_streak_notified(&self, user_id: &str, streak: i64) -> Result<(), AuthError> {
        let conn = self.lock()?;
        conn.execute("UPDATE users SET streak_notified = ?1 WHERE id = ?2", params![streak, user_id])
            .map_err(|e| AuthError::Internal(format!("Could not save the streak log: {e}")))?;
        Ok(())
    }

    // ----------------------------- two-factor sign-in -----------------------------

    pub fn two_factor_enabled(&self, user_id: &str) -> Result<bool, AuthError> {
        let conn = self.lock()?;
        let value: Option<i64> = conn
            .query_row("SELECT two_factor FROM users WHERE id = ?1", params![user_id], |r| r.get(0))
            .optional()
            .map_err(|e| AuthError::Internal(format!("Could not read the security setting: {e}")))?;
        Ok(value.unwrap_or(0) != 0)
    }

    pub fn set_two_factor(&self, user_id: &str, enabled: bool) -> Result<(), AuthError> {
        let conn = self.lock()?;
        conn.execute("UPDATE users SET two_factor = ?1 WHERE id = ?2", params![if enabled { 1 } else { 0 }, user_id])
            .map_err(|e| AuthError::Internal(format!("Could not save the security setting: {e}")))?;
        Ok(())
    }

    /// Start a sign-in code challenge. Older challenges for the account are dropped.
    pub fn create_login_challenge(&self, user_id: &str, code: &str, ip: &str, user_agent: &str, ttl_ms: i64) -> Result<String, AuthError> {
        let id = format!("lc-{}", uuid::Uuid::new_v4().simple());
        let now = now_ms() as i64;
        let conn = self.lock()?;
        conn.execute("DELETE FROM login_challenges WHERE user_id = ?1 OR expires_at < ?2", params![user_id, now])
            .map_err(|e| AuthError::Internal(format!("Could not start the sign-in check: {e}")))?;
        conn.execute(
            "INSERT INTO login_challenges (id, user_id, code_hash, ip, user_agent, expires_at, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
            params![id, user_id, hash_token(&format!("{id}:{code}")), ip, user_agent, now + ttl_ms, now],
        )
        .map_err(|e| AuthError::Internal(format!("Could not start the sign-in check: {e}")))?;
        Ok(id)
    }

    /// Read a pending challenge without using it: (user id, client address, user agent).
    pub fn challenge_info(&self, id: &str) -> Result<Option<(String, String, String)>, AuthError> {
        let conn = self.lock()?;
        let now = now_ms() as i64;
        conn.query_row(
            "SELECT user_id, ip, user_agent FROM login_challenges WHERE id = ?1 AND expires_at > ?2",
            params![id, now],
            |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)),
        )
        .optional()
        .map_err(|e| AuthError::Internal(format!("Could not read the sign-in check: {e}")))
    }

    /// Check a sign-in code. A correct code is used up at once; six wrong tries cancel it.
    pub fn verify_login_challenge(&self, id: &str, code: &str) -> Result<Option<(String, String, String)>, AuthError> {
        let clean = code.trim();
        let conn = self.lock()?;
        let now = now_ms() as i64;
        let row: Option<(String, String, String, String, i64, i64)> = conn
            .query_row(
                "SELECT user_id, code_hash, ip, user_agent, expires_at, attempts FROM login_challenges WHERE id = ?1",
                params![id],
                |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?, r.get(4)?, r.get(5)?)),
            )
            .optional()
            .map_err(|e| AuthError::Internal(format!("Could not read the sign-in check: {e}")))?;
        let Some((user_id, code_hash, ip, user_agent, expires_at, attempts)) = row else {
            return Ok(None);
        };
        if expires_at <= now || attempts >= 6 {
            let _ = conn.execute("DELETE FROM login_challenges WHERE id = ?1", params![id]);
            return Ok(None);
        }
        let expected = hash_token(&format!("{id}:{clean}"));
        if expected == code_hash {
            let _ = conn.execute("DELETE FROM login_challenges WHERE id = ?1", params![id]);
            return Ok(Some((user_id, ip, user_agent)));
        }
        let _ = conn.execute("UPDATE login_challenges SET attempts = attempts + 1 WHERE id = ?1", params![id]);
        Ok(None)
    }

    /// Remember this browser as a trusted device. Returns the raw device token for its cookie.
    pub fn add_trusted_device(&self, user_id: &str, ip: &str, user_agent: &str, days: i64) -> Result<String, AuthError> {
        let token = hex(&random_bytes(32));
        let now = now_ms() as i64;
        let conn = self.lock()?;
        conn.execute("DELETE FROM trusted_devices WHERE expires_at < ?1", params![now])
            .map_err(|e| AuthError::Internal(format!("Could not save the device: {e}")))?;
        conn.execute(
            "INSERT INTO trusted_devices (token_hash, user_id, ip, user_agent, created_at, last_seen_at, expires_at) VALUES (?1, ?2, ?3, ?4, ?5, ?5, ?6)",
            params![hash_token(&token), user_id, ip, user_agent, now, now + days * 24 * 60 * 60 * 1000],
        )
        .map_err(|e| AuthError::Internal(format!("Could not save the device: {e}")))?;
        Ok(token)
    }

    /// True when the device token belongs to this account, has not expired, and comes from the
    /// same address as before. A new IP address is treated as a new device and needs a code again.
    pub fn trusted_device_ok(&self, token: &str, user_id: &str, ip: &str) -> Result<bool, AuthError> {
        if token.trim().is_empty() {
            return Ok(false);
        }
        let hash = hash_token(token.trim());
        let conn = self.lock()?;
        let now = now_ms() as i64;
        let row: Option<(String, String, i64)> = conn
            .query_row("SELECT user_id, ip, expires_at FROM trusted_devices WHERE token_hash = ?1", params![hash], |r| {
                Ok((r.get(0)?, r.get(1)?, r.get(2)?))
            })
            .optional()
            .map_err(|e| AuthError::Internal(format!("Could not read the device: {e}")))?;
        match row {
            Some((owner, saved_ip, expires_at)) if owner == user_id && expires_at > now => {
                // Fail closed: an unknown address on either side is not the same network. When
                // the server has no address for both (local use without a proxy), keep trusting it.
                let same_ip = if saved_ip.is_empty() || ip.is_empty() {
                    saved_ip.is_empty() && ip.is_empty()
                } else {
                    saved_ip == ip
                };
                if same_ip {
                    let _ = conn.execute("UPDATE trusted_devices SET last_seen_at = ?1 WHERE token_hash = ?2", params![now, hash]);
                    Ok(true)
                } else {
                    Ok(false)
                }
            }
            _ => Ok(false),
        }
    }

    pub fn list_trusted_devices(&self, user_id: &str) -> Result<Vec<TrustedDevice>, AuthError> {
        let conn = self.lock()?;
        let now = now_ms() as i64;
        let mut stmt = conn
            .prepare("SELECT token_hash, ip, user_agent, created_at, last_seen_at FROM trusted_devices WHERE user_id = ?1 AND expires_at > ?2 ORDER BY last_seen_at DESC")
            .map_err(|e| AuthError::Internal(format!("Could not read the devices: {e}")))?;
        let rows = stmt
            .query_map(params![user_id, now], |r| {
                Ok(TrustedDevice { id: r.get(0)?, ip: r.get(1)?, user_agent: r.get(2)?, created_at: r.get(3)?, last_seen_at: r.get(4)? })
            })
            .map_err(|e| AuthError::Internal(format!("Could not read the devices: {e}")))?;
        Ok(rows.filter_map(|r| r.ok()).collect())
    }

    pub fn revoke_trusted_device(&self, user_id: &str, id: &str) -> Result<bool, AuthError> {
        let conn = self.lock()?;
        let removed = conn
            .execute("DELETE FROM trusted_devices WHERE user_id = ?1 AND token_hash = ?2", params![user_id, id])
            .map_err(|e| AuthError::Internal(format!("Could not remove the device: {e}")))?;
        Ok(removed > 0)
    }

    pub fn clear_trusted_devices(&self, user_id: &str) -> Result<(), AuthError> {
        let conn = self.lock()?;
        conn.execute("DELETE FROM trusted_devices WHERE user_id = ?1", params![user_id])
            .map_err(|e| AuthError::Internal(format!("Could not remove the devices: {e}")))?;
        Ok(())
    }

    // ----------------------------- password resets -----------------------------

    /// Make a single-use reset token for an account. Returns the raw token for the email link.
    pub fn create_password_reset(&self, user_id: &str, ttl_ms: i64) -> Result<String, AuthError> {
        let token = hex(&random_bytes(32));
        let now = now_ms() as i64;
        let conn = self.lock()?;
        conn.execute("DELETE FROM password_resets WHERE user_id = ?1 OR expires_at < ?2", params![user_id, now])
            .map_err(|e| AuthError::Internal(format!("Could not start the password reset: {e}")))?;
        conn.execute(
            "INSERT INTO password_resets (token_hash, user_id, expires_at, created_at) VALUES (?1, ?2, ?3, ?4)",
            params![hash_token(&token), user_id, now + ttl_ms, now],
        )
        .map_err(|e| AuthError::Internal(format!("Could not start the password reset: {e}")))?;
        Ok(token)
    }

    /// True when the reset token exists, is unused and has not expired.
    pub fn password_reset_valid(&self, token: &str) -> Result<bool, AuthError> {
        let conn = self.lock()?;
        let now = now_ms() as i64;
        let count: i64 = conn
            .query_row(
                "SELECT COUNT(*) FROM password_resets WHERE token_hash = ?1 AND used_at IS NULL AND expires_at > ?2",
                params![hash_token(token.trim()), now],
                |r| r.get(0),
            )
            .map_err(|e| AuthError::Internal(format!("Could not read the password reset: {e}")))?;
        Ok(count > 0)
    }

    /// Use a reset token to set a new password and sign out every existing session.
    pub fn reset_password(&self, token: &str, new_password: &str) -> Result<bool, AuthError> {
        validate_password(new_password)?;
        let conn = self.lock()?;
        let now = now_ms() as i64;
        let row: Option<(String, i64)> = conn
            .query_row(
                "SELECT user_id, expires_at FROM password_resets WHERE token_hash = ?1 AND used_at IS NULL",
                params![hash_token(token.trim())],
                |r| Ok((r.get(0)?, r.get(1)?)),
            )
            .optional()
            .map_err(|e| AuthError::Internal(format!("Could not read the password reset: {e}")))?;
        let Some((user_id, expires_at)) = row else { return Ok(false) };
        if expires_at <= now {
            return Ok(false);
        }
        let salt = hex(&random_bytes(16));
        let pass_hash = hex(&pbkdf2_sha256(new_password.as_bytes(), &decode_hex(&salt).unwrap_or_default()));
        let tx = conn.unchecked_transaction().map_err(|e| AuthError::Internal(format!("Could not save the new password: {e}")))?;
        tx.execute("UPDATE users SET pass_hash = ?1, salt = ?2 WHERE id = ?3", params![pass_hash, salt, user_id])
            .map_err(|e| AuthError::Internal(format!("Could not save the new password: {e}")))?;
        tx.execute("UPDATE password_resets SET used_at = ?1 WHERE token_hash = ?2", params![now, hash_token(token.trim())])
            .map_err(|e| AuthError::Internal(format!("Could not save the new password: {e}")))?;
        tx.execute("DELETE FROM sessions WHERE user_id = ?1", params![user_id])
            .map_err(|e| AuthError::Internal(format!("Could not close the old sessions: {e}")))?;
        tx.execute("DELETE FROM login_challenges WHERE user_id = ?1", params![user_id])
            .map_err(|e| AuthError::Internal(format!("Could not close the old sign-in checks: {e}")))?;
        // A password reset must forget trusted devices too, so an old device cookie cannot
        // skip two-factor sign-in with the new password.
        tx.execute("DELETE FROM trusted_devices WHERE user_id = ?1", params![user_id])
            .map_err(|e| AuthError::Internal(format!("Could not forget the old devices: {e}")))?;
        tx.commit().map_err(|e| AuthError::Internal(format!("Could not save the new password: {e}")))?;
        Ok(true)
    }

    /// Change the password of a signed-in account after checking the current one.
    /// Every other session is closed; the session that made the change stays open.
    pub fn change_password(&self, user_id: &str, current: &str, new_password: &str, keep_token: Option<&str>) -> Result<bool, AuthError> {
        if !self.check_password(user_id, current)? {
            return Ok(false);
        }
        validate_password(new_password)?;
        let salt = hex(&random_bytes(16));
        let pass_hash = hex(&pbkdf2_sha256(new_password.as_bytes(), &decode_hex(&salt).unwrap_or_default()));
        let conn = self.lock()?;
        let tx = conn.unchecked_transaction().map_err(|e| AuthError::Internal(format!("Could not save the new password: {e}")))?;
        tx.execute("UPDATE users SET pass_hash = ?1, salt = ?2 WHERE id = ?3", params![pass_hash, salt, user_id])
            .map_err(|e| AuthError::Internal(format!("Could not save the new password: {e}")))?;
        match keep_token {
            Some(token) if !token.trim().is_empty() => {
                tx.execute("DELETE FROM sessions WHERE user_id = ?1 AND token_hash <> ?2", params![user_id, hash_token(token.trim())])
            }
            _ => tx.execute("DELETE FROM sessions WHERE user_id = ?1", params![user_id]),
        }
        .map_err(|e| AuthError::Internal(format!("Could not close the old sessions: {e}")))?;
        // Changing the password forgets every trusted device: the next sign-in asks for a code.
        tx.execute("DELETE FROM trusted_devices WHERE user_id = ?1", params![user_id])
            .map_err(|e| AuthError::Internal(format!("Could not forget the old devices: {e}")))?;
        tx.commit().map_err(|e| AuthError::Internal(format!("Could not save the new password: {e}")))?;
        Ok(true)
    }
}

fn ensure_column(conn: &Connection, table: &str, column: &str, definition: &str) -> Result<(), String> {
    let mut stmt = conn.prepare(&format!("PRAGMA table_info({table})")).map_err(|e| format!("Could not read the database layout: {e}"))?;
    let exists = stmt
        .query_map([], |r| r.get::<_, String>(1))
        .map_err(|e| format!("Could not read the database layout: {e}"))?
        .filter_map(|r| r.ok())
        .any(|name| name == column);
    if !exists {
        conn.execute_batch(&format!("ALTER TABLE {table} ADD COLUMN {column} {definition}"))
            .map_err(|e| format!("Could not update the database layout: {e}"))?;
    }
    Ok(())
}

fn validate_password(password: &str) -> Result<(), AuthError> {
    if password.chars().count() < 8 {
        return Err(AuthError::BadRequest("Use a password with at least 8 characters.".into()));
    }
    if password.len() > 200 {
        return Err(AuthError::BadRequest("That password is too long.".into()));
    }
    Ok(())
}

fn email_local(email: &str) -> String {
    email.split('@').next().unwrap_or("Student").to_string()
}

fn name_or_default(name: String, email: &str) -> String {
    if name.is_empty() {
        email_local(email)
    } else {
        name
    }
}

/// Cookie name for the signed-in session.
pub const SESSION_COOKIE: &str = "ks_session";

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn pbkdf2_matches_known_vector() {
        // RFC 6070 style check for PBKDF2-HMAC-SHA256 (iteration count is overridden in debug builds,
        // so test the HMAC building block directly).
        let mac = hmac_sha256(b"key", b"The quick brown fox jumps over the lazy dog");
        assert_eq!(hex(&mac), "f7bc83f430538424b13298e6aa6fb143ef4d59a14946175997479dbc2d1a3cd8");
    }

    #[test]
    fn register_login_and_sessions() {
        let dir = tempfile::TempDir::new().unwrap();
        let db = Db::open(&dir.path().join("test.db")).unwrap();
        let account = db.register("Alex", "Alex@Example.com ", "hunter2hunter2").unwrap();
        assert_eq!(account.email, "alex@example.com");
        assert!(account.code.len() == 19 && account.code.split('-').count() == 4);
        assert!(matches!(db.register("A", "alex@example.com", "anotherpass1"), Err(AuthError::Conflict(_))));
        assert!(matches!(db.register("A", "not-an-email", "anotherpass1"), Err(AuthError::BadRequest(_))));
        assert!(matches!(db.register("A", "b@example.com", "short"), Err(AuthError::BadRequest(_))));
        assert!(matches!(db.login("alex@example.com", "wrong-password"), Err(AuthError::Unauthorized(_))));
        let logged = db.login("ALEX@example.com", "hunter2hunter2").unwrap();
        assert_eq!(logged.id, account.id);
        assert_eq!(logged.code, account.code);
        let token = db.create_session(&logged.id).unwrap();
        assert_eq!(db.account_for_session(&token).unwrap().unwrap().id, account.id);
        db.delete_session(&token).unwrap();
        assert!(db.account_for_session(&token).unwrap().is_none());
    }

    #[test]
    fn set_password_replaces_the_old_password_and_closes_sessions() {
        let dir = tempfile::TempDir::new().unwrap();
        let db = Db::open(&dir.path().join("test.db")).unwrap();
        let account = db.register("victor", "faiersvictor@gmail.com", "old-password-1").unwrap();
        let token = db.create_session(&account.id).unwrap();
        assert!(matches!(db.set_password("nobody@example.com", "new-password-1"), Err(AuthError::BadRequest(_))));
        assert!(matches!(db.set_password("faiersvictor@gmail.com", "short"), Err(AuthError::BadRequest(_))));
        let updated = db.set_password(" FAIERSVICTOR@Gmail.com ", "new-password-1").unwrap();
        assert_eq!(updated.id, account.id);
        assert_eq!(updated.code, account.code);
        assert!(matches!(db.login("faiersvictor@gmail.com", "old-password-1"), Err(AuthError::Unauthorized(_))));
        assert!(db.login("faiersvictor@gmail.com", "new-password-1").is_ok());
        assert!(db.account_for_session(&token).unwrap().is_none());
    }

    #[test]
    fn workspace_log_roundtrip() {
        let dir = tempfile::TempDir::new().unwrap();
        let db = Db::open(&dir.path().join("test.db")).unwrap();
        assert!(db.load_workspace("ws-one").unwrap().is_none());
        db.save_workspace("ws-one", r#"{"cursor":3,"records":{}}"#).unwrap();
        assert_eq!(db.load_workspace("ws-one").unwrap().unwrap(), r#"{"cursor":3,"records":{}}"#);
        db.save_workspace("ws-one", r#"{"cursor":4,"records":{}}"#).unwrap();
        assert_eq!(db.load_workspace("ws-one").unwrap().unwrap(), r#"{"cursor":4,"records":{}}"#);
        assert!(db.load_workspace("ws-two").unwrap().is_none());
    }

    #[test]
    fn default_usernames_pass_validation() {
        let valid = |u: &str| (3..=24).contains(&u.chars().count()) && u.chars().all(|c| c.is_ascii_alphanumeric() || matches!(c, '_' | '.' | '-'));
        for (name, email) in [
            ("Mobile Tester", "m@example.com"),
            ("  Léa  O'Neil-Smith ", "l@example.com"),
            ("李", "li.wei@example.com"),
            ("Al", "al@example.com"),
            ("!!!", "@example.com"),
            ("A very long display name that goes past the limit", "x@example.com"),
        ] {
            let u = default_username(name, email);
            assert!(valid(&u), "invalid generated username: {u}");
        }
        assert_eq!(default_username("Mobile Tester", "x@example.com"), "mobile_tester");
        assert_eq!(default_username("李", "li.wei@example.com"), "li.wei");
        assert_eq!(default_username("!!!", "x@example.com"), "student");
    }
}
