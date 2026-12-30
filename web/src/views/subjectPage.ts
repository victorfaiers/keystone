import type { App } from '../app';
import { activeDecks, subjectIds, subjectInfo, subjectStats, tierFor } from '../derive';
import { cardsForSubject, placeCards, type CardGroupFilter } from '../cardTopics';
import { courseworkProgress, isCourseworkSubject, loadCoursework } from '../coursework';
import { isChoiceCard } from '../choiceCards';
import { KNOWLEDGE } from '../data/ko';
import { PAPER_QUESTIONS } from '../data/papers';
import { PAPER_SUBJECTS } from '../data/paperSubjects';
import { findSubtopic, subjectRagCounts } from '../taskLinks';
import { taskViewsFor } from '../taskSystem';
import type { Card } from '../types';
import { clozePreview, esc, icon, plural, tint, truncate } from '../ui';
import { activeRagMarks, emptyCounts, ragStackBar, sheetsForSubject, statusOf, RAG_LEVELS } from './rag';
import { findKnowledgeForTopic, koCard } from './knowledge';
import { questionAllowedForProfile } from '../paperBank';
import { renderPapersEmbedded } from './papers';
import { notesForSubject, renderSubjectNotesPane } from './notes';
import { renderCourseworkTab } from './coursework';

/** Paper subjects behind a subject page. Combined Science shows Chemistry, Biology and Physics. */
function paperSubjectIds(subjectId: string): string[] {
  return subjectId === 'combined-science' ? ['chemistry', 'biology', 'physics'] : [subjectId];
}

