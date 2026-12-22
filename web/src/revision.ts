// School calendar import (.ics) and the revision timetable.
//
// Keystone ships no school timetable: every student's timetable is different.
// A student imports their own school calendar file in Settings -> Timetable.
// The imported events and the revision plan are stored on this device only.

import type { RagSubjectSeed } from './data/schema';

export interface SchoolEvent {
  /** Local date key YYYY-MM-DD. */
  d: string;
  /** Local start and end times HH:MM. */
  s: string;
  e: string;
  /** Event title (for example "Chemistry"). */
  t: string;
  /** Room or location from the calendar, when present. */
  r: string;
  /** Matching Keystone subject id, or null for registration, clubs and other events. */
  k: string | null;
}

export interface SchoolCalendar {
  version: 1;
  enabled: boolean;
  fileName: string;
  importedAt: number;
  /** Timed events inside the import window, sorted by date and time. */
  events: SchoolEvent[];
  /** Number of VEVENT entries found in the file. */
  total: number;
}

export interface RevisionConfig {
  /** Subject ids to spread across the blocks. */
  subjects: string[];
  /** 20-minute blocks per day in a school week. */
  schoolBlocks: number;
  /** 20-minute blocks per day in a holiday week. */
  holidayBlocks: number;
  /** Changes the random subject order. */
  seed: number;
}

export interface RevisionOverride {
  subjectId?: string;
  taskId?: string | null;
  subtopicId?: string | null;
  subtopicLabel?: string | null;
  label?: string;
  done?: boolean;
  /** True when the student deleted this generated block. */
  hidden?: boolean;
}

export interface RevisionStore {
  config: RevisionConfig | null;
  overrides: Record<string, RevisionOverride>;
}

export interface RevisionBlock {
  id: string;
  date: string;
  start: string;
  end: string;
  startMin: number;
  endMin: number;
  subjectId: string;
  /** The subject the random plan picked before any edit. */
  generatedSubjectId: string;
  taskId: string | null;
  subtopicId: string | null;
  subtopicLabel: string | null;
  label: string;
  done: boolean;
}

export interface WeekDayPlan {
  date: string;
  /** 0 = Monday … 6 = Sunday. */
  weekday: number;
  events: SchoolEvent[];
  blocks: RevisionBlock[];
  hasLessons: boolean;
  /** True when the school timetable is on and this day has no lessons or events. */
  noLessons: boolean;
}

export type WeekKind = 'school' | 'holiday';

export interface WeekPlan {
  monday: string;
  kind: WeekKind;
  /** True when the school timetable is on and has events. */
  calendarActive: boolean;
  /** True when the week type comes from the imported calendar rather than the fallback. */
  calendarKnown: boolean;
  days: WeekDayPlan[];
  blockCount: number;
  lessonCount: number;
}

export const CALENDAR_KEY = 'keystone.calendar.v1';
export const REVISION_KEY = 'keystone.revision.v1';

export const BLOCK_MINUTES = 20;
export const DEFAULT_SCHOOL_BLOCKS = 2;
export const DEFAULT_HOLIDAY_BLOCKS = 4;
export const MAX_BLOCKS_PER_DAY = 8;
const DAY_MS = 86400000;
const SCHOOL_DAY_CUTOFF = 16 * 60;

// ----------------------------- date helpers -----------------------------

export function parseDateKey(key: string): number {
  const [y, m, d] = key.split('-').map(Number);
  return Date.UTC(y || 1970, (m || 1) - 1, d || 1);
}

/** Monday of the week containing `date`, as a UTC timestamp at midnight. */
export function mondayOf(date: Date): number {
  const local = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  const day = new Date(local).getUTCDay();
  const offset = day === 0 ? -6 : 1 - day;
  return local + offset * DAY_MS;
}

export function dateKeyFromLocal(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function keyFromUtcMs(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

export function dateFromKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y || 1970, (m || 1) - 1, d || 1);
}

