// Read a school calendar file picked by the student.
//
// Accepts a plain .ics file or the .zip file that Google Calendar exports
// (My calendars → ... → Export). The zip is opened on this device, so the
// student never has to unzip it first. If the zip holds more than one
// calendar, every calendar with timed events is offered as a choice.
import { unzipSync } from 'fflate';
import type { App } from './app';
import { importIcsText, saveCalendar, type SchoolCalendar } from './revision';
import type { Subject } from './types';
import { plural } from './ui';

export interface CalendarFileChoice {
  /** Inner file name (or the chosen file name for a plain .ics). */
  name: string;
  /** Raw iCalendar text, ready to store or import. */
  text: string;
  /** Number of timed events found. */
  events: number;
  calendar: SchoolCalendar;
}

export type CalendarFileRead =
  | { status: 'ok'; choice: CalendarFileChoice }
  | { status: 'pick'; choices: CalendarFileChoice[] }
  | { status: 'error'; message: string };

const MAX_ZIP_ENTRIES = 60;
const MAX_ZIP_BYTES = 40 * 1024 * 1024;

function isIcsName(name: string): boolean {
  const clean = name.replace(/\\/g, '/');
  if (clean.startsWith('__MACOSX/')) return false;
  const base = clean.split('/').pop() || '';
  return /\.ics$/i.test(base) && !base.startsWith('.');
}

function cleanEntryName(name: string): string {
  const base = name.replace(/\\/g, '/').split('/').pop() || 'school-calendar.ics';
  return base.slice(0, 120) || 'school-calendar.ics';
}

function decodeText(bytes: Uint8Array): string {
  return new TextDecoder('utf-8').decode(bytes).replace(/^\uFEFF/, '');
}

function looksLikeZip(bytes: Uint8Array): boolean {
  return bytes.length > 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && (bytes[2] === 0x03 || bytes[2] === 0x05 || bytes[2] === 0x07);
}

/** Read and check a calendar file (.ics or .zip). Never throws. */
export async function readCalendarFile(file: File, catalog: Subject[], now = Date.now()): Promise<CalendarFileRead> {
  let bytes: Uint8Array;
  try {
    bytes = new Uint8Array(await file.arrayBuffer());
  } catch {
    return { status: 'error', message: 'Could not read that file. Choose a school calendar .ics or .zip file.' };
  }
  const lower = (file.name || '').toLowerCase();
  const zipped = lower.endsWith('.zip') || looksLikeZip(bytes);
  if (!zipped) {
    const text = decodeText(bytes);
    const res = importIcsText(text, catalog, now, file.name || 'school-calendar.ics');
    if (!res.ok) return { status: 'error', message: res.error };
    return {
      status: 'ok',
      choice: { name: file.name || 'school-calendar.ics', text, events: res.calendar.events.length, calendar: res.calendar },
    };
  }
  if (bytes.byteLength > MAX_ZIP_BYTES) {
    return { status: 'error', message: 'That zip file is too large. Export the calendar again and choose the new .zip file.' };
  }
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(bytes) as Record<string, Uint8Array>;
  } catch {
    return { status: 'error', message: 'Could not open that zip file. Download it again from Google Calendar, then choose the new .zip file.' };
  }
  const names = Object.keys(files).filter(isIcsName).slice(0, MAX_ZIP_ENTRIES);
  const choices: CalendarFileChoice[] = [];
  let firstError = '';
  for (const entry of names) {
    let text = '';
    try {
      text = decodeText(files[entry]);
    } catch {
      continue;
    }
    if (!/BEGIN:VCALENDAR/i.test(text)) continue;
    const res = importIcsText(text, catalog, now, cleanEntryName(entry));
    if (!res.ok) {
      if (!firstError) firstError = res.error;
      continue;
    }
    // Skip empty calendars (for example a calendar with only all-day birthdays).
    if (res.calendar.events.length === 0) continue;
    choices.push({ name: cleanEntryName(entry), text, events: res.calendar.events.length, calendar: res.calendar });
  }
  if (choices.length === 0) {
    return {
      status: 'error',
      message: firstError || 'That zip file has no calendar with timed lessons inside. Export your school calendar from Google Calendar and choose the new .zip file.',
    };
  }
  choices.sort((a, b) => b.events - a.events || a.name.localeCompare(b.name));
  if (choices.length === 1) return { status: 'ok', choice: choices[0] };
  return { status: 'pick', choices };
}

/** Save an imported school calendar and show the result in Settings → Timetable. */
export function finishCalendarImport(app: App, name: string, calendar: SchoolCalendar): void {
  saveCalendar(calendar);
  app.ui.timetable.weekOffset = 0;
  const mapped = calendar.events.filter((e) => e.k).length;
  const message = `Imported ${plural(calendar.events.length, 'event')} from ${name} (${mapped} matched to subjects). School timetable is on.`;
  app.ui.timetableNotice = { message, ok: true };
  app.toast('School calendar imported. Timetable on.', 'success');
  app.ui.modal = 'settings';
  app.ui.settingsTab = 'timetable';
  app.render();
}

/** Apply the calendar the student picked from a Google Calendar .zip export. */
export function pickCalendarChoice(app: App, index: number): void {
  const pick = app.ui.calendarPick;
  const choice = pick?.choices[index];
  if (!pick || !choice) return;
  app.ui.calendarPick = null;
  if (pick.source === 'onboarding') {
    const d = app.ui.onboarding;
    if (!d) {
      app.ui.modal = null;
      app.render();
      return;
    }
    const mapped = choice.calendar.events.filter((e) => e.k).length;
    d.timetableName = choice.name;
    d.timetableText = choice.text;
    d.timetableError = '';
    d.error = '';
    d.timetableInfo = `${plural(choice.events, 'timed event')} ready${mapped ? ` · ${mapped} linked to your subjects` : ''}`;
    app.ui.modal = null;
    app.render();
    return;
  }
  finishCalendarImport(app, choice.name, choice.calendar);
}
