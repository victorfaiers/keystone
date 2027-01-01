// Exam-week mode: a calm, offline minimum-day plan, a load check for the next 7 days
// and a calm card (breathing, night-before checklist, what to bring, what to do if stuck).
// Everything here works offline and uses no AI.
import type { App } from './app';
import { subjectIds, subjectInfo } from './derive';
import { loadMistakes } from './examStore';
import { activeRagMarks, statusOf, visibleRagSubjects } from './views/rag';
import {
  addDaysKey, buildWeekPlan, dateKeyFromLocal, defaultRevisionSubjects, loadCalendar, loadRevisionStore,
  loadUserEvents, loadWeeklyPlan, mondayOf, normalizeRevisionConfig, weekdayIndex,
  type WeekDayPlan,
} from './revision';
import './styles/examweek.css';

export type ExamWeekMinutes = 15 | 20 | 30;

export interface ExamWeekState {
  on: boolean;
  minMinutes: ExamWeekMinutes;
  checklist: Record<string, boolean>;
  updatedAt: number;
}

const KEY = 'keystone.examweek.v1';
export const EXAM_WEEK_MIN_OPTIONS: ExamWeekMinutes[] = [15, 20, 30];
/** A day is flagged as too full over this many open revision blocks or minutes. */
export const EXAM_WEEK_MAX_BLOCKS = 3;
export const EXAM_WEEK_MAX_MINUTES = 150;

export interface ExamWeekChecklistItem {
  key: string;
  label: string;
  hint: string;
}

export const EXAM_WEEK_CHECKLIST: ExamWeekChecklistItem[] = [
  { key: 'bag', label: 'Pack your bag', hint: 'Pens, pencil, ruler, calculator and a clear pencil case.' },
  { key: 'times', label: 'Check exam times and rooms', hint: 'Write them down or keep a photo of the timetable.' },
  { key: 'clothes', label: 'Lay out your clothes', hint: 'Uniform or whatever you need for the exam day.' },
  { key: 'water', label: 'Fill a water bottle', hint: 'A clear bottle with no label, if your school allows it.' },
  { key: 'alarms', label: 'Set two alarms', hint: 'One to wake up, one as a backup.' },
  { key: 'sleep', label: 'Stop revising by 9pm', hint: 'No new topics tonight. Sleep helps memory more than one more page.' },
];

export const EXAM_WEEK_BRING: { title: string; detail: string }[] = [
  { title: 'Two black pens and a pencil', detail: 'Plus a rubber, a ruler and a sharpener if you use them.' },
  { title: 'Scientific calculator', detail: 'Only for papers that allow one. Check it works or has spare batteries.' },
  { title: 'Clear pencil case', detail: 'A see-through case or clear bag, as most exam boards ask.' },
  { title: 'Water in a clear bottle', detail: 'No label. Take small sips.' },
  { title: 'Your exam timetable', detail: 'Date, start time, room and your candidate number.' },
  { title: 'A watch you know how to read', detail: 'If the exam room has no clock. Smart watches are not allowed.' },
];

export const EXAM_WEEK_STUCK: { title: string; detail: string }[] = [
  { title: 'Re-read the question once', detail: 'Underline the command word (Describe, Explain, Evaluate) and check the marks.' },
  { title: 'Write what you do know', detail: 'A partial answer earns marks. Never leave a question blank.' },
  { title: 'Count the marks', detail: 'Plan one point for each mark, plus one extra in case you have time.' },
  { title: 'Move on and come back', detail: 'Put a star in the margin. One hard question must not cost you easy marks.' },
  { title: 'Try a different angle', detail: 'Use a formula, a diagram, a definition or an example from class.' },
  { title: 'Breathe and reset', detail: 'Put your pen down, take three slow breaths, then start with the easiest part.' },
];

function cleanMinutes(raw: unknown): ExamWeekMinutes {
  return raw === 20 || raw === 30 ? raw : 15;
}

export function defaultExamWeek(): ExamWeekState {
  return { on: false, minMinutes: 15, checklist: {}, updatedAt: 0 };
}

export function loadExamWeek(): ExamWeekState {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaultExamWeek();
    const parsed = JSON.parse(raw) as Partial<ExamWeekState> | null;
    if (!parsed || typeof parsed !== 'object') return defaultExamWeek();
    const checklist: Record<string, boolean> = {};
    if (parsed.checklist && typeof parsed.checklist === 'object') {
      for (const item of EXAM_WEEK_CHECKLIST) checklist[item.key] = Boolean((parsed.checklist as Record<string, unknown>)[item.key]);
    }
    return {
      on: Boolean(parsed.on),
      minMinutes: cleanMinutes(parsed.minMinutes),
      checklist,
      updatedAt: Number(parsed.updatedAt) || 0,
    };
  } catch {
    return defaultExamWeek();
  }
}

export function saveExamWeek(state: ExamWeekState): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...state, updatedAt: Date.now() }));
  } catch {
    /* storage blocked: the mode still works for this session */
  }
}

