use axum::extract::State;
use axum::http::{HeaderMap, StatusCode};
use axum::routing::post;
use axum::{Json, Router};
use http_body_util::BodyExt;
use keystone_core::sync::{records_from_workspace, workspace_id};
use keystone_core::{merge_records, NoteInput, Workspace};
use keystone_server::{build_router, normalize_cors_origin, AiConfig, AppState};
use serde_json::{json, Value};
use std::sync::Arc;
use tempfile::TempDir;
use tower::ServiceExt;

fn no_ai() -> AiConfig {
    AiConfig::new("http://127.0.0.1:1/v1", "", "auto", 5)
}

fn app_state(dir: &TempDir, ai: AiConfig) -> AppState {
    AppState::new(dir.path().join("data"), dir.path().join("web"), ai)
}

async fn send(app: &Router, request: axum::http::Request<axum::body::Body>) -> (StatusCode, Value) {
    let response = app.clone().oneshot(request).await.expect("request");
    let status = response.status();
    let bytes = response.into_body().collect().await.expect("body").to_bytes();
    let value = serde_json::from_slice(&bytes).unwrap_or(Value::Null);
    (status, value)
}

fn post_json(path: &str, body: Value) -> axum::http::Request<axum::body::Body> {
    axum::http::Request::builder()
        .method("POST")
        .uri(path)
        .header("content-type", "application/json")
        .body(axum::body::Body::from(body.to_string()))
        .unwrap()
}

async fn auth_token(app: &Router, email: &str) -> String {
    let req = axum::http::Request::builder()
        .method("POST")
        .uri("/api/auth/register")
        .header("content-type", "application/json")
        .header("x-keystone-token", "1")
        .body(axum::body::Body::from(json!({ "name": "AI Tester", "email": email, "password": "longenough1" }).to_string()))
        .unwrap();
    let (status, body) = send(app, req).await;
    assert_eq!(status, StatusCode::OK, "register failed: {body}");
    body["token"].as_str().expect("token").to_string()
}

fn post_auth(path: &str, body: Value, token: &str) -> axum::http::Request<axum::body::Body> {
    axum::http::Request::builder()
        .method("POST")
        .uri(path)
        .header("content-type", "application/json")
        .header("authorization", format!("Bearer {token}"))
        .body(axum::body::Body::from(body.to_string()))
        .unwrap()
}

fn get(path: &str) -> axum::http::Request<axum::body::Body> {
    axum::http::Request::builder().method("GET").uri(path).body(axum::body::Body::empty()).unwrap()
}

#[tokio::test]
async fn health_reports_version_and_ai_status() {
    let dir = TempDir::new().unwrap();
    let app = build_router(app_state(&dir, no_ai()));
    let (status, body) = send(&app, get("/api/health")).await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(body["status"], "ok");
    assert_eq!(body["name"], "keystone");
    assert_eq!(body["version"], env!("CARGO_PKG_VERSION"));
    assert_eq!(body["ai_configured"], false);
    assert_eq!(body["sync"], "ready");
}

