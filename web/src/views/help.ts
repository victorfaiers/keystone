import type { App } from '../app';
import { loadNotices } from '../examStore';
import { esc, icon, renderMarkdown } from '../ui';
import { isTouchUI } from '../vault';

const TOPICS: { id: string; label: string; title: string; body: string }[] = [
  {
    id: 'start',
    label: 'Start here',
    title: 'Your study desk',
    body: [
      '**Home** shows what is due today. **Tasks** holds every list: brain dump, homework and study tasks. **Calendar** has your school timetable and revision blocks. **Study** runs focus sessions with your next tasks and subjects.',
      '**Subjects** groups everything for your subjects: subject pages, the RAG tracker, knowledge organisers and flashcards.',
      '**Practice** groups exam practice and progress. **Vault** holds notes and **Tutor** answers questions from your organisers.',
      '- Press **Ctrl K** (or **⌘ K**) to jump anywhere.',
      '- Press **?** to open this help page.',
      '- Switch theme and add your exam boards in **Settings**.',
    ].join('\n\n'),
  },
  {
    id: 'tasks',
    label: 'Tasks',
    title: 'Tasks, lists and homework weeks',
    body: [
      '**Tasks** has its own section. Use **Brain dump** to type several tasks at once, one per line. Use **Homework** for class homework and **Study plan** for revision jobs. Press **New list** to make your own lists.',
      'Open a task and switch its type to **Homework** to set a booklet **week**, for example Week 1. Turn on **Repeats every week** and the week number and due date move on by one every Monday: Week 1 this week becomes Week 2 next week. Tick it off and it comes back next week with the new week number.',
      'Link a task to a subject and a RAG subtopic. Press **Start** to run the focus timer on it. On the Calendar you can drag a task onto a revision block or book a time for it. On Android, the School day widget shows the lessons for today, or “No lessons today” and then the next school days — scroll down to see later days. The Tasks widget shows homework due today or overdue, then later tasks, and you can scroll down for more. It also shows week numbers for homework that repeats every week.',
    ].join('\n\n'),
  },
  {
    id: 'calendar',
    label: 'Calendar',
    title: 'Plan your week on the Calendar',
    body: [
      'The Calendar shows your school lessons (from your imported `.ics` file or Google Calendar `.zip` export) next to your revision blocks, your own events and the time you book for tasks. Use the arrows to move a week and **This week** to come back.',
      'Press **Timetable editor** (or the **+** and settings buttons beside the week arrows) to build your normal week. Drag Scratch-style blocks from the side palette onto the Monday-to-Sunday grid: **Studying** and **Homework** are always 20 minutes, and the app asks which subject a study block is for. Hold on empty time and drag to select an area, then mark it **At school**, **At club**, **Free to study** (fills with 20-minute study blocks), **Lunch / Dinner** or **Clear**. Set your wake-up time and back-from-school time at the top; it repeats every week and works without a school calendar file.',
      'Click or tap any free time to open the **task tray**. Drag a task onto a revision block to link it to that block, or drop it on free time to book that slot. On a phone, tap a task, then tap a block or time. You can also type a new task in the tray.',
      'Press the **+** button beside the week arrows to add your own event. Click or tap any event or booked task block to edit its time, mark the task done or remove it from the timetable.',
      'Click or tap a revision block to change its subject, link a task or subtopic, or type a **new task** for that block. Keystone adds the task to Study plan and links it to the block. Generated revision blocks stay clear of lessons and your own events.',
      'Open **Timetable editor → Subject priorities** to set each subject to **Light**, **Normal**, **High** or **Paused**: Keystone then works out how many revision blocks fill each school day and each free day, and which subjects get the most. Press **How to plan** at the bottom of the calendar for quick tips.',
      'Your events and booked tasks sync to your account like your revision plan.',
      'To use your school timetable in your home Google account, open **Settings → Timetable → Google Calendar · export**.',
    ].join('\n\n'),
  },
  {
    id: 'practice',
    label: 'Exam practice',
    title: 'How practice works',
    body: [
      '1. Pick a subject, paper and tier. Filter by topic, then start a **full paper** or a **quick practice** set.',
      '2. Each question has its own page. Write your answer, then reveal the mark scheme to tick each mark point you earned.',
      '3. Use **Get a hint** or **Organiser** while you work. Both stay available without leaving the question.',
      '4. For English and History essays, write in the essay workspace and use the **Grade 9 coach**. It asks why, tests your argument and does not nag about minor vocabulary.',
      '5. **Mark with AI** checks your answer strictly against the mark scheme. You can still adjust the ticks yourself.',
      '6. Finish the set to save your score, add missed points to the **mistake bank** and update **readiness**.',
      'Your current attempt saves automatically. Close the tab and use **Resume** when you return.',
    ].join('\n\n'),
  },
  {
    id: 'cover',
    label: 'Cover & Check',
    title: 'Test recall with Cover & Check',
    body: [
      'Open any knowledge organiser and choose **Cover & Check**. The organiser hides its key points so you can test yourself from memory.',
      '1. Write or say everything you remember. You can start a **2 minute timer**, but it is optional.',
      '2. Choose **Show organiser**, then tick each point you actually recalled.',
      '3. Finish the check to see your score, the points you missed and when to try again.',
      'Cover & Check works offline. It does not mark your wording: you decide what you recalled. Results appear in **Progress** so you can see which organisers need another pass.',
    ].join('\n\n'),
  },
  {
    id: 'import',
    label: 'Import papers',
    title: 'Import your own past papers',
    body: [
      'Open **Exam practice → Import paper**. Upload a PDF, text file, Markdown or JSON file, or paste the paper and mark scheme straight from a website.',
      'The importer looks for numbered questions (`1.`, `2.`, `Question 1`) and mark scheme lines (`[2] point`, `point (2 marks)`, or bullets).',
      'Check every question before saving. You can edit the question text, marks, type and mark scheme, and add or remove questions.',
      'Set a question type to **Essay** for extended writing, or change a question to a matching task and add pairs as `left => right` on each line.',
      '**Scanned PDFs** have no selectable text: copy the text from the PDF or paste it in instead.',
      'Imported papers stay on this device and are included in your backup.',
    ].join('\n\n'),
  },
  {
    id: 'markdown',
    label: 'Markdown',
    title: 'Write notes in Markdown',
    body: [
      'The Vault uses Markdown. Switch between **Live**, **Split** and **Markdown** at the top of a note.',
      '- `# Heading` or `## Heading` for sections',
      '- `**bold**`, `*italic*`, `` `code` ``',
      '- `- item` for bullets, `- [ ] task` for a checklist',
      '- `> quote` for a key quote or idea',
      '- `[[Note title]]` links to another note and creates backlinks',
      '- `#tag` adds a tag you can filter by',
      '- `[label](https://example.com)` for a link',
      'Use the toolbar buttons or type the syntax yourself. Live mode lets you click any formatted block to edit it.',
    ].join('\n\n'),
  },
  {
    id: 'progress',
    label: 'Progress',
    title: 'Mistakes, mocks and readiness',
    body: [
      '**Mistake bank**: every missed mark point from practice lands here. Retry a question, mark it resolved, or add mistakes from your own mock papers.',
      '**Mocks**: enter your score and the topics you lost marks on. The analysis shows your weakest topics and where the marks went.',
      '**Exam planner**: add each exam date. The planner shows a countdown and revision priorities built from your RAG ratings, mistakes and practice history.',
      '**Readiness** combines RAG ratings, organiser checks, practice accuracy and mock scores. It is a guide to what to revise next, not a predicted grade.',
      'Use **Settings → Profile & subjects** to add exam boards and your English set texts. Organisers and resources then put your course first.',
    ].join('\n\n'),
  },
  {
    id: 'offline',
    label: 'Offline & AI',
    title: 'Offline work and AI marking',
    body: [
      'The app works offline: flashcards, RAG ratings, knowledge organisers, Cover & Check, exam questions, marking against mark schemes, notes, timetable, revision plan and the mistake bank are all saved on this device. When you sign in they also sync to your account and merge with your other devices.',
      'Marking checks your answer against the mark scheme first and only asks AI for ambiguous wording and essays. Hints, essay coaching and the tutor need a connection and your own AI API key (Settings → AI, saved only on this device).',
      'AI marking is strict. It awards a mark only when the answer earns it and shows a reason for every mark point. Grade labels are indicative GCSE 9–1 estimates. Notes can become flashcards with one tap: open a note and press Flashcards.',
      'Logging in is separate from syncing. Without an account, your work stays in this browser. Open **Sync** to log in or create an account, press **Sync now** to send changes, reload updates and check for a newer version, or use **Offline sync** to move a file by USB or Bluetooth. **Social** holds friends, messages, statuses and friend streaks.',
    ].join('\n\n'),
  },
];

