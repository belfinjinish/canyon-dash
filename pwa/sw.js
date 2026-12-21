/**
 * Service worker: makes the installed game work offline.
 *
 * At build time, pwa/plugin.js fills in VERSION and PRECACHE (every file of
 * that build). The game's files are served from the cache first; a new build
 * has a new version, which installs a fresh cache and deletes the old one.
 * Fonts from Google are cached the first time they load.
 */
const VERSION = '__VERSION__';
const PRECACHE = ['__PRECACHE__'];

const CACHE = `canyon-dash-${VERSION}`;
const FONTS = 'canyon-dash-fonts';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('canyon-dash-') && k !== CACHE && k !== FONTS).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);

  // Google Fonts: serve the saved copy, refresh it in the background
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(
      caches.open(FONTS).then(async (cache) => {
        const saved = await cache.match(request);
        const fresh = fetch(request)
          .then((response) => {
            cache.put(request, response.clone());
            return response;
          })
          .catch(() => saved);
        return saved ?? fresh;
      }),
    );
    return;
  }

  if (url.origin !== self.location.origin) return;

  // Opening the app (any page): the cached game, so it starts offline
  if (request.mode === 'navigate') {
    event.respondWith(caches.match('./index.html').then((cached) => cached ?? fetch(request)));
    return;
  }

  event.respondWith(caches.match(request, { ignoreSearch: true }).then((cached) => cached ?? fetch(request)));
});
