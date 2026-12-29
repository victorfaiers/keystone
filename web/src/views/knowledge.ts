import type { App } from '../app';
import { subjectIds } from '../derive';
import { effectiveEntry, effectiveKnowledge, getKoEdit, sheetSections, sheetTerms } from '../koTools';
import { STUDY_TECHNIQUES } from '../data/school';
import { RESOURCE_PROVIDER, resourcesForSubjects } from '../data/resources';
import type { KnowledgeEntry } from '../data/schema';
import { defaultBoardFor } from '../examSchemes';
import { esc, icon, plural, tint } from '../ui';
import { koMeta, koSheetSummary, renderKoSheet } from './koSheet';
import { visibleRagSubjects } from './rag';
import { sectionTabs } from './sectionTabs';

interface KoSubjectMeta {
  id: string;
  label: string;
  icon: string;
  color: string;
}

// Stable order for the core and timetable subjects; option subjects follow in
// the order they first appear in KNOWLEDGE.
const CORE_ORDER = [
  'chemistry', 'biology', 'physics', 'mathematics', 'english-language', 'english-literature',
  'history', 'spanish', 'cambridge-national-it', 'art-graphic-communication', 'religious-studies',
];

/** Subjects shown in the organiser library: timetable subjects plus the student's own option subjects. */
function koSubjects(app: App): KoSubjectMeta[] {
  const order = new Map<string, number>();
  effectiveKnowledge().forEach((entry, index) => {
    if (!order.has(entry.subjectId)) order.set(entry.subjectId, index + CORE_ORDER.length);
  });
  CORE_ORDER.forEach((id, index) => order.set(id, index));
  return visibleRagSubjects(app)
    .map((sheet) => {
      const info = app.catalog.find((s) => s.id === sheet.subjectId);
      return {
        id: sheet.subjectId,
        label: sheet.label,
        icon: info?.icon || 'book-open',
        color: info?.color || '#2743e3',
      };
    })
    .sort((a, b) => (order.get(a.id) ?? 9999) - (order.get(b.id) ?? 9999));
}

const STOP_WORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'by', 'for', 'from', 'in', 'into', 'is', 'it', 'its',
  'of', 'on', 'or', 'that', 'the', 'their', 'this', 'to', 'with',
]);

function topicWords(text: string): string[] {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').split(' ').filter((w) => w.length > 1 && !STOP_WORDS.has(w));
}

/** Search terms with filler words removed, so a long topic title does not match every organiser. */
function queryTerms(query: string): string[] {
  const all = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (all.length === 0) return [];
  const meaningful = topicWords(query);
  return meaningful.length > 0 ? meaningful : all;
}

/** Best knowledge organiser for a RAG topic, so "Open knowledge organiser" lands on the right card. */
export function findKnowledgeForTopic(subjectId: string, topic: string): KnowledgeEntry | null {
  const candidates = effectiveKnowledge().filter((e) => subjectId === 'all' || e.subjectId === subjectId);
  const norm = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const wanted = norm(topic);
  if (!wanted) return null;
  const exact = candidates.find((e) => norm(e.topic) === wanted || norm(e.title) === wanted);
  if (exact) return exact;
  const targetWords = topicWords(topic);
  if (targetWords.length === 0) return null;
  let best: { entry: KnowledgeEntry; score: number } | null = null;
  for (const entry of candidates) {
    const titleWords = new Set(topicWords(`${entry.title} ${entry.topic} ${entry.subtopic || ''}`));
    const keywordWords = new Set(topicWords((entry.keywords || []).join(' ')));
    let points = 0;
    for (const w of targetWords) {
      if (titleWords.has(w)) points += 3;
      else if (keywordWords.has(w)) points += 1;
    }
    const score = points / (targetWords.length * 3);
    if (score > (best?.score ?? 0)) best = { entry, score };
  }
  return best && best.score >= 0.34 ? best.entry : null;
}

