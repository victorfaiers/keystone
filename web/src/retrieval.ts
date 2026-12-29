// On-device retrieval for the AI tutor (retrieval-augmented generation, RAG).
// Keystone searches its knowledge organisers, the student's notes and their
// Red/Amber subtopics, then gives the best extracts to the AI as grounded
// context. Everything runs offline; nothing is sent anywhere until the student
// asks the tutor a question.

import { effectiveKnowledge } from './koTools';
import { RAG_SUBJECTS } from './data/rag';
import type { KnowledgeEntry, RagStatus, RagSubjectSeed } from './data/schema';
import type { Note, RagMark } from './types';

export interface RetrievedChunk {
  id: string;
  kind: 'ko' | 'note';
  title: string;
  subjectId: string;
  topic: string;
  text: string;
  score: number;
}

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'what', 'why', 'how', 'when', 'where', 'who', 'which', 'does', 'did',
  'are', 'was', 'were', 'you', 'your', 'can', 'could', 'should', 'would', 'please', 'explain', 'describe', 'tell',
  'about', 'from', 'into', 'have', 'has', 'had', 'not', 'but', 'all', 'any', 'give', 'list', 'state', 'define',
  'between', 'their', 'there', 'they', 'them', 'then', 'than', 'more', 'most', 'some', 'each', 'one', 'two', 'use',
  'using', 'used', 'make', 'made', 'help', 'need', 'know', 'want', 'like', 'just', 'also', 'very', 'really',
  'question', 'answer', 'exam', 'gcse', 'paper', 'revision', 'revise', 'topic', 'example', 'examples', 'step',
]);

/** Lower-case search terms, with simple plural trimming so "cells" matches "cell". */
export function searchTerms(text: string): string[] {
  const out: string[] = [];
  for (const raw of text.toLowerCase().match(/[a-z0-9]+/g) || []) {
    if (raw.length < 3 || STOP_WORDS.has(raw)) continue;
    let term = raw;
    if (term.length > 4 && term.endsWith('ies')) term = `${term.slice(0, -3)}y`;
    else if (term.length > 4 && term.endsWith('es') && !term.endsWith('ses')) term = term.slice(0, -2);
    else if (term.length > 3 && term.endsWith('s') && !term.endsWith('ss')) term = term.slice(0, -1);
    if (!out.includes(term)) out.push(term);
  }
  return out;
}

function countMatches(haystack: string, terms: string[]): number {
  const text = haystack.toLowerCase();
  let hits = 0;
  for (const term of terms) {
    if (text.includes(term)) hits += 1;
  }
  return hits;
}

export interface WeakArea {
  subjectId: string;
  topic: string;
  status: RagStatus;
  title: string;
}

/** Red and Amber subtopics, with their topic names resolved from the RAG sheets (detailed and starter). */
export function weakAreas(marks: RagMark[], subjects: RagSubjectSeed[] = RAG_SUBJECTS): WeakArea[] {
  const out: WeakArea[] = [];
  for (const mark of marks) {
    if (mark.deleted || (mark.status !== 'red' && mark.status !== 'amber')) continue;
    const subject = subjects.find((s) => s.subjectId === mark.subject_id);
    const paper = subject?.papers.find((p) => p.id === mark.paper_id);
    const topic = paper?.topics.find((t) => t.id === mark.topic_id);
    const subtopic = topic?.subtopics.find((s) => s.id === mark.subtopic_id);
    out.push({
      subjectId: mark.subject_id,
      topic: topic?.title || mark.topic_id,
      status: mark.status,
      title: subtopic?.title || mark.subtopic_id,
    });
  }
  // Red first, then Amber.
  return out.sort((a, b) => (a.status === b.status ? 0 : a.status === 'red' ? -1 : 1));
}

function entryText(entry: KnowledgeEntry): string {
  const parts: string[] = [];
  parts.push(`Topic: ${entry.topic}${entry.subtopic ? ` · ${entry.subtopic}` : ''}`);
  parts.push(entry.keyPoints.map((p) => `- ${p}`).join('\n'));
  const sheet = entry.sheet;
  if (sheet?.overview) parts.push(`Overview: ${sheet.overview}`);
  if (sheet?.sections?.length) {
    for (const section of sheet.sections) parts.push(`${section.heading}: ${section.bullets.join(' ')}`);
  }
  if (sheet?.terms?.length) parts.push(`Key terms: ${sheet.terms.map((t) => `${t.term} (${t.meaning})`).join('; ')}`);
  if (entry.formulas?.length) parts.push(`Equations: ${entry.formulas.join(' | ')}`);
  if (sheet?.phrases?.length) parts.push(`Exam phrases: ${sheet.phrases.join(' | ')}`);
  if (entry.examTip) parts.push(`Exam tip: ${entry.examTip}`);
  if (sheet?.mistakes?.length) parts.push(`Common mistakes: ${sheet.mistakes.join(' | ')}`);
  if (entry.keywords?.length) parts.push(`Key words: ${entry.keywords.join(', ')}`);
  return parts.join('\n');
}

