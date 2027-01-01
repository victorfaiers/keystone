# Keystone

A calm, offline-first GCSE revision tool. One Rust core powers
the web app, the Windows/Android shell, the sync server and the command line.

- **A public website with accounts** — a welcome page at `/` with Android and Windows
download cards, sign-in and account creation, and the full web app at `/app/`. One
command starts the website, web server and a SQLite database, and the RAG tracker,
knowledge organisers, exam practice, progress tools, Pomodoro timer, school calendar
import and revision timetable live inside the app.
- **RAG (Red / Amber / Green) tracking** — 49 subjects and 1,645 subtopics across 290
  topics: the 11 core subjects (Chemistry, Biology and Physics Papers 1
  and 2, History Papers 1–3, Maths, English Language, English Literature, Spanish, IT
  (Cambridge National), Graphics GCSE and Religious Studies) plus 38 more GCSE option subjects. Rate a subtopic with one tap or the R / A / G keys; Red
  rows lead the revision queue. Each subject has its own page with tabs for RAG,
  organisers, flashcards, exam practice and notes; Combined Science shows the
  Chemistry, Biology and Physics sheets together. The RAG tracker, knowledge library
  and exam practice show your core subjects plus the option subjects from your
  profile.
- **Knowledge organisers, search and retrieval-augmented AI** — 307 organisers are
  bundled for offline search, one for every RAG topic, matched to the current AQA,
  Edexcel, OCR and Eduqas specifications. History and core-subject organisers open as
  full-page, printable study sheets with diagrams, key terms, examiner phrases,
  common mistakes, sources and links to Grade 9 model answers. Every sheet can be
  edited on your device, printed or saved as PDF, turned into flashcards (pick the
  panels you want), exported as an Obsidian note to the Vault or a `.md` file, and
  studied with the in-sheet AI panel (explain simply, Grade 9 answer plan, mark my
  recall, quiz in the tutor). Cover & Check tests recall from memory. Before the AI
  tutor answers, Keystone retrieves the closest organisers, the student's notes and
  their Red/Amber subtopics and shows the sources it used (`[KO: title]`).
- **Revision videos with a built-in downloader** — 105 curated YouTube videos and
  playlists for History and the core subjects. A lite downloader on the Keystone
  server uses the official yt-dlp tool to save one YouTube video as an MP4 (up to
  720p with sound when ffmpeg is present), with one-click setup, progress and clear
  messages. Playlists are never downloaded.
- **Grade 9 model answers** — 20 original model answers across History and the core
  subjects, each with a plan, the full answer, a point-by-point "Why this is Grade 9"
  panel, provenance (Keystone originals written to the mark scheme, not official
  exam-board scripts) and links to real exemplar answers and examiner material on
  the web.
- **Exam practice** — 441 original exam-style questions with mark schemes across all
  49 subjects: full papers or quick practice, one question per page, connect-lines
  matching, hints, knowledge organiser access, strict marking and a Grade 9 essay
  coach for English and History. Marking checks your answer against the local mark
  scheme first (typo-tolerant key-point matching for short answers and connect-lines)
  and only asks AI for ambiguous wording, extended answers and essays. Mark one
  question or **Auto-mark whole paper**, which marks every question, saves the
  attempt to history and the mistake bank, and shows the full breakdown. English
  Language, the sciences and maths have built-in mark schemes with board-aware
  guidance; the practice view shows the detected exam board, specification and paper.
  Import your own past papers and mark schemes from PDF, text or JSON. Missed points
  feed the mistake bank. Official AQA, Edexcel, OCR and Eduqas papers, plus Physics &
  Maths Tutor resources and English context notes, are linked in each subject's
  practice view and in Knowledge → Revision resources.
- **Progress** — readiness by subject, a spaced mistake bank, mock analysis and an
  exam countdown planner. Exam practice data syncs to your account as documents:
  mistakes, history, mocks, custom papers, exam dates and Cover & Check records are
  kept one item per document, so work saved offline on two devices merges; the saved
  results summary and the attempt in progress are single documents where the newest
  change wins. All of it is included in full backups.
- **Pomodoro timer and Study hub** — configurable focus, short-break, long-break and
round settings with a focus log. The Study section runs the timer beside your tasks
and subjects. Start a task or subject there to open its page with the timer running.
Timer settings and every finished focus block sync to your account, so your log
follows you to a new device; only the running countdown stays on the device.
- **Study soundtrack** — calming beats (lo-fi, weightless piano) and ASMR weather
  sounds (rain, thunderstorm, ocean, crackling fire, wind) generated on the device,
  so they work offline. Pick a track, set the volume and turn the sound off from the
  Study hub or the flashcard mini controls. Prefer Spotify? Paste a public playlist,
  album or track link and it plays in a corner player that keeps playing while you
  move around the app. Spotify needs the internet; the built-in sounds do not.
- **Calendar: your school timetable and revision plan** — Keystone ships no school
timetable because every student's is different. In Settings → Timetable, import your
own school calendar (`.ics`); the import auto-enables the timetable and you can turn
it on or off there later. Timed events become lessons on the Calendar and matching
names (Maths, Chemistry, English Lit and Lang, IT and more) link to Keystone
subjects; registration, PSHE and all-day events stay neutral or are ignored. Alongside
lessons, the Calendar plans 20-minute revision blocks: a separate plan for school
weeks (fewer blocks, starting after your last lesson or event) and holiday weeks
(more blocks, starting earlier), so revision never overlaps school. Choose your own
subjects and block counts or shuffle the order, and link each block to a task or RAG
subtopic. The Calendar is also a planner you can use by hand: click any free time to
open a tray of your open tasks, drag a task onto a revision block to link it, or
drop it on spare time to book that slot (on a phone, tap a task then tap a block or
time). Add your own events with **Add event**, and in a revision block create a new
study task for that block straight from the block editor. Booked tasks appear as
task blocks that open the task or mark it done, and generated revision blocks stay
clear of your own events. A short, dismissible tips card explains the planner on
first use. Your imported timetable, calendar, revision plan, events and booked
tasks sync to your account as workspace documents: sign in on a new phone or
computer and they arrive by themselves, edits made offline merge when you
reconnect, and a block hidden or deleted on one device stays deleted. **Google
Calendar · export** lives in Settings → Timetable: **Export timetable (.ics)**
downloads only your school timetable as a clean iCalendar file that Google
Calendar, Outlook and Apple Calendar accept (CRLF line endings, 75-octet folding,
UTC times that respect summer time, stable event IDs so a repeat import can match
the same events in the same calendar instead of adding duplicates where the
calendar app supports it). The same block has a button that opens Google
Calendar's Import & export page and explains the two clicks, because Google has no
way to push a calendar file into a personal account silently.
- **Works for any school** — no school names in the app. Exam boards and
  specifications are shown per subject (Knowledge → Exam boards), study techniques
  (Knowledge → Study techniques) are school-neutral and evidence-based, and the school
