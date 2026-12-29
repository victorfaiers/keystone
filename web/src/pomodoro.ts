// Pomodoro settings and focus-session log.
// They are synced as workspace documents: one small `pomodoro-config` document
// and one immutable `pomodoro-log:<at>-<mode>-<subject>` document per finished
// focus block, so two devices that study offline keep both sets of sessions.
// LocalStorage stays as the offline mirror and as the migration source for data
// saved by older versions. The running timer itself lives in the app shell
// (ui.focus) so it keeps running while the student moves between views.

import { batchDocs, deleteDoc, docsWithPrefix, getDoc, hasDocRecord, mirrorStore, putDoc } from './syncDocs';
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

const POMO_CONFIG_DOC = 'pomodoro-config';
const POMO_LOG_PREFIX = 'pomodoro-log:';
const POMO_LOG_LIMIT = 200;
const POMO_DEFAULT_KEY = JSON.stringify({ focusMin: DEFAULT_POMODORO.focusMin, shortMin: DEFAULT_POMODORO.shortMin, longMin: DEFAULT_POMODORO.longMin, rounds: DEFAULT_POMODORO.rounds, autoStartBreaks: DEFAULT_POMODORO.autoStartBreaks, autoStartFocus: DEFAULT_POMODORO.autoStartFocus });

function cleanTarget(t: unknown): PomoTarget | null {
  if (!t || typeof t !== 'object') return null;
  const raw = t as Record<string, unknown>;
  if (typeof raw.subjectId !== 'string' || !raw.subjectId) return null;
  return {
    subjectId: raw.subjectId,
    taskId: typeof raw.taskId === 'string' ? raw.taskId : null,
    taskTitle: typeof raw.taskTitle === 'string' ? raw.taskTitle : null,
    topicId: typeof raw.topicId === 'string' ? raw.topicId : null,
    subtopicId: typeof raw.subtopicId === 'string' ? raw.subtopicId : null,
    paperId: typeof raw.paperId === 'string' ? raw.paperId : null,
    label: typeof raw.label === 'string' ? raw.label : null,
  };
}

function emptyPomo(): PomoStore {
  return { config: { ...DEFAULT_POMODORO }, log: [], subjectId: null, target: null };
}

function cleanMode(mode: unknown): PomodoroMode {
  return mode === 'short' || mode === 'long' ? mode : 'focus';
}

function cleanSession(s: PomoSession): PomoSession {
  return {
    at: s.at,
    minutes: s.minutes,
    mode: cleanMode(s.mode),
    subjectId: typeof s.subjectId === 'string' ? s.subjectId : null,
    label: typeof s.label === 'string' ? s.label : null,
  };
}

function cleanLog(input: unknown): PomoSession[] {
  if (!Array.isArray(input)) return [];
  return input
    .filter((s): s is PomoSession => Boolean(s && typeof s === 'object' && typeof (s as PomoSession).at === 'number' && typeof (s as PomoSession).minutes === 'number'))
    .map(cleanSession)
    .sort((a, b) => a.at - b.at)
    .slice(-POMO_LOG_LIMIT);
}

function parseLegacyPomo(raw: string): PomoStore | null {
  try {
    const parsed = JSON.parse(raw) as Partial<PomoStore>;
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      config: clampConfig(parsed.config),
      log: cleanLog(parsed.log),
      subjectId: typeof parsed.subjectId === 'string' ? parsed.subjectId : null,
      target: cleanTarget(parsed.target),
    };
  } catch {
    return null;
  }
}

/** Stable document id for a finished session. The same block always maps to the same id. */
function logDocId(s: PomoSession): string {
  const subject = (s.subjectId || 'none').replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 40);
  return `${POMO_LOG_PREFIX}${Math.round(s.at)}-${cleanMode(s.mode)}-${subject}`;
}

