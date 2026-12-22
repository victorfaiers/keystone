// Self-check for the bundled study content. Run with `npm run check:content`.
// It fails when ids clash, mark schemes do not add up, a subject or paper has
// no content, or key tutor retrieval queries find nothing.

import { KNOWLEDGE } from './ko';
import { PAPER_LINKS, PAPER_QUESTIONS } from './papers';
import { PAPER_SUBJECTS } from './paperSubjects';
import { RAG_SUBJECTS } from './rag';
import type { RagSubjectSeed } from './schema';
import { TIMETABLE_SUBJECT_IDS } from '../ragSheets';
import { retrieveKnowledge, weakAreas } from '../retrieval';
import { questionInRagTopic } from './topicAliases';
import { OPTION_CONTENT } from './optionSubjects';

export interface ContentReport {
  errors: string[];
  warnings: string[];
  stats: {
    subjects: number;
    ragRows: number;
    topics: number;
    ko: number;
    questions: number;
  };
  bySubject: { subjectId: string; label: string; ragRows: number; ko: number; questions: number }[];
}

const VALID_TYPES = new Set(['short', 'calculate', 'explain', 'extended', 'source', 'essay']);
const VALID_TIERS = new Set(['foundation', 'higher', 'both']);

function duplicates(values: string[]): string[] {
  const seen = new Set<string>();
  const dup = new Set<string>();
  for (const value of values) {
    if (seen.has(value)) dup.add(value);
    seen.add(value);
  }
  return [...dup];
}

