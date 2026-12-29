// Knowledge organiser tools that work offline:
//  - local sheet edits (the "Edit sheet" mode) layered over the built-in sheet
//  - automatic flashcard generation from a sheet
//  - Obsidian-ready Markdown notes
//  - plain-text and AI prompt builders used by the in-sheet AI panel
// Everything here is pure TypeScript so it works on web, Android and Windows.

import { KNOWLEDGE } from './data/ko';
import type { KoSection, KoSheet, KoTerm, KnowledgeEntry, ModelAnswer } from './data/schema';

// ---------------------------------------------------------------------------
// Local sheet edits
// ---------------------------------------------------------------------------

export interface KoEdit {
  title?: string;
  overview?: string;
  bigQuestion?: string;
  examTip?: string;
  /** Personal notes shown in a "My notes" panel on the sheet. */
  notes?: string;
  sections?: KoSection[];
  terms?: KoTerm[];
  updatedAt?: number;
}

const EDITS_KEY = 'keystone.ko.edits.v1';

function storageAvailable(): boolean {
  try {
    return typeof localStorage !== 'undefined';
  } catch {
    return false;
  }
}

let editsCache: Record<string, KoEdit> | null = null;

export function loadKoEdits(): Record<string, KoEdit> {
  if (editsCache) return editsCache;
  if (!storageAvailable()) return {};
  try {
    const parsed = JSON.parse(localStorage.getItem(EDITS_KEY) || '{}') as Record<string, KoEdit>;
    editsCache = parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    editsCache = {};
  }
  return editsCache || {};
}

export function getKoEdit(id: string): KoEdit | null {
  return loadKoEdits()[id] || null;
}

export function saveKoEdit(id: string, edit: KoEdit): void {
  if (!storageAvailable()) return;
  const all = { ...loadKoEdits(), [id]: { ...edit, updatedAt: Date.now() } };
  editsCache = all;
  try {
    localStorage.setItem(EDITS_KEY, JSON.stringify(all));
  } catch {
    /* storage full: keep the in-memory edit for this session */
  }
}

export function resetKoEdit(id: string): void {
  if (!storageAvailable()) return;
  const all = { ...loadKoEdits() };
  delete all[id];
  editsCache = all;
  try {
    localStorage.setItem(EDITS_KEY, JSON.stringify(all));
  } catch {
    /* ignore */
  }
}

/** Forget the cached edits, so a backup restore reads the restored data from storage. */
export function refreshKoEditsCache(): void {
  editsCache = null;
}

/** Apply the student's local edits on top of a bundled organiser. */
export function resolveEntry(entry: KnowledgeEntry): KnowledgeEntry {
  const edit = getKoEdit(entry.id);
  if (!edit) return entry;
  const sheet: KoSheet = {
    ...(entry.sheet || {}),
    ...(edit.overview ? { overview: edit.overview } : {}),
    ...(edit.bigQuestion ? { bigQuestion: edit.bigQuestion } : {}),
    ...(edit.sections && edit.sections.length ? { sections: edit.sections } : {}),
    ...(edit.terms && edit.terms.length ? { terms: edit.terms } : {}),
  };
  return {
    ...entry,
    title: edit.title?.trim() || entry.title,
    examTip: edit.examTip?.trim() || entry.examTip,
    sheet,
  };
}

/** Every organiser with the student's local edits applied. */
export function effectiveKnowledge(): KnowledgeEntry[] {
  return KNOWLEDGE.map(resolveEntry);
}

export function effectiveEntry(id: string): KnowledgeEntry | undefined {
  const base = KNOWLEDGE.find((e) => e.id === id);
  return base ? resolveEntry(base) : undefined;
}

/** True when the student has changed this organiser locally. */
export function hasKoEdit(id: string): boolean {
  return Boolean(getKoEdit(id));
}

/** Personal notes saved on the sheet (kept separate from the built-in content). */
export function koPersonalNotes(id: string): string {
  return getKoEdit(id)?.notes || '';
}

// ---------------------------------------------------------------------------
// Sheet helpers
// ---------------------------------------------------------------------------

