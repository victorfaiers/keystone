import type { App } from '../app';
import { subjectIds, subjectInfo, subjectStats, taskBuckets } from '../derive';
import { findTaskSubtopic, subjectRagCounts, subtopicSelectHtml } from '../taskLinks';
import type { Priority, Task } from '../types';
import { dueLabel, esc, fmtDateKeyLong, icon, plural, todayKey } from '../ui';
import { renderPomodoroPanel } from './pomodoro';
import { renderMusicPanel } from './music';

function taskRow(app: App, task: Task, today: string): string {
  const due = dueLabel(task.due_date, today);
  const subj = task.subject_id ? subjectInfo(app.catalog, task.subject_id) : null;
  const link = findTaskSubtopic(app, task);
  return `<div class="task-row study-task ${task.done ? 'is-done' : ''} priority-${task.priority}">
    <button type="button" class="task-check ${task.done ? 'is-checked' : ''}" data-action="toggle-task" data-id="${esc(task.id)}" aria-label="${task.done ? 'Mark as not done' : 'Complete task'}" aria-pressed="${task.done}">${task.done ? icon('check') : ''}</button>
    <div class="task-body">
      <button type="button" class="task-title" data-action="edit-task" data-id="${esc(task.id)}">${esc(task.title)}</button>
      <div class="task-meta">
        ${subj ? `<span class="meta-chip"><span class="meta-dot" style="background:${subj.color}"></span>${esc(subj.short_name)}</span>` : ''}
        ${link ? `<span class="meta-chip meta-subtopic" title="${esc(link.topicTitle)}">${icon('target')} ${esc(link.subtopicTitle.length > 44 ? `${link.subtopicTitle.slice(0, 43)}…` : link.subtopicTitle)}</span>` : ''}
        ${task.done
          ? `<span class="meta-chip done-chip">${icon('check-check')} Done</span>`
          : `<span class="meta-chip due-chip ${due.tone}">${icon('calendar-days')} ${esc(due.label)}</span>`}
        <span class="meta-chip">${icon('clock')} ${task.estimate_minutes}m</span>
        ${task.priority === 'high' ? `<span class="priority-pill priority-high">High</span>` : ''}
      </div>
    </div>
    <div class="task-actions">
      ${!task.done ? `<button type="button" class="btn btn-primary btn-sm task-start-btn" data-action="study-start-task" data-id="${esc(task.id)}">${icon('play')} Start</button>` : ''}
      <button type="button" class="icon-btn subtle" data-action="edit-task" data-id="${esc(task.id)}" aria-label="Edit task" title="Edit task">${icon('pencil')}</button>
      <button type="button" class="icon-btn subtle danger-hover" data-action="delete-task" data-id="${esc(task.id)}" aria-label="Delete task" title="Delete task">${icon('trash-2')}</button>
    </div>
  </div>`;
}

function group(app: App, title: string, tasks: Task[], today: string, tone = ''): string {
  if (tasks.length === 0) return '';
  return `<section class="study-task-group ${tone}">
    <div class="study-task-group-head"><h3>${esc(title)}</h3><span>${tasks.length}</span></div>
    <div class="task-list">${tasks.map((t) => taskRow(app, t, today)).join('')}</div>
  </section>`;
}

