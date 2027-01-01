import type {
  AccountState, AdminAccount, AdminAiConfig, AdminBackup, AdminEmailSetupResult, AdminEmailState, AdminOverview, AdminReport, Card, CardType, ChatMsg, EmailPrefs, FeedbackItem,
  GeneratedCard, NoteLinks, OnboardingInput, Priority, Profile, Route, ScienceRoute, ServerUpdateStatus, TrustedDeviceInfo,
  TaskKind, TaskListKind, Tier, VaultPlan, WhatsNewRelease,
} from './types';
import type { MistakeReason, PaperAttempt } from './examStore';
import type { ImportDraft } from './paperImport';
import type { CalendarFileChoice } from './calendarFiles';
import type { WeeklyCategory } from './revision';

export type { PaperAttempt } from './examStore';

/** Steps of the setup wizard: Basics, Core, Options, Timetable and Review. Editing stops at step 3. */
export type OnboardingStep = 1 | 2 | 3 | 4 | 5;

export interface OnboardingDraft extends OnboardingInput {
  step: OnboardingStep;
  search: string;
  category: string;
  editing: boolean;
  error: string;
  saving: boolean;
  /** Optional school timetable (.ics) chosen in step 4. */
  timetableName: string;
  timetableText: string;
  timetableError: string;
  timetableInfo: string;
}

/** Editor panel for one block in the weekly plan (busy time or study block). */
export interface WeeklyBlockDraft {
  /** Existing block id, or null while adding a new one. */
  id: string | null;
  day: number;
  start: string;
  end: string;
  kind: 'busy' | 'study';
  title: string;
  subjectId: string;
  /** Timetable editor category. */
  cat?: WeeklyCategory;
}

/** Drag-selected area in the Timetable editor (inclusive days, minutes from midnight). */
export interface TeSelection {
  day1: number;
  day2: number;
  startMin: number;
  endMin: number;
}

/** A study or homework block waiting for a subject choice before it is saved. */
export interface TeSubjectPick {
  cat: 'study' | 'homework';
  day: number;
  start: string;
  end: string;
  /** Existing block id when editing; null when new. */
  id: string | null;
  title: string;
}

/** One question made by the AI quiz. */
export interface AiQuizQuestion {
  id: string;
  question: string;
  marks: number;
  markScheme: string;
  hint: string;
}

/** Marking result for one AI quiz answer. */
export interface AiQuizResult {
  marksAwarded: number;
  maxMarks: number;
  feedback: string;
  improvements: string;
  modelAnswer: string;
  /** The answer the student typed (for the chat-style review). */
  answer?: string;
  skipped?: boolean;
}

/** Interactive AI quiz (study mode): setup, one question at a time, chat-style marking, summary. */
export interface AiQuizUi {
  phase: 'setup' | 'generating' | 'question' | 'marking' | 'feedback' | 'done';
  subjectId: string;
  topic: string;
  count: number;
  difficulty: 'foundation' | 'higher' | 'mixed';
  questions: AiQuizQuestion[];
  index: number;
  answer: string;
  hintShown: boolean;
  results: AiQuizResult[];
  error: string;
  /** True when the last quiz used the student's own AI key. */
  ownKey: boolean;
}

export interface StudyState {
  queue: Card[];
  index: number;
  revealed: boolean;
  /** Option picked on a multiple-choice card (null before the student picks). */
  choicePick: number | null;
  logIds: { logId: string; cardId: string }[];
  modeLabel: string;
  deckId?: string;
  subjectId?: string;
  startedAt: number;
  ratings: number[];
  done: boolean;
  previews: { rating: number; label: string; due_at: number }[];
  ai: { loading: boolean; text: string; error: string } | null;
}

export interface NoteDraft {
  id: string;
  title: string;
  body: string;
  folder: string;
  tags: string;
  dirty: boolean;
  saveState: 'saved' | 'saving' | 'unsaved' | 'error';
}

export interface SyncDraft {
  code: string;
  autoSync: boolean;
  /** First connection on this device: replace the local starter copy, or merge both workspaces. */
  joinMode: 'replace' | 'merge';
}

export interface AiCardsDraft {
  subjectId: string;
  deckId: string;
  /** RAG placement chosen for the generated cards (empty = Other cards). */
  paperId: string;
  topicId: string;
  subtopicId: string;
  topic: string;
  notes: string;
  count: number;
  style: 'mixed' | 'basic' | 'cloze';
  loading: boolean;
  error: string;
  cards: GeneratedCard[];
}

