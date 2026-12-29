import type { App } from '../app';
import { defaultMobileServer, getCloudMeta, isOnline } from '../core';
import type { VaultPlan } from '../types';
import { esc, fmtRelative, icon, initials, plural } from '../ui';
import { avatarContent, localProfile, roleChip } from '../profileStore';
import { browserCanPickFolder, getVaultInfo, isMobileShell, isTauri, vaultEmbedded } from '../vault';

/** Text typed into the sign-in / create-account form, so an error does not clear it. */
let authDraft: { name: string; email: string; password: string; serverUrl: string } | null = null;

export function setAuthDraft(draft: { name: string; email: string; password: string; serverUrl: string } | null): void {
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

function accountTab(app: App): string {
  const meta = getCloudMeta();
  const d = app.ui.syncDraft;
  const status = app.ui.cloudStatus;
  const online = isOnline();
  const account = app.ui.account;
  if (!account) {
    const mode = app.ui.authMode;
    // The Android and Windows apps are not served by your Keystone server, so the student
    // enters its address once. On the website the account lives on the same server.
    const appShell = isTauri();
    const mobile = isMobileShell();
    return `<div class="sync-status-card status-${online ? 'idle' : 'offline'}">
        <span class="sync-status-icon">${icon(online ? 'user-round' : 'cloud-off')}</span>
        <div><strong>${online ? 'Sign in to your account' : 'Offline — saved on this device'}</strong><span>${online ? 'Create an account or sign in. Your work is saved to your account and follows you to every device.' : 'You can sign in or create an account when you reconnect. Until then everything is saved on this device.'}</span></div>
      </div>
      <div class="account-auth-card">
        <div class="account-auth-tabs" role="tablist" aria-label="Account">
          <button type="button" class="account-auth-tab ${mode === 'login' ? 'is-active' : ''}" data-action="auth-mode" data-mode="login" role="tab" aria-selected="${mode === 'login'}">${icon('log-in')} Sign in</button>
          <button type="button" class="account-auth-tab ${mode === 'register' ? 'is-active' : ''}" data-action="auth-mode" data-mode="register" role="tab" aria-selected="${mode === 'register'}">${icon('user-plus')} Create account</button>
        </div>
        <form class="modal-form" data-form="account-auth">
          ${mode === 'register' ? `<div class="field"><label class="field-label" for="auth-name">Name</label><input class="input" id="auth-name" name="name" type="text" autocomplete="name" placeholder="Your name" maxlength="60" value="${esc(authDraft?.name || '')}" required /></div>` : ''}
          ${appShell ? `<div class="field"><label class="field-label" for="auth-server">Keystone server URL ${mobile ? '' : '(optional)'}</label><input class="input" id="auth-server" name="serverUrl" type="url" inputmode="url" autocomplete="url" spellcheck="false" placeholder="${esc(defaultMobileServer() || 'https://your-keystone-server.example')}" value="${esc(authDraft ? authDraft.serverUrl : d.serverUrl || meta.serverUrl || defaultMobileServer())}" ${mobile ? 'required' : ''} /><p class="field-help">${mobile ? 'Enter your Keystone server address. This is the same account you use on the website.' : 'Leave blank to use this app’s own local account. Enter your Keystone server address to use the same account as the website.'}</p></div>` : ''}
          <div class="field"><label class="field-label" for="auth-email">Email</label><input class="input" id="auth-email" name="email" type="email" autocomplete="email" placeholder="you@example.com" value="${esc(authDraft?.email || '')}" required /></div>
          <div class="field"><label class="field-label" for="auth-password">Password</label><input class="input" id="auth-password" name="password" type="password" autocomplete="${mode === 'register' ? 'new-password' : 'current-password'}" placeholder="${mode === 'register' ? 'At least 8 characters' : 'Your password'}" minlength="8" value="${esc(authDraft?.password || '')}" required /></div>
          ${app.ui.authError ? `<div class="ai-test-result is-error">${icon('circle-alert')} <span>${esc(app.ui.authError)}</span></div>` : ''}
          <div class="modal-actions">
            <button type="submit" class="btn btn-primary">${icon(mode === 'register' ? 'user-plus' : 'log-in')} ${mode === 'register' ? 'Create account' : 'Sign in'}</button>
          </div>
        </form>
        <p class="field-help">${icon('shield-check')} <span>Passwords are stored hashed on your server. Signing in brings your work onto this device and saves your changes to your account. You can turn off server storage later: your account then keeps only your login and your work stays on your device. You can also use Keystone without an account — the backup buttons are below.</span></p>
      </div>
      ${backupCard(app)}
      <div class="ob-sync-alt">
        <span class="ob-sync-icon">${icon('key-round')}</span>
        <div><strong>No account? Sync with a code</strong><small>Share one code across your devices. No email and no password.</small></div>
        <button type="button" class="btn btn-secondary btn-sm" data-action="sync-tab" data-tab="code">${icon('key-round')} Sync without an account</button>
      </div>
      <p class="modal-note">${icon('info')} <span><strong>No account?</strong> Everything stays on this device. Use the <strong>Offline transfer</strong> tab to move your work by USB cable, Bluetooth or a file, or keep a backup file safe.</span></p>`;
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
        ? 'Sending local changes and checking for updates.'
        : status === 'synced'
          ? `Last synced ${fmtRelative(meta.lastSyncAt)}. Changes sync automatically while you work.`
          : status === 'error'
            ? app.ui.cloudMessage
            : unreachable
              ? 'Your work is saved on this device. Keystone will sync it by itself when the sync server is reachable again.'
              : connected
                ? `Last synced ${fmtRelative(meta.lastSyncAt)}. Press Sync now to check again.`
                : 'Your work is saved on this device. Press Sync now to save it to your account.';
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
      <button type="button" class="btn btn-secondary btn-sm" data-action="open-friends">${icon('users')} Friends</button>
      <button type="button" class="btn btn-secondary btn-sm" data-action="open-settings" data-tab="notifications">${icon('bell')} Notifications</button>
    </div>
    <div class="sync-status-card status-${!online || !cloudOn || unreachable ? 'offline' : status}">
      <span class="sync-status-icon">${icon(statusIcon, status === 'syncing' ? 'spin' : '')}</span>
      <div><strong>${esc(statusTitle)}</strong><span>${esc(statusText)}</span></div>
    </div>
    <div class="modal-form account-sync-form">
      <div class="field">
        <span class="field-label">Options for this account</span>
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
        <button type="button" class="btn btn-primary" data-action="cloud-sync-now" ${!online || !cloudOn || status === 'syncing' ? 'disabled' : ''}>${icon(status === 'syncing' ? 'loader-circle' : 'refresh-cw')} ${status === 'syncing' ? 'Syncing…' : 'Sync now'}</button>
      </div>
    </div>
    ${backupCard(app)}
    <div class="steps-card">
      <h3>${icon('refresh-cw')} How sync works now</h3>
      <ol>
        <li><span>1</span><div><strong>Sign in on each device</strong><small>Use the same account on your phone, laptop and school PC. Your work appears there.</small></div></li>
        <li><span>2</span><div><strong>Work anywhere, online or offline</strong><small>Offline changes stay on the device and sync by themselves when you reconnect.</small></div></li>
        <li><span>3</span><div><strong>No internet at all?</strong><small>Use Offline transfer to move a file by USB cable, Bluetooth or AirDrop, or keep a backup file.</small></div></li>
      </ol>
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

function codeTab(app: App): string {
  const g = app.ui.guestSync;
  const online = isOnline();
  return `<div class="sync-status-card status-${g.active ? 'connected' : online ? 'idle' : 'offline'}">
      <span class="sync-status-icon">${icon(g.active ? 'cloud-upload' : 'key-round')}</span>
      <div><strong>${g.active ? 'Syncing with a code — no account needed' : online ? 'Sync without an account' : 'Offline — saved on this device'}</strong><span>${g.active ? 'Your work syncs to a shared workspace with this code. Anyone who enters the same code gets the same workspace. Keep the code safe — there is no account to recover it.' : 'Use one code on every device. No email, no password. Keep the code safe: anyone with the code can open this workspace.'}</span></div>
    </div>
    <form class="modal-form" data-form="guest-sync-start">
      <div class="field">
        <label class="field-label" for="guest-sync-code-input">Sync code</label>
        <div class="input-with-actions">
          <input class="input mono" id="guest-sync-code-input" type="text" placeholder="XXXX-XXXX-XXXX-XXXX" value="${esc(g.code)}" autocomplete="off" spellcheck="false" autocapitalize="characters" ${g.active ? 'readonly' : ''} />
          <button type="button" class="btn btn-ghost btn-sm" data-action="guest-sync-generate" ${g.active ? 'disabled' : ''}>${icon('refresh-cw')} Generate</button>
          <button type="button" class="btn btn-ghost btn-sm" data-action="guest-sync-copy">${icon('copy')} Copy</button>
        </div>
        <p class="field-help">${icon('lock')} The code is the only key. Keep it somewhere safe. There is no account to recover it.</p>
      </div>
      ${g.error ? `<div class="ai-test-result is-error">${icon('circle-alert')} <span>${esc(g.error)}</span></div>` : ''}
      ${g.message ? `<div class="ai-test-result ${g.active ? 'is-ok' : 'is-error'}">${icon(g.active ? 'circle-check' : 'info')} <span>${esc(g.message)}</span></div>` : ''}
      <div class="modal-actions">
        <button type="submit" class="btn btn-primary" ${!online || g.active ? 'disabled' : ''}>${icon('cloud-upload')} ${g.active ? 'Syncing is on' : 'Start syncing'}</button>
        ${g.active ? `<button type="button" class="btn btn-ghost danger-text" data-action="guest-sync-stop">${icon('square')} Stop syncing</button>` : ''}
      </div>
    </form>
    <div class="steps-card">
      <h3>${icon('key-round')} How syncing with a code works</h3>
      <ol>
        <li><span>1</span><div><strong>Generate a code on your first device</strong><small>Press Generate, then Start syncing. Copy the code.</small></div></li>
        <li><span>2</span><div><strong>Enter the same code on your other device</strong><small>Open Sync → Sync with a code, type the code and press Start syncing.</small></div></li>
        <li><span>3</span><div><strong>Your work follows the code</strong><small>All devices with the code share one workspace. You can still sign in or create an account later.</small></div></li>
      </ol>
    </div>
    <p class="modal-note">${icon('info')} <span>Syncing with a code needs a connection. Without one, everything stays saved on this device and syncs when you reconnect.</span></p>`;
}

function p2pTab(app: App): string {
  const d = app.ui.syncDraft;
  const p = app.ui.p2p;
  const active = p.active;
  const statusClass = p.status === 'error' ? 'status-error' : p.status === 'synced' ? 'status-synced' : active ? 'status-syncing' : 'status-offline';
  const title = p.status === 'error' ? 'Peer session hit a problem' : p.status === 'synced' ? 'Synced peer-to-peer' : active ? (p.status === 'waiting' ? `Waiting for a peer${p.peers ? ` · ${p.peers} device in room` : ''}` : p.status === 'peer-found' ? 'Peer found — exchanging changes' : 'Connecting to the relay…') : 'Not in a peer session';
  const message = p.message || 'Start a session on both devices with the same pairing code.';
  return `<div class="sync-status-card ${statusClass}">
      <span class="sync-status-icon">${icon(p.status === 'error' ? 'circle-alert' : p.status === 'synced' ? 'shield-check' : active ? 'wifi' : 'wifi-off')}</span>
      <div><strong>${esc(title)}</strong><span>${esc(message)}</span></div>
      ${active ? `<span class="peer-count">${icon('smartphone')} ${p.peers}</span>` : ''}
    </div>
    <form class="modal-form" data-form="p2p-start">
      <div class="field">
        <label class="field-label" for="p2p-server-url">Relay server URL</label>
        <input class="input" id="p2p-server-url" data-sync-field="p2pServerUrl" type="url" placeholder="This Keystone server (leave blank)" value="${esc(d.p2pServerUrl)}" autocomplete="off" spellcheck="false" ${active ? 'readonly' : ''} />
      </div>
      <div class="field">
        <label class="field-label" for="p2p-code">Pairing code</label>
        <div class="input-with-actions">
          <input class="input mono" id="p2p-code" data-sync-field="p2pCode" type="text" placeholder="XXXX-XXXX-XXXX-XXXX" value="${esc(d.p2pCode)}" autocomplete="off" spellcheck="false" autocapitalize="characters" ${active ? 'readonly' : ''} />
          <button type="button" class="btn btn-ghost btn-sm" data-action="p2p-generate" ${active ? 'disabled' : ''}>${icon('refresh-cw')} Generate</button>
          <button type="button" class="btn btn-ghost btn-sm" data-action="p2p-copy">${icon('copy')} Copy</button>
        </div>
        <p class="field-help">${icon('lock')} <span>Both devices derive the same encryption key from this code. The server only sees ciphertext.</span></p>
      </div>
      <div class="modal-actions">
        <button type="submit" class="btn btn-primary">${icon(active ? 'refresh-cw' : 'wifi')} ${active ? 'Send my changes again' : 'Start peer session'}</button>
        ${active ? `<button type="button" class="btn btn-ghost danger-text" data-action="p2p-stop">${icon('square')} Stop session</button>` : ''}
      </div>
    </form>
    <div class="p2p-badges">
      <span class="security-badge">${icon('lock')} End-to-end encrypted</span>
      <span class="security-badge">${icon('shield-check')} ChaCha20-Poly1305</span>
      <span class="security-badge">${icon('database')} Server never stores P2P data</span>
    </div>
    <div class="steps-card">
      <h3>${icon('workflow')} How peer-to-peer sync works</h3>
      <ol>
        <li><span>1</span><div><strong>Both devices open this tab and start a session</strong><small>They join a private room derived from your pairing code.</small></div></li>
        <li><span>2</span><div><strong>They swap sealed snapshots through the relay</strong><small>Each snapshot contains every record and tombstone, encrypted on your device before it leaves.</small></div></li>
        <li><span>3</span><div><strong>Both merge instantly and keep working offline</strong><small>The relay is only a messenger. Close this tab when you are done — nothing is stored.</small></div></li>
      </ol>
    </div>
    <p class="modal-note">${icon('info')} <span>Peer sync needs both devices online at the same time and this window open. The relay forwards ciphertext but cannot read your notes or cards.</span></p>`;
}

function offlineTab(app: App): string {
  return `<div class="sync-status-card status-${isOnline() ? 'connected' : 'offline'}">
      <span class="sync-status-icon">${icon('refresh-cw')}</span>
      <div><strong>${app.ui.account && app.ui.account.settings.cloud_sync ? 'Back online? Sync starts by itself' : 'Working offline'}</strong><span>${app.ui.account && app.ui.account.settings.cloud_sync ? 'When you sign in to your account, changes made offline are saved to the server automatically as soon as you reconnect. Nothing to press.' : 'Your work is saved on this device. To move it without the internet, make a file below and carry it by USB cable, Bluetooth or AirDrop.'}</span></div>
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
        <p>Open a handoff file from another device. Its records merge with yours using the same rules as server and peer sync — nothing is overwritten wholesale.</p>
        <button type="button" class="btn btn-secondary" data-action="handoff-import">${icon('upload')} Open handoff file</button>
        <input type="file" id="handoff-file-input" accept=".keystone,.json,application/json" hidden />
      </div>
    </div>
    ${app.ui.handoffMessage ? `<div class="handoff-result">${icon('check-check')} <span>${esc(app.ui.handoffMessage)}</span></div>` : ''}
    <div class="steps-card">
      <h3>${icon('wifi-off')} Truly offline, in three steps</h3>
      <ol>
        <li><span>1</span><div><strong>On the device with new work: Create handoff file</strong><small>Copy the downloaded file to your other device over a USB cable, Bluetooth, AirDrop or your local network.</small></div></li>
        <li><span>2</span><div><strong>On the other device: Receive changes</strong><small>Choose the file. Keystone validates it and merges every record.</small></div></li>
        <li><span>3</span><div><strong>Optional: send a file back</strong><small>If both devices changed things, make a file on the second device and open it on the first. Both end up identical.</small></div></li>
      </ol>
    </div>
    <p class="modal-note">${icon('triangle-alert')} <span>Offline handoff files are <strong>not encrypted</strong>. They contain your study data, so share them only with your own devices. For encrypted transfers use Peer-to-peer.</span></p>`;
}

export function renderSyncModal(app: App): string {
  const tab = app.ui.syncTab;
  const tabs: { id: typeof tab; label: string; icon: string }[] = [
    { id: 'account', label: 'Account', icon: 'user-round' },
    { id: 'code', label: 'Sync with a code', icon: 'key-round' },
    { id: 'offline', label: 'Offline transfer', icon: 'file-down' },
    { id: 'p2p', label: 'Device to device', icon: 'shield-check' },
  ];
  return `<div class="modal-backdrop" data-action="modal-backdrop">
    <div class="modal modal-lg" role="dialog" aria-modal="true" aria-label="Account">
      ${modalHeader('Account', 'Your work, <em>everywhere.</em>')}
      <div class="modal-tabs" role="tablist" aria-label="Account options">
        ${tabs.map((t) => `<button type="button" class="modal-tab ${tab === t.id ? 'is-active' : ''}" data-action="sync-tab" data-tab="${t.id}" role="tab" aria-selected="${tab === t.id}">${icon(t.icon)} <span>${t.label}</span></button>`).join('')}
      </div>
      <div class="modal-body">
        ${tab === 'account' ? accountTab(app) : tab === 'code' ? codeTab(app) : tab === 'p2p' ? p2pTab(app) : offlineTab(app)}
      </div>
    </div>
  </div>`;
}

/** First screen: sign in, create an account, or continue without an account. */
export function renderAuthGate(app: App): string {
  const meta = getCloudMeta();
  const d = app.ui.syncDraft;
  const mode = app.ui.authMode;
  const online = isOnline();
  const appShell = isTauri();
  const mobile = isMobileShell();
  return `<div class="auth-gate">
    <div class="auth-gate-card">
      <div class="auth-gate-brand">
        <span class="auth-gate-mark">${icon('layers')}</span>
        <span><strong>Keystone</strong><small>GCSE STUDY DESK</small></span>
      </div>
      <p class="eyebrow">Account</p>
      <h1 class="auth-gate-title">Sign in to <em>Keystone.</em></h1>
      <p class="auth-gate-lede">Sign in or create an account to keep your work on every device. You can also continue without an account and keep your work on this device.</p>
      ${!online ? `<div class="settings-note">${icon('cloud-off')} <span>You are offline. Connect to the internet to sign in, or continue without an account.</span></div>` : ''}
      <div class="account-auth-card">
        <div class="account-auth-tabs" role="tablist" aria-label="Account">
          <button type="button" class="account-auth-tab ${mode === 'login' ? 'is-active' : ''}" data-action="auth-mode" data-mode="login" role="tab" aria-selected="${mode === 'login'}">${icon('log-in')} Sign in</button>
          <button type="button" class="account-auth-tab ${mode === 'register' ? 'is-active' : ''}" data-action="auth-mode" data-mode="register" role="tab" aria-selected="${mode === 'register'}">${icon('user-plus')} Create account</button>
        </div>
        <form class="modal-form" data-form="account-auth">
          ${mode === 'register' ? `<div class="field"><label class="field-label" for="auth-name">Name</label><input class="input" id="auth-name" name="name" type="text" autocomplete="name" placeholder="Your name" maxlength="60" value="${esc(authDraft?.name || '')}" required /></div>` : ''}
          ${appShell ? `<div class="field"><label class="field-label" for="auth-server">Keystone server URL ${mobile ? '' : '(optional)'}</label><input class="input" id="auth-server" name="serverUrl" type="url" inputmode="url" autocomplete="url" spellcheck="false" placeholder="${esc(defaultMobileServer() || 'https://your-keystone-server.example')}" value="${esc(authDraft ? authDraft.serverUrl : d.serverUrl || meta.serverUrl || defaultMobileServer())}" ${mobile ? 'required' : ''} /><p class="field-help">${mobile ? 'Enter your Keystone server address. Your account, timetable, calendar and revision plan come from there.' : 'Leave blank to use this app’s own local account. Enter your Keystone server address to use the same account as the website.'}</p></div>` : ''}
          <div class="field"><label class="field-label" for="auth-email">Email</label><input class="input" id="auth-email" name="email" type="email" autocomplete="email" placeholder="you@example.com" value="${esc(authDraft?.email || '')}" required /></div>
          <div class="field"><label class="field-label" for="auth-password">Password</label><input class="input" id="auth-password" name="password" type="password" autocomplete="${mode === 'register' ? 'new-password' : 'current-password'}" placeholder="${mode === 'register' ? 'At least 8 characters' : 'Your password'}" minlength="8" value="${esc(authDraft?.password || '')}" required /></div>
          ${app.ui.authError ? `<div class="ai-test-result is-error">${icon('circle-alert')} <span>${esc(app.ui.authError)}</span></div>` : ''}
          <div class="modal-actions">
            <button type="submit" class="btn btn-primary">${icon(mode === 'register' ? 'user-plus' : 'log-in')} ${mode === 'register' ? 'Create account' : 'Sign in'}</button>
          </div>
        </form>
      </div>
      <div class="auth-gate-skip-row">
        <button type="button" class="btn btn-secondary" data-action="auth-gate-sync">${icon('key-round')} Sync without an account</button>
        <button type="button" class="btn btn-secondary" data-action="ob-restore-backup">${icon('upload')} Restore a backup</button>
        <input type="file" id="ob-restore-input" accept=".json,application/json,.keystone" hidden />
        <button type="button" class="btn btn-ghost" data-action="auth-gate-skip">Continue without an account</button>
        <p class="field-help">${icon('info')} <span>Without an account, your work stays on this device, or you can share one sync code across your devices. You can sign in later in Settings → Data &amp; updates → Account.</span></p>
      </div>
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
    help = 'Two-way folder sync runs in the desktop app and in Chrome or Edge on a computer. Sync notes between devices through your Keystone server, or use Import / Export below.';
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
            ${!folderAvailable && isMobileShell() ? `<button type="button" class="link-btn small" data-action="open-sync">${icon('cloud')} Sync notes through your server ${icon('arrow-right')}</button>` : ''}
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
