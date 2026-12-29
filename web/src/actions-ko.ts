// Actions for the full-page knowledge organiser sheets, the built-in video
// downloader and the Grade 9 model answers library. Called from the study
// handlers before their own switch so the large existing handlers stay intact.

import type { App } from './app';
import { openAiCards, sendTutorMessage } from './actions';
import { aiChat, command, isAiConfigured, isOnline } from './core';
import { activeCards, activeDecks } from './derive';
import { answersForOrganiser } from './data/answers';
import type { KnowledgeEntry, KoTerm } from './data/schema';
import {
  cardsFromEntry, effectiveEntry, getKoEdit, koAiPrompt, KO_AI_SYSTEM, obsidianNote, obsidianNoteTitle, resetKoEdit, saveKoEdit,
  sheetSections, sheetToText, type CardGenOptions, type KoEdit,
} from './koTools';
import type { ChatMsg, Deck, Note, Route } from './types';
import type { KoEditDraft } from './uistate';
import { downloadFile, plural } from './ui';
import { closeSavedVideo, deleteSavedVideo, downloadVideo, loadVideoDownloaderStatus, openSavedVideo, setupVideoDownloader, toggleSavedCaptions } from './videoTools';
import { koMeta } from './views/koSheet';

function errText(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function slugify(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 32) || 'topic';
}

function navigate(app: App, route: Route): void {
  app.ui.route = route;
  app.ui.modal = null;
  app.persistUi();
  try {
    if (window.location.hash !== `#/${route}`) history.replaceState(null, '', `#/${route}`);
  } catch {
    /* ignore */
  }
  if (route === 'notes') app.ensureNoteDraft();
  app.render();
}

function scrollTop(): void {
  const main = document.getElementById('main-scroll');
  if (main) main.scrollTop = 0;
}

function blankAi() {
  return { kind: null, loading: false, text: '', error: '', blurt: '' };
}

/** Open one organiser as a full-page sheet. */
export function openKoSheet(app: App, id: string): void {
  const entry = effectiveEntry(id);
  if (!entry) return;
  app.ui.knowledge.sheetId = entry.id;
  app.ui.knowledge.sheetEdit = null;
  app.ui.knowledge.sheetAi = blankAi();
  app.ui.knowledge.sheetCards = false;
  navigate(app, 'knowledge');
  scrollTop();
}

/** Draft for the sheet editor from the resolved (edited) entry. */
function draftFromEntry(entry: KnowledgeEntry): KoEditDraft {
  const edit = getKoEdit(entry.id);
  const sheet = entry.sheet || {};
  return {
    id: entry.id,
    title: edit?.title || entry.title,
    overview: edit?.overview || sheet.overview || '',
    bigQuestion: edit?.bigQuestion || sheet.bigQuestion || '',
    examTip: edit?.examTip || entry.examTip || '',
    notes: edit?.notes || '',
    sections: sheetSections(entry).map((s) => ({ heading: s.heading, icon: s.icon || 'book-open', bullets: s.bullets.join('\n') })),
    termsText: (sheet.terms || []).map((t) => `${t.term}: ${t.meaning}`).join('\n'),
  };
}

/** Copy what is typed in the editor form into the draft before adding/removing parts. */
function syncDraftFromDom(app: App): void {
  const draft = app.ui.knowledge.sheetEdit;
  if (!draft) return;
  const form = document.querySelector('form[data-form="ko-edit"]') as HTMLFormElement | null;
  if (!form) return;
  const val = (name: string) => {
    const el = form.querySelector(`[name="${name}"]`) as HTMLInputElement | HTMLTextAreaElement | null;
    return el ? el.value : null;
  };
  draft.title = val('title') ?? draft.title;
  draft.bigQuestion = val('bigQuestion') ?? draft.bigQuestion;
  draft.overview = val('overview') ?? draft.overview;
  draft.examTip = val('examTip') ?? draft.examTip;
  draft.notes = val('notes') ?? draft.notes;
  draft.termsText = val('terms') ?? draft.termsText;
  draft.sections = draft.sections.map((s, i) => ({
    heading: val(`sec_heading_${i}`) ?? s.heading,
    icon: val(`sec_icon_${i}`) ?? s.icon,
    bullets: val(`sec_bullets_${i}`) ?? s.bullets,
  }));
}

function parseTerms(text: string): KoTerm[] {
  const out: KoTerm[] = [];
  for (const line of text.split('\n')) {
    const clean = line.trim();
    if (!clean) continue;
    const match = /^(.+?)\s*(?::|—|–|\|)\s*(.+)$/.exec(clean);
    if (match) out.push({ term: match[1].trim(), meaning: match[2].trim() });
  }
  return out;
}

