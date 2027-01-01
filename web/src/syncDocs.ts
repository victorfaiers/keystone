// Synced documents bridge.
//
// Calendars, the revision plan, preferences and exam-practice data live in the Rust
// workspace as `doc` records. Each record carries a hybrid logical clock revision, so
// server sync and handoff files merge them with the same newest-wins rules
// as cards and notes. LocalStorage stays as an offline mirror and as the migration
// source for data saved by older versions.
//
// Lists (mistakes, history, mocks, custom papers…) are stored one document per item.
// Two devices that add, edit or delete different items while offline therefore keep
// both sets of changes instead of overwriting the whole list.

import { command } from './core';
import type { SyncedDoc } from './types';

type StoreKind = { name: string; collection: boolean };

const STORE_KINDS: Record<string, StoreKind> = {
  'keystone.papers.v1': { name: 'results', collection: false },
  'keystone.papers.attempt.v1': { name: 'attempt', collection: false },
  'keystone.papers.history.v1': { name: 'history', collection: true },
  'keystone.papers.custom.v1': { name: 'custom', collection: true },
  'keystone.papers.mistakes.v1': { name: 'mistakes', collection: true },
  'keystone.papers.mocks.v1': { name: 'mocks', collection: true },
  'keystone.papers.examplan.v1': { name: 'examplan', collection: true },
  'keystone.papers.cover.v1': { name: 'cover', collection: true },
  'keystone.ui.prefs.v1': { name: 'prefs', collection: false },
  'keystone.ui.notices.v1': { name: 'notices', collection: false },
  'keystone.targets.v1': { name: 'targets', collection: false },
  'keystone.pastpapers.v1': { name: 'pastpapers', collection: true },
};

/** Newest-first fields for list documents. */
const SORT_FIELDS: Record<string, { field: string; dir: 1 | -1 }> = {
  history: { field: 'at', dir: -1 },
  mistakes: { field: 'createdAt', dir: -1 },
  cover: { field: 'at', dir: -1 },
  mocks: { field: 'createdAt', dir: -1 },
  custom: { field: 'createdAt', dir: -1 },
  examplan: { field: 'date', dir: 1 },
  pastpapers: { field: 'updatedAt', dir: -1 },
};

let cache: Map<string, SyncedDoc> | null = null;
let version = 0;
let listener: (() => void) | null = null;
let mute = 0;

/** Called by the app so a document edit schedules a cloud sync. */
export function setDocListener(cb: (() => void) | null): void {
  listener = cb;
}

/** Forget the cached documents. Call after any engine merge, import or sync. */
export function invalidateDocs(): void {
  cache = null;
  version += 1;
}

/** Changes whenever documents were written or merged, so views can drop their caches. */
export function docVersion(): number {
  return version;
}

function notify(): void {
  if (mute > 0) return;
  try {
    listener?.();
  } catch {
    /* a listener failure must never lose the saved data */
  }
}

function loadAll(): Map<string, SyncedDoc> | null {
  if (cache) return cache;
  try {
    const res = command<{ docs: SyncedDoc[] }>('docs_list');
    const map = new Map<string, SyncedDoc>();
    for (const doc of res.data.docs || []) map.set(doc.id, doc);
    cache = map;
    return map;
  } catch {
    // Engine not ready yet (early boot): callers fall back to the local mirror.
    return null;
  }
}

/** Active (not deleted) document data, or null. */
export function getDoc<T = unknown>(id: string): T | null {
  const doc = loadAll()?.get(id);
  return doc && !doc.deleted ? (doc.data as T) : null;
}

/** True when any record exists for this id, including a delete tombstone. */
export function hasDocRecord(id: string): boolean {
  return Boolean(loadAll()?.has(id));
}

/** All records (including tombstones) whose id starts with `prefix`. */
export function docsWithPrefix(prefix: string): SyncedDoc[] {
  const all = loadAll();
  if (!all) return [];
  const out: SyncedDoc[] = [];
  for (const doc of all.values()) {
    if (doc.id.startsWith(prefix)) out.push(doc);
  }
  return out;
}

/** Save one document. Returns false when the engine is not ready (local mirror still holds it). */
export function putDoc(id: string, kind: string, data: unknown, opts: { notify?: boolean } = {}): boolean {
  try {
    command('doc_set', { id, kind, data });
    cache = null;
    version += 1;
    if (opts.notify !== false) notify();
    return true;
  } catch (error) {
    console.warn('Could not store synced document', id, error);
    return false;
  }
}

/** Delete one document with a tombstone so older devices cannot bring it back. */
export function deleteDoc(id: string, opts: { notify?: boolean } = {}): boolean {
  try {
    command('doc_delete', { id });
    cache = null;
    version += 1;
    if (opts.notify !== false) notify();
    return true;
  } catch (error) {
    console.warn('Could not delete synced document', id, error);
    return false;
  }
}

/** Run several document writes and notify once at the end. */
export function batchDocs(fn: () => void): void {
  mute += 1;
  try {
    fn();
  } finally {
    mute -= 1;
  }
  notify();
}

// ----------------------------- keyed stores -----------------------------

function safeKey(raw: string): string {
  let out = '';
  for (const ch of raw) {
    if (/[A-Za-z0-9_-]/.test(ch)) {
      out += ch;
    } else {
      for (const byte of new TextEncoder().encode(ch)) {
        out += `_${byte.toString(16).padStart(2, '0')}`;
      }
    }
  }
  return out.slice(0, 100);
}

