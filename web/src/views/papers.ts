import type { App } from '../app';
import { PAPER_LINKS, PAPER_QUESTIONS } from '../data/papers';
import type { PaperQuestion } from '../data/schema';
import { PAPER_SUBJECTS } from '../data/paperSubjects';
import { questionInRagTopic } from '../data/topicAliases';
import { subjectIds } from '../derive';
import { TIMETABLE_SUBJECT_IDS } from '../ragSheets';
import type { SelfMark } from '../uistate';
import { esc, icon, plural, tint } from '../ui';
import { activeRagMarks, ragSubjects } from './rag';

/** Practice tabs shown: timetable subjects plus the student's own option subjects. */
function visiblePaperSubjects(app: App) {
  const ids = new Set<string>(TIMETABLE_SUBJECT_IDS);
  const profile = app.ws.profile;
  if (profile) {
    for (const id of subjectIds(profile)) ids.add(id === 'combined-science' ? 'chemistry' : id);
  }
  return PAPER_SUBJECTS.filter((s) => ids.has(s.id));
}

const TYPE_LABELS: Record<string, string> = {
  short: 'Short answer',
  calculate: 'Calculation',
  explain: 'Explain',
  extended: 'Extended answer',
  source: 'Source question',
  essay: 'Essay',
};

const SELF_MARKS: { key: SelfMark; label: string; hint: string }[] = [
  { key: 'full', label: 'Full marks', hint: 'My answer earned every mark' },
  { key: 'partial', label: 'Partly', hint: 'I earned about half the marks' },
  { key: 'none', label: 'Missed', hint: 'I earned no marks — revise this' },
];

/** Marks gained for a self-mark: full = all, partial = half rounded up, missed = zero. */
export function marksGained(q: PaperQuestion, mark: SelfMark | undefined): number {
  if (mark === 'full') return q.marks;
  if (mark === 'partial') return Math.ceil(q.marks / 2);
  return 0;
}

function formatClock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function questionBadges(q: PaperQuestion, paperLabel: string): string {
  return `<div class="pq-badges">
    <span class="pq-badge pq-marks">${q.marks} ${q.marks === 1 ? 'mark' : 'marks'}</span>
    <span class="pq-badge">${esc(TYPE_LABELS[q.type] || q.type)}</span>
    ${q.tier === 'higher' ? '<span class="pq-badge pq-tier">Higher</span>' : ''}
    ${q.tier === 'foundation' ? '<span class="pq-badge pq-tier">Foundation</span>' : ''}
    <span class="pq-badge pq-soft">${esc(paperLabel)}</span>
  </div>`;
}

function markSchemeHtml(q: PaperQuestion): string {
  return `<div class="pq-scheme">
    <h4>${icon('check-check')} Mark scheme <span>${q.marks} ${q.marks === 1 ? 'mark' : 'marks'}</span></h4>
    <ol class="pq-markpoints">${q.markScheme.map((m) => `<li><span class="pq-mp-mark">${m.mark}</span><span>${esc(m.text)}</span></li>`).join('')}</ol>
    ${q.guidance ? `<p class="pq-guidance">${icon('lightbulb')}<span><strong>Exam technique:</strong> ${esc(q.guidance)}</span></p>` : ''}
  </div>`;
}

function selfMarkButtons(q: PaperQuestion, current: SelfMark | undefined, mode: 'list' | 'attempt'): string {
  return `<div class="pq-selfmark" role="group" aria-label="Self-mark ${esc(q.id)}">
    <span class="pq-selfmark-label">Mark yourself</span>
    ${SELF_MARKS.map((m) => `<button type="button" class="pq-mark-btn pq-mark-${m.key} ${current === m.key ? 'is-active' : ''}" data-action="papers-mark" data-id="${esc(q.id)}" data-mark="${m.key}" data-mode="${mode}" aria-pressed="${current === m.key}" title="${esc(m.hint)}">${esc(m.label)}</button>`).join('')}
  </div>`;
}

