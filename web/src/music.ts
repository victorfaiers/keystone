// Study soundtrack: calming generative beats and ASMR weather sounds made in the
// browser with the Web Audio API (no downloads, works offline), plus optional
// Spotify playback through a pasted playlist, album or track link.

export type TrackId = 'lofi' | 'piano' | 'rain' | 'storm' | 'ocean' | 'fire' | 'wind';

export interface TrackInfo {
  id: TrackId;
  name: string;
  group: 'Calming beats' | 'Weather sounds';
  blurb: string;
}

export const TRACKS: TrackInfo[] = [
  { id: 'lofi', name: 'Calm beats', group: 'Calming beats', blurb: 'Soft lo-fi chords, gentle kick and warm hiss' },
  { id: 'piano', name: 'Weightless piano', group: 'Calming beats', blurb: 'Slow, quiet arpeggios with a soft pad' },
  { id: 'rain', name: 'Rain on the window', group: 'Weather sounds', blurb: 'Steady rain with light droplets' },
  { id: 'storm', name: 'Thunderstorm', group: 'Weather sounds', blurb: 'Rain with distant low thunder' },
  { id: 'ocean', name: 'Ocean waves', group: 'Weather sounds', blurb: 'Slow waves rolling onto a beach' },
  { id: 'fire', name: 'Crackling fire', group: 'Weather sounds', blurb: 'Warm hiss with soft crackles' },
  { id: 'wind', name: 'Wind in the trees', group: 'Weather sounds', blurb: 'Low, slow gusts of wind' },
];

export const MUSIC_KEY = 'keystone.music.v1';

/** The app registers a render callback so the corner player's own controls keep the music panel in sync. */
let musicChangeListener: (() => void) | null = null;
export function setMusicChangeListener(listener: (() => void) | null): void {
  musicChangeListener = listener;
}
function notifyMusicChange(): void {
  try {
    musicChangeListener?.();
  } catch {
    /* ignore */
  }
}

/** Default Spotify playlist (used until the student pastes a different public link). */
export const DEFAULT_SPOTIFY_URL = 'https://open.spotify.com/playlist/37i9dQZF1DWVceT0UosQME?si=chsMNgkySzunUADm-05v1w';

export type SpotifyPosition = 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left';
export const SPOTIFY_POSITIONS: SpotifyPosition[] = ['bottom-right', 'bottom-left', 'top-right', 'top-left'];

export interface MusicState {
  /** Built-in sound is playing right now. */
  playing: boolean;
  track: TrackId;
  /** 0–100. */
  volume: number;
  /** Saved Spotify playlist, album or track link. Always a usable link (default when none saved). */
  spotifyUrl: string;
  /** The Spotify embed is active (or paused by the user). Kept true while the player is hidden so Show can resume it. */
  spotifyPlaying: boolean;
  /** The corner player is collapsed to a slim bar. */
  spotifyCollapsed: boolean;
  /** The student hid the corner player. The music panel can show it again. */
  spotifyHidden: boolean;
  /** Corner where the small player sits. */
  spotifyPosition: SpotifyPosition;
}

const DEFAULT_STATE: MusicState = {
  playing: false,
  track: 'lofi',
  volume: 55,
  spotifyUrl: DEFAULT_SPOTIFY_URL,
  spotifyPlaying: false,
  spotifyCollapsed: false,
  spotifyHidden: false,
  spotifyPosition: 'bottom-right',
};

export function loadMusic(): MusicState {
  try {
    const raw = localStorage.getItem(MUSIC_KEY);
    if (!raw) return { ...DEFAULT_STATE };
    const parsed = JSON.parse(raw) as Partial<MusicState>;
    const track = TRACKS.some((t) => t.id === parsed.track) ? (parsed.track as TrackId) : DEFAULT_STATE.track;
    const volume = Number.isFinite(Number(parsed.volume)) ? Math.max(0, Math.min(100, Math.round(Number(parsed.volume)))) : DEFAULT_STATE.volume;
    // Older versions saved an empty link when Spotify was never used: use the default playlist.
    const savedUrl = typeof parsed.spotifyUrl === 'string' ? parsed.spotifyUrl.trim() : '';
    const spotifyUrl = savedUrl && spotifyEmbedUrl(savedUrl) ? savedUrl : DEFAULT_SPOTIFY_URL;
    const position = SPOTIFY_POSITIONS.includes(parsed.spotifyPosition as SpotifyPosition)
      ? (parsed.spotifyPosition as SpotifyPosition)
      : DEFAULT_STATE.spotifyPosition;
    return {
      // Audio needs a tap or click, so a reload starts quiet with the saved choices kept.
      playing: false,
      track,
      volume,
      spotifyUrl,
      spotifyPlaying: false,
      spotifyCollapsed: Boolean(parsed.spotifyCollapsed),
      spotifyHidden: false,
      spotifyPosition: position,
    };
  } catch {
    return { ...DEFAULT_STATE };
  }
}

