//! Built-in lite video downloader.
//!
//! One YouTube video in, one MP4 out. The heavy lifting is done by the free
//! `yt-dlp` program on the server:
//!   * `GET  /api/video/status`   — is yt-dlp (and ffmpeg) ready?
//!   * `POST /api/video/setup`    — one-click install of the official yt-dlp binary into `<data_dir>/bin`
//!   * `POST /api/video/download` — download one video and stream it back as an MP4 attachment
//!
//! yt-dlp is looked up in `KEYSTONE_YTDLP`, `<data_dir>/bin`, the current folder and `PATH`.
//! ffmpeg is optional: with it the downloader merges the best video + audio up to 720p;
//! without it, it picks the best ready-made MP4 (usually 360p with sound).

use crate::AppState;
use axum::body::Body;
use axum::extract::State;
use axum::http::header::{CACHE_CONTROL, CONTENT_DISPOSITION, CONTENT_LENGTH, CONTENT_TYPE};
use axum::http::{HeaderValue, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::Json;
use serde::Deserialize;
use serde_json::json;
use std::path::{Path, PathBuf};
use std::process::Stdio;
use std::time::{Duration, SystemTime};
use tokio::process::Command;
use tokio::sync::Semaphore;

/// At most two videos download at the same time, so a small server stays responsive.
static DOWNLOAD_SLOTS: Semaphore = Semaphore::const_new(2);

const META_TIMEOUT: Duration = Duration::from_secs(25);
const DOWNLOAD_TIMEOUT: Duration = Duration::from_secs(240);
const SETUP_TIMEOUT: Duration = Duration::from_secs(120);
const MAX_URL_LEN: usize = 500;

#[derive(Debug, Deserialize)]
pub struct DownloadRequest {
    pub url: String,
    #[serde(default)]
    pub quality: Option<String>,
}

fn json_error(status: StatusCode, code: &str, message: impl Into<String>) -> Response {
    (status, Json(json!({ "error": code, "message": message.into() }))).into_response()
}

fn exe_name(base: &str) -> String {
    if cfg!(target_os = "windows") {
        format!("{base}.exe")
    } else {
        base.to_string()
    }
}

fn bin_dir(state: &AppState) -> PathBuf {
    state.data_dir.join("bin")
}

/// Find the yt-dlp program: env override, app-data bin folder, current folder, then PATH.
fn find_ytdlp(state: &AppState) -> Option<PathBuf> {
    if let Ok(custom) = std::env::var("KEYSTONE_YTDLP") {
        let path = PathBuf::from(custom.trim());
        if path.is_file() {
            return Some(path);
        }
    }
    let name = exe_name("yt-dlp");
    let local = bin_dir(state).join(&name);
    if local.is_file() {
        return Some(local);
    }
    if let Ok(cwd) = std::env::current_dir() {
        let beside = cwd.join(&name);
        if beside.is_file() {
            return Some(beside);
        }
    }
    let path_var = std::env::var_os("PATH")?;
    for dir in std::env::split_paths(&path_var) {
        let candidate = dir.join(&name);
        if candidate.is_file() {
            return Some(candidate);
        }
    }
    None
}

fn find_ffmpeg() -> bool {
    if let Ok(custom) = std::env::var("KEYSTONE_FFMPEG") {
        if PathBuf::from(custom.trim()).is_file() {
            return true;
        }
    }
    let name = exe_name("ffmpeg");
    let Some(path_var) = std::env::var_os("PATH") else { return false };
    std::env::split_paths(&path_var).any(|dir| dir.join(&name).is_file())
}

fn setup_supported() -> bool {
    cfg!(any(target_os = "linux", target_os = "windows", target_os = "macos"))
}

fn setup_download_url() -> Option<&'static str> {
    if cfg!(target_os = "windows") {
        return Some("https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp.exe");
    }
    if cfg!(target_os = "macos") {
        return Some("https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp_macos");
    }
    if cfg!(target_os = "linux") {
        if cfg!(target_arch = "aarch64") {
            return Some("https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp_linux_aarch64");
        }
        if cfg!(target_arch = "arm") {
            return Some("https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp_linux_armv7l");
        }
        return Some("https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp_linux");
    }
    None
}

