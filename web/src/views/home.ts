import type { App } from '../app';
import { examSprint, subjectIds, subjectInfo, subjectStats, taskBuckets } from '../derive';
import { findTaskSubtopic, subjectRagCounts } from '../taskLinks';
import { studyStats } from '../studyStats';
import { dateKey, dueLabel, esc, examCountdown, greeting, icon, plural, tint, todayKey } from '../ui';
import { formatFocusMinutes } from './social';
import { isExamWeekOn, loadExamWeek } from '../examWeek';

function subjectMeta(profile: { maths_tier: string; science_tier: string; science_route: string }, subject: { id: string; qualification: string }): string {
  if (subject.id === 'mathematics') return `Maths · ${profile.maths_tier === 'higher' ? 'Higher' : 'Foundation'}`;
  if (['combined-science', 'biology', 'chemistry', 'physics'].includes(subject.id)) {
    const route = profile.science_route === 'triple' ? 'Triple' : 'Combined';
    return `${route} · ${profile.science_tier === 'higher' ? 'Higher' : 'Foundation'}`;
  }
  return subject.qualification === 'Cambridge National' ? 'Cambridge National' : 'GCSE';
}

export function renderHome(app: App): string {
  const { ws, catalog, analytics } = app;
  const profile = ws.profile!;
  const now = Date.now();
  const today = todayKey();
  const due = analytics.due_now;
  const goal = profile.daily_goal;
  const reviewed = analytics.reviewed_today;
  const goalPct = Math.min(100, Math.round((reviewed / Math.max(1, goal)) * 100));
  const circ = 2 * Math.PI * 36;
  const estimate = Math.max(5, Math.round(due * 0.75));
  const exam = examCountdown(profile.exam_date);
  const sprint = examSprint(profile);
  const buckets = taskBuckets(ws, today);
  const planTasks = [...buckets.overdue, ...buckets.today, ...buckets.upcoming].slice(0, 5);
  const ids = subjectIds(profile);
  const subjects = ids.map((id) => ({ subject: subjectInfo(catalog, id), stats: subjectStats(ws, id, now), rag: subjectRagCounts(app, id) }));
  const retention = analytics.retention_30d > 0 ? `${analytics.retention_30d}%` : '—';
  // A true study streak: days in a row with at least one recorded focus session (local or synced).
  const focus = studyStats(app);
  const streakDays = Math.max(analytics.streak, focus.streak_days);

  return `<div class="view home-view">
    <header class="view-head home-head">
      <div>
        <p class="eyebrow">${esc(dateKey(now) === today ? new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(now)) : '')}</p>
        <h1 class="view-title">${greeting()}, ${esc(profile.name)}.</h1>
        <p class="view-sub">${due > 0 ? `${plural(due, 'card')} due · ${plural(buckets.todayCount, 'task')} today` : `No cards due · ${plural(buckets.todayCount, 'task')} today`}</p>
      </div>
      <div class="head-actions">
        <button type="button" class="btn btn-secondary" data-action="open-task-modal">${icon('plus')} Add task</button>
        <button type="button" class="btn btn-primary" data-action="start-smart-mix">${icon('zap')} Smart Mix</button>
      </div>
    </header>

    ${isExamWeekOn() ? `<button type="button" class="ex-home-banner" data-action="go" data-route="examweek">
      <span class="ex-home-banner-icon" aria-hidden="true">${icon('heart')}</span>
      <span class="ex-home-banner-copy"><strong>Exam week mode is on.</strong><small>Minimum day: ${loadExamWeek().minMinutes} minutes. New work is paused. Open your calm card.</small></span>
      ${icon('arrow-right')}
    </button>` : ''}

    <div class="home-grid">
      <div class="home-main">
        <section class="focus-card" aria-label="Today's focus">
          <div class="focus-orb focus-orb-one"></div>
          <div class="focus-orb focus-orb-two"></div>
          <div class="focus-top">
            <span class="pill pill-lime">${icon('zap')} Today's focus</span>
            <span class="focus-time">${icon('clock')} about ${estimate} min</span>
          </div>
          <div class="focus-main">
            <div class="focus-copy">
              <h2 class="focus-title">${due > 0 ? `${due} card${due === 1 ? '' : 's'} ready to recall` : 'All caught up'}</h2>
              <p class="focus-sub">${sprint.active ? `${icon('flame')} ${plural(sprint.days, 'day')} until your first exam. Smart Mix has ${sprint.sprintGoal} cards queued.` : due > 0 ? 'A mix across your subjects, weighted to what is due.' : 'Nothing is due right now. Add cards or review ahead of schedule.'}</p>
            </div>
            <div class="goal-ring" style="--pct:${goalPct}">
              <svg viewBox="0 0 88 88" aria-hidden="true">
                <circle cx="44" cy="44" r="36" class="goal-ring-bg" />
                <circle cx="44" cy="44" r="36" class="goal-ring-fill" stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${(circ * (1 - goalPct / 100)).toFixed(1)}" />
              </svg>
              <div class="goal-ring-text"><strong>${reviewed}</strong><span>of ${goal}</span></div>
            </div>
          </div>
          <div class="focus-foot">
            <button type="button" class="btn btn-lime btn-lg" data-action="${due > 0 ? 'start-smart-mix' : 'go-recall'}">
              ${icon(due > 0 ? 'play' : 'library')} ${due > 0 ? 'Start Smart Mix' : 'Open Recall'}
            </button>
            <span class="focus-note">${reviewed >= goal ? `${icon('check-check')} Daily goal complete.` : `${icon('target')} ${goal - reviewed} cards to your daily goal.`}</span>
          </div>
        </section>

        <section class="panel plan-panel">
          <div class="panel-head">
            <div>
              <h2 class="panel-title">Today's plan</h2>
              <p class="panel-sub">${buckets.todayCount === 0 ? 'Nothing due' : `${plural(buckets.todayCount, 'task')} today`}</p>
            </div>
            <button type="button" class="link-btn small" data-action="go" data-route="tasks">Tasks ${icon('arrow-right')}</button>
          </div>
          <div class="plan-list">
            ${planTasks.length === 0 ? `<div class="empty-soft">${icon('check-check')}<p>Nothing planned today. Add a task below or use the brain dump in Tasks.</p></div>` : planTasks.map((t) => {
              const due = dueLabel(t.due_date, today);
              const subj = t.subject_id ? subjectInfo(catalog, t.subject_id) : null;
              const link = findTaskSubtopic(app, t);
              return `<div class="plan-row ${due.tone === 'overdue' ? 'is-overdue' : ''}">
                <button type="button" class="check-btn" data-action="toggle-task" data-id="${esc(t.id)}" aria-label="Complete ${esc(t.title)}">${icon('circle')}</button>
                <div class="plan-row-body">
                  <span class="plan-row-title">${esc(t.title)}${t.weekLabel ? ` <span class="task-week-chip plan-week-chip" title="${esc(t.repeats ? `Repeats every week. Next week Week ${(t.weekNumber || 0) + 1}.` : 'Homework booklet week')}">${icon(t.repeats ? 'repeat' : 'book-marked')} ${esc(t.weekLabel)}</span>` : ''}</span>
                  <span class="plan-row-meta">
                    ${subj ? `<span class="meta-dot" style="background:${subj.color}"></span>${esc(subj.short_name)}` : 'General'}
                    ${link ? `<span class="dot-sep">·</span><span class="plan-row-subtopic">${esc(link.subtopicTitle.length > 34 ? `${link.subtopicTitle.slice(0, 33)}…` : link.subtopicTitle)}</span>` : ''}
                    <span class="dot-sep">·</span>
                    <span class="due-text ${due.tone}">${esc(due.label)}</span>
                  </span>
                </div>
                <button type="button" class="icon-btn subtle plan-start" data-action="study-start-task" data-id="${esc(t.id)}" aria-label="Start focus on ${esc(t.title)}" title="Start focus">${icon('play')}</button>
              </div>`;
            }).join('')}
          </div>
          <form class="quick-add" data-form="quick-task">
            <span class="quick-add-icon">${icon('plus')}</span>
            <input type="text" name="title" placeholder="Add a task for today…" maxlength="180" autocomplete="off" aria-label="Add a task for today" />
            <button type="submit" class="sr-only">Add task</button>
          </form>
        </section>

        <section class="section">
          <div class="section-head">
            <div>
              <h2 class="section-title">Your subjects</h2>
              <p class="section-sub">${plural(subjects.length, 'subject')}</p>
            </div>
            <button type="button" class="link-btn" data-action="go" data-route="subjects">All subjects ${icon('arrow-right')}</button>
          </div>
          <div class="subject-grid">
            ${subjects.slice(0, 6).map(({ subject, stats, rag }) => `<button type="button" class="subject-card" data-action="open-subject-page" data-id="${esc(subject.id)}" style="--subj:${subject.color};--subj-tint:${tint(subject.color, 0.12)}">
              <span class="subject-card-top">
                <span class="subject-icon">${icon(subject.icon)}</span>
                <span class="due-badge ${stats.due > 0 ? 'has-due' : 'is-clear'}">${stats.due > 0 ? `${stats.due} due` : stats.total === 0 ? 'Empty' : `${stats.total} cards`}</span>
              </span>
              <span class="subject-name">${esc(subject.name)}</span>
              <span class="subject-meta">${subjectMeta(profile, subject)}${rag.red ? ` · ${rag.red} red` : ''}</span>
            </button>`).join('')}
            ${subjects.length > 6 ? `<button type="button" class="subject-card subject-more" data-action="go" data-route="subjects"><span class="subject-more-num">+${subjects.length - 6}</span><span class="subject-name">More subjects</span></button>` : ''}
          </div>
        </section>
      </div>

      <aside class="home-side">
        <div class="mini-grid">
          <div class="mini-card exam-mini">
            <span class="mini-icon">${icon('graduation-cap')}</span>
            <span class="mini-label">Exam countdown</span>
            <span class="mini-big">${exam.passed ? '—' : exam.days}<small>${exam.passed ? '' : exam.days === 1 ? 'day' : 'days'}</small></span>
            <span class="mini-sub">${exam.passed ? 'Update the date in Settings.' : `${esc(exam.dateLabel)} · first exam`}</span>
          </div>
          <div class="mini-card streak-mini">
            <span class="mini-icon flame">${icon('flame')}</span>
            <span class="mini-label">Study streak</span>
            <span class="mini-big">${streakDays}<small>${streakDays === 1 ? 'day' : 'days'}</small></span>
            <span class="mini-sub">${focus.week_minutes > 0 ? `${esc(formatFocusMinutes(focus.week_minutes))} focus this week · best ${focus.best_streak} days` : `${plural(analytics.reviews_last_7_days.reduce((n, d) => n + d.reviews, 0), 'review')} this week · log a focus session`}</span>
          </div>
        </div>
        <section class="panel home-stats">
          <h2 class="panel-title">Recall</h2>
          <dl class="home-stat-list">
            <div><dt>Due now</dt><dd>${due}</dd></div>
            <div><dt>Mature cards</dt><dd>${analytics.mastered_cards}</dd></div>
            <div><dt>Today</dt><dd>${reviewed}<small>/${goal}</small></dd></div>
            <div><dt>30-day recall</dt><dd>${retention}</dd></div>
          </dl>
          <button type="button" class="btn btn-secondary btn-sm btn-block" data-action="go" data-route="timer">${icon('timer')} Open study timer</button>
        </section>
      </aside>
    </div>
  </div>`;
}
