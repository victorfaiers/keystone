//! Email choices, two-factor sign-in on new devices and password reset.
use axum::body::Body;
use axum::http::{HeaderMap, Request, StatusCode};
use axum::Router;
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
}

/// Turn on the email capture mode so sends are recorded in the outbox without a network call.
fn use_capture() {
    std::env::set_var("KEYSTONE_EMAIL_CAPTURE", "1");
    std::env::set_var("KEYSTONE_EMAIL_API_KEY", "test-key");
    std::env::set_var("KEYSTONE_EMAIL_FROM", "hello@keystone.test");
    std::env::set_var("KEYSTONE_EMAIL_FROM_NAME", "Keystone");
    std::env::set_var("KEYSTONE_PUBLIC_URL", "https://keystone.test");
}

async fn call(app: &Router, req: Request<Body>) -> (StatusCode, Value, HeaderMap) {
    let res = app.clone().oneshot(req).await.expect("request");
    let status = res.status();
    let headers = res.headers().clone();
    let bytes = res.into_body().collect().await.expect("body").to_bytes();
    let value = serde_json::from_slice(&bytes).unwrap_or(Value::Null);
    (status, value, headers)
}

fn req(method: &str, path: &str, token: Option<&str>, body: Option<Value>) -> Request<Body> {
    let mut b = Request::builder().method(method).uri(path);
    if token.is_some() {
        b = b.header("x-keystone-token", "1");
    }
    if let Some(t) = token {
        if !t.is_empty() {
            b = b.header("authorization", format!("Bearer {t}"));
        }
    }
    if body.is_some() {
        b = b.header("content-type", "application/json");
    }
    b.body(match body {
        Some(v) => Body::from(v.to_string()),
        None => Body::empty(),
    })
    .unwrap()
}

fn login_req(email: &str, password: &str, ip: &str, cookie: Option<&str>) -> Request<Body> {
    let mut b = Request::builder()
        .method("POST")
        .uri("/api/auth/login")
        .header("content-type", "application/json")
        .header("x-forwarded-for", ip)
        .header("x-keystone-token", "1");
    if let Some(c) = cookie {
        b = b.header("cookie", c);
    }
    b.body(Body::from(json!({ "email": email, "password": password }).to_string())).unwrap()
}

fn cookie_from(headers: &HeaderMap, name: &str) -> Option<String> {
    for v in headers.get_all("set-cookie") {
        let s = v.to_str().ok()?;
        let first = s.split(';').next().unwrap_or("");
        if let Some(rest) = first.strip_prefix(&format!("{name}=")) {
            if !rest.is_empty() {
                return Some(format!("{name}={rest}"));
            }
        }
    }
    None
}

async fn register(app: &Router, name: &str, email: &str, password: &str) -> String {
    let (status, body, _) = call(
        app,
        req("POST", "/api/auth/register", Some(""), Some(json!({ "name": name, "email": email, "password": password }))),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "register failed: {body}");
    body["token"].as_str().expect("token").to_string()
}

#[tokio::test]
async fn email_choices_are_off_by_default_and_save_per_account() {
    use_capture();
    let dir = TempDir::new().unwrap();
    let app = build_router(state_in(&dir));
    let token = register(&app, "Ada", "ada@example.com", "longenough1").await;

    let (status, body, _) = call(&app, req("GET", "/api/account/emails", Some(&token), None)).await;
    assert_eq!(status, StatusCode::OK, "{body}");
    assert_eq!(body["email_ready"], true);
    assert_eq!(body["prefs"]["updates"], false);
    assert_eq!(body["prefs"]["reminders"], false);
    assert_eq!(body["prefs"]["social"], false);
    assert_eq!(body["prefs"]["streaks"], false);
    assert_eq!(body["prefs"]["news"], false);
    assert_eq!(body["prefs"]["reminder_hour"], 17);

    let (status, body, _) = call(
        &app,
        req("POST", "/api/account/emails", Some(&token), Some(json!({ "updates": true, "reminders": true, "reminder_hour": 7 }))),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "{body}");
    assert_eq!(body["prefs"]["updates"], true);
    assert_eq!(body["prefs"]["reminders"], true);
    assert_eq!(body["prefs"]["news"], false);
    assert_eq!(body["prefs"]["reminder_hour"], 7);

    // A second account starts with everything off again.
    let other = register(&app, "Ben", "ben@example.com", "longenough1").await;
    let (_, body, _) = call(&app, req("GET", "/api/account/emails", Some(&other), None)).await;
    assert_eq!(body["prefs"]["updates"], false);
    assert_eq!(body["prefs"]["reminder_hour"], 17);
}

