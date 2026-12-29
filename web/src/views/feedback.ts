import type { App } from '../app';
import { esc, icon } from '../ui';
import { modalHeader } from './sync';

const KINDS: { key: 'idea' | 'bug' | 'content' | 'other'; label: string; icon: string }[] = [
  { key: 'idea', label: 'Idea', icon: 'lightbulb' },
  { key: 'bug', label: 'Something is broken', icon: 'circle-alert' },
  { key: 'content', label: 'Study content', icon: 'book-open' },
  { key: 'other', label: 'Other', icon: 'message-square' },
];

/** Feedback form: works with or without an account. Goes to the server owner's admin panel. */
export function renderFeedbackModal(app: App): string {
  const f = app.ui.feedback;
  const sent = f.sent;
  return `<div class="modal-backdrop" data-action="modal-backdrop">
    <div class="modal" role="dialog" aria-modal="true" aria-label="Send feedback">
      ${modalHeader('Feedback', 'Tell us what to <em>improve.</em>')}
      <div class="modal-body">
        ${sent ? `<div class="ai-test-result is-ok">${icon('circle-check')} <span>${esc(f.error || 'Thank you. Your feedback was sent.')}</span></div>
          <div class="modal-actions"><button type="button" class="btn btn-primary" data-action="close-modal">Close</button></div>`
          : `<form class="feedback-form" data-form="feedback">
          <div class="field">
            <span class="field-label">What is it about?</span>
            <div class="feedback-kinds" role="group" aria-label="Feedback type">
              ${KINDS.map((k) => `<button type="button" class="feedback-kind ${f.kind === k.key ? 'is-active' : ''}" data-action="feedback-kind" data-kind="${k.key}" aria-pressed="${f.kind === k.key}">${icon(k.icon)} ${k.label}</button>`).join('')}
            </div>
          </div>
          <div class="field">
            <label class="field-label" for="feedback-message">Your message</label>
            <textarea class="input" id="feedback-message" name="message" maxlength="4000" placeholder="Tell us what happened, or what would make Keystone better…" required>${esc(f.message)}</textarea>
          </div>
          ${f.error ? `<div class="ai-test-result is-error">${icon('circle-alert')} <span>${esc(f.error)}</span></div>` : ''}
          <div class="modal-actions">
            <button type="submit" class="btn btn-primary" ${f.busy ? 'disabled' : ''}>${icon(f.busy ? 'loader-circle' : 'send')} ${f.busy ? 'Sending…' : 'Send feedback'}</button>
          </div>
          <p class="field-help">${icon('info')} <span>Your message goes to whoever runs this Keystone server. It works with or without an account. Do not include passwords.</span></p>
        </form>`}
      </div>
    </div>
  </div>`;
}

/** Shortcut button HTML shared by Help, Settings and the More menu. */
export function feedbackButton(label = 'Send feedback', cls = 'btn btn-secondary btn-sm'): string {
  return `<button type="button" class="${cls}" data-action="open-feedback">${icon('message-square')} ${label}</button>`;
}
