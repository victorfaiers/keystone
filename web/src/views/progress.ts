import type { App } from '../app';
import { isColourBlindMode } from '../accessibility';
import { subjectIds, subjectInfo } from '../derive';
import { PAPER_QUESTIONS } from '../data/papers';
import { findQuestion, questionAllowedForProfile } from '../paperBank';
import '../styles/study-tools.css';
import { TARGET_GRADES, loadTargets, targetBenchmark } from '../targetGrades';
import { isCourseworkSubject } from '../coursework';
import { PAPER_SUBJECTS } from '../data/paperSubjects';
import { KNOWLEDGE } from '../data/ko';
import {
  MISTAKE_INTERVALS_DAYS, daysUntil, fmtShortDate, gradeLabel, loadCoverChecks, loadExamPlan, loadHistory, loadMistakes, loadMocks,
  type ExamEntry, type MistakeItem, type MistakeReason, type MockRecord,
} from '../examStore';
import { activeRagMarks, markFor, ragSubjects } from './rag';
import { sectionTabs } from './sectionTabs';
import { esc, fmtDuration, icon, plural } from '../ui';

interface Readiness {
  subjectId: string;
  overall: number;
  evidence: number;
  ragScore: number | null;
  ragRated: number;
  ragTotal: number;
  ragGreen: number;
  ragRed: number;
  coverScore: number | null;
  coverCount: number;
  coverTotal: number;
  practiceScore: number | null;
  practiceCount: number;
  practiceGained: number;
  practiceMax: number;
  uniquePractised: number;
  practicePool: number;
  mockScore: number | null;
  mockCount: number;
  mistakesOpen: number;
  mistakesDue: number;
  label: string;
}

function idsFor(profileSubjectId: string): string[] {
  return profileSubjectId === 'combined-science' ? ['combined-science', 'chemistry', 'biology', 'physics'] : [profileSubjectId];
}

function koIdsFor(profileSubjectId: string): string[] {
  return profileSubjectId === 'combined-science' ? ['chemistry', 'biology', 'physics'] : [profileSubjectId];
}

function subjectLabel(app: App, id: string): string {
  return app.catalog.find((s) => s.id === id)?.short_name || app.catalog.find((s) => s.id === id)?.name || PAPER_SUBJECTS.find((s) => s.id === id)?.label || id;
}

function readinessFor(app: App, subjectId: string): Readiness {
  const ids = idsFor(subjectId);
  const koIds = koIdsFor(subjectId);
  const marks = activeRagMarks(app);
  let ragTotal = 0;
  let ragGreen = 0;
  let ragRed = 0;
  let ragAmber = 0;
  for (const sheet of ragSubjects(app)) {
    if (!ids.includes(sheet.subjectId)) continue;
    for (const paper of sheet.papers) {
      for (const topic of paper.topics) {
        for (const sub of topic.subtopics) {
          ragTotal += 1;
          const status = markFor(marks, sheet.subjectId, sub.id)?.status || 'untested';
          if (status === 'green') ragGreen += 1;
          else if (status === 'red') ragRed += 1;
          else if (status === 'amber') ragAmber += 1;
        }
      }
    }
  }
  const ragRated = ragGreen + ragRed + ragAmber;
  const ragScore = ragRated > 0 ? ragGreen / ragRated : null;

  const entries = KNOWLEDGE.filter((e) => koIds.includes(e.subjectId));
  const checks = loadCoverChecks().filter((c) => koIds.includes(c.subjectId));
  const checkPoints = checks.reduce((n, c) => n + c.totalPoints, 0);
  const checkGot = checks.reduce((n, c) => n + (c.totalPoints - c.missedPoints), 0);
  const coverScore = checkPoints > 0 ? checkGot / checkPoints : null;

  const attempts = loadHistory().filter((h) => ids.includes(h.subjectId));
  const practiceGained = attempts.reduce((n, h) => n + h.gained, 0);
  const practiceMax = attempts.reduce((n, h) => n + h.total, 0);
  const practiceScore = practiceMax > 0 ? practiceGained / practiceMax : null;
  const uniquePractised = new Set(attempts.flatMap((h) => h.questions.map((q) => q.qid))).size;
  const practicePool = PAPER_QUESTIONS.filter((q) => ids.includes(q.subjectId) && !isCourseworkSubject(q.subjectId) && questionAllowedForProfile(q, app.ws.profile)).length;

  const mocks = loadMocks().filter((m) => ids.includes(m.subjectId));
  const mockGained = mocks.reduce((n, m) => n + m.score, 0);
  const mockMax = mocks.reduce((n, m) => n + m.total, 0);
  const mockScore = mockMax > 0 ? mockGained / mockMax : null;

  const mistakes = loadMistakes().filter((m) => ids.includes(m.subjectId));
  const now = Date.now();
  const mistakesOpen = mistakes.filter((m) => !m.resolved).length;
  const mistakesDue = mistakes.filter((m) => !m.resolved && m.dueAt <= now).length;

  const parts: { weight: number; value: number }[] = [];
  if (ragScore !== null) parts.push({ weight: 0.35, value: ragScore });
  if (coverScore !== null) parts.push({ weight: 0.15, value: coverScore });
  if (practiceScore !== null) parts.push({ weight: 0.3, value: practiceScore });
  if (mockScore !== null) parts.push({ weight: 0.2, value: mockScore });
  const weightSum = parts.reduce((n, p) => n + p.weight, 0);
  const evidence = (ragRated > 0 ? 1 : 0) + (checks.length > 0 ? 1 : 0) + (attempts.length > 0 ? 1 : 0) + (mocks.length > 0 ? 1 : 0);
  let overall = weightSum > 0 ? parts.reduce((n, p) => n + p.value * p.weight, 0) / weightSum : 0;
  // Small penalty for unresolved mistakes so the score reflects current gaps.
  if (mistakesOpen > 0 && overall > 0) overall = Math.max(0, overall - Math.min(0.15, mistakesOpen * 0.015));
  const pct = Math.round(overall * 100);
  const label = pct >= 80 ? 'Strong' : pct >= 60 ? 'On track' : pct >= 40 ? 'Building' : pct > 0 ? 'Starting' : 'No data yet';
  return {
    subjectId, overall: pct, evidence, ragScore, ragRated, ragTotal, ragGreen, ragRed,
    coverScore, coverCount: new Set(checks.map((c) => c.entryId)).size, coverTotal: entries.length,
    practiceScore, practiceCount: attempts.length, practiceGained, practiceMax, uniquePractised, practicePool,
    mockScore, mockCount: mocks.length, mistakesOpen, mistakesDue, label,
  };
}

function bar(label: string, value: number | null, detail: string): string {
  const pct = value === null ? 0 : Math.round(value * 100);
  return `<div class="ready-part">
    <div class="ready-part-head"><span>${esc(label)}</span><b>${value === null ? '—' : `${pct}%`}</b></div>
    <div class="ready-bar"><span style="width:${pct}%"></span></div>
    <small>${esc(detail)}</small>
  </div>`;
}

function profilePaperSubjects(app: App): string[] {
  return Array.from(new Set(subjectIds(app.ws.profile)));
}

function subjectFilterChips(app: App): string {
  const subjects = profilePaperSubjects(app);
  const current = app.ui.progress.subjectId;
  return `<div class="progress-subjects" role="tablist" aria-label="Filter progress by subject">
    <button type="button" class="chip ${current === 'all' ? 'is-active' : ''}" data-action="progress-subject" data-id="all" aria-pressed="${current === 'all'}">All subjects</button>
    ${subjects.map((id) => `<button type="button" class="chip ${current === id ? 'is-active' : ''}" data-action="progress-subject" data-id="${esc(id)}" aria-pressed="${current === id}">${esc(subjectLabel(app, id))}</button>`).join('')}
  </div>`;
}

