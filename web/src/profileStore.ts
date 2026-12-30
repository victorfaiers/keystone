// Local profile, friends cache and weekly study time.
// The profile works offline: changes are saved on this device first and pushed to the
// account when a connection is available. Friends and shared study time need an account.
import type { App } from './app';
import { fetchSocial, saveAccountCache, updateAccountProfile } from './core';
import { loadPomo } from './pomodoro';
import { syncStudySessions } from './studyStats';
import type { AccountPayload, AccountRole, SocialPayload, UserProfile } from './types';
import { esc, initials } from './ui';

const PROFILE_KEY = 'keystone.profile.v1';
const SOCIAL_KEY = 'keystone.social.v1';
const WEEK_MS = 7 * 86400000;

export interface LocalProfile {
  bio: string;
  avatar: string;
  tags: string[];
  badges: string[];
  show_badges: boolean;
  share_study_time: boolean;
  allow_friends: boolean;
  /** When true, only accepted friends can see the photo, bio, tags, badges and focus time. */
  private_profile: boolean;
  /** Local switch: turn the whole friends and sharing system off. */
  social_enabled: boolean;
  /** True when profile changes made offline still need to reach the account. */
  pending: boolean;
}

/** Curated profile tags. Students pick up to five, so tags stay tidy and useful. */
export const CURATED_TAGS = [
  'Year 10', 'Year 11', 'Year 12', 'Year 13', 'GCSE', 'A-Level', 'Flashcards', 'Past papers',
  'Notes', 'Science', 'Maths', 'English', 'Humanities', 'Languages', 'Computer science',
  'Creative arts', 'Sport', 'Exam sprint', 'Quiet learner', 'Group reviser',
];

export const ROLE_INFO: Record<AccountRole, { label: string; short: string; tone: string; icon: string }> = {
  free: { label: 'Free Plan', short: 'Free', tone: 'free', icon: 'user-round' },
  pro: { label: 'PRO', short: 'PRO', tone: 'pro', icon: 'star' },
  vip: { label: 'VIP', short: 'VIP', tone: 'vip', icon: 'gem' },
  admin: { label: 'Admin', short: 'Admin', tone: 'admin', icon: 'shield-check' },
  owner: { label: 'Owner', short: 'Owner', tone: 'owner', icon: 'crown' },
};

/** Map old or unknown role names to a plan role. Legacy "user" becomes the Free Plan. */
export function normalizeRole(role?: string | null): AccountRole {
  const r = String(role || '').toLowerCase();
  if (r === 'owner' || r === 'admin' || r === 'vip' || r === 'pro') return r;
  return 'free';
}

export function roleInfo(role?: string | null): { label: string; short: string; tone: string; icon: string } {
  return ROLE_INFO[normalizeRole(role)];
}

/** Small coloured plan chip used on profiles, friend rows and the admin panel. */
export function roleChip(role?: string | null, extra = ''): string {
  const info = roleInfo(role);
  return `<span class="role-chip role-${info.tone} ${extra}">${`<i data-lucide="${info.icon}" aria-hidden="true"></i>`}${esc(info.label)}</span>`;
}

function emptyLocal(): LocalProfile {
  return { bio: '', avatar: '', tags: [], badges: [], show_badges: true, share_study_time: true, allow_friends: true, private_profile: false, social_enabled: true, pending: false };
}

function readMap(): Record<string, LocalProfile> {
  try {
    const parsed = JSON.parse(localStorage.getItem(PROFILE_KEY) || '{}') as Record<string, LocalProfile>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeMap(map: Record<string, LocalProfile>): void {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(map));
  } catch {
    /* storage may be unavailable or full */
  }
}

/** Local profile bucket: the signed-in user id, or "local" for device-only use. */
function whoFor(app: App): string {
  return app.ui.account?.user?.id || 'local';
}

function fromServer(profile?: Partial<UserProfile>): LocalProfile {
  return {
    bio: profile?.bio || '',
    avatar: profile?.avatar || '',
    tags: Array.isArray(profile?.tags) ? profile.tags.slice(0, 5) : [],
    badges: Array.isArray(profile?.badges) ? profile.badges.slice(0, 40) : [],
    show_badges: profile?.show_badges !== false,
    share_study_time: profile?.share_study_time !== false,
    allow_friends: profile?.allow_friends !== false,
    private_profile: profile?.private_profile === true,
    social_enabled: true,
    pending: false,
  };
}

