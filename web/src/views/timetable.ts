import type { App } from '../app';
import {
  DAYS, DAYS_SHORT, PERIODS, TIMETABLE_SOURCE, dateKeyFromLocal, entriesFor, mondayOf, minutesOf, weekLetterForMonday,
  type TimetableEntry, type WeekLetter,
} from '../data/timetable';
import { esc, icon, tint } from '../ui';

export interface LessonSlot {
  entry: TimetableEntry;
  periodLabel: string;
  start: string;
  end: string;
  dayOffset: number;
  startsAt: Date;
  endsAt: Date;
}

function slotDate(base: Date, dayOffset: number, hhmm: string): Date {
  const [h, m] = hhmm.split(':').map(Number);
  return new Date(base.getFullYear(), base.getMonth(), base.getDate() + dayOffset, h || 0, m || 0, 0, 0);
}

/** The lesson happening now (if any) and the next examined lesson, in local time. */
export function nowAndNext(now: Date): { current: LessonSlot | null; next: LessonSlot | null } {
  const today = midnight(now);
  let current: LessonSlot | null = null;
  let next: LessonSlot | null = null;
  for (let offset = 0; offset < 8 && (!current || !next); offset += 1) {
    const day = new Date(today.getFullYear(), today.getMonth(), today.getDate() + offset);
    const weekday = day.getDay();
    if (weekday === 0 || weekday === 6) continue;
    const letter = weekLetterForMonday(mondayOf(day));
    const dayIndex = weekday - 1;
    const entries = entriesFor(letter).filter((e) => e.day === dayIndex);
    for (const period of PERIODS) {
      const entry = entries.find((e) => e.period === period.key);
      if (!entry) continue;
      const startsAt = slotDate(today, offset, period.start);
      const endsAt = slotDate(today, offset, period.end);
      const slot: LessonSlot = { entry, periodLabel: period.label, start: period.start, end: period.end, dayOffset: offset, startsAt, endsAt };
      if (offset === 0 && now >= startsAt && now < endsAt) current = slot;
      if (!next && endsAt > now) next = slot;
    }
  }
  return { current, next: next === current ? null : next };
}

