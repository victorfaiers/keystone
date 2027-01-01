//! Admin panel checks: owner account, admin accounts, tags and permissions, 3-day account
//! deletion and restore, backups, feedback and editing the AI config.

use axum::body::Body;
use axum::http::{Request, StatusCode};
use http_body_util::BodyExt;
use keystone_server::{build_router, AiConfig, AppState};
use serde_json::{json, Value};
use tempfile::TempDir;
use tower::ServiceExt;

fn no_ai() -> AiConfig {
    AiConfig::new("http://127.0.0.1:1/v1", "", "auto", 5)
}

fn state_in(dir: &TempDir) -> AppState {
    AppState::new(dir.path().join("data"), dir.path().join("web"), no_ai())
        .with_admin_account("faiersvictor@gmail.com")
        .with_app_dir(dir.path())
}

async fn call(app: &axum::Router, request: Request<Body>) -> (StatusCode, Value) {
    let response = app.clone().oneshot(request).await.expect("request");
    let status = response.status();
    let bytes = response.into_body().collect().await.expect("body").to_bytes();
    let value = serde_json::from_slice(&bytes).unwrap_or(Value::Null);
    (status, value)
}

fn request(method: &str, path: &str, token: Option<&str>, body: Option<Value>) -> Request<Body> {
    let mut builder = Request::builder().method(method).uri(path);
    if let Some(token) = token {
        builder = builder.header("authorization", format!("Bearer {token}"));
    }
    match body {
        Some(body) => builder
            .header("content-type", "application/json")
            .body(Body::from(body.to_string()))
            .unwrap(),
        None => builder.body(Body::empty()).unwrap(),
    }
}

async fn register(app: &axum::Router, name: &str, email: &str, password: &str) -> (StatusCode, Value) {
    let req = Request::builder()
        .method("POST")
        .uri("/api/auth/register")
        .header("content-type", "application/json")
        .header("x-keystone-token", "1")
        .body(Body::from(json!({ "name": name, "email": email, "password": password }).to_string()))
        .unwrap();
    call(app, req).await
}

async fn register_token(app: &axum::Router, name: &str, email: &str) -> String {
    let (status, body) = register(app, name, email, "longenough1").await;
    assert_eq!(status, StatusCode::OK, "{body}");
    body["token"].as_str().expect("token").to_string()
}

async fn login(app: &axum::Router, email: &str) -> (StatusCode, Value) {
    let req = Request::builder()
        .method("POST")
        .uri("/api/auth/login")
        .header("content-type", "application/json")
        .header("x-keystone-token", "1")
        .body(Body::from(json!({ "email": email, "password": "longenough1" }).to_string()))
        .unwrap();
    call(app, req).await
}

async fn login_token(app: &axum::Router, email: &str) -> String {
    let (status, body) = login(app, email).await;
    assert_eq!(status, StatusCode::OK, "{body}");
    body["token"].as_str().expect("token").to_string()
}

