/* Keystone offline service worker. The build replaces the two placeholders below. */
const VERSION = '__SW_VERSION__';
const PRECACHE = __SW_PRECACHE__;
const CACHE = `keystone-shell-${VERSION}`;
const APP_SHELL = '/index.html';
const LANDING_SHELL = '/landing.html';

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      // Add files one by one so a single missing optional file does not stop the whole install.
      await Promise.all(
        PRECACHE.map(async (url) => {
          try {
            await cache.add(new Request(url, { cache: 'reload' }));
          } catch {
            /* optional file */
          }
        }),
      );
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys.filter((key) => key.startsWith('keystone-shell-') && key !== CACHE).map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    })(),
  );
});

function cacheable(request, url) {
  if (request.method !== 'GET') return false;
  if (url.origin !== self.location.origin) return false;
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/ws')) return false;
  // Downloads (APK, installers) are large and change by release; never put them in the shell cache.
  if (url.pathname.startsWith('/downloads/')) return false;
  return true;
}

function isAppPath(pathname) {
  return pathname === '/app' || pathname.startsWith('/app/') || pathname === '/index.html';
}

// The web app is served under /app/ and loads its files with relative URLs
// (/app/assets/...), while the offline cache stores them by their root path
// (/assets/...). Normalise so the same cached file answers both routes offline.
function cacheKeyUrl(pathname) {
  return pathname.startsWith('/app/assets/') ? pathname.slice(4) : pathname;
}

function offlinePage() {
  return new Response(
    '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Keystone offline</title><body style="font-family:system-ui;padding:2rem;background:#f4f3ee;color:#0b1b2b"><h1>Keystone is not cached yet</h1><p>Reconnect once and reload so this device can save the offline copy.</p></body>',
    { status: 503, headers: { 'content-type': 'text/html; charset=utf-8' } },
  );
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (!cacheable(request, url)) return;

  // Pages: try the network so updates arrive, then fall back to the cached shell offline.
  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE);
        const appPage = isAppPath(url.pathname);
        try {
          const fresh = await fetch(request);
          const type = fresh.headers.get('content-type') || '';
          if (fresh && fresh.ok && type.includes('text/html')) {
            cache.put(appPage ? APP_SHELL : LANDING_SHELL, fresh.clone()).catch(() => {});
          }
          return fresh;
        } catch {
          const keys = appPage ? [APP_SHELL, '/app/'] : [LANDING_SHELL, APP_SHELL];
          for (const key of keys) {
            const cached = await cache.match(key, { ignoreSearch: true });
            if (cached) return cached;
          }
          return offlinePage();
        }
      })(),
    );
    return;
  }

  if (request.headers.has('range')) return;

  // Static files: serve from the saved offline copy first, then network, and remember new files.
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      const key = new Request(cacheKeyUrl(url.pathname));
      const cached = await cache.match(key);
      if (cached) return cached;
      try {
        const fresh = await fetch(request);
        if (fresh && fresh.ok && fresh.type === 'basic') cache.put(key, fresh.clone()).catch(() => {});
        return fresh;
      } catch {
        const fallback = await cache.match(key, { ignoreSearch: true });
        if (fallback) return fallback;
        return new Response('', { status: 504, statusText: 'Offline' });
      }
    })(),
  );
});
