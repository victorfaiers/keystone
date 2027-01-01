import {
  STORAGE, accountResetCheck, accountRestoreCloud, apiFetch, checkSignedIn, clearAccountCache, clearDeviceWorkspace, clearNativeStorage, command, ensureDailyLocalBackup, fetchServerInfo, fetchSocialMessages,
  getCloudMeta, hasAuthToken, initCore, isAbortError, isAiConfigured, isAppShell, isGuestMode, isNewerVersion, isOnline, isWorkspaceUntouched, loadAccountCache, markWorkspaceTouched,
  nativeInvoke, replaceWorkspaceFromRecords, resolveServerBase, saveAccountCache, saveAuthToken, saveCloudMeta, setConnectivity, setGuestMode, stateJson, isSyncUnreachable, syncTransport, workspaceIdFor,
} from './core';
import { clearPendingRestore, loadPendingRestore } from './backup';
import { invalidateDocs, setDocListener } from './syncDocs';
import { emptyAnalytics, activeDecks, activeNotes, examSprint, subjectIds, subjectInfo, taskBuckets } from './derive';
import { cardMatchesSubject } from './cardTopics';
import { mountIcons } from './icons';
import type {
  AccountPayload, AccountState, Analytics, Card, ChatMsg, MergeSummary, Note, NoteLinks, Profile, Route, ServerInfo, SocialMessage, Subject,
  SyncRecord, VaultPlan, Workspace,
} from './types';
import {
  brandMark, dateKey, esc, fmtRelative, generateSyncCode, greeting, icon, initials, loadJson, parseTags, plural, renderMarkdown, saveJson, todayKey, uid,
} from './ui';
import type { FocusState, NoteDraft, PomodoroMode, UIState } from './uistate';
import { profileToDraft } from './uistate';
import {
  browserCanPickFolder, getVaultInfo, hasBrowserVault, isMobileShell, isTauri, restoreBrowserVault,
  syncNativeVault, vaultResultMessage,
} from './vault';
import {
  checkAppUpdate, handleAction, handleChange, handleForm, handleInput, handleKeydown, maybeAutoCheckAppUpdate, sendTutorMessage,
} from './actions';
import { renderAppUpdateModal } from './views/update';
import { renderHome } from './views/home';
import { renderSubjects } from './views/subjects';
import { renderRecall } from './views/recall';
import { renderTutor } from './views/tutor';
import { renderCoach } from './views/coach';
import { clearLiveCache, commitLiveBlock, noteBelongsToSubject, renderNoteListHtml, renderNoteLiveBodyHtml, renderNotes } from './views/notes';
import { renderSubjectPage } from './views/subjectPage';
import { renderStudyHub } from './views/studyHub';
import { renderOnboarding } from './views/onboarding';
import { renderPalette } from './views/palette';
import { renderStudyOverlay } from './views/study';
import { renderAuthGate, renderSyncModal, renderVaultModal } from './views/sync';
import { renderSettingsModal } from './views/settings';
import { renderSecurityInfoModal, renderWhatsNewModal } from './views/account';
import { resetAccountPanels } from './actions-account';
import {
  renderAiCardsModal, renderCardModal, renderConfirmReset, renderDeckModal, renderImportModal,
  renderSubjectModal, renderTaskListModal, renderTaskModal,
} from './views/editors';
import { renderTasks } from './views/tasks';
import { activeRagMarks, ragSubjects, renderRag } from './views/rag';
import { renderKnowledge } from './views/knowledge';
import { renderVideos } from './views/videos';
import { renderAnswers } from './views/answers';
import { mountMatchLines, renderPapers } from './views/papers';
import { findQuestion } from './paperBank';
import { setQuestionResolver } from './views/papers';
import { renderProgress } from './views/progress';
import { renderCoverCheckOverlay } from './views/coverCheck';
import { renderPaperImportModal } from './views/paperImport';
import { renderHelpModal, renderNotices } from './views/help';
import { renderAdminModal } from './views/admin';
import { renderFeedbackModal } from './views/feedback';
import { loadRevisionStore, revisionLoad } from './revision';
import { closeSavedVideo } from './videoTools';
import { PAPER_SUBJECTS, firstPaperId } from './data/paperSubjects';
import { applyTheme, loadActiveAttempt, loadPrefs, localDateInput } from './examStore';
import { syncAppIcon } from './appIcon';
import { pomoTargetText } from './views/pomodoro';
import { renderCalendarEventModal, renderCalendarPickModal, renderCalendarTipsModal, renderRevisionBlockModal, renderRevisionPlanModal, renderTimetable, renderTimetableGuideModal, renderTimetableImportModal, renderWeeklyPlanModal } from './views/timetable';
import { renderTimetableEditor } from './views/timetableEditor';
import { renderAiQuiz } from './views/aiQuiz';
import { bindWeeklyPlanDrag } from './weeklyPlanDrag';
import { bindTimetableEditorDrag } from './timetableEditorDrag';
import { bindTour, maybeStartTour, mountTour, renderTour } from './tour';
import { renderSideMenu } from './views/more';
import { renderPlanMenu, renderStudyMenu, renderPracticeMenu, renderMorePage } from './views/menus';
import { renderResearch } from './views/research';
import { renderExamWeek } from './views/examweek';
import { renderPastPapers } from './views/pastpapers';
import {
  calendarDragEnd, calendarDragOver, calendarDragStart, calendarDrop, completeFocusBlock, handleStudyAction, handleStudyChange,
  handleStudyForm, handleStudyInput, handleStudyKeydown, loadPaperResults, updateCoverTimer, updatePaperTimer,
} from './actions-study';
import { clampConfig, formatTimer, loadPomo } from './pomodoro';
import { buildKnowledgeContext, retrieveKnowledge, sourceLabels } from './retrieval';
import { buildWidgetSnapshot, takeWidgetLaunchRoute } from './androidWidgets';
import { renderSocial, renderStreakModal } from './views/social';
import { renderNotificationsModal } from './views/notificationInbox';
import { applyServerProfile, avatarContent, loadSocialCache, localProfile, profileAvatar, pushLocalProfile, refreshSocial, syncStudyActivity } from './profileStore';
import { studyStats } from './studyStats';
import { badgeCount, checkStudyBlocks, initNotifications, notificationsOnResume, notifyUpdateAvailable } from './notifications';
import { profileBoot, profileOnReconnect } from './actions-profile';

const ROUTES: Route[] = ['home', 'plan', 'timer', 'study', 'practice', 'more', 'timetable', 'subjects', 'subject', 'rag', 'knowledge', 'recall', 'papers', 'progress', 'tutor', 'coach', 'notes', 'tasks', 'focus', 'videos', 'answers', 'social', 'research', 'examweek', 'pastpapers', 'quiz'];

const CORE_NAV: { route: Route; label: string; icon: string }[] = [
  { route: 'home', label: 'Home', icon: 'house' },
  { route: 'plan', label: 'Plan', icon: 'list-checks' },
  { route: 'timer', label: 'Timer', icon: 'timer' },
  { route: 'study', label: 'Study', icon: 'book-open' },
  { route: 'practice', label: 'Practice', icon: 'clipboard-check' },
  { route: 'more', label: 'More', icon: 'layout-grid' },
];

const NAV_GROUPS: { label: string; items: { route: Route; label: string; icon: string }[] }[] = [
  { label: '', items: CORE_NAV },
];

const MOBILE_NAV: { route: Route; label: string; icon: string }[] = CORE_NAV;

/** True inside the Android app shell (set on <html data-platform="android"> by main.ts). */
function isAndroidPlatform(): boolean {
  return typeof document !== 'undefined' && document.documentElement.dataset.platform === 'android';
}

/** Short, gentle haptic tick on Android when the screen changes. */
function hapticTick(): void {
  if (!isAndroidPlatform()) return;
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') navigator.vibrate(8);
  } catch {
    /* ignore */
  }
}

export class App {
  ws!: Workspace;
  catalog: Subject[] = [];
  analytics: Analytics = emptyAnalytics();
  version = '0.1.57';
  serverInfo: ServerInfo | null = null;
  ui!: UIState;
  root: HTMLElement;
  focusAfter: string | null = null;
  cloudSyncing = false;
  private cloudQueued = false;
  private cloudQueuedManual = false;
  /** Messages in the conversation open on the Social page. */
  socialMessages: SocialMessage[] = [];
  tutorAbort: AbortController | null = null;
  private cloudTimer: number | null = null;
  private cloudRetryTimer: number | null = null;
  private cloudRetryDelay = 4000;
  private snapshotTimer: number | null = null;
  private widgetTimer: number | null = null;
  private overlayWasOpen = false;
  private focusReturnSelector: string | null = null;
  private vaultAutoBusy = false;
  private vaultAutoAt = 0;
  noteTimer: number | null = null;
  private ticker: number | null = null;
  private lastRoute: Route | null = null;
  private lastModalKey = '';
  private lastStudyViewKey = '';
  private keyBuffer = '';
  private keyBufferAt = 0;
  /** Android only: true while an overlay entry is pushed on the browser history stack. */
  private androidOverlayEntry = false;

  constructor(root: HTMLElement) {
    this.root = root;
  }

  static async boot(root: HTMLElement): Promise<App> {
    const app = new App(root);
    // A document edit (timetable, revision plan, settings, practice data) schedules a cloud sync.
    setDocListener(() => app.scheduleCloudSync());
    applyTheme();
    setQuestionResolver(findQuestion);
    const info = await initCore();
    invalidateDocs();
    app.catalog = info.catalog;
    app.version = info.version;
    app.ws = JSON.parse(stateJson()) as Workspace;
    // Built-in starter cards are refreshed after the first paint (see backgroundBoot),
    // so a big card update never slows down the app opening.
    // Synced preferences may differ from the early mirror read before the engine started.
    applyTheme();
    // Android: make sure the launcher shows the icon saved in Personalisation (for example after an app update).
    void syncAppIcon(loadPrefs().appIcon);
    app.ui = app.defaultUi();
    if (app.ws.profile) {
      try {
        ensureDailyLocalBackup();
      } catch {
        /* local backups are best-effort */
      }
    }
    app.refreshAnalytics();
    // Website links: ?guest=1 tries Keystone without an account, ?auth=login or ?auth=register
    // opens the log in screen on that tab. The parameters are removed from the address bar.
    let wantAuth: 'login' | 'register' | null = null;
    let wantGuest = false;
    let wantReset = '';
    let wantSettings = '';
    try {
      const params = new URLSearchParams(window.location.search);
      wantGuest = params.get('guest') === '1';
      if (wantGuest) setGuestMode(true);
      const authParam = params.get('auth');
      if (authParam === 'login' || authParam === 'register') wantAuth = authParam;
      wantReset = params.get('reset') || '';
      wantSettings = params.get('settings') || '';
      if (params.has('guest') || params.has('auth') || params.has('reset') || params.has('settings')) {
        params.delete('guest');
        params.delete('auth');
        params.delete('reset');
        params.delete('settings');
        const query = params.toString();
        history.replaceState(null, '', `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`);
      }
    } catch {
      /* ignore */
    }
    if (wantReset) {
      // Emailed password reset link: always show the reset form, never the saved desk.
      setGuestMode(false);
      app.ui.authMode = 'reset';
      app.ui.authFlow.resetToken = wantReset;
      app.ui.authFlow.resetChecked = false;
      app.ui.authError = '';
    }
    if (wantSettings) app.pendingSettingsTab = wantSettings;
    if (wantAuth) {
      // Links such as "Log in" and "Get started" always show the log in screen, even on a
      // device that was trying Keystone without an account. The guest desk is kept on it.
      setGuestMode(false);
      app.ui.authMode = wantAuth;
    }
    // Website links always start on the home page.
    if (wantGuest || wantAuth) app.ui.route = 'home';
    // Log in first by default. A saved session opens the desk straight away, even offline;
    // otherwise the first screen asks the student to log in or try without an account.
    if (!isGuestMode()) {
      const meta = getCloudMeta();
      const cached = loadAccountCache();
      if (cached) app.applyAccountPayload(cached);
      const hasHint = Boolean(cached || meta.code || meta.connected || meta.sessionToken) || hasAuthToken();
      // Never wait for the network before the first paint. A saved session opens the desk
      // straight away and the server check runs in the background (loadAccount). With no
      // saved session at all, show the log in screen immediately.
      if (!app.ui.account && (!hasHint || !app.ws.profile)) app.ui.authGate = true;
    }
    // "Try it without an account" opens a blank desk straight away: no account and no setup wizard.
    if (wantReset) {
      app.ui.authGate = true;
    } else if (isGuestMode()) {
      app.ui.authGate = false;
      app.ui.onboarding = null;
      if (!app.ws.profile) app.createBlankGuestProfile();
      if (app.ws.profile) app.ensureNoteDraft();
    } else if (!app.ui.authGate) {
      if (!app.ws.profile) {
        app.ui.onboarding = profileToDraft(null, false);
        app.focusAfter = '#ob-name';
      } else {
        app.ensureNoteDraft();
      }
    }
    app.bindEvents();
    app.render();
    if (wantReset) void app.checkResetLink();
    if (wantSettings && app.ui.account) app.openPendingSettings();
    try {
      const flash = sessionStorage.getItem('keystone.flash');
      if (flash) {
        sessionStorage.removeItem('keystone.flash');
        app.toast(flash, 'success');
      }
    } catch {
      /* ignore */
    }
    // The first screen is visible now. Server checks, account restore, sync, vault sync and
    // update checks run after the first paint, so they never slow the app down.
    app.startInBackground();
    return app;
  }

  /** Make a blank desk for "Try it without an account": default subjects, no tasks or notes. */
  createBlankGuestProfile(): void {
    try {
      const draft = profileToDraft(null, false);
      const input = {
        name: 'Student',
        year_group: draft.year_group,
        exam_date: draft.exam_date,
        maths_tier: draft.maths_tier,
        science_route: draft.science_route,
        science_tier: draft.science_tier,
        english_lit: draft.english_lit,
        options: draft.options,
        daily_goal: draft.daily_goal,
        blank: true,
      };
      const res = command('complete_onboarding', { input });
      this.applyState(res.state);
      this.refreshAnalytics();
    } catch (error) {
      console.warn('Could not create the guest desk', error);
    }
  }