#[tokio::test]
async fn owner_account_gets_owner_role_tag_and_username_and_can_open_the_panel() {
    let dir = TempDir::new().unwrap();
    let state = state_in(&dir);
    let app = build_router(state);

    // The owner account must exist before the server starts (like a real server restart).
    let _ = register(&app, "Victor Faiers", "faiersvictor@gmail.com", "longenough1").await;
    let state = state_in(&dir);
    let app = build_router(state);
    // Re-register is not needed: the account already exists, so logging in after restart is not
    // possible until a new state is built from the same data directory below.

    // A normal user cannot open the admin panel.
    let other = register_token(&app, "Other", "other@example.com").await;
    let (status, body) = call(&app, request("GET", "/api/admin/accounts", Some(&other), None)).await;
    assert_eq!(status, StatusCode::FORBIDDEN, "{body}");
    assert_eq!(body["error"], "not_admin");
    let (status, _) = call(&app, request("GET", "/api/admin/overview", Some(&other), None)).await;
    assert_eq!(status, StatusCode::FORBIDDEN);
    let (status, _) = call(&app, request("POST", "/api/account/delete", Some(&other), Some(json!({ "password": "longenough1" })))).await;
    assert_eq!(status, StatusCode::OK);

    // Build the state once more: the owner account now exists at start-up and is promoted.
    let state = state_in(&dir);
    let owner = login_token(&build_router(state.clone()), "faiersvictor@gmail.com").await;
    let app = build_router(state);
    let (status, me) = call(&app, request("GET", "/api/auth/me", Some(&owner), None)).await;
    assert_eq!(status, StatusCode::OK, "{me}");
    assert_eq!(me["is_admin"], true);
    assert_eq!(me["is_owner"], true);
    assert_eq!(me["role"], "owner");
    assert_eq!(me["user"]["username"], "Victor");
    assert_eq!(me["role"], "owner");
    let tags: Vec<String> = serde_json::from_value(me["tags"].clone()).unwrap();
    assert!(tags.iter().any(|t| t == "Owner"), "{tags:?}");

    let (status, overview) = call(&app, request("GET", "/api/admin/overview", Some(&owner), None)).await;
    assert_eq!(status, StatusCode::OK, "{overview}");
    assert_eq!(overview["ok"], true);
    let checks = overview["checks"].as_array().expect("checks");
    let ids: Vec<&str> = checks.iter().filter_map(|c| c["id"].as_str()).collect();
    assert!(ids.contains(&"server") && ids.contains(&"database") && ids.contains(&"ai") && ids.contains(&"email") && ids.contains(&"backups"), "{ids:?}");
    assert!(overview["counts"]["active_accounts"].as_i64().unwrap() >= 1);

    let (status, body) = call(&app, request("GET", "/api/admin/accounts", Some(&owner), None)).await;
    assert_eq!(status, StatusCode::OK, "{body}");
    let accounts = body["accounts"].as_array().unwrap();
    let owner_row = accounts.iter().find(|a| a["email"] == "faiersvictor@gmail.com").expect("owner row");
    assert_eq!(owner_row["role"], "owner");
    assert_eq!(owner_row["username"], "Victor");
    let owner_tags: Vec<String> = serde_json::from_value(owner_row["tags"].clone()).unwrap();
    assert!(owner_tags.iter().any(|t| t == "Owner"));
}

#[tokio::test]
async fn owner_manages_admin_accounts_with_tags_permissions_and_restore() {
    let dir = TempDir::new().unwrap();
    let _app = build_router(state_in(&dir));
    let _ = register(&_app, "Victor Faiers", "faiersvictor@gmail.com", "longenough1").await;
    let state = state_in(&dir);
    let app = build_router(state);
    let owner = login_token(&app, "faiersvictor@gmail.com").await;

    // Create an admin with only the feedback permission.
    let (status, body) = call(
        &app,
        request(
            "POST",
            "/api/admin/accounts/create-admin",
            Some(&owner),
            Some(json!({ "name": "Helper", "email": "helper@example.com", "password": "longenough1", "permissions": ["feedback"] })),
        ),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "{body}");
    let helper = body["accounts"].as_array().unwrap().iter().find(|a| a["email"] == "helper@example.com").unwrap();
    assert_eq!(helper["role"], "admin");
    let helper_id = helper["id"].as_str().unwrap().to_string();

    // The new admin can use feedback tools but not account tools.
    let helper_token = login_token(&app, "helper@example.com").await;
    let (status, _) = call(&app, request("GET", "/api/admin/feedback", Some(&helper_token), None)).await;
    assert_eq!(status, StatusCode::OK);
    let (status, body) = call(&app, request("GET", "/api/admin/accounts", Some(&helper_token), None)).await;
    assert_eq!(status, StatusCode::FORBIDDEN, "{body}");
    assert_eq!(body["error"], "missing_permission");

    // Give a username, tags and the server permission.
    let (status, body) = call(
        &app,
        request(
            "POST",
            "/api/admin/accounts/update",
            Some(&owner),
            Some(json!({ "id": helper_id, "username": "chief.helper", "tags": ["Year 13", "Beta tester", "Year 13"], "permissions": ["feedback", "server"] })),
        ),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "{body}");
    let helper = body["accounts"].as_array().unwrap().iter().find(|a| a["id"] == helper_id.as_str()).unwrap();
    assert_eq!(helper["username"], "chief.helper");
    assert_eq!(helper["tags"], json!(["Year 13", "Beta tester"]));
    assert_eq!(helper["permissions"], json!(["feedback", "server"]));

    // A normal user account gets tags and can be made an admin.
    let user_token = register_token(&app, "Student", "student@example.com").await;
    let (_, list) = call(&app, request("GET", "/api/admin/accounts", Some(&owner), None)).await;
    let student_id = list["accounts"].as_array().unwrap().iter().find(|a| a["email"] == "student@example.com").unwrap()["id"].as_str().unwrap().to_string();
    let (status, body) = call(
        &app,
        request("POST", "/api/admin/accounts/update", Some(&owner), Some(json!({ "id": student_id, "role": "admin", "tags": ["Prefect"] }))),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "{body}");
    let student = body["accounts"].as_array().unwrap().iter().find(|a| a["id"] == student_id.as_str()).unwrap();
    assert_eq!(student["role"], "admin");
    assert_eq!(student["tags"], json!(["Prefect"]));
    assert!(student["permissions"].as_array().unwrap().len() >= 6, "new admins get every permission by default");
    let (status, me) = call(&app, request("GET", "/api/auth/me", Some(&user_token), None)).await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(me["is_admin"], true);

    // Nobody can make another account the owner.
    let (status, body) = call(&app, request("POST", "/api/admin/accounts/update", Some(&owner), Some(json!({ "id": student_id, "role": "owner" })))).await;
    assert_eq!(status, StatusCode::BAD_REQUEST, "{body}");
    // The owner account cannot be deleted or demoted.
    let (_, list) = call(&app, request("GET", "/api/admin/accounts", Some(&owner), None)).await;
    let owner_id = list["accounts"].as_array().unwrap().iter().find(|a| a["email"] == "faiersvictor@gmail.com").unwrap()["id"].as_str().unwrap().to_string();
    let (status, body) = call(&app, request("POST", "/api/admin/accounts/delete", Some(&owner), Some(json!({ "id": owner_id })))).await;
    assert_eq!(status, StatusCode::CONFLICT, "{body}");
    assert_eq!(body["error"], "owner_protected");
    let (status, _) = call(&app, request("POST", "/api/admin/accounts/update", Some(&owner), Some(json!({ "id": owner_id, "role": "user" })))).await;
    assert_eq!(status, StatusCode::CONFLICT);

    // Delete an account: it is signed out and can be restored inside the 3-day window.
    let (status, body) = call(&app, request("POST", "/api/admin/accounts/delete", Some(&owner), Some(json!({ "id": helper_id })))).await;
    assert_eq!(status, StatusCode::OK, "{body}");
    let helper = body["accounts"].as_array().unwrap().iter().find(|a| a["id"] == helper_id.as_str()).unwrap();
    assert_eq!(helper["deleted"], true);
    assert!(helper["restore_hours_left"].as_i64().unwrap() <= 72);
    let (_, me) = call(&app, request("GET", "/api/auth/me", Some(&helper_token), None)).await;
    assert_eq!(me["authenticated"], false);
    let (status, _) = login(&app, "helper@example.com").await;
    assert_eq!(status, StatusCode::UNAUTHORIZED);

    let (status, body) = call(&app, request("POST", "/api/admin/accounts/restore", Some(&owner), Some(json!({ "id": helper_id })))).await;
    assert_eq!(status, StatusCode::OK, "{body}");
    let (status, _) = login(&app, "helper@example.com").await;
    assert_eq!(status, StatusCode::OK);
}

