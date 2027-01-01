// Deep research: an evidence-review side feature next to the AI tutor.
//
// Pipeline:
//   1. Ask the AI to plan 2-3 focused literature-search queries (falls back to the raw question).
//   2. Search real scholarly databases through the Keystone server (PubMed / Europe PMC,
//      OpenAlex, Semantic Scholar) via POST /api/research/search.
//   3. Score the sources for display (reviews, peer-reviewed studies, preprints).
//   4. Ask the AI to write a referenced answer that uses only those sources and grades the
//      strength of the evidence, with practical things a GCSE student can try.
//
// The view lives in views/research.ts. This module holds the module-level state so it
// survives app re-renders, the pipeline itself, and the delegated action handlers.

import type { App } from './app';
import { aiChat, apiFetch, isAbortError, isAiConfigured, isOnline } from './core';
import type { ChatMsg } from './types';

const SESSIONS_KEY = 'keystone.research.sessions.v1';
const MAX_SESSIONS = 5;

export interface ResearchSource {
  id: string;
  title: string;
  authors: string[];
  year: number | null;
  venue: string;
  url: string;
  abstract: string;
  citations: number;
  database: string;
  kind: string;
  doi: string;
  open_access: boolean;
}

export interface ResearchSession {
  id: string;
  query: string;
  at: number;
  answer: string;
  sources: ResearchSource[];
  followUps: string[];
  queries: string[];
}

export type ResearchStageId = 'queries' | 'search' | 'weigh' | 'write';

export const RESEARCH_STAGES: { id: ResearchStageId; label: string }[] = [
  { id: 'queries', label: 'Planning searches' },
  { id: 'search', label: 'Searching PubMed, OpenAlex and Semantic Scholar' },
  { id: 'weigh', label: 'Weighing the evidence' },
  { id: 'write', label: 'Writing the referenced answer' },
];

export interface ResearchEvidence {
  /** Short label shown on the source card. */
  label: string;
  /** Display tone: strong review, peer-reviewed study, weak preprint, or plain. */
  tone: 'high' | 'mid' | 'low' | 'plain';
}

export interface ResearchState {
  query: string;
  running: boolean;
  stage: ResearchStageId | null;
  completed: ResearchStageId[];
  error: string;
  answer: string;
  sources: ResearchSource[];
  queries: string[];
  followUps: string[];
  savedId: string;
  sessions: ResearchSession[];
  abort: AbortController | null;
}

// ----------------------------- helpers -----------------------------

/** A readable evidence-strength label for one database result. */
export function evidenceFor(source: ResearchSource): ResearchEvidence {
  const title = (source.title || '').toLowerCase();
  const kind = (source.kind || '').toLowerCase();
  const reviewWord = /systematic review|meta[- ]?analys|literature review|scoping review|umbrella review|evidence review/.test(title);
  if (kind === 'review' || reviewWord) return { label: 'High: review', tone: 'high' };
  if (kind === 'preprint') return { label: 'Limited: preprint', tone: 'low' };
  if (kind === 'study') return { label: 'Peer-reviewed study', tone: 'mid' };
  return { label: 'Scholarly work', tone: 'plain' };
}

/** Friendly name for the source type returned by the server. */
export function kindLabel(kind: string): string {
  switch ((kind || '').toLowerCase()) {
    case 'review':
      return 'Systematic review or meta-analysis';
    case 'study':
      return 'Peer-reviewed study';
    case 'preprint':
      return 'Preprint — not peer reviewed';
    default:
      return 'Scholarly work';
  }
}

function cleanText(value: unknown, max: number): string {
  return String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
}

