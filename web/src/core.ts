import init, {
  Engine,
  appVersion as wasmVersion,
  buildAiMessages,
  catalogJson,
  openP2p,
  parseGeneratedCards,
  sealP2p,
  workspaceId,
} from './wasm/keystone_wasm.js';
import type {
  AccountPayload, ChatMsg, CloudMeta, GeneratedCard, MergeSummary, ServerInfo, Subject,
  SyncRecord, VaultFile, VaultPlan, Workspace,
} from './types';
import { generateDeviceId, loadJson, randomNonceHex, saveJson, uid } from './ui';

export const STORAGE = {
  state: 'keystone.state.v1',
  device: 'keystone.device.v1',
  sync: 'keystone.sync.v1',
  ui: 'keystone.ui.v1',
  /** '0' while the workspace is still the starter copy made by onboarding. */
  touched: 'keystone.touched.v1',
} as const;

const BACKUP_PREFIX = 'keystone.backup.v1.';
const BACKUP_KEEP = 4;

export interface CommandResult<T> {
  ok: boolean;
  data: T;
  state?: Workspace;
  error?: string;
}

let engine: Engine | null = null;
let deviceId = '';
let catalogCache: Subject[] = [];
let nativeSaveTimer: number | null = null;

interface NativeCore {
  invoke: (cmd: string, args?: Record<string, unknown>) => Promise<unknown>;
}

/** The Tauri app shell's native commands, when this page runs inside the Windows or Android app. */
function nativeCore(): NativeCore | null {
  if (typeof window === 'undefined') return null;
  const g = (window as unknown as { __TAURI__?: { core?: { invoke?: (cmd: string, args?: Record<string, unknown>) => Promise<unknown> } } }).__TAURI__;
  if (!g?.core || typeof g.core.invoke !== 'function') return null;
  return { invoke: g.core.invoke.bind(g.core) };
}

/** Ask the native shell to delete its autosaved workspace (before a reload or sign-out). */
export async function clearNativeStorage(): Promise<void> {
  const native = nativeCore();
  if (!native) return;
  try {
    await native.invoke('native_state_clear');
  } catch (error) {
    console.warn('Could not clear the native workspace file', error);
  }
}

/** Initialise the Rust study engine and load saved state. Throws if saved state is unreadable. */
export async function initCore(): Promise<{ version: string; catalog: Subject[]; fresh: boolean }> {
  await init();
  deviceId = localStorage.getItem(STORAGE.device) || generateDeviceId();
  try {
    localStorage.setItem(STORAGE.device, deviceId);
  } catch {
    /* ignore */
  }
  catalogCache = JSON.parse(catalogJson()) as Subject[];
  let saved = localStorage.getItem(STORAGE.state);
  let nativeLoaded = false;
  // In the Windows and Android apps the native autosave is authoritative when present:
  // it lives in the app data folder and survives WebView storage clean-ups.
  const native = nativeCore();
  if (native) {
    try {
      const nativeSaved = await native.invoke('native_state_load');
      if (typeof nativeSaved === 'string' && nativeSaved.trim()) {
        saved = nativeSaved;
        nativeLoaded = true;
      }
    } catch (error) {
      console.warn('Native workspace file could not be read; using WebView storage:', error);
    }
  }
  let loaded = false;
  if (saved) {
    try {
      engine = Engine.fromJson(saved, deviceId, Date.now());
      loaded = true;
    } catch (error) {
      console.warn('Saved workspace could not be loaded, starting fresh:', error);
      // Keep a copy so a bad save never destroys a student's notes silently.
      try {
        localStorage.setItem(`${STORAGE.state}.corrupt-${Date.now()}`, saved);
      } catch {
        /* ignore */
      }
    }
  }
  if (!engine) engine = new Engine(deviceId, Date.now());
  // First run in the native app with an older WebView-only save, or a fresh engine:
  // write the native copy straight away so the next launch opens from it.
  if (native && !nativeLoaded) persistState();
  return { version: wasmVersion(), catalog: catalogCache, fresh: !loaded };
}

