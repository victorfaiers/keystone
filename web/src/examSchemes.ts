// Exam-board metadata and examiner marking rules used by the AI marking prompt.
//
// Keystone does NOT bundle official exam-board papers or mark schemes: those are
// copyright of AQA, Pearson Edexcel, OCR, Eduqas and WJEC and are only linked or
// uploaded by the student. There is no official machine-readable mark-scheme API,
// so this file holds (a) the public paper structure and marking conventions for
// the main subjects (checked December 2026) and (b) links to each board's official
// past-paper and mark-scheme pages. The actual mark scheme for a question always
// comes from the question data (built in, imported, or pasted by the student).

import { PAPER_SUBJECTS } from './data/paperSubjects';

export interface ExamPaperSection {
  name: string;
  marks?: number;
  note?: string;
}

export interface ExamPaperScheme {
  id: string;
  title: string;
  minutes?: number;
  marks?: number;
  sections: ExamPaperSection[];
}

export interface BoardInfo {
  /** Specification code when known (for example 8700, 1HI0, 8461). Empty when not verified. */
  spec: string;
  /** Short note about that board's version of this subject. */
  note: string;
  /** Official past papers and mark schemes page for this board and subject. */
  markSchemeUrl: string;
}

export interface ExamScheme {
  subjectId: string;
  /** Default board for this subject (the student's chosen board replaces it in schemeForSubject). */
  board: string;
  spec: string;
  qualification: string;
  papers: ExamPaperScheme[];
  /** Official past papers and mark schemes page for the chosen board. */
  markSchemeUrl: string;
  /** Examiner marking conventions summarised for the AI marker. */
  guidance: string;
  /** Level-of-response bands for essay and extended answers, when the board publishes them. */
  levelBands?: string;
  /** Other boards the student can pick; spec codes are only given where verified. */
  boards: Record<string, BoardInfo>;
}

// ----------------------------- official pages -----------------------------

export const BOARD_PAST_PAPER_URLS: Record<string, string> = {
  AQA: 'https://www.aqa.org.uk/find-past-papers-and-mark-schemes',
  Edexcel: 'https://qualifications.pearson.com/en/support/support-topics/exams/past-papers.html',
  OCR: 'https://www.ocr.org.uk/qualifications/past-paper-finder/',
  Eduqas: 'https://www.eduqas.co.uk/ed/home/past-papers-and-mark-schemes',
};

const AQA_8700_URL = 'https://www.aqa.org.uk/subjects/english/gcse/english-8700/assessment-resources';
const AQA_8702_URL = 'https://www.aqa.org.uk/subjects/english/gcse/english-literature-8702/assessment-resources';
const AQA_HISTORY_URL = 'https://www.aqa.org.uk/subjects/history/gcse/history-8145/assessment-resources';
const AQA_BIOLOGY_URL = 'https://www.aqa.org.uk/subjects/biology/gcse/biology-8461/assessment-resources';
const AQA_CHEMISTRY_URL = 'https://www.aqa.org.uk/subjects/chemistry/gcse/chemistry-8462/assessment-resources';
const AQA_PHYSICS_URL = 'https://www.aqa.org.uk/subjects/physics/gcse/physics-8463/assessment-resources';
const AQA_TRILOGY_URL = 'https://www.aqa.org.uk/subjects/science/gcse/science-8464/assessment-resources';
const AQA_MATHS_URL = 'https://www.aqa.org.uk/subjects/mathematics/gcse/mathematics-8300/assessment-resources';
const AQA_RS_URL = 'https://www.aqa.org.uk/subjects/religious-studies/gcse/religious-studies-a-8062/assessment-resources';

const EDEXCEL_HISTORY_URL = 'https://qualifications.pearson.com/en/qualifications/edexcel-gcses/history-2016.html';

const OCR_ENGLISH_LANG_URL = 'https://www.ocr.org.uk/qualifications/gcse/english-language-j351-from-2015/assessment';
const OCR_ENGLISH_LIT_URL = 'https://www.ocr.org.uk/qualifications/gcse/english-literature-j352-from-2015/assessment';
const OCR_HISTORY_A_URL = 'https://www.ocr.org.uk/qualifications/gcse/history-a-explaining-the-modern-world-j410-from-2016/assessment';
const OCR_HISTORY_B_URL = 'https://www.ocr.org.uk/qualifications/gcse/history-b-schools-history-project-j411-from-2016/assessment';
const OCR_MATHS_URL = 'https://www.ocr.org.uk/qualifications/gcse/mathematics-j560-from-2015/assessment';
const OCR_BIOLOGY_URL = 'https://www.ocr.org.uk/qualifications/gcse/gateway-science-suite-biology-a-j247-from-2016/assessment';

const EDUQAS_ENGLISH_LANG_URL = 'https://www.eduqas.co.uk/ed/qualifications/english-language-gcse/';
const EDUQAS_ENGLISH_LIT_URL = 'https://www.eduqas.co.uk/ed/qualifications/english-literature-gcse/';
const EDUQAS_HISTORY_URL = 'https://www.eduqas.co.uk/ed/qualifications/history-gcse/';

/** Normalise a board name typed by a student or stored in the profile. */
export function normaliseBoard(raw: string | null | undefined): string {
  const value = String(raw || '').trim().toLowerCase();
  if (!value) return '';
  if (value.includes('aqa')) return 'AQA';
  if (value.includes('edexcel') || value.includes('pearson')) return 'Edexcel';
  if (value.includes('ocr')) return 'OCR';
  if (value.includes('eduqas')) return 'Eduqas';
  if (value.includes('wjec')) return 'WJEC';
  if (value.includes('cambridge')) return 'OCR';
  return String(raw).trim();
}

