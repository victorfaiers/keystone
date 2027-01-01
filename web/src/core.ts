import init, {
  Engine,
  appVersion as wasmVersion,
  buildAiMessages,
  catalogJson,
  parseGeneratedCards,
  workspaceId,
} from './wasm/keystone_wasm.js';
import { GITHUB_REPO, KEYSTONE_SERVER_URL } from './serverConfig';
import type {
  AccountPayload, AccountState, AppUpdateInfo, ChatMsg, CloudMeta, EmailPrefs, EmailPrefsState, GeneratedCard, MergeSummary, OwnAiKey, PlanInfo, SecurityState, ServerInfo, ServerUpdateStatus, SocialMessage, SocialPayload, StudyStats, StudySyncReply, Subject,
  SyncRecord, TwoFactorChallenge, VaultFile, VaultPlan, WhatsNewRelease, Workspace,
} from './types';
import { generateDeviceId, loadJson, saveJson, uid } from './ui';

export const STORAGE = {
  state: 'keystone.state.v1',
  device: 'keystone.device.v1',
  sync: 'keystone.sync.v1',
  ui: 'keystone.ui.v1',
  /** '0' while the workspace is still the starter copy made by onboarding. */
  touched: 'keystone.touched.v1',
  /** Session token for native apps (browser pages use the HttpOnly cookie). */
  authToken: 'keystone.auth.token',
  /** Last signed-in account snapshot, so the desk opens signed in even when offline. */
  account: 'keystone.account.v1',
  /** Last rendered screen, shown for an instant first paint before the app starts. */
  snapshot: 'keystone.snapshot.v1',
  /** The student's own AI provider key. Stays on this device. */
  ownAi: 'keystone.ai.own.v1',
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

/** Invoke a native Tauri command when running in an app shell. Returns null outside the shells. */
export async function nativeInvoke<T = unknown>(cmd: string, args: Record<string, unknown> = {}): Promise<T | null> {
  const native = nativeCore();
  if (!native) return null;
  return (await native.invoke(cmd, args)) as T;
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
  const drop = new Set<string>([STORAGE.state, STORAGE.sync, STORAGE.ui, STORAGE.touched, STORAGE.snapshot, 'keystone.ai.v1', 'keystone.pending-restore.v1', 'keystone.ui.prefs.v1', 'keystone.ui.notices.v1', 'keystone.music.v1', 'keystone.targets.v1', 'keystone.pastpapers.v1', 'keystone.pastpapers.view.v1', 'keystone.examweek.v1', 'keystone.cb.v1', 'keystone.timetable.view.v1']);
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

/**
 * True when AI features can be used: the student saved a complete own API key on this
 * device, or an admin account uses the server AI configured in ai.config.json.
 */
export function isAiConfigured(serverInfo: ServerInfo | null, isAdmin = false): boolean {
  return ownAiKeyActive() || Boolean(isAdmin && serverInfo?.ai_configured);
}

function storedAuthToken(): string {
  try {
    return localStorage.getItem(STORAGE.authToken) || '';
  } catch {
    return '';
  }
}

/** Save the session token returned when signing in or creating an account. */
export function saveAuthToken(token: string | undefined | null): void {
  if (!token) return;
  try {
    localStorage.setItem(STORAGE.authToken, token);
  } catch {
    /* storage may be unavailable */
  }
}

/** Forget the stored session token on sign-out. */
export function clearAuthToken(): void {
  try {
    localStorage.removeItem(STORAGE.authToken);
  } catch {
    /* ignore */
  }
}

/** Save a sanitised copy of the signed-in account so it survives offline reloads and restarts. */
export function saveAccountCache(payload: AccountPayload | AccountState | null | undefined): void {
  if (!payload || !payload.user || typeof payload.code !== 'string' || !payload.code) return;
  const clean: AccountPayload = {
    authenticated: true,
    user: payload.user,
    code: payload.code,
    workspace: payload.workspace || '',
    settings: { cloud_sync: payload.settings?.cloud_sync !== false },
    is_admin: Boolean(payload.is_admin),
    is_owner: Boolean(payload.is_owner),
    role: payload.role,
    tags: payload.tags || [],
    permissions: payload.permissions || [],
    profile: payload.profile,
    plan: payload.plan,
  };
  try {
    localStorage.setItem(STORAGE.account, JSON.stringify({ savedAt: Date.now(), payload: clean }));
  } catch {
    /* storage may be unavailable */
  }
}

/** Read the saved signed-in account, or null when this device has none. */
export function loadAccountCache(): AccountPayload | null {
  try {
    const raw = localStorage.getItem(STORAGE.account);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { payload?: Partial<AccountPayload> };
    const p = parsed?.payload;
    if (!p || !p.user || typeof p.code !== 'string' || !p.code) return null;
    return {
      authenticated: true,
      user: p.user,
      code: p.code,
      workspace: p.workspace || '',
      settings: { cloud_sync: p.settings?.cloud_sync !== false },
      is_admin: Boolean(p.is_admin),
      is_owner: Boolean(p.is_owner),
      role: p.role,
      tags: p.tags || [],
      permissions: p.permissions || [],
      profile: p.profile,
      plan: p.plan,
    };
  } catch {
    return null;
  }
}

/** Forget the saved account on sign-out or when the server ends the session. */
export function clearAccountCache(): void {
  try {
    localStorage.removeItem(STORAGE.account);
  } catch {
    /* ignore */
  }
}

/** True when `url` points at a different origin from this page (app shells call a remote server or sidecar). */
function isCrossOriginUrl(url: string): boolean {
  try {
    return new URL(url, window.location.href).origin !== window.location.origin;
  } catch {
    return false;
  }
}

/** The session token from a native app sign-in or stored auth token. */
function currentAuthToken(): string {
  return storedAuthToken() || (getCloudMeta().sessionToken || '').trim();
}

/** App shells keep a bearer token; add it to API headers when one is stored. */
function withAuthHeader(headers: Record<string, string>): Record<string, string> {
  const token = currentAuthToken();
  if (token) headers.authorization = `Bearer ${token}`;
  return headers;
}

/** Add the Bearer token (native app) and omit cookies in native apps (cookies are blocked cross-origin). */
export function withAuthHeaders(init: RequestInit = {}): RequestInit {
  const token = currentAuthToken();
  const headers = new Headers(init.headers || {});
  if (token && !headers.has('authorization')) headers.set('authorization', `Bearer ${token}`);
  if (nativeCore() && !headers.has('x-keystone-token')) headers.set('x-keystone-token', '1');
  const credentials: RequestCredentials = init.credentials || (token || isMobileShell() ? 'omit' : 'include');
  return { ...init, headers, credentials };
}

/** Fetch an API path with the stored session (Bearer token in native apps, cookie in browsers). */
export function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const base = apiBase();
  const url = base ? `${base}${path}` : path;
  const headers = new Headers(init.headers ?? undefined);
  const token = currentAuthToken();
  if (token && !headers.has('authorization')) headers.set('authorization', `Bearer ${token}`);
  if (nativeCore() && !headers.has('x-keystone-token')) headers.set('x-keystone-token', '1');
  const credentials: RequestCredentials = init.credentials || (isCrossOriginUrl(url) ? 'omit' : 'include');
  return fetchWithTimeout(url, { ...init, headers, credentials }, 15000);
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

/** True when an auth reply asks for a 6-digit code from email (new device or new network). */
export function isTwoFactorChallenge(data: AccountPayload | TwoFactorChallenge): data is TwoFactorChallenge {
  return Boolean((data as TwoFactorChallenge).two_factor && (data as TwoFactorChallenge).challenge);
}

/** Create an account or sign in. The server sets the session cookie in the reply. */
export async function accountAuth(mode: 'login' | 'register', input: { name?: string; email: string; password: string }): Promise<AccountPayload | TwoFactorChallenge> {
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
  if (data.two_factor) return data as unknown as TwoFactorChallenge;
  saveAuthToken(typeof data.token === 'string' ? data.token : '');
  return data as unknown as AccountPayload;
}

/** POST JSON to an account endpoint and return the parsed reply, with a clear error message. */
async function accountPost<T>(path: string, body: unknown, fallback: string): Promise<T> {
  let res: Response;
  try {
    res = await apiFetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  } catch {
    throw new Error('Could not reach the Keystone server. Check your connection and try again.');
  }
  const data = await apiJson(res);
  if (!res.ok) throw new Error(apiMessage(data, fallback));
  return data as unknown as T;
}

/** Finish a two-factor sign-in with the 6-digit code from the email. Trusts this device. */
export async function loginVerify(challenge: string, code: string): Promise<AccountPayload> {
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (nativeCore()) headers['x-keystone-token'] = '1';
  let res: Response;
  try {
    res = await apiFetch('/api/auth/login/verify', { method: 'POST', headers, body: JSON.stringify({ challenge, code }) });
  } catch {
    throw new Error('Could not reach the Keystone server. Check your connection and try again.');
  }
  const data = await apiJson(res);
  if (!res.ok) throw new Error(apiMessage(data, 'Could not check that code. Try again.'));
  saveAuthToken(typeof data.token === 'string' ? data.token : '');
  return data as unknown as AccountPayload;
}

/** Send a new sign-in code for a pending two-factor challenge. */
export async function loginResend(challenge: string): Promise<{ challenge: string; message: string }> {
  const data = await accountPost<{ challenge: string; message: string }>('/api/auth/login/resend', { challenge }, 'Could not send a new code. Try again in a moment.');
  return { challenge: data.challenge, message: data.message };
}

/** Ask for a password reset link by email. The reply is the same for every address. */
export async function accountForgot(email: string): Promise<{ message: string }> {
  const data = await accountPost<{ message?: string }>('/api/auth/forgot', { email }, 'Could not send the reset email. Try again in a moment.');
  return { message: apiMessage(data as Record<string, unknown>, 'Check your email for a link to choose a new password.') };
}

/** Check whether a reset link is still valid before showing the form. */
export async function accountResetCheck(token: string): Promise<boolean> {
  try {
    const res = await apiFetch(`/api/auth/reset/check?token=${encodeURIComponent(token)}`);
    const data = await apiJson(res);
    return Boolean(data.valid);
  } catch {
    return false;
  }
}

/** Choose a new password with an emailed reset link. */
export async function accountReset(token: string, password: string): Promise<{ message: string }> {
  const data = await accountPost<{ message?: string }>('/api/auth/reset', { token, password }, 'Could not change your password. The link may have expired.');
  return { message: apiMessage(data as Record<string, unknown>, 'Your password is changed.') };
}

/** Two-factor switch and trusted devices for the signed-in account. */
export async function fetchSecurity(): Promise<SecurityState> {
  const res = await apiFetch('/api/account/security', { cache: 'no-store' });
  const data = await apiJson(res);
  if (!res.ok) throw new Error(apiMessage(data, 'Could not load your security settings.'));
  return data as unknown as SecurityState;
}

export function setAccountTwoFactor(on: boolean): Promise<SecurityState> {
  return accountPost<SecurityState>('/api/account/security', { two_factor: on }, 'Could not change two-factor sign-in.');
}

export function changeAccountPassword(current: string, next: string): Promise<{ message: string }> {
  return accountPost<{ ok: boolean; message?: string }>('/api/account/password', { current, new: next }, 'Could not change your password.').then((d) => ({ message: apiMessage(d as Record<string, unknown>, 'Password changed.') }));
}

export function revokeTrustedDevice(id: string): Promise<SecurityState> {
  return accountPost<SecurityState>('/api/account/devices/revoke', { id }, 'Could not forget that device.');
}

/** Optional email types for the signed-in account. */
export async function fetchEmailPrefs(): Promise<EmailPrefsState> {
  const res = await apiFetch('/api/account/emails', { cache: 'no-store' });
  const data = await apiJson(res);
  if (!res.ok) throw new Error(apiMessage(data, 'Could not load your email settings.'));
  return data as unknown as EmailPrefsState;
}

export function saveEmailPrefs(patch: Partial<EmailPrefs>): Promise<EmailPrefsState> {
  return accountPost<EmailPrefsState>('/api/account/emails', patch, 'Could not save your email settings.');
}

/** New features from GitHub releases, cleaned for students. */
export async function fetchWhatsNew(): Promise<WhatsNewRelease[]> {
  try {
    const res = await apiFetch('/api/whats-new', { cache: 'no-store' });
    const data = await apiJson(res);
    return Array.isArray(data.releases) ? (data.releases as unknown as WhatsNewRelease[]) : [];
  } catch {
    return [];
  }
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

/** Delete the signed-in account. It can be restored by signing in again within 3 days. */
export async function accountDelete(password: string): Promise<{ restoreDays: number; message: string }> {
  let res: Response;
  try {
    res = await apiFetch('/api/account/delete', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ password }),
    });
  } catch {
    throw new Error('Could not reach the Keystone server. Check your connection and try again.');
  }
  const data = await apiJson(res);
  if (!res.ok) throw new Error(apiMessage(data, 'Could not delete the account.'));
  return {
    restoreDays: typeof data.restore_days === 'number' ? data.restore_days : 3,
    message: apiMessage(data, 'Your account is deleted.'),
  };
}

