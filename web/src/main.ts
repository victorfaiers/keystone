import '@fontsource-variable/fraunces/index.css';
import '@fontsource-variable/fraunces/wght-italic.css';
import '@fontsource-variable/manrope/index.css';
import './styles/base.css';
import './styles/views.css';
import './styles/overlays.css';
import './styles/premium.css';
import './styles/redesign.css';
import './styles/polish.css';
import './styles/tasks.css';
import './styles/customisation.css';
import './styles/sheets.css';
import './styles/mobile.css';
import './styles/profile.css';
import './styles/coach.css';
import './styles/ux-core.css';
import './styles/social.css';
// Theme repairs and new wizard / popup styles load last so they win over earlier sheets.
import './styles/theme.css';
import './styles/account.css';
import './styles/motion.css';
import './styles/personalisation.css';
// Fast motion and reading accessibility load last so their rules win over earlier sheets.
import './styles/animations.css';
import { App } from './app';
import { initAccessibility } from './accessibility';
import { setMusicChangeListener } from './music';
import { isMobileShell } from './core';
import { initPwa } from './pwa';

if (isMobileShell()) document.documentElement.classList.add('is-mobile-shell');
// Apply saved colour-blind mode before the first paint.
initAccessibility();
// Recognise the device, catch the PWA install prompt early and ask to keep the offline copy.
initPwa();

const root = document.getElementById('app');
if (!root) throw new Error('Missing #app root element.');

// Tell CSS and the UI which device shell is running, so touch devices never show
// keyboard-shortcut hints and each app gets device-sized controls.
(() => {
  const tauri = '__TAURI_INTERNALS__' in window;
  const mobileShell = (window as unknown as { __KEYSTONE_MOBILE__?: boolean }).__KEYSTONE_MOBILE__ === true;
  document.documentElement.dataset.platform = mobileShell ? 'android' : tauri ? 'windows' : 'web';
  let touch = mobileShell;
  try {
    touch = touch || (Boolean(window.matchMedia?.('(pointer: coarse)').matches) && !window.matchMedia?.('(any-pointer: fine)').matches);
  } catch {
    /* matchMedia unavailable */
  }
  if (touch) document.documentElement.dataset.touch = 'true';
})();

// Offline mode for the web / installed PWA. The Windows and Android apps already bundle every file.
if ('serviceWorker' in navigator && !('__TAURI_INTERNALS__' in window) && window.isSecureContext) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((error: unknown) => {
      console.warn('Keystone offline service worker could not start', error);
    });
  });
}

App.boot(root).then((app) => {
  // Keep the Study soundtrack panel in sync when the corner Spotify player is moved, collapsed or hidden.
  setMusicChangeListener(() => app.render());
  // The install prompt arrived late, or the app was just installed: refresh the settings card.
  window.addEventListener('keystone:pwa', () => {
    if (app.ui.modal === 'settings') app.render();
  });
}).catch((error: unknown) => {
  console.error('Keystone failed to start', error);
  const message = error instanceof Error ? error.message : String(error);
  root.innerHTML = `<div class="boot-screen boot-error">
    <div class="boot-mark">K</div>
    <h1>Keystone could not start</h1>
    <p>${message.replace(/[<>&]/g, '')}</p>
    <p class="boot-hint">Reload the page. If the problem continues, clear this site's storage or check that the Keystone server is serving the built web app.</p>
  </div>`;
});