/// Optional path to a Netscape-format YouTube cookies file (`KEYSTONE_YTDLP_COOKIES`).
/// Needed only when YouTube asks the server to prove it is not a bot (common on cloud/VPN IPs).
fn cookie_args() -> Vec<String> {
    match std::env::var("KEYSTONE_YTDLP_COOKIES") {
        Ok(value) => {
            let path = PathBuf::from(value.trim());
            if path.is_file() {
                vec!["--cookies".to_string(), path.to_string_lossy().to_string()]
            } else {
                Vec::new()
            }
        }
        Err(_) => Vec::new(),
    }
}

async fn tool_version(path: &Path) -> String {
    let run = Command::new(path).arg("--version").stdout(Stdio::piped()).stderr(Stdio::null()).kill_on_drop(true).output();
    match tokio::time::timeout(Duration::from_secs(6), run).await {
        Ok(Ok(out)) if out.status.success() => String::from_utf8_lossy(&out.stdout).lines().next().unwrap_or("").trim().to_string(),
        _ => String::new(),
    }
}

fn platform_label() -> &'static str {
    if cfg!(target_os = "windows") {
        "windows"
    } else if cfg!(target_os = "macos") {
        "macos"
    } else if cfg!(target_os = "linux") {
        "linux"
    } else {
        "other"
    }
}

/// GET /api/video/status — report whether the downloader is ready.
pub async fn video_status(State(state): State<AppState>) -> Response {
    let ytdlp = find_ytdlp(&state);
    let ffmpeg = find_ffmpeg();
    let (path, version) = match &ytdlp {
        Some(p) => (p.to_string_lossy().to_string(), tool_version(p).await),
        None => (String::new(), String::new()),
    };
    let available = ytdlp.is_some() && !version.is_empty();
    let message = if available {
        let mut message = if ffmpeg {
            "yt-dlp and ffmpeg are ready. Videos download as MP4 up to 720p with sound.".to_string()
        } else {
            "yt-dlp is ready. ffmpeg was not found, so videos download in the best ready-made MP4 (usually 360p with sound).".to_string()
        };
        if !cookie_args().is_empty() {
            message.push_str(" A YouTube cookies file is in use.");
        }
        message
    } else if setup_supported() {
        "yt-dlp is not installed yet. Use “Set up downloader” to install the official program into the Keystone data folder.".to_string()
    } else {
        "Install yt-dlp on the server (set KEYSTONE_YTDLP to its path) to turn on video downloads.".to_string()
    };
    Json(json!({
        "available": available,
        "path": path,
        "version": version,
        "ffmpeg": ffmpeg,
        "can_setup": setup_supported(),
        "platform": platform_label(),
        "message": message,
    }))
    .into_response()
}

