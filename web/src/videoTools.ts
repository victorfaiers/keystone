// Client helpers for the built-in video downloader and offline video library.
//
// The Keystone server downloads one YouTube video with yt-dlp (+ ffmpeg) and
// serves the finished MP4 and English captions. The app then streams the MP4
// into IndexedDB on this device, so "My videos" plays offline inside the app,
// with captions, even when the server or internet is not reachable.

import type { App } from './app';
import type { SavedVideo } from './uistate';
import { apiBase, withAuthHeaders } from './core';

const DB_NAME = 'keystone-videos';
const DB_VERSION = 1;
const META_STORE = 'meta';
const FILE_STORE = 'files';

interface StoredVideoFile {
  id: string;
  video: Blob;
  captions: string | null;
}

let playerUrls: { id: string; videoUrl: string; trackUrl: string; captions: string | null } | null = null;

function videoUrl(path: string): string {
  const base = apiBase();
  return base && path.startsWith('/') ? `${base}${path}` : path;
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

/** Read a reply that may be JSON or an HTML/text error page from a proxy. */
async function readJsonText(res: Response): Promise<{ data: Record<string, unknown>; text: string }> {
  let text = '';
  try {
    text = await res.text();
  } catch {
    text = '';
  }
  let data: Record<string, unknown> = {};
  if (text.trim()) {
    try {
      const parsed: unknown = JSON.parse(text);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) data = parsed as Record<string, unknown>;
    } catch {
      /* not JSON: keep the raw text for a short error hint */
    }
  }
  return { data, text };
}

/** A failure with a message that is safe to show to the student. */
class DownloadProblem extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DownloadProblem';
  }
}

/** A transfer problem that is worth retrying (resume with a Range request). */
class TransferRetry extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TransferRetry';
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function errorName(error: unknown): string {
  if (error && typeof error === 'object' && 'name' in error) return String((error as { name?: unknown }).name || '');
  return '';
}

// ---------------------------------------------------------------------------
// On-device video store (IndexedDB): metadata in one store, big blobs in another
// so listing "My videos" never loads video data into memory.
// ---------------------------------------------------------------------------

function openVideoDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('This app cannot keep videos on the device.'));
      return;
    }
    let request: IDBOpenDBRequest;
    try {
      request = indexedDB.open(DB_NAME, DB_VERSION);
    } catch (error) {
      reject(error instanceof Error ? error : new Error('Could not open the video library.'));
      return;
    }
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(META_STORE)) db.createObjectStore(META_STORE, { keyPath: 'id' });
      if (!db.objectStoreNames.contains(FILE_STORE)) db.createObjectStore(FILE_STORE, { keyPath: 'id' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Could not open the video library.'));
    request.onblocked = () => reject(new Error('The video library is busy. Close other Keystone tabs and try again.'));
  });
}

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Storage request failed.'));
  });
}

function transactionDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Storage request failed.'));
    tx.onabort = () => reject(tx.error || new Error('Storage request was stopped.'));
  });
}

/** Read the saved-video list (metadata only, smallest first in memory). */
export async function listSavedVideos(): Promise<SavedVideo[]> {
  const db = await openVideoDb();
  try {
    const tx = db.transaction(META_STORE, 'readonly');
    const rows = await requestResult(tx.objectStore(META_STORE).getAll() as IDBRequest<SavedVideo[]>);
    return rows.sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0));
  } finally {
    db.close();
  }
}

async function putSavedVideo(meta: SavedVideo, video: Blob, captions: string | null): Promise<void> {
  const db = await openVideoDb();
  try {
    const tx = db.transaction([META_STORE, FILE_STORE], 'readwrite');
    tx.objectStore(META_STORE).put(meta);
    tx.objectStore(FILE_STORE).put({ id: meta.id, video, captions } satisfies StoredVideoFile);
    await transactionDone(tx);
  } finally {
    db.close();
  }
}

