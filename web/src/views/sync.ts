import type { App } from '../app';
import { getCloudMeta, isOnline } from '../core';
import type { VaultPlan } from '../types';
import { brandMark, esc, fmtRelative, icon, initials, plural } from '../ui';
import { avatarContent, localProfile, roleChip } from '../profileStore';
import { browserCanPickFolder, getVaultInfo, isMobileShell, isTauri, vaultEmbedded } from '../vault';

/** Text typed into the sign-in / create-account form, so an error does not clear it. */
let authDraft: { name: string; email: string; password: string } | null = null;

export function setAuthDraft(draft: { name: string; email: string; password: string } | null): void {
  authDraft = draft;
}

export function modalHeader(eyebrow: string, title: string, closeAction = 'close-modal'): string {
  return `<header class="modal-head">
    <div>
      <p class="eyebrow">${esc(eyebrow)}</p>
      <h2 class="modal-title">${title}</h2>
    </div>
    <button type="button" class="icon-btn bordered" data-action="${closeAction}" aria-label="Close dialog">${icon('x')}</button>
  </header>`;
}

function backupCard(app: App): string {
  const cloudOn = Boolean(app.ui.account?.settings.cloud_sync);
  return `<div class="handoff-grid">
      <div class="handoff-card">
        <span class="handoff-icon send">${icon('download')}</span>
        <h3>Download my backup</h3>
        <p>One file with everything: profile, cards, notes, tasks, review history, calendar and revision plan. Keep it safe, or move it to another device.</p>
        <button type="button" class="btn btn-secondary" data-action="account-backup">${icon('download')} Download backup (.json)</button>
      </div>
      <div class="handoff-card">
        <span class="handoff-icon receive">${icon('upload')}</span>
        <h3>Restore a backup</h3>
        <p>Choose a backup made by Keystone. It replaces this device's work${cloudOn ? ' and updates your account copy' : ''}. A copy of the current work is saved on this device first.</p>
        <button type="button" class="btn btn-secondary" data-action="import-workspace">${icon('upload')} Choose backup file</button>
        <input type="file" id="import-workspace-input" accept=".json,application/json,.keystone" hidden />
      </div>
    </div>`;
}