/** Send a piece of feedback to the server owner. Works with or without an account. */
export async function sendFeedback(input: { kind: string; message: string; page?: string }): Promise<{ message: string }> {
  let res: Response;
  try {
    res = await apiFetch('/api/feedback', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(input),
    });
  } catch {
    throw new Error('Could not reach the Keystone server. Check your connection and try again.');
  }
  const data = await apiJson(res);
  if (!res.ok) throw new Error(apiMessage(data, 'Could not send your feedback.'));
  return { message: apiMessage(data, 'Thank you. Your feedback was sent.') };
}

/** Call an admin panel endpoint. GET when `body` is omitted, POST JSON otherwise. */
export async function adminRequest<T = Record<string, unknown>>(path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await apiFetch(path, {
      method: body === undefined ? 'GET' : 'POST',
      cache: 'no-store',
      headers: body === undefined ? undefined : { 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new Error('Could not reach the Keystone server. Check your connection and try again.');
  }
  const data = await apiJson(res);
  if (!res.ok) throw new Error(apiMessage(data, `The server returned ${res.status}.`));
  return data as unknown as T;
}

/** Save profile fields (name, username, bio, picture, tags, badges, privacy) for the signed-in account. */
export async function updateAccountProfile(patch: Record<string, unknown>): Promise<AccountPayload> {
  let res: Response;
  try {
    res = await apiFetch('/api/account/profile', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(patch),
    });
  } catch {
    throw new Error('Could not reach the Keystone server. Check your connection and try again.');
  }
  const data = await apiJson(res);
  if (!res.ok) throw new Error(apiMessage(data, 'Could not save your profile.'));
  return data as unknown as AccountPayload;
}

/** Read the signed-in account's friends, requests and own weekly study time. */
export async function fetchSocial(): Promise<SocialPayload> {
  const res = await apiFetch('/api/social', { cache: 'no-store' });
  const data = await apiJson(res);
  if (!res.ok) throw new Error(apiMessage(data, 'Could not load your friends.'));
  return data as unknown as SocialPayload;
}

async function socialPost(path: string, body: unknown): Promise<SocialPayload> {
  const res = await apiFetch(path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await apiJson(res);
  if (!res.ok) throw new Error(apiMessage(data, 'Could not update your friends.'));
  return data as unknown as SocialPayload;
}

/** Send a friend request by friend code or @username. */
export function socialRequest(query: string): Promise<SocialPayload> {
  return socialPost('/api/social/request', { query });
}

/** Accept or decline a friend request. */
export function socialRespond(id: string, accept: boolean): Promise<SocialPayload> {
  return socialPost('/api/social/respond', { id, accept });
}

/** Remove a friend, or cancel a request you sent. */
export function socialRemove(id: string): Promise<SocialPayload> {
  return socialPost('/api/social/remove', { id });
}

/** Block an account. Any friendship or pending request is removed. */
export function socialBlock(id: string): Promise<SocialPayload> {
  return socialPost('/api/social/block', { id });
}

/** Remove a block. */
export function socialUnblock(id: string): Promise<SocialPayload> {
  return socialPost('/api/social/unblock', { id });
}

/** Report an account to the server owner. */
export function socialReport(id: string, reason: string, note: string): Promise<SocialPayload> {
  return socialPost('/api/social/report', { id, reason, note });
}

/** Set or clear your status line (friends see it for 24 hours). */
export function socialSetStatus(text: string): Promise<SocialPayload> {
  return socialPost('/api/social/status', { text });
}

/** Load the conversation with one friend. Their messages are marked as read. */
export async function fetchSocialMessages(withId: string): Promise<SocialMessage[]> {
  let res: Response;
  try {
    res = await apiFetch(`/api/social/messages?with=${encodeURIComponent(withId)}`, { cache: 'no-store' });
  } catch {
    throw new Error('Could not reach the Keystone server. Check your connection and try again.');
  }
  const data = await apiJson(res);
  if (!res.ok) throw new Error(apiMessage(data, 'Could not load your messages.'));
  return Array.isArray(data.messages) ? (data.messages as SocialMessage[]) : [];
}

/** Send a direct message to an accepted friend. */
export async function sendSocialMessage(to: string, body: string): Promise<SocialMessage> {
  let res: Response;
  try {
    res = await apiFetch('/api/social/messages/send', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ to, body }),
    });
  } catch {
    throw new Error('Could not reach the Keystone server. Check your connection and try again.');
  }
  const data = await apiJson(res);
  if (!res.ok) throw new Error(apiMessage(data, 'Could not send your message.'));
  return data.message as SocialMessage;
}