let state: MusicState = loadMusic();

export function getMusic(): MusicState {
  return state;
}

function saveMusic(): void {
  try {
    localStorage.setItem(MUSIC_KEY, JSON.stringify({ ...state, playing: false, spotifyPlaying: false }));
  } catch {
    /* storage blocked: the music still plays for this session */
  }
}

export function trackInfo(id: TrackId): TrackInfo {
  return TRACKS.find((t) => t.id === id) || TRACKS[0];
}

// ----------------------------- Spotify links -----------------------------

const SPOTIFY_KINDS = ['playlist', 'album', 'track', 'artist', 'show', 'episode'];

/** The link the Spotify controls should use: the saved link, or the default playlist. */
export function effectiveSpotifyUrl(): string {
  const value = state.spotifyUrl.trim();
  return value && spotifyEmbedUrl(value) ? value : DEFAULT_SPOTIFY_URL;
}

/** True while the student has not replaced the built-in playlist. */
export function spotifyIsDefault(): boolean {
  return effectiveSpotifyUrl() === DEFAULT_SPOTIFY_URL;
}

/** Open.spotify.com link for the saved (or default) playlist, for full playback in Spotify. */
export function spotifyOpenUrl(input?: string): string {
  const raw = (input ?? effectiveSpotifyUrl()).trim();
  const value = raw || DEFAULT_SPOTIFY_URL;
  const uri = /^spotify:(playlist|album|track|artist|show|episode):([A-Za-z0-9]{10,40})$/.exec(value);
  if (uri) return `https://open.spotify.com/${uri[1]}/${uri[2]}`;
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    if ((host === 'open.spotify.com' || host === 'play.spotify.com') && spotifyEmbedUrl(value)) {
      const parts = url.pathname.split('/').filter(Boolean);
      const cleaned = parts[0]?.startsWith('intl-') ? parts.slice(1) : parts;
      return `https://open.spotify.com/${cleaned.join('/')}`;
    }
  } catch {
    /* fall through to the default */
  }
  return DEFAULT_SPOTIFY_URL;
}

/** Turn a pasted open.spotify.com link or spotify: URI into an embed URL. An empty link uses the default playlist. */
export function spotifyEmbedUrl(input: string): string | null {
  const value = input.trim() || DEFAULT_SPOTIFY_URL;
  const uri = /^spotify:(playlist|album|track|artist|show|episode):([A-Za-z0-9]{10,40})$/.exec(value);
  if (uri) return `https://open.spotify.com/embed/${uri[1]}/${uri[2]}?utm_source=generator&theme=0`;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:') return null;
  const host = url.hostname.toLowerCase();
  if (host !== 'open.spotify.com' && host !== 'play.spotify.com') return null;
  const parts = url.pathname.split('/').filter(Boolean);
  // Links may start with a locale segment such as /intl-gb/.
  const cleaned = parts[0]?.startsWith('intl-') ? parts.slice(1) : parts;
  const kind = cleaned[0];
  const id = cleaned[1] || '';
  if (!kind || !SPOTIFY_KINDS.includes(kind) || !/^[A-Za-z0-9]{10,40}$/.test(id)) return null;
  return `https://open.spotify.com/embed/${kind}/${id}?utm_source=generator&theme=0`;
}

export function spotifySearchUrl(): string {
  return 'https://open.spotify.com/search/calming%20study%20beats%20rain';
}

// ----------------------------- audio engine -----------------------------

const clamp01 = (n: number) => Math.max(0, Math.min(1, n));

function gainFor(volume: number): number {
  return Math.pow(clamp01(volume / 100), 1.6) * 0.95;
}

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let stopCurrent: (() => void) | null = null;
let spotifyHost: HTMLDivElement | null = null;

