'use strict';
/* Optional integration smoke test; no browser automation or live backend writes.
   NODE_PATH=/path/to/node_modules node bologna/tests/dom-smoke.cjs
   JSDOM is the only optional dependency; see README.md. */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
let JSDOM, VirtualConsole;
try { ({ JSDOM, VirtualConsole } = require('jsdom')); }
catch (_) { console.error('JSDOM is optional. Install it separately and set NODE_PATH; see README.md.'); process.exit(1); }

const root = path.resolve(__dirname, '..');
const sessions = [];
const settle = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds));
const weatherFixture = {
  current: { time: '2027-01-14T12:00', temperature_2m: 24, weather_code: 0 },
  daily: {
    time: ['2027-01-14', '2027-01-15', '2027-01-16'],
    temperature_2m_min: [16, 1, 11], temperature_2m_max: [22, 6, 17], weather_code: [0, 71, 1]
  }
};

async function start(hash = '', stored = {}) {
  const errors = [], warnings = [], requests = [];
  const virtualConsole = new VirtualConsole();
  virtualConsole.on('jsdomError', error => {
    // These capabilities are outside this DOM test, and do not exist in JSDOM.
    if (!/Not implemented: (HTMLCanvasElement|HTMLMediaElement)/.test(error.message)) warnings.push(error.message);
  });
  const dom = new JSDOM(fs.readFileSync(path.join(root, 'index.html'), 'utf8'), {
    url: 'https://fambam.test/bologna/' + hash,
    runScripts: 'outside-only',
    pretendToBeVisual: true,
    virtualConsole
  });
  sessions.push(dom);
  const window = dom.window;
  const document = window.document;
  window.addEventListener('error', event => errors.push(event.error?.stack || event.message));
  window.scrollTo = () => {};
  window.HTMLElement.prototype.scrollTo = () => {};
  window.HTMLElement.prototype.scrollIntoView = () => {};
  window.matchMedia = () => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} });
  window.CSS = { escape: value => String(value).replace(/[^a-zA-Z0-9_-]/g, char => '\\' + char) };
  window.HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  window.HTMLDialogElement.prototype.close = function () { this.open = false; };
  window.HTMLMediaElement.prototype.play = () => Promise.resolve();
  window.HTMLMediaElement.prototype.pause = () => {};
  window.URL.createObjectURL = () => 'blob:offline-test';
  window.URL.revokeObjectURL = () => {};
  window.confirm = () => true;
  window.TextEncoder = TextEncoder;
  window.TextDecoder = TextDecoder;
  window.fetch = async url => {
    const request = String(url); requests.push(request);
    const localRequest = request.split('?')[0];
    if (['places.json', 'assets/credits.json', 'shopping-notes.json', 'marca-exhibitors.json', 'marca-visit-schedule.json'].includes(localRequest)) {
      const contents = fs.readFileSync(path.join(root, localRequest), 'utf8');
      return { ok: true, json: async () => JSON.parse(contents), text: async () => contents };
    }
    // This response is generated locally; no actual weather or other network call is made.
    if (request.startsWith('https://api.open-meteo.com/v1/forecast?')) {
      return { ok: true, json: async () => JSON.parse(JSON.stringify(weatherFixture)) };
    }
    throw new Error('Network disabled for smoke QA');
  };
  for (const [key, value] of Object.entries(stored)) window.localStorage.setItem(key, value);

  const context = dom.getInternalVMContext();
  // Outside-only mode does not execute document scripts or fetch image resources.
  // Load Leaflet deliberately, but never initialize the backend client.
  vm.runInContext(fs.readFileSync(path.join(root, 'vendor/leaflet.js'), 'utf8'), context, { filename: 'leaflet.js' });
  const legacy = [...document.querySelectorAll('script:not([src])')].map(script => script.textContent).join('\n');
  vm.runInContext(legacy, context, { filename: 'legacy-inline.js' });
  for (const file of ['explorer-core.js', 'companion.js', 'marca-core.js', 'marca.js', 'explorer.js']) {
    vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), context, { filename: file });
  }
  await settle(80); // Allow local JSON and saved-profile initialization to settle.

  const query = selector => document.querySelector(selector);
  const click = selector => { const element = query(selector); assert.ok(element, 'Missing selector: ' + selector); element.click(); };
  const input = (selector, value, event = 'input') => {
    const element = query(selector); assert.ok(element, 'Missing selector: ' + selector);
    element.value = value; element.dispatchEvent(new window.Event(event, { bubbles: true }));
  };
  const submit = selector => {
    const element = query(selector); assert.ok(element, 'Missing form: ' + selector);
    element.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
  };
  const saved = key => JSON.parse(window.localStorage.getItem(key));
  const clean = () => { assert.deepEqual(errors, [], 'Runtime errors'); assert.deepEqual(warnings, [], 'JSDOM warnings'); };
  return { dom, window, document, query, click, input, submit, saved, clean, requests };
}

