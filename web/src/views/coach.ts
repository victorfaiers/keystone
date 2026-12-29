import type { App } from '../app';
import { coachQuickSteps, collectCoachFacts, loadCoachPlan } from '../coach';
import type { CoachFacts } from '../coach';
import { isOnline, ownAiKeyActive } from '../core';
import { roleInfo, normalizeRole } from '../profileStore';
import { esc, fmtRelative, icon, plural, renderMarkdown } from '../ui';
import { formatFocusMinutes } from './friends';

function factsList(facts: CoachFacts): string {
  const rows: string[] = [];
  const red = facts.weakTopics.filter((t) => t.status === 'red').length;
  const amber = facts.weakTopics.filter((t) => t.status === 'amber').length;
  rows.push(
    facts.weakTopics.length
      ? `<li><strong>Weak topics:</strong> ${red} red and ${amber} amber on your RAG tracker — ${facts.weakTopics.slice(0, 3).map((t) => `${esc(t.subject)}: ${esc(t.topic)}`).join('; ')}${facts.weakTopics.length > 3 ? '…' : ''}</li>`
      : '<li><strong>Weak topics:</strong> nothing marked red or amber yet. Rate a few subtopics on the RAG tracker so the coach can see them.</li>',
  );
  rows.push(
    facts.mistakeStrands.length
      ? `<li><strong>Practice mistakes:</strong> ${facts.mistakeStrands.reduce((n, s) => n + s.due, 0)} due now across ${plural(facts.mistakeStrands.length, 'weak spot')} — ${facts.mistakeStrands.slice(0, 2).map((s) => `${esc(s.subject)}: ${esc(s.topic)}`).join('; ')}</li>`
      : '<li><strong>Practice mistakes:</strong> none saved. Do a practice set so the coach can spot patterns.</li>',
  );
  if (facts.recentPractice.length) {
    rows.push(`<li><strong>Recent practice:</strong> ${facts.recentPractice.slice(0, 3).map((p) => `${esc(p.title)} ${p.score}%`).join(' · ')}</li>`);
  }
  rows.push(
    facts.timetable.length
      ? `<li><strong>Revision timetable:</strong> ${plural(facts.timetable.length, 'block')} planned — next: ${esc(facts.timetable[0].subject)} at ${esc(facts.timetable[0].time)}</li>`
      : '<li><strong>Revision timetable:</strong> no blocks planned in the next seven days. Add revision priorities on the Calendar to fill it.</li>',
  );
  rows.push(
    facts.tasks.length
      ? `<li><strong>Open tasks:</strong> ${facts.tasks.slice(0, 3).map((t) => `${esc(t.title)}${t.due ? ` (${esc(t.due)})` : ''}`).join('; ')}</li>`
      : '<li><strong>Open tasks:</strong> none due soon.</li>',
  );
  rows.push(
    `<li><strong>Focus:</strong> ${esc(formatFocusMinutes(facts.focus.weekMinutes))} this week · ${facts.focus.streakDays > 0 ? `${facts.focus.streakDays} day streak` : 'no streak yet'} · ${esc(formatFocusMinutes(facts.focus.todayMinutes))} today</li>`,
  );
  return `<ul class="coach-facts-list">${rows.join('')}</ul>`;
}

