// BikeMAP Service Worker — Network-first s offline zálohou
const CACHE_NAME = 'bikemap-shell-v1';
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './favicon.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => Promise.allSettled(CORE_ASSETS.map(url => cache.add(url))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  const isSameOrigin = url.origin === self.location.origin;
  const isCdnLib = url.hostname === 'cdn.jsdelivr.net';

  // Mapové dlaždice (Google / OSM / Carto) nechávame ísť priamo bez nafukovania cache
  if (!isSameOrigin && !isCdnLib) return;

  // Pri bike.data.json?t=... normalizujeme kľúč cache, aby sa neukladali duplikáty
  const cacheKey = (isSameOrigin && url.pathname.endsWith('/bike.data.json'))
    ? new Request(url.origin + url.pathname)
    : req;

  event.respondWith(
    fetch(req)
      .then(resp => {
        if (resp && (resp.ok || resp.type === 'opaque')) {
          const copy = resp.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(cacheKey, copy)).catch(() => {});
        }
        return resp;
      })
      .catch(() => caches.match(cacheKey).then(cached => cached || caches.match('./index.html')))
  );
});
