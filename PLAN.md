# Keystone — build plan

Keystone is an offline-first GCSE study workspace. It combines a subject-aware
revision planner, an FSRS-style spaced-repetition system, Markdown notes with
Obsidian vault sync, tasks, an Omniroute AI tutor, and multi-device sync.

## 1. Product requirements → implementation

| Requirement | How Keystone delivers it |
| --- | --- |
| Rust app for Windows, Android and web | One Rust workspace. `keystone-core` holds all domain logic and compiles to native + `wasm32`. `keystone-server` is an Axum sync/AI server. The web client runs the real Rust core in WebAssembly. `apps/keystone-app` is a Tauri 2 Rust host for Windows and Android: native Rust commands keep an atomic workspace autosave file, sync Obsidian folders and apply Android safe areas, while every page and study file is bundled inside the app; the UI layer is the shared Keystone web client inside that host, not a separate native widget toolkit. |
| Optimised | Release builds use LTO, size optimisation and a single codegen unit. The core is dependency-light, deterministic and clock-injected for tests. The UI lazy-renders only the active view and syncs deltas, not polls. |
| GCSE subjects, core + options + tiers | A versioned curriculum in Rust covers core subjects and ~40 option subjects across humanities, languages, computing/business, arts, design/technology, PE and Cambridge Nationals (IT, Creative iMedia, Enterprise & Marketing, Health & Social Care, Sport Science, Engineering). Students choose Maths tier, science route (Combined or Triple) and tier, and any option subjects with search and category filters. |
| Useful study features + organisation | Dashboard with exam countdown, daily goal, streak, due counts and today's plan; subject mastery; interleaved "Smart mix"; focus timer; weekly activity; command palette (`Ctrl/⌘ K`); per-subject decks and task links. |
| Anki-style flashcards, but better | Decks, basic + cloze cards, tags, search, card browser, edit/delete, keyboard-first review (Space, 1–4), undo, interval previews, FSRS-inspired memory model (stability, difficulty, retrievability), smart interleaving, Anki-compatible TSV import and CSV/TSV export, AI card generation and AI explanations. |
| AI with Omniroute API | Server-side proxy to an OpenAI-compatible `/chat/completions` endpoint. Defaults to Omniroute local (`http://localhost:20128/v1`, model `auto`). API key is configurable through environment variables or the app; it is never synced. Works for tutor chat, quiz/exam-style answers, flashcard generation and card explanations. |
| Obsidian notes sync, simple | Markdown notes with `[[wikilinks]]`, backlinks, tags, folders, search and split preview. Notes serialise to Obsidian-compatible `.md` with YAML frontmatter and stable `keystone_id`. Web supports folder connect (File System Access API), `.md` import and `.zip` export. Native (Tauri) and core support two-way vault folder sync. Notes themselves sync between devices through Keystone sync. |
| Tasks | Full task manager: titles, subject link, due date, priority, estimate, completion, Today/Upcoming/Completed filters, inline add, edit and delete. |
| Sync online — server | Offline-first state-based sync. Every entity carries a hybrid logical clock revision. Server merges records last-writer-wins per entity (tombstones included), persists atomically, and returns only records newer than a cursor. |
| Sync online — P2P | End-to-end encrypted peer relay. Devices in the same workspace room exchange sealed record batches over WebSocket; the server relays ciphertext and stores nothing. Sealing uses ChaCha20-Poly1305 with a key derived from the sync code. |
| Sync offline — nearby/wire | Portable `.keystone` handoff bundles exported/imported through the browser; transfer by Bluetooth, USB cable, AirDrop or any file channel. Native adds direct LAN sync in the CLI/core later if time allows. Bundles merge with the same CRDT rules, so no data is lost. |
| Easy setup and updating | One documented bootstrap (`npm run setup`), one dev command (`npm run dev`), production build (`npm run build`), Docker file for the server, Tauri build scripts for Windows and Android, `/api/health` version endpoint, in-app update check and `scripts/update` helpers. `.env.example` lists every setting. |
| Testing | Rust unit/integration tests for curriculum, onboarding validation, scheduler, sync merge + tombstones + convergence, vault round-trip/conflict sync, bundle import/export, AI proxy (against a mock Omniroute), server API, and WASM build. Browser checks for the main flows with Playwright. |

## 2. Architecture

