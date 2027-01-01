// The new top-level menu pages: Plan, Study, Practice and More.
// Each page previews its section's live data and links to the full pages.
import type { App } from '../app';
import '../styles/menus.css';
import { activeNotes, subjectIds, subjectInfo, taskBuckets } from '../derive';
import { KNOWLEDGE } from '../data/ko';
import { ALL_VIDEOS } from '../data/videos';
import { MODEL_ANSWERS } from '../data/answers';
import { PAPER_QUESTIONS } from '../data/papers';
import { loadExamPlan, loadHistory, loadMistakes, loadMocks, loadPrefs } from '../examStore';
import { loadCoachPlan } from '../coach';
import { countSubject, visibleRagSubjects, activeRagMarks } from './rag';
import { currentPlan } from './timetable';
import { esc, examCountdown, fmtRelative, greeting, icon, plural, renderMarkdown, todayKey } from '../ui';
import { formatFocusMinutes } from './social';
import { studyStats } from '../studyStats';
import { isExamWeekOn, loadExamWeek } from '../examWeek';

function examWeekBanner(): string {
  if (!isExamWeekOn()) return '';
  return `<button type="button" class="ex-home-banner menu-exam-banner" data-action="go" data-route="examweek">
    <span class="ex-home-banner-icon" aria-hidden="true">${icon('heart')}</span>
    <span class="ex-home-banner-copy"><strong>Exam week mode is on.</strong><small>Minimum day: ${loadExamWeek().minMinutes} minutes. New work is paused. Open your calm card.</small></span>
    ${icon('arrow-right')}
  </button>`;
}

interface LinkDef {
  route?: string;
  action?: string;
  tab?: string;
  label: string;
  sub?: string;
  icon: string;
  primary?: boolean;
}

function linkButton(def: LinkDef, cls = 'menu-link'): string {
  const attrs = def.route
    ? `data-action="go" data-route="${esc(def.route)}"`
    : `data-action="${esc(def.action || 'go')}"${def.tab ? ` data-tab="${esc(def.tab)}"` : ''}`;
  return `<button type="button" class="${cls}" ${attrs}><span class="menu-link-icon">${icon(def.icon)}</span><span class="menu-link-copy"><strong>${esc(def.label)}</strong>${def.sub ? `<small>${esc(def.sub)}</small>` : ''}</span>${icon('chevron-right')}</button>`;
}

function ragiTotals(app: App): { red: number; amber: number; green: number; untested: number; total: number; rated: number } {
  const marks = activeRagMarks(app);
  const totals = { red: 0, amber: 0, green: 0, untested: 0, total: 0, rated: 0 };
  for (const sheet of visibleRagSubjects(app)) {
    const counts = countSubject(sheet, marks);
    totals.red += counts.red;
    totals.amber += counts.amber;
    totals.green += counts.green;
    totals.untested += counts.untested;
    totals.total += counts.total;
  }
  totals.rated = totals.total - totals.untested;
  return totals;
}

// ----------------------------- Plan -----------------------------

