// Event handlers for the study views added in Keystone 0.2:
// RAG tracker, knowledge organisers, past-paper practice, Pomodoro and timetable.
// They run before the original handlers in actions.ts so the large existing
// action switch stays untouched.

import type { App } from './app';
import { openAiCards, sendTutorMessage } from './actions';
import { clearDeviceWorkspace, command, getCloudMeta, isOnline, localApiBase, saveCloudMeta } from './core';
import { activeDecks, activeNotes, subjectIds } from './derive';
import { KNOWLEDGE } from './data/ko';
import { PAPER_QUESTIONS } from './data/papers';
import { firstPaperId } from './data/paperSubjects';
import { questionInRagTopic } from './data/topicAliases';
import type { KnowledgeEntry, PaperQuestion } from './data/schema';
import { clampConfig, loadPomo, modeMinutes, nextAfterFinish, savePomo } from './pomodoro';
import type { PomoTarget } from './pomodoro';
import { findSubtopic, subtopicSelectHtml } from './taskLinks';
import {
  defaultRevisionSubjects, importIcsText, loadCalendar, loadRevisionStore, normalizeRevisionConfig,
  saveCalendar, saveRevisionStore, type RevisionConfig, type RevisionOverride,
} from './revision';
import { currentPlan } from './views/timetable';
import { activeRagMarks, markFor, ragSubjects, sheetsForSubject } from './views/rag';
import { findKnowledgeForTopic } from './views/knowledge';
import { clearLiveCache, noteBelongsToSubject, updateLiveBlock } from './views/notes';
import type { Note, RagLevel, Route } from './types';
import type { PomodoroMode, SelfMark } from './uistate';

const PAPER_RESULTS_KEY = 'keystone.papers.v1';

