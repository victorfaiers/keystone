// Smart, quiet notifications for updates, tasks, study blocks, friends and admin alerts.
// Battery-friendly: work is throttled, notifications are grouped and de-duplicated,
// quiet hours silence the app, and Android uses one inexact daily alarm for task digests.
import type { App } from './app';
import { apiFetch, isAppShell, isMobileShell, isOnline, nativeBackgroundAuth, nativeInvoke } from './core';
import { defaultRevisionSubjects, buildWeekPlan, keyFromUtcMs, loadCalendar, loadRevisionStore, loadUserEvents, loadWeeklyPlan, mondayOf, normalizeRevisionConfig } from './revision';
import { dateKeyFromLocal } from './revision';
import { subjectIds, subjectInfo, taskBuckets } from './derive';
import { todayKey } from './ui';
import { loadSocialCache } from './profileStore';

export type NotifyCategory = 'updates' | 'tasks' | 'study' | 'social' | 'admin';

export interface NotifySettings {
  enabled: boolean;
  updates: boolean;
  tasks: boolean;
  study: boolean;
  social: boolean;
  admin: boolean;
  quiet: boolean;
  /** Quiet hours start hour (0–23) and end hour (0–23). */
  quietStart: number;
  quietEnd: number;
  /** Local hour for the daily task reminder (0–23). */
  taskHour: number;
}

export interface NotifyItem {
  id: string;
  category: NotifyCategory;
  title: string;
  body: string;
  at: number;
  route: string;
  tag: string;
  read: boolean;
  /** Social notification: the friend who sent the message (shown when you have their chat open). */
  actor?: string;
  /** Social notification: the message or friend request it stands for. */
  key?: string;
}

export interface NotifyInput {
  title: string;
  body: string;
  route?: string;
  tag?: string;
  actor?: string;
  key?: string;
}

/** One friend request or direct message that can have a notification. */
export interface SocialNotice {
  /** Stable id: `msg:<message id>` for a message, `req:<request id>` for a friend request. */
  key: string;
  title: string;
  body: string;
  route: string;
  actor: string;
  /** True when the student already read it (the chat is open, or the request is no longer waiting). */
  read: boolean;
}

const SETTINGS_KEY = 'keystone.notify.v1';
const HISTORY_KEY = 'keystone.notifications.v1';
const TASKS_AT_KEY = 'keystone.notify.tasksAt';
const ADMIN_AT_KEY = 'keystone.notify.adminAt';
const ADMIN_SINCE_KEY = 'keystone.notify.adminSince';
const HISTORY_MAX = 20;
const ADMIN_EVERY_MS = 6 * 3600 * 1000;

export const DEFAULT_NOTIFY: NotifySettings = {
  enabled: true,
  updates: true,
  tasks: true,
  study: true,
  social: true,
  admin: true,
  quiet: true,
  quietStart: 22,
  quietEnd: 7,
  taskHour: 17,
};

export const NOTIFY_CATEGORIES: { key: NotifyCategory; label: string; description: string; icon: string }[] = [
  { key: 'updates', label: 'App and server updates', description: 'When a newer Keystone app or server version is ready. On Android, closed-app checks run about every 6 hours.', icon: 'download' },
  { key: 'tasks', label: 'Task reminders', description: 'One short daily reminder when homework is due or overdue. On Android this works even when Keystone is closed.', icon: 'list-checks' },
  { key: 'study', label: 'Study blocks', description: 'A nudge 10 minutes before a revision block on your timetable (while Keystone is open).', icon: 'timer' },
  { key: 'social', label: 'Friends', description: 'New friend requests and accepted requests. On Android, also checked in the background about every 6 hours.', icon: 'users' },
  { key: 'admin', label: 'Admin alerts', description: 'New feedback and server updates. Only for admin accounts. On Android, also checked in the background about every 6 hours.', icon: 'shield-check' },
];

function clampHour(v: unknown, fallback: number): number {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(23, Math.max(0, Math.round(n)));
}

