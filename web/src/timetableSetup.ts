// Help for importing a school timetable from an .ics file. Shown in the Settings
// timetable import popup and in step 4 of the setup wizard.

/** Step-by-step help for getting a school .ics file. */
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
      <li><strong>Come back and choose the file.</strong> Pick the file you saved. Timed events become lessons and all-day events are ignored; lesson names such as “Maths” or “Chemistry” link to your Keystone subjects.</li>
      <li><strong>Change it later:</strong> replace, turn off or remove the school timetable any time from Settings → Timetable.</li>
    </ol>
    <p class="cal-setup-help-note">You can plan without a school timetable. Keystone still builds revision blocks around your subjects and tasks.</p>
  </details>`;
}
