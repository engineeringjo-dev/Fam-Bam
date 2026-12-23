/* Fam Bam Italy. This worker owns the Bologna scope and its caches only. */
'use strict';

const VERSION = 'v2026-12-23-explorer-10';
const ASSET_RELEASE = 'marca20261223';
// The older site-root worker owns the broad "fambam-" namespace. Keep this
// application's cache outside that prefix so root-worker updates cannot erase it.
const CACHE_PREFIX = 'bologna-explorer-';
const APP_CACHE = CACHE_PREFIX + VERSION + '-shell';
const BASE_URL = new URL('./', self.location.href);
const INDEX_URL = new URL('index.html', BASE_URL).href;

// Required assets are installed as one batch. A failed request fails the new
// worker installation, leaving the preceding installed worker available.
const APP_SHELL = [
  './',
  'index.html',
  'manifest.webmanifest',
  'explorer.css',
  'explorer-core.js',
  'explorer.js',
  'companion.css',
  'companion.js',
  'marca-core.js',
  'marca.js',
  'marca.css',
  'marca-exhibitors.json',
  'marca-visit-schedule.json',
  'places.json',
  'place-images.json',
  'shopping-notes.json',
  'assets/credits.json',
  'assets/icon.svg',
  'assets/icon-192.png',
  'assets/icon-512.png',
  'assets/bologna.webp',
  'assets/walk.webp',
  'assets/porticoes.webp',
  'assets/rimini.webp',
  'assets/ferrari.webp',
  'assets/library.webp',
  'assets/shopping.webp',
  'assets/pastry.webp',
  'assets/cheese.webp',
  'assets/chocolate.webp',
  'assets/gelato.webp',
  'vendor/leaflet.css',
  'vendor/leaflet.js',
  'vendor/supabase.js',
  'vendor/fonts.css',
  'vendor/fonts/Tajawal-Regular.ttf',
  'vendor/fonts/Tajawal-Medium.ttf',
  'vendor/fonts/Tajawal-Bold.ttf',
  'vendor/fonts/Tajawal-ExtraBold.ttf',
  'vendor/fonts/Tajawal-Black.ttf',
  'vendor/images/layers.png',
  'vendor/images/layers-2x.png',
  'vendor/images/marker-icon.png',
  'vendor/images/marker-icon-2x.png',
  'vendor/images/marker-shadow.png',
  'anthem.mp3'
];

const SHELL_URLS = APP_SHELL.map(path => new URL(path, BASE_URL).href);
const SHELL_PATHS = new Set(SHELL_URLS.map(url => new URL(url).pathname));

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(APP_CACHE);
    // addAll rejects non-success responses and writes this batch atomically.
    await cache.addAll(SHELL_URLS.map(url => new Request(url, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name =>
      name !== APP_CACHE && (
        name.startsWith(CACHE_PREFIX) ||
        /^bologna-(?:app|tiles|libs)-v\d+$/.test(name)
      )
    ).map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

async function navigate(request) {
  const cache = await caches.open(APP_CACHE);
  try {
    const response = await fetch(request);
    // Never replace the offline app with an error or a non-HTML response.
    const finalURL = new URL(response.url || request.url);
    if (response.ok && finalURL.origin === BASE_URL.origin &&
        finalURL.pathname.startsWith(BASE_URL.pathname) &&
        (response.headers.get('content-type') || '').includes('text/html')) {
      await cache.put(INDEX_URL, response.clone());
      return response;
    }
    return (await cache.match(INDEX_URL)) || response;
  } catch (_) {
    return (await cache.match(INDEX_URL)) || Response.error();
  }
}

async function shellAsset(request) {
  const cache = await caches.open(APP_CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;
  // New HTML uses release URLs to bypass a preceding worker's old cached JS.
  // This worker has installed this release atomically; reuse its canonical
  // assets offline as well. Do not alias arbitrary or older release URLs.
  const url = new URL(request.url);
  if (url.searchParams.get('v') === ASSET_RELEASE) {
    const current = await cache.match(new URL(url.pathname, url.origin).href);
    if (current) return current;
  }
  try {
    const response = await fetch(request);
    if (response.ok && response.type !== 'opaque') {
      await cache.put(request, response.clone());
    }
    return response;
  } catch (_) {
    return Response.error();
  }
}

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== BASE_URL.origin || !url.pathname.startsWith(BASE_URL.pathname)) return;

  const appNavigation = request.mode === 'navigate' && (
    url.pathname === BASE_URL.pathname || url.pathname === new URL(INDEX_URL).pathname
  );
  if (appNavigation) {
    event.respondWith(navigate(request));
    return;
  }
  if (SHELL_PATHS.has(url.pathname)) event.respondWith(shellAsset(request));
  // Live weather, database traffic, map tiles and external venue photographs
  // deliberately use the network. Opaque responses cannot be status-checked.
  // The app supplies bundled, clearly labelled fallback photographs offline.
});

self.addEventListener('message', event => {
  if (event.data?.type !== 'FAMBAM_OFFLINE_STATUS') return;
  event.waitUntil((async () => {
    const cache = await caches.open(APP_CACHE);
    const found = await Promise.all(SHELL_URLS.map(url => cache.match(url)));
    const result = {
      type: 'FAMBAM_OFFLINE_STATUS',
      version: VERSION,
      cache: APP_CACHE,
      required: SHELL_URLS.length,
      available: found.filter(Boolean).length,
      ready: found.every(Boolean)
    };
    if (event.ports?.[0]) event.ports[0].postMessage(result);
    else if (event.source) event.source.postMessage(result);
  })());
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const ownWindow = windows.find(client => {
      const url = new URL(client.url);
      return url.origin === BASE_URL.origin && url.pathname.startsWith(BASE_URL.pathname);
    });
    if (ownWindow) await ownWindow.focus();
    else await self.clients.openWindow(BASE_URL.href);
  })());
});