async function readSavedVideoFile(id: string): Promise<StoredVideoFile | null> {
  const db = await openVideoDb();
  try {
    const tx = db.transaction(FILE_STORE, 'readonly');
    const row = await requestResult(tx.objectStore(FILE_STORE).get(id) as IDBRequest<StoredVideoFile | undefined>);
    return row || null;
  } finally {
    db.close();
  }
}

async function removeSavedVideo(id: string): Promise<void> {
  const db = await openVideoDb();
  try {
    const tx = db.transaction([META_STORE, FILE_STORE], 'readwrite');
    tx.objectStore(META_STORE).delete(id);
    tx.objectStore(FILE_STORE).delete(id);
    await transactionDone(tx);
  } finally {
    db.close();
  }
}

/** Load or refresh the list of videos saved on this device. */
export async function loadVideoLibrary(app: App, force = false): Promise<void> {
  const v = app.ui.videos;
  if (v.libraryLoaded && !force) return;
  try {
    v.library = await listSavedVideos();
    v.libraryError = '';
  } catch (error) {
    v.library = [];
    v.libraryError = errorName(error) === 'Error' && (error as Error).message
      ? (error as Error).message
      : 'Keystone could not open the saved-video library on this device.';
  } finally {
    v.libraryLoaded = true;
    if (app.ui.route === 'videos') app.render();
  }
}

// ---------------------------------------------------------------------------
// In-app offline player
// ---------------------------------------------------------------------------

/** Blob URLs for the video open in the in-app player, or null while it loads. */
export function savedPlayerSource(app: App): { videoUrl: string; trackUrl: string } | null {
  const v = app.ui.videos;
  if (!v.playingId || !playerUrls || playerUrls.id !== v.playingId) return null;
  return { videoUrl: playerUrls.videoUrl, trackUrl: playerUrls.captions ? playerUrls.trackUrl : '' };
}

function releasePlayerUrls(): void {
  if (!playerUrls) return;
  try {
    URL.revokeObjectURL(playerUrls.videoUrl);
  } catch {
    /* ignore */
  }
  if (playerUrls.captions) {
    try {
      URL.revokeObjectURL(playerUrls.trackUrl);
    } catch {
      /* ignore */
    }
  }
  playerUrls = null;
}

/** Open a saved video in the in-app player. Works offline: the file comes from this device. */
export async function openSavedVideo(app: App, id: string): Promise<void> {
  const v = app.ui.videos;
  if (!id) return;
  v.libraryMessage = '';
  try {
    const file = await readSavedVideoFile(id);
    if (!file || !file.video) {
      v.libraryMessage = 'That video is no longer saved on this device. Download it again to watch it offline.';
      if (v.playingId === id) {
        releasePlayerUrls();
        v.playingId = '';
      }
      app.render();
      return;
    }
    const next = {
      id,
      videoUrl: URL.createObjectURL(file.video),
      trackUrl: file.captions ? URL.createObjectURL(new Blob([file.captions], { type: 'text/vtt' })) : '',
      captions: file.captions,
    };
    releasePlayerUrls();
    playerUrls = next;
    v.playingId = id;
    v.captionsOn = true;
    app.render();
  } catch {
    v.libraryMessage = 'Could not open that saved video. Try deleting it and downloading it again.';
    app.render();
  }
}

/** Close the in-app player and let the browser free the video memory. */
export function closeSavedVideo(app: App): void {
  const v = app.ui.videos;
  const player = document.getElementById('saved-video-player') as HTMLVideoElement | null;
  try {
    player?.pause();
  } catch {
    /* ignore */
  }
  releasePlayerUrls();
  v.playingId = '';
  app.render();
}