export function loadNotifySettings(): NotifySettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_NOTIFY };
    const p = JSON.parse(raw) as Partial<NotifySettings>;
    return {
      enabled: p.enabled !== false,
      updates: p.updates !== false,
      tasks: p.tasks !== false,
      study: p.study !== false,
      social: p.social !== false,
      admin: p.admin !== false,
      quiet: p.quiet !== false,
      quietStart: clampHour(p.quietStart, DEFAULT_NOTIFY.quietStart),
      quietEnd: clampHour(p.quietEnd, DEFAULT_NOTIFY.quietEnd),
      taskHour: clampHour(p.taskHour, DEFAULT_NOTIFY.taskHour),
    };
  } catch {
    return { ...DEFAULT_NOTIFY };
  }
}

export function saveNotifySettings(patch: Partial<NotifySettings>): NotifySettings {
  const next = { ...loadNotifySettings(), ...patch };
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
  } catch {
    /* ignore */
  }
  return next;
}

export function loadNotifyHistory(): NotifyItem[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const list = JSON.parse(raw) as NotifyItem[];
    return Array.isArray(list) ? list.filter((n) => n && typeof n.title === 'string').slice(0, HISTORY_MAX) : [];
  } catch {
    return [];
  }
}

function saveHistory(list: NotifyItem[]): void {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(list.slice(0, HISTORY_MAX)));
  } catch {
    /* ignore */
  }
}

export function getNotify(id: string): NotifyItem | undefined {
  return loadNotifyHistory().find((n) => n.id === id);
}

export function markNotifyRead(id: string): void {
  saveHistory(loadNotifyHistory().map((n) => (n.id === id ? { ...n, read: true } : n)));
}

export function unreadCount(): number {
  return loadNotifyHistory().filter((n) => !n.read).length;
}

/**
 * Count unread notifications, with unread messages and friend requests from the last social
 * snapshot added in. The server marks messages read when the chat opens, so this number
 * goes down as soon as they are read.
 */
export function badgeCount(): number {
  const cache = loadSocialCache();
  const social = (cache?.incoming?.length || 0) + (Number(cache?.me?.unread_messages) || 0);
  return unreadCount() + social;
}

export function markAllRead(): void {
  saveHistory(loadNotifyHistory().map((n) => ({ ...n, read: true })));
}

export function clearNotifyHistory(): void {
  saveHistory([]);
}

/** Put a snapshot back after "Clear all" (Undo), keeping any notifications that arrived since. */
export function replaceNotifyHistory(items: NotifyItem[]): void {
  const current = loadNotifyHistory();
  const seen = new Set(current.map((n) => n.id));
  const restored = items.filter((n) => !seen.has(n.id));
  saveHistory([...current, ...restored].sort((a, b) => b.at - a.at));
}

export function inQuietHours(s = loadNotifySettings(), now = new Date()): boolean {
  if (!s.quiet || s.quietStart === s.quietEnd) return false;
  const h = now.getHours();
  return s.quietStart < s.quietEnd ? h >= s.quietStart && h < s.quietEnd : h >= s.quietStart || h < s.quietEnd;
}

/** True when this category may notify right now (switched on, not in quiet hours). */
export function categoryAllowed(category: NotifyCategory, s = loadNotifySettings()): boolean {
  if (!s.enabled || !s[category]) return false;
  if (category === 'admin') return true; // Admin alerts are rare and important.
  return !inQuietHours(s);
}

function showNativeNotification(item: NotifyItem): void {
  if (!isAppShell()) return;
  void (async () => {
    try {
      if (isMobileShell()) await nativeInvoke('notify_permission');
      await nativeInvoke('notify_send', { title: item.title, body: item.body, route: item.route, tag: item.tag || item.id });
    } catch (error) {
      console.warn('Native notification failed', error);
    }
  })();
}

/**
 * Bring the social notifications in step with the server snapshot: a new message or friend
 * request adds a notification for the receiver, and a message that was read, or a request
 * that is no longer waiting, removes its notification. Call it after every social refresh.
 */
