// Actions for Settings -> Emails, Settings -> Security, "What's new" and the admin email tab.
import type { App } from './app';
import { adminRequest, fetchEmailPrefs, fetchSecurity, fetchWhatsNew, revokeTrustedDevice, saveEmailPrefs, setAccountTwoFactor, changeAccountPassword } from './core';
import type { AdminEmailSetupResult, AdminEmailState, EmailPrefs, EmailPrefsState, SecurityState } from './types';

function msg(error: unknown): string {
  return error instanceof Error ? error.message : String(error ?? 'Something went wrong.');
}

// ----------------------------- loaders -----------------------------

/** Load the data a Settings tab needs when it opens (email choices or security). */
export async function loadAccountSettingsTab(app: App): Promise<void> {
  if (!app.ui.account) return;
  if (app.ui.settingsTab === 'emails') await loadEmailPrefs(app);
  // The Notifications tab shows the same email switches in its push & email table.
  if (app.ui.settingsTab === 'notifications' && !app.ui.emailPrefs.loaded) void loadEmailPrefs(app);
  if (app.ui.settingsTab === 'security') await loadSecurity(app);
}

export async function loadEmailPrefs(app: App): Promise<void> {
  if (!app.ui.account || app.ui.emailPrefs.loading) return;
  const s = app.ui.emailPrefs;
  s.loading = true;
  s.error = '';
  try {
    applyEmailPrefs(app, await fetchEmailPrefs(), false);
  } catch (error) {
    s.error = msg(error);
  }
  s.loading = false;
  s.loaded = true;
  if (app.ui.modal === 'settings') app.render();
}

export async function loadSecurity(app: App): Promise<void> {
  if (!app.ui.account || app.ui.security.loading) return;
  const s = app.ui.security;
  s.loading = true;
  s.error = '';
  try {
    applySecurity(app, await fetchSecurity(), false);
  } catch (error) {
    s.error = msg(error);
  }
  s.loading = false;
  s.loaded = true;
  if (app.ui.modal === 'settings') app.render();
}

/** Forget cached email and security state (after sign in or sign out). */
export function resetAccountPanels(app: App): void {
  app.ui.emailPrefs = { loaded: false, loading: false, ready: false, error: '', message: '', email: '', prefs: { updates: false, reminders: false, social: false, streaks: false, news: false, reminder_hour: 17 } };
  app.ui.security = { loaded: false, loading: false, two_factor: false, devices: [], email: '', ready: false, error: '', message: '', busy: false };
}

function applyEmailPrefs(app: App, res: EmailPrefsState, showMessage: boolean): void {
  const s = app.ui.emailPrefs;
  s.loaded = true;
  s.loading = false;
  s.email = res.email || app.ui.account?.user.email || '';
  s.ready = Boolean(res.email_ready);
  s.prefs = { ...s.prefs, ...res.prefs };
  s.error = '';
  s.message = showMessage && res.message ? res.message : '';
}

function applySecurity(app: App, res: SecurityState, showMessage: boolean): void {
  const s = app.ui.security;
  s.loaded = true;
  s.loading = false;
  s.two_factor = Boolean(res.two_factor);
  s.devices = Array.isArray(res.devices) ? res.devices : [];
  s.email = res.email || app.ui.account?.user.email || '';
  s.ready = Boolean(res.email_ready || res.two_factor);
  s.error = '';
  s.message = showMessage && res.message ? res.message : '';
}

// ----------------------------- "What's new" -----------------------------

/** Fetch the cleaned release notes and open the dialog. */
export async function openWhatsNew(app: App): Promise<void> {
  const fresh = app.ui.whatsNew && app.ui.whatsNew.releases.length > 0 && !app.ui.whatsNew.error;
  if (!app.ui.whatsNew || app.ui.whatsNew.error) app.ui.whatsNew = { loading: true, error: '', releases: [] };
  app.ui.modal = 'whats-new';
  app.render();
  if (fresh) return;
  try {
    const releases = await fetchWhatsNew();
    app.ui.whatsNew = { loading: false, error: '', releases };
    try {
      if (releases[0]) localStorage.setItem('keystone.whatsnew.seen', releases[0].version);
    } catch {
      /* storage can be full or blocked */
    }
  } catch (error) {
    app.ui.whatsNew = { loading: false, error: msg(error), releases: [] };
  }
  if (app.ui.modal === 'whats-new') app.render();
}

// ----------------------------- admin email -----------------------------

/** Load the email service settings, log and newest release for the admin Email tab. */
export async function loadAdminEmail(app: App): Promise<void> {
  const ui = app.ui.admin;
  const data = await adminRequest<AdminEmailState>('/api/admin/email');
  ui.email = data;
  if (!ui.emailDraft) {
    ui.emailDraft = { provider: data.config.provider, api_key: '', from_email: data.config.from_email, from_name: data.config.from_name || 'Keystone', public_url: data.config.public_url || '' };
  }
}

// ----------------------------- click actions -----------------------------

