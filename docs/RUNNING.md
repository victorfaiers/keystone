# Running Keystone: server, website, AI and updates

This guide explains how to build, start, update and check every part of Keystone
on your own computer or a server. Keystone has no school-specific settings; the
same build works for any school.

## 1. What runs

| Service | What it does | Default address |
| --- | --- | --- |
| Keystone server (`keystone serve`) | Serves the public website (`/`), the web app (`/app/`), download files, accounts, cloud sync, backups, the P2P relay and the AI proxy | `http://localhost:3000` |
| AI provider (optional) | Any OpenAI-compatible endpoint set in `ai.config.json` (Omniroute, OpenAI, OpenRouter, Groq, Gemini, DeepSeek, Mistral, xAI, Ollama…) for the AI tutor, card generator and explanations | `http://localhost:20128/v1` when using local Omniroute |
| Web app (PWA) | Works offline in the browser after the first visit; syncs with the account when online | `/app/` |

The website, web app, account system, cloud sync, backups and AI proxy are all
hosted by one Keystone process with one SQLite database (`keystone.db`). AI needs
one optional provider, set once on the server in `ai.config.json` (or the older
`OMNIROUTE_*` variables in `.env`). Everything except AI works without it.

## 2. First-time setup

Requirements: **Node.js 20+** and **Rust**. On Windows run these commands in
Git Bash.

```bash
# Only if Rust is not installed: installs Rust inside .toolchain/ (no admin rights)
bash scripts/install-rust.sh

npm run setup        # installs web packages, builds WASM engine, web app and release server
```

`scripts/setup.sh` creates `.env` from `.env.example` when missing. Edit `.env`
to change the port, data folder or downloads folder. For AI, copy the example
config and add your key:

```bash
cp ai.config.json.example ai.config.json   # edit provider, base_url, api_key, model
```

## 3. Start everything

```bash
npm start              # or: bash scripts/start.sh
npm start -- --no-ai   # server only, without trying to start Omniroute
```

`scripts/start.sh`:

1. Checks that the build exists.
2. If `ai.config.json` exists, AI comes from it and no helper is started. Otherwise
   it checks whether an AI endpoint already answers on `OMNIROUTE_BASE_URL`; if not,
   it starts `npx --yes omniroute` in the background and logs it to
   `.keystone-data/omniroute.log`.
3. Starts the Keystone server in the foreground. Press Ctrl+C to stop it (the
   helper it started is stopped too). On start the server prints the AI provider,
   model and whether a key is configured, and makes a daily database backup.
4. If Keystone is already running on the port, it tells you and exits instead of
   failing with a port error.

Open the website at `http://localhost:3000`, the app at
`http://localhost:3000/app/`, and the server health check at
`http://localhost:3000/api/health`.

### Beta server on a house computer (LAN)

Run the server on a separate computer in the house and use it from every device:

1. Clone the project on that computer: `git clone https://github.com/victorfaiers/keystone`,
   then run `npm run setup` in the clone (needs Node.js 20+ and Rust).
2. In `.env` set `KEYSTONE_HOST=0.0.0.0`, `KEYSTONE_PORT=3000` and a long random
   `KEYSTONE_ADMIN_TOKEN`. The admin account `faiersvictor@gmail.com` works without a
   token; it must exist when the server starts (register it, then restart the server
   once). Set `KEYSTONE_ADMIN_EMAIL` to use another account. Set `KEYSTONE_APP_DIR` to
   the clone folder if the server does not start in it.
3. Start it with the runner, which keeps it running and pauses during updates:
   - Windows: `powershell -ExecutionPolicy Bypass -File scripts\install-server-task.ps1`
     (starts at logon, hidden). If Windows refuses the scheduled task, the script
     adds a Startup folder shortcut that runs the same runner at logon.
   - Linux / macOS: `bash scripts/run-server.sh` at boot (for example a systemd
     unit with `Restart=always`).
