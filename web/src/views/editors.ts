import type { App } from '../app';
import { activeDecks, activeNotes, subjectIds, subjectInfo, tierFor } from '../derive';
import { decodePlacement, displayedCardSubject, encodePlacement } from '../cardTopics';
import type { RagSubjectSeed } from '../data/schema';
import { isAiConfigured } from '../core';
import { BRAIN_DUMP_LIST, HOMEWORK_LIST, TASK_LIST_COLORS, isBuiltInTaskList, listIconName, loadTaskLists } from '../taskSystem';
import { esc, icon, plural, tint, truncate } from '../ui';
import { modalHeader } from './sync';
import { subtopicSelectHtml } from '../taskLinks';
import { sheetsForSubject } from './rag';

/** Options for the Paper / Topic / Subtopic placement picker used by cards and AI generation. */
function placementOptions(sheets: RagSubjectSeed[], selected: string, emptyLabel: string): string {
  const group = (sheet: RagSubjectSeed, paper: RagSubjectSeed['papers'][number]): string => {
    const multi = sheets.length > 1;
    const label = multi ? `${sheet.label} · ${paper.title}` : paper.title;
    const paperVal = encodePlacement(paper.id, '', '');
    const opts = [`<option value="${esc(paperVal)}" ${selected === paperVal ? 'selected' : ''}>Paper: ${esc(paper.title)}</option>`];
    for (const topic of paper.topics) {
      const topicVal = encodePlacement(paper.id, topic.id, '');
      opts.push(`<option value="${esc(topicVal)}" ${selected === topicVal ? 'selected' : ''}>Topic: ${esc(topic.title)}</option>`);
      for (const sub of topic.subtopics) {
        const subVal = encodePlacement(paper.id, topic.id, sub.id);
        opts.push(`<option value="${esc(subVal)}" ${selected === subVal ? 'selected' : ''}>Subtopic: ${esc(truncate(sub.title, 78))}</option>`);
      }
    }
    return `<optgroup label="${esc(label)}">${opts.join('')}</optgroup>`;
  };
  const groups = sheets.flatMap((sheet) => sheet.papers.map((paper) => group(sheet, paper))).join('');
  return `<option value="" ${selected ? '' : 'selected'}>${esc(emptyLabel)}</option>${groups}`;
}

function backdrop(label: string, inner: string, size = ''): string {
  return `<div class="modal-backdrop" data-action="modal-backdrop">
    <div class="modal ${size}" role="dialog" aria-modal="true" aria-label="${esc(label)}">${inner}</div>
  </div>`;
}

// ----------------------------- Card editor -----------------------------

