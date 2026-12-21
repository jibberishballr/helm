// Helm service worker: installable PWA shell. Network-first for app files so updates land immediately,
// cache-first for fonts and icons, never intercepts /api/* (server mode stays live).
const CACHE = 'helm-shell-v32';
const SHELL = ['./', './index.html', './styles.css', './app.js', './logic.js', './data/seed.json', './manifest.webmanifest', './assets/fonts.css', './assets/icons/icon-192.png', './assets/icons/icon-512.png', './assets/icons/apple-touch-icon.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL).catch(() => undefined)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  let url; try { url = new URL(req.url); } catch { return; }
  if (url.origin !== self.location.origin) return;
  if (url.pathname.includes('/api/') || url.pathname.endsWith('/health') || url.pathname.endsWith('/whoami')) return;
  const isDoc = req.mode === 'navigate';
  const networkFirst = isDoc || /\.(html|js|css|json|webmanifest)$/i.test(url.pathname) || url.pathname.endsWith('/');
  if (networkFirst) {
    e.respondWith(
      fetch(req).then((r) => {
        if (r && r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => undefined); }
        return r;
      }).catch(() => caches.match(req).then((m) => m || (isDoc ? caches.match('./index.html') : undefined)))
    );
  } else {
    e.respondWith(
      caches.match(req).then((m) => m || fetch(req).then((r) => {
        if (r && r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => undefined); }
        return r;
      }))
    );
  }
});
