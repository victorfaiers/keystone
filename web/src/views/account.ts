// Account security, email choices and "What's new" panels and dialogs.
import type { App } from '../app';
import type { EmailPrefs } from '../types';
import { esc, fmtRelative, icon } from '../ui';
import { modalHeader } from './sync';

// ----------------------------- HTTPS + privacy dialog -----------------------------

/** Small dialog opened from "Learn more" on the log in screen. Explains HTTPS and data safety simply. */
export function renderSecurityInfoModal(_app: App): string {
  return `<div class="modal-backdrop" data-action="modal-backdrop">
    <div class="modal modal-md security-info-modal" role="dialog" aria-modal="true" aria-label="How Keystone keeps your account safe">
      ${modalHeader('Security', 'Your data, <em>locked down.</em>')}
      <div class="modal-body">
        <p class="security-lede">${icon('lock')} <span>Keystone uses <strong>HTTPS</strong> (the padlock in your address bar). Everything you send — your password, your notes and your messages — is encrypted on the way to the server, so nobody on the same Wi-Fi can read it.</span></p>

        <section class="security-info-block">
          <h3>${icon('info')} Why might my browser show a warning?</h3>
          <p>Keystone is a small, independent revision app. It uses a <strong>free Let's Encrypt certificate</strong> instead of an expensive commercial one. Some browsers, school networks or older phones show a notice like “Not secure” or “Connection is not private” for certificates from a smaller issuer. The connection is still encrypted and safe to use.</p>
          <p class="security-info-tip">${icon('shield-check')} <span>Always check that the address bar shows Keystone's own address before you type your password. If an unknown site asks for your Keystone password, close it.</span></p>
        </section>

        <section class="security-info-block">
          <h3>${icon('key-round')} How your password is stored</h3>
          <ul>
            <li><strong>Never in plain text.</strong> Passwords are turned into a one-way fingerprint (PBKDF2-SHA256, 210,000 rounds) with a unique random salt for each account. Nobody — not even the Keystone team — can turn it back into your password.</li>
            <li><strong>Encrypted in transit.</strong> Your password only travels inside the HTTPS connection. Your sign-in is kept in an <strong>HttpOnly</strong> cookie that web pages cannot read.</li>
            <li><strong>Reset links are single-use</strong> and expire after 30 minutes. Changing your password signs out your other devices.</li>
            <li><strong>Two-factor sign-in (optional).</strong> Turn it on to ask for a 6-digit code from your email when you sign in from a new device or a new network. Your usual device stays signed in.</li>
          </ul>
        </section>

        <section class="security-info-block">
          <h3>${icon('shield-check')} Your data and the law</h3>
          <p>Keystone follows the <strong>UK GDPR</strong> and the <strong>Data Protection Act 2018</strong>. You can:</p>
          <ul>
            <li><strong>See your data</strong> — download everything as one backup file in Settings → Data &amp; updates.</li>
            <li><strong>Correct it</strong> — change your name, username, picture and subjects in Settings → Profile.</li>
            <li><strong>Take it elsewhere</strong> — cloud sync is optional; turn it off and the server keeps only your login.</li>
            <li><strong>Delete it</strong> — delete your account in Sync &amp; account. It is removed after a 3-day undo window.</li>
            <li><strong>Say no to email</strong> — emails are off by default and every email has an unsubscribe link.</li>
          </ul>
        </section>

        <div class="security-info-links">
          <a class="btn btn-secondary btn-sm" href="/privacy.html" target="_blank" rel="noopener">${icon('shield-check')} Privacy policy ${icon('external-link')}</a>
          <a class="btn btn-secondary btn-sm" href="/terms.html" target="_blank" rel="noopener">${icon('file-text')} Terms &amp; conditions ${icon('external-link')}</a>
          <a class="btn btn-secondary btn-sm" href="/eula.html" target="_blank" rel="noopener">${icon('book-open')} EULA ${icon('external-link')}</a>
          <button type="button" class="btn btn-primary btn-sm" data-action="close-modal">${icon('check')} Got it</button>
        </div>
      </div>
    </div>
  </div>`;
}

