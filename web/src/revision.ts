// School calendar import/export (.ics) and the revision timetable.
//
// Keystone ships no school timetable: every student's timetable is different.
// A student imports their own school calendar file in Settings -> Timetable.
// The imported events and the revision plan are synced documents: they upload to the
// account on the next sync and merge newest-wins with offline edits from other devices.

import type { RagSubjectSeed } from './data/schema';
import {
  batchDocs, deleteDoc, docVersion, docsWithPrefix, getDoc, hasDocRecord, mirrorStore, putDoc,
} from './syncDocs';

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

/** A custom event, or time booked for a task, added by the student on the calendar. */
export interface UserEvent {
  id: string;
  /** Local date key YYYY-MM-DD. */
  date: string;
  /** Local start and end times HH:MM. */
  start: string;
  end: string;
  title: string;
  note?: string;
  /** Optional Keystone subject id, used for the colour. */
  subjectId?: string | null;
  /** When set, this block is booked time for a task from Tasks. */
  taskId?: string | null;
}

export interface RevisionConfig {
  /** Subject ids to spread across the blocks. */
  subjects: string[];
  /** Blocks per day in a school week (each block uses the subject's session length). */
  schoolBlocks: number;
  /** Blocks per day in a holiday week. */
  holidayBlocks: number;
  /** Changes the random subject order. */
  seed: number;
  /** Revision load for each subject id: 0 = paused (not quizzed or timetabled), 1 = light, 2 = normal, 3 = high. */
  loads?: Record<string, number>;
  /** Session length in minutes for each subject id (10–90). */
  minutes?: Record<string, number>;
}

export type RevisionLoad = 0 | 1 | 2 | 3;

export const REVISION_LOAD_OPTIONS: { value: RevisionLoad; label: string; hint: string; weight: number }[] = [
  { value: 0, label: 'Paused', hint: 'No quizzes in Smart Mix and not on the timetable. Flashcards still open by hand.', weight: 0 },
  { value: 1, label: 'Light', hint: 'A little revision. Good for a subject you are already strong in.', weight: 1 },
  { value: 2, label: 'Normal', hint: 'A steady share of your revision time.', weight: 2 },
  { value: 3, label: 'High', hint: 'Extra time and more quizzes. Good for a subject you want to improve.', weight: 4 },
];

/** Session lengths offered for each subject (minutes). */
export const SESSION_MINUTE_OPTIONS = [10, 15, 20, 25, 30, 40, 45, 60, 75, 90];
export const DEFAULT_SESSION_MINUTES = 20;
/** Coursework-only subjects (mostly drawing and making) are paused by default. */
export const DEFAULT_PAUSED_SUBJECTS = ['art-graphic-communication'];
export const DEFAULT_REVISION_LOAD: RevisionLoad = 2;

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

/** Kind of block in the repeating weekly plan. */
export type WeeklyKind = 'busy' | 'study';

/** What a timetable block is for. Study and homework are the 20-minute block types. */
export type WeeklyCategory = 'school' | 'club' | 'study' | 'homework' | 'out' | 'eating' | 'other';

/** One block in the repeating weekly plan (Monday to Sunday). */
export interface WeeklyBlock {
  id: string;
  /** 0 = Monday … 6 = Sunday. */
  day: number;
  /** Local start and end times HH:MM. */
  start: string;
  end: string;
  /** Away time (school, club, work…) or a study block. */
  kind: WeeklyKind;
  /** Name shown on the block (School, Club…) or an optional study note. */
  title: string;
  /** Study blocks: a fixed subject id, or null to let Keystone pick. */
  subjectId?: string | null;
  /** Timetable editor category (school, club, study, homework, out, eating, other). */
  cat?: WeeklyCategory;
}

