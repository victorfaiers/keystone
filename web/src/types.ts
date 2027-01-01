export type Tier = 'foundation' | 'higher';
export type ScienceRoute = 'combined' | 'triple';
export type CardType = 'basic' | 'cloze';
export type CardState = 'new' | 'learning' | 'review' | 'relearning';
export type Priority = 'low' | 'medium' | 'high';
export type Route =
  | 'home'
  | 'plan'
  | 'timer'
  | 'study'
  | 'practice'
  | 'more'
  | 'subjects'
  | 'subject'
  | 'rag'
  | 'knowledge'
  | 'recall'
  | 'papers'
  | 'progress'
  | 'tutor'
  | 'coach'
  | 'notes'
  | 'tasks'
  | 'focus'
  | 'timetable'
  | 'videos'
  | 'answers'
  | 'social'
  | 'research'
  | 'examweek'
  | 'pastpapers'
  | 'quiz';
export type RagLevel = 'red' | 'amber' | 'green' | 'untested';

export interface Rev {
  wall_ms: number;
  counter: number;
  device_id: string;
}

export interface Subject {
  id: string;
  name: string;
  short_name: string;
  category: string;
  icon: string;
  color: string;
  spec: string;
  qualification: string;
  is_core: boolean;
  tiered: boolean;
  topics: string[];
}

export interface Profile {
  id: string;
  name: string;
  year_group: string;
  exam_date: string;
  maths_tier: Tier;
  science_route: ScienceRoute;
  science_tier: Tier;
  english_lit: boolean;
  options: string[];
  daily_goal: number;
  /** Preferred exam board by subject id. */
  exam_boards?: Record<string, string>;
  /** Chosen English Literature set texts. */
  set_texts?: string[];
  /** True when the student chose a blank desk: no starter tasks, cards or notes are added. */
  blank?: boolean;
  created_at: number;
  rev: Rev;
  deleted: boolean;
}

export interface OnboardingInput {
  name: string;
  year_group: string;
  exam_date: string;
  maths_tier: Tier;
  science_route: ScienceRoute;
  science_tier: Tier;
  english_lit: boolean;
  options: string[];
  daily_goal?: number;
  exam_boards?: Record<string, string>;
  set_texts?: string[];
}

export interface Deck {
  id: string;
  title: string;
  subject_id: string | null;
  description: string;
  color: string | null;
  created_at: number;
  updated_at: number;
  rev: Rev;
  deleted: boolean;
}

export interface Card {
  id: string;
  deck_id: string;
  subject_id: string | null;
  card_type: CardType;
  front: string;
  back: string;
  explanation: string;
  tags: string[];
  created_at: number;
  updated_at: number;
  due_at: number;
  stability: number;
  difficulty: number;
  reps: number;
  lapses: number;
  state: CardState;
  step: number;
  last_review_at: number | null;
  suspended: boolean;
  rev: Rev;
  deleted: boolean;
}

export interface Note {
  id: string;
  title: string;
  body: string;
  folder: string;
  tags: string[];
  extra: Record<string, string>;
  created_at: number;
  updated_at: number;
  rev: Rev;
  deleted: boolean;
}

export type TaskKind = 'task' | 'homework';
export type TaskListKind = 'brain' | 'homework' | 'study' | 'custom';

/** A user-made task list (Brain dump, Homework, Study plan or a custom list). Synced as a document. */
export interface TaskList {
  id: string;
  name: string;
  kind: TaskListKind;
  color: string;
  created_at: number;
  updated_at: number;
}

export interface Task {
  id: string;
  title: string;
  subject_id: string | null;
  due_date: string | null;
  priority: Priority;
  estimate_minutes: number;
  /** Optional RAG link for revision tasks. */
  paper_id?: string | null;
  topic_id?: string | null;
  subtopic_id?: string | null;
  /** Id of the task list this task lives in. */
  list_id?: string | null;
  /** Homework tasks can show a booklet week and repeat every week. */
  kind?: TaskKind;
  /** Booklet week shown beside a homework task (1-based). */
  week?: number | null;
  /** Monday key (YYYY-MM-DD) of the week when `week` was set. */
  week_start?: string | null;
  /** When true, the week number and due date move forward one week every Monday. */
  repeat_weekly?: boolean;
  done: boolean;
  completed_at: number | null;
  created_at: number;
  updated_at: number;
  rev: Rev;
  deleted: boolean;
}

export interface RagMark {
  /** Stable id: `<subject_id>:<subtopic_id>`. */
  id: string;
  subject_id: string;
  paper_id: string;
  topic_id: string;
  subtopic_id: string;
  status: RagLevel;
  note: string;
  updated_at: number;
  rev: Rev;
  deleted: boolean;
}

