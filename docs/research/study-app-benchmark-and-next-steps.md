# Keystone: study-app benchmark, requirement gaps and next steps

*Research date: 23 December 2026. Read-only product review; no app code changed.*

## 0. Scope and evidence

The earlier client chat is not part of this chat's history, so I could not read its exact wording. I used the written record in the project instead:

- `PLAN.md` — original requirements, architecture and stated limits.
- `README.md` and `docs/RUNNING.md` — current product claims.
- `docs/superpowers/plans/2026-12-21-keystone-0-2-website-rag-pomodoro.md` — the 0.2 delivery plan.
- A code audit of `web/src`, `crates`, `apps/keystone-app`, `scripts` and `.github`.
- Three web research passes on competitor features, learning science and UK pricing.

I ran the content check. It reports **48 subjects, 1,598 RAG rows, 281 topics, 281 knowledge organisers and 426 practice questions**. The README says 482 questions.

I did not run native Android or Windows builds. I did not test a live AI provider. Pricing from third parties is indicative. Vendor efficacy claims are marketing unless stated otherwise. If the other chat contains requirements that are not in these files, paste that brief and I can check each item against the app.

## 1. Bottom line

- **Keystone is already broad and differentiated.** Few competitors combine an offline-first app, any-school GCSE coverage, RAG tracking, knowledge organisers, spaced flashcards, timetable planning, notes and an AI tutor in one desk.
- **The biggest weakness is trust, not scope.** Several published claims are now false or ahead of the code: 482 vs 426 questions, recurring school calendars, synced focus minutes, desktop AI config, Android local server, and a stale landing page.
- **The biggest learning gap is the offline practice loop.** Knowledge Organisers can be read, but there is no native “look, cover, write, check” or “blurt, then compare” mode. The “Quiz me” button leaves the offline app for the online AI tutor.
- **The biggest market opportunity is written-exam feedback.** Seneca, Save My Exams and Cognito all sell mark-scheme feedback and weak-topic diagnosis. Keystone has questions and mark schemes but only a coarse Full / Partly / Missed self-mark.
- **Recommended order:** first make promises true; then finish the offline loop (cover and recall, per-mark practice, mistake bank, readiness); then add AI marking, mock analysis and exam-date planning; then add capture, accessibility and social features.
- **Do not compete on content volume.** Free content is everywhere. Compete on feedback, insight, privacy, offline use and low cost.

## 2. What Keystone already does well

| Area | Current strength | Keep and defend |
| --- | --- | --- |
| Coverage | 48 subjects and 1,598 RAG subtopics; profile tiers for Maths and Science; Combined or Triple Science | Any-school breadth without school-specific setup |
| Study loop | RAG → knowledge organiser → flashcards → exam practice → notes, tied together on a subject page | One workspace instead of five disconnected tools |
| Offline use | PWA, Windows/Android shells, local workspace and backups, handoff files | Offline-first access for students with weak home internet |
| Recall | FSRS-inspired scheduler, Smart Mix, basic and cloze cards, undo, interval previews | Open, exportable recall that does not lock cards behind a paywall |
| AI | Retrieval-grounded tutor that cites organisers, notes and weak RAG areas; streamed answers; Cancel | Sources and clear offline errors; avoid becoming a generic chatbot |
| Planning | .ics school calendar import, school/holiday week plans, 20-minute blocks linked to tasks or subtopics | Realistic planning around the student's real school day |
| Ownership | Self-hosted server, cloud opt-out, SQLite backups, Markdown/Obsidian notes, JSON and `.keystone` export | Privacy and portability as a product promise |
| Focus | Pomodoro with configurable rounds and a focus log | Low-friction focus that starts from a task or subtopic |

## 3. Requirement audit: skipped, partial or contradicted

Priority: **P0** = breaks a promise or a core flow; **P1** = important gap; **P2** = backlog. This table compares the project's written commitments with the code, not the unavailable chat.

