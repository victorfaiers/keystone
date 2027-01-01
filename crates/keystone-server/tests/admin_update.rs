use axum::http::StatusCode;
use http_body_util::BodyExt;
use keystone_server::{build_router, AiConfig, AppState};
use serde_json::Value;
use std::path::Path;
use std::process::Command;
use tempfile::TempDir;
use tower::ServiceExt;

fn no_ai() -> AiConfig {
    AiConfig::new("http://127.0.0.1:1/v1", "", "auto", 5)
}

fn state_in(dir: &TempDir, token: &str, app_dir: &Path) -> AppState {
    AppState::new(dir.path().join("data"), dir.path().join("web"), no_ai())
        .with_admin_update(token)
        .with_app_dir(app_dir)
}

async fn call(app: &axum::Router, request: axum::http::Request<axum::body::Body>) -> (StatusCode, Value) {
    let response = app.clone().oneshot(request).await.expect("request");
    let status = response.status();
    let bytes = response.into_body().collect().await.expect("body").to_bytes();
    let value = serde_json::from_slice(&bytes).unwrap_or(Value::Null);
    (status, value)
}

fn request(method: &str, path: &str, token: Option<&str>) -> axum::http::Request<axum::body::Body> {
    let mut builder = axum::http::Request::builder().method(method).uri(path);
    if let Some(token) = token {
        builder = builder.header("x-keystone-admin", token);
    }
    builder.body(axum::body::Body::empty()).unwrap()
}

fn bearer_request(method: &str, path: &str, token: &str) -> axum::http::Request<axum::body::Body> {
    axum::http::Request::builder()
        .method(method)
        .uri(path)
        .header("authorization", format!("Bearer {token}"))
        .body(axum::body::Body::empty())
        .unwrap()
}

async fn register_bearer(app: &axum::Router, name: &str, email: &str) -> String {
    let request = axum::http::Request::builder()
        .method("POST")
        .uri("/api/auth/register")
        .header("content-type", "application/json")
        .header("x-keystone-token", "1")
        .body(axum::body::Body::from(
            serde_json::json!({ "name": name, "email": email, "password": "longenough1" }).to_string(),
        ))
        .unwrap();
    let (status, body) = call(app, request).await;
    assert_eq!(status, StatusCode::OK, "{body}");
    body["token"].as_str().expect("register token").to_string()
}

async fn login_bearer(app: &axum::Router, email: &str) -> String {
    let request = axum::http::Request::builder()
        .method("POST")
        .uri("/api/auth/login")
        .header("content-type", "application/json")
        .header("x-keystone-token", "1")
        .body(axum::body::Body::from(
            serde_json::json!({ "email": email, "password": "longenough1" }).to_string(),
        ))
        .unwrap();
    let (status, body) = call(app, request).await;
    assert_eq!(status, StatusCode::OK, "{body}");
    body["token"].as_str().expect("login token").to_string()
}

fn git(dir: &Path, args: &[&str]) -> String {
    let out = Command::new("git").current_dir(dir).args(args).output().expect("git");
    assert!(out.status.success(), "git {:?} failed: {}", args, String::from_utf8_lossy(&out.stderr));
    String::from_utf8_lossy(&out.stdout).trim().to_string()
}

#[tokio::test]
async fn admin_update_is_off_without_a_token() {
    let dir = TempDir::new().unwrap();
    let app = build_router(state_in(&dir, "", dir.path()));
    let (status, body) = call(&app, request("GET", "/api/health", None)).await;
    assert_eq!(status, StatusCode::OK);
    assert!(body.get("admin_update").is_none(), "anonymous health does not reveal admin update state: {body}");

    let (status, body) = call(&app, request("GET", "/api/admin/update", None)).await;
    assert_eq!(status, StatusCode::FORBIDDEN);
    assert_eq!(body["error"], "admin_update_disabled");

    let (status, body) = call(&app, request("POST", "/api/admin/update", Some("anything"))).await;
    assert_eq!(status, StatusCode::FORBIDDEN);
    assert_eq!(body["error"], "admin_update_disabled");
}

