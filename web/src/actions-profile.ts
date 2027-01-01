// Actions, forms and changes for the profile, badges, friends, notifications and own AI key.
import type { App } from './app';
import { checkBadges } from './badges';
import {
  command, fetchAiPlan, fetchSocialMessages, isOnline, loadOwnAiKey, ownAiProvider, saveOwnAiKey, saveAccountCache, sendSocialMessage, socialBlock, socialRemove, socialReport, socialRequest, socialRespond,
  socialSetStatus, socialUnblock, updateAccountProfile,
} from './core';
import { mountIcons } from './icons';
import {
  checkAdminAlerts, checkTaskDigest, clearNotifyHistory, getNotify, loadNotifyHistory, markAllRead, markNotifyRead,
  pushNotification, refreshNotifyDots, removeNotify, removeSocialNotify, replaceNotifyHistory, requestNotifyPermission, saveNotifySettings, syncNativeBackground, syncNativeSchedule,
} from './notifications';
import {
  CURATED_TAGS, afterAccountLoaded, clearSocialCache, loadSocialCache, localProfile, pushLocalProfile, refreshSocial, saveLocalProfile, saveSocialCache, syncStudyActivity,
} from './profileStore';
import type { Route, SocialPayload } from './types';
import { promptPwaInstall } from './pwa';
import { copyText, icon } from './ui';

const MAX_TAGS = 5;
const PROFILE_TOGGLES = ['social_enabled', 'allow_friends', 'share_study_time', 'show_badges', 'private_profile'] as const;
/** Notifications removed by "Clear all", kept for a few seconds so Undo can restore them. */
let pendingCleared: { items: ReturnType<typeof loadNotifyHistory>; at: number } | null = null;
const NOTIFY_TOGGLES = ['enabled', 'updates', 'tasks', 'study', 'social', 'admin'] as const;

function msg(error: unknown): string {
  return error instanceof Error ? error.message : String(error ?? 'Something went wrong.');
}

function field(form: HTMLFormElement, selector: string): string {
  const el = form.querySelector(selector) as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement | null;
  return el ? el.value : '';
}

function showIdentityError(message: string): void {
  const el = document.getElementById('profile-identity-error');
  if (!el) return;
  el.hidden = false;
  el.innerHTML = `${icon('circle-alert')} ${message.replace(/[<>&]/g, '')}`;
  mountIcons();
}

function applySocial(app: App, payload: SocialPayload, fallback = ''): void {
  saveSocialCache(payload);
  const ui = app.ui.friends;
  ui.busy = false;
  ui.error = '';
  ui.loading = false;
  ui.online = true;
  ui.loaded = true;
  ui.message = payload.message || fallback;
  app.render();
  refreshNotifyDots();
}

function failSocial(app: App, error: unknown): void {
  const ui = app.ui.friends;
  ui.busy = false;
  ui.loading = false;
  ui.error = msg(error);
  app.ui.friends.message = '';
  app.render();
}

/** Compress a chosen picture to a small square JPEG so avatars use very little storage. */
async function resizeAvatar(file: File): Promise<string> {
  if (!/^image\/(png|jpeg|webp)$/i.test(file.type)) throw new Error('Choose a JPG, PNG or WebP image.');
  if (file.size > 12 * 1024 * 1024) throw new Error('That picture is larger than 12 MB. Choose a smaller one.');
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Could not read that picture. Try a different image.'));
      image.src = url;
    });
    const size = 192;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('This device cannot resize pictures.');
    const side = Math.min(img.naturalWidth || size, img.naturalHeight || size);
    ctx.drawImage(img, ((img.naturalWidth || side) - side) / 2, ((img.naturalHeight || side) - side) / 2, side, side, 0, 0, size, size);
    for (const quality of [0.85, 0.7, 0.55, 0.45]) {
      const out = canvas.toDataURL('image/jpeg', quality);
      if (out.length <= 150000) return out;
    }
    return canvas.toDataURL('image/jpeg', 0.4);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Open the in-app destination attached to a notification (route or admin panel). */
