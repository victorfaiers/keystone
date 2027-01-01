import type { App } from '../app';
import type { AdminAccount, AdminCheck, AdminReport, FeedbackItem } from '../types';
import type { AdminTab } from '../uistate';
import { AI_PROVIDER_PRESETS, adminCan, adminTabAllowed, permissionLabel, providerKeyFor } from '../actions-admin';
import { esc, fmtRelative, icon, plural } from '../ui';
import { modalHeader } from './sync';
import { adminEmailPanel } from './account';
import { roleChip, roleInfo } from '../profileStore';

const TABS: { id: AdminTab; label: string; icon: string; perm: string }[] = [
  { id: 'overview', label: 'Overview & health', icon: 'shield-check', perm: '' },
  { id: 'accounts', label: 'Accounts', icon: 'users', perm: 'accounts' },
  { id: 'backups', label: 'Backups', icon: 'database', perm: 'backups' },
  { id: 'ai', label: 'AI config', icon: 'sparkles', perm: 'ai' },
  { id: 'email', label: 'Email', icon: 'mail', perm: 'server' },
  { id: 'feedback', label: 'Feedback', icon: 'message-square', perm: 'feedback' },
  { id: 'reports', label: 'Reports', icon: 'flag', perm: 'accounts' },
  { id: 'server', label: 'Server', icon: 'server', perm: 'server' },
];

// Must match the server's ADMIN_PERMISSIONS whitelist exactly: an unknown key would be dropped
// and an empty list means "all permissions", so never send a key the server does not know.
const ALL_PERMISSIONS = ['backups', 'accounts', 'health', 'ai', 'server', 'feedback'];

function formatSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatUptime(secs: number): string {
  const s = Math.max(0, Math.round(secs));
  const days = Math.floor(s / 86400);
  const hours = Math.floor((s % 86400) / 3600);
  const mins = Math.floor((s % 3600) / 60);
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${mins}m ${s % 60}s`;
}

function banner(app: App): string {
  const ui = app.ui.admin;
  const parts: string[] = [];
  if (ui.error) parts.push(`<div class="ai-test-result is-error">${icon('circle-alert')} <span>${esc(ui.error)}</span></div>`);
  else if (ui.message) {
    parts.push(`<div class="ai-test-result ${ui.ok === true ? 'is-ok' : ui.ok === false ? 'is-error' : ''}">${icon(ui.ok === true ? 'circle-check' : ui.ok === false ? 'circle-alert' : 'loader-circle', ui.busy ? 'spin' : '')} <span>${esc(ui.message)}</span></div>`);
  }
  return parts.join('');
}

function refreshButton(app: App): string {
  const ui = app.ui.admin;
  return `<button type="button" class="btn btn-secondary btn-sm" data-action="admin-refresh" ${ui.loading ? 'disabled' : ''}>${icon(ui.loading ? 'loader-circle' : 'refresh-cw', ui.loading ? 'spin' : '')} ${ui.loading ? 'Refreshing…' : 'Refresh'}</button>`;
}

// ----------------------------- overview -----------------------------

function checkIcon(status: AdminCheck['status']): string {
  return status === 'ok' ? 'circle-check' : status === 'warn' ? 'circle-alert' : status === 'error' ? 'circle-alert' : 'info';
}

function overviewHtml(app: App): string {
  const ui = app.ui.admin;
  const o = ui.overview;
  if (!o) return `<div class="empty-soft"><p>${ui.loading ? 'Checking the server…' : 'No server information yet. Press Refresh.'}</p></div>`;
  const canServer = adminCan(app, 'server');
  return `<div class="admin-head">
      <div>
        <h3>${icon('shield-check')} Server health</h3>
        <p>Keystone v${esc(o.version)} · running for ${esc(formatUptime(o.uptime_seconds))} · data folder uses ${esc(formatSize(o.data_size_bytes))}</p>
      </div>
      <div class="admin-actions">
        ${canServer && o.repo?.update_available ? `<button type="button" class="btn btn-primary btn-sm" data-action="admin-tab" data-tab="server">${icon('upload')} Update available</button>` : ''}
        ${refreshButton(app)}
      </div>
    </div>
    <div class="admin-stats">
      <div class="admin-stat"><span>Active accounts</span><strong>${o.counts.active_accounts}</strong></div>
      <div class="admin-stat"><span>Deleted · restorable</span><strong>${o.counts.deleted_accounts}</strong></div>
      <div class="admin-stat"><span>Stored workspaces</span><strong>${o.counts.workspaces}</strong></div>
      <div class="admin-stat"><span>Backups</span><strong>${o.counts.backups}</strong></div>
    </div>
    <div class="admin-checks">
      ${o.checks.map((c) => `<div class="admin-check is-${esc(c.status)}">
        <span class="admin-check-icon">${icon(checkIcon(c.status))}</span>
        <div><strong>${esc(c.name)}</strong><small>${esc(c.detail)}</small></div>
      </div>`).join('')}
    </div>
    <p class="field-help">${icon('info')} <span>Status refreshes each time you open this tab or press Refresh. The database keeps a daily automatic backup, and you can make one at any time in Backups.</span></p>`;
}

// ----------------------------- accounts -----------------------------

function permissionChecks(selected: string[]): string {
  const list = selected.includes('*') ? ALL_PERMISSIONS : selected.length > 0 ? selected : ALL_PERMISSIONS;
  return ALL_PERMISSIONS.map((p) => `<label class="admin-perm"><input type="checkbox" name="permissions" value="${p}" ${list.includes(p) ? 'checked' : ''} /><span>${esc(permissionLabel(p))}</span></label>`).join('');
}

function accountCard(app: App, a: AdminAccount): string {
  const ui = app.ui.admin;
  const me = app.ui.account;
  const editing = ui.editingAccountId === a.id;
  const isOwner = a.role === 'owner';
  const isSelf = me?.user?.email?.toLowerCase() === a.email.toLowerCase();
  const roleBadge = isOwner
    ? `<span class="admin-owner-badge">${icon('shield-check')} Owner</span>`
    : a.role === 'admin'
      ? `<span class="admin-owner-badge is-admin">${icon('key-round')} Admin</span>`
      : roleChip(a.role);
  const tags = (a.tags || []).map((t) => `<span class="admin-tag ${t.toLowerCase() === 'owner' ? 'is-owner' : ''}">${esc(t)}</span>`).join('');
  const permText = isOwner
    ? 'All admin permissions'
    : a.role === 'admin'
      ? (a.permissions.includes('*') ? 'All admin permissions' : a.permissions.map(permissionLabel).join(', ') || 'No panel permissions')
      : `${roleInfo(a.role).label} · no admin access`;
  const busy = ui.busy === 'accounts';
  const editForm = editing
    ? `<form class="admin-edit-grid" data-form="admin-account">
        <input type="hidden" name="id" value="${esc(a.id)}" />
        <div class="field"><label class="field-label" for="adm-user-${esc(a.id)}">Username</label><input class="input" id="adm-user-${esc(a.id)}" name="username" type="text" maxlength="40" value="${esc(a.username)}" ${busy ? 'disabled' : ''} /></div>
        <div class="field"><label class="field-label" for="adm-role-${esc(a.id)}">Role</label>
          ${isOwner ? `<input class="input" type="text" value="Owner (cannot be changed)" disabled />` : `<select class="select" id="adm-role-${esc(a.id)}" name="role" ${busy ? 'disabled' : ''}>
            <option value="free" ${a.role === 'free' ? 'selected' : ''}>Free Plan (default)</option>
            <option value="pro" ${a.role === 'pro' ? 'selected' : ''}>PRO — 120 AI requests a day, longer answers</option>
            <option value="vip" ${a.role === 'vip' ? 'selected' : ''}>VIP — unlimited AI requests</option>
            <option value="admin" ${a.role === 'admin' ? 'selected' : ''}>Admin — can open this panel</option>
          </select>`}
        </div>
        <div class="field"><label class="field-label" for="adm-tags-${esc(a.id)}">Tags <small>comma separated</small></label><input class="input" id="adm-tags-${esc(a.id)}" name="tags" type="text" placeholder="Year 11, Prefect" value="${esc((a.tags || []).filter((t) => !(isOwner && t.toLowerCase() === 'owner')).join(', '))}" ${busy ? 'disabled' : ''} /></div>
        ${isOwner ? '' : `<div class="field" style="grid-column:1/-1"><span class="field-label">Admin permissions <small>used when the role is Admin</small></span><div class="admin-perms">${permissionChecks(a.permissions)}</div></div>`}
        <div class="admin-card-actions" style="grid-column:1/-1">
          <button type="submit" class="btn btn-primary btn-sm" ${busy ? 'disabled' : ''}>${icon(busy ? 'loader-circle' : 'check', busy ? 'spin' : '')} Save account</button>
          <button type="button" class="btn btn-ghost btn-sm" data-action="admin-account-edit" data-id="${esc(a.id)}">Cancel</button>
        </div>
      </form>`
    : '';
  return `<div class="admin-card ${a.deleted ? 'is-deleted' : ''}">
      <div class="admin-card-top">
        <div class="admin-card-who">
          <strong>${esc(a.name || a.username || a.email)} ${a.deleted ? '<span class="admin-tag">Deleted</span>' : ''}</strong>
          <small>@${esc(a.username)} · ${esc(a.email)} · joined ${esc(fmtRelative(a.created_at))}${a.deleted && a.restore_hours_left !== null ? ` · ${plural(a.restore_hours_left, 'hour')} left to restore` : ''}</small>
        </div>
        <div class="admin-card-tags">${roleBadge}${tags}</div>
      </div>
      <div class="admin-backup-meta">${icon(a.role === 'vip' ? 'gem' : a.role === 'pro' ? 'star' : a.role === 'free' ? 'user-round' : 'key-round')} ${esc(permText)}</div>
      ${editing ? editForm : `<div class="admin-card-actions">
        ${!a.deleted ? `<button type="button" class="btn btn-secondary btn-sm" data-action="admin-account-edit" data-id="${esc(a.id)}" ${busy ? 'disabled' : ''}>${icon('pencil')} Edit role, tags &amp; permissions</button>` : ''}
        ${a.deleted ? `<button type="button" class="btn btn-primary btn-sm" data-action="admin-account-restore" data-id="${esc(a.id)}" ${busy ? 'disabled' : ''}>${icon('rotate-ccw')} Restore account</button>` : ''}
        ${!isOwner && !isSelf ? `<button type="button" class="btn btn-ghost btn-sm danger-text" data-action="admin-account-delete" data-id="${esc(a.id)}" ${busy ? 'disabled' : ''}>${icon('trash-2')} Delete</button>` : ''}
      </div>`}
    </div>`;
}

function accountsHtml(app: App): string {
  const ui = app.ui.admin;
  const owner = ui.accounts.find((a) => a.role === 'owner');
  const active = ui.accounts.filter((a) => !a.deleted);
  const deleted = ui.accounts.filter((a) => a.deleted);
  const admins = active.filter((a) => a.role === 'admin');
  const perms = ui.accountPermissions.length ? ui.accountPermissions : ALL_PERMISSIONS;
  return `<div class="admin-head">
      <div>
        <h3>${icon('users')} Accounts</h3>
        <p>${plural(active.length, 'active account')} · ${plural(admins.length, 'admin account')}${deleted.length ? ` · ${plural(deleted.length, 'deleted account')} waiting to be restored` : ''}${owner ? ` · Owner: @${esc(owner.username)}` : ''}</p>
      </div>
      ${refreshButton(app)}
    </div>
    <details class="settings-block" ${ui.accounts.length ? '' : 'open'}>
      <summary><strong>${icon('user-plus')} Create an admin account</strong> <small>They can open the admin panel from Settings</small></summary>
      <form class="admin-edit-grid" data-form="admin-create-account" style="border-top:none;padding-top:8px">
        <div class="field"><label class="field-label" for="adm-new-name">Name</label><input class="input" id="adm-new-name" name="name" type="text" maxlength="60" placeholder="Name" /></div>
        <div class="field"><label class="field-label" for="adm-new-email">Email</label><input class="input" id="adm-new-email" name="email" type="email" placeholder="helper@example.com" required /></div>
        <div class="field"><label class="field-label" for="adm-new-pass">Password</label><input class="input" id="adm-new-pass" name="password" type="password" minlength="8" placeholder="At least 8 characters" required /></div>
        <div class="field" style="grid-column:1/-1"><span class="field-label">Admin permissions</span><div class="admin-perms">${perms.map((p) => `<label class="admin-perm"><input type="checkbox" name="permissions" value="${esc(p)}" checked /><span>${esc(permissionLabel(p))}</span></label>`).join('')}</div></div>
        <div class="admin-card-actions" style="grid-column:1/-1">
          <button type="submit" class="btn btn-primary btn-sm" ${ui.busy === 'accounts' ? 'disabled' : ''}>${icon(ui.busy === 'accounts' ? 'loader-circle' : 'user-plus', ui.busy === 'accounts' ? 'spin' : '')} Create admin account</button>
        </div>
      </form>
    </details>
    ${deleted.length ? `<div class="admin-list"><h4 class="field-label" style="margin:0">Deleted accounts · restorable for 3 days</h4>${deleted.map((a) => accountCard(app, a)).join('')}</div>` : ''}
    <div class="admin-list">
      <h4 class="field-label" style="margin:0">Active accounts</h4>
      ${active.length ? active.map((a) => accountCard(app, a)).join('') : '<div class="empty-soft"><p>No active accounts yet.</p></div>'}
    </div>
    <p class="field-help">${icon('info')} <span><strong>Plans:</strong> every new account starts on the Free Plan (15 AI requests a day). Give PRO (120 a day) or VIP (unlimited) to unlock more server AI. Admin opens this panel; Owner is the server founder. Plans also give a rank badge on the profile. Deleting an account signs it out everywhere and keeps it for 3 days so you can restore it above. The owner account cannot be deleted or demoted.</span></p>`;
}

// ----------------------------- backups -----------------------------

function backupKindLabel(kind: string): string {
  return kind === 'auto' ? 'Automatic' : kind === 'manual' ? 'Manual' : kind === 'pre-update' ? 'Before update' : kind === 'pre-restore' ? 'Before restore' : 'Backup';
}

function backupsHtml(app: App): string {
  const ui = app.ui.admin;
  const busy = ui.busy === 'backup';
  return `<div class="admin-head">
      <div>
        <h3>${icon('database')} Backups</h3>
        <p>Every backup is one file with all accounts, workspaces, feedback and settings.</p>
      </div>
      <div class="admin-actions">
        <button type="button" class="btn btn-primary btn-sm" data-action="admin-backup-create" ${busy ? 'disabled' : ''}>${icon(busy ? 'loader-circle' : 'plus', busy ? 'spin' : '')} Create backup</button>
        ${refreshButton(app)}
      </div>
    </div>
    <div class="admin-list">
      ${ui.backups.length ? ui.backups.map((b) => `<div class="admin-card">
        <div class="admin-card-top">
          <div class="admin-card-who">
            <strong>${esc(b.name)}</strong>
            <small>${esc(backupKindLabel(b.kind))} · ${esc(fmtRelative(b.modified_ms))} · ${esc(formatSize(b.size_bytes))}</small>
          </div>
          <div class="admin-card-actions">
            <button type="button" class="btn btn-secondary btn-sm" data-action="admin-backup-restore" data-name="${esc(b.name)}" ${busy ? 'disabled' : ''}>${icon('rotate-ccw')} Restore</button>
            <button type="button" class="btn btn-ghost btn-sm danger-text" data-action="admin-backup-delete" data-name="${esc(b.name)}" ${busy ? 'disabled' : ''}>${icon('trash-2')} Delete</button>
          </div>
        </div>
      </div>`).join('') : `<div class="empty-soft"><p>No backups yet. Press <strong>Create backup</strong> to save one now. Keystone also makes an automatic backup every day.</p></div>`}
    </div>
    <p class="field-help">${icon('triangle-alert')} <span><strong>Restoring</strong> saves the current database as a “Before restore” backup first, puts the chosen backup back and restarts the server. Anything added after that backup is replaced. The site is offline for a few seconds and this page reloads when the server is ready.</span></p>`;
}

// ----------------------------- AI config -----------------------------

function aiHtml(app: App): string {
  const ui = app.ui.admin;
  const draft = ui.aiDraft;
  const provider = draft.provider || providerKeyFor(ui.ai?.provider || 'omniroute');
  const preset = AI_PROVIDER_PRESETS.find((p) => p.key === provider) || AI_PROVIDER_PRESETS[0];
  const ready = Boolean(ui.ai?.configured);
  const busy = ui.busy === 'ai';
  return `<div class="admin-head">
      <div>
        <h3>${icon('sparkles')} AI config</h3>
        <p>Set up the AI provider for admin accounts. Normal accounts never see these settings: they add their own API key in Settings → AI, kept on their device.</p>
      </div>
      ${refreshButton(app)}
    </div>
    <div class="ai-config-status ${ready ? 'is-on' : ''}">
      <span class="chat-status-dot ${ready ? 'is-online' : ''}"></span>
      <div>
        <strong>${ready ? `AI is on · ${esc(ui.ai?.provider || '')}${ui.ai?.model ? ` · ${esc(ui.ai.model)}` : ''}` : 'AI is not set up yet'}</strong>
        <span>${ready ? 'Normal users never see these settings or the key. Admin accounts use this server AI when they have no own key saved. Changes apply straight away, with no restart.' : 'Pick a provider, paste its API key and save. Admin accounts can then use AI without their own key.'}</span>
      </div>
    </div>
    <form class="admin-ai-form settings-block" data-form="admin-ai-config">
      <div class="admin-ai-grid">
        <div class="field">
          <label class="field-label" for="adm-ai-provider">Provider</label>
          <select class="select" id="adm-ai-provider" name="provider" data-change="admin-ai-provider" ${busy ? 'disabled' : ''}>
            ${AI_PROVIDER_PRESETS.map((p) => `<option value="${esc(p.key)}" ${p.key === provider ? 'selected' : ''}>${esc(p.label)}</option>`).join('')}
          </select>
        </div>
        <div class="field">
          <label class="field-label" for="adm-ai-model">Model</label>
          <input class="input" id="adm-ai-model" name="model" type="text" value="${esc(draft.model || preset.model)}" placeholder="For example gpt-4o-mini" ${busy ? 'disabled' : ''} />
        </div>
      </div>
      <div class="field">
        <label class="field-label" for="adm-ai-url">Base URL <small>OpenAI-compatible API root, without /chat/completions</small></label>
        <input class="input" id="adm-ai-url" name="base_url" type="url" value="${esc(draft.base_url || preset.base_url)}" placeholder="https://api.openai.com/v1" spellcheck="false" ${busy ? 'disabled' : ''} />
      </div>
      <div class="field">
        <label class="field-label" for="adm-ai-key">API key</label>
        <input class="input" id="adm-ai-key" name="api_key" type="password" autocomplete="off" spellcheck="false" placeholder="${ui.ai?.key_set ? 'Key saved — leave blank to keep it' : 'Paste the API key'}" ${busy ? 'disabled' : ''} />
        <p class="field-help">${icon('lock')} <span>The key is stored on the server only and is never sent back to this page. Works with Omniroute, OpenAI, OpenRouter, Groq, Google Gemini, DeepSeek, Mistral, xAI, Ollama or any OpenAI-compatible endpoint.</span></p>
      </div>
      <div class="admin-actions">
        <button type="submit" class="btn btn-primary btn-sm" ${busy ? 'disabled' : ''}>${icon(busy ? 'loader-circle' : 'check', busy ? 'spin' : '')} ${busy ? 'Saving…' : 'Save AI settings'}</button>
        ${ready ? `<button type="button" class="btn btn-secondary btn-sm" data-action="ai-server-test">${icon('plug')} Test server AI</button>` : ''}
      </div>
      ${app.ui.aiServerTest?.message ? `<div class="ai-test-result ${app.ui.aiServerTest.ok === true ? 'is-ok' : app.ui.aiServerTest.ok === false ? 'is-error' : ''}">${icon(app.ui.aiServerTest.ok === true ? 'circle-check' : app.ui.aiServerTest.ok === false ? 'circle-alert' : 'loader-circle')} <span>${esc(app.ui.aiServerTest.message)}</span></div>` : ''}
      ${ui.aiSavedToFile ? '' : `<p class="field-help">${icon('info')} <span>This server has no AI settings file, so the settings last until the server restarts.</span></p>`}
    </form>`;
}

// ----------------------------- feedback -----------------------------

function feedbackKindLabel(kind: string): string {
  return kind === 'bug' ? 'Something is broken' : kind === 'content' ? 'Study content' : kind === 'other' ? 'Other' : 'Idea';
}

function feedbackHtml(app: App): string {
  const ui = app.ui.admin;
  const open = ui.feedback.filter((f) => f.status !== 'done');
  const done = ui.feedback.filter((f) => f.status === 'done');
  const card = (f: FeedbackItem): string => `<div class="admin-card">
      <div class="admin-card-top">
        <div class="admin-card-who">
          <strong>${esc(feedbackKindLabel(f.kind))} ${f.status === 'done' ? '<span class="admin-tag">Done</span>' : '<span class="admin-owner-badge is-admin">Open</span>'}</strong>
          <small>${esc(f.name ? `${f.name} · ${f.email}` : f.email || 'Sent without an account')} · ${esc(fmtRelative(f.created_at))}${f.page ? ` · ${esc(f.page)}` : ''}</small>
        </div>
        <div class="admin-card-actions">
          <button type="button" class="btn btn-secondary btn-sm" data-action="admin-feedback-status" data-id="${esc(f.id)}" data-status="${f.status === 'done' ? 'open' : 'done'}">${icon(f.status === 'done' ? 'rotate-ccw' : 'check')} ${f.status === 'done' ? 'Reopen' : 'Mark as done'}</button>
          <button type="button" class="btn btn-ghost btn-sm danger-text" data-action="admin-feedback-delete" data-id="${esc(f.id)}">${icon('trash-2')} Delete</button>
        </div>
      </div>
      <div class="admin-feedback-msg">${esc(f.message)}</div>
    </div>`;
  return `<div class="admin-head">
      <div>
        <h3>${icon('message-square')} Feedback</h3>
        <p>${plural(open.length, 'open message')} · ${done.length} done. Feedback can come from signed-in users or guests.</p>
      </div>
      ${refreshButton(app)}
    </div>
    <div class="admin-list">
      ${open.map(card).join('')}
      ${done.map(card).join('')}
      ${ui.feedback.length === 0 ? `<div class="empty-soft"><p>No feedback yet. Students can send ideas and bug reports from Help, Settings or the More menu.</p></div>` : ''}
    </div>`;
}

// ----------------------------- reports -----------------------------

function reportReasonLabel(reason: string): string {
  switch (reason) {
    case 'harassment': return 'Harassment or bullying';
    case 'spam': return 'Spam or unwanted requests';
    case 'inappropriate': return 'Inappropriate name, picture or bio';
    case 'fake_account': return 'Fake account or impersonation';
    default: return 'Something else';
  }
}

function reportsHtml(app: App): string {
  const ui = app.ui.admin;
  const open = ui.reports.filter((r) => r.status === 'open');
  const closed = ui.reports.filter((r) => r.status !== 'open');
  const card = (r: AdminReport): string => {
    const id = esc(r.id);
    const statusTag = r.status === 'resolved'
      ? '<span class="admin-tag">Resolved</span>'
      : r.status === 'dismissed'
        ? '<span class="admin-tag">Dismissed</span>'
        : '<span class="admin-owner-badge is-admin">Open</span>';
    return `<div class="admin-card">
      <div class="admin-card-top">
        <div class="admin-card-who">
          <strong>${icon('flag')} ${esc(reportReasonLabel(r.reason))} ${statusTag}</strong>
          <small>Reporter: ${esc(r.reporter_name || 'Unknown')} (@${esc(r.reporter_username || 'unknown')}) · Target: ${esc(r.target_name || 'Unknown')} (@${esc(r.target_username || 'unknown')}) · ${esc(fmtRelative(r.created_at))}</small>
        </div>
        <div class="admin-card-actions">
          <button type="button" class="btn btn-secondary btn-sm" data-action="admin-report-status" data-id="${id}" data-status="resolved" ${r.status === 'resolved' ? 'disabled' : ''}>${icon('check')} Resolve</button>
          <button type="button" class="btn btn-secondary btn-sm" data-action="admin-report-status" data-id="${id}" data-status="dismissed" ${r.status === 'dismissed' ? 'disabled' : ''}>${icon('x')} Dismiss</button>
          <button type="button" class="btn btn-ghost btn-sm" data-action="admin-report-status" data-id="${id}" data-status="open" ${r.status === 'open' ? 'disabled' : ''}>${icon('rotate-ccw')} Reopen</button>
        </div>
      </div>
      ${r.note ? `<div class="admin-feedback-msg">${esc(r.note)}</div>` : ''}
      <p class="field-help">${icon('info')} <span>Reporter ID: <code>${esc(r.reporter)}</code> · Target ID: <code>${esc(r.target)}</code>. To stop contact, the student can block the account from their friends list. Blocking hides both profiles from each other and cancels the friendship.</span></p>
    </div>`;
  };
  return `<div class="admin-head">
      <div>
        <h3>${icon('flag')} Safety reports</h3>
        <p>${plural(open.length, 'open report')} · ${closed.length} handled. Students send these from the Friends panel: harassment, spam, inappropriate content, fake accounts or other.</p>
      </div>
      ${refreshButton(app)}
    </div>
    <div class="admin-list">
      ${open.map(card).join('')}
      ${closed.map(card).join('')}
      ${ui.reports.length === 0 ? `<div class="empty-soft"><p>No reports yet. Students can report an account from Friends with the flag button.</p></div>` : ''}
    </div>`;
}

// ----------------------------- server -----------------------------

function serverHtml(app: App): string {
  const ui = app.ui.admin;
  const repo = ui.repo;
  const busy = ui.busy === 'server';
  const statusText = !repo
    ? 'No server update information yet.'
    : !repo.configured
      ? 'Server updates from the panel are turned off on this server.'
      : repo.dirty
        ? (repo.message || 'The server folder has local changes. Clean it before updating.')
        : repo.update_available
          ? `Update available: GitHub ${repo.branch || 'main'} has v${repo.latest_version || 'newer'} (${repo.latest_commit || 'new commit'}). You are running v${repo.version || app.version}.`
          : (repo.message ? (repo.message.startsWith('Could not') ? repo.message : `Server v${repo.version || app.version} is up to date. ${repo.message}`) : `Server v${repo.version || app.version} is up to date with GitHub ${repo.branch || 'main'} (${repo.commit || ''}).`);
  const log = repo?.log_tail || '';
  const autoOn = Boolean(repo?.auto_update);
  const autoMinutes = repo?.auto_update_check_seconds ? Math.max(1, Math.round(repo.auto_update_check_seconds / 60)) : 5;
  const lastAutoMs = repo?.last_auto_update_at ? Date.parse(repo.last_auto_update_at) : NaN;
  const lastAuto = Number.isFinite(lastAutoMs) ? ` Last checked ${fmtRelative(lastAutoMs)}.` : '';
  const autoDisabled = busy || (!autoOn && (!repo?.configured || !repo?.can_update));
  return `<div class="admin-head">
      <div>
        <h3>${icon('server')} Server</h3>
        <p>Check for updates, pull a new version from GitHub, or restart the server.</p>
      </div>
      ${refreshButton(app)}
    </div>
    <div class="admin-check ${repo?.update_available ? 'is-warn' : repo && repo.configured && !repo.dirty ? 'is-ok' : 'is-off'}">
      <span class="admin-check-icon">${icon(repo?.update_available ? 'upload' : 'server')}</span>
      <div><strong>Version and GitHub</strong><small>${esc(statusText)}</small></div>
    </div>
    <div class="admin-actions">
      <button type="button" class="btn btn-secondary btn-sm" data-action="admin-server-check" ${busy ? 'disabled' : ''}>${icon(busy ? 'loader-circle' : 'refresh-cw', busy ? 'spin' : '')} Check for updates</button>
      <button type="button" class="btn btn-primary btn-sm" data-action="admin-server-update" ${busy || !repo?.can_update || !repo?.update_available || repo?.dirty ? 'disabled' : ''}>${icon(busy ? 'loader-circle' : 'upload', busy ? 'spin' : '')} Update server</button>
      <button type="button" class="btn btn-secondary btn-sm" data-action="admin-server-restart" ${busy ? 'disabled' : ''}>${icon('rotate-ccw')} Restart server</button>
    </div>
    <div class="admin-check ${autoOn ? 'is-ok' : 'is-off'}">
      <span class="admin-check-icon">${icon('refresh-cw')}</span>
      <div><strong>Update after release</strong><small>${autoOn ? `On. Keystone checks GitHub every ${autoMinutes} minutes and updates by itself when a new release is ready.${esc(lastAuto)}` : 'Off. After a new release is pushed to GitHub, an admin still needs to press Update server (or turn this on).'}</small></div>
      <button type="button" class="btn ${autoOn ? 'btn-secondary' : 'btn-primary'} btn-sm" style="margin-left:auto;flex:0 0 auto" data-action="admin-auto-update-set" data-enabled="${autoOn ? '0' : '1'}" aria-pressed="${autoOn}" ${autoDisabled ? 'disabled' : ''}>${icon(autoOn ? 'check-check' : 'upload')} ${autoOn ? 'Turn off' : 'Turn on'}</button>
    </div>
    <p class="field-help">${icon('info')} <span><strong>Update after release</strong> is opt-in and off by default. When it is on and GitHub has a newer release, the server backs up the database first, pulls the new code, rebuilds the website, web app and server, then restarts by itself. It never updates while another update is running or when the server folder has local changes.</span></p>
    <p class="field-help">${icon('info')} <span><strong>Update server</strong> pulls the newest code from GitHub, backs up the database, rebuilds the website, web app and server, then starts the new version. It takes a minute or two. <strong>Restart server</strong> stops and starts the current build without pulling or rebuilding. This page reloads by itself when the server answers again.</span></p>
    ${log ? `<pre class="ai-config-sample server-admin-log">${esc(log)}</pre>` : ''}`;
}

// ----------------------------- modal -----------------------------

export function renderAdminModal(app: App): string {
  const account = app.ui.account;
  if (!account?.is_admin) return '';
  const ui = app.ui.admin;
  const tab = adminTabAllowed(app, ui.tab) ? ui.tab : 'overview';
  const tabs = TABS.filter((t) => (!t.perm || adminCan(app, t.perm)) && (t.id !== 'overview' || true));
  const owner = Boolean(account.is_owner);
  const roleBadge = owner
    ? `<span class="admin-owner-badge">${icon('shield-check')} Owner</span>`
    : `<span class="admin-owner-badge is-admin">${icon('key-round')} Admin</span>`;
  const content = tab === 'accounts' ? accountsHtml(app) : tab === 'backups' ? backupsHtml(app) : tab === 'ai' ? aiHtml(app) : tab === 'email' ? adminEmailPanel(app) : tab === 'feedback' ? feedbackHtml(app) : tab === 'reports' ? reportsHtml(app) : tab === 'server' ? serverHtml(app) : overviewHtml(app);
  return `<div class="modal-backdrop" data-action="modal-backdrop">
    <div class="modal modal-xl" role="dialog" aria-modal="true" aria-label="Admin panel">
      ${modalHeader(`Admin · @${account.user.username || account.user.name || 'account'}`, 'Admin <em>panel.</em>')}
      <div class="modal-body">
        <div class="admin-layout">
          <nav class="admin-nav" aria-label="Admin sections">
            <div style="display:flex;align-items:center;gap:8px;padding:0 4px 8px">${roleBadge}<small class="admin-backup-meta">${esc(account.user.email || '')}</small></div>
            ${tabs.map((t) => `<button type="button" class="admin-nav-item ${tab === t.id ? 'is-active' : ''}" data-action="admin-tab" data-tab="${t.id}" aria-current="${tab === t.id ? 'page' : 'false'}">${icon(t.icon)} <span>${t.label}</span></button>`).join('')}
          </nav>
          <section class="admin-panel">
            ${banner(app)}
            ${ui.loading && !ui.overview && tab === 'overview' ? `<div class="empty-soft"><p>Checking the server…</p></div>` : content}
          </section>
        </div>
      </div>
    </div>
  </div>`;
}
