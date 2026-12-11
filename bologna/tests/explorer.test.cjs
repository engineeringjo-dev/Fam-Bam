'use strict';
// Run: node --test bologna/tests/explorer.test.cjs
// Pure/offline checks only: no shared family data, messages or location writes.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const C = require('../explorer-core.js');
const places = require('../places.json').places;
const options = { city: 'bologna', weather: 'cold', mood: 'family', hours: 3, date: '2027-01-15' };

test('curated records have unique IDs, translated names, supported categories and safe sources', () => {
  assert.equal(new Set(places.map(p => p.id)).size, places.length);
  for (const p of places) {
    assert.ok(p.name.ar && p.name.en, p.id);
    assert.ok(p.description.ar && p.description.en, p.id);
    assert.ok(['bologna', 'rimini', 'modena'].includes(p.city), p.id);
    assert.ok(['shopping', 'taste', 'walk', 'kids', 'museum', 'gf'].includes(p.category), p.id);
    assert.ok(['indoor', 'covered', 'outdoor'].includes(p.environment), p.id);
    assert.ok(Number.isFinite(p.minutes) && p.minutes > 0, p.id);
    assert.ok(Number.isFinite(p.travelMinutes) && p.travelMinutes >= 0, p.id);
    assert.ok(C.safeURL(p.source).startsWith('https://'), p.id);
  }
});

function forecast(overrides = {}) {
  return { current: { temperature_2m: 18, weather_code: 0 }, daily: {
    time: ['2027-01-12', '2027-01-13', '2027-01-14'],
    temperature_2m_min: [12, 2, 5], temperature_2m_max: [20, 8, 15], weather_code: [0, 71, 1],
    ...overrides
  } };
}

test('weather uses the selected forecast date instead of current conditions or the first forecast day', () => {
  const data = forecast(); const before = JSON.stringify(data);
  assert.deepEqual(C.weatherForDate(data, '2027-01-13'), { date: '2027-01-13', mode: 'rain', min: 2, max: 8, code: 71 });
  assert.deepEqual(C.weatherForDate(data, '2027-01-12'), { date: '2027-01-12', mode: 'sun', min: 12, max: 20, code: 0 });
  assert.equal(JSON.stringify(data), before);
});

test('weather returns unavailable for dates outside the forecast horizon and invalid calendar dates', () => {
  for (const date of ['2027-01-11', '2027-01-28', '2027-02-30', '2027-1-13', '', undefined]) {
    assert.equal(C.weatherForDate(forecast(), date), null);
  }
});

test('weather rejects missing, mismatched and nonnumeric daily measurements', () => {
  for (const data of [null, {}, { daily: null }, { daily: {} }, { current: { temperature_2m: 18, weather_code: 0 } },
    forecast({ time: '2027-01-13' }), forecast({ temperature_2m_min: [] }), forecast({ temperature_2m_max: [20] }),
    forecast({ temperature_2m_min: [12, null, 5] }), forecast({ temperature_2m_max: [20, '8', 15] }),
    forecast({ temperature_2m_min: [12, 9, 5] }), forecast({ temperature_2m_max: [20, Infinity, 15] }),
    forecast({ weather_code: [0, NaN, 1] }), forecast({ weather_code: [0, null, 1] }),
    forecast({ weather_code: [0, -1, 1] }), forecast({ weather_code: [0, 100, 1] })]) {
    assert.equal(C.weatherForDate(data, '2027-01-13'), null);
  }
});

test('rain, snow and thunderstorms use the indoor planning mode even on a cold day', () => {
  for (const code of [51, 61, 67, 71, 77, 85, 95, 99]) {
    const data = forecast({ weather_code: [0, code, 1] });
    const weather = C.weatherForDate(data, '2027-01-13');
    assert.equal(weather.mode, 'rain', String(code));
    assert.ok(C.planCandidates(places, { ...options, date: weather.date, weather: weather.mode }).every(x => x.place.environment === 'indoor'));
  }
});