export async function handleAccountAction(app: App, action: string, target: HTMLElement): Promise<boolean> {
  const ds = target.dataset;
  const id = ds.id || '';
  switch (action) {
    case 'open-security-info':
      app.ui.modal = 'security-info';
      app.render();
      return true;
    case 'whats-new-open':
      void openWhatsNew(app);
      return true;
    case 'security-forget-device':
    case 'security-forget-all': {
      const s = app.ui.security;
      if (!s.busy) {
        s.busy = true;
        s.error = '';
        s.message = '';
        app.render();
        try {
          applySecurity(app, await revokeTrustedDevice(action === 'security-forget-all' ? 'all' : id), true);
        } catch (error) {
          s.error = msg(error);
        }
        s.busy = false;
        if (app.ui.modal === 'settings') app.render();
      }
      return true;
    }
    case 'admin-email-setup': {
      const ui = app.ui.admin;
      if (ui.emailBusy) return true;
      const form = target.closest('form') as HTMLFormElement | null;
      const body: Record<string, unknown> = { provider: 'resend' };
      const key = (form ? fieldValue(form, 'api_key') : ui.emailDraft?.api_key || '').trim();
      if (key) body.api_key = key;
      const fromName = form ? fieldValue(form, 'from_name') : ui.emailDraft?.from_name || '';
      const fromEmail = form ? fieldValue(form, 'from_email') : ui.emailDraft?.from_email || '';
      const publicUrl = form ? fieldValue(form, 'public_url') : ui.emailDraft?.public_url || '';
      body.from_name = fromName;
      body.from_email = fromEmail;
      body.public_url = publicUrl;
      // Keep the typed values on screen if the setup stops with a message.
      ui.emailDraft = { provider: 'resend', api_key: key, from_email: fromEmail, from_name: fromName || 'Keystone', public_url: publicUrl };
      ui.emailBusy = true;
      ui.emailSetup = null;
      ui.error = '';
      ui.message = 'Setting up Resend: checking the API key, adding the domain and downloading the Resend tool on Linux…';
      ui.ok = null;
      app.render();
      try {
        const res = await adminRequest<AdminEmailSetupResult>('/api/admin/email/setup', body);
        if (ui.email && res.config) ui.email.config = res.config;
        ui.emailSetup = res;
        ui.emailDraft = null;
        await loadAdminEmail(app);
        ui.message = res.message || 'Resend is set up.';
        ui.ok = res.verified && !res.test_error;
      } catch (error) {
        ui.error = msg(error);
        ui.message = '';
        ui.ok = false;
      }
      ui.emailBusy = false;
      if (app.ui.modal === 'admin') app.render();
      return true;
    }
    case 'admin-email-clear-key': {
      const ui = app.ui.admin;
      if (ui.emailBusy) return true;
      ui.emailBusy = true;
      ui.error = '';
      ui.message = '';
      app.render();
      try {
        await adminRequest('/api/admin/email', { clear_key: true });
        ui.emailDraft = null;
        ui.emailSetup = null;
        await loadAdminEmail(app);
        ui.message = 'Saved API key removed.';
        ui.ok = true;
      } catch (error) {
        ui.error = msg(error);
        ui.ok = false;
      }
      ui.emailBusy = false;
      if (app.ui.modal === 'admin') app.render();
      return true;
    }
    case 'admin-email-send-update': {
      const ui = app.ui.admin;
      if (ui.emailBusy) return true;
      ui.emailBusy = true;
      ui.error = '';
      ui.message = '';
      app.render();
      try {
        const res = await adminRequest<{ message?: string; sent?: number }>('/api/admin/email/send-update', {});
        ui.message = res.message || 'Update email sent.';
        ui.ok = true;
        await loadAdminEmail(app);
      } catch (error) {
        ui.error = msg(error);
        ui.ok = false;
      }
      ui.emailBusy = false;
      if (app.ui.modal === 'admin') app.render();
      return true;
    }
    default:
      return false;
  }
}

// ----------------------------- change handlers -----------------------------