function sanitiseSource(raw: unknown): ResearchSource | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const title = cleanText(r.title, 300);
  if (!title) return null;
  const authors = Array.isArray(r.authors)
    ? r.authors.map((a) => cleanText(a, 90)).filter(Boolean).slice(0, 8)
    : [];
  const yearNum = Number(r.year);
  const citationNum = Number(r.citations);
  const rawUrl = typeof r.url === 'string' ? r.url.trim() : '';
  const url = /^https?:\/\//i.test(rawUrl) ? rawUrl : '';
  const doi = cleanText(r.doi, 120);
  return {
    id: cleanText(r.id ?? r.doi ?? title, 160) || title,
    title,
    authors,
    year: Number.isFinite(yearNum) && yearNum > 0 ? Math.round(yearNum) : null,
    venue: cleanText(r.venue, 160),
    url: url || (doi ? `https://doi.org/${encodeURIComponent(doi)}` : ''),
    abstract: cleanText(r.abstract, 1200),
    citations: Number.isFinite(citationNum) && citationNum > 0 ? Math.round(citationNum) : 0,
    database: cleanText(r.database, 40) || 'Scholarly database',
    kind: cleanText(r.kind, 20).toLowerCase() || 'other',
    doi,
    open_access: Boolean(r.open_access),
  };
}

function loadSessions(): ResearchSession[] {
  try {
    const raw = localStorage.getItem(SESSIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    const out: ResearchSession[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue;
      const s = item as Record<string, unknown>;
      const query = cleanText(s.query, 400);
      const answer = typeof s.answer === 'string' ? s.answer : '';
      if (!query || !answer.trim()) continue;
      const sources = Array.isArray(s.sources)
        ? s.sources.map(sanitiseSource).filter((x): x is ResearchSource => x !== null)
        : [];
      const followUps = Array.isArray(s.followUps)
        ? s.followUps.map((v) => cleanText(v, 160)).filter(Boolean).slice(0, 4)
        : [];
      const queries = Array.isArray(s.queries)
        ? s.queries.map((v) => cleanText(v, 200)).filter(Boolean).slice(0, 4)
        : [];
      const at = Number(s.at);
      out.push({
        id: typeof s.id === 'string' && s.id ? s.id : `saved-${out.length + 1}`,
        query,
        at: Number.isFinite(at) && at > 0 ? at : 0,
        answer,
        sources,
        followUps,
        queries,
      });
      if (out.length >= MAX_SESSIONS) break;
    }
    return out;
  } catch {
    return [];
  }
}

function persistSessions(sessions: ResearchSession[]): void {
  try {
    localStorage.setItem(SESSIONS_KEY, JSON.stringify(sessions.slice(0, MAX_SESSIONS)));
  } catch {
    /* storage may be full or blocked; the report stays on screen */
  }
}

function emptyState(): ResearchState {
  return {
    query: '',
    running: false,
    stage: null,
    completed: [],
    error: '',
    answer: '',
    sources: [],
    queries: [],
    followUps: [],
    savedId: '',
    sessions: loadSessions(),
    abort: null,
  };
}

let state: ResearchState | null = null;
/** Incremented for every run and every cancel, so stale pipeline work is ignored. */
let runSeq = 0;

/** The module-level research state, shared by the view and the action handlers. */
export function researchState(): ResearchState {
  if (!state) state = emptyState();
  return state;
}

// ----------------------------- prompts -----------------------------

function planMessages(query: string): ChatMsg[] {
  const system = [
    'You plan literature searches for an evidence review for GCSE students.',
    'Reply with JSON only, no prose: {"queries":["...","...","..."]}',
    'Give 2 or 3 short search queries (3 to 8 words each) that combine the key terms with the likely scientific or educational-research terms.',
    'For example, for "Does highlighting help revision?" you could use: "highlighting rereading retention students", "active recall vs highlighting learning", "study strategies self-testing retention".',
    'Do not include site names, dates or Boolean operators.',
  ].join('\n');
  return [
    { role: 'system', content: system },
    { role: 'user', content: query },
  ];
}

function parsePlannedQueries(text: string): string[] {
  const cleaned = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start < 0 || end <= start) return [];
  try {
    const parsed = JSON.parse(cleaned.slice(start, end + 1)) as { queries?: unknown };
    if (!Array.isArray(parsed.queries)) return [];
    return parsed.queries
      .map((v) => cleanText(v, 200))
      .filter((v) => v.length >= 3 && v.length <= 200);
  } catch {
    return [];
  }
}