/** Debounced atomic save to the native app data folder (Tauri Windows and Android apps). */
function scheduleNativePersist(): void {
  if (!nativeCore() || typeof window === 'undefined') return;
  if (nativeSaveTimer !== null) window.clearTimeout(nativeSaveTimer);
  nativeSaveTimer = window.setTimeout(() => {
    nativeSaveTimer = null;
    const native = nativeCore();
    if (!native || !engine) return;
    void native.invoke('native_state_save', { stateJson: engine.stateJson() }).catch((error) => {
      console.warn('Native workspace save failed', error);
    });
  }, 200);
}

export function getDeviceId(): string {
  return deviceId;
}

export function getCatalog(): Subject[] {
  return catalogCache;
}

export function getVersion(): string {
  return wasmVersion();
}

function requireEngine(): Engine {
  if (!engine) throw new Error('The study engine is still loading.');
  return engine;
}

export function stateJson(): string {
  return requireEngine().stateJson();
}

/** Persist the workspace to localStorage and, in the native apps, to the app data folder. */
export function persistState(): void {
  try {
    localStorage.setItem(STORAGE.state, requireEngine().stateJson());
  } catch (error) {
    console.warn('Could not save workspace locally', error);
  }
  scheduleNativePersist();
}

/** Replace the in-memory engine (used by data import and native vault sync). */
export function replaceEngineFromJson(json: string): Workspace {
  engine = Engine.fromJson(json, deviceId, Date.now());
  persistState();
  markWorkspaceTouched();
  return JSON.parse(requireEngine().stateJson()) as Workspace;
}

/** Run a command against the Rust core. Throws on error and returns parsed data. */
export function command<T = unknown>(name: string, args: Record<string, unknown> = {}): CommandResult<T> {
  const raw = requireEngine().call(name, JSON.stringify(args), Date.now());
  let parsed: CommandResult<T>;
  try {
    parsed = JSON.parse(raw) as CommandResult<T>;
  } catch {
    throw new Error('The study engine returned an invalid response.');
  }
  if (!parsed.ok) throw new Error(parsed.error || 'Something went wrong in the study engine.');
  if (parsed.state) {
    persistState();
    markWorkspaceTouched();
  }
  return parsed;
}

// Tracks the browser's offline/online events too, so a weak or proxied connection that reports
// online but cannot reach the network still switches cleanly into offline mode.
let sawOfflineEvent = false;

/** Call from the window offline/online listeners. */
export function setConnectivity(online: boolean): void {
  sawOfflineEvent = !online;
}

/** True when the device has a network connection (browser or Tauri shell). */
export function isOnline(): boolean {
  if (sawOfflineEvent) return false;
  return typeof navigator === 'undefined' || navigator.onLine !== false;
}

/** True while the workspace still holds only the starter content created by onboarding. */
export function isWorkspaceUntouched(): boolean {
  try {
    return localStorage.getItem(STORAGE.touched) === '0';
  } catch {
    return false;
  }
}

export function markWorkspaceTouched(): void {
  try {
    localStorage.setItem(STORAGE.touched, '1');
  } catch {
    /* ignore */
  }
}

export function markWorkspaceFresh(): void {
  try {
    localStorage.setItem(STORAGE.touched, '0');
  } catch {
    /* ignore */
  }
}

// ----------------------------- local backups -----------------------------

export interface LocalBackup {
  id: string;
  at: number;
  reason: string;
  bytes: number;
}

export function listLocalBackups(): LocalBackup[] {
  const out: LocalBackup[] = [];
  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (!key || !key.startsWith(BACKUP_PREFIX)) continue;
      try {
        const entry = JSON.parse(localStorage.getItem(key) || '{}') as { id?: string; at?: number; reason?: string; state?: string };
        if (!entry.state || !entry.at) continue;
        out.push({ id: entry.id || key.slice(BACKUP_PREFIX.length), at: entry.at, reason: entry.reason || 'Backup', bytes: entry.state.length });
      } catch {
        /* skip a damaged backup */
      }
    }
  } catch {
    /* storage unavailable */
  }
  return out.sort((a, b) => b.at - a.at);
}

function pruneLocalBackups(keep = BACKUP_KEEP): void {
  const list = listLocalBackups();
  for (const old of list.slice(keep)) {
    try {
      localStorage.removeItem(BACKUP_PREFIX + old.id);
    } catch {
      /* ignore */
    }
  }
}

