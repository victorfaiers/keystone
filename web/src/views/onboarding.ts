import type { App } from '../app';
import type { Subject } from '../types';
import { OWN_AI_PROVIDERS, ownAiProvider } from '../core';
import { esc, icon, matchesSearch, plural, tint } from '../ui';
import type { OnboardingStep } from '../uistate';

export const OPTION_CATEGORIES = [
  'Humanities & Social Sciences',
  'Languages',
  'Computing, Business & Maths',
  'Creative & Performing Arts',
  'Design, Technology & Sport',
  'Cambridge Nationals',
];

const FEATURED_OPTIONS = [
  'cambridge-national-it',
  'cambridge-national-imedia',
  'cambridge-national-enterprise-marketing',
];

const STEP_LABELS: { n: OnboardingStep; label: string }[] = [
  { n: 1, label: 'Basics' },
  { n: 2, label: 'Core' },
  { n: 3, label: 'Options' },
  { n: 4, label: 'Timetable' },
  { n: 5, label: 'AI key' },
  { n: 6, label: 'Review' },
];

/** A new setup has six steps. Editing an existing profile only changes the first three. */
export function onboardingStepCount(editing: boolean): number {
  return editing ? 3 : 6;
}

function steps(app: App): string {
  const d = app.ui.onboarding!;
  const total = onboardingStepCount(d.editing);
  const items = STEP_LABELS.filter((s) => s.n <= total);
  return `<ol class="ob-steps ob-steps-${total}" aria-label="Setup progress">
    ${items.map((s) => `<li class="ob-step ${s.n === d.step ? 'is-current' : ''} ${s.n < d.step ? 'is-done' : ''}" ${s.n === d.step ? 'aria-current="step"' : ''}>
      <span class="ob-step-num">${s.n < d.step ? icon('check') : s.n}</span>
      <span class="ob-step-label">${s.label}</span>
    </li>`).join('<li class="ob-step-line" aria-hidden="true"></li>')}
  </ol>`;
}

function stepOne(app: App): string {
  const d = app.ui.onboarding!;
  const total = onboardingStepCount(d.editing);
  const years = ['Year 9', 'Year 10', 'Year 11', 'Year 12'];
  return `<div class="ob-pane">
    <p class="eyebrow">Step 1 of ${total}</p>
    <h1 class="ob-title">Let's set up <em>your desk.</em></h1>
    <p class="ob-lede">A few details so Keystone can count down to your exams and pitch revision at the right level.</p>

    <label class="field-label" for="ob-name">What should we call you?</label>
    <input class="input input-lg" id="ob-name" data-ob="name" type="text" maxlength="60" placeholder="Your first name" value="${esc(d.name)}" autocomplete="given-name" autofocus />

    <div class="field-label">Which year are you in?</div>
    <div class="chip-row" role="group" aria-label="Year group">
      ${years.map((y) => `<button type="button" class="choice-chip ${d.year_group === y ? 'is-selected' : ''}" data-action="ob-year" data-value="${esc(y)}">${esc(y)}</button>`).join('')}
      <input class="input input-chip" id="ob-year-other" data-ob="year_group" type="text" maxlength="24" placeholder="Other" value="${years.includes(d.year_group) ? '' : esc(d.year_group)}" aria-label="Other year group" />
    </div>

    <label class="field-label" for="ob-exam">When does your first exam start? <span class="field-hint">You can change this any time.</span></label>
    <input class="input input-lg" id="ob-exam" data-ob="exam_date" type="date" value="${esc(d.exam_date)}" />
    <p class="field-help">${icon('calendar-days')} We use this for your countdown and weekly plan. Most summer GCSEs start in mid-May.</p>
    ${d.error ? `<p class="form-error" role="alert">${icon('circle-alert')} ${esc(d.error)}</p>` : ''}
    ${d.editing ? '' : `<div class="ob-sync-alt">
      <span class="ob-sync-icon">${icon('cloud')}</span>
      <div><strong>Already have an account?</strong><small>Log in and this device will fill itself with your subjects, cards and notes.</small></div>
      <div class="head-actions" style="width:auto;gap:8px">
        <button type="button" class="btn btn-secondary btn-sm" data-action="ob-sync">${icon('log-in')} Log in</button>
        <button type="button" class="btn btn-ghost btn-sm" data-action="ob-restore-backup">${icon('upload')} Restore a backup</button>
        <input type="file" id="ob-restore-input" accept=".json,application/json,.keystone" hidden />
      </div>
    </div>`}
  </div>`;
}

