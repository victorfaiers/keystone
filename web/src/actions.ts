import type { App } from './app';
import {
  STORAGE, accountAuth, accountForgot, accountReset, accountRestoreCloud, accountSyncSettings, aiChat, apiFetch, buildMessages, clearAccountCache, clearDeviceWorkspace, clearNativeStorage, isTwoFactorChallenge, loginResend, loginVerify,
  command, createLocalBackup, fetchAppUpdate, fetchServerInfo, fetchServerUpdateStatus,
  getCloudMeta, installNativeUpdate, isAiConfigured, isAppShell, isNewerVersion, isOnline, loadOwnAiKey, nativeInvoke,
  setGuestMode, startServerUpdate, testOwnAiKey,
  isWorkspaceUntouched, markWorkspaceFresh, markWorkspaceTouched, parseCards, replaceEngineFromJson, replaceWorkspaceFromRecords,
  restoreLocalBackup, saveAccountCache, saveCloudMeta, stateJson, syncTransport, workspaceIdFor,
} from './core';
import { buildFullBackup, clearPendingRestore, parseBackup, restoreDeviceExtras, savePendingRestore } from './backup';
import { cardsToCsv, csvToTsv, hasUnquotedTab } from './csv';
import { activeCards, activeDecks, activeNotes, subjectIds, subjectInfo } from './derive';
import { cardMatchesSubject, cardsForSubject, decodePlacement, displayedCardSubject, isPlacementTag, placementTags, subjectTag } from './cardTopics';
import { choiceQuestion } from './choiceCards';
import { handleCustomAction, handleCustomChange, handleCustomForm } from './actions-admin';
import { handleAvatarFile, handleProfileAction, handleProfileChange, handleProfileForm, handleProfileInput, profileBoot } from './actions-profile';
import { handleAccountAction, handleAccountChange, handleAccountForm, loadAccountSettingsTab, resetAccountPanels } from './actions-account';
import { handleCoachAction } from './coach';
import { handleResearchAction, handleResearchForm, handleResearchInput } from './deepResearch';
import { maybeStartTour } from './tour';
import { nextAiQuizQuestion, resetAiQuiz, skipAiQuizQuestion, startAiQuiz, submitAiQuizAnswer } from './aiQuiz';
import { handleAccessibilityAction } from './accessibility';
import { examWeekPaused, handleExamWeekAction } from './examWeek';
import { handleTimetableViewAction } from './timetableView';
import { saveLocalProfile } from './profileStore';
import { collapseVaultList } from './sidebar';
import { notifyUpdateAvailable } from './notifications';
import { composeNoteFolder, parseNoteFolder, subjectLabelForId, treeForFolder } from './noteTopics';
import { mountIcons } from './icons';
import type {
  Analytics, Card, ChatMsg, Deck, GeneratedCard, MergeSummary, Note, OnboardingInput, OwnAiKey, Priority, Route,
  SyncRecord, Task, TaskList, Workspace,
} from './types';
import { importIcsText, saveCalendar } from './revision';
import { pickCalendarChoice, readCalendarFile } from './calendarFiles';
import { applyTheme } from './examStore';
import { invalidateDocs } from './syncDocs';
import { setAuthDraft } from './views/sync';
import type { AiCardsDraft, OnboardingDraft, OnboardingStep, SyncDraft } from './uistate';
import { profileToDraft } from './uistate';
import {
  clozePreview, copyText, downloadFile, esc, hasCloze, icon, parseTags, plural, todayKey, uid,
} from './ui';
import {
  connectBrowserVault, connectNativeVault, exportVaultZip, forgetVault, importVaultFiles, isMobileShell, isTauri,
  previewBrowserVault, previewNativeVault, readPickedMarkdown, syncBrowserVault, syncNativeVault, vaultResultMessage,
} from './vault';
import type { VaultSyncResult } from './vault';
import { readTaskLinksFromForm, subtopicSelectHtml } from './taskLinks';
import {
  BRAIN_DUMP_LIST, TASK_LIST_COLORS, deleteTaskListDoc, isBuiltInTaskList, loadTaskLists, mondayKey, saveTaskList,
  taskListInfo, taskToInput, taskViewFor, taskViewsFor,
} from './taskSystem';
import {
  clearLiveCache, noteBelongsToSubject, renderNoteBlockHtml, splitMarkdownBlocks, startLiveBlock, updateLiveBlock,
} from './views/notes';
import { renderPaletteResultsHtml } from './views/palette';

function errMsg(error: unknown): string {
  if (error instanceof Error) return error.message;
  return String(error ?? 'Something went wrong.');
}

function field(form: HTMLFormElement, selector: string): string {
  const el = form.querySelector(selector) as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement | null;
  return el ? el.value : '';
}

/** Value of the checked radio in a group (querySelector alone returns the first radio, checked or not). */
function checkedValue(form: HTMLFormElement, name: string): string {
  const el = form.querySelector(`input[name="${name}"]:checked`) as HTMLInputElement | null;
  return el ? el.value : '';
}