timetable comes from your own imported school calendar.

- **Subjects that match your profile** — pick Maths Foundation/Higher, Combined or
  Triple Science and its tier, English Literature, and options from the national GCSE
  and Cambridge National catalogue (including Cambridge National in IT, iMedia,
  Enterprise & Marketing, plus all the usual GCSE options). Every subject gets starter
  cards and a unit-map note.
- **Flashcards that beat rote cramming** — Anki-style review with an FSRS-inspired
  scheduler (memory stability, difficulty and retrievability; Again/Hard/Good/Easy,
  undo, lapses, mature cards), Q&A and cloze cards, decks, search and filters, Smart
  Mix, TSV import/export, and AI card generation.
- **AI through Omniroute** — AI Tutor chat with streamed answers, a Cancel button and
  clear offline or key errors, “Explain this card” in study, and card generation from
  a topic or your notes. Uses any OpenAI-compatible endpoint at `/chat/completions`;
  defaults to a local Omniroute.
- **Obsidian vault** — plain Markdown with YAML frontmatter, tags, folders, wikilinks,
  backlinks and checklists. Every subject has a Subject → Topic → Subtopic folder
  structure built from its RAG sheet (for example History / Medieval Medicine,
  1200–1500 / The Black Death, 1348–49), with Subject, Topic and Subtopic pickers in
  the editor beside the editable folder path. Press **Flashcards** in a note to
  generate cards from it with AI. Pick a subject in the vault rail to see and create
  its notes. The live editor renders formatted Markdown as you click away from a
  block, with a Markdown source toggle and a formatting toolbar. Two-way folder sync
  in Chrome/Edge and the desktop app, plus zip export and `.md` import.
- **Tasks** — its own section with task lists. **Brain dump** takes many tasks at
  once (one per line), **Homework** carries a booklet week number and an optional
  **Repeats every week** switch so Week 1 becomes Week 2 next Monday, and **Study
  plan** holds revision jobs. Make your own lists too. Tasks link to subjects and RAG
  subtopics, open the focus timer on Start, and show up on Home, Calendar, subject
  pages and the subject cards.
- **Social** — a dedicated **Social** section with four tabs: **Friends** (friend code,
  requests, weekly focus ranking, block and report), **Messages** (private one-to-one
  chats with accepted friends), **Status** (a short line friends see for 24 hours) and
  **Streaks** (your personal streak plus friend streaks that count the days in a row
  when both friends log focus time). Your personal study streak sits at the top of the
  app; click it to see your streak details and 28-day activity.
- **Sync your way** — a Keystone account on `https://keystone.ddnsfree.com`. Logging in is
  separate from syncing: the first screen asks you to log in or create an account, and
  **Sync now** sends your changes, reloads updates from your account and checks for a
  newer version. **Try it without an account** opens a blank home page straight away
  and keeps your work on that device. Offline sync moves a `.keystone` handoff file by
  USB cable, Bluetooth, AirDrop or anything else. The landing page leads with **Get
  started** next to **Already have an account? Log in**, and you can log out inside the
  web app.
- **Admin panel, accounts and feedback** — Settings has an **Admin panel** button that
  only appears for the owner account (username Victor, email
  `faiersvictor@gmail.com` by default; set `KEYSTONE_ADMIN_EMAIL` to change it, or
  promote accounts from the panel). The panel has tabs for **Overview & health**,
  **Accounts**, **Backups**, **AI config**, **Feedback** and **Server**. Create admin
  accounts with a chosen set of permissions (backups, accounts, health, AI, server,
  feedback), edit usernames, tags and roles, delete and restore accounts, list, create,
  delete and restore whole-server backups (restore saves the current database first,
  swaps the file and restarts the server), view service health, pull GitHub updates,
  restart the server, and edit the AI provider, URL, key and model (saved to
  `ai.config.json` and reloaded live; the key is never sent back to the browser).
  Admins cannot be made owner; the owner account cannot be deleted or demoted. Any
  user can send feedback from Help, Settings or the More menu; it works with or
  without an account and lands in the admin Feedback tab.
- **Account deletion with restore window** — Account → **Delete account** explains
  what is removed (sign-out everywhere and removal of synced work) and asks for the
  password and the word DELETE. The account is kept for **3 days**: sign in again with
  the same email and password inside that window to restore the account and all its
  work. After 3 days it is permanently deleted. Accounts deleted from the admin panel
  only come back through the panel's Restore button.
- **Themes, personalisation and revision load** — Settings → Profile has Light, Dark
  and High contrast themes, six accent colours (Pine, Cobalt, Plum, Amber, Rose,
  Slate), text size, layout density, font choice and a reduce-motion switch.
  Settings → Timetable has **Revision load and session lengths**: for each subject
  choose Paused, Light, Normal or High, and a session length from 10 to 90 minutes.
  Smart Mix weights quizzes by load; paused subjects (Graphics is paused by default
  because it is coursework-led) are left out of Smart Mix and the timetable, but
  their flashcards still open by hand. Timetable blocks use each subject's own length,
  and rebuilding the plan keeps the saved loads and lengths.
- **Works offline everywhere** — installable offline PWA for the web, fully bundled
  Windows and Android apps, on-device backups, exam-date sprint goals and an offline
  mode that syncs by itself when you reconnect.
- - **Easy setup and updates** — one setup command, one start command, one update
  command. Every build bumps the version by +0.01, the server reports its version on
  `/api/health`, and `npm run update` rebuilds and restarts the running server
automatically. Full instructions: [docs/RUNNING.md](docs/RUNNING.md).