/** Repeating weekly plan: away times and study blocks, the same every week. */
export interface WeeklyPlan {
  version: 1;
  blocks: WeeklyBlock[];
  /** When the student wakes up (HH:MM). Sets where the timetable editor grid starts. */
  wake?: string;
  /** When the student gets back from school (HH:MM). Sets the end of weekday school blocks. */
  home?: string;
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
  /** Away time from the repeating weekly plan (school, clubs…). Not shown as lessons. */
  away: WeeklyBlock[];
  blocks: RevisionBlock[];
  /** Custom events and booked task times added by the student. */
  userEvents: UserEvent[];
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

const CALENDAR_DOC = 'calendar';
const LEGACY_USER_EVENTS_DOC = 'user-events';
const USER_EVENT_PREFIX = 'user-event:';
const REVISION_CONFIG_DOC = 'revision-config';
const REVISION_OVERRIDE_PREFIX = 'revision-override:';

/** Safe document key part for an event id. Normal ids pass through unchanged. */
function safeUserEventId(id: string): string {
  let out = '';
  for (const ch of id) {
    if (/[A-Za-z0-9_-]/.test(ch)) {
      out += ch;
    } else {
      for (const byte of new TextEncoder().encode(ch)) out += `_${byte.toString(16).padStart(2, '0')}`;
    }
  }
  return out.slice(0, 100);
}

function normalizeUserEvent(raw: Partial<UserEvent> | null | undefined): UserEvent | null {
  if (!raw || typeof raw !== 'object') return null;
  const id = typeof raw.id === 'string' ? raw.id.trim() : '';
  const date = typeof raw.date === 'string' ? raw.date.slice(0, 10) : '';
  const start = typeof raw.start === 'string' ? raw.start.slice(0, 5) : '';
  const end = typeof raw.end === 'string' ? raw.end.slice(0, 5) : '';
  const title = typeof raw.title === 'string' ? raw.title.trim().slice(0, 120) : '';
  if (!id || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(start) || !/^\d{2}:\d{2}$/.test(end)) return null;
  if (minutesOf(end) <= minutesOf(start)) return null;
  const taskId = typeof raw.taskId === 'string' && raw.taskId.trim() ? raw.taskId.trim() : null;
  if (!title && !taskId) return null;
  const subjectId = typeof raw.subjectId === 'string' && raw.subjectId.trim() ? raw.subjectId.trim() : null;
  return {
    id,
    date,
    start,
    end,
    title,
    note: typeof raw.note === 'string' ? raw.note.slice(0, 240) : '',
    subjectId,
    taskId,
  };
}

/** All custom events and booked task times, sorted by date and time. */
export function loadUserEvents(): UserEvent[] {
  try {
    const byId = new Map<string, UserEvent>();
    for (const doc of docsWithPrefix(USER_EVENT_PREFIX)) {
      if (doc.deleted) continue;
      const event = normalizeUserEvent(doc.data as Partial<UserEvent>);
      if (event) byId.set(event.id, event);
    }
    // Upgrade path: earlier versions stored all events in one document. Split them so
    // additions and edits made offline on two devices both survive the next sync.
    const legacy = getDoc<{ version?: number; events?: Partial<UserEvent>[] }>(LEGACY_USER_EVENTS_DOC);
    const legacyList = legacy && Array.isArray(legacy.events) ? legacy.events : [];
    if (legacyList.length > 0 || hasDocRecord(LEGACY_USER_EVENTS_DOC)) {
      batchDocs(() => {
        for (const item of legacyList) {
          const event = normalizeUserEvent(item);
          if (!event || byId.has(event.id)) continue;
          byId.set(event.id, event);
          putDoc(`${USER_EVENT_PREFIX}${safeUserEventId(event.id)}`, 'user-event', event, { notify: false });
        }
        if (hasDocRecord(LEGACY_USER_EVENTS_DOC)) deleteDoc(LEGACY_USER_EVENTS_DOC, { notify: false });
      });
    }
    return Array.from(byId.values()).sort((a, b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start) || a.end.localeCompare(b.end));
  } catch {
    return [];
  }
}

/** Save the student's calendar events, one synced document per event so edits merge. */
export function saveUserEvents(events: UserEvent[]): void {
  const clean = events.map((e) => normalizeUserEvent(e)).filter((e): e is UserEvent => Boolean(e));
  try {
    const prevDocs = docsWithPrefix(USER_EVENT_PREFIX);
    batchDocs(() => {
      const keep = new Set<string>();
      for (const event of clean) {
        const docId = `${USER_EVENT_PREFIX}${safeUserEventId(event.id)}`;
        keep.add(docId);
        const current = normalizeUserEvent(getDoc<UserEvent>(docId));
        if (current && JSON.stringify(current) === JSON.stringify(event)) continue;
        putDoc(docId, 'user-event', event, { notify: false });
      }
      for (const doc of prevDocs) {
        if (doc.deleted || keep.has(doc.id)) continue;
        deleteDoc(doc.id, { notify: false });
      }
      if (hasDocRecord(LEGACY_USER_EVENTS_DOC)) deleteDoc(LEGACY_USER_EVENTS_DOC, { notify: false });
    });
  } catch (error) {
    // The events stay in the caller's state; the next save retries the write.
    console.warn('Could not store calendar events in synced documents', error);
  }
}

let calendarCache: SchoolCalendar | null | undefined;
let calendarCacheVersion = -1;

function normalizeCalendar(parsed: Partial<SchoolCalendar> | null | undefined): SchoolCalendar | null {
  if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.events)) return null;
  const events: SchoolEvent[] = parsed.events
    .filter((e): e is SchoolEvent => Boolean(e && typeof e.d === 'string' && typeof e.s === 'string' && typeof e.e === 'string' && typeof e.t === 'string'))
    .filter((e) => !isJunkEventTitle(e.t))
    .map((e) => ({
      d: e.d.split('T')[0],
      s: e.s,
      e: e.e,
      t: e.t,
      r: typeof e.r === 'string' ? e.r : '',
      k: isNonSubjectTitle(e.t) ? null : typeof e.k === 'string' && e.k ? e.k : null,
    }));
  return {
    version: 1,
    enabled: parsed.enabled !== false,
    fileName: typeof parsed.fileName === 'string' ? parsed.fileName : 'school-calendar.ics',
    importedAt: Number(parsed.importedAt) || 0,
    events,
    total: Number(parsed.total) || events.length,
  };
}

export function loadCalendar(): SchoolCalendar | null {
  const v = docVersion();
  if (calendarCache !== undefined && calendarCacheVersion === v) return calendarCache;
  let cal: SchoolCalendar | null = null;
  let mirrored = false;
  try {
    const doc = getDoc<Partial<SchoolCalendar>>(CALENDAR_DOC);
    if (doc) {
      cal = normalizeCalendar(doc);
      mirrored = true;
    } else if (!hasDocRecord(CALENDAR_DOC)) {
      // Upgrade path: the timetable was device-only before documents were synced.
      // Move it into the workspace so the next sync uploads it to the account.
      const raw = localStorage.getItem(CALENDAR_KEY);
      if (raw) {
        const legacy = normalizeCalendar(JSON.parse(raw) as Partial<SchoolCalendar>);
        if (legacy) {
          putDoc(CALENDAR_DOC, 'calendar', legacy);
          cal = legacy;
        }
      }
    } else {
      // A tombstone exists: the timetable was removed on another device.
      mirrored = true;
    }
    if (mirrored) mirrorStore(CALENDAR_KEY, cal);
  } catch {
    cal = null;
  }
  calendarCache = cal;
  calendarCacheVersion = docVersion();
  return cal;
}