export interface TaskDraft {
  id?: string;
  title: string;
  subject_id: string;
  due_date: string;
  priority: Priority;
  estimate_minutes: number;
  paper_id: string;
  topic_id: string;
  subtopic_id: string;
  list_id: string;
  kind: TaskKind;
  /** Week number as typed in the form, or an empty string. */
  week: string;
  repeat_weekly: boolean;
}

export interface TaskListDraft {
  id?: string;
  name: string;
  kind: TaskListKind;
  color: string;
}

/** Custom event editor on the Calendar (also used to edit a booked task block). */
export interface CalEventDraft {
  id?: string;
  date: string;
  start: string;
  end: string;
  title: string;
  note: string;
  subjectId: string;
  /** Set when this block is booked time for a task. */
  taskId?: string;
}

/** Task tray opened by clicking a time on the Calendar. */
export interface CalTrayState {
  date: string;
  start: string;
  /** Task picked with a tap, waiting for a tap on a block or time. */
  taskId: string;
}

export interface CardDraft {
  id?: string;
  deck_id: string;
  card_type: CardType;
  front: string;
  back: string;
  explanation: string;
  tags: string;
  /** RAG placement select value (paperId||topicId||subtopicId). Undefined while editing keeps the current placement. */
  placement?: string;
  /** Optional context line shown in the card modal (for example a subtopic). */
  context?: string;
}

export interface DeckDraft {
  id?: string;
  title: string;
  subject_id: string;
  description: string;
}

export interface Toast {
  id: string;
  message: string;
  kind: 'success' | 'error' | 'info';
  /** Optional action button on the toast, e.g. Undo. */
  action?: string;
  actionLabel?: string;
}

export type PomodoroMode = 'focus' | 'short' | 'long';

export interface FocusState {
  mode: PomodoroMode;
  total: number;
  remaining: number;
  running: boolean;
  /** Completed focus blocks in the current Pomodoro cycle. */
  round: number;
  /** Wall-clock deadline (ms) while running, so background tabs and locked phones stay accurate. */
  endsAt?: number | null;
}

export interface PomodoroConfig {
  focusMin: number;
  shortMin: number;
  longMin: number;
  /** Focus rounds before a long break. */
  rounds: number;
  autoStartBreaks: boolean;
  autoStartFocus: boolean;
}

export type SelfMark = 'full' | 'partial' | 'none';

export interface CoverCheckState {
  entryId: string;
  subjectId: string;
  phase: 'recall' | 'check' | 'done';
  written: string;
  checked: Record<number, 'got' | 'missed'>;
  revealed: boolean;
  startedAt: number;
  timed: boolean;
  endsAt: number | null;
  result?: { total: number; missed: number };
}

export interface PapersUi {
  subjectId: string;
  paper: string;
  topic: string;
  tier: 'all' | 'foundation' | 'higher';
  openId: string | null;
  revealed: Record<string, boolean>;
  results: Record<string, SelfMark>;
  attempt: PaperAttempt | null;
  answer: string;
  /** Library list or the focused runner. */
  view: 'library' | 'attempt';
  /** Filter chips in the library. */
  setFilter: 'all' | 'full' | 'quick' | 'essay' | 'weak';
  showHistory: boolean;
  hint: { open: boolean; loading: boolean; text: string; error: string };
  importDraft: ImportDraft | null;
  importError: string;
  importBusy: boolean;
  importFileError: string;
  coachInput: string;
  /** Left item selected for a connect-lines matching answer. */
  matchActive: number | null;
  /** Whole-paper auto-mark progress. */
  autoMark: { running: boolean; done: number; total: number; message: string } | null;
}

export interface ProgressUi {
  tab: 'overview' | 'mistakes' | 'mocks' | 'planner' | 'targets' | 'timing';
  subjectId: string;
  mistakeFilter: 'due' | 'open' | 'resolved';
  showMistakeForm: boolean;
  mistakeDraft: { question: string; subjectId: string; topic: string; marks: string; reason: MistakeReason; scheme: string };
  mockDraft: { subjectId: string; title: string; date: string; score: string; total: string; rowsText: string };
  planDraft: { subjectId: string; title: string; paper: string; date: string };
  showMockForm: boolean;
  showPlanForm: boolean;
}
export interface PapersUiSeed extends Partial<PapersUi> {
  results?: Record<string, SelfMark>;
}

/** Draft of the knowledge organiser sheet editor (saved locally per organiser). */
export interface KoEditDraft {
  id: string;
  title: string;
  overview: string;
  bigQuestion: string;
  examTip: string;
  notes: string;
  termsText: string;
  sections: { heading: string; icon: string; bullets: string }[];
}

