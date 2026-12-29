import type { App } from '../app';
import { icon } from '../ui';

/** Tabs that group related pages under one top-level section. */
export function sectionTabs(app: App, section: 'subjects' | 'practice' | 'videos' | 'answers'): string {
  const learnTabs = [
    { route: 'subjects', label: 'Subjects', icon: 'library', active: app.ui.route === 'subjects' },
    { route: 'rag', label: 'RAG tracker', icon: 'chart-column', active: app.ui.route === 'rag' },
    { route: 'knowledge', label: 'Organisers', icon: 'book-open', active: app.ui.route === 'knowledge' },
    { route: 'recall', label: 'Flashcards', icon: 'layers', active: app.ui.route === 'recall' },
    { route: 'videos', label: 'Videos', icon: 'clapperboard', active: app.ui.route === 'videos' },
    { route: 'answers', label: 'Grade 9 answers', icon: 'award', active: app.ui.route === 'answers' },
  ];
  const tabs = section === 'practice'
    ? [
        { route: 'papers', label: 'Exam practice', icon: 'clipboard-check', active: app.ui.route === 'papers' },
        { route: 'progress', label: 'Progress', icon: 'chart-column', active: app.ui.route === 'progress' },
      ]
    : learnTabs;
  const label = section === 'practice' ? 'Practice section' : 'Learn section';
  return `<nav class="section-tabs" aria-label="${label}">
    ${tabs.map((t) => `<button type="button" class="section-tab ${t.active ? 'is-active' : ''}" data-action="go" data-route="${t.route}" ${t.active ? 'aria-current="page"' : ''}>${icon(t.icon)}<span>${t.label}</span></button>`).join('')}
  </nav>`;
}
