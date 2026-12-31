// Settings panels for the profile, badges, friends and privacy, the AI plan and own key,
// and notifications. Kept together so settings.ts stays short.
import type { App } from '../app';
import { computeBadges } from '../badges';
import { isAppShell, isMobileShell, isOnline, OWN_AI_PROVIDERS, loadOwnAiKey, ownAiKeyActive, ownAiProvider } from '../core';
import {
  NOTIFY_CATEGORIES, categoryAllowed, loadNotifyHistory, loadNotifySettings, unreadCount,
} from '../notifications';
import type { NotifyCategory, NotifySettings } from '../notifications';
import {
  CURATED_TAGS, avatarContent, focusMinutesThisWeek, loadSocialCache, localProfile, roleChip, roleInfo, normalizeRole,
} from '../profileStore';
import type { AccountRole, SocialPayload } from '../types';
import { esc, fmtRelative, icon, plural } from '../ui';
import { isTauri } from '../vault';
import { formatFocusMinutes } from './social';
import { studyStats } from '../studyStats';

const MAX_TAGS = 5;

// ----------------------------- profile -----------------------------

/** Profile picture, name/username/bio, chosen tags and badge collection. */
export function profileIdentityPanel(app: App): string {
  const account = app.ui.account;
  const local = localProfile(app);
  const name = app.ws.profile?.name || account?.user.name || 'Student';
  const username = account?.user.username || '';
  const role = normalizeRole(account?.role);
  const badges = computeBadges(app);
  const earned = badges.filter((b) => b.earned);
  const locked = badges.filter((b) => !b.earned);
  const shared = new Set(local.badges.length ? local.badges : earned.map((b) => b.id));
  const badgeCard = (b: (typeof badges)[number], lockedView = false): string => {
    const shown = !lockedView && (shared.has(b.id) || b.kind === 'rank');
    return `<div class="badge-card ${lockedView ? 'is-locked' : 'is-earned'} ${b.kind === 'rank' ? 'is-rank' : ''}" title="${esc(b.description)}">
        <span class="badge-icon">${icon(b.icon)}</span>
        <div class="badge-copy">
          <strong>${esc(b.label)}</strong>
          <small>${lockedView ? `${b.progress} / ${b.goal} · ${esc(b.description)}` : esc(b.description)}</small>
          ${lockedView ? `<span class="badge-progress" aria-hidden="true"><span style="width:${b.percent}%"></span></span>` : ''}
        </div>
        ${!lockedView && b.kind === 'achievement' ? `<span class="badge-share-state">${shown ? icon('check') + ' Shared' : 'Hidden'}</span>` : ''}
      </div>`;
  };
  return `<div class="settings-block profile-identity">
      <div class="settings-block-head"><h3>${icon('user-round')} Your profile</h3><span>${account ? 'Synced with your account' : 'Saved on this device'}</span></div>
      <div class="profile-edit-top">
        <div class="profile-pic-wrap">
          <span class="profile-pic ${local.avatar ? 'has-pic' : ''}">${avatarContent(name, local.avatar)}</span>
          <input type="file" id="profile-avatar-input" accept="image/png,image/jpeg,image/webp" hidden />
          <div class="profile-pic-actions">
            <button type="button" class="btn btn-secondary btn-sm" data-action="profile-avatar-pick">${icon('camera')} ${local.avatar ? 'Change picture' : 'Add picture'}</button>
            ${local.avatar ? `<button type="button" class="btn btn-ghost btn-sm" data-action="profile-avatar-clear">${icon('trash-2')} Remove</button>` : ''}
          </div>
        </div>
        <div class="profile-rank-box">
          <span class="field-label">Your plan</span>
          <div class="profile-rank-row">${roleChip(role)} ${account ? `<span class="profile-rank-note">${roleNote(role)}</span>` : `<span class="profile-rank-note">Sign in to get a plan and share your profile.</span>`}</div>
          <span class="field-label" style="margin-top:10px">Badges earned</span>
          <div class="profile-rank-row"><strong class="profile-badge-count">${earned.length} of ${badges.length}</strong><span class="profile-rank-note">${plural(locked.length, 'badge')} still to unlock</span></div>
        </div>
      </div>
      <p class="field-help">${icon('image')} <span>Choose a small square picture (JPG, PNG or WebP). It is cropped and shrunk on this device before it is saved, so it uses very little space.${account ? '' : ' Pictures work without an account. Name, username and bio need an account.'}</span></p>
      <form class="profile-identity-form" data-form="profile-identity">
        <div class="profile-form-grid">
          <div class="field"><label class="field-label" for="profile-name-input">Display name</label><input class="input" id="profile-name-input" name="name" type="text" maxlength="60" value="${esc(account?.user.name || name)}" autocomplete="nickname" ${account ? '' : 'disabled'} /></div>
          <div class="field"><label class="field-label" for="profile-username-input">Username</label><input class="input" id="profile-username-input" name="username" type="text" maxlength="24" value="${esc(username)}" placeholder="yourname" autocomplete="off" spellcheck="false" ${account ? '' : 'disabled'} /><span class="field-hint">3–24 letters, numbers, dots, dashes or underscores. Friends can add you with @${esc(username || 'username')}.</span></div>
          <div class="field" style="grid-column:1/-1"><label class="field-label" for="profile-bio-input">Short bio <small>optional</small></label><textarea class="input" id="profile-bio-input" name="bio" rows="2" maxlength="160" placeholder="Year 11 · aiming for all 9s">${esc(local.bio)}</textarea></div>
        </div>
        <p class="form-error" id="profile-identity-error" role="alert" hidden></p>
        <div class="form-actions"><button type="submit" class="btn btn-primary btn-sm">${icon('check')} Save profile</button></div>
      </form>
      <div class="profile-tags-block">
        <div class="settings-block-head"><h3>Profile tags</h3><span>${local.tags.length} of ${MAX_TAGS} chosen</span></div>
        <p class="field-help">Pick up to ${MAX_TAGS} tags so friends know what you are studying. Tap a selected tag to remove it.</p>
        <div class="profile-tag-picker" role="group" aria-label="Profile tags">
          ${CURATED_TAGS.map((tag) => {
            const on = local.tags.includes(tag);
            return `<button type="button" class="profile-tag-chip ${on ? 'is-selected' : ''}" data-action="profile-tag-toggle" data-tag="${esc(tag)}" aria-pressed="${on}" ${!on && local.tags.length >= MAX_TAGS ? 'disabled' : ''}>${on ? icon('check') : icon('plus')} ${esc(tag)}</button>`;
          }).join('')}
        </div>
      </div>
      <div class="profile-badges-block">
        <div class="settings-block-head"><h3>${icon('award')} Badges</h3><span>Earned by using Keystone</span></div>
        <div class="badge-grid">${badges.filter((b) => b.kind === 'rank').map((b) => badgeCard(b)).join('')}${earned.filter((b) => b.kind === 'achievement').map((b) => badgeCard(b)).join('')}${locked.map((b) => badgeCard(b, true)).join('')}</div>
      </div>
    </div>`;
}

