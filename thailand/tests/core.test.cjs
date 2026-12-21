'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const C = require('../core.js');
const D = JSON.parse(fs.readFileSync(path.join(__dirname, '../data/trip.json'), 'utf8'));

test('prayer times are plausible for Bangkok and Phuket in late December', () => {
  const near = (h, hhmm, tol = 12) => { const [a, b] = hhmm.split(':').map(Number); return Math.abs(h * 60 - (a * 60 + b)) <= tol; };
  const b = C.prayerTimes('2026-12-21', 13.7563, 100.5018, 7);
  assert.ok(near(b.dhuhr, '12:17'), C.hhmm(b.dhuhr));
  assert.ok(near(b.maghrib, '17:56'), C.hhmm(b.maghrib));
  const p = C.prayerTimes('2026-12-21', 7.8804, 98.3923, 7);
  assert.ok(near(p.dhuhr, '12:25'), C.hhmm(p.dhuhr));
  for (const t of [b, p]) assert.ok(t.fajr < t.sunrise && t.sunrise < t.dhuhr && t.dhuhr < t.asr && t.asr < t.maghrib && t.maghrib < t.isha);
});

test('qibla from Thailand points west-north-west', () => {
  const q = C.qibla(13.7563, 100.5018);
  assert.ok(q > 280 && q < 295, String(q));
});

test('days follow settings and city order', () => {
  const s = { order: ['phuket', 'bangkok'], phuket: { start: '2026-12-21', end: '2026-12-27' }, bangkok: { start: '2026-12-28', end: '2026-12-31' } };
  const d = C.buildDays(s, D.days);
  assert.strictEqual(d.length, 11);
  assert.strictEqual(d[0].city, 'phuket');
  assert.strictEqual(d[10].date, '2026-12-31');
  assert.strictEqual(C.weekday('2026-12-27'), 0, '27 Dec 2026 is a Sunday (walking street day)');
  const swapped = C.buildDays({ ...s, order: ['bangkok', 'phuket'], bangkok: { start: '2026-12-21', end: '2026-12-24' }, phuket: { start: '2026-12-25', end: '2026-12-31' } }, D.days);
  assert.strictEqual(swapped[0].city, 'bangkok');
  assert.strictEqual(C.buildDays({ order: ['phuket'], phuket: { start: 'bad', end: '2026-12-27' } }, D.days).length, 0);
});

test('Thai date helper uses UTC+7', () => {
  assert.strictEqual(C.thaiToday(Date.UTC(2026, 11, 21, 18, 0)), '2026-12-22');
  assert.strictEqual(C.thaiToday(Date.UTC(2026, 11, 21, 16, 59)), '2026-12-21');
});

test('trip data is complete and safe', () => {
  const ids = new Set();
  for (const p of D.places) {
    assert.ok(!ids.has(p.id), 'duplicate ' + p.id); ids.add(p.id);
    assert.ok(['phuket', 'bangkok'].includes(p.city));
    assert.ok(p.name.ar && p.name.en && p.description.ar && p.description.en, p.id);
    assert.ok(C.safeUrl(p.source), 'source url ' + p.id);
    if (p.lat != null) assert.ok(Math.abs(p.lat - (p.city === 'phuket' ? 8 : 13.9)) < 2.5 && Math.abs(p.lng - 99.5) < 2.5, 'coords in Thailand ' + p.id);
    assert.ok(/[\u0600-\u06FF]/.test(p.name.ar), 'Arabic name ' + p.id);
  }
  for (const city of Object.keys(D.days)) for (const day of D.days[city]) for (const id of day.items) assert.ok(ids.has(id), id);
  for (const g of D.phrases) for (const ph of g.items) assert.ok(/[\u0E00-\u0E7F]/.test(ph.th), ph.en);
  assert.strictEqual(C.safeUrl('javascript:alert(1)'), null);
});