function ragTab(app: App, subjectId: string): string {
  const sheets = sheetsForSubject(app, subjectId);
  if (sheets.length === 0) return `<div class="empty-state compact">${icon('chart-column')}<h3>No RAG sheet for this subject</h3><p>Use the Notes and Flashcards tabs to revise it.</p></div>`;
  const marks = activeRagMarks(app);
  const counts = subjectRagCounts(app, subjectId);
  const focus = app.ui.subjectPage.focusSubtopicId;
  const openId = app.ui.subjectPage.openTopicId;
  const paperBlocks = sheets.map((sheet) => {
    const sheetId = sheet.subjectId;
    const blocks = sheet.papers.map((paper) => {
      const pCounts = emptyCounts();
      for (const topic of paper.topics) for (const sub of topic.subtopics) pCounts[statusOf(marks, sheetId, sub.id)] += 1;
      pCounts.total = paper.topics.reduce((n, t) => n + t.subtopics.length, 0);
      pCounts.confidencePct = pCounts.total - pCounts.untested > 0 ? Math.round((pCounts.green / (pCounts.total - pCounts.untested)) * 100) : 0;
      const topicBlocks = paper.topics.map((topic, index) => {
        const tCounts = emptyCounts();
        for (const sub of topic.subtopics) tCounts[statusOf(marks, sheetId, sub.id)] += 1;
        tCounts.total = topic.subtopics.length;
        const hasFocus = Boolean(focus && topic.subtopics.some((s) => s.id === focus));
        const open = openId !== null ? openId === topic.id : (hasFocus || app.ui.subjectPage.focusTopicId === topic.id || index === 0);
        const rows = topic.subtopics.map((sub) => {
          const status = statusOf(marks, sheetId, sub.id);
          const isFocus = focus === sub.id;
          const tag = sub.tag ? `<span class="rag-tag rag-tag-${esc(sub.tag.toLowerCase().replace(/[^a-z]+/g, '-'))}">${esc(sub.tag)}</span>` : '';
          const buttons = RAG_LEVELS.filter((l) => l.key !== 'untested').map((level) => `<button type="button" class="rag-btn rag-btn-${level.key} ${status === level.key ? 'is-active' : ''}" data-action="rag-set" data-subject="${esc(sheetId)}" data-paper="${esc(paper.id)}" data-topic="${esc(topic.id)}" data-subtopic="${esc(sub.id)}" data-status="${level.key}" aria-pressed="${status === level.key}" title="${esc(level.hint)}" aria-label="Mark ${esc(sub.title)} ${esc(level.label)}">${level.short}</button>`).join('');
          return `<li class="rag-row rag-row-${status} ${isFocus ? 'is-focus' : ''}" data-rag-row="${esc(sheetId)}:${esc(sub.id)}">
            <span class="rag-dot rag-dot-${status}" aria-hidden="true"></span>
            <span class="rag-row-main"><span class="rag-row-title">${esc(sub.title)} ${tag}</span></span>
            <span class="rag-buttons" role="group" aria-label="Confidence for ${esc(sub.title)}">${buttons}</span>
          </li>`;
        }).join('');
        return `<section class="rag-topic ${open ? 'is-open' : ''}">
          <button type="button" class="rag-topic-head" data-action="sp-topic" data-id="${esc(topic.id)}" aria-expanded="${open}">
            <span class="rag-topic-titlewrap"><span class="rag-chevron">${icon('chevron-right')}</span><span><strong>${esc(topic.title)}</strong><small>${plural(topic.subtopics.length, 'subtopic')}</small></span></span>
            <span class="rag-topic-meta">${ragStackBar(tCounts)}<span class="rag-mini-counts"><b class="c-red">${tCounts.red}</b><b class="c-amber">${tCounts.amber}</b><b class="c-green">${tCounts.green}</b></span></span>
          </button>
          <div class="rag-topic-body"><ul class="rag-list">${rows}</ul></div>
        </section>`;
      }).join('');
      return `<section class="rag-paper sp-paper">
        <header class="rag-paper-head"><div>${sheets.length === 1 && sheet.examBoard && sheet.examBoard !== 'Starter sheet' ? `<p class="eyebrow">${esc(sheet.examBoard)}</p>` : ''}<h2>${esc(paper.title)}</h2></div><div class="rag-paper-meta">${ragStackBar(pCounts)}<span>${pCounts.green} green</span></div></header>
        ${topicBlocks}
      </section>`;
    }).join('');
    if (sheets.length === 1) return blocks;
    return `<div class="sp-sheet" data-sheet="${esc(sheetId)}">
      <div class="sp-sheet-head"><h2 class="sp-sheet-title">${esc(sheet.label)}</h2>${sheet.examBoard && sheet.examBoard !== 'Starter sheet' ? `<span class="sp-sheet-meta">${esc(sheet.examBoard)}</span>` : ''}</div>
      ${blocks}
    </div>`;
  }).join('');

  return `<div class="sp-rag">
    <div class="sp-rag-bar">
      <div class="sp-rag-counts">
        <button type="button" class="chip tone-red" data-action="sp-rag-jump" data-filter="red"><b>${counts.red}</b> Red</button>
        <button type="button" class="chip tone-amber" data-action="sp-rag-jump" data-filter="amber"><b>${counts.amber}</b> Amber</button>
        <button type="button" class="chip tone-green" data-action="sp-rag-jump" data-filter="green"><b>${counts.green}</b> Green</button>
        <span class="chip-soft">${counts.untested} not rated</span>
      </div>
      <div class="sp-rag-actions">
        <button type="button" class="btn btn-secondary btn-sm" data-action="rag-smart-pick" data-subject="${esc(subjectId)}">${icon('zap')} Start weakest</button>
      </div>
    </div>
    <p class="sp-rag-hint">Rate a row R, A or G. Tap the same letter to clear it.</p>
    ${paperBlocks}
  </div>`;
}

function organiserSubjectIds(subjectId: string): string[] {
  const ids = subjectId === 'combined-science' ? ['chemistry', 'biology', 'physics'] : [subjectId];
  return ids;
}

