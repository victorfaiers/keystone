// Task lists and homework week logic.
//
// Lists live in synced documents (one document per list) so two devices that add or
// rename different lists keep both changes. A task stores its list id plus optional
// homework fields. Repeating homework counts its booklet week and due date forward
// from the Monday it was set, so Week 1 becomes Week 2 next week with no edit.

import { deleteDoc, docsWithPrefix, putDoc } from './syncDocs';
import type { Task, TaskKind, TaskList, TaskListKind, Workspace } from './types';
import { addDaysKey, dateKey, daysBetweenKeys, todayKey } from './ui';

export const TASK_LIST_PREFIX = 'tasklist:';
export const BRAIN_DUMP_LIST = 'brain-dump';
export const HOMEWORK_LIST = 'homework';
export const STUDY_LIST = 'study-plan';
export const TASK_LIST_COLORS = ['#475569', '#b45309', '#2743e3', '#0f7a52', '#b42318', '#7c3aed'];
export const BUILT_IN_TASK_LISTS = [BRAIN_DUMP_LIST, HOMEWORK_LIST, STUDY_LIST];

export const DEFAULT_TASK_LISTS: TaskList[] = [
  { id: BRAIN_DUMP_LIST, name: 'Brain dump', kind: 'brain', color: '#475569', created_at: 0, updated_at: 0 },
  { id: HOMEWORK_LIST, name: 'Homework', kind: 'homework', color: '#b45309', created_at: 0, updated_at: 0 },
  { id: STUDY_LIST, name: 'Study plan', kind: 'study', color: '#2743e3', created_at: 0, updated_at: 0 },
];

export function isBuiltInTaskList(id: string | null | undefined): boolean {
  return Boolean(id && BUILT_IN_TASK_LISTS.includes(id));
}

