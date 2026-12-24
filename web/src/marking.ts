// AI marking, essay coaching and hint prompts. Every call goes through the
// existing Keystone AI proxy (aiChat); the mark scheme is always supplied.
import type { ChatMsg } from './types';
import type { PaperQuestion } from './data/schema';
import { aiChat } from './core';
import type { AiMarkResult, EssayCoachState } from './examStore';
import { questionTotal } from './examStore';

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

function schemeText(q: PaperQuestion): string {
  return q.markScheme.map((p, i) => `[${i}] (${p.mark} mark${p.mark === 1 ? '' : 's'}) ${p.text}`).join('\n');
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
 * Mark one answer against the official-style mark scheme. The prompt is strict:
 * no benefit of the doubt, every point must be evidenced, and grade boundaries
 * are labelled as indicative.
 */
export async function aiMarkAnswer(q: PaperQuestion, answer: string, confidence?: string): Promise<AiMarkResult> {
  const total = q.marks || questionTotal(q);
  const system = [
    'You are a strict GCSE examiner marking one answer against a mark scheme.',
    'Be stricter than lenient: award a mark point only when the answer clearly earns it. Do not give benefit of the doubt.',
    'Never award a point for vague, contradictory or unsupported wording. A correct final answer with no working earns method marks only if the mark scheme asks for working.',
    'Award each mark-scheme point separately. Use the exact point index from the scheme. Awarded marks must be an integer from 0 to that point\'s mark value.',
    'The total must equal the sum of awarded marks and must not exceed the maximum. The grade is indicative (GCSE 9–1) based on the percentage: 90%+ grade 9, 80%+ grade 8, 70%+ grade 7, 60%+ grade 6, 50%+ grade 5, 40%+ grade 4, 30%+ grade 3, 20%+ grade 2, else grade 1.',
    'For essays, judge the whole argument against the criteria. Do not reward feature-spotting, narration or unsupported opinions. Do not deduct for minor spelling or vocabulary slips unless they change meaning.',
    'Return JSON only, no prose outside JSON, using this shape:',
    '{"points":[{"index":0,"awarded":0,"reason":"why this point is or is not earned"}],"total":0,"max":0,"grade":"Grade 5","summary":"two short sentences","strengths":["..."],"improvements":["..."]}',
  ].join('\n');
  const user = JSON.stringify({
    subject: q.subjectId,
    topic: q.topic,
    question: q.question,
    type: q.type,
    maximumMarks: total,
    markScheme: q.markScheme.map((p, i) => ({ index: i, mark: p.mark, text: p.text })),
    guidance: q.guidance || '',
    studentAnswer: answer,
    studentConfidence: confidence || 'not given',
  });
  const raw = await aiChat([
    { role: 'system', content: system },
    { role: 'user', content: user },
  ]);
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