export function addDaysKey(key: string, days: number): string {
  return new Date(parseDateKey(key) + days * DAY_MS).toISOString().slice(0, 10);
}

/** 0 = Monday … 6 = Sunday. */
export function weekdayIndex(key: string): number {
  const day = new Date(parseDateKey(key)).getUTCDay();
  return day === 0 ? 6 : day - 1;
}

export function minutesOf(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function hhmmFromMinutes(mins: number): string {
  const clamped = Math.max(0, Math.min(24 * 60 - 1, Math.round(mins)));
  return `${String(Math.floor(clamped / 60)).padStart(2, '0')}:${String(clamped % 60).padStart(2, '0')}`;
}

// ----------------------------- storage -----------------------------

let calendarCache: SchoolCalendar | null | undefined;

export function loadCalendar(): SchoolCalendar | null {
  if (calendarCache !== undefined) return calendarCache;
  try {
    const raw = localStorage.getItem(CALENDAR_KEY);
    if (!raw) {
      calendarCache = null;
      return null;
    }
    const parsed = JSON.parse(raw) as Partial<SchoolCalendar>;
    if (parsed.version !== 1 || !Array.isArray(parsed.events)) {
      calendarCache = null;
      return null;
    }
    const events: SchoolEvent[] = parsed.events
      .filter((e): e is SchoolEvent => Boolean(e && typeof e.d === 'string' && typeof e.s === 'string' && typeof e.e === 'string' && typeof e.t === 'string'))
      .map((e) => ({
        d: e.d.split('T')[0],
        s: e.s,
        e: e.e,
        t: e.t,
        r: typeof e.r === 'string' ? e.r : '',
        k: typeof e.k === 'string' && e.k ? e.k : null,
      }));
    calendarCache = {
      version: 1,
      enabled: parsed.enabled !== false,
      fileName: typeof parsed.fileName === 'string' ? parsed.fileName : 'school-calendar.ics',
      importedAt: Number(parsed.importedAt) || 0,
      events,
      total: Number(parsed.total) || events.length,
    };
    return calendarCache;
  } catch {
    calendarCache = null;
    return null;
  }
}

export function saveCalendar(calendar: SchoolCalendar | null): void {
  calendarCache = calendar;
  try {
    if (calendar) localStorage.setItem(CALENDAR_KEY, JSON.stringify(calendar));
    else localStorage.removeItem(CALENDAR_KEY);
  } catch {
    // Storage full or blocked: the calendar still works for this session.
  }
}

export function clearCalendarCache(): void {
  calendarCache = undefined;
}

function cleanOverrides(input: unknown): Record<string, RevisionOverride> {
  const out: Record<string, RevisionOverride> = {};
  if (!input || typeof input !== 'object') return out;
  for (const [id, raw] of Object.entries(input as Record<string, unknown>)) {
    if (!raw || typeof raw !== 'object') continue;
    const o = raw as Record<string, unknown>;
    const entry: RevisionOverride = {};
    if (typeof o.subjectId === 'string' && o.subjectId) entry.subjectId = o.subjectId;
    if (typeof o.taskId === 'string' && o.taskId) entry.taskId = o.taskId;
    if (typeof o.subtopicId === 'string' && o.subtopicId) entry.subtopicId = o.subtopicId;
    if (typeof o.subtopicLabel === 'string' && o.subtopicLabel) entry.subtopicLabel = o.subtopicLabel;
    if (typeof o.label === 'string' && o.label) entry.label = o.label;
    if (o.done === true) entry.done = true;
    if (o.hidden === true) entry.hidden = true;
    out[id] = entry;
  }
  return out;
}

export function loadRevisionStore(): RevisionStore {
  try {
    const raw = localStorage.getItem(REVISION_KEY);
    if (!raw) return { config: null, overrides: {} };
    const parsed = JSON.parse(raw) as Partial<RevisionStore>;
    const config = parsed.config && typeof parsed.config === 'object' ? (parsed.config as RevisionConfig) : null;
    return { config, overrides: cleanOverrides(parsed.overrides) };
  } catch {
    return { config: null, overrides: {} };
  }
}

export function saveRevisionStore(store: RevisionStore): void {
  try {
    localStorage.setItem(REVISION_KEY, JSON.stringify({ config: store.config, overrides: store.overrides }));
  } catch {
    // Storage full or blocked: the plan still works for this session.
  }
}

// ----------------------------- subject matching -----------------------------

const SUBJECT_ALIASES: Record<string, string> = {
  'maths': 'mathematics',
  'math': 'mathematics',
  'mathematic': 'mathematics',
  'mathematics': 'mathematics',
  'english': 'english-language',
  'eng': 'english-language',
  'english lang': 'english-language',
  'english language': 'english-language',
  'english lit and lang': 'english-language',
  'english literature': 'english-literature',
  'english lit': 'english-literature',
  'graphics gcse': 'art-graphic-communication',
  'graphics': 'art-graphic-communication',
  'graphic design': 'art-graphic-communication',
  'graphic communication': 'art-graphic-communication',
  'it': 'cambridge-national-it',
  'information technology': 'cambridge-national-it',
  'computer science': 'computer-science',
  'computing': 'computer-science',
  're': 'religious-studies',
  're (pre)': 'religious-studies',
  'rs': 'religious-studies',
  'religious studies': 'religious-studies',
  'art': 'art-fine-art',
  'art & design': 'art-fine-art',
  'fine art': 'art-fine-art',
  'drama': 'drama',
  'music': 'music',
  'geography': 'geography',
  'history': 'history',
  'spanish': 'spanish',
  'french': 'french',
  'german': 'german',
  'latin': 'latin',
  'business': 'business',
  'business studies': 'business',
  'pe': 'physical-education',
  'physical education': 'physical-education',
  'gcse pe': 'physical-education',
  'sociology': 'sociology',
  'psychology': 'psychology',
  'design and technology': 'design-technology',
  'design technology': 'design-technology',
  'design & technology': 'design-technology',
};

/** Titles that are never a subject lesson (registration, PSHE, core PE, clubs). */
const NON_SUBJECT_TITLES = ['pm reg tutor', 'am reg tutor', 'reg tutor', 'registration', 'pshe social science', 'pshe', 'pe core', 'core pe', 'enrichment', 'choir', 'assembly', 'tutor time'];

function normaliseTitle(title: string): string {
  return title.toLowerCase().replace(/\s+/g, ' ').replace(/[.,;:]+$/g, '').trim();
}

export function matchSubjectId(title: string, catalog: { id: string; name: string; short_name: string }[]): string | null {
  const key = normaliseTitle(title);
  if (!key) return null;
  if (NON_SUBJECT_TITLES.some((n) => key === n || key.startsWith(`${n} `))) return null;
  const exists = (id: string) => catalog.some((s) => s.id === id);
  const alias = SUBJECT_ALIASES[key];
  if (alias && exists(alias)) return alias;
  for (const s of catalog) {
    if (s.id === 'combined-science') continue;
    if (normaliseTitle(s.name) === key || normaliseTitle(s.short_name) === key) return s.id;
  }
  return null;
}

// ----------------------------- .ics parsing -----------------------------

interface RawIcsEvent {
  summary: string;
  location: string;
  start: Date;
  end: Date;
}

function unfoldIcs(text: string): string[] {
  const raw = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split('\n');
  const lines: string[] = [];
  for (const line of raw) {
    if ((line.startsWith(' ') || line.startsWith('\t')) && lines.length > 0) {
      lines[lines.length - 1] += line.slice(1);
    } else {
      lines.push(line);
    }
  }
  return lines;
}

function unescapeIcs(value: string): string {
  return value
    .replace(/\\[nN]/g, ' ')
    .replace(/\\,/g, ',')
    .replace(/\\;/g, ';')
    .replace(/\\\\/g, '\\')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseIcsDate(value: string): Date | null {
  const v = value.trim();
  let m = v.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z?)$/);
  if (m) {
    const y = Number(m[1]);
    const mo = Number(m[2]);
    const d = Number(m[3]);
    const h = Number(m[4]);
    const mi = Number(m[5]);
    const s = Number(m[6]);
    if (m[7] === 'Z') return new Date(Date.UTC(y, mo - 1, d, h, mi, s));
    return new Date(y, mo - 1, d, h, mi, s);
  }
  m = v.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(Z?)$/);
  if (m) {
    const y = Number(m[1]);
    const mo = Number(m[2]);
    const d = Number(m[3]);
    const h = Number(m[4]);
    const mi = Number(m[5]);
    if (m[6] === 'Z') return new Date(Date.UTC(y, mo - 1, d, h, mi, 0));
    return new Date(y, mo - 1, d, h, mi, 0);
  }
  return null;
}

