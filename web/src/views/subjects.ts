import type { App } from '../app';
import { subjectIds, subjectInfo, subjectStats, tierFor } from '../derive';
import { subjectRagCounts } from '../taskLinks';
import type { Subject } from '../types';
import { taskViewsFor } from '../taskSystem';
import { esc, icon, matchesSearch, plural, tint } from '../ui';
import { OPTION_CATEGORIES } from './onboarding';
import { notesForSubject } from './notes';
import { isCourseworkSubject } from '../coursework';
import { sectionTabs } from './sectionTabs';

function subjectCard(app: App, id: string, openTasks: number): string {
  const s = subjectInfo(app.catalog, id);
  const st = subjectStats(app.ws, id);
  const rag = subjectRagCounts(app, id);
  const tier = tierFor(app.ws.profile, id);
  const notes = notesForSubject(app, id).length;
  const cnat = s.qualification === 'Cambridge National';
  const combined = app.ws.profile?.science_route === 'combined' && ['biology', 'chemistry', 'physics'].includes(id);
  return `<article class="subject-detail-card subject-card-clean" style="--subj:${s.color};--subj-tint:${tint(s.color, 0.11)}">
    <div class="sdc-head">
      <span class="sdc-icon">${icon(s.icon)}</span>
      <div class="sdc-title">
        <h2>${esc(s.name)}</h2>
        <p>${cnat ? 'Cambridge National' : 'GCSE'}${tier ? ` · ${tier}` : ''}${combined ? ' · Combined Science' : ''}</p>
      </div>
    </div>
    <div class="sdc-stats">
      <span><b>${st.due}</b> due</span>
      <span><b>${st.total}</b> cards</span>
      <span><b class="${rag.red ? 'c-red' : ''}">${rag.red}</b> red</span>
      <span><b>${notes}</b> note${notes === 1 ? '' : 's'}</span>
      <span><b>${openTasks}</b> task${openTasks === 1 ? '' : 's'}</span>
    </div>
    <div class="sdc-actions">
      <button type="button" class="btn btn-primary btn-sm" data-action="open-subject-page" data-id="${esc(s.id)}">${icon('arrow-right')} Open subject</button>
      ${isCourseworkSubject(id) ? '' : `<button type="button" class="btn btn-secondary btn-sm" data-action="study-start-subject" data-id="${esc(s.id)}">${icon('timer')} Study</button>`}
    </div>
  </article>`;
}

function exploreCard(app: App, s: Subject, selectedIds: string[], optionCount: number): string {
  const added = selectedIds.includes(s.id);
  const isOption = !s.is_core;
  const full = optionCount >= 6;
  return `<article class="explore-card ${added ? 'is-added' : ''}" style="--subj:${s.color};--subj-tint:${tint(s.color, 0.11)}">
    <div class="explore-head">
      <span class="explore-icon">${icon(s.icon)}</span>
      <span class="badge badge-soft">${s.qualification === 'Cambridge National' ? 'Cambridge National' : 'GCSE'}${s.is_core ? ' · Core' : ''}</span>
    </div>
    <h3>${esc(s.name)}</h3>
    <p class="explore-spec">${esc(s.is_core ? 'Core subject' : s.category)}</p>
    <div class="explore-foot">
      <button type="button" class="btn btn-ghost btn-xs" data-action="open-subject-modal" data-id="${esc(s.id)}">Details</button>
      ${!isOption
        ? '<span class="added-label">Included in your core</span>'
        : added
          ? `<span class="added-label">${icon('check')} In your subjects</span>`
          : `<button type="button" class="btn btn-secondary btn-xs" data-action="add-option" data-id="${esc(s.id)}" ${full ? 'disabled title="Maximum of 6 options chosen"' : ''}>${icon('plus')} Add option</button>`}
    </div>
  </article>`;
}

export function renderSubjects(app: App): string {
  const profile = app.ws.profile!;
  const ids = subjectIds(profile);
  const query = app.ui.subjectSearch.trim().toLowerCase();
  const category = app.ui.subjectCategory;
  const filtered = app.catalog.filter((s) => {
    if (category !== 'all') {
      if (category === 'core' ? !s.is_core : s.category !== category) return false;
    }
    if (query && !matchesSearch(`${s.name} ${s.short_name} ${s.spec} ${s.category} ${s.qualification} ${s.id.replace(/-/g, ' ')}`, query)) return false;
    return true;
  });
  const cats: { id: string; label: string }[] = [{ id: 'all', label: 'All' }, { id: 'core', label: 'Core' }, ...OPTION_CATEGORIES.map((c) => ({ id: c, label: c }))];
  const exploreOpen = Boolean(query) || category !== 'all';
  const openTaskCounts = new Map<string, number>();
  for (const t of taskViewsFor(app.ws)) {
    if (!t.done && t.subject_id) openTaskCounts.set(t.subject_id, (openTaskCounts.get(t.subject_id) || 0) + 1);
  }

  return `<div class="view subjects-view">
    <header class="view-head">
      <div>
        <p class="eyebrow">Subjects</p>
        <h1 class="view-title">Subjects</h1>
        <p class="view-sub">${plural(ids.length, 'subject')} · ${profile.science_route === 'triple' ? 'Triple Science' : 'Combined Science (Biology, Chemistry and Physics are shown separately)'} · Maths ${profile.maths_tier === 'higher' ? 'Higher' : 'Foundation'}</p>
      </div>
    </header>

    ${sectionTabs(app, 'subjects')}

    <div class="subject-detail-grid">
      ${ids.map((id) => subjectCard(app, id, openTaskCounts.get(id) || 0)).join('')}
    </div>

    <details class="curriculum-details" ${exploreOpen ? 'open' : ''}>
      <summary>${icon('library')} <span>Explore curriculum</span><small>${app.catalog.length} subjects</small>${icon('chevron-down')}</summary>
      <div class="explore-toolbar">
        <div class="search-field">
          ${icon('search')}
          <input id="subject-search" type="search" data-input="subject-search" placeholder="Search subjects, boards or topics…" value="${esc(app.ui.subjectSearch)}" aria-label="Search curriculum" />
        </div>
        <div class="chip-scroller">
          ${cats.map((c) => `<button type="button" class="filter-chip ${category === c.id ? 'is-active' : ''}" data-action="subject-category" data-value="${esc(c.id)}">${esc(c.label.replace(' & Social Sciences', '').replace(' & Performing Arts', '').replace(', Technology', ''))}</button>`).join('')}
        </div>
      </div>
      ${filtered.length === 0
        ? `<div class="empty-state compact">${icon('search')}<h3>No subjects match that search</h3><p>Try a different word or category.</p></div>`
        : `<div class="explore-grid">${filtered.map((s) => exploreCard(app, s, ids, profile.options.length)).join('')}</div>`}
    </details>
    <div class="subjects-foot">
      <button type="button" class="subjects-edit-link" data-action="edit-subjects">${icon('sliders-horizontal')} Edit subjects &amp; tiers</button>
    </div>
  </div>`;
}