async function checkAutomaticWeather() {
  const app = await start('', { 'fambam.explorer.v2': JSON.stringify({ language: 'en' }) });
  const { query, input, window } = app;
  const weatherRequests = () => app.requests.filter(url => url.startsWith('https://api.open-meteo.com/v1/forecast?'));
  const go = route => window.FamBamExplorer.go(route);
  assert.ok(weatherRequests().length > 0, 'Weather must fetch automatically at boot');
  const first = new URL(weatherRequests()[0]);
  assert.equal(first.searchParams.get('latitude'), '44.4949');
  assert.equal(first.searchParams.get('longitude'), '11.3426');
  assert.equal(first.searchParams.get('timezone'), 'Europe/Rome');
  assert.equal(first.searchParams.get('forecast_days'), '16');
  assert.equal(query('#fb-home-weather').value, 'auto');
  assert.ok(query('.fb-weather').textContent.includes('24°'), 'Header displays current weather');
  assert.ok(!query('#fb-dialog').open, 'Automatic weather must not open a dialog');

  go('planner');
  assert.equal(query('#fb-day-weather').value, 'auto');
  const planNote = () => query('#fb-day-results .fb-plan-weather').textContent;
  assert.ok(planNote().includes('2027-01-15'));
  assert.ok(planNote().includes('1° – 6°'));
  assert.ok(planNote().includes('Precipitation expected; indoor suggestions'), 'Selected snowy day must override warm current conditions');
  const places = JSON.parse(fs.readFileSync(path.join(root, 'places.json'), 'utf8')).places;
  const suggested = [...query('#fb-day-results').querySelectorAll('[data-fb-action="detail"]')].map(button => places.find(place => place.id === button.dataset.id));
  assert.ok(suggested.length > 0);
  assert.ok(suggested.every(place => place?.environment === 'indoor'), 'Snow forecast must produce indoor suggestions');

  input('#s-planner [data-plan="date"]', '2027-01-16', 'change');
  assert.ok(planNote().includes('11° – 17°'));
  assert.ok(planNote().includes('Milder weather; walking options'));
  input('#s-planner [data-plan="date"]', '2027-02-01', 'change');
  assert.ok(planNote().includes('2027-02-01'));
  assert.ok(planNote().includes('temporary winter setting'), 'An unavailable date must not be shown as a live forecast');

  input('#s-planner [data-plan="date"]', '2027-01-15', 'change');
  const beforeCityChange = weatherRequests().length;
  input('#fb-day-city', 'rimini', 'change');
  await settle(20);
  assert.equal(weatherRequests().length, beforeCityChange + 1, 'City changes automatically load that city');
  const rimini = new URL(weatherRequests().at(-1));
  assert.equal(rimini.searchParams.get('latitude'), '44.0678');
  assert.equal(rimini.searchParams.get('longitude'), '12.5695');
  assert.ok(app.saved('fambam.weather.v1').rimini);
  assert.ok(!query('#fb-dialog').open, 'City weather updates must remain unobtrusive');

  go('home');
  assert.ok(query('.fb-weather').textContent.includes('Rimini'));
  const beforeCachedCity = weatherRequests().length;
  input('#fb-home-city', 'bologna', 'change');
  await settle(20);
  assert.equal(weatherRequests().length, beforeCachedCity, 'Fresh city weather must reuse its 30-minute cache');
  assert.ok(query('.fb-weather').textContent.includes('Bologna'));
  assert.ok(!query('#fb-dialog').open);
  app.clean();
  app.dom.window.close();
}