function parseDuration(value: string): number {
  const m = value.trim().match(/^P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/i);
  if (!m) return 0;
  const weeks = Number(m[1]) || 0;
  const days = Number(m[2]) || 0;
  const hours = Number(m[3]) || 0;
  const mins = Number(m[4]) || 0;
  const secs = Number(m[5]) || 0;
  return (((weeks * 7 + days) * 24 + hours) * 60 + mins) * 60000 + secs * 1000;
}

function parseIcsRawEvents(text: string): { events: RawIcsEvent[]; total: number } {
  const lines = unfoldIcs(text);
  const events: RawIcsEvent[] = [];
  let total = 0;
  let cur: Record<string, { value: string; params: string }> | null = null;
  for (const line of lines) {
    if (line === 'BEGIN:VEVENT') {
      cur = {};
      continue;
    }
    if (line === 'END:VEVENT') {
      if (cur) {
        const startProp = cur.DTSTART;
        if (startProp && !/VALUE=DATE/i.test(startProp.params)) {
          const start = parseIcsDate(startProp.value);
          if (start && !Number.isNaN(start.getTime())) {
            total += 1;
            let end: Date | null = null;
            if (cur.DTEND && !/VALUE=DATE/i.test(cur.DTEND.params)) end = parseIcsDate(cur.DTEND.value);
            if ((!end || Number.isNaN(end.getTime()) || end.getTime() <= start.getTime()) && cur.DURATION) {
              const ms = parseDuration(cur.DURATION.value);
              if (ms > 0) end = new Date(start.getTime() + ms);
            }
            if (!end || Number.isNaN(end.getTime()) || end.getTime() <= start.getTime()) {
              end = new Date(start.getTime() + 60 * 60000);
            }
            const summary = unescapeIcs(cur.SUMMARY?.value || '');
            const location = unescapeIcs(cur.LOCATION?.value || '');
            if (summary) events.push({ summary, location, start, end });
          }
        } else if (startProp) {
          // All-day event (holiday, INSET day, school trip): not a timed lesson.
          total += 1;
        }
      }
      cur = null;
      continue;
    }
    if (!cur) continue;
    const colon = line.indexOf(':');
    if (colon <= 0) continue;
    const head = line.slice(0, colon);
    const parts = head.split(';');
    const key = (parts[0] || '').toUpperCase();
    if (!key || key in cur) continue;
    cur[key] = { value: line.slice(colon + 1), params: parts.slice(1).join(';') };
  }
  return { events, total };
}

