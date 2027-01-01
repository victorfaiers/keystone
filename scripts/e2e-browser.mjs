#!/usr/bin/env node
// Automated browser checks for Keystone's offline-first features and study desk.
//
// Needs Playwright (not a bunded project dependency):
//   npm install --no-save --no-package-lock playwright
//   npx playwright install --with-deps chromium
//   node scripts/e2e-browser.mjs
//
// `npm test` runs this script automatically when Playwright is installed, and the
// Release Keystone workflow runs it for every build. Set KEYSTONE_URL to test
// another address (default http://127.0.0.1:3000).
// Every run uses brand-new random workspaces, so a test server's data is safe.
//
// The AI tutor streaming checks run when the server reports an AI key
// (ai.config.json or OMNIROUTE_API_KEY); otherwise they are skipped with a clear message.
import fs from 'node:fs';
import { chromium } from 'playwright';

const BASE = (process.env.KEYSTONE_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');
// The study desk lives at /app/; / is the public welcome page.
const APP_URL = `${BASE}/app/`;
const results = [];
const pageErrors = [];
let failed = 0;

function check(name, ok, detail = '') {
  results.push({ name, ok, detail });
  if (!ok) failed += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
}

function exactText(text) {
  return new RegExp(`^${text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`);
}

async function onboard(page, name) {
  // The app opens with the log in screen. "Try it without an account" opens a blank home
  // desk straight away. Most checks need the normal starter content, so open Settings and
  // run the profile wizard, which seeds the default subjects, cards, notes and tasks.
  await page.waitForSelector('[data-action="auth-gate-skip"]');
  await page.click('[data-action="auth-gate-skip"]');
  await page.waitForSelector('.home-view');
  await page.click('.topbar-avatar');
  await page.waitForSelector('[data-action="edit-subjects"]');
  await page.click('[data-action="edit-subjects"]');
  await page.waitForSelector('#ob-name');
  await page.fill('#ob-name', name);
  // Editing an existing profile has three steps: Basics, Core and Options.
  await page.click('.ob-actions button[type="submit"]');
  await page.waitForFunction(() => /Step 2 of 3/i.test(document.querySelector('.ob-pane .eyebrow')?.textContent || ''), null, { timeout: 10000 });
  await page.click('.ob-actions button[type="submit"]');
  await page.waitForFunction(() => /Step 3 of 3/i.test(document.querySelector('.ob-pane .eyebrow')?.textContent || ''), null, { timeout: 10000 });
  await page.click('.ob-actions button[type="submit"]');
  await page.waitForSelector('.home-view', { timeout: 15000 });
  await page.waitForFunction((n) => {
    try {
      return JSON.parse(localStorage.getItem('keystone.state.v1') || '{}').profile?.name === n;
    } catch {
      return false;
    }
  }, name);
  await dismissTour(page);
}

async function addTask(page, title) {
  await page.fill('form[data-form="quick-task"] input[name="title"]', title);
  await page.press('form[data-form="quick-task"] input[name="title"]', 'Enter');
  await page.waitForFunction((t) => {
    try {
      return JSON.parse(localStorage.getItem('keystone.state.v1') || '{}').tasks.some((x) => !x.deleted && x.title === t);
    } catch {
      return false;
    }
  }, title);
}

async function newPage(browser) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  page.on('pageerror', (error) => {
    pageErrors.push(String(error).slice(0, 220));
  });
  return { context, page };
}

/** Click a subject tab or chip by the exact label in its <strong> child. */
async function clickLabelled(page, itemSelector, label) {
  await page.locator(itemSelector).filter({ has: page.locator('strong', { hasText: exactText(label) }) }).first().click();
  await page.waitForTimeout(80);
}

/** Jump to a route that has no sidebar link (RAG tracker, organisers, exam practice). */
async function gotoRoute(page, route, selector) {
  await page.evaluate((r) => { window.location.hash = `#/${r}`; }, route);
  await page.waitForSelector(selector);
  await page.waitForTimeout(140);
}

/** The guided tour opens once per user; close it when a test only needs the desk. */
async function dismissTour(page) {
  await page.waitForTimeout(700);
  if (await page.$('.tour-root')) {
    await page.keyboard.press('Escape');
    await page.waitForSelector('.tour-root', { state: 'detached' });
  }
}

/** Press one of the six main navigation tabs (Home, Plan, Timer, Study, Practice, More). */
async function clickTab(page, route) {
  await page.click(`.nav-item[data-route="${route}"]`);
  await page.waitForTimeout(120);
}

/** Open a page through the More side menu (expand every group first). */
async function openMore(page, route, selector) {
  await clickTab(page, 'more');
  await page.waitForSelector('.side-menu');
  for (const group of ['plan', 'study', 'practice', 'ai', 'progress', 'social', 'app']) {
    const toggle = `.side-menu-toggle[data-group="${group}"]`;
    if (await page.$(toggle)) {
      if ((await page.getAttribute(toggle, 'aria-expanded')) === 'false') {
        await page.click(toggle);
        await page.waitForTimeout(50);
      }
    }
  }
  await page.click(`.side-menu [data-route="${route}"]`);
  await page.waitForTimeout(140);
  if (selector) await page.waitForSelector(selector);
}

