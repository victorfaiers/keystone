// Real focus sessions, synced streaks and weekly friend totals.
//
// Every finished focus block is recorded on the device in the synced Pomodoro log
// (`pomodoro-log:*` documents). This file sends those sessions to the server, where
// they are merged by session id. A session recorded offline on a phone and another
// on a laptop both count once, and the server can work out the real weekly total and
// streak for friends to see. The same numbers are worked out locally, so everything
// still shows offline and before the first sync.

import type { App } from './app';
import { isOnline, syncStudySessionsApi } from './core';
import { loadPomo } from './pomodoro';
import type { PomoSession } from './pomodoro';
import type { StudyStats, StudySyncReply } from './types';

const STATS_KEY = 'keystone.study.stats.v1';
const PUSHED_KEY = 'keystone.study.pushed.v1';
const SESSION_LIMIT = 500;
const SESSION_MAX_AGE_DAYS = 180;
const DAY_MS = 86400000;

export interface StudySessionPayload {
  id: string;
  at: number;
  minutes: number;
  subject_id: string;
  label: string;
}

interface CachedStats {
  userId: string;
  savedAt: number;
  weekKey: string;
  stats: StudyStats;
}

interface PushedMark {
  userId: string;
  count: number;
  lastId: string;
  weekKey: string;
}

/** Stable id for a focus session. The same block on any device gives the same id. */
export function sessionKey(s: PomoSession): string {
  const subject = (s.subjectId || 'none').replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 40);
  return `focus:${Math.round(s.at)}:${subject}`;
}

/** Turn the local focus log into compact sessions the server can merge. */
export function sessionPayloads(log: PomoSession[], now = Date.now()): StudySessionPayload[] {
  const newest = now + DAY_MS;
  const oldest = now - SESSION_MAX_AGE_DAYS * DAY_MS;
  const map = new Map<string, StudySessionPayload>();
  for (const s of log) {
    if (s.mode !== 'focus') continue;
    const at = Math.round(s.at);
    const minutes = Math.round(s.minutes);
    if (!Number.isFinite(at) || !Number.isFinite(minutes) || at < oldest || at > newest || minutes < 1) continue;
    const id = sessionKey(s);
    if (map.has(id)) continue;
    map.set(id, {
      id,
      at,
      minutes: Math.max(1, Math.min(240, minutes)),
      subject_id: String(s.subjectId || '').slice(0, 60),
      label: String(s.label || '').slice(0, 80),
    });
  }
  return [...map.values()].sort((a, b) => a.at - b.at).slice(-SESSION_LIMIT);
}

/** Local day number for a time (local midnight, as a whole day count). */
function localDayNumber(ms: number): number {
  const d = new Date(ms);
  return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY_MS);
}

