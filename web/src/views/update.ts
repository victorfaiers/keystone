import type { App } from '../app';
import { isMobileShell } from '../core';
import { esc, icon } from '../ui';
import { modalHeader } from './sync';

function formatSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '';
  const mb = bytes / (1024 * 1024);
  return mb >= 1 ? `${mb.toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/** Popup shown inside the Android app when a newer Keystone build is available. */
export function renderAppUpdateModal(app: App): string {
  const upd = app.ui.appUpdate;
  const size = formatSize(upd.size);
  const meta = [size, `You have v${app.version}`].filter(Boolean).join(' · ');
  return `<div class="modal-backdrop" data-action="close-modal">
    <div class="modal" role="dialog" aria-modal="true" aria-label="Update Keystone">
      ${modalHeader('App update', 'Update <em>Keystone.</em>')}
      <div class="modal-body">
        <div class="sync-status-card status-connected">
          <span class="sync-status-icon">${icon('download')}</span>
          <div><strong>Version ${esc(upd.latestVersion)} is ready</strong><span>${esc(meta)}</span></div>
        </div>
        <p class="field-help">${icon('shield-check')} <span>A newer Keystone app is ready. It has the newest features and fixes. Your work stays on this device and syncs as usual.</span></p>
        ${upd.message ? `<div class="ai-test-result is-ok">${icon(upd.installing ? 'loader-circle' : 'circle-check', upd.installing ? 'spin' : '')} <span>${esc(upd.message)}</span></div>` : ''}
        ${upd.error ? `<div class="ai-test-result is-error">${icon('circle-alert')} <span>${esc(upd.error)}</span></div>` : ''}
        <div class="modal-actions">
          <button type="button" class="btn btn-primary" data-action="app-update-install" ${upd.installing ? 'disabled' : ''}>${icon(upd.installing ? 'loader-circle' : 'download', upd.installing ? 'spin' : '')} ${upd.installing ? 'Downloading…' : 'Update now'}</button>
          <button type="button" class="btn btn-ghost" data-action="app-update-dismiss" ${upd.installing ? 'disabled' : ''}>Not now</button>
        </div>
        <p class="field-help">${icon('info')} <span>${isMobileShell()
          ? 'Android may ask you to allow installs from Keystone. If it does, allow it in Settings, then press Update now again. The installer opens by itself when the download ends.'
          : 'Keystone downloads the update, closes by itself and installs it in the background. The new version opens again on its own when it is ready. Your work is saved first.'}</span></p>
      </div>
    </div>
  </div>`;
}
