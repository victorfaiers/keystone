import type { App } from '../app';
import { isAiConfigured, isOnline, listLocalBackups } from '../core';
import { subjectIds, subjectInfo } from '../derive';
import { esc, examCountdown, fmtDateKeyLong, fmtRelative, icon, initials, plural, tint } from '../ui';
import { loadCalendar } from '../revision';
import { isTauri } from '../vault';
import { modalHeader } from './sync';

function profilePanel(app: App): string {
  const p = app.ws.profile!;
  const exam = examCountdown(p.exam_date);
  const ids = subjectIds(p);
  return `<div class="settings-section">
    <div class="profile-banner">
      <div class="profile-avatar">${esc(initials(p.name))}</div>
      <div class="profile-banner-copy">
        <h3>${esc(p.name)}</h3>
        <p>${esc(p.year_group)} · first exam ${esc(exam.dateLabel)}${exam.passed ? '' : ` (${plural(exam.days, 'day')} away)`}</p>
        <div class="profile-facts">
          <span>${icon('calculator')} Maths · ${p.maths_tier === 'higher' ? 'Higher' : 'Foundation'}</span>
          <span>${icon('flask-conical')} ${p.science_route === 'triple' ? 'Triple Science' : 'Combined Science'} · ${p.science_tier === 'higher' ? 'Higher' : 'Foundation'}</span>
          <span>${icon('feather')} English Lit ${p.english_lit ? 'included' : 'not taken'}</span>
        </div>
      </div>
      <button type="button" class="btn btn-secondary btn-sm" data-action="edit-subjects">${icon('sliders-horizontal')} Edit subjects &amp; tiers</button>
    </div>
    <div class="settings-block">
      <div class="settings-block-head"><h3>Your subjects</h3><span>${plural(ids.length, 'subject')}</span></div>
      <div class="profile-subjects">
        ${ids.map((id) => {
          const s = subjectInfo(app.catalog, id);
          return `<button type="button" class="profile-subject" data-action="open-subject-modal" data-id="${esc(id)}" title="${esc(s.name)}" style="--subj:${s.color};--subj-tint:${tint(s.color, 0.12)}"><span class="ps-icon">${icon(s.icon)}</span><span><strong>${esc(s.name)}</strong><small>${esc(s.spec.split('·')[0].trim())}</small></span></button>`;
        }).join('')}
      </div>
    </div>
    <form class="settings-block daily-goal-form" data-form="daily-goal">
      <div class="settings-block-head"><h3>Daily card goal</h3><span>Used by Smart Mix and your dashboard ring</span></div>
      <div class="daily-goal-row">
        <input class="input" type="number" name="goal" min="5" max="200" step="5" value="${p.daily_goal}" aria-label="Daily card goal" />
        <span class="goal-unit">cards per day</span>
        <button type="submit" class="btn btn-primary btn-sm">${icon('check')} Save goal</button>
      </div>
      <p class="field-help">${icon('info')} A realistic goal beats a heroic one. 15–25 new cards a day is plenty alongside homework.</p>
    </form>
    <div class="settings-shortcuts">
      <button type="button" class="btn btn-secondary" data-action="open-sync">${icon('cloud')} Open Sync &amp; devices</button>
      <button type="button" class="btn btn-secondary" data-action="open-vault">${icon('folder-sync')} Open Obsidian vault</button>
    </div>
  </div>`;
}

