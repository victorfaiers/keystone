// Videos: a curated library of real GCSE revision videos from YouTube, plus the
// built-in lite video downloader. One video at a time, MP4, saved to the device.

import type { App } from '../app';
import { subjectIds } from '../derive';
import type { RevisionVideo } from '../data/schema';
import { ALL_VIDEOS, VIDEO_CHANNELS } from '../data/videos';
import { esc, icon, plural, tint } from '../ui';
import { loadVideoDownloaderStatus, loadVideoLibrary, savedPlayerSource } from '../videoTools';
import { sectionTabs } from './sectionTabs';
import '../styles/ux-videos.css';

const SUBJECT_ORDER = [
  'english-language', 'english-literature', 'mathematics', 'combined-science', 'biology', 'chemistry', 'physics',
  'history', 'geography', 'spanish', 'religious-studies', 'cambridge-national-it',
];

const FALLBACK_LABELS: Record<string, string> = {
  history: 'History',
  mathematics: 'Maths',
  'english-language': 'English Language',
  'english-literature': 'English Literature',
  biology: 'Biology',
  chemistry: 'Chemistry',
  physics: 'Physics',
  spanish: 'Spanish',
  'cambridge-national-it': 'IT (Cambridge National)',
  'religious-studies': 'Religious Studies',
};

function subjectLabel(app: App, id: string): string {
  return app.catalog.find((s) => s.id === id)?.name || FALLBACK_LABELS[id] || id;
}

function subjectColor(app: App, id: string): string {
  return app.catalog.find((s) => s.id === id)?.color || '#2743e3';
}

function matchesQuery(video: RevisionVideo, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return [video.title, video.channel, video.topic || '', video.note || ''].join(' ').toLowerCase().includes(q);
}

/** Only subjects in the student's profile (Combined Science shows as its three sciences). */
function profileVideoSubjects(app: App): string[] {
  const ids = app.ws.profile ? subjectIds(app.ws.profile) : [];
  const out: string[] = [];
  for (const id of ids) {
    const mapped = id === 'combined-science' ? ['biology', 'chemistry', 'physics'] : [id];
    for (const one of mapped) if (!out.includes(one)) out.push(one);
  }
  return out;
}

function allowedVideoSubjects(app: App): RevisionVideo[] {
  const allowed = new Set(profileVideoSubjects(app));
  return ALL_VIDEOS.filter((v) => allowed.has(v.subjectId));
}