/** Save a snapshot of the current workspace in this browser. Keeps the newest few. */
export function createLocalBackup(reason: string): LocalBackup | null {
  if (!engine) return null;
  try {
    const state = stateJson();
    const at = Date.now();
    const id = String(at);
    const write = () => localStorage.setItem(BACKUP_PREFIX + id, JSON.stringify({ id, at, reason, state }));
    try {
      write();
    } catch {
      // Storage is full: drop the oldest backups and try once more, then give up quietly.
      const list = listLocalBackups();
      for (const old of list.slice(Math.max(0, BACKUP_KEEP - 2))) {
        try { localStorage.removeItem(BACKUP_PREFIX + old.id); } catch { /* ignore */ }
      }
      write();
    }
    pruneLocalBackups();
    return { id, at, reason, bytes: state.length };
  } catch {
    return null;
  }
}

/** Create at most one automatic backup per day. */
export function ensureDailyLocalBackup(): LocalBackup | null {
  if (!engine) return null;
  const latest = listLocalBackups()[0];
  const dayMs = 20 * 60 * 60 * 1000;
  if (latest && Date.now() - latest.at < dayMs) return null;
  const entry = createLocalBackup(latest ? 'Automatic daily backup' : 'First automatic backup');
  if (entry) pruneLocalBackups(BACKUP_KEEP - 1);
  return entry;
}

/** Replace the workspace with one of the local snapshots. Returns the restored workspace. */
export function restoreLocalBackup(id: string): Workspace {
  const raw = localStorage.getItem(BACKUP_PREFIX + id);
  if (!raw) throw new Error('That backup is no longer on this device.');
  const entry = JSON.parse(raw) as { state?: string };
  if (!entry.state) throw new Error('That backup is damaged and cannot be opened.');
  const ws = replaceEngineFromJson(entry.state);
  markWorkspaceTouched();
  return ws;
}

/** Build a brand-new workspace from server records, used when joining an existing workspace on a new device. */
/**
 * Remove this browser's copy of the workspace and the local study caches that go with it.
 * Used when a student signs out on a shared computer, so the next student starts clean.
 */
export function clearDeviceWorkspace(): void {
  const drop = new Set<string>([STORAGE.state, STORAGE.sync, STORAGE.ui, STORAGE.touched, 'keystone.ai.v1', 'keystone.pending-restore.v1', 'keystone.ui.prefs.v1', 'keystone.ui.notices.v1', 'keystone.music.v1']);
  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (!key) continue;
      if (key.startsWith(BACKUP_PREFIX) || key.startsWith('keystone.papers.') || key.startsWith('keystone.pomodoro.') || key.startsWith('keystone.vault.') || key.startsWith('keystone.calendar.') || key.startsWith('keystone.revision.')) {
        drop.add(key);
      }
    }
    for (const key of drop) localStorage.removeItem(key);
  } catch {
    /* storage blocked: nothing more to clear */
  }
}

export function replaceWorkspaceFromRecords(records: SyncRecord[]): Workspace {
  const fresh = new Engine(deviceId, Date.now());
  const raw = fresh.call('merge_records', JSON.stringify({ records }), Date.now());
  const parsed = JSON.parse(raw) as CommandResult<{ summary: MergeSummary }>;
  if (!parsed.ok) throw new Error(parsed.error || 'The synced workspace could not be read.');
  if (parsed.state && !parsed.state.profile) throw new Error('The synced workspace has no profile yet.');
  engine = fresh;
  persistState();
  markWorkspaceTouched();
  return JSON.parse(fresh.stateJson()) as Workspace;
}

/** Plan a vault sync without changing the workspace or touching any files. */
export function previewVaultPlan(files: VaultFile[]): VaultPlan {
  const temp = Engine.fromJson(stateJson(), deviceId, Date.now());
  const raw = temp.call('plan_vault_sync', JSON.stringify({ files }), Date.now());
  const parsed = JSON.parse(raw) as CommandResult<{ plan: VaultPlan }>;
  if (!parsed.ok) throw new Error(parsed.error || 'The vault changes could not be planned.');
  return parsed.data.plan;
}

export function workspaceIdFor(code: string): string {
  return workspaceId(code.trim());
}

// ----------------------------- account API -----------------------------

