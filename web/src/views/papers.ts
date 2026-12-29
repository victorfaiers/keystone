import type { App } from '../app';
import { subjectIds } from '../derive';
import { KNOWLEDGE } from '../data/ko';
import { PAPER_LINKS } from '../data/papers';
import { PAPER_SUBJECTS } from '../data/paperSubjects';
import { sectionTabs } from './sectionTabs';
import type { PaperQuestion } from '../data/schema';
import {
  checkedPoints, customPaperKey, gradeLabel, isCustomPaperKey, loadActiveAttempt, loadCustomPapers, loadHistory, loadMistakes,
  scoreQuestion, summarizeAttempt, type AttemptSummary, type PaperAttempt,
} from '../examStore';
import { isEssayQuestion, isMatchingQuestion } from '../marking';
import { defaultBoardFor, describeScheme, normaliseBoard, schemeForQuestion } from '../examSchemes';
import { questionsForPaper } from '../paperBank';
import { esc, fmtDuration, icon, plural, renderMarkdown, tint } from '../ui';

function visiblePaperSubjects(app: App) {
  const ids = subjectIds(app.ws.profile);
  const mapped: string[] = [];
  for (const id of ids) {
    const list = id === 'combined-science' ? ['chemistry', 'biology', 'physics'] : [id];
    for (const item of list) if (!mapped.includes(item)) mapped.push(item);
  }
  const subjects = PAPER_SUBJECTS.filter((s) => mapped.includes(s.id));
  // Add any subject that has an imported paper even if it is not in the profile list.
  for (const paper of loadCustomPapers()) {
    if (!subjects.some((s) => s.id === paper.subjectId)) {
      const meta = PAPER_SUBJECTS.find((s) => s.id === paper.subjectId);
      if (meta) subjects.push(meta);
    }
  }
  return subjects.length > 0 ? subjects : PAPER_SUBJECTS;
}

function syncPaperSubject(app: App, wantedId?: string) {
  const p = app.ui.papers;
  const subjects = visiblePaperSubjects(app);
  // A restored unfinished attempt owns its subject and paper. Adopt them so
  // finishing, retrying and mistake history stay attributed correctly.
  const active = !wantedId && p.attempt && !p.attempt.finished ? p.attempt : null;
  const wanted = wantedId || (active && active.subjectId) || p.subjectId;
  const subject = subjects.find((s) => s.id === wanted) || subjects[0] || PAPER_SUBJECTS[0];
  if (active && active.subjectId === subject.id) {
    p.subjectId = subject.id;
    if (active.paperId) p.paper = active.paperId;
    return subject;
  }
  const custom = loadCustomPapers().filter((paper) => paper.subjectId === subject.id);
  const validPaper = subject.papers.some((pp) => pp.id === p.paper) || custom.some((paper) => customPaperKey(paper.id) === p.paper);
  if (subject.id !== p.subjectId) {
    p.subjectId = subject.id;
    p.paper = subject.papers[0]?.id || (custom[0] ? customPaperKey(custom[0].id) : '');
    p.topic = 'all';
    p.openId = null;
    p.hint = { open: false, loading: false, text: '', error: '' };
    if (app.ui.route !== 'subject') p.attempt = null;
  } else if (!validPaper) {
    p.paper = subject.papers[0]?.id || (custom[0] ? customPaperKey(custom[0].id) : '');
    p.topic = 'all';
  }
  return subject;
}

function tabsForSubject(subjectId: string) {
  const subject = PAPER_SUBJECTS.find((s) => s.id === subjectId);
  const base = (subject?.papers || []).map((p) => ({ id: p.id, label: p.label, custom: false }));
  const custom = loadCustomPapers()
    .filter((paper) => paper.subjectId === subjectId)
    .map((paper) => ({ id: customPaperKey(paper.id), label: paper.title, custom: true }));
  return [...base, ...custom];
}

function poolQuestions(app: App): PaperQuestion[] {
  const p = app.ui.papers;
  let pool = questionsForPaper(p.subjectId, p.paper);
  if (p.topic !== 'all') pool = pool.filter((q) => q.topic === p.topic);
  if (p.tier !== 'all') pool = pool.filter((q) => !q.tier || q.tier === 'both' || q.tier === p.tier);
  return pool;
}

function paperTitle(app: App): string {
  const subject = PAPER_SUBJECTS.find((s) => s.id === app.ui.papers.subjectId);
  const tab = tabsForSubject(app.ui.papers.subjectId).find((t) => t.id === app.ui.papers.paper);
  return subject && tab ? `${subject.label} · ${tab.label}` : 'Practice';
}

function matchBoardHtml(attempt: PaperAttempt, q: PaperQuestion, activeLeft: number | null): string {
  const pairs = q.pairs || [];
  if (!isMatchingQuestion(q) || pairs.length === 0) return '';
  const matches = attempt.matches[q.id] || {};
  const active = attempt.revealed ? null : activeLeft;
  // Rotate the right-hand column so answers are not in the same order as the left.
  const rotation = (pairs.length > 2 ? 1 : 0) + (Number(q.id.replace(/\D/g, '').slice(-2)) % Math.max(1, pairs.length));
  const rightOrder = pairs.map((_, i) => (i + rotation) % pairs.length);
  const used = new Set(Object.values(matches));
  const leftItems = pairs.map((pair, i) => {
    const picked = matches[i];
    const correct = attempt.revealed && picked === i;
    const wrong = attempt.revealed && picked !== undefined && picked !== i;
    const cls = picked !== undefined ? 'is-linked' : '';
    return `<button type="button" class="match-item match-left-item ${cls} ${attempt.revealed ? '' : active === i ? 'is-active' : ''} ${correct ? 'is-correct' : ''} ${wrong ? 'is-wrong' : ''}" data-match-left="${i}" ${attempt.revealed ? 'disabled' : 'data-action="paper-match-left"'} aria-pressed="${active === i}">
      <span class="match-key">${String.fromCharCode(65 + i)}</span>
      <span>${esc(pair.left)}</span>
      ${attempt.revealed ? `<span class="match-state">${correct ? icon('check') : wrong ? icon('x') : ''}</span>` : ''}
    </button>`;
  }).join('');
  const rightItems = rightOrder.map((original) => {
    const linked = used.has(original);
    return `<button type="button" class="match-item match-right-item ${linked ? 'is-linked' : ''}" data-match-right="${original}" ${attempt.revealed ? 'disabled' : 'data-action="paper-match-right"'}>
      <span class="match-key">${original + 1}</span>
      <span>${esc(pairs[original].right)}</span>
    </button>`;
  }).join('');
  return `<div class="match-wrap">
    <p class="pq-answer-hint">${attempt.revealed ? 'Correct links are shown. Adjust the mark points below if needed.' : 'Tap an item on the left, then tap its match on the right.'}</p>
    <div class="match-board" data-match-board data-qid="${esc(q.id)}" data-revealed="${attempt.revealed}" data-links="${esc(JSON.stringify(matches))}">
      <div class="match-col match-col-left">${leftItems}</div>
      <div class="match-col match-col-right">${rightItems}</div>
    </div>
    ${attempt.revealed ? '' : `<button type="button" class="link-btn small" data-action="paper-match-clear">${icon('rotate-ccw')} Clear links</button>`}
  </div>`;
}