function tierCard(field: 'maths_tier' | 'science_tier', value: 'foundation' | 'higher', selected: boolean, title: string, sub: string, detail: string, iconName: string): string {
  return `<label class="choice-card ${selected ? 'is-selected' : ''}">
    <input type="radio" name="${field}" data-ob-radio="${field}" value="${value}" ${selected ? 'checked' : ''} />
    <span class="choice-icon">${icon(iconName)}</span>
    <span class="choice-body">
      <span class="choice-title">${title}</span>
      <span class="choice-sub">${sub}</span>
      <span class="choice-detail">${detail}</span>
    </span>
    <span class="choice-radio" aria-hidden="true"></span>
  </label>`;
}

function stepTwo(app: App): string {
  const d = app.ui.onboarding!;
  const total = onboardingStepCount(d.editing);
  return `<div class="ob-pane">
    <p class="eyebrow">Step 2 of ${total}</p>
    <h1 class="ob-title">Shape <em>your core.</em></h1>
    <p class="ob-lede">English Language is always included. Tell us which tiers and science route you are entered for.</p>

    <section class="ob-section">
      <div class="ob-section-head">
        <span class="ob-section-icon" style="background:${tint('#3D7EA6', 0.14)};color:#3D7EA6">${icon('calculator')}</span>
        <div><h2>Maths tier</h2><p>Your school enters you for one tier in each exam.</p></div>
      </div>
      <div class="choice-grid choice-grid-2">
        ${tierCard('maths_tier', 'foundation', d.maths_tier === 'foundation', 'Foundation', 'Grades 1–5', 'Core number, algebra, geometry and statistics with structured questions.', 'puzzle')}
        ${tierCard('maths_tier', 'higher', d.maths_tier === 'higher', 'Higher', 'Grades 4–9', 'More algebra, proof, functions and multi-step problem solving.', 'trending-up')}
      </div>
    </section>

    <section class="ob-section">
      <div class="ob-section-head">
        <span class="ob-section-icon" style="background:${tint('#2A9D8F', 0.14)};color:#2A9D8F">${icon('flask-conical')}</span>
        <div><h2>Science route</h2><p>Combined Science is two GCSEs. Triple Science gives three separate GCSEs.</p></div>
      </div>
      <div class="choice-grid choice-grid-2">
        <label class="choice-card ${d.science_route === 'combined' ? 'is-selected' : ''}">
          <input type="radio" name="science_route" data-ob-radio="science_route" value="combined" ${d.science_route === 'combined' ? 'checked' : ''} />
          <span class="choice-icon">${icon('flask-conical')}</span>
          <span class="choice-body">
            <span class="choice-title">Combined Science</span>
            <span class="choice-sub">2 GCSEs · 6 papers</span>
            <span class="choice-detail">Biology, Chemistry and Physics. One combined grade for two GCSEs.</span>
          </span>
          <span class="choice-radio" aria-hidden="true"></span>
        </label>
        <label class="choice-card ${d.science_route === 'triple' ? 'is-selected' : ''}">
          <input type="radio" name="science_route" data-ob-radio="science_route" value="triple" ${d.science_route === 'triple' ? 'checked' : ''} />
          <span class="choice-icon">${icon('dna')}</span>
          <span class="choice-body">
            <span class="choice-title">Triple Science</span>
            <span class="choice-sub">3 GCSEs · separate Biology, Chemistry, Physics</span>
            <span class="choice-detail">More depth and extra content. Usually chosen as an option.</span>
          </span>
          <span class="choice-radio" aria-hidden="true"></span>
        </label>
      </div>
    </section>

    <section class="ob-section">
      <div class="ob-section-head">
        <span class="ob-section-icon" style="background:${tint('#2A9D8F', 0.14)};color:#2A9D8F">${icon('target')}</span>
        <div><h2>Science tier</h2><p>Both Combined and Triple are tiered in most boards.</p></div>
      </div>
      <div class="choice-grid choice-grid-2">
        ${tierCard('science_tier', 'foundation', d.science_tier === 'foundation', 'Foundation', 'Grades 1–5', 'Fewer equations to recall and more guided questions.', 'puzzle')}
        ${tierCard('science_tier', 'higher', d.science_tier === 'higher', 'Higher', 'Grades 4–9', 'More equations, calculations and extended answers.', 'trending-up')}
      </div>
    </section>

    <label class="switch-card ${d.english_lit ? 'is-selected' : ''}">
      <input type="checkbox" data-ob="english_lit" ${d.english_lit ? 'checked' : ''} />
      <span class="choice-icon">${icon('feather')}</span>
      <span class="choice-body">
        <span class="choice-title">I'm taking English Literature</span>
        <span class="choice-sub">Shakespeare, the 19th-century novel, modern texts and poetry. Most students take it.</span>
      </span>
      <span class="toggle ${d.english_lit ? 'is-on' : ''}" aria-hidden="true"><span></span></span>
    </label>
  </div>`;
}

