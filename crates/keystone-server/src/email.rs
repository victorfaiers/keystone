//! Email service for Keystone: configuration, branded templates, provider delivery and the
//! clean-up that turns GitHub release notes into a student-friendly "what's new" list.
//!
//! Mail goes out through a simple HTTPS API (Resend or Brevo), so the server needs no extra
//! crate and the admin only pastes one API key in the admin panel. Every message is written
//! to the outbox table first so failed sends are visible and retries are possible.

use crate::db::{AuthError, Db};
use crate::AppState;
use serde::Serialize;
use sha2::{Digest, Sha256};
use std::time::Duration;

/// Settings keys stored in `server_settings`.
pub const K_PROVIDER: &str = "email_provider";
pub const K_API_KEY: &str = "email_api_key";
pub const K_FROM: &str = "email_from";
pub const K_FROM_NAME: &str = "email_from_name";
pub const K_PUBLIC_URL: &str = "public_url";
const K_SECRET: &str = "email_secret";

/// Public address of the app, used for links in emails.
pub const DEFAULT_PUBLIC_URL: &str = "http://localhost:3000";

#[derive(Debug, Clone, Serialize)]
pub struct EmailConfig {
    /// `resend` or `brevo`.
    pub provider: String,
    /// Kept out of API replies: the admin panel only learns whether a key is saved.
    #[serde(skip_serializing)]
    pub api_key: String,
    pub from_email: String,
    pub from_name: String,
    pub public_url: String,
}

impl EmailConfig {
    /// True when the service has everything it needs to send a message.
    /// The app address is required too: every email carries links to the app, and a
    /// localhost address would give students links that do not work.
    pub fn ready(&self) -> bool {
        matches!(self.provider.as_str(), "resend" | "brevo")
            && !self.api_key.trim().is_empty()
            && self.from_email.contains('@')
            && self.has_link_url()
    }

    /// True when `public_url` is an http(s) address that is not localhost.
    pub fn has_link_url(&self) -> bool {
        let raw = self.public_url.trim().to_lowercase();
        (raw.starts_with("https://") || raw.starts_with("http://"))
            && !raw.contains("localhost")
            && !raw.contains("127.0.0.1")
            && !raw.contains("0.0.0.0")
    }

    pub fn provider_label(&self) -> &'static str {
        match self.provider.as_str() {
            "brevo" => "Brevo",
            _ => "Resend",
        }
    }

    /// Base address for links, without a trailing slash.
    pub fn base_url(&self) -> String {
        let raw = if self.public_url.trim().is_empty() { DEFAULT_PUBLIC_URL } else { self.public_url.trim() };
        raw.trim_end_matches('/').to_string()
    }

    pub fn app_link(&self, path: &str) -> String {
        format!("{}/app/{}", self.base_url(), path.trim_start_matches('/'))
    }
}

fn env_or(name: &str, fallback: &str) -> String {
    std::env::var(name).ok().filter(|v| !v.trim().is_empty()).unwrap_or_else(|| fallback.to_string())
}

fn setting_or(db: &Db, key: &str, env_name: &str, fallback: &str) -> String {
    match db.setting(key) {
        Ok(Some(v)) if !v.trim().is_empty() => v.trim().to_string(),
        _ => env_or(env_name, fallback),
    }
}

/// Read the email service settings: values saved in the admin panel win, then env vars.
pub fn load_config(db: &Db) -> EmailConfig {
    let provider = setting_or(db, K_PROVIDER, "KEYSTONE_EMAIL_PROVIDER", "resend").to_lowercase();
    let provider = if provider == "brevo" { "brevo".to_string() } else { "resend".to_string() };
    EmailConfig {
        provider,
        api_key: setting_or(db, K_API_KEY, "KEYSTONE_EMAIL_API_KEY", ""),
        from_email: setting_or(db, K_FROM, "KEYSTONE_EMAIL_FROM", "").to_lowercase(),
        from_name: setting_or(db, K_FROM_NAME, "KEYSTONE_EMAIL_FROM_NAME", "Keystone"),
        public_url: setting_or(db, K_PUBLIC_URL, "KEYSTONE_PUBLIC_URL", ""),
    }
}

