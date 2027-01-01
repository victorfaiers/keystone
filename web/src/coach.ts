// AI study coach: reads the student's real study data (practice mistakes, weak RAG
// topics, recent practice scores, the revision timetable, tasks and focus sessions)
// and asks the AI for a short plan of what to review next. It goes through the same
// `aiChat` helper as the tutor, so the server plan limits apply and a student's own
// API key works without touching the server.
//
// A small local "next up" list is always shown, worked out on the device. It works
// offline and makes it easy to see which facts the coach is reading.

import type { App } from './app';
import { aiChat, fetchAiPlan, isOnline, ownAiKeyActive } from './core';
import { loadHistory, loadMistakes } from './examStore';
import { examWeekPaused } from './examWeek';
import type { MistakeItem } from './examStore';
import { loadPomo } from './pomodoro';
import { dateKeyFromLocal, defaultRevisionSubjects, buildWeekPlan, loadCalendar, loadRevisionStore, loadUserEvents, loadWeeklyPlan, mondayOf, normalizeRevisionConfig } from './revision';
import { subjectIds, subjectInfo, taskBuckets } from './derive';
import { findSubtopic } from './taskLinks';
import { studyStats } from './studyStats';
import type { ChatMsg } from './types';

export interface CoachWeakTopic {
  subject: string;
  topic: string;
  status: 'red' | 'amber';
}

export interface CoachMistakeStrand {
  subject: string;
  topic: string;
  wrong: number;
  due: number;
  example: string;
}

export interface CoachPractice {
  subject: string;
  title: string;
  score: number;
  date: string;
}

export interface CoachBlock {
  date: string;
  time: string;
  subject: string;
  label: string;
}

export interface CoachTask {
  title: string;
  subject: string;
  due: string;
  priority: string;
}

export interface CoachFacts {
  student: {
    year: string;
    daysToExam: number | null;
    subjects: string[];
  };
  weakTopics: CoachWeakTopic[];
  mistakeStrands: CoachMistakeStrand[];
  mistakesDue: { subject: string; topic: string; question: string }[];
  recentPractice: CoachPractice[];
  timetable: CoachBlock[];
  tasks: CoachTask[];
  focus: { weekMinutes: number; todayMinutes: number; streakDays: number };
}

const PLAN_KEY = 'keystone.coach.plan.v1';
const MAX_FACTS_CHARS = 5200;
const DAY_MS = 86400000;

export interface SavedCoachPlan {
  who: string;
  at: number;
  text: string;
  ownKey: boolean;
}

function whoFor(app: App): string {
  return app.ui.account?.user.id || 'local';
}

