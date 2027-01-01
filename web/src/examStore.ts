// Device-local exam practice store: saved attempts, history, mistake bank,
// mock analysis, exam planner, cover checks, custom papers and local prefs.
import type { MarkPoint, PaperQuestion } from './data/schema';
import type { SelfMark } from './uistate';
import { isSyncedStoreKey, mirrorStore, readSyncedStore, removeSyncedStore, writeSyncedStore } from './syncDocs';

export type Confidence = 'low' | 'medium' | 'high';
export type AttemptKind = 'practice' | 'paper' | 'retry';
export type MistakeReason = 'knowledge' | 'method' | 'wording' | 'timing' | 'careless' | 'other';

export const STORAGE = {
  results: 'keystone.papers.v1',
  attempt: 'keystone.papers.attempt.v1',
  history: 'keystone.papers.history.v1',
  custom: 'keystone.papers.custom.v1',
  mistakes: 'keystone.papers.mistakes.v1',
  mocks: 'keystone.papers.mocks.v1',
  plan: 'keystone.papers.examplan.v1',
  cover: 'keystone.papers.cover.v1',
  prefs: 'keystone.ui.prefs.v1',
  notices: 'keystone.ui.notices.v1',
} as const;

export function readStore<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    const legacy: unknown = raw ? (JSON.parse(raw) as unknown) : undefined;
    if (isSyncedStoreKey(key)) {
      // Synced documents are the source of truth; the local mirror seeds them once on upgrade.
      const synced = readSyncedStore(key, legacy);
      if (synced.found) {
        // Documents win; refresh the local mirror so backups carry the same values.
        mirrorStore(key, synced.value);
        if (synced.value === null || synced.value === undefined) return fallback;
        return synced.value as T;
      }
    }
    return legacy !== undefined ? (legacy as T) : fallback;
  } catch {
    return fallback;
  }
}

export function writeStore(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage is full or blocked; the synced documents and the current view still work */
  }
  if (isSyncedStoreKey(key)) {
    try {
      writeSyncedStore(key, value);
    } catch {
      /* the local mirror above keeps the data; it uploads on the next sync */
    }
  }
}

export function removeStore(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    /* ignore */
  }
  if (isSyncedStoreKey(key)) {
    try {
      removeSyncedStore(key);
    } catch {
      /* ignore */
    }
  }
}

// ---------------------------------------------------------------------------
// Custom papers
// ---------------------------------------------------------------------------

export interface CustomPaper {
  id: string;
  title: string;
  subjectId: string;
  paperLabel?: string;
  board?: string;
  year?: string;
  sourceUrl?: string;
  createdAt: number;
  questions: PaperQuestion[];
}

export function loadCustomPapers(): CustomPaper[] {
  const list = readStore<CustomPaper[]>(STORAGE.custom, []);
  return Array.isArray(list) ? list : [];
}

export function saveCustomPapers(list: CustomPaper[]): void {
  writeStore(STORAGE.custom, list);
}

export function customPaperKey(id: string): string {
  return `custom:${id}`;
}

export function isCustomPaperKey(paper: string): boolean {
  return paper.startsWith('custom:');
}

export function customPaperId(paper: string): string {
  return paper.slice('custom:'.length);
}

// ---------------------------------------------------------------------------
// Attempts and history
// ---------------------------------------------------------------------------

export interface AiMarkResult {
  total: number;
  max: number;
  grade?: string;
  summary: string;
  strengths: string[];
  improvements: string[];
  points: { index: number; awarded: number; reason: string }[];
}

export interface EssayCoachState {
  messages: { role: 'tutor' | 'student'; text: string }[];
  step: number;
  loading: boolean;
  error: string;
  initialPlan: string;
  finalFeedback: string;
  grade?: string;
}

