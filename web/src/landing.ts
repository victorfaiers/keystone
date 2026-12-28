// Public welcome page for Keystone: download cards, account sign-in/register
// and the signed-in state. The web app itself lives at /app/.

import '@fontsource-variable/fraunces/index.css';
import '@fontsource-variable/fraunces/wght-italic.css';
import '@fontsource-variable/manrope/index.css';
import './styles/landing.css';

interface DownloadItem {
  kind: string;
  name: string;
  url: string;
  size: number;
  updated: number;
  version?: string;
  built?: number;
}

interface DownloadsPayload {
  items?: DownloadItem[];
  version?: string;
  releasesUrl?: string;
}

interface AccountPayload {
  authenticated?: boolean;
  user?: { id: string; name: string; email: string };
  code?: string;
}

type AuthMode = 'login' | 'register';

const ICON = {
  download: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m0 0 4-4m-4 4-4-4M5 21h14"/></svg>',
  arrow: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6"/></svg>',
  phone: '<svg viewBox="0 0 24 24"><rect x="7" y="2.5" width="10" height="19" rx="2.4"/><path d="M10.5 18.5h3"/></svg>',
  monitor: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/></svg>',
  globe: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18"/></svg>',
};

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '';
  const mb = bytes / (1024 * 1024);
  if (mb >= 1) return `${mb.toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function formatDate(ms: number): string {
  if (!ms) return '';
  try {
    return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(ms));
  } catch {
    return '';
  }
}

function formatDateTime(ms: number): string {
  if (!ms) return '';
  try {
    return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(ms));
  } catch {
    return formatDate(ms);
  }
}

function detectPlatform(): 'android' | 'windows' | 'web' {
  const ua = navigator.userAgent || '';
  if (/android/i.test(ua)) return 'android';
  if (/windows/i.test(ua)) return 'windows';
  if (/iphone|ipad|ipod/i.test(ua)) return 'web';
  return 'web';
}

// ----------------------------- downloads -----------------------------

function downloadCard(kind: 'android' | 'windows', item: DownloadItem | undefined, recommended: boolean, releasesUrl: string): string {
  const title = kind === 'android' ? 'Android' : 'Windows';
  const icon = kind === 'android' ? ICON.phone : ICON.monitor;
  const badge = kind === 'android' ? 'APK · Android 7+' : 'Windows 10 / 11';
  const rec = recommended ? '<span class="dl-rec">Recommended for this device</span>' : '';
  if (item) {
    const built = item.built || item.updated;
    const meta = [
      item.version ? `Version ${item.version}` : '',
      formatBytes(item.size),
      built ? `Made ${formatDateTime(built)}` : '',
    ].filter(Boolean).join(' · ');
    return `<article class="dl-card dl-card-live${recommended ? ' is-rec' : ''}">
      <div class="dl-icon" aria-hidden="true">${icon}</div>
      <div class="dl-head"><h3>${title}</h3><span class="dl-badge">${badge}</span></div>
      ${rec}
      <p class="dl-file" title="${escapeHtml(item.name)}">${escapeHtml(item.name)}</p>
      <p class="dl-meta">${escapeHtml(meta || 'Latest build')}</p>
      <a class="dl-btn" href="${escapeHtml(item.url)}"${item.url.startsWith('/') ? ' download' : ' target="_blank" rel="noopener"'}>${ICON.download} Download for ${title}</a>
      <p class="dl-help">${kind === 'android'
        ? 'Open the file on your phone and allow “install unknown apps” for your browser if asked.'
        : 'Run the installer, then sign in with your Keystone account.'}</p>
    </article>`;
  }
  const help = kind === 'windows'
    ? 'The Windows installer is not available right now. Use the web app, or check GitHub Releases for all versions.'
    : 'The Android app is not available right now. You can still use the web app on your phone.';
  return `<article class="dl-card dl-card-empty${recommended ? ' is-rec' : ''}">
    <div class="dl-icon" aria-hidden="true">${icon}</div>
    <div class="dl-head"><h3>${title}</h3><span class="dl-badge">${badge}</span></div>
    ${rec}
    <p class="dl-file">No download found</p>
    <p class="dl-help">${escapeHtml(help)}</p>
    <div class="dl-row">
      <a class="dl-btn dl-btn-ghost" href="/app/">Use the web app ${ICON.arrow}</a>
      ${releasesUrl ? `<a class="dl-link" href="${escapeHtml(releasesUrl)}" target="_blank" rel="noopener">GitHub Releases ${ICON.arrow}</a>` : ''}
    </div>
  </article>`;
}

function webCard(recommended: boolean, version = ''): string {
  const rec = recommended ? '<span class="dl-rec">Recommended for this device</span>' : '';
  return `<article class="dl-card dl-card-live${recommended ? ' is-rec' : ''}">
    <div class="dl-icon" aria-hidden="true">${ICON.globe}</div>
    <div class="dl-head"><h3>Web app</h3><span class="dl-badge">No install</span></div>
    ${rec}
    <p class="dl-file">keystone · on this website</p>
    <p class="dl-meta">${version ? `Version ${escapeHtml(version)} · ` : ''}Works on school PCs, Windows, Mac, iPad and Android browsers</p>
    <a class="dl-btn" href="/app/">Already have an account? Log in ${ICON.arrow}</a>
    <p class="dl-help">No account? <a class="auth-link" href="/app/?guest=1&sync=1">Sync without an account</a> with one code on all your devices, or work on this device only. You can install it from the browser menu too.</p>
  </article>`;
}

function renderDownloads(items: DownloadItem[], releasesUrl: string, version = ''): void {
  const versionEl = document.getElementById('site-version');
  if (versionEl && version) versionEl.textContent = `Keystone v${version}`;
  const grid = document.getElementById('download-grid');
  if (!grid) return;
  const android = items.find((i) => i.kind === 'android');
  const windows = items.find((i) => i.kind === 'windows');
  const platform = detectPlatform();
  grid.innerHTML = [
    downloadCard('android', android, platform === 'android', releasesUrl),
    downloadCard('windows', windows, platform === 'windows', releasesUrl),
    webCard(platform === 'web', version),
  ].join('');

  const wrap = document.getElementById('releases-wrap');
  if (wrap && releasesUrl) {
    wrap.hidden = false;
    wrap.innerHTML = `All versions: <a href="${escapeHtml(releasesUrl)}" target="_blank" rel="noopener">GitHub Releases</a>.`;
  }
  const note = document.getElementById('download-note');
  if (note && platform === 'android' && android) {
    note.classList.add('is-android');
  }
}

async function loadDownloads(): Promise<void> {
  try {
    const res = await fetch('/api/downloads', { cache: 'no-store' });
    if (!res.ok) throw new Error(`Downloads returned ${res.status}`);
    const data = (await res.json()) as DownloadsPayload;
    renderDownloads(Array.isArray(data.items) ? data.items : [], data.releasesUrl || '', data.version || '');
  } catch {
    // Static preview without the server: still show the web app card.
    const grid = document.getElementById('download-grid');
    if (grid) {
      grid.innerHTML = [
        downloadCard('android', undefined, detectPlatform() === 'android', ''),
        downloadCard('windows', undefined, detectPlatform() === 'windows', ''),
        webCard(detectPlatform() === 'web'),
      ].join('');
    }
  }
}

function escapeHtml(value: string): string {
  return String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
}

// ----------------------------- account -----------------------------

let authMode: AuthMode = 'login';
let account: AccountPayload | null = null;

function authEls() {
  const form = document.getElementById('auth-form') as HTMLFormElement | null;
  const error = document.getElementById('auth-error');
  const submit = document.getElementById('auth-submit') as HTMLButtonElement | null;
  const signed = document.getElementById('auth-signed');
  const sw = document.getElementById('auth-switch');
  return { form, error, submit, signed, sw };
}

function setAuthError(message: string): void {
  const { error } = authEls();
  if (!error) return;
  if (!message) {
    error.hidden = true;
    error.textContent = '';
    return;
  }
  error.hidden = false;
  error.textContent = message;
}

function setAuthMode(mode: AuthMode): void {
  authMode = mode;
  document.querySelectorAll<HTMLButtonElement>('[data-auth-tab]').forEach((tab) => {
    const active = tab.dataset.authTab === mode;
    tab.classList.toggle('is-active', active);
    tab.setAttribute('aria-selected', String(active));
  });
  const { form, submit, sw } = authEls();
  document.querySelectorAll<HTMLElement>('[data-register-only]').forEach((el) => {
    el.hidden = mode !== 'register';
  });
  const pass = form?.querySelector<HTMLInputElement>('input[name="password"]');
  if (pass) pass.autocomplete = mode === 'register' ? 'new-password' : 'current-password';
  if (submit) submit.textContent = mode === 'register' ? 'Create account and open Keystone' : 'Sign in and open Keystone';
  if (sw) {
    sw.innerHTML = mode === 'register'
      ? 'Already have an account? <button type="button" class="auth-link" data-auth-switch="login">Sign in instead</button>'
      : 'New to Keystone? <button type="button" class="auth-link" data-auth-switch="register">Create an account</button>';
  }
  setAuthError('');
  if (mode === 'register' && form) {
    form.querySelector<HTMLInputElement>('input[name="name"]')?.focus({ preventScroll: true });
  }
}

function showSignedIn(payload: AccountPayload): void {
  account = payload;
  const { form, sw, signed } = authEls();
  const card = document.getElementById('auth-card');
  const guest = document.getElementById('auth-guest');
  if (form) form.hidden = true;
  if (sw) sw.hidden = true;
  if (guest) guest.hidden = true;
  if (card) card.classList.add('is-signed');
  document.querySelectorAll<HTMLElement>('.auth-tabs').forEach((t) => { t.hidden = true; });
  if (signed) {
    signed.hidden = false;
    const name = payload.user?.name || 'Signed in';
    const email = payload.user?.email || '';
    const nameEl = document.getElementById('auth-name');
    const emailEl = document.getElementById('auth-email');
    const avatar = document.getElementById('auth-avatar');
    if (nameEl) nameEl.textContent = name;
    if (emailEl) emailEl.textContent = email;
    if (avatar) avatar.textContent = name.slice(0, 1).toUpperCase();
  }
}

function showSignedOut(): void {
  account = null;
  const { form, sw, signed } = authEls();
  const card = document.getElementById('auth-card');
  const guest = document.getElementById('auth-guest');
  if (form) form.hidden = false;
  if (sw) sw.hidden = false;
  if (guest) guest.hidden = false;
  if (card) card.classList.remove('is-signed');
  document.querySelectorAll<HTMLElement>('.auth-tabs').forEach((t) => { t.hidden = false; });
  if (signed) signed.hidden = true;
  setAuthMode('login');
}

async function submitAuth(event: SubmitEvent): Promise<void> {
  event.preventDefault();
  const { form, submit } = authEls();
  if (!form || !submit) return;
  setAuthError('');
  const data = new FormData(form);
  const name = String(data.get('name') || '').trim();
  const email = String(data.get('email') || '').trim();
  const password = String(data.get('password') || '');
  if (authMode === 'register' && name.length < 2) {
    setAuthError('Please enter your name (at least 2 characters).');
    form.querySelector<HTMLInputElement>('input[name="name"]')?.focus();
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    setAuthError('Please enter a valid email address.');
    form.querySelector<HTMLInputElement>('input[name="email"]')?.focus();
    return;
  }
  if (password.length < 8) {
    setAuthError('Your password needs at least 8 characters.');
    form.querySelector<HTMLInputElement>('input[name="password"]')?.focus();
    return;
  }
  const label = submit.textContent || 'Please wait…';
  submit.disabled = true;
  submit.textContent = authMode === 'register' ? 'Creating your account…' : 'Signing you in…';
  try {
    const res = await fetch(`/api/auth/${authMode}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify(authMode === 'register' ? { name, email, password } : { email, password }),
    });
    if (res.ok) {
      window.location.assign('/app/');
      return;
    }
    let message = 'Something went wrong. Please try again.';
    try {
      const payload = (await res.json()) as { message?: string; error?: string };
      if (payload.message) message = payload.message;
    } catch {
      // Keep the default message.
    }
    if (res.status === 409 && authMode === 'register') {
      message = 'An account with that email already exists. Try signing in instead.';
      setAuthMode('login');
      form.querySelector<HTMLInputElement>('input[name="email"]')!.value = email;
    }
    setAuthError(message);
  } catch {
    setAuthError('Could not reach the Keystone server. Check your connection and try again.');
  } finally {
    submit.disabled = false;
    submit.textContent = label;
  }
}