| Priority | Gap | Evidence | Why it matters | Smallest fix |
| --- | --- | --- | --- | --- |
| P0 | Practice count is wrong and topic coverage is incomplete | `selfcheck.ts` reports 426 questions; `README.md` says 482. The content check enforces per-topic questions for option subjects only. Spanish `Grammar Essentials` has no question. | Students and buyers lose trust when counts are wrong. “One or more for every RAG topic” is not true. | Either add the missing questions or correct the count. Enforce topic coverage for every subject. |
| P0 | Recurring school timetables lose repeating lessons | `web/src/revision.ts` reads each `VEVENT` once. It ignores `RRULE`, `EXDATE`, `RECURRENCE-ID` and `TZID`. The E2E fixture uses flat dated events. | Most Google/Outlook school calendars repeat weekly. Importing one shows only the first occurrence, so later weeks look like holidays and get the wrong plan. | Expand recurring events inside the import window. Handle excluded dates and time zones. Add a weekly-repeat fixture to tests. |
| P0 | Study keyboard flow can end the session | When study opens, focus lands on “End session”. The key handler skips buttons, so Space/Enter activates Close instead of “Show answer”. Focus is lost after re-render. | Keyboard-first review is a stated feature. A keyboard user can exit by mistake. | Focus “Show answer” on open. Keep or restore focus after reveal and rating. |
| P0 | Focus minutes are described as synced but are local-only | `web/src/pomodoro.ts` stores the log in `localStorage`. README and landing page say focus minutes follow the account. Backups treat them as device data. | Progress disappears between devices and contradicts the account promise. | Make focus sessions a synced record, or correct every claim and label them “this device only”. |
| P0 | Landing page is stale | `web/landing.html` still says “260 rows … across 4 subjects”, “104 original exam-style questions” and “over 70 subjects”. The app has 48 subjects and 1,598 rows. | It is the first page a student or parent sees. It undersells the app and states false numbers. | Replace static copy with current facts or build it from the content data. |
| P1 | No offline “cover and check” for knowledge organisers | `koCard` shows all key points. `ko-ask` opens the tutor and asks AI to quiz the student. | Look, cover, write, check is the core revision method the landing page promotes. It should work offline without AI. | Add a “Cover and check” / “Blurt” mode on each organiser. See section 6.1. |
| P1 | Practice sets are self-marked only, not truly timed and not saved | `views/papers.ts` uses Full / Partly / Missed; “Partly” always gives half rounded up. Timer is a stopwatch. Attempts live in memory and reload loses them. | Students lose work, get coarse marks, and cannot track progress over time. | Per-mark checkboxes, optional countdown, pause and autosave. Persist results and attempt drafts. |
| P1 | AI marking and written-answer feedback are absent | Practice textarea says “not marked by AI”; only self-marking exists. | Written answers are where GCSE marks are won or lost. Rivals sell this. | Add optional mark-scheme AI marking after per-mark self-marking exists. |
| P1 | Backlinks and split preview were promised but not delivered | Core computes `noteLinks.backlinks`; no view reads `app.ui.noteLinks`. Notes offer Live and Markdown modes, not split preview. | Obsidian users expect backlinks and side-by-side preview. Settings still advertise them. | Render outgoing links and backlinks in the vault. Add a split view. |
| P1 | Profile does not capture board, texts or full course choices | Profile stores tiers and options, not exam board or set texts. RAG, organiser and paper views always add the fixed 11 timetable subjects, even if not chosen. | Students follow different boards and texts. Showing untaken topics creates noise and wrong planning. | Add board and set-text fields. Filter content by the active profile, with an “other subjects” browser. |
| P1 | Desktop AI config differs from the docs | Tauri `src/lib.rs` reads only `OMNIROUTE_*` env vars. It ignores `ai.config.json` and `KEYSTONE_AI_CONFIG`. | A desktop user can set up AI as documented and still see “not configured”. | Load the same config file in the desktop local server. Add a test. |
| P1 | Native sync claims are overstated | README says Android starts an in-process server; Tauri says mobile starts none. Desktop server binds `127.0.0.1`, so it cannot sync two devices or relay P2P to another device. | Students may expect phone ↔ PC sync from the installed apps and lose trust when it fails. | Correct the docs and UI. Point native users to a reachable server, or add a server-URL setting and test it. |
| P1 | Release archive claim is wrong | README and 0.2 plan describe one website + server archive. The workflow publishes separate web and server archives. | Self-hosters download the wrong thing or miss the binary. | Fix the workflow, or fix the docs to match the two artifacts. |
| P1 | Practice, progress and readiness data are underused | Analytics returns `activity_28` and `retention_30d`, but no chart uses 28-day activity. Practice results overwrite the previous result per question. | Students cannot see improvement, exam readiness or what to do next. | Add a readiness view and history. See section 6.4. |
| P2 | CSV export is missing | `export_anki_tsv` is the only exporter. The file picker accepts `.csv`, but the importer splits tabs only. | PLAN promised CSV/TSV export. Students with CSV decks hit a dead end. | Add real CSV parse/export with quoted fields. |
| P2 | Direct LAN sync is not built | PLAN lists LAN sync in the CLI “later if time allows”; section 6 does not disclose it. CLI has serve, vault-sync, bundle, backup and restore only. | An original optional requirement remains invisible. | Disclose it as a limit, or add discovery/direct transfer later. |
| P2 | Offline PWA fails on plain LAN HTTP | Service worker registers only in a secure context. README suggests a plain `http://192.168.x.x:3000/app/` address. | Students on a school LAN cannot install the PWA or reload offline. | Recommend HTTPS for LAN installs, or document localhost/secure origins clearly. |
| P2 | Tests do not cover key promises | `scripts/test.sh` does not build the WASM target. No browser test covers P2P, option subjects or recurring `.ics`. Native packages are not run. | Regressions reach the release workflow unnoticed. | Add WASM build to test. Add focused fixtures for recurrence, options and study keyboard flow. |
| P2 | Domain logic has drifted out of the Rust core | Timetable planning, Pomodoro, retrieval and self-marking live only in TypeScript. Handoff bundle schema differs from PLAN (`workspace` missing; `source_device` added). | Architecture claim “one core powers all clients” is only partly true. | Move shared rules into core where useful, or update the architecture docs honestly. |
| P2 | Accessibility and mobile calendar issues | Low-contrast muted text and placeholders; incomplete ARIA tabs; 9–10 px calendar labels and 18–20 px blocks on phones; hidden landing navigation on mobile; no Pomodoro notification. | Hurts SEND learners and phone users. Large UK student research flags timers and inaccessible interfaces. | Fix contrast and tabs. Add a day/agenda view on phones. Add opt-in notifications. |