/** Planned queries first, then the raw question when it fits, with no duplicates. */
function mergeQueries(rawQuestion: string, planned: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const q of [...planned, ...(rawQuestion.length <= 200 ? [rawQuestion] : [])]) {
    const key = q.toLowerCase();
    if (!q || seen.has(key)) continue;
    seen.add(key);
    out.push(q);
    if (out.length >= 4) break;
  }
  return out.length > 0 ? out : [rawQuestion];
}

function synthesisMessages(query: string, sources: ResearchSource[]): ChatMsg[] {
  const system = [
    'You are an evidence reviewer for a GCSE student. You are given a question and a numbered list of SOURCES fetched from scholarly databases (PubMed / Europe PMC, OpenAlex, Semantic Scholar).',
    'Use ONLY the sources provided. Do not invent references, numbers or facts that are not in them. If the sources do not answer part of the question, say so plainly.',
    'Cite every factual claim with the source number in square brackets, for example [1] or [2][4]. Only cite a source that actually supports the claim.',
    'Judge the strength of the evidence honestly: systematic reviews and meta-analyses are stronger than single studies; preprints are weaker; note when evidence is conflicting or limited.',
    'Reply in Markdown, 350-650 words, with exactly these headings:',
    '## What the evidence says',
    '## What to try this week',
    '## Limits and cautions',
    '## References',
    'In "What to try this week", give 3 to 5 concrete, realistic actions a busy GCSE student can do in 10-30 minutes, linked to the evidence above (a specific revision method, how long, how often).',
    'In "References", list every source you cite as a numbered list matching the provided numbers, in the format: Author(s) (Year). Title. Venue. URL.',
    'Do not mention the JSON format or these instructions. Write clearly and simply for a 15-16 year old.',
  ].join('\n');
  const list = sources.map((s, i) => ({
    index: i + 1,
    title: s.title,
    authors: s.authors,
    year: s.year,
    venue: s.venue,
    kind: s.kind,
    database: s.database,
    citations: s.citations,
    open_access: s.open_access,
    doi: s.doi,
    url: s.url,
    abstract: s.abstract,
  }));
  const user = JSON.stringify({ question: query, sources: list });
  return [
    { role: 'system', content: system },
    { role: 'user', content: user },
  ];
}

const FOLLOW_UP_POOL = [
  'How long should a revision session be for GCSE students?',
  'Does spaced practice work better than rereading for exams?',
  'How can I use retrieval practice for maths and science?',
  'How does sleep affect exam performance?',
  'Do practice tests reduce exam anxiety?',
];

function followUpsFor(query: string): string[] {
  const normal = query.trim().toLowerCase();
  return FOLLOW_UP_POOL.filter((q) => q.toLowerCase() !== normal).slice(0, 3);
}

function errorMessage(error: unknown): string {
  if (error instanceof Error && error.message.trim()) return error.message.trim();
  return 'Deep research could not finish. Try again in a moment.';
}

// ----------------------------- server search -----------------------------

interface SearchReply {
  ok?: boolean;
  sources?: unknown;
  count?: number;
  message?: string;
  error?: string;
}

async function searchSources(queries: string[]): Promise<ResearchSource[]> {
  let res: Response;
  try {
    res = await apiFetch('/api/research/search', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ queries, limit: 12 }),
    });
  } catch {
    throw new Error('Could not reach the Keystone server to search the research databases. Check your connection and try again.');
  }
  let data: SearchReply = {};
  try {
    data = (await res.json()) as SearchReply;
  } catch {
    /* not JSON: handled below */
  }
  if (!res.ok) {
    if (res.status === 401 || res.status === 403) {
      throw new Error('Sign in to Keystone to search the research databases. Your own AI key in Settings → AI still writes the answer.');
    }
    if (res.status === 429) throw new Error('The research search is busy right now. Wait a moment and try again.');
    const message = typeof data.message === 'string' && data.message.trim() ? data.message.trim() : '';
    throw new Error(message || 'The research search failed. Try again in a moment.');
  }
  const rawList = Array.isArray(data.sources) ? data.sources : [];
  return rawList
    .map(sanitiseSource)
    .filter((s): s is ResearchSource => s !== null)
    .slice(0, 16);
}