async function checkGFDiscoveryAndDirections() {
  const app = await start('#gf', { 'fambam.explorer.v2': JSON.stringify({ language: 'en' }) });
  const { query, input, click, window } = app;
  const go = route => window.FamBamExplorer.go(route);
  const catalogue = JSON.parse(fs.readFileSync(path.join(root, 'places.json'), 'utf8')).places;
  const cards = () => [...query('#fb-discovery-grid').querySelectorAll('.fb-place-card')];
  const ids = () => cards().map(card => card.dataset.place);

  assert.ok(query('#s-discover.show .fb-gf-hero'), 'Legacy #gf links must open the comprehensive guide');
  assert.ok(!query('#s-gf.show'), 'The old short GF list must not remain the active guide');
  assert.ok(query('[data-fb-action="category"][data-category="gf"][aria-pressed="true"]'));
  assert.ok(ids().includes('vecchiomercato'));
  assert.ok(ids().includes('papeo'), 'The guide must include researched mixed kitchens');
  assert.ok(query('[data-filter="gfPreparation"]') && query('[data-filter="gfMeal"]') && query('[data-filter="gfArea"]'));
  click('#s-discover [data-fb-action="reset"]');
  assert.equal(window.location.hash, '#discover', 'Clearing a GF deep link must update its route to match the all-places view');
  assert.ok(!query('#s-discover .fb-gf-hero'));
  go('gf');
  assert.equal(window.location.hash, '#gf', 'Opening the guide must preserve a reloadable GF URL');

  input('[data-filter="gfPreparation"]', 'dedicated', 'change');
  assert.ok(ids().includes('vecchiomercato'));
  assert.ok(!ids().includes('papeo'));
  assert.ok(cards().every(card => card.querySelector('.fb-gf-dedicated')));
  input('[data-filter="gfPreparation"]', 'separate', 'change');
  assert.ok(ids().includes('papeo'));
  assert.ok(!ids().includes('vecchiomercato'));
  assert.ok(cards().every(card => card.querySelector('.fb-gf-separate')));
  input('[data-filter="gfPreparation"]', 'community', 'change');
  assert.ok(ids().includes('veliero'), 'Historical reports must remain visibly distinct from operator separation evidence');
  assert.ok(!ids().includes('papeo'));
  input('[data-filter="gfPreparation"]', 'all', 'change');
  input('[data-filter="gfMeal"]', 'pizza', 'change');
  assert.ok(ids().includes('papeo'));
  assert.ok(ids().every(id => catalogue.find(p => p.id === id)?.gfEvidence.meals.includes('pizza')));
  input('[data-filter="gfMeal"]', 'all', 'change');

  for (const [area, radius] of [['apartment', 1.5], ['fair', 2.5]]) {
    input('[data-filter="gfArea"]', area, 'change');
    const selected = ids().map(id => catalogue.find(p => p.id === id));
    assert.ok(selected.length > 0, area + ' should have mapped GF choices');
    for (const p of selected) {
      assert.ok(Number.isFinite(p.lat) && Number.isFinite(p.lng), p.id + ' has no mapped coordinates');
      assert.ok(window.FamBamCore.distance(window.FamBamCore.anchors[area], p) <= radius, p.id + ' lies outside the chosen nearby area');
    }
    assert.ok(cards().every(card => card.querySelector('.fb-distance').textContent.includes('from ' + area)), 'Distance labels must follow the chosen nearby anchor');
  }
  input('[data-filter="gfArea"]', 'all', 'change');
  input('[data-filter="sort"]', 'fair', 'change');
  assert.ok(query('#fb-discovery-grid .fb-distance').textContent.includes('from fair'), 'Sorting by the fair must show fair distances, not apartment distances');

  // Opening the GF guide from Home is a new destination, not an intersection
  // with an unrelated earlier search or documented-halal filter.
  click('#s-discover [data-fb-action="category"][data-category="all"]');
  input('#fb-search', 'MAJANI');
  assert.deepEqual(ids(), ['majanishop']);
  click('#s-discover [data-fb-action="toggle-filter"][data-filter="halal"]');
  go('home');
  click('#s-home [data-fb-action="category"][data-category="gf"]');
  assert.ok(query('#s-discover.show .fb-gf-hero'));
  assert.equal(window.location.hash, '#gf');
  assert.equal(query('#fb-search').value, '', 'A fresh GF guide must not inherit the previous search');
  assert.equal(query('#s-discover [data-fb-action="toggle-filter"][data-filter="halal"]').getAttribute('aria-pressed'), 'false');
  assert.ok(ids().includes('papeo'), 'Stale filters must not hide mixed GF restaurants when opening the guide');

  const homeLink = query('#fb-return-home a');
  assert.ok(homeLink, 'A visible return-to-apartment directions link is required');
  const homeURL = new URL(homeLink.href);
  assert.equal(homeURL.origin, 'https://www.google.com');
  assert.equal(homeURL.pathname, '/maps/dir/');
  assert.equal(homeURL.searchParams.get('api'), '1');
  assert.ok(homeURL.searchParams.get('destination').includes('Via Giuseppe Petroni 18/2, Bologna'));
  assert.equal(homeURL.searchParams.get('destination_place_id'), 'ChIJyYP5kBrVf0cRc4Gi79pBH3A');
  assert.equal(homeLink.target, '_blank');
  assert.ok(homeLink.rel.includes('noopener'));
  for (const route of ['planner', 'more', 'home']) {
    go(route);
    assert.equal(query('#fb-return-home a').href, homeURL.href, 'Return-home destination changed on ' + route);
  }
  click('[data-fb-action="language"]');
  assert.equal(query('#fb-return-home a').href, homeURL.href, 'Language changes must preserve the accommodation destination');
  go('more');
  click('#s-more [data-fb-action="go"][data-tab="gf"]');
  assert.ok(query('#s-discover.show .fb-gf-hero'), 'The legacy guide button must use the new GF view');
  assert.ok(!query('#s-gf.show'));
  assert.equal(window.location.hash, '#gf');
  app.clean();
  app.dom.window.close();
}

