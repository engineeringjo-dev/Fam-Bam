'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../planner.js');
const D = require('../data/trip.json');
const byId = Object.fromEntries(D.places.map(p => [p.id, p]));
const trip = D.meta.defaults;
const days = P.days(trip, D.days);
const ids = (day, edits) => P.items(day, edits, byId).map(x => x.id);
const range = (start, end) => ({ start, end });
const swapped = {
  bangkok: range('2027-01-02', '2027-01-05'),
  phuket: range('2027-01-09', '2027-01-15')
};

test('real, inclusive, non-overlapping dates with optional gaps and either city first', () => {
  assert.ok(P.validTrip(swapped));
  assert.ok(P.validTrip({ ...trip, phuket: range('2024-02-29', '2024-04-28') }));
  for (const phuket of [
    range('2024-02-29', '2024-04-29'), range('2026-02-29', '2026-03-01'),
    range('2026-12-21', '2026-12-28'), range('2026-12-21', '2026-12-20'), null
  ]) {
    assert.equal(P.validTrip({ ...trip, phuket }), false);
    assert.deepEqual(P.days({ ...trip, phuket }, D.days), []);
  }
});

test('template-only stops and titles follow calendar changes without mutating the source', () => {
  const moved = P.days(swapped, D.days);
  assert.equal(moved[0].city, 'bangkok');
  assert.ok(!ids(moved[3]).includes('nye-iconsiam-countdown'));
  assert.doesNotMatch(moved[3].template.title.en, /New Year/);
  assert.ok(!ids(moved[6]).includes('roti-chaofa')); // Monday
  assert.ok(!ids(moved[10]).includes('sunday-walking-street-lard-yai'));
  assert.doesNotMatch(moved[10].template.title.en, /Sunday/);
  assert.ok(ids(days[6]).includes('sunday-walking-street-lard-yai'));
  assert.ok(ids(days[10]).includes('nye-iconsiam-countdown'));
  assert.deepEqual(P.days(trip, D.days), days);
  const summer = P.days({ ...trip, phuket: range('2027-07-01', '2027-07-09') }, D.days);
  const island = summer.find(d => d.city === 'phuket' && d.index === 5);
  assert.ok(!ids(island).includes('similan-islands'));
  assert.deepEqual(P.groups(island), []);
  assert.deepEqual(ids(summer.at(-1)), []);
});

test('day trips are alternatives, including two independent choices in Bangkok', () => {
  const pick = (day, choices) => ids(day, { choices: { [day.date]: choices } });
  assert.deepEqual(ids(days[3]), ['james-bond-island-phang-nga-bay']);
  assert.deepEqual(pick(days[3], { bay: 1 }), ['samet-nangshe-viewpoint', 'bang-mud-floating-restaurant']);
  assert.deepEqual(ids(days[5]), ['racha-coral-islands', 'jungceylon']);
  assert.deepEqual(pick(days[5], { islands: 1 }), ['similan-islands']);
  assert.deepEqual(pick(days[9], { outing: 1, evening: 1 }), ['ayutthaya-day-trip', 'riverside-faraya-halal-cruise']);
  assert.deepEqual(pick(days[9], { outing: 3, evening: 0 }), ['damnoen-saduak-floating-market', 'maeklong-railway-market', 'jodd-fairs-ratchada']);
  const edits = { added: { [days[5].date]: ['similan-islands'] } };
  assert.equal(P.selected(days[5], edits, P.groups(days[5])[0]), 1);
  assert.deepEqual(ids(days[5], edits), ['similan-islands']);
});

test('personal stops stay ordered and unique, without reviving removed or other-city places', () => {
  const day = days[0], d = day.date;
  const edits = { hidden: { [d]: ['karon-viewpoint'] },
    added: { [d]: ['iconsiam', 'kata-beach', 'surin-beach', 'surin-beach', 'unknown'] },
    order: { [d]: ['surin-beach', 'karon-viewpoint', 'jungceylon'] } };
  assert.deepEqual(P.items(day, edits, byId), [
    { id: 'surin-beach', added: true }, { id: 'kata-beach', added: false }, { id: 'cappadocia-karon', added: false }
  ]);
});

test('migrate edits by city and day, including additions from a shortened stay', () => {
  const d = days[5].date;
  const edits = { choices: { [d]: { islands: 1 } }, done: { [d]: ['similan-islands'] },
    added: { [d]: ['karon-beach'], [days[6].date]: ['surin-beach'] } };
  const moved = P.days(swapped, D.days), migrated = P.remap(edits, days, moved);
  assert.deepEqual(migrated.choices[moved[9].date], { islands: 1 });
  assert.deepEqual(migrated.done[moved[9].date], ['similan-islands']);
  assert.deepEqual(P.remap(edits, days, moved.slice(0, 9)).added[moved[8].date], ['karon-beach', 'surin-beach']);
  assert.deepEqual(P.remap(undefined, days, moved).order, {});
  assert.deepEqual(edits.added[d], ['karon-beach']);
});

test('known calendar restrictions and individual time, city and shelter filters apply to recommendations', () => {
  const mon = '2026-12-21', sun = '2026-12-27';
  assert.equal(P.available(byId['safari-world'], mon), false);
  assert.equal(P.available(byId['chillva-market'], sun), false);
  assert.equal(P.available(byId['chatuchak-weekend-market'], mon), false);
  assert.equal(P.available({ openDays: [0, 6] }, mon), false);
  assert.equal(P.available({ openDays: [0, 6] }, sun), true);
  assert.equal(P.available({ tags: ['closed-sunday'] }, sun), false);
  assert.equal(P.available({ tags: ['closed-wednesday'] }, '2026-12-23'), false);
  assert.equal(P.available({ tags: ['closed-wednesday'] }, mon), true);
  const options = { city: 'phuket', date: sun, minutes: 120 };
  const rainy = P.suggest(D.places, { ...options, rain: true, exclude: ['jungceylon'] });
  assert.ok(rainy.length && rainy.length <= 6);
  assert.ok(rainy.every(p => p.city === 'phuket' && p.id !== 'jungceylon' && p.minutes <= 120 && P.covered(p)));
  const couples = P.suggest(D.places, { ...options, couples: true });
  assert.ok(couples.every(p => p.honeymoon));
  assert.equal(couples[0].id, 'sunday-walking-street-lard-yai');
  assert.deepEqual(P.suggest(D.places, { ...options, minutes: 10 }), []);
});