/** Plan roles. Everyone starts on `free`; the owner can give PRO or VIP in the admin panel. */
export type AccountRole = 'free' | 'pro' | 'vip' | 'admin' | 'owner';

/** Profile settings saved with the account (and cached for offline use). */
export interface UserProfile {
  friend_code: string;
  bio: string;
  /** Small data-URL picture (PNG, JPG or WebP). Empty when the avatar is initials. */
  avatar: string;
  /** Up to five chosen profile tags. */
  tags: string[];
  /** Achievement ids earned and shared with friends. */
  badges: string[];
  show_badges: boolean;
  share_study_time: boolean;
  allow_friends: boolean;
  /** When true, only accepted friends can see the photo, bio, badges and focus time. */
  private_profile?: boolean;
  /** Current study streak in days, worked out from merged focus sessions. */
  streak_days?: number;
}

/** Limits of the server AI for the signed-in account's plan. */
export interface PlanInfo {
  role: AccountRole;
  label: string;
  signed_in?: boolean;
  /** Requests per UTC day, or null for unlimited. */
  daily_limit: number | null;
  used_today: number;
  remaining: number | null;
  max_output_tokens: number;
  max_messages: number;
  max_input_chars: number;
}

export interface SocialPerson {
  id: string;
  name: string;
  username: string;
  role: AccountRole;
  avatar: string;
  badges: string[];
  badges_hidden?: boolean;
  /** Focus minutes this week, or null when the friend does not share study time. */
  week_minutes: number | null;
  sharing: boolean;
  private_profile?: boolean;
  /** Current study streak in days (hidden on private profiles until you are friends). */
  streak_days?: number;
  /** Short status line (shown to friends for 24 hours). */
  status?: string;
  status_at?: number | null;
  /** Days in a row when both friends logged focus time. */
  friend_streak_days?: number;
  friend_streak_best?: number;
  friend_streak_today?: boolean;
  friend_studied_today?: boolean;
  my_studied_today?: boolean;
  /** Direct messages with this friend. */
  unread?: number;
  last_message?: string;
  last_message_at?: number;
  last_message_from_me?: boolean;
  message_count?: number;
  friendship_id?: string;
  request_id?: string;
}

/** One direct message in a conversation with a friend. */
export interface SocialMessage {
  id: string;
  from_me: boolean;
  body: string;
  at: number;
}

export interface BlockedPerson {
  id: string;
  name: string;
  username: string;
}

export interface SocialPayload {
  ok: boolean;
  message?: string;
  error?: string;
  week_key: string;
  me: {
    friend_code: string;
    study_minutes: number;
    share_study_time: boolean;
    allow_friends: boolean;
    private_profile?: boolean;
    streak_days?: number;
    best_streak?: number;
    today_minutes?: number;
    /** True when this account logged focus time today (server UTC day). */
    studied_today?: boolean;
    status?: string;
    status_at?: number | null;
    unread_messages?: number;
  };
  friends: SocialPerson[];
  incoming: SocialPerson[];
  outgoing: SocialPerson[];
  blocked?: BlockedPerson[];
}

/** Focus minutes and streak worked out from merged study sessions. */
export interface StudyStats {
  week_minutes: number;
  today_minutes: number;
  streak_days: number;
  best_streak: number;
  total_minutes: number;
  total_sessions: number;
}

/** Reply from POST /api/study/sync. */
export interface StudySyncReply extends StudyStats {
  ok: boolean;
  merged: number;
  received: number;
  week_key: string;
}

/** One safety report shown in the admin panel. */
export interface AdminReport {
  id: string;
  reporter: string;
  reporter_name: string;
  reporter_username: string;
  target: string;
  target_name: string;
  target_username: string;
  reason: string;
  note: string;
  status: string;
  created_at: number;
}

/** A key the student saved on this device to use their own AI provider. */
export interface OwnAiKey {
  enabled: boolean;
  provider: string;
  base_url: string;
  model: string;
  api_key: string;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  /** Login handle shown in the app and admin panel (the owner account uses "Victor"). */
  username?: string;
  role?: AccountRole;
  tags?: string[];
}

export interface AccountSettings {
  /** When false the account opted out of server storage: the server keeps no study data. */
  cloud_sync: boolean;
}

export interface AccountState {
  authenticated: true;
  user: AuthUser;
  code: string;
  workspace: string;
  settings: AccountSettings;
  /** True when this account can open the admin panel (owner or admin account). */
  is_admin?: boolean;
  /** True for the server owner account. */
  is_owner?: boolean;
  role?: AccountRole;
  tags?: string[];
  /** Admin panel permissions: backups, accounts, health, ai, server, feedback, or * for everything. */
  permissions?: string[];
  profile?: UserProfile;
  plan?: PlanInfo;
  /** True when two-factor sign-in is on for new devices. */
  two_factor?: boolean;
  /** True when the server can send email (password reset, codes, opt-in emails). */
  email_ready?: boolean;
  email_prefs?: EmailPrefs;
}

