//! Thin wasm-bindgen adapter around `keystone-core`.
//!
//! The JavaScript client talks to one stateful `Engine` through a JSON command
//! boundary. All study logic stays in Rust.

use keystone_core::ai::{build_messages, parse_generated_cards};
use keystone_core::sync::{records_from_workspace, workspace_id};
use keystone_core::{
    export_bundle_json, import_bundle_json, merge_records as merge_sync_records,
    plan_vault_sync, CardInput, DeckInput, NoteInput, OnboardingInput,
    RagInput, SyncRecord, TaskInput, VaultFile, Workspace,
};
use serde_json::{json, Value};
use std::collections::BTreeMap;
use wasm_bindgen::prelude::*;

// Serialize directly into the reply string. Building a `json!` Value first would copy
// the whole workspace into an intermediate JSON tree on every command.
#[derive(serde::Serialize)]
struct OkWithState<'a> {
    ok: bool,
    data: Value,
    state: &'a Workspace,
}

#[derive(serde::Serialize)]
struct OkData {
    ok: bool,
    data: Value,
}

#[derive(serde::Serialize)]
struct ErrReply<'a> {
    ok: bool,
    error: &'a str,
}

fn envelope_ok(ws: Option<&Workspace>, data: Value) -> String {
    let encoded = match ws {
        Some(ws) => serde_json::to_string(&OkWithState { ok: true, data, state: ws }),
        None => serde_json::to_string(&OkData { ok: true, data }),
    };
    encoded.unwrap_or_else(|e| envelope_err(&format!("Could not encode reply: {e}")))
}

fn envelope_err(message: &str) -> String {
    serde_json::to_string(&ErrReply { ok: false, error: message })
        .unwrap_or_else(|_| "{\"ok\":false,\"error\":\"Could not encode error.\"}".to_string())
}

fn parse_value<T: serde::de::DeserializeOwned>(value: Option<&Value>, what: &str) -> Result<T, String> {
    let value = value.ok_or_else(|| format!("Missing {what}."))?;
    // Borrow the JSON value instead of cloning it first.
    T::deserialize(value).map_err(|e| format!("Invalid {what}: {e}"))
}

fn opt_string(args: &Value, key: &str) -> Option<String> {
    args.get(key).and_then(|v| v.as_str()).map(|s| s.to_string()).filter(|s| !s.trim().is_empty())
}

#[wasm_bindgen]
pub struct Engine {
    ws: Workspace,
}

#[wasm_bindgen]
impl Engine {
    #[wasm_bindgen(constructor)]
    pub fn new(device_id: &str, now_ms: f64) -> Engine {
        Engine { ws: Workspace::new(device_id, now_ms.max(0.0) as u64) }
    }

    #[wasm_bindgen(js_name = fromJson)]
    pub fn from_json(state_json: &str, device_id: &str, now_ms: f64) -> Result<Engine, JsValue> {
        Workspace::load_state(state_json, device_id, now_ms.max(0.0) as u64)
            .map(|ws| Engine { ws })
            .map_err(|e| JsValue::from_str(&e))
    }

    #[wasm_bindgen(js_name = stateJson)]
    pub fn state_json(&self) -> String {
        serde_json::to_string(&self.ws).unwrap_or_else(|_| "{}".to_string())
    }

    /// Run a command. Returns `{ok, data?, state?, error?}` as JSON.
    pub fn call(&mut self, cmd: &str, args_json: &str, now_ms: f64) -> String {
        let now = if now_ms.is_finite() && now_ms > 0.0 { now_ms as u64 } else { 0 };
        let args: Value = if args_json.trim().is_empty() {
            json!({})
        } else {
            match serde_json::from_str::<Value>(args_json) {
                Ok(v) => v,
                Err(e) => return envelope_err(&format!("Invalid command arguments: {e}")),
            }
        };
        match self.dispatch(cmd, &args, now) {
            Ok((data, mutated)) => {
                if mutated {
                    envelope_ok(Some(&self.ws), data)
                } else {
                    envelope_ok(None, data)
                }
            }
            Err(message) => envelope_err(&message),
        }
    }
}