/** Turn captions on or off in the open player without restarting playback. */
export function toggleSavedCaptions(app: App): void {
  const v = app.ui.videos;
  const saved = v.library.find((item) => item.id === v.playingId);
  if (!saved?.hasCaptions) return;
  v.captionsOn = !v.captionsOn;
  const player = document.getElementById('saved-video-player') as HTMLVideoElement | null;
  const track = player?.textTracks && player.textTracks.length > 0 ? player.textTracks[0] : null;
  if (track) track.mode = v.captionsOn ? 'showing' : 'hidden';
  const button = document.getElementById('saved-video-captions');
  if (button) {
    button.setAttribute('aria-pressed', String(v.captionsOn));
    const label = button.querySelector('span');
    if (label) label.textContent = v.captionsOn ? 'Captions on' : 'Captions off';
  }
}

/** Delete a saved video from this device. */
export async function deleteSavedVideo(app: App, id: string): Promise<void> {
  const v = app.ui.videos;
  if (!id) return;
  const title = v.library.find((item) => item.id === id)?.title || 'Video';
  try {
    await removeSavedVideo(id);
    if (v.playingId === id) {
      releasePlayerUrls();
      v.playingId = '';
    }
    try {
      v.library = await listSavedVideos();
    } catch {
      v.library = v.library.filter((item) => item.id !== id);
    }
    v.libraryMessage = `Deleted “${title}” from this device.`;
    app.toast('Saved video deleted.', 'info');
  } catch {
    v.libraryMessage = 'Could not delete that video. Try again.';
    app.toast('Could not delete the video.', 'error');
  }
  app.render();
}

/** True while a saved video is open in the player (for Android hardware Back). */
export function savedVideoIsPlaying(app: App): boolean {
  return Boolean(app.ui.videos.playingId);
}

// ---------------------------------------------------------------------------
// Downloader status, setup and download
// ---------------------------------------------------------------------------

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
    v.statusError = 'Could not reach the Keystone server. The downloader runs on the server, so start Keystone with the server (npm start) or connect this app to your server. Videos already saved in My videos still play offline.';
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
  if (fill) fill.style.width = `${percent < 0 ? 30 : Math.max(0, Math.min(100, percent))}%`;
  if (fill) fill.classList.toggle('is-indeterminate', percent < 0);
  const text = document.getElementById('video-progress-label');
  if (text) text.textContent = label;
}

/** Messages for failures that never reached the download routine (or came back without JSON). */
function friendlyDownloadError(code: string, serverMessage: string, status: number, rawText = ''): string {
  if (serverMessage) return serverMessage;
  if (code === 'missing_ytdlp') return 'The downloader is not set up yet. Use “Set up downloader” above, then try again.';
  if (code === 'invalid_url') return 'That link is not a YouTube video link. Paste a link like https://www.youtube.com/watch?v=…';
  if (code === 'playlist') return 'That is a playlist link. Open the playlist on YouTube and paste the link of the one video you want.';
  if (code === 'busy') return 'The downloader is already saving two videos. Wait for one to finish, then try again.';
  if (code === 'timeout') return 'The video took too long to download (over 8 minutes). Try a shorter video or try again later.';
  if (code === 'unavailable') return 'YouTube did not allow this video to be downloaded (it may be private, age-restricted or region-locked). Try another video.';
  if (code === 'bot_check') return 'YouTube asked the server to prove it is not a robot. Some videos are blocked this way, and cloud servers are asked more often. Try another video or try again later.';
  if (code === 'rate_limited') return 'YouTube is limiting downloads from this server right now. Wait a few minutes, then try again.';
  if (code === 'format_unavailable') return 'YouTube did not offer a downloadable MP4 for this video. Try another video, or ask the server owner to install ffmpeg.';
  if (code === 'blocked') return 'YouTube refused this download (HTTP 403). The video may be restricted, or YouTube may be blocking the server. Try another video or try again later.';
  if (code === 'network') return 'The Keystone server could not reach YouTube. Check the server\'s internet connection, then try again.';
  if (code === 'too_large' || status === 413) return 'That video is larger than 500 MB, which is too big to save in the app. Try a shorter video.';
  if (status === 401) return 'Sign in to Keystone again, then try the download.';
  if (status === 403) return 'The Keystone server refused the download request. Sign in again, or check that this server allows video downloads.';
  if (status === 404) return 'The video downloader is not available on this server. Update Keystone, then try again.';
  if (status === 429) return 'The downloader is busy right now. Wait for the other video to finish, then try again.';
  if (status === 502 || status === 503 || status === 504) {
    return 'The Keystone server did not answer in time. It may be busy, restarting, or unable to reach YouTube. Try again in a moment.';
  }
  const snippet = rawText.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 100);
  return `The video could not be downloaded${snippet ? ` (server reply: ${snippet})` : ''}. YouTube may have blocked this video, or the server connection dropped. Try another video or try again later.`;
}

