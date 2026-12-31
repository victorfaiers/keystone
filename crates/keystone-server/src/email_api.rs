//! Account email, password reset, smart two-factor sign-in and the admin email service API.

use super::*;
use crate::db::EmailPrefs;
use crate::email;
use axum::extract::Query;
use axum::response::Html;

/// Cookie that remembers a trusted device for two-factor sign-in.
pub const DEVICE_COOKIE: &str = "ks_device";
const DEVICE_TRUST_DAYS: i64 = 365;
const CODE_MINUTES: i64 = 10;
const RESET_MINUTES: i64 = 30;

// ----------------------------- request helpers -----------------------------

/// Client address as seen by the proxy in front of the server (empty when unknown).
/// Uses the last `X-Forwarded-For` entry: the proxy in front of the server adds it, while
/// anything to the left could have been sent by the client itself.
pub fn client_ip(headers: &HeaderMap) -> String {
    headers
        .get("x-forwarded-for")
        .and_then(|v| v.to_str().ok())
        .and_then(|v| v.split(',').last())
        .map(|v| v.trim().to_string())
        .filter(|v| !v.is_empty() && v.len() <= 64)
        .or_else(|| headers.get("x-real-ip").and_then(|v| v.to_str().ok()).map(|v| v.trim().to_string()).filter(|v| !v.is_empty() && v.len() <= 64))
        .unwrap_or_default()
}

/// A short, friendly name for the browser or phone that made a request.
pub fn friendly_device(headers: &HeaderMap) -> String {
    let raw = headers.get(axum::http::header::USER_AGENT).and_then(|v| v.to_str().ok()).unwrap_or("").to_lowercase();
    let platform = if raw.contains("android") {
        "Android"
    } else if raw.contains("iphone") || raw.contains("ipad") {
        "iPhone or iPad"
    } else if raw.contains("windows") {
        "Windows PC"
    } else if raw.contains("macintosh") || raw.contains("mac os") {
        "Mac"
    } else if raw.contains("linux") {
        "Linux computer"
    } else {
        ""
    };
    let browser = if raw.contains("edg/") {
        "Edge"
    } else if raw.contains("opr/") || raw.contains("opera") {
        "Opera"
    } else if raw.contains("firefox") {
        "Firefox"
    } else if raw.contains("chrome") || raw.contains("crios") {
        "Chrome"
    } else if raw.contains("safari") {
        "Safari"
    } else {
        ""
    };
    match (browser, platform) {
        ("", "") => "Unknown device".to_string(),
        ("", p) => p.to_string(),
        (b, "") => format!("{b} browser"),
        (b, p) => format!("{b} on {p}"),
    }
}

fn cookie_value(headers: &HeaderMap, name: &str) -> Option<String> {
    let raw = headers.get(COOKIE)?.to_str().ok()?;
    raw.split(';').find_map(|part| {
        let (key, value) = part.trim().split_once('=')?;
        if key.trim() == name {
            Some(value.trim().to_string())
        } else {
            None
        }
    })
}

fn device_cookie(token: &str, headers: &HeaderMap) -> String {
    let secure = if is_https_request(headers) { "; Secure" } else { "" };
    format!("{DEVICE_COOKIE}={token}; HttpOnly; SameSite=Lax; Path=/api/auth; Max-Age={}{secure}", DEVICE_TRUST_DAYS * 24 * 60 * 60)
}

fn random_code() -> String {
    let bytes = *Uuid::new_v4().as_bytes();
    let n = u32::from_be_bytes([bytes[0], bytes[1], bytes[2], bytes[3]]) % 1_000_000;
    format!("{n:06}")
}

/// Hide most of an email address for display: `alex@example.com` -> `a•••@example.com`.
pub fn mask_email(email: &str) -> String {
    let (local, domain) = email.split_once('@').unwrap_or((email, ""));
    let first = local.chars().next().unwrap_or('•');
    if domain.is_empty() {
        format!("{first}•••")
    } else {
        format!("{first}•••@{domain}")
    }
}

fn plain_email_ok(email: &str) -> bool {
    let e = email.trim();
    e.len() >= 5 && e.len() <= 200 && e.matches('@').count() == 1 && !e.contains(char::is_whitespace)
}

/// Background email needs a public address for links (the admin panel field, env var or default).
fn public_cfg(state: &AppState) -> email::EmailConfig {
    email::load_config(&state.db)
}

// ----------------------------- login with 2FA -----------------------------

/// Called after the password matched. Returns `Ok(Some(reply))` when a sign-in code was sent
/// (a new device or network), `Ok(None)` when the device is trusted and the caller may open a
/// session, or `Err(reply)` when the code email could not be sent.
pub async fn finish_login(state: &AppState, account: &Account, headers: &HeaderMap) -> Result<Option<Response>, Response> {
    let enabled = state.db.two_factor_enabled(&account.id).map_err(auth_error)?;
    if !enabled {
        return Ok(None);
    }
    let ip = client_ip(headers);
    if let Some(token) = cookie_value(headers, DEVICE_COOKIE) {
        if state.db.trusted_device_ok(&token, &account.id, &ip).unwrap_or(false) {
            return Ok(None);
        }
    }
    let device = friendly_device(headers);
    let challenge = send_login_code(state, account, &ip, &device).await?;
    let hint = mask_email(&account.email);
    let mut response = Json(json!({
        "two_factor": true,
        "challenge": challenge,
        "email_hint": hint,
        "message": format!("For your safety, we sent a 6-digit code to {hint}."),
    }))
    .into_response();
    // A stale device cookie from another network is no use; drop it.
    if cookie_value(headers, DEVICE_COOKIE).is_some() {
        let secure = if is_https_request(headers) { "; Secure" } else { "" };
        if let Ok(value) = format!("{DEVICE_COOKIE}=; HttpOnly; SameSite=Lax; Path=/api/auth; Max-Age=0{secure}").parse() {
            response.headers_mut().append(SET_COOKIE, value);
        }
    }
    Ok(Some(response))
}

async fn send_login_code(state: &AppState, account: &Account, ip: &str, device: &str) -> Result<String, Response> {
    let cfg = public_cfg(state);
    if !cfg.ready() {
        return Err(error_json(
            StatusCode::SERVICE_UNAVAILABLE,
            "email_failed",
            "We could not send your sign-in code right now. Try again in a moment.",
        ));
    }
    // At most five codes per account in ten minutes, counted for both new sign-ins and resends,
    // so a known password cannot flood the inbox or burn the email quota.
    let since = chrono::Utc::now().timestamp_millis() - 10 * 60 * 1000;
    if state.db.emails_since(&account.id, "login_code", since).unwrap_or(0) >= 5 {
        return Err(error_json(
            StatusCode::TOO_MANY_REQUESTS,
            "too_many_codes",
            "You asked for several codes. Wait a few minutes, then try again.",
        ));
    }
    let code = random_code();
    let challenge = state
        .db
        .create_login_challenge(&account.id, &code, ip, device, CODE_MINUTES * 60 * 1000)
        .map_err(auth_error)?;
    let (subject, html, text) = email::login_code(&cfg, &account.name, &code, ip, device, CODE_MINUTES);
    if let Err(reason) = email::send(state, &account.id, &account.email, "login_code", &subject, &html, &text).await {
        eprintln!("Could not send sign-in code: {reason}");
        let _ = state.db.set_setting("email_last_error", &reason);
        return Err(error_json(
            StatusCode::SERVICE_UNAVAILABLE,
            "email_failed",
            "We could not send your sign-in code right now. Try again in a moment.",
        ));
    }
    Ok(challenge)
}