function scoreEntry(entry: KnowledgeEntry, terms: string[], weakTopics: Set<string>): number {
  const title = entry.title.toLowerCase();
  const topic = entry.topic.toLowerCase();
  const keywords = (entry.keywords || []).join(' ').toLowerCase();
  const body = [entry.keyPoints.join(' '), (entry.formulas || []).join(' '), entry.examTip || ''].join(' ').toLowerCase();
  let score = 0;
  for (const term of terms) {
    if (title.includes(term)) score += 4;
    if (topic.includes(term)) score += 3;
    if (keywords.includes(term)) score += 4;
    if (body.includes(term)) score += 1;
  }
  // Slight boost for topics the student has marked Red or Amber.
  const weakKey = `${entry.subjectId}::${topic}`;
  if (weakTopics.has(weakKey)) score += terms.length ? 0.75 : 2;
  return score;
}

/** Find the most useful knowledge organiser extracts and notes for a question. */
export function retrieveKnowledge(
  query: string,
  subjectId: string | null,
  notes: Note[],
  marks: RagMark[],
  limit = 4,
  subjects: RagSubjectSeed[] = RAG_SUBJECTS,
): RetrievedChunk[] {
  const terms = searchTerms(query);
  const weak = weakAreas(marks, subjects);
  const weakTopics = new Set(weak.map((w) => `${w.subjectId}::${w.topic.toLowerCase()}`));
  const chunks: RetrievedChunk[] = [];

  for (const entry of effectiveKnowledge()) {
    let score = scoreEntry(entry, terms, weakTopics);
    // A subject match counts for more: a single key word in the text of the chosen
    // subject should still reach the AI (body match 1 + subject bonus 2 = 3).
    if (subjectId && entry.subjectId === subjectId) score += terms.length ? 2 : 3;
    const relevant = terms.length > 0 ? score >= 3 : score > 0;
    if (!relevant) continue;
    // With a subject selected, stay inside that subject so its organisers are
    // never crowded out of the top results by other subjects.
    if (subjectId && entry.subjectId !== subjectId) continue;
    chunks.push({
      id: entry.id,
      kind: 'ko',
      title: entry.title,
      subjectId: entry.subjectId,
      topic: entry.topic,
      text: entryText(entry),
      score,
    });
  }

  // The student's own notes are searched too, so their class notes reach the AI.
  if (terms.length > 0) {
    for (const note of notes) {
      if (note.deleted) continue;
      const title = note.title.toLowerCase();
      const body = note.body.toLowerCase();
      let score = 0;
      for (const term of terms) {
        if (title.includes(term)) score += 3;
        if (body.includes(term)) score += 1;
      }
      if (score < 3) continue;
      chunks.push({
        id: note.id,
        kind: 'note',
        title: note.title,
        subjectId: subjectId || '',
        topic: note.folder || 'Notes',
        text: `Note: ${note.title}\n${note.body.slice(0, 1400)}`,
        score: score * 0.9,
      });
    }
  }

  return chunks.sort((a, b) => b.score - a.score).slice(0, limit);
}

/** Build the context block sent to the AI, including the student's weak areas. */
export function buildKnowledgeContext(
  chunks: RetrievedChunk[],
  marks: RagMark[],
  subjectId: string | null,
  subjects: RagSubjectSeed[] = RAG_SUBJECTS,
): string {
  const lines: string[] = [];
  if (chunks.length > 0) {
    lines.push('Retrieved extracts (most relevant first):');
    chunks.forEach((chunk, index) => {
      const label = chunk.kind === 'ko' ? `KO: ${chunk.title}` : `Note: ${chunk.title}`;
      lines.push(`\n[${index + 1}] ${label} (${chunk.subjectId || 'note'})\n${chunk.text.slice(0, 1600)}`);
    });
  }
  const weak = weakAreas(marks, subjects).filter((w) => !subjectId || w.subjectId === subjectId).slice(0, 6);
  if (weak.length > 0) {
    lines.push('\nThe student has marked these subtopics Red or Amber, so they find them hard:');
    for (const w of weak) lines.push(`- [${w.status.toUpperCase()}] ${w.subjectId}: ${w.topic} — ${w.title}`);
  }
  return lines.join('\n').slice(0, 13_500);
}

/** Short source labels for the chat bubble. */
export function sourceLabels(chunks: RetrievedChunk[]): string[] {
  return chunks.map((c) => (c.kind === 'ko' ? `KO: ${c.title}` : `Note: ${c.title}`));
}
