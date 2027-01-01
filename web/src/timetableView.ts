// Calendar view choice: the week grid or the day-by-day list.
// Stored per device. First visit on a phone starts in List, because the week grid is cramped there.
import type { App } from './app';

export type TimetableView = 'week' | 'list';

const VIEW_KEY = 'keystone.timetable.view.v1';

function storedView(): TimetableView | null {
  try {
    const raw = localStorage.getItem(VIEW_KEY);
    return raw === 'week' || raw === 'list' ? raw : null;
  } catch {
    return null;
  }
}

/** The view to show now: the saved choice, or List on narrow screens and Week elsewhere. */
export function getTimetableView(): TimetableView {
  const saved = storedView();
  if (saved) return saved;
  try {
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 700px)').matches) {
      return 'list';
    }
  } catch {
    /* ignore */
  }
  return 'week';
}

export function setTimetableView(view: TimetableView): void {
  try {
    localStorage.setItem(VIEW_KEY, view === 'list' ? 'list' : 'week');
  } catch {
    /* private mode: the choice lasts for this visit */
  }
}

/** Click handler for the Week / List toggle. Returns true when the click was ours. */
export function handleTimetableViewAction(app: App, action: string, target: HTMLElement): boolean {
  if (action !== 'timetable-view') return false;
  const view: TimetableView = target.dataset.view === 'list' ? 'list' : 'week';
  setTimetableView(view);
  // The task tray is anchored to a time slot on the week grid; close it when the grid goes away.
  app.ui.calTray = null;
  app.render();
  return true;
}