function syncTab(app: App): string {
  const meta = getCloudMeta();
  const d = app.ui.syncDraft;
  const status = app.ui.cloudStatus;
  const online = isOnline();
  const account = app.ui.account;
  if (!account) {
    return `<div class="sync-status-card status-${online ? 'idle' : 'offline'}">
        <span class="sync-status-icon">${icon(online ? 'cloud' : 'cloud-off')}</span>
        <div><strong>${online ? 'Sync across your devices' : 'Offline — saved on this device'}</strong><span>${online ? 'Log in or create an account to save your work and sync it on every device. Logging in is separate from syncing, and you can sign out at any time.' : 'You can log in when you reconnect. Until then everything is saved on this device. Offline sync can move a file between your devices without the internet.'}</span></div>
      </div>
      <div class="modal-actions sync-login-actions">
        <button type="button" class="btn btn-primary" data-action="open-login" ${online ? '' : 'disabled'}>${icon('log-in')} Log in</button>
        <button type="button" class="btn btn-secondary" data-action="open-register" ${online ? '' : 'disabled'}>${icon('user-plus')} Create account</button>
        <button type="button" class="btn btn-ghost" data-action="sync-tab" data-tab="offline">${icon('file-down')} Offline sync</button>
      </div>
      <div class="steps-card">
        <h3>${icon('refresh-cw')} How sync works</h3>
        <ol>
          <li><span>1</span><div><strong>Log in on each device</strong><small>Use the same email and password on your phone, laptop and school PC. Your work appears there.</small></div></li>
          <li><span>2</span><div><strong>Press Sync now to check for updates</strong><small>It sends your changes and profile edits, reloads newer changes from your account and checks for a newer app version.</small></div></li>
          <li><span>3</span><div><strong>No internet at all?</strong><small>Use Offline sync to move a file by USB cable, Bluetooth or AirDrop, or keep a backup file.</small></div></li>
        </ol>
      </div>
      <p class="modal-note">${icon('info')} <span><strong>No account?</strong> Everything stays on this device. You can log in later from here or from Settings → Data &amp; updates → Sync.</span></p>`;
  }
  const cloudOn = Boolean(account.settings.cloud_sync);
  const connected = cloudOn && meta.connected && Boolean(meta.code);
  // The server cannot be reached right now: saved here, syncs later by itself.
  const unreachable = app.ui.cloudUnreachable && status === 'offline';
  const statusTitle = !online
    ? (cloudOn ? 'Signed in — offline' : 'Signed in — this device only')
    : !cloudOn
      ? 'This device only — cloud sync is off'
      : status === 'syncing'
        ? 'Syncing your work…'
        : status === 'synced'
          ? 'Synced to your account'
          : status === 'error'
            ? 'Sync needs attention'
            : unreachable
              ? 'Saved on this device'
              : connected
                ? 'Connected'
                : 'Ready to sync';
  const statusText = !online
    ? connected
      ? 'You are still signed in. Changes are saved on this device and sync to your account automatically when you reconnect.'
      : cloudOn
        ? 'You are still signed in. Changes are saved here. Sign-in and sync continue when you reconnect.'
        : 'You are signed in. Your work is saved on this device only.'
    : !cloudOn
      ? 'The server keeps only your login. Nothing you write is stored on it.'
      : status === 'syncing'
        ? 'Sending local changes, reloading updates and checking for a newer version.'
        : status === 'synced'
          ? `Last synced ${fmtRelative(meta.lastSyncAt)}. Changes sync automatically while you work.`
          : status === 'error'
            ? app.ui.cloudMessage
            : unreachable
              ? 'Your work is saved on this device. Keystone will sync it by itself when the sync server is reachable again.'
              : connected
                ? `Last synced ${fmtRelative(meta.lastSyncAt)}. Press Sync now to check for updates.`
                : 'Your work is saved on this device. Press Sync now to save it to your account and check for updates.';
  const statusIcon = !online || !cloudOn || unreachable ? 'cloud-off' : status === 'syncing' ? 'loader-circle' : status === 'synced' ? 'cloud-upload' : status === 'error' ? 'circle-alert' : connected ? 'cloud' : 'cloud-off';
  const pic = localProfile(app).avatar || account.profile?.avatar || '';
  const badges = [
    account.user.username ? `@${esc(account.user.username)}` : '',
    roleChip(account.role),
    ...(account.tags || []).map((t) => `<span class="chip-soft">${esc(t)}</span>`),
  ].filter(Boolean).join(' ');
  const del = app.ui.deleteAccount;
  return `<div class="account-card">
      <span class="account-avatar">${avatarContent(account.user.name || account.user.email || 'K', pic)}</span>
      <div class="account-card-copy"><strong>${esc(account.user.name || 'Signed in')} <span class="account-badges-inline">${badges}</span></strong><span>${esc(account.user.email)}</span></div>
      <button type="button" class="btn btn-ghost btn-sm" data-action="account-signout">${icon('log-out')} Sign out</button>
    </div>
    <div class="account-quick-links">
      <button type="button" class="btn btn-secondary btn-sm" data-action="open-settings" data-tab="profile">${icon('user-round')} Edit profile, picture &amp; badges</button>
      <button type="button" class="btn btn-secondary btn-sm" data-action="open-friends">${icon('users')} Open Social</button>
      <button type="button" class="btn btn-secondary btn-sm" data-action="open-settings" data-tab="notifications">${icon('bell')} Notifications</button>
    </div>
    <div class="sync-status-card status-${!online || !cloudOn || unreachable ? 'offline' : status}">
      <span class="sync-status-icon">${icon(statusIcon, status === 'syncing' ? 'spin' : '')}</span>
      <div><strong>${esc(statusTitle)}</strong><span>${esc(statusText)}</span></div>
    </div>
    <div class="modal-form account-sync-form">
      <div class="field">
        <span class="field-label">Sync options</span>
        <label class="check-line account-switch">
          <input type="checkbox" data-change="cloud-sync" ${cloudOn ? 'checked' : ''} />
          <span><strong>Store my work on this server</strong><small>On: your work is saved to your account and syncs on every device, online or after you reconnect. Off: the cloud copy is deleted, the server keeps only your login, and your work stays on this device.</small></span>
        </label>
        <label class="check-line account-switch">
          <input type="checkbox" data-change="sync-autosync" ${d.autoSync ? 'checked' : ''} ${cloudOn ? '' : 'disabled'} />
          <span><strong>Sync automatically while I work</strong><small>Push edits and check for updates in the background. Changes made offline sync by themselves when you come back online.</small></span>
        </label>
      </div>
      <div class="modal-actions">
        <button type="button" class="btn btn-primary" data-action="cloud-sync-now" ${!online || !cloudOn || status === 'syncing' ? 'disabled' : ''}>${icon(status === 'syncing' ? 'loader-circle' : 'refresh-cw', status === 'syncing' ? 'spin' : '')} ${status === 'syncing' ? 'Checking…' : 'Sync now'}</button>
      </div>
      <p class="field-help">${icon('refresh-cw')} <span><strong>Sync now</strong> sends your changes, reloads newer updates from your account, refreshes your profile, friends and study totals, and checks for a newer version of Keystone. To move work without the internet, open <strong>Offline sync</strong>.</span></p>
    </div>
    <div class="sync-status-card status-idle sync-offline-shortcut">
      <span class="sync-status-icon">${icon('file-down')}</span>
      <div><strong>No internet, or moving to a new device?</strong><span>Offline sync creates a file with your work that you can carry by USB cable, Bluetooth or AirDrop. Backups are there too.</span></div>
      <button type="button" class="btn btn-secondary btn-sm" data-action="sync-tab" data-tab="offline">${icon('file-down')} Offline sync</button>
    </div>
    <p class="modal-note">${icon('shield-check')} <span><strong>Your choice:</strong> turn off “Store my work on this server” to remove your cloud copy at any time. Your account then keeps only your name, email and password hash.</span></p>
    <div class="danger-zone account-delete-zone">
      <div><strong>${icon('triangle-alert')} Delete account</strong><span>Delete your account and all synced work. You can restore it within 3 days by signing in again.</span></div>
      ${del.open ? '' : `<button type="button" class="btn btn-danger btn-sm" data-action="account-delete-open">${icon('trash-2')} Delete account…</button>`}
    </div>
    ${del.open ? `<form class="account-delete-form" data-form="account-delete">
      <div class="account-delete-warn">
        <strong>${icon('triangle-alert')} This deletes your account</strong>
        <ul>
          <li>You are signed out on every device.</li>
          <li>Your synced work (cards, notes, tasks, timetable and plan) is removed from the server.</li>
          <li>You have <strong>3 days</strong> to change your mind: sign in again with the same email and password to restore your account and all its work.</li>
          <li>After 3 days the account and its work are permanently deleted and cannot be restored.</li>
        </ul>
      </div>
      <div class="field"><label class="field-label" for="delete-account-password">Your password</label><input class="input" id="delete-account-password" name="password" type="password" autocomplete="current-password" required /></div>
      <div class="field"><label class="field-label" for="delete-account-confirm">Type DELETE to confirm</label><input class="input" id="delete-account-confirm" name="confirm" type="text" autocomplete="off" placeholder="DELETE" required /></div>
      ${del.error ? `<div class="ai-test-result is-error">${icon('circle-alert')} <span>${esc(del.error)}</span></div>` : ''}
      <div class="modal-actions">
        <button type="button" class="btn btn-ghost" data-action="account-delete-cancel" ${del.busy ? 'disabled' : ''}>Cancel</button>
        <button type="submit" class="btn btn-danger" ${del.busy ? 'disabled' : ''}>${icon(del.busy ? 'loader-circle' : 'trash-2', del.busy ? 'spin' : '')} ${del.busy ? 'Deleting…' : 'Delete my account'}</button>
      </div>
    </form>` : ''}`;
}