export function runContentCheck(): ContentReport {
  const errors: string[] = [];
  const warnings: string[] = [];

  // ---------------- RAG sheets ----------------
  const subjectIds = RAG_SUBJECTS.map((s) => s.subjectId);
  for (const dup of duplicates(subjectIds)) errors.push(`Duplicate RAG subject id: ${dup}`);
  const ragById = new Map<string, RagSubjectSeed>();
  for (const subject of RAG_SUBJECTS) {
    ragById.set(subject.subjectId, subject);
    if (!subject.label?.trim()) errors.push(`RAG subject ${subject.subjectId} has no label`);
    if (!subject.papers.length) errors.push(`RAG subject ${subject.subjectId} has no papers`);
    for (const dup of duplicates(subject.papers.map((p) => p.id))) errors.push(`Duplicate paper id ${dup} in RAG subject ${subject.subjectId}`);
    for (const dup of duplicates(subject.papers.flatMap((p) => p.topics.map((t) => t.id)))) errors.push(`Duplicate topic id ${dup} in RAG subject ${subject.subjectId}`);
    for (const dup of duplicates(subject.papers.flatMap((p) => p.topics.flatMap((t) => t.subtopics.map((s) => s.id))))) {
      errors.push(`Duplicate subtopic id ${dup} in RAG subject ${subject.subjectId}`);
    }
    for (const paper of subject.papers) {
      if (!paper.topics.length) errors.push(`RAG paper ${paper.id} has no topics`);
      for (const topic of paper.topics) {
        if (!topic.title?.trim()) errors.push(`RAG topic ${topic.id} has no title`);
        if (!topic.subtopics.length) errors.push(`RAG topic ${topic.id} has no subtopics`);
        for (const sub of topic.subtopics) {
          if (!sub.title?.trim()) errors.push(`RAG subtopic ${sub.id} has no title`);
          if (sub.title.trim().length < 8) warnings.push(`Short RAG subtopic title: ${subject.subjectId}:${sub.id} "${sub.title}"`);
        }
      }
    }
  }
  for (const id of TIMETABLE_SUBJECT_IDS) {
    if (!ragById.has(id)) errors.push(`Timetable subject has no RAG sheet: ${id}`);
  }
  if (RAG_SUBJECTS.some((s) => s.examBoard === 'Starter sheet')) warnings.push('A timetable subject still uses a starter RAG sheet.');

  // ---------------- Knowledge organisers ----------------
  for (const dup of duplicates(KNOWLEDGE.map((e) => e.id))) errors.push(`Duplicate knowledge organiser id: ${dup}`);
  const koTopics = new Map<string, Set<string>>();
  for (const entry of KNOWLEDGE) {
    const subject = ragById.get(entry.subjectId);
    if (!subject) {
      errors.push(`Knowledge organiser ${entry.id} uses unknown subject ${entry.subjectId}`);
      continue;
    }
    if (!subject.papers.some((p) => p.id === entry.paper)) errors.push(`Knowledge organiser ${entry.id} uses unknown paper ${entry.paper} for ${entry.subjectId}`);
    if (!entry.title?.trim()) errors.push(`Knowledge organiser ${entry.id} has no title`);
    if (!entry.topic?.trim()) errors.push(`Knowledge organiser ${entry.id} has no topic`);
    if (entry.keyPoints.length < 3) errors.push(`Knowledge organiser ${entry.id} has fewer than 3 key points`);
    if (entry.keyPoints.some((p) => !p.trim())) errors.push(`Knowledge organiser ${entry.id} has an empty key point`);
    if (!entry.keywords?.length) warnings.push(`Knowledge organiser ${entry.id} has no keywords`);
    if (!entry.examTip?.trim()) warnings.push(`Knowledge organiser ${entry.id} has no exam tip`);
    const key = `${entry.subjectId}::${entry.topic.toLowerCase()}`;
    if (!koTopics.has(entry.subjectId)) koTopics.set(entry.subjectId, new Set());
    koTopics.get(entry.subjectId)!.add(entry.topic.toLowerCase());
  }
  let uncoveredTopics = 0;
  for (const subject of RAG_SUBJECTS) {
    for (const paper of subject.papers) {
      for (const topic of paper.topics) {
        if (!koTopics.get(subject.subjectId)?.has(topic.title.toLowerCase())) {
          uncoveredTopics += 1;
          warnings.push(`RAG topic has no exact-match organiser: ${subject.subjectId} · ${topic.title}`);
        }
      }
    }
  }

  // ---------------- Practice questions ----------------
  for (const dup of duplicates(PAPER_QUESTIONS.map((q) => q.id))) errors.push(`Duplicate question id: ${dup}`);
  const paperMeta = new Map(PAPER_SUBJECTS.map((s) => [s.id, s]));
  for (const subject of PAPER_SUBJECTS) {
    if (!ragById.has(subject.id)) errors.push(`Practice subject ${subject.id} has no RAG sheet`);
    if (!subject.papers.length) errors.push(`Practice subject ${subject.id} has no papers`);
    for (const paper of subject.papers) {
      const n = PAPER_QUESTIONS.filter((q) => q.subjectId === subject.id && q.paper === paper.id).length;
      if (n === 0) errors.push(`Practice paper has no questions: ${subject.id} · ${paper.id} (${paper.label})`);
    }
  }
  for (const q of PAPER_QUESTIONS) {
    const meta = paperMeta.get(q.subjectId);
    if (!meta) {
      errors.push(`Question ${q.id} uses unknown subject ${q.subjectId}`);
      continue;
    }
    if (!meta.papers.some((p) => p.id === q.paper)) errors.push(`Question ${q.id} uses unknown paper ${q.paper} for ${q.subjectId}`);
    if (!q.topic?.trim()) errors.push(`Question ${q.id} has no topic`);
    if (!Number.isInteger(q.marks) || q.marks <= 0) errors.push(`Question ${q.id} has invalid marks (${q.marks})`);
    if (!VALID_TYPES.has(q.type)) errors.push(`Question ${q.id} has invalid type (${q.type})`);
    if (q.tier !== undefined && !VALID_TIERS.has(q.tier)) errors.push(`Question ${q.id} has invalid tier (${q.tier})`);
    if (!q.question?.trim()) errors.push(`Question ${q.id} has no question text`);
    if (!q.markScheme?.length) errors.push(`Question ${q.id} has no mark scheme`);
    const sum = (q.markScheme || []).reduce((n, m) => n + (Number.isInteger(m.mark) && m.mark > 0 ? m.mark : 0), 0);
    if (q.markScheme?.some((m) => !m.text?.trim())) errors.push(`Question ${q.id} has an empty mark-scheme point`);
    if (q.markScheme?.some((m) => !Number.isInteger(m.mark) || m.mark <= 0)) errors.push(`Question ${q.id} has a mark-scheme point with an invalid mark`);
    if (sum !== q.marks) errors.push(`Question ${q.id} mark scheme adds to ${sum} but marks = ${q.marks}`);
    if (!q.guidance?.trim()) warnings.push(`Question ${q.id} has no exam-technique guidance`);
    const subject = ragById.get(q.subjectId);
    const topicTitles = subject ? subject.papers.flatMap((p) => p.topics.map((t) => t.title)) : [];
    if (subject && !topicTitles.some((title) => questionInRagTopic(q.subjectId, title, q.topic))) {
      warnings.push(`Question ${q.id} topic does not match a RAG topic: ${q.subjectId} · ${q.topic}`);
    }
  }

  // ---------------- Option-subject completeness ----------------
  // Every option subject must have a RAG sheet, an organiser for every topic,
  // practice questions for every paper and an official past-paper link so its
  // subject page (RAG, Organisers, Flashcards, Exam practice, Notes) all work.
  for (const subject of OPTION_CONTENT.ragSubjects) {
    if (!ragById.has(subject.subjectId)) errors.push(`Option subject ${subject.subjectId} has no RAG sheet`);
    if (!PAPER_SUBJECTS.some((s) => s.id === subject.subjectId)) errors.push(`Option subject ${subject.subjectId} has no practice tab`);
    if (!PAPER_LINKS.some((l) => l.subjectId === subject.subjectId)) errors.push(`Option subject ${subject.subjectId} has no official paper link`);
    if (!KNOWLEDGE.some((k) => k.subjectId === subject.subjectId)) errors.push(`Option subject ${subject.subjectId} has no knowledge organiser`);
    for (const paper of subject.papers) {
      const n = PAPER_QUESTIONS.filter((q) => q.subjectId === subject.subjectId && q.paper === paper.id).length;
      if (n === 0) errors.push(`Option paper has no practice question: ${subject.subjectId} · ${paper.id}`);
      for (const topic of paper.topics) {
        if (!koTopics.get(subject.subjectId)?.has(topic.title.toLowerCase())) {
          errors.push(`Option topic has no organiser: ${subject.subjectId} · ${topic.title}`);
        }
        if (!PAPER_QUESTIONS.some((q) => q.subjectId === subject.subjectId && q.topic === topic.title)) {
          errors.push(`Option topic has no practice question: ${subject.subjectId} · ${topic.title}`);
        }
      }
    }
  }

  // ---------------- Official paper links ----------------
  // Extra curriculum subjects that have official links but no practice questions yet.
  const LINK_ONLY_SUBJECTS = new Set(['combined-science', 'computer-science', 'geography', 'business', 'physical-education', 'french']);
  for (const link of PAPER_LINKS) {
    const allowed = link.subjectId === 'all' || paperMeta.has(link.subjectId) || ragById.has(link.subjectId) || LINK_ONLY_SUBJECTS.has(link.subjectId);
    if (!allowed) errors.push(`Paper link uses unknown subject ${link.subjectId}`);
    if (!/^https:\/\//.test(link.url)) errors.push(`Paper link for ${link.subjectId} is not https: ${link.url}`);
  }
  for (const subject of PAPER_SUBJECTS) {
    if (!PAPER_LINKS.some((l) => l.subjectId === subject.id)) errors.push(`Practice subject has no official past-paper link: ${subject.id}`);
  }

  // ---------------- Tutor retrieval smoke tests ----------------
  const probes: { query: string; subject: string; expect: string }[] = [
    { query: 'chlorine', subject: 'chemistry', expect: 'chemistry' },
    { query: 'phototropism auxin', subject: 'biology', expect: 'biology' },
    { query: 'transformer National Grid', subject: 'physics', expect: 'physics' },
    { query: 'solve quadratic equation', subject: 'mathematics', expect: 'mathematics' },
    { query: 'structure question paper 1', subject: 'english-language', expect: 'english-language' },
    { query: 'Macbeth ambition', subject: 'english-literature', expect: 'english-literature' },
    { query: 'preterite tense', subject: 'spanish', expect: 'spanish' },
    { query: 'validation and verification test data', subject: 'cambridge-national-it', expect: 'cambridge-national-it' },
    { query: 'assessment objectives portfolio', subject: 'art-fine-art', expect: 'art-fine-art' },
    { query: 'Tawhid Shahadah', subject: 'religious-studies', expect: 'religious-studies' },
  ];
  for (const probe of probes) {
    const chunks = retrieveKnowledge(probe.query, probe.subject, [], [], 4, RAG_SUBJECTS);
    if (!chunks.some((c) => c.kind === 'ko' && c.subjectId === probe.expect)) {
      errors.push(`Tutor retrieval probe failed: "${probe.query}" (${probe.subject}) found no ${probe.expect} organiser`);
    }
  }
  // A weak-area mark on a new subject should resolve to a readable title, not a raw id.
  const maths = ragById.get('mathematics');
  const mathsPaper = maths?.papers[0];
  const mathsTopic = mathsPaper?.topics[0];
  const mathsSub = mathsTopic?.subtopics[0];
  if (mathsPaper && mathsTopic && mathsSub) {
    const weak = weakAreas([{ id: `mathematics:${mathsSub.id}`, subject_id: 'mathematics', paper_id: mathsPaper.id, topic_id: mathsTopic.id, subtopic_id: mathsSub.id, status: 'red', note: '', rev: { wall_ms: 0, counter: 0, device_id: 'check' }, deleted: false, updated_at: 0 }], RAG_SUBJECTS);
    if (!weak.length || weak[0].title !== mathsSub.title || weak[0].topic !== mathsTopic.title) {
      errors.push('weakAreas did not resolve a mathematics mark to readable topic and subtopic titles');
    }
  }

  if (uncoveredTopics > 0) warnings.push(`${uncoveredTopics} RAG topics have no organiser with an exact same topic title (RAG tracker links to organisers by topic title).`);

  // ---------------- Summary ----------------
  const stats = {
    subjects: RAG_SUBJECTS.length,
    ragRows: RAG_SUBJECTS.reduce((n, s) => n + s.papers.reduce((m, p) => m + p.topics.reduce((k, t) => k + t.subtopics.length, 0), 0), 0),
    topics: RAG_SUBJECTS.reduce((n, s) => n + s.papers.reduce((m, p) => m + p.topics.length, 0), 0),
    ko: KNOWLEDGE.length,
    questions: PAPER_QUESTIONS.length,
  };
  const bySubject = RAG_SUBJECTS.map((s) => ({
    subjectId: s.subjectId,
    label: s.label,
    ragRows: s.papers.reduce((n, p) => n + p.topics.reduce((m, t) => m + t.subtopics.length, 0), 0),
    ko: KNOWLEDGE.filter((k) => k.subjectId === s.subjectId).length,
    questions: PAPER_QUESTIONS.filter((q) => q.subjectId === s.subjectId).length,
  }));
  return { errors, warnings, stats, bySubject };
}

// Run when executed directly (the esbuild bundle imports this module for its side effects).
const report = runContentCheck();
console.log(`RAG sheets: ${report.stats.subjects} subjects, ${report.stats.ragRows} rows across ${report.stats.topics} topics`);
console.log(`Knowledge organisers: ${report.stats.ko}`);
console.log(`Practice questions: ${report.stats.questions}`);
for (const row of report.bySubject) {
  console.log(`  ${row.subjectId.padEnd(22)} rows ${String(row.ragRows).padStart(3)}  KOs ${String(row.ko).padStart(2)}  questions ${String(row.questions).padStart(2)}`);
}
if (report.warnings.length) {
  console.log(`\nWarnings (${report.warnings.length}):`);
  for (const w of report.warnings) console.log(`  - ${w}`);
}
if (report.errors.length) {
  console.error(`\nContent check FAILED (${report.errors.length} errors):`);
  for (const e of report.errors) console.error(`  - ${e}`);
  throw new Error(`Content check failed with ${report.errors.length} errors`);
}
console.log('\nContent check passed.');
