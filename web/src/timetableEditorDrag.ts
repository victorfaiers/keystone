// Pointer gestures for the Timetable Editor:
// 1. Drag a block to another day or time (keeps its length; study/homework stay 20 minutes).
// 2. Drag a palette block onto the grid to add it.
// 3. Hold on empty time and move to select a rectangular area across days.
// The drag ghost moves with transform only, so the gesture stays smooth.
import type { App } from './app';
import { hhmmFromMinutes, loadWeeklyPlan, minutesOf, type WeeklyBlock } from './revision';
import {
  TE_GRID_END, TE_SELECT_SNAP, TE_SNAP, TE_STUDY_MINUTES, teCatOf, teClamp, teIsTwentyMinute, teMakeBlock, tePaletteItem, teSaveBlocks, teUpsert,
} from './timetableEditor';

interface GridInfo {
  cols: HTMLElement[];
  rects: DOMRect[];
  gridStart: number;
  gridEnd: number;
  scale: number;
}

interface MoveDrag {
  kind: 'move';
  id: string;
  startX: number;
  startY: number;
  grabOffsetY: number;
  /** Start and end of the block before the drag, in minutes from midnight. */
  origStart: number;
  origEnd: number;
  moved: boolean;
  ghost: HTMLElement;
  grid: GridInfo;
}

interface ResizeDrag {
  kind: 'resize';
  id: string;
  startX: number;
  startY: number;
  /** Start and end of the block before the drag, in minutes from midnight. */
  origStart: number;
  origEnd: number;
  origHeight: string;
  moved: boolean;
  blockEl: HTMLElement;
  grid: GridInfo;
}

interface PaletteDrag {
  kind: 'palette';
  cat: string;
  startX: number;
  startY: number;
  moved: boolean;
  ghost: HTMLElement;
  grid: GridInfo;
}

interface SelectDrag {
  kind: 'select';
  startDay: number;
  startMin: number;
  curDay: number;
  curMin: number;
  startX: number;
  startY: number;
  moved: boolean;
  grid: GridInfo;
}

type Drag = MoveDrag | ResizeDrag | PaletteDrag | SelectDrag;

let bound = false;
let suppressClickUntil = 0;

function gridInfo(): GridInfo | null {
  const grid = document.querySelector('.te-grid[data-te-grid]') as HTMLElement | null;
  if (!grid) return null;
  const cols = Array.from(grid.querySelectorAll<HTMLElement>('.te-col'));
  if (cols.length === 0) return null;
  return {
    cols,
    rects: cols.map((c) => c.getBoundingClientRect()),
    gridStart: Number(grid.dataset.start) || 6 * 60,
    gridEnd: Number(grid.dataset.end) || TE_GRID_END,
    scale: Number(grid.dataset.scale) || 0.7,
  };
}

function dayAtX(grid: GridInfo, x: number): number {
  let best = 0;
  let bestDist = Infinity;
  for (let i = 0; i < grid.rects.length; i += 1) {
    const r = grid.rects[i];
    if (x >= r.left && x <= r.right) return i;
    const dist = x < r.left ? r.left - x : x - r.right;
    if (dist < bestDist) { bestDist = dist; best = i; }
  }
  return best;
}

function minuteAtY(grid: GridInfo, day: number, y: number): number {
  const r = grid.rects[day];
  return grid.gridStart + (y - r.top) / grid.scale;
}

function clearDrop(): void {
  document.querySelectorAll('.te-col.is-drop').forEach((el) => el.classList.remove('is-drop'));
}

function clearPreviews(): void {
  document.querySelectorAll('.te-selection-preview').forEach((el) => el.remove());
}

function drawSelectionPreview(grid: GridInfo, day1: number, day2: number, startMin: number, endMin: number): void {
  clearPreviews();
  const top = (Math.max(startMin, grid.gridStart) - grid.gridStart) * grid.scale;
  const height = Math.max(2, (Math.min(endMin, grid.gridEnd) - Math.max(startMin, grid.gridStart)) * grid.scale);
  for (let d = day1; d <= day2; d += 1) {
    const col = grid.cols[d];
    if (!col) continue;
    const el = document.createElement('div');
    el.className = 'te-selection-preview';
    el.style.top = `${top.toFixed(1)}px`;
    el.style.height = `${height.toFixed(1)}px`;
    col.appendChild(el);
  }
}