export interface PaperAttempt {
  id: string;
  /** Question ids in this set, in order. */
  ids: string[];
  index: number;
  /** Legacy coarse mark, kept in sync for older code paths. */
  marks: Record<string, SelfMark>;
  /** Per-mark-point checkboxes: question id -> point index -> awarded. */
  points: Record<string, Record<number, boolean>>;
  /** Numeric marks per point (0..point.mark) for partial AI awards and manual ticks. */
  awards?: Record<string, Record<number, number>>;
  confidence: Record<string, Confidence>;
  /** Written answers, matching answers and essays by question id. */
  answers: Record<string, string>;
  /** Matching answers: question id -> left index -> right index. */
  matches: Record<string, Record<number, number>>;
  revealed: boolean;
  startedAt: number;
  seconds: Record<string, number>;
  questionStartedAt: number;
  // Session settings
  kind: AttemptKind;
  subjectId: string;
  paperId: string;
  title: string;
  custom?: boolean;
  countdown: boolean;
  durationSec: number | null;
  remainingSec: number | null;
  paused: boolean;
  pausedAt?: number | null;
  /** Countdown deadline in ms while the timer is running. */
  timerDeadline?: number | null;
  finishedAt?: number | null;
  finished?: boolean;
  // AI and essay coaching
  ai: { loading: boolean; error: string; result: AiMarkResult | null } | null;
  /** AI feedback saved per question so results can show it later. */
  aiByQuestion?: Record<string, AiMarkResult>;
  coach: EssayCoachState | null;
  helpOpen?: boolean;
  koOpenId?: string | null;
}

export interface QuestionResult {
  qid: string;
  gained: number;
  total: number;
  marks: Record<number, boolean>;
  awarded?: Record<number, number>;
  confidence?: Confidence;
  answer: string;
  matches?: Record<number, number>;
  /** Seconds spent on this question. Absent on attempts saved before timing was kept per question. */
  seconds?: number;
}

export interface AttemptSummary {
  id: string;
  at: number;
  subjectId: string;
  paperId: string;
  title: string;
  kind: AttemptKind;
  total: number;
  gained: number;
  seconds: number;
  questions: QuestionResult[];
}

export function loadActiveAttempt(): PaperAttempt | null {
  const raw = readStore<PaperAttempt | null>(STORAGE.attempt, null);
  if (!raw || !Array.isArray(raw.ids) || raw.ids.length === 0) return null;
  return migrateAttempt(raw);
}

export function saveActiveAttempt(attempt: PaperAttempt | null): void {
  if (!attempt || attempt.finished) removeStore(STORAGE.attempt);
  else writeStore(STORAGE.attempt, attempt);
}

/** Fill fields missing from a saved attempt. */
export function migrateAttempt(raw: Partial<PaperAttempt>): PaperAttempt {
  const base: PaperAttempt = {
    id: raw.id || `attempt-${Date.now()}`,
    ids: raw.ids || [],
    index: raw.index || 0,
    marks: raw.marks || {},
    points: raw.points || {},
    awards: raw.awards || {},
    confidence: raw.confidence || {},
    answers: raw.answers || {},
    matches: raw.matches || {},
    revealed: Boolean(raw.revealed),
    startedAt: raw.startedAt || Date.now(),
    seconds: raw.seconds || {},
    questionStartedAt: raw.questionStartedAt || Date.now(),
    kind: raw.kind || 'practice',
    subjectId: raw.subjectId || '',
    paperId: raw.paperId || '',
    title: raw.title || 'Practice',
    custom: raw.custom,
    countdown: Boolean(raw.countdown),
    durationSec: raw.durationSec ?? null,
    remainingSec: raw.remainingSec ?? raw.durationSec ?? null,
    paused: Boolean(raw.paused),
    pausedAt: raw.pausedAt ?? null,
    timerDeadline: raw.timerDeadline ?? null,
    finishedAt: raw.finishedAt ?? null,
    finished: Boolean(raw.finished),
    ai: raw.ai ?? null,
    aiByQuestion: raw.aiByQuestion || {},
    coach: raw.coach ?? null,
    helpOpen: raw.helpOpen,
    koOpenId: raw.koOpenId ?? null,
  };
  // Legacy answer field from the old UI state.
  if (raw.answers === undefined && typeof (raw as Record<string, unknown>).answer === 'string') {
    base.answers = { ...(raw.answers || {}) };
  }
  return base;
}

export function loadHistory(): AttemptSummary[] {
  const list = readStore<AttemptSummary[]>(STORAGE.history, []);
  return Array.isArray(list) ? list : [];
}

export function saveHistory(list: AttemptSummary[]): void {
  writeStore(STORAGE.history, list.slice(0, 100));
}

// ---------------------------------------------------------------------------
// Grading helpers
// ---------------------------------------------------------------------------