4. Allow the server port in the server computer's firewall (3000 by default; 3001
   in the example below). Other devices open `http://<server-ip>:<port>` (for example
   `http://192.168.1.118:3001`). Enter that
   address in Account in the Windows and Android apps. The Android app uses
   `http://192.168.1.118:3001` by default and accepts plain `http://` addresses on
   the home network.
5. Update the server from **Settings → Data & updates → Server admin** (signed in
   as the admin account, or with the admin token), or run `npm run update` on the
   server.

Accounts, sessions and synced work live only in the server's `.keystone-data/` folder.
Back it up with `npm run backup`.

**AI, once for everyone:** put `ai.config.json` in the project folder (next to
`npm start`). Users never enter a key or URL; everyone who signs in gets the AI
tutor, card generator and explanations. Example:

```json
{
  "provider": "openrouter",
  "base_url": "https://openrouter.ai/api/v1",
  "api_key": "your-key",
  "model": "openai/gpt-4o-mini"
}
```

Supported providers: `omniroute`, `openai`, `openrouter`, `groq`, `gemini`,
`deepseek`, `mistral`, `xai`, `ollama`, or any name with your own `base_url`. Known
providers fill in a default URL and model. The server reloads the file when it
changes (no restart needed). If the file is missing, `OMNIROUTE_BASE_URL` and
`OMNIROUTE_API_KEY` in `.env` are used instead. Check **Settings → AI → Test AI
connection** in the app, or `curl http://localhost:3000/api/health`.

## 4. Version system

Every build gets a new patch version: **+0.01** per build.

```
0.1.0 -> 0.1.1 -> 0.1.2 -> 0.1.3 ...
```

`scripts/version.mjs` is the single tool that changes the version:

```bash
node scripts/version.mjs --show        # print the current version
node scripts/version.mjs --bump        # +0.01, writes every file
node scripts/version.mjs --set 0.2.0   # set an exact version (release tags)
node scripts/version.mjs --sync        # copy package.json version to every file
```

Files kept in sync: `package.json`, `web/package.json`,
`apps/keystone-app/package.json`, `Cargo.toml` (workspace version),
`apps/keystone-app/src-tauri/Cargo.toml`, `apps/keystone-app/src-tauri/tauri.conf.json`,
`Cargo.lock` (keystone-core, keystone-server, keystone-wasm),
`apps/keystone-app/src-tauri/Cargo.lock` and the fallback in `web/src/app.ts`.

Every build script bumps once:

| Command | What it does |
| --- | --- |
| `npm run build` (`scripts/build.sh`) | bumps version, rebuilds WASM, web app and release server |
| `npm run setup` (`scripts/setup.sh`) | bumps version, same build |
| `npm run build:desktop` | bumps version, builds Windows installer |
| `npm run build:android` | bumps version, builds APK and copies it to `downloads/Keystone-<version>-android.apk` |
| `npm run update` | pulls `main`, rebuilds (no bump), restarts server |

When you release new code, bump the version, commit it and push it to GitHub. The
server update scripts pull that commit and do not bump the version, so the checkout
stays clean for the next pull.

Set `KEYSTONE_SKIP_VERSION_BUMP=1` to rebuild without a bump. Set
`KEYSTONE_NO_BUMP=1` with `npm run build` for the same effect.

**Where to see the version:**

- `GET /api/health` returns `{"status":"ok","version":"0.1.1",...}`.
- The website footer shows `Keystone vX.Y.Z` from `/api/downloads`.
- The app's **Settings → Data & updates** shows the app version (WASM engine) and
  the server version side by side, plus a **Check now** button.
- When the app and server versions differ at startup, the app shows a notice:
  reload the page for a newer server, or update the server if it is older.
- `keystone --version` prints the CLI/server version.

## 5. Update and restart the server

The server follows `main` on GitHub. Push your changes to GitHub first; the server
pulls that code. The update scripts do not bump the version, so the checkout stays
clean for the next pull.

### From the admin page (easiest)