export async function handleAccountChange(app: App, el: HTMLInputElement | HTMLSelectElement): Promise<boolean> {
  const change = el.dataset.change || '';
  const checked = (el as HTMLInputElement).checked;
  if (change === 'email-pref') {
    const key = el.dataset.key as keyof EmailPrefs | undefined;
    if (!key) return true;
    const s = app.ui.emailPrefs;
    const before = { ...s.prefs };
    (s.prefs as unknown as Record<string, boolean>)[key] = checked;
    s.error = '';
    s.message = '';
    app.render();
    if (!app.ui.account) return true;
    try {
      const res = await saveEmailPrefs({ [key]: checked } as Partial<EmailPrefs>);
      applyEmailPrefs(app, res, false);
      app.toast(checked ? 'Email turned on.' : 'Email turned off.', 'success');
    } catch (error) {
      s.prefs = before;
      s.error = msg(error);
    }
    if (app.ui.modal === 'settings') app.render();
    return true;
  }
  if (change === 'email-hour') {
    const hour = Number(el.value);
    const s = app.ui.emailPrefs;
    if (!Number.isFinite(hour) || hour < 0 || hour > 23) return true;
    const before = s.prefs.reminder_hour;
    s.prefs.reminder_hour = hour;
    s.error = '';
    app.render();
    if (!app.ui.account) return true;
    try {
      const res = await saveEmailPrefs({ reminder_hour: hour });
      applyEmailPrefs(app, res, false);
      app.toast('Reminder time saved.', 'success');
    } catch (error) {
      s.prefs.reminder_hour = before;
      s.error = msg(error);
    }
    if (app.ui.modal === 'settings') app.render();
    return true;
  }
  if (change === 'security-2fa') {
    const s = app.ui.security;
    if (s.busy) return true;
    const wanted = checked;
    s.busy = true;
    s.error = '';
    s.message = '';
    app.render();
    try {
      applySecurity(app, await setAccountTwoFactor(wanted), true);
      app.toast(wanted ? 'Two-factor sign-in is on.' : 'Two-factor sign-in is off.', wanted ? 'success' : 'info');
    } catch (error) {
      s.two_factor = !wanted;
      s.error = msg(error);
    }
    s.busy = false;
    if (app.ui.modal === 'settings') app.render();
    return true;
  }
  return false;
}

// ----------------------------- form handlers -----------------------------

function fieldValue(form: HTMLFormElement, name: string): string {
  const el = form.querySelector(`[name="${name}"]`) as HTMLInputElement | HTMLSelectElement | null;
  return el ? el.value : '';
}

export async function handleAccountForm(app: App, form: HTMLFormElement): Promise<boolean> {
  const name = form.dataset.form || '';
  if (name === 'security-password') {
    const s = app.ui.security;
    const current = fieldValue(form, 'current');
    const next = fieldValue(form, 'new');
    const confirm = fieldValue(form, 'confirm');
    const errorEl = form.querySelector('#security-form-error') as HTMLElement | null;
    const setError = (text: string) => {
      if (errorEl) {
        errorEl.textContent = text;
        errorEl.hidden = !text;
        errorEl.innerHTML = text ? `<i data-lucide="circle-alert"></i> <span></span>` : '';
        const span = errorEl.querySelector('span');
        if (span) span.textContent = text;
        void import('./icons').then((m) => m.mountIcons());
      }
    };
    setError('');
    if (!current || !next) {
      setError('Enter your current password and a new password.');
      return true;
    }
    if (next.length < 8) {
      setError('Use a new password with at least 8 characters.');
      return true;
    }
    if (next !== confirm) {
      setError('The two new passwords do not match.');
      return true;
    }
    if (next === current) {
      setError('Choose a new password that is different from the current one.');
      return true;
    }
    s.busy = true;
    app.render();
    try {
      const res = await changeAccountPassword(current, next);
      s.message = res.message || 'Password changed. Other devices are signed out.';
      s.error = '';
      app.toast('Password changed.', 'success');
    } catch (error) {
      s.error = msg(error);
      s.message = '';
    }
    s.busy = false;
    if (app.ui.modal === 'settings') app.render();
    return true;
  }
  if (name === 'admin-email') {
    const ui = app.ui.admin;
    if (ui.emailBusy) return true;
    const body: Record<string, unknown> = {
      provider: fieldValue(form, 'provider'),
      from_name: fieldValue(form, 'from_name'),
      from_email: fieldValue(form, 'from_email'),
      public_url: fieldValue(form, 'public_url'),
    };
    const key = fieldValue(form, 'api_key').trim();
    if (key) body.api_key = key;
    ui.emailBusy = true;
    ui.error = '';
    ui.message = '';
    app.render();
    try {
      const res = await adminRequest<{ config?: AdminEmailState['config'] }>('/api/admin/email', body);
      if (ui.email && res.config) ui.email.config = res.config;
      ui.emailDraft = null;
      ui.emailSetup = null;
      await loadAdminEmail(app);
      ui.message = 'Email settings saved.';
      ui.ok = true;
    } catch (error) {
      ui.error = msg(error);
      ui.ok = false;
    }
    ui.emailBusy = false;
    if (app.ui.modal === 'admin') app.render();
    return true;
  }
  if (name === 'admin-email-test') {
    const ui = app.ui.admin;
    if (ui.emailBusy) return true;
    const to = fieldValue(form, 'to').trim();
    if (!to.includes('@')) {
      ui.error = 'Enter the address that should get the test email.';
      ui.ok = false;
      if (app.ui.modal === 'admin') app.render();
      return true;
    }
    ui.emailBusy = true;
    ui.error = '';
    ui.message = '';
    app.render();
    try {
      const res = await adminRequest<{ message?: string }>('/api/admin/email/test', { to });
      ui.message = res.message || 'Test email sent.';
      ui.ok = true;
      await loadAdminEmail(app);
    } catch (error) {
      ui.error = msg(error);
      ui.ok = false;
    }
    ui.emailBusy = false;
    if (app.ui.modal === 'admin') app.render();
    return true;
  }
  return false;
}