function haystack(entry: KnowledgeEntry): string {
  const sheet = entry.sheet || {};
  const sheetText = [
    sheet.overview || '',
    sheet.bigQuestion || '',
    (sheet.sections || []).flatMap((s) => [s.heading, ...s.bullets]).join(' '),
    (sheet.terms || []).flatMap((t) => [t.term, t.meaning]).join(' '),
    (sheet.phrases || []).join(' '),
    (sheet.mistakes || []).join(' '),
    getKoEdit(entry.id)?.notes || '',
  ].join(' ');
  return [entry.title, entry.topic, entry.subtopic || '', entry.examTip || '', (entry.keywords || []).join(' '), entry.keyPoints.join(' '), (entry.formulas || []).join(' '), sheetText].join(' ').toLowerCase();
}

function matchesAll(entry: KnowledgeEntry, terms: string[]): boolean {
  const hay = haystack(entry);
  return terms.every((t) => hay.includes(t));
}

function matchesAny(entry: KnowledgeEntry, terms: string[]): boolean {
  if (terms.length === 0) return true;
  const hay = haystack(entry);
  return terms.some((t) => hay.includes(t));
}

function subjectMetaFor(app: App, entry: KnowledgeEntry): KoSubjectMeta {
  const listed = koSubjects(app).find((s) => s.id === entry.subjectId);
  if (listed) return listed;
  const info = app.catalog.find((s) => s.id === entry.subjectId);
  return {
    id: entry.subjectId,
    label: info?.name || entry.subjectId,
    icon: info?.icon || 'book-open',
    color: info?.color || '#2743e3',
  };
}