1. Sign in with the server admin account (email `faiersvictor@gmail.com` by default,
   set by `KEYSTONE_ADMIN_EMAIL`; the account must exist when the server starts), or
   put a long random `KEYSTONE_ADMIN_TOKEN` in `.env` on the server and restart it once.
2. On any device that can reach the server, open **Settings → Data & updates → Server admin**.
3. Press **Check for updates** (the admin account needs no token; otherwise paste the
   token). The card shows the server version, the newest GitHub commit and version,
   and any local changes that block an update.
4. Press **Update server** and confirm. The server answers first, then the detached
   update script:
   1. waits a moment for the reply, pauses the background runner
      (`target/keystone-update.lock`), stops the old server and waits for the port;
   2. pulls `main` from GitHub (`git merge --ff-only`); it refuses to run when the
      folder has local changes;
   3. backs up all accounts (`keystone backup`);
   4. rebuilds the WASM engine, website, web app and release server;
   5. starts the new server, waits for `/api/health`, checks the version and writes
      the log to `.keystone-data/update.log`.
5. The page polls `/api/health`; when the version changes it reloads by itself. On a
   failure, the card shows the last lines of `update.log`.

The server computer needs Node.js, Rust and Git (plus Git Bash on Windows) to rebuild.
A typed admin token is stored only in that browser's local storage; press **Forget
token** on shared devices. The admin account needs no stored token. If GitHub or the rebuild fails, the script starts the existing
server binary again so the site comes back on the old version.

### From a terminal on the server

```bash
npm run update                      # Git Bash / macOS / Linux
bash scripts/update.sh --check      # only show if GitHub has a newer commit
```

On Windows, run the same commands in Git Bash. The server finds Git Bash
automatically at `C:\Program Files\Git\bin\bash.exe`; set `KEYSTONE_BASH` if yours is
somewhere else.

Both scripts pull, back up, stop the old server from `.keystone-data/keystone.pid`,
rebuild without a version bump, start the new binary (log:
`.keystone-data/server.log`), wait for `/api/health` and check the live version. If
another Keystone server still answers on the port, they stop with a message instead
of mixing versions. In a folder with no `.git`, they print that there is nothing to
pull and rebuild the folder instead.

### Keep it running

- Windows: `powershell -ExecutionPolicy Bypass -File scripts\install-server-task.ps1`
  registers the `KeystoneServer` scheduled task at logon and runs
  `scripts\run-server.ps1`. If the task cannot be created, it adds a Startup
  folder shortcut (`Keystone Server.lnk`) for the same runner. The runner
  restarts the server if it stops and waits while `target\keystone-update.lock` exists.
- Linux / macOS: run `scripts/run-server.sh` at boot (for example a systemd unit
  with `Restart=always`). It restarts the server and waits during an update the same way.
- Without a runner, start the server with `npm start`; the update scripts still stop
  it by PID and start the new build.

After the update, reload the website and app in the browser. If the web app was
installed as a PWA, the service worker picks up the new files on the next online
visit; **Settings → Data & updates → Check offline files** forces a check.

## 6. GitHub and the release workflow

The project is public at <https://github.com/victorfaiers/keystone>. This folder is a
clone of that repository. Push every change to `main` (bump the version in the same
commit) so a server running the admin update or `npm run update` can pull it. Tags
publish the Windows installer and Android APK.

1. **Publish new Windows and Android builds:** push a version tag, for example
   `git tag v0.1.4 && git push origin v0.1.4`. The `Release Keystone` workflow
   (`.github/workflows/release.yml`) sets the version from the tag
   (`scripts/version.mjs --set 0.1.4`), runs the Rust tests, content check and browser
   tests, builds the website + server archive, the Windows installer and the Android
   APK, and publishes them on the GitHub Releases page for that tag.
2. **The download page updates itself:** `/api/downloads` asks GitHub for the latest
   release of `KEYSTONE_GITHUB_REPO` (default `victorfaiers/keystone`) and lists its
   Android and Windows files. The welcome page cards link straight to those GitHub
   release files (downloads come from GitHub, not from a local copy), and local
   files in `downloads/` are only a fallback. No file copies are needed after a
   release. The server caches this answer for 2 minutes (failed lookups retry after
   1 minute) to stay well below GitHub's API rate limit.