/// POST /api/video/setup — download the official yt-dlp program into `<data_dir>/bin`.
pub async fn video_setup(State(state): State<AppState>) -> Response {
    let ffmpeg = find_ffmpeg();
    if let Some(existing) = find_ytdlp(&state) {
        let version = tool_version(&existing).await;
        if !version.is_empty() {
            return Json(json!({
                "ok": true,
                "available": true,
                "path": existing.to_string_lossy(),
                "version": version,
                "ffmpeg": ffmpeg,
                "message": "The downloader is already ready.",
            }))
            .into_response();
        }
    }
    let Some(url) = setup_download_url() else {
        return json_error(StatusCode::BAD_REQUEST, "unsupported", "Automatic setup is not available on this platform. Install yt-dlp and set KEYSTONE_YTDLP.");
    };
    let dir = bin_dir(&state);
    if let Err(e) = std::fs::create_dir_all(&dir) {
        return json_error(StatusCode::INTERNAL_SERVER_ERROR, "setup_failed", format!("Could not create the tools folder: {e}"));
    }
    let target = dir.join(exe_name("yt-dlp"));
    let client = reqwest::Client::builder()
        .timeout(SETUP_TIMEOUT)
        .user_agent(format!("Keystone/{}", keystone_core::VERSION))
        .build()
        .unwrap_or_else(|_| reqwest::Client::new());
    let response = match client.get(url).send().await {
        Ok(r) => r,
        Err(e) => {
            return json_error(StatusCode::BAD_GATEWAY, "setup_failed", format!("Could not reach GitHub to download yt-dlp: {e}"));
        }
    };
    if !response.status().is_success() {
        return json_error(StatusCode::BAD_GATEWAY, "setup_failed", format!("GitHub answered with {}. Try again in a minute.", response.status()));
    }
    let bytes = match response.bytes().await {
        Ok(b) => b,
        Err(e) => {
            return json_error(StatusCode::BAD_GATEWAY, "setup_failed", format!("The yt-dlp download did not finish: {e}"));
        }
    };
    if bytes.len() < 500_000 {
        return json_error(StatusCode::BAD_GATEWAY, "setup_failed", "The yt-dlp download looked incomplete. Try again in a minute.");
    }
    if let Err(e) = tokio::fs::write(&target, &bytes).await {
        return json_error(StatusCode::INTERNAL_SERVER_ERROR, "setup_failed", format!("Could not save yt-dlp: {e}"));
    }
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        let _ = std::fs::set_permissions(&target, std::fs::Permissions::from_mode(0o755));
    }
    let version = tool_version(&target).await;
    if version.is_empty() {
        let _ = std::fs::remove_file(&target);
        return json_error(StatusCode::INTERNAL_SERVER_ERROR, "setup_failed", "yt-dlp was downloaded but would not run on this server. Install yt-dlp manually and set KEYSTONE_YTDLP.");
    }
    let message = if ffmpeg {
        "Downloader ready. Videos download as MP4 up to 720p with sound.".to_string()
    } else {
        "Downloader ready. ffmpeg was not found, so videos download in the best ready-made MP4 (usually 360p with sound).".to_string()
    };
    Json(json!({
        "ok": true,
        "available": true,
        "path": target.to_string_lossy(),
        "version": version,
        "ffmpeg": ffmpeg,
        "message": message,
    }))
    .into_response()
}

/// Check a pasted link and return a clean YouTube watch URL plus the video id.
/// Only YouTube video links are accepted: no playlists, no channels, no other sites.
fn clean_youtube_url(raw: &str) -> Result<(String, String), (&'static str, &'static str)> {
    let url = raw.trim();
    if url.is_empty() {
        return Err(("invalid_url", "Paste a YouTube video link first."));
    }
    if url.len() > MAX_URL_LEN {
        return Err(("invalid_url", "That link is too long. Paste a normal YouTube video link."));
    }
    let lower = url.to_ascii_lowercase();
    let rest = lower
        .strip_prefix("https://")
        .or_else(|| lower.strip_prefix("http://"))
        .ok_or(("invalid_url", "That is not a web link. Paste a link like https://www.youtube.com/watch?v=…"))?;
    // Keep the original case for path ids; work on the part after the scheme.
    let original_rest = &url[url.len() - rest.len()..];
    let host_end = rest.find(['/', '?', '#']).unwrap_or(rest.len());
    let host = rest[..host_end].trim_start_matches("www.").trim_start_matches("m.").trim_start_matches("music.");
    let is_youtube = matches!(host, "youtube.com" | "youtu.be" | "youtube-nocookie.com");
    if !is_youtube {
        return Err(("invalid_url", "Only YouTube video links are supported. Paste a link like https://www.youtube.com/watch?v=…"));
    }
    let after_host = &original_rest[host_end..];
    let after_host = after_host.trim_start_matches('/');
    if host == "youtu.be" {
        let id_part = after_host.split(['?', '/', '#']).next().unwrap_or("");
        if is_video_id(id_part) {
            return Ok((format!("https://www.youtube.com/watch?v={id_part}"), id_part.to_string()));
        }
        return Err(("invalid_url", "That YouTube link has no video id in it. Copy the link from the video page."));
    }
    let (path, query) = match after_host.split_once('?') {
        Some((p, q)) => (p, q),
        None => (after_host, ""),
    };
    let query = query.split('#').next().unwrap_or("");
    if path.starts_with("playlist") {
        return Err(("playlist", "That is a playlist link. Open the playlist on YouTube and paste the link of the one video you want."));
    }
    let mut video_id = String::new();
    if path.starts_with("shorts/") || path.starts_with("live/") || path.starts_with("embed/") || path.starts_with("v/") {
        let id_part = path.split('/').nth(1).unwrap_or("");
        if is_video_id(id_part) {
            video_id = id_part.to_string();
        }
    }
    if video_id.is_empty() {
        for pair in query.split('&') {
            let (key, value) = pair.split_once('=').unwrap_or((pair, ""));
            if key == "v" && is_video_id(value) {
                video_id = value.to_string();
                break;
            }
        }
    }
    if video_id.is_empty() {
        if query.split('&').any(|p| p.starts_with("list=")) {
            return Err(("playlist", "That is a playlist link. Open the playlist on YouTube and paste the link of the one video you want."));
        }
        return Err(("invalid_url", "That YouTube link has no video id in it. Paste a link like https://www.youtube.com/watch?v=…"));
    }
    Ok((format!("https://www.youtube.com/watch?v={video_id}"), video_id))
}

