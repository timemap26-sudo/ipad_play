// vendor/ 內的大檔案（模型、wasm、three）改版時請更新 V
const V = 'vendor-1', APP = 'app';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => { for (const k of await caches.keys()) if (k !== V && k !== APP && /^(vendor-|app)/.test(k)) await caches.delete(k); await self.clients.claim(); })()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || !u.href.startsWith(self.registration.scope)) return;
  const big = u.pathname.includes('/vendor/');
  e.respondWith((async () => {
    const c = await caches.open(big ? V : APP);
    if (big) { const hit = await c.match(e.request); if (hit) return hit; }
    try { const r = await fetch(e.request); if (r.status === 200) e.waitUntil(c.put(e.request, r.clone()).catch(() => {})); return r; }
    catch (err) { const hit = await c.match(e.request, { ignoreSearch: true }); if (hit) return hit; throw err; }
  })());
});
