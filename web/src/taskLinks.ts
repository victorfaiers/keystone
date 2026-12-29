// Shared helpers that link tasks and the focus timer to a subject's RAG sheet.
import type { App } from './app';
import type { RagSubjectSeed, RagSubtopicSeed } from './data/schema';
import type { Task } from './types';
import { esc } from './ui';
import { activeRagMarks, countSubject, sheetsForSubject, statusOf } from './views/rag';

export interface SubtopicRef {
  /** The RAG sheet id (for Combined Science this is biology, chemistry or physics). */
  subjectId: string;
  subjectLabel: string;
  paperId: string;
  paperTitle: string;
  topicId: string;
  topicTitle: string;
  subtopicId: string;
  subtopicTitle: string;
}

/** Find one RAG subtopic row by id, preferring the topic and paper stored on the task. */
export function findSubtopic(
  app: App,
  subjectId: string | null | undefined,
  subtopicId: string | null | undefined,
  topicId?: string | null,
  paperId?: string | null,
): SubtopicRef | null {
  if (!subjectId || !subtopicId) return null;
  const sheets: RagSubjectSeed[] = sheetsForSubject(app, subjectId);
  for (const sheet of sheets) {
    const papers = paperId ? [...sheet.papers].sort((a, b) => Number(b.id === paperId) - Number(a.id === paperId)) : sheet.papers;
    for (const paper of papers) {
      for (const topic of paper.topics) {
        const sub: RagSubtopicSeed | undefined = topic.subtopics.find((s) => s.id === subtopicId);
        if (!sub) continue;
        return {
          subjectId: sheet.subjectId,
          subjectLabel: sheet.label,
          paperId: paper.id,
          paperTitle: paper.title,
          topicId: topic.id,
          topicTitle: topic.title,
          subtopicId: sub.id,
          subtopicTitle: sub.title,
        };
      }
    }
  }
  return null;
}

/** Resolve the RAG row linked to a task, if the link is still valid. */
export function findTaskSubtopic(app: App, task: Task): SubtopicRef | null {
  return findSubtopic(app, task.subject_id, task.subtopic_id, task.topic_id, task.paper_id);
}

/** Options for a subtopic picker. Each option carries its topic and paper ids. */
export function subtopicSelectHtml(app: App, subjectId: string, selectedSubtopicId: string): string {
  const sheets = subjectId ? sheetsForSubject(app, subjectId) : [];
  if (sheets.length === 0) {
    return `<option value="">Subtopic</option>`;
  }
  const marks = activeRagMarks(app);
  const groups: string[] = [];
  for (const sheet of sheets) {
    for (const paper of sheet.papers) {
      for (const topic of paper.topics) {
        const options = topic.subtopics.map((sub) => {
          const status = statusOf(marks, sheet.subjectId, sub.id);
          const flag = status === 'red' ? ' · Red' : status === 'amber' ? ' · Amber' : status === 'green' ? ' · Green' : '';
          return `<option value="${esc(sub.id)}" data-topic="${esc(topic.id)}" data-paper="${esc(paper.id)}" data-sheet="${esc(sheet.subjectId)}" ${sub.id === selectedSubtopicId ? 'selected' : ''}>${esc(sub.title)}${flag}</option>`;
        }).join('');
        const label = sheets.length > 1 ? `${sheet.label} · ${paper.title} · ${topic.title}` : `${paper.title} · ${topic.title}`;
        groups.push(`<optgroup label="${esc(label)}">${options}</optgroup>`);
      }
    }
  }
  return `<option value="">No specific subtopic</option>${groups.join('')}`;
}

/** Read the chosen subtopic option from a task form. */
export function readTaskLinksFromForm(form: HTMLFormElement): { paper_id: string | null; topic_id: string | null; subtopic_id: string | null } {
  const select = form.querySelector('select[name="subtopic_id"]') as HTMLSelectElement | null;
  const option = select?.selectedOptions?.[0];
  const subtopicId = select?.value || '';
  if (!select || !option || !subtopicId) return { paper_id: null, topic_id: null, subtopic_id: null };
  return {
    paper_id: option.dataset.paper || null,
    topic_id: option.dataset.topic || null,
    subtopic_id: subtopicId,
  };
}

export interface SubjectRagCounts {
  red: number;
  amber: number;
  green: number;
  untested: number;
  total: number;
}

/** RAG counts for a subject page, summed across its sheets. */
export function subjectRagCounts(app: App, subjectId: string): SubjectRagCounts {
  const sheets = sheetsForSubject(app, subjectId);
  if (sheets.length === 0) return { red: 0, amber: 0, green: 0, untested: 0, total: 0 };
  const marks = activeRagMarks(app);
  return sheets.reduce((sum, sheet) => {
    const c = countSubject(sheet, marks);
    return { red: sum.red + c.red, amber: sum.amber + c.amber, green: sum.green + c.green, untested: sum.untested + c.untested, total: sum.total + c.total };
  }, { red: 0, amber: 0, green: 0, untested: 0, total: 0 });
}