// ----------------------------- What's new -----------------------------

export function renderWhatsNewModal(app: App): string {
  const state = app.ui.whatsNew;
  const releases = state?.releases || [];
  const body = state?.loading
    ? `<div class="empty-soft"><p>${icon('loader-circle', 'spin')} Loading the latest changes…</p></div>`
    : state?.error
      ? `<div class="ai-test-result is-error">${icon('circle-alert')} <span>${esc(state.error)}</span></div>`
      : releases.length === 0
        ? `<div class="empty-soft"><p>No release notes yet. New features will show here after the next update.</p></div>`
        : releases.map((r) => `<article class="whatsnew-release">
            <header>
              <span class="whatsnew-version">v${esc(r.version)}</span>
              <h3>${esc(r.title)}</h3>
              ${r.published_at ? `<small>${esc(fmtRelative(Date.parse(r.published_at) || null))}</small>` : ''}
            </header>
            <ul>${r.items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>
          </article>`).join('');
  return `<div class="modal-backdrop" data-action="modal-backdrop">
    <div class="modal modal-md whatsnew-modal" role="dialog" aria-modal="true" aria-label="What's new">
      ${modalHeader('Updates', "What's new in <em>Keystone.</em>")}
      <div class="modal-body">
        <div class="whatsnew-list">${body}</div>
        <div class="modal-actions">
          <button type="button" class="btn btn-primary btn-sm" data-action="close-modal">${icon('check')} Close</button>
        </div>
      </div>
    </div>
  </div>`;
}

// ----------------------------- Settings -> Emails -----------------------------

const EMAIL_ROWS: { key: 'updates' | 'reminders' | 'social' | 'streaks' | 'news'; label: string; icon: string; text: string }[] = [
  { key: 'updates', label: 'New features', icon: 'sparkles', text: 'A short email when a new version adds things you will use. No technical details.' },
  { key: 'reminders', label: 'Revision reminders', icon: 'timer', text: 'One gentle nudge a day, only on days you have not studied yet.' },
  { key: 'social', label: 'Friends & messages', icon: 'message-square', text: 'When a friend sends you a message or a friend request on Keystone.' },
  { key: 'streaks', label: 'Streak updates', icon: 'flame', text: 'When your study streak grows. One email per new streak length, never more.' },
  { key: 'news', label: 'News & offers', icon: 'megaphone', text: 'Occasional product news and offers. Turn it off whenever you like.' },
];

/** Local hour (0-23) to the UTC hour the server stores. */
export function localToUtcHour(localHour: number): number {
  const offsetMinutes = new Date().getTimezoneOffset();
  return ((localHour - offsetMinutes / 60) % 24 + 24) % 24;
}

/** UTC hour the server stores to the student's local hour. */
export function utcToLocalHour(utcHour: number): number {
  const offsetMinutes = new Date().getTimezoneOffset();
  return ((utcHour + offsetMinutes / 60) % 24 + 24) % 24;
}

function hourSelect(currentUtc: number, disabled: boolean): string {
  const options = Array.from({ length: 24 }, (_, local) => {
    const utc = localToUtcHour(local);
    const label = `${String(local).padStart(2, '0')}:00`;
    return `<option value="${utc}" ${utc === currentUtc ? 'selected' : ''}>${label}</option>`;
  }).join('');
  return `<label class="field email-hour-field"><span class="field-label">Send at (your time)</span><select class="select" data-change="email-hour" ${disabled ? 'disabled' : ''}>${options}</select></label>`;
}

