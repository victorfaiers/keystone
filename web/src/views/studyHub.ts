import type { App } from '../app';
import { subjectIds, subjectInfo, subjectStats, taskBuckets } from '../derive';
import { subjectRagCounts } from '../taskLinks';
import { esc, icon, plural, todayKey } from '../ui';
import { renderPomodoroPanel } from './pomodoro';
import { renderMusicPanel } from './music';
import { renderTaskRow } from './tasks';

function nextTasksPicker(app: App): string {
  const today = todayKey();
  const all = taskBuckets(app.ws, today);
  const next = [...all.overdue, ...all.today, ...all.upcoming, ...all.noDate].slice(0, 4);
  if (next.length === 0) {
    return `<div class="empty-state compact">${icon('list-checks')}<h3>No open tasks</h3><p>Add homework or a revision job in Tasks. Press Start on a task to focus on it.</p><button type="button" class="btn btn-primary btn-sm" data-action="go" data-route="tasks">${icon('list-checks')} Open Tasks</button></div>`;
  }
  return `<p class="study-pick-hint">Pick a task and press Start. The timer runs while you work.</p>
    <div class="task-list study-next-list">${next.map((t) => renderTaskRow(app, t, today, { showList: true })).join('')}</div>
    <p class="study-next-foot">${plural(all.openCount, 'open task')} in total · <button type="button" class="link-btn small" data-action="go" data-route="tasks">All tasks ${icon('arrow-right')}</button></p>`;
}

function subjectsPicker(app: App): string {
  const profile = app.ws.profile!;
  const now = Date.now();
  const ids = subjectIds(profile);
  const openTasks = taskBuckets(app.ws, todayKey()).open;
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

/** Study hub: Pomodoro timer plus a short next-task list and the subject picker. */
export function renderStudyHub(app: App): string {
  const picker = app.ui.studyHub.picker;
  const openTasks = taskBuckets(app.ws, todayKey()).openCount;
  return `<div class="view study-hub">
    <header class="view-head study-head">
      <div>
        <p class="eyebrow">Timer</p>
        <h1 class="view-title">Timer</h1>
        <p class="view-sub">Focus timer, study soundtrack and a quick start for your next task or subject.</p>
      </div>
      <div class="head-actions">
        <button type="button" class="btn btn-secondary" data-action="go" data-route="tasks">${icon('list-checks')} Open Tasks</button>
        <button type="button" class="btn btn-primary" data-action="open-task-modal">${icon('plus')} New task</button>
      </div>
    </header>
    <div class="study-layout">
      ${renderPomodoroPanel(app)}
      <section class="study-plan panel" aria-label="What to study">
        <div class="study-pick-tabs seg-tabs" role="tablist" aria-label="Study by">
          <button type="button" class="seg-tab ${picker === 'tasks' ? 'is-active' : ''}" role="tab" aria-selected="${picker === 'tasks'}" data-action="study-pick-tab" data-tab="tasks">${icon('list-todo')} Up next<span class="seg-count">${openTasks}</span></button>
          <button type="button" class="seg-tab ${picker === 'subjects' ? 'is-active' : ''}" role="tab" aria-selected="${picker === 'subjects'}" data-action="study-pick-tab" data-tab="subjects">${icon('library')} Subjects</button>
        </div>
        ${picker === 'subjects' ? subjectsPicker(app) : nextTasksPicker(app)}
      </section>
    </div>
    <div class="study-music">${renderMusicPanel()}</div>
  </div>`;
}
