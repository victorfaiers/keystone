// Grade 9 model answers for History and the core subjects, with the exam
// reasoning behind each one. Every answer is an original Keystone answer
// written to the exam board's published mark scheme and checked against
// official exemplars and examiner reports (never copied from an exam script).
// `webSources` links to the real exemplar answers published online.

import type { AnswerWebSource, ModelAnswer } from './schema';
import { MODEL_ANSWERS_HISTORY } from './answers-history';
import { MODEL_ANSWERS_CORE } from './answers-core';

export const MODEL_ANSWERS: ModelAnswer[] = [...MODEL_ANSWERS_HISTORY, ...MODEL_ANSWERS_CORE];

/** Subject order for the model-answer library: History first, then the core subjects. */
export const ANSWER_SUBJECT_ORDER = [
  'history',
  'english-literature',
  'english-language',
  'mathematics',
  'biology',
  'chemistry',
  'physics',
  'spanish',
  'cambridge-national-it',
  'religious-studies',
];

export function answerById(id: string): ModelAnswer | undefined {
  return MODEL_ANSWERS.find((a) => a.id === id);
}

export function answersForSubject(subjectId: string): ModelAnswer[] {
  return subjectId === 'all' ? MODEL_ANSWERS : MODEL_ANSWERS.filter((a) => a.subjectId === subjectId);
}

export function answersForOrganiser(koId: string | undefined): ModelAnswer[] {
  if (!koId) return [];
  return MODEL_ANSWERS.filter((a) => a.koId === koId);
}

/** Subjects that have at least one model answer, in display order. */
export function answerSubjectIds(): string[] {
  const present = new Set(MODEL_ANSWERS.map((a) => a.subjectId));
  const ordered = ANSWER_SUBJECT_ORDER.filter((id) => present.has(id));
  for (const id of present) if (!ordered.includes(id)) ordered.push(id);
  return ordered;
}

/** All the real online exemplar pages cited across the model answers, de-duplicated. */
export function exemplarWebSources(): AnswerWebSource[] {
  const seen = new Set<string>();
  const out: AnswerWebSource[] = [];
  for (const answer of MODEL_ANSWERS) {
    for (const source of answer.webSources || []) {
      if (!source.url || seen.has(source.url)) continue;
      seen.add(source.url);
      out.push(source);
    }
  }
  return out;
}

/** Total marks covered by model answers for one subject (for the library header). */
export function answerCountText(subjectId: string): string {
  const list = answersForSubject(subjectId);
  return `${list.length} model answer${list.length === 1 ? '' : 's'}`;
}