#[tokio::test]
async fn deleting_your_own_account_signs_out_and_login_restores_it_within_three_days() {
    let dir = TempDir::new().unwrap();
    let state = state_in(&dir);
    let app = build_router(state.clone());
    let token = register_token(&app, "Student", "student@example.com").await;

    // Wrong password: the account stays.
    let (status, body) = call(&app, request("POST", "/api/account/delete", Some(&token), Some(json!({ "password": "wrong-password" })))).await;
    assert_eq!(status, StatusCode::UNAUTHORIZED, "{body}");
    let (_, me) = call(&app, request("GET", "/api/auth/me", Some(&token), None)).await;
    assert_eq!(me["authenticated"], true);

    // Right password: account deleted, session ended, 3-day restore promised.
    let (status, body) = call(&app, request("POST", "/api/account/delete", Some(&token), Some(json!({ "password": "longenough1" })))).await;
    assert_eq!(status, StatusCode::OK, "{body}");
    assert_eq!(body["ok"], true);
    assert_eq!(body["restore_days"], 3);
    let (_, me) = call(&app, request("GET", "/api/auth/me", Some(&token), None)).await;
    assert_eq!(me["authenticated"], false);

    // Signing in again within 3 days restores the account (and its sync code / work).
    let (status, restored) = login(&app, "student@example.com").await;
    assert_eq!(status, StatusCode::OK, "{restored}");
    assert_eq!(restored["restored_from_delete"], true);
    let new_token = restored["token"].as_str().unwrap();
    let (_, me) = call(&app, request("GET", "/api/auth/me", Some(new_token), None)).await;
    assert_eq!(me["authenticated"], true);
    assert_eq!(me["is_admin"], false);

    // Delete again and let the 3-day window pass: the account is purged and cannot sign in.
    let (status, _) = call(&app, request("POST", "/api/account/delete", Some(new_token), Some(json!({ "password": "longenough1" })))).await;
    assert_eq!(status, StatusCode::OK);
    let removed = state.db.purge_deleted_before(chrono::Utc::now().timestamp_millis() + 4 * 24 * 60 * 60 * 1000).unwrap();
    assert_eq!(removed, 1);
    let (status, _) = login(&app, "student@example.com").await;
    assert_eq!(status, StatusCode::UNAUTHORIZED);
}

