// Compact snapshots for the Android home screen widgets.
// Android widgets cannot read the WebView storage, so the web app turns the current
// tasks, weekly timetable and agenda into small JSON and sends it to the native shell.

import type { App } from './app';
import { nativeInvoke } from './core';
import { subjectIds, subjectInfo, taskBuckets } from './derive';
import type { TaskView } from './taskSystem';
import {
  addDaysKey, buildWeekPlan, dateKeyFromLocal, defaultRevisionSubjects, keyFromUtcMs, loadCalendar,
  loadRevisionStore, loadUserEvents, mondayOf, normalizeRevisionConfig, weekdayIndex,
} from './revision';
import type { WeekDayPlan } from './revision';

export interface WidgetTaskItem {
  title: string;
  subject: string;
  color: string;
  /** Local date key YYYY-MM-DD, or empty for no due date. */
  due: string;
  priority: string;
  /** List name, for example Homework or Brain dump. */
  list: string;
  /** "Week 2" for homework, or empty. */
  week: string;
  /** True when the homework repeats weekly. */
  recurring: boolean;
}

export interface WidgetLessonItem {
  start: string;
  end: string;
  title: string;
  room: string;
  color: string;
}

export interface WidgetDayCount {
  date: string;
  count: number;
}

export type WidgetAgendaKind = 'lesson' | 'event' | 'revision' | 'task';

export interface WidgetAgendaItem {
  date: string;
  start: string;
  end: string;
  title: string;
  subtitle: string;
  kind: WidgetAgendaKind;
  color: string;
}

export interface WidgetSnapshot {
  updatedAt: number;
  today: string;
  weekMonday: string;
  tasks: WidgetTaskItem[];
  hasAnyTasks: boolean;
  timetable: {
    hasCalendar: boolean;
    enabled: boolean;
    /** Seven lists, Monday (0) to Sunday (6). */
    days: WidgetLessonItem[][];
  };
  calendar: {
    /** Day counts for four weeks from the current Monday, for the week strip dots. */
    days: WidgetDayCount[];
    /** Upcoming lessons, revision blocks and tasks, sorted per day. */
    agenda: WidgetAgendaItem[];
  };
}

const DAY_MS = 86400000;
const NEUTRAL_COLOR = '#64748b';
const AGENDA_DAYS = 14;
const AGENDA_LIMIT = 90;

function cleanColor(subjectIdValue: string | null | undefined, catalog: App['catalog']): string {
  if (!subjectIdValue) return NEUTRAL_COLOR;
  return subjectInfo(catalog, subjectIdValue).color || NEUTRAL_COLOR;
}