test('nonprecipitation days are cold below a 10 degree mean and sunny at the threshold', () => {
  assert.equal(C.weatherForDate(forecast({ weather_code: [0, 48, 1] }), '2027-01-13').mode, 'cold');
  assert.equal(C.weatherForDate(forecast(), '2027-01-14').mode, 'sun');
  assert.equal(C.weatherForDate(forecast({ temperature_2m_max: [20, 8, 14] }), '2027-01-14').mode, 'cold');
});

test('rain never suggests outdoor or open-sided covered places', () => {
  for (const city of ['bologna', 'rimini']) {
    const result = C.planCandidates(places, { ...options, city, weather: 'rain', hours: 6 });
    assert.ok(result.length);
    assert.ok(result.every(x => x.place.environment === 'indoor'));
  }
  assert.deepEqual(C.planCandidates(places, { ...options, weather: 'rain', mood: 'walk', hours: 6 }), []);
});

test('cold walks use covered routes and exclude open squares', () => {
  const result = C.planCandidates(places, { ...options, weather: 'cold', mood: 'walk' });
  assert.ok(result.length);
  assert.ok(result.every(x => x.place.environment === 'covered'));
});

test('available time includes return travel and the 20 minute break', () => {
  for (const hours of [2, 3, 6]) {
    const result = C.planCandidates(places, { ...options, hours, dayTrips: true });
    for (const candidate of result) {
      assert.equal(candidate.totalMinutes, candidate.place.minutes + candidate.place.travelMinutes * 2 + 20);
      assert.ok(candidate.totalMinutes <= hours * 60);
    }
  }
  assert.deepEqual(C.planCandidates(places.filter(p => p.id === 'ferrari'), { ...options, hours: 3, dayTrips: true }), []);
});

test('Modena day trips require explicit inclusion and enough time', () => {
  const ferrari = places.filter(p => p.id === 'ferrari');
  assert.deepEqual(C.planCandidates(ferrari, { ...options, hours: 6, dayTrips: false }), []);
  assert.equal(C.planCandidates(ferrari, { ...options, hours: 6, dayTrips: true })[0].place.id, 'ferrari');
  assert.deepEqual(C.planCandidates(ferrari, { ...options, city: 'rimini', hours: 6, dayTrips: true }), []);
});

test('known Monday and Sunday closures remove affected venues', () => {
  const mondayClosed = places.filter(p => ['capellini', 'poggi', 'fellini'].includes(p.id));
  for (const city of ['bologna', 'rimini']) {
    assert.deepEqual(C.planCandidates(mondayClosed, { ...options, city, hours: 6, date: '2027-01-18' }), []);
  }
  assert.deepEqual(C.planCandidates(places.filter(p => p.id === 'ginofabbri'), { ...options, hours: 6, date: '2027-01-17' }), []);
  assert.equal(C.planCandidates(mondayClosed, { ...options, hours: 6, date: '2027-01-19' }).length, 2);
});

test('GF filter admits only stated dedicated kitchens or documented options', () => {
  const result = C.planCandidates(places, { ...options, gf: true, hours: 6 });
  assert.ok(result.length);
  assert.ok(result.every(x => ['dedicated', 'options'].includes(x.place.gf)));
  const discovery = C.filterPlaces(places, { gf: true });
  assert.ok(discovery.length);
  assert.ok(discovery.every(x => ['dedicated', 'options'].includes(x.gf)));
});

function gfPlace(id, overrides = {}) {
  return {
    id, city: 'bologna', category: 'taste', gf: 'options', environment: 'indoor',
    name: { ar: id, en: id }, description: { ar: '', en: '' }, address: '', tags: [],
    family: true, minutes: 45, travelMinutes: 10,
    gfEvidence: { preparation: 'options', meals: ['meal'] },
    ...overrides
  };
}
const gfIds = records => records.map(p => p.id).sort();

