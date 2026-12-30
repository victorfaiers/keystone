// The full-page knowledge organiser sheet: a printable, PDF-like study page
// with a designed layout, diagrams, key terms, examiner phrases, common
// mistakes, model-answer links and a source list — plus the editor and the AI
// study panel. Also used by the Cover & Check, card and Obsidian tools.

import type { App } from '../app';
import type { KoDiagram, KnowledgeEntry } from '../data/schema';
import { answersForOrganiser } from '../data/answers';
import { hasKoEdit, koPersonalNotes, sheetFactCount, sheetKeywords, sheetSections, sheetTerms } from '../koTools';
import { esc, icon, plural, renderMarkdown, tint } from '../ui';
import { isAiConfigured } from '../core';
import { sheetsForSubject } from './rag';

export interface KoMeta {
  label: string;
  icon: string;
  color: string;
  board: string;
  paperTitle: string;
}

/** Subject label, colour, icon, board and paper title for an organiser. */
export function koMeta(app: App, entry: KnowledgeEntry): KoMeta {
  const info = app.catalog.find((s) => s.id === entry.subjectId);
  const sheet = sheetsForSubject(app, entry.subjectId).find((s) => s.subjectId === entry.subjectId);
  const paper = sheet?.papers.find((p) => p.id === entry.paper);
  return {
    label: info?.name || sheet?.label || entry.subjectId,
    icon: info?.icon || 'book-open',
    color: info?.color || '#2743e3',
    board: sheet?.examBoard && sheet.examBoard !== 'Starter sheet' ? sheet.examBoard : '',
    paperTitle: paper?.title || '',
  };
}

function diagramHtml(d: KoDiagram): string {
  let body = '';
  if (d.kind === 'flow') {
    body = `<ol class="kos-flow">${d.steps
      .map((s, i) => `<li class="kos-flow-step"><span class="kos-flow-num">${i + 1}</span><div class="kos-flow-text"><strong>${esc(s.label)}</strong>${s.note ? `<small>${esc(s.note)}</small>` : ''}</div></li>`)
      .join('')}</ol>`;
  } else if (d.kind === 'timeline') {
    body = `<ol class="kos-timeline">${d.events
      .map((e) => `<li><span class="kos-tl-when">${esc(e.when)}</span><span class="kos-tl-what">${esc(e.what)}</span></li>`)
      .join('')}</ol>`;
  } else if (d.kind === 'compare') {
    body = `<div class="kos-compare">
      <div class="kos-cmp-col"><h5>${esc(d.leftLabel)}</h5><ul>${d.left.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>
      <div class="kos-cmp-vs" aria-hidden="true">vs</div>
      <div class="kos-cmp-col is-right"><h5>${esc(d.rightLabel)}</h5><ul>${d.right.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>
    </div>`;
  } else if (d.kind === 'layers') {
    body = `<ol class="kos-layers">${d.layers
      .map((l, i) => `<li style="--tone:${(0.1 + (i / Math.max(1, d.layers.length - 1)) * 0.34).toFixed(2)}"><span class="kos-layer-tag">${esc(l.label)}</span>${l.note ? `<span class="kos-layer-note">${esc(l.note)}</span>` : ''}</li>`)
      .join('')}</ol>`;
  } else if (d.kind === 'cycle') {
    body = `<ol class="kos-cycle">${d.steps
      .map((s, i) => `<li><span class="kos-cycle-num">${i + 1}<small>/${d.steps.length}</small></span><div><strong>${esc(s.label)}</strong>${s.note ? `<small>${esc(s.note)}</small>` : ''}</div></li>`)
      .join('')}</ol>`;
  } else {
    const max = Math.max(1, ...d.bars.map((b) => b.value));
    body = `<ul class="kos-bars">${d.bars
      .map((b) => `<li><div class="kos-bar-head"><strong>${esc(b.label)}</strong><span>${esc(b.value)}${b.hint ? ` · ${esc(b.hint)}` : ''}</span></div><div class="kos-bar-track"><span class="kos-bar-fill" style="width:${Math.max(6, Math.round((b.value / max) * 100))}%"></span></div></li>`)
      .join('')}</ul>`;
  }
  return `<section class="kos-panel kos-visual">
    <h3 class="kos-panel-title">${icon('eye')} <span>${esc(d.title)}</span></h3>
    ${body}
    ${d.note ? `<p class="kos-visual-note">${esc(d.note)}</p>` : ''}
  </section>`;
}

