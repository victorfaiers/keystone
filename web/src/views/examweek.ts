// Exam week page: calm mode switch, minimum-day plan, load check and calm card.
import type { App } from '../app';
import {
  EXAM_WEEK_BRING, EXAM_WEEK_CHECKLIST, EXAM_WEEK_MAX_BLOCKS, EXAM_WEEK_MAX_MINUTES, EXAM_WEEK_MIN_OPTIONS, EXAM_WEEK_STUCK,
  buildMinimumDay, examWeekLoadCheck, isBreathingGuideOn, loadExamWeek,
} from '../examWeek';
import { dateFromKey } from '../revision';
import { esc, icon, plural, todayKey } from '../ui';

function attrsHtml(attrs: Record<string, string>): string {
  return Object.entries(attrs).map(([key, value]) => ` data-${esc(key)}="${esc(value)}"`).join('');
}

function weekdayName(date: string): string {
  try {
    return new Intl.DateTimeFormat('en-GB', { weekday: 'short' }).format(dateFromKey(date));
  } catch {
    return date;
  }
}

function dayMonth(date: string): string {
  try {
    return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' }).format(dateFromKey(date));
  } catch {
    return date;
  }
}

function dayLabel(date: string): string {
  return `${weekdayName(date)} ${dayMonth(date)}`;
}

function loadBarPct(blocks: number, minutes: number): number {
  if (blocks === 0 && minutes === 0) return 0;
  return Math.min(100, Math.round(Math.max(blocks / EXAM_WEEK_MAX_BLOCKS, minutes / EXAM_WEEK_MAX_MINUTES) * 100));
}

