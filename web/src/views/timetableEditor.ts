// Timetable Editor popup: a Scratch-like palette of blocks, a drag-selectable week
// grid, 20-minute study blocks with a subject picker, wake-up/home times and
// clear marks for school, clubs, study time and meals.
import type { App } from '../app';
import { subjectIds, subjectInfo } from '../derive';
import { esc, icon } from '../ui';
import { defaultRevisionSubjects, loadWeeklyPlan, minutesOf, type WeeklyBlock, type WeeklyCategory, type WeeklyPlan } from '../revision';
import { modalHeader } from './sync';
import {
  TE_CAT_LABEL, TE_GRID_END, TE_PALETTE, TE_SCALE, TE_STUDY_MINUTES, teCatOf, teGridStart, teIsTwentyMinute, teMinutesLabel,
} from '../timetableEditor';
import '../styles/timetable-editor.css';

const DAY_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const DAY_LONG = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

const CAT_COLOR: Record<WeeklyCategory, string> = {
  school: '#2563eb', club: '#7c3aed', study: '#0f766e', homework: '#b45309', eating: '#c2410c', out: '#475569', other: '#6d28d9',
};

function clockLabel(m: number): string {
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

function blockColor(app: App, b: WeeklyBlock): string {
  const cat = teCatOf(b);
  const subject = (cat === 'study' || cat === 'homework') && b.subjectId ? app.catalog.find((s) => s.id === b.subjectId) : undefined;
  return subject ? subject.color : CAT_COLOR[cat];
}

function blockText(app: App, b: WeeklyBlock): { label: string; sub: string } {
  const cat = teCatOf(b);
  const subject = (cat === 'study' || cat === 'homework') && b.subjectId ? app.catalog.find((s) => s.id === b.subjectId) : undefined;
  const subjectName = subject ? subject.short_name || subject.name : '';
  if (cat === 'study') {
    const label = subjectName || b.title || 'Study';
    const sub = subjectName && b.title && b.title !== 'Study' ? b.title : `${b.start}–${b.end}`;
    return { label, sub };
  }
  if (cat === 'homework') {
    return { label: subjectName ? `Homework · ${subjectName}` : 'Homework', sub: `${b.start}–${b.end}` };
  }
  if (cat === 'school' || cat === 'club') return { label: b.title || TE_CAT_LABEL[cat], sub: `${b.start}–${b.end}` };
  return { label: b.title || TE_CAT_LABEL[cat], sub: `${b.start}–${b.end}` };
}

function editorBlockHtml(app: App, b: WeeklyBlock, gridStart: number): string {
  const start = minutesOf(b.start);
  const end = minutesOf(b.end);
  const from = Math.max(start, gridStart);
  const to = Math.min(end, TE_GRID_END);
  if (to <= from) return '';
  const top = (from - gridStart) * TE_SCALE + 1;
  const height = Math.max(14, (to - from) * TE_SCALE - 2);
  const cat = teCatOf(b);
  const color = blockColor(app, b);
  const { label, sub } = blockText(app, b);
  const fixed = teIsTwentyMinute(cat);
  const resize = fixed ? '' : '<span class="te-resize" data-te-resize aria-hidden="true"></span>';
  return `<button type="button" class="te-block is-${cat} ${height < 30 ? 'is-tiny' : ''}" style="top:${top.toFixed(1)}px;height:${height.toFixed(1)}px;--te-c:${color};--te-ct:color-mix(in srgb, ${color} 20%, var(--card))" data-action="te-block-edit" data-id="${esc(b.id)}" title="${esc(label)} · ${esc(b.start)}–${esc(b.end)} · drag to move${fixed ? '' : ', drag the bottom edge to resize'}, click to edit">
    <strong>${esc(label)}</strong><small>${esc(sub)}</small>${resize}
  </button>`;
}

function selectionLabel(app: App, sel: NonNullable<App['ui']['teSelection']>): string {
  void app;
  const d1 = Math.min(sel.day1, sel.day2);
  const d2 = Math.max(sel.day1, sel.day2);
  const days = d1 === d2 ? DAY_LONG[d1] : `${DAY_SHORT[d1]}–${DAY_SHORT[d2]}`;
  return `${days} · ${teMinutesLabel({ ...sel, startMin: Math.min(sel.startMin, sel.endMin), endMin: Math.max(sel.startMin, sel.endMin) })}`;
}

function editFormHtml(app: App, d: NonNullable<App['ui']['weeklyEdit']>): string {
  const subjects = defaultRevisionSubjects(subjectIds(app.ws.profile));
  const isNew = !d.id;
  const cat: WeeklyCategory = d.cat || (d.kind === 'study' ? 'study' : 'other');
  const fixed = teIsTwentyMinute(cat);
  return `<form class="te-form" data-form="weekly-block">
    <div class="te-form-head"><h4>${isNew ? 'New block' : 'Edit block'}</h4><button type="button" class="icon-btn subtle" data-action="wp-cancel" aria-label="Close block editor">${icon('x')}</button></div>
    <input type="hidden" name="id" value="${esc(d.id || '')}" />
    <input type="hidden" name="cat" value="${esc(cat)}" />
    <input type="hidden" name="kind" value="${d.kind}" />
    <p class="te-form-cat">${icon('shapes')} ${esc(TE_CAT_LABEL[cat])}${fixed ? ` · ${TE_STUDY_MINUTES} minutes` : ''}</p>
    <div class="form-grid-2">
      <div class="field"><label class="field-label" for="te-day">Day</label><select class="select" id="te-day" name="day">${DAY_LONG.map((day, i) => `<option value="${i}" ${i === d.day ? 'selected' : ''}>${day}</option>`).join('')}</select></div>
      <div class="field"><label class="field-label" for="te-title">Name</label><input class="input" id="te-title" name="title" type="text" maxlength="40" value="${esc(d.title)}" placeholder="${esc(fixed ? 'Optional note' : 'e.g. Club, Lunch, Dentist')}" autocomplete="off" /></div>
      <div class="field"><label class="field-label" for="te-start">Start</label><input class="input" id="te-start" name="start" type="time" step="300" value="${esc(d.start)}" required /></div>
      ${fixed
        ? `<div class="field"><span class="field-label">Length</span><p class="te-fixed-length">${icon('timer')} 20 minutes, always</p></div>`
        : `<div class="field"><label class="field-label" for="te-end">End</label><input class="input" id="te-end" name="end" type="time" step="300" value="${esc(d.end)}" required /></div>`}
    </div>
    ${(cat === 'study' || cat === 'homework') ? `<div class="field"><label class="field-label" for="te-subject">Subject <span class="field-hint">${cat === 'homework' ? 'optional' : 'or let Keystone choose'}</span></label>
      <select class="select" id="te-subject" name="subject_id"><option value="">${cat === 'homework' ? 'No subject (general homework)' : 'Let Keystone choose'}</option>${subjects.map((id) => {
        const info = subjectInfo(app.catalog, id);
        return `<option value="${esc(id)}" ${d.subjectId === id ? 'selected' : ''}>${esc(info.short_name || info.name)}</option>`;
      }).join('')}</select></div>` : ''}
    <p class="field-help">${icon('info')} <span>Blocks here repeat every week. School, club and homework time stay clear of revision blocks.</span></p>
    <div class="te-form-actions">
      ${d.id ? `<button type="button" class="btn btn-ghost btn-sm danger-text" data-action="wp-delete" data-id="${esc(d.id)}">${icon('trash-2')} Remove</button>` : ''}
      <span class="actions-spacer"></span>
      <button type="submit" class="btn btn-primary btn-sm">${icon('check')} Save block</button>
    </div>
  </form>`;
}

function subjectPickHtml(app: App, pick: NonNullable<App['ui']['teSubjectPick']>): string {
  const plan = loadWeeklyPlan();
  const existing = pick.id ? plan.blocks.find((b) => b.id === pick.id) : null;
  const current = existing?.subjectId || '';
  const subjects = defaultRevisionSubjects(subjectIds(app.ws.profile));
  const isHomework = pick.cat === 'homework';
  return `<div class="te-pick-backdrop">
    <div class="te-subject-pick" role="dialog" aria-modal="true" aria-label="Choose a subject for the block">
      <div class="te-pick-head">
        <p class="eyebrow">${isHomework ? 'Homework block' : 'Study block'}</p>
        <h3>${isHomework ? 'Which subject is this homework for?' : 'Which subject is this study block for?'}</h3>
        <p class="te-pick-sub">${icon('clock')} ${DAY_LONG[pick.day]} · ${esc(pick.start)}–${esc(pick.end)} · ${TE_STUDY_MINUTES} minutes</p>
      </div>
      <div class="te-pick-list">
        ${subjects.map((sid) => {
          const info = subjectInfo(app.catalog, sid);
          return `<button type="button" class="te-pick-subject ${current === sid ? 'is-current' : ''}" data-action="te-subject-pick" data-subject="${esc(sid)}" style="--c:${info.color}">
            <span class="te-pick-dot" style="background:${info.color}"></span>
            <span class="te-pick-name">${esc(info.name)}</span>
            ${icon('plus')}
          </button>`;
        }).join('')}
        <button type="button" class="te-pick-subject te-pick-auto ${current === '' ? 'is-current' : ''}" data-action="te-subject-pick" data-subject="">
          <span class="te-pick-dot"></span>
          <span class="te-pick-name">${isHomework ? 'No subject (general homework)' : 'Let Keystone choose'}</span>
          ${icon('sparkles')}
        </button>
      </div>
      <div class="te-pick-foot">
        <button type="button" class="btn btn-ghost btn-sm" data-action="te-pick-edit">${icon('pencil-line')} ${pick.id ? 'Edit times, note or remove' : 'Edit times or note'}</button>
        <span class="actions-spacer"></span>
        <button type="button" class="btn btn-ghost btn-sm" data-action="te-subject-cancel">Cancel</button>
      </div>
    </div>
  </div>`;
}

/** The full Timetable Editor modal (also used for the old `weekly-plan` modal id). */
export function renderTimetableEditor(app: App): string {
  const plan: WeeklyPlan = loadWeeklyPlan();
  const gridStart = teGridStart(plan);
  const gridHeight = (TE_GRID_END - gridStart) * TE_SCALE;
  const edit = app.ui.weeklyEdit;
  const pick = app.ui.teSubjectPick;
  const sel = app.ui.teSelection;

  const hourMarks: string[] = [];
  for (let m = gridStart; m <= TE_GRID_END; m += 60) {
    hourMarks.push(`<span style="top:${((m - gridStart) * TE_SCALE).toFixed(1)}px">${clockLabel(m)}</span>`);
  }

  const selStart = sel ? Math.max(gridStart, Math.min(sel.startMin, sel.endMin)) : 0;
  const selEnd = sel ? Math.min(TE_GRID_END, Math.max(sel.startMin, sel.endMin)) : 0;
  const selDay1 = sel ? Math.min(sel.day1, sel.day2) : 0;
  const selDay2 = sel ? Math.max(sel.day1, sel.day2) : 0;

  const cols = Array.from({ length: 7 }, (_, day) => {
    const inSel = sel && day >= selDay1 && day <= selDay2 && selEnd > selStart;
    return `<div class="te-col" data-te-col data-day="${day}" style="height:${gridHeight}px" title="Hold and drag on empty time to select an area on ${DAY_LONG[day]}">
      ${plan.blocks.filter((b) => b.day === day).map((b) => editorBlockHtml(app, b, gridStart)).join('')}
      ${inSel ? `<div class="te-selection" style="top:${((selStart - gridStart) * TE_SCALE).toFixed(1)}px;height:${Math.max(2, (selEnd - selStart) * TE_SCALE).toFixed(1)}px"></div>` : ''}
    </div>`;
  }).join('');

  const studyCount = plan.blocks.filter((b) => teCatOf(b) === 'study').length;
  const homeworkCount = plan.blocks.filter((b) => teCatOf(b) === 'homework').length;
  const awayCount = plan.blocks.length - studyCount - homeworkCount;

  return `<div class="modal-backdrop" data-action="modal-backdrop">
    <div class="modal modal-xl te-modal" role="dialog" aria-modal="true" aria-label="Timetable editor">
      ${modalHeader('Calendar', 'Timetable <em>editor.</em>')}
      <div class="modal-body">
        <div class="te-topline">
          <p class="modal-lede">Build your normal week. Drag Scratch-style blocks from the palette into the grid, or hold on empty time and drag to mark an area as <strong>at school</strong>, <strong>at club</strong>, <strong>free to study</strong> or <strong>lunch/dinner</strong>. Studying and homework blocks are always 20 minutes.</p>
          <form class="te-hours" data-form="te-hours" aria-label="Wake up and home times">
            <label class="te-hours-field" for="te-wake"><span>${icon('sunrise')} Wake up</span><input class="input" id="te-wake" name="wake" type="time" step="300" value="${esc(plan.wake || '07:00')}" /></label>
            <label class="te-hours-field" for="te-home"><span>${icon('house')} Back from school</span><input class="input" id="te-home" name="home" type="time" step="300" value="${esc(plan.home || '17:00')}" /></label>
            <button type="submit" class="btn btn-secondary btn-sm">${icon('check')} Save times</button>
          </form>
        </div>

        <div class="te-toolbar">
          <button type="button" class="btn btn-ghost btn-sm" data-action="open-revision-plan">${icon('sliders-horizontal')} Subject priorities</button>
          <button type="button" class="btn btn-ghost btn-sm" data-action="te-reset">${icon('rotate-ccw')} Reset week</button>
          <span class="te-count">${studyCount} study · ${homeworkCount} homework · ${awayCount} away</span>
          <span class="actions-spacer"></span>
          <span class="te-tip">${icon('mouse-pointer-click')} Drag to move · Hold and drag on empty time to select</span>
        </div>

        ${sel ? `<div class="te-selection-bar" role="region" aria-label="Selected area actions" aria-live="polite">
          <span class="te-selection-label">${icon('mouse-pointer-2')} <strong>${esc(selectionLabel(app, sel))}</strong></span>
          <button type="button" class="btn btn-secondary btn-sm te-mark" data-action="te-apply" data-kind="school">${icon('school')} At school</button>
          <button type="button" class="btn btn-secondary btn-sm te-mark" data-action="te-apply" data-kind="club">${icon('users')} At club</button>
          <button type="button" class="btn btn-primary btn-sm te-mark" data-action="te-apply" data-kind="study">${icon('book-open')} Free to study <small>20-min blocks</small></button>
          <button type="button" class="btn btn-secondary btn-sm te-mark" data-action="te-apply" data-kind="eating">${icon('utensils')} Lunch / Dinner</button>
          <button type="button" class="btn btn-ghost btn-sm te-mark danger-text" data-action="te-clear">${icon('eraser')} Clear</button>
          <button type="button" class="btn btn-ghost btn-sm" data-action="te-cancel">Cancel</button>
        </div>` : ''}

        <div class="te-layout ${edit ? 'has-edit' : ''}">
          <aside class="te-palette" aria-label="Block palette">
            <h4>${icon('blocks')} Blocks</h4>
            <p class="te-palette-help">Drag onto the timetable, or click to add at the next free time.</p>
            ${TE_PALETTE.map((item) => `<button type="button" class="te-palette-item is-${item.cat}" style="--te-c:${CAT_COLOR[item.cat]}" data-action="te-palette-add" data-cat="${item.cat}" data-te-palette="${item.cat}" title="${esc(item.label)} · ${esc(item.hint)} · drag onto the timetable or click to add">
              <span class="te-palette-icon">${icon(item.icon)}</span>
              <span class="te-palette-copy"><strong>${esc(item.label)}</strong><small>${esc(item.hint)}</small></span>
              <span class="te-palette-grip" aria-hidden="true">${icon('grip-vertical')}</span>
            </button>`).join('')}
            <div class="te-palette-note">${icon('info')} <span>Studying and Homework blocks are <strong>20 minutes</strong>. Out is 60 minutes and Eating/Others are 30 minutes. Click a block to edit its times or remove it.</span></div>
          </aside>

          <div class="te-grid-wrap">
            <div class="te-grid" data-te-grid data-start="${gridStart}" data-end="${TE_GRID_END}" data-scale="${TE_SCALE}">
              <div class="te-corner" aria-hidden="true"></div>
              ${DAY_SHORT.map((d) => `<div class="te-day-head">${d}</div>`).join('')}
              <div class="te-ruler" style="height:${gridHeight}px" aria-hidden="true">${hourMarks.join('')}</div>
              ${cols}
            </div>
            <p class="te-grid-help">${icon('calendar-days')} <span>Your school calendar lessons still show on the Calendar. This grid is for your normal week and fills the rest from your subject priorities.</span></p>
          </div>

          ${edit ? `<aside class="te-edit-panel" aria-live="polite">${editFormHtml(app, edit)}</aside>` : ''}
        </div>

        <div class="modal-actions">
          <span class="te-axis-note">${icon('info')} <span>Wake up: ${esc(plan.wake || '07:00')} · Back from school: ${esc(plan.home || '17:00')}</span></span>
          <span class="actions-spacer"></span>
          <button type="button" class="btn btn-primary" data-action="close-modal">Done</button>
        </div>
      </div>
      ${pick ? subjectPickHtml(app, pick) : ''}
    </div>
  </div>`;
}