function showFormError(id: string, message: string): void {
  const el = document.getElementById(id);
  if (!el) return;
  el.hidden = false;
  el.innerHTML = `${icon('circle-alert')} ${esc(message)}`;
  mountIcons();
  el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

function setHash(route: string): void {
  try {
    if (window.location.hash !== `#/${route}`) history.replaceState(null, '', `#/${route}`);
  } catch {
    /* ignore */
  }
}

function profileInput(app: App, options: string[], dailyGoal?: number): OnboardingInput {
  const p = app.ws.profile!;
  return {
    name: p.name,
    year_group: p.year_group,
    exam_date: p.exam_date,
    maths_tier: p.maths_tier,
    science_route: p.science_route,
    science_tier: p.science_tier,
    english_lit: p.english_lit,
    options,
    daily_goal: dailyGoal ?? p.daily_goal,
  };
}

// ============================================================================
// Click actions
// ============================================================================

export async function handleAction(app: App, action: string, target: HTMLElement, event?: Event): Promise<void> {
  const ds = target.dataset;
  const id = ds.id || '';
  try {
    // Any choice inside the side menu closes it (except the menu's own controls).
    if (app.ui.sideMenu && !['side-menu-toggle', 'open-more-menu', 'side-menu-close', 'side-menu-backdrop'].includes(action)) {
      app.ui.sideMenu = false;
    }
    if (await handleProfileAction(app, action, target)) return;
    if (await handleAccountAction(app, action, target)) return;
    if (handleCoachAction(app, action)) return;
    if (handleAccessibilityAction(app, action, target)) return;
    if (handleExamWeekAction(app, action, target)) return;
    if (handleTimetableViewAction(app, action, target)) return;
    if (await handleCustomAction(app, action, target)) return;
    if (await handleResearchAction(app, action, target)) return;
    switch (action) {
      // ---------- shell & modals ----------
      case 'go': {
        const route = ds.route as Route;
        if (route) app.go(route);
        break;
      }
      case 'open-more-menu':
        app.openSideMenu();
        break;
      case 'side-menu-close':
      case 'side-menu-backdrop':
        app.ui.sideMenu = false;
        app.render();
        break;
      case 'side-menu-toggle': {
        const group = ds.group || '';
        if (group) {
          app.ui.menuOpen[group] = !app.ui.menuOpen[group];
          app.render();
        }
        break;
      }
      case 'side-social-tab': {
        const tab = ds.tab || 'friends';
        const valid: string[] = ['friends', 'messages', 'status', 'streaks'];
        app.ui.social.tab = (valid.includes(tab) ? tab : 'friends') as typeof app.ui.social.tab;
        app.go('social');
        break;
      }
      case 'quiz-hint':
        app.ui.quiz.hintShown = true;
        app.render();
        break;
      case 'quiz-skip':
        skipAiQuizQuestion(app);
        break;
      case 'quiz-next':
        nextAiQuizQuestion(app);
        break;
      case 'quiz-reset':
        resetAiQuiz(app, true);
        break;
      case 'quiz-reset-keep':
        resetAiQuiz(app, true);
        await startAiQuiz(app);
        break;
      case 'open-palette':
        app.openPalette();
        break;
      case 'palette-backdrop':
        app.closePalette();
        break;
      case 'modal-backdrop':
      case 'close-modal':
        app.closeModal();
        break;
      case 'toast-dismiss':
        if (id) app.dismissToast(id);
        break;
      case 'reload-app':
        window.location.reload();
        break;
      case 'open-sync':
        openSync(app);
        break;
      case 'open-login':
      case 'open-register':
        setAuthDraft(null);
        app.ui.authError = '';
        app.ui.authMode = target.dataset.action === 'open-register' ? 'register' : 'login';
        app.ui.modal = null;
        app.ui.authGate = true;
        app.render();
        break;
      case 'open-streak':
        app.ui.modal = 'streak';
        app.render();
        break;
      case 'open-settings': {
        const tab = ds.tab;
        app.ui.modal = 'settings';
        app.ui.settingsTab = tab === 'ai' || tab === 'data' || tab === 'timetable' || tab === 'about' || tab === 'notifications' || tab === 'emails' || tab === 'security' || tab === 'personalisation' ? tab : 'profile';
        app.render();
        void loadAccountSettingsTab(app);
        break;
      }
      case 'open-ai-settings':
        app.ui.modal = 'settings';
        app.ui.settingsTab = 'ai';
        app.render();
        break;
      case 'open-vault':
        app.ui.modal = 'vault';
        app.render();
        break;
      case 'open-subject-modal':
        if (id) {
          app.ui.subjectModalId = id;
          app.ui.modal = 'subject';
          app.render();
        }
        break;
      case 'sync-tab': {
        app.ui.syncTab = ds.tab === 'offline' ? 'offline' : 'sync';
        app.render();
        break;
      }
      case 'settings-tab':
        app.ui.settingsTab = (ds.tab as 'profile' | 'personalisation' | 'notifications' | 'emails' | 'security' | 'ai' | 'timetable' | 'data' | 'about') || 'profile';
        app.ui.importErrorSettings = '';
        app.render();
        void loadAccountSettingsTab(app);
        break;

      // ---------- onboarding ----------
      case 'ob-year': {
        const d = app.ui.onboarding;
        if (!d) break;
        d.year_group = ds.value || 'Year 11';
        app.render();
        break;
      }
      case 'ob-category': {
        const d = app.ui.onboarding;
        if (!d) break;
        d.category = ds.value || 'all';
        app.render();
        break;
      }
      case 'ob-toggle-option': {
        const d = app.ui.onboarding;
        if (!d || !id) break;
        if (d.options.includes(id)) d.options = d.options.filter((o) => o !== id);
        else if (d.options.length >= 6) {
          d.error = 'You can choose up to 6 options. Remove one first.';
          app.render();
          break;
        } else d.options = [...d.options, id];
        d.error = '';
        app.render();
        break;
      }
      case 'ob-back': {
        const d = app.ui.onboarding;
        if (!d) break;
        d.step = Math.max(1, d.step - 1) as OnboardingStep;
        d.error = '';
        if (d.step === 1) app.focusAfter = null;
        app.render();
        break;
      }
      case 'ob-goto': {
        const d = app.ui.onboarding;
        if (!d) break;
        const step = Math.max(1, Math.min(d.editing ? 3 : 5, Number(ds.step) || 1)) as OnboardingStep;
        d.step = step;
        d.error = '';
        app.focusAfter = null;
        app.render();
        break;
      }
      case 'ob-timetable-later': {
        // From the timetable guide popup: keep going without a timetable. It can be added later in Settings → Timetable.
        const d = app.ui.onboarding;
        if (d && !d.editing) {
          d.error = '';
          d.timetableError = '';
          d.step = 5;
        }
        app.ui.modal = null;
        app.focusAfter = null;
        app.render();
        break;
      }
      case 'open-timetable-guide':
        app.ui.modal = 'timetable-guide';
        app.render();
        break;
      case 'ob-pick-timetable': {
        if (app.ui.modal === 'timetable-guide') {
          app.ui.modal = null;
          app.render();
        }
        const input = document.getElementById('ob-timetable-input') as HTMLInputElement | null;
        input?.click();
        break;
      }
      case 'calendar-pick':
        pickCalendarChoice(app, Number(ds.index) || 0);
        break;
      case 'calendar-pick-cancel': {
        const source = app.ui.calendarPick?.source;
        app.ui.calendarPick = null;
        if (source === 'calendar') {
          app.ui.modal = 'settings';
          app.ui.settingsTab = 'timetable';
        } else {
          app.ui.modal = app.ui.onboarding ? 'timetable-guide' : null;
        }
        app.render();
        break;
      }
      case 'ob-clear-timetable': {
        const d = app.ui.onboarding;
        if (!d) break;
        d.timetableName = '';
        d.timetableText = '';
        d.timetableInfo = '';
        d.timetableError = '';
        app.render();
        break;
      }
      case 'ob-cancel':
        app.ui.onboarding = null;
        app.render();
        break;
      case 'ob-restore-backup': {
        const input = document.getElementById('ob-restore-input') as HTMLInputElement | null;
        input?.click();
        break;
      }

      // ---------- subjects & profile ----------
      case 'android-back':
        app.androidBack();
        break;
      case 'edit-profile': {
        // Edit the account profile itself (name, username, bio, picture) in Settings → Profile.
        app.ui.modal = 'settings';
        app.ui.settingsTab = 'profile';
        app.render();
        const input = document.getElementById('profile-name-input') as HTMLInputElement | null;
        if (input) {
          input.scrollIntoView({ block: 'center', behavior: 'smooth' });
          input.focus({ preventScroll: true });
        }
        break;
      }
      case 'edit-subjects':
        app.ui.onboarding = profileToDraft(app.ws.profile, true);
        app.ui.modal = null;
        app.render();
        break;
      case 'subject-category':
        app.ui.subjectCategory = ds.value || 'all';
        app.render();
        break;
      case 'add-option':
        await addOption(app, id);
        break;
      case 'start-subject': {
        const s = subjectInfo(app.catalog, id);
        app.startStudy({ subjectId: id, limit: 30, modeLabel: s.short_name });
        break;
      }
      case 'start-deck':
        startDeck(app, id);
        break;
      case 'open-subject-recall':
        openSubjectTab(app, id, 'flashcards');
        break;
      case 'open-subject-notes':
        openSubjectNotes(app, id);
        break;

      // ---------- home / focus / tasks ----------
      case 'start-smart-mix':
        app.startSmartMix();
        break;
      case 'go-recall':
        app.go('recall');
        break;
      case 'toggle-task':
        toggleTask(app, id);
        break;
      case 'open-task-modal':
        if (examWeekPaused(app)) break;
        openTaskComposer(app, ds.list || '');
        break;
      case 'examweek-open':
        app.go('examweek');
        break;
      case 'edit-task': {
        const view = taskViewFor(app.ws, id);
        if (!view) break;
        const lists = loadTaskLists();
        app.ui.taskDraft = {
          id: view.id, title: view.title, subject_id: view.subject_id || '', due_date: view.due_date || '',
          priority: view.priority, estimate_minutes: view.estimate_minutes,
          paper_id: view.paper_id || '', topic_id: view.topic_id || '', subtopic_id: view.subtopic_id || '',
          list_id: taskListInfo(lists, view.listId).id, kind: view.homework ? 'homework' : 'task',
          week: view.weekNumber != null ? String(view.weekNumber) : '', repeat_weekly: view.repeats,
        };
        app.ui.modal = 'task';
        app.render();
        break;
      }
      case 'delete-task':
        await deleteTask(app, id);
        break;
      case 'task-filter':
        app.ui.tasks.filter = (ds.filter as 'today' | 'upcoming' | 'open' | 'done') || 'open';
        app.render();
        break;
      case 'task-list-select':
        app.ui.tasks.list = ds.id || 'all';
        app.render();
        break;
      case 'new-task-list':
        app.ui.taskListDraft = { name: '', kind: 'custom', color: TASK_LIST_COLORS[3] };
        app.ui.modal = 'task-list';
        app.render();
        break;
      case 'edit-task-list': {
        const list = loadTaskLists().find((l) => l.id === id);
        if (!list) break;
        app.ui.taskListDraft = { id: list.id, name: list.name, kind: list.kind, color: list.color };
        app.ui.modal = 'task-list';
        app.render();
        break;
      }
      case 'delete-task-list':
        await deleteTaskList(app, id);
        break;
      case 'open-tasks-subject':
        app.ui.tasks.subject = id || 'all';
        app.ui.tasks.list = 'all';
        app.ui.tasks.filter = 'open';
        app.go('tasks');
        break;

      // ---------- recall ----------
      case 'new-deck':
        app.ui.deckDraft = {
          title: '', subject_id: app.ui.recallSubject !== 'all' && app.ui.recallSubject ? app.ui.recallSubject : '',
          description: '',
        };
        app.ui.modal = 'deck';
        app.render();
        break;
      case 'edit-deck': {
        const deck = activeDecks(app.ws).find((d) => d.id === id);
        if (!deck) break;
        app.ui.deckDraft = { id: deck.id, title: deck.title, subject_id: deck.subject_id || '', description: deck.description };
        app.ui.modal = 'deck';
        app.render();
        break;
      }
      case 'delete-deck':
        deleteDeck(app, id);
        break;
      case 'new-card':
        openNewCard(app, null);
        break;
      case 'add-card-to-deck':
        openNewCard(app, id);
        break;
      case 'edit-card': {
        const card = activeCards(app.ws).find((c) => c.id === id);
        if (!card) break;
        app.ui.cardDraft = {
          id: card.id, deck_id: card.deck_id, card_type: card.card_type, front: card.front, back: card.back,
          explanation: card.explanation, tags: card.tags.filter((t) => !isPlacementTag(t) && !t.startsWith('subject-')).join(', '),
        };
        app.ui.modal = 'card';
        app.render();
        break;
      }
      case 'delete-card':
        deleteCard(app, id);
        break;
      case 'recall-load-more':
        app.ui.recallLimit += 30;
        app.render();
        break;
      case 'recall-source': {
        app.ui.recallSource = target.dataset.source === 'mine' ? 'mine' : 'builtin';
        app.ui.recallLimit = 20;
        app.render();
        break;
      }
      case 'export-tsv':
        exportTsv(app);
        break;
      case 'export-csv':
        exportCsv(app);
        break;
      case 'open-import-tsv': {
        const decks = activeDecks(app.ws);
        const match = decks.find((d) => d.subject_id === app.ui.recallSubject) || decks[0];
        app.ui.importDeckId = match?.id || '';
        app.ui.importText = '';
        app.ui.importError = '';
        app.ui.modal = 'import-tsv';
        app.render();
        break;
      }
      case 'import-tsv-pick': {
        const input = document.getElementById('import-tsv-file') as HTMLInputElement | null;
        input?.click();
        break;
      }
      case 'open-ai-cards':
        if (examWeekPaused(app)) break;
        openAiCards(app);
        break;
      case 'ai-card-remove': {
        const d = app.ui.aiCards;
        if (!d) break;
        const idx = Number(ds.index);
        if (Number.isInteger(idx)) d.cards = d.cards.filter((_, i) => i !== idx);
        app.render();
        break;
      }
      case 'ai-cards-add':
        addAiCards(app);
        break;
      case 'ai-cards-from-chat':
        aiCardsFromChat(app);
        break;

      // ---------- study overlay ----------
      case 'study-reveal':
        revealStudy(app);
        break;
      case 'study-choice':
        chooseStudy(app, Number(ds.index));
        break;
      case 'study-rate':
        rateStudy(app, Number(ds.rating));
        break;
      case 'study-undo':
        undoStudy(app);
        break;
      case 'study-close':
        app.ui.study = null;
        app.render();
        break;
      case 'study-again': {
        const s = app.ui.study;
        app.ui.study = null;
        if (s?.deckId) startDeck(app, s.deckId);
        else if (s?.subjectId) app.startStudy({ subjectId: s.subjectId, limit: 30, modeLabel: s.modeLabel });
        else app.startSmartMix();
        break;
      }
      case 'study-explain':
        explainStudy(app);
        break;

      // ---------- tutor ----------
      case 'tutor-suggest':
        if (app.ui.tutor.loading) break;
        await sendTutorMessage(app, ds.prompt || '');
        break;
      case 'tutor-cancel':
        app.cancelTutor();
        break;
      case 'tutor-clear':
        if (app.ui.tutor.loading) app.cancelTutor();
        app.ui.tutor.messages = [];
        app.ui.tutor.loading = false;
        app.ui.tutor.error = '';
        app.render();
        break;
      case 'tutor-retry': {
        const idx = Number(ds.index);
        const tutor = app.ui.tutor;
        if (Number.isInteger(idx) && tutor.messages[idx]?.error) {
          tutor.messages = tutor.messages.filter((_, i) => i !== idx);
          await app.runTutorCompletion();
        }
        break;
      }

      // ---------- notes ----------
      case 'new-note':
        newNote(app);
        break;
      case 'vault-subject': {
        const subjectId = id || 'all';
        app.flushNoteSave();
        app.ui.notes.subjectFilter = subjectId;
        app.ui.notes.tagFilter = '';
        app.ui.notes.search = '';
        app.ui.notes.editingBlock = null;
        clearLiveCache();
        const scoped = activeNotes(app.ws).filter((n) => subjectId === 'all' || noteBelongsToSubject(app, n, subjectId));
        if (scoped.length > 0) {
          app.loadNoteDraft(scoped[0]);
        } else {
          app.ui.notes.draft = null;
          app.ui.notes.selectedId = null;
          app.ui.noteLinks = null;
        }
        app.render();
        break;
      }
      case 'select-note':
        selectNote(app, id);
        break;
      case 'delete-note':
        deleteNote(app, id);
        break;
      case 'note-ai-cards': {
        app.flushNoteSave();
        const draft = app.ui.notes.draft;
        if (!draft) break;
        const note = activeNotes(app.ws).find((n) => n.id === draft.id);
        const tree = treeForFolder(app, draft.folder);
        const ids = subjectIds(app.ws.profile!);
        const subjectId = tree?.id && ids.includes(tree.id)
          ? tree.id
          : (note?.tags.find((t) => ids.includes(t)) || (app.ui.subjectPage.id && app.ui.route === 'subject' ? app.ui.subjectPage.id : '') || ids[0] || '');
        const body = (draft.body || '').trim();
        if (!body) {
          app.toast('Write some notes first, then make flashcards.', 'info');
          break;
        }
        const deck = activeDecks(app.ws).find((x) => x.subject_id === subjectId);
        openAiCards(app, { subjectId, deckId: deck?.id || '', topic: (draft.title || '').trim() || 'Note', notes: body.slice(0, 8000) });
        break;
      }
      case 'note-mode': {
        app.ui.notes.mode = ds.mode === 'source' ? 'source' : ds.mode === 'split' ? 'split' : 'live';
        app.ui.notes.editingBlock = null;
        clearLiveCache();
        app.render();
        break;
      }
      case 'note-format':
        applyNoteFormat(app, ds.tool || '');
        break;
      case 'note-edit-block': {
        const index = Number(ds.index);
        if (!Number.isFinite(index)) break;
        startLiveBlock(app, index);
        app.focusAfter = `#note-block-${index}`;
        app.render();
        break;
      }
      case 'note-add-block': {
        const draft = app.ui.notes.draft;
        if (!draft) break;
        const index = splitMarkdownBlocks(draft.body).length;
        startLiveBlock(app, index);
        app.focusAfter = `#note-block-${index}`;
        app.render();
        break;
      }
      case 'note-tag-click': {
        app.flushNoteSave();
        const tag = (ds.tag || '').toLowerCase();
        app.ui.notes.tagFilter = tag;
        app.ui.notes.search = '';
        const match = activeNotes(app.ws).find((n) => n.tags.some((t) => t.toLowerCase() === tag) || n.body.toLowerCase().includes(`#${tag}`));
        if (match) app.loadNoteDraft(match);
        app.render();
        break;
      }
      case 'note-clear-tag':
        app.ui.notes.tagFilter = '';
        app.refreshNoteListDom();
        app.render();
        break;
      case 'open-wikilink':
        openWikilink(app, ds.title || '');
        break;
      case 'note-insert-wikilink':
        insertWikilink(app, ds.title || '');
        break;

      // ---------- sync center ----------
      case 'auth-mode': {
        const wanted = target.dataset.mode || 'login';
        app.ui.authMode = wanted === 'register' || wanted === 'forgot' || wanted === 'verify' || wanted === 'reset' ? wanted : 'login';
        app.ui.authError = '';
        app.ui.authFlow.error = '';
        app.ui.authFlow.message = '';
        app.ui.authFlow.busy = false;
        if (wanted === 'login' || wanted === 'register') {
          app.ui.authFlow.challenge = '';
          app.ui.authFlow.emailHint = '';
        }
        app.render();
        break;
      }
      case 'auth-resend': {
        const flow = app.ui.authFlow;
        if (!flow.challenge || flow.busy) break;
        flow.busy = true;
        flow.error = '';
        flow.message = '';
        app.render();
        try {
          const res = await loginResend(flow.challenge);
          if (res.challenge) flow.challenge = res.challenge;
          flow.message = res.message || 'A new code is on its way.';
        } catch (error) {
          flow.error = errMsg(error);
        }
        flow.busy = false;
        app.render();
        break;
      }
      case 'auth-gate-skip':
        // Try it without an account: open a blank desk straight away, with no account and no setup wizard.
        setGuestMode(true);
        app.ui.authGate = false;
        app.ui.authError = '';
        app.ui.modal = null;
        app.ui.onboarding = null;
        setAuthDraft(null);
        if (!app.ws.profile) app.createBlankGuestProfile();
        if (app.ws.profile) app.ensureNoteDraft();
        app.go('home');
        app.toast('You are trying Keystone without an account. Your work is saved on this device — log in any time in Sync.', 'info');
        break;
      case 'account-backup':
        downloadFullBackup(app);
        break;
      case 'handoff-export':
        handoffExport(app);
        break;
      case 'handoff-import': {
        const input = document.getElementById('handoff-file-input') as HTMLInputElement | null;
        input?.click();
        break;
      }

      // ---------- vault ----------
      case 'vault-connect':
        await vaultConnect(app);
        break;
      case 'vault-change':
        await vaultChange(app);
        break;
      case 'vault-disconnect':
        await vaultDisconnect(app);
        break;
      case 'vault-open-tab':
        vaultOpenOwnTab();
        break;
      case 'vault-import-files': {
        const input = document.getElementById('vault-import-input') as HTMLInputElement | null;
        input?.click();
        break;
      }
      case 'vault-import-folder': {
        const input = document.getElementById('vault-folder-input') as HTMLInputElement | null;
        input?.click();
        break;
      }
      case 'vault-export':
        vaultExport(app);
        break;
      case 'vault-preview':
        await vaultPreview(app);
        break;

      // ---------- settings / data ----------
      case 'ai-test':
        await testAiConnection(app);
        break;
      case 'ai-server-test':
        await testServerAiConnection(app);
        break;
      case 'check-updates':
        await checkUpdates(app);
        break;
      case 'app-update-install':
        await installAppUpdate(app);
        break;
      case 'server-admin-check':
        await checkServerAdmin(app);
        break;
      case 'server-update':
        await startServerAdminUpdate(app);
        break;
      case 'open-app-update':
        app.ui.modal = 'app-update';
        app.render();
        break;
      case 'pin-widget': {
        const name = ds.widget || '';
        if (name !== 'tasks' && name !== 'calendar' && name !== 'timetable') break;
        const result = await nativeInvoke<{ requested?: boolean; message?: string }>('widget_pin', { name });
        if (!result) throw new Error('Home screen widgets are only available in the Android app.');
        if (result.requested) app.toast('Follow the prompt to add the widget to your home screen.', 'success');
        else app.toast(result.message || 'Long-press your home screen and choose Widgets, then Keystone.', 'info');
        break;
      }
      case 'app-update-dismiss': {
        const version = app.ui.appUpdate.latestVersion;
        app.ui.appUpdate.dismissedVersion = version;
        try { if (version) localStorage.setItem(UPDATE_DISMISSED_KEY, version); } catch { /* ignore */ }
        app.ui.modal = null;
        app.render();
        break;
      }
      case 'export-workspace':
        downloadFullBackup(app);
        break;
      case 'import-workspace': {
        const input = document.getElementById('import-workspace-input') as HTMLInputElement | null;
        input?.click();
        break;
      }
      case 'ask-reset':
        app.ui.modal = 'confirm-reset';
        app.render();
        break;
      case 'confirm-reset':
        await performReset(app);
        break;
      case 'local-backup-now': {
        const entry = createLocalBackup('Manual backup');
        if (entry) {
          app.toast('Backup saved on this device.', 'success');
          if (app.ui.modal === 'settings') app.render();
        } else {
          app.toast('Could not save a backup — device storage may be full.', 'error');
        }
        break;
      }
      case 'restore-local-backup': {
        if (!id) break;
        if (!window.confirm('Restore this backup? This device\'s current workspace is replaced. Other devices are not changed until you sync.')) break;
        try {
          const ws = restoreLocalBackup(id);
          app.ws = ws;
          invalidateDocs();
          applyTheme();
          app.ui.notes.draft = null;
          app.ui.notes.selectedId = null;
          app.ensureNoteDraft(null, true);
          app.refreshAnalytics();
          app.ui.modal = null;
          app.ui.route = 'home';
          setHash('home');
          app.persistUi();
          app.scheduleCloudSync();
          app.toast('Backup restored on this device.', 'success');
          app.render();
        } catch (error) {
          app.toast(errMsg(error), 'error');
        }
        break;
      }
      case 'refresh-offline-cache':
        await refreshOfflineCache(app);
        break;

      // ---------- command palette ----------
      case 'palette-go':
        await runPaletteItem(app, ds.kind || '', ds.id || '');
        break;

      default:
        console.warn('Unhandled action', action, event?.type);
    }
  } catch (error) {
    console.error(error);
    app.toast(errMsg(error), 'error');
  }
}

// ============================================================================
// Palette helpers
// ============================================================================

async function runPaletteItem(app: App, kind: string, id: string): Promise<void> {
  app.ui.modal = null;
  app.ui.paletteQuery = '';
  if (kind === 'route') {
    app.go(id as Route);
    return;
  }
  if (kind === 'action') {
    await runNamedAction(app, id);
    return;
  }
  if (kind === 'subject') {
    openSubjectTab(app, id, 'rag');
    return;
  }
  if (kind === 'deck') {
    startDeck(app, id);
    return;
  }
  if (kind === 'note') {
    app.flushNoteSave();
    const note = activeNotes(app.ws).find((n) => n.id === id);
    if (!note) {
      app.render();
      return;
    }
    app.ui.notes.tagFilter = '';
    app.ui.notes.search = '';
    app.ui.notes.subjectFilter = 'all';
    app.loadNoteDraft(note);
    app.ui.route = 'notes';
    app.persistUi();
    setHash('notes');
    app.render();
  }
}

async function runNamedAction(app: App, name: string): Promise<void> {
  switch (name) {
    case 'start-smart-mix': app.startSmartMix(); break;
    case 'new-note': newNote(app); break;
    case 'new-card': openNewCard(app, null); app.render(); break;
    case 'open-task-modal': if (!examWeekPaused(app)) openTaskComposer(app, ''); break;
    case 'open-ai-cards': if (!examWeekPaused(app)) openAiCards(app); break;
    case 'examweek-open': app.go('examweek'); break;
    case 'open-sync': openSync(app); break;
    case 'open-vault': app.ui.modal = 'vault'; app.render(); break;
    case 'open-settings': app.ui.modal = 'settings'; app.ui.settingsTab = 'profile'; app.render(); break;
    default: app.render();
  }
}

// ============================================================================
// Onboarding / profile
// ============================================================================

/** Parse and store a school calendar. Shared by the setup wizard and the timetable import popup. */
export function importSchoolCalendar(app: App, fileName: string, text: string): { ok: boolean; message: string } {
  const res = importIcsText(text, app.catalog, Date.now(), fileName);
  if (!res.ok) return { ok: false, message: res.error };
  saveCalendar(res.calendar);
  app.ui.timetable.weekOffset = 0;
  const mapped = res.calendar.events.filter((e) => e.k).length;
  const message = `Imported ${plural(res.calendar.events.length, 'event')} from ${fileName} (${mapped} matched to subjects). School timetable is on.`;
  app.ui.timetableNotice = { message, ok: true };
  return { ok: true, message };
}

/** Read and check an .ics or Google Calendar .zip file chosen in step 4 of the setup wizard. */
async function handleOnboardingTimetableFile(app: App, file: File): Promise<void> {
  const d = app.ui.onboarding;
  if (!d) return;
  const res = await readCalendarFile(file, app.catalog);
  if (res.status === 'pick') {
    app.ui.calendarPick = { choices: res.choices, source: 'onboarding' };
    app.ui.modal = 'calendar-pick';
    app.render();
    return;
  }
  if (res.status === 'error') {
    d.timetableName = '';
    d.timetableText = '';
    d.timetableInfo = '';
    d.timetableError = res.message;
    d.error = '';
    app.render();
    return;
  }
  const mapped = res.choice.calendar.events.filter((e) => e.k).length;
  d.timetableName = res.choice.name;
  d.timetableText = res.choice.text;
  d.timetableError = '';
  d.error = '';
  d.timetableInfo = `${plural(res.choice.events, 'timed event')} ready${mapped ? ` · ${mapped} linked to your subjects` : ''}`;
  app.ui.modal = null;
  app.render();
}

async function submitOnboarding(app: App, form: HTMLFormElement): Promise<void> {
  const d = app.ui.onboarding;
  if (!d) return;
  // Capture raw fields in case autofill bypassed input events.
  const nameEl = form.querySelector('[data-ob="name"]') as HTMLInputElement | null;
  const examEl = form.querySelector('[data-ob="exam_date"]') as HTMLInputElement | null;
  if (nameEl) d.name = nameEl.value;
  if (examEl) d.exam_date = examEl.value;
  const advance = (step: OnboardingStep) => {
    d.error = '';
    d.step = step;
    app.focusAfter = null;
    app.render();
  };
  if (d.step === 1) {
    if (!d.name.trim()) {
      d.error = 'Tell us what to call you to continue.';
      app.render();
      return;
    }
    advance(2);
    return;
  }
  if (d.step === 2) {
    advance(3);
    return;
  }
  if (d.step === 3 && !d.editing) {
    advance(4);
    return;
  }
  if (d.step === 4) {
    if (d.timetableError) {
      d.error = d.timetableError;
      app.render();
      return;
    }
    if (!d.timetableText) {
      // No timetable chosen: show the illustrated guide and the place to add it later.
      app.ui.modal = 'timetable-guide';
      app.render();
      return;
    }
    advance(5);
    return;
  }
  const wasEditing = d.editing;
  let timetableImported = false;
  d.saving = true;
  d.error = '';
  app.render();
  try {
    // Store the optional timetable first, so it is kept even if profile saving fails.
    if (!wasEditing && d.timetableText) {
      const imported = importSchoolCalendar(app, d.timetableName || 'school-calendar.ics', d.timetableText);
      if (!imported.ok) {
        d.saving = false;
        d.step = 4;
        d.timetableError = imported.message;
        d.timetableName = '';
        d.timetableText = '';
        d.timetableInfo = '';
        d.error = imported.message;
        app.render();
        return;
      }
      timetableImported = true;
    }
  const input: OnboardingInput = {
    name: d.name.trim() || 'Student',
    year_group: d.year_group.trim() || 'Year 11',
    exam_date: d.exam_date,
    maths_tier: d.maths_tier,
    science_route: d.science_route,
    science_tier: d.science_tier,
    english_lit: d.english_lit,
    options: d.options,
    daily_goal: d.daily_goal,
  };
    const res = command<{ profile: unknown }>('complete_onboarding', { input });
    app.applyState(res.state);
    // A brand-new setup only holds starter content, so another device can offer a clean join.
    if (wasEditing) markWorkspaceTouched();
    else markWorkspaceFresh();
    app.refreshAnalytics();
    app.ui.onboarding = null;
    app.ensureNoteDraft(null, true);
    app.scheduleCloudSync();
    // A signed-in website account links here now that a profile exists, so the first sync runs at once.
    void app.loadAccount();
    if (wasEditing) {
      app.toast('Subjects and tiers updated. New starters appear automatically.', 'success');
      app.persistUi();
      app.render();
    } else {
      app.ui.route = 'home';
      setHash('home');
      const ready = timetableImported
        ? 'Your study desk is ready. Timetable imported. Starter decks and unit maps are waiting.'
        : 'Your study desk is ready. Starter decks and unit maps are waiting.';
      app.toast(ready, 'success');
      app.persistUi();
      // New user: show the guided tour of the six tabs once.
      if (!app.ui.tour) maybeStartTour(app);
      app.render();
    }
  } catch (error) {
    d.saving = false;
    d.error = errMsg(error);
    app.render();
  }
}

async function addOption(app: App, id: string): Promise<void> {
  const p = app.ws.profile;
  if (!p || !id) return;
  const s = subjectInfo(app.catalog, id);
  if (s.is_core) return;
  if (p.options.includes(id)) {
    app.toast(`${s.name} is already in your subjects.`, 'info');
    return;
  }
  if (p.options.length >= 6) {
    app.toast('You already have 6 option subjects. Remove one in Edit subjects first.', 'error');
    return;
  }
  const res = command('complete_onboarding', { input: profileInput(app, [...p.options, id]) });
  app.applyState(res.state);
  markWorkspaceTouched();
  app.refreshAnalytics();
  app.ui.modal = null;
  app.ui.subjectModalId = null;
  app.scheduleCloudSync();
  app.toast(`${s.name} added — starter deck, cards and unit map ready.`, 'success');
  app.render();
}

function openSubjectTab(app: App, id: string, tab: 'rag' | 'flashcards' | 'notes'): void {
  if (!id) return;
  app.flushNoteSave();
  app.ui.subjectPage = { id, tab, openTopicId: null, focusTopicId: null, focusSubtopicId: null };
  app.ui.knowledge.openId = null;
  if (tab === 'flashcards') app.ui.recallSubject = id;
  if (tab === 'notes') {
    app.ui.notes.subjectFilter = id;
    app.ui.notes.tagFilter = '';
    app.ui.notes.search = '';
    const match = activeNotes(app.ws).find((n) => noteBelongsToSubject(app, n, id));
    if (match) app.loadNoteDraft(match);
    else {
      app.ui.notes.draft = null;
      app.ui.notes.selectedId = null;
      app.ui.noteLinks = null;
    }
  }
  app.ui.modal = null;
  app.go('subject');
}

function openSubjectNotes(app: App, id: string): void {
  openSubjectTab(app, id, 'notes');
}

// ============================================================================
// Tasks
// ============================================================================

/** Open the task form, starting in the current list or a requested list. */
function openTaskComposer(app: App, listIdRaw = ''): void {
  const lists = loadTaskLists();
  const preferred = listIdRaw && listIdRaw !== 'all'
    ? listIdRaw
    : (app.ui.tasks.list !== 'all' ? app.ui.tasks.list : BRAIN_DUMP_LIST);
  const list = taskListInfo(lists, preferred);
  app.ui.taskDraft = {
    title: '', subject_id: app.ui.tasks.subject !== 'all' ? app.ui.tasks.subject : '',
    due_date: todayKey(), priority: 'medium', estimate_minutes: 25,
    paper_id: '', topic_id: '', subtopic_id: '',
    list_id: list.id,
    kind: list.kind === 'homework' ? 'homework' : 'task',
    week: '', repeat_weekly: false,
  };
  app.ui.modal = 'task';
  app.render();
}

async function toggleTask(app: App, id: string): Promise<void> {
  const view = taskViewFor(app.ws, id);
  if (!view) return;
  const res = command('set_task_done', { task_id: id, done: !view.done });
  app.applyState(res.state);
  app.refreshAnalytics();
  app.scheduleCloudSync();
  if (!view.done) {
    app.toast(view.repeats ? 'Homework ticked off for this week. It returns next week with the next week number.' : 'Task ticked off.', 'success');
  }
  app.render();
}

async function deleteTask(app: App, id: string): Promise<void> {
  if (!id || !window.confirm('Delete this task? It will be removed on your synced devices too.')) return;
  const res = command('delete_task', { task_id: id });
  app.applyState(res.state);
  if (app.ui.taskDraft?.id === id) {
    app.ui.taskDraft = null;
    if (app.ui.modal === 'task') app.ui.modal = null;
  }
  app.refreshAnalytics();
  app.scheduleCloudSync();
  app.toast('Task deleted.', 'info');
  app.render();
}

function priorityValue(raw: string): Priority {
  return raw === 'high' || raw === 'low' ? raw : 'medium';
}

async function submitQuickTask(app: App, form: HTMLFormElement): Promise<void> {
  const title = field(form, '[name="title"]').trim();
  if (!title) return;
  const res = command('upsert_task', { input: { title, due_date: todayKey(), priority: 'medium', estimate_minutes: 25, list_id: BRAIN_DUMP_LIST, kind: 'task' } });
  app.applyState(res.state);
  app.refreshAnalytics();
  app.scheduleCloudSync();
  app.toast('Task added to today.', 'success');
  app.render();
}

function taskFormInput(form: HTMLFormElement): Record<string, unknown> {
  const subjectId = field(form, '[name="subject_id"]') || null;
  const hasDue = Boolean(form.querySelector('[name="due_date"]'));
  const due = hasDue ? field(form, '[name="due_date"]') || null : todayKey();
  const links = readTaskLinksFromForm(form);
  const kind = checkedValue(form, 'kind') === 'homework' ? 'homework' : 'task';
  const weekRaw = field(form, '[name="week"]').trim();
  const weekNum = Number(weekRaw);
  const week = kind === 'homework' && weekRaw && Number.isFinite(weekNum) && weekNum >= 1 ? Math.min(99, Math.round(weekNum)) : null;
  const repeatBox = form.querySelector('[name="repeat_weekly"]') as HTMLInputElement | null;
  const repeat = kind === 'homework' && week !== null && Boolean(repeatBox?.checked);
  return {
    title: field(form, '[name="title"]').trim(),
    subject_id: subjectId,
    due_date: due,
    priority: priorityValue(checkedValue(form, 'priority') || field(form, '[name="priority"]')),
    estimate_minutes: Math.max(5, Math.min(480, Number(field(form, '[name="estimate"]')) || 25)),
    paper_id: subjectId ? links.paper_id : null,
    topic_id: subjectId ? links.topic_id : null,
    subtopic_id: subjectId ? links.subtopic_id : null,
    list_id: field(form, '[name="list_id"]') || BRAIN_DUMP_LIST,
    kind,
    week,
    // The week number applies to the current week; repeating homework counts on from there.
    week_start: kind === 'homework' && week !== null ? mondayKey(todayKey()) : null,
    repeat_weekly: repeat,
  };
}

/** Quick add from the Tasks section. Homework lists add homework tasks automatically. */
async function submitTaskQuick(app: App, form: HTMLFormElement): Promise<void> {
  const title = field(form, '[name="title"]').trim();
  if (!title) return;
  const lists = loadTaskLists();
  const wanted = field(form, '[name="list_id"]') || (app.ui.tasks.list !== 'all' ? app.ui.tasks.list : BRAIN_DUMP_LIST);
  const list = taskListInfo(lists, wanted);
  const subjectId = field(form, '[name="subject_id"]') || null;
  const res = command('upsert_task', {
    input: {
      title: title.slice(0, 180),
      subject_id: subjectId,
      due_date: null,
      priority: 'medium',
      estimate_minutes: 25,
      list_id: list.id,
      kind: list.kind === 'homework' ? 'homework' : 'task',
    },
  });
  app.applyState(res.state);
  app.refreshAnalytics();
  app.scheduleCloudSync();
  app.toast(`Added to ${list.name}.`, 'success');
  app.render();
}

/** Brain dump: every non-empty line becomes a task in the Brain dump list. */
async function submitBrainDump(app: App, form: HTMLFormElement): Promise<void> {
  const raw = field(form, '[name="lines"]');
  const lines = raw.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  if (lines.length === 0) return;
  const subjectId = field(form, '[name="subject_id"]') || null;
  let last: ReturnType<typeof command> | null = null;
  for (const line of lines.slice(0, 100)) {
    last = command('upsert_task', {
      input: {
        title: line.slice(0, 180),
        subject_id: subjectId,
        due_date: null,
        priority: 'medium',
        estimate_minutes: 25,
        list_id: BRAIN_DUMP_LIST,
        kind: 'task',
      },
    });
  }
  if (last?.state) app.applyState(last.state);
  app.refreshAnalytics();
  app.scheduleCloudSync();
  app.toast(lines.length === 1 ? 'Added to Brain dump.' : `${lines.length} tasks added to Brain dump.`, 'success');
  app.render();
}

async function submitTaskEditor(app: App, form: HTMLFormElement): Promise<void> {
  const d = app.ui.taskDraft;
  if (!d) return;
  const input = taskFormInput(form);
  if (!input.title) {
    app.toast('Give the task a title first.', 'error');
    return;
  }
  const res = command('upsert_task', { input: { ...input, id: d.id || null } });
  app.applyState(res.state);
  app.ui.modal = null;
  app.ui.taskDraft = null;
  app.refreshAnalytics();
  app.scheduleCloudSync();
  const week = input.kind === 'homework' && typeof input.week === 'number' ? ` (Week ${input.week}${input.repeat_weekly ? ', repeats weekly' : ''})` : '';
  app.toast(d.id ? 'Task saved.' : input.kind === 'homework' ? `Homework added${week}.` : 'Task added.', 'success');
  app.render();
}

// ----------------------------- Task lists -----------------------------

async function submitTaskListEditor(app: App, form: HTMLFormElement): Promise<void> {
  const d = app.ui.taskListDraft;
  if (!d) return;
  const name = field(form, '[name="name"]').trim();
  if (!name) {
    app.toast('Give the list a name first.', 'error');
    return;
  }
  const color = checkedValue(form, 'color') || d.color || TASK_LIST_COLORS[0];
  const existing = d.id ? loadTaskLists().find((l) => l.id === d.id) : undefined;
  const builtin = isBuiltInTaskList(d.id);
  const now = Date.now();
  const list: TaskList = {
    id: d.id || uid('list'),
    name: name.slice(0, 40),
    kind: builtin ? d.kind : existing?.kind || 'custom',
    color: TASK_LIST_COLORS.includes(color) ? color : TASK_LIST_COLORS[0],
    created_at: builtin ? 0 : existing?.created_at || now,
    updated_at: now,
  };
  saveTaskList(list);
  app.ui.modal = null;
  app.ui.taskListDraft = null;
  app.ui.tasks.list = list.id;
  app.scheduleCloudSync();
  app.toast(d.id ? 'List saved.' : 'List created.', 'success');
  app.render();
}

async function deleteTaskList(app: App, id: string): Promise<void> {
  const list = loadTaskLists().find((l) => l.id === id);
  if (!list) return;
  if (isBuiltInTaskList(id)) {
    app.toast('Built-in lists can be renamed but not deleted.', 'info');
    return;
  }
  if (!window.confirm(`Delete the list "${list.name}"? Its tasks move to Brain dump.`)) return;
  const views = taskViewsFor(app.ws).filter((t) => t.listId === id);
  let lastState: Workspace | undefined;
  for (const view of views) {
    const raw = app.ws.tasks.find((t) => t.id === view.id && !t.deleted);
    if (!raw) continue;
    const res = command('upsert_task', { input: taskToInput(raw, { list_id: BRAIN_DUMP_LIST }) });
    lastState = res.state;
  }
  if (lastState) app.applyState(lastState);
  deleteTaskListDoc(id);
  if (app.ui.tasks.list === id) app.ui.tasks.list = 'all';
  if (app.ui.taskListDraft?.id === id) app.ui.taskListDraft = null;
  if (app.ui.modal === 'task-list') app.ui.modal = null;
  app.refreshAnalytics();
  app.scheduleCloudSync();
  app.toast(views.length ? `List deleted. ${plural(views.length, 'task')} moved to Brain dump.` : 'List deleted.', 'info');
  app.render();
}

/** Refresh the live week preview in the task form. */
function updateTaskWeekPreview(form: HTMLFormElement | null): void {
  const el = document.getElementById('task-week-preview');
  if (!el || !form) return;
  const weekRaw = field(form, '[name="week"]').trim();
  const repeat = Boolean((form.querySelector('[name="repeat_weekly"]') as HTMLInputElement | null)?.checked);
  const week = Math.round(Number(weekRaw));
  if (!weekRaw || !Number.isFinite(week) || week < 1) {
    el.textContent = 'Set a week to show it beside the task.';
    return;
  }
  el.innerHTML = `Shows as <strong>Week ${week}</strong>${repeat ? ` · next week <strong>Week ${week + 1}</strong>` : ''}`;
}

// ============================================================================
// Recall: decks, cards, TSV, AI
// ============================================================================

function startDeck(app: App, deckId: string): void {
  const deck = activeDecks(app.ws).find((d) => d.id === deckId);
  if (!deck) {
    app.toast('That deck no longer exists.', 'error');
    return;
  }
  app.startStudy({ deckId, limit: 40, modeLabel: deck.title.replace(' · Starter deck', '') });
}

function openNewCard(app: App, deckId: string | null): void {
  const decks = activeDecks(app.ws);
  if (decks.length === 0) {
    app.toast('Create a deck first — cards live inside decks.', 'info');
    app.ui.deckDraft = { title: '', subject_id: app.ui.recallSubject !== 'all' ? app.ui.recallSubject : '', description: '' };
    app.ui.modal = 'deck';
    app.render();
    return;
  }
  const wantedSubject = app.ui.recallSubject !== 'all' ? app.ui.recallSubject : '';
  const isScience = ['biology', 'chemistry', 'physics'].includes(wantedSubject);
  let chosen: Deck | undefined = (deckId && decks.find((d) => d.id === deckId))
    || (wantedSubject ? decks.find((d) => d.subject_id === wantedSubject) : undefined)
    || (isScience && app.ws.profile?.science_route === 'combined' ? decks.find((d) => d.subject_id === 'combined-science') : undefined);
  if (!chosen && wantedSubject) {
    // Option subjects without a deck yet get their own deck instead of falling into an unrelated one.
    try {
      const subject = subjectInfo(app.catalog, wantedSubject);
      const res = command<{ deck: Deck }>('upsert_deck', {
        input: { title: `${subject.name} · Cards`, subject_id: wantedSubject, description: '' },
      });
      app.applyState(res.state);
      chosen = res.data.deck;
      app.scheduleCloudSync();
    } catch {
      // Fall back to the first deck below if the deck could not be created.
    }
  }
  chosen = chosen || activeDecks(app.ws)[0];
  if (!chosen) return;
  app.ui.cardDraft = {
    deck_id: chosen.id, card_type: 'basic', front: '', back: '', explanation: '', tags: '', placement: '',
  };
  app.ui.modal = 'card';
  app.focusAfter = '#card-front';
  app.render();
}

async function deleteDeck(app: App, id: string): Promise<void> {
  const deck = activeDecks(app.ws).find((d) => d.id === id);
  if (!deck) return;
  const count = activeCards(app.ws).filter((c) => c.deck_id === id).length;
  if (!window.confirm(`Delete the deck “${deck.title}” and its ${plural(count, 'card')}? This also removes them on synced devices.`)) return;
  const res = command('delete_deck', { deck_id: id });
  app.applyState(res.state);
  if (app.ui.deckDraft?.id === id || app.ui.modal === 'deck') {
    app.ui.deckDraft = null;
    if (app.ui.modal === 'deck') app.ui.modal = null;
  }
  app.refreshAnalytics();
  app.scheduleCloudSync();
  app.toast('Deck deleted.', 'info');
  app.render();
}

async function deleteCard(app: App, id: string): Promise<void> {
  if (!id || !window.confirm('Delete this card? It will be removed on synced devices too.')) return;
  const res = command('delete_card', { card_id: id });
  app.applyState(res.state);
  if (app.ui.cardDraft?.id === id) {
    app.ui.cardDraft = null;
    if (app.ui.modal === 'card') app.ui.modal = null;
  }
  app.refreshAnalytics();
  app.scheduleCloudSync();
  app.toast('Card deleted.', 'info');
  app.render();
}

function cardsInExportView(app: App): { subjectId: string | null; cards: Card[] } {
  const subjectId = app.ui.recallSubject !== 'all' ? app.ui.recallSubject : null;
  const profile = app.ws.profile;
  if (subjectId) return { subjectId, cards: cardsForSubject(app.ws, subjectId) };
  const ids = subjectIds(profile);
  const cards = activeCards(app.ws).filter((c) => ids.some((id) => cardMatchesSubject(c, id, profile)));
  return { subjectId: null, cards };
}

function exportTsv(app: App): void {
  const { subjectId, cards } = cardsInExportView(app);
  if (cards.length === 0) {
    app.toast('There are no cards to export in this view.', 'info');
    return;
  }
  const clean = (value: string) => String(value || '').replace(/\t/g, ' ').replace(/\r?\n/g, '<br>');
  const rows = cards.map((c) => [clean(c.front), clean(c.back || c.explanation), clean(c.tags.join(' '))].join('\t'));
  const tsv = ['#separator:tab', '#html:false', 'Front\tBack\tTags', ...rows].join('\n');
  downloadFile(`keystone-cards-${subjectId || 'all'}-${todayKey()}.tsv`, tsv, 'text/tab-separated-values');
  app.toast(`Exported ${plural(cards.length, 'card')} as Anki-friendly TSV.`, 'success');
}

function exportCsv(app: App): void {
  const { subjectId, cards } = cardsInExportView(app);
  cards.sort((a, b) => a.created_at - b.created_at || a.id.localeCompare(b.id));
  if (cards.length === 0) {
    app.toast('There are no cards to export in this view.', 'info');
    return;
  }
  downloadFile(`keystone-cards-${subjectId || 'all'}-${todayKey()}.csv`, cardsToCsv(cards), 'text/csv');
  app.toast(`Exported ${plural(cards.length, 'card')} as CSV.`, 'success');
}

async function submitCardEditor(app: App, form: HTMLFormElement): Promise<void> {
  const d = app.ui.cardDraft;
  if (!d) return;
  const deckId = field(form, '[name="deck_id"]');
  const cardType = checkedValue(form, 'card_type') === 'cloze' ? 'cloze' : 'basic';
  const front = field(form, '[name="front"]').trim();
  const back = field(form, '[name="back"]').trim();
  const explanation = field(form, '[name="explanation"]').trim();
  const rawTags = parseTags(field(form, '[name="tags"]'));
  const placementRaw = field(form, '[name="placement"]');
  const existingCard = d.id ? activeCards(app.ws).find((c) => c.id === d.id) : null;
  const tags = rawTags.filter((t) => !isPlacementTag(t) && !t.startsWith('subject-'));
  if (placementRaw) {
    tags.push(...placementTags(decodePlacement(placementRaw)));
  } else if (existingCard && d.placement === undefined) {
    // Editing without changing placement keeps the card where it was.
    tags.push(...existingCard.tags.filter((t) => isPlacementTag(t) || t.startsWith('subject-')));
  }
  const selectedDeck = activeDecks(app.ws).find((deck) => deck.id === deckId);
  if (!placementRaw && selectedDeck?.subject_id === 'combined-science' && app.ws.profile?.science_route === 'combined' && !tags.some((t) => t.startsWith('subject-'))) {
    // A card added to the shared Combined Science deck still belongs to the science the student is viewing.
    const recallScience = ['biology', 'chemistry', 'physics'].includes(app.ui.recallSubject) ? app.ui.recallSubject : '';
    const existingScience = existingCard ? displayedCardSubject(existingCard, app.ws.profile) : '';
    const science = recallScience || (['biology', 'chemistry', 'physics'].includes(existingScience) ? existingScience : '');
    if (science) tags.push(subjectTag(science));
  }
  if (!deckId) {
    showFormError('card-form-error', 'Choose a deck for this card.');
    return;
  }
  if (!front) {
    showFormError('card-form-error', 'Write a prompt or cloze sentence for the front of the card.');
    return;
  }
  if (cardType === 'basic' && !back) {
    showFormError('card-form-error', 'Add the answer for the back of the card.');
    return;
  }
  if (cardType === 'cloze' && !hasCloze(front)) {
    showFormError('card-form-error', 'Cloze cards need at least one deletion, like {{c1::answer}}.');
    return;
  }
  try {
    const res = command('upsert_card', {
      input: { id: d.id || null, deck_id: deckId, card_type: cardType, front, back, explanation, tags },
    });
    app.applyState(res.state);
    app.ui.modal = null;
    app.ui.cardDraft = null;
    app.ui.recallSource = 'mine';
    if (app.ui.route === 'subject') app.ui.subjectPage.tab = 'flashcards';
    app.refreshAnalytics();
    app.scheduleCloudSync();
    app.toast(d.id ? 'Card updated.' : 'Card added.', 'success');
    app.render();
  } catch (error) {
    showFormError('card-form-error', errMsg(error));
  }
}

async function submitDeckEditor(app: App, form: HTMLFormElement): Promise<void> {
  const d = app.ui.deckDraft;
  if (!d) return;
  const title = field(form, '[name="title"]').trim();
  if (!title) {
    showFormError('deck-form-error', 'Give your deck a title.');
    return;
  }
  try {
    const res = command('upsert_deck', {
      input: { id: d.id || null, title, subject_id: field(form, '[name="subject_id"]') || null, description: field(form, '[name="description"]').trim() },
    });
    app.applyState(res.state);
    app.ui.modal = null;
    app.ui.deckDraft = null;
    app.ui.recallSource = 'mine';
    app.scheduleCloudSync();
    app.toast(d.id ? 'Deck saved.' : 'Deck created.', 'success');
    app.render();
  } catch (error) {
    showFormError('deck-form-error', errMsg(error));
  }
}

async function submitImportTsv(app: App, form: HTMLFormElement): Promise<void> {
  const deckId = field(form, '#import-deck');
  const text = field(form, '#import-tsv-text');
  if (!deckId) {
    app.ui.importError = 'Choose a deck first.';
    app.render();
    return;
  }
  if (!text.trim()) {
    app.ui.importError = 'Paste some rows or choose a TSV or CSV file first.';
    app.render();
    return;
  }
  try {
    const importText = hasUnquotedTab(text) ? text : csvToTsv(text);
    if (!importText.trim()) {
      app.ui.importError = 'No cards found. Each row needs a front and a back, with commas or tabs between the columns.';
      app.ui.importText = text;
      app.render();
      return;
    }
    const res = command<{ count: number }>('import_anki_tsv', { deck_id: deckId, text: importText });
    app.applyState(res.state);
    app.ui.modal = null;
    app.ui.recallSource = 'mine';
    app.ui.importText = '';
    app.ui.importError = '';
    app.refreshAnalytics();
    app.scheduleCloudSync();
    app.toast(`Imported ${plural(res.data.count, 'card')}.`, 'success');
    app.render();
  } catch (error) {
    app.ui.importText = text;
    app.ui.importError = errMsg(error);
    app.render();
  }
}

export function openAiCards(app: App, seed?: Partial<AiCardsDraft>): void {
  const profile = app.ws.profile;
  if (!profile) return;
  const decks = activeDecks(app.ws);
  const ids = subjectIds(profile);
  const tutorSubject = app.ui.tutor.subjectId;
  const preferred = app.ui.recallSubject !== 'all' && ids.includes(app.ui.recallSubject)
    ? app.ui.recallSubject
    : tutorSubject || ids[0];
  const subjectId = seed?.subjectId || preferred;
  const isScience = ['biology', 'chemistry', 'physics'].includes(subjectId);
  const deck = decks.find((d) => d.id === seed?.deckId)
    || decks.find((d) => d.subject_id === subjectId)
    || (isScience && profile.science_route === 'combined' ? decks.find((d) => d.subject_id === 'combined-science') : undefined);
  app.ui.aiCards = {
    subjectId,
    deckId: deck?.id || '',
    paperId: '',
    topicId: '',
    subtopicId: '',
    topic: '',
    notes: '',
    count: 8,
    style: 'mixed',
    loading: false,
    error: '',
    cards: [],
    ...seed,
  };
  if (!app.ui.aiCards.deckId && deck) app.ui.aiCards.deckId = deck.id;
  app.ui.modal = 'ai-cards';
  app.render();
}

function aiCardsFromChat(app: App): void {
  const last = [...app.ui.tutor.messages].reverse().find((m) => m.role === 'assistant' && !m.error && m.content.trim());
  if (!last) {
    app.toast('Ask the tutor something first, then turn the answer into cards.', 'info');
    return;
  }
  if (activeDecks(app.ws).length === 0) {
    app.toast('Create a deck first, then generate cards from the chat.', 'info');
    return;
  }
  const subject = app.ui.tutor.subjectId ? subjectInfo(app.catalog, app.ui.tutor.subjectId) : subjectInfo(app.catalog, subjectIds(app.ws.profile)[0]);
  openAiCards(app, {
    subjectId: app.ui.tutor.subjectId || subject.id,
    topic: `${subject.name} — from tutor chat`,
    notes: last.content.slice(0, 6000),
  });
}

async function submitAiCards(app: App, form: HTMLFormElement): Promise<void> {
  const d = app.ui.aiCards;
  if (!d) return;
  d.subjectId = field(form, '[name="subject_id"]');
  d.deckId = field(form, '[name="deck_id"]');
  const placementSelect = form.querySelector('[name="placement"]') as HTMLSelectElement | null;
  if (placementSelect) {
    const placement = decodePlacement(placementSelect.value);
    d.paperId = placement.paperId || '';
    d.topicId = placement.topicId || '';
    d.subtopicId = placement.subtopicId || '';
  }
  d.topic = field(form, '[name="topic"]').trim();
  d.notes = field(form, '[name="notes"]').trim();
  d.count = Math.max(1, Math.min(12, Number(field(form, '[name="count"]')) || 8));
  const style = field(form, '[name="style"]');
  d.style = style === 'basic' || style === 'cloze' ? style : 'mixed';
  if (!d.topic && !d.notes) {
    d.error = 'Add a topic, some notes, or both so the tutor knows what to write about.';
    app.render();
    return;
  }
  if (!isAiConfigured(app.serverInfo, Boolean(app.ui.account?.is_admin))) {
    d.error = 'Add your own AI API key in Settings → AI to use AI features.';
    app.render();
    return;
  }
  d.loading = true;
  d.error = '';
  d.cards = [];
  app.render();
  const subject = subjectInfo(app.catalog, d.subjectId);
  try {
    const messages = buildMessages('cards', {
      profile_summary: app.profileSummary(),
      subject_name: subject.name,
      subject_spec: subject.spec,
      topic: d.topic,
      notes: d.notes,
      count: d.count,
      card_style: d.style,
    });
    const raw = await aiChat(messages);
    const cards = parseCards(raw).slice(0, d.count);
    if (app.ui.aiCards !== d) return;
    d.loading = false;
    d.cards = cards;
    if (cards.length === 0) d.error = 'The tutor did not return any usable cards. Try again or add more detail to your notes.';
    app.render();
  } catch (error) {
    if (app.ui.aiCards !== d) return;
    d.loading = false;
    d.error = errMsg(error);
    app.render();
  }
}

async function addAiCards(app: App): Promise<void> {
  const d = app.ui.aiCards;
  if (!d || d.cards.length === 0) return;
  if (!activeDecks(app.ws).some((deck) => deck.id === d.deckId) && !d.subjectId) {
    d.error = 'Choose the deck that should receive these cards.';
    app.render();
    return;
  }
  const count = d.cards.length;
  const batch = [...d.cards];
  const placement = placementTags({ paperId: d.paperId, topicId: d.topicId, subtopicId: d.subtopicId });
  const tagBase = ['ai-generated', subjectTag(d.subjectId), ...placement];
  try {
    // Keep the deck's subject aligned with the chosen subject, so cards do not show up under the wrong one.
    const decks = activeDecks(app.ws);
    let targetDeck: Deck | undefined = decks.find((deck) => deck.id === d.deckId);
    const isScience = ['biology', 'chemistry', 'physics'].includes(d.subjectId);
    const combinedDeck = isScience && app.ws.profile?.science_route === 'combined'
      ? decks.find((deck) => deck.subject_id === 'combined-science')
      : undefined;
    if (!targetDeck) {
      // No matching deck yet (for example an option subject): create one for the chosen subject.
      const subject = subjectInfo(app.catalog, d.subjectId);
      const created = command<{ deck: { id: string } }>('upsert_deck', {
        input: { title: `${subject.name} · Cards`, subject_id: d.subjectId, description: '' },
      });
      app.applyState(created.state);
      targetDeck = created.data.deck as Deck;
      d.deckId = targetDeck.id || d.deckId;
    } else if (targetDeck.subject_id && targetDeck.subject_id !== d.subjectId) {
      if (combinedDeck && targetDeck.subject_id === 'combined-science') {
        // Combined Science deck is valid for all three science subjects.
      } else {
        const matching = decks.find((deck) => deck.subject_id === d.subjectId) || combinedDeck;
        if (matching) {
          targetDeck = matching;
        } else {
          const subject = subjectInfo(app.catalog, d.subjectId);
          const created = command<{ deck: { id: string } }>('upsert_deck', {
            input: { title: `${subject.name} · Cards`, subject_id: d.subjectId, description: '' },
          });
          app.applyState(created.state);
          targetDeck = created.data.deck as Deck;
        }
        d.deckId = targetDeck?.id || d.deckId;
      }
    }
    for (const c of batch) {
      const res = command('upsert_card', {
        input: {
          deck_id: targetDeck ? targetDeck.id : d.deckId,
          card_type: c.card_type === 'cloze' ? 'cloze' : 'basic',
          front: c.front,
          back: c.back || '',
          explanation: c.explanation || '',
          tags: tagBase,
        },
      });
      app.applyState(res.state);
    }
    app.ui.modal = null;
    app.ui.aiCards = null;
    app.refreshAnalytics();
    app.scheduleCloudSync();
    app.toast(`Added ${plural(count, 'card')} to your deck.`, 'success');
    app.render();
  } catch (error) {
    app.syncWsFromEngine();
    app.refreshAnalytics();
    d.error = `Some cards may have been added before a problem occurred: ${errMsg(error)}`;
    d.cards = [];
    app.toast(errMsg(error), 'error');
    app.render();
  }
}

// ============================================================================
// Study
// ============================================================================

function revealStudy(app: App): void {
  const s = app.ui.study;
  if (!s || s.revealed || s.done) return;
  const card = s.queue[s.index];
  // Multiple-choice cards are answered by picking an option, not by revealing.
  if (card && choiceQuestion(card)) return;
  s.revealed = true;
  s.ai = null;
  app.focusAfter = '.study-card';
  app.render();
}

/** Pick an option on a multiple-choice card. Reveals the answer and the rating buttons. */
function chooseStudy(app: App, index: number): void {
  const s = app.ui.study;
  if (!s || s.revealed || s.done) return;
  const card = s.queue[s.index];
  if (!card) return;
  const choice = choiceQuestion(card);
  if (!choice || !Number.isInteger(index) || index < 0 || index >= choice.options.length) return;
  s.choicePick = index;
  s.revealed = true;
  s.ai = null;
  app.focusAfter = '[data-action="study-rate"]';
  app.render();
}

/** Where keyboard focus should land on the next card of a study session. */
function studyFocusTarget(s: NonNullable<App['ui']['study']>): string {
  if (s.done || s.index >= s.queue.length) return '';
  const next = s.queue[s.index];
  return next && choiceQuestion(next) ? '[data-action="study-choice"]' : '[data-action="study-reveal"]';
}

async function rateStudy(app: App, rating: number): Promise<void> {
  const s = app.ui.study;
  if (!s || s.done || !s.revealed || ![1, 2, 3, 4].includes(rating)) return;
  const card = s.queue[s.index];
  if (!card) return;
  try {
    const res = command<{ log: { id: string } }>('review_card', { card_id: card.id, rating });
    app.applyState(res.state);
    s.logIds.push({ logId: res.data.log.id, cardId: card.id });
    s.ratings.push(rating);
    s.index += 1;
    s.revealed = false;
    s.choicePick = null;
    s.ai = null;
    s.previews = [];
    if (s.index >= s.queue.length) s.done = true;
    else app.loadStudyPreviews();
    app.refreshAnalytics();
    app.scheduleCloudSync();
    if (!s.done) app.focusAfter = studyFocusTarget(s);
    app.render();
  } catch (error) {
    app.toast(errMsg(error), 'error');
  }
}

async function undoStudy(app: App): Promise<void> {
  const s = app.ui.study;
  if (!s || s.logIds.length === 0) return;
  const last = s.logIds[s.logIds.length - 1];
  try {
    const res = command('undo_review', { card_id: last.cardId });
    app.applyState(res.state);
    s.logIds.pop();
    s.ratings.pop();
    s.index = Math.max(0, s.index - 1);
    s.done = false;
    s.revealed = false;
    s.choicePick = null;
    s.ai = null;
    s.previews = [];
    app.loadStudyPreviews();
    app.refreshAnalytics();
    app.scheduleCloudSync();
    app.toast('Previous review undone. The card is back.', 'info');
    app.focusAfter = studyFocusTarget(s);
    app.render();
  } catch (error) {
    app.toast(errMsg(error), 'error');
  }
}

async function explainStudy(app: App): Promise<void> {
  const s = app.ui.study;
  if (!s || s.done) return;
  const card = s.queue[s.index];
  if (!card) return;
  if (!isAiConfigured(app.serverInfo, Boolean(app.ui.account?.is_admin))) {
    s.ai = { loading: false, text: '', error: 'Add your own AI API key in Settings → AI to use AI features.' };
    app.render();
    return;
  }
  s.ai = { loading: true, text: '', error: '' };
  app.render();
  try {
    const subject = subjectInfo(app.catalog, displayedCardSubject(card, app.ws.profile));
    const front = card.card_type === 'cloze' ? clozePreview(card.front) : card.front;
    const messages = buildMessages('explain', {
      profile_summary: app.profileSummary(),
      subject_name: subject.name,
      subject_spec: subject.spec,
      front,
      back: card.back,
      explanation: card.explanation,
    });
    const text = await aiChat(messages);
    if (app.ui.study !== s || s.queue[s.index] !== card) return;
    s.ai = { loading: false, text, error: '' };
    app.render();
  } catch (error) {
    if (app.ui.study !== s || s.queue[s.index] !== card) return;
    s.ai = { loading: false, text: '', error: errMsg(error) };
    app.render();
  }
}

// ============================================================================
// Tutor
// ============================================================================

export async function sendTutorMessage(app: App, text: string): Promise<void> {
  const tutor = app.ui.tutor;
  const clean = text.trim();
  if (!clean || tutor.loading) return;
  if (!isOnline()) {
    app.toast('You are offline. The AI tutor needs a connection — notes, cards, Smart Mix and tasks still work.', 'info');
    return;
  }
  if (!isAiConfigured(app.serverInfo, Boolean(app.ui.account?.is_admin))) {
    app.toast('Add your own AI API key in Settings → AI to use the tutor.', 'info');
    app.ui.modal = 'settings';
    app.ui.settingsTab = 'ai';
    app.render();
    return;
  }
  tutor.messages = [...tutor.messages.filter((m) => !m.error), { role: 'user', content: clean }];
  tutor.input = '';
  tutor.error = '';
  await app.runTutorCompletion();
}

// ============================================================================
// Notes
// ============================================================================

function updateNoteListCount(app: App): void {
  const el = document.querySelector('.note-count');
  if (el) {
    const notes = activeNotes(app.ws);
    const total = notes.filter((n) => noteBelongsToSubject(app, n, app.ui.notes.subjectFilter)).length;
    const shown = document.querySelectorAll('#note-list-items .note-item').length;
    el.textContent = shown === total ? `${total} note${total === 1 ? '' : 's'}` : `${shown} of ${total} notes`;
  }
}

function newNote(app: App): void {
  app.flushNoteSave();
  const subjectId = app.ui.route === 'subject' && app.ui.subjectPage.tab === 'notes' && app.ui.subjectPage.id
    ? app.ui.subjectPage.id
    : app.ui.route === 'notes' && app.ui.notes.subjectFilter !== 'all'
      ? app.ui.notes.subjectFilter
      : '';
  const folder = subjectId ? subjectLabelForId(app, subjectId) : app.ui.notes.draft?.folder || '';
  const tags = subjectId ? [subjectId] : [];
  try {
    const res = command<{ note: Note }>('upsert_note', { input: { title: 'Untitled note', body: '', folder, tags } });
    app.applyState(res.state);
    app.ui.notes.tagFilter = '';
    app.ui.notes.search = '';
    app.ui.notes.editingBlock = null;
    clearLiveCache();
    app.loadNoteDraft(res.data.note);
    app.ui.modal = null;
    if (app.ui.route !== 'subject') {
      app.ui.route = 'notes';
      app.persistUi();
      setHash('notes');
    }
    app.focusAfter = '#note-title-input';
    app.refreshAnalytics();
    app.scheduleCloudSync();
    app.render();
  } catch (error) {
    app.toast(errMsg(error), 'error');
  }
}

function selectNote(app: App, id: string): void {
  if (!id) return;
  app.flushNoteSave();
  const note = activeNotes(app.ws).find((n) => n.id === id);
  if (!note) {
    app.toast('That note no longer exists.', 'info');
    app.render();
    return;
  }
  clearLiveCache();
  app.ui.notes.editingBlock = null;
  if (app.ui.notes.draft?.id !== note.id) app.loadNoteDraft(note);
  // Opening a note in the Vault tucks the note list away so the writing space is wide.
  if (app.ui.route === 'notes') collapseVaultList();
  app.render();
}

function deleteNote(app: App, id: string): void {
  const note = activeNotes(app.ws).find((n) => n.id === id);
  if (!note) return;
  if (!window.confirm(`Delete the note “${note.title}”? Synced devices will remove it too, and a connected Obsidian vault will lose the file on the next sync.`)) return;
  try {
    if (app.noteTimer) {
      window.clearTimeout(app.noteTimer);
      app.noteTimer = null;
    }
    const res = command('delete_note', { note_id: id });
    app.applyState(res.state);
    app.ui.notes.draft = null;
    app.ui.notes.selectedId = null;
    app.ui.notes.editingBlock = null;
    clearLiveCache();
    app.ui.noteLinks = null;
    const remaining = activeNotes(app.ws);
    const scope = app.ui.route === 'subject' ? app.ui.subjectPage.id || 'all' : app.ui.notes.subjectFilter;
    const next = remaining.find((n) => noteBelongsToSubject(app, n, scope));
    if (next) app.loadNoteDraft(next);
    app.refreshAnalytics();
    app.scheduleCloudSync();
    app.toast('Note deleted.', 'info');
    app.render();
  } catch (error) {
    app.toast(errMsg(error), 'error');
  }
}

function openWikilink(app: App, rawTitle: string): void {
  const title = rawTitle.trim();
  if (!title) return;
  app.flushNoteSave();
  const existing = activeNotes(app.ws).find((n) => n.title.trim().toLowerCase() === title.toLowerCase());
  if (existing) {
    app.ui.notes.tagFilter = '';
    app.ui.notes.search = '';
    app.ui.notes.subjectFilter = 'all';
    app.ui.notes.editingBlock = null;
    clearLiveCache();
    app.loadNoteDraft(existing);
    app.ui.modal = null;
    app.ui.route = 'notes';
    app.persistUi();
    setHash('notes');
    app.render();
    return;
  }
  try {
    const folder = app.ui.notes.draft?.folder || '';
    const res = command<{ note: Note }>('upsert_note', { input: { title, body: '', folder, tags: [] } });
    app.applyState(res.state);
    app.ui.notes.tagFilter = '';
    app.ui.notes.search = '';
    app.ui.notes.subjectFilter = 'all';
    app.ui.notes.mode = 'live';
    app.loadNoteDraft(res.data.note);
    startLiveBlock(app, 0);
    app.ui.route = 'notes';
    app.persistUi();
    setHash('notes');
    app.refreshAnalytics();
    app.scheduleCloudSync();
    app.toast(`Created “${title}”.`, 'info');
    app.focusAfter = '#note-block-0';
    app.render();
  } catch (error) {
    app.toast(errMsg(error), 'error');
  }
}

function autosizeTextarea(el: HTMLTextAreaElement): void {
  el.style.height = 'auto';
  el.style.height = `${Math.max(34, el.scrollHeight)}px`;
}

function activeNoteTextarea(app: App): HTMLTextAreaElement | null {
  if (app.ui.notes.mode !== 'live') return document.getElementById('note-body-input') as HTMLTextAreaElement | null;
  const active = document.activeElement as HTMLTextAreaElement | null;
  if (active && active.dataset && active.dataset.noteBlock !== undefined) return active;
  return document.querySelector('.md-block-input') as HTMLTextAreaElement | null;
}

function markNoteEdited(app: App): void {
  const d = app.ui.notes.draft;
  if (!d) return;
  d.dirty = true;
  d.saveState = 'unsaved';
  app.updateNoteSaveDom();
  app.scheduleNoteSave();
}

function insertWikilink(app: App, title: string): void {
  if (!title) return;
  const d = app.ui.notes.draft;
  if (!d) return;
  const snippet = `[[${title}]]`;
  if (app.ui.notes.mode === 'live') {
    const ta = activeNoteTextarea(app);
    if (!ta) {
      const index = splitMarkdownBlocks(d.body).length;
      startLiveBlock(app, index);
      updateLiveBlock(app, index, snippet);
      clearLiveCache();
      app.focusAfter = `#note-block-${index}`;
      app.render();
      return;
    }
    const idx = Number(ta.dataset.noteBlock);
    const start = ta.selectionStart ?? ta.value.length;
    const end = ta.selectionEnd ?? start;
    const next = `${ta.value.slice(0, start)}${snippet}${ta.value.slice(end)}`;
    ta.value = next;
    autosizeTextarea(ta);
    updateLiveBlock(app, idx, next);
    ta.focus();
    ta.setSelectionRange(start + snippet.length, start + snippet.length);
    return;
  }
  const ta = document.getElementById('note-body-input') as HTMLTextAreaElement | null;
  const start = ta ? ta.selectionStart : d.body.length;
  const end = ta ? ta.selectionEnd : d.body.length;
  d.body = `${d.body.slice(0, start)}${snippet}${d.body.slice(end)}`;
  const caret = start + snippet.length;
  if (ta) {
    ta.value = d.body;
    ta.focus();
    ta.setSelectionRange(caret, caret);
  }
  markNoteEdited(app);
}

function transformMarkdown(text: string, start: number, end: number, tool: string): { text: string; start: number; end: number } {
  const sel = text.slice(start, end);
  const apply = (next: string, s: number, e = s) => ({ text: next, start: s, end: e });
  const wrap = (before: string, after: string, placeholder: string) => {
    const inner = sel || placeholder;
    const next = `${text.slice(0, start)}${before}${inner}${after}${text.slice(end)}`;
    const innerStart = start + before.length;
    return apply(next, innerStart, innerStart + inner.length);
  };
  const linePrefix = (prefix: string, toggle: RegExp, placeholder: string) => {
    const lineStart = text.lastIndexOf('\n', Math.max(0, start - 1)) + 1;
    const lineEndIdx = text.indexOf('\n', end);
    const lineEnd = lineEndIdx === -1 ? text.length : lineEndIdx;
    const block = text.slice(lineStart, lineEnd) || placeholder;
    const lines = block.split('\n');
    const all = lines.every((l) => toggle.test(l));
    const nextBlock = lines.map((l) => (all ? l.replace(toggle, '') : `${prefix}${l}`)).join('\n');
    return apply(`${text.slice(0, lineStart)}${nextBlock}${text.slice(lineEnd)}`, lineStart + nextBlock.length);
  };
  switch (tool) {
    case 'bold': return wrap('**', '**', 'bold text');
    case 'italic': return wrap('*', '*', 'italic text');
    case 'code': return wrap('`', '`', 'code');
    case 'h2': return linePrefix('## ', /^#{1,6}\s+/, 'Heading');
    case 'bullet': return linePrefix('- ', /^[-*+]\s+(?!\[[ xX]\]\s+)/, 'List item');
    case 'check': return linePrefix('- [ ] ', /^[-*+]\s+\[[ xX]\]\s+/, 'Revision task');
    case 'quote': return linePrefix('> ', /^>\s?/, 'Key quote or idea');
    case 'wikilink': return wrap('[[', ']]', 'Note title');
    case 'link': {
      const label = sel || 'link text';
      const snippet = `[${label}](https://)`;
      return apply(`${text.slice(0, start)}${snippet}${text.slice(end)}`, start + label.length + 3, start + snippet.length - 1);
    }
    case 'tag': {
      const raw = (sel || 'tag').toLowerCase().replace(/[^a-z0-9_/-]+/g, '-').replace(/^-+|-+$/g, '') || 'tag';
      const snippet = `#${raw}`;
      return apply(`${text.slice(0, start)}${snippet}${text.slice(end)}`, start + snippet.length);
    }
    default: return apply(text, end);
  }
}

function applyNoteFormat(app: App, tool: string): void {
  const d = app.ui.notes.draft;
  if (!d) return;
  const live = app.ui.notes.mode === 'live';
  let ta: HTMLTextAreaElement | null = null;
  let blockIndex: number | null = null;
  if (live) {
    ta = activeNoteTextarea(app);
    if (!ta) {
      blockIndex = splitMarkdownBlocks(d.body).length;
      startLiveBlock(app, blockIndex);
      app.render();
      ta = document.getElementById(`note-block-${blockIndex}`) as HTMLTextAreaElement | null;
      if (!ta) return;
    } else {
      blockIndex = Number(ta.dataset.noteBlock);
    }
  } else {
    ta = document.getElementById('note-body-input') as HTMLTextAreaElement | null;
  }
  const text = live ? (ta as HTMLTextAreaElement).value : d.body;
  const start = ta && ta.selectionStart !== null ? ta.selectionStart : text.length;
  const end = ta && ta.selectionEnd !== null ? ta.selectionEnd : start;
  const out = transformMarkdown(text, start, end, tool);
  if (live && blockIndex !== null && ta) {
    ta.value = out.text;
    autosizeTextarea(ta);
    updateLiveBlock(app, blockIndex, out.text);
  } else {
    d.body = out.text;
    if (ta) ta.value = out.text;
    markNoteEdited(app);
  }
  if (ta) {
    ta.focus();
    ta.setSelectionRange(out.start, out.end);
  }
}

function onNoteFieldInput(app: App, fieldName: string, value: string): void {
  const d = app.ui.notes.draft;
  if (!d) return;
  if (fieldName === 'title') d.title = value;
  else if (fieldName === 'folder') d.folder = value;
  else if (fieldName === 'tags') d.tags = value;
  else if (fieldName === 'body') {
    d.body = value;
    clearLiveCache();
  } else return;
  d.dirty = true;
  d.saveState = 'unsaved';
  app.updateNoteSaveDom();
  if (fieldName === 'body' && app.ui.notes.mode === 'split') app.refreshNotePreviewDom();
  app.scheduleNoteSave();
}

// ============================================================================
// Sync center
// ============================================================================

function openSync(app: App): void {
  const meta = getCloudMeta();
  app.ui.syncDraft = {
    code: app.ui.account?.code || app.ui.syncDraft.code || meta.code,
    autoSync: meta.autoSync,
    joinMode: !meta.connected ? (isWorkspaceUntouched() ? 'replace' : 'merge') : app.ui.syncDraft.joinMode,
  };
  setAuthDraft(null);
  app.ui.authError = '';
  app.ui.modal = 'sync';
  app.ui.syncTab = 'sync';
  app.render();
}

async function submitAccountAuth(app: App, form: HTMLFormElement): Promise<void> {
  const mode: 'login' | 'register' = app.ui.authMode === 'register' ? 'register' : 'login';
  const email = field(form, '[name="email"]').trim();
  const password = field(form, '[name="password"]');
  const name = mode === 'register' ? field(form, '[name="name"]').trim() : '';
  // Keep everything typed so an error lets the student fix one field and retry.
  setAuthDraft({
    name: mode === 'register' ? field(form, '[name="name"]') : '',
    email: field(form, '[name="email"]'),
    password,
  });
  app.ui.authError = '';
  if (mode === 'register' && name.length < 2) {
    app.ui.authError = 'Enter your name (at least 2 characters).';
    app.render();
    return;
  }
  if (!email || !password) {
    app.ui.authError = 'Enter your email and password.';
    app.render();
    return;
  }
  if (mode === 'register' && password.length < 8) {
    app.ui.authError = 'Use a password with at least 8 characters.';
    app.render();
    return;
  }
  if (!isOnline()) {
    app.ui.authError = 'You are offline. Connect to the internet to sign in or create an account.';
    app.render();
    return;
  }
  // Apps (Android, Windows) and the website always sign in to the fixed Keystone server.
  const submit = form.querySelector('button[type="submit"]') as HTMLButtonElement | null;
  if (submit) {
    submit.disabled = true;
    submit.textContent = mode === 'register' ? 'Creating your account…' : 'Signing in…';
  }
  try {
    const data = await accountAuth(mode, mode === 'register' ? { name, email, password } : { email, password });
    if (isTwoFactorChallenge(data)) {
      // New device or network: ask for the 6-digit code sent to the account email.
      setAuthDraft({ name: '', email, password: '' });
      app.ui.authMode = 'verify';
      app.ui.authError = '';
      app.ui.authFlow = { challenge: data.challenge, emailHint: data.email_hint || email, message: data.message || '', error: '', busy: false, resetToken: '', resetChecked: true };
      app.render();
      const input = document.getElementById('auth-code') as HTMLInputElement | null;
      input?.focus();
      return;
    }
    setAuthDraft(null);
    await finishSignIn(app, data, mode);
  } catch (error) {
    app.ui.authError = errMsg(error);
    app.render();
  }
}

/** Shared tail of every successful sign-in: open the desk, sync and load social data. */
async function finishSignIn(app: App, data: import('./types').AccountPayload, mode: 'login' | 'register'): Promise<void> {
  app.ui.authError = '';
  setGuestMode(false);
  app.ui.authGate = false;
  const outcome = await app.applyAccountSession(data);
  // Server details (AI status) are only sent to signed-in accounts, so refresh them now.
  app.serverInfo = (await fetchServerInfo().catch(() => null)) ?? app.serverInfo;
  if (outcome === 'needs-sync') {
    await app.syncCloud(false);
    app.toast(mode === 'register' ? 'Account created — your work is saved to it.' : `Signed in as ${data.user.email}.`, 'success');
  } else if (outcome === 'opted-out') {
    app.toast('Signed in. Cloud sync is off for this account, so your work stays on this device.', 'info');
  } else if (outcome === 'adopted') {
    app.toast(`Signed in as ${data.user.email}.`, 'success');
  }
  // Signing in from onboarding with an account that already has a profile opens the desk.
  if (app.ws.profile && app.ui.onboarding && !app.ui.onboarding.editing) {
    app.ui.onboarding = null;
    app.ui.modal = null;
    app.ui.route = 'home';
    try { history.replaceState(null, '', '#/home'); } catch { /* ignore */ }
    app.ensureNoteDraft(null, true);
  }
  if (app.ui.modal === 'sync') app.ui.modal = null;
  app.ui.syncTab = 'sync';
  app.render();
  // After signing in: push local edits, share focus time, load friends, statuses and badges.
  void profileBoot(app);
}

/** Step 2 of log in: check the 6-digit email code for a new device or network. */
async function submitLoginVerify(app: App, form: HTMLFormElement): Promise<void> {
  const flow = app.ui.authFlow;
  const code = field(form, '#auth-code').replace(/\s+/g, '');
  flow.error = '';
  flow.message = '';
  if (!/^\d{6}$/.test(code)) {
    flow.error = 'Enter the 6 digits from your email.';
    app.render();
    return;
  }
  if (!isOnline()) {
    flow.error = 'You are offline. Connect to the internet to finish signing in.';
    app.render();
    return;
  }
  flow.busy = true;
  app.render();
  try {
    const data = await loginVerify(flow.challenge, code);
    app.ui.authFlow = { challenge: '', emailHint: '', message: '', error: '', busy: false, resetToken: '', resetChecked: true };
    setAuthDraft(null);
    await finishSignIn(app, data, 'login');
  } catch (error) {
    flow.error = errMsg(error);
    flow.busy = false;
    app.render();
    const input = document.getElementById('auth-code') as HTMLInputElement | null;
    input?.focus();
  }
}

/** Forgot password: ask for a reset link by email. */
async function submitAuthForgot(app: App, form: HTMLFormElement): Promise<void> {
  const flow = app.ui.authFlow;
  const email = field(form, '[name="email"]').trim();
  app.ui.authError = '';
  flow.message = '';
  if (!email || !email.includes('@')) {
    app.ui.authError = 'Enter the email address for your account.';
    app.render();
    return;
  }
  if (!isOnline()) {
    app.ui.authError = 'You are offline. Connect to the internet to reset your password.';
    app.render();
    return;
  }
  setAuthDraft({ name: '', email, password: '' });
  flow.busy = true;
  app.render();
  try {
    const res = await accountForgot(email);
    flow.message = res.message;
  } catch (error) {
    app.ui.authError = errMsg(error);
  }
  flow.busy = false;
  app.render();
}

/** Reset password: save the new password with an emailed link. */
async function submitAuthReset(app: App, form: HTMLFormElement): Promise<void> {
  const flow = app.ui.authFlow;
  const password = field(form, '[name="password"]');
  const confirm = field(form, '[name="confirm"]');
  app.ui.authError = '';
  if (password.length < 8) {
    app.ui.authError = 'Use a password with at least 8 characters.';
    app.render();
    return;
  }
  if (password !== confirm) {
    app.ui.authError = 'The two passwords do not match.';
    app.render();
    return;
  }
  if (!isOnline()) {
    app.ui.authError = 'You are offline. Connect to the internet to reset your password.';
    app.render();
    return;
  }
  flow.busy = true;
  app.render();
  try {
    await accountReset(flow.resetToken, password);
    app.ui.authMode = 'login';
    app.ui.authFlow = { challenge: '', emailHint: '', message: 'Your password is changed. Log in with your new password.', error: '', busy: false, resetToken: '', resetChecked: true };
    app.ui.authError = '';
    // A reset closes every session, including this browser's. Drop the local copy of the
    // account so the log-in screen shows at once instead of a stale home page.
    if (app.ui.account) {
      clearAccountCache();
      app.ui.account = null;
      app.ui.authGate = true;
      resetAccountPanels(app);
    }
  } catch (error) {
    app.ui.authError = errMsg(error);
    flow.busy = false;
  }
  app.render();
}

async function changeCloudSync(app: App, enabled: boolean): Promise<void> {
  const account = app.ui.account;
  if (!account) return;
  if (!isOnline()) {
    app.toast('Connect to the internet to change cloud sync.', 'info');
    app.render();
    return;
  }
  if (!enabled && !window.confirm('Turn off cloud sync? The copy stored on the server is deleted. Your work stays on this device and you can turn sync on again later.')) {
    app.render();
    return;
  }
  try {
    const res = await accountSyncSettings(enabled);
    app.ui.account = { ...account, settings: { cloud_sync: res.cloud_sync } };
    saveAccountCache(app.ui.account);
    const meta = getCloudMeta();
    if (enabled) {
      saveCloudMeta({ ...meta, code: account.code, connected: true, cursor: 0, lastSyncAt: null });
      app.ui.syncDraft.code = account.code;
      app.ui.cloudStatus = 'offline';
      app.ui.cloudMessage = '';
      app.toast('Cloud sync is on. Saving your work to your account…', 'info');
      await app.syncCloud(false);
    } else {
      clearPendingRestore();
      saveCloudMeta({ ...meta, code: account.code, connected: false, cursor: 0, lastSyncAt: null });
      app.ui.cloudStatus = 'offline';
      app.ui.cloudMessage = '';
      app.toast('Cloud sync is off. The server copy is deleted; your work stays on this device.', 'success');
    }
    app.render();
  } catch (error) {
    app.toast(errMsg(error), 'error');
    app.render();
  }
}

function downloadFullBackup(app: App): void {
  try {
    const backup = buildFullBackup({ workspaceJson: stateJson(), version: app.version, account: app.ui.account });
    const stamp = new Date().toISOString().slice(0, 10);
    downloadFile(`keystone-backup-${stamp}.json`, JSON.stringify(backup), 'application/json');
    app.toast('Backup downloaded. Keep it somewhere safe.', 'success');
  } catch (error) {
    app.toast(`Could not create the backup: ${errMsg(error)}`, 'error');
  }
}

/** Admin only: test the server AI provider (no own key) from the Admin panel. */
async function testServerAiConnection(app: App): Promise<void> {
  if (!app.ui.account?.is_admin) return;
  if (!isOnline()) {
    app.ui.aiServerTest = { loading: false, ok: false, message: 'You are offline. AI works again when you reconnect.' };
    app.render();
    return;
  }
  app.ui.aiServerTest = { loading: true, ok: null, message: 'Testing the server AI connection…' };
  app.render();
  try {
    const res = await apiFetch('/api/ai/chat', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ messages: [{ role: 'user', content: 'Reply with exactly one word: ready' }], stream: false }),
    });
    const data = (await res.json().catch(() => ({}))) as { content?: string; message?: string };
    if (!res.ok) throw new Error(data.message || 'The server AI test failed.');
    const first = String(data.content || '').trim().split(/\s+/).slice(0, 6).join(' ').slice(0, 50);
    const provider = app.serverInfo?.ai_provider || 'AI';
    const model = app.serverInfo?.ai_model ? ` (${app.serverInfo.ai_model})` : '';
    app.ui.aiServerTest = {
      loading: false,
      ok: true,
      message: `Connected — ${provider}${model} replied${first ? `: “${first}”` : ''}. Your tutor, card generator and explanations are ready.`,
    };
    app.toast('Server AI connection works.', 'success');
  } catch (error) {
    app.ui.aiServerTest = { loading: false, ok: false, message: errMsg(error) };
    app.toast('Server AI connection test failed.', 'error');
  }
  app.render();
}