function cleanup(drag: Drag): void {
  if (drag.kind === 'select') {
    clearPreviews();
  } else if (drag.kind === 'resize') {
    drag.blockEl.style.height = drag.origHeight;
    drag.blockEl.classList.remove('is-resizing-source');
  } else {
    drag.ghost.remove();
    clearDrop();
    document.querySelectorAll('.is-dragging-source').forEach((el) => el.classList.remove('is-dragging-source'));
  }
}

function finishSelect(app: App, drag: SelectDrag): void {
  clearPreviews();
  if (!drag.moved) return;
  suppressClickUntil = Date.now() + 400;
  const rawStart = Math.min(drag.startMin, drag.curMin);
  const rawEnd = Math.max(drag.startMin, drag.curMin);
  let startMin = Math.floor(rawStart / TE_SELECT_SNAP) * TE_SELECT_SNAP;
  let endMin = Math.ceil(rawEnd / TE_SELECT_SNAP) * TE_SELECT_SNAP;
  startMin = teClamp(startMin, drag.grid.gridStart, drag.grid.gridEnd - TE_SELECT_SNAP);
  endMin = teClamp(endMin, startMin + TE_SELECT_SNAP, drag.grid.gridEnd);
  if (endMin - startMin < TE_SELECT_SNAP) return;
  app.ui.teSelection = {
    day1: Math.min(drag.startDay, drag.curDay),
    day2: Math.max(drag.startDay, drag.curDay),
    startMin,
    endMin,
  };
  app.ui.teSubjectPick = null;
  app.ui.weeklyEdit = null;
  app.render();
}

function finishMove(app: App, drag: MoveDrag, event: PointerEvent): void {
  const plan = loadWeeklyPlan();
  const block = plan.blocks.find((b) => b.id === drag.id);
  if (!block) return;
  const cat = teCatOf(block);
  const day = dayAtX(drag.grid, event.clientX);
  const duration = teIsTwentyMinute(cat) ? TE_STUDY_MINUTES : drag.origEnd - drag.origStart;
  // Use the pointer movement, so grabbing the middle of a block does not shift its time.
  const rawStart = drag.origStart + (event.clientY - drag.startY) / drag.grid.scale;
  let startMin = Math.round(rawStart / TE_SNAP) * TE_SNAP;
  startMin = teClamp(startMin, drag.grid.gridStart, Math.max(drag.grid.gridStart, drag.grid.gridEnd - duration));
  const endMin = Math.min(drag.grid.gridEnd, startMin + duration);
  if (teIsTwentyMinute(cat)) {
    // Study and homework blocks stay 20 minutes. Ask which subject before saving.
    app.ui.teSubjectPick = {
      cat: cat === 'homework' ? 'homework' : 'study',
      day,
      start: hhmmFromMinutes(startMin),
      end: hhmmFromMinutes(endMin),
      id: block.id,
      title: block.title,
    };
    app.ui.weeklyEdit = null;
    app.ui.teSelection = null;
    app.render();
    return;
  }
  const moved: WeeklyBlock = { ...block, day, start: hhmmFromMinutes(startMin), end: hhmmFromMinutes(endMin) };
  teSaveBlocks(plan, teUpsert(plan, moved));
  app.render();
  app.toast(`${block.title || 'Block'} moved to ${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][day]} ${moved.start}–${moved.end}.`, 'success');
}

function finishResize(app: App, drag: ResizeDrag, event: PointerEvent): void {
  const plan = loadWeeklyPlan();
  const block = plan.blocks.find((b) => b.id === drag.id);
  if (!block || teIsTwentyMinute(teCatOf(block))) return;
  const rawEnd = drag.origEnd + (event.clientY - drag.startY) / drag.grid.scale;
  let endMin = Math.round(rawEnd / TE_SNAP) * TE_SNAP;
  endMin = teClamp(endMin, drag.origStart + 15, drag.grid.gridEnd);
  if (endMin === drag.origEnd) {
    app.render();
    return;
  }
  const next: WeeklyBlock = { ...block, end: hhmmFromMinutes(endMin) };
  teSaveBlocks(plan, teUpsert(plan, next));
  app.render();
  app.toast(`${block.title || 'Block'} now ends at ${next.end}.`, 'success');
}