/**
 * Stream the finished MP4 from the server into memory. If the connection drops,
 * retry and ask for only the missing bytes (HTTP Range), so long videos resume
 * instead of starting again.
 */
async function fetchVideoBlob(app: App, path: string, sizeHint: number): Promise<Blob> {
  const v = app.ui.videos;
  const maxAttempts = 5;
  let chunks: BlobPart[] = [];
  let received = 0;
  let total = sizeHint > 0 ? sizeHint : 0;
  let lastDetail = '';
  const paint = () => {
    const pct = total > 0 ? Math.min(100, Math.round((received / total) * 100)) : -1;
    v.progress = pct;
    updateProgressDom(
      pct < 0 ? -1 : pct,
      pct < 0
        ? `Transferring ${(received / 1048576).toFixed(1)} MB…`
        : `Transferring ${pct}% · ${(received / 1048576).toFixed(1)} of ${(total / 1048576).toFixed(1)} MB`,
    );
  };
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    try {
      const headers: Record<string, string> = {};
      if (received > 0) headers.Range = `bytes=${received}-`;
      const res = await videoFetch(path, { method: 'GET', headers }, 0);
      if (!res.ok) {
        const { data, text } = await readJsonText(res);
        const code = typeof data.error === 'string' ? data.error : '';
        const message = typeof data.message === 'string' && data.message ? data.message : friendlyDownloadError(code, '', res.status, text);
        if (res.status >= 500 || res.status === 408 || res.status === 429) throw new TransferRetry(message);
        throw new DownloadProblem(message);
      }
      // The server ignored Range and sent the whole file from the start.
      if (received > 0 && res.status !== 206) {
        chunks = [];
        received = 0;
      }
      const contentRange = res.headers.get('content-range') || '';
      const cr = /bytes\s+(\d+)-(\d+)\/(\d+|\*)/i.exec(contentRange);
      const len = Number(res.headers.get('content-length') || 0) || 0;
      if (cr) {
        const start = Number(cr[1]);
        const end = Number(cr[2]);
        if (start !== received) {
          chunks = [];
          received = 0;
          if (start !== 0) throw new TransferRetry('The server sent an unexpected byte range.');
        }
        total = cr[3] !== '*' ? Number(cr[3]) : end + 1;
      } else if (len > 0) {
        total = received + len;
      } else if (total <= 0) {
        total = sizeHint;
      }
      if (!res.body) {
        const blob = await res.blob();
        if (blob.size === 0) throw new TransferRetry('The video file arrived empty.');
        v.progress = 100;
        return blob;
      }
      const reader = res.body.getReader();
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
            paint();
          }
        }
      }
      if (received === 0) throw new TransferRetry('The video file arrived empty.');
      if (total > 0 && received < total) {
        throw new TransferRetry(`The transfer stopped early after ${(received / 1048576).toFixed(1)} MB.`);
      }
      paint();
      return new Blob(chunks, { type: 'video/mp4' });
    } catch (error) {
      if (error instanceof DownloadProblem) throw error;
      if (error instanceof TransferRetry) lastDetail = error.message;
      else if (error instanceof Error && error.message && !/fetch|network|load failed|abort/i.test(error.message)) lastDetail = error.message;
      if (attempt >= maxAttempts - 1) break;
      updateProgressDom(
        total > 0 && received > 0 ? Math.round((received / total) * 100) : -1,
        received > 0 ? 'Connection dropped. Resuming the transfer…' : 'Connection dropped. Trying again…',
      );
      await sleep(700 * (attempt + 1));
    }
  }
  throw new DownloadProblem(
    lastDetail
      ? `The video reached the server, but the transfer to this device stopped (${lastDetail}). Try again on a stable connection.`
      : 'The video reached the server, but the transfer to this device stopped. Try again on a stable connection.',
  );
}

