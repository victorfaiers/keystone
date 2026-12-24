import type { App } from '../app';
import { KNOWLEDGE } from '../data/ko';
import { esc, icon } from '../ui';

export function renderCoverCheckOverlay(app: App): string {
  const c = app.ui.cover;
  if (!c) return '';
  const entry = KNOWLEDGE.find((e) => e.id === c.entryId);
  if (!entry) return '';
  const got = entry.keyPoints.filter((_, i) => c.checked[i] === 'got').length;
  const missed = entry.keyPoints.length - got;
  const header = `<header class="cover-head">
    <div>
      <p class="cover-kicker">Cover &amp; Check</p>
      <h2>${esc(entry.title)}</h2>
    </div>
    <div class="cover-head-actions">
      ${c.phase === 'recall' ? `<button type="button" class="btn btn-ghost btn-sm ${c.timed ? 'is-on' : ''}" data-action="cover-timer">${icon('timer')} ${c.timed ? '<span data-cover-timer>2:00</span>' : '2 min timer'}</button>` : ''}
      <button type="button" class="icon-btn" data-action="cover-close" aria-label="Close Cover and Check">${icon('x')}</button>
    </div>
  </header>`;

  if (c.phase === 'recall') {
    return `<div class="cover-overlay">
      <div class="cover-backdrop" data-action="cover-close"></div>
      <section class="cover-card" role="dialog" aria-modal="true" aria-label="Cover and Check: ${esc(entry.title)}">
        ${header}
        <p class="cover-instruction">Write everything you remember about this topic. Then uncover the organiser and tick what you got.</p>
        <textarea id="cover-written" class="cover-textarea" data-input="cover-written" placeholder="Type your recall here…" spellcheck="true" autofocus>${esc(c.written)}</textarea>
        <div class="cover-actions">
          <button type="button" class="btn btn-primary" data-action="cover-reveal">${icon('eye')} Show organiser</button>
          <button type="button" class="btn btn-ghost" data-action="cover-close">Cancel</button>
        </div>
      </section>
    </div>`;
  }

  if (c.phase === 'check') {
    return `<div class="cover-overlay">
      <div class="cover-backdrop" data-action="cover-close"></div>
      <section class="cover-card cover-card-wide" role="dialog" aria-modal="true" aria-label="Check your recall: ${esc(entry.title)}">
        ${header}
        <div class="cover-check-grid">
          <div class="cover-recall-panel">
            <h3>Your recall</h3>
            ${c.written.trim() ? `<div class="cover-recall-text">${esc(c.written)}</div>` : '<p class="cover-empty">You did not write anything this time. Read the organiser, then try again without looking.</p>'}
          </div>
          <div class="cover-scheme-panel">
            <h3>Organiser <small>${got}/${entry.keyPoints.length} recalled</small></h3>
            <ul class="cover-points">
              ${entry.keyPoints.map((point, i) => {
                const ok = c.checked[i] === 'got';
                return `<li class="${ok ? 'is-got' : ''}">
                  <label class="cover-point-check">
                    <input type="checkbox" data-change="cover-check" data-index="${i}" ${ok ? 'checked' : ''} />
                    <span class="cover-tick" aria-hidden="true">${icon('check')}</span>
                    <span>${esc(point)}</span>
                  </label>
                </li>`;
              }).join('')}
            </ul>
            ${entry.formulas?.length ? `<div class="cover-formulas"><strong>Formulas</strong><ul>${entry.formulas.map((f) => `<li>${esc(f)}</li>`).join('')}</ul></div>` : ''}
          </div>
        </div>
        <div class="cover-actions">
          <button type="button" class="btn btn-primary" data-action="cover-finish">${icon('check-check')} Finish check · ${got}/${entry.keyPoints.length}</button>
          <button type="button" class="btn btn-ghost" data-action="cover-restart">${icon('rotate-ccw')} Try again</button>
        </div>
      </section>
    </div>`;
  }

  return `<div class="cover-overlay">
    <div class="cover-backdrop" data-action="cover-close"></div>
    <section class="cover-card" role="dialog" aria-modal="true" aria-label="Cover and Check result: ${esc(entry.title)}">
      ${header}
      <div class="cover-result">
        <div class="cover-result-score"><strong>${got}<span>/${entry.keyPoints.length}</span></strong><small>points recalled</small></div>
        <div class="cover-result-copy">
          <h3>${missed === 0 ? 'Full recall.' : missed <= 2 ? 'Close. Fix the gaps.' : 'Worth another pass.'}</h3>
          <p>${missed === 0 ? 'You recalled every key point without looking.' : `You missed ${missed} point${missed === 1 ? '' : 's'}. Read them once, then run Cover & Check again tomorrow.`}</p>
        </div>
      </div>
      ${missed > 0 ? `<div class="cover-missed">
        <h3>Missed points</h3>
        <ul>${entry.keyPoints.map((point, i) => (c.checked[i] === 'got' ? '' : `<li>${esc(point)}</li>`)).join('')}</ul>
      </div>` : ''}
      <div class="cover-actions">
        <button type="button" class="btn btn-primary" data-action="cover-restart">${icon('rotate-ccw')} Try again</button>
        <button type="button" class="btn btn-secondary" data-action="cover-close">Close</button>
      </div>
    </section>
  </div>`;
}