function timetablePanel(app: App): string {
  const cal = loadCalendar();
  const enabled = Boolean(cal && cal.enabled);
  const mapped = cal ? cal.events.filter((e) => e.k).length : 0;
  const notice = app.ui.timetableNotice;
  return `<div class="settings-section">
    <div class="settings-intro">
      <h3>${icon('calendar-days')} School timetable</h3>
      <p>Every school timetable is different, so Keystone does not include one. Turn the school timetable on by importing your own school calendar as an <code>.ics</code> file. Your lessons then appear on the Calendar next to your revision blocks.</p>
    </div>
    ${notice.message ? `<div class="ai-test-result ${notice.ok === true ? 'is-ok' : notice.ok === false ? 'is-error' : ''}">${icon(notice.ok === true ? 'circle-check' : notice.ok === false ? 'circle-alert' : 'info')} <span>${esc(notice.message)}</span></div>` : ''}
    <div class="settings-block tt-settings-card ${cal ? (enabled ? 'is-on' : '') : ''}">
      <div class="settings-block-head">
        <h3>${icon('calendar')} Imported school calendar</h3>
        <span>${cal ? (enabled ? 'On' : 'Off') : 'Not imported'}</span>
      </div>
      <div class="tt-toggle-row">
        <button type="button" class="tt-switch ${enabled ? 'is-on' : ''}" data-action="tt-toggle-calendar" role="switch" aria-checked="${enabled}" ${!cal ? 'disabled aria-disabled="true"' : ''} aria-label="Use school timetable">
          <span class="tt-switch-knob"></span>
        </button>
        <div class="tt-toggle-copy">
          <strong>${cal ? (enabled ? 'School timetable is on' : 'School timetable is off') : 'Import a calendar to enable the timetable'}</strong>
          <small>${cal
            ? `${esc(cal.fileName)} · ${plural(cal.events.length, 'timed event')} · ${mapped} matched to subjects${cal.importedAt ? ` · imported ${esc(fmtRelative(cal.importedAt))}` : ''}`
            : 'The switch turns on automatically after you import your school calendar.'}</small>
        </div>
      </div>
      <div class="tt-settings-actions">
        <input type="file" id="settings-timetable-input" accept=".ics,.ical,text/calendar" hidden />
        <button type="button" class="btn ${cal ? 'btn-secondary' : 'btn-primary'}" data-action="tt-pick-calendar">${icon('upload')} ${cal ? 'Replace calendar (.ics)' : 'Import school calendar (.ics)'}</button>
        ${cal ? `<button type="button" class="btn btn-secondary" data-action="tt-remove-calendar">${icon('trash-2')} Remove calendar</button>` : ''}
        <button type="button" class="btn btn-ghost" data-action="go" data-route="timetable">${icon('calendar-days')} Open Calendar</button>
      </div>
    </div>
    <div class="settings-note">${icon('info')} <span><strong>Where to get the file:</strong> in Google Calendar open Settings → Import &amp; export → Export, or in Outlook use File → Save calendar. Pick your school calendar's <code>.ics</code> file. Timed events become lessons; all-day events are ignored. Lesson names such as “Maths” or “Chemistry” link to your Keystone subjects.</span></div>
    <div class="settings-block">
      <div class="settings-block-head"><h3>${icon('timer')} Revision timetable</h3><span>20-minute blocks</span></div>
      <p class="field-help">Build and edit your revision plan on the Calendar: choose subjects, blocks per day for school weeks and holiday weeks, then link any block to a task or RAG subtopic. School-week blocks start after your last lesson; holiday-week blocks start earlier and there are more of them. The calendar and revision plan are stored on this device only.</p>
      <button type="button" class="btn btn-secondary btn-sm" data-action="go" data-route="timetable">${icon('arrow-right')} Open Calendar</button>
    </div>
  </div>`;
}