/** The panels shown on the sheet: designed sections, or the key points as one panel. */
export function sheetSections(entry: KnowledgeEntry): KoSection[] {
  const designed = entry.sheet?.sections;
  if (designed && designed.length) return designed;
  const points = entry.keyPoints || [];
  if (points.length <= 6) return [{ heading: 'Must-know facts', icon: 'book-open', bullets: points }];
  const half = Math.ceil(points.length / 2);
  return [
    { heading: 'Must-know facts · 1', icon: 'book-open', bullets: points.slice(0, half) },
    { heading: 'Must-know facts · 2', icon: 'book-open', bullets: points.slice(half) },
  ];
}

/** Terms for the glossary panel: designed terms, or key words as quick chips. */
export function sheetTerms(entry: KnowledgeEntry): KoTerm[] {
  return entry.sheet?.terms || [];
}

/** All the facts on a sheet, for counting and progress. */
export function sheetFactCount(entry: KnowledgeEntry): number {
  return Math.max(entry.keyPoints.length, sheetSections(entry).reduce((n, s) => n + s.bullets.length, 0));
}

/** Plain-text version of a sheet, used for AI prompts and card explanations. */
export function sheetToText(entry: KnowledgeEntry): string {
  const sheet = entry.sheet || {};
  const lines: string[] = [];
  lines.push(`Knowledge organiser: ${entry.title} (${entry.topic})`);
  if (sheet.bigQuestion) lines.push(`Big question: ${sheet.bigQuestion}`);
  if (sheet.overview) lines.push(`Overview: ${sheet.overview}`);
  for (const section of sheetSections(entry)) {
    lines.push(`\n## ${section.heading}`);
    for (const bullet of section.bullets) lines.push(`- ${bullet}`);
  }
  if (entry.formulas?.length) lines.push(`\nEquations to learn:\n${entry.formulas.map((f) => `- ${f}`).join('\n')}`);
  if (sheet.terms?.length) lines.push(`\nKey terms:\n${sheet.terms.map((t) => `- ${t.term}: ${t.meaning}`).join('\n')}`);
  if (sheet.phrases?.length) lines.push(`\nSay it like an examiner:\n${sheet.phrases.map((p) => `- ${p}`).join('\n')}`);
  if (entry.examTip) lines.push(`\nExam tip: ${entry.examTip}`);
  if (sheet.mistakes?.length) lines.push(`\nCommon mistakes:\n${sheet.mistakes.map((m) => `- ${m}`).join('\n')}`);
  const notes = koPersonalNotes(entry.id);
  if (notes.trim()) lines.push(`\nMy notes:\n${notes.trim()}`);
  return lines.join('\n').trim();
}

/** Full keywords list (explicit keywords plus glossary terms). */
export function sheetKeywords(entry: KnowledgeEntry): string[] {
  const out: string[] = [];
  for (const word of entry.keywords || []) if (!out.some((w) => w.toLowerCase() === word.toLowerCase())) out.push(word);
  for (const term of entry.sheet?.terms || []) if (!out.some((w) => w.toLowerCase() === term.term.toLowerCase())) out.push(term.term);
  return out;
}

// ---------------------------------------------------------------------------
// Flashcards generated from a sheet
// ---------------------------------------------------------------------------

export interface GeneratedSheetCard {
  card_type: 'basic' | 'cloze';
  front: string;
  back: string;
  explanation: string;
}

const STOP_WORDS = new Set([
  'about', 'above', 'after', 'again', 'against', 'almost', 'along', 'already', 'although', 'always', 'among', 'another', 'because',
  'before', 'being', 'below', 'between', 'both', 'cannot', 'could', 'during', 'each', 'every', 'first', 'from', 'further', 'have',
  'having', 'here', 'into', 'itself', 'just', 'less', 'more', 'most', 'much', 'must', 'never', 'often', 'only', 'other', 'ought',
  'over', 'same', 'should', 'since', 'some', 'such', 'than', 'that', 'their', 'them', 'then', 'there', 'these', 'they', 'this',
  'those', 'through', 'under', 'until', 'very', 'were', 'what', 'when', 'where', 'which', 'while', 'with', 'within', 'without',
  'would', 'your', 'yours', 'which', 'using', 'used', 'makes', 'made', 'gives', 'given', 'called',
]);

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Meta words that make weak cloze answers, because they test the label and not the fact. */
const WEAK_CLOZE = new Set([
  'quotation', 'quotations', 'quote', 'quotes', 'context', 'form', 'structure', 'example', 'examples',
  'definition', 'meaning', 'topic', 'section', 'exam', 'exams', 'tip', 'tips', 'fact', 'facts', 'revision',
  'paper', 'question', 'questions', 'answer', 'answers', 'learn', 'remember', 'key', 'points', 'paragraph',
  'essay', 'evidence', 'point',
]);

