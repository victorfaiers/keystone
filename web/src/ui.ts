import { marked } from 'marked';
import DOMPurify from 'dompurify';

/** HTML-escape any value for safe insertion into a template string. */
/** Remove exam specification codes (for example 8463, 1HI0, J836) from a student-facing label. */
export function cleanExamBoard(text: string): string {
  return text
    .replace(/\s*\(9[–-]1\)/g, '')
    .replace(/\b(?:J\d{3}|C\d{3}[A-Z]{2}|1[A-Z]{2}\d|[89]\d{3})(?:\/\d)?\b/g, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+·\s*·\s*/g, ' · ')
    .replace(/^[\s·,-]+|[\s·,-]+$/g, '')
    .trim();
}

export function esc(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function uid(prefix = 'id'): string {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return `${prefix}-${Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')}`;
}

export function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/** 12 random bytes for ChaCha20-Poly1305 nonces. */
export function randomNonceHex(): string {
  return bytesToHex(crypto.getRandomValues(new Uint8Array(12)));
}

/** Friendlier 80-bit sync code: XXXX-XXXX-XXXX-XXXX, no ambiguous characters. */
export function generateSyncCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  const chars = Array.from(bytes, (b) => alphabet[b % alphabet.length]);
  return [0, 4, 8, 12].map((i) => chars.slice(i, i + 4).join('')).join('-');
}

export function generateDeviceId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return `dev-${bytesToHex(bytes)}`;
}

export function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return { ...fallback, ...(JSON.parse(raw) as object) } as T;
  } catch {
    return fallback;
  }
}

export function saveJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage may be unavailable in private mode; app still works in memory */
  }
}

export function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}

// ----------------------------- dates -----------------------------

export function dateKey(ms: number): string {
  const d = new Date(ms);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function todayKey(): string {
  return dateKey(Date.now());
}

function dateKeyToUtcMs(key: string): number {
  const [y, m, d] = key.split('-').map(Number);
  return Date.UTC(y || 1970, (m || 1) - 1, d || 1);
}

export function addDaysKey(key: string, days: number): string {
  const d = new Date(dateKeyToUtcMs(key) + days * 86400000);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

export function daysBetweenKeys(from: string, to: string): number {
  return Math.round((dateKeyToUtcMs(to) - dateKeyToUtcMs(from)) / 86400000);
}

export function fmtDateLong(ms = Date.now()): string {
  return new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(ms));
}

export function fmtDateShort(ms: number): string {
  const d = new Date(ms);
  const sameYear = d.getFullYear() === new Date().getFullYear();
  return new Intl.DateTimeFormat('en-GB', sameYear ? { day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: 'numeric' }).format(d);
}

export function fmtDateKeyLong(key: string): string {
  // Date keys are calendar days, not instants: format in UTC so the day never shifts with the browser's timezone.
  return new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(dateKeyToUtcMs(key)));
}

export function fmtRelative(ms: number | null | undefined): string {
  if (!ms) return 'never';
  const diff = Date.now() - ms;
  if (diff < 60_000) return 'just now';
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m ago`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}h ago`;
  if (diff < 7 * 86_400_000) return `${Math.floor(diff / 86_400_000)}d ago`;
  return fmtDateShort(ms);
}

export function dueLabel(dueDate: string | null, today = todayKey()): { label: string; tone: 'overdue' | 'today' | 'soon' | 'later' | 'none' } {
  if (!dueDate) return { label: 'No date', tone: 'none' };
  const diff = daysBetweenKeys(today, dueDate);
  if (diff < 0) return { label: diff === -1 ? 'Overdue by 1 day' : `Overdue by ${-diff} days`, tone: 'overdue' };
  if (diff === 0) return { label: 'Today', tone: 'today' };
  if (diff === 1) return { label: 'Tomorrow', tone: 'soon' };
  if (diff <= 7) return { label: new Intl.DateTimeFormat('en-GB', { weekday: 'short', timeZone: 'UTC' }).format(new Date(dateKeyToUtcMs(dueDate))) + ` · ${new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(dateKeyToUtcMs(dueDate)))}`, tone: 'soon' };
  return { label: new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(dateKeyToUtcMs(dueDate))), tone: 'later' };
}

export function examCountdown(examDate: string): { days: number; dateLabel: string; passed: boolean } {
  const days = daysBetweenKeys(todayKey(), examDate);
  let dateLabel = examDate;
  try {
    dateLabel = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(dateKeyToUtcMs(examDate)));
  } catch {
    /* keep raw */
  }
  return { days, dateLabel, passed: days < 0 };
}

export function fmtTime(ms: number): string {
  return new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' }).format(new Date(ms));
}