3. **Optional:** add `KEYSTONE_KEYSTORE_BASE64`, `KEYSTONE_KEYSTORE_PASSWORD` and
   `KEYSTONE_KEY_PASSWORD` repository secrets to sign APKs with your own key; without
   them the workflow signs with a temporary key. Set `KEYSTONE_GITHUB_TOKEN` for a
   private repository or a higher GitHub API rate limit.

For a manual update without git, run `npm run update` in the folder: it skips the
pull, bumps the version, rebuilds and restarts the server. With git, it pulls first.
If GitHub cannot be reached, the download page falls back to files in `downloads/`.

## 7. Environment settings (`.env`)

| Variable | Default | Purpose |
| --- | --- | --- |
| `KEYSTONE_PORT` | `3000` | Port for the website, app and API |
| `KEYSTONE_HOST` | `0.0.0.0` | Interface the server binds to |
| `KEYSTONE_DATA_DIR` | `.keystone-data` | SQLite database, PID file and server log |
| `KEYSTONE_WEB_DIR` | `web/dist` | Built website and web app |
| `KEYSTONE_DOWNLOADS_DIR` | `downloads` | Local build files offered as a fallback |
| `KEYSTONE_GITHUB_REPO` | `victorfaiers/keystone` | Repository whose latest release supplies the download cards |
| `KEYSTONE_GITHUB_TOKEN` | empty | Token for a private repository or higher GitHub API limits |
| `KEYSTONE_RELEASES_URL` | empty | Overrides the Releases link (default: the repository's Releases page) |
| `KEYSTONE_AI_CONFIG` | `ai.config.json` | Path to the AI provider config file |
| `KEYSTONE_CORS_ORIGINS` | empty | Extra browser origins allowed to call the API (comma-separated), for a web client hosted on another origin. The Windows and Android app origins are always allowed |
| `KEYSTONE_ADMIN_EMAIL` | `faiersvictor@gmail.com` | Email of the account that can use **Settings → Data & updates → Server admin** without a token. The account must exist when the server starts, so a new registration cannot claim it. Use `off` to turn the account off |
| `KEYSTONE_ADMIN_TOKEN` | empty | Extra secret token for **Settings → Data & updates → Server admin**. Use a long random value and keep it secret. Empty turns the token off |
| `KEYSTONE_APP_DIR` | `.` | Project folder (git checkout) that the admin update pulls and rebuilds |
| `OMNIROUTE_BASE_URL` | `http://localhost:20128/v1` | Fallback AI endpoint root when `ai.config.json` is missing |
| `OMNIROUTE_API_KEY` | empty | Fallback server-wide AI key |
| `OMNIROUTE_MODEL` | `auto` | Fallback model name |
| `OMNIROUTE_TIMEOUT_SECONDS` | `60` | Fallback AI request timeout |
| `KEYSTONE_YTDLP` | empty | Path to a `yt-dlp` program for the built-in video downloader (optional; the downloader also checks `.keystone-data/bin/` and `PATH`) |
| `KEYSTONE_YTDLP_COOKIES` | empty | Path to a YouTube `cookies.txt` file (Netscape format) for servers where YouTube asks “confirm you are not a bot” (common on cloud/VPN IPs) |
| `KEYSTONE_FFMPEG` | empty | Path to `ffmpeg` for merging 720p video + audio (optional; without it the downloader saves the best ready-made MP4, usually 360p) |

Never commit `.env` or `ai.config.json`: they contain your AI key. Both are listed
in `.gitignore`.

## 8. Updating the Windows and Android apps

```bash
npm run build:desktop    # bumps version, needs Rust + Tauri desktop prerequisites
npm run build:android    # bumps version, needs Android SDK/NDK + Java 17 + Rust Android targets
```

The Android script copies the new APK to
`downloads/Keystone-<version>-android.apk` for local use. The Windows installer is
written under `apps/keystone-app/src-tauri/target/release/bundle/`. To publish new
builds to everyone, commit your changes and push a version tag such as
`git tag v0.1.4 && git push origin v0.1.4`; the release workflow builds both packages
and the website shows them from GitHub Releases automatically. Local files stay
available when GitHub cannot be reached.

## 9. Checks

```bash
npm run check:content     # RAG, knowledge organiser, question and link checks
npm run typecheck         # TypeScript check for the web client
npm test                  # Rust tests, typecheck, content check, web build and browser tests (when Playwright is installed)
```

The browser tests (`scripts/e2e-browser.mjs`) start their own temporary server
when a server binary exists. Install Playwright with
`npm install --no-save --no-package-lock playwright` and
`npx playwright install chromium`.

## 10. Study content and exam boards

- Core subjects: `web/src/data/rag.ts`, `rag-more.ts`, `ko*.ts`,
  `papers*.ts`, `paperSubjects.ts`.
- Option subjects (37): compact specs in `option-languages.ts`,
  `option-humanities.ts`, `option-enterprise.ts`, `option-arts.ts`,
  `option-performance-tech.ts` and `option-sport-nats.ts`, expanded by
  `optionKit.ts` and collected in `optionSubjects.ts`.
- Every subject records its exam board and specification (AQA, Edexcel, OCR or
  Eduqas) on its RAG sheet; the Knowledge → Exam boards tab lists them for the
  student's profile subjects.
- The school timetable is not bundled. Students import their own school calendar
  (`.ics`) in Settings → Timetable; the imported events and the revision plan are
  stored in this browser's local storage (`keystone.calendar.v1` and
  `keystone.revision.v1`), not in the cloud workspace. They are included in the
  user's **Download my backup** file.
