// Collapsible sidebars for the whole app shell and the Vault.
//
// The main app shell is rendered by app.ts, which this module does not edit.
// A small MutationObserver adds one accessible toggle to the topbar after each
// render, applies the saved state and keeps it in sync. Vault toggles use
// delegated clicks on `[data-sidebar-toggle]` buttons rendered by views/notes.ts.
// All state lives in localStorage so it survives re-renders and app restarts.

import './styles/ux-sidebars.css';

export const APP_SIDEBAR_KEY = 'keystone.sidebar.app.collapsed';
export const VAULT_SUBJECTS_KEY = 'keystone.vault.subjects.collapsed';
export const VAULT_LIST_KEY = 'keystone.vault.list.collapsed';

function readFlag(key: string): boolean {
  try {
    return localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

function writeFlag(key: string, on: boolean): void {
  try {
    localStorage.setItem(key, on ? '1' : '0');
  } catch {
    /* storage blocked: the sidebar still toggles for this session */
  }
}

const TOGGLE_SVG =
  '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  '<rect x="3" y="4" width="18" height="16" rx="2.5"></rect><path d="M9 4v16"></path>' +
  '<path class="sidebar-toggle-arrow" d="M15.5 9.5 13 12l2.5 2.5"></path></svg>';

function applyAppState(): void {
  const shell = document.querySelector<HTMLElement>('.app-shell:not(.android-shell)');
  if (!shell) return;
  const collapsed = readFlag(APP_SIDEBAR_KEY);
  shell.classList.toggle('is-sidebar-collapsed', collapsed);
  const button = shell.querySelector<HTMLElement>('.topbar > .sidebar-toggle-btn');
  if (!button) return;
  button.setAttribute('aria-expanded', String(!collapsed));
  button.setAttribute('aria-label', collapsed ? 'Show navigation sidebar' : 'Hide navigation sidebar');
  button.title = collapsed ? 'Show sidebar' : 'Hide sidebar';
  button.classList.toggle('is-collapsed', collapsed);
}

function ensureAppToggle(): void {
  const shell = document.querySelector<HTMLElement>('.app-shell:not(.android-shell)');
  if (!shell) return;
  const topbar = shell.querySelector<HTMLElement>(':scope > .main-wrap > .topbar');
  if (!topbar) return;
  let button = topbar.querySelector<HTMLButtonElement>(':scope > .sidebar-toggle-btn');
  if (!button) {
    button = document.createElement('button');
    button.type = 'button';
    button.className = 'sidebar-toggle-btn';
    button.dataset.sidebarAppToggle = 'true';
    button.setAttribute('aria-controls', 'keystone-sidebar');
    button.innerHTML = TOGGLE_SVG;
    topbar.insertBefore(button, topbar.firstChild);
  }
  applyAppState();
}

function applyVaultState(): void {
  const subjectsCollapsed = readFlag(VAULT_SUBJECTS_KEY);
  const listCollapsed = readFlag(VAULT_LIST_KEY);
  document.querySelectorAll<HTMLElement>('.vault-layout').forEach((layout) => {
    // Subject-page notes panes have no toggles of their own; only the full Vault collapses.
    if (layout.classList.contains('is-embedded')) {
      layout.classList.remove('is-subjects-collapsed', 'is-list-collapsed');
      return;
    }
    layout.classList.toggle('is-subjects-collapsed', subjectsCollapsed);
    layout.classList.toggle('is-list-collapsed', listCollapsed);
  });
  document.querySelectorAll<HTMLElement>('[data-sidebar-toggle]').forEach((button) => {
    const panel = button.dataset.sidebarToggle;
    const label = button.dataset.sidebarLabel || (panel === 'vault-subjects' ? 'Subjects' : 'Notes list');
    const collapsed = panel === 'vault-subjects' ? subjectsCollapsed : panel === 'vault-list' ? listCollapsed : false;
    button.setAttribute('aria-expanded', String(!collapsed));
    button.setAttribute('aria-label', `${collapsed ? 'Expand' : 'Collapse'} ${label.toLowerCase()}`);
    button.title = collapsed ? `Expand ${label.toLowerCase()}` : `Collapse ${label.toLowerCase()}`;
    button.classList.toggle('is-collapsed', collapsed);
  });
}

/** Tuck the notes list away (for example after a student opens a note in the Vault). */
export function collapseVaultList(): void {
  writeFlag(VAULT_LIST_KEY, true);
  applyVaultState();
}

function onClick(event: MouseEvent): void {
  const target = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-sidebar-app-toggle], [data-sidebar-toggle]') : null;
  if (!target) return;
  if (target.dataset.sidebarAppToggle) {
    const next = !readFlag(APP_SIDEBAR_KEY);
    writeFlag(APP_SIDEBAR_KEY, next);
    applyAppState();
    return;
  }
  const panel = target.dataset.sidebarToggle;
  if (panel === 'vault-subjects') writeFlag(VAULT_SUBJECTS_KEY, !readFlag(VAULT_SUBJECTS_KEY));
  else if (panel === 'vault-list') writeFlag(VAULT_LIST_KEY, !readFlag(VAULT_LIST_KEY));
  else return;
  applyVaultState();
}

let scheduled = false;

function syncAll(): void {
  scheduled = false;
  ensureAppToggle();
  applyVaultState();
}

function scheduleSync(): void {
  if (scheduled) return;
  scheduled = true;
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(syncAll);
  else setTimeout(syncAll, 0);
}

let started = false;

function start(): void {
  if (started || typeof document === 'undefined') return;
  started = true;
  document.addEventListener('click', onClick);
  // Re-apply after every app render (the root innerHTML is replaced on navigation).
  const observer = new MutationObserver(scheduleSync);
  if (document.body) observer.observe(document.body, { childList: true, subtree: true });
  syncAll();
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
else start();