export function questionTotal(q: PaperQuestion): number {
  const sum = q.markScheme.reduce((n, p) => n + Math.max(0, p.mark), 0);
  return Math.max(q.marks || 0, sum);
}

export function checkedPoints(attempt: PaperAttempt, q: PaperQuestion): Record<number, boolean> {
  const raw = attempt.points[q.id];
  if (raw) return raw;
  // Legacy coarse mark: full => all points, none => none, partial => first point.
  const legacy = attempt.marks[q.id];
  if (!legacy) return {};
  const out: Record<number, boolean> = {};
  q.markScheme.forEach((p, i) => {
    if (legacy === 'full') out[i] = true;
    else if (legacy === 'partial') out[i] = i === 0 && p.mark < q.marks;
    else out[i] = false;
  });
  return out;
}

export function scoreQuestion(attempt: PaperAttempt, q: PaperQuestion): { gained: number; total: number; marks: Record<number, boolean>; awarded?: Record<number, number> } {
  const marks = checkedPoints(attempt, q);
  const total = q.marks || questionTotal(q);
  const rawAwards = attempt.awards?.[q.id];
  let awarded: Record<number, number> | undefined;
  let rawSum = 0;
  if (rawAwards && Object.keys(rawAwards).length > 0) {
    awarded = {};
    q.markScheme.forEach((p, i) => {
      const stored = rawAwards[i];
      const value = typeof stored === 'number' && Number.isFinite(stored) ? stored : marks[i] ? p.mark : 0;
      const clamped = Math.max(0, Math.min(p.mark, value));
      awarded![i] = clamped;
      rawSum += clamped;
    });
  } else {
    rawSum = q.markScheme.reduce((n, p, i) => n + (marks[i] ? p.mark : 0), 0);
  }
  const gained = Math.min(total, rawSum);
  return { gained, total, marks, awarded };
}

export function gradeFromPoints(attempt: PaperAttempt, q: PaperQuestion): SelfMark {
  const { gained, total } = scoreQuestion(attempt, q);
  if (gained >= total && total > 0) return 'full';
  if (gained <= 0) return 'none';
  return 'partial';
}

export function resultForQuestion(attempt: PaperAttempt, q: PaperQuestion): QuestionResult {
  const sc = scoreQuestion(attempt, q);
  return {
    qid: q.id,
    gained: sc.gained,
    total: sc.total,
    marks: sc.marks,
    awarded: sc.awarded,
    confidence: attempt.confidence[q.id],
    answer: attempt.answers[q.id] || '',
    matches: attempt.matches[q.id],
    seconds: typeof attempt.seconds?.[q.id] === 'number' && attempt.seconds[q.id] > 0 ? attempt.seconds[q.id] : undefined,
  };
}

export function summarizeAttempt(attempt: PaperAttempt, questions: PaperQuestion[], at = Date.now()): AttemptSummary {
  const results = attempt.ids
    .map((id) => questions.find((q) => q.id === id))
    .filter((q): q is PaperQuestion => Boolean(q))
    .map((q) => resultForQuestion(attempt, q));
  const total = results.reduce((n, r) => n + r.total, 0);
  const gained = results.reduce((n, r) => n + r.gained, 0);
  const seconds = Object.values(attempt.seconds).reduce((n, s) => n + s, 0);
  return {
    id: attempt.id,
    at,
    subjectId: attempt.subjectId,
    paperId: attempt.paperId,
    title: attempt.title,
    kind: attempt.kind,
    total,
    gained,
    seconds,
    questions: results,
  };
}

export function gradeLabel(percent: number): string {
  if (percent >= 90) return 'Grade 9';
  if (percent >= 80) return 'Grade 8';
  if (percent >= 70) return 'Grade 7';
  if (percent >= 60) return 'Grade 6';
  if (percent >= 50) return 'Grade 5';
  if (percent >= 40) return 'Grade 4';
  if (percent >= 30) return 'Grade 3';
  if (percent >= 20) return 'Grade 2';
  return 'Grade 1';
}

// ---------------------------------------------------------------------------
// Mistake bank
// ---------------------------------------------------------------------------

export interface MistakeItem {
  id: string;
  subjectId: string;
  questionId?: string;
  question: string;
  topic: string;
  subtopic?: string;
  marks: number;
  missedPoints: string[];
  answer: string;
  reason: MistakeReason;
  createdAt: number;
  dueAt: number;
  stage: number;
  attempts: number;
  resolved: boolean;
  source: 'practice' | 'manual';
  paperLabel?: string;
  custom?: boolean;
}

