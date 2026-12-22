// Keeps the app itself (not the episode data, which app.js caches) available offline.
// tools/build.mjs rewrites VERSION whenever a shell file changes.
const VERSION = 'fe78524183d5';
const PREFIX = 'jrea-shell-';
const CACHE = PREFIX + VERSION;
const SHELL = [
  './',
  'app.js',
  'styles.css',
  'manifest.webmanifest',
  'fonts/barlow-condensed-latin-600-normal.woff2',
  'fonts/barlow-condensed-latin-700-normal.woff2',
  'fonts/inter-latin-wght-normal.woff2',
  'icons/icon-180.png',
  'icons/icon-192.png',
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(SHELL.map(url => new Request(url, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    // Other apps can share this origin on GitHub Pages, so only remove our own caches.
    const old = (await caches.keys()).filter(key => key.startsWith(PREFIX) && key !== CACHE);
    await Promise.all(old.map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin || url.pathname.includes('/data/')) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(request.mode === 'navigate' ? './' : request, { ignoreSearch: true });
    return hit || fetch(request);
  })());
});
