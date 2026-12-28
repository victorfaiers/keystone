// Subject > Topic > Subtopic hierarchy for Obsidian-style note folders.
// Topics and subtopics come from the RAG sheets, so every subject in the
// catalogue (core, timetable and options) has the same folder structure.
import type { App } from './app';
import { allRagSubjects } from './ragSheets';
import { subjectInfo } from './derive';

export interface NoteTopicTree {
  id: string;
  label: string;
  topics: { title: string; subtopics: string[] }[];
}

export interface NoteFolderParts {
  subject: string;
  topic: string;
  subtopic: string;
}

/** Lowercase slug used to compare folder parts, subject ids and labels. */
export function slugKey(value: string): string {
  return String(value || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

/** Every subject with its RAG topics and subtopics, in display order. */
export function noteTopicTrees(app: App): NoteTopicTree[] {
  return allRagSubjects(app.catalog).map((sheet) => {
    const map = new Map<string, string[]>();
    for (const paper of sheet.papers || []) {
      for (const topic of paper.topics || []) {
        const list = map.get(topic.title) || [];
        for (const sub of topic.subtopics || []) if (!list.includes(sub.title)) list.push(sub.title);
        map.set(topic.title, list);
      }
    }
    return {
      id: sheet.subjectId,
      label: sheet.label,
      topics: Array.from(map.entries()).map(([title, subtopics]) => ({ title, subtopics })),
    };
  });
}

/** Split a folder path such as "History / Medicine / Medieval times" into its three levels. */
export function parseNoteFolder(folder: string): NoteFolderParts {
  const parts = String(folder || '').split('/').map((p) => p.trim());
  return { subject: parts[0] || '', topic: parts[1] || '', subtopic: parts.slice(2).filter(Boolean).join(' / ') };
}

/** Build a folder path from whichever levels are set. */
export function composeNoteFolder(parts: Partial<NoteFolderParts>): string {
  return [parts.subject, parts.topic, parts.subtopic]
    .map((p) => (p || '').trim())
    .filter(Boolean)
    .join(' / ');
}

/** Find the RAG tree that matches a folder's first part (by label, id or subject name). */
export function treeForFolder(app: App, folder: string): NoteTopicTree | undefined {
  const key = slugKey(parseNoteFolder(folder).subject);
  if (!key) return undefined;
  return noteTopicTrees(app).find((t) =>
    slugKey(t.label) === key || slugKey(t.id) === key || slugKey(subjectInfo(app.catalog, t.id).name) === key);
}

/** RAG subject label for a subject id (for example history -> History). */
export function subjectLabelForId(app: App, subjectId: string): string {
  const tree = noteTopicTrees(app).find((t) => t.id === subjectId);
  return tree ? tree.label : subjectInfo(app.catalog, subjectId).name;
}
