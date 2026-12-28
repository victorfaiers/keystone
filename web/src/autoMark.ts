// Local-first auto-marking for exam practice. Keystone checks each answer against the
// mark scheme itself first and only asks the AI when the mark scheme cannot settle it.
// This cuts AI load and keeps marking working offline for clear-cut answers.
//
// How it works:
// 1. Blank answers score 0 locally. Matching (connect-lines) questions are marked by
//    comparing the student's links with the pairs.
// 2. For short-answer questions (up to 6 marks, not essays/extended/source questions),
//    the mark scheme text is split into alternatives ("/" or "or"). Each mark point is
//    matched by its key words with typo tolerance (Levenshtein distance 1–2) and simple
//    stemming. If EVERY mark point is found, the answer earns full marks locally.
// 3. Anything else (partial matches, synonyms, essays, extended answers, source
//    questions) goes to the AI with the strict board-aware marking prompt. If the AI is
//    unavailable, the local partial match is returned as a fallback with an error note.
import type { PaperQuestion } from './data/schema';
import type { AiMarkResult } from './examStore';
import { questionTotal } from './examStore';
import { aiMarkAnswer, gradeFor, isEssayQuestion, isMatchingQuestion } from './marking';

/** Signature of the AI marking function, injectable for tests. */
export type AiMarkFn = (q: PaperQuestion, answer: string, confidence?: string, board?: string | null) => Promise<AiMarkResult>;

export interface LocalMarkResult {
  /** True when the local check alone settles the mark (no AI needed). */
  decided: boolean;
  /** Numeric marks per mark-scheme point index. */
  awards: Record<number, number>;
  /** Indexes of mark points found in the answer. */
  matched: number[];
  /** Indexes of mark points not found in the answer. */
  missing: number[];
  earned: number;
  total: number;
  reason: string;
}

export interface AutoMarkQuestionOptions {
  /** Decide 0 marks locally when no mark-scheme term appears (more saving, slightly riskier for synonyms). */
  aggressive?: boolean;
  /** Matching questions: question id's left -> right links, as stored on the attempt. */
  matches?: Record<number, number>;
  /** Student's chosen exam board for the subject. */
  board?: string;
  confidence?: string;
  /** Override the AI marker (tests). Defaults to aiMarkAnswer. */
  aiMark?: AiMarkFn;
}

export interface AutoMarkOutcome {
  result: AiMarkResult;
  /** 'local' = settled without AI; 'ai' = marked by AI; 'local-only' = AI failed, local partial result kept. */
  method: 'local' | 'ai' | 'local-only';
  error?: string;
}

export interface AutoMarkPaperOptions {
  aggressive?: boolean;
  /** Board for every question, or use getBoard for per-question boards. */
  board?: string;
  getBoard?: (q: PaperQuestion) => string | undefined;
  confidence?: Record<string, string>;
  /** Matching answers by question id: left index -> right index. */
  matches?: Record<string, Record<number, number>>;
  /** How many AI requests may run at once (1–4, default 2). */
  concurrency?: number;
  onProgress?: (done: number, total: number, q: PaperQuestion, outcome: AutoMarkOutcome) => void;
  aiMark?: AiMarkFn;
}

// ----------------------------- text helpers -----------------------------

const STOPWORDS = new Set([
  'a', 'an', 'the', 'of', 'and', 'or', 'in', 'on', 'at', 'to', 'for', 'from', 'with', 'by', 'as', 'is', 'are', 'was', 'were',
  'be', 'been', 'being', 'that', 'this', 'these', 'those', 'it', 'its', 'into', 'than', 'then', 'so', 'such', 'can', 'could',
  'may', 'might', 'will', 'would', 'should', 'must', 'have', 'has', 'had', 'do', 'does', 'did', 'if', 'when', 'while', 'where',
  'which', 'who', 'what', 'how', 'why', 'there', 'their', 'they', 'them', 'he', 'she', 'his', 'her', 'we', 'you', 'your', 'our',
  'us', 'also', 'both', 'each', 'per', 'some', 'other', 'others', 'using', 'used', 'use', 'eg', 'ie', 'etc', 'any', 'all',
  'about', 'between', 'within', 'through', 'during', 'without', 'because', 'but', 'however', 'therefore', 'one', 'two',
  'three', 'four', 'five', 'marks', 'mark', 'point', 'points', 'accept', 'allow', 'ignore', 'credit', 'award', 'correct',
  'answer', 'answers', 'shown', 'show', 'shows', 'stated', 'state', 'give', 'gives', 'given', 'named', 'name', 'names',
  'example', 'examples', 'including', 'include', 'includes', 'more', 'most', 'less', 'least', 'e', 'g', 'i', 're', 've', 'll',
  'd', 's', 't', 'm',
]);