function ownKeyForTest(): OwnAiKey {
  const saved = loadOwnAiKey();
  const value = (id: string) => (document.getElementById(id) as HTMLInputElement | null)?.value.trim() || '';
  const base = value('ai-own-base') || saved.base_url;
  const model = value('ai-own-model') || saved.model;
  const key = value('ai-own-key') || saved.api_key;
  const providerEl = document.getElementById('ai-own-provider') as HTMLSelectElement | null;
  return { enabled: true, provider: providerEl?.value || saved.provider, base_url: base, model, api_key: key };
}

/** Test the student's own AI API key from Settings → AI. Never calls the Keystone server AI. */
async function testAiConnection(app: App): Promise<void> {
  if (!isOnline()) {
    app.ui.aiTest = { loading: false, ok: false, message: 'You are offline. AI works again when you reconnect.' };
    app.render();
    return;
  }
  const own = ownKeyForTest();
  if (!own.base_url || !own.model || !own.api_key) {
    app.ui.aiTest = { loading: false, ok: false, message: 'Add your API key, base URL and model first, then press Test.' };
    app.render();
    return;
  }
  if (!/^https:\/\//i.test(own.base_url)) {
    app.ui.aiTest = { loading: false, ok: false, message: 'Your base URL must start with https://.' };
    app.render();
    return;
  }
  app.ui.aiTest = { loading: true, ok: null, message: 'Testing your API key…' };
  app.render();
  try {
    const reply = await testOwnAiKey(own);
    const first = reply.trim().split(/\s+/).slice(0, 6).join(' ').slice(0, 50);
    app.ui.aiTest = {
      loading: false,
      ok: true,
      message: `Connected — ${own.model} replied${first ? `: “${first}”` : ''}. Your tutor, card generator and explanations are ready.`,
    };
    app.toast('Your AI key works.', 'success');
  } catch (error) {
    app.ui.aiTest = { loading: false, ok: false, message: errMsg(error) };
    app.toast('AI connection test failed.', 'error');
  }
  app.render();
}

