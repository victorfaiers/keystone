import type { App } from '../app';
import { getCloudMeta, isOnline } from '../core';
import type { VaultPlan } from '../types';
import { esc, fmtRelative, icon, plural } from '../ui';
import { browserCanPickFolder, getVaultInfo, isMobileShell, isTauri, vaultEmbedded } from '../vault';

export function modalHeader(eyebrow: string, title: string, closeAction = 'close-modal'): string {
  return `<header class="modal-head">
    <div>
      <p class="eyebrow">${esc(eyebrow)}</p>
      <h2 class="modal-title">${title}</h2>
    </div>
    <button type="button" class="icon-btn bordered" data-action="${closeAction}" aria-label="Close dialog">${icon('x')}</button>
  </header>`;
}

function serverTab(app: App): string {
  const meta = getCloudMeta();
  const d = app.ui.syncDraft;
  const status = app.ui.cloudStatus;
  const connected = meta.connected && Boolean(meta.code);
  const online = isOnline();
  const statusTitle = !online
    ? 'Offline mode — saved on this device'
    : status === 'syncing' ? 'Syncing your workspace…' : status === 'synced' ? 'Connected and up to date' : status === 'error' ? 'Sync needs attention' : connected ? 'Connected' : 'Not connected — offline ready';
  const statusText = !online
    ? connected
      ? 'Changes are saved here and sync automatically when you reconnect.'
      : 'Everything is saved here. Connect when you are back online to sync with your other devices.'
    : status === 'syncing'
      ? 'Sending local changes and checking for updates.'
      : status === 'synced'
        ? `Last synced ${fmtRelative(meta.lastSyncAt)} · ${plural(meta.cursor, 'server change')}`
        : status === 'error'
          ? app.ui.cloudMessage
          : connected
            ? `Last synced ${fmtRelative(meta.lastSyncAt)}. Press Sync now to check again.`
            : 'Everything is saved in this browser. Connect to sync with your other devices.';
  const statusIcon = !online ? 'cloud-off' : status === 'syncing' ? 'loader-circle' : status === 'synced' ? 'cloud-upload' : status === 'error' ? 'circle-alert' : connected ? 'cloud' : 'cloud-off';
  return `<div class="sync-status-card status-${status}">
      <span class="sync-status-icon">${icon(statusIcon)}</span>
      <div><strong>${esc(statusTitle)}</strong><span>${esc(statusText)}</span></div>
    </div>
    <form class="modal-form" data-form="cloud-connect">
      <div class="field">
        <label class="field-label" for="sync-server-url">Server URL</label>
        <input class="input" id="sync-server-url" data-sync-field="serverUrl" type="url" inputmode="url" placeholder="This Keystone server (leave blank)" value="${esc(d.serverUrl)}" autocomplete="off" spellcheck="false" />
        <p class="field-help">${icon('server')} <span>Use the address of your Keystone server, e.g. <code>https://study.example.com</code>. Leave blank to use this server.</span></p>
      </div>
      <div class="field">
        <label class="field-label" for="sync-code">Share code</label>
        <div class="input-with-actions">
          <input class="input mono" id="sync-code" data-sync-field="code" type="text" placeholder="XXXX-XXXX-XXXX-XXXX" value="${esc(d.code)}" autocomplete="off" spellcheck="false" autocapitalize="characters" />
          <button type="button" class="btn btn-ghost btn-sm" data-action="sync-generate">${icon('refresh-cw')} Generate</button>
          <button type="button" class="btn btn-ghost btn-sm" data-action="sync-copy">${icon('copy')} Copy</button>
        </div>
        <p class="field-help">${icon('key-round')} <span>The same code on each device unlocks the same workspace. Only a one-way hash of the code reaches the server.</span></p>
      </div>
      ${!connected ? `<div class="field">
        <span class="field-label">First connection on this device</span>
        <div class="join-mode-options">
          <label class="check-line">
            <input type="radio" name="joinMode" value="replace" data-change="sync-join-mode" ${d.joinMode === 'replace' ? 'checked' : ''} />
            <span><strong>Join cleanly — use the server's workspace</strong><small>Best for a new device. Removes this device's starter notes, cards and sample tasks, then loads your synced workspace. A local backup is saved first.</small></span>
          </label>
          <label class="check-line">
            <input type="radio" name="joinMode" value="merge" data-change="sync-join-mode" ${d.joinMode === 'merge' ? 'checked' : ''} />
            <span><strong>Merge both workspaces</strong><small>Keeps everything already on this device and adds the server's items. Use this if you have already written your own notes or cards here.</small></span>
          </label>
        </div>
        <p class="field-help">${icon('info')} <span>After the first sync, both devices stay in step automatically. You can disconnect and rejoin at any time.</span></p>
      </div>` : ''}
      <label class="check-line">
        <input type="checkbox" data-change="sync-autosync" ${d.autoSync ? 'checked' : ''} />
        <span><strong>Auto-sync after changes</strong><small>Push edits and check for updates automatically while Keystone is open.</small></span>
      </label>
      <div class="modal-actions">
        <button type="submit" class="btn btn-primary" ${status === 'syncing' ? 'disabled' : ''}>${icon(status === 'syncing' ? 'loader-circle' : 'refresh-cw')} ${connected ? 'Save & sync now' : 'Connect & sync now'}</button>
        ${connected ? `<button type="button" class="btn btn-ghost danger-text" data-action="cloud-disconnect">${icon('unplug')} Disconnect</button>` : ''}
      </div>
    </form>
    <div class="steps-card">
      <h3>${icon('zap')} Connect a second device in under a minute</h3>
      <ol>
        <li><span>1</span><div><strong>Open Keystone on the other device</strong><small>Use the same web address, or install the Windows / Android app.</small></div></li>
        <li><span>2</span><div><strong>Enter this server and the same share code</strong><small>Generate a code on the first device, then copy it across.</small></div></li>
        <li><span>3</span><div><strong>Keep working anywhere</strong><small>Changes merge last-writer-wins per item, including deletions. Nothing is overwritten wholesale.</small></div></li>
      </ol>
    </div>
    <p class="modal-note">${icon('shield-check')} <span>Server sync stores your records on your server so any device can pull them. Use HTTPS in public. For a zero-storage transfer, use the <strong>Peer-to-peer</strong> or <strong>Offline</strong> tabs.</span></p>`;
}

