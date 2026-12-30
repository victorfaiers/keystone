//! Roles and AI plan limits, profile settings, friends with shared study time, and admin alerts.

use axum::body::Body;
use axum::http::{Request, StatusCode};
use axum::{Json, Router};
use http_body_util::BodyExt;
use keystone_server::{build_router, AiConfig, AppState};
use serde_json::{json, Value};
use std::sync::Arc;
use tempfile::TempDir;
use tokio::sync::Mutex;
use tower::ServiceExt;

async fn mock_ai() -> (String, Arc<Mutex<Vec<Value>>>) {
    let calls: Arc<Mutex<Vec<Value>>> = Arc::new(Mutex::new(Vec::new()));
    let seen = calls.clone();
    let mock = Router::new().route(
        "/v1/chat/completions",
        axum::routing::post(move |Json(body): Json<Value>| {
            let seen = seen.clone();
            async move {
                seen.lock().await.push(body);
                Json(json!({
                    "model": "mock-model",
                    "choices": [{ "message": { "role": "assistant", "content": "Mock answer" } }],
                    "usage": { "total_tokens": 3 }
                }))
            }
        }),
    );
    let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = listener.local_addr().unwrap();
    tokio::spawn(async move {
        let _ = axum::serve(listener, mock).await;
    });
    (format!("http://{addr}/v1"), calls)
}

fn state_in(dir: &TempDir, ai: AiConfig) -> AppState {
    AppState::new(dir.path().join("data"), dir.path().join("web"), ai).with_admin_account("owner@example.com")
}

async fn call(app: &Router, request: Request<Body>) -> (StatusCode, Value) {
    let response = app.clone().oneshot(request).await.expect("request");
    let status = response.status();
    let bytes = response.into_body().collect().await.expect("body").to_bytes();
    (status, serde_json::from_slice(&bytes).unwrap_or(Value::Null))
}

fn post(path: &str, token: Option<&str>, body: Value) -> Request<Body> {
    let mut builder = Request::builder().method("POST").uri(path).header("content-type", "application/json");
    if let Some(token) = token {
        builder = builder.header("authorization", format!("Bearer {token}"));
    }
    builder.body(Body::from(body.to_string())).unwrap()
}

fn get(path: &str, token: Option<&str>) -> Request<Body> {
    let mut builder = Request::builder().method("GET").uri(path);
    if let Some(token) = token {
        builder = builder.header("authorization", format!("Bearer {token}"));
    }
    builder.body(Body::empty()).unwrap()
}

async fn register(app: &Router, name: &str, email: &str) -> Value {
    let req = Request::builder()
        .method("POST")
        .uri("/api/auth/register")
        .header("content-type", "application/json")
        .header("x-keystone-token", "1")
        .body(Body::from(json!({ "name": name, "email": email, "password": "longenough1" }).to_string()))
        .unwrap();
    let (status, body) = call(app, req).await;
    assert_eq!(status, StatusCode::OK, "register {email}: {body}");
    body
}