#[tokio::test]
async fn two_factor_challenges_a_new_device_then_trusts_it() {
    use_capture();
    let dir = TempDir::new().unwrap();
    let app = build_router(state_in(&dir));
    let email = "grace@example.com";
    let token = register(&app, "Grace", email, "longenough1").await;

    let (status, body, _) = call(&app, req("POST", "/api/account/security", Some(&token), Some(json!({ "two_factor": true })))).await;
    assert_eq!(status, StatusCode::OK, "{body}");
    assert_eq!(body["two_factor"], true);

    // First sign-in from a new address asks for a code.
    let (status, body, _) = call(&app, login_req(email, "longenough1", "1.1.1.1", None)).await;
    assert_eq!(status, StatusCode::OK, "{body}");
    assert_eq!(body["two_factor"], true);
    assert!(body["token"].is_null(), "no session before the code is checked");
    let challenge = body["challenge"].as_str().expect("challenge").to_string();

    let (subject, _html, status) = state_in(&dir).db.latest_email(email, "login_code").unwrap().expect("code email");
    assert_eq!(status, "sent");
    let code: String = subject.chars().filter(|c| c.is_ascii_digit()).take(6).collect();
    assert_eq!(code.len(), 6, "code in subject: {subject}");

    // A wrong code is rejected.
    let (status, _, _) = call(&app, req("POST", "/api/auth/login/verify", Some(""), Some(json!({ "challenge": challenge, "code": "000000" })))).await;
    assert_eq!(status, StatusCode::UNAUTHORIZED);

    // The right code opens the session and sets a trusted-device cookie.
    let (status, body, headers) = call(&app, req("POST", "/api/auth/login/verify", Some(""), Some(json!({ "challenge": challenge, "code": code })))).await;
    assert_eq!(status, StatusCode::OK, "{body}");
    assert_eq!(body["user"]["email"], email);
    assert!(body["token"].as_str().unwrap_or("").len() > 10);
    let device = cookie_from(&headers, "ks_device").expect("device cookie");
    assert!(headers.get_all("set-cookie").iter().any(|v| v.to_str().unwrap_or("").contains("ks_session=")), "session cookie");

    // The same device on the same network skips the code next time.
    let (status, body, _) = call(&app, login_req(email, "longenough1", "1.1.1.1", Some(&device))).await;
    assert_eq!(status, StatusCode::OK, "{body}");
    assert_eq!(body["user"]["email"], email);
    assert!(body["challenge"].is_null(), "trusted device logs in directly");

    // A new network asks for a code again even with the old cookie.
    let (status, body, _) = call(&app, login_req(email, "longenough1", "2.2.2.2", Some(&device))).await;
    assert_eq!(status, StatusCode::OK, "{body}");
    assert_eq!(body["two_factor"], true);

    // Turning two-factor off returns to a plain sign-in.
    let (status, body, _) = call(&app, req("POST", "/api/account/security", Some(&token), Some(json!({ "two_factor": false })))).await;
    assert_eq!(status, StatusCode::OK, "{body}");
    assert_eq!(body["two_factor"], false);
    let (_, body, _) = call(&app, login_req(email, "longenough1", "3.3.3.3", None)).await;
    assert_eq!(body["user"]["email"], email);
}