/// What the admin panel sees: settings plus whether the key is saved and the service is ready.
pub fn public_config(cfg: &EmailConfig) -> serde_json::Value {
    serde_json::json!({
        "provider": cfg.provider,
        "provider_label": cfg.provider_label(),
        "from_email": cfg.from_email,
        "from_name": cfg.from_name,
        "public_url": cfg.public_url,
        "has_key": !cfg.api_key.trim().is_empty(),
        "key_hint": key_hint(&cfg.api_key),
        "ready": cfg.ready(),
    })
}

/// Show only the last four characters of a saved API key.
pub fn key_hint(key: &str) -> String {
    let k = key.trim();
    if k.is_empty() {
        return String::new();
    }
    let tail: String = k.chars().rev().take(4).collect::<String>().chars().rev().collect();
    format!("••••{tail}")
}

// ----------------------------- signatures -----------------------------

fn sign(secret: &str, message: &str) -> String {
    let inner = Sha256::digest(format!("{secret}:{message}").as_bytes());
    let outer = Sha256::digest([secret.as_bytes(), b":", &inner[..]].concat());
    outer.iter().map(|b| format!("{b:02x}")).collect()
}

/// Links carry a signature so nobody can unsubscribe another account by guessing URLs.
pub fn unsubscribe_link(state: &AppState, user_id: &str, kind: &str) -> String {
    let secret = state.db.setting_secret(K_SECRET).unwrap_or_default();
    let sig = sign(&secret, &format!("unsub:{user_id}:{kind}"));
    let cfg = load_config(&state.db);
    format!("{}/api/email/unsubscribe?u={}&k={}&s={}", cfg.base_url(), url_encode(user_id), url_encode(kind), sig)
}

/// Check the signature on an unsubscribe link.
pub fn check_unsubscribe(state: &AppState, user_id: &str, kind: &str, sig: &str) -> bool {
    let Ok(secret) = state.db.setting_secret(K_SECRET) else { return false };
    let expected = sign(&secret, &format!("unsub:{user_id}:{kind}"));
    // Constant-time compare keeps the signature comparison quiet.
    expected.len() == sig.len() && expected.bytes().zip(sig.bytes()).fold(0u8, |a, (x, y)| a | (x ^ y)) == 0
}

pub fn url_encode(raw: &str) -> String {
    let mut out = String::new();
    for b in raw.bytes() {
        match b {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => out.push(b as char),
            _ => out.push_str(&format!("%{b:02X}")),
        }
    }
    out
}

// ----------------------------- delivery -----------------------------

/// Send one email: log it in the outbox, call the provider, and record the result.
/// Returns `Ok(())` when the provider accepted it, or a short reason when it did not.
pub async fn send(
    state: &AppState,
    user_id: &str,
    to: &str,
    kind: &str,
    subject: &str,
    html: &str,
    text: &str,
) -> Result<(), String> {
    let id = format!("mail-{}", uuid::Uuid::new_v4().simple());
    // Test and preview servers can capture mail without calling a provider. The captured
    // body stays in the local log so the preview and tests can read the code or link; for
    // real sends the body is dropped as soon as the attempt finishes.
    let capture = std::env::var("KEYSTONE_EMAIL_CAPTURE").ok().as_deref() == Some("1");
    if let Err(e) = state.db.enqueue_email(&id, user_id, to, kind, subject, html, text) {
        return Err(msg(e));
    }
    let cfg = load_config(&state.db);
    if !cfg.ready() {
        let reason = "The email service is not set up yet.".to_string();
        let _ = state.db.finish_email(&id, "skipped", &reason, capture);
        return Err(reason);
    }
    if capture {
        let _ = state.db.finish_email(&id, "sent", "", true);
        return Ok(());
    }
    match deliver(&state.http, &cfg, to, subject, html, text).await {
        Ok(()) => {
            let _ = state.db.finish_email(&id, "sent", "", false);
            Ok(())
        }
        Err(reason) => {
            let _ = state.db.finish_email(&id, "failed", &reason, false);
            Err(reason)
        }
    }
}

fn msg(e: AuthError) -> String {
    e.message().to_string()
}