function openNotifyTarget(app: App, route: string): void {
  const target = route.trim();
  // A notification opened from the inbox is read, so it leaves the inbox while you go to its page.
  if (app.ui.modal === 'notifications') app.ui.modal = null;
  if (!target) {
    app.render();
    return;
  }
  if (target === 'admin') {
    if (!app.ui.account?.is_admin) return;
    app.ui.modal = 'admin';
    app.render();
    void import('./actions-admin').then((m) => m.loadAdmin(app));
    return;
  }
  if (target === 'settings') {
    app.ui.modal = 'settings';
    app.ui.settingsTab = 'profile';
    app.render();
    return;
  }
  if (target === 'friends' || target === 'social') {
    app.ui.friends.report = null;
    openSocialTab(app, 'friends');
    return;
  }
  if (target === 'messages') {
    openSocialTab(app, 'messages');
    return;
  }
  const routes: Route[] = ['home', 'timetable', 'subjects', 'subject', 'study', 'rag', 'knowledge', 'recall', 'papers', 'progress', 'tutor', 'coach', 'notes', 'tasks', 'focus', 'videos', 'answers', 'social'];
  if (routes.includes(target as Route)) app.go(target as Route);
  else app.render();
}

// ----------------------------- social page helpers -----------------------------

/** Show one Social tab (and optionally open a chat). Closes any open dialog. */
function openSocialTab(app: App, tab: 'friends' | 'messages' | 'status' | 'streaks', chatWith = ''): void {
  const s = app.ui.social;
  const sameChat = tab === 'messages' && Boolean(chatWith) && s.chatWith === chatWith;
  if (!sameChat) {
    if (s.sending) s.sending = false;
    s.chatWith = '';
    app.socialMessages = [];
    s.chatDraft = '';
    s.chatError = '';
    s.chatCheckedAt = 0;
  }
  s.tab = tab;
  if (tab === 'messages' && chatWith) s.chatWith = chatWith;
  if (app.ui.account && localProfile(app).social_enabled) void refreshSocial(app);
  if (app.ui.modal || app.ui.route !== 'social') {
    app.ui.modal = null;
    if (app.ui.route !== 'social') app.go('social');
    else app.render();
  } else {
    app.render();
  }
  if (chatWith) void loadChat(app, chatWith);
}

/** Load the conversation with one friend and mark their messages as read. */
async function loadChat(app: App, id: string): Promise<void> {
  const s = app.ui.social;
  s.loadingChat = true;
  s.chatError = '';
  app.render();
  try {
    const messages = await fetchSocialMessages(id);
    if (s.chatWith !== id) return;
    app.socialMessages = messages;
    s.chatCheckedAt = Date.now();
    s.loadingChat = false;
    // The messages are read now: drop their notifications at once, then refresh the counts.
    const hadNotify = loadNotifyHistory().some((n) => n.category === 'social' && n.actor === id);
    loadNotifyHistory()
      .filter((n) => n.category === 'social' && n.actor === id)
      .forEach((n) => removeNotify(n.id));
    if (hadNotify) app.render();
    if (app.ui.route === 'social' && s.tab === 'messages') void refreshSocial(app);
  } catch (error) {
    if (s.chatWith !== id) return;
    s.loadingChat = false;
    s.chatError = msg(error);
    app.render();
  }
}

/** Save or clear the account status line. */
async function saveStatus(app: App, text: string): Promise<void> {
  const s = app.ui.social;
  s.statusBusy = true;
  s.statusError = '';
  app.render();
  try {
    const payload = await socialSetStatus(text);
    saveSocialCache(payload);
    s.statusBusy = false;
    s.statusDraft = '';
    s.statusError = '';
    app.toast(text ? 'Status set for your friends.' : 'Status cleared.', 'success');
    app.render();
    refreshNotifyDots();
  } catch (error) {
    s.statusBusy = false;
    s.statusError = msg(error);
    app.render();
  }
}

// ----------------------------- actions -----------------------------

