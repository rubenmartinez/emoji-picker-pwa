// Network-first: always serve the latest files when online, fall back to the cache offline.
// The cache refreshes itself on every successful fetch, so only bump CACHE_VERSION
// when ASSETS changes (files added/removed/renamed).
const CACHE_VERSION = 'v3';
const CACHE = `emoji-picker-${CACHE_VERSION}`;
const ASSETS = [
  './',
  'index.html',
  'src/app.js',
  'src/search.js',
  'src/styles.css',
  'data/emojis.json',
  'manifest.webmanifest',
  'favicon.ico',
  'icons/icon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll(ASSETS.map((url) => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('emoji-picker-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(
    // 'no-cache' revalidates with the server (cheap 304 when unchanged) instead of
    // trusting the browser's heuristic HTTP cache, which can serve stale files.
    // (Navigation requests can't take an init object, so fetch those by URL.)
    fetch(req.mode === 'navigate' ? req.url : req, { cache: 'no-cache' })
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          e.waitUntil(caches.open(CACHE).then((c) => c.put(req, copy)));
        }
        return res;
      })
      .catch(() => caches.match(req, { ignoreSearch: true })),
  );
});