```
crates/
  keystone-core/      pure Rust domain: curriculum, workspace, FSRS scheduler,
                      notes/markdown/wikilinks, vault sync planning, sync CRDT,
                      HLC, bundles, P2P sealing, Omniroute client, starter data
  keystone-wasm/      wasm-bindgen Engine wrapper (one JSON command boundary)
  keystone-server/    Axum: static web app, accounts (cookie on the web, bearer token
                      for app shells), /api/sync, /api/ws (relay), /api/ai, /api/health,
                      atomic JSON workspace store
  keystone-cli/       native command line: serve, pull/push sync bundles,
                      vault sync, LAN direct sync
web/                  Vite + TypeScript UI, local fonts, WASM from keystone-wasm
apps/keystone-app/    Tauri 2 Rust host for Windows + Android (atomic native workspace
                      autosave, vault folder commands, Android safe areas, bundled UI)
scripts/              setup, build, update, Android/Windows helpers
```

### Data model (all records syncable, all have `id`, `rev`, `deleted`)

- `Profile`: name, year group, exam date, maths tier, science route + tier, English Lit flag, option subject IDs.
- `Deck`: title, subject ID, description, colour, created/updated.
- `Card`: deck, subject, type (`basic`/`cloze`), front, back, extra explanation, tags, FSRS memory state (`stability`, `difficulty`, `due_at`, `last_review_at`, `reps`, `lapses`, `state`).
- `Note`: title, body Markdown, folder, tags, frontmatter extras, created/updated.
- `Task`: title, subject, due date, priority, estimate minutes, done, completed_at.
- `ReviewLog`: append-only review events for streaks, retention and weekly charts.
- `Doc`: generic synced document (`calendar`, `revision-config`, `revision-override:<blockId>`, `pomodoro-config`, `pomodoro-log:<at>-<mode>-<subject>`, and `store.<name>` values or per-item list entries for exam practice, preferences and notices). Uses the same `Rev`, merge rule and tombstones as the entities above, so server sync, P2P and handoff bundles carry timetables, revision plans, Pomodoro logs and practice data with full offline merge.
- Revisions use `Rev { wall_ms, counter, device_id }` ordered lexicographically, forming a hybrid logical clock that tolerates clock skew and ties.

### Spaced repetition

`keystone-core::srs` implements an FSRS-inspired model:
- New cards start with difficulty ~5 and stability 0; learning steps again → 1 min, hard → 6 min, good → 10 min, easy → 4 days.
- Reviews compute retrievability `R = (1 + F·t/S)^(-decay)`, update difficulty by rating with mean reversion, and update stability on success (desired-retention calibrated) or forget (stability drops, card enters relearning).
- The next interval targets 90% retention, with fuzz disabled for deterministic tests.
- The UI shows exact future intervals on the four rating buttons.

### Sync algorithm

- Record key: `<kind>/<id>`. State maps to records; tombstones are kept.
- `merge(a, b)` picks the higher `Rev` (wall, counter, device id). The merge is commutative, associative and idempotent, so every transport converges.
- Server stores `{records, seq, cursor}` per workspace in `KEYSTONE_DATA_DIR`. A push assigns new sequence numbers to changed records and returns records with `seq > since`. Workspace id = SHA-256 of a namespace + sync code, so the code itself is never stored.
- Client auto-syncs after local edits (debounced) and on reconnect, and exposes manual sync.
- P2P: room join on `/api/ws?workspace=…`; offers/answers carry base64(nonce ‖ ciphertext). Key = SHA-256(`keystone-p2p-v1:` + code). Relay never persists payloads.
- Handoff bundle: JSON `{format, version, workspace, exported_at, records}`; import merges records.

### Obsidian vault sync

- Export file path: `<folder>/<slug(title)>.md` with frontmatter: `title`, `tags`, `updated`, `keystone_id`, plus preserved extra keys. Body is untouched Markdown.
- Parser accepts frontmatter or plain Markdown (title = frontmatter title, first H1, or filename); strips frontmatter and leading H1; extracts `[[wikilinks]]` and `#tags`.
- `plan_vault_sync(files, notes, now, device)` compares hashes/mtimes: unmodified files are no-ops; newer files import as upserts; newer app notes export; deletions propagate through note `folder` state only when both sides agree; conflicts resolve newest-first with deterministic tie-breaks.
- Web: connect a folder via File System Access API when available; otherwise import files and export a zip. Native Tauri command reads/writes a chosen folder through core.

### AI integration

