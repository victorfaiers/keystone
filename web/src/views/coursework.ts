// Coursework tracker view for Art & Design subjects.

import type { App } from '../app';
import {
  COURSEWORK_AOS, COURSEWORK_COMPONENTS, courseworkAoLabel, courseworkComponentLabel, courseworkProgress,
  isCourseworkSubject, loadCoursework, type CourseworkAo, type CourseworkComponent, type CourseworkItem,
} from '../coursework';
import { subjectInfo } from '../derive';
import { esc, icon, plural } from '../ui';

function aoChip(ao: CourseworkAo): string {
  const title = COURSEWORK_AOS.find((a) => a.id === ao)?.hint || '';
  return `<span class="cw-ao cw-ao-${ao.toLowerCase()}" title="${esc(title)}">${esc(ao === 'All' ? 'All AOs' : `${ao} · ${courseworkAoLabel(ao).split('·')[1]?.trim() || ''}`)}</span>`;
}

function dueLabel(due: string): string {
  if (!due) return '';
  const date = new Date(`${due}T12:00:00`);
  if (Number.isNaN(date.getTime())) return due;
  const label = date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  return `<span class="cw-due">${icon('calendar-days')} ${esc(label)}</span>`;
}

function itemRow(app: App, subjectId: string, item: CourseworkItem): string {
  return `<li class="cw-row ${item.done ? 'is-done' : ''}">
    <button type="button" class="cw-check" role="checkbox" aria-checked="${item.done}" aria-label="${item.done ? 'Mark as not done' : 'Mark as done'}: ${esc(item.title)}" data-action="coursework-toggle" data-subject="${esc(subjectId)}" data-id="${esc(item.id)}">
      ${item.done ? icon('check') : ''}
    </button>
    <div class="cw-row-main">
      <span class="cw-row-title">${esc(item.title)}</span>
      <span class="cw-row-meta">${aoChip(item.ao)}${dueLabel(item.due)}</span>
    </div>
    <button type="button" class="icon-btn subtle danger-hover cw-delete" data-action="coursework-delete" data-subject="${esc(subjectId)}" data-id="${esc(item.id)}" aria-label="Delete task: ${esc(item.title)}" title="Delete task">${icon('trash-2')}</button>
  </li>`;
}

/** Full coursework message and tracker, used on the subject page for coursework subjects. */
export function renderCourseworkTracker(app: App, subjectId: string): string {
  const subject = subjectInfo(app.catalog, subjectId);
  const state = loadCoursework(subjectId);
  const progress = courseworkProgress(state);
  const boardLine = subjectId === 'art-graphic-communication'
    ? 'Graphics GCSE is a coursework subject: Component 1: Portfolio and Component 2: ESA are practical coursework.'
    : `${subject.name} is a coursework subject: Component 1: Portfolio and Component 2: ESA are practical coursework.`;
  const components = COURSEWORK_COMPONENTS.filter((c) => state.items.some((item) => item.component === c.id));
  const aoSummary = (['AO1', 'AO2', 'AO3', 'AO4'] as const).map((ao) => {
    const row = progress.byAo[ao];
    return `<span class="cw-ao-stat ${row.total > 0 && row.done === row.total ? 'is-complete' : ''}" title="${esc(COURSEWORK_AOS.find((a) => a.id === ao)?.hint || '')}"><b>${ao}</b> ${row.done}/${row.total}</span>`;
  }).join('');
  return `<div class="cw">
    <section class="cw-hero panel">
      <div class="cw-hero-copy">
        <p class="eyebrow">${icon('palette')} Coursework subject</p>
        <h2>No written exam here — your marks come from coursework</h2>
        <p>${esc(boardLine)} There are no RAG rows, knowledge organisers or exam-practice questions for this subject. Use the tracker below to plan, tick off and stay on top of every piece of work.</p>
      </div>
      <div class="cw-progress" role="group" aria-label="Coursework progress">
        <div class="cw-progress-head"><strong>${progress.done} of ${progress.total}</strong><span>${progress.pct}%</span></div>
        <div class="cw-progress-track" role="progressbar" aria-valuemin="0" aria-valuemax="${progress.total}" aria-valuenow="${progress.done}" aria-label="Coursework tasks done"><span style="width:${progress.pct}%"></span></div>
        <div class="cw-ao-stats">${aoSummary}</div>
      </div>
    </section>

    <div class="cw-layout">
      <div class="cw-checklist">
        ${components.length === 0
          ? `<div class="empty-state compact">${icon('list-checks')}<h3>No tasks yet</h3><p>Add your first coursework task using the form.</p></div>`
          : components.map((comp) => {
            const items = state.items.filter((item) => item.component === comp.id);
            const doneCount = items.filter((item) => item.done).length;
            return `<section class="cw-component panel">
              <header class="cw-component-head">
                <div><h3>${esc(comp.label)}</h3><small>${plural(items.length, 'task')} · ${doneCount} done</small></div>
                <span class="cw-component-pct">${items.length ? Math.round((doneCount / items.length) * 100) : 0}%</span>
              </header>
              <ul class="cw-list">${items.map((item) => itemRow(app, subjectId, item)).join('')}</ul>
            </section>`;
          }).join('')}
      </div>

      <aside class="cw-side">
        <section class="panel cw-add-panel">
          <div class="panel-head"><h2 class="panel-title">Add a coursework task</h2></div>
          <form class="modal-form" data-form="coursework-add">
            <input type="hidden" name="subject_id" value="${esc(subjectId)}" />
            <div class="field">
              <label class="field-label" for="cw-title">Task</label>
              <input class="input" id="cw-title" name="title" type="text" maxlength="180" placeholder="e.g. Photograph final outcome for portfolio" required />
            </div>
            <div class="form-grid-2">
              <div class="field">
                <label class="field-label" for="cw-component">Component</label>
                <select class="select" id="cw-component" name="component">
                  ${COURSEWORK_COMPONENTS.map((c) => `<option value="${c.id}">${esc(c.short)}</option>`).join('')}
                </select>
              </div>
              <div class="field">
                <label class="field-label" for="cw-ao">Assessment objective</label>
                <select class="select" id="cw-ao" name="ao">
                  ${COURSEWORK_AOS.map((a) => `<option value="${a.id}">${esc(a.label)}</option>`).join('')}
                </select>
              </div>
            </div>
            <div class="field">
              <label class="field-label" for="cw-due">Deadline <span class="field-hint">optional</span></label>
              <input class="input" id="cw-due" name="due" type="date" />
            </div>
            <button type="submit" class="btn btn-primary btn-block">${icon('plus')} Add to tracker</button>
          </form>
        </section>
        <section class="panel cw-ao-panel">
          <div class="panel-head"><h2 class="panel-title">How the marks work</h2></div>
          <ul class="cw-ao-list">
            ${COURSEWORK_AOS.filter((a) => a.id !== 'All').map((a) => `<li><strong>${esc(a.label)}</strong><span>${esc(a.hint)}</span></li>`).join('')}
          </ul>
          <p class="cw-ao-note">${icon('info')} <span>Marks are awarded across all four objectives in both components. Check your exam board's set tasks and deadline dates with your teacher.</span></p>
        </section>
      </aside>
    </div>
  </div>`;
}

/** The Coursework tab on a coursework subject's page. */
export function renderCourseworkTab(app: App, subjectId: string): string {
  if (!isCourseworkSubject(subjectId)) {
    return `<div class="empty-state compact">${icon('book-open')}<h3>Not a coursework subject</h3><p>Use the other tabs for this subject.</p></div>`;
  }
  return renderCourseworkTracker(app, subjectId);
}
