/* VoxLearn — Offline App-Shell Service Worker
 *
 * Strategy:
 * - Caches only same-origin static app shell & Vite /assets/* bundles.
 * - NEVER caches cross-origin requests, Firebase/Google AI API calls,
 *   POST/PUT/DELETE requests, or any sensitive user data / secrets.
 * - Supports offline reload of the application shell so saved IndexedDB data
 *   continue operating without internet.
 */

const CACHE_VERSION = 'voxlearn-shell-v1';
const SHELL_ASSETS = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/favicon.svg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_VERSION)
      .then((cache) => cache.addAll(SHELL_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter(
              (key) =>
                (key.startsWith('voxlearn-shell-') || key.startsWith('createspace-shell-')) &&
                key !== CACHE_VERSION
            )
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

function isSafeStaticRequest(request) {
  if (request.method !== 'GET') return false;
  const url = new URL(request.url);

  // Never cache cross-origin (Firebase, Google AI, reCAPTCHA, CDNs)
  if (url.origin !== self.location.origin) return false;

  // Never cache API-like or auth paths
  if (
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/__/')
  ) {
    return false;
  }

  return true;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (!isSafeStaticRequest(request)) return;

  // HTML Navigation: Network-first, fall back to cached app shell offline
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_VERSION).then((cache) => cache.put('/index.html', copy));
          }
          return response;
        })
        .catch(() => caches.match('/index.html'))
    );
    return;
  }

  // Static Assets (/assets/*, JS, CSS, SVG, fonts): Cache-first, network fallback
  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;

      return fetch(request).then((response) => {
        if (response && response.ok && response.type === 'basic') {
          const copy = response.clone();
          caches.open(CACHE_VERSION).then((cache) => cache.put(request, copy));
        }
        return response;
      });
    })
  );
});