/** Settings -> Emails: opt-in switches for every optional email type. */
export function emailsPanel(app: App): string {
  const account = app.ui.account;
  if (!account) {
    return `<div class="settings-section">
      <div class="settings-intro"><h3>${icon('mail')} Emails</h3><p>Choose which emails Keystone sends you. Sign in to your account to set your email address and pick what you want.</p></div>
      <div class="settings-block account-cta">
        <span class="account-cta-icon">${icon('mail')}</span>
        <div><strong>Sign in to choose your emails</strong><span>All optional emails are off by default. We only use your email address for the emails you turn on, plus password resets and sign-in codes when you ask for them.</span></div>
        <button type="button" class="btn btn-primary btn-sm" data-action="open-sync">${icon('log-in')} Sign in or create an account</button>
      </div>
    </div>`;
  }
  const state = app.ui.emailPrefs;
  const prefs: EmailPrefs = state.prefs;
  const offline = !state.ready && state.loaded;
  const anyOn = prefs.updates || prefs.reminders || prefs.social || prefs.streaks || prefs.news;
  const rows = EMAIL_ROWS.map((r) => {
    const on = prefs[r.key];
    const extra = r.key === 'reminders' && on ? hourSelect(prefs.reminder_hour, !state.ready) : '';
    return `<div class="email-pref-row ${on ? 'is-on' : ''}">
      <label class="prefs-toggle profile-toggle">
        <input type="checkbox" data-change="email-pref" data-key="${r.key}" ${on ? 'checked' : ''} ${state.ready ? '' : 'disabled'} />
        <span class="profile-toggle-icon">${icon(r.icon)}</span>
        <span><strong>${esc(r.label)}</strong> — ${esc(r.text)}</span>
      </label>
      ${extra}
    </div>`;
  }).join('');
  return `<div class="settings-section emails-panel">
    <div class="settings-intro">
      <h3>${icon('mail')} Emails</h3>
      <p>Choose what lands in your inbox. Everything here is <strong>off until you turn it on</strong>, and changes save straight away.</p>
    </div>
    <div class="settings-note">${icon('at-sign')} <span>Emails go to <strong>${esc(state.email || account.user.email)}</strong>. Password resets and sign-in codes are only sent when you ask for them.</span></div>
    ${offline ? `<div class="ai-test-result is-warn" role="status">${icon('circle-alert')} <span>Email is not available right now. You can change these switches again when it is back.</span></div>` : ''}
    ${state.error ? `<div class="ai-test-result is-error" role="alert">${icon('circle-alert')} <span>${esc(state.error)}</span></div>` : ''}
    ${state.message ? `<div class="ai-test-result is-ok" role="status">${icon('circle-check')} <span>${esc(state.message)}</span></div>` : ''}
    <div class="settings-block email-pref-block ${state.loading && !state.loaded ? 'is-loading' : ''}">
      <div class="settings-block-head"><h3>${icon('bell')} Choose your emails</h3><span>${state.loading && !state.loaded ? 'Loading…' : anyOn ? 'Some emails on' : 'All emails off'}</span></div>
      <div class="email-pref-list">${rows}</div>
      <p class="field-help">${icon('shield-check')} <span>Every email has a one-click unsubscribe link at the bottom. We never sell your address or send emails you did not choose. Read more in the <a href="/privacy.html" target="_blank" rel="noopener">Privacy policy</a>.</span></p>
    </div>
  </div>`;
}

// ----------------------------- Settings -> Security -----------------------------