function handoffExport(app: App): void {
  try {
    const res = command<{ content: string; count: number; filename: string }>('bundle_export');
    downloadFile(res.data.filename, res.data.content, 'application/json');
    const message = `Handoff file “${res.data.filename}” created with ${plural(res.data.count, 'record')}. Move it to your other device, then choose Receive changes there.`;
    app.ui.handoffMessage = message;
    app.toast('Handoff file created.', 'success');
    if (app.ui.modal === 'sync') app.render();
  } catch (error) {
    app.toast(errMsg(error), 'error');
  }
}

async function processHandoffFile(app: App, file: File): Promise<void> {
  try {
    const content = await file.text();
    const hadProfile = Boolean(app.ws.profile);
    const res = command<{ summary: MergeSummary }>('bundle_import', { content });
    app.applyState(res.state);
    app.refreshAnalytics();
    const s = res.data.summary;
    const restored = !hadProfile && Boolean(app.ws.profile);
    const summary = `${plural(s.applied, 'change')} applied from ${plural(s.received, 'record')}${s.ignored ? `, ${s.ignored} already newer here` : ''}.`;
    const message = restored ? `Workspace restored from “${file.name}”: ${summary}` : `Handoff merged: ${summary}`;
    if (restored) {
      // A fresh device received a whole workspace offline: skip onboarding and open the desk.
      app.ui.onboarding = null;
      app.ui.modal = null;
      app.ensureNoteDraft(null, true);
      app.ui.route = 'home';
      try { history.replaceState(null, '', '#/home'); } catch { /* ignore */ }
      app.persistUi();
    } else if (app.ui.notes.draft && !app.ui.notes.draft.dirty) {
      app.ensureNoteDraft(app.ui.notes.draft.id, true);
    }
    app.ui.handoffMessage = message;
    app.scheduleCloudSync();
    app.toast(message, 'success');
    app.render();
  } catch (error) {
    const message = `Could not open that handoff file: ${errMsg(error)}`;
    app.ui.handoffMessage = message;
    app.toast(message, 'error');
    app.render();
  }
}