/** Default exam boards from Broadwater School's curriculum subject pages (checked December 2026). */
export const SCHOOL_DEFAULT_BOARDS: Record<string, string> = {
  'english-language': 'AQA',
  'english-literature': 'AQA',
  'mathematics': 'Edexcel',
  'combined-science': 'AQA',
  'biology': 'AQA',
  'chemistry': 'AQA',
  'physics': 'AQA',
  'history': 'Edexcel',
  'geography': 'Edexcel',
  'sociology': 'AQA',
  'french': 'Edexcel',
  'spanish': 'Edexcel',
  'business': 'AQA',
  'music': 'Edexcel',
  'drama': 'AQA',
  'physical-education': 'AQA',
  'food-prep-nutrition': 'AQA',
  'art-fine-art': 'WJEC Eduqas',
  'art-graphic-communication': 'WJEC Eduqas',
  'art-3d-design': 'WJEC Eduqas',
  'cambridge-national-it': 'OCR',
  'cambridge-national-sport-science': 'OCR',
};

/** The school's default exam board for a subject, or '' when there is no default. */
export function defaultBoardFor(subjectId: string): string {
  return SCHOOL_DEFAULT_BOARDS[subjectId] || '';
}

/** Official past papers and mark schemes page for a board. */
export function boardPastPaperUrl(board: string): string {
  const key = normaliseBoard(board);
  return BOARD_PAST_PAPER_URLS[key] || BOARD_PAST_PAPER_URLS.AQA;
}

// ----------------------------- shared guidance -----------------------------

/** Rules that apply to every GCSE mark scheme. */
export const GENERIC_MARKING_GUIDANCE = [
  'Use ONLY the supplied question and mark scheme. Do not add facts or mark points from memory.',
  'Award each mark-scheme point separately, with the exact point index. Awarded marks must be a whole number from 0 to that point\'s mark value.',
  'Be strict but fair, like a real examiner: no benefit of the doubt, but credit correct alternative wording, synonyms, numbers with units and phonetically plausible spellings unless the mark scheme says "do not accept".',
  'Never award a point for vague, contradictory or unsupported wording. A correct final answer earns credit even if the wording differs from the scheme.',
  'If the mark scheme uses alternatives separated by "/" or "or", any one acceptable alternative earns the point.',
  'Do not deduct marks for spelling, punctuation or grammar unless the question or mark scheme awards SPaG marks.',
  'The total must equal the sum of awarded marks and must never exceed the maximum. The grade is indicative (GCSE 9-1) from the percentage: 90%+ grade 9, 80%+ grade 8, 70%+ grade 7, 60%+ grade 6, 50%+ grade 5, 40%+ grade 4, 30%+ grade 3, 20%+ grade 2, else grade 1.',
].join('\n');

const SCIENCE_GUIDANCE = [
  'AQA GCSE Science mark scheme conventions:',
  '- Mark against each credit-worthy point only. "Any two from" means each listed point can earn one mark. "or" or a solidus (/) separates acceptable alternatives. Bold words are required. Brackets contain non-essential sense information, not extra requirements. "Do not accept" means no mark if that answer is given.',
  '- Follow the allow / ignore instructions. Ignore irrelevant or insufficient answers, unless they contradict a correct point: in list questions right + wrong = wrong. Neutral answers (marked *) are not penalised.',
  '- Accept phonetic spellings unless the word could be confused with another technical term. "It" earns credit only when the referent is clear.',
  '- Error carried forward (ecf) applies between parts of a calculation and within a calculation: an earlier slip is penalised once, and later correct steps still earn marks.',
  '- Calculations: award marks for correct working stages and for a correct final answer with no working. A correct final answer from wrong working does not earn full marks. Allow correct symbols, equations and values with or without units where the scheme allows.',
  '- Extended-response (level of response) questions are marked best-fit using the levels in the mark scheme (usually 2 marks per level: 3 levels for 6 marks). Indicative content is a guide, not a checklist; credit a sustained line of reasoning. Pick the level that fits the whole answer, then a mark inside it.',
  '- Multiple choice and single-word questions: only the mark-scheme answer earns the mark. No benefit of the doubt.',
].join('\n');

const MATHS_GUIDANCE = [
  'GCSE Maths mark scheme conventions (AQA, Edexcel, OCR):',
  '- M1 = method mark: a correct method that could lead to the answer (a correct calculation, or a value that implies the calculation).',
  '- A1 = accuracy mark: usually awarded after a correct method, for the correct value. It can be implied when the method is not required to be seen.',
  '- B1 = independent mark: a correct value, reading from a graph, a stated unit or a correct statement that needs no method.',
  '- ft = follow through: a later mark can still be earned after an earlier error, unless the mark scheme says the mark is dependent (dep). Penalise an arithmetic slip once only.',
  '- oe = or equivalent; SC = special case for a common misreading with some mathematical worth; [a, b] / [a, b) = accepted ranges. Do not penalise rounding unless the question states the accuracy.',
  '- A correct final answer earns full marks when working is not requested. Once a correct answer is seen, ignore further working unless it contradicts the answer.',
  '- If working is required and the final answer is correct from wrong working, the accuracy marks may be earned but the missing method marks are not.',
  '- For "show that" or "prove" questions every step in the scheme must be evidenced; a correct answer without the required steps is not full marks.',
].join('\n');