export function koCard(app: App, entry: KnowledgeEntry, forceOpen: boolean): string {
  const open = forceOpen || app.ui.knowledge.openId === entry.id;
  const meta = subjectMetaFor(app, entry);
  const hasSheet = Boolean(entry.sheet?.sections?.length || entry.sheet?.diagram || entry.sheet?.terms?.length);
  return `<article class="ko-card ${open ? 'is-open' : ''} ${hasSheet ? 'has-sheet' : ''}" id="${esc(entry.id)}" tabindex="-1" style="--subj:${meta.color};--subj-tint:${tint(meta.color, 0.09)}" data-ko-id="${esc(entry.id)}">
    <button type="button" class="ko-card-head" data-action="ko-open" data-id="${esc(entry.id)}" aria-expanded="${open}">
      <span class="ko-card-icon">${icon(meta.icon)}</span>
      <span class="ko-card-heading">
        <span class="ko-card-meta">${esc(meta.label)} · ${esc(entry.topic)}${entry.subtopic ? ` · ${esc(entry.subtopic)}` : ''}</span>
        <strong>${esc(entry.title)}</strong>
        ${open ? '' : `<span class="ko-preview">${esc(entry.keyPoints[0] || '')}</span>`}
      </span>
      <span class="ko-card-side"><span class="ko-count">${plural(entry.keyPoints.length, 'fact')}</span><span class="ko-chevron">${icon('chevron-down')}</span></span>
    </button>
    ${open ? `<div class="ko-card-body">
      <div class="ko-sheet-cta">
        <button type="button" class="btn btn-primary btn-sm" data-action="ko-sheet" data-id="${esc(entry.id)}">${icon('book-open')} Open full-page sheet</button>
        <span class="ko-sheet-hint">Printable sheet · ${esc(koSheetSummary(entry))} · edit, make flashcards, save to Obsidian</span>
      </div>
      <ul class="ko-points">${entry.keyPoints.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>
      ${entry.formulas && entry.formulas.length ? `<div class="ko-formulas"><h4>${icon('calculator')} Equations to learn</h4><ul>${entry.formulas.map((f) => `<li><code>${esc(f)}</code></li>`).join('')}</ul></div>` : ''}
      ${entry.examTip ? `<div class="ko-tip">${icon('lightbulb')}<div><strong>Exam tip</strong><p>${esc(entry.examTip)}</p></div></div>` : ''}
      ${entry.keywords && entry.keywords.length ? `<div class="ko-keywords">${entry.keywords.map((k) => `<span class="ko-keyword">${esc(k)}</span>`).join('')}</div>` : ''}
      <div class="ko-card-actions">
        <button type="button" class="btn btn-secondary btn-sm" data-action="ko-cover" data-id="${esc(entry.id)}">${icon('book-open-check')} Cover &amp; Check</button>
        <button type="button" class="btn btn-secondary btn-sm" data-action="ko-ask" data-id="${esc(entry.id)}">${icon('sparkles')} Quiz with AI</button>
        <button type="button" class="btn btn-ghost btn-sm" data-action="ko-to-rag" data-id="${esc(entry.id)}">${icon('chart-column')} Rate in RAG</button>
      </div>
    </div>` : ''}
  </article>`;
}

/** Number of designed full-page sheets in the library. */
function sheetCount(entries: KnowledgeEntry[]): number {
  return entries.filter((e) => e.sheet?.sections?.length || e.sheet?.diagram).length;
}

/** Stats shown above the library: total sheet sections and glossary terms. */
function libraryStats(entries: KnowledgeEntry[]): { panels: number; terms: number } {
  let panels = 0;
  let terms = 0;
  for (const e of entries) {
    panels += sheetSections(e).length;
    terms += sheetTerms(e).length;
  }
  return { panels, terms };
}

function koTab(app: App): string {
  const state = app.ui.knowledge;
  const subjects = koSubjects(app);
  const visibleIds = new Set(subjects.map((s) => s.id));
  const profile = app.ws.profile;
  const selectedTexts = (profile?.set_texts || []).map((t) => t.toLowerCase());
  const matchesSetTexts = (e: { subjectId: string; title: string; topic: string }) => {
    if (selectedTexts.length === 0 || e.subjectId !== 'english-literature') return true;
    const hay = `${e.title} ${e.topic}`.toLowerCase();
    return selectedTexts.some((t) => hay.includes(t)) || /unseen poetry|context|essay/i.test(e.title);
  };
  const allEntries = effectiveKnowledge();
  const available = allEntries.filter((e) => visibleIds.has(e.subjectId) && matchesSetTexts(e));
  const stats = libraryStats(available);
  const terms = queryTerms(state.query);
  const searching = state.query.trim().length > 0;
  const forceOpen = searching && !state.openId;
  const inSubject = state.subjectId === 'all' ? available : available.filter((e) => e.subjectId === state.subjectId);
  // Multi-word searches prefer organisers that contain every word; only widen to any word if none do.
  const strict = searching && terms.length > 1 ? inSubject.filter((e) => matchesAll(e, terms)) : [];
  const list = strict.length > 0 ? strict : inSubject.filter((e) => matchesAny(e, terms));
  const grouped = subjects.map((s) => ({ ...s, entries: list.filter((e) => e.subjectId === s.id) })).filter((g) => g.entries.length > 0);
  const totalFor = (id: string) => available.filter((e) => id === 'all' || e.subjectId === id).length;
  const visibleTotal = available.length;

  return `<div class="ko-querybar">
      <label class="ko-search">
        <span class="ko-search-icon">${icon('search')}</span>
        <input type="search" id="ko-query" data-input="ko-query" value="${esc(state.query)}" placeholder="Search ${visibleTotal} organisers — try “chlorophyll”, “Macbeth”, “quadratic”, “identity”…" aria-label="Search knowledge organisers" autocomplete="off" />
        ${state.query ? `<button type="button" class="ko-search-clear" data-action="ko-clear-query" aria-label="Clear search">${icon('x')}</button>` : ''}
      </label>
      <div class="ko-subjects" role="tablist" aria-label="Filter knowledge organisers by subject">
        <button type="button" class="chip ${state.subjectId === 'all' ? 'is-active' : ''}" data-action="ko-subject" data-id="all" aria-pressed="${state.subjectId === 'all'}">All <b>${totalFor('all')}</b></button>
        ${subjects.map((s) => `<button type="button" class="chip ${state.subjectId === s.id ? 'is-active' : ''}" data-action="ko-subject" data-id="${s.id}" aria-pressed="${state.subjectId === s.id}">${esc(s.label)} <b>${totalFor(s.id)}</b></button>`).join('')}
      </div>
    </div>
    <p class="ko-result-count" aria-live="polite">${searching ? `${plural(list.length, 'organiser')} match “${esc(state.query.trim())}”` : `${plural(list.length, 'knowledge organiser')} · ${stats.panels} study panels · ${stats.terms} key terms · full-page sheets with diagrams, flashcards and Obsidian export`}</p>
    ${searching ? '' : `<div class="ko-library-tip"><span class="ko-library-tip-icon">${icon('book-open')}</span><p><strong>Open any organiser as a full-page sheet.</strong> Read it like a revision guide page, print or save it as a PDF, edit it, test yourself with Cover &amp; Check or AI, turn it into flashcards, and export it as an Obsidian note.</p></div>`}
    ${grouped.length === 0 ? `<div class="empty-state compact">${icon('search')}<h3>No organiser matches “${esc(state.query.trim())}”</h3><p>Try a key word from your class notes, or ask the AI tutor — it can search your notes too.</p><div class="empty-actions"><button type="button" class="btn btn-secondary btn-sm" data-action="ko-clear-query">Clear search</button><button type="button" class="btn btn-primary btn-sm" data-action="ko-ask-query">${icon('sparkles')} Ask the tutor anyway</button></div></div>` : ''}
    ${grouped.map((g) => `<section class="ko-group" style="--subj:${g.color};--subj-tint:${tint(g.color, 0.09)}">
      <header class="ko-group-head"><h2>${esc(g.label)}</h2><span>${plural(g.entries.length, 'organiser')}</span></header>
      <div class="ko-grid">${g.entries.map((e) => koCard(app, e, forceOpen)).join('')}</div>
    </section>`).join('')}`;
}

function resourceCard(r: ReturnType<typeof resourcesForSubjects>[number]): string {
  return `<article class="res-card res-kind-${r.kind.toLowerCase().replace(/[^a-z]+/g, '-')}">
    <div class="res-card-top"><span class="res-provider">${esc(RESOURCE_PROVIDER)}</span><span class="res-kind">${esc(r.kind)}</span></div>
    <h3>${esc(r.title)}</h3>
    <p class="res-desc">${esc(r.description)}</p>
    ${r.board ? `<p class="res-board">${icon('graduation-cap')} ${esc(r.board)}</p>` : ''}
    ${r.quickNotes?.length ? `<div class="res-notes"><strong>${icon('lightbulb')} Context quick notes</strong><ul>${r.quickNotes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul></div>` : ''}
    <a class="res-link" href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">Open on ${esc(RESOURCE_PROVIDER)} ${icon('external-link')}</a>
  </article>`;
}

function resourcesTab(app: App): string {
  const sheets = visibleRagSubjects(app);
  const ids = sheets.map((s) => s.subjectId);
  const profileIds = app.ws.profile ? subjectIds(app.ws.profile) : [];
  if (profileIds.includes('combined-science') && !ids.includes('combined-science')) {
    ids.push('combined-science');
  }
  const setTexts = app.ws.profile?.set_texts || [];
  const list = resourcesForSubjects(ids, setTexts);
  const labels = new Map<string, { label: string; icon: string; color: string }>();
  for (const sheet of sheets) {
    const info = app.catalog.find((s) => s.id === sheet.subjectId);
    labels.set(sheet.subjectId, { label: sheet.label, icon: info?.icon || 'book-open', color: info?.color || '#1d6252' });
  }
  if (ids.includes('combined-science') && !labels.has('combined-science')) {
    const info = app.catalog.find((s) => s.id === 'combined-science');
    labels.set('combined-science', { label: 'Combined Science', icon: info?.icon || 'flask-conical', color: info?.color || '#1d6252' });
  }
  const groups = Array.from(labels.entries())
    .map(([id, meta]) => ({ id, ...meta, items: list.filter((r) => r.subjectId === id) }))
    .filter((g) => g.items.length > 0);
  const contextCount = list.filter((r) => r.kind === 'Context notes').length;
  return `<div class="res-intro">
      <div><h2>Revision resources</h2><p>Past papers, revision notes and English context notes from ${esc(RESOURCE_PROVIDER)}, matched to your subjects${setTexts.length ? ' and set texts' : ''}.</p></div>
      <span class="res-count">${plural(list.length, 'resource')}</span>
    </div>
    ${setTexts.length ? `<p class="res-filter-note">${icon('info')} English Literature resources are filtered to your set texts. Change them in Settings → Exam boards &amp; set texts.</p>` : contextCount === 0 && ids.includes('english-literature') ? `<p class="res-filter-note">${icon('info')} Add your English set texts in Settings to see context notes for your texts.</p>` : ''}
    ${groups.length === 0 ? `<div class="empty-state compact">${icon('book-open')}<h3>No resources for these subjects yet</h3><p>Choose more subjects in your profile, or browse every subject on ${esc(RESOURCE_PROVIDER)}.</p><a class="btn btn-secondary btn-sm" href="https://physicsandmathstutor.com/past-papers/" target="_blank" rel="noopener noreferrer">${icon('external-link')} Open ${esc(RESOURCE_PROVIDER)}</a></div>`
      : groups.map((g) => `<section class="res-group" style="--subj:${g.color};--subj-tint:${tint(g.color, 0.09)}">
          <header class="res-group-head"><span class="res-group-icon">${icon(g.icon)}</span><h2>${esc(g.label)}</h2><span>${plural(g.items.length, 'resource')}</span></header>
          <div class="res-grid">${g.items.map((r) => resourceCard(r)).join('')}</div>
        </section>`).join('')}
    <p class="res-disclaimer">${icon('info')} Links open ${esc(RESOURCE_PROVIDER)} in a new tab. Keystone is not affiliated with them; always check the board, tier and specification for your exam.</p>`;
}

function techniquesTab(): string {
  return `<div class="tech-intro">
      <h2>How to revise so it actually sticks</h2>
      <p>Self-quizzing — look, cover, write, check — is retrieval practice in action. These techniques are the ones research rates highest, and every one has a matching tool inside Keystone.</p>
    </div>
    <div class="tech-grid">
      ${STUDY_TECHNIQUES.map((t, i) => `<article class="tech-card">
        <span class="tech-index">${String(i + 1).padStart(2, '0')}</span>
        <h3>${esc(t.name)}</h3>
        <p class="tech-summary">${esc(t.summary)}</p>
        <ol class="tech-steps">${t.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
        <div class="tech-best">${t.bestFor.map((b) => `<span class="tech-chip">${esc(b)}</span>`).join('')}</div>
        ${t.evidence ? `<p class="tech-evidence">${icon('book-open')}<span>${esc(t.evidence)}</span></p>` : ''}
      </article>`).join('')}
    </div>`;
}

/** Exam boards and specifications for the student's own subjects and the timetable subjects. */
function boardsTab(app: App): string {
  const sheets = visibleRagSubjects(app);
  const rows = sheets.map((sheet) => {
    const info = app.catalog.find((x) => x.id === sheet.subjectId);
    const chosen = app.ws.profile?.exam_boards?.[sheet.subjectId] || '';
    const preferred = chosen || defaultBoardFor(sheet.subjectId);
    const board = preferred || sheet.examBoard || 'GCSE';
    return `<tr>
      <td><span class="school-subj">${icon(info?.icon || 'book-open')} ${esc(sheet.label)}</span></td>
      <td><strong>${esc(board)}</strong>${chosen ? '' : ' <small>(default)</small>'}</td>
      <td>${esc(sheet.spec || 'Check your specification')}</td>
      <td><span class="badge badge-soft">Check your exam entry</span></td>
    </tr>`;
  }).join('');
  return `<div class="school-grid">
      <section class="school-hero panel">
        <div>
          <p class="eyebrow">Exam boards</p>
          <h2>Exam boards</h2>
          <p class="school-summary">Keystone materials are matched to the boards named below. Boards and tiers can differ between schools, so check your exam entry statement or ask your teacher.</p>
          <div class="school-principles">
            <span class="principle">AQA</span>
            <span class="principle">Pearson Edexcel</span>
            <span class="principle">OCR</span>
            <span class="principle">WJEC Eduqas</span>
          </div>
        </div>
        <dl class="school-facts">
          <div><dt>Practice questions</dt><dd>Original exam-style questions with mark schemes</dd></div>
          <div><dt>Official papers</dt><dd>Linked from each subject's exam practice tab</dd></div>
          <div><dt>Tiers</dt><dd>Maths and Science tiers come from your profile</dd></div>
        </dl>
      </section>

      <section class="panel school-panel school-panel-wide">
        <h3>${icon('graduation-cap')} Boards for your subjects</h3>
        <div class="table-wrap"><table class="school-table">
          <thead><tr><th>Subject</th><th>Board</th><th>Specification</th><th>Source</th></tr></thead>
          <tbody>${rows}</tbody>
        </table></div>
        <p class="school-note">Keystone's practice questions are original exam-style questions, not official exam-board questions. Each subject's exam practice tab links to the official past papers, mark schemes and examiner reports for its board.</p>
      </section>
    </div>`;
}

export function renderKnowledge(app: App): string {
  const state = app.ui.knowledge;
  if (state.tab !== 'organisers' && state.tab !== 'resources' && state.tab !== 'techniques' && state.tab !== 'boards') state.tab = 'organisers';
  // Full-page sheet mode: one organiser shown as a printable study page.
  if (state.sheetId) {
    const entry = effectiveEntry(state.sheetId);
    if (entry) {
      const meta = koMeta(app, entry);
      return `<div class="view knowledge-view ko-sheet-view" style="--subj:${meta.color};--subj-tint:${tint(meta.color, 0.09)}">
        ${renderKoSheet(app, entry)}
      </div>`;
    }
    state.sheetId = null;
    state.sheetEdit = null;
  }
  const tabs: { key: typeof state.tab; label: string; icon: string }[] = [
    { key: 'organisers', label: 'Knowledge organisers', icon: 'book-open' },
    { key: 'resources', label: 'Revision resources', icon: 'library' },
    { key: 'techniques', label: 'Study techniques', icon: 'lightbulb' },
    { key: 'boards', label: 'Exam boards', icon: 'graduation-cap' },
  ];
  const content = state.tab === 'resources' ? resourcesTab(app) : state.tab === 'techniques' ? techniquesTab() : state.tab === 'boards' ? boardsTab(app) : koTab(app);
  return `<div class="view knowledge-view">
    <header class="view-head">
      <div>
        <p class="eyebrow">Full-page revision sheets</p>
        <h1 class="view-title">Knowledge organisers</h1>
        <p class="view-sub">Every organiser opens as a printable study sheet with facts, key terms and exam tips. History and core-subject organisers are fully designed sheets with diagrams, examiner phrases and common mistakes; other subjects use the same sheet layout with a key-word web. Open one to learn it, edit it, make flashcards or save it as an Obsidian note.</p>
      </div>
      <div class="head-actions">
        <button type="button" class="btn btn-secondary" data-action="open-help" data-topic="cover">${icon('circle-help')} How Cover &amp; Check works</button>
        <button type="button" class="btn btn-primary" data-action="go" data-route="tutor">${icon('sparkles')} Ask the tutor</button>
      </div>
    </header>
    ${sectionTabs(app, 'subjects')}
    <div class="seg-tabs" role="tablist" aria-label="Knowledge sections">
      ${tabs.map((t) => `<button type="button" class="seg-tab ${state.tab === t.key ? 'is-active' : ''}" role="tab" aria-selected="${state.tab === t.key}" data-action="ko-tab" data-tab="${t.key}">${icon(t.icon)} ${esc(t.label)}</button>`).join('')}
    </div>
    <div class="knowledge-body">${content}</div>
  </div>`;
}
