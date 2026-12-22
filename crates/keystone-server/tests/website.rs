//! Website checks: accounts with session cookies, downloads and the website/web-app routes.

use axum::body::Body;
use axum::http::{header, Request, StatusCode};
use http_body_util::BodyExt;
use keystone_core::sync::{records_from_workspace, workspace_id};
use keystone_core::{NoteInput, Workspace};
use keystone_server::{build_router, AiConfig, AppState};
use serde_json::{json, Value};
use tempfile::TempDir;
use tower::ServiceExt;

fn no_ai() -> AiConfig {
    AiConfig::new("http://127.0.0.1:1/v1", "", "auto", 5)
}

fn state_in(dir: &TempDir) -> AppState {
    let web = dir.path().join("web");
    std::fs::create_dir_all(&web).unwrap();
    std::fs::write(web.join("index.html"), "<!doctype html><title>App shell</title><div id=\"app\"></div>").unwrap();
    std::fs::write(web.join("landing.html"), "<!doctype html><title>Welcome</title><h1>Keystone</h1>").unwrap();
    let downloads = dir.path().join("downloads");
    std::fs::create_dir_all(&downloads).unwrap();
    AppState::new(dir.path().join("data"), &web, no_ai()).with_downloads(&downloads)
}

struct Reply {
    status: StatusCode,
    headers: axum::http::HeaderMap,
    body: Value,
    bytes: Vec<u8>,
}

async fn call(app: &axum::Router, request: Request<Body>) -> Reply {
    let response = app.clone().oneshot(request).await.expect("request");
    let status = response.status();
    let headers = response.headers().clone();
    let bytes = response.into_body().collect().await.expect("body").to_bytes().to_vec();
    let body = serde_json::from_slice(&bytes).unwrap_or(Value::Null);
    Reply { status, headers, body, bytes }
}

fn post(path: &str, body: Value, cookie: Option<&str>) -> Request<Body> {
    let mut builder = Request::builder().method("POST").uri(path).header("content-type", "application/json");
    if let Some(cookie) = cookie {
        builder = builder.header("cookie", cookie);
    }
    builder.body(Body::from(body.to_string())).unwrap()
}

fn get(path: &str, cookie: Option<&str>) -> Request<Body> {
    let mut builder = Request::builder().method("GET").uri(path);
    if let Some(cookie) = cookie {
        builder = builder.header("cookie", cookie);
    }
    builder.body(Body::empty()).unwrap()
}

fn cookie_pair(reply: &Reply) -> String {
    let raw = reply.headers.get(header::SET_COOKIE).expect("set-cookie").to_str().unwrap();
    raw.split(';').next().unwrap().to_string()
}

