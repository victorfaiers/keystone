import type { App } from '../app';
import { activeNotes, subjectIds, subjectInfo } from '../derive';
import type { Note } from '../types';
import { noteTopicTrees, parseNoteFolder, slugKey } from '../noteTopics';
import { esc, fmtRelative, icon, matchesSearch, renderMarkdown, stripMarkdown, truncate } from '../ui';
import '../sidebar';

export const FORMAT_BUTTONS: { tool: string; label: string; title: string }[] = [
  { tool: 'bold', label: 'B', title: 'Bold' },
  { tool: 'italic', label: 'I', title: 'Italic' },
  { tool: 'h2', label: 'H2', title: 'Heading' },
  { tool: 'bullet', label: '•', title: 'Bullet list' },
  { tool: 'check', label: '☑', title: 'Checklist' },
  { tool: 'quote', label: '❝', title: 'Quote' },
  { tool: 'code', label: '</>', title: 'Inline code' },
  { tool: 'wikilink', label: '[[ ]]', title: 'Wikilink to another note' },
  { tool: 'link', label: 'Link', title: 'Markdown link' },
  { tool: 'tag', label: '#', title: 'Tag' },
];

// ----------------------------- live block helpers -----------------------------

/** Split Markdown into editable blocks at blank lines outside fenced code. */
export function splitMarkdownBlocks(body: string): string[] {
  const lines = (body || '').replace(/\r\n/g, '\n').split('\n');
  const out: string[] = [];
  let cur: string[] = [];
  let fence = false;
  const push = () => {
    const raw = cur.join('\n');
    cur = [];
    if (raw.trim() !== '') out.push(raw);
  };
  for (const line of lines) {
    if (/^\s*(```|~~~)/.test(line)) {
      fence = !fence;
      cur.push(line);
      continue;
    }
    if (!fence && line.trim() === '') {
      push();
      continue;
    }
    cur.push(line);
  }
  push();
  return out;
}

export function joinMarkdownBlocks(blocks: string[]): string {
  return blocks.filter((b) => b.trim() !== '').join('\n\n');
}

/** Cache of the blocks while a live block is being edited, so typing blank lines never shifts indices. */
let liveCache: { key: string; blocks: string[] } | null = null;

export function startLiveBlock(app: App, index: number): void {
  const draft = app.ui.notes.draft;
  if (!draft) return;
  const blocks = splitMarkdownBlocks(draft.body);
  while (blocks.length <= index) blocks.push('');
  liveCache = { key: draft.id || '', blocks };
  app.ui.notes.mode = 'live';
  app.ui.notes.editingBlock = index;
}

function liveBlocks(app: App): string[] {
  const draft = app.ui.notes.draft;
  if (!draft) return [];
  const key = draft.id || '';
  if (!liveCache || liveCache.key !== key) {
    liveCache = { key, blocks: splitMarkdownBlocks(draft.body) };
  }
  return liveCache.blocks;
}

/** Update the draft body from the live block textarea while typing. */
export function updateLiveBlock(app: App, index: number, value: string): void {
  const draft = app.ui.notes.draft;
  if (!draft) return;
  const blocks = liveBlocks(app);
  while (blocks.length <= index) blocks.push('');
  blocks[index] = value;
  draft.body = joinMarkdownBlocks(blocks);
  draft.dirty = true;
  draft.saveState = 'unsaved';
  app.updateNoteSaveDom();
  app.scheduleNoteSave();
}

export function clearLiveCache(): void {
  liveCache = null;
}

/** Render the edited block back to Markdown and redraw the live body with fresh block indices. */
export function commitLiveBlock(app: App, el: HTMLTextAreaElement): void {
  const draft = app.ui.notes.draft;
  if (!draft) return;
  const index = Number(el.dataset.noteBlock);
  if (!Number.isFinite(index)) return;
  updateLiveBlock(app, index, el.value);
  liveCache = null;
  if (app.ui.notes.editingBlock === index) app.ui.notes.editingBlock = null;
  if (app.noteTimer) {
    window.clearTimeout(app.noteTimer);
    app.noteTimer = null;
  }
  app.saveNoteNow();
  app.refreshNotePreviewDom();
}

// ----------------------------- filtering -----------------------------

export function noteBelongsToSubject(app: App, note: Note, subjectId: string): boolean {
  if (!subjectId || subjectId === 'all') return true;
  if (note.tags.some((t) => t.toLowerCase() === subjectId.toLowerCase())) return true;
  // Combined Science is shown as three sciences, so old combined-science notes stay visible under each one.
  if (note.tags.some((t) => t.toLowerCase() === 'combined-science') && ['biology', 'chemistry', 'physics'].includes(subjectId)) return true;
  const folder = (note.folder || '').toLowerCase();
  const folderParts = folder.split('/').map((part) => slugKey(part)).filter(Boolean);
  const subjectKey = slugKey(subjectId);
  if (folder === subjectId.toLowerCase() || folderParts.includes(subjectKey)) return true;
  const subject = subjectInfo(app.catalog, subjectId);
  const names = [subject.name, subject.short_name].filter(Boolean).map((n) => slugKey(n));
  return names.some((name) => folderParts.includes(name) || note.tags.some((t) => slugKey(t) === name));
}

export function notesForSubject(app: App, subjectId: string): Note[] {
  return activeNotes(app.ws).filter((n) => noteBelongsToSubject(app, n, subjectId));
}

function filterNotes(app: App, notes: Note[]): Note[] {
  const query = app.ui.notes.search.trim().toLowerCase();
  const tag = app.ui.notes.tagFilter.trim().toLowerCase();
  const subject = app.ui.notes.subjectFilter;
  return notes.filter((n) => {
    if (!noteBelongsToSubject(app, n, subject)) return false;
    if (tag && !n.tags.some((t) => t.toLowerCase() === tag) && !n.body.toLowerCase().includes(`#${tag}`)) return false;
    if (!query) return true;
    return matchesSearch(`${n.title} ${n.body} ${n.folder} ${n.tags.join(' ')}`, query);
  });
}

function noteItem(note: Note, selected: boolean): string {
  const snippet = truncate(stripMarkdown(note.body) || 'Empty note', 84);
  return `<button type="button" class="note-item ${selected ? 'is-selected' : ''}" data-action="select-note" data-id="${esc(note.id)}">
    <span class="note-item-title">${esc(note.title || 'Untitled')}</span>
    <span class="note-item-snippet">${esc(snippet)}</span>
    <span class="note-item-meta">${fmtRelative(note.updated_at)}${note.tags.length ? ` · ${note.tags.slice(0, 2).map((t) => `#${esc(t)}`).join(' ')}` : ''}</span>
  </button>`;
}

/** Note list grouped by folder, for the vault and the subject notes tab. */
export function renderNoteListHtml(app: App): string {
  const notes = activeNotes(app.ws);
  const filtered = filterNotes(app, notes);
  if (filtered.length === 0) {
    const searching = Boolean(app.ui.notes.search.trim() || app.ui.notes.tagFilter.trim());
    return `<div class="empty-soft vault-empty-list"><p>${notes.length === 0 ? 'No notes yet.' : searching ? 'No notes match that search.' : 'No notes here yet.'}</p></div>`;
  }
  const groups = new Map<string, Note[]>();
  for (const note of filtered) {
    const key = (note.folder || '').trim() || 'root';
    const list = groups.get(key) || [];
    list.push(note);
    groups.set(key, list);
  }
  return Array.from(groups.entries()).map(([folder, list]) => `<div class="vault-group">
      <div class="vault-group-head">${icon('folder')}<span>${esc(folder === 'root' ? 'Notes' : folder)}</span><small>${list.length}</small></div>
      <div class="vault-group-items">${list.map((n) => noteItem(n, n.id === app.ui.notes.selectedId)).join('')}</div>
    </div>`).join('');
}

// ----------------------------- editor -----------------------------

const knownTitlesFor = (app: App) => new Set(activeNotes(app.ws).map((n) => n.title.toLowerCase()));

export function renderNoteBlockHtml(app: App, raw: string, index: number): string {
  return `<div class="md-block" data-action="note-edit-block" data-index="${index}" tabindex="0" role="button" aria-label="Edit this block">${renderMarkdown(raw, knownTitlesFor(app))}</div>`;
}

/** HTML for every live-editor block, with the active block shown as a raw Markdown textarea. */
export function renderNoteLiveBodyHtml(app: App): string {
  const draft = app.ui.notes.draft;
  if (!draft) return '';
  const parsed = splitMarkdownBlocks(draft.body);
  const editing = app.ui.notes.editingBlock;
  if (parsed.length === 0 && editing === null) {
    return `<button type="button" class="md-block-empty" data-action="note-add-block"><span>${icon('pen-line')} Start writing…</span><small>Markdown renders as you go. Use ## headings, - lists, **bold** and [[wikilinks]].</small></button>`;
  }
  const blocks = editing !== null && editing >= parsed.length
    ? [...parsed, ...Array.from({ length: editing - parsed.length + 1 }, () => '')]
    : parsed;
  const html = blocks.map((raw, i) => {
    if (editing === i) {
      return `<div class="md-block is-editing">
        <textarea class="md-block-input" id="note-block-${i}" data-input="note-block" data-note-block="${i}" rows="1" spellcheck="true" placeholder="Write Markdown…" aria-label="Edit block ${i + 1}">${esc(raw)}</textarea>
      </div>`;
    }
    return renderNoteBlockHtml(app, raw, i);
  }).join('');
  const addBlock = editing === null
    ? `<button type="button" class="md-add-block" data-action="note-add-block">${icon('plus')} Add block</button>`
    : '';
  return `${html}${addBlock}`;
}

function saveLabel(app: App): string {
  const d = app.ui.notes.draft;
  if (!d) return '';
  return app.noteSaveLabelHtml();
}

/** Subject / Topic / Subtopic selects built from the RAG hierarchy; the folder field stays editable. */
function folderHierarchy(app: App, folder: string): string {
  const trees = noteTopicTrees(app);
  const parts = parseNoteFolder(folder);
  const subjectKey = slugKey(parts.subject);
  const tree = subjectKey ? trees.find((t) => slugKey(t.label) === subjectKey || slugKey(t.id) === subjectKey) : undefined;
  const topicList = tree ? tree.topics : [];
  const topicKey = slugKey(parts.topic);
  const topic = tree?.topics.find((x) => slugKey(x.title) === topicKey);
  const subs = topic ? topic.subtopics : [];
  const withCurrent = (list: string[], current: string) => (current && !list.some((x) => slugKey(x) === slugKey(current)) ? [...list, current] : list);
  const options = (list: string[], current: string, placeholder: string) => `<option value="">${esc(placeholder)}</option>` + withCurrent(list, current)
    .map((x) => `<option value="${esc(x)}" ${current && slugKey(x) === slugKey(current) ? 'selected' : ''}>${esc(x)}</option>`).join('');
  return `<div class="ve-hierarchy">
      <label class="ve-meta-field">${icon('book-open')}<select id="note-subject-select" class="select" data-change="note-subject" aria-label="Note subject">${options(trees.map((t) => t.label), parts.subject, 'Subject')}</select></label>
      <label class="ve-meta-field">${icon('folder')}<select id="note-topic-select" class="select" data-change="note-topic" aria-label="Note topic" ${tree ? '' : 'disabled'}>${options(topicList.map((t) => t.title), parts.topic, tree ? 'Topic' : 'Subject first')}</select></label>
      <label class="ve-meta-field">${icon('list')}<select id="note-subtopic-select" class="select" data-change="note-subtopic" aria-label="Note subtopic" ${topic ? '' : 'disabled'}>${options(subs, parts.subtopic, topic ? 'Subtopic' : 'Topic first')}</select></label>
    </div>`;
}

/** Shared editor panel used by the vault and the subject Notes tab. */
export function renderNoteEditorPanel(app: App, showDraft = true): string {
  const draft = showDraft ? app.ui.notes.draft : null;
  if (!draft) {
    return `<section class="vault-editor vault-editor-empty">
      <div class="ve-empty">${icon('notebook-pen')}<h3>No note selected</h3><p>Pick a note or start a new one.</p><button type="button" class="btn btn-primary btn-sm" data-action="new-note">${icon('plus')} New note</button></div>
    </section>`;
  }
  const mode = app.ui.notes.mode;
  const knownTitles = knownTitlesFor(app);
  return `<section class="vault-editor">
    <div class="ve-top">
      <input class="note-title-input" id="note-title-input" data-note-field="title" type="text" maxlength="160" placeholder="Untitled note" value="${esc(draft.title)}" aria-label="Note title" />
      <div class="note-editor-actions">
        <span id="note-save-state">${saveLabel(app)}</span>
        <button type="button" class="btn btn-secondary btn-sm" data-action="note-ai-cards" title="Make flashcards from this note with AI">${icon('sparkles')} Flashcards</button>
        <button type="button" class="icon-btn subtle danger-hover" data-action="delete-note" data-id="${esc(draft.id)}" aria-label="Delete note" title="Delete note">${icon('trash-2')}</button>
      </div>
    </div>
    ${folderHierarchy(app, draft.folder)}
    <div class="ve-meta">
      <label class="ve-meta-field">${icon('folder')}<input id="note-folder-input" data-note-field="folder" type="text" placeholder="Subject / Topic / Subtopic" value="${esc(draft.folder)}" aria-label="Note folder" /></label>
      <label class="ve-meta-field">${icon('tag')}<input id="note-tags-input" data-note-field="tags" type="text" placeholder="tags, comma separated" value="${esc(draft.tags)}" aria-label="Note tags" /></label>
    </div>
    <div class="ve-bar">
      <div class="seg-tabs mini md-mode-switch" role="tablist" aria-label="Editor mode">
        <button type="button" class="seg-tab ${mode === 'live' ? 'is-active' : ''}" data-action="note-mode" data-mode="live" role="tab" aria-selected="${mode === 'live'}">Live</button>
        <button type="button" class="seg-tab ${mode === 'split' ? 'is-active' : ''}" data-action="note-mode" data-mode="split" role="tab" aria-selected="${mode === 'split'}">Split</button>
        <button type="button" class="seg-tab ${mode === 'source' ? 'is-active' : ''}" data-action="note-mode" data-mode="source" role="tab" aria-selected="${mode === 'source'}">Markdown</button>
      </div>
      <div class="note-toolbar" role="toolbar" aria-label="Formatting">
        ${FORMAT_BUTTONS.map((b) => `<button type="button" class="fmt-btn fmt-${b.tool}" data-action="note-format" data-tool="${b.tool}" title="${esc(b.title)}" aria-label="${esc(b.title)}">${esc(b.label)}</button>`).join('')}
        <button type="button" class="fmt-btn fmt-help ${app.ui.notes.showMarkdownHelp ? 'is-active' : ''}" data-action="markdown-help-toggle" title="Markdown help" aria-label="Markdown help" aria-expanded="${app.ui.notes.showMarkdownHelp}">?</button>
      </div>
    </div>
    ${app.ui.notes.showMarkdownHelp ? `<div class="md-help-panel">
      <div><strong>Markdown basics</strong><span><code># Heading</code> · <code>## Section</code> · <code>**bold**</code> · <code>*italic*</code> · <code>- list</code> · <code>- [ ] task</code> · <code>&gt; quote</code> · <code>[[Note title]]</code> · <code>#tag</code> · <code>[label](url)</code></span></div>
      <button type="button" class="link-btn small" data-action="open-help" data-topic="markdown">Full guide</button>
    </div>` : ''}
    ${mode === 'live'
      ? `<div class="md-live" id="note-live">${renderNoteLiveBodyHtml(app)}</div>`
      : mode === 'split'
        ? `<div class="md-split">
            <div class="md-source"><textarea id="note-body-input" class="note-source-input" data-note-field="body" spellcheck="true" placeholder="Write Markdown here…" aria-label="Note Markdown">${esc(draft.body)}</textarea></div>
            <div class="md-split-preview" id="note-preview" aria-label="Preview">${renderMarkdown(draft.body, knownTitles)}</div>
          </div>`
        : `<div class="md-source"><textarea id="note-body-input" class="note-source-input" data-note-field="body" spellcheck="true" placeholder="Write Markdown here…" aria-label="Note Markdown">${esc(draft.body)}</textarea></div>`}
    ${renderNoteLinks(app)}
  </section>`;
}

function renderNoteLinks(app: App): string {
  const links = app.ui.noteLinks;
  if (!links || (links.outgoing.length === 0 && links.backlinks.length === 0)) return '';
  const row = (label: string, items: typeof links.outgoing) => items.length === 0 ? '' : `<div class="note-links-row"><span class="note-links-label">${icon(label === 'Links from this note' ? 'link-2' : 'arrow-down')} ${esc(label)}</span><div class="note-links-list">${items.map((ref) => `<button type="button" class="note-link-chip ${ref.exists ? '' : 'is-missing'}" data-action="open-wikilink" data-title="${esc(ref.title)}">${esc(ref.title)}</button>`).join('')}</div></div>`;
  return `<div class="note-links-panel">${row('Links from this note', links.outgoing)}${row('Backlinks', links.backlinks)}</div>`;
}

// ----------------------------- vault view -----------------------------

function subjectRail(app: App): string {
  const profile = app.ws.profile!;
  const notes = activeNotes(app.ws);
  const filter = app.ui.notes.subjectFilter;
  const ids = subjectIds(profile);
  const total = notes.length;
  return `<aside class="vault-rail" id="vault-subjects-rail" aria-label="Vault subjects">
    <p class="vault-rail-label">Subjects</p>
    <button type="button" class="vault-subject ${filter === 'all' ? 'is-active' : ''}" data-action="vault-subject" data-id="all" aria-pressed="${filter === 'all'}">
      ${icon('notebook-tabs')}<span class="vault-subject-name">All notes</span><small>${total}</small>
    </button>
    ${ids.map((id) => {
      const s = subjectInfo(app.catalog, id);
      const count = notes.filter((n) => noteBelongsToSubject(app, n, id)).length;
      return `<button type="button" class="vault-subject ${filter === id ? 'is-active' : ''}" data-action="vault-subject" data-id="${esc(id)}" aria-pressed="${filter === id}" style="--subj:${s.color}">
        ${icon(s.icon)}<span class="vault-subject-name">${esc(s.name)}</span><small>${count}</small>
      </button>`;
    }).join('')}
  </aside>`;
}

function vaultList(app: App, embedded: boolean): string {
  const notes = activeNotes(app.ws);
  const filtered = filterNotes(app, notes);
  const shown = app.ui.notes.search.trim() || app.ui.notes.tagFilter || app.ui.notes.subjectFilter !== 'all' ? filtered.length : notes.length;
  const total = app.ui.notes.subjectFilter === 'all' ? notes.length : notes.filter((n) => noteBelongsToSubject(app, n, app.ui.notes.subjectFilter)).length;
  return `<aside class="vault-list-col" id="vault-note-list">
    <div class="note-list-tools">
      <div class="search-field">
        ${icon('search')}
        <input id="note-search" type="search" data-input="note-search" placeholder="Search notes…" value="${esc(app.ui.notes.search)}" aria-label="Search notes" />
      </div>
      ${embedded ? '' : `<button type="button" class="icon-btn bordered" data-action="new-note" aria-label="New note" title="New note">${icon('plus')}</button>`}
    </div>
    ${app.ui.notes.tagFilter ? `<div class="tag-filter-bar">${icon('tag')} #${esc(app.ui.notes.tagFilter)} <button type="button" class="link-btn small" data-action="note-clear-tag">Clear</button></div>` : ''}
    <div class="note-count">${shown === total ? `${total} note${total === 1 ? '' : 's'}` : `${shown} of ${total} notes`}</div>
    <div class="note-list vault-list" id="note-list-items">${renderNoteListHtml(app)}</div>
  </aside>`;
}

/** Full vault view: subject rail, grouped note list and the live Markdown editor. */
export function renderNotes(app: App): string {
  app.ensureNoteDraft();
  const draft = app.ui.notes.draft;
  const inFilter = draft ? noteBelongsToSubject(app, activeNotes(app.ws).find((n) => n.id === draft.id) || (draft as unknown as Note), app.ui.notes.subjectFilter) : true;
  const vaultBadge = app.ui.vaultResult?.name ? `<span class="chip-soft">${icon('folder-sync')} ${esc(app.ui.vaultResult.name)}</span>` : '';
  return `<div class="view vault-view">
    <header class="vault-head">
      <div class="vault-head-title">
        <span class="vault-head-icon">${icon('notebook-pen')}</span>
        <div><h1 class="view-title">Vault</h1><p class="view-sub">Markdown notes, linked and ready for Obsidian.</p></div>
      </div>
      <div class="head-actions">
        ${vaultBadge}
        <div class="vault-panel-toggles" role="group" aria-label="Show or hide Vault panels">
          <button type="button" class="vault-toggle-btn" data-sidebar-toggle="vault-subjects" data-sidebar-label="Subjects" aria-controls="vault-subjects-rail" aria-expanded="true">${icon('notebook-tabs')}<span>Subjects</span></button>
          <button type="button" class="vault-toggle-btn" data-sidebar-toggle="vault-list" data-sidebar-label="Notes list" aria-controls="vault-note-list" aria-expanded="true">${icon('list')}<span>Notes</span></button>
        </div>
        <button type="button" class="btn btn-secondary" data-action="open-vault">${icon('folder-sync')} Obsidian sync</button>
        <button type="button" class="btn btn-primary" data-action="new-note">${icon('square-pen')} New note</button>
      </div>
    </header>
    <div class="vault-layout">
      <div class="vault-restore-bar" role="group" aria-label="Hidden Vault panels">
        <span class="vault-restore-label">${icon('layout-grid')} Hidden panels:</span>
        <button type="button" data-sidebar-toggle="vault-subjects" data-sidebar-label="Subjects" data-restore-for="subjects" aria-controls="vault-subjects-rail">${icon('notebook-tabs')} Show subjects</button>
        <button type="button" data-sidebar-toggle="vault-list" data-sidebar-label="Notes list" data-restore-for="list" aria-controls="vault-note-list">${icon('list')} Show notes list</button>
      </div>
      ${subjectRail(app)}
      ${vaultList(app, false)}
      <div class="vault-editor-col">${renderNoteEditorPanel(app, Boolean(draft && inFilter))}</div>
    </div>
  </div>`;
}

/** Notes tab inside a subject page: filtered list plus the same editor. */
export function renderSubjectNotesPane(app: App, subjectId: string): string {
  const notes = notesForSubject(app, subjectId);
  const draft = app.ui.notes.draft;
  const draftInSubject = draft ? notes.some((n) => n.id === draft.id) : false;
  return `<div class="vault-layout is-embedded">
    ${vaultList(app, true)}
    <div class="vault-editor-col">${renderNoteEditorPanel(app, draftInSubject)}</div>
  </div>`;
}