function optionCard(app: App, s: Subject, selected: boolean, full: boolean): string {
  return `<button type="button" class="option-card ${selected ? 'is-selected' : ''}" data-action="ob-toggle-option" data-id="${esc(s.id)}" aria-pressed="${selected}" ${!selected && full ? 'disabled' : ''}>
    <span class="option-icon" style="background:${tint(s.color, 0.14)};color:${s.color}">${icon(s.icon)}</span>
    <span class="option-body">
      <span class="option-name">${esc(s.name)}</span>
      <span class="option-spec">${s.qualification === 'Cambridge National' ? 'Cambridge National' : 'GCSE'}</span>
    </span>
    <span class="option-check" aria-hidden="true">${icon(selected ? 'check' : 'plus')}</span>
  </button>`;
}

function stepThree(app: App): string {
  const d = app.ui.onboarding!;
  const total = onboardingStepCount(d.editing);
  const options = app.catalog.filter((s) => !s.is_core);
  const full = d.options.length >= 6;
  const query = d.search.trim().toLowerCase();
  const matches = (s: Subject) =>
    !query || matchesSearch(`${s.name} ${s.short_name} ${s.spec} ${s.category} ${s.qualification} ${s.id.replace(/-/g, ' ')}`, query);
  const visible = options.filter((s) => matches(s) && (d.category === 'all' || s.category === d.category));
  const selectedChips = d.options
    .map((id) => options.find((s) => s.id === id))
    .filter((s): s is Subject => Boolean(s));

  const grid = d.category === 'all' && !query
    ? OPTION_CATEGORIES.map((category) => {
        const list = visible.filter((s) => s.category === category);
        if (list.length === 0) return '';
        return `<div class="option-group">
          <div class="option-group-head"><h3>${esc(category)}</h3><span>${plural(list.length, 'subject')}</span></div>
          <div class="option-grid">${list.map((s) => optionCard(app, s, d.options.includes(s.id), full)).join('')}</div>
        </div>`;
      }).join('')
    : `<div class="option-grid">${visible.map((s) => optionCard(app, s, d.options.includes(s.id), full)).join('')}</div>`;

  return `<div class="ob-pane ob-pane-options">
    <p class="eyebrow">Step 3 of ${total}</p>
    <h1 class="ob-title">Choose <em>your options.</em></h1>
    <p class="ob-lede">Pick what fills your option blocks. Most students choose 3 or 4 — you can choose up to 6 and change them later.</p>

    <div class="featured-row">
      <span class="featured-label">${icon('sparkles')} Popular picks</span>
      ${FEATURED_OPTIONS.map((id) => {
        const s = options.find((o) => o.id === id);
        if (!s) return '';
        const selected = d.options.includes(id);
        return `<button type="button" class="featured-chip ${selected ? 'is-selected' : ''}" data-action="ob-toggle-option" data-id="${id}" aria-pressed="${selected}" ${!selected && full ? 'disabled' : ''}>
          ${icon(selected ? 'check' : 'plus')} ${esc(s.short_name)}
        </button>`;
      }).join('')}
    </div>

    <div class="option-toolbar">
      <div class="search-field">
        ${icon('search')}
        <input id="ob-option-search" data-ob="search" type="search" placeholder="Search 40+ options, e.g. IT, History, French…" value="${esc(d.search)}" aria-label="Search option subjects" />
      </div>
    </div>
    <div class="chip-scroller" role="tablist" aria-label="Option categories">
      <button type="button" class="filter-chip ${d.category === 'all' ? 'is-active' : ''}" data-action="ob-category" data-value="all" role="tab" aria-selected="${d.category === 'all'}">All</button>
      ${OPTION_CATEGORIES.map((c) => `<button type="button" class="filter-chip ${d.category === c ? 'is-active' : ''}" data-action="ob-category" data-value="${esc(c)}" role="tab" aria-selected="${d.category === c}">${esc(c.replace(' & Social Sciences', '').replace(' & Performing Arts', '').replace(', Technology', '') )}</button>`).join('')}
    </div>

    <div class="option-scroll">
      ${visible.length === 0 ? `<div class="empty-state compact">${icon('search')}<h3>No options match “${esc(d.search)}”</h3><p>Try a different word or browse all categories.</p></div>` : grid}
    </div>

    <div class="selected-tray ${selectedChips.length ? 'has-items' : ''}">
      <div class="selected-head">
        <span class="selected-count">${selectedChips.length === 0 ? 'No options chosen yet' : `${plural(selectedChips.length, 'option')} chosen`}</span>
        <span class="selected-hint">${selectedChips.length >= 6 ? 'Maximum of 6 reached' : 'Up to 6 · 3–4 is typical'}</span>
      </div>
      ${selectedChips.length ? `<div class="selected-chips">
        ${selectedChips.map((s) => `<button type="button" class="selected-chip" data-action="ob-toggle-option" data-id="${esc(s.id)}" title="Remove ${esc(s.name)}" style="--chip:${s.color}">
          <span class="chip-dot"></span>${esc(s.short_name)} ${icon('x')}
        </button>`).join('')}
      </div>` : `<p class="selected-empty">Choose from the list above, or tap a popular pick. You can also skip this and add options later.</p>`}
    </div>
    ${d.error ? `<p class="form-error" role="alert">${icon('circle-alert')} ${esc(d.error)}</p>` : ''}
  </div>`;
}

