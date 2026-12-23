// Keep installed copies useful offline. Online, the entry pages forward to MUK-Labs.
const CACHE = 'counterline-legacy-v2';
const ASSETS = ['recordings.html', 'style.css', 'app.js', 'dsp.js', 'worker.js',
  'capture.js', 'icon.svg', 'icon-192.png', 'icon-512.png', 'manifest.webmanifest'];
const scope = new URL('./', self.location.href);

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS)));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.delete('counterline-v1').then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || !request.url.startsWith(scope.href)) return;

  // If the original address cannot be reached, open the cached practice room
  // so singers can still use and export their local recordings.
  const path = new URL(request.url).pathname.slice(scope.pathname.length);
  const entry = path === '' || path === 'index.html' || path === 'recordings.html';
  const fallback = entry ? 'recordings.html' : request;
  event.respondWith(fetch(request).catch(() => caches.open(CACHE).then(cache => cache.match(fallback))));
});