async function main() {
  const health = await fetch(`${BASE}/api/health`).then((r) => r.json()).catch(() => null);
  if (!health?.status) throw new Error(`Keystone is not answering at ${BASE}. Start it with npm start first.`);
  const browser = await chromium.launch();

  // 1. Onboarding, focus trap + restore, backups, exam sprint.
  {
    const { context, page } = await newPage(browser);
    // The website leads with "Get started" next to "Already have an account? Log in".
    await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
    const landing = await page.evaluate(() => ({
      register: document.querySelector('.hero-cta a[href="/app/?auth=register"]')?.textContent?.trim() || '',
      login: document.querySelector('.hero-cta a[href="/app/?auth=login"]')?.textContent?.trim() || '',
      guest: document.querySelector('.hero-cta a[href="/app/?guest=1"]')?.textContent?.trim() || '',
      oldSync: document.querySelectorAll('a[href*="sync=1"]').length,
      oldText: /sync without an account/i.test(document.body.innerText),
    }));
    check(
      'landing page has Get started next to Already have an account? Log in',
      /^Get started/i.test(landing.register) && /Already have an account\? Log in/i.test(landing.login) && landing.oldSync === 0 && !landing.oldText,
      JSON.stringify(landing).slice(0, 180),
    );
    await page.goto(APP_URL, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[data-action="auth-gate-skip"]');
    check(
      'new visitors see the log in screen first',
      Boolean(await page.$('.auth-gate')) && /Log in/i.test((await page.textContent('.auth-gate-title')) || '') && Boolean(await page.$('[data-action="auth-gate-skip"]')),
    );
    // ?auth=register from Get started opens the create-account form directly.
    await page.goto(`${APP_URL}?auth=register`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#auth-name');
    check('Get started opens the create-account form', Boolean(await page.$('#auth-name')) && /Create your/i.test((await page.textContent('.auth-gate-title')) || ''));
    // ?guest=1 from Try it without an account opens a blank home desk.
    await page.goto(`${APP_URL}?guest=1`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.home-view');
    const blank = await page.evaluate(() => {
      const st = JSON.parse(localStorage.getItem('keystone.state.v1') || '{}');
      return {
        tasks: (st.tasks || []).filter((t) => !t.deleted).length,
        notes: (st.notes || []).filter((n) => !n.deleted).length,
        cards: (st.cards || []).filter((c) => !c.deleted).length,
        name: st.profile?.name,
      };
    });
    check('Try it without an account jumps straight into a blank home page', blank.tasks === 0 && blank.notes === 0 && blank.cards === 0 && Boolean(blank.name), JSON.stringify(blank));
    // A returning guest who presses Get started still sees the create-account form.
    await page.goto(`${APP_URL}?auth=register`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#auth-name');
    check('Get started opens create account after trying without an account', Boolean(await page.$('.auth-gate')));
    await page.evaluate(() => localStorage.clear());
    await page.goto(APP_URL, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[data-action="auth-gate-skip"]');
    await onboard(page, 'E2E Learner');
    check('trying without an account opens the home desk', await page.$('.home-view') !== null);

    // The personal streak sits at the top and opens the streak details.
    check('personal streak shows at the top of the app', Boolean(await page.$('.topbar-streak')));
    await page.click('.topbar-streak');
    await page.waitForSelector('.streak-modal');
    check('clicking the streak opens the streak details', /Your streak/i.test((await page.textContent('.streak-modal .modal-title')) || '') && Boolean(await page.$('.streak-calendar')));
    await page.click('.streak-modal [data-action="close-modal"]');
    await page.waitForTimeout(120);

    // Social section: a guest sees the sign-in prompt.
    await openMore(page, 'social', '.social-view');
    check('Social section opens from the More page', /Friends need an account/i.test((await page.textContent('.social-view')) || ''));
    await page.click('.nav-item[data-route="home"]');
    await page.waitForSelector('.home-view');
    check('aria-current marks the active nav item', (await page.getAttribute('.nav-item[data-route="home"]', 'aria-current')) === 'page');

    await page.click('.topbar-avatar');
    await page.waitForSelector('.modal');
    check('focus moves inside an opened dialog', await page.evaluate(() => Boolean(document.activeElement.closest('.modal'))));
    let trapped = true;
    for (let i = 0; i < 20; i += 1) {
      await page.keyboard.press('Tab');
      if (!(await page.evaluate(() => Boolean(document.activeElement.closest('.modal'))))) trapped = false;
    }
    check('Tab stays inside the dialog', trapped);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(150);
    check('focus returns to the settings button after closing', await page.evaluate(() => document.activeElement?.classList.contains('profile-mini') || document.activeElement?.classList.contains('topbar-avatar')));

    await page.click('.topbar-avatar');
    await page.waitForSelector('.settings-nav-item');
    await page.click('.settings-nav-item[data-tab="ai"]');
    await page.waitForSelector('#ai-own-key');
    const aiSettings = await page.evaluate(() => {
      const panel = document.querySelector('.settings-content');
      const text = panel?.textContent.replace(/\s+/g, ' ').trim() || '';
      return {
        ownForm: Boolean(document.querySelector('#ai-own-provider') && document.querySelector('#ai-own-base') && document.querySelector('#ai-own-model') && document.querySelector('#ai-own-key')),
        testBtn: Array.from(document.querySelectorAll('.settings-content [data-action="ai-test"]')).map((b) => b.textContent.replace(/\s+/g, ' ').trim()).join('|'),
        serverDetails: /Free Plan|Keystone server|AI ready|Test AI connection|server owner|Server AI/i.test(text),
        localNote: /Stored only on this device/.test(text),
      };
    });
    check('normal users see only their own AI key form with one Test button', aiSettings.ownForm && aiSettings.testBtn === 'Test' && aiSettings.localNote && !aiSettings.serverDetails, `button: ${aiSettings.testBtn}`);
    await page.click('.settings-nav-item[data-tab="profile"]');
    await page.waitForSelector('.profile-identity');
    const profileText = (await page.textContent('.settings-content')) || '';
    check('normal users never see an Owner rank or plan-owner sentence', !/\bOwner\b/.test(profileText) && !/server owner can change/i.test(profileText));
    await page.click('.settings-nav-item[data-tab="data"]');
    await page.waitForSelector('[data-action="local-backup-now"]');
    await page.click('[data-action="local-backup-now"]');
    await page.waitForSelector('.backup-row');
    check('manual on-device backup appears in Settings', (await page.$$('.backup-row')).length >= 1);
    await page.click('[data-action="close-modal"]');

    await addTask(page, 'Backup restore check');
    await page.click('.topbar-avatar');
    await page.click('.settings-nav-item[data-tab="data"]');
    await page.waitForSelector('.backup-row');
    page.once('dialog', (dialog) => dialog.accept());
    await page.click('.backup-row button[data-action="restore-local-backup"]');
    await page.waitForFunction(() => !JSON.parse(localStorage.getItem('keystone.state.v1') || '{}').tasks.some((t) => !t.deleted && t.title === 'Backup restore check'));
    const taskGone = await page.evaluate(() => !JSON.parse(localStorage.getItem('keystone.state.v1') || '{}').tasks.some((t) => !t.deleted && t.title === 'Backup restore check'));
    check('restoring a local backup removes the newer task', taskGone);

    await page.evaluate(() => {
      const state = JSON.parse(localStorage.getItem('keystone.state.v1'));
      state.profile.exam_date = new Date(Date.now() + 10 * 86400000).toISOString().slice(0, 10);
      state.profile.daily_goal = 20;
      localStorage.setItem('keystone.state.v1', JSON.stringify(state));
    });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.home-view');
    const focusSub = await page.textContent('.focus-sub');
    check('exam within 14 days shows the exam sprint note', /until your first exam/i.test(focusSub) && /40 cards/.test(focusSub), focusSub.trim().slice(0, 90));
    await page.click('[data-action="start-smart-mix"]');
    await page.waitForSelector('.study-overlay');
    check('Smart Mix starts in exam sprint mode', /Smart Mix · exam sprint/i.test(await page.textContent('.study-overlay')));
    await page.keyboard.press('Escape');

    await page.evaluate(() => window.dispatchEvent(new Event('offline')));
    await page.waitForTimeout(200);
    check('offline event switches the sync pill to offline mode', /Offline mode/i.test(await page.textContent('.sync-pill')));
    await openMore(page, 'tutor', '.tutor-view');
    check('tutor shows the offline banner and disables sending', Boolean(await page.$('.offline-banner')) && (await page.isDisabled('.chat-composer .send-btn')));
    await page.evaluate(() => window.dispatchEvent(new Event('online')));
    await context.close();
  }

  // 2. Offline web app + service worker reload + AI streaming/cancel when configured.
  {
    const { context, page } = await newPage(browser);
    await page.goto(APP_URL, { waitUntil: 'domcontentloaded' });
    await onboard(page, 'Offline E2E');
    await page.waitForFunction(() => navigator.serviceWorker.ready.then(() => true), null, { timeout: 10000 }).catch(() => {});
    await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller), null, { timeout: 10000 }).catch(() => {});
    const sw = await page.evaluate(async () => {
      if (!('serviceWorker' in navigator)) return false;
      const reg = await navigator.serviceWorker.getRegistration();
      return Boolean(reg && reg.active);
    }).catch(() => false);
    check('offline service worker is registered and active', sw);
    // AI now uses the student's own API key saved on this device. A live streaming answer needs a
    // real provider key, so this suite checks the own-key prompt state and skips the live call.
    await openMore(page, 'tutor', '.tutor-view');
    const tutorOwn = await page.evaluate(() => ({
      text: document.querySelector('.tutor-view')?.textContent || '',
      disabled: Boolean(document.querySelector('.chat-composer .send-btn')?.disabled),
    }));
    check('tutor asks for your own AI key instead of using server AI', /Add your own AI API key/i.test(tutorOwn.text) && /stays on this device/i.test(tutorOwn.text) && tutorOwn.disabled, tutorOwn.disabled ? 'send disabled' : 'send enabled');
    await page.click('.nav-item[data-route="home"]');
    console.log('SKIP  AI tutor streaming checks — they need a live own AI API key in this browser');
    await addTask(page, 'Works offline');
    await context.setOffline(true);
    await page.evaluate(() => window.dispatchEvent(new Event('offline')));
    await page.waitForTimeout(300);
    check('offline mode shows in the sync pill', /Offline mode/i.test(await page.textContent('.sync-pill')));
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.home-view', { timeout: 15000 });
    const offlineTask = await page.evaluate(() => JSON.parse(localStorage.getItem('keystone.state.v1') || '{}').tasks.some((t) => !t.deleted && t.title === 'Works offline'));
    check('page reloads from the offline cache with work intact', offlineTask);
    await context.setOffline(false);
    await context.close();
  }

  // 2b. Fresh account: dark default, the five-step setup wizard, search typing, Further Maths, timetable guide, tour, profile editing.
  {
    const { context, page } = await newPage(browser);
    const email = `e2e-wizard-${Date.now().toString(36)}@example.com`;
    await page.goto(`${APP_URL}?auth=register`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#auth-name');
    const firstLook = await page.evaluate(() => ({
      theme: document.documentElement.dataset.theme || '',
      bg: getComputedStyle(document.body).backgroundColor,
    }));
    const rgb = (firstLook.bg.match(/\d+/g) || []).map(Number);
    check('the app opens in dark mode by default', firstLook.theme === 'dark' && rgb.length >= 3 && rgb[0] < 40 && rgb[1] < 40 && rgb[2] < 55, `${firstLook.theme} ${firstLook.bg}`);
    await page.fill('#auth-name', 'Wizard Tester');
    await page.fill('#auth-email', email);
    await page.fill('#auth-password', 'e2e-password-123');
    await page.click('form[data-form="account-auth"] button[type="submit"]');
    await page.waitForSelector('.onboarding', { timeout: 20000 });
    const stepOne = await page.evaluate(() => ({
      steps: document.querySelectorAll('.ob-steps-5 .ob-step').length,
      labels: Array.from(document.querySelectorAll('.ob-step-label')).map((e) => e.textContent.trim()),
      title: document.querySelector('.ob-title')?.textContent.replace(/\s+/g, ' ').trim() || '',
      loginBlock: /Already have an account|fill itself with your subjects/i.test(document.querySelector('.ob-pane')?.textContent || ''),
      skipButton: Boolean(document.querySelector('[data-action="ob-skip"]')),
      theme: document.documentElement.dataset.theme,
    }));
    check('a fresh account opens the five-step setup wizard in dark mode', stepOne.steps === 5 && stepOne.labels.join('|') === 'Basics|Core|Options|Timetable|Review' && stepOne.theme === 'dark', `${stepOne.title}: ${stepOne.labels.join(' → ')}`);
    check('wizard step 1 has no log-in block and the wizard has no Skip for now button', !stepOne.loginBlock && !stepOne.skipButton, `login block: ${stepOne.loginBlock}, skip: ${stepOne.skipButton}`);
    if (!(await page.inputValue('#ob-name'))) await page.fill('#ob-name', 'Wizard Tester');
    await page.click('.ob-actions button[type="submit"]');
    await page.waitForFunction(() => /Step 2 of 5/i.test(document.querySelector('.ob-pane .eyebrow')?.textContent || ''));
    await page.click('.ob-actions button[type="submit"]');
    await page.waitForSelector('#ob-option-search');
    const optionsAll = await page.evaluate(() => ({
      popular: /Popular picks/i.test(document.querySelector('.ob-pane')?.textContent || ''),
      picks: Array.from(document.querySelectorAll('.option-card .option-name')).map((e) => e.textContent.trim()),
    }));
    check('the options step has no Popular picks block', !optionsAll.popular && optionsAll.picks.length > 20, `${optionsAll.picks.length} options`);
    await page.click('#ob-option-search');
    await page.type('#ob-option-search', 'Further Maths', { delay: 45 });
    await page.waitForTimeout(180);
    const search = await page.evaluate(() => ({
      value: document.querySelector('#ob-option-search')?.value || '',
      focused: document.activeElement?.id === 'ob-option-search',
      options: Array.from(document.querySelectorAll('.option-card .option-name')).map((e) => e.textContent.trim()),
    }));
    check('typing in the setup search keeps the whole word', search.value === 'Further Maths' && search.focused, `"${search.value}"`);
    check('Further Maths is offered as an option subject', search.options.includes('Further Mathematics'), search.options.slice(0, 4).join(', '));
    await page.locator('.option-card').filter({ has: page.locator('.option-name', { hasText: exactText('Further Mathematics') }) }).first().click();
    await page.waitForTimeout(140);
    await page.click('.ob-actions button[type="submit"]');
    await page.waitForSelector('.ob-upload');
    const stepFour = await page.evaluate(() => ({
      kicker: document.querySelector('.ob-pane .eyebrow')?.textContent.trim() || '',
      skip: Boolean(document.querySelector('[data-action="ob-skip"]')),
      accept: document.querySelector('#ob-timetable-input')?.getAttribute('accept') || '',
      guideBtn: Boolean(document.querySelector('[data-action="open-timetable-guide"]')),
      aiInput: Boolean(document.querySelector('.ob-pane input[type="password"], #ob-ai-key')),
    }));
    check('timetable is step 4 of 5 with no skip button and accepts .ics and .zip files', /Step 4 of 5/i.test(stepFour.kicker) && !stepFour.skip && /\.zip/.test(stepFour.accept) && /\.ics/.test(stepFour.accept) && stepFour.guideBtn && !stepFour.aiInput, `${stepFour.kicker} · ${stepFour.accept}`);
    await page.click('.ob-actions button[type="submit"]');
    await page.waitForSelector('.tt-guide-modal');
    const guide = await page.evaluate(() => {
      const modal = document.querySelector('.tt-guide-modal');
      const text = modal?.textContent.replace(/\s+/g, ' ').trim() || '';
      return {
        steps: modal?.querySelectorAll('.tt-guide-step').length || 0,
        pics: modal?.querySelectorAll('.tt-art-window').length || 0,
        links: modal?.querySelectorAll('.tt-guide-copy a[href*="calendar.google.com"], .tt-guide-links a[href*="calendar.google.com"]').length || 0,
        later: /Settings → Timetable/.test(text),
        zipNote: /do not need to unzip/i.test(text),
        hasInput: Boolean(modal?.querySelector('input[type="file"]')),
      };
    });
    check('pressing Continue without a timetable shows the illustrated Google Calendar guide', guide.steps === 5 && guide.pics >= 4 && guide.links >= 2 && guide.later && guide.zipNote && !guide.hasInput, `${guide.steps} steps, ${guide.pics} pictures, ${guide.links} links`);
    await page.click('[data-action="ob-timetable-later"]');
    await page.waitForSelector('.ob-review');
    const review = await page.evaluate(() => ({
      rows: document.querySelectorAll('.ob-review-row').length,
      text: document.querySelector('.ob-review')?.textContent.replace(/\s+/g, ' ').trim() || '',
      edits: document.querySelectorAll('.ob-review [data-action="ob-goto"]').length,
      aiStep: Boolean(document.querySelector('#ob-ai-key, #ob-ai-provider')),
    }));
    check('the final review step sums up every choice without an AI key step', review.rows === 4 && review.edits === 4 && /Further Maths/.test(review.text) && /timetable/i.test(review.text) && /Settings → Timetable/.test(review.text) && !/AI key/i.test(review.text) && !review.aiStep, `${review.rows} rows`);
    await page.click('.ob-actions button[type="submit"]');
    await page.waitForSelector('.home-view', { timeout: 20000 });
    const finished = await page.evaluate(() => {
      const st = JSON.parse(localStorage.getItem('keystone.state.v1') || '{}');
      return {
        name: st.profile?.name || '',
        options: st.profile?.options || [],
        furtherCards: (st.cards || []).filter((c) => !c.deleted && c.subject_id === 'further-maths').length,
        totalCards: (st.cards || []).filter((c) => !c.deleted).length,
      };
    });
    check('finishing the wizard builds the desk with Further Mathematics', finished.name === 'Wizard Tester' && finished.options.includes('further-maths') && finished.furtherCards >= 8, `${finished.options.join(', ')}; ${finished.furtherCards} Further Maths cards of ${finished.totalCards}`);
    // Guided tour: opens once for a new user; pressing highlighted nav buttons moves it on.
    await page.waitForSelector('.tour-root[data-tour-step="welcome"]', { timeout: 8000 });
    await page.click('.tour-card [data-action="tour-next"]');
    await page.waitForSelector('.tour-root[data-tour-step="home"]');
    const tourHome = await page.evaluate(() => ({
      spot: (document.querySelector('.tour-spot')?.getBoundingClientRect().width || 0) > 10,
      hint: /glowing Home button/i.test(document.querySelector('.tour-card')?.textContent || ''),
      skip: Boolean(document.querySelector('.tour-card [data-action="tour-skip"]')),
    }));
    check('tour highlights the Home button and can be skipped', tourHome.spot && tourHome.hint && tourHome.skip, JSON.stringify(tourHome));
    await page.click('.nav-item[data-route="home"]');
    await page.waitForSelector('.tour-root[data-tour-step="plan"]');
    await page.click('.nav-item[data-route="plan"]');
    // Calendar is part of the tour: press Open on the Calendar card, then the Timetable editor button.
    await page.waitForSelector('.tour-root[data-tour-step="calendar"]');
    await page.click('.plan-menu-view [data-route="timetable"]');
    await page.waitForSelector('.tour-root[data-tour-step="calendar-view"]');
    await page.waitForSelector('.cal-view .tt-weekbar');
    await page.click('.tour-card [data-action="tour-next"]');
    await page.waitForSelector('.tour-root[data-tour-step="timetable-editor"]');
    await page.click('.cal-view [data-action="open-timetable-editor"]');
    await page.waitForSelector('.tour-root[data-tour-step="timetable-editor-inside"]');
    await page.waitForSelector('.te-modal .te-palette');
    const tourEditor = await page.evaluate(() => ({
      cards: document.querySelectorAll('.te-modal [data-te-palette]').length,
      cols: document.querySelectorAll('.te-modal .te-col').length,
      text: /20-minute/.test(document.querySelector('.tour-card')?.textContent || ''),
    }));
    check('tour includes the Calendar and the Timetable editor with palette blocks and 20-minute study', tourEditor.cards === 5 && tourEditor.cols === 7 && tourEditor.text, JSON.stringify(tourEditor));
    await page.click('.tour-card [data-action="tour-next"]');
    await page.waitForSelector('.tour-root[data-tour-step="timetable-editor-done"]');
    await page.click('.te-modal [data-action="close-modal"]');
    await page.waitForSelector('.te-modal', { state: 'detached' });
    await page.waitForSelector('.tour-root[data-tour-step="timer"]');
    await page.click('.nav-item[data-route="timer"]');
    await page.waitForSelector('.tour-root[data-tour-step="study"]');
    await page.click('.nav-item[data-route="study"]');
    await page.waitForSelector('.tour-root[data-tour-step="practice"]');
    await page.click('.nav-item[data-route="practice"]');
    await page.waitForSelector('.tour-root[data-tour-step="more"]');
    const tourMore = await page.evaluate(() => ({
      target: /side menu/i.test(document.querySelector('.tour-card')?.textContent || ''),
      step: document.querySelector('.tour-count')?.textContent.trim() || '',
    }));
    check('tour moves through the tabs, Calendar and Timetable editor and explains More', tourMore.target && tourMore.step === 'Step 11 of 12', JSON.stringify(tourMore));
    await page.click('.nav-item[data-route="more"]');
    await page.waitForSelector('.tour-root[data-tour-step="more-menu"]');
    await page.waitForSelector('.side-menu');
    await page.click('.tour-card [data-action="tour-next"]');
    await page.waitForSelector('.tour-root[data-tour-step="finish"]');
    await page.click('.tour-card [data-action="tour-skip"]');
    await page.waitForSelector('.tour-root', { state: 'detached' });
    await page.waitForSelector('.side-menu', { state: 'detached' });
    await page.click('.nav-item[data-route="home"]');
    await page.waitForSelector('.home-view');
    await page.waitForTimeout(700);
    check('the guided tour does not open again after it is finished', (await page.$('.tour-root')) === null);

    // Settings -> Profile: the generated username is valid, and a new display name saves to the
    // account and to the synced desk profile.
    await page.click('.topbar-avatar');
    await page.waitForSelector('.settings-nav-item');
    await page.click('.settings-nav-item[data-tab="profile"]');
    await page.waitForSelector('#profile-name-input');
    const beforeRename = await page.evaluate(() => ({
      username: document.querySelector('#profile-username-input')?.value || '',
      name: document.querySelector('#profile-name-input')?.value || '',
      editProfile: Boolean(document.querySelector('.settings-content [data-action="edit-profile"]')),
      editSubjects: Boolean(document.querySelector('.settings-content [data-action="edit-subjects"]')),
    }));
    check('a new account gets a valid generated username', /^[A-Za-z0-9_.-]{3,24}$/.test(beforeRename.username) && beforeRename.name === 'Wizard Tester', `@${beforeRename.username}`);
    check('Settings → Profile has Edit profile and Edit subjects & tiers buttons', beforeRename.editProfile && beforeRename.editSubjects, JSON.stringify({ editProfile: beforeRename.editProfile, editSubjects: beforeRename.editSubjects }));
    await page.click('.settings-content [data-action="edit-profile"]');
    await page.waitForTimeout(140);
    const editProfileState = await page.evaluate(() => ({
      focused: document.activeElement?.id || '',
      wizard: Boolean(document.querySelector('.onboarding')),
      tab: document.querySelector('.settings-nav-item.is-active')?.textContent.trim() || '',
    }));
    check('Edit profile opens the profile editor and not the setup wizard', editProfileState.focused === 'profile-name-input' && !editProfileState.wizard && /^Profile/.test(editProfileState.tab), JSON.stringify(editProfileState));
    await page.fill('#profile-name-input', 'Wizard Renamed');
    await page.click('form[data-form="profile-identity"] button[type="submit"]');
    await page.waitForFunction(() => {
      try {
        return JSON.parse(localStorage.getItem('keystone.state.v1') || '{}').profile?.name === 'Wizard Renamed';
      } catch {
        return false;
      }
    }, null, { timeout: 10000 });
    const renamed = await page.evaluate(() => {
      const cache = JSON.parse(localStorage.getItem('keystone.account.v1') || '{}');
      const user = cache.payload?.user || cache.user || {};
      return {
        workspace: JSON.parse(localStorage.getItem('keystone.state.v1') || '{}').profile?.name || '',
        account: user.name || '',
        username: user.username || '',
        error: document.querySelector('#profile-identity-error')?.textContent?.trim() || '',
      };
    });
    check('saving a new display name updates the account and the synced desk profile', renamed.workspace === 'Wizard Renamed' && renamed.account === 'Wizard Renamed' && renamed.username === beforeRename.username && !renamed.error, `${renamed.workspace} / ${renamed.account} / @${renamed.username}${renamed.error ? ` / ${renamed.error}` : ''}`);
    await page.click('.modal-head [data-action="close-modal"]');
    await page.waitForSelector('.home-view');
    await context.close();
  }

  // 3. Accounts: two devices share one account; offline edit syncs on reconnect;
  //    backup download and restore; opt out of server storage.
  {
    const email = `e2e-${Date.now().toString(36)}@example.com`;
    const password = 'e2e-password-123';
    const a = await newPage(browser);
    await a.page.goto(APP_URL, { waitUntil: 'domcontentloaded' });
    await onboard(a.page, 'Device Alpha');
    await addTask(a.page, 'Alpha task');
    await a.page.click('.sync-pill');
    await a.page.waitForSelector('.modal [data-action="open-register"]');
    check('Sync is separate from log in and offers Log in and Create account', Boolean(await a.page.$('.modal [data-action="open-login"]')) && /Sync across your devices/i.test((await a.page.textContent('.modal')) || ''));
    await a.page.click('.modal [data-action="open-register"]');
    await a.page.waitForSelector('#auth-name');
    await a.page.fill('#auth-name', 'Device Alpha');
    await a.page.fill('#auth-email', email);
    await a.page.fill('#auth-password', password);
    await a.page.click('form[data-form="account-auth"] button[type="submit"]');
    await a.page.waitForFunction(() => {
      try {
        const meta = JSON.parse(localStorage.getItem('keystone.sync.v1'));
        return Boolean(meta.connected && meta.lastSyncAt);
      } catch { return false; }
    });
    await a.page.waitForTimeout(300);
    check('creating an account turns on cloud sync', /Synced|Connected/i.test((await a.page.textContent('.sync-pill')) || ''));
    await a.page.waitForTimeout(500);
    await a.context.close();

    const b = await newPage(browser);
    await b.page.goto(APP_URL, { waitUntil: 'domcontentloaded' });
    await onboard(b.page, 'Device Beta');
    await addTask(b.page, 'Beta task');
    await b.page.click('.sync-pill');
    await b.page.waitForSelector('.modal [data-action="open-login"]');
    await b.page.click('.modal [data-action="open-login"]');
    await b.page.waitForSelector('#auth-email');
    await b.page.fill('#auth-email', email);
    await b.page.fill('#auth-password', password);
    await b.page.click('form[data-form="account-auth"] button[type="submit"]');
    await b.page.waitForFunction(() => {
      try {
        const state = JSON.parse(localStorage.getItem('keystone.state.v1'));
        const meta = JSON.parse(localStorage.getItem('keystone.sync.v1'));
        return Boolean(meta.lastSyncAt) && state.tasks.some((t) => !t.deleted && t.title === 'Alpha task');
      } catch { return false; }
    });
    const merged = await b.page.evaluate(() => {
      const state = JSON.parse(localStorage.getItem('keystone.state.v1'));
      return { name: state.profile.name, titles: state.tasks.filter((t) => !t.deleted).map((t) => t.title) };
    });
    check('signing in on a second device merges both devices\' tasks', merged.titles.includes('Alpha task') && merged.titles.includes('Beta task') && merged.name === 'Device Beta');
    if (await b.page.$('.modal')) await b.page.click('[data-action="close-modal"]');
    // Signed in: the Social section shows all four tabs and the sync button can be pressed.
    await openMore(b.page, 'social', '.social-view .social-tabs');
    const socialTabs = await b.page.$$eval('.social-tab', (els) => els.map((el) => el.textContent.replace(/\s+/g, ' ').trim()));
    check('Social groups Friends, Messages, Status and Streaks', socialTabs.length === 4 && socialTabs.some((t) => /Friends/.test(t)) && socialTabs.some((t) => /Messages/.test(t)) && socialTabs.some((t) => /Status/.test(t)) && socialTabs.some((t) => /Streaks/.test(t)), JSON.stringify(socialTabs));
    await b.page.click('.social-tab[data-tab="status"]');
    await b.page.waitForSelector('form[data-form="social-status"]');
    await b.page.fill('#social-status-input', 'Revising Biology');
    await b.page.click('form[data-form="social-status"] button[type="submit"]');
    await b.page.waitForFunction(() => {
      try {
        return JSON.parse(localStorage.getItem('keystone.social.v1') || '{}').payload?.me?.status === 'Revising Biology';
      } catch { return false; }
    });
    check('a status can be set from the Social page', /Revising Biology/.test((await b.page.textContent('.social-view')) || ''));
    await b.page.click('.nav-item[data-route="home"]');
    await b.page.waitForSelector('.home-view');
    // Sync now checks for updates and keeps working.
    await b.page.click('.sync-pill');
    await b.page.waitForSelector('[data-action="cloud-sync-now"]');
    await b.page.click('[data-action="cloud-sync-now"]');
    await b.page.waitForFunction(() => {
      const btn = document.querySelector('[data-action="cloud-sync-now"]');
      const el = document.querySelector('.sync-pill');
      return Boolean(btn) && /Sync now/.test(btn.textContent || '') && Boolean(el) && /Synced|Connected/i.test(el.textContent || '');
    }, null, { timeout: 20000 });
    const syncResult = await b.page.evaluate(() => ({
      pill: document.querySelector('.sync-pill')?.textContent.replace(/\s+/g, ' ').trim() || '',
      button: document.querySelector('[data-action="cloud-sync-now"]')?.textContent?.replace(/\s+/g, ' ').trim() || '',
    }));
    check('Sync now checks for updates and reports synced', /Synced|Connected/.test(syncResult.pill) && /Sync now/.test(syncResult.button), JSON.stringify(syncResult).slice(0, 180));
    if (await b.page.$('.modal')) await b.page.click('[data-action="close-modal"]');
    await b.page.click('.nav-item[data-route="home"]');
    await b.page.waitForSelector('.home-view');
    await b.context.setOffline(true);
    await b.page.evaluate(() => window.dispatchEvent(new Event('offline')));
    await b.page.waitForTimeout(300);
    await addTask(b.page, 'Offline task');
    await b.context.setOffline(false);
    await b.page.evaluate(() => window.dispatchEvent(new Event('online')));
    await b.page.waitForFunction(() => {
      const el = document.querySelector('.sync-pill');
      return el && !/Offline/.test(el.textContent) && /Synced|Connected|up to date/.test(el.textContent);
    }, null, { timeout: 15000 }).catch(() => {});
    await b.page.waitForTimeout(1200);
    const pushed = await b.page.evaluate(async () => {
      const me = await (await fetch('/api/auth/me', { credentials: 'include' })).json();
      const response = await fetch('/api/sync', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ workspace: me.workspace, since: 0, records: [] }) });
      const data = await response.json();
      return (data.records || []).some((r) => r.kind === 'task' && !r.deleted && r.data.title === 'Offline task');
    });
    check('offline edit reaches the server after reconnecting', pushed);

    // Backup download, then restore after a change.
    await b.page.click('.sync-pill');
    await b.page.click('.modal [data-action="sync-tab"][data-tab="offline"]');
    await b.page.waitForSelector('[data-action="account-backup"]');
    const [download] = await Promise.all([b.page.waitForEvent('download'), b.page.click('[data-action="account-backup"]')]);
    const backupPath = await download.path();
    const backup = JSON.parse(fs.readFileSync(backupPath, 'utf8'));
    check(
      'Download my backup saves workspace, sync records and device data in one file',
      backup.format === 'keystone-backup' && Array.isArray(backup.records) && backup.records.length > 0 && Boolean(backup.workspace) && backup.workspace.tasks.some((t) => !t.deleted && t.title === 'Alpha task'),
    );
    await b.page.click('[data-action="close-modal"]');
    await addTask(b.page, 'Task after backup');
    await b.page.click('.sync-pill');
    await b.page.click('.modal [data-action="sync-tab"][data-tab="offline"]');
    await b.page.waitForSelector('#import-workspace-input', { state: 'attached' });
    await b.page.setInputFiles('#import-workspace-input', backupPath);
    await b.page.waitForFunction(() => {
      try {
        return !JSON.parse(localStorage.getItem('keystone.state.v1')).tasks.some((t) => !t.deleted && t.title === 'Task after backup');
      } catch { return false; }
    }, null, { timeout: 15000 });
    const restored = await b.page.evaluate(() => JSON.parse(localStorage.getItem('keystone.state.v1')).tasks.some((t) => !t.deleted && t.title === 'Offline task'));
    check('Restore a backup brings back the saved work on the device', restored);

    // Opt out of server storage: the cloud copy is deleted and sync is refused.
    await b.page.click('.sync-pill');
    await b.page.waitForSelector('[data-change="cloud-sync"]');
    const cloudBefore = await b.page.isChecked('[data-change="cloud-sync"]');
    b.page.once('dialog', (dialog) => dialog.accept());
    await b.page.click('[data-change="cloud-sync"]');
    await b.page.waitForFunction(() => {
      try { return JSON.parse(localStorage.getItem('keystone.sync.v1')).connected === false; } catch { return false; }
    });
    await b.page.waitForTimeout(300);
    const optedOut = await b.page.evaluate(async () => {
      const me = await (await fetch('/api/auth/me', { credentials: 'include' })).json();
      const response = await fetch('/api/sync', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ workspace: me.workspace, since: 0, records: [] }) });
      const body = await response.json();
      return {
        setting: me.settings && me.settings.cloud_sync,
        status: response.status,
        error: body.error,
        local: JSON.parse(localStorage.getItem('keystone.state.v1')).tasks.some((t) => !t.deleted && t.title === 'Offline task'),
        pill: document.querySelector('.sync-pill')?.textContent.replace(/\s+/g, ' ').trim() || '',
      };
    });
    check(
      'turning off cloud sync deletes the server copy and keeps local work',
      cloudBefore && optedOut.setting === false && optedOut.status === 403 && optedOut.error === 'sync_disabled' && optedOut.local && /This device only/i.test(optedOut.pill),
      JSON.stringify(optedOut).slice(0, 180),
    );
    await b.context.close();
  }

      // 4. Study desk: own-subject RAG tracker (Paper 1 + Paper 2), knowledge organisers, exam practice set, timetable and Pomodoro.
  {
    const { context, page } = await newPage(browser);
    await page.goto(APP_URL, { waitUntil: 'domcontentloaded' });
    await onboard(page, 'Study E2E');

    // ---- RAG tracker ----
    await gotoRoute(page, 'rag', '.rag-view');
    // Combined Science students see the three separate science sheets with Triple-only rows removed.
    const ragExpected = [
      { label: 'Chemistry', rows: 79, topics: 10, papers: 2 },
      { label: 'Biology', rows: 82, topics: 10, papers: 2 },
      { label: 'Physics', rows: 95, topics: 8, papers: 2 },
      { label: 'Maths', rows: 41, topics: 6, papers: 1 },
      { label: 'English Language', rows: 14, topics: 2, papers: 2 },
      { label: 'English Literature', rows: 41, topics: 7, papers: 2 },
    ];
    const ragLabels = await page.$$eval('.rag-subject strong', (els) => els.map((el) => el.textContent.trim()));
    check('RAG tracker lists the student’s own 6 subjects', JSON.stringify(ragLabels) === JSON.stringify(ragExpected.map((s) => s.label)), ragLabels.join(', '));

    const ragActual = [];
    for (const expected of ragExpected) {
      await clickLabelled(page, '.rag-subject', expected.label);
      const data = await page.evaluate(() => ({
        rows: document.querySelectorAll('.rag-row').length,
        topics: document.querySelectorAll('.rag-topic').length,
        papers: Array.from(document.querySelectorAll('.rag-paper-head h2')).map((el) => el.textContent.trim()),
      }));
      ragActual.push({ label: expected.label, ...data });
    }
    const ragMismatches = ragExpected.flatMap((expected) => {
      const actual = ragActual.find((s) => s.label === expected.label);
      if (!actual) return [`${expected.label}: missing`];
      const issues = [];
      if (actual.rows !== expected.rows) issues.push(`rows ${actual.rows} != ${expected.rows}`);
      if (actual.topics !== expected.topics) issues.push(`topics ${actual.topics} != ${expected.topics}`);
      if (actual.papers.length !== expected.papers) issues.push(`papers ${actual.papers.length} != ${expected.papers}`);
      return issues.map((issue) => `${expected.label}: ${issue}`);
    });
    const totalRows = ragActual.reduce((n, s) => n + s.rows, 0);
    const totalTopics = ragActual.reduce((n, s) => n + s.topics, 0);
    check('RAG sheets hold 352 combined-science subtopics across 43 topics in 6 subjects', ragMismatches.length === 0 && totalRows === 352 && totalTopics === 43, ragMismatches.length ? ragMismatches.join('; ') : `${totalRows} rows, ${totalTopics} topics`);

    const sciencePapers = ragActual.filter((s) => ['Chemistry', 'Biology', 'Physics'].includes(s.label));
    check('science RAG sheets place Paper 1 and Paper 2 in one subject tab', sciencePapers.length === 3 && sciencePapers.every((s) => JSON.stringify(s.papers) === JSON.stringify(['Paper 1', 'Paper 2'])), sciencePapers.map((s) => `${s.label}: ${s.papers.join(' + ')}`).join('; '));

    await clickLabelled(page, '.rag-subject', 'Chemistry');
    const chemPractice = await page.evaluate(() => {
      const p2 = Array.from(document.querySelectorAll('.rag-paper'))[1];
      const meta = (title) => Array.from(p2?.querySelectorAll('.rag-topic-titlewrap') || []).find((el) => el.querySelector('strong')?.textContent.trim() === title)?.querySelector('small')?.textContent.trim() || '';
      return {
        organic: meta('Organic Chemistry'),
        resources: meta('Using Resources'),
        headings: Array.from(p2?.querySelectorAll('.rag-topic-titlewrap strong') || []).map((el) => el.textContent.trim()),
      };
    });
    check('Chemistry Paper 2 RAG sheet lists its topics with practice-question counts', /5 subtopics · 2 practice questions/.test(chemPractice.organic) && /8 subtopics · 1 practice question\b/.test(chemPractice.resources) && chemPractice.headings.includes('Organic Chemistry'), `${chemPractice.organic}; ${chemPractice.resources}`);

    // Rate two Maths Number subtopics: one Green, one Red.
    await clickLabelled(page, '.rag-subject', 'Maths');
    const mathsRows = await page.$$eval('.rag-row', (els) => els.map((el) => el.getAttribute('data-rag-row')));
    await page.locator('.rag-row').nth(0).locator('.rag-btn-green').click();
    await page.locator('.rag-row').nth(1).locator('.rag-btn-red').click();
    await page.waitForTimeout(150);
    const mathsStats = await page.evaluate(() => ({
      green: document.querySelector('.rag-stat-green strong')?.textContent.trim(),
      red: document.querySelector('.rag-stat-red strong')?.textContent.trim(),
      untested: document.querySelector('.rag-stat-untested strong')?.textContent.trim(),
      foot: document.querySelector('.rag-overview-foot')?.innerText.replace(/\s+/g, ' ').trim(),
      tab: document.querySelector('.rag-subject.is-active')?.innerText.replace(/\s+/g, ' ').trim(),
    }));
    check('RAG rating updates counts for a new subject', mathsRows.length === 41 && (mathsRows[0] || '').startsWith('mathematics:') && mathsStats.green === '1' && mathsStats.red === '1' && mathsStats.untested === '39' && /2 of 41 rated/.test(mathsStats.foot) && /1 red and 0 amber across all subjects/.test(mathsStats.foot) && /1 red · 0 amber/.test(mathsStats.tab), `${mathsStats.foot} · tab: ${mathsStats.tab}`);

    await page.click('.rag-filters [data-action="rag-filter"][data-filter="red"]');
    await page.waitForTimeout(150);
    const redRows = await page.evaluate(() => ({
      count: document.querySelectorAll('.rag-row').length,
      ids: Array.from(document.querySelectorAll('.rag-row')).map((el) => el.getAttribute('data-rag-row')),
    }));
    check('Red filter shows only the weak subtopic', redRows.count === 1 && (redRows.ids[0] || '').startsWith('mathematics:'), redRows.ids.join(', '));
    await page.click('.rag-filters [data-action="rag-filter"][data-filter="all"]');
    await page.waitForTimeout(150);
    const allRestored = await page.evaluate(() => ({
      rows: document.querySelectorAll('.rag-row').length,
      active: document.querySelector('.rag-filters .chip.is-active')?.textContent.replace(/\s+/g, ' ').trim() || '',
    }));
    check('"All" filter chip restores every subtopic', allRestored.rows === 41 && /^All 41/.test(allRestored.active), `${allRestored.rows} rows; active: ${allRestored.active}`);

    // RAG -> practice questions on Chemistry Paper 2 Organic Chemistry.
    await clickLabelled(page, '.rag-subject', 'Chemistry');
    const organic = page.locator('.rag-topic').filter({ has: page.locator('.rag-topic-titlewrap strong', { hasText: 'Organic Chemistry' }) }).first();
    if (!(await organic.evaluate((el) => el.classList.contains('is-open')))) await organic.locator('.rag-topic-head').click();
    await page.waitForTimeout(100);
    await organic.locator('[data-action="rag-practice"]').click();
    await page.waitForSelector('.papers-view');
    await page.waitForTimeout(120);
    const linkedPractice = await page.evaluate(() => ({
      subject: document.querySelector('.pq-subject.is-active strong')?.textContent.trim(),
      paper: document.querySelector('.pq-paper-tabs .seg-tab.is-active')?.textContent.trim(),
      topic: document.querySelector('[data-change="papers-topic"]')?.value,
      cards: document.querySelectorAll('.pq-card').length,
      stat: document.querySelector('.pq-list-stat')?.textContent.trim(),
      first: document.querySelector('.pq-card .pq-question')?.textContent.trim() || '',
    }));
    check('RAG "Practise exam questions" opens the right paper and topic', linkedPractice.subject === 'Chemistry' && linkedPractice.paper === 'Paper 2' && linkedPractice.topic === 'Organic Chemistry' && linkedPractice.cards === 2 && /2 questions/.test(linkedPractice.stat) && /cracking/i.test(linkedPractice.first), JSON.stringify(linkedPractice));

    // RAG -> knowledge organiser for the same topic.
    await gotoRoute(page, 'rag', '.rag-view');
    await page.waitForSelector('.rag-view');
    await clickLabelled(page, '.rag-subject', 'Chemistry');
    const organic2 = page.locator('.rag-topic').filter({ has: page.locator('.rag-topic-titlewrap strong', { hasText: 'Organic Chemistry' }) }).first();
    if (!(await organic2.evaluate((el) => el.classList.contains('is-open')))) await organic2.locator('.rag-topic-head').click();
    await page.waitForTimeout(100);
    await organic2.locator('[data-action="rag-learn"]').click();
    await page.waitForSelector('.knowledge-view');
    await page.waitForTimeout(150);
    const linkedKo = await page.evaluate(() => ({
      chip: document.querySelector('.ko-subjects .chip.is-active')?.textContent.replace(/\s+/g, ' ').trim(),
      query: document.querySelector('#ko-query')?.value,
      openId: document.querySelector('.ko-card.is-open')?.getAttribute('data-ko-id'),
      meta: document.querySelector('.ko-card.is-open .ko-card-meta')?.textContent.replace(/\s+/g, ' ').trim(),
      openCount: document.querySelectorAll('.ko-card.is-open').length,
      focused: document.activeElement?.id,
    }));
    check('RAG "Open knowledge organiser" lands on the matching organiser', linkedKo.query === 'Organic Chemistry' && linkedKo.openId === 'ko-chem-7' && /Chemistry · Organic Chemistry/.test(linkedKo.meta || '') && linkedKo.openCount === 1 && linkedKo.focused === 'ko-chem-7', JSON.stringify(linkedKo));

    // ---- Knowledge organisers ----
    await page.waitForSelector('.knowledge-view');
    if (await page.$('.ko-querybar [data-action="ko-clear-query"]')) await page.click('.ko-querybar [data-action="ko-clear-query"]');
    await page.click('.ko-subjects [data-action="ko-subject"][data-id="all"]');
    await page.waitForTimeout(120);
    const koOverview = await page.evaluate(() => ({
      chips: Array.from(document.querySelectorAll('.ko-subjects .chip')).map((el) => el.textContent.replace(/\s+/g, ' ').trim()),
      cards: document.querySelectorAll('.ko-card').length,
      countText: document.querySelector('.ko-result-count')?.textContent.replace(/\s+/g, ' ').trim(),
      placeholder: document.querySelector('#ko-query')?.getAttribute('placeholder'),
    }));
    const koChipsExpected = ['All 50', 'Chemistry 11', 'Biology 11', 'Physics 9', 'Maths 7', 'English Language 3', 'English Literature 9'];
    check('knowledge organisers show 50 entries and 7 subject filters', koOverview.cards === 50 && JSON.stringify(koOverview.chips) === JSON.stringify(koChipsExpected) && /50 knowledge organisers/.test(koOverview.countText) && /50 organisers/.test(koOverview.placeholder || ''), `${koOverview.cards} cards; ${koOverview.countText}`);

    const searchKo = async (query) => {
      await page.fill('#ko-query', query);
      await page.waitForTimeout(180);
      return page.evaluate(() => ({
        count: document.querySelectorAll('.ko-card').length,
        ids: Array.from(document.querySelectorAll('.ko-card')).map((el) => el.getAttribute('data-ko-id')),
        openIds: Array.from(document.querySelectorAll('.ko-card.is-open')).map((el) => el.getAttribute('data-ko-id')),
        resultText: document.querySelector('.ko-result-count')?.textContent.replace(/\s+/g, ' ').trim(),
        empty: document.querySelector('.empty-state h3')?.textContent.trim() || null,
      }));
    };
    const koMacbeth = await searchKo('Macbeth');
    const macbethBody = await page.evaluate(() => {
      const card = document.querySelector('.ko-card.is-open');
      return {
        points: card?.querySelectorAll('.ko-points li').length || 0,
        keywords: card?.querySelectorAll('.ko-keyword').length || 0,
        title: card?.querySelector('.ko-card-heading strong')?.textContent.trim() || '',
      };
    });
    check('search finds Macbeth and opens the matching organiser', koMacbeth.count === 1 && koMacbeth.ids[0] === 'ko-eng-lit-macbeth' && koMacbeth.openIds[0] === 'ko-eng-lit-macbeth' && macbethBody.points >= 4 && macbethBody.keywords >= 4, `${koMacbeth.resultText}; ${macbethBody.points} points, ${macbethBody.keywords} keywords`);
    for (const [term, ids, label] of [
      ['quadratic', ['ko-math-algebra', 'ko-math-grade9-toolkit'], 'Maths algebra and the Grade 9 maths toolkit'],
      ['Power and Conflict', ['ko-eng-lit-power', 'ko-eng-lit-romeo', 'ko-eng-lit-power-poems'], 'Power and Conflict anthology, Romeo and Juliet and the poem-by-poem grid'],
      ['phototropism', ['ko-bio-homeo', 'ko-bio-practical-skills'], 'Biology homeostasis and required practicals'],
    ]) {
      const res = await searchKo(term);
      const matchText = new RegExp(`^${ids.length} organiser${ids.length === 1 ? '' : 's'} match`);
      check(`organiser search "${term}" finds ${label}`, res.count === ids.length && JSON.stringify(res.ids) === JSON.stringify(ids) && matchText.test(res.resultText || ''), `${res.resultText}; ${res.ids.join(', ')}`);
    }
    const koMiss = await searchKo('zzzznotatopic');
    check('organiser search shows a clear empty state for no matches', koMiss.count === 0 && /No organiser matches/.test(koMiss.empty || ''), koMiss.empty || 'missing empty state');
    await page.click('.ko-querybar [data-action="ko-clear-query"]');
    await page.waitForTimeout(150);

    await page.click('.ko-subjects [data-action="ko-subject"][data-id="mathematics"]');
    await page.waitForTimeout(150);
    const mathsKoCount = await page.$$eval('.ko-card', (els) => els.length);
    await page.click('.ko-card[data-ko-id="ko-math-number"] .ko-card-head');
    await page.waitForTimeout(150);
    const mathsKo = await page.evaluate(() => {
      const card = document.querySelector('.ko-card.is-open');
      return {
        id: card?.getAttribute('data-ko-id'),
        points: card?.querySelectorAll('.ko-points li').length || 0,
        formulas: card?.querySelectorAll('.ko-formulas li').length || 0,
        tip: card?.querySelector('.ko-tip p')?.textContent.trim() || '',
        actions: Array.from(card?.querySelectorAll('.ko-card-actions button') || []).map((el) => el.getAttribute('data-action')),
      };
    });
    check('Maths filter and Number organiser show facts, equations and actions', mathsKoCount === 7 && mathsKo.id === 'ko-math-number' && mathsKo.points >= 5 && mathsKo.formulas >= 3 && mathsKo.tip.length > 20 && mathsKo.actions.includes('ko-ask') && mathsKo.actions.includes('ko-to-rag'), `${mathsKoCount} cards; ${mathsKo.points} points, ${mathsKo.formulas} equations`);
    await page.click('.ko-card.is-open [data-action="ko-to-rag"]');
    await page.waitForSelector('.rag-view');
    await page.waitForTimeout(150);
    const koToRag = await page.evaluate(() => ({
      subject: document.querySelector('.rag-subject.is-active strong')?.textContent.trim(),
      openTopic: document.querySelector('.rag-topic.is-open .rag-topic-titlewrap strong')?.textContent.trim(),
    }));
    check('"Rate it in RAG" opens the matching RAG topic', koToRag.subject === 'Maths' && koToRag.openTopic === 'Number', JSON.stringify(koToRag));

    // ---- Past-paper practice ----
    await gotoRoute(page, 'papers', '.papers-view');
    const papersExpected = [
      { subject: 'Chemistry', count: 2, papers: { 'Paper 1': 15, 'Paper 2': 8 }, boardLink: 'AQA', boardUrl: 'aqa.org.uk/subjects/chemistry/gcse/chemistry-8462' },
      { subject: 'Biology', count: 2, papers: { 'Paper 1': 25, 'Paper 2': 8 }, boardLink: 'AQA', boardUrl: 'aqa.org.uk/subjects/biology/gcse/biology-8461' },
      { subject: 'Physics', count: 2, papers: { 'Paper 1': 26, 'Paper 2': 7 }, boardLink: 'AQA', boardUrl: 'aqa.org.uk/subjects/physics/gcse/physics-8463' },
      { subject: 'Maths', count: 1, papers: { 'Exam-style questions': 8 }, boardLink: 'Edexcel (Pearson)', boardUrl: 'qualifications.pearson.com/en/qualifications/edexcel-gcses/mathematics-2015.html' },
      { subject: 'English Language', count: 2, papers: { 'Paper 1': 3, 'Paper 2': 3 }, boardLink: 'AQA', boardUrl: 'aqa.org.uk/subjects/english/gcse/english-language-8700' },
      { subject: 'English Literature', count: 2, papers: { 'Paper 1': 5, 'Paper 2': 3 }, boardLink: 'AQA', boardUrl: 'aqa.org.uk/subjects/english/gcse/english-literature-8702' },
    ];
    const paperTabs = await page.$$eval('.pq-subject', (els) => els.map((el) => ({
      label: el.querySelector('strong')?.textContent.trim() || '',
      count: Number((el.querySelector('small')?.textContent || '').match(/\d+/)?.[0] || 0),
    })));
    const subjectMismatch = papersExpected.flatMap((expected) => {
      const actual = paperTabs.find((t) => t.label === expected.subject);
      if (!actual) return [`${expected.subject}: missing tab`];
      return actual.count === expected.count ? [] : [`${expected.subject}: ${actual.count} papers != ${expected.count}`];
    });
    check('past-paper view lists the 6 profile subjects with their paper counts', paperTabs.length === 6 && JSON.stringify(paperTabs.map((t) => t.label)) === JSON.stringify(papersExpected.map((e) => e.subject)) && subjectMismatch.length === 0, subjectMismatch.length ? subjectMismatch.join('; ') : `${paperTabs.length} subjects`);

    const paperResults = [];
    for (const expected of papersExpected) {
      await clickLabelled(page, '.pq-subject', expected.subject);
      const labels = await page.$$eval('.pq-paper-tabs .seg-tab', (els) => els.map((el) => el.textContent.trim()));
      const counts = {};
      for (const label of labels) {
        await page.locator('.pq-paper-tabs .seg-tab').filter({ hasText: exactText(label) }).click();
        await page.waitForTimeout(70);
        counts[label] = await page.$$eval('.pq-card', (els) => els.length);
      }
      const links = await page.$$eval('.pq-link-card', (els) => els.map((el) => ({
        board: el.querySelector('.pq-link-board')?.textContent.trim() || '',
        href: el.getAttribute('href') || '',
        target: el.getAttribute('target') || '',
      })));
      paperResults.push({ subject: expected.subject, labels, counts, links, total: Object.values(counts).reduce((n, c) => n + c, 0) });
    }
    const paperMismatch = [];
    let totalQuestions = 0;
    for (const expected of papersExpected) {
      const actual = paperResults.find((r) => r.subject === expected.subject);
      if (!actual) { paperMismatch.push(`${expected.subject}: missing`); continue; }
      totalQuestions += actual.total;
      if (JSON.stringify(actual.labels) !== JSON.stringify(Object.keys(expected.papers))) paperMismatch.push(`${expected.subject}: tabs ${JSON.stringify(actual.labels)}`);
      for (const [paper, count] of Object.entries(expected.papers)) {
        if (actual.counts[paper] !== count) paperMismatch.push(`${expected.subject} ${paper}: ${actual.counts[paper]} != ${count}`);
      }
      const official = actual.links.find((l) => l.board.includes(expected.boardLink) && l.href.includes(expected.boardUrl));
      if (!official || !/^https:\/\//.test(official.href) || official.target !== '_blank') {
        paperMismatch.push(`${expected.subject}: official link ${JSON.stringify(official)}`);
      }
    }
    check('every subject has its paper tabs, question counts and official exam-board link', paperMismatch.length === 0 && totalQuestions === 111, paperMismatch.length ? paperMismatch.join('; ') : `${papersExpected.length} subjects, ${totalQuestions} questions checked`);
    const mathsLinks = paperResults.find((r) => r.subject === 'Maths')?.links || [];
    const edexcelAt = mathsLinks.findIndex((l) => /Edexcel/.test(l.board) && /edexcel-gcses\/mathematics/.test(l.href));
    const aqaAltAt = mathsLinks.findIndex((l) => /AQA/.test(l.board) && /mathematics-8300/.test(l.href));
    check('Maths lists Edexcel first with AQA as the alternative board', edexcelAt >= 0 && aqaAltAt > edexcelAt && mathsLinks.some((l) => /Physics & Maths Tutor/.test(l.board)), mathsLinks.map((l) => l.board).join(' | '));

    await clickLabelled(page, '.pq-subject', 'Maths');
    const mathsList = await page.evaluate(() => ({
      cards: document.querySelectorAll('.pq-card').length,
      firstTopic: document.querySelector('.pq-card .pq-topic-line')?.textContent.trim() || '',
      stat: document.querySelector('.pq-list-stat')?.textContent.trim() || '',
    }));
    check('Maths lists its 8 exam-style questions starting with Number', mathsList.cards === 8 && /^Number/.test(mathsList.firstTopic) && /^8 questions/.test(mathsList.stat), `${mathsList.cards} cards; ${mathsList.firstTopic}; ${mathsList.stat}`);

    // Quick practice set: answer, reveal, self-mark, next, results, back to list.
    await page.click('.pq-start-wrap [data-action="papers-start"][data-mode="practice"]');
    await page.waitForSelector('.pq-runner');
    const runnerStart = await page.evaluate(() => ({
      heading: document.querySelector('.pq-runner-sub')?.textContent.replace(/\s+/g, ' ').trim(),
      topic: document.querySelector('.pq-card-active .pq-topic-line')?.textContent.trim(),
      marks: document.querySelector('.pq-card-active .pq-marks')?.textContent.trim(),
      badges: Array.from(document.querySelectorAll('.pq-card-active .pq-badge')).map((el) => el.textContent.trim()),
      question: document.querySelector('.pq-card-active .pq-question')?.textContent.trim() || '',
      hasAnswerBox: Boolean(document.querySelector('#paper-answer')),
    }));
    check('practice set starts on the first weak-topic question', /^Question 1 of 8\b/.test(runnerStart.heading || '') && runnerStart.topic === 'Number · Percentages' && runnerStart.marks === '2 marks' && runnerStart.badges.includes('Calculate') && /coat costs £68/.test(runnerStart.question) && runnerStart.hasAnswerBox, JSON.stringify(runnerStart));

    await page.fill('#paper-answer', '£68 × 0.85 = £57.80');
    await page.click('[data-action="papers-reveal"]');
    await page.waitForSelector('.pq-card-active .pq-scheme');
    const revealed = await page.evaluate(() => ({
      heading: document.querySelector('.pq-card-active .pq-scheme h4')?.textContent.replace(/\s+/g, ' ').trim(),
      points: Array.from(document.querySelectorAll('.pq-card-active .pq-markpoints li .pq-point-text')).map((el) => el.textContent.replace(/\s+/g, ' ').trim()),
      answer: document.querySelector('#paper-answer')?.value,
    }));
    check('revealing the mark scheme keeps the answer and lists the mark points', /Mark scheme/.test(revealed.heading || '') && /0 \/ 2 marks ticked/.test(revealed.heading || '') && revealed.points.length === 2 && revealed.points.join(' ').includes('0.85') && revealed.answer === '£68 × 0.85 = £57.80', `${revealed.heading}; ${revealed.points.length} mark points`);

    const pointBoxes = page.locator('.pq-card-active input[data-change="paper-point"]');
    const pointCount = await pointBoxes.count();
    for (let i = 0; i < pointCount; i += 1) await pointBoxes.nth(i).check();
    await page.waitForTimeout(120);
    const marked = await page.evaluate(() => ({
      heading: document.querySelector('.pq-card-active .pq-scheme h4')?.textContent.replace(/\s+/g, ' ').trim(),
      checked: document.querySelectorAll('.pq-card-active input[data-change="paper-point"]:checked').length,
    }));
    await page.click('[data-action="papers-next"]');
    await page.waitForFunction(() => (document.querySelector('.pq-runner-sub')?.textContent || '').includes('Question 2'));
    const secondQuestion = await page.evaluate(() => ({
      heading: document.querySelector('.pq-runner-sub')?.textContent.replace(/\s+/g, ' ').trim(),
      doneInQueue: Array.from(document.querySelectorAll('.pq-queue li')).filter((li) => /· done/.test(li.textContent || '')).length,
    }));
    check('self-marking awards full marks, advances to Question 2 and records the mark', /2 \/ 2 marks ticked/.test(marked.heading || '') && marked.checked === 2 && /^Question 2 of 8\b/.test(secondQuestion.heading || '') && secondQuestion.doneInQueue === 1, `${secondQuestion.heading}; ${secondQuestion.doneInQueue} done in queue`);

    for (let q = 2; q <= 8; q += 1) {
      await page.click('[data-action="papers-reveal"]');
      await page.waitForSelector('.pq-card-active .pq-scheme');
      const boxes = page.locator('.pq-card-active input[data-change="paper-point"]');
      const n = await boxes.count();
      for (let i = 0; i < n; i += 1) await boxes.nth(i).check();
      await page.waitForTimeout(60);
      await page.click('[data-action="papers-next"]');
      if (q < 8) {
        await page.waitForFunction((next) => (document.querySelector('.pq-runner-sub')?.textContent || '').includes(`Question ${next} `), q + 1);
      } else {
        await page.waitForSelector('.pq-results');
      }
    }
    const finish = await page.evaluate(() => {
      const hero = document.querySelector('.pq-result-scoreline strong')?.textContent.replace(/\s+/g, '').trim() || '';
      const match = hero.match(/^(\d+)\/(\d+)$/);
      return {
        hero,
        gained: match ? Number(match[1]) : -1,
        total: match ? Number(match[2]) : -1,
        rows: document.querySelectorAll('.pq-result-row').length,
        full: document.querySelectorAll('.pq-result-item.pq-result-full').length,
        heading: document.querySelector('.pq-result-hero .pq-runner-kicker')?.textContent.trim(),
      };
    });
    check('finishing the set shows a full-marks results screen', finish.heading === 'Practice complete' && finish.gained === finish.total && finish.total > 0 && finish.rows === 8 && finish.full === 8, `${finish.hero}; ${finish.full}/${finish.rows} full`);
    await page.click('.pq-results [data-action="papers-end"]');
    await page.waitForSelector('.pq-cards');
    const backToList = await page.evaluate(() => ({
      cards: document.querySelectorAll('.pq-card').length,
      saved: document.querySelectorAll('.pq-saved-mark').length,
      markedFull: document.querySelectorAll('.pq-saved-full').length,
      stat: document.querySelector('.pq-list-stat')?.textContent.trim(),
    }));
    check('ending the set returns to the list with all marks saved', backToList.cards === 8 && backToList.saved === 8 && backToList.markedFull === 8 && /^8 questions/.test(backToList.stat || ''), `${backToList.cards} cards; ${backToList.stat}`);

    // ---- Calendar: personal school calendar import + revision timetable ----
    await clickTab(page, 'plan');
    await page.waitForSelector('.plan-menu-view');
    await page.click('.menu-card-head [data-route="timetable"]');
    await page.waitForSelector('.cal-view');
    const calDefault = await page.evaluate(() => ({
      badge: document.querySelector('.tt-week-badge')?.textContent.trim(),
      setupCard: Boolean(document.querySelector('.cal-setup')),
      lessons: document.querySelectorAll('.cal-event[data-kind="lesson"]').length,
      events: document.querySelectorAll('.cal-event').length,
      blocks: document.querySelectorAll('.cal-block[data-kind="revision"]').length,
    }));
    check('calendar starts with no timetable card or import alert and a default revision plan', calDefault.badge === 'Default week' && !calDefault.setupCard && calDefault.lessons === 0 && calDefault.events === 0 && calDefault.blocks > 0, `${calDefault.badge}: ${calDefault.blocks} blocks, ${calDefault.lessons} lessons`);

    // Calendar cleanup: no Edit revision timetable / Weekly plan buttons, a + add button and no phone hint.
    const calClean = await page.evaluate(() => ({
      edit: Boolean(document.querySelector('.cal-view [data-action="open-revision-plan"]')),
      weekly: Boolean(document.querySelector('.cal-view [data-action="open-weekly-plan"]')),
      addBtn: Boolean(document.querySelector('.cal-view .cal-add-btn[data-action="cal-new-event"]')),
      settingsInBar: Boolean(document.querySelector('.cal-view .tt-weekbar [data-action="open-timetable-settings"]')),
      hint: /Switch to List/.test(document.querySelector('.cal-view')?.textContent || ''),
    }));
    check('calendar removes Edit revision timetable and Weekly plan, uses a + add button and drops the List hint', !calClean.edit && !calClean.weekly && calClean.addBtn && calClean.settingsInBar && !calClean.hint, JSON.stringify(calClean));

    // Timetable editor: 7 days, palette blocks, drag-select free time into 20-minute study blocks,
    // drag a study block in (asks for a subject), move it, set wake/home times and reset.
    await page.click('.cal-view [data-action="open-timetable-editor"]');
    await page.waitForSelector('.te-modal .te-grid');
    const teDefault = await page.evaluate(() => ({
      cols: document.querySelectorAll('.te-modal .te-col').length,
      palette: document.querySelectorAll('.te-modal [data-te-palette]').length,
      studyPal: Boolean(document.querySelector('.te-modal [data-te-palette="study"]')),
      hwPal: Boolean(document.querySelector('.te-modal [data-te-palette="homework"]')),
      school: Array.from(document.querySelectorAll('.te-modal .te-block.is-school')).map((e) => e.textContent.replace(/\s+/g, ' ').trim()),
      wake: document.querySelector('#te-wake')?.value || '',
      home: document.querySelector('#te-home')?.value || '',
    }));
    check('Timetable editor opens with 7 days, 5 palette blocks and school 08:00–17:00 Mon–Fri', teDefault.cols === 7 && teDefault.palette === 5 && teDefault.studyPal && teDefault.hwPal && teDefault.school.length === 5 && teDefault.school.every((t) => /School/.test(t) && /08:00–17:00/.test(t)) && teDefault.wake === '07:00' && teDefault.home === '17:00', JSON.stringify(teDefault));

    // Hold and drag on Saturday 09:00–10:00 to select it, then mark it Free to study.
    await page.locator('.te-modal .te-grid').scrollIntoViewIfNeeded();
    const satSel = await page.locator('.te-modal .te-col[data-day="5"]').boundingBox();
    await page.mouse.move(satSel.x + satSel.width / 2, satSel.y + 88);
    await page.mouse.down();
    await page.mouse.move(satSel.x + satSel.width / 2, satSel.y + 124, { steps: 6 });
    await page.mouse.up();
    await page.waitForSelector('.te-selection-bar');
    const selLabel = (await page.textContent('.te-selection-label'))?.replace(/\s+/g, ' ').trim() || '';
    await page.click('.te-selection-bar [data-action="te-apply"][data-kind="study"]');
    await page.waitForSelector('.te-selection-bar', { state: 'detached' });
    const selStudy = await page.evaluate(() => {
      const blocks = (JSON.parse(localStorage.getItem('keystone.weekly-plan.v1') || '{}').blocks || []).filter((b) => b.day === 5 && b.cat === 'study');
      return { blocks, dom: document.querySelectorAll('.te-modal .te-block.is-study').length };
    });
    check('dragging an area and marking it Free to study fills it with 20-minute study blocks', /Sat/.test(selLabel) && /09:00–10:00/.test(selLabel) && selStudy.blocks.length === 3 && selStudy.blocks.every((b, i) => b.kind === 'study' && b.start === `09:${String(i * 20).padStart(2, '0')}` && b.end === ['09:20', '09:40', '10:00'][i]) && selStudy.dom === 3, `${selLabel}; ${JSON.stringify(selStudy.blocks.map((b) => `${b.start}-${b.end}`))}`);

    // Drag the Studying palette block onto Sunday at 11:00: the subject picker opens.
    await page.evaluate(() => { const m = document.querySelector('.te-modal .modal-body'); if (m) m.scrollTop = 0; });
    await page.waitForTimeout(80);
    const palBox = await page.locator('.te-modal [data-te-palette="study"]').boundingBox();
    const sunCol = await page.locator('.te-modal .te-col[data-day="6"]').boundingBox();
    await page.mouse.move(palBox.x + palBox.width / 2, palBox.y + palBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(palBox.x + palBox.width / 2 + 20, palBox.y + palBox.height / 2 + 12, { steps: 3 });
    await page.mouse.move(sunCol.x + sunCol.width / 2, sunCol.y + 168, { steps: 8 });
    await page.mouse.up();
    await page.waitForSelector('.te-subject-pick');
    const pickHeading = (await page.textContent('.te-subject-pick h3'))?.trim() || '';
    const pickBtn = page.locator('.te-pick-subject[data-subject]:not([data-subject=""])').first();
    const pickedSubject = (await pickBtn.getAttribute('data-subject')) || '';
    await pickBtn.click();
    await page.waitForSelector('.te-subject-pick', { state: 'detached' });
    const palStudy = await page.evaluate(() => {
      const blocks = JSON.parse(localStorage.getItem('keystone.weekly-plan.v1') || '{}').blocks || [];
      return blocks.find((b) => b.day === 6 && b.cat === 'study');
    });
    check('dropping a Studying block asks for a subject and saves a 20-minute block', /Which subject/i.test(pickHeading) && Boolean(palStudy) && palStudy.start === '11:00' && palStudy.end === '11:20' && palStudy.subjectId === pickedSubject && palStudy.kind === 'study', `${pickHeading}; ${JSON.stringify(palStudy)}`);

    // Move that study block down to 12:00: the picker opens again and the block stays 20 minutes.
    const moveBox = await page.locator(`.te-modal .te-block[data-id="${palStudy.id}"]`).boundingBox();
    await page.mouse.move(moveBox.x + moveBox.width / 2, moveBox.y + moveBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(moveBox.x + moveBox.width / 2, moveBox.y + moveBox.height / 2 + 20, { steps: 4 });
    await page.mouse.move(moveBox.x + moveBox.width / 2, moveBox.y + moveBox.height / 2 + 43, { steps: 4 });
    await page.mouse.up();
    await page.waitForSelector('.te-subject-pick');
    await page.click(`.te-pick-subject[data-subject="${pickedSubject}"]`);
    await page.waitForSelector('.te-subject-pick', { state: 'detached' });
    const movedStudy = await page.evaluate((id) => (JSON.parse(localStorage.getItem('keystone.weekly-plan.v1') || '{}').blocks || []).find((b) => b.id === id), palStudy.id);
    check('dragging a study block asks for its subject again and keeps it at 20 minutes', Boolean(movedStudy) && movedStudy.start === '12:00' && movedStudy.end === '12:20' && movedStudy.subjectId === pickedSubject, JSON.stringify(movedStudy));

    // A study block can also be edited in full (times, note, remove) from its subject picker.
    await page.click(`.te-modal .te-block[data-id="${palStudy.id}"]`);
    await page.waitForSelector('.te-subject-pick');
    await page.click('.te-subject-pick [data-action="te-pick-edit"]');
    await page.waitForSelector('.te-form #te-title');
    const studyEdit = await page.evaluate(() => ({
      title: Boolean(document.querySelector('.te-form #te-title')),
      start: Boolean(document.querySelector('.te-form #te-start')),
      subject: Boolean(document.querySelector('.te-form #te-subject')),
      remove: Boolean(document.querySelector('.te-form [data-action="wp-delete"]')),
      pickerClosed: !document.querySelector('.te-subject-pick'),
    }));
    check('the study block picker opens the full block editor with times, subject and Remove', Object.values(studyEdit).every(Boolean), JSON.stringify(studyEdit));
    await page.click('.te-form [data-action="wp-cancel"]');

    // A normal block resizes from its bottom edge, like the weekly plan did.
    await page.click('.te-palette-item[data-cat="out"]');
    await page.waitForTimeout(150);
    const outBlock = await page.evaluate(() => (JSON.parse(localStorage.getItem('keystone.weekly-plan.v1') || '{}').blocks || []).find((b) => b.cat === 'out'));
    const outBox = await page.locator(`.te-modal .te-block[data-id="${outBlock.id}"]`).boundingBox();
    await page.mouse.move(outBox.x + outBox.width / 2, outBox.y + outBox.height - 3);
    await page.mouse.down();
    await page.mouse.move(outBox.x + outBox.width / 2, outBox.y + outBox.height - 3 + 12, { steps: 3 });
    await page.mouse.move(outBox.x + outBox.width / 2, outBox.y + outBox.height - 3 + 21, { steps: 3 });
    await page.mouse.up();
    await page.waitForTimeout(120);
    const resizedOut = await page.evaluate((id) => (JSON.parse(localStorage.getItem('keystone.weekly-plan.v1') || '{}').blocks || []).find((b) => b.id === id), outBlock.id);
    check('normal blocks resize from the bottom edge', Boolean(resizedOut) && resizedOut.end > outBlock.end && resizedOut.start === outBlock.start, `${outBlock.start}–${outBlock.end} -> ${resizedOut?.start}–${resizedOut?.end}`);

    // Wake-up and back-from-school times update the grid start and weekday school blocks.
    await page.fill('#te-wake', '06:30');
    await page.fill('#te-home', '15:30');
    await page.click('form[data-form="te-hours"] button[type="submit"]');
    await page.waitForTimeout(180);
    const hoursState = await page.evaluate(() => {
      const plan = JSON.parse(localStorage.getItem('keystone.weekly-plan.v1') || '{}');
      const school = (plan.blocks || []).filter((b) => b.cat === 'school');
      return {
        wake: plan.wake, home: plan.home,
        gridStart: document.querySelector('.te-modal .te-grid')?.dataset.start || '',
        allEnd: school.length === 5 && school.every((b) => b.end === '15:30'),
        wakeInput: document.querySelector('#te-wake')?.value || '',
      };
    });
    check('wake-up and home times save, move the grid start and shorten weekday school blocks', hoursState.wake === '06:30' && hoursState.home === '15:30' && hoursState.gridStart === '360' && hoursState.allEnd && hoursState.wakeInput === '06:30', JSON.stringify(hoursState));

    // Clicking a school block opens the edit form; cancel it, then reset the week.
    await page.click('.te-modal .te-block.is-school');
    await page.waitForSelector('.te-modal form[data-form="weekly-block"]');
    const editForm = await page.evaluate(() => ({
      cat: document.querySelector('.te-modal form[data-form="weekly-block"] input[name="cat"]')?.value || '',
      start: document.querySelector('.te-modal form[data-form="weekly-block"] input[name="start"]')?.value || '',
    }));
    check('clicking a timetable block opens the edit form with its category', editForm.cat === 'school' && editForm.start === '08:00', JSON.stringify(editForm));
    await page.click('.te-modal [data-action="wp-cancel"]');
    await page.click('.te-modal [data-action="te-reset"]');
    await page.waitForTimeout(180);
    const teReset = await page.evaluate(() => {
      const plan = JSON.parse(localStorage.getItem('keystone.weekly-plan.v1') || '{}');
      return {
        blocks: (plan.blocks || []).length,
        busy: document.querySelectorAll('.te-modal .te-block.is-school').length,
        study: document.querySelectorAll('.te-modal .te-block.is-study').length,
        end: (plan.blocks || []).every((b) => b.end === '17:00'),
        wake: plan.wake, home: plan.home,
      };
    });
    check('Reset week restores school 08:00–17:00 Mon–Fri and clears study blocks', teReset.blocks === 5 && teReset.busy === 5 && teReset.study === 0 && teReset.end && teReset.wake === '07:00' && teReset.home === '17:00', JSON.stringify(teReset));
    await page.click('.te-modal [data-action="close-modal"]');
    await page.waitForSelector('.te-modal', { state: 'detached' });
    await page.waitForSelector('.cal-view');

    // School calendar for this week in local wall-clock time (Mon-Fri lessons); next week is empty (holiday).
    const now = new Date();
    const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7));
    const ymd = (d) => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
    const lessonsByDay = [
      [['Maths', '090000', '095400'], ['Chemistry', '101500', '110900'], ['English Lit and Lang', '111500', '120900'], ['History', '130500', '135900'], ['PM Reg tutor', '145500', '150400'], ['Biology', '150500', '155900']],
      [['Biology', '090000', '095400'], ['Mathematics', '100000', '105400'], ['Spanish', '111500', '120900'], ['Graphics GCSE', '130500', '135900'], ['PE Core', '140000', '145400'], ['English Lit and Lang', '150500', '155900']],
      [['Chemistry', '090000', '095400'], ['Mathematics', '100000', '105400'], ['RE (PRE)', '111500', '120900'], ['IT', '130500', '135900'], ['Physics', '140000', '145400']],
      [['Physics', '090000', '095400'], ['English Lit and Lang', '100000', '105400'], ['History', '111500', '120900'], ['Spanish', '130500', '135900'], ['Mathematics', '140000', '145400']],
      [['Mathematics', '090000', '095400'], ['Biology', '100000', '105400'], ['Chemistry', '111500', '120900'], ['Graphics GCSE', '130500', '135900'], ['IT', '140000', '145400']],
    ];
    const icsLines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Keystone E2E//EN', 'CALSCALE:GREGORIAN'];
    lessonsByDay.forEach((lessons, dayIndex) => {
      const day = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + dayIndex);
      for (const [title, start, end] of lessons) {
        icsLines.push('BEGIN:VEVENT', `UID:e2e-${dayIndex}-${start}@keystone`, `DTSTAMP:${ymd(day)}T000000Z`, `DTSTART:${ymd(day)}T${start}`, `DTEND:${ymd(day)}T${end}`, `SUMMARY:${title}`, 'END:VEVENT');
      }
    });
    // An all-day event must be ignored (INSET days are not timed lessons).
    const insetNext = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 1);
    icsLines.push('BEGIN:VEVENT', 'UID:e2e-inset@keystone', 'DTSTAMP:20260101T000000Z', `DTSTART;VALUE=DATE:${ymd(monday)}`, `DTEND;VALUE=DATE:${ymd(insetNext)}`, 'SUMMARY:INSET day', 'END:VEVENT', 'END:VCALENDAR');
    const ics = icsLines.join('\r\n');

    // Settings -> Timetable: the switch stays disabled until a calendar is imported.
    await page.click('[data-action="open-timetable-settings"]');
    await page.waitForSelector('.settings-layout');
    const beforeImport = await page.evaluate(() => ({
      switchDisabled: Boolean(document.querySelector('.tt-switch')?.disabled),
      tab: document.querySelector('.settings-nav-item.is-active')?.textContent.replace(/\s+/g, ' ').trim(),
    }));
    check('Settings has a Timetable tab and cannot enable a timetable before import', beforeImport.tab === 'Timetable' && beforeImport.switchDisabled, JSON.stringify(beforeImport));
    const ttPanel = await page.evaluate(() => {
      const text = document.querySelector('.settings-content')?.textContent.replace(/\s+/g, ' ').trim() || '';
      return {
        duplicateHelp: /Where to get the file/i.test(text),
        setupSetting: /Timetable setup card/i.test(text),
        importBtn: Boolean(document.querySelector('[data-action="open-timetable-import"]')),
        hiddenInput: Boolean(document.querySelector('.settings-content #settings-timetable-input')),
      };
    });
    check('Timetable settings has no duplicate help or setup-card setting and imports in a popup', !ttPanel.duplicateHelp && !ttPanel.setupSetting && ttPanel.importBtn && !ttPanel.hiddenInput, JSON.stringify(ttPanel));
    await page.click('[data-action="open-timetable-import"]');
    await page.waitForSelector('.modal #settings-timetable-input', { state: 'attached' });
    const importModal = await page.evaluate(() => (document.querySelector('.modal')?.textContent.replace(/\s+/g, ' ').trim() || '').slice(0, 400));
    check('timetable import popup explains the file in one short note', /Import your school timetable/i.test(importModal) && /Choose the calendar file/i.test(importModal) && /\.ics/.test(importModal) && /\.zip/.test(importModal), importModal.slice(0, 90));
    await page.setInputFiles('#settings-timetable-input', { name: 'school-calendar.ics', mimeType: 'text/calendar', buffer: Buffer.from(ics, 'utf8') });
    await page.waitForSelector('.tt-switch.is-on');
    const afterImport = await page.evaluate(() => {
      let stored = null;
      try { stored = JSON.parse(localStorage.getItem('keystone.calendar.v1') || 'null'); } catch { /* ignore */ }
      return {
        on: Boolean(document.querySelector('.tt-switch.is-on')),
        text: document.querySelector('.tt-settings-card')?.textContent.replace(/\s+/g, ' ').trim() || '',
        enabled: stored?.enabled,
        events: stored?.events?.length || 0,
        allDayIgnored: !(stored?.events || []).some((e) => e.t === 'INSET day'),
      };
    });
    check('importing a school .ics enables the timetable and saves timed events', afterImport.on && /school-calendar\.ics/.test(afterImport.text) && afterImport.enabled === true && afterImport.events === 27 && afterImport.allDayIgnored, `${afterImport.events} events`);
    await page.click('.modal-head [data-action="close-modal"]');
    await page.waitForSelector('.cal-view');

    const school = await page.evaluate(() => {
      const events = Array.from(document.querySelectorAll('.cal-event[data-kind="lesson"]')).map((el) => ({ date: el.dataset.date, start: el.dataset.start, end: el.dataset.end, subject: el.dataset.subject }));
      const otherEvents = document.querySelectorAll('.cal-event[data-kind="event"]').length;
      const blocks = Array.from(document.querySelectorAll('.cal-block[data-kind="revision"]')).map((el) => ({ date: el.dataset.date, start: el.dataset.start, end: el.dataset.end }));
      const toMin = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
      const overlap = blocks.some((b) => events.some((e) => e.date === b.date && toMin(b.start) < toMin(e.end) && toMin(b.end) > toMin(e.start)));
      const schoolDayBlocks = blocks.filter((b) => events.some((e) => e.date === b.date));
      return {
        badge: document.querySelector('.tt-week-badge')?.textContent.trim(),
        events: events.length,
        otherEvents,
        subjects: new Set(events.map((e) => e.subject)).size,
        blocks: blocks.length,
        overlap,
        schoolDayBlocks: schoolDayBlocks.length,
        earliestSchoolBlock: schoolDayBlocks.length ? schoolDayBlocks.map((b) => b.start).sort()[0] : '',
        afterSchool: schoolDayBlocks.every((b) => toMin(b.start) >= 16 * 60 + 30),
      };
    });
    // 27 timed events are stored: 24 match a GCSE subject; 3 are non-subject events (registration, core PE and core RE) shown in grey.
    check('imported lessons appear on the calendar as a school week', school.badge === 'School week' && school.events === 24 && school.otherEvents === 3 && school.subjects >= 8, `${school.badge}: ${school.events} lessons, ${school.otherEvents} other events, ${school.subjects} matched subjects`);
    check('revision blocks never overlap lessons and start after school', !school.overlap && school.blocks > 0 && school.afterSchool && /^1[6-9]:\d\d$/.test(school.earliestSchoolBlock || ''), `${school.blocks} blocks; first after-school block at ${school.earliestSchoolBlock}`);

    await page.click('[data-action="tt-week"][data-delta="1"]');
    await page.waitForTimeout(140);
    const holiday = await page.evaluate(() => ({
      badge: document.querySelector('.tt-week-badge')?.textContent.trim(),
      events: document.querySelectorAll('.cal-event').length,
      blocks: document.querySelectorAll('.cal-block[data-kind="revision"]').length,
      free: document.querySelectorAll('.cal-free').length,
    }));
    check('a week without lessons is a holiday week with more revision blocks', holiday.badge === 'Holiday week' && holiday.events === 0 && holiday.blocks > school.blocks && holiday.free === 7, `${holiday.badge}: ${holiday.blocks} blocks vs ${school.blocks}; ${holiday.free} lesson-free days`);
    await page.click('[data-action="tt-today"]');
    await page.waitForTimeout(140);

    // Edit the first revision block: change subject, link a subtopic, add a note and mark it done.
    await page.click('.cal-block[data-kind="revision"]');
    await page.waitForSelector('form[data-form="revision-block"]');
    await page.selectOption('#rev-block-subject', 'chemistry');
    await page.waitForTimeout(100);
    const subtopicValue = await page.evaluate(() => {
      const sel = document.querySelector('#rev-block-subtopic');
      const opt = Array.from(sel?.options || []).find((o) => o.value);
      return opt ? { value: opt.value, label: opt.textContent.trim() } : null;
    });
    await page.selectOption('#rev-block-subtopic', subtopicValue.value);
    await page.fill('#rev-block-label', 'Ionic bonding recap');
    await page.check('form[data-form="revision-block"] input[name="done"]');
    await page.click('form[data-form="revision-block"] button[type="submit"]');
    await page.waitForSelector('.cal-view');
    const edited = await page.evaluate(() => {
      const el = document.querySelector('.cal-block.is-done');
      const raw = JSON.parse(localStorage.getItem('keystone.revision.v1') || '{}');
      return {
        done: Boolean(el),
        linked: el?.dataset.linked || '',
        subject: el?.dataset.subject || '',
        subtopic: el?.dataset.subtopic || '',
        label: raw.overrides?.[el?.dataset.id || '']?.label || '',
        titleText: el?.getAttribute('title') || '',
      };
    });
    check('editing a block links it to a subtopic, saves a note and marks it done', edited.done && edited.linked === '1' && edited.subject === 'chemistry' && edited.subtopic === subtopicValue.value && edited.label === 'Ionic bonding recap' && /Ionic bonding recap/.test(edited.titleText), `${edited.subject} · ${edited.subtopic} · ${edited.label}`);

    // Revision timetable popup: subject priorities decide how many blocks fill each day.
    // (The calendar page is kept calm: no plan form or sessions list on the page itself.)
    const calmCal = await page.evaluate(() => ({
      planForm: Boolean(document.querySelector('.cal-view form[data-form="revision-plan"]')),
      sessions: Boolean(document.querySelector('.cal-view .cal-sessions')),
      editButton: Boolean(document.querySelector('.cal-view [data-action="open-revision-plan"]')),
      weeklyButton: Boolean(document.querySelector('.cal-view [data-action="open-weekly-plan"]')),
    }));
    check('the calendar page stays uncluttered: no Edit revision timetable or Weekly plan buttons on it', !calmCal.editButton && !calmCal.weeklyButton && !calmCal.planForm && !calmCal.sessions, JSON.stringify(calmCal));
    // Subject priorities live inside the Timetable editor now.
    await page.click('.cal-view [data-action="open-timetable-editor"]');
    await page.waitForSelector('.te-modal');
    await page.click('.te-modal [data-action="open-revision-plan"]');
    await page.waitForSelector('.rev-plan-modal form[data-form="revision-plan"]');
    // Chemistry = Normal (2 blocks a day on school days, 4 on free days); every other subject Paused.
    const previewSchool = await page.evaluate(() => {
      const form = document.querySelector('form[data-form="revision-plan"]');
      for (const input of form.querySelectorAll('input[type="radio"]')) {
        input.checked = input.name === 'load-chemistry' ? input.value === '2' : input.value === '0';
      }
      const changed = form.querySelector('input[name="load-chemistry"][value="2"]');
      changed.dispatchEvent(new Event('change', { bubbles: true }));
      return {
        school: document.getElementById('rev-auto-school')?.textContent.trim(),
        holiday: document.getElementById('rev-auto-holiday')?.textContent.trim(),
        rows: form.querySelectorAll('.rev-priority-row').length,
        radios: form.querySelectorAll('input[name="load-chemistry"]').length,
      };
    });
    check('the priorities popup previews how many blocks each day will get', previewSchool.rows > 1 && previewSchool.radios === 4 && previewSchool.school === '2' && previewSchool.holiday === '4', JSON.stringify(previewSchool));
    await page.selectOption('#rev-block-minutes', '25');
    await page.click('.rev-plan-modal form[data-form="revision-plan"] button[type="submit"]');
    await page.waitForTimeout(200);
    const plan = await page.evaluate(() => {
      const raw = JSON.parse(localStorage.getItem('keystone.revision.v1') || '{}');
      const blocks = Array.from(document.querySelectorAll('.cal-block[data-kind="revision"]'));
      return {
        cfg: raw.config || {},
        blocks: blocks.length,
        subjects: Array.from(new Set(blocks.map((el) => el.dataset.subject))),
        keptEdit: Boolean(document.querySelector('.cal-block.is-done')),
        weekMeta: document.querySelector('.tt-weekbar small')?.textContent.trim() || '',
        modalOpen: Boolean(document.querySelector('.rev-plan-modal')),
      };
    });
    check('saving priorities sets the study load and block length, and the calendar shows 2 blocks a school day', plan.cfg.loads?.chemistry === 2 && plan.cfg.loads?.biology === 0 && plan.cfg.minutes?.chemistry === 25 && plan.blocks === 14 && plan.subjects.length === 1 && plan.subjects[0] === 'chemistry' && plan.keptEdit && /2 blocks a day/.test(plan.weekMeta) && !plan.modalOpen, `${plan.blocks} blocks; ${plan.weekMeta}; ${JSON.stringify(plan.cfg.loads)}`);

    await page.click('[data-action="tt-week"][data-delta="1"]');
    await page.waitForTimeout(140);
    const holidayPlan = await page.evaluate(() => ({
      badge: document.querySelector('.tt-week-badge')?.textContent.trim(),
      blocks: document.querySelectorAll('.cal-block[data-kind="revision"]').length,
    }));
    check('free days get more blocks from the same priorities (4 a day)', holidayPlan.badge === 'Holiday week' && holidayPlan.blocks === 28, `${holidayPlan.badge}: ${holidayPlan.blocks} blocks`);
    await page.click('[data-action="tt-today"]');
    await page.waitForTimeout(140);
    // The "How to plan" tips now open in a small popup, not on the calendar page.
    const tipsInline = await page.evaluate(() => Boolean(document.querySelector('.cal-view .cal-tips')));
    await page.click('.cal-legend-tips');
    await page.waitForSelector('.cal-tips-modal .cal-tips-list');
    await page.click('.cal-tips-modal [data-action="close-modal"]');
    await page.waitForTimeout(100);
    check('planning tips live in a popup instead of cluttering the calendar', !tipsInline && !(await page.$('.cal-tips-modal')), 'tips popup opens and closes');

    // Settings switch turns the imported timetable off and on again.
    await page.click('[data-action="open-timetable-settings"]');
    await page.waitForSelector('.tt-switch.is-on');
    await page.click('.tt-switch');
    await page.waitForTimeout(140);
    const offSettings = await page.evaluate(() => ({ on: Boolean(document.querySelector('.tt-switch.is-on')), checked: document.querySelector('.tt-switch')?.getAttribute('aria-checked') }));
    await page.click('.modal-head [data-action="close-modal"]');
    await page.waitForSelector('.cal-view');
    const offView = await page.evaluate(() => ({ badge: document.querySelector('.tt-week-badge')?.textContent.trim(), events: document.querySelectorAll('.cal-event').length }));
    check('Settings can turn the imported timetable off and hide its lessons', offSettings.on === false && offSettings.checked === 'false' && offView.badge === 'Timetable off' && offView.events === 0, `${offView.badge}; events ${offView.events}`);

    await clickTab(page, 'timer');
    await page.waitForSelector('.study-hub');
    const initialTimer = (await page.textContent('#pomodoro-display')).trim();
    await page.click('#pomo-toggle');
    await page.waitForFunction((before) => (document.querySelector('#pomodoro-display')?.textContent || '').trim() !== before, initialTimer, { timeout: 8000 });
    const runningTimer = (await page.textContent('#pomodoro-display')).trim();
    const pauseLabel = (await page.textContent('#pomo-toggle')).trim();
    check('Pomodoro timer starts and counts down', /^\d{2}:\d{2}$/.test(initialTimer) && runningTimer !== initialTimer && /Pause/.test(pauseLabel), `${initialTimer} -> ${runningTimer}`);
    await page.waitForTimeout(150);
    await page.click('#pomo-toggle');
    await page.waitForTimeout(100);
    const pausedAt = (await page.textContent('#pomodoro-display')).trim();
    const resumeLabel = (await page.textContent('#pomo-toggle')).trim();
    await page.waitForTimeout(1150);
    const pausedAfter = (await page.textContent('#pomodoro-display')).trim();
    await page.click('[data-action="focus-reset"]');
    await page.waitForTimeout(100);
    const resetTimer = (await page.textContent('#pomodoro-display')).trim();
    const resetLabel = (await page.textContent('#pomo-toggle')).trim();
    check('Pomodoro pause holds the clock and reset restores the block', /Resume/.test(resumeLabel) && pausedAt === pausedAfter && resetTimer === initialTimer && /Start focus|Start break/.test(resetLabel), `paused at ${pausedAt}; reset to ${resetTimer}`);
    await context.close();
  }

  // 4b. Redesigned flow: vault live editor, subject workspace and revision task -> subtopic focus.
  {
    const { context, page } = await newPage(browser);
    await page.goto(APP_URL, { waitUntil: 'domcontentloaded' });
    await onboard(page, 'Redesign E2E');

    const nav = await page.evaluate(() => ({
      labels: Array.from(document.querySelectorAll('.nav-item')).map((el) => (el.querySelector('span:not(.nav-badge)')?.textContent || '').trim()),
      groups: Array.from(document.querySelectorAll('.nav-group-label')).map((el) => el.textContent.trim()),
    }));
    check('main navigation shows the six tabs Home, Plan, Timer, Study, Practice, More', nav.groups.length === 0 && JSON.stringify(nav.labels) === JSON.stringify(['Home', 'Plan', 'Timer', 'Study', 'Practice', 'More']), `${nav.groups.join(' / ')}: ${nav.labels.join(', ')}`);
    // Study, Practice and More menu pages preview every section and open each full page.
    await clickTab(page, 'study');
    await page.waitForSelector('.study-menu-view');
    const studyMenu = await page.evaluate(() => ({
      features: document.querySelectorAll('.menu-feature').length,
      notes: document.querySelector('.menu-feature[data-route="notes"]')?.textContent || '',
      ai: Boolean(document.querySelector('.study-menu-view [data-route="tutor"]')),
    }));
    check('Study menu previews organisers, flashcards, videos, notes and model answers', studyMenu.features >= 6 && /Notes/.test(studyMenu.notes) && studyMenu.ai, JSON.stringify({ features: studyMenu.features, ai: studyMenu.ai }));
    await clickTab(page, 'practice');
    await page.waitForSelector('.practice-menu-view');
    const practiceMenu = await page.evaluate(() => ({
      quiz: Boolean(document.querySelector('form[data-form="ai-quiz"]')),
      essay: Boolean(document.querySelector('[data-action="open-essay-practice"]')),
      targets: Boolean(document.querySelector('[data-tab="targets"]')),
      timing: Boolean(document.querySelector('[data-tab="timing"]')),
      papers: Boolean(document.querySelector('[data-route="pastpapers"]')),
    }));
    check('Practice menu offers AI quiz, essay practice, targets, timing and past papers', Object.values(practiceMenu).every(Boolean), JSON.stringify(practiceMenu));
    // AI quiz Study Mode page: interactive setup with subject, topic, difficulty and count.
    await page.evaluate(() => { window.location.hash = '#/quiz'; });
    await page.waitForSelector('.quiz-view .quiz-setup');
    const quizUi = await page.evaluate(() => ({
      form: Boolean(document.querySelector('form[data-form="quiz-setup"]')),
      subject: Boolean(document.querySelector('#quiz-subject')),
      topic: Boolean(document.querySelector('#quiz-topic')),
      difficulty: Boolean(document.querySelector('#quiz-difficulty')),
      counts: document.querySelectorAll('input[name="count"]').length,
      disabled: Boolean(document.querySelector('form[data-form="quiz-setup"] button[type="submit"]')?.disabled),
      note: /AI is not set up yet/.test(document.querySelector('.quiz-setup')?.textContent || ''),
    }));
    check('AI quiz opens an interactive Study Mode setup with subject, topic, difficulty and count', quizUi.form && quizUi.subject && quizUi.topic && quizUi.difficulty && quizUi.counts === 3 && quizUi.disabled && quizUi.note, JSON.stringify(quizUi));
    // More opens a side-menu popup with expandable groups of every page.
    await clickTab(page, 'more');
    await page.waitForSelector('.side-menu');
    const sideClosed = await page.evaluate(() => ({
      home: Boolean(document.querySelector('.side-menu .side-menu-plain [data-route="home"]')),
      timer: Boolean(document.querySelector('.side-menu .side-menu-plain [data-route="timer"]')),
      groups: Array.from(document.querySelectorAll('.side-menu-section')).map((s) => s.querySelector('.side-menu-toggle')?.getAttribute('data-group') || ''),
      footnote: /Keystone for.*works offline/.test(document.body.textContent || ''),
    }));
    check('More opens the side menu with Home, Timer and expandable Plan, Study, Practice, AI, Progress, Social and App groups', sideClosed.home && sideClosed.timer && sideClosed.groups.join('|') === 'plan|study|practice|ai|progress|social|app' && !sideClosed.footnote, JSON.stringify(sideClosed));
    for (const group of ['plan', 'study', 'practice', 'ai', 'progress', 'social', 'app']) {
      await page.click(`.side-menu-toggle[data-group="${group}"]`);
      await page.waitForTimeout(35);
    }
    const moreMenu = await page.evaluate(() => ({
      plan: Boolean(document.querySelector('.side-menu [data-route="timetable"]')),
      study: Boolean(document.querySelector('.side-menu [data-route="knowledge"]')),
      quiz: Boolean(document.querySelector('.side-menu [data-route="quiz"]')),
      tutor: Boolean(document.querySelector('.side-menu [data-route="tutor"]')),
      research: Boolean(document.querySelector('.side-menu [data-route="research"]')),
      progress: Boolean(document.querySelector('.side-menu [data-route="progress"]')),
      social: Boolean(document.querySelector('.side-menu [data-route="social"]')),
      settings: Boolean(document.querySelector('.side-menu [data-action="open-settings"]')),
      replay: Boolean(document.querySelector('.side-menu [data-action="tour-start"]')),
      whatsNew: Boolean(document.querySelector('.side-menu [data-action="whats-new-open"]')),
      help: Boolean(document.querySelector('.side-menu [data-action="open-help"]')),
      feedback: Boolean(document.querySelector('.side-menu [data-action="open-feedback"]')),
      admin: Boolean(document.querySelector('.side-menu [data-action="open-admin"]')),
      expanded: document.querySelectorAll('.side-menu-toggle[aria-expanded="true"]').length,
    }));
    check('side menu groups expand to every page and App lists Settings, Replay tour, What\'s new, Help, Send feedback and Admin only for admins', Object.entries(moreMenu).every(([k, v]) => (k === 'admin' ? v === false : k === 'expanded' ? v === 7 : v === true)), JSON.stringify(moreMenu));
    // Collapse a group again.
    await page.click('.side-menu-toggle[data-group="app"]');
    await page.waitForTimeout(50);
    const collapsed = await page.evaluate(() => ({
      expanded: document.querySelector('.side-menu-toggle[data-group="app"]')?.getAttribute('aria-expanded'),
      hidden: document.querySelector('#side-menu-sub-app')?.hasAttribute('hidden'),
    }));
    check('a side menu group collapses again', collapsed.expanded === 'false' && collapsed.hidden === true, JSON.stringify(collapsed));
    await page.click('.side-menu [data-action="side-menu-close"]');
    await page.waitForSelector('.side-menu', { state: 'detached' });
    // The desktop hamburger button opens the same side menu.
    await page.click('.desktop-menu-btn');
    await page.waitForSelector('.side-menu');
    const fromBurger = Boolean(await page.$('.side-menu .side-menu-section'));
    check('the desktop menu button opens the same side menu', fromBurger);
    // Clicking text inside the side menu panel must not close it (only the backdrop closes).
    await page.click('.side-menu-head', { position: { x: 16, y: 16 } });
    await page.waitForTimeout(60);
    const menuStays = Boolean(await page.$('.side-menu'));
    check('clicking inside the side menu panel keeps it open', menuStays);
    await page.keyboard.press('Escape');
    await page.waitForSelector('.side-menu', { state: 'detached' });
    await clickTab(page, 'study');
    await page.waitForSelector('.study-menu-view');
    await page.click('.menu-feature[data-route="notes"]');
    await page.waitForSelector('.vault-view');
    const rail = await page.$$eval('.vault-subject', (els) => els.map((el) => el.textContent.replace(/\s+/g, ' ').trim()));
    check('vault rail filters by All notes and each subject', rail.length === 7 && /^All notes\s*\d+$/.test(rail[0] || '') && rail.some((t) => /^Biology\s*\d+$/.test(t)) && rail.some((t) => /^Chemistry\s*\d+$/.test(t)), rail.join(' | '));
    await page.locator('.vault-subject', { hasText: 'Biology' }).click();
    await page.waitForTimeout(180);
    const scoped = await page.evaluate(() => ({
      active: document.querySelector('.vault-subject.is-active')?.textContent.replace(/\s+/g, ' ').trim() || '',
      titles: Array.from(document.querySelectorAll('#note-list-items .note-item-title')).map((el) => el.textContent.trim()),
    }));
    check('choosing a vault subject shows only that subject notes', /^Biology/.test(scoped.active) && scoped.titles.length === 1 && /unit map/.test(scoped.titles[0] || ''), `${scoped.active}; ${scoped.titles.join(', ')}`);

    await page.click('.vault-head [data-action="new-note"]');
    await page.waitForSelector('#note-title-input');
    const newMeta = await page.evaluate(() => ({ folder: document.getElementById('note-folder-input')?.value, tags: document.getElementById('note-tags-input')?.value }));
    check('New note starts in the chosen subject folder with its tag', newMeta.folder === 'biology' && newMeta.tags === 'biology', JSON.stringify(newMeta));
    await page.fill('#note-title-input', 'Cells and transport');
    await page.waitForTimeout(120);
    await page.click('.md-block-empty');
    await page.waitForSelector('.md-block-input');
    await page.fill('.md-block-input', '## Diffusion\n\nDiffusion moves particles from **high** to **low** concentration.\n\n- [ ] Define osmosis');
    await page.waitForTimeout(750);
    await page.click('.vault-head-title');
    await page.waitForTimeout(500);
    const live = await page.evaluate(() => ({
      heading: document.querySelector('#note-live .md-block h2')?.textContent.trim() || '',
      strong: document.querySelector('#note-live .md-block strong')?.textContent.trim() || '',
      checkbox: document.querySelectorAll('#note-live .md-block input[type="checkbox"]').length,
      editing: document.querySelectorAll('#note-live .md-block-input').length,
      bloat: /Topics to master|Note insights|Active recall plan/.test(document.querySelector('.vault-view')?.textContent || ''),
      hidden: JSON.parse(localStorage.getItem('keystone.state.v1') || '{}').notes.find((n) => !n.deleted && n.title === 'Cells and transport') || null,
    }));
    check('live Markdown editor renders formatted blocks after editing', live.heading === 'Diffusion' && live.strong === 'high' && live.checkbox === 1 && live.editing === 0 && !live.bloat && Boolean(live.hidden?.body.includes('## Diffusion')) && (live.hidden?.tags || []).includes('biology'), `${live.heading}; strong=${live.strong}; checkboxes=${live.checkbox}`);
    const afterFirst = await page.evaluate(() => ({
      indexed: Array.from(document.querySelectorAll('#note-live .md-block')).every((el) => el.hasAttribute('data-index')),
      addBlock: Boolean(document.querySelector('#note-live .md-add-block')),
      count: document.querySelectorAll('#note-live .md-block').length,
    }));
    await page.click('#note-live .md-block[data-index="2"]');
    await page.waitForSelector('.md-block-input');
    const reopened = await page.inputValue('.md-block-input');
    await page.fill('.md-block-input', '- [ ] Define osmosis\n- [ ] Describe active transport');
    await page.click('.vault-head-title');
    await page.waitForTimeout(500);
    const secondEdit = await page.evaluate(() => ({
      blocks: document.querySelectorAll('#note-live .md-block').length,
      checkboxes: document.querySelectorAll('#note-live .md-block input[type="checkbox"]').length,
      addBlock: Boolean(document.querySelector('#note-live .md-add-block')),
      indexed: Array.from(document.querySelectorAll('#note-live .md-block')).every((el) => el.hasAttribute('data-index')),
      hidden: (JSON.parse(localStorage.getItem('keystone.state.v1') || '{}').notes.find((n) => !n.deleted && n.title === 'Cells and transport') || {}).body || '',
    }));
    check('live block reopens for a second edit and keeps Add block available', afterFirst.indexed && afterFirst.addBlock && afterFirst.count === 3 && reopened.startsWith('- [ ] Define osmosis') && secondEdit.blocks === 3 && secondEdit.checkboxes === 2 && secondEdit.addBlock && secondEdit.indexed && secondEdit.hidden.includes('Describe active transport'), `reopened=${reopened.slice(0, 18)}; checkboxes=${secondEdit.checkboxes}; add=${secondEdit.addBlock}`);
    await page.focus('#note-live .md-block[data-index="0"]');
    await page.keyboard.press('Enter');
    await page.waitForSelector('.md-block-input');
    const kbOpen = await page.evaluate(() => ({ editing: Boolean(document.querySelector('.md-block-input')), focused: document.activeElement?.id || '' }));
    check('Enter on a focused Markdown block opens it for editing', kbOpen.editing && kbOpen.focused === 'note-block-0', JSON.stringify(kbOpen));
    await page.click('.vault-head-title');
    await page.waitForTimeout(500);
    await page.click('.md-mode-switch [data-mode="source"]');
    await page.waitForSelector('#note-body-input');
    const source = await page.inputValue('#note-body-input');
    await page.click('.md-mode-switch [data-mode="live"]');
    await page.waitForSelector('#note-live');
    check('Markdown source toggle shows the raw text', source.includes('**high**') && source.includes('- [ ] Define osmosis'), source.slice(0, 60).replace(/\n/g, ' / '));

    // ---- Subject workspace ----
    await clickTab(page, 'study');
    await page.waitForSelector('.study-menu-view');
    await page.click('.menu-feature[data-route="subjects"]');
    await page.waitForSelector('.subjects-view');
    await page.click('[data-action="open-subject-page"][data-id="biology"]');
    await page.waitForSelector('.subject-page');
    await page.waitForTimeout(180);
    const tabs = await page.$$eval('.sp-tabs .seg-tab', (els) => els.map((el) => el.textContent.replace(/\s+/g, ' ').trim()));
    check('subject page has RAG, Organisers, Flashcards, Exam practice and Notes tabs for one science', tabs.length === 5 && tabs[0] === 'RAG82' && tabs[1] === 'Organisers11' && /^Flashcards\d+$/.test(tabs[2] || '') && Number((tabs[2] || '').replace('Flashcards', '')) > 0 && tabs[3] === 'Exam practice35' && tabs[4] === 'Notes2', tabs.join(' | '));
    const ragView = await page.evaluate(() => ({
      sheets: Array.from(document.querySelectorAll('.sp-sheet-title')).map((el) => el.textContent.trim()),
      rows: document.querySelectorAll('.sp-rag .rag-row').length,
      openTopics: document.querySelectorAll('.sp-rag .rag-topic.is-open').length,
      title: document.querySelector('.sp-title h1')?.textContent.trim() || '',
      text: Array.from(document.querySelectorAll('.sp-rag .rag-row .rag-row-title')).map((el) => el.textContent).join(' '),
    }));
    check('Biology RAG shows the combined curriculum with 82 rows and no Triple-only rows', ragView.title === 'Biology' && ragView.sheets.length === 0 && ragView.rows === 82 && ragView.openTopics >= 1 && !/brain is studied/i.test(ragView.text), JSON.stringify({ ...ragView, text: ragView.text.length }));
    const firstRow = page.locator('.sp-rag .rag-row').first();
    const firstRowId = await firstRow.getAttribute('data-rag-row');
    await firstRow.locator('.rag-btn-red').click();
    await page.waitForTimeout(200);
    const rated = await page.evaluate(() => ({
      chips: Array.from(document.querySelectorAll('.sp-rag-counts .chip')).map((el) => el.textContent.replace(/\s+/g, ' ').trim()),
      marks: (JSON.parse(localStorage.getItem('keystone.state.v1') || '{}').rag_marks || []).filter((m) => !m.deleted).map((m) => `${m.subject_id}:${m.subtopic_id}:${m.status}`),
    }));
    check('subject RAG rating updates counts for the right science sheet', (firstRowId || '').startsWith('biology:') && rated.chips[0] === '1 Red' && rated.marks.includes(`${firstRowId}:red`), `${firstRowId}; ${rated.chips.join(' ')}; marks ${rated.marks.join(',')}`);

    await page.click('.sp-tabs [data-tab="organisers"]');
    await page.waitForTimeout(160);
    const koCount = await page.$$eval('.sp-ko-grid .ko-card', (els) => els.length);
    await page.click('.sp-tabs [data-tab="papers"]');
    await page.waitForTimeout(220);
    const prac = await page.evaluate(() => ({
      subjects: Array.from(document.querySelectorAll('.sp-paper-subjects .seg-tab')).length,
      cards: document.querySelectorAll('.sp-body .pq-card').length,
      paperTabs: Array.from(document.querySelectorAll('.sp-body .pq-paper-tabs .seg-tab')).map((el) => el.textContent.trim()),
      schemeCard: Boolean(document.querySelector('.pq-scheme-card')),
      text: document.querySelector('.sp-body')?.textContent || '',
    }));
    await page.locator('.sp-body .pq-paper-tabs .seg-tab').filter({ hasText: exactText('Paper 2') }).click();
    await page.waitForTimeout(200);
    const bioCards = await page.$$eval('.sp-body .pq-card', (els) => els.length);
    check('subject Organisers and Exam practice tabs show the science sets once, with no auto-detect blurb', koCount === 11 && prac.subjects === 0 && JSON.stringify(prac.paperTabs) === JSON.stringify(['Paper 1', 'Paper 2']) && prac.cards === 25 && bioCards === 8 && !prac.schemeCard && !/detected automatically|Marking matches the local/i.test(prac.text), `${koCount} organisers; ${prac.cards} Paper 1 cards; Paper 2 ${bioCards}; tabs ${prac.paperTabs.join(' + ')}`);
    await page.click('.sp-tabs [data-tab="flashcards"]');
    await page.waitForTimeout(160);
    const fc = await page.evaluate(() => ({
      cards: document.querySelectorAll('.sp-cg .lib-row').length,
      due: document.querySelector('.sp-cards-stats .chip-soft b')?.textContent.trim(),
      papers: document.querySelectorAll('.sp-cg-paper').length,
      subs: document.querySelectorAll('.sp-cg-sub').length,
      tests: document.querySelectorAll('.sp-cg-test').length,
    }));
    check('subject Flashcards tab groups the subject cards by paper and topic with Test buttons', fc.cards > 0 && fc.due === String(fc.cards) && fc.papers >= 1 && fc.subs >= 1 && fc.tests >= 1, JSON.stringify(fc));
    await page.click('.sp-tabs [data-tab="notes"]');
    await page.waitForTimeout(240);
    const notesTab = await page.evaluate(() => ({
      title: document.getElementById('note-title-input')?.value || '',
      list: Array.from(document.querySelectorAll('.sp-notes .note-item-title')).map((el) => el.textContent.trim()),
      editor: Boolean(document.getElementById('note-live')),
    }));
    check('subject Notes tab opens the subject notes in the shared editor', notesTab.list.length === 2 && notesTab.list.includes('Cells and transport') && notesTab.editor && Boolean(notesTab.title), `${notesTab.list.join(', ')}; open: ${notesTab.title}`);

    // ---- Tasks: revision task with subtopic -> Timer hub -> focus page, note, flashcard ----
    await clickTab(page, 'plan');
    await page.waitForSelector('.plan-menu-view');
    await page.click('.menu-card-head [data-route="tasks"]');
    await page.waitForSelector('.tasks-view');
    await page.click('[data-action="task-list-select"][data-id="study-plan"]');
    await page.waitForTimeout(140);
    await page.click('.tasks-head [data-action="open-task-modal"]');
    await page.waitForSelector('.modal form[data-form="task-editor"]');
    await page.fill('#task-title', 'Revise cell transport');
    await page.selectOption('#task-subject', 'chemistry');
    await page.waitForTimeout(140);
    const subVal = await page.$eval('#task-subtopic option:nth-of-type(2)', (o) => o.value);
    const subLabel = await page.$eval('#task-subtopic option:nth-of-type(2)', (o) => o.textContent.replace(/\s*·\s*(Red|Amber|Green)$/, '').trim());
    await page.selectOption('#task-subtopic', subVal);
    await page.click('.modal form[data-form="task-editor"] button[type="submit"]');
    await page.waitForFunction(() => {
      try {
        return JSON.parse(localStorage.getItem('keystone.state.v1') || '{}').tasks.some((t) => !t.deleted && t.title === 'Revise cell transport');
      } catch {
        return false;
      }
    });
    await page.waitForTimeout(200);
    const savedTask = await page.evaluate(() => JSON.parse(localStorage.getItem('keystone.state.v1') || '{}').tasks.find((t) => !t.deleted && t.title === 'Revise cell transport'));
    check('Task editor saves a revision task linked to its subject and subtopic', savedTask?.subject_id === 'chemistry' && savedTask?.subtopic_id === subVal && Boolean(savedTask?.topic_id) && Boolean(savedTask?.paper_id) && savedTask?.list_id === 'study-plan', `${savedTask?.list_id} | ${savedTask?.subtopic_id} | ${savedTask?.topic_id} | ${savedTask?.paper_id}`);

    await clickTab(page, 'timer');
    await page.waitForSelector('.study-hub');
    const startBtn = page.locator('.task-row', { hasText: 'Revise cell transport' }).locator('[data-action="study-start-task"]');
    await startBtn.click();
    await page.waitForSelector('.subject-page .sp-focus');
    await page.waitForTimeout(250);
    const focus = await page.evaluate(() => ({
      subject: document.querySelector('.sp-title h1')?.textContent.trim(),
      heading: document.querySelector('.sp-focus h2')?.textContent.trim(),
      crumb: document.querySelector('.sp-focus-crumb')?.textContent.replace(/\s+/g, ' ').trim(),
      timerChip: document.querySelector('.topbar-timer')?.classList.contains('is-running') || false,
      timerText: document.getElementById('topbar-timer-text')?.textContent.trim() || '',
      rowFocus: document.querySelector('.sp-rag .rag-row.is-focus')?.getAttribute('data-rag-row') || '',
      pomo: JSON.parse(localStorage.getItem('keystone.pomodoro.v1') || '{}')?.target || null,
    }));
    check('starting a revision task opens the subtopic page with the timer running', focus.subject === 'Chemistry' && focus.heading === subLabel && /Atomic Structure/.test(focus.crumb || '') && focus.timerChip && /^\d{2}:\d{2}$/.test(focus.timerText) && focus.rowFocus === `chemistry:${subVal}` && focus.pomo?.subtopicId === subVal && focus.pomo?.taskId === savedTask?.id, `${focus.heading}; row ${focus.rowFocus}; chip ${focus.timerText}; target ${JSON.stringify(focus.pomo)}`);

    await page.click('.sp-focus [data-action="subject-write-note"]');
    await page.waitForSelector('.subject-page .sp-body-notes');
    await page.waitForTimeout(320);
    const focusNote = await page.evaluate(() => ({
      tab: document.querySelector('.sp-tabs .seg-tab.is-active')?.textContent.replace(/\s+/g, ' ').trim(),
      title: document.getElementById('note-title-input')?.value || '',
      folder: document.getElementById('note-folder-input')?.value || '',
      tags: document.getElementById('note-tags-input')?.value || '',
      body: document.getElementById('note-body-input')?.value || Array.from(document.querySelectorAll('#note-live .md-block')).map((el) => el.textContent).join('\n'),
    }));
    check('Write note from the focus panel opens a note for that subtopic', /^Notes/.test(focusNote.tab || '') && focusNote.title === subLabel && focusNote.folder === 'chemistry' && /atomic-structure/.test(focusNote.tags || '') && focusNote.body.includes('Topic: Atomic Structure'), `${focusNote.title.slice(0, 44)}; folder ${focusNote.folder}`);

    await page.click('.sp-focus [data-action="subject-new-card"]');
    await page.waitForSelector('.modal form[data-form="card-editor"]');
    const draftCard = await page.evaluate(() => ({
      context: document.querySelector('.card-context')?.textContent.replace(/\s+/g, ' ').trim() || '',
      tags: document.getElementById('card-tags')?.value || '',
      front: document.getElementById('card-front')?.value || '',
    }));
    await page.fill('#card-front', 'What is an ionic bond?');
    await page.fill('#card-back', 'The electrostatic attraction between oppositely charged ions.');
    await page.click('.modal form[data-form="card-editor"] button[type="submit"]');
    await page.waitForFunction(() => {
      try {
        return JSON.parse(localStorage.getItem('keystone.state.v1') || '{}').cards.some((c) => !c.deleted && c.front === 'What is an ionic bond?');
      } catch {
        return false;
      }
    });
    await page.waitForTimeout(280);
    const afterCard = await page.evaluate(() => {
      const sub = Array.from(document.querySelectorAll('.sp-cg-sub')).find((el) => el.querySelector('.lib-front')?.textContent.trim() === 'What is an ionic bond?');
      // The starter deck already has a card with this prompt; pick the newly added card by its placement tag.
      const matching = (JSON.parse(localStorage.getItem('keystone.state.v1') || '{}').cards || []).filter((c) => !c.deleted && c.front === 'What is an ionic bond?');
      const addedCard = matching.find((c) => (c.tags || []).some((t) => t.startsWith('ks:'))) || matching[matching.length - 1];
      return {
        modal: Boolean(document.querySelector('.modal')),
        tab: document.querySelector('.sp-tabs .seg-tab.is-active')?.textContent.replace(/\s+/g, ' ').trim() || '',
        count: document.querySelectorAll('.sp-cg .lib-row').length,
        papers: document.querySelectorAll('.sp-cg-paper').length,
        placed: sub?.querySelector('h4')?.textContent.trim() || '',
        tags: addedCard?.tags || [],
      };
    });
    check('Add flashcard prefills the subtopic context and saves under that subtopic', /Use chemical symbols/.test(draftCard.context) && /compounds/.test(draftCard.tags) && draftCard.front === '' && !afterCard.modal && /^Flashcards/.test(afterCard.tab) && afterCard.count > 0 && afterCard.papers >= 1 && afterCard.placed === subLabel && afterCard.tags.includes('chemistry') && afterCard.tags.some((t) => t.startsWith('ks:')), `${draftCard.context.slice(0, 48)}; tab ${afterCard.tab}; ${afterCard.count} cards; placed ${afterCard.placed.slice(0, 30)}; tags ${afterCard.tags.join(',')}`);

    await clickTab(page, 'timer');
    await page.waitForSelector('.study-hub');
    await page.waitForTimeout(200);
    const target = await page.evaluate(() => ({
      text: document.querySelector('.pomo-target')?.textContent.replace(/\s+/g, ' ').trim() || '',
      toggle: document.getElementById('pomo-toggle')?.textContent.replace(/\s+/g, ' ').trim() || '',
    }));
    check('Study hub keeps the running task as the timer target', /Revise cell transport/.test(target.text) && /Chemistry/.test(target.text) && /Pause/.test(target.toggle), target.text.slice(0, 90));
    await context.close();
  }

  // 5. New features: notifications Undo, colour-blind mode, target grades, timing report,
  // past papers, exam week, deep research, update banner and the phone calendar list.
  {
    const { context, page } = await newPage(browser);
    await page.goto(APP_URL, { waitUntil: 'domcontentloaded' });
    await onboard(page, 'Features E2E');

    // Notifications: Clear all shows an Undo action that puts everything back.
    await page.evaluate(() => {
      localStorage.setItem('keystone.notifications.v1', JSON.stringify([
        { id: 'n1', category: 'updates', title: 'First notice', body: 'Body one', at: Date.now(), route: 'home', tag: 'a', read: false },
        { id: 'n2', category: 'tasks', title: 'Second notice', body: 'Body two', at: Date.now(), route: 'tasks', tag: 'b', read: true },
      ]));
    });
    await page.click('.notify-bell-btn');
    await page.waitForSelector('.notifications-modal .notify-item');
    const notifyBefore = await page.$$eval('.notifications-modal .notify-item', (els) => els.length);
    await page.click('.notifications-modal [data-action="notify-clear"]');
    await page.waitForSelector('.toast-action');
    const clearState = await page.evaluate(() => {
      const el = Array.from(document.querySelectorAll('.toast')).find((t) => t.querySelector('.toast-action'));
      return {
        toast: el?.querySelector('.toast-message')?.textContent.replace(/\s+/g, ' ').trim() || '',
        action: el?.querySelector('.toast-action')?.textContent.trim() || '',
        left: JSON.parse(localStorage.getItem('keystone.notifications.v1') || '[]').length,
      };
    });
    await page.click('.toast-action');
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('keystone.notifications.v1') || '[]').length === 2);
    const notifyAfter = await page.$$eval('.notifications-modal .notify-item', (els) => els.length);
    check('notifications Clear all offers Undo and restores the history', notifyBefore === 2 && clearState.action === 'Undo' && /All notifications cleared/i.test(clearState.toast) && clearState.left === 0 && notifyAfter === 2, JSON.stringify({ notifyBefore, ...clearState, notifyAfter }));
    await page.click('.notifications-modal [data-action="close-modal"]');
    await page.waitForSelector('.notifications-modal', { state: 'detached' });

    // Colour-blind mode: toggle in Settings, letters beside RAG colours, plan bar letters.
    await page.click('.topbar-avatar');
    await page.waitForSelector('.settings-nav-item');
    await page.click('.settings-nav-item[data-tab="personalisation"]');
    await page.waitForSelector('[data-action="cb-toggle"]');
    await page.click('[data-action="cb-toggle"]');
    await page.waitForFunction(() => document.documentElement.dataset.cb === 'on');
    const cbSetting = await page.evaluate(() => ({
      on: document.documentElement.dataset.cb,
      checked: document.querySelector('[data-action="cb-toggle"]')?.getAttribute('aria-checked'),
      saved: localStorage.getItem('keystone.cb.v1') || '',
    }));
    await page.click('.settings-nav-item[data-tab="about"]');
    await page.waitForSelector('.settings-block [data-action="tour-start"]');
    await page.click('.settings-block [data-action="tour-start"]');
    await page.waitForSelector('.tour-root[data-tour-step="welcome"]');
    await page.click('.tour-card [data-action="tour-skip"]');
    await page.waitForSelector('.tour-root', { state: 'detached' });
    // Motion and accessibility settings: full / subtle / off, stronger contrast, underline links.
    // Starting the tour closed the settings dialog, so open it again on the Personalisation tab.
    await page.click('.topbar-avatar');
    await page.waitForSelector('.settings-nav-item');
    await page.click('.settings-nav-item[data-tab="personalisation"]');
    await page.waitForSelector('[data-action="pref-set"][data-pref="motion"]');
    await page.click('[data-action="pref-set"][data-pref="motion"][data-value="subtle"]');
    await page.waitForFunction(() => document.documentElement.dataset.motion === 'subtle');
    const motionPrefs = await page.evaluate(() => ({
      motion: document.documentElement.dataset.motion,
      saved: JSON.parse(localStorage.getItem('keystone.ui.prefs.v1') || '{}').motion,
      chips: document.querySelectorAll('[data-action="pref-set"][data-pref="motion"]').length,
    }));
    check('motion setting has Full, Subtle and Off and saves the choice', motionPrefs.motion === 'subtle' && motionPrefs.saved === 'subtle' && motionPrefs.chips === 3, JSON.stringify(motionPrefs));
    await page.click('[data-action="pref-set"][data-pref="contrastText"]');
    await page.waitForFunction(() => document.documentElement.dataset.contrast === 'strong');
    await page.click('[data-action="pref-set"][data-pref="underlineLinks"]');
    await page.waitForFunction(() => document.documentElement.dataset.underline === 'on');
    const a11yPrefs = await page.evaluate(() => ({
      contrast: document.documentElement.dataset.contrast,
      underline: document.documentElement.dataset.underline,
      saved: JSON.parse(localStorage.getItem('keystone.ui.prefs.v1') || '{}'),
    }));
    check('stronger text contrast and underlined links save as accessibility settings', a11yPrefs.contrast === 'strong' && a11yPrefs.underline === 'on' && a11yPrefs.saved.contrastText === true && a11yPrefs.saved.underlineLinks === true, JSON.stringify({ contrast: a11yPrefs.contrast, underline: a11yPrefs.underline }));
    // Put them back so the rest of the suite checks the default look.
    await page.click('[data-action="pref-set"][data-pref="contrastText"]');
    await page.click('[data-action="pref-set"][data-pref="underlineLinks"]');
    await page.click('[data-action="pref-set"][data-pref="motion"][data-value="full"]');
    await page.waitForFunction(() => document.documentElement.dataset.motion === 'full');
    await page.click('.modal-head [data-action="close-modal"]');
    await page.waitForSelector('.modal', { state: 'detached' });
    await page.evaluate(() => { window.location.hash = '#/rag'; });
    await page.waitForSelector('.rag-view .rag-row');
    // Mark one row red, one amber and one green so every mark can be checked.
    await page.locator('.rag-row .rag-btn-red').first().click();
    await page.waitForSelector('.rag-row-red');
    await page.locator('.rag-row .rag-btn-amber').nth(1).click();
    await page.waitForSelector('.rag-row-amber');
    await page.locator('.rag-row .rag-btn-green').nth(2).click();
    await page.waitForSelector('.rag-row-green');
    await page.waitForTimeout(200);
    const cbRag = await page.evaluate(() => ({
      red: document.querySelector('.rag-dot-red')?.textContent.trim() || '',
      amber: document.querySelector('.rag-dot-amber')?.textContent.trim() || '',
      green: document.querySelector('.rag-dot-green')?.textContent.trim() || '',
    }));
    check('colour-blind mode adds R, A, G letters beside RAG marks and can be replayed from Settings', cbSetting.on === 'on' && cbSetting.checked === 'true' && cbSetting.saved.length > 0 && cbRag.red === 'R' && cbRag.amber === 'A' && cbRag.green === 'G', JSON.stringify({ cbSetting, cbRag }));

    // Target grades tab: set a target and see the evidence gap.
    await clickTab(page, 'practice');
    await page.waitForSelector('.practice-menu-view');
    await page.click('.practice-menu-view [data-action="open-progress-tab"][data-tab="targets"]');
    await page.waitForSelector('.progress-view .target-card');
    const firstTarget = page.locator('.target-form').first();
    await firstTarget.locator('select').selectOption('6');
    await firstTarget.locator('button[type="submit"]').click();
    await page.waitForSelector('.target-card.has-target .target-gap');
    await page.waitForFunction(() => /Target · Grade 6/i.test(document.querySelector('.target-card.has-target')?.textContent || ''));
    const targetState = await page.evaluate(() => ({
      saved: localStorage.getItem('keystone.targets.v1') || '',
      cards: document.querySelectorAll('.target-card.has-target').length,
      text: document.querySelector('.target-card.has-target')?.textContent || '',
    }));
    check('target grade tracker saves a target and shows the gap to close', /"grade":6/.test(targetState.saved) && targetState.cards >= 1 && /Gap to close|No evidence yet/i.test(targetState.text) && /RAG tracker/i.test(targetState.text) && /Target · Grade 6/i.test(targetState.text), JSON.stringify({ cards: targetState.cards, saved: targetState.saved.slice(0, 80) }));

    // Timing report tab renders.
    await page.click('.progress-tab[data-tab="timing"]');
    await page.waitForFunction(() => /Timing/i.test(document.querySelector('.progress-view')?.textContent || ''));
    const timing = await page.evaluate(() => /Timing report|time per|per mark/i.test(document.querySelector('.progress-view')?.textContent || ''));
    check('question timing report opens from the Practice section', timing);

    // Past paper tracker: tick a real paper and store it as done.
    await clickTab(page, 'practice');
    await page.waitForSelector('.practice-menu-view');
    await page.click('.practice-menu-view [data-route="pastpapers"]');
    await page.waitForSelector('.pastpapers-view');
    await page.click('.pastpapers-view [data-action="pastpaper-toggle"]');
    await page.waitForFunction(() => {
      try { const raw = JSON.parse(localStorage.getItem('keystone.pastpapers.v1') || '[]'); return Array.isArray(raw) && raw.length > 0; } catch { return false; }
    });
    const pastState = await page.evaluate(() => ({
      saved: (() => { const raw = JSON.parse(localStorage.getItem('keystone.pastpapers.v1') || '[]'); return Array.isArray(raw) ? raw.length : 0; })(),
      unused: /unused/i.test(document.querySelector('.pastpapers-view')?.textContent || ''),
      links: Array.from(document.querySelectorAll('.pastpapers-view a[target="_blank"]')).length,
    }));
    check('past paper tracker ticks off papers and shows unused ones with links', pastState.saved > 0 && pastState.unused && pastState.links > 0, JSON.stringify(pastState));

    // Exam-week mode: switch on, minimum day, load check and calm card; Home shows the banner.
    await clickTab(page, 'plan');
    await page.waitForSelector('.plan-menu-view');
    await page.click('.plan-menu-view [data-route="examweek"]');
    await page.waitForSelector('.examweek-view');
    await page.click('[data-action="examweek-toggle"]');
    await page.waitForSelector('.ex-banner-on');
    await page.click('[data-action="examweek-min"][data-min="30"]');
    await page.waitForSelector('[data-action="examweek-min"][data-min="30"].is-active');
    const examWeek = await page.evaluate(() => ({
      banner: /New work is paused/i.test(document.querySelector('.ex-banner-on')?.textContent || ''),
      steps: document.querySelectorAll('.ex-steps .ex-step').length,
      load: Boolean(document.querySelector('.ex-load-days .ex-load-day')),
      calm: Boolean(document.querySelector('.ex-calm-section [data-action="examweek-breath"]')) && Boolean(document.querySelector('.ex-check[data-action="examweek-check"]')),
      saved: localStorage.getItem('keystone.examweek.v1') || '',
    }));
    await page.click('.ex-check[data-action="examweek-check"]');
    await page.waitForFunction(() => (localStorage.getItem('keystone.examweek.v1') || '').includes('checklist'));
    check('exam-week mode offers a minimum day, load check and calm card', examWeek.banner && examWeek.steps > 0 && examWeek.load && examWeek.calm && JSON.parse(examWeek.saved).on === true && JSON.parse(examWeek.saved).minMinutes === 30, JSON.stringify({ steps: examWeek.steps, load: examWeek.load, calm: examWeek.calm, saved: examWeek.saved.slice(0, 100) }));
    await clickTab(page, 'home');
    await page.waitForSelector('.home-view');
    const examHome = await page.evaluate(() => /Exam week/i.test(document.querySelector('.home-view')?.textContent || ''));
    check('Home shows the calm exam-week banner while exam week is on', examHome);

    // New-work entry points stay paused while exam-week mode is on.
    await clickTab(page, 'plan');
    await page.waitForSelector('.plan-menu-view');
    await page.click('.plan-menu-view [data-action="open-task-modal"]');
    await page.waitForTimeout(250);
    const examPaused = await page.evaluate(() => ({
      noComposer: !document.querySelector('.modal'),
      pausedToast: /New work is paused/i.test(document.body.textContent || ''),
    }));
    check('exam-week mode pauses new-work entry points and says why', examPaused.noComposer && examPaused.pausedToast, JSON.stringify(examPaused));
    await page.evaluate(() => document.querySelectorAll('.toast-action').forEach((b) => b.click()));
    await page.waitForSelector('.examweek-view');

    // Deep research page opens from More → Deep research.
    await openMore(page, 'research', '.research-view');
    const research = await page.evaluate(() => ({
      form: Boolean(document.querySelector('form[data-form="research"]')),
      input: Boolean(document.querySelector('#research-input')),
      examples: document.querySelectorAll('.research-chip').length,
    }));
    check('AI tutor has a Deep research side page with a question form', research.form && research.input && research.examples > 0, JSON.stringify(research));
    await context.close();
  }

  // 5b. Phone: six-tab bottom nav and the Calendar defaults to the day-by-day List view.
  {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const page = await context.newPage();
    page.setDefaultTimeout(15000);
    page.on('pageerror', (error) => { pageErrors.push(String(error).slice(0, 220)); });
    await page.goto(APP_URL, { waitUntil: 'domcontentloaded' });
    await onboard(page, 'Phone E2E');
    const phoneNav = await page.evaluate(() => ({
      labels: Array.from(document.querySelectorAll('.mobile-nav .mobile-nav-item span:not(.nav-badge)')).map((el) => el.textContent.trim()),
      visible: (() => { const el = document.querySelector('.mobile-nav'); return Boolean(el) && getComputedStyle(el).display !== 'none'; })(),
      overflow: document.documentElement.scrollWidth > window.innerWidth + 2,
    }));
    check('phone bottom nav shows Home, Plan, Timer, Study, Practice, More', phoneNav.visible && JSON.stringify(phoneNav.labels) === JSON.stringify(['Home', 'Plan', 'Timer', 'Study', 'Practice', 'More']), JSON.stringify(phoneNav));
    await page.click('.mobile-nav-item[data-route="plan"]');
    await page.waitForSelector('.plan-menu-view');
    const planOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
    await page.click('.plan-menu-view .menu-card-head [data-route="timetable"]');
    await page.waitForSelector('.cal-view');
    const phoneCal = await page.evaluate(() => ({
      list: Boolean(document.querySelector('.cal-list')),
      listSelected: document.querySelector('[data-action="timetable-view"][data-view="list"]')?.getAttribute('aria-selected'),
      days: document.querySelectorAll('.cal-list-day').length,
      grid: Boolean(document.querySelector('.cal-grid-wrap')),
      overflow: document.documentElement.scrollWidth > window.innerWidth + 2,
    }));
    check('phone Calendar defaults to a readable day-by-day List view', phoneCal.list && phoneCal.listSelected === 'true' && phoneCal.days === 7 && !phoneCal.grid && !phoneCal.overflow && !planOverflow, JSON.stringify({ ...phoneCal, planOverflow }));
    await page.click('[data-action="timetable-view"][data-view="week"]');
    await page.waitForSelector('.cal-grid-wrap');
    const weekAgain = await page.evaluate(() => localStorage.getItem('keystone.timetable.view.v1'));
    check('Calendar view toggle switches back to the Week grid and remembers the choice', weekAgain === 'week');
    await context.close();
  }

  // 5c. Open web tab: a different server build shows the New version ready — Reload bar.
  {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await context.newPage();
    page.setDefaultTimeout(15000);
    page.on('pageerror', (error) => { pageErrors.push(String(error).slice(0, 220)); });
    await page.route('**/api/health', async (route) => {
      const response = await route.fetch();
      const json = await response.json();
      json.version = '9.9.9';
      await route.fulfill({ response, json });
    });
    await page.goto(APP_URL, { waitUntil: 'domcontentloaded' });
    await onboard(page, 'Update Banner E2E');
    await page.waitForSelector('.update-ready-bar', { timeout: 10000 });
    const banner = await page.evaluate(() => ({
      text: document.querySelector('.update-ready-bar')?.textContent.replace(/\s+/g, ' ').trim() || '',
      button: document.querySelector('.update-ready-bar [data-action="reload-app"]')?.textContent.replace(/\s+/g, ' ').trim() || '',
    }));
    check('open web tab shows New version ready — Reload when the server build differs', /New version ready/i.test(banner.text) && /9\.9\.9/.test(banner.text) && /Reload/.test(banner.button), JSON.stringify(banner));
    await context.close();
  }

  check('no uncaught page errors during browser flows', pageErrors.length === 0, pageErrors.slice(0, 2).join(' | '));
  await browser.close();
  const passed = results.filter((r) => r.ok).length;
  console.log(`\n${passed}/${results.length} browser checks passed.`);
  if (failed > 0) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
