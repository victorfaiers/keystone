import { strToU8, zipSync } from 'fflate';
import { command, previewVaultPlan, replaceEngineFromJson, stateJson } from './core';
import type { VaultFile, VaultPlan, Workspace } from './types';
import { downloadFile, plural, todayKey } from './ui';

/** Minimal File System Access API shapes (not yet in TypeScript's DOM lib). */
interface FsWritable {
  write(data: string): Promise<void>;
  close(): Promise<void>;
}
interface FsFileHandle {
  getFile(): Promise<File>;
  createWritable(): Promise<FsWritable>;
}
interface FsPermissionHandle {
  queryPermission?(descriptor: { mode: 'read' | 'readwrite' }): Promise<'granted' | 'prompt' | 'denied'>;
  requestPermission?(descriptor: { mode: 'read' | 'readwrite' }): Promise<'granted' | 'prompt' | 'denied'>;
}
interface FsDirHandle extends FsPermissionHandle {
  name: string;
  values(): AsyncIterable<{ kind: 'file' | 'directory'; name: string } & FsDirHandle & FsFileHandle>;
  getDirectoryHandle(name: string, options?: { create?: boolean }): Promise<FsDirHandle>;
  getFileHandle(name: string, options?: { create?: boolean }): Promise<FsFileHandle>;
  removeEntry(name: string, options?: { recursive?: boolean }): Promise<void>;
}

export type VaultMode = 'browser' | 'native';

export interface VaultMeta {
  mode: VaultMode | null;
  name: string;
  lastSyncAt: number;
  nativePath?: string;
}

export interface VaultInfo {
  mode: VaultMode | null;
  name: string;
  lastSyncAt: number;
  connected: boolean;
  needsPermission: boolean;
}

export interface VaultSyncResult {
  name: string;
  plan: VaultPlan;
}

export type BrowserVaultRestore = VaultSyncResult | { needsPermission: true; name: string } | null;

const VAULT_META_KEY = 'keystone.vault.v1';
const VAULT_DB = 'keystone-vault';
const VAULT_STORE = 'handles';
const VAULT_HANDLE_KEY = 'browser-root';

let vaultHandle: FsDirHandle | null = null;
let vaultNeedsPermission = false;

export function isTauri(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

/** True inside the Android/iOS Tauri shell. */
export function isMobileShell(): boolean {
  return typeof window !== 'undefined' && (window as unknown as { __KEYSTONE_MOBILE__?: boolean }).__KEYSTONE_MOBILE__ === true;
}

/** True on a phone or tablet where tapping is the main way to use the screen. */
export function isTouchUI(): boolean {
  if (typeof window === 'undefined') return false;
  if (isMobileShell()) return true;
  try {
    return Boolean(window.matchMedia?.('(pointer: coarse)').matches) && !window.matchMedia?.('(any-pointer: fine)').matches;
  } catch {
    return false;
  }
}

/** True when Keystone is shown inside an embedded preview iframe, where folder pickers are blocked. */
export function vaultEmbedded(): boolean {
  try {
    return typeof window !== 'undefined' && window.self !== window.top;
  } catch {
    return true;
  }
}

export function hasBrowserVault(): boolean {
  return vaultHandle !== null;
}

export function browserVaultName(): string {
  return vaultHandle?.name || '';
}

export function browserVaultNeedsPermission(): boolean {
  return vaultNeedsPermission;
}

export function browserCanPickFolder(): boolean {
  return typeof (window as unknown as { showDirectoryPicker?: unknown }).showDirectoryPicker === 'function';
}

function readVaultMeta(): VaultMeta {
  try {
    const raw = localStorage.getItem(VAULT_META_KEY);
    if (!raw) return { mode: null, name: '', lastSyncAt: 0 };
    const parsed = JSON.parse(raw) as Partial<VaultMeta>;
    return {
      mode: parsed.mode === 'browser' || parsed.mode === 'native' ? parsed.mode : null,
      name: typeof parsed.name === 'string' ? parsed.name : '',
      lastSyncAt: typeof parsed.lastSyncAt === 'number' ? parsed.lastSyncAt : 0,
      nativePath: typeof parsed.nativePath === 'string' && parsed.nativePath ? parsed.nativePath : undefined,
    };
  } catch {
    return { mode: null, name: '', lastSyncAt: 0 };
  }
}

function writeVaultMeta(meta: VaultMeta): void {
  try {
    localStorage.setItem(VAULT_META_KEY, JSON.stringify(meta));
  } catch {
    /* storage may be unavailable in private mode */
  }
}

function openVaultDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const request = indexedDB.open(VAULT_DB, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(VAULT_STORE)) db.createObjectStore(VAULT_STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Could not open vault storage.'));
  });
}