/** Merge the focus sessions recorded on this device with the account on the server. */
export async function syncStudySessionsApi(sessions: { id: string; at: number; minutes: number; subject_id: string; label: string }[]): Promise<StudySyncReply> {
  let res: Response;
  try {
    res = await apiFetch('/api/study/sync', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ sessions }),
    });
  } catch {
    throw new Error('Could not reach the Keystone server.');
  }
  const data = await apiJson(res);
  if (!res.ok) throw new Error(apiMessage(data, 'Could not sync your focus sessions.'));
  return data as unknown as StudySyncReply;
}

/** Share this week's focus minutes with friends. */
export function pushStudyActivity(minutes: number): Promise<{ study_minutes: number; week_key: string }> {
  return socialPost('/api/social/activity', { minutes }).then((p) => ({ study_minutes: p.me?.study_minutes ?? minutes, week_key: p.week_key }));
}

/** Read the server AI limits for this account (or the Free Plan when signed out). */
export async function fetchAiPlan(): Promise<PlanInfo | null> {
  try {
    const res = await apiFetch('/api/ai/plan', { cache: 'no-store' });
    if (!res.ok) return null;
    const data = (await res.json()) as { plan?: PlanInfo };
    return data.plan || null;
  } catch {
    return null;
  }
}

// ----------------------------- own AI key -----------------------------

