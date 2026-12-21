/* Ali & Baraa · Thailand. This worker owns the /thailand/ scope and only its own caches.
   Prefix deliberately avoids "fambam-" (root worker) and "bologna-" (Italy worker). */
'use strict';
const VERSION = 'v2026-12-21-2';
const PREFIX = 'thailand-honeymoon-';
const SHELL = PREFIX + VERSION;
const TILES = PREFIX + 'tiles';
const ASSETS = ['./', 'index.html', 'app.css', 'app.js', 'core.js', 'data/trip.json', 'manifest.webmanifest',
  'assets/icon.svg', 'assets/icon-192.png', 'assets/icon-512.png',
  'vendor/leaflet.js', 'vendor/leaflet.css', 'vendor/fonts.css',
  'vendor/fonts/Tajawal-Regular.ttf', 'vendor/fonts/Tajawal-Bold.ttf', 'vendor/fonts/Tajawal-ExtraBold.ttf'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith(PREFIX) && k !== SHELL && k !== TILES).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.hostname === 'tile.openstreetmap.org') {
    e.respondWith((async () => {
      const hit = await caches.match(req); if (hit) return hit;
      try { const net = await fetch(req); if (net.ok) { const c = await caches.open(TILES); c.put(req, net.clone()); } return net; }
      catch (_) { return Response.error(); }
    })());
    return;
  }
  if (url.origin !== self.location.origin || !url.pathname.startsWith(new URL('./', self.location.href).pathname)) return;
  // Network first for the page and data, so fixes arrive; cache as fallback offline.
  e.respondWith((async () => {
    try {
      const net = await fetch(req);
      if (net.ok) { const c = await caches.open(SHELL); c.put(req, net.clone()); }
      return net;
    } catch (_) {
      return (await caches.match(req, { ignoreSearch: true })) || (req.mode === 'navigate' ? await caches.match('index.html') : Response.error());
    }
  })());
});
