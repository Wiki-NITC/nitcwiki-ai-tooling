const CACHE = 'wiki-nitc-v2';
const ASSETS = [
  '/mobile/pwa/',
  '/mobile/pwa/index.html',
  '/mobile/pwa/manifest.json',
  '/mobile/pwa/icons/icon-192.png',
  '/mobile/pwa/icons/icon-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    )
  );
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (url.origin === location.origin && ASSETS.includes(url.pathname)) {
    e.respondWith(caches.match(e.request));
  }
});