export function syncSocialNotifications(app: App, opts: { notify?: boolean } = {}): void {
  const cache = loadSocialCache();
  if (!cache) return;
  const wanted: SocialNotice[] = [];
  for (const f of cache.friends || []) {
    const unread = Number(f.unread) || 0;
    if (unread <= 0 || !f.last_message || f.last_message_from_me) continue;
    const preview = f.last_message.length > 90 ? `${f.last_message.slice(0, 89)}…` : f.last_message;
    wanted.push({
      key: `msg:${f.id}:${f.last_message_at || 0}:${unread}`,
      title: `New message from ${f.name}`,
      body: preview,
      route: 'messages',
      actor: f.id,
      read: false,
    });
  }
  for (const p of cache.incoming || []) {
    wanted.push({
      key: `req:${p.request_id || p.id}`,
      title: 'New friend request',
      body: `${p.name} (@${p.username}) wants to add you on Keystone.`,
      route: 'friends',
      actor: p.id,
      read: false,
    });
  }
  const s = app.ui.social;
  const openChat = app.ui.route === 'social' && s.tab === 'messages' && s.chatWith && !app.ui.friends.error ? s.chatWith : '';
  const history = loadNotifyHistory();
  let list = [...history];
  let changed = false;
  // 1. Read or gone: remove the matching social notifications.
  list = list.filter((n) => {
    if (n.category !== 'social') return true;
    const want = wanted.find((w) => w.key === n.key);
    if (!want) {
      changed = true;
      return false;
    }
    if (want.read || (n.actor && n.actor === openChat)) {
      changed = true;
      return false;
    }
    return true;
  });
  // 2. New: one notification per friend, request or message, and only when alerts are allowed.
  const now = Date.now();
  const settings = loadNotifySettings();
  const allow = opts.notify !== false && categoryAllowed('social', settings);
  const fresh: NotifyItem[] = [];
  for (const w of wanted) {
    if (w.read || w.actor === openChat) continue;
    const existing = list.find((n) => n.category === 'social' && n.key === w.key);
    if (existing) {
      // Same message or request, newer wording (for example the unread count changed).
      if (existing.title !== w.title || existing.body !== w.body) {
        list = list.map((n) => (n.id === existing.id ? { ...n, title: w.title, body: w.body } : n));
        changed = true;
      }
      continue;
    }
    const older = list.filter((n) => n.category === 'social' && n.actor === w.actor);
    if (older.length > 0) {
      // A newer message from the same friend replaces the older one instead of stacking up.
      if (older.length > 1 || older.some((n) => n.read)) {
        list = list.filter((n) => !(n.category === 'social' && n.actor === w.actor));
      }
      continue;
    }
    if (!allow) continue;
    fresh.push({
      id: `nt-${now}-${Math.random().toString(36).slice(2, 7)}`,
      category: 'social',
      title: w.title,
      body: w.body,
      at: now + fresh.length,
      route: w.route,
      tag: w.key,
      read: false,
      actor: w.actor,
      key: w.key,
    });
  }
  if (fresh.length > 0) {
    list = [...fresh.reverse(), ...list];
    changed = true;
  }
  if (!changed) return;
  saveHistory(list);
  refreshNotifyDots();
  for (const item of fresh) showNativeNotification(item);
  if (app.ui.modal === 'notifications') app.render();
}

/** Update the unread dots in the top bar and Android app bar without a full re-render. */
export function refreshNotifyDots(): void {
  const unread = badgeCount();
  document.querySelectorAll<HTMLElement>('[data-notify-dot]').forEach((el) => {
    el.hidden = unread === 0;
    el.textContent = unread > 9 ? '9+' : String(unread);
  });
}

/**
 * Record a notification, show a native notification in the app shells and update the
 * in-app inbox. Returns false when it was skipped (category off, quiet hours, duplicate).
 */