// ============================================================================
// Obsidian vault
// ============================================================================

async function vaultApplyResult(app: App, res: VaultSyncResult, native: boolean): Promise<void> {
  app.syncWsFromEngine();
  app.refreshAnalytics();
  if (app.ui.notes.draft && !app.ui.notes.draft.dirty) app.ensureNoteDraft(app.ui.notes.draft.id, true);
  else if (!app.ui.notes.draft) app.ensureNoteDraft();
  const message = vaultResultMessage(res.plan, res.name);
  app.ui.vaultResult = { mode: native ? 'native' : 'folder', name: res.name, plan: res.plan, message };
  app.scheduleCloudSync();
  app.toast(message, 'success');
  app.render();
}

function vaultFailure(app: App, error: unknown, native: boolean): void {
  const message = errMsg(error);
  app.ui.vaultResult = { mode: native ? 'native' : 'folder', message: `Vault sync failed: ${message}`, error: true };
  app.toast(message, 'error');
  app.render();
}

async function vaultConnect(app: App): Promise<void> {
  app.flushNoteSave();
  const native = isTauri() && !isMobileShell();
  try {
    // Use the remembered folder first. Only ask for a folder when there is none yet.
    const res = native ? await syncNativeVault() : (await syncBrowserVault()) ?? (await connectBrowserVault());
    if (!res) return;
    await vaultApplyResult(app, res, native);
  } catch (error) {
    vaultFailure(app, error, native);
  }
}

