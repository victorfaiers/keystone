// A two-week school timetable: Week A and Week B. Replace these entries with your
// own school's timetable (or edit them in data/timetable.ts). Times are local UK
// school clock times. The anchor date below sets which week is Week A.

export type WeekLetter = 'A' | 'B';

export interface TimetablePeriod {
  key: string;
  label: string;
  start: string;
  end: string;
}

export const PERIODS: TimetablePeriod[] = [
  { key: 'p1', label: 'P1', start: '09:05', end: '09:59' },
  { key: 'p2', label: 'P2', start: '10:00', end: '10:54' },
  { key: 'p3', label: 'P3', start: '11:15', end: '12:09' },
  { key: 'p4', label: 'P4', start: '13:05', end: '13:59' },
  { key: 'p5', label: 'P5', start: '14:00', end: '14:54' },
  { key: 'reg', label: 'Reg', start: '14:55', end: '15:04' },
  { key: 'p6', label: 'P6', start: '15:05', end: '15:59' },
];

export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
export const DAYS_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];

export interface TimetableEntry {
  /** 0 = Monday … 4 = Friday. */
  day: number;
  period: string;
  /** Keystone curriculum subject id when one matches, otherwise null. */
  subjectId: string | null;
  label: string;
  short: string;
  /** Fallback colour for lessons that are not a curriculum subject. */
  color?: string;
  /** True for lessons that are not examined (registration, PSHE). */
  nonExam?: boolean;
}

// Week beginning Monday 16 November 2026 (and 30 November 2026, 14 December 2026…).
export const WEEK_A: TimetableEntry[] = [
  { day: 0, period: 'p1', subjectId: 'chemistry', label: 'Chemistry', short: 'Chem' },
  { day: 0, period: 'p2', subjectId: 'mathematics', label: 'Maths', short: 'Maths' },
  { day: 0, period: 'p3', subjectId: 'cambridge-national-it', label: 'IT', short: 'IT' },
  { day: 0, period: 'p4', subjectId: 'history', label: 'History', short: 'Hist' },
  { day: 0, period: 'p5', subjectId: 'spanish', label: 'Spanish', short: 'Span' },
  { day: 0, period: 'reg', subjectId: null, label: 'PM Reg tutor', short: 'Reg', nonExam: true, color: '#94a3b8' },
  { day: 0, period: 'p6', subjectId: 'mathematics', label: 'Maths', short: 'Maths' },

  { day: 1, period: 'p1', subjectId: 'english-language', label: 'English Lit and Lang', short: 'Eng' },
  { day: 1, period: 'p2', subjectId: 'mathematics', label: 'Maths', short: 'Maths' },
  { day: 1, period: 'p3', subjectId: 'spanish', label: 'Spanish', short: 'Span' },
  { day: 1, period: 'p4', subjectId: 'art-graphic-communication', label: 'Graphics GCSE', short: 'Graph' },
  { day: 1, period: 'p5', subjectId: 'physical-education', label: 'PE Core', short: 'PE', nonExam: true },
  { day: 1, period: 'reg', subjectId: null, label: 'PM Reg tutor', short: 'Reg', nonExam: true, color: '#94a3b8' },
  { day: 1, period: 'p6', subjectId: 'english-language', label: 'English Lit and Lang', short: 'Eng' },

  { day: 2, period: 'p1', subjectId: 'mathematics', label: 'Maths', short: 'Maths' },
  { day: 2, period: 'p2', subjectId: 'art-graphic-communication', label: 'Graphics GCSE', short: 'Graph' },
  { day: 2, period: 'p3', subjectId: 'english-language', label: 'English Lit and Lang', short: 'Eng' },
  { day: 2, period: 'p4', subjectId: 'religious-studies', label: 'RE (PRE)', short: 'RE' },
  { day: 2, period: 'p5', subjectId: null, label: 'PSHE Social Science', short: 'PSHE', nonExam: true, color: '#94a3b8' },
  { day: 2, period: 'reg', subjectId: null, label: 'PM Reg tutor', short: 'Reg', nonExam: true, color: '#94a3b8' },
  { day: 2, period: 'p6', subjectId: 'biology', label: 'Biology', short: 'Bio' },

  { day: 3, period: 'p1', subjectId: 'cambridge-national-it', label: 'IT', short: 'IT' },
  { day: 3, period: 'p2', subjectId: 'art-graphic-communication', label: 'Graphics GCSE', short: 'Graph' },
  { day: 3, period: 'p3', subjectId: 'physics', label: 'Physics', short: 'Phys' },
  { day: 3, period: 'p4', subjectId: 'english-language', label: 'English Lit and Lang', short: 'Eng' },
  { day: 3, period: 'p5', subjectId: 'biology', label: 'Biology', short: 'Bio' },
  { day: 3, period: 'reg', subjectId: null, label: 'PM Reg tutor', short: 'Reg', nonExam: true, color: '#94a3b8' },
  { day: 3, period: 'p6', subjectId: 'cambridge-national-it', label: 'IT', short: 'IT' },

  { day: 4, period: 'p1', subjectId: 'mathematics', label: 'Maths', short: 'Maths' },
  { day: 4, period: 'p2', subjectId: 'english-language', label: 'English Lit and Lang', short: 'Eng' },
  { day: 4, period: 'p3', subjectId: 'chemistry', label: 'Chemistry', short: 'Chem' },
  { day: 4, period: 'p4', subjectId: 'cambridge-national-it', label: 'IT', short: 'IT' },
  { day: 4, period: 'p5', subjectId: 'physics', label: 'Physics', short: 'Phys' },
  { day: 4, period: 'reg', subjectId: null, label: 'PM Reg tutor', short: 'Reg', nonExam: true, color: '#94a3b8' },
  { day: 4, period: 'p6', subjectId: 'history', label: 'History', short: 'Hist' },
];