function audioContext(): AudioContext | null {
  if (ctx) return ctx;
  try {
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
    master = ctx.createGain();
    master.gain.value = gainFor(state.volume);
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.ratio.value = 3;
    master.connect(comp);
    comp.connect(ctx.destination);
    return ctx;
  } catch {
    return null;
  }
}

const noiseCache = new Map<string, AudioBuffer>();

function noiseBuffer(c: AudioContext, kind: 'white' | 'brown' | 'pink'): AudioBuffer {
  const key = `${kind}-${c.sampleRate}`;
  const cached = noiseCache.get(key);
  if (cached) return cached;
  const seconds = 5;
  const length = Math.floor(c.sampleRate * seconds);
  const buffer = c.createBuffer(2, length, c.sampleRate);
  for (let channel = 0; channel < 2; channel += 1) {
    const data = buffer.getChannelData(channel);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let brown = 0;
    for (let i = 0; i < length; i += 1) {
      const white = Math.random() * 2 - 1;
      if (kind === 'white') {
        data[i] = white;
      } else if (kind === 'brown') {
        brown = (brown + 0.02 * white) / 1.02;
        data[i] = brown * 3.2;
      } else {
        // Paul Kellet's economy pink-noise filter.
        b0 = 0.99765 * b0 + white * 0.099046;
        b1 = 0.963 * b1 + white * 0.2965164;
        b2 = 0.57 * b2 + white * 1.0526913;
        data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.18;
      }
    }
  }
  noiseCache.set(key, buffer);
  return buffer;
}

function midi(note: number): number {
  return 440 * Math.pow(2, (note - 69) / 12);
}

interface Bus {
  c: AudioContext;
  out: GainNode;
  timers: number[];
  sources: AudioScheduledSourceNode[];
  live: boolean;
}

function makeBus(c: AudioContext, filterFreq?: number): Bus {
  const out = c.createGain();
  out.gain.value = 1;
  if (filterFreq) {
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 0.4;
    out.connect(filter);
    filter.connect(master!);
  } else {
    out.connect(master!);
  }
  return { c, out, timers: [], sources: [], live: true };
}

function noiseLayer(
  bus: Bus,
  kind: 'white' | 'brown' | 'pink',
  gain: number,
  filters: { type: BiquadFilterType; freq: number; q?: number }[],
): { gainNode: GainNode; filterNodes: BiquadFilterNode[]; source: AudioBufferSourceNode } {
  const c = bus.c;
  const source = c.createBufferSource();
  source.buffer = noiseBuffer(c, kind);
  source.loop = true;
  let node: AudioNode = source;
  const filterNodes: BiquadFilterNode[] = [];
  for (const f of filters) {
    const filter = c.createBiquadFilter();
    filter.type = f.type;
    filter.frequency.value = f.freq;
    filter.Q.value = f.q ?? 0.7;
    node.connect(filter);
    node = filter;
    filterNodes.push(filter);
  }
  const gainNode = c.createGain();
  gainNode.gain.value = gain;
  node.connect(gainNode);
  gainNode.connect(bus.out);
  source.start(0);
  bus.sources.push(source);
  return { gainNode, filterNodes, source };
}

function slowLfo(bus: Bus, param: AudioParam, freq: number, depth: number, center: number): void {
  const c = bus.c;
  param.value = center;
  const osc = c.createOscillator();
  osc.type = 'sine';
  osc.frequency.value = freq;
  const amp = c.createGain();
  amp.gain.value = depth;
  osc.connect(amp);
  amp.connect(param);
  osc.start(0);
  bus.sources.push(osc);
}

function envelope(c: AudioContext, param: AudioParam, start: number, attack: number, peak: number, hold: number, release: number): void {
  param.cancelScheduledValues(start);
  param.setValueAtTime(0.0001, start);
  param.exponentialRampToValueAtTime(Math.max(0.0002, peak), start + Math.max(0.005, attack));
  param.setValueAtTime(Math.max(0.0002, peak), start + attack + hold);
  param.exponentialRampToValueAtTime(0.0001, start + attack + hold + Math.max(0.02, release));
}