---

## 1. Quick start (web app + server)

You need **Node.js 20+** and **Rust** (install from <https://rustup.rs>, or run
`bash scripts/install-rust.sh` to install Rust inside `.toolchain/` with no admin
rights). On Windows use Git Bash for the shell scripts.

```bash
npm run setup     # builds the WASM engine, website, web app and release server (first run takes a few minutes)
npm start         # starts the website, web server and database on http://localhost:3000
```

Open <http://localhost:3000> for the public website (welcome page, downloads, sign in)
or <http://localhost:3000/app/> for the web app. The server creates a SQLite database
`keystone.db` inside the data folder (`.keystone-data/` by default) for accounts,
sessions and synced workspaces. Everything except AI and online sync works offline on
that device: the web app installs as an offline PWA (see section 10). Your workspace
is saved in the browser; settings live in `.env` (created from `.env.example`). See
section 12 for accounts, downloads and the GitHub update flow.

**Docker alternative**

```bash
docker build -t keystone .
docker run -d --name keystone -p 3000:3000 -v keystone-data:/data keystone
```

Put it behind HTTPS (Caddy, Nginx, Cloudflare Tunnel) before using it on the public
internet. The website and app share one account system (email + password, hashed with
PBKDF2, and an HttpOnly session cookie). Signed-in devices sync their workspace to
the server's SQLite database, and the same database holds the sessions. Workspace
data is **not encrypted on the server**; use **Offline transfer**, or turn off cloud sync when the server must not hold the notes. For a
public host, use HTTPS plus a firewall or reverse-proxy rules.

**Development mode** (hot reload): `npm run dev` runs the API on `:3000` and Vite on
<http://localhost:5173>.

## 2. Set up AI once with `ai.config.json` (or the admin panel)

AI is configured on the Keystone server, not in each browser. Every account and every
device then gets the AI Tutor, flashcard generator, marking and answer explanations
automatically — users never enter a key or URL, and the app never shows server setup
instructions to students. The owner can also set the provider, URL, key and model in
**Settings → Profile → Admin panel → AI config**; saving writes `ai.config.json` and
reloads it live, and blank key fields keep the saved key.

Copy the example and edit it in the folder you start Keystone from:

```bash
cp ai.config.json.example ai.config.json
```

```json
{
  "provider": "openrouter",
  "base_url": "https://openrouter.ai/api/v1",
  "api_key": "your-key",
  "model": "openai/gpt-4o-mini"
}
```

- `provider` — `omniroute`, `openai`, `openrouter`, `groq`, `gemini`, `deepseek`,
  `mistral`, `xai`, `ollama`, or any name with your own `base_url`. Known providers
  fill in a default URL and model when you leave them out.
- `base_url` — OpenAI-compatible root ending in `/v1` (no `/chat/completions`).
- `api_key` — your key for that provider. For a local Ollama server put any text,
  for example `"ollama"`.
- `model` — the model id. `omniroute` uses `auto` by default.
- `timeout_seconds` — optional, default 60.

The server reloads `ai.config.json` when the file changes, so no restart is needed.
Keystone only ever sends the key to the URL in this file; request headers from
browsers cannot change the key, URL or model. If the file is missing, the older
`OMNIROUTE_*` values in `.env` are used as a fallback. Without a key, everything else
still works and the AI screens say AI is not set up yet. In the app,
**Settings → AI** shows the provider and model and has a **Test AI connection**
button. `npm start` starts a local Omniroute helper with `npx omniroute` only when
there is no `ai.config.json`.

## 3. Accounts, sync, backups and offline use

Open **Sync** from the sidebar (or the sync pill).

When Keystone opens on a new browser or app, the first screen asks you to log in or
create an account: **Get started** on the website (`/app/?auth=register`) opens the
create-account form and **Already have an account? Log in** (`/app/?auth=login`) opens
the log-in form. **Try it without an account** (`/app/?guest=1`) jumps straight into a
blank home page and keeps your work on that device only; you can log in later from
**Sync**. The **Admin panel** button in Settings appears only for the owner and admin
accounts (`KEYSTONE_ADMIN_EMAIL` is promoted to owner, tag “Owner”, username “Victor”
and every permission at startup).

| Feature | How it works |
| --- | --- |
| **Social** | **Friends** (friend code, requests, ranking, block and report), **Messages** (private chats with accepted friends), **Status** (shown to friends for 24 hours) and **Streaks** (personal streak plus friend streaks for days in a row when both friends studied). Needs an account. |
| **Sync now** | In **Sync**, press **Sync now** to send your changes, reload newer updates from your account, refresh friends and study totals, and check for a newer app or server version. |
| **Offline sync** | **Sync → Offline sync** creates or opens a `.keystone` handoff file for USB cable, Bluetooth, AirDrop or any file transfer; downloading and restoring backups live there too. |
| **Admin panel** | **Overview & health** (versions, uptime, disk use, database, AI, backup and update status), **Accounts** (create admins, tags, usernames, roles, permissions, delete, restore), **Backups** (create, list, delete, restore), **AI config**, **Email** (sending service, test email, update emails, recent email log), **Feedback** (mark open/done, delete), **Server** (check GitHub, pull and rebuild, restart). Restore and restart use `scripts/restart.sh` to stop the server, save a pre-restore backup when needed, swap the database and start the server again; the page reloads when it answers. |
| **Delete account** | Sign out everywhere and remove synced work after typing DELETE; the account and work can be restored by signing in again within **3 days**. After 3 days they are purged. Admin-deleted accounts only return via the panel's Restore button. |