## 4. What other study apps do well

| App | Standout features | What Keystone should borrow | What not to copy |
| --- | --- | --- | --- |
| **Anki** | FSRS-6, user-set desired retention, true-retention statistics, native image occlusion, load balancing, huge shared-deck ecosystem | Show real retention vs desired retention; allow a desired-retention setting; add image occlusion and media cards; keep export open | Setup complexity, add-on sprawl, weak first-run guidance |
| **RemNote** | Notes-to-flashcards in one document, FSRS/SM-2, exam scheduler with a final review period, cited AI tutor, “Need to Learn” queue, PDF annotation | Exam-date-aware coverage; a separate “not yet learned” queue so imports do not flood reviews; one-click fact-to-card from organisers | Dense interface and too many ways to organise notes |
| **Seneca** | Free exam-board courses, short learn → question loop, AI marking of free-text answers with teacher-written mark schemes, Wrong Answers mode, mini mocks | Wrong-answer re-test mode; mark-scheme feedback on written answers; short daily sessions | Distracting animations and aggressive upsells |
| **Save My Exams** | Smart Mark shows where marks were lost; Target Test finds weak areas; difficulty-graded topic questions; full mocks; planner | Per-mark feedback and a “what to study next” diagnosis; question difficulty labels | Paywalling core revision notes and model answers |
| **Cognito** | Board/tier/pathway filtering; video timestamps mapped to the student's course; six quiz formats; calculation hints; AI marking; cheat sheets | Let the profile control what is visible; use varied question formats; show step-by-step calculation hints | Video-heavy delivery; content locked behind weekly caps |
| **Physics & Maths Tutor** | Free past papers, mark schemes, examiner reports and questions-by-topic cut from real papers, no account | Topic-level practice sets; examiner-report tips; deep links to official papers | Relying only on static PDFs with no progress tracking |
| **Quizlet / Knowt** | Adaptive Learn paths, AI practice tests, set libraries, study guides, audio-to-notes | An adaptive “next best question” path; quiz formats beyond flashcard recall | Uneven user-generated quality; retiring popular tools behind subscriptions |
| **Khan Academy / Khanmigo** | Mastery ladder, missions, teacher tools; AI tutor uses learner history and prerequisite gaps; measured next-item gains | Feed the tutor and practice queue the student's actual RAG and answer history; show prerequisite gaps | Points and badges that reward volume over understanding |
| **Forest** | Loss-aversion focus timer, app blocking, scheduled blocking, group focus rooms, clear focus analytics | Opt-in focus sessions, group accountability, focus history; native focus controls where possible | Fake “blocking” claims on platforms that cannot block apps; pressure mechanics |
| **GoodNotes / Notability** | Handwriting search, audio linked to notes, AI flashcards from handwritten notes, step-by-step maths help | Photo/OCR import of handwritten answers and notes; audio-linked notes later | Paid AI add-ons and note-loss complaints; weak export |
| **Obsidian / Notion** | Local Markdown ownership, backlinks, canvas, flexible study databases and templates | Backlinks, split preview, templates that work without setup | Hours spent building the “perfect” dashboard instead of revising |