async function idbGetHandle(): Promise<FsDirHandle | null> {
  try {
    const db = await openVaultDb();
    try {
      return await new Promise<FsDirHandle | null>((resolve) => {
        const tx = db.transaction(VAULT_STORE, 'readonly');
        const req = tx.objectStore(VAULT_STORE).get(VAULT_HANDLE_KEY);
        req.onsuccess = () => resolve((req.result as FsDirHandle | undefined) || null);
        req.onerror = () => resolve(null);
      });
    } finally {
      db.close();
    }
  } catch {
    return null;
  }
}

async function idbPutHandle(handle: FsDirHandle | null): Promise<void> {
  try {
    const db = await openVaultDb();
    try {
      await new Promise<void>((resolve) => {
        const tx = db.transaction(VAULT_STORE, 'readwrite');
        const store = tx.objectStore(VAULT_STORE);
        if (handle) store.put(handle, VAULT_HANDLE_KEY);
        else store.delete(VAULT_HANDLE_KEY);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
        tx.onabort = () => resolve();
      });
    } finally {
      db.close();
    }
  } catch {
    /* the folder still works for this session even if it cannot be remembered */
  }
}

/** What the vault panel should show right now. */
export function getVaultInfo(): VaultInfo {
  const meta = readVaultMeta();
  const native = isTauri() && !isMobileShell();
  if (native) {
    if (meta.mode === 'native' && meta.nativePath) {
      return {
        mode: 'native',
        name: meta.name || nativePathName(meta.nativePath),
        lastSyncAt: meta.lastSyncAt,
        connected: true,
        needsPermission: false,
      };
    }
    return { mode: null, name: '', lastSyncAt: 0, connected: false, needsPermission: false };
  }
  if (meta.mode === 'browser') {
    // Before the remembered handle is loaded (just after a reload) the mode is still known.
    return {
      mode: 'browser',
      name: vaultHandle?.name || meta.name || 'Obsidian vault',
      lastSyncAt: meta.lastSyncAt,
      connected: vaultHandle !== null,
      needsPermission: vaultHandle !== null && vaultNeedsPermission,
    };
  }
  return { mode: null, name: '', lastSyncAt: 0, connected: false, needsPermission: false };
}

function shouldSkipName(name: string): boolean {
  return name.startsWith('.') || name === 'node_modules' || name === 'target';
}

async function readDirectory(handle: FsDirHandle, prefix = ''): Promise<VaultFile[]> {
  const files: VaultFile[] = [];
  for await (const entry of handle.values()) {
    if (shouldSkipName(entry.name)) continue;
    const path = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.kind === 'directory') {
      files.push(...(await readDirectory(entry as unknown as FsDirHandle, path)));
    } else if (entry.kind === 'file' && entry.name.toLowerCase().endsWith('.md')) {
      const file = await (entry as unknown as FsFileHandle).getFile();
      files.push({ path, content: await file.text(), mtime_ms: file.lastModified });
    }
  }
  return files;
}

async function ensureDirectory(root: FsDirHandle, parts: string[]): Promise<FsDirHandle> {
  let dir = root;
  for (const part of parts) {
    if (!part || part === '.' || part === '..') throw new Error('Unsafe path in vault plan.');
    dir = await dir.getDirectoryHandle(part, { create: true });
  }
  return dir;
}

