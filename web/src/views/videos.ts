// Videos: a curated library of real GCSE revision videos from YouTube, plus the
// built-in lite video downloader. One video at a time, MP4, saved to the device.

import type { App } from '../app';
import type { RevisionVideo } from '../data/schema';
import { ALL_VIDEOS, VIDEO_CHANNELS } from '../data/videos';
import { esc, icon, plural, tint } from '../ui';
import { loadVideoDownloaderStatus } from '../videoTools';
import { sectionTabs } from './sectionTabs';

const SUBJECT_ORDER = [
  'history', 'mathematics', 'english-language', 'english-literature', 'biology', 'chemistry', 'physics',
  'spanish', 'cambridge-national-it', 'religious-studies',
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

function downloaderPanel(app: App): string {
  const v = app.ui.videos;
  const st = v.status;
  const busy = Boolean(v.downloading);
  let statusHtml = '';
  if (v.statusLoading) {
    statusHtml = `<p class="vid-status is-checking">${icon('loader-circle', 'spin')} Checking the downloader on your server…</p>`;
  } else if (v.statusError) {
    statusHtml = `<p class="vid-status is-error">${icon('circle-alert')} ${esc(v.statusError)}</p><div class="vid-setup-actions"><button type="button" class="btn btn-ghost btn-sm" data-action="video-status">${icon('refresh-cw')} Check again</button></div>`;
  } else if (st?.available) {
    statusHtml = `<p class="vid-status is-ready">${icon('circle-check')} Downloader ready${st.version ? ` · yt-dlp ${esc(st.version)}` : ''} · ${st.ffmpeg ? 'MP4 up to 720p with sound' : 'MP4 in the best single-file quality (up to 360p with sound)'}</p>${st.ffmpeg ? '' : `<p class="vid-status-hint">${icon('info')} For 720p video with sound, ask the server admin to install ffmpeg. Without it, the downloader picks the best ready-made MP4 (usually 360p).</p>`}`;
  } else {
    statusHtml = `<div class="vid-setup">
      <p class="vid-status is-missing">${icon('download')} The downloader needs the free yt-dlp tool on your server. ${st?.can_setup ? 'Keystone can install it for you in one click (about 30 MB, internet needed on the server).' : 'Ask the server admin to install yt-dlp.'}</p>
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
        <p>Paste one YouTube link and Keystone saves that one video as an MP4 you can watch offline. No playlists, no channels, no clutter.</p>
      </div>
    </div>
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
      <div class="vid-progress-head"><strong>${esc(v.downloadTitle)}</strong><span id="video-progress-label">${v.progress > 0 ? `Downloading ${v.progress}%` : 'Starting download…'}</span></div>
      <div class="vid-progress-track"><span class="vid-progress-fill" id="video-progress-fill" style="width:${v.progress > 0 ? v.progress : 4}%"></span></div>
    </div>` : ''}
    ${v.message ? `<p class="vid-message ${v.ok === true ? 'is-ok' : v.ok === false ? 'is-bad' : ''}">${icon(v.ok === true ? 'circle-check' : v.ok === false ? 'circle-alert' : 'info')} ${esc(v.message)}</p>` : ''}
    <p class="vid-legal">${icon('info')} Download only videos you are allowed to save, for your own revision. Keystone is not affiliated with YouTube or any channel. Downloaded videos stay on this device.</p>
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
  const present = SUBJECT_ORDER.filter((id) => ALL_VIDEOS.some((v) => v.subjectId === id));
  if (state.subjectId !== 'all' && !present.includes(state.subjectId)) state.subjectId = 'all';
  const list = ALL_VIDEOS
    .filter((v) => state.subjectId === 'all' || v.subjectId === state.subjectId)
    .filter((v) => matchesQuery(v, state.query));
  const grouped = present
    .map((id) => ({ id, label: subjectLabel(app, id), color: subjectColor(app, id), items: list.filter((v) => v.subjectId === id) }))
    .filter((g) => g.items.length > 0);
  const totalVideos = ALL_VIDEOS.filter((v) => v.kind === 'video').length;
  const totalPlaylists = ALL_VIDEOS.filter((v) => v.kind === 'playlist').length;
  const searching = state.query.trim().length > 0;

  return `<div class="view videos-view">
    <header class="view-head">
      <div>
        <p class="eyebrow">Watch &amp; download</p>
        <h1 class="view-title">Revision videos</h1>
        <p class="view-sub">${plural(totalVideos, 'curated video')} and ${plural(totalPlaylists, 'playlist')} from trusted GCSE channels. Watch on YouTube, or download one video as an MP4 to revise offline.</p>
      </div>
      <div class="head-actions">
        <span class="vid-head-chip">${icon('clapperboard')} History first · core subjects · options</span>
      </div>
    </header>
    ${sectionTabs(app, 'videos')}
    ${downloaderPanel(app)}
    <div class="vid-filter-bar">
      <label class="ko-search vid-search">
        <span class="ko-search-icon">${icon('search')}</span>
        <input type="search" id="vid-query" data-input="video-query" value="${esc(state.query)}" placeholder="Search videos — try “Weimar”, “Macbeth”, “rates of reaction”…" aria-label="Search revision videos" autocomplete="off" />
        ${state.query ? `<button type="button" class="ko-search-clear" data-action="video-clear-query" aria-label="Clear search">${icon('x')}</button>` : ''}
      </label>
      <div class="ko-subjects" role="tablist" aria-label="Filter videos by subject">
        <button type="button" class="chip ${state.subjectId === 'all' ? 'is-active' : ''}" data-action="video-subject" data-id="all" aria-pressed="${state.subjectId === 'all'}">All <b>${ALL_VIDEOS.length}</b></button>
        ${present.map((id) => `<button type="button" class="chip ${state.subjectId === id ? 'is-active' : ''}" data-action="video-subject" data-id="${id}" aria-pressed="${state.subjectId === id}">${esc(subjectLabel(app, id))} <b>${ALL_VIDEOS.filter((v) => v.subjectId === id).length}</b></button>`).join('')}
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