const ENGLISH_LANG_BANDS = [
  'AQA GCSE English Language 8700 levels:',
  '- Reading Q2-Q4 are marked with four levels: Level 4 Perceptive, detailed; Level 3 Clear, relevant; Level 2 Some, attempts; Level 1 Simple, limited. Match the whole answer up the ladder: one skills descriptor at a level is enough to enter that level, then place the mark inside the band.',
  '- 8-mark questions (P1 Q2, P1 Q3, P2 Q2): L4 7-8, L3 5-6, L2 3-4, L1 1-2.',
  '- 12-mark question (P2 Q3): L4 10-12, L3 7-9, L2 4-6, L1 1-3.',
  '- 16-mark question (P2 Q4): L4 13-16, L3 9-12, L2 5-8, L1 1-4.',
  '- 20-mark question (P1 Q4): L4 16-20, L3 11-15, L2 6-10, L1 1-5.',
  '- P1 Q1 and P2 Q1 are right/wrong (1 mark per correct point); from 2026 P1 Q1 is four 1-mark multiple-choice questions. No levels.',
  '- Writing Q5 (40 marks = 24 AO5 + 16 AO6) is marked in two parts. AO5 content and organisation: L4 19-24, L3 13-18, L2 7-12, L1 1-6. AO6 technical accuracy (vocabulary, sentence structure, spelling, punctuation): L4 13-16, L3 9-12, L2 5-8, L1 1-4. Award 0 for nothing to reward.',
  '- Caps: P2 Q2 that uses only one text is capped (L1 maximum 1 mark, L2 maximum 3 marks). P2 Q4 needs both texts for Level 3 or above (one text only: L1 maximum 2, L2 maximum 6). P1 Q4 material outside the given lines is limited to L1/L2.',
  '- For reading questions, answers must be rooted in the text: credit precise quotations or close paraphrase, not unsupported general knowledge.',
].join('\n');

const ENGLISH_LIT_BANDS = [
  'AQA GCSE English Literature 8702 levels:',
  '- 30-mark essay questions (Shakespeare, 19th-century novel, modern text, poetry anthology comparison) have AO1 12, AO2 12, AO3 6 and use six levels: L1 1-5, L2 6-10, L3 11-15, L4 16-20, L5 21-25, L6 26-30. Choose the best-fit level from the descriptors for the whole answer, then a mark inside that level.',
  '- AO4 (SPaG) is marked separately on Section A only (Shakespeare on Paper 1, modern text on Paper 2): 4 marks, with the top performance descriptor worth 4 marks. Award it separately from the essay.',
  '- Unseen poetry: the 24-mark analysis uses the six-level scale; the 8-mark comparison of the two poems uses the levels in the question\'s mark scheme. AO3 is not assessed on unseen poetry.',
  '- Level descriptors reward a conceptual, thesis-led argument with precise references, analysis of the writer\'s methods and effects, and contextual understanding where AO3 applies. Do not reward plot narration or feature-spotting with unsupported opinions.',
].join('\n');

const HISTORY_GUIDANCE = [
  'Edexcel GCSE History 1HI0 mark scheme conventions (2025/2026 model, first examined June 2025):',
  '- Questions are marked with level descriptors plus indicative content. Choose the best-fit level for the whole answer (do not count facts), then place the mark inside that level. You must meet the level descriptors; never award a mark in a level the answer does not reach.',
  '- Use the indicative content as a guide, not a checklist. Credit other valid points and accurate specific own knowledge.',
  '- Paper 1 (1h20, 52 marks): Section A 1(a) and 1(b) describe one feature (2 marks each, AO1); 2(a) "How useful are Sources A and B for an enquiry into...?" (8, AO3: content, provenance, tone, purpose, reliability and usefulness); 2(b) follow up an enquiry (4, AO3). Section B 3 similarity/difference (4); 4 "Explain why..." (12); 5 or 6 "How far do you agree?" (16 + 4 SPaG).',
  '- Paper 2 (1h50, 64 marks): Period study (Booklet P) 1(a) and 1(b) explain two consequences (4 each); 2 write a narrative account analysing... (8: three linked events with cause and consequence); 3 explain the importance of... two of three (16, AO1/AO2). British depth study (Booklet B) 1(a) and 1(b) describe one feature (2 each); 2 "Explain why..." (12); 3 or 4 "How far do you agree?" (16). No SPaG on Paper 2.',
  '- Paper 3 (1h30, 52 marks): Section A Q1 give two inferences from Source A (4, AO3); 2(a) or 2(b) "Explain why..." (12: AO1 6 / AO2 6). Section B 3(a) usefulness of Sources B and C (8, AO3); 3(b) what is the difference between the two interpretations (4, AO4); 3(c) why do the interpretations differ (4, AO4); 3(d) "How far do you agree with Interpretation 2...?" (16 + 4 SPaG, AO4).',
  '- SPaG (4 marks) applies only on the questions that carry it (Paper 1 Q5/6 and Paper 3 Q3(d)); award it separately using the SPaG performance descriptors.',
  '- Source utility: reward evaluation of content AND provenance/tone/purpose/reliability, and a judgement about usefulness for the specific enquiry. Interpretation questions: focus on how far the interpretation is supported by the evidence and own knowledge, not just describing it. Narrative accounts must link events in sequence with cause and consequence.',
].join('\n');

const GENERIC_HISTORY_BOARDS: Record<string, BoardInfo> = {
  Edexcel: { spec: '1HI0', note: 'GCSE History (9-1) 1HI0 — 3 papers. Papers from the last 12 months are teacher-only.', markSchemeUrl: EDEXCEL_HISTORY_URL },
  AQA: { spec: '8145', note: 'GCSE History 8145 — paper titles and sections differ from Edexcel; check your board\'s mark scheme.', markSchemeUrl: AQA_HISTORY_URL },
  OCR: { spec: 'J410 / J411', note: 'OCR History A (Explaining the modern world) J410 or History B (Schools History Project) J411.', markSchemeUrl: OCR_HISTORY_A_URL },
  Eduqas: { spec: '', note: 'Eduqas GCSE History — components differ from Edexcel; check your board\'s mark scheme.', markSchemeUrl: EDUQAS_HISTORY_URL },
};

// ----------------------------- subject schemes -----------------------------