/** Draw connector lines between linked matching items after the DOM updates. */
export function mountMatchLines(): void {
  document.querySelectorAll<HTMLElement>('[data-match-board]').forEach((board) => {
    try {
      const links = JSON.parse(board.dataset.links || '{}') as Record<string, number>;
      board.querySelectorAll<HTMLElement>('[data-match-left]').forEach((el) => {
        const right = links[el.dataset.matchLeft || ''];
        if (right === undefined) delete el.dataset.linkedRight;
        else el.dataset.linkedRight = String(right);
      });
    } catch {
      /* no links yet */
    }
    const old = board.querySelector('.match-lines');
    if (old) old.remove();
    const rect = board.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'match-lines');
    svg.setAttribute('viewBox', `0 0 ${rect.width} ${rect.height}`);
    svg.setAttribute('aria-hidden', 'true');
    const leftEls = Array.from(board.querySelectorAll<HTMLElement>('[data-match-left]'));
    const rightEls = Array.from(board.querySelectorAll<HTMLElement>('[data-match-right]'));
    const x1 = leftEls[0] ? leftEls[0].getBoundingClientRect().right - rect.left : rect.width * 0.45;
    const x2 = rightEls[0] ? rightEls[0].getBoundingClientRect().left - rect.left : rect.width * 0.55;
    leftEls.forEach((leftEl) => {
      const rightKey = leftEl.dataset.linkedRight;
      if (!rightKey) return;
      const rightEl = rightEls.find((el) => el.dataset.matchRight === rightKey);
      if (!rightEl) return;
      const lr = leftEl.getBoundingClientRect();
      const rr = rightEl.getBoundingClientRect();
      const y1 = lr.top + lr.height / 2 - rect.top;
      const y2 = rr.top + rr.height / 2 - rect.top;
      const mx = (x1 + x2) / 2;
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', `M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`);
      path.setAttribute('class', `match-line ${leftEl.classList.contains('is-correct') ? 'is-correct' : leftEl.classList.contains('is-wrong') ? 'is-wrong' : ''}`);
      svg.appendChild(path);
    });
    board.appendChild(svg);
  });
}

function coachHtml(attempt: PaperAttempt, q: PaperQuestion): string {
  const coach = attempt.coach;
  const hasDraft = (attempt.answers[q.id] || '').trim().length > 0;
  if (!coach) {
    return `<section class="essay-coach">
      <div class="essay-coach-head">
        <div><p class="essay-coach-kicker">${icon('sparkles')} Grade 9 coach</p><h3>Test your argument before you finish</h3></div>
      </div>
      <p class="essay-coach-intro">A strict examiner coach reads your essay and asks one question at a time. It targets your argument, evidence and <strong>why</strong>. It will not nag about minor vocabulary.</p>
      <button type="button" class="btn btn-secondary" data-action="papers-coach-start">${icon(hasDraft ? 'message-square' : 'sparkles')} ${hasDraft ? 'Start coaching on my draft' : 'Start with a plan'}</button>
    </section>`;
  }
  return `<section class="essay-coach">
    <div class="essay-coach-head">
      <div><p class="essay-coach-kicker">${icon('sparkles')} Grade 9 coach</p><h3>${coach.grade ? `Examiner check: ${esc(coach.grade)}` : 'Keep building the argument'}</h3></div>
      <button type="button" class="btn btn-ghost btn-sm" data-action="papers-coach-start" ${coach.loading ? 'disabled' : ''}>${icon('rotate-ccw')} Restart</button>
    </div>
    <div class="coach-thread" aria-live="polite">
      ${coach.messages.map((m) => `<div class="coach-msg coach-msg-${m.role}">${m.role === 'tutor' ? `<span class="coach-avatar">${icon('sparkles')}</span>` : ''}<div class="coach-bubble md-body">${renderMarkdown(m.text)}</div></div>`).join('')}
      ${coach.loading ? `<div class="coach-msg coach-msg-tutor"><span class="coach-avatar">${icon('sparkles')}</span><div class="coach-bubble coach-typing">${icon('loader-circle', 'spin')} Reading your argument…</div></div>` : ''}
    </div>
    ${coach.error ? `<p class="form-error" role="alert">${esc(coach.error)}</p>` : ''}
    <div class="coach-compose">
      <textarea id="coach-input" class="textarea coach-input" rows="2" data-input="paper-coach-input" placeholder="Reply to the coach, or say what you changed in your essay…" ${coach.loading ? 'disabled' : ''}>${esc(appValue('coachInput'))}</textarea>
      <div class="coach-compose-actions">
        <button type="button" class="btn btn-primary btn-sm" data-action="papers-coach-send" ${coach.loading ? 'disabled' : ''}>${icon('send')} Send</button>
        <button type="button" class="btn btn-secondary btn-sm" data-action="papers-coach-audit" ${coach.loading || attempt.ai?.loading ? 'disabled' : ''}>${icon('award')} Grade 9 check</button>
      </div>
    </div>
  </section>`;
}

// Small indirection so coachHtml does not need the app object; the value is filled in
// renderAttemptHtml right before rendering.
let coachInputCache = '';
function appValue(_key: string): string {
  return coachInputCache;
}