| Feature | How it works |
| --- | --- |
| **Account** | Create an account or sign in inside the app (or on the welcome page at `/`). Passwords are stored hashed (PBKDF2) on the Keystone server, and the browser gets an HttpOnly session cookie. Your work is stored in the same SQLite database (`keystone.db`), so it is safe if a device is lost. |
| **Cloud sync** | On by default. Every device signed in to the same account shows the same profile, cards, notes, tasks, RAG colours, review history, imported timetable, calendar, revision plan, Pomodoro settings and focus log, preferences and exam-practice data (attempts, mistakes, mocks, planner, Cover & Check). Changes merge per item with newest wins, including when two devices edit while offline; lists are kept as one document per item, so additions from both devices are kept. A fresh device pulls everything as soon as you sign in. |
| **Offline and reconnect** | Everything works offline and saves on the device. The sync pill shows **Offline mode**, and changes sync by themselves when you reconnect. |
| **Opt out of server storage** | Turn off **Store my work on this server** in the account tab. The server deletes the cloud copy, keeps only your name, email and password hash, and refuses further sync for that account until you turn it back on. Your work stays on the device. |
| **User backup** | **Download my backup** saves one JSON file with the workspace (including the synced timetable, calendar, revision plan, Pomodoro log and practice data), sync records and the local copies of that study data. **Restore a backup** loads it on this device and, when signed in with cloud sync on, replaces the account copy too. Older workspace-only JSON exports still restore. |
| **Offline transfer** | **Create handoff file** saves a `.keystone` file with the whole workspace. Copy it by USB cable, Bluetooth, AirDrop or a USB stick; open **Open handoff file** on the other device. Changes merge. Handoff files are not encrypted. |

You can use Keystone without an account: everything stays on the device. Create an
account later and the device's work is merged into the account. If a shared computer
holds a different account's work, signing in to another account replaces it with that
account's workspace instead of uploading one student's work into the other account.

If you are offline when changes are made, Keystone keeps working and saves everything
here. It shows **Offline mode** in the sync pill and syncs automatically when the
connection returns; AI and sync buttons also show clear offline messages.

Notes:
- Server sync stores workspace records on **your** server. Use HTTPS in public, and
  use **Offline transfer** if you do not want the server to
  hold your data, or turn off cloud sync for the account.
- Accounts keep the copy on the server safe; users can withdraw it at any time with
  one switch, and can download or restore their own backup file.
- Auto-sync pushes edits shortly after every change while the app is open.

### Email, password reset and two-factor sign-in

Email is optional and set up once by the admin: **Admin panel → Email**. For Resend, paste
a full-access API key from resend.com/api-keys, enter the sender address and the app
address, then press **Set up Resend**. The server runs `scripts/setup-resend.sh` (which
downloads the official Resend CLI into `.toolchain/resend` on Linux/macOS when Node.js is
available), checks the key with the Resend API, adds the sender domain when it is missing,
lists the DNS records to add, verifies the domain and sends a test email to the admin.
Press **Set up Resend** again after adding the DNS records to finish verification. Brevo
still uses the form fields and **Save**. All four fields are needed before emails turn on
(links in emails use the app address, and a localhost address is refused). The same
values can be given as environment variables (`KEYSTONE_EMAIL_PROVIDER`,
`KEYSTONE_EMAIL_API_KEY`, `KEYSTONE_EMAIL_FROM`, `KEYSTONE_EMAIL_FROM_NAME`,
`KEYSTONE_PUBLIC_URL`) when nothing is saved in the admin panel. Add SPF and DKIM records
for your sending domain at your email provider so messages reach the inbox. The server
health list in **Admin panel → Overview & health** shows whether the email service is
ready.

- **Student email choices** live in **Settings → Emails** and in the push & email table in
  **Settings → Notifications**. New features, revision reminders, friends & messages,
  streak updates and news & offers are all off by default. Every email has a one-click
  unsubscribe link. The server sends reminders, streak emails and release notes from a
  small background worker; password reset links and sign-in codes are sent only when
  asked for.
- **Password reset** is on the log-in screen (**Forgot password?**). Links work once and
  expire after 30 minutes. The server always gives the same reply, so nobody can check
  which addresses have an account.
- **Two-factor sign-in** is optional in **Settings → Security**. When on, a new device or a
  new network gets a 6-digit code by email. The device is remembered with an HttpOnly
  `ks_device` cookie for 12 months and skips the code on the same network. Trusted devices
  can be forgotten in Settings → Security; changing or resetting the password signs out
  other devices and forgets them.
- **What's new** (More → What's new) and the update email list new features from GitHub
  releases, with technical lines removed. A release with no student-friendly notes shows
  a short general line.
- **Email log**: the server keeps a short log of sent emails (recipient, subject, type,
  status, time and any error). The content of an email, including any one-time code or
  reset link, is deleted as soon as a send attempt finishes; log rows are deleted after
  30 days and when a deleted account is purged.
- **Testing without sending**: set `KEYSTONE_EMAIL_CAPTURE=1` to record emails in the
  outbox without a network call (the captured body stays in the local log for previews
  and tests).

## 4. Obsidian notes

Open **Notes → Obsidian vault**:

- **Connect vault folder** — two-way sync in desktop Chrome/Edge and the desktop app.
  Keystone imports newer vault edits and writes app notes to matching `.md` files.
  Before sync removes a file for a note you deleted in Keystone, it moves the file to
  the hidden **`.keystone-trash/<timestamp>/`** folder inside your vault — Keystone
  never scans hidden folders, so trashed files do not come back as notes.
  - **Preview changes** shows what the next sync would import, write and move to trash
    without touching any file.
  - Keystone remembers the folder. It syncs quietly when the app opens and when you
    return to the tab, and **Sync folder now** runs a check on demand. Use **Change
    folder** to point at a different vault, or **Disconnect** to stop syncing (your
    files stay where they are).
  - Browsers only show the folder picker and the permission prompt in a top-level
    tab. If Keystone is embedded in a preview pane, open it in a new tab first.
  - Android and iOS cannot hold a live vault folder, so that option is disabled there;
    use server sync, offline sync files or `.md` import/export on phones and tablets.
- **Pick .md files / Import a folder** — one-way import for any browser. Tags, folders,
  frontmatter, wikilinks and checklists come across; the picked files are not changed.
- **Export vault (.zip)** — download every note as Markdown with folders and
  frontmatter, ready to unzip into Obsidian.

Each file carries a small frontmatter block:

```markdown
---
title: Cells and microscopy
tags: [biology, paper-1]
updated: 2026-12-21T17:24:12Z
keystone_id: note-...
---
```

Newer edits win per note. `[[Wikilinks]]` and `#tags` are shared natively by both
apps, so backlinks, missing links and headings work in Keystone's preview.

**Background sync with the CLI** (Windows Task Scheduler, cron, launchd):

