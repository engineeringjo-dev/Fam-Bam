/* Fam-Bam Explorer: pure planning rules, also exercised by node:test. */
(function (root, factory) {
  const core = factory();
  if (typeof module === 'object' && module.exports) module.exports = core;
  else root.FamBamCore = core;
})(typeof window === 'undefined' ? this : window, function () {
  'use strict';
  const finite = value => typeof value === 'number' && Number.isFinite(value);
  const isoDate = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0,10) === value;
  const anchors = Object.freeze({apartment:{lat:44.4951057,lng:11.3511719},fair:{lat:44.5112667,lng:11.3637689}});
  const hasGF = p => ['dedicated', 'options'].includes(p.gf) && p.unavailable !== true;
  function distance(a, b) {
    if (!a || !b || !finite(a.lat) || !finite(a.lng) || !finite(b.lat) || !finite(b.lng)) return null;
    const rad = n => n * Math.PI / 180;
    const dlat = rad(b.lat - a.lat), dlng = rad(b.lng - a.lng);
    const q = Math.sin(dlat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dlng / 2) ** 2;
    return 6371 * 2 * Math.atan2(Math.sqrt(q), Math.sqrt(Math.max(0, 1 - q)));
  }
  function normalize(text) { return String(text || '').normalize('NFKD').replace(/[\u064B-\u065F\u0670]/g, '').replace(/[أإآ]/g, 'ا').toLocaleLowerCase(); }
  function weatherForDate(data, date) {
    if (!isoDate(date) || !data || !data.daily) return null;
    const daily = data.daily;
    if (![daily.time, daily.temperature_2m_min, daily.temperature_2m_max, daily.weather_code].every(Array.isArray)) return null;
    const index = daily.time.indexOf(date);
    if (index < 0) return null;
    const min = daily.temperature_2m_min[index], max = daily.temperature_2m_max[index], code = daily.weather_code[index];
    if (!finite(min) || !finite(max) || min > max || !finite(code) || !Number.isInteger(code) || code < 0 || code > 99) return null;
    return { date, mode: code >= 51 ? 'rain' : (min / 2 + max / 2 < 10 ? 'cold' : 'sun'), min, max, code };
  }
  function filterPlaces(places, filters, saved = []) {
    const query = normalize(filters.query);
    return places.filter(p => {
      if (filters.city && filters.city !== 'all' && p.city !== filters.city) return false;
      if (filters.category === 'gf' ? !hasGF(p) : (filters.category && filters.category !== 'all' && p.category !== filters.category)) return false;
      if (filters.environment && filters.environment !== 'all' && p.environment !== filters.environment) return false;
      if (filters.gf && !hasGF(p)) return false;
      if (filters.category === 'gf' || filters.gf) {
        if (filters.gfPreparation && filters.gfPreparation !== 'all' && p.gfEvidence?.preparation !== filters.gfPreparation) return false;
        if (filters.gfMeal && filters.gfMeal !== 'all' && !p.gfEvidence?.meals?.includes(filters.gfMeal)) return false;
        if (anchors[filters.gfArea]) {
          const km = distance(anchors[filters.gfArea], p);
          if (km === null || km > (filters.gfArea === 'apartment' ? 1.5 : 2.5)) return false;
        }
      }
      if (filters.halal && p.halal !== 'confirmed') return false;
      if (filters.family && !p.family) return false;
      if (filters.saved && !saved.includes(p.id)) return false;
      if (query && !normalize([p.name.ar, p.name.en, p.address, p.description.ar, p.description.en, p.gfEvidence?.food?.ar, p.gfEvidence?.food?.en, ...(p.tags || [])].join(' ')).includes(query)) return false;
      return true;
    });
  }
  function planCandidates(places, options, saved = []) {
    const weather = options.weather || 'cold';
    const minutes = Number(options.hours) * 60;
    const day = isoDate(options.date) ? new Date(options.date + 'T12:00:00Z').getUTCDay() : null;
    const ranked = places.filter(p => {
      const allowedCity = p.city === options.city || (options.city === 'bologna' && options.dayTrips && p.city === 'modena');
      if (!allowedCity || p.unavailable === true) return false;
      if ((weather === 'rain' || weather === 'cold') && p.environment === 'outdoor') return false;
      if (weather === 'rain' && p.environment !== 'indoor') return false;
      if (day !== null && (p.closedWeekdays || []).includes(day)) return false;
      if (options.gf && (!hasGF(p) || p.gfEvidence?.preparation === 'community')) return false;
      if (options.mood === 'kids' && !(['kids', 'museum'].includes(p.category) && p.family)) return false;
      if (options.mood === 'taste' && !['taste', 'gf'].includes(p.category)) return false;
      if (options.mood === 'shopping' && p.category !== 'shopping') return false;
      if (options.mood === 'walk' && p.category !== 'walk') return false;
      const total = p.minutes + (p.travelMinutes || 0) * 2 + 20;
      return Number.isFinite(total) && total <= minutes;
    }).map(p => ({ place: p, totalMinutes: p.minutes + (p.travelMinutes || 0) * 2 + 20,
      score: (saved.includes(p.id) ? 12 : 0) + (p.family ? 5 : 0) + (p.environment === 'indoor' && weather !== 'sun' ? 8 : 0) - (p.travelMinutes || 0) / 10
    })).sort((a, b) => b.score - a.score || a.totalMinutes - b.totalMinutes);
    if(options.mood !== 'family') return ranked.slice(0,3);
    const chosen=[];
    const kids=ranked.find(x=>['kids','museum'].includes(x.place.category));
    if(kids)chosen.push(kids);
    for(const item of ranked){if(chosen.length===3)break;if(!chosen.some(x=>x.place.category===item.place.category))chosen.push(item);}
    for(const item of ranked){if(chosen.length===3)break;if(!chosen.includes(item))chosen.push(item);}
    return chosen;
  }
  function safeURL(value) {
    try { const u = new URL(value); return ['https:', 'http:'].includes(u.protocol) ? u.href : ''; } catch (_) { return ''; }
  }
  function safeLocalState(raw) {
    const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    return {
      language: src.language === 'en' ? 'en' : 'ar',
      favorites: Array.isArray(src.favorites) ? [...new Set(src.favorites.filter(x => typeof x === 'string' && x.length < 100))].slice(0, 1000) : [],
      plans: Array.isArray(src.plans) ? src.plans.filter(x => x && typeof x.id === 'string' && isoDate(x.date)).map(x => ({id: x.id.slice(0, 100), date: x.date, done: !!x.done, deleted: !!x.deleted, updatedAt: finite(x.updatedAt) ? x.updatedAt : 0})).slice(0, 1000) : [],
      rate: Number(src.rate) > 0 && Number(src.rate) < 100 ? Number(src.rate) : null,
      budget: finite(Number(src.budget)) && Number(src.budget) > 0 ? Number(src.budget) : null
    };
  }
  return { distance, normalize, filterPlaces, planCandidates, safeURL, safeLocalState, isoDate, weatherForDate, anchors, hasGF };
});