function aiPanel(app: App): string {
  const ai = app.ui.aiSettings;
  const server = app.serverInfo;
  const serverKey = Boolean(server?.ai_configured);
  const configured = isAiConfigured(ai, server);
  const test = app.ui.aiTest;
  return `<div class="settings-section">
    <div class="settings-intro">
      <h3>${icon('sparkles')} Omniroute AI</h3>
      <p>Keystone talks to any OpenAI-compatible endpoint at <code>/chat/completions</code>. The default is a local Omniroute instance. Use it for the AI Tutor, flashcard generation and card explanations.</p>
    </div>
    <div class="ai-config-status ${configured ? 'is-on' : ''}">
      <span class="chat-status-dot ${configured ? 'is-online' : ''}"></span>
      <div><strong>${configured ? 'AI is ready to use' : 'AI is not connected yet'}</strong><span>${ai.apiKey.trim() ? 'Using the key saved in this browser.' : serverKey ? 'Using the key configured on your Keystone server.' : 'Add a key below or set OMNIROUTE_API_KEY on the server.'}</span></div>
    </div>
    <form class="modal-form" data-form="ai-settings">
      <div class="form-grid-2">
        <div class="field">
          <label class="field-label" for="ai-base-url">Omniroute base URL</label>
          <input class="input mono" id="ai-base-url" name="base_url" type="url" placeholder="http://localhost:20128/v1" value="${esc(ai.baseUrl)}" spellcheck="false" autocomplete="off" />
          <p class="field-help"><span>Include <code>/v1</code>. Keystone appends <code>/chat/completions</code> if missing.</span></p>
        </div>
        <div class="field">
          <label class="field-label" for="ai-model">Model</label>
          <input class="input mono" id="ai-model" name="model" type="text" placeholder="auto" value="${esc(ai.model)}" spellcheck="false" autocomplete="off" />
          <p class="field-help"><span><code>auto</code> lets Omniroute pick. Or enter a model id from your Omniroute dashboard.</span></p>
        </div>
      </div>
      <div class="field">
        <label class="field-label" for="ai-key">API key <span class="field-hint">optional if your server already has one</span></label>
        <div class="input-with-actions">
          <input class="input mono" id="ai-key" name="api_key" type="${app.ui.showAiKey ? 'text' : 'password'}" placeholder="Paste your Omniroute key" value="${esc(ai.apiKey)}" spellcheck="false" autocomplete="off" />
          <button type="button" class="btn btn-ghost btn-sm" data-action="ai-toggle-key">${icon(app.ui.showAiKey ? 'eye-off' : 'eye')} ${app.ui.showAiKey ? 'Hide' : 'Show'}</button>
        </div>
        <p class="field-help">${icon('lock')} Stored only in this browser's local storage and sent only to your own Keystone server when an AI request runs. It is never written into synced records.</p>
      </div>
      ${test.message ? `<div class="ai-test-result ${test.ok === true ? 'is-ok' : test.ok === false ? 'is-error' : ''}">${icon(test.ok === true ? 'circle-check' : test.ok === false ? 'circle-alert' : 'loader-circle')} <span>${esc(test.message)}</span></div>` : ''}
      <div class="modal-actions">
        <button type="button" class="btn btn-ghost" data-action="ai-clear">${icon('trash-2')} Clear local AI settings</button>
        <span class="actions-spacer"></span>
        <button type="submit" class="btn btn-primary" ${test.loading ? 'disabled' : ''}>${icon(test.loading ? 'loader-circle' : 'plug')} ${test.loading ? 'Testing connection…' : 'Save & test connection'}</button>
      </div>
    </form>
    <div class="setup-steps">
      <h4>${icon('rocket')} Connect Omniroute in three steps</h4>
      <ol>
        <li><span class="step-num">1</span><div><strong>Run Omniroute or choose a cloud endpoint</strong><small>Local: <code>npm install -g omniroute</code> then run <code>omniroute</code>. It serves an OpenAI-compatible API at <code>http://localhost:20128/v1</code>. If Keystone runs on another machine, that address must be reachable from the Keystone server.</small></div></li>
        <li><span class="step-num">2</span><div><strong>Create an API key in the Omniroute dashboard</strong><small>Open <code>http://localhost:20128</code> → API Keys and copy the key. Connect at least one provider in Omniroute or use its free tiers.</small></div></li>
        <li><span class="step-num">3</span><div><strong>Paste the key here and press “Save &amp; test”</strong><small>Or leave the key blank and set <code>OMNIROUTE_API_KEY</code>, <code>OMNIROUTE_BASE_URL</code> and <code>OMNIROUTE_MODEL</code> in the server's <code>.env</code> file.</small></div></li>
      </ol>
    </div>
    <div class="settings-note">${icon('shield-check')} <span><strong>Privacy:</strong> prompts include only what you type plus a short profile summary (year group, tiers and subjects). Your notes, cards and keys are never used for training by Keystone.</span></div>
  </div>`;
}

