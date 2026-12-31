// PWA helpers: recognise the device and browser, catch the install prompt, guide iPhone
// users through Add to Home Screen, and ask the browser to keep the offline copy.
// Works on every platform; the Windows and Android app shells simply report "app".

export type DeviceKind = 'iphone' | 'ipad' | 'android' | 'windows' | 'mac' | 'linux' | 'other';
export type PwaMode = 'installed' | 'browser' | 'app';

export interface PwaInfo {
  device: DeviceKind;
  deviceLabel: string;
  browserLabel: string;
  mode: PwaMode;
  ios: boolean;
  safari: boolean;
  canInstall: boolean;
  installLabel: string;
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

let deferredPrompt: BeforeInstallPromptEvent | null = null;
let booted = false;
let persistAsked = false;

function ua(): string {
  return typeof navigator === 'undefined' ? '' : navigator.userAgent || '';
}

function isTauriShell(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

export function detectDevice(): DeviceKind {
  const u = ua();
  const touchMac = /macintosh/i.test(u) && typeof navigator !== 'undefined' && Number(navigator.maxTouchPoints) > 1;
  if (/iphone|ipod/i.test(u)) return 'iphone';
  if (/ipad/i.test(u) || touchMac) return 'ipad';
  if (/android/i.test(u)) return 'android';
  if (/windows/i.test(u)) return 'windows';
  if (/macintosh|mac os x/i.test(u)) return 'mac';
  if (/linux|x11/i.test(u)) return 'linux';
  return 'other';
}

export function detectBrowser(): string {
  const u = ua();
  if (/edg\//i.test(u)) return 'Edge';
  if (/opr\//i.test(u) || /opera/i.test(u)) return 'Opera';
  if (/samsungbrowser/i.test(u)) return 'Samsung Internet';
  if (/firefox|fxios/i.test(u)) return 'Firefox';
  if (/crios/i.test(u)) return 'Chrome';
  if (/chrome|chromium/i.test(u)) return 'Chrome';
  if (/safari/i.test(u)) return 'Safari';
  return 'Browser';
}

export function isIos(): boolean {
  const d = detectDevice();
  return d === 'iphone' || d === 'ipad';
}

/** True when the page is running from the home screen or as a packaged app. */
export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = navigator as Navigator & { standalone?: boolean };
  if (nav.standalone === true) return true;
  try {
    if (window.matchMedia?.('(display-mode: standalone)').matches) return true;
    if (window.matchMedia?.('(display-mode: minimal-ui)').matches) return true;
  } catch {
    /* matchMedia unavailable */
  }
  return false;
}

export function pwaMode(): PwaMode {
  if (isTauriShell()) return 'app';
  if (isStandalone()) return 'installed';
  return 'browser';
}

export function deviceLabel(device = detectDevice()): string {
  switch (device) {
    case 'iphone': return 'iPhone';
    case 'ipad': return 'iPad';
    case 'android': return 'Android phone or tablet';
    case 'windows': return 'Windows PC';
    case 'mac': return 'Mac';
    case 'linux': return 'Linux PC';
    default: return 'This device';
  }
}

export function pwaInfo(): PwaInfo {
  const device = detectDevice();
  const browser = detectBrowser();
  const mode = pwaMode();
  const ios = isIos();
  // iPhone and iPad browsers do not fire beforeinstallprompt: the Share menu adds the app.
  const canInstall = mode === 'browser' && !ios && deferredPrompt !== null;
  return {
    device,
    deviceLabel: deviceLabel(device),
    browserLabel: browser,
    mode,
    ios,
    safari: browser === 'Safari',
    canInstall,
    installLabel: canInstall ? 'Install Keystone' : ios ? 'Add to Home Screen' : 'Install from browser menu',
  };
}

/** Show the browser's install dialog when it is available. */
export async function promptPwaInstall(): Promise<'accepted' | 'dismissed' | 'unavailable' | 'ios' | 'installed' | 'app'> {
  const info = pwaInfo();
  if (info.mode === 'installed') return 'installed';
  if (info.mode === 'app') return 'app';
  if (info.ios) return 'ios';
  if (!deferredPrompt) return 'unavailable';
  try {
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    deferredPrompt = null;
    notifyChange();
    return choice.outcome === 'accepted' ? 'accepted' : 'dismissed';
  } catch {
    return 'unavailable';
  }
}

/** Short steps shown in Settings and on the landing page. */
export function installSteps(): string[] {
  const info = pwaInfo();
  if (info.mode === 'installed') return ['Keystone is installed on this device. It opens like an app and works offline.'];
  if (info.mode === 'app') return ['You are using the packaged Keystone app. It already works offline.'];
  if (info.ios) {
    return info.safari
      ? [
          'Tap the Share button at the bottom of Safari (the square with an arrow).',
          'Scroll down and tap Add to Home Screen.',
          'Tap Add. Keystone appears on your Home Screen and opens full screen, even offline.',
        ]
      : [
          'Open this page in Safari to install it.',
          'Tap Share, then Add to Home Screen, then Add.',
          'Keystone appears on your Home Screen and opens full screen, even offline.',
        ];
  }
  if (info.canInstall) {
    return [
      'Tap Install Keystone and confirm.',
      'Keystone appears on your Home Screen or desktop and opens in its own window.',
      'On first open online it saves its files, so it keeps working offline.',
    ];
  }
  if (info.device === 'android') {
    return [
      'Open the browser menu (three dots).',
      'Tap Install app or Add to Home screen.',
      'Confirm. Keystone opens like an app and keeps working offline.',
    ];
  }
  if (info.browserLabel === 'Firefox') {
    return [
      'Firefox does not offer one-tap install on every computer.',
      'Use Keystone in the browser: after the first visit it works offline.',
      'For a desktop app, download the Windows app or use Chrome or Edge to install the PWA.',
    ];
  }
  return [
    'Open the browser menu.',
    'Choose Install Keystone or Add to Home screen (in Chrome or Edge it is under Cast, save and share).',
    'Confirm. Keystone opens in its own window and keeps working offline.',
  ];
}

/** One-line summary of the device for Settings. */
export function deviceSummary(): string {
  const info = pwaInfo();
  if (info.mode === 'app') {
    return `${info.device === 'android' ? 'Android' : 'Windows'} app · works offline · background checks where allowed`;
  }
  const state = info.mode === 'installed' ? 'installed app (opens offline)' : 'browser mode';
  return `${info.deviceLabel} · ${info.browserLabel} · ${state}`;
}

function notifyChange(): void {
  try {
    window.dispatchEvent(new CustomEvent('keystone:pwa', { detail: pwaInfo() }));
  } catch {
    /* ignore */
  }
}

async function askPersistentStorage(): Promise<void> {
  if (persistAsked || pwaMode() === 'app') return;
  persistAsked = true;
  try {
    const storage = navigator.storage as StorageManager & { persisted?: () => Promise<boolean> };
    if (!storage?.persist) return;
    if (await storage.persisted?.()) return;
    await storage.persist();
  } catch {
    /* not supported: the offline cache still works, the browser may clear it when space is low */
  }
}

/**
 * Call once at startup (app and landing page). Catches the install prompt early,
 * labels the device on <html> for CSS, and listens for the install button.
 */
export function initPwa(): void {
  if (booted || typeof window === 'undefined') return;
  booted = true;
  const syncDataset = (): void => {
    try {
      const root = document.documentElement;
      root.dataset.device = detectDevice();
      root.dataset.browser = detectBrowser().toLowerCase().replace(/\s+/g, '-');
      root.dataset.pwa = pwaMode();
    } catch {
      /* ignore */
    }
  };
  syncDataset();
  window.addEventListener('beforeinstallprompt', (event) => {
    // Keep the event so our own Install button can open the browser dialog at a calm moment.
    event.preventDefault();
    deferredPrompt = event as BeforeInstallPromptEvent;
    syncDataset();
    notifyChange();
  });
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    syncDataset();
    notifyChange();
    void askPersistentStorage();
  });
  document.addEventListener('click', (event) => {
    const target = event.target as HTMLElement | null;
    const btn = target?.closest<HTMLElement>('[data-pwa-install]');
    if (!btn) return;
    event.preventDefault();
    void promptPwaInstall().then((result) => {
      if (result === 'ios' || result === 'unavailable') notifyChange();
    });
  });
  window.addEventListener('load', () => {
    // Ask the browser to keep the offline copy (after first paint, never blocking).
    const run = () => window.setTimeout(() => void askPersistentStorage(), 4000);
    if ('requestIdleCallback' in window) {
      (window as unknown as { requestIdleCallback: (cb: () => void, opts?: { timeout: number }) => void }).requestIdleCallback(run, { timeout: 8000 });
    } else {
      run();
    }
  });
}