function tone(
  c: AudioContext,
  dest: AudioNode,
  type: OscillatorType,
  freq: number,
  start: number,
  attack: number,
  hold: number,
  release: number,
  peak: number,
  detune = 0,
): void {
  const osc = c.createOscillator();
  osc.type = type;
  osc.frequency.value = freq;
  osc.detune.value = detune;
  const g = c.createGain();
  envelope(c, g.gain, start, attack, peak, hold, release);
  osc.connect(g);
  g.connect(dest);
  osc.start(start);
  osc.stop(start + attack + hold + release + 0.05);
}

function noiseBurst(c: AudioContext, dest: AudioNode, start: number, decay: number, peak: number, filterType: BiquadFilterType, freq: number, q = 1): void {
  const src = c.createBufferSource();
  src.buffer = noiseBuffer(c, 'white');
  const filter = c.createBiquadFilter();
  filter.type = filterType;
  filter.frequency.value = freq;
  filter.Q.value = q;
  const g = c.createGain();
  envelope(c, g.gain, start, 0.004, peak, 0, decay);
  src.connect(filter);
  filter.connect(g);
  g.connect(dest);
  src.start(start, Math.random() * 2);
  src.stop(start + decay + 0.08);
}

function stopBus(bus: Bus): void {
  bus.live = false;
  for (const t of bus.timers) window.clearInterval(t);
  for (const s of bus.sources) {
    try {
      s.stop();
    } catch {
      /* already stopped */
    }
  }
  try {
    bus.out.disconnect();
  } catch {
    /* ignore */
  }
}

// ----- weather tracks -----

function startRain(c: AudioContext, heavy = false): () => void {
  const bus = makeBus(c);
  noiseLayer(bus, 'white', heavy ? 0.4 : 0.3, [{ type: 'highpass', freq: 500 }, { type: 'lowpass', freq: 3200, q: 0.4 }]);
  noiseLayer(bus, 'pink', heavy ? 0.6 : 0.45, [{ type: 'lowpass', freq: 700, q: 0.5 }]);
  const shimmer = bus.c.createGain();
  shimmer.gain.value = 1;
  shimmer.connect(bus.out);
  const dropTimer = window.setInterval(() => {
    if (!bus.live) return;
    const count = Math.random() < (heavy ? 0.75 : 0.45) ? (heavy ? 3 : 2) : 1;
    for (let i = 0; i < count; i += 1) {
      if (Math.random() > 0.55) continue;
      const t = c.currentTime + 0.02 + Math.random() * 0.08;
      // A tiny pitched "plink" for a drop hitting glass.
      tone(c, shimmer, 'sine', 900 + Math.random() * 1600, t, 0.004, 0, 0.05 + Math.random() * 0.05, 0.02 + Math.random() * 0.025, Math.random() * 300);
    }
  }, 260);
  bus.timers.push(dropTimer);
  return () => stopBus(bus);
}

function startStorm(c: AudioContext): () => void {
  const bus = makeBus(c);
  noiseLayer(bus, 'white', 0.3, [{ type: 'highpass', freq: 450 }, { type: 'lowpass', freq: 2800, q: 0.4 }]);
  const rumble = noiseLayer(bus, 'brown', 0.2, [{ type: 'lowpass', freq: 110, q: 0.8 }]);
  rumble.gainNode.gain.value = 0.0001;
  const thunder = () => {
    if (!bus.live) return;
    const t = c.currentTime + 0.05;
    const g = rumble.gainNode.gain;
    const peak = 0.35 + Math.random() * 0.4;
    g.cancelScheduledValues(t);
    g.setValueAtTime(0.0001, t);
    g.exponentialRampToValueAtTime(peak, t + 0.4 + Math.random() * 0.5);
    g.exponentialRampToValueAtTime(0.0001, t + 3.2 + Math.random() * 2.2);
    // A brief crackle layer for nearby strikes.
    if (Math.random() < 0.5) noiseBurst(c, bus.out, t + 0.1, 1.6, 0.06, 'lowpass', 420 + Math.random() * 300, 0.6);
  };
  const timer = window.setInterval(thunder, 9000);
  bus.timers.push(timer);
  window.setTimeout(thunder, 1800);
  return () => stopBus(bus);
}