#[derive(Deserialize)]
pub struct LoginVerifyBody {
    challenge: String,
    code: String,
}

/// Finish signing in with the 6-digit code from the email. Trusts this device for a year.
pub async fn login_verify(State(state): State<AppState>, headers: HeaderMap, Json(req): Json<LoginVerifyBody>) -> Response {
    if req.challenge.trim().is_empty() || req.code.trim().is_empty() {
        return error_json(StatusCode::BAD_REQUEST, "invalid_request", "Enter the 6-digit code from your email.");
    }
    let checked = match state.db.verify_login_challenge(req.challenge.trim(), &req.code) {
        Ok(v) => v,
        Err(e) => return auth_error(e),
    };
    let Some((user_id, ip, device)) = checked else {
        return error_json(StatusCode::UNAUTHORIZED, "bad_code", "That code is not right or it has expired. Check the email or send a new code.");
    };
    let account = match state.db.account_by_id(&user_id) {
        Ok(Some(a)) if a.deleted_at.is_none() => a,
        _ => return error_json(StatusCode::UNAUTHORIZED, "unauthorized", "That account is no longer active."),
    };
    let device_token = match state.db.add_trusted_device(&account.id, &ip, &device, DEVICE_TRUST_DAYS) {
        Ok(t) => t,
        Err(e) => return auth_error(e),
    };
    match state.db.create_session(&account.id) {
        Ok(token) => {
            let mut response = session_reply(&state, &account, &token, &headers);
            if let Ok(value) = device_cookie(&device_token, &headers).parse() {
                response.headers_mut().append(SET_COOKIE, value);
            }
            response
        }
        Err(e) => auth_error(e),
    }
}

#[derive(Deserialize)]
pub struct LoginResendBody {
    challenge: String,
}

/// Send a fresh sign-in code for a pending challenge (for example when the first email is lost).
pub async fn login_resend(State(state): State<AppState>, headers: HeaderMap, Json(req): Json<LoginResendBody>) -> Response {
    let info = match state.db.challenge_info(req.challenge.trim()) {
        Ok(Some(v)) => v,
        _ => return error_json(StatusCode::BAD_REQUEST, "challenge_expired", "That sign-in check has expired. Sign in again to get a new code."),
    };
    let (user_id, ip, device) = info;
    let account = match state.db.account_by_id(&user_id) {
        Ok(Some(a)) if a.deleted_at.is_none() => a,
        _ => return error_json(StatusCode::UNAUTHORIZED, "unauthorized", "That account is no longer active."),
    };
    let since = chrono::Utc::now().timestamp_millis() - 10 * 60 * 1000;
    if state.db.emails_since(&account.id, "login_code", since).unwrap_or(0) >= 5 {
        return error_json(StatusCode::TOO_MANY_REQUESTS, "too_many_codes", "You asked for several codes. Wait a few minutes, then try again.");
    }
    let ip = if ip.is_empty() { client_ip(&headers) } else { ip };
    match send_login_code(&state, &account, &ip, &device).await {
        Ok(challenge) => {
            let hint = mask_email(&account.email);
            Json(json!({ "ok": true, "challenge": challenge, "message": format!("We sent a new code to {hint}.") })).into_response()
        }
        Err(r) => r,
    }
}

// ----------------------------- password reset -----------------------------

#[derive(Deserialize)]
pub struct ForgotBody {
    email: String,
}

/// Ask for a password reset link. The reply is always the same, so nobody can check which
/// email addresses have an account.
pub async fn auth_forgot(State(state): State<AppState>, Json(req): Json<ForgotBody>) -> Response {
    let cfg = public_cfg(&state);
    if !cfg.ready() {
        return error_json(
            StatusCode::SERVICE_UNAVAILABLE,
            "email_unavailable",
            "Password reset by email is not available right now. Try again soon.",
        );
    }
    let generic = Json(json!({
        "ok": true,
        "message": "If an account uses that email address, we sent it a link to choose a new password. The link works once and expires in 30 minutes.",
    }))
    .into_response();
    let email = req.email.trim().to_lowercase();
    if !plain_email_ok(&email) {
        // Same friendly reply: the form already checks the address shape.
        return generic;
    }
    let Ok(Some(user_id)) = state.db.account_id_by_email(&email) else { return generic };
    let Ok(Some(account)) = state.db.account_by_id(&user_id) else { return generic };
    if account.deleted_at.is_some() {
        return generic;
    }
    let since = chrono::Utc::now().timestamp_millis() - 15 * 60 * 1000;
    if state.db.emails_since(&user_id, "password_reset", since).unwrap_or(0) >= 3 {
        return generic;
    }
    let Ok(token) = state.db.create_password_reset(&user_id, RESET_MINUTES * 60 * 1000) else { return generic };
    let url = format!("{}?reset={}", cfg.app_link(""), email::url_encode(&token));
    let (subject, html, text) = email::password_reset(&cfg, &account.name, &url, RESET_MINUTES);
    if let Err(reason) = email::send(&state, &user_id, &account.email, "password_reset", &subject, &html, &text).await {
        eprintln!("Could not send password reset email: {reason}");
        let _ = state.db.set_setting("email_last_error", &reason);
    }
    generic
}

#[derive(Deserialize)]
pub struct ResetBody {
    token: String,
    password: String,
}

/// Check a reset link before showing the form. The app calls this when `?reset=` is in the URL.
pub async fn auth_reset_check(State(state): State<AppState>, Query(q): Query<HashMap<String, String>>) -> Response {
    let token = q.get("token").cloned().unwrap_or_default();
    let valid = !token.trim().is_empty() && state.db.password_reset_valid(&token).unwrap_or(false);
    Json(json!({ "ok": true, "valid": valid })).into_response()
}

/// Choose a new password with a reset token. Every old session is closed.
pub async fn auth_reset(State(state): State<AppState>, Json(req): Json<ResetBody>) -> Response {
    if req.password.chars().count() < 8 {
        return error_json(StatusCode::BAD_REQUEST, "weak_password", "Use a password with at least 8 characters.");
    }
    if req.password.len() > 200 {
        return error_json(StatusCode::BAD_REQUEST, "invalid_request", "That password is too long.");
    }
    match state.db.reset_password(&req.token, &req.password) {
        Ok(true) => Json(json!({ "ok": true, "message": "Your password is changed. Sign in with your new password." })).into_response(),
        Ok(false) => error_json(StatusCode::BAD_REQUEST, "invalid_token", "That reset link is not valid or has expired. Ask for a new one."),
        Err(e) => auth_error(e),
    }
}

// ----------------------------- account security -----------------------------

fn security_payload(state: &AppState, account: &Account) -> Value {
    let cfg = email::load_config(&state.db);
    json!({
        "ok": true,
        "two_factor": state.db.two_factor_enabled(&account.id).unwrap_or(false),
        "devices": state.db.list_trusted_devices(&account.id).unwrap_or_default(),
        "email": account.email,
        "email_ready": cfg.ready(),
    })
}

