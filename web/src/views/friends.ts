import type { App } from '../app';
import { isOnline } from '../core';
import { badgeById } from '../badges';
import { avatarContent, focusMinutesThisWeek, loadSocialCache, localProfile, roleChip } from '../profileStore';
import { studyStats } from '../studyStats';
import type { SocialPerson } from '../types';
import { esc, icon, plural } from '../ui';
import { modalHeader } from './sync';

export function formatFocusMinutes(minutes: number): string {
  const m = Math.max(0, Math.round(minutes));
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  const rest = m % 60;
  return rest ? `${h}h ${rest}m` : `${h}h`;
}

function friendBadges(person: SocialPerson): string {
  const list = (person.badges || []).map((id) => badgeById(id)).filter(Boolean).slice(0, 5);
  if (list.length === 0) return '';
  return `<span class="friend-badges">${list.map((b) => `<span class="mini-badge" title="${esc(b!.label)} — ${esc(b!.description)}">${icon(b!.icon)}</span>`).join('')}</span>`;
}

function personAvatar(person: SocialPerson, cls = ''): string {
  return `<span class="avatar friend-avatar ${cls}">${avatarContent(person.name, person.avatar)}</span>`;
}

function streakChip(person: SocialPerson): string {
  const days = Number(person.streak_days) || 0;
  if (days < 1) return '';
  return `<span class="friend-streak" title="Study streak">${icon('flame')} ${days}d</span>`;
}

function rankBadge(rank: number): string {
  if (rank < 1) return '<span class="friend-rank is-hidden">—</span>';
  const tone = rank <= 3 ? `is-top is-top-${rank}` : '';
  return `<span class="friend-rank ${tone}" aria-label="Rank ${rank}">${rank}</span>`;
}

function friendRow(person: SocialPerson, maxMinutes: number, rank: number): string {
  const minutes = person.week_minutes;
  const id = person.friendship_id || person.id;
  let timeHtml = '';
  if (minutes === null || minutes === undefined) {
    timeHtml = `<span class="friend-mins is-hidden">${icon('eye-off')} ${person.private_profile ? 'Private profile' : 'Study time private'}</span>`;
  } else {
    const pct = maxMinutes > 0 ? Math.max(4, Math.round((minutes / maxMinutes) * 100)) : 0;
    timeHtml = `<span class="friend-mins"><strong>${esc(formatFocusMinutes(minutes))}</strong> focused this week</span>
      <span class="friend-bar" aria-hidden="true"><span style="width:${pct}%"></span></span>`;
  }
  return `<div class="friend-row">
      ${rankBadge(rank)}
      ${personAvatar(person)}
      <div class="friend-main">
        <div class="friend-name"><strong>${esc(person.name)}</strong> ${roleChip(person.role)} ${streakChip(person)} ${friendBadges(person)}</div>
        <small class="friend-handle">@${esc(person.username)}${person.private_profile ? ' · private profile' : ''}${person.badges_hidden && !person.private_profile ? ' · badges hidden' : ''}</small>
        <div class="friend-time">${timeHtml}</div>
      </div>
      <div class="friend-row-actions">
        <button type="button" class="icon-btn bordered" data-action="friend-report-open" data-id="${esc(person.id)}" data-name="${esc(person.name)}" data-username="${esc(person.username)}" aria-label="Report ${esc(person.name)}" title="Report">${icon('flag')}</button>
        <button type="button" class="icon-btn bordered friend-block-btn" data-action="friend-block" data-id="${esc(person.id)}" data-name="${esc(person.name)}" aria-label="Block ${esc(person.name)}" title="Block">${icon('ban')}</button>
        <button type="button" class="icon-btn bordered friend-remove" data-action="friend-remove" data-id="${esc(id)}" aria-label="Remove ${esc(person.name)}" title="Remove friend">${icon('user-round-x')}</button>
      </div>
    </div>`;
}

