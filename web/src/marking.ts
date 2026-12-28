// AI marking, essay coaching and hint prompts. Every call goes through the
// existing Keystone AI proxy (aiChat); the question's mark scheme is always supplied.
// The exam-board context (spec code, paper structure, level bands and examiner
// conventions) comes from examSchemes.ts so the default marking prompt is tailored
// to the board and question type.
import type { ChatMsg } from './types';
import type { PaperQuestion } from './data/schema';
import { aiChat } from './core';
import type { AiMarkResult, EssayCoachState } from './examStore';
import { questionTotal } from './examStore';
import { paperSchemeFor, schemeForQuestion } from './examSchemes';

/** Bump when the default marking prompt changes, so results can be told apart. */
export const MARKING_PROMPT_VERSION = 'keystone-marking-v2';

export function isMatchingQuestion(q: PaperQuestion): boolean {
  return q.interaction === 'matching' && Array.isArray(q.pairs) && q.pairs.length >= 2;
}

export function isEssayQuestion(q: PaperQuestion): boolean {
  if (q.interaction === 'essay' || q.type === 'essay') return true;
  if (q.type === 'extended' && q.marks >= 12) return true;
  const text = q.question.toLowerCase();
  const essayCue = /(essay|write (a|an|about)|discuss|evaluate|how far|to what extent|assess|argue|do you agree|analyse|analyze|compare how)/i.test(text);
  if (essayCue && q.marks >= 8) return true;
  return q.marks >= 16 && ['english-language', 'english-literature', 'history'].includes(q.subjectId);
}

function extractJson<T>(text: string): T {
  const cleaned = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start < 0 || end <= start) throw new Error('The AI reply did not contain JSON.');
  return JSON.parse(cleaned.slice(start, end + 1)) as T;
}

function cleanList(value: unknown, max = 5): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((v) => String(v || '').trim())
    .filter(Boolean)
    .slice(0, max);
}

/**
 * Default marking prompt: strict GCSE examiner instructions built from the question's
 * mark scheme, its exam board, paper and the board's published marking conventions.
 * Used by `aiMarkAnswer` and by the whole-paper auto-marker.
 */
export function markingSystemPrompt(q: PaperQuestion, board?: string | null): string {
  const scheme = schemeForQuestion(q, board);
  const paper = paperSchemeFor(scheme, q.paper);
  const header = [
    'You are a strict GCSE examiner marking one answer against the mark scheme below.',
    `Keystone marking prompt ${MARKING_PROMPT_VERSION}.`,
    `Board and specification: ${scheme.board} ${scheme.qualification}${scheme.spec ? ` ${scheme.spec}` : ''}${paper ? ` — ${paper.title}` : ''}.`,
    paper?.minutes || paper?.marks
      ? `Paper details: ${paper?.minutes ? `${paper.minutes} minutes` : ''}${paper?.minutes && paper?.marks ? ', ' : ''}${paper?.marks ? `${paper.marks} marks in total` : ''}. Mark this question only; do not estimate the rest of the paper.`
      : '',
  ].filter(Boolean);

  return [
    ...header,
    'Be stricter than lenient: award a mark point only when the answer clearly earns it. Do not give benefit of the doubt.',
    'Never award a point for vague, contradictory or unsupported wording. A correct final answer with no working earns method marks only if the mark scheme asks for working.',
    'Award each mark-scheme point separately, using the exact point index from the scheme. Awarded marks must be an integer from 0 to that point\'s mark value.',
    'Credit correct alternative wording, synonyms, numbers with units and phonetically plausible spellings unless the mark scheme says "do not accept". Follow any allow / ignore / accept / ecf instructions in the scheme or examiner guidance below.',
    'Where the mark scheme uses levels of response (English, History essays, extended Science answers), pick the best-fit level for the whole answer: the descriptors must be met before any mark in that level can be awarded, then place the mark inside the level\'s band. Do not add up facts to choose a level.',
    'Do not deduct marks for minor spelling, punctuation or vocabulary slips unless the question or mark scheme awards SPaG marks or the slip changes the meaning.',
    'The total must equal the sum of awarded marks and must not exceed the maximum. The grade is indicative (GCSE 9–1) from the percentage: 90%+ grade 9, 80%+ grade 8, 70%+ grade 7, 60%+ grade 6, 50%+ grade 5, 40%+ grade 4, 30%+ grade 3, 20%+ grade 2, else grade 1.',
    '',
    'EXAMINER GUIDANCE FOR THIS SUBJECT AND BOARD:',
    scheme.guidance,
    ...(scheme.levelBands ? ['', 'LEVEL BANDS:', scheme.levelBands] : []),
    '',
    'Return JSON only, no prose outside JSON, using this shape:',
    '{"points":[{"index":0,"awarded":0,"reason":"why this point is or is not earned"}],"total":0,"max":0,"grade":"Grade 5","summary":"two short sentences","strengths":["..."],"improvements":["..."]}',
    'Every point in the mark scheme must appear in "points", in order, with the same index. "reason" must cite the evidence in the student\'s answer (or say none was found).',
  ].join('\n');
}

