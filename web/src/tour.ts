import type { App } from './app';
import { esc, icon } from './ui';
import './styles/tour.css';

/** One step of the guided tour. A step without targets is a centred card. */
interface TourStep {
  id: string;
  title: string;
  body: string;
  /** Selectors tried in order; the first visible element gets the spotlight. */
  targets?: string[];
  /** The tour moves on when the student presses the highlighted button. */
  advanceOnClick?: boolean;
  hint?: string;
  placement?: 'right' | 'bottom' | 'top';
}

const NAV_HOME = ['.nav-item[data-route="home"]', '.mobile-nav-item[data-route="home"]'];
const NAV_PLAN = ['.nav-item[data-route="plan"]', '.mobile-nav-item[data-route="plan"]'];
const NAV_TIMER = ['.nav-item[data-route="timer"]', '.mobile-nav-item[data-route="timer"]'];
const NAV_STUDY = ['.nav-item[data-route="study"]', '.mobile-nav-item[data-route="study"]'];
const NAV_PRACTICE = ['.nav-item[data-route="practice"]', '.mobile-nav-item[data-route="practice"]'];
const NAV_MORE = ['.nav-item[data-route="more"]', '.mobile-nav-item[data-route="more"]'];
const CAL_OPEN = ['.plan-menu-view [data-route="timetable"]', '.topbar-date[data-route="timetable"]'];
const CAL_VIEW = ['.cal-view .tt-weekbar', '.cal-view .cal-head', '.cal-view'];
const EDITOR_OPEN = ['[data-action="open-timetable-editor"]'];
const EDITOR_INSIDE = ['.te-modal .te-palette', '.te-modal .te-grid-wrap'];
const EDITOR_DONE = ['.te-modal [data-action="close-modal"]'];
const SIDE_MENU = ['.side-menu'];

