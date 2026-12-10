const CACHE = 'mp3-wolf-v2';
const ASSETS = [
  '/',
  '/static/style.css',
  '/static/app.bundle.js',
  '/static/manifest.webmanifest',
  '/static/wolf.svg',
];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS)));
});
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || new URL(event.request.url).pathname.startsWith('/api/')) return;
  event.respondWith(caches.match(event.request).then(response => response || fetch(event.request)));
});
