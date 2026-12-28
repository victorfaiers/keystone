import type { App } from '../app';
import { taskBuckets } from '../derive';
import { esc, icon, todayKey } from '../ui';

interface MenuItem {
  route: string;
  label: string;
  text: string;
  icon: string;
  group: string;
}

const ITEMS: MenuItem[] = [
  { route: 'home', label: 'Home', text: 'Today’s focus and plan', icon: 'house', group: 'Plan' },
  { route: 'tasks', label: 'Tasks', text: 'Brain dump, homework weeks, lists and study tasks', icon: 'list-checks', group: 'Plan' },
  { route: 'timetable', label: 'Calendar', text: 'School lessons and revision blocks', icon: 'calendar-days', group: 'Plan' },
  { route: 'study', label: 'Study', text: 'Focus timer with your next tasks and subjects', icon: 'timer', group: 'Plan' },
  { route: 'subjects', label: 'Subjects', text: 'Subject pages, RAG tracker, organisers and flashcards', icon: 'library', group: 'Learn' },
  { route: 'papers', label: 'Practice', text: 'Exam practice and your progress', icon: 'clipboard-check', group: 'Learn' },
  { route: 'notes', label: 'Vault', text: 'Markdown notes and Obsidian sync', icon: 'notebook-pen', group: 'Learn' },
  { route: 'tutor', label: 'Tutor', text: 'Ask about your subjects', icon: 'sparkles', group: 'Learn' },
];

/** Slide-up "More" menu used on phones and small tablets. */
export function renderMoreMenu(app: App): string {
  const groups = Array.from(new Set(ITEMS.map((i) => i.group)));
  const account = app.ui.account;
  const current = app.ui.route;
  const taskBadge = taskBuckets(app.ws, todayKey()).todayCount;
  const activeRoute = (route: string) => current === route
    || (route === 'subjects' && ['subject', 'rag', 'knowledge', 'recall'].includes(current))
    || (route === 'papers' && current === 'progress')
    || (route === 'study' && current === 'focus');
  return `<div class="modal-backdrop sheet-backdrop" data-action="modal-backdrop">
    <div class="modal more-sheet" role="dialog" aria-modal="true" aria-label="All sections">
      <header class="sheet-head">
        <div><p class="eyebrow">Menu</p><h2>Go to</h2></div>
        <button type="button" class="icon-btn" data-action="close-modal" aria-label="Close menu">${icon('x')}</button>
      </header>
      <div class="sheet-body">
        ${account ? `<div class="sheet-account">
          <span class="sheet-avatar">${esc((account.user.name || account.user.email || 'K').slice(0, 1).toUpperCase())}</span>
          <div><strong>${esc(account.user.name || 'Signed in')}</strong><small>${esc(account.user.email)}</small></div>
          <button type="button" class="btn btn-ghost btn-sm" data-action="account-signout">${icon('log-out')} Sign out</button>
        </div>` : `<div class="sheet-account sheet-guest">
          <span class="sheet-avatar">${icon('user-round')}</span>
          <div><strong>On this device</strong><small>Sign in or sync with a code to use your work on other devices.</small></div>
        </div>`}
        ${groups.map((g) => `<section class="sheet-group">
          <h3>${esc(g)}</h3>
          <div class="sheet-list">
            ${ITEMS.filter((i) => i.group === g).map((i) => `<button type="button" class="sheet-item ${activeRoute(i.route) ? 'is-active' : ''}" data-action="go" data-route="${i.route}">
              <span class="sheet-item-icon">${icon(i.icon)}</span>
              <span class="sheet-item-text"><strong>${esc(i.label)}</strong><small>${esc(i.text)}</small></span>
              ${i.route === 'tasks' && taskBadge > 0 ? `<span class="nav-badge">${taskBadge}</span>` : icon('chevron-right')}
            </button>`).join('')}
          </div>
        </section>`).join('')}
        <section class="sheet-group">
          <h3>App</h3>
          <div class="sheet-list">
            <button type="button" class="sheet-item" data-action="open-sync"><span class="sheet-item-icon">${icon('user-round')}</span><span class="sheet-item-text"><strong>Account</strong><small>${app.ui.account ? `Signed in as ${esc(app.ui.account.user.email)}` : 'Sign in, create an account or restore a backup'}</small></span>${icon('chevron-right')}</button>
            <button type="button" class="sheet-item" data-action="open-settings"><span class="sheet-item-icon">${icon('settings')}</span><span class="sheet-item-text"><strong>Settings</strong><small>Theme, exam boards, AI and data</small></span>${icon('chevron-right')}</button>
            <button type="button" class="sheet-item" data-action="open-help" data-topic="start"><span class="sheet-item-icon">${icon('circle-help')}</span><span class="sheet-item-text"><strong>Help</strong><small>How Keystone works</small></span>${icon('chevron-right')}</button>
            <button type="button" class="sheet-item" data-action="open-feedback"><span class="sheet-item-icon">${icon('message-square')}</span><span class="sheet-item-text"><strong>Send feedback</strong><small>Report a problem or share an idea</small></span>${icon('chevron-right')}</button>
            ${app.ui.account?.is_admin ? `<button type="button" class="sheet-item" data-action="open-admin"><span class="sheet-item-icon">${icon('shield-check')}</span><span class="sheet-item-text"><strong>Admin panel</strong><small>Backups, accounts, AI, feedback and server</small></span>${icon('chevron-right')}</button>` : ''}
            <button type="button" class="sheet-item" data-action="open-palette"><span class="sheet-item-icon">${icon('search')}</span><span class="sheet-item-text"><strong>Search</strong><small>Jump to a page or subject</small></span><kbd>Ctrl K</kbd></button>
          </div>
        </section>
      </div>
    </div>
  </div>`;
}