export function loadPaperResults(): Record<string, SelfMark> {
  try {
    const raw = localStorage.getItem(PAPER_RESULTS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, string>;
    const out: Record<string, SelfMark> = {};
    for (const [id, mark] of Object.entries(parsed || {})) {
      if (mark === 'full' || mark === 'partial' || mark === 'none') out[id] = mark;
    }
    return out;
  } catch {
    return {};
  }
}

function savePaperResults(results: Record<string, SelfMark>): void {
  try {
    localStorage.setItem(PAPER_RESULTS_KEY, JSON.stringify(results));
  } catch {
    // Storage blocked: results still last for this session.
  }
}

function go(app: App, route: Route): void {
  app.go(route);
}

/** Remember the row last rated so R / A / G keyboard shortcuts keep working after a re-render. */
let lastRagRow: string | null = null;

function ragSet(app: App, ds: DOMStringMap): void {
  const subjectId = ds.subject || '';
  const subtopicId = ds.subtopic || '';
  const paperId = ds.paper || '';
  const topicId = ds.topic || '';
  const wanted = ds.status as RagLevel;
  if (!subjectId || !subtopicId || !wanted) return;
  const marks = activeRagMarks(app);
  const existing = markFor(marks, subjectId, subtopicId);
  const next: RagLevel = existing?.status === wanted ? 'untested' : wanted;
  const res = command('upsert_rag', {
    input: { subject_id: subjectId, paper_id: paperId, topic_id: topicId, subtopic_id: subtopicId, status: next, note: existing?.note || null },
  });
  app.applyState(res.state);
  lastRagRow = `${subjectId}:${subtopicId}`;
  app.refreshAnalytics();
  app.scheduleCloudSync();
  if (next === 'red') app.toast('Marked Red. It now leads your revision queue.', 'info');
  else if (next === 'amber') app.toast('Marked Amber. Give it another pass soon.', 'info');
  else if (next === 'green') app.toast('Marked Green. Confident — well done.', 'success');
  else app.toast('Rating cleared.', 'info');
  app.render();
}

// ----------------------------- focus targets -----------------------------

function startFocusClock(app: App): void {
  const cfg = app.ui.pomodoro;
  const total = cfg.focusMin * 60;
  app.ui.focus = { mode: 'focus', total, remaining: total, running: true, round: app.ui.focus.round, endsAt: Date.now() + total * 1000 };
  app.persistUi();
}

function setPomoTarget(app: App, target: PomoTarget | null): void {
  const store = loadPomo();
  store.config = app.ui.pomodoro;
  store.target = target;
  store.subjectId = target?.subjectId || null;
  savePomo(store);
}

/** Combined Science uses the Chemistry paper workspace by default. */
function paperWorkspaceId(subjectId: string): string {
  return subjectId === 'combined-science' ? 'chemistry' : subjectId;
}

function prepareSubjectWorkspace(app: App, subjectId: string): void {
  app.ui.knowledge.openId = null;
  app.ui.papers.subjectId = paperWorkspaceId(subjectId);
  app.ui.papers.topic = 'all';
  app.ui.papers.attempt = null;
}

function openSubjectPage(app: App, subjectId: string): void {
  if (!subjectId) return;
  app.flushNoteSave();
  prepareSubjectWorkspace(app, subjectId);
  app.ui.subjectPage = { id: subjectId, tab: 'rag', openTopicId: null, focusTopicId: null, focusSubtopicId: null };
  app.ui.modal = null;
  go(app, 'subject');
}

function startStudyTask(app: App, taskId: string): void {
  const task = app.ws.tasks.find((t) => t.id === taskId && !t.deleted);
  if (!task) {
    app.toast('That task no longer exists.', 'info');
    return;
  }
  startFocusClock(app);
  if (!task.subject_id) {
    setPomoTarget(app, null);
    app.toast(`Focus started: ${task.title}`, 'success');
    if (app.ui.route !== 'study') go(app, 'study');
    else app.render();
    return;
  }
  const subjectId = task.subject_id;
  const ref = task.subtopic_id ? findSubtopic(app, subjectId, task.subtopic_id, task.topic_id, task.paper_id) : null;
  setPomoTarget(app, {
    subjectId,
    taskId: task.id,
    taskTitle: task.title,
    paperId: ref?.paperId || task.paper_id || null,
    topicId: ref?.topicId || task.topic_id || null,
    subtopicId: ref?.subtopicId || task.subtopic_id || null,
    label: ref?.subtopicTitle || task.title,
  });
  prepareSubjectWorkspace(app, subjectId);
  app.flushNoteSave();
  app.ui.subjectPage = {
    id: subjectId,
    tab: 'rag',
    openTopicId: ref?.topicId || null,
    focusTopicId: ref?.topicId || task.topic_id || null,
    focusSubtopicId: ref?.subtopicId || null,
  };
  app.ui.modal = null;
  go(app, 'subject');
  app.toast(ref ? `Focus started: ${task.title}` : `Focus started: ${task.title}.`, 'success');
}

function startStudySubject(app: App, subjectId: string): void {
  const subject = app.catalog.find((s) => s.id === subjectId);
  if (!subject) return;
  startFocusClock(app);
  setPomoTarget(app, { subjectId, label: subject.name });
  prepareSubjectWorkspace(app, subjectId);
  app.flushNoteSave();
  app.ui.subjectPage = { id: subjectId, tab: 'rag', openTopicId: null, focusTopicId: null, focusSubtopicId: null };
  app.ui.modal = null;
  go(app, 'subject');
  app.toast(`Focus started: ${subject.name}`, 'success');
}

function clearStudyTarget(app: App): void {
  setPomoTarget(app, null);
  app.toast('Study target cleared.', 'info');
  app.render();
}

function subjectTab(app: App, subjectId: string, tab: string): void {
  const sp = app.ui.subjectPage;
  const next = tab === 'organisers' || tab === 'flashcards' || tab === 'papers' || tab === 'notes' ? tab : 'rag';
  sp.id = subjectId || sp.id;
  if (!sp.id) return;
  sp.tab = next;
  if (next === 'papers') {
    app.ui.papers.subjectId = paperWorkspaceId(sp.id);
    app.ui.papers.attempt = null;
  }
  if (next === 'flashcards') app.ui.recallSubject = sp.id;
  if (next === 'notes') {
    app.flushNoteSave();
    app.ui.notes.subjectFilter = sp.id;
    app.ui.notes.tagFilter = '';
    app.ui.notes.search = '';
    app.ui.notes.editingBlock = null;
    clearLiveCache();
    const notes = activeNotes(app.ws).filter((n) => noteBelongsToSubject(app, n, sp.id || ''));
    const current = notes.find((n) => n.id === app.ui.notes.draft?.id);
    if (current) {
      // keep the open note
    } else if (notes.length > 0) {
      app.loadNoteDraft(notes[0]);
    } else {
      app.ui.notes.draft = null;
      app.ui.notes.selectedId = null;
      app.ui.noteLinks = null;
    }
  }
  app.render();
}

function writeSubjectNote(app: App, ds: DOMStringMap): void {
  const subjectId = ds.subject || app.ui.subjectPage.id || '';
  if (!subjectId) return;
  app.flushNoteSave();
  const title = (ds.title || 'Untitled note').trim().slice(0, 120) || 'Untitled note';
  const topicTitle = ds.topicTitle || '';
  const existing = activeNotes(app.ws).find((n) => noteBelongsToSubject(app, n, subjectId) && n.title.trim().toLowerCase() === title.toLowerCase());
  let note: Note | undefined = existing;
  let created = false;
  try {
    if (!note) {
      const slug = topicTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'revision';
      const body = `## ${title}\n\n${topicTitle ? `Topic: ${topicTitle}\n` : ''}`;
      const res = command<{ note: Note }>('upsert_note', { input: { title, body, folder: subjectId, tags: [subjectId, slug] } });
      app.applyState(res.state);
      note = res.data.note;
      created = true;
      app.refreshAnalytics();
      app.scheduleCloudSync();
    }
    app.ui.notes.subjectFilter = subjectId;
    app.ui.notes.tagFilter = '';
    app.ui.notes.search = '';
    app.ui.notes.mode = 'live';
    app.ui.notes.editingBlock = null;
    clearLiveCache();
    app.loadNoteDraft(note as Note);
    app.ui.subjectPage.id = subjectId;
    app.ui.subjectPage.tab = 'notes';
    app.ui.recallSubject = subjectId;
    app.ui.knowledge.openId = null;
    app.focusAfter = '#note-title-input';
    app.render();
    app.toast(created ? 'Note created.' : 'Note open.', 'success');
  } catch (error) {
    app.toast(error instanceof Error ? error.message : String(error), 'error');
  }
}

function subjectNewCard(app: App, ds: DOMStringMap): void {
  const subjectId = ds.subject || app.ui.subjectPage.id || '';
  if (!subjectId) return;
  const subject = app.catalog.find((s) => s.id === subjectId);
  if (!subject) return;
  app.ui.recallSubject = subjectId;
  const decks = activeDecks(app.ws);
  let deck = decks.find((d) => d.subject_id === subjectId) || null;
  try {
    if (!deck) {
      const res = command<{ deck: { id: string } }>('upsert_deck', { input: { title: `${subject.name} · Cards`, subject_id: subjectId, description: '' } });
      app.applyState(res.state);
      deck = res.data.deck as (typeof decks)[number];
      app.scheduleCloudSync();
    }
    const topicTitle = ds.topicTitle || '';
    const subtopicTitle = ds.subtopicTitle || '';
    const tags = [subjectId, topicTitle, subtopicTitle]
      .filter(Boolean)
      .map((v) => v.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''))
      .filter((v, i, arr) => v && arr.indexOf(v) === i)
      .slice(0, 4);
    app.ui.cardDraft = {
      deck_id: deck.id,
      card_type: 'basic',
      front: '',
      back: '',
      explanation: '',
      tags: tags.join(', '),
      context: subtopicTitle || topicTitle || subject.name,
    };
    app.ui.modal = 'card';
    app.focusAfter = '#card-front';
    app.render();
  } catch (error) {
    app.toast(error instanceof Error ? error.message : String(error), 'error');
  }
}

function subjectAiCards(app: App, ds: DOMStringMap): void {
  const subjectId = ds.subject || app.ui.subjectPage.id || '';
  if (!subjectId) return;
  const subject = app.catalog.find((s) => s.id === subjectId);
  const deck = activeDecks(app.ws).find((d) => d.subject_id === subjectId);
  const topic = [ds.topicTitle || '', ds.subtopicTitle || ''].filter(Boolean).join(' — ') || subject?.name || '';
  openAiCards(app, { subjectId, deckId: deck?.id || '', topic, count: 8 });
}

