// PlazaChat — actualizador automático (service worker)
// Estrategia: RED PRIMERO para el HTML propio. Cada apertura baja la versión
// más nueva del servidor; la copia guardada solo se usa sin internet.
// Todo lo demás (Firebase, Google, Stripe, CDN) pasa directo, sin tocar.
const CACHE = 'plazachat-v1';

self.addEventListener('install', (e) => {
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // terceros: red directa

  const esPagina = req.mode === 'navigate' || url.pathname === '/' ||
    url.pathname.endsWith('.html');

  if (esPagina) {
    e.respondWith((async () => {
      try {
        const fresh = await fetch(req, { cache: 'no-store' });
        const cache = await caches.open(CACHE);
        cache.put(req, fresh.clone());
        return fresh;
      } catch (err) {
        const cached = await caches.match(req);
        if (cached) return cached;
        throw err;
      }
    })());
    return;
  }

  // Archivos propios (iconos, manifest): red primero, caché de respaldo.
  e.respondWith((async () => {
    try {
      const fresh = await fetch(req);
      const cache = await caches.open(CACHE);
      cache.put(req, fresh.clone());
      return fresh;
    } catch (err) {
      const cached = await caches.match(req);
      if (cached) return cached;
      throw err;
    }
  })());
});