function roleNote(role: AccountRole): string {
  switch (role) {
    case 'owner': return 'You run this Keystone server.';
    case 'vip': return 'Thank you for supporting Keystone.';
    case 'pro': return 'Keystone PRO member.';
    case 'admin': return 'You help run this Keystone server.';
    default: return 'Your account plan.';
  }
}

/** Friends and privacy switches. The whole social system can be turned off here. */
export function profileSocialPanel(app: App): string {
  const account = app.ui.account;
  const local = localProfile(app);
  const cache: SocialPayload | null = loadSocialCache();
  const incoming = cache?.incoming.length || 0;
  // Merged focus time (local log plus sessions synced from other devices).
  const minutes = studyStats(app).week_minutes;
  const toggle = (key: keyof typeof local, title: string, desc: string, checked: boolean, iconName: string): string => `<label class="prefs-toggle profile-toggle">
      <input type="checkbox" data-change="profile-toggle" data-key="${key}" ${checked ? 'checked' : ''} />
      <span class="profile-toggle-icon">${icon(iconName)}</span>
      <span><strong>${title}</strong> — ${desc}</span>
    </label>`;
  return `<div class="settings-block profile-social-block">
      <div class="settings-block-head"><h3>${icon('users')} Friends &amp; privacy</h3><span>${local.social_enabled ? 'Social system on' : 'Social system off'}</span></div>
      ${toggle('social_enabled', 'Friends and study sharing', 'turn the whole social system on or off. When off, nobody can find or add you and your study time is not shared.', local.social_enabled, 'handshake')}
      <div class="profile-toggle-group ${local.social_enabled ? '' : 'is-disabled'}">
        ${toggle('allow_friends', 'Let others add me', 'friends can send requests with your friend code or @username.', local.allow_friends, 'user-plus')}
        ${toggle('share_study_time', 'Share my weekly focus time', `friends see how long you focused this week. You focused ${formatFocusMinutes(minutes)} this week, and your streak is merged from every device.`, local.share_study_time, 'timer')}
        ${toggle('show_badges', 'Show my badges to friends', 'friends see the badges you share on your friend row.', local.show_badges, 'award')}
        ${toggle('private_profile', 'Private profile', 'only accepted friends can see your picture, bio, tags, badges and focus time. Everyone else sees just your name and username.', local.private_profile, 'lock')}
      </div>
      <div class="profile-social-actions">
        <button type="button" class="btn btn-primary btn-sm" data-action="open-friends" ${local.social_enabled ? '' : 'disabled'}>${icon('users')} Open Social ${incoming > 0 ? `<span class="count-pill">${incoming}</span>` : ''}</button>
        ${cache?.me.friend_code ? `<button type="button" class="btn btn-secondary btn-sm" data-action="copy-friend-code" data-code="${esc(cache.me.friend_code)}">${icon('copy')} Copy friend code <code>${esc(cache.me.friend_code)}</code></button>` : ''}
      </div>
      <p class="field-help">${icon('shield-check')} <span>Friends, messages, statuses and friend streaks live in the Social section. Safety tools are there too: block anyone (they cannot send requests or see your profile), report an account to the moderation team, and use request limits to stop spam. ${account ? 'Your switches, friends list and focus sessions are saved on this device and sync when you reconnect.' : 'Friends and messages need a free account. The switches and your profile still work on this device.'}</span></p>
    </div>`;
}