```bash
keystone vault-sync --vault ~/Vault --state ~/.keystone-vault.json \
  --code XXXX-XXXX-XXXX-XXXX
# vault-only mirror (no server):
keystone vault-sync --vault "C:\Users\you\Vault" --state "C:\Users\you\.keystone-vault.json"
```

The CLI keeps its own state file (`--state`). Without `--code` it only mirrors the
vault into that local file. With `--code` it syncs through the fixed Keystone server
(`https://keystone.ddnsfree.com`); you can also set `KEYSTONE_SYNC_CODE`.
Account workspaces are tied to the signed-in session, so the app uses **Account &
sync** for them instead. `keystone-server` is built at `target/release/keystone-server` (on Windows
`keystone-server.exe`). Example scheduled task:

```powershell
schtasks /Create /SC HOURLY /TN "Keystone Vault Sync" /TR "C:\Keystone\keystone-server.exe vault-sync --vault C:\Users\you\Vault --state C:\Users\you\.keystone-vault.json --code XXXX-XXXX-XXXX-XXXX"
```

The CLI also creates and merges offline handoff files:
`keystone bundle export --state workspace.json --out backup.keystone` and
`keystone bundle import --state workspace.json --bundle backup.keystone`.

## 5. Windows app

The Windows app lives in `apps/keystone-app` (Tauri 2). A Rust host loads the Keystone
UI bundled inside the binary, runs the Rust study engine, and exposes native Rust
commands for files. Every page, font, icon, WASM module, exam question, knowledge
organiser and revision resource is inside the installer, so the app opens and works
with no network. It is not a browser shortcut to a website.

- **Native workspace autosave** — the workspace is written atomically to
  `workspace-state.json` in the app data folder (temporary file, then rename), so a
  crash, update or WebView storage clean-up cannot lose work. The app reads it back at
  launch before any network call.
- **Fixed Keystone server** — the app has no local server and no server address field.
  Open **Account**, sign in with your email and password (or create an account), and
  the app talks only to `https://keystone.ddnsfree.com` over HTTPS. It downloads your
  profile, timetable, calendar, revision plan, Pomodoro log, practice data, notes and
  cards and syncs by default; edits made offline merge when you reconnect. App shells
  sign in with a bearer session token and the server allows the `tauri.localhost`
  origin, so this works where browser cookies cannot cross sites.
- **Desktop controls** — keyboard shortcuts (Ctrl/⌘ K and the rest) stay available on
  Windows; touch devices hide them.

**Offline:** onboarding, Smart Mix, recall, decks and cards, notes and Markdown
preview, tasks, exam sprint, timetable and calendar, exam practice, local backups,
handoff files and vault folder sync (preview and `.keystone-trash`) all work with no
network. Live account sync and hosted AI answers need the
Keystone server over HTTPS; the app shows offline mode and reconnects by itself.

```powershell
# Prerequisites: Rust, Node.js 20+, Microsoft C++ Build Tools, WebView2 (built into Windows 10/11)
# https://tauri.app/start/prerequisites/
npm run build:desktop
```

Installers land in `apps/keystone-app/src-tauri/target/release/bundle/`
(NSIS `.exe` / MSI, plus AppImage/deb on Linux or `.app`/dmg on macOS).

## 6. Android app

```bash
# Prerequisites: Android Studio (SDK + NDK), ANDROID_HOME + NDK_HOME, Java 17,
# Rust Android targets and the Tauri Android prerequisites:
# https://tauri.app/start/prerequisites/#android
npm run build:android
```

The script runs `tauri android init` the first time, re-applies the **safe-area fix**
in `MainActivity.kt` (pads the WebView for the status bar, camera cutout and keyboard
so the top bar is never behind the camera), adds the native home screen widgets, and
builds an APK under
`apps/keystone-app/src-tauri/gen/android/app/build/outputs/apk/`. Copy the new APK
into `downloads/` to offer it on the website. For development on a connected device,
run `cd apps/keystone-app && npx tauri android dev`.

The app is a Tauri 2 Rust host with the full Keystone UI and every file bundled inside
the APK. All content is available offline from the first launch: onboarding, Smart
Mix, flashcards, notes, tasks, timetable and calendar, exam practice, exam sprint,
local backups, handoff files and progress tracking.

- **Sign in and sync** — open **Account** and sign in with your email and password.
  The app always uses `https://keystone.ddnsfree.com` over HTTPS; there is no server
  address to enter. Your timetable, calendar, revision plan, Pomodoro log, practice
  data, notes and cards download to the phone and sync by default; offline edits
  merge when you reconnect. The app keeps a bearer session token, so sign-in and sync
  work from the app's WebView to the fixed server.
- **Made for a phone** — keyboard-shortcut hints, shortcut lists and palette key
  hints are hidden on touch screens and in the Android app; tap targets are larger;
  inputs use a 16 px font so Android does not zoom on focus; the safe-area fix keeps
  the top bar clear of the status bar, camera cutout and keyboard.
