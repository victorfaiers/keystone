// Full user backup: one JSON file with the workspace (including synced documents), sync
// records and the local mirrors of study data (calendar, revision plan, Pomodoro settings
// and past-paper results). Works signed in or not.

import { command } from './core';
import { refreshKoEditsCache } from './koTools';
import type { AccountState, SyncRecord, Workspace } from './types';

export const BACKUP_FORMAT = 'keystone-backup';
export const BACKUP_VERSION = 2;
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
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    created_at: Date.now(),
    app_version: opts.version,
    account: opts.account ? { name: opts.account.user.name, email: opts.account.user.email } : null,
    workspace,
    records,
    device,
  };
}

export type ParsedBackup =
  | { kind: 'full'; workspace: Workspace; records: SyncRecord[]; device: DeviceExtras; accountEmail: string | null }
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
    return { kind: 'full', workspace: ws, records, device, accountEmail: account?.email || null };
  }
  if (obj.format === 'keystone-account-backup' && Array.isArray(obj.records)) {
    return { kind: 'account', records: obj.records as SyncRecord[] };
  }
  // Raw workspace export from older Keystone versions (or Settings -> Export).
  if ('profile' in obj || 'cards' in obj || 'notes' in obj || 'tasks' in obj) {
    return { kind: 'workspace', workspace: obj as unknown as Workspace };
  }
  throw new Error('That file is not a Keystone backup. Choose a backup made with “Download my backup”.');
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
  refreshKoEditsCache();
}