#[tokio::test]
async fn roles_and_plan_limits_guard_the_server_ai() {
    let (base, calls) = mock_ai().await;
    let dir = TempDir::new().unwrap();
    let ai = AiConfig::new(&base, "server-key", "mock-model", 5);
    let _app = build_router(state_in(&dir, ai.clone()));
    let _owner_seed = register(&_app, "Owner", "owner@example.com").await;
    let app = build_router(state_in(&dir, ai));

    let owner_token = register(&app, "Other Owner", "other@example.com").await;
    let _ = owner_token; // the configured owner email was registered above; sign in below via a fresh login
    let login_req = Request::builder()
        .method("POST")
        .uri("/api/auth/login")
        .header("content-type", "application/json")
        .header("x-keystone-token", "1")
        .body(Body::from(json!({ "email": "owner@example.com", "password": "longenough1" }).to_string()))
        .unwrap();
    let (status, owner) = call(&app, login_req).await;
    assert_eq!(status, StatusCode::OK, "{owner}");
    let owner_token = owner["token"].as_str().unwrap().to_string();
    assert_eq!(owner["role"], "owner");
    assert_eq!(owner["plan"]["daily_limit"], Value::Null);

    let student = register(&app, "Student", "student@example.com").await;
    let student_token = student["token"].as_str().unwrap().to_string();
    assert_eq!(student["role"], "free", "new accounts start on the Free Plan");
    assert_eq!(student["is_admin"], false);
    assert_eq!(student["plan"]["label"], "Free Plan");
    assert_eq!(student["plan"]["daily_limit"], 15);

    let pro = register(&app, "Pro", "pro@example.com").await;
    let pro_token = pro["token"].as_str().unwrap().to_string();
    let vip = register(&app, "Vip", "vip@example.com").await;
    let vip_token = vip["token"].as_str().unwrap().to_string();

    // Anonymous plan check is the Free Plan and gives no usage away.
    let (status, anon) = call(&app, get("/api/ai/plan", None)).await;
    assert_eq!(status, StatusCode::OK, "{anon}");
    assert_eq!(anon["plan"]["signed_in"], false);
    assert_eq!(anon["plan"]["daily_limit"], 15);

    // Owner gives PRO and VIP roles from the admin panel.
    let (_, list) = call(&app, get("/api/admin/accounts", Some(&owner_token))).await;
    let accounts = list["accounts"].as_array().unwrap();
    let pro_id = accounts.iter().find(|a| a["email"] == "pro@example.com").unwrap()["id"].as_str().unwrap().to_string();
    let vip_id = accounts.iter().find(|a| a["email"] == "vip@example.com").unwrap()["id"].as_str().unwrap().to_string();
    let (status, body) = call(&app, post("/api/admin/accounts/update", Some(&owner_token), json!({ "id": pro_id, "role": "pro" }))).await;
    assert_eq!(status, StatusCode::OK, "{body}");
    let (status, body) = call(&app, post("/api/admin/accounts/update", Some(&owner_token), json!({ "id": vip_id, "role": "vip" }))).await;
    assert_eq!(status, StatusCode::OK, "{body}");
    let (_, pro_me) = call(&app, get("/api/auth/me", Some(&pro_token))).await;
    assert_eq!(pro_me["role"], "pro");
    assert_eq!(pro_me["is_admin"], false);
    assert_eq!(pro_me["plan"]["daily_limit"], 120);
    let (_, vip_me) = call(&app, get("/api/auth/me", Some(&vip_token))).await;
    assert_eq!(vip_me["role"], "vip");
    assert_eq!(vip_me["plan"]["daily_limit"], Value::Null);
    assert_eq!(vip_me["plan"]["max_output_tokens"], 8192);

    // Legacy "user" roles map to the Free Plan.
    let (status, _) = call(&app, post("/api/admin/accounts/update", Some(&owner_token), json!({ "id": pro_id, "role": "user" }))).await;
    assert_eq!(status, StatusCode::OK);
    let (_, free_me) = call(&app, get("/api/auth/me", Some(&pro_token))).await;
    assert_eq!(free_me["role"], "free");
    // Put PRO back for the rest of the test.
    let _ = call(&app, post("/api/admin/accounts/update", Some(&owner_token), json!({ "id": pro_id, "role": "pro" }))).await;

    let one = json!([{ "role": "user", "content": "Hi" }]);
    // Free Plan: capped answer length, small message count and 15 requests a day.
    let (status, body) = call(&app, post("/api/ai/chat", Some(&student_token), json!({ "messages": one }))).await;
    assert_eq!(status, StatusCode::OK, "{body}");
    assert_eq!(calls.lock().await[0]["max_tokens"], 1024);
    assert_eq!(body["plan"]["remaining"], 14);
    let too_many: Vec<Value> = (0..13).map(|_| json!({ "role": "user", "content": "Hi" })).collect();
    let (status, body) = call(&app, post("/api/ai/chat", Some(&student_token), json!({ "messages": too_many }))).await;
    assert_eq!(status, StatusCode::BAD_REQUEST);
    assert_eq!(body["error"], "invalid_messages");
    for _ in 1..15 {
        let (status, body) = call(&app, post("/api/ai/chat", Some(&student_token), json!({ "messages": one }))).await;
        assert_eq!(status, StatusCode::OK, "{body}");
    }
    let (status, body) = call(&app, post("/api/ai/chat", Some(&student_token), json!({ "messages": one }))).await;
    assert_eq!(status, StatusCode::TOO_MANY_REQUESTS, "{body}");
    assert_eq!(body["error"], "ai_limit_reached");
    assert!(body["message"].as_str().unwrap().contains("Free Plan"));
    let (_, plan) = call(&app, get("/api/ai/plan", Some(&student_token))).await;
    assert_eq!(plan["plan"]["remaining"], 0);

    // PRO: more room and longer answers, but still a daily limit.
    let before = calls.lock().await.len();
    let (status, body) = call(&app, post("/api/ai/chat", Some(&pro_token), json!({ "messages": one, "max_tokens": 9999 }))).await;
    assert_eq!(status, StatusCode::OK, "{body}");
    {
        let recorded = calls.lock().await;
        assert_eq!(recorded.len(), before + 1);
        assert_eq!(recorded[before]["max_tokens"], 3072, "PRO answer length is capped at 3072, not the requested 9999");
    }

    // VIP: unrestricted - longer conversations and full 8192-token answers.
    let long_chat: Vec<Value> = (0..20).map(|_| json!({ "role": "user", "content": "Explain photosynthesis" })).collect();
    let (status, body) = call(&app, post("/api/ai/chat", Some(&vip_token), json!({ "messages": long_chat, "max_tokens": 9999 }))).await;
    assert_eq!(status, StatusCode::OK, "{body}");
    assert_eq!(calls.lock().await.last().unwrap()["max_tokens"], 8192);
    let (_, vip_plan) = call(&app, get("/api/ai/plan", Some(&vip_token))).await;
    assert_eq!(vip_plan["plan"]["daily_limit"], Value::Null);
}