// ----------------------------- AI plan + own key -----------------------------

interface PlanSummary {
  label: string;
  daily: number | null;
  maxOut: number;
  maxMsgs: number;
}

/** Local copy of the plan limits, shown when the account reply has no plan yet (for example offline). */
export function planSummary(role?: string | null, plan?: { label?: string; daily_limit?: number | null; max_output_tokens?: number; max_messages?: number } | null): PlanSummary {
  const r = normalizeRole(role);
  const fallback: Record<AccountRole, PlanSummary> = {
    free: { label: 'Free Plan', daily: 15, maxOut: 1024, maxMsgs: 12 },
    pro: { label: 'PRO', daily: 120, maxOut: 3072, maxMsgs: 24 },
    vip: { label: 'VIP', daily: null, maxOut: 8192, maxMsgs: 40 },
    admin: { label: 'Admin', daily: null, maxOut: 8192, maxMsgs: 40 },
    owner: { label: 'Owner', daily: null, maxOut: 8192, maxMsgs: 40 },
  };
  const base = fallback[r];
  return {
    label: plan?.label || roleInfo(r).label || base.label,
    daily: plan && 'daily_limit' in plan ? (plan.daily_limit ?? null) : base.daily,
    maxOut: plan?.max_output_tokens ?? base.maxOut,
    maxMsgs: plan?.max_messages ?? base.maxMsgs,
  };
}

