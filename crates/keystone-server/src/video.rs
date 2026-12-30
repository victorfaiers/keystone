//! Built-in lite video downloader and offline video library.
//!
//! One YouTube video in, one MP4 in the Keystone video library. The heavy
//! lifting is done by the free `yt-dlp` and `ffmpeg` programs on the server:
//!   * `GET  /api/video/status`          — are yt-dlp and ffmpeg ready?
//!   * `POST /api/video/setup`           — one-click install of the official yt-dlp binary into `<data_dir>/bin`
//!   * `POST /api/video/download`        — download one video (+ English captions) into `<data_dir>/videos/<id>/`
//!   * `POST /api/video/download/job`    — start the same download as a background job (returns a job id at once)
//!   * `GET  /api/video/job/{id}`        — poll a background download job (status, message, result)
//!   * `GET  /api/video/file/{id}`       — stream the saved MP4 (supports Range requests)
//!   * `GET  /api/video/captions/{id}`   — the saved WebVTT captions
//!
//! The app then saves the MP4 and captions on the device so the video plays
//! offline inside Keystone.
//!
//! yt-dlp is looked up in `KEYSTONE_YTDLP`, `<data_dir>/bin`, the current folder and `PATH`.
//! ffmpeg is looked up in `KEYSTONE_FFMPEG`, `<data_dir>/bin`, the folder next to yt-dlp,
//! the current folder, common install folders and `PATH`. With ffmpeg the downloader merges
//! the best MP4 video + audio up to 720p; without it, it takes the best ready-made MP4
//! (usually 360p with sound).

use crate::AppState;
use axum::body::{Body, Bytes};
use axum::extract::{Path as AxumPath, State};
use axum::http::header::{
    ACCEPT_RANGES, CACHE_CONTROL, CONTENT_DISPOSITION, CONTENT_LENGTH, CONTENT_RANGE, CONTENT_TYPE, RANGE,
};
use axum::http::{HeaderMap, HeaderValue, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::Json;
use futures_util::stream::unfold;
use serde::Deserialize;
use serde_json::json;
use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::process::Stdio;
use std::sync::{Arc, LazyLock, Mutex as StdMutex};
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};
use tokio::io::{AsyncReadExt, AsyncSeekExt};
use tokio::process::Command;
use tokio::sync::Semaphore;

/// At most two videos download at the same time, so a small server stays responsive.
static DOWNLOAD_SLOTS: LazyLock<Arc<Semaphore>> = LazyLock::new(|| Arc::new(Semaphore::new(2)));

const META_TIMEOUT: Duration = Duration::from_secs(25);
const DOWNLOAD_TIMEOUT: Duration = Duration::from_secs(480);
/// Finished background jobs stay readable for an hour, then are cleaned up.
const JOB_RETENTION: Duration = Duration::from_secs(60 * 60);
const SETUP_TIMEOUT: Duration = Duration::from_secs(120);
const MAX_URL_LEN: usize = 500;
/// Largest video Keystone will save (500 MB).
const MAX_VIDEO_BYTES: u64 = 500 * 1024 * 1024;

#[derive(Debug, Deserialize)]
pub struct DownloadRequest {
    pub url: String,
    #[serde(default)]
    pub quality: Option<String>,
}

/// One background download started by `POST /api/video/download/job`.
#[derive(Debug, Clone)]
struct VideoJob {
    status: &'static str,
    message: String,
    code: String,
    result: Option<serde_json::Value>,
    created_at: Instant,
    finished_at: Option<Instant>,
}

static VIDEO_JOBS: LazyLock<StdMutex<HashMap<String, VideoJob>>> = LazyLock::new(|| StdMutex::new(HashMap::new()));

/// Remove jobs that finished more than an hour ago (and abandoned running jobs older than 3 hours).
fn cleanup_jobs(now: Instant) {
    if let Ok(mut jobs) = VIDEO_JOBS.lock() {
        jobs.retain(|_, job| {
            let reference = job.finished_at.unwrap_or(job.created_at);
            now.duration_since(reference) < JOB_RETENTION || job.finished_at.is_none() && now.duration_since(job.created_at) < Duration::from_secs(3 * 60 * 60)
        });
    }
}

/// Error returned by the shared download routine, with the HTTP status and stable code.
#[derive(Debug)]
struct DownloadError {
    status: StatusCode,
    code: &'static str,
    message: String,
}