export async function pushNotification(app: App, category: NotifyCategory, input: NotifyInput, opts: { force?: boolean } = {}): Promise<boolean> {
  const settings = loadNotifySettings();
  if (!opts.force && !categoryAllowed(category, settings)) return false;
  const history = loadNotifyHistory();
  const now = Date.now();
  const tag = input.tag || '';
  if (!opts.force && tag) {
    const duplicate = history.find((n) => n.tag === tag && now - n.at < 12 * 3600 * 1000);
    if (duplicate) return false;
  }
  const item: NotifyItem = {
    id: `nt-${now}-${Math.random().toString(36).slice(2, 7)}`,
    category,
    title: input.title,
    body: input.body,
    at: now,
    route: input.route || '',
    tag,
    read: false,
    ...(input.actor ? { actor: input.actor } : {}),
    ...(input.key ? { key: input.key } : {}),
  };
  saveHistory([item, ...history].slice(0, HISTORY_MAX));
  refreshNotifyDots();
  if (isAppShell()) {
    try {
      if (isMobileShell()) await nativeInvoke('notify_permission');
      await nativeInvoke('notify_send', { title: item.title, body: item.body, route: item.route, tag: tag || item.id });
    } catch (error) {
      console.warn('Native notification failed', error);
    }
  }
  if (app.ui.modal === 'notifications') app.render();
  return true;
}

/** Remove one notification from the inbox and the bell count (details: the cross button). */
export function removeNotify(id: string): boolean {
  if (!id) return false;
  const history = loadNotifyHistory();
  const next = history.filter((n) => n.id !== id);
  if (next.length === history.length) return false;
  saveHistory(next);
  refreshNotifyDots();
  return true;
}

/** Remove every social notification (used when the social inbox is cleared or the user blocks a friend). */
export function removeSocialNotify(opts: { actor?: string } = {}): void {
  const history = loadNotifyHistory();
  const next = history.filter((n) => !(n.category === 'social' && (!opts.actor || n.actor === opts.actor)));
  if (next.length === history.length) return;
  saveHistory(next);
  refreshNotifyDots();
}

/** Permission state for device notifications. */
export async function notifyPermissionState(): Promise<'granted' | 'denied' | 'prompt' | 'unsupported'> {
  if (typeof window === 'undefined') return 'unsupported';
  const native = (window as unknown as { Notification?: { permission?: string } }).Notification;
  if (native) {
    const p = native.permission;
    if (p === 'granted' || p === 'denied') return p;
    return 'prompt';
  }
  if (isAppShell()) return 'prompt';
  return 'unsupported';
}

/** Ask the device for permission to show notifications. Safe to call on every platform. */
export async function requestNotifyPermission(): Promise<boolean> {
  try {
    if (isMobileShell()) {
      const res = await nativeInvoke<{ granted?: boolean; asked?: boolean }>('notify_permission');
      if (res?.granted) return true;
      if (res?.asked) {
        // Android shows the system dialog; poll briefly so the caller knows the answer.
        for (let i = 0; i < 15; i += 1) {
          await new Promise((resolve) => setTimeout(resolve, 400));
          const now = await nativeInvoke<{ granted?: boolean }>('notify_permission');
          if (now?.granted) return true;
        }
        return false;
      }
    }
    const N = (window as unknown as { Notification?: { requestPermission?: () => Promise<string>; permission?: string } }).Notification;
    if (N?.requestPermission) {
      const result = await N.requestPermission();
      return result === 'granted';
    }
    if (N?.permission) return N.permission === 'granted';
  } catch {
    /* ignore */
  }
  return false;
}

/** Tell the Android shell the daily task reminder settings (one inexact alarm, no polling). */
export async function syncNativeSchedule(): Promise<void> {
  if (!isMobileShell()) return;
  const s = loadNotifySettings();
  try {
    await nativeInvoke('notify_schedule', {
      configJson: JSON.stringify({
        enabled: s.enabled && s.tasks,
        taskHour: s.taskHour,
        quiet: s.quiet,
        quietStart: s.quietStart,
        quietEnd: s.quietEnd,
      }),
    });
  } catch (error) {
    console.warn('Could not schedule Android task reminder', error);
  }
}

/**
 * Closed-app background check for Android (JobScheduler, periodic every 6 hours).
 * The native worker polls GET /api/inbox with the session token, needs a network connection,
 * skips when the battery is low and respects quiet hours. It sends nothing when nothing is new.
 * On every other platform this is a no-op.
 */
