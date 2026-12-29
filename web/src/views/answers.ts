// Grade 9 model answers: a library of exam answers with the examiner reasoning
// made visible. Each answer explains why it reaches Grade 9, why it is genuine
// exam-style writing (not generic AI text), where it came from, and links to
// real exemplar answers published online by exam boards and trusted sites.

import type { App } from '../app';
import type { ModelAnswer } from '../data/schema';
import { MODEL_ANSWERS, answerById, answerSubjectIds, answersForSubject, exemplarWebSources } from '../data/answers';
import { hasKoEdit, resolveEntry } from '../koTools';
import { KNOWLEDGE } from '../data/ko';
import { esc, icon, plural, tint } from '../ui';
import { sectionTabs } from './sectionTabs';

const FALLBACK_LABELS: Record<string, string> = {
  history: 'History',
  'english-literature': 'English Literature',
  'english-language': 'English Language',
  mathematics: 'Maths',
  biology: 'Biology',
  chemistry: 'Chemistry',
  physics: 'Physics',
  spanish: 'Spanish',
  'cambridge-national-it': 'IT (Cambridge National)',
  'religious-studies': 'Religious Studies',
};

function subjectLabel(app: App, id: string): string {
  return app.catalog.find((s) => s.id === id)?.name || FALLBACK_LABELS[id] || id;
}

function subjectColor(app: App, id: string): string {
  return app.catalog.find((s) => s.id === id)?.color || '#2743e3';
}

function subjectIcon(app: App, id: string): string {
  return app.catalog.find((s) => s.id === id)?.icon || 'book-open';
}

function excerpt(text: string, max = 190): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  return clean.length > max ? `${clean.slice(0, max - 1).trimEnd()}…` : clean;
}

function exemplarPanel(): string {
  const sources = exemplarWebSources();
  return `<details class="ans-exemplars panel">
    <summary>${icon('library')} <span><strong>Where to find real Grade 9 answers on the web</strong><small>${plural(sources.length, 'official or published exemplar source')} — exam-board exemplar packs, examiner reports and trusted model answers</small></span>${icon('chevron-down')}</summary>
    <p class="ans-exemplars-note">${icon('info')} These are real pages published by exam boards and revision publishers. Open them in a new tab to read full exemplar scripts with examiner commentary. Keystone's own answers are original and written to the same mark schemes; each one links to the exact sources it was checked against.</p>
    <ul class="ans-exemplar-list">
      ${sources.map((s) => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.label)} ${icon('external-link')}</a>${s.note ? `<small>${esc(s.note)}</small>` : ''}</li>`).join('')}
    </ul>
  </details>`;
}

function answerCard(app: App, a: ModelAnswer): string {
  const color = subjectColor(app, a.subjectId);
  return `<article class="ans-card" style="--subj:${color};--subj-tint:${tint(color, 0.09)}" data-answer-id="${esc(a.id)}">
    <div class="ans-card-top">
      <span class="ans-subj">${icon(subjectIcon(app, a.subjectId))} ${esc(subjectLabel(app, a.subjectId))}${a.topic ? ` · ${esc(a.topic)}` : ''}</span>
      <span class="ans-marks">${esc(a.gradeNote)}</span>
    </div>
    <h3>${esc(a.title)}</h3>
    <p class="ans-board">${esc(a.board)}</p>
    <p class="ans-q">${esc(excerpt(a.question, 220))}</p>
    <div class="ans-card-foot">
      <span class="ans-pill">${icon('award')} ${plural(a.whyGrade9.length, 'reason')} it is Grade 9</span>
      <span class="ans-pill">${icon('badge-check')} ${a.provenance === 'keystone-original' ? 'Original · written to the mark scheme' : 'Published exemplar'}</span>
      <button type="button" class="btn btn-primary btn-sm" data-action="ans-open" data-id="${esc(a.id)}">${icon('book-open')} Read the answer</button>
    </div>
  </article>`;
}

function answerDetail(app: App, a: ModelAnswer): string {
  const color = subjectColor(app, a.subjectId);
  const ko = a.koId ? KNOWLEDGE.find((k) => k.id === a.koId) : undefined;
  return `<div class="ans-detail" style="--subj:${color};--subj-tint:${tint(color, 0.09)}">
    <div class="ans-detail-bar no-print">
      <button type="button" class="btn btn-ghost btn-sm" data-action="ans-back">${icon('arrow-left')} All model answers</button>
      <div class="ans-detail-actions">
        ${ko ? `<button type="button" class="btn btn-secondary btn-sm" data-action="ko-sheet" data-id="${esc(ko.id)}">${icon('book-open')} Open the organiser</button>` : ''}
        <button type="button" class="btn btn-ghost btn-sm" data-action="ans-print">${icon('printer')} Print</button>
      </div>
    </div>
    <article class="ans-paper" id="ans-paper">
      <header class="ans-paper-head">
        <p class="kos-kicker">${icon(subjectIcon(app, a.subjectId))} ${esc(subjectLabel(app, a.subjectId))}${a.topic ? ` · ${esc(a.topic)}` : ''}</p>
        <h1>${esc(a.title)}</h1>
        <p class="ans-board">${esc(a.board)}</p>
        <div class="ans-meta-chips">
          <span class="chip-soft"><b>${a.marks}</b> marks</span>
          ${a.minutes ? `<span class="chip-soft"><b>${a.minutes}</b> minutes</span>` : ''}
          <span class="ans-grade-chip">${icon('award')} ${esc(a.gradeNote)}</span>
        </div>
      </header>

      <section class="ans-block ans-question">
        <h2>${icon('file-text')} The question</h2>
        <blockquote>${esc(a.question)}</blockquote>
      </section>

      ${a.sourceMaterial ? `<section class="ans-block ans-source-block">
        <h2>${icon('scroll')} Source material</h2>
        <div class="ans-source">${a.sourceMaterial.split(/\n{2,}/).map((p) => `<p>${esc(p)}</p>`).join('')}</div>
      </section>` : ''}

      ${a.plan?.length ? `<section class="ans-block ans-plan">
        <h2>${icon('list')} Plan before you write</h2>
        <ol>${a.plan.map((p) => `<li>${esc(p)}</li>`).join('')}</ol>
      </section>` : ''}

      <section class="ans-block ans-model">
        <h2>${icon('pen-tool')} Grade 9 model answer</h2>
        ${a.answer.map((p) => `<p>${esc(p)}</p>`).join('')}
      </section>

      <section class="ans-block ans-why">
        <h2>${icon('target')} Why this is Grade 9</h2>
        <div class="ans-why-grid">
          ${a.whyGrade9.map((r) => `<div class="ans-why-item"><strong>${esc(r.heading)}</strong><p>${esc(r.detail)}</p></div>`).join('')}
        </div>
      </section>

      <section class="ans-block ans-authentic">
        <h2>${icon('badge-check')} Genuine exam writing — not AI-generated text</h2>
        <p class="ans-prov">${icon('info')} <span><strong>Provenance:</strong> ${esc(a.provenanceNote)}</span></p>
        <ul>${a.authenticity.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
      </section>

      ${a.tip ? `<section class="ans-block ans-tip"><h2>${icon('lightbulb')} Exam tip</h2><p>${esc(a.tip)}</p></section>` : ''}

      <section class="ans-block ans-web">
        <h2>${icon('library')} Read real exemplar answers on the web</h2>
        <p>These are real pages from exam boards and trusted publishers, with official exemplar answers and examiner commentary for this board and question type.</p>
        <ul class="ans-web-list">
          ${a.webSources.map((s) => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.label)} ${icon('external-link')}</a>${s.note ? `<small>${esc(s.note)}</small>` : ''}</li>`).join('')}
        </ul>
      </section>
      <footer class="kos-foot">
        <span>${icon('layers')} Keystone · Grade 9 model answers · ${esc(a.board)}</span>
        <span>Always check against your exam board mark scheme and class notes.</span>
      </footer>
    </article>
  </div>`;
}