export interface OwnAiProvider {
  key: string;
  label: string;
  base_url: string;
  model: string;
  /** Extra note shown in the AI settings when this provider is chosen. */
  note?: string;
}

/**
 * AI providers a student can use with their own key. Only HTTPS endpoints are
 * allowed because the browser calls them directly from this device.
 */
export const OWN_AI_PROVIDERS: OwnAiProvider[] = [
  { key: 'openai', label: 'OpenAI', base_url: 'https://api.openai.com/v1', model: 'gpt-4o-mini' },
  { key: 'openrouter', label: 'OpenRouter', base_url: 'https://openrouter.ai/api/v1', model: 'openai/gpt-4o-mini' },
  { key: 'groq', label: 'Groq', base_url: 'https://api.groq.com/openai/v1', model: 'llama-3.3-70b-versatile' },
  { key: 'gemini', label: 'Google Gemini', base_url: 'https://generativelanguage.googleapis.com/v1beta/openai', model: 'gemini-2.0-flash' },
  { key: 'deepseek', label: 'DeepSeek', base_url: 'https://api.deepseek.com/v1', model: 'deepseek-chat' },
  { key: 'mistral', label: 'Mistral', base_url: 'https://api.mistral.ai/v1', model: 'mistral-small-latest' },
  { key: 'xai', label: 'xAI', base_url: 'https://api.x.ai/v1', model: 'grok-3-mini' },
  {
    key: 'omniroute',
    label: 'Omniroute (my own server)',
    base_url: '',
    model: 'auto',
    note: 'Your Omniroute runs on a cloud home server, so enter its public HTTPS connection address (for example through a tunnel or reverse proxy), not just a public IP. The address must start with https://.',
  },
  { key: 'custom', label: 'Other OpenAI-compatible API', base_url: '', model: '', note: 'Enter any OpenAI-compatible endpoint that starts with https://.' },
];