export async function handleProfileAction(app: App, action: string, target: HTMLElement): Promise<boolean> {
  const ds = target.dataset;
  const id = ds.id || '';
  const ui = app.ui.friends;
  switch (action) {
    case 'pwa-install': {
      const result = await promptPwaInstall();
      if (result === 'ios') app.toast('On iPhone: tap Share, then Add to Home Screen.', 'info');
      else if (result === 'unavailable') app.toast('Use the browser menu: Install app or Add to Home screen.', 'info');
      else if (result === 'accepted') app.toast('Keystone is installing. It will appear with your apps.', 'success');
      else if (result === 'dismissed') app.toast('Install cancelled. You can install again any time.', 'info');
      app.render();
      return true;
    }
    case 'open-friends': {
      ui.message = '';
      ui.error = '';
      ui.report = null;
      openSocialTab(app, 'friends');
      if (app.ui.account && localProfile(app).social_enabled) void syncStudyActivity(app);
      return true;
    }
    case 'social-tab': {
      const tab = ds.tab === 'messages' || ds.tab === 'status' || ds.tab === 'streaks' ? ds.tab : 'friends';
      ui.message = '';
      ui.error = '';
      openSocialTab(app, tab);
      return true;
    }
    case 'social-chat-open':
      if (id) openSocialTab(app, 'messages', id);
      return true;
    case 'social-chat-back':
      openSocialTab(app, 'messages');
      return true;
    case 'social-chat-refresh':
      if (app.ui.social.chatWith) void loadChat(app, app.ui.social.chatWith);
      return true;
    case 'social-status-preset':
      app.ui.social.statusDraft = ds.text || '';
      app.render();
      return true;
    case 'social-status-clear':
      void saveStatus(app, '');
      return true;
    case 'streak-open-social':
      openSocialTab(app, 'streaks');
      return true;
    case 'friend-block': {
      if (!id) return true;
      const name = ds.name || 'this account';
      if (!window.confirm(`Block ${name}? They can no longer send you friend requests or see your profile details. You can unblock them later.`)) return true;
      ui.busy = true;
      ui.error = '';
      ui.message = '';
      app.render();
      try {
        const payload = await socialBlock(id);
        ui.report = null;
        removeSocialNotify({ actor: id });
        applySocial(app, payload);
        app.toast(payload.message || 'Account blocked.', 'success');
      } catch (error) {
        failSocial(app, error);
        app.toast(msg(error), 'error');
      }
      return true;
    }
    case 'friend-unblock': {
      if (!id) return true;
      ui.busy = true;
      ui.error = '';
      ui.message = '';
      app.render();
      try {
        const payload = await socialUnblock(id);
        applySocial(app, payload);
        app.toast(payload.message || 'Account unblocked.', 'success');
      } catch (error) {
        failSocial(app, error);
        app.toast(msg(error), 'error');
      }
      return true;
    }
    case 'friend-report-open': {
      if (!id) return true;
      ui.report = { id, name: ds.name || 'this account', username: ds.username || '' };
      ui.error = '';
      ui.message = '';
      app.render();
      return true;
    }
    case 'friend-report-cancel': {
      ui.report = null;
      app.render();
      return true;
    }
    case 'friends-refresh':
      void refreshSocial(app);
      return true;
    case 'social-enable': {
      saveLocalProfile(app, { social_enabled: true });
      app.toast('Friends are on again. Share your friend code to get started.', 'success');
      app.render();
      void refreshSocial(app);
      return true;
    }
    case 'friend-accept': {
      if (!id) return true;
      ui.busy = true;
      ui.error = '';
      ui.message = '';
      app.render();
      try {
        applySocial(app, await socialRespond(id, true));
      } catch (error) {
        failSocial(app, error);
      }
      return true;
    }
    case 'friend-decline': {
      if (!id) return true;
      ui.busy = true;
      ui.error = '';
      ui.message = '';
      app.render();
      try {
        applySocial(app, await socialRespond(id, false));
      } catch (error) {
        failSocial(app, error);
      }
      return true;
    }
    case 'friend-cancel':
    case 'friend-remove': {
      if (!id) return true;
      if (action === 'friend-remove' && !window.confirm('Remove this friend? They will no longer see your shared study time or badges.')) return true;
      ui.busy = true;
      ui.error = '';
      ui.message = '';
      app.render();
      try {
        applySocial(app, await socialRemove(id));
      } catch (error) {
        failSocial(app, error);
      }
      return true;
    }
    case 'copy-friend-code': {
      const code = ds.code || loadSocialCache()?.me.friend_code || app.ui.account?.profile?.friend_code || '';
      if (!code) {
        app.toast('Your friend code appears once you are signed in and online.', 'info');
        return true;
      }
      const ok = await copyText(code);
      app.toast(ok ? 'Friend code copied. Share it with a classmate.' : 'Could not copy automatically — select the code and copy it.', ok ? 'success' : 'error');
      return true;
    }
    case 'profile-avatar-pick': {
      const input = document.getElementById('profile-avatar-input') as HTMLInputElement | null;
      input?.click();
      return true;
    }
    case 'profile-avatar-clear': {
      saveLocalProfile(app, { avatar: '' });
      app.toast('Profile picture removed.', 'info');
      app.render();
      return true;
    }
    case 'profile-tag-toggle': {
      const tag = ds.tag || '';
      if (!CURATED_TAGS.includes(tag)) return true;
      const current = localProfile(app).tags;
      let next: string[];
      if (current.includes(tag)) next = current.filter((t) => t !== tag);
      else if (current.length >= MAX_TAGS) {
        app.toast(`Choose up to ${MAX_TAGS} profile tags. Tap a selected tag to remove it first.`, 'info');
        return true;
      } else next = [...current, tag];
      saveLocalProfile(app, { tags: next });
      app.render();
      return true;
    }
    case 'ai-own-key-clear': {
      saveOwnAiKey({ enabled: false, provider: 'openai', base_url: '', model: '', api_key: '' });
      app.ui.aiTest = null;
      app.toast('AI key removed from this device.', 'info');
      app.render();
      return true;
    }
    case 'notifications-open': {
      app.ui.modal = 'notifications';
      app.render();
      return true;
    }
    case 'notify-dismiss': {
      // The cross on a notification: remove it from the inbox and the bell count.
      removeNotify(id);
      if (app.ui.modal === 'notifications' || (app.ui.modal === 'settings' && app.ui.settingsTab === 'notifications')) app.render();
      return true;
    }
    case 'open-notify-settings': {
      app.ui.modal = 'settings';
      app.ui.settingsTab = 'notifications';
      app.render();
      return true;
    }
    case 'notify-mark-read': {
      // Mark everything read and remove it: a read notification does not stay in the inbox.
      clearNotifyHistory();
      app.toast('All notifications read.', 'info');
      app.render();
      refreshNotifyDots();
      return true;
    }
    case 'notify-clear': {
      const items = loadNotifyHistory();
      clearNotifyHistory();
      refreshNotifyDots();
      if (items.length > 0) {
        pendingCleared = { items, at: Date.now() };
        app.toast('All notifications cleared.', 'info', { action: 'notify-undo-clear', actionLabel: 'Undo', duration: 8000 });
      } else {
        pendingCleared = null;
        app.toast('All notifications cleared.', 'info');
      }
      app.render();
      return true;
    }
    case 'notify-undo-clear': {
      if (!pendingCleared || Date.now() - pendingCleared.at > 15000) {
        pendingCleared = null;
        app.toast('That undo has expired.', 'info');
        return true;
      }
      const restore = pendingCleared.items;
      pendingCleared = null;
      replaceNotifyHistory(restore);
      refreshNotifyDots();
      app.toast('Notifications restored.', 'success');
      app.render();
      return true;
    }
    case 'notify-clear-social': {
      removeSocialNotify();
      app.render();
      return true;
    }
    case 'notify-test': {
      const granted = await requestNotifyPermission();
      const ok = await pushNotification(
        app,
        'tasks',
        { title: 'Keystone notifications are on', body: 'This is a test. Task reminders, updates, study nudges and friend requests look like this.', route: 'home', tag: 'test' },
        { force: true },
      );
      app.toast(ok ? (granted ? 'Test notification sent.' : 'Test saved in your inbox. Allow notifications on this device to see it outside the app.') : 'Could not send the test.', ok ? 'success' : 'error');
      app.render();
      refreshNotifyDots();
      return true;
    }
    case 'notify-permission': {
      const granted = await requestNotifyPermission();
      app.toast(granted ? 'Notifications allowed on this device.' : 'Permission was not given. You can allow notifications in your device settings.', granted ? 'success' : 'info');
      void syncNativeSchedule();
      app.render();
      return true;
    }
    case 'notify-open-item': {
      const item = getNotify(id);
      if (item?.category === 'social' && item.actor && item.route === 'messages') {
        // Opening a message notification opens that chat; the server marks the message read and
        // the notification is removed as soon as the read state arrives.
        removeNotify(id);
        openSocialTab(app, 'messages', item.actor);
        return true;
      }
      if (id) markNotifyRead(id);
      const route = ds.route || item?.route || '';
      refreshNotifyDots();
      openNotifyTarget(app, route);
      return true;
    }
    default:
      return false;
  }
}

