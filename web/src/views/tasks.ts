import type { App } from '../app';
import { subjectIds, subjectInfo, taskBuckets } from '../derive';
import { findTaskSubtopic } from '../taskLinks';
import {
  BRAIN_DUMP_LIST, HOMEWORK_LIST, listIconName, loadTaskLists, taskListInfo, type TaskView,
} from '../taskSystem';
import type { TaskListKind } from '../types';
import { dueLabel, esc, fmtDateKeyLong, icon, plural, todayKey } from '../ui';

function listHelp(kind: TaskListKind | 'all'): { title: string; text: string } {
  return {
    all: { title: 'All tasks', text: 'Everything across your lists, sorted by when it is due.' },
    brain: { title: 'Brain dump', text: 'Get it out of your head. Type one task per line and sort it later.' },
    homework: { title: 'Homework', text: 'Booklet weeks and repeating homework. Week numbers go up on Monday.' },
    study: { title: 'Study plan', text: 'Revision jobs linked to subjects, subtopics and calendar blocks.' },
    custom: { title: 'List', text: 'Your own list. Rename it or change its colour any time.' },
  }[kind];
}

function weekHint(task: TaskView): string {
  if (!task.weekLabel) return '';
  if (task.repeats && task.weekNumber !== null) {
    return `Repeats every week. Next week it shows Week ${task.weekNumber + 1}.`;
  }
  return task.homework ? 'Homework booklet week' : '';
}

/** One task row, shared by Tasks and the Study timer page. */
export function renderTaskRow(app: App, task: TaskView, today: string, opts: { showList?: boolean } = {}): string {
  const due = dueLabel(task.due_date, today);
  const subj = task.subject_id ? subjectInfo(app.catalog, task.subject_id) : null;
  const link = findTaskSubtopic(app, task);
  const hint = weekHint(task);
  return `<div class="task-row tk-row ${task.done ? 'is-done' : ''} priority-${task.priority} ${task.homework ? 'is-homework' : ''}">
    <button type="button" class="task-check ${task.done ? 'is-checked' : ''}" data-action="toggle-task" data-id="${esc(task.id)}" aria-label="${task.done ? 'Mark as not done' : 'Complete task'}" aria-pressed="${task.done}">${task.done ? icon('check') : ''}</button>
    <div class="task-body">
      <div class="task-title-line">
        <button type="button" class="task-title" data-action="edit-task" data-id="${esc(task.id)}">${esc(task.title)}</button>
        ${task.weekLabel ? `<span class="task-week-chip" title="${esc(hint || 'Homework booklet week')}">${icon(task.repeats ? 'repeat' : 'book-marked')} ${esc(task.weekLabel)}</span>` : ''}
      </div>
      <div class="task-meta">
        ${subj
          ? `<button type="button" class="meta-chip meta-subject" data-action="open-subject-page" data-id="${esc(subj.id)}" title="Open ${esc(subj.name)}"><span class="meta-dot" style="background:${subj.color}"></span>${esc(subj.short_name || subj.name)}</button>`
          : `<span class="meta-chip">General</span>`}
        ${opts.showList ? `<span class="meta-chip meta-list" style="--list:${esc(task.listColor)}">${icon(listIconName(task.listKind))} ${esc(task.listName)}</span>` : ''}
        ${link ? `<span class="meta-chip meta-subtopic" title="${esc(link.topicTitle)}">${icon('target')} ${esc(link.subtopicTitle.length > 44 ? `${link.subtopicTitle.slice(0, 43)}…` : link.subtopicTitle)}</span>` : ''}
        ${task.done
          ? `<span class="meta-chip done-chip">${icon('check-check')} ${task.doneThisWeek ? 'Done this week' : 'Done'}</span>`
          : `<span class="meta-chip due-chip ${due.tone}">${icon('calendar-days')} ${esc(due.label)}</span>`}
        ${task.repeats && !task.done ? `<span class="meta-chip meta-repeat" title="Repeats every week">${icon('repeat')} Weekly</span>` : ''}
        <span class="meta-chip">${icon('clock')} ${task.estimate_minutes}m</span>
        ${task.priority === 'high' ? '<span class="priority-pill priority-high">High</span>' : ''}
      </div>
    </div>
    <div class="task-actions">
      ${!task.done ? `<button type="button" class="btn btn-primary btn-sm task-start-btn" data-action="study-start-task" data-id="${esc(task.id)}">${icon('play')} Start</button>` : ''}
      <button type="button" class="icon-btn subtle" data-action="edit-task" data-id="${esc(task.id)}" aria-label="Edit task" title="Edit task">${icon('pencil')}</button>
      <button type="button" class="icon-btn subtle danger-hover" data-action="delete-task" data-id="${esc(task.id)}" aria-label="Delete task" title="Delete task">${icon('trash-2')}</button>
    </div>
  </div>`;
}