async function vaultChange(app: App): Promise<void> {
  app.flushNoteSave();
  const native = isTauri() && !isMobileShell();
  try {
    const res = native ? await connectNativeVault() : await connectBrowserVault();
    if (!res) return;
    await vaultApplyResult(app, res, native);
  } catch (error) {
    vaultFailure(app, error, native);
  }
}

async function vaultPreview(app: App): Promise<void> {
  const native = isTauri() && !isMobileShell();
  try {
    const res = native ? await previewNativeVault() : await previewBrowserVault();
    if (!res) return;
    const message = `Preview only — nothing has changed yet. ${vaultResultMessage(res.plan, res.name)}`;
    app.ui.vaultResult = { mode: native ? 'native' : 'folder', name: res.name, plan: res.plan, message };
    app.render();
  } catch (error) {
    vaultFailure(app, error, native);
  }
}

async function refreshOfflineCache(app: App): Promise<void> {
  if (isTauri()) {
    app.toast('The desktop and mobile apps keep every file on your device, so offline mode is always ready.', 'success');
    return;
  }
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (!reg) {
      app.toast('Offline files are not active in this copy. Open the installed app or reload on HTTPS to switch them on.', 'info');
      return;
    }
    await reg.update();
    app.toast(reg.waiting ? 'A new offline copy is ready — reload Keystone to use it.' : 'Offline files are up to date. Keystone opens without a connection.', 'success');
  } catch {
    app.toast('Could not check the offline files. Reload the page and try again.', 'error');
  }
}

async function vaultDisconnect(app: App): Promise<void> {
  try {
    await forgetVault();
    app.ui.vaultResult = null;
    app.toast('Vault folder disconnected. Your vault files stay where they are.', 'info');
    app.render();
  } catch (error) {
    app.toast(errMsg(error), 'error');
  }
}

function vaultOpenOwnTab(): void {
  try {
    const url = new URL(window.location.href);
    url.searchParams.set('open', 'vault');
    url.hash = '#/notes';
    window.open(url.toString(), '_blank', 'noopener');
  } catch {
    window.open(window.location.href, '_blank', 'noopener');
  }
}

async function processVaultPicked(app: App, files: FileList | File[] | null): Promise<void> {
  if (!files || files.length === 0) return;
  app.flushNoteSave();
  try {
    const picked = await readPickedMarkdown(files);
    if (picked.length === 0) {
      app.toast('No Markdown (.md) files were found in that selection.', 'info');
      return;
    }
    const plan = importVaultFiles(picked);
    app.syncWsFromEngine();
    app.refreshAnalytics();
    app.ensureNoteDraft(app.ui.notes.draft?.id || undefined, true);
    const message = `Read ${plural(picked.length, 'Markdown file')}: ${plural(plan.imported.length, 'note')} imported or updated${plan.unchanged ? `, ${plan.unchanged} already in sync` : ''}. Picked files are read-only here — they were not changed.`;
    // A read-only picked import cannot write to or delete files, so don't show vault-write stats for it.
    const displayPlan = { ...plan, exported: [], remove_paths: [] };
    app.ui.vaultResult = { mode: 'import', name: `${plural(picked.length, 'file')} picked`, plan: displayPlan, message };
    app.scheduleCloudSync();
    app.toast(`Imported ${plural(plan.imported.length, 'note')} from Markdown.`, 'success');
    app.render();
  } catch (error) {
    const message = errMsg(error);
    app.ui.vaultResult = { mode: 'import', message: `Import failed: ${message}`, error: true };
    app.toast(message, 'error');
    app.render();
  }
}

function vaultExport(app: App): void {
  app.flushNoteSave();
  try {
    const count = exportVaultZip();
    const message = `Exported ${plural(count, 'note')} as an Obsidian-ready .zip. Unzip it into your Obsidian vault — folders, frontmatter, tags and wikilinks are ready.`;
    app.ui.vaultResult = { mode: 'export', message };
    app.toast(`Exported ${plural(count, 'note')} as Markdown.`, 'success');
    app.render();
  } catch (error) {
    const message = `Export failed: ${errMsg(error)}`;
    app.ui.vaultResult = { mode: 'export', message, error: true };
    app.toast(message, 'error');
    app.render();
  }
}

// ============================================================================
// Settings / data
// ============================================================================


async function submitDailyGoal(app: App, form: HTMLFormElement): Promise<void> {
  const goal = Number(field(form, '[name="goal"]'));
  try {
    const res = command<{ goal: number }>('set_daily_goal', { goal });
    app.applyState(res.state);
    app.refreshAnalytics();
    app.scheduleCloudSync();
    app.toast(`Daily goal set to ${plural(res.data.goal, 'card')}.`, 'success');
    app.render();
  } catch (error) {
    app.toast(errMsg(error), 'error');
  }
}

const UPDATE_DISMISSED_KEY = 'keystone.update.dismissed';
const UPDATE_CHECKED_KEY = 'keystone.update.checkedAt';