/** Topic-level RAG weakness: how many Red / Amber subtopics the topic has. */
function topicWeakness(app: App, subjectId: string, topicTitle: string): number {
  const subject = ragSubjects(app).find((s) => s.subjectId === subjectId);
  if (!subject) return 0;
  const marks = activeRagMarks(app);
  let score = 0;
  for (const paper of subject.papers) {
    for (const topic of paper.topics) {
      if (!questionInRagTopic(subjectId, topic.title, topicTitle)) continue;
      for (const sub of topic.subtopics) {
        const mark = marks.find((m) => m.id === `${subjectId}:${sub.id}`);
        if (mark?.status === 'red') score += 3;
        else if (mark?.status === 'amber') score += 1;
      }
    }
  }
  return score;
}

function attemptHtml(app: App): string {
  const p = app.ui.papers;
  const attempt = p.attempt;
  if (!attempt) return '';
  const subject = PAPER_SUBJECTS.find((s) => s.id === p.subjectId) || PAPER_SUBJECTS[0];
  const questions = attempt.ids.map((id) => PAPER_QUESTIONS.find((q) => q.id === id)).filter((q): q is PaperQuestion => Boolean(q));

  if (attempt.index >= questions.length) {
    const total = questions.reduce((n, q) => n + q.marks, 0);
    const gained = questions.reduce((n, q) => n + marksGained(q, attempt.marks[q.id]), 0);
    const pct = total > 0 ? Math.round((gained / total) * 100) : 0;
    const missed = questions.filter((q) => attempt.marks[q.id] === 'none');
    const partial = questions.filter((q) => attempt.marks[q.id] === 'partial');
    return `<section class="pq-runner pq-results" style="--subj:${subject.color};--subj-tint:${tint(subject.color, 0.1)}">
      <div class="pq-result-hero">
        <p class="eyebrow">Practice set complete</p>
        <h2>${gained} <span>/ ${total} marks</span></h2>
        <div class="pq-result-bar"><span style="width:${pct}%"></span></div>
        <p>${pct >= 80 ? 'Strong work. Move the topics you found easy towards Green.' : pct >= 50 ? 'Solid start. Look at the missed marks and rate those subtopics Amber.' : 'Useful data: this is exactly what to revise first. Rate these subtopics Red and revisit the organisers.'}</p>
      </div>
      <ul class="pq-result-list">
        ${questions.map((q) => {
          const mark = attempt.marks[q.id];
          const secs = attempt.seconds[q.id];
          return `<li class="pq-result-row pq-result-${mark || 'none'}">
            <span class="pq-result-icon">${icon(mark === 'full' ? 'circle-check' : mark === 'partial' ? 'circle' : 'circle-alert')}</span>
            <span class="pq-result-main"><strong>${esc(q.topic)}</strong><small>${esc(q.question)}</small></span>
            <span class="pq-result-meta"><b>${marksGained(q, mark)}/${q.marks}</b>${secs ? `<small>${formatClock(secs)}</small>` : ''}</span>
          </li>`;
        }).join('')}
      </ul>
      ${missed.length || partial.length ? `<div class="pq-result-actions">
        <button type="button" class="btn btn-primary" data-action="papers-review-weak" data-ids="${esc([...missed, ...partial].map((q) => q.id).join(','))}">${icon('rotate-ccw')} Retry ${plural(missed.length + partial.length, 'question')}</button>
        <button type="button" class="btn btn-secondary" data-action="papers-start" data-subject="${esc(p.subjectId)}">${icon('plus')} New set</button>
        <button type="button" class="btn btn-ghost" data-action="papers-end">Back to all questions</button>
      </div>` : `<div class="pq-result-actions"><button type="button" class="btn btn-primary" data-action="papers-end">Back to all questions</button></div>`}
    </section>`;
  }

  const q = questions[attempt.index];
  const mark = attempt.marks[q.id];
  const answer = p.answer || '';
  return `<section class="pq-runner" style="--subj:${subject.color};--subj-tint:${tint(subject.color, 0.1)}">
    <header class="pq-runner-head">
      <div>
        <p class="eyebrow">${esc(subject.label)} · practice set</p>
        <h2>Question ${attempt.index + 1} <span>of ${questions.length}</span></h2>
      </div>
      <div class="pq-runner-tools">
        <span class="pq-timer" title="Time on this question">${icon('timer')} <span data-paper-elapsed>${formatClock((attempt.revealed && attempt.seconds[q.id]) || (Date.now() - attempt.startedAt) / 1000)}</span></span>
        <button type="button" class="btn btn-ghost btn-sm" data-action="papers-end">${icon('x')} End set</button>
      </div>
    </header>
    <div class="pq-progress" aria-hidden="true"><span style="width:${((attempt.index + (attempt.revealed ? 0.5 : 0)) / questions.length) * 100}%"></span></div>
    <article class="pq-card pq-card-active">
      ${questionBadges(q, subject.papers.find((x) => x.id === q.paper)?.label || q.paper)}
      <p class="pq-topic-line">${esc(q.topic)}${q.subtopic ? ` · ${esc(q.subtopic)}` : ''}</p>
      <p class="pq-question">${esc(q.question)}</p>
      <div class="pq-answer-zone">
        <label for="pq-answer">Your answer <small>(not marked by AI — write it as you would in the exam, then mark yourself)</small></label>
        <textarea id="pq-answer" data-input="paper-answer" rows="5" placeholder="Plan: command word → what it asks · key facts · units or dates…" spellcheck="true" autocomplete="off" ${attempt.revealed ? 'readonly' : ''}>${esc(answer)}</textarea>
        <p class="pq-timing-hint">${icon('clock')} Aim for about ${q.marks} ${q.marks === 1 ? 'minute' : 'minutes'} — roughly one mark per minute.</p>
      </div>
      ${!attempt.revealed
        ? `<div class="pq-actions"><button type="button" class="btn btn-primary" data-action="papers-reveal" data-id="${esc(q.id)}">${icon('eye')} Show mark scheme</button><button type="button" class="btn btn-ghost" data-action="papers-skip" data-id="${esc(q.id)}">Skip question</button></div>`
        : `${markSchemeHtml(q)}
           ${selfMarkButtons(q, mark, 'attempt')}
           <div class="pq-actions">
             <button type="button" class="btn btn-primary" data-action="papers-next" data-id="${esc(q.id)}" ${mark ? '' : 'disabled'}>${attempt.index + 1 >= questions.length ? 'See results' : 'Next question'} ${icon('arrow-right')}</button>
             ${!mark ? `<span class="pq-actions-hint">Choose a self-mark to continue</span>` : ''}
           </div>`}
    </article>
    ${attempt.ids.length > 1 ? `<details class="pq-queue"><summary>Questions in this set (${attempt.index + 1} of ${questions.length})</summary><ol>${questions.map((item, i) => `<li class="${i === attempt.index ? 'is-current' : ''} ${attempt.marks[item.id] ? `is-${attempt.marks[item.id]}` : ''}"><span>${esc(item.topic)} · ${item.marks} marks</span>${i === attempt.index ? '<b>Now</b>' : attempt.marks[item.id] ? `<b>${attempt.marks[item.id] === 'full' ? 'Full' : attempt.marks[item.id] === 'partial' ? 'Partly' : 'Missed'}</b>` : ''}</li>`).join('')}</ol></details>` : ''}
  </section>`;
}

