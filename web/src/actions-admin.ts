// Actions for the admin panel, feedback, account deletion, personalisation, accountless sync
// and revision load settings. Kept in one module so actions.ts stays readable.
import type { App } from './app';
import {
  accountDelete, adminRequest, clearAuthToken, clearDeviceWorkspace, clearNativeStorage, fetchServerInfo,
  getCloudMeta, isOnline, saveCloudMeta, sendFeedback, setGuestMode,
} from './core';
import { copyText, generateSyncCode } from './ui';
import { subjectIds, subjectInfo } from './derive';
import { applyTheme, loadPrefs, savePrefs } from './examStore';
import type { AccentName, DensityName, FontName, FontSizeName } from './examStore';
import type { AdminAccount, AdminAiConfig, AdminBackup, AdminOverview, AdminReport, FeedbackItem, ServerUpdateStatus } from './types';
import type { AdminTab } from './uistate';
import {
  DEFAULT_PAUSED_SUBJECTS, defaultRevisionSubjects, loadRevisionStore, normalizeRevisionConfig, revisionMinutes, saveRevisionStore,
} from './revision';

export interface AiProviderPreset {
  key: string;
  label: string;
  base_url: string;
  model: string;
}

/** Providers offered in the admin AI config form. Any OpenAI-compatible endpoint works. */
export const AI_PROVIDER_PRESETS: AiProviderPreset[] = [
  { key: 'omniroute', label: 'Omniroute (local router)', base_url: 'http://localhost:20128/v1', model: 'auto' },
  { key: 'openai', label: 'OpenAI', base_url: 'https://api.openai.com/v1', model: 'gpt-4o-mini' },
  { key: 'openrouter', label: 'OpenRouter', base_url: 'https://openrouter.ai/api/v1', model: 'openai/gpt-4o-mini' },
  { key: 'groq', label: 'Groq', base_url: 'https://api.groq.com/openai/v1', model: 'llama-3.3-70b-versatile' },
  { key: 'gemini', label: 'Google Gemini', base_url: 'https://generativelanguage.googleapis.com/v1beta/openai', model: 'gemini-2.0-flash' },
  { key: 'deepseek', label: 'DeepSeek', base_url: 'https://api.deepseek.com/v1', model: 'deepseek-chat' },
  { key: 'mistral', label: 'Mistral', base_url: 'https://api.mistral.ai/v1', model: 'mistral-small-latest' },
  { key: 'xai', label: 'xAI', base_url: 'https://api.x.ai/v1', model: 'grok-3-mini' },
  { key: 'ollama', label: 'Ollama (local)', base_url: 'http://localhost:11434/v1', model: 'llama3.1' },
  { key: 'custom', label: 'Other OpenAI-compatible', base_url: '', model: '' },
];

const PERMISSION_LABELS: Record<string, string> = {
  backups: 'Backups',
  accounts: 'Accounts',
  health: 'Health',
  ai: 'AI config',
  server: 'Server restart and updates',
  feedback: 'Feedback',
};

export function permissionLabel(key: string): string {
  return PERMISSION_LABELS[key] || key;
}

export function providerKeyFor(providerLabel: string): string {
  const label = (providerLabel || '').trim().toLowerCase();
  const hit = AI_PROVIDER_PRESETS.find((p) => p.key !== 'custom' && (p.key === label || p.label.toLowerCase() === label));
  return hit ? hit.key : 'custom';
}

function msg(error: unknown): string {
  return error instanceof Error ? error.message : String(error ?? 'Something went wrong.');
}

/** True when the signed-in account can use this part of the admin panel. */
export function adminCan(app: App, perm: string): boolean {
  const account = app.ui.account;
  if (!account?.is_admin) return false;
  if (account.is_owner || (account.permissions || []).includes('*')) return true;
  return (account.permissions || []).includes(perm);
}

const TAB_PERMISSION: Record<AdminTab, string> = {
  overview: '',
  accounts: 'accounts',
  backups: 'backups',
  ai: 'ai',
  feedback: 'feedback',
  reports: 'accounts',
  server: 'server',
};

export function adminTabAllowed(app: App, tab: AdminTab): boolean {
  const perm = TAB_PERMISSION[tab];
  return !perm || adminCan(app, perm);
}