/// Security settings for the signed-in account: two-factor switch and trusted devices.
pub async fn account_security(State(state): State<AppState>, headers: HeaderMap) -> Response {
    let account = match require_account(&state, &headers) {
        Ok(a) => a,
        Err(r) => return r,
    };
    Json(security_payload(&state, &account)).into_response()
}

#[derive(Deserialize)]
pub struct SecuritySetBody {
    two_factor: bool,
}

/// Turn two-factor sign-in on or off for new devices.
pub async fn account_security_set(State(state): State<AppState>, headers: HeaderMap, Json(req): Json<SecuritySetBody>) -> Response {
    let account = match require_account(&state, &headers) {
        Ok(a) => a,
        Err(r) => return r,
    };
    if req.two_factor && !email::load_config(&state.db).ready() {
        return error_json(
            StatusCode::CONFLICT,
            "email_unavailable",
            "Two-factor sign-in is not available right now. Try again soon.",
        );
    }
    if let Err(e) = state.db.set_two_factor(&account.id, req.two_factor) {
        return auth_error(e);
    }
    let mut payload = security_payload(&state, &account);
    payload["message"] = json!(if req.two_factor {
        "Two-factor sign-in is on. New devices and new networks need a code from your email. This device stays trusted."
    } else {
        "Two-factor sign-in is off."
    });
    Json(payload).into_response()
}

#[derive(Deserialize)]
pub struct PasswordChangeBody {
    current: String,
    new: String,
}

/// Change the password of the signed-in account. Other sessions are signed out.
pub async fn account_password_change(State(state): State<AppState>, headers: HeaderMap, Json(req): Json<PasswordChangeBody>) -> Response {
    let account = match require_account(&state, &headers) {
        Ok(a) => a,
        Err(r) => return r,
    };
    if req.current.is_empty() || req.new.is_empty() {
        return error_json(StatusCode::BAD_REQUEST, "invalid_request", "Enter your current password and a new password.");
    }
    if req.new.chars().count() < 8 {
        return error_json(StatusCode::BAD_REQUEST, "weak_password", "Use a new password with at least 8 characters.");
    }
    let token = session_token(&headers);
    match state.db.change_password(&account.id, &req.current, &req.new, token.as_deref()) {
        Ok(true) => Json(json!({ "ok": true, "message": "Password changed. Other devices are signed out." })).into_response(),
        Ok(false) => error_json(StatusCode::UNAUTHORIZED, "bad_password", "Your current password is not right."),
        Err(e) => auth_error(e),
    }
}

#[derive(Deserialize)]
pub struct DeviceRevokeBody {
    id: String,
}

/// Forget one trusted device, or every trusted device when `id` is `all`.
pub async fn account_device_revoke(State(state): State<AppState>, headers: HeaderMap, Json(req): Json<DeviceRevokeBody>) -> Response {
    let account = match require_account(&state, &headers) {
        Ok(a) => a,
        Err(r) => return r,
    };
    let id = req.id.trim();
    let result = if id == "all" {
        state.db.clear_trusted_devices(&account.id).map(|_| true)
    } else {
        state.db.revoke_trusted_device(&account.id, id)
    };
    if let Err(e) = result {
        return auth_error(e);
    }
    let mut payload = security_payload(&state, &account);
    payload["message"] = json!(if id == "all" { "All trusted devices were forgotten. The next sign-in on each one needs a code." } else { "Device forgotten. It needs a code the next time it signs in." });
    Json(payload).into_response()
}

// ----------------------------- account email prefs -----------------------------

fn clamp_hour(hour: i64) -> i64 {
    hour.clamp(0, 23)
}

fn prefs_json(p: &EmailPrefs) -> Value {
    json!({
        "updates": p.updates,
        "reminders": p.reminders,
        "social": p.social,
        "streaks": p.streaks,
        "news": p.news,
        "reminder_hour": clamp_hour(p.reminder_hour),
    })
}

fn email_payload(state: &AppState, account: &Account) -> Value {
    let cfg = email::load_config(&state.db);
    json!({
        "ok": true,
        "email": account.email,
        "email_ready": cfg.ready(),
        "prefs": prefs_json(&state.db.email_prefs(&account.id).unwrap_or_default()),
    })
}

/// The signed-in account's email choices.
pub async fn account_emails_get(State(state): State<AppState>, headers: HeaderMap) -> Response {
    let account = match require_account(&state, &headers) {
        Ok(a) => a,
        Err(r) => return r,
    };
    Json(email_payload(&state, &account)).into_response()
}

#[derive(Deserialize)]
pub struct EmailPrefsBody {
    updates: Option<bool>,
    reminders: Option<bool>,
    social: Option<bool>,
    streaks: Option<bool>,
    news: Option<bool>,
    reminder_hour: Option<i64>,
}

/// Save the email choices. Nothing is sent until a student turns a type on here.
pub async fn account_emails_set(State(state): State<AppState>, headers: HeaderMap, Json(req): Json<EmailPrefsBody>) -> Response {
    let account = match require_account(&state, &headers) {
        Ok(a) => a,
        Err(r) => return r,
    };
    let mut prefs = state.db.email_prefs(&account.id).unwrap_or_default();
    let was_updates = prefs.updates;
    if let Some(v) = req.updates {
        prefs.updates = v;
    }
    if let Some(v) = req.reminders {
        prefs.reminders = v;
    }
    if let Some(v) = req.social {
        prefs.social = v;
    }
    if let Some(v) = req.streaks {
        prefs.streaks = v;
    }
    if let Some(v) = req.news {
        prefs.news = v;
    }
    if let Some(h) = req.reminder_hour {
        prefs.reminder_hour = clamp_hour(h);
    }
    let any_new = prefs.updates || prefs.reminders || prefs.social || prefs.streaks || prefs.news;
    if any_new && !email::load_config(&state.db).ready() {
        return error_json(StatusCode::CONFLICT, "email_unavailable", "Email notifications are not available right now. Try again soon.");
    }
    if let Err(e) = state.db.set_email_prefs(&account.id, &prefs) {
        return auth_error(e);
    }
    // A student who turns on update emails after the last release should not get that old release email.
    if prefs.updates && !was_updates {
        if let Ok(Some(version)) = state.db.setting("latest_release_notified") {
            if state.db.release_recipients(&version).map(|list| list.iter().any(|(id, _, _)| id == &account.id)).unwrap_or(false) {
                let _ = state.db.mark_release_notified(&account.id, &version);
            }
        }
    }
    let mut payload = email_payload(&state, &account);
    payload["message"] = json!("Email settings saved.");
    Json(payload).into_response()
}

// ----------------------------- unsubscribe link -----------------------------