function organisersTab(app: App, subjectId: string): string {
  const ids = organiserSubjectIds(subjectId);
  const entries = KNOWLEDGE.filter((e) => ids.includes(e.subjectId));
  if (entries.length === 0) return `<div class="empty-state compact">${icon('book-open')}<h3>No organiser for this subject yet</h3><p>Use your class notes or the Tutor.</p></div>`;
  const focusTopic = app.ui.subjectPage.focusTopicId;
  const focusSub = app.ui.subjectPage.focusSubtopicId;
  let focusEntry = null as (typeof entries)[number] | null;
  if (focusSub) {
    for (const id of ids) {
      focusEntry = findKnowledgeForTopic(id, focusTopic || '');
      if (focusEntry) break;
    }
    focusEntry = focusEntry || entries[0];
  }
  const forceOpen = focusEntry ? focusEntry.id : '';
  return `<div class="ko-grid sp-ko-grid">${entries.map((e) => koCard(app, e, e.id === forceOpen && !app.ui.knowledge.openId)).join('')}</div>`;
}

function cardRow(app: App, card: Card, now: number): string {
  const frontText = card.card_type === 'cloze' ? clozePreview(card.front) : card.front;
  const choice = isChoiceCard(card);
  const backText = card.card_type === 'cloze' ? card.explanation || 'Cloze deletion' : card.back;
  const due = !card.suspended && card.due_at <= now;
  return `<div class="lib-row">
    <span class="lib-type ${card.card_type === 'cloze' ? 'is-cloze' : choice ? 'is-choice' : ''}">${card.card_type === 'cloze' ? 'Cloze' : choice ? 'Multiple choice' : 'Q&A'}</span>
    <div class="lib-main">
      <button type="button" class="lib-front" data-action="edit-card" data-id="${esc(card.id)}">${esc(truncate(frontText, 140))}</button>
      <span class="lib-back">${esc(truncate(backText.replace(/\n/g, ' '), 120))}</span>
    </div>
    <div class="lib-side">
      <span class="state-chip ${due ? 'state-due' : card.state === 'new' ? 'state-new' : 'state-review'}">${due ? 'Due' : card.state === 'new' ? 'New' : 'Scheduled'}</span>
      <div class="lib-actions">
        <button type="button" class="icon-btn subtle" data-action="edit-card" data-id="${esc(card.id)}" aria-label="Edit card" title="Edit card">${icon('pencil')}</button>
        <button type="button" class="icon-btn subtle danger-hover" data-action="delete-card" data-id="${esc(card.id)}" aria-label="Delete card" title="Delete card">${icon('trash-2')}</button>
      </div>
    </div>
  </div>`;
}

function testGroupButton(subjectId: string, group: CardGroupFilter, count: number, label: string, primary = false): string {
  const attrs = [
    'data-action="start-card-group"',
    `data-subject="${esc(subjectId)}"`,
    group.paperId ? `data-paper="${esc(group.paperId)}"` : '',
    group.topicId ? `data-topic="${esc(group.topicId)}"` : '',
    group.subtopicId ? `data-subtopic="${esc(group.subtopicId)}"` : '',
    group.other ? 'data-other="1"' : '',
  ].filter(Boolean).join(' ');
  return `<button type="button" class="btn ${primary ? 'btn-primary' : 'btn-secondary'} btn-sm sp-cg-test" ${attrs} ${count === 0 ? 'disabled' : ''}>${icon('play')} Test ${esc(label)} <span class="seg-count">${count}</span></button>`;
}

