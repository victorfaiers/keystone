import type { App } from '../app';
import type { Subject } from '../types';
import { esc, icon, matchesSearch, plural, tint } from '../ui';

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

const STEP_LABELS: { n: 1 | 2 | 3; label: string }[] = [
  { n: 1, label: 'Basics' },
  { n: 2, label: 'Your core' },
  { n: 3, label: 'Options' },
];

function steps(current: 1 | 2 | 3): string {
  return `<ol class="ob-steps" aria-label="Setup progress">
    ${STEP_LABELS.map((s) => `<li class="ob-step ${s.n === current ? 'is-current' : ''} ${s.n < current ? 'is-done' : ''}">
      <span class="ob-step-num">${s.n < current ? icon('check') : s.n}</span>
      <span>${s.label}</span>
    </li>`).join('<li class="ob-step-line" aria-hidden="true"></li>')}
  </ol>`;
}

function stepOne(app: App): string {
  const d = app.ui.onboarding!;
  const years = ['Year 9', 'Year 10', 'Year 11', 'Year 12'];
  return `<div class="ob-pane">
    <p class="eyebrow">Step 1 of 3</p>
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
        <button type="button" class="btn btn-ghost btn-sm" data-action="auth-gate-sync">${icon('key-round')} Sync without an account</button>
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
  return `<div class="ob-pane">
    <p class="eyebrow">Step 2 of 3</p>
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
    <p class="eyebrow">Step 3 of 3</p>
    <h1 class="ob-title">Choose <em>your options.</em></h1>
    <p class="ob-lede">Pick what fills your option blocks. Most students choose 3 or 4 — you can choose up to 6 and change them later.</p>

    <div class="featured-row">
      <span class="featured-label">${icon('sparkles')} Vocational picks</span>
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
      </div>` : `<p class="selected-empty">Choose from the list above, or tap a vocational pick. You can also skip this and add options later.</p>`}
    </div>
    ${d.error ? `<p class="form-error" role="alert">${icon('circle-alert')} ${esc(d.error)}</p>` : ''}
  </div>`;
}

export function renderOnboarding(app: App): string {
  const d = app.ui.onboarding;
  if (!d) return '';
  const isLast = d.step === 3;
  const backButton = d.step > 1
    ? `<button type="button" class="btn btn-ghost" data-action="ob-back">${icon('arrow-left')} Back</button>`
    : d.editing
      ? `<button type="button" class="btn btn-ghost" data-action="ob-cancel">Cancel</button>`
      : '<span></span>';
  const nextLabel = isLast ? (d.editing ? 'Save my subjects' : 'Build my study desk') : 'Continue';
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
        ${steps(d.step)}
        ${d.editing ? `<button type="button" class="icon-btn" data-action="ob-cancel" aria-label="Cancel editing">${icon('x')}</button>` : ''}
      </header>
      <div class="ob-body">
        ${d.step === 1 ? stepOne(app) : d.step === 2 ? stepTwo(app) : stepThree(app)}
      </div>
      <footer class="ob-actions">
        ${backButton}
        <div class="ob-actions-right">
          ${!isLast && d.step === 1 ? `<button type="button" class="btn btn-text" data-action="ob-skip">Skip for now</button>` : ''}
          <button type="submit" class="btn btn-primary btn-lg" ${d.saving ? 'disabled' : ''}>
            ${d.saving ? `${icon('loader-circle', 'spin')} Saving…` : `${nextLabel} ${icon('arrow-right')}`}
          </button>
        </div>
      </footer>
    </form>
  </div>`;
}
