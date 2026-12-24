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

export function customPapersForSubject(subjectId: string) {
  return loadCustomPapers().filter((p) => p.subjectId === subjectId);
}
