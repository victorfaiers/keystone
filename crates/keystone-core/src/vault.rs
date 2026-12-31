//! Two-way Obsidian vault sync planning.
//!
//! `plan_vault_sync` is pure with respect to the file system: callers pass the
//! Markdown files they found (web folder handle, native command, or CLI) and
//! apply the returned writes and removals. Newer edits win; unchanged files
//! are no-ops, so repeated syncs settle quickly.

use crate::model::{Note, Workspace};
use crate::notes::{note_filename, note_to_markdown, parse_obsidian_file};
use crate::util::slugify;
use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, BTreeSet, HashMap, HashSet};
use std::fs;
use std::path::{Component, Path, PathBuf};
use std::time::UNIX_EPOCH;

/// Files modified within this window of the note timestamp are not treated as newer.
const MTIME_TOLERANCE_MS: u64 = 2000;

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct VaultFile {
    pub path: String,
    pub content: String,
    #[serde(default)]
    pub mtime_ms: u64,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct VaultWrite {
    pub path: String,
    pub content: String,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct VaultSummary {
    pub path: String,
    pub title: String,
    pub reason: String,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
pub struct VaultPlan {
    pub imported: Vec<VaultSummary>,
    pub exported: Vec<VaultSummary>,
    pub unchanged: usize,
    pub conflicts: Vec<String>,
    pub remove_paths: Vec<String>,
    /// Full file contents to write. Convenience mirror of `exported` paths.
    pub writes: Vec<VaultWrite>,
}

/// Normalise a vault-relative Markdown path. Returns `None` for hidden files,
/// dependency folders and non-Markdown files.
pub fn normalize_vault_path(raw: &str) -> Option<String> {
    let replaced = raw.replace('\\', "/");
    let mut parts: Vec<&str> = Vec::new();
    for part in replaced.split('/') {
        let part = part.trim();
        if part.is_empty() || part == "." {
            continue;
        }
        if part == ".." || part.starts_with('.') || part == "node_modules" || part == "target" {
            return None;
        }
        parts.push(part);
    }
    if parts.is_empty() {
        return None;
    }
    let joined = parts.join("/");
    if !joined.to_lowercase().ends_with(".md") {
        return None;
    }
    Some(joined)
}

fn folder_prefix(folder: &str) -> String {
    let f = folder.trim_matches('/');
    if f.is_empty() {
        String::new()
    } else {
        format!("{f}/")
    }
}

fn parent_folder(path: &str) -> String {
    let mut parts: Vec<&str> = path.split('/').collect();
    parts.pop();
    parts
        .into_iter()
        .filter(|p| !p.is_empty() && *p != "." && *p != "..")
        .take(6)
        .map(slugify)
        .collect::<Vec<_>>()
        .join("/")
}

/// Canonical path for a note when no collision handling is needed.
pub fn default_note_path(note: &Note) -> String {
    format!("{}{}", folder_prefix(&note.folder), note_filename(note, None))
}

/// Stable, collision-free vault paths for all active notes.
pub fn compute_note_paths(notes: &[Note]) -> HashMap<String, String> {
    let mut active: Vec<&Note> = notes.iter().filter(|n| !n.deleted).collect();
    active.sort_by(|a, b| a.created_at.cmp(&b.created_at).then_with(|| a.id.cmp(&b.id)));
    let mut used: HashSet<String> = HashSet::new();
    let mut map: HashMap<String, String> = HashMap::new();
    for note in active {
        let prefix = folder_prefix(&note.folder);
        let base = slugify(&note.title);
        let mut candidate = format!("{prefix}{base}.md");
        if used.contains(&candidate) {
            let suffix: String = note
                .id
                .chars()
                .filter(|c| c.is_ascii_alphanumeric())
                .rev()
                .take(4)
                .collect::<String>()
                .chars()
                .rev()
                .collect();
            let suffix = if suffix.is_empty() { "note".to_string() } else { suffix };
            candidate = format!("{prefix}{base}-{suffix}.md");
            let mut n = 2;
            while used.contains(&candidate) {
                candidate = format!("{prefix}{base}-{suffix}-{n}.md");
                n += 1;
            }
        }
        used.insert(candidate.clone());
        map.insert(note.id.clone(), candidate);
    }
    map
}

/// Merge vault files into the workspace notes and plan the files to write back.
///
/// Rules:
/// - A file whose generated Markdown is identical is untouched.
/// - If a vault file differs and its mtime is more than 2 s newer than the note,
///   the vault edit is imported.
/// - Otherwise the app note is exported, replacing the older vault copy.
/// - Unknown Markdown files become new notes and are rewritten with frontmatter.
/// - Tombstoned notes request removal of their old vault file.
pub fn plan_vault_sync(ws: &mut Workspace, files: &[VaultFile], now_ms: u64) -> VaultPlan {
    let mut plan = VaultPlan::default();

    let mut normalized: BTreeMap<String, VaultFile> = BTreeMap::new();
    for file in files {
        if let Some(path) = normalize_vault_path(&file.path) {
            normalized.insert(
                path.clone(),
                VaultFile { path, content: file.content.clone(), mtime_ms: file.mtime_ms },
            );
        }
    }

    let active_paths = compute_note_paths(&ws.notes);
    let path_to_id: HashMap<String, String> = active_paths.iter().map(|(id, path)| (path.clone(), id.clone())).collect();

    let mut handled: HashSet<String> = HashSet::new();
    let mut writes: BTreeMap<String, (String, String)> = BTreeMap::new(); // path -> (content, title)
    let mut removes: BTreeSet<String> = BTreeSet::new();
    let mut moved_imports: Vec<(String, String)> = Vec::new(); // original file path, note id
    let mut conflict_notes: Vec<String> = Vec::new();

    for (path, file) in &normalized {
        let parsed = parse_obsidian_file(path, &file.content);
        let existing_id = parsed
            .keystone_id
            .as_ref()
            .and_then(|kid| ws.notes.iter().find(|n| &n.id == kid).map(|n| n.id.clone()))
            .or_else(|| path_to_id.get(path).cloned());

        match existing_id {
            Some(id) => {
                let idx = match ws.notes.iter().position(|n| n.id == id) {
                    Some(i) => i,
                    None => continue,
                };
                if ws.notes[idx].deleted {
                    removes.insert(path.clone());
                    handled.insert(path.clone());
                    continue;
                }
                let expected = active_paths.get(&id).cloned().unwrap_or_else(|| default_note_path(&ws.notes[idx]));
                let generated = note_to_markdown(&ws.notes[idx]);
                if *path == expected && generated == file.content {
                    plan.unchanged += 1;
                    handled.insert(path.clone());
                    continue;
                }

                let file_wins = file.mtime_ms > ws.notes[idx].updated_at.saturating_add(MTIME_TOLERANCE_MS);
                if file_wins {
                    let title = parsed.title.clone();
                    let folder = parent_folder(path);
                    let rev = ws.tick(now_ms);
                    let note = &mut ws.notes[idx];
                    note.title = parsed.title;
                    note.body = parsed.body;
                    note.folder = folder;
                    note.tags = parsed.tags;
                    note.extra = parsed.extra;
                    note.updated_at = now_ms;
                    note.rev = rev;
                    note.deleted = false;
                    plan.imported.push(VaultSummary { path: path.clone(), title, reason: "Newer vault edit".into() });
                    handled.insert(path.clone());
                    moved_imports.push((path.clone(), id));
                } else {
                    if *path != expected {
                        // The note moved/renamed in the app: drop the old copy and write the new path.
                        removes.insert(path.clone());
                        handled.insert(path.clone());
                        conflict_notes.push(format!("{path}: vault copy was behind the app note; kept the app version"));
                    } else {
                        writes.insert(path.clone(), (generated, ws.notes[idx].title.clone()));
                        handled.insert(path.clone());
                        if file.mtime_ms.saturating_add(MTIME_TOLERANCE_MS) < ws.notes[idx].updated_at {
                            conflict_notes.push(format!("{path}: newer app edit replaced the older vault copy"));
                        }
                    }
                }
            }
            None => {
                let id = ws.next_id("note", now_ms);
                let rev = ws.tick(now_ms);
                let folder = parent_folder(path);
                let title = parsed.title.clone();
                ws.notes.push(Note {
                    id: id.clone(),
                    title: parsed.title,
                    body: parsed.body,
                    folder,
                    tags: parsed.tags,
                    extra: parsed.extra,
                    created_at: now_ms,
                    updated_at: now_ms,
                    rev,
                    deleted: false,
                });
                plan.imported.push(VaultSummary { path: path.clone(), title, reason: "New note from vault".into() });
                moved_imports.push((path.clone(), id));
                // Not marked handled: the canonical export below rewrites it with frontmatter.
            }
        }
    }

    // Compute paths again now that new notes exist.
    let fresh_paths = compute_note_paths(&ws.notes);

    // Remove old paths for imported files that now live at a different canonical path.
    for (original, id) in &moved_imports {
        match fresh_paths.get(id) {
            Some(fresh) if fresh != original => {
                removes.insert(original.clone());
            }
            None => {
                removes.insert(original.clone());
            }
            _ => {}
        }
    }

    // Export new notes and any active note whose canonical path was not handled above.
    for note in ws.notes.iter().filter(|n| !n.deleted) {
        let path = fresh_paths.get(&note.id).cloned().unwrap_or_else(|| default_note_path(note));
        if handled.contains(&path) || writes.contains_key(&path) {
            continue;
        }
        writes.insert(path, (note_to_markdown(note), note.title.clone()));
    }

    // A path that receives a write, or belongs to an active note, must never be removed.
    for path in writes.keys() {
        removes.remove(path);
    }
    for path in fresh_paths.values() {
        removes.remove(path);
    }

    let imported_paths: HashSet<String> = plan.imported.iter().map(|s| s.path.clone()).collect();
    let mut exported: Vec<VaultSummary> = writes
        .iter()
        .map(|(path, (_, title))| VaultSummary {
            path: path.clone(),
            title: title.clone(),
            reason: if imported_paths.contains(path) { "Normalised in vault".into() } else { "Saved from Keystone".into() },
        })
        .collect();
    exported.sort_by(|a, b| a.path.cmp(&b.path));
    plan.exported = exported;
    plan.writes = writes
        .into_iter()
        .map(|(path, (content, _))| VaultWrite { path, content })
        .collect();
    plan.writes.sort_by(|a, b| a.path.cmp(&b.path));
    plan.remove_paths = removes.into_iter().collect();
    plan.conflicts = conflict_notes;
    plan
}

/// Read every Markdown file under `root`, skipping hidden folders and non-`.md` files.
pub fn collect_vault_files(root: &Path) -> Result<Vec<VaultFile>, String> {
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

/// Resolve a vault-relative path, rejecting absolute paths and `..` traversal.
pub fn safe_vault_path(root: &Path, rel: &str) -> Result<PathBuf, String> {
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

/// Hidden folder inside the vault that keeps files removed by sync, so a mistake can be undone.
pub const VAULT_TRASH_DIR: &str = ".keystone-trash";

/// Move a file that sync wants to remove into `.keystone-trash/<timestamp>/<path>` first.
/// Vault scans skip hidden folders, so trashed files never come back as notes.
fn trash_vault_file(root: &Path, rel: &str, path: &Path) -> Result<(), String> {
    let stamp = std::time::SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis())
        .unwrap_or(0);
    let backup = safe_vault_path(root, &format!("{VAULT_TRASH_DIR}/{stamp}/{rel}"))?;
    if let Some(parent) = backup.parent() {
        fs::create_dir_all(parent).map_err(|e| format!("Could not back up {} before removing it: {e}", rel))?;
    }
    let bytes = fs::read(path).map_err(|e| format!("Could not back up {} before removing it: {e}", rel))?;
    fs::write(&backup, bytes).map_err(|e| format!("Could not back up {} before removing it: {e}", rel))?;
    Ok(())
}

/// Apply a sync plan to a real folder: back up then remove stale files, then write new Markdown.
pub fn apply_vault_plan(root: &Path, plan: &VaultPlan) -> Result<(), String> {
    for rel in &plan.remove_paths {
        let path = safe_vault_path(root, rel)?;
        if path.exists() {
            trash_vault_file(root, rel, &path)?;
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

/// Two-way sync between a workspace and an Obsidian vault folder on disk.
pub fn sync_vault_folder(ws: &mut Workspace, root: &Path, now_ms: u64) -> Result<VaultPlan, String> {
    if !root.is_dir() {
        return Err(format!("Vault folder not found: {}", root.display()));
    }
    let files = collect_vault_files(root)?;
    let plan = plan_vault_sync(ws, &files, now_ms);
    apply_vault_plan(root, &plan)?;
    Ok(plan)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::model::{OnboardingInput, ScienceRoute, Tier, Workspace};

    fn ws() -> Workspace {
        let mut ws = Workspace::new("dev-a", 1_000_000);
        ws.complete_onboarding(
            &OnboardingInput {
                name: "Sam".into(),
                year_group: "Year 11".into(),
                exam_date: "2027-05-17".into(),
                maths_tier: Tier::Higher,
                science_route: ScienceRoute::Combined,
                science_tier: Tier::Foundation,
                english_lit: true,
                options: vec!["history".into()],
                daily_goal: Some(20),
                exam_boards: Default::default(),
                set_texts: Default::default(),
                blank: false,
            },
            1_000_000,
        )
        .unwrap();
        ws
    }

    fn files_from(writes: &[VaultWrite], mtime_ms: u64) -> Vec<VaultFile> {
        writes.iter().map(|w| VaultFile { path: w.path.clone(), content: w.content.clone(), mtime_ms }).collect()
    }

    #[test]
    fn initial_export_then_idempotent() {
        let mut w = ws();
        let plan = plan_vault_sync(&mut w, &[], 2_000_000);
        assert!(!plan.exported.is_empty());
        assert_eq!(plan.exported.len(), w.notes.iter().filter(|n| !n.deleted).count());
        assert!(plan.writes.iter().all(|wr| wr.path.ends_with(".md") && wr.content.starts_with("---\n")));
        assert!(plan.exported.iter().any(|e| e.path == "unit-maps/maths-unit-map.md"));

        // Next sync with those files: everything is unchanged.
        let files = files_from(&plan.writes, 2_000_000);
        let plan2 = plan_vault_sync(&mut w, &files, 3_000_000);
        assert_eq!(plan2.exported.len(), 0);
        assert_eq!(plan2.imported.len(), 0);
        assert_eq!(plan2.unchanged, files.len());
    }

    #[test]
    fn newer_vault_edit_is_imported() {
        let mut w = ws();
        let plan = plan_vault_sync(&mut w, &[], 2_000_000);
        let mut files = files_from(&plan.writes, 2_000_000);
        let target = files.iter().position(|f| f.path == "unit-maps/history-unit-map.md").unwrap();
        let note_updated = w.notes.iter().find(|n| n.title == "History — unit map").unwrap().updated_at;
        files[target].content = files[target].content.replace("**Specification:**", "- [x] Added from Obsidian\n\n**Specification:**");
        files[target].mtime_ms = note_updated + 60_000;
        let before = w.notes.iter().find(|n| n.title == "History — unit map").unwrap().clone();
        let plan2 = plan_vault_sync(&mut w, &files, 5_000_000);
        assert_eq!(plan2.imported.len(), 1);
        assert_eq!(plan2.imported[0].path, "unit-maps/history-unit-map.md");
        let after = w.notes.iter().find(|n| n.id == before.id).unwrap();
        assert!(after.body.contains("Added from Obsidian"));
        assert!(after.rev > before.rev);
        // The edited file sits at the same path and is not immediately rewritten.
        assert!(plan2.remove_paths.is_empty());
        assert!(!plan2.exported.iter().any(|e| e.path == "unit-maps/history-unit-map.md"));
    }

    #[test]
    fn newer_app_edit_replaces_older_vault_file() {
        let mut w = ws();
        let plan = plan_vault_sync(&mut w, &[], 2_000_000);
        let files = files_from(&plan.writes, 2_000_000);
        let note = w.notes.iter().find(|n| n.title == "History — unit map").unwrap().clone();
        w.upsert_note(
            &crate::model::NoteInput {
                id: Some(note.id.clone()),
                title: note.title.clone(),
                body: "Brand new app body [[Start here — how Keystone works]]".into(),
                folder: Some(note.folder.clone()),
                tags: Some(note.tags.clone()),
            },
            4_000_000,
        )
        .unwrap();
        let plan2 = plan_vault_sync(&mut w, &files, 4_100_000);
        assert!(plan2.exported.iter().any(|e| e.path == "unit-maps/history-unit-map.md"));
        let written = plan2.writes.iter().find(|wr| wr.path == "unit-maps/history-unit-map.md").unwrap();
        assert!(written.content.contains("Brand new app body"));
        assert_eq!(plan2.imported.len(), 0);
    }

    #[test]
    fn new_plain_markdown_is_imported_and_normalised() {
        let mut w = ws();
        let before = w.notes.len();
        let file = VaultFile {
            path: "My Notes/Photosynthesis Summary.md".into(),
            content: "# Photosynthesis Summary\n\nCarbon dioxide + water → glucose + oxygen. #biology #paper-1\n\nLinks to [[History — unit map]].".into(),
            mtime_ms: 500_000,
        };
        let plan = plan_vault_sync(&mut w, &[file], 6_000_000);
        assert_eq!(w.notes.len(), before + 1);
        let note = w.notes.last().unwrap();
        assert_eq!(note.title, "Photosynthesis Summary");
        assert_eq!(note.folder, "my-notes");
        assert!(note.tags.contains(&"paper-1".to_string()));
        assert_eq!(plan.imported.len(), 1);
        // Unknown file was rewritten with frontmatter; old path removed if the slug differs.
        assert_eq!(plan.remove_paths, vec!["My Notes/Photosynthesis Summary.md".to_string()]);
        let exported = plan.writes.iter().find(|wr| wr.path == "my-notes/photosynthesis-summary.md").expect("canonical export");
        assert!(exported.content.contains("keystone_id: note-"));
        // Second sync with exported files is stable.
        let files = files_from(&plan.writes, 6_000_000);
        let plan2 = plan_vault_sync(&mut w, &files, 6_100_000);
        assert_eq!(plan2.imported.len(), 0);
        assert_eq!(plan2.exported.len(), 0);
        assert_eq!(plan2.unchanged, files.len());
    }

    #[test]
    fn tombstone_removes_vault_file() {
        let mut w = ws();
        let plan = plan_vault_sync(&mut w, &[], 2_000_000);
        let files = files_from(&plan.writes, 2_000_000);
        let note = w.notes.iter().find(|n| n.title == "History — unit map").unwrap().clone();
        w.delete_note(&note.id, 3_000_000).unwrap();
        let plan2 = plan_vault_sync(&mut w, &files, 3_100_000);
        assert!(plan2.remove_paths.contains(&"unit-maps/history-unit-map.md".to_string()));
        assert!(!plan2.writes.iter().any(|wr| wr.path == "unit-maps/history-unit-map.md"));
    }

    #[test]
    fn title_collisions_get_distinct_paths() {
        let mut w = ws();
        let a = w.upsert_note(&crate::model::NoteInput { title: "Cells".into(), body: "A".into(), ..Default::default() }, 10_000_000).unwrap();
        let b = w.upsert_note(&crate::model::NoteInput { title: "Cells".into(), body: "B".into(), ..Default::default() }, 10_000_001).unwrap();
        let paths = compute_note_paths(&w.notes);
        let pa = paths.get(&a.id).unwrap();
        let pb = paths.get(&b.id).unwrap();
        assert_ne!(pa, pb);
        assert_eq!(pa, "cells.md");
        assert!(pb.starts_with("cells-") && pb.ends_with(".md"));
    }

    #[test]
    fn hidden_and_non_markdown_files_are_ignored() {
        assert!(normalize_vault_path(".obsidian/workspace.md").is_none());
        assert!(normalize_vault_path("notes/.hidden.md").is_none());
        assert!(normalize_vault_path("image.png").is_none());
        assert_eq!(normalize_vault_path("./notes\\a.md").unwrap(), "notes/a.md");
    }

    #[test]
    fn folder_sync_roundtrip_reads_and_writes_disk() {
        let mut w = ws();
        let real_now = std::time::SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_millis() as u64).unwrap_or(2_000_000);
        let root = std::env::temp_dir().join(format!("keystone-vault-test-{}-{}", std::process::id(), real_now));
        let _ = fs::remove_dir_all(&root);
        fs::create_dir_all(&root).unwrap();

        // First sync exports starter notes to disk. Notes are stamped ten minutes ago so a later edit counts as newer.
        let plan = sync_vault_folder(&mut w, &root, real_now.saturating_sub(600_000)).unwrap();
        assert!(plan.exported.iter().any(|e| e.path == "unit-maps/maths-unit-map.md"));
        let maths_path = root.join("unit-maps/maths-unit-map.md");
        assert!(maths_path.is_file());

        // Edit one file the way Obsidian would, then sync again: the vault edit wins and lands in the workspace.
        let original = fs::read_to_string(&maths_path).unwrap();
        fs::write(&maths_path, format!("{original}\n- [ ] Added from Obsidian\n")).unwrap();
        let plan2 = sync_vault_folder(&mut w, &root, real_now + 50).unwrap();
        assert!(plan2.imported.iter().any(|i| i.path == "unit-maps/maths-unit-map.md"));
        let note = w.notes.iter().find(|n| n.title == "Maths — unit map").unwrap();
        assert!(note.body.contains("Added from Obsidian"));

        // Deleting a note in Keystone moves its vault file into the hidden trash folder first.
        let maths_id = w.notes.iter().find(|n| n.title == "Maths — unit map").unwrap().id.clone();
        w.delete_note(&maths_id, real_now + 100).unwrap();
        let plan3 = sync_vault_folder(&mut w, &root, real_now + 200).unwrap();
        assert!(plan3.remove_paths.contains(&"unit-maps/maths-unit-map.md".to_string()));
        assert!(!maths_path.exists());
        let mut backed_up = false;
        for entry in fs::read_dir(root.join(VAULT_TRASH_DIR)).unwrap().flatten() {
            let candidate = entry.path().join("unit-maps/maths-unit-map.md");
            if candidate.is_file() {
                backed_up = true;
                assert!(fs::read_to_string(candidate).unwrap().contains("Added from Obsidian"));
            }
        }
        assert!(backed_up, "removed vault files must be kept in .keystone-trash");
        // Trashed copies are hidden from later syncs and never come back as notes.
        let plan4 = sync_vault_folder(&mut w, &root, real_now + 300).unwrap();
        assert!(plan4.imported.is_empty());

        // Path traversal is rejected before anything touches the filesystem.
        assert!(safe_vault_path(&root, "../escape.md").is_err());
        assert!(safe_vault_path(&root, "notes/../../escape.md").is_err());
        let _ = fs::remove_dir_all(&root);
    }
}