#[tokio::test]
async fn password_reset_link_works_once_and_changes_the_password() {
    use_capture();
    let dir = TempDir::new().unwrap();
    let app = build_router(state_in(&dir));
    let email = "linus@example.com";
    let _token = register(&app, "Linus", email, "longenough1").await;

    // Unknown addresses get the same friendly reply and no email.
    let (status, body, _) = call(&app, req("POST", "/api/auth/forgot", Some(""), Some(json!({ "email": "nobody@example.com" })))).await;
    assert_eq!(status, StatusCode::OK, "{body}");
    assert_eq!(body["ok"], true);

    let (status, body, _) = call(&app, req("POST", "/api/auth/forgot", Some(""), Some(json!({ "email": email })))).await;
    assert_eq!(status, StatusCode::OK, "{body}");
    assert!(body["message"].as_str().unwrap_or("").contains("If an account uses that email"));

    let (subject, html, status) = state_in(&dir).db.latest_email(email, "password_reset").unwrap().expect("reset email");
    assert_eq!(status, "sent");
    assert!(subject.to_lowercase().contains("password"), "subject: {subject}");
    let marker = "reset=";
    let start = html.find(marker).expect("reset link in email") + marker.len();
    let token: String = html[start..].chars().take_while(|c| c.is_ascii_alphanumeric() || *c == '-' || *c == '_' || *c == '%').collect();
    assert!(token.len() >= 16, "token: {token}");

    let (status, body, _) = call(&app, req("GET", &format!("/api/auth/reset/check?token={token}"), None, None)).await;
    assert_eq!(status, StatusCode::OK, "{body}");
    assert_eq!(body["valid"], true);

    // A too-short password is refused and the link stays usable.
    let (status, _, _) = call(&app, req("POST", "/api/auth/reset", Some(""), Some(json!({ "token": token, "password": "short" })))).await;
    assert_eq!(status, StatusCode::BAD_REQUEST);

    let (status, body, _) = call(&app, req("POST", "/api/auth/reset", Some(""), Some(json!({ "token": token, "password": "brandnewpass9" })))).await;
    assert_eq!(status, StatusCode::OK, "{body}");

    // The link is now used up.
    let (_, body, _) = call(&app, req("GET", &format!("/api/auth/reset/check?token={token}"), None, None)).await;
    assert_eq!(body["valid"], false);
    let (status, _, _) = call(&app, req("POST", "/api/auth/reset", Some(""), Some(json!({ "token": token, "password": "anotherpass99" })))).await;
    assert_eq!(status, StatusCode::BAD_REQUEST);

    // The old password fails, the new one works.
    let (status, _, _) = call(&app, login_req(email, "longenough1", "9.9.9.9", None)).await;
    assert_eq!(status, StatusCode::UNAUTHORIZED);
    let (status, body, _) = call(&app, login_req(email, "brandnewpass9", "9.9.9.9", None)).await;
    assert_eq!(status, StatusCode::OK, "{body}");
    assert_eq!(body["user"]["email"], email);
}

#[tokio::test]
async fn admin_email_settings_are_saved_privately_and_only_for_admins() {
    use_capture();
    let dir = TempDir::new().unwrap();
    // The owner account is promoted at start-up when it already exists (same as a real restart).
    let app = build_router(state_in(&dir));
    let member = register(&app, "Mia", "mia@example.com", "longenough1").await;
    let _ = register(&app, "Victor", "faiersvictor@gmail.com", "longenough1").await;
    // Build the state once more: the owner account now exists at start-up and is promoted.
    let app = build_router(state_in(&dir));
    let (_, body, _) = call(&app, login_req("faiersvictor@gmail.com", "longenough1", "5.5.5.5", None)).await;
    let owner = body["token"].as_str().expect("owner token").to_string();

    // A normal account cannot open the email settings.
    let (status, _, _) = call(&app, req("GET", "/api/admin/email", Some(&member), None)).await;
    assert_eq!(status, StatusCode::FORBIDDEN);

    let (status, body, _) = call(&app, req("GET", "/api/admin/email", Some(&owner), None)).await;
    assert_eq!(status, StatusCode::OK, "{body}");
    assert_eq!(body["config"]["has_key"], true);
    assert!(body["config"].get("api_key").is_none(), "the API key is never sent back");

    // Save a new key: the reply shows only a hint.
    let (status, body, _) = call(
        &app,
        req(
            "POST",
            "/api/admin/email",
            Some(&owner),
            Some(json!({ "provider": "brevo", "api_key": "xkeysib-secret-1234", "from_email": "Team@Keystone.test", "from_name": "Keystone Team", "public_url": "https://app.keystone.test/" })),
        ),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "{body}");
    assert_eq!(body["config"]["provider"], "brevo");
    assert_eq!(body["config"]["from_email"], "team@keystone.test");
    assert_eq!(body["config"]["key_hint"], "••••1234");
    assert_eq!(body["config"]["public_url"], "https://app.keystone.test");
    assert!(body["config"].get("api_key").is_none());

    // A test email is recorded in the outbox.
    let (status, body, _) = call(&app, req("POST", "/api/admin/email/test", Some(&owner), Some(json!({ "to": "owner@example.com" })))).await;
    assert_eq!(status, StatusCode::OK, "{body}");
    let (_, list, _) = call(&app, req("GET", "/api/admin/email", Some(&owner), None)).await;
    let outbox = list["outbox"].as_array().expect("outbox");
    assert!(outbox.iter().any(|m| m["kind"] == "test" && m["to"] == "owner@example.com" && m["status"] == "sent"), "outbox: {list}");

    // Removing the saved key falls back to the key from the server environment (capture mode sets
    // one), and the saved key is gone from the database.
    let (status, body, _) = call(&app, req("POST", "/api/admin/email", Some(&owner), Some(json!({ "clear_key": true })))).await;
    assert_eq!(status, StatusCode::OK, "{body}");
    assert_eq!(body["config"]["has_key"], true);
    assert_eq!(body["config"]["key_hint"], "••••-key");
    assert_eq!(body["config"]["provider"], "brevo");
}

