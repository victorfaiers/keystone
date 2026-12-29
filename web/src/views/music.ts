import { getMusic, TRACKS, trackInfo, spotifyEmbedUrl, spotifySearchUrl } from '../music';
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
  const spotifyReady = Boolean(spotifyEmbedUrl(music.spotifyUrl));
  const groups: TrackInfoLike[][] = [
    TRACKS.filter((t) => t.group === 'Calming beats'),
    TRACKS.filter((t) => t.group === 'Weather sounds'),
  ];
  const groupNames = ['Calming beats', 'Weather sounds'];
  const status = music.spotifyPlaying
    ? 'Spotify player open'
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
        <strong>Prefer Spotify?</strong>
        <span>Paste a public playlist, album or track link. It plays in a small player in the corner, so you can keep revising.</span>
      </div>
      <div class="music-spotify-row">
        <input class="input" id="music-spotify-url" type="url" inputmode="url" autocomplete="off" spellcheck="false" placeholder="https://open.spotify.com/playlist/…" aria-label="Spotify link" value="${esc(spotifyDraft ?? music.spotifyUrl)}" data-input="music-spotify-url" />
        <button type="button" class="btn btn-secondary btn-sm" data-action="music-spotify-play">${icon('play')} ${music.spotifyPlaying ? 'Reload Spotify' : 'Play on Spotify'}</button>
        ${music.spotifyUrl ? `<button type="button" class="btn btn-ghost btn-sm" data-action="music-spotify-clear">${icon('x')} Clear</button>` : ''}
        <a class="btn btn-ghost btn-sm" href="${spotifySearchUrl()}" target="_blank" rel="noopener">Find music on Spotify ${icon('external-link')}</a>
      </div>
      ${spotifyError ? `<p class="form-error">${icon('circle-alert')} ${esc(spotifyError)}</p>` : ''}
      ${music.spotifyPlaying && spotifyReady ? `<p class="field-help">${icon('music')} <span>Spotify is open in the corner player. Use its controls to play or pause, or <button type="button" class="link-btn small" data-action="music-spotify-stop">close Spotify</button> to go back to built-in sounds.</span></p>` : ''}
      ${!spotifyReady ? `<p class="field-help">${icon('info')} <span>Spotify playback needs the internet. Without it, the built-in sounds above still work.</span></p>` : ''}
    </div>
  </section>`;
}

type TrackInfoLike = (typeof TRACKS)[number];

/** One-line controls for the flashcard study overlay. */
export function renderMusicMini(): string {
  const music = getMusic();
  const on = music.playing || music.spotifyPlaying;
  return `<div class="music-mini" role="group" aria-label="Study soundtrack">
    <button type="button" class="btn btn-ghost btn-sm" data-action="music-toggle" aria-label="${music.playing ? 'Pause music' : 'Play music'}">${icon(music.playing ? 'pause' : 'music')} <span>${music.playing ? 'Pause sound' : music.spotifyPlaying ? 'Spotify on' : 'Calm sounds'}</span></button>
    <select class="select select-compact" data-change="music-track" aria-label="Choose a soundtrack">
      ${TRACKS.map((t) => `<option value="${t.id}" ${t.id === music.track ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}
    </select>
    <button type="button" class="icon-btn subtle" data-action="music-off" aria-label="Turn music off" title="Turn music off" ${on ? '' : 'disabled'}>${icon('volume-x')}</button>
  </div>`;
}
