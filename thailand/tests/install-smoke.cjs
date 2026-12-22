/* Optional. Run with jsdom installed: node --test thailand/tests/install-smoke.cjs
   Browser prompts are simulated. No installs, clipboard changes or network calls. */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const home = 'https://engineeringjo-dev.github.io/Fam-Bam/thailand/';
const android = 'Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/135.0 Mobile Safari/537.36';
const tick = () => new Promise(resolve => setTimeout(resolve, 20));

async function launch(t, { ua = android, route = '#home', standalone = false, apple = false } = {}) {
  const { window: w } = new JSDOM(read('index.html'), { url: home + route, runScripts: 'outside-only' });
  const errors = [];
  t.after(() => { w.close(); assert.deepEqual(errors, []); });
  w.addEventListener('error', e => errors.push(e.message));
  w.scrollTo = () => {};
  w.matchMedia = q => ({ matches: standalone && q.includes('standalone'), addEventListener() {} });
  Object.defineProperties(w.navigator, {
    userAgent: { value: ua }, maxTouchPoints: { value: 5 },
    platform: { value: ua.includes('Macintosh') ? 'MacIntel' : '' }, standalone: { value: apple }
  });
  const $ = s => w.document.querySelector(s);
  $('#arrival').showModal = () => { $('#arrival').open = true; };
  $('#arrival').close = () => { $('#arrival').open = false; };
  w.fetch = async url => {
    if (String(url).includes('data/trip.json')) return { ok: true, json: async () => JSON.parse(read('data/trip.json')) };
    throw Error('Offline test');
  };
  for (const file of ['core.js', 'planner.js', 'memories.js', 'app.js']) w.eval(read(file));
  await tick();
  return { w, $, go: async hash => { w.location.hash = hash; await tick(); } };
}

const button = '#view [data-act="install"]';
const hidden = el => !el || !!el.closest('[hidden]');
test('Apple devices open the guide and can copy the clean trip link', async t => {
  const { w, $, go } = await launch(t, { ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Version/18 Mobile Safari/605.1', route: '?ref=x' });
  $('#arrival [data-act="install"]').click();
  await tick();
  assert.equal($('#arrival').open, false);
  assert.equal(w.location.hash, '#install');
  assert.match($('#view').textContent, /Safari|سفاري/i);
  let copied;
  w.navigator.clipboard = { writeText: async text => { copied = text; } };
  $('[data-act="copyInstall"]').click();
  await tick();
  assert.equal(copied, home);
  $('#langBtn').click();
  assert.match($('#view').textContent, /Add to Home Screen/i);
  $('[data-act="installOS"][data-os="android"]').click();
  assert.match($('#view').textContent, /Chrome/i);
  await go('#more');
  assert.ok(!hidden($(button)));
});

test('an iPad with a desktop user agent starts on the Apple guide', async t => {
  const { $ } = await launch(t, { ua: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15) Version/18 Safari/605.1', route: '#install' });
  assert.match($('#view').textContent, /Safari|سفاري/i);
});

test('Android without a deferred browser prompt opens the manual steps', async t => {
  const { w, $ } = await launch(t);
  $(button).click();
  await tick();
  assert.equal(w.location.hash, '#install');
  assert.match($('#view').textContent, /Chrome|كروم/i);
  $('[data-act="copyInstall"]').click();
  await tick();
  assert.equal($('#installAddress').hidden, false, 'copy fallback without clipboard API');
  assert.equal($('#installAddress').value, home);
});

test('Android prompts are user initiated and single use, and appinstalled retires the button', async t => {
  const { w, $, go } = await launch(t);
  for (const outcome of ['dismissed', 'accepted']) {
    await go('#home');
    let calls = 0;
    const event = new w.Event('beforeinstallprompt', { cancelable: true });
    event.userChoice = Promise.resolve({ outcome });
    event.prompt = () => { calls++; return event.userChoice; };
    w.dispatchEvent(event);
    assert.ok(event.defaultPrevented);
    assert.equal(calls, 0);
    $(button).click();
    await tick();
    assert.equal(calls, 1);
    if (outcome === 'dismissed') {
      await go('#home');
      $(button).click();
      await tick();
      assert.equal(calls, 1);
      assert.equal(w.location.hash, '#install', 'a spent prompt falls back to the guide');
    } else {
      assert.ok(hidden($(button)));
    }
  }
  w.dispatchEvent(new w.Event('appinstalled'));
  await go('#more');
  assert.ok(hidden($(button)));
});

test('installed launches omit installation controls on Android and iOS', async t => {
  for (const flags of [{ standalone: true }, { apple: true }]) {
    const { $, go } = await launch(t, flags);
    assert.ok($('.hero'));
    assert.ok(hidden($(button)));
    await go('#install');
    assert.ok($('#view a[href="#home"]'));
    assert.ok(!$('[data-act="installOS"]'), 'no manual steps after installation');
    assert.ok(hidden($(button)));
  }
});