function subjectPractise(app: App, ds: DOMStringMap): void {
  const subjectId = ds.subject || app.ui.subjectPage.id || '';
  if (!subjectId) return;
  const topicTitle = ds.topicTitle || '';
  const p = app.ui.papers;
  const searchIds = subjectId === 'combined-science' ? ['chemistry', 'biology', 'physics'] : [subjectId];
  p.subjectId = searchIds[0];
  const match = topicTitle ? PAPER_QUESTIONS.find((q) => searchIds.includes(q.subjectId) && questionInRagTopic(q.subjectId, topicTitle, q.topic)) : undefined;
  if (match) p.subjectId = match.subjectId;
  p.paper = match?.paper || firstPaperId(p.subjectId);
  p.topic = match?.topic || 'all';
  p.tier = 'all';
  p.openId = null;
  p.attempt = null;
  p.answer = '';
  app.ui.subjectPage.id = subjectId;
  app.ui.subjectPage.tab = 'papers';
  app.render();
}

function smartPick(app: App, subjectId: string): void {
  const sheets = sheetsForSubject(app, subjectId);
  if (sheets.length === 0) return;
  const marks = activeRagMarks(app);
  let pick: { paperId: string; topicId: string; subtopicId: string; title: string; status: RagLevel } | null = null;
  const order: RagLevel[] = ['red', 'amber', 'untested', 'green'];
  for (const level of order) {
    for (const sheet of sheets) {
      for (const paper of sheet.papers) {
        for (const topic of paper.topics) {
          for (const sub of topic.subtopics) {
            const status = markFor(marks, sheet.subjectId, sub.id)?.status || 'untested';
            if (status === level) {
              pick = { paperId: paper.id, topicId: topic.id, subtopicId: sub.id, title: sub.title, status };
              break;
            }
          }
          if (pick) break;
        }
        if (pick) break;
      }
      if (pick) break;
    }
    if (pick) break;
  }
  if (!pick) {
    app.toast('Every subtopic in this subject is already Green.', 'success');
    return;
  }
  startFocusClock(app);
  setPomoTarget(app, { subjectId, paperId: pick.paperId, topicId: pick.topicId, subtopicId: pick.subtopicId, label: pick.title });
  prepareSubjectWorkspace(app, subjectId);
  app.flushNoteSave();
  app.ui.subjectPage = { id: subjectId, tab: 'rag', openTopicId: pick.topicId, focusTopicId: pick.topicId, focusSubtopicId: pick.subtopicId };
  app.ui.modal = null;
  go(app, 'subject');
  app.toast(`Focus block started: ${pick.title}${pick.status === 'red' ? ' (Red)' : pick.status === 'amber' ? ' (Amber)' : ''}.`, 'success');
}

function levelFilter(status: RagLevel): 'all' | 'red' | 'amber' | 'green' | 'untested' {
  return status;
}

function openRagFromEntry(app: App, entry: KnowledgeEntry): void {
  const subjects = ragSubjects(app);
  const subject = subjects.find((s) => s.subjectId === entry.subjectId) || subjects.find((s) => s.papers.some((p) => p.topics.some((t) => t.title.toLowerCase() === entry.topic.toLowerCase())));
  if (!subject) {
    go(app, 'rag');
    return;
  }
  const topic = subject.papers.flatMap((p) => p.topics).find((t) => t.title.toLowerCase() === entry.topic.toLowerCase());
  app.ui.rag.subjectId = subject.subjectId;
  app.ui.rag.openTopic = topic?.id || null;
  app.ui.rag.filter = 'all';
  go(app, 'rag');
}

function paperPool(app: App): PaperQuestion[] {
  const p = app.ui.papers;
  let pool = PAPER_QUESTIONS.filter((q) => q.subjectId === p.subjectId && q.paper === p.paper);
  if (p.topic !== 'all') pool = pool.filter((q) => q.topic === p.topic);
  if (p.tier !== 'all') pool = pool.filter((q) => q.tier === 'both' || q.tier === p.tier);
  return pool;
}

function topicWeaknessScore(app: App, subjectId: string, topicTitle: string): number {
  const subject = ragSubjects(app).find((s) => s.subjectId === subjectId);
  if (!subject) return 0;
  const marks = activeRagMarks(app);
  let score = 0;
  for (const paper of subject.papers) {
    for (const topic of paper.topics) {
      if (!questionInRagTopic(subjectId, topic.title, topicTitle)) continue;
      for (const sub of topic.subtopics) {
        const mark = marks.find((m) => m.id === `${subjectId}:${sub.id}`);
        if (mark?.status === 'red') score += 3;
        else if (mark?.status === 'amber') score += 1;
      }
    }
  }
  return score;
}

function startPracticeSet(app: App, idsOverride?: string[]): void {
  const p = app.ui.papers;
  const pool = paperPool(app);
  let ids: string[];
  if (idsOverride && idsOverride.length > 0) {
    ids = idsOverride.filter((id) => PAPER_QUESTIONS.some((q) => q.id === id));
  } else {
    const ranked = pool.map((q, index) => ({ q, index, score: topicWeaknessScore(app, q.subjectId, q.topic) }))
      .sort((a, b) => b.score - a.score || a.index - b.index)
      .map((x) => x.q.id);
    ids = ranked.slice(0, 10);
  }
  if (ids.length === 0) {
    app.toast('No questions match these filters.', 'info');
    return;
  }
  p.attempt = { ids, index: 0, marks: {}, revealed: false, startedAt: Date.now(), seconds: {} };
  p.answer = '';
  p.openId = null;
  app.render();
  const main = document.querySelector('#main-scroll') as HTMLElement | null;
  if (main) main.scrollTop = 0;
}

function finishAttemptIfDone(app: App): void {
  const attempt = app.ui.papers.attempt;
  if (!attempt) return;
  if (attempt.index >= attempt.ids.length) {
    const merged = { ...loadPaperResults(), ...attempt.marks };
    app.ui.papers.results = merged;
    savePaperResults(merged);
  }
}

