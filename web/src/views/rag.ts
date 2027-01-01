import type { App } from '../app';
import type { RagSubjectSeed, RagSubtopicSeed } from '../data/schema';
import type { RagLevel, RagMark, Subject } from '../types';
import { esc, icon, plural, tint } from '../ui';
import { subjectIds } from '../derive';
import { allRagSubjects, isStarterSheet, TIMETABLE_SUBJECT_IDS } from '../ragSheets';
import { PAPER_QUESTIONS } from '../data/papers';
import { questionAllowedForProfile } from '../paperBank';
import { questionInRagTopic } from '../data/topicAliases';
import { sectionTabs } from './sectionTabs';
import { isColourBlindMode } from '../accessibility';

export const RAG_LEVELS: { key: RagLevel; label: string; short: string; hint: string }[] = [
  { key: 'red', label: 'Red', short: 'R', hint: 'Not confident yet — revise this first' },
  { key: 'amber', label: 'Amber', short: 'A', hint: 'Getting there — needs another pass' },
  { key: 'green', label: 'Green', short: 'G', hint: 'Confident — I could answer this in the exam' },
  { key: 'untested', label: 'Not rated', short: '—', hint: 'Not rated yet' },
];

export function ragSubjects(app: App): RagSubjectSeed[] {
  return allRagSubjects(app.catalog);
}

/** Combined Science students follow the combined curriculum, so Triple-only rows are left out. */
function sheetForProfile(app: App, sheet: RagSubjectSeed): RagSubjectSeed {
  const profile = app.ws.profile;
  if (!profile || profile.science_route !== 'combined') return sheet;
  if (!['biology', 'chemistry', 'physics'].includes(sheet.subjectId)) return sheet;
  return {
    ...sheet,
    papers: sheet.papers.map((paper) => ({
      ...paper,
      topics: paper.topics.map((topic) => ({
        ...topic,
        subtopics: topic.subtopics.filter((sub) => !/triple/i.test(sub.tag || '')),
      })),
    })),
  };
}

/** RAG sheets shown for the student's own subjects (Combined Science uses all three science sheets). */
export function visibleRagSubjects(app: App): RagSubjectSeed[] {
  const profile = app.ws.profile;
  if (!profile) return ragSubjects(app);
  const ids = new Set<string>();
  for (const id of subjectIds(profile)) {
    if (id === 'combined-science') {
      ids.add('chemistry');
      ids.add('biology');
      ids.add('physics');
    } else {
      ids.add(id);
    }
  }
  if (ids.size === 0) return ragSubjects(app);
  return ragSubjects(app).filter((s) => ids.has(s.subjectId)).map((s) => sheetForProfile(app, s));
}

export function activeRagMarks(app: App): RagMark[] {
  return (app.ws.rag_marks || []).filter((m) => !m.deleted);
}

/** Combined Science uses the three separate science sheets. */
export const SCIENCE_SHEET_IDS = ['chemistry', 'biology', 'physics'] as const;

/** RAG sheets that belong to a subject page. Combined Science returns Chemistry, Biology and Physics. */
export function sheetsForSubject(app: App, subjectId: string): RagSubjectSeed[] {
  const all = ragSubjects(app);
  if (subjectId === 'combined-science') {
    return SCIENCE_SHEET_IDS.map((id) => all.find((s) => s.subjectId === id)).filter((s): s is RagSubjectSeed => Boolean(s)).map((s) => sheetForProfile(app, s));
  }
  return all.filter((s) => s.subjectId === subjectId).map((s) => sheetForProfile(app, s));
}

function countPractice(app: App, subjectId: string, topicTitle: string): number {
  const wanted = topicTitle.toLowerCase();
  let n = 0;
  for (const q of PAPER_QUESTIONS) {
    if (q.subjectId === subjectId && questionAllowedForProfile(q, app.ws.profile) && questionInRagTopic(subjectId, wanted, q.topic)) n += 1;
  }
  return n;
}

export function markFor(marks: RagMark[], subjectId: string, subtopicId: string): RagMark | undefined {
  const id = `${subjectId}:${subtopicId}`;
  return marks.find((m) => m.id === id);
}

export function statusOf(marks: RagMark[], subjectId: string, subtopicId: string): RagLevel {
  return markFor(marks, subjectId, subtopicId)?.status || 'untested';
}

export interface RagCounts {
  red: number;
  amber: number;
  green: number;
  untested: number;
  total: number;
  /** Green as a share of the rows the student has actually rated. */
  confidencePct: number;
}

export function emptyCounts(): RagCounts {
  return { red: 0, amber: 0, green: 0, untested: 0, total: 0, confidencePct: 0 };
}