/** Ask the Keystone server (or GitHub) for a newer Android build and offer it. */
export async function checkAppUpdate(app: App, options: { manual?: boolean } = {}): Promise<void> {
  if (!isAppShell()) return;
  if (app.ui.appUpdate.checking || app.ui.appUpdate.installing) return;
  app.ui.appUpdate.checking = true;
  app.ui.appUpdate.error = '';
  if (options.manual) {
    app.ui.appUpdate.message = '';
    app.render();
  }
  try {
    const info = await fetchAppUpdate(app.version);
    const available = Boolean(info.available && isNewerVersion(info.latest_version, app.version));
    const checkedAt = Date.now();
    app.ui.appUpdate = {
      ...app.ui.appUpdate,
      checking: false,
      installing: false,
      available,
      latestVersion: info.latest_version,
      url: info.url,
      size: info.size || 0,
      message: available ? '' : `You are running the newest Keystone app (v${app.version}).`,
      error: '',
      lastCheckedAt: checkedAt,
    };
    try { localStorage.setItem(UPDATE_CHECKED_KEY, String(checkedAt)); } catch { /* ignore */ }
    if (available) {
      // Also record a notification once per version, so the bell and native tray show it.
      void notifyUpdateAvailable(app, info.latest_version);
      const dismissed = app.ui.appUpdate.dismissedVersion === info.latest_version;
      const canOpen = app.ui.modal === null || app.ui.modal === 'app-update' || app.ui.modal === 'settings';
      if (!dismissed && canOpen && !app.ui.onboarding) {
        app.ui.modal = 'app-update';
        app.render();
        return;
      }
    }
    if (app.ui.modal === 'app-update' || app.ui.modal === 'settings') {
      if (!app.isTyping()) app.render();
    }
  } catch (error) {
    const raw = errMsg(error);
    const network = /failed to fetch|networkerror|load failed|network request failed|abort/i.test(raw) || /Could not reach/i.test(raw);
    app.ui.appUpdate = {
      ...app.ui.appUpdate,
      checking: false,
      available: false,
      message: '',
      error: !isOnline()
        ? 'You are offline. Keystone checks for app updates when you reconnect.'
        : network
          ? 'Could not check for app updates. Check your connection and try again.'
          : raw,
    };
    if (options.manual || app.ui.modal === 'settings' || app.ui.modal === 'app-update') {
      if (!app.isTyping()) app.render();
    }
  }
}

/** Background check when the app starts or returns to the foreground (at most every 30 minutes). */
export async function maybeAutoCheckAppUpdate(app: App): Promise<void> {
  if (!isAppShell() || !isOnline()) return;
  if (!app.ui || !app.ws.profile || app.ui.onboarding || app.ui.authGate) return;
  if (app.ui.appUpdate.checking || app.ui.appUpdate.installing) return;
  let last = 0;
  try { last = Number(localStorage.getItem(UPDATE_CHECKED_KEY) || 0); } catch { /* ignore */ }
  if (Number.isFinite(last) && Date.now() - last < 30 * 60 * 1000) return;
  await checkAppUpdate(app);
}

/** Download the newest APK in the Android shell and open the system installer. */
async function installAppUpdate(app: App): Promise<void> {
  const upd = app.ui.appUpdate;
  if (upd.installing) return;
  if (!upd.url) {
    app.toast('No update link is available. Check for an update again.', 'error');
    return;
  }
  upd.installing = true;
  upd.error = '';
  upd.message = 'Downloading the new Keystone app…';
  app.render();
  try {
    if (!isAppShell()) throw new Error('Open the Keystone app to install an update.');
    await installNativeUpdate(upd.url);
    upd.installing = false;
    upd.message = isMobileShell()
      ? 'The Android installer opened. Tap Install to finish.'
      : 'Keystone is installing the update in the background. The app closes and opens again by itself when the new version is ready.';
    app.render();
  } catch (error) {
    upd.installing = false;
    upd.message = '';
    upd.error = errMsg(error);
    app.render();
  }
}

async function checkUpdates(app: App): Promise<void> {
  app.ui.updateCheck = { loading: true, message: 'Checking the Keystone server…', ok: null };
  app.render();
  const info = await fetchServerInfo();
  app.serverInfo = info;
  if (isAppShell()) {
    await checkAppUpdate(app, { manual: true });
    const upd = app.ui.appUpdate;
    if (upd.available) {
      app.ui.updateCheck = {
        loading: false,
        ok: true,
        message: `A new Keystone app is ready: v${upd.latestVersion} (you have v${app.version}). Press Update app to install it.`,
      };
    } else if (upd.error) {
      app.ui.updateCheck = { loading: false, ok: false, message: upd.error };
    } else if (info) {
      const aligned = info.version === app.version;
      app.ui.updateCheck = {
        loading: false,
        ok: true,
        message: aligned
          ? `You are running Keystone v${app.version} and the server is healthy. You are up to date.`
          : `The app is running v${app.version} but the server reports v${info.version}. Press Update app when a newer build is offered.`,
      };
    } else {
      app.ui.updateCheck = {
        loading: false,
        ok: false,
        message: upd.message || 'Could not reach the Keystone server. Check your connection and try again.',
      };
    }
    app.render();
    return;
  }
  if (info) {
    const aligned = info.version === app.version;
    app.ui.updateCheck = {
      loading: false,
      ok: true,
      message: aligned
        ? `You are running Keystone v${app.version} and the server is healthy. You are up to date.`
                  : `The app is running v${app.version} but the server reports v${info.version}. Reload this page to get the newest app version.`,
    };
  } else {
    app.ui.updateCheck = {
      loading: false,
      ok: false,
      message: 'Could not reach /api/health. The server may be stopped, or this is a static build. Try again in a moment.',
    };
  }
  app.render();
}

// ----------------------------- admin server update -----------------------------

/** True when Server admin can call the server: only the signed-in server admin account. */
function serverAdminReady(app: App): boolean {
  return Boolean(app.ui.account?.is_admin);
}

/** Compare the server checkout with GitHub and show the result. */
async function checkServerAdmin(app: App): Promise<void> {
  const admin = app.ui.serverAdmin;
  if (!serverAdminReady(app)) {
    admin.message = 'Sign in as the server admin account to update the server.';
    admin.ok = false;
    if (app.ui.modal === 'settings') app.render();
    return;
  }
  admin.loading = true;
  admin.message = '';
  admin.ok = null;
  if (app.ui.modal === 'settings') app.render();
  try {
    const status = await fetchServerUpdateStatus();
    admin.status = status;
    admin.loading = false;
    admin.ok = true;
    admin.message = '';
  } catch (error) {
    admin.loading = false;
    admin.ok = false;
    admin.message = errMsg(error);
  }
  if (app.ui.modal === 'settings') app.render();
}

/** Start the server update, then wait for the server to restart on a new version. */
async function startServerAdminUpdate(app: App): Promise<void> {
  const admin = app.ui.serverAdmin;
  if (!serverAdminReady(app)) {
    admin.message = 'Sign in as the server admin account to update the server.';
    admin.ok = false;
    if (app.ui.modal === 'settings') app.render();
    return;
  }
  if (admin.updating) return;
  if (!window.confirm('Update the server now? Keystone will pull the newest code from GitHub, back up the database, rebuild and restart. The site is offline for a minute or two.')) return;
  admin.loading = true;
  admin.message = 'Checking the server folder…';
  admin.ok = null;
  if (app.ui.modal === 'settings') app.render();
  let started = false;
  try {
    const reply = await startServerUpdate();
    started = reply.started;
    admin.loading = false;
    admin.message = reply.message || (started ? 'The server is updating…' : 'The server is already up to date.');
    admin.ok = started ? true : null;
  } catch (error) {
    admin.loading = false;
    admin.ok = false;
    admin.message = errMsg(error);
    if (app.ui.modal === 'settings') app.render();
    return;
  }
  if (app.ui.modal === 'settings') app.render();
  if (!started) return;
  admin.updating = true;
  const oldVersion = app.serverInfo?.version || app.version;
  await pollServerAdminUpdate(app, oldVersion);
}

async function pollServerAdminUpdate(app: App, oldVersion: string): Promise<void> {
  const admin = app.ui.serverAdmin;
  let downSeen = false;
  let sameUpPolls = 0;
  for (let i = 0; i < 180; i += 1) {
    await new Promise((resolve) => window.setTimeout(resolve, 2000));
    if (!admin.updating) return;
    const info = await fetchServerInfo();
    if (!info) {
      downSeen = true;
      if (admin.message !== 'The server is restarting…') {
        admin.message = 'The server is restarting…';
        if (app.ui.modal === 'settings') app.render();
      }
      continue;
    }
    if (info.version !== oldVersion) {
      admin.updating = false;
      admin.status = null;
      admin.ok = true;
      admin.message = `The server is now running v${info.version}. Reloading the page…`;
      if (app.ui.modal === 'settings') app.render();
      window.setTimeout(() => window.location.reload(), 1200);
      return;
    }
    if (downSeen) {
      sameUpPolls += 1;
      try {
        admin.status = await fetchServerUpdateStatus();
      } catch { /* keep the previous status */ }
      if (sameUpPolls >= 3) {
        admin.updating = false;
        admin.ok = false;
        admin.message = 'The server is back on the old version. The update did not finish. Read the update log below, then try again.';
        if (app.ui.modal === 'settings') app.render();
        return;
      }
      if (app.ui.modal === 'settings') app.render();
    } else {
      // The old server is still running: refresh the update log while it rebuilds.
      // When the update script ends without stopping the server, report it at once.
      let ended = false;
      if (i % 2 === 1) {
        try {
          const status = await fetchServerUpdateStatus();
          admin.status = status;
          if (!status.updating) ended = true;
        } catch { /* ignore */ }
      }
      if (ended) {
        admin.updating = false;
        admin.ok = false;
        admin.message = 'The update did not finish. The server is still on the old version. Read the update log below, then try again.';
        if (app.ui.modal === 'settings') app.render();
        return;
      }
      if (app.ui.modal === 'settings' && i % 3 === 2) app.render();
    }
  }
  admin.updating = false;
  admin.ok = false;
  admin.message = 'The server did not come back in time. Check the server and the update log, then try again.';
  if (app.ui.modal === 'settings') app.render();
}

async function processBackupRestore(app: App, file: File): Promise<void> {
  try {
    const parsed = parseBackup(await file.text());
    const signedIn = app.ui.account;
    const cloudOnNow = Boolean(signedIn && signedIn.settings.cloud_sync);
    const backupEmail = parsed.kind === 'full' ? parsed.accountEmail : null;
    if (signedIn && cloudOnNow && backupEmail && backupEmail.toLowerCase() !== signedIn.user.email.toLowerCase()) {
      throw new Error(`This backup belongs to ${backupEmail}. Sign out first, then restore it on this device.`);
    }
    if (app.ws.profile) createLocalBackup('Before restoring a backup');
    let ws: Workspace;
    let records: SyncRecord[] | null = null;
    let accountEmail: string | null = null;
    if (parsed.kind === 'full') {
      ws = replaceEngineFromJson(JSON.stringify(parsed.workspace));
      restoreDeviceExtras(parsed.device);
      records = parsed.records.length > 0 ? parsed.records : null;
      accountEmail = parsed.accountEmail;
    } else if (parsed.kind === 'account') {
      ws = replaceWorkspaceFromRecords(parsed.records);
      records = parsed.records;
    } else {
      ws = replaceEngineFromJson(JSON.stringify(parsed.workspace));
    }
    app.ws = ws;
    invalidateDocs();
    applyTheme();
    // Put the backed-up profile (picture, bio, tags, badges, privacy switches) back in place.
    // saveLocalProfile marks it pending, so a signed-in account is updated online or on reconnect.
    if (parsed.kind === 'full' && parsed.profile) {
      const p = parsed.profile;
      saveLocalProfile(app, {
        bio: typeof p.bio === 'string' ? p.bio : '',
        avatar: typeof p.avatar === 'string' ? p.avatar : '',
        tags: Array.isArray(p.tags) ? p.tags.slice(0, 5) : [],
        badges: Array.isArray(p.badges) ? p.badges.slice(0, 40) : [],
        show_badges: p.show_badges !== false,
        share_study_time: p.share_study_time !== false,
        allow_friends: p.allow_friends !== false,
        private_profile: p.private_profile === true,
      });
    }
    app.ui.importErrorSettings = '';
    app.ui.notes.draft = null;
    app.ui.notes.selectedId = null;
    app.ui.notes.tagFilter = '';
    app.ui.notes.search = '';
    app.refreshAnalytics();
    if (!ws.profile) {
      app.ui.onboarding = profileToDraft(null, false);
      app.focusAfter = '#ob-name';
      app.toast('Backup loaded — finish setup to use this workspace.', 'info');
      app.render();
      return;
    }
    app.ensureNoteDraft(null, true);
    // A restored backup with a profile is a ready desk: leave onboarding and the welcome gate.
    app.ui.onboarding = null;
    app.ui.authGate = false;
    app.ui.modal = null;
    app.ui.route = 'home';
    setHash('home');
    app.persistUi();
    const account = app.ui.account;
    const cloudOn = Boolean(account && account.settings.cloud_sync);
    if (records && account && cloudOn) {
      if (isOnline()) {
        try {
          await accountRestoreCloud(records);
          clearPendingRestore();
          saveCloudMeta({ ...getCloudMeta(), code: account.code, connected: true, cursor: 0, lastSyncAt: Date.now() });
          app.toast('Backup restored on this device and in your account.', 'success');
        } catch (error) {
          savePendingRestore(accountEmail, records);
          app.toast(`Backup restored on this device. The account copy could not be updated yet (${errMsg(error)}); it will retry when you sync.`, 'info');
        }
      } else {
        savePendingRestore(accountEmail, records);
        app.toast('Backup restored on this device. It will update your account copy when you are back online.', 'info');
      }
    } else if (account && cloudOn) {
      app.toast('Backup restored on this device. Your account copy was not changed (this backup has no sync history).', 'info');
    } else {
      app.toast('Backup restored on this device.', 'success');
    }
    app.render();
  } catch (error) {
    const message = errMsg(error);
    app.ui.importErrorSettings = message;
    app.toast(`Restore failed: ${message}`, 'error');
    app.render();
  }
}

async function performReset(app: App): Promise<void> {
  if (app.ws.profile) createLocalBackup('Before resetting this device');
  try {
    await forgetVault();
  } catch {
    /* the folder connection is best-effort; workspace data is still cleared below */
  }
  // Wipe the native autosave file (Windows/Android apps), the workspace and every local
  // mirror (timetable, revision plan, Pomodoro log, practice data, prefs) so nothing can
  // come back on the next start.
  await clearNativeStorage();
  clearDeviceWorkspace();
  try {
    history.replaceState(null, '', window.location.pathname);
  } catch {
    /* ignore */
  }
  window.location.reload();
}

// ============================================================================
// Form submission dispatcher
// ============================================================================

export async function handleForm(app: App, form: HTMLFormElement): Promise<void> {
  const name = form.dataset.form || '';
  try {
    if (await handleProfileForm(app, form)) return;
    if (await handleAccountForm(app, form)) return;
    if (await handleCustomForm(app, form)) return;
    if (await handleResearchForm(app, form)) return;
    switch (name) {
      case 'onboarding': await submitOnboarding(app, form); break;
      case 'quick-task': await submitQuickTask(app, form); break;
      case 'task-quick': await submitTaskQuick(app, form); break;
      case 'brain-dump': await submitBrainDump(app, form); break;
      case 'task-editor': await submitTaskEditor(app, form); break;
      case 'task-list-editor': await submitTaskListEditor(app, form); break;
      case 'card-editor': await submitCardEditor(app, form); break;
      case 'deck-editor': await submitDeckEditor(app, form); break;
      case 'import-tsv': await submitImportTsv(app, form); break;
      case 'ai-cards-generate': await submitAiCards(app, form); break;
      case 'tutor': {
        const text = field(form, '#tutor-input') || app.ui.tutor.input;
        await sendTutorMessage(app, text);
        break;
      }
      case 'ai-quiz': {
        if (examWeekPaused(app)) break;
        const fd = new FormData(form);
        const subjectId = String(fd.get('subjectId') || '');
        const count = Math.max(1, Math.min(10, Number(fd.get('count')) || 5));
        app.ui.quiz = {
          ...app.ui.quiz, phase: 'setup', subjectId, topic: '', count, difficulty: 'mixed',
          questions: [], results: [], index: 0, answer: '', hintShown: false, error: '', ownKey: false,
        };
        app.go('quiz');
        await startAiQuiz(app);
        break;
      }
      case 'quiz-setup': {
        if (examWeekPaused(app)) break;
        const fd = new FormData(form);
        const quiz = app.ui.quiz;
        quiz.subjectId = String(fd.get('subjectId') || '');
        quiz.topic = String(fd.get('topic') || '').trim().slice(0, 120);
        quiz.count = Math.max(1, Math.min(10, Number(fd.get('count')) || 5));
        const diff = String(fd.get('difficulty') || 'mixed');
        quiz.difficulty = diff === 'foundation' || diff === 'higher' ? diff : 'mixed';
        await startAiQuiz(app);
        break;
      }
      case 'quiz-answer': {
        const fd = new FormData(form);
        await submitAiQuizAnswer(app, String(fd.get('answer') || ''));
        break;
      }
      case 'account-auth': await submitAccountAuth(app, form); break;
      case 'auth-verify': await submitLoginVerify(app, form); break;
      case 'auth-forgot': await submitAuthForgot(app, form); break;
      case 'auth-reset': await submitAuthReset(app, form); break;
      case 'daily-goal': await submitDailyGoal(app, form); break;
      default:
        console.warn('Unhandled form', name);
    }
  } catch (error) {
    console.error(error);
    app.toast(errMsg(error), 'error');
  }
}