function requestRow(person: SocialPerson): string {
  const id = person.request_id || '';
  return `<div class="friend-row friend-request">
      ${personAvatar(person)}
      <div class="friend-main">
        <div class="friend-name"><strong>${esc(person.name)}</strong> ${roleChip(person.role)}</div>
        <small class="friend-handle">@${esc(person.username)} wants to add you${person.private_profile ? ' · private profile' : ''}</small>
      </div>
      <div class="friend-actions">
        <button type="button" class="btn btn-primary btn-sm" data-action="friend-accept" data-id="${esc(id)}">${icon('check')} Accept</button>
        <button type="button" class="btn btn-ghost btn-sm" data-action="friend-decline" data-id="${esc(id)}">Decline</button>
        <button type="button" class="icon-btn bordered" data-action="friend-report-open" data-id="${esc(person.id)}" data-name="${esc(person.name)}" data-username="${esc(person.username)}" aria-label="Report ${esc(person.name)}" title="Report">${icon('flag')}</button>
        <button type="button" class="icon-btn bordered friend-block-btn" data-action="friend-block" data-id="${esc(person.id)}" data-name="${esc(person.name)}" aria-label="Block ${esc(person.name)}" title="Block">${icon('ban')}</button>
      </div>
    </div>`;
}

function reportForm(app: App): string {
  const report = app.ui.friends.report;
  if (!report) return '';
  return `<section class="friend-report-card" aria-label="Report account">
      <div class="friend-report-head">
        <h4>${icon('flag')} Report @${esc(report.username || report.name)}</h4>
        <button type="button" class="icon-btn subtle" data-action="friend-report-cancel" aria-label="Close report form">${icon('x')}</button>
      </div>
      <form data-form="friend-report" class="friend-report-form">
        <input type="hidden" name="id" value="${esc(report.id)}" />
        <label class="field"><span class="field-label">Why are you reporting this account?</span>
          <select class="select" name="reason" required>
            <option value="harassment">Harassment or bullying</option>
            <option value="spam">Spam or unwanted requests</option>
            <option value="inappropriate">Inappropriate name, picture or bio</option>
            <option value="fake_account">Fake account or impersonation</option>
            <option value="other">Something else</option>
          </select>
        </label>
        <label class="field"><span class="field-label">What happened? <small>optional</small></span>
          <textarea class="input" name="note" rows="2" maxlength="500" placeholder="Tell the server owner what went wrong. Do not include passwords."></textarea>
        </label>
        <div class="form-actions">
          <button type="submit" class="btn btn-danger btn-sm" ${app.ui.friends.busy ? 'disabled' : ''}>${icon('flag')} Send report</button>
          <button type="button" class="btn btn-ghost btn-sm" data-action="friend-report-cancel">Cancel</button>
        </div>
        <p class="field-help">${icon('shield-check')} <span>Reports go to the server owner only. The account is not told who reported it. You can also block the account so it cannot contact you.</span></p>
      </form>
    </section>`;
}