const SCHEMES: Record<string, ExamScheme> = {
  'english-language': {
    subjectId: 'english-language',
    board: 'AQA',
    spec: '8700',
    qualification: 'GCSE',
    papers: [
      {
        id: 'english-language-p1',
        title: 'Paper 1: Explorations in Creative Reading and Writing',
        minutes: 105,
        marks: 80,
        sections: [
          { name: 'Section A: Reading', marks: 40, note: 'Q1 (4, AO1); Q2 (8, AO2 language); Q3 (8, AO2 structure); Q4 (20, AO4 evaluation). 2026: P1 Q1 is four 1-mark multiple-choice questions.' },
          { name: 'Section B: Writing', marks: 40, note: 'Q5 descriptive or narrative writing (40 = 24 AO5 content/organisation + 16 AO6 technical accuracy).' },
        ],
      },
      {
        id: 'english-language-p2',
        title: 'Paper 2: Writers\' Viewpoints and Perspectives',
        minutes: 105,
        marks: 80,
        sections: [
          { name: 'Section A: Reading', marks: 40, note: 'Q1 (4, AO1); Q2 (8, AO1 synthesis); Q3 (12, AO2 language); Q4 (16, AO3 comparison of viewpoints and methods).' },
          { name: 'Section B: Writing', marks: 40, note: 'Q5 writing to present a viewpoint (40 = 24 AO5 + 16 AO6).' },
        ],
      },
    ],
    markSchemeUrl: AQA_8700_URL,
    guidance: [
      'AQA GCSE English Language 8700 marking:',
      '- Q1 (both papers): 1 mark per correct point. From 2026 Paper 1 Q1 is four 1-mark multiple-choice questions; award each correct option only.',
      '- Reading analysis and evaluation questions (Q2-Q4) use level-of-response descriptors. Credit precise textual evidence, subject terminology used accurately, and analysis of the effect on the reader. Evaluation (P1 Q4) needs a critical judgement supported by the text; comparison (P2 Q4) must compare both texts and their methods and viewpoints.',
      '- P2 synthesis (Q2) must draw on both texts; a one-text answer is capped as stated in the bands.',
      '- Writing Q5 is marked on AO5 (content, organisation, sentence variety, vocabulary, register) and AO6 (spelling, punctuation, grammar, sentence structure) separately. Content and organisation matter most; do not reward memorised or irrelevant writing.',
      '- Zero marks where there is nothing to reward. Never inflate a level: the descriptors at the chosen level must actually be met.',
    ].join('\n'),
    levelBands: ENGLISH_LANG_BANDS,
    boards: {
      AQA: { spec: '8700', note: 'AQA GCSE English Language 8700 — Paper 1 and Paper 2, 80 marks each.', markSchemeUrl: AQA_8700_URL },
      Edexcel: { spec: '1EN0', note: 'Edexcel GCSE English Language 1EN0 — Paper 1 and Paper 2 structure differs from AQA; use the question\'s mark scheme.', markSchemeUrl: BOARD_PAST_PAPER_URLS.Edexcel },
      OCR: { spec: 'J351', note: 'OCR GCSE English Language J351 — two papers, different question layout; use the question\'s mark scheme.', markSchemeUrl: OCR_ENGLISH_LANG_URL },
      Eduqas: { spec: '', note: 'Eduqas GCSE English Language — Component 1 and Component 2; use the question\'s mark scheme.', markSchemeUrl: EDUQAS_ENGLISH_LANG_URL },
    },
  },
  'english-literature': {
    subjectId: 'english-literature',
    board: 'AQA',
    spec: '8702',
    qualification: 'GCSE',
    papers: [
      {
        id: 'english-literature-p1',
        title: 'Paper 1: Shakespeare and the 19th-century novel',
        minutes: 105,
        marks: 64,
        sections: [
          { name: 'Section A: Shakespeare', marks: 34, note: 'One question on the extract and the whole play: 30 marks (AO1 12, AO2 12, AO3 6) + 4 marks AO4 (SPaG).' },
          { name: 'Section B: The 19th-century novel', marks: 30, note: 'One question on an extract and the whole novel: 30 marks (AO1 12, AO2 12, AO3 6).' },
        ],
      },
      {
        id: 'english-literature-p2',
        title: 'Paper 2: Modern texts and poetry',
        minutes: 135,
        marks: 96,
        sections: [
          { name: 'Section A: Modern prose or drama', marks: 34, note: 'One essay from a choice of two: 30 marks + 4 marks AO4 (SPaG).' },
          { name: 'Section B: Poetry anthology', marks: 30, note: 'One comparison of a named poem and another from the anthology: 30 marks.' },
          { name: 'Section C: Unseen poetry', marks: 32, note: '24-mark analysis of one unseen poem + 8-mark comparison of two unseen poems.' },
        ],
      },
    ],
    markSchemeUrl: AQA_8702_URL,
    guidance: [
      'AQA GCSE English Literature 8702 marking:',
      '- 30-mark essays are marked on AO1 (response, argument, references), AO2 (analysis of language, form and structure) and AO3 (context where relevant), then AO4 SPaG separately on Section A only.',
      '- Reward a clear, conceptual line of argument, precise references to the text, and analysis of how the writer\'s methods create meaning. Do not reward plot retelling or feature-spotting with no explanation.',
      '- For extract questions (Shakespeare, 19th-century novel) the answer must connect the extract to the whole text: credit both extract analysis and whole-text knowledge.',
      '- AO3 context must be integrated into the argument; do not award AO3 for a bolted-on final paragraph of irrelevant historical facts.',
      '- Poetry comparison must compare both poems and their methods; unseen poetry questions must stay rooted in the unseen poem(s).',
      '- Never inflate: the level descriptors must be met before a mark in that level is awarded.',
    ].join('\n'),
    levelBands: ENGLISH_LIT_BANDS,
    boards: {
      AQA: { spec: '8702', note: 'AQA GCSE English Literature 8702 — Paper 1 (64 marks) and Paper 2 (96 marks).', markSchemeUrl: AQA_8702_URL },
      Edexcel: { spec: '1ET0', note: 'Edexcel GCSE English Literature 1ET0 — paper layout differs from AQA; use the question\'s mark scheme.', markSchemeUrl: BOARD_PAST_PAPER_URLS.Edexcel },
      OCR: { spec: 'J352', note: 'OCR GCSE English Literature J352 — paper layout differs from AQA; use the question\'s mark scheme.', markSchemeUrl: OCR_ENGLISH_LIT_URL },
      Eduqas: { spec: '', note: 'Eduqas GCSE English Literature — Component 1 and Component 2; use the question\'s mark scheme.', markSchemeUrl: EDUQAS_ENGLISH_LIT_URL },
    },
  },
  history: {
    subjectId: 'history',
    board: 'Edexcel',
    spec: '1HI0',
    qualification: 'GCSE',
    papers: [
      {
        id: 'history-p1',
        title: 'Paper 1: Thematic study and historic environment (Medicine in Britain + Western Front)',
        minutes: 80,
        marks: 52,
        sections: [
          { name: 'Section A: 1(a) 2, 1(b) 2, 2(a) 8 (source utility), 2(b) 4 (follow-up enquiry)' },
          { name: 'Section B: 3 similarity/difference 4, 4 "Explain why..." 12, 5 or 6 "How far do you agree?" 16 + 4 SPaG' },
        ],
      },
      {
        id: 'history-p2',
        title: 'Paper 2: Period study (Cold War) and British depth study (Henry VIII and his ministers)',
        minutes: 110,
        marks: 64,
        sections: [
          { name: 'Booklet P: 1(a) 4, 1(b) 4 (consequences), 2 narrative account 8, 3 importance 16' },
          { name: 'Booklet B: 1(a) 2, 1(b) 2 (describe one feature), 2 "Explain why..." 12, 3 or 4 "How far do you agree?" 16' },
        ],
      },
      {
        id: 'history-p3',
        title: 'Paper 3: Modern depth study (Weimar and Nazi Germany, 1918-1939)',
        minutes: 90,
        marks: 52,
        sections: [
          { name: 'Section A: Q1 two inferences 4, Q2(a) or 2(b) "Explain why..." 12 (AO1 6 / AO2 6)' },
          { name: 'Section B: 3(a) source usefulness 8, 3(b) difference between interpretations 4, 3(c) why interpretations differ 4, 3(d) "How far do you agree with Interpretation 2?" 16 + 4 SPaG' },
        ],
      },
    ],
    markSchemeUrl: EDEXCEL_HISTORY_URL,
    guidance: HISTORY_GUIDANCE,
    boards: GENERIC_HISTORY_BOARDS,
  },
  biology: {
    subjectId: 'biology',
    board: 'AQA',
    spec: '8461',
    qualification: 'GCSE',
    papers: [
      {
        id: 'biology-p1',
        title: 'Paper 1: Topics 1-4',
        minutes: 105,
        marks: 100,
        sections: [
          { name: 'Topic 1 Cell biology' },
          { name: 'Topic 2 Organisation' },
          { name: 'Topic 3 Infection and response' },
          { name: 'Topic 4 Bioenergetics' },
        ],
      },
      {
        id: 'biology-p2',
        title: 'Paper 2: Topics 5-7',
        minutes: 105,
        marks: 100,
        sections: [
          { name: 'Topic 5 Homeostasis and response' },
          { name: 'Topic 6 Inheritance, variation and evolution' },
          { name: 'Topic 7 Ecology' },
        ],
      },
    ],
    markSchemeUrl: AQA_BIOLOGY_URL,
    guidance: SCIENCE_GUIDANCE + '\n- Biology specifics: accept correct named examples where the scheme allows; both Foundation and Higher tier questions may appear on the same paper, so answer the tier the student sits.',
    boards: {
      AQA: { spec: '8461', note: 'AQA GCSE Biology 8461 — two papers of 1h45, 100 marks each, Foundation or Higher.', markSchemeUrl: AQA_BIOLOGY_URL },
      Edexcel: { spec: '1BI0', note: 'Edexcel GCSE Biology 1BI0 — two papers of 1h45, 100 marks each.', markSchemeUrl: BOARD_PAST_PAPER_URLS.Edexcel },
      OCR: { spec: 'J247', note: 'OCR Gateway GCSE Biology A J247 — check your board\'s paper structure.', markSchemeUrl: OCR_BIOLOGY_URL },
      Eduqas: { spec: '', note: 'Eduqas GCSE Biology — check your board\'s paper structure and mark scheme.', markSchemeUrl: BOARD_PAST_PAPER_URLS.Eduqas },
    },
  },
  chemistry: {
    subjectId: 'chemistry',
    board: 'AQA',
    spec: '8462',
    qualification: 'GCSE',
    papers: [
      {
        id: 'chemistry-p1',
        title: 'Paper 1: Topics 1-5',
        minutes: 105,
        marks: 100,
        sections: [
          { name: 'Topic 1 Atomic structure and the periodic table' },
          { name: 'Topic 2 Bonding, structure and the properties of matter' },
          { name: 'Topic 3 Quantitative chemistry' },
          { name: 'Topic 4 Chemical changes' },
          { name: 'Topic 5 Energy changes' },
        ],
      },
      {
        id: 'chemistry-p2',
        title: 'Paper 2: Topics 6-10',
        minutes: 105,
        marks: 100,
        sections: [
          { name: 'Topic 6 The rate and extent of chemical change' },
          { name: 'Topic 7 Organic chemistry' },
          { name: 'Topic 8 Chemical analysis' },
          { name: 'Topic 9 Chemistry of the atmosphere' },
          { name: 'Topic 10 Using resources' },
        ],
      },
    ],
    markSchemeUrl: AQA_CHEMISTRY_URL,
    guidance: SCIENCE_GUIDANCE + '\n- Chemistry specifics: allow correct balanced equations with the required state symbols only when the scheme asks for them; accept correct units and ignore units where the scheme does not require them. Follow ecf for calculations such as moles, concentrations and bond energies.',
    boards: {
      AQA: { spec: '8462', note: 'AQA GCSE Chemistry 8462 — two papers of 1h45, 100 marks each, Foundation or Higher.', markSchemeUrl: AQA_CHEMISTRY_URL },
      Edexcel: { spec: '1CH0', note: 'Edexcel GCSE Chemistry 1CH0 — two papers of 1h45, 100 marks each.', markSchemeUrl: BOARD_PAST_PAPER_URLS.Edexcel },
      OCR: { spec: '', note: 'OCR Gateway GCSE Chemistry — check your board\'s paper structure.', markSchemeUrl: BOARD_PAST_PAPER_URLS.OCR },
      Eduqas: { spec: '', note: 'Eduqas GCSE Chemistry — check your board\'s paper structure and mark scheme.', markSchemeUrl: BOARD_PAST_PAPER_URLS.Eduqas },
    },
  },
  physics: {
    subjectId: 'physics',
    board: 'AQA',
    spec: '8463',
    qualification: 'GCSE',
    papers: [
      {
        id: 'physics-p1',
        title: 'Paper 1: Topics 1-4',
        minutes: 105,
        marks: 100,
        sections: [
          { name: 'Topic 1 Energy' },
          { name: 'Topic 2 Electricity' },
          { name: 'Topic 3 Particle model of matter' },
          { name: 'Topic 4 Atomic structure' },
        ],
      },
      {
        id: 'physics-p2',
        title: 'Paper 2: Topics 5-8',
        minutes: 105,
        marks: 100,
        sections: [
          { name: 'Topic 5 Forces' },
          { name: 'Topic 6 Waves' },
          { name: 'Topic 7 Magnetism and electromagnetism' },
          { name: 'Topic 8 Space physics' },
        ],
      },
    ],
    markSchemeUrl: AQA_PHYSICS_URL,
    guidance: SCIENCE_GUIDANCE + '\n- Physics specifics: accept correct unit with the value; if the answer line gives the unit, ignore a repeated unit. Follow ecf for calculations. Credit a correct equation or correct substitution even if the final arithmetic is wrong, as the scheme allows.',
    boards: {
      AQA: { spec: '8463', note: 'AQA GCSE Physics 8463 — two papers of 1h45, 100 marks each, Foundation or Higher.', markSchemeUrl: AQA_PHYSICS_URL },
      Edexcel: { spec: '1PH0', note: 'Edexcel GCSE Physics 1PH0 — two papers of 1h45, 100 marks each.', markSchemeUrl: BOARD_PAST_PAPER_URLS.Edexcel },
      OCR: { spec: '', note: 'OCR Gateway GCSE Physics — check your board\'s paper structure.', markSchemeUrl: BOARD_PAST_PAPER_URLS.OCR },
      Eduqas: { spec: '', note: 'Eduqas GCSE Physics — check your board\'s paper structure and mark scheme.', markSchemeUrl: BOARD_PAST_PAPER_URLS.Eduqas },
    },
  },
  'combined-science': {
    subjectId: 'combined-science',
    board: 'AQA',
    spec: '8464',
    qualification: 'GCSE',
    papers: [
      {
        id: 'biology-p1',
        title: 'Trilogy Biology Paper 1',
        minutes: 75,
        marks: 70,
        sections: [{ name: 'Cell biology; Organisation; Infection and response; Bioenergetics' }],
      },
      {
        id: 'biology-p2',
        title: 'Trilogy Biology Paper 2',
        minutes: 75,
        marks: 70,
        sections: [{ name: 'Homeostasis and response; Inheritance, variation and evolution; Ecology' }],
      },
      {
        id: 'chemistry-p1',
        title: 'Trilogy Chemistry Paper 1',
        minutes: 75,
        marks: 70,
        sections: [{ name: 'Atomic structure and the periodic table; Bonding, structure and properties of matter; Quantitative chemistry; Chemical changes; Energy changes' }],
      },
      {
        id: 'chemistry-p2',
        title: 'Trilogy Chemistry Paper 2',
        minutes: 75,
        marks: 70,
        sections: [{ name: 'The rate and extent of chemical change; Organic chemistry; Chemical analysis; Chemistry of the atmosphere; Using resources' }],
      },
      {
        id: 'physics-p1',
        title: 'Trilogy Physics Paper 1',
        minutes: 75,
        marks: 70,
        sections: [{ name: 'Energy; Electricity; Particle model of matter; Atomic structure' }],
      },
      {
        id: 'physics-p2',
        title: 'Trilogy Physics Paper 2',
        minutes: 75,
        marks: 70,
        sections: [{ name: 'Forces; Waves; Magnetism and electromagnetism (no Space physics in Trilogy)' }],
      },
    ],
    markSchemeUrl: AQA_TRILOGY_URL,
    guidance: SCIENCE_GUIDANCE + '\n- Combined Science Trilogy papers are 1h15 and 70 marks each; the same mark-scheme conventions apply. Content is the combined-science subset: no separate-science-only topics.',
    boards: {
      AQA: { spec: '8464', note: 'AQA GCSE Combined Science: Trilogy 8464 — six papers of 1h15, 70 marks each.', markSchemeUrl: AQA_TRILOGY_URL },
      Edexcel: { spec: '', note: 'Edexcel GCSE Combined Science — check your board\'s paper structure.', markSchemeUrl: BOARD_PAST_PAPER_URLS.Edexcel },
      OCR: { spec: '', note: 'OCR GCSE Combined Science — check your board\'s paper structure.', markSchemeUrl: BOARD_PAST_PAPER_URLS.OCR },
      Eduqas: { spec: '', note: 'Eduqas GCSE Combined Science — check your board\'s paper structure.', markSchemeUrl: BOARD_PAST_PAPER_URLS.Eduqas },
    },
  },
  mathematics: {
    subjectId: 'mathematics',
    board: 'Edexcel',
    spec: '1MA1',
    qualification: 'GCSE',
    papers: [
      { id: 'mathematics-p1', title: 'Paper 1 (non-calculator)', minutes: 90, marks: 80, sections: [{ name: 'Any part of the specification may be assessed.' }] },
      { id: 'mathematics-p2', title: 'Paper 2 (calculator)', minutes: 90, marks: 80, sections: [{ name: 'Any part of the specification may be assessed.' }] },
      { id: 'mathematics-p3', title: 'Paper 3 (calculator)', minutes: 90, marks: 80, sections: [{ name: 'Any part of the specification may be assessed.' }] },
    ],
    markSchemeUrl: BOARD_PAST_PAPER_URLS.Edexcel,
    guidance: MATHS_GUIDANCE,
    boards: {
      Edexcel: { spec: '1MA1', note: 'Edexcel GCSE Mathematics 1MA1 — three papers of 1h30, 80 marks; Paper 1 non-calculator.', markSchemeUrl: BOARD_PAST_PAPER_URLS.Edexcel },
      AQA: { spec: '8300', note: 'AQA GCSE Mathematics 8300 — three papers of 1h30, 80 marks; Paper 1 non-calculator.', markSchemeUrl: AQA_MATHS_URL },
      OCR: { spec: 'J560', note: 'OCR GCSE Mathematics J560 — three papers; Paper 1 (Foundation) or Paper 1 (Higher) is non-calculator.', markSchemeUrl: OCR_MATHS_URL },
      Eduqas: { spec: '', note: 'Eduqas GCSE Mathematics — check your board\'s paper structure.', markSchemeUrl: BOARD_PAST_PAPER_URLS.Eduqas },
    },
  },
  spanish: {
    subjectId: 'spanish',
    board: 'Edexcel',
    spec: '1SP1',
    qualification: 'GCSE',
    papers: [
      { id: 'spanish-p1', title: 'Themes and grammar (exam-style practice)', sections: [] },
    ],
    markSchemeUrl: BOARD_PAST_PAPER_URLS.Edexcel,
    guidance: [
      'GCSE Spanish marking:',
      '- Award marks for accurate, comprehensible communication and for correct grammar and vocabulary at the level of the mark scheme.',
      '- For translation, accept equivalent wording; do not penalise minor errors that do not change meaning, but follow the scheme\'s mark points for required words.',
      '- For writing and speaking-style answers, credit variety of vocabulary and tenses, accurate verb endings and clear structure.',
    ].join('\n'),
    boards: {
      Edexcel: { spec: '1SP1', note: 'Edexcel GCSE Spanish (2024) 1SP1 — papers from the last 12 months are teacher-only.', markSchemeUrl: BOARD_PAST_PAPER_URLS.Edexcel },
      AQA: { spec: '8698', note: 'AQA GCSE Spanish 8698 — paper layout differs; use the question\'s mark scheme.', markSchemeUrl: BOARD_PAST_PAPER_URLS.AQA },
      OCR: { spec: '', note: 'OCR GCSE Spanish — paper layout differs; use the question\'s mark scheme.', markSchemeUrl: BOARD_PAST_PAPER_URLS.OCR },
      Eduqas: { spec: '', note: 'Eduqas GCSE Spanish — paper layout differs; use the question\'s mark scheme.', markSchemeUrl: BOARD_PAST_PAPER_URLS.Eduqas },
    },
  },
  'cambridge-national-it': {
    subjectId: 'cambridge-national-it',
    board: 'OCR',
    spec: 'J836',
    qualification: 'Cambridge National',
    papers: [
      { id: 'cambridge-national-it-p1', title: 'R050 Exam (written paper)', sections: [] },
      { id: 'cambridge-national-it-p2', title: 'R060 Spreadsheets (set assignment)', sections: [] },
      { id: 'cambridge-national-it-p3', title: 'R070 Augmented Reality (set assignment)', sections: [] },
    ],
    markSchemeUrl: BOARD_PAST_PAPER_URLS.OCR,
    guidance: [
      'Cambridge National in IT marking:',
      '- Mark each mark point from the mark scheme; credit any valid alternative evidence. Do not award for unsubstantiated answers.',
      '- For set assignments, use the mark-scheme descriptors for each task; a mark band needs every requirement at that band met.',
    ].join('\n'),
    boards: {
      OCR: { spec: 'J836', note: 'OCR Cambridge National in IT J836 — R050 written exam, R060 and R070 set assignments.', markSchemeUrl: BOARD_PAST_PAPER_URLS.OCR },
    },
  },
  'art-graphic-communication': {
    subjectId: 'art-graphic-communication',
    board: 'Eduqas',
    spec: 'C654QS',
    qualification: 'GCSE',
    papers: [
      { id: 'art-graphic-communication-p1', title: 'Component 1: Portfolio (coursework)', sections: [] },
      { id: 'art-graphic-communication-p2', title: 'Component 2: Externally set assignment', sections: [] },
    ],
    markSchemeUrl: BOARD_PAST_PAPER_URLS.Eduqas,
    guidance: [
      'GCSE Art and Design marking: marks come from the assessment objectives (develop ideas, explore and refine, record ideas, present a personal response) at the grade band descriptors in the mark scheme. Most work is practical coursework; written annotation is marked against the same AO descriptors.',
    ].join('\n'),
    boards: {
      Eduqas: { spec: 'C654QS', note: 'Eduqas GCSE Art and Design: Graphic Communication C654QS — Component 1 (60%) and Component 2 (40%).', markSchemeUrl: BOARD_PAST_PAPER_URLS.Eduqas },
      AQA: { spec: '8202', note: 'AQA GCSE Art and Design: Graphic Communication 8202 — use the question\'s mark scheme.', markSchemeUrl: BOARD_PAST_PAPER_URLS.AQA },
      Edexcel: { spec: '', note: 'Edexcel GCSE Art and Design — use the question\'s mark scheme.', markSchemeUrl: BOARD_PAST_PAPER_URLS.Edexcel },
    },
  },
  'religious-studies': {
    subjectId: 'religious-studies',
    board: 'AQA',
    spec: '8062',
    qualification: 'GCSE',
    papers: [
      { id: 'religious-studies-p1', title: 'Component 1: Study of religions', sections: [] },
      { id: 'religious-studies-p2', title: 'Component 2: Thematic studies', sections: [] },
    ],
    markSchemeUrl: AQA_RS_URL,
    guidance: [
      'GCSE Religious Studies marking:',
      '- Use the levels and indicative content in the mark scheme. 2-mark and 4-mark questions need the stated number of developed points; 5-mark and 12-mark questions need a clear argument with accurate sources, beliefs and teachings.',
      '- 12-mark "assess" / "evaluate" questions need arguments on both sides (or a supported judgement) plus reference to religious teachings or sources of authority. Do not reward general opinion without evidence.',
    ].join('\n'),
    boards: {
      AQA: { spec: '8062', note: 'AQA GCSE Religious Studies A 8062.', markSchemeUrl: AQA_RS_URL },
      Edexcel: { spec: '', note: 'Edexcel GCSE Religious Studies — use the question\'s mark scheme.', markSchemeUrl: BOARD_PAST_PAPER_URLS.Edexcel },
      OCR: { spec: '', note: 'OCR GCSE Religious Studies — use the question\'s mark scheme.', markSchemeUrl: BOARD_PAST_PAPER_URLS.OCR },
      Eduqas: { spec: '', note: 'Eduqas GCSE Religious Studies — use the question\'s mark scheme.', markSchemeUrl: BOARD_PAST_PAPER_URLS.Eduqas },
    },
  },
};