function offlineTab(app: App): string {
  const signedIn = Boolean(app.ui.account);
  return `<div class="sync-status-card status-${isOnline() ? 'connected' : 'offline'}">
      <span class="sync-status-icon">${icon('file-down')}</span>
      <div><strong>Offline sync — move your work without the internet</strong><span>Create one <code>.keystone</code> file with your whole workspace and open it on your other device by USB cable, Bluetooth, AirDrop or any file transfer you trust. It works online or offline${signedIn ? ', and your backup file covers your profile, cards, notes and settings too' : ''}.</span></div>
    </div>
    <div class="handoff-grid">
      <div class="handoff-card">
        <span class="handoff-icon send">${icon('file-down')}</span>
        <h3>Send changes by USB or Bluetooth</h3>
        <p>Create one <code>.keystone</code> file containing your whole workspace. Copy it to the other device by USB cable, Bluetooth, AirDrop or any file transfer you trust, then open it there.</p>
        <button type="button" class="btn btn-primary" data-action="handoff-export">${icon('download')} Create handoff file</button>
      </div>
      <div class="handoff-card">
        <span class="handoff-icon receive">${icon('file-up')}</span>
        <h3>Receive changes</h3>
        <p>Open a handoff file from another device. Its records merge with yours using the same rules as account sync — nothing is overwritten wholesale.</p>
        <button type="button" class="btn btn-secondary" data-action="handoff-import">${icon('upload')} Open handoff file</button>
        <input type="file" id="handoff-file-input" accept=".keystone,.json,application/json" hidden />
      </div>
    </div>
    ${app.ui.handoffMessage ? `<div class="handoff-result">${icon('check-check')} <span>${esc(app.ui.handoffMessage)}</span></div>` : ''}
    ${backupCard(app)}
    <div class="steps-card">
      <h3>${icon('wifi-off')} Truly offline, in three steps</h3>
      <ol>
        <li><span>1</span><div><strong>On the device with new work: Create handoff file</strong><small>Copy the downloaded file to your other device over a USB cable, Bluetooth, AirDrop or your local network.</small></div></li>
        <li><span>2</span><div><strong>On the other device: Receive changes</strong><small>Choose the file. Keystone validates it and merges every record.</small></div></li>
        <li><span>3</span><div><strong>Optional: send a file back</strong><small>If both devices changed things, make a file on the second device and open it on the first. Both end up identical.</small></div></li>
      </ol>
    </div>
    <p class="modal-note">${icon('triangle-alert')} <span>Offline sync files are <strong>not encrypted</strong>. They contain your study data, so share them only with your own devices.</span></p>`;
}