// ----------------------------- changes -----------------------------

export async function handleProfileChange(app: App, el: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement): Promise<boolean> {
  const target = el as HTMLInputElement;
  const kind = target.dataset.change || '';
  if (kind === 'profile-toggle') {
    const key = target.dataset.key || '';
    if (!(PROFILE_TOGGLES as readonly string[]).includes(key)) return true;
    const value = target.checked;
    saveLocalProfile(app, { [key]: value });
    if (key === 'social_enabled') {
      app.toast(value ? 'Friends and study sharing are on.' : 'Friends and study sharing are off. Nobody can add you or see your study time.', 'info');
      if (value) void refreshSocial(app);
      else clearSocialCache();
    } else if (key === 'share_study_time') {
      app.toast(value ? 'Friends can see your weekly focus time.' : 'Your weekly focus time is hidden from friends.', 'info');
      if (value) void syncStudyActivity(app);
    } else if (key === 'allow_friends') {
      app.toast(value ? 'Others can send you friend requests.' : 'Friend requests are off. Nobody can add you right now.', 'info');
    } else if (key === 'private_profile') {
      app.toast(value ? 'Private profile on. Only accepted friends can see your picture, bio, badges and focus time.' : 'Private profile off. People who are not friends yet can see your picture, bio and badges again.', 'info');
    }
    app.render();
    return true;
  }
  if (kind === 'notify-toggle') {
    const key = target.dataset.key || '';
    if (!(NOTIFY_TOGGLES as readonly string[]).includes(key)) return true;
    const value = target.checked;
    saveNotifySettings({ [key]: value });
    if (key === 'enabled' && value) void requestNotifyPermission();
    if (key === 'admin' && value) void checkAdminAlerts(app, { force: true });
    void syncNativeSchedule();
    void syncNativeBackground(app);
    app.render();
    return true;
  }
  if (kind === 'notify-hour') {
    const key = target.dataset.key || '';
    const hour = Math.min(23, Math.max(0, Math.round(Number(target.value) || 0)));
    if (key === 'quietStart' || key === 'quietEnd' || key === 'taskHour') {
      saveNotifySettings({ [key]: hour });
      void syncNativeSchedule();
      void syncNativeBackground(app);
      app.render();
    }
    return true;
  }
  if (kind === 'ai-own-provider') return true; // handled in handleProfileInput
  return false;
}