/** Find the best word in a sentence to hide for a cloze card. */
function clozeTarget(sentence: string, keywords: string[]): string {
  const candidates = [...keywords].sort((a, b) => b.length - a.length);
  for (const keyword of candidates) {
    if (keyword.length < 3 || WEAK_CLOZE.has(keyword.toLowerCase())) continue;
    const pattern = new RegExp(`(^|[^A-Za-z0-9])(${escapeRegExp(keyword)})([^A-Za-z0-9]|$)`, 'i');
    const match = pattern.exec(sentence);
    if (match) return match[2];
  }
  const words = sentence.match(/[A-Za-z][A-Za-z-]{5,}/g) || [];
  const best = words
    .filter((w) => !STOP_WORDS.has(w.toLowerCase()) && !WEAK_CLOZE.has(w.toLowerCase()))
    .sort((a, b) => b.length - a.length)[0];
  return best || '';
}

export interface CardGenOptions {
  /** Indexes of the sheet panels to make cards from. Leave undefined for all panels. */
  sections?: number[];
  /** Include key-term cards (default true). */
  terms?: boolean;
  /** Include equation cards (default true). */
  formulas?: boolean;
}

/**
 * Build a flashcard pack from one organiser.
 *  - each key term becomes a Q&A card
 *  - each equation becomes a cloze card ("Complete: KE = {{c1::½ m v²}}")
 *  - each fact in the chosen panels (or the key points when there is no designed sheet) becomes a cloze card
 *    with the most important word hidden
 * `existingFronts` (lower-cased, trimmed) stops duplicates being added twice.
 */
export function cardsFromEntry(
  entry: KnowledgeEntry,
  existingFronts: Set<string> = new Set(),
  options: CardGenOptions = {},
): GeneratedSheetCard[] {
  const cards: GeneratedSheetCard[] = [];
  const seen = new Set(existingFronts);
  const add = (card: GeneratedSheetCard) => {
    const key = card.front.trim().toLowerCase();
    if (!key || seen.has(key)) return;
    seen.add(key);
    cards.push(card);
  };
  const source = `From the Keystone organiser “${entry.title}”.`;

  if (options.terms !== false) {
    for (const term of entry.sheet?.terms || []) {
      if (!term.term.trim() || !term.meaning.trim()) continue;
      add({
        card_type: 'basic',
        front: `What does “${term.term}” mean?`,
        back: term.meaning.trim(),
        explanation: source,
      });
    }
  }

  if (options.formulas !== false) {
    for (const formula of entry.formulas || []) {
      const eq = formula.indexOf('=');
      if (eq > 0) {
        const left = formula.slice(0, eq).trim();
        const right = formula.slice(eq + 1).trim();
        if (left && right && right.length <= 120) {
          add({
            card_type: 'cloze',
            front: `Complete the formula: ${left} = {{c1::${right}}}`,
            back: '',
            explanation: `${formula} ${source}`,
          });
        }
      }
    }
  }

  const keywords = sheetKeywords(entry);
  const panels = sheetSections(entry).filter((_, i) => !options.sections || options.sections.includes(i));
  const bullets = panels.flatMap((panel) => panel.bullets);
  for (const bullet of bullets) {
    // Lists of quotations or vocabulary are better learned whole, not as a cloze.
    if (/^(key\s+(quotations|quotes|terms|words|vocabulary)|quotation bank|vocabulary)\b/i.test(bullet.trim())) continue;
    const target = clozeTarget(bullet, keywords);
    if (!target) continue;
    const pattern = new RegExp(`(^|[^A-Za-z0-9])(${escapeRegExp(target)})(?=[^A-Za-z0-9]|$)`, 'i');
    if (!pattern.test(bullet)) continue;
    const front = bullet.replace(pattern, (match, before: string) => `${before}{{c1::${target}}}`);
    if (!front.includes('{{c1::')) continue;
    add({
      card_type: 'cloze',
      front,
      back: '',
      explanation: `Full fact: ${bullet}`,
    });
  }

  return cards;
}