// Week beginning Monday 23 November 2026 (and 7 December 2026, 21 December 2026…).
export const WEEK_B: TimetableEntry[] = [
  { day: 0, period: 'p1', subjectId: 'biology', label: 'Biology', short: 'Bio' },
  { day: 0, period: 'p2', subjectId: 'mathematics', label: 'Maths', short: 'Maths' },
  { day: 0, period: 'p3', subjectId: 'spanish', label: 'Spanish', short: 'Span' },
  { day: 0, period: 'p4', subjectId: 'cambridge-national-it', label: 'IT', short: 'IT' },
  { day: 0, period: 'p5', subjectId: 'history', label: 'History', short: 'Hist' },
  { day: 0, period: 'reg', subjectId: null, label: 'PM Reg tutor', short: 'Reg', nonExam: true, color: '#94a3b8' },
  { day: 0, period: 'p6', subjectId: 'english-language', label: 'English Lit and Lang', short: 'Eng' },

  { day: 1, period: 'p1', subjectId: 'english-language', label: 'English Lit and Lang', short: 'Eng' },
  { day: 1, period: 'p2', subjectId: 'spanish', label: 'Spanish', short: 'Span' },
  { day: 1, period: 'p3', subjectId: 'history', label: 'History', short: 'Hist' },
  { day: 1, period: 'p4', subjectId: 'art-graphic-communication', label: 'Graphics GCSE', short: 'Graph' },
  { day: 1, period: 'p5', subjectId: 'cambridge-national-it', label: 'IT', short: 'IT' },
  { day: 1, period: 'reg', subjectId: null, label: 'PM Reg tutor', short: 'Reg', nonExam: true, color: '#94a3b8' },
  { day: 1, period: 'p6', subjectId: 'mathematics', label: 'Maths', short: 'Maths' },

  { day: 2, period: 'p1', subjectId: 'art-graphic-communication', label: 'Graphics GCSE', short: 'Graph' },
  { day: 2, period: 'p2', subjectId: 'spanish', label: 'Spanish', short: 'Span' },
  { day: 2, period: 'p3', subjectId: 'mathematics', label: 'Maths', short: 'Maths' },
  { day: 2, period: 'p4', subjectId: 'english-language', label: 'English Lit and Lang', short: 'Eng' },
  { day: 2, period: 'p5', subjectId: 'english-language', label: 'English enrichment', short: 'Eng+' },
  { day: 2, period: 'reg', subjectId: null, label: 'PM Reg tutor', short: 'Reg', nonExam: true, color: '#94a3b8' },
  { day: 2, period: 'p6', subjectId: 'biology', label: 'Biology', short: 'Bio' },

  { day: 3, period: 'p1', subjectId: 'biology', label: 'Biology', short: 'Bio' },
  { day: 3, period: 'p2', subjectId: 'history', label: 'History', short: 'Hist' },
  { day: 3, period: 'p3', subjectId: 'mathematics', label: 'Maths', short: 'Maths' },
  { day: 3, period: 'p4', subjectId: 'english-language', label: 'English Lit and Lang', short: 'Eng' },
  { day: 3, period: 'p5', subjectId: 'chemistry', label: 'Chemistry', short: 'Chem' },
  { day: 3, period: 'reg', subjectId: null, label: 'PM Reg tutor', short: 'Reg', nonExam: true, color: '#94a3b8' },
  { day: 3, period: 'p6', subjectId: 'spanish', label: 'Spanish', short: 'Span' },

  { day: 4, period: 'p1', subjectId: 'history', label: 'History', short: 'Hist' },
  { day: 4, period: 'p2', subjectId: 'english-language', label: 'English Lit and Lang', short: 'Eng' },
  { day: 4, period: 'p3', subjectId: 'physics', label: 'Physics', short: 'Phys' },
  { day: 4, period: 'p4', subjectId: 'mathematics', label: 'Maths', short: 'Maths' },
  { day: 4, period: 'p5', subjectId: 'physical-education', label: 'PE Core', short: 'PE', nonExam: true },
  { day: 4, period: 'reg', subjectId: null, label: 'PM Reg tutor', short: 'Reg', nonExam: true, color: '#94a3b8' },
  { day: 4, period: 'p6', subjectId: 'art-graphic-communication', label: 'Graphics GCSE', short: 'Graph' },
];