function dataPanel(app: App): string {
  const server = app.serverInfo;
  const check = app.ui.updateCheck;
  const online = isOnline();
  const backups = listLocalBackups();
  const shell = isTauri() ? 'This app' : 'This browser copy';
  return `<div class="settings-section">
    <div class="settings-intro">
      <h3>${icon('database')} Data &amp; updates</h3>
      <p>Everything is saved automatically in this browser. Export a backup before big changes, or move your workspace between devices.</p>
    </div>
    <div class="update-row offline-card">
      <div><strong>${icon(online ? 'wifi' : 'cloud-off')} ${online ? 'Online — offline mode is ready' : 'Offline mode is active'}</strong><span>${online ? `${shell} has everything it needs to open and work without a connection. Notes, flashcards, Smart Mix, tasks, vault and backups work offline; AI and server sync resume when you reconnect.` : `${shell} is working offline. Notes, flashcards, Smart Mix, tasks, vault and backups still work. AI answers and server sync resume by themselves when you reconnect.`}</span></div>
      <button type="button" class="btn btn-secondary btn-sm" data-action="refresh-offline-cache">${icon('refresh-cw')} Check offline files</button>
    </div>
    <div class="version-grid">
      <div class="version-card"><span class="version-label">Keystone app</span><strong>v${esc(app.version)}</strong><small>Rust core + WebAssembly · ${online ? 'offline mode ready' : 'offline mode active'}</small></div>
      <div class="version-card"><span class="version-label">Sync server</span><strong>${server ? `v${esc(server.version)}` : 'Not reachable'}</strong><small>${server ? `Healthy · ${server.ai_configured ? 'server AI key set' : 'no server AI key'} · ${esc(server.sync)}` : online ? 'Served as static files, or the server is offline.' : 'Offline — syncing resumes when you reconnect.'}</small></div>
      <div class="version-card"><span class="version-label">Your workspace</span><strong>${plural(app.ws.cards.filter((c) => !c.deleted).length, 'card')}</strong><small>${plural(app.ws.notes.filter((n) => !n.deleted).length, 'note')} · ${plural(app.ws.tasks.filter((t) => !t.deleted).length, 'task')}</small></div>
    </div>
    <div class="update-row">
      <div><strong>${icon('refresh-cw')} Updates</strong><span>Every build bumps the version by +0.01. Run <code>npm run update</code> (or <code>scripts/update.ps1</code> on Windows) to pull, rebuild and restart the server automatically, then reload this page.</span></div>
      <button type="button" class="btn btn-secondary btn-sm" data-action="check-updates" ${check.loading ? 'disabled' : ''}>${icon(check.loading ? 'loader-circle' : 'refresh-cw')} ${check.loading ? 'Checking…' : 'Check now'}</button>
    </div>
    ${check.message ? `<div class="ai-test-result ${check.ok === true ? 'is-ok' : check.ok === false ? 'is-error' : ''}">${icon(check.ok === true ? 'circle-check' : check.ok === false ? 'circle-alert' : 'info')} <span>${esc(check.message)}</span></div>` : ''}
    <div class="data-grid">
      <div class="data-card">
        <span class="data-icon">${icon('download')}</span>
        <div><strong>Export workspace</strong><p>A full JSON backup of your profile, cards, notes, tasks and review history. Keep it somewhere safe.</p></div>
        <button type="button" class="btn btn-secondary btn-sm" data-action="export-workspace">${icon('download')} Export .json</button>
      </div>
      <div class="data-card">
        <span class="data-icon">${icon('upload')}</span>
        <div><strong>Restore a backup</strong><p>Replace this browser's workspace with a Keystone workspace JSON export. Sync records on other devices are untouched until you connect.</p></div>
        <button type="button" class="btn btn-secondary btn-sm" data-action="import-workspace">${icon('upload')} Choose .json</button>
        <input type="file" id="import-workspace-input" accept=".json,application/json" hidden />
        ${app.ui.importErrorSettings ? `<p class="form-error">${icon('circle-alert')} ${esc(app.ui.importErrorSettings)}</p>` : ''}
      </div>
      <div class="data-card">
        <span class="data-icon">${icon('file-down')}</span>
        <div><strong>Handoff bundle</strong><p>Create or open a <code>.keystone</code> file to merge records offline via Bluetooth or USB.</p></div>
        <button type="button" class="btn btn-secondary btn-sm" data-action="handoff-export">${icon('file-down')} Create file</button>
      </div>
      <div class="data-card">
        <span class="data-icon">${icon('cloud')}</span>
        <div><strong>Sync &amp; devices</strong><p>Connect a server, pair peer-to-peer with encrypted relay, or move files offline.</p></div>
        <button type="button" class="btn btn-secondary btn-sm" data-action="open-sync">${icon('cloud')} Open Sync Center</button>
      </div>
    </div>
    <div class="settings-block backup-block">
      <div class="settings-block-head"><h3>${icon('history')} On-device backups</h3><span>Automatic daily backup · keeps the newest 4 · works offline</span></div>
      <div class="backup-list">
        ${backups.length ? backups.map((b) => `<div class="backup-row">
          <div><strong>${esc(b.reason)}</strong><small>${esc(fmtRelative(b.at))} · ${Math.max(1, Math.round(b.bytes / 1024))} KB</small></div>
          <button type="button" class="btn btn-ghost btn-sm" data-action="restore-local-backup" data-id="${esc(b.id)}">${icon('rotate-ccw')} Restore</button>
        </div>`).join('') : '<p class="field-help">No on-device backups yet. Keystone saves one automatically each day, and before a reset, import or clean join.</p>'}
      </div>
      <button type="button" class="btn btn-secondary btn-sm" data-action="local-backup-now">${icon('database')} Back up now</button>
      <p class="field-help">Backups are stored on this device only, so they also work offline. Restoring replaces this device's workspace; synced copies on other devices are untouched.</p>
    </div>
    <div class="danger-zone">
      <div><strong>${icon('triangle-alert')} Reset this device</strong><span>Erase the workspace stored in this browser and start setup again. Export first!</span></div>
      <button type="button" class="btn btn-danger btn-sm" data-action="ask-reset">${icon('trash-2')} Reset…</button>
    </div>
    <div class="settings-note">${icon('terminal')} <span><strong>Updating a self-hosted copy:</strong> run <code>npm run update</code> (or <code>.\\scripts\\update.ps1</code>) to pull the latest code, bump the version, rebuild the WASM engine, website, web app and server, and restart the server automatically. Run <code>npm test</code> to run the checks. Windows and Android packages rebuild with the Tauri scripts in <code>scripts/</code>; see <code>docs/RUNNING.md</code>.</span></div>
  </div>`;
}

