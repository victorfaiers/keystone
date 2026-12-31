import type { Analytics, Card, Deck, Note, Profile, Subject, Task, Workspace } from './types';
import { cardsForSubject } from './cardTopics';
import { taskViewsFor, type TaskView } from './taskSystem';
import { examCountdown, todayKey } from './ui';

/** Exam-date-aware goal boost: nearer exams mean a bigger Smart Mix session. */
export interface ExamSprint {
  days: number;
  passed: boolean;
  active: boolean;
  factor: number;
  sprintGoal: number;
}

export function examSprint(profile: Profile): ExamSprint {
  const exam = examCountdown(profile.exam_date);
  const factor = exam.passed ? 1 : exam.days <= 14 ? 2 : exam.days <= 30 ? 1.5 : exam.days <= 60 ? 1.25 : 1;
  const base = Math.max(5, profile.daily_goal || 20);
  const sprintGoal = Math.min(200, Math.ceil((base * factor) / 5) * 5);
  return { days: exam.days, passed: exam.passed, active: factor > 1 && !exam.passed, factor, sprintGoal };
}

export function activeCards(ws: Workspace): Card[] {
  return ws.cards.filter((c) => !c.deleted);
}

export function activeDecks(ws: Workspace): Deck[] {
  return ws.decks.filter((d) => !d.deleted).sort((a, b) => a.created_at - b.created_at || a.id.localeCompare(b.id));
}

/** True for Keystone's built-in subject decks, as opposed to decks the student made. */
export function isBuiltInDeck(ws: Workspace, deck: Deck): boolean {
  if (deck.title.trim().endsWith('· Starter deck')) return true;
  if (deck.description.trim().startsWith('Built-in starter cards')) return true;
  return activeCards(ws).some((c) => c.deck_id === deck.id && c.tags.includes('starter'));
}

/** True for a ready-made Keystone card. Cards the student writes are their own. */
export function isBuiltInCard(card: Card): boolean {
  return card.tags.includes('starter');
}

export function activeNotes(ws: Workspace): Note[] {
  return ws.notes.filter((n) => !n.deleted).sort((a, b) => b.updated_at - a.updated_at || a.id.localeCompare(b.id));
}

export function activeTasks(ws: Workspace): Task[] {
  return ws.tasks.filter((t) => !t.deleted);
}

export function subjectInfo(catalog: Subject[], id: string | null | undefined): Subject {
  if (id) {
    const found = catalog.find((s) => s.id === id);
    if (found) return found;
  }
  return {
    id: 'general',
    name: 'General',
    short_name: 'General',
    category: 'Other',
    icon: 'book-open',
    color: '#245a45',
    spec: '',
    qualification: '',
    is_core: false,
    tiered: false,
    topics: [],
  };
}

export function tierFor(profile: Profile | null, subjectId: string | null | undefined): string | null {
  if (!profile || !subjectId) return null;
  if (subjectId === 'mathematics') return profile.maths_tier === 'higher' ? 'Higher' : 'Foundation';
  if (['combined-science', 'biology', 'chemistry', 'physics'].includes(subjectId)) {
    return profile.science_tier === 'higher' ? 'Higher' : 'Foundation';
  }
  return null;
}

export function subjectIds(profile: Profile | null): string[] {
  if (!profile) return [];
  const ids = ['english-language'];
  if (profile.english_lit) ids.push('english-literature');
  ids.push('mathematics');
  // Combined Science is shown as three separate sciences. The route only changes the curriculum.
  ids.push('biology', 'chemistry', 'physics');
  for (const option of profile.options) if (!ids.includes(option)) ids.push(option);
  return ids;
}

export interface SubjectStats {
  total: number;
  due: number;
  mastered: number;
  learning: number;
  fresh: number;
  suspended: number;
  masteryPct: number;
  deckId: string | null;
}

