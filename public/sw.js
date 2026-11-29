// RUPORA service worker — network-first, cache only as an offline fallback.
// v5: brand icon/logo assets (incl. the compact in-app lockup) ship in the shell;
// the version bump evicts older caches so a returning PWA user gets the new
// splash + icons on next load.
const CACHE_NAME = 'rupora-v5';
const APP_SHELL = [
  '/',
  '/manifest.json',
  '/icons/rupora-icon.png',
  '/icon-192.png',
  '/apple-touch-icon.png',
  '/images/rupora-logo.png',
  '/images/rupora-logo-compact.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .catch(() => undefined)
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;

  // Only same-origin GETs are cacheable; anything else goes straight to the network.
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) {
    return;
  }

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response && response.ok && response.type === 'basic') {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(async () => {
        const cached = await caches.match(request);
        if (cached) return cached;
        if (request.mode === 'navigate') {
          const shell = await caches.match('/');
          if (shell) return shell;
        }
        throw new Error('offline and not cached');
      })
  );
});