/** Short technical tokens that matter even though they are under 3 characters. */
const SMALL_TERMS = new Set([
  'ph', 'dna', 'rna', 'atp', 'adp', 'co2', 'o2', 'h2o', 'co', 'kw', 'cm', 'mm', 'nm', 'km', 'kg', 'mg', 'ml', 'uv', 'ir',
  'ac', 'dc', 'ai', 'it', 'pe', 'rs', 'id', 'mol', 'dm', 'hz', 'pa', 'kj', 'mj', 'gw', 'mw', 'kv', 'mv', 'ma',
]);

/**
 * Lowercase, strip accents and punctuation, keep decimal points, percent signs, signs and
 * simple numeric ranges/hyphens, and collapse spaces.
 */
export function normaliseAnswer(text: string): string {
  return String(text || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\u2018\u2019']/g, '')
    .replace(/(\d),(\d)/g, '$1$2')
    .replace(/[\u2013\u2014\u2212]/g, '-')
    .replace(/[^a-z0-9.%+\-/= ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Split an answer into normalised tokens. */
export function answerTokens(text: string): string[] {
  return normaliseAnswer(text).split(' ').filter(Boolean);
}

/** Simple English stemmer (enough for GCSE mark-scheme vocabulary). */
export function stemWord(word: string): string {
  let w = word;
  if (w.length <= 3) return w;
  if (w.endsWith('ies') && w.length > 4) w = `${w.slice(0, -3)}y`;
  else if (w.endsWith('ied') && w.length > 4) w = `${w.slice(0, -3)}y`;
  else if (w.endsWith('ing') && w.length > 5) w = w.slice(0, -3);
  else if (w.endsWith('ly') && w.length > 5) w = w.slice(0, -2);
  else if (w.endsWith('ed') && w.length > 4) w = w.slice(0, -2);
  else if (w.endsWith('es') && w.length > 4) w = w.slice(0, -2);
  else if (w.endsWith('s') && !w.endsWith('ss') && w.length > 3) w = w.slice(0, -1);
  return w;
}

/** Comparison key: stemmed token with a trailing silent "e" removed, so "increase" == "increases". */
function stemKey(word: string): string {
  return stemWord(word).replace(/e$/, '');
}

/** Edit distance between two strings (used with a small cut-off for typo tolerance). */
export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev: number[] = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const cur: number[] = [i];
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
    }
    prev = cur;
  }
  return prev[b.length];
}

/**
 * Do two single words match? Exact match, same stem, or a small typo (one edit for
 * words of 4–7 letters, up to two edits for words of 8+ letters).
 */
export function wordsMatch(a: string, b: string): boolean {
  const x = normaliseAnswer(a);
  const y = normaliseAnswer(b);
  if (!x || !y) return false;
  if (x === y) return true;
  if (x.includes(' ') || y.includes(' ')) return false;
  if (x.length >= 3 && y.length >= 3) {
    if (stemKey(x) === stemKey(y)) return true;
    const shorter = Math.min(x.length, y.length);
    if (shorter >= 4 && Math.abs(x.length - y.length) <= 2) {
      const maxDistance = shorter >= 8 ? 2 : 1;
      if (levenshtein(x, y) <= maxDistance) return true;
    }
  }
  return false;
}

// ----------------------------- mark-scheme parsing -----------------------------

const NUMERIC_RE = /^\d+(?:\.\d+)?%?$/;
const RANGE_RE = /^(\d+(?:\.\d+)?)-(\d+(?:\.\d+)?)(%?)$/;

/** Extract the key terms from one mark-scheme alternative. */
export function keyTermsForText(text: string): string[] {
  const tokens = normaliseAnswer(text).split(' ').filter(Boolean);
  const out: string[] = [];
  for (const raw of tokens) {
    const tok = raw.replace(/^[./=+-]+|[./=+-]+$/g, '');
    if (!tok) continue;
    if (NUMERIC_RE.test(tok) || RANGE_RE.test(tok)) {
      out.push(tok);
      continue;
    }
    if (tok.includes('-')) {
      // Hyphenated term: require each part separately.
      for (const part of tok.split('-')) {
        if (part.length >= 3 && !STOPWORDS.has(part)) out.push(part);
        else if (SMALL_TERMS.has(part)) out.push(part);
      }
      continue;
    }
    if (SMALL_TERMS.has(tok)) out.push(tok);
    else if (tok.length >= 3 && !STOPWORDS.has(tok)) out.push(tok);
  }
  return Array.from(new Set(out));
}

/**
 * Split a mark-scheme point into acceptable alternatives, each a list of key terms
 * that must all appear in the answer. Text in brackets is ignored (not required),
 * "any two from" style wording and a trailing "do not accept" note are removed.
 */
export function schemeAlternatives(text: string): { raw: string; terms: string[] }[] {
  const cleaned = String(text || '')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\b(?:any\s+(?:one|two|three|four|five)\s+(?:from|of)|etc\.?|e\.g\.?|i\.e\.?)\b/gi, ' ')
    .replace(/\bdo not accept\b[\s\S]*$/i, ' ')
    .replace(/\b(?:ignore|accept|allow)\s*:/gi, ' ');
  return cleaned
    .split(/\s*(?:\/|\bor\b|;)\s*/i)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((raw) => ({ raw, terms: keyTermsForText(raw) }))
    .filter((alt) => alt.terms.length > 0);
}

