/* Optional. Run with jsdom installed: node --test thailand/tests/walk-smoke.cjs
   Offline URL checks and real app rendering without Leaflet or geolocation. */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const data = JSON.parse(read('data/trip.json'));
const walks = data.places.filter(p => p.foot).sort((a,b) => a.foot.meters - b.foot.meters);
const coords = p => p.lat + ',' + p.lng;

function walkingLink(card, selector) {
  const url = new URL(card.querySelector(selector).href);
  assert.match(url.origin + url.pathname, /^https:\/\/(www\.)?google\.com\/maps\/dir\/?$/);
  assert.equal(url.searchParams.get('api'), '1');
  assert.equal(url.searchParams.get('travelmode'), 'walking');
  return url.searchParams;
}

test('Kalim walk cards, directions, details and same-side filter in both languages', async t => {
  const { window: w } = new JSDOM(read('index.html'), {
    url: 'https://example.test/Fam-Bam/thailand/#home', runScripts: 'outside-only'
  });
  t.after(() => w.close());
  const errors = [];
  w.addEventListener('error', e => errors.push(e.message));
  w.scrollTo = w.Element.prototype.scrollIntoView = () => {};
  w.fetch = async url => {
    if (String(url).includes('data/trip.json')) return { ok: true, json: async () => data };
    throw Error('Offline test');
  };
  const $ = s => w.document.querySelector(s);
  const cards = () => [...w.document.querySelectorAll('.walkCard[data-id]')];
  const ids = () => cards().map(card => card.dataset.id);
  const go = async hash => {
    const changed = new Promise(resolve => w.addEventListener('hashchange', resolve, { once: true }));
    w.location.hash = hash;
    await changed;
  };
  const notes = { phuketHotel: 'Custom Phuket Hotel', bangkokHotel: 'My Bangkok Hotel' };
  w.localStorage.setItem('fbth:notes', JSON.stringify(notes));
  for (const script of ['core.js','planner.js','memories.js','app.js']) w.eval(read(script));
  await new Promise(resolve => setTimeout(resolve, 20));
  $('[data-act="city"][data-city="phuket"]').click();
  assert.ok($('#view a[href="#walk"]'));
  await go('#more');
  assert.ok($('#view a[href="#walk"]'));
  await go('#walk');
  const same = walks.filter(p => !p.foot.across);
  assert.ok(same.length && same.length < walks.length);
  for (const lang of ['ar','en']) {
    if (lang === 'en') $('#langBtn').click();
    assert.deepEqual(ids(), walks.map(p => p.id));
    for (const [i, card] of cards().entries()) {
      const p = walks[i], out = walkingLink(card, 'a.walkGo'), back = walkingLink(card, 'a.walkBack');
      assert.equal(out.get('origin'), coords(data.kalim), p.id);
      assert.equal(out.get('origin_place_id'), data.kalim.googleId, p.id);
      assert.equal(out.get('destination'), coords(p), p.id);
      assert.ok(!back.has('origin') && !back.has('origin_place_id'), p.id);
      assert.equal(back.get('destination'), coords(data.kalim), p.id);
      assert.equal(back.get('destination_place_id'), data.kalim.googleId, p.id);
      card.querySelector('[data-act="open"]').click();
      assert.ok(!$('#sheet').hidden);
      assert.equal($('#sheetTitle').textContent, p.name[lang]);
      $('#sheetClose').click();
    }
    $('[data-act="walkFilter"][data-kind="same"]').click();
    assert.deepEqual(ids(), same.map(p => p.id));
    $('[data-act="walkFilter"][data-kind="all"]').click();
    assert.deepEqual(ids(), walks.map(p => p.id));
  }
  await go('#trip');
  assert.equal($('#phuketHotel').value, notes.phuketHotel);
  assert.deepEqual(JSON.parse(w.localStorage.getItem('fbth:notes')), notes);
  assert.deepEqual(errors, []);
});