function aboutPanel(app: App): string {
  const features = [
    { icon: 'brain-circuit', title: 'FSRS-inspired recall', text: 'Stability, difficulty and retrievability drive every interval, with learning steps, undo and interleaved Smart Mix.' },
    { icon: 'graduation-cap', title: 'GCSE + Cambridge Nationals', text: 'Every core tier and 40+ option subjects, including Cambridge National IT, Creative iMedia, Enterprise & Marketing, Health & Social Care, Sport Science and Engineering.' },
    { icon: 'notebook-tabs', title: 'Obsidian-ready notes', text: 'Markdown, frontmatter, wikilinks, backlinks, tags, outlines and two-way vault sync.' },
    { icon: 'sparkles', title: 'Omniroute AI tutor', text: 'Tutor chat, answer explanations and flashcard generation through an OpenAI-compatible Omniroute endpoint.' },
    { icon: 'cloud', title: 'Three ways to sync', text: 'Offline-first CRDT records over server sync, end-to-end encrypted peer relay, or portable handoff files.' },
    { icon: 'list-checks', title: 'Tasks and focus', text: 'Subject-linked tasks, estimates, priorities, a daily plan and a built-in focus timer.' },
  ];
  const shortcuts = [
    ['Ctrl / ⌘ + K', 'Open the command palette'],
    ['G then H / S / R / A / N / T', 'Go to Home, Subjects, Recall, AI Tutor, Notes, Tasks'],
    ['Space or Enter', 'Reveal the answer while studying'],
    ['1 / 2 / 3 / 4', 'Rate Again, Hard, Good, Easy'],
    ['U', 'Undo the previous review in a session'],
    ['Esc', 'Close a dialog or end a session'],
    ['?', 'Open this shortcuts list'],
  ];
  return `<div class="settings-section">
    <div class="about-hero">
      <span class="about-logo">${icon('layers')}</span>
      <div>
        <h3>Keystone <small>v${esc(app.version)}</small></h3>
        <p>A calm, offline-first GCSE study desk. Built in Rust: one core for the web (WebAssembly), the Windows and Android app (Tauri), and the sync server (Axum).</p>
      </div>
    </div>
    <div class="about-features">
      ${features.map((f) => `<div class="about-feature"><span>${icon(f.icon)}</span><div><strong>${esc(f.title)}</strong><p>${esc(f.text)}</p></div></div>`).join('')}
    </div>
    <div class="settings-block">
      <div class="settings-block-head"><h3>Keyboard shortcuts</h3><span>Work faster without the mouse</span></div>
      <div class="shortcut-list">
        ${shortcuts.map(([keys, desc]) => `<div class="shortcut-row"><span>${esc(desc)}</span><span class="shortcut-keys">${keys.split(' / ').map((k) => `<kbd>${esc(k)}</kbd>`).join('')}</span></div>`).join('')}
      </div>
    </div>
    <p class="modal-note">${icon('heart')} <span>Made for students revising for GCSEs and Cambridge Nationals. Exam board specifications and codes are indicative — always check your school's options booklet and the awarding body's specification. AI answers can be wrong: verify them.</span></p>
  </div>`;
}

