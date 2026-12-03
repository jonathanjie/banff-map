/* Offline support: the app itself is saved on install; map tiles are saved as you view them. */
var SHELL_CACHE = 'banff-shell-v1';
var TILE_CACHE = 'banff-tiles-v1';
var MAX_TILES = 2500;
var SHELL = [
  './', 'index.html', 'app.js', 'leaflet.js', 'leaflet.css',
  'manifest.webmanifest', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'
];
var puts = 0;

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(SHELL_CACHE).then(function (c) { return c.addAll(SHELL); }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== SHELL_CACHE && k !== TILE_CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

function isTile(url) {
  return url.hostname === 'tile.openstreetmap.org' || /(^|\.)tile\.opentopomap\.org$/.test(url.hostname);
}

function trimTiles(cache) {
  return cache.keys().then(function (keys) {
    if (keys.length <= MAX_TILES) return;
    // Oldest entries come first; drop the overflow.
    return Promise.all(keys.slice(0, keys.length - MAX_TILES).map(function (k) { return cache.delete(k); }));
  });
}

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);

  if (isTile(url)) {
    e.respondWith(caches.open(TILE_CACHE).then(function (cache) {
      return cache.match(req).then(function (hit) {
        if (hit) return hit;
        return fetch(req).then(function (res) {
          if (res && (res.ok || res.type === 'opaque')) {
            cache.put(req, res.clone());
            if (++puts % 100 === 0) trimTiles(cache);
          }
          return res;
        });
      });
    }));
    return;
  }

  if (url.origin === self.location.origin) {
    // Saved copy first for speed and offline use; refresh it in the background.
    e.respondWith(caches.open(SHELL_CACHE).then(function (cache) {
      return cache.match(req, { ignoreSearch: true }).then(function (hit) {
        var net = fetch(req).then(function (res) {
          if (res && res.ok) cache.put(req, res.clone());
          return res;
        }).catch(function () {
          return hit || (req.mode === 'navigate' ? cache.match('index.html') : Response.error());
        });
        return hit || net;
      });
    }));
  }
});