/** The AI study coach page: reads real results and suggests what to review next. */
export function renderCoach(app: App): string {
  if (!app.ws.profile) return '';
  const facts = collectCoachFacts(app);
  const saved = loadCoachPlan(app);
  const ui = app.ui.coach;
  const text = ui.text || saved?.text || '';
  const at = ui.at ?? saved?.at ?? null;
  const ownKey = ui.text ? ui.ownKey : Boolean(saved?.ownKey);
  const online = isOnline();
  const ownActive = ownAiKeyActive();
  const role = normalizeRole(app.ui.account?.role);
  const planLabel = ownActive
    ? 'Your own API key'
    : app.ui.account
      ? `${roleInfo(role).label} plan${app.ui.account.plan?.remaining != null ? ` · ${app.ui.account.plan.remaining} AI requests left today` : ''}`
      : 'Sign in or add your own API key';
  const red = facts.weakTopics.filter((t) => t.status === 'red').length;
  const amber = facts.weakTopics.filter((t) => t.status === 'amber').length;
  const dueMistakes = facts.mistakeStrands.reduce((n, s) => n + s.due, 0);
  const nextBlock = facts.timetable[0];
  const quick = coachQuickSteps(app, facts);
  const quickHtml = quick
    .map((s, i) => `<button type="button" class="coach-step" data-action="go" data-route="${s.route}">
        <span class="coach-step-num">${i + 1}</span>
        <span class="coach-step-icon">${icon(s.icon)}</span>
        <span class="coach-step-copy"><strong>${esc(s.title)}</strong><small>${esc(s.detail)}</small></span>
        ${icon('arrow-right')}
      </button>`)
    .join('');
  return `<section class="view coach-view" aria-label="Study coach">
    <header class="view-head coach-head">
      <div>
        <p class="eyebrow">${icon('compass')} Study coach</p>
        <h1 class="view-title">What to revise <em>next.</em></h1>
        <p class="view-sub">Your coach reads your real results — RAG marks, practice mistakes, test scores, revision timetable, tasks and focus time — and turns them into a short plan.</p>
      </div>
      <div class="head-actions">
        <button type="button" class="btn btn-ghost btn-sm" data-action="open-settings" data-tab="ai">${icon('key-round')} AI settings</button>
      </div>
    </header>

    <div class="coach-stats">
      <div class="coach-stat ${red > 0 ? 'is-warn' : ''}">
        <span class="coach-stat-icon">${icon('target')}</span>
        <div><strong>${facts.weakTopics.length}</strong><small>${red} red · ${amber} amber weak topics</small></div>
      </div>
      <div class="coach-stat ${dueMistakes > 0 ? 'is-warn' : ''}">
        <span class="coach-stat-icon">${icon('rotate-ccw')}</span>
        <div><strong>${dueMistakes}</strong><small>practice mistakes due now</small></div>
      </div>
      <div class="coach-stat">
        <span class="coach-stat-icon">${icon('calendar-clock')}</span>
        <div><strong>${nextBlock ? esc(nextBlock.time) : '—'}</strong><small>${nextBlock ? `next block: ${esc(nextBlock.subject)}` : 'no blocks planned yet'}</small></div>
      </div>
      <div class="coach-stat">
        <span class="coach-stat-icon">${icon('flame')}</span>
        <div><strong>${facts.focus.streakDays}</strong><small>${facts.focus.streakDays === 1 ? 'day' : 'days'} streak · ${esc(formatFocusMinutes(facts.focus.weekMinutes))} this week</small></div>
      </div>
    </div>

    <div class="coach-grid">
      <section class="coach-card coach-quick" aria-label="Start here">
        <div class="coach-card-head">
          <h2>${icon('zap')} Start here</h2>
          <span class="coach-tag">Worked out on this device · works offline</span>
        </div>
        <div class="coach-steps">${quickHtml}</div>
        <p class="field-help">${icon('info')} <span>These steps come straight from your data. The AI coach below turns the same facts into a fuller plan.</span></p>
      </section>

      <section class="coach-card coach-ai" aria-label="AI study coach">
        <div class="coach-card-head">
          <h2>${icon('sparkles')} AI study coach</h2>
          <span class="coach-tag">${ownKey ? icon('key-round') + ' Own API key' : icon('gauge') + ' ' + esc(planLabel)}</span>
        </div>
        <div class="coach-ai-actions">
          <button type="button" class="btn btn-primary" data-action="coach-generate" ${ui.loading || !online ? 'disabled' : ''}>
            ${icon(ui.loading ? 'loader-circle' : 'sparkles', ui.loading ? 'spin' : '')} ${ui.loading ? 'Reading your results…' : text ? 'Refresh my plan' : 'Build my study plan'}
          </button>
          ${text ? `<button type="button" class="btn btn-ghost btn-sm" data-action="coach-clear">${icon('trash-2')} Clear plan</button>` : ''}
        </div>
        ${!online ? `<div class="settings-note">${icon('cloud-off')} <span>You are offline. The Start here steps still work. The AI coach needs a connection (or your own key with internet).</span></div>` : ''}
        ${ui.error ? `<div class="ai-test-result is-error" role="alert">${icon('circle-alert')} <span>${esc(ui.error)}</span></div>` : ''}
        ${ui.loading ? `<div class="coach-loading" role="status"><span class="coach-loading-bar"></span><p>Looking at your mistakes, weak topics and timetable…</p></div>` : ''}
        ${text && !ui.loading ? `<article class="coach-answer markdown" id="coach-answer">${renderMarkdown(text)}</article>
          <p class="coach-meta">${icon('clock')} Built ${esc(at ? fmtRelative(at) : 'just now')} from your saved progress · ${ownKey ? 'your own AI key' : 'Keystone server AI (plan limits apply)'} · Check important facts against your exam board.</p>` : ''}
        ${!text && !ui.loading ? `<div class="coach-empty">
          <span class="coach-empty-icon">${icon('compass')}</span>
          <p>Press <strong>Build my study plan</strong>. The coach looks at your RAG marks, due mistakes, test scores, timetable and tasks, then suggests what to review next.</p>
          <p class="field-help">${icon('lock')} <span>Your data is summarised into one prompt. With your own key it goes straight to your provider; otherwise it goes through your Keystone server. Plan limits apply exactly as they do for the tutor.</span></p>
        </div>` : ''}
      </section>
    </div>

    <section class="coach-card coach-sees" aria-label="What the coach reads">
      <div class="coach-card-head">
        <h2>${icon('scan-eye')} What the coach reads</h2>
        <span class="coach-tag">${plural(facts.weakTopics.length, 'weak topic')} · ${plural(facts.mistakeStrands.length, 'weak spot')} · ${plural(facts.timetable.length, 'block')}</span>
      </div>
      ${factsList(facts)}
    </section>
  </section>`;
}