// ----------------------------- calendar & revision helpers -----------------------------

async function handleCalendarFile(app: App, input: HTMLInputElement): Promise<void> {
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;
  try {
    const text = await file.text();
    const res = importIcsText(text, app.catalog, Date.now(), file.name);
    if (!res.ok) {
      app.ui.timetableNotice = { message: res.error, ok: false };
      app.toast(res.error, 'error');
      app.render();
      return;
    }
    saveCalendar(res.calendar);
    app.ui.timetable.weekOffset = 0;
    const mapped = res.calendar.events.filter((e) => e.k).length;
    const message = `Imported ${res.calendar.events.length} events from ${file.name} (${mapped} matched to subjects). School timetable is on.`;
    app.ui.timetableNotice = { message, ok: true };
    app.toast('School calendar imported. Timetable on.', 'success');
    app.render();
  } catch {
    const message = 'Could not read that file. Choose a school calendar .ics file.';
    app.ui.timetableNotice = { message, ok: false };
    app.toast(message, 'error');
    app.render();
  }
}

function saveRevisionConfig(app: App, patch: (config: RevisionConfig) => RevisionConfig): RevisionConfig {
  const store = loadRevisionStore();
  const fallback = defaultRevisionSubjects(subjectIds(app.ws.profile));
  const base = normalizeRevisionConfig(store.config, fallback);
  const next = patch(base);
  store.config = next;
  saveRevisionStore(store);
  return next;
}

function logFocusSession(app: App, minutes: number): void {
  const store = loadPomo();
  store.config = app.ui.pomodoro;
  const label = store.target?.taskTitle || store.target?.label || null;
  store.log.push({ at: Date.now(), minutes, mode: 'focus', subjectId: store.target?.subjectId || store.subjectId, label });
  store.log = store.log.slice(-200);
  savePomo(store);
}

function setFocusMode(app: App, mode: PomodoroMode, resetRound = false): void {
  const cfg = app.ui.pomodoro;
  const mins = modeMinutes(cfg, mode);
  app.ui.focus = { mode, total: mins * 60, remaining: mins * 60, running: false, round: resetRound ? 0 : app.ui.focus.round, endsAt: null };
  app.persistUi();
  app.render();
}

