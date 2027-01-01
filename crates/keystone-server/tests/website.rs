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
async fn security_headers_https_redirect_and_strict_cors() {
    let dir = TempDir::new().unwrap();
    let app = build_router(state_in(&dir));

    // Local responses carry the security headers, without HSTS over plain localhost.
    let health = call(&app, get("/api/health", None)).await;
    assert_eq!(health.headers.get("x-content-type-options").unwrap(), "nosniff");
    assert_eq!(health.headers.get("x-frame-options").unwrap(), "SAMEORIGIN");
    assert!(health.headers.get("strict-transport-security").is_none());

    // The public host over plain HTTP is sent to HTTPS.
    let plain = Request::builder()
        .method("GET")
        .uri("/app/")
        .header("host", "keystone.ddnsfree.com")
        .header("x-forwarded-proto", "http")
        .body(Body::empty())
        .unwrap();
    let redirect = call(&app, plain).await;
    assert_eq!(redirect.status, StatusCode::PERMANENT_REDIRECT);
    assert_eq!(redirect.headers.get(header::LOCATION).unwrap(), "https://keystone.ddnsfree.com/app/");

    // HTTPS on the public host sets HSTS.
    let secure = Request::builder()
        .method("GET")
        .uri("/api/health")
        .header("host", "keystone.ddnsfree.com")
        .header("x-forwarded-proto", "https")
        .body(Body::empty())
        .unwrap();
    let ok = call(&app, secure).await;
    assert_eq!(ok.status, StatusCode::OK);
    assert!(ok.headers.get("strict-transport-security").unwrap().to_str().unwrap().contains("max-age="));
    assert_eq!(ok.headers.get("x-content-type-options").unwrap(), "nosniff");

    // Any public host over plain HTTP is sent to HTTPS, even without a proxy header.
    let direct = Request::builder()
        .method("GET")
        .uri("/api/health")
        .header("host", "203.0.113.5:3000")
        .body(Body::empty())
        .unwrap();
    let direct_reply = call(&app, direct).await;
    assert_eq!(direct_reply.status, StatusCode::PERMANENT_REDIRECT);
    assert_eq!(direct_reply.headers.get(header::LOCATION).unwrap(), "https://203.0.113.5:3000/api/health");

    // Other websites cannot call the API from a browser.
    let other = Request::builder()
        .method("GET")
        .uri("/api/health")
        .header("origin", "https://evil.example")
        .body(Body::empty())
        .unwrap();
    let blocked = call(&app, other).await;
    assert!(blocked.headers.get("access-control-allow-origin").is_none());
}

