// Flashcard placement: puts every card under the same Paper > Topic > Subtopic
// tree as the RAG sheets, so a subject's cards can be browsed and tested by topic.
//
// New cards store their exact RAG ids in compact tags (kp:/kt:/ks:, or a short
// hash when an id is too long for the 40-character tag limit). Older cards and
// built-in starter cards are placed by matching their tags and text to topics.

import type { Card, Profile, Workspace } from './types';
import type { RagSubjectSeed } from './data/schema';
import { RAG_SUBJECTS } from './data/rag';

export type ScienceId = 'biology' | 'chemistry' | 'physics';
export const SCIENCE_IDS: ScienceId[] = ['biology', 'chemistry', 'physics'];

export interface CardPlacement {
  paperId: string;
  topicId: string;
  subtopicId: string;
}

export interface PlacedCard {
  card: Card;
  place: CardPlacement;
}

/** A card group to test: subject-wide, one paper, one topic, one subtopic or the unplaced bucket. */
export interface CardGroupFilter {
  paperId?: string;
  topicId?: string;
  subtopicId?: string;
  /** True for cards that are not placed at the level being tested. */
  other?: boolean;
}

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'into', 'what', 'how', 'why', 'when', 'which', 'who',
  'are', 'was', 'were', 'is', 'be', 'been', 'being', 'can', 'could', 'should', 'would', 'does', 'do', 'did',
  'you', 'your', 'its', 'their', 'they', 'them', 'then', 'than', 'there', 'here', 'not', 'but', 'all', 'any',
  'one', 'two', 'two', 'use', 'used', 'using', 'give', 'state', 'name', 'describe', 'explain', 'compare',
  'calculate', 'define', 'identify', 'list', 'write', 'draw', 'show', 'between', 'about', 'each', 'other',
  'more', 'most', 'some', 'such', 'also', 'only', 'both', 'very', 'make', 'made', 'has', 'have', 'had',
  'a', 'an', 'of', 'to', 'in', 'on', 'by', 'as', 'at', 'or', 'if', 'it', 'so', 'we', 'no', 'up', 'out',
]);