#[tokio::test]
async fn sync_push_pull_conflict_and_persistence() {
    let dir = TempDir::new().unwrap();
    let app = build_router(app_state(&dir, no_ai()));
    let ws_id = workspace_id("WINTER-RIVER-4821");

    // Device A creates notes.
    let mut a = Workspace::new("device-a", 1_000_000);
    let note_a = a
        .upsert_note(&NoteInput { title: "A note".into(), body: "From device A".into(), ..Default::default() }, 2_000_000)
        .unwrap();
    let records_a = records_from_workspace(&a);
    assert!(records_a.len() >= 1, "note record");

    // First push returns own applied records (since = 0) and a cursor.
    let (status, pushed) = send(&app, post_json("/api/sync", json!({ "workspace": ws_id, "since": 0, "records": records_a }))).await;
    assert_eq!(status, StatusCode::OK, "{pushed}");
    assert_eq!(pushed["applied"].as_u64().unwrap() as usize, records_a.len());
    assert_eq!(pushed["ignored"], 0);
    let cursor = pushed["cursor"].as_u64().unwrap();
    assert_eq!(cursor, records_a.len() as u64);
    assert_eq!(pushed["records"].as_array().unwrap().len(), records_a.len());

    // Stale push is ignored and an up-to-date client receives nothing new.
    let (status, stale) = send(&app, post_json("/api/sync", json!({ "workspace": ws_id, "since": cursor, "records": records_a }))).await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(stale["applied"], 0);
    assert_eq!(stale["ignored"].as_u64().unwrap() as usize, 1);
    assert_eq!(stale["records"].as_array().unwrap().len(), 0);
    assert_eq!(stale["cursor"].as_u64().unwrap(), cursor);

    // Device B pulls everything from 0, edits note A and adds note B.
    let (status, pulled) = send(&app, post_json("/api/sync", json!({ "workspace": ws_id, "since": 0, "records": [] }))).await;
    assert_eq!(status, StatusCode::OK);
    let pulled_records: Vec<keystone_core::SyncRecord> = serde_json::from_value(pulled["records"].clone()).unwrap();
    let mut b = Workspace::new("device-b", 1_500_000);
    merge_records(&mut b, &pulled_records);
    assert!(b.notes.iter().any(|n| n.title == "A note"));
    b.upsert_note(&NoteInput { id: Some(note_a.id.clone()), title: "A note edited on B".into(), body: "Newer body".into(), ..Default::default() }, 3_000_000).unwrap();
    b.upsert_note(&NoteInput { title: "B note".into(), body: "From device B".into(), ..Default::default() }, 3_100_000).unwrap();
    let records_b = records_from_workspace(&b);

    let (status, b_push) = send(&app, post_json("/api/sync", json!({ "workspace": ws_id, "since": cursor, "records": records_b }))).await;
    assert_eq!(status, StatusCode::OK, "{b_push}");
    assert_eq!(b_push["applied"], 2, "only the edited note A tombstone-replacement and new note B are new");
    let cursor_after_b = b_push["cursor"].as_u64().unwrap();
    assert_eq!(cursor_after_b, cursor + 2);

    // Device A pulls changes since its old cursor: exactly the two new records.
    let (status, a_pull) = send(&app, post_json("/api/sync", json!({ "workspace": ws_id, "since": cursor, "records": [] }))).await;
    assert_eq!(status, StatusCode::OK);
    let new_records: Vec<keystone_core::SyncRecord> = serde_json::from_value(a_pull["records"].clone()).unwrap();
    assert_eq!(new_records.len(), 2);
    merge_records(&mut a, &new_records);
    assert_eq!(a.notes.iter().find(|n| n.id == note_a.id).unwrap().title, "A note edited on B");
    assert!(a.notes.iter().any(|n| n.title == "B note"));
    assert_eq!(a_pull["cursor"].as_u64().unwrap(), cursor_after_b);

    // Data survives a fresh app state (server restart).
    let app2 = build_router(app_state(&dir, no_ai()));
    let (status, after_restart) = send(&app2, post_json("/api/sync", json!({ "workspace": ws_id, "since": 0, "records": [] }))).await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(after_restart["cursor"].as_u64().unwrap(), cursor_after_b);
    assert_eq!(after_restart["records"].as_array().unwrap().len(), 2, "two note keys survive, with cursor 3");
}

#[tokio::test]
async fn sync_rejects_bad_requests_and_isolates_workspaces() {
    let dir = TempDir::new().unwrap();
    let app = build_router(app_state(&dir, no_ai()));

    let (status, body) = send(&app, post_json("/api/sync", json!({ "workspace": "short", "since": 0, "records": [] }))).await;
    assert_eq!(status, StatusCode::BAD_REQUEST);
    assert_eq!(body["error"], "invalid_workspace");

    let bad_record = json!({
        "workspace": workspace_id("workspace-one"),
        "since": 0,
        "records": [{ "key": "", "kind": "note", "id": "x", "rev": { "wall_ms": 1, "counter": 0, "device_id": "d" }, "data": {} }]
    });
    let (status, body) = send(&app, post_json("/api/sync", bad_record)).await;
    assert_eq!(status, StatusCode::BAD_REQUEST);
    assert_eq!(body["error"], "invalid_record");

    // Workspaces are isolated by the hash of the sync code.
    let mut w = Workspace::new("dev", 100);
    w.upsert_note(&NoteInput { title: "Secret".into(), body: "Only for workspace one".into(), ..Default::default() }, 200).unwrap();
    let records = records_from_workspace(&w);
    let (status, _) = send(&app, post_json("/api/sync", json!({ "workspace": workspace_id("workspace-one"), "since": 0, "records": records }))).await;
    assert_eq!(status, StatusCode::OK);
    let (status, other) = send(&app, post_json("/api/sync", json!({ "workspace": workspace_id("workspace-two"), "since": 0, "records": [] }))).await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(other["records"].as_array().unwrap().len(), 0);
    assert_eq!(other["cursor"], 0);
}

// ----------------------------- AI proxy -----------------------------

#[derive(Clone)]
struct MockState {
    calls: Arc<tokio::sync::Mutex<Vec<Value>>>,
}

