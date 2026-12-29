import type { App } from '../app';
import { activeCards, activeDecks, deckStats, isBuiltInCard, isBuiltInDeck, subjectIds, subjectInfo, tierFor } from '../derive';
import { isChoiceCard } from '../choiceCards';
import type { Card, Deck } from '../types';
import { clozePreview, esc, fmtDateShort, icon, matchesSearch, plural, tint, truncate } from '../ui';
import { sectionTabs } from './sectionTabs';

function stateChip(card: Card, now: number): string {
  if (card.suspended) return '<span class="state-chip state-suspended">Suspended</span>';
  if (card.state === 'new') return '<span class="state-chip state-new">New</span>';
  if (card.due_at <= now) return '<span class="state-chip state-due">Due</span>';
  const label = card.state === 'review' ? `Due ${fmtDateShort(card.due_at)}` : card.state === 'learning' ? 'Learning' : 'Relearning';
  return `<span class="state-chip state-${card.state}">${esc(label)}</span>`;
}

function deckCard(app: App, deck: Deck, builtIn: boolean): string {
  const now = Date.now();
  const st = deckStats(app.ws, deck.id, now);
  const subj = subjectInfo(app.catalog, deck.subject_id);
  const color = deck.color || subj.color;
  const tier = tierFor(app.ws.profile, deck.subject_id);
  return `<article class="deck-card" style="--subj:${color};--subj-tint:${tint(color, 0.12)}">
    <div class="deck-card-top">
      <span class="deck-icon">${icon(subj.icon)}</span>
      ${builtIn ? '' : `<div class="deck-card-actions">
        <button type="button" class="icon-btn subtle" data-action="edit-deck" data-id="${esc(deck.id)}" aria-label="Edit ${esc(deck.title)}" title="Edit deck">${icon('pencil')}</button>
        <button type="button" class="icon-btn subtle danger-hover" data-action="delete-deck" data-id="${esc(deck.id)}" aria-label="Delete ${esc(deck.title)}" title="Delete deck">${icon('trash-2')}</button>
      </div>`}
    </div>
    <div class="deck-card-body">
      <h3>${esc(builtIn ? deck.title.replace(' · Starter deck', '') : deck.title)}</h3>
      <p class="deck-subject">${esc(subj.name)}${tier ? ` · ${tier}` : ''}${subj.qualification === 'Cambridge National' ? ' · Cambridge National' : ''}</p>
    </div>
    <div class="deck-progress">
      <div class="deck-progress-top"><span>${st.total === 0 ? 'No cards yet' : `${st.mastered} of ${st.total} mature`}</span><strong>${st.pct}%</strong></div>
      <span class="progress"><span style="width:${st.pct}%"></span></span>
    </div>
    <div class="deck-card-foot">
      <span class="deck-due ${st.due > 0 ? 'has-due' : ''}">${st.due > 0 ? `${plural(st.due, 'card')} due` : st.total === 0 ? 'Empty deck' : 'All caught up'}</span>
      <div class="deck-buttons">
        <button type="button" class="btn btn-secondary btn-sm" data-action="add-card-to-deck" data-id="${esc(deck.id)}">${icon('plus')} Card</button>
        <button type="button" class="btn btn-primary btn-sm" data-action="start-deck" data-id="${esc(deck.id)}" ${st.total === 0 ? 'disabled' : ''}>${icon('play')} Review</button>
      </div>
    </div>
  </article>`;
}

function cardRow(app: App, card: Card, now: number): string {
  const deck = activeDecks(app.ws).find((d) => d.id === card.deck_id);
  const subj = subjectInfo(app.catalog, card.subject_id);
  const frontText = card.card_type === 'cloze' ? clozePreview(card.front) : card.front;
  const choice = isChoiceCard(card);
  const backText = card.card_type === 'cloze' ? card.explanation || 'Cloze deletion' : card.back;
  const typeLabel = card.card_type === 'cloze' ? 'Cloze' : choice ? 'Multiple choice' : 'Q&A';
  return `<div class="lib-row">
    <span class="lib-type ${card.card_type === 'cloze' ? 'is-cloze' : choice ? 'is-choice' : ''}">${typeLabel}</span>
    <div class="lib-main">
      <button type="button" class="lib-front" data-action="edit-card" data-id="${esc(card.id)}">${esc(truncate(frontText, 150))}</button>
      <span class="lib-back">${esc(truncate(backText.replace(/\n/g, ' '), 130))}</span>
      <span class="lib-meta">
        <span class="meta-dot" style="background:${subj.color}"></span>${esc(deck?.title.replace(' · Starter deck', '') || subj.short_name)}
        ${card.tags.length ? `<span class="dot-sep">·</span>${esc(card.tags.filter((t) => t !== 'starter').slice(0, 3).join(', '))}` : ''}
      </span>
    </div>
    <div class="lib-side">
      ${stateChip(card, now)}
      <div class="lib-actions">
        <button type="button" class="icon-btn subtle" data-action="edit-card" data-id="${esc(card.id)}" aria-label="Edit card" title="Edit card">${icon('pencil')}</button>
        <button type="button" class="icon-btn subtle danger-hover" data-action="delete-card" data-id="${esc(card.id)}" aria-label="Delete card" title="Delete card">${icon('trash-2')}</button>
      </div>
    </div>
  </div>`;
}