function listHtml(app: App): string {
  const p = app.ui.papers;
  const subject = PAPER_SUBJECTS.find((s) => s.id === p.subjectId) || PAPER_SUBJECTS[0];
  let pool = PAPER_QUESTIONS.filter((q) => q.subjectId === subject.id && q.paper === p.paper);
  const topics = Array.from(new Set(pool.map((q) => q.topic)));
  if (p.topic !== 'all') pool = pool.filter((q) => q.topic === p.topic);
  if (p.tier !== 'all') pool = pool.filter((q) => q.tier === 'both' || q.tier === p.tier);
  // Weakest topics first when the student has RAG data for this subject.
  const sorted = [...pool].sort((a, b) => topicWeakness(app, subject.id, b.topic) - topicWeakness(app, subject.id, a.topic));
  const paperLabel = subject.papers.find((x) => x.id === p.paper)?.label || p.paper;
  const links = PAPER_LINKS.filter((l) => l.subjectId === subject.id);
  const attempted = pool.filter((q) => p.results[q.id]).length;

  return `<section class="pq-list">
    <div class="pq-toolbar">
      <div class="pq-filters">
        <label class="pq-filter"><span>Topic</span>
          <select class="select" data-change="papers-topic" aria-label="Filter by topic">
            <option value="all" ${p.topic === 'all' ? 'selected' : ''}>All topics (${PAPER_QUESTIONS.filter((q) => q.subjectId === subject.id && q.paper === p.paper).length})</option>
            ${topics.map((t) => `<option value="${esc(t)}" ${p.topic === t ? 'selected' : ''}>${esc(t)}</option>`).join('')}
          </select>
        </label>
        <div class="pq-tier" role="group" aria-label="Tier">
          ${(['all', 'foundation', 'higher'] as const).map((t) => `<button type="button" class="chip ${p.tier === t ? 'is-active' : ''}" data-action="papers-tier" data-tier="${t}" aria-pressed="${p.tier === t}">${t === 'all' ? 'All tiers' : t === 'foundation' ? 'Foundation' : 'Higher'}</button>`).join('')}
        </div>
      </div>
      <div class="pq-start-wrap">
        <span class="pq-list-stat">${pool.length} ${pool.length === 1 ? 'question' : 'questions'}${attempted ? ` · ${attempted} self-marked` : ''}</span>
        <button type="button" class="btn btn-primary" data-action="papers-start" data-subject="${esc(subject.id)}" ${pool.length === 0 ? 'disabled' : ''}>${icon('play')} Start practice set</button>
      </div>
    </div>
    ${pool.length === 0 ? `<div class="empty-state compact">${icon('filter')}<h3>No questions match these filters</h3><p>Try “All tiers” or a different topic.</p></div>` : ''}
    <p class="pq-disclaimer">${icon('info')} Original exam-style questions with mark schemes. Official past papers are linked below.</p>
    <div class="pq-cards">
      ${sorted.map((q) => {
        const revealed = Boolean(p.revealed[q.id]);
        const mark = p.results[q.id];
        const weak = topicWeakness(app, subject.id, q.topic);
        return `<article class="pq-card ${revealed ? 'is-open' : ''} ${mark ? `pq-marked-${mark}` : ''}" data-pq-id="${esc(q.id)}">
          ${questionBadges(q, paperLabel)}
          ${weak > 0 ? `<span class="pq-weak-flag" title="Your RAG tracker has Red or Amber subtopics in this topic">${icon('target')} In your weak areas</span>` : ''}
          <p class="pq-topic-line">${esc(q.topic)}${q.subtopic ? ` · ${esc(q.subtopic)}` : ''}</p>
          <p class="pq-question">${esc(q.question)}</p>
          <div class="pq-card-actions">
            <button type="button" class="btn btn-secondary btn-sm" data-action="papers-toggle" data-id="${esc(q.id)}" aria-expanded="${revealed}">${icon(revealed ? 'eye-off' : 'eye')} ${revealed ? 'Hide mark scheme' : 'Show mark scheme'}</button>
            ${mark ? `<span class="pq-saved-mark pq-saved-${mark}">${mark === 'full' ? 'Full marks' : mark === 'partial' ? 'Partly' : 'Missed'}</span>` : ''}
          </div>
          ${revealed ? `${markSchemeHtml(q)}${selfMarkButtons(q, mark, 'list')}` : ''}
        </article>`;
      }).join('')}
    </div>
  </section>
  <section class="pq-links">
    <header><h2>Official past papers and mark schemes</h2><p>${esc(subject.label)} · ${esc(links[0]?.board || 'Exam board')} — free from the exam board.</p></header>
    <div class="pq-link-grid">
      ${links.map((l) => `<a class="pq-link-card" href="${esc(l.url)}" target="_blank" rel="noopener">
        <span class="pq-link-board">${esc(l.board)} · ${esc(l.spec)}</span>
        <strong>${esc(l.note.split('.')[0])} ${icon('arrow-up-right')}</strong>
        <span>${esc(l.note)}</span>
      </a>`).join('')}
    </div>
  </section>`;
}

