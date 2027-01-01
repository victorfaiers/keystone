// The side menu that opens from More (sidebar, bottom bar, Android nav) and from the
// desktop menu button in the top bar. Every page lives in one expandable list.
import type { App } from '../app';
import { esc, icon } from '../ui';
import '../styles/side-menu.css';

interface MenuLink {
  route?: string;
  action?: string;
  tab?: string;
  label: string;
  sub?: string;
  icon?: string;
  badge?: string;
}

function itemHtml(link: MenuLink, active: boolean): string {
  const attrs = link.route
    ? `data-action="go" data-route="${esc(link.route)}"`
    : `data-action="${esc(link.action || 'go')}"${link.tab ? ` data-tab="${esc(link.tab)}"` : ''}`;
  return `<button type="button" class="side-menu-item ${active ? 'is-active' : ''}" ${attrs}${active ? ' aria-current="page"' : ''}>
    <span class="side-menu-icon">${icon(link.icon || 'circle')}</span>
    <span class="side-menu-copy"><strong>${esc(link.label)}</strong>${link.sub ? `<small>${esc(link.sub)}</small>` : ''}</span>
    ${link.badge ? `<span class="count-pill">${esc(link.badge)}</span>` : ''}${icon('chevron-right')}
  </button>`;
}

/** One section: a main page button (optional) plus an expandable list of sub-pages. */
function sectionHtml(app: App, key: string, title: string, iconName: string, main: MenuLink | null, links: MenuLink[], activeRoute: (r: string) => boolean): string {
  const open = Boolean(app.ui.menuOpen[key]);
  const headingId = `side-menu-sub-${key}`;
  const mainHtml = main
    ? `<button type="button" class="side-menu-item side-menu-main ${main.route && activeRoute(main.route) ? 'is-active' : ''}" ${main.route ? `data-action="go" data-route="${esc(main.route)}"` : `data-action="${esc(main.action || 'go')}"`}>
        <span class="side-menu-icon">${icon(iconName)}</span>
        <span class="side-menu-copy"><strong>${esc(title)}</strong>${main.sub ? `<small>${esc(main.sub)}</small>` : ''}</span>
      </button>`
    : `<span class="side-menu-section-title"><span class="side-menu-icon">${icon(iconName)}</span><span class="side-menu-copy"><strong>${esc(title)}</strong></span></span>`;
  return `<section class="side-menu-section ${open ? 'is-open' : ''}">
    <div class="side-menu-row">
      ${mainHtml}
      <button type="button" class="side-menu-toggle" data-action="side-menu-toggle" data-group="${esc(key)}" aria-expanded="${open}" aria-controls="${headingId}" aria-label="${open ? 'Hide' : 'Show'} ${esc(title)} pages" title="${open ? 'Hide' : 'Show'} ${esc(title)} pages">${icon('chevron-down')}</button>
    </div>
    <div class="side-menu-sub" id="${headingId}" ${open ? '' : 'hidden'}>
      ${links.map((l) => itemHtml(l, Boolean(l.route && activeRoute(l.route)) || (l.action === 'open-progress-tab' && app.ui.route === 'progress' && app.ui.progress.tab === (l.tab || '')))).join('')}
    </div>
  </section>`;
}