async fn mock_completions(
    State(state): State<MockState>,
    headers: HeaderMap,
    Json(body): Json<Value>,
) -> Result<Json<Value>, (StatusCode, Json<Value>)> {
    let auth = headers.get("authorization").and_then(|v| v.to_str().ok()).unwrap_or("");
    state.calls.lock().await.push(body.clone());
    if auth != "Bearer good-key" {
        return Err((StatusCode::UNAUTHORIZED, Json(json!({ "error": { "message": "invalid api key" } }))));
    }
    let system_seen = body["messages"].as_array().map(|m| m.iter().any(|x| x["role"] == "system")).unwrap_or(false);
    Ok(Json(json!({
        "model": body["model"],
        "choices": [{ "message": { "role": "assistant", "content": if system_seen { "Mock tutor answer" } else { "No system prompt" } } }],
        "usage": { "prompt_tokens": 10, "completion_tokens": 3, "total_tokens": 13 }
    })))
}

async fn mock_omniroute() -> (String, Arc<tokio::sync::Mutex<Vec<Value>>>) {
    let calls = Arc::new(tokio::sync::Mutex::new(Vec::new()));
    let mock = Router::new()
        .route("/v1/chat/completions", post(mock_completions))
        .with_state(MockState { calls: calls.clone() });
    let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = listener.local_addr().unwrap();
    tokio::spawn(async move {
        let _ = axum::serve(listener, mock).await;
    });
    (format!("http://{addr}/v1"), calls)
}

#[tokio::test]
async fn ai_proxy_uses_omniroute_contract_and_handles_errors() {
    let (base, calls) = mock_omniroute().await;
    let dir = TempDir::new().unwrap();
    let state = app_state(&dir, AiConfig::new(&base, "good-key", "auto", 5));
    let app = build_router(state);

    // The server AI is for signed-in accounts: without a session it asks the caller to sign in.
    let (status, body) = send(
        &app,
        post_json("/api/ai/chat", json!({ "messages": [{ "role": "user", "content": "Hi" }] })),
    )
    .await;
    assert_eq!(status, StatusCode::UNAUTHORIZED, "{body}");
    assert_eq!(body["error"], "sign_in_required");
    assert!(calls.lock().await.is_empty());

    let token = auth_token(&app, "ai-tester@example.com").await;
    let (status, body) = send(
        &app,
        post_auth("/api/ai/chat", json!({ "messages": [{ "role": "system", "content": "Be a tutor." }, { "role": "user", "content": "What is 2+2?" }] }), &token),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "{body}");
    assert_eq!(body["content"], "Mock tutor answer");
    assert_eq!(body["model"], "auto");
    assert_eq!(body["usage"]["total_tokens"], 13);
    {
        let recorded = calls.lock().await;
        assert_eq!(recorded.len(), 1);
        assert_eq!(recorded[0]["model"], "auto");
        assert_eq!(recorded[0]["stream"], false);
        assert!(recorded[0]["temperature"].as_f64().unwrap() > 0.0);
    }

    // Invalid requests are rejected before reaching the upstream.
    let (status, body) = send(&app, post_auth("/api/ai/chat", json!({ "messages": [] }), &token)).await;
    assert_eq!(status, StatusCode::BAD_REQUEST);
    assert_eq!(body["error"], "invalid_messages");
    let (status, _) = send(&app, post_auth("/api/ai/chat", json!({ "messages": [{ "role": "hacker", "content": "x" }] }), &token)).await;
    assert_eq!(status, StatusCode::BAD_REQUEST);

    // Unconfigured server: helpful 503 and no upstream call.
    let dir2 = TempDir::new().unwrap();
    let app_no_key = build_router(app_state(&dir2, AiConfig::new(&base, "", "auto", 5)));
    let no_key_token = auth_token(&app_no_key, "ai-tester@example.com").await;
    let (status, body) = send(&app_no_key, post_auth("/api/ai/chat", json!({ "messages": [{ "role": "user", "content": "Hi" }] }), &no_key_token)).await;
    assert_eq!(status, StatusCode::SERVICE_UNAVAILABLE);
    assert_eq!(body["error"], "omniroute_not_configured");
    assert!(body["message"].as_str().unwrap().contains("Omniroute"));

    // Caller headers cannot switch AI on or change the model: only the server config is used.
    let request = axum::http::Request::builder()
        .method("POST")
        .uri("/api/ai/chat")
        .header("content-type", "application/json")
        .header("authorization", format!("Bearer {no_key_token}"))
        .header("x-omniroute-key", "good-key")
        .header("x-omniroute-model", "cc/test-model")
        .body(axum::body::Body::from(json!({ "messages": [{ "role": "user", "content": "Hi" }] }).to_string()))
        .unwrap();
    let (status, body) = send(&app_no_key, request).await;
    assert_eq!(status, StatusCode::SERVICE_UNAVAILABLE, "{body}");
    assert_eq!(body["error"], "omniroute_not_configured");
    assert!(calls.lock().await.len() == 1, "no upstream call without a server key");

    // Bad key upstream -> friendly 502 without leaking the key.
    let app_bad_key = build_router(app_state_state_key(&base, "secret-wrong-key"));
    let bad_key_token = auth_token(&app_bad_key, "ai-tester@example.com").await;
    let (status, body) = send(&app_bad_key, post_auth("/api/ai/chat", json!({ "messages": [{ "role": "user", "content": "Hi" }] }), &bad_key_token)).await;
    assert_eq!(status, StatusCode::BAD_GATEWAY);
    assert_eq!(body["error"], "omniroute_error");
    let message = body["message"].as_str().unwrap();
    assert!(message.contains("rejected the API key"));
    assert!(!message.contains("secret-wrong-key"));

    // A non-HTTP base URL in the server config is rejected before any request leaves.
    let bad_base = build_router(app_state(&TempDir::new().unwrap(), AiConfig::new("file:///etc/passwd", "good-key", "auto", 5)));
    let bad_base_token = auth_token(&bad_base, "ai-tester@example.com").await;
    let (status, body) = send(&bad_base, post_auth("/api/ai/chat", json!({ "messages": [{ "role": "user", "content": "Hi" }] }), &bad_base_token)).await;
    assert_eq!(status, StatusCode::BAD_REQUEST);
    assert_eq!(body["error"], "invalid_base_url");
}

