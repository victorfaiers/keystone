//! Workspace entities and all study operations.

use crate::curriculum;
use crate::notes::{extract_wikilinks, link_matches_title};
use crate::rev::{Clock, Rev};
use crate::srs;
use crate::starter;
use crate::util::{
    slugify, strip_basic_html, local_date_key, DAY_MS,
};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::{BTreeMap, HashSet};

pub const SCHEMA_VERSION: u32 = 1;

/// Common behaviour needed by the generic CRDT merge.
pub trait Entity {
    fn entity_id(&self) -> &str;
    fn entity_rev(&self) -> &Rev;
    fn entity_rev_mut(&mut self) -> &mut Rev;
}

#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum Tier {
    Foundation,
    Higher,
}

impl Default for Tier {
    fn default() -> Self {
        Tier::Higher
    }
}

impl Tier {
    pub fn label(self) -> &'static str {
        match self {
            Tier::Foundation => "Foundation",
            Tier::Higher => "Higher",
        }
    }
}

#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum ScienceRoute {
    Combined,
    Triple,
}

impl Default for ScienceRoute {
    fn default() -> Self {
        ScienceRoute::Combined
    }
}

impl ScienceRoute {
    pub fn label(self) -> &'static str {
        match self {
            ScienceRoute::Combined => "Combined Science",
            ScienceRoute::Triple => "Triple Science",
        }
    }
}

#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum CardType {
    Basic,
    Cloze,
}

impl Default for CardType {
    fn default() -> Self {
        CardType::Basic
    }
}

#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum CardState {
    New,
    Learning,
    Review,
    Relearning,
}

impl Default for CardState {
    fn default() -> Self {
        CardState::New
    }
}

impl CardState {
    pub fn label(self) -> &'static str {
        match self {
            CardState::New => "New",
            CardState::Learning => "Learning",
            CardState::Review => "Review",
            CardState::Relearning => "Relearning",
        }
    }
}

#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord)]
#[serde(rename_all = "snake_case")]
pub enum Priority {
    Low,
    Medium,
    High,
}

impl Default for Priority {
    fn default() -> Self {
        Priority::Medium
    }
}

// ---------------------------------------------------------------------------
// Profile
// ---------------------------------------------------------------------------

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct Profile {
    pub id: String,
    pub name: String,
    pub year_group: String,
    /// ISO date, `YYYY-MM-DD`.
    pub exam_date: String,
    pub maths_tier: Tier,
    pub science_route: ScienceRoute,
    pub science_tier: Tier,
    pub english_lit: bool,
    pub options: Vec<String>,
    pub daily_goal: u32,
    /// Preferred exam board by subject id (for example AQA, Edexcel, OCR).
    #[serde(default)]
    pub exam_boards: BTreeMap<String, String>,
    /// English Literature set texts the student is studying.
    #[serde(default)]
    pub set_texts: Vec<String>,
    /// True for a blank desk ("Try it without an account"): no starter tasks, cards or notes.
    #[serde(default)]
    pub blank: bool,
    pub created_at: u64,
    pub rev: Rev,
    #[serde(default)]
    pub deleted: bool,
}

impl Entity for Profile {
    fn entity_id(&self) -> &str {
        &self.id
    }
    fn entity_rev(&self) -> &Rev {
        &self.rev
    }
    fn entity_rev_mut(&mut self) -> &mut Rev {
        &mut self.rev
    }
}

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[serde(default)]
pub struct OnboardingInput {
    pub name: String,
    pub year_group: String,
    pub exam_date: String,
    pub maths_tier: Tier,
    pub science_route: ScienceRoute,
    pub science_tier: Tier,
    pub english_lit: bool,
    pub options: Vec<String>,
    pub daily_goal: Option<u32>,
    #[serde(default)]
    pub exam_boards: BTreeMap<String, String>,
    #[serde(default)]
    pub set_texts: Vec<String>,
    /// Skip the starter tasks, decks, cards and notes so the home page starts blank.
    #[serde(default)]
    pub blank: bool,
}

impl Profile {
    /// Ordered list of active subject ids, including expanded science subjects.
    pub fn subject_ids(&self) -> Vec<String> {
        let mut out = vec!["english-language".to_string()];
        if self.english_lit {
            out.push("english-literature".to_string());
        }
        out.push("mathematics".to_string());
        match self.science_route {
            ScienceRoute::Combined => out.push("combined-science".to_string()),
            ScienceRoute::Triple => {
                out.push("biology".to_string());
                out.push("chemistry".to_string());
                out.push("physics".to_string());
            }
        }
        for option in &self.options {
            if !out.contains(option) {
                out.push(option.clone());
            }
        }
        out
    }

    /// Short tier badge for a subject, or `None` when not tiered.
    pub fn tier_for(&self, subject_id: &str) -> Option<&'static str> {
        match subject_id {
            "mathematics" => Some(self.maths_tier.label()),
            "combined-science" | "biology" | "chemistry" | "physics" => Some(self.science_tier.label()),
            _ => None,
        }
    }

    pub fn science_label(&self) -> String {
        format!("{} · {}", self.science_route.label(), self.science_tier.label())
    }

    /// Compact description for AI system prompts (no sensitive data).
    pub fn summary(&self) -> String {
        let names: Vec<String> = self
            .subject_ids()
            .iter()
            .map(|id| {
                let name = curriculum::subject_name(id);
                match self.tier_for(id) {
                    Some(tier) => format!("{name} ({tier})"),
                    None => name,
                }
            })
            .collect();
        format!(
            "Student: {}. {}. Maths tier: {}. Science route: {} ({}). Subjects: {}.",
            self.name,
            self.year_group,
            self.maths_tier.label(),
            self.science_route.label(),
            self.science_tier.label(),
            names.join(", ")
        )
    }
}

fn validate_exam_date(raw: &str) -> Result<String, String> {
    let value = raw.trim();
    if value.is_empty() {
        return Ok("2027-05-17".to_string());
    }
    let bytes = value.as_bytes();
    let shape_ok = bytes.len() == 10
        && bytes[4] == b'-'
        && bytes[7] == b'-'
        && bytes.iter().enumerate().all(|(i, b)| i == 4 || i == 7 || b.is_ascii_digit());
    if !shape_ok {
        return Err("Exam date must use the format YYYY-MM-DD.".into());
    }
    let month: u32 = value[5..7].parse().unwrap_or(0);
    let day: u32 = value[8..10].parse().unwrap_or(0);
    if !(1..=12).contains(&month) || !(1..=31).contains(&day) {
        return Err("Exam date is not a valid calendar date.".into());
    }
    Ok(value.to_string())
}

fn clean_tags(tags: &[String]) -> Vec<String> {
    let mut out: Vec<String> = Vec::new();
    for raw in tags {
        let cleaned: String = raw
            .trim()
            .trim_start_matches('#')
            .to_lowercase()
            .chars()
            .filter(|c| !c.is_whitespace())
            .collect();
        if !cleaned.is_empty() && cleaned.len() <= 40 && !out.contains(&cleaned) {
            out.push(cleaned);
        }
    }
    out
}

fn clean_folder(raw: &str) -> String {
    let parts: Vec<String> = raw
        .replace('\\', "/")
        .split('/')
        .filter(|p| !p.trim().is_empty() && *p != "." && *p != "..")
        .take(6)
        .map(slugify)
        .collect();
    parts.join("/")
}

// ---------------------------------------------------------------------------
// Deck, Card, Note, Task, ReviewLog
// ---------------------------------------------------------------------------

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct Deck {
    pub id: String,
    pub title: String,
    pub subject_id: Option<String>,
    #[serde(default)]
    pub description: String,
    #[serde(default)]
    pub color: Option<String>,
    pub created_at: u64,
    pub updated_at: u64,
    pub rev: Rev,
    #[serde(default)]
    pub deleted: bool,
}