function midnight(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function relativeDay(slot: LessonSlot, now: Date): string {
  const days = Math.round((midnight(slot.startsAt).getTime() - midnight(now).getTime()) / 86400000);
  if (days === 0) return 'today';
  if (days === 1) return 'tomorrow';
  return DAYS[slot.startsAt.getDay() === 0 ? 6 : slot.startsAt.getDay() - 1];
}

function untilText(slot: LessonSlot, now: Date): string {
  const mins = Math.max(0, Math.round((slot.startsAt.getTime() - now.getTime()) / 60000));
  if (mins < 1) return 'starting now';
  if (mins < 60) return `in ${mins} min`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `in ${h}h${m ? ` ${m}m` : ''}`;
}

function entryColor(app: App, entry: TimetableEntry): string {
  if (entry.color) return entry.color;
  const info = app.catalog.find((s) => s.id === entry.subjectId);
  return info?.color || '#64748b';
}

export function renderTimetable(app: App): string {
  const now = new Date();
  const offset = app.ui.timetable.weekOffset;
  const thisMonday = mondayOf(now);
  const monday = new Date(thisMonday + offset * 7 * 86400000);
  const letter: WeekLetter = weekLetterForMonday(monday.getTime());
  const entries = entriesFor(letter);
  const { current, next } = nowAndNext(now);
  const thisWeekLetter = weekLetterForMonday(thisMonday);
  const todayIndex = now.getDay() === 0 || now.getDay() === 6 ? -1 : now.getDay() - 1;
  const isCurrentWeek = offset === 0;

  const dayDates = DAYS.map((_, i) => new Date(monday.getUTCFullYear(), monday.getUTCMonth(), monday.getUTCDate() + i));
  const rangeLabel = `${dayDates[0].toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} – ${dayDates[4].toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}`;

  const findEntry = (day: number, periodKey: string) => entries.find((e) => e.day === day && e.period === periodKey);

  const rows = PERIODS.map((period) => {
    const cells = DAYS.map((_, day) => {
      const entry = findEntry(day, period.key);
      if (!entry) return `<td class="tt-cell tt-empty"><span>—</span></td>`;
      const color = entryColor(app, entry);
      const isNow = isCurrentWeek && day === todayIndex && current && current.periodLabel === period.label;
      const isBreak = period.key === 'reg';
      const label = entry.nonExam ? 'span' : 'button';
      const attrs = entry.nonExam
        ? ''
        : `type="button" data-action="tt-open" data-subject="${esc(entry.subjectId || '')}" title="${esc(entry.label)} — open in Keystone"`;
      return `<td class="tt-cell ${isNow ? 'is-now' : ''} ${isBreak ? 'tt-reg' : ''}" style="--c:${color};--ct:${tint(color, entry.nonExam ? 0.06 : 0.13)}">
        <${label} class="tt-lesson ${entry.nonExam ? 'is-nonexam' : ''}" ${attrs}>
          ${isNow ? `<span class="tt-now-flag">Now</span>` : ''}
          <strong>${esc(entry.short)}</strong>
          <small>${esc(entry.label)}</small>
        </${label}>
      </td>`;
    }).join('');
    return `<tr class="${period.key === 'reg' ? 'tt-reg-row' : ''}">
      <th scope="row" class="tt-period"><strong>${esc(period.label)}</strong><small>${esc(period.start)}–${esc(period.end)}</small></th>
      ${cells}
    </tr>`;
  }).join('');

  // Count lessons per examined subject in the displayed week.
  const counts = new Map<string, { label: string; count: number; color: string; subjectId: string }>();
  for (const e of entries) {
    if (!e.subjectId || e.nonExam) continue;
    const key = e.subjectId;
    const existing = counts.get(key);
    const info = app.catalog.find((s) => s.id === key);
    const label = info?.name || e.label;
    if (existing) existing.count += 1;
    else counts.set(key, { label, count: 1, color: entryColor(app, e), subjectId: key });
  }
  const summary = Array.from(counts.values()).sort((a, b) => b.count - a.count);

  const banner = current
    ? `<div class="tt-banner tt-banner-now" style="--c:${current.entry.color || app.catalog.find((s) => s.id === current.entry.subjectId)?.color || '#2743e3'}">
        <span class="tt-banner-icon">${icon('clock')}</span>
        <div><p class="eyebrow">Happening now · ${esc(current.periodLabel)} · until ${esc(current.end)}</p><strong>${esc(current.entry.label)}</strong><span>${current.entry.subjectId ? 'Tap to open this subject in Keystone.' : 'Non-examined lesson.'}</span></div>
        ${current.entry.subjectId ? `<button type="button" class="btn btn-primary btn-sm" data-action="tt-open" data-subject="${esc(current.entry.subjectId)}">${icon('arrow-right')} Open subject</button>` : ''}
      </div>`
    : '';
  const nextBanner = next
    ? `<div class="tt-banner tt-banner-next" style="--c:${entryColor(app, next.entry)}">
        <span class="tt-banner-icon">${icon('calendar-days')}</span>
        <div><p class="eyebrow">Next lesson · ${esc(relativeDay(next, now))} ${esc(next.periodLabel)} · ${esc(next.start)}–${esc(next.end)}</p><strong>${esc(next.entry.label)}</strong><span>${esc(untilText(next, now))} · Week ${weekLetterForMonday(mondayOf(next.startsAt))}${next.entry.nonExam ? '' : ' · examined subject'}</span></div>
        ${next.entry.subjectId ? `<button type="button" class="btn btn-secondary btn-sm" data-action="tt-open" data-subject="${esc(next.entry.subjectId)}">${icon('arrow-right')} Open subject</button>` : ''}
      </div>`
    : '';

  return `<div class="view timetable-view">
    <header class="view-head">
      <div>
        <p class="eyebrow">Two-week timetable · ${esc(TIMETABLE_SOURCE)}</p>
        <h1 class="view-title">Your week, <em>from the calendar.</em></h1>
        <p class="view-sub">Week A and Week B from the school calendar. Tap a lesson to open that subject.</p>
      </div>
      <div class="head-actions">
        <button type="button" class="btn btn-secondary" data-action="tt-today">${icon('target')} This week</button>
        <button type="button" class="btn btn-primary" data-action="go" data-route="focus">${icon('timer')} Start a focus block</button>
      </div>
    </header>

    <div class="tt-banners">${banner}${nextBanner}</div>

    <div class="tt-weekbar">
      <button type="button" class="tt-nav" data-action="tt-week" data-delta="-1" aria-label="Previous week">${icon('chevron-left')}</button>
      <div class="tt-weekbar-main">
        <span class="tt-week-badge tt-week-${letter}">Week ${letter}</span>
        <div><strong>${esc(rangeLabel)}</strong><small>${isCurrentWeek ? `This week is Week ${thisWeekLetter}${offset === 0 ? ' · today is ' + (todayIndex >= 0 ? DAYS[todayIndex] : 'the weekend') : ''}` : offset === 1 ? 'Next week' : offset === -1 ? 'Last week' : `${Math.abs(offset)} weeks ${offset > 0 ? 'ahead' : 'ago'}`}</small></div>
      </div>
      <button type="button" class="tt-nav" data-action="tt-week" data-delta="1" aria-label="Next week">${icon('chevron-right')}</button>
    </div>

    <div class="tt-grid-wrap panel">
      <table class="tt-grid">
        <thead>
          <tr>
            <th class="tt-corner"><span class="sr-only">Period</span></th>
            ${DAYS.map((d, i) => `<th scope="col" class="${isCurrentWeek && i === todayIndex ? 'is-today' : ''}"><strong>${esc(isCurrentWeek && i === todayIndex ? 'Today' : DAYS_SHORT[i])}</strong><small>${esc(d)} ${dayDates[i].getDate()} ${dayDates[i].toLocaleDateString('en-GB', { month: 'short' })}</small></th>`).join('')}
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
    <p class="tt-footnote">${icon('info')} Timetable taken from your Google Calendar on 21 December 2026. Week A is the week beginning 16 November 2026 and the weeks alternate. If the school swaps a week or adds an exam, check your calendar — Keystone shows the pattern, not live changes.</p>

    <section class="tt-summary">
      <h2>Subjects in Week ${letter}</h2>
      <div class="tt-summary-grid">
        ${summary.map((s) => `<button type="button" class="tt-summary-card" data-action="tt-open" data-subject="${esc(s.subjectId)}" style="--c:${s.color};--ct:${tint(s.color, 0.12)}">
          <span class="tt-summary-count">${s.count}</span>
          <span><strong>${esc(s.label)}</strong><small>${s.count === 1 ? 'lesson' : 'lessons'} this week · open in Keystone</small></span>
          ${icon('arrow-right')}
        </button>`).join('')}
      </div>
    </section>
  </div>`;
}

/** Human label for a date key used in tests and links. */
export function timetableDateLabel(d: Date): string {
  return `${dateKeyFromLocal(d)} (Week ${(() => { const l = weekLetterForMonday(mondayOf(d)); return l; })()})`;
}

export function minutesSinceMidnight(d: Date): number {
  return d.getHours() * 60 + d.getMinutes();
}

export function periodAt(date: Date): string | null {
  const mins = minutesSinceMidnight(date);
  const p = PERIODS.find((x) => mins >= minutesOf(x.start) && mins < minutesOf(x.end));
  return p ? p.label : null;
}