#[tokio::test]
async fn owner_creates_lists_and_deletes_backups() {
    let dir = TempDir::new().unwrap();
    let _app = build_router(state_in(&dir));
    let _ = register(&_app, "Victor Faiers", "faiersvictor@gmail.com", "longenough1").await;
    let app = build_router(state_in(&dir));
    let owner = login_token(&app, "faiersvictor@gmail.com").await;

    let (status, body) = call(&app, request("GET", "/api/admin/backups", Some(&owner), None)).await;
    assert_eq!(status, StatusCode::OK, "{body}");
    assert_eq!(body["backups"].as_array().unwrap().len(), 0);

    let (status, body) = call(&app, request("POST", "/api/admin/backups", Some(&owner), None)).await;
    assert_eq!(status, StatusCode::OK, "{body}");
    let backups = body["backups"].as_array().unwrap();
    assert_eq!(backups.len(), 1, "{body}");
    let name = backups[0]["name"].as_str().unwrap().to_string();
    assert!(name.starts_with("manual-") && name.ends_with(".db"), "{name}");
    assert_eq!(backups[0]["kind"], "manual");
    assert!(dir.path().join("data").join("backups").join(&name).is_file());

    // Bad names are rejected.
    let (status, _) = call(&app, request("POST", "/api/admin/backups/delete", Some(&owner), Some(json!({ "name": "../keystone.db" })))).await;
    assert_eq!(status, StatusCode::BAD_REQUEST);
    let (status, _) = call(&app, request("POST", "/api/admin/backups/restore", Some(&owner), Some(json!({ "name": "missing.db" })))).await;
    assert_eq!(status, StatusCode::BAD_REQUEST);

    let (status, body) = call(&app, request("POST", "/api/admin/backups/delete", Some(&owner), Some(json!({ "name": name })))).await;
    assert_eq!(status, StatusCode::OK, "{body}");
    assert_eq!(body["backups"].as_array().unwrap().len(), 0);
    assert!(!dir.path().join("data").join("backups").join(&name).is_file());
}

#[tokio::test]
async fn owner_edits_ai_config_and_every_signed_in_user_gets_it() {
    let dir = TempDir::new().unwrap();
    let ai_file = dir.path().join("ai.config.json");
    let make_state = || {
        AppState::new(dir.path().join("data"), dir.path().join("web"), no_ai())
            .with_ai_config_file(&ai_file)
            .with_admin_account("faiersvictor@gmail.com")
            .with_app_dir(dir.path())
    };
    let _app = build_router(make_state());
    let _ = register(&_app, "Victor Faiers", "faiersvictor@gmail.com", "longenough1").await;
    let state = make_state();
    let app = build_router(state.clone());
    let owner = login_token(&app, "faiersvictor@gmail.com").await;
    let user = register_token(&app, "Student", "student@example.com").await;

    // Initial state: not set up.
    let (status, body) = call(&app, request("GET", "/api/admin/ai-config", Some(&owner), None)).await;
    assert_eq!(status, StatusCode::OK, "{body}");
    assert_eq!(body["ai"]["configured"], false);
    assert_eq!(body["ai"]["key_set"], false);

    // A normal user cannot read or change the AI config.
    let (status, _) = call(&app, request("POST", "/api/admin/ai-config", Some(&user), Some(json!({ "provider": "openai", "api_key": "sk-user" })))).await;
    assert_eq!(status, StatusCode::FORBIDDEN);

    // Save a real config: writes ai.config.json and reloads the live server config.
    let (status, body) = call(
        &app,
        request(
            "POST",
            "/api/admin/ai-config",
            Some(&owner),
            Some(json!({ "provider": "openai", "base_url": "https://api.openai.com/v1", "api_key": "sk-secret-key", "model": "gpt-4o-mini" })),
        ),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "{body}");
    assert_eq!(body["saved_to_file"], true);
    assert_eq!(body["ai"]["configured"], true);
    assert_eq!(body["ai"]["provider"], "OpenAI");
    assert_eq!(body["ai"]["key_set"], true);
    assert!(!body.to_string().contains("sk-secret-key"), "the API key is never sent back");

    let written = std::fs::read_to_string(&ai_file).expect("ai.config.json written");
    let parsed = AiConfig::from_json_str(&written).expect("valid saved config");
    assert_eq!(parsed.api_key, "sk-secret-key");
    assert_eq!(parsed.base_url, "https://api.openai.com/v1");
    assert_eq!(parsed.model, "gpt-4o-mini");
    assert_eq!(state.ai_config().api_key, "sk-secret-key");

    // Every signed-in user gets AI on health without knowing anything about the file.
    let (_, health) = call(&app, request("GET", "/api/health", Some(&user), None)).await;
    assert_eq!(health["ai_configured"], true);
    assert_eq!(health["ai_provider"], "OpenAI");
    let (_, me) = call(&app, request("GET", "/api/auth/me", Some(&user), None)).await;
    assert_eq!(me["authenticated"], true);

    // Leaving the key empty keeps the saved key and changes the other fields.
    let (status, body) = call(
        &app,
        request("POST", "/api/admin/ai-config", Some(&owner), Some(json!({ "provider": "openrouter", "base_url": "https://openrouter.ai/api/v1", "api_key": "", "model": "openai/gpt-4o-mini" }))),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "{body}");
    assert_eq!(body["ai"]["provider"], "OpenRouter");
    let parsed = AiConfig::from_json_str(&std::fs::read_to_string(&ai_file).unwrap()).unwrap();
    assert_eq!(parsed.api_key, "sk-secret-key");
    assert_eq!(parsed.model, "openai/gpt-4o-mini");

    // Invalid config is rejected.
    let (status, _) = call(
        &app,
        request("POST", "/api/admin/ai-config", Some(&owner), Some(json!({ "provider": "openai", "base_url": "ftp://bad", "api_key": "", "model": "x" }))),
    )
    .await;
    assert_eq!(status, StatusCode::BAD_REQUEST);
}

