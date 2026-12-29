import type { App } from '../app';
import { esc, icon } from '../ui';
import { avatarContent, loadSocialCache, localProfile } from '../profileStore';
import { unreadCount } from '../notifications';

interface MenuItem {
  route: string;
  label: string;
  icon: string;
}

/** Pages that are not already in the mobile bottom bar or the desktop sidebar. */
const PAGES: MenuItem[] = [
  { route: 'study', label: 'Study', icon: 'timer' },
  { route: 'papers', label: 'Practice', icon: 'clipboard-check' },
  { route: 'notes', label: 'Vault', icon: 'notebook-pen' },
  { route: 'tutor', label: 'Tutor', icon: 'sparkles' },
  { route: 'coach', label: 'Study coach', icon: 'compass' },
];

/** Slide-up "More" menu used on phones and small tablets, and the topbar menu on desktop. */
export function renderMoreMenu(app: App): string {
  const account = app.ui.account;
  const current = app.ui.route;
  const local = localProfile(app);
  const incoming = loadSocialCache()?.incoming.length || 0;
  const unread = unreadCount();
  const pic = local.avatar || account?.profile?.avatar || '';
  const activeRoute = (route: string) => current === route
    || (route === 'papers' && current === 'progress')
    || (route === 'study' && current === 'focus');
  const pageRow = (item: MenuItem) => {
    const active = activeRoute(item.route);
    return `<button type="button" class="sheet-item ${active ? 'is-active' : ''}" data-action="go" data-route="${item.route}">
      <span class="sheet-item-icon">${icon(item.icon)}</span>
      <span class="sheet-item-text"><strong>${esc(item.label)}</strong></span>
      ${icon('chevron-right')}
    </button>`;
  };
  return `<div class="modal-backdrop sheet-backdrop" data-action="modal-backdrop">
    <div class="modal more-sheet" role="dialog" aria-modal="true" aria-label="Menu">
      <header class="sheet-head">
        <h2>Menu</h2>
        <button type="button" class="icon-btn" data-action="close-modal" aria-label="Close menu">${icon('x')}</button>
      </header>
      <div class="sheet-body">
        <button type="button" class="sheet-account ${account ? '' : 'sheet-guest'}" data-action="open-sync">
          <span class="sheet-avatar">${account ? avatarContent(account.user.name || account.user.email || 'K', pic) : icon('user-round')}</span>
          <span class="sheet-account-copy">
            <strong>${account ? esc(account.user.name || 'Signed in') : 'On this device'}</strong>
            <small>${account ? esc(account.user.email) : 'Sign in to sync your work'}</small>
          </span>
          ${icon('chevron-right')}
        </button>
        <section class="sheet-group">
          <h3>Go to</h3>
          <div class="sheet-list">${PAGES.map(pageRow).join('')}</div>
        </section>
        <section class="sheet-group">
          <h3>App</h3>
          <div class="sheet-list">
            ${account && local.social_enabled ? `<button type="button" class="sheet-item" data-action="open-friends"><span class="sheet-item-icon">${icon('users')}</span><span class="sheet-item-text"><strong>Friends</strong>${incoming ? `<small>${incoming} new request${incoming === 1 ? '' : 's'}</small>` : ''}</span>${incoming ? `<span class="count-pill">${incoming}</span>` : ''}${icon('chevron-right')}</button>` : ''}
            <button type="button" class="sheet-item" data-action="notifications-open"><span class="sheet-item-icon">${icon('bell')}</span><span class="sheet-item-text"><strong>Notifications</strong></span>${unread ? `<span class="count-pill">${unread > 9 ? '9+' : unread}</span>` : ''}${icon('chevron-right')}</button>
            <button type="button" class="sheet-item" data-action="open-settings"><span class="sheet-item-icon">${icon('settings')}</span><span class="sheet-item-text"><strong>Settings</strong></span>${icon('chevron-right')}</button>
            <button type="button" class="sheet-item" data-action="open-help" data-topic="start"><span class="sheet-item-icon">${icon('circle-help')}</span><span class="sheet-item-text"><strong>Help</strong></span>${icon('chevron-right')}</button>
            <button type="button" class="sheet-item" data-action="open-feedback"><span class="sheet-item-icon">${icon('message-square')}</span><span class="sheet-item-text"><strong>Send feedback</strong></span>${icon('chevron-right')}</button>
            <button type="button" class="sheet-item" data-action="open-palette"><span class="sheet-item-icon">${icon('search')}</span><span class="sheet-item-text"><strong>Search</strong></span><kbd>Ctrl K</kbd></button>
            ${account?.is_admin ? `<button type="button" class="sheet-item" data-action="open-admin"><span class="sheet-item-icon">${icon('shield-check')}</span><span class="sheet-item-text"><strong>Admin panel</strong></span>${icon('chevron-right')}</button>` : ''}
          </div>
        </section>
      </div>
    </div>
  </div>`;
}
