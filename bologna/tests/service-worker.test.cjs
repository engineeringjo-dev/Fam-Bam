'use strict';
// Node-only lifecycle mocks. No network requests or browser caches are touched.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const base = 'https://fambam.test/Fam-Bam/bologna/';

function harness() {
  const handlers = {}, stores = new Map(), deleted = [], network = new Map();
  let skipWaiting = 0, claimed = 0, failInstall = false;
  const key = request => typeof request === 'string' ? request : request.url;
  function cache(name) {
    if (!stores.has(name)) stores.set(name, new Map());
    const data = stores.get(name);
    return {
      match: async request => data.get(key(request))?.clone(),
      put: async (request, response) => { data.set(key(request), response.clone()); },
      addAll: async requests => {
        if (failInstall) throw new Error('A required asset failed');
        for (const request of requests) data.set(key(request), new Response('shell:' + key(request), { headers: { 'content-type': /\/$|index\.html$/.test(key(request)) ? 'text/html' : 'text/plain' } }));
      }
    };
  }
  const self = {
    location: { href: base + 'sw.js' },
    addEventListener: (name, handler) => { handlers[name] = handler; },
    skipWaiting: async () => { skipWaiting++; },
    clients: { claim: async () => { claimed++; }, matchAll: async () => [], openWindow: async () => {} }
  };
  const context = vm.createContext({ self, URL, Request, Response, Set, Promise,
    caches: { open: async name => cache(name), keys: async () => [...stores.keys()], delete: async name => { deleted.push(name); return stores.delete(name); } },
    fetch: async request => { const item = network.get(key(request)); if (!item) throw new Error('Offline'); return item.clone(); }
  });
  vm.runInContext(fs.readFileSync(path.join(root, 'sw.js'), 'utf8'), context, { filename: 'sw.js' });
  const current = vm.runInContext('APP_CACHE', context);
  const shell = Array.from(vm.runInContext('SHELL_URLS', context));
  async function event(name, extras = {}) {
    let waiting;
    handlers[name]({ waitUntil: promise => { waiting = promise; }, ...extras });
    await waiting;
  }
  async function request(url, mode = 'cors', method = 'GET') {
    let response;
    handlers.fetch({ request: { url, mode, method }, respondWith: promise => { response = promise; } });
    return response ? await response : null;
  }
  return { current, shell, stores, deleted, network, cache, event, request,
    setFailInstall: value => { failInstall = value; },
    get skipWaiting() { return skipWaiting; }, get claimed() { return claimed; } };
}

test('all required shell paths exist, and cache prefix survives the other journeys', () => {
  const h = harness();
  assert.ok(h.current.startsWith('bologna-explorer-'));
  assert.ok(!h.current.startsWith('fambam-'), 'Root worker deletes unrelated fambam-* names');
  assert.ok(!h.current.startsWith('dubai-'));
  for (const url of h.shell) {
    const relative = url.slice(base.length) || 'index.html';
    assert.ok(fs.existsSync(path.join(root, relative)), relative + ' is missing');
  }
});

test('failed required-asset installation does not activate a partially installed worker', async () => {
  const h = harness(); h.setFailInstall(true);
  await assert.rejects(h.event('install'));
  assert.equal(h.skipWaiting, 0);
});

test('successful installation reports complete offline shell', async () => {
  const h = harness(); await h.event('install');
  assert.equal(h.skipWaiting, 1);
  let result;
  await h.event('message', { data: { type: 'FAMBAM_OFFLINE_STATUS' }, ports: [{ postMessage: value => { result = value; } }] });
  assert.equal(result.ready, true);
  assert.equal(result.available, h.shell.length);
  assert.equal(result.required, h.shell.length);
});

test('activation removes only obsolete Italy caches', async () => {
  const h = harness();
  const keep = ['fambam-app-v61', 'fambam-tiles-v4', 'fambam-libs-v4', 'dubai-app-v9', 'unrelated-cache', h.current];
  const remove = ['bologna-app-v4', 'bologna-libs-v1', 'bologna-tiles-v1', 'bologna-explorer-old-shell'];
  for (const name of keep.concat(remove)) h.cache(name);
  await h.event('activate');
  assert.deepEqual(h.deleted.sort(), remove.sort());
  assert.ok(keep.every(name => h.stores.has(name)));
  assert.equal(h.claimed, 1);
});

test('offline and HTTP-error navigation return this Italy shell without poisoning it', async () => {
  const h = harness(); await h.event('install');
  const expected = await (await h.cache(h.current).match(base + 'index.html')).text();
  const offline = await h.request(base, 'navigate');
  assert.equal(await offline.text(), expected);
  h.network.set(base, new Response('Temporary failure', { status: 503, headers: { 'content-type': 'text/html' } }));
  const error = await h.request(base, 'navigate');
  assert.equal(await error.text(), expected);
  assert.equal(await (await h.cache(h.current).match(base + 'index.html')).text(), expected);
  h.network.set(base, new Response('Not HTML', { headers: { 'content-type': 'application/json' } }));
  assert.equal(await (await h.request(base, 'navigate')).text(), expected);
});

test('new successful HTML refreshes only the Italy index; cached assets remain offline-readable', async () => {
  const h = harness(); await h.event('install');
  h.network.set(base, new Response('<html>New Italy</html>', { headers: { 'content-type': 'text/html' } }));
  assert.equal(await (await h.request(base, 'navigate')).text(), '<html>New Italy</html>');
  assert.equal(await (await h.cache(h.current).match(base + 'index.html')).text(), '<html>New Italy</html>');
  assert.ok((await (await h.request(base + 'explorer.js')).text()).includes('shell:'));
});

test('external APIs, map tiles, other journeys and non-GET traffic are not intercepted', async () => {
  const h = harness(); await h.event('install');
  for (const url of ['https://api.open-meteo.com/v1/forecast', 'https://tile.openstreetmap.org/1/1/1.png', 'https://fambam.test/Fam-Bam/', 'https://fambam.test/Fam-Bam/dubai/', base + 'unlisted-file.txt']) {
    assert.equal(await h.request(url), null, url);
  }
  assert.equal(await h.request(base + 'places.json', 'cors', 'POST'), null);
});

test('release URLs in fresh HTML use the installed release offline without reusing an older release URL', async () => {
  const h = harness(); await h.event('install');
  for (const asset of ['explorer.js', 'explorer-core.js', 'explorer.css', 'places.json']) {
    const expected = await (await h.request(base + asset)).text();
    assert.equal(await (await h.request(base + asset + '?v=marca20261212r2')).text(), expected);
    assert.equal((await h.request(base + asset + '?v=older')).type, 'error');
  }
});