/// One-click unsubscribe from an email footer link. Shows a small page so the student knows it worked.
pub async fn email_unsubscribe(State(state): State<AppState>, Query(q): Query<HashMap<String, String>>) -> Response {
    let user_id = q.get("u").cloned().unwrap_or_default();
    let kind = q.get("k").cloned().unwrap_or_default();
    let sig = q.get("s").cloned().unwrap_or_default();
    if user_id.is_empty() || !email::check_unsubscribe(&state, &user_id, &kind, &sig) {
        return (StatusCode::BAD_REQUEST, Html(email::unsubscribe_page(false, "This link is not valid. Open Keystone and change your email settings there."))).into_response();
    }
    let done = if kind == "all" {
        state.db.clear_all_email_prefs(&user_id)
    } else {
        state.db.clear_email_pref(&user_id, &kind).map(|_| ())
    };
    if let Err(e) = done {
        return (StatusCode::INTERNAL_SERVER_ERROR, Html(email::unsubscribe_page(false, e.message()))).into_response();
    }
    let message = if kind == "all" {
        "You will not get any optional emails from Keystone. You can turn them back on any time in Settings → Emails."
    } else {
        "You will not get these emails again. You can turn them back on any time in Keystone under Settings → Emails."
    };
    Html(email::unsubscribe_page(true, message)).into_response()
}

// ----------------------------- "what's new" from GitHub releases -----------------------------

/// Fetch and clean the newest GitHub releases. Cached for 30 minutes.
pub async fn github_releases(state: &AppState) -> Vec<Value> {
    const TTL: Duration = Duration::from_secs(30 * 60);
    {
        let cache = state.releases_cache.lock().await;
        if let Some((at, list)) = cache.as_ref() {
            if at.elapsed() < TTL {
                return list.clone();
            }
        }
    }
    let fetched = fetch_github_releases(state).await;
    *state.releases_cache.lock().await = Some((Instant::now(), fetched.clone()));
    fetched
}

async fn fetch_github_releases(state: &AppState) -> Vec<Value> {
    let repo = state.github_repo.trim();
    if repo.is_empty() {
        return Vec::new();
    }
    let url = format!("https://api.github.com/repos/{repo}/releases?per_page=10");
    let token = std::env::var("KEYSTONE_GITHUB_TOKEN").unwrap_or_default();
    let mut request = state
        .http
        .get(url)
        .header("Accept", "application/vnd.github+json")
        .header("X-GitHub-Api-Version", "2022-11-28")
        .timeout(Duration::from_secs(5));
    if !token.trim().is_empty() {
        request = request.bearer_auth(token.trim());
    }
    let Ok(response) = request.send().await else { return Vec::new() };
    if !response.status().is_success() {
        return Vec::new();
    }
    let Ok(list) = response.json::<Vec<Value>>().await else { return Vec::new() };
    let mut out = Vec::new();
    for release in list {
        if release["draft"].as_bool().unwrap_or(false) || release["prerelease"].as_bool().unwrap_or(false) {
            continue;
        }
        let tag = release["tag_name"].as_str().unwrap_or("").trim();
        if tag.is_empty() {
            continue;
        }
        let version = tag.trim_start_matches('v').to_string();
        let name = release["name"].as_str().unwrap_or("").trim().to_string();
        let body = release["body"].as_str().unwrap_or("");
        let human_name = human_release_title(&name, &version);
        // When a release has no student-friendly notes (for example only a changelog link),
        // use the generic friendly line instead of repeating the version as a bullet.
        let items = email::clean_release_items(body, &[]);
        out.push(json!({
            "version": version,
            "title": human_name,
            "published_at": release["published_at"].as_str().unwrap_or(""),
            "url": release["html_url"].as_str().unwrap_or(""),
            "items": items,
        }));
        if out.len() >= 6 {
            break;
        }
    }
    out
}

/// Keep release titles useful for students; hide branch or version-only names.
fn human_release_title(name: &str, version: &str) -> String {
    let lower = name.to_lowercase();
    let blank = name.trim().is_empty()
        || lower == format!("v{version}")
        || lower == version
        || lower.starts_with("bump version")
        || lower.starts_with("release ")
        || lower == "release";
    if blank {
        format!("Keystone v{version}")
    } else {
        name.chars().take(90).collect()
    }
}

/// Public list of new features for the app's "What's new" panel. No technical details.
pub async fn whats_new(State(state): State<AppState>) -> Json<Value> {
    let releases = github_releases(&state).await;
    Json(json!({ "ok": true, "releases": releases }))
}

// ----------------------------- release emails -----------------------------

/// Email the newest release notes to every account that switched update emails on and has not
/// had this version yet. Returns (sent, failed).
pub async fn send_release_emails(state: &AppState, version: &str, items: &[String]) -> (usize, usize) {
    let cfg = email::load_config(&state.db);
    if !cfg.ready() {
        return (0, 0);
    }
    let Ok(recipients) = state.db.release_recipients(version) else { return (0, 0) };
    let mut sent = 0;
    let mut failed = 0;
    for (user_id, name, email_addr) in recipients {
        let unsub = email::unsubscribe_link(state, &user_id, "updates");
        let (subject, html, text) = email::release_notes(&cfg, &name, version, items, &unsub);
        match email::send(state, &user_id, &email_addr, "release_notes", &subject, &html, &text).await {
            Ok(()) => {
                let _ = state.db.mark_release_notified(&user_id, version);
                sent += 1;
            }
            Err(reason) => {
                eprintln!("Could not send release email: {reason}");
                let _ = state.db.set_setting("email_last_error", &reason);
                failed += 1;
            }
        }
    }
    let _ = state.db.set_setting("latest_release_notified", version);
    (sent, failed)
}

/// Background worker: daily reminders, streak emails and release announcements.
/// One quiet check a minute is plenty; release checks run every 20 minutes.
pub fn spawn_email_worker(state: AppState) {
    tokio::spawn(async move {
        let mut tick: u32 = 0;
        loop {
            let check_releases = tick % 20 == 0;
            email_worker_tick(&state, check_releases).await;
            tick = tick.wrapping_add(1);
            tokio::time::sleep(Duration::from_secs(60)).await;
        }
    });
}