### Cross-cutting lessons

1. **The paid value is in the feedback loop, not the content.** Answer → mark → diagnose → plan → re-test is what Seneca, Save My Exams and Cognito sell. Anki and Quizlet sell recall. Keystone can connect both.
2. **Exam-date awareness is a proven ask.** RemNote explicitly reshapes reviews around an exam and guarantees a final review period. Keystone has an exam countdown and a sprint goal, but the FSRS queue does not plan backwards from exam dates.
3. **Recall is not exam readiness.** A student can know cards and still fail a 6-mark explanation. Keystone needs written practice and mark-scheme feedback, not only flashcard mastery.
4. **Students want content that matches their board and tier.** Cognito's course filtering is a trust signal. Keystone shows board details but does not let the student pick a board or set text.
5. **Practice needs a memory of mistakes.** All the strongest tools bring wrong answers back or diagnose weak topics. Keystone's practice results are overwritten and never become a review queue.
6. **Free content is table stakes.** UK students already have free notes, videos and past papers. Keystone should not try to out-publish Seneca or PMT. It should own the private, offline, any-school study workflow and add feedback.
7. **Common failure modes to avoid:** paywall creep, inaccurate AI without sources, sync or data loss, speed-based leaderboards, setup procrastination, and distractions dressed as engagement.

## 5. What learning science says to build

| Method | Evidence strength | Product feature that turns it into action | Keystone priority |
| --- | --- | --- | --- |
| **Retrieval practice** | Strong. Dunlosky rates practice testing high utility; Adesope reports g ≈ 0.61–0.63; classroom reviews find medium to large effects. | Offline “Cover & Check” and “Blurt” on every knowledge organiser; short-answer practice before revealing the mark scheme; mixed recall | **Now** |
| **Spaced repetition** | Strong, but classroom effects vary. Spaced retrieval g ≈ 0.74 in one meta-analysis; a STEM replication found small average gains. | Keep FSRS; add desired retention and true-retention stats; protect unseen and weak items before exam dates | **Now / Next** |
| **Interleaving** | Moderate. Rohrer's classroom RCT found 61% vs 38% after one month; a year-long trial found smaller long-term effects. | Smart Mix is a good start. Add mixed problem sets where the student must choose the method, not blocked drills only | **Next** |
| **Worked examples and fading** | Medium. Maths worked-example g ≈ 0.48, but help hurts high-prior-knowledge learners (expertise reversal). | Show a full worked solution after a miss, then a similar item with one step hidden, then an independent item. Gate by confidence or prior success | **Next** |
| **Self-explanation** | Moderate and contested. Overall g ≈ 0.55, but maths effects are smaller and prompts can weaken worked examples. | Use short, optional prompts such as “Why is this step valid?” or “Why is this wrong?”. Do not force them on every question | **Later** |
| **Feedback and learning from errors** | Good but thinner. Feedback corrects many errors; scaffolded hints beat plain answers at delay. | Per-mark feedback, “why I lost this mark” tags, and a mistake bank that re-tests after 1, 3 and 7 days | **Now / Next** |
| **Metacognitive calibration** | Reasonably strong and cheap. Asking students to estimate performance improves calibration; EEF rates metacognition at +8 months. | Optional confidence rating before reveal; show predicted vs actual and overconfident topics | **Next** |
| **Exam technique** | Indirect evidence, but standard school practice. Question-level mock analysis is the recognised way to target gaps. | One-mark-per-minute target, command-word tips, timed sets, mark-scheme reveal, mock question analysis | **Next** |
| **Study planning** | Moderate. Consistent allocation beats cramming; total hours alone do not predict performance. | Plan from days left, RAG gaps and due cards. Cap daily load. Offer a 15-minute “minimum day” plan | **Next** |
| **Well-being** | Mixed and limited for digital self-help in secondary school. | Quiet hours, breaks, no shame streaks, opt-in reminders, exam-week mode. Do not overclaim stress reduction | **Later** |

## 6. Feature brainstorm and priority

Effort: **S** = under 1 week, **M** = 1–3 weeks, **L** = 4–8 weeks, **XL** = over 8 weeks. Priority follows the P0/P1/P2 scale above.