#[tokio::test]
async fn admin_update_requires_the_right_token() {
    let dir = TempDir::new().unwrap();
    let app = build_router(state_in(&dir, "secret-admin", dir.path()));
    let (status, body) = call(&app, request("GET", "/api/health", None)).await;
    assert_eq!(status, StatusCode::OK);
    assert!(body.get("admin_update").is_none(), "anonymous health does not reveal admin update state: {body}");

    let (status, body) = call(&app, request("GET", "/api/admin/update", None)).await;
    assert_eq!(status, StatusCode::UNAUTHORIZED);
    assert_eq!(body["error"], "admin_unauthorized");

    let (status, body) = call(&app, request("GET", "/api/admin/update", Some("wrong"))).await;
    assert_eq!(status, StatusCode::UNAUTHORIZED);
    assert_eq!(body["error"], "admin_unauthorized");

    let (status, body) = call(&app, request("POST", "/api/admin/update", Some("wrong"))).await;
    assert_eq!(status, StatusCode::UNAUTHORIZED);
    assert_eq!(body["error"], "admin_unauthorized");
}

#[tokio::test]
async fn admin_update_rejects_a_folder_that_is_not_git() {
    let dir = TempDir::new().unwrap();
    let project = dir.path().join("project");
    std::fs::create_dir_all(&project).unwrap();
    let app = build_router(state_in(&dir, "secret-admin", &project));

    let (status, body) = call(&app, request("GET", "/api/admin/update", Some("secret-admin"))).await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(body["configured"], true);
    assert_eq!(body["can_update"], false);
    assert_eq!(body["updating"], false);
    assert!(body["message"].as_str().unwrap_or("").contains("not a git checkout"));

    let (status, body) = call(&app, request("POST", "/api/admin/update", Some("secret-admin"))).await;
    assert_eq!(status, StatusCode::CONFLICT);
    assert_eq!(body["error"], "cannot_update");
}

#[tokio::test]
async fn admin_update_reports_a_newer_github_commit_and_version() {
    let dir = TempDir::new().unwrap();
    let origin = dir.path().join("origin.git");
    let seed = dir.path().join("seed");
    let server = dir.path().join("server");
    std::fs::create_dir_all(&origin).unwrap();
    git(&origin, &["init", "--bare", "--quiet"]);
    git(dir.path(), &["clone", "--quiet", &origin.to_string_lossy(), &seed.to_string_lossy()]);
    git(&seed, &["config", "user.email", "keystone@example.com"]);
    git(&seed, &["config", "user.name", "Keystone Test"]);
    std::fs::write(
        seed.join("Cargo.toml"),
        "[workspace]\nmembers = []\n\n[workspace.package]\nversion = \"0.1.12\"\nedition = \"2021\"\n",
    )
    .unwrap();
    git(&seed, &["add", "Cargo.toml"]);
    git(&seed, &["commit", "--quiet", "-m", "v0.1.12"]);
    let branch = git(&seed, &["rev-parse", "--abbrev-ref", "HEAD"]);
    git(&seed, &["push", "--quiet", "origin", &branch]);
    git(dir.path(), &["clone", "--quiet", &origin.to_string_lossy(), &server.to_string_lossy()]);

    // Publish a newer commit with a new version on GitHub.
    std::fs::write(
        seed.join("Cargo.toml"),
        "[workspace]\nmembers = []\n\n[workspace.package]\nversion = \"0.1.13\"\nedition = \"2021\"\n",
    )
    .unwrap();
    git(&seed, &["add", "Cargo.toml"]);
    git(&seed, &["commit", "--quiet", "-m", "v0.1.13"]);
    git(&seed, &["push", "--quiet", "origin", &branch]);

    let app = build_router(state_in(&dir, "secret-admin", &server));
    let (status, body) = call(&app, request("GET", "/api/admin/update", Some("secret-admin"))).await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(body["can_update"], true);
    assert_eq!(body["dirty"], false);
    assert_eq!(body["update_available"], true);
    assert_eq!(body["latest_version"], "0.1.13");
    assert_eq!(body["version"], env!("CARGO_PKG_VERSION"));
    assert_ne!(body["commit"], body["latest_commit"]);

    // The server checkout is clean, so the admin update starts the update script.
    std::fs::create_dir_all(server.join("scripts")).unwrap();
    std::fs::write(
        server.join("scripts").join("update.sh"),
        "exit 0\n",
    )
    .unwrap();
    let (status, body) = call(&app, request("POST", "/api/admin/update", Some("secret-admin"))).await;
    assert_eq!(status, StatusCode::ACCEPTED);
    assert_eq!(body["started"], true);

    // A second click while the update runs is refused.
    let (status, body) = call(&app, request("POST", "/api/admin/update", Some("secret-admin"))).await;
    assert_eq!(status, StatusCode::CONFLICT);
    assert_eq!(body["error"], "update_in_progress");

    let (_, body) = call(&app, request("GET", "/api/admin/update", Some("secret-admin"))).await;
    assert_eq!(body["updating"], true);
    assert!(body.get("log_tail").is_some());
}

