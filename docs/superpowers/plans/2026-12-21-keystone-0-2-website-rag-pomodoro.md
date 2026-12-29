# Keystone 0.2 — Website, accounts, RAG tracker, organisers, past papers, Pomodoro, timetable

**Goal:** turn Keystone into a complete GCSE study app with a public website, logins, online sync and download cards, a RAG subtopic tracker, searchable knowledge organisers that ground the AI tutor, past-paper practice, a configurable Pomodoro timer, a timetable view and a safe area fix for Android.

**Architecture:** the Rust core gains synced RAG marks and knowledge context for the tutor. The Rust server serves the welcome page at `/`, the app at `/app/`, downloads from `downloads/`, and an SQLite database for accounts, sessions and workspaces. The web client adds new views through a separate `actions-study.ts` pre-handler so the original action switch stays intact.

**Spec source:** the user brief plus `docs/research/gcse-content-specs.md`, `RAG All Subjects.xlsx` and the timetable.

## Global constraints

- Existing offline, PWA, sync, P2P and AI behaviour must keep working.
- Android app must never draw UI behind the camera, status bar or action bar.
- One command (`npm start`) boots website + web server + database.
- Updates come from `npm run update` and a GitHub release workflow.
- All new content must be accurate for AQA 8462/8461/8463, Edexcel 1HI0 and the other listed specifications as checked on 21 December 2026.

## Tasks

- [x] **1. RAG marks in the core** — `RagMark`, `RagInput`, `Workspace::upsert_rag`, sync record kind `rag`, WASM command `upsert_rag`; tests in `keystone-core`.
- [x] **2. AI knowledge context** — `ai.rs` reads `context` for tutor/explain prompts and instructs citations; test `tutor_prompt_includes_knowledge_context`.
- [x] **3. Server: SQLite, accounts, routes** — `db.rs` with PBKDF2 accounts and sessions; `/api/auth/*`; `/`, `/app/*`, `/downloads/*`, `/api/downloads`; `tests/website.rs`.
- [x] **4. Content data** — `web/src/data/{schema,rag,ko,papers,school,timetable}.ts`; `ragSheets.ts` adds starter RAG sheets for the other timetable subjects.
- [x] **5. Retrieval** — `web/src/retrieval.ts` ranks organisers, notes and weak RAG areas; `app.ts` passes context to the tutor and stores `sources` on the reply.
- [x] **6. New views** — `views/rag.ts`, `knowledge.ts`, `papers.ts`, `pomodoro.ts`, `timetable.ts`, `more.ts`; handlers in `actions-study.ts`; routes, grouped sidebar, mobile More menu in `app.ts`; Pomodoro state in `pomodoro.ts`.
- [x] **7. Theme** — `styles/premium.css`: Study Almanac palette, grouped navigation, all new components, safe-area padding for shell, sheets, overlays and toasts.
- [x] **8. Website** — `landing.html`, `landing.ts`, `landing.css`; Vite multi-page build; `/api/downloads` cards; `/api/auth/*` sign-in and register.
- [x] **9. Android safe area** — `MainActivity.kt` pads content view with system bars + display cutout + IME; `build-android.sh` re-applies it if missing.
- [x] **10. Downloads and releases** — APK copied to `downloads/`; `.github/workflows/release.yml` builds web+server, Windows NSIS and signed Android APK on tags.
- [x] **11. Docs** — README sections 1, 6, 7, 9, 11, 12.

## Review focus

- Rating a RAG row twice clears it to Not rated and syncs the change; verify with a real click in the browser.
- AI tutor without organiser matches still gets the student's Red/Amber subtopics and never fails when retrieval returns nothing.
- A logged-in browser on `/app/` connects with its account code and syncs without asking for a code.
- The published Windows card must be honest when no Windows installer exists yet.
- The Android fix cannot be run in this environment; state that clearly and check Kotlin syntax is plausible and script is idempotent.
