import type { App } from '../app';
import { isOnline, listLocalBackups } from '../core';
import { subjectIds, subjectInfo } from '../derive';
import { appIconSvg, brandMark, esc, examCountdown, fmtDateKeyLong, fmtRelative, icon, initials, plural, tint } from '../ui';
import { APP_ICONS, isAndroidApp } from '../appIcon';
import { REVISION_LOAD_OPTIONS, SESSION_MINUTE_OPTIONS, defaultRevisionSubjects, loadCalendar, loadRevisionStore, normalizeRevisionConfig, revisionLoad, revisionMinutes } from '../revision';
import { defaultBoardFor } from '../examSchemes';
import { ACCENTS, loadPrefs } from '../examStore';
import { isMobileShell, isTauri, isTouchUI } from '../vault';
import { modalHeader } from './sync';
import { feedbackButton } from './feedback';
import { deviceSummary, installSteps, pwaInfo } from '../pwa';
import { aiOwnKeyPanel, aiPlanPanel, notificationsPanel, profileIdentityPanel, profileSocialPanel } from './profileSettings';
import { emailsPanel, securityPanel } from './account';
import { isColourBlindMode } from '../accessibility';
import '../styles/ux-timetable.css';

/** One-line summary of the admin update check for the server admin card. */
function serverAdminSummary(app: App): { text: string; tone: 'ok' | 'info' | 'error' } {
  const admin = app.ui.serverAdmin;
  const status = admin.status;
  if (admin.updating) return { text: 'Updating the server… It pulls, rebuilds and restarts. Keep this page open; it reloads when the new version is ready.', tone: 'info' };
  if (!status) return { text: '', tone: 'info' };
  if (!status.can_update) return { text: status.message || 'This server folder cannot update from GitHub.', tone: 'error' };
  if (status.message && status.dirty) return { text: status.message, tone: 'error' };
  const latest = status.latest_version ? `v${status.latest_version}` : 'a newer commit';
  if (status.update_available) {
    return {
      text: `Server v${status.version} · GitHub ${status.branch} has ${latest} (${status.latest_commit || 'new commit'}). Update available.${status.message ? ` ${status.message}` : ''}`,
      tone: 'info',
    };
  }
  return {
    text: status.message ? (status.message.startsWith('Could not') ? status.message : `Server v${status.version} is up to date. ${status.message}`) : `Server v${status.version} is up to date with GitHub ${status.branch} (${status.commit}).`,
    tone: status.message && status.message.startsWith('Could not') ? 'error' : 'ok',
  };
}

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
      <button type="button" class="btn btn-secondary btn-sm" data-action="edit-profile">${icon('pencil')} Edit profile</button>
    </div>
    ${profileIdentityPanel(app)}
    <div class="settings-block">
      <div class="settings-block-head"><h3>Your subjects</h3><span>${plural(ids.length, 'subject')}</span></div>
      <div class="profile-subject-edit">
        <p class="field-help">${icon('info')} <span>Add or remove option subjects and change Maths and Science tiers in the setup wizard.</span></p>
        <button type="button" class="btn btn-secondary btn-sm" data-action="edit-subjects">${icon('sliders-horizontal')} Edit subjects &amp; tiers</button>
      </div>
      <div class="profile-subjects">
        ${ids.map((id) => {
          const s = subjectInfo(app.catalog, id);
          return `<button type="button" class="profile-subject" data-action="open-subject-modal" data-id="${esc(id)}" title="${esc(s.name)}" style="--subj:${s.color};--subj-tint:${tint(s.color, 0.12)}"><span class="ps-icon">${icon(s.icon)}</span><span><strong>${esc(s.name)}</strong><small>${esc(s.qualification || 'GCSE')}</small></span></button>`;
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
    <form class="settings-block prefs-form" data-form="profile-prefs">
      <div class="settings-block-head"><h3>Exam boards &amp; set texts</h3><span>Used to sort resources and organisers</span></div>
      <p class="field-help">Boards are filled in as common defaults (for example AQA Biology, Edexcel Maths and WJEC Eduqas Art and Design). Change any board to match the one you sit.</p>
      <div class="prefs-board-grid">
        ${Array.from(new Set(ids.flatMap((id) => (id === 'combined-science' ? ['chemistry', 'biology', 'physics'] : [id])))).map((id) => {
          const s = subjectInfo(app.catalog, id);
          const current = p.exam_boards?.[id] || defaultBoardFor(id);
          return `<label class="field prefs-board-field"><span class="field-label">${esc(s.short_name || s.name)}</span>
            <select class="select" name="board-${esc(id)}">
              <option value="">Not set</option>
              ${['AQA', 'Edexcel', 'OCR', 'WJEC Eduqas', 'Eduqas', 'WJEC', 'Cambridge National'].map((b) => `<option value="${b}" ${current === b ? 'selected' : ''}>${b}</option>`).join('')}
            </select>
          </label>`;
        }).join('')}
      </div>
      ${p.english_lit ? `<div class="prefs-texts">
        <span class="field-label">English Literature set texts <small>Leave all unticked to show every text.</small></span>
        <div class="prefs-text-chips">
          ${['Macbeth', 'A Christmas Carol', 'An Inspector Calls', 'Power and Conflict', 'Romeo and Juliet', 'The Strange Case of Dr Jekyll and Mr Hyde', 'Jane Eyre', 'Blood Brothers'].map((text) => {
            const checked = (p.set_texts || []).includes(text);
            return `<label class="set-text-check ${checked ? 'is-checked' : ''}"><input type="checkbox" name="set_texts" value="${esc(text)}" ${checked ? 'checked' : ''} /><span>${esc(text)}</span></label>`;
          }).join('')}
        </div>
      </div>` : ''}
      <div class="form-actions">
        <button type="submit" class="btn btn-primary btn-sm">${icon('check')} Save course preferences</button>
      </div>
    </form>
    ${profileSocialPanel(app)}
    <div class="settings-shortcuts">
      <button type="button" class="btn btn-secondary" data-action="open-help" data-topic="start">${icon('circle-help')} Open help</button>
      <button type="button" class="btn btn-secondary" data-action="open-sync">${icon('user-round')} Sync &amp; account</button>
      <button type="button" class="btn btn-secondary" data-action="open-vault">${icon('folder-sync')} Open Obsidian vault</button>
      ${feedbackButton('Send feedback', 'btn btn-secondary')}
      ${app.ui.account?.is_admin ? `<button type="button" class="btn btn-primary" data-action="open-admin">${icon('shield-check')} Admin panel</button>` : ''}
    </div>
  </div>`;
}

/** Theme, colour, background, text, layout, start page and (on Android) the app icon. */
function personalisationPanel(_app: App): string {
  const prefs = loadPrefs();
  const android = isAndroidApp();
  const colourBlind = isColourBlindMode();
  const themes = [
    ['auto', 'Auto', 'monitor'],
    ['light', 'Light', 'sun'],
    ['dark', 'Dark', 'moon'],
    ['contrast', 'High contrast', 'eye'],
  ] as const;
  const patterns = [
    ['dots', 'Dots', 'Soft dotted paper'],
    ['grid', 'Grid', 'Blueprint lines'],
    ['plain', 'Plain', 'Clean, no pattern'],
  ] as const;
  const corners = [
    ['round', 'Rounded', 'Soft default cards'],
    ['soft', 'Soft', 'Calmer, tighter curves'],
    ['sharp', 'Sharp', 'Crisp, squared edges'],
  ] as const;
  const starts = [
    ['last', 'Last opened', 'clock'],
    ['home', 'Home', 'house'],
    ['recall', 'Recall', 'layers'],
    ['timetable', 'Calendar', 'calendar-days'],
    ['tasks', 'Tasks', 'list-checks'],
    ['notes', 'Notes', 'notebook-pen'],
    ['study', 'Study', 'book-open'],
    ['coach', 'Coach', 'compass'],
  ] as const;
  const themeLabel = themes.find(([key]) => key === prefs.theme)?.[1] || 'Dark';
  const accentLabel = ACCENTS.find((a) => a.key === prefs.accent)?.label || 'Pine';
  const pattern = prefs.pattern || 'dots';
  const corner = prefs.corners || 'round';
  const start = prefs.startPage || 'last';
  const currentIcon = prefs.appIcon || 'midnight';
  return `<div class="settings-section pers-section">
    <div class="settings-intro">
      <h3>${icon('palette')} Personalisation</h3>
      <p>Make Keystone look and feel like yours. Theme, colour, background, text and layout all live here. Your choices save on this device and travel with your account when sync is on.</p>
    </div>
    <div class="pers-preview" data-pattern="${pattern}" aria-label="Live preview">
      <div class="pers-preview-head">
        <span class="pers-preview-brand"><span class="brand-mark">${brandMark()}</span><span><strong>Keystone</strong><small>Live preview</small></span></span>
        <span class="pers-preview-tag">${icon('sparkles')} ${esc(themeLabel)} · ${esc(accentLabel)}</span>
      </div>
      <div class="pers-preview-card">
        <span class="pers-preview-kicker">${icon('layers')} Flashcards</span>
        <p class="pers-preview-q">Why is the keystone the most important stone in an arch?</p>
        <div class="pers-preview-actions" aria-hidden="true">
          <span class="btn btn-primary btn-sm">Reveal answer</span>
          <span class="btn btn-secondary btn-sm">Skip</span>
          <span class="pers-preview-chip">${icon('check')} Good</span>
        </div>
      </div>
    </div>
    <div class="settings-block pers-block">
      <div class="settings-block-head"><h3>${icon('sun-moon')} Theme &amp; colour</h3><span>${esc(themeLabel)} · ${esc(accentLabel)}</span></div>
      <div class="theme-picker theme-picker-4" role="group" aria-label="Theme">
        ${themes.map(([key, label, ic]) => {
          const active = prefs.theme === key;
          return `<button type="button" class="theme-option ${active ? 'is-active' : ''}" data-action="theme-set" data-theme="${key}" aria-pressed="${active}">${icon(ic)}<span>${label}</span></button>`;
        }).join('')}
      </div>
      <p class="field-help">${icon('info')} <span><strong>Auto</strong> follows the light or dark setting on this device. Dark is the standard Keystone look.</span></p>
      <span class="field-label pers-sub-label">Accent colour</span>
      <div class="theme-picker accent-picker accent-picker-grid" role="group" aria-label="Accent colour">
        ${ACCENTS.map((a) => {
          const active = (prefs.accent || 'pine') === a.key;
          return `<button type="button" class="theme-option ${active ? 'is-active' : ''}" data-action="accent-set" data-accent="${a.key}" aria-pressed="${active}"><span class="accent-swatch" style="background:${a.swatch}"></span><span>${esc(a.label)}</span></button>`;
        }).join('')}
      </div>
    </div>
    <div class="settings-block pers-block">
      <div class="settings-block-head"><h3>${icon('type')} Text &amp; layout</h3><span>Readability</span></div>
      <div class="prefs-group">
        <span class="field-label">Text size</span>
        <div class="chip-row" role="group" aria-label="Text size">
          ${([['sm', 'Small'], ['md', 'Standard'], ['lg', 'Large']] as const).map(([v, l]) => `<button type="button" class="choice-chip ${prefs.fontSize === v ? 'is-selected' : ''}" data-action="pref-set" data-pref="fontSize" data-value="${v}" aria-pressed="${prefs.fontSize === v}">${l}</button>`).join('')}
        </div>
      </div>
      <div class="prefs-group">
        <span class="field-label">Font</span>
        <div class="chip-row" role="group" aria-label="Font">
          ${([['default', 'Default'], ['readable', 'Readable'], ['rounded', 'Rounded']] as const).map(([v, l]) => `<button type="button" class="choice-chip ${prefs.font === v ? 'is-selected' : ''}" data-action="pref-set" data-pref="font" data-value="${v}" aria-pressed="${prefs.font === v}">${l}</button>`).join('')}
        </div>
      </div>
      <div class="prefs-group">
        <span class="field-label">Layout density</span>
        <div class="chip-row" role="group" aria-label="Layout density">
          ${([['comfortable', 'Comfortable'], ['compact', 'Compact']] as const).map(([v, l]) => `<button type="button" class="choice-chip ${prefs.density === v ? 'is-selected' : ''}" data-action="pref-set" data-pref="density" data-value="${v}" aria-pressed="${prefs.density === v}">${l}</button>`).join('')}
        </div>
      </div>
      <div class="prefs-group">
        <span class="field-label">Animations</span>
        <div class="chip-row" role="group" aria-label="Animations">
          ${([['full', 'Full'], ['subtle', 'Subtle'], ['off', 'Off']] as const).map(([v, l]) => `<button type="button" class="choice-chip ${(prefs.motion || 'full') === v ? 'is-selected' : ''}" data-action="pref-set" data-pref="motion" data-value="${v}" aria-pressed="${(prefs.motion || 'full') === v}">${l}</button>`).join('')}
        </div>
        <p class="field-help">${icon('zap')} <span><strong>Full</strong> adds quick page and menu motion. <strong>Subtle</strong> keeps only short fades. <strong>Off</strong> turns every animation off. Each one only moves and fades elements, so it stays fast.</span></p>
      </div>
    </div>
    <div class="settings-block pers-block pers-a11y-block">
      <div class="settings-block-head"><h3>${icon('accessibility')} Reading &amp; accessibility</h3><span>${prefs.contrastText || prefs.underlineLinks ? 'On' : 'Standard'}</span></div>
      <label class="prefs-toggle"><input type="checkbox" ${prefs.contrastText ? 'checked' : ''} data-action="pref-set" data-pref="contrastText" data-value="${prefs.contrastText ? '0' : '1'}" /><span><strong>Stronger text contrast</strong> — brighter secondary text in dark mode and darker secondary text in light mode</span></label>
      <label class="prefs-toggle"><input type="checkbox" ${prefs.underlineLinks ? 'checked' : ''} data-action="pref-set" data-pref="underlineLinks" data-value="${prefs.underlineLinks ? '0' : '1'}" /><span><strong>Underline links</strong> — links are easy to find without colour</span></label>
      <p class="field-help">${icon('info')} <span>Dark mode text never uses black on a dark surface. Text size, the readable font, high contrast theme and colour-blind mode are above and below.</span></p>
    </div>
    <div class="settings-block pers-block pers-cb-block">
      <div class="settings-block-head"><h3>${icon('eye')} Colour-blind mode</h3><span>${colourBlind ? 'On' : 'Off'}</span></div>
      <div class="tt-toggle-row">
        <button type="button" class="tt-switch ${colourBlind ? 'is-on' : ''}" data-action="cb-toggle" role="switch" aria-checked="${colourBlind}" aria-label="Colour-blind mode">
          <span class="tt-switch-knob"></span>
        </button>
        <div class="tt-toggle-copy">
          <strong>${colourBlind ? 'Colour-blind mode is on' : 'Colour-blind mode is off'}</strong>
          <small>Show R, A, G letters and shapes beside red, amber and green marks. Red adds stripes and a circle, amber adds dots and a square, green adds lines and a diamond. Colour is never the only signal.</small>
        </div>
      </div>
      <div class="cb-preview" aria-label="How marks look with colour-blind mode">
        <span class="cb-preview-chip cb-preview-red"><span class="cb-preview-mark">R</span>Red · revise first</span>
        <span class="cb-preview-chip cb-preview-amber"><span class="cb-preview-mark">A</span>Amber · one more pass</span>
        <span class="cb-preview-chip cb-preview-green"><span class="cb-preview-mark">G</span>Green · exam ready</span>
      </div>
      <p class="field-help">${icon('info')} <span>Saved on this device. It changes the RAG tracker, subject pages, progress views, charts and the Plan preview.</span></p>
    </div>
    <div class="settings-block pers-block">
      <div class="settings-block-head"><h3>${icon('layout-grid')} Background &amp; corners</h3><span>${esc(patterns.find(([key]) => key === pattern)?.[1] || 'Dots')} · ${esc(corners.find(([key]) => key === corner)?.[1] || 'Rounded')}</span></div>
      <div class="pers-choice-grid pers-choice-3" role="group" aria-label="Background pattern">
        ${patterns.map(([key, label, hint]) => {
          const active = pattern === key;
          return `<button type="button" class="pers-choice ${active ? 'is-active' : ''}" data-action="pref-set" data-pref="pattern" data-value="${key}" aria-pressed="${active}"><span class="pers-choice-art pers-pattern-art" data-pattern="${key}"></span><span><strong>${label}</strong><small>${hint}</small></span></button>`;
        }).join('')}
      </div>
      <span class="field-label pers-sub-label">Corner style</span>
      <div class="pers-choice-grid pers-choice-3" role="group" aria-label="Corner style">
        ${corners.map(([key, label, hint]) => {
          const active = corner === key;
          return `<button type="button" class="pers-choice ${active ? 'is-active' : ''}" data-action="pref-set" data-pref="corners" data-value="${key}" aria-pressed="${active}"><span class="pers-choice-art pers-corner-art" data-corners-sample="${key}"><i></i><i></i></span><span><strong>${label}</strong><small>${hint}</small></span></button>`;
        }).join('')}
      </div>
    </div>
    <div class="settings-block pers-block">
      <div class="settings-block-head"><h3>${icon('compass')} Start page</h3><span>${esc(starts.find(([key]) => key === start)?.[1] || 'Last opened')}</span></div>
      <p class="field-help">${icon('info')} <span>Where Keystone opens when you start it from its icon. Links and home screen widgets still open their own page.</span></p>
      <div class="chip-row pers-start-grid" role="group" aria-label="Start page">
        ${starts.map(([key, label, ic]) => {
          const active = start === key;
          return `<button type="button" class="choice-chip pers-start-chip ${active ? 'is-selected' : ''}" data-action="pref-set" data-pref="startPage" data-value="${key}" aria-pressed="${active}">${icon(ic)} ${label}</button>`;
        }).join('')}
      </div>
    </div>
    ${android ? `<div class="settings-block pers-block pers-icon-block">
      <div class="settings-block-head"><h3>${icon('smartphone')} App icon</h3><span>Android home screen</span></div>
      <p class="field-help">${icon('info')} <span>Pick the Keystone icon on your home screen. It is the same arch-and-book logo in different colours: dark, light and bright variants. Your launcher can take a few seconds to show the new icon.</span></p>
      <div class="app-icon-grid" role="group" aria-label="App icon">
        ${APP_ICONS.map((a) => {
          const active = currentIcon === a.key;
          return `<button type="button" class="app-icon-option ${active ? 'is-active' : ''}" data-action="app-icon-set" data-icon="${a.key}" aria-pressed="${active}">
            <span class="app-icon-art">${appIconSvg(a.key)}</span>
            <span class="app-icon-copy"><strong>${esc(a.label)}</strong><small>${esc(a.hint)}</small></span>
            <span class="app-icon-check" aria-hidden="true">${active ? icon('check') : ''}</span>
          </button>`;
        }).join('')}
      </div>
    </div>` : ''}
  </div>`;
}

function timetablePanel(app: App): string {
  const cal = loadCalendar();
  const enabled = Boolean(cal && cal.enabled);
  const mapped = cal ? cal.events.filter((e) => e.k).length : 0;
  const notice = app.ui.timetableNotice || { message: '', ok: null };
  const profile = app.ws.profile!;
  const expanded = subjectIds(profile).flatMap((id) => (id === 'combined-science' ? ['biology', 'chemistry', 'physics'] : [id]));
  const revCfg = normalizeRevisionConfig(loadRevisionStore().config, defaultRevisionSubjects(subjectIds(profile)));
  return `<div class="settings-section">
    <div class="settings-intro">
      <h3>${icon('calendar-days')} School timetable</h3>
      <p>Every school timetable is different, so Keystone does not include one. Turn the school timetable on by importing your own school calendar as an <code>.ics</code> file, or the <code>.zip</code> file from Google Calendar. Your lessons then appear on the Calendar next to your revision blocks.</p>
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
        <button type="button" class="btn ${cal ? 'btn-secondary' : 'btn-primary'}" data-action="open-timetable-import">${icon('upload')} ${cal ? 'Replace calendar (.ics or .zip)' : 'Import school calendar (.ics or .zip)'}</button>
        ${cal ? `<button type="button" class="btn btn-secondary" data-action="tt-remove-calendar">${icon('trash-2')} Remove calendar</button>` : ''}
        <button type="button" class="btn btn-ghost" data-action="go" data-route="timetable">${icon('calendar-days')} Open Calendar</button>
      </div>
    </div>
    <div class="settings-block cal-export-settings" id="google-calendar-export">
      <div class="settings-block-head"><h3>${icon('download')} Google Calendar · export</h3><span>${cal ? 'Optional' : 'Import a calendar first'}</span></div>
      <p class="field-help">${icon('download')} <span>Use this timetable in your home Google account. Download only the school timetable as a clean <code>.ics</code> file. Google Calendar accepts it as it is: open <strong>Settings → Import &amp; export → Import</strong>, choose the file and pick your home calendar.</span></p>
      ${cal
        ? `<div class="tt-settings-actions cal-export-actions">
            <button type="button" class="btn btn-primary" data-action="tt-export-ics">${icon('download')} Export timetable (.ics)</button>
            <button type="button" class="btn btn-secondary" data-action="tt-open-google-import">${icon('external-link')} Open Google Calendar import</button>
          </div>`
        : `<p class="field-help">${icon('info')} <span>Import your school calendar above first. Then you can export a clean copy for your home Google account here.</span></p>`}
    </div>
    <div class="settings-block">
      <div class="settings-block-head"><h3>${icon('calendar-clock')} Timetable editor</h3><span>Repeats every week</span></div>
      <p class="field-help">${icon('info')} <span>Open the <strong>Timetable editor</strong> on the Calendar to drag in study, homework, out, eating and other blocks. Highlight an area to mark it as at school, at a club or free to study. Free-to-study areas fill with 20-minute study blocks, and you can set when you wake up and get back from school.</span></p>
      <div class="tt-settings-actions">
        <button type="button" class="btn btn-secondary btn-sm" data-action="open-timetable-editor">${icon('calendar-clock')} Open Timetable editor</button>
        <button type="button" class="btn btn-ghost btn-sm" data-action="open-revision-plan">${icon('sliders-horizontal')} Subject priorities</button>
      </div>
      <p class="field-help">${icon('info')} <span><strong>Subject priorities</strong> choose how much each subject matters — Light, Normal, High or Paused. Keystone uses them to fill spare study time.</span></p>
    </div>
    <div class="settings-block">
      <div class="settings-block-head"><h3>${icon('heart')} Exam week mode</h3><span>Calm plan</span></div>
      <p class="field-help">${icon('info')} <span>Turn on a minimum-day plan, a load check that warns when a revision day is too full, and a calm card for the night before and the exam room. It works offline and needs no AI.</span></p>
      <button type="button" class="btn btn-secondary btn-sm" data-action="go" data-route="examweek">${icon('heart')} Open exam week mode</button>
    </div>
  </div>`;
}

function aiPanel(app: App): string {
  const accountIsAdmin = Boolean(app.ui.account?.is_admin);
  const server = app.serverInfo;
  const ready = Boolean(server?.ai_configured);
  const online = isOnline();
  const provider = server?.ai_provider || 'AI';
  const model = server?.ai_model || '';
  if (!accountIsAdmin) {
    // Normal accounts only ever see their own API key form. No server AI plan, provider or version details.
    return `<div class="settings-section">
      <div class="settings-intro">
        <h3>${icon('sparkles')} AI</h3>
        <p>The tutor, hints, essay coach, flashcard generation and AI marking use your own AI API key. Add one below to switch them on.</p>
      </div>
      ${aiOwnKeyPanel(app)}
      <div class="settings-note">${icon('shield-check')} <span><strong>Privacy:</strong> prompts include only what you type plus a short profile summary (year group, tiers and subjects). Your key is never sent to Keystone and is not in backups.</span></div>
    </div>`;
  }
  return `<div class="settings-section">
    <div class="settings-intro">
      <h3>${icon('sparkles')} AI</h3>
      <p>Admin view of the server AI and the AI key options. Normal accounts only see the own-key form.</p>
    </div>
    ${aiPlanPanel(app)}
    <div class="ai-config-status ${ready ? 'is-on' : ''}">
      <span class="chat-status-dot ${ready ? 'is-online' : ''}"></span>
      <div>
        <strong>${ready ? 'Server AI is ready' : online ? 'Server AI is not set up yet' : 'Offline — AI works again when you reconnect'}</strong>
        <span>${ready ? `Provided by ${esc(provider)}${model ? ` · model ${esc(model)}` : ''}. Admin accounts can use it when no own key is saved.` : 'Set up AI in the Admin panel.'}</span>
      </div>
    </div>
    ${aiOwnKeyPanel(app)}
    <div class="settings-note">${icon('shield-check')} <span><strong>Privacy:</strong> with your own key, prompts go from this device straight to your provider. Admin accounts without an own key use the server AI.</span></div>
  </div>`;
}

function dataPanel(app: App): string {
  const check = app.ui.updateCheck;
  const mobile = isMobileShell();
  const appShell = isTauri();
  const upd = app.ui.appUpdate;
  const busy = check.loading || upd.checking;
  const online = isOnline();
  const backups = listLocalBackups();
  const shell = isTauri() ? 'This app' : 'This browser copy';
  const admin = app.ui.serverAdmin;
  const accountIsAdmin = Boolean(app.ui.account?.is_admin);
  const updatesText = appShell
    ? upd.available
      ? `Version ${upd.latestVersion} is ready. Press Update app to install it. Your work stays on this device.`
      : `Keystone checks for a newer app when it starts and when you return to it. You have v${app.version}.`
          : accountIsAdmin
      ? `Open the Admin panel to check for updates, rebuild and restart the server. You have Keystone v${app.version}.`
      : `Updates are managed for this server. You have Keystone v${app.version}.`;
  const adminEmail = app.ui.account?.user?.email || '';
  const adminSummary = serverAdminSummary(app);
  const adminLog = admin.status?.log_tail || '';
  const updatesError = appShell ? upd.error || (check.ok === false ? check.message : '') : '';
  const updatesOk = appShell ? (upd.available ? '' : upd.message && !upd.error ? upd.message : '') : '';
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
      <div class="version-card"><span class="version-label">Your workspace</span><strong>${plural(app.ws.cards.filter((c) => !c.deleted).length, 'card')}</strong><small>${plural(app.ws.notes.filter((n) => !n.deleted).length, 'note')} · ${plural(app.ws.tasks.filter((t) => !t.deleted).length, 'task')}</small></div>
    </div>
    ${accountIsAdmin || appShell ? `<div class="update-row">
      <div><strong>${icon('refresh-cw')} Updates</strong><span>${updatesText}</span></div>
      <div class="head-actions" style="width:auto">
        ${appShell && upd.available ? `<button type="button" class="btn btn-primary btn-sm" data-action="app-update-install" ${upd.installing ? 'disabled' : ''}>${icon(upd.installing ? 'loader-circle' : 'download', upd.installing ? 'spin' : '')} ${upd.installing ? 'Downloading…' : 'Update app'}</button>` : ''}
        <button type="button" class="btn btn-secondary btn-sm" data-action="check-updates" ${busy ? 'disabled' : ''}>${icon(busy ? 'loader-circle' : 'refresh-cw', busy ? 'spin' : '')} ${busy ? 'Checking…' : 'Check now'}</button>
      </div>
    </div>` : ''}
    ${appShell && updatesError ? `<div class="ai-test-result is-error">${icon('circle-alert')} <span>${esc(updatesError)}</span></div>` : ''}
    ${appShell && updatesOk ? `<div class="ai-test-result is-ok">${icon('circle-check')} <span>${esc(updatesOk)}</span></div>` : ''}
    ${accountIsAdmin && check.message && !appShell ? `<div class="ai-test-result ${check.ok === true ? 'is-ok' : check.ok === false ? 'is-error' : ''}">${icon(check.ok === true ? 'circle-check' : check.ok === false ? 'circle-alert' : 'info')} <span>${esc(check.message)}</span></div>` : ''}
    <div class="settings-block student-backup-block">
      <div class="settings-block-head"><h3>${icon('archive')} Backup</h3><span>One file · study data + profile + settings</span></div>
      <p class="field-help">Save everything in one file: subjects, cards, notes, tasks, review history, calendar, revision plan, practice mistakes, streaks, profile picture, bio, tags, badges, privacy switches, theme and notification settings. Restore it on a new phone, laptop or browser to pick up where you left off. Your AI API key is never written into a backup.</p>
      <div class="head-actions backup-actions" style="width:auto">
        <button type="button" class="btn btn-primary" data-action="account-backup">${icon('download')} Save backup file</button>
        <button type="button" class="btn btn-secondary" data-action="import-workspace">${icon('upload')} Restore from file</button>
        <input type="file" id="import-workspace-input" accept=".json,application/json,.keystone" hidden />
      </div>
      ${app.ui.importErrorSettings ? `<p class="form-error">${icon('circle-alert')} ${esc(app.ui.importErrorSettings)}</p>` : ''}
      <p class="field-help">${icon('cloud')} <span>On a new device you can also press <strong>Restore a backup</strong> on the welcome screen. If you are signed in with cloud sync on, the restored copy also updates your account.${app.ui.account ? '' : ' Signed out? The file still restores on this device.'}</span></p>
    </div>
    <div class="data-grid">
      <div class="data-card">
        <span class="data-icon">${icon('file-down')}</span>
        <div><strong>Offline transfer</strong><p>Create or open a <code>.keystone</code> file to merge records offline by USB cable or Bluetooth.</p></div>
        <button type="button" class="btn btn-secondary btn-sm" data-action="handoff-export">${icon('file-down')} Create file</button>
      </div>
      <div class="data-card">
        <span class="data-icon">${icon('cloud')}</span>
        <div><strong>Sync &amp; account</strong><p>Log in, sync now to check for updates, use offline sync, or keep your work on this device.</p></div>
        <button type="button" class="btn btn-secondary btn-sm" data-action="open-sync">${icon('user-round')} Open sync</button>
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
      <p class="field-help">Backups are stored on this device only and work offline. Restoring replaces this device's workspace and device data; synced copies on other devices are untouched.</p>
    </div>
    ${mobile ? `<div class="settings-block">
      <div class="settings-block-head"><h3>${icon('layout-grid')} Home screen widgets</h3><span>School day · Tasks · Calendar</span></div>
      <p class="field-help">Add Keystone widgets to your home screen. The School day widget shows today's lessons, or “No lessons today” and then the next school days with lessons. The Tasks widget shows work due today or overdue, then later tasks by day. Scroll down a widget to see more days. Tap a widget to open that page. Widgets update when you open Keystone or change your work.</p>
      <div class="head-actions" style="width:auto;margin-top:10px">
        <button type="button" class="btn btn-secondary btn-sm" data-action="pin-widget" data-widget="timetable">${icon('clock')} Add School day widget</button>
        <button type="button" class="btn btn-secondary btn-sm" data-action="pin-widget" data-widget="tasks">${icon('list-checks')} Add Tasks widget</button>
        <button type="button" class="btn btn-secondary btn-sm" data-action="pin-widget" data-widget="calendar">${icon('calendar-days')} Add Calendar widget</button>
      </div>
    </div>` : ''}
    <div class="settings-block pwa-block">
      <div class="settings-block-head"><h3>${icon('smartphone')} Install app &amp; offline use</h3><span>${esc(deviceSummary())}</span></div>
      ${pwaInfo().mode === 'browser'
        ? `<p class="field-help">Keystone runs as a web app (PWA). Install it on this device for a full-screen app icon, faster start and offline use. Your study data stays on the device and syncs when you reconnect.</p>
          <ol class="pwa-steps">${installSteps().map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
          ${pwaInfo().ios ? '' : `<div class="head-actions" style="width:auto;margin-top:10px"><button type="button" class="btn btn-primary btn-sm" data-action="pwa-install">${icon('download')} ${pwaInfo().canInstall ? 'Install Keystone' : 'Install from browser menu'}</button></div>`}`
        : `<p class="field-help">${pwaInfo().mode === 'installed' ? 'Keystone is installed on this device. It opens like an app and works offline. Study data and focus sessions stay on the device and sync with your account when you reconnect.' : 'You are using the packaged Keystone app. It already works offline, starts fast and holds every feature.'}</p>`}
    </div>
    <div class="danger-zone">
      <div><strong>${icon('triangle-alert')} Reset this device</strong><span>Erase the workspace stored in this browser and start setup again. Export first!</span></div>
      <button type="button" class="btn btn-danger btn-sm" data-action="ask-reset">${icon('trash-2')} Reset…</button>
    </div>
    ${accountIsAdmin ? `<div class="settings-block server-admin-block">
      <div class="settings-block-head"><h3>${icon('shield-check')} Admin panel</h3><span>Signed in as ${esc(adminEmail || 'admin')}</span></div>
      <p class="field-help">Manage backups, accounts, the AI provider, feedback and server maintenance in one place.</p>
      <div class="head-actions" style="width:auto;margin-top:10px">
        <button type="button" class="btn btn-primary btn-sm" data-action="open-admin">${icon('shield-check')} Open admin panel</button>
      </div>
    </div>` : ''}
  </div>`;
}

function aboutPanel(app: App): string {
  const features = [
    { icon: 'brain-circuit', title: 'FSRS-inspired recall', text: 'Stability, difficulty and retrievability drive every interval, with learning steps, undo and interleaved Smart Mix.' },
    { icon: 'graduation-cap', title: 'Every GCSE subject', text: 'Every core tier and 40+ option subjects, from Sciences and History to IT, Food Prep, Graphics, PE and Health & Social Care.' },
    { icon: 'notebook-tabs', title: 'Obsidian-ready notes', text: 'Markdown, frontmatter, wikilinks, backlinks, tags, outlines and two-way vault sync.' },
    { icon: 'sparkles', title: 'AI tutor with your own key', text: 'Tutor chat, hints, answer explanations and flashcard generation with your own AI API key, stored only on this device.' },
    { icon: 'cloud', title: 'One account, every device', text: 'Log in to sync automatically, opt out of server storage, keep a full backup, or move work offline by USB cable or Bluetooth with an offline sync file.' },
    { icon: 'list-checks', title: 'Tasks and focus', text: 'Subject-linked tasks, estimates, priorities, a daily plan and a built-in focus timer.' },
  ];
  const touchUI = isTouchUI();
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
      <span class="about-logo">${brandMark()}</span>
      <div>
        <h3>Keystone <small>v${esc(app.version)}</small></h3>
        <p>A calm, offline-first GCSE revision tool. Built in Rust: one core for the web (WebAssembly), the Windows and Android app (Tauri), and the sync server (Axum).</p>
      </div>
    </div>
    <div class="about-features">
      ${features.map((f) => `<div class="about-feature"><span>${icon(f.icon)}</span><div><strong>${esc(f.title)}</strong><p>${esc(f.text)}</p></div></div>`).join('')}
    </div>
    <div class="settings-block">
      <div class="settings-block-head"><h3>${icon('circle-play')} Guided tour</h3><span>New navigation</span></div>
      <p class="field-help">Take the tour again to see what each tab holds: Home, Plan, Timer, Study, Practice and More.</p>
      <button type="button" class="btn btn-secondary btn-sm" data-action="tour-start">${icon('sparkles')} Replay tutorial</button>
    </div>
    ${touchUI
      ? `<div class="settings-block"><div class="settings-block-head"><h3>${icon('smartphone')} Made for touch</h3><span>Phone and tablet</span></div><p class="field-help">Every button works with a tap. There are no keyboard shortcuts to learn on this device. The timetable, revision plan, notes and practice history stay in sync with your other devices when you are online, and everything works offline.</p></div>`
      : `<div class="settings-block">
      <div class="settings-block-head"><h3>Keyboard shortcuts</h3><span>Work faster without the mouse</span></div>
      <div class="shortcut-list">
        ${shortcuts.map(([keys, desc]) => `<div class="shortcut-row"><span>${esc(desc)}</span><span class="shortcut-keys">${keys.split(' / ').map((k) => `<kbd>${esc(k)}</kbd>`).join('')}</span></div>`).join('')}
      </div>
    </div>`}
    <div class="settings-block">
      <div class="settings-block-head"><h3>${icon('shield-check')} Legal</h3><span>Terms, licence and privacy</span></div>
      <p class="field-help">Read the rules for using Keystone, the software licence and how your data is handled. These pages open in a new tab.</p>
      <div class="head-actions" style="width:auto;margin-top:10px">
        <a class="btn btn-secondary btn-sm" href="/terms.html" target="_blank" rel="noopener">${icon('file-text')} Terms and Conditions ${icon('external-link')}</a>
        <a class="btn btn-secondary btn-sm" href="/eula.html" target="_blank" rel="noopener">${icon('book-open')} EULA ${icon('external-link')}</a>
        <a class="btn btn-secondary btn-sm" href="/privacy.html" target="_blank" rel="noopener">${icon('shield-check')} Privacy Policy ${icon('external-link')}</a>
      </div>
    </div>
    <p class="modal-note">${icon('heart')} <span>Made for students revising for GCSEs. Exam boards are a guide — always check your school's options booklet and the exam board's website. AI answers can be wrong: verify them.</span></p>
  </div>`;
}

export function renderSettingsModal(app: App): string {
  const tab = app.ui.settingsTab;
  const tabs: { id: typeof tab; label: string; icon: string }[] = [
    { id: 'profile', label: 'Profile & subjects', icon: 'user-round' },
    { id: 'personalisation', label: 'Personalisation', icon: 'palette' },
    { id: 'notifications', label: 'Notifications', icon: 'bell' },
    { id: 'emails', label: 'Emails', icon: 'mail' },
    { id: 'security', label: 'Security', icon: 'shield-check' },
    { id: 'timetable', label: 'Timetable', icon: 'calendar-days' },
    { id: 'ai', label: 'AI', icon: 'sparkles' },
    { id: 'data', label: 'Data & updates', icon: 'database' },
    { id: 'about', label: isTouchUI() ? 'About' : 'About & shortcuts', icon: 'info' },
  ];
  return `<div class="modal-backdrop" data-action="modal-backdrop">
    <div class="modal modal-xl" role="dialog" aria-modal="true" aria-label="Settings">
      ${modalHeader('Settings', 'Settings')}
      <div class="settings-layout">
        <nav class="settings-nav" aria-label="Settings sections">
          ${tabs.map((t) => `<button type="button" class="settings-nav-item ${tab === t.id ? 'is-active' : ''}" data-action="settings-tab" data-tab="${t.id}">${icon(t.icon)} <span>${t.label}</span></button>`).join('')}
          <div class="settings-nav-foot">${icon('shield-check')}<span>Your data stays on your device unless you sign in and keep cloud sync on.</span></div>
        </nav>
        <div class="settings-content">
          ${tab === 'profile' ? profilePanel(app) : tab === 'personalisation' ? personalisationPanel(app) : tab === 'notifications' ? notificationsPanel(app) : tab === 'emails' ? emailsPanel(app) : tab === 'security' ? securityPanel(app) : tab === 'timetable' ? timetablePanel(app) : tab === 'ai' ? aiPanel(app) : tab === 'data' ? dataPanel(app) : aboutPanel(app)}
        </div>
      </div>
    </div>
  </div>`;
}