export function renderRecall(app: App): string {
  const { ws, catalog, analytics, ui } = app;
  const now = Date.now();
  const decks = activeDecks(ws);
  const cards = activeCards(ws);
  const builtInDecks = decks.filter((d) => isBuiltInDeck(ws, d));
  const userDecks = decks.filter((d) => !isBuiltInDeck(ws, d));
  const builtInCount = cards.filter(isBuiltInCard).length;
  const userCardCount = cards.length - builtInCount;
  const profile = ws.profile!;
  const subjectFilter = ui.recallSubject;
  const source: 'builtin' | 'mine' = ui.recallSource === 'mine' ? 'mine' : 'builtin';
  const mine = source === 'mine';
  const query = ui.recallSearch.trim().toLowerCase();
  const deckTitles = new Map(decks.map((d) => [d.id, d.title.toLowerCase()]));
  const inSubject = cards.filter((c) => subjectFilter === 'all' || c.subject_id === subjectFilter);
  const inSource = inSubject.filter((c) => (mine ? !isBuiltInCard(c) : isBuiltInCard(c)));
  const filtered = inSource
    .filter((c) => {
      if (!query) return true;
      const haystack = `${c.front} ${c.back} ${c.explanation} ${c.tags.join(' ')} ${deckTitles.get(c.deck_id) || ''}`;
      return matchesSearch(haystack, query);
    })
    .sort((a, b) => Number(a.due_at > now) - Number(b.due_at > now) || b.updated_at - a.updated_at);
  const shown = filtered.slice(0, ui.recallLimit);
  const subjects = subjectIds(profile).map((id) => subjectInfo(catalog, id));
  const smartQueueSize = Math.max(1, Math.min(profile.daily_goal, analytics.due_now || profile.daily_goal));
  const retention = analytics.retention_30d > 0 ? `${analytics.retention_30d}%` : '—';
  const tabs: { key: 'builtin' | 'mine'; label: string; icon: string; count: number }[] = [
    { key: 'builtin', label: 'Keystone built-in', icon: 'layers', count: builtInCount },
    { key: 'mine', label: 'My cards', icon: 'square-pen', count: userCardCount },
  ];
  const shownDecks = mine ? userDecks : builtInDecks;
  const narrowed = inSource.length > 0;
  const emptyTitle = narrowed
    ? 'No cards match those filters'
    : mine
      ? userCardCount > 0 ? 'No cards you made for this subject yet' : 'You have not made your own cards yet'
      : builtInCount > 0 ? 'No built-in cards for this subject yet' : 'No built-in cards yet';
  const emptyText = narrowed
    ? 'Try a different search or subject.'
    : mine
      ? 'Add a card by hand, import a deck, or generate cards from a knowledge organiser, note or AI Tutor chat.'
      : 'Built-in cards are added for every subject in your profile. Check your subjects in Settings.';

  return `<div class="view recall-view">
    <header class="view-head">
      <div>
        <p class="eyebrow">Flashcards</p>
        <h1 class="view-title">Flashcards</h1>
        <p class="view-sub">Spaced repetition that adapts to your memory.</p>
      </div>
      <div class="head-actions">
        <button type="button" class="btn btn-ghost" data-action="open-import-tsv">${icon('file-up')} Import cards</button>
        <button type="button" class="btn btn-secondary" data-action="new-deck">${icon('layers')} New deck</button>
        <button type="button" class="btn btn-secondary" data-action="new-card">${icon('square-pen')} New card</button>
        <button type="button" class="btn btn-primary" data-action="open-ai-cards">${icon('sparkles')} Generate with AI</button>
      </div>
    </header>
    ${sectionTabs(app, 'subjects')}

    <div class="recall-hero">
      <section class="mix-card">
        <div class="focus-orb focus-orb-one"></div>
        <div class="mix-top"><span class="pill pill-lime">${icon('zap')} Smart Mix</span><span class="focus-time">${plural(smartQueueSize, 'card')} queued</span></div>
        <h2>Your daily mix</h2>
        <p>Keystone rotates between your subjects, brings learning steps back first and keeps new cards in check. Rate each card honestly — the schedule does the rest.</p>
        <div class="mix-foot">
          <button type="button" class="btn btn-lime btn-lg" data-action="start-smart-mix">${icon('play')} Start Smart Mix</button>
          <span class="focus-note">${icon('calendar-days')} Daily goal: ${profile.daily_goal} cards</span>
        </div>
      </section>
      <div class="recall-stats">
        <div class="stat-tile stat-accent"><span class="stat-icon">${icon('clock')}</span><strong>${analytics.due_now}</strong><span>Due now</span></div>
        <div class="stat-tile"><span class="stat-icon">${icon('brain')}</span><strong>${analytics.learning_cards}</strong><span>Learning</span></div>
        <div class="stat-tile"><span class="stat-icon">${icon('award')}</span><strong>${analytics.mastered_cards}</strong><span>Mature</span></div>
        <div class="stat-tile"><span class="stat-icon">${icon('target')}</span><strong>${retention}</strong><span>30-day recall</span></div>
      </div>
    </div>

    <div class="seg-tabs recall-tabs" role="tablist" aria-label="Choose built-in or your own flashcards">
      ${tabs.map((t) => `<button type="button" class="seg-tab ${source === t.key ? 'is-active' : ''}" role="tab" aria-selected="${source === t.key}" data-action="recall-source" data-source="${t.key}">${icon(t.icon)} ${esc(t.label)} <b>${t.count}</b></button>`).join('')}
    </div>

    <section class="section recall-decks">
      <div class="section-head">
        <div>
          <h2 class="section-title">${mine ? 'Your decks' : 'Keystone built-in decks'}</h2>
          <p class="section-sub">${mine
            ? `${plural(userDecks.length, 'deck')} · ${plural(userCardCount, 'card')} you made`
            : `${plural(builtInDecks.length, 'deck')} · ${plural(builtInCount, 'ready-made card')} covering your whole curriculum`}</p>
        </div>
      </div>
      ${!mine && builtInDecks.length === 0
        ? `<div class="empty-state compact">${icon('book-open')}<h3>No built-in decks yet</h3><p>Built-in cards are added for every subject in your profile. Check your subjects in Settings.</p></div>`
        : `<div class="deck-grid">
            ${shownDecks.map((d) => deckCard(app, d, !mine)).join('')}
            ${mine ? `<button type="button" class="deck-add" data-action="new-deck">
              <span class="deck-add-icon">${icon('plus')}</span>
              <strong>New deck</strong>
              <small>Group cards by topic, paper or teacher</small>
            </button>` : ''}
          </div>`}
    </section>

    <section class="section recall-library">
      <div class="section-head">
        <div>
          <h2 class="section-title">${mine ? 'Your cards' : 'Built-in cards'}</h2>
          <p class="section-sub">${filtered.length === inSource.length ? plural(filtered.length, 'card') : `${filtered.length} of ${inSource.length} cards`} · click a card to edit</p>
        </div>
      </div>
      <div class="library-panel">
        <div class="library-toolbar">
          <div class="search-field">
            ${icon('search')}
            <input id="recall-search" type="search" data-input="recall-search" placeholder="Search fronts, backs, tags…" value="${esc(ui.recallSearch)}" aria-label="Search cards" />
          </div>
          <select class="select select-compact" data-change="recall-subject-filter" aria-label="Filter cards by subject">
            <option value="all" ${subjectFilter === 'all' ? 'selected' : ''}>All subjects</option>
            ${subjects.map((s) => `<option value="${esc(s.id)}" ${subjectFilter === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}
          </select>
          <button type="button" class="btn btn-ghost btn-sm" data-action="export-tsv">${icon('file-down')} Export TSV</button>
          <button type="button" class="btn btn-ghost btn-sm" data-action="export-csv">${icon('file-down')} Export CSV</button>
        </div>
        ${filtered.length === 0
          ? `<div class="empty-state compact">${icon('layers')}<h3>${esc(emptyTitle)}</h3><p>${esc(emptyText)}</p>${mine ? `<button type="button" class="btn btn-primary btn-sm" data-action="new-card">${icon('plus')} New card</button>` : ''}</div>`
          : `<div class="lib-list">${shown.map((c) => cardRow(app, c, now)).join('')}</div>
             ${filtered.length > shown.length ? `<div class="library-more"><button type="button" class="btn btn-ghost btn-sm" data-action="recall-load-more">Show ${Math.min(30, filtered.length - shown.length)} more cards ${icon('chevron-down')}</button><span>Showing ${shown.length} of ${filtered.length}</span></div>` : ''}`}
      </div>
      <p class="curriculum-note">${icon('info')} Import or export Front, Back and Tags as TSV or CSV. Cloze cards use <code>{{c1::answer}}</code> syntax.</p>
    </section>
  </div>`;
}
