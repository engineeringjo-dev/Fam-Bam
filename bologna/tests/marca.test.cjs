'use strict';
// Run with Node's built-in test runner: node --test bologna/tests/marca.test.cjs
// This suite reads local catalogue data only. It never contacts exhibitors or a backend.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const core = require('../marca-core.js');
const catalogue = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'marca-exhibitors.json'), 'utf8'));
const companies = catalogue.companies;
const ids = list => list.map(company => company.id);
const fixtures = [
  { id: 'first', name: 'First Company', aliases: ['Caffè Specialty'], businesses: ['almond', 'evora'], categories: ['coffee', 'beverages'], priority: 'A', rank: 1, curated: true, catalogue: { hall: '30', stand: 'A11' }, fit: { ar: 'قهوة أردنية', en: 'Coffee supply' } },
  { id: 'second', name: 'Second Company', aliases: [], businesses: ['almond'], categories: ['coffee'], priority: 'B', rank: 2, curated: true, catalogue: { hall: '29', stand: 'C2' } },
  { id: 'third', name: 'Third Company', aliases: [], businesses: ['building'], categories: ['sitecare'], priority: 'A', rank: 3, curated: false, catalogue: { hall: null, stand: null } },
  { id: 'fourth', name: 'Fourth Company', aliases: [], businesses: ['evora'], categories: ['coffee'], priority: 'C', curated: false, catalogue: {} }
];

test('search normalises accents and Arabic spelling without changing stored names', () => {
  assert.deepEqual(ids(core.filterCompanies(fixtures, { query: 'CAFFE' })), ['first']);
  assert.deepEqual(ids(core.filterCompanies(fixtures, { query: 'أُرْدُنِيّة' })), ['first']);
  assert.deepEqual(ids(core.filterCompanies(fixtures, { query: 'A11' })), ['first']);
  assert.equal(fixtures[0].aliases[0], 'Caffè Specialty');
});

test('business, category, scope, priority, day and search are simultaneous filters', () => {
  const records = core.safeRecords({ first: { saved: true, day: '2027-01-13' }, second: { saved: true, day: '2027-01-14' } });
  const filters = { business: 'almond', category: 'coffee', scope: 'saved', priority: 'A', day: '2027-01-13', query: 'specialty' };
  assert.deepEqual(ids(core.filterCompanies(fixtures, filters, records)), ['first']);
  assert.deepEqual(ids(core.filterCompanies(fixtures, { ...filters, day: '2027-01-14' }, records)), []);
  assert.deepEqual(ids(core.filterCompanies(fixtures, { ...filters, business: 'building' }, records)), []);
  assert.deepEqual(ids(core.filterCompanies(fixtures, { ...filters, category: 'sitecare' }, records)), []);
});

test('saved, visited and follow-up are distinct states', () => {
  const records = core.safeRecords({
    first: { saved: true, status: 'new' },
    second: { saved: false, status: 'visited' },
    third: { saved: true, status: 'followup' }
  });
  assert.deepEqual(ids(core.filterCompanies(fixtures, { scope: 'saved' }, records)), ['first', 'third']);
  assert.deepEqual(ids(core.filterCompanies(fixtures, { scope: 'visited' }, records)), ['second']);
  assert.deepEqual(ids(core.filterCompanies(fixtures, { scope: 'followup' }, records)), ['third']);
  assert.deepEqual(ids(core.filterCompanies(fixtures, { scope: 'selected' }, records)), ['first', 'second']);
  assert.equal(core.filterCompanies(fixtures, { scope: 'all' }, records).length, 4);
});

