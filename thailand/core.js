/* Thailand trip: pure helpers (prayer times, qibla, dates, distance).
   Works in the browser (window.ThaiCore) and in Node tests (module.exports). */
(function (root) {
  'use strict';
  const rad = d => d * Math.PI / 180;
  const deg = r => r * 180 / Math.PI;
  const fix = (a, b) => { a = a - b * Math.floor(a / b); return a < 0 ? a + b : a; };

  function julian(y, m, d) {
    if (m <= 2) { y -= 1; m += 12; }
    const A = Math.floor(y / 100), B = 2 - A + Math.floor(A / 4);
    return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + B - 1524.5;
  }

  function sun(jd) {
    const D = jd - 2451545.0;
    const g = fix(357.529 + 0.98560028 * D, 360);
    const q = fix(280.459 + 0.98564736 * D, 360);
    const L = fix(q + 1.915 * Math.sin(rad(g)) + 0.020 * Math.sin(rad(2 * g)), 360);
    const e = 23.439 - 0.00000036 * D;
    const RA = fix(deg(Math.atan2(Math.cos(rad(e)) * Math.sin(rad(L)), Math.cos(rad(L)))) / 15, 24);
    const decl = deg(Math.asin(Math.sin(rad(e)) * Math.sin(rad(L))));
    const eqt = q / 15 - RA;
    return { decl, eqt: eqt > 12 ? eqt - 24 : (eqt < -12 ? eqt + 24 : eqt) };
  }

  // Hour angle (hours) for the sun at `angle` degrees below the horizon.
  function hourAngle(angle, lat, decl) {
    const v = (-Math.sin(rad(angle)) - Math.sin(rad(lat)) * Math.sin(rad(decl))) /
      (Math.cos(rad(lat)) * Math.cos(rad(decl)));
    return deg(Math.acos(Math.max(-1, Math.min(1, v)))) / 15;
  }

  /* Muslim World League angles (Fajr 18°, Isha 17°), Shafi'i Asr, for a
     local calendar date at a fixed UTC offset. Returns decimal local hours. */
  function prayerTimes(dateISO, lat, lng, tz) {
    const [y, m, d] = dateISO.split('-').map(Number);
    const jd = julian(y, m, d) - lng / 360;
    const s = sun(jd + 0.5);
    const noon = 12 - s.eqt;
    const asrAngle = -deg(Math.atan(1 / (1 + Math.tan(rad(Math.abs(lat - s.decl))))));
    const t = {
      fajr: noon - hourAngle(18, lat, s.decl),
      sunrise: noon - hourAngle(0.833, lat, s.decl),
      dhuhr: noon + 1 / 60,
      asr: noon + hourAngle(asrAngle, lat, s.decl),
      maghrib: noon + hourAngle(0.833, lat, s.decl) + 1 / 60,
      isha: noon + hourAngle(17, lat, s.decl),
    };
    for (const k in t) t[k] = fix(t[k] + tz - lng / 15, 24);
    return t;
  }

  const hhmm = h => {
    let mins = Math.round(h * 60) % 1440;
    return String(Math.floor(mins / 60)).padStart(2, '0') + ':' + String(mins % 60).padStart(2, '0');
  };

  function qibla(lat, lng) {
    const kLat = rad(21.4225), kLng = rad(39.8262);
    const p = rad(lat), dl = kLng - rad(lng);
    return fix(deg(Math.atan2(Math.sin(dl), Math.cos(p) * Math.tan(kLat) - Math.sin(p) * Math.cos(dl))), 360);
  }

  function km(a, b) {
    const R = 6371, dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }

  // Calendar helpers on plain YYYY-MM-DD strings, independent of device timezone.
  const isISO = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.UTC(...s.split('-').map((v, i) => i === 1 ? v - 1 : +v)));
  const addDays = (iso, n) => { const [y, m, d] = iso.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10); };
  const diffDays = (a, b) => { const p = s => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); }; return Math.round((p(b) - p(a)) / 864e5); };
  const weekday = iso => { const [y, m, d] = iso.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); };
  // Today's date in Thailand (UTC+7, no daylight saving).
  const thaiToday = (now = Date.now()) => new Date(now + 7 * 3600e3).toISOString().slice(0, 10);
  const thaiHours = (now = Date.now()) => { const t = new Date(now + 7 * 3600e3); return t.getUTCHours() + t.getUTCMinutes() / 60; };

  /* Build the day list from settings {order:[a,b], phuket:{start,end}, bangkok:{start,end}}.
     Each city's template days are used in order; extra days get an empty "free day". */
  function buildDays(settings, templates) {
    const out = [];
    for (const city of settings.order) {
      const r = settings[city];
      if (!r || !isISO(r.start) || !isISO(r.end)) continue;
      const n = diffDays(r.start, r.end) + 1;
      if (n < 1 || n > 60) continue;
      const tpl = templates[city] || [];
      for (let i = 0; i < n; i++) out.push({ date: addDays(r.start, i), city, index: i, template: tpl[i] || null });
    }
    return out.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
  }

  const safeUrl = u => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.href : null; } catch (_) { return null; } };

  const api = { prayerTimes, hhmm, qibla, km, isISO, addDays, diffDays, weekday, thaiToday, thaiHours, buildDays, safeUrl };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ThaiCore = api;
})(typeof self !== 'undefined' ? self : this);