function storeBase(kind: StoreKind): string {
  return `store.${kind.name}`;
}

function itemId(kind: StoreKind, itemIdValue: string): string {
  return `${storeBase(kind)}:${safeKey(itemIdValue)}`;
}

export function isSyncedStoreKey(key: string): boolean {
  return key in STORE_KINDS;
}

function sortItems(name: string, items: unknown[]): unknown[] {
  const spec = SORT_FIELDS[name];
  if (!spec) return items;
  const score = (item: unknown): string | number => {
    const value = item && typeof item === 'object' ? (item as Record<string, unknown>)[spec.field] : undefined;
    if (typeof value === 'number') return value;
    return typeof value === 'string' ? value : '';
  };
  return [...items].sort((a, b) => {
    const av = score(a);
    const bv = score(b);
    if (av === bv) return 0;
    return (av < bv ? -1 : 1) * spec.dir;
  });
}

export interface SyncedRead {
  /** True when the documents hold the answer (even an empty one). */
  found: boolean;
  value: unknown;
}

/**
 * Read a keyed store from synced documents. The local mirror is migrated into documents
 * the first time a key is seen, so existing timetables, revision plans and practice
 * history upload on the next sync. `legacy` is undefined when the mirror has no value.
 */
export function readSyncedStore(key: string, legacy: unknown): SyncedRead {
  const kind = STORE_KINDS[key];
  if (!kind) return { found: false, value: undefined };
  const all = loadAll();
  if (!all) return { found: false, value: undefined };
  const base = storeBase(kind);

  if (!kind.collection) {
    const doc = all.get(base);
    if (doc) return { found: true, value: doc.deleted ? null : doc.data };
    if (legacy === undefined || legacy === null) return { found: false, value: undefined };
    putDoc(base, 'store-value', legacy);
    return { found: true, value: legacy };
  }

  const records: SyncedDoc[] = [];
  for (const doc of all.values()) {
    if (doc.id === base || doc.id.startsWith(`${base}:`)) records.push(doc);
  }
  if (records.length > 0) {
    const items = records.filter((d) => !d.deleted).map((d) => d.data);
    return { found: true, value: sortItems(kind.name, items) };
  }
  if (!Array.isArray(legacy)) return { found: false, value: undefined };
  // First run on this device with older local data: move every item into its own document.
  batchDocs(() => {
    for (let i = 0; i < legacy.length; i += 1) {
      const item = legacy[i] as Record<string, unknown> | null;
      const id = item && typeof item.id === 'string' ? item.id : '';
      if (!id) continue;
      putDoc(itemId(kind, id), 'store-item', item, { notify: false });
    }
  });
  return { found: true, value: sortItems(kind.name, legacy) };
}

/** Write a keyed store: one document per list item, or one document for a single value. */
export function writeSyncedStore(key: string, value: unknown): boolean {
  const kind = STORE_KINDS[key];
  if (!kind) return false;
  const all = loadAll();
  if (!all) return false;
  const base = storeBase(kind);
  if (!kind.collection) {
    const existing = all.get(base);
    if (existing && !existing.deleted && JSON.stringify(existing.data) === JSON.stringify(value)) return true;
    if (existing && existing.deleted && (value === null || value === undefined)) return true;
    if (value === null || value === undefined) deleteDoc(base);
    else putDoc(base, 'store-value', value);
    return true;
  }
  if (!Array.isArray(value)) return false;
  const existing = new Map<string, SyncedDoc>();
  for (const doc of all.values()) {
    if (!doc.deleted && doc.id.startsWith(`${base}:`)) existing.set(doc.id, doc);
  }
  const seen = new Set<string>();
  batchDocs(() => {
    for (const item of value) {
      const raw = item && typeof item === 'object' ? (item as Record<string, unknown>) : null;
      const id = raw && typeof raw.id === 'string' ? raw.id : '';
      if (!id) continue;
      const docId = itemId(kind, id);
      seen.add(docId);
      const current = existing.get(docId);
      if (current && JSON.stringify(current.data) === JSON.stringify(item)) continue;
      putDoc(docId, 'store-item', item, { notify: false });
    }
    for (const docId of existing.keys()) {
      if (seen.has(docId)) continue;
      deleteDoc(docId, { notify: false });
    }
  });
  return true;
}

/** Remove a keyed store: tombstones for single values, deletes for every active list item. */
export function removeSyncedStore(key: string): void {
  const kind = STORE_KINDS[key];
  if (!kind) return;
  const all = loadAll();
  if (!all) return;
  const base = storeBase(kind);
  batchDocs(() => {
    if (!kind.collection) {
      deleteDoc(base, { notify: false });
      return;
    }
    for (const doc of all.values()) {
      if (!doc.deleted && doc.id.startsWith(`${base}:`)) deleteDoc(doc.id, { notify: false });
    }
  });
}

/** Copy the synced value into the local mirror so backups and early boot can read it. */
export function mirrorStore(key: string, value: unknown): void {
  try {
    if (value === null || value === undefined) {
      if (localStorage.getItem(key) !== null) localStorage.removeItem(key);
      return;
    }
    const next = JSON.stringify(value);
    if (localStorage.getItem(key) !== next) localStorage.setItem(key, next);
  } catch {
    /* storage may be unavailable: documents still hold the data */
  }
}