/**
 * Help text for the device in use. On phones and the Android app there are no keyboard
 * shortcuts, so those lines are replaced with touch-first guidance.
 */
function helpBodyForDevice(topic: { id: string; body: string }): string {
  if (!isTouchUI()) return topic.body;
  const body = topic.body.replace(/\bClick\b/g, 'Tap').replace(/\bclick\b/g, 'tap');
  if (topic.id !== 'start') return body;
  const kept = body
    .split('\n\n')
    .filter((line) => !/Ctrl K|⌘ K|Press \*\*\?\*\*/.test(line));
  kept.push('- Open **Help** any time from **More → Help**, or from **Settings**.');
  return kept.join('\n\n');
}

export function renderHelpModal(app: App): string {
  const current = TOPICS.find((t) => t.id === app.ui.helpTopic) || TOPICS[0];
  const body = helpBodyForDevice(current);
  return `<div class="modal-backdrop" data-action="modal-backdrop">
    <div class="modal help-modal" role="dialog" aria-modal="true" aria-label="Help">
      <header class="modal-head">
        <div><p class="eyebrow">Help</p><h2>${esc(current.title)}</h2></div>
        <button type="button" class="icon-btn" data-action="close-modal" aria-label="Close help">${icon('x')}</button>
      </header>
      <div class="help-tabs" role="tablist" aria-label="Help topics">
        ${TOPICS.map((t) => `<button type="button" role="tab" aria-selected="${t.id === current.id}" class="chip ${t.id === current.id ? 'is-active' : ''}" data-action="help-topic" data-topic="${t.id}">${esc(t.label)}</button>`).join('')}
      </div>
      <div class="help-body md-body">${renderMarkdown(body)}</div>
      <div class="modal-actions">
        <button type="button" class="btn btn-secondary" data-action="tour-start">${icon('sparkles')} Start the tour</button>
        <button type="button" class="btn btn-secondary" data-action="open-paper-import">${icon('file-up')} Import a paper</button>
        <button type="button" class="btn btn-secondary" data-action="open-feedback">${icon('message-square')} Send feedback</button>
        <button type="button" class="btn btn-primary" data-action="close-modal">Close</button>
      </div>
    </div>
  </div>`;
}