/** Inline AI helper panel on a knowledge organiser sheet. */
export interface KoAiState {
  kind: 'explain' | 'plan' | 'mark' | 'quiz' | null;
  loading: boolean;
  text: string;
  error: string;
  blurt: string;
}

/** Status of the built-in video downloader on the Keystone server. */
export interface VideoDownloaderStatus {
  available: boolean;
  yt_dlp_path?: string;
  version?: string;
  ffmpeg: boolean;
  can_setup?: boolean;
  platform?: string;
  message?: string;
}

export interface VideosUi {
  subjectId: string;
  query: string;
  /** Id or url currently downloading (empty when idle). */
  downloading: string;
  downloadTitle: string;
  /** 0–100, or -1 when the size is unknown. */
  progress: number;
  message: string;
  ok: boolean | null;
  statusLoading: boolean;
  status: VideoDownloaderStatus | null;
  statusError: string;
  setupBusy: boolean;
  customUrl: string;
  /** Videos saved on this device for offline playback. */
  library: SavedVideo[];
  /** True once the saved-video library has been read from the device. */
  libraryLoaded: boolean;
  /** Id of the saved video open in the in-app player (empty = none). */
  playingId: string;
  /** Whether the open player shows captions. */
  captionsOn: boolean;
  /** Short status line for library actions (play, delete). */
  libraryMessage: string;
  /** True while the device has no room or IndexedDB is unavailable. */
  libraryError: string;
}

/** A downloaded video kept in IndexedDB on this device, so it plays offline in the app. */
export interface SavedVideo {
  id: string;
  title: string;
  filename: string;
  size: number;
  mime: string;
  savedAt: number;
  durationSec?: number;
  hasCaptions: boolean;
  sourceUrl: string;
}

/** Grade 9 model answers library. */
export interface AnswersUi {
  subjectId: string;
  openId: string | null;
}

export type SyncTab = 'sync' | 'offline';

/** Settings -> Account -> Delete account confirmation. */
export interface DeleteAccountUi {
  open: boolean;
  error: string;
  busy: boolean;
}

/** Feedback form (Help / Settings / More menu). */
export interface FeedbackDraft {
  kind: 'idea' | 'bug' | 'content' | 'other';
  message: string;
  busy: boolean;
  error: string;
  sent: boolean;
}

export type AdminTab = 'overview' | 'accounts' | 'backups' | 'ai' | 'email' | 'feedback' | 'reports' | 'server';

/** Admin panel state (only used by owner and admin accounts). */
export interface AdminUi {
  tab: AdminTab;
  loading: boolean;
  busy: string;
  error: string;
  message: string;
  ok: boolean | null;
  overview: AdminOverview | null;
  accounts: AdminAccount[];
  accountPermissions: string[];
  editingAccountId: string | null;
  backups: AdminBackup[];
  feedback: FeedbackItem[];
  reports: AdminReport[];
  aiDraft: { provider: string; base_url: string; api_key: string; model: string };
  ai: AdminAiConfig | null;
  aiSavedToFile: boolean;
  repo: ServerUpdateStatus | null;
  /** Email service settings, log and newest release (Email tab). */
  email: AdminEmailState | null;
  emailDraft: { provider: string; api_key: string; from_email: string; from_name: string; public_url: string } | null;
  emailBusy: boolean;
  /** Result of the last one-click Resend setup (Email tab). */
  emailSetup: AdminEmailSetupResult | null;
}

export interface VaultResult {
  mode: 'folder' | 'native' | 'import' | 'export';
  name?: string;
  plan?: VaultPlan;
  message: string;
  error?: boolean;
}

export interface AppUpdateUi {
  checking: boolean;
  installing: boolean;
  available: boolean;
  latestVersion: string;
  size: number;
  url: string;
  message: string;
  error: string;
  dismissedVersion: string;
  lastCheckedAt: number | null;
}

/** Settings -> Data & updates -> Server admin (shown only to the signed-in server admin account). */
export interface ServerAdminUi {
  loading: boolean;
  updating: boolean;
  status: ServerUpdateStatus | null;
  message: string;
  ok: boolean | null;
}

export interface FriendsUi {
  loading: boolean;
  busy: boolean;
  error: string;
  message: string;
  query: string;
  online: boolean;
  loaded: boolean;
  /** Account open in the report form, or null when the form is closed. */
  report: { id: string; name: string; username: string } | null;
}

export type SocialTab = 'friends' | 'messages' | 'status' | 'streaks';

