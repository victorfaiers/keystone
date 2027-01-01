// AI quiz page: a chat-style Study Mode. Set up a quiz, answer one question at a
// time, get examiner feedback, then see a summary.
import type { App } from '../app';
import { subjectIds, subjectInfo } from '../derive';
import { isAiConfigured, isOnline } from '../core';
import { defaultRevisionSubjects } from '../revision';
import { esc, icon, plural } from '../ui';
import type { AiQuizQuestion, AiQuizResult } from '../uistate';
import '../styles/quiz.css';

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'];

function scoreTone(awarded: number, max: number): string {
  const ratio = max > 0 ? awarded / max : 0;
  if (ratio >= 0.8) return 'is-full';
  if (ratio >= 0.5) return 'is-part';
  return 'is-low';
}

function setupHtml(app: App): string {
  const quiz = app.ui.quiz;
  const subjects = defaultRevisionSubjects(subjectIds(app.ws.profile));
  const ready = isOnline() && isAiConfigured(app.serverInfo, Boolean(app.ui.account?.is_admin));
  return `<div class="quiz-setup panel">
    <div class="quiz-setup-head">
      <span class="quiz-hero-icon">${icon('sparkles')}</span>
      <div>
        <p class="eyebrow">Study Mode</p>
        <h2>Revise with an AI tutor, one question at a time</h2>
        <p class="quiz-setup-lede">Pick what to work on. The AI writes exam-style questions, waits for your answer, marks it against a mark scheme and tells you exactly how to get full marks.</p>
      </div>
    </div>
    ${!ready ? `<div class="settings-note quiz-ai-note">${icon('key-round')} <span><strong>AI is not set up yet.</strong> ${isOnline() ? 'Add your own AI API key in Settings → AI to start a quiz.' : 'You are offline. Connect to the internet to start a quiz.'}</span>${isOnline() ? `<button type="button" class="btn btn-secondary btn-sm" data-action="open-ai-settings">${icon('settings')} Open AI settings</button>` : ''}</div>` : ''}
    ${quiz.error ? `<p class="quiz-error" role="alert">${icon('circle-alert')} <span>${esc(quiz.error)}</span></p>` : ''}
    <form class="quiz-setup-form" data-form="quiz-setup">
      <div class="form-grid-2">
        <div class="field">
          <label class="field-label" for="quiz-subject">Subject</label>
          <select class="select" id="quiz-subject" name="subjectId">
            <option value="">Any subject</option>
            ${subjects.map((sid) => {
              const info = subjectInfo(app.catalog, sid);
              return `<option value="${esc(sid)}" ${quiz.subjectId === sid ? 'selected' : ''}>${esc(info.name)}</option>`;
            }).join('')}
          </select>
        </div>
        <div class="field">
          <label class="field-label" for="quiz-difficulty">Difficulty</label>
          <select class="select" id="quiz-difficulty" name="difficulty">
            <option value="mixed" ${quiz.difficulty === 'mixed' ? 'selected' : ''}>Mixed (foundation + higher)</option>
            <option value="foundation" ${quiz.difficulty === 'foundation' ? 'selected' : ''}>Foundation tier</option>
            <option value="higher" ${quiz.difficulty === 'higher' ? 'selected' : ''}>Higher tier</option>
          </select>
        </div>
      </div>
      <div class="field">
        <label class="field-label" for="quiz-topic">Topic <span class="field-hint">optional</span></label>
        <input class="input" id="quiz-topic" name="topic" type="text" maxlength="120" value="${esc(quiz.topic)}" placeholder="e.g. Ionic bonding, Macbeth's ambition, solving quadratics" autocomplete="off" />
      </div>
      <div class="field">
        <span class="field-label">How many questions?</span>
        <div class="chip-row" role="radiogroup" aria-label="Number of questions">
          ${[3, 5, 8].map((n) => `<label class="quiz-count-opt ${quiz.count === n ? 'is-on' : ''}"><input type="radio" name="count" value="${n}" ${quiz.count === n ? 'checked' : ''} /> ${n} questions</label>`).join('')}
        </div>
      </div>
      <div class="quiz-setup-actions">
        <button type="submit" class="btn btn-primary" ${ready ? '' : 'disabled'}>${icon('sparkles')} Start quiz</button>
        <span class="quiz-setup-tip">${icon('message-square')} <span>Answer in your own words. The examiner marks strictly, like the real thing.</span></span>
      </div>
    </form>
  </div>`;
}