export function subjectStats(ws: Workspace, subjectId: string, now = Date.now()): SubjectStats {
  const cards = cardsForSubject(ws, subjectId);
  const due = cards.filter((c) => !c.suspended && c.due_at <= now).length;
  const mastered = cards.filter((c) => c.state === 'review' && c.stability >= 21).length;
  const learning = cards.filter((c) => c.state === 'learning' || c.state === 'relearning').length;
  const fresh = cards.filter((c) => c.state === 'new').length;
  const suspended = cards.filter((c) => c.suspended).length;
  const isScience = ['biology', 'chemistry', 'physics'].includes(subjectId);
  const deck = activeDecks(ws).find((d) => d.subject_id === subjectId)
    || (isScience && ws.profile?.science_route === 'combined' ? activeDecks(ws).find((d) => d.subject_id === 'combined-science') : undefined);
  const masteryPct = cards.length === 0 ? 0 : Math.round((mastered / cards.length) * 100);
  return { total: cards.length, due, mastered, learning, fresh, suspended, masteryPct, deckId: deck?.id ?? null };
}

export function deckStats(ws: Workspace, deckId: string, now = Date.now()): { total: number; due: number; mastered: number; pct: number } {
  const cards = activeCards(ws).filter((c) => c.deck_id === deckId);
  const due = cards.filter((c) => !c.suspended && c.due_at <= now).length;
  const mastered = cards.filter((c) => c.state === 'review' && c.stability >= 21).length;
  return { total: cards.length, due, mastered, pct: cards.length === 0 ? 0 : Math.round((mastered / cards.length) * 100) };
}

export function emptyAnalytics(): Analytics {
  return {
    streak: 0, reviewed_today: 0, due_now: 0, total_cards: 0, new_cards: 0, learning_cards: 0, review_cards: 0,
    mastered_cards: 0, suspended_cards: 0, retention_30d: 0, reviews_last_7_days: [], activity_28: [],
    tasks_due_today: 0, tasks_done_today: 0, active_notes: 0,
  };
}

export interface TaskBuckets {
  overdue: TaskView[];
  today: TaskView[];
  upcoming: TaskView[];
  noDate: TaskView[];
  open: TaskView[];
  done: TaskView[];
  todayCount: number;
  upcomingCount: number;
  openCount: number;
  completedCount: number;
}

export function taskBuckets(ws: Workspace, today = todayKey()): TaskBuckets {
  // Views roll repeating homework forward: week numbers, due dates and weekly done state.
  const tasks = taskViewsFor(ws, today);
  const priorityRank = { high: 0, medium: 1, low: 2 } as const;
  const open = tasks.filter((t) => !t.done);
  const done = tasks
    .filter((t) => t.done)
    .sort((a, b) => (b.completed_at || 0) - (a.completed_at || 0) || b.updated_at - a.updated_at);
  const overdue = open.filter((t) => t.due_date && t.due_date < today);
  overdue.sort((a, b) => (a.due_date || '').localeCompare(b.due_date || '') || priorityRank[a.priority] - priorityRank[b.priority]);
  const dueToday = open.filter((t) => t.due_date === today);
  const upcoming = open.filter((t) => t.due_date && t.due_date > today);
  const noDate = open.filter((t) => !t.due_date);
  dueToday.sort((a, b) => priorityRank[a.priority] - priorityRank[b.priority] || a.created_at - b.created_at);
  upcoming.sort((a, b) => (a.due_date || '').localeCompare(b.due_date || '') || priorityRank[a.priority] - priorityRank[b.priority]);
  return {
    overdue, today: dueToday, upcoming, noDate, open, done,
    todayCount: overdue.length + dueToday.length,
    upcomingCount: upcoming.length,
    openCount: open.length,
    completedCount: done.length,
  };
}

export function activeSubjectIds(catalog: Subject[]): string[] {
  return catalog.filter((s) => !s.is_core).map((s) => s.id);
}