export function renderSyncModal(app: App): string {
  const tab = app.ui.syncTab;
  const tabs: { id: typeof tab; label: string; icon: string }[] = [
    { id: 'sync', label: 'Sync', icon: 'refresh-cw' },
    { id: 'offline', label: 'Offline sync', icon: 'file-down' },
  ];
  return `<div class="modal-backdrop" data-action="modal-backdrop">
    <div class="modal modal-lg" role="dialog" aria-modal="true" aria-label="Sync">
      ${modalHeader('Sync', 'Your work, <em>everywhere.</em>')}
      <div class="modal-tabs" role="tablist" aria-label="Sync options">
        ${tabs.map((t) => `<button type="button" class="modal-tab ${tab === t.id ? 'is-active' : ''}" data-action="sync-tab" data-tab="${t.id}" role="tab" aria-selected="${tab === t.id}">${icon(t.icon)} <span>${t.label}</span></button>`).join('')}
      </div>
      <div class="modal-body">
        ${tab === 'offline' ? offlineTab(app) : syncTab(app)}
      </div>
    </div>
  </div>`;
}

function authHttpsNote(): string {
  return `<div class="auth-https">
    <span class="auth-https-icon">${icon('lock')}</span>
    <p><strong>Secured with HTTPS.</strong> Your browser may say our certificate is not secure because it comes from Let's Encrypt, a free issuer. The connection is still encrypted and safe. <button type="button" class="link-btn" data-action="open-security-info">Learn more</button></p>
  </div>`;
}

function authLegalNote(): string {
  return `<p class="auth-legal">By continuing you agree to our <a href="/terms.html" target="_blank" rel="noopener">Terms</a>, <a href="/eula.html" target="_blank" rel="noopener">EULA</a> and <a href="/privacy.html" target="_blank" rel="noopener">Privacy Policy</a>. Optional emails are off until you turn them on.</p>`;
}

/** Form for the log in / create account tabs. */
function authCredentialsForm(app: App): string {
  const mode = app.ui.authMode;
  const register = mode === 'register';
  return `<div class="account-auth-card">
    <div class="account-auth-tabs" role="tablist" aria-label="Account">
      <button type="button" class="account-auth-tab ${mode === 'login' ? 'is-active' : ''}" data-action="auth-mode" data-mode="login" role="tab" aria-selected="${mode === 'login'}">${icon('log-in')} Log in</button>
      <button type="button" class="account-auth-tab ${mode === 'register' ? 'is-active' : ''}" data-action="auth-mode" data-mode="register" role="tab" aria-selected="${mode === 'register'}">${icon('user-plus')} Get started</button>
    </div>
    <form class="modal-form" data-form="account-auth">
      ${register ? `<div class="field"><label class="field-label" for="auth-name">Name</label><input class="input" id="auth-name" name="name" type="text" autocomplete="name" placeholder="Your name" maxlength="60" value="${esc(authDraft?.name || '')}" required /></div>` : ''}
      <div class="field"><label class="field-label" for="auth-email">Email</label><input class="input" id="auth-email" name="email" type="email" autocomplete="email" placeholder="you@example.com" value="${esc(authDraft?.email || '')}" required /></div>
      <div class="field">
        <div class="field-label-row"><label class="field-label" for="auth-password">Password</label>${register ? '' : `<button type="button" class="link-btn small" data-action="auth-mode" data-mode="forgot">Forgot password?</button>`}</div>
        <input class="input" id="auth-password" name="password" type="password" autocomplete="${register ? 'new-password' : 'current-password'}" placeholder="${register ? 'At least 8 characters' : 'Your password'}" minlength="8" value="${esc(authDraft?.password || '')}" required />
      </div>
      ${app.ui.authError ? `<div class="ai-test-result is-error" role="alert">${icon('circle-alert')} <span>${esc(app.ui.authError)}</span></div>` : ''}
      ${app.ui.authFlow.message ? `<div class="ai-test-result is-ok" role="status">${icon('circle-check')} <span>${esc(app.ui.authFlow.message)}</span></div>` : ''}
      <div class="modal-actions">
        <button type="submit" class="btn btn-primary btn-block">${icon(register ? 'user-plus' : 'log-in')} ${register ? 'Create account' : 'Log in'}</button>
      </div>
    </form>
  </div>`;
}