function downloaderPanel(app: App): string {
  const v = app.ui.videos;
  const st = v.status;
  const busy = Boolean(v.downloading);
  let statusHtml = '';
  if (v.statusLoading) {
    statusHtml = `<p class="vid-status is-checking">${icon('loader-circle', 'spin')} Checking the downloader on the Keystone server…</p>`;
  } else if (v.statusError) {
    statusHtml = `<p class="vid-status is-error">${icon('circle-alert')} ${esc(v.statusError)}</p><div class="vid-setup-actions"><button type="button" class="btn btn-ghost btn-sm" data-action="video-status">${icon('refresh-cw')} Check again</button></div>`;
  } else if (st?.available) {
    statusHtml = `<p class="vid-status is-ready">${icon('circle-check')} Downloader ready${st.version ? ` · yt-dlp ${esc(st.version)}` : ''} · ${st.ffmpeg ? 'MP4 up to 720p with sound' : 'MP4 in the best single-file quality (up to 360p with sound)'} · English captions</p>${st.ffmpeg ? '' : `<p class="vid-status-hint">${icon('info')} ffmpeg was not found on the server, so Keystone picks the best ready-made MP4 (usually 360p with sound). To get 720p video with sound, install ffmpeg on the server or set KEYSTONE_FFMPEG to its path.</p>`}`;
  } else {
    statusHtml = `<div class="vid-setup">
      <p class="vid-status is-missing">${icon('download')} The downloader needs the free yt-dlp tool on the Keystone server. ${st?.can_setup ? 'Keystone can install it for you in one click (about 30 MB, internet needed on the server).' : 'Ask the server admin to install yt-dlp.'}</p>
      ${st?.message ? `<p class="vid-status-hint">${icon('info')} ${esc(st.message)}</p>` : ''}
      <div class="vid-setup-actions">
        ${st?.can_setup ? `<button type="button" class="btn btn-primary btn-sm" data-action="video-setup" ${v.setupBusy ? 'disabled' : ''}>${icon(v.setupBusy ? 'loader-circle' : 'download', v.setupBusy ? 'spin' : '')} ${v.setupBusy ? 'Setting up…' : 'Set up downloader'}</button>` : ''}
        <button type="button" class="btn btn-ghost btn-sm" data-action="video-status">${icon('refresh-cw')} Check again</button>
      </div>
    </div>`;
  }
  return `<section class="vid-tool panel" id="video-downloader">
    <div class="vid-tool-head">
      <span class="vid-tool-icon">${icon('download')}</span>
      <div>
        <p class="eyebrow">Built-in tool</p>
        <h2>Video downloader <span class="vid-lite">lite</span></h2>
        <p>Paste one YouTube link and Keystone tries to save that video in <strong>My videos</strong> on this device, with English captions. Watch it offline inside the app. No playlists, no channels, no clutter.</p>
      </div>
    </div>
    <p class="vid-legal vid-warning">${icon('circle-alert')} <span><strong>Some videos may not download.</strong> YouTube blocks some videos or asks the server to prove it is not a robot. If one video fails, try another video or try again later.</span></p>
    ${statusHtml}
    <form class="vid-url-form" data-form="video-custom">
      <label class="vid-url-field">
        <span class="sr-only">YouTube video link</span>
        ${icon('link-2')}
        <input type="url" name="url" data-input="video-url" value="${esc(v.customUrl)}" placeholder="Paste a YouTube video link, e.g. https://www.youtube.com/watch?v=…" autocomplete="off" spellcheck="false" ${busy ? 'disabled' : ''} />
      </label>
      <button type="submit" class="btn btn-primary" ${busy ? 'disabled' : ''}>${icon(busy ? 'loader-circle' : 'download', busy ? 'spin' : '')} ${busy ? 'Downloading…' : 'Download MP4'}</button>
    </form>
    ${busy ? `<div class="vid-progress" role="status" aria-live="polite">
      <div class="vid-progress-head"><strong>${esc(v.downloadTitle)}</strong><span id="video-progress-label">${v.progress > 0 ? `Downloading ${v.progress}%` : v.progress < 0 ? 'Downloading…' : 'Starting download…'}</span></div>
      <div class="vid-progress-track"><span class="vid-progress-fill" id="video-progress-fill" style="width:${v.progress > 0 ? v.progress : 4}%"></span></div>
    </div>` : ''}
    ${v.message ? `<p class="vid-message ${v.ok === true ? 'is-ok' : v.ok === false ? 'is-bad' : ''}">${icon(v.ok === true ? 'circle-check' : v.ok === false ? 'circle-alert' : 'info')} ${esc(v.message)}</p>` : ''}
    <p class="vid-legal">${icon('info')} Download only videos you are allowed to save, for your own revision. Keystone is not affiliated with YouTube or any channel. Downloaded videos stay in the app on this device.</p>
  </section>`;
}

function fileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '';
  if (bytes >= 1073741824) return `${(bytes / 1073741824).toFixed(2)} GB`;
  return `${(bytes / 1048576).toFixed(1)} MB`;
}

function savedDate(ms: number): string {
  if (!ms) return '';
  try {
    return new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  } catch {
    return '';
  }
}