async function checkPrivateReplies() {
  // Invented company data: the real replies file is private and must never be committed.
  const sample = {
    type: 'fambam-marca-replies', version: 1, updated: '2026-12-23', notes: ['Sample note'],
    meetings: [{ date: '2027-01-13', time: '09:05', company: 'Bonizzi', key: 'bonizzi', place: 'Sample place', with: 'Sample Person' }],
    companies: [
      { key: 'bonizzi', name: 'Bonizzi', contacts: [{ name: 'Sample <b>Person</b>', role: 'Sample role' }], offer: ['Sample offer'], price: { status: 'quoted', lines: ['Sample price 1.23'] }, ask: ['Sample question'] },
      { key: 'not-listed', name: 'Unlisted Sample', state: 'away', contacts: [{ name: 'Other Person' }] }
    ]
  };
  let app = await start('#discount');
  const pick = (current, body) => {
    const field = current.query('[data-marca-replies-file]'); assert.ok(field, 'The replies file picker must be available');
    Object.defineProperty(field, 'files', { configurable: true, value: [{ size: body.length, text: async () => body }] });
    field.dispatchEvent(new current.window.Event('change', { bubbles: true })); return settle(30);
  };
  assert.ok(app.query('#fb-marca-replies.is-empty'), 'Nothing private shows before a file is opened');
  assert.equal(app.query('.marca-reply-inline'), null);
  await pick(app, '{"version":1,"records":{}}');
  assert.ok(app.query('#fb-marca-replies [role="alert"]'), 'Another file is refused with a message');
  assert.equal(app.window.localStorage.getItem('fambam.marca.replies.v1'), null);

  await pick(app, JSON.stringify(sample));
  assert.equal(app.query('#fb-marca-replies [role="alert"]'), null);
  assert.ok(app.query('.marca-meetings').textContent.includes('09:05'));
  assert.equal(app.document.querySelectorAll('#fb-marca-replies .marca-reply').length, 2);
  const row = [...app.document.querySelectorAll('.marca-schedule-item')].find(item => item.querySelector('h3').textContent.includes('Bonizzi'));
  assert.ok(row.querySelector('.marca-reply-inline').textContent.includes('Sample price 1.23'), 'The company row shows its own reply');
  assert.ok(row.textContent.includes('Sample <b>Person</b>'), 'Names are shown as text, never as markup');
  assert.equal(app.document.querySelectorAll('.marca-schedule-item .marca-reply-inline').length, 1);
  app.click('#fb-marca-schedule [data-marca-action="detail"][data-marca-id="bonizzi"]');
  assert.ok(app.query('#fb-dialog .marca-reply-inline').textContent.includes('Sample offer'), 'The visit brief shows it too');
  assert.ok(!JSON.stringify(app.window.FamBamMarca.exportData()).includes('Sample'), 'Backups must leave the private replies out');
  app.clean();

  const kept = app.window.localStorage.getItem('fambam.marca.replies.v1'); app.dom.window.close();
  app = await start('#discount', { 'fambam.marca.replies.v1': kept });
  assert.equal(app.document.querySelectorAll('#fb-marca-replies .marca-reply').length, 2, 'Replies stay after reopening the app');
  app.click('[data-marca-action="replies-clear"]');
  assert.ok(app.window.localStorage.getItem('fambam.marca.replies.v1'), 'Removing asks once before it deletes');
  app.click('[data-marca-action="replies-clear"]');
  assert.equal(app.window.localStorage.getItem('fambam.marca.replies.v1'), null);
  assert.ok(app.query('#fb-marca-replies.is-empty'));
  assert.equal(app.query('.marca-reply-inline'), null);
  app.clean(); app.dom.window.close();
}