/** Server AI plan card. Shown to admin accounts only; normal accounts never see server AI details. */
export function aiPlanPanel(app: App): string {
  const account = app.ui.account;
  if (!account?.is_admin) return '';
  const plan = account.plan || null;
  const role = normalizeRole(account.role);
  const summary = planSummary(role, plan);
  const used = plan?.used_today ?? 0;
  const remaining = plan?.remaining;
  let usageHtml = '';
  if (summary.daily === null) {
    usageHtml = `<div class="plan-usage"><div class="plan-usage-row"><strong>Unlimited requests</strong><span>Answered with up to ${summary.maxOut.toLocaleString()} tokens · ${summary.maxMsgs} messages of context</span></div><div class="plan-bar"><span style="width:100%"></span></div></div>`;
  } else {
    const left = remaining === null || remaining === undefined ? Math.max(0, summary.daily - used) : remaining;
    const pct = Math.max(0, Math.min(100, Math.round((left / summary.daily) * 100)));
    usageHtml = `<div class="plan-usage"><div class="plan-usage-row"><strong>${left} of ${summary.daily} requests left today</strong><span>Up to ${summary.maxOut.toLocaleString()} tokens per answer · ${summary.maxMsgs} messages of context. Resets each day (UTC).</span></div><div class="plan-bar"><span style="width:${pct}%"></span></div></div>`;
  }
  return `<div class="settings-block ai-plan-block">
      <div class="settings-block-head"><h3>${icon('gauge')} Server AI plan</h3>${roleChip(role)}</div>
      ${usageHtml}
      <p class="field-help">${icon('info')} <span>Admin view. Normal accounts use their own AI API key, stored only on their device.</span></p>
    </div>`;
}

/** Own AI API key form. The key is stored on this device only and never sent to Keystone. */
export function aiOwnKeyPanel(app: App): string {
  const own = loadOwnAiKey();
  const active = ownAiKeyActive();
  const provider = ownAiProvider(own.provider || 'openai');
  const status = active ? 'On · your own key' : own.api_key.trim() ? 'Saved · press Save key to turn on' : 'Not added yet';
  const test = app.ui.aiTest;
  const online = isOnline();
  const testClass = test ? (test.ok === true ? 'is-ok' : test.ok === false ? 'is-error' : '') : '';
  const testIcon = test?.loading ? 'loader-circle' : test?.ok === true ? 'circle-check' : test?.ok === false ? 'circle-alert' : 'plug';
  return `<div class="settings-block ai-own-block ${active ? 'is-on' : ''}">
      <div class="settings-block-head"><h3>${icon('key-round')} Your AI API key</h3><span>${status}</span></div>
      <form class="ai-own-form" data-form="profile-ai-key">
        <div class="profile-form-grid">
          <div class="field"><label class="field-label" for="ai-own-provider">Provider</label>
            <select class="select" id="ai-own-provider" name="provider" data-change="ai-own-provider">
              ${OWN_AI_PROVIDERS.map((p) => `<option value="${esc(p.key)}" ${p.key === provider.key ? 'selected' : ''}>${esc(p.label)}</option>`).join('')}
            </select></div>
          <div class="field"><label class="field-label" for="ai-own-model">Model</label>
            <input class="input" id="ai-own-model" name="model" type="text" value="${esc(own.model || provider.model)}" placeholder="${esc(provider.model || 'Model name')}" spellcheck="false" autocomplete="off" /></div>
          <div class="field" style="grid-column:1/-1"><label class="field-label" for="ai-own-base">Base URL <small>OpenAI-compatible API root</small></label>
            <input class="input" id="ai-own-base" name="base_url" type="url" value="${esc(own.base_url || provider.base_url)}" placeholder="${esc(provider.key === 'omniroute' ? 'https://your-public-omniroute-address/v1' : provider.base_url || 'https://api.your-provider.com/v1')}" spellcheck="false" autocomplete="off" /></div>
          <div class="field" style="grid-column:1/-1"><label class="field-label" for="ai-own-key">API key</label>
            <input class="input" id="ai-own-key" name="api_key" type="password" value="${esc(own.api_key)}" placeholder="Paste your API key" spellcheck="false" autocomplete="off" />
            <span class="field-hint">${icon('lock')} Stored only on this device.</span></div>
        </div>
        <p class="field-help ai-own-note" id="ai-own-note" ${provider.note ? '' : 'hidden'}>${icon('info')} <span>${esc(provider.note || '')}</span></p>
        <div class="form-actions">
          <button type="submit" class="btn btn-primary btn-sm">${icon('check')} Save key</button>
          <button type="button" class="btn btn-secondary btn-sm" data-action="ai-test" ${test?.loading || !online ? 'disabled' : ''}>${icon(testIcon, test?.loading ? 'spin' : '')} ${test?.loading ? 'Testing…' : 'Test'}</button>
          ${own.api_key.trim() ? `<button type="button" class="btn btn-ghost btn-sm" data-action="ai-own-key-clear">${icon('trash-2')} Remove key</button>` : ''}
        </div>
      </form>
      ${test ? `<div class="ai-test-result ${testClass}" role="status">${icon(testIcon, test.loading ? 'spin' : '')} <span>${esc(test.message)}</span></div>` : ''}
      <p class="field-help">${icon('info')} <span>Works with any OpenAI-compatible endpoint over HTTPS. Requests go straight from this device to your provider.</span></p>
    </div>`;
}