function obsidianMeta(app: App, entry: KnowledgeEntry) {
  const meta = koMeta(app, entry);
  const shortName = app.catalog.find((s) => s.id === entry.subjectId)?.short_name || meta.label;
  return {
    subjectLabel: meta.label,
    board: meta.board,
    paperTitle: meta.paperTitle,
    answers: answersForOrganiser(entry.id),
    unitMapTitle: shortName,
  };
}

/** Save (or update) an Obsidian-ready note in the student's Vault. */
function saveObsidianNote(app: App, entry: KnowledgeEntry): void {
  const meta = obsidianMeta(app, entry);
  const title = obsidianNoteTitle(entry, meta);
  const body = obsidianNote(entry, meta);
  const folder = 'Organisers';
  const tags = ['organiser', 'obsidian', entry.subjectId, slugify(meta.subjectLabel)].filter((t, i, arr) => t && arr.indexOf(t) === i).slice(0, 5);
  try {
    const existing = app.ws.notes.find((n) => !n.deleted && n.title.trim().toLowerCase() === title.trim().toLowerCase());
    const res = command<{ note: Note }>('upsert_note', { input: { id: existing?.id || null, title, body, folder, tags } });
    app.applyState(res.state);
    app.refreshAnalytics();
    app.scheduleCloudSync();
    app.toast(existing ? 'Obsidian note updated in your Vault.' : 'Obsidian note saved to your Vault.', 'success');
  } catch (error) {
    app.toast(errText(error), 'error');
  }
}

/** Download an Obsidian-ready Markdown file for the vault folder. */
function downloadObsidianNote(app: App, entry: KnowledgeEntry): void {
  const meta = obsidianMeta(app, entry);
  const markdown = obsidianNote(entry, meta);
  const name = `KO - ${meta.subjectLabel} - ${entry.title}`.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 90) || 'knowledge-organiser';
  downloadFile(`${name}.md`, markdown, 'text/markdown');
  app.toast('Obsidian Markdown file downloaded.', 'success');
}

/** Add automatically generated flashcards from the ticked parts of a sheet to the subject's deck. */
function makeCardsFromSheet(app: App, entry: KnowledgeEntry, options: CardGenOptions = {}): void {
  const subjectId = entry.subjectId;
  const subject = app.catalog.find((s) => s.id === subjectId);
  try {
    const decks = activeDecks(app.ws);
    let deck: Deck | null = decks.find((d) => d.subject_id === subjectId) || null;
    if (!deck) {
      const res = command<{ deck: Deck }>('upsert_deck', {
        input: { title: `${subject?.name || subjectId} · Organiser cards`, subject_id: subjectId, description: 'Cards made from Keystone knowledge organisers.' },
      });
      app.applyState(res.state);
      deck = res.data.deck;
      app.scheduleCloudSync();
    }
    if (!deck) return;
    const existingFronts = new Set(
      activeCards(app.ws).filter((c) => c.deck_id === deck!.id).map((c) => c.front.trim().toLowerCase()),
    );
    const cards = cardsFromEntry(entry, existingFronts, options);
    if (cards.length === 0) {
      app.toast('No new cards to add from the ticked parts — they are already in your deck.', 'info');
      return;
    }
    const tags = [subjectId, 'organiser', entry.id, slugify(entry.topic)].filter((t, i, arr) => t && arr.indexOf(t) === i).slice(0, 4);
    for (const card of cards) {
      const res = command('upsert_card', {
        input: {
          deck_id: deck.id,
          card_type: card.card_type,
          front: card.front,
          back: card.back,
          explanation: card.explanation,
          tags,
        },
      });
      app.applyState(res.state);
    }
    app.refreshAnalytics();
    app.scheduleCloudSync();
    app.toast(`Added ${plural(cards.length, 'card')} from “${entry.title}” to your deck.`, 'success');
  } catch (error) {
    app.syncWsFromEngine();
    app.refreshAnalytics();
    app.toast(errText(error), 'error');
  }
}

function quizInTutor(app: App, entry: KnowledgeEntry): void {
  app.ui.tutor = { subjectId: entry.subjectId, messages: [], loading: false, error: '', input: '', useKnowledge: true };
  app.ui.modal = null;
  navigate(app, 'tutor');
  void sendTutorMessage(
    app,
    `Quiz me on “${entry.title}” from the ${entry.subjectId} knowledge organiser “${entry.topic}”. Ask me one exam-style question at a time, wait for my answer, then mark it and explain exactly what I missed.`,
  );
}

