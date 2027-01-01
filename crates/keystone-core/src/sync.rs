//! CRDT records and handoff bundles.

use crate::model::{Card, Deck, Doc, Entity, Note, Profile, RagMark, ReviewLog, Task, Workspace};
use crate::rev::Rev;
use crate::util::hex_encode;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use sha2::{Digest, Sha256};
use std::collections::HashSet;

pub const BUNDLE_FORMAT: &str = "keystone-handoff";
pub const BUNDLE_VERSION: u32 = 1;

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct SyncRecord {
    pub key: String,
    pub kind: String,
    pub id: String,
    pub rev: Rev,
    #[serde(default)]
    pub deleted: bool,
    pub data: Value,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
pub struct MergeSummary {
    pub received: usize,
    pub applied: usize,
    pub ignored: usize,
    pub applied_keys: Vec<String>,
    pub errors: Vec<String>,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct HandoffBundle {
    pub format: String,
    pub version: u32,
    pub exported_at: u64,
    pub source_device: String,
    pub records: Vec<SyncRecord>,
}

fn record<T: Serialize + Entity>(kind: &str, item: &T) -> Result<SyncRecord, String> {
    let data = serde_json::to_value(item).map_err(|e| format!("Could not encode record: {e}"))?;
    let id = item.entity_id().to_string();
    Ok(SyncRecord {
        key: format!("{kind}/{id}"),
        kind: kind.to_string(),
        id,
        rev: item.entity_rev().clone(),
        deleted: false, // overwritten below where needed
        data,
    })
}

fn record_with_deleted<T: Serialize + Entity>(kind: &str, item: &T, deleted: bool) -> Result<SyncRecord, String> {
    let mut rec = record(kind, item)?;
    rec.deleted = deleted;
    Ok(rec)
}

/// Convert the whole workspace (including tombstones) into CRDT records.
pub fn records_from_workspace(ws: &Workspace) -> Vec<SyncRecord> {
    let mut out: Vec<SyncRecord> = Vec::new();
    let mut push = |r: Result<SyncRecord, String>| {
        if let Ok(rec) = r {
            out.push(rec);
        }
    };
    if let Some(p) = &ws.profile {
        push(record_with_deleted("profile", p, p.deleted));
    }
    for d in &ws.decks {
        push(record_with_deleted("deck", d, d.deleted));
    }
    for c in &ws.cards {
        push(record_with_deleted("card", c, c.deleted));
    }
    for n in &ws.notes {
        push(record_with_deleted("note", n, n.deleted));
    }
    for t in &ws.tasks {
        push(record_with_deleted("task", t, t.deleted));
    }
    for l in &ws.review_logs {
        push(record_with_deleted("log", l, l.deleted));
    }
    for r in &ws.rag_marks {
        push(record_with_deleted("rag", r, r.deleted));
    }
    for d in &ws.docs {
        push(record_with_deleted("doc", d, d.deleted));
    }
    out.sort_by(|a, b| a.key.cmp(&b.key));
    out
}

fn merge_vec<T: Entity + Serialize + for<'de> Deserialize<'de>>(
    vec: &mut Vec<T>,
    rec: &SyncRecord,
    summary: &mut MergeSummary,
) {
    // Deserialize straight from the borrowed JSON value: no deep clone per record.
    let mut incoming: T = match <T as serde::Deserialize>::deserialize(&rec.data) {
        Ok(v) => v,
        Err(e) => {
            summary.errors.push(format!("{}: {e}", rec.key));
            summary.ignored += 1;
            return;
        }
    };
    *incoming.entity_rev_mut() = rec.rev.clone();
    let incoming_id = incoming.entity_id().to_string();
    if let Some(existing) = vec.iter_mut().find(|e| e.entity_id() == incoming_id) {
        if rec.rev > *existing.entity_rev() {
            *existing = incoming;
            summary.applied += 1;
            summary.applied_keys.push(rec.key.clone());
        } else {
            summary.ignored += 1;
        }
    } else {
        vec.push(incoming);
        summary.applied += 1;
        summary.applied_keys.push(rec.key.clone());
    }
}

/// Merge remote records into the workspace. Commutative, associative, idempotent.
pub fn merge_records(ws: &mut Workspace, incoming: &[SyncRecord]) -> MergeSummary {
    let mut summary = MergeSummary { received: incoming.len(), ..Default::default() };

    for rec in incoming {
        // Absorb remote time even for records we ignore or do not understand yet.
        ws.clock.observe(&rec.rev);

        match rec.kind.as_str() {
            "profile" => {
                let mut p: Profile = match <Profile as serde::Deserialize>::deserialize(&rec.data) {
                    Ok(v) => v,
                    Err(e) => {
                        summary.errors.push(format!("{}: {e}", rec.key));
                        summary.ignored += 1;
                        continue;
                    }
                };
                p.rev = rec.rev.clone();
                match &ws.profile {
                    Some(existing) if rec.rev <= existing.rev => summary.ignored += 1,
                    _ => {
                        ws.profile = Some(p);
                        summary.applied += 1;
                        summary.applied_keys.push(rec.key.clone());
                    }
                }
            }
            "deck" => merge_vec::<Deck>(&mut ws.decks, rec, &mut summary),
            "card" => merge_vec::<Card>(&mut ws.cards, rec, &mut summary),
            "note" => merge_vec::<Note>(&mut ws.notes, rec, &mut summary),
            "task" => merge_vec::<Task>(&mut ws.tasks, rec, &mut summary),
            "log" => merge_vec::<ReviewLog>(&mut ws.review_logs, rec, &mut summary),
            "rag" => merge_vec::<RagMark>(&mut ws.rag_marks, rec, &mut summary),
            "doc" => merge_vec::<Doc>(&mut ws.docs, rec, &mut summary),
            _ => {
                // Forward compatibility: unknown record kinds are ignored, never fatal.
                summary.ignored += 1;
            }
        }
    }
    summary
}

/// RAG marks sync like every other entity and merge newest-wins.
#[cfg(test)]
#[test]
fn rag_marks_merge_newest_wins() {
    use crate::model::RagInput;
    let mut a = Workspace::new("a", 1_000);
    let mut b = Workspace::new("b", 1_000);
    let input = RagInput {
        subject_id: "biology".into(),
        paper_id: "biology-p1".into(),
        topic_id: "bio-b4-1".into(),
        subtopic_id: "bio-01".into(),
        status: crate::model::RagStatus::Amber,
        note: None,
    };
    a.upsert_rag(&input, 2_000).unwrap();
    let newer = crate::model::RagStatus::Green;
    b.upsert_rag(&RagInput { status: newer, ..input.clone() }, 5_000).unwrap();
    let merged_into_a = merge_records(&mut a, &records_from_workspace(&b));
    assert_eq!(merged_into_a.applied, 1);
    assert_eq!(a.rag_marks.len(), 1);
    assert_eq!(a.rag_marks[0].status, crate::model::RagStatus::Green);
    // Converges both ways: the older mark does not overwrite the newer one.
    let merged_into_b = merge_records(&mut b, &records_from_workspace(&a));
    assert_eq!(merged_into_b.applied, 0);
    assert_eq!(b.rag_marks[0].status, crate::model::RagStatus::Green);
}

/// Docs merge like every other entity: newest revision wins, tombstones stick, and
/// two devices converge after swapping records in either order.
#[cfg(test)]
#[test]
fn docs_merge_offline_edits_and_tombstones() {
    let mut a = Workspace::new("a", 1_000);
    let mut b = Workspace::new("b", 1_000);
    // Both devices write different documents while offline.
    a.set_doc("calendar", "calendar", serde_json::json!({"events": ["maths"]}), 2_000).unwrap();
    a.set_doc("store-item:history:one", "store-item", serde_json::json!({"id": "one", "at": 10}), 2_100).unwrap();
    b.set_doc("store-item:history:two", "store-item", serde_json::json!({"id": "two", "at": 20}), 2_200).unwrap();
    let recs_a = records_from_workspace(&a);
    let recs_b = records_from_workspace(&b);
    merge_records(&mut a, &recs_b);
    merge_records(&mut b, &recs_a);
    assert_eq!(a.docs.len(), 3);
    let state_a = serde_json::to_string(&records_from_workspace(&a)).unwrap();
    let state_b = serde_json::to_string(&records_from_workspace(&b)).unwrap();
    assert_eq!(state_a, state_b, "both devices converge on the same documents");
    // A newer edit on one device wins after sync; the older copy cannot overwrite it.
    b.set_doc("calendar", "calendar", serde_json::json!({"events": ["physics"]}), 3_000).unwrap();
    merge_records(&mut a, &records_from_workspace(&b));
    assert_eq!(a.doc("calendar").unwrap().data["events"][0], "physics");
    let stale = records_from_workspace(&a);
    merge_records(&mut b, &stale);
    assert_eq!(b.doc("calendar").unwrap().data["events"][0], "physics");
    // A delete leaves a tombstone that survives older records and syncs to peers.
    b.delete_doc("calendar", 4_000).unwrap();
    assert!(b.doc("calendar").is_none());
    merge_records(&mut a, &records_from_workspace(&b));
    assert!(a.doc("calendar").is_none());
    let after_delete = records_from_workspace(&b);
    merge_records(&mut a, &after_delete);
    assert!(a.docs.iter().find(|d| d.id == "calendar").unwrap().deleted);
    // Unknown doc data stays intact: the core never reads or reshapes it.
    assert_eq!(a.doc("store-item:history:two").unwrap().data["at"], 20);
}

/// Workspace id derived from a sync code. The server only ever sees this hash.
pub fn workspace_id(code: &str) -> String {
    let code = code.trim();
    let mut hasher = Sha256::new();
    hasher.update(b"keystone-workspace-v1:");
    hasher.update(code.as_bytes());
    hex_encode(&hasher.finalize())
}

pub fn export_bundle(ws: &Workspace, now_ms: u64) -> HandoffBundle {
    HandoffBundle {
        format: BUNDLE_FORMAT.to_string(),
        version: BUNDLE_VERSION,
        exported_at: now_ms,
        source_device: ws.device_id.clone(),
        records: records_from_workspace(ws),
    }
}

pub fn export_bundle_json(ws: &Workspace, now_ms: u64) -> Result<String, String> {
    serde_json::to_string(&export_bundle(ws, now_ms)).map_err(|e| format!("Could not create handoff file: {e}"))
}

pub fn import_bundle_json(ws: &mut Workspace, json: &str) -> Result<MergeSummary, String> {
    let bundle: HandoffBundle = serde_json::from_str(json).map_err(|_| "That file is not a valid Keystone handoff bundle.".to_string())?;
    if bundle.format != BUNDLE_FORMAT {
        return Err("That file is not a Keystone handoff bundle.".into());
    }
    if bundle.version > BUNDLE_VERSION {
        return Err("This handoff bundle was made by a newer version of Keystone.".into());
    }
    if bundle.records.len() > 20_000 {
        return Err("This handoff bundle is too large.".into());
    }
    Ok(merge_records(ws, &bundle.records))
}

/// Convenience for callers that only need a quick uniqueness check.
pub fn unique_keys(records: &[SyncRecord]) -> usize {
    let set: HashSet<&str> = records.iter().map(|r| r.key.as_str()).collect();
    set.len()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::model::{OnboardingInput, ScienceRoute, Tier};

    fn input() -> OnboardingInput {
        OnboardingInput {
            name: "Alex".into(),
            year_group: "Year 11".into(),
            exam_date: "2027-05-17".into(),
            maths_tier: Tier::Higher,
            science_route: ScienceRoute::Combined,
            science_tier: Tier::Foundation,
            english_lit: true,
            options: vec!["history".into(), "cambridge-national-it".into()],
            daily_goal: Some(20),
            exam_boards: Default::default(),
            set_texts: Default::default(),
            blank: false,
        }
    }

    fn workspace(device: &str, now: u64) -> Workspace {
        let mut ws = Workspace::new(device, now);
        ws.complete_onboarding(&input(), now).unwrap();
        ws
    }

    #[test]
    fn records_merge_and_converge() {
        let mut a = workspace("device-a", 1_000_000);
        let mut b = Workspace::new("device-b", 1_000_000);
        let recs = records_from_workspace(&a);
        let summary = merge_records(&mut b, &recs);
        assert!(summary.applied > 0);
        assert_eq!(b.profile.as_ref().unwrap().name, "Alex");
        assert_eq!(b.cards.len(), a.cards.len());
        // Idempotent.
        let again = merge_records(&mut b, &recs);
        assert_eq!(again.applied, 0);
        assert_eq!(again.ignored, recs.len());

        // Concurrent edits on two devices; both apply each other's records.
        let card_a = a.cards.iter().find(|c| c.subject_id.as_deref() == Some("history")).unwrap().clone();
        let card_b = b.cards.iter().find(|c| c.subject_id.as_deref() == Some("history")).unwrap().clone();
        a.review_card(&card_a.id, 4, 2_000_000).unwrap();
        b.review_card(&card_b.id, 3, 2_100_000).unwrap();
        let a_recs = records_from_workspace(&a);
        let b_recs = records_from_workspace(&b);
        merge_records(&mut a, &b_recs);
        merge_records(&mut b, &a_recs);
        let state_a = serde_json::to_string(&records_from_workspace(&a)).unwrap();
        let state_b = serde_json::to_string(&records_from_workspace(&b)).unwrap();
        assert_eq!(state_a, state_b, "both devices must converge to identical records");
        let merged_a = a.cards.iter().find(|c| c.id == card_a.id).unwrap();
        let merged_b = b.cards.iter().find(|c| c.id == card_a.id).unwrap();
        assert_eq!(merged_a.state, merged_b.state);
        assert_eq!(merged_a.reps, 1);
    }

    #[test]
    fn same_millisecond_conflict_has_one_deterministic_winner() {
        let mut a = workspace("device-a", 1_000_000);
        let mut b = Workspace::new("device-b", 1_000_000);
        merge_records(&mut b, &records_from_workspace(&a));
        let deck_a = a.decks[0].id.clone();
        let deck_b = b.decks[0].id.clone();
        // Both edit the same deck title at exactly the same wall time.
        a.upsert_deck(&crate::model::DeckInput { id: Some(deck_a.clone()), title: "From A".into(), ..Default::default() }, 5_000_000).unwrap();
        b.upsert_deck(&crate::model::DeckInput { id: Some(deck_b), title: "From B".into(), ..Default::default() }, 5_000_000).unwrap();
        let recs_a = records_from_workspace(&a);
        let recs_b = records_from_workspace(&b);
        merge_records(&mut a, &recs_b);
        merge_records(&mut b, &recs_a);
        let title_a = a.decks.iter().find(|d| d.id == deck_a).unwrap().title.clone();
        let title_b = b.decks.iter().find(|d| d.id == deck_a).unwrap().title.clone();
        assert_eq!(title_a, title_b);
        assert_eq!(title_a, "From B", "device-b wins the deterministic tie-break");
    }

    #[test]
    fn tombstones_propagate_and_unknown_kinds_are_safe() {
        let mut a = workspace("device-a", 1_000_000);
        let mut b = Workspace::new("device-b", 1_000_000);
        merge_records(&mut b, &records_from_workspace(&a));
        let deck = a.decks.iter().find(|d| d.subject_id.as_deref() == Some("history")).unwrap().clone();
        a.delete_deck(&deck.id, 3_000_000).unwrap();
        let mut recs = records_from_workspace(&a);
        recs.push(SyncRecord {
            key: "future/thing".into(),
            kind: "future".into(),
            id: "thing".into(),
            rev: Rev { wall_ms: 9_000_000, counter: 0, device_id: "device-z".into() },
            deleted: false,
            data: serde_json::json!({"hello": "world"}),
        });
        let summary = merge_records(&mut b, &recs);
        assert_eq!(summary.errors.len(), 0);
        assert!(b.decks.iter().find(|d| d.id == deck.id).unwrap().deleted);
        assert!(b.cards.iter().filter(|c| c.deck_id == deck.id).all(|c| c.deleted));
        // A stale push cannot resurrect the deck.
        let old_recs = records_from_workspace(&workspace("device-a", 500_000));
        merge_records(&mut b, &old_recs);
        assert!(b.decks.iter().find(|d| d.id == deck.id).unwrap().deleted);
    }

    #[test]
    fn handoff_bundle_roundtrip() {
        let mut a = workspace("device-a", 1_000_000);
        let mut b = Workspace::new("device-b", 1_000_000);
        a.upsert_task(&crate::model::TaskInput { title: "Revise Pythagoras".into(), subject_id: Some("mathematics".into()), ..Default::default() }, 2_000_000).unwrap();
        let json = export_bundle_json(&a, 2_100_000).unwrap();
        assert!(json.contains("keystone-handoff"));
        let summary = import_bundle_json(&mut b, &json).unwrap();
        assert!(summary.applied > 0);
        assert!(b.tasks.iter().any(|t| t.title == "Revise Pythagoras"));
        assert!(import_bundle_json(&mut b, "{\"format\":\"nope\"}").is_err());
        assert!(import_bundle_json(&mut b, "not json").is_err());
    }

    #[test]
    fn workspace_id_is_stable_and_hashed() {
        let id = workspace_id("ALPHA-BRAVO-CHARLIE");
        assert_eq!(id.len(), 64);
        assert_eq!(id, workspace_id("  ALPHA-BRAVO-CHARLIE  "));
        assert_ne!(id, workspace_id("OTHER-CODE"));
        assert!(!id.contains("ALPHA"));
    }

}