/** Poll a background download job until it finishes or fails. */
async function waitForVideoJob(app: App, jobId: string): Promise<Record<string, unknown>> {
  const deadline = Date.now() + 10 * 60 * 1000;
  let lastMessage = 'YouTube is sending the video to the server…';
  for (;;) {
    if (Date.now() > deadline) {
      throw new DownloadProblem('The download took too long (over 10 minutes). Try a shorter video or try again later.');
    }
    await sleep(1500);
    const res = await videoFetch(`/api/video/job/${encodeURIComponent(jobId)}`, { method: 'GET' }, 20000);
    const { data, text } = await readJsonText(res);
    if (!res.ok) {
      const code = typeof data.error === 'string' ? data.error : '';
      const message = typeof data.message === 'string' && data.message ? data.message : friendlyDownloadError(code, '', res.status, text);
      throw new DownloadProblem(message);
    }
    const status = typeof data.status === 'string' ? data.status : '';
    const message = typeof data.message === 'string' && data.message ? data.message : lastMessage;
    if (message !== lastMessage) {
      lastMessage = message;
      updateProgressDom(-1, message);
    }
    if (status === 'done') {
      const result = data.result && typeof data.result === 'object' && !Array.isArray(data.result) ? (data.result as Record<string, unknown>) : null;
      if (!result) throw new DownloadProblem('The server finished the download but sent no video details. Try again.');
      return result;
    }
    if (status === 'error') {
      const code = typeof data.error === 'string' ? data.error : '';
      throw new DownloadProblem(friendlyDownloadError(code, typeof data.message === 'string' ? data.message : '', 502, text));
    }
  }
}

export interface VideoDownloadRequest {
  url: string;
  title?: string;
  id?: string;
  quality?: '720' | '480' | '360';
}