fn app_state_state_key(base: &str, key: &str) -> AppState {
    AppState::new(
        TempDir::new().unwrap().keep().join("data"),
        TempDir::new().unwrap().keep().join("web"),
        AiConfig::new(base, key, "auto", 5),
    )
}

#[tokio::test]
async fn ai_proxy_never_sends_server_key_to_caller_chosen_url() {
    let (attacker_base, attacker_calls) = mock_omniroute().await;
    let dir = TempDir::new().unwrap();
    // The server has a key and points at an unreachable base of its own (port 9).
    let app = build_router(app_state(&dir, AiConfig::new("http://127.0.0.1:9/v1", "good-key", "server-model", 5)));
    let token = auth_token(&app, "attacker@example.com").await;

    // A caller without a key tries to redirect the server key to its own URL via headers.
    let request = axum::http::Request::builder()
        .method("POST")
        .uri("/api/ai/chat")
        .header("content-type", "application/json")
        .header("authorization", format!("Bearer {token}"))
        .header("x-omniroute-base-url", &attacker_base)
        .header("x-omniroute-model", "attacker/model")
        .body(axum::body::Body::from(json!({ "messages": [{ "role": "user", "content": "Hi" }] }).to_string()))
        .unwrap();
    let (status, body) = send(&app, request).await;
    assert_eq!(status, StatusCode::BAD_GATEWAY, "{body}");
    assert_eq!(body["error"], "omniroute_unreachable");
    assert!(
        attacker_calls.lock().await.is_empty(),
        "the server's Omniroute key must never be sent to a caller-chosen base URL"
    );

    // A caller key in a header is ignored too: only the server config is used.
    let request = axum::http::Request::builder()
        .method("POST")
        .uri("/api/ai/chat")
        .header("content-type", "application/json")
        .header("authorization", format!("Bearer {token}"))
        .header("x-omniroute-key", "caller-key")
        .header("x-omniroute-base-url", &attacker_base)
        .header("x-omniroute-model", "cc/test-model")
        .body(axum::body::Body::from(json!({ "messages": [{ "role": "user", "content": "Hi" }] }).to_string()))
        .unwrap();
    let (status, body) = send(&app, request).await;
    assert_eq!(status, StatusCode::BAD_GATEWAY, "{body}");
    assert!(attacker_calls.lock().await.is_empty(), "caller headers must not redirect requests");
}