/** All task lists: built-ins (with any saved rename or colour) then custom lists. */
export function loadTaskLists(): TaskList[] {
  const byId = new Map<string, TaskList>();
  for (const list of DEFAULT_TASK_LISTS) byId.set(list.id, { ...list });
  const custom: TaskList[] = [];
  let docs = docsWithPrefix(TASK_LIST_PREFIX);
  try {
    docs = docsWithPrefix(TASK_LIST_PREFIX);
  } catch {
    docs = [];
  }
  for (const doc of docs) {
    if (doc.deleted) continue;
    const raw = doc.data as Partial<TaskList> | null;
    if (!raw || typeof raw.id !== 'string' || typeof raw.name !== 'string') continue;
    const id = raw.id.trim();
    const name = raw.name.trim().slice(0, 40);
    if (!id || !name) continue;
    const kind: TaskListKind = raw.kind === 'brain' || raw.kind === 'homework' || raw.kind === 'study' ? raw.kind : 'custom';
    const list: TaskList = {
      id,
      name,
      kind: isBuiltInTaskList(id) ? (DEFAULT_TASK_LISTS.find((l) => l.id === id)?.kind || kind) : kind,
      color: typeof raw.color === 'string' && raw.color.trim() ? raw.color.trim() : '#475569',
      created_at: Number(raw.created_at) || 0,
      updated_at: Number(raw.updated_at) || 0,
    };
    if (byId.has(id)) byId.set(id, list);
    else custom.push(list);
  }
  custom.sort((a, b) => a.created_at - b.created_at || a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
  return [...DEFAULT_TASK_LISTS.map((d) => byId.get(d.id) || d), ...custom];
}

export function taskListInfo(lists: TaskList[], id: string | null | undefined): TaskList {
  if (id) {
    const found = lists.find((l) => l.id === id);
    if (found) return found;
  }
  return lists.find((l) => l.id === BRAIN_DUMP_LIST) || DEFAULT_TASK_LISTS[0];
}

export function saveTaskList(list: TaskList): boolean {
  return putDoc(`${TASK_LIST_PREFIX}${list.id}`, 'tasklist', list);
}

export function deleteTaskListDoc(id: string): boolean {
  return deleteDoc(`${TASK_LIST_PREFIX}${id}`);
}

export function listIconName(kind: TaskListKind): string {
  if (kind === 'brain') return 'brain';
  if (kind === 'homework') return 'graduation-cap';
  if (kind === 'study') return 'target';
  return 'list';
}

/** Monday of the week that contains a local date key, as a date key. */
export function mondayKey(key: string): string {
  const [y, m, d] = key.split('-').map(Number);
  const ms = Date.UTC(y || 1970, (m || 1) - 1, d || 1);
  const day = new Date(ms).getUTCDay();
  const offset = day === 0 ? -6 : 1 - day;
  return addDaysKey(key, offset);
}

export interface TaskView extends Task {
  listId: string;
  listName: string;
  listKind: TaskListKind;
  listColor: string;
  homework: boolean;
  weekNumber: number | null;
  /** "Week 2" for homework, or an empty string. */
  weekLabel: string;
  repeats: boolean;
  /** True for a repeating homework completed during the current week. */
  doneThisWeek: boolean;
}

/** The task as it should appear today: repeating weeks, due dates and done state roll forward. */
export function taskView(task: Task, lists: TaskList[], today = todayKey()): TaskView {
  const list = taskListInfo(lists, task.list_id);
  const lesson = task.kind === 'homework';
  const repeats = lesson && Boolean(task.repeat_weekly);
  const weekNo = lesson && typeof task.week === 'number' && task.week > 0 ? task.week : null;
  const anchor = lesson && task.week_start ? mondayKey(task.week_start) : null;
  const weeksPassed = repeats && anchor && weekNo !== null
    ? Math.max(0, Math.floor(daysBetweenKeys(anchor, mondayKey(today)) / 7))
    : 0;
  const weekNumber = weekNo !== null ? weekNo + weeksPassed : null;
  const due = repeats && task.due_date ? addDaysKey(task.due_date, weeksPassed * 7) : task.due_date;
  const currentMonday = mondayKey(today);
  const doneThisWeek = Boolean(
    repeats && task.done && task.completed_at && mondayKey(dateKey(task.completed_at)) === currentMonday,
  );
  const done = repeats ? doneThisWeek : Boolean(task.done);
  return {
    ...task,
    due_date: due,
    done,
    listId: list.id,
    listName: list.name,
    listKind: list.kind,
    listColor: list.color,
    homework: lesson,
    weekNumber,
    weekLabel: weekNumber !== null ? `Week ${weekNumber}` : '',
    repeats,
    doneThisWeek,
  };
}

/** Active (not deleted) tasks as today's views. */
export function taskViewsFor(ws: Workspace, today = todayKey()): TaskView[] {
  const lists = loadTaskLists();
  return ws.tasks.filter((t) => !t.deleted).map((t) => taskView(t, lists, today));
}

export function taskViewFor(ws: Workspace, id: string, today = todayKey()): TaskView | null {
  const task = ws.tasks.find((t) => t.id === id && !t.deleted);
  return task ? taskView(task, loadTaskLists(), today) : null;
}

/** Rebuild a full TaskInput from a stored task, used when moving tasks between lists. */
export function taskToInput(task: Task, overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: task.id,
    title: task.title,
    subject_id: task.subject_id,
    due_date: task.due_date,
    priority: task.priority,
    estimate_minutes: task.estimate_minutes,
    paper_id: task.paper_id || null,
    topic_id: task.topic_id || null,
    subtopic_id: task.subtopic_id || null,
    list_id: task.list_id || BRAIN_DUMP_LIST,
    kind: task.kind === 'homework' ? 'homework' : 'task',
    week: task.kind === 'homework' ? task.week ?? null : null,
    week_start: task.kind === 'homework' ? task.week_start ?? null : null,
    repeat_weekly: task.kind === 'homework' ? Boolean(task.repeat_weekly) : false,
    ...overrides,
  };
}

export function taskKindLabel(kind: TaskKind | undefined): string {
  return kind === 'homework' ? 'Homework' : 'Task';
}