/** Run the inline AI helper on a sheet (explain, answer plan or mark my blurt). */
async function runKoAi(app: App, entry: KnowledgeEntry, kind: 'explain' | 'plan' | 'mark'): Promise<void> {
  const ai = app.ui.knowledge.sheetAi;
  if (ai.loading) return;
  if (!isOnline()) {
    ai.kind = kind;
    ai.error = 'You are offline. AI needs a connection — Cover & Check, flashcards and Obsidian export still work.';
    ai.text = '';
    app.render();
    return;
  }
  if (!isAiConfigured(app.serverInfo)) {
    ai.kind = kind;
    ai.error = 'AI is not set up on this server yet. A server admin can add a key in the server AI settings, then try again.';
    ai.text = '';
    app.render();
    return;
  }
  if (kind === 'mark' && !ai.blurt.trim()) {
    ai.error = 'Write what you remember first — even a few words is fine — then press “Mark my recall”.';
    ai.text = '';
    app.render();
    return;
  }
  ai.kind = kind;
  ai.loading = true;
  ai.error = '';
  ai.text = '';
  app.render();
  const messages: ChatMsg[] = [
    { role: 'system', content: KO_AI_SYSTEM },
    { role: 'user', content: koAiPrompt(kind, entry, ai.blurt) },
  ];
  try {
    const text = await aiChat(messages);
    ai.loading = false;
    ai.text = text.trim();
    if (!ai.text) ai.error = 'The AI returned an empty answer. Try again.';
  } catch (error) {
    ai.loading = false;
    ai.error = errText(error);
  }
  if (app.ui.knowledge.sheetId === entry.id) app.render();
}

/** Actions handled before the main study switch. Returns true when handled. */
export function handleKoAction(app: App, action: string, target: HTMLElement): boolean {
  const ds = target.dataset;
  const id = ds.id || '';
  const k = app.ui.knowledge;

  // ---------------- Knowledge organiser sheets ----------------
  if (action === 'ko-sheet') {
    if (id) openKoSheet(app, id);
    return true;
  }
  if (action === 'ko-sheet-back') {
    k.sheetId = null;
    k.sheetEdit = null;
    k.sheetAi = blankAi();
    k.sheetCards = false;
    app.render();
    scrollTop();
    return true;
  }
  if (action === 'ko-print' || action === 'ans-print') {
    window.print();
    return true;
  }
  if (action === 'ko-edit') {
    const entry = effectiveEntry(id || k.sheetId || '');
    if (!entry) return true;
    k.sheetEdit = draftFromEntry(entry);
    k.sheetAi = blankAi();
    k.sheetCards = false;
    if (!k.sheetId) k.sheetId = entry.id;
    app.render();
    scrollTop();
    return true;
  }
  if (action === 'ko-edit-cancel') {
    k.sheetEdit = null;
    app.render();
    return true;
  }
  if (action === 'ko-edit-add-section') {
    syncDraftFromDom(app);
    if (!k.sheetEdit) return true;
    k.sheetEdit.sections.push({ heading: 'New section', icon: 'book-open', bullets: '' });
    app.render();
    return true;
  }
  if (action === 'ko-edit-remove-section') {
    syncDraftFromDom(app);
    if (!k.sheetEdit) return true;
    const index = Number(ds.index);
    if (Number.isFinite(index) && k.sheetEdit.sections.length > 1) k.sheetEdit.sections.splice(index, 1);
    app.render();
    return true;
  }
  if (action === 'ko-edit-reset') {
    const entryId = k.sheetEdit?.id || k.sheetId || '';
    if (entryId) resetKoEdit(entryId);
    k.sheetEdit = null;
    app.render();
    app.toast('Sheet reset to the built-in version.', 'info');
    return true;
  }
  if (action === 'ko-cards') {
    const entry = effectiveEntry(id || k.sheetId || '');
    if (entry) {
      k.sheetCards = !k.sheetCards;
      app.render();
    }
    return true;
  }
  if (action === 'ko-cards-close') {
    k.sheetCards = false;
    app.render();
    return true;
  }
  if (action === 'ko-ai-cards') {
    const entry = effectiveEntry(id || k.sheetId || '');
    if (entry) {
      openAiCards(app, {
        subjectId: entry.subjectId,
        topic: entry.title,
        notes: sheetToText(entry).slice(0, 7000),
        count: 10,
      });
    }
    return true;
  }
  if (action === 'ko-obsidian') {
    const entry = effectiveEntry(id || k.sheetId || '');
    if (entry) saveObsidianNote(app, entry);
    return true;
  }
  if (action === 'ko-obsidian-download') {
    const entry = effectiveEntry(id || k.sheetId || '');
    if (entry) downloadObsidianNote(app, entry);
    return true;
  }
  if (action === 'ko-ai-run') {
    const entry = effectiveEntry(id || k.sheetId || '');
    const kind = ds.kind === 'plan' ? 'plan' : 'explain';
    if (!entry) return true;
    void runKoAi(app, entry, kind);
    return true;
  }
  if (action === 'ko-ai-close') {
    k.sheetAi.text = '';
    k.sheetAi.error = '';
    k.sheetAi.kind = null;
    app.render();
    return true;
  }

  // ---------------- Videos ----------------
  if (action === 'video-subject') {
    app.ui.videos.subjectId = id || 'all';
    app.render();
    return true;
  }
  if (action === 'video-clear-query') {
    app.ui.videos.query = '';
    app.focusAfter = '#vid-query';
    app.render();
    return true;
  }
  if (action === 'video-status') {
    void loadVideoDownloaderStatus(app, true);
    return true;
  }
  if (action === 'video-setup') {
    void setupVideoDownloader(app);
    return true;
  }
  if (action === 'video-download') {
    void downloadVideo(app, { url: ds.url || '', title: ds.title || '', id: id || ds.url || '' });
    return true;
  }
  if (action === 'video-play') {
    void openSavedVideo(app, id);
    return true;
  }
  if (action === 'video-player-close') {
    closeSavedVideo(app);
    return true;
  }
  if (action === 'video-captions') {
    toggleSavedCaptions(app);
    return true;
  }
  if (action === 'video-delete') {
    void deleteSavedVideo(app, id);
    return true;
  }

  // ---------------- Grade 9 model answers ----------------
  if (action === 'ans-open') {
    if (!id) return true;
    app.ui.answers.openId = id;
    if (app.ui.route !== 'answers') navigate(app, 'answers');
    else app.render();
    scrollTop();
    return true;
  }
  if (action === 'ans-back') {
    app.ui.answers.openId = null;
    app.render();
    scrollTop();
    return true;
  }
  if (action === 'ans-subject') {
    app.ui.answers.subjectId = id || 'all';
    app.ui.answers.openId = null;
    app.render();
    return true;
  }
  return false;
}