function finishPalette(app: App, drag: PaletteDrag, event: PointerEvent): void {
  const under = document.elementFromPoint(event.clientX, event.clientY) as HTMLElement | null;
  const col = under?.closest?.('.te-col') as HTMLElement | null;
  if (!col) return;
  const day = teClamp(Number(col.dataset.day) || 0, 0, 6);
  const item = tePaletteItem(drag.cat);
  const rawStart = minuteAtY(drag.grid, day, event.clientY);
  let startMin = Math.round(rawStart / TE_SNAP) * TE_SNAP;
  startMin = teClamp(startMin, drag.grid.gridStart, Math.max(drag.grid.gridStart, drag.grid.gridEnd - item.minutes));
  const endMin = Math.min(drag.grid.gridEnd, startMin + item.minutes);
  if (item.cat === 'study' || item.cat === 'homework') {
    app.ui.teSubjectPick = {
      cat: item.cat, day, start: hhmmFromMinutes(startMin), end: hhmmFromMinutes(Math.min(drag.grid.gridEnd, startMin + TE_STUDY_MINUTES)), id: null, title: '',
    };
    app.ui.weeklyEdit = null;
    app.ui.teSelection = null;
    app.render();
    return;
  }
  const plan = loadWeeklyPlan();
  const block = teMakeBlock(item.cat, day, startMin, null, '', null, endMin);
  teSaveBlocks(plan, teUpsert(plan, block));
  app.render();
  app.toast(`${item.label} added: ${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][day]} ${block.start}–${block.end}.`, 'success');
}