| Idea | What it does | Why it matters | Effort | Priority |
| --- | --- | --- | --- | --- |
| **Truth pass** | Reconcile README, landing page, 0.2 plan and UI claims with real counts and platform behaviour | Restores trust; removes support confusion | S | P0 |
| **Recurring calendar import** | Expand `RRULE`, time zones and exclusions; show imported lesson count | Makes the timetable feature work for real schools | M | P0 |
| **Offline Cover & Check** | Hide organiser facts, let the student recall, then tick what they got and create cards from misses | Turns passive reading into retrieval; works offline; direct fit with Keystone's identity | S–M | P1 |
| **Practice v2** | Per-mark checkboxes, optional countdown and pause, saved/resumable attempts, history | Fixes coarse marking and lost attempts; creates data for readiness and mistakes | M | P1 |
| **Mistake bank** | Every missed mark becomes a tagged re-test item due after a delay | Closes the feedback loop; uses evidence-backed error learning | M | P1 |
| **Exam readiness dashboard** | Subject-level coverage, recall, practice and trend; next three actions; honest “not enough data” states | Answers “what should I do next?” without false grade predictions | M | P1 |
| **Confidence calibration** | Optional confidence before reveal; compare with actual result | Cheap, high-leverage metacognition; reveals overconfidence | S–M | P1 |
| **Exam coverage planner** | Set exam dates and papers; schedule unseen and weak items before a protected final review window | Uses existing FSRS and calendar data for exam-date planning | M–L | P1 |
| **Board / tier / text profile** | Pick board, set texts and course options; hide content that does not apply | Stops irrelevant topics appearing; builds course trust | M | P1 |
| **AI mark-scheme feedback** | Award each mark point, quote evidence, explain missing ideas; student confirms and can dispute | Strongest paid differentiator in the market; builds on practice v2 | L | P1–P2 |
| **Mock paper analysis** | Enter marks by question or topic; map to subtopics; update suggested RAG; produce a 7-day plan | Mirrors school question-level analysis and Save My Exams Target Test | M–L | P2 |
| **Photo / PDF / OCR capture** | Import worksheets or handwritten answers; extract text or mark against a scheme | Major capture gap for paper-based revision; needs vision AI and privacy care | L | P2 |
| **Worked example ladder** | After a miss: full worked example → partially completed example → independent question | Helps novices in maths and science without over-helping strong students | M | P2 |
| **Mixed method-choice sets** | Questions from several topics where the student must choose the method | Extends interleaving beyond flashcards | M | P2 |
| **Media cards and image occlusion** | Add images, audio and hide-label diagrams; later `.apkg` import | Meets Anki migrant expectations | M–L | P2 |
| **True-retention stats** | Graph retention vs desired retention; forecast due load | Helps students tune workload like Anki power users | S–M | P2 |
| **Global search** | Search cards, task titles, note bodies, organisers, RAG topics and routes | Makes “Search everything” true; helps larger workspaces | S–M | P2 |
| **Focus notifications and soft focus** | Opt-in break/back-to-work notifications; tab-leave reflection; OS focus integration on native | Makes the Pomodoro useful when the tab is hidden | S–M | P2 |
| **Accessibility pack** | Higher contrast, text-to-speech, readable font/spacing, colour-blind patterns, full keyboard and ARIA tabs, agenda calendar on phones | Opens use to SEND learners; improves phone usability | M | P2 |
| **Co-focus rooms and shared decks** | Small accountability rooms; subscribe to shared decks with suggestions and personal edits kept | Borrows Forest and AnkiHub strengths | L | Later |
| **Parent / teacher weekly summary** | Effort, consistency, recurring errors and next steps; not live surveillance | Useful if parents or schools buy; must protect student autonomy | M–L | Later |

### 6.1 Offline Cover & Check (the best next feature)

**Flow:** Open a knowledge organiser → tap **Cover & check** → key points hide → student writes or thinks their answer for 1–3 minutes → reveal points one by one (or all) → tick “got it” / “missed it” → optional RAG update → turn missed points into cloze cards in one tap.

- Add a **Blurt** option: one blank box, prompt “Write everything you remember about …”, optional timer, then compare with the organiser checklist.
- This is retrieval practice and “look, cover, write, check” as a real tool, not a slogan. It needs no AI, no network and no new content.
- Show a small “Cover & Check” button beside “Quiz me”. Keep AI quiz for open-ended follow-up.
- Make the checklist keyboard- and screen-reader-friendly. Do not auto-grade free text.
- Track useful local data: how many organisers were self-tested, how many points were missed, and how many cards were created. Sync those records if they help progress tracking.