/** Right-hand slide-over menu with every page in expandable groups. */
export function renderSideMenu(app: App): string {
  if (!app.ui.sideMenu) return '';
  const account = app.ui.account;
  const current = app.ui.route;
  const activeRoute = (route: string) => current === route
    || (route === 'plan' && ['timetable', 'tasks', 'rag', 'examweek'].includes(current))
    || (route === 'study' && ['subject', 'subjects', 'knowledge', 'recall', 'videos', 'answers', 'notes'].includes(current))
    || (route === 'practice' && ['papers', 'progress', 'pastpapers', 'quiz'].includes(current))
    || (route === 'progress' && ['progress', 'pastpapers', 'examweek'].includes(current))
    || (route === 'social' && current === 'social');

  const home = `<div class="side-menu-plain">${itemHtml({ route: 'home', label: 'Home', icon: 'house', sub: "Today's focus, plan and subjects" }, current === 'home')}</div>`;

  const plan = sectionHtml(app, 'plan', 'Plan', 'list-checks',
    { route: 'plan', label: 'Plan', sub: 'Calendar, tasks, RAG and AI planning' },
    [
      { route: 'timetable', label: 'Calendar', sub: 'Your week, lessons and revision blocks', icon: 'calendar-days' },
      { route: 'tasks', label: 'Tasks & homework', sub: 'Brain dump, homework weeks and study tasks', icon: 'list-checks' },
      { route: 'rag', label: 'RAG tracker', sub: 'Red, amber and green for every subtopic', icon: 'chart-column' },
      { action: 'open-progress-tab', tab: 'planner', label: 'Exam planner', sub: 'A countdown for each exam', icon: 'calendar-clock' },
      { action: 'open-progress-tab', tab: 'targets', label: 'Target grades', sub: 'Set a goal and see the evidence gap', icon: 'target' },
      { route: 'examweek', label: 'Exam week mode', sub: 'Minimum days, load check and a calm card', icon: 'heart' },
    ], activeRoute);

  const timer = `<div class="side-menu-plain">${itemHtml({ route: 'timer', label: 'Timer', icon: 'timer', sub: 'Focus timer, music and what to do next' }, current === 'timer' || current === 'focus')}</div>`;

  const study = sectionHtml(app, 'study', 'Study', 'book-open',
    { route: 'study', label: 'Study', sub: 'Learn, remember and write' },
    [
      { route: 'subjects', label: 'Subjects', sub: 'Every subject on your desk', icon: 'library' },
      { route: 'knowledge', label: 'Knowledge organisers', sub: 'Read, print, Cover & Check and AI explain', icon: 'book-open' },
      { route: 'recall', label: 'Flashcards', sub: 'Spaced repetition and Smart Mix', icon: 'layers' },
      { route: 'videos', label: 'Videos', sub: 'Curated GCSE videos and the offline downloader', icon: 'clapperboard' },
      { route: 'notes', label: 'Notes', sub: 'Markdown notes, backlinks and Obsidian vault sync', icon: 'notebook-pen' },
      { route: 'answers', label: 'Grade 9 model answers', sub: 'Top-band answers with examiner reasoning', icon: 'award' },
    ], activeRoute);

  const practice = sectionHtml(app, 'practice', 'Practice', 'clipboard-check',
    { route: 'practice', label: 'Practice', sub: 'Exam questions, AI quiz and past papers' },
    [
      { route: 'papers', label: 'Exam questions', sub: 'Practice by subject with AI marking', icon: 'clipboard-check' },
      { route: 'quiz', label: 'AI quiz', sub: 'Interactive study mode, one question at a time', icon: 'sparkles' },
      { action: 'open-essay-practice', label: 'Essay practice', sub: 'Write an answer with the Grade 9 coach', icon: 'feather' },
      { route: 'pastpapers', label: 'Past paper tracker', sub: 'Tick off official papers you have done', icon: 'file-text' },
      { action: 'open-progress-tab', tab: 'mistakes', label: 'Mistake bank', sub: 'Open mistakes with spaced retests', icon: 'rotate-ccw' },
    ], activeRoute);

  const ai = sectionHtml(app, 'ai', 'AI tools', 'sparkles', null, [
    { route: 'tutor', label: 'AI Tutor', sub: 'Ask a question, grounded in your organisers and notes', icon: 'sparkles' },
    { route: 'research', label: 'Deep research', sub: 'Search evidence and get references', icon: 'telescope' },
    { route: 'coach', label: 'Study coach', sub: 'A plan built from your real results', icon: 'compass' },
    { action: 'open-ai-cards', label: 'Generate flashcards', sub: 'Turn a topic or your notes into cards', icon: 'layers' },
  ], activeRoute);

  const progress = sectionHtml(app, 'progress', 'Progress & wellbeing', 'chart-column',
    { route: 'progress', label: 'Progress & wellbeing', sub: 'Readiness, targets and exam calm' },
    [
      { route: 'progress', label: 'Progress & readiness', sub: 'Readiness by subject from your marks', icon: 'chart-column' },
      { action: 'open-progress-tab', tab: 'targets', label: 'Target grades', sub: 'Set a goal per subject and see the gap', icon: 'target' },
      { action: 'open-progress-tab', tab: 'timing', label: 'Question timing report', sub: 'Spot questions that took far too long', icon: 'timer' },
      { action: 'open-progress-tab', tab: 'mistakes', label: 'Mistake bank', sub: 'Open mistakes with spaced retests', icon: 'rotate-ccw' },
      { action: 'open-progress-tab', tab: 'mocks', label: 'Mock analysis', sub: 'Record mock papers and see the trend', icon: 'clipboard-check' },
      { route: 'pastpapers', label: 'Past paper tracker', sub: 'Mark papers done and find the unused ones', icon: 'file-text' },
      { route: 'examweek', label: 'Exam week mode', sub: 'Minimum days, load check and a calm card', icon: 'heart' },
    ], activeRoute);

  const social = sectionHtml(app, 'social', 'Social', 'users',
    { route: 'social', label: 'Social', sub: 'Friends, messages, status and streaks' },
    [
      { action: 'side-social-tab', tab: 'friends', label: 'Friends', sub: 'Requests and friends, with friend streaks', icon: 'users' },
      { action: 'side-social-tab', tab: 'messages', label: 'Messages', sub: 'Chat with your friends', icon: 'message-square' },
      { action: 'side-social-tab', tab: 'status', label: 'Status', sub: 'Share what you are studying', icon: 'activity' },
      { action: 'side-social-tab', tab: 'streaks', label: 'Streaks', sub: 'Your study streak and friend streaks', icon: 'flame' },
      { action: 'notifications-open', label: 'Notifications', sub: 'Updates, reminders and friend requests', icon: 'bell' },
    ], activeRoute);

  const appLinks: MenuLink[] = [
    { action: 'open-settings', label: 'Settings', sub: 'Profile, personalisation, AI, timetable and data', icon: 'settings' },
    { action: 'tour-start', label: 'Replay tour', sub: 'Take the guided tour again', icon: 'circle-play' },
    { action: 'whats-new-open', label: "What's new", sub: 'New features from recent updates', icon: 'sparkles' },
    { action: 'open-help', label: 'Help', sub: 'Guides for every feature', icon: 'circle-help' },
    { action: 'open-feedback', label: 'Send feedback', sub: 'Tell us what to fix or add', icon: 'message-square' },
    ...(account?.is_admin ? [{ action: 'open-admin', label: 'Admin panel', sub: 'Accounts, AI, backups and server updates', icon: 'shield-check' }] : []),
  ];
  const appSection = sectionHtml(app, 'app', 'App', 'settings', null, appLinks, activeRoute);

  return `<div class="side-menu-backdrop" data-action="side-menu-backdrop">
    <aside class="side-menu" role="dialog" aria-modal="true" aria-label="Menu">
      <header class="side-menu-head">
        <div><p class="eyebrow">All pages</p><h2>Menu</h2></div>
        <button type="button" class="icon-btn" data-action="side-menu-close" aria-label="Close menu" title="Close menu">${icon('x')}</button>
      </header>
      <div class="side-menu-body">
        ${home}
        ${plan}
        ${timer}
        ${study}
        ${practice}
        ${ai}
        ${progress}
        ${social}
        ${appSection}
      </div>
    </aside>
  </div>`;
}

/** The old sheet name, kept so existing imports keep working. */
export const renderMoreMenu = renderSideMenu;
