/* QuestRoulette PWA service worker
   - Hosted inside Muse: this file lives under assets/, so its scope is
     limited to assets/ and it caches the manifest/icons there.
   - In the downloadable PWA package the same file sits next to index.html,
     so it controls the whole app and provides full offline support.
   The app root is derived from this script's own path either way. */
var CACHE_NAME = 'questroulette-pwa-v1.0.1-restore';
var IN_ASSETS = /\/assets\/sw\.js$/.test(self.location.pathname);
var APP_ROOT = IN_ASSETS ? '../' : './';
var ASSET_ROOT = IN_ASSETS ? './' : './';
var PRECACHE = [
  APP_ROOT + 'index.html',
  ASSET_ROOT + 'manifest.webmanifest',
  ASSET_ROOT + 'icon.svg',
  ASSET_ROOT + 'maskable.svg'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return Promise.allSettled(PRECACHE.map(function (url) { return cache.add(url); }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) {
        return key === CACHE_NAME ? null : caches.delete(key);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  var request = event.request;
  if (request.method !== 'GET') return;
  var url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (url.pathname.endsWith('/daily-experience.json')) {
    /* Network-first so daily info updates arrive, cache as offline fallback. */
    event.respondWith(
      fetch(request).then(function (response) {
        if (response && response.ok) {
          var copy = response.clone();
          caches.open(CACHE_NAME).then(function (cache) { cache.put(APP_ROOT + 'daily-experience.json', copy); });
        }
        return response;
      }).catch(function () {
        return caches.match(APP_ROOT + 'daily-experience.json');
      })
    );
    return;
  }

  if (request.mode === 'navigate') {
    /* Network-first for the page so updates arrive, cache as offline fallback. */
    event.respondWith(
      fetch(request).then(function (response) {
        var copy = response.clone();
        caches.open(CACHE_NAME).then(function (cache) { cache.put(APP_ROOT + 'index.html', copy); });
        return response;
      }).catch(function () {
        return caches.match(APP_ROOT + 'index.html').then(function (cached) {
          return cached || caches.match(request);
        });
      })
    );
    return;
  }

  /* Cache-first for icons/manifest and other same-origin assets. */
  event.respondWith(
    caches.match(request).then(function (cached) {
      if (cached) return cached;
      return fetch(request).then(function (response) {
        if (response && response.ok) {
          var copy = response.clone();
          caches.open(CACHE_NAME).then(function (cache) { cache.put(request, copy); });
        }
        return response;
      });
    })
  );
});
