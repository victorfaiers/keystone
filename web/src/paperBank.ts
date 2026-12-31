// Unified question lookup across built-in exam-style questions and imported papers.
import type { PaperQuestion } from './data/schema';
import { PAPER_QUESTIONS } from './data/papers';
import { loadCustomPapers, customPaperKey, isCustomPaperKey, customPaperId } from './examStore';

export function customQuestions(): PaperQuestion[] {
  return loadCustomPapers().flatMap((paper) => paper.questions);
}

export function allQuestions(): PaperQuestion[] {
  return [...PAPER_QUESTIONS, ...customQuestions()];
}

export function findQuestion(id: string, extra: PaperQuestion[] = []): PaperQuestion | undefined {
  return extra.find((q) => q.id === id) || PAPER_QUESTIONS.find((q) => q.id === id) || customQuestions().find((q) => q.id === id);
}

export function questionsForPaper(subjectId: string, paperId: string, extra: PaperQuestion[] = []): PaperQuestion[] {
  const pool = [...PAPER_QUESTIONS, ...customQuestions(), ...extra];
  if (isCustomPaperKey(paperId)) {
    const cid = customPaperId(paperId);
    return pool.filter((q) => q.paper === paperId || q.id.startsWith(`${customPaperKey(cid)}-`));
  }
  return pool.filter((q) => q.subjectId === subjectId && q.paper === paperId);
}

/** True when a science exam question is labelled as Separate/Triple Science only. */
export function isTripleOnlyQuestion(q: PaperQuestion): boolean {
  return /\(separate\/triple science only\)|\(triple science\)/i.test(`${q.subtopic || ''} ${q.question || ''}`);
}

/** Combined Science students do not see Triple-only science questions. */
export function questionAllowedForProfile(q: PaperQuestion, profile: { science_route?: string } | null | undefined): boolean {
  if (!profile || profile.science_route === 'triple') return true;
  if (!['biology', 'chemistry', 'physics', 'combined-science'].includes(q.subjectId)) return true;
  return !isTripleOnlyQuestion(q);
}

export function customPapersForSubject(subjectId: string) {
  return loadCustomPapers().filter((p) => p.subjectId === subjectId);
}