#[tokio::test]
async fn admin_update_refuses_local_changes() {
    let dir = TempDir::new().unwrap();
    let origin = dir.path().join("origin.git");
    let seed = dir.path().join("seed");
    let server = dir.path().join("server");
    std::fs::create_dir_all(&origin).unwrap();
    git(&origin, &["init", "--bare", "--quiet"]);
    git(dir.path(), &["clone", "--quiet", &origin.to_string_lossy(), &seed.to_string_lossy()]);
    git(&seed, &["config", "user.email", "keystone@example.com"]);
    git(&seed, &["config", "user.name", "Keystone Test"]);
    std::fs::write(seed.join("README.md"), "v1\n").unwrap();
    git(&seed, &["add", "README.md"]);
    git(&seed, &["commit", "--quiet", "-m", "first"]);
    let branch = git(&seed, &["rev-parse", "--abbrev-ref", "HEAD"]);
    git(&seed, &["push", "--quiet", "origin", &branch]);
    git(dir.path(), &["clone", "--quiet", &origin.to_string_lossy(), &server.to_string_lossy()]);
    std::fs::write(server.join("README.md"), "local edit\n").unwrap();

    let app = build_router(state_in(&dir, "secret-admin", &server));
    let (status, body) = call(&app, request("POST", "/api/admin/update", Some("secret-admin"))).await;
    assert_eq!(status, StatusCode::CONFLICT);
    assert_eq!(body["error"], "dirty_checkout");
}