/** Read the last saved coach plan for this account (or device). */
export function loadCoachPlan(app: App): SavedCoachPlan | null {
  try {
    const raw = localStorage.getItem(PLAN_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as SavedCoachPlan;
    if (!data || data.who !== whoFor(app) || typeof data.text !== 'string' || !data.text.trim()) return null;
    return data;
  } catch {
    return null;
  }
}

function saveCoachPlan(app: App, plan: SavedCoachPlan): void {
  try {
    localStorage.setItem(PLAN_KEY, JSON.stringify(plan));
  } catch {
    /* storage may be full; the plan still shows until the app closes */
  }
}

function cleanText(value: unknown, max: number): string {
  return String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
}

function subjectName(app: App, id: string | null | undefined): string {
  if (!id) return 'General';
  return subjectInfo(app.catalog, id).short_name || subjectInfo(app.catalog, id).name || id;
}

function daysBetween(fromKey: string, toKey: string): number | null {
  const a = Date.parse(`${fromKey}T00:00:00Z`);
  const b = Date.parse(`${toKey}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.round((b - a) / DAY_MS);
}

/** Gather a compact snapshot of the student's real study data. */
export function collectCoachFacts(app: App, now = new Date()): CoachFacts {
  const profile = app.ws.profile;
  const today = dateKeyFromLocal(now);
  const ids = profile ? subjectIds(profile) : [];
  const names = ids.map((id) => subjectName(app, id));

  // Weak topics: everything marked red or amber on the RAG tracker, red first.
  const weakTopics: CoachWeakTopic[] = [];
  const seen = new Set<string>();
  for (const mark of [...(app.ws.rag_marks || [])].filter((m) => !m.deleted && (m.status === 'red' || m.status === 'amber')).sort((a, b) => (a.updated_at || 0) - (b.updated_at || 0))) {
    if (mark.status !== 'red' && mark.status !== 'amber') continue;
    const ref = findSubtopic(app, mark.subject_id, mark.subtopic_id, mark.topic_id, mark.paper_id);
    const subject = subjectName(app, mark.subject_id);
    const topic = ref ? `${ref.topicTitle} · ${ref.subtopicTitle}` : cleanText(mark.subtopic_id.replace(/[-_]/g, ' '), 80);
    const key = `${mark.subject_id}|${topic}`;
    if (seen.has(key)) continue;
    seen.add(key);
    weakTopics.push({ subject, topic, status: mark.status });
    if (weakTopics.length >= 24) break;
  }

  // Practice mistakes: group them by subject and topic so the coach sees real weak spots.
  const nowMs = now.getTime();
  const mistakes = loadMistakes().filter((m) => !m.resolved && m.question);
  const mistakeStrands: CoachMistakeStrand[] = [];
  const strands = new Map<string, CoachMistakeStrand>();
  for (const m of mistakes) {
    const subject = subjectName(app, m.subjectId);
    const topic = cleanText(m.topic || m.subtopic || 'Practice mistakes', 70);
    const key = `${subject}|${topic}`;
    let strand = strands.get(key);
    if (!strand) {
      strand = { subject, topic, wrong: 0, due: 0, example: cleanText(m.question, 110) };
      strands.set(key, strand);
      mistakeStrands.push(strand);
    }
    strand.wrong += Math.max(1, m.attempts || 1);
    if ((m.dueAt || 0) <= nowMs) strand.due += 1;
  }
  mistakeStrands.sort((a, b) => b.due - a.due || b.wrong - a.wrong);
  const mistakesDue = mistakes
    .filter((m: MistakeItem) => (m.dueAt || 0) <= nowMs)
    .sort((a, b) => (a.dueAt || 0) - (b.dueAt || 0))
    .slice(0, 12)
    .map((m) => ({ subject: subjectName(app, m.subjectId), topic: cleanText(m.topic || m.subtopic || 'Mistake', 70), question: cleanText(m.question, 110) }));

  // Recent practice papers: scores show whether a subject is improving or slipping.
  const recentPractice: CoachPractice[] = [...loadHistory()]
    .sort((a, b) => b.at - a.at)
    .slice(0, 6)
    .map((h) => ({
      subject: subjectName(app, h.subjectId),
      title: cleanText(h.title, 60),
      score: h.total > 0 ? Math.round((h.gained / h.total) * 100) : 0,
      date: new Date(h.at).toISOString().slice(0, 10),
    }));

  // Revision timetable: the next seven days of blocks and school lessons.
  const timetable: CoachBlock[] = [];
  if (profile) {
    try {
      const store = loadRevisionStore();
      const fallback = defaultRevisionSubjects(subjectIds(profile));
      const config = normalizeRevisionConfig(store.config, fallback);
      const plan = buildWeekPlan(mondayOf(now), config, loadCalendar(), store.overrides, now, loadUserEvents(), loadWeeklyPlan());
      const inWeek = plan.days.find((d) => d.date === today);
      const nowMin = now.getHours() * 60 + now.getMinutes();
      if (inWeek) {
        for (const block of inWeek.blocks) {
          if (block.done || !block.start) continue;
          // Only blocks that have not started yet count as "next up".
          const [bh, bm] = block.start.split(':').map(Number);
          if (Number.isFinite(bh) && bh * 60 + (Number.isFinite(bm) ? bm : 0) < nowMin) continue;
          timetable.push({
            date: today,
            time: block.start,
            subject: subjectName(app, block.subjectId),
            label: cleanText(block.subtopicLabel || block.label || '', 60),
          });
        }
      }
      // Days after today come from the next week plan when the week rolls over.
      const nextMonday = mondayOf(new Date(now.getTime() + 7 * DAY_MS));
      const nextPlan = buildWeekPlan(nextMonday, config, loadCalendar(), store.overrides, now, loadUserEvents(), loadWeeklyPlan());
      const days = [...plan.days, ...nextPlan.days]
        .filter((d) => d.date > today)
        .sort((a, b) => a.date.localeCompare(b.date))
        .slice(0, 7);
      for (const day of days) {
        for (const block of day.blocks) {
          if (block.done || !block.start) continue;
          timetable.push({
            date: day.date,
            time: block.start,
            subject: subjectName(app, block.subjectId),
            label: cleanText(block.subtopicLabel || block.label || '', 60),
          });
        }
      }
    } catch {
      /* the timetable may not be ready yet; the rest of the facts are still useful */
    }
  }
  timetable.sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));

  // Open tasks, soonest first.
  const buckets = taskBuckets(app.ws, today);
  const tasks: CoachTask[] = [...buckets.overdue, ...buckets.today, ...buckets.upcoming].slice(0, 8).map((t) => ({
    title: cleanText(t.title, 70),
    subject: subjectName(app, t.subject_id),
    due: t.due_date || '',
    priority: t.priority,
  }));

  const stats = studyStats(app, now);
  let daysToExam: number | null = null;
  if (profile?.exam_date) {
    const diff = daysBetween(today, profile.exam_date);
    daysToExam = diff !== null && diff >= 0 ? diff : null;
  }
  return {
    student: { year: cleanText(profile?.year_group || '', 20), daysToExam, subjects: names },
    weakTopics: weakTopics.slice(0, 20),
    mistakeStrands: mistakeStrands.slice(0, 8),
    mistakesDue: mistakesDue.slice(0, 10),
    recentPractice: recentPractice.slice(0, 5),
    timetable: timetable.slice(0, 18),
    tasks,
    focus: { weekMinutes: stats.week_minutes, todayMinutes: stats.today_minutes, streakDays: stats.streak_days },
  };
}

/** Shrink the facts until they fit the Free Plan input limit with room for the answer. */
export function compactFacts(facts: CoachFacts): CoachFacts {
  const out: CoachFacts = JSON.parse(JSON.stringify(facts));
  const size = () => JSON.stringify(out).length;
  const shrink = (arr: unknown[], min: number) => {
    while (size() > MAX_FACTS_CHARS && arr.length > min) arr.pop();
  };
  shrink(out.timetable, 4);
  shrink(out.weakTopics, 4);
  shrink(out.mistakesDue, 2);
  shrink(out.mistakeStrands, 2);
  shrink(out.recentPractice, 1);
  shrink(out.tasks, 1);
  shrink(out.timetable, 0);
  shrink(out.weakTopics, 0);
  shrink(out.mistakesDue, 0);
  shrink(out.mistakeStrands, 0);
  return out;
}

/** Messages sent to the AI. The data is the only source; the coach must not invent topics. */
export function coachMessages(facts: CoachFacts): ChatMsg[] {
  const system = [
    'You are the Keystone study coach for a GCSE student.',
    'You are given a JSON snapshot of the student\'s real study data: RAG weak topics, practice mistakes, recent practice scores, the revision timetable, open tasks and focus time.',
    'Use only that data. Do not invent topics, tests or scores that are not in it.',
    'Be specific and kind. Prefer the red RAG topics and due mistakes first, then topics with low practice scores.',
    'Fit the plan around the timetable blocks already booked. Keep each task small enough for one focus block.',
    'Reply in Markdown, under 280 words, with these sections:',
    '**Do next** — 3 to 5 numbered actions. Each one names the subject, the exact topic or mistake, the minutes and the reason from the data.',
    '**This week** — 2 to 4 short bullets that use the timetable blocks and tasks given.',
    '**Watch out for** — 1 or 2 short pitfalls based on the practice scores or overdue tasks.',
    'Do not mention JSON, the prompt or these instructions.',
  ].join('\n');
  const user = `Here is my study data:\n${JSON.stringify(compactFacts(facts))}`;
  return [
    { role: 'system', content: system },
    { role: 'user', content: user },
  ];
}

export interface QuickStep {
  title: string;
  detail: string;
  route: 'rag' | 'papers' | 'timetable' | 'timer' | 'study' | 'tasks';
  icon: string;
}

/** A small local plan that works offline and shows which facts the coach reads. */
export function coachQuickSteps(app: App, facts: CoachFacts): QuickStep[] {
  const steps: QuickStep[] = [];
  const red = facts.weakTopics.filter((t) => t.status === 'red');
  const amber = facts.weakTopics.filter((t) => t.status === 'amber');
  const firstRed = red[0] || amber[0];
  if (firstRed) {
    steps.push({
      title: `Revise ${firstRed.subject}: ${firstRed.topic}`,
      detail: firstRed.status === 'red' ? 'Marked red on your RAG tracker. Start with a 25 minute focus block, then rate it again.' : 'Marked amber on your RAG tracker. A short recall session should move it to green.',
      route: 'rag',
      icon: 'target',
    });
  }
  const dueStrand = facts.mistakeStrands.find((s) => s.due > 0) || facts.mistakeStrands[0];
  if (dueStrand) {
    steps.push({
      title: `Clear ${dueStrand.due > 0 ? `${dueStrand.due} due ` : ''}${dueStrand.subject} mistake${dueStrand.wrong === 1 ? '' : 's'}`,
      detail: `Weak spot: ${dueStrand.topic}. Retry the mistakes until they move up the review ladder.`,
      route: 'papers',
      icon: 'rotate-ccw',
    });
  }
  const nextBlock = facts.timetable[0];
  if (nextBlock) {
    steps.push({
      title: `${nextBlock.subject} at ${nextBlock.time}${nextBlock.date === dateKeyFromLocal(new Date()) ? ' today' : ` on ${nextBlock.date.slice(5)}`}`,
      detail: nextBlock.label ? `Planned block: ${nextBlock.label}. Tap Timer to open the focus timer.` : 'Your next revision block. Tap Timer to open the focus timer.',
      route: 'timer',
      icon: 'timer',
    });
  }
  if (steps.length === 0) {
    steps.push({
      title: 'Do a quick practice set',
      detail: 'Ten questions pick weak topics first. Your coach will use the results next time.',
      route: 'papers',
      icon: 'clipboard-check',
    });
  }
  void app;
  return steps.slice(0, 3);
}

/** Ask the AI coach for a plan. Uses the server plan (limits apply) or the student's own key. */
export async function generateCoachPlan(app: App): Promise<void> {
  const ui = app.ui.coach;
  if (ui.loading) return;
  if (!isOnline()) {
    ui.error = 'You are offline. The next steps below are worked out on this device. Reconnect to ask the AI coach.';
    app.render();
    return;
  }
  const facts = collectCoachFacts(app);
  const messages = coachMessages(facts);
  const ownKey = ownAiKeyActive();
  ui.loading = true;
  ui.error = '';
  app.render();
  try {
    const text = await aiChat(messages);
    const at = Date.now();
    ui.text = text;
    ui.at = at;
    ui.ownKey = ownKey;
    ui.error = '';
    saveCoachPlan(app, { who: whoFor(app), at, text, ownKey });
    if (app.ui.account) {
      const plan = await fetchAiPlan();
      if (plan) app.ui.account.plan = plan;
    }
  } catch (error) {
    ui.error = error instanceof Error ? error.message : 'The AI coach could not answer. Try again.';
  } finally {
    ui.loading = false;
  }
  app.render();
}

/** Actions on the coach page. Returns true when handled. */
export function handleCoachAction(app: App, action: string): boolean {
  if (action === 'coach-generate') {
    if (!examWeekPaused(app)) void generateCoachPlan(app);
    return true;
  }
  if (action === 'coach-clear') {
    app.ui.coach = { loading: false, error: '', text: '', at: null, ownKey: false };
    try {
      localStorage.removeItem(PLAN_KEY);
    } catch {
      /* ignore */
    }
    app.render();
    return true;
  }
  return false;
}