function overviewTab(app: App): string {
  const subjects = profilePaperSubjects(app);
  const all = subjects.map((id) => readinessFor(app, id));
  const filtered = app.ui.progress.subjectId === 'all' ? all : all.filter((r) => r.subjectId === app.ui.progress.subjectId);
  const totals = filtered.reduce((acc, r) => ({
    gained: acc.gained + r.practiceGained,
    max: acc.max + r.practiceMax,
    sessions: acc.sessions + r.practiceCount,
    unique: acc.unique + r.uniquePractised,
    pool: acc.pool + r.practicePool,
    mistakesOpen: acc.mistakesOpen + r.mistakesOpen,
    mistakesDue: acc.mistakesDue + r.mistakesDue,
    coverCount: acc.coverCount + r.coverCount,
    coverTotal: acc.coverTotal + r.coverTotal,
    mockCount: acc.mockCount + r.mockCount,
  }), { gained: 0, max: 0, sessions: 0, unique: 0, pool: 0, mistakesOpen: 0, mistakesDue: 0, coverCount: 0, coverTotal: 0, mockCount: 0 });
  const overall = filtered.length === 0 ? 0 : app.ui.progress.subjectId === 'all'
    ? readinessForSummary(all)
    : filtered[0].overall;
  const practicePct = totals.max > 0 ? Math.round((totals.gained / totals.max) * 100) : 0;
  const nextExam = loadExamPlan()
    .filter((e) => daysUntil(e.date) >= 0 && (app.ui.progress.subjectId === 'all' || e.subjectId === app.ui.progress.subjectId))
    .sort((a, b) => a.date.localeCompare(b.date))[0];
  const weakest = [...filtered].sort((a, b) => a.overall - b.overall)[0];
  return `
    <section class="ready-hero">
      <div class="ready-score" style="--pct:${overall}">
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <circle cx="60" cy="60" r="50" class="ready-ring-bg" />
          <circle cx="60" cy="60" r="50" class="ready-ring-fill" stroke-dasharray="314.16" stroke-dashoffset="${(314.16 * (1 - overall / 100)).toFixed(1)}" />
        </svg>
        <div class="ready-score-text"><strong>${overall}</strong><span>/ 100</span></div>
      </div>
      <div class="ready-hero-copy">
        <p class="eyebrow">Readiness</p>
        <h2>${overall >= 80 ? 'Strong and steady.' : overall >= 60 ? 'On track.' : overall >= 40 ? 'Building well.' : overall > 0 ? 'A good start.' : 'Start with one set.'}</h2>
        <p>Readiness combines RAG ratings, organiser checks, practice accuracy and mock scores. It shows where to revise next; it is not a predicted grade.</p>
        <div class="ready-hero-actions">
          <button type="button" class="btn btn-primary" data-action="go" data-route="papers">${icon('play')} Start practice</button>
          <button type="button" class="btn btn-secondary" data-action="progress-tab" data-tab="mistakes">${icon('list-checks')} Mistake bank${totals.mistakesDue ? ` (${totals.mistakesDue} due)` : ''}</button>
          <button type="button" class="btn btn-ghost" data-action="open-help" data-topic="progress">${icon('circle-help')} How this works</button>
        </div>
      </div>
    </section>

    <div class="ready-stats">
      <div><span class="ready-stat-icon">${icon('clipboard-check')}</span><strong>${totals.sessions}</strong><small>practice set${totals.sessions === 1 ? '' : 's'} finished</small></div>
      <div><span class="ready-stat-icon">${icon('target')}</span><strong>${practicePct}%</strong><small>practice accuracy (${totals.gained}/${totals.max} marks)</small></div>
      <div><span class="ready-stat-icon">${icon('book-open-check')}</span><strong>${totals.coverCount}<span>/${totals.coverTotal}</span></strong><small>organisers checked</small></div>
      <div><span class="ready-stat-icon">${icon('triangle-alert')}</span><strong>${totals.mistakesOpen}</strong><small>open mistakes${totals.mistakesDue ? ` · ${totals.mistakesDue} due now` : ''}</small></div>
    </div>

    <section class="ready-next">
      <h2>What to do next</h2>
      <div class="ready-next-grid">
        ${totals.mistakesDue > 0 ? `<button type="button" class="ready-next-card" data-action="progress-tab" data-tab="mistakes"><span class="ready-next-icon">${icon('rotate-ccw')}</span><strong>Clear ${plural(totals.mistakesDue, 'due mistake')}</strong><small>Retry them now. They move up the review ladder when correct.</small></button>` : `<button type="button" class="ready-next-card" data-action="go" data-route="papers"><span class="ready-next-icon">${icon('play')}</span><strong>Do a quick practice set</strong><small>Ten questions, weak topics first.</small></button>`}
        ${weakest ? `<button type="button" class="ready-next-card" data-action="progress-subject" data-id="${esc(weakest.subjectId)}"><span class="ready-next-icon">${icon('chart-column')}</span><strong>${esc(subjectLabel(app, weakest.subjectId))} is your lowest score</strong><small>${weakest.evidence === 0 ? 'No evidence yet. Rate some RAG rows or practise a set.' : `${weakest.overall}/100 · ${weakest.ragRed} red RAG rows · ${weakest.mistakesOpen} open mistakes`}</small></button>` : ''}
        ${totals.coverCount < totals.coverTotal ? `<button type="button" class="ready-next-card" data-action="go" data-route="knowledge"><span class="ready-next-icon">${icon('book-open-check')}</span><strong>Check an organiser from memory</strong><small>${totals.coverTotal - totals.coverCount} organiser${totals.coverTotal - totals.coverCount === 1 ? '' : 's'} not checked yet. Use Cover &amp; Check.</small></button>` : ''}
        ${nextExam ? `<button type="button" class="ready-next-card" data-action="progress-tab" data-tab="planner"><span class="ready-next-icon">${icon('calendar-days')}</span><strong>${esc(nextExam.title)} in ${plural(Math.max(0, daysUntil(nextExam.date)), 'day')}</strong><small>${esc(fmtShortDate(nextExam.date))}${nextExam.paper ? ` · ${esc(nextExam.paper)}` : ''}</small></button>` : `<button type="button" class="ready-next-card" data-action="progress-tab" data-tab="planner"><span class="ready-next-icon">${icon('calendar-days')}</span><strong>Add your exam dates</strong><small>Build a countdown and revision priorities for each paper.</small></button>`}
      </div>
    </section>

    <section class="ready-subjects">
      <div class="section-head"><div><h2 class="section-title">Readiness by subject</h2><p class="section-sub">Lowest first, so the next revision session is obvious.</p></div></div>
      <div class="ready-subject-grid">
        ${[...filtered].sort((a, b) => a.overall - b.overall || a.evidence - b.evidence).map((r) => {
          const name = subjectLabel(app, r.subjectId);
          const ragDetail = r.ragRated > 0 ? `${r.ragGreen}/${r.ragRated} rated subtopics green` : `${r.ragTotal} subtopics · none rated yet`;
          return `<article class="ready-subject-card">
            <header>
              <div><h3>${esc(name)}</h3><span class="ready-pill ready-pill-${r.overall >= 80 ? 'strong' : r.overall >= 60 ? 'track' : r.overall >= 40 ? 'building' : 'starting'}">${esc(r.label)}</span></div>
              <strong class="ready-subject-score">${r.overall}<small>/100</small></strong>
            </header>
            ${r.evidence === 0 ? `<p class="ready-empty-note">${icon('info')} No evidence yet. Rate a few RAG rows, finish a practice set or run Cover &amp; Check.</p>` : ''}
            <div class="ready-parts">
              ${bar('RAG confidence', r.ragScore, ragDetail)}
              ${bar('Cover & Check', r.coverScore, r.coverCount > 0 ? `${r.coverCount}/${r.coverTotal} organisers checked` : `${r.coverTotal} organisers · not checked yet`)}
              ${bar('Practice accuracy', r.practiceScore, r.practiceCount > 0 ? `${r.practiceCount} set${r.practiceCount === 1 ? '' : 's'} · ${r.practiceGained}/${r.practiceMax} marks` : 'No finished sets yet')}
              ${bar('Mock average', r.mockScore, r.mockCount > 0 ? `${r.mockCount} mock${r.mockCount === 1 ? '' : 's'} recorded` : 'No mocks recorded')}
            </div>
            <footer>
              <span>${icon('list-checks')} ${r.mistakesOpen} open mistake${r.mistakesOpen === 1 ? '' : 's'}</span>
              <span>${icon('layers')} ${r.uniquePractised}/${r.practicePool} questions practised</span>
              <button type="button" class="link-btn small" data-action="progress-subject" data-id="${esc(r.subjectId)}">Focus</button>
            </footer>
          </article>`;
        }).join('')}
      </div>
    </section>`;
}