async function loadAccount(): Promise<void> {
  try {
    const res = await fetch('/api/auth/me', { credentials: 'same-origin', cache: 'no-store' });
    if (!res.ok) return;
    const data = (await res.json()) as AccountPayload;
    if (data.authenticated && data.user) showSignedIn(data);
  } catch {
    // Not served by the Keystone server (static preview): stay signed out.
  }
}

async function signOut(): Promise<void> {
  const btn = document.getElementById('auth-signout') as HTMLButtonElement | null;
  if (btn) btn.disabled = true;
  try {
    await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' });
  } catch {
    // Clear locally anyway.
  }
  showSignedOut();
  const btn2 = document.getElementById('auth-signout') as HTMLButtonElement | null;
  if (btn2) btn2.disabled = false;
}

// ----------------------------- boot -----------------------------

function initAccountUi(): void {
  const form = document.getElementById('auth-form') as HTMLFormElement | null;
  form?.addEventListener('submit', (event) => { void submitAuth(event); });
  document.addEventListener('click', (event) => {
    const target = event.target as HTMLElement | null;
    const tab = target?.closest<HTMLElement>('[data-auth-tab]');
    if (tab) {
      setAuthMode(tab.dataset.authTab === 'register' ? 'register' : 'login');
      return;
    }
    const sw = target?.closest<HTMLElement>('[data-auth-switch]');
    if (sw) {
      setAuthMode(sw.dataset.authSwitch === 'register' ? 'register' : 'login');
    }
  });
  const eye = document.getElementById('auth-eye');
  eye?.addEventListener('click', () => {
    const pass = form?.querySelector<HTMLInputElement>('input[name="password"]');
    if (!pass) return;
    const show = pass.type === 'password';
    pass.type = show ? 'text' : 'password';
    eye.textContent = show ? 'Hide' : 'Show';
    eye.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
  });
  document.getElementById('auth-signout')?.addEventListener('click', () => { void signOut(); });

  // If someone follows "#account" we still start on Sign in.
  setAuthMode('login');
  const signedBlock = document.getElementById('auth-signed');
  if (signedBlock) signedBlock.hidden = true;
}

function initHeader(): void {
  const head = document.querySelector<HTMLElement>('.site-head');
  if (!head) return;
  const onScroll = () => head.classList.toggle('is-scrolled', window.scrollY > 24);
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });
}

function boot(): void {
  initHeader();
  initAccountUi();
  void loadDownloads();
  void loadAccount();
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
