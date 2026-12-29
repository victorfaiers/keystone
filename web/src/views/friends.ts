import type { App } from '../app';
import { isOnline } from '../core';
import { badgeById } from '../badges';
import { avatarContent, focusMinutesThisWeek, loadSocialCache, localProfile, roleChip } from '../profileStore';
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

function friendRow(person: SocialPerson, maxMinutes: number): string {
  const minutes = person.week_minutes;
  const id = person.friendship_id || person.id;
  let timeHtml = '';
  if (minutes === null || minutes === undefined) {
    timeHtml = `<span class="friend-mins is-hidden">${icon('eye-off')} Study time private</span>`;
  } else {
    const pct = maxMinutes > 0 ? Math.max(4, Math.round((minutes / maxMinutes) * 100)) : 0;
    timeHtml = `<span class="friend-mins"><strong>${esc(formatFocusMinutes(minutes))}</strong> focused this week</span>
      <span class="friend-bar" aria-hidden="true"><span style="width:${pct}%"></span></span>`;
  }
  return `<div class="friend-row">
      ${personAvatar(person)}
      <div class="friend-main">
        <div class="friend-name"><strong>${esc(person.name)}</strong> ${roleChip(person.role)} ${friendBadges(person)}</div>
        <small class="friend-handle">@${esc(person.username)}${person.badges_hidden ? ' · badges hidden' : ''}</small>
        <div class="friend-time">${timeHtml}</div>
      </div>
      <button type="button" class="icon-btn bordered friend-remove" data-action="friend-remove" data-id="${esc(id)}" aria-label="Remove ${esc(person.name)}" title="Remove friend">${icon('user-round-x')}</button>
    </div>`;
}

function requestRow(person: SocialPerson): string {
  const id = person.request_id || '';
  return `<div class="friend-row friend-request">
      ${personAvatar(person)}
      <div class="friend-main">
        <div class="friend-name"><strong>${esc(person.name)}</strong> ${roleChip(person.role)}</div>
        <small class="friend-handle">@${esc(person.username)} wants to add you</small>
      </div>
      <div class="friend-actions">
        <button type="button" class="btn btn-primary btn-sm" data-action="friend-accept" data-id="${esc(id)}">${icon('check')} Accept</button>
        <button type="button" class="btn btn-ghost btn-sm" data-action="friend-decline" data-id="${esc(id)}">Decline</button>
      </div>
    </div>`;
}

/** Friends, requests and shared weekly focus time. Cached, so the list also opens offline. */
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
  const myMinutes = focusMinutesThisWeek(app);
  const friendCode = cache?.me.friend_code || account.profile?.friend_code || '';
  const friends = cache?.friends || [];
  const incoming = cache?.incoming || [];
  const outgoing = cache?.outgoing || [];
  const maxMinutes = Math.max(60, ...friends.map((f) => (typeof f.week_minutes === 'number' ? f.week_minutes : 0)));
  const listHtml = friends.length
    ? friends.map((f) => friendRow(f, maxMinutes)).join('')
    : `<div class="friends-empty is-small">
        <span class="friends-empty-icon">${icon('user-plus')}</span>
        <h3>No friends yet</h3>
        <p>Share your friend code, or add a classmate with their code or @username.</p>
      </div>`;
  const pendingOut = outgoing.length
    ? `<section class="friends-section">
        <h4>${icon('send')} Sent requests</h4>
        ${outgoing.map((p) => `<div class="friend-row friend-outgoing">
          ${personAvatar(p)}
          <div class="friend-main"><div class="friend-name"><strong>${esc(p.name)}</strong> ${roleChip(p.role)}</div><small class="friend-handle">@${esc(p.username)} · waiting for an answer</small></div>
          <button type="button" class="btn btn-ghost btn-sm" data-action="friend-cancel" data-id="${esc(p.request_id || '')}">Cancel</button>
        </div>`).join('')}
      </section>`
    : '';
  return `<div class="modal-backdrop" data-action="modal-backdrop">
    <div class="modal friends-modal" role="dialog" aria-modal="true" aria-label="Friends">
      ${header}
      <div class="modal-body friends-body">
        ${state.error ? `<div class="ai-test-result is-error">${icon('circle-alert')} <span>${esc(state.error)}</span></div>` : ''}
        ${state.message ? `<div class="ai-test-result is-ok">${icon('circle-check')} <span>${esc(state.message)}</span></div>` : ''}
        ${!isOnline() ? `<div class="settings-note">${icon('cloud-off')} <span>You are offline. ${cache ? 'This is your saved friends list from the last time you were online' : 'Your friends list will load when you reconnect'}; changes sync when you reconnect. Focus time is saved on this device and shared later.</span></div>` : ''}
        <section class="friends-code-card">
          <div class="friends-code-main">
            <span class="field-label">Your friend code</span>
            <strong class="friend-code">${esc(friendCode || 'Loading…')}</strong>
            <small>Share this code or your @${esc(account.user.username || account.user.name)}. Only friends you accept can see your shared details.</small>
          </div>
          <div class="friends-code-side">
            <span class="friends-week"><strong>${esc(formatFocusMinutes(myMinutes))}</strong> focused this week</span>
            <button type="button" class="btn btn-secondary btn-sm" data-action="copy-friend-code" data-code="${esc(friendCode)}" ${friendCode ? '' : 'disabled'}>${icon('copy')} Copy code</button>
          </div>
        </section>
        <form class="friends-add-form" data-form="friends-add">
          <label class="field-label" for="friend-add-input">Add a friend</label>
          <div class="friends-add-row">
            <input class="input" id="friend-add-input" name="query" type="text" placeholder="Friend code or @username" autocomplete="off" spellcheck="false" maxlength="40" value="${esc(state.query || '')}" />
            <button type="submit" class="btn btn-primary" ${state.busy ? 'disabled' : ''}>${icon(state.busy ? 'loader-circle' : 'user-plus', state.busy ? 'spin' : '')} ${state.busy ? 'Sending…' : 'Send request'}</button>
          </div>
          <p class="field-help">${icon('info')} <span>Friend codes look like <code>ABCD-2345</code>. If they already sent you a request, this accepts it straight away. ${local.allow_friends ? '' : 'Your own requests are off, so nobody can add you until you turn them on.'}</span></p>
        </form>
        ${incoming.length ? `<section class="friends-section">
          <h4>${icon('inbox')} Friend requests <span class="count-pill">${incoming.length}</span></h4>
          ${incoming.map(requestRow).join('')}
        </section>` : ''}
        <section class="friends-section">
          <h4>${icon('users')} Your friends <span class="count-pill">${friends.length}</span> <small>${state.loading ? 'Refreshing…' : 'This week · focus minutes'}</small></h4>
          <div class="friends-list">${state.loading && !cache ? `<p class="field-help">Loading your friends…</p>` : listHtml}</div>
        </section>
        ${pendingOut}
        <p class="modal-note">${icon('shield-check')} <span>Friends see your name, @username, plan badge, badges you share and your weekly focus time${local.share_study_time ? '' : ' (currently hidden)'}. You can hide any of these in Settings → Profile, or turn the social system off completely. Friends cannot see your cards, notes, tasks or timetable.</span></p>
        <div class="modal-actions friends-foot-actions">
          <button type="button" class="btn btn-secondary" data-action="open-settings" data-tab="profile">${icon('settings')} Profile &amp; privacy settings</button>
          <button type="button" class="btn btn-ghost" data-action="close-modal">Close</button>
        </div>
      </div>
    </div>
  </div>`;
}
