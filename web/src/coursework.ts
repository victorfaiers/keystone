// Coursework tracker for Art & Design subjects (Graphics, Fine Art, Photography,
// Textiles and 3D Design). These subjects are assessed by portfolio and ESA
// coursework, not written exams, so they get a checklist instead of RAG rows,
// organisers and exam-practice questions.
//
// Each subject's tracker is a synced document (`coursework:<subjectId>`) with a
// localStorage mirror for offline/early-boot use.

import { getDoc, putDoc } from './syncDocs';

export const COURSEWORK_SUBJECT_IDS = new Set<string>([
  'art-graphic-communication',
  'art-fine-art',
  'art-photography',
  'art-textiles',
  'art-3d-design',
]);

export function isCourseworkSubject(subjectId: string | null | undefined): boolean {
  return Boolean(subjectId && COURSEWORK_SUBJECT_IDS.has(subjectId));
}

export type CourseworkComponent = 'c1' | 'c2' | 'general';
export type CourseworkAo = 'AO1' | 'AO2' | 'AO3' | 'AO4' | 'All';

export interface CourseworkItem {
  id: string;
  title: string;
  component: CourseworkComponent;
  ao: CourseworkAo;
  due: string;
  done: boolean;
}

export interface CourseworkState {
  items: CourseworkItem[];
  updatedAt: number;
}

export const COURSEWORK_COMPONENTS: { id: CourseworkComponent; label: string; short: string }[] = [
  { id: 'c1', label: 'Component 1: Portfolio (60%)', short: 'Component 1: Portfolio' },
  { id: 'c2', label: 'Component 2: ESA (40%)', short: 'Component 2: ESA' },
  { id: 'general', label: 'General and deadlines', short: 'General' },
];

export const COURSEWORK_AOS: { id: CourseworkAo; label: string; hint: string }[] = [
  { id: 'AO1', label: 'AO1 · Develop ideas', hint: 'Develop ideas through investigations and critical understanding of artists, craftspeople and designers.' },
  { id: 'AO2', label: 'AO2 · Refine work', hint: 'Refine work by exploring ideas, selecting and experimenting with appropriate media, materials, techniques and processes.' },
  { id: 'AO3', label: 'AO3 · Record ideas', hint: 'Record ideas, observations and insights relevant to intentions as work progresses.' },
  { id: 'AO4', label: 'AO4 · Present response', hint: 'Present a personal and meaningful response that realises intentions and demonstrates understanding of visual language.' },
  { id: 'All', label: 'All / general', hint: 'A task that covers several assessment objectives.' },
];

export const COURSEWORK_MILESTONES: { id: string; title: string; component: CourseworkComponent; ao: CourseworkAo }[] = [
  { id: 'c1-theme', title: 'Choose a theme and make a mind map of your ideas', component: 'c1', ao: 'AO1' },
  { id: 'c1-artists', title: 'Research artists or designers and analyse their work', component: 'c1', ao: 'AO1' },
  { id: 'c1-observe', title: 'Record primary observations: drawings, photos and notes', component: 'c1', ao: 'AO3' },
  { id: 'c1-experiment', title: 'Experiment with media, materials, techniques and processes', component: 'c1', ao: 'AO2' },
  { id: 'c1-refine', title: 'Refine your strongest ideas towards a final design', component: 'c1', ao: 'AO2' },
  { id: 'c1-final', title: 'Make and present your final portfolio outcome', component: 'c1', ao: 'AO4' },
  { id: 'c1-evaluate', title: 'Write a critical evaluation and check AO1–AO4 coverage', component: 'c1', ao: 'AO4' },
  { id: 'c2-pick', title: 'Read the ESA paper and choose your starting point', component: 'c2', ao: 'AO1' },
  { id: 'c2-research', title: 'Research and record observations for your ESA theme', component: 'c2', ao: 'AO3' },
  { id: 'c2-develop', title: 'Experiment, refine and plan your 10-hour supervised outcome', component: 'c2', ao: 'AO2' },
  { id: 'c2-final', title: 'Complete your final outcome in the supervised time', component: 'c2', ao: 'AO4' },
  { id: 'c2-evaluate', title: 'Evaluate the ESA outcome and prepare all work for submission', component: 'c2', ao: 'AO4' },
  { id: 'gen-deadline', title: 'Check deadlines, sketchbook requirements and submission rules with your teacher', component: 'general', ao: 'All' },
];

