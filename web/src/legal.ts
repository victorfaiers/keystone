// Shared script for the public Terms & Conditions and Privacy Policy pages.
// The pages are plain HTML so they load fast and work with JavaScript disabled.

import '@fontsource-variable/fraunces/index.css';
import '@fontsource-variable/fraunces/wght-italic.css';
import '@fontsource-variable/manrope/index.css';
import './styles/legal.css';

// Keep the footer year current without hard-coding it in each page.
const year = String(new Date().getFullYear());
for (const el of document.querySelectorAll<HTMLElement>('[data-current-year]')) {
  el.textContent = year;
}

// Copy-link button for the "copy link to this section" convenience, if present.
for (const button of document.querySelectorAll<HTMLButtonElement>('[data-copy-section]')) {
  button.addEventListener('click', async () => {
    const id = button.dataset.copySection || '';
    const url = id ? `${location.origin}${location.pathname}#${id}` : location.href;
    try {
      await navigator.clipboard.writeText(url);
      button.textContent = 'Link copied';
      setTimeout(() => {
        button.textContent = 'Copy link';
      }, 1600);
    } catch {
      /* Clipboard can be blocked; the address bar still shows the section link. */
    }
  });
}