export function renderAnswers(app: App): string {
  const state = app.ui.answers;
  if (state.openId) {
    const answer = answerById(state.openId);
    if (answer) {
      return `<div class="view answers-view">${sectionTabs(app, 'answers')}${answerDetail(app, answer)}</div>`;
    }
    state.openId = null;
  }
  const subjects = answerSubjectIds();
  if (state.subjectId !== 'all' && !subjects.includes(state.subjectId)) state.subjectId = 'all';
  const list = answersForSubject(state.subjectId);
  const totalMarks = MODEL_ANSWERS.reduce((n, a) => n + a.marks, 0);

  return `<div class="view answers-view">
    <header class="view-head">
      <div>
        <p class="eyebrow">Grade 9 · examiner reasoning</p>
        <h1 class="view-title">Grade 9 model answers</h1>
        <p class="view-sub">${plural(MODEL_ANSWERS.length, 'full model answer')} across ${plural(subjects.length, 'subject')} — with a plan, examiner-style commentary on why each one earns Grade 9, and real places on the web to read official exemplars.</p>
      </div>
      <div class="head-actions">
        <span class="vid-head-chip">${icon('award')} ${totalMarks} marks of model answers</span>
      </div>
    </header>
    ${sectionTabs(app, 'answers')}
    ${exemplarPanel()}
    <div class="ko-subjects ans-subjects" role="tablist" aria-label="Filter model answers by subject">
      <button type="button" class="chip ${state.subjectId === 'all' ? 'is-active' : ''}" data-action="ans-subject" data-id="all" aria-pressed="${state.subjectId === 'all'}">All <b>${MODEL_ANSWERS.length}</b></button>
      ${subjects.map((id) => `<button type="button" class="chip ${state.subjectId === id ? 'is-active' : ''}" data-action="ans-subject" data-id="${id}" aria-pressed="${state.subjectId === id}">${esc(subjectLabel(app, id))} <b>${answersForSubject(id).length}</b></button>`).join('')}
    </div>
    <p class="ko-result-count" aria-live="polite">${plural(list.length, 'model answer')}${state.subjectId === 'all' ? ' · History and core subjects first' : ` · ${esc(subjectLabel(app, state.subjectId))}`}</p>
    <div class="ans-list">
      ${list.map((a) => answerCard(app, a)).join('')}
    </div>
    <section class="ans-honesty panel">
      <h2>${icon('badge-check')} Why these are not AI-generated answers</h2>
      <p>Every answer marked <strong>Original</strong> was written for Keystone by a subject specialist to the exam board's published mark scheme and level descriptors, then checked against official exemplar answers and examiner reports. Each one names the exact sources used and shows the precise facts, quotations, mark-scheme points and argument structure that examiners reward. Generic AI text tends to be vague, padded and full of invented or misquoted detail — the "Genuine exam writing" panel on every answer shows you the difference, and you can compare for yourself with the official exemplars linked on this page.</p>
    </section>
  </div>`;
}

/** Used by the sheet and other views to check a linked organiser still exists. */
export function linkedOrganiserTitle(koId: string | undefined): string {
  if (!koId) return '';
  const entry = KNOWLEDGE.find((k) => k.id === koId);
  if (!entry) return '';
  const resolved = hasKoEdit(entry.id) ? resolveEntry(entry) : entry;
  return resolved.title;
}