#[tokio::test]
async fn profile_picture_bio_tags_and_privacy_are_saved() {
    let (base, _calls) = mock_ai().await;
    let dir = TempDir::new().unwrap();
    let app = build_router(state_in(&dir, AiConfig::new(&base, "key", "mock-model", 5)));
    let alice = register(&app, "Alice", "alice@example.com").await;
    let alice_token = alice["token"].as_str().unwrap().to_string();
    let bob = register(&app, "Bob", "bob@example.com").await;
    let _ = bob;
    assert!(!alice["profile"]["friend_code"].as_str().unwrap().is_empty());
    assert_ne!(alice["profile"]["friend_code"], alice["code"], "friend code is not the secret sync code");
    assert_eq!(alice["plan"]["label"], "Free Plan");

    let avatar = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
    let (status, body) = call(
        &app,
        post(
            "/api/account/profile",
            Some(&alice_token),
            json!({
                "name": "Alice A",
                "username": "alice.revises",
                "bio": "Year 11 · aiming for all 9s",
                "avatar": avatar,
                "tags": ["Year 11", "GCSE", "Science", "Notes", "Maths", "Extra sixth tag"],
                "badges": ["first-steps", "streak-7", "NOT VALID", "first-steps"],
                "show_badges": false,
                "share_study_time": false,
                "allow_friends": false
            }),
        ),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "{body}");
    assert_eq!(body["user"]["name"], "Alice A");
    assert_eq!(body["user"]["username"], "alice.revises");
    assert_eq!(body["profile"]["bio"], "Year 11 · aiming for all 9s");
    assert_eq!(body["profile"]["avatar"], avatar);
    let tags: Vec<String> = serde_json::from_value(body["profile"]["tags"].clone()).unwrap();
    assert_eq!(tags.len(), 5, "at most five profile tags: {tags:?}");
    assert_eq!(tags[0], "Year 11");
    assert_eq!(body["profile"]["badges"], json!(["first-steps", "streak-7"]));
    assert_eq!(body["profile"]["show_badges"], false);
    assert_eq!(body["profile"]["share_study_time"], false);
    assert_eq!(body["profile"]["allow_friends"], false);

    // /me returns the same profile for other devices.
    let (_, me) = call(&app, get("/api/auth/me", Some(&alice_token))).await;
    assert_eq!(me["profile"]["bio"], "Year 11 · aiming for all 9s");
    assert_eq!(me["user"]["username"], "alice.revises");

    // Bad pictures and other users' usernames are rejected.
    let (status, body) = call(&app, post("/api/account/profile", Some(&alice_token), json!({ "avatar": "data:text/html;base64,PHNjcmlwdD4=" }))).await;
    assert_eq!(status, StatusCode::BAD_REQUEST, "{body}");
    let (status, body) = call(&app, post("/api/account/profile", Some(&alice_token), json!({ "avatar": format!("data:image/png;base64,{}", "A".repeat(230_000)) }))).await;
    assert_eq!(status, StatusCode::BAD_REQUEST, "{body}");
    let (status, body) = call(&app, post("/api/account/profile", Some(&alice_token), json!({ "username": "bob" }))).await;
    assert_eq!(status, StatusCode::CONFLICT, "{body}");
    assert_eq!(body["error"], "username_taken");
    let (status, _) = call(&app, post("/api/account/profile", None, json!({ "bio": "no session" }))).await;
    assert_eq!(status, StatusCode::UNAUTHORIZED);
}

