import type { App } from '../app';
import { subjectInfo } from '../derive';
import { esc, fmtDuration, icon, renderCloze, renderMarkdown, tint } from '../ui';

const RATING_META = [
  { rating: 1, label: 'Again', key: '1', cls: 'rate-again', hint: 'Forgot it' },
  { rating: 2, label: 'Hard', key: '2', cls: 'rate-hard', hint: 'Struggled' },
  { rating: 3, label: 'Good', key: '3', cls: 'rate-good', hint: 'Got it' },
  { rating: 4, label: 'Easy', key: '4', cls: 'rate-easy', hint: 'Too easy' },
];

export function renderStudyOverlay(app: App): string {
  const s = app.ui.study;
  if (!s) return '';
  const { ws, catalog } = app;

  if (s.done || s.index >= s.queue.length) {
    const total = s.ratings.length;
    const again = s.ratings.filter((r) => r === 1).length;
    const hard = s.ratings.filter((r) => r === 2).length;
    const good = s.ratings.filter((r) => r === 3).length;
    const easy = s.ratings.filter((r) => r === 4).length;
    const accuracy = total ? Math.round(((total - again) / total) * 100) : 0;
    const elapsed = Math.max(1, Math.round((Date.now() - s.startedAt) / 1000));
    const nextDue = app.analytics.due_now;
    return `<div class="study-overlay study-complete-overlay" role="dialog" aria-modal="true" aria-label="Study session complete">
      <div class="study-complete">
        <div class="complete-burst" aria-hidden="true"><span></span><span></span><span></span><span></span></div>
        <span class="complete-icon">${icon('party-popper')}</span>
        <p class="eyebrow">${esc(s.modeLabel)}</p>
        <h2 class="complete-title">${total === 0 ? 'Nothing due — <em>nicely done.</em>' : 'Session <em>complete.</em>'}</h2>
        <p class="complete-sub">${total === 0 ? 'There were no cards ready in this queue. Add cards or try another deck.' : `You reviewed ${total} card${total === 1 ? '' : 's'} in ${fmtDuration(elapsed)}. Keystone has scheduled every next review.`}</p>
        ${total > 0 ? `<div class="complete-stats">
          <div><strong>${total}</strong><span>Reviewed</span></div>
          <div><strong>${accuracy}%</strong><span>Recalled</span></div>
          <div class="tone-again"><strong>${again}</strong><span>Again</span></div>
          <div class="tone-hard"><strong>${hard}</strong><span>Hard</span></div>
          <div class="tone-good"><strong>${good}</strong><span>Good</span></div>
          <div class="tone-easy"><strong>${easy}</strong><span>Easy</span></div>
        </div>` : ''}
        <div class="complete-next">${icon('calendar-days')} ${nextDue > 0 ? `${nextDue} card${nextDue === 1 ? '' : 's'} still due now — keep going if you have energy.` : 'Nothing else is due right now. Come back tomorrow or add new cards.'}</div>
        <div class="complete-actions">
          <button type="button" class="btn btn-primary btn-lg" data-action="study-again">${icon('zap')} Start another mix</button>
          <button type="button" class="btn btn-secondary btn-lg" data-action="study-close">Back to ${esc(s.modeLabel === 'Smart Mix' ? 'dashboard' : 'Recall')}</button>
        </div>
      </div>
    </div>`;
  }

  const card = s.queue[s.index];
  const subj = subjectInfo(catalog, card.subject_id);
  const tier = ws.profile ? (card.subject_id === 'mathematics' ? ws.profile.maths_tier : ['combined-science', 'biology', 'chemistry', 'physics'].includes(card.subject_id || '') ? ws.profile.science_tier : null) : null;
  const total = s.queue.length;
  const progress = Math.round((s.index / total) * 100);
  const isCloze = card.card_type === 'cloze';
  const frontHtml = isCloze ? renderCloze(card.front, s.revealed) : esc(card.front).replace(/\n/g, '<br />');
  const answerHtml = isCloze
    ? `${card.back ? `<div class="study-answer-main">${esc(card.back).replace(/\n/g, '<br />')}</div>` : ''}`
    : `<div class="study-answer-main">${esc(card.back).replace(/\n/g, '<br />')}</div>`;

  return `<div class="study-overlay" role="dialog" aria-modal="true" aria-label="Study session">
    <header class="study-top">
      <button type="button" class="icon-btn bordered study-close-btn" data-action="study-close" aria-label="End session">${icon('x')}</button>
      <div class="study-mode">
        <span class="study-mode-dot" style="background:${subj.color}"></span>
        <span>${esc(s.modeLabel)}</span>
        <small>${s.index + 1} / ${total}</small>
      </div>
      <button type="button" class="btn btn-ghost btn-sm" data-action="study-undo" ${s.logIds.length === 0 ? 'disabled' : ''}>${icon('undo-2')} Undo <kbd>U</kbd></button>
    </header>
    <div class="study-progress" aria-hidden="true"><span style="width:${progress}%"></span></div>

    <main class="study-stage">
      <div class="study-card ${s.revealed ? 'is-revealed' : ''}" style="--subj:${subj.color};--subj-tint:${tint(subj.color, 0.12)}">
        <div class="study-card-top">
          <span class="study-subject">${icon(subj.icon)} ${esc(subj.name)}${tier ? ` · ${tier === 'higher' ? 'Higher' : 'Foundation'}` : ''}</span>
          <span class="study-type">${isCloze ? 'Cloze' : 'Basic'} · ${esc(card.state === 'new' ? 'New card' : card.state === 'review' ? 'Review' : card.state === 'learning' ? 'Learning' : 'Relearning')}</span>
        </div>
        <div class="study-prompt ${isCloze ? 'is-cloze' : ''}">${frontHtml}</div>
        ${s.revealed ? `<div class="study-divider"><span>Answer</span></div>
          ${isCloze ? `<div class="study-cloze-full">${renderCloze(card.front, true)}</div>` : ''}
          ${(isCloze && !card.back.trim()) ? '' : `<div class="study-answer">${answerHtml}</div>`}
          ${card.explanation ? `<div class="study-explanation"><span class="explain-label">${icon('lightbulb')} Why it works</span><p>${esc(card.explanation).replace(/\n/g, '<br />')}</p></div>` : ''}
          ${s.ai ? `<div class="study-ai">
            <div class="study-ai-head">${icon('sparkles')} <strong>Tutor explanation</strong>${s.ai.loading ? '<span class="typing-label">Thinking…</span>' : ''}</div>
            ${s.ai.error ? `<p class="study-ai-error">${esc(s.ai.error)}</p>` : s.ai.text ? `<div class="study-ai-body">${renderMarkdown(s.ai.text)}</div>` : ''}
          </div>` : ''}
          <div class="study-ai-row">
            <button type="button" class="btn btn-ghost btn-sm" data-action="study-explain" ${s.ai?.loading ? 'disabled' : ''}>${icon('sparkles')} ${s.ai?.text ? 'Explain again' : 'Explain with AI'}</button>
            <span class="study-ai-hint">Uses your Omniroute tutor</span>
          </div>
          <div class="rating-grid" role="group" aria-label="How well did you recall it?">
            ${RATING_META.map((r) => {
              const preview = s.previews.find((p) => p.rating === r.rating);
              return `<button type="button" class="rate-btn ${r.cls}" data-action="study-rate" data-rating="${r.rating}">
                <span class="rate-top"><kbd>${r.key}</kbd><strong>${r.label}</strong><em>${esc(preview?.label || '')}</em></span>
                <small>${r.hint}</small>
              </button>`;
            }).join('')}
          </div>` : `<div class="study-reveal">
            <button type="button" class="btn btn-primary btn-xl" data-action="study-reveal">Show answer ${icon('corner-down-left')} <kbd>Space</kbd></button>
            <p>Say the answer out loud first, then reveal it.</p>
          </div>`}
      </div>
      <p class="study-tip">${icon('keyboard')} ${s.revealed ? 'Press 1–4 to rate · Space is disabled while choosing · U to undo' : 'Press Space or Enter to reveal'}</p>
    </main>
  </div>`;
}