/** Live handling for the own-key provider picker (selects fire both input and change). */
export function handleProfileInput(app: App, el: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement): boolean {
  const socialInput = (el as HTMLInputElement).dataset?.socialInput || '';
  if (socialInput === 'chat') {
    app.ui.social.chatDraft = el.value;
    return true;
  }
  if (socialInput === 'status') {
    app.ui.social.statusDraft = el.value;
    return true;
  }
  const kind = (el as HTMLInputElement).dataset?.change || '';
  if (kind === 'ai-own-provider' && el instanceof HTMLSelectElement) {
    const preset = ownAiProvider(el.value);
    const form = el.closest('form');
    const url = form?.querySelector('#ai-own-base') as HTMLInputElement | null;
    const model = form?.querySelector('#ai-own-model') as HTMLInputElement | null;
    // Reset the URL and model to the chosen provider so a stale OpenAI URL never stays in the form.
    if (url) {
      url.value = preset.base_url;
      url.placeholder = preset.key === 'omniroute' ? 'https://your-public-omniroute-address/v1' : preset.base_url || 'https://api.your-provider.com/v1';
    }
    if (model) model.value = preset.model;
    const note = form?.querySelector('#ai-own-note') as HTMLElement | null;
    if (note) {
      const label = note.querySelector('span') || note;
      label.textContent = preset.note || '';
      note.hidden = !preset.note;
    }
    return true;
  }
  return false;
}

// ----------------------------- forms -----------------------------