impl Entity for Deck {
    fn entity_id(&self) -> &str {
        &self.id
    }
    fn entity_rev(&self) -> &Rev {
        &self.rev
    }
    fn entity_rev_mut(&mut self) -> &mut Rev {
        &mut self.rev
    }
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct Card {
    pub id: String,
    pub deck_id: String,
    #[serde(default)]
    pub subject_id: Option<String>,
    #[serde(default)]
    pub card_type: CardType,
    pub front: String,
    #[serde(default)]
    pub back: String,
    #[serde(default)]
    pub explanation: String,
    #[serde(default)]
    pub tags: Vec<String>,
    pub created_at: u64,
    pub updated_at: u64,
    pub due_at: u64,
    #[serde(default)]
    pub stability: f64,
    #[serde(default = "default_difficulty")]
    pub difficulty: f64,
    #[serde(default)]
    pub reps: u32,
    #[serde(default)]
    pub lapses: u32,
    #[serde(default)]
    pub state: CardState,
    #[serde(default)]
    pub step: u32,
    #[serde(default)]
    pub last_review_at: Option<u64>,
    #[serde(default)]
    pub suspended: bool,
    pub rev: Rev,
    #[serde(default)]
    pub deleted: bool,
}

fn default_difficulty() -> f64 {
    5.0
}

impl Entity for Card {
    fn entity_id(&self) -> &str {
        &self.id
    }
    fn entity_rev(&self) -> &Rev {
        &self.rev
    }
    fn entity_rev_mut(&mut self) -> &mut Rev {
        &mut self.rev
    }
}

impl Card {
    /// Construct a fresh new-state card. Callers in a workspace set `rev` from the clock.
    #[allow(clippy::too_many_arguments)]
    pub fn new(
        id: String,
        deck_id: String,
        subject_id: Option<String>,
        card_type: CardType,
        front: String,
        back: String,
        device_id: &str,
        now_ms: u64,
    ) -> Self {
        Self {
            id,
            deck_id,
            subject_id,
            card_type,
            front,
            back,
            explanation: String::new(),
            tags: Vec::new(),
            created_at: now_ms,
            updated_at: now_ms,
            due_at: now_ms,
            stability: 0.0,
            difficulty: 5.0,
            reps: 0,
            lapses: 0,
            state: CardState::New,
            step: 0,
            last_review_at: None,
            suspended: false,
            rev: Rev { wall_ms: now_ms, counter: 0, device_id: device_id.to_string() },
            deleted: false,
        }
    }
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct Note {
    pub id: String,
    pub title: String,
    #[serde(default)]
    pub body: String,
    #[serde(default)]
    pub folder: String,
    #[serde(default)]
    pub tags: Vec<String>,
    #[serde(default)]
    pub extra: BTreeMap<String, String>,
    pub created_at: u64,
    pub updated_at: u64,
    pub rev: Rev,
    #[serde(default)]
    pub deleted: bool,
}

impl Entity for Note {
    fn entity_id(&self) -> &str {
        &self.id
    }
    fn entity_rev(&self) -> &Rev {
        &self.rev
    }
    fn entity_rev_mut(&mut self) -> &mut Rev {
        &mut self.rev
    }
}

#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum TaskKind {
    Task,
    Homework,
}

impl Default for TaskKind {
    fn default() -> Self {
        TaskKind::Task
    }
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct Task {
    pub id: String,
    pub title: String,
    #[serde(default)]
    pub subject_id: Option<String>,
    /// ISO date, `YYYY-MM-DD`.
    #[serde(default)]
    pub due_date: Option<String>,
    #[serde(default)]
    pub priority: Priority,
    #[serde(default = "default_estimate")]
    pub estimate_minutes: u32,
    /// Optional RAG link: the paper, topic and subtopic this revision task covers.
    /// The subtopic id is the exact row the student rates Red / Amber / Green.
    #[serde(default)]
    pub paper_id: Option<String>,
    #[serde(default)]
    pub topic_id: Option<String>,
    #[serde(default)]
    pub subtopic_id: Option<String>,
    /// Task list id: `brain-dump`, `homework`, `study-plan` or a custom list id.
    #[serde(default)]
    pub list_id: Option<String>,
    /// `homework` tasks can show a booklet week and repeat every week.
    #[serde(default)]
    pub kind: TaskKind,
    /// Booklet week shown beside the task (1-based).
    #[serde(default)]
    pub week: Option<u32>,
    /// Monday date (`YYYY-MM-DD`) of the week when `week` was set.
    #[serde(default)]
    pub week_start: Option<String>,
    /// When true, the week number and due date move forward one week every Monday.
    #[serde(default)]
    pub repeat_weekly: bool,
    #[serde(default)]
    pub done: bool,
    #[serde(default)]
    pub completed_at: Option<u64>,
    pub created_at: u64,
    pub updated_at: u64,
    pub rev: Rev,
    #[serde(default)]
    pub deleted: bool,
}

fn default_estimate() -> u32 {
    25
}

impl Entity for Task {
    fn entity_id(&self) -> &str {
        &self.id
    }
    fn entity_rev(&self) -> &Rev {
        &self.rev
    }
    fn entity_rev_mut(&mut self) -> &mut Rev {
        &mut self.rev
    }
}

/// Traffic-light confidence for a subtopic. `Untested` means the student has not rated it yet.
#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum RagStatus {
    Red,
    Amber,
    Green,
    Untested,
}

impl Default for RagStatus {
    fn default() -> Self {
        RagStatus::Untested
    }
}

/// One student's Red / Amber / Green confidence mark for a curriculum subtopic.
#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct RagMark {
    /// Stable id, `<subject_id>:<subtopic_id>`.
    pub id: String,
    pub subject_id: String,
    #[serde(default)]
    pub paper_id: String,
    #[serde(default)]
    pub topic_id: String,
    pub subtopic_id: String,
    #[serde(default)]
    pub status: RagStatus,
    #[serde(default)]
    pub note: String,
    pub updated_at: u64,
    pub rev: Rev,
    #[serde(default)]
    pub deleted: bool,
}