export const TOUR_STEPS: TourStep[] = [
  {
    id: 'welcome',
    title: 'Take the one-minute tour',
    body: 'Keystone has six tabs: <strong>Home, Plan, Timer, Study, Practice</strong> and <strong>More</strong>. Press each glowing button to see what is inside, including the new <strong>Calendar</strong> and <strong>Timetable editor</strong>. You can skip the tour at any point.',
  },
  {
    id: 'home',
    title: 'Home',
    body: 'Press <strong>Home</strong> to see what is due today, your next task and a quick way to start studying.',
    targets: NAV_HOME,
    advanceOnClick: true,
    hint: 'Press the glowing Home button.',
    placement: 'right',
  },
  {
    id: 'plan',
    title: 'Plan',
    body: 'Press <strong>Plan</strong> for your calendar, tasks and RAG tracker with a preview of each. Each one also opens as its own full page. Build your week with AI planning or the study coach.',
    targets: NAV_PLAN,
    advanceOnClick: true,
    hint: 'Press the glowing Plan button.',
    placement: 'right',
  },
  {
    id: 'calendar',
    title: 'Calendar',
    body: 'Press <strong>Open</strong> on the Calendar card. The Calendar shows your school lessons, revision blocks, your own events and the time you book for tasks, as a week grid or a day-by-day list.',
    targets: CAL_OPEN,
    advanceOnClick: true,
    hint: 'Press the glowing Calendar button.',
  },
  {
    id: 'calendar-view',
    title: 'Your week on one screen',
    body: 'Everything for the week sits on one grid. Use the arrows to move between weeks, the <strong>+</strong> button beside them to add your own event at any time, and the settings button next to it for your school timetable. Press <strong>Next</strong> to see the Timetable editor.',
    targets: CAL_VIEW,
    hint: 'Press Next when you are ready.',
  },
  {
    id: 'timetable-editor',
    title: 'Timetable editor',
    body: 'Press <strong>Timetable editor</strong> to build your normal week. Here you can drag blocks, highlight areas as school, club, study time or meals, and set your wake-up and home times.',
    targets: EDITOR_OPEN,
    advanceOnClick: true,
    hint: 'Press the glowing Timetable editor button.',
  },
  {
    id: 'timetable-editor-inside',
    title: 'Drag, select, mark',
    body: 'Drag blocks from the side palette onto the grid — <strong>Studying</strong> and <strong>Homework</strong> are 20-minute blocks, and Keystone asks which subject a study block is for. Hold on empty time and drag to select an area, then mark it <strong>At school</strong>, <strong>At club</strong>, <strong>Free to study</strong> (fills with 20-minute study blocks) or <strong>Lunch / Dinner</strong>. Set when you wake up and get back from school at the top. Press <strong>Next</strong>.',
    targets: EDITOR_INSIDE,
    hint: 'Press Next when you are ready.',
  },
  {
    id: 'timetable-editor-done',
    title: 'Back to the Calendar',
    body: 'Your timetable repeats every week and fills spare time from your subject priorities. Press <strong>Done</strong> when you have finished in the editor.',
    targets: EDITOR_DONE,
    advanceOnClick: true,
    hint: 'Press the glowing Done button.',
  },
  {
    id: 'timer',
    title: 'Timer',
    body: 'Press <strong>Timer</strong> for the Pomodoro focus timer, the study soundtrack and what to do next.',
    targets: NAV_TIMER,
    advanceOnClick: true,
    hint: 'Press the glowing Timer button.',
    placement: 'right',
  },
  {
    id: 'study',
    title: 'Study',
    body: 'Press <strong>Study</strong> for knowledge organisers, flashcards, videos, notes and Grade 9 model answers. Every card opens its own page, with AI helpers alongside.',
    targets: NAV_STUDY,
    advanceOnClick: true,
    hint: 'Press the glowing Study button.',
    placement: 'right',
  },
  {
    id: 'practice',
    title: 'Practice',
    body: 'Press <strong>Practice</strong> for exam questions with AI marking, AI quizzes, essay practice, past papers, target grades and the timing report.',
    targets: NAV_PRACTICE,
    advanceOnClick: true,
    hint: 'Press the glowing Practice button.',
    placement: 'right',
  },
  {
    id: 'more',
    title: 'More',
    body: 'Press <strong>More</strong> to open the new side menu with every page in the app, grouped into Plan, Study, Practice, AI tools, Progress & wellbeing, Social and App. The hamburger button in the top bar opens the same menu.',
    targets: NAV_MORE,
    advanceOnClick: true,
    hint: 'Press the glowing More button.',
    placement: 'right',
  },
  {
    id: 'more-menu',
    title: 'Every page, one menu',
    body: 'Expand a group with its arrow to see every page. <strong>App</strong> holds Settings, Replay tour, What\'s new, Help, Send feedback and the Admin panel (for admins only). Press <strong>Next</strong> to finish the tour.',
    targets: SIDE_MENU,
  },
  {
    id: 'finish',
    title: "That's the tour",
    body: 'You can replay this tour any time from <strong>Settings → About</strong>, or from the menu → <strong>App → Replay tour</strong>. Change subjects, timetable editor and preferences in <strong>Settings</strong>.',
  },
];

const TOUR_KEY_PREFIX = 'keystone.tour.v3.';
const LEGACY_TOUR_PREFIXES = ['keystone.tour.v1.', 'keystone.tour.v2.'];

/** One tour key per account (or local profile), so each user sees the tour once. */
export function tourSeenKey(app: App): string {
  const userId = app.ui?.account?.user?.id || app.ws?.profile?.id || 'local';
  return `${TOUR_KEY_PREFIX}${userId}`;
}