  /** Wait for the first frame, then start slow work so the app opens instantly. */
  private startInBackground(): void {
    const run = () => window.setTimeout(() => void this.backgroundBoot(), 0);
    if (document.visibilityState === 'visible' && typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(run);
    } else {
      run();
    }
  }

  private async backgroundBoot(): Promise<void> {
    this.bindLifecycle();
    // Top up built-in starter decks with the cards shipped in this version (and remove old
    // built-in cards that are no longer part of a pack). Runs after the first frame so the
    // app opens at once, even when many starter cards change.
    if (this.ws.profile) {
      try {
        const refreshed = command('refresh_study_material');
        if (refreshed.state) {
          this.ws = JSON.parse(stateJson()) as Workspace;
          this.refreshAnalytics();
          if (!this.isTyping() && !this.ui.onboarding && !this.ui.study && !this.ui.authGate) this.render();
        }
      } catch {
        /* keep the saved workspace */
      }
    }
    if (this.ws.profile && !this.ui.onboarding) void this.consumeWidgetRoute();
    this.scheduleSnapshotSave(1200);
    this.ticker = window.setInterval(() => this.focusTick(), 1000);
    // Start pending sync work at once; it is asynchronous and never blocks the screen.
    const firstMeta = getCloudMeta();
    if (firstMeta.connected && firstMeta.code && this.ws.profile && !this.ui.onboarding && !this.ui.authGate) {
      void this.syncCloud(false);
    }
    // Vault sync and the Android update check start now, not after the server answers: on a phone
    // away from the Keystone server those requests can take seconds to fail.
    if (this.ws.profile && !this.ui.authGate) {
      if (this.takeVaultQueryFlag()) {
        // Opened from “Open in a new tab to connect”: restore the remembered folder first, then show the panel.
        void this.autoVaultSync('boot').finally(() => {
          if (this.ws.profile && !this.ui.onboarding) {
            this.ui.modal = 'vault';
            this.render();
          }
        });
      } else {
        window.setTimeout(() => void this.autoVaultSync('boot'), 700);
      }
      // Installed app (Windows or Android): check for a newer build in the background and offer it.
      if (isAppShell()) window.setTimeout(() => void maybeAutoCheckAppUpdate(this), 1400);
    }
    // Notification loop (one quiet timer) and profile/friend sync start once the account is known.
    initNotifications(this);
    // Server health and the signed-in account load together in the background.
    const [serverInfo] = await Promise.all([
      fetchServerInfo().catch(() => null),
      this.loadAccount().catch(() => undefined),
    ]);
    void profileBoot(this);
    if (serverInfo) {
      this.serverInfo = serverInfo;
      if (serverInfo.version !== this.version) {
        const serverNewer = isNewerVersion(serverInfo.version, this.version);
        if (isAppShell()) {
          // Installed app: offer the in-app popup that installs the new build, never a page refresh.
          if (serverNewer) void checkAppUpdate(this);
        } else {
          // Open web tab: show the "New version ready — Reload" bar until the page is reloaded.
          this.ui.newVersion = serverInfo.version;
          if (serverNewer) void notifyUpdateAvailable(this, serverInfo.version);
          if (!this.isTyping() && !this.ui.onboarding && !this.ui.authGate && !this.ui.tour) this.render();
        }
      }
      if (this.ui.modal === 'settings' || this.ui.route === 'tutor') {
        if (!this.isTyping()) this.render();
      }
    }
    // Guided tour: show once per user. Wait a moment so the first paint settles first.
    window.setTimeout(() => this.maybeAutoStartTour(), 500);
    // Open web tabs check for a new server build while they stay open.
    if (!isAppShell()) window.setInterval(() => void this.pollServerVersion(), 5 * 60 * 1000);
  }

  /** Show the guided tour once per user, if this user has not seen it yet. */
  maybeAutoStartTour(): void {
    if (!maybeStartTour(this)) return;
    if (this.ui.route !== 'home') this.go('home');
    else this.render();
  }

  /**
   * Open web tabs keep running the code they loaded with. Check the server version now and then
   * so an old tab shows the "New version ready — Reload" bar instead of stale code and art.
   */
  async pollServerVersion(): Promise<void> {
    if (isAppShell() || !this.ws.profile || this.ui.authGate || this.ui.onboarding) return;
    if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
    const info = await fetchServerInfo().catch(() => null);
    if (!info) return;
    this.serverInfo = info;
    const next = info.version !== this.version ? info.version : '';
    if (this.ui.newVersion === next) return;
    this.ui.newVersion = next;
    if (next && isNewerVersion(info.version, this.version)) void notifyUpdateAvailable(this, info.version);
    if (!this.isTyping() && !this.ui.study && !this.ui.tour) this.render();
  }

  /** Bar shown at the top of an open web tab when the server has a different build. */
  updateReadyHtml(): string {
    const version = this.ui.newVersion;
    if (!version || isAppShell()) return '';
    const newer = isNewerVersion(version, this.version);
    return `<div class="update-ready-bar" role="status">
      <span class="update-ready-icon">${icon(newer ? 'sparkles' : 'refresh-cw')}</span>
      <span class="update-ready-text">${newer ? `New version ready — v${esc(version)} is on the server. Reload to get it.` : `The server is on v${esc(version)}. Reload to match it.`}</span>
      <button type="button" class="btn btn-primary btn-sm" data-action="reload-app">${icon('refresh-cw')} Reload</button>
    </div>`;
  }