export const MISTAKE_INTERVALS_DAYS = [1, 3, 7, 14];

export function loadMistakes(): MistakeItem[] {
  const list = readStore<MistakeItem[]>(STORAGE.mistakes, []);
  return Array.isArray(list) ? list : [];
}

export function saveMistakes(list: MistakeItem[]): void {
  writeStore(STORAGE.mistakes, list);
}

export function mistakeId(qid: string): string {
  return `mistake-${qid}`;
}

/** Add every missed mark point from a finished attempt. Returns the number of new/updated items. */
export function recordMistakesFromAttempt(
  attempt: PaperAttempt,
  questions: PaperQuestion[],
  reason: MistakeReason = 'knowledge',
): number {
  const list = loadMistakes();
  let changed = 0;
  for (const id of attempt.ids) {
    const q = questions.find((item) => item.id === id);
    if (!q) continue;
    const res = resultForQuestion(attempt, q);
    if (res.gained >= res.total) continue;
    const missed = q.markScheme.filter((p, i) => {
      const part = res.awarded?.[i];
      return part !== undefined ? part < p.mark : !res.marks[i];
    }).map((p) => p.text);
    const existing = list.find((m) => m.questionId === q.id);
    const now = Date.now();
    if (existing) {
      existing.missedPoints = Array.from(new Set([...existing.missedPoints, ...missed]));
      existing.answer = res.answer || existing.answer;
      existing.attempts += 1;
      existing.resolved = false;
      existing.stage = 0;
      existing.reason = reason;
      existing.dueAt = now + MISTAKE_INTERVALS_DAYS[0] * 86400000;
      existing.marks = res.total;
    } else {
      list.unshift({
        id: mistakeId(q.id),
        subjectId: attempt.subjectId || q.subjectId,
        questionId: q.id,
        question: q.question,
        topic: q.topic,
        subtopic: q.subtopic,
        marks: res.total,
        missedPoints: missed,
        answer: res.answer,
        reason,
        createdAt: now,
        dueAt: now + MISTAKE_INTERVALS_DAYS[0] * 86400000,
        stage: 0,
        attempts: 1,
        resolved: false,
        source: 'practice',
        paperLabel: q.sourceLabel,
        custom: q.custom,
      });
    }
    changed += 1;
  }
  if (changed) saveMistakes(list);
  return changed;
}

/** After a retry, move the mistake through the spaced-review ladder or reset it. */
export function updateMistakeAfterRetry(qid: string, fullyCorrect: boolean): void {
  const list = loadMistakes();
  const item = list.find((m) => m.questionId === qid && !m.resolved);
  if (!item) return;
  const now = Date.now();
  item.attempts += 1;
  if (fullyCorrect) {
    item.stage += 1;
    if (item.stage >= MISTAKE_INTERVALS_DAYS.length) {
      item.resolved = true;
    } else {
      item.dueAt = now + MISTAKE_INTERVALS_DAYS[item.stage] * 86400000;
    }
  } else {
    item.stage = 0;
    item.dueAt = now + MISTAKE_INTERVALS_DAYS[0] * 86400000;
  }
  saveMistakes(list);
}

// ---------------------------------------------------------------------------
// Cover & Check history
// ---------------------------------------------------------------------------

export interface CoverCheckRecord {
  id: string;
  entryId: string;
  subjectId: string;
  topic: string;
  at: number;
  totalPoints: number;
  missedPoints: number;
  written: string;
  missed: number[];
}

export function loadCoverChecks(): CoverCheckRecord[] {
  const list = readStore<CoverCheckRecord[]>(STORAGE.cover, []);
  return Array.isArray(list) ? list : [];
}

export function saveCoverCheck(record: CoverCheckRecord): void {
  const list = loadCoverChecks();
  list.unshift(record);
  writeStore(STORAGE.cover, list.slice(0, 200));
}

// ---------------------------------------------------------------------------
// Mock analysis
// ---------------------------------------------------------------------------

export interface MockRow {
  topic: string;
  question?: string;
  lost: number;
  total?: number;
  reason?: string;
}

