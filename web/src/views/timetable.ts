import type { App } from '../app';
import { subjectIds, subjectInfo } from '../derive';
import { esc, icon, plural, tint } from '../ui';
import { subtopicSelectHtml } from '../taskLinks';
import { taskViewsFor } from '../taskSystem';
import {
  BLOCK_MINUTES, MAX_BLOCKS_PER_DAY, buildWeekPlan, dateFromKey, defaultRevisionSubjects, loadCalendar,
  loadRevisionStore, minutesOf, mondayOf, normalizeRevisionConfig, revisionLoad, weekdayIndex,
  type RevisionBlock, type RevisionConfig, type RevisionOverride, type SchoolCalendar, type SchoolEvent, type WeekPlan,
} from '../revision';
import { modalHeader } from './sync';

const DAY_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const DAY_LONG = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
/** Pixels per minute on the day grid. */
const SCALE = 1;
const MIN_GRID_START = 8 * 60;
const MAX_GRID_END = 21 * 60;
const DAY_MS = 86400000;

function profilePool(app: App, extra: string[] = []): string[] {
  const ids = defaultRevisionSubjects(subjectIds(app.ws.profile));
  const config = loadRevisionStore().config;
  // Paused subjects are left out of the timetable mix unless a block explicitly uses them.
  const active = ids.filter((id) => extra.includes(id) || revisionLoad(config, id) > 0);
  for (const id of extra) if (id && !active.includes(id)) active.push(id);
  return active;
}

/** Everything the calendar view and the block editor need for the shown week. */
export function currentPlan(app: App, now = new Date()) {
  const store = loadRevisionStore();
  const calendar: SchoolCalendar | null = loadCalendar();
  const fallback = defaultRevisionSubjects(subjectIds(app.ws.profile));
  const config: RevisionConfig = normalizeRevisionConfig(store.config, fallback);
  const weekOffset = app.ui.timetable.weekOffset;
  const mondayMs = mondayOf(now) + weekOffset * 7 * DAY_MS;
  const plan: WeekPlan = buildWeekPlan(mondayMs, config, calendar, store.overrides, now);
  return { store, calendar, config, plan };
}