/** Social page: tab, open chat and status form. */
export interface SocialUi {
  tab: SocialTab;
  /** Account id of the friend open in the chat, or empty. */
  chatWith: string;
  chatDraft: string;
  chatError: string;
  loadingChat: boolean;
  sending: boolean;
  statusDraft: string;
  statusBusy: boolean;
  statusError: string;
  /** Last time the open chat was refreshed (ms). */
  chatCheckedAt: number;
}

/** AI study coach page: reads real results and suggests what to review next. */
export interface CoachUi {
  loading: boolean;
  error: string;
  text: string;
  at: number | null;
  /** True when the last plan came from the student's own AI key. */
  ownKey: boolean;
}

export type ModalKind =
  | 'settings'
  | 'streak'
  | 'notifications'
  | 'sync'
  | 'vault'
  | 'card'
  | 'deck'
  | 'ai-cards'
  | 'import-tsv'
  | 'task'
  | 'task-list'
  | 'subject'
  | 'revision-plan'
  | 'revision-block'
  | 'calendar-event'
  | 'cal-tips'
  | 'timetable-import'
  | 'timetable-guide'
  | 'calendar-pick'
  | 'weekly-plan'
  | 'timetable-editor'
  | 'palette'
  | 'menu'
  | 'paper-import'
  | 'help'
  | 'app-update'
  | 'confirm-reset'
  | 'admin'
  | 'feedback'
  | 'security-info'
  | 'whats-new';