function firstAllowedTab(app: App, wanted: AdminTab): AdminTab {
  if (adminTabAllowed(app, wanted)) return wanted;
  const order: AdminTab[] = ['overview', 'accounts', 'backups', 'ai', 'feedback', 'reports', 'server'];
  return order.find((t) => adminTabAllowed(app, t)) || 'overview';
}

function applyAccounts(app: App, data: { accounts?: AdminAccount[]; permissions?: string[]; message?: string }): void {
  const ui = app.ui.admin;
  if (Array.isArray(data.accounts)) ui.accounts = data.accounts;
  if (Array.isArray(data.permissions) && data.permissions.length > 0) ui.accountPermissions = data.permissions;
  if (data.message) {
    ui.message = data.message;
    ui.ok = true;
    app.toast(data.message, 'success');
  }
}

/** Load the data for the open admin tab from the server. */
export async function loadAdmin(app: App): Promise<void> {
  const ui = app.ui.admin;
  if (!app.ui.account?.is_admin) return;
  ui.tab = firstAllowedTab(app, ui.tab);
  ui.loading = true;
  ui.error = '';
  try {
    if (ui.tab === 'overview') {
      const overview = await adminRequest<AdminOverview>('/api/admin/overview');
      ui.overview = overview;
      if (overview.repo) ui.repo = overview.repo;
      if (overview.permissions?.length) ui.accountPermissions = overview.permissions;
    } else if (ui.tab === 'accounts') {
      const res = await adminRequest<{ accounts: AdminAccount[]; permissions: string[] }>('/api/admin/accounts');
      ui.accounts = res.accounts || [];
      if (res.permissions?.length) ui.accountPermissions = res.permissions;
    } else if (ui.tab === 'backups') {
      const res = await adminRequest<{ backups: AdminBackup[] }>('/api/admin/backups');
      ui.backups = res.backups || [];
    } else if (ui.tab === 'ai') {
      const res = await adminRequest<{ ai: AdminAiConfig; saved_to_file: boolean }>('/api/admin/ai-config');
      ui.ai = res.ai;
      ui.aiSavedToFile = res.saved_to_file;
      if (!ui.aiDraft.base_url && !ui.aiDraft.model) {
        ui.aiDraft = {
          provider: providerKeyFor(res.ai.provider),
          base_url: res.ai.base_url || '',
          api_key: '',
          model: res.ai.model || '',
        };
      }
    } else if (ui.tab === 'feedback') {
      const res = await adminRequest<{ feedback: FeedbackItem[] }>('/api/admin/feedback');
      ui.feedback = res.feedback || [];
    } else if (ui.tab === 'reports') {
      const res = await adminRequest<{ reports: AdminReport[] }>('/api/admin/reports');
      ui.reports = res.reports || [];
    } else if (ui.tab === 'server') {
      await loadServerStatus(app);
    }
  } catch (error) {
    ui.error = msg(error);
  }
  ui.loading = false;
  if (app.ui.modal === 'admin') app.render();
}

async function loadServerStatus(app: App): Promise<void> {
  const repo = await adminRequest<ServerUpdateStatus>('/api/admin/update');
  app.ui.admin.repo = repo;
  app.ui.serverAdmin.status = repo;
}

/** Open the admin panel (only works for owner and admin accounts). */
export function openAdmin(app: App): void {
  if (!app.ui.account?.is_admin) {
    app.toast('The admin panel is only for admin accounts.', 'info');
    return;
  }
  const ui = app.ui.admin;
  ui.error = '';
  ui.message = '';
  ui.ok = null;
  ui.editingAccountId = null;
  ui.tab = firstAllowedTab(app, ui.tab);
  app.ui.modal = 'admin';
  app.render();
  void loadAdmin(app);
}

function openFeedback(app: App): void {
  const f = app.ui.feedback;
  f.error = '';
  f.sent = false;
  f.busy = false;
  app.ui.modal = 'feedback';
  app.render();
}

function setPref(app: App, pref: string, value: string): void {
  const prefs = { ...loadPrefs() };
  if (pref === 'accent' && ['pine', 'cobalt', 'plum', 'amber', 'rose', 'slate'].includes(value)) prefs.accent = value as AccentName;
  else if (pref === 'fontSize' && ['sm', 'md', 'lg'].includes(value)) prefs.fontSize = value as FontSizeName;
  else if (pref === 'density' && ['comfortable', 'compact'].includes(value)) prefs.density = value as DensityName;
  else if (pref === 'font' && ['default', 'readable', 'rounded'].includes(value)) prefs.font = value as FontName;
  else if (pref === 'reduceMotion') prefs.reduceMotion = value === '1';
  else return;
  savePrefs(prefs);
  applyTheme(prefs);
  app.render();
}