/** Reply from /api/auth/register, /api/auth/login and /api/auth/me. */
export interface AccountPayload {
  authenticated: true;
  user: AuthUser;
  code: string;
  workspace?: string;
  settings?: Partial<AccountSettings>;
  /** True when this account can open the admin panel (owner or admin account). */
  is_admin?: boolean;
  is_owner?: boolean;
  role?: AccountRole;
  tags?: string[];
  permissions?: string[];
  profile?: UserProfile;
  plan?: PlanInfo;
  /** True when this sign-in just restored a deleted account inside its 3-day window. */
  restored_from_delete?: boolean;
  delete_grace_days?: number;
  two_factor?: boolean;
  email_ready?: boolean;
  email_prefs?: EmailPrefs;
  /** Session token returned only to app shells; the website uses the HttpOnly cookie instead. */
  token?: string;
}

/** A sign-in that needs a 6-digit code from email (new device or new network). */
export interface TwoFactorChallenge {
  two_factor: true;
  challenge: string;
  email_hint: string;
  message: string;
}

/** Optional email types for one account. All start off. */
export interface EmailPrefs {
  updates: boolean;
  reminders: boolean;
  social: boolean;
  streaks: boolean;
  news: boolean;
  /** UTC hour 0-23 for the daily revision reminder. */
  reminder_hour: number;
}

/** One device trusted for two-factor sign-in (hashed id, safe to show). */
export interface TrustedDeviceInfo {
  id: string;
  ip: string;
  user_agent: string;
  created_at: number;
  last_seen_at: number;
}

/** Reply from /api/account/security and /api/account/devices/revoke. */
export interface SecurityState {
  ok: boolean;
  two_factor: boolean;
  devices: TrustedDeviceInfo[];
  email: string;
  email_ready: boolean;
  message?: string;
}

/** Reply from /api/account/emails. */
export interface EmailPrefsState {
  ok: boolean;
  email: string;
  email_ready: boolean;
  prefs: EmailPrefs;
  message?: string;
}

/** One release from GitHub, cleaned for students. */
export interface WhatsNewRelease {
  version: string;
  title: string;
  published_at: string;
  url: string;
  items: string[];
}

/** Email service settings shown in the admin panel (the API key is never sent back). */
export interface AdminEmailConfig {
  provider: string;
  provider_label: string;
  from_email: string;
  from_name: string;
  public_url: string;
  has_key: boolean;
  key_hint: string;
  ready: boolean;
}

/** One row of the admin email log. */
export interface AdminOutboxMail {
  id: string;
  to: string;
  kind: string;
  subject: string;
  status: string;
  error: string;
  created_at: number;
  sent_at: number | null;
}

/** Reply from /api/admin/email. */
export interface AdminEmailState {
  ok: boolean;
  config: AdminEmailConfig;
  outbox: AdminOutboxMail[];
  last_error: string;
  latest_release: WhatsNewRelease | null;
  github_configured: boolean;
}

/** One DNS record that Resend needs for the sender domain. */
export interface AdminEmailSetupRecord {
  record: string;
  type: string;
  host: string;
  value: string;
  priority: number | null;
  status: string;
}

/** Reply from /api/admin/email/setup (one-click Resend setup). */
export interface AdminEmailSetupResult {
  ok: boolean;
  message: string;
  config?: AdminEmailConfig;
  verified: boolean;
  domain_name: string;
  domain_status: string;
  records: AdminEmailSetupRecord[];
  cli?: { ok: boolean; platform: string; cli_installed: boolean; cli_path: string; cli_version: string; message: string };
  test_sent: boolean;
  test_to: string;
  test_error: string;
}

// ----------------------------- admin panel + feedback -----------------------------

export interface AdminAccount {
  id: string;
  name: string;
  email: string;
  username: string;
  role: AccountRole;
  tags: string[];
  permissions: string[];
  cloud_sync: boolean;
  created_at: number;
  deleted: boolean;
  deleted_at: number | null;
  /** Whole hours left in the 3-day restore window, when deleted. */
  restore_hours_left: number | null;
}

export interface AdminBackup {
  name: string;
  size_bytes: number;
  modified_ms: number;
  kind: 'auto' | 'manual' | 'pre-update' | 'pre-restore' | 'other';
}

export interface AdminCheck {
  id: string;
  name: string;
  status: 'ok' | 'warn' | 'off' | 'error';
  detail: string;
}

export interface AdminAiConfig {
  configured: boolean;
  provider: string;
  base_url: string;
  model: string;
  timeout_seconds: number;
  key_set: boolean;
}