function fmtTimeRange(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function durationText(blocks: number): string {
  const mins = blocks * BLOCK_MINUTES;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m}m`;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

function blockLink(app: App, b: RevisionBlock): { text: string; linked: boolean } {
  const task = b.taskId ? taskViewsFor(app.ws).find((t) => t.id === b.taskId) : null;
  const bits: string[] = [];
  if (b.label) bits.push(b.label);
  if (task) bits.push(`${task.weekLabel ? `${task.weekLabel} · ` : ''}${task.title}`);
  if (b.subtopicLabel) bits.push(b.subtopicLabel);
  const linked = Boolean(task || b.subtopicId);
  return { linked, text: bits.join(' · ') };
}

interface PlacedEvent {
  ev: SchoolEvent;
  start: number;
  end: number;
  lane: number;
  lanes: number;
}

function placeEvents(events: SchoolEvent[]): PlacedEvent[] {
  const sorted = [...events].sort((a, b) => minutesOf(a.s) - minutesOf(b.s) || minutesOf(a.e) - minutesOf(b.e));
  const laneEnds: number[] = [];
  const placed = sorted.map((ev) => {
    const start = minutesOf(ev.s);
    const end = Math.max(start + 5, minutesOf(ev.e));
    let lane = laneEnds.findIndex((laneEnd) => laneEnd <= start);
    if (lane === -1) {
      lane = laneEnds.length;
      laneEnds.push(end);
    } else {
      laneEnds[lane] = end;
    }
    return { ev, start, end, lane, lanes: 1 };
  });
  // Count lanes for each overlap cluster so side-by-side events share the width.
  for (const item of placed) {
    let maxEnd = item.end;
    let lanes = item.lane + 1;
    for (let i = 0; i < placed.length; i += 1) {
      const other = placed[i];
      if (other === item) continue;
      if (other.start < maxEnd && other.end > item.start) {
        maxEnd = Math.max(maxEnd, other.end);
        lanes = Math.max(lanes, other.lane + 1);
      }
    }
    item.lanes = lanes;
  }
  return placed;
}

function eventsOnDay(app: App, events: SchoolEvent[], rangeStart: number): string {
  return placeEvents(events)
    .map(({ ev, start, end, lane, lanes }) => {
      const top = (Math.max(start, rangeStart) - rangeStart) * SCALE;
      const height = Math.max(15, (Math.min(end, rangeStart + 24 * 60) - Math.max(start, rangeStart)) * SCALE - 2);
      const tiny = height < 27;
      const subject = ev.k ? subjectInfo(app.catalog, ev.k) : null;
      const known = Boolean(ev.k && app.catalog.some((s) => s.id === ev.k));
      const color = known && subject ? subject.color : '#94a3b8';
      const label = ev.t;
      const room = ev.r ? ` · ${ev.r}` : '';
      const title = `${label} · ${ev.s}–${ev.e}${room}`;
      const style = `top:${top.toFixed(1)}px;height:${height.toFixed(1)}px;left:calc(${(lane * 100) / lanes}% + 1px);width:calc(${100 / lanes}% - 3px);--c:${color};--ct:${tint(color, known ? 0.14 : 0.08)}`;
      const inner = `${tiny ? '' : `<strong>${esc(label)}</strong><small>${esc(ev.s)}–${esc(ev.e)}</small>`}${tiny ? `<span class="cal-event-tiny">${esc(label)}</span>` : ''}`;
      if (known && ev.k) {
        return `<button type="button" class="cal-event is-subject ${tiny ? 'is-tiny' : ''}" style="${style}" data-action="tt-open" data-kind="lesson" data-date="${ev.d}" data-start="${ev.s}" data-end="${ev.e}" data-subject="${esc(ev.k)}" title="${esc(title)} — open in Keystone">${inner}</button>`;
      }
      return `<div class="cal-event is-other ${tiny ? 'is-tiny' : ''}" style="${style}" data-kind="event" data-date="${ev.d}" data-start="${ev.s}" data-end="${ev.e}" title="${esc(title)}">${inner}</div>`;
    })
    .join('');
}

function blocksOnDay(app: App, blocks: RevisionBlock[], rangeStart: number): string {
  return blocks
    .map((b) => {
      const info = subjectInfo(app.catalog, b.subjectId);
      const color = app.catalog.some((s) => s.id === b.subjectId) ? info.color : '#2743e3';
      const top = (b.startMin - rangeStart) * SCALE;
      const height = Math.max(18, BLOCK_MINUTES * SCALE - 2);
      const link = blockLink(app, b);
      const title = `${info.name} · ${b.start}–${b.end}${link.text ? ` · ${link.text}` : ''}${b.done ? ' · done' : ''}`;
      const style = `top:${top.toFixed(1)}px;height:${height.toFixed(1)}px;--c:${color};--ct:${tint(color, 0.12)}`;
      const short = info.short_name || info.name;
      return `<button type="button" class="cal-block ${b.done ? 'is-done' : ''} ${link.linked ? 'is-linked' : ''}" style="${style}" data-action="rev-edit-block" data-kind="revision" data-id="${esc(b.id)}" data-date="${b.date}" data-start="${b.start}" data-end="${b.end}" data-subject="${esc(b.subjectId)}" data-linked="${link.linked ? '1' : '0'}" data-task="${esc(b.taskId || '')}" data-subtopic="${esc(b.subtopicId || '')}" title="${esc(title)} — edit this revision block">
        <strong>${esc(short)}</strong><span>${esc(b.start)}</span>
      </button>`;
    })
    .join('');
}

function weekBadge(plan: WeekPlan, calendar: SchoolCalendar | null): { text: string; cls: string } {
  if (plan.calendarActive) {
    return plan.kind === 'school'
      ? { text: 'School week', cls: 'is-school' }
      : { text: 'Holiday week', cls: 'is-holiday' };
  }
  return calendar && !calendar.enabled
    ? { text: 'Timetable off', cls: 'is-default' }
    : { text: 'Default week', cls: 'is-default' };
}

export function renderTimetable(app: App): string {
  const now = new Date();
  const { calendar, config, plan, store } = currentPlan(app, now);
  const offset = app.ui.timetable.weekOffset;
  const isCurrentWeek = offset === 0;
  const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const badge = weekBadge(plan, calendar);
  const notice = app.ui.timetableNotice;

  const first = dateFromKey(plan.days[0].date);
  const last = dateFromKey(plan.days[6].date);
  const rangeLabel = `${first.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} – ${last.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}`;
  const offsetLabel = offset === 0 ? 'This week' : offset === 1 ? 'Next week' : offset === -1 ? 'Last week' : `${Math.abs(offset)} weeks ${offset > 0 ? 'ahead' : 'ago'}`;
  const todayIndex = weekdayIndex(todayKey);

  const calendarActive = plan.calendarActive;
  const mappedCount = calendar ? calendar.events.filter((e) => e.k).length : 0;

  // Day grid range: always include the school day and after-school revision slots.
  let rangeStart = MIN_GRID_START;
  let rangeEnd = MAX_GRID_END;
  for (const day of plan.days) {
    for (const e of day.events) {
      const s = minutesOf(e.s);
      const en = minutesOf(e.e);
      if (s >= 6 * 60) rangeStart = Math.min(rangeStart, Math.floor(s / 60) * 60);
      if (en <= 23 * 60) rangeEnd = Math.max(rangeEnd, Math.ceil(en / 60) * 60);
    }
    for (const b of day.blocks) {
      rangeStart = Math.min(rangeStart, Math.floor(b.startMin / 60) * 60);
      rangeEnd = Math.max(rangeEnd, Math.ceil(b.endMin / 60) * 60);
    }
  }
  const gridHeight = (rangeEnd - rangeStart) * SCALE;
  const hourMarks: string[] = [];
  for (let m = rangeStart; m <= rangeEnd; m += 60) {
    hourMarks.push(`<span style="top:${(m - rangeStart) * SCALE}px">${fmtTimeRange(m)}</span>`);
  }

  const headCells = plan.days.map((day, i) => {
    const d = dateFromKey(day.date);
    const isToday = day.date === todayKey;
    const weekend = i >= 5;
    return `<div class="cal-day-head ${isToday ? 'is-today' : ''} ${weekend ? 'is-weekend' : ''}">
      <strong>${isToday ? 'Today' : DAY_SHORT[i]}</strong>
      <small>${d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</small>
    </div>`;
  }).join('');

  const columns = plan.days.map((day, i) => {
    const isToday = day.date === todayKey;
    const weekend = i >= 5;
    const free = day.noLessons;
    return `<div class="cal-col ${isToday ? 'is-today' : ''} ${weekend ? 'is-weekend' : ''} ${free ? 'is-free-day' : ''}" style="height:${gridHeight}px">
      ${free ? '<span class="cal-free">No lessons</span>' : ''}
      ${eventsOnDay(app, day.events, rangeStart)}
      ${blocksOnDay(app, day.blocks, rangeStart)}
    </div>`;
  }).join('');

  // ----- school calendar status / import card -----
  let calendarCard = '';
  if (!calendar) {
    calendarCard = `<div class="cal-setup panel">
      <span class="cal-setup-icon">${icon('upload')}</span>
      <div class="cal-setup-copy">
        <p class="eyebrow">School timetable · not imported</p>
        <h2>Import your school calendar</h2>
        <p>Import your school calendar as an <code>.ics</code> file. Export it from Google Calendar, Outlook or your school portal, then add it here.</p>
        <div class="cal-setup-actions">
          <button type="button" class="btn btn-primary" data-action="tt-pick-calendar">${icon('upload')} Choose .ics file</button>
          <button type="button" class="btn btn-secondary" data-action="open-timetable-settings">${icon('settings')} Timetable settings</button>
        </div>
      </div>
    </div>`;
  } else if (!calendar.enabled) {
    calendarCard = `<div class="cal-setup panel">
      <span class="cal-setup-icon">${icon('calendar')}</span>
      <div class="cal-setup-copy">
        <p class="eyebrow">School timetable · turned off</p>
        <h2>Your school timetable is off</h2>
        <p>${esc(calendar.fileName)} is saved to your account and synced to your devices, but turned off. Turn it on to show lessons again, or keep the default revision week.</p>
        <div class="cal-setup-actions">
          <button type="button" class="btn btn-primary" data-action="tt-toggle-calendar">${icon('check')} Turn timetable on</button>
          <button type="button" class="btn btn-secondary" data-action="open-timetable-settings">${icon('settings')} Timetable settings</button>
        </div>
      </div>
    </div>`;
  }

  const weekNote = calendarActive
    ? plan.kind === 'school'
      ? `School week from your imported calendar: ${plural(plan.lessonCount, 'lesson')} across ${plural(plan.days.filter((d) => d.hasLessons).length, 'school day')}. You do ${config.schoolBlocks} revision ${config.schoolBlocks === 1 ? 'block' : 'blocks'} a day, after your last lesson or event.`
      : `Holiday week: your imported calendar has no lessons. You do ${config.holidayBlocks} revision ${config.holidayBlocks === 1 ? 'block' : 'blocks'} a day, with earlier start times.`
    : calendar && !calendar.enabled
      ? `Your school timetable is turned off, so this is a default week: weekdays ${config.schoolBlocks} ${config.schoolBlocks === 1 ? 'block' : 'blocks'} from 16:30, weekends ${config.holidayBlocks} ${config.holidayBlocks === 1 ? 'block' : 'blocks'} from 10:00.`
      : `Default week: import your school calendar to see lessons. Until then, weekdays use the school-week count (${config.schoolBlocks}) from 16:30 and weekends use the holiday-week count (${config.holidayBlocks}) from 10:00.`;

  // ----- revision plan form -----
  const pool = profilePool(app, config.subjects);
  const subjectChecks = pool
    .map((id) => {
      const info = subjectInfo(app.catalog, id);
      const checked = config.subjects.includes(id);
      return `<label class="cal-subject-check ${checked ? 'is-checked' : ''}" style="--c:${info.color};--ct:${tint(info.color, 0.12)}">
        <input type="checkbox" name="subjects" value="${esc(id)}" ${checked ? 'checked' : ''} />
        <span class="cal-subject-dot"></span>
        <span>${esc(info.name)}</span>
      </label>`;
    })
    .join('');

  const planForm = `<form class="cal-plan panel" data-form="revision-plan">
    <div class="cal-panel-head">
      <div>
        <p class="eyebrow">Revision timetable</p>
        <h2>Build your revision week</h2>
      </div>
      <span class="cal-pill">${icon('timer')} Your session lengths</span>
    </div>
    <p class="field-help">Keystone spreads these subjects across the week using each subject's revision load and session length. Paused subjects are left out. Change them in Settings → Timetable. Tap any block to change it.</p>
    <div class="field">
      <span class="field-label">Subjects in your revision mix</span>
      ${pool.length ? `<div class="cal-subjects">${subjectChecks}</div>` : `<p class="field-help">Add subjects to your profile first.</p>`}
    </div>
    <div class="form-grid-2">
      <div class="field">
        <label class="field-label" for="rev-school-blocks">School week · blocks per day</label>
        <input class="input" id="rev-school-blocks" name="schoolBlocks" type="number" min="0" max="${MAX_BLOCKS_PER_DAY}" step="1" value="${config.schoolBlocks}" />
        <p class="field-help">Less revision on school days. Blocks start after school.</p>
      </div>
      <div class="field">
        <label class="field-label" for="rev-holiday-blocks">Holiday week · blocks per day</label>
        <input class="input" id="rev-holiday-blocks" name="holidayBlocks" type="number" min="0" max="${MAX_BLOCKS_PER_DAY}" step="1" value="${config.holidayBlocks}" />
        <p class="field-help">More revision when there are no lessons. Blocks start from 10:00.</p>
      </div>
    </div>
    <input type="hidden" name="seed" value="${config.seed}" />
    <div class="cal-plan-actions">
      <button type="button" class="btn btn-secondary btn-sm" data-action="rev-randomise">${icon('refresh-cw')} Shuffle subjects</button>
      <span class="actions-spacer"></span>
      <button type="submit" class="btn btn-primary btn-sm">${icon('check')} Save plan</button>
    </div>
    <p class="field-help">${icon('info')} <span>Revision blocks never overlap a lesson or event.</span></p>
  </form>`;

  // ----- sessions list -----
  const sessionDays = plan.days.map((day) => {
    const rows = day.blocks.map((b) => {
      const info = subjectInfo(app.catalog, b.subjectId);
      const color = app.catalog.some((s) => s.id === b.subjectId) ? info.color : '#2743e3';
      const link = blockLink(app, b);
      return `<div class="cal-session ${b.done ? 'is-done' : ''}" style="--c:${color}">
        <span class="cal-session-dot"></span>
        <div class="cal-session-main">
          <div class="cal-session-line">
            <strong>${esc(info.name)}</strong>
            <span class="cal-session-time">${esc(b.start)}–${esc(b.end)}</span>
            ${b.done ? `<span class="cal-done-tag">${icon('check')} Done</span>` : ''}
          </div>
          <small class="${link.text ? '' : 'is-empty'}">${link.text ? esc(link.text) : 'No task or subtopic linked yet'}</small>
        </div>
        <button type="button" class="btn btn-ghost btn-sm" data-action="rev-edit-block" data-id="${esc(b.id)}">${icon('pencil')} Edit</button>
      </div>`;
    }).join('');
    if (!rows) return '';
    const d = dateFromKey(day.date);
    const label = `${DAY_LONG[day.weekday]} ${d.getDate()} ${d.toLocaleDateString('en-GB', { month: 'short' })}`;
    return `<div class="cal-session-day">
      <h4>${esc(label)} <small>${plural(day.blocks.length, 'block')}</small></h4>
      ${rows}
    </div>`;
  }).filter(Boolean).join('');

  const sessions = `<section class="cal-sessions panel">
    <div class="cal-panel-head">
      <div>
        <p class="eyebrow">This week</p>
        <h2>Revision sessions</h2>
      </div>
      <span class="cal-pill">${plural(plan.blockCount, 'block')} · ${durationText(plan.blockCount)}</span>
    </div>
    ${sessionDays || `<div class="empty-state compact">${icon('calendar-days')}<h3>No revision blocks this week</h3><p>Choose at least one subject in the revision plan, or raise the blocks per day above zero.</p></div>`}
    <p class="field-help">${icon('info')} Tap a block or Edit to change its subject, link a task or subtopic, or mark it done.</p>
  </section>`;

  return `<div class="view timetable-view cal-view">
    <header class="view-head">
      <div>
        <p class="eyebrow">School calendar + revision timetable</p>
        <h1 class="view-title">Your week</h1>
        <p class="view-sub">Lessons from your school calendar, with 20-minute revision blocks around them.</p>
      </div>
      <div class="head-actions">
        <button type="button" class="btn btn-secondary" data-action="open-timetable-settings">${icon('settings')} Timetable settings</button>
        <button type="button" class="btn btn-secondary" data-action="tt-today">${icon('target')} This week</button>
        <button type="button" class="btn btn-primary" data-action="go" data-route="study">${icon('timer')} Start a focus block</button>
      </div>
    </header>

    <input type="file" id="timetable-input" accept=".ics,.ical,text/calendar" hidden />

    ${notice.message ? `<div class="ai-test-result cal-notice ${notice.ok === true ? 'is-ok' : notice.ok === false ? 'is-error' : ''}">${icon(notice.ok === true ? 'circle-check' : notice.ok === false ? 'circle-alert' : 'info')} <span>${esc(notice.message)}</span></div>` : ''}

    ${calendarCard}

    ${calendar ? `<div class="cal-export panel">
      <span class="cal-export-icon">${icon('download')}</span>
      <div class="cal-export-copy">
        <p class="eyebrow">Google Calendar · export</p>
        <h2>Use this timetable in your home Google account</h2>
        <p>Download only the school timetable as a clean <code>.ics</code> file. Google Calendar accepts it as it is: open <strong>Settings → Import &amp; export → Import</strong>, choose the file and pick your home calendar.</p>
      </div>
      <div class="cal-export-actions">
        <button type="button" class="btn btn-primary" data-action="tt-export-ics">${icon('download')} Export timetable (.ics)</button>
        <button type="button" class="btn btn-secondary" data-action="tt-open-google-import">${icon('external-link')} Open Google Calendar import</button>
      </div>
    </div>` : ''}

    <div class="tt-weekbar">
      <button type="button" class="tt-nav" data-action="tt-week" data-delta="-1" aria-label="Previous week">${icon('chevron-left')}</button>
      <div class="tt-weekbar-main">
        <span class="tt-week-badge ${badge.cls}">${badge.text}</span>
        <div>
          <strong>${esc(rangeLabel)}</strong>
          <small>${esc(offsetLabel)} · ${calendar ? esc(calendar.fileName) : 'No calendar imported'}${calendar ? ` · ${plural(calendar.events.length, 'event')}` : ''}</small>
        </div>
      </div>
      <button type="button" class="tt-nav" data-action="tt-week" data-delta="1" aria-label="Next week">${icon('chevron-right')}</button>
    </div>

    <div class="cal-week-note ${plan.calendarActive ? (plan.kind === 'school' ? 'is-school' : 'is-holiday') : 'is-default'}">
      ${icon(plan.calendarActive && plan.kind === 'holiday' ? 'sparkles' : 'calendar-days')}
      <span>${esc(weekNote)}</span>
    </div>

    <div class="cal-grid-wrap panel">
      <div class="cal-grid cal-grid-head">
        <div class="cal-corner" aria-hidden="true"></div>
        ${headCells}
      </div>
      <div class="cal-grid cal-grid-body">
        <div class="cal-ruler" style="height:${gridHeight}px">${hourMarks.join('')}</div>
        ${columns}
      </div>
    </div>
    <div class="cal-legend">
      <span><i class="cal-legend-swatch is-lesson"></i> Lesson or school event</span>
      <span><i class="cal-legend-swatch is-revision"></i> Revision block (20 min)</span>
      <span><i class="cal-legend-swatch is-linked"></i> Linked to a task or subtopic</span>
      <span>${icon('info')} Tap a revision block to edit it. Tap a subject lesson to open that subject.</span>
    </div>

    <div class="cal-lower">
      ${planForm}
      ${sessions}
    </div>

    <p class="tt-footnote">${icon('info')} Your imported timetable and revision plan sync to your account and merge across your devices. Changes made offline upload on the next sync. Import again after you change your school calendar. ${store.config ? `Seed ${config.seed}.` : `Default plan · seed ${config.seed}.`}</p>
  </div>`;
}

/** Modal for editing one revision block: subject, task, subtopic, note and done state. */
export function renderRevisionBlockModal(app: App): string {
  const id = app.ui.revBlockId;
  if (!id) return '';
  const { store, plan } = currentPlan(app);
  const block = plan.days.flatMap((d) => d.blocks).find((b) => b.id === id);
  if (!block) return '';
  const ov: RevisionOverride = store.overrides[id] || {};
  const subjectId = app.ui.revBlockSubject || block.subjectId;
  const subject = subjectInfo(app.catalog, subjectId);
  const pool = profilePool(app, [subjectId, ...Object.keys(store.overrides)]);
  const tasks = taskViewsFor(app.ws)
    .filter((t) => !t.done)
    .sort((a, b) => (a.due_date || '9999').localeCompare(b.due_date || '9999') || a.created_at - b.created_at);
  const d = dateFromKey(block.date);
  const dateLabel = `${DAY_LONG[weekdayIndex(block.date)]} ${d.getDate()} ${d.toLocaleDateString('en-GB', { month: 'long' })}`;

  return `<div class="modal-backdrop" data-action="modal-backdrop">
    <div class="modal" role="dialog" aria-modal="true" aria-label="Edit revision block">
      ${modalHeader('Revision timetable', 'Edit <em>block.</em>')}
      <div class="modal-body">
        <div class="cal-modal-summary" style="--c:${app.catalog.some((s) => s.id === subjectId) ? subject.color : '#2743e3'};--ct:${tint(app.catalog.some((s) => s.id === subjectId) ? subject.color : '#2743e3', 0.12)}">
          <span class="cal-modal-time">${esc(block.start)}–${esc(block.end)}</span>
          <div><strong>${esc(subject.name)}</strong><small>${esc(dateLabel)} · ${BLOCK_MINUTES} minutes</small></div>
        </div>
        <form class="modal-form" data-form="revision-block">
          <input type="hidden" name="id" value="${esc(id)}" />
          <div class="form-grid-2">
            <div class="field">
              <label class="field-label" for="rev-block-subject">Subject</label>
              <select class="select" id="rev-block-subject" name="subject_id" data-change="rev-block-subject">
                ${pool.map((sid) => {
                  const info = subjectInfo(app.catalog, sid);
                  return `<option value="${esc(sid)}" ${sid === subjectId ? 'selected' : ''}>${esc(info.name)}</option>`;
                }).join('')}
              </select>
            </div>
            <div class="field">
              <label class="field-label" for="rev-block-done-wrap">Status</label>
              <label class="cal-done-toggle" id="rev-block-done-wrap">
                <input type="checkbox" name="done" ${ov.done ? 'checked' : ''} />
                <span>${icon('check')} Mark as done</span>
              </label>
            </div>
          </div>
          <div class="field">
            <label class="field-label" for="rev-block-task">Link a task <span class="field-hint">optional</span></label>
            <select class="select" id="rev-block-task" name="task_id">
              <option value="">No task</option>
              ${tasks.map((t) => {
                const ts = t.subject_id ? subjectInfo(app.catalog, t.subject_id) : null;
                return `<option value="${esc(t.id)}" ${ov.taskId === t.id ? 'selected' : ''}>${t.weekLabel ? `[${esc(t.weekLabel)}] ` : ''}${esc(t.title)}${ts ? ` · ${esc(ts.name)}` : ''}${t.due_date ? ` · due ${esc(t.due_date)}` : ''}</option>`;
              }).join('')}
            </select>
            <p class="field-help">Open tasks from Tasks. Linking a task ties this 20-minute block to your plan.</p>
          </div>
          <div class="field">
            <label class="field-label" for="rev-block-subtopic">Link a subtopic <span class="field-hint">from the RAG tracker</span></label>
            <select class="select" id="rev-block-subtopic" name="subtopic_id">
              ${subtopicSelectHtml(app, subjectId, ov.subtopicId || '')}
            </select>
            <p class="field-help">Subtopics come from the ${esc(subject.name)} RAG sheet${subjectId === 'combined-science' ? 's (Biology, Chemistry and Physics)' : ''}. Rate subtopics Red to find them faster.</p>
          </div>
          <div class="field">
            <label class="field-label" for="rev-block-label">Note <span class="field-hint">optional</span></label>
            <input class="input" id="rev-block-label" name="label" type="text" maxlength="120" value="${esc(ov.label || '')}" placeholder="e.g. Recap ionic bonding and do 5 exam questions" autocomplete="off" />
          </div>
          <div class="modal-actions">
            <button type="button" class="btn btn-ghost danger-text" data-action="rev-block-delete" data-id="${esc(id)}">${icon('trash-2')} Remove block</button>
            <span class="actions-spacer"></span>
            <button type="button" class="btn btn-ghost" data-action="close-modal">Cancel</button>
            <button type="submit" class="btn btn-primary">${icon('check')} Save block</button>
          </div>
        </form>
      </div>
    </div>
  </div>`;
}
