// Accessibility preferences that change how the interface shows information.
// Colour-blind mode adds R / A / G letters and distinct shapes and patterns beside
// every red, amber and green mark, so colour is never the only signal.
import type { App } from './app';
import './styles/accessibility.css';

const CB_KEY = 'keystone.cb.v1';

/** True when colour-blind mode is switched on (stored on this device). */
export function isColourBlindMode(): boolean {
  try {
    return localStorage.getItem(CB_KEY) === 'on';
  } catch {
    return false;
  }
}

/** Apply the saved preference to <html data-cb>. Call once at boot. */
export function initAccessibility(): void {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.cb = isColourBlindMode() ? 'on' : 'off';
}

function writeColourBlindMode(on: boolean): void {
  try {
    localStorage.setItem(CB_KEY, on ? 'on' : 'off');
  } catch {
    /* storage blocked: still apply for this session */
  }
  if (typeof document !== 'undefined') document.documentElement.dataset.cb = on ? 'on' : 'off';
}

/** Click actions for accessibility controls. Returns true when handled. */
export function handleAccessibilityAction(app: App, action: string, target: HTMLElement): boolean {
  if (action === 'cb-toggle') {
    const next = !isColourBlindMode();
    writeColourBlindMode(next);
    app.toast(
      next
        ? 'Colour-blind mode on. R, A and G letters and shapes now sit beside colour marks.'
        : 'Colour-blind mode off.',
      'info',
    );
    app.render();
    return true;
  }
  if (action === 'cb-set') {
    const next = target.dataset.value === 'on';
    writeColourBlindMode(next);
    app.render();
    return true;
  }
  return false;
}