function stepFour(app: App): string {
  const d = app.ui.onboarding!;
  const hasFile = Boolean(d.timetableText);
  return `<div class="ob-pane">
    <p class="eyebrow">Step 4 of 6 · Optional</p>
    <h1 class="ob-title">Add your <em>school timetable.</em></h1>
    <p class="ob-lede">Choose the <code>.ics</code> calendar file your school exports. Keystone turns your lessons into timed blocks beside your revision. Not ready? Skip this step and import it later in Settings → Timetable.</p>

    <div class="ob-upload ${hasFile ? 'has-file' : ''} ${d.timetableError ? 'has-error' : ''}">
      <span class="ob-upload-icon">${icon(hasFile ? 'calendar-check' : 'calendar-days')}</span>
      <div class="ob-upload-copy">
        ${hasFile
          ? `<strong>${esc(d.timetableName || 'school-calendar.ics')}</strong><small>${esc(d.timetableInfo)}</small>`
          : `<strong>School calendar file</strong><small>No file chosen yet. Timed events become lessons; all-day events are ignored.</small>`}
      </div>
      <div class="ob-upload-actions">
        <button type="button" class="btn btn-secondary btn-sm" data-action="ob-pick-timetable">${icon('upload')} ${hasFile ? 'Choose another file' : 'Choose .ics file'}</button>
        ${hasFile ? `<button type="button" class="btn btn-ghost btn-sm" data-action="ob-clear-timetable">${icon('x')} Remove</button>` : ''}
        <input type="file" id="ob-timetable-input" accept=".ics,text/calendar" hidden />
      </div>
    </div>
    ${d.timetableError ? `<p class="form-error" role="alert">${icon('circle-alert')} ${esc(d.timetableError)}</p>` : ''}

    <ul class="ob-points">
      <li>${icon('check')} <span>Lesson names such as “Maths” or “Chemistry” link to your Keystone subjects.</span></li>
      <li>${icon('check')} <span>You can replace, turn off or remove the timetable any time in Settings → Timetable.</span></li>
      <li>${icon('check')} <span>Keystone still plans your week without a school timetable.</span></li>
    </ul>
  </div>`;
}