test('GF discovery includes mixed restaurants outside the GF category, without admitting unknown or unavailable venues', () => {
  const sample = [
    gfPlace('dedicated', { category: 'gf', gf: 'dedicated', gfEvidence: { preparation: 'dedicated', meals: ['pizza'] } }),
    gfPlace('mixed-pizza', { gfEvidence: { preparation: 'separate', meals: ['pizza', 'dessert'] } }),
    gfPlace('guest-reports', { gfEvidence: { preparation: 'community', meals: ['meal'] } }),
    gfPlace('category-is-not-evidence', { category: 'gf', gf: 'unknown' }),
    gfPlace('unavailable', { unavailable: true }),
    gfPlace('unverified', { gf: 'unknown' })
  ];
  const expected = ['dedicated', 'guest-reports', 'mixed-pizza'];
  assert.deepEqual(gfIds(C.filterPlaces(sample, { category: 'gf' })), expected);
  assert.deepEqual(gfIds(C.filterPlaces(sample, { category: 'all', gf: true })), expected);
});

test('preparation and meal filters distinguish dedicated premises, published separation and community reports', () => {
  const sample = [
    gfPlace('dedicated', { gf: 'dedicated', gfEvidence: { preparation: 'dedicated', meals: ['breakfast', 'dessert'] } }),
    gfPlace('separate', { gfEvidence: { preparation: 'separate', meals: ['pizza', 'dessert'] } }),
    gfPlace('options'),
    gfPlace('community', { gfEvidence: { preparation: 'community', meals: ['pizza'] } })
  ];
  for (const preparation of ['dedicated', 'separate', 'options', 'community']) {
    assert.deepEqual(gfIds(C.filterPlaces(sample, { category: 'gf', gfPreparation: preparation })), [preparation]);
  }
  assert.deepEqual(gfIds(C.filterPlaces(sample, { category: 'gf', gfMeal: 'pizza' })), ['community', 'separate']);
  assert.deepEqual(gfIds(C.filterPlaces(sample, { category: 'gf', gfPreparation: 'separate', gfMeal: 'breakfast' })), []);
  assert.deepEqual(gfIds(C.filterPlaces(sample, { gf: true, gfPreparation: 'separate', gfMeal: 'dessert' })), ['separate']);
  const planned = C.planCandidates(sample, { ...options, gf: true, hours: 6 }).map(x => x.place.id);
  assert.ok(planned.includes('dedicated') && planned.includes('separate'));
  assert.ok(!planned.includes('community'), 'Guest reports can be explored, but must not be silently auto-planned as a confirmed GF meal');
});

test('nearby GF discovery uses the apartment and fair entrances, with independent 1.5 km and 2.5 km radii', () => {
  // Fixed geographical points straddle each radius by about 20 metres. These do
  // not use distance() to construct expectations, so an incorrect anchor/radius fails.
  const sample = [
    gfPlace('at-apartment', { lat: 44.4951057, lng: 11.3511719 }),
    gfPlace('at-fair', { lat: 44.5112667, lng: 11.3637689 }),
    gfPlace('apartment-inside', { lat: 44.50850, lng: 11.3511719 }),
    gfPlace('apartment-outside', { lat: 44.50870, lng: 11.3511719 }),
    gfPlace('fair-inside', { lat: 44.53360, lng: 11.3637689 }),
    gfPlace('fair-outside', { lat: 44.53385, lng: 11.3637689 })
  ];
  assert.deepEqual(C.anchors.apartment, { lat: 44.4951057, lng: 11.3511719 });
  assert.deepEqual(C.anchors.fair, { lat: 44.5112667, lng: 11.3637689 });
  assert.deepEqual(gfIds(C.filterPlaces(sample, { category: 'gf', gfArea: 'apartment' })), ['apartment-inside', 'at-apartment']);
  assert.deepEqual(gfIds(C.filterPlaces(sample, { category: 'gf', gfArea: 'fair' })), ['apartment-inside', 'apartment-outside', 'at-apartment', 'at-fair', 'fair-inside']);
});