impl Engine {
    fn dispatch(&mut self, cmd: &str, args: &Value, now: u64) -> Result<(Value, bool), String> {
        match cmd {
            "complete_onboarding" | "update_profile" => {
                let raw = args.get("input").unwrap_or(args);
                let input: OnboardingInput = parse_value(Some(raw), "profile input")?;
                let profile = self.ws.complete_onboarding(&input, now)?;
                Ok((json!({ "profile": profile }), true))
            }
            "set_daily_goal" => {
                let goal = args.get("goal").and_then(|v| v.as_u64()).ok_or("Missing goal.")? as u32;
                self.ws.set_daily_goal(goal, now)?;
                Ok((json!({ "goal": goal.clamp(5, 200) }), true))
            }
            "update_profile_name" => {
                let name = args.get("name").and_then(|v| v.as_str()).ok_or("Missing name.")?;
                let profile = self.ws.set_profile_name(name, now)?;
                Ok((json!({ "profile": profile }), true))
            }
            "refresh_study_material" => {
                self.ws.refresh_study_material(now);
                Ok((json!(null), true))
            }
            "set_profile_prefs" => {
                let boards: BTreeMap<String, String> = match args.get("exam_boards") {
                    Some(v) => parse_value(Some(v), "exam boards")?,
                    None => BTreeMap::new(),
                };
                let texts: Vec<String> = match args.get("set_texts") {
                    Some(v) => parse_value(Some(v), "set texts")?,
                    None => Vec::new(),
                };
                let profile = self.ws.set_profile_prefs(boards, texts, now)?;
                Ok((json!({ "profile": profile }), true))
            }
            "get_state" => Ok((json!(null), false)),
            "upsert_deck" => {
                let input: DeckInput = parse_value(args.get("input").or(Some(args)), "deck")?;
                let deck = self.ws.upsert_deck(&input, now)?;
                Ok((json!({ "deck": deck }), true))
            }
            "delete_deck" => {
                let deck_id = args.get("deck_id").and_then(|v| v.as_str()).ok_or("Missing deck_id.")?;
                self.ws.delete_deck(deck_id, now)?;
                Ok((json!(null), true))
            }
            "upsert_card" => {
                let input: CardInput = parse_value(args.get("input").or(Some(args)), "card")?;
                let card = self.ws.upsert_card(&input, now)?;
                Ok((json!({ "card": card }), true))
            }
            "delete_card" => {
                let card_id = args.get("card_id").and_then(|v| v.as_str()).ok_or("Missing card_id.")?;
                self.ws.delete_card(card_id, now)?;
                Ok((json!(null), true))
            }
            "review_card" => {
                let card_id = args.get("card_id").and_then(|v| v.as_str()).ok_or("Missing card_id.")?;
                let rating = args.get("rating").and_then(|v| v.as_u64()).ok_or("Missing rating.")? as u8;
                let log = self.ws.review_card(card_id, rating, now)?;
                Ok((json!({ "log": log }), true))
            }
            "undo_review" => {
                let card_id = args.get("card_id").and_then(|v| v.as_str()).ok_or("Missing card_id.")?;
                self.ws.undo_last_review(card_id, now)?;
                Ok((json!(null), true))
            }
            "study_queue" => {
                let deck_id = opt_string(args, "deck_id");
                let subject_id = opt_string(args, "subject_id");
                let limit = args.get("limit").and_then(|v| v.as_u64()).unwrap_or(30).min(200) as usize;
                let queue = self.ws.study_queue(deck_id.as_deref(), subject_id.as_deref(), limit, now);
                Ok((json!({ "queue": queue }), false))
            }
            "card_previews" => {
                let card_id = args.get("card_id").and_then(|v| v.as_str()).ok_or("Missing card_id.")?;
                let card = self.ws.cards.iter().find(|c| c.id == card_id && !c.deleted).ok_or("Card not found.")?;
                let previews = keystone_core::srs::previews(card, now);
                Ok((json!({ "previews": previews }), false))
            }
            "import_anki_tsv" => {
                let deck_id = args.get("deck_id").and_then(|v| v.as_str()).ok_or("Missing deck_id.")?;
                let text = args.get("text").and_then(|v| v.as_str()).ok_or("Missing text.")?;
                let count = self.ws.import_anki_tsv(deck_id, text, now)?;
                Ok((json!({ "count": count }), true))
            }
            "export_anki_tsv" => {
                let deck_id = opt_string(args, "deck_id");
                let subject_id = opt_string(args, "subject_id");
                let tsv = self.ws.export_anki_tsv(deck_id.as_deref(), subject_id.as_deref());
                Ok((json!({ "tsv": tsv }), false))
            }
            "upsert_note" => {
                let input: NoteInput = parse_value(args.get("input").or(Some(args)), "note")?;
                let note = self.ws.upsert_note(&input, now)?;
                Ok((json!({ "note": note }), true))
            }
            "delete_note" => {
                let note_id = args.get("note_id").and_then(|v| v.as_str()).ok_or("Missing note_id.")?;
                self.ws.delete_note(note_id, now)?;
                Ok((json!(null), true))
            }
            "links_for" => {
                let note_id = args.get("note_id").and_then(|v| v.as_str()).ok_or("Missing note_id.")?;
                let links = self.ws.links_for(note_id)?;
                Ok((json!({ "links": links }), false))
            }
            "upsert_task" => {
                let input: TaskInput = parse_value(args.get("input").or(Some(args)), "task")?;
                let task = self.ws.upsert_task(&input, now)?;
                Ok((json!({ "task": task }), true))
            }
            "set_task_done" => {
                let task_id = args.get("task_id").and_then(|v| v.as_str()).ok_or("Missing task_id.")?;
                let done = args.get("done").and_then(|v| v.as_bool()).ok_or("Missing done.")?;
                let task = self.ws.set_task_done(task_id, done, now)?;
                Ok((json!({ "task": task }), true))
            }
            "delete_task" => {
                let task_id = args.get("task_id").and_then(|v| v.as_str()).ok_or("Missing task_id.")?;
                self.ws.delete_task(task_id, now)?;
                Ok((json!(null), true))
            }
            "upsert_rag" => {
                let input: RagInput = parse_value(args.get("input").or(Some(args)), "RAG mark")?;
                let mark = self.ws.upsert_rag(&input, now)?;
                Ok((json!({ "mark": mark }), true))
            }
            "analytics" => {
                let tz = args.get("tz_offset_minutes").and_then(|v| v.as_i64()).unwrap_or(0) as i32;
                let analytics = self.ws.analytics(now, tz);
                Ok((json!({ "analytics": analytics }), false))
            }
            "plan_vault_sync" => {
                let files: Vec<VaultFile> = parse_value(args.get("files"), "vault files")?;
                let plan = plan_vault_sync(&mut self.ws, &files, now);
                Ok((json!({ "plan": plan }), true))
            }
            "bundle_export" => {
                let content = export_bundle_json(&self.ws, now)?;
                let count = records_from_workspace(&self.ws).len();
                let date = keystone_core::util::local_date_key(now, 0);
                Ok((json!({ "content": content, "count": count, "filename": format!("keystone-handoff-{date}.keystone") }), false))
            }
            "bundle_import" => {
                let content = args.get("content").and_then(|v| v.as_str()).ok_or("Missing handoff file content.")?;
                let summary = import_bundle_json(&mut self.ws, content)?;
                Ok((json!({ "summary": summary }), true))
            }
            "sync_records" => {
                let records = records_from_workspace(&self.ws);
                Ok((json!({ "records": records }), false))
            }
            "docs_list" => {
                // Includes tombstones so clients can tell “never stored” from “deleted everywhere”.
                let kind = opt_string(args, "kind");
                let docs: Vec<&keystone_core::Doc> = self
                    .ws
                    .docs
                    .iter()
                    .filter(|d| kind.as_deref().map(|k| d.kind == k).unwrap_or(true))
                    .collect();
                Ok((json!({ "docs": docs }), false))
            }
            "doc_set" => {
                let id = args.get("id").and_then(|v| v.as_str()).ok_or("Missing document id.")?;
                let kind = args.get("kind").and_then(|v| v.as_str()).ok_or("Missing document kind.")?;
                let data = args.get("data").cloned().unwrap_or(Value::Null);
                let doc = self.ws.set_doc(id, kind, data, now)?;
                Ok((json!({ "doc": doc }), true))
            }
            "doc_delete" => {
                let id = args.get("id").and_then(|v| v.as_str()).ok_or("Missing document id.")?;
                self.ws.delete_doc(id, now)?;
                Ok((json!(null), true))
            }
            "merge_records" => {
                let records: Vec<SyncRecord> = parse_value(args.get("records"), "sync records")?;
                let summary = merge_sync_records(&mut self.ws, &records);
                Ok((json!({ "summary": summary }), true))
            }
            other => Err(format!("Unknown command '{other}'.")),
        }
    }
}