- `keystone-server` exposes `POST /api/ai/chat` with `{messages, temperature?, max_tokens?}`. Upstream URL = `<base>/chat/completions`, body `{model, messages, temperature, stream: false}`.
- Provider settings: env `OMNIROUTE_BASE_URL` (default `http://localhost:20128/v1`), `OMNIROUTE_API_KEY`, `OMNIROUTE_MODEL` (default `auto`), or per-request headers `x-omniroute-base-url`, `x-omniroute-key`, `x-omniroute-model`.
- Prompt templates in Rust: GCSE tutor system prompt (age-appropriate, exam-board aware, concise, Socratic hints), flashcard generator returning strict JSON, and card explainer. The generator parses/validates JSON and tolerates code fences.
- UI keeps AI settings in browser local storage only; keys never enter the synced workspace.

## 3. Curriculum

Core (always): English Language, English Literature (toggle), Mathematics (F/H), Combined Science (F/H) or Triple Science (Biology, Chemistry, Physics, F/H).

Options: History, Geography, Religious Studies, Citizenship Studies, Ancient History, Classical Civilisation, Sociology, Psychology, French, Spanish, German, Latin, Mandarin Chinese, Italian, Polish, Urdu, Arabic, Computer Science, Business, Economics, Statistics, Astronomy, Art & Design (Fine Art), Art & Design (Photography), Art & Design (Textiles), Design & Technology, Food Preparation & Nutrition, Engineering, Media Studies, Film Studies, Music, Drama, Dance, Physical Education, Cambridge National in IT, Cambridge National in Creative iMedia, Cambridge National in Enterprise & Marketing, Cambridge National in Health & Social Care, Cambridge National in Sport Science, Cambridge National in Engineering.

Each subject has: id, name, short name, category, icon key, colour, specification hint, topic list, and starter-card coverage where authored. Starter decks and curated cards are seeded for selected subjects on onboarding. Additional topics can be added by the student or generated with AI.

## 4. UI design

"Warm editorial study desk": cream paper background, deep forest ink, lime highlighter accent, coral/amber secondary accents, serif display headings (Fraunces) with clean sans UI (Manrope). Rounded 20–24 px cards, thin warm borders, generous spacing, subtle paper grain/dot accents. Subject colour chips and icon tiles.

Navigation: desktop sidebar with Sync pill and profile; mobile top bar + bottom tab bar. Views: Home, Subjects, Recall (flashcards), AI Tutor, Notes, Tasks. Settings and Sync open as spacious panels/modals. Command palette (`Ctrl/⌘ K`) jumps anywhere and runs quick actions.

Onboarding wizard (3 steps): identity/exam date → core tiers/science route → option picker with categories, search, selected tray and count. Result seeds cards, notes and tasks relevant to choices.

## 5. Build order

1. Scaffold workspace, docs, plan, env files.
2. `keystone-core`: curriculum, model, HLC, SRS, markdown/notes/vault, sync merge/bundles/P2P crypto, AI client, starter data. Unit tests.
3. `keystone-wasm` wrapper and wasm-bindgen build.
4. `keystone-server`: storage, sync API, WS relay, AI proxy, static serving, health; tests with mock upstream.
5. Web UI: design system + onboarding + all views + sync + vault + settings; Playwright smoke checks.
6. Native host + CLI, build scripts, Android/Windows config, Docker, README.
7. Full checks: cargo tests, wasm + web build, server integration, browser test, audit fixes.

## 6. Honest limits / notes

- Android and Windows packaging need the platform toolchains (Android SDK/NDK, Windows WebView2/build tools); this Linux workspace compiles and tests the core, server, WASM and web app, and compile-checks what it can for those targets. The Windows and Android apps are Tauri 2 Rust hosts that bundle the shared Keystone web UI; they are not native widget-toolkit rewrites, and app startup time (the <1 ms target) has not been benchmarked on a physical device, so it is not claimed.
- The timetable export writes a Google Calendar-ready `.ics` file. Google has no public endpoint that silently adds a file to a personal calendar without OAuth, so the user imports the downloaded file in Google Calendar (the app opens Settings → Import & export and shows the two steps); nothing is uploaded automatically.
- Bluetooth transport is provided through offline handoff bundle files (share via the OS Bluetooth/file sharing), not a custom BLE radio stack. Online P2P uses an E2E-encrypted relay rather than direct WebRTC/TCP NAT traversal.
- Anki package (`.apkg`) binary import is not implemented; TSV import and TSV/CSV export are.
- AI features need a reachable Omniroute instance or cloud endpoint and a valid key. Without it, all offline study features still work and AI controls explain how to connect.
