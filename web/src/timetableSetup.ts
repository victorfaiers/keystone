// Step-by-step help for getting a school timetable from Google Calendar.
// Shown in the wizard popup (press Continue without a file), in the Settings
// import popup and in the Timetable tab. Each step has a small picture so a
// student can follow it without guessing where the buttons are.
import { icon } from './ui';

const GOOGLE_CALENDAR_URL = 'https://calendar.google.com';
const GOOGLE_EXPORT_URL = 'https://calendar.google.com/calendar/u/0/r/settings/export';

/** Picture 1: open Google Calendar in a web browser on a computer. */
function artOpenCalendar(): string {
  return `<figure class="tt-art">
    <div class="tt-art-window" aria-hidden="true">
      <div class="tt-art-bar">
        <span class="tt-art-dots"><i></i><i></i><i></i></span>
        <span class="tt-art-url">calendar.google.com</span>
      </div>
      <div class="tt-art-body tt-art-open">
        <span class="tt-art-cal-logo">31</span>
        <div class="tt-art-open-copy">
          <strong>Google Calendar</strong>
          <small>Sign in to continue to your calendar</small>
        </div>
        <span class="tt-art-btn is-ghost">Sign in</span>
      </div>
    </div>
    <figcaption>Type calendar.google.com in a browser on a computer or laptop.</figcaption>
  </figure>`;
}

/** Picture 2: pick the school account on the Google sign-in screen. */
function artSignIn(): string {
  return `<figure class="tt-art">
    <div class="tt-art-window" aria-hidden="true">
      <div class="tt-art-bar">
        <span class="tt-art-dots"><i></i><i></i><i></i></span>
        <span class="tt-art-url">accounts.google.com</span>
      </div>
      <div class="tt-art-body tt-art-accounts">
        <span class="tt-art-accounts-title">Choose an account</span>
        <div class="tt-art-account-row is-other"><span class="tt-art-avatar">P</span><span><strong>Personal account</strong><small>you@gmail.com</small></span></div>
        <div class="tt-art-account-row is-picked"><span class="tt-art-avatar">S</span><span><strong>School account</strong><small>you@school.org.uk</small></span><span class="tt-art-pin">${icon('mouse-pointer-click')} Pick this one</span></div>
      </div>
    </div>
    <figcaption>Sign in with your school account. If Google shows more than one account, choose the school one.</figcaption>
  </figure>`;
}

/** Picture 3: the My calendars list with the three-dot menu open. */
function artFindCalendar(): string {
  return `<figure class="tt-art">
    <div class="tt-art-window tt-art-window-narrow" aria-hidden="true">
      <div class="tt-art-side">
        <div class="tt-art-side-head"><span>My calendars</span><i>+</i></div>
        <div class="tt-art-cal-row"><span class="tt-art-swatch is-school"></span><span>School timetable</span><b class="tt-art-kebab">⋮</b></div>
        <div class="tt-art-menu">
          <span>Settings and sharing</span>
        </div>
        <div class="tt-art-cal-row is-dim"><span class="tt-art-swatch is-home"></span><span>Home</span></div>
        <div class="tt-art-cal-row is-dim"><span class="tt-art-swatch is-bday"></span><span>Birthdays</span></div>
      </div>
    </div>
    <figcaption>In the left sidebar, scroll to <strong>My calendars</strong>. Point at your school calendar, click <strong>⋮</strong> (the three dots) on its right, then click <strong>Settings and sharing</strong>.</figcaption>
  </figure>`;
}