/** Click actions. Returns true when the action was handled here. */
export function handleStudyAction(app: App, action: string, target: HTMLElement): boolean {
  const ds = target.dataset;
  const id = ds.id || '';
  switch (action) {
    // ---------------- RAG tracker ----------------
    case 'rag-subject':
      app.ui.rag.subjectId = id;
      app.ui.rag.openTopic = null;
      app.ui.rag.filter = 'all';
      app.render();
      return true;
    case 'rag-filter':
      app.ui.rag.filter = (ds.filter as 'all' | 'red' | 'amber' | 'green' | 'untested') || 'all';
      app.render();
      return true;
    case 'rag-topic': {
      const current = app.ui.rag.openTopic;
      app.ui.rag.openTopic = current === id ? '' : id;
      app.render();
      return true;
    }
    case 'rag-set':
      ragSet(app, ds);
      return true;
    case 'rag-smart-pick':
      smartPick(app, ds.subject || app.ui.rag.subjectId);
      return true;
    case 'rag-learn': {
      const subjectId = ds.subject || 'all';
      const topic = ds.topic || '';
      const entry = findKnowledgeForTopic(subjectId, topic);
      app.ui.knowledge.subjectId = entry?.subjectId || subjectId;
      app.ui.knowledge.query = entry ? entry.topic : topic;
      app.ui.knowledge.openId = entry ? entry.id : null;
      app.ui.knowledge.tab = 'organisers';
      app.focusAfter = entry ? `#${entry.id}` : null;
      go(app, 'knowledge');
      return true;
    }
    case 'rag-practice': {
      const subjectId = ds.subject || 'chemistry';
      const topic = ds.topic || 'all';
      app.ui.papers.subjectId = subjectId;
      const match = topic !== 'all' ? PAPER_QUESTIONS.find((q) => q.subjectId === subjectId && questionInRagTopic(subjectId, topic, q.topic)) : undefined;
      app.ui.papers.paper = match?.paper || firstPaperId(subjectId);
      app.ui.papers.topic = match?.topic || 'all';
      app.ui.papers.tier = 'all';
      app.ui.papers.openId = null;
      app.ui.papers.attempt = null;
      go(app, 'papers');
      return true;
    }

    // ---------------- Subject workspace ----------------
    case 'open-subject-page':
      openSubjectPage(app, id);
      return true;
    case 'subject-tab':
      subjectTab(app, id || app.ui.subjectPage.id || '', ds.tab || 'rag');
      return true;
    case 'subject-clear-focus':
      app.ui.subjectPage.focusTopicId = null;
      app.ui.subjectPage.focusSubtopicId = null;
      app.render();
      return true;
    case 'sp-topic': {
      const sp = app.ui.subjectPage;
      sp.openTopicId = sp.openTopicId === id ? '' : id;
      app.render();
      return true;
    }
    case 'sp-rag-jump': {
      const subjectId = app.ui.subjectPage.id || '';
      const wanted = ds.filter as RagLevel;
      const sheets = sheetsForSubject(app, subjectId);
      const marks = activeRagMarks(app);
      let hit: { topicId: string; subtopicId: string; paperId: string; title: string } | null = null;
      for (const sheet of sheets) {
        for (const paper of sheet.papers) {
          for (const topic of paper.topics) {
            for (const sub of topic.subtopics) {
              const status = markFor(marks, sheet.subjectId, sub.id)?.status || 'untested';
              if (status === wanted) {
                hit = { topicId: topic.id, subtopicId: sub.id, paperId: paper.id, title: sub.title };
                break;
              }
            }
            if (hit) break;
          }
          if (hit) break;
        }
        if (hit) break;
      }
      if (!hit) {
        app.toast('No subtopics with that rating yet.', 'info');
        return true;
      }
      app.ui.subjectPage.openTopicId = hit.topicId;
      app.ui.subjectPage.focusTopicId = hit.topicId;
      app.ui.subjectPage.focusSubtopicId = hit.subtopicId;
      app.render();
      return true;
    }
    case 'subject-write-note':
      writeSubjectNote(app, ds);
      return true;
    case 'subject-new-card':
      subjectNewCard(app, ds);
      return true;
    case 'subject-ai-cards':
      subjectAiCards(app, ds);
      return true;
    case 'subject-practise':
      subjectPractise(app, ds);
      return true;

    // ---------------- Study hub ----------------
    case 'study-start-task':
      startStudyTask(app, id);
      return true;
    case 'study-start-subject':
      startStudySubject(app, id);
      return true;
    case 'study-clear-target':
      clearStudyTarget(app);
      return true;
    case 'study-pick-tab':
      app.ui.studyHub.picker = ds.tab === 'subjects' ? 'subjects' : 'tasks';
      app.render();
      return true;

    // ---------------- Knowledge organisers ----------------
    case 'ko-tab':
      app.ui.knowledge.tab = (ds.tab as 'organisers' | 'techniques' | 'boards') || 'organisers';
      app.render();
      return true;
    case 'ko-subject':
      app.ui.knowledge.subjectId = id || 'all';
      app.render();
      return true;
    case 'ko-open':
      app.ui.knowledge.openId = app.ui.knowledge.openId === id ? null : id;
      app.render();
      return true;
    case 'ko-clear-query':
      app.ui.knowledge.query = '';
      app.ui.knowledge.openId = null;
      app.focusAfter = '#ko-query';
      app.render();
      return true;
    case 'ko-ask': {
      const entry = KNOWLEDGE.find((e) => e.id === id);
      if (!entry) return true;
      app.ui.tutor = { subjectId: entry.subjectId, messages: [], loading: false, error: '', input: '', useKnowledge: true };
      app.ui.modal = null;
      go(app, 'tutor');
      void sendTutorMessage(app, `Quiz me on "${entry.title}" from the ${entry.subjectId} knowledge organiser "${entry.topic}". Ask me one exam-style question at a time, wait for my answer, then mark it and explain exactly what I missed.`);
      return true;
    }
    case 'ko-ask-query': {
      const q = app.ui.knowledge.query.trim();
      app.ui.tutor = { subjectId: app.ui.knowledge.subjectId === 'all' ? '' : app.ui.knowledge.subjectId, messages: [], loading: false, error: '', input: '', useKnowledge: true };
      go(app, 'tutor');
      void sendTutorMessage(app, q ? `I searched my knowledge organisers for "${q}" and found no match. Teach me this idea step by step with a GCSE example, using the closest organiser material you can find.` : 'What should I revise next?');
      return true;
    }
    case 'ko-to-rag': {
      const entry = KNOWLEDGE.find((e) => e.id === id);
      if (entry) openRagFromEntry(app, entry);
      return true;
    }

    // ---------------- Past-paper practice ----------------
    case 'papers-subject': {
      const subjectId = id || 'chemistry';
      app.ui.papers.subjectId = subjectId;
      app.ui.papers.paper = firstPaperId(subjectId);
      app.ui.papers.topic = 'all';
      app.ui.papers.tier = 'all';
      app.ui.papers.openId = null;
      app.ui.papers.attempt = null;
      app.ui.papers.answer = '';
      app.render();
      return true;
    }
    case 'papers-paper':
      app.ui.papers.paper = ds.paper || app.ui.papers.paper;
      app.ui.papers.topic = 'all';
      app.ui.papers.openId = null;
      app.render();
      return true;
    case 'papers-tier':
      app.ui.papers.tier = (ds.tier as 'all' | 'foundation' | 'higher') || 'all';
      app.render();
      return true;
    case 'papers-toggle':
      app.ui.papers.revealed[id] = !app.ui.papers.revealed[id];
      app.render();
      return true;
    case 'papers-start':
      startPracticeSet(app);
      return true;
    case 'papers-review-weak': {
      const ids = (ds.ids || '').split(',').filter(Boolean);
      startPracticeSet(app, ids);
      return true;
    }
    case 'papers-reveal': {
      const attempt = app.ui.papers.attempt;
      if (!attempt) return true;
      const q = PAPER_QUESTIONS.find((x) => x.id === attempt.ids[attempt.index]);
      attempt.revealed = true;
      if (q) {
        const elapsed = Math.max(1, Math.round((Date.now() - attempt.startedAt) / 1000));
        attempt.seconds[q.id] = attempt.seconds[q.id] || elapsed;
      }
      app.render();
      return true;
    }
    case 'papers-skip': {
      const attempt = app.ui.papers.attempt;
      if (!attempt) return true;
      attempt.index += 1;
      attempt.revealed = false;
      attempt.startedAt = Date.now();
      app.ui.papers.answer = '';
      finishAttemptIfDone(app);
      app.render();
      return true;
    }
    case 'papers-mark': {
      const mark = ds.mark as SelfMark;
      if (mark !== 'full' && mark !== 'partial' && mark !== 'none') return true;
      const attempt = app.ui.papers.attempt;
      const current = attempt ? attempt.marks[id] : app.ui.papers.results[id];
      const next = current === mark ? undefined : mark;
      if (attempt) {
        if (next) attempt.marks[id] = next;
        else delete attempt.marks[id];
      } else {
        const results = { ...app.ui.papers.results };
        if (next) results[id] = next;
        else delete results[id];
        app.ui.papers.results = results;
        savePaperResults(results);
      }
      app.render();
      return true;
    }
    case 'papers-next': {
      const attempt = app.ui.papers.attempt;
      if (!attempt) return true;
      if (!attempt.marks[id]) {
        app.toast('Choose a self-mark first.', 'info');
        return true;
      }
      attempt.index += 1;
      attempt.revealed = false;
      attempt.startedAt = Date.now();
      app.ui.papers.answer = '';
      finishAttemptIfDone(app);
      app.render();
      const main = document.querySelector('#main-scroll') as HTMLElement | null;
      if (main) main.scrollTop = 0;
      return true;
    }
    case 'papers-end':
      app.ui.papers.attempt = null;
      app.ui.papers.answer = '';
      app.render();
      return true;

    // ---------------- Pomodoro ----------------
    case 'pomo-mode':
      setFocusMode(app, (ds.mode as PomodoroMode) || 'focus');
      return true;
    case 'focus-toggle': {
      const f = app.ui.focus;
      if (f.remaining <= 0) f.remaining = f.total;
      if (f.running) {
        // Pause: store the real time left from the deadline, then stop the clock.
        if (f.endsAt) f.remaining = Math.max(0, Math.min(f.total, Math.ceil((f.endsAt - Date.now()) / 1000)));
        f.running = false;
        f.endsAt = null;
      } else {
        f.running = true;
        f.endsAt = Date.now() + f.remaining * 1000;
      }
      app.persistUi();
      app.render();
      return true;
    }
    case 'focus-reset': {
      const f = app.ui.focus;
      f.running = false;
      f.endsAt = null;
      f.remaining = f.total;
      app.persistUi();
      app.render();
      return true;
    }
    case 'focus-preset': {
      const minutes = Math.max(1, Number(ds.minutes) || 25);
      const mode: PomodoroMode = ds.mode === 'break' ? 'short' : 'focus';
      app.ui.focus = { mode, total: minutes * 60, remaining: minutes * 60, running: false, round: app.ui.focus.round, endsAt: null };
      app.persistUi();
      app.render();
      return true;
    }
    case 'pomo-skip': {
      const f = app.ui.focus;
      const res = nextAfterFinish(f.mode, f.round, app.ui.pomodoro);
      const mins = modeMinutes(app.ui.pomodoro, res.mode);
      app.ui.focus = { mode: res.mode, total: mins * 60, remaining: mins * 60, running: false, round: res.round, endsAt: null };
      app.persistUi();
      app.render();
      return true;
    }
    case 'pomo-preset': {
      const preset = ds.preset || 'classic';
      const raw = preset === 'deep'
        ? { focusMin: 50, shortMin: 10, longMin: 20, rounds: 3 }
        : preset === 'sprint'
          ? { focusMin: 15, shortMin: 3, longMin: 10, rounds: 4 }
          : { focusMin: 25, shortMin: 5, longMin: 15, rounds: 4 };
      const cfg = clampConfig({ ...app.ui.pomodoro, ...raw });
      app.ui.pomodoro = cfg;
      const store = loadPomo();
      store.config = cfg;
      savePomo(store);
      if (!app.ui.focus.running) {
        const mins = modeMinutes(cfg, app.ui.focus.mode);
        app.ui.focus.total = mins * 60;
        app.ui.focus.remaining = mins * 60;
      }
      app.persistUi();
      app.render();
      app.toast('Timer preset applied.', 'success');
      return true;
    }
    case 'pomo-find-weak': {
      const subjects = ragSubjects(app);
      const marks = activeRagMarks(app);
      const order: RagLevel[] = ['red', 'amber'];
      for (const level of order) {
        for (const subject of subjects) {
          for (const paper of subject.papers) {
            for (const topic of paper.topics) {
              for (const sub of topic.subtopics) {
                if ((markFor(marks, subject.subjectId, sub.id)?.status || 'untested') === level) {
                  app.ui.rag.subjectId = subject.subjectId;
                  app.ui.rag.openTopic = topic.id;
                  app.ui.rag.filter = level;
                  go(app, 'rag');
                  app.toast(`Weakest first: ${sub.title} (${level === 'red' ? 'Red' : 'Amber'}) · ${subject.label}.`, 'info');
                  return true;
                }
              }
            }
          }
        }
      }
      app.ui.rag.filter = 'untested';
      go(app, 'rag');
      app.toast('No Red or Amber subtopics yet. Rate a row to build your revision queue.', 'info');
      return true;
    }
    case 'pomo-edit-timetable':
      go(app, 'timetable');
      return true;

    // ---------------- Calendar, school timetable and revision plan ----------------
    case 'tt-week': {
      const delta = Number(ds.delta) || 0;
      app.ui.timetable.weekOffset = Math.max(-52, Math.min(52, app.ui.timetable.weekOffset + delta));
      app.render();
      return true;
    }
    case 'tt-today':
      app.ui.timetable.weekOffset = 0;
      app.render();
      return true;
    case 'tt-open': {
      const subjectId = ds.subject || '';
      if (!subjectId) return true;
      const known = ragSubjects(app).some((s) => s.subjectId === subjectId);
      if (known) openSubjectPage(app, subjectId);
      else go(app, 'subjects');
      return true;
    }
    case 'open-timetable-settings':
      app.ui.modal = 'settings';
      app.ui.settingsTab = 'timetable';
      app.render();
      return true;
    case 'tt-pick-calendar': {
      const input = (document.getElementById('settings-timetable-input') || document.getElementById('timetable-input')) as HTMLInputElement | null;
      input?.click();
      return true;
    }
    case 'tt-toggle-calendar': {
      const cal = loadCalendar();
      if (!cal) {
        app.toast('Import a school calendar first.', 'info');
        return true;
      }
      const next = { ...cal, enabled: !cal.enabled };
      saveCalendar(next);
      app.ui.timetableNotice = {
        message: next.enabled ? 'School timetable turned on.' : 'School timetable turned off. Revision falls back to the default week.',
        ok: null,
      };
      app.toast(next.enabled ? 'School timetable on.' : 'School timetable off.', 'success');
      app.render();
      return true;
    }
    case 'tt-remove-calendar': {
      const cal = loadCalendar();
      if (!cal) return true;
      saveCalendar(null);
      app.ui.timetable.weekOffset = 0;
      app.ui.timetableNotice = { message: `Removed ${cal.fileName}. Import a school calendar to turn the timetable on again.`, ok: null };
      app.toast('School calendar removed.', 'info');
      app.render();
      return true;
    }
    case 'rev-randomise': {
      const seed = Math.floor(Math.random() * 900000) + 1000;
      saveRevisionConfig(app, (c) => ({ ...c, seed }));
      app.toast('Revision plan shuffled. Each subject gets a new order.', 'success');
      app.render();
      return true;
    }
    case 'rev-edit-block': {
      const blockId = ds.id || '';
      if (!blockId) return true;
      const { plan } = currentPlan(app);
      const block = plan.days.flatMap((d) => d.blocks).find((b) => b.id === blockId);
      if (!block) {
        app.toast('That block is not in this week any more.', 'info');
        return true;
      }
      app.ui.revBlockId = blockId;
      app.ui.revBlockSubject = block.subjectId;
      app.ui.modal = 'revision-block';
      app.render();
      return true;
    }
    case 'rev-block-delete': {
      const blockId = ds.id || app.ui.revBlockId || '';
      if (!blockId) return true;
      const store = loadRevisionStore();
      store.overrides = { ...store.overrides, [blockId]: { ...store.overrides[blockId], hidden: true } };
      saveRevisionStore(store);
      app.ui.modal = null;
      app.ui.revBlockId = null;
      app.ui.revBlockSubject = '';
      app.render();
      app.toast('Block removed from this week. Change the plan or shuffle for a new block.', 'info');
      return true;
    }

    // ---------------- Menu, account, tutor ----------------
    case 'open-menu':
      app.ui.modal = 'menu';
      app.render();
      return true;
    case 'tutor-knowledge':
      app.ui.tutor.useKnowledge = !app.ui.tutor.useKnowledge;
      app.render();
      return true;
    case 'account-signout':
      void signOut(app);
      return true;
    case 'cloud-sync-now':
      void app.syncCloud(true);
      return true;
    default:
      return false;
  }
}

