// Always asks the server for the newest file (revalidating, so unchanged files
// cost a 304), instead of trusting the browser cache for up to 10 minutes like
// GitHub Pages allows. Without this a phone keeps running the previous build
// right after a deploy. Offline, falls back to whatever the browser cached.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(fetch(req, { cache: 'no-cache' }).catch(() => caches.match(req).then((r) => r ?? fetch(req))));
});
