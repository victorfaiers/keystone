import {
  DEFAULT_SPOTIFY_URL, getMusic, TRACKS, trackInfo, spotifyOpenUrl, spotifyPositionLabel,
} from '../music';
import { esc, icon } from '../ui';

/** Last Spotify link error, shown under the Spotify row until the next try. */
let spotifyError = '';
/** Raw text in the Spotify link box while the user is typing or fixing an invalid link. */
let spotifyDraft: string | null = null;

export function setSpotifyError(message: string): void {
  spotifyError = message;
}

export function setSpotifyDraft(value: string | null): void {
  spotifyDraft = value;
}

/** Full soundtrack card for the Study section. */
export function renderMusicPanel(): string {
  const music = getMusic();
  const info = trackInfo(music.track);
  const spotifyActive = music.spotifyPlaying;
  const isDefault = music.spotifyUrl === DEFAULT_SPOTIFY_URL;
  const openUrl = spotifyOpenUrl(spotifyDraft ?? music.spotifyUrl);
  const groups: TrackInfoLike[][] = [
    TRACKS.filter((t) => t.group === 'Calming beats'),
    TRACKS.filter((t) => t.group === 'Weather sounds'),
  ];
  const groupNames = ['Calming beats', 'Weather sounds'];
  const status = spotifyActive
    ? music.spotifyHidden
      ? 'Spotify hidden'
      : music.spotifyCollapsed
        ? 'Spotify playing'
        : 'Spotify player open'
    : music.playing
      ? `Playing · ${info.name}`
      : 'Off';
  return `<section class="music-panel panel" aria-label="Study soundtrack">
    <div class="music-head">
      <div>
        <p class="eyebrow">${icon('music')} Study soundtrack</p>
        <h2>Calm sounds while you work</h2>
      </div>
      <span class="music-status ${music.playing || music.spotifyPlaying ? 'is-on' : ''}">${esc(status)}</span>
    </div>
    <div class="music-controls">
      <button type="button" class="btn btn-primary btn-sm" data-action="music-toggle">${icon(music.playing ? 'pause' : 'play')} ${music.playing ? 'Pause' : 'Play'}</button>
      <label class="music-field">
        <span>Track</span>
        <select class="select select-compact" data-change="music-track" aria-label="Choose a soundtrack">
          ${groups.map((list, i) => `<optgroup label="${esc(groupNames[i])}">${list.map((t) => `<option value="${t.id}" ${t.id === music.track ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</optgroup>`).join('')}
        </select>
      </label>
      <label class="music-field music-volume">
        <span>Volume <em data-music-volume-label>${music.volume}%</em></span>
        <input type="range" min="0" max="100" step="1" value="${music.volume}" data-input="music-volume" aria-label="Music volume" />
      </label>
      <button type="button" class="btn btn-ghost btn-sm" data-action="music-off" ${music.playing || music.spotifyPlaying ? '' : 'disabled'}>${icon('volume-x')} Off</button>
    </div>
    <p class="music-blurb">${icon('info')} <span>${esc(info.blurb)}. Sounds are made on this device and work offline.</span></p>
    <div class="music-spotify">
      <div class="music-spotify-head">
        <span class="music-spotify-label">${icon('music')} Spotify</span>
        <span class="music-spotify-note">${isDefault ? 'Default study playlist' : 'Your playlist'}</span>
        <a class="music-spotify-open" href="${esc(openUrl)}" target="_blank" rel="noopener noreferrer">Open in Spotify ${icon('external-link')}</a>
      </div>
      <div class="music-spotify-row">
        <input class="input" id="music-spotify-url" type="url" inputmode="url" autocomplete="off" spellcheck="false" placeholder="https://open.spotify.com/playlist/…" aria-label="Spotify link" value="${esc(spotifyDraft ?? music.spotifyUrl)}" data-input="music-spotify-url" />
        <button type="button" class="btn btn-secondary btn-sm" data-action="music-spotify-play">${icon('play')} ${spotifyActive ? 'Reload' : 'Play'}</button>
        ${!isDefault ? `<button type="button" class="btn btn-ghost btn-sm" data-action="music-spotify-clear" title="Use the default Keystone study playlist">${icon('rotate-ccw')} Default</button>` : ''}
      </div>
      ${spotifyActive ? `<div class="music-spotify-tools" role="group" aria-label="Spotify player options">
        ${music.spotifyHidden
          ? `<button type="button" class="link-btn small" data-action="music-spotify-show">${icon('eye')} Show player</button>`
          : `<button type="button" class="link-btn small" data-action="music-spotify-collapse">${icon(music.spotifyCollapsed ? 'maximize-2' : 'minus')} ${music.spotifyCollapsed ? 'Expand player' : 'Collapse player'}</button>
             <button type="button" class="link-btn small" data-action="music-spotify-move">${icon('repeat')} Move · ${esc(spotifyPositionLabel())}</button>
             <button type="button" class="link-btn small" data-action="music-spotify-hide">${icon('eye-off')} Hide player</button>`}
      </div>` : ''}
      ${spotifyError ? `<p class="form-error">${icon('circle-alert')} ${esc(spotifyError)}</p>` : ''}
      <p class="field-help music-spotify-hint">${icon('info')} <span>Uses Spotify's embed. Some tracks play as previews here; sign in to Spotify or open in Spotify for full songs. Needs internet.</span></p>
    </div>
  </section>`;
}

type TrackInfoLike = (typeof TRACKS)[number];

/** One-line controls for the flashcard study overlay. */
export function renderMusicMini(): string {
  const music = getMusic();
  const on = music.playing || music.spotifyPlaying;
  const label = music.playing ? 'Pause sound' : music.spotifyPlaying ? (music.spotifyHidden ? 'Spotify hidden' : 'Spotify on') : 'Calm sounds';
  return `<div class="music-mini" role="group" aria-label="Study soundtrack">
    <button type="button" class="btn btn-ghost btn-sm" data-action="music-toggle" aria-label="${music.playing ? 'Pause music' : 'Play music'}">${icon(music.playing ? 'pause' : 'music')} <span>${label}</span></button>
    <select class="select select-compact" data-change="music-track" aria-label="Choose a soundtrack">
      ${TRACKS.map((t) => `<option value="${t.id}" ${t.id === music.track ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}
    </select>
    <button type="button" class="icon-btn subtle" data-action="music-off" aria-label="Turn music off" title="Turn music off" ${on ? '' : 'disabled'}>${icon('volume-x')}</button>
  </div>`;
}
