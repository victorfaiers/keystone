// Full user backup: one JSON file with the workspace (including synced documents), sync
// records and the local mirrors of study data (calendar, revision plan, Pomodoro settings
// and past-paper results). Works signed in or not.

import { command, loadOwnAiKey, saveOwnAiKey } from './core';
import { refreshKoEditsCache } from './koTools';
import type { AccountState, OwnAiKey, SyncRecord, UserProfile, Workspace } from './types';

export const BACKUP_FORMAT = 'keystone-backup';
export const BACKUP_VERSION = 3;
export const PENDING_RESTORE_KEY = 'keystone.pending-restore.v1';

/** Study-data mirrors kept in localStorage; the synced documents in the workspace hold the same data. */
export const DEVICE_KEYS = {
  calendar: 'keystone.calendar.v1',
  revision: 'keystone.revision.v1',
  pomodoro: 'keystone.pomodoro.v1',
  results: 'keystone.papers.v1',
  papers: 'keystone.papers.v1',
  attempt: 'keystone.papers.attempt.v1',
  history: 'keystone.papers.history.v1',
  customPapers: 'keystone.papers.custom.v1',
  mistakes: 'keystone.papers.mistakes.v1',
  mocks: 'keystone.papers.mocks.v1',
  examPlan: 'keystone.papers.examplan.v1',
  coverChecks: 'keystone.papers.cover.v1',
  prefs: 'keystone.ui.prefs.v1',
  notices: 'keystone.ui.notices.v1',
  notify: 'keystone.notify.v1',
  profiles: 'keystone.profile.v1',
  koEdits: 'keystone.ko.edits.v1',
} as const;

export type DeviceKey = keyof typeof DEVICE_KEYS;
export type DeviceExtras = Partial<Record<DeviceKey, unknown>>;

export interface FullBackup {
  format: string;
  version: number;
  created_at: number;
  app_version: string;
  account: { name: string; email: string } | null;
  /** Account profile: picture, bio, tags, badges, privacy switches. */
  profile?: UserProfile | null;
  workspace: Workspace | null;
  records: SyncRecord[];
  device: DeviceExtras;
}

/** Build a backup from the current device. */
export function buildFullBackup(opts: { workspaceJson: string; version: string; account: AccountState | null }): FullBackup {
  let workspace: Workspace | null = null;
  try {
    workspace = JSON.parse(opts.workspaceJson) as Workspace;
  } catch {
    workspace = null;
  }
  let records: SyncRecord[] = [];
  try {
    records = command<{ records: SyncRecord[] }>('sync_records').data.records;
  } catch {
    records = [];
  }
  const device: DeviceExtras = {};
  for (const name of Object.keys(DEVICE_KEYS) as DeviceKey[]) {
    try {
      const raw = localStorage.getItem(DEVICE_KEYS[name]);
      if (raw) device[name] = JSON.parse(raw);
    } catch {
      /* skip a damaged entry; the rest of the backup is still good */
    }
  }
  // App settings that live in localStorage: the AI provider choice (never the key itself)
  // and notification settings. Theme, timetable, study history and profiles are in the
  // device extras above, so a new device can be set up from one file.
  try {
    const own = loadOwnAiKey();
    if (own.provider || own.base_url || own.model || own.enabled) {
      (device as Record<string, unknown>).ownAi = { enabled: own.enabled, provider: own.provider, base_url: own.base_url, model: own.model };
    }
  } catch {
    /* skip the AI settings; the rest of the backup is still good */
  }
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    created_at: Date.now(),
    app_version: opts.version,
    account: opts.account ? { name: opts.account.user.name, email: opts.account.user.email } : null,
    profile: opts.account?.profile ? { ...opts.account.profile } : null,
    workspace,
    records,
    device,
  };
}

export type ParsedBackup =
  | { kind: 'full'; workspace: Workspace; records: SyncRecord[]; device: DeviceExtras; accountEmail: string | null; profile: UserProfile | null }
  | { kind: 'account'; records: SyncRecord[] }
  | { kind: 'workspace'; workspace: Workspace };