  private bindLifecycle(): void {
    window.addEventListener('online', () => {
      setConnectivity(true);
      void this.handleConnectivityChange(true);
    });
    window.addEventListener('offline', () => {
      setConnectivity(false);
      void this.handleConnectivityChange(false);
    });
    window.addEventListener('beforeunload', () => { this.persistUi(); this.saveSnapshotNow(); });
    window.addEventListener('pagehide', () => { this.persistUi(); this.saveSnapshotNow(); });
    window.addEventListener('hashchange', () => {
      const route = this.routeFromHash();
      if (route && route !== this.ui.route && !this.ui.study && this.ws.profile) {
        if (route === 'papers' || this.ui.route === 'papers') this.clearFinishedPaperResults();
        this.ui.route = route;
        this.render();
      }
    });
    // Android hardware Back: close the open overlay, or return to the previous page.
    window.addEventListener('popstate', (event) => {
      if (!isAndroidPlatform()) return;
      if (this.androidOverlayEntry) {
        this.androidOverlayEntry = false;
        this.closeAndroidOverlay();
        this.render();
        return;
      }
      const state = event.state as { ksRoute?: string } | null;
      const fromState = state && typeof state.ksRoute === 'string' && ROUTES.includes(state.ksRoute as Route) ? (state.ksRoute as Route) : null;
      const route = fromState || this.routeFromHash();
      if (route && route !== this.ui.route && this.ws.profile) {
        this.ui.route = route;
        this.ui.modal = null;
        this.ui.study = null;
        this.ui.calTray = null;
        this.render();
        hapticTick();
      }
    });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        this.flushNoteSave();
        this.saveSnapshotNow();
        void this.saveWidgetSnapshotNow();
        return;
      }
      if (!this.ws.profile || this.ui.onboarding) return;
      void this.consumeWidgetRoute();
      notificationsOnResume(this);
      profileOnReconnect(this);
      void this.autoVaultSync('focus');
      const meta = getCloudMeta();
      if (meta.connected && meta.code && isOnline() && !this.cloudSyncing) void this.syncCloud(false);
      if (isAppShell()) void maybeAutoCheckAppUpdate(this);
      else void this.pollServerVersion();
    });
  }



  /** Consume `?open=vault`, which asks the Obsidian panel to open once (used by “Open in a new tab”). */
  private takeVaultQueryFlag(): boolean {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('open') !== 'vault') return false;
      params.delete('open');
      const query = params.toString();
      history.replaceState(null, '', `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash || '#/notes'}`);
      return true;
    } catch {
      return false;
    }
  }

  defaultUi(): UIState {
    const saved = loadJson<{ route?: Route; focus?: FocusState }>(STORAGE.ui, {});
    const meta = getCloudMeta();
    const prefs = loadPrefs();
    // A chosen start page wins over the last opened page when the app starts without a page link.
    const startPage = prefs.startPage && prefs.startPage !== 'last' && (ROUTES as string[]).includes(prefs.startPage) ? (prefs.startPage as Route) : null;
    const route = this.routeFromHash() || startPage || (saved.route && ROUTES.includes(saved.route) ? saved.route : 'home');
    const pomodoro = clampConfig(loadPomo().config);
    let focus: FocusState = { mode: 'focus', total: pomodoro.focusMin * 60, remaining: pomodoro.focusMin * 60, running: false, round: 0, endsAt: null };
    if (saved.focus && typeof saved.focus.total === 'number' && typeof saved.focus.remaining === 'number') {
      const rawMode = String(saved.focus.mode || 'focus');
      const mode: PomodoroMode = rawMode === 'long' ? 'long' : rawMode === 'short' || rawMode === 'break' ? 'short' : 'focus';
      const total = Math.max(1, saved.focus.total);
      const running = Boolean(saved.focus.running);
      focus = {
        mode,
        total,
        remaining: Math.min(Math.max(0, saved.focus.remaining), total),
        running,
        round: Math.max(0, Math.min(pomodoro.rounds, Number(saved.focus.round) || 0)),
        endsAt: null,
      };
      if (running) {
        // Resume against the saved deadline so time spent in a background tab still counts.
        const savedEnd = Number(saved.focus.endsAt);
        focus.endsAt = Number.isFinite(savedEnd) && savedEnd > 0 ? savedEnd : Date.now() + focus.remaining * 1000;
        focus.remaining = Math.max(0, Math.min(total, Math.ceil((focus.endsAt - Date.now()) / 1000)));
      }
    }
    return {
      route,
      authGate: false,
      onboarding: null,
      modal: null,
      settingsTab: 'profile',
      syncTab: 'sync',
      subjectModalId: null,
      syncDraft: {
        code: meta.code,
        autoSync: meta.autoSync,
        joinMode: !meta.connected && isWorkspaceUntouched() ? 'replace' : 'merge',
      },
      social: { tab: 'friends', chatWith: '', chatDraft: '', chatError: '', loadingChat: false, sending: false, statusDraft: '', statusBusy: false, statusError: '', chatCheckedAt: 0 },
      cloudStatus: 'offline',
      cloudUnreachable: false,
      cloudMessage: '',
      authMode: 'login',
      authError: '',
      authFlow: { challenge: '', emailHint: '', message: '', error: '', busy: false, resetToken: '', resetChecked: true },
      emailPrefs: { loaded: false, loading: false, ready: false, error: '', message: '', email: '', prefs: { updates: false, reminders: false, social: false, streaks: false, news: false, reminder_hour: 17 } },
      security: { loaded: false, loading: false, two_factor: false, devices: [], email: '', ready: false, error: '', message: '', busy: false },
      whatsNew: null,
      aiTest: { loading: false, ok: null, message: '' },
      aiServerTest: null,
      aiCards: null,
      cardDraft: null,
      deckDraft: null,
      taskDraft: null,
      taskListDraft: null,
      importDeckId: '',
      importText: '',
      importError: '',
      subjectSearch: '',
      subjectCategory: 'all',
      recallSearch: '',
      recallSubject: 'all',
      recallSource: 'builtin',
      recallLimit: 20,
      notes: { selectedId: null, search: '', mode: 'live', draft: null, tagFilter: '', subjectFilter: 'all', editingBlock: null, showMarkdownHelp: false },
      subjectPage: { id: null, tab: 'rag', openTopicId: null, focusTopicId: null, focusSubtopicId: null },
      studyHub: { picker: 'tasks', quickTitle: '', quickSubject: '', quickSubtopic: '' },
      tasks: { filter: 'open', subject: 'all', list: 'all' },
      tutor: { subjectId: '', messages: [], loading: false, error: '', input: '', useKnowledge: true },
      coach: { loading: false, error: '', text: '', at: null, ownKey: false },
      paletteQuery: '',
      study: null,
      focus,
      pomodoro,
      rag: { subjectId: 'chemistry', filter: 'all', openTopic: null },
      knowledge: {
        subjectId: 'all',
        query: '',
        openId: null,
        tab: 'organisers',
        sheetId: null,
        sheetEdit: null,
        sheetAi: { kind: null, loading: false, text: '', error: '', blurt: '' },
        sheetCards: false,
      },
      videos: {
        subjectId: 'all',
        query: '',
        downloading: '',
        downloadTitle: '',
        progress: 0,
        message: '',
        ok: null,
        statusLoading: false,
        status: null,
        statusError: '',
        setupBusy: false,
        customUrl: '',
        library: [],
        libraryLoaded: false,
        playingId: '',
        captionsOn: true,
        libraryMessage: '',
        libraryError: '',
      },
      answers: { subjectId: 'all', openId: null },
      papers: this.defaultPapersUi(),
      cover: null,
      progress: {
        tab: 'overview',
        subjectId: 'all',
        mistakeFilter: 'open',
        showMistakeForm: false,
        mistakeDraft: { question: '', subjectId: '', topic: '', marks: '2', reason: 'knowledge', scheme: '' },
        mockDraft: { subjectId: '', title: '', date: localDateInput(), score: '', total: '', rowsText: '' },
        planDraft: { subjectId: '', title: '', paper: '', date: '' },
        showMockForm: false,
        showPlanForm: false,
      },
      helpTopic: 'start',
      timetable: { weekOffset: 0 },
      revBlockId: null,
      revBlockSubject: '',
      calTray: null,
      calEventDraft: null,
      timetableNotice: { message: '', ok: null },
      calendarPick: null,
      weeklyEdit: null,
      sideMenu: false,
      menuOpen: {},
      teSelection: null,
      teSubjectPick: null,
      quiz: {
        phase: 'setup', subjectId: '', topic: '', count: 5, difficulty: 'mixed', questions: [], index: 0,
        answer: '', hintShown: false, results: [], error: '', ownKey: false,
      },
      tour: null,
      newVersion: '',
      account: null,
      vaultResult: null,
      toasts: [],
      confirmText: '',
      updateCheck: { loading: false, message: '', ok: null },
      appUpdate: {
        checking: false,
        installing: false,
        available: false,
        latestVersion: '',
        size: 0,
        url: '',
        message: '',
        error: '',
        dismissedVersion: (() => { try { return localStorage.getItem('keystone.update.dismissed') || ''; } catch { return ''; } })(),
        lastCheckedAt: null,
      },
      serverAdmin: { loading: false, updating: false, status: null, message: '', ok: null },
      admin: {
        tab: 'overview',
        loading: false,
        busy: '',
        error: '',
        message: '',
        ok: null,
        overview: null,
        accounts: [],
        accountPermissions: [],
        editingAccountId: null,
        backups: [],
        feedback: [],
        aiDraft: { provider: '', base_url: '', api_key: '', model: '' },
        ai: null,
        aiSavedToFile: true,
        repo: null,
        reports: [],
        email: null,
        emailDraft: null,
        emailBusy: false,
        emailSetup: null,
      },
      deleteAccount: { open: false, error: '', busy: false },
      feedback: { kind: 'idea', message: '', busy: false, error: '', sent: false },
      friends: { loading: false, busy: false, error: '', message: '', query: '', online: false, loaded: false, report: null },
      importErrorSettings: '',
      noteLinks: null,
      handoffMessage: '',
    };
  }

  defaultPapersUi() {
    const profile = this.ws.profile;
    const ids = profile
      ? [
          profile.english_lit ? 'english-literature' : 'english-language',
          'mathematics',
          'biology', 'chemistry', 'physics',
          ...profile.options,
        ]
      : [];
    const match = PAPER_SUBJECTS.find((s) => ids.includes(s.id)) || PAPER_SUBJECTS[0];
    const subjectId = match?.id || 'chemistry';
    const paper = match?.papers[0]?.id || firstPaperId(subjectId);
    const tiered = subjectId === 'mathematics' || ['combined-science', 'biology', 'chemistry', 'physics'].includes(subjectId);
    const tier = tiered && profile ? (subjectId === 'mathematics' ? profile.maths_tier : profile.science_tier) : 'all';
    const attempt = loadActiveAttempt();
    return {
      subjectId,
      paper,
      topic: 'all',
      tier,
      openId: null,
      revealed: {},
      results: loadPaperResults(),
      attempt,
      answer: '',
      view: attempt ? 'attempt' : 'library',
      setFilter: 'all',
      showHistory: false,
      hint: { open: false, loading: false, text: '', error: '' },
      importDraft: null,
      importError: '',
      importBusy: false,
      importFileError: '',
      coachInput: '',
      matchActive: null,
      autoMark: null,
    } as UIState['papers'];
  }

  routeFromHash(): Route | null {
    const raw = window.location.hash.replace(/^#\/?/, '').split('?')[0].trim().toLowerCase();
    return (ROUTES as string[]).includes(raw) ? (raw as Route) : null;
  }

  bindEvents(): void {
    document.addEventListener('click', (event) => {
      const target = (event.target as HTMLElement | null)?.closest?.('[data-action]') as HTMLElement | null;
      if (!target) return;
      if ((target as HTMLButtonElement).disabled) return;
      const action = target.dataset.action || '';
      if (target.tagName === 'A') event.preventDefault();
      if (action === 'modal-backdrop' && event.target !== target) return;
      if (action === 'palette-backdrop' && event.target !== target) return;
      if (action === 'side-menu-backdrop' && event.target !== target) return;
      if (target.tagName === 'A' || action === 'modal-backdrop' || action === 'palette-backdrop' || action === 'side-menu-backdrop') event.preventDefault();
      // Any choice inside the side menu closes it, also when a study handler runs first.
      if (this.ui.sideMenu && !['side-menu-toggle', 'open-more-menu', 'side-menu-close', 'side-menu-backdrop'].includes(action)) {
        this.ui.sideMenu = false;
      }
      if (handleStudyAction(this, action, target, event)) return;
      void handleAction(this, action, target, event);
    });
    document.addEventListener('submit', (event) => {
      const form = (event.target as HTMLElement | null)?.closest?.('form[data-form]') as HTMLFormElement | null;
      if (!form) return;
      event.preventDefault();
      void (async () => {
        if (await handleStudyForm(this, form)) return;
        await handleForm(this, form);
      })();
    });
    document.addEventListener('input', (event) => {
      const el = event.target as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement | null;
      if (!el) return;
      if (handleStudyInput(this, el)) return;
      handleInput(this, el);
    });
    document.addEventListener('change', (event) => {
      const el = event.target as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement | null;
      if (!el) return;
      if (handleStudyChange(this, el)) return;
      void handleChange(this, el);
    });
    document.addEventListener('keydown', (event) => {
      if (handleStudyKeydown(this, event)) return;
      handleKeydown(this, event);
    });
    // Keep the active Markdown block focused when a toolbar button is pressed.
    document.addEventListener('mousedown', (event) => {
      const el = event.target as HTMLElement | null;
      if (el?.closest?.('.note-toolbar [data-action="note-format"]')) event.preventDefault();
    });
    // Guided tour: click-to-advance and re-positioning.
    bindTour(this);
    // Calendar: drag a task from the tray onto a revision block or a free time.
    bindWeeklyPlanDrag(this);
    bindTimetableEditorDrag(this);
    document.addEventListener('dragstart', (event) => { calendarDragStart(event); });
    document.addEventListener('dragover', (event) => { calendarDragOver(event); });
    document.addEventListener('drop', (event) => { if (calendarDrop(this, event)) event.preventDefault(); });
    document.addEventListener('dragend', () => calendarDragEnd());
    window.addEventListener('resize', () => mountMatchLines());
    // Clicking away from a live Markdown block renders it back to formatted HTML.
    document.addEventListener('focusout', (event) => {
      const el = event.target as HTMLTextAreaElement | null;
      if (el && el.dataset && el.dataset.noteBlock !== undefined && el.classList.contains('md-block-input')) {
        commitLiveBlock(this, el);
      }
    });
  }

  // ----------------------------- rendering -----------------------------

  render(): void {
    // The reset screen shows even when this browser still holds a cached session: the link
    // came from an email and must open the form, not the home screen.
    if ((this.ui.authGate && !this.ui.account) || this.isResetFlow()) {
      this.root.innerHTML = `${renderAuthGate(this)}${this.renderModal()}<div class="toasts" id="toast-root">${this.toastItemsHtml()}</div>`;
      mountIcons();
      this.applyFocusAfter();
      this.lastRoute = null;
      this.overlayWasOpen = true;
      return;
    }
    const oldMain = document.querySelector('#main-scroll') as HTMLElement | null;
    const scrollTop = oldMain?.scrollTop ?? 0;
    const oldGrid = document.querySelector('.cal-grid-wrap') as HTMLElement | null;
    const gridLeft = oldGrid?.scrollLeft ?? 0;
    const oldTrayList = document.querySelector('.cal-tray-list') as HTMLElement | null;
    const trayListTop = oldTrayList?.scrollTop ?? 0;
    // Keep scroll positions while a dialog re-renders, so setting changes and card reveals do not jump.
    const oldStudyStage = document.querySelector('.study-stage') as HTMLElement | null;
    const studyScrollTop = oldStudyStage?.scrollTop ?? 0;
    const studyViewKey = this.ui.study ? `${this.ui.study.modeLabel}:${this.ui.study.index}:${this.ui.study.queue.length}` : '';
    const oldModalBody = document.querySelector('.modal-body') as HTMLElement | null;
    const modalScrollTop = oldModalBody?.scrollTop ?? 0;
    const oldSettingsContent = document.querySelector('.settings-content') as HTMLElement | null;
    const settingsScrollTop = oldSettingsContent?.scrollTop ?? 0;
    const oldSettingsTab = document.querySelector('.settings-nav-item.is-active')?.getAttribute('data-tab') || '';
    const sameRoute = this.lastRoute === this.ui.route && !this.ui.onboarding;
    const active = document.activeElement as HTMLElement | null;
    const activeId = active?.id || '';
    const selection = active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement
      ? [active.selectionStart, active.selectionEnd] as const
      : null;
    const overlayOpen = Boolean(this.ui.modal || this.ui.study || this.ui.onboarding || this.ui.authGate);
    const openedNow = overlayOpen && !this.overlayWasOpen;
    if (openedNow && active && active !== document.body) this.focusReturnSelector = focusSelectorFor(active);
    this.overlayWasOpen = overlayOpen;
    // Re-rendering inside the same open dialog must not replay its entrance animation.
    const modalKey = this.ui.modal || (this.ui.study ? 'study' : '') || (this.ui.sideMenu ? 'side-menu' : '');
    const stableOverlay = modalKey !== '' && modalKey === this.lastModalKey;
    this.root.classList.toggle('ks-modal-stable', stableOverlay);
    this.lastModalKey = modalKey;

    if (this.ui.onboarding) {
      const oldOb = document.querySelector('.ob-body') as HTMLElement | null;
      const oldOptions = document.querySelector('.option-scroll') as HTMLElement | null;
      const obScroll = oldOb?.scrollTop ?? 0;
      const optionsScroll = oldOptions?.scrollTop ?? 0;
      this.root.innerHTML = `${renderOnboarding(this)}${this.renderModal()}<div class="toasts" id="toast-root">${this.toastItemsHtml()}</div>`;
      mountIcons();
      const newOb = document.querySelector('.ob-body') as HTMLElement | null;
      const newOptions = document.querySelector('.option-scroll') as HTMLElement | null;
      if (newOb && oldOb) newOb.scrollTop = obScroll;
      if (newOptions && oldOptions) newOptions.scrollTop = optionsScroll;
      this.applyFocusAfter();
      this.lastRoute = null;
      return;
    } else {
      if (!this.ws.profile) {
        this.ui.onboarding = profileToDraft(null, false);
        this.render();
        return;
      }
      const view = this.renderActiveView();
      // Only a real page change gets the soft entrance; re-renders on the same page stay instant.
      this.root.classList.toggle('ks-route-enter', this.lastRoute !== null && this.lastRoute !== this.ui.route);
      this.root.innerHTML = `${this.renderShell(view)}${renderStudyOverlay(this)}${renderCoverCheckOverlay(this)}${renderSideMenu(this)}${this.renderModal()}${this.ui.modal === 'palette' ? renderPalette(this) : ''}${renderTour(this)}<div class="toasts" id="toast-root">${this.toastItemsHtml()}</div>`;
      this.lastRoute = this.ui.route;
    }
    mountIcons();
    mountMatchLines();
    mountTour(this);

    const newMain = document.querySelector('#main-scroll') as HTMLElement | null;
    if (newMain && sameRoute) newMain.scrollTop = scrollTop;
    const newGrid = document.querySelector('.cal-grid-wrap') as HTMLElement | null;
    if (newGrid && oldGrid && gridLeft > 0) newGrid.scrollLeft = gridLeft;
    const newTrayList = document.querySelector('.cal-tray-list') as HTMLElement | null;
    if (newTrayList && oldTrayList) newTrayList.scrollTop = trayListTop;
    const newStudyStage = document.querySelector('.study-stage') as HTMLElement | null;
    if (newStudyStage) {
      newStudyStage.scrollTop = studyViewKey && studyViewKey === this.lastStudyViewKey ? studyScrollTop : 0;
    }
    this.lastStudyViewKey = studyViewKey;
    const newModalBody = document.querySelector('.modal-body') as HTMLElement | null;
    if (newModalBody && stableOverlay && oldModalBody) newModalBody.scrollTop = modalScrollTop;
    const newSettingsContent = document.querySelector('.settings-content') as HTMLElement | null;
    const newSettingsTab = document.querySelector('.settings-nav-item.is-active')?.getAttribute('data-tab') || '';
    if (newSettingsContent && oldSettingsContent && newSettingsTab && newSettingsTab === oldSettingsTab) newSettingsContent.scrollTop = settingsScrollTop;

    if (!this.ui.onboarding && this.ui.route === 'tutor' && !this.ui.modal && (this.ui.tutor.messages.length > 0 || this.ui.tutor.loading)) {
      const chat = document.querySelector('#tutor-messages') as HTMLElement | null;
      if (chat) chat.scrollTop = chat.scrollHeight;
    }
    if (!this.ui.onboarding && this.ui.route === 'social' && this.ui.social.tab === 'messages' && this.ui.social.chatWith && !this.ui.modal) {
      const chat = document.querySelector('#social-chat-messages') as HTMLElement | null;
      if (chat) chat.scrollTop = chat.scrollHeight;
    }
    if (this.focusAfter) {
      this.applyFocusAfter();
    } else if (openedNow) {
      // Move keyboard focus into the newly opened dialog so screen readers and Tab start inside it.
      const dialog = document.querySelector('.study-overlay, .modal, .onboarding') as HTMLElement | null;
      if (dialog && !dialog.contains(document.activeElement)) {
        const auto = dialog.querySelector<HTMLElement>('[data-autofocus]');
        const first = auto || dialog.querySelector<HTMLElement>('input:not([disabled]), textarea:not([disabled]), select:not([disabled]), button:not([disabled]), [href]');
        if (first) first.focus({ preventScroll: true });
      }
    } else if (activeId && !this.ui.modal) {
      const again = document.getElementById(activeId) as HTMLElement | null;
      if (again && (again instanceof HTMLInputElement || again instanceof HTMLTextAreaElement)) {
        again.focus();
        if (selection && selection[0] !== null && selection[1] !== null) {
          try { again.setSelectionRange(selection[0], selection[1]); } catch { /* not a text input */ }
        }
      }
    }
    if (!overlayOpen && this.focusReturnSelector) {
      const selector = this.focusReturnSelector;
      this.focusReturnSelector = null;
      const current = document.activeElement;
      if (!current || current === document.body) (document.querySelector(selector) as HTMLElement | null)?.focus({ preventScroll: true });
    }
    if (!overlayOpen && this.ui.modal === null) this.scheduleSnapshotSave(1500);
    if (!this.ui.authGate && this.ws.profile && !this.ui.onboarding) this.scheduleWidgetSnapshot();
    this.syncAndroidHistory();
  }

  /** Android: keep a history entry while an overlay is open, so hardware Back closes it. */
  private syncAndroidHistory(): void {
    if (!isAndroidPlatform() || typeof history === 'undefined') return;
    const overlayOpen = Boolean(this.ui.modal || this.ui.study || this.ui.cover || this.ui.calTray || this.ui.sideMenu);
    if (overlayOpen && !this.androidOverlayEntry) {
      try {
        history.pushState({ ksOverlay: true }, '', window.location.hash || `#/${this.ui.route}`);
        this.androidOverlayEntry = true;
      } catch {
        /* ignore */
      }
    } else if (!overlayOpen && this.androidOverlayEntry) {
      this.androidOverlayEntry = false;
      try {
        history.back();
      } catch {
        /* ignore */
      }
    }
  }

  /** Close the top-most overlay (used by Android Back). */
  private closeAndroidOverlay(): void {
    if (this.ui.sideMenu) {
      this.ui.sideMenu = false;
    } else if (this.ui.study) {
      this.ui.study = null;
    } else if (this.ui.modal) {
      this.ui.modal = null;
    } else if (this.ui.calTray) {
      this.ui.calTray = null;
    } else if (this.ui.cover) {
      this.ui.cover = null;
    }
  }

  /** App-bar Back button (Android): overlays first, then the parent page. */
  androidBack(): void {
    if (this.ui.study || this.ui.modal || this.ui.calTray || this.ui.cover) {
      this.closeAndroidOverlay();
      this.render();
      hapticTick();
      return;
    }
    if (this.ui.videos.playingId) {
      closeSavedVideo(this);
      hapticTick();
      return;
    }
    if (['subject', 'subjects', 'knowledge', 'recall', 'videos', 'answers', 'notes'].includes(this.ui.route)) {
      this.go('study');
      return;
    }
    if (this.ui.route === 'rag' || this.ui.route === 'timetable' || this.ui.route === 'tasks' || this.ui.route === 'examweek') {
      this.go('plan');
      return;
    }
    if (['papers', 'progress', 'pastpapers'].includes(this.ui.route)) {
      this.go('practice');
      return;
    }
    if (['tutor', 'coach', 'social', 'research'].includes(this.ui.route)) {
      this.go('more');
      return;
    }
    if (this.ui.route === 'focus') {
      this.go('timer');
      return;
    }
    if (!MOBILE_NAV.some((item) => item.route === this.ui.route)) this.go('home');
  }

  applyFocusAfter(): void {
    if (!this.focusAfter) return;
    const selector = this.focusAfter;
    this.focusAfter = null;
    const el = document.querySelector(selector) as HTMLElement | null;
    if (!el) return;
    el.focus({ preventScroll: true });
    if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
      // Put the caret at the end instead of selecting all the text. Selecting all made the next
      // keystroke replace the whole search, so typing a word only kept its last letter.
      try {
        const end = el.value.length;
        el.setSelectionRange(end, end);
      } catch {
        /* some input types do not support selection ranges */
      }
    }
  }

  renderActiveView(): string {
    switch (this.ui.route) {
      case 'subjects':
        return renderSubjects(this);
      case 'subject':
        return renderSubjectPage(this);
      case 'plan':
        return renderPlanMenu(this);
      case 'study':
        return renderStudyMenu(this);
      case 'practice':
        return renderPracticeMenu(this);
      case 'more':
        return renderMorePage(this);
      case 'research':
        return renderResearch(this);
      case 'examweek':
        return renderExamWeek(this);
      case 'pastpapers':
        return renderPastPapers(this);
      case 'quiz':
        return renderAiQuiz(this);
      case 'rag':
        return renderRag(this);
      case 'knowledge':
        return renderKnowledge(this);
      case 'videos':
        return renderVideos(this);
      case 'answers':
        return renderAnswers(this);
      case 'recall':
        return renderRecall(this);
      case 'papers':
        return renderPapers(this);
      case 'progress':
        return renderProgress(this);
      case 'tutor':
        return renderTutor(this);
      case 'coach':
        return renderCoach(this);
      case 'notes':
        this.ensureNoteDraft();
        return renderNotes(this);
      case 'tasks':
        return renderTasks(this);
      case 'timer':
      case 'focus':
        return renderStudyHub(this);
      case 'timetable':
        return renderTimetable(this);
      case 'social':
        return renderSocial(this);
      default:
        return renderHome(this);
    }
  }

  renderModal(): string {
    switch (this.ui.modal) {
      case 'settings':
        return renderSettingsModal(this);
      case 'streak':
        return renderStreakModal(this);
      case 'notifications':
        return renderNotificationsModal(this);
      case 'sync':
        return renderSyncModal(this);
      case 'admin':
        return renderAdminModal(this);
      case 'feedback':
        return renderFeedbackModal(this);
      case 'vault':
        return renderVaultModal(this);
      case 'card':
        return renderCardModal(this);
      case 'deck':
        return renderDeckModal(this);
      case 'ai-cards':
        return renderAiCardsModal(this);
      case 'import-tsv':
        return renderImportModal(this);
      case 'task':
        return renderTaskModal(this);
      case 'task-list':
        return renderTaskListModal(this);
      case 'subject':
        return renderSubjectModal(this);
      case 'revision-plan':
        return renderRevisionPlanModal(this);
      case 'revision-block':
        return renderRevisionBlockModal(this);
      case 'calendar-event':
        return renderCalendarEventModal(this);
      case 'cal-tips':
        return renderCalendarTipsModal(this);
      case 'timetable-import':
        return renderTimetableImportModal(this);
      case 'timetable-guide':
        return renderTimetableGuideModal(this);
      case 'calendar-pick':
        return renderCalendarPickModal(this);
      case 'weekly-plan':
      case 'timetable-editor':
        return renderTimetableEditor(this);
      case 'menu':
        return renderSideMenu(this);
      case 'paper-import':
        return renderPaperImportModal(this);
      case 'app-update':
        return renderAppUpdateModal(this);
      case 'help':
        return renderHelpModal(this);
      case 'confirm-reset':
        return renderConfirmReset(this);
      case 'security-info':
        return renderSecurityInfoModal(this);
      case 'whats-new':
        return renderWhatsNewModal(this);
      default:
        return '';
    }
  }

  /** Compact timer chip in the top bar while a block is running or a target is set. */
  /** Bell button with the unread notification count. */
  bellButtonHtml(cls = 'icon-btn bordered'): string {
    const unread = badgeCount();
    return `<button type="button" class="${cls} notify-bell-btn" data-action="notifications-open" aria-label="Notifications${unread ? `, ${unread} unread` : ''}" title="Notifications">${icon('bell')}<span class="notify-dot" data-notify-dot ${unread ? '' : 'hidden'}>${unread > 9 ? '9+' : unread || ''}</span></button>`;
  }

  /** Personal study streak in the top bar. Press it to open the streak details. */
  streakChipHtml(): string {
    const synced = Number(loadSocialCache()?.me.streak_days) || 0;
    const days = Math.max(this.analytics.streak, studyStats(this).streak_days, synced);
    return `<button type="button" class="topbar-streak" data-action="open-streak" aria-label="Study streak: ${plural(days, 'day')}. Open streak details" title="Study streak — open details">${icon('flame')}<strong>${days}</strong><span>${days === 1 ? 'day' : 'days'}</span></button>`;
  }

  timerChipHtml(): string {
    const f = this.ui.focus;
    const target = pomoTargetText(this);
    if (!f.running && !target && f.remaining >= f.total) return '';
    const label = target?.title || (f.mode === 'focus' ? 'Focus timer' : f.mode === 'long' ? 'Long break' : 'Short break');
    const short = label.length > 28 ? `${label.slice(0, 27)}…` : label;
    return `<button type="button" class="topbar-timer ${f.running ? 'is-running' : ''} ${f.mode !== 'focus' ? 'is-break' : ''}" data-action="go" data-route="timer" aria-label="Open study timer">
      ${icon(f.mode === 'focus' ? 'timer' : 'coffee')}
      <span class="topbar-timer-text"><span id="topbar-timer-text">${formatTimer(f.remaining)}</span><small>${esc(short)}</small></span>
    </button>`;
  }

  syncPillHtml(): string {
    const meta = getCloudMeta();
    const account = this.ui.account;
    const cloudOn = Boolean(account?.settings.cloud_sync);
    let tone = 'offline';
    let iconName = 'cloud-off';
    let title = 'On this device';
    let sub = 'Log in to sync';
    if (!isOnline()) {
      tone = 'offline';
      iconName = 'cloud-off';
      title = 'Offline mode';
      sub = cloudOn && meta.connected && meta.code
        ? (account ? 'Signed in · syncs when online' : 'Saved here · syncs when online')
        : 'Saved on this device';
    } else if (account && !account.settings.cloud_sync) {
      tone = 'offline';
      iconName = 'cloud-off';
      title = 'This device only';
      sub = 'Cloud sync is off';
    } else if (this.ui.cloudStatus === 'syncing') {
      tone = 'syncing';
      iconName = 'loader-circle';
      title = 'Syncing…';
      sub = 'Talking to Keystone';
    } else if (meta.connected && meta.code && this.ui.cloudUnreachable && this.ui.cloudStatus === 'offline') {
      tone = 'offline';
      iconName = 'cloud-off';
      title = 'Saved on this device';
      sub = 'Syncs when the server is back';
    } else if (meta.connected && meta.code) {
      if (this.ui.cloudStatus === 'error') {
        tone = 'error';
        iconName = 'circle-alert';
        title = 'Sync needs attention';
        sub = 'Open account';
      } else if (this.ui.cloudStatus === 'synced') {
        tone = 'synced';
        iconName = 'cloud-upload';
        title = 'Synced';
        sub = `Account · ${fmtRelative(meta.lastSyncAt)}`;
      } else {
        tone = 'connected';
        iconName = 'cloud';
        title = 'Connected';
        sub = 'Account sync is on';
      }
    } else if (account && account.settings.cloud_sync) {
      tone = 'offline';
      iconName = 'cloud-off';
      title = 'Cloud sync paused';
      sub = 'Open account';
    }
    return `<span class="sync-pill-icon tone-${tone}">${icon(iconName, tone === 'syncing' ? 'spin' : '')}</span><span class="sync-pill-text"><strong>${esc(title)}</strong><small>${esc(sub)}</small></span><span class="sync-pill-dot tone-${tone}"></span>`;
  }

  syncPillIconName(): string {
    const meta = getCloudMeta();
    const account = this.ui.account;
    if (!isOnline()) return 'cloud-off';
    if (account && !account.settings.cloud_sync) return 'cloud-off';
    if (this.ui.cloudStatus === 'syncing') return 'loader-circle';
    if (meta.connected && meta.code && this.ui.cloudUnreachable && this.ui.cloudStatus === 'offline') return 'cloud-off';
    if (meta.connected && meta.code) return this.ui.cloudStatus === 'error' ? 'circle-alert' : this.ui.cloudStatus === 'synced' ? 'cloud-upload' : 'cloud';
    return 'cloud-off';
  }

  renderShell(view: string): string {
    const profile = this.ws.profile!;
    const due = this.analytics.due_now;
    const meta = getCloudMeta();
    const navActive = (route: Route) => this.ui.route === route
      || (route === 'plan' && ['timetable', 'tasks', 'rag', 'examweek'].includes(this.ui.route))
      || (route === 'study' && ['subject', 'subjects', 'knowledge', 'recall', 'videos', 'answers', 'notes'].includes(this.ui.route))
      || (route === 'practice' && ['papers', 'progress', 'pastpapers', 'quiz'].includes(this.ui.route))
      || (route === 'more' && ['tutor', 'coach', 'social', 'research'].includes(this.ui.route));
    const taskBadge = taskBuckets(this.ws, todayKey()).todayCount;
    const socialCache = loadSocialCache();
    const socialBadge = (socialCache?.incoming.length || 0) + (Number(socialCache?.me?.unread_messages) || 0);
    const navBadge = (route: Route) => {
      if (route === 'more' && socialBadge > 0) return `<span class="nav-badge">${socialBadge > 9 ? '9+' : socialBadge}</span>`;
      if (route === 'plan' && taskBadge > 0) return `<span class="nav-badge">${taskBadge > 9 ? '9+' : taskBadge}</span>`;
      return '';
    };
    const sideNav = NAV_GROUPS.map((group) => `<div class="nav-group">
        ${group.label ? `<p class="nav-group-label">${esc(group.label)}</p>` : ''}
        ${group.items.map((item) => {
          const active = navActive(item.route);
          const action = item.route === 'more' ? 'open-more-menu' : 'go';
          return `<button type="button" class="nav-item ${active ? 'is-active' : ''}" data-action="${action}" data-route="${item.route}" ${active ? 'aria-current="page"' : ''}>${icon(item.icon)}<span>${esc(item.label)}</span>${navBadge(item.route)}</button>`;
        }).join('')}
      </div>`).join('');
    const mobileNav = MOBILE_NAV.map((item) => {
      const active = navActive(item.route);
      const action = item.route === 'more' ? 'open-more-menu' : 'go';
      return `<button type="button" class="mobile-nav-item ${active ? 'is-active' : ''}" data-action="${action}" data-route="${item.route}" ${active ? 'aria-current="page"' : ''}>${icon(item.icon)}${navBadge(item.route)}<span>${esc(item.label)}</span></button>`;
    }).join('');

    if (isAndroidPlatform()) return this.renderAndroidShell(view, mobileNav);

    return `<div class="app-shell" style="--paper-dots:1">
      <aside class="sidebar">
        <button type="button" class="brand brand-button" data-action="go" data-route="home" aria-label="Keystone home">
          <span class="brand-mark">${brandMark()}</span>
          <span class="brand-text"><strong>Keystone</strong><small>GCSE STUDY DESK</small></span>
        </button>
        <nav class="nav" aria-label="Main navigation">${sideNav}</nav>
        <div class="sidebar-spacer"></div>
        <button type="button" class="sync-pill" data-action="open-sync" data-sync-pill aria-label="Open sync">${this.syncPillHtml()}</button>
        <button type="button" class="profile-mini" data-action="open-settings">
          <span class="avatar">${avatarContent(profile.name, profileAvatar(this))}</span>
          <span class="profile-mini-text"><strong>${esc(profile.name)}</strong><small>${esc(profile.year_group)} · ${esc(profile.exam_date.slice(0, 4))}</small></span>
          ${icon('settings', 'profile-mini-gear')}
        </button>
      </aside>

      <div class="main-wrap">
        <header class="topbar">
          <button type="button" class="topbar-brand" data-action="go" data-route="home"><span class="brand-mark">${brandMark()}</span><strong>Keystone</strong></button>
          <button type="button" class="search-trigger" data-action="open-palette">
            ${icon('search')}<span class="search-trigger-text">Search…</span><kbd>Ctrl K</kbd>
          </button>
          <div class="topbar-actions">
            ${this.streakChipHtml()}
            ${this.ui.appUpdate.available ? `<button type="button" class="topbar-update-btn" data-action="open-app-update" aria-label="Update Keystone to version ${esc(this.ui.appUpdate.latestVersion)}" title="Update Keystone">${icon('download')}<span>Update</span></button>` : ''}
            ${this.timerChipHtml()}
            <button type="button" class="topbar-date" data-action="go" data-route="timetable" aria-label="Open calendar" title="Open calendar">${icon('calendar-days')} <span>${esc(dateKey(Date.now()) === todayKey() ? new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }).format(new Date()) : '')}</span></button>
            <button type="button" class="icon-btn bordered mobile-sync-btn" data-action="open-sync" data-sync-pill-icon aria-label="Sync status">${icon(this.syncPillIconName())}</button>
            ${this.bellButtonHtml()}
            <button type="button" class="icon-btn bordered desktop-menu-btn" data-action="open-more-menu" data-route="more" aria-label="More pages" title="More pages">${icon('menu')}</button>
            <button type="button" class="topbar-avatar" data-action="open-settings" aria-label="Open settings">${avatarContent(profile.name, profileAvatar(this))}</button>
          </div>
        </header>
        ${this.updateReadyHtml()}
        <main class="main" id="main-scroll">${renderNotices(this)}${view}</main>
      </div>
      <nav class="mobile-nav" aria-label="Mobile navigation">${mobileNav}</nav>
    </div>`;
  }

  /** Native-style title for the Android app bar. */
  private androidScreenTitle(): string {
    const p = this.ws.profile;
    switch (this.ui.route) {
      case 'home':
        return p?.name ? `Hi, ${p.name.trim().split(/\s+/)[0]}` : 'Keystone';
      case 'plan':
        return 'Plan';
      case 'study':
        return 'Study';
      case 'practice':
        return 'Practice';
      case 'more':
        return 'More';
      case 'timer':
      case 'focus':
        return 'Timer';
      case 'tasks':
        return 'Tasks';
      case 'timetable':
        return 'Calendar';
      case 'subjects':
        return 'Subjects';
      case 'subject':
        return this.catalog.find((s) => s.id === this.ui.subjectPage.id)?.short_name || 'Subject';
      case 'rag':
        return 'RAG tracker';
      case 'knowledge':
        return 'Knowledge organisers';
      case 'recall':
        return 'Flashcards';
      case 'papers':
        return 'Exam practice';
      case 'progress':
        return 'Progress';
      case 'notes':
        return 'Notes';
      case 'tutor':
        return 'AI Tutor';
      case 'research':
        return 'Deep research';
      case 'examweek':
        return 'Exam week';
      case 'pastpapers':
        return 'Past papers';
      case 'quiz':
        return 'AI quiz';
      case 'coach':
        return 'Study coach';
      case 'videos':
        return 'Videos';
      case 'answers':
        return 'Model answers';
      case 'social':
        return 'Social';
      default:
        return 'Keystone';
    }
  }

  /**
   * Android app shell: an app bar with Back, the screen title, sync and settings, a single
   * scrolling content area and a fixed bottom navigation bar. It replaces the desktop
   * sidebar/topbar layout so the Android app feels like a native app, not a web page.
   */
  private renderAndroidShell(view: string, mobileNav: string): string {
    const profile = this.ws.profile!;
    const isRoot = MOBILE_NAV.some((item) => item.route === this.ui.route);
    const title = this.androidScreenTitle();
    return `<div class="app-shell android-shell" style="--paper-dots:1">
      <header class="android-appbar">
        ${isRoot
          ? `<span class="android-brand" aria-hidden="true"><span class="brand-mark">${brandMark()}</span></span>`
          : `<button type="button" class="android-back" data-action="android-back" aria-label="Go back">${icon('arrow-left')}</button>`}
        <div class="android-appbar-title"><strong>${esc(title)}</strong></div>
        <div class="android-appbar-actions">
          ${this.streakChipHtml()}
          ${this.ui.appUpdate.available ? `<button type="button" class="icon-btn bordered" data-action="open-app-update" aria-label="Update Keystone to version ${esc(this.ui.appUpdate.latestVersion)}" title="Update Keystone">${icon('download')}</button>` : ''}
          ${this.timerChipHtml()}
          <button type="button" class="icon-btn bordered" data-action="open-sync" data-sync-pill-icon aria-label="Sync status">${icon(this.syncPillIconName(), this.ui.cloudStatus === 'syncing' ? 'spin' : '')}</button>
          ${this.bellButtonHtml()}
          <button type="button" class="android-avatar" data-action="open-settings" aria-label="Open settings">${avatarContent(profile.name, profileAvatar(this))}</button>
        </div>
      </header>
      <main class="main android-main" id="main-scroll">${renderNotices(this)}${view}</main>
      <nav class="mobile-nav android-nav" aria-label="Main navigation">${mobileNav}</nav>
    </div>`;
  }

  refreshSyncPillDom(): void {
    document.querySelectorAll('[data-sync-pill]').forEach((el) => { el.innerHTML = this.syncPillHtml(); });
    document.querySelectorAll('[data-sync-pill-icon]').forEach((el) => { el.innerHTML = icon(this.syncPillIconName(), this.ui.cloudStatus === 'syncing' ? 'spin' : ''); });
    mountIcons();
  }

  /** Leave finished exam results for the library; unfinished attempts stay resumable. */
  clearFinishedPaperResults(): void {
    if (this.ui.papers.attempt?.finished) {
      this.ui.papers.attempt = null;
      this.ui.papers.view = 'library';
    }
  }

  /** Open the side menu (all pages) from More or the top-bar menu button. */
  openSideMenu(): void {
    this.ui.sideMenu = true;
    this.ui.modal = null;
    this.ui.teSelection = null;
    this.ui.teSubjectPick = null;
    this.focusAfter = '.side-menu .side-menu-item';
    this.render();
  }

  go(route: Route): void {
    if (route === 'focus') route = 'timer';
    // More opens the side menu instead of a separate page.
    if (route === 'more') {
      this.openSideMenu();
      return;
    }
    if (!ROUTES.includes(route)) return;
    const previousRoute = this.ui.route;
    if (route === 'papers' || this.ui.route === 'papers') this.clearFinishedPaperResults();
    if (route !== 'timetable') this.ui.calTray = null;
    this.ui.route = route;
    this.ui.modal = null;
    this.ui.sideMenu = false;
    this.persistUi();
    try {
      const hash = `#/${route}`;
      if (isAndroidPlatform()) {
        // Android: tab roots replace the current entry; sub-pages and detail screens push
        // an entry so the hardware Back button steps back through pages like a native app.
        const isRootTab = MOBILE_NAV.some((item) => item.route === route);
        const hadOverlay = this.androidOverlayEntry;
        this.androidOverlayEntry = false;
        if (!hadOverlay && route !== previousRoute && !isRootTab) history.pushState({ ksRoute: route }, '', hash);
        else history.replaceState({ ksRoute: route }, '', hash);
      } else if (window.location.hash !== hash) {
        history.replaceState(null, '', hash);
      }
    } catch { /* ignore */ }
    if (route !== previousRoute) hapticTick();
    if (route === 'notes') this.ensureNoteDraft();
    // Opening Social loads the latest friends, messages, statuses and streaks.
    if (route === 'social' && this.ui.account && localProfile(this).social_enabled) {
      void syncStudyActivity(this);
      void refreshSocial(this);
    }
    if (route === 'subject' && !this.ui.subjectPage.id) {
      this.ui.subjectPage.id = subjectIds(this.ws.profile)[0] || 'chemistry';
    }
    // First visit for this user: open the guided tour on the new navigation.
    if (!this.ui.tour) maybeStartTour(this);
    this.render();
  }

  persistUi(): void {
    saveJson(STORAGE.ui, { route: this.ui.route, focus: this.ui.focus });
  }

  // ----------------------------- instant start -----------------------------

  /** Keep the last full screen so the next cold start paints it before any script or network. */
  scheduleSnapshotSave(delay = 1500): void {
    if (this.snapshotTimer !== null) window.clearTimeout(this.snapshotTimer);
    this.snapshotTimer = window.setTimeout(() => {
      this.snapshotTimer = null;
      this.saveSnapshotNow();
    }, delay);
  }

  saveSnapshotNow(): void {
    if (this.snapshotTimer !== null) {
      window.clearTimeout(this.snapshotTimer);
      this.snapshotTimer = null;
    }
    if (!this.ws?.profile || !this.ui || this.ui.authGate || this.ui.onboarding || this.ui.modal || this.ui.study || this.ui.cover) return;
    try {
      const html = this.root.innerHTML;
      if (html && html.length < 520000) localStorage.setItem(STORAGE.snapshot, html);
    } catch {
      /* storage full: the app still opens normally without the snapshot */
    }
  }

  /** Push a compact snapshot to the Android home screen widgets (debounced). */
  scheduleWidgetSnapshot(delay = 1200): void {
    if (!isMobileShell() || !this.ws?.profile || this.ui.authGate || this.ui.onboarding) return;
    if (this.widgetTimer !== null) window.clearTimeout(this.widgetTimer);
    this.widgetTimer = window.setTimeout(() => {
      this.widgetTimer = null;
      void this.saveWidgetSnapshotNow();
    }, delay);
  }

  async saveWidgetSnapshotNow(): Promise<void> {
    if (!isMobileShell() || !this.ws?.profile) return;
    if (this.widgetTimer !== null) {
      window.clearTimeout(this.widgetTimer);
      this.widgetTimer = null;
    }
    try {
      const snapshot = buildWidgetSnapshot(this);
      await nativeInvoke('widget_save', { dataJson: JSON.stringify(snapshot) });
    } catch (error) {
      console.warn('Could not update Android home screen widgets', error);
    }
  }

  /** Open the page a widget tapped (tasks or timetable) when the app comes to the front. */
  async consumeWidgetRoute(): Promise<void> {
    if (!isMobileShell() || !this.ws?.profile || this.ui.onboarding) return;
    try {
      const route = (await takeWidgetLaunchRoute()) as string;
      if (!route) return;
      if (route === 'admin' && this.ui.account?.is_admin) {
        this.ui.modal = 'admin';
        this.render();
        void import('./actions-admin').then((m) => m.loadAdmin(this));
        return;
      }
      if (route === 'friends' || route === 'social') {
        this.ui.social.tab = 'friends';
        this.ui.social.chatWith = '';
        this.ui.modal = null;
        this.go('social');
        void refreshSocial(this);
        return;
      }
      if (route === 'settings') {
        this.ui.modal = 'settings';
        this.ui.settingsTab = 'profile';
        this.render();
        return;
      }
      if (!ROUTES.includes(route as Route)) return;
      if (route === this.ui.route && this.ui.modal === null && !this.ui.study) return;
      this.go(route as Route);
    } catch (error) {
      console.warn('Could not read the widget launch route', error);
    }
  }

  // ----------------------------- state helpers -----------------------------

  applyState(state?: Workspace): void {
    if (state) {
      this.ws = state;
      invalidateDocs();
    }
  }

  syncWsFromEngine(): void {
    this.ws = JSON.parse(stateJson()) as Workspace;
  }

  refreshAnalytics(): void {
    try {
      const res = command<{ analytics: Analytics }>('analytics', { tz_offset_minutes: new Date().getTimezoneOffset() });
      this.analytics = res.data.analytics;
    } catch (error) {
      console.warn('Analytics failed', error);
    }
  }

  isTyping(): boolean {
    const ae = document.activeElement as HTMLElement | null;
    if (!ae) return false;
    return ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.tagName === 'SELECT' || ae.isContentEditable;
  }

  // ----------------------------- toasts -----------------------------

  toastItemsHtml(): string {
    return this.ui.toasts.map((t) => `<div class="toast toast-${t.kind}" role="status">
      <span class="toast-icon">${icon(t.kind === 'success' ? 'check' : t.kind === 'error' ? 'circle-alert' : 'info')}</span>
      <span class="toast-message">${esc(t.message)}</span>
      ${t.action && t.actionLabel ? `<button type="button" class="toast-action" data-action="${esc(t.action)}">${esc(t.actionLabel)}</button>` : ''}
      <button type="button" class="toast-close" data-action="toast-dismiss" data-id="${esc(t.id)}" aria-label="Dismiss">${icon('x')}</button>
    </div>`).join('');
  }

  refreshToasts(): void {
    const root = document.getElementById('toast-root');
    if (root) {
      root.innerHTML = this.toastItemsHtml();
      mountIcons();
    }
  }

  toast(message: string, kind: 'success' | 'error' | 'info' = 'success', options?: { action?: string; actionLabel?: string; duration?: number }): void {
    const id = uid('toast');
    const item = options?.action && options.actionLabel
      ? { id, message, kind, action: options.action, actionLabel: options.actionLabel }
      : { id, message, kind };
    this.ui.toasts = [...this.ui.toasts.slice(-3), item];
    this.refreshToasts();
    window.setTimeout(() => this.dismissToast(id), options?.duration ?? (kind === 'error' ? 6500 : 4200));
  }

  dismissToast(id: string): void {
    if (!this.ui.toasts.some((t) => t.id === id)) return;
    this.ui.toasts = this.ui.toasts.filter((t) => t.id !== id);
    this.refreshToasts();
  }

  // ----------------------------- modals / overlays -----------------------------

  closeModal(): void {
    this.ui.modal = null;
    this.ui.sideMenu = false;
    this.ui.teSelection = null;
    this.ui.teSubjectPick = null;
    this.ui.weeklyEdit = null;
    this.ui.subjectModalId = null;
    this.ui.cardDraft = null;
    this.ui.deckDraft = null;
    this.ui.taskDraft = null;
    this.ui.taskListDraft = null;
    this.ui.revBlockId = null;
    this.ui.revBlockSubject = '';
    this.ui.calEventDraft = null;
    this.ui.aiCards = null;
    this.ui.importError = '';
    this.ui.importErrorSettings = '';
    this.render();
  }

  openPalette(): void {
    this.ui.modal = 'palette';
    this.ui.paletteQuery = '';
    this.focusAfter = '#palette-input';
    this.render();
  }

  closePalette(): void {
    if (this.ui.modal !== 'palette') return;
    this.ui.modal = null;
    this.render();
  }

  // ----------------------------- notes -----------------------------

  refreshNoteLinks(): void {
    const draft = this.ui.notes.draft;
    if (!draft) {
      this.ui.noteLinks = null;
      return;
    }
    try {
      const res = command<{ links: NoteLinks }>('links_for', { note_id: draft.id });
      this.ui.noteLinks = res.data.links;
    } catch {
      this.ui.noteLinks = null;
    }
  }

  loadNoteDraft(note: Note): void {
    this.ui.notes.selectedId = note.id;
    this.ui.notes.editingBlock = null;
    clearLiveCache();
    this.ui.notes.draft = {
      id: note.id,
      title: note.title,
      body: note.body,
      folder: note.folder,
      tags: note.tags.join(', '),
      dirty: false,
      saveState: 'saved',
    };
    this.refreshNoteLinks();
  }

  ensureNoteDraft(preferredId?: string | null, force = false): void {
    const notes = activeNotes(this.ws);
    if (notes.length === 0) {
      this.ui.notes.selectedId = null;
      this.ui.notes.draft = null;
      this.ui.noteLinks = null;
      return;
    }
    const draft = this.ui.notes.draft;
    if (!force && draft && notes.some((n) => n.id === draft.id)) {
      const current = notes.find((n) => n.id === draft.id) as Note;
      const inScope = this.ui.notes.subjectFilter === 'all' || noteBelongsToSubject(this, current, this.ui.notes.subjectFilter);
      if (this.ui.route !== 'notes' || inScope) return;
    }
    let note = notes.find((n) => n.id === (preferredId || this.ui.notes.selectedId));
    if (!note && this.ui.notes.subjectFilter !== 'all') {
      note = notes.find((n) => noteBelongsToSubject(this, n, this.ui.notes.subjectFilter));
    }
    if (!note && !preferredId && this.ui.notes.tagFilter) {
      const tag = this.ui.notes.tagFilter.toLowerCase();
      note = notes.find((n) => n.tags.some((t) => t.toLowerCase() === tag) || n.body.toLowerCase().includes(`#${tag}`));
    }
    if (!note) note = notes[0];
    this.loadNoteDraft(note);
  }

  noteSaveLabelHtml(): string {
    const d = this.ui.notes.draft;
    if (!d) return '';
    if (d.saveState === 'saving') return `<span class="save-state is-saving">${icon('loader-circle', 'spin')} Saving…</span>`;
    if (d.saveState === 'unsaved') return `<span class="save-state is-unsaved">${icon('circle')} Unsaved changes</span>`;
    if (d.saveState === 'error') return `<span class="save-state is-error">${icon('circle-alert')} Could not save</span>`;
    return `<span class="save-state is-saved">${icon('check')} Saved</span>`;
  }

  updateNoteSaveDom(): void {
    const el = document.getElementById('note-save-state');
    if (el) {
      el.innerHTML = this.noteSaveLabelHtml();
      mountIcons();
    }
  }

  refreshNotePreviewDom(): void {
    const el = document.getElementById('note-live');
    if (el) {
      el.innerHTML = renderNoteLiveBodyHtml(this);
      mountIcons();
    }
    const preview = document.getElementById('note-preview');
    const draft = this.ui.notes.draft;
    if (preview && draft) {
      const known = new Set(activeNotes(this.ws).map((n) => n.title.toLowerCase()));
      preview.innerHTML = renderMarkdown(draft.body, known);
      mountIcons();
    }
  }

  refreshNoteListDom(): void {
    const el = document.getElementById('note-list-items');
    if (!el) return;
    el.innerHTML = renderNoteListHtml(this);
    const count = document.querySelector('.note-count');
    if (count) {
      const total = activeNotes(this.ws).filter((n) => noteBelongsToSubject(this, n, this.ui.notes.subjectFilter)).length;
      const shown = el.querySelectorAll('.note-item').length;
      count.textContent = shown === total ? `${total} note${total === 1 ? '' : 's'}` : `${shown} of ${total} notes`;
    }
    mountIcons();
  }

  scheduleNoteSave(): void {
    if (this.noteTimer) window.clearTimeout(this.noteTimer);
    this.noteTimer = window.setTimeout(() => {
      this.noteTimer = null;
      this.saveNoteNow();
    }, 650);
  }

  saveNoteNow(): void {
    const d = this.ui.notes.draft;
    if (!d) return;
    if (this.noteTimer) {
      window.clearTimeout(this.noteTimer);
      this.noteTimer = null;
    }
    if (!d.dirty) return;
    d.saveState = 'saving';
    this.updateNoteSaveDom();
    try {
      const res = command<{ note: Note }>('upsert_note', {
        input: { id: d.id, title: d.title.trim() || 'Untitled', body: d.body, folder: d.folder, tags: parseTags(d.tags) },
      });
      this.applyState(res.state);
      d.dirty = false;
      d.saveState = 'saved';
      if (!d.title.trim()) d.title = res.data.note.title;
      this.updateNoteSaveDom();
      this.refreshNoteListDom();
      this.scheduleCloudSync();
    } catch (error) {
      d.saveState = 'error';
      this.updateNoteSaveDom();
      this.toast(errorMessage(error), 'error');
    }
  }

  flushNoteSave(): void {
    if (this.ui.notes.draft?.dirty) this.saveNoteNow();
  }

  // ----------------------------- cloud sync -----------------------------

  scheduleCloudSync(): void {
    const meta = getCloudMeta();
    if (!meta.connected || !meta.autoSync || !meta.code) return;
    if (this.cloudTimer) window.clearTimeout(this.cloudTimer);
    this.cloudTimer = window.setTimeout(() => {
      this.cloudTimer = null;
      void this.syncCloud(false);
    }, 900);
  }

  private clearCloudRetry(): void {
    if (this.cloudRetryTimer !== null) {
      window.clearTimeout(this.cloudRetryTimer);
      this.cloudRetryTimer = null;
    }
  }

  /** Retry a failed background sync with growing waits, so changes reach the server without a manual tap. */
  private scheduleCloudRetry(): void {
    const meta = getCloudMeta();
    if (!meta.connected || !meta.code || !meta.autoSync || !isOnline()) return;
    if (this.cloudRetryTimer !== null) return;
    const delay = this.cloudRetryDelay;
    this.cloudRetryDelay = Math.min(60000, this.cloudRetryDelay * 2);
    this.cloudRetryTimer = window.setTimeout(() => {
      this.cloudRetryTimer = null;
      const now = getCloudMeta();
      if (now.connected && now.code && now.autoSync && isOnline() && !this.cloudSyncing) void this.syncCloud(false);
    }, delay);
  }

  async syncCloud(manual = true): Promise<void> {
    const meta = getCloudMeta();
    if (!meta.connected || !meta.code) {
      if (manual) this.toast('Sign in and turn on cloud sync first.', 'info');
      return;
    }
    if (!isOnline()) {
      // Offline mode: everything is already saved in this browser. The online event retries this sync.
      this.clearCloudRetry();
      this.ui.cloudStatus = 'offline';
      this.ui.cloudUnreachable = false;
      this.ui.cloudMessage = 'You are offline. Changes are saved on this device and sync when you reconnect.';
      if (manual && !this.isTyping()) this.render();
      else this.refreshSyncPillDom();
      if (manual) this.toast('You are offline. Your work is saved here and will sync when you reconnect.', 'info');
      return;
    }
    if (this.cloudSyncing) {
      // A sync is already running: remember that another pass is needed so edits made
      // during a slow request are not dropped (and a manual click still runs and reports).
      this.cloudQueued = true;
      if (manual) this.cloudQueuedManual = true;
      return;
    }
    this.cloudSyncing = true;
    this.ui.cloudStatus = 'syncing';
    this.ui.cloudUnreachable = false;
    this.ui.cloudMessage = '';
    if (manual && !this.isTyping()) this.render();
    else this.refreshSyncPillDom();
    let applied = 0;
    const hadProfile = Boolean(this.ws.profile);
    let restored = false;
    try {
      // Profile edits (bio, avatar, tags, badges, privacy) travel with every cloud sync.
      if (this.ui.account) await pushLocalProfile(this).catch(() => false);
      const recordsRes = command<{ records: SyncRecord[] }>('sync_records');
      let since = meta.cursor;
      const pending = this.ui.account && this.ui.account.settings.cloud_sync ? loadPendingRestore() : null;
      if (pending && this.ui.account && (!pending.accountEmail || pending.accountEmail === this.ui.account.user.email)) {
        // A backup was restored while offline: put those records on the server before syncing.
        await accountRestoreCloud(pending.records);
        clearPendingRestore();
        since = 0;
        saveCloudMeta({ ...meta, cursor: 0, connected: true });
      }
      const response = await syncTransport(workspaceIdFor(meta.code), since, recordsRes.data.records);
      const mergeRes = command<{ summary: MergeSummary }>('merge_records', { records: response.records });
      this.applyState(mergeRes.state);
      applied = mergeRes.data.summary.applied;
      if (applied > 0) {
        applyTheme();
        // Pick up synced Pomodoro settings (the timer form reads app.ui.pomodoro).
        try { this.ui.pomodoro = clampConfig(loadPomo().config); } catch { /* keep the current settings */ }
      }
      const next = { ...meta, cursor: response.cursor, lastSyncAt: Date.now(), connected: true };
      saveCloudMeta(next);
      this.ui.cloudStatus = 'synced';
      this.ui.cloudUnreachable = false;
      this.ui.cloudMessage = `Synced ${fmtRelative(next.lastSyncAt)}`;
      // Sessions merged from another device are merged on the server too, so streaks stay true.
      if (this.ui.account) void syncStudyActivity(this);
      this.cloudRetryDelay = 4000;
      this.clearCloudRetry();
      if (applied > 0) {
        this.refreshAnalytics();
        if (this.ui.notes.draft && !this.ui.notes.draft.dirty) this.ensureNoteDraft(this.ui.notes.draft.id, true);
      }
      if (!hadProfile && this.ws.profile) {
        // A fresh device pulled an existing workspace: skip onboarding and open the restored desk.
        restored = true;
        markWorkspaceTouched();
        this.ui.onboarding = null;
        this.ui.modal = null;
        this.ensureNoteDraft(null, true);
        this.ui.route = 'home';
        try { history.replaceState(null, '', '#/home'); } catch { /* ignore */ }
        this.persistUi();
        this.toast('Workspace restored from sync. Welcome back!', 'success');
      } else if (manual) {
        // The server echoes back our own pushed records, so "received but nothing applied" means we are up to date.
        this.toast(response.records.length > 0 && applied === 0
          ? 'Synced — your changes are on the server and up to date.'
          : response.records.length > 0
            ? `Synced · ${plural(applied, 'update')} applied from ${plural(response.records.length, 'server change')}.`
            : 'Synced — already up to date.', 'success');
      }
    } catch (error) {
      if (!isOnline()) {
        this.ui.cloudStatus = 'offline';
        this.ui.cloudUnreachable = false;
        this.ui.cloudMessage = 'You are offline. Changes are saved on this device and sync when you reconnect.';
        if (manual) this.toast('You are offline. Your work is saved here and syncs when you reconnect.', 'info');
      } else if (isSyncUnreachable(error)) {
        // Normal offline use: the server (or the network path to it) is down for now.
        // Everything is saved on this device and sync retries by itself; do not shout an error.
        this.ui.cloudStatus = 'offline';
        this.ui.cloudUnreachable = true;
        this.ui.cloudMessage = 'Saved on this device. Sync will try again when the server is back.';
        this.scheduleCloudRetry();
        if (manual && !this.isTyping()) {
          this.toast('Saved on this device. Sync will try again when the server is back.', 'info');
        }
      } else {
        this.ui.cloudStatus = 'error';
        this.ui.cloudUnreachable = false;
        this.ui.cloudMessage = errorMessage(error);
        // Keep trying in the background: a short dropout or a sleeping server must not stop sync.
        this.scheduleCloudRetry();
        if (manual || !this.isTyping()) this.toast(`Sync failed: ${this.ui.cloudMessage}`, 'error');
      }
    } finally {
      this.cloudSyncing = false;
      const typing = this.isTyping() || this.ui.notes.draft?.dirty === true;
      if (manual || restored || (!typing && this.ui.modal !== 'ai-cards')) {
        this.render();
      } else {
        this.refreshSyncPillDom();
      }
      if (this.cloudQueued) {
        const runManual = this.cloudQueuedManual;
        this.cloudQueued = false;
        this.cloudQueuedManual = false;
        void this.syncCloud(runManual);
      }
    }
  }

  /**
   * Manual "Sync now": push and pull changes, reload the account, friends and study totals,
   * and check for a newer app or server version.
   */
  async syncNow(): Promise<void> {
    this.flushNoteSave();
    await this.syncCloud(true);
    if (!isOnline()) return;
    // Reload the account after the profile push above, so this device shows the saved profile too.
    await pushLocalProfile(this).catch(() => false);
    await this.loadAccount().catch(() => undefined);
    if (this.ui.account) {
      await syncStudyActivity(this);
      await refreshSocial(this);
    }
    const info = await fetchServerInfo().catch(() => null);
    if (info) {
      const serverNewer = isNewerVersion(info.version, this.version);
      this.serverInfo = info;
      if (isAppShell()) {
        if (serverNewer) await checkAppUpdate(this);
        else await maybeAutoCheckAppUpdate(this);
      } else {
        this.ui.newVersion = info.version !== this.version ? info.version : '';
        if (serverNewer) void notifyUpdateAvailable(this, info.version);
      }
    } else if (isAppShell()) {
      await maybeAutoCheckAppUpdate(this);
    }
    if (!this.isTyping()) this.render();
  }

  /** React to the browser or device going offline or coming back online. */
  async handleConnectivityChange(online: boolean): Promise<void> {
    const rerender = this.ui.route === 'tutor' || this.ui.modal === 'settings' || this.ui.modal === 'sync' || this.ui.modal === 'vault';
    if (online) {
      this.clearCloudRetry();
      this.cloudRetryDelay = 4000;
      if (isAppShell()) void maybeAutoCheckAppUpdate(this);
      this.serverInfo = (await fetchServerInfo()) ?? this.serverInfo;
      // Validate the saved session first. The app may have opened offline (so the account was
      // restored from the local cache), or the server session may have ended while away.
      if (!isGuestMode()) await this.loadAccount().catch(() => undefined);
      profileOnReconnect(this);
      notificationsOnResume(this);
      const meta = getCloudMeta();
      if (rerender) this.render();
      else this.refreshSyncPillDom();
      // Push any edits made while offline. Never sync when the server said the session ended.
      if (meta.connected && meta.code && this.ws.profile && !this.ui.onboarding && !this.ui.authGate) void this.syncCloud(false);
    } else {
      this.ui.cloudStatus = 'offline';
      this.ui.cloudMessage = 'You are offline. Everything is saved on this device and will sync when you reconnect.';
      if (rerender) this.render();
      else this.refreshSyncPillDom();
    }
  }

  // ----------------------------- obsidian vault -----------------------------

  /** Quiet two-way vault sync when Keystone opens or the tab becomes visible again. */
  async autoVaultSync(reason: 'boot' | 'focus'): Promise<void> {
    if (!this.ws.profile || this.ui.authGate || this.ui.onboarding || this.ui.study || this.vaultAutoBusy) return;
    const now = Date.now();
    if (reason === 'focus' && now - this.vaultAutoAt < 3000) return;
    const native = isTauri() && !isMobileShell();
    const info = getVaultInfo();
    const armed = native ? info.mode === 'native' && info.connected : info.mode === 'browser';
    if (!armed) return;
    this.vaultAutoBusy = true;
    this.vaultAutoAt = now;
    try {
      this.flushNoteSave();
      const res = native ? await syncNativeVault() : await restoreBrowserVault();
      if (!res) return;
      if ('needsPermission' in res) {
        if (this.ui.modal === 'vault') this.render();
        return;
      }
      this.finishVaultSync(res.name, res.plan, native ? 'native' : 'folder', reason);
    } catch (error) {
      const message = errorMessage(error);
      this.ui.vaultResult = { mode: native ? 'native' : 'folder', message: `Vault sync failed: ${message}`, error: true };
      if (this.ui.modal === 'vault') {
        this.toast(message, 'error');
        this.render();
      } else {
        console.warn('Vault sync skipped:', message);
      }
    } finally {
      this.vaultAutoBusy = false;
    }
  }

  /** Apply a completed vault sync to the in-memory workspace and the interface. */
  finishVaultSync(name: string, plan: VaultPlan, mode: 'folder' | 'native', reason: 'boot' | 'focus' | 'manual'): void {
    this.syncWsFromEngine();
    this.refreshAnalytics();
    const draft = this.ui.notes.draft;
    if (!draft || !draft.dirty) this.ensureNoteDraft(draft?.id, true);
    const changed = plan.imported.length + plan.exported.length + plan.remove_paths.length > 0;
    const message = vaultResultMessage(plan, name);
    if (changed || this.ui.modal === 'vault') {
      this.ui.vaultResult = { mode, name, plan, message };
    }
    if (changed) this.scheduleCloudSync();
    if (reason !== 'manual') {
      if (changed) this.toast(message, 'success');
      const typing = this.isTyping() || this.ui.notes.draft?.dirty === true;
      if (this.ui.modal === 'vault' || (changed && !typing && (reason === 'focus' || this.ui.route === 'notes'))) this.render();
    }
  }

  // ----------------------------- study -----------------------------

  loadStudyPreviews(): void {
    const s = this.ui.study;
    if (!s || s.done) return;
    const card = s.queue[s.index];
    if (!card) return;
    try {
      const res = command<{ previews: { rating: number; label: string; due_at: number }[] }>('card_previews', { card_id: card.id });
      s.previews = res.data.previews;
    } catch {
      s.previews = [];
    }
  }

  startStudy(opts: { deckId?: string; subjectId?: string; limit: number; modeLabel: string; excludeSubjectIds?: string[] }): void {
    try {
      const profile = this.ws.profile;
      // Combined Science cards live in the combined-science deck, but the app shows Biology,
      // Chemistry and Physics as separate subjects. Pull the due queue and filter it here.
      const mappedScience = Boolean(profile && profile.science_route === 'combined' && opts.subjectId && ['biology', 'chemistry', 'physics'].includes(opts.subjectId));
      const res = command<{ queue: Card[] }>('study_queue', {
        deck_id: opts.deckId ?? null,
        subject_id: mappedScience ? null : opts.subjectId ?? null,
        limit: mappedScience ? 200 : opts.limit,
      });
      const excluded = new Set(opts.excludeSubjectIds || []);
      let queue = res.data.queue;
      if (mappedScience && profile && opts.subjectId) queue = queue.filter((c) => cardMatchesSubject(c, opts.subjectId || '', profile));
      if (excluded.size > 0) queue = queue.filter((c) => !c.subject_id || !excluded.has(c.subject_id));
      queue = queue.slice(0, opts.limit);
      if (queue.length === 0) {
        this.toast('Nothing is due in that queue right now. Try another deck or come back later.', 'info');
        return;
      }
      this.ui.study = {
        queue,
        index: 0,
        revealed: false,
        choicePick: null,
        logIds: [],
        modeLabel: opts.modeLabel,
        deckId: opts.deckId,
        subjectId: opts.subjectId,
        startedAt: Date.now(),
        ratings: [],
        done: false,
        previews: [],
        ai: null,
      };
      this.loadStudyPreviews();
      this.ui.modal = null;
      this.ui.paletteQuery = '';
      this.render();
    } catch (error) {
      this.toast(errorMessage(error), 'error');
    }
  }

  /** Start a study session from a chosen set of cards (for example one topic), due or not. */
  startCardSession(opts: { cards: Card[]; modeLabel: string; subjectId?: string }): void {
    const queue = opts.cards.filter((c) => !c.deleted && !c.suspended).slice(0, 80);
    if (queue.length === 0) {
      this.toast('There are no cards in that group yet.', 'info');
      return;
    }
    this.ui.study = {
      queue,
      index: 0,
      revealed: false,
      choicePick: null,
      logIds: [],
      modeLabel: opts.modeLabel,
      deckId: undefined,
      subjectId: opts.subjectId,
      startedAt: Date.now(),
      ratings: [],
      done: false,
      previews: [],
      ai: null,
    };
    this.loadStudyPreviews();
    this.ui.modal = null;
    this.ui.paletteQuery = '';
    this.render();
  }

  startSmartMix(): void {
    const goal = this.ws.profile?.daily_goal ?? 20;
    const sprint = this.ws.profile ? examSprint(this.ws.profile) : null;
    const limit = sprint?.active ? Math.max(goal, sprint.sprintGoal) : goal;
    // Paused subjects (revision load 0) are never quizzed in Smart Mix. Open a deck or subject by hand instead.
    let excludeSubjectIds: string[] = [];
    const profile = this.ws.profile;
    if (profile) {
      const config = loadRevisionStore().config;
      const expanded = subjectIds(profile).flatMap((id) => (id === 'combined-science' ? ['biology', 'chemistry', 'physics'] : [id]));
      const paused = expanded.filter((id) => revisionLoad(config, id) === 0);
      if (expanded.length > 0 && paused.length >= expanded.length) {
        this.toast('Every subject is paused. Turn a subject on in Settings → Revision load, or open a deck by hand.', 'info');
        return;
      }
      excludeSubjectIds = [...paused];
      const sciences = ['biology', 'chemistry', 'physics'];
      if (sciences.every((id) => paused.includes(id))) excludeSubjectIds.push('combined-science');
    }
    this.startStudy({ limit: Math.max(5, Math.min(200, limit)), modeLabel: sprint?.active ? 'Smart Mix · exam sprint' : 'Smart Mix', excludeSubjectIds });
  }

  // ----------------------------- focus timer -----------------------------

  focusTick(): void {
    const focus = this.ui.focus;
    if (focus.running) {
      // Use a wall-clock deadline: background tabs and locked phones throttle intervals,
      // but the countdown must still match real time.
      if (!focus.endsAt) focus.endsAt = Date.now() + focus.remaining * 1000;
      focus.remaining = Math.max(0, Math.min(focus.total, Math.ceil((focus.endsAt - Date.now()) / 1000)));
      const text = formatTimer(focus.remaining);
      for (const id of ['focus-timer-display', 'pomodoro-display', 'topbar-timer-text']) {
        const el = document.getElementById(id);
        if (el) el.textContent = text;
      }
      const ring = document.querySelector('.pomo-ring-fill') as SVGCircleElement | null;
      if (ring) {
        const circ = 2 * Math.PI * 92;
        const frac = focus.total > 0 ? focus.remaining / focus.total : 0;
        ring.setAttribute('stroke-dashoffset', (circ * (1 - frac)).toFixed(1));
      }
      if (focus.remaining <= 0) {
        const done = completeFocusBlock(this);
        this.toast(done.message, 'success');
        if (['focus', 'tasks', 'study', 'subject', 'home', 'timetable'].includes(this.ui.route)) this.render();
      }
    }
    updatePaperTimer(this);
    updateCoverTimer(this);
    // While a chat is open on the Social page, quietly load new messages every few seconds.
    if (this.ui.route === 'social' && this.ui.social.tab === 'messages' && this.ui.social.chatWith && this.ui.account && !this.ui.modal && !this.ui.study && isOnline()) {
      void this.pollSocialChat();
    }
    void checkStudyBlocks(this);
  }

  /** Refresh the open chat without a spinner or a screen jump. */
  async pollSocialChat(): Promise<void> {
    const s = this.ui.social;
    if (!s.chatWith || s.loadingChat || s.sending || !isOnline()) return;
    const now = Date.now();
    if (now - s.chatCheckedAt < 8000) return;
    s.chatCheckedAt = now;
    const withId = s.chatWith;
    try {
      const messages = await fetchSocialMessages(withId);
      if (this.ui.social.chatWith !== withId) return;
      const same = messages.length === this.socialMessages.length && messages.every((m, i) => m.id === this.socialMessages[i]?.id && m.body === this.socialMessages[i]?.body);
      if (same) return;
      // Do not swap the message list under the student's cursor. Keep the old list until
      // the next poll after they stop typing, then show everything that arrived.
      if (this.ui.route === 'social' && this.ui.social.tab === 'messages' && this.isTyping()) {
        void refreshSocial(this);
        return;
      }
      this.socialMessages = messages;
      this.render();
      void refreshSocial(this);
    } catch {
      /* stay quiet while polling: the chat still shows the last messages */
    }
  }

  /** Read the signed-in account from the website server, when Keystone is served over HTTP. */
  async loadAccount(): Promise<void> {
    try {
      const res = await apiFetch('/api/auth/me', { cache: 'no-store' });
      // The server answered. 401/403 or authenticated:false means the session really ended.
      // Any other failed status (for example a 502 while updating) keeps the saved account.
      if (res.status === 401 || res.status === 403) {
        this.endCachedSession();
        return;
      }
      if (!res.ok) return;
      const data = (await res.json()) as Partial<AccountPayload> & { authenticated?: boolean };
      if (data.token) saveAuthToken(data.token);
      if (!data.authenticated || !data.user || !data.code) {
        this.endCachedSession();
        return;
      }
      const outcome = await this.applyAccountSession(data as AccountPayload);
      if (this.ui) {
        // The session was checked in the background after an instant start: open the desk now,
        // unless an emailed reset link is open on screen.
        if (this.ui.account && !this.isResetFlow()) this.ui.authGate = false;
        if (!this.isTyping()) this.render();
        else this.refreshSyncPillDom();
      }
      if (outcome === 'needs-sync') window.setTimeout(() => void this.syncCloud(false), 300);
    } catch {
      // Local-only shell or offline: keep the saved account and keep working on this device.
    }
  }

  /** The server confirmed the session ended: forget the saved account and show sign in. */
  /** Settings tab asked for by a link such as ?settings=emails (opened once the account is known). */
  pendingSettingsTab = '';

  /** Open the Settings tab named in a deep link (`?settings=emails`). */
  openPendingSettings(): void {
    const tab = this.pendingSettingsTab;
    this.pendingSettingsTab = '';
    if (!tab) return;
    const allowed = ['profile', 'personalisation', 'notifications', 'emails', 'security', 'ai', 'timetable', 'data', 'about'];
    this.ui.settingsTab = (allowed.includes(tab) ? tab : 'profile') as typeof this.ui.settingsTab;
    this.ui.modal = 'settings';
    this.render();
    void import('./actions-account').then((m) => m.loadAccountSettingsTab(this));
  }

  /** True while an emailed reset link is open. It keeps its screen even when signed in. */
  isResetFlow(): boolean {
    return this.ui.authMode === 'reset' && Boolean(this.ui.authFlow.resetToken);
  }

  /** Check an emailed reset link and show the form or an expired message. */
  async checkResetLink(): Promise<void> {
    const flow = this.ui.authFlow;
    if (!flow.resetToken || this.ui.authMode !== 'reset' || flow.resetChecked) return;
    let valid = false;
    try {
      valid = await accountResetCheck(flow.resetToken);
    } catch {
      valid = false;
    }
    flow.resetChecked = true;
    if (!valid && this.ui.authMode === 'reset') {
      this.ui.authError = 'That reset link is not valid or has expired. Ask for a new link.';
      this.ui.authMode = 'forgot';
      flow.message = '';
    }
    this.render();
  }

  private endCachedSession(): void {
    clearAccountCache();
    this.ui.account = null;
    if (this.serverInfo) {
      this.serverInfo = { status: this.serverInfo.status, name: this.serverInfo.name, version: this.serverInfo.version };
    }
    resetAccountPanels(this);
    if (isGuestMode()) return;
    if (!this.ui.authGate) {
      this.ui.authGate = true;
      this.ui.onboarding = null;
      this.ui.modal = null;
      this.ui.syncTab = 'sync';
      if (!this.isTyping()) this.render();
    }
  }

  /** Apply an account reply to the UI state. Also used to restore the offline account cache. */
  applyAccountPayload(data: AccountPayload): void {
    const cloudSync = data.settings?.cloud_sync !== false;
    const prevEmail = this.ui.account?.user.email || '';
    if (data.user?.email && data.user.email !== prevEmail) resetAccountPanels(this);
    this.ui.account = {
      authenticated: true,
      user: data.user,
      code: data.code,
      workspace: data.workspace || '',
      settings: { cloud_sync: cloudSync },
      is_admin: Boolean(data.is_admin),
      is_owner: Boolean(data.is_owner),
      role: data.role,
      tags: data.tags || [],
      permissions: data.permissions || [],
      profile: data.profile,
      plan: data.plan,
      two_factor: Boolean(data.two_factor),
      email_ready: Boolean(data.email_ready),
      email_prefs: data.email_prefs,
    };
    if (data.profile) applyServerProfile(this, data);
    this.ui.authGate = false;
  }

  /**
   * Apply an account reply from /api/auth/*: store who is signed in and decide how this device
   * should sync. Returns 'needs-sync' when the caller should start a sync.
   */
  async applyAccountSession(data: AccountPayload): Promise<'adopted' | 'needs-sync' | 'opted-out'> {
    this.applyAccountPayload(data);
    const cloudSync = data.settings?.cloud_sync !== false;
    // Remember the account on this device so a reload or restart without a connection stays signed in.
    saveAccountCache(data);
    if (data.restored_from_delete) {
      this.toast('Welcome back! Your account and all your work were restored.', 'success');
    }
    const meta = getCloudMeta();
    // App shells get a bearer token at sign-in; /api/auth/me replies do not repeat it, so keep
    // the stored token for the same account and drop it when a different account signs in.
    const sessionToken = typeof data.token === 'string' && data.token ? data.token : meta.code === data.code ? meta.sessionToken || '' : '';
    if (!cloudSync) {
      // The account opted out of server storage: keep everything on this device.
      if (meta.code && meta.code !== data.code && this.ws.profile) {
        // A shared device holds another student's work. This account has no server copy,
        // so start clean instead of leaving the previous student's desk on screen.
        await clearNativeStorage();
        clearDeviceWorkspace();
        saveCloudMeta({ code: data.code, autoSync: meta.autoSync !== false, connected: false, cursor: 0, lastSyncAt: null, sessionToken });
        window.location.reload();
        return 'adopted';
      }
      // Keep the account code, server and app-shell session token even while cloud sync
      // is off, so turning sync on later (and the next app start) uses this account.
      saveCloudMeta({
        code: data.code,
        autoSync: meta.autoSync !== false,
        connected: false,
        cursor: 0,
        lastSyncAt: null,
        sessionToken,
      });
      this.ui.syncDraft.code = data.code;
      this.ui.cloudStatus = 'offline';
      this.ui.cloudMessage = '';
      return 'opted-out';
    }
    if (meta.code && meta.code !== data.code && this.ws.profile) {
      // Another Keystone account's workspace is on this device (for example a shared school PC).
      // Never upload one student's work into another student's account.
      await this.adoptAccountWorkspace(data.code, sessionToken);
      return 'adopted';
    }
    // The account's sync code links every device and browser the student signs in on:
    // a fresh browser pulls the account's work, and local-only work is merged on the first sync.
    const same = meta.code === data.code && meta.connected;
    if (!same && this.ws.profile && isWorkspaceUntouched()) {
      // This device still has only the starter workspace. When the account already has work,
      // join cleanly and open the account's copy instead of merging duplicates into it.
      try {
        const remote = await syncTransport(workspaceIdFor(data.code), 0, []);
        if (remote.records.length > 0) {
          this.ws = replaceWorkspaceFromRecords(remote.records);
          invalidateDocs();
          applyTheme();
          try { this.ui.pomodoro = clampConfig(loadPomo().config); } catch { /* keep the current settings */ }
          this.ui.notes.draft = null;
          this.ui.notes.selectedId = null;
          this.ensureNoteDraft(null, true);
          this.refreshAnalytics();
          saveCloudMeta({ code: data.code, autoSync: meta.autoSync !== false, connected: true, cursor: remote.cursor, lastSyncAt: Date.now(), sessionToken });
          this.ui.syncDraft.code = data.code;
          this.ui.cloudStatus = 'synced';
          this.ui.cloudMessage = '';
          markWorkspaceTouched();
          this.persistUi();
          return 'adopted';
        }
      } catch {
        // Could not reach the server yet: fall through and merge on the next sync.
      }
    }
    saveCloudMeta({
      code: data.code,
      autoSync: meta.autoSync !== false,
      connected: true,
      cursor: same ? meta.cursor : 0,
      lastSyncAt: same ? meta.lastSyncAt : null,
      sessionToken,
    });
    this.ui.syncDraft.code = data.code;
    return 'needs-sync';
  }

  /**
   * Open the signed-in account's workspace on a device that holds another account's work.
   * The account's synced copy replaces the local copy; an account with nothing stored starts clean.
   */
  private async adoptAccountWorkspace(code: string, sessionToken: string): Promise<void> {
    const before = getCloudMeta();
    // Store the new account's token before the first pull so the request is authorised.
    saveCloudMeta({ ...before, code, connected: false, cursor: 0, lastSyncAt: null, sessionToken: sessionToken || before.sessionToken || '' });
    let remote: { cursor: number; records: SyncRecord[] };
    try {
      remote = await syncTransport(workspaceIdFor(code), 0, []);
    } catch (error) {
      this.toast(`Could not open your account workspace: ${errorMessage(error)}`, 'error');
      return;
    }
    if (remote.records.length > 0) {
      try {
        this.ws = replaceWorkspaceFromRecords(remote.records);
        invalidateDocs();
        applyTheme();
        try { this.ui.pomodoro = clampConfig(loadPomo().config); } catch { /* keep the current settings */ }
        this.ui.notes.draft = null;
        this.ui.notes.selectedId = null;
        this.ensureNoteDraft(null, true);
        this.refreshAnalytics();
        saveCloudMeta({ code, autoSync: true, connected: true, cursor: remote.cursor, lastSyncAt: Date.now(), sessionToken: sessionToken || before.sessionToken || '' });
        this.ui.syncDraft.code = code;
        this.ui.cloudStatus = 'synced';
        this.ui.cloudMessage = '';
        this.ui.onboarding = null;
        this.persistUi();
        return;
      } catch {
        // The stored records are unreadable: fall through and start clean.
      }
    }
    // This account has nothing stored yet: remove the previous student's copy from this computer.
    await clearNativeStorage();
    clearDeviceWorkspace();
    saveCloudMeta({ code, autoSync: true, connected: true, cursor: 0, lastSyncAt: null, sessionToken: sessionToken || before.sessionToken || '' });
    window.location.reload();
  }

  // ----------------------------- tutor -----------------------------

  profileSummary(): string {
    const p = this.ws.profile;
    if (!p) return 'GCSE student using Keystone.';
    const names = subjectIds(p).map((id) => {
      const s = subjectInfo(this.catalog, id);
      const tier = id === 'mathematics' ? (p.maths_tier === 'higher' ? 'Higher' : 'Foundation') : ['combined-science', 'biology', 'chemistry', 'physics'].includes(id) ? (p.science_tier === 'higher' ? 'Higher' : 'Foundation') : null;
      return tier ? `${s.name} (${tier})` : s.name;
    });
    return `Student: ${p.name}. ${p.year_group}. Maths tier: ${p.maths_tier === 'higher' ? 'Higher' : 'Foundation'}. Science route: ${p.science_route === 'triple' ? 'Triple Science' : 'Combined Science'} (${p.science_tier === 'higher' ? 'Higher' : 'Foundation'}). Subjects: ${names.join(', ')}.`;
  }

  async sendTutor(text: string): Promise<void> {
    await sendTutorMessage(this, text);
  }

  /** Stop an answer that is still arriving. Any text already shown is kept. */
  cancelTutor(): void {
    this.tutorAbort?.abort();
  }

  async runTutorCompletion(): Promise<void> {
    const tutor = this.ui.tutor;
    tutor.loading = true;
    tutor.error = '';
    this.tutorAbort?.abort();
    const controller = new AbortController();
    this.tutorAbort = controller;
    this.render();
    try {
      if (!isOnline()) {
        throw new Error('You are offline. The AI tutor needs a connection — notes, cards, Smart Mix and tasks still work.');
      }
      if (!isAiConfigured(this.serverInfo, Boolean(this.ui.account?.is_admin))) {
        throw new Error('Add your own AI API key in Settings → AI to use the tutor.');
      }
      const subject = tutor.subjectId ? subjectInfo(this.catalog, tutor.subjectId) : null;
      const history: ChatMsg[] = tutor.messages.filter((m) => !m.error && !m.streaming && m.role !== 'system').slice(-20);
      const messages = JSON.parse(JSON.stringify(history)) as ChatMsg[];
      // Retrieval Augmented Generation: find the organisers and notes that match the question,
      // then give them to the tutor as grounded context with a citation instruction.
      let context = '';
      let sources: string[] = [];
      if (tutor.useKnowledge) {
        const latest = [...history].reverse().find((m) => m.role === 'user')?.content || '';
        const marks = activeRagMarks(this);
        const sheets = ragSubjects(this);
        const chunks = retrieveKnowledge(latest, tutor.subjectId || null, activeNotes(this.ws), marks, 4, sheets);
        context = buildKnowledgeContext(chunks, marks, tutor.subjectId || null, sheets);
        sources = sourceLabels(chunks);
      }
      // buildMessages expects the complete history, including the latest user turn.
      const apiMessages = buildTutorMessages(this.profileSummary(), subject, messages, context);
      const live: ChatMsg = { role: 'assistant', content: '', streaming: true, sources: sources.length ? sources : undefined };
      tutor.messages = [...tutor.messages.filter((m) => !m.error && !m.streaming), live];
      this.render();
      const content = await aiChatProxy(apiMessages, {
        signal: controller.signal,
        onDelta: (chunk: string) => {
          live.content += chunk;
          if (this.ui.tutor !== tutor) return;
          const bubble = document.querySelector('.msg-streaming .msg-content');
          if (bubble) bubble.textContent = live.content;
          const chat = document.querySelector('#tutor-messages') as HTMLElement | null;
          if (chat) chat.scrollTop = chat.scrollHeight;
        },
      });
      if (this.ui.tutor !== tutor) return;
      tutor.messages = tutor.messages.map((m) => (m.streaming || m === live ? { ...m, content: m === live ? content : m.content, streaming: false } : m));
      tutor.loading = false;
      if (this.tutorAbort === controller) this.tutorAbort = null;
      this.render();
    } catch (error) {
      if (this.ui.tutor !== tutor) return;
      tutor.loading = false;
      if (this.tutorAbort === controller) this.tutorAbort = null;
      if (isAbortError(error)) {
        // Keep any partial answer; drop an empty placeholder.
        tutor.messages = tutor.messages.filter((m) => !(m.streaming && !m.content)).map((m) => (m.streaming ? { ...m, streaming: false } : m));
        this.toast('Answer stopped.', 'info');
      } else {
        const message = errorMessage(error);
        tutor.error = message;
        tutor.messages = [...tutor.messages.filter((m) => !m.error && !m.streaming), { role: 'assistant', content: message, error: true }];
      }
      this.render();
    }
  }
}