#[tokio::test]
async fn friends_share_study_time_only_when_allowed() {
    let (base, _calls) = mock_ai().await;
    let dir = TempDir::new().unwrap();
    let app = build_router(state_in(&dir, AiConfig::new(&base, "key", "mock-model", 5)));
    let alice = register(&app, "Alice", "alice@example.com").await;
    let bob = register(&app, "Bob", "bob@example.com").await;
    let carol = register(&app, "Carol", "carol@example.com").await;
    let a = alice["token"].as_str().unwrap().to_string();
    let b = bob["token"].as_str().unwrap().to_string();
    let c = carol["token"].as_str().unwrap().to_string();
    let alice_code = alice["profile"]["friend_code"].as_str().unwrap().to_string();
    let bob_id = bob["user"]["id"].as_str().unwrap().to_string();
    let _ = carol;

    let (status, _) = call(&app, get("/api/social", None)).await;
    assert_eq!(status, StatusCode::UNAUTHORIZED);
    let (status, empty) = call(&app, get("/api/social", Some(&a))).await;
    assert_eq!(status, StatusCode::OK, "{empty}");
    assert_eq!(empty["friends"].as_array().unwrap().len(), 0);
    assert_eq!(empty["me"]["friend_code"], alice_code);

    // Bob adds Alice with her public friend code.
    let (status, sent) = call(&app, post("/api/social/request", Some(&b), json!({ "query": alice_code }))).await;
    assert_eq!(status, StatusCode::OK, "{sent}");
    assert_eq!(sent["outgoing"].as_array().unwrap().len(), 1);
    let (status, again) = call(&app, post("/api/social/request", Some(&b), json!({ "query": format!("@{}", alice["user"]["username"].as_str().unwrap()) }))).await;
    assert_eq!(status, StatusCode::CONFLICT);
    assert_eq!(again["error"], "request_sent");

    // Alice sees the request and accepts it.
    let (_, inbox) = call(&app, get("/api/social", Some(&a))).await;
    let incoming = inbox["incoming"].as_array().unwrap();
    assert_eq!(incoming.len(), 1);
    assert_eq!(incoming[0]["username"].as_str().unwrap().to_lowercase(), "bob");
    let request_id = incoming[0]["request_id"].as_str().unwrap().to_string();
    let (status, accepted) = call(&app, post("/api/social/respond", Some(&a), json!({ "id": request_id, "accept": true }))).await;
    assert_eq!(status, StatusCode::OK, "{accepted}");
    assert_eq!(accepted["friends"].as_array().unwrap().len(), 1);
    assert_eq!(accepted["friends"][0]["username"].as_str().unwrap().to_lowercase(), "bob");

    // Alice shares 150 minutes; Bob sees it. Carol cannot see it (not a friend).
    let (status, act) = call(&app, post("/api/social/activity", Some(&a), json!({ "minutes": 150 }))).await;
    assert_eq!(status, StatusCode::OK, "{act}");
    assert_eq!(act["study_minutes"], 150);
    let (_, bob_social) = call(&app, get("/api/social", Some(&b))).await;
    let friend = &bob_social["friends"][0];
    assert_eq!(friend["username"].as_str().unwrap().to_lowercase(), "alice");
    assert_eq!(friend["week_minutes"], 150);
    assert_eq!(friend["role"], "free");

    // Turning sharing off hides the time from friends, and badges can be hidden too.
    let _ = call(
        &app,
        post("/api/account/profile", Some(&a), json!({ "share_study_time": false, "show_badges": false, "badges": ["first-steps"] })),
    )
    .await;
    let (_, bob_social) = call(&app, get("/api/social", Some(&b))).await;
    let friend = &bob_social["friends"][0];
    assert_eq!(friend["week_minutes"], Value::Null);
    assert_eq!(friend["sharing"], false);
    assert_eq!(friend["badges"], json!([]));
    assert_eq!(friend["badges_hidden"], true);

    // Carol cannot add Alice while Alice has friend requests switched off.
    let _ = call(&app, post("/api/account/profile", Some(&a), json!({ "allow_friends": false }))).await;
    let (status, blocked) = call(&app, post("/api/social/request", Some(&c), json!({ "query": "@alice" }))).await;
    assert_eq!(status, StatusCode::FORBIDDEN, "{blocked}");
    assert_eq!(blocked["error"], "friends_off");
    let (_, carol_social) = call(&app, get("/api/social", Some(&c))).await;
    assert_eq!(carol_social["friends"].as_array().unwrap().len(), 0);

    // Alice can remove Bob, and unknown handles give a clear error.
    let (status, removed) = call(&app, post("/api/social/remove", Some(&a), json!({ "id": bob_id }))).await;
    assert_eq!(status, StatusCode::OK, "{removed}");
    assert_eq!(removed["friends"].as_array().unwrap().len(), 0);
    let (status, missing) = call(&app, post("/api/social/request", Some(&a), json!({ "query": "NOBODY-HERE" }))).await;
    assert_eq!(status, StatusCode::NOT_FOUND);
    assert_eq!(missing["error"], "friend_not_found");
    let (status, self_add) = call(&app, post("/api/social/request", Some(&a), json!({ "query": alice_code }))).await;
    assert_eq!(status, StatusCode::BAD_REQUEST);
    assert_eq!(self_add["error"], "self_friend");
}

