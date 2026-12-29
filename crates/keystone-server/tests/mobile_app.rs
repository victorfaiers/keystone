//! Mobile app checks: Bearer sessions, CORS and the in-app Android update endpoints.
//! These tests are fully offline: the GitHub repository is left empty.

use axum::body::Body;
use axum::http::{header, Request, StatusCode};
use http_body_util::BodyExt;
use keystone_server::{build_router, AiConfig, AppState};
use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use tempfile::TempDir;
use tower::ServiceExt;

fn no_ai() -> AiConfig {
    AiConfig::new("http://127.0.0.1:1/v1", "", "auto", 5)
}

fn state_in(dir: &TempDir) -> AppState {
    let web = dir.path().join("web");
    std::fs::create_dir_all(&web).unwrap();
    std::fs::write(web.join("index.html"), "<!doctype html><title>App shell</title>").unwrap();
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

fn post(path: &str, body: Value, bearer: Option<&str>) -> Request<Body> {
    let mut builder = Request::builder().method("POST").uri(path).header("content-type", "application/json");
    if let Some(token) = bearer {
        builder = builder.header(header::AUTHORIZATION, format!("Bearer {token}"));
    }
    builder.body(Body::from(body.to_string())).unwrap()
}

fn get_bearer(path: &str, token: &str) -> Request<Body> {
    Request::builder()
        .method("GET")
        .uri(path)
        .header(header::AUTHORIZATION, format!("Bearer {token}"))
        .body(Body::empty())
        .unwrap()
}

fn get(path: &str) -> Request<Body> {
    Request::builder().method("GET").uri(path).body(Body::empty()).unwrap()
}

#[tokio::test]
async fn bearer_token_signs_in_checks_session_and_signs_out() {
    let dir = TempDir::new().unwrap();
    let app = build_router(state_in(&dir));

    // App shells ask for a session token in the reply (x-keystone-token: 1), next to the cookie.
    let mut register = post("/api/auth/register", json!({ "name": "Sam", "email": "sam@example.com", "password": "longenough1" }), None);
    register.headers_mut().insert("x-keystone-token", "1".parse().unwrap());
    let created = call(&app, register).await;
    assert_eq!(created.status, StatusCode::OK, "{:?}", created.body);
    let token = created.body["token"].as_str().expect("register token").to_string();
    assert!(token.len() >= 16, "session token is long enough");
    assert!(created.headers.get(header::SET_COOKIE).is_some(), "browser cookie is still set");
    assert!(created.body.get("password").is_none());

    // The Bearer token identifies the account without any cookie.
    let who = call(&app, get_bearer("/api/auth/me", &token)).await;
    assert_eq!(who.status, StatusCode::OK);
    assert_eq!(who.body["authenticated"], true);
    assert_eq!(who.body["user"]["email"], "sam@example.com");
    // The session reply does not repeat the token; the app keeps the one it was given.
    assert!(who.body.get("token").is_none());

    // A forged Bearer token is not signed in.
    let forged = call(&app, get_bearer("/api/auth/me", "not-a-real-token")).await;
    assert_eq!(forged.status, StatusCode::OK);
    assert_eq!(forged.body["authenticated"], false);

    // Login from an app shell returns a fresh token that also works.
    let mut login_req = post("/api/auth/login", json!({ "email": "sam@example.com", "password": "longenough1" }), None);
    login_req.headers_mut().insert("x-keystone-token", "1".parse().unwrap());
    let login = call(&app, login_req).await;
    assert_eq!(login.status, StatusCode::OK, "{:?}", login.body);
    let token2 = login.body["token"].as_str().expect("login token").to_string();
    assert_ne!(token, token2);
    let who2 = call(&app, get_bearer("/api/auth/me", &token2)).await;
    assert_eq!(who2.body["authenticated"], true);

    // Logout with the Bearer token ends that session only.
    let out = call(&app, post("/api/auth/logout", json!({}), Some(&token2))).await;
    assert_eq!(out.status, StatusCode::OK);
    let after = call(&app, get_bearer("/api/auth/me", &token2)).await;
    assert_eq!(after.body["authenticated"], false);
    let still = call(&app, get_bearer("/api/auth/me", &token), ).await;
    assert_eq!(still.body["authenticated"], true);
}

#[tokio::test]
async fn cors_allows_native_app_origin_with_credentials_and_bearer_header() {
    let dir = TempDir::new().unwrap();
    let app = build_router(state_in(&dir));
    let preflight = Request::builder()
        .method("OPTIONS")
        .uri("/api/sync")
        .header("origin", "http://tauri.localhost")
        .header("access-control-request-method", "POST")
        .header("access-control-request-headers", "authorization, content-type")
        .body(Body::empty())
        .unwrap();
    let reply = call(&app, preflight).await;
    assert!(reply.status == StatusCode::OK || reply.status == StatusCode::NO_CONTENT, "{}", reply.status);
    assert_eq!(reply.headers.get("access-control-allow-origin").unwrap(), "http://tauri.localhost");
    assert_eq!(reply.headers.get("access-control-allow-credentials").unwrap(), "true");
    let allowed = reply.headers.get("access-control-allow-headers").unwrap().to_str().unwrap().to_ascii_lowercase();
    assert!(allowed.contains("authorization"), "{allowed}");
}

#[tokio::test]
async fn app_update_reports_newer_local_apk_and_serves_it() {
    let dir = TempDir::new().unwrap();
    let state = state_in(&dir);
    let downloads = state.downloads_dir.clone();
    let apk_bytes = b"fake apk bytes for the in-app updater".to_vec();
    std::fs::write(downloads.join("Keystone-android.apk"), &apk_bytes).unwrap();
    let sha256: String = Sha256::digest(&apk_bytes).iter().map(|b| format!("{b:02x}")).collect();
    std::fs::write(
        downloads.join(".android-release.json"),
        json!({ "version": "0.2.0", "file": "Keystone-android.apk", "size": apk_bytes.len(), "sha256": sha256 }).to_string(),
    )
    .unwrap();
    let app = build_router(state);

    // Older app version: a newer build is offered.
    let older = call(&app, get("/api/app/update?platform=android&version=0.1.9")).await;
    assert_eq!(older.status, StatusCode::OK, "{:?}", older.body);
    assert_eq!(older.body["ok"], true);
    assert_eq!(older.body["platform"], "android");
    assert_eq!(older.body["latest_version"], "0.2.0");
    assert_eq!(older.body["current_version"], "0.1.9");
    assert_eq!(older.body["available"], true);
    assert_eq!(older.body["file"], "Keystone-android.apk");
    assert_eq!(older.body["url"], "/downloads/Keystone-android.apk?v=0.2.0");
    assert_eq!(older.body["size"], apk_bytes.len() as u64);
    assert_eq!(older.body["sha256"], sha256.as_str());

    // Same or newer app version: no update.
    let same = call(&app, get("/api/app/update?platform=android&version=0.2.0")).await;
    assert_eq!(same.body["available"], false);
    let newer = call(&app, get("/api/app/update?platform=android&version=0.2.1")).await;
    assert_eq!(newer.body["available"], false);
    // No version given: any build is offered.
    let empty = call(&app, get("/api/app/update")).await;
    assert_eq!(empty.body["available"], true);

    // Other platforms have no build here.
    let other = call(&app, get("/api/app/update?platform=windows&version=0.1.9")).await;
    assert_eq!(other.body["ok"], false);

    // The listed download is the local APK, first and only (hidden files stay hidden).
    let listed = call(&app, get("/api/downloads")).await;
    let items = listed.body["items"].as_array().unwrap();
    assert_eq!(items.len(), 1);
    assert_eq!(items[0]["kind"], "android");
    assert_eq!(items[0]["name"], "Keystone-android.apk");
    assert_eq!(items[0]["url"], "/downloads/Keystone-android.apk");
    assert_eq!(items[0]["size"], apk_bytes.len() as u64);

    // The APK is served, and hidden metadata is never served.
    let apk = call(&app, get("/downloads/Keystone-android.apk")).await;
    assert_eq!(apk.status, StatusCode::OK);
    assert_eq!(apk.bytes, apk_bytes);
    assert_eq!(apk.headers.get(header::CONTENT_TYPE).unwrap(), "application/vnd.android.package-archive");
    assert!(apk.headers.get(header::CONTENT_DISPOSITION).unwrap().to_str().unwrap().contains("attachment"));
    let hidden = call(&app, get("/downloads/.android-release.json")).await;
    assert_eq!(hidden.status, StatusCode::BAD_REQUEST);

    // The GitHub proxy refuses when no repository is set (offline, no network call).
    let proxy = call(&app, get("/downloads/github/Keystone-android.apk")).await;
    assert_eq!(proxy.status, StatusCode::NOT_FOUND);
}

#[tokio::test]
async fn app_update_falls_back_to_newest_versioned_apk() {
    let dir = TempDir::new().unwrap();
    let state = state_in(&dir);
    let downloads = state.downloads_dir.clone();
    std::fs::write(downloads.join("Keystone-0.2.0-android.apk"), b"old build").unwrap();
    std::fs::write(downloads.join("Keystone-0.3.0-android.apk"), b"new build bytes").unwrap();
    let app = build_router(state);

    let reply = call(&app, get("/api/app/update?platform=android&version=0.2.0")).await;
    assert_eq!(reply.body["ok"], true, "{:?}", reply.body);
    assert_eq!(reply.body["latest_version"], "0.3.0");
    assert_eq!(reply.body["available"], true);
    assert_eq!(reply.body["file"], "Keystone-0.3.0-android.apk");
    assert_eq!(reply.body["url"], "/downloads/Keystone-0.3.0-android.apk?v=0.3.0");
    let expected: String = Sha256::digest(b"new build bytes").iter().map(|b| format!("{b:02x}")).collect();
    assert_eq!(reply.body["sha256"], expected.as_str());

    // Without a metadata file, the local Android download still sorts first.
    let listed = call(&app, get("/api/downloads")).await;
    let items = listed.body["items"].as_array().unwrap();
    assert_eq!(items[0]["kind"], "android");
}

#[tokio::test]
async fn app_update_offers_the_newest_windows_installer() {
    let dir = TempDir::new().unwrap();
    let state = state_in(&dir);
    let downloads = state.downloads_dir.clone();
    std::fs::write(downloads.join("Keystone-0.2.0-windows-setup.exe"), b"old setup").unwrap();
    std::fs::write(downloads.join("Keystone-0.3.0-windows-setup.exe"), b"new setup bytes").unwrap();
    std::fs::write(downloads.join("Keystone-0.3.0-windows-portable.exe"), b"portable bytes").unwrap();
    let app = build_router(state);

    let reply = call(&app, get("/api/app/update?platform=windows&version=0.2.0")).await;
    assert_eq!(reply.status, StatusCode::OK, "{:?}", reply.body);
    assert_eq!(reply.body["ok"], true, "{:?}", reply.body);
    assert_eq!(reply.body["platform"], "windows");
    assert_eq!(reply.body["latest_version"], "0.3.0");
    assert_eq!(reply.body["available"], true);
    assert_eq!(reply.body["file"], "Keystone-0.3.0-windows-setup.exe");
    assert!(reply.body["url"].as_str().unwrap().contains("/downloads/Keystone-0.3.0-windows-setup.exe"));

    let same = call(&app, get("/api/app/update?platform=windows&version=0.3.0")).await;
    assert_eq!(same.body["available"], false);
}