function numberInAnswer(value: number, tokens: string[]): boolean {
  for (const tok of tokens) {
    if (!/\d/.test(tok)) continue;
    const n = Number(tok.replace('%', ''));
    if (Number.isFinite(n) && Math.abs(n - value) < 1e-9) return true;
  }
  return false;
}

/** Does the normalised answer contain this key term (with typo tolerance for words)? */
export function answerHasTerm(term: string, tokens: string[]): boolean {
  const range = RANGE_RE.exec(term);
  if (range) {
    const low = Number(range[1]);
    const high = Number(range[2]);
    const wantsPercent = range[3] === '%';
    for (const tok of tokens) {
      if (!/\d/.test(tok)) continue;
      if (wantsPercent && !tok.endsWith('%')) continue;
      const n = Number(tok.replace('%', ''));
      if (Number.isFinite(n) && n >= low - 1e-9 && n <= high + 1e-9) return true;
    }
    return false;
  }
  if (NUMERIC_RE.test(term)) {
    return numberInAnswer(Number(term.replace('%', '')), tokens);
  }
  if (SMALL_TERMS.has(term)) {
    return tokens.some((tok) => tok === term);
  }
  return tokens.some((tok) => wordsMatch(tok, term));
}

/** Does one mark-scheme point match the answer? Any alternative whose terms are all present wins. */
export function pointMatches(text: string, tokens: string[]): boolean {
  const alternatives = schemeAlternatives(text);
  if (alternatives.length === 0) return false;
  return alternatives.some((alt) => alt.terms.length > 0 && alt.terms.every((term) => answerHasTerm(term, tokens)));
}

/** Which types of question can be settled locally when every mark point is found? */
function localEligible(q: PaperQuestion): boolean {
  if (isEssayQuestion(q)) return false;
  if (q.type === 'essay' || q.type === 'extended' || q.type === 'source') return false;
  if ((q.marks || 0) > 6) return false;
  if (!Array.isArray(q.markScheme) || q.markScheme.length === 0) return false;
  return true;
}

function totalFor(q: PaperQuestion): number {
  return q.marks || questionTotal(q);
}

function emptyAwards(q: PaperQuestion): Record<number, number> {
  const out: Record<number, number> = {};
  q.markScheme.forEach((_, i) => { out[i] = 0; });
  return out;
}

