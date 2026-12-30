// RAG (Red / Amber / Green) sheets for every subject.
// The detailed sheets in data/rag.ts, data/rag-more.ts and data/option-*.ts
// cover the core subjects, the examined timetable subjects and every option
// subject. Any other subject in the catalogue still gets a starter sheet built
// from the Keystone curriculum topics plus exam-skill rows.

import { RAG_SUBJECTS } from './data/rag';
import type { RagSubjectSeed } from './data/schema';
import type { Subject } from './types';

/** Timetable subjects from the student's Google Calendar, in display order. */
export const TIMETABLE_SUBJECT_IDS = [
  'biology',
  'chemistry',
  'physics',
  'mathematics',
  'english-language',
  'english-literature',
  'history',
  'spanish',
  'cambridge-national-it',
  'art-graphic-communication',
  'religious-studies',
] as const;

const STARTER_LABELS: Record<string, string> = {
  'mathematics': 'Maths',
  'english-language': 'English Language',
  'english-literature': 'English Literature',
  'cambridge-national-it': 'IT (Cambridge National)',
  'art-graphic-communication': 'Graphics GCSE',
  'religious-studies': 'RE',
  'spanish': 'Spanish',
};

const EXAM_SKILLS: { id: string; title: string; tag: string }[] = [
  { id: 'exam-command-words', title: 'Command words: describe, explain, evaluate, justify', tag: 'Exam skill' },
  { id: 'exam-timed-practice', title: 'Timed past-paper questions under exam conditions', tag: 'Exam skill' },
  { id: 'exam-mark-scheme', title: 'Self-marking with the mark scheme and fixing lost marks', tag: 'Exam skill' },
  { id: 'exam-model-answers', title: 'Model answers and paragraph structures', tag: 'Exam skill' },
];

/**
 * Subjects that do not get a RAG sheet. Art & Design subjects are coursework-based:
 * rating topics red/amber/green does not match how they are studied, so no sheet is shown.
 * Keep this list in sync with COURSEWORK_SUBJECT_IDS in coursework.ts.
 */
export const NO_RAG_SUBJECT_IDS = new Set<string>([
  'art-graphic-communication',
  'art-fine-art',
  'art-photography',
  'art-textiles',
  'art-3d-design',
]);

/** True when a subject should not have a RAG sheet at all. */
export function subjectHasNoRag(subjectId: string): boolean {
  return NO_RAG_SUBJECT_IDS.has(subjectId);
}

/** Build the full RAG subject list for the catalogue: detailed sheets first, then starter sheets. */
export function allRagSubjects(catalog: Subject[]): RagSubjectSeed[] {
  const out: RagSubjectSeed[] = RAG_SUBJECTS.filter((s) => !subjectHasNoRag(s.subjectId));
  for (const id of TIMETABLE_SUBJECT_IDS) {
    if (subjectHasNoRag(id)) continue;
    if (out.some((s) => s.subjectId === id)) continue;
    const info = catalog.find((s) => s.id === id);
    if (!info) continue;
    const label = STARTER_LABELS[id] || info.name;
    const topicList = info.topics && info.topics.length ? info.topics : [info.name];
    const topics = [
      {
        id: `${id}-core`,
        title: 'Core topics',
        subtopics: topicList.map((t, i) => ({
          id: `${id}-core-${String(i + 1).padStart(2, '0')}`,
          title: t,
          tag: 'Starter',
        })),
      },
      {
        id: `${id}-skills`,
        title: 'Exam skills',
        subtopics: EXAM_SKILLS.map((s) => ({ id: `${id}-${s.id}`, title: s.title, tag: s.tag })),
      },
    ];
    out.push({
      subjectId: id,
      label,
      shortLabel: label,
      examBoard: 'Starter sheet',
      spec: info.spec || 'Starter sheet from the Keystone curriculum. Replace it with your school sheet when you have it.',
      papers: [{ id: `${id}-core`, title: 'Starter sheet', topics }],
    });
  }
  return out.filter((s) => !subjectHasNoRag(s.subjectId));
}

/** True when a sheet is the curriculum starter rather than a school spreadsheet. */
export function isStarterSheet(subject: RagSubjectSeed): boolean {
  return subject.examBoard === 'Starter sheet';
}