export function renderPlanMenu(app: App): string {
  const profile = app.ws.profile!;
  const now = new Date();
  const today = todayKey();
  const buckets = taskBuckets(app.ws, today);
  const { plan } = currentPlan(app, now);
  const todayPlan = plan.days.find((d) => d.date === today);
  const exam = examCountdown(profile.exam_date);
  const rag = ragiTotals(app);
  const doneBlocks = todayPlan ? todayPlan.blocks.filter((b) => b.done).length : 0;
  const nextBlock = plan.days.flatMap((d) => d.blocks).filter((b) => !b.done).sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start))[0];
  const nextTasks = [...buckets.overdue, ...buckets.today, ...buckets.upcoming].slice(0, 3);
  const savedPlan = loadCoachPlan(app);
  const coach = app.ui.coach;
  const planText = coach.text || savedPlan?.text || '';
  const planAt = coach.at || savedPlan?.at || null;
  const focus = studyStats(app);
  const ragPct = rag.rated > 0 ? Math.round((rag.green / rag.rated) * 100) : 0;
  return `<div class="view menu-view plan-menu-view">
    <header class="view-head">
      <div>
        <p class="eyebrow">Plan</p>
        <h1 class="view-title">${greeting()}. Here is your plan.</h1>
        <p class="view-sub">Calendar, tasks and the RAG tracker — with AI planning and your study coach built in.</p>
      </div>
      <div class="head-actions">
        <button type="button" class="btn btn-secondary" data-action="go" data-route="examweek">${icon('heart')} Exam week</button>
        <button type="button" class="btn btn-primary" data-action="open-task-modal">${icon('plus')} Add task</button>
      </div>
    </header>

    ${examWeekBanner()}

    <div class="menu-grid menu-grid-3">
      <section class="panel menu-card">
        <div class="menu-card-head"><span class="menu-card-icon tone-blue">${icon('calendar-days')}</span><div><h2>Calendar</h2><span>${todayPlan ? `${plural(todayPlan.events.length, 'lesson')} · ${plural(todayPlan.blocks.length, 'revision block')}` : 'Your week at a glance'}</span></div><button type="button" class="btn btn-secondary btn-sm" data-action="go" data-route="timetable">${icon('arrow-right')} Open</button></div>
        <div class="menu-card-body">
          ${todayPlan && (todayPlan.events.length > 0 || todayPlan.blocks.length > 0 || todayPlan.userEvents.length > 0) ? `<ul class="menu-mini-list">
            ${todayPlan.events.slice(0, 2).map((e) => `<li><span class="menu-mini-time">${esc(e.s)}</span><span class="menu-mini-text"><strong>${esc(e.t)}</strong><small>Lesson${e.r ? ` · ${esc(e.r)}` : ''}</small></span></li>`).join('')}
            ${todayPlan.blocks.filter((b) => !b.done).slice(0, 2).map((b) => `<li><span class="menu-mini-time">${esc(b.start)}</span><span class="menu-mini-text"><strong>${esc(subjectInfo(app.catalog, b.subjectId).short_name)} revision</strong><small>${esc(b.label || b.subtopicLabel || 'Revision block')}</small></span></li>`).join('')}
            ${todayPlan.userEvents.slice(0, 2).map((e) => `<li><span class="menu-mini-time">${esc(e.start)}</span><span class="menu-mini-text"><strong>${esc(e.title)}</strong><small>Your event</small></span></li>`).join('')}
          </ul>` : `<p class="menu-empty">${icon('calendar-plus')} Nothing on today yet. Add an event or build your weekly revision plan.</p>`}
        </div>
        <footer class="menu-card-foot">
          <span>${icon('check-check')} ${doneBlocks}/${todayPlan?.blocks.length || 0} blocks done today</span>
          <button type="button" class="link-btn small" data-action="open-weekly-plan">Weekly plan ${icon('arrow-right')}</button>
        </footer>
      </section>

      <section class="panel menu-card">
        <div class="menu-card-head"><span class="menu-card-icon tone-lime">${icon('list-checks')}</span><div><h2>Tasks</h2><span>${buckets.todayCount === 0 ? 'Nothing due today' : `${plural(buckets.todayCount, 'task')} today`}${buckets.overdue.length ? ` · ${buckets.overdue.length} overdue` : ''}</span></div><button type="button" class="btn btn-secondary btn-sm" data-action="go" data-route="tasks">${icon('arrow-right')} Open</button></div>
        <div class="menu-card-body">
          ${nextTasks.length ? `<ul class="menu-mini-list">
            ${nextTasks.map((t) => `<li><span class="menu-mini-time">${icon(t.done ? 'check' : 'circle')}</span><span class="menu-mini-text"><strong>${esc(t.title)}</strong><small>${t.due_date ? `Due ${esc(t.due_date)}` : 'No date'}${t.subject_id ? ` · ${esc(subjectInfo(app.catalog, t.subject_id).short_name)}` : ''}</small></span></li>`).join('')}
          </ul>` : `<p class="menu-empty">${icon('check-check')} No open tasks. Brain dump homework or add a study task.</p>`}
        </div>
        <footer class="menu-card-foot">
          <span>${icon('list-todo')} ${plural(buckets.openCount, 'open task')}</span>
          <button type="button" class="link-btn small" data-action="go" data-route="tasks">All tasks ${icon('arrow-right')}</button>
        </footer>
      </section>

      <section class="panel menu-card">
        <div class="menu-card-head"><span class="menu-card-icon tone-amber">${icon('chart-column')}</span><div><h2>RAG tracker</h2><span>${rag.rated > 0 ? `${ragPct}% of rated rows are green` : 'Rate your first topics'}</span></div><button type="button" class="btn btn-secondary btn-sm" data-action="go" data-route="rag">${icon('arrow-right')} Open</button></div>
        <div class="menu-card-body">
          <div class="menu-rag-bar" aria-hidden="true">
            <span class="rag-seg rag-seg-red" style="width:${rag.total ? (rag.red / rag.total) * 100 : 0}%"></span>
            <span class="rag-seg rag-seg-amber" style="width:${rag.total ? (rag.amber / rag.total) * 100 : 0}%"></span>
            <span class="rag-seg rag-seg-green" style="width:${rag.total ? (rag.green / rag.total) * 100 : 0}%"></span>
            <span class="rag-seg rag-seg-untested" style="flex:1"></span>
          </div>
          <div class="menu-rag-counts">
            <span class="menu-rag-count tone-red"><strong>${rag.red}</strong><small>Red · revise first</small></span>
            <span class="menu-rag-count tone-amber"><strong>${rag.amber}</strong><small>Amber</small></span>
            <span class="menu-rag-count tone-green"><strong>${rag.green}</strong><small>Green</small></span>
            <span class="menu-rag-count tone-muted"><strong>${rag.untested}</strong><small>Not rated</small></span>
          </div>
          ${rag.red > 0 ? `<p class="menu-hint">${icon('target')} Start with your ${plural(rag.red, 'red row')}. Open a topic and mark it after one pass.</p>` : `<p class="menu-hint">${icon('info')} ${rag.rated === 0 ? 'Mark each subtopic Red, Amber or Green to build your revision queue.' : 'No red rows right now — keep your amber rows moving to green.'}</p>`}
        </div>
        <footer class="menu-card-foot">
          <span>${icon('layers')} ${rag.rated}/${rag.total} rows rated</span>
          <button type="button" class="link-btn small" data-action="go" data-route="subjects">Subjects ${icon('arrow-right')}</button>
        </footer>
      </section>
    </div>

    <section class="menu-ai-card" aria-label="AI planning">
      <div class="menu-ai-copy">
        <span class="menu-ai-badge">${icon('sparkles')} AI planning</span>
        <h2>Build your revision plan.</h2>
        <p>The study coach reads your RAG marks, due mistakes, practice scores, timetable, tasks and focus time, then writes a short plan for what to revise next.</p>
        <div class="menu-ai-actions">
          <button type="button" class="btn btn-lime" data-action="coach-generate" ${coach.loading ? 'disabled' : ''}>${icon(coach.loading ? 'loader-circle' : 'sparkles', coach.loading ? 'spin' : '')} ${coach.loading ? 'Reading your results…' : planText ? 'Refresh my plan' : 'Build my plan with AI'}</button>
          <button type="button" class="btn btn-secondary" data-action="go" data-route="coach">${icon('compass')} Study coach</button>
          <button type="button" class="btn btn-ghost" data-action="go" data-route="research">${icon('telescope')} Deep research</button>
        </div>
        ${!coach.loading && !planText ? `<p class="menu-ai-note">${icon('info')} Works with your own AI key in Settings → AI (kept on this device).</p>` : ''}
        ${coach.error ? `<div class="ai-test-result is-error" role="alert">${icon('circle-alert')} <span>${esc(coach.error)}</span></div>` : ''}
        ${planText && !coach.loading ? `<article class="menu-ai-answer markdown" id="plan-ai-answer">${renderMarkdown(planText)}</article>
          <p class="menu-ai-meta">${icon('clock')} Built ${esc(planAt ? fmtRelative(planAt) : 'just now')} from your progress · check important facts with your exam board.</p>` : ''}
      </div>
      <aside class="menu-ai-side">
        <div class="menu-ai-stat"><span>${icon('graduation-cap')}</span><strong>${exam.passed ? '—' : exam.days}</strong><small>${exam.passed ? 'Update exam date' : `${exam.days === 1 ? 'day' : 'days'} to first exam`}</small></div>
        <div class="menu-ai-stat"><span>${icon('flame')}</span><strong>${Math.max(app.analytics.streak, focus.streak_days)}</strong><small>day study streak</small></div>
        <div class="menu-ai-stat"><span>${icon('clock')}</span><strong>${esc(focus.week_minutes > 0 ? formatFocusMinutes(focus.week_minutes) : '0m')}</strong><small>focus this week</small></div>
        ${nextBlock ? `<div class="menu-next-block">${icon('calendar-clock')}<div><strong>Next block</strong><span>${esc(subjectInfo(app.catalog, nextBlock.subjectId).short_name)} · ${esc(nextBlock.date === today ? 'Today' : nextBlock.date.slice(5))} at ${esc(nextBlock.start)}</span></div></div>` : ''}
      </aside>
    </section>

    <section class="menu-section">
      <div class="menu-section-head"><h2>Planning tools</h2><p>Everything that helps you see what is coming.</p></div>
      <div class="menu-links">
        ${linkButton({ route: 'timetable', label: 'Calendar & revision blocks', icon: 'calendar-days', sub: 'Week and list view, lessons and events' })}
        ${linkButton({ route: 'tasks', label: 'Tasks & homework', icon: 'list-checks', sub: 'Brain dump, homework weeks and study tasks' })}
        ${linkButton({ route: 'rag', label: 'RAG tracker', icon: 'chart-column', sub: 'Red, amber and green for every subtopic' })}
        ${linkButton({ action: 'open-progress-tab', tab: 'planner', label: 'Exam planner', icon: 'calendar-clock', sub: `Countdown for ${plural(loadExamPlan().length, 'exam')}` })}
        ${linkButton({ action: 'open-progress-tab', tab: 'targets', label: 'Target grades', icon: 'target', sub: 'Set a goal and see the evidence gap' })}
        ${linkButton({ route: 'examweek', label: 'Exam week mode', icon: 'heart', sub: 'Minimum days, load check and a calm card' })}
      </div>
    </section>
  </div>`;
}