impl DownloadError {
    fn new(status: StatusCode, code: &'static str, message: impl Into<String>) -> Self {
        Self { status, code, message: message.into() }
    }

    fn into_response(self) -> Response {
        json_error(self.status, self.code, self.message)
    }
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
        let raw = custom.trim();
        if !raw.is_empty() {
            let path = PathBuf::from(raw);
            if path.is_file() {
                return Some(path);
            }
            let in_dir = path.join(exe_name("yt-dlp"));
            if in_dir.is_file() {
                return Some(in_dir);
            }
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

/// Every place ffmpeg may live, in priority order. A server started as a service often has
/// a short PATH, so we also check the data folder, the yt-dlp folder and common install paths.
fn ffmpeg_candidates(state: &AppState) -> Vec<PathBuf> {
    let name = exe_name("ffmpeg");
    let mut out: Vec<PathBuf> = Vec::new();
    let mut push = |path: PathBuf| {
        if !path.as_os_str().is_empty() && !out.iter().any(|p| p == &path) {
            out.push(path);
        }
    };
    if let Ok(custom) = std::env::var("KEYSTONE_FFMPEG") {
        let raw = custom.trim();
        if !raw.is_empty() {
            let path = PathBuf::from(raw);
            if path.is_dir() {
                push(path.join(&name));
            } else {
                push(path);
            }
        }
    }
    push(bin_dir(state).join(&name));
    if let Some(ytdlp) = find_ytdlp(state) {
        if let Some(dir) = ytdlp.parent() {
            push(dir.join(&name));
        }
    }
    if let Ok(cwd) = std::env::current_dir() {
        push(cwd.join(&name));
        push(cwd.join("bin").join(&name));
    }
    if let Ok(exe) = std::env::current_exe() {
        if let Some(dir) = exe.parent() {
            push(dir.join(&name));
            push(dir.join("bin").join(&name));
        }
    }
    if cfg!(target_os = "windows") {
        push(PathBuf::from("C:\\ffmpeg\\bin\\ffmpeg.exe"));
        push(PathBuf::from("C:\\ProgramData\\chocolatey\\bin\\ffmpeg.exe"));
        push(PathBuf::from("C:\\Program Files\\ffmpeg\\bin\\ffmpeg.exe"));
        if let Ok(local) = std::env::var("LOCALAPPDATA") {
            push(PathBuf::from(&local).join("Microsoft\\WinGet\\Links\\ffmpeg.exe"));
            push(PathBuf::from(&local).join("Microsoft\\WinGet\\Packages").join("ffmpeg.exe"));
        }
        if let Ok(profile) = std::env::var("USERPROFILE") {
            push(PathBuf::from(&profile).join("scoop\\shims\\ffmpeg.exe"));
        }
    } else {
        for dir in ["/usr/bin", "/usr/local/bin", "/bin", "/opt/homebrew/bin", "/opt/local/bin", "/snap/bin", "/data/data/com.termux/files/usr/bin"] {
            push(PathBuf::from(dir).join(&name));
        }
    }
    if let Some(path_var) = std::env::var_os("PATH") {
        for dir in std::env::split_paths(&path_var) {
            push(dir.join(&name));
        }
    }
    out
}

/// Check that the ffmpeg program really runs (not a broken link or a stub file).
async fn ffmpeg_ready(state: &AppState) -> Option<PathBuf> {
    for candidate in ffmpeg_candidates(state) {
        if !candidate.is_file() {
            continue;
        }
        let run = Command::new(&candidate)
            .arg("-version")
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .kill_on_drop(true)
            .status();
        if let Ok(Ok(status)) = tokio::time::timeout(Duration::from_secs(5), run).await {
            if status.success() {
                return Some(candidate);
            }
        }
    }
    None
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
    let ffmpeg = ffmpeg_ready(&state).await;
    let (path, version) = match &ytdlp {
        Some(p) => (p.to_string_lossy().to_string(), tool_version(p).await),
        None => (String::new(), String::new()),
    };
    let available = ytdlp.is_some() && !version.is_empty();
    let message = if available {
        let mut message = if ffmpeg.is_some() {
            "yt-dlp and ffmpeg are ready. Videos download as MP4 up to 720p with sound, with English captions. Some videos may still fail: YouTube blocks some videos or asks the server to prove it is not a robot.".to_string()
        } else {
            "yt-dlp is ready. ffmpeg was not found, so videos download in the best ready-made MP4 (usually 360p with sound). English captions are still saved. Some videos may still fail because of YouTube restrictions.".to_string()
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
        "ffmpeg": ffmpeg.is_some(),
        "ffmpeg_path": ffmpeg.map(|p| p.to_string_lossy().to_string()).unwrap_or_default(),
        "can_setup": setup_supported(),
        "platform": platform_label(),
        "message": message,
    }))
    .into_response()
}

/// POST /api/video/setup — download the official yt-dlp program into `<data_dir>/bin`.
pub async fn video_setup(State(state): State<AppState>) -> Response {
    let ffmpeg = ffmpeg_ready(&state).await;
    if let Some(existing) = find_ytdlp(&state) {
        let version = tool_version(&existing).await;
        if !version.is_empty() {
            return Json(json!({
                "ok": true,
                "available": true,
                "path": existing.to_string_lossy(),
                "version": version,
                "ffmpeg": ffmpeg.is_some(),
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
    let message = if ffmpeg.is_some() {
        "Downloader ready. Videos download as MP4 up to 720p with sound, with English captions."
    } else {
        "Downloader ready. ffmpeg was not found, so videos download in the best ready-made MP4 (usually 360p with sound). English captions are still saved."
    };
    Json(json!({
        "ok": true,
        "available": true,
        "path": target.to_string_lossy(),
        "version": version,
        "ffmpeg": ffmpeg.is_some(),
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
        // Prefer H.264 MP4 + AAC merged streams, then ready-made MP4 files.
        // The final fallbacks keep older or unusual videos working when YouTube
        // only offers a lower resolution or a single combined file.
        format!(
            "bv*[ext=mp4][vcodec^=avc1][height<={height}]+ba[ext=m4a][acodec^=mp4a]/bv*[ext=mp4][height<={height}]+ba[ext=m4a]/b[ext=mp4][height<={height}]/bv*[height<={height}]+ba/b[ext=mp4]/b[height<={height}]/b"
        )
    } else {
        format!("b[ext=mp4][height<={height}]/b[ext=mp4]/b[height<={height}]/b")
    }
}

/// Make a safe download file name from a video title.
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
    cmd.args(["--no-playlist", "--skip-download", "--no-warnings", "--socket-timeout", "15", "--retries", "2", "--print", "%(title)s"]);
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
    // Age walls also say "Sign in to confirm your age", so check them before the bot wall.
    if lower.contains("age-restricted") || lower.contains("confirm your age") || lower.contains("inappropriate for some users") || lower.contains("confirm your birth") {
        ("unavailable", "YouTube has age-restricted this video, so the server cannot download it without a signed-in account. Try another video.")
    } else if lower.contains("not a bot") || lower.contains("confirm you") || lower.contains("sign in to confirm") || (lower.contains("sign in") && lower.contains("cookies")) {
        ("bot_check", "YouTube asked this server to confirm it is not a robot. This happens on cloud or VPN servers, and some videos are blocked this way. Try another video or try again later. If it keeps happening, save a YouTube cookies.txt file on the server and set KEYSTONE_YTDLP_COOKIES to its path.")
    } else if lower.contains("http error 429") || lower.contains("too many requests") {
        ("rate_limited", "YouTube is limiting downloads from this server right now (too many requests). Wait a few minutes, then try again.")
    } else if lower.contains("requested format is not available") || lower.contains("no video formats found") || lower.contains("only images are available") {
        ("format_unavailable", "YouTube did not offer a downloadable MP4 for this video. Install ffmpeg on the server so Keystone can convert other formats, or try another video.")
    } else if lower.contains("http error 403") || lower.contains("forbidden") || lower.contains("access denied") {
        ("blocked", "YouTube refused this download (HTTP 403). This often means the video is restricted or the server's network is blocked by YouTube. Try another video or try again later.")
    } else if lower.contains("private video") || lower.contains("members-only") || lower.contains("join this channel") || lower.contains("members only") {
        ("unavailable", "YouTube did not allow this video to be downloaded (it may be private or members-only). Try another video.")
    } else if lower.contains("video unavailable") || lower.contains("not available") || lower.contains("removed") || lower.contains("copyright") || lower.contains("blocked it") || lower.contains("not made this video available") {
        ("unavailable", "This video is not available to download from YouTube (it may be removed, blocked or region-locked). Try another video.")
    } else if lower.contains("is not a valid url") || lower.contains("unsupported url") {
        ("invalid_url", "yt-dlp did not recognise that link as a YouTube video.")
    } else if lower.contains("live event") || lower.contains("premieres in") {
        ("unavailable", "This video has not premiered yet or is a live stream. Try again after it has finished.")
    } else if lower.contains("failed to resolve") || lower.contains("name or service not known") || lower.contains("getaddrinfo") || lower.contains("temporary failure in name resolution") || lower.contains("connection timed out") || lower.contains("read timed out") || lower.contains("network is unreachable") || lower.contains("connection reset") || lower.contains("connection refused") || lower.contains("unable to download webpage") || lower.contains("timed out") {
        ("network", "The server could not reach YouTube. Check the server's internet connection, then try again.")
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

/// Find the English caption file yt-dlp wrote next to the video (WebVTT or SubRip).
fn find_caption_file(dir: &Path) -> Option<PathBuf> {
    let entries = std::fs::read_dir(dir).ok()?;
    let mut best: Option<(u8, PathBuf)> = None;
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
        let score = if name.ends_with(".en.vtt") || name.ends_with(".en-gb.vtt") || name.ends_with(".en-us.vtt") {
            4
        } else if name.ends_with(".vtt") && !name.contains("en-orig") {
            3
        } else if name.ends_with(".vtt") {
            2
        } else if name.ends_with(".en.srt") || name.ends_with(".srt") {
            1
        } else {
            continue;
        };
        if best.as_ref().map(|(s, _)| score > *s).unwrap_or(true) {
            best = Some((score, path));
        }
    }
    best.map(|(_, p)| p)
}

/// Convert simple SubRip captions to WebVTT so the app's <track> can load them.
fn srt_to_vtt(text: &str) -> String {
    let mut out = String::from("WEBVTT\n\n");
    for line in text.replace("\r\n", "\n").replace('\r', "\n").lines() {
        if line.contains("-->") {
            out.push_str(&line.replace(',', "."));
        } else {
            out.push_str(line);
        }
        out.push('\n');
    }
    out
}

fn caption_text(path: &Path) -> String {
    let raw = std::fs::read(path).map(|b| String::from_utf8_lossy(&b).to_string()).unwrap_or_default();
    let trimmed = raw.trim_start_matches('\u{feff}');
    if trimmed.starts_with("WEBVTT") {
        trimmed.to_string()
    } else {
        srt_to_vtt(trimmed)
    }
}

fn videos_root(state: &AppState) -> PathBuf {
    state.data_dir.join("videos")
}

fn video_dir(state: &AppState, id: &str) -> Option<PathBuf> {
    if !is_video_id(id) {
        return None;
    }
    Some(videos_root(state).join(id))
}

fn json_ok<T: serde::Serialize>(value: T) -> Response {
    (StatusCode::OK, Json(value)).into_response()
}

/// Shared download routine: yt-dlp downloads one video into the server library and returns
/// the JSON payload used by both the sync endpoint and background jobs.
async fn perform_download(state: &AppState, url: String, video_id: String, quality: Option<&str>) -> Result<serde_json::Value, DownloadError> {
    let Some(ytdlp) = find_ytdlp(state) else {
        return Err(DownloadError::new(StatusCode::SERVICE_UNAVAILABLE, "missing_ytdlp", "The downloader is not set up yet. Open Videos and press “Set up downloader”."));
    };
    let ffmpeg = ffmpeg_ready(state).await;
    let cache = state.data_dir.join("video-cache");
    if let Err(e) = std::fs::create_dir_all(&cache) {
        return Err(DownloadError::new(StatusCode::INTERNAL_SERVER_ERROR, "download_failed", format!("Could not create the video cache folder: {e}")));
    }
    cleanup_old_cache(&cache);
    let work = cache.join(format!("yt-{}", uuid::Uuid::new_v4()));
    if let Err(e) = std::fs::create_dir_all(&work) {
        return Err(DownloadError::new(StatusCode::INTERNAL_SERVER_ERROR, "download_failed", format!("Could not create a download folder: {e}")));
    }

    let title = fetch_title(&ytdlp, &url).await;
    let template = work.join("video.%(ext)s");
    let format = format_selector(quality, ffmpeg.is_some());
    let mut args: Vec<String> = vec![
        "--no-playlist".into(),
        "--no-warnings".into(),
        "--no-progress".into(),
        "--no-color".into(),
        "--no-part".into(),
        "--socket-timeout".into(),
        "20".into(),
        "--retries".into(),
        "5".into(),
        "--fragment-retries".into(),
        "5".into(),
        "--geo-bypass".into(),
        "--max-filesize".into(),
        "400M".into(),
        "-f".into(),
        format,
        "-o".into(),
        template.to_string_lossy().to_string(),
        // Save English captions (manual and auto-generated) when YouTube offers them.
        "--write-subs".into(),
        "--write-auto-subs".into(),
        "--sub-langs".into(),
        "en.*".into(),
        "--sub-format".into(),
        "vtt".into(),
    ];
    if let Some(ff) = &ffmpeg {
        args.push("--merge-output-format".into());
        args.push("mp4".into());
        args.push("--ffmpeg-location".into());
        args.push(ff.to_string_lossy().to_string());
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
            return Err(DownloadError::new(StatusCode::INTERNAL_SERVER_ERROR, "download_failed", format!("yt-dlp could not start: {e}")));
        }
        Err(_) => {
            let _ = std::fs::remove_dir_all(&work);
            return Err(DownloadError::new(StatusCode::GATEWAY_TIMEOUT, "timeout", "The video took too long to download (over 8 minutes). Try a shorter video or check the server's internet connection."));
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
        let status = match code {
            "unavailable" | "bot_check" | "format_unavailable" | "blocked" => StatusCode::UNPROCESSABLE_ENTITY,
            "rate_limited" => StatusCode::TOO_MANY_REQUESTS,
            "invalid_url" => StatusCode::BAD_REQUEST,
            _ => StatusCode::BAD_GATEWAY,
        };
        return Err(DownloadError::new(status, code, message));
    }
    let Some(path) = find_downloaded_file(&work) else {
        let _ = std::fs::remove_dir_all(&work);
        return Err(DownloadError::new(StatusCode::BAD_GATEWAY, "download_failed", "The video downloaded but no MP4 file was found. Check that ffmpeg is installed on the server."));
    };
    let is_mp4 = path.extension().map(|e| e.eq_ignore_ascii_case("mp4")).unwrap_or(false);
    if !is_mp4 {
        let _ = std::fs::remove_dir_all(&work);
        return Err(DownloadError::new(StatusCode::BAD_GATEWAY, "download_failed", "YouTube only offered this video in a non-MP4 format. Install ffmpeg on the server so Keystone can convert it to MP4, then try again."));
    }
    let meta = match path.metadata() {
        Ok(m) => m,
        Err(e) => {
            let _ = std::fs::remove_dir_all(&work);
            return Err(DownloadError::new(StatusCode::INTERNAL_SERVER_ERROR, "download_failed", format!("Could not read the downloaded video: {e}")));
        }
    };
    if meta.len() == 0 {
        let _ = std::fs::remove_dir_all(&work);
        return Err(DownloadError::new(StatusCode::BAD_GATEWAY, "download_failed", "The downloaded video was empty. Try again."));
    }
    if meta.len() > MAX_VIDEO_BYTES {
        let _ = std::fs::remove_dir_all(&work);
        return Err(DownloadError::new(StatusCode::PAYLOAD_TOO_LARGE, "too_large", "That video is larger than 500 MB, which is too big to save in the app. Try a shorter video."));
    }

    // Move the finished video and captions into the persistent library folder.
    let Some(target_dir) = video_dir(state, &video_id) else {
        let _ = std::fs::remove_dir_all(&work);
        return Err(DownloadError::new(StatusCode::BAD_REQUEST, "invalid_url", "That YouTube link has no valid video id in it."));
    };
    if target_dir.exists() {
        let _ = std::fs::remove_dir_all(&target_dir);
    }
    if let Err(e) = std::fs::create_dir_all(&target_dir) {
        let _ = std::fs::remove_dir_all(&work);
        return Err(DownloadError::new(StatusCode::INTERNAL_SERVER_ERROR, "download_failed", format!("Could not save the video library folder: {e}")));
    }
    let target_video = target_dir.join("video.mp4");
    if let Err(e) = std::fs::rename(&path, &target_video).or_else(|_| std::fs::copy(&path, &target_video).map(|_| ())) {
        let _ = std::fs::remove_dir_all(&work);
        let _ = std::fs::remove_dir_all(&target_dir);
        return Err(DownloadError::new(StatusCode::INTERNAL_SERVER_ERROR, "download_failed", format!("Could not save the downloaded video: {e}")));
    }
    let mut has_captions = false;
    if let Some(caption_path) = find_caption_file(&work) {
        let text = caption_text(&caption_path);
        if !text.trim().is_empty() {
            has_captions = std::fs::write(target_dir.join("captions.vtt"), text).is_ok();
        }
    }
    let clean_title = if title.trim().is_empty() {
        format!("YouTube video {video_id}")
    } else {
        title.trim().to_string()
    };
    let size = meta.len();
    let downloaded_at = SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_millis() as u64).unwrap_or(0);
    let meta_json = json!({
        "id": video_id,
        "title": clean_title,
        "filename": safe_filename(&clean_title),
        "size": size,
        "has_captions": has_captions,
        "downloaded_at": downloaded_at,
        "url": url,
        "ffmpeg": ffmpeg.is_some(),
    });
    let _ = std::fs::write(target_dir.join("meta.json"), serde_json::to_vec(&meta_json).unwrap_or_default());
    let _ = std::fs::remove_dir_all(&work);

    Ok(json!({
        "ok": true,
        "id": video_id,
        "title": clean_title,
        "filename": safe_filename(&clean_title),
        "size": size,
        "has_captions": has_captions,
        "hasCaptions": has_captions,
        "captionsUrl": format!("/api/video/captions/{video_id}"),
        "fileUrl": format!("/api/video/file/{video_id}"),
        "ffmpeg": ffmpeg.is_some(),
    }))
}

fn validate_download(req: &DownloadRequest) -> Result<(String, String), DownloadError> {
    clean_youtube_url(&req.url).map_err(|(code, message)| {
        let status = if code == "playlist" { StatusCode::UNPROCESSABLE_ENTITY } else { StatusCode::BAD_REQUEST };
        DownloadError::new(status, code, message)
    })
}

/// POST /api/video/download — download one video and its captions into the server library.
/// Kept for older clients; the app now uses the background job endpoints below.
pub async fn video_download(State(state): State<AppState>, Json(req): Json<DownloadRequest>) -> Response {
    let (url, video_id) = match validate_download(&req) {
        Ok(clean) => clean,
        Err(err) => return err.into_response(),
    };
    let Ok(_permit) = DOWNLOAD_SLOTS.try_acquire() else {
        return json_error(StatusCode::TOO_MANY_REQUESTS, "busy", "The downloader is already saving two videos. Wait for one to finish, then try again.");
    };
    match perform_download(&state, url, video_id, req.quality.as_deref()).await {
        Ok(value) => json_ok(value),
        Err(err) => err.into_response(),
    }
}

/// POST /api/video/download/job — start a download in the background and return a job id at once.
/// This keeps reverse proxies and mobile connections from timing out during long downloads.
pub async fn video_download_job(State(state): State<AppState>, Json(req): Json<DownloadRequest>) -> Response {
    let (url, video_id) = match validate_download(&req) {
        Ok(clean) => clean,
        Err(err) => return err.into_response(),
    };
    if find_ytdlp(&state).is_none() {
        return json_error(StatusCode::SERVICE_UNAVAILABLE, "missing_ytdlp", "The downloader is not set up yet. Open Videos and press “Set up downloader”.");
    }
    let Ok(permit) = DOWNLOAD_SLOTS.clone().try_acquire_owned() else {
        return json_error(StatusCode::TOO_MANY_REQUESTS, "busy", "The downloader is already saving two videos. Wait for one to finish, then try again.");
    };
    let now = Instant::now();
    cleanup_jobs(now);
    let job_id = uuid::Uuid::new_v4().to_string();
    let job = VideoJob {
        status: "downloading",
        message: "YouTube is sending the video to the server…".into(),
        code: String::new(),
        result: None,
        created_at: now,
        finished_at: None,
    };
    if let Ok(mut jobs) = VIDEO_JOBS.lock() {
        jobs.insert(job_id.clone(), job);
    }
    let background_state = state.clone();
    let background_job = job_id.clone();
    let quality = req.quality.clone();
    tokio::spawn(async move {
        let _permit = permit;
        let outcome = perform_download(&background_state, url, video_id, quality.as_deref()).await;
        if let Ok(mut jobs) = VIDEO_JOBS.lock() {
            if let Some(entry) = jobs.get_mut(&background_job) {
                match outcome {
                    Ok(value) => {
                        entry.status = "done";
                        entry.message = "Video downloaded on the server.".into();
                        entry.result = Some(value);
                    }
                    Err(err) => {
                        entry.status = "error";
                        entry.code = err.code.to_string();
                        entry.message = err.message;
                    }
                }
                entry.finished_at = Some(Instant::now());
            }
        }
    });
    (StatusCode::ACCEPTED, Json(json!({ "ok": true, "job": job_id, "status": "downloading", "message": "YouTube is sending the video to the server…" }))).into_response()
}

/// GET /api/video/job/{id} — poll a background download job.
pub async fn video_job(State(_state): State<AppState>, AxumPath(id): AxumPath<String>) -> Response {
    cleanup_jobs(Instant::now());
    let job = VIDEO_JOBS.lock().ok().and_then(|jobs| jobs.get(&id).cloned());
    let Some(job) = job else {
        return json_error(StatusCode::NOT_FOUND, "job_not_found", "That download job has expired or the server restarted. Start the download again.");
    };
    let mut payload = json!({
        "ok": job.status != "error",
        "job": id,
        "status": job.status,
        "message": job.message,
    });
    if !job.code.is_empty() {
        payload["error"] = json!(job.code);
    }
    if let Some(result) = job.result {
        payload["result"] = result;
    }
    json_ok(payload)
}

fn stream_file(path: PathBuf, start: u64, end_inclusive: u64) -> impl futures_util::Stream<Item = Result<Bytes, std::io::Error>> + Send + 'static {
    let state = (path, start, end_inclusive.saturating_sub(start).saturating_add(1));
    unfold(state, |(path, pos, remaining)| async move {
        if remaining == 0 {
            return None;
        }
        let mut file = match tokio::fs::File::open(&path).await {
            Ok(file) => file,
            Err(e) => return Some((Err(e), (path, pos, 0))),
        };
        if let Err(e) = file.seek(std::io::SeekFrom::Start(pos)).await {
            return Some((Err(e), (path, pos, 0)));
        }
        let want = remaining.min(256 * 1024) as usize;
        let mut buf = vec![0u8; want];
        match file.read(&mut buf).await {
            Ok(0) => None,
            Ok(n) => {
                buf.truncate(n);
                Some((Ok(Bytes::from(buf)), (path, pos + n as u64, remaining - n as u64)))
            }
            Err(e) => Some((Err(e), (path, pos, 0))),
        }
    })
}

/// GET /api/video/file/{id} — stream the saved MP4, with Range support for video players.
pub async fn video_file(State(state): State<AppState>, AxumPath(id): AxumPath<String>, headers: HeaderMap) -> Response {
    let Some(dir) = video_dir(&state, &id) else {
        return json_error(StatusCode::NOT_FOUND, "not_found", "That video is not in the library.");
    };
    let path = dir.join("video.mp4");
    let meta = match tokio::fs::metadata(&path).await {
        Ok(m) if m.len() > 0 => m,
        _ => return json_error(StatusCode::NOT_FOUND, "not_found", "That video is not in the library."),
    };
    let size = meta.len();
    let mut start = 0u64;
    let mut end = size - 1;
    let mut partial = false;
    if let Some(range) = headers.get(RANGE).and_then(|v| v.to_str().ok()) {
        if let Some(spec) = range.strip_prefix("bytes=") {
            let first = spec.split(',').next().unwrap_or("").trim();
            let (a, b) = first.split_once('-').unwrap_or((first, ""));
            if a.is_empty() {
                if let Ok(tail) = b.parse::<u64>() {
                    start = size.saturating_sub(tail);
                    partial = true;
                }
            } else if let Ok(from) = a.parse::<u64>() {
                if from < size {
                    start = from;
                    if let Ok(to) = b.parse::<u64>() {
                        end = to.min(size - 1);
                    }
                    partial = true;
                }
            }
        }
    }
    if start > end {
        start = 0;
        end = size - 1;
        partial = false;
    }
    let len = end - start + 1;
    let status = if partial { StatusCode::PARTIAL_CONTENT } else { StatusCode::OK };
    let body = Body::from_stream(stream_file(path, start, end));
    let mut builder = Response::builder()
        .status(status)
        .header(CONTENT_TYPE, "video/mp4")
        .header(CONTENT_LENGTH, len.to_string())
        .header(ACCEPT_RANGES, "bytes")
        .header(CACHE_CONTROL, "private, max-age=3600")
        .header(CONTENT_DISPOSITION, "inline; filename=\"keystone-video.mp4\"");
    if partial {
        builder = builder.header(CONTENT_RANGE, format!("bytes {start}-{end}/{size}"));
    }
    builder.body(body).unwrap_or_else(|_| json_error(StatusCode::INTERNAL_SERVER_ERROR, "download_failed", "Could not send the video."))
}

/// GET /api/video/captions/{id} — the saved WebVTT captions for a library video.
pub async fn video_captions(State(state): State<AppState>, AxumPath(id): AxumPath<String>) -> Response {
    let Some(dir) = video_dir(&state, &id) else {
        return json_error(StatusCode::NOT_FOUND, "not_found", "That video is not in the library.");
    };
    let path = dir.join("captions.vtt");
    match tokio::fs::read_to_string(&path).await {
        Ok(text) if !text.trim().is_empty() => {
            let len = text.len();
            let mut response = Response::builder()
                .status(StatusCode::OK)
                .header(CONTENT_TYPE, "text/vtt; charset=utf-8")
                .header(CACHE_CONTROL, "private, max-age=3600")
                .body(Body::from(text))
                .unwrap_or_else(|_| json_error(StatusCode::INTERNAL_SERVER_ERROR, "captions_failed", "Could not send the captions."));
            if let Ok(value) = HeaderValue::from_str(&len.to_string()) {
                response.headers_mut().insert(CONTENT_LENGTH, value);
            }
            response
        }
        _ => json_error(StatusCode::NOT_FOUND, "no_captions", "This video has no English captions."),
    }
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
        // Both selectors fall back to a plain single file when only an unusual format exists.
        assert!(format_selector(Some("720"), true).ends_with("/b"));
        assert!(no_ffmpeg.ends_with("/b"));
        // H.264 MP4 video + AAC audio is preferred before other streams.
        assert!(format_selector(Some("720"), true).contains("avc1"));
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
    fn finds_captions_and_converts_srt() {
        let dir = tempfile::tempdir().unwrap();
        std::fs::write(dir.path().join("video.en.srt"), b"1\n00:00:01,000 --> 00:00:02,000\nHello\n").unwrap();
        std::fs::write(dir.path().join("video.en-orig.vtt"), b"WEBVTT\n\n00:00:01.000 --> 00:00:02.000\nauto\n").unwrap();
        std::fs::write(dir.path().join("video.en.vtt"), b"WEBVTT\n\n00:00:01.000 --> 00:00:02.000\nHello class\n").unwrap();
        let found = find_caption_file(dir.path()).unwrap();
        assert_eq!(found.file_name().unwrap().to_string_lossy(), "video.en.vtt");
        assert!(caption_text(&found).contains("Hello class"));
        std::fs::remove_file(dir.path().join("video.en.vtt")).unwrap();
        let srt = dir.path().join("srt-only.srt");
        std::fs::write(&srt, "1\n00:00:01,000 --> 00:00:02,500\nHello\n").unwrap();
        let vtt = caption_text(&srt);
        assert!(vtt.starts_with("WEBVTT"));
        assert!(vtt.contains("00:00:01.000 --> 00:00:02.500"));
        assert!(!vtt.contains("00:00:01,000"));
    }

    #[test]
    fn failure_messages_are_classified() {
        assert_eq!(classify_failure("ERROR: Private video. Sign in if you've been granted access").0, "unavailable");
        assert_eq!(classify_failure("ERROR: Video unavailable").0, "unavailable");
        assert_eq!(classify_failure("ERROR: [youtube] x: Sign in to confirm you’re not a bot.").0, "bot_check");
        assert_eq!(classify_failure("ERROR: [youtube] x: Sign in to confirm your age. This video may be inappropriate for some users.").0, "unavailable");
        assert_eq!(classify_failure("ERROR: unable to download video data: HTTP Error 403: Forbidden").0, "blocked");
        assert_eq!(classify_failure("ERROR: [youtube] x: Requested format is not available.").0, "format_unavailable");
        assert_eq!(classify_failure("ERROR: unable to download webpage: HTTP Error 429: Too Many Requests").0, "rate_limited");
        assert_eq!(classify_failure("ERROR: [youtube] x: Unable to download webpage: <urlopen error [Errno -3] Temporary failure in name resolution>").0, "network");
        assert_eq!(classify_failure("ERROR: something strange").0, "download_failed");
    }

    #[test]
    fn video_ids_are_safe() {
        assert!(is_video_id("dQw4w9WgXcQ"));
        assert!(!is_video_id("../secret"));
        assert!(!is_video_id("short"));
    }
}