- **Home screen widgets** — three native widgets: **School day** (today's real lessons
  from the imported school calendar, with the current lesson marked, or “No lessons
  today” plus the next school day), **Tasks** (homework due today or overdue, with
  week chips and list names; it skips Brain dump notes) and **Calendar** (week strip
  with dots plus today's lessons, revision blocks and tasks due). Add them
  from Android's widget picker or from **Settings → Data & updates → Home screen
  widgets**. Tap a widget to open its page in the app. The web client sends a compact
  snapshot to the native shell; the widgets redraw when Keystone saves changes, at
  date/time changes, on reboot and every 30 minutes.
- **Native workspace autosave** — the workspace is written atomically to
  `workspace-state.json` in the app data folder and restored at launch, so the study
  desk is on screen without waiting for a download.
- **Limits** — the Android shell does not run a local API server, and it blocks plain
  HTTP. Accounts, sync and AI work whenever `https://keystone.ddnsfree.com` is
  reachable. Live vault folder sync is disabled on
  phones; use notes sync, handoff files or Markdown import. The Android UI is the
  shared Keystone web client inside the Rust host, while the home screen widgets are
  native Android `RemoteViews`, and startup time has not been measured on a physical
  device. Sign release
  APKs with your own keystore before sharing them (`tauri android build --apk`
  prompts for signing setup).

## 7. Updating, versions and auto-restart

Each build gets a new version (+0.01 patch): 0.1.0 → 0.1.1 → 0.1.2 and so on.
`scripts/version.mjs` writes the new version into every package file, the Rust
workspace (server and WASM core), the Tauri app config, both Cargo.lock files, the
web client fallback and `tauri.conf.json`. `scripts/build.sh` calls it once per
build; `setup.sh` does the same unless a parent script already bumped.

- **Admin page update:** push changes to GitHub, then open **Settings → Data &
  updates → Server admin** on the running server. Sign in with the server admin
  account (email `faiersvictor@gmail.com` by default, and it must exist when the
  server starts; set `KEYSTONE_ADMIN_EMAIL` in the server `.env` to use another
  account), or paste the token from
  `KEYSTONE_ADMIN_TOKEN`. Press **Check for updates**, then **Update server**. The
  server pulls `main`, backs up all accounts, rebuilds the WASM engine, web app and
  server, restarts itself and the page reloads on the new version. The log is
  `.keystone-data/update.log` and the server log is `.keystone-data/server.log`.
- **Script/server install:** `npm run update` (or `bash scripts/update.sh`). On
  On Windows run it in Git Bash (`npm run update`).
  It pulls the latest code when the folder is a git clone, backs up all accounts
  first (see the admin backup commands below), rebuilds the WASM engine, web app and
  server (it does not bump the version; versions come from GitHub commits), stops the
  old server (from `.keystone-data/keystone.pid`), starts the new build, waits for
  `/api/health` and prints the live version. You do not need to restart it by hand.
- **Home beta server:** push to `main`, then update from **Server admin** in Settings, which pulls the newest code and restarts the server by itself. Turn on **Admin → Server → Update after release** to let the server back up, rebuild and restart by itself after each push (off by default). Run `scripts\install-server-task.ps1` on Windows or
  `scripts/run-server.sh` on Linux/macOS to keep the server running and restart it
  after crashes and updates. Set `KEYSTONE_HOST=0.0.0.0` to reach it from other
  devices in the house. See [docs/RUNNING.md](docs/RUNNING.md).
- **Check the new version:** `/api/health` returns `version`. The website footer
  shows `Keystone vX.Y.Z` from `/api/downloads`. In the app, **Settings → Data &
  updates** shows the app version and server version side by side; a version
  mismatch on startup shows a notice to reload or update. **Check now** compares
  them on demand.
- **Git clone:** this folder is a clone of <https://github.com/victorfaiers/keystone>.
  `npm run update` pulls the latest code from GitHub, then rebuilds and restarts the
  server. In a folder with no `.git`, it says so and only rebuilds.
- **Docker:** `docker build -t keystone .` then recreate the container; the `/data`
  volume keeps your data.
- **Windows/Android app:** run `npm run build:desktop` or `npm run build:android`
  (each bumps the version) and install the new package over the old one. Your data
  stays in the app's native autosave file and WebView storage, and syncs from your
  server once you sign in to it in Account.
- **GitHub flow:** push every change to `main`. Servers can turn on **Update after
  release** in the admin panel to back up, rebuild and restart by themselves after a
  new release; it is off by default, and an admin can always press **Update server**
  by hand. The
  public repository is <https://github.com/victorfaiers/keystone>. The `Release Keystone` workflow
  (`.github/workflows/release.yml`) sets the version from the pushed tag, builds the
  website + server, the Windows installer and the Android APK, and publishes them on
  the repository's Releases page. Push a tag such as
  `git tag v0.1.4 && git push origin v0.1.4`. The welcome page reads the latest
  release through `/api/downloads` (repository from `KEYSTONE_GITHUB_REPO`), so the
  Android and Windows cards always link to the newest published builds.
- **Start all services:** `npm start` starts the server (website + web app + account
  API + SQLite + social API + AI proxy). AI settings come from `ai.config.json`. When
  that file is missing and nothing answers on `OMNIROUTE_BASE_URL`, it starts a local
  Omniroute helper with `npx omniroute`. `npm start -- --no-ai` starts the server
  only. Details: [docs/RUNNING.md](docs/RUNNING.md).

Your data is never deleted by an update: server workspaces live in `.keystone-data/`
(or the Docker volume), device workspaces in the browser/app storage, and vault notes
in your own Obsidian folder. Use **Settings → Data & updates → Download my backup**
or **On-device backups → Back up now** before big changes.

### Backups for the whole server (admin)

Every account, session and synced workspace lives in `.keystone-data/keystone.db`.
Keystone keeps automatic daily backups in `.keystone-data/backups/auto-YYYYMMDD-HHMMSS.db`
(newest 12) and makes one before each `npm run update` rebuild. (The first update
from a build older than 0.1.8 uses the old binary, which has no `backup` command yet,
so it only prints a warning.)

```bash
npm run backup                               # backup now -> .keystone-data/backups/keystone-backup-<time>.db
npm run restore -- --from <backup file>      # stop Keystone first (Ctrl+C), then restore
npm run set-password -- --email <email>      # give an account a new password (safe while running)
```

- Backups are safe while the server runs (SQLite `VACUUM INTO` snapshot).
- Restore checks the file, saves the current database first as
  `backups/pre-restore-<time>.db`, then puts the backup in place. Start Keystone
  again with `npm start`.
- If the server is still running, restore stops with a message. `--force` overrides
  the PID check only after you have stopped the server.
- You can also run the binary directly: `target/release/keystone-server backup --out my-backup.db`
  and `target/release/keystone-server restore --from my-backup.db`.
- Use these if an update or bug damages accounts or workspaces. Users can also keep
  their own backup file from **Account → Download my backup**.

## 8. Tests and checks

```bash
npm test          # cargo test --workspace + web typecheck + content check + web production build + browser tests (when Playwright is installed)
```

The study content has its own check, `npm run check:content`. It fails if an id is
duplicated, a mark scheme does not add up to the question's marks, a practice paper
has no questions, a subject has no official past-paper link, a timetable subject has
no RAG sheet, or the AI tutor's retrieval probes find no organiser (for example a
Maths query, a Spanish grammar query or an RS quote). It also prints a per-subject
count of RAG rows, organisers and questions; it also checks that every option subject
has a RAG sheet, an organiser for every topic, practice questions for every paper and
official paper link. Current total: 49 subjects, 1,645 RAG rows, 290 topics, 307 knowledge organisers and 441 practice questions (38 option subjects).