function thinkingHtml(label: string, sub: string): string {
  return `<div class="quiz-card quiz-thinking" role="status" aria-live="polite">
    <span class="quiz-avatar">K</span>
    <div class="quiz-bubble">
      <div class="quiz-dots" aria-hidden="true"><span></span><span></span><span></span></div>
      <strong>${esc(label)}</strong>
      <small>${esc(sub)}</small>
    </div>
  </div>`;
}

function threadHtml(quiz: App['ui']['quiz']): string {
  const rows: string[] = [];
  const upTo = quiz.phase === 'feedback' ? quiz.index + 1 : quiz.index;
  for (let i = 0; i < upTo; i += 1) {
    const q = quiz.questions[i];
    const r = quiz.results[i];
    if (!q || !r) continue;
    rows.push(`<div class="quiz-turn">
      <div class="quiz-qmini"><span class="quiz-qmini-num">Q${i + 1}</span><span class="quiz-qmini-text">${esc(q.question)}</span><span class="quiz-qmini-marks">${r.marksAwarded}/${r.maxMarks}</span></div>
      ${r.skipped || !r.answer ? `<p class="quiz-skipped">${icon('skip-forward')} Skipped</p>` : `<div class="quiz-msg is-user"><span class="quiz-bubble">${esc(r.answer)}</span></div>`}
    </div>`);
  }
  return rows.join('');
}

function feedbackHtml(result: AiQuizResult, question: AiQuizQuestion, isLast: boolean): string {
  return `<div class="quiz-feedback">
    <div class="quiz-msg is-ai">
      <span class="quiz-avatar">K</span>
      <div class="quiz-bubble">
        <div class="quiz-mark-row">
          <span class="quiz-mark ${scoreTone(result.marksAwarded, result.maxMarks)}">${icon(result.marksAwarded === result.maxMarks ? 'check' : 'target')} ${result.marksAwarded} / ${result.maxMarks} marks</span>
          <small>${esc(question.question.slice(0, 90))}${question.question.length > 90 ? '…' : ''}</small>
        </div>
        <p>${esc(result.feedback)}</p>
        ${result.improvements ? `<div class="quiz-improve">${icon('trending-up')} <span><strong>Next step:</strong> ${esc(result.improvements)}</span></div>` : ''}
        ${result.modelAnswer ? `<details class="quiz-model" ${result.skipped ? 'open' : ''}><summary>${icon('book-open')} ${result.skipped ? 'Mark scheme and full-mark answer' : 'See a full-mark answer'}</summary><p>${esc(result.modelAnswer)}</p></details>` : ''}
      </div>
    </div>
    <div class="quiz-feedback-actions">
      <button type="button" class="btn btn-primary" data-action="quiz-next">${isLast ? `${icon('flag')} See my results` : `${icon('arrow-right')} Next question`}</button>
      <span class="quiz-feedback-hint">${isLast ? 'Finish this quiz to see your total score.' : 'Read the feedback, then try the next one.'}</span>
    </div>
  </div>`;
}