async function signOut(app: App): Promise<void> {
  app.flushNoteSave();
  const before = getCloudMeta();
  const accountCode = app.ui.account?.code || before.code || '';
  let synced = false;
  // Send the last changes to the account first so a shared computer can be cleaned safely.
  if (app.ui.account && before.connected && before.code && app.ws.profile && isOnline()) {
    await app.syncCloud(false);
    for (let i = 0; i < 20 && app.cloudSyncing; i += 1) {
      await new Promise((resolve) => setTimeout(resolve, 150));
    }
    synced = app.ui.cloudStatus === 'synced' && Boolean(getCloudMeta().lastSyncAt);
  }
  try {
    await fetch(`${localApiBase()}/api/auth/logout`, { method: 'POST', credentials: 'include' });
  } catch {
    // Offline or server unreachable: sign out locally anyway.
  }
  const optedOut = app.ui.account?.settings.cloud_sync === false;
  app.ui.account = null;
  app.ui.modal = null;
  lastRagRow = null;
  if (synced) {
    // Everything is safe in the account. Shared school computers keep no copy of the work.
    clearDeviceWorkspace();
    if (location.pathname.startsWith('/app')) window.location.assign('/');
    else window.location.reload();
    return;
  }
  // Offline or the last sync failed: keep this device's copy, but mark it as belonging to a
  // signed-out account so the next account that signs in here starts clean instead of inheriting it.
  saveCloudMeta({ ...before, serverUrl: '', connected: false, code: accountCode, cursor: 0 });
  app.ui.cloudStatus = 'offline';
  app.ui.cloudMessage = '';
  app.refreshSyncPillDom();
  app.toast(
    optedOut
      ? 'Signed out. Cloud sync was off, so your work stays on this device.'
      : 'Signed out. Your latest changes could not be sent, so they stay on this device.',
    'info',
  );
  app.render();
}