/** Monday 16 November 2026 is a Week A week; the timetable alternates every week. */
export const ROTATION_ANCHOR = '2026-11-16';
export const TIMETABLE_SOURCE = 'Google Calendar · School calendar';

function parseDateKey(key: string): number {
  const [y, m, d] = key.split('-').map(Number);
  return Date.UTC(y || 1970, (m || 1) - 1, d || 1);
}

/** Monday of the week containing `date`, as a UTC timestamp at midnight. */
export function mondayOf(date: Date): number {
  const local = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  const day = new Date(local).getUTCDay(); // 0 = Sunday … 6 = Saturday
  const offset = day === 0 ? -6 : 1 - day;
  return local + offset * 86400000;
}

export function weekLetterForMonday(mondayUtcMs: number): WeekLetter {
  const weeks = Math.round((mondayUtcMs - parseDateKey(ROTATION_ANCHOR)) / (7 * 86400000));
  return ((weeks % 2) + 2) % 2 === 0 ? 'A' : 'B';
}

export function weekLetterFor(date: Date): WeekLetter {
  return weekLetterForMonday(mondayOf(date));
}

export function entriesFor(letter: WeekLetter): TimetableEntry[] {
  return letter === 'A' ? WEEK_A : WEEK_B;
}

export function entryFor(letter: WeekLetter, day: number, period: string): TimetableEntry | undefined {
  return entriesFor(letter).find((e) => e.day === day && e.period === period);
}

export function minutesOf(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function sortByDate(a: string, b: string): number {
  return parseDateKey(a) - parseDateKey(b);
}

export function dateKeyFromLocal(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