/** Picture 4: the Import &amp; export settings page with the Export button. */
function artExport(): string {
  return `<figure class="tt-art">
    <div class="tt-art-window" aria-hidden="true">
      <div class="tt-art-settings">
        <div class="tt-art-settings-nav">
          <span>General</span>
          <span>Calendars</span>
          <span class="is-picked">Import &amp; export</span>
        </div>
        <div class="tt-art-settings-main">
          <strong>Import &amp; export</strong>
          <div class="tt-art-export-row">
            <span class="tt-art-export-copy"><b>Export</b><small>Google downloads a .zip file of your calendars</small></span>
            <span class="tt-art-btn is-picked">Export <i class="tt-art-cursor">${icon('mouse-pointer-click')}</i></span>
          </div>
        </div>
      </div>
    </div>
    <figcaption>In Settings, click <strong>Import &amp; export</strong> on the left, then click <strong>Export</strong>. Google downloads a <code>.zip</code> file. Keep it zipped: Keystone opens it for you.</figcaption>
  </figure>`;
}

/**
 * The four illustrated Google Calendar steps plus the Keystone step.
 * `links` shows the two shortcut buttons (Google Calendar and its Export page).
 */
export function timetableGuideHtml(links = true): string {
  return `<div class="tt-guide">
    <ol class="tt-guide-steps">
      <li class="tt-guide-step">
        <span class="tt-guide-num">1</span>
        <div class="tt-guide-copy">
          <strong>Go to Google Calendar</strong>
          <p>Open <a href="${GOOGLE_CALENDAR_URL}" target="_blank" rel="noopener">calendar.google.com</a> in a web browser on a computer or laptop. You cannot export a calendar from the Google Calendar phone app.</p>
          ${artOpenCalendar()}
        </div>
      </li>
      <li class="tt-guide-step">
        <span class="tt-guide-num">2</span>
        <div class="tt-guide-copy">
          <strong>Sign in with your school account</strong>
          <p>Use the Google account your school gave you. If you have more than one Google account, pick the school one.</p>
          ${artSignIn()}
        </div>
      </li>
      <li class="tt-guide-step">
        <span class="tt-guide-num">3</span>
        <div class="tt-guide-copy">
          <strong>Open your main school calendar</strong>
          <p>Look at the left sidebar and scroll down to <strong>My calendars</strong>. Find the calendar with your lessons. Click the <strong>three dots (⋮)</strong> on the right of its name (they show when you point at the name), then click <strong>Settings and sharing</strong>.</p>
          ${artFindCalendar()}
        </div>
      </li>
      <li class="tt-guide-step">
        <span class="tt-guide-num">4</span>
        <div class="tt-guide-copy">
          <strong>Export it</strong>
          <p>In Settings, click <strong>Import &amp; export</strong> on the left. You can go straight there with <a href="${GOOGLE_EXPORT_URL}" target="_blank" rel="noopener">Google Calendar export settings</a>. Click <strong>Export</strong> and Google downloads a <code>.zip</code> file of your calendars.</p>
          ${artExport()}
        </div>
      </li>
      <li class="tt-guide-step">
        <span class="tt-guide-num">5</span>
        <div class="tt-guide-copy">
          <strong>Choose the file in Keystone</strong>
          <p>Choose that <code>.zip</code> file here — you do not need to unzip it. Keystone finds the <code>.ics</code> calendar inside. If the zip holds more than one calendar, pick your school calendar from the list. Timed lessons become your timetable; all-day events are ignored.</p>
        </div>
      </li>
    </ol>
    ${links ? `<div class="tt-guide-links">
      <a class="btn btn-secondary btn-sm" href="${GOOGLE_CALENDAR_URL}" target="_blank" rel="noopener">${icon('external-link')} Open Google Calendar</a>
      <a class="btn btn-secondary btn-sm" href="${GOOGLE_EXPORT_URL}" target="_blank" rel="noopener">${icon('download')} Open Google Calendar export</a>
    </div>` : ''}
  </div>`;
}

/** Collapsible help inside the Settings import popup and the Timetable tab. */
export function timetableSetupHelpHtml(): string {
  return `<details class="cal-setup-help">
    <summary>How do I get my .ics or .zip file?</summary>
    ${timetableGuideHtml(true)}
    <p class="cal-setup-help-note">You can plan without a school timetable. Keystone still builds revision blocks around your subjects and tasks, and you can plan your week by hand in Calendar → Edit weekly plan.</p>
  </details>`;
}