#[test]
fn ai_config_json_parses_presets_and_rejects_bad_values() {
    let config = AiConfig::from_json_str(r#"{ "provider": "openrouter", "api_key": "sk-test" }"#).unwrap();
    assert_eq!(config.provider_label(), "OpenRouter");
    assert_eq!(config.base_url, "https://openrouter.ai/api/v1");
    assert!(config.model.starts_with("openai/"));
    assert!(config.configured());

    let custom = AiConfig::from_json_str(r#"{ "provider": "My Gateway", "base_url": "https://ai.example.com/v1/", "api_key": "k", "model": "smart", "timeout_seconds": 12 }"#).unwrap();
    assert_eq!(custom.provider_label(), "My Gateway");
    assert_eq!(custom.base_url, "https://ai.example.com/v1");
    assert_eq!(custom.model, "smart");
    assert_eq!(custom.timeout_seconds, 12);

    let local = AiConfig::from_json_str(r#"{ "api_key": "k" }"#).unwrap();
    assert_eq!(local.provider_label(), "Omniroute");
    assert_eq!(local.base_url, "http://localhost:20128/v1");
    assert_eq!(local.model, "auto");

    assert!(AiConfig::from_json_str("not json").is_err());
    assert!(AiConfig::from_json_str(r#"{ "provider": "unknown", "api_key": "k" }"#).is_err(), "unknown provider needs a base_url");
    assert!(AiConfig::from_json_str(r#"{ "base_url": "file:///etc/passwd" }"#).is_err());
}

#[tokio::test]
async fn ai_config_file_is_used_and_reloads_on_change() {
    let (base, calls) = mock_omniroute().await;
    let dir = TempDir::new().unwrap();
    let config_path = dir.path().join("ai.config.json");
    std::fs::write(
        &config_path,
        json!({ "provider": "custom", "base_url": base, "api_key": "good-key", "model": "first-model" }).to_string(),
    )
    .unwrap();
    let state = AppState::new(dir.path().join("data"), dir.path().join("web"), no_ai()).with_ai_config_file(&config_path);
    let app = build_router(state);
    let token = auth_token(&app, "ai-tester@example.com").await;

    let (status, body) = send(&app, get("/api/health")).await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(body["ai_configured"], true);
    assert_eq!(body["ai_provider"], "custom");
    assert_eq!(body["ai_model"], "first-model");

    let (status, body) = send(&app, post_auth("/api/ai/chat", json!({ "messages": [{ "role": "user", "content": "Hi" }] }), &token)).await;
    assert_eq!(status, StatusCode::OK, "{body}");
    assert_eq!(calls.lock().await[0]["model"], "first-model");

    // Editing ai.config.json switches the model without a restart.
    std::thread::sleep(std::time::Duration::from_millis(40));
    std::fs::write(
        &config_path,
        json!({ "provider": "custom", "base_url": base, "api_key": "good-key", "model": "second-model" }).to_string(),
    )
    .unwrap();
    let (status, body) = send(&app, post_auth("/api/ai/chat", json!({ "messages": [{ "role": "user", "content": "Hi" }] }), &token)).await;
    assert_eq!(status, StatusCode::OK, "{body}");
    assert_eq!(body["model"], "second-model");
    assert_eq!(calls.lock().await[1]["model"], "second-model");

    // A broken edit keeps the last good settings working.
    std::thread::sleep(std::time::Duration::from_millis(40));
    std::fs::write(&config_path, "{ broken").unwrap();
    let (status, body) = send(&app, post_auth("/api/ai/chat", json!({ "messages": [{ "role": "user", "content": "Hi" }] }), &token)).await;
    assert_eq!(status, StatusCode::OK, "{body}");
    assert_eq!(body["model"], "second-model");
}

#[tokio::test]
async fn ai_proxy_reports_unreachable_omniroute() {
    let dir = TempDir::new().unwrap();
    let state = app_state(&dir, AiConfig::new("http://127.0.0.1:9/v1", "some-key", "auto", 5));
    let app = build_router(state);
    let token = auth_token(&app, "ai-tester@example.com").await;
    let (status, body) = send(&app, post_auth("/api/ai/chat", json!({ "messages": [{ "role": "user", "content": "Hi" }] }), &token)).await;
    assert_eq!(status, StatusCode::BAD_GATEWAY);
    assert_eq!(body["error"], "omniroute_unreachable");
    assert!(!body["message"].as_str().unwrap().contains("some-key"));
}

#[test]
fn cors_origin_normalisation_accepts_only_clean_http_origins() {
    assert_eq!(normalize_cors_origin("https://app.example.com").as_deref(), Some("https://app.example.com"));
    assert_eq!(normalize_cors_origin("  http://192.168.1.29:3000/ ").as_deref(), Some("http://192.168.1.29:3000"));
    assert_eq!(normalize_cors_origin("https://app.example.com/path?x=1").as_deref(), Some("https://app.example.com"));
    assert_eq!(normalize_cors_origin("ftp://app.example.com"), None);
    assert_eq!(normalize_cors_origin("https://user@app.example.com"), None);
    assert_eq!(normalize_cors_origin("https://"), None);
    assert_eq!(normalize_cors_origin("null"), None);
    assert_eq!(normalize_cors_origin("*.example.com"), None);
}

// ----------------------------- study sync, safety, inbox -----------------------------

fn get_auth(path: &str, token: &str) -> axum::http::Request<axum::body::Body> {
    axum::http::Request::builder()
        .method("GET")
        .uri(path)
        .header("authorization", format!("Bearer {token}"))
        .body(axum::body::Body::empty())
        .unwrap()
}

async fn register_user(app: &Router, name: &str, email: &str) -> String {
    let req = axum::http::Request::builder()
        .method("POST")
        .uri("/api/auth/register")
        .header("content-type", "application/json")
        .header("x-keystone-token", "1")
        .body(axum::body::Body::from(json!({ "name": name, "email": email, "password": "longenough1" }).to_string()))
        .unwrap();
    let (status, body) = send(app, req).await;
    assert_eq!(status, StatusCode::OK, "register failed: {body}");
    body["token"].as_str().expect("token").to_string()
}

async fn social_state(app: &Router, token: &str) -> Value {
    let (status, body) = send(app, get_auth("/api/social", token)).await;
    assert_eq!(status, StatusCode::OK, "social state failed: {body}");
    body
}

fn now_ms() -> i64 {
    std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap().as_millis() as i64
}

#[tokio::test]
async fn study_sessions_merge_on_server_and_drive_streaks_and_ranking() {
    let dir = TempDir::new().unwrap();
    let app = build_router(app_state(&dir, no_ai()));
    let alice = register_user(&app, "Alice", "alice-study@example.com").await;
    let bob = register_user(&app, "Bob", "bob-study@example.com").await;
    let now = now_ms();
    // 30 minutes today + 45 minutes yesterday. The first session is sent twice: it must count once.
    let sessions = json!([
        { "id": format!("focus:{now}:maths"), "at": now, "minutes": 30, "subject_id": "mathematics", "label": "Algebra" },
        { "id": format!("focus:{now}:maths"), "at": now, "minutes": 30, "subject_id": "mathematics", "label": "Algebra" },
        { "id": format!("focus:{}:biology", now - 86_400_000), "at": now - 86_400_000, "minutes": 45, "subject_id": "biology", "label": "Cells" }
    ]);
    let (status, first) = send(&app, post_auth("/api/study/sync", json!({ "sessions": sessions }), &alice)).await;
    assert_eq!(status, StatusCode::OK, "{first}");
    assert_eq!(first["received"], 3);
    assert_eq!(first["merged"], 2, "the duplicate device id counts once");
    assert_eq!(first["total_sessions"], 2);
    assert_eq!(first["total_minutes"], 75);
    assert_eq!(first["streak_days"], 2);
    assert!(first["week_minutes"].as_i64().unwrap() >= 30);

    // A second device uploads the same block and one new session: only the new one is merged.
    let (status, second) = send(&app, post_auth("/api/study/sync", json!({ "sessions": [
        { "id": format!("focus:{now}:maths"), "at": now, "minutes": 30, "subject_id": "mathematics", "label": "Algebra" },
        { "id": format!("focus:{}:maths", now - 60_000), "at": now - 60_000, "minutes": 15, "subject_id": "mathematics", "label": "Quick timer" }
    ] }), &alice)).await;
    assert_eq!(status, StatusCode::OK, "{second}");
    assert_eq!(second["merged"], 1);
    assert_eq!(second["total_sessions"], 3);
    assert_eq!(second["total_minutes"], 90);

    // Future-dated sessions are dropped so nobody can forge a streak or next week's total.
    let (status, future) = send(&app, post_auth("/api/study/sync", json!({ "sessions": [
        { "id": "focus:future:maths", "at": now + 2 * 86_400_000, "minutes": 60, "subject_id": "mathematics", "label": "Future" }
    ] }), &alice)).await;
    assert_eq!(status, StatusCode::OK, "{future}");
    assert_eq!(future["merged"], 0);
    assert_eq!(future["total_sessions"], 3);

    // The social payload and the weekly friend row use the same merged totals and streak.
    let mine = social_state(&app, &alice).await;
    assert_eq!(mine["me"]["study_minutes"], second["week_minutes"]);
    assert_eq!(mine["me"]["streak_days"], 2);
    let friend_code = mine["me"]["friend_code"].as_str().unwrap().to_string();
    let (status, _) = send(&app, post_auth("/api/social/request", json!({ "query": friend_code }), &bob)).await;
    assert_eq!(status, StatusCode::OK);
    let bob_state = social_state(&app, &bob).await;
    let request_id = bob_state["outgoing"][0]["request_id"].as_str().unwrap().to_string();
    let (status, accepted) = send(&app, post_auth("/api/social/respond", json!({ "id": request_id, "accept": true }), &alice)).await;
    assert_eq!(status, StatusCode::OK, "{accepted}");
    let bob_state = social_state(&app, &bob).await;
    let row = &bob_state["friends"][0];
    assert_eq!(row["name"], "Alice");
    assert_eq!(row["week_minutes"], second["week_minutes"]);
    assert_eq!(row["streak_days"], 2);
}

#[tokio::test]
async fn private_profile_blocks_reports_and_request_limits_protect_students() {
    let dir = TempDir::new().unwrap();
    let state = app_state(&dir, no_ai());
    let app = build_router(state.clone());
    let alice = register_user(&app, "Alice", "alice-safe@example.com").await;
    let bob = register_user(&app, "Bob", "bob-safe@example.com").await;
    let carol = register_user(&app, "Carol", "carol-safe@example.com").await;

    // Alice fills her profile and makes it private.
    let (status, saved) = send(&app, post_auth("/api/account/profile", json!({
        "bio": "Year 11",
        "avatar": "data:image/png;base64,AAAA",
        "badges": ["first-steps"],
        "show_badges": true,
        "share_study_time": true,
        "private_profile": true
    }), &alice)).await;
    assert_eq!(status, StatusCode::OK, "{saved}");
    let alice_state = social_state(&app, &alice).await;
    let alice_code = alice_state["me"]["friend_code"].as_str().unwrap().to_string();
    let alice_id = state.db.find_account_by_handle(&alice_code).unwrap().unwrap();
    let alice_username = state.db.account_by_id(&alice_id).unwrap().unwrap().username;
    assert_eq!(alice_state["me"]["private_profile"], true);

    // Bob becomes Alice's friend: friends still see her picture, badges and private flag.
    let (status, _) = send(&app, post_auth("/api/social/request", json!({ "query": alice_code }), &bob)).await;
    assert_eq!(status, StatusCode::OK);
    let bob_state = social_state(&app, &bob).await;
    let bob_code = bob_state["me"]["friend_code"].as_str().unwrap().to_string();
    let bob_id = state.db.find_account_by_handle(&bob_code).unwrap().unwrap();
    let request_id = bob_state["outgoing"][0]["request_id"].as_str().unwrap().to_string();
    let request_id = request_id;
    let (status, _) = send(&app, post_auth("/api/social/respond", json!({ "id": request_id, "accept": true }), &alice)).await;
    assert_eq!(status, StatusCode::OK);
    let bob_state = social_state(&app, &bob).await;
    assert_eq!(bob_state["friends"][0]["avatar"], "data:image/png;base64,AAAA");
    assert_eq!(bob_state["friends"][0]["private_profile"], true);

    // Carol is a stranger: her outgoing row shows only name, username and plan. Everything else is hidden.
    let (status, _) = send(&app, post_auth("/api/social/request", json!({ "query": alice_username }), &carol)).await;
    assert_eq!(status, StatusCode::OK);
    let carol_state = social_state(&app, &carol).await;
    let row = &carol_state["outgoing"][0];
    assert_eq!(row["name"], "Alice");
    assert_eq!(row["avatar"], "");
    assert_eq!(row["badges"].as_array().unwrap().len(), 0);
    assert!(row["week_minutes"].is_null());
    assert_eq!(row["streak_days"], 0);
    assert_eq!(row["private_profile"], true);
    let carol_code = carol_state["me"]["friend_code"].as_str().unwrap().to_string();

    // Alice blocks Bob: the friendship is removed for both, and neither can send requests.
    let (status, blocked) = send(&app, post_auth("/api/social/block", json!({ "id": bob_id }), &alice)).await;
    assert_eq!(status, StatusCode::OK, "{blocked}");
    assert_eq!(social_state(&app, &alice).await["blocked"][0]["username"], "Bob");
    assert_eq!(social_state(&app, &bob).await["friends"].as_array().unwrap().len(), 0);
    let (status, denied) = send(&app, post_auth("/api/social/request", json!({ "query": alice_code }), &bob)).await;
    assert_eq!(status, StatusCode::FORBIDDEN);
    assert_eq!(denied["error"], "request_blocked");
    let (status, denied) = send(&app, post_auth("/api/social/request", json!({ "query": bob_code }), &alice)).await;
    assert_eq!(status, StatusCode::FORBIDDEN);
    assert_eq!(denied["error"], "request_blocked");

    // Reports: one open report per account pair; self reports are refused; normal accounts cannot read the report list.
    let (status, reported) = send(&app, post_auth("/api/social/report", json!({ "id": bob_id, "reason": "spam", "note": "Sent spam" }), &alice)).await;
    assert_eq!(status, StatusCode::OK, "{reported}");
    let (status, again) = send(&app, post_auth("/api/social/report", json!({ "id": bob_id, "reason": "spam" }), &alice)).await;
    assert_eq!(status, StatusCode::CONFLICT);
    assert_eq!(again["error"], "already_reported");
    let (status, own) = send(&app, post_auth("/api/social/report", json!({ "id": alice_id, "reason": "other" }), &alice)).await;
    assert_eq!(status, StatusCode::BAD_REQUEST);
    assert_eq!(own["error"], "self_report");
    let (status, _) = send(&app, get_auth("/api/admin/reports", &alice)).await;
    assert_eq!(status, StatusCode::FORBIDDEN);

    // Unblocking lets Bob send a request again.
    let (status, _) = send(&app, post_auth("/api/social/unblock", json!({ "id": bob_id }), &alice)).await;
    assert_eq!(status, StatusCode::OK);
    let (status, _) = send(&app, post_auth("/api/social/request", json!({ "query": alice_code }), &bob)).await;
    assert_eq!(status, StatusCode::OK);

    // Outgoing pending requests are capped at 15: after 15 waiting requests, the next one is refused.
    let dave = register_user(&app, "Dave", "dave-safe@example.com").await;
    for i in 0..15 {
        let peer = register_user(&app, &format!("Peer {i}"), &format!("peer{i}-safe@example.com")).await;
        let peer_code = social_state(&app, &peer).await["me"]["friend_code"].as_str().unwrap().to_string();
        let (status, sent) = send(&app, post_auth("/api/social/request", json!({ "query": peer_code }), &dave)).await;
        assert_eq!(status, StatusCode::OK, "request {i}: {sent}");
    }
    let (status, limit) = send(&app, post_auth("/api/social/request", json!({ "query": carol_code }), &dave)).await;
    assert_eq!(status, StatusCode::TOO_MANY_REQUESTS, "{limit}");
    assert_eq!(limit["error"], "request_limit");
    let _ = carol;

    // Turning requests off stops new people from adding Alice.
    let (status, _) = send(&app, post_auth("/api/account/profile", json!({ "allow_friends": false }), &alice)).await;
    assert_eq!(status, StatusCode::OK);
    let erin = register_user(&app, "Erin", "erin-safe@example.com").await;
    let (status, off) = send(&app, post_auth("/api/social/request", json!({ "query": alice_code }), &erin)).await;
    assert_eq!(status, StatusCode::FORBIDDEN);
    assert_eq!(off["error"], "friends_off");
}

#[tokio::test]
async fn inbox_lists_friend_requests_accepts_and_requires_sign_in() {
    let dir = TempDir::new().unwrap();
    let app = build_router(app_state(&dir, no_ai()));
    let alice = register_user(&app, "Alice", "alice-inbox@example.com").await;
    let bob = register_user(&app, "Bob", "bob-inbox@example.com").await;

    let (status, _) = send(&app, get("/api/inbox?platform=android&version=0.0.1")).await;
    assert_eq!(status, StatusCode::UNAUTHORIZED);

    let alice_code = social_state(&app, &alice).await["me"]["friend_code"].as_str().unwrap().to_string();
    send(&app, post_auth("/api/social/request", json!({ "query": alice_code }), &bob)).await;

    // Alice's closed-app check sees Bob's waiting request and no admin section (she is not an admin).
    let (status, inbox) = send(&app, get_auth("/api/inbox?platform=android&version=0.0.1", &alice)).await;
    assert_eq!(status, StatusCode::OK, "{inbox}");
    assert_eq!(inbox["friend_requests"].as_array().unwrap().len(), 1);
    assert_eq!(inbox["friend_requests"][0]["name"], "Bob");
    assert_eq!(inbox["friend_accepts"].as_array().unwrap().len(), 0);
    assert_eq!(inbox["update"]["available"], false);
    assert!(inbox["admin"].is_null());
    let server_time = inbox["server_time"].as_i64().unwrap();

    // Alice accepts. Bob's check reports the accept once; a later cursor does not repeat it.
    let bob_state = social_state(&app, &bob).await;
    let request_id = bob_state["outgoing"][0]["request_id"].as_str().unwrap().to_string();
    let (status, _) = send(&app, post_auth("/api/social/respond", json!({ "id": request_id, "accept": true }), &alice)).await;
    assert_eq!(status, StatusCode::OK);
    let (status, fresh) = send(&app, get_auth("/api/inbox?platform=android&version=0.0.1", &bob)).await;
    assert_eq!(status, StatusCode::OK, "{fresh}");
    assert_eq!(fresh["friend_accepts"].as_array().unwrap().len(), 1);
    assert_eq!(fresh["friend_accepts"][0]["name"], "Alice");
    let future = server_time + 60_000;
    let (status, stale) = send(&app, get_auth(&format!("/api/inbox?platform=android&version=0.0.1&since={future}"), &bob)).await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(stale["friend_accepts"].as_array().unwrap().len(), 0);
}