function startOcean(c: AudioContext): () => void {
  const bus = makeBus(c);
  const wave = noiseLayer(bus, 'brown', 0.3, [{ type: 'lowpass', freq: 600, q: 0.6 }]);
  slowLfo(bus, wave.gainNode.gain, 0.085, 0.2, 0.3);
  slowLfo(bus, wave.filterNodes[0].frequency, 0.085, 260, 620);
  const foam = noiseLayer(bus, 'pink', 0.07, [{ type: 'bandpass', freq: 1800, q: 0.7 }]);
  slowLfo(bus, foam.gainNode.gain, 0.085, 0.065, 0.07);
  return () => stopBus(bus);
}

function startFire(c: AudioContext): () => void {
  const bus = makeBus(c);
  noiseLayer(bus, 'brown', 0.28, [{ type: 'lowpass', freq: 360, q: 0.6 }]);
  const hiss = bus.c.createGain();
  hiss.gain.value = 1;
  hiss.connect(bus.out);
  const crackle = () => {
    if (!bus.live) return;
    const t = c.currentTime + 0.01 + Math.random() * 0.05;
    const peak = 0.03 + Math.random() * 0.08;
    noiseBurst(c, hiss, t, 0.012 + Math.random() * 0.03, peak, 'bandpass', 1600 + Math.random() * 3200, 2 + Math.random() * 4);
  };
  const timer = window.setInterval(() => {
    if (!bus.live) return;
    if (Math.random() < 0.8) crackle();
    if (Math.random() < 0.25) window.setTimeout(crackle, 40 + Math.random() * 90);
  }, 120);
  bus.timers.push(timer);
  return () => stopBus(bus);
}

function startWind(c: AudioContext): () => void {
  const bus = makeBus(c);
  const gust = noiseLayer(bus, 'white', 0.22, [{ type: 'bandpass', freq: 450, q: 0.9 }]);
  slowLfo(bus, gust.filterNodes[0].frequency, 0.055, 240, 480);
  slowLfo(bus, gust.gainNode.gain, 0.045, 0.14, 0.24);
  const leaves = noiseLayer(bus, 'pink', 0.09, [{ type: 'bandpass', freq: 2400, q: 1.2 }]);
  slowLfo(bus, leaves.gainNode.gain, 0.07, 0.07, 0.1);
  slowLfo(bus, leaves.filterNodes[0].frequency, 0.05, 900, 2400);
  return () => stopBus(bus);
}

// ----- calming beats -----