#[tokio::test]
async fn security_hardening_adds_csp_trims_health_limits_feedback_and_gates_bodies() {
    let dir = TempDir::new().unwrap();
    let app = build_router(state_in(&dir));

    // Every reply carries a Content-Security-Policy that blocks inline and third-party scripts.
    let root = call(&app, get("/", None)).await;
    assert_eq!(root.status, StatusCode::OK);
    let csp = root.headers.get("content-security-policy").expect("csp header").to_str().unwrap();
    assert!(csp.contains("default-src 'self'"));
    assert!(csp.contains("script-src 'self'"));
    assert!(csp.contains("object-src 'none'"));
    assert!(csp.contains("frame-ancestors 'self'"));
    let health = call(&app, get("/api/health", None)).await;
    assert_eq!(health.status, StatusCode::OK);
    assert_eq!(health.body["version"], env!("CARGO_PKG_VERSION"));
    for hidden in ["ai_configured", "ai_provider", "ai_base_url", "admin_update", "admin_account", "email_ready"] {
        assert!(health.body.get(hidden).is_none(), "anonymous health must not include {hidden}: {:?}", health.body);
    }

    // Anonymous writes are refused before the JSON body is parsed, so field names do not leak.
    let create_admin = Request::builder()
        .method("POST")
        .uri("/api/admin/accounts/create-admin")
        .header("content-type", "application/json")
        .body(Body::from("{}"))
        .unwrap();
    let denied = call(&app, create_admin).await;
    assert_eq!(denied.status, StatusCode::UNAUTHORIZED);
    assert_eq!(denied.body["error"], "admin_unauthorized");
    assert!(!denied.body.to_string().contains("missing field"));
    let bad_chat = Request::builder()
        .method("POST")
        .uri("/api/ai/chat")
        .header("content-type", "application/json")
        .body(Body::from("{}"))
        .unwrap();
    let chat = call(&app, bad_chat).await;
    assert_eq!(chat.status, StatusCode::UNAUTHORIZED);
    assert_eq!(chat.body["error"], "sign_in_required");
    let setup = call(&app, post("/api/video/setup", json!({}), None)).await;
    assert_eq!(setup.status, StatusCode::UNAUTHORIZED);

    // Anonymous feedback is rate limited per client address.
    let mut statuses = Vec::new();
    for i in 0..6 {
        let req = Request::builder()
            .method("POST")
            .uri("/api/feedback")
            .header("content-type", "application/json")
            .header("x-forwarded-for", "203.0.113.9")
            .body(Body::from(json!({ "kind": "idea", "message": format!("Feedback number {i} from one address.") }).to_string()))
            .unwrap();
        statuses.push(call(&app, req).await.status);
    }
    assert!(statuses[..5].iter().all(|s| *s == StatusCode::OK), "{statuses:?}");
    assert_eq!(statuses[5], StatusCode::TOO_MANY_REQUESTS);
    // Rotating the forwarded address cannot bypass the server-wide anonymous cap.
    let mut global_status = StatusCode::OK;
    for i in 0..50 {
        let req = Request::builder()
            .method("POST")
            .uri("/api/feedback")
            .header("content-type", "application/json")
            .header("x-forwarded-for", format!("198.51.100.{i}"))
            .body(Body::from(json!({ "kind": "idea", "message": format!("Feedback from rotating address {i}.") }).to_string()))
            .unwrap();
        global_status = call(&app, req).await.status;
        if global_status == StatusCode::TOO_MANY_REQUESTS {
            break;
        }
    }
    assert_eq!(global_status, StatusCode::TOO_MANY_REQUESTS, "rotating client addresses cannot bypass the global anonymous feedback cap");

    // Double slashes and traversal attempts never read files outside the web folder.
    let raw = Request::builder().method("GET").uri("//etc/passwd").body(Body::empty()).unwrap();
    let leaked = call(&app, raw).await;
    assert_ne!(leaked.status, StatusCode::OK, "//etc/passwd must not be served");
    assert!(!String::from_utf8_lossy(&leaked.bytes).contains("root:"));
    let app_raw = Request::builder().method("GET").uri("/app//etc/passwd").body(Body::empty()).unwrap();
    let app_leaked = call(&app, app_raw).await;
    assert!(!String::from_utf8_lossy(&app_leaked.bytes).contains("root:"));

    // Unknown paths get a small 404 page instead of the whole app shell.
    let missing = call(&app, get("/no-such-page", None)).await;
    assert_eq!(missing.status, StatusCode::NOT_FOUND);
    assert!(missing.bytes.len() < 800, "404 page should be small ({} bytes)", missing.bytes.len());
    assert!(!String::from_utf8_lossy(&missing.bytes).contains("App shell"));
}

