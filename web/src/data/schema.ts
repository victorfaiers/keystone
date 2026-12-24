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