test('places without numeric coordinates remain discoverable but are excluded from nearby GF results', () => {
  const sample = [
    gfPlace('null', { lat: null, lng: null }),
    gfPlace('missing'),
    gfPlace('partial', { lat: 44.4951057, lng: null }),
    gfPlace('string', { lat: '44.4951057', lng: '11.3511719' }),
    gfPlace('invalid', { lat: NaN, lng: Infinity })
  ];
  assert.equal(C.filterPlaces(sample, { category: 'gf', gfArea: 'all' }).length, sample.length);
  for (const area of ['apartment', 'fair']) {
    assert.deepEqual(C.filterPlaces(sample, { category: 'gf', gfArea: area }), []);
  }
});

test('canonical GF evidence preserves the researched dedicated/mixed/community distinctions', () => {
  const find = id => { const p = places.find(p => p.id === id); assert.ok(p, id + ' missing from catalogue'); return p; };
  const dedicated = find('vecchiomercato');
  const mixed = find('papeo');
  const community = find('veliero');
  assert.equal(dedicated.gf, 'dedicated');
  assert.equal(dedicated.gfEvidence.preparation, 'dedicated');
  assert.equal(mixed.gf, 'options', 'A separate oven/prep area does not make the whole restaurant dedicated');
  assert.equal(mixed.gfEvidence.preparation, 'separate');
  assert.equal(community.gfEvidence.preparation, 'community', 'Historical guest reports must not be promoted to a documented separate oven');
  assert.ok(C.filterPlaces(places, { category: 'gf' }).some(p => p.id === mixed.id));
  for (const p of places.filter(p => C.hasGF(p))) {
    const evidence = p.gfEvidence;
    assert.ok(evidence, p.id + ' missing GF evidence');
    assert.ok(['dedicated', 'separate', 'options', 'community'].includes(evidence.preparation), p.id);
    assert.ok(evidence.process?.ar && evidence.process?.en, p.id + ' missing bilingual process');
    assert.ok(evidence.food?.ar && evidence.food?.en, p.id + ' missing food evidence');
    assert.ok(evidence.aic?.ar && evidence.aic?.en, p.id + ' missing AIC qualification');
    assert.ok(evidence.sources?.length, p.id + ' missing sources');
    assert.ok(evidence.sources.every(source => C.safeURL(source.url)), p.id + ' has an unsafe source URL');
  }
});

test('mood and saved-only discovery filters preserve their semantics', () => {
  const kids = C.planCandidates(places, { ...options, mood: 'kids' });
  assert.ok(kids.length);
  assert.ok(kids.every(x => ['kids', 'museum'].includes(x.place.category) && x.place.family));
  assert.deepEqual(C.filterPlaces(places, { saved: true }, ['majanishop']).map(p => p.id), ['majanishop']);
  const halal = C.filterPlaces(places, { halal: true });
  assert.ok(halal.every(p => p.halal === 'confirmed'));
});

test('search supports case and Arabic diacritics without changing the catalogue', () => {
  const before = places.map(p => p.id);
  assert.ok(C.filterPlaces(places, { query: 'MAJANI' }).some(p => p.id === 'majanishop'));
  assert.equal(C.normalize('أَجْبَان'), C.normalize('اجبان'));
  C.planCandidates(places, options);
  assert.deepEqual(places.map(p => p.id), before);
});

test('distance handles missing coordinates and URL guard rejects executable schemes', () => {
  assert.equal(C.distance({ lat: 44, lng: 11 }, {}), null);
  assert.equal(C.distance({ lat: 44, lng: 11 }, { lat: 44, lng: 11 }), 0);
  assert.equal(C.safeURL('javascript:alert(1)'), '');
  assert.equal(C.safeURL('data:text/html,<script>bad</script>'), '');
  assert.equal(C.safeURL('https://example.com/visit'), 'https://example.com/visit');
});