/** My videos: offline library saved on this device, plus the in-app player. */
function savedVideosPanel(app: App): string {
  const v = app.ui.videos;
  const items = v.library;
  const anySaved = items.length > 0;
  let playerHtml = '';
  if (v.playingId) {
    const item = items.find((x) => x.id === v.playingId);
    const source = savedPlayerSource(app);
    if (item && source) {
      playerHtml = `<div class="vid-player-card">
        <div class="vid-player-head">
          <div>
            <p class="eyebrow">${icon('circle-play')} Playing offline</p>
            <h3>${esc(item.title)}</h3>
          </div>
          <div class="vid-player-actions">
            ${item.hasCaptions
              ? `<button type="button" id="saved-video-captions" class="btn btn-ghost btn-sm" data-action="video-captions" aria-pressed="${v.captionsOn}">${icon(v.captionsOn ? 'captions' : 'captions-off')} <span>${v.captionsOn ? 'Captions on' : 'Captions off'}</span></button>`
              : `<span class="vid-no-captions">${icon('captions-off')} No English captions for this video</span>`}
            <button type="button" class="btn btn-secondary btn-sm" data-action="video-player-close">${icon('x')} Close player</button>
          </div>
        </div>
        <video id="saved-video-player" class="vid-player" controls playsinline preload="metadata" src="${source.videoUrl}">
          ${source.trackUrl ? `<track kind="captions" src="${source.trackUrl}" srclang="en" label="English" ${v.captionsOn ? 'default' : ''} />` : ''}
          This app cannot play this video.
        </video>
        <p class="vid-player-note">${icon('hard-drive-download')} Saved on this device. Plays without internet or the Keystone server.</p>
      </div>`;
    } else {
      playerHtml = `<div class="vid-player-card is-loading"><p class="vid-status is-checking">${icon('loader-circle', 'spin')} Opening saved video…</p></div>`;
    }
  }
  const listHtml = anySaved
    ? `<div class="vid-saved-list">${items.map((item) => {
        const playing = v.playingId === item.id;
        return `<article class="vid-saved-item ${playing ? 'is-playing' : ''}">
          <span class="vid-saved-icon">${icon('clapperboard')}</span>
          <div class="vid-saved-main">
            <h3>${esc(item.title)}</h3>
            <p>${fileSize(item.size)}${item.savedAt ? ` · Saved ${savedDate(item.savedAt)}` : ''}${item.hasCaptions ? ` · ${icon('captions')} English captions` : ''}</p>
          </div>
          <div class="vid-saved-actions">
            <button type="button" class="btn btn-primary btn-sm" data-action="video-play" data-id="${esc(item.id)}">${icon('play')} ${playing ? 'Restart' : 'Play offline'}</button>
            <button type="button" class="icon-btn subtle danger-hover" data-action="video-delete" data-id="${esc(item.id)}" aria-label="Delete ${esc(item.title)} from this device" title="Delete from this device">${icon('trash-2')}</button>
          </div>
        </article>`;
      }).join('')}</div>`
    : v.libraryError
      ? `<p class="vid-library-empty is-bad">${icon('circle-alert')} ${esc(v.libraryError)}</p>`
      : v.libraryLoaded
        ? `<p class="vid-library-empty">${icon('hard-drive-download')} No videos saved on this device yet. Download one above and it will appear here. Saved videos play offline, even without internet.</p>`
        : `<p class="vid-library-empty">${icon('loader-circle', 'spin')} Checking saved videos on this device…</p>`;
  return `<section class="vid-library panel" id="my-videos">
    <div class="vid-library-head">
      <div>
        <p class="eyebrow">Offline library</p>
        <h2>${icon('hard-drive-download')} My videos</h2>
        <p>Videos downloaded in Keystone stay on this device. Play them here with captions, even offline.</p>
      </div>
      ${anySaved ? `<span class="vid-head-chip">${icon('circle-check')} ${plural(items.length, 'video')} saved offline</span>` : ''}
    </div>
    ${v.libraryError && anySaved ? `<p class="vid-library-empty is-bad">${icon('circle-alert')} ${esc(v.libraryError)}</p>` : ''}
    ${v.libraryMessage ? `<p class="vid-library-message">${icon('info')} ${esc(v.libraryMessage)}</p>` : ''}
    ${playerHtml}
    ${listHtml}
  </section>`;
}

