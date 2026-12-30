// School timetable setup card: remember when the student hides it, and make sure a
// new user gets one friendly notification about the optional .ics import.

export const TIMETABLE_SETUP_DISMISSED_KEY = 'keystone.timetable.setupDismissed';
export const TIMETABLE_SETUP_NOTIFIED_KEY = 'keystone.notify.timetableSetup.v1';

function readFlag(key: string): boolean {
  try {
    return localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

function writeFlag(key: string, on: boolean): void {
  try {
    if (on) localStorage.setItem(key, '1');
    else localStorage.removeItem(key);
  } catch {
    /* storage blocked: the card still hides for this session */
  }
}

/** True when the student hid the “Add your school timetable” card on Calendar. */
export function isSetupDismissed(): boolean {
  return readFlag(TIMETABLE_SETUP_DISMISSED_KEY);
}

/** Hide the setup card. It can be shown again in Settings → Timetable. */
export function dismissSetup(): void {
  writeFlag(TIMETABLE_SETUP_DISMISSED_KEY, true);
}

/** Show the setup card again on Calendar. */
export function restoreSetup(): void {
  writeFlag(TIMETABLE_SETUP_DISMISSED_KEY, false);
}

/** True once the new-user timetable notification has been queued. */
export function timetableSetupNotified(): boolean {
  return readFlag(TIMETABLE_SETUP_NOTIFIED_KEY);
}

export function markTimetableSetupNotified(): void {
  writeFlag(TIMETABLE_SETUP_NOTIFIED_KEY, true);
}

/** Step-by-step help for getting a school .ics file. Shared by Calendar and Settings. */
export function timetableSetupHelpHtml(): string {
  return `<details class="cal-setup-help">
    <summary>How do I get my .ics file?</summary>
    <ol class="cal-setup-steps">
      <li><strong>Find your school calendar.</strong> Look on your school website, ClassCharts, Google Classroom, Microsoft Teams or your school's calendar app. If you cannot find it, ask the school office for the calendar <code>.ics</code> file or link.</li>
      <li><strong>Download the <code>.ics</code> file.</strong>
        <ul>
          <li><strong>Google Calendar:</strong> open Settings → Import &amp; export → Export. Unzip the download, then choose the school calendar's <code>.ics</code> file.</li>
          <li><strong>Outlook or Teams:</strong> open Calendar settings → Shared calendars → Publish a calendar (or File → Save calendar) and download the <code>.ics</code> file. If you have an ICS link, open it in your browser and save the file.</li>
          <li><strong>School website or app:</strong> look for “Subscribe”, “Export”, “Download calendar” or “Add to calendar” and save the <code>.ics</code> file to this device.</li>
        </ul>
      </li>
      <li><strong>Come back and press “Choose .ics file”.</strong> Pick the file you saved. Your lessons then show beside your revision blocks.</li>
      <li><strong>Optional:</strong> You can turn the school timetable off or remove it later in Timetable settings. You can also hide this card and show it again from Settings → Timetable.</li>
    </ol>
    <p class="cal-setup-help-note">You can plan without a school timetable. Keystone still builds revision blocks around your subjects and tasks.</p>
  </details>`;
}