/** Friends, requests, ranking, shared weekly focus time and safety tools. Cached for offline use. */
export function renderFriendsModal(app: App): string {
  const account = app.ui.account;
  const header = modalHeader('Friends', 'Study <em>together.</em>');
  if (!account) {
    return `<div class="modal-backdrop" data-action="modal-backdrop">
      <div class="modal friends-modal" role="dialog" aria-modal="true" aria-label="Friends">
        ${header}
        <div class="modal-body">
          <div class="friends-empty">
            <span class="friends-empty-icon">${icon('handshake')}</span>
            <h3>Friends need an account</h3>
            <p>Sign in or create a free account to add friends by code or @username and see how long you each study. Your profile picture, tags and badges work without an account.</p>
            <div class="modal-actions">
              <button type="button" class="btn btn-primary" data-action="open-sync">${icon('user-round')} Sign in or create account</button>
              <button type="button" class="btn btn-secondary" data-action="open-settings">${icon('settings')} Edit my profile</button>
            </div>
          </div>
        </div>
      </div>
    </div>`;
  }
  const local = localProfile(app);
  if (!local.social_enabled) {
    return `<div class="modal-backdrop" data-action="modal-backdrop">
      <div class="modal friends-modal" role="dialog" aria-modal="true" aria-label="Friends">
        ${header}
        <div class="modal-body">
          <div class="friends-empty">
            <span class="friends-empty-icon">${icon('users')}</span>
            <h3>Friends are turned off</h3>
            <p>Nobody can send you requests and your study time stays private. Turn the social system back on whenever you like.</p>
            <div class="modal-actions">
              <button type="button" class="btn btn-primary" data-action="social-enable">${icon('users')} Turn friends on</button>
              <button type="button" class="btn btn-secondary" data-action="open-settings" data-tab="profile">${icon('settings')} Open settings</button>
            </div>
          </div>
        </div>
      </div>
    </div>`;
  }
  const cache = loadSocialCache();
  const state = app.ui.friends;
  const stats = studyStats(app);
  const myMinutes = Math.max(focusMinutesThisWeek(app), stats.week_minutes, Number(cache?.me.study_minutes) || 0);
  const myStreak = stats.streak_days;
  const friendCode = cache?.me.friend_code || account.profile?.friend_code || '';
  const friends = cache?.friends || [];
  const incoming = cache?.incoming || [];
  const outgoing = cache?.outgoing || [];
  const blocked = cache?.blocked || [];
  const maxMinutes = Math.max(60, ...friends.map((f) => (typeof f.week_minutes === 'number' ? f.week_minutes : 0)));
  // Weekly ranking: friends with shared time, sorted high to low. Hidden profiles settle at the bottom.
  const ranked = [...friends].sort((a, b) => {
    const am = typeof a.week_minutes === 'number' ? a.week_minutes : -1;
    const bm = typeof b.week_minutes === 'number' ? b.week_minutes : -1;
    return bm - am;
  });
  const sharing = cache?.me.share_study_time !== false;
  const friendsWithTime = ranked.filter((f) => typeof f.week_minutes === 'number');
  const myRank = sharing ? friendsWithTime.filter((f) => (f.week_minutes as number) > myMinutes).length + 1 : 0;
  const fieldSize = Math.max(myRank, friendsWithTime.length + (sharing ? 1 : 0));
  const listHtml = ranked.length
    ? ranked.map((f, i) => friendRow(f, maxMinutes, typeof f.week_minutes === 'number' ? i + 1 : 0)).join('')
    : `<div class="friends-empty is-small">
        <span class="friends-empty-icon">${icon('user-plus')}</span>
        <h3>No friends yet</h3>
        <p>Share your friend code, or add a classmate with their code or @username.</p>
      </div>`;
  const rankHtml = sharing
    ? `<span class="friends-rank"><strong>${myRank > 0 ? `#${myRank}` : '—'}</strong> ${friends.length ? `of ${fieldSize} this week` : 'this week'} · ${myStreak > 0 ? `${myStreak} day streak` : 'no streak yet'}</span>`
    : `<span class="friends-rank is-hidden">${icon('eye-off')} Your focus time is hidden</span>`;
  const pendingOut = outgoing.length
    ? `<section class="friends-section">
        <h4>${icon('send')} Sent requests</h4>
        ${outgoing.map((p) => `<div class="friend-row friend-outgoing">
          ${personAvatar(p)}
          <div class="friend-main"><div class="friend-name"><strong>${esc(p.name)}</strong> ${roleChip(p.role)}</div><small class="friend-handle">@${esc(p.username)} · waiting for an answer</small></div>
          <div class="friend-row-actions">
            <button type="button" class="icon-btn bordered" data-action="friend-report-open" data-id="${esc(p.id)}" data-name="${esc(p.name)}" data-username="${esc(p.username)}" aria-label="Report ${esc(p.name)}" title="Report">${icon('flag')}</button>
            <button type="button" class="icon-btn bordered friend-block-btn" data-action="friend-block" data-id="${esc(p.id)}" data-name="${esc(p.name)}" aria-label="Block ${esc(p.name)}" title="Block">${icon('ban')}</button>
            <button type="button" class="btn btn-ghost btn-sm" data-action="friend-cancel" data-id="${esc(p.request_id || '')}">Cancel</button>
          </div>
        </div>`).join('')}
      </section>`
    : '';
  const blockedSection = blocked.length
    ? `<section class="friends-section friends-blocked">
        <h4>${icon('ban')} Blocked accounts <span class="count-pill">${blocked.length}</span></h4>
        ${blocked.map((p) => `<div class="friend-row friend-blocked-row">
          <span class="avatar friend-avatar">${avatarContent(p.name)}</span>
          <div class="friend-main"><div class="friend-name"><strong>${esc(p.name)}</strong></div><small class="friend-handle">@${esc(p.username)} · cannot send requests or see your profile</small></div>
          <button type="button" class="btn btn-secondary btn-sm" data-action="friend-unblock" data-id="${esc(p.id)}" data-name="${esc(p.name)}">${icon('rotate-ccw')} Unblock</button>
        </div>`).join('')}
      </section>`
    : '';
  return `<div class="modal-backdrop" data-action="modal-backdrop">
    <div class="modal friends-modal" role="dialog" aria-modal="true" aria-label="Friends">
      ${header}
      <div class="modal-body friends-body">
        ${state.error ? `<div class="ai-test-result is-error">${icon('circle-alert')} <span>${esc(state.error)}</span></div>` : ''}
        ${state.message ? `<div class="ai-test-result is-ok">${icon('circle-check')} <span>${esc(state.message)}</span></div>` : ''}
        ${!isOnline() ? `<div class="settings-note">${icon('cloud-off')} <span>You are offline. ${cache ? 'This is your saved friends list from the last time you were online' : 'Your friends list will load when you reconnect'}; changes sync when you reconnect. Focus sessions are saved on this device and shared later.</span></div>` : ''}
        ${reportForm(app)}
        <section class="friends-code-card">
          <div class="friends-code-main">
            <span class="field-label">Your friend code</span>
            <strong class="friend-code">${esc(friendCode || 'Loading…')}</strong>
            <small>Share this code or your @${esc(account.user.username || account.user.name)}. Only friends you accept can see your shared details${local.private_profile ? '. Your profile is private, so people see only your name, username and plan until you accept them.' : '.'}</small>
          </div>
          <div class="friends-code-side">
            <span class="friends-week"><strong>${esc(formatFocusMinutes(myMinutes))}</strong> focused this week</span>
            ${rankHtml}
            <button type="button" class="btn btn-secondary btn-sm" data-action="copy-friend-code" data-code="${esc(friendCode)}" ${friendCode ? '' : 'disabled'}>${icon('copy')} Copy code</button>
          </div>
        </section>
        <form class="friends-add-form" data-form="friends-add">
          <label class="field-label" for="friend-add-input">Add a friend</label>
          <div class="friends-add-row">
            <input class="input" id="friend-add-input" name="query" type="text" placeholder="Friend code or @username" autocomplete="off" spellcheck="false" maxlength="40" value="${esc(state.query || '')}" />
            <button type="submit" class="btn btn-primary" ${state.busy ? 'disabled' : ''}>${icon(state.busy ? 'loader-circle' : 'user-plus', state.busy ? 'spin' : '')} ${state.busy ? 'Sending…' : 'Send request'}</button>
          </div>
          <p class="field-help">${icon('info')} <span>Friend codes look like <code>ABCD-2345</code>. If they already sent you a request, this accepts it straight away. ${local.allow_friends ? '' : 'Your own requests are off, so nobody can add you until you turn them on.'} To stop spam there is a limit of 20 requests a day and 15 waiting requests.</span></p>
        </form>
        ${incoming.length ? `<section class="friends-section">
          <h4>${icon('inbox')} Friend requests <span class="count-pill">${incoming.length}</span></h4>
          ${incoming.map(requestRow).join('')}
        </section>` : ''}
        <section class="friends-section">
          <h4>${icon('users')} Your friends <span class="count-pill">${friends.length}</span> <small>${state.loading ? 'Refreshing…' : 'This week · focus minutes · ranking'}</small></h4>
          <div class="friends-list">${state.loading && !cache ? `<p class="field-help">Loading your friends…</p>` : listHtml}</div>
        </section>
        ${pendingOut}
        ${blockedSection}
        <p class="modal-note">${icon('shield-check')} <span>Friends see your name, @username, plan badge, badges you share${local.private_profile ? ' (only after you accept them)' : ''} and your weekly focus time${local.share_study_time ? '' : ' (currently hidden)'}. You can hide any of these in Settings → Profile, block or report anyone, or turn the social system off completely. Friends cannot see your cards, notes, tasks or timetable.</span></p>
        <div class="modal-actions friends-foot-actions">
          <button type="button" class="btn btn-secondary" data-action="open-settings" data-tab="profile">${icon('settings')} Profile &amp; privacy settings</button>
          <button type="button" class="btn btn-ghost" data-action="close-modal">Close</button>
        </div>
      </div>
    </div>
  </div>`;
}