/** Mark a connect-lines matching question from the student's links. Mirrors the manual reveal logic. */
function localMatchingMark(q: PaperQuestion, matches: Record<number, number>): LocalMarkResult {
  const pairs = q.pairs || [];
  const correct = pairs.filter((_, i) => matches[i] === i).length;
  const awards = emptyAwards(q);
  const matched: number[] = [];
  const missing: number[] = [];
  q.markScheme.forEach((p, i) => {
    if (q.markScheme.length === 1) {
      // All-or-nothing when the scheme has a single point for the whole matching task.
      const full = correct === pairs.length && pairs.length > 0;
      awards[i] = full ? p.mark : 0;
    } else {
      awards[i] = i < correct ? p.mark : 0;
    }
    if (awards[i] > 0) matched.push(i);
    else missing.push(i);
  });
  const total = totalFor(q);
  const earned = Math.min(total, Object.values(awards).reduce((n, v) => n + v, 0));
  return {
    decided: true,
    awards,
    matched,
    missing,
    earned,
    total,
    reason: pairs.length === 0
      ? 'No answer given.'
      : correct === pairs.length
        ? `All ${pairs.length} links are correct (${earned}/${total} marks).`
        : `${correct} of ${pairs.length} links are correct (${earned}/${total} marks).`,
  };
}

/**
 * Try to mark a question locally against its mark scheme. Returns `decided: true` only
 * when the result can be trusted without the AI: a blank answer, a matching question
 * with links, every mark point found (full marks), or — with `aggressive` — a short
 * answer that matches no mark-scheme term at all. Partial matches keep `decided: false`
 * so the AI can judge synonyms, wording and essays.
 */
export function localMarkQuestion(q: PaperQuestion, answer: string, opts: { aggressive?: boolean; matches?: Record<number, number> } = {}): LocalMarkResult {
  const total = totalFor(q);
  const awards = emptyAwards(q);
  const answerText = String(answer || '').trim();
  const tokens = answerTokens(answerText);

  if (isMatchingQuestion(q)) {
    if (opts.matches) return localMatchingMark(q, opts.matches);
    if (!answerText) return { decided: true, awards, matched: [], missing: q.markScheme.map((_, i) => i), earned: 0, total, reason: 'No answer given.' };
    return { decided: false, awards, matched: [], missing: q.markScheme.map((_, i) => i), earned: 0, total, reason: 'Matching question: compare the links.' };
  }

  if (!answerText) {
    return { decided: true, awards, matched: [], missing: q.markScheme.map((_, i) => i), earned: 0, total, reason: 'No answer given.' };
  }

  if (!Array.isArray(q.markScheme) || q.markScheme.length === 0) {
    return { decided: false, awards, matched: [], missing: [], earned: 0, total, reason: 'This question has no mark scheme.' };
  }

  const matched: number[] = [];
  const missing: number[] = [];
  q.markScheme.forEach((p, i) => {
    if (pointMatches(p.text, tokens)) {
      awards[i] = Math.max(0, Math.min(p.mark, p.mark));
      matched.push(i);
    } else {
      awards[i] = 0;
      missing.push(i);
    }
  });
  const earned = Math.min(total, Object.values(awards).reduce((n, v) => n + v, 0));

  if (!localEligible(q)) {
    return { decided: false, awards, matched, missing, earned, total, reason: 'Needs examiner judgement against the level descriptors.' };
  }

  if (missing.length === 0 && matched.length > 0) {
    return {
      decided: true,
      awards,
      matched,
      missing,
      earned,
      total,
      reason: `Matched all ${q.markScheme.length} mark-scheme point${q.markScheme.length === 1 ? '' : 's'} in the answer (${earned}/${total} marks).`,
    };
  }

  // Optional zero-decide: short answer, some overlap check with the scheme vocabulary.
  if (opts.aggressive && matched.length === 0 && tokens.length <= 30) {
    const schemeTerms = new Set<string>();
    q.markScheme.forEach((p) => schemeAlternatives(p.text).forEach((alt) => alt.terms.forEach((t) => schemeTerms.add(t))));
    const anyOverlap = tokens.some((tok) => Array.from(schemeTerms).some((term) => wordsMatch(tok, term)));
    if (!anyOverlap) {
      return { decided: true, awards, matched, missing, earned: 0, total, reason: 'The answer does not contain any mark-scheme point.' };
    }
  }

  return {
    decided: false,
    awards,
    matched,
    missing,
    earned,
    total,
    reason: matched.length > 0
      ? `Found ${matched.length} of ${q.markScheme.length} mark-scheme points locally; the rest needs examiner judgement.`
      : 'No mark-scheme point matched locally; needs examiner judgement.',
  };
}