- Current content totals: 48 subjects, 1,610 RAG subtopics, 283 topics, 300
  knowledge organisers (99 of them with designed full-page sheets and diagrams),
  433 practice questions, 56 official paper links, 20 Grade 9 model answers and
  107 curated YouTube videos/playlists.
- Full-page sheets: `web/src/data/ko-sheets-*.ts` hold the designed sheet for the
  existing organisers; `ko-history-extra.ts` and `ko-core-extra.ts` hold the new
  exam-skills and Grade 9 toolkit organisers. Each sheet has sections, key terms,
  a visual, examiner phrases, common mistakes, sources and links to model answers.
  Students can open any organiser as a printable sheet, edit it (changes stay on
  their device in `localStorage` under `keystone.ko.edits.v1`), make flashcards,
  export an Obsidian note to the Vault or as `.md`, use Cover & Check and use the
  in-sheet AI helper (explain, answer plan, mark my recall).
- Grade 9 model answers: `web/src/data/answers-history.ts` and
  `answers-core.ts`. Every answer is original, written to the exam board mark
  scheme, and states its provenance, why it is Grade 9, why it is not generic AI
  text, and links to real exemplar answers published online.
- Starter flashcards: new accounts get the expanded built-in packs from
  `crates/keystone-core/src/starter.rs` (rebuild the WASM engine after editing:
  `bash scripts/setup.sh`). Existing accounts can add cards from any organiser
  sheet with **Make flashcards**.
- To add or edit a subject: change the data file, run
  `npm run check:content`, then `npm run build` or `npm start`.

### Video library and built-in downloader

- Videos: `web/src/data/videos.ts` and `videos-extra.ts`. Each entry links to a
  real YouTube video or playlist; only videos whose watch URL was verified are
  included.
- Downloader: **Videos → Video downloader (lite)**. Server routes live in
  `crates/keystone-server/src/video.rs`: `GET /api/video/status`,
  `POST /api/video/setup` and `POST /api/video/download`.
- First use: press **Set up downloader**. The server downloads the official
  `yt-dlp` program into `.keystone-data/bin/` (about 30 MB, needs internet on the
  server). With `ffmpeg` on the server it merges up to 720p video with sound;
  without `ffmpeg` it saves the best ready-made MP4 (usually 360p with sound).
  Two downloads can run at once; each download streams one MP4 back to the app.