function videoCard(app: App, video: RevisionVideo): string {
  const v = app.ui.videos;
  const busy = v.downloading === video.id;
  const color = subjectColor(app, video.subjectId);
  const thumb = video.kind === 'video' && video.youtubeId
    ? `<img class="vid-thumb" src="https://i.ytimg.com/vi/${esc(video.youtubeId)}/hqdefault.jpg" alt="" loading="lazy" referrerpolicy="no-referrer" />`
    : '';
  const badge = video.kind === 'playlist' ? `<span class="vid-kind is-playlist">${icon('list')} Playlist</span>` : `<span class="vid-kind">${icon('play')} Video${video.minutes ? ` · ${video.minutes} min` : ''}</span>`;
  return `<article class="vid-card" style="--subj:${color};--subj-tint:${tint(color, 0.1)}">
    <a class="vid-thumb-wrap" href="${esc(video.url)}" target="_blank" rel="noopener noreferrer" aria-label="Watch ${esc(video.title)} on YouTube">
      ${thumb}
      ${thumb ? '' : `<span class="vid-thumb-fallback">${icon(video.kind === 'playlist' ? 'list' : 'clapperboard')}</span>`}
      <span class="vid-play">${icon('play')}</span>
    </a>
    <div class="vid-card-body">
      <div class="vid-card-top">${badge}<span class="vid-channel">${esc(video.channel)}</span></div>
      <h3>${esc(video.title)}</h3>
      ${video.topic ? `<p class="vid-topic">${esc(subjectLabel(app, video.subjectId))} · ${esc(video.topic)}</p>` : ''}
      ${video.note ? `<p class="vid-note">${esc(video.note)}</p>` : ''}
      <div class="vid-actions">
        <a class="btn btn-secondary btn-sm" href="${esc(video.url)}" target="_blank" rel="noopener noreferrer">${icon('external-link')} Watch on YouTube</a>
        ${video.kind === 'video' ? `<button type="button" class="btn btn-primary btn-sm" data-action="video-download" data-id="${esc(video.id)}" data-url="${esc(video.youtubeId ? `https://www.youtube.com/watch?v=${video.youtubeId}` : video.url)}" data-title="${esc(video.title)}" ${v.downloading ? 'disabled' : ''}>${icon(busy ? 'loader-circle' : 'download', busy ? 'spin' : '')} ${busy ? 'Downloading…' : 'Download MP4'}</button>` : ''}
        ${video.koId ? `<button type="button" class="btn btn-ghost btn-sm" data-action="ko-sheet" data-id="${esc(video.koId)}">${icon('book-open')} Open organiser</button>` : ''}
      </div>
    </div>
  </article>`;
}