/** True when the Keystone server has AI configured in ai.config.json. */
export function isAiConfigured(serverInfo: ServerInfo | null): boolean {
  return Boolean(serverInfo?.ai_configured);
}

/** Fetch an API path from the configured Keystone server, the desktop sidecar or this website. */
/** True when `url` points at a different origin from this page (app shells call a remote server or sidecar). */
function isCrossOriginUrl(url: string): boolean {
  try {
    return new URL(url, window.location.href).origin !== window.location.origin;
  } catch {
    return false;
  }
}

/** App shells keep a bearer token; add it to API headers when one is stored. */
function withAuthHeader(headers: Record<string, string>): Record<string, string> {
  const token = (getCloudMeta().sessionToken || '').trim();
  if (token) headers.authorization = `Bearer ${token}`;
  return headers;
}

export function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const url = apiUrl(path);
  const headers = new Headers(init.headers ?? undefined);
  const token = (getCloudMeta().sessionToken || '').trim();
  if (token && !headers.has('authorization')) headers.set('authorization', `Bearer ${token}`);
  // Browsers never send a SameSite cookie across sites, and reject a wildcard CORS reply on
  // signed-in requests. App shells therefore use the bearer token and omit cookies when the
  // API lives on another origin (Android/Windows app to a Keystone server or desktop sidecar).
  const credentials: RequestCredentials = init.credentials || (isCrossOriginUrl(url) ? 'omit' : 'include');
  return fetch(url, { ...init, credentials, headers });
}

async function apiJson(res: Response): Promise<Record<string, unknown>> {
  try {
    return (await res.json()) as Record<string, unknown>;
  } catch {
    return {};
  }
}

function apiMessage(data: Record<string, unknown>, fallback: string): string {
  return typeof data.message === 'string' && data.message.trim() ? data.message : fallback;
}

/** Create an account or sign in. The server sets the session cookie in the reply. */
export async function accountAuth(mode: 'login' | 'register', input: { name?: string; email: string; password: string }): Promise<AccountPayload> {
  // App shells ask for the session token in the reply so sign-in survives restarts even when
  // cookies cannot cross from the app's WebView origin to the server.
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (nativeCore()) headers['x-keystone-token'] = '1';
  let res: Response;
  try {
    res = await apiFetch(`/api/auth/${mode}`, {
      method: 'POST',
      headers,
      body: JSON.stringify(input),
    });
  } catch {
    throw new Error('Could not reach the Keystone server. Check your connection and try again.');
  }
  const data = await apiJson(res);
  if (!res.ok) throw new Error(apiMessage(data, mode === 'register' ? 'Could not create the account.' : 'Could not sign in.'));
  return data as unknown as AccountPayload;
}

/** Turn server storage on or off for the signed-in account. */
export async function accountSyncSettings(cloudSync: boolean): Promise<{ cloud_sync: boolean; purged: boolean }> {
  const res = await apiFetch('/api/account/sync-settings', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ cloud_sync: cloudSync }),
  });
  const data = await apiJson(res);
  if (!res.ok) throw new Error(apiMessage(data, 'Could not save the sync setting.'));
  const settings = (data.settings || {}) as { cloud_sync?: boolean };
  return { cloud_sync: settings.cloud_sync !== false, purged: Boolean(data.purged) };
}

/** Replace the signed-in account's cloud copy with the records from a backup file. */
export async function accountRestoreCloud(records: SyncRecord[]): Promise<{ cursor: number }> {
  const res = await apiFetch('/api/account/restore', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ format: 'keystone-account-backup', version: 1, records }),
  });
  const data = await apiJson(res);
  if (!res.ok) throw new Error(apiMessage(data, 'Could not update the cloud copy from this backup.'));
  return { cursor: typeof data.cursor === 'number' ? data.cursor : 0 };
}

// ----------------------------- AI -----------------------------

export class AiRequestError extends Error {
  code: string;
  constructor(message: string, code = 'ai_error') {
    super(message);
    this.name = 'AiRequestError';
    this.code = code;
  }
}

export interface AiChatOptions {
  /** Abort the request (used by the tutor Stop button). */
  signal?: AbortSignal;
  /** When set, the tutor answer streams in and each new piece of text is passed here. */
  onDelta?: (chunk: string) => void;
}