fn last_code(dir: &TempDir, email: &str) -> String {
    let (subject, _html, status) = state_in(dir).db.latest_email(email, "login_code").unwrap().expect("code email");
    assert_eq!(status, "sent");
    let code: String = subject.chars().filter(|c| c.is_ascii_digit()).take(6).collect();
    assert_eq!(code.len(), 6, "code in subject: {subject}");
    code
}

#[tokio::test]
async fn password_change_and_reset_forget_trusted_devices_and_sessions() {
    use_capture();
    let dir = TempDir::new().unwrap();
    let app = build_router(state_in(&dir));
    let email = "maya@example.com";
    let token = register(&app, "Maya", email, "longenough1").await;
    let (status, _, _) = call(&app, req("POST", "/api/account/security", Some(&token), Some(json!({ "two_factor": true })))).await;
    assert_eq!(status, StatusCode::OK);

    // Sign in from a new address, check the code, and keep the trusted-device cookie.
    let (_, body, _) = call(&app, login_req(email, "longenough1", "1.1.1.1", None)).await;
    let challenge = body["challenge"].as_str().expect("challenge").to_string();
    let code = last_code(&dir, email);
    let (status, _, headers) = call(&app, req("POST", "/api/auth/login/verify", Some(""), Some(json!({ "challenge": challenge, "code": code })))).await;
    assert_eq!(status, StatusCode::OK);
    let device = cookie_from(&headers, "ks_device").expect("device cookie");
    let (_, body, _) = call(&app, login_req(email, "longenough1", "1.1.1.1", Some(&device))).await;
    assert!(body["challenge"].is_null(), "trusted device skips the code");

    // Changing the password forgets every trusted device and other sessions.
    let (status, body, _) = call(&app, req("POST", "/api/account/password", Some(&token), Some(json!({ "current": "longenough1", "new": "secondpass99" })))).await;
    assert_eq!(status, StatusCode::OK, "{body}");
    let (_, body, _) = call(&app, login_req(email, "secondpass99", "1.1.1.1", Some(&device))).await;
    assert_eq!(body["two_factor"], true, "old device cookie no longer skips the code: {body}");
    assert!(body["token"].is_null());
    let challenge = body["challenge"].as_str().expect("challenge").to_string();
    let (status, body, _) = call(&app, req("GET", "/api/account/security", Some(&token), None)).await;
    assert_eq!(status, StatusCode::OK, "{body}");
    assert_eq!(body["devices"].as_array().map(|a| a.len()), Some(0), "devices: {body}");

    // Check the new code: this device is trusted again.
    let code = last_code(&dir, email);
    let (status, _, headers) = call(&app, req("POST", "/api/auth/login/verify", Some(""), Some(json!({ "challenge": challenge, "code": code })))).await;
    assert_eq!(status, StatusCode::OK);
    let device2 = cookie_from(&headers, "ks_device").expect("device cookie");
    let (_, body, _) = call(&app, login_req(email, "secondpass99", "1.1.1.1", Some(&device2))).await;
    assert!(body["challenge"].is_null(), "new trusted device skips the code");

    // A password reset forgets trusted devices and closes every session too.
    let (status, body, _) = call(&app, req("POST", "/api/auth/forgot", Some(""), Some(json!({ "email": email })))).await;
    assert_eq!(status, StatusCode::OK, "{body}");
    let (_, html, _) = state_in(&dir).db.latest_email(email, "password_reset").unwrap().expect("reset email");
    let marker = "reset=";
    let start = html.find(marker).expect("reset link") + marker.len();
    let reset_token: String = html[start..].chars().take_while(|c| c.is_ascii_alphanumeric() || *c == '-' || *c == '_' || *c == '%').collect();
    let (status, body, _) = call(&app, req("POST", "/api/auth/reset", Some(""), Some(json!({ "token": reset_token, "password": "finalpass1234" })))).await;
    assert_eq!(status, StatusCode::OK, "{body}");
    let (_, body, _) = call(&app, login_req(email, "finalpass1234", "1.1.1.1", Some(&device2))).await;
    assert_eq!(body["two_factor"], true, "device cookie is forgotten after a reset: {body}");
    let (status, _, _) = call(&app, req("GET", "/api/account/security", Some(&token), None)).await;
    assert_eq!(status, StatusCode::UNAUTHORIZED, "the old session is closed");
}