/** Find one of the own-key providers by its key, falling back to custom. */
export function ownAiProvider(key: string | undefined | null): OwnAiProvider {
  return OWN_AI_PROVIDERS.find((p) => p.key === key) || OWN_AI_PROVIDERS[OWN_AI_PROVIDERS.length - 1];
}

const EMPTY_OWN_AI: OwnAiKey = { enabled: false, provider: 'openai', base_url: '', model: '', api_key: '' };

/** Read the own AI provider settings saved on this device. */
export function loadOwnAiKey(): OwnAiKey {
  try {
    const raw = localStorage.getItem(STORAGE.ownAi);
    if (!raw) return { ...EMPTY_OWN_AI };
    const p = JSON.parse(raw) as Partial<OwnAiKey>;
    return {
      enabled: Boolean(p.enabled),
      provider: typeof p.provider === 'string' && p.provider ? p.provider : 'openai',
      base_url: typeof p.base_url === 'string' ? p.base_url : '',
      model: typeof p.model === 'string' ? p.model : '',
      api_key: typeof p.api_key === 'string' ? p.api_key : '',
    };
  } catch {
    return { ...EMPTY_OWN_AI };
  }
}

/** Save own AI provider settings on this device only. They are never sent to the Keystone server. */
export function saveOwnAiKey(value: OwnAiKey): void {
  try {
    localStorage.setItem(STORAGE.ownAi, JSON.stringify(value));
  } catch {
    /* ignore */
  }
}

/** True when an own key has every field filled in (the URL is checked separately). */
function ownAiComplete(own: OwnAiKey): boolean {
  return Boolean(own.enabled && own.api_key.trim() && own.base_url.trim() && own.model.trim());
}

/** True when a complete, HTTPS own AI key is saved on this device, so AI calls go straight to that provider. */
export function ownAiKeyActive(): boolean {
  const own = loadOwnAiKey();
  return ownAiComplete(own) && /^https:\/\//i.test(own.base_url.trim());
}

/** Send one tiny message with an own key (the saved one by default) and return the reply. Used by the Test button. */
export async function testOwnAiKey(own: OwnAiKey = loadOwnAiKey()): Promise<string> {
  if (!ownAiComplete(own)) {
    throw new AiRequestError('Add your API key, base URL and model first, then press Test.', 'own_missing');
  }
  return ownAiChat([{ role: 'user', content: 'Reply with exactly one word: ready' }], {}, own);
}

function ownAiUrl(base: string): string {
  const clean = base.trim().replace(/\/+$/, '');
  return clean.endsWith('/chat/completions') ? clean : `${clean}/chat/completions`;
}

