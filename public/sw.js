// Network first, cache as fallback: online the newest version always loads; with a slow or missing
// network the app still opens from the copy saved on the phone. Orders live in localStorage, not here.
const CACHE = 'burgerstand-v1';

self.addEventListener('install', (event) => {
  // Save the start page and the files it loads, so the app also opens offline after the first visit
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      try {
        const res = await fetch('./', { cache: 'no-store' });
        const html = await res.clone().text();
        await cache.put('./', res);
        const urls = [...html.matchAll(/(?:src|href)="([^"]+)"/g)]
          .map((m) => m[1])
          .filter((u) => !/^(https?:)?\/\//.test(u) && !u.startsWith('data:'));
        await Promise.all(urls.map((u) => cache.add(u).catch(() => {})));
      } catch {
        // offline during install: the next online visit fills the cache
      }
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
      await self.clients.claim();
    })(),
  );
});

function fromNetwork(request, ms) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms);
    fetch(request).then(
      (res) => { clearTimeout(timer); resolve(res); },
      (err) => { clearTimeout(timer); reject(err); },
    );
  });
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      try {
        const res = await fromNetwork(req, 4000);
        if (res.ok) cache.put(req.mode === 'navigate' ? './' : req, res.clone());
        return res;
      } catch {
        const hit = await cache.match(req.mode === 'navigate' ? './' : req, { ignoreSearch: req.mode === 'navigate' });
        return hit || fetch(req);
      }
    })(),
  );
});