export interface UIState {
  route: Route;
  /** First-screen log in / create account: shown until the account signs in or the user tries without an account. */
  authGate: boolean;
  onboarding: OnboardingDraft | null;
  modal: ModalKind | null;
  settingsTab: 'profile' | 'personalisation' | 'notifications' | 'emails' | 'security' | 'ai' | 'timetable' | 'data' | 'about';
  syncTab: SyncTab;
  subjectModalId: string | null;
  syncDraft: SyncDraft;
  /** Social page: friends, messages, status and friend streaks. */
  social: SocialUi;
  cloudStatus: 'offline' | 'syncing' | 'synced' | 'error';
  /** True when the last sync could not reach the server (normal offline use; retries by itself). */
  cloudUnreachable: boolean;
  cloudMessage: string;
  /** Sign in / create account form on the first-screen log in. */
  authMode: 'login' | 'register' | 'forgot' | 'reset' | 'verify';
  authError: string;
  /** Extra sign-in state: two-factor code step and password reset link. */
  authFlow: { challenge: string; emailHint: string; message: string; error: string; busy: boolean; resetToken: string; resetChecked: boolean };
  /** Settings -> Emails: optional email types for the signed-in account. */
  emailPrefs: { loaded: boolean; loading: boolean; ready: boolean; error: string; message: string; email: string; prefs: EmailPrefs };
  /** Settings -> Security: two-factor switch, trusted devices, password change. */
  security: { loaded: boolean; loading: boolean; two_factor: boolean; devices: TrustedDeviceInfo[]; email: string; ready: boolean; error: string; message: string; busy: boolean };
  /** More -> What's new: cleaned GitHub release notes. */
  whatsNew: { loading: boolean; error: string; releases: WhatsNewRelease[] } | null;
  aiTest: { loading: boolean; ok: boolean | null; message: string } | null;
  aiServerTest: { loading: boolean; ok: boolean | null; message: string } | null;
  aiCards: AiCardsDraft | null;
  cardDraft: CardDraft | null;
  deckDraft: DeckDraft | null;
  taskDraft: TaskDraft | null;
  taskListDraft: TaskListDraft | null;
  importDeckId: string;
  importText: string;
  importError: string;
  subjectSearch: string;
  subjectCategory: string;
  recallSearch: string;
  recallSubject: string;
  /** Flashcard library tab: Keystone's built-in cards, or the cards the student made. */
  recallSource: 'builtin' | 'mine';
  recallLimit: number;
  notes: {
    selectedId: string | null;
    search: string;
    mode: 'live' | 'source' | 'split';
    draft: NoteDraft | null;
    tagFilter: string;
    /** 'all' or a subject id for the vault rail. */
    subjectFilter: string;
    /** Index of the Markdown block open for editing in live mode. */
    editingBlock: number | null;
    showMarkdownHelp: boolean;
  };
  studyHub: { picker: 'tasks' | 'subjects'; quickTitle: string; quickSubject: string; quickSubtopic: string };
  subjectPage: {
    id: string | null;
    tab: 'rag' | 'organisers' | 'flashcards' | 'papers' | 'notes' | 'coursework';
    openTopicId: string | null;
    focusTopicId: string | null;
    focusSubtopicId: string | null;
  };
  tasks: { filter: 'today' | 'upcoming' | 'open' | 'done'; subject: string; list: string };
  tutor: { subjectId: string; messages: ChatMsg[]; loading: boolean; error: string; input: string; useKnowledge: boolean };
  /** AI study coach: plan text, timestamp and loading state. */
  coach: CoachUi;
  paletteQuery: string;
  study: StudyState | null;
  focus: FocusState;
  pomodoro: PomodoroConfig;
  rag: { subjectId: string; filter: 'all' | 'red' | 'amber' | 'green' | 'untested'; openTopic: string | null };
  knowledge: {
    subjectId: string;
    query: string;
    openId: string | null;
    tab: 'organisers' | 'resources' | 'techniques' | 'boards';
    /** Organiser open as a full-page sheet (null = the library list). */
    sheetId: string | null;
    /** Open editor draft for the sheet (null = not editing). */
    sheetEdit: KoEditDraft | null;
    /** Inline AI panel state for the open sheet. */
    sheetAi: KoAiState;
    /** True while the flashcard picker is open under the sheet toolbar. */
    sheetCards: boolean;
  };
  /** Videos library and built-in downloader. */
  videos: VideosUi;
  /** Grade 9 model answers. */
  answers: AnswersUi;
  papers: PapersUi;
  /** Offline Cover & Check overlay for a knowledge organiser. */
  cover: CoverCheckState | null;
  progress: ProgressUi;
  /** Help article open in the help modal. */
  helpTopic: string;
  timetable: { weekOffset: number };
  /** Revision block open in the editor modal (block id is date + start time). */
  revBlockId: string | null;
  revBlockSubject: string;
  /** Task tray open on the Calendar, anchored to the clicked time. */
  calTray: CalTrayState | null;
  /** Event open in the Calendar event modal. */
  calEventDraft: CalEventDraft | null;
  /** Status line shown on the Calendar view after an import or error. */
  timetableNotice: { message: string; ok: boolean | null } | null;
  /** Calendars found inside an exported .zip file, waiting for the student to pick one. */
  calendarPick: { choices: CalendarFileChoice[]; source: 'onboarding' | 'calendar' } | null;
  /** Block open in the weekly plan editor panel (null = closed). */
  weeklyEdit: WeeklyBlockDraft | null;
  /** Side menu (all pages) open from More or the desktop menu button. */
  sideMenu: boolean;
  /** Which side-menu groups are expanded. */
  menuOpen: Record<string, boolean>;
  /** Area selected by dragging in the Timetable editor, or null. */
  teSelection: TeSelection | null;
  /** Study/homework block waiting for a subject choice in the Timetable editor. */
  teSubjectPick: TeSubjectPick | null;
  /** Interactive AI quiz state. */
  quiz: AiQuizUi;
  /** Interactive guided tour step (null = tour closed). */
  tour: { step: number } | null;
  /** Server version that differs from this open tab's build (empty = up to date). */
  newVersion: string;
  account: AccountState | null;
  vaultResult: VaultResult | null;
  toasts: Toast[];
  confirmText: string;
  updateCheck: { loading: boolean; message: string; ok: boolean | null };
  /** Android in-app update state. */
  appUpdate: AppUpdateUi;
  /** Admin server update card in Settings -> Data & updates. */
  serverAdmin: ServerAdminUi;
  /** Admin panel (owner and admin accounts). */
  admin: AdminUi;
  /** Delete-account confirmation inside the sync panel. */
  deleteAccount: DeleteAccountUi;
  /** Feedback form. */
  feedback: FeedbackDraft;
  /** Social page: friend requests, blocks and loading state. */
  friends: FriendsUi;
  importErrorSettings: string;
  noteLinks: NoteLinks | null;
  handoffMessage: string;
}

export function profileToDraft(profile: Profile | null, editing: boolean): OnboardingDraft {
  return {
    step: 1,
    name: profile?.name || '',
    year_group: profile?.year_group || 'Year 11',
    exam_date: profile?.exam_date || '2027-05-17',
    maths_tier: (profile?.maths_tier || 'higher') as Tier,
    science_route: (profile?.science_route || 'combined') as ScienceRoute,
    science_tier: (profile?.science_tier || 'foundation') as Tier,
    english_lit: profile ? profile.english_lit : true,
    options: profile ? [...profile.options] : [],
    daily_goal: profile?.daily_goal,
    search: '',
    category: 'all',
    editing,
    error: '',
    saving: false,
    timetableName: '',
    timetableText: '',
    timetableError: '',
    timetableInfo: '',
  };
}
