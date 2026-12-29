// Builder for option-subject study content (RAG sheet, knowledge organisers,
// exam practice and official past-paper links). Each option subject is written
// once as a compact OptionSubjectSpec and expanded into the four content
// shapes the app already uses. All practice questions are ORIGINAL exam-style
// questions written for Keystone, matched to the named exam board.

import type { KnowledgeEntry, PaperLink, PaperQuestion, RagSubjectSeed } from './schema';
import type { PaperSubjectMeta } from './paperSubjects';

/** [title, optional short tag such as "Paper 2 only" or "NEA"]. */
export type SubtopicSpec = [title: string, tag?: string];

export interface OptionTopicSpec {
  /** Short id part, unique inside the subject (e.g. "identity" → "french-identity"). */
  id: string;
  /** Topic title. Used on the RAG sheet and as the organiser topic, so keep it exact. */
  title: string;
  subtopics: SubtopicSpec[];
  /** Knowledge organiser facts for this topic. Write at least 3 (aim for 4–6). */
  facts: string[];
  /** Exam tip for this topic. */
  tip: string;
  keywords?: string[];
  formulas?: string[];
}

export interface OptionPaperSpec {
  /** Paper id, e.g. "french-p1". Must be unique for the subject. */
  id: string;
  /** Full paper title shown on the RAG sheet. */
  title: string;
  /** Short tab label for exam practice (defaults to the full title). */
  tab?: string;
  minutes?: number;
  topics: OptionTopicSpec[];
}

export interface OptionQuestionSpec {
  /** Paper id from the subject's papers. */
  paper: string;
  /** Topic title from that paper's topics. */
  topic: string;
  marks: number;
  type: PaperQuestion['type'];
  question: string;
  /** [mark, text] pairs. The marks MUST add up to `marks` (the builder checks). */
  markScheme: [number, string][];
  guidance: string;
  tier?: PaperQuestion['tier'];
}

export interface OptionSubjectSpec {
  subjectId: string;
  label: string;
  shortLabel: string;
  icon: string;
  color: string;
  board: string;
  spec: string;
  /** Official exam-board page for past papers / assessment resources. */
  link: string;
  linkNote: string;
  papers: OptionPaperSpec[];
  questions: OptionQuestionSpec[];
  /** Optional short label for the exam-practice subject tab (defaults to `label`). */
  tabLabel?: string;
}

export interface OptionContent {
  rag: RagSubjectSeed;
  ko: KnowledgeEntry[];
  paperSubject: PaperSubjectMeta;
  questions: PaperQuestion[];
  link: PaperLink;
}

/** Expand one option subject into RAG, knowledge organiser, practice and link data. */
export function buildOptionSubject(input: OptionSubjectSpec): OptionContent {
  const prefix = input.subjectId.replace(/[^a-z0-9]+/g, '-');
  const paperIds = new Set<string>();
  for (const paper of input.papers) {
    if (paperIds.has(paper.id)) throw new Error(`${input.subjectId}: duplicate paper id ${paper.id}`);
    paperIds.add(paper.id);
    if (paper.topics.length === 0) throw new Error(`${input.subjectId}: paper ${paper.id} has no topics`);
  }
  for (const question of input.questions) {
    if (!paperIds.has(question.paper)) throw new Error(`${input.subjectId}: question uses unknown paper ${question.paper}`);
    const total = question.markScheme.reduce((n, [mark]) => n + mark, 0);
    if (total !== question.marks) throw new Error(`${input.subjectId}: question "${question.question.slice(0, 40)}" has marks ${question.marks} but mark scheme adds to ${total}`);
  }

  const rag: RagSubjectSeed = {
    subjectId: input.subjectId,
    label: input.label,
    shortLabel: input.shortLabel,
    examBoard: input.board,
    spec: input.spec,
    papers: input.papers.map((paper) => ({
      id: paper.id,
      title: paper.title,
      ...(paper.minutes ? { minutes: paper.minutes } : {}),
      topics: paper.topics.map((topic) => ({
        id: `${prefix}-${topic.id}`,
        title: topic.title,
        subtopics: topic.subtopics.map(([title, tag], index) => ({
          id: `${prefix}-${topic.id}-${String(index + 1).padStart(2, '0')}`,
          title,
          ...(tag ? { tag } : {}),
        })),
      })),
    })),
  };

  const ko: KnowledgeEntry[] = [];
  for (const paper of input.papers) {
    for (const topic of paper.topics) {
      if (topic.facts.length < 3) throw new Error(`${input.subjectId}: topic ${topic.title} needs at least 3 facts`);
      ko.push({
        id: `ko-${prefix}-${topic.id}`,
        subjectId: input.subjectId,
        paper: paper.id,
        topic: topic.title,
        title: topic.title,
        keyPoints: topic.facts,
        ...(topic.formulas && topic.formulas.length ? { formulas: topic.formulas } : {}),
        examTip: topic.tip,
        ...(topic.keywords && topic.keywords.length ? { keywords: topic.keywords } : {}),
      });
    }
  }

  const paperSubject: PaperSubjectMeta = {
    id: input.subjectId,
    label: input.tabLabel || input.label,
    icon: input.icon,
    color: input.color,
    papers: input.papers.map((paper) => ({ id: paper.id, label: paper.tab || paper.title })),
  };

  const questions: PaperQuestion[] = input.questions.map((question, index) => ({
    id: `${prefix}-q${String(index + 1).padStart(2, '0')}`,
    subjectId: input.subjectId,
    paper: question.paper,
    topic: question.topic,
    marks: question.marks,
    type: question.type,
    ...(question.tier ? { tier: question.tier } : {}),
    question: question.question,
    markScheme: question.markScheme.map(([mark, text]) => ({ mark, text })),
    guidance: question.guidance,
  }));

  const link: PaperLink = {
    subjectId: input.subjectId,
    board: input.board,
    spec: input.spec,
    url: input.link,
    note: input.linkNote,
  };

  return { rag, ko, paperSubject, questions, link };
}

/** Flatten a list of built option contents into the shape the app bundles. */
export function collectOptionContent(list: OptionContent[]): {
  ragSubjects: RagSubjectSeed[];
  knowledge: KnowledgeEntry[];
  paperSubjects: PaperSubjectMeta[];
  questions: PaperQuestion[];
  links: PaperLink[];
} {
  const seen = new Set<string>();
  for (const item of list) {
    if (seen.has(item.rag.subjectId)) throw new Error(`Duplicate option subject content: ${item.rag.subjectId}`);
    seen.add(item.rag.subjectId);
  }
  return {
    ragSubjects: list.map((item) => item.rag),
    knowledge: list.flatMap((item) => item.ko),
    paperSubjects: list.map((item) => item.paperSubject),
    questions: list.flatMap((item) => item.questions),
    links: list.map((item) => item.link),
  };
}