async function writeVaultFile(root: FsDirHandle, path: string, content: string): Promise<void> {
  const parts = path.split('/').filter(Boolean);
  const name = parts.pop();
  if (!name) throw new Error('Empty path in vault plan.');
  const dir = await ensureDirectory(root, parts);
  const handle = await dir.getFileHandle(name, { create: true });
  const writable = await handle.createWritable();
  await writable.write(content);
  await writable.close();
}

async function removeVaultFile(root: FsDirHandle, path: string): Promise<void> {
  const parts = path.split('/').filter(Boolean);
  const name = parts.pop();
  if (!name) return;
  try {
    let dir = root;
    for (const part of parts) dir = await dir.getDirectoryHandle(part);
    await dir.removeEntry(name);
  } catch {
    /* already gone: removal is idempotent */
  }
}

async function readVaultFile(root: FsDirHandle, path: string): Promise<string | null> {
  const parts = path.split('/').filter(Boolean);
  const name = parts.pop();
  if (!name) return null;
  try {
    let dir = root;
    for (const part of parts) dir = await dir.getDirectoryHandle(part);
    const handle = await dir.getFileHandle(name);
    return await (await handle.getFile()).text();
  } catch {
    return null;
  }
}

/** Keep a copy of a file that sync is about to remove in the hidden `.keystone-trash` folder. */
async function backupRemovedFile(root: FsDirHandle, path: string, stamp: string): Promise<void> {
  const safe = path.split('/').filter((p) => p && p !== '.' && p !== '..').join('/');
  if (!safe) return;
  const content = await readVaultFile(root, path);
  if (content === null) return;
  await writeVaultFile(root, `.keystone-trash/${stamp}/${safe}`, content);
}

async function applyPlanToHandle(handle: FsDirHandle, plan: VaultPlan): Promise<void> {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  for (const path of plan.remove_paths) {
    try {
      await backupRemovedFile(handle, path, stamp);
    } catch {
      // If a backup cannot be written, stop before deleting anything.
      throw new Error(`Could not back up ${path} before removing it. Nothing was deleted.`);
    }
    await removeVaultFile(handle, path);
  }
  for (const write of plan.writes) await writeVaultFile(handle, write.path, write.content);
}

async function ensurePermission(handle: FsDirHandle, request: boolean): Promise<boolean> {
  const query = handle.queryPermission;
  if (typeof query !== 'function') return true;
  let state: 'granted' | 'prompt' | 'denied';
  try {
    state = await query.call(handle, { mode: 'readwrite' });
  } catch {
    return false;
  }
  if (state === 'granted') return true;
  if (!request) return false;
  const ask = handle.requestPermission;
  if (typeof ask !== 'function') return false;
  try {
    state = await ask.call(handle, { mode: 'readwrite' });
  } catch {
    return false;
  }
  return state === 'granted';
}

function friendlyPickerError(error: unknown): Error {
  const name = (error as { name?: string })?.name;
  if (name === 'AbortError') return new Error('No folder was chosen.');
  if (name === 'SecurityError' || name === 'NotAllowedError') {
    return new Error('Folder access was blocked here. Open Keystone in its own browser tab (not inside an embedded preview), use Chrome or Edge, or use Import / Export below.');
  }
  return new Error(error instanceof Error ? error.message : 'Could not open that folder.');
}

async function runBrowserSync(handle: FsDirHandle): Promise<VaultSyncResult> {
  const files = await readDirectory(handle);
  const response = command<{ plan: VaultPlan }>('plan_vault_sync', { files });
  const plan = response.data.plan;
  await applyPlanToHandle(handle, plan);
  vaultHandle = handle;
  vaultNeedsPermission = false;
  const name = handle.name || readVaultMeta().name || 'Obsidian vault';
  writeVaultMeta({ mode: 'browser', name, lastSyncAt: Date.now() });
  return { name, plan };
}