export function renderExamWeek(app: App): string {
  const state = loadExamWeek();
  const breathing = isBreathingGuideOn();
  const { steps, totalMinutes } = buildMinimumDay(app, state.minMinutes);
  const load = examWeekLoadCheck(app);
  const today = todayKey();
  const overloadedNames = load.overloaded.map((d) => dayLabel(d.date)).join(', ');
  return `<div class="view examweek-view">
    <header class="view-head ex-head">
      <div>
        <p class="eyebrow">${icon('heart')} Exam week</p>
        <h1 class="view-title">${state.on ? 'Take it one day at a time.' : 'A calmer exam week.'}</h1>
        <p class="view-sub">Minimum days, a load check and a calm card for the night before and the exam room. Everything here works offline and uses no AI.</p>
      </div>
      <div class="head-actions">
        <button type="button" class="ex-mode-switch ${state.on ? 'is-on' : ''}" data-action="examweek-toggle" role="switch" aria-checked="${state.on}">
          <span class="ex-mode-track" aria-hidden="true"><span class="ex-mode-knob"></span></span>
          <span class="ex-mode-text"><strong>${state.on ? 'Exam week mode is on' : 'Exam week mode is off'}</strong><small>${state.on ? 'Minimum days only. New work is paused.' : 'Turn on to pause new work and lower the load.'}</small></span>
        </button>
      </div>
    </header>

    ${state.on
      ? `<div class="ex-banner ex-banner-on" role="status">${icon('heart')}<div><strong>Exam week mode is on.</strong><span>New work is paused. Do only your minimum day, rest, and open the calm card if you feel stuck.</span></div><button type="button" class="btn btn-secondary btn-sm" data-action="go" data-route="timer">${icon('timer')} Open timer</button></div>`
      : `<div class="ex-banner ex-banner-off" role="status">${icon('info')}<div><strong>Exam week mode is off.</strong><span>Turn it on to pause new work and get a shorter, calmer plan for the week.</span></div></div>`}

    <section class="ex-section" aria-labelledby="ex-min-title">
      <div class="ex-section-head">
        <div>
          <h2 id="ex-min-title">${icon('timer')} Minimum day</h2>
          <p>Pick how much time you can give today. This plan uses your real due cards, open mistakes and RAG marks. Nothing new is added.</p>
        </div>
        <div class="ex-min-picker" role="group" aria-label="Minimum day length">
          ${EXAM_WEEK_MIN_OPTIONS.map((m) => `<button type="button" class="ex-min-option ${state.minMinutes === m ? 'is-active' : ''}" data-action="examweek-min" data-min="${m}" aria-pressed="${state.minMinutes === m}">${m} min</button>`).join('')}
        </div>
      </div>
      <div class="ex-min-total">
        <span class="ex-min-total-badge">${icon('clock')} About ${totalMinutes} minutes</span>
        <span>${plural(steps.length, 'small step')}. Stop when you finish — you do not have to do more.</span>
      </div>
      <ol class="ex-steps">
        ${steps.map((step, index) => `<li class="ex-step ex-step-${step.tone}">
          <span class="ex-step-num" aria-hidden="true">${index + 1}</span>
          <span class="ex-step-icon" aria-hidden="true">${icon(step.icon)}</span>
          <div class="ex-step-copy">
            <span class="ex-step-min">${icon('clock')} ${step.minutes} min</span>
            <strong>${esc(step.title)}</strong>
            <p>${esc(step.detail)}</p>
          </div>
          <button type="button" class="btn btn-secondary btn-sm ex-step-go" data-action="${esc(step.action)}"${attrsHtml(step.attrs)}>${esc(step.cta)} ${icon('arrow-right')}</button>
        </li>`).join('')}
      </ol>
      <p class="ex-note">${icon('info')} <span>Stop when the plan is done. If you have more energy after a break you can do another step, but you do not have to.${state.on ? ' New work stays paused while exam week mode is on.' : ''}</span></p>
    </section>

    <section class="ex-section" aria-labelledby="ex-load-title">
      <div class="ex-section-head">
        <div>
          <h2 id="ex-load-title">${icon('gauge')} Load check</h2>
          <p>Your next 7 days from the Calendar. A day is flagged when it has more than ${EXAM_WEEK_MAX_BLOCKS} open revision blocks or more than ${EXAM_WEEK_MAX_MINUTES} minutes.</p>
        </div>
        <div class="ex-load-actions">
          <button type="button" class="btn btn-ghost btn-sm" data-action="open-timetable-editor">${icon('calendar-clock')} Timetable editor</button>
          <button type="button" class="btn btn-secondary btn-sm" data-action="go" data-route="timetable">${icon('calendar-days')} Open calendar ${icon('arrow-right')}</button>
        </div>
      </div>
      ${load.overloaded.length > 0
        ? `<div class="ex-load-warning" role="alert">${icon('circle-alert')}<div><strong>${load.overloaded.length === 1 ? '1 day looks too full.' : `${load.overloaded.length} days look too full.`}</strong><span>${esc(overloadedNames)} ${load.overloaded.length === 1 ? 'has' : 'have'} too much planned. Trim a block on ${load.overloaded.length === 1 ? 'that day' : 'those days'}, or make ${load.overloaded.length === 1 ? 'it a minimum day' : 'them minimum days'}.</span></div></div>`
        : `<div class="ex-load-ok" role="status">${icon('check-check')}<div><strong>Your next 7 days look manageable.</strong><span>No day has more than ${EXAM_WEEK_MAX_BLOCKS} open revision blocks or ${EXAM_WEEK_MAX_MINUTES} minutes. ${load.totalBlocks === 0 ? 'Nothing is planned yet — that is okay during exam week.' : 'Keep it that way and protect your rest.'}</span></div></div>`}
      <div class="ex-load-days">
        ${load.days.map((d) => {
          const pct = loadBarPct(d.blocks, d.minutes);
          const tag = d.overloaded ? 'Too full' : d.level === 'heavy' ? 'Heavy' : 'Okay';
          const trim = d.overloaded
            ? d.blocks > EXAM_WEEK_MAX_BLOCKS
              ? `Trim ${plural(d.blocks - EXAM_WEEK_MAX_BLOCKS, 'block')}`
              : 'Trim about 20 minutes'
            : '';
          return `<div class="ex-load-day ${d.overloaded ? 'is-full' : d.level === 'heavy' ? 'is-heavy' : ''}">
            <span class="ex-load-dayname"><strong>${esc(weekdayName(d.date))}</strong><small>${d.date === today ? 'Today' : esc(dayMonth(d.date))}</small></span>
            <span class="ex-load-bar" aria-hidden="true"><span style="width:${pct}%"></span></span>
            <span class="ex-load-numbers"><strong>${plural(d.blocks, 'block')} · ${d.minutes} min</strong><small>${d.done > 0 ? `${d.done} done` : 'open'}${d.events > 0 ? ` · ${plural(d.events, 'own event')}` : ''}${trim ? ` · ${trim}` : ''}</small></span>
            <span class="ex-load-tag ex-load-tag-${d.overloaded ? 'full' : d.level}">${tag}</span>
          </div>`;
        }).join('')}
      </div>
    </section>

    <section class="ex-section ex-calm-section" aria-labelledby="ex-calm-title">
      <div class="ex-section-head">
        <div>
          <h2 id="ex-calm-title">${icon('heart')} Calm card</h2>
          <p>For the night before and the exam room. Read it slowly. You have done the work.</p>
        </div>
      </div>
      <div class="ex-calm-grid">
        <article class="panel ex-calm-card ex-breathe-card">
          <span class="ex-card-kicker">${icon('clock')} One minute reset</span>
          <h3>Slow your breathing</h3>
          <div class="ex-breathe ${breathing ? 'is-breathing' : ''}">
            <div class="ex-breathe-orb ${breathing ? 'is-breathing' : ''}" aria-hidden="true">
              <span class="ex-breathe-ring"></span>
              <span class="ex-breathe-word ex-breathe-in">Breathe in</span>
              <span class="ex-breathe-word ex-breathe-hold">Hold</span>
              <span class="ex-breathe-word ex-breathe-out">Breathe out</span>
            </div>
            <p>Breathe in for 4, hold for 4, out for 4. Four rounds is enough to steady your body before you start.</p>
          </div>
          <button type="button" class="btn ${breathing ? 'btn-secondary' : 'btn-primary'} btn-sm" data-action="examweek-breath" aria-pressed="${breathing}">${icon(breathing ? 'square' : 'play')} ${breathing ? 'Stop breathing guide' : 'Start breathing guide'}</button>
        </article>

        <article class="panel ex-calm-card">
          <span class="ex-card-kicker">${icon('moon')} Night before</span>
          <h3>Checklist</h3>
          <ul class="ex-checklist">
            ${EXAM_WEEK_CHECKLIST.map((item) => {
              const done = Boolean(state.checklist[item.key]);
              return `<li><button type="button" class="ex-check ${done ? 'is-done' : ''}" data-action="examweek-check" data-key="${esc(item.key)}" aria-pressed="${done}">
                <span class="ex-check-box" aria-hidden="true">${icon(done ? 'check' : 'circle')}</span>
                <span class="ex-check-copy"><strong>${esc(item.label)}</strong><small>${esc(item.hint)}</small></span>
              </button></li>`;
            }).join('')}
          </ul>
          <button type="button" class="link-btn small ex-reset" data-action="examweek-reset-checklist">${icon('rotate-ccw')} Reset for another exam day</button>
        </article>

        <article class="panel ex-calm-card">
          <span class="ex-card-kicker">${icon('briefcase')} What to bring</span>
          <h3>Exam day bag</h3>
          <ul class="ex-plain-list">
            ${EXAM_WEEK_BRING.map((item) => `<li><strong>${esc(item.title)}</strong><small>${esc(item.detail)}</small></li>`).join('')}
          </ul>
        </article>

        <article class="panel ex-calm-card">
          <span class="ex-card-kicker">${icon('lightbulb')} In the exam room</span>
          <h3>If you get stuck</h3>
          <ol class="ex-stuck-list">
            ${EXAM_WEEK_STUCK.map((item, i) => `<li><span class="ex-stuck-num" aria-hidden="true">${i + 1}</span><span><strong>${esc(item.title)}</strong><small>${esc(item.detail)}</small></span></li>`).join('')}
          </ol>
        </article>
      </div>
    </section>

    <p class="ex-footnote">${icon('shield-check')} <span>Exam week mode only changes what Keystone suggests. Your cards, tasks and notes stay safe on this device. Nothing here is shared and no AI is used.</span></p>
  </div>`;
}