/** Settings -> Security: two-factor switch, trusted devices, password change and data rights. */
export function securityPanel(app: App): string {
  const account = app.ui.account;
  if (!account) {
    return `<div class="settings-section">
      <div class="settings-intro"><h3>${icon('shield-check')} Security</h3><p>Sign in to manage your password and two-factor sign-in.</p></div>
      <div class="settings-block account-cta">
        <span class="account-cta-icon">${icon('lock')}</span>
        <div><strong>Sign in to see your security settings</strong><span>Passwords are hashed with PBKDF2-SHA256 and your session lives in a secure cookie.</span></div>
        <button type="button" class="btn btn-primary btn-sm" data-action="open-sync">${icon('log-in')} Sign in</button>
      </div>
    </div>`;
  }
  const s = app.ui.security;
  const ready = s.ready;
  const devices = s.devices;
  return `<div class="settings-section security-panel">
    <div class="settings-intro">
      <h3>${icon('shield-check')} Security</h3>
      <p>Keep your account to yourself. Two-factor sign-in protects new devices, and you can see every device you have trusted.</p>
    </div>
    ${s.error ? `<div class="ai-test-result is-error" role="alert">${icon('circle-alert')} <span>${esc(s.error)}</span></div>` : ''}
    ${s.message ? `<div class="ai-test-result is-ok" role="status">${icon('circle-check')} <span>${esc(s.message)}</span></div>` : ''}

    <div class="settings-block security-2fa-block ${s.two_factor ? 'is-on' : ''}">
      <div class="settings-block-head"><h3>${icon('smartphone')} Two-factor sign-in</h3><span>${s.loading && !s.loaded ? 'Loading…' : s.two_factor ? 'On' : 'Off'}</span></div>
      <label class="prefs-toggle profile-toggle">
        <input type="checkbox" data-change="security-2fa" ${s.two_factor ? 'checked' : ''} ${!ready || s.busy || !s.loaded ? 'disabled' : ''} />
        <span class="profile-toggle-icon">${icon(s.two_factor ? 'shield-check' : 'lock')}</span>
        <span><strong>Ask for a code on new devices</strong> — when on, signing in from a new device or a new Wi-Fi network asks for a 6-digit code sent to <strong>${esc(s.email || account.user.email)}</strong>.</span>
      </label>
      <ul class="security-points">
        <li>${icon('check')} <span><strong>This device stays signed in.</strong> You only see a code on devices you have not used before.</span></li>
        <li>${icon('check')} <span><strong>New networks count as new.</strong> If someone signs in from another IP address, the code is asked again.</span></li>
        <li>${icon('check')} <span><strong>Your password alone is not enough.</strong> Without the code from your email, a stolen password cannot open your account.</span></li>
      </ul>
      ${!ready ? `<p class="field-help">${icon('info')} <span>Two-factor sign-in needs email. It is not available right now — try again soon.</span></p>` : ''}
    </div>

    <div class="settings-block security-devices-block">
      <div class="settings-block-head"><h3>${icon('monitor')} Trusted devices</h3><span>${devices.length ? `${devices.length} remembered` : 'None yet'}</span></div>
      ${devices.length ? `<div class="security-device-list">${devices.map((d) => `<div class="security-device-row">
          <span class="security-device-icon">${icon(/iphone|ipad|android|phone/i.test(d.user_agent) ? 'smartphone' : 'monitor')}</span>
          <div class="security-device-copy"><strong>${esc(d.user_agent || 'Unknown device')}</strong><small>${d.ip ? `${esc(d.ip)} · ` : ''}last used ${esc(fmtRelative(d.last_seen_at))}</small></div>
          <button type="button" class="btn btn-ghost btn-sm" data-action="security-forget-device" data-id="${esc(d.id)}" ${s.busy ? 'disabled' : ''}>${icon('trash-2')} Forget</button>
        </div>`).join('')}</div>
        ${devices.length > 1 ? `<button type="button" class="btn btn-secondary btn-sm" data-action="security-forget-all" ${s.busy ? 'disabled' : ''}>${icon('trash-2')} Forget all devices</button>` : ''}`
        : `<p class="field-help">No trusted devices yet. After you enter a sign-in code on a device, it shows here so you can remove it later.</p>`}
      <p class="field-help">${icon('info')} <span>Forgetting a device means the next sign-in on it asks for a new code. This also signs out nothing by itself; to close every session, change your password below.</span></p>
    </div>

    <form class="settings-block security-password-form" data-form="security-password" autocomplete="off">
      <div class="settings-block-head"><h3>${icon('key-round')} Change password</h3><span>At least 8 characters</span></div>
      <div class="profile-form-grid">
        <div class="field"><label class="field-label" for="security-current">Current password</label><input class="input" id="security-current" name="current" type="password" autocomplete="current-password" required /></div>
        <div class="field"><label class="field-label" for="security-new">New password</label><input class="input" id="security-new" name="new" type="password" autocomplete="new-password" minlength="8" placeholder="At least 8 characters" required /></div>
        <div class="field" style="grid-column:1/-1"><label class="field-label" for="security-confirm">Repeat new password</label><input class="input" id="security-confirm" name="confirm" type="password" autocomplete="new-password" minlength="8" required /></div>
      </div>
      <p class="form-error" id="security-form-error" role="alert" hidden></p>
      <div class="form-actions"><button type="submit" class="btn btn-primary btn-sm" ${s.busy ? 'disabled' : ''}>${icon('check')} Change password</button></div>
      <p class="field-help">${icon('info')} <span>Changing your password signs out every other device. This device stays signed in.</span></p>
    </form>

    <div class="settings-block security-data-block">
      <div class="settings-block-head"><h3>${icon('shield-check')} Your data</h3><span>UK GDPR · Data Protection Act 2018</span></div>
      <p class="field-help">Download everything Keystone holds about you in one file, or read how your data is stored and used.</p>
      <div class="head-actions" style="width:auto;margin-top:10px">
        <button type="button" class="btn btn-secondary btn-sm" data-action="account-backup">${icon('download')} Download my data</button>
        <a class="btn btn-secondary btn-sm" href="/privacy.html" target="_blank" rel="noopener">${icon('file-text')} Privacy policy ${icon('external-link')}</a>
        <button type="button" class="btn btn-ghost btn-sm" data-action="open-security-info">${icon('lock')} Why does HTTPS matter?</button>
      </div>
    </div>
  </div>`;
}