test('hall sorting is numeric, puts unknown halls last and never mutates the catalogue', () => {
  const list = [
    { id: 'unknown', name: 'A Unknown', priority: 'A', catalogue: {} },
    { id: 'hall30', name: 'Hall Thirty', priority: 'C', catalogue: { hall: '30' } },
    { id: 'hall9', name: 'Hall Nine', priority: 'B', catalogue: { hall: '9' } },
    { id: 'bad', name: 'Z Invalid', priority: 'C', catalogue: { hall: 'pending' } }
  ];
  const before = JSON.stringify(list);
  assert.deepEqual(ids(core.filterCompanies(list, { sort: 'hall' })), ['hall9', 'hall30', 'unknown', 'bad']);
  assert.equal(JSON.stringify(list), before);
});

test('malformed meeting records are rejected or bounded without coercing booleans', () => {
  for (const value of [null, false, 3, 'notes', []]) assert.equal(core.record(value), null);
  const clean = core.record({ saved: 'true', status: 'booked', day: '2027-01-15', notes: 'n'.repeat(7000), contact: 'c'.repeat(700), next: 'x'.repeat(1700), updatedAt: Infinity, extra: 'drop me' });
  assert.equal(clean.saved, false);
  assert.equal(clean.status, 'new');
  assert.equal(clean.day, '');
  assert.equal(clean.updatedAt, 0);
  assert.equal(clean.notes.length, 6000);
  assert.equal(clean.contact.length, 500);
  assert.equal(clean.next.length, 1500);
  assert.ok(!Object.hasOwn(clean, 'extra'));
  assert.equal(core.record({ notes: 42, contact: {}, next: false }).notes, '');
});

test('record maps reject invalid identifiers and do not inherit object properties', () => {
  const input = JSON.parse('{"bib":{"saved":true},"bad/id":{"saved":true},"BAD":{"saved":true},"__proto__":{"polluted":true},"broken":null}');
  const clean = core.safeRecords(input);
  assert.equal(Object.getPrototypeOf(clean), null);
  assert.deepEqual(Object.keys(clean), ['bib']);
  assert.equal({}.polluted, undefined);
  assert.deepEqual(Object.keys(core.safeRecords([])), []);
  assert.deepEqual(Object.keys(core.safeRecords(null)), []);
});

test('imports keep local-only records and reject older or tied changes', () => {
  const current = {
    bib: { saved: true, status: 'visited', notes: 'Keep this meeting', updatedAt: 20 },
    'future-company': { notes: 'Not yet in the public catalogue', updatedAt: 3 }
  };
  const incoming = {
    bib: { saved: false, notes: 'Older backup', updatedAt: 10 },
    'new-company': { saved: true, notes: 'Imported lead', updatedAt: 5 }
  };
  const merged = core.mergeRecords(current, incoming);
  assert.equal(merged.bib.notes, 'Keep this meeting');
  assert.equal(merged['future-company'].notes, 'Not yet in the public catalogue');
  assert.equal(merged['new-company'].notes, 'Imported lead');
  assert.equal(core.mergeRecords(current, { bib: { notes: 'Tie', updatedAt: 20 } }).bib.notes, 'Keep this meeting');
  assert.equal(current.bib.notes, 'Keep this meeting');
  assert.equal(incoming.bib.notes, 'Older backup');
});

test('newer partial imports preserve omitted or malformed fields', () => {
  const current = { bib: { saved: true, status: 'followup', day: '2027-01-13', notes: 'Pricing promised', contact: 'Exhibitor contact', next: 'Request samples', updatedAt: 20 } };
  const merged = core.mergeRecords(current, { bib: { status: 'visited', day: 'not-a-date', saved: 'yes', contact: null, updatedAt: 21 } });
  assert.equal(merged.bib.status, 'visited');
  assert.equal(merged.bib.updatedAt, 21);
  assert.equal(merged.bib.saved, true);
  assert.equal(merged.bib.day, '2027-01-13');
  assert.equal(merged.bib.notes, 'Pricing promised');
  assert.equal(merged.bib.contact, 'Exhibitor contact');
  assert.equal(merged.bib.next, 'Request samples');
});

