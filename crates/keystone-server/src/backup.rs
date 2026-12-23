//! Whole-server backups: one SQLite file holds every account, session and workspace.
//!
//! The admin can copy it with `keystone backup`, put it back with `keystone restore`,
//! and the server also keeps a small daily automatic backup in `<data_dir>/backups/`.

use rusqlite::{params, Connection, OpenFlags};
use std::path::{Path, PathBuf};
use std::time::{Duration, SystemTime};

pub const DB_FILE: &str = "keystone.db";
const KEEP_AUTO: usize = 12;
const AUTO_EVERY: Duration = Duration::from_secs(20 * 60 * 60);

fn stamp() -> String {
    chrono::Local::now().format("%Y%m%d-%H%M%S").to_string()
}

/// Path of the live database inside the data directory.
pub fn db_path(data_dir: &Path) -> PathBuf {
    data_dir.join(DB_FILE)
}

/// Copy the database to `out` with `VACUUM INTO`. Safe while the server is running.
pub fn backup_to(db_path: &Path, out: &Path) -> Result<(), String> {
    if !db_path.is_file() {
        return Err(format!("No database found at {}.", db_path.display()));
    }
    if let Some(parent) = out.parent().filter(|p| !p.as_os_str().is_empty()) {
        std::fs::create_dir_all(parent).map_err(|e| format!("Could not create {}: {e}", parent.display()))?;
    }
    if out.exists() {
        std::fs::remove_file(out).map_err(|e| format!("Could not replace {}: {e}", out.display()))?;
    }
    let tmp = out.with_extension("tmp");
    if tmp.exists() {
        let _ = std::fs::remove_file(&tmp);
    }
    let conn = Connection::open(db_path).map_err(|e| format!("Could not open the database: {e}"))?;
    let target = tmp.to_string_lossy().replace('\\', "/");
    if let Err(e) = conn.execute("VACUUM INTO ?1", params![target]) {
        let _ = std::fs::remove_file(&tmp);
        return Err(format!("Could not write the backup: {e}"));
    }
    drop(conn);
    std::fs::rename(&tmp, out).map_err(|e| {
        let _ = std::fs::remove_file(&tmp);
        format!("Could not save the backup: {e}")
    })?;
    Ok(())
}

/// Check that a file is a healthy Keystone database with the account tables.
pub fn validate_backup(path: &Path) -> Result<(), String> {
    if !path.is_file() {
        return Err(format!("Backup file not found: {}", path.display()));
    }
    let conn = Connection::open_with_flags(path, OpenFlags::SQLITE_OPEN_READ_ONLY)
        .map_err(|e| format!("{} is not a readable SQLite database: {e}", path.display()))?;
    let check: String = conn
        .query_row("PRAGMA integrity_check", [], |r| r.get(0))
        .map_err(|e| format!("The backup is damaged: {e}"))?;
    if !check.eq_ignore_ascii_case("ok") {
        return Err(format!("The backup is damaged: {check}"));
    }
    let mut stmt = conn
        .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('users', 'sessions', 'workspaces')")
        .map_err(|e| format!("The backup is damaged: {e}"))?;
    let found: usize = stmt
        .query_map([], |r| r.get::<_, String>(0))
        .map_err(|e| format!("The backup is damaged: {e}"))?
        .filter_map(|r| r.ok())
        .count();
    if found < 3 {
        return Err("That file is not a Keystone server backup (it has no accounts or workspaces).".into());
    }
    Ok(())
}

/// Where a new backup goes: the given path, or `<data_dir>/backups/<label>-<timestamp>.db`.
pub fn backup_path(data_dir: &Path, label: &str, out: Option<&Path>) -> PathBuf {
    match out {
        Some(path) => path.to_path_buf(),
        None => data_dir.join("backups").join(format!("{label}-{}.db", stamp())),
    }
}

/// Create a backup of the live database. Returns the file path.
pub fn create_backup(data_dir: &Path, label: &str, out: Option<&Path>) -> Result<PathBuf, String> {
    let target = backup_path(data_dir, label, out);
    backup_to(&db_path(data_dir), &target)?;
    Ok(target)
}

/// Replace the live database with a backup. The current database is saved first.
/// Stop the server before calling this so it is not writing to the old file.
pub fn restore_backup(data_dir: &Path, from: &Path) -> Result<Option<PathBuf>, String> {
    validate_backup(from)?;
    std::fs::create_dir_all(data_dir).map_err(|e| format!("Could not create {}: {e}", data_dir.display()))?;
    let live = db_path(data_dir);
    let mut safety = None;
    if live.is_file() {
        let path = data_dir.join("backups").join(format!("pre-restore-{}.db", stamp()));
        backup_to(&live, &path)?;
        safety = Some(path);
    }
    for suffix in ["-wal", "-shm"] {
        let side = PathBuf::from(format!("{}{}", live.display(), suffix));
        if side.exists() {
            let _ = std::fs::remove_file(&side);
        }
    }
    let tmp = data_dir.join(format!("{DB_FILE}.restore.tmp"));
    std::fs::copy(from, &tmp).map_err(|e| format!("Could not copy the backup: {e}"))?;
    if live.exists() {
        let _ = std::fs::remove_file(&live);
    }
    std::fs::rename(&tmp, &live).map_err(|e| {
        let _ = std::fs::remove_file(&tmp);
        format!("Could not replace the database: {e}")
    })?;
    validate_backup(&live)?;
    Ok(safety)
}