interface NoticeSpec {
  id: string;
  text: string;
  topic?: string;
  topicLabel?: string;
  /** Start the guided tour instead of opening a help article. */
  tour?: boolean;
}

export function renderNotices(app: App): string {
  if (app.ui.onboarding) return '';
  const seen = loadNotices();
  const notices: NoticeSpec[] = [];
  if (app.ui.route === 'home' && !seen.welcome) {
    notices.push({ id: 'welcome', text: 'New here? Take the one-minute tour to see where everything lives.', tour: true, topicLabel: 'Start the tour' });
  }
  if (app.ui.route === 'papers' && !seen.papers && app.ui.papers.view === 'library') {
    notices.push({ id: 'papers', text: 'Answer a question, reveal the mark scheme, then tick each mark point. Or import your own past paper.', topic: 'practice', topicLabel: 'How it works' });
  }
  if (app.ui.route === 'knowledge' && !seen.organisers) {
    notices.push({ id: 'organisers', text: 'Read an organiser, then use Cover & Check to test yourself without looking.', topic: 'cover', topicLabel: 'See how it works' });
  }
  if (app.ui.route === 'progress' && !seen.progress) {
    notices.push({ id: 'progress', text: 'Finish a practice set and this page fills with your mistake bank, readiness and exam plan.', topic: 'progress', topicLabel: 'How it works' });
  }
  if (notices.length === 0) return '';
  return `<div class="notice-stack">${notices.map((n) => `<div class="notice-bar" role="note">
    <span class="notice-icon">${icon('lightbulb')}</span>
    <span class="notice-text">${esc(n.text)}</span>
    ${n.tour ? `<button type="button" class="link-btn small" data-action="tour-start">${esc(n.topicLabel || 'Start the tour')}</button>` : n.topic ? `<button type="button" class="link-btn small" data-action="open-help" data-topic="${n.topic}">${esc(n.topicLabel || 'Learn more')}</button>` : ''}
    <button type="button" class="icon-btn subtle notice-close" data-action="notice-dismiss" data-id="${n.id}" aria-label="Dismiss notice">${icon('x')}</button>
  </div>`).join('')}</div>`;
}