function hintHtml(app: App): string {
  const hint = app.ui.papers.hint;
  if (!hint.open) return '';
  return `<section class="hint-panel" aria-live="polite">
    <header><strong>${icon('lightbulb')} Hint</strong><button type="button" class="icon-btn subtle" data-action="papers-hint-close" aria-label="Close hint">${icon('x')}</button></header>
    ${hint.loading ? `<p class="hint-loading">${icon('loader-circle', 'spin')} Thinking about the best next step…</p>` : hint.error ? `<p class="form-error">${esc(hint.error)}</p>` : `<div class="md-body">${renderMarkdown(hint.text)}</div>`}
  </section>`;
}

function organiserPanel(app: App, q: PaperQuestion): string {
  const attempt = app.ui.papers.attempt;
  if (!attempt?.koOpenId) return '';
  const entry = KNOWLEDGE.find((e) => e.id === attempt.koOpenId);
  if (!entry) return '';
  return `<section class="ko-access-panel">
    <header>
      <div><p class="ko-access-kicker">Knowledge organiser</p><h3>${esc(entry.title)}</h3></div>
      <div class="ko-access-actions">
        <button type="button" class="btn btn-secondary btn-sm" data-action="ko-cover" data-id="${esc(entry.id)}">${icon('book-open-check')} Cover &amp; Check</button>
        <button type="button" class="icon-btn subtle" data-action="papers-ko" data-id="${esc(entry.id)}" aria-label="Close organiser">${icon('x')}</button>
      </div>
    </header>
    <ul class="ko-access-points">${entry.keyPoints.map((point) => `<li>${esc(point)}</li>`).join('')}</ul>
    ${entry.formulas?.length ? `<div class="cover-formulas"><strong>Formulas</strong><ul>${entry.formulas.map((f) => `<li>${esc(f)}</li>`).join('')}</ul></div>` : ''}
    ${entry.examTip ? `<p class="ko-access-tip">${icon('lightbulb')} ${esc(entry.examTip)}</p>` : ''}
    <p class="ko-access-note">The mark scheme for this question stays hidden until you reveal it.</p>
  </section>`;
}

