// Event handlers for the study views added in Keystone 0.2:
// RAG tracker, knowledge organisers, past-paper practice, Pomodoro and timetable.
// They run before the original handlers in actions.ts so the large existing
// action switch stays untouched.

import type { App } from './app';
import { openAiCards, sendTutorMessage } from './actions';
import { examWeekPaused } from './examWeek';
import { resetAccountPanels } from './actions-account';
import { handleKoAction, handleKoForm, handleKoInput } from './actions-ko';
import { apiFetch, clearAccountCache, clearAuthToken, clearDeviceWorkspace, clearNativeStorage, command, fetchServerInfo, getCloudMeta, isAiConfigured, isOnline, saveCloudMeta, setGuestMode } from './core';
import { activeDecks, activeNotes, subjectIds, subjectInfo } from './derive';
import { cardsForSubject, cardsInGroup, encodePlacement, placeCards, placementTags, type CardGroupFilter } from './cardTopics';
import { isCourseworkSubject, loadCoursework, newCourseworkItemId, saveCoursework, type CourseworkAo, type CourseworkComponent } from './coursework';
import { KNOWLEDGE } from './data/ko';
import { PAPER_QUESTIONS } from './data/papers';
import { PAPER_SUBJECTS, firstPaperId } from './data/paperSubjects';
import { questionInRagTopic } from './data/topicAliases';
import type { KnowledgeEntry, PaperQuestion } from './data/schema';
import { clampConfig, loadPomo, modeMinutes, nextAfterFinish, savePomo } from './pomodoro';
import type { PomoTarget } from './pomodoro';
import { finishCalendarImport, readCalendarFile } from './calendarFiles';
import { syncStudyActivity } from './profileStore';
import { findSubtopic, subjectRagCounts, subtopicSelectHtml } from './taskLinks';
import {
  applyTheme, checkedPoints, customPaperId, customPaperKey, dismissNotice, gradeFromPoints, loadActiveAttempt, loadCustomPapers,
  loadExamPlan, loadHistory, loadMistakes, loadMocks, loadPrefs, newId, questionTotal, readStore, recordMistakesFromAttempt, removeStore,
  saveActiveAttempt, saveCoverCheck, saveCustomPapers, saveExamPlan, saveHistory, saveMistakes, saveMocks, savePrefs,
  scoreQuestion, summarizeAttempt, updateMistakeAfterRetry, isCustomPaperKey, STORAGE, writeStore,
  type AiMarkResult, type AttemptKind, type CoverCheckRecord, type CustomPaper, type EssayCoachState, type ExamEntry,
  type MistakeItem, type MistakeReason, type MockRecord, type MockRow, type PaperAttempt, type QuestionResult,
} from './examStore';
import { aiHintForQuestion, aiMarkAnswer, aiPointsToAwards, aiPointsToChecks, continueEssayCoach, finalEssayAudit, isEssayQuestion, isMatchingQuestion, startEssayCoach } from './marking';
import { autoMarkPaper, autoMarkQuestion, summarizeAutoMark, type AutoMarkOutcome } from './autoMark';
import { defaultBoardFor } from './examSchemes';
import { setSubjectTarget } from './targetGrades';
import { addDonePaper, paperOptionsFor, removeDonePaper, setTrackerBoard, setTrackerSubject, toggleDonePaper, updateDoneScore } from './pastPapers';
import { allQuestions, customQuestions, findQuestion, questionAllowedForProfile, questionsForPaper } from './paperBank';
import { blankDraftQuestion, blankImportDraft, draftsToQuestions, extractPdfText, parsePaperJson, parsePaperText, type ImportDraft } from './paperImport';
import {
  BLOCK_MINUTES, DEFAULT_SESSION_MINUTES, SESSION_MINUTE_OPTIONS, autoBlocksForLoads, defaultLoadFor, defaultRevisionSubjects, defaultWeeklyPlan,
  exportTimetableIcs, hhmmFromMinutes, loadCalendar, loadRevisionStore, loadUserEvents, loadWeeklyPlan, minutesOf,
  normalizeRevisionConfig, saveCalendar, saveRevisionStore, saveUserEvents, saveWeeklyPlan,
  type RevisionConfig, type RevisionOverride, type UserEvent, type WeeklyBlock, type WeeklyCategory,
} from './revision';
import { WP_GRID_END, WP_GRID_START, WP_SCALE } from './weeklyPlanDrag';
import {
  TE_PALETTE, TE_STUDY_MINUTES, teApplySelection, teCatOf, teClearSelection, teFirstFreeStart, teIsTwentyMinute, teMakeBlock, teSaveBlocks, teUpsert,
  type TeMarkKind, type TePaletteCat,
} from './timetableEditor';
import { TOUR_STEPS, markTourSeen } from './tour';
import { STUDY_LIST, loadTaskLists, taskListInfo, taskViewsFor } from './taskSystem';
import { cycleSpotifyPosition, getMusic, hideSpotify, playSpotify, setMusicTrack, setMusicVolume, setSpotifyUrl, showSpotify, spotifyEmbedUrl, stopAllMusic, stopSpotify, toggleMusic, toggleSpotifyCollapsed } from './music';
import { setSpotifyDraft, setSpotifyError } from './views/music';
import { downloadFile, todayKey } from './ui';
import { currentPlan } from './views/timetable';
import { activeRagMarks, markFor, ragSubjects, sheetsForSubject } from './views/rag';
import { findKnowledgeForTopic } from './views/knowledge';
import { clearLiveCache, noteBelongsToSubject, updateLiveBlock } from './views/notes';
import type { Note, RagLevel, Route, Task } from './types';
import type { PomodoroMode, SelfMark } from './uistate';

const PAPER_RESULTS_KEY = 'keystone.papers.v1';