/** True when exam-week mode is on; new-work entry points call this to stay paused. */
export function examWeekPaused(app: { toast: (message: string, kind?: 'success' | 'error' | 'info', opts?: { action?: string; actionLabel?: string; duration?: number }) => void }): boolean {
  if (!isExamWeekOn()) return false;
  app.toast('Exam week mode is on. New work is paused — finish your minimum day first, or turn it off on the Exam week page.', 'info', { action: 'examweek-open', actionLabel: 'Open', duration: 8000 });
  return true;
}

export function isExamWeekOn(): boolean {
  return loadExamWeek().on;
}

// ----------------------------- load check -----------------------------

export interface ExamWeekDayLoad {
  date: string;
  weekday: number;
  blocks: number;
  minutes: number;
  done: number;
  events: number;
  overloaded: boolean;
  level: 'ok' | 'heavy' | 'full';
}

export interface ExamWeekLoad {
  days: ExamWeekDayLoad[];
  overloaded: ExamWeekDayLoad[];
  heavy: ExamWeekDayLoad[];
  totalBlocks: number;
  totalMinutes: number;
}

/**
 * Count open revision blocks and their minutes for each of the next 7 days, using the
 * same plan the Calendar shows (school lessons, weekly plan, revision blocks and events).
 * A day is too full over EXAM_WEEK_MAX_BLOCKS blocks or EXAM_WEEK_MAX_MINUTES minutes.
 */
export function examWeekLoadCheck(app: App, now = new Date()): ExamWeekLoad {
  const store = loadRevisionStore();
  const fallback = defaultRevisionSubjects(subjectIds(app.ws.profile));
  const config = normalizeRevisionConfig(store.config, fallback);
  const calendar = loadCalendar();
  const userEvents = loadUserEvents();
  const weekly = loadWeeklyPlan();
  const monday = mondayOf(now);
  const thisWeek = buildWeekPlan(monday, config, calendar, store.overrides, now, userEvents, weekly);
  const nextWeek = buildWeekPlan(monday + 7 * 86400000, config, calendar, store.overrides, now, userEvents, weekly);
  const byDate = new Map<string, WeekDayPlan>();
  for (const day of [...thisWeek.days, ...nextWeek.days]) byDate.set(day.date, day);
  const today = dateKeyFromLocal(now);
  const days: ExamWeekDayLoad[] = [];
  for (let i = 0; i < 7; i += 1) {
    const date = addDaysKey(today, i);
    const day = byDate.get(date);
    const all = day ? day.blocks : [];
    const open = all.filter((b) => !b.done);
    const blocks = open.length;
    const minutes = open.reduce((n, b) => n + Math.max(0, b.endMin - b.startMin), 0);
    const events = day ? day.userEvents.length : 0;
    const overloaded = blocks > EXAM_WEEK_MAX_BLOCKS || minutes > EXAM_WEEK_MAX_MINUTES;
    const level: ExamWeekDayLoad['level'] = overloaded ? 'full' : blocks >= 2 && (blocks === EXAM_WEEK_MAX_BLOCKS || minutes >= 100) ? 'heavy' : 'ok';
    days.push({
      date,
      weekday: day ? day.weekday : weekdayIndex(date),
      blocks,
      minutes,
      done: all.length - open.length,
      events,
      overloaded,
      level,
    });
  }
  const overloaded = days.filter((d) => d.overloaded);
  const heavy = days.filter((d) => d.level === 'heavy');
  return {
    days,
    overloaded,
    heavy,
    totalBlocks: days.reduce((n, d) => n + d.blocks, 0),
    totalMinutes: days.reduce((n, d) => n + d.minutes, 0),
  };
}

// ----------------------------- minimum day -----------------------------

export interface MinimumDayStep {
  key: 'cards' | 'mistake' | 'rag' | 'question';
  minutes: number;
  title: string;
  detail: string;
  cta: string;
  icon: string;
  tone: 'lime' | 'amber' | 'red' | 'blue';
  action: string;
  attrs: Record<string, string>;
}

export interface MinimumDayPlan {
  steps: MinimumDayStep[];
  totalMinutes: number;
}

interface RagRow {
  subjectId: string;
  subjectName: string;
  topicTitle: string;
  subtopicTitle: string;
}

function firstRagRow(app: App, prefer: 'red' | 'amber'): RagRow | null {
  const marks = activeRagMarks(app);
  for (const sheet of visibleRagSubjects(app)) {
    for (const paper of sheet.papers) {
      for (const topic of paper.topics) {
        for (const sub of topic.subtopics) {
          if (statusOf(marks, sheet.subjectId, sub.id) === prefer) {
            return {
              subjectId: sheet.subjectId,
              subjectName: subjectInfo(app.catalog, sheet.subjectId).name,
              topicTitle: topic.title,
              subtopicTitle: sub.title,
            };
          }
        }
      }
    }
  }
  return null;
}

/**
 * Build a short plan for the chosen number of minutes from real data:
 * due flashcards, one open mistake, one RAG row (red first) and, if there is room,
 * one exam question. The minutes always add up to the chosen minimum day.
 */