/** Forms: sheet editor, AI marking, custom video link. Returns true when handled. */
export async function handleKoForm(app: App, form: HTMLFormElement): Promise<boolean> {
  const kind = form.dataset.form || '';
  const k = app.ui.knowledge;

  if (kind === 'ko-edit') {
    const draft = k.sheetEdit;
    if (!draft) return true;
    syncDraftFromDom(app);
    const data = new FormData(form);
    const title = String(data.get('title') || '').trim();
    const overview = String(data.get('overview') || '').trim();
    const bigQuestion = String(data.get('bigQuestion') || '').trim();
    const examTip = String(data.get('examTip') || '').trim();
    const notes = String(data.get('notes') || '');
    const termsText = String(data.get('terms') || '');
    const sections = draft.sections
      .map((s) => ({
        heading: s.heading.trim(),
        icon: s.icon || 'book-open',
        bullets: s.bullets.split('\n').map((b) => b.trim()).filter(Boolean),
      }))
      .filter((s) => s.heading && s.bullets.length);
    const edit: KoEdit = { title, overview, bigQuestion, examTip, notes, sections, terms: parseTerms(termsText) };
    saveKoEdit(draft.id, edit);
    k.sheetEdit = null;
    app.render();
    app.toast('Sheet saved. Your changes are on this device only.', 'success');
    return true;
  }

  if (kind === 'ko-cards-add') {
    const entry = effectiveEntry(form.dataset.id || k.sheetId || '');
    if (!entry) return true;
    const data = new FormData(form);
    const sections: number[] = [];
    sheetSections(entry).forEach((_, i) => {
      if (data.get(`sec_${i}`)) sections.push(i);
    });
    const options: CardGenOptions = { sections, terms: Boolean(data.get('terms')), formulas: Boolean(data.get('formulas')) };
    k.sheetCards = false;
    app.render();
    makeCardsFromSheet(app, entry, options);
    return true;
  }

  if (kind === 'ko-ai-mark') {
    const entry = effectiveEntry(form.dataset.id || k.sheetId || '');
    if (!entry) return true;
    const data = new FormData(form);
    k.sheetAi.blurt = String(data.get('blurt') || '');
    await runKoAi(app, entry, 'mark');
    return true;
  }

  if (kind === 'video-custom') {
    const data = new FormData(form);
    const url = String(data.get('url') || '').trim();
    app.ui.videos.customUrl = url;
    if (!url) {
      app.ui.videos.message = 'Paste a YouTube link first.';
      app.ui.videos.ok = false;
      app.render();
      return true;
    }
    void downloadVideo(app, { url, title: '', id: url });
    return true;
  }
  return false;
}

/** Inputs: AI blurt textarea and video search / link fields. Returns true when handled. */
export function handleKoInput(app: App, el: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement): boolean {
  const kind = el.dataset.input || '';
  if (kind === 'ko-ai-blurt') {
    app.ui.knowledge.sheetAi.blurt = el.value;
    return true;
  }
  if (kind === 'video-query') {
    app.ui.videos.query = el.value;
    app.render();
    return true;
  }
  if (kind === 'video-url') {
    app.ui.videos.customUrl = el.value;
    return true;
  }
  return false;
}