#[tokio::test]
async fn admin_alerts_are_only_for_admins() {
    let (base, _calls) = mock_ai().await;
    let dir = TempDir::new().unwrap();
    let ai = AiConfig::new(&base, "key", "mock-model", 5);
    let _seed = build_router(state_in(&dir, ai.clone()));
    let _ = register(&_seed, "Owner", "owner@example.com").await;
    let app = build_router(state_in(&dir, ai));
    let login = Request::builder()
        .method("POST")
        .uri("/api/auth/login")
        .header("content-type", "application/json")
        .header("x-keystone-token", "1")
        .body(Body::from(json!({ "email": "owner@example.com", "password": "longenough1" }).to_string()))
        .unwrap();
    let (_, owner) = call(&app, login).await;
    let owner_token = owner["token"].as_str().unwrap().to_string();
    let student = register(&app, "Student", "student@example.com").await;
    let student_token = student["token"].as_str().unwrap().to_string();

    // Normal accounts never see admin alerts.
    let (status, body) = call(&app, get("/api/admin/notifications", Some(&student_token))).await;
    assert_eq!(status, StatusCode::FORBIDDEN, "{body}");
    assert_eq!(body["error"], "not_admin");

    // A student sends feedback; the owner's admin alert sees it.
    let (status, _) = call(&app, post("/api/feedback", Some(&student_token), json!({ "kind": "idea", "message": "Please add a dark calendar", "page": "/app" }))).await;
    assert_eq!(status, StatusCode::OK);
    let (status, alerts) = call(&app, get("/api/admin/notifications?since=0", Some(&owner_token))).await;
    assert_eq!(status, StatusCode::OK, "{alerts}");
    assert!(alerts["new_feedback"].as_i64().unwrap() >= 1);
    assert!(alerts["open_feedback"].as_i64().unwrap() >= 1);
    // With no new feedback since now, the "new" count is zero.
    let future = chrono::Utc::now().timestamp_millis() + 60_000;
    let (_, none) = call(&app, get(&format!("/api/admin/notifications?since={future}"), Some(&owner_token))).await;
    assert_eq!(none["new_feedback"], 0);
    assert!(none["open_feedback"].as_i64().unwrap() >= 1);

    // A VIP is still not an admin and cannot read admin alerts.
    let (_, list) = call(&app, get("/api/admin/accounts", Some(&owner_token))).await;
    let student_id = list["accounts"].as_array().unwrap().iter().find(|a| a["email"] == "student@example.com").unwrap()["id"].as_str().unwrap().to_string();
    let (status, _) = call(&app, post("/api/admin/accounts/update", Some(&owner_token), json!({ "id": student_id, "role": "vip" }))).await;
    assert_eq!(status, StatusCode::OK);
    let (status, _) = call(&app, get("/api/admin/notifications", Some(&student_token))).await;
    assert_eq!(status, StatusCode::FORBIDDEN);
}