function stepFive(app: App): string {
  const d = app.ui.onboarding!;
  const provider = ownAiProvider(d.aiProvider);
  const options = OWN_AI_PROVIDERS.map((p) => `<option value="${esc(p.key)}" ${p.key === provider.key ? 'selected' : ''}>${esc(p.label)}</option>`).join('');
  return `<div class="ob-pane">
    <p class="eyebrow">Step 5 of 6 · Optional</p>
    <h1 class="ob-title">Connect <em>your own AI.</em></h1>
    <p class="ob-lede">Tutor answers, hints, essay feedback and AI marking use your own AI API key. You can skip this step and add it later in Settings → AI.</p>

    <div class="ob-form">
      <label class="field-label" for="ob-ai-provider">AI provider</label>
      <select class="input" id="ob-ai-provider" data-change="ob-ai-provider">${options}</select>

      <label class="field-label" for="ob-ai-base">Base URL</label>
      <input class="input" id="ob-ai-base" data-ob="ai_base_url" type="url" inputmode="url" autocomplete="off" spellcheck="false" placeholder="${esc(provider.key === 'omniroute' ? 'https://your-public-omniroute-address/v1' : provider.base_url || 'https://api.your-provider.com/v1')}" value="${esc(d.aiBaseUrl)}" />

      <label class="field-label" for="ob-ai-model">Model</label>
      <input class="input" id="ob-ai-model" data-ob="ai_model" type="text" autocomplete="off" spellcheck="false" placeholder="gpt-4o-mini" value="${esc(d.aiModel)}" />

      <label class="field-label" for="ob-ai-key">API key</label>
      <input class="input" id="ob-ai-key" data-ob="ai_key" type="password" autocomplete="off" spellcheck="false" placeholder="Paste your API key" value="${esc(d.aiKey)}" />
    </div>
    <p class="field-help">${icon('shield-check')} Stored only on this device. Never sent to Keystone and not in backups.</p>
    ${provider.note ? `<p class="settings-note ob-ai-note">${icon('info')} <span>${esc(provider.note)}</span></p>` : ''}
    ${d.aiError ? `<p class="form-error" role="alert">${icon('circle-alert')} ${esc(d.aiError)}</p>` : ''}
  </div>`;
}