export async function syncNativeBackground(app?: App): Promise<void> {
  if (!isMobileShell()) return;
  const s = loadNotifySettings();
  const auth = nativeBackgroundAuth();
  const profileReady = Boolean(app?.ws?.profile && !app.ui.onboarding && !app.ui.authGate);
  const isAdmin = Boolean(app?.ui.account?.is_admin);
  const canPoll = profileReady && Boolean(auth.token) && Boolean(auth.serverUrl);
  try {
    await nativeInvoke('background_configure', {
      configJson: JSON.stringify({
        enabled: s.enabled && canPoll,
        updates: s.updates,
        social: s.social,
        admin: s.admin && isAdmin,
        quiet: s.quiet,
        quietStart: s.quietStart,
        quietEnd: s.quietEnd,
        taskHour: s.taskHour,
        serverUrl: auth.serverUrl,
        token: auth.token,
        code: auth.code,
        since: Date.now(),
      }),
    });
  } catch (error) {
    // Older builds or non-Android shells do not have this command: ignore quietly.
    console.warn('Could not configure Android background sync', error);
  }
}

/** Daily task digest: one notification when tasks are due or overdue, at the chosen hour. */
export async function checkTaskDigest(app: App, opts: { force?: boolean } = {}): Promise<boolean> {
  if (!app.ws?.profile || app.ui.onboarding || app.ui.authGate) return false;
  const s = loadNotifySettings();
  if (!opts.force && (!s.enabled || !s.tasks)) return false;
  const today = todayKey();
  if (!opts.force) {
    try {
      if (localStorage.getItem(TASKS_AT_KEY) === today) return false;
    } catch {
      /* ignore */
    }
    if (new Date().getHours() < s.taskHour) return false;
  }
  const buckets = taskBuckets(app.ws, today);
  const due = [...buckets.overdue, ...buckets.today];
  if (due.length === 0) return false;
  const overdue = buckets.overdue.length;
  const names = due.slice(0, 2).map((t) => t.title).join(' · ');
  const more = due.length > 2 ? ` and ${due.length - 2} more` : '';
  const body = `${overdue > 0 ? `${overdue} overdue, ` : ''}${due.length} ${due.length === 1 ? 'task' : 'tasks'} due: ${names}${more}.`;
  const sent = await pushNotification(app, 'tasks', { title: 'Homework check-in', body, route: 'tasks', tag: `tasks-${today}` });
  if (sent || opts.force) {
    try {
      localStorage.setItem(TASKS_AT_KEY, today);
    } catch {
      /* ignore */
    }
  }
  return sent;
}

/** App update notification: once per version, recorded even when the popup is dismissed. */
export async function notifyUpdateAvailable(app: App, version: string): Promise<void> {
  if (!version) return;
  void pushNotification(app, 'updates', {
    title: 'Keystone update ready',
    body: `Version ${version} is available. Open Keystone to install it.`,
    route: 'settings',
    tag: `update-${version}`,
  });
}

