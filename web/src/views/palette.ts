import type { App } from '../app';
import { activeDecks, activeNotes, subjectIds, subjectInfo } from '../derive';
import type { Route } from '../types';
import { esc, icon, matchesSearch } from '../ui';

interface PaletteItem {
  kind: string;
  id: string;
  title: string;
  sub: string;
  icon: string;
  group: string;
}

function items(app: App): PaletteItem[] {
  const out: PaletteItem[] = [];
  const nav: { route: Route; title: string; sub: string; icon: string }[] = [
    { route: 'home', title: 'Home', sub: 'Today’s focus, plan and subjects', icon: 'house' },
    { route: 'plan', title: 'Plan', sub: 'Calendar, tasks, RAG tracker and AI planning', icon: 'list-checks' },
    { route: 'timer', title: 'Timer', sub: 'Focus timer, music and what to do next', icon: 'timer' },
    { route: 'study', title: 'Study', sub: 'Organisers, flashcards, videos, notes and model answers', icon: 'book-open' },
    { route: 'practice', title: 'Practice', sub: 'Exam questions, AI quiz, essay practice, past papers and reports', icon: 'clipboard-check' },
    { route: 'quiz', title: 'AI quiz', sub: 'Interactive Study Mode: one question at a time with examiner feedback', icon: 'sparkles' },
    { route: 'more', title: 'More', sub: 'Open the menu: all pages, AI tools, progress, social and settings', icon: 'layout-grid' },
    { route: 'tasks', title: 'Tasks', sub: 'Brain dump, homework weeks, lists and study tasks', icon: 'list-checks' },
    { route: 'timetable', title: 'Calendar', sub: 'Lessons, revision blocks, events and booked tasks', icon: 'calendar-days' },
    { route: 'subjects', title: 'Subjects', sub: 'Subject pages, RAG tracker, organisers and flashcards', icon: 'library' },
    { route: 'papers', title: 'Exam practice', sub: 'Practice questions, mark schemes and AI marking', icon: 'clipboard-check' },
    { route: 'progress', title: 'Progress', sub: 'Readiness, target grades, timing, mistakes, mocks and planner', icon: 'chart-column' },
    { route: 'pastpapers', title: 'Past paper tracker', sub: 'Official papers done and unused', icon: 'file-text' },
    { route: 'examweek', title: 'Exam week mode', sub: 'Minimum days, load check and a calm card', icon: 'heart' },
    { route: 'notes', title: 'Notes', sub: 'Markdown notes and Obsidian sync', icon: 'notebook-pen' },
    { route: 'tutor', title: 'AI Tutor', sub: 'Ask a question from your organisers', icon: 'sparkles' },
    { route: 'research', title: 'Deep research', sub: 'Search scientific sources and weigh the evidence', icon: 'telescope' },
    { route: 'coach', title: 'Study coach', sub: 'What to revise next from your real results', icon: 'compass' },
    { route: 'social', title: 'Social', sub: 'Friends, messages, statuses and friend streaks', icon: 'users' },
    { route: 'rag', title: 'RAG tracker', sub: 'All subjects', icon: 'chart-column' },
    { route: 'knowledge', title: 'Knowledge organisers', sub: 'Full-page revision sheets, edit, flashcards and Obsidian notes', icon: 'book-open' },
    { route: 'recall', title: 'Flashcards', sub: 'All decks and cards', icon: 'layers' },
    { route: 'videos', title: 'Revision videos', sub: 'Curated GCSE videos and the built-in MP4 downloader', icon: 'clapperboard' },
    { route: 'answers', title: 'Grade 9 model answers', sub: 'Exam answers with examiner reasoning and exemplar links', icon: 'award' },
  ];
  for (const n of nav) out.push({ kind: 'route', id: n.route, title: n.title, sub: n.sub, icon: n.icon, group: 'Navigate' });
  const actions: { action: string; title: string; sub: string; icon: string }[] = [
    { action: 'start-smart-mix', title: 'Start Smart Mix', sub: 'Study what is due across all subjects', icon: 'zap' },
    { action: 'new-note', title: 'New note', sub: 'Create a Markdown note', icon: 'square-pen' },
    { action: 'new-card', title: 'New flashcard', sub: 'Add a basic or cloze card', icon: 'plus' },
    { action: 'open-task-modal', title: 'New task', sub: 'Add a task, homework or study job', icon: 'list-checks' },
    { action: 'open-ai-cards', title: 'Generate flashcards with AI', sub: 'Turn a topic or notes into cards', icon: 'sparkles' },
    { action: 'open-streak', title: 'Study streak', sub: 'See your streak details and 28-day focus activity', icon: 'flame' },
    { action: 'open-sync', title: 'Sync & account', sub: 'Sync now, offline sync, backup, log in and account', icon: 'user-round' },
    { action: 'open-vault', title: 'Obsidian vault', sub: 'Connect, import or export Markdown', icon: 'folder-sync' },
    { action: 'open-settings', title: 'Settings', sub: 'Profile, AI, timetable, data and updates', icon: 'settings' },
  ];
  for (const a of actions) out.push({ kind: 'action', id: a.action, title: a.title, sub: a.sub, icon: a.icon, group: 'Actions' });
  const profile = app.ws.profile;
  for (const id of subjectIds(profile)) {
    const s = subjectInfo(app.catalog, id);
    out.push({ kind: 'subject', id, title: s.name, sub: 'Open subject page', icon: s.icon, group: 'Subjects' });
  }
  for (const d of activeDecks(app.ws)) {
    const s = subjectInfo(app.catalog, d.subject_id);
    out.push({ kind: 'deck', id: d.id, title: d.title, sub: `Review ${s.name} deck`, icon: 'play', group: 'Decks' });
  }
  for (const n of activeNotes(app.ws).slice(0, 60)) {
    out.push({ kind: 'note', id: n.id, title: n.title, sub: n.folder ? `Note · ${n.folder}` : 'Note', icon: 'file-text', group: 'Notes' });
  }
  return out;
}