test('import state removes malformed values and impossible calendar dates', () => {
  const cleaned = C.safeLocalState({ language: 'xx', favorites: ['a', 'a', null, 3], plans: [{ id: 'bad', date: '2027-02-30' }, { id: 'valid', date: '2027-01-15', done: true }], budget: Infinity, rate: -1 });
  assert.equal(cleaned.language, 'ar');
  assert.deepEqual(cleaned.favorites, ['a']);
  assert.deepEqual(cleaned.plans.map(p => p.id), ['valid']);
  assert.equal(cleaned.budget, null);
  assert.equal(cleaned.rate, null);
});

function companionHarness() {
  const storage = new Map(); const notices = [];
  const sandbox = { window: { addEventListener() {} }, document: { addEventListener() {}, getElementById() { return null; } },
    localStorage: { getItem: key => storage.get(key) || null, setItem: (key, value) => storage.set(key, value) },
    TextEncoder, Date, Math, Map, Blob, Uint8Array, crypto: require('node:crypto').webcrypto, atob, URL, setTimeout };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../companion.js'), 'utf8'), sandbox);
  const api = sandbox.window.FamBamCompanion;
  api.init({ t: (ar, en) => en, notify: text => notices.push(text), places: () => [] });
  return { api, storage, notices };
}

test('calendar exports Rome/UTC/all-day events with escaped text, safe Unicode folding and real alarms', () => {
  const { api } = companionHarness();
  const event = { id: 'test-calendar', title: 'ورشة الجيلاتو '.repeat(30) + '\nEND:VEVENT', location: 'Bologna, Italy; test', start: '2027-01-12T18:00', end: '2027-01-12T19:00', timezone: 'Europe/Rome', reminder: 60 };
  const text = api.calendarText([event]); const unfolded = text.replace(/\r\n /g, '');
  assert.ok(text.includes('DTSTART;TZID=Europe/Rome:20270112T180000'));
  assert.ok(text.includes('TRIGGER:-PT60M'));
  assert.ok(text.includes('BEGIN:VTIMEZONE'));
  assert.ok(text.split('\r\n').every(line => Buffer.byteLength(line) <= 75));
  assert.equal(unfolded.split('\r\n').filter(line => line === 'END:VEVENT').length, 1);
  assert.ok(unfolded.includes('\\nEND:VEVENT'));
  assert.ok(unfolded.includes('LOCATION:Bologna\\, Italy\\; test'));
  const utc = api.calendarText([{ ...event, timezone: 'UTC', reminder: 0 }]);
  assert.ok(utc.includes('DTSTART:20270112T180000Z'));
  assert.ok(!utc.includes('BEGIN:VALARM'));
  const allDay = api.calendarText([{ ...event, allDay: true, start: '2027-01-13', end: '2027-01-15' }]);
  assert.ok(allDay.includes('DTEND;VALUE=DATE:20270115'));
});

test('companion backup merges without clearing records and validates before writing', async () => {
  const { api, storage } = companionHarness();
  const event = { id: 'a', title: 'Workshop', start: '2027-01-12T18:00', end: '2027-01-12T19:00', timezone: 'Europe/Rome' };
  await api.importData({ version: 1, almond: [{ id: 'n1', name: 'Cornetto' }], bookings: [event], journal: [] });
  await api.importData({ version: 1, almond: [{ id: 'n2', name: 'Chocolate' }], bookings: [{ ...event, id: 'b' }], journal: [] });
  assert.equal(JSON.parse(storage.get('fambam_v2_almond')).length, 2);
  assert.equal(JSON.parse(storage.get('fambam_v2_bookings')).length, 2);
  const before = storage.get('fambam_v2_almond');
  await assert.rejects(api.importData({ version: 1, almond: [{ id: 'n3', name: 'Do not import' }], bookings: [{ ...event, end: '2027-01-12T17:00' }], journal: [] }));
  assert.equal(storage.get('fambam_v2_almond'), before);
  const exported = await api.exportData();
  assert.equal(exported.journalAvailable, false);
  assert.equal(exported.almond.length, 2);
});