#[wasm_bindgen(js_name = catalogJson)]
pub fn catalog_json() -> String {
    serde_json::to_string(keystone_core::catalog_ref()).unwrap_or_else(|_| "[]".to_string())
}

#[wasm_bindgen(js_name = appVersion)]
pub fn app_version() -> String {
    keystone_core::VERSION.to_string()
}

#[wasm_bindgen(js_name = workspaceId)]
pub fn workspace_id_js(code: &str) -> String {
    workspace_id(code)
}

#[wasm_bindgen(js_name = buildAiMessages)]
pub fn build_ai_messages_js(kind: &str, payload_json: &str) -> Result<String, JsValue> {
    let payload: Value = serde_json::from_str(if payload_json.trim().is_empty() { "{}" } else { payload_json })
        .map_err(|e| JsValue::from_str(&format!("Invalid AI payload: {e}")))?;
    let messages = build_messages(kind, &payload).map_err(|e| JsValue::from_str(&e))?;
    serde_json::to_string(&messages).map_err(|e| JsValue::from_str(&e.to_string()))
}

#[wasm_bindgen(js_name = parseGeneratedCards)]
pub fn parse_generated_cards_js(text: &str) -> Result<String, JsValue> {
    let cards = parse_generated_cards(text).map_err(|e| JsValue::from_str(&e))?;
    serde_json::to_string(&cards).map_err(|e| JsValue::from_str(&e.to_string()))
}