impl Entity for RagMark {
    fn entity_id(&self) -> &str {
        &self.id
    }
    fn entity_rev(&self) -> &Rev {
        &self.rev
    }
    fn entity_rev_mut(&mut self) -> &mut Rev {
        &mut self.rev
    }
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct ReviewLog {
    pub id: String,
    pub card_id: String,
    #[serde(default)]
    pub subject_id: Option<String>,
    pub rating: u8,
    pub reviewed_at: u64,
    #[serde(default)]
    pub elapsed_ms: u64,
    #[serde(default)]
    pub scheduled_days: f64,
    /// Snapshot before the review, used by Undo.
    pub prev: Card,
    pub rev: Rev,
    #[serde(default)]
    pub deleted: bool,
}

impl Entity for ReviewLog {
    fn entity_id(&self) -> &str {
        &self.id
    }
    fn entity_rev(&self) -> &Rev {
        &self.rev
    }
    fn entity_rev_mut(&mut self) -> &mut Rev {
        &mut self.rev
    }
}

/// A generic synced document. Calendars, the revision plan, device settings and
/// saved exam-practice data sync through these records, so every device gets the
/// same data and offline edits merge with the same newest-wins rules as cards and notes.
#[derive(Serialize, Deserialize, Clone, Debug, Default)]
pub struct Doc {
    pub id: String,
    /// Grouping used by the client (for example `calendar`, `revision-config`, `store-item`).
    #[serde(default)]
    pub kind: String,
    #[serde(default)]
    pub data: Value,
    #[serde(default)]
    pub updated_at: u64,
    pub rev: Rev,
    #[serde(default)]
    pub deleted: bool,
}

impl Entity for Doc {
    fn entity_id(&self) -> &str {
        &self.id
    }
    fn entity_rev(&self) -> &Rev {
        &self.rev
    }
    fn entity_rev_mut(&mut self) -> &mut Rev {
        &mut self.rev
    }
}

// ---------------------------------------------------------------------------
// Inputs
// ---------------------------------------------------------------------------

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[serde(default)]
pub struct DeckInput {
    pub id: Option<String>,
    pub title: String,
    pub subject_id: Option<String>,
    pub description: Option<String>,
    pub color: Option<String>,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[serde(default)]
pub struct CardInput {
    pub id: Option<String>,
    pub deck_id: String,
    pub subject_id: Option<String>,
    pub card_type: CardType,
    pub front: String,
    pub back: String,
    pub explanation: Option<String>,
    pub tags: Option<Vec<String>>,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[serde(default)]
pub struct NoteInput {
    pub id: Option<String>,
    pub title: String,
    pub body: String,
    pub folder: Option<String>,
    pub tags: Option<Vec<String>>,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[serde(default)]
pub struct RagInput {
    pub subject_id: String,
    pub paper_id: String,
    pub topic_id: String,
    pub subtopic_id: String,
    pub status: RagStatus,
    pub note: Option<String>,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[serde(default)]
pub struct TaskInput {
    pub id: Option<String>,
    pub title: String,
    pub subject_id: Option<String>,
    pub due_date: Option<String>,
    pub priority: Option<Priority>,
    pub estimate_minutes: Option<u32>,
    pub paper_id: Option<String>,
    pub topic_id: Option<String>,
    pub subtopic_id: Option<String>,
    pub list_id: Option<String>,
    pub kind: Option<TaskKind>,
    pub week: Option<u32>,
    pub week_start: Option<String>,
    pub repeat_weekly: Option<bool>,
}

// ---------------------------------------------------------------------------
// Analytics and links
// ---------------------------------------------------------------------------

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct DayStat {
    pub date: String,
    pub reviews: u32,
    pub correct: u32,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct Analytics {
    pub streak: u32,
    pub reviewed_today: u32,
    pub due_now: u32,
    pub total_cards: u32,
    pub new_cards: u32,
    pub learning_cards: u32,
    pub review_cards: u32,
    pub mastered_cards: u32,
    pub suspended_cards: u32,
    pub retention_30d: f64,
    pub reviews_last_7_days: Vec<DayStat>,
    pub activity_28: Vec<DayStat>,
    pub tasks_due_today: u32,
    pub tasks_done_today: u32,
    pub active_notes: u32,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct LinkRef {
    pub title: String,
    pub id: Option<String>,
    pub exists: bool,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct NoteLinks {
    pub outgoing: Vec<LinkRef>,
    pub backlinks: Vec<LinkRef>,
}

// ---------------------------------------------------------------------------
// Workspace
// ---------------------------------------------------------------------------

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct Workspace {
    #[serde(default = "default_schema")]
    pub schema: u32,
    pub device_id: String,
    pub clock: Clock,
    #[serde(default)]
    pub id_seq: u64,
    pub profile: Option<Profile>,
    #[serde(default)]
    pub decks: Vec<Deck>,
    #[serde(default)]
    pub cards: Vec<Card>,
    #[serde(default)]
    pub notes: Vec<Note>,
    #[serde(default)]
    pub tasks: Vec<Task>,
    #[serde(default)]
    pub review_logs: Vec<ReviewLog>,
    /// Traffic-light (Red / Amber / Green) confidence marks for curriculum subtopics.
    #[serde(default)]
    pub rag_marks: Vec<RagMark>,
    /// Synced documents: school calendar, revision plan, settings and practice data.
    #[serde(default)]
    pub docs: Vec<Doc>,
}

fn default_schema() -> u32 {
    SCHEMA_VERSION
}

impl Workspace {
    pub fn new(device_id: &str, now_ms: u64) -> Self {
        let device = if device_id.trim().is_empty() { "device" } else { device_id.trim() };
        let mut clock = Clock::new(device);
        clock.observe(&Rev { wall_ms: now_ms, counter: 0, device_id: device.to_string() });
        Self {
            schema: SCHEMA_VERSION,
            device_id: device.to_string(),
            clock,
            id_seq: 0,
            profile: None,
            decks: Vec::new(),
            cards: Vec::new(),
            notes: Vec::new(),
            tasks: Vec::new(),
            review_logs: Vec::new(),
            rag_marks: Vec::new(),
            docs: Vec::new(),
        }
    }

    /// Load persisted state and bind it to this device's clock node.
    pub fn load_state(json: &str, device_id: &str, now_ms: u64) -> Result<Self, String> {
        let mut ws: Workspace = serde_json::from_str(json).map_err(|e| format!("Could not read saved workspace: {e}"))?;
        if ws.schema > SCHEMA_VERSION {
            return Err(format!("This workspace needs a newer version of Keystone (schema {}).", ws.schema));
        }
        ws.ensure_device(device_id, now_ms);
        Ok(ws)
    }

    pub fn ensure_device(&mut self, device_id: &str, now_ms: u64) {
        let device = if device_id.trim().is_empty() { "device" } else { device_id.trim() };
        if self.device_id != device {
            self.device_id = device.to_string();
            self.clock.set_node(device);
            self.clock.observe(&Rev { wall_ms: now_ms, counter: 0, device_id: device.to_string() });
        } else if self.clock.node != device {
            self.clock.set_node(device);
        }
    }

    pub(crate) fn tick(&mut self, now_ms: u64) -> Rev {
        self.clock.tick(now_ms)
    }

    pub(crate) fn next_id(&mut self, prefix: &str, now_ms: u64) -> String {
        self.id_seq = self.id_seq.wrapping_add(1);
        let node: String = self.clock.node.chars().filter(|c| c.is_ascii_alphanumeric()).take(6).collect();
        let node = if node.is_empty() { "dev".to_string() } else { node };
        format!("{prefix}-{node}-{:x}{:x}", now_ms, self.id_seq)
    }

    pub fn profile_summary(&self) -> String {
        self.profile.as_ref().map(|p| p.summary()).unwrap_or_else(|| "GCSE student using Keystone.".to_string())
    }

    // ----------------------------- Onboarding -----------------------------

    fn clean_onboarding(&self, input: &OnboardingInput) -> Result<OnboardingInput, String> {
        let name = input.name.trim();
        if name.chars().count() > 60 {
            return Err("Name must be 60 characters or fewer.".into());
        }
        let year_group = if input.year_group.trim().is_empty() { "Year 11".to_string() } else { input.year_group.trim().to_string() };
        if year_group.chars().count() > 24 {
            return Err("Year group must be 24 characters or fewer.".into());
        }
        let exam_date = validate_exam_date(&input.exam_date)?;
        let mut options: Vec<String> = Vec::new();
        for raw in &input.options {
            let id = raw.trim();
            if id.is_empty() {
                continue;
            }
            if !curriculum::is_option_subject(id) {
                return Err(format!("'{id}' is not an option subject in the curriculum."));
            }
            if !options.iter().any(|o| o == id) {
                options.push(id.to_string());
            }
        }
        if options.len() > 6 {
            return Err("Choose no more than 6 option subjects.".into());
        }
        let existing_goal = self.profile.as_ref().map(|p| p.daily_goal).unwrap_or(20);
        let daily_goal = input.daily_goal.unwrap_or(existing_goal).clamp(5, 200);
        let mut exam_boards: BTreeMap<String, String> = BTreeMap::new();
        for (subject, board) in &input.exam_boards {
            let key = subject.trim();
            let value = board.trim();
            if key.is_empty() || value.is_empty() || key.len() > 48 || value.len() > 32 {
                continue;
            }
            if exam_boards.len() < 20 {
                exam_boards.insert(key.to_string(), value.to_string());
            }
        }
        let mut set_texts: Vec<String> = Vec::new();
        for raw in &input.set_texts {
            let text = raw.trim();
            if text.is_empty() || text.len() > 80 {
                continue;
            }
            if !set_texts.iter().any(|t| t == text) {
                set_texts.push(text.to_string());
            }
            if set_texts.len() >= 12 {
                break;
            }
        }
        Ok(OnboardingInput {
            name: if name.is_empty() { "Student".into() } else { name.to_string() },
            year_group,
            exam_date,
            maths_tier: input.maths_tier,
            science_route: input.science_route,
            science_tier: input.science_tier,
            english_lit: input.english_lit,
            options,
            daily_goal: Some(daily_goal),
            exam_boards,
            set_texts,
            blank: input.blank,
        })
    }

    /// Create or edit the study profile. New subjects get starter decks, cards and unit-map notes.
    pub fn complete_onboarding(&mut self, input: &OnboardingInput, now_ms: u64) -> Result<Profile, String> {
        let clean = self.clean_onboarding(input)?;
        let blank = clean.blank;
        let rev = self.tick(now_ms);
        let created_at = self.profile.as_ref().map(|p| p.created_at).unwrap_or(now_ms);
        let previous = self.profile.clone();
        let exam_boards = if clean.exam_boards.is_empty() {
            previous.as_ref().map(|p| p.exam_boards.clone()).unwrap_or_default()
        } else {
            clean.exam_boards.clone()
        };
        let set_texts = if clean.set_texts.is_empty() {
            previous.as_ref().map(|p| p.set_texts.clone()).unwrap_or_default()
        } else {
            clean.set_texts.clone()
        };
        let profile = Profile {
            id: "profile".into(),
            name: clean.name.clone(),
            year_group: clean.year_group.clone(),
            exam_date: clean.exam_date.clone(),
            maths_tier: clean.maths_tier,
            science_route: clean.science_route,
            science_tier: clean.science_tier,
            english_lit: clean.english_lit,
            options: clean.options.clone(),
            daily_goal: clean.daily_goal.unwrap_or(20),
            exam_boards,
            set_texts,
            blank,
            created_at,
            rev,
            deleted: false,
        };
        self.profile = Some(profile.clone());
        if !blank {
            self.ensure_subject_material(now_ms);
        }
        Ok(profile)
    }

    pub fn set_daily_goal(&mut self, goal: u32, now_ms: u64) -> Result<(), String> {
        let goal = goal.clamp(5, 200);
        let rev = self.tick(now_ms);
        let profile = self.profile.as_mut().ok_or("Set up your profile first.")?;
        profile.daily_goal = goal;
        profile.rev = rev;
        Ok(())
    }

    /// Change the name shown on the dashboard and profile.
    pub fn set_profile_name(&mut self, name: &str, now_ms: u64) -> Result<Profile, String> {
        let clean = name.trim();
        if clean.is_empty() {
            return Err("Enter your name.".into());
        }
        if clean.chars().count() > 60 {
            return Err("Keep your name to 60 characters or fewer.".into());
        }
        let rev = self.tick(now_ms);
        let profile = self.profile.as_mut().ok_or("Set up your profile first.")?;
        profile.name = clean.to_string();
        profile.rev = rev;
        Ok(profile.clone())
    }

    /// Top up starter decks with any built-in cards and material added in newer versions.
    pub fn refresh_study_material(&mut self, now_ms: u64) {
        // A blank desk stays blank: starter tasks, cards and notes only come from onboarding.
        if self.profile.as_ref().map(|p| p.blank).unwrap_or(false) {
            return;
        }
        self.ensure_subject_material(now_ms);
    }

    /// Save exam-board preferences and English set texts on the profile.
    pub fn set_profile_prefs(&mut self, boards: BTreeMap<String, String>, set_texts: Vec<String>, now_ms: u64) -> Result<Profile, String> {
        let rev = self.tick(now_ms);
        let profile = self.profile.as_mut().ok_or("Set up your profile first.")?;
        let mut clean_boards: BTreeMap<String, String> = BTreeMap::new();
        for (subject, board) in boards {
            let key = subject.trim();
            let value = board.trim();
            if key.is_empty() || value.is_empty() || key.len() > 48 || value.len() > 32 {
                continue;
            }
            if clean_boards.len() < 20 {
                clean_boards.insert(key.to_string(), value.to_string());
            }
        }
        let mut clean_texts: Vec<String> = Vec::new();
        for raw in set_texts {
            let text = raw.trim();
            if text.is_empty() || text.len() > 80 {
                continue;
            }
            if !clean_texts.iter().any(|t| t == text) {
                clean_texts.push(text.to_string());
            }
            if clean_texts.len() >= 12 {
                break;
            }
        }
        profile.exam_boards = clean_boards;
        profile.set_texts = clean_texts;
        profile.rev = rev;
        Ok(profile.clone())
    }

    fn ensure_subject_material(&mut self, now_ms: u64) {
        let Some(profile) = self.profile.as_ref() else {
            return;
        };
        let subject_ids = profile.subject_ids();

        for subject_id in &subject_ids {
            let Some(subject) = curriculum::subject_ref(subject_id) else {
                continue;
            };
            let pack = starter::starter_cards(&subject.id);
            let pack_fronts: HashSet<String> = pack.iter().map(|s| s.front.trim().to_lowercase()).collect();
            // "fresh" is true for a new deck; false when topping up an existing starter deck.
            let mut target_deck: Option<(String, bool)> = None;
            if pack.is_empty() {
                // Subjects without a built-in pack (for example Spanish, Graphics and the
                // coursework art/media subjects) keep only the cards the student wrote.
                // Remove old built-in starter cards, and drop a starter deck left empty.
                let stale_cards: Vec<String> = self
                    .cards
                    .iter()
                    .filter(|c| {
                        !c.deleted
                            && c.subject_id.as_deref() == Some(subject_id.as_str())
                            && c.tags.iter().any(|t| t == "starter")
                    })
                    .map(|c| c.id.clone())
                    .collect();
                for card_id in stale_cards {
                    let rev = self.tick(now_ms);
                    if let Some(card) = self.cards.iter_mut().find(|c| c.id == card_id) {
                        card.deleted = true;
                        card.updated_at = now_ms;
                        card.rev = rev;
                    }
                }
                let empty_starter_decks: Vec<String> = self
                    .decks
                    .iter()
                    .filter(|d| {
                        !d.deleted
                            && d.subject_id.as_deref() == Some(subject_id.as_str())
                            && d.title.ends_with(" · Starter deck")
                            && !self.cards.iter().any(|c| c.deck_id == d.id && !c.deleted)
                    })
                    .map(|d| d.id.clone())
                    .collect();
                for deck_id in empty_starter_decks {
                    let rev = self.tick(now_ms);
                    if let Some(deck) = self.decks.iter_mut().find(|d| d.id == deck_id) {
                        deck.deleted = true;
                        deck.updated_at = now_ms;
                        deck.rev = rev;
                    }
                }
            } else {
                let has_deck = self.decks.iter().any(|d| !d.deleted && d.subject_id.as_deref() == Some(subject_id.as_str()));
                if !has_deck {
                    let deck_id = self.next_id("deck", now_ms);
                    let rev = self.tick(now_ms);
                    self.decks.push(Deck {
                        id: deck_id.clone(),
                        title: format!("{} · Starter deck", subject.short_name),
                        subject_id: Some(subject.id.clone()),
                        description: "Built-in starter cards. Edit, suspend or add your own.".into(),
                        color: Some(subject.color.clone()),
                        created_at: now_ms,
                        updated_at: now_ms,
                        rev,
                        deleted: false,
                    });
                    target_deck = Some((deck_id, true));
                } else if let Some(deck) = self
                    .decks
                    .iter()
                    .filter(|d| !d.deleted && d.subject_id.as_deref() == Some(subject_id.as_str()))
                    .min_by_key(|d| d.created_at)
                {
                    // Add newly shipped starter cards to an existing starter deck. Decks without any
                    // starter cards (for example a deck the student made) are left alone.
                    let has_starter = self.cards.iter().any(|c| c.deck_id == deck.id && c.tags.iter().any(|t| t == "starter"));
                    if has_starter {
                        target_deck = Some((deck.id.clone(), false));
                    }
                }
                if let Some((deck_id, fresh)) = target_deck.clone() {
                    if !fresh {
                        // Replace old built-in cards that are no longer in the curated pack
                        // (for example generic skill cards). Student-made cards are untouched.
                        let stale_cards: Vec<String> = self
                            .cards
                            .iter()
                            .filter(|c| {
                                c.deck_id == deck_id
                                    && !c.deleted
                                    && c.tags.iter().any(|t| t == "starter")
                                    && !pack_fronts.contains(&c.front.trim().to_lowercase())
                            })
                            .map(|c| c.id.clone())
                            .collect();
                        for card_id in stale_cards {
                            let rev = self.tick(now_ms);
                            if let Some(card) = self.cards.iter_mut().find(|c| c.id == card_id) {
                                card.deleted = true;
                                card.updated_at = now_ms;
                                card.rev = rev;
                            }
                        }
                    }
                }
            }
            if let Some((deck_id, fresh)) = target_deck {
                // Top-ups never bring back cards the student already has, including ones they deleted.
                let known: HashSet<String> = if fresh {
                    HashSet::new()
                } else {
                    self.cards
                        .iter()
                        .filter(|c| c.deck_id == deck_id)
                        .map(|c| c.front.trim().to_lowercase())
                        .collect()
                };
                for seed in starter::starter_cards(&subject.id) {
                    if !fresh && known.contains(&seed.front.trim().to_lowercase()) {
                        continue;
                    }
                    let card_id = self.next_id("card", now_ms);
                    let rev = self.tick(now_ms);
                    let device = self.clock.node.clone();
                    let mut card = Card::new(
                        card_id,
                        deck_id.clone(),
                        Some(subject.id.clone()),
                        seed.card_type,
                        seed.front,
                        seed.back,
                        &device,
                        now_ms,
                    );
                    card.explanation = seed.explanation;
                    let mut tags = clean_tags(&seed.tags);
                    if !tags.iter().any(|t| t == &subject.id) {
                        tags.push(subject.id.clone());
                    }
                    if !tags.iter().any(|t| t == "starter") {
                        tags.push("starter".into());
                    }
                    card.tags = tags;
                    card.rev = rev;
                    self.cards.push(card);
                }
            }

            let has_unit_note = self.notes.iter().any(|n| {
                !n.deleted
                    && n.tags.iter().any(|t| t == "unit-map")
                    && n.tags.iter().any(|t| t == &subject.id)
            });
            if !has_unit_note {
                let note_id = self.next_id("note", now_ms);
                let rev = self.tick(now_ms);
                self.notes.push(Note {
                    id: note_id,
                    title: format!("{} — unit map", subject.short_name),
                    body: starter::unit_note_body(subject),
                    folder: "unit-maps".into(),
                    tags: vec!["unit-map".into(), subject.id.clone()],
                    extra: BTreeMap::new(),
                    created_at: now_ms,
                    updated_at: now_ms,
                    rev,
                    deleted: false,
                });
            }
        }

        let has_welcome = self.notes.iter().any(|n| !n.deleted && n.tags.iter().any(|t| t == "welcome"));
        if !has_welcome {
            let note_id = self.next_id("note", now_ms);
            let rev = self.tick(now_ms);
            let links: Vec<String> = subject_ids
                .iter()
                .filter_map(|id| curriculum::subject_ref(id))
                .map(|s| format!("- [[{} — unit map]]", s.short_name))
                .collect();
            self.notes.push(Note {
                id: note_id,
                title: "Start here — how Keystone works".into(),
                body: starter::welcome_note_body(&links),
                folder: "guides".into(),
                tags: vec!["welcome".into(), "guide".into()],
                extra: BTreeMap::new(),
                created_at: now_ms,
                updated_at: now_ms,
                rev,
                deleted: false,
            });
        }

        if self.tasks.is_empty() {
            for seed in starter::starter_tasks(now_ms) {
                let task_id = self.next_id("task", now_ms);
                let rev = self.tick(now_ms);
                self.tasks.push(Task {
                    id: task_id,
                    title: seed.title,
                    subject_id: seed.subject_id,
                    due_date: Some(seed.due_date),
                    priority: seed.priority,
                    estimate_minutes: seed.estimate_minutes,
                    paper_id: None,
                    topic_id: None,
                    subtopic_id: None,
                    list_id: None,
                    kind: TaskKind::Task,
                    week: None,
                    week_start: None,
                    repeat_weekly: false,
                    done: false,
                    completed_at: None,
                    created_at: now_ms,
                    updated_at: now_ms,
                    rev,
                    deleted: false,
                });
            }
        }
    }

    // ------------------------------- Decks --------------------------------

    pub fn upsert_deck(&mut self, input: &DeckInput, now_ms: u64) -> Result<Deck, String> {
        let title = input.title.trim();
        if title.is_empty() {
            return Err("Give the deck a title.".into());
        }
        if title.chars().count() > 80 {
            return Err("Deck title must be 80 characters or fewer.".into());
        }
        let subject_id = match input.subject_id.as_deref().map(str::trim) {
            Some(id) if !id.is_empty() => {
                if curriculum::subject_ref(id).is_none() {
                    return Err(format!("Unknown subject '{id}'."));
                }
                Some(id.to_string())
            }
            _ => None,
        };
        let description = input.description.clone().unwrap_or_default().trim().chars().take(240).collect::<String>();
        let color = input.color.clone().filter(|c| !c.trim().is_empty());
        let rev = self.tick(now_ms);

        if let Some(id) = input.id.as_deref() {
            let deck = self.decks.iter_mut().find(|d| d.id == id && !d.deleted).ok_or("Deck not found.")?;
            deck.title = title.to_string();
            deck.subject_id = subject_id;
            deck.description = description;
            deck.color = color;
            deck.updated_at = now_ms;
            deck.rev = rev;
            return Ok(deck.clone());
        }

        let deck = Deck {
            id: self.next_id("deck", now_ms),
            title: title.to_string(),
            subject_id,
            description,
            color,
            created_at: now_ms,
            updated_at: now_ms,
            rev,
            deleted: false,
        };
        self.decks.push(deck.clone());
        Ok(deck)
    }

    /// Soft-delete a deck and all of its cards (tombstones propagate to other devices).
    pub fn delete_deck(&mut self, deck_id: &str, now_ms: u64) -> Result<(), String> {
        let idx = self.decks.iter().position(|d| d.id == deck_id && !d.deleted).ok_or("Deck not found.")?;
        let rev = self.tick(now_ms);
        self.decks[idx].deleted = true;
        self.decks[idx].updated_at = now_ms;
        self.decks[idx].rev = rev;
        let card_ids: Vec<String> = self.cards.iter().filter(|c| c.deck_id == deck_id && !c.deleted).map(|c| c.id.clone()).collect();
        for card_id in card_ids {
            let card_rev = self.tick(now_ms);
            if let Some(c) = self.cards.iter_mut().find(|c| c.id == card_id) {
                c.deleted = true;
                c.updated_at = now_ms;
                c.rev = card_rev;
            }
        }
        Ok(())
    }

    // ------------------------------- Cards --------------------------------

    pub fn upsert_card(&mut self, input: &CardInput, now_ms: u64) -> Result<Card, String> {
        let deck = self
            .decks
            .iter()
            .find(|d| d.id == input.deck_id && !d.deleted)
            .ok_or("Choose a deck for this card.")?
            .clone();
        let front = input.front.trim().to_string();
        let back = input.back.trim().to_string();
        if front.is_empty() {
            return Err("The front of the card cannot be empty.".into());
        }
        if front.chars().count() > 1500 || back.chars().count() > 3000 {
            return Err("This card is too long. Keep fronts under 1500 and backs under 3000 characters.".into());
        }
        if input.card_type == CardType::Cloze && !(front.contains("{{c") && front.contains("::") && front.contains("}}")) {
            return Err("Cloze cards need at least one deletion, for example {{c1::mitochondria}}.".into());
        }
        if input.card_type == CardType::Basic && back.is_empty() {
            return Err("Add an answer for the back of the card.".into());
        }
        let explanation: String = input.explanation.clone().unwrap_or_default().trim().chars().take(2000).collect();
        let tags = clean_tags(input.tags.as_deref().unwrap_or(&[]));
        let subject_id = deck.subject_id.clone();
        let rev = self.tick(now_ms);

        if let Some(id) = input.id.as_deref() {
            let card = self.cards.iter_mut().find(|c| c.id == id && !c.deleted).ok_or("Card not found.")?;
            card.deck_id = input.deck_id.clone();
            card.subject_id = subject_id;
            card.card_type = input.card_type;
            card.front = front;
            card.back = back;
            card.explanation = explanation;
            card.tags = tags;
            card.updated_at = now_ms;
            card.rev = rev;
            return Ok(card.clone());
        }

        let device = self.clock.node.clone();
        let mut card = Card::new(
            self.next_id("card", now_ms),
            input.deck_id.clone(),
            subject_id,
            input.card_type,
            front,
            back,
            &device,
            now_ms,
        );
        card.explanation = explanation;
        card.tags = tags;
        card.rev = rev;
        self.cards.push(card.clone());
        Ok(card)
    }

    pub fn delete_card(&mut self, card_id: &str, now_ms: u64) -> Result<(), String> {
        let rev = self.tick(now_ms);
        let card = self.cards.iter_mut().find(|c| c.id == card_id && !c.deleted).ok_or("Card not found.")?;
        card.deleted = true;
        card.updated_at = now_ms;
        card.rev = rev;
        Ok(())
    }

    /// Review a card. `rating`: 1 Again, 2 Hard, 3 Good, 4 Easy.
    pub fn review_card(&mut self, card_id: &str, rating: u8, now_ms: u64) -> Result<ReviewLog, String> {
        if !(1..=4).contains(&rating) {
            return Err("Rating must be between 1 (Again) and 4 (Easy).".into());
        }
        let idx = self.cards.iter().position(|c| c.id == card_id && !c.deleted).ok_or("Card not found.")?;
        let prev = self.cards[idx].clone();
        let elapsed_ms = prev.last_review_at.map(|t| now_ms.saturating_sub(t)).unwrap_or(0);
        srs::apply_review(&mut self.cards[idx], rating, now_ms);
        let card_rev = self.tick(now_ms);
        let (subject_id, due_at) = {
            let card = &mut self.cards[idx];
            card.rev = card_rev;
            card.updated_at = now_ms;
            (card.subject_id.clone(), card.due_at)
        };
        let log_id = self.next_id("log", now_ms);
        let log_rev = self.tick(now_ms);
        let log = ReviewLog {
            id: log_id,
            card_id: card_id.to_string(),
            subject_id,
            rating,
            reviewed_at: now_ms,
            elapsed_ms,
            scheduled_days: due_at.saturating_sub(now_ms) as f64 / DAY_MS as f64,
            prev,
            rev: log_rev,
            deleted: false,
        };
        self.review_logs.push(log.clone());
        Ok(log)
    }

    /// Undo the most recent review of a card, restoring its memory state.
    pub fn undo_last_review(&mut self, card_id: &str, now_ms: u64) -> Result<(), String> {
        let log_idx = self
            .review_logs
            .iter()
            .enumerate()
            .filter(|(_, l)| l.card_id == card_id && !l.deleted)
            .max_by(|(_, a), (_, b)| a.reviewed_at.cmp(&b.reviewed_at).then_with(|| a.rev.cmp(&b.rev)))
            .map(|(i, _)| i)
            .ok_or("There is no review to undo.")?;
        let prev = self.review_logs[log_idx].prev.clone();
        let card_idx = self.cards.iter().position(|c| c.id == card_id && !c.deleted).ok_or("Card not found.")?;
        let rev = self.tick(now_ms);
        let card = &mut self.cards[card_idx];
        card.due_at = prev.due_at;
        card.stability = prev.stability;
        card.difficulty = prev.difficulty;
        card.reps = prev.reps;
        card.lapses = prev.lapses;
        card.state = prev.state;
        card.step = prev.step;
        card.last_review_at = prev.last_review_at;
        card.suspended = prev.suspended;
        card.rev = rev;
        card.updated_at = now_ms;

        let log_rev = self.tick(now_ms);
        let log = &mut self.review_logs[log_idx];
        log.deleted = true;
        log.rev = log_rev;
        Ok(())
    }

    /// Cards available to study now, optionally limited to a deck or subject.
    /// With no filter and `limit > 0`, subjects are interleaved in round-robin order.
    pub fn study_queue(&self, deck_id: Option<&str>, subject_id: Option<&str>, limit: usize, now_ms: u64) -> Vec<Card> {
        if limit == 0 {
            return Vec::new();
        }
        let due: Vec<Card> = self
            .cards
            .iter()
            .filter(|c| {
                !c.deleted
                    && !c.suspended
                    && c.due_at <= now_ms
                    && deck_id.map(|d| c.deck_id == d).unwrap_or(true)
                    && subject_id.map(|s| c.subject_id.as_deref() == Some(s)).unwrap_or(true)
            })
            .cloned()
            .collect();

        if deck_id.is_some() || subject_id.is_some() {
            let mut list = due;
            list.sort_by(|a, b| study_priority(a).cmp(&study_priority(b)).then_with(|| a.due_at.cmp(&b.due_at)).then_with(|| a.id.cmp(&b.id)));
            list.truncate(limit);
            return list;
        }

        let mut groups: BTreeMap<String, Vec<Card>> = BTreeMap::new();
        for card in due {
            groups.entry(card.subject_id.clone().unwrap_or_else(|| "general".into())).or_default().push(card);
        }
        for list in groups.values_mut() {
            list.sort_by(|a, b| study_priority(a).cmp(&study_priority(b)).then_with(|| a.due_at.cmp(&b.due_at)).then_with(|| a.id.cmp(&b.id)));
        }
        let mut keys: Vec<String> = groups.keys().cloned().collect();
        keys.sort();
        let mut out = Vec::with_capacity(limit.min(256));
        let mut idx = 0usize;
        while out.len() < limit {
            let mut progressed = false;
            for key in &keys {
                if let Some(list) = groups.get_mut(key) {
                    if idx < list.len() {
                        out.push(list[idx].clone());
                        progressed = true;
                        if out.len() >= limit {
                            break;
                        }
                    }
                }
            }
            if !progressed {
                break;
            }
            idx += 1;
        }
        out
    }

    // ------------------------------- TSV ----------------------------------

    /// Import an Anki-compatible tab-separated export (`Front`, `Back`, `Tags`).
    pub fn import_anki_tsv(&mut self, deck_id: &str, text: &str, now_ms: u64) -> Result<usize, String> {
        let deck = self
            .decks
            .iter()
            .find(|d| d.id == deck_id && !d.deleted)
            .ok_or("Choose a deck to import into.")?
            .clone();
        let mut count = 0usize;
        let mut skipped = 0usize;
        for raw_line in text.lines().take(5000) {
            let line = raw_line.trim_end_matches('\r');
            if line.trim().is_empty() || line.starts_with('#') {
                continue;
            }
            let cols: Vec<&str> = line.split('\t').collect();
            if cols.len() < 2 {
                skipped += 1;
                continue;
            }
            let front = strip_basic_html(cols[0]);
            let back = strip_basic_html(cols[1]);
            if front.is_empty() {
                skipped += 1;
                continue;
            }
            let is_cloze = front.contains("{{c") && front.contains("::") && front.contains("}}");
            if !is_cloze && back.is_empty() {
                skipped += 1;
                continue;
            }
            let mut tags: Vec<String> = cols
                .get(2)
                .map(|t| t.split_whitespace().map(|s| s.to_string()).collect())
                .unwrap_or_default();
            tags.push("imported".into());
            let tags = clean_tags(&tags);
            let card_type = if is_cloze { CardType::Cloze } else { CardType::Basic };
            let card_id = self.next_id("card", now_ms);
            let rev = self.tick(now_ms);
            let device = self.clock.node.clone();
            let mut card = Card::new(card_id, deck.id.clone(), deck.subject_id.clone(), card_type, front, back, &device, now_ms);
            card.tags = tags;
            card.rev = rev;
            self.cards.push(card);
            count += 1;
        }
        if count == 0 {
            return Err(if skipped > 0 {
                "No valid rows found. Each row needs a front and a back, separated by a tab.".into()
            } else {
                "No cards found in that file.".into()
            });
        }
        Ok(count)
    }

    /// Export cards as tab-separated text that Anki can import.
    pub fn export_anki_tsv(&self, deck_id: Option<&str>, subject_id: Option<&str>) -> String {
        let mut out = String::from("#separator:tab\n#html:true\n#columns:Front\tBack\tTags\n");
        let mut cards: Vec<&Card> = self
            .cards
            .iter()
            .filter(|c| {
                !c.deleted
                    && deck_id.map(|d| c.deck_id == d).unwrap_or(true)
                    && subject_id.map(|s| c.subject_id.as_deref() == Some(s)).unwrap_or(true)
            })
            .collect();
        cards.sort_by(|a, b| a.created_at.cmp(&b.created_at).then_with(|| a.id.cmp(&b.id)));
        for card in cards {
            let clean = |s: &str| s.replace('\t', " ").replace("\r\n", "\n").replace('\n', "<br>");
            out.push_str(&format!("{}\t{}\t{}\n", clean(&card.front), clean(&card.back), card.tags.join(" ")));
        }
        out
    }

    // ------------------------------- Notes --------------------------------

    pub fn upsert_note(&mut self, input: &NoteInput, now_ms: u64) -> Result<Note, String> {
        let title: String = input.title.trim().chars().take(160).collect();
        let body = input.body.trim().to_string();
        let folder = clean_folder(input.folder.as_deref().unwrap_or(""));
        let tags = clean_tags(input.tags.as_deref().unwrap_or(&[]));
        let rev = self.tick(now_ms);

        if let Some(id) = input.id.as_deref() {
            let note = self.notes.iter_mut().find(|n| n.id == id && !n.deleted).ok_or("Note not found.")?;
            note.title = if title.is_empty() { "Untitled".into() } else { title };
            note.body = body;
            note.folder = folder;
            note.tags = tags;
            note.updated_at = now_ms;
            note.rev = rev;
            return Ok(note.clone());
        }
        let note = Note {
            id: self.next_id("note", now_ms),
            title: if title.is_empty() { "Untitled".into() } else { title },
            body,
            folder,
            tags,
            extra: BTreeMap::new(),
            created_at: now_ms,
            updated_at: now_ms,
            rev,
            deleted: false,
        };
        self.notes.push(note.clone());
        Ok(note)
    }

    pub fn delete_note(&mut self, note_id: &str, now_ms: u64) -> Result<(), String> {
        let rev = self.tick(now_ms);
        let note = self.notes.iter_mut().find(|n| n.id == note_id && !n.deleted).ok_or("Note not found.")?;
        note.deleted = true;
        note.updated_at = now_ms;
        note.rev = rev;
        Ok(())
    }

    /// Resolve `[[wikilinks]]` in a note and collect notes that link to it.
    pub fn links_for(&self, note_id: &str) -> Result<NoteLinks, String> {
        let note = self.notes.iter().find(|n| n.id == note_id && !n.deleted).ok_or("Note not found.")?;
        let active: Vec<&Note> = self.notes.iter().filter(|n| !n.deleted).collect();
        let outgoing = extract_wikilinks(&note.body)
            .into_iter()
            .map(|target| {
                let found = active.iter().find(|n| link_matches_title(&target, &n.title));
                LinkRef { title: found.map(|n| n.title.clone()).unwrap_or(target), id: found.map(|n| n.id.clone()), exists: found.is_some() }
            })
            .collect();
        let backlinks = active
            .iter()
            .filter(|n| n.id != note.id && extract_wikilinks(&n.body).iter().any(|l| link_matches_title(l, &note.title)))
            .map(|n| LinkRef { title: n.title.clone(), id: Some(n.id.clone()), exists: true })
            .collect();
        Ok(NoteLinks { outgoing, backlinks })
    }

    // ------------------------------- Tasks --------------------------------

    fn valid_optional_date(raw: &Option<String>) -> Result<Option<String>, String> {
        match raw.as_deref().map(str::trim) {
            None | Some("") => Ok(None),
            Some(value) => validate_exam_date(value).map(Some),
        }
    }

    pub fn upsert_task(&mut self, input: &TaskInput, now_ms: u64) -> Result<Task, String> {
        let title: String = input.title.trim().chars().take(180).collect();
        if title.is_empty() {
            return Err("Give the task a title.".into());
        }
        let subject_id = match input.subject_id.as_deref().map(str::trim) {
            None | Some("") => None,
            Some(id) => {
                if curriculum::subject_ref(id).is_none() {
                    return Err(format!("Unknown subject '{id}'."));
                }
                Some(id.to_string())
            }
        };
        let due_date = Self::valid_optional_date(&input.due_date)?;
        let priority = input.priority.unwrap_or(Priority::Medium);
        let estimate = input.estimate_minutes.unwrap_or(25).clamp(5, 480);
        // A revision link only makes sense with a subject. Trim and cap the ids so a bad caller
        // cannot store unbounded strings; the UI resolves them against its RAG sheets.
        let clean_link = |raw: &Option<String>| -> Option<String> {
            let value: String = raw.as_deref().unwrap_or("").trim().chars().take(80).collect();
            if value.is_empty() { None } else { Some(value) }
        };
        let (paper_id, topic_id, subtopic_id) = if subject_id.is_some() {
            (clean_link(&input.paper_id), clean_link(&input.topic_id), clean_link(&input.subtopic_id))
        } else {
            (None, None, None)
        };
        // Task lists are stored as synced documents; keep only a safe id on the task.
        let list_id: Option<String> = {
            let value: String = input
                .list_id
                .as_deref()
                .unwrap_or("")
                .trim()
                .chars()
                .filter(|c| c.is_ascii_alphanumeric() || *c == '-' || *c == '_')
                .take(60)
                .collect();
            if value.is_empty() { None } else { Some(value) }
        };
        let kind = input.kind.unwrap_or(TaskKind::Task);
        // Week and repeat only belong to homework tasks with a valid week number.
        let week = if kind == TaskKind::Homework {
            input.week.filter(|w| (1..=99).contains(w))
        } else {
            None
        };
        let week_start = if kind == TaskKind::Homework && week.is_some() {
            Self::valid_optional_date(&input.week_start)?
        } else {
            None
        };
        let repeat_weekly = kind == TaskKind::Homework && week.is_some() && input.repeat_weekly.unwrap_or(false);
        let rev = self.tick(now_ms);

        if let Some(id) = input.id.as_deref() {
            let task = self.tasks.iter_mut().find(|t| t.id == id && !t.deleted).ok_or("Task not found.")?;
            task.title = title;
            task.subject_id = subject_id;
            task.due_date = due_date;
            task.priority = priority;
            task.estimate_minutes = estimate;
            task.paper_id = paper_id;
            task.topic_id = topic_id;
            task.subtopic_id = subtopic_id;
            task.list_id = list_id;
            task.kind = kind;
            task.week = week;
            task.week_start = week_start;
            task.repeat_weekly = repeat_weekly;
            task.updated_at = now_ms;
            task.rev = rev;
            return Ok(task.clone());
        }
        let task = Task {
            id: self.next_id("task", now_ms),
            title,
            subject_id,
            due_date,
            priority,
            estimate_minutes: estimate,
            paper_id,
            topic_id,
            subtopic_id,
            list_id,
            kind,
            week,
            week_start,
            repeat_weekly,
            done: false,
            completed_at: None,
            created_at: now_ms,
            updated_at: now_ms,
            rev,
            deleted: false,
        };
        self.tasks.push(task.clone());
        Ok(task)
    }

    pub fn set_task_done(&mut self, task_id: &str, done: bool, now_ms: u64) -> Result<Task, String> {
        let rev = self.tick(now_ms);
        let task = self.tasks.iter_mut().find(|t| t.id == task_id && !t.deleted).ok_or("Task not found.")?;
        task.done = done;
        task.completed_at = if done { Some(now_ms) } else { None };
        task.updated_at = now_ms;
        task.rev = rev;
        Ok(task.clone())
    }

    pub fn delete_task(&mut self, task_id: &str, now_ms: u64) -> Result<(), String> {
        let rev = self.tick(now_ms);
        let task = self.tasks.iter_mut().find(|t| t.id == task_id && !t.deleted).ok_or("Task not found.")?;
        task.deleted = true;
        task.updated_at = now_ms;
        task.rev = rev;
        Ok(())
    }

    // ----------------------------- RAG tracker -----------------------------

    /// Set (or clear) the traffic-light confidence for one curriculum subtopic.
    /// The record id is derived from the subject and subtopic, so two devices
    /// marking the same row update one record instead of creating duplicates.
    pub fn upsert_rag(&mut self, input: &RagInput, now_ms: u64) -> Result<RagMark, String> {
        let clean = |value: &str, what: &str| -> Result<String, String> {
            let trimmed = value.trim();
            if trimmed.is_empty() {
                return Err(format!("Missing {what}."));
            }
            if trimmed.len() > 120 {
                return Err(format!("{what} is too long."));
            }
            if !trimmed.chars().all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_' || c == ':') {
                return Err(format!("{what} has characters that are not allowed."));
            }
            Ok(trimmed.to_string())
        };
        let subject_id = clean(&input.subject_id, "subject id")?;
        let paper_id = clean(&input.paper_id, "paper id")?;
        let topic_id = clean(&input.topic_id, "topic id")?;
        let subtopic_id = clean(&input.subtopic_id, "subtopic id")?;
        let note: String = input.note.as_deref().unwrap_or("").trim().chars().take(500).collect();
        let id = format!("{subject_id}:{subtopic_id}");
        let rev = self.tick(now_ms);
        if let Some(mark) = self.rag_marks.iter_mut().find(|m| m.id == id) {
            mark.subject_id = subject_id;
            mark.paper_id = paper_id;
            mark.topic_id = topic_id;
            mark.subtopic_id = subtopic_id;
            mark.status = input.status;
            mark.note = note;
            mark.deleted = false;
            mark.updated_at = now_ms;
            mark.rev = rev;
            return Ok(mark.clone());
        }
        let mark = RagMark {
            id,
            subject_id,
            paper_id,
            topic_id,
            subtopic_id,
            status: input.status,
            note,
            updated_at: now_ms,
            rev,
            deleted: false,
        };
        self.rag_marks.push(mark.clone());
        Ok(mark)
    }

    // ----------------------------- Synced documents ------------------------------

    fn check_doc_id(id: &str) -> Result<String, String> {
        let trimmed = id.trim();
        if trimmed.is_empty() {
            return Err("Missing document id.".into());
        }
        if trimmed.len() > 160 {
            return Err("That document id is too long.".into());
        }
        if !trimmed.chars().all(|c| c.is_ascii_alphanumeric() || matches!(c, '-' | '_' | ':' | '.' | '%')) {
            return Err("That document id has characters that are not allowed.".into());
        }
        Ok(trimmed.to_string())
    }

    /// Create or replace a synced document. The revision comes from the device clock,
    /// so a newer edit always beats an older copy on another device.
    pub fn set_doc(&mut self, id: &str, kind: &str, data: Value, now_ms: u64) -> Result<Doc, String> {
        let id = Self::check_doc_id(id)?;
        let kind: String = kind.trim().chars().take(40).collect();
        if kind.is_empty() {
            return Err("Missing document kind.".into());
        }
        let rev = self.tick(now_ms);
        if let Some(doc) = self.docs.iter_mut().find(|d| d.id == id) {
            doc.kind = kind;
            doc.data = data;
            doc.updated_at = now_ms;
            doc.deleted = false;
            doc.rev = rev;
            return Ok(doc.clone());
        }
        let doc = Doc { id, kind, data, updated_at: now_ms, rev, deleted: false };
        self.docs.push(doc.clone());
        Ok(doc)
    }

    /// Delete a synced document with a tombstone so older copies cannot bring it back.
    pub fn delete_doc(&mut self, id: &str, now_ms: u64) -> Result<(), String> {
        let id = Self::check_doc_id(id)?;
        let rev = self.tick(now_ms);
        if let Some(doc) = self.docs.iter_mut().find(|d| d.id == id) {
            doc.deleted = true;
            doc.data = Value::Null;
            doc.updated_at = now_ms;
            doc.rev = rev;
            return Ok(());
        }
        self.docs.push(Doc {
            id,
            kind: "tombstone".into(),
            data: Value::Null,
            updated_at: now_ms,
            rev,
            deleted: true,
        });
        Ok(())
    }

    /// One active (not deleted) document.
    pub fn doc(&self, id: &str) -> Option<&Doc> {
        self.docs.iter().find(|d| d.id == id && !d.deleted)
    }

    // ----------------------------- Analytics ------------------------------

    pub fn analytics(&self, now_ms: u64, tz_offset_minutes: i32) -> Analytics {
        // One pass over the cards instead of a temporary Vec and six more scans.
        let mut total_cards = 0u32;
        let mut due_now = 0u32;
        let mut new_cards = 0u32;
        let mut learning_cards = 0u32;
        let mut review_cards = 0u32;
        let mut mastered_cards = 0u32;
        let mut suspended_cards = 0u32;
        for card in &self.cards {
            if card.deleted {
                continue;
            }
            total_cards += 1;
            if !card.suspended && card.due_at <= now_ms {
                due_now += 1;
            }
            match card.state {
                CardState::New => new_cards += 1,
                CardState::Learning | CardState::Relearning => learning_cards += 1,
                CardState::Review => {
                    review_cards += 1;
                    if card.stability >= 21.0 {
                        mastered_cards += 1;
                    }
                }
            }
            if card.suspended {
                suspended_cards += 1;
            }
        }

        // One pass over the logs: today's count, the day map and the 30-day retention.
        let today = local_date_key(now_ms, tz_offset_minutes);
        let cutoff = now_ms.saturating_sub(30 * DAY_MS);
        let mut reviewed_today = 0u32;
        let mut recent_total = 0u32;
        let mut recent_correct = 0u32;
        let mut day_map: BTreeMap<String, (u32, u32)> = BTreeMap::new();
        for log in &self.review_logs {
            if log.deleted || log.reviewed_at > now_ms {
                continue;
            }
            let key = local_date_key(log.reviewed_at, tz_offset_minutes);
            if key == today {
                reviewed_today += 1;
            }
            let entry = day_map.entry(key).or_insert((0, 0));
            entry.0 += 1;
            if log.rating >= 3 {
                entry.1 += 1;
            }
            if log.reviewed_at >= cutoff {
                recent_total += 1;
                if log.rating >= 3 {
                    recent_correct += 1;
                }
            }
        }

        // Streak: consecutive days ending today, or yesterday if today is not started yet.
        let mut streak = 0u32;
        let start_offset = if day_map.contains_key(&today) { 0u64 } else { 1u64 };
        let mut day = start_offset;
        loop {
            let key = local_date_key(now_ms.saturating_sub(day * DAY_MS), tz_offset_minutes);
            if day_map.contains_key(&key) {
                streak += 1;
                day += 1;
                if day > 3650 {
                    break;
                }
            } else {
                break;
            }
        }

        let mk_stat = |i: u64| -> DayStat {
            let key = local_date_key(now_ms.saturating_sub(i * DAY_MS), tz_offset_minutes);
            let (reviews, correct) = day_map.get(&key).copied().unwrap_or((0, 0));
            DayStat { date: key, reviews, correct }
        };
        let reviews_last_7_days: Vec<DayStat> = (0..7).rev().map(mk_stat).collect();
        let activity_28: Vec<DayStat> = (0..28).rev().map(mk_stat).collect();

        let retention_30d = if recent_total == 0 {
            0.0
        } else {
            (recent_correct as f64 / recent_total as f64 * 1000.0).round() / 10.0
        };

        let tasks_due_today = self
            .tasks
            .iter()
            .filter(|t| !t.deleted && !t.done && t.due_date.as_deref() == Some(today.as_str()))
            .count() as u32;
        let tasks_done_today = self
            .tasks
            .iter()
            .filter(|t| !t.deleted && t.done && t.completed_at.map(|c| local_date_key(c, tz_offset_minutes) == today).unwrap_or(false))
            .count() as u32;
        let active_notes = self.notes.iter().filter(|n| !n.deleted).count() as u32;

        Analytics {
            streak,
            reviewed_today,
            due_now,
            total_cards,
            new_cards,
            learning_cards,
            review_cards,
            mastered_cards,
            suspended_cards,
            retention_30d,
            reviews_last_7_days,
            activity_28,
            tasks_due_today,
            tasks_done_today,
            active_notes,
        }
    }
}

fn study_priority(card: &Card) -> u8 {
    match card.state {
        CardState::Learning | CardState::Relearning => 0,
        CardState::Review => 1,
        CardState::New => 2,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    pub fn demo_input() -> OnboardingInput {
        OnboardingInput {
            name: "Alex".into(),
            year_group: "Year 11".into(),
            exam_date: "2027-05-17".into(),
            maths_tier: Tier::Higher,
            science_route: ScienceRoute::Combined,
            science_tier: Tier::Foundation,
            english_lit: true,
            options: vec!["history".into(), "cambridge-national-it".into(), "geography".into()],
            daily_goal: Some(20),
            exam_boards: BTreeMap::new(),
            set_texts: Vec::new(),
            blank: false,
        }
    }

    #[test]
    fn onboarding_creates_subjects_and_material() {
        let mut ws = Workspace::new("test-device", 1_000_000);
        let profile = ws.complete_onboarding(&demo_input(), 1_000_000).unwrap();
        assert_eq!(profile.subject_ids(), vec![
            "english-language", "english-literature", "mathematics", "combined-science",
            "history", "cambridge-national-it", "geography"
        ]);
        assert_eq!(ws.decks.len(), 7);
        assert!(ws.cards.len() >= 30);
        assert!(ws.notes.len() >= 8);
        assert_eq!(ws.tasks.len(), 3);
        // Cambridge National IT starter cards seeded.
        assert!(ws.cards.iter().any(|c| c.subject_id.as_deref() == Some("cambridge-national-it") && c.front.contains("phishing")));
        // Running onboarding again does not duplicate material.
        let cards_before = ws.cards.len();
        ws.complete_onboarding(&demo_input(), 2_000_000).unwrap();
        assert_eq!(ws.cards.len(), cards_before);
        assert_eq!(ws.decks.len(), 7);
    }

    #[test]
    fn blank_onboarding_leaves_an_empty_desk() {
        let mut ws = Workspace::new("test-device", 1_000_000);
        let input = OnboardingInput { blank: true, ..demo_input() };
        let profile = ws.complete_onboarding(&input, 1_000_000).unwrap();
        assert!(profile.blank);
        assert!(!profile.subject_ids().is_empty());
        assert!(ws.tasks.is_empty() && ws.notes.is_empty() && ws.decks.is_empty() && ws.cards.is_empty());
        // Later starter top-ups keep a blank desk empty until the student adds work.
        ws.refresh_study_material(2_000_000);
        assert!(ws.tasks.is_empty() && ws.notes.is_empty() && ws.decks.is_empty() && ws.cards.is_empty());
        // Normal onboarding on the same desk seeds starter material as usual.
        ws.complete_onboarding(&demo_input(), 3_000_000).unwrap();
        assert!(!ws.tasks.is_empty());
    }

    #[test]
    fn existing_starter_deck_gets_new_built_in_cards() {
        let mut ws = Workspace::new("test-device", 1_000_000);
        ws.complete_onboarding(&demo_input(), 1_000_000).unwrap();
        let deck = ws.decks.iter().find(|d| d.subject_id.as_deref() == Some("combined-science")).unwrap().clone();
        let combined = |ws: &Workspace| ws.cards.iter().filter(|c| c.deck_id == deck.id && !c.deleted).count();
        let total = starter::starter_cards("combined-science").len();
        assert!(total >= 24, "combined science starter deck should be broad, got {total}");
        assert_eq!(combined(&ws), total);
        // Simulate an older account: keep the starter deck but remove the newer cards, then save the profile again.
        let newer: Vec<String> = starter::starter_cards("combined-science").iter().skip(12).map(|s| s.front.clone()).collect();
        ws.cards.retain(|c| !(c.deck_id == deck.id && newer.contains(&c.front)));
        assert!(combined(&ws) < total);
        ws.complete_onboarding(&demo_input(), 2_000_000).unwrap();
        assert_eq!(combined(&ws), total, "missing built-in cards are added to an existing starter deck");
        // A card the student deleted stays deleted: its front is known, so it is not added again.
        let gone = ws.cards.iter_mut().find(|c| c.deck_id == deck.id && !c.deleted).unwrap();
        let front = gone.front.clone();
        gone.deleted = true;
        ws.complete_onboarding(&demo_input(), 3_000_000).unwrap();
        assert!(!ws.cards.iter().any(|c| c.deck_id == deck.id && !c.deleted && c.front == front));
        // Saving again does not duplicate cards.
        let before = ws.cards.len();
        ws.complete_onboarding(&demo_input(), 4_000_000).unwrap();
        assert_eq!(ws.cards.len(), before);
    }

    #[test]
    fn triple_science_and_invalid_options() {
        let mut ws = Workspace::new("dev", 100);
        let mut input = demo_input();
        input.science_route = ScienceRoute::Triple;
        input.options = vec!["biology".into()];
        assert!(ws.complete_onboarding(&input, 100).is_err(), "core subjects are not options");
        input.options = vec!["astronomy".into()];
        let profile = ws.complete_onboarding(&input, 200).unwrap();
        assert!(profile.subject_ids().contains(&"biology".to_string()));
        assert!(!profile.subject_ids().contains(&"combined-science".to_string()));
        assert!(ws.decks.iter().any(|d| d.title.starts_with("Astronomy")));
    }

    #[test]
    fn card_crud_and_review_undo() {
        let mut ws = Workspace::new("dev", 1000);
        ws.complete_onboarding(&demo_input(), 1000).unwrap();
        let deck = ws.decks.iter().find(|d| d.subject_id.as_deref() == Some("mathematics")).unwrap().clone();
        let card = ws
            .upsert_card(
                &CardInput {
                    deck_id: deck.id.clone(),
                    card_type: CardType::Basic,
                    front: "What is 2 + 2?".into(),
                    back: "4".into(),
                    ..Default::default()
                },
                2000,
            )
            .unwrap();
        assert_eq!(card.state, CardState::New);
        assert!(ws.upsert_card(&CardInput { deck_id: deck.id.clone(), card_type: CardType::Basic, front: "Q".into(), back: "".into(), ..Default::default() }, 2100).is_err());
        assert!(ws.upsert_card(&CardInput { deck_id: deck.id.clone(), card_type: CardType::Cloze, front: "No cloze here".into(), back: "x".into(), ..Default::default() }, 2200).is_err());

        let log = ws.review_card(&card.id, 4, 3000).unwrap();
        assert_eq!(ws.cards.iter().find(|c| c.id == card.id).unwrap().state, CardState::Review);
        assert_eq!(ws.review_logs.len(), 1);
        ws.undo_last_review(&card.id, 4000).unwrap();
        let restored = ws.cards.iter().find(|c| c.id == card.id).unwrap();
        assert_eq!(restored.state, CardState::New);
        assert_eq!(restored.reps, 0);
        assert_eq!(restored.due_at, 2000);
        assert!(ws.review_logs[0].deleted);
        assert!(log.reviewed_at == 3000);
        assert_eq!(ws.analytics(5000, 0).reviewed_today, 0);
    }

    #[test]
    fn rag_marks_upsert_and_clear() {
        let mut ws = Workspace::new("dev", 1000);
        let input = RagInput {
            subject_id: "chemistry".into(),
            paper_id: "chemistry-p1".into(),
            topic_id: "chem-4-1".into(),
            subtopic_id: "chem-4-1-05".into(),
            status: RagStatus::Red,
            note: Some("Missed this in the mock".into()),
        };
        let mark = ws.upsert_rag(&input, 2000).unwrap();
        assert_eq!(mark.id, "chemistry:chem-4-1-05");
        assert_eq!(mark.status, RagStatus::Red);
        assert_eq!(ws.rag_marks.len(), 1);
        // Marking the same row again updates it in place.
        let second = ws.upsert_rag(&RagInput { status: RagStatus::Green, ..input.clone() }, 3000).unwrap();
        assert_eq!(ws.rag_marks.len(), 1);
        assert_eq!(second.status, RagStatus::Green);
        assert!(second.rev > mark.rev);
        // Clearing sets it back to untested and keeps the record so other devices see the change.
        let cleared = ws.upsert_rag(&RagInput { status: RagStatus::Untested, note: None, ..input.clone() }, 4000).unwrap();
        assert_eq!(cleared.status, RagStatus::Untested);
        assert_eq!(cleared.note, "");
        // Invalid ids are rejected.
        assert!(ws.upsert_rag(&RagInput { subject_id: "".into(), ..input.clone() }, 5000).is_err());
        assert!(ws.upsert_rag(&RagInput { subtopic_id: "bad id!".into(), ..input.clone() }, 5000).is_err());
        // Old saved workspaces without RAG marks still load.
        let mut old = serde_json::to_value(Workspace::new("dev", 1000)).unwrap();
        old.as_object_mut().unwrap().remove("rag_marks");
        let loaded = Workspace::load_state(&old.to_string(), "dev", 1000).unwrap();
        assert!(loaded.rag_marks.is_empty());
    }

    #[test]
    fn study_queue_interleaves_and_skips_future_cards() {
        let mut ws = Workspace::new("dev", 1000);
        ws.complete_onboarding(&demo_input(), 1000).unwrap();
        let queue = ws.study_queue(None, None, 12, 1000);
        assert_eq!(queue.len(), 12);
        // Round-robin across subjects: no subject appears twice in the first five slots.
        let first_subjects: Vec<&str> = queue.iter().take(5).map(|c| c.subject_id.as_deref().unwrap_or("")).collect();
        let mut unique = first_subjects.clone();
        unique.sort();
        unique.dedup();
        assert_eq!(unique.len(), 5, "smart mix should interleave subjects: {first_subjects:?}");
        // Future cards are excluded.
        let math = queue.iter().find(|c| c.subject_id.as_deref() == Some("mathematics")).unwrap().clone();
        ws.review_card(&math.id, 4, 1000).unwrap();
        let queue_later = ws.study_queue(Some(&math.deck_id), None, 50, 1000);
        assert!(!queue_later.iter().any(|c| c.id == math.id));
        assert_eq!(ws.study_queue(Some(&math.deck_id), None, 50, 1000 + 5 * DAY_MS).iter().filter(|c| c.id == math.id).count(), 1);
    }

    #[test]
    fn tsv_import_export_roundtrip() {
        let mut ws = Workspace::new("dev", 1000);
        ws.complete_onboarding(&demo_input(), 1000).unwrap();
        let deck = ws.decks.iter().find(|d| d.subject_id.as_deref() == Some("history")).unwrap().clone();
        let tsv = "#separator:tab\nWhat is a primary source?\tA source from the time.<br>Directly involved.\thistory source\nCloze: The capital of France is {{c1::Paris}}.\t\tgeography\nbroken row without tab\n";
        let n = ws.import_anki_tsv(&deck.id, tsv, 5000).unwrap();
        assert_eq!(n, 2);
        let imported: Vec<_> = ws.cards.iter().filter(|c| c.deck_id == deck.id && c.tags.contains(&"imported".to_string())).collect();
        assert_eq!(imported.len(), 2);
        assert_eq!(imported[0].card_type, CardType::Basic);
        assert_eq!(imported[0].back, "A source from the time.\nDirectly involved.");
        assert_eq!(imported[1].card_type, CardType::Cloze);
        let exported = ws.export_anki_tsv(Some(&deck.id), None);
        assert!(exported.contains("What is a primary source?\tA source from the time.<br>Directly involved.\thistory source imported"));
        assert!(exported.contains("{{c1::Paris}}"));
        assert!(ws.import_anki_tsv(&deck.id, "no tabs at all\n", 6000).is_err());
    }

    #[test]
    fn notes_tasks_and_links() {
        let mut ws = Workspace::new("dev", 1000);
        ws.complete_onboarding(&demo_input(), 1000).unwrap();
        let a = ws.upsert_note(&NoteInput { title: "Photosynthesis".into(), body: "See [[Cell biology]] for chloroplasts. #biology".into(), folder: Some("../Biology/Paper 1".into()), tags: Some(vec!["#Revision".into(), "revision".into()]), ..Default::default() }, 2000).unwrap();
        assert_eq!(a.folder, "biology/paper-1");
        assert_eq!(a.tags, vec!["revision".to_string()]);
        let b = ws.upsert_note(&NoteInput { title: "Cell biology".into(), body: "Links to [[Photosynthesis]] and [[Missing note]].".into(), folder: None, tags: None, ..Default::default() }, 3000).unwrap();
        let links = ws.links_for(&a.id).unwrap();
        assert_eq!(links.backlinks.len(), 1);
        assert_eq!(links.backlinks[0].id.as_deref(), Some(b.id.as_str()));
        let links_b = ws.links_for(&b.id).unwrap();
        assert_eq!(links_b.outgoing.len(), 2);
        assert!(links_b.outgoing[0].exists);
        assert!(!links_b.outgoing[1].exists);

        let task = ws.upsert_task(&TaskInput { title: "Past paper".into(), subject_id: Some("mathematics".into()), due_date: Some("2026-12-21".into()), priority: Some(Priority::High), estimate_minutes: Some(45), ..Default::default() }, 4000).unwrap();
        ws.set_task_done(&task.id, true, 5000).unwrap();
        assert!(ws.tasks.iter().find(|t| t.id == task.id).unwrap().done);
        ws.set_task_done(&task.id, false, 6000).unwrap();
        assert!(ws.tasks.iter().find(|t| t.id == task.id).unwrap().completed_at.is_none());
        ws.delete_task(&task.id, 7000).unwrap();
        assert!(ws.tasks.iter().find(|t| t.id == task.id).unwrap().deleted);
        assert!(ws.upsert_task(&TaskInput { title: "  ".into(), ..Default::default() }, 8000).is_err());

        // A revision task can point at one RAG subtopic; the link is trimmed and needs a subject.
        let linked = ws.upsert_task(&TaskInput {
            title: "Revise organic chemistry".into(),
            subject_id: Some("chemistry".into()),
            paper_id: Some("  chemistry-p2 ".into()),
            topic_id: Some("chem-6-7".into()),
            subtopic_id: Some("chem-6-7-04".into()),
            ..Default::default()
        }, 9000).unwrap();
        assert_eq!(linked.paper_id.as_deref(), Some("chemistry-p2"));
        assert_eq!(linked.topic_id.as_deref(), Some("chem-6-7"));
        assert_eq!(linked.subtopic_id.as_deref(), Some("chem-6-7-04"));
        let unlinked = ws.upsert_task(&TaskInput {
            title: "General task".into(),
            paper_id: Some("chemistry-p2".into()),
            topic_id: Some("chem-6-7".into()),
            subtopic_id: Some("chem-6-7-04".into()),
            ..Default::default()
        }, 10000).unwrap();
        assert!(unlinked.paper_id.is_none() && unlinked.topic_id.is_none() && unlinked.subtopic_id.is_none());
        let cleared = ws.upsert_task(&TaskInput {
            id: Some(linked.id.clone()),
            title: "Revise organic chemistry".into(),
            subject_id: Some("chemistry".into()),
            ..Default::default()
        }, 11000).unwrap();
        assert!(cleared.subtopic_id.is_none());

        // Homework tasks keep a booklet week and can repeat weekly; plain tasks drop week fields.
        let homework = ws.upsert_task(&TaskInput {
            title: "Maths booklet".into(),
            list_id: Some("homework".into()),
            kind: Some(TaskKind::Homework),
            week: Some(1),
            week_start: Some("2026-12-21".into()),
            repeat_weekly: Some(true),
            ..Default::default()
        }, 12000).unwrap();
        assert_eq!(homework.list_id.as_deref(), Some("homework"));
        assert_eq!(homework.kind, TaskKind::Homework);
        assert_eq!(homework.week, Some(1));
        assert!(homework.repeat_weekly);
        let plain = ws.upsert_task(&TaskInput {
            title: "Plain task".into(),
            kind: Some(TaskKind::Task),
            week: Some(4),
            repeat_weekly: Some(true),
            ..Default::default()
        }, 13000).unwrap();
        assert!(plain.week.is_none() && !plain.repeat_weekly);
    }

    #[test]
    fn delete_deck_tombstones_cards() {
        let mut ws = Workspace::new("dev", 1000);
        ws.complete_onboarding(&demo_input(), 1000).unwrap();
        let deck = ws.decks.iter().find(|d| d.subject_id.as_deref() == Some("history")).unwrap().clone();
        ws.delete_deck(&deck.id, 2000).unwrap();
        assert!(ws.decks.iter().find(|d| d.id == deck.id).unwrap().deleted);
        assert!(ws.cards.iter().filter(|c| c.deck_id == deck.id).all(|c| c.deleted));
        assert!(ws.study_queue(None, None, 500, 3000).iter().all(|c| c.deck_id != deck.id));
    }

    #[test]
    fn analytics_counts_streak_and_retention() {
        let day = 86_400_000u64;
        let base = 1_797_868_800_000u64; // 2026-12-21T16:00:00Z
        let mut ws = Workspace::new("dev", base - 2 * day);
        ws.complete_onboarding(&demo_input(), base - 2 * day).unwrap();
        let card = ws.cards.iter().find(|c| c.subject_id.as_deref() == Some("mathematics")).unwrap().clone();
        ws.review_card(&card.id, 3, base - 2 * day).unwrap();
        ws.review_card(&card.id, 4, base - day).unwrap();
        ws.review_card(&card.id, 3, base).unwrap();
        let a = ws.analytics(base, 0);
        assert_eq!(a.streak, 3);
        assert_eq!(a.reviewed_today, 1);
        assert_eq!(a.retention_30d, 100.0);
        assert_eq!(a.reviews_last_7_days.len(), 7);
        assert_eq!(a.reviews_last_7_days.last().unwrap().reviews, 1);
        assert_eq!(a.reviews_last_7_days[4].reviews, 1);
    }
}