/** The profile shown in the app: local edits win while they wait to sync. */
export function localProfile(app: App): LocalProfile {
  const map = readMap();
  const who = whoFor(app);
  if (!map[who]) {
    map[who] = fromServer(app.ui.account?.profile);
    writeMap(map);
  }
  return map[who];
}

export function saveLocalProfile(app: App, patch: Partial<LocalProfile>): LocalProfile {
  const map = readMap();
  const who = whoFor(app);
  const base = map[who] || fromServer(app.ui.account?.profile);
  const next: LocalProfile = { ...base, ...patch, pending: Boolean(app.ui.account) };
  map[who] = next;
  writeMap(map);
  if (app.ui.account) void pushLocalProfile(app);
  return next;
}

/** Called after the server sends the account profile. Pending offline edits are kept. */
export function applyServerProfile(app: App, payload: AccountPayload): void {
  if (!payload.profile) return;
  void app;
  const map = readMap();
  const who = payload.user?.id || 'local';
  const existing = map[who];
  if (existing?.pending) return;
  const server = fromServer(payload.profile);
  // First sign-in after using Keystone without an account: keep the local picture, bio and
  // tags and push them to the new account. The friends switch is local, so it is always kept.
  const guest = who !== 'local' ? map['local'] : undefined;
  if (!existing && guest && (guest.avatar || guest.bio || guest.tags.length > 0)) {
    map[who] = {
      ...server,
      bio: guest.bio || server.bio,
      avatar: guest.avatar || server.avatar,
      tags: guest.tags.length > 0 ? guest.tags : server.tags,
      social_enabled: guest.social_enabled,
      pending: true,
    };
    writeMap(map);
    return;
  }
  map[who] = { ...server, social_enabled: existing?.social_enabled ?? true, pending: false };
  writeMap(map);
}

/** Push profile fields to the account. Safe to call offline: pending stays true and retries later. */
export async function pushLocalProfile(app: App): Promise<boolean> {
  const account = app.ui.account;
  if (!account) return true;
  const who = whoFor(app);
  const profile = readMap()[who];
  if (!profile || !profile.pending) return true;
  try {
    const payload = await updateAccountProfile({
      bio: profile.bio,
      avatar: profile.avatar,
      tags: profile.tags,
      badges: profile.badges,
      show_badges: profile.show_badges,
      share_study_time: profile.share_study_time,
      allow_friends: profile.allow_friends,
      private_profile: profile.private_profile,
    });
    const map = readMap();
    const current = map[who];
    // Only clear pending when nothing new was edited while the request was in flight.
    if (current && current.pending && JSON.stringify({ ...current, pending: false }) === JSON.stringify({ ...profile, pending: false })) {
      map[who] = { ...fromServer(payload.profile), social_enabled: current.social_enabled, pending: false };
      writeMap(map);
    }
    if (payload.user && payload.profile) {
      saveAccountCache(payload);
      app.applyAccountPayload({ ...payload, token: undefined });
    }
    if (app.ui.modal === 'settings' || app.ui.route === 'social' || app.ui.modal === 'streak') app.render();
    return true;
  } catch {
    return false;
  }
}

/** Picture for an avatar circle: the chosen image, or initials when there is none. */
export function avatarContent(name: string, avatar?: string | null): string {
  const pic = (avatar || '').trim();
  if (pic && pic.startsWith('data:image/')) return `<img class="avatar-img" src="${esc(pic)}" alt="" />`;
  return esc(initials(name || 'K'));
}

/** The signed-in (or device) profile picture, if one was chosen. */
export function profileAvatar(app: App): string {
  return localProfile(app).avatar || '';
}

// ----------------------------- study time -----------------------------