/** Messages sent to the AI to mark one answer. Exported so the auto-marker and tests can inspect it. */
export function buildMarkingMessages(q: PaperQuestion, answer: string, confidence?: string, board?: string | null): ChatMsg[] {
  const scheme = schemeForQuestion(q, board);
  const paper = paperSchemeFor(scheme, q.paper);
  const total = q.marks || questionTotal(q);
  const system = markingSystemPrompt(q, board);
  const user = JSON.stringify({
    markingPromptVersion: MARKING_PROMPT_VERSION,
    subject: q.subjectId,
    board: scheme.board,
    specification: scheme.spec,
    qualification: scheme.qualification,
    paper: paper ? { id: paper.id, title: paper.title, minutes: paper.minutes, marks: paper.marks } : q.paper,
    topic: q.topic,
    subtopic: q.subtopic || '',
    question: q.question,
    sourceText: q.sourceText || '',
    type: q.type,
    maximumMarks: total,
    markScheme: q.markScheme.map((p, i) => ({ index: i, mark: p.mark, text: p.text })),
    guidance: q.guidance || '',
    studentAnswer: answer,
    studentConfidence: confidence || 'not given',
  });
  return [
    { role: 'system', content: system },
    { role: 'user', content: user },
  ];
}

/**
 * Mark one answer against the official-style mark scheme. The prompt is strict:
 * no benefit of the doubt, every point must be evidenced, and grade boundaries
 * are labelled as indicative. `board` is the student's chosen exam board for the
 * subject (from their profile), used to pick the right specification guidance.
 */
export async function aiMarkAnswer(q: PaperQuestion, answer: string, confidence?: string, board?: string | null): Promise<AiMarkResult> {
  if (!Array.isArray(q.markScheme) || q.markScheme.length === 0) {
    throw new Error('This question has no mark scheme, so it cannot be marked. Add a mark scheme in Import paper.');
  }
  const total = q.marks || questionTotal(q);
  const raw = await aiChat(buildMarkingMessages(q, answer, confidence, board));
  const parsed = extractJson<Record<string, unknown>>(raw);
  const rawPoints = Array.isArray(parsed.points) ? parsed.points : [];
  const points = q.markScheme.map((p, i) => {
    const found = rawPoints.find((item) => Number((item as Record<string, unknown>).index) === i) as Record<string, unknown> | undefined;
    const requested = Number(found?.awarded ?? 0);
    const awarded = Math.max(0, Math.min(p.mark, Number.isFinite(requested) ? Math.round(requested) : 0));
    return { index: i, awarded, reason: String(found?.reason || 'No evidence found for this point.').trim() };
  });
  const gained = Math.min(total, points.reduce((n, p) => n + p.awarded, 0));
  const percent = total > 0 ? Math.round((gained / total) * 100) : 0;
  const grade = typeof parsed.grade === 'string' && parsed.grade.trim() ? parsed.grade.trim() : gradeFor(percent);
  return {
    total: gained,
    max: total,
    grade,
    summary: String(parsed.summary || `Awarded ${gained} of ${total} marks.`).trim(),
    strengths: cleanList(parsed.strengths),
    improvements: cleanList(parsed.improvements),
    points,
  };
}