export function fmtDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function greeting(): string {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

// ----------------------------- colours -----------------------------

export function tint(hex: string | null | undefined, alpha: number): string {
  if (!hex || !/^#[0-9a-fA-F]{6}$/.test(hex)) return `rgba(23, 63, 49, ${alpha})`;
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'K';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function icon(name: string, cls = ''): string {
  return `<i data-lucide="${esc(name)}" class="${cls}"></i>`;
}

/** The Keystone logo. One mark for the favicon, app icons, website and every app screen. */
export function brandMark(cls = ''): string {
  return `<svg class="ks-logo-mark${cls ? ` ${cls}` : ''}" viewBox="0 0 64 64" aria-hidden="true" focusable="false"><rect width="64" height="64" rx="16" fill="#15304b"/><path d="M16.5 51V33a15.5 15.5 0 0 1 31 0v18" fill="none" stroke="#f6f1e4" stroke-width="6.5" stroke-linecap="round"/><path d="M32 8.5 39.5 16 32 23.5 24.5 16Z" fill="#ffd166" stroke="#15304b" stroke-width="3" stroke-linejoin="round"/></svg>`;
}

// ----------------------------- markdown -----------------------------

marked.setOptions({ gfm: true, breaks: true });

/** Convert [[wikilinks]] into anchor tags before Markdown rendering. */
function wikilinkify(markdown: string, knownTitles?: Set<string>): string {
  return markdown.replace(/!?\[\[([^\]]+)\]\]/g, (_match, inner: string) => {
    const [targetPart, aliasPart] = inner.split('|');
    const target = targetPart.split('#')[0].trim();
    const label = (aliasPart || targetPart).trim() || target;
    const exists = !knownTitles || knownTitles.has(target.toLowerCase());
    return `<a href="#" class="wikilink${exists ? '' : ' is-missing'}" data-action="open-wikilink" data-title="${esc(target)}">${esc(label)}</a>`;
  });
}

/** Render safe HTML from Markdown with clickable wikilinks. */
export function renderMarkdown(markdown: string, knownTitles?: Set<string>): string {
  try {
    const html = marked.parse(wikilinkify(markdown || '', knownTitles), { async: false }) as string;
    return DOMPurify.sanitize(html, { ADD_ATTR: ['data-action', 'data-title', 'target', 'rel'] });
  } catch {
    return `<p>${esc(markdown)}</p>`;
  }
}

/** Plain-text preview of Markdown for snippets and card lists. */
export function stripMarkdown(markdown: string): string {
  return (markdown || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!?\[\[([^\]|]+)\|?([^\]]*)\]\]/g, (_m, a: string, b: string) => (b || a))
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^>\s?/gm, '')
    .replace(/^[-*+]\s+\[[ xX]\]\s+/gm, '')
    .replace(/^[-*+]\s+/gm, '')
    .replace(/[*_`~]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function truncate(text: string, max = 120): string {
  if (text.length <= max) return text;
  return text.slice(0, max - 1).trimEnd() + '…';
}

/** Render cloze deletions. `revealed=false` hides answers as blanks. */
export function renderCloze(text: string, revealed: boolean): string {
  const escaped = esc(text);
  return escaped.replace(/\{\{c(\d+)::(.*?)(?:::(.*?))?\}\}/g, (_m, _n: string, answer: string, hint?: string) => {
    if (revealed) return `<span class="cloze-answer">${answer}</span>`;
    return `<span class="cloze-blank">${hint ? `[${hint}]` : '[ … ]'}</span>`;
  });
}

export function hasCloze(text: string): boolean {
  return /\{\{c\d+::/.test(text);
}

export function wordCount(text: string): number {
  const words = text.trim().match(/[\p{L}\p{N}'’-]+/gu);
  return words ? words.length : 0;
}

/** True when every word in the query appears in the haystack, in any order. */
export function matchesSearch(haystack: string, query: string): boolean {
  const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return true;
  const text = haystack.toLowerCase();
  return tokens.every((token) => text.includes(token));
}

/** Text with cloze answers shown, for lists and previews. */
export function clozePreview(text: string): string {
  return text.replace(/\{\{c\d+::(.*?)(?:::(.*?))?\}\}/g, (_m, answer: string) => `[${answer}]`);
}

// ----------------------------- files & clipboard -----------------------------

export function downloadFile(filename: string, content: string | BlobPart, mime = 'application/octet-stream'): void {
  const blob = content instanceof Blob ? content : new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export function titleCase(input: string): string {
  return input.replace(/(^|\s|-)([a-z])/g, (_m, a: string, b: string) => a + b.toUpperCase());
}

/** Parse a comma-separated tag input into clean tags. */
export function parseTags(input: string): string[] {
  const out: string[] = [];
  for (const raw of input.split(',')) {
    const tag = raw.trim().replace(/^#/, '').toLowerCase().replace(/\s+/g, '-');
    if (tag && !out.includes(tag)) out.push(tag);
  }
  return out;
}
