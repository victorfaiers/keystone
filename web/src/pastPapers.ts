// Past paper tracker: official papers the student has sat, by board, year, series and paper.
// Stored per device in localStorage so it works fully offline.
import { readStore, writeStore } from './examStore';
import { boardPastPaperUrl, defaultBoardFor, normaliseBoard, schemeForSubject } from './examSchemes';
import { PAPER_SUBJECTS } from './data/paperSubjects';
import { subjectIds } from './derive';
import type { App } from './app';

export const PASTPAPERS_KEY = 'keystone.pastpapers.v1';
const PASTPAPERS_VIEW_KEY = 'keystone.pastpapers.view.v1';

/** Recent exam years offered in the checklist and the add form (newest first). */
export const PAST_PAPER_YEARS = [2026, 2025, 2024, 2023, 2022, 2021, 2020, 2019, 2018];
export const PAST_PAPER_SERIES = ['May/June', 'November'];
export const CHECKLIST_SERIES = 'May/June';

export interface DonePaper {
  id: string;
  subjectId: string;
  board: string;
  year: number;
  series: string;
  paperId: string;
  paperTitle: string;
  score: number | null;
  total: number | null;
  createdAt: number;
  updatedAt: number;
}

export interface TrackerSelection {
  subjectId: string;
  board: string;
}