function configDoc(store: PomoStore): { config: PomodoroConfig; subjectId: string | null; target: PomoTarget | null } {
  return { config: store.config, subjectId: store.subjectId, target: store.target || null };
}

function readLegacyRaw(): string | null {
  try {
    return localStorage.getItem(POMO_KEY);
  } catch {
    return null;
  }
}

export function loadPomo(): PomoStore {
  try {
    const logDocs = docsWithPrefix(POMO_LOG_PREFIX);
    if (hasDocRecord(POMO_CONFIG_DOC) || logDocs.length > 0) {
      const cfg = getDoc<Partial<ReturnType<typeof configDoc>>>(POMO_CONFIG_DOC);
      const log: PomoSession[] = [];
      for (const doc of logDocs) {
        if (doc.deleted || !doc.data || typeof doc.data !== 'object') continue;
        const s = doc.data as PomoSession;
        if (typeof s.at !== 'number' || typeof s.minutes !== 'number') continue;
        log.push(cleanSession(s));
      }
      log.sort((a, b) => a.at - b.at);
      const store: PomoStore = {
        config: clampConfig(cfg?.config),
        log: log.slice(-POMO_LOG_LIMIT),
        subjectId: typeof cfg?.subjectId === 'string' ? cfg.subjectId : null,
        target: cleanTarget(cfg?.target),
      };
      // Keep the mirror fresh so backups and early boot see the same data.
      mirrorStore(POMO_KEY, store);
      return store;
    }
    // Upgrade path: move the device-only timer settings and log into synced documents.
    const raw = readLegacyRaw();
    if (!raw) return emptyPomo();
    const store = parseLegacyPomo(raw);
    if (!store) return emptyPomo();
    batchDocs(() => {
      putDoc(POMO_CONFIG_DOC, 'pomodoro-config', configDoc(store), { notify: false });
      for (const s of store.log) putDoc(logDocId(s), 'pomodoro-log', s, { notify: false });
    });
    return store;
  } catch (error) {
    console.warn('Could not read the study timer from synced documents', error);
    const raw = readLegacyRaw();
    return (raw && parseLegacyPomo(raw)) || emptyPomo();
  }
}

export function savePomo(store: PomoStore): void {
  // Local mirror first: it keeps the timer working even if the engine is not ready yet.
  mirrorStore(POMO_KEY, store);
  try {
    const prev = loadPomo();
    const prevConfig = JSON.stringify(configDoc(prev));
    const nextConfig = JSON.stringify(configDoc(store));
    const nextLog = cleanLog(store.log);
    const active = new Map<string, PomoSession>();
    for (const doc of docsWithPrefix(POMO_LOG_PREFIX)) {
      if (doc.deleted || !doc.data || typeof doc.data !== 'object') continue;
      active.set(doc.id, doc.data as PomoSession);
    }
    const nextIds = new Set<string>();
    batchDocs(() => {
      // Skip writing the config while it still equals the default and nothing was stored yet.
      const pureDefault = JSON.stringify(store.config) === POMO_DEFAULT_KEY && !store.subjectId && !store.target;
      if ((prevConfig !== nextConfig || !hasDocRecord(POMO_CONFIG_DOC)) && !(pureDefault && !hasDocRecord(POMO_CONFIG_DOC))) {
        putDoc(POMO_CONFIG_DOC, 'pomodoro-config', configDoc(store), { notify: false });
      }
      for (const s of nextLog) {
        const id = logDocId(s);
        nextIds.add(id);
        if (active.has(id) && JSON.stringify(active.get(id)) === JSON.stringify(s)) continue;
        putDoc(id, 'pomodoro-log', s, { notify: false });
      }
      for (const id of active.keys()) {
        if (nextIds.has(id)) continue;
        deleteDoc(id, { notify: false });
      }
    });
  } catch (error) {
    // The local mirror above keeps the timer and log; they upload on the next sync.
    console.warn('Could not store the study timer in synced documents', error);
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