/** Small deterministic random generator so the melody stays pleasant and repeatable. */
function seeded(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function startLofi(c: AudioContext): () => void {
  const bus = makeBus(c, 2300);
  const bpm = 70;
  const stepLen = 60 / bpm / 2; // one eighth note
  // Soft vinyl hiss bed.
  noiseLayer(bus, 'pink', 0.035, [{ type: 'highpass', freq: 1200 }, { type: 'lowpass', freq: 6000, q: 0.4 }]);
  const chords = [
    [53, 57, 60, 64], // Fmaj7
    [52, 55, 59, 62], // Em7
    [50, 53, 57, 60], // Dm7
    [48, 52, 55, 59], // Cmaj7
  ];
  const scale = [60, 62, 64, 67, 69, 72, 74, 76, 79];
  const rng = seeded(20261224);
  let step = 0;
  let nextTime = c.currentTime + 0.12;
  let lastChord = -1;
  const schedule = (i: number, t: number) => {
    const bar = Math.floor(i / 16) % 4;
    const inBar = i % 16;
    if (bar !== lastChord && inBar === 0) {
      lastChord = bar;
      for (const note of chords[bar]) {
        // Warm pad: two detuned triangles per chord tone.
        tone(c, bus.out, 'triangle', midi(note), t, 0.7, stepLen * 7, 1.8, 0.034, -4);
        tone(c, bus.out, 'sine', midi(note), t, 0.9, stepLen * 7, 1.8, 0.028, 5);
      }
    }
    // Soft kick on beats 1 and 3.
    if (inBar === 0 || inBar === 8 || inBar === 11) {
      const osc = c.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(115, t);
      osc.frequency.exponentialRampToValueAtTime(44, t + 0.12);
      const g = c.createGain();
      envelope(c, g.gain, t, 0.008, 0.16, 0.03, 0.2);
      osc.connect(g);
      g.connect(bus.out);
      osc.start(t);
      osc.stop(t + 0.4);
    }
    // Brushed hat on off-beats.
    if (inBar % 2 === 1) noiseBurst(c, bus.out, t, 0.035, inBar % 4 === 1 ? 0.028 : 0.016, 'highpass', 6500, 0.7);
    // Mellow keys: a few notes per bar from the current chord and scale.
    if (inBar % 4 === 0 || (inBar % 8 === 5 && rng() < 0.7) || (inBar % 16 === 13 && rng() < 0.5)) {
      const pool = [...chords[bar].map((n) => n + 12), ...scale.slice(4)];
      const note = pool[Math.floor(rng() * pool.length)];
      tone(c, bus.out, 'triangle', midi(note), t, 0.012, 0.25, 0.9, 0.055);
      tone(c, bus.out, 'sine', midi(note + 12), t, 0.01, 0.1, 0.5, 0.014);
    }
  };
  const tick = () => {
    if (!bus.live) return;
    while (nextTime < c.currentTime + 0.3) {
      schedule(step, nextTime);
      nextTime += stepLen;
      step = (step + 1) % 64;
    }
  };
  tick();
  bus.timers.push(window.setInterval(tick, 60));
  return () => stopBus(bus);
}

function startPiano(c: AudioContext): () => void {
  const bus = makeBus(c, 3200);
  const bpm = 56;
  const stepLen = 60 / bpm / 2;
  const chords = [
    [48, 55, 60, 64, 67], // Cadd9
    [45, 52, 57, 60, 64], // Am7
    [41, 48, 53, 57, 60], // Fmaj7
    [43, 50, 55, 59, 62], // G6
  ];
  const rng = seeded(77031);
  let step = 0;
  let nextTime = c.currentTime + 0.12;
  let lastChord = -1;
  const schedule = (i: number, t: number) => {
    const bar = Math.floor(i / 16) % 4;
    const inBar = i % 16;
    if (inBar === 0 && bar !== lastChord) {
      lastChord = bar;
      for (const note of chords[bar]) {
        tone(c, bus.out, 'sine', midi(note), t, 1.4, stepLen * 10, 2.4, 0.026, 3);
      }
    }
    // Gentle rising and falling arpeggio with long tails.
    if (inBar % 2 === 0 || rng() < 0.35) {
      const chord = chords[bar];
      const pick = chord[(Math.floor(inBar / 2) + (bar % 2) * 2) % chord.length] + (inBar % 4 === 2 ? 12 : 0);
      tone(c, bus.out, 'sine', midi(pick), t, 0.015, 0.35, 1.5, 0.06);
      tone(c, bus.out, 'triangle', midi(pick), t, 0.02, 0.2, 1.0, 0.018);
    }
    if (inBar === 14 && rng() < 0.5) {
      const high = chords[bar][Math.floor(rng() * 3)] + 24;
      tone(c, bus.out, 'sine', midi(high), t, 0.02, 0.4, 1.8, 0.02);
    }
  };
  const tick = () => {
    if (!bus.live) return;
    while (nextTime < c.currentTime + 0.3) {
      schedule(step, nextTime);
      nextTime += stepLen;
      step = (step + 1) % 64;
    }
  };
  tick();
  bus.timers.push(window.setInterval(tick, 60));
  return () => stopBus(bus);
}

function startTrack(track: TrackId): void {
  stopBuiltIn();
  const c = audioContext();
  if (!c || !master) return;
  void c.resume().catch(() => undefined);
  if (track === 'rain') stopCurrent = startRain(c);
  else if (track === 'storm') stopCurrent = startStorm(c);
  else if (track === 'ocean') stopCurrent = startOcean(c);
  else if (track === 'fire') stopCurrent = startFire(c);
  else if (track === 'wind') stopCurrent = startWind(c);
  else if (track === 'piano') stopCurrent = startPiano(c);
  else stopCurrent = startLofi(c);
  state.playing = true;
  saveMusic();
}

function stopBuiltIn(): void {
  if (stopCurrent) {
    try {
      stopCurrent();
    } catch {
      /* ignore */
    }
    stopCurrent = null;
  }
  state.playing = false;
}

// ----------------------------- public controls -----------------------------

export function playMusic(): void {
  // Built-in sounds and Spotify do not play together.
  if (state.spotifyPlaying) {
    state.spotifyPlaying = false;
    state.spotifyHidden = false;
    syncSpotifyHost();
  }
  startTrack(state.track);
}

export function pauseMusic(): void {
  stopBuiltIn();
  saveMusic();
}

export function toggleMusic(): void {
  if (state.playing) pauseMusic();
  else playMusic();
}

export function stopAllMusic(): void {
  stopBuiltIn();
  state.spotifyPlaying = false;
  state.spotifyHidden = false;
  syncSpotifyHost();
  saveMusic();
}

export function setMusicTrack(track: TrackId): void {
  if (!TRACKS.some((t) => t.id === track)) return;
  state.track = track;
  if (state.spotifyPlaying) {
    state.spotifyPlaying = false;
    state.spotifyHidden = false;
    syncSpotifyHost();
  }
  // Choosing a track starts it, so one tap is enough.
  startTrack(track);
}

export function setMusicVolume(volume: number): void {
  state.volume = Math.max(0, Math.min(100, Math.round(volume)));
  if (master && ctx) {
    try {
      master.gain.setTargetAtTime(gainFor(state.volume), ctx.currentTime, 0.05);
    } catch {
      master.gain.value = gainFor(state.volume);
    }
  }
  saveMusic();
}

export function playSpotify(): boolean {
  const embed = spotifyEmbedUrl(effectiveSpotifyUrl());
  if (!embed) return false;
  stopBuiltIn();
  state.spotifyPlaying = true;
  state.spotifyHidden = false;
  state.spotifyCollapsed = false;
  saveMusic();
  syncSpotifyHost();
  return true;
}

/** Close the corner player and stop Spotify. */
export function stopSpotify(): void {
  state.spotifyPlaying = false;
  state.spotifyHidden = false;
  syncSpotifyHost();
  saveMusic();
}

/** Hide the corner player. Show it again from the music panel or with showSpotify(). */
export function hideSpotify(): void {
  if (!state.spotifyPlaying) return;
  state.spotifyHidden = true;
  syncSpotifyHost();
  saveMusic();
}

/** Show the corner player again (resumes the saved playlist if it was hidden while active). */
export function showSpotify(): void {
  state.spotifyHidden = false;
  if (state.spotifyPlaying) {
    stopBuiltIn();
  }
  syncSpotifyHost();
  saveMusic();
}

/** Collapse the corner player to a slim bar, or expand it again. */
export function toggleSpotifyCollapsed(): void {
  state.spotifyCollapsed = !state.spotifyCollapsed;
  syncSpotifyHost();
  saveMusic();
}

/** Move the corner player to the next corner: bottom-right → bottom-left → top-right → top-left. */
export function cycleSpotifyPosition(): SpotifyPosition {
  const index = SPOTIFY_POSITIONS.indexOf(state.spotifyPosition);
  state.spotifyPosition = SPOTIFY_POSITIONS[(index + 1) % SPOTIFY_POSITIONS.length];
  syncSpotifyHost();
  saveMusic();
  return state.spotifyPosition;
}

/** Save a Spotify link. An empty or invalid link falls back to the default playlist and stops playback. */
export function setSpotifyUrl(url: string): void {
  const next = url.trim();
  state.spotifyUrl = next && spotifyEmbedUrl(next) ? next : DEFAULT_SPOTIFY_URL;
  state.spotifyPlaying = false;
  state.spotifyHidden = false;
  syncSpotifyHost();
  saveMusic();
}

export function resetSpotifyUrl(): void {
  state.spotifyUrl = DEFAULT_SPOTIFY_URL;
  state.spotifyPlaying = false;
  state.spotifyHidden = false;
  syncSpotifyHost();
  saveMusic();
}

const POSITION_LABELS: Record<SpotifyPosition, string> = {
  'bottom-right': 'bottom right',
  'bottom-left': 'bottom left',
  'top-right': 'top right',
  'top-left': 'top left',
};

export function spotifyPositionLabel(): string {
  return POSITION_LABELS[state.spotifyPosition];
}

/** Keep position and collapsed state in sync without rebuilding (or reloading) the iframe. */
function applySpotifyHostState(): void {
  if (!spotifyHost) return;
  for (const position of SPOTIFY_POSITIONS) {
    spotifyHost.classList.toggle(`pos-${position}`, state.spotifyPosition === position);
  }
  spotifyHost.classList.toggle('is-collapsed', state.spotifyCollapsed);
  const collapse = spotifyHost.querySelector<HTMLButtonElement>('[data-spotify-collapse]');
  if (collapse) {
    collapse.textContent = state.spotifyCollapsed ? 'Expand' : '–';
    collapse.setAttribute('aria-label', state.spotifyCollapsed ? 'Expand Spotify player' : 'Collapse Spotify player');
    collapse.title = state.spotifyCollapsed ? 'Expand Spotify player' : 'Collapse Spotify player';
  }
  const move = spotifyHost.querySelector<HTMLButtonElement>('[data-spotify-move]');
  if (move) {
    const next = SPOTIFY_POSITIONS[(SPOTIFY_POSITIONS.indexOf(state.spotifyPosition) + 1) % SPOTIFY_POSITIONS.length];
    move.setAttribute('aria-label', `Move Spotify player to ${POSITION_LABELS[next]}`);
    move.title = `Move to ${POSITION_LABELS[next]}`;
  }
  const frame = spotifyHost.querySelector<HTMLIFrameElement>('iframe');
  if (frame) frame.setAttribute('aria-hidden', String(state.spotifyCollapsed));
}

/** Create a small button for the corner player bar. The bar sits outside the app root, so it binds its own click handlers. */
function hostButton(label: string, title: string, marker: string, onClick: () => void, className = 'spotify-host-btn'): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = className;
  button.textContent = label;
  button.title = title;
  button.setAttribute('aria-label', title);
  button.dataset[marker] = '1';
  button.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
    onClick();
  });
  return button;
}