function readinessForSummary(list: Readiness[]): number {
  const withEvidence = list.filter((r) => r.evidence > 0);
  if (withEvidence.length === 0) return 0;
  return Math.round(withEvidence.reduce((n, r) => n + r.overall, 0) / withEvidence.length);
}

const REASONS: { value: MistakeReason; label: string }[] = [
  { value: 'knowledge', label: 'I did not know it' },
  { value: 'method', label: 'I knew it but used the wrong method' },
  { value: 'wording', label: 'I did not say it precisely enough' },
  { value: 'timing', label: 'I ran out of time' },
  { value: 'careless', label: 'I made a careless slip' },
  { value: 'other', label: 'Other' },
];

function mistakesTab(app: App): string {
  const p = app.ui.progress;
  const profileIds = subjectIds(app.ws.profile);
  const subjectOptions = profileIds.map((id) => `<option value="${esc(id)}" ${p.mistakeDraft.subjectId === id ? 'selected' : ''}>${esc(subjectLabel(app, id))}</option>`).join('');
  const all = loadMistakes();
  const now = Date.now();
  const filterSubject = p.subjectId === 'all' ? all : all.filter((m) => idsFor(p.subjectId).includes(m.subjectId));
  const shown = filterSubject
    .filter((m) => p.mistakeFilter === 'resolved' ? m.resolved : p.mistakeFilter === 'due' ? !m.resolved && m.dueAt <= now : !m.resolved)
    .sort((a, b) => Number(a.resolved) - Number(b.resolved) || a.dueAt - b.dueAt || b.createdAt - a.createdAt);
  const counts = {
    due: filterSubject.filter((m) => !m.resolved && m.dueAt <= now).length,
    open: filterSubject.filter((m) => !m.resolved).length,
    resolved: filterSubject.filter((m) => m.resolved).length,
  };
  return `
    <div class="progress-toolbar">
      <div class="seg-tabs" role="tablist" aria-label="Mistake filter">
        ${(['due', 'open', 'resolved'] as const).map((f) => `<button type="button" role="tab" aria-selected="${p.mistakeFilter === f}" class="seg-tab ${p.mistakeFilter === f ? 'is-active' : ''}" data-action="mistake-filter" data-filter="${f}">${f === 'due' ? 'Due now' : f === 'open' ? 'Open' : 'Resolved'} <b>${counts[f]}</b></button>`).join('')}
      </div>
      <div class="progress-toolbar-actions">
        <button type="button" class="btn btn-secondary btn-sm" data-action="mistake-form-toggle">${icon('plus')} Add from a mock</button>
        <button type="button" class="btn btn-primary btn-sm" data-action="go" data-route="papers">${icon('play')} Practise</button>
      </div>
    </div>
    ${p.showMistakeForm ? `<form class="progress-form" data-form="mistake-add">
      <h3>Add a mistake from your own paper</h3>
      <div class="form-grid-2">
        <label class="field"><span class="field-label">Subject</span><select class="select" name="subjectId">${subjectOptions}</select></label>
        <label class="field"><span class="field-label">Topic</span><input class="input" type="text" name="topic" placeholder="e.g. Ratio and proportion" maxlength="120" /></label>
        <label class="field form-span-2"><span class="field-label">Question or what went wrong</span><textarea class="textarea" name="question" rows="2" placeholder="Paste the question or describe the mistake…" required></textarea></label>
        <label class="field"><span class="field-label">Marks available</span><input class="input" type="number" name="marks" min="1" max="50" value="2" /></label>
        <label class="field"><span class="field-label">Why did you lose marks?</span><select class="select" name="reason">${REASONS.map((r) => `<option value="${r.value}" ${p.mistakeDraft.reason === r.value ? 'selected' : ''}>${esc(r.label)}</option>`).join('')}</select></label>
        <label class="field form-span-2"><span class="field-label">Missed mark-scheme points <small>One per line · optional</small></span><textarea class="textarea" name="scheme" rows="2" placeholder="What the mark scheme wanted…"></textarea></label>
      </div>
      <div class="form-actions">
        <button type="submit" class="btn btn-primary">${icon('check')} Add to mistake bank</button>
        <button type="button" class="btn btn-ghost" data-action="mistake-form-toggle">Cancel</button>
      </div>
    </form>` : ''}
    ${shown.length === 0 ? `<div class="empty-state compact">${icon('list-checks')}<h3>${p.mistakeFilter === 'resolved' ? 'No resolved mistakes yet' : p.mistakeFilter === 'due' ? 'Nothing due right now' : 'No open mistakes'}</h3><p>${filterSubject.length === 0 ? 'Finish a practice set, or add a mistake from a paper you marked yourself.' : 'Try another filter or come back after your next practice set.'}</p><button type="button" class="btn btn-primary" data-action="go" data-route="papers">${icon('play')} Start practice</button></div>` : `<div class="mistake-list">
      ${shown.map((m) => mistakeCard(app, m))}
    </div>`}
  `;
}

function mistakeCard(app: App, m: MistakeItem): string {
  const now = Date.now();
  const days = Math.ceil((m.dueAt - now) / 86400000);
  const dueText = m.resolved ? 'Resolved' : m.dueAt <= now ? 'Due now' : days <= 1 ? 'Due tomorrow' : `Due in ${days} days`;
  const dueTone = m.resolved ? 'resolved' : m.dueAt <= now ? 'due' : 'later';
  const hasQuestion = Boolean(m.questionId);
  const reasonLabel = REASONS.find((r) => r.value === m.reason)?.label || m.reason;
  return `<article class="mistake-card ${m.resolved ? 'is-resolved' : ''}">
    <header class="mistake-head">
      <div class="mistake-badges">
        <span class="pq-badge">${esc(subjectLabel(app, m.subjectId))}</span>
        <span class="pq-badge">${esc(m.topic)}</span>
        <span class="mistake-due mistake-due-${dueTone}">${esc(dueText)}</span>
        ${m.source === 'manual' ? '<span class="pq-badge">Manual</span>' : ''}
      </div>
      <span class="mistake-marks">${m.marks} mark${m.marks === 1 ? '' : 's'}</span>
    </header>
    <p class="mistake-question">${esc(m.question)}</p>
    ${m.missedPoints.length ? `<details class="mistake-scheme" ${m.resolved ? '' : 'open'}><summary>Missed mark-scheme points (${m.missedPoints.length})</summary><ul>${m.missedPoints.map((p) => `<li>${esc(p)}</li>`).join('')}</ul></details>` : ''}
    ${m.answer.trim() ? `<details class="mistake-scheme"><summary>Your original answer</summary><p>${esc(m.answer)}</p></details>` : ''}
    <div class="mistake-meta">
      <span>${icon('lightbulb')} ${esc(reasonLabel)}</span>
      <span>${icon('history')} ${m.attempts} attempt${m.attempts === 1 ? '' : 's'}</span>
    </div>
    ${!m.resolved ? `<div class="mistake-ladder" aria-label="Review stage ${m.stage + 1} of ${MISTAKE_INTERVALS_DAYS.length}">
      ${MISTAKE_INTERVALS_DAYS.map((interval, i) => `<span class="mistake-step ${i <= m.stage ? 'is-done' : ''} ${i === m.stage ? 'is-current' : ''}">${interval}d</span>`).join('')}
      <small>${m.stage >= MISTAKE_INTERVALS_DAYS.length - 1 ? 'Resolve on the next correct retry.' : 'Retry correctly to move one step up.'}</small>
    </div>` : ''}
    <div class="mistake-actions">
      ${!m.resolved && hasQuestion ? `<button type="button" class="btn btn-primary btn-sm" data-action="mistake-retry" data-id="${esc(m.id)}">${icon('rotate-ccw')} Retry question</button>` : ''}
      <button type="button" class="btn btn-secondary btn-sm" data-action="mistake-resolve" data-id="${esc(m.id)}">${icon(m.resolved ? 'rotate-ccw' : 'check')} ${m.resolved ? 'Reopen' : 'Mark resolved'}</button>
      <button type="button" class="btn btn-ghost btn-sm" data-action="mistake-delete" data-id="${esc(m.id)}">${icon('trash-2')} Delete</button>
    </div>
  </article>`;
}