/** Read a backup file. Accepts the full backup, a raw workspace export, and a server account backup. */
export function parseBackup(text: string): ParsedBackup {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('That file is not valid JSON.');
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error('That file is not a Keystone backup.');
  }
  const obj = data as Record<string, unknown>;
  if (obj.format === BACKUP_FORMAT) {
    const ws = obj.workspace as Workspace | null;
    if (!ws || typeof ws !== 'object') throw new Error('This backup has no workspace inside.');
    const records = Array.isArray(obj.records) ? (obj.records as SyncRecord[]) : [];
    const device = obj.device && typeof obj.device === 'object' ? (obj.device as DeviceExtras) : {};
    const account = obj.account && typeof obj.account === 'object' ? (obj.account as { email?: string }) : null;
    const profile = obj.profile && typeof obj.profile === 'object' && !Array.isArray(obj.profile) ? (obj.profile as UserProfile) : null;
    return { kind: 'full', workspace: ws, records, device, accountEmail: account?.email || null, profile };
  }
  if (obj.format === 'keystone-account-backup' && Array.isArray(obj.records)) {
    return { kind: 'account', records: obj.records as SyncRecord[] };
  }
  // Raw workspace export from older Keystone versions (or Settings -> Export).
  if ('profile' in obj || 'cards' in obj || 'notes' in obj || 'tasks' in obj) {
    return { kind: 'workspace', workspace: obj as unknown as Workspace };
  }
  throw new Error('That file is not a Keystone backup. Choose a backup made with “Save backup file” in Settings → Data & updates.');
}

/** Remember a restored backup until the account can be updated (for example while offline). */
export function savePendingRestore(accountEmail: string | null, records: SyncRecord[]): void {
  try {
    localStorage.setItem(PENDING_RESTORE_KEY, JSON.stringify({ accountEmail, records }));
  } catch {
    /* storage blocked: the device copy is still restored */
  }
}

export function loadPendingRestore(): { accountEmail: string | null; records: SyncRecord[] } | null {
  try {
    const raw = localStorage.getItem(PENDING_RESTORE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as { accountEmail?: string | null; records?: SyncRecord[] };
    if (!Array.isArray(data.records)) return null;
    return { accountEmail: data.accountEmail || null, records: data.records };
  } catch {
    return null;
  }
}

export function clearPendingRestore(): void {
  try {
    localStorage.removeItem(PENDING_RESTORE_KEY);
  } catch {
    /* ignore */
  }
}

/** Put the device-only study data from a backup back into local storage. */
export function restoreDeviceExtras(device: DeviceExtras): void {
  for (const name of Object.keys(DEVICE_KEYS) as DeviceKey[]) {
    if (!(name in device)) continue;
    try {
      const value = device[name];
      if (value === null || value === undefined) localStorage.removeItem(DEVICE_KEYS[name]);
      else localStorage.setItem(DEVICE_KEYS[name], JSON.stringify(value));
    } catch {
      /* skip anything that cannot be stored */
    }
  }
  // Own AI settings: keep this device's API key (it is never written into a backup) and
  // restore the provider, base URL, model and on/off switch. Without a saved key the switch
  // stays off until the student pastes the key again.
  const ownBackup = (device as Record<string, unknown>).ownAi as Partial<OwnAiKey> | undefined;
  if (ownBackup && typeof ownBackup === 'object') {
    try {
      const current = loadOwnAiKey();
      const key = current.api_key.trim();
      saveOwnAiKey({
        enabled: Boolean(ownBackup.enabled && key),
        provider: typeof ownBackup.provider === 'string' && ownBackup.provider ? ownBackup.provider : current.provider,
        base_url: typeof ownBackup.base_url === 'string' ? ownBackup.base_url : current.base_url,
        model: typeof ownBackup.model === 'string' ? ownBackup.model : current.model,
        api_key: current.api_key,
      });
    } catch {
      /* skip the AI settings */
    }
  }
  refreshKoEditsCache();
}