/// One worker pass. Public so tests can run it without waiting for the timer.
pub async fn email_worker_tick(state: &AppState, check_releases: bool) {
    let now = chrono::Utc::now();
    let now_ms = now.timestamp_millis();
    // The email log only needs a short memory: drop rows older than 30 days.
    let _ = state.db.prune_emails(now_ms - 30 * 24 * 60 * 60 * 1000);
    let cfg = email::load_config(&state.db);
    if !cfg.ready() && !check_releases {
        return;
    }
    let day_start = now.date_naive().and_hms_opt(0, 0, 0).map(|d| d.and_utc().timestamp_millis()).unwrap_or(now_ms);
    let hour = now.format("%H").to_string().parse::<i64>().unwrap_or(-1);

    // Daily revision reminders.
    if cfg.ready() {
        if let Ok(list) = state.db.email_recipients("reminders") {
            for (user_id, name, email_addr, reminder_hour) in list {
                if reminder_hour != hour {
                    continue;
                }
                if state.db.emails_since(&user_id, "reminder", day_start).unwrap_or(1) > 0 {
                    continue;
                }
                if state.db.study_minutes_between(&user_id, day_start, now_ms).unwrap_or(1) > 0 {
                    continue;
                }
                let unsub = email::unsubscribe_link(state, &user_id, "reminders");
                let (subject, html, text) = email::reminder(&cfg, &name, &unsub);
                if let Err(reason) = email::send(state, &user_id, &email_addr, "reminder", &subject, &html, &text).await {
                    eprintln!("Could not send reminder email: {reason}");
                    let _ = state.db.set_setting("email_last_error", &reason);
                }
            }
        }
        // Streak updates: one email each time a personal streak grows to 2 days or more.
        if let Ok(list) = state.db.email_recipients("streaks") {
            for (user_id, name, email_addr, _) in list {
                if state.db.emails_since(&user_id, "streak", day_start).unwrap_or(1) > 0 {
                    continue;
                }
                let stats = state.db.study_stats(&user_id, day_start - 7 * 86_400_000, day_start).unwrap_or_default();
                let streak = stats.streak_days;
                let notified = state.db.streak_notified(&user_id).unwrap_or(0);
                if streak < 2 {
                    if notified != 0 {
                        let _ = state.db.set_streak_notified(&user_id, 0);
                    }
                    continue;
                }
                if streak <= notified {
                    continue;
                }
                let unsub = email::unsubscribe_link(state, &user_id, "streaks");
                let headline = format!("{streak} days in a row. Keep going.");
                let message = if streak == 2 {
                    "You studied two days in a row. Small, steady sessions are the best way to remember more.".to_string()
                } else {
                    format!("Your study streak is now {streak} days. A short session today keeps it alive.")
                };
                let subject = format!("Your {streak}-day study streak");
                let (subject, html, text) = email::streak(&cfg, &name, &subject, &headline, &message, &unsub);
                match email::send(state, &user_id, &email_addr, "streak", &subject, &html, &text).await {
                    Ok(()) => {
                        let _ = state.db.set_streak_notified(&user_id, streak);
                    }
                    Err(reason) => {
                        eprintln!("Could not send streak email: {reason}");
                        let _ = state.db.set_setting("email_last_error", &reason);
                    }
                }
            }
        }
    }

    // Release announcement: only when a newer GitHub release is out and students opted in.
    if check_releases {
        let releases = github_releases(state).await;
        if let Some(latest) = releases.first() {
            let version = latest["version"].as_str().unwrap_or("").to_string();
            let items: Vec<String> = latest["items"].as_array().map(|a| a.iter().filter_map(|v| v.as_str().map(str::to_string)).collect()).unwrap_or_default();
            if !version.is_empty() && !items.is_empty() {
                let already = state.db.setting("latest_release_notified").ok().flatten().unwrap_or_default();
                let notified_all = already == version && state.db.release_recipients(&version).map(|l| l.is_empty()).unwrap_or(true);
                if !notified_all {
                    let (sent, failed) = send_release_emails(state, &version, &items).await;
                    if sent + failed > 0 {
                        eprintln!("Release email for v{version}: {sent} sent, {failed} failed.");
                    }
                }
            }
        }
    }
}

// ----------------------------- social email hints -----------------------------

/// Email a friend request to the receiver when they switched social emails on.
pub async fn notify_friend_request(state: &AppState, from_name: &str, from_username: &str, to_id: &str) {
    let cfg = email::load_config(&state.db);
    if !cfg.ready() {
        return;
    }
    let Ok(prefs) = state.db.email_prefs(to_id) else { return };
    if !prefs.social {
        return;
    }
    let Ok(Some(target)) = state.db.account_by_id(to_id) else { return };
    if target.deleted_at.is_some() {
        return;
    }
    let unsub = email::unsubscribe_link(state, to_id, "social");
    let headline = format!("New friend request from {from_name}");
    let message = format!("@{from_username} sent you a friend request on Keystone. Open Social to accept or decline.");
    let (subject, html, text) = email::social_notice(&cfg, &target.name, &headline, &message, &unsub, "friend request");
    if let Err(reason) = email::send(state, to_id, &target.email, "friend_request", &subject, &html, &text).await {
        eprintln!("Could not send friend request email: {reason}");
        let _ = state.db.set_setting("email_last_error", &reason);
    }
}

/// Email a new direct message to the receiver when they switched social emails on.
pub async fn notify_message(state: &AppState, from_name: &str, preview: &str, to_id: &str) {
    let cfg = email::load_config(&state.db);
    if !cfg.ready() {
        return;
    }
    let Ok(prefs) = state.db.email_prefs(to_id) else { return };
    if !prefs.social {
        return;
    }
    let Ok(Some(target)) = state.db.account_by_id(to_id) else { return };
    if target.deleted_at.is_some() {
        return;
    }
    // At most one message email per person every ten minutes, however fast friends type.
    let since = chrono::Utc::now().timestamp_millis() - 10 * 60 * 1000;
    if state.db.emails_since(to_id, "message", since).unwrap_or(0) > 0 {
        return;
    }
    let unsub = email::unsubscribe_link(state, to_id, "social");
    let headline = format!("New message from {from_name}");
    let (subject, html, text) = email::social_notice(&cfg, &target.name, &headline, preview, &unsub, "message");
    if let Err(reason) = email::send(state, to_id, &target.email, "message", &subject, &html, &text).await {
        eprintln!("Could not send message email: {reason}");
        let _ = state.db.set_setting("email_last_error", &reason);
    }
}

// ----------------------------- admin email API -----------------------------

/// Admin view of the email service: settings (key hidden), recent outbox and the newest release.
pub async fn admin_email_get(State(state): State<AppState>, headers: HeaderMap) -> Response {
    if let Err(r) = require_panel(&state, &headers, Some("server")) {
        return r;
    }
    let cfg = email::load_config(&state.db);
    let outbox = state.db.list_outbox(25).unwrap_or_default();
    let releases = github_releases(&state).await;
    let last_error = state.db.setting("email_last_error").ok().flatten().unwrap_or_default();
    Json(json!({
        "ok": true,
        "config": email::public_config(&cfg),
        "outbox": outbox,
        "last_error": last_error,
        "latest_release": releases.first().cloned().unwrap_or(Value::Null),
        "github_configured": !state.github_repo.trim().is_empty(),
    }))
    .into_response()
}

#[derive(Deserialize)]
pub struct AdminEmailBody {
    provider: Option<String>,
    api_key: Option<String>,
    clear_key: Option<bool>,
    from_email: Option<String>,
    from_name: Option<String>,
    public_url: Option<String>,
}

/// Save email service settings from the admin panel.
pub async fn admin_email_set(State(state): State<AppState>, headers: HeaderMap, Json(req): Json<AdminEmailBody>) -> Response {
    if let Err(r) = require_panel(&state, &headers, Some("server")) {
        return r;
    }
    if let Some(provider) = req.provider.as_deref() {
        let p = provider.trim().to_lowercase();
        let p = if p == "brevo" { "brevo" } else { "resend" };
        if let Err(e) = state.db.set_setting(email::K_PROVIDER, p) {
            return auth_error(e);
        }
    }
    if req.clear_key.unwrap_or(false) {
        if let Err(e) = state.db.set_setting(email::K_API_KEY, "") {
            return auth_error(e);
        }
    } else if let Some(key) = req.api_key.as_deref() {
        let key = key.trim();
        if !key.is_empty() {
            if key.len() < 8 || key.len() > 300 || key.contains(char::is_whitespace) {
                return error_json(StatusCode::BAD_REQUEST, "invalid_key", "That API key does not look right. Paste the key from your email provider.");
            }
            if let Err(e) = state.db.set_setting(email::K_API_KEY, key) {
                return auth_error(e);
            }
        }
    }
    if let Some(from) = req.from_email.as_deref() {
        let from = from.trim().to_lowercase();
        if !from.is_empty() && !plain_email_ok(&from) {
            return error_json(StatusCode::BAD_REQUEST, "invalid_email", "Enter a valid sender email address.");
        }
        if let Err(e) = state.db.set_setting(email::K_FROM, &from) {
            return auth_error(e);
        }
    }
    if let Some(name) = req.from_name.as_deref() {
        let name: String = name.trim().chars().filter(|c| !c.is_control()).take(60).collect();
        if let Err(e) = state.db.set_setting(email::K_FROM_NAME, if name.is_empty() { "Keystone" } else { name.as_str() }) {
            return auth_error(e);
        }
    }
    if let Some(url) = req.public_url.as_deref() {
        let url = url.trim().trim_end_matches('/').to_string();
        if !url.is_empty() && !(url.starts_with("https://") || url.starts_with("http://")) {
            return error_json(StatusCode::BAD_REQUEST, "invalid_url", "The app address must start with https://");
        }
        if url.len() > 200 {
            return error_json(StatusCode::BAD_REQUEST, "invalid_url", "That app address is too long.");
        }
        if let Err(e) = state.db.set_setting(email::K_PUBLIC_URL, &url) {
            return auth_error(e);
        }
    }
    // Changing the from address or provider clears the old error so the panel shows the new state.
    let _ = state.db.set_setting("email_last_error", "");
    let cfg = email::load_config(&state.db);
    Json(json!({ "ok": true, "config": email::public_config(&cfg), "message": "Email settings saved." })).into_response()
}

