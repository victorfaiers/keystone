import type { App } from '../app';
import { isAiConfigured, isOnline } from '../core';
import { esc, fmtRelative, icon, plural, renderMarkdown } from '../ui';
import {
  RESEARCH_STAGES,
  evidenceFor,
  kindLabel,
  researchState,
  type ResearchSource,
} from '../deepResearch';
import '../styles/research.css';

const EXAMPLES = [
  'Which revision techniques improve long-term recall for GCSE exams?',
  'Does spaced practice work better than rereading?',
  'How does sleep affect exam performance?',
  'Do practice tests reduce exam anxiety?',
];

const INTRO_STEPS = [
  {
    icon: 'search',
    title: 'Ask a question',
    text: 'A revision or study-skills question. Plain words are fine — focused questions get the best papers.',
  },
  {
    icon: 'database',
    title: 'Real database search',
    text: 'Keystone plans a few searches, then queries PubMed / Europe PMC, OpenAlex and Semantic Scholar.',
  },
  {
    icon: 'scale',
    title: 'Weigh the evidence',
    text: 'Reviews and widely cited studies rank above single papers and preprints. Each source gets an evidence badge.',
  },
  {
    icon: 'book-open',
    title: 'Read the brief',
    text: 'The AI writes a referenced answer from those sources only, and turns the findings into things you can try this week.',
  },
];

function safeUrl(url: string): string {
  return /^https?:\/\//i.test(url || '') ? url : '';
}