The Rust test suite covers curriculum, scheduling, notes, vault sync including trash
backup, sync/CRDT, RAG marks, AI parsing, knowledge context and crypto, plus server
API integration tests (health, sync merge, workspace isolation, the AI proxy
contract, `ai.config.json` presets and live reload, error handling and the key-scope
guard), server backup/restore tests, and website tests (welcome page, `/app/`,
`/downloads` listing, APK download, accounts, cloud sync opt-out and account backup
restore). The web client calls the real Rust core through WebAssembly.

**Automated browser tests:** `scripts/e2e-browser.mjs` drives the app on `/app/` in headless Chromium against a running server. It checks onboarding, the focus trap, backups, exam sprint, offline mode with a service-worker reload, streaming AI answers with Cancel (when the server has an AI key), creating an account, signing in on a second device and merging both, offline reconnect, downloading and restoring a backup, opting out of cloud storage, and the study desk: the 11 default timetable subjects (565 subtopics across 80 topics, with Paper 1 and Paper 2 for the sciences), RAG rating and filters, the RAG-to-practice and RAG-to-organiser links, the 80 default knowledge organisers with search and actions, every default past-paper subject and paper tab (171 questions), a complete self-marked practice set, the Calendar with a generated school `.ics` import (lessons shown, school weeks, holiday weeks, non-overlapping 20-minute revision blocks, linking a block to a subtopic and the settings switch) and the Pomodoro timer. It also checks the redesigned flow: the vault subject rail, note creation in a subject folder, live Markdown block rendering and the source toggle, the subject page tabs (with Combined Science science sheets), and a revision task with a subtopic that starts the timer on the subtopic page, writes its note and adds a flashcard to the subject deck. Any failed check, mismatch or uncaught page error makes the script exit with code 1.

It needs Playwright, which is not bundled with the app:

```bash
npm install --no-save --no-package-lock playwright
npx playwright install --with-deps chromium
npm run test:e2e
```

`npm test` runs the browser checks automatically when Playwright is installed and starts its own temporary server; set `KEYSTONE_REQUIRE_E2E=1` to make a missing Playwright install fail instead of skip. The `Release Keystone` workflow (`.github/workflows/release.yml`) installs Chromium and runs the same checks on every build. Set `KEYSTONE_URL` to test another address. Every run creates throw-away accounts and workspaces.

## 9. Project layout

```
crates/keystone-core      Pure-Rust study engine (no platform dependencies)
crates/keystone-wasm      JSON-command bridge that runs the core in the browser
crates/keystone-server    Website, accounts and sync settings (SQLite), backups, sync API, social API, AI proxy (ai.config.json), downloads, CLI (binary: keystone)
web/                      Welcome website (landing.html) + web client (TypeScript + Vite) and PWA assets
downloads/                App builds offered on the welcome page (Android .apk, Windows .exe/.msi)
.github/workflows/        Release workflow: website + server, Windows installer, Android APK
apps/keystone-app/        Tauri 2 shell for Windows and Android
scripts/                  setup, dev, build, start, test, update, desktop and Android builds
Dockerfile                Self-hosted server + web image
fixtures/                 Small sample .md and TSV files for trying imports
```

## 10. Offline mode, PWA and backups

Keystone is offline-first on all three platforms:

- **Web / installable PWA:** the production build writes `sw.js` with the exact list
  of built files (HTML, JS, CSS, WASM, fonts, icons, manifest). The service worker
  pre-caches them, serves pages network-first with the cached shell as fallback, and
  serves static files cache-first. After one online visit you can install Keystone
  from Chrome/Edge (address bar install icon or browser menu → Install app) and open
  it with no connection. Updates are picked up on the next online visit; **Settings →
  Data & updates → Check offline files** asks the browser to check for a newer copy.
- **Windows and Android apps:** every file is already inside the app bundle, so there
  is no cache to warm up. The web client skips service-worker registration inside the
  Tauri shell.
- **What still works offline:** onboarding and profile, Smart Mix, recall and decks,
  cards and cloze, notes and Markdown preview, wikilinks, tasks, timetable and
  calendar, exam practice, built-in study music, exam sprint, local backups, handoff
  files, and vault sync on Windows/browsers with a saved folder.
- **What needs a connection:** AI tutor, AI card generation, AI explanations, server
  sync. While offline these show friendly messages, skip network calls and
  switch back on when the `online` event fires; server sync then pushes local edits
  and pulls remote ones automatically.
- **On-device backups:** **Settings → Data & updates → On-device backups** keeps the
  newest four snapshots in this browser or app (localStorage). Keystone saves one
  automatically at most once a day and before a reset, workspace-file restore or clean
  join. Restore puts that snapshot back on this device only; other devices are
  untouched until you sync. For a file you can move between devices use **Export
  workspace** or a `.keystone` handoff file.

## 11. Good to know

- **Anki import/export** uses tab-separated text (`.tsv`/`.txt`); `.apkg` bundles are
  not read. Cloze cards use `{{c1::answer}}` and are exported with `#html:true`.
- **Bluetooth / cable transfer** means moving the `.keystone` handoff file with your
  device's normal file sharing. The app does not drive Bluetooth radios itself.
- **Server security**: the website and app have accounts and login, and account
  passwords are stored only as PBKDF2 hashes. Cloud sync uses the signed-in session
  cookie and workspace records are
  stored as plain JSON in the SQLite database, so whoever runs the server can read
  them unless the account turns off cloud storage. Run a public server behind HTTPS
  with a firewall or reverse proxy, and use **Offline
  transfer** or cloud-sync opt-out if the server must not hold the data. The AI proxy
  uses only the server's `ai.config.json`: browser requests cannot change the key,
  base URL or model.
- **Native builds**: the Windows and Android shells share the web client and talk to
  the same Rust engine and API. Build them on a machine with the matching toolchains
  (Windows build tools/WebView2, or Android Studio SDK/NDK); a Linux machine cannot
  produce Windows or Android packages without those SDKs.