export async function handleProfileForm(app: App, form: HTMLFormElement): Promise<boolean> {
  const which = form.dataset.form || '';
  const ui = app.ui.friends;
  if (which === 'social-status') {
    if (!app.ui.account) return true;
    const s = app.ui.social;
    const input = form.querySelector('#social-status-input') as HTMLInputElement | null;
    const raw = (input?.value || '').trim();
    if (!raw) {
      s.statusError = 'Type a status first, or press Clear to remove your current status.';
      s.statusDraft = '';
      app.render();
      return true;
    }
    if (raw.length > 80) {
      s.statusError = 'Keep your status to 80 characters or fewer.';
      s.statusDraft = raw.slice(0, 80);
      app.render();
      return true;
    }
    if (!isOnline()) {
      s.statusError = 'You are offline. Statuses need a connection — try again when you reconnect.';
      s.statusDraft = raw;
      app.render();
      return true;
    }
    s.statusDraft = '';
    await saveStatus(app, raw);
    return true;
  }
  if (which === 'social-message') {
    if (!app.ui.account) return true;
    const s = app.ui.social;
    const to = field(form, 'input[name="to"]').trim() || s.chatWith;
    const input = form.querySelector('#social-chat-input') as HTMLInputElement | null;
    const raw = (input?.value || '').trim();
    if (!to) return true;
    if (!raw) {
      s.chatError = 'Type a message first.';
      app.render();
      return true;
    }
    if (raw.length > 500) {
      s.chatError = 'Messages can be up to 500 characters.';
      s.chatDraft = raw.slice(0, 500);
      app.render();
      return true;
    }
    if (!isOnline()) {
      s.chatError = 'You are offline. Messages need a connection — try again when you reconnect.';
      s.chatDraft = raw;
      app.render();
      return true;
    }
    s.sending = true;
    s.chatDraft = raw;
    s.chatError = '';
    app.render();
    try {
      const sent = await sendSocialMessage(to, raw);
      if (s.chatWith === to) {
        if (!app.socialMessages.some((m) => m.id === sent.id)) app.socialMessages = [...app.socialMessages, sent];
        s.chatDraft = '';
        s.chatCheckedAt = Date.now();
        void refreshSocial(app);
      }
      s.sending = false;
      s.chatError = '';
      app.render();
    } catch (error) {
      s.sending = false;
      if (s.chatWith === to) s.chatError = msg(error);
      app.render();
    }
    return true;
  }
  if (which === 'friends-add') {
    if (!app.ui.account) {
      app.toast('Sign in or create an account to add friends.', 'info');
      return true;
    }
    const input = form.querySelector('#friend-add-input') as HTMLInputElement | null;
    const query = (input?.value || ui.query || '').trim();
    ui.query = query;
    if (!query) {
      ui.error = 'Enter a friend code or @username first.';
      ui.message = '';
      app.render();
      return true;
    }
    if (!isOnline()) {
      ui.error = 'You are offline. Friend requests need a connection — try again when you reconnect.';
      ui.message = '';
      app.render();
      return true;
    }
    ui.busy = true;
    ui.error = '';
    ui.message = '';
    app.render();
    try {
      const payload = await socialRequest(query);
      ui.query = '';
      applySocial(app, payload);
      app.toast(payload.message || 'Friend request sent.', 'success');
    } catch (error) {
      failSocial(app, error);
      app.toast(msg(error), 'error');
    }
    return true;
  }
  if (which === 'friend-report') {
    if (!app.ui.account) return true;
    const report = ui.report;
    const id = field(form, 'input[name="id"]').trim() || report?.id || '';
    const reason = field(form, 'select[name="reason"]').trim() || 'other';
    const note = field(form, 'textarea[name="note"]').trim().slice(0, 500);
    if (!id) return true;
    if (!isOnline()) {
      ui.error = 'You are offline. Reports need a connection — try again when you reconnect.';
      ui.message = '';
      app.render();
      return true;
    }
    ui.busy = true;
    ui.error = '';
    ui.message = '';
    app.render();
    try {
      const payload = await socialReport(id, reason, note);
      ui.report = null;
      applySocial(app, payload);
      app.toast(payload.message || 'Report sent. Thank you.', 'success');
    } catch (error) {
      failSocial(app, error);
      app.toast(msg(error), 'error');
    }
    return true;
  }
  if (which === 'profile-identity') {
    const errEl = document.getElementById('profile-identity-error');
    if (errEl) errEl.hidden = true;
    const bio = field(form, '#profile-bio-input').trim().slice(0, 160);
    const name = field(form, '#profile-name-input').trim();
    const username = field(form, '#profile-username-input').trim().replace(/^@/, '');
    const account = app.ui.account;
    if (!account) {
      saveLocalProfile(app, { bio });
      app.toast(bio ? 'Bio saved on this device.' : 'Profile saved.', 'success');
      app.render();
      return true;
    }
    if (!name) {
      showIdentityError('Enter a display name.');
      return true;
    }
    const currentUsername = (account.user.username || '').trim();
    // An account made before usernames were sanitised can keep its old handle unchanged.
    const usernameUnchanged = username.toLowerCase() === currentUsername.toLowerCase();
    if (!usernameUnchanged && !/^[A-Za-z0-9_.-]{3,24}$/.test(username)) {
      showIdentityError('Usernames use 3–24 letters, numbers, dots, dashes or underscores.');
      return true;
    }
    // Save locally first so the bio and picture stay consistent even offline.
    saveLocalProfile(app, { bio });
    if (!isOnline()) {
      app.toast('You are offline. Your bio is saved on this device. Name and username changes need a connection.', 'info');
      app.render();
      return true;
    }
    try {
      const payload = await updateAccountProfile({ name, username, bio });
      saveAccountCache(payload);
      app.applyAccountPayload({ ...payload, token: undefined });
      // Keep the desk profile name in step with the account, so the greeting, avatar and the
      // synced workspace all show the new name at once.
      if (app.ws.profile && app.ws.profile.name !== name) {
        try {
          const res = command<{ profile: unknown }>('update_profile_name', { name });
          app.applyState(res.state);
          app.refreshAnalytics();
          app.scheduleCloudSync();
        } catch (error) {
          console.warn('Could not copy the new name to the desk profile', error);
        }
      }
      app.toast('Profile saved.', 'success');
      app.render();
    } catch (error) {
      showIdentityError(msg(error));
    }
    return true;
  }
  if (which === 'profile-ai-key') {
    const provider = ownAiProvider(field(form, '#ai-own-provider')).key;
    const baseUrl = field(form, '#ai-own-base').trim();
    const model = field(form, '#ai-own-model').trim();
    const apiKey = field(form, '#ai-own-key').trim();
    if (!baseUrl || !model || !apiKey) {
      app.toast('Add your base URL, model and API key to save your own AI key.', 'error');
      return true;
    }
    if (!/^https:\/\//i.test(baseUrl)) {
      app.toast('Your base URL must start with https://.', 'error');
      return true;
    }
    saveOwnAiKey({ enabled: true, provider, base_url: baseUrl, model, api_key: apiKey });
    app.ui.aiTest = null;
    app.toast('API key saved on this device only. AI requests go straight to your provider.', 'success');
    app.render();
    return true;
  }
  return false;
}