/** Turn a local mark result into the same shape as an AI marking result. */
export function localResultFor(q: PaperQuestion, local: LocalMarkResult): AiMarkResult {
  const max = local.total || totalFor(q);
  const percent = max > 0 ? Math.round((Math.min(max, local.earned) / max) * 100) : 0;
  const points = q.markScheme.map((p, i) => {
    const awarded = Math.max(0, Math.min(p.mark, local.awards[i] || 0));
    const reason = local.matched.includes(i)
      ? `Matched the mark scheme locally: the answer contains the key point (${p.text}).`
      : local.missing.includes(i)
        ? `No mark-scheme match found locally for this point (${p.text}).`
        : 'Not checked.';
    return { index: i, awarded, reason };
  });
  const strengths = local.matched.map((i) => q.markScheme[i]?.text || '').filter(Boolean).slice(0, 5);
  const improvements = local.missing.map((i) => q.markScheme[i]?.text || '').filter(Boolean).slice(0, 5);
  return {
    total: Math.min(max, local.earned),
    max,
    grade: gradeFor(percent),
    summary: local.reason,
    strengths,
    improvements,
    points,
  };
}

/**
 * Mark one question: local mark scheme check first, then AI for anything that is not
 * settled. Never throws: if the AI call fails, the local partial result is returned
 * with `method: 'local-only'` and an `error` message.
 */
export async function autoMarkQuestion(q: PaperQuestion, answer: string, opts: AutoMarkQuestionOptions = {}): Promise<AutoMarkOutcome> {
  const local = localMarkQuestion(q, answer, opts);
  if (!Array.isArray(q.markScheme) || q.markScheme.length === 0) {
    return { result: localResultFor(q, local), method: 'local-only', error: 'This question has no mark scheme, so it cannot be marked.' };
  }
  if (local.decided) return { result: localResultFor(q, local), method: 'local' };
  const mark = opts.aiMark || aiMarkAnswer;
  try {
    const result = await mark(q, answer, opts.confidence, opts.board);
    // Trust the AI only within the question's mark-scheme bounds.
    const clamped: AiMarkResult = {
      ...result,
      max: Math.max(1, result.max || totalFor(q)),
      total: Math.max(0, Math.min(totalFor(q), result.total)),
    };
    return { result: clamped, method: 'ai' };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'AI marking failed.';
    return { result: localResultFor(q, local), method: 'local-only', error: message };
  }
}

/**
 * Mark a whole paper (or practice set): every question is processed with local-first
 * marking and AI only where needed. Requests run with a small concurrency (default 2)
 * to stay gentle on the AI provider. Answers are keyed by question id. Results are
 * returned per question id; `onProgress` is called as each question finishes.
 */
export async function autoMarkPaper(
  questions: PaperQuestion[],
  answers: Record<string, string>,
  opts: AutoMarkPaperOptions = {},
): Promise<Record<string, AutoMarkOutcome>> {
  const outcomes: Record<string, AutoMarkOutcome> = {};
  if (questions.length === 0) return outcomes;
  const concurrency = Math.max(1, Math.min(4, Math.round(opts.concurrency || 2)));
  let next = 0;
  let done = 0;
  const run = async (): Promise<void> => {
    for (;;) {
      const index = next;
      next += 1;
      if (index >= questions.length) return;
      const q = questions[index];
      const board = opts.getBoard ? opts.getBoard(q) : opts.board;
      const outcome = await autoMarkQuestion(q, answers[q.id] || '', {
        aggressive: opts.aggressive,
        board,
        confidence: opts.confidence?.[q.id],
        matches: opts.matches?.[q.id],
        aiMark: opts.aiMark,
      });
      outcomes[q.id] = outcome;
      done += 1;
      opts.onProgress?.(done, questions.length, q, outcome);
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, questions.length) }, () => run()));
  return outcomes;
}

/** Small summary used by the UI after a whole-paper auto-mark run. */
export function summarizeAutoMark(outcomes: Record<string, AutoMarkOutcome>): { total: number; local: number; ai: number; localOnly: number; errors: string[] } {
  const list = Object.values(outcomes);
  return {
    total: list.length,
    local: list.filter((o) => o.method === 'local').length,
    ai: list.filter((o) => o.method === 'ai').length,
    localOnly: list.filter((o) => o.method === 'local-only').length,
    errors: list.map((o) => o.error || '').filter(Boolean),
  };
}
