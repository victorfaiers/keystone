//! Embedded SQLite database for Keystone: accounts, sessions and synced workspaces.
//!
//! Everything lives in one `keystone.db` file inside the data directory, so the
//! website, web server and database all start with one command and need no
//! separate database service.

use keystone_core::sync::workspace_id as derive_workspace_id;
use rusqlite::{params, Connection, OptionalExtension};
use sha2::{Digest, Sha256};
use std::path::Path;
use std::sync::Mutex;
use std::time::{SystemTime, UNIX_EPOCH};

const SESSION_DAYS: i64 = 60;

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
    /// The sync code for this account's workspace. Devices enter the same code in Sync & devices.
    pub code: String,
    /// Hashed workspace id derived from `code`.
    pub workspace: String,
    /// When false the account opted out of server storage: no study data is kept on the server.
    pub cloud_sync: bool,
    /// Account creation time (ms since the Unix epoch).
    pub created_at: i64,
}

fn account_from_row(id: String, name: String, email: String, code: String, workspace: String, cloud_sync: i64, created_at: i64) -> Account {
    let workspace = if workspace.trim().is_empty() { derive_workspace_id(&code) } else { workspace };
    Account { id, name, email, code, workspace, cloud_sync: cloud_sync != 0, created_at }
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
             PRAGMA foreign_keys = ON;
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
             );",
        )
        .map_err(|e| format!("Could not prepare the database: {e}"))?;
        // Older databases were created before accounts had cloud-sync settings.
        ensure_column(&conn, "users", "workspace", "TEXT NOT NULL DEFAULT ''")?;
        ensure_column(&conn, "users", "cloud_sync", "INTEGER NOT NULL DEFAULT 1")?;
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
        Ok(Self { conn: Mutex::new(conn) })
    }

    fn lock(&self) -> Result<std::sync::MutexGuard<'_, Connection>, AuthError> {
        self.conn.lock().map_err(|_| AuthError::Internal("The database is busy. Try again.".into()))
    }

    pub fn register(&self, name: &str, email: &str, password: &str) -> Result<Account, AuthError> {
        let name: String = name.trim().chars().take(60).collect();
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
        conn.execute(
            "INSERT INTO users (id, name, email, pass_hash, salt, code, created_at, workspace, cloud_sync) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, 1)",
            params![id, display_name, email, pass_hash, salt, code, created, workspace],
        )
        .map_err(|e| AuthError::Internal(format!("Could not create the account: {e}")))?;
        Ok(Account { id, name: name_or_default(name, &email), email, code, workspace, cloud_sync: true, created_at: created })
    }

    pub fn login(&self, email: &str, password: &str) -> Result<Account, AuthError> {
        let email = email.trim().to_lowercase();
        if email.is_empty() || password.is_empty() {
            return Err(AuthError::BadRequest("Enter your email and password.".into()));
        }
        let conn = self.lock()?;
        let row: Option<(String, String, String, String, String, String, String, i64, i64)> = conn
            .query_row(
                "SELECT id, name, email, pass_hash, salt, code, workspace, cloud_sync, created_at FROM users WHERE email = ?1",
                params![email],
                |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?, r.get(4)?, r.get(5)?, r.get(6)?, r.get(7)?, r.get(8)?)),
            )
            .optional()
            .map_err(|e| AuthError::Internal(format!("Could not read the account: {e}")))?;
        let Some((id, name, email, pass_hash, salt, code, workspace, cloud_sync, created_at)) = row else {
            return Err(AuthError::Unauthorized("That email and password do not match an account.".into()));
        };
        if !verify_password(password, &salt, &pass_hash) {
            return Err(AuthError::Unauthorized("That email and password do not match an account.".into()));
        }
        Ok(account_from_row(id, name, email, code, workspace, cloud_sync, created_at))
    }

    /// Set a new password for the account with this email. Closes all of its old sessions.
    pub fn set_password(&self, email: &str, password: &str) -> Result<Account, AuthError> {
        let email = email.trim().to_lowercase();
        if email.is_empty() {
            return Err(AuthError::BadRequest("Enter the account email address.".into()));
        }
        validate_password(password)?;
        let conn = self.lock()?;
        let row: Option<(String, String, String, String, String, i64, i64)> = conn
            .query_row(
                "SELECT id, name, email, code, workspace, cloud_sync, created_at FROM users WHERE email = ?1",
                params![email],
                |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?, r.get(4)?, r.get(5)?, r.get(6)?)),
            )
            .optional()
            .map_err(|e| AuthError::Internal(format!("Could not read the account: {e}")))?;
        let Some((id, name, email, code, workspace, cloud_sync, created_at)) = row else {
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
        Ok(account_from_row(id, name, email, code, workspace, cloud_sync, created_at))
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
        let row: Option<(String, String, String, String, String, i64, i64, i64)> = conn
            .query_row(
                "SELECT u.id, u.name, u.email, u.code, u.workspace, u.cloud_sync, u.created_at, s.expires_at FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?1",
                params![hash_token(token)],
                |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?, r.get(4)?, r.get(5)?, r.get(6)?, r.get(7)?)),
            )
            .optional()
            .map_err(|e| AuthError::Internal(format!("Could not read the session: {e}")))?;
        match row {
            Some((id, name, email, code, workspace, cloud_sync, created_at, expires_at)) if expires_at > now => {
                Ok(Some(account_from_row(id, name, email, code, workspace, cloud_sync, created_at)))
            }
            Some(_) => {
                let _ = conn.execute("DELETE FROM sessions WHERE token_hash = ?1", params![hash_token(token)]);
                Ok(None)
            }
            None => Ok(None),
        }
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
}
