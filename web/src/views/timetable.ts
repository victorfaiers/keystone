import type { App } from '../app';
import { subjectIds, subjectInfo } from '../derive';
import { esc, icon, plural, tint, todayKey } from '../ui';
import { subtopicSelectHtml } from '../taskLinks';
import { taskViewsFor } from '../taskSystem';
import {
  DEFAULT_SESSION_MINUTES, MAX_BLOCKS_PER_DAY, REVISION_LOAD_OPTIONS, SESSION_MINUTE_OPTIONS, buildWeekPlan, dateFromKey,
  defaultRevisionSubjects, defaultWeeklyPlan, hhmmFromMinutes, loadCalendar, loadRevisionStore, loadUserEvents, loadWeeklyPlan, minutesOf, mondayOf,
  normalizeRevisionConfig, revisionLoad, revisionMinutes, weekdayIndex, weeklyBlockTargets,
  type RevisionBlock, type RevisionConfig, type RevisionOverride, type SchoolCalendar, type SchoolEvent, type UserEvent, type WeekDayPlan, type WeekPlan, type WeeklyBlock,
} from '../revision';
import type { WeeklyBlockDraft } from '../uistate';
import { modalHeader } from './sync';
import { timetableGuideHtml, timetableSetupHelpHtml } from '../timetableSetup';
import { WP_GRID_END, WP_GRID_START, WP_SCALE } from '../weeklyPlanDrag';
import { getTimetableView, type TimetableView } from '../timetableView';
import { teCatOf } from '../timetableEditor';
import '../styles/ux-timetable.css';
import '../styles/timetable-list.css';

const DAY_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const DAY_LONG = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
/** Pixels per minute on the day grid. */
const SCALE = 1;
const MIN_GRID_START = 8 * 60;
const MAX_GRID_END = 21 * 60;
const DAY_MS = 86400000;
const TIPS_KEY = 'keystone.calendar.tips.v1';

function tipsDismissed(): boolean {
  try {
    return localStorage.getItem(TIPS_KEY) === '1';
  } catch {
    return true;
  }
}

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
  const userEvents = loadUserEvents();
  const weekly = loadWeeklyPlan();
  const fallback = defaultRevisionSubjects(subjectIds(app.ws.profile));
  const config: RevisionConfig = normalizeRevisionConfig(store.config, fallback);
  const weekOffset = app.ui.timetable.weekOffset;
  const mondayMs = mondayOf(now) + weekOffset * 7 * DAY_MS;
  const plan: WeekPlan = buildWeekPlan(mondayMs, config, calendar, store.overrides, now, userEvents, weekly);
  return { store, calendar, userEvents, weekly, config, plan };
}

function fmtTimeRange(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function durationText(mins: number): string {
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
      return `<button type="button" class="cal-event is-other ${tiny ? 'is-tiny' : ''}" style="${style}" data-action="cal-busy" data-kind="event" data-date="${ev.d}" data-start="${ev.s}" data-end="${ev.e}" title="${esc(title)} — school event">${inner}</button>`;
    })
    .join('');
}

/** Away time from the repeating weekly plan, drawn as a soft band behind lessons and blocks. */
function awayOnDay(items: WeeklyBlock[], rangeStart: number): string {
  if (items.length === 0) return '';
  return items
    .map((b) => {
      const start = minutesOf(b.start);
      const end = minutesOf(b.end);
      const top = (Math.max(start, rangeStart) - rangeStart) * SCALE;
      const span = Math.min(end, rangeStart + 24 * 60) - Math.max(start, rangeStart);
      if (span <= 0) return '';
      const height = Math.max(12, span * SCALE - 2);
      const cat = teCatOf(b);
      return `<div class="cal-away cat-${cat}" style="top:${top.toFixed(1)}px;height:${height.toFixed(1)}px" title="${esc(b.title)} · ${esc(b.start)}–${esc(b.end)} · ${cat === 'school' ? 'at school' : cat === 'club' ? 'at club' : cat === 'homework' ? 'homework time' : cat === 'eating' ? 'meal time' : cat === 'out' ? 'out' : 'busy'} · from your timetable"><span>${esc(b.title)} · ${esc(b.start)}–${esc(b.end)}</span></div>`;
    })
    .join('');
}

function blocksOnDay(app: App, blocks: RevisionBlock[], rangeStart: number): string {
  return blocks
    .map((b) => {
      const info = subjectInfo(app.catalog, b.subjectId);
      const color = app.catalog.some((s) => s.id === b.subjectId) ? info.color : '#2743e3';
      const top = (b.startMin - rangeStart) * SCALE;
      const height = Math.max(18, (b.endMin - b.startMin) * SCALE - 2);
      const link = blockLink(app, b);
      const title = `${info.name} · ${b.start}–${b.end}${link.text ? ` · ${link.text}` : ''}${b.done ? ' · done' : ''}`;
      const style = `top:${top.toFixed(1)}px;height:${height.toFixed(1)}px;--c:${color};--ct:${tint(color, 0.12)}`;
      const short = info.short_name || info.name;
      return `<button type="button" class="cal-block ${b.done ? 'is-done' : ''} ${link.linked ? 'is-linked' : ''}" style="${style}" data-action="rev-edit-block" data-kind="revision" data-id="${esc(b.id)}" data-date="${b.date}" data-start="${b.start}" data-end="${b.end}" data-subject="${esc(b.subjectId)}" data-linked="${link.linked ? '1' : '0'}" data-task="${esc(b.taskId || '')}" data-subtopic="${esc(b.subtopicId || '')}" title="${esc(title)} — edit this revision block">
        <strong>${esc(short)}${link.text ? ` · ${esc(link.text)}` : ''}</strong><span>${esc(b.start)}</span>
      </button>`;
    })
    .join('');
}