/** Input events. Returns true when handled. */
export function handleStudyInput(app: App, el: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement): boolean {
  const kind = el.dataset.input || '';
  if (kind === 'ko-query') {
    app.ui.knowledge.query = el.value;
    app.ui.knowledge.openId = null;
    app.render();
    return true;
  }
  if (kind === 'paper-answer') {
    app.ui.papers.answer = el.value;
    return true;
  }
  if (kind === 'note-block') {
    const ta = el as HTMLTextAreaElement;
    const index = Number(ta.dataset.noteBlock);
    if (!Number.isFinite(index)) return true;
    ta.style.height = 'auto';
    ta.style.height = `${Math.max(34, ta.scrollHeight)}px`;
    updateLiveBlock(app, index, ta.value);
    return true;
  }
  return false;
}

/** Change events (selects). Returns true when handled. */
export function handleStudyChange(app: App, el: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement): boolean {
  if (el.id === 'timetable-input' || el.id === 'settings-timetable-input') {
    void handleCalendarFile(app, el as HTMLInputElement);
    return true;
  }
  const kind = el.dataset.change || '';
  if (kind === 'rev-block-subject') {
    const subjectId = el.value || '';
    app.ui.revBlockSubject = subjectId;
    const subSelect = document.getElementById('rev-block-subtopic') as HTMLSelectElement | null;
    if (subSelect) subSelect.innerHTML = subtopicSelectHtml(app, subjectId, '');
    const info = app.catalog.find((s) => s.id === subjectId);
    const nameEl = document.querySelector('.cal-modal-summary strong');
    if (info && nameEl) nameEl.textContent = info.name;
    return true;
  }
  if (kind === 'papers-topic') {
    app.ui.papers.topic = el.value || 'all';
    app.ui.papers.openId = null;
    app.render();
    return true;
  }
  if (kind === 'pomo-subject') {
    const store = loadPomo();
    store.subjectId = el.value || null;
    if (!el.value) store.target = null;
    store.config = app.ui.pomodoro;
    savePomo(store);
    app.render();
    return true;
  }
  return false;
}