export function renderVideos(app: App): string {
  const state = app.ui.videos;
  // Ask the server once whether the downloader is ready (deferred, so rendering stays pure).
  if (!state.status && !state.statusLoading && !state.statusError) {
    setTimeout(() => void loadVideoDownloaderStatus(app), 0);
  }
  // Read the saved-video list from this device once (deferred for the same reason).
  if (!state.libraryLoaded) {
    setTimeout(() => void loadVideoLibrary(app), 0);
  }
  const mineVideos = allowedVideoSubjects(app);
  const present = SUBJECT_ORDER.filter((id) => mineVideos.some((v) => v.subjectId === id));
  if (state.subjectId !== 'all' && !present.includes(state.subjectId)) state.subjectId = 'all';
  const list = mineVideos
    .filter((v) => state.subjectId === 'all' || v.subjectId === state.subjectId)
    .filter((v) => matchesQuery(v, state.query));
  const grouped = present
    .map((id) => ({ id, label: subjectLabel(app, id), color: subjectColor(app, id), items: list.filter((v) => v.subjectId === id) }))
    .filter((g) => g.items.length > 0);
  const totalVideos = mineVideos.filter((v) => v.kind === 'video').length;
  const totalPlaylists = mineVideos.filter((v) => v.kind === 'playlist').length;
  const searching = state.query.trim().length > 0;

  return `<div class="view videos-view">
    <header class="view-head">
      <div>
        <p class="eyebrow">Watch &amp; download</p>
        <h1 class="view-title">Revision videos</h1>
        <p class="view-sub">${plural(totalVideos, 'curated video')} and ${plural(totalPlaylists, 'playlist')} from trusted GCSE channels. Watch on YouTube, or save one video to My videos to revise offline in the app.</p>
      </div>
      <div class="head-actions">
        <span class="vid-head-chip">${icon('clapperboard')} Only the subjects in your profile</span>
      </div>
    </header>
    ${sectionTabs(app, 'videos')}
    ${savedVideosPanel(app)}
    ${downloaderPanel(app)}
    <div class="vid-filter-bar">
      <label class="ko-search vid-search">
        <span class="ko-search-icon">${icon('search')}</span>
        <input type="search" id="vid-query" data-input="video-query" value="${esc(state.query)}" placeholder="Search videos — try “Weimar”, “Macbeth”, “rates of reaction”…" aria-label="Search revision videos" autocomplete="off" />
        ${state.query ? `<button type="button" class="ko-search-clear" data-action="video-clear-query" aria-label="Clear search">${icon('x')}</button>` : ''}
      </label>
      <div class="ko-subjects" role="tablist" aria-label="Filter videos by subject">
        <button type="button" class="chip ${state.subjectId === 'all' ? 'is-active' : ''}" data-action="video-subject" data-id="all" aria-pressed="${state.subjectId === 'all'}">All <b>${mineVideos.length}</b></button>
        ${present.map((id) => `<button type="button" class="chip ${state.subjectId === id ? 'is-active' : ''}" data-action="video-subject" data-id="${id}" aria-pressed="${state.subjectId === id}">${esc(subjectLabel(app, id))} <b>${mineVideos.filter((v) => v.subjectId === id).length}</b></button>`).join('')}
      </div>
    </div>
    <p class="ko-result-count" aria-live="polite">${searching ? `${plural(list.length, 'result')} for “${esc(state.query.trim())}”` : `${plural(list.length, 'video or playlist')} shown`}</p>
    ${grouped.length === 0 ? `<div class="empty-state compact">${icon('search')}<h3>No videos match “${esc(state.query.trim())}”</h3><p>Try a key word from your revision, or paste a YouTube link in the downloader above.</p><div class="empty-actions"><button type="button" class="btn btn-secondary btn-sm" data-action="video-clear-query">Clear search</button></div></div>` : ''}
    ${grouped.map((g) => `<section class="vid-group" style="--subj:${g.color};--subj-tint:${tint(g.color, 0.09)}">
      <header class="vid-group-head"><h2>${esc(g.label)}</h2><span>${plural(g.items.length, 'video or playlist')}</span></header>
      <div class="vid-grid">${g.items.map((v) => videoCard(app, v)).join('')}</div>
    </section>`).join('')}
    <section class="vid-channels panel">
      <h2>${icon('users')} Trusted channels</h2>
      <p>Free GCSE revision channels that Keystone links to. Subscribing to them is free and supports the teachers who make these videos.</p>
      <div class="vid-channel-grid">
        ${VIDEO_CHANNELS.map((c) => `<a class="vid-channel-card" href="${esc(c.url)}" target="_blank" rel="noopener noreferrer"><strong>${esc(c.name)} ${icon('external-link')}</strong><small>${esc(c.note)}</small></a>`).join('')}
      </div>
    </section>
  </div>`;
}