function group(app: App, title: string, tasks: TaskView[], today: string, showList: boolean, tone = ''): string {
  if (tasks.length === 0) return '';
  return `<section class="study-task-group ${tone}">
    <div class="study-task-group-head"><h3>${esc(title)}</h3><span>${tasks.length}</span></div>
    <div class="task-list">${tasks.map((t) => renderTaskRow(app, t, today, { showList })).join('')}</div>
  </section>`;
}

/** Tasks section: lists, brain dump, homework weeks and study planning in one place. */
export function renderTasks(app: App): string {
  const { ws, catalog, ui } = app;
  const profile = ws.profile!;
  const today = todayKey();
  const all = taskBuckets(ws, today);
  const lists = loadTaskLists();
  if (ui.tasks.list !== 'all' && !lists.some((l) => l.id === ui.tasks.list)) ui.tasks.list = 'all';
  const activeList = ui.tasks.list === 'all' ? null : taskListInfo(lists, ui.tasks.list);
  const listHelpText = listHelp(activeList ? activeList.kind : 'all');

  const allViews: TaskView[] = [...all.overdue, ...all.today, ...all.upcoming, ...all.noDate, ...all.done];
  const openViews = allViews.filter((t) => !t.done);
  const listOpenCount = (id: string) => openViews.filter((t) => t.listId === id).length;

  const inList = (arr: TaskView[]) => (activeList ? arr.filter((t) => t.listId === activeList.id) : arr);
  const bySubject = (arr: TaskView[]) => (ui.tasks.subject === 'all' ? arr : arr.filter((t) => t.subject_id === ui.tasks.subject));
  const overdue = bySubject(inList(all.overdue));
  const dueToday = bySubject(inList(all.today));
  const upcoming = bySubject(inList(all.upcoming));
  const noDate = bySubject(inList(all.noDate));
  const done = bySubject(inList(all.done));
  const openAll = [...overdue, ...dueToday, ...upcoming, ...noDate];
  const filter = ui.tasks.filter;
  const subjects = subjectIds(profile).map((id) => subjectInfo(catalog, id));
  const listSubjects = subjects;
  const tabs: { id: typeof filter; label: string; count: number }[] = [
    { id: 'today', label: 'Today', count: overdue.length + dueToday.length },
    { id: 'upcoming', label: 'Upcoming', count: upcoming.length },
    { id: 'open', label: 'Open', count: openAll.length },
    { id: 'done', label: 'Done', count: done.length },
  ];
  const showList = ui.tasks.list === 'all';

  let body = '';
  if (filter === 'today') body = group(app, 'Overdue', overdue, today, showList, 'tone-overdue') + group(app, 'Today', dueToday, today, showList);
  else if (filter === 'upcoming') body = group(app, 'Upcoming', upcoming, today, showList);
  else if (filter === 'open') {
    body = group(app, 'Overdue', overdue, today, showList, 'tone-overdue')
      + group(app, 'Today', dueToday, today, showList)
      + group(app, 'Upcoming', upcoming, today, showList)
      + group(app, 'No date', noDate, today, showList);
  } else body = group(app, 'Completed', done, today, showList, 'tone-done');

  const empties: Record<typeof filter, { icon: string; title: string; text: string }> = {
    today: { icon: 'check-check', title: 'Today is clear', text: activeList?.kind === 'brain' ? 'Dump a task above and it will wait in your list.' : 'Add a task, or switch the filter to Open to see everything.' },
    upcoming: { icon: 'calendar-days', title: 'Nothing coming up', text: 'Add a due date to plan a task for later this week.' },
    open: { icon: 'list-checks', title: activeList?.kind === 'brain' ? 'Your brain dump is empty' : activeList ? `No open tasks in ${activeList.name}` : 'No open tasks', text: activeList?.kind === 'homework' ? 'Add homework above, then open it to set the booklet week or repeat weekly.' : activeList?.kind === 'brain' ? 'Type everything on your mind in the box above. One task per line.' : 'Add your next job above, or use the brain dump to catch everything quickly.' },
    done: { icon: 'inbox', title: 'Nothing finished yet', text: 'Tick a task and it appears here. Repeating homework returns next week with the next week number.' },
  };
  const empty = empties[filter];

  // ----- capture area -----
  const homeworkOpen = openViews.filter((t) => t.homework).length;
  const capture = activeList?.kind === 'brain'
    ? `<form class="task-capture brain-dump-form" data-form="brain-dump" data-task-form>
        <div class="task-capture-head">
          <span class="task-capture-icon">${icon('brain')}</span>
          <div><strong>Brain dump</strong><small>One task per line. No dates or sorting needed.</small></div>
        </div>
        <textarea class="textarea" name="lines" rows="2" maxlength="4000" placeholder="e.g. Finish maths questions 8–14&#10;Pack PE kit&#10;Ask Mr Patel about the history essay" aria-label="Brain dump tasks, one per line" required></textarea>
        <div class="task-capture-row">
          <select class="select select-compact" name="subject_id" aria-label="Subject for these tasks">
            <option value="">General</option>
            ${listSubjects.map((s) => `<option value="${esc(s.id)}">${esc(s.short_name || s.name)}</option>`).join('')}
          </select>
          <span class="task-capture-hint">${icon('info')} Each line becomes a task.</span>
          <button type="submit" class="btn btn-primary">${icon('plus')} Add all</button>
        </div>
      </form>`
    : `<form class="task-capture task-quick" data-form="task-quick" data-task-form>
        <span class="task-capture-icon">${icon('plus')}</span>
        <input class="tq-title" type="text" name="title" maxlength="180" placeholder="${activeList ? `Add to ${esc(activeList.name)}…` : 'Add a task…'}" autocomplete="off" aria-label="Task title" required />
        <select class="select select-compact tq-subject" name="subject_id" aria-label="Subject">
          <option value="">General</option>
          ${listSubjects.map((s) => `<option value="${esc(s.id)}">${esc(s.short_name || s.name)}</option>`).join('')}
        </select>
        ${activeList
          ? `<input type="hidden" name="list_id" value="${esc(activeList.id)}" />`
          : `<select class="select select-compact tq-list" name="list_id" aria-label="List">
              ${lists.map((l) => `<option value="${esc(l.id)}">${esc(l.name)}</option>`).join('')}
            </select>`}
        <button type="submit" class="btn btn-primary">${icon('plus')} Add</button>
        <button type="button" class="btn btn-secondary" data-action="open-task-modal">${icon('sliders-horizontal')} Details</button>
      </form>`;

  // ----- list rail -----
  const railRows = lists.map((l) => {
    const active = activeList?.id === l.id;
    const count = listOpenCount(l.id);
    return `<div class="task-list-row ${active ? 'is-active' : ''}">
      <button type="button" class="task-list-item" data-action="task-list-select" data-id="${esc(l.id)}" aria-pressed="${active}">
        <span class="task-list-icon" style="--list:${esc(l.color)}">${icon(listIconName(l.kind))}</span>
        <span class="task-list-copy"><strong>${esc(l.name)}</strong><small>${count === 0 ? 'Empty' : plural(count, 'open task')}</small></span>
      </button>
      <button type="button" class="icon-btn subtle task-list-edit" data-action="edit-task-list" data-id="${esc(l.id)}" aria-label="Edit ${esc(l.name)} list" title="Edit list">${icon('pencil')}</button>
    </div>`;
  }).join('');

  const rail = `<aside class="task-rail panel" aria-label="Task lists">
    <button type="button" class="task-list-item task-list-all ${ui.tasks.list === 'all' ? 'is-active' : ''}" data-action="task-list-select" data-id="all" aria-pressed="${ui.tasks.list === 'all'}">
      <span class="task-list-icon" style="--list:#2743e3">${icon('layers')}</span>
      <span class="task-list-copy"><strong>All tasks</strong><small>${openViews.length === 0 ? 'Empty' : plural(openViews.length, 'open task')}</small></span>
    </button>
    <p class="task-rail-label">Lists</p>
    ${railRows}
    <button type="button" class="task-list-add" data-action="new-task-list">${icon('plus')} New list</button>
  </aside>`;

  return `<div class="view tasks-view">
    <header class="view-head tasks-head">
      <div>
        <p class="eyebrow">Tasks</p>
        <h1 class="view-title">Tasks &amp; homework</h1>
        <p class="view-sub">${plural(all.todayCount, 'task')} due today or overdue · ${plural(homeworkOpen, 'homework')} · ${plural(all.done.length, 'completed')}</p>
      </div>
      <div class="head-actions">
        <button type="button" class="btn btn-secondary" data-action="new-task-list">${icon('plus')} New list</button>
        <button type="button" class="btn btn-primary" data-action="open-task-modal" data-list="${esc(activeList?.id || BRAIN_DUMP_LIST)}">${icon('plus')} New task</button>
      </div>
    </header>

    <div class="tasks-layout">
      ${rail}
      <section class="task-main panel" aria-label="${esc(listHelpText.title)}">
        <div class="task-main-head">
          <div class="task-main-title">
            <h2>${esc(activeList ? activeList.name : listHelpText.title)}</h2>
            <p>${esc(listHelpText.text)}</p>
          </div>
          ${activeList ? `<button type="button" class="btn btn-ghost btn-sm" data-action="edit-task-list" data-id="${esc(activeList.id)}">${icon('pencil')} Edit list</button>` : ''}
        </div>

        ${capture}

        <div class="study-task-toolbar">
          <div class="seg-tabs" role="tablist" aria-label="Task filters">
            ${tabs.map((t) => `<button type="button" class="seg-tab ${filter === t.id ? 'is-active' : ''}" data-action="task-filter" data-filter="${t.id}" role="tab" aria-selected="${filter === t.id}">${t.label}<span class="seg-count">${t.count}</span></button>`).join('')}
          </div>
          <select class="select select-compact" data-change="task-subject-filter" aria-label="Filter tasks by subject">
            <option value="all" ${ui.tasks.subject === 'all' ? 'selected' : ''}>All subjects</option>
            ${subjects.map((s) => `<option value="${esc(s.id)}" ${ui.tasks.subject === s.id ? 'selected' : ''}>${esc(s.short_name || s.name)}</option>`).join('')}
          </select>
        </div>

        <div class="study-task-list task-list">
          ${body || `<div class="empty-state compact">${icon(empty.icon)}<h3>${esc(empty.title)}</h3><p>${esc(empty.text)}</p>${activeList?.kind === 'homework' && filter !== 'done' ? `<button type="button" class="btn btn-primary btn-sm" data-action="open-task-modal" data-list="${HOMEWORK_LIST}">${icon('plus')} Add homework</button>` : ''}</div>`}
        </div>
        <p class="study-tasks-foot">${plural(all.openCount, 'open task')} across all lists · ${all.done.length} done${ui.tasks.list !== 'all' ? ` · ${esc(activeList?.name || '')}` : ''}${filter === 'today' ? ` · ${fmtDateKeyLong(today)}` : ''}</p>
      </section>
    </div>
  </div>`;
}