export function isAbortError(error: unknown): boolean {
  return Boolean(error && typeof error === 'object' && (error as { name?: string }).name === 'AbortError');
}

function friendlyAiError(status: number, payload: Record<string, unknown>): string {
  const message = typeof payload.message === 'string' ? payload.message : '';
  if (status === 401 || status === 403) return 'The AI service rejected the server key. Check ai.config.json on the Keystone server.';
  if (status === 429) return 'The AI service is busy or you reached its rate limit. Wait a moment and try again.';
  if (status === 502 || status === 503 || status === 504) return message || 'The AI service is not set up or not reachable right now. Check ai.config.json on the Keystone server and your connection, then try again.';
  return message || 'The AI request failed. Try again.';
}

/** Call the Keystone AI proxy. The server's ai.config.json supplies the provider, key and model. */
export async function aiChat(messages: ChatMsg[], options: AiChatOptions = {}): Promise<string> {
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  const wantsStream = Boolean(options.onDelta);
  let response: Response;
  try {
    response = await apiFetch('/api/ai/chat', {
      method: 'POST',
      headers,
      body: JSON.stringify({ messages: messages.map((m) => ({ role: m.role, content: m.content })), stream: wantsStream }),
      signal: options.signal,
    });
  } catch (error) {
    if (isAbortError(error)) throw error;
    if (!isOnline()) throw new AiRequestError('You are offline. AI features need a connection — notes, cards, Smart Mix and tasks still work.', 'offline');
    throw new AiRequestError('Could not reach the Keystone server. Check your connection and try again.', 'network_error');
  }
  const contentType = (response.headers.get('content-type') || '').toLowerCase();
  if (response.ok && wantsStream && contentType.includes('text/event-stream') && response.body) {
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let full = '';
    const consume = (block: string) => {
      for (const rawLine of block.split('\n')) {
        const line = rawLine.trim();
        if (!line.startsWith('data:')) continue;
        const data = line.slice(5).trim();
        if (!data || data === '[DONE]') continue;
        try {
          const evt = JSON.parse(data) as { choices?: { delta?: { content?: string }; message?: { content?: string } }[] };
          const piece = evt.choices?.[0]?.delta?.content ?? evt.choices?.[0]?.message?.content ?? '';
          if (piece) {
            full += piece;
            options.onDelta?.(piece);
          }
        } catch {
          /* ignore keep-alives and partial frames */
        }
      }
    };
    try {
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        let idx = buffer.indexOf('\n\n');
        while (idx >= 0) {
          consume(buffer.slice(0, idx));
          buffer = buffer.slice(idx + 2);
          idx = buffer.indexOf('\n\n');
        }
      }
      buffer += decoder.decode();
      if (buffer.trim()) consume(buffer);
    } catch (error) {
      if (isAbortError(error)) throw error;
      throw new AiRequestError('The connection dropped while the tutor was answering. Try again.', 'stream_error');
    }
    if (!full.trim()) throw new AiRequestError('The AI proxy returned an empty answer.', 'empty');
    return full;
  }
  let payload: Record<string, unknown> = {};
  try {
    payload = (await response.json()) as Record<string, unknown>;
  } catch {
    /* handled below */
  }
  if (!response.ok) {
    throw new AiRequestError(friendlyAiError(response.status, payload), typeof payload.error === 'string' ? payload.error : `http_${response.status}`);
  }
  if (typeof payload.content !== 'string') throw new AiRequestError('The AI proxy returned an empty answer.', 'empty');
  return payload.content;
}


export function buildMessages(kind: 'tutor' | 'cards' | 'explain', payload: Record<string, unknown>): ChatMsg[] {
  return JSON.parse(buildAiMessages(kind, JSON.stringify(payload))) as ChatMsg[];
}

export function parseCards(text: string): GeneratedCard[] {
  return JSON.parse(parseGeneratedCards(text)) as GeneratedCard[];
}

declare global {
  interface Window {
    /** Injected by the Tauri desktop shell with the port of its in-process API server. */
    __KEYSTONE_LOCAL_API__?: string;
  }
}

