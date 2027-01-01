// Interactive AI quiz ("Study Mode"): the AI writes exam-style questions, asks them
// one at a time, marks each typed answer against a mark scheme, and gives feedback
// before moving on — like a chat-based study session.
import type { App } from './app';
import { aiChat, isAiConfigured, isOnline } from './core';
import { subjectInfo } from './derive';
import type { AiQuizQuestion, AiQuizResult } from './uistate';
import type { ChatMsg } from './types';

/** A new request cancels the UI effect of any request still in flight. */
let quizRun = 0;

function messageOf(error: unknown): string {
  return error instanceof Error && error.message ? error.message : 'The AI request failed. Try again.';
}

function extractJson<T>(text: string): T {
  const cleaned = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start < 0 || end <= start) throw new Error('The AI reply was not in the expected format. Try again.');
  try {
    return JSON.parse(cleaned.slice(start, end + 1)) as T;
  } catch {
    throw new Error('The AI reply was not valid JSON. Try again.');
  }
}

/** True when the quiz can call the AI; otherwise shows a clear message and opens AI settings. */
export function canUseQuizAi(app: App): boolean {
  if (!isOnline()) {
    app.toast('You are offline. The AI quiz needs a connection — practice questions, flashcards and Smart Mix still work.', 'info');
    return false;
  }
  if (!isAiConfigured(app.serverInfo, Boolean(app.ui.account?.is_admin))) {
    app.toast('Add your own AI API key in Settings → AI to use the AI quiz.', 'info');
    app.ui.modal = 'settings';
    app.ui.settingsTab = 'ai';
    app.render();
    return false;
  }
  return true;
}

function cleanQuestion(raw: unknown, index: number): AiQuizQuestion | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const question = String(r.question || '').trim();
  if (!question) return null;
  const rawMarks = Math.round(Number(r.marks));
  const marks = Number.isFinite(rawMarks) ? Math.max(1, Math.min(10, rawMarks)) : 2;
  return {
    id: `quiz-q-${Date.now().toString(36)}-${index}`,
    question: question.slice(0, 1200),
    marks,
    markScheme: String(r.markScheme || r.mark_scheme || '').trim().slice(0, 900),
    hint: String(r.hint || '').trim().slice(0, 300),
  };
}

/** Ask the AI for a fresh set of questions and show the first one. */
export async function startAiQuiz(app: App): Promise<void> {
  const quiz = app.ui.quiz;
  if (quiz.phase === 'generating' || quiz.phase === 'marking') return;
  if (!canUseQuizAi(app)) return;
  const run = ++quizRun;
  const subject = quiz.subjectId ? subjectInfo(app.catalog, quiz.subjectId) : null;
  const count = Math.max(1, Math.min(10, Number(quiz.count) || 5));
  quiz.questions = [];
  quiz.results = [];
  quiz.index = 0;
  quiz.answer = '';
  quiz.hintShown = false;
  quiz.error = '';
  quiz.phase = 'generating';
  app.render();

  const system = `You are Keystone Study Mode, an interactive GCSE tutor. Write exam-style questions for one student.
Return ONLY valid JSON (no markdown, no code fence) in this exact shape:
{"questions":[{"question":"...","marks":2,"markScheme":"...","hint":"..."}]}
Rules:
- Use British English and GCSE exam-board wording (command words like Describe, Explain, Calculate).
- Each question must be solvable in 1-4 sentences, unless it is worth 5 or more marks.
- "marks" is a whole number from 1 to 10.
- "markScheme" lists the exact points an examiner awards marks for.
- "hint" is one short nudge that helps the student start without giving the answer.`;

  const user = `Student profile: ${app.profileSummary()}.
Create ${count} ${quiz.difficulty === 'foundation' ? 'foundation-tier' : quiz.difficulty === 'higher' ? 'higher-tier' : 'mixed foundation and higher'} questions${subject ? ` for ${subject.name}${subject.spec ? ` (${subject.spec})` : ''}` : ' across my subjects'}${quiz.topic.trim() ? ` on the topic: ${quiz.topic.trim()}` : ''}.
Mix question styles (short recall, explain, apply, and one longer reasoning question if there are ${count} or more questions). Do not repeat a question. Return exactly ${count} questions.`;

  try {
    const text = await aiChat([
      { role: 'system', content: system },
      { role: 'user', content: user },
    ] as ChatMsg[]);
    if (run !== quizRun || app.ui.quiz !== quiz) return;
    const parsed = extractJson<{ questions?: unknown[] }>(text);
    const questions = (Array.isArray(parsed.questions) ? parsed.questions : [])
      .map((q, i) => cleanQuestion(q, i))
      .filter((q): q is AiQuizQuestion => Boolean(q))
      .slice(0, count);
    if (questions.length === 0) throw new Error('The AI did not return any questions. Try again.');
    quiz.questions = questions;
    quiz.index = 0;
    quiz.results = [];
    quiz.answer = '';
    quiz.hintShown = false;
    quiz.error = '';
    quiz.phase = 'question';
    app.focusAfter = '#quiz-answer';
    app.render();
  } catch (error) {
    if (run !== quizRun || app.ui.quiz !== quiz) return;
    quiz.phase = 'setup';
    quiz.error = messageOf(error);
    app.render();
  }
}

