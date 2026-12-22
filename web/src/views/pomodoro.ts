import type { App } from '../app';
import { findSubtopic } from '../taskLinks';
import { formatTimer, loadPomo, modeLabel, sessionsToday, weekFocusMinutes } from '../pomodoro';
import type { PomodoroMode } from '../uistate';
import { esc, icon } from '../ui';

function ringHtml(app: App, remaining: number, total: number, mode: PomodoroMode): string {
  const r = 92;
  const circ = 2 * Math.PI * r;
  const frac = total > 0 ? Math.max(0, Math.min(1, remaining / total)) : 0;
  return `<div class="pomo-dial pomo-dial-${mode}">
    <svg viewBox="0 0 220 220" aria-hidden="true">
      <circle cx="110" cy="110" r="${r}" class="pomo-ring-bg" />
      <circle cx="110" cy="110" r="${r}" class="pomo-ring-fill" stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${(circ * (1 - frac)).toFixed(1)}" />
    </svg>
    <div class="pomo-dial-text">
      <span class="pomo-dial-mode">${esc(modeLabel(mode))}</span>
      <strong id="pomodoro-display" data-focus-timer>${formatTimer(remaining)}</strong>
      <span class="pomo-dial-state" data-focus-state>${app_state_text(remaining)}</span>
    </div>
  </div>`;
}

function app_state_text(remaining: number): string {
  return remaining <= 0 ? 'Block finished' : '';
}

/** Text for what the current focus block is for. */
export function pomoTargetText(app: App): { title: string; detail: string } | null {
  const store = loadPomo();
  const target = store.target;
  if (target) {
    const subject = app.catalog.find((s) => s.id === target.subjectId);
    if (target.subtopicId) {
      const ref = findSubtopic(app, target.subjectId, target.subtopicId, target.topicId, target.paperId);
      return {
        title: target.taskTitle || ref?.subtopicTitle || 'Subtopic revision',
        detail: [subject?.name, ref?.topicTitle].filter(Boolean).join(' · '),
      };
    }
    return {
      title: target.taskTitle || target.label || 'Focus block',
      detail: subject?.name || '',
    };
  }
  if (store.subjectId) {
    const subject = app.catalog.find((s) => s.id === store.subjectId);
    return { title: subject?.name || store.subjectId, detail: 'Subject focus' };
  }
  return null;
}