/** Pick a folder in the browser (Chrome/Edge) and run a two-way sync. Remembers the folder for later. */
export async function connectBrowserVault(): Promise<VaultSyncResult | null> {
  const picker = (window as unknown as {
    showDirectoryPicker?: (options?: { mode?: string; id?: string }) => Promise<FsDirHandle>;
  }).showDirectoryPicker;
  if (!picker) {
    throw new Error('This browser cannot open folders for two-way sync. Use Chrome or Edge, the desktop app, or Import / Export below.');
  }
  let handle: FsDirHandle;
  try {
    handle = await picker({ mode: 'readwrite', id: 'keystone-obsidian-vault' });
  } catch (error) {
    if ((error as { name?: string })?.name === 'AbortError') return null;
    throw friendlyPickerError(error);
  }
  const res = await runBrowserSync(handle);
  await idbPutHandle(handle);
  return res;
}

/** Re-run two-way sync on the remembered browser folder, asking for permission again if needed. */
export async function syncBrowserVault(): Promise<VaultSyncResult | null> {
  if (!vaultHandle) vaultHandle = await idbGetHandle();
  const handle = vaultHandle;
  if (!handle) return null;
  const allowed = await ensurePermission(handle, true);
  if (!allowed) {
    vaultNeedsPermission = true;
    throw new Error('Keystone needs permission to read and write the vault folder. Allow access, or choose the folder again.');
  }
  return runBrowserSync(handle);
}

/**
 * Quiet version used when Keystone opens or the tab becomes visible again.
 * Never shows a permission prompt: reports `needsPermission` instead so the panel can ask on a click.
 */
export async function restoreBrowserVault(): Promise<BrowserVaultRestore> {
  if (!vaultHandle) vaultHandle = await idbGetHandle();
  const handle = vaultHandle;
  if (!handle) {
    const meta = readVaultMeta();
    if (meta.mode === 'browser') writeVaultMeta({ mode: null, name: '', lastSyncAt: 0 });
    vaultNeedsPermission = false;
    return null;
  }
  const allowed = await ensurePermission(handle, false);
  if (!allowed) {
    vaultNeedsPermission = true;
    return { needsPermission: true, name: handle.name || 'Obsidian vault' };
  }
  return runBrowserSync(handle);
}

/** Preview what the next browser-folder sync would change, without writing any files. */
export async function previewBrowserVault(): Promise<VaultSyncResult | null> {
  if (!vaultHandle) vaultHandle = await idbGetHandle();
  const handle = vaultHandle;
  if (!handle) throw new Error('Choose a vault folder first.');
  const allowed = await ensurePermission(handle, false);
  if (!allowed) {
    vaultNeedsPermission = true;
    throw new Error('Keystone needs permission to read the vault folder. Press Sync folder now to allow access.');
  }
  const files = await readDirectory(handle);
  const plan = previewVaultPlan(files);
  return { name: handle.name || readVaultMeta().name || 'Obsidian vault', plan };
}

/** Preview the next desktop-folder sync without writing any files. */
export async function previewNativeVault(): Promise<VaultSyncResult> {
  const meta = readVaultMeta();
  if (meta.mode !== 'native' || !meta.nativePath) throw new Error('Choose a vault folder first.');
  const { invoke } = await import('@tauri-apps/api/core');
  const result = await invoke<{ plan: VaultPlan }>('preview_vault_folder', { path: meta.nativePath, stateJson: stateJson() });
  return { name: nativePathName(meta.nativePath), plan: result.plan };
}

/** Disconnect the remembered browser or desktop vault folder. Files on disk are left alone. */
export async function forgetVault(): Promise<void> {
  vaultHandle = null;
  vaultNeedsPermission = false;
  await idbPutHandle(null);
  writeVaultMeta({ mode: null, name: '', lastSyncAt: 0 });
}

function nativePathName(path: string): string {
  return path.split(/[\\/]/).filter(Boolean).pop() || path;
}

