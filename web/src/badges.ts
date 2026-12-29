// Achievements and rank badges. Everything is worked out on this device from the
// student's own work, so badges unlock offline and sync to the profile when online.
import type { App } from './app';
import { loadPomo } from './pomodoro';
import { localProfile, normalizeRole, saveLocalProfile } from './profileStore';
import { isBuiltInCard } from './derive';
import type { AccountRole } from './types';

export interface BadgeDef {
  id: string;
  label: string;
  description: string;
  icon: string;
  kind: 'achievement' | 'rank';
  goal: number;
}

export interface BadgeState extends BadgeDef {
  earned: boolean;
  progress: number;
  percent: number;
}

export const ACHIEVEMENTS: BadgeDef[] = [
  { id: 'first-steps', label: 'First steps', description: 'Review your first flashcard.', icon: 'sparkles', kind: 'achievement', goal: 1 },
  { id: 'warming-up', label: 'Warming up', description: 'Review 100 flashcards.', icon: 'flame', kind: 'achievement', goal: 100 },
  { id: 'card-master', label: 'Card master', description: 'Review 1,000 flashcards.', icon: 'trophy', kind: 'achievement', goal: 1000 },
  { id: 'focus-first', label: 'Focus first', description: 'Finish your first focus block.', icon: 'timer', kind: 'achievement', goal: 1 },
  { id: 'deep-work', label: 'Deep work', description: 'Focus for 10 hours in total.', icon: 'brain', kind: 'achievement', goal: 600 },
  { id: 'marathon', label: 'Marathon', description: 'Focus for 40 hours in total.', icon: 'medal', kind: 'achievement', goal: 2400 },
  { id: 'streak-3', label: '3-day streak', description: 'Study on three days in a row.', icon: 'flame', kind: 'achievement', goal: 3 },
  { id: 'streak-7', label: 'Week streak', description: 'Study on seven days in a row.', icon: 'rocket', kind: 'achievement', goal: 7 },
  { id: 'streak-30', label: 'Month streak', description: 'Study on thirty days in a row.', icon: 'award', kind: 'achievement', goal: 30 },
  { id: 'note-taker', label: 'Note taker', description: 'Keep five active notes in your vault.', icon: 'notebook-pen', kind: 'achievement', goal: 5 },
  { id: 'task-finisher', label: 'Task finisher', description: 'Complete 25 tasks.', icon: 'list-checks', kind: 'achievement', goal: 25 },
  { id: 'card-creator', label: 'Card creator', description: 'Write 10 flashcards of your own.', icon: 'square-pen', kind: 'achievement', goal: 10 },
  { id: 'green-light', label: 'Green light', description: 'Mark 25 topics green on your RAG tracker.', icon: 'circle-check', kind: 'achievement', goal: 25 },
  { id: 'broad-and-balanced', label: 'Broad and balanced', description: 'Focus on four different subjects.', icon: 'library', kind: 'achievement', goal: 4 },
];

export const RANK_BADGES: BadgeDef[] = [
  { id: 'rank-free', label: 'Free Plan', description: 'Learning with Keystone.', icon: 'user-round', kind: 'rank', goal: 1 },
  { id: 'rank-pro', label: 'PRO', description: 'Keystone PRO member.', icon: 'star', kind: 'rank', goal: 1 },
  { id: 'rank-vip', label: 'VIP', description: 'Keystone VIP member.', icon: 'gem', kind: 'rank', goal: 1 },
  { id: 'rank-admin', label: 'Admin', description: 'Helps run the Keystone community.', icon: 'shield-check', kind: 'rank', goal: 1 },
  { id: 'rank-owner', label: 'Owner', description: 'The Keystone founder.', icon: 'crown', kind: 'rank', goal: 1 },
];

export function rankBadgeId(role?: string | null): string {
  return `rank-${normalizeRole(role)}`;
}

export function badgeById(id: string): BadgeDef | undefined {
  return [...ACHIEVEMENTS, ...RANK_BADGES].find((b) => b.id === id);
}

interface Counts {
  reviews: number;
  focusSessions: number;
  focusMinutes: number;
  streak: number;
  notes: number;
  tasksDone: number;
  ownCards: number;
  green: number;
  focusSubjects: number;
}