function renderAiPanel(attempt: PaperAttempt, q: PaperQuestion): string {
  const ai = attempt.ai;
  return `<section class="ai-mark-panel">
    <div class="ai-mark-head">
      <div><p class="ai-mark-kicker">${icon('sparkles')} Mark scheme first · AI for the rest</p><h3>Auto marking</h3></div>
      <button type="button" class="btn btn-secondary btn-sm" data-action="papers-ai-mark" ${ai?.loading ? 'disabled' : ''}>${icon(ai?.loading ? 'loader-circle' : 'sparkles', ai?.loading ? 'spin' : '')} ${ai?.loading ? 'Marking…' : ai?.result ? 'Mark again' : 'Mark this answer'}</button>
    </div>
    ${ai?.error ? `<p class="form-error" role="alert">${esc(ai.error)}</p>` : ''}
    ${ai?.result ? `<div class="ai-result">
      <div class="ai-result-score"><strong>${ai.result.total}<span>/${ai.result.max}</span></strong><small>${esc(ai.result.grade || '')}</small></div>
      <div class="ai-result-main">
        <p class="ai-result-summary">${esc(ai.result.summary)}</p>
        ${ai.result.strengths.length ? `<div class="ai-result-list"><strong>What earned marks</strong><ul>${ai.result.strengths.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
        ${ai.result.improvements.length ? `<div class="ai-result-list ai-result-next"><strong>How to gain marks next</strong><ul>${ai.result.improvements.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
        <details class="ai-result-points"><summary>Examiner notes for each mark point</summary><ul>${ai.result.points.map((p) => `<li><b>${p.awarded}/${q.markScheme[p.index]?.mark ?? 0}</b> ${esc(p.reason)}</li>`).join('')}</ul></details>
      </div>
    </div>` : (!ai?.loading && !ai?.error ? `<p class="ai-mark-hint">AI marking checks your answer against every mark point. It is strict, shows a reason for each decision, and never gives the benefit of the doubt. Ticks update automatically — you can still adjust them.</p>` : '')}
  </section>`;
}

function entryForQuestion(attempt: PaperAttempt, q: PaperQuestion) {
  const pool = KNOWLEDGE.filter((e) => e.subjectId === q.subjectId || e.subjectId === attempt.subjectId);
  return pool.find((e) => e.topic.toLowerCase() === q.topic.toLowerCase())
    || pool.find((e) => q.topic.toLowerCase().includes(e.topic.toLowerCase()) || e.topic.toLowerCase().includes(q.topic.toLowerCase()))
    || pool.find((e) => e.paper === q.paper)
    || pool[0];
}

function attemptHeaderHtml(app: App, attempt: PaperAttempt, q: PaperQuestion, questions: PaperQuestion[]): string {
  const p = app.ui.papers;
  const totalMarks = questions.reduce((n, x) => n + x.marks, 0);
  const progress = Math.round((attempt.index / questions.length) * 100);
  const remainingInit = attempt.remainingSec ?? attempt.durationSec ?? 0;
  const countdownText = `${Math.floor(remainingInit / 60)}:${String(remainingInit % 60).padStart(2, '0')}`;
  const kindLabel = attempt.kind === 'paper' ? 'Full paper' : attempt.kind === 'retry' ? 'Retry' : 'Practice';
  return `<header class="pq-runner-head">
    <div class="pq-runner-title">
      <p class="pq-runner-kicker">${esc(kindLabel)}${attempt.countdown ? ' · timed' : ''}${attempt.custom ? ' · imported' : ''}</p>
      <h1>${esc(attempt.title)}</h1>
      <p class="pq-runner-sub">Question ${attempt.index + 1} of ${questions.length} · ${q.marks} mark${q.marks === 1 ? '' : 's'} · ${totalMarks} marks in this set</p>
    </div>
    <div class="pq-runner-tools">
      <span class="pq-timer" title="Time on this question">${icon('clock')} <span data-paper-elapsed>0:00</span></span>
      ${attempt.countdown ? `<span class="pq-timer pq-timer-count ${attempt.paused ? 'is-paused' : ''}" title="Time remaining">${icon('timer')} <span data-paper-countdown>${countdownText}</span></span>
        <button type="button" class="btn btn-ghost btn-sm" data-action="papers-timer-pause" aria-pressed="${attempt.paused}">${icon(attempt.paused ? 'play' : 'pause')} ${attempt.paused ? 'Resume' : 'Pause'}</button>` : ''}
      <button type="button" class="btn btn-ghost btn-sm" data-action="papers-end">${icon('log-out')} Save &amp; exit</button>
      <button type="button" class="btn btn-secondary btn-sm" data-action="papers-auto-mark" title="Mark every answer against the mark scheme, then finish" ${p.autoMark?.running ? 'disabled' : ''}>${icon(p.autoMark?.running ? 'loader-circle' : 'list-checks', p.autoMark?.running ? 'spin' : '')} ${p.autoMark?.running ? `Marking ${p.autoMark.done}/${p.autoMark.total}…` : 'Auto-mark whole paper'}</button>
      <button type="button" class="btn btn-ghost btn-sm" data-action="papers-finish" title="Finish and see your current marks">${icon('check-check')} Finish</button>
    </div>
  </header>
  <div class="pq-progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${progress}" aria-label="Paper progress"><span style="width:${Math.max(2, progress)}%"></span></div>
  ${p.autoMark ? `<div class="pq-automark" role="status">${icon(p.autoMark.running ? 'loader-circle' : 'circle-check', p.autoMark.running ? 'spin' : '')} <span>${esc(p.autoMark.message)}</span></div>` : ''}
  ${attempt.paused ? `<div class="pq-paused-banner" role="status">${icon('pause')} Timer paused. Your answers are saved. <button type="button" class="link-btn small" data-action="papers-timer-pause">Resume timer</button></div>` : ''}`;
}

function questionInteractions(app: App, attempt: PaperAttempt, q: PaperQuestion): string {
  const p = app.ui.papers;
  const answer = attempt.answers[q.id] || '';
  const essay = isEssayQuestion(q);
  const matching = isMatchingQuestion(q);
  const entry = entryForQuestion(attempt, q);
  const confidence = attempt.confidence[q.id];
  const confidenceHtml = `<div class="pq-confidence" role="group" aria-label="How confident are you?">
    <span>Confidence</span>
    ${(['low', 'medium', 'high'] as const).map((level) => `<button type="button" class="pq-conf-btn pq-conf-${level} ${confidence === level ? 'is-active' : ''}" data-action="papers-confidence" data-level="${level}" aria-pressed="${confidence === level}">${level === 'low' ? 'Low' : level === 'medium' ? 'Medium' : 'High'}</button>`).join('')}
  </div>`;

  const answerZone = matching
    ? matchBoardHtml(attempt, q, p.matchActive)
    : essay
      ? `<div class="pq-answer-zone pq-answer-essay">
          <div class="pq-answer-label"><label for="paper-answer">Your essay</label><span class="pq-wordcount" data-paper-wordcount>${answer.trim() ? plural(answer.trim().split(/\s+/).length, 'word') : '0 words'}</span></div>
          <textarea id="paper-answer" class="essay-input" data-input="paper-answer" data-id="${esc(q.id)}" rows="16" placeholder="Plan first: thesis, three main points, evidence, and the 'why' behind the writer's choices. Then write your essay…">${esc(answer)}</textarea>
          <div class="essay-exam-tips">
            <span>${icon('target')} Answer the exact question</span>
            <span>${icon('sparkles')} Explain <em>why</em> each method or event matters</span>
            <span>${icon('check-check')} End with a justified judgement</span>
          </div>
        </div>`
      : `<div class="pq-answer-zone">
          <label for="paper-answer">Your answer <small>${q.marks >= 8 ? 'Use full sentences and explain your reasoning.' : 'Short answers are fine. Include units or working where needed.'}</small></label>
          <textarea id="paper-answer" data-input="paper-answer" data-id="${esc(q.id)}" rows="${q.marks >= 6 ? 8 : q.marks >= 3 ? 5 : 3}" placeholder="Write your answer here…">${esc(answer)}</textarea>
          <p class="pq-timing-hint">${icon('clock')} About ${Math.max(1, Math.round(q.marks * 1.1))} minute${Math.round(q.marks * 1.1) === 1 ? '' : 's'} in a real exam.</p>
        </div>`;

  const hintPanel = hintHtml(app);
  const koPanel = organiserPanel(app, q);

  if (!attempt.revealed) {
    return `${answerZone}
      ${essay ? coachHtml(attempt, q) : ''}
      ${confidenceHtml}
      ${hintPanel}
      ${koPanel}
      <div class="pq-actions">
        <button type="button" class="btn btn-primary" data-action="papers-reveal">${icon(matching ? 'check-check' : 'eye')} ${matching ? 'Check answers' : 'Show mark scheme'}</button>
        <button type="button" class="btn btn-secondary" data-action="papers-hint" ${p.hint.loading ? 'disabled' : ''}>${icon('lightbulb')} ${p.hint.loading ? 'Getting a hint…' : 'Get a hint'}</button>
        ${entry ? `<button type="button" class="btn btn-secondary" data-action="papers-ko" data-id="${esc(entry.id)}">${icon('book-open')} ${attempt.koOpenId === entry.id ? 'Hide organiser' : 'Organiser'}</button>` : ''}
        <button type="button" class="btn btn-ghost" data-action="papers-skip">Skip ${icon('arrow-right')}</button>
      </div>`;
  }

  const checks = checkedPoints(attempt, q);
  const scored = scoreQuestion(attempt, q);
  const scheme = `<section class="pq-scheme" aria-label="Mark scheme">
    <h4>${icon('clipboard-check')} Mark scheme <span>${scored.gained} / ${scored.total} marks ticked</span></h4>
    <p class="pq-scheme-hint">${matching ? 'Your links were checked automatically. Tick or untick points to match the official mark scheme.' : 'Tick each point your answer actually earns. Be strict: if it is not clearly there, do not tick it.'}${attempt.awards?.[q.id] && q.markScheme.some((p, i) => { const a = attempt.awards?.[q.id]?.[i]; return typeof a === 'number' && a > 0 && a < p.mark; }) ? ' AI partial marks are shown in blue; tick a point to award it full marks.' : ''}</p>
    <ul class="pq-markpoints">
      ${q.markScheme.map((point, i) => {
        const award = attempt.awards?.[q.id]?.[i];
        const partial = typeof award === 'number' && award > 0 && award < point.mark ? award : null;
        return `<li class="${checks[i] || partial !== null ? 'is-earned' : ''}">
        <label class="pq-point-check">
          <input type="checkbox" data-change="paper-point" data-id="${esc(q.id)}" data-index="${i}" ${checks[i] ? 'checked' : ''} />
          <span class="pq-point-tick" aria-hidden="true">${icon('check')}</span>
          <span class="pq-mp-mark">${point.mark}</span>
          <span class="pq-point-text">${esc(point.text)}${partial !== null ? ` <span class="pq-mp-partial">AI ${partial}/${point.mark}</span>` : ''}</span>
        </label>
      </li>`;
      }).join('')}
    </ul>
    ${q.guidance ? `<div class="pq-guidance">${icon('lightbulb')}<span>${esc(q.guidance)}</span></div>` : ''}
  </section>`;

  const nextLabel = attempt.index + 1 >= attempt.ids.length ? 'Finish and see results' : 'Next question';
  return `${answerZone}
    ${essay ? coachHtml(attempt, q) : ''}
    ${confidenceHtml}
    ${koPanel}
    ${scheme}
    ${renderAiPanel(attempt, q)}
    <div class="pq-actions pq-actions-next">
      <button type="button" class="btn btn-primary btn-lg" data-action="papers-next">${nextLabel} ${icon('arrow-right')}</button>
      <span class="pq-actions-hint">${scored.gained >= scored.total ? 'Full marks on this question.' : scored.gained > 0 ? `${scored.total - scored.gained} mark${scored.total - scored.gained === 1 ? '' : 's'} still available.` : 'No marks ticked yet.'}</span>
    </div>`;
}

function resultsHtml(app: App, attempt: PaperAttempt): string {
  const resolved = attempt.ids.map((id) => resolveQuestion(id)).filter((q): q is PaperQuestion => Boolean(q));
  const summary = summarizeAttempt(attempt, resolved, attempt.finishedAt || Date.now());
  const percent = summary.total > 0 ? Math.round((summary.gained / summary.total) * 100) : 0;
  const missedIds = summary.questions.filter((r) => r.gained < r.total).map((r) => r.qid);
  const historySeconds = summary.seconds || Object.values(attempt.seconds).reduce((n, s) => n + s, 0);
  return `<div class="pq-results">
    <section class="pq-result-hero">
      <p class="pq-runner-kicker">${attempt.kind === 'paper' ? 'Full paper complete' : attempt.kind === 'retry' ? 'Retry complete' : 'Practice complete'}</p>
      <h2>${esc(attempt.title)}</h2>
      <div class="pq-result-scoreline">
        <strong>${summary.gained}<span>/${summary.total}</span></strong>
        <div class="pq-result-badges">
          <span class="pq-result-percent">${percent}%</span>
          <span class="pq-result-grade">${esc(gradeLabel(percent))} <small>indicative</small></span>
        </div>
      </div>
      <div class="pq-result-bar"><span style="width:${percent}%"></span></div>
      <p>${missedIds.length === 0 ? 'Every mark point earned. Excellent.' : `${plural(missedIds.length, 'question')} with marks still available. Missed points are now in your mistake bank.`} Time: ${fmtDuration(historySeconds)}.</p>
      <div class="pq-result-actions">
        ${missedIds.length > 0 ? `<button type="button" class="btn btn-primary" data-action="papers-review-weak" data-ids="${esc(missedIds.join(','))}" data-title="Retry missed questions">${icon('rotate-ccw')} Retry missed (${missedIds.length})</button>` : ''}
        <button type="button" class="btn btn-secondary" data-action="papers-retry-summary">${icon('play')} Retry full set</button>
        <button type="button" class="btn btn-ghost" data-action="go" data-route="progress">${icon('chart-column')} Open mistake bank</button>
        <button type="button" class="btn btn-ghost" data-action="papers-end">Back to library</button>
      </div>
    </section>
    <section class="pq-result-list-wrap">
      <h3>Question breakdown</h3>
      <ul class="pq-result-list">
        ${resolved.map((q, index) => {
          const res = summary.questions.find((r) => r.qid === q.id);
          if (!res) return '';
          const tone = res.gained >= res.total && res.total > 0 ? 'full' : res.gained > 0 ? 'partial' : 'none';
          const ai = attempt.aiByQuestion?.[q.id];
          return `<li class="pq-result-item pq-result-${tone}">
            <details>
              <summary class="pq-result-row">
                <span class="pq-result-icon">${icon(tone === 'full' ? 'circle-check' : tone === 'partial' ? 'circle' : 'circle-alert')}</span>
                <span class="pq-result-main"><strong>${index + 1}. ${esc(q.topic)}</strong><small>${esc(q.question.length > 130 ? `${q.question.slice(0, 129)}…` : q.question)}</small></span>
                <span class="pq-result-meta"><b>${res.gained}/${res.total}</b><small>${res.confidence ? `${res.confidence} confidence` : 'not rated'}</small></span>
                ${icon('chevron-down')}
              </summary>
              <div class="pq-result-detail">
                <div class="pq-result-answer"><strong>Your answer</strong>${res.answer.trim() ? `<p>${esc(res.answer)}</p>` : '<p class="muted">No written answer saved.</p>'}</div>
                <div class="pq-result-scheme">
                  <strong>Mark scheme</strong>
                  <ul>${q.markScheme.map((point, i) => `<li class="${res.marks[i] ? 'is-earned' : 'is-missed'}"><span class="pq-mp-mark">${point.mark}</span><span>${esc(point.text)}</span>${res.marks[i] ? icon('check') : icon('x')}</li>`).join('')}</ul>
                </div>
                ${ai ? `<div class="pq-result-ai"><strong>${icon('sparkles')} AI examiner: ${ai.grade || gradeLabel(ai.max > 0 ? Math.round((ai.total / ai.max) * 100) : 0)}</strong><p>${esc(ai.summary)}</p>${ai.improvements.length ? `<ul>${ai.improvements.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}</div>` : ''}
              </div>
            </details>
          </li>`;
        }).join('')}
      </ul>
    </section>
  </div>`;
}

// Resolve a question from the shared bank without a top-level circular import.
let resolveQuestion: (id: string) => PaperQuestion | undefined = () => undefined;
export function setQuestionResolver(fn: (id: string) => PaperQuestion | undefined): void {
  resolveQuestion = fn;
}

function questionQueueHtml(attempt: PaperAttempt, questions: PaperQuestion[]): string {
  return `<details class="pq-queue">
    <summary>Questions in this set (${questions.length})</summary>
    <ol>
      ${questions.map((q, i) => `<li class="${i === attempt.index ? 'is-current' : ''}">
        <span>${esc(q.topic)}${q.subtopic ? ` · ${esc(q.subtopic)}` : ''}</span>
        <b>${q.marks} mark${q.marks === 1 ? '' : 's'}</b>
        ${attempt.marks[q.id] === 'full' ? ' · done' : i < attempt.index ? ' · attempted' : ''}
      </li>`).join('')}
    </ol>
  </details>`;
}

function attemptHtml(app: App, subjectId?: string): string {
  const attempt = app.ui.papers.attempt;
  if (!attempt) return '';
  const questions = attempt.ids.map((id) => resolveQuestion(id)).filter((q): q is PaperQuestion => Boolean(q));
  if (attempt.finished) return resultsHtml(app, attempt);
  const q = questions[attempt.index];
  if (!q) {
    return `<div class="empty-state compact">${icon('circle-alert')}<h3>This question is no longer available</h3><p>It may have been removed from an imported paper.</p><button type="button" class="btn btn-primary" data-action="papers-end">Back to library</button></div>`;
  }
  coachInputCache = app.ui.papers.coachInput || '';
  const subject = PAPER_SUBJECTS.find((s) => s.id === attempt.subjectId);
  return `<div class="pq-runner" style="--subj:${subject?.color || 'var(--primary)'};--subj-tint:${tint(subject?.color || '#235c55', 0.1)}">
    ${attemptHeaderHtml(app, attempt, q, questions)}
    <article class="pq-card pq-card-active" data-paper-question="${esc(q.id)}">
      <div class="pq-question-meta">
        <span class="pq-topic-line">${esc(q.topic)}${q.subtopic ? ` · ${esc(q.subtopic)}` : ''}</span>
        <span class="pq-marks">${q.marks} mark${q.marks === 1 ? '' : 's'}</span>
        <span class="pq-badge">${isEssayQuestion(q) ? 'Essay' : isMatchingQuestion(q) ? 'Matching' : q.type === 'calculate' ? 'Calculate' : q.type === 'source' ? 'Source' : q.marks >= 6 ? 'Extended' : 'Short'}</span>
        ${q.tier && q.tier !== 'both' ? `<span class="pq-badge pq-tier">${q.tier === 'higher' ? 'Higher' : 'Foundation'}</span>` : ''}
        ${q.custom || attempt.custom ? '<span class="pq-badge">Imported</span>' : ''}
      </div>
      <div class="pq-question">${esc(q.question)}</div>
      ${q.sourceText ? `<blockquote class="pq-source">${esc(q.sourceText)}</blockquote>` : ''}
      ${questionInteractions(app, attempt, q)}
    </article>
    ${questionQueueHtml(attempt, questions)}
  </div>`;
}

function boardLinksHtml(app: App, subjectId: string): string {
  const board = normaliseBoard(app.ws.profile?.exam_boards?.[subjectId] || defaultBoardFor(subjectId) || '');
  const matchesBoard = (linkBoard: string) => Boolean(board) && normaliseBoard(linkBoard) === board;
  const links = PAPER_LINKS.filter((l) => l.subjectId === subjectId || l.subjectId === 'all').sort((a, b) => Number(matchesBoard(b.board)) - Number(matchesBoard(a.board)));
  if (links.length === 0) return '';
  return `<section class="pq-links">
    <header>
      <h2>Official past papers and mark schemes</h2>
      <p>${board ? `Showing ${esc(board)} first. Official papers are hosted by the exam board and Physics &amp; Maths Tutor.` : 'Open the official papers and mark schemes on the exam board or Physics & Maths Tutor. Set your board in Settings to put it first.'}</p>
    </header>
    <div class="pq-link-grid">
      ${links.map((l) => `<a class="pq-link-card ${matchesBoard(l.board) ? 'is-board' : ''}" href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">
        <span class="pq-link-board">${esc(l.board)}${matchesBoard(l.board) ? ' · Your board' : ''}</span>
        <strong>${esc(l.note.split('.')[0])} ${icon('external-link')}</strong>
        <span>${esc(l.note)}</span>
      </a>`).join('')}
    </div>
  </section>`;
}

function historyHtml(app: App, subjectId: string): string {
  const attempts = loadHistory().filter((h) => h.subjectId === subjectId);
  if (attempts.length === 0) return `<section class="pq-history"><h3>Recent attempts</h3><p class="muted">Finished practice sets appear here with your score.</p></section>`;
  return `<section class="pq-history">
    <h3>Recent attempts <small>${plural(attempts.length, 'saved set')}</small></h3>
    <ul class="pq-history-list">
      ${attempts.slice(0, 8).map((h) => {
        const pct = h.total > 0 ? Math.round((h.gained / h.total) * 100) : 0;
        const missed = h.questions.filter((q) => q.gained < q.total).map((q) => q.qid);
        return `<li>
          <div class="pq-history-main">
            <strong>${esc(h.title)}</strong>
            <small>${new Date(h.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} · ${h.kind === 'paper' ? 'Full paper' : h.kind === 'retry' ? 'Retry' : 'Practice'} · ${fmtDuration(h.seconds)}</small>
          </div>
          <span class="pq-history-score ${pct >= 70 ? 'is-good' : pct >= 40 ? 'is-mid' : 'is-low'}">${h.gained}/${h.total} · ${pct}%</span>
          ${missed.length ? `<button type="button" class="link-btn small" data-action="papers-review-weak" data-ids="${esc(missed.join(','))}" data-title="Retry from history">Retry missed</button>` : ''}
        </li>`;
      }).join('')}
    </ul>
  </section>`;
}

function listHtml(app: App): string {
  const p = app.ui.papers;
  const subject = PAPER_SUBJECTS.find((s) => s.id === p.subjectId) || PAPER_SUBJECTS[0];
  const all = questionsForPaper(subject.id, p.paper);
  const topics = Array.from(new Set(all.map((q) => q.topic)));
  const pool = poolQuestions(app);
  const saved = loadActiveAttempt();
  const mistakes = loadMistakes().filter((m) => !m.resolved && m.subjectId === subject.id);
  const weakIds = new Set([...mistakes.map((m) => m.questionId).filter(Boolean), ...Object.entries(p.results).filter(([, m]) => m !== 'full').map(([id]) => id)]);
  let shown = pool;
  if (p.setFilter === 'full') shown = shown.filter((q) => q.marks >= 8 || isEssayQuestion(q));
  if (p.setFilter === 'quick') shown = shown.filter((q) => q.marks < 8 && !isEssayQuestion(q));
  if (p.setFilter === 'essay') shown = shown.filter((q) => isEssayQuestion(q));
  if (p.setFilter === 'weak') shown = shown.filter((q) => weakIds.has(q.id));
  const tiered = ['mathematics', 'combined-science', 'biology', 'chemistry', 'physics'].includes(subject.id);
  const custom = loadCustomPapers().find((paper) => customPaperKey(paper.id) === p.paper);
  const board = normaliseBoard(app.ws.profile?.exam_boards?.[subject.id] || defaultBoardFor(subject.id) || '');
  const filters: { key: typeof p.setFilter; label: string }[] = [
    { key: 'all', label: 'All' },
    { key: 'full', label: 'Longer questions' },
    { key: 'quick', label: 'Quick marks' },
    { key: 'essay', label: 'Essays' },
    { key: 'weak', label: 'Weak spots' },
  ];
  const totalMarks = pool.reduce((n, q) => n + q.marks, 0);
  return `
    ${saved && !saved.finished && saved.subjectId === subject.id ? `<div class="pq-resume">
      <span class="pq-resume-icon">${icon('history')}</span>
      <div class="pq-resume-main"><strong>Resume saved attempt</strong><small>${esc(saved.title)} · question ${Math.min(saved.index + 1, saved.ids.length)} of ${saved.ids.length}</small></div>
      <button type="button" class="btn btn-primary btn-sm" data-action="papers-resume">${icon('play')} Resume</button>
      <button type="button" class="btn btn-ghost btn-sm" data-action="papers-discard">Discard</button>
    </div>` : ''}

    <div class="pq-paper-row">
      <div class="pq-paper-tabs" role="tablist" aria-label="Paper">
        ${tabsForSubject(subject.id).map((pp) => `<button type="button" class="seg-tab ${p.paper === pp.id ? 'is-active' : ''}" role="tab" aria-selected="${p.paper === pp.id}" data-action="papers-paper" data-paper="${esc(pp.id)}">${esc(pp.label)}${pp.custom ? ` <span class="pq-custom-tag">Imported</span>` : ''}</button>`).join('')}
      </div>
      ${custom ? `<div class="pq-custom-actions">
        <button type="button" class="link-btn small" data-action="papers-edit-custom" data-id="${esc(custom.id)}">${icon('pencil')} Edit imported paper</button>
        <button type="button" class="link-btn small danger" data-action="papers-delete-custom" data-id="${esc(custom.id)}">${icon('trash-2')} Delete</button>
      </div>` : ''}
    </div>
    ${(() => {
      const scheme = schemeForQuestion({ subjectId: subject.id, paper: custom ? '' : p.paper }, board);
      const line = describeScheme(scheme, custom ? '' : p.paper);
      return `<div class="pq-scheme-card">${icon('badge-check')} <div><strong>${esc(line)}</strong><span>Exam board and mark scheme detected automatically. Marking matches the local mark scheme first and only asks AI for ambiguous wording and essays.</span></div></div>`;
    })()}

    <div class="pq-toolbar">
      <div class="pq-filters">
        <label class="pq-filter"><span>Topic</span>
          <select class="select" data-change="papers-topic" aria-label="Filter by topic">
            <option value="all" ${p.topic === 'all' ? 'selected' : ''}>All topics (${all.length})</option>
            ${topics.map((t) => `<option value="${esc(t)}" ${p.topic === t ? 'selected' : ''}>${esc(t)}</option>`).join('')}
          </select>
        </label>
        ${tiered ? `<div class="pq-filter"><span>Tier</span><div class="pq-tier" role="group" aria-label="Tier">
          ${(['all', 'foundation', 'higher'] as const).map((t) => `<button type="button" class="chip ${p.tier === t ? 'is-active' : ''}" data-action="papers-tier" data-tier="${t}" aria-pressed="${p.tier === t}">${t === 'all' ? 'All' : t === 'foundation' ? 'Foundation' : 'Higher'}</button>`).join('')}
        </div></div>` : ''}
      </div>
      <div class="pq-start-wrap">
        <button type="button" class="btn btn-primary" data-action="papers-start" data-mode="paper" ${pool.length === 0 ? 'disabled' : ''}>${icon('play')} Start full paper</button>
        <button type="button" class="btn btn-secondary" data-action="papers-start" data-mode="practice" ${pool.length === 0 ? 'disabled' : ''}>${icon('zap')} Quick practice</button>
        <button type="button" class="btn btn-ghost btn-sm" data-action="open-paper-import">${icon('file-up')} Import paper</button>
      </div>
    </div>
    <p class="pq-disclaimer">${icon('info')}<span>${custom ? 'This is your imported paper. Check the mark scheme against the official version before trusting a score.' : 'These are original exam-style questions with mark schemes, not official exam-board papers. Official papers and mark schemes are linked below.'} ${board ? `Your board: ${esc(board)}.` : ''}</span></p>
    <div class="pq-list-meta">
      <span class="pq-list-stat">${plural(pool.length, 'question')} · ${totalMarks} marks${p.topic !== 'all' ? ` · ${esc(p.topic)}` : ''}</span>
      <div class="pq-filter-chips" role="group" aria-label="Filter questions">
        ${filters.map((f) => `<button type="button" class="chip chip-sm ${p.setFilter === f.key ? 'is-active' : ''}" data-action="papers-set-filter" data-filter="${f.key}" aria-pressed="${p.setFilter === f.key}">${esc(f.label)}</button>`).join('')}
      </div>
      <button type="button" class="link-btn small" data-action="papers-history-toggle" aria-expanded="${p.showHistory}">${icon('history')} ${p.showHistory ? 'Hide history' : 'History'}</button>
    </div>

    ${p.showHistory ? historyHtml(app, subject.id) : ''}
    ${shown.length === 0 ? `<div class="empty-state compact">${icon('inbox')}<h3>No questions match these filters</h3><p>Try another topic, tier or filter.</p><button type="button" class="btn btn-secondary btn-sm" data-action="papers-set-filter" data-filter="all">Show all questions</button></div>` : `<div class="pq-cards">
      ${shown.map((q) => {
        const open = p.openId === q.id;
        const savedMark = p.results[q.id];
        const qTier = q.tier === 'higher' ? 'Higher' : q.tier === 'foundation' ? 'Foundation' : '';
        return `<article class="pq-card ${open ? 'is-open' : ''}">
          <div class="pq-card-top">
            <div class="pq-card-meta">
              <span class="pq-topic-line">${esc(q.topic)}${q.subtopic ? ` · ${esc(q.subtopic)}` : ''}</span>
              <div class="pq-badges">
                <span class="pq-marks">${q.marks} mark${q.marks === 1 ? '' : 's'}</span>
                <span class="pq-badge">${isEssayQuestion(q) ? 'Essay' : isMatchingQuestion(q) ? 'Matching' : q.marks >= 6 ? 'Extended' : q.type === 'calculate' ? 'Calculate' : 'Short'}</span>
                ${qTier ? `<span class="pq-tier pq-badge">${qTier}</span>` : ''}
                ${savedMark && savedMark !== 'full' ? `<span class="pq-weak-flag">${icon('triangle-alert')} ${savedMark === 'none' ? 'Missed before' : 'Partly marked'}</span>` : ''}
              </div>
            </div>
            ${savedMark ? `<span class="pq-saved-mark pq-saved-${savedMark}">${savedMark === 'full' ? 'Full marks' : savedMark === 'partial' ? 'Partly marked' : 'Missed'}</span>` : ''}
          </div>
          <div class="pq-question">${esc(q.question)}</div>
          ${q.sourceText ? `<blockquote class="pq-source">${esc(q.sourceText)}</blockquote>` : ''}
          <div class="pq-card-actions">
            <button type="button" class="btn btn-secondary btn-sm" data-action="papers-start-one" data-id="${esc(q.id)}">${icon('play')} Practise this</button>
            <button type="button" class="btn btn-ghost btn-sm" data-action="papers-toggle" data-id="${esc(q.id)}" aria-expanded="${open}">${icon(open ? 'chevron-down' : 'chevron-right')} ${open ? 'Hide mark scheme' : 'Mark scheme'}</button>
          </div>
          ${open ? `<div class="pq-scheme pq-scheme-list">
            <h4>${icon('clipboard-check')} Mark scheme <span>${q.marks} marks</span></h4>
            <ul class="pq-markpoints">
              ${q.markScheme.map((point) => `<li><span class="pq-mp-mark">${point.mark}</span><span class="pq-point-text">${esc(point.text)}</span></li>`).join('')}
            </ul>
            ${q.guidance ? `<div class="pq-guidance">${icon('lightbulb')}<span>${esc(q.guidance)}</span></div>` : ''}
          </div>` : ''}
        </article>`;
      }).join('')}
    </div>`}
    ${boardLinksHtml(app, subject.id)}
  `;
}

export function renderPapersEmbedded(app: App, subjectId: string): string {
  const p = app.ui.papers;
  const subject = syncPaperSubject(app, subjectId);
  const tabs = tabsForSubject(subject.id);
  if (p.attempt && p.attempt.subjectId === subject.id) {
    return `<div class="papers-embedded" style="--subj:${subject.color};--subj-tint:${tint(subject.color, 0.1)}">${attemptHtml(app)}</div>`;
  }
  return `<div class="papers-embedded" style="--subj:${subject.color};--subj-tint:${tint(subject.color, 0.1)}">
    <div class="pq-paper-tabs" role="tablist" aria-label="Paper">
      ${tabs.map((pp) => `<button type="button" class="seg-tab ${p.paper === pp.id ? 'is-active' : ''}" role="tab" aria-selected="${p.paper === pp.id}" data-action="papers-paper" data-paper="${esc(pp.id)}">${esc(pp.label)}</button>`).join('')}
    </div>
    ${listHtml(app)}
  </div>`;
}

export function renderPapers(app: App): string {
  const p = app.ui.papers;
  const subject = syncPaperSubject(app);
  const subjects = visiblePaperSubjects(app);
  if (!subjects.some((s) => s.id === subject.id)) subjects.push(subject);
  const tabs = subjects.map((s) => {
    const n = PAPER_SUBJECTS.find((x) => x.id === s.id)?.papers.length || 0;
    const active = s.id === subject.id;
    return `<button type="button" class="pq-subject ${active ? 'is-active' : ''}" data-action="papers-subject" data-id="${s.id}" aria-pressed="${active}" style="--subj:${s.color};--subj-tint:${tint(s.color, 0.12)}">
      <span class="pq-subject-icon">${icon(s.icon)}</span>
      <span><strong>${esc(s.label)}</strong><small>${n} paper${n === 1 ? '' : 's'}${loadCustomPapers().some((paper) => paper.subjectId === s.id) ? ' · imported' : ''}</small></span>
    </button>`;
  }).join('');
  return `<div class="view papers-view ${p.view === 'attempt' ? 'is-running' : ''}" style="--subj:${subject.color};--subj-tint:${tint(subject.color, 0.1)}">
    ${p.view === 'attempt' && p.attempt ? attemptHtml(app) : `
      <header class="view-head">
        <div>
          <p class="eyebrow">Exam practice</p>
          <h1 class="view-title">Exam practice</h1>
          <p class="view-sub">Answer on your own, mark strictly against the mark scheme, then review every mistake.</p>
        </div>
        <div class="head-actions">
          <button type="button" class="btn btn-secondary" data-action="open-help" data-topic="practice">${icon('circle-help')} How it works</button>
        </div>
      </header>
      ${sectionTabs(app, 'practice')}
      <div class="pq-subjects" role="tablist" aria-label="Practice subject">${tabs}</div>
      ${listHtml(app)}
    `}
  </div>`;
}