**Why first:** it is small, it reinforces the brand, it uses existing 281 organisers, and it works for every student even with no AI key or internet.

### 6.2 Practice v2 and the mistake bank

**Flow:** Student answers a question → reveals mark scheme → ticks or grades each mark point, not a single Full / Partly / Missed button → rates confidence → sees marks and missing ideas → any missed point is added to the mistake bank or re-tested.

- Give the set an optional countdown based on “one mark per minute”, with pause and a warning before leaving. Save the draft and elapsed time so reload does not lose work.
- Store each attempt with question id, marks per point, answer, confidence, time and date. Show history: first attempt vs latest attempt.
- A mistake item stores the question, the student's answer, missed mark points, an optional reason tag (**knowledge / method / wording / timing / careless**) and a retry date. Allow “resolved” after an independent correct attempt.
- Re-test after 1, 3 and 7 days with the same question or a similar one. Cap daily mistake reviews so the queue does not become another source of anxiety.
- Let students add a mistake manually from an official past paper, even if the question is not in Keystone's bank.

**Guardrail:** students should mark their own paper first. AI can suggest marks later, but it should show the mark scheme and let the student overrule it.

### 6.3 AI mark-scheme feedback (“Explain my mark”)

- Send the question, the student's answer and the mark points to the configured provider. Return structured JSON: each point, awarded or not, short evidence from the answer, and what is missing.
- Display it as **suggested marking**. The student accepts or changes each point. Never update RAG automatically.
- Show the source mark scheme directly beside the feedback. Flag low-confidence cases and allow “dispute this mark”.
- Add a clear notice that the answer text goes to the AI provider. Avoid sending names or other profile data. Under-16 users need age-appropriate consent from the account holder.
- Keep offline self-marking as the default fallback. AI marking is an optional accelerator, not a requirement.
- Later, feed the result into the mistake bank and RAG suggestions so the whole loop closes.

**Quality control:** test prompts on real student-style answers at different mark bands; compare AI marks with teacher marks; measure agreement and over-awarding. A wrong AI mark is worse than no AI mark.

### 6.4 Exam readiness dashboard

Show one page per subject, and a whole-student overview on Home or a new Progress tab.

- **Coverage:** subtopics rated vs unrated; Red, Amber and Green counts.
- **Recall:** due now, mature cards, 30-day retention, 28-day activity chart.
- **Practice:** questions attempted, marks earned, first vs latest attempt, recent trend.
- **Mock evidence:** optional school target grade and mock score; otherwise say “not enough data”.
- **Next three actions:** for example “Cover & Check: Rates of reaction”, “Retry 4 weak questions in Chemistry Paper 1”, “Do 10 due cards in Maths”.
- **Calibration:** “You predicted 4/6 but scored 2/6 on 3 questions. You may be overconfident in Inheritance.”

Do **not** invent a predicted grade from RAG colours. Grade boundaries change by board, tier and year. Show evidence and confidence, not false precision. This borrows Khan's mastery view and Save My Exams' strengths/weaknesses view without copying their claims.

### 6.5 Exam coverage planner and mock analysis

**Exam coverage planner:** the student adds exam dates and papers. Keystone works backwards: every unseen or weak subtopic gets a “cover by” date before the final week; the last days become a final review window of all high-priority items plus timed practice. Keep FSRS due dates, but add a coverage deadline so a student cannot finish with topics never seen. Borrow RemNote's exam scheduler, but present it as coverage and review, not cramming.

**Mock analysis:** after a school mock, the student enters marks question by question or topic by topic. Keystone maps each row to RAG topics, shows which subtopics lost the most marks, suggests RAG changes for confirmation, and builds a 7-day plan. Start with manual entry and CSV import; add photo capture only when vision AI is available. Link to official board papers rather than copying copyrighted papers into the app.

## 7. Suggested roadmap