/** Step 2 of log in: the 6-digit code sent to the account email for a new device or network. */
function authVerifyForm(app: App): string {
  const flow = app.ui.authFlow;
  return `<div class="account-auth-card auth-step">
    <div class="auth-step-icon">${icon('shield-check')}</div>
    <p class="eyebrow">One quick check</p>
    <h2 class="auth-step-title">Enter your sign-in code</h2>
    <p class="auth-gate-lede">We sent a 6-digit code to <strong>${esc(flow.emailHint || authDraft?.email || 'your email')}</strong> because this device or network is new. This device will be remembered afterwards.</p>
    <form class="modal-form" data-form="auth-verify">
      <div class="field"><label class="field-label" for="auth-code">6-digit code</label><input class="input auth-code-input" id="auth-code" name="code" type="text" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9 ]*" maxlength="7" placeholder="000000" spellcheck="false" required autofocus /></div>
      ${flow.error ? `<div class="ai-test-result is-error" role="alert">${icon('circle-alert')} <span>${esc(flow.error)}</span></div>` : ''}
      ${flow.message ? `<div class="ai-test-result is-ok" role="status">${icon('circle-check')} <span>${esc(flow.message)}</span></div>` : ''}
      <div class="modal-actions">
        <button type="submit" class="btn btn-primary btn-block" ${flow.busy ? 'disabled' : ''}>${icon(flow.busy ? 'loader-circle' : 'shield-check', flow.busy ? 'spin' : '')} Verify and log in</button>
      </div>
    </form>
    <div class="auth-step-links">
      <button type="button" class="link-btn small" data-action="auth-resend" ${flow.busy ? 'disabled' : ''}>${icon('send')} Send a new code</button>
      <button type="button" class="link-btn small" data-action="auth-mode" data-mode="login">${icon('arrow-left')} Use a different account</button>
    </div>
  </div>`;
}

/** Forgot password: ask for the email address and send a reset link. */
function authForgotForm(app: App): string {
  const flow = app.ui.authFlow;
  return `<div class="account-auth-card auth-step">
    <div class="auth-step-icon">${icon('key-round')}</div>
    <p class="eyebrow">Reset password</p>
    <h2 class="auth-step-title">Send a reset link</h2>
    <p class="auth-gate-lede">Enter your email and we will send you a link to choose a new password. The link works once and lasts 30 minutes.</p>
    <form class="modal-form" data-form="auth-forgot">
      <div class="field"><label class="field-label" for="forgot-email">Email</label><input class="input" id="forgot-email" name="email" type="email" autocomplete="email" placeholder="you@example.com" value="${esc(authDraft?.email || '')}" required /></div>
      ${app.ui.authError ? `<div class="ai-test-result is-error" role="alert">${icon('circle-alert')} <span>${esc(app.ui.authError)}</span></div>` : ''}
      ${flow.message ? `<div class="ai-test-result is-ok" role="status">${icon('circle-check')} <span>${esc(flow.message)}</span></div>` : ''}
      <div class="modal-actions">
        <button type="submit" class="btn btn-primary btn-block" ${flow.busy ? 'disabled' : ''}>${icon(flow.busy ? 'loader-circle' : 'send', flow.busy ? 'spin' : '')} Send reset link</button>
      </div>
    </form>
    <div class="auth-step-links">
      <button type="button" class="link-btn small" data-action="auth-mode" data-mode="login">${icon('arrow-left')} Back to log in</button>
    </div>
  </div>`;
}

/** Reset password: choose a new password with an emailed link. */
function authResetForm(app: App): string {
  const flow = app.ui.authFlow;
  if (!flow.resetChecked) {
    return `<div class="account-auth-card auth-step">
      <div class="auth-step-icon">${icon('loader-circle', 'spin')}</div>
      <p class="eyebrow">Reset password</p>
      <h2 class="auth-step-title">Checking your link…</h2>
      <p class="auth-gate-lede">One moment while we check that this reset link is still valid.</p>
    </div>`;
  }
  return `<div class="account-auth-card auth-step">
    <div class="auth-step-icon">${icon('lock')}</div>
    <p class="eyebrow">Reset password</p>
    <h2 class="auth-step-title">Choose a new password</h2>
    <p class="auth-gate-lede">Use at least 8 characters. Changing your password signs out every other device.</p>
    <form class="modal-form" data-form="auth-reset">
      <div class="field"><label class="field-label" for="reset-password">New password</label><input class="input" id="reset-password" name="password" type="password" autocomplete="new-password" minlength="8" placeholder="At least 8 characters" required /></div>
      <div class="field"><label class="field-label" for="reset-confirm">Repeat new password</label><input class="input" id="reset-confirm" name="confirm" type="password" autocomplete="new-password" minlength="8" placeholder="Type it again" required /></div>
      ${app.ui.authError ? `<div class="ai-test-result is-error" role="alert">${icon('circle-alert')} <span>${esc(app.ui.authError)}</span></div>` : ''}
      <div class="modal-actions">
        <button type="submit" class="btn btn-primary btn-block" ${flow.busy ? 'disabled' : ''}>${icon(flow.busy ? 'loader-circle' : 'check', flow.busy ? 'spin' : '')} Save new password</button>
      </div>
    </form>
    <div class="auth-step-links">
      <button type="button" class="link-btn small" data-action="auth-mode" data-mode="login">${icon('arrow-left')} Back to log in</button>
    </div>
  </div>`;
}