export function loadPaperResults(): Record<string, SelfMark> {
  try {
    const parsed = readStore<Record<string, string>>(PAPER_RESULTS_KEY, {});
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
  writeStore(PAPER_RESULTS_KEY, results);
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
    if (app.ui.route !== 'timer' && app.ui.route !== 'focus') go(app, 'timer');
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
  const next = tab === 'organisers' || tab === 'flashcards' || tab === 'papers' || tab === 'notes' || tab === 'coursework' ? tab : 'rag';
  sp.id = subjectId || sp.id;
  if (!sp.id) return;
  sp.tab = next;
  if (next === 'papers') {
    const paperSubjectId = paperWorkspaceId(sp.id);
    app.ui.papers.subjectId = paperSubjectId;
    app.ui.papers.attempt = null;
    // Start the subject's exam practice on the student's own tier, not the tier left from another subject.
    const profile = app.ws.profile;
    const tiered = ['mathematics', 'combined-science', 'biology', 'chemistry', 'physics'].includes(paperSubjectId);
    app.ui.papers.tier = tiered && profile ? (paperSubjectId === 'mathematics' ? profile.maths_tier : profile.science_tier) : 'all';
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
    const placement = { paperId: ds.paper || '', topicId: ds.topicId || '', subtopicId: ds.subtopicId || '' };
    const tags = [subjectId, topicTitle, subtopicTitle]
      .filter(Boolean)
      .map((v) => v.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''))
      .filter((v, i, arr) => v && arr.indexOf(v) === i)
      .slice(0, 4);
    tags.push(...placementTags(placement));
    app.ui.cardDraft = {
      deck_id: deck.id,
      card_type: 'basic',
      front: '',
      back: '',
      explanation: '',
      tags: tags.join(', '),
      placement: encodePlacement(placement.paperId, placement.topicId, placement.subtopicId),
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
  const isScience = ['biology', 'chemistry', 'physics'].includes(subjectId);
  const deck = activeDecks(app.ws).find((d) => d.subject_id === subjectId)
    || (isScience && app.ws.profile?.science_route === 'combined' ? activeDecks(app.ws).find((d) => d.subject_id === 'combined-science') : undefined);
  const topic = [ds.topicTitle || '', ds.subtopicTitle || ''].filter(Boolean).join(' — ') || subject?.name || '';
  openAiCards(app, {
    subjectId,
    deckId: deck?.id || '',
    topic,
    count: 8,
    paperId: ds.paper || '',
    topicId: ds.topicId || '',
    subtopicId: ds.subtopicId || '',
  });
}

/** Test yourself on one paper, topic, subtopic or the unplaced cards, even when they are not due. */
function startCardGroup(app: App, ds: DOMStringMap): void {
  const subjectId = ds.subject || app.ui.subjectPage.id || '';
  if (!subjectId) return;
  const sheets = sheetsForSubject(app, subjectId);
  const cards = cardsForSubject(app.ws, subjectId);
  const placed = placeCards(cards, sheets).filter((p) => !p.card.suspended);
  const group: CardGroupFilter = {
    paperId: ds.paper || '',
    topicId: ds.topic || '',
    subtopicId: ds.subtopic || '',
    other: ds.other === '1',
  };
  const chosen = cardsInGroup(placed, group).map((p) => p.card);
  if (chosen.length === 0) {
    app.toast('There are no cards in that group yet.', 'info');
    return;
  }
  let paperTitle = '';
  let topicTitle = '';
  let subtopicTitle = '';
  for (const sheet of sheets) {
    for (const paper of sheet.papers) {
      if (paper.id !== group.paperId) continue;
      paperTitle = paper.title;
      for (const topic of paper.topics) {
        if (topic.id !== group.topicId) continue;
        topicTitle = topic.title;
        const sub = topic.subtopics.find((x) => x.id === group.subtopicId);
        if (sub) subtopicTitle = sub.title;
      }
    }
  }
  const subject = subjectInfo(app.catalog, subjectId);
  const focus = subtopicTitle || topicTitle || paperTitle || (group.other ? 'Other cards' : 'all cards');
  const modeLabel = `${subject.short_name || subject.name} · Test: ${focus.length > 46 ? `${focus.slice(0, 45).trimEnd()}…` : focus}`;
  app.startCardSession({ cards: chosen, modeLabel, subjectId });
}

function subjectPractise(app: App, ds: DOMStringMap): void {
  const subjectId = ds.subject || app.ui.subjectPage.id || '';
  if (!subjectId) return;
  const topicTitle = ds.topicTitle || '';
  const p = app.ui.papers;
  const searchIds = subjectId === 'combined-science' ? ['chemistry', 'biology', 'physics'] : [subjectId];
  p.subjectId = searchIds[0];
  const match = topicTitle ? PAPER_QUESTIONS.find((q) => searchIds.includes(q.subjectId) && questionAllowedForProfile(q, app.ws.profile) && questionInRagTopic(q.subjectId, topicTitle, q.topic)) : undefined;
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
  let pool = questionsForPaper(p.subjectId, p.paper).filter((q) => questionAllowedForProfile(q, app.ws.profile));
  if (p.topic !== 'all') pool = pool.filter((q) => q.topic === p.topic);
  if (p.tier !== 'all') pool = pool.filter((q) => !q.tier || q.tier === 'both' || q.tier === p.tier);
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

interface StartOptions {
  kind?: AttemptKind;
  title?: string;
  countdown?: boolean;
  durationSec?: number | null;
}

function startAttempt(app: App, ids: string[], opts: StartOptions = {}): boolean {
  const p = app.ui.papers;
  const unique = Array.from(new Set(ids)).filter((id) => findQuestion(id));
  if (unique.length === 0) {
    app.toast('No questions match these filters.', 'info');
    return false;
  }
  const subject = PAPER_SUBJECTS.find((s) => s.id === p.subjectId);
  const paperMeta = subject?.papers.find((x) => x.id === p.paper);
  const questions = unique.map((id) => findQuestion(id)).filter((q): q is PaperQuestion => Boolean(q));
  const totalMarks = questions.reduce((n, q) => n + q.marks, 0);
  const countdown = Boolean(opts.countdown);
  const durationSec = opts.durationSec ?? (countdown ? Math.max(10, Math.round(totalMarks * 1.1)) * 60 : null);
  const now = Date.now();
  const attempt: PaperAttempt = {
    id: newId('attempt'),
    ids: unique,
    index: 0,
    marks: {},
    points: {},
    confidence: {},
    answers: {},
    matches: {},
    revealed: false,
    startedAt: now,
    seconds: {},
    questionStartedAt: now,
    kind: opts.kind || 'practice',
    subjectId: p.subjectId,
    paperId: p.paper,
    title: opts.title || (subject && paperMeta ? `${subject.label} · ${paperMeta.label}` : 'Practice set'),
    custom: isCustomPaperKey(p.paper),
    countdown,
    durationSec,
    remainingSec: durationSec,
    paused: false,
    pausedAt: null,
    timerDeadline: countdown && durationSec ? now + durationSec * 1000 : null,
    finishedAt: null,
    finished: false,
    ai: null,
    coach: null,
    helpOpen: false,
    koOpenId: null,
  };
  p.attempt = attempt;
  p.answer = '';
  p.view = 'attempt';
  p.openId = null;
  p.hint = { open: false, loading: false, text: '', error: '' };
  p.coachInput = '';
  p.matchActive = null;
  saveActiveAttempt(attempt);
  app.render();
  const main = document.querySelector('#main-scroll') as HTMLElement | null;
  if (main) main.scrollTop = 0;
  return true;
}

function startPracticeSet(app: App, idsOverride?: string[], opts: StartOptions = {}): void {
  const p = app.ui.papers;
  if (idsOverride && idsOverride.length > 0) {
    startAttempt(app, idsOverride, { kind: opts.kind || 'retry', title: opts.title || 'Retry set', ...opts });
    return;
  }
  const pool = paperPool(app);
  const subject = PAPER_SUBJECTS.find((s) => s.id === p.subjectId);
  const paperMeta = subject?.papers.find((x) => x.id === p.paper);
  const ranked = pool.map((q, index) => ({ q, index, score: topicWeaknessScore(app, q.subjectId, q.topic) }))
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map((x) => x.q.id);
  const full = opts.kind === 'paper';
  const ids = full ? pool.map((q) => q.id) : ranked.slice(0, 10);
  const base = subject && paperMeta ? `${subject.label} · ${paperMeta.label}` : 'Practice';
  startAttempt(app, ids, {
    ...opts,
    kind: opts.kind || 'practice',
    title: full ? `${base} · Full paper` : `${base} · ${ids.length} questions`,
  });
}

function currentQuestion(attempt: PaperAttempt): PaperQuestion | undefined {
  return findQuestion(attempt.ids[attempt.index]);
}

function addCurrentTime(attempt: PaperAttempt): void {
  const qid = attempt.ids[attempt.index];
  if (!qid) return;
  const elapsed = Math.max(1, Math.round((Date.now() - (attempt.questionStartedAt || Date.now())) / 1000));
  attempt.seconds[qid] = (attempt.seconds[qid] || 0) + elapsed;
  attempt.questionStartedAt = Date.now();
}

function syncLegacyMarks(attempt: PaperAttempt, q: PaperQuestion): void {
  const hasAny = Object.keys(attempt.points?.[q.id] || {}).length > 0 || Boolean(attempt.answers?.[q.id]?.trim()) || Boolean(attempt.matches?.[q.id]);
  if (!hasAny) {
    delete attempt.marks[q.id];
    return;
  }
  attempt.marks[q.id] = gradeFromPoints(attempt, q);
}

/** Save the finished attempt to history, the mistake bank and the results map. */
function finalizeAttempt(app: App, options: { timeUp?: boolean } = {}): void {
  const attempt = app.ui.papers.attempt;
  if (!attempt || attempt.finished) return;
  const questions = attempt.ids.map((id) => findQuestion(id)).filter((q): q is PaperQuestion => Boolean(q));
  if (questions.length === 0) {
    app.ui.papers.attempt = null;
    app.ui.papers.view = 'library';
    saveActiveAttempt(null);
    return;
  }
  addCurrentTime(attempt);
  for (const q of questions) {
    if (attempt.marks[q.id] !== undefined || attempt.revealed) syncLegacyMarks(attempt, q);
  }
  const now = Date.now();
  attempt.finished = true;
  attempt.finishedAt = now;
  attempt.revealed = true;
  const summary = summarizeAttempt(attempt, questions, now);
  const history = loadHistory();
  if (!history.some((h) => h.id === attempt.id)) history.unshift(summary);
  saveHistory(history);
  const merged = { ...loadPaperResults() };
  for (const q of questions) {
    const result = summary.questions.find((r) => r.qid === q.id);
    if (result) merged[q.id] = result.gained >= result.total && result.total > 0 ? 'full' : result.gained <= 0 ? 'none' : 'partial';
  }
  app.ui.papers.results = merged;
  savePaperResults(merged);
  if (attempt.kind === 'retry') {
    for (const r of summary.questions) updateMistakeAfterRetry(r.qid, r.total > 0 && r.gained >= r.total);
  } else {
    const added = recordMistakesFromAttempt(attempt, questions);
    // A correct answer in normal practice resolves an existing mistake if it appears later.
    for (const r of summary.questions) {
      if (r.total > 0 && r.gained >= r.total) updateMistakeAfterRetry(r.qid, true);
    }
    if (added > 0) app.toast(`${added} item${added === 1 ? '' : 's'} added to your mistake bank.`, 'info');
  }
  saveActiveAttempt(null);
  app.ui.papers.view = 'attempt';
  if (options.timeUp) app.toast('Time is up. Your paper has been marked and saved.', 'info');
}

/** Move to the next question, or finish when the set ends. */
function advanceAttempt(app: App, skipped: boolean): void {
  const attempt = app.ui.papers.attempt;
  if (!attempt || attempt.finished) return;
  const q = currentQuestion(attempt);
  addCurrentTime(attempt);
  if (q) {
    if (!skipped && attempt.revealed) syncLegacyMarks(attempt, q);
    else if (skipped && !attempt.revealed) delete attempt.marks[q.id];
  }
  attempt.index += 1;
  attempt.revealed = false;
  attempt.ai = null;
  attempt.coach = null;
  attempt.helpOpen = false;
  attempt.koOpenId = null;
  app.ui.papers.matchActive = null;
  attempt.questionStartedAt = Date.now();
  app.ui.papers.answer = '';
  app.ui.papers.hint = { open: false, loading: false, text: '', error: '' };
  app.ui.papers.coachInput = '';
  if (attempt.index >= attempt.ids.length) finalizeAttempt(app);
  else saveActiveAttempt(attempt);
  app.render();
  const main = document.querySelector('#main-scroll') as HTMLElement | null;
  if (main) main.scrollTop = 0;
}

function knownEntryForAttempt(attempt: PaperAttempt | null, q: PaperQuestion | undefined): KnowledgeEntry | undefined {
  if (!q) return undefined;
  const pool = KNOWLEDGE.filter((e) => e.subjectId === q.subjectId || (attempt && e.subjectId === attempt.subjectId));
  return pool.find((e) => e.topic.toLowerCase() === q.topic.toLowerCase())
    || pool.find((e) => q.topic.toLowerCase().includes(e.topic.toLowerCase()) || e.topic.toLowerCase().includes(q.topic.toLowerCase()))
    || pool.find((e) => e.paper === q.paper)
    || pool[0];
}

function setAttemptError(app: App, message: string): void {
  app.toast(message, 'error');
}

/** Student's exam board for a subject, used to pick the right mark-scheme guidance. */
function boardFor(app: App, subjectId: string): string | undefined {
  return app.ws.profile?.exam_boards?.[subjectId] || defaultBoardFor(subjectId) || undefined;
}

/** Write one auto-mark outcome onto the attempt (shared by single-question and whole-paper marking). */
function applyMarkOutcome(attempt: PaperAttempt, q: PaperQuestion, outcome: AutoMarkOutcome): void {
  const result = outcome.result;
  attempt.ai = { loading: false, error: '', result };
  attempt.aiByQuestion = { ...(attempt.aiByQuestion || {}), [q.id]: result };
  attempt.points[q.id] = aiPointsToChecks(result, q);
  attempt.awards = { ...(attempt.awards || {}), [q.id]: aiPointsToAwards(result, q) };
  attempt.marks[q.id] = gradeFromPoints(attempt, q);
  attempt.revealed = true;
}

async function runAiMark(app: App, q: PaperQuestion): Promise<void> {
  const attempt = app.ui.papers.attempt;
  if (!attempt || attempt.finished) return;
  if (!Array.isArray(q.markScheme) || q.markScheme.length === 0) {
    setAttemptError(app, 'This question has no mark scheme yet, so it cannot be marked automatically.');
    return;
  }
  const answer = attempt.answers[q.id] || '';
  if (isEssayQuestion(q) && answer.trim().length < 40) {
    app.toast('Write a longer answer before asking for an essay mark.', 'info');
    return;
  }
  attempt.ai = { loading: true, error: '', result: attempt.ai?.result || null };
  app.render();
  const outcome = await autoMarkQuestion(q, answer, {
    board: boardFor(app, q.subjectId || attempt.subjectId || ''),
    confidence: attempt.confidence[q.id],
    matches: attempt.matches[q.id],
  });
  const live = app.ui.papers.attempt;
  if (!live || live.id !== attempt.id) return;
  applyMarkOutcome(live, q, outcome);
  saveActiveAttempt(live);
  app.render();
  const result = outcome.result;
  if (outcome.method === 'local') app.toast(`Marked from the mark scheme: ${result.total}/${result.max}`, 'success');
  else if (outcome.method === 'ai') app.toast(`AI marked: ${result.total}/${result.max} · ${result.grade || ''}`.trim(), 'success');
  else if (outcome.error) app.toast(`Marked from the mark scheme only: ${result.total}/${result.max}. ${outcome.error}`, 'info');
  else app.toast(`Marked from the mark scheme: ${result.total}/${result.max}`, 'success');
}

/** Mark every question in the open attempt: local mark-scheme matching first, AI only where needed. */
async function runAutoMarkPaper(app: App): Promise<void> {
  const attempt = app.ui.papers.attempt;
  if (!attempt || attempt.finished || app.ui.papers.autoMark?.running) return;
  const questions = attempt.ids.map((id) => findQuestion(id)).filter((q): q is PaperQuestion => Boolean(q && Array.isArray(q.markScheme) && q.markScheme.length > 0));
  if (questions.length === 0) {
    setAttemptError(app, 'None of the questions in this set have a mark scheme yet.');
    return;
  }
  app.ui.papers.autoMark = { running: true, done: 0, total: questions.length, message: `Checking ${questions.length} answers against the mark scheme…` };
  app.render();
  const subjectDefault = attempt.subjectId || '';
  const outcomes = await autoMarkPaper(questions, attempt.answers, {
    getBoard: (q) => boardFor(app, q.subjectId || subjectDefault),
    confidence: attempt.confidence,
    matches: attempt.matches,
    concurrency: 2,
    onProgress: (done, total) => {
      const live = app.ui.papers.autoMark;
      if (live) {
        live.done = done;
        live.total = total;
        live.message = `Marked ${done} of ${total}…`;
      }
      const banner = document.querySelector('.pq-automark');
      if (banner) banner.textContent = live?.message || '';
    },
  });
  const live = app.ui.papers.attempt;
  if (!live || live.id !== attempt.id) return;
  for (const q of questions) {
    const outcome = outcomes[q.id];
    if (outcome) applyMarkOutcome(live, q, outcome);
  }
  live.revealed = true;
  saveActiveAttempt(live);
  const summary = summarizeAutoMark(outcomes);
  app.ui.papers.autoMark = null;
  finalizeAttempt(app);
  app.render();
  const parts = [`${summary.local} from the mark scheme`, `${summary.ai} with AI`];
  if (summary.localOnly) parts.push(`${summary.localOnly} mark-scheme only (AI unavailable)`);
  app.toast(`Whole paper marked: ${summary.total} questions — ${parts.join(', ')}.`, 'success');
}

async function runHint(app: App, q: PaperQuestion): Promise<void> {
  if (!isAiConfigured(app.serverInfo, Boolean(app.ui.account?.is_admin))) {
    app.ui.papers.hint = { open: true, loading: false, text: '', error: 'Add your own AI API key in Settings → AI to use AI hints.' };
    app.render();
    return;
  }
  if (!isOnline()) {
    app.ui.papers.hint = { open: true, loading: false, text: '', error: 'You are offline. Open the knowledge organiser for this topic instead.' };
    app.render();
    return;
  }
  app.ui.papers.hint = { open: true, loading: true, text: '', error: '' };
  app.render();
  try {
    const attempt = app.ui.papers.attempt;
    const text = await aiHintForQuestion(q, attempt?.answers[q.id] || '');
    app.ui.papers.hint = { open: true, loading: false, text, error: '' };
    app.render();
  } catch (error) {
    app.ui.papers.hint = { open: true, loading: false, text: '', error: error instanceof Error ? error.message : 'Could not get a hint.' };
    app.render();
  }
}

async function runCoachStart(app: App, q: PaperQuestion): Promise<void> {
  const attempt = app.ui.papers.attempt;
  if (!attempt) return;
  if (!isAiConfigured(app.serverInfo, Boolean(app.ui.account?.is_admin))) {
    app.toast('Essay coaching needs your own AI API key in Settings → AI.', 'error');
    return;
  }
  if (!isOnline()) {
    app.toast('You are offline. Write your essay and self-mark against the criteria.', 'info');
    return;
  }
  const draft = attempt.answers[q.id] || '';
  const coach: EssayCoachState = attempt.coach || { messages: [], step: 0, loading: false, error: '', initialPlan: '', finalFeedback: '', grade: undefined };
  coach.loading = true;
  coach.error = '';
  attempt.coach = coach;
  app.render();
  try {
    const reply = await startEssayCoach(q, draft);
    coach.messages.push({ role: 'tutor', text: reply });
    coach.initialPlan = reply;
    coach.step = Math.max(1, coach.step);
    coach.loading = false;
    saveActiveAttempt(attempt);
    app.render();
  } catch (error) {
    coach.loading = false;
    coach.error = error instanceof Error ? error.message : 'The essay coach could not reply.';
    app.render();
    app.toast(coach.error, 'error');
  }
}

async function runCoachSend(app: App, q: PaperQuestion, message: string): Promise<void> {
  const attempt = app.ui.papers.attempt;
  if (!attempt) return;
  const coach = attempt.coach;
  if (!coach || coach.loading) return;
  const text = message.trim();
  if (!text) return;
  if (!isAiConfigured(app.serverInfo, Boolean(app.ui.account?.is_admin))) {
    app.toast('Essay coaching needs your own AI API key in Settings → AI.', 'error');
    return;
  }
  if (!isOnline()) {
    app.toast('You are offline. Your draft is saved; try again when you reconnect.', 'info');
    return;
  }
  coach.messages.push({ role: 'student', text });
  coach.loading = true;
  coach.error = '';
  app.ui.papers.coachInput = '';
  app.render();
  try {
    const reply = await continueEssayCoach(q, coach, attempt.answers[q.id] || '', text);
    coach.messages.push({ role: 'tutor', text: reply });
    coach.step += 1;
    coach.loading = false;
    saveActiveAttempt(attempt);
    app.render();
  } catch (error) {
    coach.loading = false;
    coach.error = error instanceof Error ? error.message : 'The essay coach could not reply.';
    app.render();
    app.toast(coach.error, 'error');
  }
}

async function runCoachAudit(app: App, q: PaperQuestion): Promise<void> {
  const attempt = app.ui.papers.attempt;
  if (!attempt) return;
  const draft = attempt.answers[q.id] || '';
  if (draft.trim().length < 40) {
    app.toast('Write your essay first, then run the Grade 9 check.', 'info');
    return;
  }
  if (!isAiConfigured(app.serverInfo, Boolean(app.ui.account?.is_admin))) {
    app.toast('AI marking needs your own AI API key in Settings → AI.', 'error');
    return;
  }
  if (!isOnline()) {
    app.toast('You are offline. Self-mark with the criteria and try again later.', 'info');
    return;
  }
  attempt.ai = { loading: true, error: '', result: attempt.ai?.result || null };
  app.render();
  try {
    const result = await finalEssayAudit(q, draft);
    const live = app.ui.papers.attempt;
    if (!live || live.id !== attempt.id) return;
    live.ai = { loading: false, error: '', result };
    live.aiByQuestion = { ...(live.aiByQuestion || {}), [q.id]: result };
    live.points[q.id] = aiPointsToChecks(result, q);
    live.awards = { ...(live.awards || {}), [q.id]: aiPointsToAwards(result, q) };
    live.marks[q.id] = gradeFromPoints(live, q);
    live.revealed = true;
    if (live.coach) {
      live.coach.grade = result.grade;
      live.coach.finalFeedback = result.summary;
      live.coach.messages.push({
        role: 'tutor',
        text: `**Examiner check: ${result.total}/${result.max} · ${result.grade || ''}**\n\n${result.summary}${result.improvements.length ? `\n\nHighest-leverage next steps:\n${result.improvements.map((x) => `- ${x}`).join('\n')}` : ''}`,
      });
    }
    saveActiveAttempt(live);
    app.render();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not check the essay.';
    const live = app.ui.papers.attempt;
    if (live && live.id === attempt.id) live.ai = { loading: false, error: message, result: null };
    app.render();
    app.toast(message, 'error');
  }
}

function parseDraftForm(form: HTMLFormElement, existing?: ImportDraft | null) {
  const data = new FormData(form);
  const count = Math.max(0, Number(data.get('qcount') || 0));
  const questions = [];
  for (let i = 0; i < count; i += 1) {
    const question = String(data.get(`q-${i}-question`) || '').trim();
    if (!question) continue;
    questions.push({
      ...blankDraftQuestion(i),
      type: String(data.get(`q-${i}-type`) || 'short') as PaperQuestion['type'],
      question,
      marks: Math.max(1, Math.min(100, Number(data.get(`q-${i}-marks`) || 1) || 1)),
      scheme: String(data.get(`q-${i}-scheme`) || ''),
      pairs: String(data.get(`q-${i}-pairs`) || ''),
      guidance: String(data.get(`q-${i}-guidance`) || ''),
    });
  }
  return {
    title: String(data.get('title') || '').trim(),
    subjectId: String(data.get('subjectId') || existing?.subjectId || 'chemistry'),
    board: String(data.get('board') || '').trim(),
    year: String(data.get('year') || '').trim(),
    sourceUrl: String(data.get('sourceUrl') || '').trim(),
    questions,
    warnings: existing?.warnings || [],
    rawText: existing?.rawText || '',
    fileName: existing?.fileName || '',
    editingId: existing?.editingId || String(data.get('editingId') || ''),
  };
}

function customToDraft(paper: CustomPaper) {
  return {
    title: paper.title,
    subjectId: paper.subjectId,
    board: paper.board || '',
    year: paper.year || '',
    sourceUrl: paper.sourceUrl || '',
    rawText: '',
    fileName: '',
    editingId: paper.id,
    warnings: [],
    questions: paper.questions.map((q, i) => ({
      ...blankDraftQuestion(i),
      type: q.type,
      question: q.question,
      marks: q.marks,
      scheme: q.markScheme.map((p) => `[${p.mark}] ${p.text}`).join('\n'),
      pairs: (q.pairs || []).map((p) => `${p.left} => ${p.right}`).join('\n'),
      guidance: q.guidance || '',
    })),
  };
}

function saveCustomDraft(app: App, draft: ReturnType<typeof parseDraftForm>): void {
  if (!draft.title) {
    app.toast('Give the paper a title first.', 'error');
    return;
  }
  if (draft.questions.length === 0) {
    app.toast('Add at least one question with text.', 'error');
    return;
  }
  const list = loadCustomPapers();
  const editing = draft.editingId ? list.find((p) => p.id === draft.editingId) : undefined;
  const id = editing?.id || newId('paper');
  const paperKey = customPaperKey(id);
  const questions = draftsToQuestions(
    { title: draft.title, subjectId: draft.subjectId, board: draft.board, year: draft.year, sourceUrl: draft.sourceUrl, questions: draft.questions, warnings: [], rawText: draft.rawText, fileName: draft.fileName },
    paperKey,
  );
  if (questions.length === 0) {
    app.toast('Add at least one question with text.', 'error');
    return;
  }
  const record: CustomPaper = {
    id,
    title: draft.title,
    subjectId: draft.subjectId,
    board: draft.board || undefined,
    year: draft.year || undefined,
    sourceUrl: draft.sourceUrl || undefined,
    createdAt: editing?.createdAt || Date.now(),
    questions,
  };
  saveCustomPapers(editing ? list.map((p) => (p.id === id ? record : p)) : [...list, record]);
  app.ui.modal = null;
  app.ui.papers.importDraft = null;
  app.ui.papers.importError = '';
  app.ui.papers.subjectId = draft.subjectId;
  app.ui.papers.paper = paperKey;
  app.ui.papers.topic = 'all';
  app.ui.papers.openId = null;
  app.ui.papers.view = 'library';
  app.ui.papers.attempt = null;
  go(app, 'papers');
  app.toast(editing ? 'Imported paper updated.' : `${questions.length} questions imported.`, 'success');
}

async function handlePaperImportFile(app: App, input: HTMLInputElement): Promise<void> {
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;
  const draft = app.ui.papers.importDraft || blankImportDraft(app.ui.papers.subjectId);
  app.ui.papers.importFileError = '';
  app.ui.papers.importBusy = true;
  app.render();
  try {
    const lower = file.name.toLowerCase();
    let parsed = draft;
    if (lower.endsWith('.pdf')) {
      const buffer = await file.arrayBuffer();
      const text = extractPdfText(buffer);
      parsed = parsePaperText(text, draft.subjectId, file.name);
      if (draft.title) parsed.title = draft.title;
    } else {
      const text = await file.text();
      if (lower.endsWith('.json')) {
        parsed = parsePaperJson(text, draft.subjectId);
        if (draft.title && !parsed.title) parsed.title = draft.title;
      } else {
        parsed = parsePaperText(text, draft.subjectId, file.name);
        if (draft.title) parsed.title = draft.title;
      }
    }
    parsed.subjectId = draft.subjectId;
    parsed.fileName = file.name;
    parsed.editingId = draft.editingId;
    app.ui.papers.importDraft = parsed;
  } catch (error) {
    app.ui.papers.importFileError = error instanceof Error ? error.message : 'Could not read that file.';
  } finally {
    app.ui.papers.importBusy = false;
    app.render();
  }
}

function coverRecordFromState(app: App): void {
  const c = app.ui.cover;
  if (!c) return;
  const entry = KNOWLEDGE.find((e) => e.id === c.entryId);
  if (!entry) return;
  const missed: number[] = [];
  entry.keyPoints.forEach((_, i) => { if (c.checked[i] !== 'got') missed.push(i); });
  const record: CoverCheckRecord = {
    id: newId('cover'),
    entryId: entry.id,
    subjectId: entry.subjectId,
    topic: entry.topic,
    at: Date.now(),
    totalPoints: entry.keyPoints.length,
    missedPoints: missed.length,
    written: c.written,
    missed,
  };
  saveCoverCheck(record);
  c.phase = 'done';
  c.revealed = true;
  c.result = { total: entry.keyPoints.length, missed: missed.length };
}

function saveProfilePrefsFromForm(app: App, form: HTMLFormElement): boolean {
  const data = new FormData(form);
  const examBoards: Record<string, string> = {};
  for (const [key, value] of data.entries()) {
    if (key.startsWith('board-') && typeof value === 'string' && value.trim()) {
      examBoards[key.slice('board-'.length)] = value.trim();
    }
  }
  const setTexts = data.getAll('set_texts').filter((v): v is string => typeof v === 'string' && v.length > 0);
  const res = command<{ profile: import('./types').Profile }>('set_profile_prefs', { exam_boards: examBoards, set_texts: setTexts });
  app.applyState(res.state);
  app.scheduleCloudSync();
  app.render();
  app.toast('Course preferences saved.', 'success');
  return true;
}

function normalizeMockRows(text: string): MockRow[] {
  const rows: MockRow[] = [];
  for (const line of text.split('\n')) {
    const clean = line.trim();
    if (!clean) continue;
    const parts = clean.split(/\s*[|,]\s*/);
    if (parts.length === 1) {
      rows.push({ topic: clean, lost: 1, reason: '' });
      continue;
    }
    const topic = parts[0].trim();
    const numbers = parts.slice(1).map((p) => p.trim());
    let lost = 0;
    let total: number | undefined;
    let reason = '';
    for (const part of numbers) {
      if (/^\d+\s*\/\s*\d+$/.test(part)) {
        const [a, b] = part.split('/').map((n) => Number(n.trim()));
        lost = Math.max(0, b - a);
        total = b;
      } else if (/^\d+$/.test(part) && lost === 0 && total === undefined) {
        lost = Number(part);
      } else if (part) {
        reason = reason ? `${reason} · ${part}` : part;
      }
    }
    if (topic) rows.push({ topic, lost: Math.max(0, lost), total, reason });
  }
  return rows;
}



// ----------------------------- calendar & revision helpers -----------------------------

async function handleCalendarFile(app: App, input: HTMLInputElement): Promise<void> {
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;
  const res = await readCalendarFile(file, app.catalog);
  if (res.status === 'pick') {
    app.ui.calendarPick = { choices: res.choices, source: 'calendar' };
    app.ui.modal = 'calendar-pick';
    app.render();
    return;
  }
  if (res.status === 'error') {
    app.ui.timetableNotice = { message: res.message, ok: false };
    app.toast(res.message, 'error');
    app.render();
    return;
  }
  // Save the calendar and return to the Timetable tab in Settings so the result is visible.
  finishCalendarImport(app, res.choice.name, res.choice.calendar);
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
  // Fill the shared weekly total and streak by themselves: upload the new session now.
  void syncStudyActivity(app);
}

function setFocusMode(app: App, mode: PomodoroMode, resetRound = false): void {
  const cfg = app.ui.pomodoro;
  const mins = modeMinutes(cfg, mode);
  app.ui.focus = { mode, total: mins * 60, remaining: mins * 60, running: false, round: resetRound ? 0 : app.ui.focus.round, endsAt: null };
  app.persistUi();
  app.render();
}

// ----------------------------- calendar planning helpers -----------------------------

/** Turn a click or drop on a day column into a snapped start time (minutes from midnight). */
function slotMinutesFromClick(target: HTMLElement, event?: { clientY?: number }): number {
  const rangeStart = Number(target.dataset.rangeStart) || 8 * 60;
  const scale = Number(target.dataset.scale) || 1;
  if (!event || typeof event.clientY !== 'number') return Math.min(22 * 60, rangeStart + 60);
  const rect = target.getBoundingClientRect();
  const raw = rangeStart + (event.clientY - rect.top) / scale;
  const snapped = Math.round(raw / 5) * 5;
  return Math.max(6 * 60, Math.min(23 * 60, snapped));
}

function openCalendarEventModal(app: App, opts: { date?: string; start?: string } = {}): void {
  const { plan } = currentPlan(app);
  const today = todayKey();
  const inWeek = plan.days.some((d) => d.date === today);
  const date = opts.date || (inWeek ? today : plan.monday);
  const startMin = Math.max(6 * 60, Math.min(23 * 60, opts.start ? minutesOf(opts.start) : 17 * 60));
  const endMin = Math.min(23 * 60 + 55, Math.max(startMin + 15, startMin + 60));
  app.ui.calEventDraft = {
    date,
    start: hhmmFromMinutes(startMin),
    end: hhmmFromMinutes(endMin),
    title: '',
    note: '',
    subjectId: '',
  };
  app.ui.calTray = null;
  app.ui.modal = 'calendar-event';
  app.render();
}

/** Scroll the tray list just enough to show a task (used after adding a new one). */
function revealTrayTask(taskId: string): void {
  if (!taskId) return;
  const list = document.querySelector('.cal-tray-list') as HTMLElement | null;
  const el = list?.querySelector(`.cal-tray-task[data-id="${taskId}"]`) as HTMLElement | null;
  if (!list || !el) return;
  const lr = list.getBoundingClientRect();
  const er = el.getBoundingClientRect();
  if (er.top < lr.top) list.scrollTop -= lr.top - er.top + 4;
  else if (er.bottom > lr.bottom) list.scrollTop += er.bottom - lr.bottom + 4;
}

/** Open the task editor for an existing task (used from a booked task block). */
function openTaskEditorById(app: App, taskId: string): void {
  const view = taskViewsFor(app.ws).find((t) => t.id === taskId);
  if (!view) {
    app.toast('That task no longer exists.', 'info');
    return;
  }
  const lists = loadTaskLists();
  app.ui.taskDraft = {
    id: view.id, title: view.title, subject_id: view.subject_id || '', due_date: view.due_date || '',
    priority: view.priority, estimate_minutes: view.estimate_minutes,
    paper_id: view.paper_id || '', topic_id: view.topic_id || '', subtopic_id: view.subtopic_id || '',
    list_id: taskListInfo(lists, view.listId).id, kind: view.homework ? 'homework' : 'task',
    week: view.weekNumber != null ? String(view.weekNumber) : '', repeat_weekly: view.repeats,
  };
  app.ui.calEventDraft = null;
  app.ui.modal = 'task';
  app.render();
}

/** Link an existing task to a revision block. Also moves the block to the task's subject when it has one. */
function assignTaskToBlock(app: App, taskId: string, blockId: string): boolean {
  const task = taskViewsFor(app.ws).find((t) => t.id === taskId);
  if (!task) {
    app.toast('That task no longer exists.', 'info');
    return false;
  }
  const { plan, store } = currentPlan(app);
  const block = plan.days.flatMap((d) => d.blocks).find((b) => b.id === blockId);
  if (!block) {
    app.toast('That block is not in this week any more.', 'info');
    return false;
  }
  const prev = store.overrides[blockId] || {};
  const next: RevisionOverride = { ...prev, hidden: false, taskId: task.id };
  const previousSubject = prev.subjectId || block.subjectId;
  const subjectId = task.subject_id && app.catalog.some((s) => s.id === task.subject_id) ? task.subject_id : block.subjectId;
  if (subjectId) next.subjectId = subjectId;
  // A subtopic belongs to one subject: drop it when the task moves this block to another subject.
  if (subjectId && subjectId !== previousSubject) {
    delete next.subtopicId;
    delete next.subtopicLabel;
  }
  if (!next.subtopicId && task.subtopic_id && (!task.subject_id || task.subject_id === subjectId)) {
    const ref = findSubtopic(app, task.subject_id || subjectId, task.subtopic_id, task.topic_id, task.paper_id);
    if (ref) {
      next.subtopicId = ref.subtopicId;
      next.subtopicLabel = `${ref.topicTitle} · ${ref.subtopicTitle}`;
    }
  }
  store.overrides = { ...store.overrides, [blockId]: next };
  saveRevisionStore(store);
  if (app.ui.calTray) app.ui.calTray.taskId = '';
  app.render();
  app.toast(`Linked "${task.title}" to the ${block.start} revision block.`, 'success');
  return true;
}

/** Book a task on the timetable at a date and start time. */
function bookTaskAt(app: App, taskId: string, date: string, startMin: number): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const task = taskViewsFor(app.ws).find((t) => t.id === taskId);
  if (!task) {
    app.toast('That task no longer exists.', 'info');
    return false;
  }
  const events = loadUserEvents();
  const estimate = Math.max(15, Math.min(120, Math.round((task.estimate_minutes || 30) / 5) * 5));
  const startClamped = Math.max(6 * 60, Math.min(23 * 60, Math.round(startMin / 5) * 5));
  const endMin = Math.min(23 * 60 + 55, startClamped + estimate);
  const start = hhmmFromMinutes(startClamped);
  if (events.some((e) => e.taskId === taskId && e.date === date && e.start === start)) {
    app.toast('That task is already booked in this slot.', 'info');
    return true;
  }
  const { plan } = currentPlan(app);
  const day = plan.days.find((d) => d.date === date);
  if (day?.events.some((e) => startClamped < minutesOf(e.e) && endMin > minutesOf(e.s))) {
    app.toast('That time has a lesson or school event. Pick a free time.', 'info');
    return false;
  }
  if (events.some((e) => e.date === date && startClamped < minutesOf(e.end) && endMin > minutesOf(e.start))) {
    app.toast('That time overlaps another item on your timetable. Pick a free time.', 'info');
    return false;
  }
  const end = hhmmFromMinutes(endMin);
  const event: UserEvent = {
    id: `ev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    date,
    start,
    end,
    title: task.title.slice(0, 100),
    note: '',
    subjectId: task.subject_id || null,
    taskId: task.id,
  };
  saveUserEvents([...events, event]);
  app.ui.calTray = null;
  app.render();
  const dt = new Date(`${date}T00:00:00`);
  const dayLabel = Number.isNaN(dt.getTime()) ? date : dt.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  app.toast(`Booked "${task.title}" on ${dayLabel}, ${start}–${end}.`, 'success');
  return true;
}

// Drag a task from the tray onto a revision block (link) or a day column (book time).
let draggedTaskId = '';

function clearDropMarks(): void {
  document.querySelectorAll('.is-drop-target').forEach((el) => el.classList.remove('is-drop-target'));
  document.getElementById('cal-drop-pin')?.remove();
}

function dragTaskIdFrom(event: DragEvent): string {
  if (draggedTaskId) return draggedTaskId;
  try {
    return event.dataTransfer?.getData('text/plain') || '';
  } catch {
    return '';
  }
}

function endCalendarDrag(): void {
  draggedTaskId = '';
  document.body.classList.remove('cal-dragging');
  document.querySelectorAll('.is-dragging').forEach((el) => el.classList.remove('is-dragging'));
  clearDropMarks();
}

export function calendarDragStart(event: DragEvent): boolean {
  const el = (event.target as HTMLElement | null)?.closest?.('[data-drag-task]') as HTMLElement | null;
  if (!el) return false;
  const id = el.dataset.dragTask || el.dataset.id || '';
  if (!id) return false;
  draggedTaskId = id;
  try {
    event.dataTransfer?.setData('text/plain', id);
    if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move';
  } catch {
    /* dataTransfer can be read-only in some browsers */
  }
  document.body.classList.add('cal-dragging');
  el.classList.add('is-dragging');
  return true;
}

export function calendarDragOver(event: DragEvent): boolean {
  const id = dragTaskIdFrom(event);
  if (!id) return false;
  const target = event.target as HTMLElement | null;
  const block = target?.closest?.('.cal-block') as HTMLElement | null;
  const col = target?.closest?.('.cal-col') as HTMLElement | null;
  if (block && col) {
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
    if (!block.classList.contains('is-drop-target')) {
      clearDropMarks();
      block.classList.add('is-drop-target');
    }
    return true;
  }
  if (col && !target?.closest?.('.cal-event, .cal-user')) {
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
    if (!col.classList.contains('is-drop-target')) {
      clearDropMarks();
      col.classList.add('is-drop-target');
    }
    const rangeStart = Number(col.dataset.rangeStart) || 8 * 60;
    const scale = Number(col.dataset.scale) || 1;
    const snapped = slotMinutesFromClick(col, event);
    let pin = document.getElementById('cal-drop-pin');
    if (!pin) {
      pin = document.createElement('div');
      pin.id = 'cal-drop-pin';
      pin.className = 'cal-drop-pin';
      const label = document.createElement('span');
      pin.appendChild(label);
      col.appendChild(pin);
    }
    pin.style.top = `${((snapped - rangeStart) * scale).toFixed(1)}px`;
    const label = pin.firstElementChild as HTMLElement | null;
    if (label) label.textContent = `Book ${hhmmFromMinutes(snapped)}`;
    return true;
  }
  clearDropMarks();
  return false;
}

export function calendarDrop(app: App, event: DragEvent): boolean {
  const id = dragTaskIdFrom(event);
  if (!id) return false;
  const target = event.target as HTMLElement | null;
  const block = target?.closest?.('.cal-block') as HTMLElement | null;
  const col = target?.closest?.('.cal-col') as HTMLElement | null;
  endCalendarDrag();
  if (block && col) {
    event.preventDefault();
    return assignTaskToBlock(app, id, block.dataset.id || '');
  }
  if (col && !target?.closest?.('.cal-event, .cal-user')) {
    event.preventDefault();
    return bookTaskAt(app, id, col.dataset.date || '', slotMinutesFromClick(col, event));
  }
  return false;
}

export function calendarDragEnd(): void {
  endCalendarDrag();
}

/** Click actions. Returns true when the action was handled here. */
export function handleStudyAction(app: App, action: string, target: HTMLElement, event?: MouseEvent): boolean {
  const ds = target.dataset;
  const id = ds.id || '';
  if (handleKoAction(app, action, target)) return true;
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
      const match = topic !== 'all' ? PAPER_QUESTIONS.find((q) => q.subjectId === subjectId && questionAllowedForProfile(q, app.ws.profile) && questionInRagTopic(subjectId, topic, q.topic)) : undefined;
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
      app.ui.knowledge.tab = (ds.tab as 'organisers' | 'resources' | 'techniques' | 'boards') || 'organisers';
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

    // ---------------- Exam practice ----------------
    case 'papers-subject': {
      const subjectId = id || 'chemistry';
      const p = app.ui.papers;
      p.subjectId = subjectId;
      p.paper = firstPaperId(subjectId);
      p.topic = 'all';
      const profile = app.ws.profile;
      const tiered = ['mathematics', 'combined-science', 'biology', 'chemistry', 'physics'].includes(subjectId);
      p.tier = tiered && profile ? (subjectId === 'mathematics' ? profile.maths_tier : profile.science_tier) : 'all';
      p.openId = null;
      p.attempt = null;
      p.view = 'library';
      p.answer = '';
      p.hint = { open: false, loading: false, text: '', error: '' };
      app.render();
      return true;
    }
    case 'papers-paper':
      app.ui.papers.paper = ds.paper || app.ui.papers.paper;
      app.ui.papers.topic = 'all';
      app.ui.papers.openId = null;
      app.ui.papers.view = 'library';
      app.ui.papers.attempt = null;
      app.render();
      return true;
    case 'papers-tier':
      app.ui.papers.tier = (ds.tier as 'all' | 'foundation' | 'higher') || 'all';
      app.render();
      return true;
    case 'papers-set-filter':
      app.ui.papers.setFilter = (ds.filter as typeof app.ui.papers.setFilter) || 'all';
      app.render();
      return true;
    case 'papers-history-toggle':
      app.ui.papers.showHistory = !app.ui.papers.showHistory;
      app.render();
      return true;
    case 'papers-toggle':
      app.ui.papers.revealed[id] = !app.ui.papers.revealed[id];
      app.render();
      return true;
    case 'papers-start':
      startPracticeSet(app, undefined, { kind: ds.mode === 'paper' ? 'paper' : 'practice' });
      return true;
    case 'papers-start-one': {
      const q = findQuestion(id);
      if (!q) return true;
      startAttempt(app, [id], { kind: 'practice', title: `${q.topic} · 1 question` });
      return true;
    }
    case 'paper-match-left': {
      const left = Number(ds.matchLeft);
      if (!Number.isFinite(left)) return true;
      app.ui.papers.matchActive = app.ui.papers.matchActive === left ? null : left;
      app.render();
      return true;
    }
    case 'paper-match-right': {
      const attempt = app.ui.papers.attempt;
      const q = attempt ? currentQuestion(attempt) : undefined;
      const right = Number(ds.matchRight);
      const left = app.ui.papers.matchActive;
      if (!attempt || !q || left === null || !Number.isFinite(right)) return true;
      attempt.matches[q.id] = attempt.matches[q.id] || {};
      for (const [key, value] of Object.entries(attempt.matches[q.id])) {
        if (Number(key) !== left && value === right) delete attempt.matches[q.id][Number(key)];
      }
      attempt.matches[q.id][left] = right;
      app.ui.papers.matchActive = null;
      saveActiveAttempt(attempt);
      app.render();
      return true;
    }
    case 'paper-match-clear': {
      const attempt = app.ui.papers.attempt;
      const q = attempt ? currentQuestion(attempt) : undefined;
      if (!attempt || !q || attempt.revealed) return true;
      delete attempt.matches[q.id];
      app.ui.papers.matchActive = null;
      saveActiveAttempt(attempt);
      app.render();
      return true;
    }
    case 'papers-review-weak': {
      const ids = (ds.ids || '').split(',').filter(Boolean);
      startPracticeSet(app, ids, { kind: 'retry', title: ds.title || 'Retry missed questions' });
      return true;
    }
    case 'papers-resume': {
      const attempt = loadActiveAttempt();
      if (!attempt || attempt.finished) {
        app.toast('No saved attempt to resume.', 'info');
        return true;
      }
      // Start the question clock fresh on resume so time away is never counted.
      attempt.questionStartedAt = Date.now();
      app.ui.papers.attempt = attempt;
      app.ui.papers.subjectId = attempt.subjectId || app.ui.papers.subjectId;
      app.ui.papers.paper = attempt.paperId || app.ui.papers.paper;
      app.ui.papers.view = 'attempt';
      app.render();
      return true;
    }
    case 'papers-reveal': {
      const attempt = app.ui.papers.attempt;
      if (!attempt) return true;
      attempt.revealed = true;
      const q = currentQuestion(attempt);
      if (q) {
        if (isMatchingQuestion(q) && q.pairs) {
          if (attempt.awards) delete attempt.awards[q.id];
          const matches = attempt.matches[q.id] || {};
          const correct = q.pairs.filter((_, i) => matches[i] === i).length;
          attempt.points[q.id] = attempt.points[q.id] || {};
          q.markScheme.forEach((p, i) => {
            attempt.points[q.id][i] = i < correct;
          });
          if (correct > 0 && correct < q.pairs.length && q.markScheme.length === 1) {
            // Partially correct matching earns part marks only when the scheme supports it.
            attempt.points[q.id][0] = false;
          }
        }
        syncLegacyMarks(attempt, q);
      }
      saveActiveAttempt(attempt);
      app.render();
      return true;
    }
    case 'papers-skip':
      advanceAttempt(app, true);
      return true;
    case 'papers-next':
      advanceAttempt(app, false);
      return true;
    case 'papers-confidence': {
      const attempt = app.ui.papers.attempt;
      const q = attempt ? currentQuestion(attempt) : undefined;
      const value = ds.level as 'low' | 'medium' | 'high';
      if (!attempt || !q || !['low', 'medium', 'high'].includes(value)) return true;
      if (attempt.confidence[q.id] === value) delete attempt.confidence[q.id];
      else attempt.confidence[q.id] = value;
      saveActiveAttempt(attempt);
      app.render();
      return true;
    }
    case 'papers-ai-mark': {
      const attempt = app.ui.papers.attempt;
      const q = attempt ? currentQuestion(attempt) : undefined;
      if (q) void runAiMark(app, q);
      return true;
    }
    case 'papers-auto-mark': {
      if (app.ui.papers.attempt && !app.ui.papers.attempt.finished && !app.ui.papers.autoMark?.running) void runAutoMarkPaper(app);
      return true;
    }
    case 'papers-hint': {
      const attempt = app.ui.papers.attempt;
      const q = attempt ? currentQuestion(attempt) : undefined;
      if (q) void runHint(app, q);
      return true;
    }
    case 'papers-hint-close':
      app.ui.papers.hint = { open: false, loading: false, text: '', error: '' };
      app.render();
      return true;
    case 'papers-ko':
      if (app.ui.papers.attempt) {
        app.ui.papers.attempt.koOpenId = app.ui.papers.attempt.koOpenId === id ? null : id;
        app.render();
      }
      return true;
    case 'papers-coach-start': {
      const attempt = app.ui.papers.attempt;
      const q = attempt ? currentQuestion(attempt) : undefined;
      if (q) void runCoachStart(app, q);
      return true;
    }
    case 'papers-coach-send': {
      const attempt = app.ui.papers.attempt;
      const q = attempt ? currentQuestion(attempt) : undefined;
      if (q) void runCoachSend(app, q, app.ui.papers.coachInput);
      return true;
    }
    case 'papers-coach-audit': {
      const attempt = app.ui.papers.attempt;
      const q = attempt ? currentQuestion(attempt) : undefined;
      if (q) void runCoachAudit(app, q);
      return true;
    }
    case 'papers-timer-pause': {
      const attempt = app.ui.papers.attempt;
      if (!attempt || !attempt.countdown || attempt.finished) return true;
      if (attempt.paused) {
        attempt.paused = false;
        attempt.timerDeadline = Date.now() + (attempt.remainingSec ?? 0) * 1000;
        attempt.questionStartedAt = Date.now();
      } else {
        if (attempt.timerDeadline) attempt.remainingSec = Math.max(0, Math.ceil((attempt.timerDeadline - Date.now()) / 1000));
        addCurrentTime(attempt);
        attempt.paused = true;
        attempt.timerDeadline = null;
        attempt.questionStartedAt = 0;
      }
      saveActiveAttempt(attempt);
      app.render();
      return true;
    }
    case 'papers-finish':
      finalizeAttempt(app);
      app.render();
      return true;
    case 'papers-retry-summary': {
      const attempt = app.ui.papers.attempt;
      if (!attempt) return true;
      const kind = attempt.kind === 'retry' ? 'retry' : 'retry';
      startAttempt(app, attempt.ids, { kind, title: `${attempt.title} · Retry` });
      return true;
    }
    case 'papers-end': {
      const attempt = app.ui.papers.attempt;
      if (attempt && !attempt.finished) {
        // Bank the time spent on the current question, then clear the clock.
        if (!attempt.paused) addCurrentTime(attempt);
        attempt.questionStartedAt = 0;
        saveActiveAttempt(attempt);
      }
      app.ui.papers.attempt = null;
      app.ui.papers.answer = '';
      app.ui.papers.view = 'library';
      app.ui.papers.hint = { open: false, loading: false, text: '', error: '' };
      app.render();
      return true;
    }
    case 'papers-discard':
      removeStore(STORAGE.attempt);
      app.ui.papers.attempt = null;
      app.ui.papers.answer = '';
      app.ui.papers.view = 'library';
      app.render();
      app.toast('Saved attempt discarded.', 'info');
      return true;
    case 'papers-edit-custom': {
      const paper = loadCustomPapers().find((p) => p.id === id);
      if (!paper) return true;
      app.ui.papers.importDraft = customToDraft(paper);
      app.ui.papers.importError = '';
      app.ui.papers.importFileError = '';
      app.ui.modal = 'paper-import';
      app.ui.papers.importBusy = false;
      app.render();
      return true;
    }
    case 'papers-delete-custom': {
      const paper = loadCustomPapers().find((p) => p.id === id);
      if (!paper) return true;
      if (!window.confirm(`Delete the imported paper “${paper.title}”?`)) return true;
      saveCustomPapers(loadCustomPapers().filter((p) => p.id !== id));
      if (app.ui.papers.paper === customPaperKey(id)) {
        app.ui.papers.paper = firstPaperId(app.ui.papers.subjectId);
        app.ui.papers.attempt = null;
      }
      app.render();
      app.toast('Imported paper deleted.', 'info');
      return true;
    }
    case 'open-paper-import': {
      app.ui.papers.importDraft = blankImportDraft(app.ui.papers.subjectId || 'chemistry');
      app.ui.papers.importError = '';
      app.ui.papers.importFileError = '';
      app.ui.papers.importBusy = false;
      app.ui.modal = 'paper-import';
      app.render();
      return true;
    }
    case 'paper-import-pick':
      (document.getElementById('paper-import-file') as HTMLInputElement | null)?.click();
      return true;
    case 'paper-import-parse': {
      const rawEl = document.getElementById('paper-import-raw') as HTMLTextAreaElement | null;
      const raw = rawEl?.value ?? app.ui.papers.importDraft?.rawText ?? '';
      const draft = app.ui.papers.importDraft || blankImportDraft(app.ui.papers.subjectId || 'chemistry');
      const parsed = parsePaperText(raw, draft.subjectId);
      if (draft.title) parsed.title = draft.title;
      if (draft.board) parsed.board = draft.board;
      if (draft.sourceUrl) parsed.sourceUrl = draft.sourceUrl;
      app.ui.papers.importDraft = parsed;
      app.ui.papers.importFileError = '';
      app.render();
      return true;
    }
    case 'paper-import-add-question': {
      const draft = app.ui.papers.importDraft;
      if (!draft) return true;
      draft.questions.push(blankDraftQuestion(draft.questions.length));
      app.render();
      return true;
    }
    case 'paper-import-remove-question': {
      const draft = app.ui.papers.importDraft;
      const index = Number(ds.index);
      if (!draft || !Number.isFinite(index)) return true;
      draft.questions.splice(index, 1);
      app.render();
      return true;
    }
    case 'paper-import-example': {
      const raw = `AQA GCSE History · Example imported paper\n\n1. Describe one way the Treaty of Versailles limited Germany's military. [2 marks]\n\n2. Explain why the Weimar Republic faced opposition from 1919 to 1923. [8 marks]\n\n3. 'The main reason for the Nazi rise to power was the Great Depression.' How far do you agree? Write an essay. [16 marks]\n\nMark scheme\nQuestion 1\n- Germany's army was limited to 100,000 men (1 mark)\n- Conscription was banned and the navy was restricted (1 mark)\nQuestion 2\n- The 'stab in the back' myth blamed the new government for defeat (1 mark)\n- The Treaty of Versailles was seen as a humiliating diktat (1 mark)\n- The Spartacist uprising and Freikorps showed weakness (1 mark)\n- Hyperinflation in 1923 destroyed savings and trust (1 mark)\n- Political violence and assassinations undermined the Republic (1 mark)\n- The voting system and Article 48 created instability (1 mark)\n- Proportional representation produced weak coalitions (1 mark)\nQuestion 3\n- Clear judgement on how far the Depression mattered (4 marks)\n- Explains the Depression's impact: unemployment, Nazi votes, propaganda (4 marks)\n- Explains other causes: Treaty resentment, Weimar weakness, Hitler's leadership (4 marks)\n- Sustained argument with precise evidence and a justified conclusion (4 marks)`;
      const parsed = parsePaperText(raw, app.ui.papers.subjectId || 'history', 'example.txt');
      parsed.title = 'Weimar and Nazi Germany · Example';
      parsed.subjectId = 'history';
      parsed.board = 'AQA';
      parsed.year = '2024';
      app.ui.papers.importDraft = parsed;
      app.render();
      return true;
    }

    // ---------------- Cover & Check ----------------
    case 'ko-cover': {
      const entry = KNOWLEDGE.find((e) => e.id === id);
      if (!entry) return true;
      app.ui.cover = {
        entryId: entry.id,
        subjectId: entry.subjectId,
        phase: 'recall',
        written: '',
        checked: {},
        revealed: false,
        startedAt: Date.now(),
        timed: false,
        endsAt: null,
      };
      app.render();
      return true;
    }
    case 'cover-timer': {
      const c = app.ui.cover;
      if (!c) return true;
      c.timed = !c.timed;
      c.endsAt = c.timed ? Date.now() + 120000 : null;
      if (c.timed && c.phase === 'recall') c.startedAt = Date.now();
      app.render();
      return true;
    }
    case 'cover-reveal': {
      const c = app.ui.cover;
      if (!c) return true;
      c.phase = 'check';
      c.revealed = true;
      c.endsAt = null;
      app.render();
      return true;
    }
    case 'cover-finish': {
      coverRecordFromState(app);
      app.render();
      return true;
    }
    case 'cover-restart': {
      const c = app.ui.cover;
      if (!c) return true;
      c.phase = 'recall';
      c.written = '';
      c.checked = {};
      c.revealed = false;
      c.startedAt = Date.now();
      c.timed = false;
      c.endsAt = null;
      c.result = undefined;
      app.render();
      return true;
    }
    case 'cover-close':
      app.ui.cover = null;
      app.render();
      return true;

    // ---------------- Progress, mistakes, mocks and planner ----------------
    case 'progress-tab':
      app.ui.progress.tab = (ds.tab as typeof app.ui.progress.tab) || 'overview';
      app.render();
      return true;
    case 'open-progress-tab': {
      const tab = ds.tab || 'overview';
      app.ui.progress.tab = (['overview', 'mistakes', 'mocks', 'planner', 'targets', 'timing'].includes(tab) ? tab : 'overview') as typeof app.ui.progress.tab;
      app.go('progress');
      return true;
    }
    case 'open-essay-practice':
      if (examWeekPaused(app)) return true;
      app.ui.papers.setFilter = 'essay';
      app.go('papers');
      return true;
    case 'pastpaper-toggle': {
      const year = Number(ds.year);
      const subjectId = ds.subjectId || '';
      const board = ds.board || '';
      const paperId = ds.paperId || '';
      if (!subjectId || !board || !paperId || !Number.isFinite(year)) return true;
      const res = toggleDonePaper({ subjectId, board, year, series: ds.series || 'May/June', paperId, paperTitle: ds.paperTitle || paperId });
      app.toast(res.done ? 'Paper ticked off as done.' : 'Paper marked as unused.', res.done ? 'success' : 'info');
      app.render();
      return true;
    }
    case 'pastpaper-delete': {
      if (!id) return true;
      if (removeDonePaper(id)) app.toast('Paper removed from the tracker.', 'info');
      app.render();
      return true;
    }
    case 'progress-subject':
      app.ui.progress.subjectId = id || 'all';
      app.render();
      return true;
    case 'mistake-filter':
      app.ui.progress.mistakeFilter = (ds.filter as typeof app.ui.progress.mistakeFilter) || 'open';
      app.render();
      return true;
    case 'mistake-form-toggle':
      app.ui.progress.showMistakeForm = !app.ui.progress.showMistakeForm;
      app.render();
      return true;
    case 'mistake-resolve': {
      const list = loadMistakes();
      const item = list.find((m) => m.id === id);
      if (!item) return true;
      item.resolved = !item.resolved;
      if (!item.resolved) { item.stage = 0; item.dueAt = Date.now() + 86400000; }
      saveMistakes(list);
      app.render();
      app.toast(item.resolved ? 'Marked as resolved.' : 'Moved back to open mistakes.', 'success');
      return true;
    }
    case 'mistake-delete': {
      saveMistakes(loadMistakes().filter((m) => m.id !== id));
      app.render();
      app.toast('Mistake removed.', 'info');
      return true;
    }
    case 'mistake-retry': {
      const item = loadMistakes().find((m) => m.id === id);
      if (!item) return true;
      if (!item.questionId || !findQuestion(item.questionId)) {
        app.toast('This mistake is from a manual entry. Retry it on paper, then mark it resolved.', 'info');
        return true;
      }
      app.ui.papers.subjectId = item.subjectId;
      const q = findQuestion(item.questionId)!;
      app.ui.papers.paper = q.paper;
      app.ui.papers.topic = 'all';
      go(app, 'papers');
      startAttempt(app, [item.questionId], { kind: 'retry', title: `Retry · ${item.topic}` });
      return true;
    }
    case 'mock-form-toggle':
      app.ui.progress.showMockForm = !app.ui.progress.showMockForm;
      app.render();
      return true;
    case 'mock-delete':
      saveMocks(loadMocks().filter((m) => m.id !== id));
      app.render();
      app.toast('Mock removed.', 'info');
      return true;
    case 'mock-practise': {
      const mock = loadMocks().find((m) => m.id === id);
      if (!mock) return true;
      app.ui.papers.subjectId = mock.subjectId;
      app.ui.papers.paper = firstPaperId(mock.subjectId);
      app.ui.papers.topic = 'all';
      app.ui.papers.view = 'library';
      go(app, 'papers');
      return true;
    }
    case 'plan-form-toggle':
      app.ui.progress.showPlanForm = !app.ui.progress.showPlanForm;
      app.render();
      return true;
    case 'plan-delete':
      saveExamPlan(loadExamPlan().filter((e) => e.id !== id));
      app.render();
      app.toast('Exam removed from your plan.', 'info');
      return true;
    case 'plan-practise': {
      const entry = loadExamPlan().find((e) => e.id === id);
      if (!entry) return true;
      app.ui.papers.subjectId = entry.subjectId;
      app.ui.papers.paper = firstPaperId(entry.subjectId);
      app.ui.papers.topic = 'all';
      app.ui.papers.view = 'library';
      go(app, 'papers');
      return true;
    }

    // ---------------- Theme, help, notices and course preferences ----------------
    case 'theme-set': {
      const theme = ds.theme as 'auto' | 'light' | 'dark' | 'contrast';
      if (theme !== 'auto' && theme !== 'light' && theme !== 'dark' && theme !== 'contrast') return true;
      const prefs = loadPrefs();
      savePrefs({ ...prefs, theme });
      applyTheme({ ...prefs, theme });
      app.render();
      return true;
    }
    case 'accent-set': {
      const accent = ds.accent || '';
      if (!['pine', 'cobalt', 'plum', 'amber', 'rose', 'slate'].includes(accent)) return true;
      savePrefs({ ...loadPrefs(), accent: accent as 'pine' | 'cobalt' | 'plum' | 'amber' | 'rose' | 'slate' });
      app.render();
      return true;
    }
    case 'open-help':
      app.ui.helpTopic = ds.topic || 'start';
      app.ui.modal = 'help';
      app.render();
      return true;
    case 'help-topic':
      app.ui.helpTopic = ds.topic || 'start';
      app.render();
      return true;
    case 'notice-dismiss':
      dismissNotice(id);
      app.render();
      return true;
    case 'tour-start':
      app.ui.modal = null;
      app.ui.sideMenu = false;
      app.ui.calTray = null;
      app.ui.weeklyEdit = null;
      dismissNotice('welcome');
      markTourSeen(app);
      app.ui.tour = { step: 0 };
      app.render();
      return true;
    case 'tour-next': {
      if (!app.ui.tour) return true;
      if (app.ui.tour.step >= TOUR_STEPS.length - 1) {
        markTourSeen(app);
        app.ui.tour = null;
        app.ui.sideMenu = false;
      } else {
        app.ui.tour = { step: app.ui.tour.step + 1 };
      }
      app.render();
      return true;
    }
    case 'tour-back':
      if (app.ui.tour && app.ui.tour.step > 0) {
        app.ui.tour = { step: app.ui.tour.step - 1 };
        app.render();
      }
      return true;
    case 'tour-skip':
      markTourSeen(app);
      app.ui.tour = null;
      app.ui.sideMenu = false;
      app.render();
      return true;
    case 'markdown-help-toggle':
      app.ui.notes.showMarkdownHelp = !app.ui.notes.showMarkdownHelp;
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
      app.ui.calTray = null;
      app.render();
      return true;
    }
    case 'tt-today':
      app.ui.timetable.weekOffset = 0;
      app.ui.calTray = null;
      app.render();
      return true;
    case 'cal-slot': {
      const date = ds.date || '';
      if (!date) return true;
      const startMin = slotMinutesFromClick(target, event);
      if (app.ui.calTray?.taskId) {
        bookTaskAt(app, app.ui.calTray.taskId, date, startMin);
        return true;
      }
      app.ui.calTray = { date, start: hhmmFromMinutes(startMin), taskId: '' };
      app.render();
      return true;
    }
    case 'cal-busy':
      app.toast('That time has a school event. Pick a free time.', 'info');
      return true;
    case 'cal-tray-close':
      app.ui.calTray = null;
      app.render();
      return true;
    case 'cal-tray-pick': {
      const tray = app.ui.calTray;
      if (!tray || !id) return true;
      tray.taskId = tray.taskId === id ? '' : id;
      app.render();
      return true;
    }
    case 'cal-tray-new-event': {
      const tray = app.ui.calTray;
      if (!tray) return true;
      openCalendarEventModal(app, { date: tray.date, start: tray.start });
      return true;
    }
    case 'cal-new-event':
      openCalendarEventModal(app);
      return true;
    case 'cal-edit-event': {
      const ue = loadUserEvents().find((e) => e.id === id);
      if (!ue) {
        app.toast('That event is no longer on your timetable.', 'info');
        return true;
      }
      const taskExists = Boolean(ue.taskId && taskViewsFor(app.ws).some((t) => t.id === ue.taskId));
      app.ui.calEventDraft = {
        id: ue.id,
        date: ue.date,
        start: ue.start,
        end: ue.end,
        title: ue.title,
        note: ue.note || '',
        subjectId: ue.subjectId || '',
        taskId: taskExists ? ue.taskId || undefined : undefined,
      };
      app.ui.calTray = null;
      app.ui.modal = 'calendar-event';
      app.render();
      return true;
    }
    case 'cal-event-delete': {
      const eventId = id || app.ui.calEventDraft?.id || '';
      if (!eventId) return true;
      const events = loadUserEvents();
      const had = events.some((e) => e.id === eventId);
      if (had) saveUserEvents(events.filter((e) => e.id !== eventId));
      app.ui.modal = null;
      app.ui.calEventDraft = null;
      app.render();
      app.toast(had ? 'Removed from your timetable.' : 'That event was already gone.', 'info');
      return true;
    }
    case 'cal-event-toggle-task': {
      const view = taskViewsFor(app.ws).find((t) => t.id === id);
      if (!view) {
        app.toast('That task no longer exists.', 'info');
        return true;
      }
      const res = command('set_task_done', { task_id: id, done: !view.done });
      app.applyState(res.state);
      app.refreshAnalytics();
      app.scheduleCloudSync();
      app.toast(!view.done ? 'Task marked done.' : 'Task marked not done.', 'success');
      app.render();
      return true;
    }
    case 'cal-event-open-task':
      openTaskEditorById(app, id);
      return true;
    case 'open-revision-plan':
      app.ui.modal = 'revision-plan';
      app.ui.calTray = null;
      app.render();
      return true;
    case 'open-weekly-plan':
    case 'open-timetable-editor':
      app.ui.modal = 'timetable-editor';
      app.ui.weeklyEdit = null;
      app.ui.teSelection = null;
      app.ui.teSubjectPick = null;
      app.ui.calTray = null;
      app.render();
      return true;
    case 'te-cancel':
      app.ui.teSelection = null;
      app.render();
      return true;
    case 'te-apply': {
      const sel = app.ui.teSelection;
      if (!sel) return true;
      const kind = (ds.kind || '') as TeMarkKind;
      if (!['school', 'club', 'study', 'eating'].includes(kind)) return true;
      const res = teApplySelection(sel, kind);
      app.ui.teSelection = null;
      app.ui.weeklyEdit = null;
      app.render();
      app.toast(res.message, res.ok ? 'success' : 'error');
      return true;
    }
    case 'te-clear': {
      const sel = app.ui.teSelection;
      if (!sel) return true;
      const removed = teClearSelection(sel);
      app.ui.teSelection = null;
      app.ui.weeklyEdit = null;
      app.render();
      app.toast(removed > 0 ? `Cleared ${removed} block${removed === 1 ? '' : 's'} from the selected area.` : 'Nothing to clear in that area.', removed > 0 ? 'success' : 'info');
      return true;
    }
    case 'te-reset':
      saveWeeklyPlan(defaultWeeklyPlan());
      app.ui.weeklyEdit = null;
      app.ui.teSelection = null;
      app.ui.teSubjectPick = null;
      app.render();
      app.toast('Timetable editor reset to school 08:00–17:00, Monday to Friday.', 'success');
      return true;
    case 'te-block-edit': {
      const block = loadWeeklyPlan().blocks.find((b) => b.id === (ds.id || ''));
      if (!block) return true;
      const cat = teCatOf(block);
      app.ui.teSelection = null;
      if (cat === 'study' || cat === 'homework') {
        app.ui.teSubjectPick = { cat, day: block.day, start: block.start, end: block.end, id: block.id, title: block.title };
        app.ui.weeklyEdit = null;
      } else {
        app.ui.teSubjectPick = null;
        app.ui.weeklyEdit = {
          id: block.id, day: block.day, start: block.start, end: block.end, kind: block.kind,
          title: block.title, subjectId: block.subjectId || '', cat,
        };
      }
      app.render();
      return true;
    }
    case 'te-subject-pick': {
      const pick = app.ui.teSubjectPick;
      if (!pick) return true;
      const plan = loadWeeklyPlan();
      const existing = pick.id ? plan.blocks.find((b) => b.id === pick.id) : null;
      const startMin = minutesOf(pick.start);
      const endMin = teIsTwentyMinute(pick.cat) ? Math.min(minutesOf(pick.end), startMin + TE_STUDY_MINUTES) : minutesOf(pick.end);
      const customTitle = existing && existing.title && !['Study', 'Homework', 'School', 'Away'].includes(existing.title) ? existing.title : '';
      const block = teMakeBlock(pick.cat, pick.day, startMin, ds.subject || null, customTitle || pick.title, existing?.id || null, endMin);
      const saved = teSaveBlocks(plan, teUpsert(plan, block));
      app.ui.teSubjectPick = null;
      app.ui.teSelection = null;
      app.ui.weeklyEdit = null;
      app.render();
      const dayName = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][pick.day] || '';
      const hitLimit = saved.blocks.length >= 400 && !existing ? ' The block limit (400) was reached.' : '';
      app.toast(`${pick.cat === 'homework' ? 'Homework' : 'Study'} block ${existing ? 'saved' : 'added'}: ${dayName} ${block.start}–${block.end} (${TE_STUDY_MINUTES} minutes).${hitLimit}`, 'success');
      return true;
    }
    case 'te-pick-edit': {
      // From the subject picker, open the full block form (times, note, subject, remove).
      const pick = app.ui.teSubjectPick;
      if (!pick) return true;
      const plan = loadWeeklyPlan();
      const existing = pick.id ? plan.blocks.find((b) => b.id === pick.id) : null;
      const fixed = teIsTwentyMinute(pick.cat);
      const endMin = fixed ? Math.min(23 * 60, minutesOf(pick.start) + TE_STUDY_MINUTES) : minutesOf(pick.end);
      app.ui.weeklyEdit = {
        id: pick.id,
        day: pick.day,
        start: pick.start,
        end: hhmmFromMinutes(Math.max(minutesOf(pick.start) + 15, endMin)),
        kind: pick.cat === 'study' ? 'study' : 'busy',
        title: existing && !['Study', 'Homework'].includes(existing.title) ? existing.title : '',
        subjectId: existing?.subjectId || '',
        cat: pick.cat,
      };
      app.ui.teSubjectPick = null;
      app.render();
      return true;
    }
    case 'te-subject-cancel':
      app.ui.teSubjectPick = null;
      app.render();
      return true;
    case 'te-palette-add': {
      const cat = (ds.cat || '') as TePaletteCat;
      const item = TE_PALETTE.find((p) => p.cat === cat);
      if (!item) return true;
      const plan = loadWeeklyPlan();
      const day = (new Date().getDay() + 6) % 7;
      const from = Math.max(minutesOf(plan.wake || '07:00'), 16 * 60);
      const startMin = teFirstFreeStart(plan, day, from, item.minutes);
      if (item.cat === 'study' || item.cat === 'homework') {
        app.ui.teSubjectPick = {
          cat: item.cat, day, start: hhmmFromMinutes(startMin), end: hhmmFromMinutes(Math.min(23 * 60, startMin + TE_STUDY_MINUTES)), id: null, title: '',
        };
        app.ui.teSelection = null;
        app.ui.weeklyEdit = null;
        app.render();
        return true;
      }
      const block = teMakeBlock(item.cat, day, startMin, null, '', null, startMin + item.minutes);
      teSaveBlocks(plan, teUpsert(plan, block));
      app.render();
      app.toast(`${item.label} added: ${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][day]} ${block.start}–${block.end}.`, 'success');
      return true;
    }
    case 'wp-add': {
      const kind = ds.kind === 'busy' ? 'busy' : 'study';
      app.ui.weeklyEdit = { id: null, day: 0, start: '16:00', end: '17:00', kind, title: '', subjectId: '', cat: kind === 'study' ? 'study' : 'other' };
      app.render();
      return true;
    }
    case 'wp-slot': {
      const day = Math.max(0, Math.min(6, Number(ds.day) || 0));
      const grid = document.querySelector('.wp-grid') as HTMLElement | null;
      const scale = Number(grid?.dataset.scale) || WP_SCALE;
      const rect = target.getBoundingClientRect();
      const y = event ? event.clientY - rect.top : 0;
      let startMin = WP_GRID_START + Math.round((y / scale) / 15) * 15;
      startMin = Math.max(WP_GRID_START, Math.min(WP_GRID_END - 60, startMin));
      const endMin = Math.min(WP_GRID_END, startMin + 60);
      app.ui.weeklyEdit = { id: null, day, start: hhmmFromMinutes(startMin), end: hhmmFromMinutes(endMin), kind: 'study', title: '', subjectId: '', cat: 'study' };
      app.render();
      return true;
    }
    case 'wp-edit': {
      const blockId = ds.wpId || id;
      const block = loadWeeklyPlan().blocks.find((b) => b.id === blockId);
      if (!block) return true;
      app.ui.weeklyEdit = {
        id: block.id,
        day: block.day,
        start: block.start,
        end: block.end,
        kind: block.kind,
        title: block.kind === 'study' && block.title === 'Study' ? '' : block.title,
        subjectId: block.subjectId || '',
        cat: teCatOf(block),
      };
      app.render();
      return true;
    }
    case 'wp-cancel':
      app.ui.weeklyEdit = null;
      app.render();
      return true;
    case 'wp-delete': {
      const plan = loadWeeklyPlan();
      const next = plan.blocks.filter((b) => b.id !== id);
      if (next.length === plan.blocks.length) return true;
      saveWeeklyPlan({ ...plan, blocks: next });
      app.ui.weeklyEdit = null;
      app.render();
      app.toast('Block removed from your weekly plan.', 'info');
      return true;
    }
    case 'wp-reset':
      saveWeeklyPlan(defaultWeeklyPlan());
      app.ui.weeklyEdit = null;
      app.render();
      app.toast('Weekly plan reset to school 08:00–17:00, Monday to Friday.', 'success');
      return true;
    case 'rev-preset': {
      // Quick presets in the Edit revision timetable popup: change the radio buttons only,
      // so the student can check the result and press Save.
      const form = document.querySelector('form[data-form="revision-plan"]') as HTMLFormElement | null;
      if (!form) return true;
      const names = Array.from(new Set(Array.from(form.querySelectorAll<HTMLInputElement>('input[data-change="revision-priority"]')).map((el) => el.name)));
      const ids = names.map((n) => n.replace(/^load-/, '')).filter(Boolean);
      const current = readRevisionFormLoads(form);
      // Subjects the student has paused stay paused; presets only change active subjects.
      const activeIds = ids.filter((sid) => (current[sid] ?? defaultLoadFor(sid)) > 0);
      const next: Record<string, number> = {};
      if (ds.preset === 'weakest' && activeIds.length > 0) {
        // More red and amber RAG ratings means the subject needs more time.
        const scored = activeIds
          .map((sid) => {
            const counts = subjectRagCounts(app, sid);
            return { id: sid, weak: counts.red * 3 + counts.amber };
          })
          .sort((a, b) => b.weak - a.weak);
        const boosted = Math.max(1, Math.ceil(scored.length / 3));
        scored.forEach((entry, i) => {
          next[entry.id] = entry.weak === 0 ? 1 : i < boosted ? 3 : 2;
        });
      } else {
        for (const sid of activeIds) next[sid] = 2;
      }
      for (const sid of activeIds) {
        const value = String(next[sid] ?? 2);
        const input = form.querySelector<HTMLInputElement>(`input[name="load-${sid}"][value="${value}"]`);
        if (input) input.checked = true;
      }
      refreshRevisionPreview(form);
      app.toast(
        ds.preset === 'weakest'
          ? 'Subjects with the most red and amber topics are set to High. Check the list, then save.'
          : 'Active subjects are set to Normal. Check the list, then save.',
        'info',
      );
      return true;
    }
    case 'cal-tips-dismiss':
      if (app.ui.modal === 'cal-tips') app.ui.modal = null;
      app.render();
      return true;
    case 'cal-tips-show':
      app.ui.modal = 'cal-tips';
      app.ui.calTray = null;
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
      app.ui.calTray = null;
      app.render();
      return true;
    case 'open-timetable-import':
      app.ui.modal = 'timetable-import';
      app.ui.timetableNotice = null;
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
      const form = document.querySelector('form[data-form="revision-plan"]') as HTMLFormElement | null;
      const seedInput = form?.querySelector<HTMLInputElement>('input[name="seed"]');
      if (seedInput) {
        // Inside the popup: shuffle the order when the student saves.
        seedInput.value = String(seed);
        app.toast('Subject order shuffled. Save the timetable to see the new order.', 'info');
        return true;
      }
      saveRevisionConfig(app, (c) => ({ ...c, seed }));
      app.toast('Revision plan shuffled. Each subject gets a new order.', 'success');
      app.render();
      return true;
    }
    case 'rev-edit-block': {
      const blockId = ds.id || '';
      if (!blockId) return true;
      if (app.ui.calTray?.taskId) {
        assignTaskToBlock(app, app.ui.calTray.taskId, blockId);
        return true;
      }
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

    // ---------------- Study soundtrack ----------------
    case 'music-toggle': {
      toggleMusic();
      setSpotifyError('');
      app.render();
      return true;
    }
    case 'music-off': {
      stopAllMusic();
      app.render();
      return true;
    }
    case 'music-spotify-play': {
      const input = document.getElementById('music-spotify-url') as HTMLInputElement | null;
      const raw = (input ? input.value : getMusic().spotifyUrl).trim();
      if (!spotifyEmbedUrl(raw)) {
        // Keep what the user typed in the box so they can fix it.
        setSpotifyDraft(raw);
        setSpotifyError('That is not a Spotify playlist, album or track link. In Spotify use Share → Copy link, then paste it here.');
        app.render();
        return true;
      }
      setSpotifyDraft(null);
      setSpotifyError('');
      setSpotifyUrl(raw);
      playSpotify();
      app.toast('Spotify player ready.', 'success');
      app.render();
      return true;
    }
    case 'music-spotify-stop': {
      stopSpotify();
      app.render();
      return true;
    }
    case 'music-spotify-clear': {
      setSpotifyDraft(null);
      setSpotifyError('');
      stopSpotify();
      setSpotifyUrl('');
      app.render();
      return true;
    }
    case 'music-spotify-show': {
      showSpotify();
      setSpotifyError('');
      app.render();
      return true;
    }
    case 'music-spotify-hide': {
      hideSpotify();
      app.render();
      return true;
    }
    case 'music-spotify-collapse': {
      toggleSpotifyCollapsed();
      app.render();
      return true;
    }
    case 'music-spotify-move': {
      cycleSpotifyPosition();
      app.render();
      return true;
    }

    // ---------------- Coursework tracker ----------------
    case 'coursework-toggle': {
      const subjectId = ds.subject || app.ui.subjectPage.id || '';
      if (!subjectId || !isCourseworkSubject(subjectId) || !id) return true;
      const state = loadCoursework(subjectId);
      const item = state.items.find((x) => x.id === id);
      if (!item) return true;
      item.done = !item.done;
      saveCoursework(subjectId, state);
      app.render();
      return true;
    }
    case 'coursework-delete': {
      const subjectId = ds.subject || app.ui.subjectPage.id || '';
      if (!subjectId || !isCourseworkSubject(subjectId) || !id) return true;
      const state = loadCoursework(subjectId);
      const next = state.items.filter((x) => x.id !== id);
      if (next.length === state.items.length) return true;
      state.items = next;
      saveCoursework(subjectId, state);
      app.toast('Task removed from your coursework tracker.', 'info');
      app.render();
      return true;
    }
    case 'start-card-group':
      startCardGroup(app, ds);
      return true;

    // ---------------- Export the school timetable for Google Calendar ----------------
    case 'tt-export-ics': {
      const cal = loadCalendar();
      if (!cal || cal.events.length === 0) {
        app.toast('Import a school timetable first.', 'info');
        return true;
      }
      const out = exportTimetableIcs(cal);
      if (out.count === 0) {
        app.toast('That timetable has no timed lessons to export.', 'info');
        return true;
      }
      downloadFile(out.fileName, out.text, 'text/calendar;charset=utf-8');
      const message = `Exported ${out.count} lessons to ${out.fileName}. In Google Calendar open Settings → Import & export → Import, choose the file and pick your home calendar.`;
      app.ui.timetableNotice = { message, ok: true };
      app.toast('Timetable file downloaded. Import it in Google Calendar.', 'success');
      app.render();
      return true;
    }
    case 'tt-open-google-import': {
      window.open('https://calendar.google.com/calendar/u/0/r/settings/export', '_blank', 'noopener,noreferrer');
      return true;
    }

    // ---------------- Menu, account, tutor ----------------
    case 'open-menu':
      // The old menu sheet now lives at the More page. Refresh social counts on the way in.
      if (app.ui.account) void import('./profileStore').then((m) => m.refreshSocial(app));
      app.go('more');
      return true;
    case 'tutor-knowledge':
      app.ui.tutor.useKnowledge = !app.ui.tutor.useKnowledge;
      app.render();
      return true;
    case 'account-signout':
      void signOut(app);
      return true;
    case 'cloud-sync-now':
      void app.syncNow();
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
    // apiFetch sends the app shell's bearer token (or the website cookie) so the server ends the session.
    await apiFetch('/api/auth/logout', { method: 'POST' });
  } catch {
    // Offline or server unreachable: sign out locally anyway.
  }
  clearAuthToken();
  clearAccountCache();
  setGuestMode(false);
  // Drop the signed-in server details (AI status is only sent to a signed-in account).
  app.serverInfo = await fetchServerInfo().catch(() => null);
  // Stop the Android background inbox check: there is no signed-in account any more.
  try {
    const { syncNativeBackground } = await import('./notifications');
    await syncNativeBackground();
  } catch { /* ignore */ }
  const optedOut = app.ui.account?.settings.cloud_sync === false;
  app.ui.account = null;
  resetAccountPanels(app);
  app.ui.modal = null;
  lastRagRow = null;
  if (synced) {
    // Everything is safe in the account. Shared school computers keep no copy of the work.
    await clearNativeStorage();
    clearDeviceWorkspace();
    if (location.pathname.startsWith('/app')) window.location.assign('/');
    else window.location.reload();
    return;
  }
  // Offline or the last sync failed: keep this device's copy, but mark it as belonging to a
  // signed-out account so the next account that signs in here starts clean instead of inheriting it.
  saveCloudMeta({ ...before, connected: false, code: accountCode, cursor: 0, sessionToken: '' });
  app.ui.cloudStatus = 'offline';
  app.ui.cloudMessage = '';
  app.ui.authGate = true;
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
  if (handleKoInput(app, el)) return true;
  const kind = el.dataset.input || '';
  if (kind === 'music-volume') {
    setMusicVolume(Number(el.value));
    const label = document.querySelector('[data-music-volume-label]');
    if (label) label.textContent = `${getMusic().volume}%`;
    return true;
  }
  if (kind === 'music-spotify-url') {
    setSpotifyDraft(el.value);
    setSpotifyError('');
    return true;
  }
  if (kind === 'ko-query') {
    app.ui.knowledge.query = el.value;
    app.ui.knowledge.openId = null;
    app.render();
    return true;
  }
  if (kind === 'paper-answer') {
    const attempt = app.ui.papers.attempt;
    if (!attempt) return true;
    const qid = el.dataset.id || attempt.ids[attempt.index];
    if (qid) {
      attempt.answers[qid] = el.value;
      app.ui.papers.answer = el.value;
      saveActiveAttempt(attempt);
      const wc = document.querySelector('[data-paper-wordcount]');
      if (wc) {
        const words = el.value.trim() ? el.value.trim().split(/\s+/).length : 0;
        wc.textContent = `${words} word${words === 1 ? '' : 's'}`;
      }
    }
    return true;
  }
  if (kind === 'paper-coach-input') {
    app.ui.papers.coachInput = el.value;
    return true;
  }
  if (kind === 'paper-import-meta') {
    const draft = app.ui.papers.importDraft;
    const field = el.dataset.field as 'title' | 'board' | 'year' | 'sourceUrl' | undefined;
    if (draft && field) draft[field] = el.value;
    return true;
  }
  if (kind === 'paper-import-raw') {
    if (app.ui.papers.importDraft) app.ui.papers.importDraft.rawText = el.value;
    return true;
  }
  if (kind === 'paper-import-q') {
    const draft = app.ui.papers.importDraft;
    const index = Number(el.dataset.index);
    const field = el.dataset.field as 'question' | 'scheme' | 'pairs' | 'guidance' | 'marks' | 'type' | undefined;
    const item = draft && Number.isFinite(index) ? draft.questions[index] : undefined;
    if (item && field) {
      if (field === 'marks') item.marks = Math.max(1, Number(el.value) || 1);
      else if (field === 'type') item.type = el.value as PaperQuestion['type'];
      else item[field] = el.value;
    }
    return true;
  }
  if (kind === 'cover-written') {
    if (app.ui.cover) app.ui.cover.written = el.value;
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
/** Read the priority radios in the Edit revision timetable popup as a loads map. */
function readRevisionFormLoads(form: HTMLFormElement): Record<string, number> {
  const loads: Record<string, number> = {};
  const data = new FormData(form);
  for (const [key, value] of data.entries()) {
    if (!key.startsWith('load-')) continue;
    const id = key.slice(5);
    const n = Number(value);
    if (id && (n === 0 || n === 1 || n === 2 || n === 3)) loads[id] = n;
  }
  return loads;
}

/** Live preview in the popup: how many blocks the chosen priorities will plan each day. */
function refreshRevisionPreview(form: HTMLFormElement): void {
  const loads = readRevisionFormLoads(form);
  const auto = autoBlocksForLoads(loads, Object.keys(loads));
  const school = document.getElementById('rev-auto-school');
  const holiday = document.getElementById('rev-auto-holiday');
  if (school) school.textContent = String(auto.school);
  if (holiday) holiday.textContent = String(auto.holiday);
  form.querySelectorAll<HTMLInputElement>('input[data-change="revision-priority"]').forEach((input) => {
    const label = input.closest('.rev-priority-opt');
    label?.classList.toggle('is-on', input.checked);
  });
}

export function handleStudyChange(app: App, el: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement): boolean {
  if (el.id === 'timetable-input' || el.id === 'settings-timetable-input') {
    void handleCalendarFile(app, el as HTMLInputElement);
    return true;
  }
  const kind = el.dataset.change || '';
  if (kind === 'pastpaper-subject') {
    setTrackerSubject(app, el.value || '');
    app.render();
    return true;
  }
  if (kind === 'pastpaper-board') {
    setTrackerBoard(app, el.value || '');
    app.render();
    return true;
  }
  if (kind === 'music-track') {
    setMusicTrack(el.value as Parameters<typeof setMusicTrack>[0]);
    app.render();
    return true;
  }
  if (kind === 'ai-cards-subject') {
    const d = app.ui.aiCards;
    if (!d) return false;
    const form = el.closest('form');
    if (form) {
      const value = (name: string) => (form.querySelector(`[name="${name}"]`) as HTMLInputElement | HTMLSelectElement | null)?.value || '';
      d.subjectId = el.value || d.subjectId;
      d.topic = value('topic').trim();
      d.notes = value('notes').trim();
      d.count = Math.max(1, Math.min(12, Number(value('count')) || d.count));
      const style = value('style');
      d.style = style === 'basic' || style === 'cloze' ? style : 'mixed';
      d.paperId = '';
      d.topicId = '';
      d.subtopicId = '';
      d.cards = [];
      d.error = '';
      const isScience = ['biology', 'chemistry', 'physics'].includes(d.subjectId);
      const deck = activeDecks(app.ws).find((x) => x.subject_id === d.subjectId)
        || (isScience && app.ws.profile?.science_route === 'combined' ? activeDecks(app.ws).find((x) => x.subject_id === 'combined-science') : undefined);
      // No matching deck yet: leave it empty so the modal says a new deck will be created.
      d.deckId = deck ? deck.id : '';
    } else {
      d.subjectId = el.value || d.subjectId;
    }
    app.render();
    return true;
  }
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
  if (kind === 'revision-priority') {
    const form = el.closest('form') as HTMLFormElement | null;
    if (form) refreshRevisionPreview(form);
    return true;
  }
  if (kind === 'papers-topic') {
    app.ui.papers.topic = el.value || 'all';
    app.ui.papers.openId = null;
    app.ui.papers.view = 'library';
    app.ui.papers.attempt = null;
    app.render();
    return true;
  }
  if (el.id === 'paper-import-file') {
    void handlePaperImportFile(app, el as HTMLInputElement);
    return true;
  }
  if (kind === 'paper-import-subject') {
    if (app.ui.papers.importDraft) app.ui.papers.importDraft.subjectId = el.value || 'chemistry';
    return true;
  }
  if (kind === 'paper-import-q') {
    const draft = app.ui.papers.importDraft;
    const index = Number(el.dataset.index);
    const field = el.dataset.field as 'type' | 'marks' | undefined;
    const item = draft && Number.isFinite(index) ? draft.questions[index] : undefined;
    if (item && field) {
      if (field === 'marks') item.marks = Math.max(1, Number(el.value) || 1);
      else item.type = el.value as typeof item.type;
    }
    return true;
  }
  if (kind === 'paper-point') {
    const attempt = app.ui.papers.attempt;
    const q = attempt ? currentQuestion(attempt) : undefined;
    const index = Number(el.dataset.index);
    if (!attempt || !q || !Number.isFinite(index)) return true;
    const input = el as HTMLInputElement;
    attempt.points[q.id] = attempt.points[q.id] || {};
    attempt.points[q.id][index] = input.checked;
    const marksBefore = checkedPoints(attempt, q);
    const awards = { ...(attempt.awards?.[q.id] || {}) };
    q.markScheme.forEach((p, i) => {
      if (typeof awards[i] !== 'number') awards[i] = marksBefore[i] ? p.mark : 0;
    });
    awards[index] = input.checked ? (q.markScheme[index]?.mark || 0) : 0;
    attempt.awards = { ...(attempt.awards || {}), [q.id]: awards };
    syncLegacyMarks(attempt, q);
    saveActiveAttempt(attempt);
    app.render();
    return true;
  }
  if (kind === 'paper-match') {
    const attempt = app.ui.papers.attempt;
    const q = attempt ? currentQuestion(attempt) : undefined;
    const left = Number(el.dataset.left);
    if (!attempt || !q || !Number.isFinite(left)) return true;
    attempt.matches[q.id] = attempt.matches[q.id] || {};
    const right = Number(el.value);
    if (Number.isFinite(right)) attempt.matches[q.id][left] = right;
    else delete attempt.matches[q.id][left];
    saveActiveAttempt(attempt);
    return true;
  }
  if (kind === 'cover-check') {
    const c = app.ui.cover;
    const index = Number(el.dataset.index);
    if (!c || !Number.isFinite(index)) return true;
    const input = el as HTMLInputElement;
    if (input.checked) c.checked[index] = 'got';
    else delete c.checked[index];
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
  if (await handleKoForm(app, form)) return true;
  if (form.dataset.form === 'target-set') {
    const fd = new FormData(form);
    const subjectId = String(fd.get('subjectId') || '');
    const rawGrade = String(fd.get('grade') || '').trim();
    const grade = rawGrade === '' ? null : Number(rawGrade);
    if (!subjectId) return true;
    const map = setSubjectTarget(subjectId, grade);
    const info = app.catalog.find((s) => s.id === subjectId);
    const name = info?.short_name || info?.name || subjectId;
    const saved = map[subjectId]?.grade ?? null;
    app.toast(saved !== null ? `Target set: Grade ${saved} in ${name}.` : `Target removed for ${name}.`, saved !== null ? 'success' : 'info');
    app.render();
    return true;
  }
  if (form.dataset.form === 'pastpaper-add') {
    const fd = new FormData(form);
    const subjectId = String(fd.get('subjectId') || '');
    const board = String(fd.get('board') || '');
    const year = Number(fd.get('year'));
    const series = String(fd.get('series') || 'May/June');
    const paperId = String(fd.get('paperId') || '');
    if (!subjectId || !board || !paperId || !Number.isFinite(year)) {
      app.toast('Choose a year and paper first.', 'error');
      return true;
    }
    const meta = paperOptionsFor(subjectId, board).find((p) => p.id === paperId);
    const res = addDonePaper({
      subjectId, board, year, series, paperId, paperTitle: meta?.title || paperId,
      score: fd.get('score'), total: fd.get('total'),
    });
    if (!res) {
      app.toast('Could not add that paper. Check the year and paper.', 'error');
      return true;
    }
    app.toast(res.added ? 'Paper added to your tracker.' : 'Paper updated in your tracker.', 'success');
    app.render();
    return true;
  }
  if (form.dataset.form === 'pastpaper-score') {
    const fd = new FormData(form);
    const paperId = String(fd.get('id') || '');
    const updated = updateDoneScore(paperId, String(fd.get('score') || ''), String(fd.get('total') || ''));
    if (!updated) {
      app.toast('That paper is no longer in the tracker.', 'error');
      app.render();
      return true;
    }
    app.toast(updated.score !== null && updated.total !== null ? `Score saved: ${updated.score}/${updated.total}.` : 'Score saved.', 'success');
    app.render();
    return true;
  }
  if (form.dataset.form === 'coursework-add') {
    const fd = new FormData(form);
    const subjectId = String(fd.get('subject_id') || app.ui.subjectPage.id || '');
    const title = String(fd.get('title') || '').trim().slice(0, 180);
    if (!subjectId || !isCourseworkSubject(subjectId) || !title) {
      app.toast('Write a task first.', 'error');
      return true;
    }
    const rawComponent = String(fd.get('component') || 'c1');
    const component: CourseworkComponent = rawComponent === 'c2' || rawComponent === 'general' ? rawComponent : 'c1';
    const rawAo = String(fd.get('ao') || 'All');
    const ao: CourseworkAo = rawAo === 'AO1' || rawAo === 'AO2' || rawAo === 'AO3' || rawAo === 'AO4' ? rawAo : 'All';
    const state = loadCoursework(subjectId);
    state.items.push({
      id: newCourseworkItemId(),
      title,
      component,
      ao,
      due: String(fd.get('due') || '').slice(0, 10),
      done: false,
    });
    saveCoursework(subjectId, state);
    app.toast('Task added to your coursework tracker.', 'success');
    app.render();
    return true;
  }
  if (form.dataset.form === 'profile-prefs') {
    return saveProfilePrefsFromForm(app, form);
  }
  if (form.dataset.form === 'paper-import') {
    const draft = parseDraftForm(form, app.ui.papers.importDraft);
    saveCustomDraft(app, draft);
    return true;
  }
  if (form.dataset.form === 'mistake-add') {
    const data = new FormData(form);
    const question = String(data.get('question') || '').trim();
    if (!question) {
      app.toast('Write the question or topic you got wrong.', 'error');
      return true;
    }
    const subjectId = String(data.get('subjectId') || app.ui.progress.subjectId || subjectIds(app.ws.profile)[0] || 'mathematics');
    const item: MistakeItem = {
      id: newId('mistake'),
      subjectId: subjectId === 'all' ? subjectIds(app.ws.profile)[0] || 'mathematics' : subjectId,
      question,
      topic: String(data.get('topic') || 'General').trim() || 'General',
      marks: Math.max(1, Number(data.get('marks') || 1) || 1),
      missedPoints: String(data.get('scheme') || '').split('\n').map((s) => s.trim()).filter(Boolean),
      answer: '',
      reason: (String(data.get('reason') || 'knowledge') as MistakeReason),
      createdAt: Date.now(),
      dueAt: Date.now(),
      stage: 0,
      attempts: 0,
      resolved: false,
      source: 'manual',
    };
    const list = loadMistakes();
    list.unshift(item);
    saveMistakes(list);
    app.ui.progress.mistakeDraft = { question: '', subjectId: '', topic: '', marks: '2', reason: 'knowledge', scheme: '' };
    app.ui.progress.showMistakeForm = false;
    app.ui.progress.mistakeFilter = 'open';
    app.render();
    app.toast('Added to your mistake bank.', 'success');
    return true;
  }
  if (form.dataset.form === 'mock-add') {
    const data = new FormData(form);
    const subjectId = String(data.get('subjectId') || '');
    const title = String(data.get('title') || '').trim();
    const date = String(data.get('date') || '');
    const score = Number(data.get('score'));
    const total = Number(data.get('total'));
    if (!subjectId || !title || !Number.isFinite(score) || !Number.isFinite(total) || total <= 0 || score < 0 || score > total) {
      app.toast('Add a subject, title and a score out of a positive total.', 'error');
      return true;
    }
    const rows = normalizeMockRows(String(data.get('rowsText') || ''));
    const record: MockRecord = { id: newId('mock'), subjectId, title, date: date || new Date().toISOString().slice(0, 10), score, total, rows, createdAt: Date.now() };
    const list = loadMocks();
    list.unshift(record);
    saveMocks(list);
    app.ui.progress.mockDraft = { subjectId: '', title: '', date: new Date().toISOString().slice(0, 10), score: '', total: '', rowsText: '' };
    app.ui.progress.showMockForm = false;
    app.render();
    app.toast('Mock analysis saved.', 'success');
    return true;
  }
  if (form.dataset.form === 'plan-add') {
    const data = new FormData(form);
    const subjectId = String(data.get('subjectId') || '');
    const date = String(data.get('date') || '');
    if (!subjectId || !date) {
      app.toast('Choose a subject and an exam date.', 'error');
      return true;
    }
    const catalogSubject = app.catalog.find((s) => s.id === subjectId);
    const entry: ExamEntry = {
      id: newId('exam'),
      subjectId,
      title: String(data.get('title') || '').trim() || catalogSubject?.name || 'Exam',
      paper: String(data.get('paper') || '').trim(),
      date,
    };
    const list = loadExamPlan();
    list.push(entry);
    list.sort((a, b) => a.date.localeCompare(b.date));
    saveExamPlan(list);
    app.ui.progress.planDraft = { subjectId: '', title: '', paper: '', date: '' };
    app.ui.progress.showPlanForm = false;
    app.render();
    app.toast('Exam added to your plan.', 'success');
    return true;
  }
  if (form.dataset.form === 'calendar-event') {
    const draft = app.ui.calEventDraft;
    if (!draft) return true;
    const data = new FormData(form);
    const date = String(data.get('date') || '').trim();
    const start = String(data.get('start') || '').trim().slice(0, 5);
    const end = String(data.get('end') || '').trim().slice(0, 5);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(start) || !/^\d{2}:\d{2}$/.test(end)) {
      app.toast('Add a valid date and start and end time.', 'error');
      return true;
    }
    const startMin = minutesOf(start);
    const endMin = minutesOf(end);
    if (startMin < 6 * 60 || endMin > 23 * 60 + 55) {
      app.toast('Choose a time between 06:00 and 23:55.', 'error');
      return true;
    }
    if (endMin <= startMin) {
      app.toast('The end time must be after the start time.', 'error');
      return true;
    }
    const events = loadUserEvents();
    const existing = draft.id ? events.find((e) => e.id === draft.id) : undefined;
    const taskId = draft.taskId || String(data.get('task_id') || '') || '';
    const task = taskId ? taskViewsFor(app.ws).find((t) => t.id === taskId) : null;
    if (task) {
      const { plan } = currentPlan(app);
      const day = plan.days.find((d) => d.date === date);
      const clashesLesson = Boolean(day && day.events.some((e) => startMin < minutesOf(e.e) && endMin > minutesOf(e.s)));
      const clashesItem = events.some((e) => e.id !== existing?.id && e.date === date && startMin < minutesOf(e.end) && endMin > minutesOf(e.start));
      if (clashesLesson || clashesItem) {
        app.toast('That time overlaps a lesson or another item. Pick a free time.', 'error');
        return true;
      }
    }
    const title = task ? task.title.slice(0, 100) : String(data.get('title') || '').trim().slice(0, 120);
    if (!title) {
      app.toast('Give the event a title first.', 'error');
      return true;
    }
    const subjectId = task
      ? task.subject_id || existing?.subjectId || null
      : String(data.get('subject_id') || '') || null;
    const event: UserEvent = {
      id: existing?.id || `ev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      date,
      start,
      end,
      title,
      note: task ? existing?.note || '' : String(data.get('note') || '').trim().slice(0, 240),
      subjectId,
      taskId: task ? task.id : null,
    };
    saveUserEvents(existing ? events.map((e) => (e.id === existing.id ? event : e)) : [...events, event]);
    app.ui.modal = null;
    app.ui.calEventDraft = null;
    app.render();
    app.toast(existing ? (task ? 'Booked time saved.' : 'Event saved.') : task ? 'Time booked on your timetable.' : 'Event added to your timetable.', 'success');
    return true;
  }
  if (form.dataset.form === 'cal-quick-task') {
    const tray = app.ui.calTray;
    if (!tray) return true;
    const data = new FormData(form);
    const title = String(data.get('title') || '').trim();
    if (!title) {
      app.toast('Give the new task a title first.', 'error');
      return true;
    }
    const subjectId = String(data.get('subject_id') || '') || null;
    const res = command<{ task: Task }>('upsert_task', {
      input: {
        title: title.slice(0, 180),
        subject_id: subjectId,
        due_date: tray.date,
        priority: 'medium',
        estimate_minutes: 25,
        list_id: STUDY_LIST,
        kind: 'task',
      },
    });
    app.applyState(res.state);
    const newId = res.data?.task?.id || '';
    if (newId && app.ui.calTray) app.ui.calTray.taskId = newId;
    app.refreshAnalytics();
    app.scheduleCloudSync();
    app.toast('Task added. Drag it onto the timetable, or tap a block or time.', 'success');
    app.render();
    revealTrayTask(newId);
    return true;
  }
  if (form.dataset.form === 'weekly-block') {
    const data = new FormData(form);
    const id = String(data.get('id') || '');
    const rawCat = String(data.get('cat') || '');
    const validCats: WeeklyCategory[] = ['school', 'club', 'study', 'homework', 'out', 'eating', 'other'];
    const kind = String(data.get('kind')) === 'busy' ? 'busy' : 'study';
    const cat: WeeklyCategory = validCats.includes(rawCat as WeeklyCategory) ? (rawCat as WeeklyCategory) : kind === 'study' ? 'study' : 'other';
    const fixed = teIsTwentyMinute(cat);
    const day = Math.max(0, Math.min(6, Math.round(Number(data.get('day')) || 0)));
    const start = String(data.get('start') || '').slice(0, 5);
    const rawEnd = String(data.get('end') || '').slice(0, 5);
    const title = String(data.get('title') || '').trim().slice(0, 40);
    const subjectRaw = String(data.get('subject_id') || '');
    if (!/^\d{2}:\d{2}$/.test(start) || minutesOf(start) > 23 * 60 + 40) {
      app.toast('Choose a start time for the block.', 'error');
      return true;
    }
    const startMin = minutesOf(start);
    const endMin = fixed ? Math.min(23 * 60 + 55, startMin + TE_STUDY_MINUTES) : minutesOf(rawEnd);
    if (!fixed && (!/^\d{2}:\d{2}$/.test(rawEnd) || endMin <= startMin)) {
      app.toast('Choose a start and end time. The end time must be after the start.', 'error');
      return true;
    }
    const end = hhmmFromMinutes(endMin);
    const fallbackTitle = cat === 'school' ? 'School' : cat === 'club' ? 'Club' : cat === 'study' ? 'Study' : cat === 'homework' ? 'Homework' : cat === 'eating' ? 'Eating' : cat === 'out' ? 'Out' : 'Other';
    const plan = loadWeeklyPlan();
    const block: WeeklyBlock = {
      id: id || `wb-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      day,
      start,
      end,
      kind: cat === 'study' ? 'study' : 'busy',
      title: title || fallbackTitle,
      subjectId: (cat === 'study' || cat === 'homework') && subjectRaw ? subjectRaw.slice(0, 60) : null,
      cat,
    };
    const blocks = id ? plan.blocks.map((b) => (b.id === id ? block : b)) : [...plan.blocks, block];
    teSaveBlocks(plan, blocks);
    app.ui.weeklyEdit = null;
    app.ui.teSubjectPick = null;
    app.render();
    app.toast(id ? 'Timetable block saved. It repeats every week.' : `${fallbackTitle} block added to your timetable.`, 'success');
    return true;
  }
  if (form.dataset.form === 'te-hours') {
    const data = new FormData(form);
    const wake = String(data.get('wake') || '').slice(0, 5);
    const home = String(data.get('home') || '').slice(0, 5);
    const ok = (t: string) => /^\d{2}:\d{2}$/.test(t) && minutesOf(t) <= 23 * 60 + 55;
    if (!ok(wake) || !ok(home)) {
      app.toast('Choose a wake-up time and a time you get back from school.', 'error');
      return true;
    }
    if (minutesOf(home) <= minutesOf(wake)) {
      app.toast('The back-from-school time must be after your wake-up time.', 'error');
      return true;
    }
    const plan = loadWeeklyPlan();
    const homeMin = minutesOf(home);
    const blocks = plan.blocks.map((b) => {
      if (teCatOf(b) !== 'school' || b.day > 4) return b;
      const startMin = minutesOf(b.start);
      const endMin = Math.min(23 * 60 + 55, Math.max(startMin + 15, homeMin));
      return { ...b, end: hhmmFromMinutes(endMin), cat: 'school' as const };
    });
    saveWeeklyPlan({ ...plan, blocks, wake, home });
    app.ui.weeklyEdit = null;
    app.ui.teSelection = null;
    app.render();
    app.toast(`Wake-up set to ${wake} and home time to ${home}. Weekday school blocks now end at ${home}.`, 'success');
    return true;
  }
  if (form.dataset.form === 'revision-plan') {
    const data = new FormData(form);
    const fallback = defaultRevisionSubjects(subjectIds(app.ws.profile));
    const store = loadRevisionStore();
    const base = normalizeRevisionConfig(store.config, fallback);
    // The popup lists every subject in the profile (plus any saved earlier).
    const pool = Array.from(new Set([...fallback, ...base.subjects]));
    const loads: Record<string, number> = { ...base.loads };
    for (const sid of pool) {
      const raw = Number(data.get(`load-${sid}`));
      if (raw === 0 || raw === 1 || raw === 2 || raw === 3) loads[sid] = raw;
    }
    const activeIds = pool.filter((sid) => (loads[sid] ?? defaultLoadFor(sid)) > 0);
    if (activeIds.length === 0) {
      app.toast('Keep at least one subject at Light, Normal or High so Keystone has something to plan.', 'error');
      return true;
    }
    const minutesRaw = Number(data.get('minutes'));
    const minutes = SESSION_MINUTE_OPTIONS.includes(minutesRaw) ? minutesRaw : DEFAULT_SESSION_MINUTES;
    const nextMinutes: Record<string, number> = { ...base.minutes };
    for (const sid of pool) nextMinutes[sid] = minutes;
    const cfg = normalizeRevisionConfig(
      { ...base, subjects: pool.length ? pool : fallback, seed: Number(data.get('seed')), loads, minutes: nextMinutes },
      fallback,
    );
    store.config = cfg;
    saveRevisionStore(store);
    app.ui.modal = null;
    app.render();
    const auto = autoBlocksForLoads(cfg.loads, cfg.subjects);
    app.toast(
      `Revision timetable saved. About ${auto.school} block${auto.school === 1 ? '' : 's'} on a school day and ${auto.holiday} on free days.`,
      'success',
    );
    return true;
  }
  if (form.dataset.form === 'revision-block') {
    const data = new FormData(form);
    const blockId = String(data.get('id') || '');
    if (!blockId) return true;
    const subjectId = String(data.get('subject_id') || '');
    const { plan } = currentPlan(app);
    const block = plan.days.flatMap((d) => d.blocks).find((b) => b.id === blockId);
    const blockMinutes = block ? Math.max(5, Math.min(120, block.endMin - block.startMin)) : BLOCK_MINUTES;
    const blockDate = block?.date || blockId.split('T')[0] || null;
    const subSelect = form.querySelector('select[name="subtopic_id"]') as HTMLSelectElement | null;
    let subtopicId = subSelect?.value || '';
    const subOption = subSelect?.selectedOptions?.[0];
    const topicId = subOption?.dataset.topic || '';
    const paperId = subOption?.dataset.paper || '';
    // A new task typed in the block editor is created in Study plan and linked straight to this block.
    const newTaskTitle = String(data.get('new_task_title') || '').trim();
    let createdTaskId = '';
    if (newTaskTitle) {
      try {
        const created = command<{ task: Task }>('upsert_task', {
          input: {
            title: newTaskTitle.slice(0, 180),
            subject_id: subjectId || null,
            due_date: blockDate,
            priority: 'medium',
            estimate_minutes: blockMinutes,
            list_id: STUDY_LIST,
            kind: 'task',
            subtopic_id: subtopicId || null,
            topic_id: topicId || null,
            paper_id: paperId || null,
          },
        });
        app.applyState(created.state);
        createdTaskId = created.data?.task?.id || '';
        app.refreshAnalytics();
        app.scheduleCloudSync();
      } catch (error) {
        app.toast(error instanceof Error ? error.message : 'Could not create that task.', 'error');
        return true;
      }
    }
    const taskIdRaw = createdTaskId || String(data.get('task_id') || '');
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
    app.toast(createdTaskId ? 'New task created and linked to this block.' : 'Revision block saved.', 'success');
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
  if (event.key === 'Escape' && app.ui.calTray && !app.ui.modal) {
    event.preventDefault();
    app.ui.calTray = null;
    app.render();
    return true;
  }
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
  if (!onPapers || app.ui.modal || app.ui.cover) return;
  const attempt = app.ui.papers.attempt;
  if (!attempt || attempt.finished || attempt.paused) return;
  const elapsedEl = document.querySelector('[data-paper-elapsed]');
  if (elapsedEl) {
    const secs = Math.max(0, Math.floor((Date.now() - (attempt.questionStartedAt || Date.now())) / 1000));
    elapsedEl.textContent = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
  }
  if (attempt.countdown && attempt.timerDeadline) {
    const remaining = Math.max(0, Math.ceil((attempt.timerDeadline - Date.now()) / 1000));
    attempt.remainingSec = remaining;
    const countEl = document.querySelector('[data-paper-countdown]');
    if (countEl) countEl.textContent = `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, '0')}`;
    if (remaining <= 0) {
      finalizeAttempt(app, { timeUp: true });
      app.render();
    }
  }
}

/** Tick the optional two-minute Cover & Check timer; reveals the organiser when time is up. */
export function updateCoverTimer(app: App): void {
  const c = app.ui.cover;
  if (!c || !c.timed || c.phase !== 'recall' || !c.endsAt) return;
  const remaining = Math.max(0, Math.ceil((c.endsAt - Date.now()) / 1000));
  const el = document.querySelector('[data-cover-timer]');
  if (el) el.textContent = `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, '0')}`;
  if (remaining <= 0) {
    c.phase = 'check';
    c.revealed = true;
    c.endsAt = null;
    app.render();
  }
}
