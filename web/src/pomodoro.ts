// Pomodoro settings and focus-session log, kept in localStorage on this device.
// The timer itself lives in the app shell (ui.focus) so it keeps running while
// the student moves between views.

import type { PomodoroConfig, PomodoroMode } from './uistate';

export interface PomoSession {
  at: number;
  minutes: number;
  mode: PomodoroMode;
  subjectId: string | null;
  /** What the block was for (task, subtopic or subject name). */
  label?: string | null;
}

export interface PomoTarget {
  subjectId: string;
  taskId?: string | null;
  taskTitle?: string | null;
  topicId?: string | null;
  subtopicId?: string | null;
  paperId?: string | null;
  label?: string | null;
}

export interface PomoStore {
  config: PomodoroConfig;
  log: PomoSession[];
  subjectId: string | null;
  target?: PomoTarget | null;
}

export const POMO_KEY = 'keystone.pomodoro.v1';

export const DEFAULT_POMODORO: PomodoroConfig = {
  focusMin: 25,
  shortMin: 5,
  longMin: 15,
  rounds: 4,
  autoStartBreaks: true,
  autoStartFocus: false,
};

export function clampConfig(input: Partial<PomodoroConfig> | null | undefined): PomodoroConfig {
  const num = (v: unknown, min: number, max: number, fallback: number): number => {
    const n = Number(v);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, Math.round(n)));
  };
  return {
    focusMin: num(input?.focusMin, 5, 120, DEFAULT_POMODORO.focusMin),
    shortMin: num(input?.shortMin, 1, 60, DEFAULT_POMODORO.shortMin),
    longMin: num(input?.longMin, 5, 90, DEFAULT_POMODORO.longMin),
    rounds: num(input?.rounds, 2, 8, DEFAULT_POMODORO.rounds),
    autoStartBreaks: Boolean(input?.autoStartBreaks),
    autoStartFocus: Boolean(input?.autoStartFocus),
  };
}

export function loadPomo(): PomoStore {
  const fallback: PomoStore = { config: { ...DEFAULT_POMODORO }, log: [], subjectId: null, target: null };
  try {
    const raw = localStorage.getItem(POMO_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PomoStore>;
    const log = Array.isArray(parsed.log)
      ? parsed.log.filter((s): s is PomoSession => Boolean(s && typeof s.at === 'number' && typeof s.minutes === 'number')).slice(-200)
      : [];
    const t = parsed.target;
    const target: PomoTarget | null = t && typeof t === 'object' && typeof t.subjectId === 'string' && t.subjectId
      ? {
        subjectId: t.subjectId,
        taskId: typeof t.taskId === 'string' ? t.taskId : null,
        taskTitle: typeof t.taskTitle === 'string' ? t.taskTitle : null,
        topicId: typeof t.topicId === 'string' ? t.topicId : null,
        subtopicId: typeof t.subtopicId === 'string' ? t.subtopicId : null,
        paperId: typeof t.paperId === 'string' ? t.paperId : null,
        label: typeof t.label === 'string' ? t.label : null,
      }
      : null;
    return {
      config: clampConfig(parsed.config),
      log,
      subjectId: typeof parsed.subjectId === 'string' ? parsed.subjectId : null,
      target,
    };
  } catch {
    return fallback;
  }
}

export function savePomo(store: PomoStore): void {
  try {
    localStorage.setItem(POMO_KEY, JSON.stringify(store));
  } catch {
    // Storage full or blocked: the timer still works for this session.
  }
}

export function modeMinutes(config: PomodoroConfig, mode: PomodoroMode): number {
  if (mode === 'focus') return config.focusMin;
  if (mode === 'short') return config.shortMin;
  return config.longMin;
}

export function modeLabel(mode: PomodoroMode): string {
  if (mode === 'focus') return 'Focus';
  if (mode === 'short') return 'Short break';
  return 'Long break';
}

export function formatTimer(totalSeconds: number): string {
  const s = Math.max(0, Math.ceil(totalSeconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/** Sessions logged today (local time), newest first. */
export function sessionsToday(log: PomoSession[]): PomoSession[] {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return log.filter((s) => s.at >= start).sort((a, b) => b.at - a.at);
}

/** Minutes focused on each of the last seven days, oldest first. */
export function weekFocusMinutes(log: PomoSession[]): { label: string; minutes: number; isToday: boolean }[] {
  const out: { label: string; minutes: number; isToday: boolean }[] = [];
  const now = new Date();
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  for (let offset = 6; offset >= 0; offset -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset);
    const start = d.getTime();
    const end = start + 86400000;
    const minutes = log.filter((s) => s.mode === 'focus' && s.at >= start && s.at < end).reduce((n, s) => n + s.minutes, 0);
    out.push({ label: dayNames[d.getDay()], minutes, isToday: offset === 0 });
  }
  return out;
}

/** What happens after a block ends: log focus, pick the next mode and whether to auto-start. */
export function nextAfterFinish(
  currentMode: PomodoroMode,
  round: number,
  config: PomodoroConfig,
): { mode: PomodoroMode; round: number; running: boolean; logged: boolean } {
  if (currentMode === 'focus') {
    const done = round + 1;
    const longBreak = done >= config.rounds;
    return {
      mode: longBreak ? 'long' : 'short',
      round: longBreak ? 0 : done,
      running: config.autoStartBreaks,
      logged: true,
    };
  }
  return { mode: 'focus', round, running: config.autoStartFocus, logged: false };
}