// ----------------------------- lookup helpers -----------------------------

function boardUrlFor(boards: Record<string, BoardInfo>, board: string): string {
  return boards[board]?.markSchemeUrl || boardPastPaperUrl(board);
}

/**
 * The marking scheme context for a subject, using the student's chosen board when it is
 * known. For other subjects (option GCSEs) it returns a valid generic scheme with the
 * board's official past-paper page and the generic examiner rules.
 */
export function schemeForSubject(subjectId: string, board?: string | null): ExamScheme {
  const base = SCHEMES[subjectId];
  const wanted = normaliseBoard(board) || normaliseBoard(defaultBoardFor(subjectId));
  const meta = PAPER_SUBJECTS.find((s) => s.id === subjectId);
  if (base) {
    if (!wanted || wanted === base.board) return base;
    const info = base.boards[wanted];
    if (info) {
      return {
        ...base,
        board: wanted,
        spec: info.spec || base.spec,
        markSchemeUrl: info.markSchemeUrl || base.markSchemeUrl,
      };
    }
    return { ...base, board: wanted, spec: '', markSchemeUrl: boardPastPaperUrl(wanted) };
  }
  const chosen = wanted || 'AQA';
  return {
    subjectId,
    board: chosen,
    spec: '',
    qualification: meta ? (subjectId === 'cambridge-national-it' ? 'Cambridge National' : 'GCSE') : 'GCSE',
    papers: (meta?.papers || []).map((p) => ({ id: p.id, title: p.label, sections: [] })),
    markSchemeUrl: boardPastPaperUrl(chosen),
    guidance: GENERIC_MARKING_GUIDANCE,
    boards: {
      AQA: { spec: '', note: 'AQA past papers and mark schemes.', markSchemeUrl: BOARD_PAST_PAPER_URLS.AQA },
      Edexcel: { spec: '', note: 'Pearson Edexcel past papers and mark schemes.', markSchemeUrl: BOARD_PAST_PAPER_URLS.Edexcel },
      OCR: { spec: '', note: 'OCR past papers and mark schemes.', markSchemeUrl: BOARD_PAST_PAPER_URLS.OCR },
      Eduqas: { spec: '', note: 'Eduqas past papers and mark schemes.', markSchemeUrl: BOARD_PAST_PAPER_URLS.Eduqas },
    },
  };
}