/** Download one YouTube video and keep it in My videos on this device for offline playback. */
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
  v.libraryMessage = '';
  app.render();
  try {
    const payload = JSON.stringify({ url, quality: req.quality || '720' });
    let data: Record<string, unknown> = {};
    let start: Response;
    try {
      // Start a background job so long downloads do not hit a request timeout.
      start = await videoFetch('/api/video/download/job', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: payload,
      }, 30000);
    } catch (error) {
      if (errorName(error) === 'AbortError') {
        throw new DownloadProblem('The Keystone server did not answer. Check your connection, then try again.');
      }
      throw error;
    }
    const parsed = await readJsonText(start);
    if (start.status === 404) {
      // Older server without the job endpoint: fall back to the single request.
      const res = await videoFetch('/api/video/download', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: payload,
      }, 600000);
      const full = await readJsonText(res);
      if (!res.ok || full.data.ok === false) {
        const code = typeof full.data.error === 'string' ? full.data.error : '';
        throw new DownloadProblem(friendlyDownloadError(code, typeof full.data.message === 'string' ? full.data.message : '', res.status, full.text));
      }
      data = full.data;
    } else {
      if (!start.ok || parsed.data.ok === false) {
        const code = typeof parsed.data.error === 'string' ? parsed.data.error : '';
        throw new DownloadProblem(friendlyDownloadError(code, typeof parsed.data.message === 'string' ? parsed.data.message : '', start.status, parsed.text));
      }
      const jobId = typeof parsed.data.job === 'string' ? parsed.data.job : '';
      if (jobId) {
        v.progress = -1;
        updateProgressDom(-1, typeof parsed.data.message === 'string' && parsed.data.message ? parsed.data.message : 'YouTube is sending the video to the server…');
        data = await waitForVideoJob(app, jobId);
      } else {
        const result = parsed.data.result;
        data = result && typeof result === 'object' && !Array.isArray(result) ? (result as Record<string, unknown>) : parsed.data;
      }
    }
    const id = typeof data.id === 'string' ? data.id : '';
    const title = typeof data.title === 'string' && data.title.trim() ? data.title.trim() : (req.title || 'YouTube video');
    const hasCaptions = Boolean(data.hasCaptions ?? data.has_captions);
    const sizeHint = Number(data.size || 0);
    const fileUrl = typeof data.fileUrl === 'string' && data.fileUrl ? data.fileUrl : `/api/video/file/${encodeURIComponent(id)}`;
    const captionsUrl = typeof data.captionsUrl === 'string' && data.captionsUrl ? data.captionsUrl : '';
    v.downloadTitle = title;
    v.progress = -1;
    updateProgressDom(-1, 'Transferring the video to this device…');
    if (app.ui.route === 'videos') app.render();
    const blob = await fetchVideoBlob(app, fileUrl, sizeHint);
    if (blob.size === 0) throw new DownloadProblem('The video file arrived empty. Try downloading it again.');

    let captions: string | null = null;
    if (hasCaptions && captionsUrl) {
      updateProgressDom(100, 'Saving captions…');
      try {
        const capRes = await videoFetch(captionsUrl, { method: 'GET' }, 20000);
        if (capRes.ok) {
          const text = await capRes.text();
          if (text.trim()) captions = text;
        }
      } catch {
        /* Captions are optional: the video still saves without them. */
      }
    }

    updateProgressDom(100, 'Saving to My videos on this device…');
    const savedMeta: SavedVideo = {
      id: id || `video-${Date.now()}`,
      title,
      filename: typeof data.filename === 'string' && data.filename ? data.filename : `${title}.mp4`,
      size: blob.size,
      mime: 'video/mp4',
      savedAt: Date.now(),
      hasCaptions: Boolean(captions),
      sourceUrl: url,
    };
    try {
      await putSavedVideo(savedMeta, blob, captions);
    } catch (error) {
      const name = errorName(error);
      v.message = name === 'QuotaExceededError'
        ? `This device does not have enough free space to save “${title}” (${(blob.size / 1048576).toFixed(1)} MB). Free up space and try again.`
        : 'Keystone could not save this video on this device, so it cannot play offline here. Check that the app is allowed to store data, then try again.';
      v.ok = false;
      v.downloading = '';
      v.progress = 0;
      app.render();
      return;
    }
    try {
      v.library = await listSavedVideos();
      v.libraryLoaded = true;
      v.libraryError = '';
    } catch {
      /* keep the current list */
    }
    v.downloading = '';
    v.progress = 100;
    v.message = `Saved “${title}” to My videos. It plays offline in Keystone${captions ? ', with English captions' : ''}.`;
    v.ok = true;
    v.libraryMessage = '';
    app.toast('Video saved for offline viewing.', 'success');
    // Open the new video in the in-app player so it is ready to watch.
    await openSavedVideo(app, savedMeta.id);
  } catch (error) {
    const aborted = errorName(error) === 'AbortError';
    v.message = error instanceof DownloadProblem
      ? error.message
      : aborted
        ? 'The download took too long and stopped. Try a shorter video or try again.'
        : 'The download did not finish. YouTube may have blocked this video, or the connection to the Keystone server dropped. Try another video or try again later.';
    v.ok = false;
    v.downloading = '';
    v.progress = 0;
    app.render();
  }
}