#[tokio::test]
async fn two_factor_never_trusts_an_unknown_or_spoofed_network() {
    use_capture();
    let dir = TempDir::new().unwrap();
    let app = build_router(state_in(&dir));
    let email = "nora@example.com";
    let token = register(&app, "Nora", email, "longenough1").await;
    let (status, _, _) = call(&app, req("POST", "/api/account/security", Some(&token), Some(json!({ "two_factor": true })))).await;
    assert_eq!(status, StatusCode::OK);

    // A client-sent X-Forwarded-For value is ignored: the proxy's last entry (1.1.1.1) is saved.
    let (_, body, _) = call(&app, login_req(email, "longenough1", "9.9.9.9, 1.1.1.1", None)).await;
    let challenge = body["challenge"].as_str().expect("challenge").to_string();
    let code = last_code(&dir, email);
    let (status, _, headers) = call(&app, req("POST", "/api/auth/login/verify", Some(""), Some(json!({ "challenge": challenge, "code": code })))).await;
    assert_eq!(status, StatusCode::OK);
    let device = cookie_from(&headers, "ks_device").expect("device cookie");

    let (_, body, _) = call(&app, login_req(email, "longenough1", "8.8.8.8, 1.1.1.1", Some(&device))).await;
    assert!(body["challenge"].is_null(), "same proxy hop skips the code even if the left value changes");

    // A different last hop is a different network.
    let (_, body, _) = call(&app, login_req(email, "longenough1", "1.1.1.1, 9.9.9.9", Some(&device))).await;
    assert_eq!(body["two_factor"], true, "spoofed left entry does not help: {body}");

    // No address at all on one side is not the same network: fail closed.
    let bare = Request::builder()
        .method("POST")
        .uri("/api/auth/login")
        .header("content-type", "application/json")
        .header("x-keystone-token", "1")
        .header("cookie", device.clone())
        .body(Body::from(json!({ "email": email, "password": "longenough1" }).to_string()))
        .unwrap();
    let (_, body, _) = call(&app, bare).await;
    assert_eq!(body["two_factor"], true, "unknown address needs a code: {body}");
}

#[tokio::test]
async fn sign_in_code_emails_are_limited_per_account() {
    use_capture();
    let dir = TempDir::new().unwrap();
    let app = build_router(state_in(&dir));
    let email = "omar@example.com";
    let token = register(&app, "Omar", email, "longenough1").await;
    let (status, _, _) = call(&app, req("POST", "/api/account/security", Some(&token), Some(json!({ "two_factor": true })))).await;
    assert_eq!(status, StatusCode::OK);
    for i in 0..5 {
        let ip = format!("10.0.0.{i}");
        let (status, body, _) = call(&app, login_req(email, "longenough1", &ip, None)).await;
        assert_eq!(status, StatusCode::OK, "attempt {i}: {body}");
        assert_eq!(body["two_factor"], true, "attempt {i}");
    }
    // The sixth code in ten minutes is refused.
    let (status, body, _) = call(&app, login_req(email, "longenough1", "10.0.0.99", None)).await;
    assert_eq!(status, StatusCode::TOO_MANY_REQUESTS, "{body}");
    assert_eq!(body["error"], "too_many_codes");
}