export interface AdminOverview {
  ok: boolean;
  version: string;
  uptime_seconds: number;
  time: string;
  counts: { active_accounts: number; deleted_accounts: number; workspaces: number; backups: number };
  data_size_bytes: number;
  ai: AdminAiConfig;
  repo: ServerUpdateStatus | null;
  checks: AdminCheck[];
  permissions: string[];
}

export interface FeedbackItem {
  id: string;
  user_id: string;
  name: string;
  email: string;
  kind: string;
  message: string;
  page: string;
  status: 'open' | 'done';
  created_at: number;
}

export interface ReviewLog {
  id: string;
  card_id: string;
  subject_id: string | null;
  rating: number;
  reviewed_at: number;
  elapsed_ms: number;
  scheduled_days: number;
  rev: Rev;
  deleted: boolean;
}

export interface SyncedDoc {
  id: string;
  kind: string;
  data: unknown;
  updated_at: number;
  rev: Rev;
  deleted: boolean;
}

export interface Workspace {
  schema: number;
  device_id: string;
  id_seq: number;
  profile: Profile | null;
  decks: Deck[];
  cards: Card[];
  notes: Note[];
  tasks: Task[];
  review_logs: ReviewLog[];
  rag_marks: RagMark[];
  /** Synced documents: school calendar, revision plan, settings and practice data. */
  docs?: SyncedDoc[];
}

export interface DayStat {
  date: string;
  reviews: number;
  correct: number;
}

export interface Analytics {
  streak: number;
  reviewed_today: number;
  due_now: number;
  total_cards: number;
  new_cards: number;
  learning_cards: number;
  review_cards: number;
  mastered_cards: number;
  suspended_cards: number;
  retention_30d: number;
  reviews_last_7_days: DayStat[];
  activity_28: DayStat[];
  tasks_due_today: number;
  tasks_done_today: number;
  active_notes: number;
}

export interface RatingPreview {
  rating: number;
  label: string;
  due_at: number;
}

export interface SyncRecord {
  key: string;
  kind: string;
  id: string;
  rev: Rev;
  deleted: boolean;
  data: unknown;
}

export interface MergeSummary {
  received: number;
  applied: number;
  ignored: number;
  applied_keys: string[];
  errors: string[];
}

export interface VaultFile {
  path: string;
  content: string;
  mtime_ms: number;
}

export interface VaultSummary {
  path: string;
  title: string;
  reason: string;
}

export interface VaultPlan {
  imported: VaultSummary[];
  exported: VaultSummary[];
  unchanged: number;
  conflicts: string[];
  remove_paths: string[];
  writes: { path: string; content: string }[];
}

export interface ChatMsg {
  role: 'user' | 'assistant' | 'system';
  content: string;
  error?: boolean;
  /** True while the answer is still arriving from the AI stream. */
  streaming?: boolean;
  /** Knowledge organiser titles that were given to the AI for this answer. */
  sources?: string[];
}

export interface GeneratedCard {
  front: string;
  back: string;
  explanation: string;
  card_type: 'basic' | 'cloze';
}

export interface ServerInfo {
  status: string;
  name: string;
  version: string;
  ai_configured: boolean;
  ai_provider?: string;
  ai_base_url: string;
  ai_model: string;
  sync: string;
  /** Server setting, kept for diagnostics. Normal users do not see admin controls. */
  admin_update?: boolean;
  /** Server setting, kept for diagnostics. Normal users do not see admin controls. */
  admin_account?: boolean;
  time: string;
}

/** Reply from GET /api/admin/update (admin server update card). */
export interface ServerUpdateStatus {
  configured: boolean;
  updating: boolean;
  version: string;
  can_update: boolean;
  update_available: boolean;
  dirty: boolean;
  branch: string;
  commit: string;
  remote: string;
  latest_commit: string;
  latest_version: string;
  message: string;
  log_tail: string;
  checked_at: string;
  /** Opt-in: the server updates itself after a new release is pushed to GitHub. */
  auto_update?: boolean;
  /** How often the server checks GitHub for a new release while auto-update is on. */
  auto_update_check_seconds?: number;
  /** When the last automatic update check ran (ISO time), when known. */
  last_auto_update_at?: string;
}

/** Reply from /api/app/update or the GitHub releases fallback. */
export interface AppUpdateInfo {
  ok: boolean;
  platform: string;
  latest_version: string;
  current_version: string;
  available: boolean;
  file?: string;
  url: string;
  size?: number;
  updated?: number;
  sha256?: string;
  message?: string;
}

export interface CloudMeta {
  code: string;
  autoSync: boolean;
  connected: boolean;
  cursor: number;
  lastSyncAt: number | null;
  /** App shells only: bearer token for the signed-in Keystone server (never set on the website). */
  sessionToken?: string;
}

export interface LinkRef {
  title: string;
  id: string | null;
  exists: boolean;
}

export interface NoteLinks {
  outgoing: LinkRef[];
  backlinks: LinkRef[];
}