/** Base URL of the local API server bundled into the desktop app (empty in a browser). */
export function localApiBase(): string {
  if (typeof window === 'undefined') return '';
  return String(window.__KEYSTONE_LOCAL_API__ || '').trim().replace(/\/+$/, '');
}

/**
 * Where API requests go: a Keystone server entered by the user (for example in the Android
 * app or a split web/app setup), else the desktop app's in-process sidecar, else this website.
 */
function apiUrl(path: string): string {
  const meta = getCloudMeta();
  let base = (meta.serverUrl || '').trim().replace(/\/+$/, '');
  if (!base) base = localApiBase();
  return base ? `${base}${path}` : path;
}

export async function fetchServerInfo(): Promise<ServerInfo | null> {
  try {
    const response = await fetch(apiUrl('/api/health'), { cache: 'no-store' });
    if (!response.ok) return null;
    return (await response.json()) as ServerInfo;
  } catch {
    return null;
  }
}

// ----------------------------- cloud sync -----------------------------

export function defaultCloudMeta(): CloudMeta {
  return { serverUrl: '', code: '', autoSync: true, connected: false, cursor: 0, lastSyncAt: null };
}

export function getCloudMeta(): CloudMeta {
  return loadJson<CloudMeta>(STORAGE.sync, defaultCloudMeta());
}

export function saveCloudMeta(meta: CloudMeta): void {
  saveJson(STORAGE.sync, meta);
}

export function resolveServerBase(serverUrl: string): string {
  const trimmed = serverUrl.trim().replace(/\/+$/, '');
  if (trimmed) return trimmed;
  // Desktop shell: use its in-process API server. Mobile shell: use the user's configured server if any.
  const local = localApiBase();
  if (local) return local;
  const configured = (getCloudMeta().serverUrl || '').trim().replace(/\/+$/, '');
  return configured || window.location.origin;
}

export async function syncTransport(
  serverUrl: string,
  workspace: string,
  since: number,
  records: SyncRecord[],
): Promise<{ cursor: number; records: SyncRecord[]; applied: number; ignored: number }> {
  const base = resolveServerBase(serverUrl);
  const url = base === window.location.origin ? '/api/sync' : `${base}/api/sync`;
  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: withAuthHeader({ 'content-type': 'application/json' }),
      credentials: isCrossOriginUrl(url) ? 'omit' : 'include',
      body: JSON.stringify({ workspace, since, records }),
    });
  } catch {
    throw new Error(`Could not reach the sync server at ${base}. Check the URL and your connection.`);
  }
  if (!response.ok) {
    let message = `Sync server returned ${response.status}.`;
    try {
      const payload = (await response.json()) as { message?: string };
      if (payload.message) message = payload.message;
    } catch {
      /* ignore */
    }
    throw new Error(message);
  }
  return (await response.json()) as { cursor: number; records: SyncRecord[]; applied: number; ignored: number };
}

// ----------------------------- P2P relay -----------------------------

export type P2PStatus = 'idle' | 'connecting' | 'waiting' | 'peer-found' | 'synced' | 'error' | 'closed';

export interface P2PHandlers {
  onStatus: (status: P2PStatus, message: string, peers: number) => void;
  onRecords: (records: SyncRecord[]) => MergeSummary;
}

export class P2PClient {
  private socket: WebSocket | null = null;
  private code = '';
  private workspace = '';
  private peers = 0;
  private status: P2PStatus = 'idle';
  private manualClose = false;
  private handlers: P2PHandlers;

  constructor(
    private serverUrl: string,
    code: string,
    private getRecords: () => SyncRecord[],
    handlers: P2PHandlers,
  ) {
    this.code = code.trim();
    this.workspace = workspaceId(this.code);
    this.handlers = handlers;
  }

  private setStatus(status: P2PStatus, message: string): void {
    this.status = status;
    this.handlers.onStatus(status, message, this.peers);
  }