/** ISO week key (for example 2026-W52), the same format the server uses. */
export function weekKey(d = new Date()): string {
  const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((date.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${date.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

/** Local Monday 00:00 of the current week. */
function localMonday(now = new Date()): number {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const offset = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - offset);
  return d.getTime();
}

/** Focus minutes from the Pomodoro log for this week. Works offline. */
export function focusMinutesThisWeek(app: App, now = new Date()): number {
  const start = localMonday(now);
  void app;
  try {
    return loadPomo().log
      .filter((s) => s.mode === 'focus' && s.at >= start && s.at <= now.getTime() + 60000)
      .reduce((sum, s) => sum + Math.max(0, Math.round(s.minutes)), 0);
  } catch {
    return 0;
  }
}

/** Focus minutes per day for this week (Monday first), for a small bar chart. */
export function focusWeekDays(app: App, now = new Date()): { label: string; minutes: number; today: boolean }[] {
  const start = localMonday(now);
  const labels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const totals = [0, 0, 0, 0, 0, 0, 0];
  try {
    for (const s of loadPomo().log) {
      if (s.mode !== 'focus') continue;
      const idx = Math.floor((s.at - start) / 86400000);
      if (idx >= 0 && idx < 7) totals[idx] += Math.max(0, Math.round(s.minutes));
    }
  } catch {
    /* ignore */
  }
  const todayIdx = Math.min(6, Math.max(0, Math.floor((now.getTime() - start) / 86400000)));
  return labels.map((label, i) => ({ label, minutes: totals[i], today: i === todayIdx }));
}

/**
 * Upload real focus sessions (merged on the server by session id) and keep the friends
 * cache in step. Runs after sign-in, reconnect, sync and each finished focus block.
 */
export async function syncStudyActivity(app: App): Promise<void> {
  if (!app.ui.account) return;
  const stats = await syncStudySessions(app);
  if (!stats) return;
  const social = loadSocialCache();
  if (social) {
    social.me.study_minutes = stats.week_minutes;
    social.me.streak_days = stats.streak_days;
    social.me.best_streak = stats.best_streak;
    social.me.today_minutes = stats.today_minutes;
    saveSocialCache(social);
  }
}

// ----------------------------- friends cache -----------------------------

export function loadSocialCache(): SocialPayload | null {
  try {
    const raw = localStorage.getItem(SOCIAL_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw) as { payload?: SocialPayload };
    const payload = p?.payload;
    if (!payload || !Array.isArray(payload.friends)) return null;
    return payload;
  } catch {
    return null;
  }
}

export function saveSocialCache(payload: SocialPayload): void {
  try {
    localStorage.setItem(SOCIAL_KEY, JSON.stringify({ at: Date.now(), payload }));
  } catch {
    /* ignore */
  }
}

export function clearSocialCache(): void {
  try {
    localStorage.removeItem(SOCIAL_KEY);
  } catch {
    /* ignore */
  }
}

/** Load friends from the account. Shows the cached list at once, so it also works offline. */
export async function refreshSocial(app: App): Promise<void> {
  if (!app.ui.account || !localProfile(app).social_enabled) return;
  // One request at a time: opening Social from a deep link can ask twice.
  if (app.ui.friends.loading) return;
  app.ui.friends.loading = true;
  app.ui.friends.error = '';
  try {
    const payload = await fetchSocial();
    saveSocialCache(payload);
    app.ui.friends.online = true;
    app.ui.friends.loaded = true;
  } catch (error) {
    app.ui.friends.online = false;
    app.ui.friends.loaded = true;
    if (!loadSocialCache()) app.ui.friends.error = error instanceof Error ? error.message : 'Could not load your friends.';
  } finally {
    app.ui.friends.loading = false;
  }
  if (app.ui.route === 'social' || app.ui.modal === 'settings' || app.ui.modal === 'streak') app.render();
}

/** Notify friends when new requests arrived since the last check (only while the app runs). */
export async function socialAfterLoad(app: App, previousIncoming: number, hadCache: boolean): Promise<void> {
  await refreshSocial(app);
  if (!hadCache) return;
  const cache = loadSocialCache();
  const count = cache?.incoming.length || 0;
  if (count > previousIncoming) {
    const { pushNotification } = await import('./notifications');
    const names = cache!.incoming.slice(0, 2).map((p) => p.name).join(', ');
    void pushNotification(app, 'social', {
      title: count === 1 ? 'New friend request' : `${count} new friend requests`,
      body: `${names || 'Someone'} wants to add you on Keystone.`,
      route: 'friends',
      tag: `friend-req-${cache!.incoming.map((p) => p.id).sort().join('-')}`,
    });
  }
}

/** Run after sign-in, boot or reconnect: push queued profile edits and share study time. */
export async function afterAccountLoaded(app: App): Promise<void> {
  if (!app.ui.account) return;
  const before = loadSocialCache()?.incoming.length || 0;
  const hadCache = Boolean(loadSocialCache());
  await pushLocalProfile(app);
  await syncStudyActivity(app);
  void socialAfterLoad(app, before, hadCache);
  const { syncNativeBackground } = await import('./notifications');
  void syncNativeBackground(app);
}

export function socialWeekStartMs(now = new Date()): number {
  return localMonday(now);
}

export function socialWeekRange(now = new Date()): { from: number; to: number } {
  const from = socialWeekStartMs(now);
  return { from, to: from + WEEK_MS };
}