fn newest_auto_age(dir: &Path) -> Option<Duration> {
    let entries = std::fs::read_dir(dir).ok()?;
    let mut newest: Option<SystemTime> = None;
    for entry in entries.flatten() {
        let name = entry.file_name().to_string_lossy().to_string();
        if !name.starts_with("auto-") || !name.ends_with(".db") {
            continue;
        }
        if let Ok(modified) = entry.metadata().and_then(|m| m.modified()) {
            if newest.map(|n| modified > n).unwrap_or(true) {
                newest = Some(modified);
            }
        }
    }
    newest.and_then(|time| SystemTime::now().duration_since(time).ok())
}

fn prune(dir: &Path, prefix: &str, keep: usize) {
    let Ok(entries) = std::fs::read_dir(dir) else { return };
    let mut files: Vec<(String, PathBuf)> = entries
        .flatten()
        .filter_map(|entry| {
            let name = entry.file_name().to_string_lossy().to_string();
            if name.starts_with(prefix) && name.ends_with(".db") {
                Some((name, entry.path()))
            } else {
                None
            }
        })
        .collect();
    files.sort_by(|a, b| b.0.cmp(&a.0));
    for (_, path) in files.into_iter().skip(keep) {
        let _ = std::fs::remove_file(path);
    }
}

/// Make at most one automatic backup per day, before the server opens the database.
/// Keeps the newest few automatic backups so a bad update or bug can be undone.
pub fn auto_backup_on_start(data_dir: &Path) -> Result<Option<PathBuf>, String> {
    let live = db_path(data_dir);
    if !live.is_file() {
        return Ok(None);
    }
    let dir = data_dir.join("backups");
    if newest_auto_age(&dir).map(|age| age < AUTO_EVERY).unwrap_or(false) {
        return Ok(None);
    }
    let target = dir.join(format!("auto-{}.db", stamp()));
    backup_to(&live, &target)?;
    prune(&dir, "auto-", KEEP_AUTO);
    Ok(Some(target))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn backup_restore_roundtrip_keeps_accounts() {
        let dir = tempfile::TempDir::new().unwrap();
        let data = dir.path().join("data");
        let db = crate::db::Db::open(&db_path(&data)).unwrap();
        db.register("Sam", "sam@example.com", "longenough1").unwrap();
        db.save_workspace("ws-one", r#"{"cursor":1,"records":{}}"#).unwrap();

        let file = create_backup(&data, "test", None).unwrap();
        assert!(file.is_file());
        validate_backup(&file).unwrap();

        // Damage the live database, then restore and check the account and workspace are back.
        db.save_workspace("ws-one", r#"{"cursor":99,"records":{"gone":1}}"#).unwrap();
        drop(db);
        let safety = restore_backup(&data, &file).unwrap();
        assert!(safety.is_some());
        let db = crate::db::Db::open(&db_path(&data)).unwrap();
        assert!(db.login("sam@example.com", "longenough1").is_ok());
        assert_eq!(db.load_workspace("ws-one").unwrap().unwrap(), r#"{"cursor":1,"records":{}}"#);
        assert!(db.load_workspace("ws-two").unwrap().is_none());
    }

    #[test]
    fn rejects_files_that_are_not_keystone_backups() {
        let dir = tempfile::TempDir::new().unwrap();
        let junk = dir.path().join("junk.db");
        std::fs::write(&junk, b"not a database").unwrap();
        assert!(validate_backup(&junk).is_err());
        assert!(restore_backup(dir.path(), &junk).is_err());
        assert!(create_backup(&dir.path().join("missing"), "test", None).is_err());
        assert!(validate_backup(&dir.path().join("nope.db")).is_err());
    }

    #[test]
    fn automatic_backup_runs_once_per_day() {
        let dir = tempfile::TempDir::new().unwrap();
        let data = dir.path().join("data");
        let db = crate::db::Db::open(&db_path(&data)).unwrap();
        db.register("Sam", "sam@example.com", "longenough1").unwrap();
        drop(db);
        let first = auto_backup_on_start(&data).unwrap();
        assert!(first.is_some());
        assert!(auto_backup_on_start(&data).unwrap().is_none());
    }
}