function buildSpotifyHost(embed: string): void {
  if (!spotifyHost) return;
  spotifyHost.innerHTML = '';
  const bar = document.createElement('div');
  bar.className = 'spotify-host-bar';
  const brand = document.createElement('strong');
  brand.className = 'spotify-host-brand';
  const dot = document.createElement('span');
  dot.className = 'spotify-host-dot';
  dot.setAttribute('aria-hidden', 'true');
  brand.append(dot, document.createTextNode('Spotify'));
  const open = document.createElement('a');
  open.className = 'spotify-host-btn';
  open.href = spotifyOpenUrl();
  open.target = '_blank';
  open.rel = 'noopener noreferrer';
  open.textContent = 'Open';
  open.title = 'Open in Spotify for full tracks';
  open.setAttribute('aria-label', 'Open in Spotify for full tracks');
  const collapse = hostButton('–', 'Collapse Spotify player', 'spotifyCollapse', () => { toggleSpotifyCollapsed(); notifyMusicChange(); });
  const move = hostButton('Move', 'Move Spotify player', 'spotifyMove', () => { cycleSpotifyPosition(); notifyMusicChange(); });
  const hide = hostButton('Hide', 'Hide Spotify player', 'spotifyHide', () => { hideSpotify(); notifyMusicChange(); });
  const close = hostButton('×', 'Close Spotify player', 'spotifyClose', () => { stopSpotify(); notifyMusicChange(); }, 'spotify-host-close');
  bar.append(brand, open, collapse, move, hide, close);
  const body = document.createElement('div');
  body.className = 'spotify-host-body';
  const frame = document.createElement('iframe');
  frame.title = 'Spotify player';
  frame.src = embed;
  frame.width = '100%';
  frame.height = '152';
  frame.loading = 'lazy';
  frame.allow = 'autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture';
  frame.referrerPolicy = 'strict-origin-when-cross-origin';
  body.appendChild(frame);
  spotifyHost.append(bar, body);
}

/**
 * Show the Spotify embed in a fixed host outside the app root. A normal re-render
 * must not reload the iframe, or the music would stop and restart.
 */
export function syncSpotifyHost(): void {
  if (typeof document === 'undefined') return;
  const embed = state.spotifyPlaying && !state.spotifyHidden ? spotifyEmbedUrl(effectiveSpotifyUrl()) : null;
  if (!embed) {
    spotifyHost?.remove();
    spotifyHost = null;
    return;
  }
  if (!spotifyHost) {
    spotifyHost = document.createElement('div');
    spotifyHost.id = 'ks-spotify-host';
    spotifyHost.className = 'spotify-host';
    spotifyHost.setAttribute('role', 'region');
    spotifyHost.setAttribute('aria-label', 'Spotify player');
    document.body.appendChild(spotifyHost);
  }
  if (spotifyHost.dataset.embed !== embed) {
    spotifyHost.dataset.embed = embed;
    buildSpotifyHost(embed);
  }
  applySpotifyHostState();
}