test('explicit newer empty values clear fields intentionally', () => {
  const current = { bib: { saved: true, status: 'visited', day: '2027-01-13', notes: 'Old', contact: 'Old', next: 'Old', updatedAt: 20 } };
  const cleared = core.mergeRecords(current, { bib: { saved: false, status: 'new', day: '', notes: '', contact: '', next: '', updatedAt: 21 } }).bib;
  assert.deepEqual(cleared, { saved: false, status: 'new', day: '', notes: '', contact: '', next: '', updatedAt: 21 });
});

test('external source URLs require HTTPS', () => {
  assert.equal(core.safeURL('javascript:alert(1)'), '');
  assert.equal(core.safeURL('data:text/html,example'), '');
  assert.equal(core.safeURL('http://example.test'), '');
  assert.equal(core.safeURL('https://example.test/source'), 'https://example.test/source');
});

test('catalogue identities are unique and a company keeps all supplied categories', () => {
  assert.ok(Array.isArray(companies) && companies.length > 250, 'The complete supplied list must remain searchable');
  assert.equal(new Set(ids(companies)).size, companies.length, 'Duplicate company IDs');
  const names = companies.map(company => core.norm(company.name).replace(/[^a-z0-9\u0600-\u06ff]/g, ''));
  assert.equal(new Set(names).size, companies.length, 'Duplicate company names');
  const gandola = companies.filter(company => company.id === 'a-gandola');
  assert.equal(gandola.length, 1, 'Multi-category company must have one identity');
  for (const category of ['chocolate', 'bakery', 'spreads']) {
    assert.ok(gandola[0].categories.includes(category));
    assert.equal(core.filterCompanies(companies, { category, query: 'Gandola' }).filter(company => company.id === 'a-gandola').length, 1);
  }
  const knownCategories = new Set(catalogue.categories.map(category => category.id));
  for (const company of companies) {
    assert.ok(core.validId(company.id), 'Invalid ID: ' + company.id);
    assert.equal(new Set(company.categories).size, company.categories.length, 'Duplicate categories: ' + company.id);
    assert.ok(company.categories.every(category => knownCategories.has(category)), 'Unknown category: ' + company.id);
  }
});

test('Corman hygiene is excluded from Almond and Evora ingredient sourcing', () => {
  const corman = companies.find(company => company.id === 'corman');
  assert.ok(corman, 'Keep the identity correction visible in the full catalogue');
  assert.ok(corman.categories.includes('feminine'));
  assert.ok(!corman.categories.includes('dairy'));
  for (const business of ['almond', 'evora']) assert.ok(!core.filterCompanies(companies, { business, query: 'Corman' }).some(company => company.id === 'corman'));
  assert.match(corman.fit.en, /not.*butter/i);
});

test('BIB is a direct tools/plumbing lead while cleaning companies remain adjacent', () => {
  const bib = companies.find(company => company.id === 'bib');
  assert.ok(bib?.businesses.includes('building'), 'BIB must appear for Amman Building Materials');
  assert.equal(bib.buildingFit, 'direct');
  assert.ok(bib.categories.includes('diy'));
  assert.ok(bib.categories.includes('plumbing'));
  const direct = core.filterCompanies(companies, { business: 'building', category: 'plumbing' });
  assert.ok(direct.some(company => company.id === 'bib'));
  for (const id of ['italchimica', 'chimiclean', 'rubino-chem', 'mafra-group']) {
    const company = companies.find(item => item.id === id);
    assert.ok(company, 'Missing researched cleaning company: ' + id);
    assert.equal(company.buildingFit, 'adjacent', id + ' must remain an adjacent opportunity');
    assert.ok(!company.categories.includes('plumbing'), id + ' must not be promoted to a plumbing supplier');
    assert.ok(company.categories.includes('sitecare') || company.categories.includes('cleaning'), id + ' must retain its actual cleaning scope');
  }
});

