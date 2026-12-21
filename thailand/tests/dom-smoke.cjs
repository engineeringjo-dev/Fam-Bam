/* Optional DOM smoke test (needs JSDOM; see README). Runs the real app against local data.
   NODE_PATH=/tmp/fambam-dom-qa/node_modules node thailand/tests/dom-smoke.cjs */
'use strict';
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const { JSDOM } = require('jsdom');

const dir = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8').replace(/<script src="[^"]+"><\/script>/g, '');
const data = fs.readFileSync(path.join(dir, 'data/trip.json'), 'utf8');
const errors = [];

const dom = new JSDOM(html, { url: 'https://example.test/Fam-Bam/thailand/', runScripts: 'outside-only', pretendToBeVisual: true });
const w = dom.window;
w.addEventListener('error', e => errors.push(e.message));
w.scrollTo = () => {};
w.Element.prototype.scrollIntoView = function () {};
w.CSS = { escape: s => String(s).replace(/"/g, '\\"') };
w.fetch = async url => {
  if (String(url).includes('data/trip.json')) return { ok: true, json: async () => JSON.parse(data) };
  throw new Error('offline in test');
};
w.eval(fs.readFileSync(path.join(dir, 'core.js'), 'utf8'));
for (const file of ['planner.js','memories.js']) w.eval(fs.readFileSync(path.join(dir, file), 'utf8'));
w.eval(fs.readFileSync(path.join(dir, 'app.js'), 'utf8'));

const tick = (ms = 30) => new Promise(r => setTimeout(r, ms));
const $ = s => w.document.querySelector(s);
const go = async h => { w.location.hash = h; w.dispatchEvent(new w.HashChangeEvent('hashchange')); await tick(60); };

(async () => {
  await tick(100);
  assert.ok($('.hero h1').textContent.includes('علي') && $('.hero h1').textContent.includes('براءة'), 'home hero renders');
  assert.strictEqual(w.document.documentElement.dir, 'rtl');

  await go('#plan');
  const days = w.document.querySelectorAll('.day');
  assert.strictEqual(days.length, 11, '7 Phuket + 4 Bangkok days');
  assert.ok(days[0].textContent.includes('كاتا'));

  await go('#places');
  const n1 = w.document.querySelectorAll('#plist .place').length;
  assert.ok(n1 > 30, 'Phuket places listed');
  $('[data-act="cat"][data-cat="mosque"]').click(); await tick();
  assert.ok(w.document.querySelectorAll('#plist .place').length >= 3, 'mosque filter');
  $('[data-act="fav"]').click(); await tick();
  assert.strictEqual($('[data-act="fav"]').getAttribute('aria-pressed'), 'true', 'favourite toggles');
  $('[data-act="open"]').click(); await tick();
  assert.strictEqual($('#sheet').hidden, false, 'detail sheet opens');
  const sel = $('#addDaySel'); sel.value = sel.options[3].value; sel.dispatchEvent(new w.Event('change', { bubbles: true }));
  $('#sheetClose').click();

  await go('#halal'); assert.ok($('.pray'), 'prayer times on halal page');
  await go('#phrases'); assert.ok(w.document.querySelectorAll('.th').length > 25, 'phrases');
  await go('#info'); assert.ok($('#sos').textContent.includes('1155'), 'tourist police');
  await go('#money'); assert.ok($('#thb'), 'converter');
  await go('#trip');
  $('#phuketStart').value = '2026-12-28'; $('#phuketEnd').value = '2026-12-31';
  $('#bangkokStart').value = '2026-12-21'; $('#bangkokEnd').value = '2026-12-27';
  $('#tripForm').dispatchEvent(new w.Event('submit', { cancelable: true, bubbles: true }));
  await go('#plan');
  assert.ok(w.document.querySelectorAll('.day')[0].classList.contains('bkk'), 'swapped order starts in Bangkok');

  $('#langBtn').click(); await tick(60);
  assert.strictEqual(w.document.documentElement.dir, 'ltr', 'English switches direction');
  await go('#home');
  assert.ok($('.hero').textContent.includes('Phuket & Bangkok') && $('.hero h1').textContent.includes('Ali'));

  await go('#map'); // Leaflet not loaded in this test: must not throw
  assert.deepStrictEqual(errors, [], 'no runtime errors');
  console.log('dom smoke ok');
  process.exit(0);
})().catch(e => { console.error(e); console.error(errors); process.exit(1); });