function syncPaperSubject(app: App, subjectId?: string) {
  const p = app.ui.papers;
  const wanted = subjectId || p.subjectId;
  const subject = PAPER_SUBJECTS.find((s) => s.id === wanted) || PAPER_SUBJECTS[0];
  if (subject.id !== p.subjectId) {
    p.subjectId = subject.id;
    p.paper = subject.papers[0].id;
    p.topic = 'all';
    if (app.ui.route !== 'subject') p.attempt = null;
  } else if (!subject.papers.some((pp) => pp.id === p.paper)) {
    p.paper = subject.papers[0].id;
    p.topic = 'all';
  }
  return subject;
}

/** Practice area without the outer header or subject tabs, for a subject page. */
export function renderPapersEmbedded(app: App, subjectId: string): string {
  const p = app.ui.papers;
  const subject = syncPaperSubject(app, subjectId);
  return `<div class="papers-embedded" style="--subj:${subject.color};--subj-tint:${tint(subject.color, 0.1)}">
    <div class="pq-paper-tabs" role="tablist" aria-label="Paper">
      ${subject.papers.map((pp) => `<button type="button" class="seg-tab ${p.paper === pp.id ? 'is-active' : ''}" role="tab" aria-selected="${p.paper === pp.id}" data-action="papers-paper" data-paper="${esc(pp.id)}">${esc(pp.label)}</button>`).join('')}
    </div>
    ${p.attempt ? attemptHtml(app) : listHtml(app)}
  </div>`;
}