fn is_video_id(text: &str) -> bool {
    text.len() == 11 && text.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'-' || b == b'_')
}

/// Pick the yt-dlp format string for the requested quality. With ffmpeg we can merge
/// separate video + audio streams; without it we must take one ready-made MP4.
fn format_selector(quality: Option<&str>, has_ffmpeg: bool) -> String {
    let height = match quality.unwrap_or("720") {
        "360" => 360,
        "480" => 480,
        "720" => 720,
        "1080" => 1080,
        _ => 720,
    };
    if has_ffmpeg {
        format!("bv*[ext=mp4][height<={height}]+ba[ext=m4a]/bv*[height<={height}]+ba/b[ext=mp4][height<={height}]/b[ext=mp4]/b")
    } else {
        format!("b[ext=mp4][height<={height}]/b[ext=mp4]/b")
    }
}

/// Make a safe ASCII download file name from a video title.
fn safe_filename(title: &str) -> String {
    let mut out = String::new();
    let mut last_space = false;
    for ch in title.chars() {
        let keep = ch.is_ascii_alphanumeric() || matches!(ch, '-' | '_' | '(' | ')' | ',' | '\'' | '+' | '&');
        if keep {
            out.push(ch);
            last_space = false;
        } else if !last_space {
            out.push(' ');
            last_space = true;
        }
    }
    let trimmed = out.trim().trim_matches(|c: char| c == '.' || c == ' ').to_string();
    let mut name: String = trimmed.chars().take(80).collect();
    if name.is_empty() {
        name = "Keystone-video".to_string();
    }
    format!("{name}.mp4")
}

async fn fetch_title(ytdlp: &Path, url: &str) -> String {
    let mut cmd = Command::new(ytdlp);
    cmd.args(["--no-playlist", "--skip-download", "--no-warnings", "--print", "%(title)s"]);
    for arg in cookie_args() {
        cmd.arg(arg);
    }
    let run = cmd.arg(url).stdout(Stdio::piped()).stderr(Stdio::null()).stdin(Stdio::null()).kill_on_drop(true).output();
    match tokio::time::timeout(META_TIMEOUT, run).await {
        Ok(Ok(out)) if out.status.success() => String::from_utf8_lossy(&out.stdout).lines().next().unwrap_or("").trim().to_string(),
        _ => String::new(),
    }
}

fn classify_failure(stderr: &str) -> (&'static str, &'static str) {
    let lower = stderr.to_ascii_lowercase();
    if lower.contains("not a bot") || lower.contains("confirm you") {
        ("bot_check", "YouTube asked this server to confirm it is not a robot. This happens on cloud or VPN servers. Try again later, or run Keystone on a home network. If it keeps happening, save a YouTube cookies.txt file on the server and set KEYSTONE_YTDLP_COOKIES to its path.")
    } else if lower.contains("private video") || lower.contains("sign in") || lower.contains("members-only") {
        ("unavailable", "YouTube did not allow this video to be downloaded (it may be private, age-restricted or members-only). Try another video.")
    } else if lower.contains("video unavailable") || lower.contains("not available") || lower.contains("removed") || lower.contains("copyright") {
        ("unavailable", "This video is not available to download from YouTube (it may be removed, blocked or region-locked). Try another video.")
    } else if lower.contains("is not a valid url") || lower.contains("unsupported url") {
        ("invalid_url", "yt-dlp did not recognise that link as a YouTube video.")
    } else if lower.contains("live event") || lower.contains("premieres in") {
        ("unavailable", "This video has not premiered yet or is a live stream. Try again after it has finished.")
    } else {
        ("download_failed", "YouTube did not send the video. Try again in a moment or choose another video.")
    }
}

