import '@fontsource-variable/fraunces/index.css';
import '@fontsource-variable/fraunces/wght-italic.css';
import '@fontsource-variable/manrope/index.css';
import './styles/base.css';
import './styles/views.css';
import './styles/overlays.css';
import './styles/premium.css';
import './styles/redesign.css';
import './styles/polish.css';
import './styles/mobile.css';
import { App } from './app';
import { isMobileShell } from './core';

if (isMobileShell()) document.documentElement.classList.add('is-mobile-shell');

const root = document.getElementById('app');
if (!root) throw new Error('Missing #app root element.');

// Offline mode for the web / installed PWA. The Windows and Android apps already bundle every file.
if ('serviceWorker' in navigator && !('__TAURI_INTERNALS__' in window) && window.isSecureContext) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((error: unknown) => {
      console.warn('Keystone offline service worker could not start', error);
    });
  });
}

App.boot(root).catch((error: unknown) => {
  console.error('Keystone failed to start', error);
  const message = error instanceof Error ? error.message : String(error);
  root.innerHTML = `<div class="boot-screen boot-error">
    <div class="boot-mark">K</div>
    <h1>Keystone could not start</h1>
    <p>${message.replace(/[<>&]/g, '')}</p>
    <p class="boot-hint">Reload the page. If the problem continues, clear this site's storage or check that the Keystone server is serving the built web app.</p>
  </div>`;
});