/** Mark the typed answer for the current question and show examiner feedback. */
export async function submitAiQuizAnswer(app: App, rawAnswer: string): Promise<void> {
  const quiz = app.ui.quiz;
  if (quiz.phase !== 'question') return;
  const question = quiz.questions[quiz.index];
  if (!question) return;
  const answer = rawAnswer.trim();
  if (!answer) {
    app.toast('Type your answer first, or skip the question.', 'info');
    return;
  }
  if (!canUseQuizAi(app)) return;
  const run = quizRun;
  quiz.answer = answer;
  quiz.error = '';
  quiz.phase = 'marking';
  app.render();

  const system = `You are a strict but encouraging GCSE examiner in Keystone Study Mode. Mark the student's answer against the mark scheme.
Return ONLY valid JSON (no markdown, no code fence) in this exact shape:
{"marksAwarded":1,"maxMarks":2,"feedback":"...","improvements":"...","modelAnswer":"..."}
Rules:
- Award marks only for points the student actually made. Be strict about missing key words and units.
- "marksAwarded" is a whole number from 0 to maxMarks.
- "feedback": 2-3 sentences saying what earned marks and what was missing.
- "improvements": one specific next step the student can do to improve.
- "modelAnswer": a full-mark answer written in the student's own voice.`;

  const user = `Question: ${question.question}
Marks: ${question.marks}
Mark scheme: ${question.markScheme || 'Use your GCSE subject knowledge to judge a full-mark answer.'}
Student's answer: ${answer}`;

  try {
    const text = await aiChat([
      { role: 'system', content: system },
      { role: 'user', content: user },
    ] as ChatMsg[]);
    if (run !== quizRun || app.ui.quiz !== quiz) return;
    const parsed = extractJson<Record<string, unknown>>(text);
    const rawAwarded = Number(parsed.marksAwarded ?? parsed.marks_awarded);
    const awarded = Number.isFinite(rawAwarded) ? Math.max(0, Math.min(question.marks, Math.round(rawAwarded))) : 0;
    const result: AiQuizResult = {
      marksAwarded: awarded,
      maxMarks: question.marks,
      feedback: String(parsed.feedback || '').trim().slice(0, 1200) || 'Your answer was marked against the mark scheme.',
      improvements: String(parsed.improvements || '').trim().slice(0, 600),
      modelAnswer: String(parsed.modelAnswer || parsed.model_answer || '').trim().slice(0, 1500) || question.markScheme,
      answer,
    };
    quiz.results = [...quiz.results.slice(0, quiz.index), result];
    quiz.error = '';
    quiz.phase = 'feedback';
    app.render();
  } catch (error) {
    if (run !== quizRun || app.ui.quiz !== quiz) return;
    quiz.phase = 'question';
    quiz.error = messageOf(error);
    app.render();
  }
}

/** Skip the current question: it scores zero and the feedback shows the mark scheme. */
export function skipAiQuizQuestion(app: App): void {
  const quiz = app.ui.quiz;
  if (quiz.phase !== 'question') return;
  const question = quiz.questions[quiz.index];
  if (!question) return;
  const result: AiQuizResult = {
    marksAwarded: 0,
    maxMarks: question.marks,
    feedback: 'You skipped this question.',
    improvements: 'Try a similar question again, or ask the AI tutor to explain the key idea.',
    modelAnswer: question.markScheme || 'No model answer available.',
    answer: '',
    skipped: true,
  };
  quiz.results = [...quiz.results.slice(0, quiz.index), result];
  quiz.error = '';
  quiz.phase = 'feedback';
  app.render();
}

/** Move to the next question, or show the summary after the last one. */
export function nextAiQuizQuestion(app: App): void {
  const quiz = app.ui.quiz;
  if (quiz.phase !== 'feedback') return;
  if (quiz.index + 1 < quiz.questions.length) {
    quiz.index += 1;
    quiz.answer = '';
    quiz.hintShown = false;
    quiz.error = '';
    quiz.phase = 'question';
    app.focusAfter = '#quiz-answer';
  } else {
    quiz.phase = 'done';
  }
  app.render();
}

/** Back to the setup form; cancels any question or answer still being generated. */
export function resetAiQuiz(app: App, keepSettings = true): void {
  quizRun += 1;
  const quiz = app.ui.quiz;
  quiz.phase = 'setup';
  quiz.questions = [];
  quiz.results = [];
  quiz.index = 0;
  quiz.answer = '';
  quiz.hintShown = false;
  quiz.error = '';
  if (!keepSettings) {
    quiz.subjectId = '';
    quiz.topic = '';
    quiz.count = 5;
    quiz.difficulty = 'mixed';
  }
  app.render();
}