// ----------------------------- one-click Resend setup -----------------------------

/// The domain part of a sender email (`hello@mail.example.com` -> `mail.example.com`).
fn sender_domain(from_email: &str) -> String {
    from_email.trim().to_lowercase().split_once('@').map(|(_, d)| d.trim().to_string()).unwrap_or_default()
}

/// True when a domain registered in Resend covers the sender domain (the same domain or a parent).
fn domain_covers(registered: &str, sender: &str) -> bool {
    let r = registered.trim().to_lowercase();
    !r.is_empty() && (sender == r || sender.ends_with(&format!(".{r}")))
}

/// Run `scripts/setup-resend.sh` to download the Resend CLI on Linux (best effort).
fn install_resend_cli(app_dir: &std::path::Path) -> Value {
    #[cfg(windows)]
    {
        let _ = app_dir;
        json!({ "ok": true, "platform": "windows", "cli_installed": false, "cli_path": "", "cli_version": "", "message": "The Resend CLI download is for Linux; Windows uses the Resend web API directly." })
    }
    #[cfg(not(windows))]
    {
        let script = app_dir.join("scripts").join("setup-resend.sh");
        if !script.is_file() {
            return json!({ "ok": false, "platform": "other", "cli_installed": false, "cli_path": "", "cli_version": "", "message": "The Resend setup script was not found in the server folder." });
        }
        let mut cmd = std::process::Command::new("bash");
        cmd.arg(&script).current_dir(app_dir);
        #[cfg(unix)]
        {
            use std::os::unix::process::CommandExt;
            cmd.process_group(0);
        }
        match cmd.output() {
            Ok(out) => {
                let text = String::from_utf8_lossy(&out.stdout);
                let line = text.lines().rev().find(|l| l.trim_start().starts_with('{')).map(str::trim).unwrap_or("");
                serde_json::from_str::<Value>(line).unwrap_or_else(|_| {
                    let err = String::from_utf8_lossy(&out.stderr);
                    json!({ "ok": false, "platform": "linux", "cli_installed": false, "cli_path": "", "cli_version": "", "message": format!("The Resend CLI setup script failed: {}", err.lines().last().unwrap_or("unknown error")) })
                })
            }
            Err(e) => json!({ "ok": false, "platform": "linux", "cli_installed": false, "cli_path": "", "cli_version": "", "message": format!("Could not run the Resend setup script: {e}") }),
        }
    }
}

fn resend_http_error(status: reqwest::StatusCode, detail: &str) -> (StatusCode, &'static str, String) {
    let lower = detail.to_lowercase();
    match status.as_u16() {
        401 => (StatusCode::BAD_REQUEST, "bad_key", "Resend did not accept that API key. Check the key and try again.".to_string()),
        403 => (
            StatusCode::BAD_REQUEST,
            "key_restricted",
            if lower.contains("restrict") {
                "That API key can only send email. Create a full-access key at resend.com/api-keys so Keystone can add and verify your domain.".to_string()
            } else if detail.is_empty() {
                "Resend refused that request. Create a full-access key at resend.com/api-keys and try again.".to_string()
            } else {
                format!("Resend refused that request: {detail}")
            },
        ),
        429 => (StatusCode::TOO_MANY_REQUESTS, "rate_limited", "Resend is busy right now. Wait a minute and press Set up Resend again.".to_string()),
        _ => {
            let message = if detail.is_empty() {
                format!("Resend returned HTTP {}.", status.as_u16())
            } else {
                format!("Resend returned HTTP {}: {detail}", status.as_u16())
            };
            (if status.is_client_error() { StatusCode::BAD_REQUEST } else { StatusCode::BAD_GATEWAY }, "resend_error", message)
        }
    }
}

async fn resend_request(client: &reqwest::Client, method: reqwest::Method, url: &str, auth: &str, body: Option<Value>) -> Result<Value, (StatusCode, &'static str, String)> {
    let mut request = client
        .request(method, url)
        .header("authorization", auth)
        .header("accept", "application/json")
        .timeout(Duration::from_secs(15));
    if let Some(body) = body {
        request = request.header("content-type", "application/json").json(&body);
    }
    let response = request.send().await.map_err(|e| {
        let why = if e.is_timeout() {
            "the request timed out".to_string()
        } else if e.is_connect() {
            "the connection failed".to_string()
        } else {
            e.to_string()
        };
        (StatusCode::BAD_GATEWAY, "resend_unreachable", format!("Could not reach Resend: {why}."))
    })?;
    let status = response.status();
    let text = response.text().await.unwrap_or_default();
    if status.is_success() {
        return Ok(serde_json::from_str(&text).unwrap_or_else(|_| json!({})));
    }
    Err(resend_http_error(status, &email::provider_error(&text)))
}

/// DNS records from a Resend domain object, with full host names ready for a DNS provider.
fn domain_records(domain: &Value, domain_name: &str) -> Vec<Value> {
    let mut out = Vec::new();
    let Some(records) = domain.get("records").and_then(|r| r.as_array()) else { return out };
    let lower_domain = domain_name.to_lowercase();
    for record in records {
        let raw_name = record.get("name").and_then(|v| v.as_str()).unwrap_or("").trim();
        let lower_name = raw_name.to_lowercase();
        let host = if raw_name.is_empty() || raw_name == "@" {
            domain_name.to_string()
        } else if lower_name == lower_domain || lower_name.ends_with(&format!(".{lower_domain}")) {
            raw_name.to_string()
        } else {
            format!("{raw_name}.{domain_name}")
        };
        out.push(json!({
            "record": record.get("record").and_then(|v| v.as_str()).unwrap_or(""),
            "type": record.get("type").and_then(|v| v.as_str()).unwrap_or(""),
            "host": host,
            "value": record.get("value").and_then(|v| v.as_str()).unwrap_or(""),
            "priority": record.get("priority").and_then(|v| v.as_i64()),
            "status": record.get("status").and_then(|v| v.as_str()).unwrap_or(""),
        }));
    }
    out
}