export function buildWidgetSnapshot(app: App, now = new Date()): WidgetSnapshot {
  const today = dateKeyFromLocal(now);
  const buckets = taskBuckets(app.ws, today);
  const ordered: TaskView[] = [...buckets.overdue, ...buckets.today, ...buckets.upcoming, ...buckets.noDate];

  const tasks: WidgetTaskItem[] = ordered.slice(0, 40).map((task) => {
    const subject = task.subject_id ? subjectInfo(app.catalog, task.subject_id) : null;
    return {
      title: task.title,
      subject: subject ? subject.short_name || subject.name : '',
      color: cleanColor(task.subject_id, app.catalog),
      due: task.due_date || '',
      priority: task.priority,
      list: task.listName,
      week: task.weekLabel,
      recurring: task.repeats,
    };
  });

  // Weekly timetable pattern: the usual lessons for each weekday, taken from the imported calendar.
  const calendar = loadCalendar();
  const timetableDays: WidgetLessonItem[][] = [[], [], [], [], [], [], []];
  if (calendar && calendar.enabled) {
    const seen = new Set<string>();
    for (const event of calendar.events) {
      const weekday = weekdayIndex(event.d);
      const key = `${weekday}|${event.s}|${event.e}|${event.t.trim().toLowerCase()}|${event.r.trim().toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const subject = event.k ? app.catalog.find((s) => s.id === event.k) : null;
      timetableDays[weekday].push({
        start: event.s,
        end: event.e,
        title: event.t,
        room: event.r || '',
        color: subject ? subject.color || NEUTRAL_COLOR : NEUTRAL_COLOR,
      });
    }
    for (const list of timetableDays) {
      list.sort((a, b) => a.start.localeCompare(b.start) || a.end.localeCompare(b.end) || a.title.localeCompare(b.title));
      if (list.length > 16) list.length = 16;
    }
  }

  // Four weeks from the current Monday cover the week strip and the agenda window.
  const store = loadRevisionStore();
  const fallbackSubjects = defaultRevisionSubjects(subjectIds(app.ws.profile));
  const config = normalizeRevisionConfig(store.config, fallbackSubjects);
  const mondayMs = mondayOf(now);
  const mondayKey = keyFromUtcMs(mondayMs);
  const dayMap = new Map<string, WeekDayPlan>();
  const userEvents = loadUserEvents();
  for (let week = 0; week < 4; week += 1) {
    const plan = buildWeekPlan(mondayMs + week * 7 * DAY_MS, config, calendar, store.overrides, now, userEvents);
    for (const day of plan.days) dayMap.set(day.date, day);
  }

  const tasksByDue = new Map<string, TaskView[]>();
  for (const task of ordered) {
    if (!task.due_date) continue;
    const list = tasksByDue.get(task.due_date) || [];
    list.push(task);
    tasksByDue.set(task.due_date, list);
  }

  const allTasks = app.ws.tasks.filter((task) => !task.deleted);
  const taskById = new Map(allTasks.map((task) => [task.id, task]));
  const calendarOn = Boolean(calendar && calendar.enabled);

  const dayCounts = new Map<string, number>();
  for (const [date, day] of dayMap) {
    let count = (calendarOn ? day.events.length : 0) + day.blocks.length + (tasksByDue.get(date)?.length || 0);
    dayCounts.set(date, count);
  }
  const days: WidgetDayCount[] = [];
  for (let i = 0; i < 28; i += 1) {
    const date = addDaysKey(mondayKey, i);
    days.push({ date, count: dayCounts.get(date) || 0 });
  }

  const agenda: WidgetAgendaItem[] = [];
  for (let i = 0; i < AGENDA_DAYS; i += 1) {
    const date = addDaysKey(today, i);
    const day = dayMap.get(date);
    const items: WidgetAgendaItem[] = [];
    if (day) {
      if (calendarOn) {
        for (const event of day.events) {
          const subject = event.k ? app.catalog.find((s) => s.id === event.k) : null;
          items.push({
            date,
            start: event.s,
            end: event.e,
            title: event.t,
            subtitle: event.r || '',
            kind: event.k ? 'lesson' : 'event',
            color: subject ? subject.color || NEUTRAL_COLOR : NEUTRAL_COLOR,
          });
        }
      }
      for (const block of day.blocks) {
        const subject = subjectInfo(app.catalog, block.subjectId);
        const details: string[] = [];
        if (block.done) details.push('Done');
        if (block.label) details.push(block.label);
        if (block.taskId) {
          const linked = taskById.get(block.taskId);
          if (linked) details.push(linked.title);
        }
        if (block.subtopicLabel) details.push(block.subtopicLabel);
        items.push({
          date,
          start: block.start,
          end: block.end,
          title: `${subject.short_name || subject.name} revision`,
          subtitle: details.join(' · '),
          kind: 'revision',
          color: subject.color || NEUTRAL_COLOR,
        });
      }
    }
    for (const task of tasksByDue.get(date) || []) {
      const subject = task.subject_id ? subjectInfo(app.catalog, task.subject_id) : null;
      const details: string[] = [];
      if (task.weekLabel) details.push(task.weekLabel);
      if (subject) details.push(subject.short_name || subject.name);
      if (task.listName && task.listName !== 'Brain dump') details.push(task.listName);
      items.push({
        date,
        start: '',
        end: '',
        title: task.title,
        subtitle: details.join(' · ') || 'Task',
        kind: 'task',
        color: cleanColor(task.subject_id, app.catalog),
      });
    }
    items.sort((a, b) => (a.start || '').localeCompare(b.start || '') || a.title.localeCompare(b.title));
    agenda.push(...items);
  }

  return {
    updatedAt: now.getTime(),
    today,
    weekMonday: mondayKey,
    tasks,
    hasAnyTasks: allTasks.length > 0,
    timetable: {
      hasCalendar: Boolean(calendar),
      enabled: Boolean(calendar && calendar.enabled),
      days: timetableDays,
    },
    calendar: {
      days,
      agenda: agenda.slice(0, AGENDA_LIMIT),
    },
  };
}

/** Send the latest snapshot to the Android widget plugin. Safe to call on other platforms. */
export async function saveWidgetSnapshot(app: App): Promise<void> {
  const snapshot = buildWidgetSnapshot(app);
  await nativeInvoke('widget_save', { dataJson: JSON.stringify(snapshot) });
}

/** Read and clear the route from the last widget tap, if there was one. */
export async function takeWidgetLaunchRoute(): Promise<string> {
  const route = await nativeInvoke<string>('widget_launch_route');
  return String(route || '').trim();
}

/** Ask Android to pin a widget to the home screen. Returns the plugin answer or null off Android. */
export async function pinAndroidWidget(name: 'tasks' | 'calendar' | 'timetable'): Promise<{ requested?: boolean; message?: string } | null> {
  return nativeInvoke<{ requested?: boolean; message?: string }>('widget_pin', { name });
}