/** Admin-only alert check: new feedback and server updates. Throttled to once every 6 hours. */
export async function checkAdminAlerts(app: App, opts: { force?: boolean } = {}): Promise<void> {
  const account = app.ui.account;
  if (!account?.is_admin || app.ui.onboarding || !isOnline()) return;
  const s = loadNotifySettings();
  if (!opts.force && (!s.enabled || !s.admin)) return;
  const now = Date.now();
  let last = 0;
  try {
    last = Number(localStorage.getItem(ADMIN_AT_KEY) || 0);
  } catch {
    /* ignore */
  }
  if (!opts.force && last > 0 && now - last < ADMIN_EVERY_MS) return;
  try {
    const since = Number(localStorage.getItem(ADMIN_SINCE_KEY) || 0) || 0;
    const res = await apiFetch(`/api/admin/notifications?since=${since}`, { cache: 'no-store' });
    if (!res.ok) {
      // Not allowed any more (role changed): back off for the full window.
      localStorage.setItem(ADMIN_AT_KEY, String(now));
      return;
    }
    const data = (await res.json()) as { new_feedback?: number; open_feedback?: number; update_available?: boolean; time?: string };
    const fresh = Number(data.new_feedback || 0);
    if (fresh > 0) {
      void pushNotification(app, 'admin', {
        title: fresh === 1 ? 'New feedback' : `${fresh} new feedback messages`,
        body: `${fresh === 1 ? 'A student sent' : 'Students sent'} feedback. Open the admin panel to read it.`,
        route: 'admin',
        tag: `admin-feedback-${data.time || now}`,
      });
    }
    if (data.update_available) {
      void pushNotification(app, 'admin', {
        title: 'Server update available',
        body: 'A newer Keystone server version is ready in the admin panel.',
        route: 'admin',
        tag: 'admin-server-update',
      });
    }
    localStorage.setItem(ADMIN_AT_KEY, String(now));
    const stamp = data.time ? Date.parse(data.time) : NaN;
    if (Number.isFinite(stamp)) localStorage.setItem(ADMIN_SINCE_KEY, String(stamp));
  } catch {
    // Offline or server busy: try again in about 30 minutes instead of waiting 6 hours.
    try {
      localStorage.setItem(ADMIN_AT_KEY, String(now - ADMIN_EVERY_MS + 30 * 60 * 1000));
    } catch {
      /* ignore */
    }
  }
}

let lastStudyCheck = 0;

/** Remind 10 minutes before a revision block today. Runs only while the app is open. */
export async function checkStudyBlocks(app: App, now = new Date()): Promise<void> {
  if (now.getTime() - lastStudyCheck < 30000) return;
  lastStudyCheck = now.getTime();
  if (!app.ws?.profile || app.ui.onboarding || app.ui.authGate) return;
  const s = loadNotifySettings();
  if (!s.enabled || !s.study || inQuietHours(s, now)) return;
  try {
    const today = dateKeyFromLocal(now);
    const store = loadRevisionStore();
    const fallback = defaultRevisionSubjects(subjectIds(app.ws.profile));
    const config = normalizeRevisionConfig(store.config, fallback);
    const plan = buildWeekPlan(mondayOf(now), config, loadCalendar(), store.overrides, now, loadUserEvents(), loadWeeklyPlan());
    const day = plan.days.find((d) => d.date === today);
    if (!day) return;
    const nowMin = now.getHours() * 60 + now.getMinutes();
    for (const block of day.blocks) {
      if (block.done || !block.start) continue;
      const [h, m] = block.start.split(':').map(Number);
      const startMin = h * 60 + m;
      const diff = startMin - nowMin;
      if (diff < 1 || diff > 10) continue;
      const key = `keystone.notify.study.${today}.${block.subjectId}.${block.start}`;
      if (localStorage.getItem(key)) continue;
      const subject = subjectInfo(app.catalog, block.subjectId);
      const sent = await pushNotification(app, 'study', {
        title: `${subject.short_name || subject.name} revision soon`,
        body: `Your ${subject.short_name || subject.name} block starts at ${block.start}, in ${diff} minutes.`,
        route: 'timetable',
        tag: `study-${today}-${block.subjectId}-${block.start}`,
      });
      if (sent) localStorage.setItem(key, '1');
      break;
    }
  } catch {
    /* timetable data may not be ready yet */
  }
}

let notifyTimer: number | null = null;

/** Start the lightweight notification loop (one timer, once) and run the first checks. */
export function initNotifications(app: App): void {
  void syncNativeSchedule();
  void syncNativeBackground(app);
  if (notifyTimer === null) {
    notifyTimer = window.setInterval(() => {
      void checkTaskDigest(app);
      void checkStudyBlocks(app);
      void checkAdminAlerts(app);
    }, 60000);
  }
  void checkTaskDigest(app);
  void checkStudyBlocks(app);
  void checkAdminAlerts(app);
}

/** Runs when the app returns to the foreground or reconnects: catch up quietly. */
export function notificationsOnResume(app: App): void {
  void syncNativeSchedule();
  void syncNativeBackground(app);
  void checkTaskDigest(app);
  void checkStudyBlocks(app);
  void checkAdminAlerts(app);
}