#[tokio::test]
async fn repeated_failed_sign_ins_are_throttled_and_success_clears_them() {
    let dir = TempDir::new().unwrap();
    let app = build_router(state_in(&dir));
    let ok = call(&app, post("/api/auth/register", json!({ "name": "Sam", "email": "sam@example.com", "password": "longenough1" }), None)).await;
    assert_eq!(ok.status, StatusCode::OK);
    for _ in 0..8 {
        let bad = call(&app, post("/api/auth/login", json!({ "email": "sam@example.com", "password": "wrongpassword" }), None)).await;
        assert_eq!(bad.status, StatusCode::UNAUTHORIZED);
    }
    let blocked = call(&app, post("/api/auth/login", json!({ "email": "sam@example.com", "password": "longenough1" }), None)).await;
    assert_eq!(blocked.status, StatusCode::TOO_MANY_REQUESTS);
    assert_eq!(blocked.body["error"], "too_many_attempts");

    // A different account is not blocked by this email's failures.
    let other = call(&app, post("/api/auth/register", json!({ "name": "Alex", "email": "alex@example.com", "password": "longenough2" }), None)).await;
    assert_eq!(other.status, StatusCode::OK);
    let other_login = call(&app, post("/api/auth/login", json!({ "email": "alex@example.com", "password": "longenough2" }), None)).await;
    assert_eq!(other_login.status, StatusCode::OK);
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
async fn native_app_shell_signs_in_with_bearer_token_and_cors() {
    let dir = TempDir::new().unwrap();
    let app = build_router(state_in(&dir));
    let origin = "http://tauri.localhost";

    // The website keeps using the HttpOnly cookie and never receives the raw token.
    let web = call(&app, post("/api/auth/register", json!({ "name": "Web", "email": "web@example.com", "password": "longenough1" }), None)).await;
    assert_eq!(web.status, StatusCode::OK);
    assert!(web.body.get("token").is_none());
    assert!(web.headers.get("access-control-allow-origin").is_none());

    // An app shell (Tauri WebView) asks for the session token in the JSON reply from an allowed origin.
    let mut signup = post("/api/auth/register", json!({ "name": "App", "email": "app@example.com", "password": "longenough1" }), None);
    signup.headers_mut().insert("origin", origin.parse().unwrap());
    signup.headers_mut().insert("x-keystone-token", "1".parse().unwrap());
    let created = call(&app, signup).await;
    assert_eq!(created.status, StatusCode::OK, "{:?}", created.body);
    let token = created.body["token"].as_str().expect("app reply carries the session token").to_string();
    assert!(token.len() >= 16);
    let code = created.body["code"].as_str().unwrap().to_string();
    assert_eq!(created.headers.get("access-control-allow-origin").unwrap(), origin);
    assert_eq!(created.headers.get("access-control-allow-credentials").unwrap(), "true");

    // Preflight from the app origin is allowed for JSON + the token header.
    let preflight = Request::builder()
        .method("OPTIONS")
        .uri("/api/auth/login")
        .header("origin", origin)
        .header("access-control-request-method", "POST")
        .header("access-control-request-headers", "content-type, x-keystone-token, authorization")
        .body(Body::empty())
        .unwrap();
    let pre = call(&app, preflight).await;
    assert!(pre.status == StatusCode::OK || pre.status == StatusCode::NO_CONTENT, "{}", pre.status);
    assert_eq!(pre.headers.get("access-control-allow-origin").unwrap(), origin);
    assert_eq!(pre.headers.get("access-control-allow-credentials").unwrap(), "true");
    let allowed_headers = pre.headers.get("access-control-allow-headers").unwrap().to_str().unwrap().to_lowercase();
    assert!(allowed_headers.contains("authorization") && allowed_headers.contains("x-keystone-token"), "{allowed_headers}");

    // A random website gets no CORS permission to read replies.
    let mut foreign = post("/api/auth/login", json!({ "email": "app@example.com", "password": "longenough1" }), None);
    foreign.headers_mut().insert("origin", "https://not-keystone.example".parse().unwrap());
    let blocked = call(&app, foreign).await;
    assert!(blocked.headers.get("access-control-allow-origin").is_none());

    // The bearer token identifies the account without any cookie.
    let bearer = format!("Bearer {token}");
    let mut me = get("/api/auth/me", None);
    me.headers_mut().insert("authorization", bearer.parse().unwrap());
    let who = call(&app, me).await;
    assert_eq!(who.body["authenticated"], true);
    assert_eq!(who.body["code"], code);

    // It also authorises writes to the account workspace (and reads stay open to the sync code).
    let ws_id = workspace_id(&code);
    let mut laptop = Workspace::new("laptop", 1_000);
    laptop.upsert_note(&NoteInput { title: "App note".into(), body: "Synced from Android".into(), ..Default::default() }, 2_000).unwrap();
    let records = records_from_workspace(&laptop);
    let mut push = post("/api/sync", json!({ "workspace": ws_id, "since": 0, "records": records }), None);
    push.headers_mut().insert("authorization", bearer.parse().unwrap());
    push.headers_mut().insert("origin", origin.parse().unwrap());
    let pushed = call(&app, push).await;
    assert_eq!(pushed.status, StatusCode::OK, "{:?}", pushed.body);
    assert_eq!(pushed.body["applied"].as_u64().unwrap() as usize, records.len());
    assert_eq!(pushed.headers.get("access-control-allow-origin").unwrap(), origin);

    // A wrong bearer token is rejected like a missing cookie.
    let mut forged = post("/api/sync", json!({ "workspace": ws_id, "since": 0, "records": records }), None);
    forged.headers_mut().insert("authorization", "Bearer not-a-real-session-token".parse().unwrap());
    let denied = call(&app, forged).await;
    assert_eq!(denied.status, StatusCode::UNAUTHORIZED);

    // Logout with the bearer token ends that session.
    let mut out = post("/api/auth/logout", json!({}), None);
    out.headers_mut().insert("authorization", bearer.parse().unwrap());
    let out = call(&app, out).await;
    assert_eq!(out.status, StatusCode::OK);
    let mut after = get("/api/auth/me", None);
    after.headers_mut().insert("authorization", bearer.parse().unwrap());
    assert_eq!(call(&app, after).await.body["authenticated"], false);
}

#[tokio::test]
async fn account_code_syncs_with_a_second_device() {
    let dir = TempDir::new().unwrap();
    let app = build_router(state_in(&dir));
    let created = call(&app, post("/api/auth/register", json!({ "name": "Alex", "email": "alex@example.com", "password": "longenough1" }), None)).await;
    let code = created.body["code"].as_str().unwrap().to_string();
    let cookie = cookie_pair(&created);
    let ws_id = workspace_id(&code);

    // The web app (signed in) pushes a note to its account workspace.
    let mut laptop = Workspace::new("laptop", 1_000);
    laptop.upsert_note(&NoteInput { title: "Chemistry KO".into(), body: "Group 1 trends".into(), ..Default::default() }, 2_000).unwrap();
    let records = records_from_workspace(&laptop);
    let pushed = call(&app, post("/api/sync", json!({ "workspace": ws_id, "since": 0, "records": records }), Some(&cookie))).await;
    assert_eq!(pushed.status, StatusCode::OK, "{:?}", pushed.body);
    assert_eq!(pushed.body["applied"].as_u64().unwrap() as usize, records.len());
    // A signed-out caller cannot write to an account workspace.
    let anon_push = call(&app, post("/api/sync", json!({ "workspace": ws_id, "since": 0, "records": records }), None)).await;
    assert_eq!(anon_push.status, StatusCode::UNAUTHORIZED, "{:?}", anon_push.body);

    // A phone signed in to the same account pulls the note.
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

#[tokio::test]
async fn account_can_opt_out_and_restore_its_cloud_copy() {
    let dir = TempDir::new().unwrap();
    let app = build_router(state_in(&dir));
    let created = call(&app, post("/api/auth/register", json!({ "name": "Alex", "email": "alex@example.com", "password": "longenough1" }), None)).await;
    assert_eq!(created.body["settings"]["cloud_sync"], true);
    let cookie = cookie_pair(&created);
    let code = created.body["code"].as_str().unwrap().to_string();
    let ws_id = workspace_id(&code);

    let mut w = Workspace::new("laptop", 1000);
    w.upsert_note(&NoteInput { title: "Chemistry KO".into(), body: "Group 1 trends".into(), ..Default::default() }, 2000).unwrap();
    let records = records_from_workspace(&w);
    let pushed = call(&app, post("/api/sync", json!({ "workspace": ws_id, "since": 0, "records": records }), Some(&cookie))).await;
    assert_eq!(pushed.status, StatusCode::OK, "{:?}", pushed.body);

    // Opt out: the server copy is deleted and further sync is refused.
    let off = call(&app, post("/api/account/sync-settings", json!({ "cloud_sync": false }), Some(&cookie))).await;
    assert_eq!(off.status, StatusCode::OK, "{:?}", off.body);
    assert_eq!(off.body["settings"]["cloud_sync"], false);
    assert_eq!(off.body["purged"], true);
    let blocked = call(&app, post("/api/sync", json!({ "workspace": ws_id, "since": 0, "records": [] }), None)).await;
    assert_eq!(blocked.status, StatusCode::FORBIDDEN);
    assert_eq!(blocked.body["error"], "sync_disabled");
    let me = call(&app, get("/api/auth/me", Some(&cookie))).await;
    assert_eq!(me.body["settings"]["cloud_sync"], false);

    // Signed-out callers cannot change the setting.
    let anon = call(&app, post("/api/account/sync-settings", json!({ "cloud_sync": true }), None)).await;
    assert_eq!(anon.status, StatusCode::UNAUTHORIZED);

    // Restoring an account backup replaces the cloud copy and turns sync back on.
    let mut backup_ws = Workspace::new("laptop", 1000);
    backup_ws.upsert_note(&NoteInput { title: "Restored note".into(), body: "From backup".into(), ..Default::default() }, 5000).unwrap();
    let backup_records = records_from_workspace(&backup_ws);
    let restored = call(&app, post("/api/account/restore", json!({ "format": "keystone-account-backup", "version": 1, "records": backup_records }), Some(&cookie))).await;
    assert_eq!(restored.status, StatusCode::OK, "{:?}", restored.body);
    assert_eq!(restored.body["restored"].as_u64().unwrap() as usize, backup_records.len());
    assert_eq!(restored.body["settings"]["cloud_sync"], true);
    let pulled = call(&app, post("/api/sync", json!({ "workspace": ws_id, "since": 0, "records": [] }), None)).await;
    assert_eq!(pulled.status, StatusCode::OK);
    let text = pulled.body["records"].to_string();
    assert!(text.contains("Restored note"));
    assert!(!text.contains("Chemistry KO"), "the old cloud copy is gone after a restore");

    // Turning sync off and on again starts with empty storage.
    let off_again = call(&app, post("/api/account/sync-settings", json!({ "cloud_sync": false }), Some(&cookie))).await;
    assert_eq!(off_again.body["settings"]["cloud_sync"], false);
    let on = call(&app, post("/api/account/sync-settings", json!({ "cloud_sync": true }), Some(&cookie))).await;
    assert_eq!(on.body["settings"]["cloud_sync"], true);
    let empty = call(&app, post("/api/sync", json!({ "workspace": ws_id, "since": 0, "records": [] }), None)).await;
    assert_eq!(empty.body["records"].as_array().unwrap().len(), 0);

    // Bad backup payloads are rejected.
    let bad = call(&app, post("/api/account/restore", json!({ "format": "nope", "version": 1, "records": [] }), Some(&cookie))).await;
    assert_eq!(bad.status, StatusCode::BAD_REQUEST);
    let anon_restore = call(&app, post("/api/account/restore", json!({ "format": "keystone-account-backup", "version": 1, "records": [] }), None)).await;
    assert_eq!(anon_restore.status, StatusCode::UNAUTHORIZED);
}