// ----------------------------- Study -----------------------------

export function renderStudyMenu(app: App): string {
  const due = app.analytics.due_now;
  const cards = app.ws.cards.filter((c) => !c.deleted);
  const notes = activeNotes(app.ws).length;
  const subjects = subjectIds(app.ws.profile).length;
  const organisers = KNOWLEDGE.length;
  const videos = ALL_VIDEOS.length;
  const answers = MODEL_ANSWERS.length;
  return `<div class="view menu-view study-menu-view">
    <header class="view-head">
      <div>
        <p class="eyebrow">Study</p>
        <h1 class="view-title">Study.</h1>
        <p class="view-sub">Everything for learning and remembering: organisers, flashcards, videos, notes and model answers — plus AI helpers on every page.</p>
      </div>
      <div class="head-actions">
        <button type="button" class="btn btn-secondary" data-action="open-ai-cards">${icon('sparkles')} AI flashcards</button>
        <button type="button" class="btn btn-primary" data-action="start-smart-mix">${icon('zap')} Start Smart Mix</button>
      </div>
    </header>

    ${examWeekBanner()}

    <section class="menu-section">
      <div class="menu-section-head"><h2>Learn</h2><p>Read it, watch it, then test yourself.</p></div>
      <div class="menu-grid menu-grid-2">
        <button type="button" class="menu-feature" data-action="go" data-route="knowledge">
          <span class="menu-feature-icon tone-green">${icon('book-open')}</span>
          <span class="menu-feature-copy"><span class="menu-feature-kicker">Knowledge organisers</span><strong>${plural(organisers, 'organiser')}, ready offline</strong><p>One sheet per topic in a readable layout: key points, diagrams, examiner phrases and common mistakes. Cover &amp; Check from memory, or ask AI to explain a panel.</p><span class="menu-feature-tags"><em>Cover &amp; Check</em><em>Print / PDF</em><em>AI explain</em></span></span>
          <span class="menu-feature-go">${icon('arrow-right')}</span>
        </button>
        <button type="button" class="menu-feature" data-action="go" data-route="recall">
          <span class="menu-feature-icon tone-blue">${icon('layers')}</span>
          <span class="menu-feature-copy"><span class="menu-feature-kicker">Flashcards</span><strong>${plural(cards.length, 'card')} · ${due} due now</strong><p>Spaced repetition in the Smart Mix. Rate Again, Hard, Good or Easy and the next review adapts to you.</p><span class="menu-feature-tags"><em>Smart Mix</em><em>Undo</em><em>${subjects} subjects</em></span></span>
          <span class="menu-feature-go">${icon('arrow-right')}</span>
        </button>
        <button type="button" class="menu-feature" data-action="go" data-route="videos">
          <span class="menu-feature-icon tone-red">${icon('clapperboard')}</span>
          <span class="menu-feature-copy"><span class="menu-feature-kicker">Videos</span><strong>${plural(videos, 'curated video')}</strong><p>Short explanations matched to your subjects. Save a video to watch offline with the built-in downloader.</p><span class="menu-feature-tags"><em>Offline library</em><em>Captions</em></span></span>
          <span class="menu-feature-go">${icon('arrow-right')}</span>
        </button>
        <button type="button" class="menu-feature" data-action="go" data-route="answers">
          <span class="menu-feature-icon tone-amber">${icon('award')}</span>
          <span class="menu-feature-copy"><span class="menu-feature-kicker">Grade 9 model answers</span><strong>${plural(answers, 'model answer')}</strong><p>See what a top-band answer looks like, with the plan, the full answer and the examiner reasoning behind every choice.</p><span class="menu-feature-tags"><em>Examiner notes</em><em>Exemplar links</em></span></span>
          <span class="menu-feature-go">${icon('arrow-right')}</span>
        </button>
      </div>
    </section>

    <section class="menu-section">
      <div class="menu-section-head"><h2>Write &amp; remember</h2><p>Your own notes, kept in one place.</p></div>
      <div class="menu-grid menu-grid-2">
        <button type="button" class="menu-feature" data-action="go" data-route="notes">
          <span class="menu-feature-icon tone-amber">${icon('notebook-pen')}</span>
          <span class="menu-feature-copy"><span class="menu-feature-kicker">Notes</span><strong>${plural(notes, 'note')}</strong><p>Markdown notes with live preview, backlinks, tags and Obsidian vault sync. The old Vault lives here as Notes.</p><span class="menu-feature-tags"><em>Obsidian vault</em><em>Backlinks</em><em>Markdown</em></span></span>
          <span class="menu-feature-go">${icon('arrow-right')}</span>
        </button>
        <button type="button" class="menu-feature" data-action="go" data-route="subjects">
          <span class="menu-feature-icon tone-blue">${icon('library')}</span>
          <span class="menu-feature-copy"><span class="menu-feature-kicker">Subjects</span><strong>${plural(subjects, 'subject')} on your desk</strong><p>Open any subject for its RAG tracker, organisers, flashcards, exam practice and notes side by side.</p><span class="menu-feature-tags"><em>RAG</em><em>Organisers</em><em>Practice</em></span></span>
          <span class="menu-feature-go">${icon('arrow-right')}</span>
        </button>
      </div>
    </section>

    <section class="menu-ai-card menu-ai-compact" aria-label="AI study helpers">
      <div class="menu-ai-copy">
        <span class="menu-ai-badge">${icon('sparkles')} AI study helpers</span>
        <h2>Ask, research, quiz.</h2>
        <p>Use the tutor for explanations, deep research for evidence-backed study techniques, or turn a topic into flashcards.</p>
        <div class="menu-ai-actions">
          <button type="button" class="btn btn-lime" data-action="go" data-route="tutor">${icon('sparkles')} AI Tutor</button>
          <button type="button" class="btn btn-secondary" data-action="go" data-route="research">${icon('telescope')} Deep research</button>
          <button type="button" class="btn btn-secondary" data-action="open-ai-cards">${icon('layers')} Make flashcards</button>
        </div>
      </div>
    </section>
  </div>`;
}

