// Service worker de RewindDB (UC-29/UC-31): shell cacheado, API siempre por red.
// UC-33: las navegaciones van network-first (un deploy nuevo se ve al recargar,
// sin quedar pegado al index cacheado); el resto sigue cache-first.
const CACHE = 'rewinddb-v2';
const PRECACHE = ['/', '/index.html', '/manifest.webmanifest', '/icon-192.png', '/icon-512.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;
  // La API nunca se cachea: los datos van siempre por red.
  if (url.pathname.startsWith('/api/')) return;

  // Documento: red primero (deploys visibles al instante), caché como respaldo sin conexión.
  if (event.request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const response = await fetch(event.request);
          if (response.ok) {
            const cache = await caches.open(CACHE);
            cache.put('/index.html', response.clone());
          }
          return response;
        } catch {
          const cached = await caches.match('/index.html', { ignoreSearch: true });
          if (cached) return cached;
          throw new Error('Sin conexión y sin shell cacheado');
        }
      })(),
    );
    return;
  }

  event.respondWith(
    (async () => {
      const cached = await caches.match(event.request, { ignoreSearch: true });
      if (cached) return cached;
      const response = await fetch(event.request);
      if (response.ok) {
        const cache = await caches.open(CACHE);
        cache.put(event.request, response.clone());
      }
      return response;
    })(),
  );
});