export function buildMinimumDay(app: App, minMinutes: ExamWeekMinutes = loadExamWeek().minMinutes): MinimumDayPlan {
  const due = Math.max(0, app.analytics?.due_now || 0);
  const split = minMinutes === 30 ? { cards: 10, mistake: 10, rag: 10 } : minMinutes === 20 ? { cards: 10, mistake: 5, rag: 5 } : { cards: 5, mistake: 5, rag: 5 };
  const mistakes = loadMistakes()
    .filter((m) => !m.resolved)
    .sort((a, b) => a.dueAt - b.dueAt || a.createdAt - b.createdAt);
  const mistake = mistakes[0];
  const rag = firstRagRow(app, 'red') || firstRagRow(app, 'amber');
  const steps: MinimumDayStep[] = [];
  let used = 0;

  const cardCount = due > 0 ? Math.min(due, Math.max(3, Math.round(split.cards / 0.75))) : 0;
  steps.push({
    key: 'cards',
    minutes: split.cards,
    tone: 'lime',
    icon: 'layers',
    title: due > 0 ? `Review ${cardCount} due card${cardCount === 1 ? '' : 's'}` : 'Review a few cards',
    detail: due > 0 ? `${due} card${due === 1 ? ' is' : 's are'} due now. Smart Mix starts with the most urgent.` : 'Nothing is due. Open Recall if you would like a gentle review.',
    cta: due > 0 ? 'Start Smart Mix' : 'Open Recall',
    action: due > 0 ? 'start-smart-mix' : 'go',
    attrs: due > 0 ? {} : { route: 'recall' },
  });
  used += split.cards;

  if (mistake) {
    const q = mistake.question.length > 88 ? `${mistake.question.slice(0, 87)}…` : mistake.question;
    steps.push({
      key: 'mistake',
      minutes: split.mistake,
      tone: 'amber',
      icon: 'rotate-ccw',
      title: 'Retry one mistake',
      detail: q,
      cta: 'Open mistake bank',
      action: 'open-progress-tab',
      attrs: { tab: 'mistakes' },
    });
    used += split.mistake;
  }

  if (rag) {
    steps.push({
      key: 'rag',
      minutes: split.rag,
      tone: 'red',
      icon: 'book-open',
      title: 'Read one RAG topic',
      detail: `${rag.subjectName} · ${rag.topicTitle} — ${rag.subtopicTitle}. Read the organiser once, then cover it and say it back.`,
      cta: 'Open organiser',
      action: 'rag-learn',
      attrs: { subject: rag.subjectId, topic: rag.topicTitle },
    });
    used += split.rag;
  }

  const left = Math.max(0, minMinutes - used);
  if (left >= 5) {
    steps.push({
      key: 'question',
      minutes: left,
      tone: 'blue',
      icon: 'clipboard-check',
      title: 'Try one exam question',
      detail: 'Answer one question, then stop. Check the mark scheme and note one tip for next time.',
      cta: 'Open exam practice',
      action: 'go',
      attrs: { route: 'papers' },
    });
    used += left;
  } else if (left > 0 && steps.length > 0) {
    steps[0].minutes += left;
    used += left;
  }

  return { steps, totalMinutes: used };
}

// ----------------------------- breathing guide -----------------------------

let breathingOn = false;

export function isBreathingGuideOn(): boolean {
  return breathingOn;
}

export function toggleBreathingGuide(): boolean {
  breathingOn = !breathingOn;
  return breathingOn;
}

// ----------------------------- actions -----------------------------

/** Click actions for exam-week mode. Returns true when handled. */
export function handleExamWeekAction(app: App, action: string, target: HTMLElement): boolean {
  const ds = target.dataset;
  const state = loadExamWeek();
  switch (action) {
    case 'examweek-toggle': {
      const next = !state.on;
      saveExamWeek({ ...state, on: next });
      if (!next) breathingOn = false;
      app.toast(
        next
          ? 'Exam week mode on. New work is paused and your minimum day is ready.'
          : 'Exam week mode off. Your normal plan is back.',
        'info',
      );
      app.render();
      return true;
    }
    case 'examweek-min': {
      const min = cleanMinutes(Number(ds.min));
      saveExamWeek({ ...state, minMinutes: min });
      app.toast(`Minimum day set to ${min} minutes.`, 'info');
      app.render();
      return true;
    }
    case 'examweek-check': {
      const key = ds.key || '';
      if (!EXAM_WEEK_CHECKLIST.some((item) => item.key === key)) return true;
      const checklist = { ...state.checklist, [key]: !state.checklist[key] };
      saveExamWeek({ ...state, checklist });
      app.render();
      return true;
    }
    case 'examweek-reset-checklist': {
      saveExamWeek({ ...state, checklist: {} });
      app.toast('Checklist reset for the next exam day.', 'success');
      app.render();
      return true;
    }
    case 'examweek-breath': {
      const on = toggleBreathingGuide();
      if (on) app.toast('Breathing guide started. Follow the circle: in, hold, out.', 'info');
      app.render();
      return true;
    }
    default:
      return false;
  }
}