test('stand claims cite current catalogue evidence rather than the generic directory', () => {
  let checked = 0;
  for (const company of companies) {
    if (!company.catalogue?.hall && !company.catalogue?.stand) continue;
    checked++;
    assert.equal(company.catalogue.status, 'verified', company.id + ' has a stand without verification');
    assert.ok(company.catalogue.checkedOn, company.id + ' lacks a verification date');
    const url = new URL(company.catalogue.url);
    assert.equal(url.hostname, 'www.marcabybolognafiere.com', company.id + ' stand source must be the fair');
    const profile = /\/(?:exhibitor-catalogue-2027\/exhibitors-info|catalogo-espositori-2027\/dettaglio-espositore)\//.test(url.pathname)
      && /^\d+$/.test(url.searchParams.get('idanagrafica') || '');
    const filteredListing = url.pathname.endsWith('/exhibitor-catalogue-2027/11384.html')
      && /^[A-Z]\d{4}$/.test(url.searchParams.get('prodotto_url') || '');
    assert.ok(profile || filteredListing, company.id + ' stand source must be a current profile or captured filtered listing');
    assert.ok(company.sources.some(source => source.kind === 'catalogue' && source.url === company.catalogue.url), company.id + ' stand evidence must be accessible from its source panel');
  }
  assert.ok(checked > 5, 'The researched shortlist should include verified company locations');
});

test('announced attendance and provisional participation remain distinct from a catalogue match', () => {
  const tetra = companies.find(company => company.id === 'tetra-pak');
  assert.equal(tetra.catalogue.status, 'announced');
  assert.ok(tetra.sources.some(source => source.kind === 'announcement' && source.url.includes('Marca-2027')));
  assert.equal(tetra.catalogue.hall, null, 'Do not copy an earlier Tetra Pak hall');
  assert.equal(tetra.catalogue.stand, null, 'Do not copy an earlier Tetra Pak stand');
  const hotForm = companies.find(company => company.id === 'hot-form');
  assert.equal(hotForm.catalogue.status, 'reported');
  assert.equal(hotForm.catalogue.hall, null);
  assert.equal(hotForm.catalogue.stand, null);
});

test('a combined halal/kosher category never becomes a blanket halal certificate', () => {
  const group = companies.filter(company => company.categories.includes('halal-kosher'));
  assert.ok(group.length > 0);
  for (const company of group) {
    assert.ok(!company.halalCertified && !company.halalCertificate, company.id + ' must not infer certification from membership');
    assert.ok(company.caution?.ar && company.caution?.en, company.id + ' needs the shared-category caveat');
    assert.match(company.caution.en, /halal/i, company.id + ' English caveat must preserve the halal distinction');
    assert.match(company.caution.en, /certificate|certif|SKU|product/i, company.id + ' must explain the product-level limit');
  }
});

test('the visit schedule is ranked once per company and links only to known directory entries', () => {
  const schedule = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'marca-visit-schedule.json'), 'utf8'));
  assert.equal(schedule.version, 1);
  const items = schedule.groups.flatMap(group => group.items);
  const group9 = new Set(schedule.groups.find(group => group.id === 'group-9').items);
  assert.equal(new Set(items.map(item => item.key)).size, items.length, 'Duplicate visit keys');
  const ranks = items.map(item => item.rank);
  assert.deepEqual(ranks, Array.from({ length: items.length }, (_, index) => index + 1), 'Ranks run from most to least useful without gaps');
  const known = new Set(ids(companies));
  for (const item of items) {
    assert.ok(item.name && item.hall && item.stand && item.what, item.name + ' needs a visit form');
    if (group9.has(item)) assert.ok(item.halal, item.name + ' needs a halal line'); else assert.ok(item.see, item.name + ' needs what to look at');
    assert.ok(core.validId(item.key), item.name + ' needs a key for the private replies');
    if (item.halal) assert.ok(core.halal(item.halal)?.text, item.name + ' has a malformed halal line');
    if (item.companyId) assert.ok(known.has(item.companyId), item.companyId + ' must exist in the directory');
    assert.ok(core.safeURL(item.catalogueURL).startsWith('https://www.marcabybolognafiere.com/'), item.name + ' links to its catalogue page');
  }
  for (const group of schedule.groups) assert.ok(core.validId(group.id));
});