function mocksTab(app: App): string {
  const p = app.ui.progress;
  const profileIds = subjectIds(app.ws.profile);
  const subjectOptions = profileIds.map((id) => `<option value="${esc(id)}" ${p.mockDraft.subjectId === id ? 'selected' : ''}>${esc(subjectLabel(app, id))}</option>`).join('');
  const mocks = loadMocks()
    .filter((m) => p.subjectId === 'all' || idsFor(p.subjectId).includes(m.subjectId))
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
  const lostByTopic = new Map<string, { lost: number; total: number; count: number }>();
  mocks.forEach((m) => m.rows.forEach((row) => {
    const key = row.topic.trim();
    if (!key) return;
    const prev = lostByTopic.get(key) || { lost: 0, total: 0, count: 0 };
    prev.lost += Math.max(0, row.lost);
    prev.total += row.total ?? row.lost;
    prev.count += 1;
    lostByTopic.set(key, prev);
  }));
  const weakTopics = Array.from(lostByTopic.entries()).sort((a, b) => b[1].lost - a[1].lost).slice(0, 6);
  const avgPct = mocks.reduce((n, m) => n + m.total, 0) > 0
    ? Math.round((mocks.reduce((n, m) => n + m.score, 0) / mocks.reduce((n, m) => n + m.total, 0)) * 100)
    : null;
  return `
    <div class="progress-toolbar">
      <div><h2 class="progress-tab-title">Mock analysis</h2><p class="section-sub">${mocks.length > 0 ? `${plural(mocks.length, 'mock')} recorded${avgPct !== null ? ` · average ${avgPct}%` : ''}` : 'Record your mock scores and see where the marks went.'}</p></div>
      <div class="progress-toolbar-actions">
        <button type="button" class="btn btn-primary btn-sm" data-action="mock-form-toggle">${icon('plus')} Add mock result</button>
      </div>
    </div>
    ${p.showMockForm ? `<form class="progress-form" data-form="mock-add">
      <h3>Add a mock result</h3>
      <div class="form-grid-2">
        <label class="field"><span class="field-label">Subject</span><select class="select" name="subjectId" required>${subjectOptions}</select></label>
        <label class="field"><span class="field-label">Mock title</span><input class="input" type="text" name="title" placeholder="e.g. November mock Paper 1" maxlength="120" required /></label>
        <label class="field"><span class="field-label">Date</span><input class="input" type="date" name="date" value="${esc(p.mockDraft.date || new Date().toISOString().slice(0, 10))}" /></label>
        <div class="form-grid-2 form-span-2">
          <label class="field"><span class="field-label">Your score</span><input class="input" type="number" name="score" min="0" step="1" placeholder="e.g. 54" required /></label>
          <label class="field"><span class="field-label">Out of</span><input class="input" type="number" name="total" min="1" step="1" placeholder="e.g. 80" required /></label>
        </div>
        <label class="field form-span-2"><span class="field-label">Where did you lose marks? <small>One topic per line · optional</small></span><textarea class="textarea" name="rowsText" rows="4" placeholder="Algebra | 4 | sign errors&#10;Ratio | 3 |&#10;Probability | 2 / 6 | tree diagrams"></textarea></label>
      </div>
      <p class="field-help">Use <code>topic | lost marks | reason</code> or <code>topic | score / total | reason</code> on each line. You can leave the reasons blank.</p>
      <div class="form-actions">
        <button type="submit" class="btn btn-primary">${icon('check')} Save mock analysis</button>
        <button type="button" class="btn btn-ghost" data-action="mock-form-toggle">Cancel</button>
      </div>
    </form>` : ''}
    ${mocks.length === 0 ? `<div class="empty-state compact">${icon('chart-column')}<h3>No mock results yet</h3><p>Add a mock score to see an average, a grade estimate and your weakest topics.</p><button type="button" class="btn btn-primary" data-action="mock-form-toggle">${icon('plus')} Add mock result</button></div>` : `
      ${weakTopics.length ? `<section class="weak-topics-panel">
        <h3>Weakest topics across your mocks</h3>
        <div class="weak-topics-grid">
          ${weakTopics.map(([topic, data]) => `<div class="weak-topic-card"><strong>${esc(topic)}</strong><span>${data.lost} mark${data.lost === 1 ? '' : 's'} lost · ${data.count} mock${data.count === 1 ? '' : 's'}</span><div class="weak-topic-bar"><span style="width:${Math.min(100, Math.round((data.lost / Math.max(1, weakTopics[0][1].lost)) * 100))}%"></span></div></div>`).join('')}
        </div>
      </section>` : ''}
      <div class="mock-list">
        ${mocks.map((m) => mockCard(app, m)).join('')}
      </div>`}
  `;
}

function mockCard(app: App, m: MockRecord): string {
  const pct = m.total > 0 ? Math.round((m.score / m.total) * 100) : 0;
  const rows = [...m.rows].sort((a, b) => b.lost - a.lost);
  const maxLost = Math.max(1, ...rows.map((r) => r.lost));
  return `<article class="mock-card">
    <header class="mock-head">
      <div>
        <div class="mock-badges"><span class="pq-badge">${esc(subjectLabel(app, m.subjectId))}</span><span class="pq-badge">${esc(fmtShortDate(m.date))}</span></div>
        <h3>${esc(m.title)}</h3>
      </div>
      <div class="mock-score">
        <strong>${pct}%</strong>
        <span>${m.score}/${m.total} · ${esc(gradeLabel(pct))} <small>indicative</small></span>
      </div>
    </header>
    <div class="pq-result-bar"><span style="width:${pct}%"></span></div>
    ${rows.length > 0 ? `<div class="mock-rows">
      <h4>Marks lost by topic</h4>
      <ul>${rows.map((row) => `<li>
        <span class="mock-row-topic">${esc(row.topic)}${row.reason ? `<small>${esc(row.reason)}</small>` : ''}</span>
        <span class="mock-row-bar"><span style="width:${Math.round((row.lost / maxLost) * 100)}%"></span></span>
        <b>−${row.lost}${row.total ? `<small>/${row.total}</small>` : ''}</b>
      </li>`).join('')}</ul>
    </div>` : `<p class="mock-no-rows">${icon('info')} Add topics you lost marks on next time to see a topic breakdown.</p>`}
    <div class="mock-actions">
      <button type="button" class="btn btn-secondary btn-sm" data-action="mock-practise" data-id="${esc(m.id)}">${icon('play')} Practise this subject</button>
      <button type="button" class="btn btn-ghost btn-sm" data-action="mock-delete" data-id="${esc(m.id)}">${icon('trash-2')} Delete</button>
    </div>
  </article>`;
}