async function checkMarcaDirectory() {
  let app = await start('#discount', { 'fambam.explorer.v2': JSON.stringify({ language: 'en' }) });
  const { query, click, input, submit, window } = app;
  const cards = () => [...query('#fb-marca-grid').querySelectorAll('[data-marca-action="detail"][data-marca-id]')];
  const record = () => app.saved('fambam.marca.v1')?.records?.bib;
  const snapshot = () => Object.fromEntries(Array.from({ length: window.localStorage.length }, (_, index) => {
    const key = window.localStorage.key(index); return [key, window.localStorage.getItem(key)];
  }));

  assert.ok(window.FamBamMarca, 'The directory module must load before Explorer');
  assert.equal(window.location.hash, '#discount');
  assert.ok(query('#s-discount.show #fb-marca-search'), 'The direct legacy link must open the new directory');
  assert.ok(query('#login.hide'), 'A profile must not be required to browse exhibitors');
  assert.equal(window.localStorage.getItem('bo_uid'), null);
  assert.ok(app.requests.some(url => url.startsWith('marca-exhibitors.json')), 'Use the local researched directory');
  assert.ok(cards().length > 0, 'The directory should render actual companies');
  assert.ok(app.requests.some(url => url.startsWith('marca-visit-schedule.json')), 'Load the ranked visit schedule');
  const scheduleItems = query('#fb-marca-schedule').querySelectorAll('.marca-schedule-item');
  assert.ok(scheduleItems.length > 0, 'The visit schedule should render its company forms');
  assert.equal(scheduleItems[0].dataset.marcaScheduleRank, '1', 'The most useful company comes first');
  const scheduleVisit = query('#fb-marca-schedule [data-marca-action="detail"][data-marca-id]');
  assert.ok(scheduleVisit, 'A scheduled company with a directory entry opens its visit record');
  click('#fb-marca-schedule [data-marca-action="detail"][data-marca-id="' + scheduleVisit.dataset.marcaId + '"]');
  assert.ok(query('#fb-dialog').open && query('#fb-dialog #fb-marca-meeting'));
  click('#fb-dialog [data-fb-action="close"]');

  click('[data-marca-action="scope"][data-marca-value="all"]');
  click('[data-marca-action="business"][data-marca-value="building"]');
  input('#fb-marca-search', 'BIB');
  input('[data-marca-filter="category"]', 'plumbing', 'change');
  assert.deepEqual(cards().map(card => card.dataset.marcaId), ['bib'], 'Business, category and search must combine');
  click('#fb-marca-grid [data-marca-action="save"][data-marca-id="bib"]');
  assert.equal(record().saved, true);
  assert.equal(record().status, 'new', 'Saving a company must not mark it visited');

  click('[data-marca-action="scope"][data-marca-value="visited"]');
  assert.equal(cards().length, 0, 'A saved company is not a completed visit');
  click('[data-marca-action="scope"][data-marca-value="saved"]');
  assert.deepEqual(cards().map(card => card.dataset.marcaId), ['bib']);
  click('#fb-marca-grid [data-marca-action="detail"][data-marca-id="bib"]');
  assert.ok(query('#fb-dialog').open);
  const sourcePanel = query('#fb-dialog #fb-marca-sources');
  assert.ok(sourcePanel, 'Sources must be in the visible detail dialog, not a hidden legacy section');
  assert.ok(!sourcePanel.closest('[hidden]'));
  sourcePanel.querySelector('summary').click();
  assert.equal(sourcePanel.open, true, 'The user must be able to expand the source evidence');
  assert.ok([...sourcePanel.querySelectorAll('a[href]')].some(link => link.href.includes('idanagrafica=144878')), 'BIB details must expose its company-specific catalogue evidence');
  const form = query('#fb-marca-meeting');
  assert.ok(form && form.dataset.marcaForm !== undefined);
  input('#fb-marca-meeting [name="day"]', '2027-01-13', 'change');
  input('#fb-marca-meeting [name="status"]', 'visited', 'change');
  input('#fb-marca-meeting [name="notes"]', 'Asked about <samples> and plumbing specifications');
  input('#fb-marca-meeting [name="contact"]', 'Test contact, local only');
  input('#fb-marca-meeting [name="next"]', 'Request a quotation');
  submit('#fb-marca-meeting');
  assert.equal(record().day, '2027-01-13');
  assert.equal(record().status, 'visited');
  assert.equal(record().notes, 'Asked about <samples> and plumbing specifications');
  assert.equal(record().contact, 'Test contact, local only');
  assert.ok(record().updatedAt > 0);
  if (query('#fb-dialog').open) click('#fb-dialog [data-fb-action="close"]');

  click('[data-marca-action="scope"][data-marca-value="visited"]');
  input('[data-marca-filter="day"]', '2027-01-14', 'change');
  assert.equal(cards().length, 0, 'A date filter must apply to local meeting records');
  input('[data-marca-filter="day"]', '2027-01-13', 'change');
  assert.deepEqual(cards().map(card => card.dataset.marcaId), ['bib']);
  click('#fb-marca-grid [data-marca-action="detail"][data-marca-id="bib"]');
  assert.equal(query('#fb-marca-meeting [name="notes"]').value, record().notes);
  assert.ok(!query('#fb-dialog samples'), 'Notes must render as text');
  input('#fb-marca-meeting [name="notes"]', 'Unsaved changes should not replace the saved note');
  click('#fb-dialog [data-fb-action="close"]');
  assert.equal(record().notes, 'Asked about <samples> and plumbing specifications');

  // The UI import boundary must not fill absent fields before the core merge;
  // that would erase saved notes even when the pure merge function is correct.
  const beforeImport = { ...record() };
  await window.FamBamMarca.importData({ version: 1, records: { bib: { next: 'Email a sample request', updatedAt: beforeImport.updatedAt + 1 } } });
  assert.equal(record().next, 'Email a sample request');
  for (const field of ['saved', 'status', 'day', 'notes', 'contact']) {
    assert.equal(record()[field], beforeImport[field], 'Partial import lost ' + field);
  }

  // A language change rerenders the directory without losing meeting records.
  click('[data-fb-action="language"]');
  assert.equal(app.document.documentElement.lang, 'ar');
  assert.equal(app.document.documentElement.dir, 'rtl');
  assert.ok(query('#s-discount.show #fb-marca-search'));
  assert.equal(record().status, 'visited');
  click('[data-fb-action="language"]');
  assert.equal(app.document.documentElement.lang, 'en');
  assert.equal(app.document.documentElement.dir, 'ltr');

  // Company identity correction must apply when switching business lines.
  click('[data-marca-action="scope"][data-marca-value="all"]');
  input('[data-marca-filter="day"]', 'all', 'change');
  input('[data-marca-filter="category"]', 'all', 'change');
  click('[data-marca-action="business"][data-marca-value="almond"]');
  input('#fb-marca-search', 'Corman');
  assert.equal(cards().length, 0, 'The hygiene company must not be offered as an Almond butter supplier');
  click('[data-marca-action="business"][data-marca-value="all"]');
  assert.deepEqual(cards().map(card => card.dataset.marcaId), ['corman']);

  const stored = snapshot();
  app.clean();
  app.dom.window.close();
  app = await start('#discount', stored);
  assert.ok(app.query('#s-discount.show #fb-marca-search'));
  assert.equal(app.saved('fambam.marca.v1').records.bib.notes, 'Asked about <samples> and plumbing specifications');
  assert.equal(app.saved('fambam.marca.v1').records.bib.day, '2027-01-13');
  assert.equal(app.saved('fambam.marca.v1').records.bib.status, 'visited');
  app.click('[data-marca-action="scope"][data-marca-value="saved"]');
  app.click('[data-marca-action="business"][data-marca-value="all"]');
  app.input('#fb-marca-search', 'BIB');
  assert.ok(app.query('#fb-marca-grid [data-marca-action="detail"][data-marca-id="bib"]'));
  app.window.FamBamExplorer.go('gf');
  assert.ok(app.query('#s-discover.show .fb-gf-hero'), 'The MARCA route must preserve the existing GF guide');
  assert.ok(app.query('#fb-return-home a'), 'The return-to-apartment link must remain available');
  app.clean();
  app.dom.window.close();
}