export function gradeFor(percent: number): string {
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

/** Turn an AI marking result into numeric marks per point (supports partial credit). */
export function aiPointsToAwards(result: AiMarkResult, q: PaperQuestion): Record<number, number> {
  const out: Record<number, number> = {};
  result.points.forEach((point) => {
    const max = q.markScheme[point.index]?.mark || 0;
    out[point.index] = Math.max(0, Math.min(max, point.awarded));
  });
  q.markScheme.forEach((p, i) => {
    if (out[i] === undefined) out[i] = 0;
  });
  return out;
}

/** Turn an AI marking result into per-point checkbox values (ticked only when full marks are awarded). */
export function aiPointsToChecks(result: AiMarkResult, q: PaperQuestion): Record<number, boolean> {
  const out: Record<number, boolean> = {};
  result.points.forEach((point) => {
    const max = q.markScheme[point.index]?.mark || 0;
    out[point.index] = max > 0 && point.awarded >= max;
  });
  q.markScheme.forEach((p, i) => {
    if (out[i] === undefined) out[i] = false;
  });
  return out;
}

/** A hint that helps the student start without giving away the full answer. */
export async function aiHintForQuestion(q: PaperQuestion, partialAnswer: string): Promise<string> {
  const system = [
    'You are a GCSE tutor helping a student answer an exam question.',
    'Give a short scaffold: what the question is asking, the key knowledge or method to use, and one sentence starter or next step.',
    'Do not write the full answer and do not give a complete model answer. Use short Markdown bullets. Keep it under 140 words.',
    'If the student has started an answer, point to the single next improvement that will earn the most marks.',
  ].join('\n');
  const user = JSON.stringify({
    subject: q.subjectId,
    topic: q.topic,
    question: q.question,
    marks: q.marks,
    type: q.type,
    markScheme: q.markScheme.map((p) => p.text),
    guidance: q.guidance || '',
    currentAnswer: partialAnswer.slice(0, 1200),
  });
  return aiChat([
    { role: 'system', content: system },
    { role: 'user', content: user },
  ]);
}

const COACH_SYSTEM = [
  'You are an expert GCSE English and History essay coach aiming for a secure Grade 9.',
  'Your job is to improve the student\'s argument, not to rewrite the essay for them and not to nag about vocabulary or minor spelling.',
  'Examiners reward a clear line of argument, conceptual understanding, precise evidence, analysis of methods and effects, and a justified judgement. In English, keep asking WHY: why the writer chooses that method, why it matters to the reader, and what idea it builds. In History, ask why events happened, how far, and what the evidence proves.',
  'Be examiner-strict and honest about the current grade. Never inflate. If the essay is Grade 5, say so plainly and explain the one or two moves that would raise it.',
  'Each reply must: (1) name the current indicative grade and why; (2) give one specific strength; (3) explain the single highest-leverage improvement with a short example of the thinking (not a full paragraph to copy); (4) end with one sharp question that makes the student improve the essay themselves.',
  'Do not correct minor vocabulary choices unless meaning is unclear. Keep replies under 220 words. Use short paragraphs or bullets.',
].join('\n');

export function coachQuestionPayload(q: PaperQuestion, draft: string, round: number): string {
  return JSON.stringify({
    subject: q.subjectId,
    question: q.question,
    marks: q.marks,
    markScheme: q.markScheme.map((p) => p.text),
    guidance: q.guidance || '',
    draft,
    round,
  });
}

/** Start the essay coaching loop with a plan and one question. */
export async function startEssayCoach(q: PaperQuestion, draft: string): Promise<string> {
  const first = draft.trim()
    ? `The student has started a draft. Read it and give your first coaching response.\n\n${coachQuestionPayload(q, draft, 1)}`
    : `The student has not written a draft yet. Ask them to plan: thesis, 3 main points, evidence, and the "why" behind the writer's or historian's choices. Give a brief scaffold, then one question.\n\n${coachQuestionPayload(q, '', 0)}`;
  return aiChat([
    { role: 'system', content: COACH_SYSTEM },
    { role: 'user', content: first },
  ]);
}

/** Continue the coaching loop after the student revises or replies. */
export async function continueEssayCoach(q: PaperQuestion, coach: EssayCoachState, draft: string, studentMessage: string): Promise<string> {
  const messages: ChatMsg[] = [{ role: 'system', content: COACH_SYSTEM }];
  const transcript = coach.messages
    .slice(-6)
    .map((m) => `${m.role === 'tutor' ? 'Coach' : 'Student'}: ${m.text}`)
    .join('\n\n');
  messages.push({
    role: 'user',
    content: `Previous coaching conversation:\n${transcript}\n\nStudent's latest message: ${studentMessage}\n\nCurrent essay draft:\n${draft.slice(0, 5000)}\n\nContinue coaching. Round ${coach.step + 1}.`,
  });
  return aiChat(messages);
}

/** Final grade-9 audit after the student feels ready. */
export async function finalEssayAudit(q: PaperQuestion, draft: string): Promise<AiMarkResult> {
  return aiMarkAnswer(q, draft, 'ready for final check');
}