fn cleanup_old_cache(cache: &Path) {
    let Ok(entries) = std::fs::read_dir(cache) else { return };
    let cutoff = SystemTime::now() - Duration::from_secs(2 * 60 * 60);
    for entry in entries.flatten() {
        let path = entry.path();
        if !path.is_dir() {
            continue;
        }
        let modified = entry.metadata().and_then(|m| m.modified()).unwrap_or(SystemTime::UNIX_EPOCH);
        if modified < cutoff {
            let _ = std::fs::remove_dir_all(&path);
        }
    }
}

/// Find the finished download in the working folder. With ffmpeg, yt-dlp keeps
/// intermediate video-only/audio-only files next to the merged `video.mp4`, so the
/// merged file must win: prefer `video.mp4` (or the largest MP4), never a stream file.
fn find_downloaded_file(dir: &Path) -> Option<PathBuf> {
    let exact = dir.join("video.mp4");
    if exact.is_file() {
        return Some(exact);
    }
    let entries = std::fs::read_dir(dir).ok()?;
    let mut best_mp4: Option<(u64, PathBuf)> = None;
    let mut best_any: Option<(u64, PathBuf)> = None;
    for entry in entries.flatten() {
        let path = entry.path();
        if !path.is_file() {
            continue;
        }
        let Some(file_name) = path.file_name() else { continue };
        let name = file_name.to_string_lossy().to_lowercase();
        if !name.starts_with("video.") {
            continue;
        }
        let size = entry.metadata().map(|m| m.len()).unwrap_or(0);
        if name.ends_with(".mp4") && best_mp4.as_ref().map(|(s, _)| size > *s).unwrap_or(true) {
            best_mp4 = Some((size, path.clone()));
        }
        if best_any.as_ref().map(|(s, _)| size > *s).unwrap_or(true) {
            best_any = Some((size, path));
        }
    }
    best_mp4.or(best_any).map(|(_, p)| p)
}