function plannerTab(app: App): string {
  const p = app.ui.progress;
  const profileIds = subjectIds(app.ws.profile);
  const subjectOptions = profileIds.map((id) => `<option value="${esc(id)}" ${p.planDraft.subjectId === id ? 'selected' : ''}>${esc(subjectLabel(app, id))}</option>`).join('');
  const exams = loadExamPlan().filter((e) => p.subjectId === 'all' || idsFor(p.subjectId).includes(e.subjectId)).sort((a, b) => a.date.localeCompare(b.date));
  const today = new Date();
  return `
    <div class="progress-toolbar">
      <div><h2 class="progress-tab-title">Exam coverage planner</h2><p class="section-sub">Add every exam date. Each card shows the countdown and what to revise first.</p></div>
      <div class="progress-toolbar-actions">
        <button type="button" class="btn btn-primary btn-sm" data-action="plan-form-toggle">${icon('plus')} Add exam</button>
      </div>
    </div>
    ${p.showPlanForm ? `<form class="progress-form" data-form="plan-add">
      <h3>Add an exam</h3>
      <div class="form-grid-2">
        <label class="field"><span class="field-label">Subject</span><select class="select" name="subjectId" required>${subjectOptions}</select></label>
        <label class="field"><span class="field-label">Exam date</span><input class="input" type="date" name="date" min="${localDateISO()}" required /></label>
        <label class="field"><span class="field-label">Title <small>Optional</small></span><input class="input" type="text" name="title" placeholder="e.g. Maths Paper 1" maxlength="120" /></label>
        <label class="field"><span class="field-label">Paper / component <small>Optional</small></span><input class="input" type="text" name="paper" placeholder="e.g. Paper 1 · Higher" maxlength="80" /></label>
      </div>
      <div class="form-actions">
        <button type="submit" class="btn btn-primary">${icon('check')} Add to planner</button>
        <button type="button" class="btn btn-ghost" data-action="plan-form-toggle">Cancel</button>
      </div>
    </form>` : ''}
    ${exams.length === 0 ? `<div class="empty-state compact">${icon('calendar-days')}<h3>No exams in your plan yet</h3><p>Add your first exam date. The planner then shows how many days are left and which topics need attention first.</p><button type="button" class="btn btn-primary" data-action="plan-form-toggle">${icon('plus')} Add exam</button></div>` : `<div class="exam-plan-list">
      ${exams.map((exam) => examCard(app, exam, today)).join('')}
    </div>`}
  `;
}

function localDateISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function examCard(app: App, exam: ExamEntry, today: Date): string {
  const days = daysUntil(exam.date, today);
  const urgency = days < 0 ? 'past' : days <= 7 ? 'soon' : days <= 21 ? 'near' : 'later';
  const ids = idsFor(exam.subjectId);
  const marks = activeRagMarks(app);
  const redTopics: string[] = [];
  const amberTopics: string[] = [];
  const untestedTopics: string[] = [];
  for (const sheet of ragSubjects(app)) {
    if (!ids.includes(sheet.subjectId)) continue;
    for (const paper of sheet.papers) {
      for (const topic of paper.topics) {
        let hasRed = false;
        let hasAmber = false;
        let hasUntested = false;
        for (const sub of topic.subtopics) {
          const status = markFor(marks, sheet.subjectId, sub.id)?.status || 'untested';
          if (status === 'red') hasRed = true;
          else if (status === 'amber') hasAmber = true;
          else if (status === 'untested') hasUntested = true;
        }
        if (hasRed) redTopics.push(topic.title);
        else if (hasAmber) amberTopics.push(topic.title);
        else if (hasUntested) untestedTopics.push(topic.title);
      }
    }
  }
  const mistakes = loadMistakes().filter((m) => !m.resolved && ids.includes(m.subjectId));
  const mistakeTopics = Array.from(new Set(mistakes.map((m) => m.topic))).slice(0, 4);
  const focusTopics = [
    ...redTopics.map((t) => ({ t, tone: 'red' })),
    ...mistakeTopics.filter((t) => !redTopics.includes(t)).map((t) => ({ t, tone: 'mistake' })),
    ...amberTopics.map((t) => ({ t, tone: 'amber' })),
  ].slice(0, 7);
  const fallback = untestedTopics.slice(0, 5).map((t) => ({ t, tone: 'untested' }));
  const shownTopics = focusTopics.length > 0 ? focusTopics : fallback;
  const pct = days <= 0 ? 100 : Math.max(0, Math.min(100, Math.round(100 - (days / 60) * 100)));
  return `<article class="exam-card exam-${urgency}">
    <div class="exam-date-block">
      <strong>${days < 0 ? 'Past' : days}</strong>
      <span>${days < 0 ? 'exam' : days === 1 ? 'day left' : 'days left'}</span>
      <small>${esc(fmtShortDate(exam.date))}</small>
    </div>
    <div class="exam-main">
      <header>
        <div>
          <h3>${esc(exam.title)}</h3>
          <p>${esc(subjectLabel(app, exam.subjectId))}${exam.paper ? ` · ${esc(exam.paper)}` : ''}</p>
        </div>
        <div class="exam-actions">
          <button type="button" class="btn btn-secondary btn-sm" data-action="plan-practise" data-id="${esc(exam.id)}">${icon('play')} Practise</button>
          <button type="button" class="icon-btn subtle" data-action="plan-delete" data-id="${esc(exam.id)}" aria-label="Remove exam">${icon('trash-2')}</button>
        </div>
      </header>
      <div class="exam-timeline"><span style="width:${pct}%"></span></div>
      ${shownTopics.length ? `<div class="exam-focus">
        <span class="exam-focus-label">${icon('target')} Revise first</span>
        <div class="exam-focus-chips">
          ${shownTopics.map((x) => `<span class="exam-chip exam-chip-${x.tone}">${esc(x.t)}${x.tone === 'red' ? ' · red' : x.tone === 'amber' ? ' · amber' : x.tone === 'mistake' ? ' · mistake' : ''}</span>`).join('')}
        </div>
      </div>` : `<p class="exam-clear">${icon('circle-check')} No red or amber topics yet. Rate your RAG tracker or finish a practice set to build a priority list.</p>`}
      <footer>
        <span>${icon('list-checks')} ${mistakes.length} open mistake${mistakes.length === 1 ? '' : 's'}${redTopics.length ? ` · ${redTopics.length} red topic${redTopics.length === 1 ? '' : 's'}` : ''}</span>
        <button type="button" class="link-btn small" data-action="go" data-route="knowledge">Open organisers ${icon('arrow-right')}</button>
        <button type="button" class="link-btn small" data-action="progress-tab" data-tab="mistakes">Mistake bank ${icon('arrow-right')}</button>
      </footer>
    </div>
  </article>`;
}

// ----------------------------- target grade tracker -----------------------------

const TARGET_BENCHMARK_NOTE = 'Benchmarks are a simple study guide — the share of RAG rows that are green, and your average practice and mock percentage. They are not exam-board grade boundaries and Keystone never predicts a grade.';