// ----------------------------- Admin -> Email service -----------------------------

const KIND_LABELS: Record<string, string> = {
  test: 'Test',
  password_reset: 'Password reset',
  login_code: 'Sign-in code',
  reminder: 'Reminder',
  streak: 'Streak',
  message: 'Message',
  friend_request: 'Friend request',
  release_notes: 'Update notes',
};

/** Admin panel -> Email: provider settings, test send, update email and the recent log. */
export function adminEmailPanel(app: App): string {
  const ui = app.ui.admin;
  const data = ui.email;
  const refresh = `<button type="button" class="btn btn-secondary btn-sm" data-action="admin-refresh" ${ui.loading ? 'disabled' : ''}>${icon(ui.loading ? 'loader-circle' : 'refresh-cw', ui.loading ? 'spin' : '')} Refresh</button>`;
  if (!data) {
    return `<div class="admin-head"><div><h3>${icon('mail')} Email</h3><p>Set up email once and Keystone handles reminders, password resets, sign-in codes and release notes.</p></div>${refresh}</div>
      <div class="empty-soft"><p>Loading email settings…</p></div>`;
  }
  const cfg = data.config;
  const draft = ui.emailDraft || { provider: cfg.provider, api_key: '', from_email: cfg.from_email, from_name: cfg.from_name || 'Keystone', public_url: cfg.public_url };
  const latest = data.latest_release;
  const busy = ui.emailBusy;
  const status = cfg.ready ? `<span class="email-status is-ready">${icon('circle-check')} Connected</span>` : `<span class="email-status is-off">${icon('circle-alert')} Not set up</span>`;
  const setup = ui.emailSetup;
  const setupRecords = setup && !setup.verified && (setup.records || []).length
    ? `<div class="email-dns-wrap"><table class="email-dns-table">
        <thead><tr><th>Type</th><th>Name</th><th>Value</th></tr></thead>
        <tbody>${(setup.records || []).map((r) => `<tr><td>${esc(r.type)}</td><td>${esc(r.host)}</td><td>${esc(r.value)}${r.priority !== null && r.priority !== undefined ? ` <small>priority ${r.priority}</small>` : ''}</td></tr>`).join('')}</tbody>
      </table></div>
      <p class="field-help">${icon('info')} <span>Add these records at the company that manages your domain, wait a few minutes, then press <strong>Set up Resend</strong> again.</span></p>`
    : '';
  const setupCard = setup
    ? `<div class="admin-card email-setup-card">
        <div class="admin-card-head">
          <div><h4>${icon(setup.verified ? 'circle-check' : 'send')} Resend setup</h4><small>${esc(setup.domain_name || '')}${setup.domain_status ? ` · ${esc(setup.domain_status)}` : ''}${setup.cli?.cli_installed ? ` · Resend CLI ${esc(setup.cli.cli_version || '')} (${esc(setup.cli.platform)})` : ''}</small></div>
          <span class="email-status ${setup.verified ? 'is-ready' : 'is-off'}">${icon(setup.verified ? 'circle-check' : 'circle-alert')} ${setup.verified ? 'Verified' : 'Waiting for DNS'}</span>
        </div>
        ${setupRecords}
      </div>`
    : '';
  return `<div class="admin-head">
      <div><h3>${icon('mail')} Email</h3><p>One API key is all Keystone needs. Emails go through the web server; students only get what they switch on.</p></div>
      ${refresh}
    </div>
    ${data.last_error ? `<div class="ai-test-result is-error" role="alert">${icon('circle-alert')} <span><strong>Last email error:</strong> ${esc(data.last_error)}</span></div>` : ''}

    <form class="admin-card email-config-form" data-form="admin-email" autocomplete="off">
      <div class="admin-card-head">
        <div><h4>${icon('send')} Sending service</h4><small>${esc(cfg.provider_label)} · ${cfg.from_email ? esc(cfg.from_email) : 'no sender yet'}</small></div>
        ${status}
      </div>
      <div class="profile-form-grid">
        <div class="field"><label class="field-label" for="admin-email-provider">Provider</label>
          <select class="select" id="admin-email-provider" name="provider">
            <option value="resend" ${draft.provider === 'resend' ? 'selected' : ''}>Resend (recommended, simple)</option>
            <option value="brevo" ${draft.provider === 'brevo' ? 'selected' : ''}>Brevo (free daily limit)</option>
          </select>
        </div>
        <div class="field"><label class="field-label" for="admin-email-fromname">Sender name</label>
          <input class="input" id="admin-email-fromname" name="from_name" type="text" maxlength="60" value="${esc(draft.from_name || 'Keystone')}" placeholder="Keystone" /></div>
        <div class="field"><label class="field-label" for="admin-email-from">Sender email</label>
          <input class="input" id="admin-email-from" name="from_email" type="email" value="${esc(draft.from_email)}" placeholder="hello@yourdomain.com" spellcheck="false" /></div>
        <div class="field"><label class="field-label" for="admin-email-url">App address (needed: links in emails use it)</label>
          <input class="input" id="admin-email-url" name="public_url" type="url" value="${esc(draft.public_url)}" placeholder="https://your-app-address" spellcheck="false" /></div>
        <div class="field" style="grid-column:1/-1"><label class="field-label" for="admin-email-key">API key ${cfg.has_key ? `<small>Saved ${esc(cfg.key_hint)} — leave empty to keep it</small>` : ''}</label>
          <input class="input" id="admin-email-key" name="api_key" type="password" value="" placeholder="${cfg.has_key ? 'Leave empty to keep the saved key' : 'Paste the API key from your provider'}" autocomplete="off" spellcheck="false" /></div>
      </div>
      <div class="form-actions">
        <button type="button" class="btn btn-primary btn-sm" data-action="admin-email-setup" ${busy ? 'disabled' : ''}>${icon(busy ? 'loader-circle' : 'cloud-download', busy ? 'spin' : '')} Set up Resend</button>
        <button type="submit" class="btn btn-secondary btn-sm" ${busy ? 'disabled' : ''}>${icon('check')} Save email settings</button>
        ${cfg.has_key ? `<button type="button" class="btn btn-ghost btn-sm" data-action="admin-email-clear-key" ${busy ? 'disabled' : ''}>${icon('trash-2')} Remove saved key</button>` : ''}
      </div>
      <p class="field-help">${icon('info')} <span>For Resend: create a free account at resend.com, paste a full-access API key from resend.com/api-keys, enter the sender email on your domain and the app address, then press <strong>Set up Resend</strong>. Keystone downloads the Resend tool on Linux, adds your domain, shows the DNS records to add and sends a test email. For Brevo: Settings → SMTP &amp; API → API keys, then press Save. The key stays in the server database and is never shown again.</span></p>
    </form>
    ${setupCard}

    <form class="admin-card email-test-form" data-form="admin-email-test" autocomplete="off">
      <div class="admin-card-head"><div><h4>${icon('inbox')} Test it</h4><small>Send one real email to check the settings</small></div></div>
      <div class="email-test-row">
        <input class="input" name="to" type="email" placeholder="you@example.com" value="${esc((app.ui.account?.user.email || '').trim())}" aria-label="Test email address" spellcheck="false" required />
        <button type="submit" class="btn btn-secondary btn-sm" ${busy || !cfg.ready ? 'disabled' : ''}>${icon('send')} Send test email</button>
      </div>
      ${!cfg.ready ? `<p class="field-help">${icon('info')} <span>Save a provider, API key and sender email first.</span></p>` : ''}
    </form>

    <div class="admin-card email-update-card">
      <div class="admin-card-head">
        <div><h4>${icon('sparkles')} Update emails</h4><small>${latest ? `Newest release: v${esc(latest.version)} — ${esc(latest.title)}` : data.github_configured ? 'No published GitHub release found yet' : 'Set KEYSTONE_GITHUB_REPO on the server to read releases'}</small></div>
        <button type="button" class="btn btn-secondary btn-sm" data-action="admin-email-send-update" ${busy || !cfg.ready || !latest ? 'disabled' : ''}>${icon('send')} Send to opted-in students</button>
      </div>
      ${latest ? `<ul class="email-update-preview">${(latest.items || []).slice(0, 4).map((i) => `<li>${esc(i)}</li>`).join('')}</ul>` : ''}
      <p class="field-help">${icon('info')} <span>Sent automatically when a new GitHub release appears. Only students who turned on <strong>New features</strong> get it, and never twice for the same version.</span></p>
    </div>

    <div class="admin-card email-outbox-card">
      <div class="admin-card-head"><div><h4>${icon('history')} Recent emails</h4><small>Newest ${(data.outbox || []).length} · every message the server tried to send</small></div></div>
      ${(data.outbox || []).length ? `<div class="email-outbox-list">${data.outbox.map((m) => `<div class="email-outbox-row status-${esc(m.status)}">
          <span class="email-outbox-dot" aria-hidden="true"></span>
          <div class="email-outbox-copy">
            <strong>${esc(m.subject || '(no subject)')}</strong>
            <small>${esc(m.to)} · ${esc(KIND_LABELS[m.kind] || m.kind)} · ${esc(fmtRelative(m.created_at))}${m.error ? ` · ${esc(m.error)}` : ''}</small>
          </div>
          <span class="email-outbox-status">${esc(m.status)}</span>
        </div>`).join('')}</div>` : `<p class="field-help">No emails sent yet. Press <strong>Send test email</strong> above to check the settings.</p>`}
    </div>`;
}