#[tokio::test]
async fn feedback_works_with_or_without_an_account_and_owner_manages_it() {
    let dir = TempDir::new().unwrap();
    let _app = build_router(state_in(&dir));
    let _ = register(&_app, "Victor Faiers", "faiersvictor@gmail.com", "longenough1").await;
    let app = build_router(state_in(&dir));
    let owner = login_token(&app, "faiersvictor@gmail.com").await;
    let user = register_token(&app, "Student", "student@example.com").await;

    // Without an account.
    let (status, body) = call(&app, request("POST", "/api/feedback", None, Some(json!({ "kind": "bug", "message": "The timetable does not save my blocks.", "page": "/app/" })))).await;
    assert_eq!(status, StatusCode::OK, "{body}");
    // With an account.
    let (status, _) = call(&app, request("POST", "/api/feedback", Some(&user), Some(json!({ "kind": "idea", "message": "Add flashcards for the Cold War topic please.", "page": "/app/" })))).await;
    assert_eq!(status, StatusCode::OK);
    // Too short.
    let (status, _) = call(&app, request("POST", "/api/feedback", None, Some(json!({ "kind": "idea", "message": "hi" })))).await;
    assert_eq!(status, StatusCode::BAD_REQUEST);

    let (status, list) = call(&app, request("GET", "/api/admin/feedback", Some(&owner), None)).await;
    assert_eq!(status, StatusCode::OK, "{list}");
    let items = list["feedback"].as_array().unwrap();
    assert_eq!(items.len(), 2);
    let from_user = items.iter().find(|f| f["kind"] == "idea").unwrap();
    assert_eq!(from_user["email"], "student@example.com");
    assert_eq!(from_user["status"], "open");
    let anon = items.iter().find(|f| f["kind"] == "bug").unwrap();
    assert_eq!(anon["email"], "");
    let id = from_user["id"].as_str().unwrap().to_string();

    // Normal users cannot read feedback.
    let (status, _) = call(&app, request("GET", "/api/admin/feedback", Some(&user), None)).await;
    assert_eq!(status, StatusCode::FORBIDDEN);

    let (status, body) = call(&app, request("POST", "/api/admin/feedback/status", Some(&owner), Some(json!({ "id": id, "status": "done" })))).await;
    assert_eq!(status, StatusCode::OK, "{body}");
    assert_eq!(body["feedback"].as_array().unwrap().iter().find(|f| f["id"] == id.as_str()).unwrap()["status"], "done");

    let (status, body) = call(&app, request("POST", "/api/admin/feedback/delete", Some(&owner), Some(json!({ "id": id })))).await;
    assert_eq!(status, StatusCode::OK, "{body}");
    assert_eq!(body["feedback"].as_array().unwrap().len(), 1);
}