// ============================================================================
// Input handling
// ============================================================================

export function handleInput(app: App, el: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement): void {
  const target = el as HTMLInputElement;
  if (handleProfileInput(app, el)) return;
  if (handleResearchInput(app, el)) return;
  const ob = target.dataset.ob;
  if (ob !== undefined && target.type !== 'checkbox') {
    const d = app.ui.onboarding;
    if (!d) return;
    if (ob === 'name') d.name = target.value;
    else if (ob === 'year_group') {
      d.year_group = target.value.trim() || 'Year 11';
      // Keep the selected state of year chips in sync when clearing the custom field.
      if (target.value.trim()) document.querySelectorAll('.chip-row .choice-chip').forEach((c) => c.classList.remove('is-selected'));
    } else if (ob === 'exam_date') d.exam_date = target.value;
    else if (ob === 'search') {
      d.search = target.value;
      app.focusAfter = '#ob-option-search';
      app.render();
    }
    return;
  }

  const noteField = target.dataset.noteField;
  if (noteField) {
    onNoteFieldInput(app, noteField, target.value);
    return;
  }

  const syncField = target.dataset.syncField as keyof SyncDraft | undefined;
  if (syncField) {
    (app.ui.syncDraft as unknown as Record<string, string | boolean>)[syncField] = target.value;
    return;
  }

  const inputKind = target.dataset.input;
  if (inputKind) {
    switch (inputKind) {
      case 'subject-search':
        app.ui.subjectSearch = target.value;
        app.focusAfter = '#subject-search';
        app.render();
        break;
      case 'recall-search':
        app.ui.recallSearch = target.value;
        app.ui.recallLimit = 20;
        app.focusAfter = '#recall-search';
        app.render();
        break;
      case 'note-search':
        app.ui.notes.search = target.value;
        app.refreshNoteListDom();
        updateNoteListCount(app);
        break;
      case 'task-week':
        if (app.ui.taskDraft) app.ui.taskDraft.week = target.value;
        updateTaskWeekPreview(target.closest('form') as HTMLFormElement | null);
        break;
      case 'tutor-input': {
        app.ui.tutor.input = target.value;
        target.style.height = 'auto';
        target.style.height = `${Math.min(target.scrollHeight, 170)}px`;
        break;
      }
      case 'palette-query': {
        app.ui.paletteQuery = target.value;
        const results = document.getElementById('palette-results');
        if (results) {
          results.innerHTML = renderPaletteResultsHtml(app);
          results.scrollTop = 0;
          mountIcons();
        }
        break;
      }
      default:
        break;
    }
    return;
  }

  if (target.id === 'import-tsv-text') {
    app.ui.importText = target.value;
    return;
  }
}

// ============================================================================
// Change handling
// ============================================================================

export async function handleChange(app: App, el: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement): Promise<void> {
  const target = el as HTMLInputElement;
  try {
    if (target.id === 'profile-avatar-input') {
      const file = target.files?.[0];
      target.value = '';
      if (file) await handleAvatarFile(app, file);
      return;
    }
    if (await handleProfileChange(app, target)) return;
    if (await handleAccountChange(app, target)) return;
    if (handleCustomChange(app, target)) return;
    if (target.id === 'ob-timetable-input') {
      const file = target.files?.[0];
      target.value = '';
      if (file) await handleOnboardingTimetableFile(app, file);
      return;
    }
    const noteLevel = target.dataset.change || '';
    if (noteLevel === 'note-subject' || noteLevel === 'note-topic' || noteLevel === 'note-subtopic') {
      const d = app.ui.notes.draft;
      if (!d) return;
      const parts = parseNoteFolder(d.folder);
      if (noteLevel === 'note-subject') {
        parts.subject = target.value;
        parts.topic = '';
        parts.subtopic = '';
      } else if (noteLevel === 'note-topic') {
        parts.topic = target.value;
        parts.subtopic = '';
      } else {
        parts.subtopic = target.value;
      }
      onNoteFieldInput(app, 'folder', composeNoteFolder(parts));
      app.render();
      return;
    }
    // File pickers first (hidden inputs).
    if (target.id === 'handoff-file-input') {
      const file = target.files?.[0];
      target.value = '';
      if (file) await processHandoffFile(app, file);
      return;
    }
    if (target.id === 'vault-import-input' || target.id === 'vault-folder-input') {
      // Copy the live FileList before clearing the input, otherwise it empties before we read it.
      const files = target.files ? Array.from(target.files) : [];
      target.value = '';
      await processVaultPicked(app, files);
      return;
    }
    if (target.id === 'import-workspace-input' || target.id === 'ob-restore-input') {
      const file = target.files?.[0];
      target.value = '';
      if (file) await processBackupRestore(app, file);
      return;
    }
    if (target.id === 'import-tsv-file') {
      const file = target.files?.[0];
      target.value = '';
      if (file) {
        const text = await file.text();
        app.ui.importText = text;
        app.ui.importDeckId = field(target.form as HTMLFormElement, '#import-deck');
        app.ui.importError = '';
        app.render();
      }
      return;
    }

    const ob = target.dataset.ob;
    if (ob === 'english_lit' && target.type === 'checkbox') {
      const d = app.ui.onboarding;
      if (!d) return;
      d.english_lit = target.checked;
      const card = target.closest('.switch-card');
      card?.classList.toggle('is-selected', target.checked);
      card?.querySelector('.toggle')?.classList.toggle('is-on', target.checked);
      return;
    }

    const obRadio = target.dataset.obRadio;
    if (obRadio) {
      const d = app.ui.onboarding;
      if (!d) return;
      (d as unknown as Record<string, string>)[obRadio] = target.value;
      document.querySelectorAll(`input[name="${obRadio}"]`).forEach((radio) => {
        const input = radio as HTMLInputElement;
        input.closest('.choice-card')?.classList.toggle('is-selected', input.checked);
      });
      return;
    }

    if (target.dataset.cardType !== undefined) {
      const d = app.ui.cardDraft;
      if (!d) return;
      d.card_type = target.value === 'cloze' ? 'cloze' : 'basic';
      document.querySelectorAll('input[name="card_type"]').forEach((radio) => {
        const input = radio as HTMLInputElement;
        input.closest('.type-option')?.classList.toggle('is-selected', input.checked);
      });
      const cardErr = document.getElementById('card-form-error');
      if (cardErr) cardErr.hidden = true;
      const cloze = d.card_type === 'cloze';
      const frontLabel = document.getElementById('card-front-label');
      const backLabel = document.getElementById('card-back-label');
      const help = document.getElementById('card-type-help');
      const front = document.getElementById('card-front') as HTMLTextAreaElement | null;
      const back = document.getElementById('card-back') as HTMLTextAreaElement | null;
      if (frontLabel) frontLabel.textContent = cloze ? 'Front · sentence with a deletion' : 'Front · question or prompt';
      if (backLabel) backLabel.textContent = cloze ? 'Back · extra hint (optional)' : 'Back · answer';
      if (help) help.textContent = cloze ? 'Wrap each answer as {{c1::answer}}. Use c2, c3… for more deletions. The back becomes an optional hint.' : 'Ask one clear question. Short, specific prompts make recall easier.';
      if (front) front.placeholder = cloze ? 'e.g. The gas released in photosynthesis is {{c1::oxygen}}.' : 'e.g. What is the function of the mitochondria?';
      if (back) {
        back.placeholder = cloze ? 'Optional hint shown with the answer.' : 'A concise model answer — 1 to 3 sentences.';
        back.required = !cloze;
      }
      return;
    }

    if (target.dataset.priorityRadio !== undefined) {
      const d = app.ui.taskDraft;
      if (!d) return;
      d.priority = priorityValue(target.value);
      document.querySelectorAll('input[name="priority"]').forEach((radio) => {
        const input = radio as HTMLInputElement;
        input.closest('.priority-option')?.classList.toggle('is-selected', input.checked);
      });
      return;
    }

    if (target.dataset.taskKind !== undefined) {
      const d = app.ui.taskDraft;
      if (!d) return;
      const kind = target.value === 'homework' ? 'homework' : 'task';
      d.kind = kind;
      document.querySelectorAll('input[name="kind"]').forEach((radio) => {
        const input = radio as HTMLInputElement;
        input.closest('.type-option')?.classList.toggle('is-selected', input.checked);
      });
      const box = document.getElementById('task-homework-fields');
      if (box) box.hidden = kind !== 'homework';
      const listSel = document.getElementById('task-list') as HTMLSelectElement | null;
      if (kind === 'homework' && listSel) {
        const hw = loadTaskLists().find((l) => l.kind === 'homework');
        if (hw && (listSel.value === BRAIN_DUMP_LIST || !listSel.value)) {
          listSel.value = hw.id;
          d.list_id = hw.id;
        }
      }
      const form = target.closest('form') as HTMLFormElement | null;
      updateTaskWeekPreview(form);
      return;
    }

    if (target.dataset.listColor !== undefined) {
      const d = app.ui.taskListDraft;
      if (!d) return;
      d.color = target.value || TASK_LIST_COLORS[0];
      document.querySelectorAll('input[name="color"]').forEach((radio) => {
        const input = radio as HTMLInputElement;
        input.closest('.list-color-option')?.classList.toggle('is-selected', input.checked);
      });
      return;
    }

    const changeKind = target.dataset.change;
    switch (changeKind) {
      case 'sync-autosync':
        app.ui.syncDraft.autoSync = target.checked;
        saveCloudMeta({ ...getCloudMeta(), autoSync: target.checked });
        break;
      case 'cloud-sync':
        await changeCloudSync(app, target.checked);
        break;
      case 'sync-join-mode':
        if (target instanceof HTMLInputElement && target.checked) {
          app.ui.syncDraft.joinMode = target.value === 'merge' ? 'merge' : 'replace';
        }
        break;
      case 'recall-subject-filter':
        app.ui.recallSubject = target.value;
        app.ui.recallLimit = 20;
        app.render();
        break;
      case 'task-form-subject': {
        const form = target.closest('form[data-task-form]') as HTMLFormElement | null;
        const subSelect = form?.querySelector('select[name="subtopic_id"]') as HTMLSelectElement | null;
        if (subSelect) subSelect.innerHTML = subtopicSelectHtml(app, target.value, '');
        if (app.ui.taskDraft) app.ui.taskDraft.subject_id = target.value;
        break;
      }
      case 'task-form-list':
        if (app.ui.taskDraft) app.ui.taskDraft.list_id = target.value;
        break;
      case 'task-repeat':
        if (app.ui.taskDraft) app.ui.taskDraft.repeat_weekly = target.checked;
        updateTaskWeekPreview(target.closest('form') as HTMLFormElement | null);
        break;
      case 'task-subject-filter':
        app.ui.tasks.subject = target.value;
        app.render();
        break;
      case 'tutor-subject':
        app.ui.tutor.subjectId = target.value;
        app.render();
        break;
      default:
        break;
    }
  } catch (error) {
    console.error(error);
    app.toast(errMsg(error), 'error');
  }
}

// ============================================================================
// Keyboard handling
// ============================================================================

let gPressedAt = 0;

function isTypingTarget(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el || !el.tagName) return false;
  if (el.isContentEditable) return true;
  const tag = el.tagName;
  if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (tag === 'INPUT') {
    const type = (el as HTMLInputElement).type;
    return !['checkbox', 'radio', 'button', 'submit', 'range', 'color'].includes(type);
  }
  return false;
}

export function handleKeydown(app: App, event: KeyboardEvent): void {
  const key = event.key;
  const lower = key.toLowerCase();
  const mod = event.ctrlKey || event.metaKey;
  const target = event.target as HTMLElement | null;

  // The first-screen sign in has no shortcuts; normal typing and Tab work as usual.
  if (app.ui.authGate) return;

  // Keep keyboard focus inside an open dialog, overlay, side menu or the onboarding wizard.
  if (key === 'Tab') {
    const container = document.querySelector('.study-overlay, .side-menu, .modal, .palette, .onboarding') as HTMLElement | null;
    if (container) {
      const focusables = (Array.from(container.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')) as HTMLElement[])
        .filter((el) => !el.hidden && !el.closest('[hidden]') && el.getAttribute('aria-hidden') !== 'true');
      if (focusables.length === 0) {
        event.preventDefault();
      } else {
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement as HTMLElement | null;
        const idx = active ? focusables.indexOf(active) : -1;
        if (idx < 0) {
          event.preventDefault();
          (event.shiftKey ? last : first).focus();
        } else if (event.shiftKey && idx === 0) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && idx === focusables.length - 1) {
          event.preventDefault();
          first.focus();
        }
      }
    }
    return;
  }

  // Command palette toggle works everywhere outside onboarding.
  if (mod && lower === 'k') {
    if (app.ui.onboarding) return;
    event.preventDefault();
    if (app.ui.study) return;
    if (app.ui.modal === 'palette') app.closePalette();
    else app.openPalette();
    return;
  }
  if (mod || event.altKey) return;

  // Enter or Space on a rendered Markdown block opens it for editing.
  const blockEl = target?.closest?.('.md-block[data-index]') as HTMLElement | null;
  if (blockEl && (key === 'Enter' || key === ' ')) {
    event.preventDefault();
    const index = Number(blockEl.getAttribute('data-index'));
    if (Number.isFinite(index)) {
      startLiveBlock(app, index);
      app.focusAfter = `#note-block-${index}`;
      app.render();
    }
    return;
  }

  if (app.ui.tour) {
    // While the tour is open, Esc ends it. Other shortcuts wait until it closes.
    if (key === 'Escape') {
      event.preventDefault();
      app.ui.tour = null;
      app.render();
    }
    return;
  }

  if (app.ui.onboarding) {
    if (key === 'Escape' && app.ui.onboarding.editing) {
      event.preventDefault();
      app.ui.onboarding = null;
      app.render();
    }
    return;
  }

  // Study overlay keyboard controls.
  if (app.ui.study) {
    const s = app.ui.study;
    if (key === 'Escape') {
      event.preventDefault();
      app.ui.study = null;
      app.render();
      return;
    }
    if (!s.done) {
      const interactive = target && (target.tagName === 'BUTTON' || target.tagName === 'A' || isTypingTarget(target));
      const currentCard = s.queue[s.index];
      const currentChoice = currentCard ? choiceQuestion(currentCard) : null;
      if (!s.revealed && currentChoice && !isTypingTarget(target) && ['1', '2', '3', '4', '5', '6'].includes(key)) {
        const pick = Number(key) - 1;
        if (pick < currentChoice.options.length) {
          event.preventDefault();
          chooseStudy(app, pick);
          return;
        }
      }
      if (!s.revealed && !currentChoice && (key === ' ' || key === 'Enter') && !interactive && !s.done) {
        event.preventDefault();
        revealStudy(app);
        return;
      }
      if (s.revealed && ['1', '2', '3', '4'].includes(key)) {
        event.preventDefault();
        void rateStudy(app, Number(key));
        return;
      }
      if (lower === 'u' && s.logIds.length > 0) {
        event.preventDefault();
        void undoStudy(app);
        return;
      }
    }
    return;
  }

  // Palette navigation.
  if (app.ui.modal === 'palette') {
    if (key === 'Escape') {
      event.preventDefault();
      app.closePalette();
      return;
    }
    const items = Array.from(document.querySelectorAll('#palette-results .palette-item')) as HTMLElement[];
    if (key === 'ArrowDown' || key === 'ArrowUp') {
      if (items.length === 0) return;
      event.preventDefault();
      const current = items.indexOf(document.activeElement as HTMLElement);
      let next: number;
      if (key === 'ArrowDown') next = current < 0 ? 0 : (current + 1) % items.length;
      else next = current <= 0 ? items.length - 1 : current - 1;
      items[next].focus();
      items[next].scrollIntoView({ block: 'nearest' });
      return;
    }
    if (key === 'Enter') {
      const active = document.activeElement as HTMLElement | null;
      if (active && active.classList.contains('palette-item')) {
        // Native button activation handles the click.
        return;
      }
      if (items[0]) {
        event.preventDefault();
        items[0].click();
      }
      return;
    }
    return;
  }

  if (key === 'Escape') {
    if (app.ui.sideMenu) {
      event.preventDefault();
      app.ui.sideMenu = false;
      app.render();
      return;
    }
    if (app.ui.modal) {
      event.preventDefault();
      app.closeModal();
    }
    return;
  }

  if (isTypingTarget(target)) {
    // Enter sends in the tutor composer; Shift+Enter inserts a newline.
    if (app.ui.route === 'tutor' && target?.id === 'tutor-input' && key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      void sendTutorMessage(app, (target as HTMLTextAreaElement).value);
    }
    return;
  }
  if (!app.ws.profile) return;

  if (key === '?') {
    event.preventDefault();
    app.ui.modal = 'settings';
    app.ui.settingsTab = 'about';
    app.render();
    return;
  }

  const routeMap: Record<string, Route> = { h: 'home', s: 'subjects', r: 'recall', a: 'tutor', n: 'notes', t: 'tasks' };
  if (gPressedAt && Date.now() - gPressedAt < 900 && routeMap[lower]) {
    gPressedAt = 0;
    if (app.ui.modal) {
      app.ui.modal = null;
    }
    event.preventDefault();
    app.go(routeMap[lower]);
    return;
  }
  gPressedAt = lower === 'g' ? Date.now() : 0;
}