// ----------------------------- accountless sync (code only) -----------------------------

export function normaliseSyncCode(raw: string): string {
  const clean = raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 16);
  return clean.replace(/(.{4})(?=.)/g, '$1-');
}

export async function startGuestSync(app: App, rawCode: string): Promise<void> {
  const g = app.ui.guestSync;
  g.error = '';
  const code = normaliseSyncCode(rawCode || '');
  if (!/^[A-Z0-9]{4}(-[A-Z0-9]{4}){3}$/.test(code)) {
    g.error = 'Enter or generate a sync code in the form XXXX-XXXX-XXXX-XXXX.';
    app.render();
    return;
  }
  if (!isOnline()) {
    g.error = 'You are offline. Connect to the internet to sync with a code.';
    app.render();
    return;
  }
  setGuestMode(true);
  const meta = getCloudMeta();
  const same = meta.code === code && meta.connected;
  saveCloudMeta({
    ...meta,
    serverUrl: meta.serverUrl || '',
    code,
    connected: true,
    cursor: same ? meta.cursor : 0,
    lastSyncAt: same ? meta.lastSyncAt : null,
    sessionToken: '',
  });
  g.code = code;
  g.active = true;
  g.message = 'Syncing with your code…';
  app.ui.cloudStatus = 'syncing';
  app.render();
  await app.syncCloud(true);
  const after = app.ui.guestSync;
  const status: string = app.ui.cloudStatus;
  after.active = Boolean(getCloudMeta().connected && getCloudMeta().code === code);
  if (status === 'error') {
    after.error = app.ui.cloudMessage || 'Sync failed. Check the code and your connection.';
    after.message = '';
  } else if (status === 'synced') {
    after.message = 'Synced. Anyone who enters this code shares this workspace. There is no account — keep the code safe.';
  } else {
    after.message = app.ui.cloudMessage || 'Syncing needs a connection.';
  }
  if (app.ui.modal === 'sync' || app.ui.modal === null) app.render();
}

function stopGuestSync(app: App): void {
  const meta = getCloudMeta();
  const g = app.ui.guestSync;
  if (g.code) saveCloudMeta({ ...meta, connected: false, code: '', cursor: 0, lastSyncAt: null, sessionToken: '' });
  g.active = false;
  g.error = '';
  g.message = 'Syncing stopped. Your work stays on this device. Start again with the same code to pick up where you left off.';
  app.ui.cloudStatus = 'offline';
  app.ui.cloudMessage = '';
  app.render();
}

// ----------------------------- server restart / update polling -----------------------------

async function waitForServer(app: App, opts: { versionChanged?: boolean } = {}): Promise<void> {
  const ui = app.ui.admin;
  const started = Date.now();
  const oldVersion = app.serverInfo?.version || app.version;
  let down = false;
  while (Date.now() - started < 420000) {
    await new Promise((resolve) => window.setTimeout(resolve, Date.now() - started < 20000 ? 700 : 3000));
    const info = await fetchServerInfo().catch(() => null);
    if (!info) {
      down = true;
      ui.message = 'Waiting for the server to come back…';
      if (app.ui.modal === 'admin') app.render();
      continue;
    }
    if (down || (opts.versionChanged && info.version !== oldVersion)) {
      ui.busy = '';
      ui.loading = false;
      ui.ok = true;
      ui.error = '';
      ui.message = 'The server is back. Reloading…';
      app.toast('The server is back. Reloading…', 'success');
      await new Promise((resolve) => window.setTimeout(resolve, 600));
      window.location.reload();
      return;
    }
  }
  ui.busy = '';
  ui.loading = false;
  ui.ok = false;
  ui.error = 'The server did not come back in time. Check the server, then reload this page.';
  if (app.ui.modal === 'admin') app.render();
}

// ----------------------------- actions -----------------------------