/** ISO week key (for example 2026-W52), the same format the server uses. */
function isoWeekKey(d = new Date()): string {
  const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((date.getTime() - yearStart.getTime()) / DAY_MS + 1) / 7);
  return `${date.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

/** Local Monday 00:00 of the week that holds `now`. */
function localMonday(now: Date): number {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const offset = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - offset);
  return d.getTime();
}

/** Streak, week minutes and totals worked out from the sessions on this device. */
export function localStudyStats(log: PomoSession[], now = new Date()): StudyStats {
  const nowMs = now.getTime();
  const monday = localMonday(now);
  const today = localDayNumber(nowMs);
  const focus = log
    .filter((s) => s.mode === 'focus' && Number.isFinite(s.at) && Number.isFinite(s.minutes) && s.at <= nowMs + 60000)
    .map((s) => ({ at: s.at, minutes: Math.max(0, Math.round(s.minutes)), day: localDayNumber(s.at) }));
  let week = 0;
  let todayMinutes = 0;
  let total = 0;
  const days = new Set<number>();
  for (const s of focus) {
    if (s.at >= monday) week += s.minutes;
    if (s.day === today) todayMinutes += s.minutes;
    total += s.minutes;
    if (s.minutes > 0) days.add(s.day);
  }
  // A streak counts today when there is a session today; otherwise yesterday keeps it alive.
  let expected = days.has(today) ? today : today - 1;
  let streak = 0;
  while (days.has(expected)) {
    streak += 1;
    expected -= 1;
  }
  const sorted = [...days].sort((a, b) => a - b);
  let best = 0;
  let run = 0;
  let prev: number | null = null;
  for (const day of sorted) {
    run = prev !== null && day === prev + 1 ? run + 1 : 1;
    if (run > best) best = run;
    prev = day;
  }
  return {
    week_minutes: week,
    today_minutes: todayMinutes,
    streak_days: streak,
    best_streak: best,
    total_minutes: total,
    total_sessions: focus.length,
  };
}

function readCachedStats(userId: string): CachedStats | null {
  try {
    const raw = localStorage.getItem(STATS_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as CachedStats;
    if (!data || data.userId !== userId || !data.stats) return null;
    return data;
  } catch {
    return null;
  }
}

function statsFromReply(reply: StudySyncReply): StudyStats {
  return {
    week_minutes: Number(reply.week_minutes) || 0,
    today_minutes: Number(reply.today_minutes) || 0,
    streak_days: Number(reply.streak_days) || 0,
    best_streak: Number(reply.best_streak) || 0,
    total_minutes: Number(reply.total_minutes) || 0,
    total_sessions: Number(reply.total_sessions) || 0,
  };
}

/**
 * The numbers shown in the app: the best of the merged server totals and this device's
 * own log. A focus block that just finished shows at once, even before it is uploaded.
 */
export function studyStats(app: App, now = new Date()): StudyStats {
  const local = localStudyStats(loadPomo().log, now);
  const userId = app.ui.account?.user.id || '';
  const cached = userId ? readCachedStats(userId) : null;
  if (!cached) return local;
  const server = cached.stats;
  // Server cache from an old week or an old day must not inflate this week's numbers, and a
  // cached streak fades by one day for each day passed since it was saved.
  const sameWeek = cached.weekKey === isoWeekKey(now);
  const sameDay = new Date(cached.savedAt).toDateString() === now.toDateString();
  const daysOld = Math.max(0, localDayNumber(now.getTime()) - localDayNumber(cached.savedAt));
  const serverStreak = daysOld > 0 ? Math.max(0, (Number(server.streak_days) || 0) - daysOld) : Number(server.streak_days) || 0;
  return {
    week_minutes: Math.max(local.week_minutes, sameWeek ? server.week_minutes : 0),
    today_minutes: Math.max(local.today_minutes, sameDay ? server.today_minutes : 0),
    streak_days: Math.max(local.streak_days, serverStreak),
    best_streak: Math.max(local.best_streak, server.best_streak),
    total_minutes: Math.max(local.total_minutes, server.total_minutes),
    total_sessions: Math.max(local.total_sessions, server.total_sessions),
  };
}

/** Current streak in days (local or merged, whichever is higher). */
export function studyStreak(app: App, now = new Date()): number {
  return studyStats(app, now).streak_days;
}

/**
 * Upload focus sessions that changed since the last successful upload. Safe to call
 * often: it does nothing when offline, signed out, or when nothing changed.
 */
export async function syncStudySessions(app: App): Promise<StudyStats | null> {
  const user = app.ui.account?.user;
  if (!user || !isOnline()) return null;
  const sessions = sessionPayloads(loadPomo().log);
  const week = isoWeekKey();
  const lastId = sessions.length ? sessions[sessions.length - 1].id : '';
  const mark: PushedMark = { userId: user.id, count: sessions.length, lastId, weekKey: week };
  let unchanged = false;
  try {
    const raw = localStorage.getItem(PUSHED_KEY);
    if (raw) {
      const prev = JSON.parse(raw) as PushedMark;
      if (prev.userId === mark.userId && prev.count === mark.count && prev.lastId === mark.lastId && prev.weekKey === mark.weekKey) {
        unchanged = true;
      }
    }
  } catch {
    /* upload anyway */
  }
  // Nothing new on this device: use the cache while it is fresh, then ask the server for
  // the merged totals (sessions recorded on another device may have arrived).
  const cached = readCachedStats(user.id);
  if (unchanged && cached && Date.now() - cached.savedAt < 3 * 60 * 1000) return cached.stats;
  try {
    const reply = await syncStudySessionsApi(unchanged ? [] : sessions);
    const stats = statsFromReply(reply);
    try {
      localStorage.setItem(STATS_KEY, JSON.stringify({ userId: user.id, savedAt: Date.now(), weekKey: week, stats } satisfies CachedStats));
      localStorage.setItem(PUSHED_KEY, JSON.stringify(mark));
    } catch {
      /* storage may be full; the server copy is still right */
    }
    return stats;
  } catch {
    // Offline or server restarting: the sessions stay on the device and upload next time.
    return null;
  }
}

/** Forget cached server totals (for example after signing out or resetting). */
export function clearStudyStatsCache(): void {
  try {
    localStorage.removeItem(STATS_KEY);
    localStorage.removeItem(PUSHED_KEY);
  } catch {
    /* ignore */
  }
}

/** A few words for a streak, used on the dashboard and the friends card. */
export function streakLabel(days: number): string {
  const n = Math.max(0, Math.round(days));
  if (n <= 0) return 'Start a streak today';
  return n === 1 ? '1 day streak' : `${n} day streak`;
}