/** First screen: log in, get started (create an account), or try Keystone without an account. */
export function renderAuthGate(app: App): string {
  const mode = app.ui.authMode;
  const online = isOnline();
  const register = mode === 'register';
  const step = mode === 'verify' || mode === 'forgot' || mode === 'reset';
  const heading = mode === 'verify' ? 'Check your <em>email.</em>' : mode === 'forgot' || mode === 'reset' ? 'Reset your <em>password.</em>' : register ? 'Create your <em>Keystone account.</em>' : 'Log in to <em>Keystone.</em>';
  const lede = step ? '' : register ? 'Enter your name, email and password. Your work is saved to your account and syncs on every device.' : 'Welcome back. Enter your email and password to pick up where you left off.';
  return `<div class="auth-gate">
    <div class="auth-shell">
      <section class="auth-hero">
        <div class="auth-gate-brand">
          <span class="auth-gate-mark">${brandMark()}</span>
          <span><strong>Keystone</strong><small>GCSE STUDY DESK</small></span>
        </div>
        <p class="eyebrow">Plan · Revise · Remember</p>
        <h1 class="auth-hero-title">Revise smarter, <em>not longer.</em></h1>
        <p class="auth-hero-lede">One calm place for your subjects, timetable, notes and flashcards — with recall that remembers what you forget.</p>
        <ul class="auth-hero-points">
          <li><span class="auth-hero-dot">${icon('layers')}</span><span><strong>Everything in one desk</strong><small>Subjects, notes, cards, tasks and a revision plan that fits your timetable.</small></span></li>
          <li><span class="auth-hero-dot">${icon('brain')}</span><span><strong>Recall that adapts</strong><small>Spaced-repetition cards, quick quizzes and past-paper practice.</small></span></li>
          <li><span class="auth-hero-dot">${icon('users')}</span><span><strong>Friends, not feeds</strong><small>Share decks, compare focus time and send a message. No public follower counts.</small></span></li>
        </ul>
        <p class="auth-hero-foot">${icon('shield-check')} <span>Private by design — your work stays on this device until you turn on sync.</span></p>
      </section>
      <section class="auth-panel">
        <div class="auth-gate-card">
          <div class="auth-gate-brand auth-gate-brand-compact">
            <span class="auth-gate-mark">${brandMark()}</span>
            <span><strong>Keystone</strong><small>GCSE STUDY DESK</small></span>
          </div>
          <p class="eyebrow">${mode === 'verify' ? 'Security check' : mode === 'forgot' || mode === 'reset' ? 'Account recovery' : register ? 'Get started' : 'Log in'}</p>
          <h1 class="auth-gate-title">${heading}</h1>
          ${lede ? `<p class="auth-gate-lede">${lede}</p>` : ''}
          ${!online ? `<div class="settings-note">${icon('cloud-off')} <span>You are offline. Connect to the internet to log in or create an account, or try Keystone without an account.</span></div>` : ''}
          ${mode === 'verify' ? authVerifyForm(app) : mode === 'forgot' ? authForgotForm(app) : mode === 'reset' ? authResetForm(app) : authCredentialsForm(app)}
          ${step ? '' : authHttpsNote()}
          ${step ? '' : authLegalNote()}
          ${mode === 'verify' ? '' : `<div class="auth-gate-skip-row">
            <button type="button" class="btn btn-secondary" data-action="auth-gate-skip">${icon('play')} Try it without an account</button>
            <button type="button" class="btn btn-ghost" data-action="ob-restore-backup">${icon('upload')} Restore a backup</button>
            <input type="file" id="ob-restore-input" accept=".json,application/json,.keystone" hidden />
            <p class="field-help">${icon('info')} <span>“Try it without an account” opens a blank home page straight away. Your work stays on this device, and you can log in later in Sync or Settings.</span></p>
          </div>`}
        </div>
        <div class="auth-trust-row">
          <span>${icon('lock')} HTTPS encrypted</span>
          <span>${icon('shield-check')} Passwords hashed, never stored</span>
          <span>${icon('mail')} Emails off by default</span>
        </div>
      </section>
    </div>
  </div>`;
}