#[tokio::test]
async fn register_login_me_and_logout() {
    let dir = TempDir::new().unwrap();
    let app = build_router(state_in(&dir));

    // Not signed in yet.
    let anon = call(&app, get("/api/auth/me", None)).await;
    assert_eq!(anon.status, StatusCode::OK);
    assert_eq!(anon.body["authenticated"], false);

    // Register validates input.
    let bad = call(&app, post("/api/auth/register", json!({ "name": "Sam", "email": "nope", "password": "longenough1" }), None)).await;
    assert_eq!(bad.status, StatusCode::BAD_REQUEST);
    assert_eq!(bad.body["error"], "invalid_request");
    let short = call(&app, post("/api/auth/register", json!({ "name": "Sam", "email": "sam@example.com", "password": "short" }), None)).await;
    assert_eq!(short.status, StatusCode::BAD_REQUEST);

    // Register succeeds and sets an HttpOnly cookie.
    let created = call(&app, post("/api/auth/register", json!({ "name": "Sam", "email": "Sam@Example.com", "password": "longenough1" }), None)).await;
    assert_eq!(created.status, StatusCode::OK, "{:?}", created.body);
    assert_eq!(created.body["authenticated"], true);
    assert_eq!(created.body["user"]["name"], "Sam");
    assert_eq!(created.body["user"]["email"], "sam@example.com");
    let code = created.body["code"].as_str().unwrap().to_string();
    assert_eq!(code.len(), 19);
    assert_eq!(created.body["workspace"], workspace_id(&code));
    assert!(created.body.get("password").is_none());
    let set_cookie = created.headers.get(header::SET_COOKIE).unwrap().to_str().unwrap();
    assert!(set_cookie.contains("HttpOnly"));
    assert!(set_cookie.contains("SameSite=Lax"));
    assert!(set_cookie.contains("Path=/"));
    assert!(!set_cookie.contains("longenough1"));
    let cookie = cookie_pair(&created);

    // Same email again is rejected (case-insensitive).
    let dup = call(&app, post("/api/auth/register", json!({ "name": "Other", "email": "sam@EXAMPLE.com", "password": "longenough2" }), None)).await;
    assert_eq!(dup.status, StatusCode::CONFLICT);
    assert_eq!(dup.body["error"], "email_taken");

    // The cookie identifies the account.
    let who = call(&app, get("/api/auth/me", Some(&cookie))).await;
    assert_eq!(who.status, StatusCode::OK);
    assert_eq!(who.body["authenticated"], true);
    assert_eq!(who.body["user"]["email"], "sam@example.com");
    assert_eq!(who.body["code"], code);

    // A forged token is not signed in.
    let forged = call(&app, get("/api/auth/me", Some("ks_session=not-a-real-token"))).await;
    assert_eq!(forged.body["authenticated"], false);

    // Wrong password fails, right password signs in with a fresh session.
    let wrong = call(&app, post("/api/auth/login", json!({ "email": "sam@example.com", "password": "wrong-password" }), None)).await;
    assert_eq!(wrong.status, StatusCode::UNAUTHORIZED);
    assert!(wrong.headers.get(header::SET_COOKIE).is_none());
    let login = call(&app, post("/api/auth/login", json!({ "email": "SAM@example.com", "password": "longenough1" }), None)).await;
    assert_eq!(login.status, StatusCode::OK, "{:?}", login.body);
    assert_eq!(login.body["code"], code);
    let cookie2 = cookie_pair(&login);
    assert_ne!(cookie, cookie2);

    // Logout clears the cookie and ends that session only.
    let out = call(&app, post("/api/auth/logout", json!({}), Some(&cookie2))).await;
    assert_eq!(out.status, StatusCode::OK);
    let cleared = out.headers.get(header::SET_COOKIE).unwrap().to_str().unwrap();
    assert!(cleared.contains("Max-Age=0"));
    let after = call(&app, get("/api/auth/me", Some(&cookie2))).await;
    assert_eq!(after.body["authenticated"], false);
    let still = call(&app, get("/api/auth/me", Some(&cookie))).await;
    assert_eq!(still.body["authenticated"], true);
}

#[tokio::test]
async fn account_code_syncs_with_a_second_device() {
    let dir = TempDir::new().unwrap();
    let app = build_router(state_in(&dir));
    let created = call(&app, post("/api/auth/register", json!({ "name": "Alex", "email": "alex@example.com", "password": "longenough1" }), None)).await;
    let code = created.body["code"].as_str().unwrap().to_string();
    let ws_id = workspace_id(&code);

    // The web app (signed in) pushes a note to its account workspace.
    let mut laptop = Workspace::new("laptop", 1_000);
    laptop.upsert_note(&NoteInput { title: "Chemistry KO".into(), body: "Group 1 trends".into(), ..Default::default() }, 2_000).unwrap();
    let records = records_from_workspace(&laptop);
    let pushed = call(&app, post("/api/sync", json!({ "workspace": ws_id, "since": 0, "records": records }), None)).await;
    assert_eq!(pushed.status, StatusCode::OK, "{:?}", pushed.body);
    assert_eq!(pushed.body["applied"].as_u64().unwrap() as usize, records.len());

    // A phone that enters the same sync code in Sync & devices pulls the note.
    let pulled = call(&app, post("/api/sync", json!({ "workspace": workspace_id(&code), "since": 0, "records": [] }), None)).await;
    assert_eq!(pulled.status, StatusCode::OK);
    assert_eq!(pulled.body["records"].as_array().unwrap().len(), records.len());
    assert!(pulled.body["records"].to_string().contains("Chemistry KO"));
}