function tasksPicker(app: App): string {
  const { ws, catalog, ui } = app;
  const profile = ws.profile!;
  const today = todayKey();
  const all = taskBuckets(ws, today);
  const subjectFilter = ui.tasks.subject;
  const bySubject = (list: Task[]) => (subjectFilter === 'all' ? list : list.filter((t) => t.subject_id === subjectFilter));
  const overdue = bySubject(all.overdue);
  const dueToday = bySubject(all.today);
  const upcoming = bySubject(all.upcoming);
  const noDate = bySubject(all.noDate);
  const done = bySubject(all.done);
  const openAll = [...overdue, ...dueToday, ...upcoming, ...noDate];
  const filter = ui.tasks.filter;
  const subjects = subjectIds(profile).map((id) => subjectInfo(catalog, id));
  const tabs: { id: typeof filter; label: string; count: number }[] = [
    { id: 'today', label: 'Today', count: overdue.length + dueToday.length },
    { id: 'upcoming', label: 'Upcoming', count: upcoming.length },
    { id: 'open', label: 'Open', count: openAll.length },
    { id: 'done', label: 'Done', count: done.length },
  ];
  const quickSubject = app.ui.studyHub.quickSubject;
  const quickSubtopic = app.ui.studyHub.quickSubtopic;
  let body = '';
  if (filter === 'today') body = group(app, 'Overdue', overdue, today, 'tone-overdue') + group(app, 'Today', dueToday, today);
  else if (filter === 'upcoming') body = group(app, 'Upcoming', upcoming, today);
  else if (filter === 'open') body = group(app, 'Overdue', overdue, today, 'tone-overdue') + group(app, 'Today', dueToday, today) + group(app, 'Upcoming', upcoming, today) + group(app, 'No date', noDate, today);
  else body = group(app, 'Completed', done, today, 'tone-done');
  const empties: Record<typeof filter, { icon: string; title: string; text: string }> = {
    today: { icon: 'check-check', title: 'Today is clear', text: 'Add a task above or pick a subject to study.' },
    upcoming: { icon: 'calendar-days', title: 'Nothing coming up', text: 'Plan a revision task for later this week.' },
    open: { icon: 'list-checks', title: 'No open tasks', text: 'Add your next revision job above.' },
    done: { icon: 'inbox', title: 'Nothing finished yet', text: 'Tick a task and it appears here.' },
  };
  const empty = empties[filter];

  return `<form class="task-quick-form study-quick" data-form="quick-task-full" data-task-form>
    <div class="task-quick-icon">${icon('plus')}</div>
    <input class="tq-title" type="text" name="title" maxlength="180" placeholder="Add a revision task…" autocomplete="off" aria-label="Task title" data-input="study-quick-title" value="${esc(app.ui.studyHub.quickTitle)}" required />
    <select class="select select-compact tq-subject" name="subject_id" data-change="task-form-subject" aria-label="Subject">
      <option value="">General</option>
      ${subjects.map((s) => `<option value="${esc(s.id)}" ${s.id === quickSubject ? 'selected' : ''}>${esc(s.short_name)}</option>`).join('')}
    </select>
    <select class="select select-compact tq-subtopic" name="subtopic_id" data-change="task-form-subtopic" aria-label="Subtopic to revise">
      ${subtopicSelectHtml(app, quickSubject, quickSubtopic)}
    </select>
    <button type="submit" class="btn btn-primary">${icon('plus')} Add</button>
  </form>
  <div class="study-task-toolbar">
    <div class="seg-tabs" role="tablist" aria-label="Task filters">
      ${tabs.map((t) => `<button type="button" class="seg-tab ${filter === t.id ? 'is-active' : ''}" data-action="task-filter" data-filter="${t.id}" role="tab" aria-selected="${filter === t.id}">${t.label}<span class="seg-count">${t.count}</span></button>`).join('')}
    </div>
    <select class="select select-compact" data-change="task-subject-filter" aria-label="Filter tasks by subject">
      <option value="all" ${subjectFilter === 'all' ? 'selected' : ''}>All subjects</option>
      ${subjects.map((s) => `<option value="${esc(s.id)}" ${subjectFilter === s.id ? 'selected' : ''}>${esc(s.short_name)}</option>`).join('')}
    </select>
  </div>
  <div class="study-task-list">
    ${body || `<div class="empty-state compact">${icon(empty.icon)}<h3>${esc(empty.title)}</h3><p>${esc(empty.text)}</p></div>`}
  </div>
  <p class="study-tasks-foot">${plural(all.openCount, 'open task')} · ${all.done.length} done${filter === 'today' ? ` · ${fmtDateKeyLong(today)}` : ''}</p>`;
}

function subjectsPicker(app: App): string {
  const profile = app.ws.profile!;
  const now = Date.now();
  const ids = subjectIds(profile);
  const todos = taskBuckets(app.ws, todayKey());
  const openTasks = todos.open;
  return `<div class="study-subjects">
    <p class="study-pick-hint">Pick a subject. The focus timer starts and opens its workspace.</p>
    <div class="study-subject-list">
      ${ids.map((id) => {
        const s = subjectInfo(app.catalog, id);
        const st = subjectStats(app.ws, id, now);
        const rag = subjectRagCounts(app, id);
        const linked = openTasks.filter((t) => t.subject_id === id).length;
        return `<div class="study-subject-row" style="--subj:${s.color};--subj-tint:${s.color}1f">
          <span class="study-subject-icon">${icon(s.icon)}</span>
          <div class="study-subject-copy">
            <strong>${esc(s.name)}</strong>
            <small>${st.due > 0 ? `${st.due} cards due` : 'No cards due'}${rag.total ? ` · ${rag.red} red · ${rag.amber} amber` : ''}${linked ? ` · ${linked} open task${linked === 1 ? '' : 's'}` : ''}</small>
          </div>
          <button type="button" class="btn btn-primary btn-sm" data-action="study-start-subject" data-id="${esc(id)}">${icon('play')} Study</button>
          <button type="button" class="icon-btn subtle" data-action="open-subject-page" data-id="${esc(id)}" aria-label="Open ${esc(s.name)}" title="Open subject page">${icon('arrow-right')}</button>
        </div>`;
      }).join('')}
    </div>
  </div>`;
}

/** Study hub: Pomodoro timer plus the task and subject pickers. */
export function renderStudyHub(app: App): string {
  const picker = app.ui.studyHub.picker;
  const openTasks = taskBuckets(app.ws, todayKey()).openCount;
  return `<div class="view study-hub">
    <header class="view-head study-head">
      <div>
        <p class="eyebrow">Study</p>
        <h1 class="view-title">Study timer</h1>
        <p class="view-sub">Focus timer and tasks.</p>
      </div>
      <div class="head-actions">
        <button type="button" class="btn btn-secondary" data-action="open-task-modal">${icon('plus')} New task</button>
      </div>
    </header>
    <div class="study-layout">
      ${renderPomodoroPanel(app)}
      <section class="study-plan panel" aria-label="Study plan">
        <div class="study-pick-tabs seg-tabs" role="tablist" aria-label="Study by">
          <button type="button" class="seg-tab ${picker === 'tasks' ? 'is-active' : ''}" role="tab" aria-selected="${picker === 'tasks'}" data-action="study-pick-tab" data-tab="tasks">${icon('list-todo')} Tasks<span class="seg-count">${openTasks}</span></button>
          <button type="button" class="seg-tab ${picker === 'subjects' ? 'is-active' : ''}" role="tab" aria-selected="${picker === 'subjects'}" data-action="study-pick-tab" data-tab="subjects">${icon('library')} Subjects</button>
        </div>
        ${picker === 'subjects' ? subjectsPicker(app) : tasksPicker(app)}
      </section>
    </div>
    <div class="study-music">${renderMusicPanel()}</div>
  </div>`;
}
