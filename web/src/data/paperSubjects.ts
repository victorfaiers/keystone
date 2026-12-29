// Subject and paper list for past-paper practice. Kept in a data file so the
// practice view and the click handlers use the same paper ids. Option subjects
// are expanded from their option content files.

import { OPTION_CONTENT } from './optionSubjects';

export interface PaperSubjectMeta {
  id: string;
  label: string;
  icon: string;
  color: string;
  papers: { id: string; label: string }[];
}

const PAPER_SUBJECTS_BASE: PaperSubjectMeta[] = [
  { id: 'chemistry', label: 'Chemistry', icon: 'flask-conical', color: '#0f8a7e', papers: [{ id: 'chemistry-p1', label: 'Paper 1' }, { id: 'chemistry-p2', label: 'Paper 2' }] },
  { id: 'biology', label: 'Biology', icon: 'dna', color: '#2f8f4e', papers: [{ id: 'biology-p1', label: 'Paper 1' }, { id: 'biology-p2', label: 'Paper 2' }] },
  { id: 'physics', label: 'Physics', icon: 'atom', color: '#2743e3', papers: [{ id: 'physics-p1', label: 'Paper 1' }, { id: 'physics-p2', label: 'Paper 2' }] },
  { id: 'mathematics', label: 'Maths', icon: 'calculator', color: '#3d7ea6', papers: [{ id: 'mathematics-p1', label: 'Exam-style questions' }] },
  { id: 'english-language', label: 'English Language', icon: 'book-open', color: '#e07a5f', papers: [{ id: 'english-language-p1', label: 'Paper 1' }, { id: 'english-language-p2', label: 'Paper 2' }] },
  { id: 'english-literature', label: 'English Literature', icon: 'feather', color: '#b2532e', papers: [{ id: 'english-literature-p1', label: 'Paper 1' }, { id: 'english-literature-p2', label: 'Paper 2' }] },
  { id: 'history', label: 'History', icon: 'landmark', color: '#a2542b', papers: [{ id: 'history-p1', label: 'Paper 1' }, { id: 'history-p2', label: 'Paper 2' }, { id: 'history-p3', label: 'Paper 3' }] },
  { id: 'spanish', label: 'Spanish', icon: 'languages', color: '#d98e32', papers: [{ id: 'spanish-p1', label: 'Themes and grammar' }] },
  { id: 'cambridge-national-it', label: 'IT', icon: 'laptop', color: '#2f6f8f', papers: [{ id: 'cambridge-national-it-p1', label: 'R050 Exam' }, { id: 'cambridge-national-it-p2', label: 'R060 Spreadsheets' }, { id: 'cambridge-national-it-p3', label: 'R070 AR' }] },
  { id: 'art-graphic-communication', label: 'Graphics GCSE', icon: 'pen-tool', color: '#c2477a', papers: [{ id: 'art-graphic-communication-p1', label: 'Component 1: Portfolio' }, { id: 'art-graphic-communication-p2', label: 'Component 2: ESA' }] },
  { id: 'religious-studies', label: 'Religious Studies', icon: 'sparkles', color: '#9c6ade', papers: [{ id: 'religious-studies-p1', label: 'Component 1: Religions' }, { id: 'religious-studies-p2', label: 'Component 2: Themes' }] },
];

/** Every practice subject: the core and timetable subjects, then every option subject. */
export const PAPER_SUBJECTS: PaperSubjectMeta[] = [...PAPER_SUBJECTS_BASE, ...OPTION_CONTENT.paperSubjects];

/** First paper id for a subject, or the given fallback. */
export function firstPaperId(subjectId: string, fallback = 'chemistry-p1'): string {
  return PAPER_SUBJECTS.find((s) => s.id === subjectId)?.papers[0]?.id || fallback;
}