function p2pTab(app: App): string {
  const d = app.ui.syncDraft;
  const p = app.ui.p2p;
  const active = p.active;
  const statusClass = p.status === 'error' ? 'status-error' : p.status === 'synced' ? 'status-synced' : active ? 'status-syncing' : 'status-offline';
  const title = p.status === 'error' ? 'Peer session hit a problem' : p.status === 'synced' ? 'Synced peer-to-peer' : active ? (p.status === 'waiting' ? `Waiting for a peer${p.peers ? ` · ${p.peers} device in room` : ''}` : p.status === 'peer-found' ? 'Peer found — exchanging changes' : 'Connecting to the relay…') : 'Not in a peer session';
  const message = p.message || 'Start a session on both devices with the same server and share code.';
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
        <label class="field-label" for="p2p-code">Share code</label>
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
        <li><span>1</span><div><strong>Both devices open this tab and start a session</strong><small>They join a private room derived from your share code.</small></div></li>
        <li><span>2</span><div><strong>They swap sealed snapshots through the relay</strong><small>Each snapshot contains every record and tombstone, encrypted on your device before it leaves.</small></div></li>
        <li><span>3</span><div><strong>Both merge instantly and keep working offline</strong><small>The relay is only a messenger. Close this tab when you are done — nothing is stored.</small></div></li>
      </ol>
    </div>
    <p class="modal-note">${icon('info')} <span>Peer sync needs both devices online at the same time and this window open. The relay forwards ciphertext but cannot read your notes or cards.</span></p>`;
}

function offlineTab(app: App): string {
  return `<div class="handoff-grid">
      <div class="handoff-card">
        <span class="handoff-icon send">${icon('file-down')}</span>
        <h3>Send changes</h3>
        <p>Create one <code>.keystone</code> file containing your whole workspace. Move it by Bluetooth, USB cable, AirDrop or any file transfer you trust.</p>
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
        <li><span>1</span><div><strong>On the device with new work: Create handoff file</strong><small>Send the downloaded file to your other device over Bluetooth, a cable or your local network.</small></div></li>
        <li><span>2</span><div><strong>On the other device: Receive changes</strong><small>Choose the file. Keystone validates it and merges every record.</small></div></li>
        <li><span>3</span><div><strong>Optional: send a file back</strong><small>If both devices changed things, make a file on the second device and open it on the first. Both end up identical.</small></div></li>
      </ol>
    </div>
    <p class="modal-note">${icon('triangle-alert')} <span>Offline handoff files are <strong>not encrypted</strong>. They contain your study data, so share them only with your own devices. For encrypted transfers use Peer-to-peer.</span></p>`;
}

export function renderSyncModal(app: App): string {
  const tab = app.ui.syncTab;
  const tabs: { id: typeof tab; label: string; icon: string }[] = [
    { id: 'server', label: 'Server sync', icon: 'cloud' },
    { id: 'p2p', label: 'Peer-to-peer', icon: 'shield-check' },
    { id: 'offline', label: 'Offline handoff', icon: 'file-down' },
  ];
  return `<div class="modal-backdrop" data-action="modal-backdrop">
    <div class="modal modal-lg" role="dialog" aria-modal="true" aria-label="Sync and devices">
      ${modalHeader('Sync & devices', 'Your work, <em>everywhere.</em>')}
      <div class="modal-tabs" role="tablist" aria-label="Sync methods">
        ${tabs.map((t) => `<button type="button" class="modal-tab ${tab === t.id ? 'is-active' : ''}" data-action="sync-tab" data-tab="${t.id}" role="tab" aria-selected="${tab === t.id}">${icon(t.icon)} <span>${t.label}</span></button>`).join('')}
      </div>
      <div class="modal-body">
        ${tab === 'server' ? serverTab(app) : tab === 'p2p' ? p2pTab(app) : offlineTab(app)}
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