/// POST /api/video/download — download one video and stream it back as an MP4 file.
pub async fn video_download(State(state): State<AppState>, Json(req): Json<DownloadRequest>) -> Response {
    let (url, _video_id) = match clean_youtube_url(&req.url) {
        Ok(clean) => clean,
        Err((code, message)) => {
            let status = if code == "playlist" { StatusCode::UNPROCESSABLE_ENTITY } else { StatusCode::BAD_REQUEST };
            return json_error(status, code, message);
        }
    };
    let Some(ytdlp) = find_ytdlp(&state) else {
        return json_error(StatusCode::SERVICE_UNAVAILABLE, "missing_ytdlp", "The downloader is not set up yet. Open Videos and press “Set up downloader”.");
    };
    let ffmpeg = find_ffmpeg();
    let Ok(_permit) = DOWNLOAD_SLOTS.try_acquire() else {
        return json_error(StatusCode::TOO_MANY_REQUESTS, "busy", "The downloader is already saving two videos. Wait for one to finish, then try again.");
    };
    let cache = state.data_dir.join("video-cache");
    if let Err(e) = std::fs::create_dir_all(&cache) {
        return json_error(StatusCode::INTERNAL_SERVER_ERROR, "download_failed", format!("Could not create the video cache folder: {e}"));
    }
    cleanup_old_cache(&cache);
    let work = cache.join(format!("yt-{}", uuid::Uuid::new_v4()));
    if let Err(e) = std::fs::create_dir_all(&work) {
        return json_error(StatusCode::INTERNAL_SERVER_ERROR, "download_failed", format!("Could not create a download folder: {e}"));
    }

    let title = fetch_title(&ytdlp, &url).await;
    let template = work.join("video.%(ext)s");
    let format = format_selector(req.quality.as_deref(), ffmpeg);
    let mut args: Vec<String> = vec![
        "--no-playlist".into(),
        "--no-warnings".into(),
        "--no-progress".into(),
        "--no-color".into(),
        "--no-part".into(),
        "--socket-timeout".into(),
        "20".into(),
        "--retries".into(),
        "3".into(),
        "--max-filesize".into(),
        "400M".into(),
        "-f".into(),
        format,
        "-o".into(),
        template.to_string_lossy().to_string(),
    ];
    if ffmpeg {
        args.push("--merge-output-format".into());
        args.push("mp4".into());
    }
    for arg in cookie_args() {
        args.push(arg);
    }
    args.push(url.clone());

    let run = Command::new(&ytdlp)
        .args(&args)
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .kill_on_drop(true)
        .output();
    let output = match tokio::time::timeout(DOWNLOAD_TIMEOUT, run).await {
        Ok(Ok(out)) => out,
        Ok(Err(e)) => {
            let _ = std::fs::remove_dir_all(&work);
            return json_error(StatusCode::INTERNAL_SERVER_ERROR, "download_failed", format!("yt-dlp could not start: {e}"));
        }
        Err(_) => {
            let _ = std::fs::remove_dir_all(&work);
            return json_error(StatusCode::GATEWAY_TIMEOUT, "timeout", "The video took too long to download (over 4 minutes). Try a shorter video or check the server's internet connection.");
        }
    };
    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr).to_string();
        let _ = std::fs::remove_dir_all(&work);
        let (code, message) = classify_failure(&stderr);
        // Log a short reason on the server console for the admin (no URLs or cookies).
        if let Some(line) = stderr.lines().rev().find(|l| !l.trim().is_empty()) {
            tracing::warn!("Video download failed ({code}): {}", line.chars().take(200).collect::<String>());
        }
        let status = if code == "unavailable" || code == "bot_check" { StatusCode::UNPROCESSABLE_ENTITY } else { StatusCode::BAD_GATEWAY };
        return json_error(status, code, message);
    }
    let Some(path) = find_downloaded_file(&work) else {
        let _ = std::fs::remove_dir_all(&work);
        return json_error(StatusCode::BAD_GATEWAY, "download_failed", "The video downloaded but no MP4 file was found. Check that ffmpeg is installed on the server.");
    };
    let is_mp4 = path.extension().map(|e| e.eq_ignore_ascii_case("mp4")).unwrap_or(false);
    if !is_mp4 {
        let _ = std::fs::remove_dir_all(&work);
        return json_error(StatusCode::BAD_GATEWAY, "download_failed", "YouTube only offered this video in a non-MP4 format. Install ffmpeg on the server so Keystone can convert it to MP4, then try again.");
    }
    let bytes = match tokio::fs::read(&path).await {
        Ok(b) => b,
        Err(e) => {
            let _ = std::fs::remove_dir_all(&work);
            return json_error(StatusCode::INTERNAL_SERVER_ERROR, "download_failed", format!("Could not read the downloaded video: {e}"));
        }
    };
    let _ = std::fs::remove_dir_all(&work);
    if bytes.is_empty() {
        return json_error(StatusCode::BAD_GATEWAY, "download_failed", "The downloaded video was empty. Try again.");
    }
    let filename = safe_filename(&title);
    let len = bytes.len();
    let mut response = Response::builder()
        .status(StatusCode::OK)
        .header(CONTENT_TYPE, "video/mp4")
        .header(CONTENT_DISPOSITION, format!("attachment; filename=\"{filename}\""))
        .header(CACHE_CONTROL, "no-store")
        .body(Body::from(bytes))
        .unwrap_or_else(|_| json_error(StatusCode::INTERNAL_SERVER_ERROR, "download_failed", "Could not send the video."));
    if let Ok(value) = HeaderValue::from_str(&len.to_string()) {
        response.headers_mut().insert(CONTENT_LENGTH, value);
    }
    if !title.trim().is_empty() {
        // Header values must be visible ASCII; titles with other characters simply omit this helper header.
        if let Ok(value) = HeaderValue::from_str(&title.chars().take(180).collect::<String>()) {
            response.headers_mut().insert("x-keystone-video-title", value);
        }
    }
    response
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn accepts_watch_short_and_share_links() {
        let (url, id) = clean_youtube_url("https://www.youtube.com/watch?v=dQw4w9WgXcQ").unwrap();
        assert_eq!(id, "dQw4w9WgXcQ");
        assert_eq!(url, "https://www.youtube.com/watch?v=dQw4w9WgXcQ");
        let (url, id) = clean_youtube_url("https://youtu.be/dQw4w9WgXcQ?t=42").unwrap();
        assert_eq!(id, "dQw4w9WgXcQ");
        assert_eq!(url, "https://www.youtube.com/watch?v=dQw4w9WgXcQ");
        let (_, id) = clean_youtube_url("https://m.youtube.com/shorts/dQw4w9WgXcQ").unwrap();
        assert_eq!(id, "dQw4w9WgXcQ");
        let (_, id) = clean_youtube_url("https://www.youtube.com/watch?list=PL123&v=dQw4w9WgXcQ").unwrap();
        assert_eq!(id, "dQw4w9WgXcQ");
    }

    #[test]
    fn rejects_other_sites_and_playlists() {
        assert_eq!(clean_youtube_url("https://vimeo.com/123456").unwrap_err().0, "invalid_url");
        assert_eq!(clean_youtube_url("https://www.youtube.com/playlist?list=PL123").unwrap_err().0, "playlist");
        assert_eq!(clean_youtube_url("https://www.youtube.com/@SomeChannel").unwrap_err().0, "invalid_url");
        assert_eq!(clean_youtube_url("not a link").unwrap_err().0, "invalid_url");
        assert_eq!(clean_youtube_url("").unwrap_err().0, "invalid_url");
        assert_eq!(clean_youtube_url("https://www.youtube.com/watch?v=short").unwrap_err().0, "invalid_url");
    }

    #[test]
    fn format_selector_changes_with_quality_and_ffmpeg() {
        assert!(format_selector(Some("360"), true).contains("height<=360"));
        assert!(format_selector(None, true).contains("height<=720"));
        assert!(format_selector(Some("720"), true).contains("merge") == false);
        assert!(format_selector(Some("720"), true).starts_with("bv*"));
        let no_ffmpeg = format_selector(Some("720"), false);
        assert!(no_ffmpeg.starts_with("b[ext=mp4]"));
        assert!(!no_ffmpeg.starts_with("bv*"));
    }

    #[test]
    fn filename_is_safe() {
        assert_eq!(safe_filename("Weimar & Nazi Germany: 1919–1939!"), "Weimar & Nazi Germany 1919 1939.mp4");
        assert_eq!(safe_filename("   "), "Keystone-video.mp4");
        assert!(!safe_filename("a/b\\c:d*e?f").contains('/'));
    }

    #[test]
    fn prefers_merged_mp4_over_intermediate_streams() {
        let dir = tempfile::tempdir().unwrap();
        std::fs::write(dir.path().join("video.f137.mp4"), b"small video-only stream").unwrap();
        std::fs::write(dir.path().join("video.f140.m4a"), b"audio-only stream").unwrap();
        std::fs::write(dir.path().join("video.mp4"), b"merged video with sound").unwrap();
        let found = find_downloaded_file(dir.path()).unwrap();
        assert_eq!(found.file_name().unwrap().to_string_lossy(), "video.mp4");
        // Without the exact merged name, the largest MP4 wins over smaller stream files.
        std::fs::remove_file(dir.path().join("video.mp4")).unwrap();
        std::fs::write(dir.path().join("video.f137.mp4"), b"a much larger intermediate video stream").unwrap();
        let found = find_downloaded_file(dir.path()).unwrap();
        assert_eq!(found.file_name().unwrap().to_string_lossy(), "video.f137.mp4");
        assert!(find_downloaded_file(&dir.path().join("missing")).is_none());
    }

    #[test]
    fn failure_messages_are_classified() {
        assert_eq!(classify_failure("ERROR: Private video. Sign in if you've been granted access").0, "unavailable");
        assert_eq!(classify_failure("ERROR: Video unavailable").0, "unavailable");
        assert_eq!(classify_failure("ERROR: [youtube] x: Sign in to confirm you’re not a bot.").0, "bot_check");
        assert_eq!(classify_failure("ERROR: something strange").0, "download_failed");
    }
}