async fn deliver(http: &reqwest::Client, cfg: &EmailConfig, to: &str, subject: &str, html: &str, text: &str) -> Result<(), String> {
    let from = format!("{} <{}>", cfg.from_name.replace(['<', '>', '"'], ""), cfg.from_email);
    let (url, request) = match cfg.provider.as_str() {
        "brevo" => (
            "https://api.brevo.com/v3/smtp/email",
            http.post("https://api.brevo.com/v3/smtp/email")
                .header("api-key", cfg.api_key.trim())
                .header("accept", "application/json")
                .json(&serde_json::json!({
                    "sender": { "name": cfg.from_name, "email": cfg.from_email },
                    "to": [{ "email": to }],
                    "subject": subject,
                    "htmlContent": html,
                    "textContent": text,
                })),
        ),
        _ => (
            "https://api.resend.com/emails",
            http.post("https://api.resend.com/emails")
                .header("authorization", format!("Bearer {}", cfg.api_key.trim()))
                .header("content-type", "application/json")
                .json(&serde_json::json!({ "from": from, "to": [to], "subject": subject, "html": html, "text": text })),
        ),
    };
    let response = request.timeout(Duration::from_secs(12)).send().await.map_err(|e| {
        let _ = url;
        format!("Could not reach the email service: {}", friendly_reqwest_error(&e))
    })?;
    let status = response.status();
    if status.is_success() {
        return Ok(());
    }
    let body = response.text().await.unwrap_or_default();
    let detail = provider_error(&body);
    Err(if detail.is_empty() { format!("The email service refused the message (HTTP {}).", status.as_u16()) } else { format!("The email service refused the message (HTTP {}): {detail}", status.as_u16()) })
}

fn friendly_reqwest_error(e: &reqwest::Error) -> String {
    if e.is_timeout() {
        "the request timed out.".to_string()
    } else if e.is_connect() {
        "the connection failed.".to_string()
    } else {
        e.to_string()
    }
}

/// Pull the useful part out of a provider error body (Resend uses `message`, Brevo `message`).
pub(crate) fn provider_error(body: &str) -> String {
    let trimmed = body.trim();
    if trimmed.is_empty() {
        return String::new();
    }
    if let Ok(v) = serde_json::from_str::<serde_json::Value>(trimmed) {
        for key in ["message", "error", "error_description"] {
            if let Some(s) = v.get(key).and_then(|x| x.as_str()) {
                return s.chars().take(160).collect();
            }
            if let Some(s) = v.get("error").and_then(|e| e.get(key)).and_then(|x| x.as_str()) {
                return s.chars().take(160).collect();
            }
        }
    }
    trimmed.chars().take(160).collect()
}

// ----------------------------- HTML helpers -----------------------------

pub fn esc(raw: &str) -> String {
    raw.replace('&', "&amp;").replace('<', "&lt;").replace('>', "&gt;").replace('"', "&quot;")
}

const FONT: &str = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

/// Shared shell for every email: warm paper background, white card, green brand bar.
/// Tables and inline styles keep it working in Gmail, Outlook and Apple Mail.
fn layout(cfg: &EmailConfig, title: &str, preheader: &str, body: &str, footer_note: &str, footer_links: &str) -> String {
    let base = cfg.base_url();
    format!(
        r##"<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<title>{title}</title>
</head>
<body style="margin:0;padding:0;background:#f3f0e8;font-family:{FONT};color:#1d2a24;">
<span style="display:none;font-size:1px;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;mso-hide:all;">{preheader}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f3f0e8;padding:28px 12px;">
  <tr><td align="center">
    <table role="presentation" width="560" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:560px;background:#ffffff;border-radius:18px;overflow:hidden;border:1px solid #e4dfd2;">
      <tr>
        <td style="background:#173f32;padding:22px 28px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
            <td style="font-family:Georgia,'Times New Roman',serif;font-size:22px;font-weight:700;color:#ffffff;letter-spacing:-0.2px;">Keystone</td>
            <td align="right" style="font-size:11px;letter-spacing:1.4px;color:#a8d5bf;text-transform:uppercase;">GCSE study desk</td>
          </tr></table>
        </td>
      </tr>
      <tr><td style="padding:30px 28px 8px 28px;">
        <!-- CONTENT -->
        {body}
      </td></tr>
      <tr><td style="padding:18px 28px 26px 28px;">
        <hr style="border:none;border-top:1px solid #ece7da;margin:0 0 16px 0;">
        <p style="margin:0 0 8px 0;font-size:12px;line-height:1.6;color:#6b776f;">{footer_note}</p>
        <p style="margin:0;font-size:12px;line-height:1.6;color:#6b776f;">{footer_links}</p>
        <p style="margin:10px 0 0 0;font-size:11px;line-height:1.6;color:#8c968f;">Keystone · <a href="{base}" style="color:#2b6a55;text-decoration:none;">{base}</a></p>
      </td></tr>
    </table>
  </td></tr>
</table>
</body>
</html>"##,
        FONT = FONT,
        title = esc(title),
        preheader = esc(preheader),
        body = body,
        footer_note = footer_note,
        footer_links = footer_links,
        base = esc(&base)
    )
}