function flashcardsTab(app: App, subjectId: string): string {
  const now = Date.now();
  const cards = cardsForSubject(app.ws, subjectId);
  const sheets = sheetsForSubject(app, subjectId);
  const placed = placeCards(cards, sheets);
  const exactDeck = activeDecks(app.ws).find((d) => d.subject_id === subjectId) || null;
  const deck = exactDeck || (['biology', 'chemistry', 'physics'].includes(subjectId) ? activeDecks(app.ws).find((d) => d.subject_id === 'combined-science') || null : null);
  const due = cards.filter((c) => !c.suspended && c.due_at <= now).length;
  const mastered = cards.filter((c) => c.state === 'review' && c.stability >= 21).length;

  const blocks: string[] = [];
  for (const sheet of sheets) {
    for (const paper of sheet.papers) {
      const inPaper = placed.filter((p) => p.place.paperId === paper.id);
      if (inPaper.length === 0) continue;
      const topicBlocks = paper.topics.map((topic) => {
        const inTopic = inPaper.filter((p) => p.place.topicId === topic.id);
        if (inTopic.length === 0) return '';
        const subtopicBlocks = topic.subtopics.map((sub) => {
          const inSub = inTopic.filter((p) => p.place.subtopicId === sub.id);
          if (inSub.length === 0) return '';
          return `<section class="sp-cg-sub">
            <header class="sp-cg-sub-head">
              <div class="sp-cg-sub-title"><h4>${esc(sub.title)}</h4><small>${plural(inSub.length, 'card')}</small></div>
              ${testGroupButton(subjectId, { paperId: paper.id, topicId: topic.id, subtopicId: sub.id }, inSub.length, 'subtopic')}
            </header>
            <div class="lib-list">${inSub.map((p) => cardRow(app, p.card, now)).join('')}</div>
          </section>`;
        }).join('');
        const topicOther = inTopic.filter((p) => !p.place.subtopicId);
        const topicOtherHtml = topicOther.length > 0
          ? `<section class="sp-cg-sub sp-cg-other">
              <header class="sp-cg-sub-head">
                <div class="sp-cg-sub-title"><h4>Other cards in this topic</h4><small>${plural(topicOther.length, 'card')}</small></div>
                ${testGroupButton(subjectId, { paperId: paper.id, topicId: topic.id, other: true }, topicOther.length, 'these')}
              </header>
              <div class="lib-list">${topicOther.map((p) => cardRow(app, p.card, now)).join('')}</div>
            </section>`
          : '';
        if (!subtopicBlocks && !topicOtherHtml) return '';
        return `<section class="sp-cg-topic">
          <header class="sp-cg-topic-head">
            <div><h3>${esc(topic.title)}</h3><small>${plural(inTopic.length, 'card')}</small></div>
            ${testGroupButton(subjectId, { paperId: paper.id, topicId: topic.id }, inTopic.length, 'topic')}
          </header>
          ${subtopicBlocks}${topicOtherHtml}
        </section>`;
      }).join('');
      const paperOther = inPaper.filter((p) => !p.place.topicId);
      const paperOtherHtml = paperOther.length > 0
        ? `<section class="sp-cg-sub sp-cg-other">
            <header class="sp-cg-sub-head">
              <div class="sp-cg-sub-title"><h4>Other cards in this paper</h4><small>${plural(paperOther.length, 'card')}</small></div>
              ${testGroupButton(subjectId, { paperId: paper.id, other: true }, paperOther.length, 'these')}
            </header>
            <div class="lib-list">${paperOther.map((p) => cardRow(app, p.card, now)).join('')}</div>
          </section>`
        : '';
      blocks.push(`<section class="sp-cg-paper">
        <header class="sp-cg-paper-head">
          <div><h2>${esc(paper.title)}</h2><small>${plural(inPaper.length, 'card')} · ${esc(sheet.label)}</small></div>
          ${testGroupButton(subjectId, { paperId: paper.id }, inPaper.length, 'paper')}
        </header>
        ${topicBlocks}${paperOtherHtml}
      </section>`);
    }
  }
  const rootOther = placed.filter((p) => !p.place.paperId);
  const rootOtherHtml = rootOther.length > 0
    ? `<section class="sp-cg-paper sp-cg-other">
        <header class="sp-cg-paper-head">
          <div><h2>Other cards</h2><small>${plural(rootOther.length, 'card')} · not linked to a paper yet</small></div>
          ${testGroupButton(subjectId, { other: true }, rootOther.length, 'other cards')}
        </header>
        <div class="lib-list">${rootOther.map((p) => cardRow(app, p.card, now)).join('')}</div>
      </section>`
    : '';

  return `<div class="sp-cards">
    <div class="sp-cards-bar">
      <div class="sp-cards-stats">
        <span class="chip-soft"><b>${due}</b> due</span>
        <span class="chip-soft"><b>${cards.length}</b> cards</span>
        <span class="chip-soft"><b>${mastered}</b> mature</span>
      </div>
      <div class="sp-cards-actions">
        ${exactDeck ? `<button type="button" class="icon-btn subtle" data-action="edit-deck" data-id="${esc(exactDeck.id)}" aria-label="Edit deck" title="Deck settings">${icon('pencil')}</button>` : ''}
        <button type="button" class="btn btn-secondary btn-sm" data-action="subject-ai-cards" data-subject="${esc(subjectId)}">${icon('sparkles')} AI cards</button>
        <button type="button" class="btn btn-secondary btn-sm" data-action="subject-new-card" data-subject="${esc(subjectId)}">${icon('plus')} New card</button>
        ${cards.length > 0 ? testGroupButton(subjectId, {}, cards.length, 'all cards') : ''}
        <button type="button" class="btn btn-primary btn-sm" data-action="start-subject" data-id="${esc(subjectId)}" ${cards.length === 0 ? 'disabled' : ''}>${icon('play')} Review due</button>
      </div>
    </div>
    ${!exactDeck && deck && cards.length > 0 ? `<p class="sp-cg-hint">${icon('info')} <span>Review due uses your saved schedule. Use a Test button to practise any topic now, even if its cards are not due.</span></p>` : ''}
    ${cards.length === 0
      ? `<div class="empty-state compact">${icon('layers')}<h3>No flashcards yet</h3><p>Add a card from a subtopic or generate a set with AI. Cards are grouped by paper, topic and subtopic.</p><button type="button" class="btn btn-primary btn-sm" data-action="subject-new-card" data-subject="${esc(subjectId)}">${icon('plus')} New card</button></div>`
      : `<div class="sp-cg">${blocks.join('')}${rootOtherHtml}</div>`}
  </div>`;
}