export function renderPaletteResultsHtml(app: App): string {
  const query = app.ui.paletteQuery.trim().toLowerCase();
  const all = items(app);
  const filtered = query
    ? all.filter((i) => matchesSearch(`${i.title} ${i.sub} ${i.group}`, query))
    : all.filter((i) => i.kind === 'route' || i.kind === 'action').slice(0, 10);
  if (filtered.length === 0) {
    return `<div class="palette-empty">${icon('search')}<p>No matches for “${esc(app.ui.paletteQuery)}”</p><small>Try a subject, note title or action.</small></div>`;
  }
  const groups = new Map<string, PaletteItem[]>();
  for (const item of filtered) {
    const list = groups.get(item.group) || [];
    if (list.length < (query ? 5 : 7)) list.push(item);
    groups.set(item.group, list);
  }
  let index = 0;
  return Array.from(groups.entries()).map(([group, list]) => `<div class="palette-group">
      <div class="palette-group-label">${esc(group)}</div>
      ${list.map((item) => {
        const idx = index++;
        return `<button type="button" class="palette-item ${idx === 0 ? 'is-first' : ''}" data-action="palette-go" data-kind="${esc(item.kind)}" data-id="${esc(item.id)}">
          <span class="palette-icon">${icon(item.icon)}</span>
          <span class="palette-copy"><strong>${esc(item.title)}</strong><small>${esc(item.sub)}</small></span>
          ${idx === 0 ? '<kbd>↵</kbd>' : icon('corner-down-left')}
        </button>`;
      }).join('')}
    </div>`).join('');
}

export function renderPalette(app: App): string {
  return `<div class="palette-backdrop" data-action="palette-backdrop">
    <div class="palette" role="dialog" aria-modal="true" aria-label="Command palette">
      <div class="palette-input-row">
        ${icon('search')}
        <input id="palette-input" type="text" data-input="palette-query" placeholder="Jump to a page, deck, note or action…" value="${esc(app.ui.paletteQuery)}" autocomplete="off" spellcheck="false" autofocus aria-label="Search commands" />
        <kbd>Esc</kbd>
      </div>
      <div class="palette-results" id="palette-results">${renderPaletteResultsHtml(app)}</div>
      <footer class="palette-foot"><span><kbd>↑</kbd><kbd>↓</kbd> move</span><span><kbd>↵</kbd> open</span><span><kbd>Ctrl</kbd> + <kbd>K</kbd> anywhere</span></footer>
    </div>
  </div>`;
}