/** Pomodoro panel used by the Study hub. */
export function renderPomodoroPanel(app: App): string {
  const focus = app.ui.focus;
  const cfg = app.ui.pomodoro;
  const store = loadPomo();
  const today = sessionsToday(store.log);
  const todayFocus = today.filter((s) => s.mode === 'focus');
  const todayMinutes = todayFocus.reduce((n, s) => n + s.minutes, 0);
  const week = weekFocusMinutes(store.log);
  const maxMinutes = Math.max(30, ...week.map((d) => d.minutes));
  const target = pomoTargetText(app);
  const modes: PomodoroMode[] = ['focus', 'short', 'long'];

  return `<section class="study-timer panel" aria-label="Pomodoro timer">
    <div class="seg-tabs pomo-modes" role="tablist" aria-label="Timer mode">
      ${modes.map((m) => `<button type="button" class="seg-tab ${focus.mode === m ? 'is-active' : ''}" role="tab" aria-selected="${focus.mode === m}" data-action="pomo-mode" data-mode="${m}">${esc(modeLabel(m))} · ${m === 'focus' ? cfg.focusMin : m === 'short' ? cfg.shortMin : cfg.longMin}m</button>`).join('')}
    </div>
    ${ringHtml(app, focus.remaining, focus.total, focus.mode)}
    <div class="pomo-target ${target ? 'has-target' : ''}">
      <span class="pomo-target-label">${icon('target')} ${focus.mode === 'focus' ? 'Studying' : 'Break'}</span>
      ${target
        ? `<strong>${esc(target.title)}</strong>${target.detail ? `<small>${esc(target.detail)}</small>` : ''}<button type="button" class="icon-btn subtle" data-action="study-clear-target" aria-label="Clear study target" title="Clear target">${icon('x')}</button>`
        : `<span class="pomo-target-empty">Pick a task or subject to start.</span>`}
    </div>
    <div class="pomo-rounds" aria-label="Focus rounds completed: ${focus.round} of ${cfg.rounds}">
      ${Array.from({ length: cfg.rounds }, (_, i) => `<span class="pomo-round ${i < focus.round ? 'is-done' : ''} ${i === focus.round && focus.mode === 'focus' ? 'is-now' : ''}"></span>`).join('')}
      <small>${focus.round} of ${cfg.rounds} rounds before a long break</small>
    </div>
    <div class="pomo-controls">
      <button type="button" class="pomo-btn pomo-btn-ghost" data-action="focus-reset" aria-label="Reset timer" title="Reset this block">${icon('rotate-ccw')}</button>
      <button type="button" class="pomo-btn pomo-btn-primary" data-action="focus-toggle" id="pomo-toggle">${icon(focus.running ? 'pause' : 'play')} <span>${focus.running ? 'Pause' : focus.remaining < focus.total ? 'Resume' : focus.mode === 'focus' ? 'Start focus' : 'Start break'}</span></button>
      <button type="button" class="pomo-btn pomo-btn-ghost" data-action="pomo-skip" aria-label="Skip to next block" title="Skip to next block">${icon('chevron-right')}</button>
    </div>
    <div class="pomo-today-row">
      <span>${icon('check-check')} <b>${todayFocus.length}</b> ${todayFocus.length === 1 ? 'block' : 'blocks'} today</span>
      <span><b>${todayMinutes}</b> min focused</span>
    </div>
    <div class="pomo-week" role="img" aria-label="Focus minutes over the last seven days">
      ${week.map((d) => `<div class="pomo-day ${d.isToday ? 'is-today' : ''}" title="${d.label}: ${d.minutes} min">
        <span class="pomo-day-bar"><i style="height:${Math.round((d.minutes / maxMinutes) * 100)}%"></i></span>
        <small>${d.label.slice(0, 1)}</small>
      </div>`).join('')}
    </div>
    <details class="pomo-settings">
      <summary>${icon('sliders-horizontal')} Timer settings</summary>
      <form data-form="pomodoro" class="pomo-form" novalidate>
        <div class="pomo-field-grid">
          <label class="field"><span class="field-label">Focus min</span><input class="input" type="number" name="focusMin" min="5" max="120" step="1" value="${cfg.focusMin}" inputmode="numeric" /></label>
          <label class="field"><span class="field-label">Short break</span><input class="input" type="number" name="shortMin" min="1" max="60" step="1" value="${cfg.shortMin}" inputmode="numeric" /></label>
          <label class="field"><span class="field-label">Long break</span><input class="input" type="number" name="longMin" min="5" max="90" step="1" value="${cfg.longMin}" inputmode="numeric" /></label>
          <label class="field"><span class="field-label">Rounds</span><input class="input" type="number" name="rounds" min="2" max="8" step="1" value="${cfg.rounds}" inputmode="numeric" /></label>
        </div>
        <div class="pomo-checks">
          <label class="checkbox-row"><input type="checkbox" name="autoStartBreaks" ${cfg.autoStartBreaks ? 'checked' : ''} /><span>Auto-start breaks</span></label>
          <label class="checkbox-row"><input type="checkbox" name="autoStartFocus" ${cfg.autoStartFocus ? 'checked' : ''} /><span>Auto-start next focus</span></label>
        </div>
        <div class="pomo-form-actions">
          <button type="submit" class="btn btn-primary btn-sm">${icon('check')} Save</button>
          <button type="button" class="btn btn-ghost btn-sm" data-action="pomo-preset" data-preset="classic">25/5</button>
          <button type="button" class="btn btn-ghost btn-sm" data-action="pomo-preset" data-preset="deep">50/10</button>
          <button type="button" class="btn btn-ghost btn-sm" data-action="pomo-preset" data-preset="sprint">15/3</button>
        </div>
      </form>
    </details>
    ${today.length ? `<details class="pomo-log-wrap"><summary>Today's blocks</summary><ul class="pomo-log">${today.slice(0, 8).map((s) => `<li>${icon(s.mode === 'focus' ? 'timer' : 'clock')}<span>${esc(modeLabel(s.mode))} · ${s.minutes} min${s.label ? ` · ${esc(s.label)}` : ''}</span><small>${new Date(s.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</small></li>`).join('')}</ul></details>` : ''}
  </section>`;
}