export async function handleCustomAction(app: App, action: string, target: HTMLElement): Promise<boolean> {
  const ds = target.dataset;
  const id = ds.id || '';
  const ui = app.ui.admin;
  try {
    switch (action) {
      case 'open-admin':
        openAdmin(app);
        return true;
      case 'admin-tab': {
        const tab = ds.tab as AdminTab;
        if (!['overview', 'accounts', 'backups', 'ai', 'feedback', 'reports', 'server'].includes(tab)) return true;
        if (!adminTabAllowed(app, tab)) {
          app.toast('This admin account does not have permission for that tab.', 'info');
          return true;
        }
        ui.tab = tab;
        ui.error = '';
        ui.message = '';
        ui.ok = null;
        ui.editingAccountId = null;
        app.render();
        void loadAdmin(app);
        return true;
      }
      case 'admin-refresh':
        void loadAdmin(app);
        return true;
      case 'admin-account-edit': {
        ui.editingAccountId = ui.editingAccountId === id ? null : id;
        app.render();
        return true;
      }
      case 'admin-account-delete': {
        if (!window.confirm('Delete this account? The account is signed out everywhere and kept for 3 days so it can be restored from this panel.')) return true;
        ui.busy = 'accounts';
        applyAccounts(app, await adminRequest<{ accounts: AdminAccount[]; permissions: string[]; message?: string }>('/api/admin/accounts/delete', { id }));
        ui.busy = '';
        ui.editingAccountId = null;
        app.render();
        return true;
      }
      case 'admin-account-restore': {
        ui.busy = 'accounts';
        applyAccounts(app, await adminRequest<{ accounts: AdminAccount[]; permissions: string[]; message?: string }>('/api/admin/accounts/restore', { id }));
        ui.busy = '';
        app.render();
        return true;
      }
      case 'admin-backup-create': {
        ui.busy = 'backup';
        ui.error = '';
        ui.message = 'Creating a backup of the whole server database…';
        ui.ok = null;
        app.render();
        const res = await adminRequest<{ backups: AdminBackup[]; message?: string }>('/api/admin/backups', {});
        ui.backups = res.backups || [];
        ui.busy = '';
        ui.message = res.message || 'Backup created.';
        ui.ok = true;
        app.toast(ui.message, 'success');
        app.render();
        return true;
      }
      case 'admin-backup-delete': {
        const name = ds.name || '';
        if (!name || !window.confirm(`Delete the backup ${name}? This cannot be undone.`)) return true;
        ui.busy = 'backup';
        applyBackups(app, await adminRequest<{ backups: AdminBackup[]; message?: string }>('/api/admin/backups/delete', { name }));
        ui.busy = '';
        app.render();
        return true;
      }
      case 'admin-backup-restore': {
        const name = ds.name || '';
        if (!name) return true;
        if (!window.confirm(`Restore ${name}? The current database is saved first, then the backup replaces it and the server restarts. Everything added since that backup is replaced. The site is offline for a few seconds.`)) return true;
        ui.busy = 'backup';
        ui.error = '';
        ui.message = `Restoring ${name}…`;
        ui.ok = null;
        app.render();
        const res = await adminRequest<{ ok: boolean; started: boolean; message?: string }>('/api/admin/backups/restore', { name });
        ui.message = res.message || 'Restoring the backup and restarting the server…';
        ui.ok = true;
        app.render();
        await waitForServer(app);
        return true;
      }
      case 'admin-server-check': {
        ui.busy = 'server';
        if (app.ui.modal === 'admin') app.render();
        await loadServerStatus(app);
        ui.busy = '';
        ui.message = '';
        ui.ok = null;
        if (app.ui.modal === 'admin') app.render();
        return true;
      }
      case 'admin-server-update': {
        if (!window.confirm('Update the server now? Keystone pulls the newest code from GitHub, backs up the database, rebuilds and restarts. The site is offline for a minute or two.')) return true;
        ui.busy = 'server';
        ui.error = '';
        ui.message = 'Checking the server folder…';
        ui.ok = null;
        app.render();
        const res = await adminRequest<{ ok: boolean; started: boolean; up_to_date?: boolean; message?: string }>('/api/admin/update', {});
        if (!res.started) {
          ui.busy = '';
          ui.message = res.message || 'The server is already up to date with GitHub.';
          ui.ok = true;
          app.render();
          return true;
        }
        ui.message = res.message || 'The server is updating. This page reloads when the new version is ready.';
        ui.ok = true;
        app.render();
        await waitForServer(app, { versionChanged: true });
        return true;
      }
      case 'admin-server-restart': {
        if (!window.confirm('Restart the Keystone server now? The site is offline for a few seconds.')) return true;
        ui.busy = 'server';
        ui.error = '';
        ui.message = 'Restarting the server…';
        ui.ok = null;
        app.render();
        const res = await adminRequest<{ ok: boolean; started: boolean; message?: string }>('/api/admin/server/restart', {});
        ui.message = res.message || 'The server is restarting. This page reloads when it is ready.';
        ui.ok = true;
        app.render();
        await waitForServer(app);
        return true;
      }
      case 'admin-feedback-status': {
        const res = await adminRequest<{ feedback: FeedbackItem[]; message?: string }>('/api/admin/feedback/status', { id, status: ds.status || 'done' });
        ui.feedback = res.feedback || [];
        ui.message = res.message || '';
        ui.ok = true;
        app.render();
        return true;
      }
      case 'admin-feedback-delete': {
        if (!window.confirm('Delete this feedback? This cannot be undone.')) return true;
        const res = await adminRequest<{ feedback: FeedbackItem[]; message?: string }>('/api/admin/feedback/delete', { id });
        ui.feedback = res.feedback || [];
        ui.message = res.message || '';
        ui.ok = true;
        app.render();
        return true;
      }
      case 'admin-report-status': {
        const res = await adminRequest<{ reports: AdminReport[]; message?: string }>('/api/admin/reports/status', { id, status: ds.status || 'resolved' });
        ui.reports = res.reports || [];
        ui.message = res.message || 'Report updated.';
        ui.ok = true;
        app.render();
        return true;
      }

      // ---------- feedback ----------
      case 'open-feedback':
        openFeedback(app);
        return true;
      case 'feedback-kind': {
        const kind = ds.kind;
        if (kind === 'idea' || kind === 'bug' || kind === 'content' || kind === 'other') {
          app.ui.feedback.kind = kind;
          app.ui.feedback.sent = false;
          app.render();
        }
        return true;
      }

      // ---------- personalisation ----------
      case 'pref-set':
        setPref(app, ds.pref || '', ds.value || '');
        return true;

      // ---------- accountless sync ----------
      case 'auth-gate-sync': {
        setGuestMode(true);
        app.ui.authGate = false;
        app.ui.authError = '';
        app.ui.syncTab = 'code';
        app.ui.modal = 'sync';
        app.ui.guestSync = { ...app.ui.guestSync, error: '' };
        app.render();
        return true;
      }
      case 'guest-sync-generate': {
        app.ui.guestSync.code = generateSyncCode();
        app.ui.guestSync.error = '';
        app.render();
        return true;
      }
      case 'guest-sync-copy': {
        const code = app.ui.guestSync.code;
        if (!code.trim()) {
          app.toast('Generate a code first.', 'info');
          return true;
        }
        const ok = await copyText(code);
        app.toast(ok ? 'Sync code copied.' : 'Could not copy automatically — select the code and copy it.', ok ? 'success' : 'error');
        return true;
      }
      case 'guest-sync-start': {
        const input = document.getElementById('guest-sync-code-input') as HTMLInputElement | null;
        const typed = input?.value || app.ui.guestSync.code;
        app.ui.guestSync.code = normaliseSyncCode(typed);
        await startGuestSync(app, app.ui.guestSync.code);
        return true;
      }
      case 'guest-sync-stop':
        stopGuestSync(app);
        return true;

      // ---------- delete account ----------
      case 'account-delete-open':
        app.ui.deleteAccount = { open: true, error: '', busy: false };
        app.render();
        return true;
      case 'account-delete-cancel':
        app.ui.deleteAccount = { open: false, error: '', busy: false };
        app.render();
        return true;

      default:
        return false;
    }
  } catch (error) {
    const message = msg(error);
    ui.busy = '';
    ui.loading = false;
    if (action.startsWith('admin-')) {
      ui.error = message;
      ui.ok = false;
      if (app.ui.modal === 'admin') app.render();
    } else {
      app.toast(message, 'error');
      if (action.startsWith('guest-sync')) {
        app.ui.guestSync.error = message;
        app.render();
      }
    }
    return true;
  }
}