export function countSubject(subject: RagSubjectSeed, marks: RagMark[]): RagCounts {
  const counts = emptyCounts();
  for (const paper of subject.papers) {
    for (const topic of paper.topics) {
      for (const subtopic of topic.subtopics) {
        const status = statusOf(marks, subject.subjectId, subtopic.id);
        counts[status] += 1;
        counts.total += 1;
      }
    }
  }
  const rated = counts.total - counts.untested;
  counts.confidencePct = rated > 0 ? Math.round((counts.green / rated) * 100) : 0;
  return counts;
}

function subjectMeta(app: App, subjectId: string): Subject | null {
  return app.catalog.find((s) => s.id === subjectId) || null;
}

export function ragStackBar(counts: RagCounts): string {
  const total = Math.max(1, counts.total);
  const seg = (n: number, cls: string) => (n > 0 ? `<span class="rag-seg rag-seg-${cls}" style="width:${(n / total) * 100}%"></span>` : '');
  // Colour-blind mode adds R / A / G letters and patterns inside the bar (see accessibility.css).
  return `<span class="rag-stack" role="img" aria-label="RAG bar: ${counts.red} red, ${counts.amber} amber, ${counts.green} green, ${counts.untested} not rated">${seg(counts.red, 'red')}${seg(counts.amber, 'amber')}${seg(counts.green, 'green')}${seg(counts.untested, 'untested')}</span>`;
}

function ragiRing(counts: RagCounts, label: string): string {
  const pct = counts.confidencePct;
  const r = 34;
  const circ = 2 * Math.PI * r;
  return `<div class="rag-dial" role="img" aria-label="${esc(label)}: ${pct}% confident">
    <svg viewBox="0 0 84 84" aria-hidden="true">
      <circle cx="42" cy="42" r="${r}" class="rag-dial-bg" />
      <circle cx="42" cy="42" r="${r}" class="rag-dial-fill" stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${(circ * (1 - pct / 100)).toFixed(1)}" />
    </svg>
    <div class="rag-dial-text"><strong>${pct}%</strong><span>confident</span></div>
  </div>`;
}

function rowHtml(app: App, subject: RagSubjectSeed, paperId: string, topicId: string, sub: RagSubtopicSeed, marks: RagMark[], filter: string): string {
  const status = statusOf(marks, subject.subjectId, sub.id);
  if (filter !== 'all' && filter !== status) return '';
  const note = markFor(marks, subject.subjectId, sub.id)?.note || '';
  const cb = isColourBlindMode();
  const dotLetter = status === 'red' ? 'R' : status === 'amber' ? 'A' : status === 'green' ? 'G' : '';
  const buttons = RAG_LEVELS.filter((l) => l.key !== 'untested')
    .map((level) => `<button type="button" class="rag-btn rag-btn-${level.key} ${status === level.key ? 'is-active' : ''}" data-action="rag-set" data-subject="${esc(subject.subjectId)}" data-paper="${esc(paperId)}" data-topic="${esc(topicId)}" data-subtopic="${esc(sub.id)}" data-status="${level.key}" aria-pressed="${status === level.key}" title="${esc(level.hint)}" aria-label="Mark ${esc(sub.title)} ${esc(level.label)}">${level.short}</button>`)
    .join('');
  const tag = sub.tag ? `<span class="rag-tag rag-tag-${esc(sub.tag.toLowerCase().replace(/[^a-z]+/g, '-'))}">${esc(sub.tag)}</span>` : '';
  return `<li class="rag-row rag-row-${status}" data-rag-row="${esc(subject.subjectId)}:${esc(sub.id)}">
    <span class="rag-dot rag-dot-${status}" aria-hidden="true">${cb ? dotLetter : ''}</span>
    <span class="rag-row-main">
      <span class="rag-row-title">${esc(sub.title)} ${tag}</span>
      ${note ? `<small class="rag-row-note">${esc(note)}</small>` : ''}
    </span>
    <span class="rag-buttons" role="group" aria-label="Confidence for ${esc(sub.title)}">${buttons}</span>
  </li>`;
}