function planSummary(plan: VaultPlan): string {
  const stats = [
    { n: plan.imported.length, label: 'Imported', tone: 'import' },
    { n: plan.exported.length, label: 'Saved to vault', tone: 'export' },
    { n: plan.unchanged, label: 'Already in sync', tone: 'same' },
    { n: plan.remove_paths.length, label: 'Removed', tone: 'removed' },
  ];
  const items = [
    ...plan.imported.slice(0, 5).map((i) => ({ sign: '↓', path: i.path, reason: i.reason, tone: 'import' })),
    ...plan.exported.slice(0, 5).map((e) => ({ sign: '↑', path: e.path, reason: e.reason, tone: 'export' })),
  ];
  return `<div class="vault-stats">
      ${stats.map((s) => `<div class="vault-stat tone-${s.tone}"><strong>${s.n}</strong><span>${s.label}</span></div>`).join('')}
    </div>
    ${items.length ? `<ul class="vault-file-list">${items.map((i) => `<li class="tone-${i.tone}"><span class="vault-sign">${i.sign}</span><code>${esc(i.path)}</code><small>${esc(i.reason)}</small></li>`).join('')}</ul>` : ''}
    ${plan.conflicts.length ? `<details class="vault-conflicts"><summary>${icon('triangle-alert')} ${plural(plan.conflicts.length, 'note')} about conflicts</summary><ul>${plan.conflicts.map((c) => `<li>${esc(c)}</li>`).join('')}</ul></details>` : ''}`;
}

