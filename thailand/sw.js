/* Ali & Baraa. Keep downloads and cache cleanup confined to this trip. */
'use strict';
const PREFIX = 'thailand-honeymoon-';
const SHELL = PREFIX + '2026-12-22-homescreen-1';
const ASSETS = ['./','index.html','app.css','app.js','core.js','planner.js','memories.css','memories.js',
  'data/trip.json','manifest.webmanifest','assets/zaffe.mp3','assets/icon.svg','assets/apple-touch-icon.png','assets/icon-192.png','assets/icon-512.png',
  'vendor/leaflet.js','vendor/leaflet.css','vendor/fonts.css','vendor/fonts/Tajawal-Regular.ttf',
  'vendor/fonts/Tajawal-Bold.ttf','vendor/fonts/Tajawal-ExtraBold.ttf'];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL);
    await cache.addAll(ASSETS.map(path => new Request(new URL(path,self.location.href),{cache:'reload'})));
    const {photos} = await (await cache.match('data/trip.json')).json();
    const files = Object.keys(photos).map(k=>'assets/'+k+'.webp');
    for (let i=0;i<files.length;i+=6) await cache.addAll(files.slice(i,i+6));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate',event => {
  event.waitUntil((async () => {
    const keys=await caches.keys();
    await Promise.all(keys.filter(k=>k.startsWith(PREFIX)&&k!==SHELL).map(k=>caches.delete(k)));
    await self.clients.claim();
  })());
});

// Safari and Chrome may request only part of the entrance track.
async function partial(hit,header) {
  const match=/^bytes=(\d+)-(\d*)$/.exec(header);
  if(!match)return hit;
  const data=await hit.arrayBuffer(),start=Number(match[1]);
  const end=Math.min(data.byteLength-1,match[2]?Number(match[2]):Infinity);
  if(start>end)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+data.byteLength}});
  return new Response(data.slice(start,end+1),{status:206,headers:{
    'Content-Type':'audio/mpeg','Content-Range':`bytes ${start}-${end}/${data.byteLength}`,
    'Content-Length':String(end-start+1),'Accept-Ranges':'bytes'
  }});
}

self.addEventListener('fetch',event=>{
  const req=event.request;
  if(req.method!=='GET'||!req.url.startsWith(self.registration.scope))return;
  // Use one complete release so an update can't mix incompatible files offline.
  event.respondWith((async()=>{
    const cache=await caches.open(SHELL);
    const hit=await cache.match(req,{ignoreSearch:true});
    if(!hit)return fetch(req);
    if(req.headers.has('range')&&new URL(req.url).pathname.endsWith('/zaffe.mp3'))return partial(hit,req.headers.get('range'));
    return hit;
  })());
});