/** A keyword concept web (used when an organiser has no designed diagram). */
function keywordWebHtml(entry: KnowledgeEntry): string {
  const words = sheetKeywords(entry).slice(0, 12);
  if (words.length < 3) return '';
  return `<section class="kos-panel kos-visual kos-web">
    <h3 class="kos-panel-title">${icon('workflow')} <span>Key word web</span></h3>
    <div class="kos-web-map">
      <span class="kos-web-core">${esc(entry.title.length > 34 ? `${entry.title.slice(0, 32)}…` : entry.title)}</span>
      ${words.map((w, i) => `<span class="kos-web-chip" style="--i:${i};--n:${words.length}">${esc(w)}</span>`).join('')}
    </div>
    <p class="kos-visual-note">Link each word to a fact on this sheet. If you can explain every word, you know the topic.</p>
  </section>`;
}

function sectionPanel(section: { heading: string; icon?: string; bullets: string[] }, index: number): string {
  return `<section class="kos-panel kos-sec">
    <h3 class="kos-panel-title"><span class="kos-sec-num">${String(index + 1).padStart(2, '0')}</span>${icon(section.icon || 'book-open')}<span>${esc(section.heading)}</span></h3>
    <ul class="kos-bullets">${section.bullets.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>
  </section>`;
}