export function renderVaultModal(app: App): string {
  const result = app.ui.vaultResult;
  // Android/iOS shells cannot keep a live vault folder handle; only desktop and browsers can.
  const native = isTauri() && !isMobileShell();
  const info = getVaultInfo();
  const picker = browserCanPickFolder();
  const embedded = !native && vaultEmbedded();
  const blockedByFrame = embedded && picker;
  const folderAvailable = native || picker;
  const connected = info.connected && info.mode === (native ? 'native' : 'browser');
  const needsPermission = connected && info.needsPermission;
  const lastSync = info.lastSyncAt ? fmtRelative(info.lastSyncAt) : '';
  // Sync works inside an embedded preview, but browsers only show the folder picker or a fresh permission prompt in a top-level tab.
  const pickerBlocked = blockedByFrame && (!connected || needsPermission);
  const primaryAction = pickerBlocked ? 'vault-open-tab' : 'vault-connect';
  const primaryIcon = pickerBlocked ? 'external-link' : connected && !needsPermission ? 'refresh-cw' : 'folder-open';
  const primaryLabel = pickerBlocked
    ? (connected ? 'Open in a new tab to reconnect' : 'Open in a new tab to connect')
    : needsPermission ? 'Reconnect folder' : connected ? 'Sync folder now' : 'Choose vault folder';
  const primaryDisabled = !pickerBlocked && !folderAvailable;
  let help: string;
  if (pickerBlocked) {
    help = connected
      ? 'Your browser needs your permission again, and embedded previews cannot ask for it. Open Keystone in its own tab and press Reconnect there.'
      : 'Folder access is blocked inside embedded previews. Open Keystone in its own browser tab, then choose your folder there.';
  } else if (connected && blockedByFrame) {
    help = 'Two-way sync runs here. To choose a different folder, open Keystone in its own tab.';
  } else if (needsPermission) {
    help = 'Your browser needs your permission again after it restarts. Press Reconnect and allow access.';
  } else if (native) {
    help = 'The desktop app reads and writes the folder you choose. Keystone remembers it and syncs when you open the app.';
  } else if (picker) {
    help = 'Chrome or Edge asks once for permission. Keystone remembers the folder, syncs when you open Keystone or return to this tab, and keeps files on your device.';
  } else if (isMobileShell()) {
    help = 'Two-way folder sync runs in the desktop app and in Chrome or Edge on a computer. Sync notes between devices through the Keystone server, or use Import / Export below.';
  } else {
    help = 'This browser cannot open folders directly. Use Chrome or Edge, open the desktop app, or use Import / Export below.';
  }
  const heading = connected ? `Connected: ${esc(info.name)}` : 'Connect vault folder';
  const connectedTools = connected ? `<div class="vault-connect-tools">
              <button type="button" class="btn btn-ghost btn-sm" data-action="vault-preview">${icon('eye')} Preview changes</button>
              <button type="button" class="btn btn-ghost btn-sm" data-action="vault-change" ${blockedByFrame ? 'disabled' : ''}>${icon('folder-open')} Change folder</button>
              <button type="button" class="btn btn-ghost btn-sm danger-text" data-action="vault-disconnect">${icon('unplug')} Disconnect</button>
            </div>` : '';
  return `<div class="modal-backdrop" data-action="modal-backdrop">
    <div class="modal modal-lg" role="dialog" aria-modal="true" aria-label="Obsidian vault sync">
      ${modalHeader('Obsidian sync', 'Your vault, <em>without the fuss.</em>')}
      <div class="modal-body">
        <p class="vault-intro">Two-way sync with your Obsidian folder. Notes stay as plain <code>.md</code> files.</p>
        <div class="vault-grid">
          <div class="vault-card vault-card-primary">
            <span class="vault-icon">${icon('folder-sync')}</span>
            <h3>${heading}</h3>
            <p>Imports newer vault edits and writes Keystone notes back as <code>.md</code> files.</p>
            ${connected ? `<div class="vault-connection-state ${needsPermission ? 'needs-permission' : 'is-connected'}">${icon(needsPermission ? 'circle-alert' : 'circle-check')}<span>${needsPermission ? 'Folder remembered · permission needed' : `Two-way sync on${lastSync ? ` · synced ${esc(lastSync)}` : ''}`}</span></div>` : ''}
            <div class="vault-connect-actions">
              <button type="button" class="btn btn-primary" data-action="${primaryAction}" ${primaryDisabled ? 'disabled' : ''}>${icon(primaryIcon)} ${primaryLabel}</button>
            </div>
            ${connectedTools}
            <p class="field-help">${icon(blockedByFrame ? 'external-link' : 'info')}<span>${esc(help)}</span></p>
            ${!folderAvailable && isMobileShell() ? `<button type="button" class="link-btn small" data-action="open-sync">${icon('cloud')} Sync notes through Keystone ${icon('arrow-right')}</button>` : ''}
          </div>
          <div class="vault-card">
            <span class="vault-icon">${icon('file-up')}</span>
            <h3>Import Markdown</h3>
            <p>Turn <code>.md</code> files or a folder into Keystone notes.</p>
            <div class="vault-card-actions">
              <button type="button" class="btn btn-secondary" data-action="vault-import-files">${icon('file-up')} Pick .md files</button>
              <button type="button" class="btn btn-ghost btn-sm" data-action="vault-import-folder">${icon('folder-open')} Import a folder</button>
            </div>
            <input type="file" id="vault-import-input" accept=".md,text/markdown" multiple hidden />
            <input type="file" id="vault-folder-input" webkitdirectory multiple hidden />
            <p class="field-help">${icon('info')}<span>Imported files are a copy. Use Connect folder for two-way sync.</span></p>
          </div>
          <div class="vault-card">
            <span class="vault-icon">${icon('file-down')}</span>
            <h3>Export your vault</h3>
            <p>Download every note as an Obsidian vault in a <code>.zip</code> file.</p>
            <button type="button" class="btn btn-secondary" data-action="vault-export">${icon('package')} Export vault (.zip)</button>
          </div>
        </div>
        ${result ? `<div class="vault-result ${result.error ? 'is-error' : ''}">
          <div class="vault-result-head">
            <span class="vault-result-icon">${icon(result.error ? 'circle-alert' : 'circle-check')}</span>
            <div><strong>${esc(result.message)}</strong>${result.name ? `<small>${esc(result.name)}</small>` : ''}</div>
          </div>
          ${result.plan ? planSummary(result.plan) : ''}
        </div>` : ''}
        <details class="vault-how">
          <summary>How two-way sync works</summary>
          <ul>
            <li><strong>Newer wins per note.</strong> A newer vault file is imported; otherwise the newer Keystone note is written out.</li>
            <li><strong>No echo loops.</strong> Frontmatter stores a hidden <code>keystone_id</code> and <code>updated</code> time.</li>
            <li><strong>Safe deletes.</strong> Removed notes move to <code>.keystone-trash</code> in your vault.</li>
            <li><strong>Shared links.</strong> <code>[[Note title]]</code> and <code>#tags</code> work in both apps.</li>
          </ul>
        </details>
      </div>
    </div>
  </div>`;
}

export function renderToasts(app: App): string {
  if (app.ui.toasts.length === 0) return '';
  return `<div class="toasts" aria-live="polite">${app.ui.toasts.map((t) => `<div class="toast toast-${t.kind}">
      <span class="toast-icon">${icon(t.kind === 'success' ? 'check' : t.kind === 'error' ? 'circle-alert' : 'info')}</span>
      <span>${esc(t.message)}</span>
    </div>`).join('')}</div>`;
}