// ---------------------------------------------------------------------------
// Obsidian note export
// ---------------------------------------------------------------------------

export interface ObsidianMeta {
  subjectLabel: string;
  board?: string;
  paperTitle?: string;
  /** Model answers linked to this sheet. */
  answers?: ModelAnswer[];
  /** Short subject name used in the Vault's unit-map note title, so the Obsidian link works. */
  unitMapTitle?: string;
}

function yamlString(value: string): string {
  return `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}

function slugTag(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** The note title used in the Vault and as the Obsidian file name. */
export function obsidianNoteTitle(entry: KnowledgeEntry, meta: ObsidianMeta): string {
  return `KO — ${meta.subjectLabel} — ${entry.title}`;
}

/** Build an Obsidian-ready Markdown note for one organiser. */
export function obsidianNote(entry: KnowledgeEntry, meta: ObsidianMeta): string {
  const sheet = entry.sheet || {};
  const subjectTag = slugTag(meta.subjectLabel || entry.subjectId);
  const lines: string[] = [];
  lines.push('---');
  lines.push(`title: ${yamlString(entry.title)}`);
  lines.push(`subject: ${yamlString(meta.subjectLabel)}`);
  if (meta.board) lines.push(`board: ${yamlString(meta.board)}`);
  if (meta.paperTitle) lines.push(`paper: ${yamlString(meta.paperTitle)}`);
  lines.push(`organiser_id: ${entry.id}`);
  lines.push(`tags: [keystone, knowledge-organiser, ${subjectTag}, keystone/${subjectTag}]`);
  lines.push('cssclasses: [keystone-ko]');
  lines.push('---');
  lines.push('');
  lines.push(`# ${entry.title}`);
  lines.push('');
  if (sheet.bigQuestion) {
    lines.push('> [!question] Big question');
    lines.push(`> ${sheet.bigQuestion}`);
    lines.push('');
  }
  if (sheet.overview) {
    lines.push(`**Big picture:** ${sheet.overview}`);
    lines.push('');
  }
  lines.push(`*${[meta.subjectLabel, meta.board, meta.paperTitle].filter(Boolean).join(' · ')}*`);
  lines.push('');
  lines.push(`Related: [[${meta.unitMapTitle || meta.subjectLabel} — unit map]]`);
  lines.push('');

  for (const section of sheetSections(entry)) {
    lines.push(`## ${section.heading}`);
    lines.push('');
    for (const bullet of section.bullets) lines.push(`- ${bullet}`);
    lines.push('');
  }

  if (sheet.terms?.length) {
    lines.push('## Key terms');
    lines.push('');
    lines.push('| Term | Meaning |');
    lines.push('| --- | --- |');
    for (const term of sheet.terms) lines.push(`| **${term.term.replace(/\|/g, '\\|')}** | ${term.meaning.replace(/\|/g, '\\|')} |`);
    lines.push('');
  }

  if (entry.formulas?.length) {
    lines.push('## Equations to learn');
    lines.push('');
    for (const formula of entry.formulas) lines.push(`- \`${formula}\``);
    lines.push('');
  }

  if (sheet.diagram) {
    lines.push(`## Visual: ${sheet.diagram.title}`);
    lines.push('');
    const d = sheet.diagram;
    if (d.kind === 'flow' || d.kind === 'cycle') {
      for (const [i, step] of d.steps.entries()) lines.push(`${i + 1}. **${step.label}**${step.note ? ` — ${step.note}` : ''}`);
    } else if (d.kind === 'timeline') {
      for (const ev of d.events) lines.push(`- **${ev.when}** — ${ev.what}`);
    } else if (d.kind === 'compare') {
      lines.push(`| ${d.leftLabel} | ${d.rightLabel} |`);
      lines.push('| --- | --- |');
      const rows = Math.max(d.left.length, d.right.length);
      for (let i = 0; i < rows; i += 1) lines.push(`| ${d.left[i] || ''} | ${d.right[i] || ''} |`);
    } else if (d.kind === 'layers') {
      for (const layer of [...d.layers].reverse()) lines.push(`- **${layer.label}**${layer.note ? ` — ${layer.note}` : ''}`);
    } else {
      for (const bar of d.bars) lines.push(`- **${bar.label}**: ${bar.value}${bar.hint ? ` (${bar.hint})` : ''}`);
    }
    if (d.note) lines.push(`\n*${d.note}*`);
    lines.push('');
  }

  if (sheet.phrases?.length) {
    lines.push('## Say it like an examiner');
    lines.push('');
    for (const phrase of sheet.phrases) lines.push(`- ${phrase}`);
    lines.push('');
  }

  if (entry.examTip) {
    lines.push('> [!tip] Exam tip');
    lines.push(`> ${entry.examTip}`);
    lines.push('');
  }

  if (sheet.mistakes?.length) {
    lines.push('> [!warning] Common mistakes');
    for (const mistake of sheet.mistakes) lines.push(`> - ${mistake}`);
    lines.push('');
  }

  const notes = koPersonalNotes(entry.id);
  if (notes.trim()) {
    lines.push('## My notes');
    lines.push('');
    lines.push(notes.trim());
    lines.push('');
  }

  if (meta.answers?.length) {
    lines.push('## Grade 9 model answers');
    lines.push('');
    for (const answer of meta.answers) lines.push(`- ${answer.title} — *${answer.gradeNote}*`);
    lines.push('');
  }

  if (sheet.sources?.length) {
    lines.push('## Sources to check');
    lines.push('');
    for (const source of sheet.sources) lines.push(`- [${source.label}](${source.url})${source.note ? ` — ${source.note}` : ''}`);
    lines.push('');
  }

  if (sheetKeywords(entry).length) {
    lines.push('## Key words');
    lines.push('');
    lines.push(sheetKeywords(entry).map((k) => `#keystone/${subjectTag}/${slugTag(k)}`).join(' '));
    lines.push('');
  }

  lines.push('---');
  lines.push(`*Keystone knowledge organiser · ${entry.id} · check against your exam board specification and class notes.*`);
  lines.push('');
  return lines.join('\n');
}