function questionHtml(quiz: App['ui']['quiz'], question: AiQuizQuestion): string {
  const answering = quiz.phase === 'feedback' ? false : quiz.phase !== 'marking';
  const result = quiz.phase === 'feedback' ? quiz.results[quiz.index] : undefined;
  return `<div class="quiz-card quiz-question-card">
    <div class="quiz-card-head">
      <span class="quiz-step">${icon('message-circle-question')} Question ${quiz.index + 1} of ${quiz.questions.length}</span>
      <span class="quiz-marks-pill">${question.marks} ${question.marks === 1 ? 'mark' : 'marks'}</span>
    </div>
    <p class="quiz-question-text">${esc(question.question)}</p>
    ${quiz.phase !== 'feedback' ? `<div class="quiz-question-tools">
      ${question.hint ? (quiz.hintShown
        ? `<div class="quiz-hint">${icon('lightbulb')} <span><strong>Hint:</strong> ${esc(question.hint)}</span></div>`
        : `<button type="button" class="btn btn-ghost btn-sm" data-action="quiz-hint">${icon('lightbulb')} Show hint</button>`) : ''}
    </div>` : ''}
  </div>
  ${quiz.error ? `<p class="quiz-error" role="alert">${icon('circle-alert')} <span>${esc(quiz.error)}</span></p>` : ''}
  ${answering ? `<form class="quiz-composer" data-form="quiz-answer">
      <label class="sr-only" for="quiz-answer">Your answer</label>
      <textarea class="textarea quiz-answer" id="quiz-answer" name="answer" rows="3" maxlength="2000" placeholder="Type your answer in full sentences…" autocomplete="off">${esc(quiz.answer)}</textarea>
      <div class="quiz-composer-row">
        <button type="button" class="btn btn-ghost btn-sm" data-action="quiz-skip">${icon('skip-forward')} Skip</button>
        <span class="actions-spacer"></span>
        <button type="submit" class="btn btn-primary">${icon('send')} Send answer</button>
      </div>
    </form>` : ''}
  ${quiz.phase === 'marking' ? thinkingHtml('Marking your answer…', 'Checking it against the mark scheme like an examiner.') : ''}
  ${result ? feedbackHtml(result, question, quiz.index + 1 >= quiz.questions.length) : ''}`;
}

function summaryHtml(app: App): string {
  const quiz = app.ui.quiz;
  const total = quiz.results.reduce((n, r) => n + r.marksAwarded, 0);
  const max = quiz.results.reduce((n, r) => n + r.maxMarks, 0);
  const pct = max > 0 ? Math.round((total / max) * 100) : 0;
  const skipped = quiz.results.filter((r) => r.skipped).length;
  const subject = quiz.subjectId ? subjectInfo(app.catalog, quiz.subjectId).name : '';
  return `<div class="quiz-summary">
    <div class="panel quiz-result-card">
      <span class="quiz-hero-icon">${icon('flag')}</span>
      <p class="eyebrow">Quiz complete${subject ? ` · ${esc(subject)}` : ''}</p>
      <h2>${esc(quiz.topic.trim() || (subject || 'Study Mode'))}</h2>
      <div class="quiz-result-score">
        <strong>${total}<small>/${max}</small></strong>
        <div>
          <span class="quiz-result-pct">${pct}%</span>
          <small>${plural(quiz.results.length, 'question')}${skipped > 0 ? ` · ${skipped} skipped` : ''}</small>
        </div>
      </div>
      <p class="quiz-result-msg">${pct >= 80 ? 'Strong work. Your recall is close to exam-ready — revisit the notes below to lock in full marks.' : pct >= 50 ? 'Good base. Read the feedback for each question and try the ideas you missed once more.' : 'Worth another pass. Read the full-mark answers, then try a new quiz on the same topic.'}</p>
      <div class="quiz-result-actions">
        <button type="button" class="btn btn-primary" data-action="quiz-reset-keep">${icon('rotate-ccw')} New quiz, same settings</button>
        <button type="button" class="btn btn-secondary" data-action="quiz-reset">${icon('sliders-horizontal')} Change subject or topic</button>
        <button type="button" class="btn btn-ghost" data-action="go" data-route="tutor">${icon('sparkles')} Ask the AI tutor</button>
      </div>
    </div>
    <div class="quiz-review">
      <h3>${icon('list-checks')} Question review</h3>
      ${quiz.questions.map((q, i) => {
        const r = quiz.results[i];
        if (!r) return '';
        return `<details class="quiz-review-item" ${resultOpen(i, quiz) ? 'open' : ''}>
          <summary>
            <span class="quiz-review-num">${LETTERS[i] || i + 1}</span>
            <span class="quiz-review-q">${esc(q.question)}</span>
            <span class="quiz-mark ${scoreTone(r.marksAwarded, r.maxMarks)}">${r.marksAwarded}/${r.maxMarks}</span>
          </summary>
          <div class="quiz-review-body">
            ${r.answer ? `<p class="quiz-review-answer"><strong>Your answer:</strong> ${esc(r.answer)}</p>` : '<p class="quiz-review-answer"><strong>Your answer:</strong> Skipped</p>'}
            <p>${esc(r.feedback)}</p>
            ${r.improvements ? `<p class="quiz-review-next"><strong>Next step:</strong> ${esc(r.improvements)}</p>` : ''}
            ${r.modelAnswer ? `<p class="quiz-review-model"><strong>Full-mark answer:</strong> ${esc(r.modelAnswer)}</p>` : ''}
          </div>
        </details>`;
      }).join('')}
    </div>
  </div>`;
}