fn button(url: &str, label: &str) -> String {
    format!(
        r##"<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:22px 0 6px 0;"><tr><td style="border-radius:999px;background:#1f5c48;"><a href="{url}" style="display:inline-block;padding:12px 24px;font-family:{FONT};font-size:15px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:999px;">{label}</a></td></tr></table>"##,
        url = esc(url),
        label = esc(label),
        FONT = FONT
    )
}

fn h1(text: &str) -> String {
    format!(r##"<h1 style="margin:0 0 12px 0;font-family:Georgia,'Times New Roman',serif;font-size:26px;line-height:1.25;font-weight:700;color:#173f32;">{}</h1>"##, esc(text))
}

fn p(text: &str) -> String {
    format!(r##"<p style="margin:0 0 14px 0;font-size:15px;line-height:1.65;color:#33423a;">{}</p>"##, text)
}

fn small(text: &str) -> String {
    format!(r##"<p style="margin:0 0 12px 0;font-size:12.5px;line-height:1.6;color:#6b776f;">{}</p>"##, text)
}

fn footer_links(settings_url: &str, unsub_url: &str, privacy_url: &str, unsub_label: &str) -> String {
    format!(
        r##"<a href="{}" style="color:#2b6a55;text-decoration:underline;">Email settings</a> &nbsp;·&nbsp; <a href="{}" style="color:#2b6a55;text-decoration:underline;">{}</a> &nbsp;·&nbsp; <a href="{}" style="color:#2b6a55;text-decoration:underline;">Privacy policy</a>"##,
        esc(settings_url),
        esc(unsub_url),
        esc(unsub_label),
        esc(privacy_url)
    )
}

pub fn settings_url(cfg: &EmailConfig) -> String {
    cfg.app_link("?settings=emails")
}

pub fn privacy_url(cfg: &EmailConfig) -> String {
    format!("{}/privacy.html", cfg.base_url())
}

fn hello(name: &str) -> String {
    let first = name.split_whitespace().next().unwrap_or("there");
    if first.is_empty() {
        "Hi there,".to_string()
    } else {
        format!("Hi {},", esc(first))
    }
}

// ----------------------------- templates -----------------------------

/// Password reset email. `url` opens the app with the single-use reset form.
pub fn password_reset(cfg: &EmailConfig, name: &str, url: &str, minutes: i64) -> (String, String, String) {
    let subject = "Reset your Keystone password".to_string();
    let body = format!(
        "{h1}{p1}{p2}{p_btn}{small}{small2}",
        h1 = h1("Reset your password"),
        p1 = p(&hello(name)),
        p2 = p("We got a request to reset the password for your Keystone account. Press the button below to choose a new password. You stay signed in on this device until you finish."),
        p_btn = button(url, "Choose a new password"),
        small = small(&format!("This link works once and expires in {minutes} minutes. If the button does not open, copy this address into your browser:")),
        small2 = format!(r##"<p style="margin:0 0 14px 0;font-size:12px;line-height:1.5;color:#6b776f;word-break:break-all;"><a href="{u}" style="color:#2b6a55;">{u}</a></p><p style="margin:0;font-size:13px;line-height:1.6;color:#33423a;">Did not ask for this? You can ignore this email. Your password stays the same and nobody can get in without the link.</p>"##, u = esc(url)),
    );
    let text = format!(
        "Reset your Keystone password\n\n{}\n\nOpen this link to choose a new password: {}\n\nThe link works once and expires in {minutes} minutes.\nIf you did not ask for this, ignore this email.\n\nKeystone",
        hello(name),
        url
    );
    let html = layout(
        cfg,
        &subject,
        "Choose a new password for your Keystone account. The link expires soon.",
        &body,
        "You got this email because someone asked to reset the password for this Keystone account.",
        &format!(r##"<a href="{}" style="color:#2b6a55;text-decoration:underline;">Privacy policy</a>"##, esc(&privacy_url(cfg))),
    );
    (subject, html, text)
}

/// Sign-in code for a new device or a new network.
pub fn login_code(cfg: &EmailConfig, name: &str, code: &str, ip: &str, device: &str, minutes: i64) -> (String, String, String) {
    let subject = format!("{code} is your Keystone sign-in code");
    let where_from = match (ip.is_empty(), device.is_empty()) {
        (true, true) => String::new(),
        (false, true) => format!(" from IP address {}", esc(ip)),
        (true, false) => format!(" on {}", esc(device)),
        (false, false) => format!(" on {} (IP address {})", esc(device), esc(ip)),
    };
    let body = format!(
        "{h1}{p}{code}{p2}{small}{p3}",
        h1 = h1("Your sign-in code"),
        p = p(&hello(name)),
        code = format!(
            r##"<div style="margin:18px 0 18px 0;padding:16px 20px;background:#f3f8f5;border:1px solid #cfe3d8;border-radius:14px;text-align:center;font-family:'SFMono-Regular',Consolas,monospace;font-size:32px;font-weight:700;letter-spacing:8px;color:#173f32;">{}</div>"##,
            esc(code)
        ),
        p2 = p(&format!("Someone signed in to your Keystone account{} with the right password. Enter this code to finish signing in and trust this device.", where_from)),
        small = small(&format!("The code expires in {minutes} minutes and works once. After this, this device stays signed in and you will not need a code on it again unless you sign in from a new network.")),
        p3 = p("Not you? Do not share the code. Change your password in Settings → Security, then sign out of all devices."),
    );
    let text = format!(
        "Your Keystone sign-in code: {code}\n\n{}\n\nSomeone signed in to your Keystone account{where_from} with the right password.\nThe code expires in {minutes} minutes and works once.\nIf this was not you, change your password in Settings > Security.\n\nKeystone",
        hello(name)
    );
    let html = layout(
        cfg,
        &subject,
        &format!("Use the code {code} to finish signing in. It expires in {minutes} minutes."),
        &body,
        "You got this email because someone signed in to your Keystone account from a new device or network.",
        &format!(r##"<a href="{}" style="color:#2b6a55;text-decoration:underline;">Privacy policy</a>"##, esc(&privacy_url(cfg))),
    );
    (subject, html, text)
}

/// Plain test message the admin sends to check the service.
pub fn test_message(cfg: &EmailConfig, when: &str) -> (String, String, String) {
    let subject = "Keystone email service works".to_string();
    let body = format!(
        "{h1}{p}{p2}{small}",
        h1 = h1("Your email service is ready"),
        p = p("This is a test message from Keystone. If you can read it, the email service is set up correctly."),
        p2 = p("Students only get emails they switch on in Settings → Emails. Password resets and sign-in codes are the only messages sent without a choice, and only when someone asks for them."),
        small = small(&format!("Sent on {}.", esc(when))),
    );
    let text = "Keystone email service works\n\nThis is a test message from Keystone. If you can read it, the email service is set up correctly.\n\nStudents only get emails they switch on in Settings > Emails.\n\nKeystone".to_string();
    let html = layout(cfg, &subject, "A test message to check that Keystone can send email.", &body, "You got this email because an admin pressed Send test email in the Keystone admin panel.", "");
    (subject, html, text)
}

/// Daily revision reminder for students who switched it on.
pub fn reminder(cfg: &EmailConfig, name: &str, unsub_url: &str) -> (String, String, String) {
    let subject = "A small revision session today?".to_string();
    let open = cfg.app_link("");
    let body = format!(
        "{h1}{p}{p2}{btn}{small}",
        h1 = h1("Ready for a quick session?"),
        p = p(&hello(name)),
        p2 = p("You have not studied yet today. A short session still counts: 15 minutes of flashcards beats a late-night cram. Pick one subject and do a Smart Mix."),
        btn = button(&open, "Start a 15-minute session"),
        small = small("This reminder runs once a day at the time you chose in Keystone."),
    );
    let text = format!("Ready for a quick session?\n\n{}\n\nYou have not studied yet today. A short session still counts. Open Keystone: {open}\n\nChange or turn off email reminders: {unsub_url}\n", hello(name));
    let html = layout(cfg, &subject, "You have not studied yet today. A short session still counts.", &body, "You get this email because you turned on Revision reminders in Keystone → Settings → Emails.", &footer_links(&settings_url(cfg), unsub_url, &privacy_url(cfg), "Turn off reminders"));
    (subject, html, text)
}

/// Streak update email (sent when a personal streak grows or a friend passes you).
pub fn streak(cfg: &EmailConfig, name: &str, subject: &str, headline: &str, message: &str, unsub_url: &str) -> (String, String, String) {
    let open = cfg.app_link("?route=social");
    let body = format!("{h1}{p}{p2}{btn}{small}", h1 = h1(headline), p = p(&hello(name)), p2 = p(message), btn = button(&open, "See your streak"), small = small("Keep it kind: rest days matter too."));
    let text = format!("{headline}\n\n{}\n\n{message}\n\nOpen Keystone: {open}\n\nTurn off streak emails: {unsub_url}\n", hello(name));
    let html = layout(cfg, subject, message, &body, "You get this email because you turned on Streak updates in Keystone → Settings → Emails.", &footer_links(&settings_url(cfg), unsub_url, &privacy_url(cfg), "Turn off streak emails"));
    (subject.to_string(), html, text)
}

/// Message or friend request email. `icon_line` is a short factual line such as "New message from Alice".
pub fn social_notice(cfg: &EmailConfig, name: &str, headline: &str, message: &str, unsub_url: &str, kind: &str) -> (String, String, String) {
    let open = cfg.app_link("?route=social");
    let subject = format!("Keystone · {headline}");
    let body = format!("{h1}{p}{quote}{btn}{small}", h1 = h1(headline), p = p(&hello(name)), quote = format!(r##"<div style="margin:14px 0;padding:14px 18px;background:#f3f8f5;border-left:3px solid #4f9b7d;border-radius:8px;font-size:15px;line-height:1.6;color:#173f32;">{}</div>"##, esc(message)), btn = button(&open, "Open Keystone"), small = small("You can reply from the Social section."));
    let text = format!("{headline}\n\n{}\n\n{message}\n\nOpen Keystone: {open}\n\nTurn off social emails: {unsub_url}\n", hello(name));
    let html = layout(cfg, &subject, message, &body, "You get this email because you turned on Friends & messages emails in Keystone → Settings → Emails.", &footer_links(&settings_url(cfg), unsub_url, &privacy_url(cfg), &format!("Turn off {kind} emails")));
    (subject, html, text)
}

/// Release notes email: a short, student-friendly list of what is new.
pub fn release_notes(cfg: &EmailConfig, name: &str, version: &str, items: &[String], unsub_url: &str) -> (String, String, String) {
    let subject = format!("What's new in Keystone v{version}");
    let open = cfg.app_link("");
    let list: String = items
        .iter()
        .map(|i| format!(r##"<tr><td valign="top" style="padding:0 10px 10px 0;font-size:15px;line-height:1.55;color:#2b6a55;font-weight:700;">•</td><td style="padding:0 0 10px 0;font-size:15px;line-height:1.55;color:#33423a;">{}</td></tr>"##, esc(i)))
        .collect();
    let body = format!(
        "{h1}{p}{list}{btn}{small}",
        h1 = h1(&format!("Keystone v{version} is here")),
        p = p(&hello(name)),
        list = format!(r##"<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 6px 0;">{list}</table>"##),
        btn = button(&open, "Open Keystone"),
        small = small("You can read these notes any time in the app under More → What's new.")
    );
    let text = format!("Keystone v{version} is here\n\n{}\n\n{}\n\nOpen Keystone: {open}\n\nTurn off update emails: {unsub_url}\n", hello(name), items.iter().map(|i| format!("- {i}")).collect::<Vec<_>>().join("\n"));
    let html = layout(cfg, &subject, items.first().map(|s| s.as_str()).unwrap_or("A new Keystone version is ready."), &body, "You get this email because you turned on New features emails in Keystone → Settings → Emails.", &footer_links(&settings_url(cfg), unsub_url, &privacy_url(cfg), "Turn off update emails"));
    (subject, html, text)
}

/// Small standalone page shown after an unsubscribe link is opened.
pub fn unsubscribe_page(ok: bool, message: &str) -> String {
    let title = if ok { "You are unsubscribed" } else { "That link did not work" };
    format!(
        r##"<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{title} · Keystone</title><style>body{{margin:0;font-family:{FONT};background:#f3f0e8;color:#1d2a24;display:grid;place-items:center;min-height:100vh;padding:24px;box-sizing:border-box}}main{{max-width:460px;background:#fff;border:1px solid #e4dfd2;border-radius:18px;padding:34px 30px;text-align:center}}h1{{font-family:Georgia,'Times New Roman',serif;color:#173f32;font-size:26px;margin:0 0 12px}}p{{font-size:15px;line-height:1.6;color:#33423a;margin:0 0 18px}}a{{display:inline-block;background:#1f5c48;color:#fff;text-decoration:none;font-weight:700;padding:11px 22px;border-radius:999px}}</style></head><body><main><h1>{title}</h1><p>{message}</p><a href="/app/">Open Keystone</a></main></body></html>"##,
        FONT = FONT,
        title = title,
        message = esc(message)
    )
}

// ----------------------------- release notes -----------------------------

/// Turn a GitHub release body (markdown) into a short list of things students understand.
/// Technical lines (build chores, merge commits, co-author tags, commit hashes) are dropped.
pub fn clean_release_items(body: &str, fallback: &[String]) -> Vec<String> {
    let mut items: Vec<String> = Vec::new();
    for raw in body.lines() {
        let line = raw.trim();
        if line.is_empty() || line.starts_with('#') || line.starts_with("```") || line.starts_with('>') {
            continue;
        }
        // Only bullet points and numbered lines read well as a feature list.
        let text = strip_bullet(line);
        if text.is_empty() {
            continue;
        }
        if is_technical(&text) || text.chars().count() < 8 {
            continue;
        }
        let clean = clean_markdown(&text);
        if clean.is_empty() || items.iter().any(|i| i.eq_ignore_ascii_case(&clean)) {
            continue;
        }
        let clipped: String = if clean.chars().count() > 170 { format!("{}…", clean.chars().take(167).collect::<String>()) } else { clean };
        items.push(clipped);
        if items.len() >= 8 {
            break;
        }
    }
    if items.is_empty() {
        let mut out: Vec<String> = fallback.iter().filter(|s| !s.trim().is_empty()).cloned().collect();
        if out.is_empty() {
            out.push("Small improvements and fixes to make Keystone smoother.".to_string());
        }
        out.truncate(6);
        return out;
    }
    items
}

fn strip_bullet(line: &str) -> String {
    let trimmed = line.trim_start();
    for mark in ["- ", "* ", "• ", "+ "] {
        if let Some(rest) = trimmed.strip_prefix(mark) {
            let rest = rest.trim();
            // Markdown task lists: "- [x] done" -> "done"
            if let Some(after) = rest.strip_prefix("[x] ").or_else(|| rest.strip_prefix("[X] ")).or_else(|| rest.strip_prefix("[ ] ")) {
                return after.trim().to_string();
            }
            return rest.to_string();
        }
    }
    // "1. item" or "1) item"
    let digits: String = trimmed.chars().take_while(|c| c.is_ascii_digit()).collect();
    if !digits.is_empty() {
        let rest = &trimmed[digits.len()..];
        for sep in [". ", ") ", " - "] {
            if let Some(after) = rest.strip_prefix(sep) {
                return after.trim().to_string();
            }
        }
    }
    String::new()
}

fn is_technical(text: &str) -> bool {
    let lower = text.to_lowercase();
    let banned = [
        "co-authored-by", "generated with", "signed-off-by", "bump version", "version bump", "changelog",
        "merge branch", "merge pull request", "workflow", ".yml", ".yaml", "cargo ", "npm ", "pnpm", "lockfile",
        "dependencies", "dependency", "refactor", "ci:", "build:", "chore:", "test:", "tests:", "unit test",
        "readme", "github actions", "pull request", "commit", "git ", "lint", "formatting", "typecheck",
        "sdk", "api key", "admin panel", "server admin", "webhook", "migration", "sqlite", "schema", "backend",
    ];
    if banned.iter().any(|b| lower.contains(b)) {
        return true;
    }
    // A standalone hex hash (like "9f3ab21") is a commit reference, not a feature.
    if text.split_whitespace().any(|w| {
        let clean = w.trim_matches(|c: char| !c.is_ascii_alphanumeric());
        clean.len() >= 7 && clean.len() <= 40 && clean.chars().all(|c| c.is_ascii_hexdigit()) && clean.chars().any(|c| c.is_ascii_digit()) && clean.chars().any(|c| c.is_ascii_alphabetic())
    }) {
        return true;
    }
    false
}

/// Strip markdown marks: bold, italics, inline code, links (keep the label), HTML tags.
pub fn clean_markdown(text: &str) -> String {
    let mut out = String::new();
    let mut chars = text.chars().peekable();
    while let Some(c) = chars.next() {
        match c {
            '*' | '_' | '`' => {}
            '[' => {
                // [label](url) -> label
                let mut label = String::new();
                while let Some(&n) = chars.peek() {
                    if n == ']' {
                        break;
                    }
                    label.push(n);
                    chars.next();
                }
                if chars.peek() == Some(&']') {
                    chars.next();
                    if chars.peek() == Some(&'(') {
                        chars.next();
                        for n in chars.by_ref() {
                            if n == ')' {
                                break;
                            }
                        }
                    }
                    out.push_str(&label);
                } else {
                    out.push('[');
                    out.push_str(&label);
                }
            }
            '<' => {
                for n in chars.by_ref() {
                    if n == '>' {
                        break;
                    }
                }
            }
            _ => out.push(c),
        }
    }
    out.split_whitespace().collect::<Vec<_>>().join(" ").trim().to_string()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn release_notes_keep_features_and_drop_internal_lines() {
        let body = "## What's new\n- **Email reminders**: a daily nudge at the time you choose\n- Fixed the timetable drag on tablets\n- chore: bump version to 0.1.48\n- Merge branch 'main'\n- abc1234 refactor server\n\nCo-Authored-By: Someone <a@b.c>\n1. New dark theme colours";
        let items = clean_release_items(body, &[]);
        assert_eq!(items[0], "Email reminders: a daily nudge at the time you choose");
        assert_eq!(items[1], "Fixed the timetable drag on tablets");
        assert!(items.iter().any(|i| i == "New dark theme colours"));
        assert!(!items.iter().any(|i| i.to_lowercase().contains("bump") || i.to_lowercase().contains("merge") || i.contains("abc1234") || i.contains("refactor")));
    }

    #[test]
    fn release_notes_fall_back_when_body_has_no_usable_lines() {
        let items = clean_release_items("just some text without bullets\n- chore: update deps", &[]);
        assert_eq!(items.len(), 1);
        assert!(items[0].contains("improvements"));
    }

    fn cfg_with(url: &str) -> EmailConfig {
        EmailConfig { provider: "resend".into(), api_key: "re_test".into(), from_email: "hello@keystone.test".into(), from_name: "Keystone".into(), public_url: url.into() }
    }

    #[test]
    fn ready_needs_a_real_app_address() {
        assert!(cfg_with("https://app.keystone.test").ready());
        assert!(cfg_with("https://app.keystone.test/").ready());
        // Without an app address (or with a localhost one) links in emails would not work.
        assert!(!cfg_with("").ready());
        assert!(!cfg_with("http://localhost:3000").ready());
        assert!(!cfg_with("http://127.0.0.1:3000").ready());
        let mut no_key = cfg_with("https://app.keystone.test");
        no_key.api_key = "".into();
        assert!(!no_key.ready());
    }

    #[test]
    fn unsubscribe_signature_checks_out() {
        let sig = sign("secret", "unsub:user-1:updates");
        let other = sign("secret", "unsub:user-2:updates");
        assert_ne!(sig, other);
        assert_eq!(sig.len(), 64);
    }

    #[test]
    fn provider_error_reads_resend_and_brevo_shapes() {
        assert_eq!(provider_error(r#"{"message":"The from address is not verified"}"#), "The from address is not verified");
        assert_eq!(provider_error(r#"{"error":{"message":"Unauthorized"}}"#), "Unauthorized");
        assert_eq!(provider_error("raw text"), "raw text");
    }

    #[test]
    fn markdown_cleaner_keeps_link_labels() {
        assert_eq!(clean_markdown("See [the guide](https://example.com) **now**"), "See the guide now");
    }
}