| Phase | Timing | Focus | Main work | Exit test |
| --- | --- | --- | --- | --- |
| **0. Truth and trust** | 1–2 weeks | Remove false claims and broken core flows | Fix P0 table; content count/coverage; recurring `.ics`; study keyboard flow; sync or relabel focus minutes; update landing and README; add tests | No published claim differs from the app. A weekly repeating school calendar imports correctly. Keyboard-only review works. |
| **1. Complete the offline loop** | 3–5 weeks | Make the core study promise real | Cover & Check; Practice v2 with per-mark marking and saved attempts; mistake bank; readiness dashboard; confidence rating; board/tier/text profile; backlinks and split preview | A student can go organiser → recall → practice → mark → mistake → re-test → see readiness fully offline. |
| **2. Exam season** | 4–8 weeks | Add the features rivals charge for | AI mark-scheme suggestions with student confirmation; mock analysis; exam coverage planner; true-retention stats; study notifications | A student can enter a mock, get a 7-day plan, and reach the exam with no unseen topic. |
| **3. Reach and moat** | 8+ weeks | Capture, access and community | Photo/PDF/OCR capture; worked-example ladders; mixed method-choice sets; image occlusion/media cards; accessibility pack; co-focus rooms; shared decks; parent summary if the buyer needs it | Students on paper, phones and SEND plans can all use the loop. |

### Success measures

- **Activation:** onboarding complete → first RAG mark or first Cover & Check within 24 hours.
- **Learning loop:** practice sessions per active week; share of answers marked per point; mistakes resolved; calibration error trending down.
- **Retention:** D7 and D30 return rate; exam-season weekly active students.
- **Reliability:** sync failure rate; offline reload success; keyboard task completion; crash-free sessions.
- **Trust:** zero mismatch between docs/landing and the content check; AI suggestions confirmed vs overruled; every AI answer with context shows a source.
- **Do not optimise:** total minutes in app, streak length at any cost, speed leaderboards, or parent surveillance.

## 8. Market and positioning

- **Free content is abundant.** PMT gives away papers and topic questions; Seneca gives free board-specific courses; Cognito gives notes and videos; Dr Frost gives free independent maths practice. Adding more static notes will not win.
- **Paid money goes to feedback and insight.** Indicative prices (verify before relying on them): Seneca annual plans from about £7/month; Cognito Pro £9.99/month; Save My Exams Essential £12/month and Premium £25/month; Medly AI £24.99/month; Tassomai £44.99/month for Years 9–11. These come from vendor or third-party pages and change often.
- **Keystone's natural position:** the private, offline-first, any-school study desk, free or self-hosted, with optional paid feedback if you later sell it. Do not lock exports, notes or basic recall. If you charge, charge for marking volume or exam-season insight, not access to facts.
- **Buyer / user split:** parents often pay; students use. A weekly progress summary with next steps can serve parents without giving them live surveillance. Do this only if it is part of the business model.
- **Brand risk:** “Keystone Tutors” and “Keystone Education” already operate in UK tutoring. Check trademark and search visibility before a public consumer launch. This is a naming risk, not a product flaw.

## 9. Open questions

1. What exact requirements were in the other chat that are not in `PLAN.md` or `README.md`?
2. Which exam boards and set texts should a student be able to choose per subject?
3. Is the main target a free self-hosted app, a paid consumer product, or a school product? That changes the priority of parent/teacher features.
4. Which platform matters most next: web/PWA, Windows or Android? The current native sync claims need a decision.
5. Is a vision-capable AI provider acceptable for photo and handwriting marking? If not, keep capture manual/OCR-only.
6. How will under-16 privacy and consent be handled if AI marking sends answer text to a provider?

## 10. Sources

### Product features

