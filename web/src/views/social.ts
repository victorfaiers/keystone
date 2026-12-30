import type { App } from '../app';
import { isOnline } from '../core';
import { badgeById } from '../badges';
import { loadPomo } from '../pomodoro';
import { avatarContent, focusMinutesThisWeek, focusWeekDays, loadSocialCache, localProfile, roleChip } from '../profileStore';
import { studyStats } from '../studyStats';
import type { SocialPayload, SocialPerson } from '../types';
import { dateKey, esc, fmtRelative, icon, plural } from '../ui';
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

function friendStreakChip(person: SocialPerson): string {
  const days = Number(person.friend_streak_days) || 0;
  if (days < 1) return '';
  return `<span class="friend-streak is-together" title="Days in a row when you both studied">${icon('flame')} ${plural(days, 'day')} together</span>`;
}

function rankBadge(rank: number): string {
  if (rank < 1) return '<span class="friend-rank is-hidden">—</span>';
  const tone = rank <= 3 ? `is-top is-top-${rank}` : '';
  return `<span class="friend-rank ${tone}" aria-label="Rank ${rank}">${rank}</span>`;
}

// ----------------------------- small time helpers -----------------------------

function clock(ms: number): string {
  try {
    return new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

function dayLabel(ms: number): string {
  const d = new Date(ms);
  const now = new Date();
  const today = dateKey(now.getTime());
  const key = dateKey(ms);
  if (key === today) return 'Today';
  const y = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  if (key === dateKey(y.getTime())) return 'Yesterday';
  try {
    return d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  } catch {
    return key;
  }
}

function shortAgo(ms?: number | null): string {
  if (!ms) return '';
  const diff = Math.max(0, Date.now() - ms);
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return fmtRelative(ms);
}

// ----------------------------- friends tab -----------------------------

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
        <div class="friend-name"><strong>${esc(person.name)}</strong> ${roleChip(person.role)} ${streakChip(person)} ${friendStreakChip(person)} ${friendBadges(person)}</div>
        <small class="friend-handle">@${esc(person.username)}${person.private_profile ? ' · private profile' : ''}${person.badges_hidden && !person.private_profile ? ' · badges hidden' : ''}</small>
        <div class="friend-time">${timeHtml}</div>
      </div>
      <div class="friend-row-actions">
        <button type="button" class="icon-btn bordered friend-chat-btn" data-action="social-chat-open" data-id="${esc(person.id)}" aria-label="Message ${esc(person.name)}" title="Message">${icon('message-square')}</button>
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
            <option value="inappropriate">Inappropriate name, picture, bio or message</option>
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

function friendsTab(app: App, account: NonNullable<App['ui']['account']>, cache: SocialPayload | null, local: ReturnType<typeof localProfile>): string {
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
  return `${state.error ? `<div class="ai-test-result is-error">${icon('circle-alert')} <span>${esc(state.error)}</span></div>` : ''}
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
    <p class="modal-note">${icon('shield-check')} <span>Friends see your name, @username, plan badge, badges you share${local.private_profile ? ' (only after you accept them)' : ''}, your status for 24 hours and your weekly focus time${local.share_study_time ? '' : ' (currently hidden)'}. You can hide any of these in Settings → Profile, block or report anyone, or turn the social system off completely. Friends cannot see your cards, notes, tasks or timetable.</span></p>
    <div class="modal-actions friends-foot-actions">
      <button type="button" class="btn btn-secondary" data-action="open-settings" data-tab="profile">${icon('settings')} Profile &amp; privacy settings</button>
      <button type="button" class="btn btn-secondary" data-action="social-tab" data-tab="messages">${icon('message-square')} Open messages</button>
    </div>`;
}

// ----------------------------- messages tab -----------------------------

function chatPane(app: App, friend: SocialPerson): string {
  const s = app.ui.social;
  const messages = [...app.socialMessages].sort((a, b) => a.at - b.at);
  let lastDay = '';
  const bubbles = messages.map((m) => {
    const day = dayLabel(m.at);
    const sep = day !== lastDay ? `<div class="chat-day"><span>${esc(day)}</span></div>` : '';
    lastDay = day;
    return `${sep}<div class="chat-bubble-row ${m.from_me ? 'is-me' : 'is-them'}"><div class="chat-bubble">${esc(m.body)}<time datetime="${new Date(m.at).toISOString()}">${esc(clock(m.at))}</time></div></div>`;
  }).join('');
  const empty = s.loadingChat
    ? `<p class="field-help chat-loading">${icon('loader-circle', 'spin')} Loading messages…</p>`
    : `<div class="chat-empty is-inline"><span class="friends-empty-icon">${icon('message-square')}</span><h3>Say hello</h3><p>Messages with ${esc(friend.name)} appear here. Agree a revision slot or share what you are studying today.</p></div>`;
  const together = Number(friend.friend_streak_days) || 0;
  const weekText = friend.sharing && typeof friend.week_minutes === 'number' ? `${esc(formatFocusMinutes(friend.week_minutes))} this week` : 'study time private';
  return `<header class="chat-head">
      <button type="button" class="icon-btn bordered chat-back" data-action="social-chat-back" aria-label="Back to messages">${icon('arrow-left')}</button>
      ${personAvatar(friend)}
      <div class="chat-head-main"><strong>${esc(friend.name)}</strong><small>@${esc(friend.username)} · ${weekText}${together > 0 ? ` · ${icon('flame')} ${plural(together, 'day')} together` : ''}</small></div>
      <button type="button" class="btn btn-ghost btn-sm chat-head-streak" data-action="social-tab" data-tab="streaks">${icon('flame')} Streaks</button>
    </header>
    <div class="chat-overflow" id="social-chat-messages" aria-live="polite">
      ${s.chatError ? `<div class="ai-test-result is-error">${icon('circle-alert')} <span>${esc(s.chatError)}</span></div>` : ''}
      ${s.chatNotice ? `<div class="ai-test-result is-ok">${icon('circle-check')} <span>${esc(s.chatNotice)}</span></div>` : ''}
      ${messages.length ? bubbles : empty}
    </div>
    <form class="chat-form" data-form="social-message">
      <input type="hidden" name="to" value="${esc(friend.id)}" />
      <label class="sr-only" for="social-chat-input">Message ${esc(friend.name)}</label>
      <input class="input" id="social-chat-input" name="body" type="text" maxlength="500" autocomplete="off" placeholder="Message @${esc(friend.username)}" value="${esc(s.chatDraft)}" data-social-input="chat" ${s.sending ? 'disabled' : ''} />
      <button type="submit" class="btn btn-primary" ${s.sending ? 'disabled' : ''}>${icon(s.sending ? 'loader-circle' : 'send', s.sending ? 'spin' : '')} ${s.sending ? 'Sending…' : 'Send'}</button>
    </form>
    <p class="field-help chat-hint">${icon('lock')} <span>Only you and ${esc(friend.name)} can read these messages. Be kind — you can report or block this friend.</span></p>`;
}

function messagesTab(app: App, cache: SocialPayload | null): string {
  const friends = cache?.friends || [];
  const s = app.ui.social;
  const totalUnread = friends.reduce((n, f) => n + (Number(f.unread) || 0), 0);
  const sorted = [...friends].sort((a, b) => (b.last_message_at || 0) - (a.last_message_at || 0) || a.name.localeCompare(b.name));
  const list = sorted.length
    ? sorted.map((f) => {
        const unread = Number(f.unread) || 0;
        const active = s.chatWith === f.id;
        const preview = f.last_message ? `${f.last_message_from_me ? 'You: ' : ''}${f.last_message}` : 'No messages yet. Say hi.';
        return `<button type="button" class="chat-list-row ${active ? 'is-active' : ''} ${unread ? 'has-unread' : ''}" data-action="social-chat-open" data-id="${esc(f.id)}" aria-label="Chat with ${esc(f.name)}${unread ? `, ${plural(unread, 'unread message')}` : ''}">
            ${personAvatar(f)}
            <span class="chat-list-main">
              <span class="chat-list-name"><strong>${esc(f.name)}</strong>${unread ? `<span class="chat-unread">${unread > 9 ? '9+' : unread}</span>` : ''}<small>${f.last_message_at ? esc(shortAgo(f.last_message_at)) : ''}</small></span>
              <small class="chat-list-preview">${esc(preview)}</small>
            </span>
          </button>`;
      }).join('')
    : `<div class="friends-empty is-small">
        <span class="friends-empty-icon">${icon('message-square')}</span>
        <h3>No friends to message yet</h3>
        <p>Add a friend first, then chat here. Messages are private between you and one friend.</p>
        <button type="button" class="btn btn-primary btn-sm" data-action="social-tab" data-tab="friends">${icon('users')} Go to Friends</button>
      </div>`;
  const friend = friends.find((f) => f.id === s.chatWith) || null;
  const pane = friend
    ? chatPane(app, friend)
    : `<div class="chat-empty"><span class="friends-empty-icon">${icon('message-square')}</span><h3>Your messages</h3><p>Choose a friend to read and send messages. Messages are private: only you and that friend can see them.</p>${totalUnread ? `<p class="field-help">${icon('inbox')} <span>You have ${plural(totalUnread, 'unread message')}.</span></p>` : ''}</div>`;
  return `<div class="social-messages ${friend ? 'has-chat' : ''}">
      <aside class="social-chat-list" aria-label="Friends">${list}</aside>
      <section class="social-chat-pane" aria-label="Conversation">${pane}</section>
    </div>`;
}

// ----------------------------- status tab -----------------------------

const STATUS_PRESETS = ['Revising now', 'In a mock exam', 'Focus sprint', 'Taking a break', 'Ask me for help'];

function statusTab(app: App, cache: SocialPayload | null): string {
  const s = app.ui.social;
  const myStatus = cache?.me.status || '';
  const myStatusAt = cache?.me.status_at || null;
  const friends = (cache?.friends || []).filter((f) => Boolean(f.status && f.status.trim()));
  return `<div class="social-status-grid">
      <section class="social-card">
        <h3>${icon('message-square')} Your status</h3>
        <p class="field-help"><span>What are you studying right now? Your status shows to your friends for 24 hours, then it disappears by itself.</span></p>
        ${myStatus
          ? `<div class="my-status-preview">
              <span class="status-dot" aria-hidden="true"></span>
              <div><strong>${esc(myStatus)}</strong><small>${myStatusAt ? `Set ${esc(shortAgo(myStatusAt))} · disappears within 24 hours` : 'Visible for 24 hours'}</small></div>
              <button type="button" class="btn btn-ghost btn-sm" data-action="social-status-clear" ${s.statusBusy ? 'disabled' : ''}>${icon('x')} Clear</button>
            </div>`
          : `<p class="field-help"><em>No status set.</em></p>`}
        <form class="modal-form social-status-form" data-form="social-status">
          <div class="field">
            <label class="field-label" for="social-status-input">New status</label>
            <input class="input" id="social-status-input" name="text" type="text" maxlength="80" autocomplete="off" placeholder="${myStatus ? `Change status (now: ${myStatus})` : 'e.g. Revising Biology Paper 1'}" value="${esc(s.statusDraft)}" data-social-input="status" ${s.statusBusy ? 'disabled' : ''} />
            <small class="field-hint">Up to 80 characters · only accepted friends can see it</small>
          </div>
          <div class="status-presets" aria-label="Status ideas">
            ${STATUS_PRESETS.map((p) => `<button type="button" class="chip-btn" data-action="social-status-preset" data-text="${esc(p)}">${esc(p)}</button>`).join('')}
          </div>
          ${s.statusError ? `<div class="ai-test-result is-error" role="alert">${icon('circle-alert')} <span>${esc(s.statusError)}</span></div>` : ''}
          <div class="modal-actions">
            <button type="submit" class="btn btn-primary" ${s.statusBusy ? 'disabled' : ''}>${icon(s.statusBusy ? 'loader-circle' : 'check', s.statusBusy ? 'spin' : '')} ${s.statusBusy ? 'Saving…' : 'Set status'}</button>
          </div>
        </form>
      </section>
      <section class="social-card">
        <h3>${icon('users')} Friends' statuses <span class="count-pill">${friends.length}</span></h3>
        ${friends.length
          ? `<div class="status-list">${friends.map((f) => `<div class="status-row">
              ${personAvatar(f)}
              <div class="status-main">
                <div class="friend-name"><strong>${esc(f.name)}</strong> ${roleChip(f.role)}</div>
                <p class="status-text">${esc(f.status || '')}</p>
                <small class="friend-handle">${f.status_at ? esc(shortAgo(f.status_at)) : ''}</small>
              </div>
            </div>`).join('')}</div>`
          : `<div class="friends-empty is-small"><span class="friends-empty-icon">${icon('message-square')}</span><h3>No statuses right now</h3><p>When your friends set a status, it shows here for 24 hours. Set yours so they know what you are working on.</p></div>`}
      </section>
    </div>`;
}

// ----------------------------- streaks tab -----------------------------

function friendStreakRow(f: SocialPerson, myStudiedToday: boolean): string {
  const days = Number(f.friend_streak_days) || 0;
  const best = Number(f.friend_streak_best) || 0;
  const hidden = f.sharing === false || f.week_minutes === null || f.week_minutes === undefined;
  let hint: string;
  if (hidden) hint = 'Friend streak hidden — one of you has study sharing turned off.';
  else if (!myStudiedToday && !f.friend_studied_today) hint = 'Neither of you has studied today yet. Study 1 minute to start a streak.';
  else if (!myStudiedToday) hint = `${f.name} studied today. Study 1 minute to keep the streak alive.`;
  else if (!f.friend_studied_today) hint = `You studied today. ${f.name} needs to study 1 minute to keep the streak alive.`;
  else if (days > 0) hint = 'You both studied today — the streak is safe for today.';
  else hint = 'You both studied today. Come back tomorrow to start a streak.';
  return `<div class="friend-row friend-streak-row">
      ${personAvatar(f)}
      <div class="friend-main">
        <div class="friend-name"><strong>${esc(f.name)}</strong> ${roleChip(f.role)}</div>
        <small class="friend-handle">${esc(hint)}</small>
      </div>
      <div class="friend-streak-side">
        <span class="friend-streak ${days > 0 ? '' : 'is-cold'}" title="Days in a row when you both studied">${icon('flame')} ${days}d</span>
        <small>${best > 0 ? `best ${best}d` : 'no streak yet'}</small>
      </div>
    </div>`;
}

function streaksTab(app: App, cache: SocialPayload | null): string {
  const stats = studyStats(app);
  const myDays = Math.max(stats.streak_days, Number(cache?.me.streak_days) || 0);
  const best = Math.max(stats.best_streak, Number(cache?.me.best_streak) || 0);
  const week = focusWeekDays(app);
  const weekMax = Math.max(1, ...week.map((d) => d.minutes));
  const todayMin = Math.max(stats.today_minutes, Number(cache?.me.today_minutes) || 0);
  const weekMin = Math.max(stats.week_minutes, focusMinutesThisWeek(app), Number(cache?.me.study_minutes) || 0);
  const iStudiedToday = Boolean(cache?.me.studied_today) || todayMin > 0;
  const friends = [...(cache?.friends || [])].sort((a, b) => (Number(b.friend_streak_days) || 0) - (Number(a.friend_streak_days) || 0));
  return `<div class="streak-grid">
      <section class="social-card streak-me-card">
        <h3>${icon('flame')} Your personal streak</h3>
        <div class="streak-hero">
          <span class="streak-flame">${icon('flame')}</span>
          <div><strong class="streak-number">${myDays}</strong><small>${myDays === 1 ? 'day' : 'days'} in a row</small></div>
          <span class="streak-best">${icon('trophy')} Best: ${plural(best, 'day')}</span>
        </div>
        <p class="field-help">${iStudiedToday ? `${icon('circle-check')} <span>You studied today — your streak is safe.</span>` : `${icon('clock')} <span>Study for at least 1 minute (one focus session) today to keep your streak.</span>`}</p>
        <div class="streak-stats">
          <div><strong>${esc(formatFocusMinutes(todayMin))}</strong><small>focused today</small></div>
          <div><strong>${esc(formatFocusMinutes(weekMin))}</strong><small>this week</small></div>
          <div><strong>${stats.total_sessions}</strong><small>focus sessions</small></div>
        </div>
        <div class="streak-week" aria-label="Focus time this week">
          ${week.map((d) => `<span class="streak-week-col ${d.today ? 'is-today' : ''}" title="${esc(d.label)}: ${esc(formatFocusMinutes(d.minutes))}"><span class="streak-week-bar" style="height:${Math.round((d.minutes / weekMax) * 100)}%"></span><small>${esc(d.label[0])}</small></span>`).join('')}
        </div>
        <div class="modal-actions">
          <button type="button" class="btn btn-secondary btn-sm" data-action="go" data-route="focus">${icon('timer')} Start a focus session</button>
        </div>
      </section>
      <section class="social-card">
        <h3>${icon('users')} Friend streaks <span class="count-pill">${friends.length}</span></h3>
        <p class="field-help"><span>A friend streak counts the days in a row when you and a friend both log focus time. Keep yours alive by studying at least 1 minute today.</span></p>
        ${friends.length
          ? `<div class="friend-streak-list">${friends.map((f) => friendStreakRow(f, iStudiedToday)).join('')}</div>`
          : `<div class="friends-empty is-small"><span class="friends-empty-icon">${icon('users')}</span><h3>No friend streaks yet</h3><p>Add a friend and study on the same day to start a friend streak together.</p><button type="button" class="btn btn-primary btn-sm" data-action="social-tab" data-tab="friends">${icon('user-plus')} Go to Friends</button></div>`}
      </section>
    </div>`;
}

// ----------------------------- page -----------------------------

/** Social page: friends, messages, statuses and friend streaks in one place. */
export function renderSocial(app: App): string {
  const account = app.ui.account;
  const local = localProfile(app);
  const social = app.ui.social;
  const state = app.ui.friends;
  const header = `<header class="page-head social-head">
      <div>
        <p class="eyebrow">Social</p>
        <h1 class="page-title">Study <em>together.</em></h1>
        <p class="page-sub">Friends, messages, statuses and streaks — all in one place.</p>
      </div>
      <div class="head-actions">
        ${account && local.social_enabled ? `<button type="button" class="btn btn-ghost btn-sm" data-action="friends-refresh" ${state.loading ? 'disabled' : ''}>${icon('refresh-cw', state.loading ? 'spin' : '')} ${state.loading ? 'Refreshing…' : 'Refresh'}</button>` : ''}
      </div>
    </header>`;
  if (!account) {
    return `<div class="view social-view">
      ${header}
      <div class="social-card friends-empty social-empty-card">
        <span class="friends-empty-icon">${icon('handshake')}</span>
        <h3>Friends need an account</h3>
        <p>Log in or create a free account to add friends by code or @username, send messages, set a status and build friend streaks together. Your profile picture, tags and badges work without an account.</p>
        <div class="modal-actions">
          <button type="button" class="btn btn-primary" data-action="open-login">${icon('log-in')} Log in</button>
          <button type="button" class="btn btn-secondary" data-action="open-register">${icon('user-plus')} Create account</button>
          <button type="button" class="btn btn-ghost" data-action="open-settings" data-tab="profile">${icon('settings')} Edit my profile</button>
        </div>
      </div>
    </div>`;
  }
  if (!local.social_enabled) {
    return `<div class="view social-view">
      ${header}
      <div class="social-card friends-empty social-empty-card">
        <span class="friends-empty-icon">${icon('users')}</span>
        <h3>Friends are turned off</h3>
        <p>Nobody can send you requests or messages, and your study time stays private. Turn the social system back on whenever you like.</p>
        <div class="modal-actions">
          <button type="button" class="btn btn-primary" data-action="social-enable">${icon('users')} Turn friends on</button>
          <button type="button" class="btn btn-secondary" data-action="open-settings" data-tab="profile">${icon('settings')} Open settings</button>
        </div>
      </div>
    </div>`;
  }
  const cache = loadSocialCache();
  const unread = Number(cache?.me.unread_messages) || 0;
  const incoming = cache?.incoming.length || 0;
  const tabs: { id: typeof social.tab; label: string; icon: string; badge: number }[] = [
    { id: 'friends', label: 'Friends', icon: 'users', badge: incoming },
    { id: 'messages', label: 'Messages', icon: 'message-square', badge: unread },
    { id: 'status', label: 'Status', icon: 'sparkles', badge: 0 },
    { id: 'streaks', label: 'Streaks', icon: 'flame', badge: 0 },
  ];
  const tabBar = `<div class="social-tabs" role="tablist" aria-label="Social sections">
      ${tabs.map((t) => `<button type="button" class="social-tab ${social.tab === t.id ? 'is-active' : ''}" data-action="social-tab" data-tab="${t.id}" role="tab" aria-selected="${social.tab === t.id}">${icon(t.icon)} <span>${t.label}</span>${t.badge > 0 ? `<span class="count-pill">${t.badge > 9 ? '9+' : t.badge}</span>` : ''}</button>`).join('')}
    </div>`;
  let body = '';
  if (social.tab === 'messages') body = messagesTab(app, cache);
  else if (social.tab === 'status') body = statusTab(app, cache);
  else if (social.tab === 'streaks') body = streaksTab(app, cache);
  else body = friendsTab(app, account, cache, local);
  return `<div class="view social-view">
      ${header}
      ${tabBar}
      <div class="social-body" role="tabpanel">${body}</div>
    </div>`;
}

// ----------------------------- streak details modal -----------------------------

/** Streak details modal, opened from the streak chip at the top of the app. */
export function renderStreakModal(app: App): string {
  const stats = studyStats(app);
  const cache = loadSocialCache();
  const days = Math.max(stats.streak_days, Number(cache?.me.streak_days) || 0);
  const best = Math.max(stats.best_streak, Number(cache?.me.best_streak) || 0);
  const today = Math.max(stats.today_minutes, Number(cache?.me.today_minutes) || 0);
  const week = Math.max(stats.week_minutes, focusMinutesThisWeek(app), Number(cache?.me.study_minutes) || 0);
  const log = loadPomo().log.filter((s) => s.mode === 'focus');
  const byDay = new Map<string, number>();
  for (const s of log) {
    const k = dateKey(s.at);
    byDay.set(k, (byDay.get(k) || 0) + Math.max(0, Math.round(s.minutes)));
  }
  const now = new Date();
  const cells: string[] = [];
  for (let i = 27; i >= 0; i -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    const m = byDay.get(dateKey(d.getTime())) || 0;
    const level = m <= 0 ? 0 : m < 10 ? 1 : m < 25 ? 2 : m < 50 ? 3 : 4;
    const label = `${d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}: ${m > 0 ? `${plural(m, 'minute')} focused` : 'no focus logged'}`;
    cells.push(`<span class="streak-cell level-${level} ${i === 0 ? 'is-today' : ''}" title="${esc(label)}" aria-label="${esc(label)}"></span>`);
  }
  const studiedToday = today > 0 || Boolean(cache?.me.studied_today);
  return `<div class="modal-backdrop" data-action="modal-backdrop">
    <div class="modal streak-modal" role="dialog" aria-modal="true" aria-label="Study streak">
      ${modalHeader('Study streak', 'Your <em>streak.</em>')}
      <div class="modal-body">
        <div class="streak-hero is-large">
          <span class="streak-flame">${icon('flame')}</span>
          <div><strong class="streak-number">${days}</strong><small>${days === 1 ? 'day' : 'days'} in a row</small></div>
          <span class="streak-best">${icon('trophy')} Best: ${plural(best, 'day')}</span>
        </div>
        <p class="streak-lede">${studiedToday ? `${icon('circle-check')} <span>You studied today. Your streak is safe until tomorrow.</span>` : `${icon('clock')} <span>You have not logged focus time today. One focus session keeps your streak going.</span>`}</p>
        <div class="streak-stats">
          <div><strong>${esc(formatFocusMinutes(today))}</strong><small>focused today</small></div>
          <div><strong>${esc(formatFocusMinutes(week))}</strong><small>this week</small></div>
          <div><strong>${stats.total_sessions}</strong><small>focus sessions</small></div>
        </div>
        <div class="streak-calendar-head"><strong>Last 28 days</strong><span class="streak-legend"><i class="streak-cell level-0"></i><i class="streak-cell level-1"></i><i class="streak-cell level-2"></i><i class="streak-cell level-3"></i><i class="streak-cell level-4"></i> more</span></div>
        <div class="streak-calendar" role="img" aria-label="Focus activity over the last 28 days">${cells.join('')}</div>
        <p class="field-help">${icon('info')} <span>A streak day is any day with at least 1 minute of focus time. Focus sessions on every device count.</span></p>
        <div class="modal-actions">
          <button type="button" class="btn btn-secondary" data-action="streak-open-social">${icon('users')} Friend streaks</button>
          <button type="button" class="btn btn-primary" data-action="go" data-route="focus">${icon('timer')} Start focus</button>
        </div>
      </div>
    </div>
  </div>`;
}