async function invokeNativeVault(path: string): Promise<VaultSyncResult> {
  const { invoke } = await import('@tauri-apps/api/core');
  const result = await invoke<{ plan: VaultPlan; state: Workspace }>('sync_vault_folder', {
    path,
    stateJson: stateJson(),
  });
  replaceEngineFromJson(JSON.stringify(result.state));
  return { name: nativePathName(path), plan: result.plan };
}

/** Desktop (Tauri): choose a folder and run a two-way sync through the Rust command. */
export async function connectNativeVault(): Promise<VaultSyncResult | null> {
  const { open } = await import('@tauri-apps/plugin-dialog');
  const selected = await open({ directory: true, multiple: false, title: 'Choose your Obsidian vault folder' });
  if (!selected || typeof selected !== 'string') return null;
  const res = await invokeNativeVault(selected);
  vaultHandle = null;
  vaultNeedsPermission = false;
  await idbPutHandle(null);
  writeVaultMeta({ mode: 'native', name: res.name, nativePath: selected, lastSyncAt: Date.now() });
  return res;
}

/** Desktop (Tauri): sync the remembered folder, or ask for one the first time. */
export async function syncNativeVault(): Promise<VaultSyncResult | null> {
  const meta = readVaultMeta();
  if (meta.mode !== 'native' || !meta.nativePath) return connectNativeVault();
  let res: VaultSyncResult;
  try {
    res = await invokeNativeVault(meta.nativePath);
  } catch (error) {
    const raw = error instanceof Error ? error.message : String(error ?? '');
    if (/not found|No such file|does not exist/i.test(raw)) {
      throw new Error(`The saved vault folder could not be found (${meta.nativePath}). Choose the folder again or disconnect.`);
    }
    throw error instanceof Error ? error : new Error(raw || 'Vault sync failed.');
  }
  writeVaultMeta({ mode: 'native', name: res.name, nativePath: meta.nativePath, lastSyncAt: Date.now() });
  return res;
}

export function vaultResultMessage(plan: VaultPlan, name: string): string {
  const parts: string[] = [];
  if (plan.imported.length) parts.push(`${plural(plan.imported.length, 'note')} imported from the vault`);
  if (plan.exported.length) parts.push(`${plural(plan.exported.length, 'note')} written to the vault`);
  if (plan.remove_paths.length) parts.push(`${plural(plan.remove_paths.length, 'file')} removed`);
  const tail = parts.length ? ` · ${plan.unchanged} already in sync` : `already in sync (${plural(plan.unchanged, 'note')})`;
  return `“${name}” ${parts.length ? parts.join(', ') + tail : tail}.`;
}

/** Read Markdown files chosen with an <input type="file">. */
export async function readPickedMarkdown(files: FileList | File[]): Promise<VaultFile[]> {
  const out: VaultFile[] = [];
  for (const file of Array.from(files)) {
    if (!file.name.toLowerCase().endsWith('.md')) continue;
    const relative = (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name;
    const cleanPath = relative.split('/').filter((p) => p && !shouldSkipName(p)).join('/');
    if (!cleanPath) continue;
    out.push({ path: cleanPath, content: await file.text(), mtime_ms: file.lastModified });
  }
  return out;
}

/** Import picked .md files into the workspace (one-way; the browser cannot write back to picked files). */
export function importVaultFiles(files: VaultFile[]): VaultPlan {
  const response = command<{ plan: VaultPlan }>('plan_vault_sync', { files });
  return response.data.plan;
}

/** Build a zip of every active note as Obsidian Markdown. */
export function exportVaultZip(): number {
  const response = command<{ plan: VaultPlan }>('plan_vault_sync', { files: [] });
  const writes = response.data.plan.writes;
  const tree: Record<string, Uint8Array> = {};
  for (const write of writes) tree[write.path] = strToU8(write.content);
  const zipped = zipSync(tree, { level: 6 });
  downloadFile(`keystone-obsidian-vault-${todayKey()}.zip`, zipped.buffer as ArrayBuffer, 'application/zip');
  return writes.length;
}