function newId(): string {
  return `pp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function cleanScore(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : null;
}

export function loadDonePapers(): DonePaper[] {
  const raw = readStore<unknown>(PASTPAPERS_KEY, []);
  if (!Array.isArray(raw)) return [];
  const out: DonePaper[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const p = item as Partial<DonePaper>;
    const subjectId = typeof p.subjectId === 'string' ? p.subjectId : '';
    const board = typeof p.board === 'string' ? normaliseBoard(p.board) : '';
    const year = Number(p.year);
    const paperId = typeof p.paperId === 'string' ? p.paperId : '';
    if (!subjectId || !board || !paperId || !Number.isInteger(year) || year < 2000 || year > 2100) continue;
    const total = cleanScore(p.total);
    out.push({
      id: typeof p.id === 'string' && p.id ? p.id : newId(),
      subjectId,
      board,
      year,
      series: typeof p.series === 'string' && p.series.trim() ? p.series.trim() : CHECKLIST_SERIES,
      paperId,
      paperTitle: typeof p.paperTitle === 'string' && p.paperTitle ? p.paperTitle : paperId,
      score: cleanScore(p.score),
      total: total !== null && total > 0 ? total : null,
      createdAt: typeof p.createdAt === 'number' && Number.isFinite(p.createdAt) ? p.createdAt : Date.now(),
      updatedAt: typeof p.updatedAt === 'number' && Number.isFinite(p.updatedAt) ? p.updatedAt : 0,
    });
  }
  return out;
}

export function saveDonePapers(list: DonePaper[]): void {
  writeStore(PASTPAPERS_KEY, list);
}

/** Stable key for one paper sitting: subject + board + year + series + paper. */
export function doneKey(subjectId: string, board: string, year: number | string, series: string, paperId: string): string {
  return `${subjectId}|${normaliseBoard(board)}|${Number(year)}|${series}|${paperId}`;
}

export function doneKeyOf(p: Pick<DonePaper, 'subjectId' | 'board' | 'year' | 'series' | 'paperId'>): string {
  return doneKey(p.subjectId, p.board, p.year, p.series, p.paperId);
}

export function findDone(list: DonePaper[], key: string): DonePaper | undefined {
  return list.find((p) => doneKeyOf(p) === key);
}

export interface ToggleInput {
  subjectId: string;
  board: string;
  year: number;
  series: string;
  paperId: string;
  paperTitle: string;
}

/** Tick a paper as done, or untick it when it was already done. */
export function toggleDonePaper(input: ToggleInput): { done: boolean; record?: DonePaper } {
  const board = normaliseBoard(input.board);
  const years = Number(input.year);
  if (!input.subjectId || !board || !input.paperId || !Number.isInteger(years)) return { done: false };
  const list = loadDonePapers();
  const key = doneKey(input.subjectId, board, years, input.series, input.paperId);
  const existing = findDone(list, key);
  if (existing) {
    saveDonePapers(list.filter((p) => p.id !== existing.id));
    return { done: false };
  }
  const now = Date.now();
  const record: DonePaper = {
    id: newId(),
    subjectId: input.subjectId,
    board,
    year: years,
    series: input.series,
    paperId: input.paperId,
    paperTitle: input.paperTitle || input.paperId,
    score: null,
    total: null,
    createdAt: now,
    updatedAt: now,
  };
  saveDonePapers([record, ...list]);
  return { done: true, record };
}

export interface AddDoneInput extends ToggleInput {
  score?: unknown;
  total?: unknown;
}

/** Add a done paper from the form. An existing sitting with the same key is updated instead of duplicated. */
export function addDonePaper(input: AddDoneInput): { added: boolean; record: DonePaper } | null {
  const board = normaliseBoard(input.board);
  const years = Number(input.year);
  if (!input.subjectId || !board || !input.paperId || !Number.isInteger(years)) return null;
  const series = input.series && input.series.trim() ? input.series.trim() : CHECKLIST_SERIES;
  const list = loadDonePapers();
  const key = doneKey(input.subjectId, board, years, series, input.paperId);
  const existing = findDone(list, key);
  const score = cleanScore(input.score);
  const totalRaw = cleanScore(input.total);
  const total = totalRaw !== null && totalRaw > 0 ? totalRaw : null;
  const now = Date.now();
  if (existing) {
    const updated: DonePaper = {
      ...existing,
      paperTitle: input.paperTitle || existing.paperTitle,
      score: score !== null ? score : existing.score,
      total: total !== null ? total : existing.total,
      updatedAt: now,
    };
    saveDonePapers(list.map((p) => (p.id === existing.id ? updated : p)));
    return { added: false, record: updated };
  }
  const record: DonePaper = {
    id: newId(),
    subjectId: input.subjectId,
    board,
    year: years,
    series,
    paperId: input.paperId,
    paperTitle: input.paperTitle || input.paperId,
    score,
    total,
    createdAt: now,
    updatedAt: now,
  };
  saveDonePapers([record, ...list]);
  return { added: true, record };
}

export function updateDoneScore(id: string, scoreRaw: unknown, totalRaw: unknown): DonePaper | null {
  if (!id) return null;
  const list = loadDonePapers();
  const found = list.find((p) => p.id === id);
  if (!found) return null;
  const score = cleanScore(scoreRaw);
  const totalValue = cleanScore(totalRaw);
  const total = totalValue !== null && totalValue > 0 ? totalValue : null;
  // A score bigger than the total is a typing slip: keep the total, drop the impossible score.
  const safeScore = score !== null && total !== null && score > total ? null : score;
  const updated: DonePaper = { ...found, score: safeScore, total, updatedAt: Date.now() };
  saveDonePapers(list.map((p) => (p.id === id ? updated : p)));
  return updated;
}

export function removeDonePaper(id: string): boolean {
  const list = loadDonePapers();
  const next = list.filter((p) => p.id !== id);
  if (next.length === list.length) return false;
  saveDonePapers(next);
  return true;
}

// ----------------------------- subjects, boards and papers -----------------------------

export function trackerSubjects(app: App): string[] {
  const ids = Array.from(new Set(subjectIds(app.ws.profile)));
  return ids.length > 0 ? ids : ['chemistry'];
}

export function trackerSubjectLabel(app: App, id: string): string {
  return app.catalog.find((s) => s.id === id)?.name
    || app.catalog.find((s) => s.id === id)?.short_name
    || PAPER_SUBJECTS.find((s) => s.id === id)?.label
    || id;
}

export function defaultTrackerBoard(app: App, subjectId: string): string {
  const chosen = app.ws.profile?.exam_boards?.[subjectId];
  return normaliseBoard(chosen) || normaliseBoard(defaultBoardFor(subjectId)) || schemeForSubject(subjectId).board || 'AQA';
}

let selectionCache: { userKey: string; subjectId: string; board: string } | null = null;

export function trackerSelection(app: App): TrackerSelection {
  const subjects = trackerSubjects(app);
  const userKey = app.ws.profile?.id || 'local';
  if (selectionCache && selectionCache.userKey === userKey && subjects.includes(selectionCache.subjectId)) {
    return { subjectId: selectionCache.subjectId, board: selectionCache.board };
  }
  let saved: { subjectId?: unknown; board?: unknown } = {};
  try {
    saved = JSON.parse(localStorage.getItem(PASTPAPERS_VIEW_KEY) || '{}') as { subjectId?: unknown; board?: unknown };
  } catch {
    saved = {};
  }
  const savedSubject = typeof saved.subjectId === 'string' && subjects.includes(saved.subjectId) ? saved.subjectId : '';
  const subjectId = savedSubject || subjects[0] || 'chemistry';
  let board = defaultTrackerBoard(app, subjectId);
  if (savedSubject === subjectId && typeof saved.board === 'string' && saved.board) {
    board = normaliseBoard(saved.board) || board;
  }
  selectionCache = { userKey, subjectId, board };
  return { subjectId, board };
}

function persistSelection(sel: { userKey: string; subjectId: string; board: string }): void {
  selectionCache = sel;
  try {
    localStorage.setItem(PASTPAPERS_VIEW_KEY, JSON.stringify({ subjectId: sel.subjectId, board: sel.board }));
  } catch {
    /* storage blocked: the selection still holds for this session */
  }
}

export function setTrackerSubject(app: App, subjectId: string): TrackerSelection {
  const subjects = trackerSubjects(app);
  const nextSubject = subjects.includes(subjectId) ? subjectId : subjects[0] || 'chemistry';
  const sel = {
    userKey: app.ws.profile?.id || 'local',
    subjectId: nextSubject,
    board: defaultTrackerBoard(app, nextSubject),
  };
  persistSelection(sel);
  return { subjectId: sel.subjectId, board: sel.board };
}

export function setTrackerBoard(app: App, board: string): TrackerSelection {
  const cur = trackerSelection(app);
  const nextBoard = normaliseBoard(board) || cur.board;
  persistSelection({ userKey: app.ws.profile?.id || 'local', subjectId: cur.subjectId, board: nextBoard });
  return { subjectId: cur.subjectId, board: nextBoard };
}

export function boardOptionsFor(app: App, subjectId: string, currentBoard: string): string[] {
  const scheme = schemeForSubject(subjectId, currentBoard);
  const set = new Set<string>(['AQA', 'Edexcel', 'OCR', 'Eduqas', ...Object.keys(scheme.boards)]);
  if (scheme.board) set.add(normaliseBoard(scheme.board) || scheme.board);
  if (currentBoard) set.add(currentBoard);
  return Array.from(set);
}

export interface TrackerPaper {
  id: string;
  title: string;
}

export function paperOptionsFor(subjectId: string, board: string): TrackerPaper[] {
  const scheme = schemeForSubject(subjectId, board);
  const fromScheme = scheme.papers
    .filter((p) => p.id && p.title)
    .map((p) => ({ id: p.id, title: p.title }));
  if (fromScheme.length > 0) return fromScheme;
  const meta = PAPER_SUBJECTS.find((s) => s.id === subjectId);
  if (meta && meta.papers.length > 0) return meta.papers.map((p) => ({ id: p.id, title: p.label }));
  return [{ id: `${subjectId}-p1`, title: 'Paper 1' }];
}

/** Official past papers page for this board and subject (falls back to the board's finder). */
export function pastPaperUrlFor(subjectId: string, board: string): string {
  const scheme = schemeForSubject(subjectId, board);
  return scheme.markSchemeUrl || boardPastPaperUrl(board);
}