function reviewDate(value: string): string {
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value || 'Not set';
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

function reviewRow(title: string, value: string, step: OnboardingStep): string {
  return `<div class="ob-review-row">
    <div class="ob-review-copy">
      <span class="ob-review-label">${esc(title)}</span>
      <div class="ob-review-value">${value}</div>
    </div>
    <button type="button" class="btn btn-ghost btn-sm" data-action="ob-goto" data-step="${step}">${icon('pencil')} Edit</button>
  </div>`;
}

function stepSix(app: App): string {
  const d = app.ui.onboarding!;
  const optionNames = d.options
    .map((id) => app.catalog.find((s) => s.id === id)?.short_name || id)
    .map((name) => `<span class="ob-review-chip">${esc(name)}</span>`)
    .join('');
  const mathsTier = d.maths_tier === 'higher' ? 'Higher' : 'Foundation';
  const scienceTier = d.science_tier === 'higher' ? 'Higher' : 'Foundation';
  const route = d.science_route === 'triple' ? 'Triple Science' : 'Combined Science';
  const timetableSummary = d.timetableText
    ? `<strong>${esc(d.timetableName || 'school-calendar.ics')}</strong> · ${esc(d.timetableInfo)}`
    : 'Skipped — you can import your school timetable later in Settings → Timetable.';
  const hasAi = Boolean(d.aiKey.trim() && d.aiBaseUrl.trim() && d.aiModel.trim());
  const aiSummary = hasAi
    ? `${esc(ownAiProvider(d.aiProvider).label)} · ${esc(d.aiModel.trim())} · saved only on this device when you finish.`
    : 'Skipped — you can add your own AI API key later in Settings → AI.';
  return `<div class="ob-pane">
    <p class="eyebrow">Step 6 of 6</p>
    <h1 class="ob-title">Ready to <em>build your desk?</em></h1>
    <p class="ob-lede">Check your setup below. Use Edit to change anything before Keystone builds your subjects, starter cards and revision plan.</p>

    <div class="ob-review">
      ${reviewRow('You', `${esc(d.name.trim() || 'Student')} · ${esc(d.year_group.trim() || 'Year 11')} · exams from ${esc(reviewDate(d.exam_date))}`, 1)}
      ${reviewRow('Core', `${mathsTier} Maths · ${route} (${scienceTier} tier) · English Literature ${d.english_lit ? 'yes' : 'no'}`, 2)}
      ${reviewRow('Options', optionNames || 'No options chosen yet — you can add them any time.', 3)}
      ${reviewRow('School timetable', timetableSummary, 4)}
      ${reviewRow('AI key', aiSummary, 5)}
    </div>
    ${d.error ? `<p class="form-error" role="alert">${icon('circle-alert')} ${esc(d.error)}</p>` : ''}
  </div>`;
}

export function renderOnboarding(app: App): string {
  const d = app.ui.onboarding;
  if (!d) return '';
  const total = onboardingStepCount(d.editing);
  const isLast = d.step === total;
  const optional = !d.editing && (d.step === 4 || d.step === 5);
  const backButton = d.step > 1
    ? `<button type="button" class="btn btn-ghost" data-action="ob-back">${icon('arrow-left')} Back</button>`
    : d.editing
      ? `<button type="button" class="btn btn-ghost" data-action="ob-cancel">Cancel</button>`
      : '<span></span>';
  let nextLabel = 'Continue';
  if (isLast) nextLabel = d.editing ? 'Save my subjects' : 'Build my study desk';
  else if (d.step === 4 && d.timetableText) nextLabel = 'Import and continue';
  const pane = d.step === 1 ? stepOne(app)
    : d.step === 2 ? stepTwo(app)
      : d.step === 3 ? stepThree(app)
        : d.step === 4 ? stepFour(app)
          : d.step === 5 ? stepFive(app)
            : stepSix(app);
  return `<div class="onboarding">
    <aside class="ob-brand">
      <div class="brand brand-light">
        <span class="brand-mark">${icon('layers')}</span>
        <span class="brand-text"><strong>Keystone</strong><small>GCSE STUDY DESK</small></span>
      </div>
      <div class="ob-brand-copy">
        <p class="ob-quote">Everything for GCSE,<br/>in one place.</p>
        <p class="ob-brand-sub">Revision, flashcards, exam practice and notes.</p>
      </div>
      <ul class="ob-features">
        <li><span>${icon('brain-circuit')}</span><div><strong>Flashcards that adapt</strong><small>Spaced repetition schedules each card for you.</small></div></li>
        <li><span>${icon('clipboard-check')}</span><div><strong>Exam practice and mark schemes</strong><small>Full papers, quick sets and strict AI marking.</small></div></li>
        <li><span>${icon('notebook-tabs')}</span><div><strong>Notes that sync with Obsidian</strong><small>Plain Markdown with wikilinks.</small></div></li>
      </ul>
      <div class="ob-brand-foot">${icon('sparkles')} Works offline. Sync when you want to.</div>
      <div class="ob-brand-orbit orbit-one"></div>
      <div class="ob-brand-orbit orbit-two"></div>
    </aside>
    <form class="ob-main" data-form="onboarding" novalidate>
      <header class="ob-top">
        ${steps(app)}
        ${d.editing ? `<button type="button" class="icon-btn" data-action="ob-cancel" aria-label="Cancel editing">${icon('x')}</button>` : ''}
      </header>
      <div class="ob-body">
        ${pane}
      </div>
      <footer class="ob-actions">
        ${backButton}
        <div class="ob-actions-right">
          ${(optional || d.step === 1) && !isLast ? `<button type="button" class="btn btn-text" data-action="ob-skip">Skip for now</button>` : ''}
          <button type="submit" class="btn btn-primary btn-lg" ${d.saving ? 'disabled' : ''}>
            ${d.saving ? `${icon('loader-circle', 'spin')} Saving…` : `${nextLabel} ${icon('arrow-right')}`}
          </button>
        </div>
      </footer>
    </form>
  </div>`;
}