function papersTab(app: App, subjectId: string): string {
  if (subjectId === 'combined-science') {
    const ids = paperSubjectIds(subjectId).filter((id) => PAPER_SUBJECTS.some((s) => s.id === id));
    if (ids.length === 0) return `<div class="empty-state compact">${icon('clipboard-check')}<h3>No exam questions yet</h3><p>Use your class past papers.</p></div>`;
    const current = ids.includes(app.ui.papers.subjectId) ? app.ui.papers.subjectId : ids[0];
    const tabs = ids.map((id) => {
      const info = subjectInfo(app.catalog, id);
      return `<button type="button" class="seg-tab ${current === id ? 'is-active' : ''}" data-action="papers-subject" data-id="${esc(id)}">${esc(info.name)}</button>`;
    }).join('');
    return `<div class="sp-paper-subjects seg-tabs" role="tablist" aria-label="Science subjects">${tabs}</div>${renderPapersEmbedded(app, current)}`;
  }
  if (!PAPER_SUBJECTS.some((s) => s.id === subjectId)) {
    return `<div class="empty-state compact">${icon('clipboard-check')}<h3>No exam questions yet</h3><p>Use your class past papers.</p></div>`;
  }
  return renderPapersEmbedded(app, subjectId);
}

function notesTab(app: App, subjectId: string): string {
  const count = notesForSubject(app, subjectId).length;
  return `<div class="sp-notes">
    <div class="sp-notes-bar">
      <span class="chip-soft"><b>${count}</b> note${count === 1 ? '' : 's'}</span>
      <button type="button" class="btn btn-secondary btn-sm" data-action="new-note">${icon('plus')} New note</button>
    </div>
    ${renderSubjectNotesPane(app, subjectId)}
  </div>`;
}