async function main() {
  await checkAutomaticWeather();
  await checkGFDiscoveryAndDirections();
  await checkMarcaDirectory();
  await checkPrivateReplies();
  let app = await start();
  const { window, document, query, click, input, submit, saved } = app;
  const go = route => window.FamBamExplorer.go(route);
  assert.ok(window.FamBamExplorer);
  assert.ok(query('#s-home.show'));
  assert.ok(query('#login.hide'));
  assert.ok(query('.fb-hero'));
  assert.ok(query('#fb-home-results').textContent.trim());

  // Discovery, search, favourites and persistent planner actions.
  click('[data-fb-action="go"][data-tab="discover"]');
  assert.ok(query('#s-discover.show'));
  input('#fb-search', 'MAJANI');
  assert.equal(query('#fb-discovery-grid').querySelectorAll('.fb-place-card').length, 1);
  click('#fb-discovery-grid [data-fb-action="favorite"]');
  assert.ok(saved('fambam.explorer.v2').favorites.includes('majanishop'));
  click('#fb-discovery-grid [data-fb-action="add"]');
  assert.ok(query('#fb-dialog').open);
  input('#fb-add-form input[name="date"]', '2027-01-14');
  submit('#fb-add-form');
  assert.equal(saved('fambam.explorer.v2').plans[0].date, '2027-01-14');
  go('planner');
  assert.ok(query('.fb-timeline-item'));
  click('.fb-timeline-item [data-fb-action="done"]');
  assert.ok(saved('fambam.explorer.v2').plans[0].done);
  click('.fb-timeline-item [data-fb-action="remove-plan"]');
  assert.ok(saved('fambam.explorer.v2').plans[0].deleted);
  assert.ok(!query('.fb-timeline-item'));

  // Bilingual shell and personal companion forms.
  click('[data-fb-action="language"]');
  assert.equal(document.documentElement.lang, 'en');
  assert.equal(document.documentElement.dir, 'ltr');
  go('more');
  assert.ok(query('#s-more').textContent.includes('Everything'));
  go('almond');
  input('#s-almond input[name="name"]', 'Test <cornetto>');
  input('#s-almond textarea[name="taste"]', 'Buttery');
  submit('#s-almond form');
  assert.equal(saved('fambam_v2_almond').length, 1);
  assert.ok(query('#s-almond').textContent.includes('Test <cornetto>'));
  assert.ok(!query('#s-almond cornetto'));
  click('#s-almond [data-extra-action="edit-note"]');
  input('#s-almond input[name="name"]', 'Edited cornetto');
  submit('#s-almond form');
  assert.equal(saved('fambam_v2_almond')[0].name, 'Edited cornetto');
  go('bookings');
  input('#s-bookings input[name="title"]', 'Test workshop');
  input('#s-bookings input[name="start"]', '2027-01-15T10:00');
  input('#s-bookings input[name="end"]', '2027-01-15T11:00');
  submit('#s-bookings form');
  assert.equal(saved('fambam_v2_bookings').length, 1);
  const calendar = window.FamBamCompanion.calendarText(saved('fambam_v2_bookings'));
  assert.ok(calendar.includes('DTSTART;TZID=Europe/Rome:20270115T100000'));
  go('journal');
  await settle(20);
  assert.ok(query('#s-journal').textContent.includes('Photo storage is unavailable'));

  // Legacy tools must work for a visitor without selecting a family profile.
  for (const route of ['days', 'pray', 'xlate', 'money', 'vote', 'discount', 'sup', 'map']) {
    go(route);
    await settle(30);
    const section = query('#s-' + route);
    assert.ok(section?.classList.contains('show'), route + ' is not shown');
    assert.ok(section.textContent.trim().length > 25, route + ' is empty');
  }
  assert.ok(query('#map.leaflet-container'));
  click('[data-fb-action="language"]');
  assert.equal(document.documentElement.lang, 'ar');
  assert.equal(document.documentElement.dir, 'rtl');
  app.clean();

  const snapshot = Object.fromEntries(Array.from({ length: window.localStorage.length }, (_, index) => {
    const key = window.localStorage.key(index); return [key, window.localStorage.getItem(key)];
  }));
  app.dom.window.close();

  // A fresh document restores local favourites, and direct map links initialise.
  app = await start('#discover', snapshot);
  assert.ok(app.query('#s-discover.show'));
  assert.ok(app.saved('fambam.explorer.v2').favorites.includes('majanishop'));
  app.click('[data-fb-action="saved"]');
  assert.equal(app.query('#fb-discovery-grid').querySelectorAll('.fb-place-card').length, 1);
  assert.ok(app.query('#fb-discovery-grid [data-place="majanishop"]'));
  app.clean();
  app.dom.window.close();

  for (const route of ['map', 'gf']) {
    for (const stored of [{}, { bo_uid: 'hamza' }]) {
      app = await start('#' + route, stored);
      assert.equal(app.window.location.hash, '#' + route, 'Saved profiles must preserve deep links');
      if (route === 'map') {
        assert.ok(app.query('#s-map.show'));
        assert.ok(app.query('#map.leaflet-container'));
      } else {
        assert.ok(app.query('#s-discover.show .fb-gf-hero'));
        assert.ok(!app.query('#s-gf.show'));
      }
      app.clean();
      app.dom.window.close();
    }
  }
  console.log('PASS: MARCA business/category/search filters, visible source evidence, local meeting records/reload, automatic city/date weather, GF evidence/meal/nearby filters, apartment directions, discovery/persistence, planner actions, AR/EN, personal forms/calendar, legacy tools, and map/GF deep links with/without a saved profile.');
}

main().catch(error => { console.error(error.stack || error); process.exitCode = 1; })
  .finally(() => sessions.forEach(dom => dom.window.close()));
