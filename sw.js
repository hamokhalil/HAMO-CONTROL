/* ==========================================================================
   HAMO CONTROL - sw.js
   Service worker scoped to this project's directory only. Cache names are
   prefixed so nothing here can touch another site that shares the origin.
   ========================================================================== */
/* Bump this on every release: the new worker precaches into a new cache and
   the activate step deletes the old one, so returning users get the new build. */
const VERSION = 'v1.2.1';
const CACHE = 'hamo-control-' + VERSION;
const CORE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/base.css',
  './css/app.css',
  './js/i18n.ar.js',
  './js/i18n.js',
  './js/ui.js',
  './js/store.js',
  './js/charts.js',
  './js/app.js',
  './js/sections/dashboard.js',
  './js/sections/internet.js',
  './js/sections/device.js',
  './js/sections/files.js',
  './js/sections/tools.js',
  './js/sections/performance.js',
  './js/sections/security.js',
  './js/sections/settings.js',
  './js/tools/create.js',
  './js/tools/convert.js',
  './js/tools/time.js',
  './vendor/qrcode.min.js',
  './vendor/JsBarcode.all.min.js',
  './vendor/beautify.min.js',
  './vendor/beautify-css.min.js',
  './vendor/beautify-html.min.js',
  './icons/favicon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png'
];

/* GitHub Pages serves HTML and assets with a 10 minute HTTP cache, so the
   precache must bypass it: otherwise a new worker can install itself full of
   the previous build. Every core file is fetched with cache: 'reload'. */
function precache() {
  return caches.open(CACHE).then((cache) => Promise.all(
    CORE.map((url) => fetch(new Request(url, { cache: 'reload' })).then((response) => {
      if (!response || (response.status !== 200 && response.type !== 'opaque')) {
        throw new Error('Failed to precache ' + url + ' (' + (response && response.status) + ')');
      }
      return cache.put(url, response);
    }).catch((err) => {
      /* A single missing file must not abort the whole install. */
      console.warn('[sw] ' + err.message);
    }))
  ));
}

self.addEventListener('install', (event) => {
  event.waitUntil(precache().then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(
      keys.filter((key) => key.indexOf('hamo-control-') === 0 && key !== CACHE)
        .map((key) => caches.delete(key))
    )).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  /* Only handle same-origin requests inside this project's scope. */
  if (url.origin !== self.location.origin) return;
  if (url.pathname.indexOf(new URL('./', self.location).pathname) !== 0) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(new Request(request, { cache: 'reload' })).then((response) => {
        const copy = response.clone();
        caches.open(CACHE).then((cache) => cache.put('./index.html', copy)).catch(() => {});
        return response;
      }).catch(() => caches.match('./index.html').then((hit) => hit || caches.match('./')))
    );
    return;
  }

  /* Stale-while-revalidate: answer from the cache immediately, then refresh it
     in the background so the next load has the current file even when the
     worker version itself has not changed. waitUntil is called synchronously,
     as the spec requires. */
  const refresh = fetch(new Request(request, { cache: 'reload' })).then((response) => {
    if (response && response.status === 200 && response.type === 'basic') {
      const copy = response.clone();
      caches.open(CACHE).then((cache) => cache.put(request, copy)).catch(() => {});
    }
    return response;
  });
  event.waitUntil(refresh.catch(() => {}));
  event.respondWith(
    caches.match(request).then((hit) => hit || refresh)
  );
});

/* The page can ask a waiting worker to take over once the user agrees. */
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});