function stripTags(html: string): string {
  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

function truncateText(text: string, max: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
}

function targetEvClass(pct: number | null, bench: number | null): string {
  if (pct === null || bench === null) return 'is-empty';
  return pct >= bench ? 'is-met' : 'is-below';
}

function targetCard(app: App, subjectId: string, target: number | null): string {
  const r = readinessFor(app, subjectId);
  const label = subjectLabel(app, subjectId);
  const bench = target !== null ? targetBenchmark(target) : null;
  const ragPct = r.ragRated > 0 ? Math.round((r.ragGreen / r.ragRated) * 100) : null;
  const pracPct = r.practiceCount > 0 && r.practiceScore !== null ? Math.round(r.practiceScore * 100) : null;
  const mockPct = r.mockCount > 0 && r.mockScore !== null ? Math.round(r.mockScore * 100) : null;
  const ragW = (n: number) => (r.ragRated > 0 ? Math.round((n / r.ragRated) * 100) : 0);
  const ragAmber = Math.max(0, r.ragRated - r.ragGreen - r.ragRed);
  const cb = isColourBlindMode();
  const ragBar = r.ragRated > 0
    ? `<span class="target-ragbar" aria-hidden="true"><span class="tr-g" style="width:${ragW(r.ragGreen)}%"></span><span class="tr-a" style="width:${ragW(ragAmber)}%"></span><span class="tr-r" style="width:${ragW(r.ragRed)}%"></span></span>${cb ? `<span class="target-ragkey" aria-hidden="true"><b class="tr-r">R ${r.ragRed}</b><b class="tr-a">A ${ragAmber}</b><b class="tr-g">G ${r.ragGreen}</b></span>` : ''}`
    : '';
  const tile = (name: string, pct: number | null, value: string, detail: string, bar = '') => `<div class="target-ev ${target !== null ? targetEvClass(pct, bench) : ''}">
      <span class="target-ev-label">${esc(name)}</span>
      <strong>${esc(value)}</strong>
      <small>${esc(detail)}</small>${bar}
    </div>`;

  const evidence: string[] = [];
  const gaps: string[] = [];
  let anyEvidence = false;
  if (target !== null && bench !== null) {
    if (r.ragRated > 0 && ragPct !== null) {
      anyEvidence = true;
      evidence.push(`RAG: ${r.ragGreen} of ${r.ragRated} rated rows green (${ragPct}%)${r.ragRed ? `, ${r.ragRed} red` : ''}.`);
      if (ragPct < bench) gaps.push(`RAG: ${r.ragGreen} of ${r.ragRated} rated rows are green (${ragPct}%). Turn amber and red rows green — the Grade ${target} benchmark is ${bench}% green.`);
    }
    if (r.practiceCount > 0 && pracPct !== null) {
      anyEvidence = true;
      evidence.push(`Practice: ${pracPct}% average across ${plural(r.practiceCount, 'set')}.`);
      if (pracPct < bench) gaps.push(`Practice is ${bench - pracPct} points below the Grade ${target} benchmark (${bench}%). ${pracPct}% across ${plural(r.practiceCount, 'set')} so far.`);
    }
    if (r.mockCount > 0 && mockPct !== null) {
      anyEvidence = true;
      evidence.push(`Mocks: ${mockPct}% average across ${plural(r.mockCount, 'mock')}.`);
      if (mockPct < bench) gaps.push(`Mocks are ${bench - mockPct} points below the Grade ${target} benchmark (${bench}%). ${mockPct}% across ${plural(r.mockCount, 'mock')} so far.`);
    }
  }

  let gapHtml: string;
  if (target === null || bench === null) {
    gapHtml = `<div class="target-gap is-empty">${icon('target')}<div class="target-gap-copy"><p>Set a target grade above. Keystone will lay out your RAG marks, practice scores and mocks against a simple study benchmark. It never guesses a grade.</p></div></div>`;
  } else if (!anyEvidence) {
    gapHtml = `<div class="target-gap is-empty">${icon('info')}<div class="target-gap-copy"><p><strong>No evidence yet for Grade ${target}.</strong> Rate a few topics on the RAG tracker or finish a practice set in ${esc(label)} and the gap will appear here.</p></div></div>`;
  } else if (gaps.length === 0) {
    const next = r.mistakesOpen > 0 ? `Keep it fresh: clear your ${plural(r.mistakesOpen, 'open mistake')} and do a timed practice set.` : 'Keep it fresh with a timed practice set and regular Smart Mix reviews.';
    gapHtml = `<div class="target-gap is-good">${icon('circle-check')}<div class="target-gap-copy"><p><strong>Evidence is at or above the Grade ${target} benchmark.</strong> ${esc(evidence.join(' '))} ${esc(next)}</p></div></div>`;
  } else {
    const next = r.practiceCount === 0
      ? 'Do a practice set in this subject to add a score.'
      : r.mistakesOpen > 0
        ? `Clear your ${plural(r.mistakesOpen, 'open mistake')} for this subject, then try another practice set.`
        : ragPct !== null && bench !== null && ragPct < bench
          ? 'Start with your red RAG rows, then turn amber rows green.'
          : 'Do one more practice set and retry the questions you missed.';
    gapHtml = `<div class="target-gap is-below">${icon('target')}<div class="target-gap-copy"><p><strong>Gap to close for Grade ${target}.</strong></p><ul class="target-steps">${gaps.map((g) => `<li>${esc(g)}</li>`).join('')}</ul><p><strong>Next step:</strong> ${esc(next)}</p></div></div>`;
  }

  const selectId = `target-select-${subjectId}`;
  return `<article class="target-card ${target !== null ? 'has-target' : ''}">
    <header class="target-head">
      <div class="target-title-wrap">
        <h3>${esc(label)}</h3>
        <span class="target-badge">${icon('target')} ${target !== null ? `Target · Grade ${target}` : 'No target yet'}</span>
      </div>
      <form class="target-form" data-form="target-set">
        <input type="hidden" name="subjectId" value="${esc(subjectId)}" />
        <label class="sr-only" for="${esc(selectId)}">Target grade for ${esc(label)}</label>
        <select id="${esc(selectId)}" class="select" name="grade">
          <option value="" ${target === null ? 'selected' : ''}>No target</option>
          ${TARGET_GRADES.map((g) => `<option value="${g}" ${target === g ? 'selected' : ''}>Grade ${g}</option>`).join('')}
        </select>
        <button type="submit" class="btn btn-secondary btn-sm">${icon('check')} ${target !== null ? 'Update' : 'Set target'}</button>
      </form>
    </header>
    <div class="target-evidence">
      ${ragPct === null
        ? tile('RAG tracker', null, 'No ratings yet', 'Mark topics on the RAG tracker')
        : tile('RAG tracker', ragPct, `${r.ragGreen}/${r.ragRated} green`, `${ragPct}% of rated rows${r.ragRed ? ` · ${r.ragRed} red` : ''}`, ragBar)}
      ${pracPct === null
        ? tile('Practice', null, 'No sets yet', 'Finish a practice set')
        : tile('Practice', pracPct, `${pracPct}%`, `${plural(r.practiceCount, 'set')} · ${r.practiceGained}/${r.practiceMax} marks`)}
      ${mockPct === null
        ? tile('Mocks', null, 'No mocks yet', 'Add a mock score in Mock analysis')
        : tile('Mocks', mockPct, `${mockPct}%`, `${plural(r.mockCount, 'mock')} recorded`)}
    </div>
    ${gapHtml}
    <div class="target-foot">
      <button type="button" class="btn btn-secondary btn-sm" data-action="go" data-route="rag">${icon('chart-column')} RAG tracker</button>
      <button type="button" class="btn btn-ghost btn-sm" data-action="go" data-route="papers">${icon('clipboard-check')} Practise</button>
      ${r.mistakesOpen > 0 ? `<button type="button" class="btn btn-ghost btn-sm" data-action="progress-tab" data-tab="mistakes">${icon('rotate-ccw')} ${plural(r.mistakesOpen, 'mistake')} to fix</button>` : ''}
    </div>
    ${target !== null && bench !== null ? `<p class="target-note">${icon('info')} Grade ${target} study benchmark: about ${bench}% on practice and mocks, and ${bench}% of rated topics green. Not a predicted grade.</p>` : ''}
  </article>`;
}

function targetsTab(app: App): string {
  const allSubjects = profilePaperSubjects(app);
  const subjects = app.ui.progress.subjectId === 'all' ? allSubjects : allSubjects.filter((id) => id === app.ui.progress.subjectId);
  const targets = loadTargets();
  const setCount = allSubjects.filter((id) => targets[id]).length;
  return `<div class="st-targets">
    <section class="st-intro">
      <span class="st-intro-icon">${icon('target')}</span>
      <div class="st-intro-copy">
        <h2>Target grade tracker</h2>
        <p>Set the grade you are aiming for in each subject, for example “Grade 6 in Maths”. Keystone shows your RAG marks, practice scores and mocks beside it and names the gap to close. ${esc(TARGET_BENCHMARK_NOTE)}</p>
      </div>
      <span class="st-intro-pill">${setCount} of ${plural(allSubjects.length, 'subject')} with a target</span>
    </section>
    ${subjects.length === 0
      ? `<div class="st-empty"><h3>No subjects to show</h3><p>Pick a subject filter above or add subjects in Settings → Profile.</p></div>`
      : `<div class="targets-grid">${subjects.map((id) => targetCard(app, id, targets[id]?.grade ?? null)).join('')}</div>`}
  </div>`;
}

// ----------------------------- question timing report -----------------------------

/** Suggested exam pace: 1.2 minutes (72 seconds) per mark, with at least 45 seconds. */
const SECONDS_PER_MARK = 72;

function expectedSeconds(marks: number): number {
  return Math.max(45, Math.round(Math.max(1, marks) * SECONDS_PER_MARK));
}

function isSlowQuestion(seconds: number, marks: number): boolean {
  const expected = expectedSeconds(marks);
  return seconds >= Math.max(120, expected * 1.5);
}

function shortSeconds(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const rest = s % 60;
  return rest > 0 ? `${m}m ${rest}s` : `${m} min`;
}

function spokenSeconds(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  if (s < 60) return `${s} second${s === 1 ? '' : 's'}`;
  const m = Math.floor(s / 60);
  const rest = s % 60;
  if (rest === 0) return `${m} minute${m === 1 ? '' : 's'}`;
  return `${m} min ${rest} s`;
}

interface TimedQuestionRow {
  qid: string;
  marks: number;
  gained: number;
  seconds: number;
  at: number;
  subjectId: string;
  topic: string;
  text: string;
}

function timingTab(app: App): string {
  const filter = app.ui.progress.subjectId;
  const history = loadHistory().filter((h) => filter === 'all' || h.subjectId === filter);
  const rows: TimedQuestionRow[] = [];
  for (const h of history) {
    for (const q of h.questions || []) {
      if (typeof q.seconds !== 'number' || q.seconds <= 0) continue;
      const bank = findQuestion(q.qid);
      rows.push({
        qid: q.qid,
        marks: Math.max(1, q.total),
        gained: q.gained,
        seconds: Math.round(q.seconds),
        at: h.at,
        subjectId: h.subjectId,
        topic: bank?.topic || '',
        text: stripTags(bank?.question || q.qid),
      });
    }
  }
  rows.sort((a, b) => b.at - a.at);
  const totalQuestions = rows.length;
  const totalSeconds = rows.reduce((n, r) => n + r.seconds, 0);
  const totalMarks = rows.reduce((n, r) => n + r.marks, 0);
  const avgPerMark = totalMarks > 0 ? totalSeconds / totalMarks : null;
  const slowRows = rows
    .filter((r) => isSlowQuestion(r.seconds, r.marks))
    .sort((a, b) => b.seconds / expectedSeconds(b.marks) - a.seconds / expectedSeconds(a.marks));
  const dateLabel = (at: number) => new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  const timedAttempts = history
    .map((h) => {
      const timed = (h.questions || []).filter((q) => typeof q.seconds === 'number' && q.seconds > 0);
      if (timed.length === 0) return null;
      const secs = timed.reduce((n, q) => n + (q.seconds || 0), 0);
      const marks = timed.reduce((n, q) => n + Math.max(1, q.total), 0);
      const slow = timed.filter((q) => isSlowQuestion(q.seconds || 0, q.total)).length;
      return { h, timedCount: timed.length, secs, marks, slow };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)
    .slice(0, 5);
  const oldAttempts = history
    .filter((h) => (h.seconds || 0) > 0 && !(h.questions || []).some((q) => typeof q.seconds === 'number' && q.seconds > 0))
    .slice(0, 5);

  const intro = `<section class="st-intro">
    <span class="st-intro-icon">${icon('timer')}</span>
    <div class="st-intro-copy">
      <h2>Question timing report</h2>
      <p>See how long you spent on each practice question and get a warning when one took far too long. Running out of time is one of the most common ways to lose easy marks. Keystone times each question automatically while you practise, from the moment it opens until you move on or finish the set.</p>
    </div>
    <span class="st-intro-pill">${totalQuestions > 0 ? `${plural(totalQuestions, 'timed question')}` : 'No timing yet'}</span>
  </section>`;

  if (totalQuestions === 0) {
    return `<div class="st-timing">
      ${intro}
      <div class="st-empty">
        <span class="st-empty-icon">${icon('clock')}</span>
        <h3>No per-question timing yet</h3>
        <p>Open a practice set in Exam practice. Keystone starts a clock on each question; show the mark scheme or press Next when you finish a question and the time is saved with your result. Finish the set, then come back here for your pace report and slow-question warnings.</p>
        ${rows.length === 0 && oldAttempts.length > 0 ? `<p>Your earlier sets saved only the total time. Finish one new set to see the question-by-question breakdown.</p>` : ''}
        <div class="st-empty-actions">
          <button type="button" class="btn btn-primary" data-action="go" data-route="papers">${icon('clipboard-check')} Start a practice set</button>
          <button type="button" class="btn btn-secondary" data-action="progress-tab" data-tab="mistakes">${icon('rotate-ccw')} Mistake bank</button>
        </div>
      </div>
      ${oldAttempts.length > 0 ? `<section class="timing-panel">
        <div class="timing-panel-head"><h3>Earlier practice sets</h3><span class="timing-panel-sub">Total time only</span></div>
        <ul class="timing-attempt-list">
          ${oldAttempts.map((h) => `<li class="timing-attempt"><div class="timing-attempt-copy"><strong>${esc(h.title)}</strong><small>${esc(dateLabel(h.at))} · ${esc(subjectLabel(app, h.subjectId))} · ${h.gained}/${h.total} marks</small></div><div class="timing-attempt-meta"><span class="timing-time">${icon('clock')}${fmtDuration(h.seconds || 0)}</span></div></li>`).join('')}
        </ul>
      </section>` : ''}
    </div>`;
  }

  const avgPace = avgPerMark === null ? 0 : avgPerMark;
  const paceTone = slowRows.length > 0 || avgPace > 120 ? 'is-warn' : avgPace <= 90 ? 'is-good' : '';
  const paceText = avgPace > 120
    ? `You average ${spokenSeconds(avgPace)} per mark. That is slow for an exam. Try a mini-timer: once you have spent about 1.5 minutes for each mark, move on and come back if you have time.`
    : avgPace > 90
      ? `You average ${spokenSeconds(avgPace)} per mark. That is a fair pace, but aim for about 1 to 1.5 minutes per mark so a long paper does not run away from you.`
      : `You average ${spokenSeconds(avgPace)} per mark. That is a healthy exam pace — aim to keep about 1 to 1.5 minutes per mark and check the marks before you start writing.`;

  return `<div class="st-timing">
    ${intro}
    <div class="timing-stats">
      <div class="timing-stat"><strong>${totalQuestions}</strong><small>questions timed</small></div>
      <div class="timing-stat"><strong>${shortSeconds(avgPace)}</strong><small>average time per mark</small></div>
      <div class="timing-stat ${slowRows.length > 0 ? 'is-warn' : ''}"><strong>${slowRows.length}</strong><small>slow question${slowRows.length === 1 ? '' : 's'} flagged</small></div>
      <div class="timing-stat"><strong>${shortSeconds(totalSeconds)}</strong><small>total practice time</small></div>
    </div>

    <section class="timing-panel" aria-labelledby="timing-pace-title">
      <div class="timing-panel-head"><h3 id="timing-pace-title">Pace check</h3><span class="timing-panel-sub">Suggested pace: about 1.2 minutes per mark (a 3-mark question ≈ 3 min 36 s)</span></div>
      <div class="timing-pace ${paceTone}">${icon(paceTone === 'is-good' ? 'circle-check' : paceTone === 'is-warn' ? 'circle-alert' : 'gauge')}<span>${esc(paceText)}</span></div>
      <p class="timing-panel-sub">Keystone flags a question when it takes at least 1.5 times the suggested time, with a 2-minute minimum, so a quick 1-mark question is not flagged too easily.</p>
    </section>

    <section class="timing-panel" aria-labelledby="timing-slow-title">
      <div class="timing-panel-head">
        <h3 id="timing-slow-title">${slowRows.length > 0 ? `Slow questions (${slowRows.length})` : 'Slow question warnings'}</h3>
        ${slowRows.length > 0 ? `<span class="timing-panel-sub">Worst first</span>` : ''}
      </div>
      ${slowRows.length > 0
        ? `<p class="timing-panel-sub">These took far longer than the marks suggest. In the exam, leave a gap, finish the rest of the paper, and come back if you have time.</p>
          <ul class="timing-list">${slowRows.slice(0, 6).map((r) => `<li class="timing-warn-item">
            <span class="timing-warn-icon">${icon('clock')}</span>
            <div class="timing-item-copy">
              <strong>${esc(spokenSeconds(r.seconds))} on a ${r.marks}-mark question</strong>
              <small>Suggested: about ${esc(spokenSeconds(expectedSeconds(r.marks)))}. ${esc(subjectLabel(app, r.subjectId))}${r.topic ? ` · ${esc(r.topic)}` : ''} · ${esc(dateLabel(r.at))} · ${esc(truncateText(r.text, 120))}</small>
            </div>
          </li>`).join('')}</ul>
          ${slowRows.length > 6 ? `<p class="timing-panel-sub">Plus ${plural(slowRows.length - 6, 'more slow question')} in the list below.</p>` : ''}`
        : `<div class="timing-pace is-good">${icon('circle-check')}<span>No slow questions. Every timed question was within a sensible time for its marks — keep it up.</span></div>`}
    </section>

    ${timedAttempts.length > 0 ? `<section class="timing-panel" aria-labelledby="timing-sets-title">
      <div class="timing-panel-head"><h3 id="timing-sets-title">By practice set</h3><span class="timing-panel-sub">Recent sets with timing</span></div>
      <ul class="timing-attempt-list">
        ${timedAttempts.map(({ h, timedCount, secs, marks, slow }) => `<li class="timing-attempt">
          <div class="timing-attempt-copy"><strong>${esc(h.title)}</strong><small>${esc(dateLabel(h.at))} · ${plural(timedCount, 'timed question')} · ${shortSeconds(secs / Math.max(1, marks))} per mark</small></div>
          <div class="timing-attempt-meta">
            ${slow > 0 ? `<span class="timing-time is-slow">${icon('circle-alert')}${plural(slow, 'slow question')}</span>` : ''}
            <span class="timing-time">${icon('clock')}${fmtDuration(secs)}</span>
            <span class="timing-time">${h.gained}/${h.total} marks</span>
          </div>
        </li>`).join('')}
      </ul>
    </section>` : ''}

    <section class="timing-panel" aria-labelledby="timing-all-title">
      <div class="timing-panel-head"><h3 id="timing-all-title">All timed questions</h3><span class="timing-panel-sub">${totalQuestions > 30 ? `Newest 30 of ${totalQuestions}` : 'Newest first'}</span></div>
      <ul class="timing-list">
        ${rows.slice(0, 30).map((r) => {
          const slow = isSlowQuestion(r.seconds, r.marks);
          const expected = expectedSeconds(r.marks);
          return `<li class="timing-q-row">
            <div class="timing-q-main">
              <strong>${esc(truncateText(r.text, 150))}</strong>
              <span>${esc(subjectLabel(app, r.subjectId))}${r.topic ? ` · ${esc(r.topic)}` : ''} · ${r.marks} mark${r.marks === 1 ? '' : 's'} · scored ${r.gained}/${r.marks} · ${esc(dateLabel(r.at))}</span>
            </div>
            <div class="timing-q-meta">
              <span class="timing-time ${slow ? 'is-slow' : ''}">${icon(slow ? 'circle-alert' : 'clock')}${fmtDuration(r.seconds)}</span>
              <small>${slow ? 'Slow · ' : ''}suggested ${shortSeconds(expected)}</small>
            </div>
          </li>`;
        }).join('')}
      </ul>
      ${totalQuestions > 30 ? `<button type="button" class="link-btn small timing-more" data-action="go" data-route="papers">Practise another set ${icon('arrow-right')}</button>` : ''}
    </section>

    <div class="target-foot">
      <button type="button" class="btn btn-primary" data-action="go" data-route="papers">${icon('clipboard-check')} Start a timed practice set</button>
      <button type="button" class="btn btn-secondary" data-action="progress-tab" data-tab="targets">${icon('target')} Target grades</button>
    </div>
  </div>`;
}

export function renderProgress(app: App): string {
  const p = app.ui.progress;
  const mistakes = loadMistakes();
  const now = Date.now();
  const due = mistakes.filter((m) => !m.resolved && m.dueAt <= now).length;
  const open = mistakes.filter((m) => !m.resolved).length;
  const tabs: { id: typeof p.tab; label: string; icon: string; badge?: number }[] = [
    { id: 'overview', label: 'Readiness', icon: 'chart-column' },
    { id: 'mistakes', label: 'Mistake bank', icon: 'list-checks', badge: due || open },
    { id: 'mocks', label: 'Mock analysis', icon: 'clipboard-check' },
    { id: 'planner', label: 'Exam planner', icon: 'calendar-days' },
    { id: 'targets', label: 'Target grades', icon: 'target' },
    { id: 'timing', label: 'Timing report', icon: 'timer' },
  ];
  const content = p.tab === 'mistakes' ? mistakesTab(app) : p.tab === 'mocks' ? mocksTab(app) : p.tab === 'planner' ? plannerTab(app) : p.tab === 'targets' ? targetsTab(app) : p.tab === 'timing' ? timingTab(app) : overviewTab(app);
  return `<div class="view progress-view">
    <header class="view-head">
      <div>
        <p class="eyebrow">Progress</p>
        <h1 class="view-title">Progress</h1>
        <p class="view-sub">Turn practice and mocks into a clear plan for what to revise next.</p>
      </div>
      <div class="head-actions">
        <button type="button" class="btn btn-secondary" data-action="open-help" data-topic="progress">${icon('circle-help')} How it works</button>
      </div>
    </header>
    ${sectionTabs(app, 'practice')}
    <div class="progress-tabs" role="tablist" aria-label="Progress sections">
      ${tabs.map((t) => `<button type="button" role="tab" aria-selected="${p.tab === t.id}" class="progress-tab ${p.tab === t.id ? 'is-active' : ''}" data-action="progress-tab" data-tab="${t.id}">${icon(t.icon)}<span>${esc(t.label)}</span>${t.badge ? `<b>${t.badge}</b>` : ''}</button>`).join('')}
    </div>
    ${subjectFilterChips(app)}
    ${content}
  </div>`;
}

// Keep imports used in type positions above referenced for templates that only use some helpers.
export type { ExamEntry, MockRecord };