/** The A4-style printable sheet itself. */
export function renderSheetPaper(app: App, entry: KnowledgeEntry): string {
  const meta = koMeta(app, entry);
  const sheet = entry.sheet || {};
  const sections = sheetSections(entry);
  const terms = sheetTerms(entry);
  const notes = koPersonalNotes(entry.id);
  const answers = answersForOrganiser(entry.id);
  const keywords = sheetKeywords(entry);
  const factCount = sheetFactCount(entry);
  const heading = [meta.label, meta.board, meta.paperTitle].filter(Boolean).join(' · ');

  return `<article class="kos-paper" id="ko-sheet" data-ko-sheet="${esc(entry.id)}" style="--subj:${meta.color};--subj-tint:${tint(meta.color, 0.09)};--subj-soft:${tint(meta.color, 0.16)}">
    <header class="kos-hero">
      <div class="kos-hero-main">
        <p class="kos-kicker">${icon(meta.icon)} Knowledge organiser · ${esc(entry.topic)}${entry.subtopic ? ` · ${esc(entry.subtopic)}` : ''}</p>
        <h1>${esc(entry.title)}</h1>
        ${sheet.bigQuestion ? `<p class="kos-bigq"><span>Big question</span>${esc(sheet.bigQuestion)}</p>` : ''}
        ${sheet.overview ? `<p class="kos-overview">${esc(sheet.overview)}</p>` : ''}
        <p class="kos-meta-line">${esc(heading)}</p>
      </div>
      <div class="kos-hero-side" aria-hidden="true">
        <span class="kos-hero-icon">${icon(meta.icon)}</span>
        <dl class="kos-stats">
          <div><dt>${factCount}</dt><dd>facts</dd></div>
          <div><dt>${terms.length || keywords.length}</dt><dd>key terms</dd></div>
          <div><dt>${entry.formulas?.length || 0}</dt><dd>equations</dd></div>
        </dl>
      </div>
    </header>
    <div class="kos-grid">
      <main class="kos-main">
        ${sections.map((s, i) => sectionPanel(s, i)).join('')}
        ${entry.formulas?.length ? `<section class="kos-panel kos-equations">
          <h3 class="kos-panel-title">${icon('calculator')} <span>Equations and rules to learn</span></h3>
          <div class="kos-eq-list">${entry.formulas.map((f) => `<code class="kos-eq">${esc(f)}</code>`).join('')}</div>
        </section>` : ''}
        ${sheet.phrases?.length ? `<section class="kos-panel kos-phrases">
          <h3 class="kos-panel-title">${icon('quote')} <span>Say it like an examiner</span></h3>
          <ul class="kos-quote-list">${sheet.phrases.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>
        </section>` : ''}
        ${sheet.mistakes?.length ? `<section class="kos-panel kos-mistakes">
          <h3 class="kos-panel-title">${icon('triangle-alert')} <span>Avoid these mistakes</span></h3>
          <ul class="kos-mistake-list">${sheet.mistakes.map((m) => `<li>${esc(m)}</li>`).join('')}</ul>
        </section>` : ''}
        ${notes.trim() ? `<section class="kos-panel kos-notes">
          <h3 class="kos-panel-title">${icon('pen-tool')} <span>My notes</span></h3>
          <div class="kos-notes-body">${renderMarkdown(notes)}</div>
        </section>` : ''}
      </main>
      <aside class="kos-rail">
        ${sheet.diagram ? diagramHtml(sheet.diagram) : keywordWebHtml(entry)}
        ${terms.length ? `<section class="kos-panel kos-terms">
          <h3 class="kos-panel-title">${icon('key-round')} <span>Key terms</span></h3>
          <dl class="kos-term-list">${terms.map((t) => `<div><dt>${esc(t.term)}</dt><dd>${esc(t.meaning)}</dd></div>`).join('')}</dl>
        </section>` : keywords.length ? `<section class="kos-panel kos-terms">
          <h3 class="kos-panel-title">${icon('key-round')} <span>Key words</span></h3>
          <div class="kos-chip-wrap">${keywords.map((k) => `<span class="kos-chip">${esc(k)}</span>`).join('')}</div>
        </section>` : ''}
        ${entry.examTip ? `<section class="kos-panel kos-tip">
          <h3 class="kos-panel-title">${icon('lightbulb')} <span>Exam tip</span></h3>
          <p>${esc(entry.examTip)}</p>
        </section>` : ''}
        ${answers.length ? `<section class="kos-panel kos-answers">
          <h3 class="kos-panel-title">${icon('award')} <span>Grade 9 model answers</span></h3>
          <ul class="kos-answer-list">${answers.map((a) => `<li><button type="button" class="kos-answer-link" data-action="ans-open" data-id="${esc(a.id)}"><strong>${esc(a.title)}</strong><small>${esc(a.gradeNote)}</small></button></li>`).join('')}</ul>
        </section>` : ''}
        ${sheet.sources?.length ? `<section class="kos-panel kos-sources">
          <h3 class="kos-panel-title">${icon('link-2')} <span>Check and read more</span></h3>
          <ul class="kos-source-list">${sheet.sources.map((s) => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.label)} ${icon('external-link')}</a>${s.note ? `<small>${esc(s.note)}</small>` : ''}</li>`).join('')}</ul>
        </section>` : ''}
      </aside>
    </div>
    <footer class="kos-foot">
      <span>${icon('layers')} Keystone · ${esc(meta.label)} · ${esc(entry.title)}</span>
      <span>Always check against your exam board and class notes.</span>
    </footer>
  </article>`;
}

/** Editor form shown when the student chooses "Edit sheet". */
function editorHtml(app: App, entry: KnowledgeEntry): string {
  const draft = app.ui.knowledge.sheetEdit;
  if (!draft) return '';
  const meta = koMeta(app, entry);
  return `<form class="kos-editor" data-form="ko-edit" style="--subj:${meta.color}">
    <div class="kos-editor-head">
      <div>
        <p class="eyebrow">Edit sheet</p>
        <h2>Make this organiser yours</h2>
        <p>Your changes are saved on this device only and layered over the built-in sheet. Reset at any time to get the original back.</p>
      </div>
    </div>
    <div class="kos-editor-grid">
      <label class="kos-field"><span>Title</span><input type="text" name="title" value="${esc(draft.title)}" autocomplete="off" /></label>
      <label class="kos-field"><span>Big question</span><input type="text" name="bigQuestion" value="${esc(draft.bigQuestion)}" autocomplete="off" /></label>
      <label class="kos-field kos-field-wide"><span>Overview</span><textarea name="overview" rows="2">${esc(draft.overview)}</textarea></label>
      <label class="kos-field kos-field-wide"><span>Exam tip</span><textarea name="examTip" rows="2">${esc(draft.examTip)}</textarea></label>
      <label class="kos-field kos-field-wide"><span>My notes (Markdown works — links, lists, **bold**)</span><textarea name="notes" rows="4" placeholder="Add your own examples, teacher's tips or quotations…">${esc(draft.notes)}</textarea></label>
    </div>
    <div class="kos-editor-sections">
      <h3>Sections</h3>
      ${draft.sections.map((sec, i) => `<fieldset class="kos-edit-sec" data-sec="${i}">
        <input type="hidden" name="sec_icon_${i}" value="${esc(sec.icon || 'book-open')}" />
        <div class="kos-edit-sec-head">
          <span class="kos-sec-num">${String(i + 1).padStart(2, '0')}</span>
          <input type="text" name="sec_heading_${i}" value="${esc(sec.heading)}" aria-label="Section ${i + 1} heading" autocomplete="off" />
          <button type="button" class="icon-btn subtle" data-action="ko-edit-remove-section" data-index="${i}" aria-label="Remove section ${i + 1}" title="Remove section">${icon('trash-2')}</button>
        </div>
        <textarea name="sec_bullets_${i}" rows="${Math.max(3, Math.min(10, sec.bullets.split('\n').length + 1))}" aria-label="Section ${i + 1} bullets" placeholder="One fact per line…">${esc(sec.bullets)}</textarea>
      </fieldset>`).join('')}
      <button type="button" class="btn btn-secondary btn-sm" data-action="ko-edit-add-section">${icon('plus')} Add a section</button>
    </div>
    <label class="kos-field kos-field-wide"><span>Key terms (one per line, like “Agape: unconditional love”)</span><textarea name="terms" rows="6" placeholder="Term: meaning">${esc(draft.termsText)}</textarea></label>
    <div class="kos-editor-actions">
      <button type="submit" class="btn btn-primary">${icon('check')} Save changes</button>
      <button type="button" class="btn btn-secondary" data-action="ko-edit-cancel">Cancel</button>
      <button type="button" class="btn btn-ghost" data-action="ko-edit-reset">${icon('rotate-ccw')} Reset to built-in sheet</button>
    </div>
  </form>`;
}

function cardPickerHtml(entry: KnowledgeEntry): string {
  const sections = sheetSections(entry);
  const terms = sheetTerms(entry);
  const formulas = entry.formulas || [];
  return `<form class="kos-cardpick no-print" data-form="ko-cards-add" data-id="${esc(entry.id)}">
    <div class="kos-cardpick-head">
      <strong>${icon('layers')} Make flashcards from this sheet</strong>
      <button type="button" class="icon-btn subtle" data-action="ko-cards-close" aria-label="Close flashcard picker">${icon('x')}</button>
    </div>
    <p>Tick the parts you want to learn. Each fact becomes a fill-the-gap card, each key term a question card and each equation a formula card. Cards you already have are skipped, and edited sheets use your version.</p>
    <div class="kos-cardpick-grid">
      ${sections.map((s, i) => `<label><input type="checkbox" name="sec_${i}" checked /><span>${esc(s.heading)}<small>${plural(s.bullets.length, 'fact')}</small></span></label>`).join('')}
      ${terms.length ? `<label><input type="checkbox" name="terms" checked /><span>Key terms<small>${plural(terms.length, 'term')}</small></span></label>` : ''}
      ${formulas.length ? `<label><input type="checkbox" name="formulas" checked /><span>Equations and rules<small>${plural(formulas.length, 'formula')}</small></span></label>` : ''}
    </div>
    <div class="kos-cardpick-actions">
      <button type="submit" class="btn btn-primary btn-sm">${icon('layers')} Add ticked parts to my deck</button>
      <button type="button" class="btn btn-ghost btn-sm" data-action="ko-cards-close">Cancel</button>
    </div>
  </form>`;
}

/** Render the whole sheet page (toolbar, modes, AI panel, paper or editor). */
export function renderKoSheet(app: App, entry: KnowledgeEntry): string {
  const state = app.ui.knowledge;
  const meta = koMeta(app, entry);
  const editing = Boolean(state.sheetEdit);
  const ai = state.sheetAi;
  const configured = isAiConfigured(app.serverInfo, Boolean(app.ui.account?.is_admin));
  const edited = hasKoEdit(entry.id);

  const toolbar = `<div class="kos-toolbar no-print">
    <button type="button" class="kos-back" data-action="ko-sheet-back">${icon('arrow-left')} Organiser library</button>
    <div class="kos-tools">
      <button type="button" class="btn btn-secondary btn-sm" data-action="ko-print">${icon('printer')} Print / Save as PDF</button>
      <button type="button" class="btn btn-secondary btn-sm" data-action="ko-cover" data-id="${esc(entry.id)}">${icon('book-open-check')} Cover &amp; Check</button>
      <button type="button" class="btn btn-secondary btn-sm" data-action="ko-cards" data-id="${esc(entry.id)}">${icon('layers')} Make flashcards</button>
      <button type="button" class="btn btn-secondary btn-sm" data-action="ko-ai-cards" data-id="${esc(entry.id)}">${icon('sparkles')} AI flashcards</button>
      <button type="button" class="btn btn-secondary btn-sm" data-action="ko-obsidian" data-id="${esc(entry.id)}">${icon('notebook-pen')} Save Obsidian note</button>
      <button type="button" class="btn btn-ghost btn-sm" data-action="ko-obsidian-download" data-id="${esc(entry.id)}" title="Download an Obsidian-ready Markdown file">${icon('file-down')} .md</button>
      ${editing ? '' : `<button type="button" class="btn btn-ghost btn-sm" data-action="ko-edit" data-id="${esc(entry.id)}">${icon('pencil')} Edit sheet</button>`}
      <button type="button" class="btn btn-ghost btn-sm" data-action="ko-to-rag" data-id="${esc(entry.id)}">${icon('chart-column')} Rate in RAG</button>
    </div>
  </div>`;

  if (editing) {
    return `<div class="kos-wrap kos-editing" style="--subj:${meta.color};--subj-tint:${tint(meta.color, 0.09)}">${toolbar}${editorHtml(app, entry)}</div>`;
  }

  const aiBlock = `<section class="kos-ai no-print" style="--subj:${meta.color};--subj-tint:${tint(meta.color, 0.09)}">
    <div class="kos-ai-head">
      <span class="kos-ai-badge">${icon('sparkles')}</span>
      <div>
        <strong>Study this sheet with AI</strong>
        <small>${configured ? 'The tutor reads this sheet and answers from it.' : 'Add your own AI API key in Settings → AI to use these buttons.'}</small>
      </div>
    </div>
    <div class="kos-ai-actions">
      <button type="button" class="btn btn-secondary btn-sm" data-action="ko-ai-run" data-kind="explain" data-id="${esc(entry.id)}" ${ai?.loading ? 'disabled' : ''}>${icon('lightbulb')} Explain simply</button>
      <button type="button" class="btn btn-secondary btn-sm" data-action="ko-ai-run" data-kind="plan" data-id="${esc(entry.id)}" ${ai?.loading ? 'disabled' : ''}>${icon('list')} Grade 9 answer plan</button>
      <button type="button" class="btn btn-primary btn-sm" data-action="ko-ask" data-id="${esc(entry.id)}">${icon('message-square')} Quiz me in the tutor</button>
    </div>
    <form class="kos-ai-mark" data-form="ko-ai-mark" data-id="${esc(entry.id)}">
      <label class="kos-field">
        <span>Blurt test: cover the sheet, write what you remember, then let the AI mark it</span>
        <textarea name="blurt" rows="2" data-input="ko-ai-blurt" placeholder="Write everything you can remember about this topic…">${esc(ai?.blurt || '')}</textarea>
      </label>
      <button type="submit" class="btn btn-secondary btn-sm" ${ai?.loading ? 'disabled' : ''}>${icon('check-check')} Mark my recall</button>
    </form>
    ${ai?.loading ? `<p class="kos-ai-status">${icon('loader-circle', 'spin')} Thinking about this sheet…</p>` : ''}
    ${ai?.error ? `<p class="kos-ai-error">${icon('circle-alert')} ${esc(ai.error)}</p>` : ''}
    ${ai?.text ? `<div class="kos-ai-out"><div class="kos-ai-out-head"><strong>${ai.kind === 'mark' ? 'Examiner feedback on your recall' : ai.kind === 'plan' ? 'Your Grade 9 answer plan' : 'Your simple explanation'}</strong><button type="button" class="icon-btn subtle" data-action="ko-ai-close" aria-label="Close AI answer">${icon('x')}</button></div>${renderMarkdown(ai.text)}</div>` : ''}
  </section>`;

  const editedBanner = edited ? `<p class="kos-edited-note no-print">${icon('pencil')} You have edited this sheet. Your version is shown below. <button type="button" class="btn btn-ghost btn-sm" data-action="ko-edit" data-id="${esc(entry.id)}">Edit again</button></p>` : '';

  return `<div class="kos-wrap" style="--subj:${meta.color};--subj-tint:${tint(meta.color, 0.09)}">
    ${toolbar}
    ${editedBanner}
    ${state.sheetCards ? cardPickerHtml(entry) : ''}
    ${aiBlock}
    ${renderSheetPaper(app, entry)}
  </div>`;
}

/** Summarise an organiser for the library card (term count, sections). */
export function koSheetSummary(entry: KnowledgeEntry): string {
  const sections = sheetSections(entry).length;
  const terms = sheetTerms(entry).length;
  const parts = [plural(sheetFactCount(entry), 'fact'), plural(sections, 'panel')];
  if (terms) parts.push(plural(terms, 'key term'));
  if (entry.sheet?.diagram) parts.push('visual');
  return parts.join(' · ');
}
