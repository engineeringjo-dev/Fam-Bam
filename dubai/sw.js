/* طفيلي في دبي — Service Worker (offline + map tile caching). Scope: /dubai/ only. */
const APP_CACHE = 'dubai-app-v8';
const TILE_CACHE = 'dubai-tiles-v2'; // v1 held CARTO 'API key required' tiles
const LIB_CACHE = 'dubai-libs-v1';
const MAX_TILES = 1500;

const APP_SHELL = ['./', './index.html', './voice.mp3'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(APP_CACHE).then(c => c.addAll(APP_SHELL)).catch(()=>{}));
  self.skipWaiting();
});

// Only clean up this app's own old caches. Trabzon keeps 'fambam-' and Bologna keeps 'bologna-'.
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith('dubai-') && ![APP_CACHE, TILE_CACHE, LIB_CACHE].includes(k)).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

function isTile(url){
  return /tile|basemaps|\bmt[0-9]\.google|khms|cartocdn|cartodb|openstreetmap|arcgisonline|\/vt\//i.test(url);
}
function isLib(url){
  return /cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net|fonts\.googleapis\.com|fonts\.gstatic\.com|unpkg\.com/i.test(url);
}

async function trimCache(name, max){
  const c = await caches.open(name);
  const keys = await c.keys();
  if (keys.length > max){ for (let i=0; i<keys.length-max; i++) await c.delete(keys[i]); }
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = req.url;

  // App navigations: network-first, fall back to this app's cached shell only
  if (req.mode === 'navigate'){
    e.respondWith((async () => {
      const c = await caches.open(APP_CACHE);
      try { const net = await fetch(req); if (net && net.ok) c.put('./index.html', net.clone()); return net; }
      catch(_){ return (await c.match('./index.html')) || (await c.match('./')) || Response.error(); }
    })());
    return;
  }

  if (isTile(url)){
    e.respondWith((async () => {
      const c = await caches.open(TILE_CACHE);
      const hit = await c.match(req);
      if (hit) return hit;
      try { const net = await fetch(req, {mode:'no-cors'}); c.put(req, net.clone()); trimCache(TILE_CACHE, MAX_TILES); return net; }
      catch(_){ return Response.error(); }
    })());
    return;
  }

  if (isLib(url)){
    e.respondWith((async () => {
      const c = await caches.open(LIB_CACHE);
      const hit = await c.match(req);
      if (hit) return hit;
      try { const net = await fetch(req); c.put(req, net.clone()); return net; }
      catch(_){ return Response.error(); }
    })());
    return;
  }
});