export function renderSettingsModal(app: App): string {
  const tab = app.ui.settingsTab;
  const tabs: { id: typeof tab; label: string; icon: string }[] = [
    { id: 'profile', label: 'Profile & subjects', icon: 'user-round' },
    { id: 'timetable', label: 'Timetable', icon: 'calendar-days' },
    { id: 'ai', label: 'AI & Omniroute', icon: 'sparkles' },
    { id: 'data', label: 'Data & updates', icon: 'database' },
    { id: 'about', label: 'About & shortcuts', icon: 'info' },
  ];
  return `<div class="modal-backdrop" data-action="modal-backdrop">
    <div class="modal modal-xl" role="dialog" aria-modal="true" aria-label="Settings">
      ${modalHeader('Settings', 'Make Keystone <em>yours.</em>')}
      <div class="settings-layout">
        <nav class="settings-nav" aria-label="Settings sections">
          ${tabs.map((t) => `<button type="button" class="settings-nav-item ${tab === t.id ? 'is-active' : ''}" data-action="settings-tab" data-tab="${t.id}">${icon(t.icon)} <span>${t.label}</span></button>`).join('')}
          <div class="settings-nav-foot">${icon('shield-check')}<span>Your data stays on your device unless you choose to sync.</span></div>
        </nav>
        <div class="settings-content">
          ${tab === 'profile' ? profilePanel(app) : tab === 'timetable' ? timetablePanel(app) : tab === 'ai' ? aiPanel(app) : tab === 'data' ? dataPanel(app) : aboutPanel(app)}
        </div>
      </div>
    </div>
  </div>`;
}