export interface IcsImportOk {
  ok: true;
  calendar: SchoolCalendar;
}
export interface IcsImportError {
  ok: false;
  error: string;
}
export type IcsImportResult = IcsImportOk | IcsImportError;

/** Parse a school calendar .ics file into Keystone's compact local-time event list. */
export function importIcsText(
  text: string,
  catalog: { id: string; name: string; short_name: string }[],
  now = Date.now(),
  fileName = 'school-calendar.ics',
): IcsImportResult {
  if (!/BEGIN:VCALENDAR/i.test(text) || !/BEGIN:VEVENT/i.test(text)) {
    return { ok: false, error: 'That file is not an iCalendar (.ics) file. Export your school calendar as .ics and try again.' };
  }
  const { events: raw, total } = parseIcsRawEvents(text);
  if (total === 0) {
    return { ok: false, error: 'No events were found in that calendar file.' };
  }
  const from = now - 120 * DAY_MS;
  const to = now + 600 * DAY_MS;
  const seen = new Set<string>();
  const events: SchoolEvent[] = [];
  for (const ev of raw) {
    const startMs = ev.start.getTime();
    if (startMs < from || startMs > to) continue;
    const dur = ev.end.getTime() - ev.start.getTime();
    if (dur <= 0 || dur > 8 * 60 * 60000) continue;
    const d = dateKeyFromLocal(ev.start);
    const s = hhmmFromLocal(ev.start);
    const sameDay = dateKeyFromLocal(ev.end) === d;
    const e = sameDay ? hhmmFromLocal(ev.end) : '23:59';
    if (minutesOf(e) <= minutesOf(s)) continue;
    const title = ev.summary.slice(0, 80);
    const key = `${d}|${s}|${e}|${title.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    events.push({
      d,
      s,
      e,
      t: title,
      r: ev.location.slice(0, 40),
      k: matchSubjectId(title, catalog),
    });
  }
  if (events.length === 0) {
    return { ok: false, error: 'That calendar has no timed events in the next two years. Check that you exported your school timetable calendar.' };
  }
  events.sort((a, b) => a.d.localeCompare(b.d) || a.s.localeCompare(b.s) || a.t.localeCompare(b.t));
  const cal: SchoolCalendar = {
    version: 1,
    enabled: true,
    fileName: fileName || 'school-calendar.ics',
    importedAt: now,
    events,
    total,
  };
  return { ok: true, calendar: cal };
}

function hhmmFromLocal(d: Date): string {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

// ----------------------------- revision plan -----------------------------

/** Expand Combined Science into the three separate science sheets. */
export function defaultRevisionSubjects(profileSubjectIds: string[]): string[] {
  const out: string[] = [];
  for (const id of profileSubjectIds) {
    const ids = id === 'combined-science' ? ['biology', 'chemistry', 'physics'] : [id];
    for (const x of ids) if (x && !out.includes(x)) out.push(x);
  }
  return out;
}

export function normalizeRevisionConfig(input: Partial<RevisionConfig> | null | undefined, fallbackSubjects: string[]): RevisionConfig {
  const blocks = (v: unknown, fallback: number): number => {
    const n = Number(v);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(0, Math.min(MAX_BLOCKS_PER_DAY, Math.round(n)));
  };
  const rawSubjects = Array.isArray(input?.subjects)
    ? input!.subjects.filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
    : fallbackSubjects;
  const subjects = Array.from(new Set(rawSubjects.map((s) => s.trim())));
  const seed = Number(input?.seed);
  return {
    subjects,
    schoolBlocks: blocks(input?.schoolBlocks, DEFAULT_SCHOOL_BLOCKS),
    holidayBlocks: blocks(input?.holidayBlocks, DEFAULT_HOLIDAY_BLOCKS),
    seed: Number.isFinite(seed) ? Math.trunc(seed) : 1,
  };
}

export function calendarActive(calendar: SchoolCalendar | null): boolean {
  return Boolean(calendar && calendar.enabled && calendar.events.length > 0);
}

export function eventsOnDate(calendar: SchoolCalendar | null, date: string): SchoolEvent[] {
  if (!calendar) return [];
  return calendar.events.filter((e) => e.d === date).sort((a, b) => a.s.localeCompare(b.s) || a.t.localeCompare(b.t));
}

function overlapsEvents(startMin: number, endMin: number, events: SchoolEvent[]): boolean {
  return events.some((e) => startMin < minutesOf(e.e) && endMin > minutesOf(e.s));
}

function afterSchoolTimes(startFrom: number, count: number, events: SchoolEvent[]): number[] {
  const out: number[] = [];
  let cur = startFrom;
  let guard = 0;
  while (out.length < count && cur + BLOCK_MINUTES <= 22 * 60 && guard < 100) {
    guard += 1;
    if (!overlapsEvents(cur, cur + BLOCK_MINUTES, events)) {
      out.push(cur);
      cur += BLOCK_MINUTES + 10;
    } else {
      cur += 15;
    }
  }
  return out;
}

const FREE_DAY_SLOTS = [10 * 60, 10 * 60 + 40, 11 * 60 + 20, 14 * 60, 14 * 60 + 40, 15 * 60 + 20, 16 * 60, 16 * 60 + 40, 17 * 60 + 20, 18 * 60, 18 * 60 + 40];

function freeDayTimes(count: number, events: SchoolEvent[]): number[] {
  const out: number[] = [];
  for (const st of FREE_DAY_SLOTS) {
    if (out.length >= count) break;
    if (!overlapsEvents(st, st + BLOCK_MINUTES, events)) out.push(st);
  }
  let cur = 19 * 60 + 20;
  while (out.length < count && cur + BLOCK_MINUTES <= 22 * 60) {
    if (!overlapsEvents(cur, cur + BLOCK_MINUTES, events)) out.push(cur);
    cur += 40;
  }
  return out;
}

function mulberry32(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(items: T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function weekSeed(mondayMs: number, seed: number): number {
  const week = Math.floor(mondayMs / (7 * DAY_MS));
  return (Math.imul(seed | 0, 2654435761) + Math.imul(week, 40503) + 12345) >>> 0;
}

/** Build a balanced random subject order: each subject appears about equally often. */
function subjectSequence(pool: string[], total: number, seed: number): string[] {
  const clean = pool.filter(Boolean);
  if (clean.length === 0 || total <= 0) return [];
  const rng = mulberry32(seed);
  const seq: string[] = [];
  while (seq.length < total) {
    const bag = shuffle(clean, rng);
    for (let i = 0; i < bag.length && seq.length < total; i += 1) {
      let pick = bag[i];
      if (seq.length > 0 && pick === seq[seq.length - 1] && bag.length > 1) {
        const j = bag.findIndex((x, idx) => idx > i && x !== pick);
        if (j > i) {
          const tmp = bag[j];
          bag[j] = pick;
          pick = tmp;
        }
      }
      seq.push(pick);
    }
  }
  return seq;
}

/**
 * Build one week of school events and revision blocks.
 * Blocks never overlap school events. School weeks use `schoolBlocks` per day;
 * holiday weeks use `holidayBlocks` per day. Without an imported calendar,
 * weekdays use the school count (after 16:30) and weekends use the holiday count.
 */
export function buildWeekPlan(
  mondayMs: number,
  config: RevisionConfig,
  calendar: SchoolCalendar | null,
  overrides: Record<string, RevisionOverride>,
  now = new Date(),
): WeekPlan {
  const mondayKey = keyFromUtcMs(mondayMs);
  const active = calendarActive(calendar);
  const dateKeys = Array.from({ length: 7 }, (_, i) => addDaysKey(mondayKey, i));
  const dayEvents = dateKeys.map((k) => (active ? eventsOnDate(calendar, k) : []));
  const hasLessons = dayEvents.map((evs) => evs.some((e) => minutesOf(e.s) < SCHOOL_DAY_CUTOFF));
  const kind: WeekKind = active ? (hasLessons.slice(0, 5).some(Boolean) ? 'school' : 'holiday') : 'school';
  const subjects = config.subjects;
  const counts = dateKeys.map((_, i) => {
    if (subjects.length === 0) return 0;
    if (active) return kind === 'school' ? config.schoolBlocks : config.holidayBlocks;
    return i <= 4 ? config.schoolBlocks : config.holidayBlocks;
  });
  const total = counts.reduce((n, c) => n + c, 0);
  const sequence = subjectSequence(subjects, total, weekSeed(mondayMs, config.seed));
  let seqIndex = 0;
  const days: WeekDayPlan[] = dateKeys.map((date, i) => {
    const events = dayEvents[i];
    const hasSchoolLessons = hasLessons[i];
    let times: number[] = [];
    if (events.length > 0) {
      const lastEnd = events.reduce((max, e) => Math.max(max, minutesOf(e.e)), 0);
      const startFrom = Math.ceil(Math.max(16 * 60 + 30, lastEnd + 30) / 5) * 5;
      times = afterSchoolTimes(startFrom, counts[i], events);
    } else if (i <= 4 && !active) {
      times = afterSchoolTimes(16 * 60 + 30, counts[i], []);
    } else {
      times = freeDayTimes(counts[i], events);
    }
    const blocks: RevisionBlock[] = [];
    for (const startMin of times) {
      const generatedSubjectId = sequence[seqIndex] || subjects[0] || '';
      seqIndex += 1;
      const endMin = startMin + BLOCK_MINUTES;
      const start = hhmmFromMinutes(startMin);
      const id = `${date}T${start}`;
      const ov = overrides[id];
      if (ov?.hidden) continue;
      blocks.push({
        id,
        date,
        start,
        end: hhmmFromMinutes(endMin),
        startMin,
        endMin,
        subjectId: ov?.subjectId || generatedSubjectId,
        generatedSubjectId,
        taskId: ov?.taskId || null,
        subtopicId: ov?.subtopicId || null,
        subtopicLabel: ov?.subtopicLabel || null,
        label: ov?.label || '',
        done: Boolean(ov?.done),
      });
    }
    blocks.sort((a, b) => a.startMin - b.startMin);
    return {
      date,
      weekday: i,
      events,
      blocks,
      hasLessons: hasSchoolLessons,
      noLessons: active && events.length === 0,
    };
  });
  return {
    monday: mondayKey,
    kind,
    calendarActive: active,
    calendarKnown: active,
    days,
    blockCount: days.reduce((n, d) => n + d.blocks.length, 0),
    lessonCount: days.reduce((n, d) => n + d.events.length, 0),
  };
}

/** The next dated lesson in the next few days, for the "next up" banner. */
export function nextSchoolEvent(calendar: SchoolCalendar | null, now = new Date()): { event: SchoolEvent; date: string; start: Date } | null {
  if (!calendarActive(calendar) || !calendar) return null;
  const todayKey = dateKeyFromLocal(now);
  for (let i = 0; i < 10; i += 1) {
    const date = addDaysKey(todayKey, i);
    for (const ev of eventsOnDate(calendar, date)) {
      const [h, m] = ev.s.split(':').map(Number);
      const [eh, em] = ev.e.split(':').map(Number);
      const starts = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, h || 0, m || 0, 0, 0);
      const ends = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, eh || 0, em || 0, 0, 0);
      if (ends.getTime() > now.getTime()) return { event: ev, date, start: starts };
    }
  }
  return null;
}

/** Resolve a link label for a revision block from the student's tasks or RAG sheets. */
export function subtopicTitle(sheets: RagSubjectSeed[], subjectId: string, subtopicId: string): string | null {
  for (const sheet of sheets) {
    if (sheet.subjectId !== subjectId) continue;
    for (const paper of sheet.papers) {
      for (const topic of paper.topics) {
        const sub = topic.subtopics.find((s) => s.id === subtopicId);
        if (sub) return `${topic.title} · ${sub.title}`;
      }
    }
  }
  return null;
}