export function isTourSeen(app: App): boolean {
  try {
    if (localStorage.getItem(tourSeenKey(app)) === '1') return true;
    // Any tour key on this browser means the user has seen a tour before: either an old tour
    // (existing users never get the new tour automatically) or this tour before they signed in
    // (the key is per account, so signing in must not replay the tour in the same session).
    let seen = false;
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i) || '';
      if (key.startsWith(TOUR_KEY_PREFIX) || LEGACY_TOUR_PREFIXES.some((prefix) => key.startsWith(prefix))) { seen = true; break; }
    }
    if (seen) {
      localStorage.setItem(tourSeenKey(app), '1');
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export function markTourSeen(app: App): void {
  try {
    localStorage.setItem(tourSeenKey(app), '1');
  } catch {
    /* private mode or storage full: the tour may show again next time */
  }
}

/** Start the tour automatically once per user. Returns true when the tour was opened. */
export function maybeStartTour(app: App): boolean {
  if (!app || app.ui.tour || app.ui.onboarding || app.ui.authGate || app.ui.study || app.ui.cover || !app.ws?.profile) return false;
  if (isTourSeen(app)) return false;
  markTourSeen(app);
  app.ui.tour = { step: 0 };
  return true;
}

let lastTourKey = '';

function clampStep(raw: number): number {
  return Math.max(0, Math.min(TOUR_STEPS.length - 1, raw));
}

function isVisible(el: Element): boolean {
  const rect = el.getBoundingClientRect();
  return rect.width > 2 && rect.height > 2;
}

function findTourTarget(selectors: string[]): HTMLElement | null {
  for (const selector of selectors) {
    const nodes = Array.from(document.querySelectorAll(selector)) as HTMLElement[];
    const hit = nodes.find(isVisible);
    if (hit) return hit;
  }
  return null;
}

function matchesAny(el: Element, selectors: string[]): boolean {
  return selectors.some((selector) => el.closest(selector) !== null);
}

export function renderTour(app: App): string {
  const tour = app.ui.tour;
  if (!tour) return '';
  const step = TOUR_STEPS[clampStep(tour.step)];
  const isWelcome = step.id === 'welcome';
  const isFinish = step.id === 'finish';
  const contentCount = TOUR_STEPS.length - 2;
  const dots = TOUR_STEPS.slice(1, TOUR_STEPS.length - 1)
    .map((s, i) => `<span class="tour-dot ${tour.step === i + 1 ? 'is-on' : ''} ${tour.step > i + 1 ? 'is-done' : ''}"></span>`)
    .join('');
  const progress = !isWelcome && !isFinish
    ? `<div class="tour-progress">
        <span class="tour-dots" aria-label="Step ${tour.step} of ${contentCount}">${dots}</span>
        <span class="tour-count">Step ${tour.step} of ${contentCount}</span>
        <button type="button" class="tour-skip-link" data-action="tour-skip">Skip tour</button>
      </div>`
    : '';
  const actions = isWelcome
    ? `<button type="button" class="btn btn-ghost btn-sm" data-action="tour-skip">Skip for now</button><span class="actions-spacer"></span><button type="button" class="btn btn-primary btn-sm" data-action="tour-next" data-autofocus>${icon('play')} Start the tour</button>`
    : isFinish
      ? `<button type="button" class="btn btn-ghost btn-sm" data-action="tour-back">Back</button><span class="actions-spacer"></span><button type="button" class="btn btn-primary btn-sm" data-action="tour-skip" data-autofocus>${icon('check')} Finish tour</button>`
      : `<button type="button" class="btn btn-ghost btn-sm" data-action="tour-back">Back</button><span class="actions-spacer"></span><button type="button" class="btn btn-secondary btn-sm" data-action="tour-next">Next ${icon('arrow-right')}</button>`;
  return `<div class="tour-root" data-tour-step="${esc(step.id)}" data-tour-ui>
    <div class="tour-spot" aria-hidden="true"></div>
    <div class="tour-card ${step.targets ? 'is-float' : 'is-center'}" role="dialog" aria-label="Tour: ${esc(step.title)}" data-tour-ui>
      ${isWelcome ? `<span class="tour-badge">${icon('sparkles')} Quick tour</span>` : ''}
      ${progress}
      <h3>${esc(step.title)}</h3>
      <p>${step.body}</p>
      ${step.hint ? `<p class="tour-hint">${icon('mouse-pointer-click')} <span>${esc(step.hint)}</span></p>` : ''}
      <div class="tour-actions">${actions}</div>
    </div>
  </div>`;
}

/** Place the spotlight and the card next to the target of the current step. */
export function mountTour(app: App): void {
  const tour = app.ui.tour;
  const root = document.querySelector('.tour-root') as HTMLElement | null;
  if (!tour || !root) {
    lastTourKey = '';
    return;
  }
  const step = TOUR_STEPS[clampStep(tour.step)];
  const spot = root.querySelector('.tour-spot') as HTMLElement | null;
  const card = root.querySelector('.tour-card') as HTMLElement | null;
  if (!spot || !card) return;
  const target = step.targets ? findTourTarget(step.targets) : null;
  if (!target) {
    spot.style.display = 'none';
    card.classList.add('is-center', 'is-placed');
    card.classList.remove('is-float');
    card.style.left = '';
    card.style.top = '';
    lastTourKey = '';
    return;
  }
  const key = `${tour.step}:${app.ui.route}:${app.ui.modal || ''}`;
  const fresh = key !== lastTourKey;
  lastTourKey = key;
  if (fresh) {
    const r0 = target.getBoundingClientRect();
    if (r0.top < 8 || r0.bottom > window.innerHeight - 8 || r0.left < 0 || r0.right > window.innerWidth) {
      target.scrollIntoView({ block: 'center', inline: 'nearest' });
    }
  }
  const place = () => {
    if (!document.body.contains(target)) return;
    const r = target.getBoundingClientRect();
    const pad = 6;
    spot.style.display = 'block';
    spot.style.left = `${Math.round(r.left - pad)}px`;
    spot.style.top = `${Math.round(r.top - pad)}px`;
    spot.style.width = `${Math.round(r.width + pad * 2)}px`;
    spot.style.height = `${Math.round(r.height + pad * 2)}px`;
    const cw = card.offsetWidth || 330;
    const ch = card.offsetHeight || 200;
    const gap = 14;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const rightRoom = vw - r.right - gap;
    const belowRoom = vh - r.bottom - gap;
    const aboveRoom = r.top - gap;
    let left: number;
    let top: number;
    const wantRight = step.placement === 'right' || (step.placement == null && vw > 760 && r.left < vw * 0.3);
    if (wantRight && rightRoom >= cw + 8) {
      left = r.right + gap;
      top = r.top + r.height / 2 - ch / 2;
    } else if (belowRoom >= ch + 8) {
      left = r.left + r.width / 2 - cw / 2;
      top = r.bottom + gap;
    } else if (aboveRoom >= ch + 8) {
      left = r.left + r.width / 2 - cw / 2;
      top = r.top - gap - ch;
    } else if (rightRoom >= cw + 8) {
      left = r.right + gap;
      top = r.top + r.height / 2 - ch / 2;
    } else {
      left = r.left + r.width / 2 - cw / 2;
      top = Math.min(vh - ch - 12, r.bottom + gap);
    }
    left = Math.max(12, Math.min(vw - cw - 12, left));
    top = Math.max(12, Math.min(vh - ch - 12, top));
    card.style.left = `${Math.round(left)}px`;
    card.style.top = `${Math.round(top)}px`;
    card.classList.add('is-placed');
  };
  place();
  requestAnimationFrame(place);
}

/** Advance to the next tour step, or finish after the last one. */
export function advanceTour(app: App): void {
  if (!app.ui.tour) return;
  if (app.ui.tour.step >= TOUR_STEPS.length - 1) {
    app.ui.tour = null;
  } else {
    app.ui.tour = { step: app.ui.tour.step + 1 };
  }
  app.render();
}

/** Let the student advance the tour by pressing the highlighted button. */
export function bindTour(app: App): void {
  document.addEventListener('click', (event) => {
    const tour = app.ui.tour;
    if (!tour) return;
    const origin = event.target;
    if (!(origin instanceof Element)) return;
    if (origin.closest('[data-tour-ui]')) return;
    const index = clampStep(tour.step);
    const step = TOUR_STEPS[index];
    const clicked = (wanted: TourStep) => Boolean(wanted.advanceOnClick && wanted.targets && matchesAny(origin, wanted.targets));
    let next = -1;
    if (clicked(step)) {
      next = index + 1;
    } else {
      // The student pressed a button for a later step (for example Calendar while Tasks is highlighted).
      for (let i = index + 1; i < TOUR_STEPS.length - 1; i += 1) {
        if (clicked(TOUR_STEPS[i])) {
          next = i + 1;
          break;
        }
      }
    }
    if (next < 0) return;
    const startedAt = tour.step;
    window.setTimeout(() => {
      if (!app.ui.tour || app.ui.tour.step !== startedAt) return;
      if (next >= TOUR_STEPS.length) {
        app.ui.tour = null;
      } else {
        app.ui.tour = { step: next };
      }
      app.render();
    }, 60);
  });
  window.addEventListener('resize', () => mountTour(app));
  document.addEventListener('scroll', () => {
    if (app.ui.tour) mountTour(app);
  }, true);
}