const SCIENCE_KEYWORDS: Record<ScienceId, string[]> = {
  biology: [
    'cell', 'cells', 'nucleus', 'mitochondria', 'mitosis', 'meiosis', 'dna', 'gene', 'genes', 'genetic',
    'enzyme', 'enzymes', 'photosynthesis', 'respiration', 'organism', 'organisms', 'digestion', 'blood',
    'heart', 'lung', 'lungs', 'kidney', 'kidneys', 'plant', 'plants', 'animal', 'animals', 'ecosystem',
    'biodiversity', 'homeostasis', 'hormone', 'hormones', 'nervous', 'neuron', 'reflex', 'immunity',
    'immune', 'infection', 'pathogen', 'pathogens', 'bacteria', 'virus', 'vaccine', 'vaccination',
    'antibiotic', 'antibiotics', 'reproduction', 'evolution', 'classification', 'tissue', 'organ',
    'organs', 'muscle', 'bones', 'skeleton', 'breathing', 'ventilation', 'artery', 'vein', 'capillary',
    'allele', 'alleles', 'chromosome', 'chromosomes', 'protein', 'proteins', 'lipids', 'carbohydrate',
    'catalase', 'amylase', 'protease', 'transpiration', 'translocation', 'xylem', 'phloem', 'stomata',
  ],
  chemistry: [
    'atom', 'atoms', 'atomic', 'periodic', 'element', 'elements', 'compound', 'compounds', 'mixture',
    'mixtures', 'bond', 'bonds', 'bonding', 'ionic', 'covalent', 'metallic', 'molecule', 'molecules',
    'mole', 'moles', 'acid', 'acids', 'alkali', 'alkalis', 'acidic', 'neutralisation', 'electrolysis',
    'electrode', 'electrolyte', 'exothermic', 'endothermic', 'activation', 'reaction', 'reactions',
    'reactant', 'reactants', 'product', 'products', 'metal', 'metals', 'alloy', 'alloys', 'polymer',
    'polymers', 'crude', 'hydrocarbon', 'hydrocarbons', 'alkane', 'alkene', 'chromatography',
    'titration', 'concentration', 'yield', 'formula', 'equation', 'equations', 'ion', 'ions', 'isotope',
    'isotopes', 'halogen', 'halogens', 'noble', 'gas', 'gases', 'rusting', 'oxidation', 'reduction',
    'catalyst', 'catalysts', 'fuel', 'fuels', 'combustion', 'ammonia', 'fertiliser', 'nanoparticle',
  ],
  physics: [
    'force', 'forces', 'motion', 'acceleration', 'deceleration', 'velocity', 'speed', 'momentum',
    'energy', 'electricity', 'electric', 'circuit', 'circuits', 'current', 'voltage', 'potential',
    'resistance', 'resistor', 'charge', 'magnet', 'magnets', 'magnetic', 'electromagnet', 'solenoid',
    'wave', 'waves', 'wavelength', 'frequency', 'amplitude', 'radiation', 'radioactive', 'radioactivity',
    'decay', 'isotope', 'isotopes', 'nuclear', 'fission', 'fusion', 'particle', 'particles', 'density',
    'pressure', 'gravity', 'weight', 'mass', 'terminal', 'newton', 'newtons', 'joule', 'joules', 'watt',
    'watts', 'ohm', 'ohms', 'series', 'parallel', 'transformer', 'transformers', 'mains', 'power',
    'infrared', 'ultraviolet', 'microwave', 'refraction', 'reflection', 'diffraction', 'lens', 'lenses',
    'thermal', 'temperature', 'conduction', 'convection', 'evaporation', 'insulation', 'efficiency',
    'work', 'moment', 'lever', 'spring', 'hooke', 'orbit', 'satellite', 'redshift', 'universe',
    'ac', 'dc', 'diode', 'led', 'fuse', 'live', 'neutral', 'earth', 'stopping', 'thinking', 'braking',
  ],
};