- Only YouTube video links are accepted (watch, youtu.be, shorts links).
  Playlists and other sites are rejected with a clear message. Playlists open
  on YouTube instead.
- If YouTube replies “Sign in to confirm you’re not a bot” (common on cloud or
  VPN servers, not usually on a home connection), save a `cookies.txt` file on
  the server and set `KEYSTONE_YTDLP_COOKIES` to its path, then restart the
  server.

## 11. Troubleshooting

| Problem | Fix |
| --- | --- |
| `cargo` not found | Run `bash scripts/install-rust.sh`, then open a new terminal or let `setup.sh` use `.toolchain/cargo/bin` |
| Port 3000 already in use | Set another `KEYSTONE_PORT` in `.env`, or stop the old server with the PID in `.keystone-data/keystone.pid` |
| `The website and web app are not built yet` | Run `npm run setup` |
| Server did not answer after update | Read `.keystone-data/server.log`, then run `npm start` |
| AI says it is not set up | Add `ai.config.json` with `api_key` and `base_url` (see section 3), or set `OMNIROUTE_API_KEY` in `.env`. The server prints a warning if the file is not valid JSON |
| Sync says cloud sync is off | The account turned off **Store my work on this server**. Turn it on again in **Account** |
| Forgot a password | On the server run `npm run set-password -- --email <email>` and type a new password with at least 8 characters. The server keeps running and all old sessions of the account are signed out |
| Bad account data after an update | Restore the server database from `.keystone-data/backups/` with `npm run restore -- --from <file>` (stop the server first) |
| Version did not change | Run `node scripts/version.mjs --show`; local builds bump only when `KEYSTONE_SKIP_VERSION_BUMP` is not `1`. Server updates take the version from the GitHub commit |
| Admin update says "not a git checkout" | Run the server from the git clone, or set `KEYSTONE_APP_DIR` to the clone folder |
| Admin update says the folder has local changes | On the server run `git status`, clean or reset the changes, then press **Check for updates** again |
| Admin update failed and the page did not reload | Read `.keystone-data/update.log`, fix the error, then run `npm run update` on the server |

## 12. Backups for the whole server

Every account, session and synced workspace lives in one SQLite file:
`.keystone-data/keystone.db` (or the Docker `/data` volume).

- **Automatic:** the server makes one daily backup before it opens the database:
  `.keystone-data/backups/auto-YYYYMMDD-HHMMSS.db` (newest 12 kept).
- **Before an update:** `npm run update` and the admin **Update server** button run a backup before
  rebuilding and report the file path. If the backup fails, the update continues with
  a warning. (The first update from a build older than 0.1.8 uses the old binary,
  which has no `backup` command yet, so it only prints the warning.)
- **Manual backup (safe while running):** `npm run backup` writes
  `.keystone-data/backups/keystone-backup-<time>.db`. Use `--out <file>` for another
  place: `bash scripts/backup.sh --out D:/backups/keystone.db`.
- **Restore:** stop Keystone (Ctrl+C), then `npm run restore -- --from <file>`. The
  command checks the file is a healthy Keystone database, saves the current database
  as `backups/pre-restore-<time>.db`, replaces `keystone.db`, and asks you to run
  `npm start` again. If the PID file still exists, it stops with a message; pass
  `--force` only after you have stopped the server yourself.
- **Reset a password:** on the server run `npm run set-password -- --email <email>`. Type a new password with at least 8 characters when asked (it is not shown on a Unix terminal, and you type it twice), or pass it with `--password <password>` (this stays in the shell history). The server keeps running. All old sessions of the account are signed out.
- **Users' own backups:** each user can download one JSON file with their workspace,
  sync records, calendar and revision plan from **Account → Download my
  backup**, and restore it on any device. If they are signed in with cloud sync on,
  restoring also replaces their account copy on the server.
