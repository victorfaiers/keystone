import type { App } from '../app';
import { icon } from '../ui';

/** Tabs that group related pages under one top-level section. */
export function sectionTabs(app: App, section: 'subjects' | 'practice'): string {
  const tabs = section === 'subjects'
    ? [
        { route: 'subjects', label: 'Subjects', icon: 'library', active: app.ui.route === 'subjects' },
        { route: 'rag', label: 'RAG tracker', icon: 'chart-column', active: app.ui.route === 'rag' },
        { route: 'knowledge', label: 'Organisers', icon: 'book-open', active: app.ui.route === 'knowledge' },
        { route: 'recall', label: 'Flashcards', icon: 'layers', active: app.ui.route === 'recall' },
      ]
    : [
        { route: 'papers', label: 'Exam practice', icon: 'clipboard-check', active: app.ui.route === 'papers' },
        { route: 'progress', label: 'Progress', icon: 'chart-column', active: app.ui.route === 'progress' },
      ];
  return `<nav class="section-tabs" aria-label="${section === 'subjects' ? 'Subjects section' : 'Practice section'}">
    ${tabs.map((t) => `<button type="button" class="section-tab ${t.active ? 'is-active' : ''}" data-action="go" data-route="${t.route}" ${t.active ? 'aria-current="page"' : ''}>${icon(t.icon)}<span>${t.label}</span></button>`).join('')}
  </nav>`;
}