function resultOpen(index: number, quiz: App['ui']['quiz']): boolean {
  const r = quiz.results[index];
  return Boolean(r && r.marksAwarded < r.maxMarks);
}

/** The AI quiz page. */
export function renderAiQuiz(app: App): string {
  const quiz = app.ui.quiz;
  const subject = quiz.subjectId ? subjectInfo(app.catalog, quiz.subjectId) : null;
  const active = quiz.phase !== 'setup';
  const answered = quiz.results.reduce((n, r) => n + r.marksAwarded, 0);
  const maxSoFar = quiz.questions.reduce((n, q) => n + q.marks, 0);
  const progressPct = active && quiz.questions.length > 0 ? Math.round((quiz.results.length / quiz.questions.length) * 100) : 0;

  return `<div class="view quiz-view">
    <header class="view-head quiz-head">
      <div>
        <p class="eyebrow">Practice · Study Mode</p>
        <h1 class="view-title">AI quiz</h1>
        <p class="view-sub">An interactive quiz that feels like a chat: one exam-style question at a time, strict examiner marking, and a full-mark answer after every try.</p>
      </div>
      ${active ? `<div class="head-actions">
        <button type="button" class="btn btn-ghost btn-sm" data-action="quiz-reset">${icon('plus')} New quiz</button>
      </div>` : ''}
    </header>

    ${active && quiz.phase !== 'done' && quiz.questions.length > 0 ? `<div class="quiz-progress panel" aria-label="Quiz progress">
      <div class="quiz-progress-top">
        <span class="quiz-step">${icon('messages-square')} ${esc(subject ? subject.name : 'Mixed subjects')}${quiz.topic.trim() ? ` · ${esc(quiz.topic.trim())}` : ''}</span>
        <span class="quiz-progress-score">${icon('check-check')} ${answered} of ${maxSoFar} marks so far</span>
      </div>
      <div class="quiz-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${quiz.questions.length}" aria-valuenow="${quiz.results.length}" aria-label="Questions answered">
        <span style="transform:scaleX(${Math.max(0, Math.min(1, progressPct / 100)).toFixed(3)})"></span>
      </div>
    </div>` : ''}

    ${quiz.phase === 'setup' ? setupHtml(app) : ''}
    ${quiz.phase === 'generating' ? `<div class="quiz-stage">${thinkingHtml('Writing your questions…', 'Building exam-style questions and mark schemes for you.')}<button type="button" class="btn btn-ghost btn-sm" data-action="quiz-reset">${icon('arrow-left')} Back to setup</button></div>` : ''}
    ${(quiz.phase === 'question' || quiz.phase === 'marking' || quiz.phase === 'feedback') && quiz.questions[quiz.index] ? `<div class="quiz-stage">
      <div class="quiz-thread">${threadHtml(quiz)}</div>
      ${questionHtml(quiz, quiz.questions[quiz.index])}
    </div>` : ''}
    ${quiz.phase === 'done' ? summaryHtml(app) : ''}
  </div>`;
}
