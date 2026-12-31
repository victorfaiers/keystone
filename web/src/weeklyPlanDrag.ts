// Drag and drop for the weekly plan editor.
//
// A block can be dragged to another day or time (snapped to 15 minutes), and its
// bottom edge can be dragged to change the length. Works with a mouse, a finger
// (pointer events) and keeps the exact values editable in the side form.
import type { App } from './app';
import { hhmmFromMinutes, loadWeeklyPlan, minutesOf, saveWeeklyPlan } from './revision';

export const WP_GRID_START = 6 * 60;
export const WP_GRID_END = 23 * 60;
export const WP_SCALE = 0.7;
const SNAP = 15;
const MIN_BLOCK = 15;

interface DragState {
  id: string;
  mode: 'move' | 'resize';
  startX: number;
  startY: number;
  origDay: number;
  origStart: number;
  origEnd: number;
  colWidth: number;
  preview: HTMLElement | null;
  moved: boolean;
  nextDay: number;
  nextStart: number;
  nextEnd: number;
}

let bound = false;
let suppressClickUntil = 0;

export function bindWeeklyPlanDrag(app: App): void {
  if (bound) return;
  bound = true;
  let drag: DragState | null = null;

  const cleanupGhost = (state: DragState): void => {
    state.preview?.remove();
    state.preview = null;
    document.querySelectorAll('.wp-drag-ghost').forEach((el) => el.remove());
    document.querySelectorAll('.wp-block.is-dragging-source').forEach((el) => el.classList.remove('is-dragging-source'));
    document.querySelector('.wp-grid')?.classList.remove('is-wp-dragging');
  };

  document.addEventListener('pointerdown', (event) => {
    // A new press is a new gesture: allow the click that follows it.
    suppressClickUntil = 0;
    if (event.button !== undefined && event.button !== 0) return;
    if (app.ui.modal !== 'weekly-plan') return;
    const el = event.target as HTMLElement | null;
    const resizeHandle = el?.closest?.('[data-wp-resize]') as HTMLElement | null;
    const block = (resizeHandle ? resizeHandle.closest('.wp-block') : el?.closest?.('.wp-block')) as HTMLElement | null;
    if (!block || !block.dataset.wpId) return;
    const col = block.closest('.wp-col') as HTMLElement | null;
    const grid = block.closest('.wp-grid') as HTMLElement | null;
    if (!col || !grid) return;
    const id = block.dataset.wpId;
    const saved = loadWeeklyPlan().blocks.find((b) => b.id === id);
    if (!saved) return;
    const cols = grid.querySelectorAll<HTMLElement>('.wp-col');
    const colWidth = cols[0]?.getBoundingClientRect().width || 90;
    const origStart = minutesOf(saved.start);
    const origEnd = minutesOf(saved.end);
    drag = {
      id,
      mode: resizeHandle ? 'resize' : 'move',
      startX: event.clientX,
      startY: event.clientY,
      origDay: saved.day,
      origStart,
      origEnd,
      colWidth,
      preview: null,
      moved: false,
      nextDay: saved.day,
      nextStart: origStart,
      nextEnd: origEnd,
    };
    const rect = block.getBoundingClientRect();
    const ghost = block.cloneNode(true) as HTMLElement;
    ghost.classList.add('wp-drag-ghost');
    ghost.removeAttribute('data-action');
    ghost.removeAttribute('data-wp-id');
    ghost.style.position = 'fixed';
    ghost.style.left = `${rect.left}px`;
    ghost.style.top = `${rect.top}px`;
    ghost.style.width = `${rect.width}px`;
    ghost.style.height = `${rect.height}px`;
    ghost.style.pointerEvents = 'none';
    ghost.style.zIndex = '10050';
    document.body.appendChild(ghost);
    drag.preview = ghost;
    block.classList.add('is-dragging-source');
    grid.classList.add('is-wp-dragging');
    if (event.cancelable) event.preventDefault();
  });

  document.addEventListener('pointermove', (event) => {
    if (!drag) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (!drag.moved && Math.abs(dx) < 4 && Math.abs(dy) < 4) return;
    drag.moved = true;
    if (drag.mode === 'move') {
      const dayDelta = Math.round(dx / Math.max(28, drag.colWidth));
      const startDelta = Math.round((dy / WP_SCALE) / SNAP) * SNAP;
      const duration = drag.origEnd - drag.origStart;
      const day = Math.max(0, Math.min(6, drag.origDay + dayDelta));
      let startMin = Math.max(WP_GRID_START, Math.min(WP_GRID_END - MIN_BLOCK, drag.origStart + startDelta));
      if (startMin + duration > WP_GRID_END) startMin = WP_GRID_END - duration;
      startMin = Math.max(WP_GRID_START, startMin);
      drag.nextDay = day;
      drag.nextStart = startMin;
      drag.nextEnd = startMin + duration;
      if (drag.preview) drag.preview.style.transform = `translate(${dx}px, ${dy}px)`;
      // Keep the outline of the drop target under the pointer.
      document.querySelectorAll('.wp-col.is-drop').forEach((el) => el.classList.remove('is-drop'));
      const under = document.elementFromPoint(event.clientX, event.clientY)?.closest?.('.wp-col') as HTMLElement | null;
      under?.classList.add('is-drop');
    } else {
      const endDelta = Math.round((dy / WP_SCALE) / SNAP) * SNAP;
      const endMin = Math.max(drag.origStart + MIN_BLOCK, Math.min(WP_GRID_END, drag.origEnd + endDelta));
      drag.nextEnd = endMin;
      if (drag.preview) drag.preview.style.height = `${Math.max(14, (endMin - drag.origStart) * WP_SCALE)}px`;
    }
    if (event.cancelable) event.preventDefault();
  });

  const finish = (): void => {
    if (!drag) return;
    const current = drag;
    drag = null;
    cleanupGhost(current);
    document.querySelectorAll('.wp-col.is-drop').forEach((el) => el.classList.remove('is-drop'));
    if (!current.moved) return;
    suppressClickUntil = Date.now() + 400;
    const plan = loadWeeklyPlan();
    const blocks = plan.blocks.map((b) => {
      if (b.id !== current.id) return b;
      if (current.mode === 'move') {
        const duration = current.origEnd - current.origStart;
        return { ...b, day: current.nextDay, start: hhmmFromMinutes(current.nextStart), end: hhmmFromMinutes(current.nextStart + duration) };
      }
      return { ...b, end: hhmmFromMinutes(current.nextEnd) };
    });
    saveWeeklyPlan({ version: 1, blocks });
    app.ui.weeklyEdit = null;
    app.render();
    app.toast(current.mode === 'move' ? 'Block moved. It repeats every week.' : 'Block length changed.', 'success');
  };

  document.addEventListener('pointerup', (event) => {
    if (!drag) return;
    if (event.cancelable) event.preventDefault();
    finish();
  });
  document.addEventListener('pointercancel', () => {
    if (!drag) return;
    const current = drag;
    drag = null;
    cleanupGhost(current);
    document.querySelectorAll('.wp-col.is-drop').forEach((el) => el.classList.remove('is-drop'));
  });
  // A drag ends with a click event: swallow it so dragging does not also open the editor.
  document.addEventListener(
    'click',
    (event) => {
      if (Date.now() > suppressClickUntil) return;
      suppressClickUntil = 0;
      event.preventDefault();
      event.stopPropagation();
    },
    true,
  );
}