/** Subject workspace: RAG, organisers, flashcards, exam practice and notes in one place. */
export function renderSubjectPage(app: App): string {
  const profile = app.ws.profile!;
  const sp = app.ui.subjectPage;
  if (!sp.id) sp.id = subjectIds(profile)[0] || 'chemistry';
  const id = sp.id;
  const s = subjectInfo(app.catalog, id);
  const tier = tierFor(profile, id);
  const rag = subjectRagCounts(app, id);
  const koCount = KNOWLEDGE.filter((e) => organiserSubjectIds(id).includes(e.subjectId)).length;
  const stats = subjectStats(app.ws, id);
  const paperCount = PAPER_QUESTIONS.filter((q) => paperSubjectIds(id).includes(q.subjectId) && questionAllowedForProfile(q, profile)).length;
  const noteCount = notesForSubject(app, id).length;
  const subjectTasks = taskViewsFor(app.ws).filter((t) => !t.done && t.subject_id === id);
  const openTaskCount = subjectTasks.length;
  const focus = sp.focusSubtopicId ? findSubtopic(app, id, sp.focusSubtopicId, sp.focusTopicId, null) : null;
  const marks = activeRagMarks(app);
  const focusStatus = focus ? statusOf(marks, focus.subjectId, focus.subtopicId) : 'untested';
  const coursework = isCourseworkSubject(id);
  const isScience = ['biology', 'chemistry', 'physics'].includes(id);
  const combinedScience = isScience && profile.science_route === 'combined';
  if (coursework) {
    if (sp.tab !== 'coursework' && sp.tab !== 'flashcards') sp.tab = 'coursework';
  } else {
    if (sp.tab === 'coursework') sp.tab = 'rag';
    if (sp.tab === 'papers' && id === 'combined-science' && !paperSubjectIds(id).includes(app.ui.papers.subjectId)) app.ui.papers.subjectId = 'chemistry';
  }

  // Some subjects have no RAG sheet, so the RAG tab is left out there.
  const hasRag = !coursework && sheetsForSubject(app, id).length > 0;
  if (!coursework && !hasRag && sp.tab === 'rag') sp.tab = 'organisers';
  const cwProgress = coursework ? courseworkProgress(loadCoursework(id)) : null;
  const tabs: { id: typeof sp.tab; label: string; count: number }[] = coursework
    ? [
        { id: 'coursework' as const, label: 'Coursework', count: cwProgress?.total || 0 },
        ...(stats.total > 0 ? [{ id: 'flashcards' as const, label: 'Flashcards', count: stats.total }] : []),
      ]
    : [
        ...(hasRag ? [{ id: 'rag' as const, label: 'RAG', count: rag.total }] : []),
        { id: 'organisers', label: 'Organisers', count: koCount },
        { id: 'flashcards', label: 'Flashcards', count: stats.total },
        { id: 'papers', label: 'Exam practice', count: paperCount },
        { id: 'notes', label: 'Notes', count: noteCount },
      ];

  const focusPanel = focus ? `<section class="sp-focus" aria-label="Focused subtopic">
    <div class="sp-focus-main">
      <p class="sp-focus-crumb">${icon('target')} ${esc(focus.paperTitle)} · ${esc(focus.topicTitle)}</p>
      <h2>${esc(focus.subtopicTitle)}</h2>
    </div>
    <div class="sp-focus-side">
      <div class="sp-focus-rate" role="group" aria-label="Rate this subtopic">
        ${RAG_LEVELS.filter((l) => l.key !== 'untested').map((level) => `<button type="button" class="rag-btn rag-btn-${level.key} ${focusStatus === level.key ? 'is-active' : ''}" data-action="rag-set" data-subject="${esc(focus.subjectId)}" data-paper="${esc(focus.paperId)}" data-topic="${esc(focus.topicId)}" data-subtopic="${esc(focus.subtopicId)}" data-status="${level.key}" aria-pressed="${focusStatus === level.key}" title="Mark ${esc(level.label)}">${level.short}</button>`).join('')}
      </div>
      <div class="sp-focus-actions">
        <button type="button" class="btn btn-secondary btn-sm" data-action="subject-write-note" data-subject="${esc(id)}" data-paper="${esc(focus.paperId)}" data-topic-id="${esc(focus.topicId)}" data-subtopic-id="${esc(focus.subtopicId)}" data-title="${esc(focus.subtopicTitle)}" data-topic-title="${esc(focus.topicTitle)}">${icon('square-pen')} Write note</button>
        <button type="button" class="btn btn-secondary btn-sm" data-action="subject-new-card" data-subject="${esc(id)}" data-paper="${esc(focus.paperId)}" data-topic-id="${esc(focus.topicId)}" data-subtopic-id="${esc(focus.subtopicId)}" data-topic-title="${esc(focus.topicTitle)}" data-subtopic-title="${esc(focus.subtopicTitle)}">${icon('layers')} Add flashcard</button>
        <button type="button" class="btn btn-secondary btn-sm" data-action="subject-ai-cards" data-subject="${esc(id)}" data-paper="${esc(focus.paperId)}" data-topic-id="${esc(focus.topicId)}" data-subtopic-id="${esc(focus.subtopicId)}" data-topic-title="${esc(focus.topicTitle)}" data-subtopic-title="${esc(focus.subtopicTitle)}">${icon('sparkles')} AI cards</button>
        <button type="button" class="btn btn-secondary btn-sm" data-action="subject-practise" data-subject="${esc(id)}" data-topic-title="${esc(focus.topicTitle)}">${icon('clipboard-check')} Practise</button>
        <button type="button" class="btn btn-secondary btn-sm" data-action="subject-tab" data-tab="organisers">${icon('book-open')} Learn</button>
      </div>
      <button type="button" class="icon-btn subtle sp-focus-close" data-action="subject-clear-focus" aria-label="Close subtopic focus" title="Close focus">${icon('x')}</button>
    </div>
  </section>` : '';

  let body = '';
  if (coursework) body = sp.tab === 'flashcards' ? flashcardsTab(app, id) : renderCourseworkTab(app, id);
  else if (sp.tab === 'organisers') body = organisersTab(app, id);
  else if (sp.tab === 'flashcards') body = flashcardsTab(app, id);
  else if (sp.tab === 'papers') body = papersTab(app, id);
  else if (sp.tab === 'notes') body = notesTab(app, id);
  else body = ragTab(app, id);

  return `<div class="view subject-page" style="--subj:${s.color};--subj-tint:${tint(s.color, 0.1)}">
    <header class="sp-head">
      <div class="sp-head-row">
        <button type="button" class="sp-back" data-action="go" data-route="subjects">${icon('arrow-left')} Subjects</button>
        <button type="button" class="btn btn-secondary btn-sm" data-action="open-tasks-subject" data-id="${esc(id)}">${icon('list-checks')} Tasks${openTaskCount ? ` <span class="seg-count">${openTaskCount}</span>` : ''}</button>
      </div>
      <div class="sp-title-row">
        <span class="sp-icon">${icon(s.icon)}</span>
        <div class="sp-title">
          <h1>${esc(s.name)}</h1>
          <p>${esc(s.qualification || 'GCSE')}${tier ? ` · ${tier}` : ''}${combinedScience ? ' · Combined Science' : ''}</p>
        </div>
      </div>
    </header>
    ${focusPanel}
    <div class="sp-tabs seg-tabs" role="tablist" aria-label="${esc(s.name)} sections">
      ${tabs.map((t) => `<button type="button" class="seg-tab ${sp.tab === t.id ? 'is-active' : ''}" role="tab" aria-selected="${sp.tab === t.id}" data-action="subject-tab" data-tab="${t.id}">${esc(t.label)}<span class="seg-count">${t.count}</span></button>`).join('')}
    </div>
    <div class="sp-body sp-body-${sp.tab}">${body}</div>
  </div>`;
}

