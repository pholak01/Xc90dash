// XC90 Dash offline support: serves the saved copy instantly (works with no internet in the car)
// and quietly fetches updates in the background when internet is available.
const CACHE = 'xc90dash-v6';
const CORE = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const isPage = req.mode === 'navigate' || /index\.html$|\/$/.test(new URL(req.url).pathname);
  e.respondWith(caches.open(CACHE).then(async cache => {
    if (isPage) {
      // The dashboard page: newest version when online (3 s limit), saved copy when offline.
      try {
        const res = await Promise.race([fetch(req, {cache: 'no-store'}),
          new Promise((_, rej) => setTimeout(() => rej(new Error('slow')), 3000))]);
        if (res && res.ok) { cache.put('./index.html', res.clone()); return res; }
      } catch (err) {}
      return (await cache.match('./index.html')) || (await cache.match(req, {ignoreSearch: true})) || fetch(req);
    }
    const cached = await cache.match(req, {ignoreSearch: true});
    const fresh = fetch(req).then(res => {
      if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone());
      return res;
    }).catch(() => cached);
    return cached || fresh;
  }));
});