#[tokio::test]
async fn admin_account_can_update_without_a_token() {
    let dir = TempDir::new().unwrap();
    let origin = dir.path().join("origin.git");
    let seed = dir.path().join("seed");
    let server = dir.path().join("server");
    std::fs::create_dir_all(&origin).unwrap();
    git(&origin, &["init", "--bare", "--quiet"]);
    git(dir.path(), &["clone", "--quiet", &origin.to_string_lossy(), &seed.to_string_lossy()]);
    git(&seed, &["config", "user.email", "keystone@example.com"]);
    git(&seed, &["config", "user.name", "Keystone Test"]);
    std::fs::write(seed.join("README.md"), "v1\n").unwrap();
    git(&seed, &["add", "README.md"]);
    git(&seed, &["commit", "--quiet", "-m", "first"]);
    let branch = git(&seed, &["rev-parse", "--abbrev-ref", "HEAD"]);
    git(&seed, &["push", "--quiet", "origin", &branch]);
    git(dir.path(), &["clone", "--quiet", &origin.to_string_lossy(), &server.to_string_lossy()]);
    std::fs::write(seed.join("README.md"), "v2\n").unwrap();
    git(&seed, &["add", "README.md"]);
    git(&seed, &["commit", "--quiet", "-m", "second"]);
    git(&seed, &["push", "--quiet", "origin", &branch]);

    // The admin account is set by email (case and spaces do not matter), with no admin token.
    // It must exist when the server starts.
    let state = AppState::new(dir.path().join("data"), dir.path().join("web"), no_ai());
    state.db.register("victor", "faiersvictor@gmail.com", "longenough1").unwrap();
    let state = state.with_admin_account(" FaiersVictor@Gmail.com ").with_app_dir(&server);
    let app = build_router(state);
    let (status, body) = call(&app, request("GET", "/api/health", None)).await;
    assert_eq!(status, StatusCode::OK);
    assert!(body.get("admin_account").is_none(), "anonymous health does not reveal the admin account setting: {body}");

    // No token and no session: refused.
    let (status, body) = call(&app, request("GET", "/api/admin/update", None)).await;
    assert_eq!(status, StatusCode::UNAUTHORIZED);
    assert_eq!(body["error"], "admin_unauthorized");

    // Another signed-in account is not the server admin.
    let other = register_bearer(&app, "Other", "other@example.com").await;
    let (_, me) = call(&app, bearer_request("GET", "/api/auth/me", &other)).await;
    assert_eq!(me["is_admin"], false);
    let (status, body) = call(&app, bearer_request("GET", "/api/admin/update", &other)).await;
    assert_eq!(status, StatusCode::UNAUTHORIZED);
    assert_eq!(body["error"], "admin_unauthorized");

    // The admin account uses the panel with its session only.
    let admin = login_bearer(&app, "faiersvictor@gmail.com").await;
    let (_, me) = call(&app, bearer_request("GET", "/api/auth/me", &admin)).await;
    assert_eq!(me["is_admin"], true);
    assert_eq!(me["user"]["name"], "victor");
    let (status, body) = call(&app, bearer_request("GET", "/api/admin/update", &admin)).await;
    assert_eq!(status, StatusCode::OK, "{body}");
    assert_eq!(body["configured"], true);
    assert_eq!(body["can_update"], true);
    assert_eq!(body["update_available"], true);

    std::fs::create_dir_all(server.join("scripts")).unwrap();
    std::fs::write(server.join("scripts").join("update.sh"), "exit 0\n").unwrap();
    let (status, body) = call(&app, bearer_request("POST", "/api/admin/update", &admin)).await;
    assert_eq!(status, StatusCode::ACCEPTED, "{body}");
    assert_eq!(body["started"], true);
}

#[tokio::test]
async fn newly_registered_account_cannot_claim_the_admin_email() {
    let dir = TempDir::new().unwrap();
    // No account with the admin email exists when the server starts.
    let state = AppState::new(dir.path().join("data"), dir.path().join("web"), no_ai())
        .with_admin_account("faiersvictor@gmail.com");
    let app = build_router(state);
    let (status, body) = call(&app, request("GET", "/api/health", None)).await;
    assert_eq!(status, StatusCode::OK);
    assert!(body.get("admin_account").is_none(), "anonymous health does not reveal the admin account setting: {body}");

    // Registering that email later does not make the new account an admin.
    let token = register_bearer(&app, "victor", "faiersvictor@gmail.com").await;
    let (_, me) = call(&app, bearer_request("GET", "/api/auth/me", &token)).await;
    assert_eq!(me["is_admin"], false);
    let (status, body) = call(&app, bearer_request("GET", "/api/admin/update", &token)).await;
    assert_eq!(status, StatusCode::UNAUTHORIZED);
    assert_eq!(body["error"], "admin_unauthorized");
}

fn json_admin_request(method: &str, path: &str, token: Option<&str>, body: serde_json::Value) -> axum::http::Request<axum::body::Body> {
    let mut builder = axum::http::Request::builder()
        .method(method)
        .uri(path)
        .header("content-type", "application/json");
    if let Some(token) = token {
        builder = builder.header("x-keystone-admin", token);
    }
    builder.body(axum::body::Body::from(body.to_string())).unwrap()
}