test('the public site carries no quoted prices, contact addresses or price targets', () => {
  for (const file of ['marca-visit-schedule.json', 'marca.js']) {
    const source = fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
    assert.doesNotMatch(source, /[\w.+-]+@[\w-]+\.[a-z]{2,}/i, file + ' must not hold e-mail addresses');
    assert.doesNotMatch(source, /€|\bEUR\b|دينار/, file + ' must not hold prices or target prices');
  }
  const schedule = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'marca-visit-schedule.json'), 'utf8'));
  for (const item of schedule.groups.flatMap(group => group.items)) for (const key of ['contact', 'contacts', 'price', 'offer', 'minimum']) assert.ok(!(key in item), item.name + ' must not publish ' + key);
  const shipped = fs.readdirSync(path.join(__dirname, '..')).filter(name => /repl(y|ies)/i.test(name));
  assert.deepEqual(shipped, [], 'The private replies file must never be committed');
});

test('a private replies file is cleaned, bounded and rejected when it is something else', () => {
  for (const value of [null, [], {}, { type: 'fambam-marca-replies', version: 2, companies: [{ key: 'a', name: 'A' }] }, { type: 'fambam-marca-replies', version: 1, companies: [] }, { version: 1, records: {} }]) assert.equal(core.safeReplies(value), null);
  const clean = core.safeReplies({
    type: 'fambam-marca-replies', version: 1, updated: '2026-12-23', extra: 'drop',
    notes: ['A note', 4, ''],
    meetings: [{ date: '2027-01-13', time: '15:20', company: 'Second', key: 'second' }, { date: '2027-01-13', time: '09:05', company: 'First', key: 'bad/id' }, { date: '2027-01-15', time: '10:00', company: 'Wrong day' }, { date: '2027-01-14', time: '25:00', company: 'Wrong time' }],
    companies: [
      { key: 'first', name: 'First', state: 'invented', contacts: [{ name: 'Sample Person', role: 'Export' }, { role: 'No name' }], offer: ['x'.repeat(900), 7], price: { status: 'quoted', lines: ['Sample price'] }, ask: ['Question'], secret: true },
      { key: 'first', name: 'Duplicate' }, { key: 'bad/id', name: 'Bad' }, { key: 'no-name' }, { key: 'second', name: 'Second', price: 'free' }
    ]
  });
  assert.deepEqual(clean.companies.map(company => company.key), ['first', 'second']);
  assert.deepEqual(clean.meetings.map(meeting => [meeting.time, meeting.key]), [['09:05', ''], ['15:20', 'second']]);
  assert.deepEqual(clean.notes, ['A note']);
  const [first, second] = clean.companies;
  assert.equal(first.state, 'replied');
  assert.equal(first.contacts.length, 1);
  assert.equal(first.offer.length, 1);
  assert.equal(first.offer[0].length, 600);
  assert.ok(!('secret' in first) && !('extra' in clean));
  assert.deepEqual(second.price, { status: 'none', lines: [] });
  assert.deepEqual(core.safeReplies(JSON.parse(JSON.stringify(clean))), clean, 'Saving and reading back changes nothing');
});

test('MARCA blocks stay visible although the page shell hides bare sections', () => {
  const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
  assert.match(read('index.html'), /section\{display:none/, 'Update this guard if the shell stops hiding sections');
  assert.match(read('marca.js'), /<section class="marca-schedule"/);
  assert.match(read('marca.css'), /\.fb-marca section\{display:block\}/);
});