- **Curriculum**: Keystone lists the national GCSE and Cambridge National catalogue
  for planning. Always check your school's options booklet for the exact board and
  tier you are entered for.
- **AI output** can be wrong. Generated cards are shown for review before you add
  them; the AI proxy only forwards requests and does not store prompts or answers.
- **Backups**: **Account → Download my backup** saves the workspace, sync
  records and device data (calendar, revision plan, Pomodoro, paper results) in one
  file; **Restore a backup** loads it again. Offline handoff files move work between
  devices. On the server, `npm run backup` and `npm run restore` copy or restore
  every account at once (section 7). Obsidian vaults are ordinary folders, so any
  backup tool works on them.

## 12. Website, accounts, downloads and GitHub releases

**One command:** `npm start` (after `npm run setup` once) starts the website, the web
server and the SQLite database together. Open `http://localhost:3000`.

| Route | What it serves |
| --- | --- |
| `/` | Public welcome page (`web/landing.html`): features, subjects, download cards, sign in / create account |
| `/app/` | The full Keystone web app. After sign-in it opens here with everything in one place |
| `/terms.html`, `/privacy.html`, `/eula.html` | Public Terms and Conditions, Privacy Policy and End User Licence Agreement |
| `/downloads/<file>` | Files from `downloads/` (Android `.apk`, Windows `.exe`/`.msi`) |
| `/api/downloads` | JSON list of the latest GitHub Release builds plus local files in `downloads/` |
| `/api/auth/register`, `/api/auth/login`, `/api/auth/logout`, `/api/auth/me` | Account API (PBKDF2-SHA256 password hashes with 210,000 rounds, HttpOnly `ks_session` cookie kept up to a year, optional two-factor sign-in on new devices, password reset by email) |
| `/api/sync`, `/api/ai/*`, `/api/health` | Sync, AI proxy and health |

**Accounts and sync:** each account gets a sync code (four groups of four characters).
When you sign in on the website, Keystone reads `/api/auth/me` and connects the
browser to that code's workspace automatically, so a school PC, your phone and your
laptop share the same RAG colours, cards, notes, tasks and exam board preferences.
Focus log, exam attempts, mistakes, mocks, custom papers and Cover & Check records
stay on each device and are included in a full backup. If you use
the app without signing in, everything stays on the device as before. On a shared
school computer, sign out from the **More** menu on a phone or the menu button in the
top bar on a computer. Keystone sends the last changes to
the account first, then removes that student's copy (workspace, local backups, paper
results and timer history) from the browser and returns to the welcome page. If the
last sync cannot run (offline), the copy stays on the device, is marked as belonging
to a signed-out account, and the next account that signs in there starts clean. The
same rule protects a shared computer when another account signs in: the account's
synced work replaces the old local copy instead of merging with it.

**Downloads:** the welcome page Android and Windows cards show the files from the
**latest GitHub Release** of <https://github.com/victorfaiers/keystone/releases>. The
server asks GitHub for the latest release through `/api/downloads` (repository from
`KEYSTONE_GITHUB_REPO` in `.env`, default `victorfaiers/keystone`). The cards always
link straight to the newest published APK and Windows installer on GitHub, and the
"All versions" link opens the full Releases page. GitHub release builds win over
local copies; if GitHub has no build for a platform or cannot be reached, the cards
fall back to files in `downloads/` (any `.apk`, `.exe` or `.msi` placed there). Local builds with
`npm run build:android` copy the APK to
`downloads/Keystone-<version>-android.apk`; `npm run build:desktop` writes the NSIS
installer under `apps/keystone-app/src-tauri/target/release/bundle/`.

**Publishing a new version:**

1. `git add`, `git commit` and `git push` your changes to `main`.
2. On the computer running Keystone: `npm run update`. It runs `git pull --ff-only`,
   bumps the version, rebuilds WASM, web app and server, restarts the server and
   checks the live version. (In a folder without `.git`, it rebuilds only.)
3. Publish the Windows and Android builds for everyone:
   `git tag v0.1.4 && git push origin v0.1.4`. The **Release Keystone** workflow sets
   the version from the tag, runs the tests, builds the website + server archive, the
   Windows installer and a signed Android APK, and attaches them to the GitHub
   Release. The download cards on the website show that release within moments (the
   server checks GitHub on each visit to `/api/downloads`). The workflow can also be
   run by hand from the Actions tab (artifacts only). Add repository secrets
   `KEYSTONE_KEYSTORE_BASE64`, `KEYSTONE_KEYSTORE_PASSWORD` and
   `KEYSTONE_KEY_PASSWORD` to sign APKs with a keystore you keep; otherwise the
   workflow signs with a throwaway key.

**Study content:** RAG sheets, knowledge organisers, past-paper questions, study
techniques and exam-board details are bundled content files under
`web/src/data/`. Core subjects live in `rag.ts`, `rag-more.ts`, `ko*.ts`
and `papers*.ts`. Option subjects are built from compact specs in
`option-languages.ts`, `option-humanities.ts`, `option-enterprise.ts`,
`option-arts.ts`, `option-performance-tech.ts` and `option-sport-nats.ts` using the
builder in `optionKit.ts`; `optionSubjects.ts` collects them. Add a new option by
adding an `OptionSubjectSpec` to one of those files, then run
`npm run check:content` and rebuild. Exam board and specification strings appear on
each subject's RAG sheet and in the Knowledge → Exam boards tab.

## 13. Licence and ownership

Keystone is proprietary software. It is **not** open source. Copyright © 2026-2027
Victor Faiers. All rights reserved.

- The full licence is in [LICENSE](LICENSE). It covers the source code, the Rust
  engine and server, the web app, the Windows and Android apps, the website, the
  designs, the icons and the built-in revision content.
- The rules for using Keystone are in the [End User Licence Agreement](web/eula.html)
  (served at `/eula.html`) and the [Terms and Conditions](web/terms.html). Paid plans
  are covered in sections 5–8 of the EULA.
- Third-party libraries, fonts and tools keep their own licences. See
  [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md). yt-dlp and ffmpeg are separate
  tools and are not part of Keystone.
- The repository is public so people can read the code and report problems. Being
  able to view the code does not give anyone a right to copy, reuse or redistribute
  it.