// ----------------------------- notifications -----------------------------

/** Table of notification types with a push switch and an optional email switch for each. */
function pushEmailTable(app: App, s: NotifySettings): string {
  const ep = app.ui.emailPrefs;
  const signedIn = Boolean(app.ui.account);
  const emailReady = signedIn && ep.loaded && ep.ready;
  const pushCell = (key: NotifyCategory, label: string) => {
    const on = Boolean(s[key]) && s.enabled;
    return `<label class="matrix-check ${on ? 'is-on' : ''}"><input type="checkbox" data-change="notify-toggle" data-key="${key}" ${on ? 'checked' : ''} ${s.enabled ? '' : 'disabled'} aria-label="${esc(label)} push notifications" /><span class="matrix-pill">${on ? 'On' : 'Off'}</span></label>`;
  };
  const emailCell = (key: 'updates' | 'reminders' | 'social' | 'streaks' | 'news', label: string) => {
    if (!signedIn) return `<button type="button" class="matrix-signin" data-action="open-settings" data-tab="emails" title="Sign in to choose emails">${icon('lock')} Sign in</button>`;
    const on = Boolean(ep.prefs[key]);
    return `<label class="matrix-check ${on ? 'is-on' : ''}"><input type="checkbox" data-change="email-pref" data-key="${key}" ${on ? 'checked' : ''} ${emailReady ? '' : 'disabled'} aria-label="${esc(label)} by email" /><span class="matrix-pill">${on ? 'On' : 'Off'}</span></label>`;
  };
  const rows: { label: string; desc: string; icon: string; push?: NotifyCategory; email?: 'updates' | 'reminders' | 'social' | 'streaks' | 'news' }[] = [
    { label: 'Revision reminders', desc: 'One nudge a day when you have not studied yet', icon: 'timer', push: 'tasks', email: 'reminders' },
    { label: 'Timetable study blocks', desc: '10 minutes before a block starts', icon: 'calendar-days', push: 'study' },
    { label: 'Friends & messages', desc: 'Messages, friend requests and accepted requests', icon: 'message-square', push: 'social', email: 'social' },
    { label: 'App updates', desc: 'When a new version is ready', icon: 'download', push: 'updates', email: 'updates' },
    { label: 'Streak updates', desc: 'When your study streak grows', icon: 'flame', email: 'streaks' },
    { label: 'News & offers', desc: 'Occasional product news', icon: 'megaphone', email: 'news' },
  ];
  return `<div class="settings-block notify-matrix-block">
    <div class="settings-block-head"><h3>${icon('mail')} Push &amp; email</h3><span>${!signedIn ? 'Sign in for email' : ep.loaded && !ep.ready ? 'Email unavailable' : 'Email is optional'}</span></div>
    <div class="notify-matrix" role="table" aria-label="Choose how you get each kind of notification">
      <div class="notify-matrix-head" role="row"><span role="columnheader">Notification</span><span role="columnheader">${icon('bell')} Push</span><span role="columnheader">${icon('mail')} Email</span></div>
      ${rows.map((r) => `<div class="notify-matrix-row" role="row">
        <span class="notify-matrix-label" role="cell"><span class="notify-matrix-icon">${icon(r.icon)}</span><span><strong>${esc(r.label)}</strong><small>${esc(r.desc)}</small></span></span>
        <span role="cell">${r.push ? pushCell(r.push, r.label) : `<span class="matrix-na" aria-label="Not available">—</span>`}</span>
        <span role="cell">${r.email ? emailCell(r.email, r.label) : `<span class="matrix-na" aria-label="Not available">—</span>`}</span>
      </div>`).join('')}
    </div>
    <p class="field-help">${icon('info')} <span><strong>Push</strong> shows alerts inside Keystone and on this device. <strong>Email</strong> is optional and off until you turn it on. Every email has a one-click unsubscribe link. <button type="button" class="link-btn" data-action="settings-tab" data-tab="emails">Open email settings</button></span></p>
  </div>`;
}

