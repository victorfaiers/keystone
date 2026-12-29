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

/** Client-side messages for failures that never reached the server. The server sends full messages itself. */
function friendlyDownloadError(code: string, serverMessage: string, status: number): string {
  if (serverMessage) return serverMessage;
  if (code === 'missing_ytdlp') return 'The downloader is not set up yet. Use “Set up downloader” above, then try again.';
  if (code === 'invalid_url') return 'That link is not a YouTube video link. Paste a link like https://www.youtube.com/watch?v=…';
  if (code === 'playlist') return 'That is a playlist link. Open the playlist on YouTube and paste the link of the one video you want.';
  if (code === 'busy') return 'The downloader is already saving two videos. Wait for one to finish, then try again.';
  if (code === 'timeout') return 'The video took too long to download (over 5 minutes). Try a shorter video or check the server connection.';
  if (code === 'unavailable') return 'YouTube did not allow this video to be downloaded (it may be private, age-restricted or region-locked). Try another video.';
  if (status === 413) return 'That video is larger than 500 MB, which is too big to save in the app. Try a shorter video.';
  return 'The video could not be downloaded. Try again in a moment.';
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
    const res = await videoFetch('/api/video/download', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ url, quality: req.quality || '720' }),
    }, 0);
    const data = await readJson(res);
    if (!res.ok || data.ok === false) {
      const code = typeof data.error === 'string' ? data.error : '';
      v.message = friendlyDownloadError(code, typeof data.message === 'string' ? data.message : '', res.status);
      v.ok = false;
      v.downloading = '';
      v.progress = 0;
      app.render();
      return;
    }
    const id = typeof data.id === 'string' ? data.id : '';
    const title = typeof data.title === 'string' && data.title.trim() ? data.title.trim() : (req.title || 'YouTube video');
    const hasCaptions = Boolean(data.hasCaptions ?? data.has_captions);
    const sizeHint = Number(data.size || 0);
    const fileUrl = typeof data.fileUrl === 'string' && data.fileUrl ? data.fileUrl : `/api/video/file/${encodeURIComponent(id)}`;
    const captionsUrl = typeof data.captionsUrl === 'string' && data.captionsUrl ? data.captionsUrl : '';
    v.downloadTitle = title;
    v.progress = -1;
    updateProgressDom(-1, 'YouTube is sending the video to the server…');
    if (app.ui.route === 'videos') app.render();

    updateProgressDom(-1, 'Transferring the video to this device…');
    const fileRes = await videoFetch(fileUrl, { method: 'GET' }, 0);
    if (!fileRes.ok) {
      const failure = await readJson(fileRes);
      v.message = failure.message ? String(failure.message) : 'The video downloaded on the server but could not be sent to this device. Try again.';
      v.ok = false;
      v.downloading = '';
      v.progress = 0;
      app.render();
      return;
    }
    const total = Number(fileRes.headers.get('content-length') || 0) || sizeHint;
    let blob: Blob;
    if (fileRes.body) {
      const reader = fileRes.body.getReader();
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
            updateProgressDom(
              pct < 0 ? -1 : pct,
              pct < 0
                ? `Transferring ${(received / 1048576).toFixed(1)} MB…`
                : `Transferring ${pct}% · ${(received / 1048576).toFixed(1)} of ${(total / 1048576).toFixed(1)} MB`,
            );
          }
        }
      }
      blob = new Blob(chunks, { type: 'video/mp4' });
    } else {
      blob = await fileRes.blob();
    }
    if (blob.size === 0) {
      v.message = 'The video file arrived empty. Try downloading it again.';
      v.ok = false;
      v.downloading = '';
      v.progress = 0;
      app.render();
      return;
    }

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
    v.message = aborted
      ? 'The download took too long and stopped. Try a shorter video or try again.'
      : 'The download failed. Check your connection to the Keystone server and try again.';
    v.ok = false;
    v.downloading = '';
    v.progress = 0;
    app.render();
  }
}