// ----------------------------- Practice -----------------------------

export function renderPracticeMenu(app: App): string {
  const profile = app.ws.profile!;
  const subjects = subjectIds(profile).map((id) => subjectInfo(app.catalog, id));
  const history = loadHistory();
  const mistakes = loadMistakes().filter((m) => !m.resolved);
  const mocks = loadMocks();
  const attempts = history.length;
  const gained = history.reduce((n, h) => n + h.gained, 0);
  const total = history.reduce((n, h) => n + h.total, 0);
  const accuracy = total > 0 ? Math.round((gained / total) * 100) : null;
  const essays = PAPER_QUESTIONS.filter((q) => q.interaction === 'essay' || q.type === 'essay' || q.type === 'extended').length;
  const subjectOptions = `<option value="">Any subject</option>${subjects.map((s) => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('')}`;
  return `<div class="view menu-view practice-menu-view">
    <header class="view-head">
      <div>
        <p class="eyebrow">Practice</p>
        <h1 class="view-title">Practice.</h1>
        <p class="view-sub">Exam questions, AI quizzes, essay practice and past papers — with AI marking and reports that show what to fix next.</p>
      </div>
      <div class="head-actions">
        <button type="button" class="btn btn-secondary" data-action="go" data-route="progress">${icon('chart-column')} Progress</button>
        <button type="button" class="btn btn-primary" data-action="go" data-route="papers">${icon('clipboard-check')} Start practising</button>
      </div>
    </header>

    <div class="menu-grid menu-grid-2">
      <section class="panel menu-card">
        <div class="menu-card-head"><span class="menu-card-icon tone-green">${icon('clipboard-check')}</span><div><h2>Exam questions</h2><span>${plural(PAPER_QUESTIONS.length, 'exam-style question')} across ${plural(subjects.length, 'subject')}</span></div><button type="button" class="btn btn-primary btn-sm" data-action="go" data-route="papers">${icon('play')} Open</button></div>
        <div class="menu-card-body">
          <p class="menu-lead">Answer one question at a time, mark strictly against the mark scheme, and let <strong>AI marking</strong> check extended answers with a reason for every mark point.</p>
          <div class="menu-stat-row">
            <span><strong>${attempts}</strong><small>sets finished</small></span>
            <span><strong>${accuracy === null ? '—' : `${accuracy}%`}</strong><small>marks scored</small></span>
            <span><strong>${mistakes.length}</strong><small>open mistakes</small></span>
          </div>
          <div class="menu-ai-actions">
            <button type="button" class="btn btn-secondary btn-sm" data-action="go" data-route="papers">${icon('layers')} Practice by subject</button>
            <button type="button" class="btn btn-ghost btn-sm" data-action="open-progress-tab" data-tab="mistakes">${icon('rotate-ccw')} Mistake bank</button>
          </div>
        </div>
      </section>

      <section class="panel menu-card menu-card-quiz">
        <div class="menu-card-head"><span class="menu-card-icon tone-amber">${icon('sparkles')}</span><div><h2>AI quiz</h2><span>Quick check, marked one question at a time</span></div></div>
        <form class="menu-quiz-form" data-form="ai-quiz">
          <p class="menu-lead">Pick a subject and the AI tutor quizzes you with exam-style questions, waits for your answer, then marks it strictly and explains what you missed.</p>
          <div class="menu-quiz-row">
            <label class="field"><span class="field-label">Subject</span><select class="select" name="subjectId">${subjectOptions}</select></label>
            <label class="field"><span class="field-label">Questions</span><select class="select" name="count"><option value="3">3 questions</option><option value="5" selected>5 questions</option><option value="8">8 questions</option></select></label>
            <button type="submit" class="btn btn-primary">${icon('sparkles')} Start AI quiz</button>
          </div>
        </form>
      </section>

      <section class="panel menu-card">
        <div class="menu-card-head">          <span class="menu-card-icon tone-blue">${icon('feather')}</span><div><h2>Essay practice</h2><span>${plural(essays, 'longer question')} · Grade 9 coach</span></div><button type="button" class="btn btn-secondary btn-sm" data-action="open-essay-practice">${icon('feather')} Open</button></div>
        <div class="menu-card-body">
          <p class="menu-lead">Write an essay or extended answer, then work with the <strong>Grade 9 essay coach</strong>: it names the current grade, gives one strength and the single highest-leverage improvement, and ends with a question that makes you improve the essay yourself.</p>
        </div>
      </section>

      <section class="panel menu-card">
        <div class="menu-card-head"><span class="menu-card-icon tone-red">${icon('file-text')}</span><div><h2>Past paper tracker</h2><span>Official papers you have done</span></div><button type="button" class="btn btn-secondary btn-sm" data-action="go" data-route="pastpapers">${icon('arrow-right')} Open</button></div>
        <div class="menu-card-body">
          <p class="menu-lead">Tick off the real papers you have sat — board, year, paper and score — and see which ones are still unused, with a direct link to the board's papers.</p>
        </div>
      </section>
    </div>

    <section class="menu-section">
      <div class="menu-section-head"><h2>Reports &amp; progress</h2><p>Turn every answer into a clear next step.</p></div>
      <div class="menu-links">
        ${linkButton({ route: 'progress', label: 'Progress & readiness', icon: 'chart-column', sub: 'Readiness by subject, from your RAG marks, practice and mocks' })}
        ${linkButton({ action: 'open-progress-tab', tab: 'targets', label: 'Target grades', icon: 'target', sub: 'Set a target per subject and see the evidence gap' })}
        ${linkButton({ action: 'open-progress-tab', tab: 'timing', label: 'Question timing report', icon: 'timer', sub: 'Spot questions that took far too long' })}
        ${linkButton({ action: 'open-progress-tab', tab: 'mistakes', label: 'Mistake bank', icon: 'rotate-ccw', sub: `${plural(mistakes.length, 'open mistake')} with spaced retests` })}
        ${linkButton({ action: 'open-progress-tab', tab: 'mocks', label: 'Mock analysis', icon: 'clipboard-check', sub: `${plural(mocks.length, 'mock')} recorded` })}
        ${linkButton({ route: 'pastpapers', label: 'Past paper tracker', icon: 'file-text', sub: 'Mark papers done and find the unused ones' })}
      </div>
    </section>
  </div>`;
}

