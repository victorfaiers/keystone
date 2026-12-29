// Multiple-choice flashcards.
//
// Built-in cards can opt in to multiple choice with the tag "choice".
// Their front is the question, their back is the correct answer, and the first
// line of the explanation lists three wrong answers:
//
//   Wrong: wrong one | wrong two | wrong three
//   Why the right answer is right.
//
// The study overlay parses that line into four shuffled options, reveals the
// answer when one is picked, and hides the raw "Wrong:" line from students.

import type { Card } from './types';

export interface ChoiceQuestion {
  options: string[];
  correctIndex: number;
  /** The explanation with the "Wrong:" line removed. */
  why: string;
}

const WRONG_LINE = /^\s*Wrong:\s*(.+)$/i;
const cache = new Map<string, ChoiceQuestion | null>();

function hashText(text: string): number {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/** True when the card is a multiple-choice card. */
export function isChoiceCard(card: Pick<Card, 'tags'> | null | undefined): boolean {
  return Boolean(card && Array.isArray(card.tags) && card.tags.some((t) => String(t).toLowerCase() === 'choice'));
}

/** Remove the "Wrong: …" option line from an explanation. */
export function explanationWithoutChoices(explanation: string | null | undefined): string {
  if (!explanation) return '';
  const lines = explanation.split(/\r?\n/);
  if (lines.length > 0 && WRONG_LINE.test(lines[0])) {
    return lines.slice(1).join('\n').trim();
  }
  return explanation.trim();
}

/** Build the shuffled options for a multiple-choice card, or null for a normal card. */
export function choiceQuestion(card: Card | null | undefined): ChoiceQuestion | null {
  if (!card || !isChoiceCard(card)) return null;
  const key = `${card.id}:${hashText(`${card.front}|${card.back}|${card.explanation || ''}`)}`;
  const cached = cache.get(key);
  if (cached !== undefined) return cached;

  const firstLine = (card.explanation || '').split(/\r?\n/)[0] || '';
  const match = WRONG_LINE.exec(firstLine);
  const correct = (card.back || '').trim();
  if (!match || !correct) {
    cache.set(key, null);
    return null;
  }
  const wrongs = match[1]
    .split('|')
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 3);
  if (wrongs.length < 2) {
    cache.set(key, null);
    return null;
  }
  const seen = new Set<string>();
  const options: string[] = [];
  for (const option of [correct, ...wrongs]) {
    const folded = option.toLowerCase();
    if (!folded || seen.has(folded)) continue;
    seen.add(folded);
    options.push(option);
  }
  if (options.length < 2) {
    cache.set(key, null);
    return null;
  }
  // Deterministic shuffle, so options stay in the same place if the card is re-rendered.
  let seed = hashText(`${card.id}|${card.front}`);
  const next = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = options.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [options[i], options[j]] = [options[j], options[i]];
  }
  const question: ChoiceQuestion = {
    options,
    correctIndex: options.indexOf(correct),
    why: explanationWithoutChoices(card.explanation),
  };
  cache.set(key, question);
  return question;
}