  start(): void {
    this.stop(true);
    this.manualClose = false;
    this.peers = 0;
    this.setStatus('connecting', 'Connecting to the relay…');
    let base: URL;
    try {
      base = new URL(resolveServerBase(this.serverUrl));
    } catch {
      this.setStatus('error', 'That server URL is not valid.');
      return;
    }
    base.protocol = base.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${base.origin}${base.pathname.replace(/\/+$/, '')}/api/ws/${this.workspace}`;
    let socket: WebSocket;
    try {
      socket = new WebSocket(url);
    } catch {
      this.setStatus('error', 'Could not open the peer relay connection.');
      return;
    }
    this.socket = socket;
    socket.onopen = () => {
      if (this.socket !== socket) return;
      this.setStatus('waiting', 'Connected. Waiting for another device with the same code…');
    };
    socket.onclose = () => {
      if (this.socket !== socket) return;
      this.socket = null;
      if (!this.manualClose) this.setStatus('error', 'The relay connection closed. Check the server URL and try again.');
    };
    socket.onerror = () => {
      if (this.socket === socket) this.setStatus('error', 'The peer relay connection failed. Check the server URL.');
    };
    socket.onmessage = (event) => {
      if (this.socket !== socket) return;
      let message: { type?: string; peers?: number; message?: string; payload?: { kind?: string; id?: string; reply_to?: string; sealed?: string } };
      try {
        message = JSON.parse(String(event.data));
      } catch {
        return;
      }
      if (message.type === 'error') {
        this.setStatus('error', typeof message.message === 'string' && message.message ? message.message : 'The peer relay reported an error.');
        return;
      }
      if (message.type === 'presence') {
        const previous = this.peers;
        this.peers = Number(message.peers || 0);
        if (this.peers <= 1) {
          this.setStatus('waiting', 'Waiting for another device with the same code…');
        } else {
          this.setStatus(previous < 2 ? 'peer-found' : this.status, `${this.peers} devices in this room. Exchanging encrypted changes…`);
          if (previous < 2) this.sendOffer();
        }
      } else if (message.type === 'p2p' && message.payload?.sealed) {
        this.receive(message.payload);
      }
    };
  }

  stop(silent = false): void {
    this.manualClose = true;
    const socket = this.socket;
    this.socket = null;
    if (socket) {
      try {
        socket.close();
      } catch {
        /* ignore */
      }
    }
    this.peers = 0;
    if (!silent) this.setStatus('closed', 'Peer session stopped.');
  }

  /** Send a fresh sealed snapshot to everyone in the room. */
  syncNow(): boolean {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) {
      this.setStatus('error', 'The relay is not connected yet.');
      return false;
    }
    if (this.peers < 2) {
      this.setStatus('waiting', 'Waiting for another device with the same code…');
      return false;
    }
    this.sendOffer();
    return true;
  }

  private seal(): string {
    const records = this.getRecords();
    const nonce = randomNonceHex();
    return sealP2p(JSON.stringify(records), this.code, nonce);
  }

  private transmit(payload: Record<string, unknown>): void {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) return;
    this.socket.send(JSON.stringify({ type: 'p2p', payload }));
  }

  private sendOffer(): void {
    try {
      const sealed = this.seal();
      this.transmit({ kind: 'offer', id: uid('offer'), sealed });
      this.setStatus('peer-found', `${this.peers} devices in this room. Encrypting and sending your changes…`);
    } catch (error) {
      this.setStatus('error', error instanceof Error ? error.message : 'Could not encrypt the peer payload.');
    }
  }

  private sendAnswer(replyTo: string): void {
    try {
      const sealed = this.seal();
      this.transmit({ kind: 'answer', id: uid('answer'), reply_to: replyTo, sealed });
    } catch {
      /* the offer was already merged; a failed answer will be retried on the next presence change */
    }
  }

  private receive(payload: { kind?: string; id?: string; reply_to?: string; sealed?: string }): void {
    if (!payload.sealed) return;
    try {
      const plain = openP2p(payload.sealed, this.code);
      const records = JSON.parse(plain) as SyncRecord[];
      if (!Array.isArray(records)) throw new Error('Unexpected peer payload.');
      const summary = this.handlers.onRecords(records);
      if (payload.kind === 'offer' && payload.id) this.sendAnswer(payload.id);
      const changed = summary.applied > 0 ? `${summary.applied} change${summary.applied === 1 ? '' : 's'} merged` : 'already up to date';
      this.setStatus('synced', `Synced peer-to-peer · ${changed}. Both devices now match.`);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not decrypt the peer payload.';
      this.setStatus('error', `${message} Check that both devices use the same share code.`);
    }
  }
}