export function renderCardModal(app: App): string {
  const d = app.ui.cardDraft;
  if (!d) return '';
  const decks = activeDecks(app.ws);
  const editing = Boolean(d.id);
  if (decks.length === 0) {
    return backdrop('New card', `${modalHeader('Recall', editing ? 'Edit <em>card.</em>' : 'New <em>card.</em>')}
      <div class="modal-body"><div class="empty-state compact">${icon('layers')}<h3>Create a deck first</h3><p>Cards live inside decks. Make one and come back to add this card.</p><button type="button" class="btn btn-primary" data-action="new-deck">${icon('plus')} New deck</button></div></div>`);
  }
  const selectedDeck = decks.find((x) => x.id === d.deck_id) || decks[0];
  const editingCard = d.id ? app.ws.cards.find((c) => c.id === d.id && !c.deleted) : null;
  const deckSubjectId = selectedDeck?.subject_id || '';
  const placementPaperId = typeof d.placement === 'string' ? decodePlacement(d.placement).paperId : '';
  const placementScience = deckSubjectId === 'combined-science' && app.ws.profile?.science_route === 'combined'
    ? sheetsForSubject(app, 'combined-science').find((sheet) => sheet.papers.some((paper) => paper.id === placementPaperId))?.subjectId || ''
    : '';
  const displaySubjectId = editingCard
    ? displayedCardSubject(editingCard, app.ws.profile)
    : (placementScience || deckSubjectId);
  const subj = subjectInfo(app.catalog, displaySubjectId);
  const sheetSubjectId = displaySubjectId === 'combined-science' ? deckSubjectId : displaySubjectId;
  const isCloze = d.card_type === 'cloze';
  const body = `<div class="modal-body">
      ${d.context ? `<p class="card-context">${icon('target')} <span>${esc(d.context)}</span></p>` : ''}
      <form class="modal-form" data-form="card-editor" novalidate>
        <div class="form-grid-2">
          <div class="field">
            <label class="field-label" for="card-deck">Deck</label>
            <select class="select" id="card-deck" name="deck_id">
              ${decks.map((x) => `<option value="${esc(x.id)}" ${x.id === selectedDeck?.id ? 'selected' : ''}>${esc(x.title)}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <span class="field-label">Card type</span>
            <div class="type-toggle" role="radiogroup" aria-label="Card type">
              <label class="type-option ${!isCloze ? 'is-selected' : ''}">
                <input type="radio" name="card_type" value="basic" data-card-type ${!isCloze ? 'checked' : ''} />
                <span>${icon('message-square')} Basic Q&amp;A</span>
              </label>
              <label class="type-option ${isCloze ? 'is-selected' : ''}">
                <input type="radio" name="card_type" value="cloze" data-card-type ${isCloze ? 'checked' : ''} />
                <span>${icon('brackets')} Cloze deletion</span>
              </label>
            </div>
          </div>
        </div>
        <div class="field">
          <label class="field-label" for="card-front"><span id="card-front-label">${isCloze ? 'Front · sentence with a deletion' : 'Front · question or prompt'}</span></label>
          <textarea class="textarea" id="card-front" name="front" rows="3" maxlength="1500" placeholder="${isCloze ? 'e.g. The gas released in photosynthesis is {{c1::oxygen}}.' : 'e.g. What is the function of the mitochondria?'}" required>${esc(d.front)}</textarea>
          <p class="field-help" id="card-type-help">${isCloze ? 'Wrap each answer as {{c1::answer}}. Use c2, c3… for more deletions. The back becomes an optional hint.' : 'Ask one clear question. Short, specific prompts make recall easier.'}</p>
        </div>
        <div class="field">
          <label class="field-label" for="card-back"><span id="card-back-label">${isCloze ? 'Back · extra hint (optional)' : 'Back · answer'}</span></label>
          <textarea class="textarea" id="card-back" name="back" rows="3" maxlength="3000" placeholder="${isCloze ? 'Optional hint shown with the answer.' : 'A concise model answer — 1 to 3 sentences.'}" ${isCloze ? '' : 'required'}>${esc(d.back)}</textarea>
        </div>
        <div class="field">
          <label class="field-label" for="card-explanation">Explanation <span class="field-hint">optional · shown after the answer</span></label>
          <textarea class="textarea" id="card-explanation" name="explanation" rows="2" maxlength="2000" placeholder="Why is this true? Add a worked step, example or memory hook.">${esc(d.explanation)}</textarea>
        </div>
        <div class="field">
          <label class="field-label" for="card-tags">Tags <span class="field-hint">comma separated</span></label>
          <input class="input" id="card-tags" name="tags" type="text" placeholder="e.g. paper-1, cells, tricky" value="${esc(d.tags)}" autocomplete="off" />
        </div>
        <div class="field">
          <label class="field-label" for="card-placement">Place in subject <span class="field-hint">paper, topic or subtopic</span></label>
          <select class="select" id="card-placement" name="placement">
            ${placementOptions(sheetsForSubject(app, sheetSubjectId), typeof d.placement === 'string' ? d.placement : '', editing ? 'Keep current placement' : 'Other cards (no paper or topic)')}
          </select>
          <p class="field-help">Cards show under this paper, topic or subtopic in the subject's Flashcards tab and in its Test buttons.</p>
        </div>
        <p class="form-error" id="card-form-error" role="alert" hidden></p>
        <div class="modal-actions">
          <span class="actions-spacer"></span>
          <button type="button" class="btn btn-ghost" data-action="close-modal">Cancel</button>
          <button type="submit" class="btn btn-primary">${icon('check')} ${editing ? 'Save changes' : 'Add card'}</button>
        </div>
      </form>
    </div>`;
  return backdrop(editing ? 'Edit card' : 'New card', `${modalHeader('Recall', `${editing ? 'Edit' : 'New'} <em>card.</em>`)}
    <div class="card-modal-context" style="--subj:${subj.color};--subj-tint:${tint(subj.color, 0.12)}"><span class="subject-icon">${icon(subj.icon)}</span><div><strong>${esc(subj.name)}</strong><small>Cards in this deck are linked to ${esc(subj.name)}${tierFor(app.ws.profile, subj.id) ? ` · ${tierFor(app.ws.profile, subj.id)}` : ''}.</small></div></div>
    ${body}`);
}

// ----------------------------- Deck editor -----------------------------

export function renderDeckModal(app: App): string {
  const d = app.ui.deckDraft;
  if (!d) return '';
  const editing = Boolean(d.id);
  const count = app.ws.cards.filter((c) => !c.deleted && c.deck_id === d.id).length;
  const body = `<div class="modal-body">
    <form class="modal-form" data-form="deck-editor">
      <div class="field">
        <label class="field-label" for="deck-title">Deck title</label>
        <input class="input input-lg" id="deck-title" name="title" type="text" maxlength="80" placeholder="e.g. Paper 1 — tricky definitions" value="${esc(d.title)}" required autofocus />
      </div>
      <div class="field">
        <label class="field-label" for="deck-subject">Subject</label>
        <select class="select" id="deck-subject" name="subject_id">
          <option value="">General (no subject)</option>
          ${app.catalog.map((s) => `<option value="${esc(s.id)}" ${d.subject_id === s.id ? 'selected' : ''}>${esc(s.name)} · ${esc(s.qualification === 'Cambridge National' ? 'Cambridge National' : 'GCSE')}</option>`).join('')}
        </select>
        <p class="field-help">${icon('info')} The subject gives cards their colour, icon and place in Smart Mix. New cards use their deck's subject.</p>
      </div>
      <div class="field">
        <label class="field-label" for="deck-description">Description <span class="field-hint">optional</span></label>
        <textarea class="textarea" id="deck-description" name="description" rows="2" maxlength="240" placeholder="What is this deck for?">${esc(d.description)}</textarea>
      </div>
      ${editing ? `<p class="modal-note">${icon('layers')} <span>This deck contains <strong>${plural(count, 'card')}</strong>. Deleting a deck also deletes its cards from every synced device.</span></p>` : ''}
      <p class="form-error" id="deck-form-error" role="alert" hidden></p>
      <div class="modal-actions">
        ${editing ? `<button type="button" class="btn btn-ghost danger-text" data-action="delete-deck" data-id="${esc(d.id || '')}">${icon('trash-2')} Delete deck</button>` : ''}
        <span class="actions-spacer"></span>
        <button type="button" class="btn btn-ghost" data-action="close-modal">Cancel</button>
        <button type="submit" class="btn btn-primary">${icon('check')} ${editing ? 'Save deck' : 'Create deck'}</button>
      </div>
    </form>
  </div>`;
  return backdrop(editing ? 'Edit deck' : 'New deck', `${modalHeader('Recall', `${editing ? 'Edit' : 'New'} <em>deck.</em>`)}${body}`);
}

// ----------------------------- AI card generator -----------------------------

export function renderAiCardsModal(app: App): string {
  const d = app.ui.aiCards;
  if (!d) return '';
  const configured = isAiConfigured(app.serverInfo, Boolean(app.ui.account?.is_admin));
  const profile = app.ws.profile!;
  const decks = activeDecks(app.ws);
  const subjects = subjectIds(profile).map((id) => subjectInfo(app.catalog, id));
  const aiPlacement = encodePlacement(d.paperId, d.topicId, d.subtopicId);
  const placementLabel = (() => {
    if (!d.subtopicId && !d.topicId && !d.paperId) return 'Other cards';
    for (const sheet of sheetsForSubject(app, d.subjectId)) {
      for (const paper of sheet.papers) {
        if (paper.id !== d.paperId) continue;
        for (const topic of paper.topics) {
          if (topic.id !== d.topicId) continue;
          const sub = topic.subtopics.find((x) => x.id === d.subtopicId);
          return sub ? `${paper.title} › ${topic.title} › ${sub.title}` : d.subtopicId ? paper.title : `${paper.title} › ${topic.title}`;
        }
        return paper.title;
      }
    }
    return 'Other cards';
  })();
  const header = modalHeader('Recall · AI', 'Generate <em>flashcards.</em>');
  if (!configured) {
    return backdrop('Generate flashcards', `${header}
      <div class="modal-body"><div class="empty-state compact">
        <span class="empty-art">${icon('sparkles')}</span>
        <h3>Add your own AI API key</h3>
        <p>Card generation uses your own AI key, stored only on this device. Add it in Settings → AI, or write cards by hand in a deck.</p>
        <div class="empty-actions">
          <button type="button" class="btn btn-primary" data-action="open-ai-settings">${icon('settings')} Open AI settings</button>
          <button type="button" class="btn btn-ghost" data-action="close-modal">Not now</button>
        </div>
      </div></div>`);
  }
  const deck = decks.find((x) => x.id === d.deckId) || null;
  const newDeckTitle = `${subjectInfo(app.catalog, d.subjectId).name} · Cards`;
  const targetDeckTitle = deck?.title || newDeckTitle;
  const body = `<div class="modal-body">
    <p class="modal-lede">Give a topic, paste your notes, or both. The tutor writes exam-style basic and cloze cards for your subject and tier. You review every card before it is added.</p>
    <form class="modal-form" data-form="ai-cards-generate">
      <div class="form-grid-2">
        <div class="field">
          <label class="field-label" for="ai-subject">Subject</label>
          <select class="select" id="ai-subject" name="subject_id" data-change="ai-cards-subject">
            ${subjects.map((s) => `<option value="${esc(s.id)}" ${d.subjectId === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}
          </select>
        </div>
        <div class="field">
          <label class="field-label" for="ai-deck">Add to deck</label>
          <select class="select" id="ai-deck" name="deck_id">
            ${deck ? '' : `<option value="" selected>New deck · ${esc(newDeckTitle)}</option>`}
            ${decks.map((x) => `<option value="${esc(x.id)}" ${d.deckId === x.id ? 'selected' : ''}>${esc(x.title)}</option>`).join('')}
          </select>
          ${deck ? '' : `<p class="field-help">Keystone creates this deck when you add the cards.</p>`}
        </div>
      </div>
      <div class="field">
        <label class="field-label" for="ai-placement">Place cards under <span class="field-hint">optional · paper, topic or subtopic</span></label>
        <select class="select" id="ai-placement" name="placement">
          ${placementOptions(sheetsForSubject(app, d.subjectId), aiPlacement, 'Other cards (no paper or topic yet)')}
        </select>
        <p class="field-help">The new cards appear in this group in Flashcards, so you can revise or test the topic straight away.</p>
      </div>
      <div class="field">
        <label class="field-label" for="ai-topic">Topic or focus</label>
        <input class="input" id="ai-topic" name="topic" type="text" maxlength="160" placeholder="e.g. Cell biology — organelles and specialised cells" value="${esc(d.topic)}" />
      </div>
      <div class="field">
        <label class="field-label" for="ai-notes">Your notes <span class="field-hint">optional · the AI sticks to these facts</span></label>
        <textarea class="textarea" id="ai-notes" name="notes" rows="4" maxlength="6000" placeholder="Paste a page of notes, a paragraph from your revision guide or the tutor answer you want to remember.">${esc(d.notes)}</textarea>
      </div>
      <div class="form-grid-3">
        <div class="field">
          <label class="field-label" for="ai-count">Number of cards</label>
          <select class="select" id="ai-count" name="count">
            ${[5, 8, 10, 12].map((n) => `<option value="${n}" ${d.count === n ? 'selected' : ''}>${n} cards</option>`).join('')}
          </select>
        </div>
        <div class="field">
          <label class="field-label" for="ai-style">Card style</label>
          <select class="select" id="ai-style" name="style">
            <option value="mixed" ${d.style === 'mixed' ? 'selected' : ''}>Mixed (recommended)</option>
            <option value="basic" ${d.style === 'basic' ? 'selected' : ''}>Basic Q&amp;A only</option>
            <option value="cloze" ${d.style === 'cloze' ? 'selected' : ''}>Cloze-heavy</option>
          </select>
        </div>
        <div class="field field-align-end">
          <button type="submit" class="btn btn-primary btn-block" ${d.loading ? 'disabled' : ''}>${icon(d.loading ? 'loader-circle' : 'sparkles')} ${d.loading ? 'Generating…' : d.cards.length ? 'Regenerate' : 'Generate cards'}</button>
        </div>
      </div>
      ${d.error ? `<p class="form-error" role="alert">${icon('circle-alert')} ${esc(d.error)}</p>` : ''}
    </form>
    ${d.loading ? `<div class="ai-generating"><div class="ai-generating-orb">${icon('sparkles')}</div><strong>Drafting cards from your ${d.topic ? 'topic' : 'notes'}…</strong><span>The AI is choosing the key facts and writing clear prompts. Usually 5–20 seconds.</span></div>` : ''}
    ${d.cards.length > 0 && !d.loading ? `<div class="ai-preview">
      <div class="ai-preview-head">
        <div><h3>${plural(d.cards.length, 'card')} ready to review</h3><p>Remove anything you do not want, or regenerate with a different topic. Cards are added to <strong>${esc(targetDeckTitle)}</strong>${d.paperId || d.topicId || d.subtopicId ? ` and placed under <strong>${esc(truncate(placementLabel, 90))}</strong>` : ' under Other cards'}.</p></div>
      </div>
      <div class="ai-preview-list">
        ${d.cards.map((c, i) => `<article class="ai-card ${c.card_type === 'cloze' ? 'is-cloze' : ''}">
          <div class="ai-card-head"><span class="lib-type ${c.card_type === 'cloze' ? 'is-cloze' : ''}">${c.card_type === 'cloze' ? 'Cloze' : 'Q&A'}</span><button type="button" class="icon-btn subtle danger-hover" data-action="ai-card-remove" data-index="${i}" aria-label="Remove card ${i + 1}" title="Remove this card">${icon('x')}</button></div>
          <div class="ai-card-front">${esc(c.front)}</div>
          ${c.back ? `<div class="ai-card-back">${esc(c.back)}</div>` : ''}
          ${c.explanation ? `<div class="ai-card-explanation">${icon('lightbulb')} ${esc(c.explanation)}</div>` : ''}
        </article>`).join('')}
      </div>
      <button type="button" class="btn btn-primary btn-lg btn-block" data-action="ai-cards-add" ${!d.subjectId ? 'disabled' : ''}>${icon('layers')} Add ${plural(d.cards.length, 'card')} to ${esc(targetDeckTitle.slice(0, 34))}</button>
    </div>` : ''}
    <div class="modal-actions">
      <button type="button" class="btn btn-ghost" data-action="close-modal">Close</button>
    </div>
  </div>`;
  return backdrop('Generate flashcards', `${header}${body}`, 'modal-lg');
}

// ----------------------------- TSV import -----------------------------

export function renderImportModal(app: App): string {
  const decks = activeDecks(app.ws);
  const selected = decks.find((x) => x.id === app.ui.importDeckId) || decks[0];
  if (decks.length === 0) {
    return backdrop('Import TSV', `${modalHeader('Recall · Import', 'Import <em>cards.</em>')}
      <div class="modal-body"><div class="empty-state compact">${icon('layers')}<h3>Create a deck first</h3><p>Imported cards need a deck. Create one, then import your TSV.</p><button type="button" class="btn btn-primary" data-action="new-deck">${icon('plus')} New deck</button></div></div>`);
  }
  const body = `<div class="modal-body">
    <p class="modal-lede">Bring cards from Anki or a spreadsheet. Use <strong>Front</strong>, <strong>Back</strong> and optional <strong>Tags</strong> columns, separated by tabs or commas. Header lines are skipped.</p>
    <form class="modal-form" data-form="import-tsv">
      <div class="form-grid-2">
        <div class="field">
          <label class="field-label" for="import-deck">Import into deck</label>
          <select class="select" id="import-deck" name="deck_id">
            ${decks.map((x) => `<option value="${esc(x.id)}" ${x.id === selected?.id ? 'selected' : ''}>${esc(x.title)}</option>`).join('')}
          </select>
        </div>
        <div class="field field-align-end">
          <input type="file" id="import-tsv-file" accept=".tsv,.csv,.txt,text/tab-separated-values,text/csv,text/plain" hidden />
          <button type="button" class="btn btn-secondary btn-block" data-action="import-tsv-pick">${icon('file-up')} Choose a .tsv, .csv or .txt file</button>
        </div>
      </div>
      <div class="field">
        <label class="field-label" for="import-tsv-text">Or paste rows here</label>
        <textarea class="textarea mono" id="import-tsv-text" name="text" rows="8" spellcheck="false" placeholder="What is a primary source?&#9;A source from the time of the event.&#9;history sources&#10;The gas released is {{c1::oxygen}}.&#9;&#9;biology cloze">${esc(app.ui.importText)}</textarea>
        <p class="field-help">${icon('info')} <code>{{c1::…}}</code> in the front makes a cloze card automatically. Simple HTML like <code>&lt;br&gt;</code> is converted to line breaks.</p>
      </div>
      ${app.ui.importError ? `<p class="form-error" role="alert">${icon('circle-alert')} ${esc(app.ui.importError)}</p>` : ''}
      <div class="modal-actions">
        <button type="button" class="btn btn-ghost" data-action="close-modal">Cancel</button>
        <button type="submit" class="btn btn-primary">${icon('file-up')} Import cards</button>
      </div>
    </form>
  </div>`;
  return backdrop('Import TSV cards', `${modalHeader('Recall · Import', 'Import <em>cards.</em>')}${body}`);
}

// ----------------------------- Task editor -----------------------------

function taskWeekPreview(weekRaw: string, repeats: boolean): string {
  const week = Math.round(Number(weekRaw));
  if (!weekRaw.trim() || !Number.isFinite(week) || week < 1) return 'Set a week to show it beside the task.';
  return `Shows as <strong>Week ${week}</strong>${repeats ? ` · next week <strong>Week ${week + 1}</strong>` : ''}`;
}

export function renderTaskModal(app: App): string {
  const d = app.ui.taskDraft;
  if (!d) return '';
  const editing = Boolean(d.id);
  const subjects = subjectIds(app.ws.profile).map((id) => subjectInfo(app.catalog, id));
  const lists = loadTaskLists();
  const homework = d.kind === 'homework';
  const body = `<div class="modal-body">
    <form class="modal-form" data-form="task-editor" data-task-form>
      <div class="field">
        <label class="field-label" for="task-title">Task</label>
        <input class="input input-lg" id="task-title" name="title" type="text" maxlength="180" placeholder="e.g. Finish Maths paper 2, questions 8–14" value="${esc(d.title)}" required autofocus />
      </div>
      <div class="field">
        <span class="field-label">Type</span>
        <div class="type-toggle" role="radiogroup" aria-label="Task type">
          <label class="type-option ${!homework ? 'is-selected' : ''}">
            <input type="radio" name="kind" value="task" data-task-kind ${!homework ? 'checked' : ''} />
            <span>${icon('list-checks')} Task</span>
          </label>
          <label class="type-option ${homework ? 'is-selected' : ''}">
            <input type="radio" name="kind" value="homework" data-task-kind ${homework ? 'checked' : ''} />
            <span>${icon('graduation-cap')} Homework</span>
          </label>
        </div>
        <p class="field-help">Homework can show a booklet week and repeat every week.</p>
      </div>
      <div class="form-grid-2">
        <div class="field">
          <label class="field-label" for="task-list">List</label>
          <select class="select" id="task-list" name="list_id" data-change="task-form-list">
            ${lists.map((l) => `<option value="${esc(l.id)}" ${d.list_id === l.id ? 'selected' : ''}>${esc(l.name)}</option>`).join('')}
          </select>
        </div>
        <div class="field">
          <label class="field-label" for="task-subject">Subject</label>
          <select class="select" id="task-subject" name="subject_id" data-change="task-form-subject">
            <option value="">General</option>
            ${subjects.map((s) => `<option value="${esc(s.id)}" ${d.subject_id === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}
          </select>
        </div>
      </div>
      <div class="field">
        <label class="field-label" for="task-subtopic">Revise subtopic <span class="field-hint">optional</span></label>
        <select class="select" id="task-subtopic" name="subtopic_id" data-task-subtopic>
          ${subtopicSelectHtml(app, d.subject_id, d.subtopic_id)}
        </select>
      </div>
      <section class="task-homework-box" id="task-homework-fields" ${homework ? '' : 'hidden'} aria-label="Homework options">
        <div class="form-grid-2">
          <div class="field">
            <label class="field-label" for="task-week">Homework week</label>
            <input class="input" id="task-week" name="week" type="number" min="1" max="99" step="1" value="${esc(d.week)}" placeholder="e.g. 1" data-input="task-week" />
            <p class="field-help">The booklet week, for example Week 1.</p>
          </div>
          <div class="field">
            <span class="field-label">Every week</span>
            <label class="cal-done-toggle" for="task-repeat">
              <input type="checkbox" id="task-repeat" name="repeat_weekly" ${d.repeat_weekly ? 'checked' : ''} data-change="task-repeat" />
              <span>${icon('repeat')} Repeats every week</span>
            </label>
            <p class="field-help">Adds 1 to the week each Monday. Week 1 this week becomes Week 2 next week.</p>
          </div>
        </div>
        <p class="task-week-preview" id="task-week-preview">${taskWeekPreview(d.week, d.repeat_weekly)}</p>
      </section>
      <div class="form-grid-2">
        <div class="field">
          <label class="field-label" for="task-due">Due date</label>
          <input class="input" id="task-due" name="due_date" type="date" value="${esc(d.due_date)}" />
        </div>
        <div class="field">
          <label class="field-label" for="task-estimate">Estimate <span class="field-hint">minutes</span></label>
          <input class="input" id="task-estimate" name="estimate" type="number" min="5" max="480" step="5" value="${d.estimate_minutes}" />
        </div>
      </div>
      <div class="field">
        <span class="field-label">Priority</span>
        <div class="priority-picker">
          ${(['low', 'medium', 'high'] as const).map((p) => `<label class="priority-option priority-${p} ${d.priority === p ? 'is-selected' : ''}"><input type="radio" name="priority" value="${p}" ${d.priority === p ? 'checked' : ''} data-priority-radio /><span>${p === 'low' ? 'Low' : p === 'medium' ? 'Medium' : 'High'}</span></label>`).join('')}
        </div>
      </div>
      <p class="field-help">${icon('target')} <span>Linked subtopics open straight on that row when you press Start. A repeating homework moves its week and due date on every Monday.</span></p>
      <div class="modal-actions">
        ${editing ? `<button type="button" class="btn btn-ghost danger-text" data-action="delete-task" data-id="${esc(d.id || '')}">${icon('trash-2')} Delete task</button>` : ''}
        <span class="actions-spacer"></span>
        <button type="button" class="btn btn-ghost" data-action="close-modal">Cancel</button>
        <button type="submit" class="btn btn-primary">${icon('check')} ${editing ? 'Save task' : 'Add task'}</button>
      </div>
    </form>
  </div>`;
  return backdrop(editing ? 'Edit task' : 'New task', `${modalHeader('Tasks', `${editing ? 'Edit' : 'New'} <em>task.</em>`)}${body}`);
}

// ----------------------------- Task list editor -----------------------------

export function renderTaskListModal(app: App): string {
  const d = app.ui.taskListDraft;
  if (!d) return '';
  const editing = Boolean(d.id);
  const builtin = isBuiltInTaskList(d.id);
  const color = TASK_LIST_COLORS.includes(d.color) ? d.color : TASK_LIST_COLORS[0];
  const kinds: Record<string, string> = {
    brain: 'Brain dump list', homework: 'Homework list', study: 'Study plan list', custom: 'Custom list',
  };
  const body = `<div class="modal-body">
    <form class="modal-form" data-form="task-list-editor">
      <div class="field">
        <label class="field-label" for="task-list-name">List name</label>
        <input class="input input-lg" id="task-list-name" name="name" type="text" maxlength="40" placeholder="e.g. Science coursework" value="${esc(d.name)}" required autofocus />
        <p class="field-help">${icon(listIconName(d.kind))} ${esc(kinds[d.kind] || 'Task list')}${builtin ? ' · built in. You can rename it and change its colour.' : ''}</p>
      </div>
      <div class="field">
        <span class="field-label">Colour</span>
        <div class="list-color-row" role="radiogroup" aria-label="List colour">
          ${TASK_LIST_COLORS.map((c) => `<label class="list-color-option ${color === c ? 'is-selected' : ''}" style="--swatch:${c}" title="${c}">
            <input type="radio" name="color" value="${c}" ${color === c ? 'checked' : ''} data-list-color />
            <span></span>
          </label>`).join('')}
        </div>
      </div>
      ${builtin && d.kind === 'brain' ? `<p class="modal-note">${icon('info')} <span>The Brain dump is the quick capture list. Open it to type several tasks at once, one per line.</span></p>` : ''}
      <div class="modal-actions">
        ${editing && !builtin ? `<button type="button" class="btn btn-ghost danger-text" data-action="delete-task-list" data-id="${esc(d.id || '')}">${icon('trash-2')} Delete list</button>` : ''}
        <span class="actions-spacer"></span>
        <button type="button" class="btn btn-ghost" data-action="close-modal">Cancel</button>
        <button type="submit" class="btn btn-primary">${icon('check')} ${editing ? 'Save list' : 'Create list'}</button>
      </div>
    </form>
  </div>`;
  return backdrop(editing ? 'Edit list' : 'New list', `${modalHeader('Tasks', `${editing ? 'Edit' : 'New'} <em>list.</em>`)}${body}`);
}

// ----------------------------- Subject details -----------------------------

export function renderSubjectModal(app: App): string {
  const id = app.ui.subjectModalId;
  if (!id) return '';
  const s = subjectInfo(app.catalog, id);
  const profile = app.ws.profile!;
  const ids = subjectIds(profile);
  const added = ids.includes(id);
  const isOption = !s.is_core;
  const full = profile.options.length >= 6;
  const tier = tierFor(profile, id);
  const body = `<div class="modal-body">
    <div class="subject-modal-hero" style="--subj:${s.color};--subj-tint:${tint(s.color, 0.12)}">
      <span class="subject-modal-icon">${icon(s.icon)}</span>
      <div>
        <div class="sdc-chips">
          <span class="badge badge-soft">${s.qualification === 'Cambridge National' ? 'Cambridge National' : 'GCSE'}</span>
          ${s.is_core ? '<span class="badge badge-core">Core subject</span>' : ''}
          ${tier ? `<span class="badge badge-tier">${esc(tier)}</span>` : ''}
          ${added ? `<span class="badge badge-added">${icon('check')} In your subjects</span>` : ''}
        </div>
        <h3>${esc(s.name)}</h3>
      </div>
    </div>
    <div class="subject-modal-topics">
      <h4>${icon('map')} What you will study</h4>
      <ol>${s.topics.map((t) => `<li><span>${icon('check')}</span>${esc(t)}</li>`).join('')}</ol>
    </div>
    <p class="modal-note">${icon('layers')} <span>${added && isOption ? 'Keystone has already created a starter deck and a unit-map note for this subject. Add or generate cards any time.' : s.is_core ? 'Core subjects are always included. Change tiers and English Literature in Edit subjects.' : 'Add this option and Keystone instantly creates a starter deck, curated cards where available and a unit-map note.'}</span></p>
    <div class="modal-actions">
      <button type="button" class="btn btn-ghost" data-action="close-modal">Close</button>
      <span class="actions-spacer"></span>
      ${!isOption
        ? `<button type="button" class="btn btn-secondary" data-action="open-subject-notes" data-id="${esc(id)}">${icon('notebook-pen')} Open unit map</button>`
        : added
          ? `<button type="button" class="btn btn-secondary" data-action="open-subject-recall" data-id="${esc(id)}">${icon('layers')} Deck &amp; cards</button><button type="button" class="btn btn-primary" data-action="start-subject" data-id="${esc(id)}">${icon('play')} Study now</button>`
          : `<button type="button" class="btn btn-primary" data-action="add-option" data-id="${esc(id)}" ${full ? 'disabled' : ''}>${icon('plus')} Add to my subjects</button>`}
    </div>
    ${isOption && !added && full ? `<p class="form-error">${icon('circle-alert')} You already have 6 options. Remove one in Edit subjects first.</p>` : ''}
  </div>`;
  return backdrop(s.name, `${modalHeader('Curriculum', esc(s.name))}${body}`);
}

// ----------------------------- Reset confirmation -----------------------------

export function renderConfirmReset(app: App): string {
  return backdrop('Reset this device', `${modalHeader('Danger zone', 'Reset <em>everything?</em>')}
    <div class="modal-body">
      <p class="modal-lede">This erases the workspace saved in this browser and returns Keystone to first-run setup. If you are connected to sync or have exported files, those are not deleted — but any unsynced work here will be.</p>
      <div class="danger-box">${icon('triangle-alert')} <span>Export a workspace backup or handoff file first if you might want this data back.</span></div>
      <div class="modal-actions">
        <button type="button" class="btn btn-ghost" data-action="close-modal">Cancel</button>
        <span class="actions-spacer"></span>
        <button type="button" class="btn btn-secondary" data-action="export-workspace">${icon('download')} Export first</button>
        <button type="button" class="btn btn-danger" data-action="confirm-reset">${icon('trash-2')} Reset this device</button>
      </div>
    </div>`);
}