async function ownAiChat(messages: ChatMsg[], options: AiChatOptions, own: OwnAiKey): Promise<string> {
  if (!/^https:\/\//i.test(own.base_url.trim())) {
    throw new AiRequestError('Your own AI base URL must start with https://. Change it in Settings → AI.', 'own_url');
  }
  const wantsStream = Boolean(options.onDelta);
  let response: Response;
  try {
    response = await fetch(ownAiUrl(own.base_url), {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${own.api_key.trim()}` },
      body: JSON.stringify({
        model: own.model.trim(),
        messages: messages.map((m) => ({ role: m.role, content: m.content })),
        stream: wantsStream,
      }),
      signal: options.signal,
    });
  } catch (error) {
    if (isAbortError(error)) throw error;
    if (!isOnline()) throw new AiRequestError('You are offline. AI features need a connection — notes, cards, Smart Mix and tasks still work.', 'offline');
    throw new AiRequestError('Could not reach your AI provider. Check its base URL and your connection.', 'own_network');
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
          /* ignore keep-alives */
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
      throw new AiRequestError('The connection to your AI provider dropped. Try again.', 'stream_error');
    }
    if (!full.trim()) throw new AiRequestError('Your AI provider returned an empty answer.', 'empty');
    return full;
  }
  let payload: Record<string, unknown> = {};
  try {
    payload = (await response.json()) as Record<string, unknown>;
  } catch {
    /* handled below */
  }
  if (!response.ok) {
    const message = typeof payload.message === 'string' ? payload.message : '';
    if (response.status === 401 || response.status === 403) {
      throw new AiRequestError('Your AI provider rejected the key. Check the key in Settings → AI.', 'own_key');
    }
    if (response.status === 429) throw new AiRequestError('Your AI provider is rate limiting requests. Wait a moment and try again.', 'own_rate');
    throw new AiRequestError(message || `Your AI provider returned ${response.status}. Check the model name and key.`, `own_http_${response.status}`);
  }
  const content = payload as { choices?: { message?: { content?: string } }[]; content?: string };
  const text = content.choices?.[0]?.message?.content ?? (typeof content.content === 'string' ? content.content : '');
  if (!text) throw new AiRequestError('Your AI provider returned an empty answer.', 'empty');
  return text;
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
  const code = typeof payload.error === 'string' ? payload.error : '';
  if (code === 'sign_in_required') return message || 'Sign in to use the Keystone AI. You can also add your own API key in Settings → AI.';
  if (code === 'ai_limit_reached' || code === 'plan_limit') return message || 'You reached your plan limit for the server AI. Add your own API key or try again later.';
  if (status === 401 || status === 403) return 'The AI service rejected the server key. AI will work again once the server AI settings are fixed.';
  if (status === 429) return 'The AI service is busy or you reached its rate limit. Wait a moment and try again.';
  if (status === 502 || status === 503 || status === 504) return message || 'The AI service is not reachable right now. Check your connection and try again in a moment.';
  return message || 'The AI request failed. Try again.';
}

/**
 * Call AI. A saved own key sends the request straight from this device to the student's
 * provider. Only admin accounts can fall back to the server AI.
 */
export async function aiChat(messages: ChatMsg[], options: AiChatOptions = {}): Promise<string> {
  const own = loadOwnAiKey();
  if (ownAiComplete(own)) {
    return ownAiChat(messages, options, own);
  }
  if (!loadAccountCache()?.is_admin) {
    throw new AiRequestError('Add your own AI API key in Settings → AI to use AI features. The key is stored only on this device.', 'own_key_required');
  }
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  const wantsStream = Boolean(options.onDelta);
  let response: Response;
  try {
    response = await fetch(apiUrl('/api/ai/chat'), withAuthHeaders({
      method: 'POST',
      headers,
      body: JSON.stringify({ messages: messages.map((m) => ({ role: m.role, content: m.content })), stream: wantsStream }),
      signal: options.signal,
    }));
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
    /** Injected by the Android shell so the web client knows it runs inside the mobile app. */
    __KEYSTONE_MOBILE__?: boolean;
  }
}

/** True inside the Android/iOS Tauri shell. */
export function isMobileShell(): boolean {
  if (typeof window === 'undefined') return false;
  if (window.__KEYSTONE_MOBILE__ === true) return true;
  return '__TAURI_INTERNALS__' in window && typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '');
}

/** True inside the installed Keystone app shell (Windows or Android), not a browser tab. */
export function isAppShell(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

/** The fixed Keystone server address. There is no option to use a different server. */
export function serverUrl(): string {
  return KEYSTONE_SERVER_URL;
}

/**
 * Base for API calls. The Windows and Android apps always call https://keystone.ddnsfree.com.
 * The website calls the same server that served the page (https://keystone.ddnsfree.com).
 */
export function apiBase(): string {
  if (typeof window === 'undefined') return '';
  return isAppShell() ? KEYSTONE_SERVER_URL : '';
}

/** Where AI and health requests go. */
function apiUrl(path: string): string {
  const base = apiBase();
  return base ? `${base}${path}` : path;
}

export async function fetchServerInfo(): Promise<ServerInfo | null> {
  try {
    // Send the session so signed-in users get the server AI status too. Anonymous visitors
    // only receive the public status, name and version.
    const url = apiUrl('/api/health');
    const headers = new Headers();
    const token = currentAuthToken();
    if (token) headers.set('authorization', `Bearer ${token}`);
    const credentials: RequestCredentials = token || isMobileShell() ? 'omit' : 'include';
    const response = await fetchWithTimeout(url, { cache: 'no-store', headers, credentials }, 5000);
    if (!response.ok) return null;
    return (await response.json()) as ServerInfo;
  } catch {
    return null;
  }
}

// ----------------------------- admin server update -----------------------------

/**
 * Call an admin endpoint as the signed-in account (cookie on the website, Bearer token in
 * apps). The server allows it only when that account is the server admin account.
 */
function adminFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const url = apiUrl(path);
  const headers = new Headers(init.headers ?? undefined);
  const bearer = currentAuthToken();
  if (bearer && !headers.has('authorization')) headers.set('authorization', `Bearer ${bearer}`);
  if (nativeCore() && !headers.has('x-keystone-token')) headers.set('x-keystone-token', '1');
  const credentials: RequestCredentials = init.credentials || (isCrossOriginUrl(url) ? 'omit' : 'include');
  return fetchWithTimeout(url, { ...init, headers, credentials }, 20000);
}

/** Compare the server checkout with GitHub (server admin account only). */
export async function fetchServerUpdateStatus(): Promise<ServerUpdateStatus> {
  let res: Response;
  try {
    res = await adminFetch('/api/admin/update', { cache: 'no-store' });
  } catch {
    throw new Error('Could not reach the Keystone server.');
  }
  const data = await apiJson(res);
  if (!res.ok) throw new Error(apiMessage(data, 'Could not check the server for updates.'));
  return data as unknown as ServerUpdateStatus;
}

/** Ask the server to pull, rebuild and restart (server admin account only). */
export async function startServerUpdate(): Promise<{ started: boolean; message?: string }> {
  let res: Response;
  try {
    res = await adminFetch('/api/admin/update', { method: 'POST' });
  } catch {
    throw new Error('Could not reach the Keystone server.');
  }
  const data = await apiJson(res);
  if (!res.ok) throw new Error(apiMessage(data, 'Could not start the server update.'));
  return {
    started: Boolean(data.started),
    message: typeof data.message === 'string' ? data.message : '',
  };
}

/** Turn the opt-in "Update after release" switch on or off (server admin account only). */
export async function setServerAutoUpdate(enabled: boolean): Promise<{ enabled: boolean; message?: string }> {
  let res: Response;
  try {
    res = await adminFetch('/api/admin/auto-update', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ enabled }),
    });
  } catch {
    throw new Error('Could not reach the Keystone server.');
  }
  const data = await apiJson(res);
  if (!res.ok) throw new Error(apiMessage(data, 'Could not change the update setting.'));
  return { enabled: Boolean(data.enabled), message: typeof data.message === 'string' ? data.message : '' };
}

// ----------------------------- app updates -----------------------------

/** Compare two dotted version strings (for example 0.1.13 > 0.1.12). */
export function isNewerVersion(latest: string, current: string): boolean {
  const parse = (value: string) =>
    value
      .trim()
      .replace(/^v/i, '')
      .split(/[^0-9]+/)
      .filter(Boolean)
      .slice(0, 3)
      .map((part) => Number(part) || 0);
  const a = parse(latest);
  const b = parse(current);
  if (a.length === 0) return false;
  for (let i = 0; i < 3; i += 1) {
    const diff = (a[i] || 0) - (b[i] || 0);
    if (diff !== 0) return diff > 0;
  }
  return false;
}

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs: number): Promise<Response> {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    return await fetch(url, controller ? { ...init, signal: controller.signal } : init);
  } finally {
    if (timer !== null) clearTimeout(timer);
  }
}

/** Ask the Keystone server for the newest app build (Android APK or Windows installer), with GitHub as a fallback. */
export async function fetchAppUpdate(version: string): Promise<AppUpdateInfo> {
  if (!isOnline()) throw new Error('You are offline. Keystone will check for app updates when you reconnect.');
  const platform = isMobileShell() ? 'android' : 'windows';
  let serverError = '';
  try {
    const response = await fetchWithTimeout(
      apiUrl(`/api/app/update?platform=${platform}&version=${encodeURIComponent(version)}`),
      { cache: 'no-store' },
      8000,
    );
    if (response.ok) {
      const data = (await response.json()) as Partial<AppUpdateInfo> & { ok?: boolean; message?: string };
      if (data.ok && data.latest_version && data.url) {
        const url = data.url.startsWith('https://') ? data.url : data.url.startsWith('/') ? apiUrl(data.url) : '';
        if (!url.startsWith('https://')) {
          serverError = 'The update server offered an insecure link.';
        } else {
        return {
          ok: true,
          platform: data.platform || platform,
          latest_version: data.latest_version,
          current_version: data.current_version || version,
          available: Boolean(data.available && isNewerVersion(data.latest_version, version)),
          file: typeof data.file === 'string' ? data.file : undefined,
          url,
          size: Number(data.size) || 0,
          updated: Number(data.updated) || 0,
          sha256: typeof data.sha256 === 'string' ? data.sha256 : '',
        };
      }
      }
      if (data.message) serverError = data.message;
    } else {
      serverError = `The update server returned ${response.status}. Try again.`;
    }
  } catch {
    serverError = 'Could not reach the Keystone server. Check your connection and try again.';
  }
  // Fallback: ask GitHub directly, so updates still work away from the Keystone server.
  try {
    const response = await fetchWithTimeout(
      `https://api.github.com/repos/${GITHUB_REPO}/releases/latest`,
      { headers: { Accept: 'application/vnd.github+json' }, cache: 'no-store' },
      8000,
    );
    if (response.ok) {
      const release = (await response.json()) as {
        tag_name?: string;
        published_at?: string;
        assets?: { name?: string; browser_download_url?: string; size?: number }[];
      };
      const latest = String(release.tag_name || '').trim().replace(/^v/i, '');
      const assets = release.assets || [];
      const isWindows = platform === 'windows';
      const matches = assets.filter((a) => {
        const name = String(a.name || '');
        if (!/keystone/i.test(name)) return false;
        return isWindows ? /\.(exe|msi)$/i.test(name) : /\.apk$/i.test(name);
      });
      const asset = isWindows
        ? matches.find((a) => /(setup|installer)\.exe$|\.msi$/i.test(String(a.name || ''))) || matches.find((a) => !/portable/i.test(String(a.name || ''))) || matches[0]
        : matches[0];
      if (latest && asset?.browser_download_url) {
        const parsed = Date.parse(String(release.published_at || ''));
        return {
          ok: true,
          platform,
          latest_version: latest,
          current_version: version,
          available: isNewerVersion(latest, version),
          file: asset.name,
          url: asset.browser_download_url,
          size: Number(asset.size) || 0,
          updated: Number.isFinite(parsed) ? parsed : 0,
          sha256: '',
        };
      }
    }
  } catch {
    /* GitHub not reachable: keep the server message below */
  }
  throw new Error(serverError || 'No app build is available yet.');
}

/** Open the native installer for the update URL (Android APK or Windows setup). */
export async function installNativeUpdate(url: string): Promise<void> {
  if (!url) throw new Error('No update link is available. Check for an update again.');
  if (!isAppShell()) throw new Error('Updates install only in the Keystone app.');
  const core = await import('@tauri-apps/api/core');
  await core.invoke(isMobileShell() ? 'install_android_update' : 'install_windows_update', { url });
}

// ----------------------------- cloud sync -----------------------------

export function defaultCloudMeta(): CloudMeta {
  return { code: '', autoSync: true, connected: false, cursor: 0, lastSyncAt: null };
}

export function getCloudMeta(): CloudMeta {
  return loadJson<CloudMeta>(STORAGE.sync, defaultCloudMeta());
}

export function saveCloudMeta(meta: CloudMeta): void {
  saveJson(STORAGE.sync, meta);
}

const GUEST_KEY = 'keystone.guest.v1';

/** True when this device chose "Continue without an account". */
export function isGuestMode(): boolean {
  try {
    return localStorage.getItem(GUEST_KEY) === '1';
  } catch {
    return false;
  }
}

/** Remember (or forget) that this device works without an account. */
export function setGuestMode(on: boolean): void {
  try {
    if (on) localStorage.setItem(GUEST_KEY, '1');
    else localStorage.removeItem(GUEST_KEY);
  } catch {
    /* storage may be unavailable */
  }
}

/** True when a signed-in session token is stored on this device (native apps). */
export function hasAuthToken(): boolean {
  return Boolean(currentAuthToken());
}

/**
 * What the Android background worker needs to check for alerts while the app is closed.
 * It returns the fixed Keystone server address and the app session token; the native side
 * keeps them in private app storage and never sends them anywhere except that server.
 */
export function nativeBackgroundAuth(): { serverUrl: string; token: string; code: string } {
  return {
    serverUrl: serverUrl(),
    token: currentAuthToken(),
    code: (getCloudMeta().code || '').trim(),
  };
}

/** Quick check whether this browser or app is already signed in (used before the first screen). */
export async function checkSignedIn(timeoutMs = 2500): Promise<AccountPayload | null> {
  const base = apiBase();
  const url = base ? `${base}/api/auth/me` : '/api/auth/me';
  const headers = new Headers();
  const token = currentAuthToken();
  if (token) headers.set('authorization', `Bearer ${token}`);
  if (nativeCore()) headers.set('x-keystone-token', '1');
  const credentials: RequestCredentials = isCrossOriginUrl(url) ? 'omit' : 'include';
  try {
    const res = await fetchWithTimeout(url, { cache: 'no-store', headers, credentials }, timeoutMs);
    if (!res.ok) return null;
    const data = (await res.json()) as Partial<AccountPayload> & { authenticated?: boolean };
    if (data.token) saveAuthToken(data.token);
    return data.authenticated && data.user && data.code ? (data as AccountPayload) : null;
  } catch {
    return null;
  }
}

export function resolveServerBase(): string {
  // The Keystone server is fixed: apps always call https://keystone.ddnsfree.com and the
  // website calls the server that served it.
  const base = apiBase();
  return base || window.location.origin;
}

/** Error used when the sync server cannot be reached right now (offline use is fine; sync retries later). */
function syncUnreachableError(): Error {
  const error = new Error('Sync will resume when the sync server is back.') as Error & { code?: string };
  error.code = 'sync_unreachable';
  return error;
}

/** True when a sync attempt failed because the server or network is not reachable right now. */
export function isSyncUnreachable(error: unknown): boolean {
  return Boolean(error && typeof error === 'object' && (error as { code?: string }).code === 'sync_unreachable');
}

export async function syncTransport(
  workspace: string,
  since: number,
  records: SyncRecord[],
): Promise<{ cursor: number; records: SyncRecord[]; applied: number; ignored: number }> {
  const base = resolveServerBase();
  const url = base === window.location.origin ? '/api/sync' : `${base}/api/sync`;
  let response: Response;
  try {
    response = await fetchWithTimeout(url, withAuthHeaders({
      method: 'POST',
      headers: withAuthHeader({ 'content-type': 'application/json' }),
      credentials: isCrossOriginUrl(url) ? 'omit' : 'include',
      body: JSON.stringify({ workspace, since, records }),
    }), 20000);
  } catch {
    throw syncUnreachableError();
  }
  // A reverse proxy answers 502/503/504 while the Keystone server restarts or is down.
  // Treat that like an unreachable server, not a sync error the student must fix.
  if (response.status === 502 || response.status === 503 || response.status === 504) {
    throw syncUnreachableError();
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