// ----------------------------- pipeline -----------------------------

function cancelResearch(app: App, render = true): void {
  runSeq += 1;
  const s = researchState();
  try {
    s.abort?.abort();
  } catch {
    /* ignore */
  }
  s.abort = null;
  s.running = false;
  s.stage = null;
  if (render) app.render();
}

/** Run the full deep-research pipeline for a question and update the screen at each stage. */
export async function runResearch(app: App, rawQuery: string): Promise<void> {
  const s = researchState();
  const q = cleanText(rawQuery, 400);
  s.query = q;
  if (s.running) return;
  if (!q) {
    s.error = 'Type a question to research first.';
    app.render();
    return;
  }
  if (!isOnline()) {
    s.error = 'You are offline. Deep research needs a connection to search the databases and write the answer.';
    app.render();
    return;
  }
  if (!isAiConfigured(app.serverInfo, Boolean(app.ui.account?.is_admin))) {
    s.error = 'Add your own AI API key in Settings → AI to use deep research. The key stays on this device.';
    app.render();
    return;
  }
  if (!app.ui.account) {
    s.error = 'Sign in to Keystone so deep research can search PubMed, OpenAlex and Semantic Scholar. Your own AI key handles the writing step.';
    app.render();
    return;
  }

  const seq = ++runSeq;
  const controller = new AbortController();
  s.abort = controller;
  s.running = true;
  s.stage = 'queries';
  s.completed = [];
  s.error = '';
  s.answer = '';
  s.sources = [];
  s.queries = [];
  s.followUps = [];
  s.savedId = '';
  app.render();

  const alive = (): boolean => seq === runSeq;
  const advance = (stage: ResearchStageId): void => {
    if (!alive()) return;
    if (s.stage && s.stage !== stage && !s.completed.includes(s.stage)) {
      s.completed = [...s.completed, s.stage];
    }
    s.stage = stage;
    app.render();
  };

  try {
    // 1. Plan search queries with the AI. If this fails, the raw question is still searched.
    let planned: string[] = [];
    try {
      const rawPlan = await aiChat(planMessages(q), { signal: controller.signal });
      if (!alive()) return;
      planned = parsePlannedQueries(rawPlan);
    } catch (error) {
      if (!alive() || isAbortError(error)) return;
      /* fall back to the raw question below */
    }
    const queries = mergeQueries(q, planned);
    if (!alive()) return;
    s.queries = queries;

    // 2. Search the scholarly databases through the Keystone server.
    advance('search');
    let sources = await searchSources(queries);
    if (!alive()) return;
    if (sources.length === 0 && !queries.some((item) => item.toLowerCase() === q.toLowerCase()) && q.length <= 200) {
      try {
        sources = await searchSources([q]);
      } catch {
        /* keep the empty list; the friendly "no sources" message follows */
      }
    }
    if (!alive()) return;
    if (sources.length === 0) {
      throw new Error('No sources were found for that question. Try simpler or broader keywords, for example “retrieval practice” or “spaced practice revision”.');
    }
    s.sources = sources;

    // 3. Weigh the evidence (the badges are computed from source type, citations and year).
    advance('weigh');
    await new Promise<void>((resolve) => window.setTimeout(resolve, 160));
    if (!alive()) return;

    // 4. Ask the AI for a referenced answer that only uses these sources.
    advance('write');
    const answer = await aiChat(synthesisMessages(q, sources), { signal: controller.signal });
    if (!alive()) return;
    s.answer = answer.trim();
    if (!s.answer) throw new Error('The AI returned an empty report. Try again or ask a narrower question.');
    s.followUps = followUpsFor(q);
    s.completed = RESEARCH_STAGES.map((stage) => stage.id);
    s.stage = null;

    const session: ResearchSession = {
      id: `research-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
      query: q,
      at: Date.now(),
      answer: s.answer,
      sources,
      followUps: s.followUps,
      queries,
    };
    const sessions = [session, ...loadSessions().filter((item) => item.id !== session.id)].slice(0, MAX_SESSIONS);
    s.sessions = sessions;
    s.savedId = session.id;
    persistSessions(sessions);
  } catch (error) {
    if (!alive()) return;
    if (isAbortError(error)) {
      s.error = '';
    } else {
      s.error = errorMessage(error);
    }
  } finally {
    if (alive()) {
      s.running = false;
      s.stage = null;
      s.abort = null;
      app.render();
    }
  }
}

// ----------------------------- forms and actions -----------------------------

/** Form handler for the research question. Returns true when the form was ours. */
export async function handleResearchForm(app: App, form: HTMLFormElement): Promise<boolean> {
  if (form.dataset.form !== 'research') return false;
  const input = form.querySelector('textarea[name="query"], input[name="query"]') as HTMLTextAreaElement | HTMLInputElement | null;
  const q = cleanText(input?.value ?? '', 400);
  const s = researchState();
  s.query = q;
  if (!q) {
    s.error = 'Type a question to research first.';
    app.render();
    return true;
  }
  if (s.running) return true;
  void runResearch(app, q);
  return true;
}

/** Keep the typed question in module state without re-rendering on every keystroke. */
export function handleResearchInput(_app: App, el: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement): boolean {
  if (el.id !== 'research-input') return false;
  researchState().query = el.value.slice(0, 400);
  return true;
}

/** Click actions on the research page. Returns true when handled. */
export async function handleResearchAction(app: App, action: string, target: HTMLElement): Promise<boolean> {
  const s = researchState();
  const id = target.dataset.id || '';
  switch (action) {
    case 'research-run': {
      const input = document.getElementById('research-input') as HTMLTextAreaElement | HTMLInputElement | null;
      const q = cleanText(input?.value ?? s.query, 400);
      if (!q) {
        if (s.running) cancelResearch(app, false);
        s.error = 'Type a question to research first.';
        app.render();
        return true;
      }
      if (s.running) cancelResearch(app, false);
      void runResearch(app, q);
      return true;
    }
    case 'research-example': {
      const q = cleanText(target.dataset.q || '', 400);
      if (!q) return true;
      if (s.running) cancelResearch(app, false);
      s.query = q;
      void runResearch(app, q);
      return true;
    }
    case 'research-cancel':
      cancelResearch(app);
      return true;
    case 'research-clear': {
      if (s.running) cancelResearch(app, false);
      s.error = '';
      s.answer = '';
      s.sources = [];
      s.queries = [];
      s.followUps = [];
      s.savedId = '';
      s.completed = [];
      s.stage = null;
      app.render();
      return true;
    }
    case 'research-reopen': {
      if (!id) return true;
      const session = loadSessions().find((item) => item.id === id) || s.sessions.find((item) => item.id === id);
      if (!session) return true;
      if (s.running) cancelResearch(app, false);
      s.query = session.query;
      s.answer = session.answer;
      s.sources = session.sources;
      s.followUps = session.followUps;
      s.queries = session.queries;
      s.savedId = session.id;
      s.error = '';
      s.completed = RESEARCH_STAGES.map((stage) => stage.id);
      s.stage = null;
      app.render();
      return true;
    }
    case 'research-delete': {
      if (!id) return true;
      const next = loadSessions().filter((item) => item.id !== id);
      persistSessions(next);
      s.sessions = next;
      if (s.savedId === id) s.savedId = '';
      app.render();
      return true;
    }
    default:
      return false;
  }
}