function hourOptions(selected: number): string {
  return Array.from({ length: 24 }, (_, h) => `<option value="${h}" ${h === selected ? 'selected' : ''}>${String(h).padStart(2, '0')}:00</option>`).join('');
}

/** Notification settings: master switch, categories, quiet hours, task reminder and device permission. */
export function notificationsPanel(app: App): string {
  const s = loadNotifySettings();
  const isAdmin = Boolean(app.ui.account?.is_admin);
  const history = loadNotifyHistory().slice(0, 5);
  const unread = unreadCount();
  const platformNote = isMobileShell()
    ? 'On Android, Keystone keeps a lightweight background check (the Android job scheduler). About every 6 hours, only when a network is available and the battery is not low, it asks the server for new app updates, friend requests and admin alerts, then sleeps again. The daily task reminder uses one inexact alarm. There is no constant polling, no wake-locks and no foreground service, so the battery cost is barely measurable.'
    : isTauri()
      ? 'On Windows, notifications arrive while Keystone is running. Task, study, update and admin checks are throttled, and nothing runs in the background after you close the app.'
      : 'In the browser, notifications appear in the bell menu inside Keystone. Device notifications need the Windows or Android app.';
  return `<div class="settings-section notify-settings">
    <div class="settings-intro">
      <h3>${icon('bell')} Notifications</h3>
      <p>Quiet, useful alerts for updates, tasks, study blocks, friends and admin messages. Everything is grouped and checked only when needed, so notifications never drain your battery.</p>
    </div>
    ${!isOnline() ? `<div class="settings-note">${icon('cloud-off')} <span>You are offline. Notification settings and the inbox work offline; server checks (updates, admin alerts) run again when you reconnect.</span></div>` : ''}
    <div class="settings-block">
      <div class="settings-block-head"><h3>${icon('bell-ring')} Alerts</h3><span>${s.enabled ? 'On' : 'Paused'}</span></div>
      <label class="prefs-toggle profile-toggle"><input type="checkbox" data-change="notify-toggle" data-key="enabled" ${s.enabled ? 'checked' : ''} /><span class="profile-toggle-icon">${icon(s.enabled ? 'bell-ring' : 'bell-off')}</span><span><strong>Enable notifications</strong> — turn every alert on or off. Your settings stay saved.</span></label>
      <div class="notify-cat-list ${s.enabled ? '' : 'is-disabled'}">
        ${NOTIFY_CATEGORIES.filter((c) => c.key !== 'admin' || isAdmin).map((c) => {
          const on = s[c.key];
          const allowed = categoryAllowed(c.key as NotifyCategory, s);
          return `<label class="prefs-toggle profile-toggle notify-cat-row">
            <input type="checkbox" data-change="notify-toggle" data-key="${c.key}" ${on ? 'checked' : ''} ${s.enabled ? '' : 'disabled'} />
            <span class="profile-toggle-icon">${icon(c.icon)}</span>
            <span><strong>${esc(c.label)}</strong> — ${esc(c.description)}${on && !allowed && s.enabled ? ' <em class="notify-quiet-tag">Quiet now</em>' : ''}</span>
          </label>`;
        }).join('')}
      </div>
      ${isAdmin ? '' : `<p class="field-help">${icon('shield-check')} <span>Admin alerts (new feedback, server updates) are hidden because this account is not an admin.</span></p>`}
    </div>
    <div class="settings-block">
      <div class="settings-block-head"><h3>${icon('moon')} Quiet hours</h3><span>${s.quiet ? `${String(s.quietStart).padStart(2, '0')}:00 – ${String(s.quietEnd).padStart(2, '0')}:00` : 'Off'}</span></div>
      <label class="prefs-toggle profile-toggle"><input type="checkbox" data-change="notify-toggle" data-key="quiet" ${s.quiet ? 'checked' : ''} /><span class="profile-toggle-icon">${icon('moon')}</span><span><strong>Quiet hours</strong> — pause updates, task, study and friend alerts at night. Admin alerts still come through.</span></label>
      <div class="notify-time-row">
        <label class="field"><span class="field-label">From</span><select class="select" data-change="notify-hour" data-key="quietStart" ${s.quiet ? '' : 'disabled'}>${hourOptions(s.quietStart)}</select></label>
        <label class="field"><span class="field-label">Until</span><select class="select" data-change="notify-hour" data-key="quietEnd" ${s.quiet ? '' : 'disabled'}>${hourOptions(s.quietEnd)}</select></label>
      </div>
    </div>
    <div class="settings-block">
      <div class="settings-block-head"><h3>${icon('list-checks')} Task reminder</h3><span>One reminder a day</span></div>
      <div class="notify-time-row">
        <label class="field"><span class="field-label">Remind me at</span><select class="select" data-change="notify-hour" data-key="taskHour" ${s.enabled && s.tasks ? '' : 'disabled'}>${hourOptions(s.taskHour)}</select></label>
        <div class="notify-test-box">
          <span class="field-label">Test it</span>
          <div class="head-actions" style="width:auto">
            ${isAppShell() ? `<button type="button" class="btn btn-secondary btn-sm" data-action="notify-permission">${icon('shield-check')} Allow on this device</button>` : ''}
            <button type="button" class="btn btn-secondary btn-sm" data-action="notify-test">${icon('send')} Send test</button>
          </div>
        </div>
      </div>
      <p class="field-help">${icon('info')} <span>${platformNote}</span></p>
    </div>
    ${pushEmailTable(app, s)}
    <div class="settings-block">
      <div class="settings-block-head"><h3>${icon('inbox')} Recent notifications</h3><span>${unread > 0 ? `${unread} unread` : 'All read'} · last ${history.length} of 20</span></div>
      ${history.length ? `<div class="notify-mini-list">${history.map((n) => `<div class="notify-mini ${n.read ? '' : 'is-unread'}"><strong>${esc(n.title)}</strong><span>${esc(n.body)}</span><small><span>${esc(fmtRelative(n.at))}</span><button type="button" class="icon-btn subtle notify-mini-x" data-action="notify-dismiss" data-id="${esc(n.id)}" aria-label="Remove notification: ${esc(n.title)}" title="Remove">${icon('x')}</button></small></div>`).join('')}</div>` : `<p class="field-help">No notifications yet. Press <strong>Send test</strong> to see how they look.</p>`}
      <div class="head-actions" style="width:auto;margin-top:10px">
        <button type="button" class="btn btn-secondary btn-sm" data-action="notifications-open">${icon('bell')} Open notification inbox</button>
        <button type="button" class="btn btn-ghost btn-sm" data-action="notify-clear" ${history.length ? '' : 'disabled'}>${icon('trash-2')} Clear history</button>
      </div>
    </div>
  </div>`;
}