export function renderPapers(app: App): string {
  const p = app.ui.papers;
  const subject = syncPaperSubject(app);

  const tabSubjects = visiblePaperSubjects(app);
  if (!tabSubjects.some((s) => s.id === subject.id)) tabSubjects.push(subject);
  const tabs = tabSubjects.map((s) => {
    const n = PAPER_QUESTIONS.filter((q) => q.subjectId === s.id).length;
    const active = s.id === subject.id;
    return `<button type="button" class="pq-subject ${active ? 'is-active' : ''}" data-action="papers-subject" data-id="${s.id}" aria-pressed="${active}" style="--subj:${s.color};--subj-tint:${tint(s.color, 0.12)}">
      <span class="pq-subject-icon">${icon(s.icon)}</span>
      <span><strong>${esc(s.label)}</strong><small>${n} exam-style questions</small></span>
    </button>`;
  }).join('');

  return `<div class="view papers-view" style="--subj:${subject.color};--subj-tint:${tint(subject.color, 0.1)}">
    <header class="view-head">
      <div>
        <p class="eyebrow">Exam practice</p>
        <h1 class="view-title">Practise. <em>Mark it honestly.</em></h1>
        <p class="view-sub">Answer, reveal the mark scheme, then mark yourself. Weak topics come first.</p>
      </div>
      <div class="head-actions">
        ${p.attempt ? '' : `<button type="button" class="btn btn-primary" data-action="papers-start" data-subject="${esc(subject.id)}">${icon('play')} Start ${esc(subject.label)} practice set</button>`}
      </div>
    </header>
    <div class="pq-subjects" role="tablist" aria-label="Practice subject">${tabs}</div>
    ${p.attempt ? attemptHtml(app) : ''}
    ${p.attempt ? `<div class="pq-paper-tabs" role="tablist" aria-label="Paper">
        ${subject.papers.map((pp) => `<button type="button" class="seg-tab ${p.paper === pp.id ? 'is-active' : ''}" role="tab" aria-selected="${p.paper === pp.id}" data-action="papers-paper" data-paper="${pp.id}">${esc(pp.label)}</button>`).join('')}
      </div><p class="pq-back-hint">End the practice set to browse every question and mark scheme.</p>` : `
      <div class="pq-paper-tabs" role="tablist" aria-label="Paper">
        ${subject.papers.map((pp) => `<button type="button" class="seg-tab ${p.paper === pp.id ? 'is-active' : ''}" role="tab" aria-selected="${p.paper === pp.id}" data-action="papers-paper" data-paper="${pp.id}">${esc(pp.label)}</button>`).join('')}
      </div>
      ${listHtml(app)}`}
  </div>`;
}