/// Check the API key, find or add the sender domain, ask Resend to verify it and return the DNS records.
async fn setup_resend_domain(http: &reqwest::Client, cfg: &email::EmailConfig) -> Result<Value, (StatusCode, &'static str, String)> {
    let auth = format!("Bearer {}", cfg.api_key.trim());
    let wanted_domain = sender_domain(&cfg.from_email);
    if wanted_domain.is_empty() {
        return Err((StatusCode::BAD_REQUEST, "invalid_email", "Enter a valid sender email address.".to_string()));
    }
    let list = resend_request(http, reqwest::Method::GET, "https://api.resend.com/domains", &auth, None).await?;
    let empty = Vec::new();
    let domains = list.get("data").and_then(|d| d.as_array()).unwrap_or(&empty);
    let matched = domains
        .iter()
        .filter(|d| d.get("name").and_then(|n| n.as_str()).map(|name| domain_covers(name, &wanted_domain)).unwrap_or(false))
        .max_by_key(|d| d.get("name").and_then(|n| n.as_str()).unwrap_or("").len());
    let domain = if let Some(found) = matched {
        let id = found.get("id").and_then(|v| v.as_str()).unwrap_or("");
        if id.is_empty() {
            found.clone()
        } else {
            match resend_request(http, reqwest::Method::GET, &format!("https://api.resend.com/domains/{id}"), &auth, None).await {
                Ok(fresh) => fresh,
                Err(_) => found.clone(),
            }
        }
    } else {
        // The sender domain is not in Resend yet: add it so Resend gives us its DNS records.
        resend_request(http, reqwest::Method::POST, "https://api.resend.com/domains", &auth, Some(json!({ "name": wanted_domain }))).await?
    };
    let id = domain.get("id").and_then(|v| v.as_str()).unwrap_or("").to_string();
    let name = domain.get("name").and_then(|v| v.as_str()).unwrap_or(&wanted_domain).to_string();
    let mut status = domain.get("status").and_then(|v| v.as_str()).unwrap_or("unknown").to_string();
    let mut records = domain_records(&domain, &name);
    if status != "verified" && !id.is_empty() {
        // Verification runs in the background at Resend; ask for a check and read the newest status.
        let _ = resend_request(http, reqwest::Method::POST, &format!("https://api.resend.com/domains/{id}/verify"), &auth, Some(json!({}))).await;
        if let Ok(fresh) = resend_request(http, reqwest::Method::GET, &format!("https://api.resend.com/domains/{id}"), &auth, None).await {
            if let Some(s) = fresh.get("status").and_then(|v| v.as_str()) {
                status = s.to_string();
            }
            let fresh_records = domain_records(&fresh, &name);
            if !fresh_records.is_empty() {
                records = fresh_records;
            }
        }
    }
    Ok(json!({
        "verified": status == "verified",
        "domain_id": id,
        "domain_name": name,
        "domain_status": status,
        "records": records,
    }))
}

#[derive(Deserialize)]
pub struct AdminEmailSetupBody {
    api_key: Option<String>,
    from_email: Option<String>,
    from_name: Option<String>,
    public_url: Option<String>,
}

/// One-click Resend setup from the admin Email tab: save the fields, download the Resend CLI
/// on Linux, check the key, add or verify the sender domain, show DNS records and send a test.
pub async fn admin_email_setup(State(state): State<AppState>, headers: HeaderMap, Json(req): Json<AdminEmailSetupBody>) -> Response {
    let account = match require_panel(&state, &headers, Some("server")) {
        Ok(a) => a,
        Err(r) => return r,
    };
    // Setup always uses Resend; save every field the admin typed.
    if let Err(e) = state.db.set_setting(email::K_PROVIDER, "resend") {
        return auth_error(e);
    }
    if let Some(key) = req.api_key.as_deref().map(str::trim).filter(|k| !k.is_empty()) {
        if key.len() < 8 || key.len() > 300 || key.contains(char::is_whitespace) {
            return error_json(StatusCode::BAD_REQUEST, "invalid_key", "That API key does not look right. Paste the full-access key from resend.com/api-keys.");
        }
        if let Err(e) = state.db.set_setting(email::K_API_KEY, key) {
            return auth_error(e);
        }
    }
    if let Some(from) = req.from_email.as_deref() {
        let from = from.trim().to_lowercase();
        if !from.is_empty() && !plain_email_ok(&from) {
            return error_json(StatusCode::BAD_REQUEST, "invalid_email", "Enter a valid sender email address.");
        }
        if let Err(e) = state.db.set_setting(email::K_FROM, &from) {
            return auth_error(e);
        }
    }
    if let Some(name) = req.from_name.as_deref() {
        let name: String = name.trim().chars().filter(|c| !c.is_control()).take(60).collect();
        if let Err(e) = state.db.set_setting(email::K_FROM_NAME, if name.is_empty() { "Keystone" } else { name.as_str() }) {
            return auth_error(e);
        }
    }
    if let Some(url) = req.public_url.as_deref() {
        let url = url.trim().trim_end_matches('/').to_string();
        if !url.is_empty() && !(url.starts_with("https://") || url.starts_with("http://")) {
            return error_json(StatusCode::BAD_REQUEST, "invalid_url", "The app address must start with https://");
        }
        if url.len() > 200 {
            return error_json(StatusCode::BAD_REQUEST, "invalid_url", "That app address is too long.");
        }
        if let Err(e) = state.db.set_setting(email::K_PUBLIC_URL, &url) {
            return auth_error(e);
        }
    }
    let cfg = email::load_config(&state.db);
    if cfg.api_key.trim().is_empty() {
        return error_json(StatusCode::BAD_REQUEST, "key_required", "Paste your Resend API key first. You can create one at resend.com/api-keys.");
    }
    if !cfg.from_email.contains('@') {
        return error_json(StatusCode::BAD_REQUEST, "from_required", "Enter the sender email address, for example hello@yourdomain.com.");
    }
    if !cfg.has_link_url() {
        return error_json(StatusCode::BAD_REQUEST, "url_required", "Enter the app address, for example https://keystone.yourschool.org. Links in emails use it.");
    }
    let _ = state.db.set_setting("email_last_error", "");

    // Download the Resend CLI on Linux (best effort: the web API works without it).
    let app_dir = state.app_dir.clone();
    let cli = match tokio::time::timeout(Duration::from_secs(120), tokio::task::spawn_blocking(move || install_resend_cli(&app_dir))).await {
        Ok(Ok(value)) => value,
        _ => json!({ "ok": false, "platform": "linux", "cli_installed": false, "cli_path": "", "cli_version": "", "message": "The Resend CLI download took too long and was skipped." }),
    };

    // Check the key, add or verify the sender domain and collect its DNS records.
    let result = match setup_resend_domain(&state.http, &cfg).await {
        Ok(value) => value,
        Err((status, code, message)) => return error_json(status, code, message),
    };
    let verified = result["verified"].as_bool().unwrap_or(false);
    let mut test_sent = false;
    let mut test_error = String::new();
    let mut message = if verified {
        format!("Resend is set up. Sending as {}.", cfg.from_email)
    } else {
        format!("Resend is connected for {}. Add the DNS records below at the company that manages your domain, then press Set up Resend again.", cfg.from_email)
    };
    if verified {
        // Send one real message to the admin so they can see it arrive.
        let when = chrono::Utc::now().format("%d %B %Y at %H:%M UTC").to_string();
        let (subject, html, text) = email::test_message(&cfg, &when);
        match email::send(&state, "", &account.email, "test", &subject, &html, &text).await {
            Ok(()) => {
                test_sent = true;
                message = format!("Resend is set up and working. A test email was sent to {}.", account.email);
            }
            Err(reason) => {
                test_error = reason.clone();
                let _ = state.db.set_setting("email_last_error", &reason);
                message = format!("Resend is set up, but the test email did not send: {reason}");
            }
        }
    }
    let cfg = email::load_config(&state.db);
    Json(json!({
        "ok": true,
        "message": message,
        "config": email::public_config(&cfg),
        "verified": verified,
        "domain_name": result["domain_name"].clone(),
        "domain_status": result["domain_status"].clone(),
        "records": result["records"].clone(),
        "cli": cli,
        "test_sent": test_sent,
        "test_to": account.email,
        "test_error": test_error,
    }))
    .into_response()
}

