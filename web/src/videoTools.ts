// Client helpers for the built-in video downloader.
// The downloader lives on the Keystone server: it runs yt-dlp for one YouTube
// video, merges it to MP4 and streams the file back to the app. These helpers
// check whether it is ready, set yt-dlp up in one click, and download with
// progress.

import type { App } from './app';
import { apiBase, withAuthHeaders } from './core';
import { downloadFile } from './ui';

function videoUrl(path: string): string {
  const base = apiBase();
  return base ? `${base}${path}` : path;
}

async function videoFetch(path: string, init: RequestInit = {}, timeoutMs = 20000): Promise<Response> {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller && timeoutMs > 0 ? setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    return await fetch(videoUrl(path), withAuthHeaders({ ...init, ...(controller && timeoutMs > 0 ? { signal: controller.signal } : {}) }));
  } finally {
    if (timer !== null) clearTimeout(timer);
  }
}

async function readJson(res: Response): Promise<Record<string, unknown>> {
  try {
    return (await res.json()) as Record<string, unknown>;
  } catch {
    return {};
  }
}

/** Ask the server whether yt-dlp (and ffmpeg) are available. */
export async function loadVideoDownloaderStatus(app: App, force = false): Promise<void> {
  const v = app.ui.videos;
  if (v.statusLoading) return;
  if (!force && v.status) return;
  v.statusLoading = true;
  v.statusError = '';
  if (app.ui.route === 'videos') app.render();
  try {
    const res = await videoFetch('/api/video/status', { method: 'GET' });
    if (!res.ok) throw new Error(`status ${res.status}`);
    const data = await readJson(res);
    v.status = {
      available: Boolean(data.available),
      yt_dlp_path: typeof data.path === 'string' ? data.path : '',
      version: typeof data.version === 'string' ? data.version : '',
      ffmpeg: Boolean(data.ffmpeg),
      can_setup: Boolean(data.can_setup),
      platform: typeof data.platform === 'string' ? data.platform : '',
      message: typeof data.message === 'string' ? data.message : '',
    };
  } catch {
    v.status = null;
    v.statusError = 'Could not reach the Keystone server. The video downloader runs on the server, so start Keystone with the server (npm start) or connect this app to your server.';
  } finally {
    v.statusLoading = false;
    if (app.ui.route === 'videos') app.render();
  }
}

/** One-click setup: the server downloads the official yt-dlp program into .keystone-data/bin. */
export async function setupVideoDownloader(app: App): Promise<void> {
  const v = app.ui.videos;
  if (v.setupBusy) return;
  v.setupBusy = true;
  v.message = 'Setting up the downloader…';
  v.ok = null;
  app.render();
  try {
    const res = await videoFetch('/api/video/setup', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }, 180000);
    const data = await readJson(res);
    if (!res.ok || data.ok === false) {
      v.message = typeof data.message === 'string' ? data.message : 'The downloader could not be set up automatically.';
      v.ok = false;
    } else {
      v.message = typeof data.message === 'string' ? data.message : 'Downloader ready.';
      v.ok = true;
      v.status = {
        available: Boolean(data.available),
        yt_dlp_path: typeof data.path === 'string' ? data.path : '',
        version: typeof data.version === 'string' ? data.version : '',
        ffmpeg: Boolean(data.ffmpeg),
        can_setup: true,
        message: v.message,
      };
      app.toast('Video downloader is ready.', 'success');
    }
  } catch {
    v.message = 'The downloader could not be set up. Check that the Keystone server is running and has internet access.';
    v.ok = false;
  } finally {
    v.setupBusy = false;
    if (app.ui.route === 'videos') app.render();
  }
}

function updateProgressDom(percent: number, label: string): void {
  const fill = document.getElementById('video-progress-fill');
  if (fill) fill.style.width = `${Math.max(0, Math.min(100, percent))}%`;
  const text = document.getElementById('video-progress-label');
  if (text) text.textContent = label;
}

function filenameFromDisposition(header: string | null, fallback: string): string {
  if (header) {
    const star = /filename\*=UTF-8''([^;]+)/i.exec(header);
    if (star?.[1]) {
      try {
        return decodeURIComponent(star[1]);
      } catch {
        /* fall through */
      }
    }
    const plain = /filename="?([^";]+)"?/i.exec(header);
    if (plain?.[1]) return plain[1];
  }
  const safe = fallback.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim() || 'Keystone video';
  return `${safe}.mp4`;
}