export function saveCalendar(calendar: SchoolCalendar | null): void {
  calendarCache = calendar;
  mirrorStore(CALENDAR_KEY, calendar);
  if (calendar) putDoc(CALENDAR_DOC, 'calendar', calendar);
  else deleteDoc(CALENDAR_DOC);
  calendarCacheVersion = docVersion();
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

function readLegacyRevision(): RevisionStore | null {
  try {
    const raw = localStorage.getItem(REVISION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<RevisionStore>;
    const config = parsed.config && typeof parsed.config === 'object' ? (parsed.config as RevisionConfig) : null;
    const overrides = cleanOverrides(parsed.overrides);
    if (!config && Object.keys(overrides).length === 0) return null;
    return { config, overrides };
  } catch {
    return null;
  }
}

export function loadRevisionStore(): RevisionStore {
  try {
    const overrideDocs = docsWithPrefix(REVISION_OVERRIDE_PREFIX);
    if (hasDocRecord(REVISION_CONFIG_DOC) || overrideDocs.length > 0) {
      const stored = getDoc<Partial<RevisionConfig>>(REVISION_CONFIG_DOC);
      const config = stored && typeof stored === 'object' ? (stored as RevisionConfig) : null;
      const overrides: Record<string, RevisionOverride> = {};
      for (const doc of overrideDocs) {
        if (doc.deleted) continue;
        const id = doc.id.slice(REVISION_OVERRIDE_PREFIX.length);
        const cleaned = cleanOverrides({ [id]: doc.data });
        if (cleaned[id]) overrides[id] = cleaned[id];
      }
      // Keep the mirror fresh so backups and early boot see the same plan.
      mirrorStore(REVISION_KEY, { config, overrides });
      return { config, overrides };
    }
    // Upgrade path: move the device-only plan into synced documents.
    const legacy = readLegacyRevision();
    if (!legacy) return { config: null, overrides: {} };
    batchDocs(() => {
      if (legacy.config) putDoc(REVISION_CONFIG_DOC, 'revision-config', legacy.config, { notify: false });
      for (const [id, override] of Object.entries(legacy.overrides)) {
        putDoc(`${REVISION_OVERRIDE_PREFIX}${id}`, 'revision-override', override, { notify: false });
      }
    });
    return legacy;
  } catch {
    return readLegacyRevision() ?? { config: null, overrides: {} };
  }
}

export function saveRevisionStore(store: RevisionStore): void {
  mirrorStore(REVISION_KEY, { config: store.config, overrides: store.overrides });
  try {
    const prev = loadRevisionStore();
    batchDocs(() => {
      if (JSON.stringify(prev.config) !== JSON.stringify(store.config)) {
        if (store.config) putDoc(REVISION_CONFIG_DOC, 'revision-config', store.config, { notify: false });
        else if (hasDocRecord(REVISION_CONFIG_DOC)) deleteDoc(REVISION_CONFIG_DOC, { notify: false });
      }
      const prevIds = new Set(Object.keys(prev.overrides));
      const nextIds = new Set(Object.keys(store.overrides));
      for (const id of nextIds) {
        if (JSON.stringify(prev.overrides[id]) === JSON.stringify(store.overrides[id])) continue;
        putDoc(`${REVISION_OVERRIDE_PREFIX}${id}`, 'revision-override', store.overrides[id], { notify: false });
      }
      for (const id of prevIds) {
        if (nextIds.has(id)) continue;
        if (hasDocRecord(`${REVISION_OVERRIDE_PREFIX}${id}`)) deleteDoc(`${REVISION_OVERRIDE_PREFIX}${id}`, { notify: false });
      }
    });
  } catch (error) {
    // The local mirror above keeps the plan; it uploads on the next sync.
    console.warn('Could not store the revision plan in synced documents', error);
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

/** Titles that are never a GCSE subject lesson (registration, core RE, core PE, PSHE, clubs). */
const NON_SUBJECT_TITLES = [
  'pm reg tutor', 'am reg tutor', 'reg tutor', 'registration', 'pshe social science', 'pshe',
  'pe core', 'core pe', 'enrichment', 'choir', 'assembly', 'tutor time',
  // PRE is core RE, not the GCSE Religious Studies subject.
  're (pre)', 're pre', 'pre', 'core re', 're core',
];

function normaliseTitle(title: string): string {
  return title.toLowerCase().replace(/\s+/g, ' ').replace(/[.,;:]+$/g, '').trim();
}

/** Core RE, registration and other lessons that are not a GCSE subject. */
export function isNonSubjectTitle(title: string): boolean {
  const key = normaliseTitle(title);
  return Boolean(key) && NON_SUBJECT_TITLES.some((n) => key === n || key.startsWith(`${n} `));
}

const JUNK_CLASS_CODE = /^\d{1,2}\s*[A-Z]{1,4}(?:[\s/\-–—(]|$)/;
const JUNK_YEAR_TAG = /\(\s*(?:19|20)?\d{2}\s*[/\-–—]\s*(?:(?:19|20)?\d{2})?\s*\)/;
const JUNK_CODE_PAIR = /^[A-Z]{2,4}(?:\s*[/\-]\s*[A-Z]{2,4})+(?:\s*\(.*\))?$/;

/** True for meaningless calendar rows that some school exports generate, such as "11ABY/JBL (26/27)". */
export function isJunkEventTitle(title: string): boolean {
  const t = title.replace(/\s+/g, ' ').trim();
  if (!t) return true;
  if (JUNK_CLASS_CODE.test(t)) return true;
  if (JUNK_YEAR_TAG.test(t)) return true;
  if (JUNK_CODE_PAIR.test(t)) return true;
  return false;
}

export function matchSubjectId(title: string, catalog: { id: string; name: string; short_name: string }[]): string | null {
  const key = normaliseTitle(title);
  if (!key) return null;
  if (isJunkEventTitle(title)) return null;
  if (isNonSubjectTitle(title)) return null;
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

interface IcsZone {
  mode: 'utc' | 'local' | 'zoned';
  tzid?: string;
}

interface IcsWallTime {
  y: number;
  mo: number;
  d: number;
  h: number;
  mi: number;
  s: number;
}

interface IcsRule {
  freq: 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY';
  interval: number;
  count: number;
  until: number;
  byday: string[];
}

interface RawIcsEvent {
  summary: string;
  location: string;
  start: Date;
  end: Date;
  icsStart: string;
  rrule: string;
  exdates: number[];
  zone: IcsZone;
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

function icsZone(value: string, params: string): IcsZone {
  if (/Z$/i.test(value.trim())) return { mode: 'utc' };
  const m = /TZID=(?:"([^"]+)"|([^;:]+))/i.exec(params || '');
  const tzid = (m?.[1] || m?.[2] || '').trim();
  return tzid ? { mode: 'zoned', tzid } : { mode: 'local' };
}

function icsWallTime(value: string): IcsWallTime | null {
  const v = value.trim();
  const m = v.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?)?/);
  if (!m) return null;
  return {
    y: Number(m[1]),
    mo: Number(m[2]),
    d: Number(m[3]),
    h: Number(m[4] || 0),
    mi: Number(m[5] || 0),
    s: Number(m[6] || 0),
  };
}

/** Convert a wall-clock time in an IANA time zone to the matching instant (handles DST). */
function zonedTimeToDate(w: IcsWallTime, tzid: string): Date {
  const guess = Date.UTC(w.y, w.mo - 1, w.d, w.h, w.mi, w.s);
  try {
    const fmt = new Intl.DateTimeFormat('en-GB', {
      timeZone: tzid,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    const localAsUtc = (ms: number) => {
      const o: Record<string, number> = {};
      for (const p of fmt.formatToParts(new Date(ms))) {
        if (p.type !== 'literal') o[p.type] = Number(p.value);
      }
      return Date.UTC(o.year, (o.month || 1) - 1, o.day || 1, o.hour || 0, o.minute || 0, o.second || 0);
    };
    const ts1 = guess - (localAsUtc(guess) - guess);
    const ts2 = guess - (localAsUtc(ts1) - ts1);
    return new Date(ts2);
  } catch {
    return new Date(w.y, w.mo - 1, w.d, w.h, w.mi, w.s);
  }
}

function makeOccurrence(w: IcsWallTime, zone: IcsZone): Date {
  if (zone.mode === 'utc') return new Date(Date.UTC(w.y, w.mo - 1, w.d, w.h, w.mi, w.s));
  if (zone.mode === 'zoned' && zone.tzid) return zonedTimeToDate(w, zone.tzid);
  return new Date(w.y, w.mo - 1, w.d, w.h, w.mi, w.s);
}

function parseIcsDate(value: string, params = ''): Date | null {
  const w = icsWallTime(value);
  if (!w || !/T\d{4}/.test(value)) return null;
  const d = makeOccurrence(w, icsZone(value, params));
  return Number.isNaN(d.getTime()) ? null : d;
}

function parseIcsRule(value: string): IcsRule | null {
  const parts: Record<string, string> = {};
  for (const chunk of value.trim().split(';')) {
    const eq = chunk.indexOf('=');
    if (eq > 0) parts[chunk.slice(0, eq).toUpperCase()] = chunk.slice(eq + 1).trim();
  }
  const freq = (parts.FREQ || '').toUpperCase();
  if (!['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY'].includes(freq)) return null;
  let until = Number.POSITIVE_INFINITY;
  if (parts.UNTIL) {
    const u = icsWallTime(parts.UNTIL);
    if (u) {
      const isDateOnly = !/T\d{4}/.test(parts.UNTIL);
      const endOfDay = isDateOnly ? { ...u, h: 23, mi: 59, s: 59 } : u;
      const zone: IcsZone = /Z$/i.test(parts.UNTIL) ? { mode: 'utc' } : { mode: 'local' };
      until = makeOccurrence(endOfDay, zone).getTime();
    }
  }
  return {
    freq: freq as IcsRule['freq'],
    interval: Math.max(1, Math.min(52, Number(parts.INTERVAL) || 1)),
    count: Math.max(0, Math.min(500, Number(parts.COUNT) || 0)),
    until,
    byday: (parts.BYDAY || '').toUpperCase().split(',').map((s) => s.trim()).filter(Boolean),
  };
}

function addCivilDays(date: Date, days: number): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() + days, 12));
}

const ICS_WEEKDAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];

/** Expand a recurring event inside the import window, keeping its wall-clock time across DST. */
function expandIcsEvent(ev: RawIcsEvent, from: number, to: number): Date[] {
  if (!ev.rrule) return [ev.start];
  const rule = parseIcsRule(ev.rrule);
  if (!rule) return [ev.start];
  const wall = icsWallTime(ev.icsStart);
  if (!wall) return [ev.start];
  const startCivil = new Date(Date.UTC(wall.y, wall.mo - 1, wall.d, 12));
  const startMs = ev.start.getTime();
  const excluded = new Set(ev.exdates);
  const out: Date[] = [];
  let generated = 0;

  const consider = (w: IcsWallTime): boolean => {
    const dt = makeOccurrence(w, ev.zone).getTime();
    if (dt > rule.until || dt > to) return false;
    if (dt < startMs) return true;
    if (rule.count && generated >= rule.count) return false;
    generated += 1;
    if (dt >= from && !excluded.has(dt) && out.length < 400) out.push(new Date(dt));
    return true;
  };

  if (rule.freq === 'DAILY') {
    for (let k = 0; k < 2000; k++) {
      const c = addCivilDays(startCivil, k * rule.interval);
      if (c.getTime() > to + 2 * DAY_MS) break;
      if (!consider({ y: c.getUTCFullYear(), mo: c.getUTCMonth() + 1, d: c.getUTCDate(), h: wall.h, mi: wall.mi, s: wall.s })) break;
    }
  } else if (rule.freq === 'WEEKLY') {
    const weekStart0 = addCivilDays(startCivil, -((startCivil.getUTCDay() + 6) % 7));
    const wanted = rule.byday.length
      ? rule.byday.map((code) => ICS_WEEKDAYS.indexOf(code.slice(-2))).filter((d) => d >= 0)
      : [startCivil.getUTCDay()];
    const ordered = Array.from(new Set(wanted)).sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
    let stop = false;
    for (let week = 0; week < 3000 && !stop; week++) {
      const offsetDays = week * 7 * rule.interval;
      const weekStart = addCivilDays(weekStart0, offsetDays);
      if (weekStart.getTime() > to + 9 * DAY_MS) break;
      for (const wd of ordered) {
        const c = addCivilDays(weekStart, (wd + 6) % 7);
        if (!consider({ y: c.getUTCFullYear(), mo: c.getUTCMonth() + 1, d: c.getUTCDate(), h: wall.h, mi: wall.mi, s: wall.s })) {
          stop = true;
          break;
        }
      }
      if (out.length >= 400) break;
    }
  } else if (rule.freq === 'MONTHLY' || rule.freq === 'YEARLY') {
    const step = rule.freq === 'MONTHLY' ? rule.interval : rule.interval * 12;
    for (let k = 0; k < 600; k++) {
      const monthIndex = wall.mo - 1 + k * step;
      const y = wall.y + Math.floor(monthIndex / 12);
      const mo = ((monthIndex % 12) + 12) % 12;
      const first = new Date(Date.UTC(y, mo, 1, 12));
      let day: number | null = null;
      const byday = rule.byday[0] ? /^([+-]?\d+)?\s*(SU|MO|TU|WE|TH|FR|SA)$/.exec(rule.byday[0]) : null;
      if (byday) {
        const wd = ICS_WEEKDAYS.indexOf(byday[2]);
        const nth = byday[1] ? Number(byday[1]) : 1;
        const daysInMonth = new Date(Date.UTC(y, mo + 1, 0, 12)).getUTCDate();
        const matches: number[] = [];
        for (let d = 1; d <= daysInMonth; d++) {
          if (new Date(Date.UTC(y, mo, d, 12)).getUTCDay() === wd) matches.push(d);
        }
        day = nth > 0 ? (matches[nth - 1] ?? null) : (matches[matches.length + nth] ?? null);
      } else {
        const daysInMonth = new Date(Date.UTC(y, mo + 1, 0, 12)).getUTCDate();
        if (wall.d <= daysInMonth) day = wall.d;
      }
      if (first.getTime() > to + 32 * DAY_MS) break;
      if (day === null) {
        if (rule.freq === 'YEARLY') continue;
        continue;
      }
      const c = new Date(Date.UTC(y, mo, day, 12));
      if (!consider({ y, mo: mo + 1, d: day, h: wall.h, mi: wall.mi, s: wall.s })) break;
      if (out.length >= 400) break;
      void c;
    }
  }
  return out;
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

function parseIcsRawEvents(text: string): { events: RawIcsEvent[]; total: number; skipped: number } {
  const lines = unfoldIcs(text);
  const events: RawIcsEvent[] = [];
  let total = 0;
  let skipped = 0;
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
          const start = parseIcsDate(startProp.value, startProp.params);
          if (start && !Number.isNaN(start.getTime())) {
            total += 1;
            let end: Date | null = null;
            if (cur.DTEND && !/VALUE=DATE/i.test(cur.DTEND.params)) end = parseIcsDate(cur.DTEND.value, cur.DTEND.params);
            if ((!end || Number.isNaN(end.getTime()) || end.getTime() <= start.getTime()) && cur.DURATION) {
              const ms = parseDuration(cur.DURATION.value);
              if (ms > 0) end = new Date(start.getTime() + ms);
            }
            if (!end || Number.isNaN(end.getTime()) || end.getTime() <= start.getTime()) {
              end = new Date(start.getTime() + 60 * 60000);
            }
            const summary = unescapeIcs(cur.SUMMARY?.value || '');
            const location = unescapeIcs(cur.LOCATION?.value || '');
            const zone = icsZone(startProp.value, startProp.params);
            const exdates: number[] = [];
            for (const raw of (cur.EXDATE?.value || '').split(',')) {
              const d = parseIcsDate(raw.trim(), cur.EXDATE?.params || '');
              if (d) exdates.push(d.getTime());
            }
            if (summary) {
              events.push({
                summary,
                location,
                start,
                end,
                icsStart: startProp.value,
                rrule: cur.RRULE?.value || '',
                exdates,
                zone,
              });
            }
          }
        } else if (startProp) {
          // All-day event (holiday, INSET day, school trip): not a timed lesson.
          total += 1;
          skipped += 1;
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
    if (!key) continue;
    const entry = { value: line.slice(colon + 1), params: parts.slice(1).join(';') };
    if (key === 'EXDATE' && cur[key]) cur[key].value += `,${entry.value}`;
    else if (key in cur) continue;
    else cur[key] = entry;
  }
  return { events, total, skipped };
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
  const { events: raw, total: rawTotal, skipped } = parseIcsRawEvents(text);
  let total = rawTotal;
  if (total === 0) {
    return { ok: false, error: 'No events were found in that calendar file.' };
  }
  const from = now - 120 * DAY_MS;
  const to = now + 600 * DAY_MS;
  const seen = new Set<string>();
  const events: SchoolEvent[] = [];
  let expandedTotal = total;
  for (const ev of raw) {
    const dur = ev.end.getTime() - ev.start.getTime();
    if (dur <= 0 || dur > 8 * 60 * 60000) continue;
    const occurrences = expandIcsEvent(ev, from, to);
    expandedTotal += Math.max(0, occurrences.length - 1);
    for (const occ of occurrences) {
      const occEnd = new Date(occ.getTime() + dur);
      const d = dateKeyFromLocal(occ);
      const s = hhmmFromLocal(occ);
      const sameDay = dateKeyFromLocal(occEnd) === d;
      const e = sameDay ? hhmmFromLocal(occEnd) : '23:59';
      if (minutesOf(e) <= minutesOf(s)) continue;
      const title = ev.summary.slice(0, 80);
      if (isJunkEventTitle(title)) continue;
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
  }
  if (events.length === 0) {
    const onlyAllDay = raw.length === 0 && skipped > 0;
    return {
      ok: false,
      error: onlyAllDay
        ? 'That calendar only has all-day events, with no lesson times. Export a timetable calendar that includes start and end times for lessons.'
        : 'That calendar has no timed lessons in the next two years. Check that you exported your school timetable calendar.',
    };
  }
  total = expandedTotal;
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

// ----------------------------- weekly plan -----------------------------

const WEEKLY_PLAN_DOC = 'weekly-plan';
export const WEEKLY_PLAN_KEY = 'keystone.weekly-plan.v1';

let weeklyCache: WeeklyPlan | null = null;
let weeklyCacheVersion = -1;

function normalizeWeeklyBlock(raw: Partial<WeeklyBlock> | null | undefined, fallbackId = ''): WeeklyBlock | null {
  if (!raw || typeof raw !== 'object') return null;
  const day = Number(raw.day);
  if (!Number.isInteger(day) || day < 0 || day > 6) return null;
  const start = typeof raw.start === 'string' ? raw.start.slice(0, 5) : '';
  const end = typeof raw.end === 'string' ? raw.end.slice(0, 5) : '';
  if (!/^\d{2}:\d{2}$/.test(start) || !/^\d{2}:\d{2}$/.test(end)) return null;
  if (minutesOf(end) <= minutesOf(start)) return null;
  const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim().slice(0, 60) : fallbackId;
  if (!id) return null;
  const title = typeof raw.title === 'string' ? raw.title.trim().slice(0, 40) : '';
  const rawCat = typeof raw.cat === 'string' ? raw.cat : '';
  const validCats: WeeklyCategory[] = ['school', 'club', 'study', 'homework', 'out', 'eating', 'other'];
  let cat: WeeklyCategory;
  if (validCats.includes(rawCat as WeeklyCategory)) cat = rawCat as WeeklyCategory;
  else if (raw.kind === 'study') cat = 'study';
  else {
    const lower = title.toLowerCase();
    cat = lower.includes('school') ? 'school' : lower.includes('club') ? 'club' : lower.includes('lunch') || lower.includes('dinner') || lower.includes('eat') ? 'eating' : lower.includes('homework') ? 'homework' : 'other';
  }
  // Study and homework are planned blocks. Homework still keeps revision blocks out of its time,
  // so only plain study uses the study kind; the rest count as busy time.
  const kind: WeeklyKind = cat === 'study' ? 'study' : 'busy';
  const subjectId = (cat === 'study' || cat === 'homework') && typeof raw.subjectId === 'string' && raw.subjectId.trim() ? raw.subjectId.trim().slice(0, 60) : null;
  const fallbackTitle = cat === 'study' ? 'Study' : cat === 'school' ? 'School' : cat === 'club' ? 'Club' : cat === 'homework' ? 'Homework' : cat === 'eating' ? 'Eating' : 'Away';
  return { id, day, start, end, kind, title: title || fallbackTitle, subjectId, cat };
}

function cleanClock(raw: unknown, fallback: string): string {
  const text = typeof raw === 'string' ? raw.slice(0, 5) : '';
  return /^\d{2}:\d{2}$/.test(text) && minutesOf(text) <= 23 * 60 + 55 ? text : fallback;
}

/** The starting weekly plan: at school 08:00–17:00, Monday to Friday. */
export function defaultWeeklyPlan(): WeeklyPlan {
  return {
    version: 1,
    blocks: [0, 1, 2, 3, 4].map((day) => ({
      id: `school-${day}`, day, start: '08:00', end: '17:00', kind: 'busy' as const, title: 'School', subjectId: null, cat: 'school' as const,
    })),
    wake: '07:00',
    home: '17:00',
  };
}

export function normalizeWeeklyPlan(input: Partial<WeeklyPlan> | null | undefined): WeeklyPlan | null {
  if (!input || typeof input !== 'object' || !Array.isArray(input.blocks)) return null;
  const seen = new Set<string>();
  const blocks: WeeklyBlock[] = [];
  for (let i = 0; i < input.blocks.length && blocks.length < 400; i += 1) {
    const block = normalizeWeeklyBlock(input.blocks[i] as Partial<WeeklyBlock>, `wb-${i}`);
    if (!block || seen.has(block.id)) continue;
    seen.add(block.id);
    blocks.push(block);
  }
  blocks.sort((a, b) => a.day - b.day || minutesOf(a.start) - minutesOf(b.start) || minutesOf(a.end) - minutesOf(b.end));
  return { version: 1, blocks, wake: cleanClock(input.wake, '07:00'), home: cleanClock(input.home, '17:00') };
}

/** Read the repeating weekly plan: saved blocks, or the default school week 08:00–17:00. */
export function loadWeeklyPlan(): WeeklyPlan {
  const v = docVersion();
  if (weeklyCache && weeklyCacheVersion === v) return weeklyCache;
  let plan: WeeklyPlan | null = null;
  try {
    const doc = getDoc<Partial<WeeklyPlan>>(WEEKLY_PLAN_DOC);
    if (doc) plan = normalizeWeeklyPlan(doc);
    else if (hasDocRecord(WEEKLY_PLAN_DOC)) plan = { version: 1, blocks: [] };
    else {
      const raw = localStorage.getItem(WEEKLY_PLAN_KEY);
      if (raw) {
        const legacy = normalizeWeeklyPlan(JSON.parse(raw) as Partial<WeeklyPlan>);
        if (legacy) {
          putDoc(WEEKLY_PLAN_DOC, 'weekly-plan', legacy, { notify: false });
          plan = legacy;
        }
      }
    }
    mirrorStore(WEEKLY_PLAN_KEY, plan);
  } catch {
    plan = null;
  }
  weeklyCache = plan ?? defaultWeeklyPlan();
  weeklyCacheVersion = docVersion();
  return weeklyCache;
}

/** Save the repeating weekly plan. It syncs like the calendar and the revision plan. */
export function saveWeeklyPlan(plan: WeeklyPlan): WeeklyPlan {
  const clean = normalizeWeeklyPlan(plan) ?? { version: 1, blocks: [], wake: '07:00', home: '17:00' };
  mirrorStore(WEEKLY_PLAN_KEY, clean);
  putDoc(WEEKLY_PLAN_DOC, 'weekly-plan', clean);
  weeklyCache = clean;
  weeklyCacheVersion = docVersion();
  return clean;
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

export function defaultLoadFor(subjectId: string): RevisionLoad {
  return DEFAULT_PAUSED_SUBJECTS.includes(subjectId) ? 0 : DEFAULT_REVISION_LOAD;
}

/** Revision load for one subject: explicit value, or the default (Graphics is paused by default). */
export function revisionLoad(config: Pick<RevisionConfig, 'loads'> | null | undefined, subjectId: string): RevisionLoad {
  const raw = config?.loads?.[subjectId];
  if (raw === 0 || raw === 1 || raw === 2 || raw === 3) return raw;
  return defaultLoadFor(subjectId);
}

/**
 * Work out how many revision blocks a day should get from the subject priorities.
 * Weights: Paused 0, Light 1, Normal 2, High 4. The average weight of the active
 * subjects sets the school-day count (1–8); free days get two more (2–8).
 * All Normal (the default) gives 2 blocks on school days and 4 on free days.
 */
export function autoBlocksForLoads(loads: Record<string, number> | undefined, pool: string[]): { school: number; holiday: number; active: number } {
  const weights: number[] = [];
  for (const id of pool) {
    const load = revisionLoad({ loads }, id);
    const weight = REVISION_LOAD_OPTIONS.find((o) => o.value === load)?.weight ?? 2;
    if (weight > 0) weights.push(weight);
  }
  if (weights.length === 0) return { school: DEFAULT_SCHOOL_BLOCKS, holiday: DEFAULT_HOLIDAY_BLOCKS, active: 0 };
  const average = weights.reduce((n, w) => n + w, 0) / weights.length;
  const school = Math.max(1, Math.min(MAX_BLOCKS_PER_DAY, Math.round(average)));
  const holiday = Math.max(2, Math.min(MAX_BLOCKS_PER_DAY, school + 2));
  return { school, holiday, active: weights.length };
}

/** Planned revision blocks per day for a saved config (calendar header and popup preview). */
export function weeklyBlockTargets(config: Pick<RevisionConfig, 'loads' | 'subjects'> | null | undefined): { school: number; holiday: number } {
  const auto = autoBlocksForLoads(config?.loads, config?.subjects || []);
  return { school: auto.school, holiday: auto.holiday };
}

/** Session length for one subject in minutes (10–90, default 20). */
export function revisionMinutes(config: Pick<RevisionConfig, 'minutes'> | null | undefined, subjectId: string): number {
  const raw = Number(config?.minutes?.[subjectId]);
  if (Number.isFinite(raw) && raw >= 10 && raw <= 90) return Math.round(raw / 5) * 5;
  return DEFAULT_SESSION_MINUTES;
}

function cleanLoads(input: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!input || typeof input !== 'object') return out;
  for (const [id, raw] of Object.entries(input as Record<string, unknown>)) {
    const n = Number(raw);
    if (id && (n === 0 || n === 1 || n === 2 || n === 3)) out[id] = n;
  }
  return out;
}

function cleanMinutes(input: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!input || typeof input !== 'object') return out;
  for (const [id, raw] of Object.entries(input as Record<string, unknown>)) {
    const n = Number(raw);
    if (id && Number.isFinite(n) && n >= 10 && n <= 90) out[id] = Math.round(n / 5) * 5;
  }
  return out;
}

export function normalizeRevisionConfig(input: Partial<RevisionConfig> | null | undefined, fallbackSubjects: string[]): RevisionConfig {
  const blocks = (v: unknown, fallback: number): number => {
    const n = Number(v);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(0, Math.min(MAX_BLOCKS_PER_DAY, Math.round(n)));
  };
  const loads = cleanLoads(input?.loads);
  const minutes = cleanMinutes(input?.minutes);
  // Paused-by-default coursework subjects stay out of the mix unless the student adds them.
  const cleanFallback = fallbackSubjects.filter((id) => DEFAULT_PAUSED_SUBJECTS.includes(id) ? false : true);
  const rawSubjects = Array.isArray(input?.subjects)
    ? input!.subjects.filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
    : cleanFallback;
  const subjects = Array.from(new Set(rawSubjects.map((s) => s.trim())));
  const seed = Number(input?.seed);
  return {
    subjects,
    schoolBlocks: blocks(input?.schoolBlocks, DEFAULT_SCHOOL_BLOCKS),
    holidayBlocks: blocks(input?.holidayBlocks, DEFAULT_HOLIDAY_BLOCKS),
    seed: Number.isFinite(seed) ? Math.trunc(seed) : 1,
    loads,
    minutes,
  };
}

/** Subjects with a revision load above zero: these are quizzed and timetabled. */
export function activeRevisionSubjects(config: Pick<RevisionConfig, 'loads'> | null | undefined, subjectIds: string[]): string[] {
  return subjectIds.filter((id) => revisionLoad(config, id) > 0);
}

export function calendarActive(calendar: SchoolCalendar | null): boolean {
  return Boolean(calendar && calendar.enabled && calendar.events.length > 0);
}

export function eventsOnDate(calendar: SchoolCalendar | null, date: string): SchoolEvent[] {
  if (!calendar) return [];
  return calendar.events.filter((e) => e.d === date && !isJunkEventTitle(e.t)).sort((a, b) => a.s.localeCompare(b.s) || a.t.localeCompare(b.t));
}

function overlapsEvents(startMin: number, endMin: number, events: SchoolEvent[]): boolean {
  return events.some((e) => startMin < minutesOf(e.e) && endMin > minutesOf(e.s));
}

/** Start times for blocks of the given minute lengths, skipping school events. */
function scheduleTimes(startFrom: number, durations: number[], events: SchoolEvent[], startSlots: number[] = []): { start: number; minutes: number }[] {
  const out: { start: number; minutes: number }[] = [];
  let cur = startFrom;
  let slotIndex = 0;
  for (const minutes of durations) {
    if (startSlots.length > 0 && slotIndex < startSlots.length) {
      const slot = startSlots[slotIndex];
      slotIndex += 1;
      if (slot + minutes <= 22 * 60 && !overlapsEvents(slot, slot + minutes, events)) {
        out.push({ start: slot, minutes });
        cur = Math.max(cur, slot + minutes + 20);
        continue;
      }
    }
    let guard = 0;
    while (guard < 100) {
      guard += 1;
      let bumped = false;
      for (const ev of events) {
        const evStart = minutesOf(ev.s);
        const evEnd = minutesOf(ev.e);
        if (cur < evEnd && cur + minutes > evStart) {
          cur = Math.ceil(evEnd / 5) * 5;
          bumped = true;
        }
      }
      if (bumped) continue;
      if (cur + minutes > 22 * 60) return out;
      out.push({ start: cur, minutes });
      cur += minutes + 10;
      break;
    }
  }
  return out;
}

const FREE_DAY_SLOTS = [10 * 60, 11 * 60, 12 * 60, 14 * 60, 15 * 60, 16 * 60, 17 * 60, 18 * 60, 19 * 60];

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

/** Build a weighted random subject order: high-load subjects appear more often, paused ones never. */
function subjectSequence(pool: string[], total: number, seed: number, loads?: Record<string, number>): string[] {
  const clean = pool.filter((id) => Boolean(id) && revisionLoad({ loads }, id) > 0);
  if (clean.length === 0 || total <= 0) return [];
  const rng = mulberry32(seed);
  const weighted: string[] = [];
  for (const id of clean) {
    const load = revisionLoad({ loads }, id);
    const weight = REVISION_LOAD_OPTIONS.find((o) => o.value === load)?.weight || 2;
    for (let i = 0; i < weight; i += 1) weighted.push(id);
  }
  const seq: string[] = [];
  while (seq.length < total) {
    const bag = shuffle(weighted, rng);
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
 * Blocks never overlap school events. The number of blocks per day comes from
 * the subject priorities (see `autoBlocksForLoads`): school weeks use the school
 * count, holiday weeks use the free-day count. Without an imported calendar,
 * weekdays use the school count (after 16:30) and weekends use the free-day count.
 */
export function buildWeekPlan(
  mondayMs: number,
  config: RevisionConfig,
  calendar: SchoolCalendar | null,
  overrides: Record<string, RevisionOverride>,
  now = new Date(),
  userEvents: UserEvent[] = [],
  weekly: WeeklyPlan | null = null,
): WeekPlan {
  const mondayKey = keyFromUtcMs(mondayMs);
  const active = calendarActive(calendar);
  const dateKeys = Array.from({ length: 7 }, (_, i) => addDaysKey(mondayKey, i));
  const dayEvents = dateKeys.map((k) => (active ? eventsOnDate(calendar, k) : []));
  const hasLessons = dayEvents.map((evs) => evs.some((e) => minutesOf(e.s) < SCHOOL_DAY_CUTOFF));
  const kind: WeekKind = active ? (hasLessons.slice(0, 5).some(Boolean) ? 'school' : 'holiday') : 'school';
  // Paused subjects (load 0) are left out of the timetable. If every subject is paused, use the list as typed.
  const activePool = config.subjects.filter((id) => revisionLoad(config, id) > 0);
  const subjects = activePool.length > 0 ? activePool : config.subjects;
  // Subject priorities decide how much revision fills each day.
  const targets = weeklyBlockTargets(config);
  const weeklyBlocks = weekly ? weekly.blocks : [];
  // The weekly plan repeats in school weeks. A holiday week is free, so away time and
  // study blocks from the weekly plan only apply when the week is a school week.
  const weeklyAway = dateKeys.map((_, i) => (kind === 'school'
    ? weeklyBlocks.filter((b) => b.day === i && b.kind === 'busy').sort((a, b) => minutesOf(a.start) - minutesOf(b.start))
    : []));
  const weeklyStudy = dateKeys.map((_, i) => weeklyBlocks
    .filter((b) => b.day === i && b.kind === 'study')
    .sort((a, b) => minutesOf(a.start) - minutesOf(b.start)));
  // Planned weekly study blocks count toward each day's blocks; Keystone fills the rest.
  const targetsPerDay = dateKeys.map((_, i) => {
    if (subjects.length === 0) return 0;
    const target = active ? (kind === 'school' ? targets.school : targets.holiday) : i <= 4 ? targets.school : targets.holiday;
    return Math.max(target, weeklyStudy[i].length);
  });
  const autoCounts = targetsPerDay.map((target, i) => Math.max(0, target - weeklyStudy[i].length));
  const total = targetsPerDay.reduce((n, c) => n + c, 0);
  const sequence = subjectSequence(subjects, total, weekSeed(mondayMs, config.seed), config.loads);
  let seqIndex = 0;
  const days: WeekDayPlan[] = dateKeys.map((date, i) => {
    const events = dayEvents[i];
    const away = weeklyAway[i];
    const dayUserEvents = userEvents
      .filter((e) => e.date === date)
      .sort((a, b) => a.start.localeCompare(b.start) || a.end.localeCompare(b.end));
    // Revision blocks stay clear of school events, weekly away time and the student's own events.
    const busyEvents: SchoolEvent[] = [
      ...events,
      ...away.map((b) => ({ d: date, s: b.start, e: b.end, t: b.title, r: '', k: null })),
      ...dayUserEvents.map((e) => ({ d: e.date, s: e.start, e: e.end, t: e.title, r: '', k: e.subjectId || null })),
    ];
    const hasSchoolLessons = hasLessons[i];
    const blocks: RevisionBlock[] = [];
    const pushBlock = (subjectId: string, generatedSubjectId: string, startMin: number, endMin: number) => {
      const start = hhmmFromMinutes(startMin);
      const id = `${date}T${start}`;
      const ov = overrides[id];
      if (ov?.hidden) return;
      blocks.push({
        id,
        date,
        start,
        end: hhmmFromMinutes(endMin),
        startMin,
        endMin,
        subjectId: ov?.subjectId || subjectId,
        generatedSubjectId,
        taskId: ov?.taskId || null,
        subtopicId: ov?.subtopicId || null,
        subtopicLabel: ov?.subtopicLabel || null,
        label: ov?.label || '',
        done: Boolean(ov?.done),
      });
    };
    // Weekly study blocks sit at the times the student chose. A block that clashes with a
    // lesson, weekly away time or another event is skipped so the calendar stays clean.
    for (const wb of weeklyStudy[i]) {
      const startMin = minutesOf(wb.start);
      const endMin = minutesOf(wb.end);
      if (startMin >= endMin || startMin < 0) continue;
      if (overlapsEvents(startMin, endMin, busyEvents)) continue;
      if (blocks.some((b) => startMin < b.endMin && endMin > b.startMin)) continue;
      const fixed = wb.subjectId && (subjects.includes(wb.subjectId) || config.subjects.includes(wb.subjectId)) ? wb.subjectId : '';
      const pick = fixed || sequence[seqIndex] || subjects[0] || '';
      if (!pick) continue;
      if (!fixed) seqIndex += 1;
      pushBlock(pick, pick, startMin, endMin);
    }
    // Auto blocks fill the rest of the day's target around lessons, away time and events.
    const planned: string[] = [];
    for (let k = 0; k < autoCounts[i] && subjects.length > 0; k += 1) {
      const pick = sequence[seqIndex] || subjects[0] || '';
      seqIndex += 1;
      if (pick) planned.push(pick);
    }
    const durations = planned.map((id) => revisionMinutes(config, id));
    let slots: { start: number; minutes: number }[] = [];
    if (events.length > 0 || away.length > 0) {
      const lastEnd = busyEvents.reduce((max, e) => Math.max(max, minutesOf(e.e)), 0);
      const startFrom = Math.ceil(Math.max(16 * 60 + 30, lastEnd + 30) / 5) * 5;
      slots = scheduleTimes(startFrom, durations, busyEvents);
    } else if (i <= 4 && !active) {
      slots = scheduleTimes(16 * 60 + 30, durations, busyEvents);
    } else {
      slots = scheduleTimes(10 * 60, durations, busyEvents, FREE_DAY_SLOTS);
    }
    slots.forEach((slot, k) => {
      const generatedSubjectId = planned[k] || subjects[0] || '';
      if (generatedSubjectId) pushBlock(generatedSubjectId, generatedSubjectId, slot.start, slot.start + slot.minutes);
    });
    blocks.sort((a, b) => a.startMin - b.startMin);
    return {
      date,
      weekday: i,
      events,
      away,
      blocks,
      userEvents: dayUserEvents,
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

// ----------------------------- .ics export (Google Calendar-ready) -----------------------------

function icsEscape(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

/** Fold a content line at 75 octets without splitting a UTF-8 character (RFC 5545 §3.1). */
function icsFold(line: string): string {
  const encoder = new TextEncoder();
  if (encoder.encode(line).length <= 75) return line;
  const parts: string[] = [];
  let current = '';
  let bytes = 0;
  let limit = 75;
  for (const ch of line) {
    const size = encoder.encode(ch).length;
    if (bytes + size > limit) {
      parts.push(current);
      current = ' ';
      bytes = 1;
    }
    current += ch;
    bytes += size;
  }
  if (current) parts.push(current);
  return parts.join('\r\n');
}

function icsUtcStamp(ms: number): string {
  const d = new Date(ms);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}T${p(d.getUTCHours())}${p(d.getUTCMinutes())}${p(d.getUTCSeconds())}Z`;
}

/** Convert a lesson's device-local date and time into a UTC stamp for iCalendar. */
function icsEventStamp(dateKey: string, hhmm: string): string {
  const [y, mo, d] = dateKey.split('-').map(Number);
  const [h, mi] = hhmm.split(':').map(Number);
  // `new Date(y, mo - 1, d, h, mi)` uses the device's offset for that date, so DST is handled.
  return icsUtcStamp(new Date(y || 1970, (mo || 1) - 1, d || 1, h || 0, mi || 0, 0, 0).getTime());
}

function deviceTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

/** Stable UID for an event, so re-exporting the same timetable produces the same identities. */
function icsUid(parts: string[]): string {
  const text = parts.join('|');
  let a = 0x811c9dc5;
  let b = 0x9e3779b9;
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    a = Math.imul(a ^ code, 0x01000193) >>> 0;
    b = (Math.imul(b ^ code, 0x85ebca6b) + i) >>> 0;
  }
  return `ks-${a.toString(16).padStart(8, '0')}${b.toString(16).padStart(8, '0')}@keystone.study`;
}

export interface TimetableExport {
  text: string;
  count: number;
  fileName: string;
}

/**
 * Export only the school timetable as a clean iCalendar file that Google Calendar,
 * Outlook and Apple Calendar accept. Times are written as UTC instants computed from the
 * device's own time zone and the date (so summer time is right and no VTIMEZONE is
 * needed), every line is CRLF-terminated and folded at 75 octets, and every event has a
 * stable UID, DTSTAMP, DTSTART and DTEND. All-day entries, blank titles and duplicates
 * never reach the file.
 */
export function exportTimetableIcs(calendar: SchoolCalendar, now = Date.now()): TimetableExport {
  const events = [...calendar.events]
    .filter((ev) => /^\d{4}-\d{2}-\d{2}$/.test(ev.d) && /^\d{2}:\d{2}$/.test(ev.s) && /^\d{2}:\d{2}$/.test(ev.e) && minutesOf(ev.e) > minutesOf(ev.s) && ev.t.trim().length > 0 && !isJunkEventTitle(ev.t))
    .sort((a, b) => a.d.localeCompare(b.d) || a.s.localeCompare(b.s) || a.t.localeCompare(b.t));
  const stamp = icsUtcStamp(now);
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'PRODID:-//Keystone//School Timetable//EN',
    'VERSION:2.0',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:School timetable',
    `X-WR-TIMEZONE:${deviceTimeZone()}`,
  ];
  const seen = new Set<string>();
  let count = 0;
  for (const ev of events) {
    const uid = icsUid([ev.d, ev.s, ev.e, ev.t, ev.r]);
    // Keep one event per lesson; a repeated row in the import would confuse calendar apps.
    const fingerprint = `${ev.d}|${ev.s}|${ev.e}|${ev.t.toLowerCase()}`;
    if (seen.has(fingerprint)) continue;
    seen.add(fingerprint);
    lines.push(
      'BEGIN:VEVENT',
      `UID:${uid}`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${icsEventStamp(ev.d, ev.s)}`,
      `DTEND:${icsEventStamp(ev.d, ev.e)}`,
      `SUMMARY:${icsEscape(ev.t.trim())}`,
    );
    if (ev.r.trim()) lines.push(`LOCATION:${icsEscape(ev.r.trim())}`);
    lines.push('DESCRIPTION:School lesson from your Keystone timetable', 'END:VEVENT');
    count += 1;
  }
  lines.push('END:VCALENDAR');
  const text = `${lines.map(icsFold).join('\r\n')}\r\n`;
  return { text, count, fileName: 'school-timetable.ics' };
}