export function renderRag(app: App): string {
  const subjects = visibleRagSubjects(app);
  const marks = activeRagMarks(app);
  const state = app.ui.rag;
  let current = subjects.find((s) => s.subjectId === state.subjectId) || subjects[0];
  if (!current) return `<div class="view"><div class="empty-state">${icon('chart-column')}<h2>No RAG sheets yet</h2><p>RAG sheets will appear here.</p></div></div>`;
  if (current.subjectId !== state.subjectId) state.subjectId = current.subjectId;
  const info = subjectMeta(app, current.subjectId);
  const color = info?.color || '#2743e3';
  const counts = countSubject(current, marks);
  const totalRed = subjects.reduce((sum, s) => sum + countSubject(s, marks).red, 0);
  const totalAmber = subjects.reduce((sum, s) => sum + countSubject(s, marks).amber, 0);
  const rated = counts.total - counts.untested;
  const boardLabel = current.examBoard && current.examBoard !== 'Starter sheet' ? current.examBoard : '';

  const subjectTabs = subjects.map((s) => {
    const c = countSubject(s, marks);
    const active = s.subjectId === current.subjectId;
    const si = subjectMeta(app, s.subjectId);
    return `<button type="button" class="rag-subject ${active ? 'is-active' : ''}" data-action="rag-subject" data-id="${esc(s.subjectId)}" aria-pressed="${active}" style="--subj:${si?.color || '#64748b'};--subj-tint:${tint(si?.color || '#64748b', 0.12)}">
      <span class="rag-subject-icon">${icon(si?.icon || 'book-open')}</span>
      <span class="rag-subject-text"><strong>${esc(s.label)}</strong><small>${c.total - c.untested === 0 ? 'Not started' : c.red > 0 ? `${c.red} red · ${c.amber} amber` : c.amber > 0 ? `${c.amber} amber` : 'All clear'}</small></span>
      <span class="rag-subject-red ${c.red > 0 ? 'has-red' : ''}">${c.red}</span>
    </button>`;
  }).join('');

  const filterChips = [
    `<button type="button" class="chip ${state.filter === 'all' ? 'is-active' : ''}" data-action="rag-filter" data-filter="all" aria-pressed="${state.filter === 'all'}">All <b>${counts.total}</b></button>`,
    ...RAG_LEVELS.map((l) => {
      const n = counts[l.key];
      return `<button type="button" class="chip ${state.filter === l.key ? 'is-active' : ''}" data-action="rag-filter" data-filter="${l.key}" aria-pressed="${state.filter === l.key}">${l.key === 'untested' ? 'Not rated' : l.label} <b>${n}</b></button>`;
    }),
  ].join('');

  const paperBlocks = current.papers.map((paper) => {
    const pCounts = emptyCounts();
    for (const topic of paper.topics) for (const sub of topic.subtopics) pCounts[statusOf(marks, current.subjectId, sub.id)] += 1;
    pCounts.total = paper.topics.reduce((n, t) => n + t.subtopics.length, 0);
    pCounts.confidencePct = pCounts.total - pCounts.untested > 0 ? Math.round((pCounts.green / (pCounts.total - pCounts.untested)) * 100) : 0;
    const topicBlocks = paper.topics.map((topic, topicIndex) => {
      const rows = topic.subtopics.map((sub) => rowHtml(app, current, paper.id, topic.id, sub, marks, state.filter)).join('');
      if (!rows) return '';
      const tCounts = emptyCounts();
      for (const sub of topic.subtopics) tCounts[statusOf(marks, current.subjectId, sub.id)] += 1;
      tCounts.total = topic.subtopics.length;
      const open = state.openTopic === null ? topicIndex === 0 : state.openTopic === topic.id || state.filter !== 'all';
      const practiceCount = countPractice(app, current.subjectId, topic.title);
      return `<section class="rag-topic ${open ? 'is-open' : ''}">
        <button type="button" class="rag-topic-head" data-action="rag-topic" data-id="${esc(topic.id)}" aria-expanded="${open}">
          <span class="rag-topic-titlewrap">
            <span class="rag-chevron">${icon('chevron-right')}</span>
            <span><strong>${esc(topic.title)}</strong><small>${plural(topic.subtopics.length, 'subtopic')}${practiceCount ? ` · ${practiceCount} practice question${practiceCount === 1 ? '' : 's'}` : ''}</small></span>
          </span>
          <span class="rag-topic-meta">
            ${ragStackBar(tCounts)}
            <span class="rag-mini-counts"><b class="c-red">${tCounts.red}</b><b class="c-amber">${tCounts.amber}</b><b class="c-green">${tCounts.green}</b></span>
          </span>
        </button>
        <div class="rag-topic-body">
          <ul class="rag-list">${rows}</ul>
          <div class="rag-topic-actions">
            <button type="button" class="link-btn small" data-action="rag-learn" data-subject="${esc(current.subjectId)}" data-topic="${esc(topic.title)}">${icon('book-open')} Open knowledge organiser</button>
            ${practiceCount ? `<button type="button" class="link-btn small" data-action="rag-practice" data-subject="${esc(current.subjectId)}" data-topic="${esc(topic.title)}">${icon('clipboard-check')} Practise exam questions</button>` : ''}
          </div>
        </div>
      </section>`;
    }).join('');
    if (!topicBlocks.trim()) return '';
    return `<section class="rag-paper">
      <header class="rag-paper-head">
        <div><p class="eyebrow">${esc(boardLabel || 'GCSE')}</p><h2>${esc(paper.title)}</h2></div>
        <div class="rag-paper-meta">${ragStackBar(pCounts)}<span>${pCounts.green}/${pCounts.total - pCounts.untested || 0} green rated</span></div>
      </header>
      ${topicBlocks}
    </section>`;
  }).join('');

  const starters = isStarterSheet(current);

  return `<div class="view rag-view" style="--subj:${color};--subj-tint:${tint(color, 0.1)}">
    <header class="view-head">
      <div>
        <p class="eyebrow">RAG tracker</p>
        <h1 class="view-title">Know what to revise next</h1>
        <p class="view-sub">Rate each subtopic Red, Amber or Green. Red rows come first.</p>
      </div>
      <div class="head-actions">
        <button type="button" class="btn btn-secondary" data-action="go" data-route="papers">${icon('clipboard-check')} Exam practice</button>
        <button type="button" class="btn btn-primary" data-action="rag-smart-pick" data-subject="${esc(current.subjectId)}">${icon('zap')} Revise weakest ${current.shortLabel || current.label}</button>
      </div>
    </header>
    ${sectionTabs(app, 'subjects')}

    <div class="rag-overview">
      ${ragiRing(counts, current.label)}
      <div class="rag-overview-copy">
        <div class="rag-overview-title">
          <h2>${esc(current.label)}</h2>
          <span class="rag-board">${esc(boardLabel || 'GCSE')}</span>
        </div>
        <div class="rag-stat-row">
          <button type="button" class="rag-stat rag-stat-red ${state.filter === 'red' ? 'is-active' : ''}" data-action="rag-filter" data-filter="red" aria-pressed="${state.filter === 'red'}"><strong>${counts.red}</strong><span>Red</span><small>Revise first</small></button>
          <button type="button" class="rag-stat rag-stat-amber ${state.filter === 'amber' ? 'is-active' : ''}" data-action="rag-filter" data-filter="amber" aria-pressed="${state.filter === 'amber'}"><strong>${counts.amber}</strong><span>Amber</span><small>One more pass</small></button>
          <button type="button" class="rag-stat rag-stat-green ${state.filter === 'green' ? 'is-active' : ''}" data-action="rag-filter" data-filter="green" aria-pressed="${state.filter === 'green'}"><strong>${counts.green}</strong><span>Green</span><small>Exam ready</small></button>
          <button type="button" class="rag-stat rag-stat-untested ${state.filter === 'untested' ? 'is-active' : ''}" data-action="rag-filter" data-filter="untested" aria-pressed="${state.filter === 'untested'}"><strong>${counts.untested}</strong><span>Not rated</span><small>Start here</small></button>
        </div>
        <div class="rag-overview-foot"><span>${rated} of ${counts.total} rated</span><span>${totalRed} red and ${totalAmber} amber across all subjects</span></div>
      </div>
    </div>

    <div class="rag-subjects" role="tablist" aria-label="RAG subject">${subjectTabs}</div>

    ${starters ? `<div class="notice notice-info">${icon('info')}<div><strong>Starter sheet for ${esc(current.label)}.</strong><span>Uses the Keystone curriculum topics for this subject. Rate each row to build your revision queue.</span></div></div>` : ''}

    <div class="rag-toolbar">
      <div class="rag-filters" role="group" aria-label="Filter by confidence">${filterChips}</div>
      <div class="rag-hint">${icon('lightbulb')} <span>Tap the active letter again to clear a rating. Press <kbd>R</kbd>, <kbd>A</kbd> or <kbd>G</kbd> after tapping a row to rate it fast.</span></div>
    </div>

    <div class="rag-papers">${paperBlocks || `<div class="empty-state compact">${icon('filter')}<h3>No rows match this filter</h3><p>Choose another colour or “All” to see every subtopic.</p><button type="button" class="btn btn-secondary btn-sm" data-action="rag-filter" data-filter="all">Show all subtopics</button></div>`}</div>
  </div>`;
}

/** Find a RAG subject by curriculum id. */
export function findSubjectSeed(app: App, subjectId: string): RagSubjectSeed | undefined {
  return ragSubjects(app).find((s) => s.subjectId === subjectId);
}