/** Find the paper entry for a question's paper id, when the scheme lists it. */
export function paperSchemeFor(scheme: ExamScheme, paperId: string | undefined | null): ExamPaperScheme | undefined {
  if (!paperId) return undefined;
  return scheme.papers.find((p) => p.id === paperId);
}

/**
 * The marking context for one question: the subject's scheme with the student's chosen
 * board (profile exam board), the question's paper and topic.
 */
export function schemeForQuestion(
  q: { subjectId: string; paper?: string; topic?: string },
  profileBoard?: string | null,
): ExamScheme {
  return schemeForSubject(q.subjectId, profileBoard);
}

/** One-line summary of a scheme and optional paper for the UI, e.g. "AQA GCSE English Language 8700 · Paper 1". */
export function describeScheme(scheme: ExamScheme, paperId?: string | null): string {
  const board = scheme.board || 'GCSE';
  const qual = scheme.qualification && scheme.qualification !== 'GCSE' ? `${scheme.qualification} ` : 'GCSE ';
  const spec = scheme.spec ? ` ${scheme.spec}` : '';
  const paper = paperSchemeFor(scheme, paperId);
  const base = `${board} ${qual}${spec}`.replace(/\s+/g, ' ').trim();
  return paper ? `${base} · ${paper.title}` : base;
}

/** Every subject id that has verified, subject-specific board metadata. */
export const SCHEME_SUBJECT_IDS: string[] = Object.keys(SCHEMES);