function shorten(text: string, max: number): string {
  const clean = String(text ?? '').replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max - 1).trimEnd()}…`;
}

function authorsLine(source: ResearchSource): string {
  if (source.authors.length === 0) return '';
  if (source.authors.length <= 3) return source.authors.join(', ');
  return `${source.authors.slice(0, 3).join(', ')} et al.`;
}

function stageListHtml(current: string | null, completed: string[]): string {
  return `<ol class="research-stages" role="status" aria-live="polite" aria-label="Research progress">
    ${RESEARCH_STAGES.map((stage) => {
      const done = completed.includes(stage.id);
      const active = current === stage.id;
      const cls = done ? 'is-done' : active ? 'is-active' : '';
      const mark = done ? 'circle-check' : active ? 'loader-circle' : 'circle';
      return `<li class="research-stage ${cls}"${active ? ' aria-current="step"' : ''}>
        <span class="research-stage-mark">${icon(mark, active ? 'spin' : '')}</span>
        <span class="research-stage-label">${esc(stage.label)}</span>
      </li>`;
    }).join('')}
  </ol>`;
}

function sourceHtml(source: ResearchSource, index: number): string {
  const evidence = evidenceFor(source);
  const url = safeUrl(source.url);
  const title = url
    ? `<a class="research-source-title" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(source.title)} ${icon('external-link')}</a>`
    : `<span class="research-source-title">${esc(source.title)}</span>`;
  const meta: string[] = [];
  const authors = authorsLine(source);
  if (authors) meta.push(esc(authors));
  if (source.year) meta.push(esc(String(source.year)));
  if (source.venue) meta.push(esc(source.venue));
  const metaParts = meta.join(' · ');
  const citations = source.citations > 0
    ? `<span class="research-cite-count">${icon('quote')} ${source.citations.toLocaleString('en-GB')} citation${source.citations === 1 ? '' : 's'}</span>`
    : '';
  const evidenceIcon = evidence.tone === 'high' ? 'shield-check' : evidence.tone === 'low' ? 'circle-alert' : 'book-open';
  return `<li class="research-source" value="${index}">
    <div class="research-source-rail" aria-hidden="true"><span class="research-source-num">${index}</span></div>
    <article class="research-source-body">
      <div class="research-source-badges">
        <span class="research-badge research-badge-kind">${esc(kindLabel(source.kind))}</span>
        <span class="research-badge research-badge-db">${icon('database')} ${esc(source.database)}</span>
        <span class="research-badge research-badge-evidence tone-${evidence.tone}">${icon(evidenceIcon)} ${esc(evidence.label)}</span>
        ${source.open_access ? `<span class="research-badge research-badge-oa">${icon('globe')} Open access</span>` : ''}
      </div>
      ${title}
      ${metaParts || citations ? `<p class="research-source-meta">${metaParts}${metaParts && citations ? ' · ' : ''}${citations}</p>` : ''}
      ${source.abstract ? `<p class="research-source-abstract">${esc(shorten(source.abstract, 310))}</p>` : ''}
    </article>
  </li>`;
}

function sessionsHtml(): string {
  const s = researchState();
  if (s.sessions.length === 0) {
    return `<div class="research-sessions-empty">${icon('history')}<p>Finished research is saved here on this device. The last 5 reports stay available.</p></div>`;
  }
  return `<ul class="research-sessions">
    ${s.sessions.map((session) => `<li class="research-session ${session.id === s.savedId ? 'is-active' : ''}">
      <button type="button" class="research-session-main" data-action="research-reopen" data-id="${esc(session.id)}">
        <span class="research-session-title">${esc(shorten(session.query, 86))}</span>
        <span class="research-session-meta">${icon('clock')} ${esc(session.at ? fmtRelative(session.at) : 'saved')} · ${plural(session.sources.length, 'source')}</span>
      </button>
      <button type="button" class="research-session-del" data-action="research-delete" data-id="${esc(session.id)}" aria-label="Delete saved research: ${esc(shorten(session.query, 60))}" title="Delete saved research">${icon('trash-2')}</button>
    </li>`).join('')}
  </ul>`;
}

export function renderResearch(app: App): string {
  const s = researchState();
  const online = isOnline();
  const configured = isAiConfigured(app.serverInfo, Boolean(app.ui.account?.is_admin));
  const signedIn = Boolean(app.ui.account);
  const ready = online && configured && signedIn;
  const showIntro = !s.running && !s.answer && s.sources.length === 0;
  const canRetry = Boolean(s.error) && !s.running && s.query.trim().length > 0;

  return `<div class="view research-view">
    <header class="view-head research-head">
      <div>
        <p class="eyebrow">AI tools</p>
        <h1 class="view-title">Deep research</h1>
        <p class="view-sub">Ask a study or revision question. Keystone searches real research databases, weighs the evidence, then writes a referenced answer with practical things to try.</p>
      </div>
      <div class="head-actions">
        <button type="button" class="btn btn-secondary" data-action="go" data-route="tutor">${icon('sparkles')} Open AI tutor</button>
      </div>
    </header>

    ${!online ? `<div class="ai-banner offline-banner" role="status">
      <span class="ai-banner-icon">${icon('cloud-off')}</span>
      <div class="ai-banner-copy">
        <strong>Offline mode — deep research is paused</strong>
        <span>Searching the research databases and writing the answer need a connection. Your saved reports below still open offline.</span>
      </div>
    </div>` : ''}

    ${online && !configured ? `<div class="ai-banner" role="status">
      <span class="ai-banner-icon">${icon('key-round')}</span>
      <div class="ai-banner-copy">
        <strong>Add your own AI API key to use deep research</strong>
        <span>The key is stored only on this device. It writes the search plan and the final evidence brief.</span>
      </div>
      <button type="button" class="btn btn-primary btn-sm" data-action="open-ai-settings">${icon('key-round')} Add API key</button>
    </div>` : ''}

    ${online && !signedIn ? `<div class="ai-banner" role="status">
      <span class="ai-banner-icon">${icon('user-round')}</span>
      <div class="ai-banner-copy">
        <strong>Sign in to search the research databases</strong>
        <span>PubMed / Europe PMC, OpenAlex and Semantic Scholar are searched for your Keystone account. Your own AI key in Settings → AI handles the writing step.</span>
      </div>
      <button type="button" class="btn btn-primary btn-sm" data-action="open-sync">${icon('user-round')} Sign in</button>
    </div>` : ''}

    <div class="research-layout">
      <div class="research-main">
        <section class="research-hero" aria-label="Research question">
          <div class="research-hero-top">
            <span class="research-hero-mark">${icon('telescope')}</span>
            <div class="research-engines" aria-label="Databases searched">
              <span>${icon('database')} PubMed</span>
              <span>OpenAlex</span>
              <span>Semantic Scholar</span>
            </div>
          </div>
          <form class="research-form" data-form="research" autocomplete="off">
            <label class="sr-only" for="research-input">Research question</label>
            <textarea id="research-input" name="query" rows="3" maxlength="400" placeholder="Ask a question, for example: Which revision techniques actually improve long-term recall?" ${s.running ? 'disabled' : ''} aria-describedby="research-form-hint">${esc(s.query)}</textarea>
            <div class="research-form-foot">
              <span class="research-form-hint" id="research-form-hint">${icon('lock')} Searches live scholarly databases, then weighs the evidence. Not a chatbot guess.</span>
              ${s.running
                ? `<button type="button" class="btn btn-secondary research-submit" data-action="research-cancel">${icon('square')} Stop research</button>`
                : `<button type="submit" class="btn btn-primary research-submit" ${ready ? '' : 'disabled'}>${icon('telescope')} Deep research</button>`}
            </div>
          </form>
          <div class="research-examples">
            <span class="research-examples-label">Try one</span>
            <div class="research-chip-row">
              ${EXAMPLES.map((q) => `<button type="button" class="research-chip" data-action="research-example" data-q="${esc(q)}">${esc(q)}</button>`).join('')}
            </div>
          </div>
        </section>

        ${s.running ? `<section class="research-progress" aria-label="Research in progress">
          <div class="research-progress-head">
            <span class="research-progress-kicker">${icon('telescope')} Researching</span>
            <span class="research-progress-query">${esc(shorten(s.query, 110))}</span>
          </div>
          ${stageListHtml(s.stage, s.completed)}
        </section>` : ''}

        ${s.error ? `<div class="research-error" role="alert">
          ${icon('circle-alert')}
          <div>
            <strong>Research could not finish</strong>
            <span>${esc(s.error)}</span>
          </div>
          ${canRetry ? `<button type="button" class="btn btn-secondary btn-sm" data-action="research-run">${icon('rotate-ccw')} Try again</button>` : ''}
        </div>` : ''}

        ${s.answer ? `<section class="research-brief" aria-label="Research brief">
          <header class="research-brief-head">
            <div>
              <p class="research-brief-kicker">${icon('sparkles')} Evidence brief</p>
              <h2>${esc(shorten(s.query, 150))}</h2>
              <p class="research-brief-meta">${icon('book-open')} Written from ${plural(s.sources.length, 'source')} · check the linked studies before changing how you revise.</p>
            </div>
            <button type="button" class="btn btn-ghost btn-sm" data-action="research-clear">${icon('square-pen')} New question</button>
          </header>
          <div class="research-answer markdown">${renderMarkdown(s.answer)}</div>
          ${s.followUps.length ? `<div class="research-followups">
            <span class="research-followups-label">${icon('compass')} Go deeper</span>
            <div class="research-chip-row">
              ${s.followUps.map((q) => `<button type="button" class="research-chip" data-action="research-example" data-q="${esc(q)}">${esc(q)} ${icon('arrow-right')}</button>`).join('')}
            </div>
          </div>` : ''}
        </section>` : ''}

        ${s.sources.length ? `<section class="research-sources" aria-label="Sources">
          <header class="research-sources-head">
            <h2>${icon('book-open')} Evidence ledger</h2>
            <span class="research-sources-count">${plural(s.sources.length, 'source')} · ${s.sources.filter((x) => x.kind === 'review').length} review${s.sources.filter((x) => x.kind === 'review').length === 1 ? '' : 's'}</span>
          </header>
          <ol class="research-source-list">
            ${s.sources.map((source, i) => sourceHtml(source, i + 1)).join('')}
          </ol>
        </section>` : ''}

        ${showIntro ? `<section class="research-intro" aria-label="How deep research works">
          ${INTRO_STEPS.map((step) => `<article class="research-intro-step">
            <span class="research-intro-icon">${icon(step.icon)}</span>
            <strong>${esc(step.title)}</strong>
            <p>${esc(step.text)}</p>
          </article>`).join('')}
        </section>` : ''}

        <p class="research-footnote">${icon('info')} <span>Sources come from live scholarly databases (PubMed / Europe PMC, OpenAlex and Semantic Scholar). The AI summary can make mistakes and database coverage is never complete — open the linked study or ask your teacher before changing how you revise.</span></p>
      </div>

      <aside class="research-side">
        <section class="research-side-card">
          <h2>${icon('history')} Recent research</h2>
          ${sessionsHtml()}
        </section>
        <section class="research-side-card research-side-note">
          <h2>${icon('shield-check')} How the evidence is graded</h2>
          <ul class="research-grade-list">
            <li><span class="research-badge research-badge-evidence tone-high">${icon('shield-check')} High: review</span><span>Systematic review or meta-analysis — pools many studies.</span></li>
            <li><span class="research-badge research-badge-evidence tone-mid">${icon('book-open')} Peer-reviewed study</span><span>A single study checked by other researchers.</span></li>
            <li><span class="research-badge research-badge-evidence tone-low">${icon('circle-alert')} Limited: preprint</span><span>Not yet peer reviewed — treat it as a hint, not proof.</span></li>
          </ul>
        </section>
        <section class="research-side-card research-side-note">
          <h2>${icon('lightbulb')} Getting a good answer</h2>
          <p>Name the age group and exam (for example “for GCSE revision”), ask one question at a time, and use “Try one” if you are not sure what to ask.</p>
        </section>
      </aside>
    </div>
  </div>`;
}