#[derive(Deserialize)]
pub struct AdminEmailTestBody {
    to: String,
}

/// Send a test message to check the saved settings.
pub async fn admin_email_test(State(state): State<AppState>, headers: HeaderMap, Json(req): Json<AdminEmailTestBody>) -> Response {
    if let Err(r) = require_panel(&state, &headers, Some("server")) {
        return r;
    }
    let to = req.to.trim().to_lowercase();
    if !plain_email_ok(&to) {
        return error_json(StatusCode::BAD_REQUEST, "invalid_email", "Enter the address that should get the test email.");
    }
    let cfg = email::load_config(&state.db);
    if !cfg.ready() {
        return error_json(StatusCode::BAD_REQUEST, "email_not_ready", "Choose a provider, paste the API key and add a sender address first.");
    }
    let when = chrono::Utc::now().format("%d %B %Y at %H:%M UTC").to_string();
    let (subject, html, text) = email::test_message(&cfg, &when);
    match email::send(&state, "", &to, "test", &subject, &html, &text).await {
        Ok(()) => Json(json!({ "ok": true, "message": format!("Test email sent to {to}. Check the inbox in a minute.") })).into_response(),
        Err(reason) => {
            let _ = state.db.set_setting("email_last_error", &reason);
            error_json(StatusCode::BAD_GATEWAY, "email_failed", format!("The test email did not send: {reason}"))
        }
    }
}

/// Send the newest release notes to every student who switched update emails on.
pub async fn admin_email_send_update(State(state): State<AppState>, headers: HeaderMap) -> Response {
    if let Err(r) = require_panel(&state, &headers, Some("server")) {
        return r;
    }
    let cfg = email::load_config(&state.db);
    if !cfg.ready() {
        return error_json(StatusCode::BAD_REQUEST, "email_not_ready", "Set up the email service before sending update emails.");
    }
    let releases = github_releases(&state).await;
    let Some(latest) = releases.first() else {
        return error_json(StatusCode::NOT_FOUND, "no_release", "No published GitHub release was found for this server. Check the repository name in the server settings.");
    };
    let version = latest["version"].as_str().unwrap_or("").to_string();
    let items: Vec<String> = latest["items"].as_array().map(|a| a.iter().filter_map(|v| v.as_str().map(str::to_string)).collect()).unwrap_or_default();
    if version.is_empty() || items.is_empty() {
        return error_json(StatusCode::BAD_REQUEST, "no_notes", "The newest release has no usable feature notes.");
    }
    let (sent, failed) = send_release_emails(&state, &version, &items).await;
    let message = if sent == 0 && failed == 0 {
        format!("Every student who wants update emails already got the notes for v{version}.")
    } else if failed > 0 {
        format!("Sent the v{version} notes to {sent} student(s). {failed} failed; check the email log.")
    } else {
        format!("Sent the v{version} notes to {sent} student(s).")
    };
    let mut status = StatusCode::OK;
    if sent == 0 && failed > 0 {
        status = StatusCode::BAD_GATEWAY;
    }
    (status, Json(json!({ "ok": sent > 0 || failed == 0, "sent": sent, "failed": failed, "version": version, "message": message }))).into_response()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn mask_email_keeps_the_domain() {
        assert_eq!(mask_email("alex.smith@example.com"), "a•••@example.com");
        assert_eq!(mask_email("x"), "x•••");
    }

    #[test]
    fn friendly_device_reads_common_user_agents() {
        let mut h = HeaderMap::new();
        h.insert(axum::http::header::USER_AGENT, "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36".parse().unwrap());
        assert_eq!(friendly_device(&h), "Chrome on Windows PC");
        let mut h2 = HeaderMap::new();
        h2.insert(axum::http::header::USER_AGENT, "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile/15E148 Safari/604.1".parse().unwrap());
        assert_eq!(friendly_device(&h2), "Safari on iPhone or iPad");
        assert_eq!(friendly_device(&HeaderMap::new()), "Unknown device");
    }

    #[test]
    fn client_ip_uses_the_last_proxy_hop() {
        // A client can send its own X-Forwarded-For value; only the proxy's last entry counts.
        let mut h = HeaderMap::new();
        h.insert("x-forwarded-for", "9.9.9.9, 203.0.113.7".parse().unwrap());
        assert_eq!(client_ip(&h), "203.0.113.7");
        let mut h2 = HeaderMap::new();
        h2.insert("x-real-ip", "198.51.100.4".parse().unwrap());
        assert_eq!(client_ip(&h2), "198.51.100.4");
        assert_eq!(client_ip(&HeaderMap::new()), "");
    }

    #[test]
    fn human_release_titles_hide_version_only_names() {
        assert_eq!(human_release_title("v0.1.48", "0.1.48"), "Keystone v0.1.48");
        assert_eq!(human_release_title("Bump version to 0.1.48", "0.1.48"), "Keystone v0.1.48");
        assert_eq!(human_release_title("Smaller timetable, smarter reminders", "0.1.48"), "Smaller timetable, smarter reminders");
    }

    #[test]
    fn sender_domain_and_domain_match_ignore_case() {
        assert_eq!(sender_domain(" Hello@Mail.Example.com "), "mail.example.com");
        assert!(domain_covers("example.com", "example.com"));
        assert!(domain_covers("example.com", "mail.example.com"));
        assert!(!domain_covers("other.com", "example.com"));
        assert!(!domain_covers("", "example.com"));
    }

    #[test]
    fn domain_records_add_the_domain_to_short_names() {
        let domain = json!({
            "records": [
                { "record": "DKIM", "name": "resend._domainkey", "type": "TXT", "value": "p=abc", "status": "pending" },
                { "record": "SPF", "name": "send", "type": "MX", "value": "feedback-smtp.us-east-1.amazonses.com", "priority": 10 },
                { "record": "Tracking", "name": "links.example.com", "type": "CNAME", "value": "links1.resend-dns.com" }
            ]
        });
        let records = domain_records(&domain, "example.com");
        assert_eq!(records[0]["host"], "resend._domainkey.example.com");
        assert_eq!(records[1]["host"], "send.example.com");
        assert_eq!(records[1]["priority"], 10);
        assert_eq!(records[2]["host"], "links.example.com");
    }
}
