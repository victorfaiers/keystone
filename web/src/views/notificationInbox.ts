import type { App } from '../app';
import { NOTIFY_CATEGORIES, loadNotifyHistory, loadNotifySettings, unreadCount } from '../notifications';
import type { NotifyCategory } from '../notifications';
import { esc, fmtRelative, icon } from '../ui';
import { modalHeader } from './sync';

function categoryIcon(category: NotifyCategory): string {
  return NOTIFY_CATEGORIES.find((c) => c.key === category)?.icon || 'bell';
}

function categoryLabel(category: NotifyCategory): string {
  return NOTIFY_CATEGORIES.find((c) => c.key === category)?.label || 'Update';
}

/** In-app notification inbox: the latest 20 updates, reminders and requests. Works offline. */
export function renderNotificationsModal(app: App): string {
  const items = loadNotifyHistory();
  const settings = loadNotifySettings();
  const unread = unreadCount();
  const list = items.length
    ? items.map((n) => `<button type="button" class="notify-item ${n.read ? '' : 'is-unread'}" data-action="notify-open-item" data-id="${esc(n.id)}" data-route="${esc(n.route || '')}">
        <span class="notify-icon cat-${esc(n.category)}">${icon(categoryIcon(n.category))}</span>
        <span class="notify-copy">
          <strong>${esc(n.title)}</strong>
          <span>${esc(n.body)}</span>
          <small>${esc(categoryLabel(n.category))} · ${esc(fmtRelative(n.at))}</small>
        </span>
        ${n.read ? '' : '<span class="notify-unread-dot" aria-label="Unread"></span>'}
      </button>`).join('')
    : `<div class="friends-empty is-small">
        <span class="friends-empty-icon">${icon('bell')}</span>
        <h3>You are all caught up</h3>
        <p>Update notices, task reminders, study nudges and friend requests arrive here.</p>
      </div>`;
  return `<div class="modal-backdrop" data-action="modal-backdrop">
    <div class="modal notifications-modal" role="dialog" aria-modal="true" aria-label="Notifications">
      ${modalHeader('Notifications', 'Your <em>updates.</em>')}
      <div class="modal-body">
        <div class="notify-toolbar">
          <span class="notify-summary">${unread > 0 ? `${unread} unread` : 'No unread notifications'} · ${settings.enabled ? 'Alerts on' : 'Alerts paused'}</span>
          <div class="head-actions" style="width:auto">
            <button type="button" class="btn btn-ghost btn-sm" data-action="notify-mark-read" ${unread === 0 ? 'disabled' : ''}>${icon('check-check')} Mark all read</button>
            <button type="button" class="btn btn-secondary btn-sm" data-action="open-notify-settings">${icon('settings')} Notification settings</button>
          </div>
        </div>
        <div class="notify-list">${list}</div>
        <div class="modal-actions">
          <button type="button" class="btn btn-ghost" data-action="close-modal">Close</button>
        </div>
      </div>
    </div>
  </div>`;
}