export interface MockRecord {
  id: string;
  subjectId: string;
  title: string;
  date: string;
  score: number;
  total: number;
  rows: MockRow[];
  createdAt: number;
}

export function loadMocks(): MockRecord[] {
  const list = readStore<MockRecord[]>(STORAGE.mocks, []);
  return Array.isArray(list) ? list : [];
}

export function saveMocks(list: MockRecord[]): void {
  writeStore(STORAGE.mocks, list);
}

// ---------------------------------------------------------------------------
// Exam coverage planner
// ---------------------------------------------------------------------------

export interface ExamEntry {
  id: string;
  subjectId: string;
  title: string;
  paper: string;
  date: string;
}

export function loadExamPlan(): ExamEntry[] {
  const list = readStore<ExamEntry[]>(STORAGE.plan, []);
  return Array.isArray(list) ? list : [];
}

export function saveExamPlan(list: ExamEntry[]): void {
  writeStore(STORAGE.plan, list);
}

// ---------------------------------------------------------------------------
// Local prefs (theme + notices)
// ---------------------------------------------------------------------------

export type AccentName = 'pine' | 'cobalt' | 'plum' | 'amber' | 'rose' | 'slate';
export type FontSizeName = 'sm' | 'md' | 'lg';
export type DensityName = 'comfortable' | 'compact';
export type FontName = 'default' | 'readable' | 'rounded';
export type MotionName = 'full' | 'subtle' | 'off';
export type ThemeName = 'auto' | 'light' | 'dark' | 'contrast';
export type PatternName = 'dots' | 'grid' | 'plain';
export type CornersName = 'round' | 'soft' | 'sharp';
export type StartPageName = 'last' | 'home' | 'recall' | 'timetable' | 'tasks' | 'notes' | 'coach' | 'study';
export type AppIconName = 'midnight' | 'paper' | 'amber' | 'pine' | 'cobalt' | 'plum' | 'rose';

export const PATTERN_KEYS: PatternName[] = ['dots', 'grid', 'plain'];
export const CORNERS_KEYS: CornersName[] = ['round', 'soft', 'sharp'];
export const START_PAGE_KEYS: StartPageName[] = ['last', 'home', 'recall', 'timetable', 'tasks', 'notes', 'coach', 'study'];
export const APP_ICON_KEYS: AppIconName[] = ['midnight', 'paper', 'amber', 'pine', 'cobalt', 'plum', 'rose'];

export interface LocalPrefs {
  theme: ThemeName;
  accent?: AccentName;
  /** Text size across the app. */
  fontSize?: FontSizeName;
  /** Spacing density. */
  density?: DensityName;
  /** Turn off animations and transitions. Kept for older saves; motion is the new setting. */
  reduceMotion?: boolean;
  /** How much motion the app uses: full, subtle or off. */
  motion?: MotionName;
  /** Stronger text contrast in every theme (helps reading in dark mode). */
  contrastText?: boolean;
  /** Underline links so they stand out without colour. */
  underlineLinks?: boolean;
  /** Body font. */
  font?: FontName;
  /** Pattern behind the cards. */
  pattern?: PatternName;
  /** Corner roundness for cards and controls. */
  corners?: CornersName;
  /** Page that opens when the app starts without a link to a page. */
  startPage?: StartPageName;
  /** Android home screen icon. */
  appIcon?: AppIconName;
}

export const ACCENTS: { key: AccentName; label: string; swatch: string }[] = [
  { key: 'pine', label: 'Pine', swatch: '#1d6252' },
  { key: 'cobalt', label: 'Cobalt', swatch: '#2a4fc0' },
  { key: 'plum', label: 'Plum', swatch: '#7a3d8f' },
  { key: 'amber', label: 'Amber', swatch: '#b45309' },
  { key: 'rose', label: 'Rose', swatch: '#be185d' },
  { key: 'slate', label: 'Slate', swatch: '#475569' },
];