fn unix_ms() -> i64 {
    std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap().as_millis() as i64
}

#[tokio::test]
async fn statuses_messages_and_friend_streaks_work_for_friends_only() {
    let (base, _calls) = mock_ai().await;
    let dir = TempDir::new().unwrap();
    let app = build_router(state_in(&dir, AiConfig::new(&base, "key", "mock-model", 5)));
    let alice = register(&app, "Alice", "alice-social@example.com").await;
    let bob = register(&app, "Bob", "bob-social@example.com").await;
    let carol = register(&app, "Carol", "carol-social@example.com").await;
    let a = alice["token"].as_str().unwrap().to_string();
    let b = bob["token"].as_str().unwrap().to_string();
    let c = carol["token"].as_str().unwrap().to_string();
    let alice_code = alice["profile"]["friend_code"].as_str().unwrap().to_string();
    let bob_id = bob["user"]["id"].as_str().unwrap().to_string();
    let alice_id = alice["user"]["id"].as_str().unwrap().to_string();

    // Statuses: saved for the account, trimmed, and empty for a stranger's own feed.
    let (status, body) = call(&app, post("/api/social/status", Some(&a), json!({ "text": "  Revising biology  " }))).await;
    assert_eq!(status, StatusCode::OK, "{body}");
    assert_eq!(body["me"]["status"], "Revising biology");
    let (_, stranger) = call(&app, get("/api/social", Some(&c))).await;
    assert_eq!(stranger["me"]["status"], "");

    // Become friends (Bob asks, Alice accepts).
    let (status, _) = call(&app, post("/api/social/request", Some(&b), json!({ "query": alice_code }))).await;
    assert_eq!(status, StatusCode::OK);
    let (_, alice_state) = call(&app, get("/api/social", Some(&a))).await;
    let request_id = alice_state["incoming"][0]["request_id"].as_str().unwrap().to_string();
    let (status, _) = call(&app, post("/api/social/respond", Some(&a), json!({ "id": request_id, "accept": true }))).await;
    assert_eq!(status, StatusCode::OK);

    // Friends see the status and can message each other. Strangers cannot.
    let (_, bob_state) = call(&app, get("/api/social", Some(&b))).await;
    assert_eq!(bob_state["friends"][0]["status"], "Revising biology");
    let (status, err) = call(&app, get(&format!("/api/social/messages?with={alice_id}"), Some(&c))).await;
    assert_eq!(status, StatusCode::FORBIDDEN, "{err}");
    assert_eq!(err["error"], "not_friends");
    let (status, err) = call(&app, post("/api/social/messages/send", Some(&c), json!({ "to": alice_id, "body": "Hi" }))).await;
    assert_eq!(status, StatusCode::FORBIDDEN, "{err}");

    let (status, sent) = call(&app, post("/api/social/messages/send", Some(&a), json!({ "to": bob_id, "body": "Ready for the test?" }))).await;
    assert_eq!(status, StatusCode::OK, "{sent}");
    assert_eq!(sent["message"]["body"], "Ready for the test?");
    assert_eq!(sent["message"]["from_me"], true);
    let (_, bob_state) = call(&app, get("/api/social", Some(&b))).await;
    let row = &bob_state["friends"][0];
    assert_eq!(row["unread"], 1);
    assert_eq!(row["last_message"], "Ready for the test?");
    assert_eq!(row["last_message_from_me"], false);
    assert_eq!(bob_state["me"]["unread_messages"], 1);
    // Opening the conversation marks their messages as read.
    let (status, convo) = call(&app, get(&format!("/api/social/messages?with={alice_id}"), Some(&b))).await;
    assert_eq!(status, StatusCode::OK, "{convo}");
    assert_eq!(convo["messages"].as_array().unwrap().len(), 1);
    assert_eq!(convo["messages"][0]["from_me"], false);
    let (_, bob_state) = call(&app, get("/api/social", Some(&b))).await;
    assert_eq!(bob_state["friends"][0]["unread"], 0);
    let (status, reply) = call(&app, post("/api/social/messages/send", Some(&b), json!({ "to": alice_id, "body": "Yes!" }))).await;
    assert_eq!(status, StatusCode::OK, "{reply}");
    let (_, convo) = call(&app, get(&format!("/api/social/messages?with={bob_id}"), Some(&a))).await;
    assert_eq!(convo["messages"].as_array().unwrap().len(), 2);
    assert_eq!(convo["messages"][1]["from_me"], false);
    // Empty messages are rejected.
    let (status, err) = call(&app, post("/api/social/messages/send", Some(&a), json!({ "to": bob_id, "body": "   " }))).await;
    assert_eq!(status, StatusCode::BAD_REQUEST, "{err}");

    // Friend streak: three shared study days in a row (today and the two days before).
    let now = unix_ms();
    let day = 86_400_000i64;
    let mut alice_sessions = Vec::new();
    let mut bob_sessions = Vec::new();
    for i in 0..3 {
        let at = now - 5_000 - i * day;
        alice_sessions.push(json!({ "id": format!("focus:a{i}:maths"), "at": at, "minutes": 20, "subject_id": "mathematics", "label": "Focus" }));
        bob_sessions.push(json!({ "id": format!("focus:b{i}:maths"), "at": at, "minutes": 25, "subject_id": "mathematics", "label": "Focus" }));
    }
    let (status, _) = call(&app, post("/api/study/sync", Some(&a), json!({ "sessions": alice_sessions }))).await;
    assert_eq!(status, StatusCode::OK);
    let (status, _) = call(&app, post("/api/study/sync", Some(&b), json!({ "sessions": bob_sessions }))).await;
    assert_eq!(status, StatusCode::OK);
    let (_, bob_state) = call(&app, get("/api/social", Some(&b))).await;
    let row = &bob_state["friends"][0];
    assert_eq!(row["friend_streak_days"], 3);
    assert_eq!(row["friend_streak_best"], 3);
    assert_eq!(row["friend_streak_today"], true);
    assert_eq!(row["my_studied_today"], true);
    assert_eq!(bob_state["me"]["studied_today"], true);

    // Clearing the status removes it for friends.
    let (status, cleared) = call(&app, post("/api/social/status", Some(&a), json!({ "text": "" }))).await;
    assert_eq!(status, StatusCode::OK, "{cleared}");
    assert_eq!(cleared["me"]["status"], "");
    let (_, bob_state) = call(&app, get("/api/social", Some(&b))).await;
    assert_eq!(bob_state["friends"][0]["status"], "");
}