/** Hidden avatar file input change handler (called from handleChange for #profile-avatar-input). */
export async function handleAvatarFile(app: App, file: File): Promise<void> {
  try {
    const dataUrl = await resizeAvatar(file);
    saveLocalProfile(app, { avatar: dataUrl });
    app.toast('Profile picture updated.', 'success');
  } catch (error) {
    app.toast(msg(error), 'error');
  }
  app.render();
}

// ----------------------------- boot helpers -----------------------------

/** After boot or sign-in: sync badges, queued profile edits, study time and friends. */
export async function profileBoot(app: App): Promise<void> {
  if (!app.ws.profile || app.ui.onboarding || app.ui.authGate) return;
  checkBadges(app);
  if (!app.ui.account) {
    if (app.ui.route === 'social' || app.ui.modal === 'settings' || app.ui.modal === 'streak') app.render();
    return;
  }
  await afterAccountLoaded(app);
  // Only admin accounts use the server AI plan; everyone else uses their own key.
  if (app.ui.account.is_admin) {
    const plan = await fetchAiPlan();
    if (plan && app.ui.account) {
      app.ui.account.plan = plan;
      if (app.ui.modal === 'settings' && app.ui.settingsTab === 'ai' && !app.isTyping()) app.render();
    }
  }
}

/** After reconnecting: push offline profile edits and refresh the social snapshot. */
export function profileOnReconnect(app: App): void {
  if (!app.ws.profile || app.ui.onboarding || app.ui.authGate) return;
  checkBadges(app);
  if (!app.ui.account) return;
  void pushLocalProfile(app);
  void syncStudyActivity(app);
  void refreshSocial(app);
  void checkAdminAlerts(app);
}

/** Runs when the app returns to the foreground: lightweight task reminder catch-up. */
export function notificationsOnForeground(app: App): void {
  void checkTaskDigest(app);
  if (app.ui.modal === 'notifications' || app.ui.modal === 'settings' || app.ui.modal === 'streak' || app.ui.route === 'social') app.render();
  refreshNotifyDots();
}