function normalise(value: string): string {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function stem(token: string): string {
  if (token.length > 4 && token.endsWith('ies')) return `${token.slice(0, -3)}y`;
  if (token.length > 4 && token.endsWith('es')) return token.slice(0, -2);
  if (token.length > 3 && token.endsWith('s') && !token.endsWith('ss')) return token.slice(0, -1);
  if (token.length > 5 && token.endsWith('ing')) return token.slice(0, -3);
  if (token.length > 4 && token.endsWith('ed')) return token.slice(0, -2);
  return token;
}

function tokenSet(text: string, keepStop = false): Set<string> {
  const out = new Set<string>();
  for (const raw of normalise(text).split(' ')) {
    if (!raw || raw.length < 2) continue;
    if (!keepStop && STOP_WORDS.has(raw)) continue;
    out.add(stem(raw));
  }
  return out;
}

/** FNV-1a 32-bit hash for very long ids that must fit the 40-character tag limit. */
function shortHash(value: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < value.length; i += 1) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

/** A short deterministic tag for a RAG id (at most 40 chars, matching the server tag limit). */
function placementTag(kind: 'p' | 't' | 's', id: string): string {
  const key = `k${kind}:`;
  const plain = `${key}${id}`;
  if (plain.length <= 40) return plain;
  return `${key}h${shortHash(id)}`;
}

/** Tags that store where a card belongs in the RAG tree. */
export function placementTags(place: Partial<CardPlacement>): string[] {
  const out: string[] = [];
  if (place.paperId) out.push(placementTag('p', place.paperId));
  if (place.topicId) out.push(placementTag('t', place.topicId));
  if (place.subtopicId) out.push(placementTag('s', place.subtopicId));
  return out;
}

export function isPlacementTag(tag: string): boolean {
  return /^k[pts]:/.test(tag);
}

/** Encode a Paper / Topic / Subtopic choice for a select value. */
export function encodePlacement(paperId = '', topicId = '', subtopicId = ''): string {
  return `${paperId}||${topicId}||${subtopicId}`;
}

/** Read a placement select value back into ids. */
export function decodePlacement(value: string): Partial<CardPlacement> {
  const [paperId = '', topicId = '', subtopicId = ''] = String(value || '').split('||');
  return { paperId: paperId.trim(), topicId: topicId.trim(), subtopicId: subtopicId.trim() };
}

/** Tags that say which subject a card belongs to even if it lives in another deck. */
export function subjectTag(subjectId: string): string {
  const plain = `subject-${subjectId}`;
  return plain.length <= 40 ? plain : `subject-h${shortHash(subjectId)}`;
}

const CORE_SUBJECT_IDS = ['english-language', 'english-literature', 'mathematics', 'biology', 'chemistry', 'physics', 'combined-science'];

/** Work back from a subject tag (plain or hashed) to its subject id. */
export function subjectIdFromTag(tag: string, profile: Profile | null): string {
  if (!tag.startsWith('subject-')) return '';
  const candidates = [...CORE_SUBJECT_IDS, ...((profile as { options?: string[] } | null)?.options || [])];
  const match = candidates.find((id) => subjectTag(id) === tag);
  if (match) return match;
  return tag.startsWith('subject-h') ? '' : tag.slice('subject-'.length);
}

// ----------------------------- Combined Science -----------------------------

/** Which science a placement tag (kp:/kt:/ks:) belongs to, if any. */
function scienceFromPlacementTags(tags: string[]): ScienceId | null {
  const placement = new Set(tags.filter(isPlacementTag));
  if (placement.size === 0) return null;
  for (const sheet of RAG_SUBJECTS) {
    if (!SCIENCE_IDS.includes(sheet.subjectId as ScienceId)) continue;
    for (const paper of sheet.papers || []) {
      if (placement.has(placementTag('p', paper.id))) return sheet.subjectId as ScienceId;
      for (const topic of paper.topics || []) {
        if (placement.has(placementTag('t', topic.id))) return sheet.subjectId as ScienceId;
        for (const sub of topic.subtopics || []) {
          if (placement.has(placementTag('s', sub.id))) return sheet.subjectId as ScienceId;
        }
      }
    }
  }
  return null;
}

/** Best guess at which separate science a combined-science card belongs to. */
export function scienceForCard(card: Card): ScienceId {
  const tags = (card.tags || []).map((t) => t.toLowerCase());
  for (const id of SCIENCE_IDS) {
    if (tags.includes(id) || tags.includes(subjectTag(id))) return id;
  }
  const placed = scienceFromPlacementTags(tags);
  if (placed) return placed;
  const tagText = tags.filter((t) => t !== 'combined-science' && t !== 'starter' && t !== 'ai-generated' && !isPlacementTag(t)).join(' ');
  const text = `${tagText} ${tagText} ${card.front} ${card.back} ${card.explanation}`;
  const tokens = tokenSet(text, true);
  const rawLower = normalise(text);
  let best: ScienceId = 'biology';
  let bestScore = 0;
  for (const id of SCIENCE_IDS) {
    let score = 0;
    for (const word of SCIENCE_KEYWORDS[id]) {
      if (word.length <= 3) {
        // Short words must match as a whole token to avoid false hits.
        if (tokens.has(stem(word))) score += 1;
      } else if (rawLower.includes(word)) {
        score += 1;
        if (tagText.toLowerCase().includes(word)) score += 2;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      best = id;
    }
  }
  return best;
}

/** The subject a card is shown under, taking Combined Science apart into three sciences. */
export function displayedCardSubject(card: Card, profile: Profile | null): string {
  const sid = card.subject_id || '';
  if (sid === 'combined-science') return scienceForCard(card);
  if (sid) return sid;
  // Cards in a general deck can still belong to a subject through their subject-<id> tag.
  const tag = (card.tags || []).map((t) => t.toLowerCase()).find((t) => t.startsWith('subject-'));
  if (!tag) return '';
  const tagged = subjectIdFromTag(tag, profile);
  if (tagged === 'combined-science') return scienceForCard(card);
  return tagged;
}

/** True when a card belongs on the given subject page. */
export function cardMatchesSubject(card: Card, subjectId: string, profile: Profile | null): boolean {
  if (!subjectId) return false;
  const tags = card.tags || [];
  if (subjectId === 'combined-science') {
    return card.subject_id === 'combined-science' || SCIENCE_IDS.includes((card.subject_id || '') as ScienceId);
  }
  if (SCIENCE_IDS.includes(subjectId as ScienceId)) {
    if (card.subject_id === subjectId) return true;
    if (card.subject_id === 'combined-science') return displayedCardSubject(card, profile) === subjectId;
    return tags.includes(subjectTag(subjectId));
  }
  if (card.subject_id === subjectId) return true;
  return tags.includes(subjectTag(subjectId));
}

/** Active cards for a subject, including Combined Science cards mapped to Biology/Chemistry/Physics. */
export function cardsForSubject(ws: Workspace, subjectId: string, includeDeleted = false): Card[] {
  const profile = ws.profile;
  return ws.cards.filter((c) => (includeDeleted || !c.deleted) && cardMatchesSubject(c, subjectId, profile));
}

// ----------------------------- Placement -----------------------------

function indexSheet(sheet: RagSubjectSeed): { papers: Map<string, string>; topics: Map<string, { paperId: string; title: string }>; subtopics: Map<string, { paperId: string; topicId: string; title: string }> } {
  const papers = new Map<string, string>();
  const topics = new Map<string, { paperId: string; title: string }>();
  const subtopics = new Map<string, { paperId: string; topicId: string; title: string }>();
  for (const paper of sheet.papers || []) {
    papers.set(paper.id, paper.title);
    for (const topic of paper.topics || []) {
      topics.set(topic.id, { paperId: paper.id, title: topic.title });
      for (const sub of topic.subtopics || []) subtopics.set(sub.id, { paperId: paper.id, topicId: topic.id, title: sub.title });
    }
  }
  return { papers, topics, subtopics };
}

/** Exact placement from compact tags, when the card has them. */
function explicitPlacement(card: Card, sheet: RagSubjectSeed): CardPlacement | null {
  const tags = new Set(card.tags || []);
  if (!tags.size) return null;
  const idx = indexSheet(sheet);
  const byPrefix = (kind: 'p' | 't' | 's', entries: Map<string, unknown>): string => {
    const prefix = `k${kind}:`;
    for (const tag of tags) {
      if (!tag.startsWith(prefix)) continue;
      const value = tag.slice(prefix.length);
      for (const id of entries.keys()) {
        if (placementTag(kind, id) === tag || id === value) return id;
      }
    }
    return '';
  };
  const subtopicId = byPrefix('s', idx.subtopics);
  if (subtopicId) {
    const sub = idx.subtopics.get(subtopicId)!;
    return { paperId: sub.paperId, topicId: sub.topicId, subtopicId };
  }
  const topicId = byPrefix('t', idx.topics);
  if (topicId) {
    const topic = idx.topics.get(topicId)!;
    return { paperId: topic.paperId, topicId, subtopicId: '' };
  }
  const paperId = byPrefix('p', idx.papers);
  if (paperId) return { paperId, topicId: '', subtopicId: '' };
  return null;
}

/** Heuristic placement: score the card's words and tags against RAG topic and subtopic titles. */
function heuristicPlacement(card: Card, sheet: RagSubjectSeed): CardPlacement {
  const tagText = (card.tags || [])
    .filter((t) => !isPlacementTag(t) && !t.startsWith('subject-') && !['starter', 'ai-generated', 'combined-science', 'biology', 'chemistry', 'physics', 'imported'].includes(t.toLowerCase()))
    .join(' ')
    .replace(/-/g, ' ');
  const tags = tokenSet(tagText, true);
  const words = tokenSet(`${card.front} ${card.back} ${card.explanation}`, true);
  if (tags.size === 0 && words.size === 0) return { paperId: '', topicId: '', subtopicId: '' };

  let best: { score: number; paperId: string; topicId: string; subtopicId: string } = { score: 0, paperId: '', topicId: '', subtopicId: '' };
  for (const paper of sheet.papers || []) {
    for (const topic of paper.topics || []) {
      const topicTokens = tokenSet(topic.title);
      let topicScore = 0;
      let topicBest = { score: 0, subtopicId: '' };
      for (const sub of topic.subtopics || []) {
        const subTokens = tokenSet(sub.title);
        let score = 0;
        for (const t of subTokens) {
          if (tags.has(t)) score += 4;
          if (words.has(t)) score += 2;
        }
        // Title words shared with a single subtopic row are a little weaker than exact keywords.
        let tagHits = 0;
        for (const t of tags) if (subTokens.has(t)) tagHits += 1;
        let wordHits = 0;
        for (const t of words) if (subTokens.has(t)) wordHits += 1;
        score += tagHits * 2 + wordHits;
        if (score > topicBest.score) topicBest = { score, subtopicId: sub.id };
      }
      let shared = 0;
      for (const t of topicTokens) {
        if (tags.has(t)) shared += 3;
        if (words.has(t)) shared += 1;
      }
      topicScore = topicBest.score + shared;
      if (topicScore > best.score) {
        // A topic-level match needs a reasonable signal; a subtopic hit inside a topic can stand on its own.
        best = {
          score: topicScore,
          paperId: paper.id,
          topicId: topic.id,
          subtopicId: topicBest.score >= 4 ? topicBest.subtopicId : '',
        };
      }
    }
  }
  if (best.score >= 6) {
    return { paperId: best.paperId, topicId: best.topicId, subtopicId: best.subtopicId };
  }
  if (best.score >= 3 && best.topicId) {
    return { paperId: best.paperId, topicId: best.topicId, subtopicId: '' };
  }
  return { paperId: '', topicId: '', subtopicId: '' };
}

/** Put one card into the RAG tree of the given sheets. Uses stored tags first, then matching. */
export function placeCard(card: Card, sheets: RagSubjectSeed[]): CardPlacement {
  for (const sheet of sheets) {
    const explicit = explicitPlacement(card, sheet);
    if (explicit) return explicit;
  }
  let best: CardPlacement = { paperId: '', topicId: '', subtopicId: '' };
  let bestScore = 0;
  for (const sheet of sheets) {
    // Sheet-level explicit check already done; compare heuristic strengths across sheets.
    const candidate = heuristicPlacement(card, sheet);
    let score = 0;
    if (candidate.subtopicId) score = 3;
    else if (candidate.topicId) score = 2;
    else if (candidate.paperId) score = 1;
    if (score > bestScore) {
      bestScore = score;
      best = candidate;
    }
  }
  return best;
}

export function placeCards(cards: Card[], sheets: RagSubjectSeed[]): PlacedCard[] {
  return cards.map((card) => ({ card, place: placeCard(card, sheets) }));
}

/** True when a placed card falls inside the test group. */
export function cardInGroup(place: CardPlacement, group: CardGroupFilter): boolean {
  if (group.subtopicId) return place.subtopicId === group.subtopicId;
  if (group.topicId) {
    if (place.topicId !== group.topicId) return false;
    if (group.other) return !place.subtopicId;
    return true;
  }
  if (group.paperId) {
    if (place.paperId !== group.paperId) return false;
    if (group.other) return !place.topicId;
    return true;
  }
  return !group.other || !place.paperId;
}

/** Placed cards in a group, ordered due first then most recently updated. */
export function cardsInGroup<T extends { card: Card; place: CardPlacement }>(placed: T[], group: CardGroupFilter): T[] {
  const now = Date.now();
  return placed
    .filter((item) => cardInGroup(item.place, group))
    .sort((a, b) => Number(a.card.due_at > now) - Number(b.card.due_at > now) || b.card.updated_at - a.card.updated_at);
}