/** Custom events and booked task times added by the student. */
function userEventsOnDay(app: App, items: UserEvent[], rangeStart: number): string {
  if (items.length === 0) return '';
  const tasks = taskViewsFor(app.ws);
  return items
    .map((ue) => {
      const task = ue.taskId ? tasks.find((t) => t.id === ue.taskId) : null;
      const isTask = Boolean(task);
      const title = task ? task.title : ue.title;
      const subjectId = task?.subject_id || ue.subjectId || '';
      const known = Boolean(subjectId && app.catalog.some((s) => s.id === subjectId));
      const info = subjectId ? subjectInfo(app.catalog, subjectId) : null;
      const color = known && info ? info.color : isTask && task ? task.listColor : '#0f766e';
      const start = minutesOf(ue.start);
      const end = Math.max(start + 10, minutesOf(ue.end));
      const top = (Math.max(start, rangeStart) - rangeStart) * SCALE;
      const span = Math.min(end, rangeStart + 24 * 60) - Math.max(start, rangeStart);
      const height = Math.max(18, span * SCALE - 2);
      const tiny = height < 27;
      const kind = isTask ? 'task-block' : 'user-event';
      const week = task?.weekLabel ? ` · ${task.weekLabel}` : '';
      const titleText = `${title}${week} · ${ue.start}–${ue.end}${isTask ? ' · booked task' : ' · your event'}${task?.done ? ' · done' : ''}`;
      const style = `top:${top.toFixed(1)}px;height:${height.toFixed(1)}px;--c:${color};--ct:${tint(color, known ? 0.16 : 0.1)}`;
      const label = `<strong>${esc(title)}${week ? `<span class="cal-user-week">${esc(week)}</span>` : ''}</strong>`;
      const inner = tiny
        ? `<span class="cal-user-tiny">${esc(title)}${esc(week)}</span>`
        : `${label}<small>${esc(ue.start)}–${esc(ue.end)}${isTask ? ' · Task' : ''}</small>`;
      return `<button type="button" class="cal-user ${isTask ? 'is-task' : 'is-event'} ${task?.done ? 'is-done' : ''}" style="${style}" data-action="cal-edit-event" data-kind="${kind}" data-id="${esc(ue.id)}" data-date="${ue.date}" data-start="${ue.start}" data-end="${ue.end}" data-task="${esc(ue.taskId || '')}" title="${esc(titleText)} — edit">
        <span class="cal-user-icon">${icon(isTask ? 'list-checks' : 'calendar')}</span>
        <span class="cal-user-body">${inner}</span>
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

function tipsHtml(): string {
  return `<section class="cal-tips" aria-label="How to plan your week">
    <ol class="cal-tips-list">
      <li><span class="cal-tips-num">1</span><p><strong>Click or tap free time</strong> to add a task or event.</p></li>
      <li><span class="cal-tips-num">2</span><p><strong>Drag a task</strong> onto a block to link it, or onto free time to book it. On a phone, tap a task first.</p></li>
      <li><span class="cal-tips-num">3</span><p><strong>Click or tap a revision block</strong> to change its subject, link a task or mark it done.</p></li>
      <li><span class="cal-tips-num">4</span><p><strong>Change your priorities</strong> any time with <strong>Edit revision timetable</strong>: Light, Normal, High or Paused decides how many blocks fill each day and which subjects get them.</p></li>
    </ol>
  </section>`;
}

function renderCalTray(app: App, plan: WeekPlan): string {
  const tray = app.ui.calTray;
  if (!tray) return '';
  const today = todayKey();
  const d = dateFromKey(tray.date);
  const dayLabel = `${DAY_SHORT[weekdayIndex(tray.date)] || d.toLocaleDateString('en-GB', { weekday: 'short' })} ${d.getDate()} ${d.toLocaleDateString('en-GB', { month: 'short' })}`;
  const booked = new Set<string>();
  for (const day of plan.days) {
    for (const ue of day.userEvents) if (ue.taskId) booked.add(ue.taskId);
  }
  const priorityWeight: Record<string, number> = { high: 0, medium: 1, low: 2 };
  const openTasks = taskViewsFor(app.ws)
    .filter((t) => !t.done)
    .sort((a, b) => {
      const ad = a.due_date || '';
      const bd = b.due_date || '';
      const rank = (due: string) => (due && due <= today ? 0 : due ? 1 : 2);
      return rank(ad) - rank(bd) || ad.localeCompare(bd)
        || (priorityWeight[a.priority || 'medium'] ?? 1) - (priorityWeight[b.priority || 'medium'] ?? 1)
        || a.title.localeCompare(b.title);
    });
  const taskRows = openTasks
    .map((t) => {
      const info = t.subject_id ? subjectInfo(app.catalog, t.subject_id) : null;
      const bits = [t.weekLabel, info ? info.name : '', t.listName, booked.has(t.id) ? 'Booked' : ''].filter(Boolean);
      const selected = tray.taskId === t.id;
      return `<button type="button" class="cal-tray-task ${selected ? 'is-selected' : ''}" draggable="true" data-action="cal-tray-pick" data-id="${esc(t.id)}" data-drag-task="${esc(t.id)}" aria-pressed="${selected}">
        <span class="cal-tray-grip">${icon('grip-vertical')}</span>
        <span class="cal-tray-task-main">
          <strong>${esc(t.title)}</strong>
          <small>${esc(bits.join(' · ') || 'Task')}</small>
        </span>
        ${selected ? `<span class="cal-tray-picked">${icon('check')} Picked</span>` : ''}
      </button>`;
    })
    .join('');
  return `<aside class="cal-tray" data-cal-tray role="dialog" aria-label="Task tray for ${esc(dayLabel)} ${esc(tray.start)}">
    <div class="cal-tray-head">
      <span class="cal-tray-icon">${icon('list-checks')}</span>
      <div class="cal-tray-head-copy">
        <p class="eyebrow">Add to timetable</p>
        <strong>${esc(dayLabel)} · ${esc(tray.start)}</strong>
      </div>
      <button type="button" class="icon-btn subtle" data-action="cal-tray-close" aria-label="Close task tray" title="Close">${icon('x')}</button>
    </div>
    <div class="cal-tray-body">
      ${tray.taskId ? `<p class="cal-tray-hint is-picked">${icon('check')} <span>Task picked. Tap a revision block to link it, or tap a free time to book it there.</span></p>` : `<p class="cal-tray-hint">${icon('info')} <span>Drag a task onto a revision block to link it, or onto an open time to book it. On a phone, tap a task, then tap a block or time.</span></p>`}
      <div class="cal-tray-list-wrap">
        <span class="cal-tray-list-label">${openTasks.length ? `Open tasks · ${openTasks.length}` : 'Open tasks'}</span>
        <div class="cal-tray-list">
          ${taskRows || `<p class="cal-tray-empty">No open tasks yet. Add one below, then drag it onto the timetable.</p>`}
        </div>
      </div>
      <form class="cal-tray-new" data-form="cal-quick-task">
        <input class="input" id="cal-tray-task-title" name="title" type="text" maxlength="180" placeholder="New task for this slot…" aria-label="New task title" autocomplete="off" required />
        <button type="submit" class="btn btn-secondary btn-sm">${icon('plus')} Add</button>
      </form>
    </div>
    <div class="cal-tray-foot">
      <button type="button" class="btn btn-primary btn-sm" data-action="cal-tray-new-event">${icon('calendar-plus')} New event at ${esc(tray.start)}</button>
      <span class="actions-spacer"></span>
      <button type="button" class="btn btn-ghost btn-sm" data-action="cal-tray-close">Close</button>
    </div>
  </aside>`;
}

interface ListRow {
  start: number;
  order: number;
  html: string;
}

/** One day's items in the List view, in start-time order. */
function listDayHtml(app: App, day: WeekDayPlan, index: number, todayDate: string): string {
  const tasks = taskViewsFor(app.ws);
  const d = dateFromKey(day.date);
  const isToday = day.date === todayDate;
  const weekend = index >= 5;
  const rows: ListRow[] = [];

  const timeCell = (start: string, end: string) => `<span class="cal-list-time"><strong>${esc(start)}</strong><small>${esc(end)}</small></span>`;

  // School lessons. Lessons linked to a subject open that subject; other school events are read-only.
  for (const ev of day.events) {
    const subject = ev.k && app.catalog.some((s) => s.id === ev.k) ? subjectInfo(app.catalog, ev.k) : null;
    if (subject && ev.k) {
      const label = `${subject.name} · ${ev.t} · ${ev.s}–${ev.e}${ev.r ? ` · ${ev.r}` : ''}`;
      rows.push({
        start: minutesOf(ev.s),
        order: 0,
        html: `<button type="button" class="cal-list-item is-lesson" style="--c:${subject.color}" data-action="tt-open" data-kind="lesson" data-date="${esc(ev.d)}" data-start="${esc(ev.s)}" data-end="${esc(ev.e)}" data-subject="${esc(ev.k)}" title="${esc(label)} — open ${esc(subject.name)}">
          ${timeCell(ev.s, ev.e)}
          <span class="cal-list-body">
            <span class="cal-list-title">${esc(subject.name)}</span>
            <span class="cal-list-meta">${esc(ev.t)}${ev.r ? ` · ${esc(ev.r)}` : ''} · Lesson</span>
          </span>
          <span class="cal-list-tail">${icon('chevron-right')}</span>
        </button>`,
      });
    } else {
      rows.push({
        start: minutesOf(ev.s),
        order: 0,
        html: `<div class="cal-list-item is-other">
          ${timeCell(ev.s, ev.e)}
          <span class="cal-list-body">
            <span class="cal-list-title">${esc(ev.t)}</span>
            <span class="cal-list-meta">${ev.r ? `${esc(ev.r)} · ` : ''}School event</span>
          </span>
        </div>`,
      });
    }
  }

  // Revision blocks from the timetable plan. Tapping opens the existing block editor.
  for (const b of day.blocks) {
    const known = app.catalog.some((s) => s.id === b.subjectId);
    const info = subjectInfo(app.catalog, b.subjectId);
    const color = known ? info.color : '#2743e3';
    const link = blockLink(app, b);
    const title = `${info.name}${link.text ? ` · ${link.text}` : ''}`;
    const meta = `Revision block${b.done ? ' · Done' : ''}`;
    rows.push({
      start: b.startMin,
      order: 1,
      html: `<button type="button" class="cal-list-item is-revision ${b.done ? 'is-done' : ''} ${link.linked ? 'is-linked' : ''}" style="--c:${color}" data-action="rev-edit-block" data-kind="revision" data-id="${esc(b.id)}" data-date="${esc(b.date)}" data-start="${esc(b.start)}" data-end="${esc(b.end)}" data-subject="${esc(b.subjectId)}" data-linked="${link.linked ? '1' : '0'}" data-task="${esc(b.taskId || '')}" data-subtopic="${esc(b.subtopicId || '')}" title="${esc(`${title} · ${b.start}–${b.end}${b.done ? ' · done' : ''} — edit this revision block`)}">
        ${timeCell(b.start, b.end)}
        <span class="cal-list-body">
          <span class="cal-list-title">${esc(title)}</span>
          <span class="cal-list-meta">${icon('timer')} ${esc(meta)}</span>
        </span>
        <span class="cal-list-tail">${icon(b.done ? 'circle-check' : 'chevron-right')}</span>
      </button>`,
    });
  }

  // Student events and booked task times. Tapping opens the event editor.
  for (const ue of day.userEvents) {
    const task = ue.taskId ? tasks.find((t) => t.id === ue.taskId) : null;
    const isTask = Boolean(task);
    const title = task ? task.title : ue.title;
    const subjectId = task?.subject_id || ue.subjectId || '';
    const known = Boolean(subjectId && app.catalog.some((s) => s.id === subjectId));
    const info = subjectId ? subjectInfo(app.catalog, subjectId) : null;
    const color = known && info ? info.color : isTask && task ? task.listColor : '#0f766e';
    const kind = isTask ? 'task-block' : 'user-event';
    const metaBits = [isTask ? 'Booked task' : 'Your event'];
    if (task?.weekLabel) metaBits.push(task.weekLabel);
    if (task?.done) metaBits.push('Done');
    const titleText = `${title} · ${ue.start}–${ue.end}${isTask ? ' · booked task' : ' · your event'}${task?.done ? ' · done' : ''}`;
    rows.push({
      start: minutesOf(ue.start),
      order: 2,
      html: `<button type="button" class="cal-list-item ${isTask ? 'is-task' : 'is-event'} ${task?.done ? 'is-done' : ''}" style="--c:${color}" data-action="cal-edit-event" data-kind="${kind}" data-id="${esc(ue.id)}" data-date="${esc(ue.date)}" data-start="${esc(ue.start)}" data-end="${esc(ue.end)}" data-task="${esc(ue.taskId || '')}" title="${esc(titleText)} — edit">
        ${timeCell(ue.start, ue.end)}
        <span class="cal-list-body">
          <span class="cal-list-title">${icon(isTask ? 'list-checks' : 'calendar')} <span>${esc(title)}</span></span>
          <span class="cal-list-meta">${esc(metaBits.join(' · '))}</span>
        </span>
        <span class="cal-list-tail">${icon(task?.done ? 'circle-check' : 'chevron-right')}</span>
      </button>`,
    });
  }

  // Away time from the weekly plan. The generic "School" row is left out on days that already show lessons.
  for (const ab of day.away) {
    const genericSchool = ab.title.trim().toLowerCase() === 'school';
    if (day.events.length > 0 && genericSchool) continue;
    const abCat = teCatOf(ab);
    const abMeta = abCat === 'school' ? 'At school' : abCat === 'club' ? 'At club' : abCat === 'homework' ? 'Homework' : abCat === 'eating' ? 'Meal' : abCat === 'out' ? 'Out' : 'Busy';
    rows.push({
      start: minutesOf(ab.start),
      order: 3,
      html: `<div class="cal-list-item is-away cat-${abCat}">
        ${timeCell(ab.start, ab.end)}
        <span class="cal-list-body">
          <span class="cal-list-title">${esc(ab.title)}</span>
          <span class="cal-list-meta">${abMeta} · timetable</span>
        </span>
      </div>`,
    });
  }

  rows.sort((a, b) => a.start - b.start || a.order - b.order);

  const contentCount = day.events.length + day.blocks.length + day.userEvents.length;
  const summaryBits: string[] = [];
  if (day.events.length > 0) summaryBits.push(plural(day.events.length, 'lesson'));
  if (day.blocks.length > 0) summaryBits.push(plural(day.blocks.length, 'block'));
  if (day.userEvents.length > 0) summaryBits.push(plural(day.userEvents.length, 'event'));
  const summary = summaryBits.length > 0 ? summaryBits.join(' · ') : 'Free';
  const dateLabel = d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  const dayName = isToday ? 'Today' : DAY_LONG[index] || dateLabel;
  const daySmall = isToday ? dateLabel : `${d.getDate()} ${d.toLocaleDateString('en-GB', { month: 'short' })}`;
  const emptyHtml = `<p class="cal-list-empty">${icon('calendar')} <span>${weekend || day.noLessons ? 'Free day — nothing scheduled.' : 'Nothing planned yet. Tap the <strong>+</strong> button to put something in this day.'}</span></p>`;

  return `<section class="cal-list-day ${isToday ? 'is-today' : ''} ${weekend ? 'is-weekend' : ''} ${contentCount === 0 ? 'is-empty' : ''}" aria-label="${esc(DAY_LONG[index] || '')} ${esc(daySmall)}">
    <header class="cal-list-day-head">
      <div class="cal-list-day-name"><strong>${esc(dayName)}</strong><small>${esc(daySmall)}</small></div>
      <span class="cal-list-summary">${esc(summary)}</span>
    </header>
    <div class="cal-list-items">
      ${rows.map((r) => r.html).join('')}
      ${contentCount === 0 ? emptyHtml : ''}
    </div>
  </section>`;
}

/** Day-by-day list view: the readable calendar for phones. */
function renderTimetableList(app: App, plan: WeekPlan, todayDate: string): string {
  return `<div class="cal-list" role="list" aria-label="Timetable by day">
    ${plan.days.map((day, i) => listDayHtml(app, day, i, todayDate)).join('')}
  </div>`;
}

export function renderTimetable(app: App): string {
  const now = new Date();
  const { calendar, config, plan } = currentPlan(app, now);
  const offset = app.ui.timetable.weekOffset;
  const todayDate = todayKey();
  const badge = weekBadge(plan, calendar);
  const notice = app.ui.timetableNotice || { message: '', ok: null };
  const view: TimetableView = getTimetableView();

  const first = dateFromKey(plan.days[0].date);
  const last = dateFromKey(plan.days[6].date);
  const rangeLabel = `${first.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} – ${last.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}`;
  const offsetLabel = offset === 0 ? 'This week' : offset === 1 ? 'Next week' : offset === -1 ? 'Last week' : `${Math.abs(offset)} weeks ${offset > 0 ? 'ahead' : 'ago'}`;

  const calendarActive = plan.calendarActive;

  // Day grid range: always include the school day and after-school revision slots.
  let rangeStart = MIN_GRID_START;
  let rangeEnd = MAX_GRID_END;
  for (const day of plan.days) {
    for (const e of day.events) {
      const s = minutesOf(e.s);
      const en = minutesOf(e.e);
      if (s >= 6 * 60) rangeStart = Math.min(rangeStart, Math.floor(s / 60) * 60);
      if (en > 0) rangeEnd = Math.max(rangeEnd, Math.ceil(Math.min(en, 24 * 60) / 60) * 60);
    }
    for (const b of day.blocks) {
      rangeStart = Math.min(rangeStart, Math.floor(b.startMin / 60) * 60);
      rangeEnd = Math.max(rangeEnd, Math.ceil(b.endMin / 60) * 60);
    }
    for (const ue of day.userEvents) {
      const s = minutesOf(ue.start);
      const en = minutesOf(ue.end);
      if (s >= 6 * 60) rangeStart = Math.min(rangeStart, Math.floor(s / 60) * 60);
      if (en > 0) rangeEnd = Math.max(rangeEnd, Math.ceil(Math.min(en, 24 * 60) / 60) * 60);
    }
  }
  const gridHeight = (rangeEnd - rangeStart) * SCALE;
  const hourMarks: string[] = [];
  for (let m = rangeStart; m <= rangeEnd; m += 60) {
    hourMarks.push(`<span style="top:${(m - rangeStart) * SCALE}px">${fmtTimeRange(m)}</span>`);
  }

  const headCells = plan.days.map((day, i) => {
    const d = dateFromKey(day.date);
    const isToday = day.date === todayDate;
    const weekend = i >= 5;
    return `<div class="cal-day-head ${isToday ? 'is-today' : ''} ${weekend ? 'is-weekend' : ''}">
      <strong>${isToday ? 'Today' : DAY_SHORT[i]}</strong>
      <small>${d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</small>
    </div>`;
  }).join('');

  const columns = plan.days.map((day, i) => {
    const isToday = day.date === todayDate;
    const weekend = i >= 5;
    const free = day.noLessons;
    return `<div class="cal-col ${isToday ? 'is-today' : ''} ${weekend ? 'is-weekend' : ''} ${free ? 'is-free-day' : ''}" style="height:${gridHeight}px" data-action="cal-slot" data-date="${day.date}" data-range-start="${rangeStart}" data-scale="${SCALE}" title="Click to add a task or event">
      ${free ? '<span class="cal-free">No lessons</span>' : ''}
      ${awayOnDay(day.away, rangeStart)}
      ${eventsOnDay(app, day.events, rangeStart)}
      ${blocksOnDay(app, day.blocks, rangeStart)}
      ${userEventsOnDay(app, day.userEvents, rangeStart)}
    </div>`;
  }).join('');

  // ----- school calendar status card (shown only when a saved timetable is turned off) -----
  let calendarCard = '';
  if (calendar && !calendar.enabled) {
    calendarCard = `<div class="cal-setup panel">
      <span class="cal-setup-icon">${icon('calendar')}</span>
      <div class="cal-setup-copy">
        <p class="eyebrow">School timetable <span class="cal-setup-optional">off</span></p>
        <h2>Your school timetable is off</h2>
        <p>${esc(calendar.fileName)} is saved. Turn it on to show lessons again.</p>
        <div class="cal-setup-actions">
          <button type="button" class="btn btn-primary btn-sm" data-action="tt-toggle-calendar">${icon('check')} Turn timetable on</button>
          <button type="button" class="btn btn-ghost btn-sm" data-action="open-timetable-settings">${icon('settings')} Timetable settings</button>
        </div>
      </div>
    </div>`;
  }

  const blockCountText = (n: number) => `${n} ${n === 1 ? 'block' : 'blocks'} a day`;
  const targets = weeklyBlockTargets(config);
  const weekMeta = calendarActive
    ? plan.kind === 'school'
      ? `${plural(plan.lessonCount, 'lesson')} · ${blockCountText(targets.school)} after school`
      : `No lessons · ${blockCountText(targets.holiday)} from 10:00`
    : `${blockCountText(targets.school)} on weekdays · ${targets.holiday} at weekends`;

  const totalBlockMinutes = plan.days.reduce((sum, day) => sum + day.blocks.reduce((n, b) => n + (b.endMin - b.startMin), 0), 0);

  return `<div class="view timetable-view cal-view">
    <header class="view-head cal-head">
      <div>
        <p class="eyebrow">Calendar</p>
        <h1 class="view-title">Your week</h1>
        <p class="view-sub">Lessons, revision and your own plan. Click or tap a free time to add a task or event.</p>
      </div>
      <div class="head-actions">
        ${offset !== 0 ? `<button type="button" class="btn btn-secondary" data-action="tt-today">${icon('target')} This week</button>` : ''}
        <button type="button" class="btn btn-secondary" data-action="open-timetable-editor">${icon('calendar-clock')} Timetable editor</button>
      </div>
    </header>

    <input type="file" id="timetable-input" accept=".ics,.ical,.zip,text/calendar,application/zip,application/x-zip-compressed" hidden />

    ${notice.message ? `<div class="ai-test-result cal-notice ${notice.ok === true ? 'is-ok' : notice.ok === false ? 'is-error' : ''}">${icon(notice.ok === true ? 'circle-check' : notice.ok === false ? 'circle-alert' : 'info')} <span>${esc(notice.message)}</span></div>` : ''}

    ${calendarCard}

    <div class="tt-weekbar">
      <button type="button" class="tt-nav" data-action="tt-week" data-delta="-1" aria-label="Previous week">${icon('chevron-left')}</button>
      <div class="tt-weekbar-main">
        <span class="tt-week-badge ${badge.cls}">${badge.text}</span>
        <div>
          <strong>${esc(rangeLabel)}</strong>
          <small title="${calendar ? esc(calendar.fileName) : 'No school calendar'}">${esc(offsetLabel)} · ${esc(weekMeta)}</small>
        </div>
      </div>
      <button type="button" class="tt-nav" data-action="tt-week" data-delta="1" aria-label="Next week">${icon('chevron-right')}</button>
      <div class="tt-week-actions">
        <button type="button" class="icon-btn bordered cal-add-btn" data-action="cal-new-event" aria-label="Add event" title="Add event">${icon('plus')}</button>
        <button type="button" class="icon-btn bordered cal-settings-btn" data-action="open-timetable-settings" aria-label="Timetable settings" title="Timetable settings">${icon('settings')}</button>
      </div>
    </div>

    <div class="cal-viewbar">
      <div class="seg-tabs cal-view-toggle" role="tablist" aria-label="Calendar view">
        <button type="button" role="tab" aria-selected="${view === 'week'}" class="seg-tab ${view === 'week' ? 'is-active' : ''}" data-action="timetable-view" data-view="week">${icon('calendar-days')} Week</button>
        <button type="button" role="tab" aria-selected="${view === 'list'}" class="seg-tab ${view === 'list' ? 'is-active' : ''}" data-action="timetable-view" data-view="list">${icon('list')} List</button>
      </div>
      ${view === 'list' ? `<span class="cal-view-hint">${icon('info')} <span>Tap a lesson, block or event to open it.</span></span>` : ''}
    </div>

    ${view === 'list'
      ? renderTimetableList(app, plan, todayDate)
      : `<div class="cal-grid-wrap panel">
      <div class="cal-grid cal-grid-head">
        <div class="cal-corner" aria-hidden="true"></div>
        ${headCells}
      </div>
      <div class="cal-grid cal-grid-body">
        <div class="cal-ruler" style="height:${gridHeight}px">${hourMarks.join('')}</div>
        ${columns}
      </div>
    </div>`}
    <div class="cal-legend">
      <span><i class="cal-legend-swatch is-lesson"></i> School</span>
      <span><i class="cal-legend-swatch is-revision"></i> Revision block</span>
      <span><i class="cal-legend-swatch is-mine"></i> Your event or task</span>
      <span class="cal-legend-count">${icon('calendar-days')} ${plural(plan.blockCount, 'revision block')} this week · ${durationText(totalBlockMinutes)}</span>
      <button type="button" class="cal-legend-tips" data-action="cal-tips-show">${icon('circle-help')} How to plan</button>
    </div>

    <p class="tt-footnote">${icon('info')} <span>Synced to your account. Import your school calendar again when it changes.</span></p>

    ${view === 'week' && app.ui.calTray ? renderCalTray(app, plan) : ''}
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
  const pool = profilePool(app, [subjectId, ...Object.values(store.overrides).map((o) => o.subjectId || '')]);
  const tasks = taskViewsFor(app.ws)
    .filter((t) => !t.done || t.id === ov.taskId)
    .sort((a, b) => (a.due_date || '9999').localeCompare(b.due_date || '9999') || a.created_at - b.created_at);
  const d = dateFromKey(block.date);
  const dateLabel = `${DAY_LONG[weekdayIndex(block.date)]} ${d.getDate()} ${d.toLocaleDateString('en-GB', { month: 'long' })}`;

  return `<div class="modal-backdrop" data-action="modal-backdrop">
    <div class="modal" role="dialog" aria-modal="true" aria-label="Edit revision block">
      ${modalHeader('Revision timetable', 'Edit <em>block.</em>')}
      <div class="modal-body">
        <div class="cal-modal-summary" style="--c:${app.catalog.some((s) => s.id === subjectId) ? subject.color : '#2743e3'};--ct:${tint(app.catalog.some((s) => s.id === subjectId) ? subject.color : '#2743e3', 0.12)}">
          <span class="cal-modal-time">${esc(block.start)}–${esc(block.end)}</span>
          <div><strong>${esc(subject.name)}</strong><small>${esc(dateLabel)} · ${block.endMin - block.startMin} minutes</small></div>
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
            <label class="field-label" for="rev-block-task">Task for this block <span class="field-hint">optional</span></label>
            <select class="select" id="rev-block-task" name="task_id">
              <option value="">No task</option>
              ${tasks.map((t) => {
                const ts = t.subject_id ? subjectInfo(app.catalog, t.subject_id) : null;
                return `<option value="${esc(t.id)}" ${ov.taskId === t.id ? 'selected' : ''}>${t.weekLabel ? `[${esc(t.weekLabel)}] ` : ''}${esc(t.title)}${ts ? ` · ${esc(ts.name)}` : ''}${t.due_date ? ` · due ${esc(t.due_date)}` : ''}</option>`;
              }).join('')}
            </select>
            <p class="field-help">Pick an open task from Tasks, or drag a task onto this block on the timetable.</p>
          </div>
          <div class="field cal-block-newtask">
            <label class="field-label" for="rev-block-new-task">Or create a new task for this block</label>
            <input class="input" id="rev-block-new-task" name="new_task_title" type="text" maxlength="180" placeholder="e.g. Practise ionic bonding questions" autocomplete="off" />
            <p class="field-help">${icon('plus')} Type what to study. Save the block to add it to Study plan and link it here.</p>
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

/** Modal for a custom calendar event, or for the time booked for a task. */
export function renderCalendarEventModal(app: App): string {
  const d = app.ui.calEventDraft;
  if (!d) return '';
  const existing = Boolean(d.id);
  const task = d.taskId ? taskViewsFor(app.ws).find((t) => t.id === d.taskId) : null;
  const booked = Boolean(task);
  const subjects = subjectIds(app.ws.profile).map((id) => subjectInfo(app.catalog, id));
  const dateObj = dateFromKey(d.date);
  const dateLabel = Number.isNaN(dateObj.getTime())
    ? d.date
    : `${DAY_LONG[weekdayIndex(d.date)]} ${dateObj.getDate()} ${dateObj.toLocaleDateString('en-GB', { month: 'long' })}`;
  const subjectId = task?.subject_id || d.subjectId || '';
  const known = Boolean(subjectId && app.catalog.some((s) => s.id === subjectId));
  const info = subjectId ? subjectInfo(app.catalog, subjectId) : null;
  const color = known && info ? info.color : '#0f766e';
  const taskBits = task
    ? [task.weekLabel, task.subject_id ? subjectInfo(app.catalog, task.subject_id).name : '', task.listName].filter(Boolean)
    : [];

  const body = `<div class="modal-body">
    ${task ? `<div class="cal-event-task" style="--c:${color};--ct:${tint(color, 0.12)}">
      <span class="cal-event-task-icon">${icon('list-checks')}</span>
      <div class="cal-event-task-copy">
        <p class="eyebrow">Booked task time</p>
        <strong>${esc(task.title)}</strong>
        <small>${esc(taskBits.join(' · ') || 'Task')}${task.done ? ' · Done' : ''}</small>
      </div>
      <div class="cal-event-task-actions">
        <button type="button" class="btn btn-secondary btn-sm" data-action="cal-event-open-task" data-id="${esc(task.id)}">${icon('pencil')} Open task</button>
        <button type="button" class="btn btn-secondary btn-sm" data-action="cal-event-toggle-task" data-id="${esc(task.id)}" data-done="${task.done ? '1' : '0'}">${icon(task.done ? 'rotate-ccw' : 'check')} ${task.done ? 'Mark not done' : 'Mark done'}</button>
      </div>
    </div>` : ''}
    <form class="modal-form" data-form="calendar-event" data-calendar-event-form>
      <input type="hidden" name="id" value="${esc(d.id || '')}" />
      ${d.taskId ? `<input type="hidden" name="task_id" value="${esc(d.taskId)}" />` : ''}
      ${!booked ? `<div class="field">
        <label class="field-label" for="cal-event-title">Event title</label>
        <input class="input input-lg" id="cal-event-title" name="title" type="text" maxlength="120" placeholder="e.g. Maths revision with Sam" value="${esc(d.title)}" required autofocus />
      </div>` : ''}
      <div class="form-grid-2">
        <div class="field">
          <label class="field-label" for="cal-event-date">Date</label>
          <input class="input" id="cal-event-date" name="date" type="date" value="${esc(d.date)}" required />
        </div>
        ${booked ? `<div class="field">
          <span class="field-label">Subject</span>
          <div class="cal-event-subject-fixed" style="--c:${color};--ct:${tint(color, 0.12)}"><span class="cal-subject-dot"></span>${esc(known && info ? info.name : 'No subject')}</div>
        </div>` : `<div class="field">
          <label class="field-label" for="cal-event-subject">Colour by subject <span class="field-hint">optional</span></label>
          <select class="select" id="cal-event-subject" name="subject_id">
            <option value="">No subject</option>
            ${subjects.map((s) => `<option value="${esc(s.id)}" ${subjectId === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}
          </select>
        </div>`}
      </div>
      <div class="form-grid-2">
        <div class="field">
          <label class="field-label" for="cal-event-start">Start</label>
          <input class="input" id="cal-event-start" name="start" type="time" step="300" min="06:00" max="23:00" value="${esc(d.start)}" required />
        </div>
        <div class="field">
          <label class="field-label" for="cal-event-end">End</label>
          <input class="input" id="cal-event-end" name="end" type="time" step="300" min="06:05" max="23:55" value="${esc(d.end)}" required />
        </div>
      </div>
      ${!booked ? `<div class="field">
        <label class="field-label" for="cal-event-note">Note <span class="field-hint">optional</span></label>
        <input class="input" id="cal-event-note" name="note" type="text" maxlength="200" value="${esc(d.note)}" placeholder="e.g. Bring calculator" autocomplete="off" />
      </div>` : ''}
      <p class="cal-event-when">${icon('clock')} <span>${esc(dateLabel)} · ${esc(d.start)}–${esc(d.end)}</span></p>
      <div class="modal-actions">
        ${existing ? `<button type="button" class="btn btn-ghost danger-text" data-action="cal-event-delete" data-id="${esc(d.id || '')}">${icon('trash-2')} ${booked ? 'Remove from timetable' : 'Delete event'}</button>` : ''}
        <span class="actions-spacer"></span>
        <button type="button" class="btn btn-ghost" data-action="close-modal">Cancel</button>
        <button type="submit" class="btn btn-primary">${icon('check')} ${booked ? 'Save time' : existing ? 'Save event' : 'Add event'}</button>
      </div>
    </form>
  </div>`;
  const header = modalHeader('Calendar', booked ? 'Booked <em>task.</em>' : existing ? 'Edit <em>event.</em>' : 'New <em>event.</em>');
  return `<div class="modal-backdrop" data-action="modal-backdrop">
    <div class="modal" role="dialog" aria-modal="true" aria-label="${booked ? 'Edit booked task time' : existing ? 'Edit event' : 'New event'}">
      ${header}${body}
    </div>
  </div>`;
}

/** Popup for the revision timetable: subject priorities, block length and quick presets. */
export function renderRevisionPlanModal(app: App): string {
  const { config } = currentPlan(app);
  const fallback = defaultRevisionSubjects(subjectIds(app.ws.profile));
  // Show every subject in the profile, including paused ones, so they can be switched back on.
  const pool = Array.from(new Set([...fallback, ...config.subjects]));
  const targets = weeklyBlockTargets(config);
  // One shared block length: the most common saved length, or 20 minutes.
  const minuteCounts = new Map<number, number>();
  for (const id of pool) {
    const m = revisionMinutes(config, id);
    minuteCounts.set(m, (minuteCounts.get(m) || 0) + 1);
  }
  let minutes = DEFAULT_SESSION_MINUTES;
  let bestCount = -1;
  for (const [m, n] of minuteCounts) {
    if (n > bestCount) {
      bestCount = n;
      minutes = m;
    }
  }
  const rows = pool
    .map((id) => {
      const info = subjectInfo(app.catalog, id);
      const load = revisionLoad(config, id);
      const pausedByDefault = id === 'art-graphic-communication' && config.loads?.[id] === undefined;
      return `<div class="rev-priority-row" style="--c:${info.color};--ct:${tint(info.color, 0.12)}">
        <span class="rev-priority-subject"><span class="rev-priority-dot"></span><span>${esc(info.short_name || info.name)}${pausedByDefault ? ' <small>(paused by default)</small>' : ''}</span></span>
        <div class="rev-priority-opts" role="radiogroup" aria-label="${esc(info.name)} priority">
          ${REVISION_LOAD_OPTIONS.map((o) => `<label class="rev-priority-opt rev-priority-${o.value} ${load === o.value ? 'is-on' : ''}" title="${esc(o.hint)}">
            <input type="radio" name="load-${esc(id)}" value="${o.value}" data-change="revision-priority" ${load === o.value ? 'checked' : ''} />
            <span>${esc(o.label)}</span>
          </label>`).join('')}
        </div>
      </div>`;
    })
    .join('');
  return `<div class="modal-backdrop" data-action="modal-backdrop">
    <div class="modal rev-plan-modal" role="dialog" aria-modal="true" aria-label="Edit revision timetable">
      ${modalHeader('Calendar', 'Edit revision <em>timetable.</em>')}
      <div class="modal-body">
        <form class="modal-form" data-form="revision-plan">
          <input type="hidden" name="seed" value="${config.seed}" />
          <p class="field-help">Choose how much each subject matters. Keystone fills your calendar to match: <strong>Light</strong> gets a small share, <strong>Normal</strong> a steady one and <strong>High</strong> the most. <strong>Paused</strong> subjects leave the timetable and Smart Mix — flashcards still open by hand.</p>
          <div class="rev-auto-note" id="rev-auto-note" aria-live="polite">
            ${icon('sparkles')} <span>About <strong id="rev-auto-school">${targets.school}</strong> block${targets.school === 1 ? '' : 's'} on a school day and <strong id="rev-auto-holiday">${targets.holiday}</strong> on free days.</span>
          </div>
          <div class="rev-presets">
            <span class="field-label">Quick start</span>
            <div class="rev-preset-actions">
              <button type="button" class="chip" data-action="rev-preset" data-preset="normal">${icon('sliders-horizontal')} All Normal</button>
              <button type="button" class="chip" data-action="rev-preset" data-preset="weakest">${icon('target')} Boost weakest</button>
              <button type="button" class="chip" data-action="rev-randomise">${icon('refresh-cw')} Shuffle order</button>
            </div>
          </div>
          <div class="field">
            <span class="field-label">Subject priorities</span>
            <div class="rev-priority-list">${rows || '<p class="field-help">Add subjects to your profile first.</p>'}</div>
          </div>
          <div class="field">
            <label class="field-label" for="rev-block-minutes">Length of one revision block</label>
            <select class="select" id="rev-block-minutes" name="minutes">
              ${SESSION_MINUTE_OPTIONS.map((m) => `<option value="${m}" ${m === minutes ? 'selected' : ''}>${m} minutes</option>`).join('')}
            </select>
            <p class="field-help">Every subject uses this block length. School-day blocks start after lessons; free-day blocks start at 10:00.</p>
          </div>
          <div class="modal-actions">
            <button type="button" class="btn btn-ghost" data-action="open-timetable-settings">${icon('settings')} School timetable settings</button>
            <span class="actions-spacer"></span>
            <button type="button" class="btn btn-ghost" data-action="close-modal">Cancel</button>
            <button type="submit" class="btn btn-primary">${icon('check')} Save revision timetable</button>
          </div>
        </form>
      </div>
    </div>
  </div>`;
}

/** Small popup with the "how to plan your week" tips (kept off the calendar page so it stays calm). */
export function renderCalendarTipsModal(app: App): string {
  return `<div class="modal-backdrop" data-action="modal-backdrop">
    <div class="modal modal-sm cal-tips-modal" role="dialog" aria-modal="true" aria-label="How to plan your week">
      ${modalHeader('Calendar', 'How to plan <em>your week.</em>')}
      <div class="modal-body">
        ${tipsHtml()}
        <div class="modal-actions">
          <span class="actions-spacer"></span>
          <button type="button" class="btn btn-primary" data-action="close-modal" data-autofocus>${icon('check')} Got it</button>
        </div>
      </div>
    </div>
  </div>`;
}

/** Popup for importing or replacing the school timetable from an .ics or Google Calendar .zip file (opened from Settings → Timetable). */
export function renderTimetableImportModal(app: App): string {
  const cal = loadCalendar();
  const notice = app.ui.timetableNotice || { message: '', ok: null };
  const noticeClass = notice.message ? (notice.ok === false ? 'form-error' : 'field-help') : '';
  return `<div class="modal-backdrop" data-action="modal-backdrop">
    <div class="modal" role="dialog" aria-modal="true" aria-label="Import school timetable">
      ${modalHeader('Settings · Timetable', 'Import your <em>school timetable.</em>')}
      <div class="modal-body">
        <p class="settings-copy">Choose the calendar file your school exports. It can be an <code>.ics</code> file or the <code>.zip</code> file from Google Calendar — Keystone opens the zip for you. Timed events become lessons; all-day events are ignored, and lesson names such as “Maths” or “Chemistry” link to your Keystone subjects.</p>
        ${cal ? `<div class="settings-note">${icon('calendar')} <span>Current timetable: <strong>${esc(cal.fileName)}</strong> · ${plural(cal.events.length, 'event')}. Importing a new file replaces it.</span></div>` : ''}
        <div class="tt-import-drop">
          <span class="tt-import-icon">${icon('upload')}</span>
          <div class="tt-import-copy"><strong>School calendar file</strong><small>An <code>.ics</code> file or a Google Calendar <code>.zip</code> export</small></div>
          <button type="button" class="btn btn-primary btn-sm" data-action="tt-pick-calendar" data-autofocus>${icon('upload')} Choose .ics or .zip file</button>
          <input type="file" id="settings-timetable-input" accept=".ics,.ical,.zip,text/calendar,application/zip,application/x-zip-compressed" hidden />
        </div>
        ${notice.message ? `<p class="${noticeClass}" role="${notice.ok === false ? 'alert' : 'status'}">${icon(notice.ok === false ? 'circle-alert' : 'circle-check')} ${esc(notice.message)}</p>` : ''}
        ${timetableSetupHelpHtml()}
        <div class="modal-actions">
          <span class="actions-spacer"></span>
          <button type="button" class="btn btn-ghost" data-action="open-timetable-settings">Cancel</button>
        </div>
      </div>
    </div>
  </div>`;
}

/** Popup shown when the wizard timetable step continues without a file: how to get the timetable and where to add it later. */
export function renderTimetableGuideModal(app: App): string {
  const onboarding = Boolean(app.ui.onboarding);
  return `<div class="modal-backdrop" data-action="modal-backdrop">
    <div class="modal modal-lg tt-guide-modal" role="dialog" aria-modal="true" aria-label="How to get your school timetable">
      ${modalHeader('School timetable', 'Get your <em>school timetable.</em>')}
      <div class="modal-body">
        ${onboarding
          ? `<div class="settings-note tt-guide-later">${icon('info')} <span><strong>No timetable added yet.</strong> You can add it later in <strong>Settings → Timetable</strong>. To add it now, follow the steps below. Keystone opens the <code>.zip</code> file from Google Calendar for you — you do not need to unzip it.</span></div>`
          : `<p class="modal-lede">Follow these steps in Google Calendar on a computer, then choose the downloaded <code>.zip</code> or <code>.ics</code> file.</p>`}
        ${timetableGuideHtml(true)}
        <div class="modal-actions">
          ${onboarding
            ? `<button type="button" class="btn btn-ghost" data-action="close-modal">Back</button><span class="actions-spacer"></span><button type="button" class="btn btn-secondary" data-action="ob-timetable-later">Continue without a timetable</button><button type="button" class="btn btn-primary" data-action="ob-pick-timetable">${icon('upload')} Choose a file</button>`
            : `<span class="actions-spacer"></span><button type="button" class="btn btn-primary" data-action="close-modal">Close</button>`}
        </div>
      </div>
    </div>
  </div>`;
}

/** Popup for picking one calendar when a Google Calendar .zip export holds several. */
export function renderCalendarPickModal(app: App): string {
  const pick = app.ui.calendarPick;
  if (!pick) return '';
  return `<div class="modal-backdrop" data-action="modal-backdrop">
    <div class="modal" role="dialog" aria-modal="true" aria-label="Pick your school calendar">
      ${modalHeader('School timetable', 'Pick your <em>school calendar.</em>')}
      <div class="modal-body">
        <p class="modal-lede">This zip file holds ${pick.choices.length} calendars. Choose the one with your lessons. Timed events become lessons; all-day events are ignored.</p>
        <div class="cal-pick-list">
          ${pick.choices.map((c, i) => `<button type="button" class="cal-pick-row" data-action="calendar-pick" data-index="${i}">
            <span class="cal-pick-icon">${icon('calendar-days')}</span>
            <span class="cal-pick-copy"><strong>${esc(c.name)}</strong><small>${plural(c.events, 'timed event')}</small></span>
            ${icon('arrow-right')}
          </button>`).join('')}
        </div>
        <div class="modal-actions">
          <span class="actions-spacer"></span>
          <button type="button" class="btn btn-ghost" data-action="calendar-pick-cancel">Cancel</button>
        </div>
      </div>
    </div>
  </div>`;
}

// ----------------------------- weekly plan editor -----------------------------

const WP_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function wpBlockHtml(app: App, b: WeeklyBlock): string {
  const start = minutesOf(b.start);
  const end = minutesOf(b.end);
  const from = Math.max(start, WP_GRID_START);
  const to = Math.min(end, WP_GRID_END);
  if (to <= from) return '';
  const top = (from - WP_GRID_START) * WP_SCALE + 1;
  const height = Math.max(18, (to - from) * WP_SCALE - 2);
  const study = b.kind === 'study';
  const subject = study && b.subjectId ? app.catalog.find((s) => s.id === b.subjectId) : undefined;
  const known = Boolean(subject);
  const color = known && subject ? subject.color : study ? '#0f766e' : '#64748b';
  const back = known && subject ? tint(subject.color, 0.14) : study ? 'color-mix(in srgb, #0f766e 16%, transparent)' : 'color-mix(in srgb, #64748b 16%, transparent)';
  const label = study ? (known && subject ? subject.short_name || subject.name : b.title || 'Study') : b.title;
  const sub = study ? (known && subject && b.title && b.title !== 'Study' ? b.title : `${b.start}–${b.end}`) : `${b.start}–${b.end}`;
  return `<button type="button" class="wp-block ${study ? 'is-study' : 'is-busy'} ${height < 30 ? 'is-tiny' : ''}" style="top:${top.toFixed(1)}px;height:${height.toFixed(1)}px;--wp-c:${color};--wp-ct:${back}" data-action="wp-edit" data-wp-id="${esc(b.id)}" title="${esc(label)} · ${esc(b.start)}–${esc(b.end)} · drag to move, drag the bottom edge to change the length">
    <strong>${esc(label)}</strong><small>${esc(sub)}</small>
    <span class="wp-resize" data-wp-resize aria-hidden="true"></span>
  </button>`;
}

function wpFormHtml(app: App, d: WeeklyBlockDraft): string {
  const subjects = defaultRevisionSubjects(subjectIds(app.ws.profile));
  const isNew = !d.id;
  return `<form class="wp-form" data-form="weekly-block">
    <div class="wp-form-head"><h4>${isNew ? 'New block' : 'Edit block'}</h4><button type="button" class="icon-btn subtle" data-action="wp-cancel" aria-label="Close block editor">${icon('x')}</button></div>
    <input type="hidden" name="id" value="${esc(d.id || '')}" />
    <div class="wp-kind-row" role="radiogroup" aria-label="Block type">
      <label class="wp-kind-opt ${d.kind === 'study' ? 'is-on' : ''}"><input type="radio" name="kind" value="study" ${d.kind === 'study' ? 'checked' : ''} /> ${icon('brain-circuit')} Study block</label>
      <label class="wp-kind-opt ${d.kind === 'busy' ? 'is-on' : ''}"><input type="radio" name="kind" value="busy" ${d.kind === 'busy' ? 'checked' : ''} /> ${icon('users')} Away time</label>
    </div>
    <div class="form-grid-2">
      <div class="field"><label class="field-label" for="wp-day">Day</label><select class="select" id="wp-day" name="day">${WP_DAYS.map((day, i) => `<option value="${i}" ${i === d.day ? 'selected' : ''}>${DAY_LONG[i]}</option>`).join('')}</select></div>
      <div class="field"><label class="field-label" for="wp-title">Name</label><input class="input" id="wp-title" name="title" type="text" maxlength="40" value="${esc(d.title)}" placeholder="School, Club, or a study note" autocomplete="off" /></div>
      <div class="field"><label class="field-label" for="wp-start">Start</label><input class="input" id="wp-start" name="start" type="time" step="300" value="${esc(d.start)}" required /></div>
      <div class="field"><label class="field-label" for="wp-end">End</label><input class="input" id="wp-end" name="end" type="time" step="300" value="${esc(d.end)}" required /></div>
    </div>
    <div class="field"><label class="field-label" for="wp-subject">Subject <span class="field-hint">study blocks only, optional</span></label>
      <select class="select" id="wp-subject" name="subject_id"><option value="">Let Keystone choose</option>${subjects.map((id) => {
        const info = subjectInfo(app.catalog, id);
        return `<option value="${esc(id)}" ${d.subjectId === id ? 'selected' : ''}>${esc(info.short_name || info.name)}</option>`;
      }).join('')}</select>
    </div>
    <p class="field-help">${icon('info')} <span>Away time is never used for study blocks. A study block keeps its time every week; pick a subject to fix it, or let Keystone choose from your revision priorities.</span></p>
    <div class="wp-form-actions">
      ${d.id ? `<button type="button" class="btn btn-ghost btn-sm danger-text" data-action="wp-delete" data-id="${esc(d.id)}">${icon('trash-2')} Remove</button>` : ''}
      <span class="actions-spacer"></span>
      <button type="submit" class="btn btn-primary btn-sm">${icon('check')} Save block</button>
    </div>
  </form>`;
}

/** Popup for editing the repeating weekly plan: away time and study blocks, Monday to Sunday. */
export function renderWeeklyPlanModal(app: App): string {
  const plan = loadWeeklyPlan();
  const edit = app.ui.weeklyEdit;
  const awayCount = plan.blocks.filter((b) => b.kind === 'busy').length;
  const studyCount = plan.blocks.filter((b) => b.kind === 'study').length;
  const gridHeight = (WP_GRID_END - WP_GRID_START) * WP_SCALE;
  const hourMarks: string[] = [];
  for (let m = WP_GRID_START; m <= WP_GRID_END; m += 60) {
    hourMarks.push(`<span style="top:${((m - WP_GRID_START) * WP_SCALE).toFixed(1)}px">${fmtTimeRange(m)}</span>`);
  }
  const cols = Array.from({ length: 7 }, (_, day) => `<div class="wp-col" data-action="wp-slot" data-day="${day}" style="height:${gridHeight}px" title="Click to add a study block on ${DAY_LONG[day]}">
      ${plan.blocks.filter((b) => b.day === day).map((b) => wpBlockHtml(app, b)).join('')}
    </div>`).join('');
  return `<div class="modal-backdrop" data-action="modal-backdrop">
    <div class="modal modal-xl weekly-plan-modal" role="dialog" aria-modal="true" aria-label="Edit weekly plan">
      ${modalHeader('Calendar', 'Edit <em>weekly plan.</em>')}
      <div class="modal-body">
        <p class="modal-lede">Plan your normal week once. Away time (school, clubs, work) is kept free of study blocks, and your study blocks repeat every week. Keystone fills any spare time from your revision priorities.</p>
        <div class="wp-toolbar">
          <button type="button" class="btn btn-primary btn-sm" data-action="wp-add" data-kind="study">${icon('plus')} Study block</button>
          <button type="button" class="btn btn-secondary btn-sm" data-action="wp-add" data-kind="busy">${icon('plus')} Away time</button>
          <span class="wp-count">${plural(awayCount, 'away block')} · ${plural(studyCount, 'study block')}</span>
          <span class="actions-spacer"></span>
          <button type="button" class="btn btn-ghost btn-sm" data-action="wp-reset">${icon('rotate-ccw')} Reset to 8:00–17:00 school week</button>
        </div>
        <div class="wp-editor">
          <div class="wp-grid-wrap">
            <div class="wp-grid" data-scale="${WP_SCALE}">
              <div class="wp-corner" aria-hidden="true"></div>
              ${WP_DAYS.map((d) => `<div class="wp-day-head">${d}</div>`).join('')}
              <div class="wp-ruler" style="height:${gridHeight}px" aria-hidden="true">${hourMarks.join('')}</div>
              ${cols}
            </div>
          </div>
          <aside class="wp-side" aria-live="polite">
            ${edit ? wpFormHtml(app, edit) : `<div class="wp-side-help">
              <h4>${icon('mouse-pointer-click')} Move things around</h4>
              <ul>
                <li><strong>Drag a block</strong> to another day or time. It snaps to 15 minutes.</li>
                <li><strong>Drag the bottom edge</strong> of a block to make it longer or shorter.</li>
                <li><strong>Click a block</strong> to change its day, times, name or subject, or to remove it.</li>
                <li><strong>Click empty time</strong> to add a study block there.</li>
              </ul>
              <p class="field-help">${icon('info')} <span>Your away time starts as <strong>School, 08:00–17:00, Monday to Friday</strong>. Change the end time to your real school day, or remove it if you do not need it. A school timetable from an .ics file still shows its lessons too.</span></p>
              <p class="field-help">${icon('calendar-days')} <span>Things here repeat every week. One-off events and booked tasks live on the calendar week view instead.</span></p>
            </div>`}
          </aside>
        </div>
        <div class="modal-actions">
          <span class="actions-spacer"></span>
          <button type="button" class="btn btn-primary" data-action="close-modal">Done</button>
        </div>
      </div>
    </div>
  </div>`;
}