export function bindTimetableEditorDrag(app: App): void {
  if (bound) return;
  bound = true;
  let drag: Drag | null = null;

  document.addEventListener('pointerdown', (event) => {
    suppressClickUntil = 0;
    if (event.button !== undefined && event.button !== 0) return;
    if (app.ui.modal !== 'timetable-editor' && app.ui.modal !== 'weekly-plan') return;
    if (app.ui.teSubjectPick) return;
    const target = event.target as HTMLElement | null;
    if (!target) return;
    const grid = gridInfo();
    if (!grid) return;

    const paletteEl = target.closest('[data-te-palette]') as HTMLElement | null;
    if (paletteEl && paletteEl.closest('.te-palette')) {
      const cat = paletteEl.dataset.tePalette || paletteEl.dataset.cat || 'study';
      const rect = paletteEl.getBoundingClientRect();
      const ghost = paletteEl.cloneNode(true) as HTMLElement;
      ghost.classList.add('te-palette-ghost');
      ghost.removeAttribute('data-action');
      ghost.removeAttribute('data-te-palette');
      ghost.style.position = 'fixed';
      ghost.style.left = `${rect.left}px`;
      ghost.style.top = `${rect.top}px`;
      ghost.style.width = `${rect.width}px`;
      ghost.style.height = `${rect.height}px`;
      ghost.style.pointerEvents = 'none';
      ghost.style.zIndex = '10060';
      document.body.appendChild(ghost);
      drag = { kind: 'palette', cat, startX: event.clientX, startY: event.clientY, moved: false, ghost, grid };
      return;
    }

    const resizeHandle = target.closest('[data-te-resize]') as HTMLElement | null;
    if (resizeHandle) {
      const blockEl = resizeHandle.closest('.te-block') as HTMLElement | null;
      const saved = blockEl?.dataset.id ? loadWeeklyPlan().blocks.find((b) => b.id === blockEl.dataset.id) : undefined;
      if (blockEl && saved && !teIsTwentyMinute(teCatOf(saved))) {
        blockEl.classList.add('is-resizing-source');
        drag = {
          kind: 'resize', id: saved.id, startX: event.clientX, startY: event.clientY, origStart: minutesOf(saved.start), origEnd: minutesOf(saved.end),
          origHeight: blockEl.style.height, moved: false, blockEl, grid,
        };
        event.preventDefault();
        return;
      }
    }

    const blockEl = target.closest('.te-block') as HTMLElement | null;
    if (blockEl && blockEl.dataset.id) {
      const saved = loadWeeklyPlan().blocks.find((b) => b.id === blockEl.dataset.id);
      if (!saved) return;
      const rect = blockEl.getBoundingClientRect();
      const ghost = blockEl.cloneNode(true) as HTMLElement;
      ghost.classList.add('te-drag-ghost');
      ghost.removeAttribute('data-action');
      ghost.removeAttribute('data-id');
      ghost.style.position = 'fixed';
      ghost.style.left = `${rect.left}px`;
      ghost.style.top = `${rect.top}px`;
      ghost.style.width = `${rect.width}px`;
      ghost.style.height = `${rect.height}px`;
      ghost.style.pointerEvents = 'none';
      ghost.style.zIndex = '10060';
      document.body.appendChild(ghost);
      blockEl.classList.add('is-dragging-source');
      drag = {
        kind: 'move', id: blockEl.dataset.id, startX: event.clientX, startY: event.clientY,
        grabOffsetY: event.clientY - rect.top, origStart: minutesOf(saved.start), origEnd: minutesOf(saved.end),
        moved: false, ghost, grid,
      };
      return;
    }

    const col = target.closest('.te-col') as HTMLElement | null;
    if (col) {
      const day = teClamp(Number(col.dataset.day) || 0, 0, 6);
      const raw = minuteAtY(grid, day, event.clientY);
      const startMin = teClamp(Math.floor(raw / TE_SELECT_SNAP) * TE_SELECT_SNAP, grid.gridStart, grid.gridEnd - TE_SELECT_SNAP);
      drag = { kind: 'select', startDay: day, startMin, curDay: day, curMin: startMin, startX: event.clientX, startY: event.clientY, moved: false, grid };
    }
  });

  document.addEventListener('pointermove', (event) => {
    if (!drag) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (!drag.moved && Math.abs(dx) < 5 && Math.abs(dy) < 5) return;
    drag.moved = true;
    if (drag.kind === 'resize') {
      const rawEnd = drag.origEnd + dy / drag.grid.scale;
      let endMin = Math.round(rawEnd / TE_SNAP) * TE_SNAP;
      endMin = teClamp(endMin, drag.origStart + 15, drag.grid.gridEnd);
      drag.blockEl.style.height = `${Math.max(14, (endMin - drag.origStart) * drag.grid.scale - 2).toFixed(1)}px`;
    } else if (drag.kind === 'move' || drag.kind === 'palette') {
      drag.ghost.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
      clearDrop();
      const under = document.elementFromPoint(event.clientX, event.clientY)?.closest?.('.te-col') as HTMLElement | null;
      under?.classList.add('is-drop');
    } else {
      const day = dayAtX(drag.grid, event.clientX);
      let raw = minuteAtY(drag.grid, day, event.clientY);
      raw = teClamp(raw, drag.grid.gridStart, drag.grid.gridEnd);
      drag.curDay = day;
      drag.curMin = raw;
      const rawStart = Math.min(drag.startMin, raw);
      const rawEnd = Math.max(drag.startMin, raw);
      let startMin = Math.floor(rawStart / TE_SELECT_SNAP) * TE_SELECT_SNAP;
      let endMin = Math.ceil(rawEnd / TE_SELECT_SNAP) * TE_SELECT_SNAP;
      startMin = teClamp(startMin, drag.grid.gridStart, drag.grid.gridEnd - TE_SELECT_SNAP);
      endMin = teClamp(endMin, startMin + TE_SELECT_SNAP, drag.grid.gridEnd);
      drawSelectionPreview(drag.grid, Math.min(drag.startDay, day), Math.max(drag.startDay, day), startMin, endMin);
    }
    if (event.cancelable) event.preventDefault();
  });

  document.addEventListener('pointerup', (event) => {
    if (!drag) return;
    const current = drag;
    drag = null;
    if (event.cancelable && current.moved) event.preventDefault();
    cleanup(current);
    if (!current.moved) return;
    suppressClickUntil = Date.now() + 400;
    if (current.kind === 'select') finishSelect(app, current);
    else if (current.kind === 'move') finishMove(app, current, event);
    else if (current.kind === 'resize') finishResize(app, current, event);
    else finishPalette(app, current, event);
  });

  document.addEventListener('pointercancel', () => {
    if (!drag) return;
    cleanup(drag);
    drag = null;
  });

  // A drag ends with a click event: swallow it so dragging does not also open the editor.
  document.addEventListener('click', (event) => {
    if (Date.now() > suppressClickUntil) return;
    suppressClickUntil = 0;
    event.preventDefault();
    event.stopPropagation();
  }, true);
}