// ---------------------------------------------------------------------------
// AI prompts for the in-sheet tutor panel
// ---------------------------------------------------------------------------

export type KoAiKind = 'explain' | 'plan' | 'mark' | 'quiz';

export const KO_AI_SYSTEM =
  'You are Keystone, a calm, expert GCSE tutor. You help a UK student revise from one knowledge organiser sheet. ' +
  'Use the sheet content below as your main source of facts. If the student asks about something the sheet does not cover, say so briefly, then answer carefully with accurate GCSE-level knowledge. ' +
  'Be precise, encouraging and concise. Use British English. Never invent facts, dates, quotations or statistics.';

export function koAiPrompt(kind: KoAiKind, entry: KnowledgeEntry, blurt = ''): string {
  const sheet = sheetToText(entry);
  if (kind === 'explain') {
    return `Here is my knowledge organiser sheet:\n\n${sheet}\n\nExplain this sheet to me simply, in 6–10 short points, as if I have never studied it before. Start with the big picture, then give me the three ideas I must remember and one memory trick.`;
  }
  if (kind === 'plan') {
    return `Here is my knowledge organiser sheet:\n\n${sheet}\n\nGive me a Grade 9 exam answer plan for a question on this topic. Include: a one-sentence thesis, 3 or 4 paragraph points each with the exact quote/fact/method I should use, the context link (if it applies), and a model conclusion sentence. Keep it under 300 words.`;
  }
  if (kind === 'quiz') {
    return `Here is my knowledge organiser sheet:\n\n${sheet}\n\nQuiz me. Ask me one exam-style question at a time. Wait for my answer, then mark it strictly against the mark scheme and tell me exactly what I missed. Start with question 1 now.`;
  }
  return `Here is my knowledge organiser sheet:\n\n${sheet}\n\nI closed the sheet and wrote everything I could remember about this topic. Here is my recall:\n\n"""\n${blurt.trim() || '(I could not remember anything.)'}\n"""\n\nMark my recall like a strict but helpful GCSE examiner. List: (1) what I got right, (2) what I missed or got wrong with the correct facts, (3) the one thing I should revise first. Keep it under 200 words.`;
}