// ----------------------------- More -----------------------------

function moreGroup(title: string, iconName: string, rows: { label: string; sub: string; icon: string; route?: string; action?: string; tab?: string; badge?: string }[]): string {
  return `<section class="more-group panel">
    <h2 class="more-group-title">${icon(iconName)} ${esc(title)}</h2>
    <div class="more-group-list">
      ${rows.map((r) => `<button type="button" class="more-row" ${r.route ? `data-action="go" data-route="${esc(r.route)}"` : `data-action="${esc(r.action || '')}"`}${r.tab ? ` data-tab="${esc(r.tab)}"` : ''}>
        <span class="more-row-icon">${icon(r.icon)}</span>
        <span class="more-row-copy"><strong>${esc(r.label)}</strong><small>${esc(r.sub)}</small></span>
        ${r.badge ? `<span class="count-pill">${esc(r.badge)}</span>` : ''}${icon('chevron-right')}
      </button>`).join('')}
    </div>
  </section>`;
}

export function renderMorePage(app: App): string {
  const account = app.ui.account;
  const profile = app.ws.profile!;
  const prefs = loadPrefs();
  return `<div class="view menu-view more-page-view">
    <header class="view-head">
      <div>
        <p class="eyebrow">More</p>
        <h1 class="view-title">Everything else.</h1>
        <p class="view-sub">All pages in one place: your sections, AI tools, progress, wellbeing, friends and settings.</p>
      </div>
      <div class="head-actions">
        <button type="button" class="btn btn-secondary" data-action="open-palette">${icon('search')} Search</button>
        <button type="button" class="btn btn-primary" data-action="open-settings">${icon('settings')} Settings</button>
      </div>
    </header>

    <button type="button" class="more-account panel" data-action="open-sync">
      <span class="more-account-avatar">${icon(account ? 'user-round' : 'database')}</span>
      <span class="more-account-copy"><strong>${account ? esc(account.user.name || account.user.email || 'Signed in') : esc(profile.name || 'On this device')}</strong><small>${account ? esc(account.user.email) : 'Log in to sync your work across devices'}</small></span>
      ${icon('chevron-right')}
    </button>

    <section class="more-sections">
      <h2 class="more-section-heading">Your sections</h2>
      <div class="more-section-grid">
        <button type="button" class="more-section-card" data-action="go" data-route="home"><span>${icon('house')}</span><strong>Home</strong><small>Today's focus, plan and subjects</small></button>
        <button type="button" class="more-section-card" data-action="go" data-route="plan"><span>${icon('list-checks')}</span><strong>Plan</strong><small>Calendar, tasks, RAG and AI planning</small></button>
        <button type="button" class="more-section-card" data-action="go" data-route="timer"><span>${icon('timer')}</span><strong>Timer</strong><small>Focus timer, music and next up</small></button>
        <button type="button" class="more-section-card" data-action="go" data-route="study"><span>${icon('book-open')}</span><strong>Study</strong><small>Organisers, flashcards, videos, notes</small></button>
        <button type="button" class="more-section-card" data-action="go" data-route="practice"><span>${icon('clipboard-check')}</span><strong>Practice</strong><small>Exam questions, AI quiz, past papers</small></button>
        <button type="button" class="more-section-card" data-action="go" data-route="timetable"><span>${icon('calendar-days')}</span><strong>Calendar</strong><small>Your week, lessons and revision</small></button>
      </div>
    </section>

    <div class="more-groups">
      ${moreGroup('AI tools', 'sparkles', [
        { label: 'AI Tutor', sub: 'Ask a question, grounded in your organisers and notes', icon: 'sparkles', route: 'tutor' },
        { label: 'Deep research', sub: 'Search PubMed, OpenAlex and Semantic Scholar, weigh the evidence, get references', icon: 'telescope', route: 'research' },
        { label: 'Study coach', sub: 'A plan built from your real results', icon: 'compass', route: 'coach' },
        { label: 'Generate flashcards', sub: 'Turn a topic or your notes into cards', icon: 'layers', action: 'open-ai-cards' },
      ])}
      ${moreGroup('Progress & wellbeing', 'chart-column', [
        { label: 'Progress', sub: 'Readiness, mistakes, mocks and exam planner', icon: 'chart-column', route: 'progress' },
        { label: 'Target grades', sub: 'Set a goal per subject and see the evidence gap', icon: 'target', action: 'open-progress-tab', tab: 'targets' },
        { label: 'Question timing report', sub: 'See time per question and pace warnings', icon: 'timer', action: 'open-progress-tab', tab: 'timing' },
        { label: 'Past paper tracker', sub: 'Tick off official papers and find unused ones', icon: 'file-text', route: 'pastpapers' },
        { label: 'Exam week mode', sub: 'Minimum days, load check and a calm card', icon: 'heart', route: 'examweek' },
      ])}
      ${moreGroup('Learn', 'book-open', [
        { label: 'Subjects', sub: 'Every subject on your desk', icon: 'library', route: 'subjects' },
        { label: 'Knowledge organisers', sub: 'Read, print, Cover & Check and AI explain', icon: 'book-open', route: 'knowledge' },
        { label: 'Flashcards', sub: 'Spaced repetition and Smart Mix', icon: 'layers', route: 'recall' },
        { label: 'Videos', sub: 'Curated GCSE videos and the offline downloader', icon: 'clapperboard', route: 'videos' },
        { label: 'Notes', sub: 'Markdown notes, backlinks and Obsidian vault sync', icon: 'notebook-pen', route: 'notes' },
        { label: 'Grade 9 model answers', sub: 'Top-band answers with examiner reasoning', icon: 'award', route: 'answers' },
      ])}
      ${moreGroup('Connect', 'users', [
        { label: 'Social', sub: 'Friends, messages, status and streaks', icon: 'users', route: 'social' },
        { label: 'Notifications', sub: 'Updates, reminders and friend requests', icon: 'bell', action: 'notifications-open' },
      ])}
      ${moreGroup('App', 'settings', [
        { label: 'Settings', sub: `Theme: ${prefs.theme === 'auto' ? 'Auto' : prefs.theme === 'light' ? 'Light' : prefs.theme === 'dark' ? 'Dark' : 'High contrast'} · profile, AI, timetable, data`, icon: 'settings', action: 'open-settings' },
        { label: 'Replay the tour', sub: 'Take the guided tour of the new navigation again', icon: 'circle-play', action: 'tour-start' },
        { label: "What's new", sub: 'New features from recent updates', icon: 'sparkles', action: 'whats-new-open' },
        { label: 'Help', sub: 'Guides for every feature', icon: 'circle-help', action: 'open-help' },
        { label: 'Send feedback', sub: 'Tell us what to fix or add', icon: 'message-square', action: 'open-feedback' },
        ...(account?.is_admin ? [{ label: 'Admin panel', sub: 'Accounts, AI, backups, server updates', icon: 'shield-check', action: 'open-admin' }] : []),
      ])}
    </div>

    ${profile.name ? `<p class="more-footnote">${icon('heart')} Keystone for ${esc(profile.name)} · ${esc(profile.year_group)} · works offline.</p>` : ''}
  </div>`;
}