export function loadPrefs(): LocalPrefs {
  const raw = readStore<Partial<LocalPrefs>>(STORAGE.prefs, {});
  // Dark is the default look. A saved light, contrast or auto choice is kept.
  const theme: ThemeName = raw.theme === 'light' || raw.theme === 'contrast' || raw.theme === 'auto' ? raw.theme : 'dark';
  const accent: AccentName = ACCENTS.some((a) => a.key === raw.accent) ? (raw.accent as AccentName) : 'pine';
  const fontSize: FontSizeName = raw.fontSize === 'sm' || raw.fontSize === 'lg' ? raw.fontSize : 'md';
  const density: DensityName = raw.density === 'compact' ? 'compact' : 'comfortable';
  const font: FontName = raw.font === 'readable' || raw.font === 'rounded' ? raw.font : 'default';
  const pattern: PatternName = raw.pattern === 'grid' || raw.pattern === 'plain' ? raw.pattern : 'dots';
  const corners: CornersName = raw.corners === 'soft' || raw.corners === 'sharp' ? raw.corners : 'round';
  const startPage: StartPageName = START_PAGE_KEYS.includes(raw.startPage as StartPageName) ? (raw.startPage as StartPageName) : 'last';
  const appIcon: AppIconName = APP_ICON_KEYS.includes(raw.appIcon as AppIconName) ? (raw.appIcon as AppIconName) : 'midnight';
  const motion: MotionName = raw.motion === 'subtle' || raw.motion === 'off' ? raw.motion : raw.reduceMotion === true ? 'off' : 'full';
  return {
    theme, accent, fontSize, density,
    motion, reduceMotion: motion === 'off',
    contrastText: raw.contrastText === true, underlineLinks: raw.underlineLinks === true,
    font, pattern, corners, startPage, appIcon,
  };
}

/** True when the device asks for light colours. */
function systemPrefersLight(): boolean {
  try {
    return typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-color-scheme: light)').matches);
  } catch {
    return false;
  }
}

/** Turn a saved theme choice into the colours that are shown. Auto follows the device. */
export function resolveTheme(theme: ThemeName): 'light' | 'dark' | 'contrast' {
  if (theme === 'auto') return systemPrefersLight() ? 'light' : 'dark';
  return theme;
}

let autoThemeBound = false;

export function savePrefs(prefs: LocalPrefs): void {
  writeStore(STORAGE.prefs, prefs);
  applyTheme(prefs);
}

export function applyTheme(prefs: LocalPrefs = loadPrefs()): void {
  if (typeof document === 'undefined') return;
  const html = document.documentElement;
  const theme = resolveTheme(prefs.theme);
  html.dataset.theme = theme;
  html.dataset.themeChoice = prefs.theme;
  html.dataset.accent = prefs.accent || 'pine';
  html.dataset.fontsize = prefs.fontSize || 'md';
  html.dataset.density = prefs.density || 'comfortable';
  html.dataset.motion = prefs.motion === 'subtle' ? 'subtle' : prefs.motion === 'off' || prefs.reduceMotion ? 'off' : 'full';
  html.dataset.contrast = prefs.contrastText ? 'strong' : 'normal';
  html.dataset.underline = prefs.underlineLinks ? 'on' : 'off';
  html.dataset.font = prefs.font || 'default';
  html.dataset.pattern = prefs.pattern || 'dots';
  html.dataset.corners = prefs.corners || 'round';
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme === 'light' ? '#f3f5f7' : theme === 'dark' ? '#0f141a' : '#000000');
  // When Auto is on, follow a change to the device light/dark setting straight away.
  if (!autoThemeBound && typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    autoThemeBound = true;
    try {
      window.matchMedia('(prefers-color-scheme: light)').addEventListener('change', () => {
        if (loadPrefs().theme === 'auto') applyTheme();
      });
    } catch {
      /* older browsers without addEventListener on MediaQueryList */
    }
  }
}

export function loadNotices(): Record<string, boolean> {
  return readStore<Record<string, boolean>>(STORAGE.notices, {});
}

export function dismissNotice(id: string): void {
  const seen = loadNotices();
  seen[id] = true;
  writeStore(STORAGE.notices, seen);
}

// ---------------------------------------------------------------------------
// Date helpers
// ---------------------------------------------------------------------------

export function localDateInput(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function fmtShortDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }).format(d);
}

export function daysUntil(iso: string, from = new Date()): number {
  const target = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(target.getTime())) return 0;
  const start = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  return Math.ceil((target.getTime() - start.getTime()) / 86400000);
}

export function markPointsSummary(points: MarkPoint[]): string {
  return points.map((p) => `[${p.mark}] ${p.text}`).join('\n');
}

export function newId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}