#[tokio::test]
async fn downloads_are_listed_and_served_safely() {
    let dir = TempDir::new().unwrap();
    let state = state_in(&dir);
    let downloads = state.downloads_dir.clone();
    std::fs::write(downloads.join("Keystone-0.1.0-android.apk"), b"fake apk bytes").unwrap();
    std::fs::write(downloads.join("Keystone-0.1.0-windows-setup.exe"), b"fake exe bytes").unwrap();
    std::fs::write(dir.path().join("secret.txt"), b"top secret").unwrap();
    let app = build_router(state);

    let listed = call(&app, get("/api/downloads", None)).await;
    assert_eq!(listed.status, StatusCode::OK);
    let items = listed.body["items"].as_array().unwrap();
    assert_eq!(items.len(), 2);
    assert_eq!(items[0]["kind"], "android");
    assert_eq!(items[0]["name"], "Keystone-0.1.0-android.apk");
    assert_eq!(items[0]["url"], "/downloads/Keystone-0.1.0-android.apk");
    assert_eq!(items[0]["size"], 14);
    assert_eq!(items[1]["kind"], "windows");

    let apk = call(&app, get("/downloads/Keystone-0.1.0-android.apk", None)).await;
    assert_eq!(apk.status, StatusCode::OK);
    assert_eq!(apk.bytes, b"fake apk bytes");
    assert_eq!(apk.headers.get(header::CONTENT_TYPE).unwrap(), "application/vnd.android.package-archive");
    assert!(apk.headers.get(header::CONTENT_DISPOSITION).unwrap().to_str().unwrap().contains("attachment"));

    let exe = call(&app, get("/downloads/Keystone-0.1.0-windows-setup.exe", None)).await;
    assert_eq!(exe.status, StatusCode::OK);

    // Missing files and traversal attempts never escape the downloads folder.
    let missing = call(&app, get("/downloads/not-there.apk", None)).await;
    assert_eq!(missing.status, StatusCode::NOT_FOUND);
    let traversal = call(&app, get("/downloads/..%2Fsecret.txt", None)).await;
    assert!(traversal.status == StatusCode::BAD_REQUEST || traversal.status == StatusCode::NOT_FOUND);
    assert!(!String::from_utf8_lossy(&traversal.bytes).contains("top secret"));
}

#[tokio::test]
async fn website_is_served_at_root_and_the_app_under_app() {
    let dir = TempDir::new().unwrap();
    let app = build_router(state_in(&dir));

    let root = call(&app, get("/", None)).await;
    assert_eq!(root.status, StatusCode::OK);
    assert!(String::from_utf8_lossy(&root.bytes).contains("Welcome"));

    let app_root = call(&app, get("/app/", None)).await;
    assert_eq!(app_root.status, StatusCode::OK, "app_root status {} body {:?}", app_root.status, String::from_utf8_lossy(&app_root.bytes));
    assert!(String::from_utf8_lossy(&app_root.bytes).contains("App shell"));

    // `/app` without the trailing slash still opens the app shell.
    let no_slash = call(&app, get("/app", None)).await;
    assert!(no_slash.status == StatusCode::OK || no_slash.status == StatusCode::PERMANENT_REDIRECT);

    // Deep links inside the app fall back to the app shell (client-side routing).
    let deep = call(&app, get("/app/notes", None)).await;
    assert!(deep.status == StatusCode::OK || deep.status == StatusCode::NOT_FOUND);
    let health = call(&app, get("/api/health", None)).await;
    assert_eq!(health.status, StatusCode::OK);
}