function countsFor(app: App): Counts {
  const ws = app.ws;
  const reviews = (ws.review_logs || []).filter((r) => !r.deleted).length;
  const tasksDone = (ws.tasks || []).filter((t) => !t.deleted && t.done).length;
  const green = (ws.rag_marks || []).filter((m) => !m.deleted && m.status === 'green').length;
  // Cards the student wrote themselves, not Keystone's ready-made starter cards.
  const ownCards = (ws.cards || []).filter((c) => !c.deleted && !isBuiltInCard(c)).length;
  let focusSessions = 0;
  let focusMinutes = 0;
  const subjects = new Set<string>();
  try {
    for (const s of loadPomo().log) {
      if (s.mode !== 'focus') continue;
      focusSessions += 1;
      focusMinutes += Math.max(0, Math.round(s.minutes));
      if (s.subjectId) subjects.add(s.subjectId);
    }
  } catch {
    /* ignore */
  }
  return {
    reviews,
    focusSessions,
    focusMinutes,
    streak: app.analytics.streak || 0,
    notes: app.analytics.active_notes || 0,
    tasksDone,
    ownCards,
    green,
    focusSubjects: subjects.size,
  };
}

function progressFor(id: string, c: Counts): number {
  switch (id) {
    case 'first-steps': return c.reviews;
    case 'warming-up': return c.reviews;
    case 'card-master': return c.reviews;
    case 'focus-first': return c.focusSessions;
    case 'deep-work': return c.focusMinutes;
    case 'marathon': return c.focusMinutes;
    case 'streak-3': return c.streak;
    case 'streak-7': return c.streak;
    case 'streak-30': return c.streak;
    case 'note-taker': return c.notes;
    case 'task-finisher': return c.tasksDone;
    case 'card-creator': return c.ownCards;
    case 'green-light': return c.green;
    case 'broad-and-balanced': return c.focusSubjects;
    default: return 0;
  }
}

/** All achievements with progress, plus the rank badge for the account's role. */
export function computeBadges(app: App): BadgeState[] {
  const c = countsFor(app);
  const role: AccountRole = normalizeRole(app.ui.account?.role);
  const list: BadgeState[] = ACHIEVEMENTS.map((def) => {
    const progress = Math.max(0, progressFor(def.id, c));
    return { ...def, progress: Math.min(progress, def.goal), percent: Math.min(100, Math.round((progress / def.goal) * 100)), earned: progress >= def.goal };
  });
  const rankDef = RANK_BADGES.find((b) => b.id === rankBadgeId(role)) || RANK_BADGES[0];
  list.push({ ...rankDef, progress: 1, percent: 100, earned: true });
  return list;
}

export function earnedBadgeIds(app: App): string[] {
  return computeBadges(app).filter((b) => b.earned).map((b) => b.id);
}

/** The badge ids the student chose to share (all earned badges until they pick fewer). */
export function sharedBadgeIds(app: App): string[] {
  const local = localProfile(app);
  if (local.badges.length > 0) return local.badges;
  return earnedBadgeIds(app);
}

function seenKey(app: App): string {
  return `keystone.badges.seen.${app.ui.account?.user?.id || 'local'}`;
}

/**
 * Check for new achievements, show a toast for each new one and sync the badge list
 * to the account profile. Returns the ids that unlocked now.
 */
export function checkBadges(app: App): string[] {
  const earned = earnedBadgeIds(app);
  const local = localProfile(app);
  const merged = Array.from(new Set([...local.badges, ...earned]));
  if (merged.length !== local.badges.length) {
    saveLocalProfile(app, { badges: merged });
  }
  let seen: string[] = [];
  let firstRun = false;
  try {
    const raw = localStorage.getItem(seenKey(app));
    if (!raw) firstRun = true;
    else seen = JSON.parse(raw) as string[];
  } catch {
    firstRun = true;
  }
  const fresh = earned.filter((id) => !seen.includes(id));
  try {
    localStorage.setItem(seenKey(app), JSON.stringify(Array.from(new Set([...seen, ...earned]))));
  } catch {
    /* ignore */
  }
  if (firstRun) return [];
  for (const id of fresh) {
    const def = badgeById(id);
    if (def) app.toast(`Badge unlocked: ${def.label} — ${def.description}`, 'success');
  }
  return fresh;
}