- Anki manual: [deck options](https://docs.ankiweb.net/manual/deck-options), [statistics](https://docs.ankiweb.net/manual/stats), [editing and image occlusion](https://docs.ankiweb.net/editing.html)
- RemNote: [Preparing for an exam](https://help.remnote.com/en/articles/9101991-preparing-for-an-exam)
- Quizlet: [Studying with Learn](https://help.quizlet.com/hc/en-us/articles/360030986971-Studying-with-Learn), [Ask Quizlet](https://help.quizlet.com/hc/en-us/articles/42790350723725-Studying-with-Ask-Quizlet)
- Seneca: [Detailed feature list](https://help.senecalearning.com/en/articles/13431366-detailed-feature-list-by-school-pricing-plan), [Analyse my answer](https://help.senecalearning.com/en/articles/13458864-analyse-my-answer), [What is Premium](https://help.senecalearning.com/en/articles/2663301-what-is-premium)
- Save My Exams: [Smart Mark](https://www.savemyexams.com/study-tools/smart-mark/), [Target Test](https://www.savemyexams.com/study-tools/target-test/), [Free access](https://www.savemyexams.com/learning-hub/support/is-save-my-exams-free)
- Cognito: [Course rebuild and board/tier matching](https://cognito.org/blog/new-gcse-science-courses), [Exam questions and free vs Pro](https://cognito.org/features/exam-questions)
- Physics & Maths Tutor: [Student guide](https://www.pmt.education/blog/students/physics-and-maths-tutor-resources), [Questions by topic example](https://www.physicsandmathstutor.com/maths-revision/gcse-questions-edexcel-igcse)
- Khan Academy: [Khanmigo learnings and learner history](https://blog.khanacademy.org/how-khan-academy-is-building-a-better-ai-tutor-our-most-recent-learnings), [PNAS study](https://www.pnas.org/doi/10.1073/pnas.2507708123), [Course and unit mastery](https://support.khanacademy.org/hc/en-us/articles/115002552631-What-are-Course-and-Unit-Mastery)
- Forest: [Official site](https://forestapp.cc/), [plan breakdown](https://appspicks.com/articles/forest-app-worth-it)
- Goodnotes: [Pricing](https://www.goodnotes.com/pricing), [Audio recording](https://www.goodnotes.com/features/audio-recording)
- Notability: [For students](https://notability.com/students)
- Knowt: [Free plan](https://help.knowt.com/en/articles/16905163-what-s-included-in-the-free-plan-for-students)
- Revisely: [Plans](https://revisely.com/plans)
- Dr Frost: [Pricing](https://www.drfrost.org/pricing)

### Learning science and student evidence

- Dunlosky et al. (2013): [Improving students' learning with effective learning techniques](https://journals.sagepub.com/doi/full/10.1177/1529100612453266)
- Adesope et al. (2017): [Rethinking the use of tests](https://journals.sagepub.com/doi/full/10.3102/0034654316689306)
- Agarwal et al. (2021): [Retrieval practice in the classroom](https://link.springer.com/article/10.1007/s10648-021-09595-9)
- Rohrer et al. (2020): [Interleaved maths practice RCT](http://uweb.cas.usf.edu/~drohrer/pdfs/Rohrer_et_al_2020JEdPsych.pdf)
- Worked examples: [Maths meta-analysis](https://link.springer.com/article/10.1007/s10648-023-09745-1), [expertise reversal](https://www.sciencedirect.com/science/article/pii/S0959475225000660)
- Self-explanation: [Meta-analysis](https://link.springer.com/article/10.1007/s10648-018-9434-x), [maths review](https://link.springer.com/article/10.1007/s11858-017-0834-z)
- Feedback: [Butler, Karpicke and Roediger](https://learninglab.psych.purdue.edu/downloads/2008/2008_Butler_Karpicke_Roediger_JEPLMC.pdf), [scaffolded feedback](https://link.springer.com/article/10.3758/MC.38.7.951)
- Calibration: [Secondary-school calibration study](https://link.springer.com/article/10.1007/s11409-020-09233-9); EEF: [Metacognition and self-regulation](https://educationendowmentfoundation.org.uk/education-evidence/teaching-learning-toolkit/metacognition-and-self-regulation)
- Digital classroom and accessibility: [LSE / Digital Futures for Children report](https://www.digital-futures-for-children.net/our-work/edtech-growing-up-in-the-digital-classroom), [DfE parent, pupil and learner voice](https://www.gov.uk/government/publications/parent-pupil-and-learner-voice-omnibus-surveys-for-2024-to-2025/parent-pupil-and-learner-voice-march-2025), [Pearson SEND report](https://www.pearson.com/content/dam/one-dot-com/one-dot-com/uk/documents/educator/schools/issues/Digital-Innovation/SEND-accessibility-report.pdf)
- Mock analysis: [NCFE GCSE pilot](https://www.ncfe.org.uk/all-articles/gcses-pilot-study-reveals-impact-of-data-analysis-on-closing-achievement-gaps), [NFER question-level analysis](https://www.nfer.ac.uk/assessment-hub/report-spotlight-question-level-analysis), [Tes on post-mock intervention](https://www.tes.com/magazine/teaching-learning/secondary/how-lead-post-mocks-intervention)

### Market and pricing

- [Seneca Premium](https://help.senecalearning.com/en/articles/2663301-what-is-premium), [Cognito FAQ](https://cognitoedu.org/faq), [Save My Exams free access](https://www.savemyexams.com/learning-hub/support/is-save-my-exams-free), [Dr Frost pricing](https://www.drfrost.org/pricing), [Tassomai for families](https://www.tassomai.com/for-families), [Medly AI UK pricing](https://www.medlyai.com/uk), [GradeWise pricing](https://www.gradewise.ai/pricing)
- [Keystone Tutors](https://www.keystonetutors.com/) — existing UK tutoring brand