function friendlyDownloadError(code: string, fallback: string): string {
  if (code === 'missing_ytdlp') return 'The downloader is not set up yet. Use “Set up downloader” above, then try again.';
  if (code === 'invalid_url') return 'That link is not a YouTube video link. Paste a link like https://www.youtube.com/watch?v=…';
  if (code === 'playlist') return 'That is a playlist link. Open the playlist on YouTube and paste the link of the one video you want.';
  if (code === 'busy') return 'The downloader is already saving two videos. Wait for one to finish, then try again.';
  if (code === 'timeout') return 'The video took too long to download (over 4 minutes). Try a shorter video or check the server connection.';
  if (code === 'bot_check') return 'YouTube asked this server to prove it is not a robot. This happens on cloud or VPN servers. Try again later, or run Keystone on a home network. If it keeps happening, save a YouTube cookies.txt file on the server and set KEYSTONE_YTDLP_COOKIES to its path.';
  if (code === 'unavailable') return 'YouTube did not allow this video to be downloaded (it may be private, age-restricted or region-locked). Try another video.';
  return fallback || 'The video could not be downloaded. Try again in a moment.';
}

export interface VideoDownloadRequest {
  url: string;
  title?: string;
  id?: string;
  quality?: '720' | '480' | '360';
}

/** Download one YouTube video as MP4 and save it to the device. */
export async function downloadVideo(app: App, req: VideoDownloadRequest): Promise<void> {
  const v = app.ui.videos;
  const url = (req.url || '').trim();
  if (!url) {
    v.message = 'Paste a YouTube link first.';
    v.ok = false;
    app.render();
    return;
  }
  if (v.downloading) return;
  v.downloading = req.id || url;
  v.downloadTitle = req.title || 'YouTube video';
  v.progress = 0;
  v.message = '';
  v.ok = null;
  app.render();
  try {
    const res = await videoFetch('/api/video/download', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ url, quality: req.quality || '720' }),
    }, 0);
    if (!res.ok) {
      const data = await readJson(res);
      const code = typeof data.error === 'string' ? data.error : '';
      v.message = friendlyDownloadError(code, typeof data.message === 'string' ? data.message : '');
      v.ok = false;
      v.downloading = '';
      app.render();
      return;
    }
    const total = Number(res.headers.get('content-length') || 0);
    const filename = filenameFromDisposition(res.headers.get('content-disposition'), `${v.downloadTitle} — Keystone`);
    let blob: Blob;
    if (res.body) {
      const reader = res.body.getReader();
      const chunks: BlobPart[] = [];
      let received = 0;
      let lastPaint = 0;
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        if (value) {
          chunks.push(value as unknown as BlobPart);
          received += value.byteLength;
          const now = Date.now();
          if (now - lastPaint > 120) {
            lastPaint = now;
            const pct = total > 0 ? Math.round((received / total) * 100) : -1;
            v.progress = pct;
            updateProgressDom(pct < 0 ? 55 : pct, pct < 0 ? `Downloading ${(received / 1048576).toFixed(1)} MB…` : `Downloading ${pct}% · ${(received / 1048576).toFixed(1)} of ${(total / 1048576).toFixed(1)} MB`);
          }
        }
      }
      blob = new Blob(chunks, { type: 'video/mp4' });
    } else {
      blob = await res.blob();
    }
    updateProgressDom(100, 'Saving to your device…');
    downloadFile(filename, blob, 'video/mp4');
    v.progress = 100;
    v.message = `Saved “${v.downloadTitle}” as ${filename}. Check your Downloads folder.`;
    v.ok = true;
    v.downloading = '';
    app.toast('Video downloaded.', 'success');
    app.render();
  } catch (error) {
    const aborted = error && typeof error === 'object' && (error as { name?: string }).name === 'AbortError';
    v.message = aborted ? 'The download took too long and stopped. Try a shorter video or try again.' : 'The download failed. Check your connection to the Keystone server and try again.';
    v.ok = false;
    v.downloading = '';
    app.render();
  }
}