/** Form submit events. Returns true when handled. */
export async function handleStudyForm(app: App, form: HTMLFormElement): Promise<boolean> {
  if (form.dataset.form === 'revision-plan') {
    const data = new FormData(form);
    const subjects = data.getAll('subjects').filter((v): v is string => typeof v === 'string' && v.length > 0);
    if (subjects.length === 0) {
      app.toast('Choose at least one subject for your revision plan.', 'error');
      return true;
    }
    const fallback = defaultRevisionSubjects(subjectIds(app.ws.profile));
    const cfg = normalizeRevisionConfig({
      subjects,
      schoolBlocks: Number(data.get('schoolBlocks')),
      holidayBlocks: Number(data.get('holidayBlocks')),
      seed: Number(data.get('seed')),
    }, fallback);
    const store = loadRevisionStore();
    store.config = cfg;
    saveRevisionStore(store);
    app.render();
    app.toast('Revision plan saved.', 'success');
    return true;
  }
  if (form.dataset.form === 'revision-block') {
    const data = new FormData(form);
    const blockId = String(data.get('id') || '');
    if (!blockId) return true;
    const subjectId = String(data.get('subject_id') || '');
    const taskIdRaw = String(data.get('task_id') || '');
    const subSelect = form.querySelector('select[name="subtopic_id"]') as HTMLSelectElement | null;
    let subtopicId = subSelect?.value || '';
    const subOption = subSelect?.selectedOptions?.[0];
    const topicId = subOption?.dataset.topic || '';
    const paperId = subOption?.dataset.paper || '';
    let subtopicLabel: string | null = null;
    if (subtopicId) {
      const ref = findSubtopic(app, subjectId, subtopicId, topicId, paperId);
      subtopicLabel = ref ? `${ref.topicTitle} · ${ref.subtopicTitle}` : null;
    }
    const task = taskIdRaw ? app.ws.tasks.find((t) => t.id === taskIdRaw && !t.deleted) : null;
    const taskId = task ? task.id : null;
    if (!subtopicId && task?.subtopic_id && (!task.subject_id || task.subject_id === subjectId)) {
      const ref = findSubtopic(app, task.subject_id, task.subtopic_id, task.topic_id, task.paper_id);
      if (ref) {
        subtopicId = ref.subtopicId;
        subtopicLabel = `${ref.topicTitle} · ${ref.subtopicTitle}`;
      }
    }
    const label = String(data.get('label') || '').trim();
    const done = data.get('done') === 'on';
    const store = loadRevisionStore();
    const prev = store.overrides[blockId] || {};
    const next: RevisionOverride = { ...prev, hidden: false };
    if (subjectId) next.subjectId = subjectId;
    if (taskId) next.taskId = taskId; else delete next.taskId;
    if (subtopicId) next.subtopicId = subtopicId; else delete next.subtopicId;
    if (subtopicLabel) next.subtopicLabel = subtopicLabel; else delete next.subtopicLabel;
    if (label) next.label = label; else delete next.label;
    if (done) next.done = true; else delete next.done;
    store.overrides = { ...store.overrides, [blockId]: next };
    saveRevisionStore(store);
    app.ui.modal = null;
    app.ui.revBlockId = null;
    app.ui.revBlockSubject = '';
    app.render();
    app.toast('Revision block saved.', 'success');
    return true;
  }
  if (form.dataset.form !== 'pomodoro') return false;
  const get = (name: string) => (form.querySelector(`[name="${name}"]`) as HTMLInputElement | null);
  const cfg = clampConfig({
    focusMin: Number(get('focusMin')?.value),
    shortMin: Number(get('shortMin')?.value),
    longMin: Number(get('longMin')?.value),
    rounds: Number(get('rounds')?.value),
    autoStartBreaks: Boolean(get('autoStartBreaks')?.checked),
    autoStartFocus: Boolean(get('autoStartFocus')?.checked),
  });
  app.ui.pomodoro = cfg;
  const store = loadPomo();
  store.config = cfg;
  savePomo(store);
  if (!app.ui.focus.running) {
    const mins = modeMinutes(cfg, app.ui.focus.mode);
    app.ui.focus.total = mins * 60;
    app.ui.focus.remaining = mins * 60;
  }
  app.persistUi();
  app.render();
  app.toast('Timer settings saved.', 'success');
  return true;
}

/** Keyboard shortcuts for fast RAG rating (R / A / G). Returns true when handled. */
export function handleStudyKeydown(app: App, event: KeyboardEvent): boolean {
  if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return false;
  const onRag = app.ui.route === 'rag' || (app.ui.route === 'subject' && app.ui.subjectPage.tab === 'rag');
  if (!onRag || app.ui.modal || app.ui.study || app.ui.onboarding) return false;
  const key = event.key.toLowerCase();
  const map: Record<string, RagLevel> = { r: 'red', a: 'amber', g: 'green' };
  const level = map[key];
  if (!level) return false;
  const active = document.activeElement as HTMLElement | null;
  const tag = active?.tagName || '';
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || active?.isContentEditable) return false;
  const rowKey = active?.closest?.('[data-rag-row]')?.getAttribute('data-rag-row') || lastRagRow;
  if (!rowKey) return false;
  const row = document.querySelector(`[data-rag-row="${rowKey.replace(/"/g, '\\"')}"]`);
  const btn = row?.querySelector<HTMLButtonElement>(`.rag-btn-${level}`);
  if (!btn) return false;
  event.preventDefault();
  btn.click();
  return true;
}

/** Hook used by focusTick to log finished blocks and choose the next mode. */
export function completeFocusBlock(app: App): { nextMode: PomodoroMode; message: string } {
  const f = app.ui.focus;
  const cfg = app.ui.pomodoro;
  const res = nextAfterFinish(f.mode, f.round, cfg);
  let message = '';
  if (res.logged) {
    logFocusSession(app, cfg.focusMin);
    message = res.mode === 'long' ? 'Focus block complete. Take a long break — you have earned it.' : 'Focus block complete. Take a short break.';
  } else {
    message = 'Break over. Ready for the next focus block?';
  }
  f.mode = res.mode;
  f.round = res.round;
  f.running = res.running;
  const mins = modeMinutes(cfg, res.mode);
  f.total = mins * 60;
  f.remaining = mins * 60;
  f.endsAt = f.running ? Date.now() + f.remaining * 1000 : null;
  app.persistUi();
  return { nextMode: res.mode, message };
}

/** Keep paper-attempt timers ticking even when the Pomodoro timer is idle. */
export function updatePaperTimer(app: App): void {
  const onPapers = app.ui.route === 'papers' || (app.ui.route === 'subject' && app.ui.subjectPage.tab === 'papers');
  if (!onPapers || app.ui.modal) return;
  const attempt = app.ui.papers.attempt;
  if (!attempt || attempt.revealed || attempt.index >= attempt.ids.length) return;
  const el = document.querySelector('[data-paper-elapsed]');
  if (!el) return;
  const secs = Math.max(0, Math.floor((Date.now() - attempt.startedAt) / 1000));
  el.textContent = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
}
