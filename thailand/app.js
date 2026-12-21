/* Ali & Baraa · Thailand. Device-only travel companion: nothing is sent to a shared backend. */
(function () {
  'use strict';
  const C = window.ThaiCore;
  const $ = s => document.querySelector(s);
  const view = $('#view');
  const KEY = 'fbth:';
  const store = {
    get(k, d) { try { const v = localStorage.getItem(KEY + k); return v == null ? d : JSON.parse(v); } catch (_) { return d; } },
    set(k, v) { try { localStorage.setItem(KEY + k, JSON.stringify(v)); } catch (_) {} }
  };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  let lang = store.get('lang', 'ar');
  let D = null;           // trip data
  const byId = {};
  const S = {             // view state
    city: store.get('city', 'phuket'), cat: 'all', q: '', near: null
  };

  const T = {
    ar: {
      tabHome: 'الرئيسية', tabPlan: 'البرنامج', tabPlaces: 'الأماكن', tabMap: 'الخريطة', tabMore: 'المزيد',
      brand: 'علي وبراءة · تايلاند', honeymoon: 'شهر عسل سعيد', congrats: 'ألف مبروك للعرسان', dua: 'بارك الله لكما وبارك عليكما وجمع بينكما في خير', before: 'الرحلة تبدأ بعد', days: 'يوم', after: 'انتهت الرحلة، الحمد لله على السلامة',
      dayOf: (n, t) => `اليوم ${n} من ${t}`, today: 'اليوم', todayPlan: 'برنامج اليوم', openPlan: 'البرنامج كامل', weather: 'الطقس', prayer: 'أوقات الصلاة',
      nextPrayer: 'الصلاة القادمة', qibla: 'اتجاه القبلة', deg: '° من الشمال باتجاه عقارب الساعة', prayerNote: 'تقديرية بحساب رابطة العالم الإسلامي (العصر شافعي). راجعوا توقيت المسجد.',
      fajr: 'الفجر', sunrise: 'الشروق', dhuhr: 'الظهر', asr: 'العصر', maghrib: 'المغرب', isha: 'العشاء',
      quickHalal: 'أكل حلال', quickMosque: 'مساجد', quickPhrases: 'عبارات', quickSOS: 'طوارئ',
      assumed: 'التواريخ افتراضية: أسبوع فوكيت من 21 ديسمبر ثم 4 أيام بانكوك. عدّلوها من «رحلتنا».', editTrip: 'عدّل التواريخ',
      all: 'الكل', search: 'ابحث عن مكان…', nearMe: 'الأقرب لي', nearOn: 'مرتّبة حسب الأقرب', noResults: 'ما في نتائج.',
      directions: 'الطريق', source: 'المصدر', site: 'الموقع', fav: 'حفظ', faved: 'محفوظ', addDay: 'أضف ليوم', added: 'انضاف للبرنامج',
      hours: 'الدوام', price: 'السعر', visit: 'مدة مقترحة', min: 'د', hr: 'س', book: 'يحتاج حجز مسبق', love: 'للعرسان',
      halalC: 'شهادة حلال', halalM: 'مطعم مسلم', halalO: 'خيارات حلال', noCoords: 'الموقع على الخريطة غير مؤكد، الطريق بالبحث عن الاسم والعنوان.',
      freeDay: 'يوم حر', freeNote: 'يوم بدون برنامج. أضيفوا أماكن من «الأماكن».', remove: 'إزالة', wxNA: 'التوقعات تظهر قبل اليوم بـ16 يوماً',
      more: 'المزيد', halalPage: 'الحلال والمساجد', phrases: 'عبارات تايلندية', info: 'معلومات مهمة', money: 'محوّل العملة', trip: 'رحلتنا: التواريخ والفنادق والطيران', favs: 'المحفوظات', sos: 'أرقام الطوارئ',
      sayIt: 'استمع', krap: 'الرجل يقول «كراب» والمرأة تقول «كا» في آخر الجملة للتأدب.',
      thb: 'بات تايلندي', jod: 'دينار أردني', usd: 'دولار', rateAt: 'السعر من', rateNA: 'اتصلوا بالإنترنت مرة لتحميل سعر الصرف.', rateNote: 'سعر تقريبي للحساب فقط؛ سعر محل الصرافة يختلف.',
      phuket: 'فوكيت', bangkok: 'بانكوك', start: 'من', end: 'إلى', hotel: 'الفندق', hotelAddr: 'اسم الفندق أو عنوانه', flight: 'رحلة الطيران بين المدينتين', flightPh: 'مثال: 28 ديسمبر · FD3029 · 10:30 · DMK', notes: 'ملاحظات وحجوزات', save: 'حفظ', saved: 'تم الحفظ',
      backHotel: 'الطريق للفندق', onlyDevice: 'كل ما تكتبونه هنا محفوظ على هذا الجهاز فقط.', reset: 'رجّع التواريخ الافتراضية', sources: 'المصادر', checked: 'آخر مراجعة للمعلومات: 21 ديسمبر 2026',
      emptyFavs: 'لسا ما حفظتوا أماكن.', offline: 'بدون إنترنت: تظهر آخر معلومات محفوظة.', install: 'لإضافته للشاشة الرئيسية: شارك ← إضافة إلى الشاشة الرئيسية.'
    },
    en: {
      tabHome: 'Home', tabPlan: 'Plan', tabPlaces: 'Places', tabMap: 'Map', tabMore: 'More',
      brand: 'Ali & Baraa · Thailand', honeymoon: 'Happy honeymoon', congrats: 'Congratulations to the newlyweds', dua: 'May God bless you both and unite you in goodness.', before: 'Trip starts in', days: 'days', after: 'Trip finished. Welcome home!',
      dayOf: (n, t) => `Day ${n} of ${t}`, today: 'Today', todayPlan: "Today's plan", openPlan: 'Full plan', weather: 'Weather', prayer: 'Prayer times',
      nextPrayer: 'Next prayer', qibla: 'Qibla direction', deg: '° clockwise from north', prayerNote: 'Estimated with Muslim World League angles (Shafi‘i Asr). Check the local mosque.',
      fajr: 'Fajr', sunrise: 'Sunrise', dhuhr: 'Dhuhr', asr: 'Asr', maghrib: 'Maghrib', isha: 'Isha',
      quickHalal: 'Halal food', quickMosque: 'Mosques', quickPhrases: 'Phrases', quickSOS: 'Emergency',
      assumed: 'Dates are assumed: a Phuket week from 21 Dec, then 4 days in Bangkok. Change them under “Our trip”.', editTrip: 'Edit dates',
      all: 'All', search: 'Search places…', nearMe: 'Nearest to me', nearOn: 'Sorted by distance', noResults: 'No results.',
      directions: 'Directions', source: 'Source', site: 'Website', fav: 'Save', faved: 'Saved', addDay: 'Add to a day', added: 'Added to the plan',
      hours: 'Hours', price: 'Price', visit: 'Suggested time', min: 'min', hr: 'h', book: 'Book ahead', love: 'Couples',
      halalC: 'Halal certified', halalM: 'Muslim-owned', halalO: 'Halal options', noCoords: 'Map position not verified; directions search by name and address.',
      freeDay: 'Free day', freeNote: 'Nothing planned. Add places from “Places”.', remove: 'Remove', wxNA: 'Forecast appears 16 days ahead',
      more: 'More', halalPage: 'Halal & mosques', phrases: 'Thai phrases', info: 'Good to know', money: 'Currency converter', trip: 'Our trip: dates, hotels, flight', favs: 'Saved places', sos: 'Emergency numbers',
      sayIt: 'Listen', krap: 'Men end polite sentences with “krap”, women with “ka”.',
      thb: 'Thai baht', jod: 'Jordanian dinar', usd: 'US dollar', rateAt: 'Rate from', rateNA: 'Go online once to load the exchange rate.', rateNote: 'Approximate, for budgeting only; exchange counters differ.',
      phuket: 'Phuket', bangkok: 'Bangkok', start: 'From', end: 'To', hotel: 'Hotel', hotelAddr: 'Hotel name or address', flight: 'Flight between the cities', flightPh: 'e.g. 28 Dec · FD3029 · 10:30 · DMK', notes: 'Notes and bookings', save: 'Save', saved: 'Saved',
      backHotel: 'Directions to hotel', onlyDevice: 'Everything you type here stays on this device only.', reset: 'Restore default dates', sources: 'Sources', checked: 'Information last checked: 21 December 2026',
      emptyFavs: 'No saved places yet.', offline: 'Offline: showing the last saved information.', install: 'To add to the home screen: Share → Add to Home Screen.'
    }
  };
  const t = k => (T[lang] && T[lang][k]) || T.ar[k] || k;
  const L = o => o == null ? '' : (typeof o === 'string' ? o : (o[lang] || o.ar || o.en || ''));

  const CATS = {
    beach: ['شواطئ', 'Beaches', '#16a3a0', 'ش'], island: ['جزر ورحلات بحرية', 'Islands & boats', '#0d6d72', 'ج'],
    viewpoint: ['إطلالات وغروب', 'Views & sunsets', '#e8664a', 'إ'], romantic: ['للعرسان', 'Romantic', '#d9485f', '♥'],
    halal_food: ['أكل حلال', 'Halal food', '#1f8a4c', 'ح'], mosque: ['مساجد', 'Mosques', '#145a32', 'م'],
    culture: ['ثقافة ومعابد', 'Culture & temples', '#7e57a6', 'ث'], market: ['أسواق', 'Markets', '#b7791f', 'س'],
    shopping: ['تسوّق', 'Shopping', '#c2507a', 'ت'], activity: ['نشاطات', 'Activities', '#2f7bbf', 'ن'],
    nature: ['حدائق', 'Parks', '#4c9a2a', 'ط'], wellness: ['سبا ومساج', 'Spa & massage', '#9c6b3f', 'ر'],
    daytrip: ['رحلات يوم', 'Day trips', '#5b6bbf', 'ي']
  };
  const catName = c => (CATS[c] ? CATS[c][lang === 'en' ? 1 : 0] : c);
  const catColor = c => (CATS[c] ? CATS[c][2] : '#666');
  const catMark = c => (lang === 'en' ? (catName(c)[0] || '•') : (CATS[c] ? CATS[c][3] : '•'));

  /* ---------- settings ---------- */
  function settings() {
    const d = D.meta.defaults, s = store.get('trip', null);
    const r = { order: d.order.slice(), phuket: { ...d.phuket }, bangkok: { ...d.bangkok }, assumed: true };
    if (s) for (const c of ['phuket', 'bangkok']) if (s[c] && C.isISO(s[c].start) && C.isISO(s[c].end)) { r[c] = { start: s[c].start, end: s[c].end }; r.assumed = false; }
    r.order.sort((a, b) => r[a].start < r[b].start ? -1 : 1);
    return r;
  }
  const allDays = () => C.buildDays(settings(), D.days);
  function todayInfo() {
    const days = allDays(), today = C.thaiToday();
    const i = days.findIndex(d => d.date === today);
    if (i >= 0) return { state: 'on', day: days[i], n: i + 1, total: days.length, city: days[i].city };
    if (days.length && today < days[0].date) return { state: 'before', left: C.diffDays(today, days[0].date), city: days[0].city, total: days.length };
    return { state: 'after', city: days.length ? days[days.length - 1].city : 'phuket', total: days.length };
  }

  /* ---------- formatting ---------- */
  const WD = { ar: ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'], en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] };
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const fmtDate = iso => {
    const [, m, d] = iso.split('-').map(Number), w = C.weekday(iso);
    return lang === 'en' ? `${WD.en[w]} ${d} ${MON[m - 1]}` : `${WD.ar[w]} ${d}/${m}`;
  };
  const fmtMin = m => { if (!m) return ''; const h = Math.floor(m / 60), r = m % 60; return h ? `${h} ${t('hr')}${r ? ` ${r} ${t('min')}` : ''}` : `${r} ${t('min')}`; };
  const toast = msg => { const el = document.createElement('div'); el.className = 'toast'; el.textContent = msg; document.body.appendChild(el); setTimeout(() => el.remove(), 2200); };

  function dirUrl(p) {
    if (p.lat != null && p.lng != null) return `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`;
    return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent([p.name.en, p.address].filter(Boolean).join(', '));
  }

  /* ---------- favourites / plan edits ---------- */
  const favs = () => store.get('favs', []);
  const isFav = id => favs().includes(id);
  function toggleFav(id) { const f = favs(); const i = f.indexOf(id); i >= 0 ? f.splice(i, 1) : f.push(id); store.set('favs', f); }
  const planEdits = () => store.get('plan', { added: {}, hidden: {}, done: {} });
  function dayItems(day) {
    const e = planEdits(), hid = e.hidden[day.date] || [];
    const base = (day.template ? day.template.items : []).filter(id => !hid.includes(id));
    const add = (e.added[day.date] || []).filter(id => !base.includes(id));
    return base.map(id => ({ id, added: false })).concat(add.map(id => ({ id, added: true }))).filter(x => byId[x.id]);
  }
  function editPlan(fn) { const e = planEdits(); fn(e); store.set('plan', e); }

  /* ---------- weather ---------- */
  const WX = c => c === 0 ? ['☀', 'صافٍ', 'Clear'] : c <= 2 ? ['⛅', 'غيم خفيف', 'Partly cloudy'] : c === 3 ? ['☁', 'غائم', 'Cloudy'] : c <= 48 ? ['🌫', 'ضباب', 'Fog'] : c <= 67 ? ['🌧', 'مطر', 'Rain'] : c <= 82 ? ['🌦', 'زخات', 'Showers'] : ['⛈', 'عواصف رعدية', 'Thunderstorms'];
  async function weather(city) {
    const k = 'wx:' + city, cached = store.get(k, null);
    if (cached && Date.now() - cached.at < 30 * 60e3) return cached;
    const c = D.meta.cities[city];
    try {
      const u = `https://api.open-meteo.com/v1/forecast?latitude=${c.lat}&longitude=${c.lng}&current=temperature_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,uv_index_max&timezone=Asia%2FBangkok&forecast_days=16`;
      const r = await fetch(u); if (!r.ok) throw 0;
      const j = await r.json();
      const v = { at: Date.now(), current: j.current, daily: j.daily };
      store.set(k, v); return v;
    } catch (_) { return cached; }
  }
  function wxForDate(w, iso) {
    if (!w || !w.daily || !w.daily.time) return null;
    const i = w.daily.time.indexOf(iso); if (i < 0) return null;
    const d = w.daily, x = WX(d.weather_code[i]);
    return `${x[0]} ${x[lang === 'en' ? 2 : 1]} · ${Math.round(d.temperature_2m_min[i])}–${Math.round(d.temperature_2m_max[i])}° · ${lang === 'en' ? 'rain' : 'مطر'} ${d.precipitation_probability_max[i] ?? '–'}%`;
  }

  /* ---------- prayer block ---------- */
  function prayerBlock(city, iso) {
    const c = D.meta.cities[city], pt = C.prayerTimes(iso, c.lat, c.lng, 7);
    const now = C.thaiHours(), isToday = iso === C.thaiToday();
    const order = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];
    const next = isToday ? (order.filter(k => k !== 'sunrise').find(k => pt[k] > now) || 'fajr') : null;
    return `<div class="pray">${order.map(k => `<div class="${k === next ? 'next' : ''}"><span class="small">${t(k)}</span><b>${C.hhmm(pt[k])}</b></div>`).join('')}</div>
      <p class="small muted">${t('qibla')}: <b>${Math.round(C.qibla(c.lat, c.lng))}${esc(t('deg'))}</b> · ${esc(L(D.meta.cities[city].name))}</p>
      <p class="small muted">${esc(t('prayerNote'))}</p>`;
  }

  /* ---------- place card ---------- */
  function halalBadge(p) {
    const h = p.halal; if (!h || h === 'na') return '';
    return `<span class="badge halal">${esc(t(h === 'certified' ? 'halalC' : h === 'muslim-owned' ? 'halalM' : 'halalO'))}</span>`;
  }
  function placeCard(p, extra = '') {
    const dist = S.near && p.lat != null ? ` · ${C.km(S.near, p).toFixed(1)} km` : '';
    return `<article class="card place" data-id="${esc(p.id)}">
      <div class="top-line"><span class="dot" style="background:${catColor(p.category)}" aria-hidden="true">${esc(catMark(p.category))}</span>
        <div><h3>${esc(L(p.name))}</h3><div class="meta">${esc(catName(p.category))} · ${esc(p.area || '')} · ${esc(L(D.meta.cities[p.city].name))}${esc(dist)}</div></div></div>
      <div class="badges">${halalBadge(p)}${p.honeymoon ? `<span class="badge love">${esc(t('love'))}</span>` : ''}${p.booking ? `<span class="badge warn">${esc(t('book'))}</span>` : ''}${p.minutes ? `<span class="badge">${esc(fmtMin(p.minutes))}</span>` : ''}</div>
      <p>${esc(L(p.description))}</p>
      <div class="actions"><button class="btn sm pri" data-act="open" data-id="${esc(p.id)}" type="button">${lang === 'en' ? 'Details' : 'التفاصيل'}</button>
        <a class="btn sm" href="${esc(dirUrl(p))}" target="_blank" rel="noopener">${esc(t('directions'))}</a>
        <button class="btn sm" data-act="fav" data-id="${esc(p.id)}" aria-pressed="${isFav(p.id)}" type="button">${esc(isFav(p.id) ? t('faved') : t('fav'))}</button>${extra}</div>
    </article>`;
  }
  function openPlace(id) {
    const p = byId[id]; if (!p) return;
    const src = C.safeUrl(p.source), web = C.safeUrl(p.website);
    const days = allDays();
    const ev = p.halalEvidence ? `<p class="kv"><b>${lang === 'en' ? 'Halal evidence' : 'دليل الحلال'}:</b> ${esc(L(p.halalEvidence))}</p>` : '';
    sheet(`<h2 id="sheetTitle" style="margin-top:4px">${esc(L(p.name))}</h2>
      <p class="muted small">${esc(catName(p.category))} · ${esc(p.area || '')} · ${esc(L(D.meta.cities[p.city].name))}</p>
      <div class="badges">${halalBadge(p)}${p.honeymoon ? `<span class="badge love">${esc(t('love'))}</span>` : ''}${p.booking ? `<span class="badge warn">${esc(t('book'))}</span>` : ''}</div>
      <p>${esc(L(p.description))}</p>
      ${p.tip ? `<p class="note">${esc(L(p.tip))}</p>` : ''}
      ${p.hours ? `<p class="kv"><b>${esc(t('hours'))}:</b> <span dir="ltr">${esc(p.hours)}</span></p>` : ''}
      ${p.price ? `<p class="kv"><b>${esc(t('price'))}:</b> ${esc(L(p.price))}</p>` : ''}
      ${p.minutes ? `<p class="kv"><b>${esc(t('visit'))}:</b> ${esc(fmtMin(p.minutes))}</p>` : ''}
      ${ev}
      ${p.address ? `<p class="kv small muted" dir="ltr">${esc(p.address)}</p>` : ''}
      ${p.lat == null ? `<p class="small muted">${esc(t('noCoords'))}</p>` : ''}
      <div class="actions" style="margin:12px 0"><a class="btn pri" href="${esc(dirUrl(p))}" target="_blank" rel="noopener">${esc(t('directions'))}</a>
        <button class="btn" data-act="fav" data-id="${esc(p.id)}" aria-pressed="${isFav(p.id)}" type="button">${esc(isFav(p.id) ? t('faved') : t('fav'))}</button>
        ${src ? `<a class="btn" href="${esc(src)}" target="_blank" rel="noopener">${esc(t('source'))}</a>` : ''}
        ${web && web !== src ? `<a class="btn" href="${esc(web)}" target="_blank" rel="noopener">${esc(t('site'))}</a>` : ''}</div>
      <label class="f">${esc(t('addDay'))}<select id="addDaySel"><option value="">—</option>${days.map(d => `<option value="${d.date}">${esc(fmtDate(d.date))} · ${esc(L(D.meta.cities[d.city].name))}</option>`).join('')}</select></label>`);
    $('#addDaySel').addEventListener('change', e => {
      const date = e.target.value; if (!date) return;
      editPlan(x => { (x.added[date] = x.added[date] || []).includes(id) || x.added[date].push(id); if (x.hidden[date]) x.hidden[date] = x.hidden[date].filter(i => i !== id); });
      toast(t('added')); if (location.hash === '#plan') render();
    });
  }

  /* ---------- sheet ---------- */
  let lastFocus = null;
  function sheet(html) { lastFocus = document.activeElement; $('#sheetBody').innerHTML = html; $('#sheet').hidden = false; $('#sheetClose').focus(); }
  function closeSheet() { $('#sheet').hidden = true; $('#sheetBody').innerHTML = ''; if (lastFocus) try { lastFocus.focus(); } catch (_) {} }

  /* ---------- views ---------- */
  // Wedding theme: two gold rings, frangipani (Thai wedding flower) and a calm sea line.
  const flower = (x, y, r, rot) => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${r})">${[0, 72, 144, 216, 288].map(a => `<ellipse rx="5" ry="10" cy="-9" transform="rotate(${a})" fill="#fff" opacity=".95"/>`).join('')}<circle r="3.2" fill="#f2c94c"/></g>`;
  const rings = `<svg class="rings" viewBox="0 0 92 72" aria-hidden="true"><circle cx="35" cy="40" r="22" fill="none" stroke="#d6ad62" stroke-width="5"/><circle cx="57" cy="40" r="22" fill="none" stroke="#f1d79c" stroke-width="5"/><path d="M57 12l5 6h-10z" fill="#fff" opacity=".9"/></svg>`;
  const scene = `<svg class="scene" viewBox="0 0 400 96" preserveAspectRatio="none" aria-hidden="true">
    <path d="M0 62 Q50 50 100 62 T200 62 T300 62 T400 62 V96 H0Z" fill="#f4d9df" opacity=".35"/>
    ${flower(40, 46, .9, 10)}${flower(70, 58, .6, 40)}${flower(352, 54, .8, -15)}
    <path d="M0 76 Q50 66 100 76 T200 76 T300 76 T400 76 V96 H0Z" fill="#fdf8f3"/></svg>`;


  async function vHome() {
    const ti = todayInfo(), s = settings();
    let phase = ti.state === 'on' ? `${t('dayOf')(ti.n, ti.total)} · ${L(D.meta.cities[ti.city].name)}` : ti.state === 'before' ? `${t('before')} ${ti.left} ${t('days')}` : t('after');
    const city = ti.city, hotel = (store.get('notes', {})[city + 'Hotel'] || '').trim();
    const items = ti.state === 'on' ? dayItems(ti.day) : [];
    view.innerHTML = `<section class="hero">${rings}<div class="hero-in"><p class="small" style="margin:0;color:#f1d79c;font-weight:800">${esc(t('congrats'))}</p><h1>${lang === 'en' ? 'Ali <span class="amp">&amp;</span> Baraa' : 'علي <span class="amp ar">و</span>براءة'}</h1><p>${esc(t('honeymoon'))} · ${esc(L(D.meta.cities.phuket.name))}${lang === 'en' ? ' & ' : ' و'}${esc(L(D.meta.cities.bangkok.name))}</p><p class="dua">${esc(t('dua'))}</p><span class="phase">${esc(phase)}</span><div class="hero-pad"></div></div>${scene}</section>
      <div class="stat"><div class="card"><div class="small muted">${esc(t('weather'))} · ${esc(L(D.meta.cities[city].name))}</div><div class="big" id="wxNow">…</div><div class="small muted" id="wxDay"></div></div>
        <div class="card"><div class="small muted">${esc(t('nextPrayer'))}</div><div class="big" id="nextP">…</div><div class="small muted" id="nextPn"></div></div></div>
      ${s.assumed ? `<p class="note">${esc(t('assumed'))} <a href="#trip">${esc(t('editTrip'))}</a></p>` : ''}
      <h2>${esc(t('todayPlan'))}${ti.state === 'on' && ti.day.template ? ` · ${esc(L(ti.day.template.title))}` : ''}</h2>
      ${ti.state === 'on' ? (items.length ? `<div class="list">${items.map(x => { const p = byId[x.id]; return `<button type="button" data-act="open" data-id="${esc(p.id)}"><span>${esc(L(p.name))}<small>${esc(catName(p.category))}${p.minutes ? ' · ' + esc(fmtMin(p.minutes)) : ''}</small></span><span aria-hidden="true">‹</span></button>`; }).join('')}</div>` : `<p class="muted">${esc(t('freeNote'))}</p>`) : `<p class="muted">${esc(ti.state === 'before' ? t('assumed') : t('after'))}</p>`}
      <p><a class="btn" href="#plan">${esc(t('openPlan'))}</a> ${hotel ? `<a class="btn" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(hotel)}">${esc(t('backHotel'))}</a>` : ''}</p>
      <div class="quick" style="margin-top:14px"><a href="#halal"><b>ح</b>${esc(t('quickHalal'))}</a><a href="#halal-mosques"><b>م</b>${esc(t('quickMosque'))}</a><a href="#phrases"><b>ภ</b>${esc(t('quickPhrases'))}</a><a href="#info-sos"><b>!</b>${esc(t('quickSOS'))}</a></div>
      <h2>${esc(t('prayer'))}</h2>${prayerBlock(city, C.thaiToday())}
      <footer class="src">${esc(t('checked'))}. ${esc(t('onlyDevice'))}</footer>`;
    // next prayer
    const c = D.meta.cities[city], pt = C.prayerTimes(C.thaiToday(), c.lat, c.lng, 7), now = C.thaiHours();
    const k = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].find(x => pt[x] > now) || 'fajr';
    $('#nextP').textContent = C.hhmm(k === 'fajr' && pt.fajr <= now ? C.prayerTimes(C.addDays(C.thaiToday(), 1), c.lat, c.lng, 7).fajr : pt[k]);
    $('#nextPn').textContent = t(k);
    const w = await weather(city);
    if (!$('#wxNow')) return;
    if (w && w.current) { const x = WX(w.current.weather_code); $('#wxNow').textContent = `${Math.round(w.current.temperature_2m)}° ${x[0]}`; $('#wxDay').textContent = wxForDate(w, C.thaiToday()) || x[lang === 'en' ? 2 : 1]; }
    else { $('#wxNow').textContent = '—'; $('#wxDay').textContent = t('offline'); }
  }

  async function vPlan() {
    const days = allDays(), today = C.thaiToday(), s = settings(), e = planEdits();
    view.innerHTML = `<h2>${esc(t('tabPlan'))}</h2>${s.assumed ? `<p class="note">${esc(t('assumed'))} <a href="#trip">${esc(t('editTrip'))}</a></p>` : ''}
      <div class="grid" id="days">${days.map((d, i) => {
        const tpl = d.template, items = dayItems(d), done = e.done[d.date] || [];
        return `<section class="card day ${d.city === 'bangkok' ? 'bkk' : ''} ${d.date === today ? 'today' : ''}" id="d-${d.date}">
          <div class="day-head"><h3>${esc(fmtDate(d.date))}</h3><span class="small muted">${esc(L(D.meta.cities[d.city].name))} · ${i + 1}/${days.length}</span></div>
          <div><b>${esc(tpl ? L(tpl.title) : t('freeDay'))}</b></div>
          <div class="small muted">${esc(tpl ? L(tpl.note) : t('freeNote'))}</div>
          <div class="wx" data-wx="${d.city}|${d.date}"></div>
          <ol>${items.map(x => { const p = byId[x.id], dn = done.includes(x.id); return `<li class="${dn ? 'done' : ''}"><input type="checkbox" aria-label="${esc(L(p.name))}" data-act="done" data-date="${d.date}" data-id="${esc(p.id)}" ${dn ? 'checked' : ''}><button type="button" class="nm" data-act="open" data-id="${esc(p.id)}">${esc(L(p.name))}</button><button type="button" class="x" aria-label="${esc(t('remove'))}" data-act="rm" data-date="${d.date}" data-id="${esc(p.id)}" data-added="${x.added}">×</button></li>`; }).join('')}</ol>
        </section>`; }).join('')}</div>`;
    const t0 = $('#d-' + today); if (t0) t0.scrollIntoView({ block: 'start' });
    for (const city of ['phuket', 'bangkok']) {
      const w = await weather(city);
      document.querySelectorAll(`[data-wx^="${city}|"]`).forEach(el => { el.textContent = wxForDate(w, el.dataset.wx.split('|')[1]) || t('wxNA'); });
    }
  }

  function vPlaces() {
    const cats = ['all', ...Object.keys(CATS).filter(c => D.places.some(p => p.city === S.city && p.category === c))];
    if (!cats.includes(S.cat)) S.cat = 'all';
    view.innerHTML = `<div class="seg" role="tablist">${['phuket', 'bangkok'].map(c => `<button type="button" role="tab" aria-selected="${S.city === c}" class="${S.city === c ? 'on' : ''}" data-act="city" data-city="${c}">${esc(L(D.meta.cities[c].name))}</button>`).join('')}</div>
      <input class="search" id="q" type="search" placeholder="${esc(t('search'))}" value="${esc(S.q)}" aria-label="${esc(t('search'))}">
      <div class="chips">${cats.map(c => `<button type="button" class="chip ${S.cat === c ? 'on' : ''}" data-act="cat" data-cat="${c}">${esc(c === 'all' ? t('all') : catName(c))}</button>`).join('')}
        <button type="button" class="chip ${S.near ? 'on' : ''}" data-act="near">${esc(S.near ? t('nearOn') : t('nearMe'))}</button></div>
      <div class="grid" id="plist"></div>`;
    $('#q').addEventListener('input', e => { S.q = e.target.value; list(); });
    list();
    function list() {
      const q = S.q.trim().toLowerCase();
      let ps = D.places.filter(p => p.city === S.city && (S.cat === 'all' || p.category === S.cat) && (!q || [p.name.ar, p.name.en, p.area, p.description.ar, p.description.en, (p.tags || []).join(' ')].join(' ').toLowerCase().includes(q)));
      if (S.near) ps = ps.slice().sort((a, b) => (a.lat == null) - (b.lat == null) || (a.lat == null ? 0 : C.km(S.near, a) - C.km(S.near, b)));
      $('#plist').innerHTML = ps.length ? ps.map(p => placeCard(p)).join('') : `<p class="muted">${esc(t('noResults'))}</p>`;
    }
  }

  let map = null, layer = null;
  function vMap() {
    view.innerHTML = `<div class="seg">${['phuket', 'bangkok'].map(c => `<button type="button" class="${S.city === c ? 'on' : ''}" data-act="mapcity" data-city="${c}">${esc(L(D.meta.cities[c].name))}</button>`).join('')}</div>
      <div class="chips">${['all', ...Object.keys(CATS)].filter(c => c === 'all' || D.places.some(p => p.city === S.city && p.category === c && p.lat != null)).map(c => `<button type="button" class="chip ${S.cat === c ? 'on' : ''}" data-act="mapcat" data-cat="${c}">${esc(c === 'all' ? t('all') : catName(c))}</button>`).join('')}</div>
      <div id="mapBox"></div>`;
    if (!window.L) { $('#mapBox').textContent = t('offline'); return; }
    if (map) { map.remove(); map = null; }
    const c = D.meta.cities[S.city];
    map = window.L.map('mapBox', { zoomControl: true }).setView([c.lat, c.lng], c.zoom);
    window.L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap' }).addTo(map);
    layer = window.L.layerGroup().addTo(map);
    const ps = D.places.filter(p => p.city === S.city && p.lat != null && (S.cat === 'all' || p.category === S.cat));
    const pts = [];
    for (const p of ps) {
      const icon = window.L.divIcon({ className: '', html: `<div class="pin" style="background:${catColor(p.category)}"></div>`, iconSize: [26, 26], iconAnchor: [13, 26], popupAnchor: [0, -24] });
      const m = window.L.marker([p.lat, p.lng], { icon }).addTo(layer);
      m.bindPopup(`<b>${esc(L(p.name))}</b><br><span class="small">${esc(catName(p.category))}</span><br><button type="button" class="btn sm pri" data-act="open" data-id="${esc(p.id)}">${lang === 'en' ? 'Details' : 'التفاصيل'}</button> <a class="btn sm" href="${esc(dirUrl(p))}" target="_blank" rel="noopener">${esc(t('directions'))}</a>`);
      pts.push([p.lat, p.lng]);
    }
    if (pts.length > 1 && S.cat !== 'all') map.fitBounds(pts, { padding: [30, 30], maxZoom: 14 });
    if (navigator.geolocation && S.near) window.L.circleMarker([S.near.lat, S.near.lng], { radius: 8, color: '#fff', fillColor: '#2f7bbf', fillOpacity: 1, weight: 3 }).addTo(layer);
  }

  function vMore() {
    const links = [['halal', 'halalPage'], ['phrases', 'phrases'], ['info', 'info'], ['money', 'money'], ['trip', 'trip'], ['favs', 'favs'], ['info-sos', 'sos']];
    view.innerHTML = `<h2>${esc(t('more'))}</h2><div class="list">${links.map(([h, k]) => `<a href="#${h}"><span>${esc(t(k))}</span><span aria-hidden="true">‹</span></a>`).join('')}</div>
      <p class="small muted" style="margin-top:16px">${esc(t('install'))}</p><p class="small muted">${esc(L(D.meta.notes))}</p>`;
  }

  function vHalal(focus) {
    const ti = todayInfo(); const city = S.city || ti.city;
    const food = D.places.filter(p => p.city === city && (p.category === 'halal_food' || (p.halal && p.halal !== 'na' && p.category !== 'shopping')));
    const mosques = D.places.filter(p => p.city === city && p.category === 'mosque');
    const tips = D.practical.filter(x => x.city === city && /halal/.test(x.id));
    view.innerHTML = `<h2>${esc(t('halalPage'))}</h2>
      <div class="seg">${['phuket', 'bangkok'].map(c => `<button type="button" class="${city === c ? 'on' : ''}" data-act="halcity" data-city="${c}">${esc(L(D.meta.cities[c].name))}</button>`).join('')}</div>
      <p class="note">${esc(L(D.meta.halalNote))}</p>
      ${tips.map(x => `<details class="card"><summary>${esc(L(x.title))}</summary><p>${esc(L(x.body))}</p>${C.safeUrl(x.source) ? `<a class="small" href="${esc(C.safeUrl(x.source))}" target="_blank" rel="noopener">${esc(t('source'))}</a>` : ''}</details>`).join('')}
      <h2>${esc(t('prayer'))} · ${esc(L(D.meta.cities[city].name))}</h2>${prayerBlock(city, C.thaiToday())}
      <h2 id="mosques">${esc(catName('mosque'))}</h2><div class="grid">${mosques.map(p => placeCard(p)).join('')}</div>
      <h2>${esc(catName('halal_food'))}</h2><div class="grid">${food.map(p => placeCard(p)).join('')}</div>`;
    if (focus === 'mosques') $('#mosques').scrollIntoView({ block: 'start' });
  }

  function vPhrases() {
    const canSay = 'speechSynthesis' in window;
    view.innerHTML = `<h2>${esc(t('phrases'))}</h2><p class="note">${esc(t('krap'))}</p>
      ${D.phrases.map(g => `<h3 style="margin-top:18px">${esc(L(g.group))}</h3><div class="phr">${g.items.map(p => `<div class="card">
        <b>${esc(lang === 'en' ? p.en : p.ar)}</b>${canSay ? `<button type="button" class="say" data-act="say" data-th="${esc(p.th)}" aria-label="${esc(t('sayIt'))}">▶</button>` : ''}
        <span class="th" lang="th">${esc(p.th)}</span><span class="small muted" dir="rtl">${esc(p.tr)}</span></div>`).join('')}</div>`).join('')}`;
  }

  function vInfo(focus) {
    const ti = todayInfo();
    const groups = [['phuket', D.practical.filter(x => x.city === 'phuket')], ['bangkok', D.practical.filter(x => x.city === 'bangkok')]];
    view.innerHTML = `<h2>${esc(t('info'))}</h2>
      <section class="card" id="sos"><h3>${esc(t('sos'))}</h3>
        <div class="list">${[['1155', lang === 'en' ? 'Tourist Police (English)' : 'شرطة السياحة (إنجليزي)'], ['191', lang === 'en' ? 'Police / emergency' : 'الشرطة / الطوارئ'], ['1669', lang === 'en' ? 'Ambulance' : 'الإسعاف'], ['1672', lang === 'en' ? 'TAT tourist hotline' : 'خط هيئة السياحة']].map(([n, l]) => `<a href="tel:${n}"><span>${esc(l)}</span><b dir="ltr">${n}</b></a>`).join('')}</div>
        <p class="small muted">${lang === 'en' ? 'Embassy of Jordan in Bangkok: check the Jordanian Ministry of Foreign Affairs site for the current number.' : 'السفارة الأردنية في بانكوك: راجعوا موقع وزارة الخارجية الأردنية للرقم الحالي.'}</p></section>
      ${groups.map(([c, xs]) => `<h2>${esc(L(D.meta.cities[c].name))}</h2>${xs.map(x => `<details class="card" ${ti.city === c && /scam|sea-safety|grab|taxi/.test(x.id) ? '' : ''}><summary>${esc(L(x.title))}</summary><p>${esc(L(x.body))}</p>${C.safeUrl(x.source) ? `<a class="small" href="${esc(C.safeUrl(x.source))}" target="_blank" rel="noopener">${esc(t('source'))}</a>` : ''}</details>`).join('')}`).join('')}
      <details class="card" style="margin-top:16px"><summary>${esc(t('sources'))} (${D.sources.length})</summary><ul class="small">${D.sources.map(u => C.safeUrl(u)).filter(Boolean).map(u => `<li><a href="${esc(u)}" target="_blank" rel="noopener" dir="ltr">${esc(u.replace(/^https?:\/\/(www\.)?/, '').slice(0, 70))}</a></li>`).join('')}</ul></details>
      <p class="small muted">${esc(t('checked'))}</p>`;
    if (focus === 'sos') $('#sos').scrollIntoView({ block: 'start' });
  }

  async function vMoney() {
    const r = store.get('fx', null);
    view.innerHTML = `<h2>${esc(t('money'))}</h2><section class="card">
      <div class="conv"><label class="f">${esc(t('thb'))} (THB)<input id="thb" inputmode="decimal" type="number" min="0" step="any" value="1000"></label>
      <label class="f">${esc(t('jod'))} (JOD)<input id="jod" inputmode="decimal" type="number" min="0" step="any"></label></div>
      <p class="kv" style="margin-top:10px">${esc(t('usd'))}: <b id="usd">—</b></p>
      <p class="small muted" id="fxInfo"></p><p class="small muted">${esc(t('rateNote'))}</p></section>`;
    const thb = $('#thb'), jod = $('#jod');
    let rate = r;
    const show = () => {
      if (!rate) { $('#fxInfo').textContent = t('rateNA'); return; }
      $('#fxInfo').textContent = `${t('rateAt')} ExchangeRate-API · ${new Date(rate.at).toISOString().slice(0, 10)} · 1 JOD ≈ ${(1 / rate.JOD).toFixed(1)} THB`;
    };
    const fromThb = () => { if (!rate) return; const v = +thb.value || 0; jod.value = (v * rate.JOD).toFixed(2); $('#usd').textContent = '$' + (v * rate.USD).toFixed(2); };
    const fromJod = () => { if (!rate) return; const v = +jod.value || 0; const b = v / rate.JOD; thb.value = Math.round(b); $('#usd').textContent = '$' + (b * rate.USD).toFixed(2); };
    thb.addEventListener('input', fromThb); jod.addEventListener('input', fromJod);
    show(); fromThb();
    if (!rate || Date.now() - rate.at > 6 * 3600e3) {
      try {
        const res = await fetch('https://open.er-api.com/v6/latest/THB'); const j = await res.json();
        if (j && j.rates && j.rates.JOD && j.rates.USD) { rate = { at: Date.now(), JOD: j.rates.JOD, USD: j.rates.USD }; store.set('fx', rate); }
      } catch (_) {}
      if ($('#fxInfo')) { show(); fromThb(); }
    }
  }

  function vTrip() {
    const s = settings(), n = store.get('notes', {});
    const f = (id, label, val, type = 'text', ph = '') => `<label class="f">${esc(label)}<input id="${id}" type="${type}" value="${esc(val || '')}" placeholder="${esc(ph)}"></label>`;
    view.innerHTML = `<h2>${esc(t('trip'))}</h2><p class="note">${esc(t('onlyDevice'))}</p>
      <form id="tripForm" class="grid">
        ${['phuket', 'bangkok'].map(c => `<section class="card"><h3>${esc(L(D.meta.cities[c].name))}</h3><div class="fgrid">
          ${f(c + 'Start', t('start'), s[c].start, 'date')}${f(c + 'End', t('end'), s[c].end, 'date')}
          ${f(c + 'Hotel', t('hotel'), n[c + 'Hotel'], 'text', t('hotelAddr'))}</div></section>`).join('')}
        <section class="card"><h3>${esc(t('flight'))}</h3>${f('flight', '', n.flight, 'text', t('flightPh'))}
          <label class="f" style="margin-top:10px">${esc(t('notes'))}<textarea id="notes" rows="5">${esc(n.notes || '')}</textarea></label></section>
        <div class="row"><button class="btn pri" type="submit">${esc(t('save'))}</button><button class="btn" type="button" id="resetTrip">${esc(t('reset'))}</button></div>
      </form>`;
    $('#tripForm').addEventListener('submit', e => {
      e.preventDefault();
      const trip = {};
      for (const c of ['phuket', 'bangkok']) {
        const a = $('#' + c + 'Start').value, b = $('#' + c + 'End').value;
        if (C.isISO(a) && C.isISO(b) && a <= b) trip[c] = { start: a, end: b };
      }
      store.set('trip', trip);
      store.set('notes', { phuketHotel: $('#phuketHotel').value, bangkokHotel: $('#bangkokHotel').value, flight: $('#flight').value, notes: $('#notes').value });
      toast(t('saved'));
    });
    $('#resetTrip').addEventListener('click', () => { store.set('trip', null); vTrip(); toast(t('saved')); });
  }

  function vFavs() {
    const f = favs().map(id => byId[id]).filter(Boolean);
    view.innerHTML = `<h2>${esc(t('favs'))}</h2>${f.length ? `<div class="grid">${f.map(p => placeCard(p)).join('')}</div>` : `<p class="muted">${esc(t('emptyFavs'))}</p>`}`;
  }

  /* ---------- router ---------- */
  const routes = { home: vHome, plan: vPlan, places: vPlaces, map: vMap, more: vMore, halal: () => vHalal(), 'halal-mosques': () => vHalal('mosques'), phrases: vPhrases, info: () => vInfo(), 'info-sos': () => vInfo('sos'), money: vMoney, trip: vTrip, favs: vFavs };
  const tabOf = { halal: 'more', 'halal-mosques': 'more', phrases: 'more', info: 'more', 'info-sos': 'more', money: 'more', trip: 'more', favs: 'more' };
  function render() {
    const r = (location.hash || '#home').slice(1);
    const fn = routes[r] || vHome, key = routes[r] ? r : 'home';
    if (map && key !== 'map') { map.remove(); map = null; }
    document.querySelectorAll('.tabs a').forEach(a => { const on = a.dataset.tab === (tabOf[key] || key); a.classList.toggle('on', on); on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); });
    window.scrollTo(0, 0);
    fn();
  }

  function applyLang() {
    document.documentElement.lang = lang; document.documentElement.dir = lang === 'en' ? 'ltr' : 'rtl';
    document.body.classList.toggle('en', lang === 'en');
    $('#langBtn').textContent = lang === 'en' ? 'عربي' : 'EN';
    $('#brand').innerHTML = '<svg viewBox="0 0 44 36" aria-hidden="true"><circle cx="16" cy="20" r="11" fill="none" stroke="#d6ad62" stroke-width="3.5"/><circle cx="28" cy="20" r="11" fill="none" stroke="#f1d79c" stroke-width="3.5"/></svg>' + esc(t('brand'));
    document.title = t('brand');
    document.querySelectorAll('[data-t]').forEach(el => { el.textContent = t(el.dataset.t); });
  }

  /* ---------- events ---------- */
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const a = b.dataset.act, id = b.dataset.id;
    if (a === 'open') { openPlace(id); }
    else if (a === 'fav') { toggleFav(id); const on = isFav(id); document.querySelectorAll(`[data-act="fav"][data-id="${CSS.escape(id)}"]`).forEach(x => { x.setAttribute('aria-pressed', on); x.textContent = on ? t('faved') : t('fav'); }); }
    else if (a === 'city' || a === 'mapcity' || a === 'halcity') { S.city = b.dataset.city; store.set('city', S.city); S.cat = 'all'; render(); }
    else if (a === 'cat' || a === 'mapcat') { S.cat = b.dataset.cat; a === 'cat' ? vPlaces() : vMap(); }
    else if (a === 'near') {
      if (S.near) { S.near = null; vPlaces(); return; }
      if (!navigator.geolocation) return;
      navigator.geolocation.getCurrentPosition(p => { S.near = { lat: p.coords.latitude, lng: p.coords.longitude }; vPlaces(); }, () => toast(lang === 'en' ? 'Location not available' : 'تعذّر تحديد الموقع'), { enableHighAccuracy: true, timeout: 10000 });
    }
    else if (a === 'done') { const d = b.dataset.date; editPlan(x => { const l = x.done[d] = x.done[d] || []; const i = l.indexOf(id); i >= 0 ? l.splice(i, 1) : l.push(id); }); b.closest('li').classList.toggle('done', b.checked); }
    else if (a === 'rm') { const d = b.dataset.date; editPlan(x => { if (b.dataset.added === 'true') x.added[d] = (x.added[d] || []).filter(i => i !== id); else (x.hidden[d] = x.hidden[d] || []).push(id); }); vPlan(); }
    else if (a === 'say') { try { const u = new SpeechSynthesisUtterance(b.dataset.th.split('/')[0].trim()); u.lang = 'th-TH'; u.rate = .85; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (_) {} }
  });
  $('#sheet').addEventListener('click', e => { if (e.target.id === 'sheet') closeSheet(); });
  $('#sheetClose').addEventListener('click', closeSheet);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#sheet').hidden) closeSheet(); });
  $('#langBtn').addEventListener('click', () => { lang = lang === 'en' ? 'ar' : 'en'; store.set('lang', lang); applyLang(); render(); });
  window.addEventListener('hashchange', () => { closeSheet(); render(); });

  /* ---------- boot ---------- */
  fetch('data/trip.json').then(r => r.json()).then(d => {
    D = d; for (const p of D.places) byId[p.id] = p;
    if (!store.get('city', null)) S.city = todayInfo().city;
    applyLang(); render();
  }).catch(() => { view.innerHTML = `<p class="loading">${lang === 'en' ? 'Could not load the trip data. Check the connection and reopen.' : 'ما قدرنا نحمّل معلومات الرحلة. تأكدوا من الإنترنت وافتحوا التطبيق مرة ثانية.'}</p>`; });

  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js', { scope: './' }).catch(() => {});
})();
