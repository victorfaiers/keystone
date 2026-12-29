// Shapes for the offline study content that ships with Keystone.
// Content files live next to this one and are bundled into the app, so the
// RAG tracker, knowledge organisers and past-paper practice work with no network.

export type RagStatus = 'red' | 'amber' | 'green' | 'untested';

/** One row a student can traffic-light: a single learning objective. */
export interface RagSubtopicSeed {
  /** Short stable id, unique inside the subject. */
  id: string;
  title: string;
  /** Optional short badge, e.g. "HT", "Triple", "Required practical". */
  tag?: string;
}

export interface RagTopicSeed {
  id: string;
  title: string;
  subtopics: RagSubtopicSeed[];
}

export interface RagPaperSeed {
  id: string;
  title: string;
  /** Suggested exam length in minutes, when known. */
  minutes?: number;
  topics: RagTopicSeed[];
}

export interface RagSubjectSeed {
  /** Matches the curriculum subject id where one exists (e.g. "chemistry"), otherwise a stable slug. */
  subjectId: string;
  label: string;
  shortLabel?: string;
  examBoard?: string;
  spec?: string;
  papers: RagPaperSeed[];
}

/** One titled panel on a full-page knowledge organiser sheet. */
export interface KoSection {
  heading: string;
  /** Optional lucide icon name in kebab-case, e.g. "target" or "flask-conical". */
  icon?: string;
  bullets: string[];
}

/** One key term and its meaning, shown in the sheet glossary. */
export interface KoTerm {
  term: string;
  meaning: string;
}

/** A small diagram drawn as SVG on the organiser sheet. */
export type KoDiagram =
  | { kind: 'flow'; title: string; note?: string; steps: { label: string; note?: string }[] }
  | { kind: 'timeline'; title: string; note?: string; events: { when: string; what: string }[] }
  | { kind: 'compare'; title: string; note?: string; leftLabel: string; left: string[]; rightLabel: string; right: string[] }
  | { kind: 'layers'; title: string; note?: string; layers: { label: string; note?: string }[] }
  | { kind: 'cycle'; title: string; note?: string; steps: { label: string; note?: string }[] }
  | { kind: 'bars'; title: string; note?: string; bars: { label: string; value: number; hint?: string }[] };

/** A place to check or read more (specification, exemplars, trusted guides). */
export interface KoSource {
  label: string;
  url: string;
  note?: string;
}

/** The full-page sheet layout layered on top of an organiser's core facts. */
export interface KoSheet {
  /** One-sentence big picture, written like a revision guide cover line. */
  overview?: string;
  /** The enquiry question this sheet answers. */
  bigQuestion?: string;
  /** Organised panels for the full-page sheet. Falls back to keyPoints when absent. */
  sections?: KoSection[];
  /** Glossary for the key-terms panel. */
  terms?: KoTerm[];
  /** A visual diagram drawn as SVG on the sheet. */
  diagram?: KoDiagram;
  /** "Say it like an examiner" phrases. */
  phrases?: string[];
  /** Common mistakes to avoid. */
  mistakes?: string[];
  /** Where to check or read more. */
  sources?: KoSource[];
  /** Ids of model answers to link from the sheet. */
  answerIds?: string[];
}

/** A knowledge organiser: the must-know facts for one topic. */
export interface KnowledgeEntry {
  id: string;
  subjectId: string;
  paper: string;
  topic: string;
  subtopic?: string;
  title: string;
  /** Concise, exam-accurate bullet points. Each bullet is one fact or definition. */
  keyPoints: string[];
  /** Equations or formulas the student must memorise. */
  formulas?: string[];
  examTip?: string;
  keywords?: string[];
  /** Optional full-page sheet design (sections, glossary, diagram, examiner phrases). */
  sheet?: KoSheet;
}

export interface MarkPoint {
  mark: number;
  text: string;
}

/** An exam-style question with a mark scheme for self-marking. */
export interface PaperQuestion {
  id: string;
  subjectId: string;
  paper: string;
  topic: string;
  subtopic?: string;
  marks: number;
  type: 'short' | 'calculate' | 'explain' | 'extended' | 'source' | 'essay';
  tier?: 'foundation' | 'higher' | 'both';
  question: string;
  markScheme: MarkPoint[];
  guidance?: string;
  /** Optional interaction: typed answer, matching pairs or extended essay. */
  interaction?: 'text' | 'matching' | 'essay';
  /** Left/right pairs for a matching (connect-lines) question. */
  pairs?: { left: string; right: string }[];
  /** Source text printed with an extract question. */
  sourceText?: string;
  /** Original source / paper label for imported questions. */
  sourceLabel?: string;
  /** Suggested time in minutes. */
  minutes?: number;
  /** True when the student imported this question. */
  custom?: boolean;
}

/** Where to find official past papers for a subject. */
export interface PaperLink {
  subjectId: string;
  board: string;
  spec: string;
  url: string;
  note: string;
}

/** A research-backed study technique, adapted for GCSE revision. */
export interface StudyTechnique {
  id: string;
  name: string;
  summary: string;
  steps: string[];
  bestFor: string[];
  evidence?: string;
}

/** One element of the "why this is Grade 9" explanation on a model answer. */
export interface AnswerReason {
  heading: string;
  detail: string;
}

/** A link to a real place on the web where a student can read exemplar answers. */
export interface AnswerWebSource {
  label: string;
  url: string;
  note: string;
}

/**
 * A Grade 9 model answer with examiner-style commentary.
 * `provenance` is always honest: 'keystone-original' answers are written for
 * Keystone to the exam board's published mark scheme; 'published-exemplar'
 * entries point to (and never copy) an official or published exemplar.
 */
export interface ModelAnswer {
  id: string;
  subjectId: string;
  /** Paper id inside the subject's RAG sheet, when the question belongs to one paper. */
  paper?: string;
  topic: string;
  title: string;
  board: string;
  question: string;
  marks: number;
  minutes?: number;
  /** Short grade summary, e.g. "Grade 9 · 16/16 + 4 SPaG". */
  gradeNote: string;
  /** Optional printed source, extract or data the question refers to. */
  sourceMaterial?: string;
  /** The structure a student should plan before writing. */
  plan?: string[];
  /** The model answer, paragraph by paragraph. */
  answer: string[];
  /** Mark-scheme and level mapping: why this answer earns Grade 9. */
  whyGrade9: AnswerReason[];
  /** Features that show the answer is genuine, specific, exam-written work — not generic AI text. */
  authenticity: string[];
  provenance: 'keystone-original' | 'published-exemplar';
  provenanceNote: string;
  /** Real pages on the web with official or published exemplar answers for this board and question type. */
  webSources: AnswerWebSource[];
  /** Related knowledge organiser id. */
  koId?: string;
  tip?: string;
}

/** A revision video or playlist on YouTube that Keystone links to and can download. */
export interface RevisionVideo {
  id: string;
  subjectId: string;
  title: string;
  channel: string;
  /** Verified YouTube video id (11 characters). Set for single videos that can be downloaded. */
  youtubeId?: string;
  /** Full YouTube watch or playlist URL. */
  url: string;
  kind: 'video' | 'playlist';
  topic?: string;
  minutes?: number;
  note?: string;
  /** Related knowledge organiser id. */
  koId?: string;
}

/** A trusted YouTube channel shown in the video library. */
export interface VideoChannel {
  name: string;
  url: string;
  note: string;
  subjectIds: string[];
}