function applyBackups(app: App, data: { backups?: AdminBackup[]; message?: string }): void {
  const ui = app.ui.admin;
  if (Array.isArray(data.backups)) ui.backups = data.backups;
  if (data.message) {
    ui.message = data.message;
    ui.ok = true;
    app.toast(data.message, 'success');
  }
}

// ----------------------------- change events -----------------------------

export function handleCustomChange(app: App, el: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement): boolean {
  const kind = el.dataset.change || '';
  if (kind === 'admin-ai-provider') {
    const preset = AI_PROVIDER_PRESETS.find((p) => p.key === el.value);
    const d = app.ui.admin.aiDraft;
    d.provider = el.value || 'omniroute';
    if (preset && preset.key !== 'custom') {
      d.base_url = preset.base_url;
      d.model = preset.model;
    }
    app.render();
    return true;
  }
  if (el.id === 'guest-sync-code-input') {
    app.ui.guestSync.code = normaliseSyncCode(el.value);
    el.value = app.ui.guestSync.code;
    return true;
  }
  return false;
}

// ----------------------------- form submit events -----------------------------

export async function handleCustomForm(app: App, form: HTMLFormElement): Promise<boolean> {
  const which = form.dataset.form || '';
  const ui = app.ui.admin;
  if (which === 'guest-sync-start') {
    const input = form.querySelector('#guest-sync-code-input') as HTMLInputElement | null;
    const code = normaliseSyncCode(input?.value || app.ui.guestSync.code);
    app.ui.guestSync.code = code;
    await startGuestSync(app, code);
    return true;
  }
  if (which === 'feedback') {
    const f = app.ui.feedback;
    const textarea = form.querySelector('[name="message"]') as HTMLTextAreaElement | null;
    const message = (textarea?.value || f.message).trim();
    f.message = textarea?.value || f.message;
    f.error = '';
    if (message.length < 5) {
      f.error = 'Write a little more so your feedback is useful (at least 5 characters).';
      app.render();
      return true;
    }
    if (!isOnline()) {
      f.error = 'You are offline. Connect to the internet to send feedback.';
      app.render();
      return true;
    }
    f.busy = true;
    app.render();
    try {
      const res = await sendFeedback({ kind: f.kind, message, page: window.location.pathname + window.location.hash });
      f.busy = false;
      f.sent = true;
      f.error = res.message;
      f.message = '';
      app.toast(res.message, 'success');
    } catch (error) {
      f.busy = false;
      f.error = msg(error);
    }
    app.render();
    return true;
  }
  if (which === 'admin-create-account') {
    const data = new FormData(form);
    const name = String(data.get('name') || '').trim();
    const email = String(data.get('email') || '').trim();
    const password = String(data.get('password') || '');
    const permissions = data.getAll('permissions').map(String).filter(Boolean);
    if (!email || password.length < 8) {
      ui.error = 'Enter an email and a password with at least 8 characters.';
      ui.ok = false;
      app.render();
      return true;
    }
    ui.busy = 'accounts';
    ui.error = '';
    app.render();
    const res = await adminRequest<{ accounts: AdminAccount[]; permissions: string[]; message?: string }>('/api/admin/accounts/create-admin', { name, email, password, permissions });
    applyAccounts(app, res);
    ui.busy = '';
    app.render();
    return true;
  }
  if (which === 'admin-account') {
    const data = new FormData(form);
    const accountId = String(data.get('id') || '');
    const username = String(data.get('username') || '').trim();
    const role = String(data.get('role') || '');
    const tags = String(data.get('tags') || '').split(',').map((t) => t.trim()).filter(Boolean);
    const permissions = data.getAll('permissions').map(String).filter(Boolean);
    const current = ui.accounts.find((a) => a.id === accountId);
    if (!current) return true;
    const payload: Record<string, unknown> = { id: accountId, username, tags };
    if (current.role !== 'owner') {
      payload.role = role || current.role;
      payload.permissions = permissions;
    }
    ui.busy = 'accounts';
    ui.error = '';
    app.render();
    const res = await adminRequest<{ accounts: AdminAccount[]; permissions: string[]; message?: string }>('/api/admin/accounts/update', payload);
    applyAccounts(app, res);
    ui.busy = '';
    ui.editingAccountId = null;
    app.render();
    return true;
  }
  if (which === 'admin-ai-config') {
    const data = new FormData(form);
    const provider = String(data.get('provider') || ui.aiDraft.provider || 'omniroute');
    const base_url = String(data.get('base_url') || '').trim();
    const api_key = String(data.get('api_key') || '').trim();
    const model = String(data.get('model') || '').trim();
    if (!ui.ai?.key_set && !api_key) {
      ui.error = 'Enter the API key for the AI provider.';
      ui.ok = false;
      app.render();
      return true;
    }
    ui.busy = 'ai';
    ui.error = '';
    ui.message = '';
    ui.ok = null;
    app.render();
    const res = await adminRequest<{ ai: AdminAiConfig; saved_to_file: boolean; message?: string }>('/api/admin/ai-config', { provider, base_url, api_key, model });
    ui.ai = res.ai;
    ui.aiSavedToFile = res.saved_to_file;
    ui.aiDraft = { provider: providerKeyFor(res.ai.provider), base_url: res.ai.base_url || base_url, api_key: '', model: res.ai.model || model };
    ui.busy = '';
    ui.message = res.message || 'AI settings saved.';
    ui.ok = true;
    app.toast(ui.message, 'success');
    // Refresh the health shown elsewhere in the app without a reload.
    void fetchServerInfo().then((info) => { if (info) app.serverInfo = info; }).catch(() => undefined);
    app.render();
    return true;
  }
  if (which === 'account-delete') {
    const d = app.ui.deleteAccount;
    const data = new FormData(form);
    const password = String(data.get('password') || '');
    const confirmText = String(data.get('confirm') || '').trim().toUpperCase();
    if (confirmText !== 'DELETE') {
      d.error = 'Type DELETE in the box to confirm.';
      app.render();
      return true;
    }
    if (!password) {
      d.error = 'Enter your password.';
      app.render();
      return true;
    }
    if (!isOnline()) {
      d.error = 'You are offline. Connect to the internet to delete your account.';
      app.render();
      return true;
    }
    d.busy = true;
    d.error = '';
    app.render();
    try {
      const res = await accountDelete(password);
      // The account is deleted on the server. Clear this device and return to the sign-in screen.
      clearAuthToken();
      setGuestMode(false);
      try {
        const { syncNativeBackground } = await import('./notifications');
        await syncNativeBackground();
      } catch { /* ignore */ }
      await clearNativeStorage();
      const meta = getCloudMeta();
      saveCloudMeta({ ...meta, connected: false, code: '', cursor: 0, lastSyncAt: null, sessionToken: '' });
      clearDeviceWorkspace();
      try {
        sessionStorage.setItem('keystone.flash', `Your account is deleted. Sign in again within ${res.restoreDays} days to restore it and all your work.`);
      } catch {
        /* ignore */
      }
      const target = location.pathname.startsWith('/app') ? '/app/' : '/';
      location.assign(target);
    } catch (error) {
      d.busy = false;
      d.error = msg(error);
      app.render();
    }
    return true;
  }
  if (which === 'revision-load') {
    const profile = app.ws.profile;
    if (!profile) return true;
    const store = loadRevisionStore();
    const fallback = defaultRevisionSubjects(subjectIds(profile));
    const base = normalizeRevisionConfig(store.config, fallback);
    const expanded = subjectIds(profile).flatMap((id) => (id === 'combined-science' ? ['biology', 'chemistry', 'physics'] : [id]));
    const loads: Record<string, number> = { ...(base.loads || {}) };
    const minutes: Record<string, number> = { ...(base.minutes || {}) };
    const data = new FormData(form);
    for (const id of expanded) {
      const rawLoad = Number(data.get(`load-${id}`));
      if (rawLoad === 0 || rawLoad === 1 || rawLoad === 2 || rawLoad === 3) loads[id] = rawLoad;
      else if (DEFAULT_PAUSED_SUBJECTS.includes(id)) loads[id] = 0;
      const rawMin = Number(data.get(`minutes-${id}`));
      if (Number.isFinite(rawMin) && rawMin >= 10 && rawMin <= 90) minutes[id] = Math.round(rawMin / 5) * 5;
    }
    store.config = { ...base, loads, minutes };
    saveRevisionStore(store);
    app.toast('Revision load and session lengths saved. Smart Mix and your timetable use them.', 'success');
    app.render();
    return true;
  }
  return false;
}

/** Small helper used by the revision load form: default load for a subject. */
export function loadLabelFor(value: number): string {
  return value === 0 ? 'Paused' : value === 1 ? 'Light' : value === 3 ? 'High' : 'Normal';
}

/** Subject display name for the revision load form. */
export function subjectName(app: App, id: string): string {
  return subjectInfo(app.catalog, id).name;
}

/** Current session minutes for display in the timetable. */
export function minutesFor(app: App, subjectId: string): number {
  return revisionMinutes(loadRevisionStore().config, subjectId);
}