// Small local AI wrappers keep imports tidy while avoiding a runtime cycle with actions.ts.
import { aiChat as aiChatProxy, buildMessages as buildCoreMessages } from './core';

function buildTutorMessages(summary: string, subject: Subject | null, messages: ChatMsg[], context = ''): ChatMsg[] {
  return buildCoreMessages('tutor', {
    profile_summary: summary || 'GCSE student using Keystone.',
    subject_name: subject?.name || '',
    subject_spec: subject?.spec || '',
    messages,
    context,
  });
}

export /** Build a selector for the element that opened a dialog, so focus can return to it after re-renders. */
function focusSelectorFor(el: HTMLElement): string | null {
  try {
    if (el.id) return `#${CSS.escape(el.id)}`;
    const action = el.dataset.action;
    if (!action) return null;
    let selector = `[data-action="${CSS.escape(action)}"]`;
    for (const key of ['route', 'tab', 'id', 'kind', 'mode', 'tool'] as const) {
      const value = el.dataset[key];
      if (value) selector += `[data-${key}="${CSS.escape(value)}"]`;
    }
    return selector;
  } catch {
    return null;
  }
}

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return String(error ?? 'Something went wrong.');
}

// Re-export helpers that actions/views use through the App module.
export { activeDecks, subjectInfo, generateSyncCode, hasBrowserVault, browserCanPickFolder, isTauri, greeting, resolveServerBase, todayKey };