#[tokio::test]
async fn auto_update_is_off_by_default_and_persists_the_switch() {
    let dir = TempDir::new().unwrap();
    let app = build_router(state_in(&dir, "secret-admin", dir.path()));
    let (status, body) = call(&app, request("GET", "/api/admin/update", Some("secret-admin"))).await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(body["auto_update"], false);
    assert_eq!(body["last_auto_update_at"], serde_json::Value::Null);
    assert!(body["auto_update_check_seconds"].as_u64().unwrap_or(0) >= 30);

    // Enabling needs a git checkout.
    let (status, body) = call(
        &app,
        json_admin_request("POST", "/api/admin/auto-update", Some("secret-admin"), serde_json::json!({ "enabled": true })),
    )
    .await;
    assert_eq!(status, StatusCode::CONFLICT, "{body}");
    assert_eq!(body["error"], "cannot_update");

    // A git checkout accepts the switch and saves it in the data folder.
    let project = dir.path().join("project");
    std::fs::create_dir_all(&project).unwrap();
    git(&project, &["init", "--quiet"]);
    let app = build_router(state_in(&dir, "secret-admin", &project));
    let (status, body) = call(
        &app,
        json_admin_request("POST", "/api/admin/auto-update", Some("secret-admin"), serde_json::json!({ "enabled": true })),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "{body}");
    assert_eq!(body["enabled"], true);
    let saved = std::fs::read_to_string(dir.path().join("data").join("auto_update.json")).unwrap();
    assert!(saved.contains("\"enabled\": true"));
    let (_, body) = call(&app, request("GET", "/api/admin/update", Some("secret-admin"))).await;
    assert_eq!(body["auto_update"], true);

    let (status, body) = call(
        &app,
        json_admin_request("POST", "/api/admin/auto-update", Some("secret-admin"), serde_json::json!({ "enabled": false })),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "{body}");
    assert_eq!(body["enabled"], false);
    let (_, body) = call(&app, request("GET", "/api/admin/update", Some("secret-admin"))).await;
    assert_eq!(body["auto_update"], false);
}

#[tokio::test]
async fn auto_update_switch_requires_admin_auth() {
    let dir = TempDir::new().unwrap();
    let app = build_router(state_in(&dir, "secret-admin", dir.path()));
    let (status, body) = call(
        &app,
        json_admin_request("POST", "/api/admin/auto-update", None, serde_json::json!({ "enabled": true })),
    )
    .await;
    assert_eq!(status, StatusCode::UNAUTHORIZED);
    assert_eq!(body["error"], "admin_unauthorized");
    let (status, body) = call(
        &app,
        json_admin_request("POST", "/api/admin/auto-update", Some("wrong"), serde_json::json!({ "enabled": true })),
    )
    .await;
    assert_eq!(status, StatusCode::UNAUTHORIZED);
    assert_eq!(body["error"], "admin_unauthorized");
    // A wrong admin token is refused before the body is parsed, so field names never leak.
    let (status, body) = call(
        &app,
        json_admin_request("POST", "/api/admin/auto-update", Some("wrong"), serde_json::json!({})),
    )
    .await;
    assert_eq!(status, StatusCode::UNAUTHORIZED);
    assert_eq!(body["error"], "admin_unauthorized");
    assert!(!body.to_string().contains("missing field"));

    // Server updates turned off: the switch cannot be turned on.
    let off = build_router(state_in(&dir, "", dir.path()));
    let (status, body) = call(
        &off,
        json_admin_request("POST", "/api/admin/auto-update", Some("anything"), serde_json::json!({ "enabled": true })),
    )
    .await;
    assert_eq!(status, StatusCode::FORBIDDEN);
    assert_eq!(body["error"], "admin_update_disabled");
}