/** A ready-made checklist for a coursework subject. */
export function defaultCourseworkState(): CourseworkState {
  return {
    items: COURSEWORK_MILESTONES.map((m) => ({ ...m, due: '', done: false })),
    updatedAt: 0,
  };
}

const LOCAL_PREFIX = 'keystone.coursework.v1:';

function docId(subjectId: string): string {
  return `coursework:${subjectId}`;
}

function cleanState(raw: unknown): CourseworkState | null {
  if (!raw || typeof raw !== 'object') return null;
  const data = raw as { items?: unknown; updatedAt?: unknown };
  if (!Array.isArray(data.items)) return null;
  const items: CourseworkItem[] = [];
  for (const entry of data.items) {
    if (!entry || typeof entry !== 'object') continue;
    const row = entry as Partial<CourseworkItem>;
    if (typeof row.id !== 'string' || typeof row.title !== 'string' || !row.title.trim()) continue;
    const component: CourseworkComponent = row.component === 'c2' || row.component === 'general' ? row.component : 'c1';
    const ao: CourseworkAo = row.ao === 'AO1' || row.ao === 'AO2' || row.ao === 'AO3' || row.ao === 'AO4' ? row.ao : 'All';
    items.push({
      id: row.id,
      title: row.title.trim().slice(0, 180),
      component,
      ao,
      due: typeof row.due === 'string' ? row.due.slice(0, 10) : '',
      done: Boolean(row.done),
    });
  }
  return { items, updatedAt: typeof data.updatedAt === 'number' ? data.updatedAt : 0 };
}

function readLocal(subjectId: string): CourseworkState | null {
  try {
    const raw = localStorage.getItem(`${LOCAL_PREFIX}${subjectId}`);
    return raw ? cleanState(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

function writeLocal(subjectId: string, state: CourseworkState): void {
  try {
    localStorage.setItem(`${LOCAL_PREFIX}${subjectId}`, JSON.stringify(state));
  } catch {
    /* storage blocked: the synced doc still holds the tracker */
  }
}

/** Tracker for a subject. Falls back to the ready-made checklist when nothing is saved yet. */
export function loadCoursework(subjectId: string): CourseworkState {
  const synced = cleanState(getDoc<unknown>(docId(subjectId)));
  if (synced) return synced;
  const local = readLocal(subjectId);
  if (local) return local;
  return defaultCourseworkState();
}

/** Save the tracker locally and in the synced workspace. */
export function saveCoursework(subjectId: string, state: CourseworkState): void {
  state.updatedAt = Date.now();
  writeLocal(subjectId, state);
  putDoc(docId(subjectId), 'coursework', state);
}

export function courseworkComponentLabel(component: CourseworkComponent, short = false): string {
  const found = COURSEWORK_COMPONENTS.find((c) => c.id === component) || COURSEWORK_COMPONENTS[0];
  return short ? found.short : found.label;
}

export function courseworkAoLabel(ao: CourseworkAo): string {
  return COURSEWORK_AOS.find((a) => a.id === ao)?.label || 'All / general';
}

export interface CourseworkProgress {
  total: number;
  done: number;
  pct: number;
  byComponent: Record<CourseworkComponent, { total: number; done: number }>;
  byAo: Record<CourseworkAo, { total: number; done: number }>;
}

export function courseworkProgress(state: CourseworkState): CourseworkProgress {
  const blank = (): { total: number; done: number } => ({ total: 0, done: 0 });
  const byComponent: Record<CourseworkComponent, { total: number; done: number }> = { c1: blank(), c2: blank(), general: blank() };
  const byAo: Record<CourseworkAo, { total: number; done: number }> = { AO1: blank(), AO2: blank(), AO3: blank(), AO4: blank(), All: blank() };
  let done = 0;
  for (const item of state.items) {
    byComponent[item.component].total += 1;
    byAo[item.ao].total += 1;
    if (item.done) {
      done += 1;
      byComponent[item.component].done += 1;
      byAo[item.ao].done += 1;
    }
  }
  const total = state.items.length;
  return { total, done, pct: total === 0 ? 0 : Math.round((done / total) * 100), byComponent, byAo };
}

let itemSeq = 0;
export function newCourseworkItemId(): string {
  itemSeq += 1;
  return `cw-${Date.now().toString(36)}-${itemSeq.toString(36)}`;
}
