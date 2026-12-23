/* Ali & Baraa · Thailand. Device-only travel companion: nothing is sent to a shared backend. */
(function () {
  'use strict';
  const C = window.ThaiCore, P = window.ThaiPlan;
  const $ = s => document.querySelector(s);
  const view = $('#view');
  const KEY = 'fbth:';
  const store = {
    get(k, d) { try { const v = localStorage.getItem(KEY + k); return v == null ? d : JSON.parse(v); } catch (_) { return d; } },
    set(k, v) { try { localStorage.setItem(KEY + k, JSON.stringify(v)); return true; } catch (_) { toast(tr('تعذّر الحفظ على الجهاز','Device storage unavailable')); return false; } }
  };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  let lang = store.get('lang', 'ar') === 'en' ? 'en' : 'ar';
  const tr = (ar,en) => lang === 'ar' ? ar : en;
  let D = null;           // trip data
  const byId = Object.create(null);
  const S = {             // view state
    city: store.get('city', 'phuket'), cat: 'all', q: '', near: null, date:'', pin:'', group:'', planDate:'', couples:false, indoor:false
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
      halalC: 'شهادة بحسب المصدر', halalM: 'مطعم مسلم', halalO: 'خيارات حلال', noCoords: 'الموقع على الخريطة غير مؤكد، الطريق بالبحث عن الاسم والعنوان.',
      freeDay: 'يوم حر', freeNote: 'يوم بدون برنامج. أضيفوا أماكن من «الأماكن».', remove: 'إزالة', wxNA: 'التوقعات تظهر قبل اليوم بـ16 يوماً',
      more: 'المزيد', halalPage: 'الحلال والمساجد', phrases: 'عبارات تايلندية', info: 'معلومات مهمة', money: 'محوّل العملة', trip: 'رحلتنا: التواريخ والفنادق والطيران', favs: 'المحفوظات', sos: 'أرقام الطوارئ',
      sayIt: 'استمع', krap: 'الرجل يقول «كراب» والمرأة تقول «كا» في آخر الجملة للتأدب.',
      thb: 'بات تايلندي', jod: 'دينار أردني', usd: 'دولار', rateAt: 'السعر من', rateNA: 'اتصلوا بالإنترنت مرة لتحميل سعر الصرف.', rateNote: 'سعر تقريبي للحساب فقط؛ سعر محل الصرافة يختلف.',
      phuket: 'فوكيت', bangkok: 'بانكوك', start: 'من', end: 'إلى', hotel: 'الفندق', hotelAddr: 'اسم الفندق أو عنوانه أو رابط Google Maps', flight: 'رحلة الطيران بين المدينتين', flightPh: 'مثال: 28 ديسمبر · FD3029 · 10:30 · DMK', notes: 'ملاحظات وحجوزات', save: 'حفظ', saved: 'تم الحفظ',
      backHotel: 'الطريق للفندق', onlyDevice: 'بياناتكم على هذا الجهاز. فتح الاتجاهات يرسل الوجهة إلى خرائط Google.', reset: 'رجّع التواريخ الافتراضية', sources: 'المصادر', checked: 'آخر مراجعة للمعلومات: 21 ديسمبر 2026',
      emptyFavs: 'لسا ما حفظتوا أماكن.', offline: 'بدون إنترنت: تظهر آخر معلومات محفوظة.', install: 'نزّلوا الرحلة عالشاشة الرئيسية'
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
      halalC: 'Certified per source', halalM: 'Muslim-owned', halalO: 'Halal options', noCoords: 'Map position not verified; directions search by name and address.',
      freeDay: 'Free day', freeNote: 'Nothing planned. Add places from “Places”.', remove: 'Remove', wxNA: 'Forecast appears 16 days ahead',
      more: 'More', halalPage: 'Halal & mosques', phrases: 'Thai phrases', info: 'Good to know', money: 'Currency converter', trip: 'Our trip: dates, hotels, flight', favs: 'Saved places', sos: 'Emergency numbers',
      sayIt: 'Listen', krap: 'Men end polite sentences with “krap”, women with “ka”.',
      thb: 'Thai baht', jod: 'Jordanian dinar', usd: 'US dollar', rateAt: 'Rate from', rateNA: 'Go online once to load the exchange rate.', rateNote: 'Approximate, for budgeting only; exchange counters differ.',
      phuket: 'Phuket', bangkok: 'Bangkok', start: 'From', end: 'To', hotel: 'Hotel', hotelAddr: 'Name, address or Google Maps link', flight: 'Flight between the cities', flightPh: 'e.g. 28 Dec · FD3029 · 10:30 · DMK', notes: 'Notes and bookings', save: 'Save', saved: 'Saved',
      backHotel: 'Directions to hotel', onlyDevice: 'Stored on this device. Opening directions sends the destination to Google Maps.', reset: 'Restore default dates', sources: 'Sources', checked: 'Information last checked: 21 December 2026',
      emptyFavs: 'No saved places yet.', offline: 'Offline: showing the last saved information.', install: 'Add to Home Screen'
    }
  };
  const t = k => (T[lang] && T[lang][k]) || T.ar[k] || k;
  const L = o => o == null ? '' : (typeof o === 'string' ? o : (o[lang] || o.ar || o.en || ''));

  const CATS = {
    walk: ['تمشاية', 'Walks', '#168172', 'ت'], cafe:['قهوة وحلويات','Cafés & sweets','#a26334','ق'],
    food: ['مطاعم','Dining','#a15d45','ط'],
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

  /* ---------- formatting ---------- */
  const WD = { ar: ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'], en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] };
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const fmtDate = iso => {
    const [, m, d] = iso.split('-').map(Number), w = C.weekday(iso);
    return lang === 'en' ? `${WD.en[w]} ${d} ${MON[m - 1]}` : `${WD.ar[w]} ${d}/${m}`;
  };
  const fmtMin = m => { if (!m) return ''; const h = Math.floor(m / 60), r = m % 60; return h ? `${h} ${t('hr')}${r ? ` ${r} ${t('min')}` : ''}` : `${r} ${t('min')}`; };
  const toast = msg => { const el = document.createElement('div'); el.className = 'toast'; el.textContent = msg; document.body.appendChild(el); setTimeout(() => el.remove(), 2200); };

  const favs = () => store.get('favs', []);
  const isFav = id => favs().includes(id);
  function toggleFav(id) { const f = favs(); const i = f.indexOf(id); i >= 0 ? f.splice(i, 1) : f.push(id); store.set('favs', f); }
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

  const cities = ['phuket','bangkok'];
  const cityName = c => L(D.meta.cities[c].name);
  function settings() {
    const s = store.get('trip', null);
    return P.validTrip(s) ? s : D.meta.defaults;
  }
  const allDays = () => P.days(settings(), D.days);
  function todayInfo() {
    const days = allDays(), today = C.thaiToday();
    const i = days.findIndex(d => d.date >= today);
    const day = days[i] || days.at(-1);
    const state = i < 0 ? 'after' : day.date === today ? 'on' : i === 0 ? 'before' : 'between';
    return {day,state,city:day.city,n:i+1,total:days.length,left:C.diffDays(today,day.date)};
  }
  const planEdits = () => ({added:{}, hidden:{}, done:{}, order:{}, choices:{}, ...store.get('plan',{})});
  const dayItems = d => P.items(d,planEdits(),byId);
  const editPlan = fn => { const e=planEdits(); fn(e); return store.set('plan',e); };
  const currentDay = () => allDays().find(d=>d.date===S.planDate) || todayInfo().day;
  const todayCityDay = () => {
    const days=allDays().filter(d=>d.city===S.city);
    return days.find(d=>d.date>=C.thaiToday()) || days[0];
  };
  const icons = {
    heart:'M20.8 5.6a5.6 5.6 0 0 0-7.9 0L12 6.5l-.9-.9a5.6 5.6 0 0 0-7.9 7.9L12 22l8.8-8.5a5.6 5.6 0 0 0 0-7.9Z',
    pin:'M12 22S4 15 4 9a8 8 0 1 1 16 0c0 6-8 13-8 13ZM15 9a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
    hotel:'M3 21V3h12v18m0-12h6v12M1 21h22M7 7h1m3 0h.5M7 11h1m3 0h.5M8 21v-5h3v5',
    moon:'M21 14.5A9.5 9.5 0 1 1 9.5 3 8 8 0 0 0 21 14.5ZM18 2v6m-3-3h6',
    foot:'M14 4a1.6 1.6 0 1 1 0-3.2A1.6 1.6 0 0 1 14 4ZM5 12l2-4 5-2 4 4 4 1M12 7l-2 7 5 3 1 5M10 14l-3 7H4',
    download:'M12 2v13m-5-5 5 5 5-5M4 15v6h16v-6',
    copy:'M8 8h13v13H8zM4 16H3V3h13v1',
    share:'M12 16V2m-5 5 5-5 5 5M5 10H3v11h18V10h-2',
    camera:'M3 7h4l2-3h6l2 3h4v14H3ZM16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
    money:'M3 5h18v15H3zM3 5l12-3 1 3M21 10h-7v5h7m-4-2.5h.2',
    music:'M9 18V5l11-3v14M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm11-2a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
    pause:'M7 5v14M17 5v14', arrow:'M4 12h16m-6-6 6 6-6 6',
    calendar:'M3 5h18v16H3ZM7 3v4m10-4v4M3 10h18M7 15h3m4 0h3',
    plus:'M12 4v16M4 12h16', sun:'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0Z',
    compass:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM16 8l-2.5 5.5L8 16l2.5-5.5Z',
    chat:'M3 4h18v13H9l-6 4ZM7 9h10m-10 4h5', sos:'M12 3 2 21h20ZM12 10v4m0 3v.1',
    food:'M4 3v5q3 5 6 0V3M7 3v18M19 21V3q-6 5-4 11h4',
    route:'M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2ZM9 4v14M15 6v14'
  };
  const icon = id => `<svg class="ic ${id}" viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[id]}"/></svg>`;
  const pic = (name, eager=false) => `<img src="assets/${name}.webp" alt="" ${eager?'fetchpriority="high"':'loading="lazy"'} decoding="async">`;
  const ext = (url,label,cls='btn sm')=>`<a class="${cls}" href="${esc(url)}" rel="noopener noreferrer" target="_blank">${label}</a>`;
  const maps = q=>'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(q);
  const nav = dest=>'https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(dest);
  const query = p=>p.mapsQuery||[p.name.en,p.address||p.area,'Thailand'].filter(Boolean).join(', ');
  const offshore = p=>p.category==='island'||p.id==='bang-mud-floating-restaurant';
  const pinned = p=>Number.isFinite(p.lat)&&Number.isFinite(p.lng);
  function dirUrl(p) {
    if (offshore(p)) return maps(p.lat+','+p.lng);
    if (!pinned(p) || /soi-arab/.test(p.id)) return C.safeUrl(p.mapsUrl)||maps(query(p));
    return nav(p.lat+','+p.lng);
  }
  const dirLabel = p=>offshore(p)?tr('الموقع على Google','View on Google'):!pinned(p)||p.id.includes('soi-arab')?tr('بحث Google Maps','Search Maps'):'Google Maps';
  // Use the same Marina Gallery pin for Phuket bookings, return trips and walking routes.
  const walking={kind:'all',mode:'walk',map:false};
  const walkPlaces=()=>D.places.filter(p=>p.foot).sort((a,b)=>a.foot.meters-b.foot.meters);
  const walkTitle=()=>tr('مشي من الفندق','Walks from the hotel');
  function walkUrl(p,mode='walking'){
    const h=D.kalim;
    const params=new URLSearchParams({api:'1',destination:p?p.lat+','+p.lng:h.lat+','+h.lng,travelmode:mode});
    if(p){
      params.set('origin',h.lat+','+h.lng);
      params.set('origin_place_id',h.googleId);
      const id=(p.foot||p.ride)?.googleId;
      if(id)params.set('destination_place_id',id);
    }else params.set('destination_place_id',h.googleId);
    return 'https://www.google.com/maps/dir/?'+params;
  }
  function walkEntry(){
    return `<a class="walkEntry" href="#walk"><span class="footIcon">${icon('foot')}</span>
      <span><strong>${walkTitle()}</strong><small>${walkPlaces().length} ${tr('مكان حسب مسافة المشي','places by walking distance')} · <bdi>Kalim Bay</bdi></small></span>${icon('arrow')}</a>`;
  }
  const footTime=f=>`<bdi>${f.min}–${f.max}</bdi> ${tr('د مشي','min walk')}`;
  const footMeters=f=>f.meters<1000?f.meters+tr(' متر',' m'):(f.meters/1000).toFixed(2)+tr(' كم',' km');
  function footSide(f){
    const turn=f.turn==='right'?tr('يمين','Right'):tr('يسار','Left');
    return turn+tr(' عند آخر النزلة',' at the bottom')+' · '+(f.across?tr('بدها قطع شارع الساحل','Cross the coast road'):tr('نفس جهة الفندق','Hotel side of the road'));
  }
  function walkActions(p){
    return `<div class="walkActions">${ext(walkUrl(p),icon('foot')+tr('من الفندق مشي','Walk from hotel'),'btn pri walkGo')}
      ${ext(walkUrl(null),icon('hotel')+tr('رجعة مشي','Walk back'),'btn walkBack')}</div>`;
  }
  function walkingCard(p,i){
    const f=p.foot;
    return `<article class="walkCard card" data-id="${p.id}">
      <div class="walkHeader"><button class="walkThumb" type="button" data-act="open" data-id="${p.id}" aria-label="${esc(L(p.name))}">${pic(p.photo)}<b>${i+1}</b></button>
        <div><div class="footStats">${footTime(f)} · ${footMeters(f)}</div>
        <h3><button type="button" data-act="open" data-id="${p.id}">${esc(L(p.name))}</button></h3>
        <small>${esc(catName(p.category))}${p.booking?' · '+t('book'):''}</small></div>${favButton(p)}</div>
      <div class="footSide ${f.across?'crossing':''}">${icon('route')}${footSide(f)}</div>
      <p>${esc(L(p.description))}</p>${halalBadge(p)}
      <div class="walkMore"><button data-act="open" data-id="${p.id}">${tr('الدوام والتفاصيل','Hours & details')} ${icon('arrow')}</button>
        <button type="button" data-act="add" data-id="${p.id}">${icon('plus')} ${t('addDay')}</button></div>
      ${walkActions(p)}
    </article>`;
  }
  function venueContact(p){
    if(p.contactPage)return ext(p.contactPage,tr('تواصلوا مع المدرّب','Contact the coach'));
    if(!p.phone||!/^\+\d{8,15}$/.test(p.phone))return '';
    return `<a class="btn sm" href="tel:${p.phone}">${tr('اتصلوا للتأكيد','Call to confirm')} · <bdi>${p.phone}</bdi></a>`;
  }
  function walkDetails(p){
    if(p.atHotel)return `<aside class="footInfo"><b>${tr('بحديقة مارينا غاليري · كل ثلاثاء','Marina Gallery garden · Tuesdays')}</b>
      <div class="row">${ext(lang==='ar'?p.sources[1]:p.source,tr('الحجز والتفاصيل','Booking & details'))}${venueContact(p)}</div></aside>`;
    if(p.ride)return `<aside class="footInfo"><b>${tr('الأفضل سيارة · منعطفات بدون رصيف متواصل','Go by car · bends with gaps in the sidewalk')}</b>
      ${driveLink(p)}${venueContact(p)}</aside>`;
    const f=p.foot;
    if(!f)return '';
    return `<aside class="footInfo"><strong>${footTime(f)} · ${footMeters(f)}</strong>
      <small>${tr('من مارينا غاليري · كاليم','From Marina Gallery · Kalim')} · ${footSide(f)}</small>
      <small>${tr('الرجعة طلوع والرصيف مش متواصل. إذا ما في ممر آمن أو حلّ الليل، خذوا سيارة.','The return is uphill and sidewalks have gaps. Take a ride after dark or if there is no safe footpath.')}</small>
      ${walkActions(p)}${venueContact(p)}</aside>`;
  }
  const driveLink=p=>ext(walkUrl(p,'driving'),icon('route')+tr('من الفندق بسيارة','Drive from hotel'),'btn pri sm driveGo');
  function hotelIdeas(h){
    const p=byId['kalim-batik'];
    return `<div class="inResort walkGrid">
      <article class="card"><h3>${tr('فطور ووقت للاثنين','Breakfast and time for two')}</h3>
        <p>${tr('فطور لايكرام من 07:00 لـ10:30. اسألوا الاستقبال عن الفطور الخاص بالمسبح، أو جرّبوا تشكيلة الحلويات التايلاندية الملكية من ٨٩٩ بات للاثنين.','Laikraam breakfast runs 07:00–10:30. Ask reception about a private pool breakfast or a royal Thai dessert selection from ฿899 per couple.')}</p>
        <p>${tr('تمشّوا بالحديقة جنب المسبح، وخذوا قهوتكم باللوبي. ولو بدكم تطلعوا على باتونغ، اسألوا عن مواعيد باص الفندق المجاني.','Stroll by the pool and have coffee in the lobby. For Patong, ask reception for the complimentary shuttle schedule.')}</p>
        <div class="row">${ext(h.services,tr('خدمات الفندق','Hotel services'))}${ext(h.sources[2],tr('الأكل والقهوة','Hotel dining'))}</div>
      </article>
      <article class="card"><h3>${esc(L(p.name))}</h3><p>${esc(L(p.description))}</p><p>${esc(L(p.hours))}</p><strong>${esc(L(p.price))}</strong>
        <div class="row"><button class="btn sm pri" data-act="open" data-id="${p.id}">${tr('تفاصيل الورشة والحجز','Class details & booking')}</button>${favButton(p)}</div></article>
    </div>`;
  }
  function shortDrives(){
    const places=D.places.filter(p=>p.ride).sort((a,b)=>a.ride.meters-b.ride.meters);
    return `<div class="footCaution"><b>${tr('قريبة بس الأفضل سيارة','Nearby, better by car')}</b>
      ${tr('الطريق باتجاه كاليما فيه منعطفات ومقاطع بدون رصيف. المسافات تقريبية من الفندق.','The coast road towards Kalima has bends without a continuous sidewalk. Distances are estimated from the hotel.')}</div>
      <div class="walkGrid">${places.map(p=>`<article class="card walkCard driveCard" data-id="${p.id}">
        <div class="walkHeader"><button class="walkThumb" data-act="open" data-id="${p.id}" aria-label="${esc(L(p.name))}">${pic(p.photo)}</button>
          <div><div class="footStats">${footMeters(p.ride)} · ${tr('بسيارة','by car')}</div>
          <h3><button data-act="open" data-id="${p.id}">${esc(L(p.name))}</button></h3></div>${favButton(p)}</div>
        <p>${esc(L(p.description))}</p>
        <div class="row">${driveLink(p)}<button class="btn sm" data-act="open" data-id="${p.id}">${tr('الدوام والتفاصيل','Hours & details')}</button></div>
      </article>`).join('')}</div>`;
  }
  function vWalk(){
    if(map){map.remove();map=null;}
    const h=D.kalim, filters=[
      ['all',tr('الكل','All')],['short',tr('لحد ١٥ دقيقة','Up to 15 min')],
      ['same',tr('بدون قطع شارع الساحل','No coast road crossing')],
      ['fun',tr('تسلايات','Things to do')],['food',tr('أكل وقهوة','Food & coffee')],['essentials',tr('خدمات وسبا','Shops & spa')],['coast',tr('البحر والسوق','Beach & market')]
    ];
    const list=walkPlaces().filter(({foot:f,tags})=>{
      if(walking.kind==='same')return !f.across;
      if(walking.kind==='short')return f.max<=15;
      return walking.kind==='all'||f.group===walking.kind||tags.includes(walking.kind);
    });
    const far=list.findIndex(p=>p.foot.meters>=1000),cut=far<0?list.length:far;
    const goBack=ext(walkUrl(null),icon('foot')+tr('رجّعنا مشي','Walk back'),'btn sm walkBack');
    const ride=ext(walkUrl(null,'driving'),icon('hotel')+tr('رجّعنا بسيارة','Drive back'),'btn sm rideBack');
    view.innerHTML=`<section class="walkGuide">
      <div class="walkHero">${pic('p250',true)}<div><span>${tr('كاليم · فوكيت','Kalim · Phuket')}</span>
        <h1>${walkTitle()}</h1>${ext(maps(h.lat+','+h.lng)+'&query_place_id='+h.googleId,icon('pin')+'<bdi>'+esc(h.name)+'</bdi>','walkOrigin')}</div>
        <div>${walking.mode==='hotel'?`<a href="tel:${h.phone}" class="btn sm">${tr('اتصلوا بالاستقبال','Call reception')}</a>`:(walking.mode==='walk'?goBack:'')+ride}</div></div>
      <div class="seg nearModes">${[['walk',tr('مشي','On foot')],['hotel',tr('جوّا الفندق','At the hotel')],['ride',tr('بسيارة','By car')]].map(([k,label])=>
        `<button type="button" data-act="nearMode" data-mode="${k}" aria-pressed="${walking.mode===k}" class="${walking.mode===k?'on':''}">${label}</button>`).join('')}</div>
      ${walking.mode==='hotel'?hotelIdeas(h):walking.mode==='ride'?shortDrives():`
      <div class="footCaution"><b>${tr('النزلة حوالي ٣٢٠ م لشارع الساحل، والرجعة طلوع.','It’s about 320 m downhill to the coast road. The return is uphill.')}</b>
        ${tr('الأوقات للذهاب من الفندق. الرصيف مش متواصل، فاسألوا الاستقبال عن ممر آمن. إذا ما في ممر أو عبور آمن، أو بالليل والمطر، خذوا سيارة.','Times are one way from the hotel. Sidewalks have gaps. Check with reception and take a ride in rain, after dark or without a safe path or crossing.')}</div>
      <div class="walkFilters">${filters.map(([k,label])=>chip(label,'walkFilter',walking.kind===k,`data-kind="${k}"`)).join('')}</div>
      <div class="walkHeading"><b role="status">${list.length} ${tr('· الأقرب أولاً','· nearest first')}</b>
        ${window.L?`<button class="btn sm" aria-expanded="${walking.map}" data-act="walkMap">${icon('route')}${walking.map?tr('إخفاء الخريطة','Hide map'):tr('خريطة المشي','Walk map')}</button>`:''}</div>
      ${walking.map&&window.L?`<div id="walkMap" dir="ltr"></div><p id="walkKey" class="small muted">${tr('الخطوط بتبيّن الشوارع، والرصيف مش متواصل. اضغطوا على رقم لفتح المكان.','Lines trace the roads, not sidewalks. Tap a number for details.')}</p>`:''}
      <div class="walkGrid">${list.slice(0,cut).map(walkingCard).join('')}</div>
      ${far<0?'':`<h2>${tr('مسافة أطول عالساحل','Farther along the coast')}</h2>
        <p class="small muted">${tr('الأفضل توصيلة للشاطئ وتمشاية قصيرة بين البحر والبسطات.','Consider a ride to the beach and a short walk between the shore and stalls.')}</p>
        <div class="walkGrid">${list.slice(cut).map((p,i)=>walkingCard(p,cut+i)).join('')}</div>`}
      <details class="sources walkSources"><summary>${tr('كيف حسبنا المشي؟','How we estimated the walks')}</summary>
        <p>${tr('قدّرنا المسافات من دبوس مارينا غاليري على امتداد تعرّجات الطريق لأقرب مدخل أو دبوس، مع تقريب الأرقام. وقت الانتظار والعبور والمشي داخل المنتجعات إضافي. الخريطة بتفتح اتجاهات المشي في Google Maps، والرجعة من موقعكم الحالي لمارينا غاليري. الصور توضيحية.','Estimated along road bends from the Marina Gallery pin to the destination or resort entrance. Allow extra time for crossings and resort grounds. Routes open in Google Maps. Return directions start at your current location. Photos are illustrative.')}</p>
        <p>${ext('https://www.openstreetmap.org/copyright','© OpenStreetMap contributors','ref')}</p>
        ${h.sources.map(url=>ext(url,esc(new URL(url).hostname+new URL(url).pathname.slice(0,34)),'ref')).join('')}
      </details>`}</section>`;
    if(walking.mode==='walk'&&walking.map&&window.L)walkMap(list);
  }
  function walkMap(list){
    const Leaf=window.L,h=D.kalim,hotel=[h.lat,h.lng];
    map=Leaf.map('walkMap',{scrollWheelZoom:false,zoomAnimation:false,fadeAnimation:false});
    const m=map;
    Leaf.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(m);
    const pts=list.map(p=>[p.lat,p.lng]);
    m.fitBounds([hotel,...pts],{padding:[36,36],maxZoom:17,animate:false});
    h.roads.forEach((path,i)=>Leaf.polyline(path,{color:i?'#99612a':'#145650',weight:4,opacity:.8,interactive:false}).addTo(m));
    const layer=Leaf.layerGroup().addTo(m);
    function pins(){
      layer.clearLayers();
      const used=[m.latLngToLayerPoint(hotel)];
      Leaf.marker(hotel,{title:h.name,icon:Leaf.divIcon({className:'walkHotelPin',html:icon('hotel'),iconSize:[35,35]})})
        .bindPopup(ext(walkUrl(null),esc(h.name),'btn sm')).addTo(layer);
      // Keep neighbouring restaurants separately tappable and mark their actual locations.
      pts.forEach((point,i)=>{
        const at=m.latLngToLayerPoint(point);let spot=at;
        for(let n=0;n<32&&used.some(u=>u.distanceTo(spot)<36);n++){
          const radius=38*(1+Math.floor(n/8)),angle=(n%8)*Math.PI/4;
          spot=at.add(Leaf.point(radius*Math.cos(angle),radius*Math.sin(angle)));
        }
        used.push(spot);
        const pos=m.layerPointToLatLng(spot);
        if(spot!==at){
          Leaf.polyline([point,pos],{weight:1.5,color:'#314936',interactive:false}).addTo(layer);
          Leaf.circleMarker(point,{radius:3,weight:1,fillOpacity:1,color:'#123b36',interactive:false}).addTo(layer);
        }
        const p=list[i];
        Leaf.marker(pos,{title:L(p.name),icon:Leaf.divIcon({className:'numberPin',html:`<b style="background:${catColor(p.category)}">${i+1}</b>`,iconSize:[30,30]})})
          .on('click',()=>openPlace(p.id)).addTo(layer);
      });
    }
    pins();m.on('zoomend',pins);
  }


  function hotelLink(city) {
    if(city==='phuket'){
      const body=icon('hotel')+`<span>${tr('رجّعنا عالفندق','Back to our hotel')}<small>Marina Gallery · Kalim</small></span>`;
      return ext(nav(D.kalim.lat+','+D.kalim.lng)+'&destination_place_id='+D.kalim.googleId,body,'homeHotel');
    }
    const h=(store.get('notes',{})[city+'Hotel']||'').trim();
    if(!h)return '';
    const content=icon('hotel')+`<span>${tr('رجّعنا عالفندق','Back to our hotel')}<small>${esc(cityName(city))} · ${esc(h)}</small></span>`;
    let link=nav(h+', '+D.meta.cities[city].name.en+', Thailand');
    if(C.safeUrl(h)){
      const url=new URL(h);
      if(url.protocol==='https:' && !url.username && !url.password && (['maps.app.goo.gl','maps.google.com'].includes(url.hostname)||(['www.google.com','google.com'].includes(url.hostname)&&url.pathname.startsWith('/maps/'))))link=url.href;
    }
    return ext(link,content,'homeHotel');
  }
  const assumed = ()=>settings().assumed ? `<a href="#trip" class="assume">${icon('calendar')}${tr('التواريخ مقترحة · عدّلوا موعد الرحلة','Suggested dates · Edit trip dates')} ${icon('arrow')}</a>` : '';
  const fmtTime=at=>new Date(at).toLocaleString(lang==='ar'?'ar-JO-u-nu-latn':'en-GB',{timeZone:'Asia/Bangkok',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  const wxCode = c=> c===0?tr('صافٍ','Clear'):c<=2?tr('غيم خفيف','Partly cloudy'):c===3?tr('غائم','Overcast'):c<=48?tr('ضباب','Fog'):c<=82?tr('مطر','Rain'):tr('عواصف','Storms');
  const inFlight={};
  const isFresh=w=>w && Date.now()>=w.at && Date.now()-w.at<1800000;
  async function weather(city) {
    const key='wx:'+city, cache=store.get(key,null), c=D.meta.cities[city];
    if(isFresh(cache)) return cache;
    if(inFlight[city])return inFlight[city];
    inFlight[city]=(async()=>{
      const ctl=new AbortController(), limit=setTimeout(()=>ctl.abort(),8000);
      try {
        const r=await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${c.lat}&longitude=${c.lng}&current=temperature_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=Asia%2FBangkok&forecast_days=16`,{signal:ctl.signal});
        if(!r.ok)throw Error();
        const {current,daily}=await r.json();
        if(!Array.isArray(daily?.time)||!Number.isFinite(current?.temperature_2m)||!Number.isFinite(current.weather_code))throw Error();
        const w={at:Date.now(),current,daily}; store.set(key,w); return w;
      } catch { return cache; }
      finally {clearTimeout(limit);delete inFlight[city];}
    })();
    return inFlight[city];
  }
  function forecast(w,day) {
    const d=w?.daily, i=Array.isArray(d?.time)?d.time.indexOf(day):-1;
    const c=d?.weather_code?.[i], min=d?.temperature_2m_min?.[i],max=d?.temperature_2m_max?.[i], rain=d?.precipitation_probability_max?.[i];
    if(i<0||![min,max,c].every(Number.isFinite))return null;
    return {rain:c>=51 || rain>=50, text:`${wxCode(c)} · ${Math.round(min)}–${Math.round(max)}°${Number.isFinite(rain)?' · '+tr('احتمال المطر ','Rain ')+rain+'%':''}`};
  }
  const freshness=w=>(isFresh(w)?tr('تحديث','Updated'):tr('آخر بيانات محفوظة','Last saved'))+' '+fmtTime(w.at)+' · Open-Meteo';
  const noWx=(w,date)=>!w?tr('تعذّر تحميل الطقس','Weather unavailable'):date<C.thaiToday()?tr('يوم سابق','Past date'):tr('التوقعات غير متاحة لهذا التاريخ بعد','No forecast available for this date yet');
  const weatherRow=day=>`<div class="wx" data-wx="${day.city}|${day.date}">${t('weather')}…</div>`;
  async function updateWeather() {
    await Promise.all(cities.map(async city=>{
      const nodes=[...document.querySelectorAll(`[data-wx^="${city}|"]`)];
      if(!nodes.length) return;
      const w=await weather(city);
      for(const el of nodes) {
        if(!el.isConnected)continue;
        const date=el.dataset.wx.split('|')[1], f=forecast(w,date);
        if(date==='now'){
          const cur=w?.current;
          el.innerHTML=`<b>${Number.isFinite(cur?.temperature_2m)?Math.round(cur.temperature_2m)+'° · '+wxCode(cur.weather_code):tr('غير متاح','Unavailable')}</b><small>${w?esc(freshness(w)):tr('اتصلوا بالإنترنت','Check your connection')}</small>`;
        } else {
          el.innerHTML=`${icon('sun')}<span>${esc(f?.text||noWx(w,date))}${w&&f?`<small>${esc(freshness(w))}</small>`:''}</span>`;
          if(el.id==='forecast')showSuggestions(f,w);
        }
      }
    }));
  }

  // A browser can issue a one-use installation prompt before the trip data arrives.
  const standaloneMode=window.matchMedia?.('(display-mode: standalone)');
  const onHomeScreen=()=>!!(navigator.standalone||standaloneMode?.matches);
  const isAppleMobile=/iPhone|iPad|iPod/i.test(navigator.userAgent)||
    (/Macintosh|MacIntel/.test(navigator.userAgent+' '+navigator.platform)&&navigator.maxTouchPoints>1);
  let installOS=isAppleMobile?'ios':'android',pendingPrompt=null,installing=false,installed=false;
  const showInstall=()=>!installed&&!onHomeScreen();
  const homeURL=()=>new URL('./',location.href).href;
  const installButton=(style='')=>showInstall()?`<button type="button" class="installChip ${style}" data-act="install">${icon('download')}${t('install')}</button>`:'';
  function updateInstall(){
    if(!D)return;
    if(!showInstall())document.querySelectorAll('[data-act="install"]').forEach(el=>el.remove());
    if(route()==='install')vInstall();
  }
  window.addEventListener('beforeinstallprompt',e=>{
    if(!showInstall()||typeof e.prompt!=='function')return;
    e.preventDefault();pendingPrompt=e;updateInstall();
  });
  window.addEventListener('appinstalled',()=>{
    installed=true;pendingPrompt=null;updateInstall();
  });
  standaloneMode?.addEventListener?.('change',()=>{
    if(onHomeScreen())pendingPrompt=null;
    if(D&&['home','more','install'].includes(route())&&!$('#arrival').open)render();
    else updateInstall();
  });
  async function requestInstall(){
    if(installing||!showInstall())return;
    const prompt=pendingPrompt;
    if(!prompt||isAppleMobile){
      if($('#arrival').open)$('#arrival').close();
      installOS=isAppleMobile?'ios':'android';
      go('install');return;
    }
    pendingPrompt=null;installing=true;
    try{
      // Call prompt directly in the tap handler to keep the user gesture.
      const answer=await prompt.prompt();
      const result=answer||await prompt.userChoice;
      if(result?.outcome==='accepted')installed=true;
    }catch(_){
      if($('#arrival').open)$('#arrival').close();
      installOS='android';go('install');
    }finally{installing=false;updateInstall();}
  }
  async function copyInstall(){
    const input=$('#installAddress'),status=$('#copyStatus');
    try{
      await navigator.clipboard.writeText(homeURL());
      status.textContent=tr('نسختوا رابط الرحلة. افتحوه في المتصفّح.','Trip link copied. Open it in your browser.');
    }catch(_){
      input.hidden=false;input.focus();input.select();input.setSelectionRange(0,input.value.length);
      status.textContent=tr('اضغطوا مطوّلًا على الرابط واختاروا «نسخ».','Press and hold the link and choose Copy.');
    }
  }
  function vInstall(){
    const ios=installOS==='ios',native=!ios&&!isAppleMobile&&!!pendingPrompt;
    const head=`<div class="installHead"><img width="62" height="62" src="assets/apple-touch-icon.png" alt="">
      <div><small>${esc(t('brand'))}</small><h1>${showInstall()?tr('الرحلة على شاشتكم الرئيسية','Add the trip to your Home Screen'):tr('رحلتكم جاهزة','Your trip is ready')}</h1></div></div>`;
    const home=`<a class="btn ${showInstall()?'':'pri'}" href="#home">${tr('افتحوا الرحلة','Open the trip')} ${icon('arrow')}</a>`;
    if(!showInstall()){
      view.innerHTML=`<section class="installGuide">${head}<p>${tr('افتحوا الرحلة من أيقونة الخاتمين على الشاشة الرئيسية.','Look for the rings icon on your Home Screen.')}</p>${home}</section>`;
      return;
    }
    const steps=ios?[
      tr('افتحوا رابط الرحلة في سفاري (Safari).','Open the trip link in Safari.'),
      tr(`اضغطوا على «مشاركة» ${icon('share')} مباشرة أو من قائمة الصفحة.`,`Tap Share ${icon('share')} in the toolbar or page menu.`),
      tr('اختاروا «إضافة إلى الشاشة الرئيسية».','Select Add to Home Screen.'),
      tr('فعّلوا «فتح كتطبيق ويب» إذا ظهر، واضغطوا «إضافة».','Turn on Open as Web App if shown, then tap Add.')
    ]:[
      tr('افتحوا رابط الرحلة في كروم (Chrome).','Open the trip link in Chrome.'),
      tr('اضغطوا على قائمة النقاط الثلاث ⋮ جنب شريط العنوان.','Tap the three dots ⋮ by the address bar.'),
      tr('اختاروا «التثبيت وإنشاء اختصار» أو «إضافة إلى الشاشة الرئيسية»، حسب النسخة.','Choose Install and create shortcut or Add to Home screen, depending on your version.'),
      tr('اضغطوا «تثبيت» أو «إضافة» وأكّدوا الطلب.','Tap Install or Add and confirm.')
    ];
    view.innerHTML=`<section class="installGuide">${head}
      <div class="seg" aria-label="${tr('نوع الجهاز','Device')}">${[['ios','iPhone / iPad'],['android',tr('أندرويد','Android')]].map(([key,label])=>
        `<button type="button" class="${installOS===key?'on':''}" data-act="installOS" data-os="${key}" aria-pressed="${installOS===key}">${label}</button>`).join('')}</div>
      ${native?`<button type="button" class="btn pri installNow" data-act="install">${icon('download')}${tr('ثبّتوا التطبيق الآن','Install now')}</button>`:''}
      <ol class="howTo">${steps.map(line=>`<li><span>${line}</span></li>`).join('')}</ol>
      ${ios?`<p class="small muted">${tr('إذا ما لقيتوا خيار الإضافة، اختاروا «تعديل الإجراءات» بآخر قائمة المشاركة.','If the option is missing, tap Edit Actions at the bottom of the share menu.')}</p>`:''}
      <div class="installCopy"><p>${tr('فاتحين الرابط من واتساب أو تطبيق ثاني؟ انسخوه وافتحوه في','Using WhatsApp or another in-app browser? Copy the trip link and open it in')} <b>${ios?'Safari':'Chrome'}</b>.</p>
        <button type="button" class="btn sm" data-act="copyInstall">${icon('copy')}${tr('انسخوا رابط الرحلة','Copy trip link')}</button>
        <input hidden readonly dir="ltr" id="installAddress" value="${esc(homeURL())}" aria-label="${tr('رابط الرحلة','Trip link')}">
        <small id="copyStatus" role="status"></small>
      </div>${home}</section>`;
  }


  /* A single gesture starts the instrumental on mobile. Deep links skip the welcome. */
  const audioEl=$('#zaffe');
  const monogram=`<svg class="rings" viewBox="0 0 72 52" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2.8"><circle cx="26" cy="29" r="18"/><circle cx="46" cy="29" r="18"/><path d="M39 10l7-8 7 8"/></g></svg>`;
  function musicState(){
    $('#music').innerHTML=icon(audioEl.paused?'music':'pause');
    $('#music').setAttribute('aria-label',audioEl.paused?tr('شغّل الزفّة','Play entrance music'):tr('أوقف الزفّة','Pause entrance music'));
    $('#music').setAttribute('aria-pressed',String(!audioEl.paused));
  }
  function playMusic(){
    audioEl.volume=.78;
    audioEl.play().catch(()=>toast(tr('تعذّر تشغيل الزفّة. جرّبوا زر الموسيقى.','Music unavailable. Try the music button.')));
  }
  for(const e of ['play','pause','ended'])audioEl.addEventListener(e,musicState);
  $('#music').onclick=()=>audioEl.paused?playMusic():audioEl.pause();
  function welcome() {
    const a=$('#arrival');
    if(!a.showModal) return;
    a.innerHTML=`${pic('hero',true)}<div class="welcomeBody">${installButton("welcomeInstall")}${monogram}
      <div class="overline">P H U K E T　·　B A N G K O K</div>
      <h2 id="welcomeTitle">${esc(L(D.meta.couple))}</h2><p>${esc(t('dua'))}</p>
      <button class="enter" id="start" autofocus>${icon('music')} ${tr('ابدأوا الرحلة مع الزفّة','Enter with music')}</button>
      <button class="quiet" id="quiet">${tr('دخول بدون موسيقى','Enter quietly')}</button></div>`;
    function enter(withSound){
      if(withSound){audioEl.currentTime=0;playMusic();celebrate();}
      else if(!audioEl.paused)audioEl.pause();
      a.close();
    }
    a.showModal(); $('#start').onclick=()=>enter(true);$('#quiet').onclick=()=>enter(false);
  }
  function celebrate(){
    if(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return;
    const petals=document.createElement('div');petals.className='petals';petals.setAttribute('aria-hidden','true');
    petals.innerHTML=Array.from({length:35},()=>`<i style="left:${Math.random()*100}%;animation-delay:${Math.random()*1.7}s;animation-duration:${3+Math.random()*2}s"></i>`).join('');
    document.body.append(petals);setTimeout(()=>petals.remove(),7000);
  }



  const jokes=[
    ['أوّل لقمة تايلندية دمعت عين علي. براءة «لهالدرجة مبسوط إنّا تجوّزنا؟» قالها «آه حبيبتي، وناديلي تبع الميّ الله يرضى عليكي».','Ali teared up after the first bite. “That happy we got married?” asked Baraa. “Yes, darling. Could you get the guy with the water?”'],
    ['رجعوا من السوق بثمان أكياس وشنطة سفر جديدة. لهسّا مش متذكّرين مين اقترح يفوتوا يفكّوا الألف.','Eight shopping bags and one new suitcase later, neither of them can remember who went in to break a thousand-baht note.'],
    ['شغّلوا الزفّة بالتوك توك. عند أوّل إشارة صار وراهم سبع تكاتك وواحد نصّه برّا الشبّاك بصوّر!','They played their wedding music in a tuk-tuk. By the first red light, seven more had joined the procession.'],
    ['علي «براءة، احكيلي كلمة بتخلّي قلبي يدقّ بسرعة». قالتله «الجوازات معك، صح؟»','“Baraa, say something that makes my heart race.” “You’ve got the passports, right?”'],
    ['الاستقبال سألهم «بدكم نصحّيكم عالسبعة؟» حكوا «يا ريت، وإذا قلنا صحينا لا تصدّقونا».','“Would you like a wake-up call at seven?” “Yes, please. And if we say we’re up, don’t believe us.”'],
    ['براءة «علي، احكيلي إشي حلو بالتايلاندي». فرجاها عالتلفون «تمّ إلغاء رسوم التوصيل».','“Say something sweet in Thai, Ali.” He showed her the translation for “Free delivery”.'],
    ['سألهم السواق «شهر عسل؟» قالوا «آه، كيف عرفت؟» قال «من المطار للفندق كل واحد فيكم حكى للثاني تفضّل اقعد عالشبّاك».','“Honeymoon?” asked the driver. “How did you know?” “You spent the whole ride offering each other the window seat.”'],
    ['يا علي، لما براءة تحكي «صورة وحدة» صوّر ١٢. هي بتختار الوحدة!','Ali, when Baraa says “just one photo”, take twelve. She gets to pick the one!'],
    ['براءة، إذا علي ضيّع الطريق، سمّوها جولة في الأزقّة المخفية.','Baraa, if Ali gets lost, call it a tour of the hidden lanes.'],
    ['علي وبراءة، أول اتفاقية دولية بينكم… مين إله آخر لقمة مانجا؟','Your first international treaty together… who gets the last bite of mango?'],
    ['تحدّي اليوم لعلي وبراءة… صورة غروب وحدة يكون الأفق فيها مستقيم.','Today’s challenge for Ali and Baraa… one sunset photo with a straight horizon.'],
    ['اتفقوا مين يصحّي الثاني للشروق، وبعدين حطّوا منبّه ثالث يصحّيكم انتوا الاثنين.','Decide who wakes whom for sunrise. Then set a third alarm to wake you both.'],
    ['علي، إذا سمعت «خلّينا نطلّ عالسوق بس» اشحن الموبايل وخذ معك مي.','Ali, if you hear “Let’s just peek inside the market,” charge your phone and pack water.'],
    ['براءة، إذا علي قال «أنا شبعت»، اطلبي ملعقتين للحلو برضه.','Baraa, if Ali says he’s full, order two dessert spoons anyway.'],
    ['أول اختبار للتفاهم الزوجي… اختاروا مطعم بدون ما حدا يحكي «زي ما بدّك».','First honeymoon challenge… pick dinner without either of you saying “Whatever you want.”'],
    ['إذا اشتريتوا شنطة عشان تحطّوا فيها الهدايا، الشنطة نفسها هدية. هيك الحساب أسهل.','A new suitcase to carry the gifts counts as a gift too. Honeymoon maths!'],
    ['علي وبراءة، جرّبوا تقولوا اسم المحطة بالتايلندي. اللي يضحك أول بعزم الثاني على قهوة.','Try saying the next stop in Thai. First one to laugh buys coffee.'],
    ['قالوا شهر العسل بمرّ بسرعة… إلا آخر خمس دقايق قبل ما يسكّر المول.','They say honeymoons fly by. Except those last five minutes before the mall closes.']
  ];
  const tigerJokes=[
    ['لسلامة النمور، الرجاء عدم الاقتراب من العرسان. آخر نمر قرّب مسّكوه التلفون وحكوله «بالطول يا غالي، وخلّي رجلينا يبيّنوا!»','For the tigers’ safety, please keep them away from the newlyweds. The last one got handed a phone. “Portrait mode, buddy. Get our feet in too!”'],
    ['الرجاء عدم تخويف النمور. مين شغّل زغاريد خالتو عالسبيكر؟','Please don’t frighten the tigers. Who put Auntie’s wedding ululations on speaker?'],
    ['بعد الصورة رقم ٤٧، النمر حكى للمصوّر «فرجيهم الصور قبل ما يروحوا، مبارح رجعولي من الفندق!»','After photo 47 the tiger told the photographer, “Let them check these before they go. Yesterday they came all the way back from the hotel!”'],
    ['براءة سألت «علي، ليش النمر مغمّض؟» قالها «هسّا دوري أنا أطلع حلو، كل مرة هو!»','“Ali, why are the tiger’s eyes closed?” “It’s my turn to look good in a photo, Baraa. He gets every other one!”'],
    ['الرجاء من النمور عدم التحديق بعلي وبراءة. عرسان يا جماعة، صلّوا عالنبي!','Tigers, please stop staring at Ali and Baraa. They just got married. Give them some privacy!'],
    ['علي قال «براءة، حاسس النمر بعرفني». قالتله «طبيعي، من مبارح وإنت فاتح صورته عشان تقلّد وقفته!»','“Baraa, I think the tiger knows me.” “Well, Ali, you’ve been studying his pictures since yesterday to get that pose right!”']
  ];
  // The place-specific punchline comes first, followed by more honeymoon jokes.
  const localJokes={
    'kalim-ali':['المدرّب «مين فيكم علي؟» العريس رفع إيده. المدرّب رفع إيده. براءة «ممتاز، واحد يدرّبني وواحد يصوّرني!»','The coach asks who’s Ali. Two hands go up. “Perfect,” says Baraa. “One to coach me and one to film me!”'],
    'kalim-iron-bot':['براءة «علي، هاد الروبوت بحمل ٣٠٠ كيلو!» علي «ممتاز، خليه ييجي معنا عالسوق».','“Ali, this robot can lift 300 kilos!” “Great. Let’s take it shopping.”'],
    'kalim-sea-cliff':['عملوا لبعض أساور وكتبوا عليها تاريخ العرس. علي لبسها فوراً… أخيراً تذكير ما بتخلص بطاريته!','They put their wedding date on the bracelets. Ali finally has a reminder that never needs charging.'],
    'kalim-711':['علي «براءة، شو ناقصنا من السفن إليفن؟» ردّت «بس ميّ». عند الرجعة عالطلعة اكتشف إنّها قصدها للكتيبة كلّها.','“What do we need, Baraa?” “Just water.” Halfway up the hill, Ali realised she meant for the whole neighbourhood.'],
    'kalim-seascape':['كل واحد رسم نصّ اللوحة. البحر عند علي هادي وعند براءة في موج. طلع علي ناسي يشيل الورقة عن نصّه.','They each painted half the bay. Baraa painted waves. Ali called his half a sea of calm. The paper was still blank.'],
    'baan-teelanka':['براءة «علي، وين تلفوني؟» قالها «برنّ تحت الكنباية… استنّي أجيب السلّم!»','“Ali, where’s my phone?” “It’s ringing under the sofa. Hang on, I’ll get the ladder!”'],
    'plane-747-cafe':['أوّل ما قعد علي بقمرة القيادة فتح الشبّاك وصاح «عمّان عمّان! ضايل واحد وبنمشي!»','Ali sat in the cockpit and went straight into minibus mode. “Amman, Amman! One more passenger and we’re off!”'],
    'ma-doo-bua':['أول ما بعثوا صورة الدرون عَ جروب العيلة، إجى الردّ «ما شاء الله، مين هدول؟ قرّبوا شوي».','The first reply to their drone shot in the family chat was “Beautiful! Who are those two? Zoom in a bit.”'],
    'barada-chocolate':['براءة كتبت عاللوح «إلى حبيبي علي». وصل لعلي «إلى» بس.','Baraa wrote “To my darling Ali” on the chocolate bar. By the time he got it, all it said was “To”.'],
    'eagle-go-kart':['علي سبق براءة بلفّة كاملة. طلع ناسي يوقف عند خط النهاية، وبراءة من زمان بتشرب قهوة.','Ali did a whole extra lap. He missed the finish line. Baraa was already having coffee.'],
    'dino-park-mini-golf':['إذا ضاعت الطابة، قولوا للموظف «آخر مرة شفناها كان الديناصور مسكّر تمّه».','If you lose the ball, tell the staff “Last time we saw it, that dinosaur had its mouth shut.”'],
    'amorn-pearl-farm':['علي سأل «قدّيش بدها اللؤلؤة لتجهز؟» قالت براءة «على راحتها، منرجع السنة الجاي».','“How long does a pearl take?” asked Ali. “No rush,” said Baraa. “We’ll come back next year.”'],
    'tanja-souvenirs':['الرسمة طلعت بتجنّن. ضلّ بس يتّفقوا إذا هي غروب شمس ولا صحن حمّص.','The painting is gorgeous. They just need to agree whether it’s a sunset or a plate of hummus.'],
    'hello-phuket-costumes':['براءة «كيف طالعين؟» علي «زي الملوك، بس الملك صارله نص ساعة بدو حدّا يفكّله الزر».','“How do we look?” “Like royalty. The king’s been waiting half an hour for someone to undo this button.”'],
    'wat-arun-penake':['الأهل شافوا صور الزيّ التايلاندي. أوّل اتصال «عملتوا عرس ثاني وما عزمتونا؟»','The family saw their Thai portraits and called. “You had a second wedding and didn’t invite us?”'],
    'artist-house-bangkok':['براءة خلصت السوارة. علي لسه بلمّ أوّل سبع خرزات من تحت الطاولة.','Baraa finished her bracelet. Ali’s still retrieving the first seven beads from under the table.'],
    'space-time-cube':['علي نادى «براءة وينك؟» ردّت عليه ٣٢ براءة «هون!»','Ali called, “Baraa, where are you?” Thirty-two Baraas answered, “Here!”'],
    'jurassic-asiatique':['الديناصور زأر. علي «ما خفت، بس حبيت أشوف إذا باب الطوارئ شغّال».','The dinosaur roared. Ali explained, “I wasn’t scared. Just checking the emergency exit.”'],
    'le-petit-chef':['براءة همست «علي، الشيف صغير هيك؟» قالها «آه، إن شاء الله الفاتورة من نفس العيلة».','“Ali, is the chef really that tiny?” “Yeah. Let’s hope the bill runs in the family.”'],
    'erawan-museum':['الفيل عنده ثلاث روس. سألوه «شو بدّك تتغدّى؟» الثلاثة حكوا «أي إشي».','The elephant has three heads. They asked what he wanted for lunch. All three said “Anything.”'],
    'ancient-city':['لفّوا تايلاند كلّها بالبسكليت. هسّا بدهم تاكسي يرجّعهم لمحل تأجير البسكليت.','They cycled across Thailand. Now they need a taxi back to the bike rental.'],
    'chocolate-ville':['براءة «منصوّر نفس الصورة قبل الغروب وبعده». علي «طيب بقدر أقعد بين الصورتين؟»','“Same photo before and after sunset,” said Baraa. “Can I sit down in between?” asked Ali.'],
    'maeklong-railway-market':['براءة «علي، اسأله آخِره قديش». رجع مبسوط «لحّقنا، ضايل قطارين!»','“Ali, ask about the last price.” He came back beaming. “We’re in luck! We’ve got two trains left.”'],
    'kame-homu-silver-rings':['علي حفر بالخاتم «للأبد». براءة حفرت «مقاس ٥٤» عشان ما يضلّ يسألها كل عيد.','Ali engraved “Forever”. Baraa engraved “Size 54” so he’d stop asking every anniversary.'],
    'first-aid-kiss-siam':['سمّوا عطركم «خمس دقايق وبنطلع». معروف إنّه بثبت ساعات.','Name your perfume “Ready in Five Minutes”. That one lasts for hours.'],
    'hong-by-starlight':['علي وبراءة اتّفقوا يجدّفوا سوا. من قوّة التفاهم، كل واحد جدّف عكس الثاني ورجعوا عالرصيف.','Ali and Baraa decided to paddle together. Perfect timing, opposite directions. Welcome back to the dock!'],
    'carnival-magic-kamala':['علي صوّر الألعاب النارية كلّها. براءة فتحت الفيديو لقت وجه علي وهو بحكي «وااااو» دقيقتين ونص.','Ali filmed the entire fireworks show. Baraa got two and a half minutes of his face going “Woooow”.']
  };
  function quipsFor(key){
    if(key==='tigers')return tigerJokes;
    if(!Object.hasOwn(localJokes,key))return [];
    const i=Object.keys(localJokes).indexOf(key)%jokes.length;
    return [localJokes[key],...jokes.slice(i),...jokes.slice(0,i)];
  }
  function placeBanter(key){
    const tiger=key==='tigers'||(byId[key]&&isTiger(byId[key]));
    const group=quipsFor(tiger?'tigers':key);
    if(!group.length)return '';
    const start=key==='tiger-kingdom-kathu'?1:key==='tiger-park-chalong'?2:0;
    return `<aside class="joke placeBanter" data-group="${tiger?'tigers':key}" data-index="${start}">
      <span aria-hidden="true">${tiger?'🐯':'😄'}</span><div><b>${tiger?tr('من دفتر شكاوى النمور','The tigers’ complaints book'):tr('بين علي وبراءة','Just between you two')}</b>
        <p aria-live="polite">${esc(tr(...group[start]))}</p>
        <button type="button" data-act="nextQuip">${tr('كمان وحدة','One more')} ${icon('arrow')}</button>
      </div></aside>`;
  }
  function nextQuip(button){
    const aside=button.closest('.placeBanter'),key=aside.dataset.group;
    const group=quipsFor(key);
    const n=(Number(aside.dataset.index)+1)%group.length;
    aside.dataset.index=n;
    aside.querySelector('p').textContent=tr(...group[n]);
  }


  let jokeIndex=0;
  function banter(d){
    jokeIndex=allDays().findIndex(x=>x.date===d.date)%jokes.length;
    return `<aside class="joke">${icon('heart')}<div><b>${tr('بين علي وبراءة','Just between you two')}</b>
      <p id="punchline" aria-live="polite">${tr(...jokes[jokeIndex])}</p>
      <button data-act="joke">${tr('كمان وحدة','One more')}</button>　<button data-act="draw">${tr('مين عليه القهوة؟','Who buys coffee?')}</button></div></aside>`;
  }

  const collections = [
    ['shopping','تسوّق وهدايا','Shopping','p260','e000',['shopping','market']],
    ['dining','مطاعم وقهوة','Food & coffee','p040','p041',['halal_food','cafe','food']],
    ['fun','تجارب للاثنين','Experiences','e070','p121',['activity','romantic','wellness','daytrip']],
    ['walks','مشي وطبيعة','Walks & nature','p091','p111',['walk','nature','viewpoint']],
    ['romance','لحظات للعرسان','For two','p270','p020',[]],
    ['sights','بحر وجزر','Sea & islands','hero','p210',['island','beach']]
  ];
  // The same collection feeds the home banner, city maps and day suggestions.
  const allGroups=[...collections,['unusual','فعاليات غريبة','Unusual experiences','tiger0','neon0',[]]];
  const unusualName=()=>tr('فعاليات غريبة','Unusual experiences');
  const isTiger=p=>p.tags.includes('tiger');
  const unusual=()=>D.places.filter(p=>p.tags.includes('unusual'));
  const choices={city:'all',kind:'all',last:''};
  function adventureBanner(){
    return `<a class="wild" href="#unusual">${pic('tiger0',true)}
      <span class="wildCopy"><small>${tr('فوكيت وبانكوك','Phuket & Bangkok')} · ${unusual().length} ${tr('تجربة','ideas')}</small>
      <strong>${unusualName()}</strong><span>${tr('تصوير مع النمور، بيت مقلوب وقهوة بطيّارة','Tiger photos, an upside-down house & coffee on a plane')}</span>
      <b>${tr('اكتشفوها سوا','Explore together')} ${icon('arrow')}</b></span></a>`;
  }
  function tigerAdvice(){
    return `<aside class="tigerNote"><strong>${tr('صوّروا من خلف الحاجز','Take photos from behind a barrier')}</strong>
      ${tr('لسلامتكم ورفقاً بالنمور، اختاروا المشاهدة بدون لمس أو دخول الحظيرة. وجود المدرّب ما بيلغي الخطر.','For your safety and the tigers’ welfare, avoid touching tigers or entering enclosures. A handler cannot eliminate the risk.')}</aside>`;
  }
  function partyDates(){
    const p=byId['carnival-magic-kamala'],today=C.thaiToday();
    const dates=allDays().filter(d=>d.city==='phuket'&&d.date>=today&&p.fireworks?.includes(d.date));
    if(!dates.length)return '';
    return `<button class="firework" data-act="open" data-id="${p.id}">${pic(p.photo)}
      <span><strong>${tr('ألعاب نارية في كرنفال ماجيك','Carnival Magic fireworks')}</strong>
      <small>${dates.map(d=>esc(fmtDate(d.date))).join(' · ')}　${tr('فوكيت','Phuket')}</small></span>${icon('arrow')}</button>`;
  }
  function adventureList(){
    return unusual().filter(p=>(choices.city==='all'||choices.city===p.city)&&
      (choices.kind==='all'||p.tags.includes(choices.kind)))
      .sort((a,b)=>Number(!!b.reviewedOn)-Number(!!a.reviewedOn));
  }
  const wildLabel=k=>({all:tr('الكل','All'),photos:tr('تصوير','Photos'),craft:tr('بإيدكم','Crafts'),indoor:tr('أماكن مغلقة','Indoors')})[k];
  function vUnusual(){
    const picks=adventureList(),tigers=picks.filter(isTiger),others=picks.filter(p=>!isTiger(p));
    const parts=['all','photos','craft','indoor'];
    const areas=choices.city==='all'?cities:[choices.city];
    view.innerHTML=`<div class="adventures">
      <div class="wild wildTop">${pic('tiger0',true)}<div class="wildCopy">
        <small>${tr('علي وبراءة · تايلاند','Ali & Baraa · Thailand')}</small>
        <h1>${unusualName()}</h1>
        <span>${tr('شو رأيكم كل واحد يختار للثاني مغامرة؟','How about picking an adventure for each other?')}</span></div></div>
      <div class="seg">${['all',...cities].map(c=>`<button data-act="wildCity" data-city="${c}" aria-pressed="${choices.city===c}" class="${choices.city===c?'on':''}">${c==='all'?tr('المدينتين','Both cities'):cityName(c)}</button>`).join('')}</div>
      <div class="wildFilters">${parts.map(k=>chip(wildLabel(k),'wildKind',choices.kind===k,`data-kind="${k}"`)).join('')}</div>
      <div class="wildTools">
        <button class="btn pri sm" data-act="wildPick">${icon('compass')}${tr('فاجئنا','Surprise us')}</button>
        ${areas.map(c=>`<button class="btn sm" data-act="wildMap" data-city="${c}">${icon('pin')}${cityName(c)} ${tr('عالخريطة','map')}</button>`).join('')}
      </div>
      <p class="small muted wildCount" role="status">${picks.length} ${tr('تجربة · الأسعار تقريبية، تأكّدوا منها قبل الحجز.','ideas · Estimated prices. Confirm before booking.')}</p>
      ${tigers.length?`<h2>${tr('تصوير مع النمور في فوكيت','Tiger photos in Phuket')}</h2>
        ${placeBanter('tigers')}${tigerAdvice()}<div class="grid tigerPair">${tigers.map(p=>placeCard(p,true)).join('')}</div>`:''}
      ${picks.some(p=>p.fireworks)?partyDates():''}
      ${areas.map(city=>{
        const local=others.filter(p=>p.city===city);
        return local.length?`<h2>${cityName(city)} <small>· ${tigers.length&&city==='phuket'?tr('أفكار ثانية','More ideas'):tr('اختياراتنا','Our picks')}</small></h2>
          <div class="grid">${local.map(p=>placeCard(p,true)).join('')}</div>`:'';
      }).join('')}
      <p class="src">${tr('تحديث الفعاليات ٢٢ ديسمبر ٢٠٢٦ · المصادر داخل تفاصيل كل مكان.','Experiences updated 22 December 2026 · See each place for sources.')}</p>
    </div>`;
  }


  const groupName=g=>g[0]==='sights'&&S.city==='bangkok'?tr('ثقافة ومعابد','Culture'):tr(g[1],g[2]);
  const matches=(g,p)=>g[0]==='unusual'?p.tags.includes('unusual'):g[0]==='romance'?p.honeymoon:g[0]==='sights'&&p.city==='bangkok'?p.category==='culture':g[5].includes(p.category) || (g[0]==='walks'&&p.tags.includes('walk'));
  const groupList=()=>collections.map(g=>`<button class="collection" data-act="group" data-group="${g[0]}">${pic(g[S.city==='phuket'?3:4])}<strong>${groupName(g)}</strong><small>${D.places.filter(p=>p.city===S.city&&matches(g,p)).length} ${tr('مكان','places')}</small></button>`).join('');
  const segment=()=>`<div class="seg">${cities.map(c=>`<button type="button" aria-pressed="${S.city===c}" class="${S.city===c?'on':''}" data-act="city" data-city="${c}">${esc(cityName(c))}</button>`).join('')}</div>`;
  const sectionTitle=(title,href,label)=>`<div class="heading"><h2>${esc(title)}</h2>${href?`<a href="#${href}">${esc(label)} ${icon('arrow')}</a>`:''}</div>`;
  const shortcuts=()=>`<div class="quick">${[
    ['halal','food',tr('حلال','Halal')],['halal-mosques','moon',t('quickMosque')],['money','money',tr('مصاريف','Expenses')],['journal','camera',tr('ذكرياتنا','Journal')],
    ['phrases','chat',t('quickPhrases')],['trip','hotel',tr('حجوزاتنا','Bookings')],['favs','heart',tr('المفضلة','Saved')],['info-sos','sos',t('quickSOS')]
  ].map(([url,k,title])=>`<a href="#${url}">${icon(k)}${title}</a>`).join('')}</div>`;
  function prayersNow(){
    const status=$('#prayerStatus');if(!status)return;
    const c=D.meta.cities[S.city],today=C.thaiToday(),pt=C.prayerTimes(today,c.lat,c.lng,7), now=C.thaiHours();
    const next=['fajr','dhuhr','asr','maghrib','isha'].find(x=>pt[x]>now);
    const time=next?pt[next]:C.prayerTimes(C.addDays(today,1),c.lat,c.lng,7).fajr;
    status.innerHTML=`<b>${t(next||'fajr')} <bdi>${C.hhmm(time)}</bdi></b><small>${next?'':tr('غداً · ','Tomorrow · ')}${tr('الوقت الآن','Local time')} <bdi>${C.hhmm(now)}</bdi></small>`;
    $('#allPrayer').innerHTML=prayerBlock(S.city,today);
  }
  function vHome(){
    const ti=todayInfo(), d=todayCityDay(), active=ti.state==='on'&&ti.city===S.city;
    const label=active?t('dayOf')(ti.n,ti.total):ti.state==='before'?t('before')+' '+ti.left+' '+t('days'):ti.state==='after'?t('after'):cityName(S.city);
    const done=planEdits().done[d.date]||[],items=dayItems(d);
    view.innerHTML=`<section class="hero">${pic(S.city==='phuket'?'hero':'p021',true)}
      ${installButton("heroInstall")}
      <div class="hero-copy"><p class="hero-kicker">${tr('شهر العسل في تايلاند','OUR THAI HONEYMOON')}</p>
      <h1>${esc(L(D.meta.couple))}</h1><p>${tr('فوكيت وبانكوك','Phuket & Bangkok')}　·　${esc(label)}</p></div>
      <button type="button" class="replay" data-act="welcome" aria-label="${tr('إعادة الدخلة','Replay welcome')}">${monogram}</button></section>
      ${adventureBanner()}
      <div class="homeBar">${segment()}${hotelLink(S.city)}</div>
      ${S.city==='phuket'?walkEntry():''}
      <div class="statusRow">
      <a href="#suggest" data-select="${d.date}">${icon('sun')}<div>${t('weather')} · ${cityName(S.city)}<div data-wx="${S.city}|now">…</div></div></a>
      <a href="#halal">${icon('moon')}<div>${t('nextPrayer')}<div id="prayerStatus"></div></div></a></div>
      ${assumed()}
      ${sectionTitle((active?t('todayPlan'):tr('برنامج','Plan'))+' · '+fmtDate(d.date),'plan',t('openPlan'))}
      <div class="dayPreview">${items.map(({id},i)=>{
        const p=byId[id];
        return `<button class="peek ${done.includes(id)?'visited':''}" data-act="open" data-id="${id}">${pic(p.photo)}<span>${done.includes(id)?'✓':i+1}</span>
          <b>${esc(L(p.name))}</b><small>${esc(fmtMin(p.minutes))} · ${esc(catName(p.category))}</small></button>`;
      }).join('')||esc(t('freeNote'))}</div>
      <div class="dual"><a class="btn pri" href="#suggest" data-select="${d.date}">${icon('compass')}${tr('شو نعمل اليوم؟','Find an outing')}</a><button class="btn" data-act="daymap" data-date="${d.date}">${icon('route')}${tr('خريطة اليوم','Day map')}</button></div>
      ${banter(d)}
      ${sectionTitle(tr('اكتشفوا ','Explore ')+cityName(S.city),'places',tr('كل الأماكن','All places'))}
      <div class="collections">${groupList()}</div>
      <a href="#outings" class="feature">${pic(S.city==='phuket'?'p071':'p121')}<span><b>${tr('طلعات جاهزة للاثنين','Dates for two')}</b><small>${tr('محطات متقاربة بترتيب مقترح','Nearby stops in a suggested order')}</small></span>${icon('arrow')}</a>
      ${sectionTitle(tr('خلال الرحلة','Trip essentials'))}${shortcuts()}
      <h2>${t('prayer')} · ${cityName(S.city)}</h2><div id="allPrayer"></div>
      <footer class="src">${esc(t('checked'))} · <a href="#credits">${tr('عن الصور والمصادر','Photos and sources')}</a></footer>`;
    S.planDate=d.date;prayersNow();updateWeather();
  }

  const favButton=p=>`<button class="heartBtn" data-act="fav" data-id="${p.id}" aria-label="${esc(t('fav')+' '+L(p.name))}" aria-pressed="${isFav(p.id)}">${icon('heart')}</button>`;
  const details=p=>`<div class="badges">${halalBadge(p)}${p.honeymoon?`<span class="badge love">${t('love')}</span>`:''}${p.booking?`<span class="badge warn">${t('book')}</span>`:''}<span class="badge">${esc(fmtMin(p.minutes))}</span></div>`;
  const caption=p=>p.specific?tr('صورة للمكان','On location'):tr('صورة تعبيرية','Illustrative photo');
  const distance=p=>S.near&&pinned(p)?' · '+C.km(S.near,p).toFixed(1)+tr(' كم خط مستقيم',' km direct'):'';
  function placeCard(p,showRate=false){
    return `<article class="card place" data-id="${p.id}">
      <div class="photo"><button aria-label="${esc(L(p.name))}" data-act="open" data-id="${p.id}">${pic(p.photo)}<small>${caption(p)}</small></button>${favButton(p)}</div>
      <div class="meta">${esc(catName(p.category))} · <bdi>${esc(p.area||cityName(p.city))}</bdi>${distance(p)}</div>
      <h3><button type="button" data-act="open" data-id="${p.id}">${esc(L(p.name))}</button></h3>
      ${details(p)}<p>${esc(L(p.description))}</p>
      ${showRate&&p.price?`<div class="wildRate">${esc(L(p.price))}</div>`:''}
      <div class="actions"><button class="btn pri sm" data-act="open" data-id="${p.id}">${tr('التفاصيل','Details')}</button>
      ${ext(dirUrl(p),icon('pin')+dirLabel(p))}<button class="btn sm" data-act="add" data-id="${p.id}">${icon('plus')} ${t('addDay')}</button></div></article>`;
  }
  let lastFocus=null,carousel=[];
  function sheet(html){
    if($('#sheet').hidden)lastFocus=document.activeElement;
    $('#sheetBody').innerHTML=html;$('#sheet').hidden=false;$('.sheet-card').scrollTop=0;
    for(const s of ['.top','#view','#tabs'])$(s).inert=true;
    $('#sheetClose').focus({preventScroll:true});
  }
  function closeSheet(){
    if($('#sheet').hidden)return;
    $('#sheet').hidden=true;$('#sheetBody').replaceChildren();
    for(const s of ['.top','#view','#tabs'])$(s).inert=false;
    lastFocus?.focus?.({preventScroll:true});lastFocus=null;
  }
  function picker(p){
    const days=allDays().filter(d=>d.city===p.city);
    return `<label class="f">${t('addDay')} · ${cityName(p.city)}
      <select id="addDaySel"><option value="">${tr('اختاروا يوم الزيارة','Choose a day')}</option>${days.map(d=>{
        const exists=dayItems(d).some(x=>x.id===p.id), unavailable=!P.available(p,d.date);
        return `<option value="${d.date}" ${exists||unavailable?'disabled':''}>${esc(fmtDate(d.date))} ${exists?'✓':unavailable?tr('خارج الموعد','Unavailable'):''}</option>`;
      }).join('')}</select></label>`;
  }
  function addToDay(date,ids,replace=false){
    const d=allDays().find(day=>day.date===date);
    if(!d||ids.some(id=>byId[id]?.city!==d.city||!P.available(byId[id],date)))return;
    if(!editPlan(e=>{
      if(replace){e.hidden[date]=dayItems(d).map(x=>x.id); e.added[date]=[];e.order[date]=ids.slice();}
      for(const id of ids){
        for(const g of P.groups(d)){
          const option=g.options.findIndex(o=>o.ids.includes(id));
          if(option>=0)(e.choices[date]??={})[g.key]=option;
        }
        e.hidden[date]=(e.hidden[date]||[]).filter(i=>i!==id);
        if(!d.template?.items.includes(id)&&!(e.added[date]||[]).includes(id))(e.added[date]??=[]).push(id);
      }
    }))return;
    S.planDate=date;closeSheet();toast(t('added')+' · '+fmtDate(date));
    if(['home','plan','suggest'].includes(route()))render();
  }
  function openPlace(id,mode='details'){
    const p=byId[id];if(!p)return;
    if(mode!=='next'){
      const visible=[...view.querySelectorAll('[data-act="open"][data-id]')].map(b=>b.dataset.id);
      carousel=[...new Set(visible.includes(id)?visible:[id])].filter(i=>byId[i]);
    }
    const pos=carousel.indexOf(id);
    const sourceLinks=[...new Set([p.source,p.website,...(p.sources||[])].map(C.safeUrl).filter(Boolean))];
    const row=(title,txt)=>txt?`<p class="kv"><b>${esc(title)}　</b><bdi>${esc(txt)}</bdi></p>`:'';
    sheet(`<div class="detailMedia">${pic(p.photo,true)}<small>${caption(p)}</small>
      ${carousel.length>1?`<div class="paging"><button class="round" data-act="browse" data-index="${pos-1}" aria-label="${tr('السابق','Previous')}">‹</button><bdi>${pos+1} / ${carousel.length}</bdi><button class="round" data-act="browse" data-index="${pos+1}" aria-label="${tr('التالي','Next')}">›</button></div>`:''}</div>
      <div class="detailHead"><h2 id="sheetTitle">${esc(L(p.name))}</h2>${favButton(p)}</div>
      <div class="muted small">${esc(catName(p.category))} · ${esc(cityName(p.city))} · ${esc(p.area)}${distance(p)}</div>
      ${details(p)}<div class="actions">${ext(dirUrl(p),icon('pin')+dirLabel(p),'btn pri')}${pinned(p)?`<button class="btn" data-act="pin" data-id="${id}">${icon('route')}${t('tabMap')}</button>`:''}
      ${ext(maps(query(p)),tr('صور المكان على Google','Google photos & reviews'),'btn sm')}</div>
      ${p.mapOptions?`<p class="small">${tr('اختاروا الموقع المقصود وتأكدوا منه قبل الانطلاق','Choose the correct location before leaving')}</p><div class="row">${p.mapOptions.map(v=>ext(maps(v+', Bangkok, Thailand'),icon('pin')+esc(v))).join('')}</div>`:''}
      ${isTiger(p)?tigerAdvice():''}${walkDetails(p)}
      ${picker(p)}
      ${placeBanter(p.id)}
      <p>${esc(L(p.description))}</p>${p.tip?`<p class="note">${esc(L(p.tip))}</p>`:''}
      ${row(t('hours'),L(p.hours))}${row(t('price'),L(p.price))}
      ${row(tr('عن الحلال','Halal information'),L(p.halalEvidence))}
      ${p.tags.includes('unusual')&&sourceLinks.length?ext(sourceLinks[0],tr('راجعوا الأسعار والتفاصيل','Check prices and details')+icon('arrow'),'btn sm'):''}
      ${offshore(p)?`<p class="note">${tr('الدبوس للوجهة البحرية. ثبّتوا الرصيف أو نقطة التجمّع مع المنظّم قبل الانطلاق.','This pin is offshore. Confirm the pier or meeting point with the operator first.')}</p>`:''}
      <p dir="ltr" class="small muted">${esc(p.address)}</p>
      ${!pinned(p)?`<p class="small muted">${esc(t('noCoords'))}</p>`:''}
      <details class="sources"><summary>${tr('المصادر وصاحب الصورة','Sources & photographer')}</summary>${sourceLinks.map(u=>ext(u,esc(new URL(u).hostname),'ref')).join('')}${credit(p.photo)}</details>`);
    $('#addDaySel').onchange=e=>{if(e.target.value)addToDay(e.target.value,[id]);};
    if(mode==='add')$('#addDaySel').focus();
    let origin=null;
    const media=$('.detailMedia');
    media.ontouchstart=e=>{origin=e.touches[0].clientX;};
    media.ontouchend=e=>{const dx=e.changedTouches[0].clientX-origin;if(origin!==null&&Math.abs(dx)>55&&carousel.length>1)browse(pos+(dx>0?1:-1)*(lang==='ar'?1:-1));origin=null;};
  }
  const browse=n=>openPlace(carousel[(n+carousel.length)%carousel.length],'next');
  const credit=name=>{const a=D.photos[name];return ext(a.url,'Unsplash · '+esc(a.author),'ref');};
  function vCredits(){
    view.innerHTML=`<h2>${tr('صور الرحلة','Travel photography')}</h2><p>${tr('الصور التعبيرية توضّح طبيعة التجربة. شوفوا صور الزوّار من رابط Google في بطاقة المكان.','Illustrations convey the type of experience. Open Google in a place card for visitor photos.')}</p>
    ${ext('https://unsplash.com/license','Unsplash License')} <a href="#info">${t('sources')}</a>
    <div class="credits">${Object.keys(D.photos).map(k=>`<div>${pic(k)}${credit(k)}</div>`).join('')}</div>`;
  }


  /* Discovery and map share city, filters, search, favourites and day selection. */
  let map=null,layer=null,wildKind='all';
  function clearFilters(){wildKind='all';Object.assign(S,{group:'',cat:'all',q:'',date:'',pin:'',couples:false,indoor:false});}
  function results(){
    const g=allGroups.find(x=>x[0]===S.group);
    const norm=s=>s.toLowerCase().replace(/[ً-ٔـ]/g,'').replace(/[أإآ]/g,'ا').replace(/ة/g,'ه');
    const q=norm(S.q.trim()).split(/\s+/);
    const d=allDays().find(d=>d.date===S.date), source=d?dayItems(d).map(x=>byId[x.id]):D.places;
    let ps=source.filter(p=>p.city===S.city&&(!S.pin||p.id===S.pin)&&(!g||matches(g,p))&&
      (S.group!=='unusual'||wildKind==='all'||p.tags.includes(wildKind))&&
      (S.cat==='all'||S.cat===p.category)&&(!S.couples||p.honeymoon)&&(!S.indoor||P.covered(p))&&
      (S.group!=='saved'||isFav(p.id))&&q.every(term=>norm([p.name.ar,p.name.en,p.description.ar,p.description.en,p.area,p.address,...p.tags].join(' ')).includes(term)));
    if(S.near&&!d)ps.sort((a,b)=>Number(pinned(b))-Number(pinned(a))||(pinned(a)&&pinned(b)?C.km(S.near,a)-C.km(S.near,b):0));
    return ps;
  }
  const chip=(label,a,active,attr='')=>`<button class="chip ${active?'on':''}" data-act="${a}" aria-pressed="${!!active}" ${attr}>${esc(label)}</button>`;
  function discover(isMap){
    if(map){map.remove();map=null;}
    const g=allGroups.find(g=>g[0]===S.group);
    const ps=D.places.filter(p=>p.city===S.city&&(!g||matches(g,p))&&
      (S.group!=='unusual'||wildKind==='all'||p.tags.includes(wildKind)));
    const cats=Object.keys(CATS).filter(k=>ps.some(p=>p.category===k));
    const filtered=!!(g||S.date||S.pin||S.group||S.couples||S.indoor||S.cat!=='all');
    view.innerHTML=`${segment()}
      <div class="find"><input class="search" id="q" type="search" value="${esc(S.q)}" aria-label="${t('search')}" placeholder="${t('search')}">
      <a class="btn pri" href="${isMap?'#places':'#map'}">${isMap?t('tabPlaces'):icon('route')+t('tabMap')}</a></div>
      <div class="chips">${chip(tr('الكل','All'),'clear',!filtered)}
      ${S.city==='phuket'?`<a class="chip toWalk" href="#walk">${icon('foot')} ${walkTitle()}</a>`:''}
      ${g?chip(groupName(g)+(S.group==='unusual'&&wildKind!=='all'?' · '+wildLabel(wildKind):'')+' ×','clear',true):''}${S.pin?chip(L(byId[S.pin].name)+' ×','clear',true):''}
      ${chip(S.near?t('nearOn'):t('nearMe'),'near',S.near)}
      ${chip(t('love'),'couples',S.couples)}${chip(tr('للأيام الماطرة','Rainy day'),'indoor',S.indoor)}
      ${chip(t('favs'),'saved',S.group==='saved')}
      ${cats.map(c=>chip(catName(c),'cat',S.cat===c,`data-cat="${c}"`)).join('')}</div>
      <div class="tools"><select id="filterDay" aria-label="${t('tabPlan')}"><option value="">${tr('كل الأيام','All days')}</option>
      ${allDays().filter(d=>d.city===S.city).map(d=>`<option value="${d.date}" ${S.date===d.date?'selected':''}>${fmtDate(d.date)}</option>`).join('')}</select>
      <span id="count" aria-live="polite"></span>${isMap?hotelLink(S.city):''}</div>
      ${isMap?'<div id="mapBox" dir="ltr"></div><div id="mapNote" class="small muted"></div>':''}
      <div id="plist" class="${isMap?'mapList':'grid'}"></div>`;
    if(isMap&&window.L){
      const c=D.meta.cities[S.city];
      map=window.L.map('mapBox',{scrollWheelZoom:false,zoomAnimation:false,fadeAnimation:false,markerZoomAnimation:false}).setView([c.lat,c.lng],c.zoom);
      const tiles=window.L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'}).addTo(map);
      tiles.once('tileerror',()=>{if($('#mapNote'))$('#mapNote').textContent=tr('تعذر تحميل جزء من الخريطة. القائمة متوفرة أدناه.','Some map tiles are unavailable. Use the list below.');});
      layer=window.L.layerGroup().addTo(map);
    }else if(isMap)$('#mapBox').hidden=true;
    $('#q').oninput=e=>{S.q=e.target.value;drawResults(isMap);};
    $('#filterDay').onchange=e=>{const v=e.target.value;clearFilters();S.date=v;discover(isMap);};
    drawResults(isMap);
    $('.chip.on')?.scrollIntoView({block:'nearest',inline:'nearest'});
  }
  function drawResults(isMap){
    const ps=results(),pins=ps.filter(pinned);
    $('#count').textContent=isMap?tr(`${pins.length} دبوس / ${ps.length} نتيجة`,`${pins.length} pins / ${ps.length} results`):ps.length+' '+tr('نتيجة','results');
    $('#plist').innerHTML=ps.length?ps.map((p,i)=>isMap?`<div class="mapItem"><button data-act="open" data-id="${p.id}">${pic(p.photo)}<span>${i+1}. ${esc(L(p.name))}<small>${pinned(p)?esc(catName(p.category))+distance(p):tr('بدون دبوس · ابحثوا بالاسم','Unpinned · search by name')}</small></span></button>${ext(dirUrl(p),dirLabel(p))}</div>`:placeCard(p)).join(''):`<p>${t('noResults')} <button class="btn sm" data-act="clear">${tr('مسح الفلاتر','Clear filters')}</button></p>`;
    if(!isMap||!map)return;
    layer.clearLayers(); const pts=[];
    ps.forEach((p,i)=>{
      if(!pinned(p))return;
      const pos=[p.lat,p.lng];pts.push(pos);
      const marker=window.L.marker(pos,{title:L(p.name),icon:window.L.divIcon({className:'numberPin',html:`<b style="background:${catColor(p.category)}">${i+1}</b>`,iconSize:[30,30],iconAnchor:[15,15],popupAnchor:[0,-16]})}).addTo(layer);
      marker.bindPopup(`<div class="popup">${pic(p.photo)}<b>${esc(L(p.name))}</b><div class="actions"><button class="btn sm pri" data-act="open" data-id="${p.id}">${tr('التفاصيل','Details')}</button>${ext(dirUrl(p),dirLabel(p))}</div></div>`);

    });
    if(pts.length)map.fitBounds(pts,{padding:[28,28],maxZoom:15,animate:false});
    if(S.near)window.L.circleMarker([S.near.lat,S.near.lng],{radius:8,color:'#fff',fillColor:'#227aca',fillOpacity:1,weight:3}).addTo(layer);
    if(S.pin)layer.getLayers()[0]?.openPopup();
  }

  /* The active plan keeps a single day in focus, with an accessible date rail. */
  const dayHeading=d=>d.template?L(d.template.title):t('freeDay');
  function vPlan(){
    const days=allDays(),active=currentDay();
    S.planDate=active.date;
    view.innerHTML=`${sectionTitle(t('openPlan'),'trip',t('editTrip'))}${assumed()}
      <div class="rail">${days.map((d,i)=>`<button class="day ${d.city==='bangkok'?'bkk':''} ${d.date===active.date?'active':''}" data-act="day" data-date="${d.date}" aria-pressed="${active.date===d.date}"><small>${cityName(d.city)}</small><b>${fmtDate(d.date)}</b><span class="sr">${esc(dayHeading(d))}</span></button>`).join('')}</div>
      <div id="dayView"></div>`;
    $('.day.active').scrollIntoView({block:'nearest',inline:'center'});drawDay();
  }
  function drawDay(){
    const d=currentDay(),e=planEdits(),date=d.date,items=dayItems(d),done=e.done[date]||[],count=items.filter(x=>done.includes(x.id)).length;
    const total=items.reduce((acc,v)=>acc+byId[v.id].minutes,0);
    $('#dayView').innerHTML=`<div class="routeHero">${pic(items.length?byId[items[0].id].photo:d.city==='phuket'?'hero':'p021')}
      <div><small>${cityName(d.city)} · ${fmtDate(date)} · ${count}/${items.length} ✓</small><h2>${esc(dayHeading(d))}</h2></div></div>
      <section class="dayBody"><p>${esc(d.template?L(d.template.note):t('freeNote'))}</p>${weatherRow(d)}
      ${P.groups(d).map(g=>`<div class="choice">${g.options.map((o,i)=>chip(L(o.label),'choose',P.selected(d,e,g)===i,`data-key="${g.key}" data-idx="${i}"`)).join('')}</div>`).join('')}
      <div class="tools"><button class="btn sm" data-act="daymap" data-date="${date}">${icon('route')}${t('tabMap')}</button>
      <button class="btn sm" data-act="share">${icon('share')}${tr('مشاركة','Share')}</button><button class="btn sm" data-act="calendar">${icon('calendar')}${tr('تذكير','Reminder')}</button>${hotelLink(d.city)}</div>
      ${total?`<p class="small ${total>600?'note':'muted'}">${tr('مدة الزيارات المقدّرة ','Estimated visits ')}${fmtMin(total)} · ${tr('أضيفوا وقت التنقّل','Allow for transport')}${total>600?tr(' · يوم طويل، راجعوا وقت العودة',' · Long day, check the return time'):''}</p>`:''}
      ${items.length?`<p class="mapsHint">${icon('pin')}${tr('اضغطوا الدبوس لفتح المحطة في Google Maps','Tap a pin to open that stop in Google Maps')}</p>`:''}
      <ol class="timeline">${items.map((x,i)=>{
        const p=byId[x.id],dn=done.includes(x.id);
        return `<li class="${dn?'done':''}">
        <input type="checkbox" data-act="done" data-id="${p.id}" aria-label="${esc(L(p.name))}" ${dn?'checked':''}>
        <button type="button" class="nm" data-act="open" data-id="${p.id}">${pic(p.photo)}<span>${esc(L(p.name))}<small>${esc(fmtMin(p.minutes))}${p.booking?' · '+t('book'):''}${!P.available(p,date)?tr(' · راجعوا الموعد',' · Check the date'):''}</small></span></button>
        ${ext(dirUrl(p),icon('pin')+`<span class="sr">${dirLabel(p)}</span>`,'round')}
        <button class="round" data-act="editStop" data-id="${p.id}" aria-label="${tr('تعديل المحطة','Edit stop')}">•••</button></li>`;
      }).join('')}</ol>
      <div class="dual"><a class="btn pri" href="#suggest">${icon('plus')}${tr('اقتراحات لليوم','Find a stop')}</a><button class="btn" data-act="restore">${tr('استعادة البرنامج','Restore day')}</button></div>
      ${banter(d)}</section>`;
    updateWeather();
  }
  function editStop(id){
    const items=dayItems(currentDay()),i=items.findIndex(x=>x.id===id);
    sheet(`<h2 id="sheetTitle">${esc(L(byId[id].name))}</h2><div class="list">${i>0?'<button data-act="move" data-offset="-1">'+tr('تقديم المحطة ↑','Move up ↑')+'</button>':''}${i<items.length-1?'<button data-act="move" data-offset="1">'+tr('تأخير المحطة ↓','Move down ↓')+'</button>':''}<button data-act="rm">${t('remove')}</button></div>`);
    $('#sheetBody .list').onclick=e=>{
      const b=e.target.closest('button');if(!b)return;
      const date=currentDay().date;
      editPlan(x=>{
        if(b.dataset.act==='rm'){
          (x.hidden[date]??=[]).push(id);x.added[date]=(x.added[date]||[]).filter(v=>v!==id);x.done[date]=(x.done[date]||[]).filter(v=>v!==id);
        }else{
          const ids=items.map(v=>v.id),j=i+Number(b.dataset.offset);
          [ids[i],ids[j]]=[ids[j],ids[i]];x.order[date]=ids;
        }
      });
      closeSheet();drawDay();
    };
  }
  async function shareDay(){
    const d=currentDay(),text=[t('brand'),fmtDate(d.date)+' · '+cityName(d.city),...dayItems(d).map(({id},i)=>`${i+1}. ${L(byId[id].name)}\n${dirUrl(byId[id])}`)].join('\n');
    try{
      if(navigator.share)await navigator.share({text});
      else {await navigator.clipboard.writeText(text);toast(tr('تم نسخ البرنامج','Plan copied'));}
    }catch(e){
      if(e.name!=='AbortError')sheet(`<h2 id="sheetTitle">${tr('انسخوا البرنامج','Copy this plan')}</h2><textarea rows="9" readonly>${esc(text)}</textarea>`);
    }
  }
  function calendar(){
    const d=currentDay();
    sheet(`<h2 id="sheetTitle">${tr('تذكير ببرنامج اليوم','Day reminder')}</h2><p>${fmtDate(d.date)} · ${cityName(d.city)}</p>
      <form id="alarm"><label class="f">${tr('وقت البداية بتوقيت تايلاند','Start in Thai time')}<input type="time" required value="09:00"></label>
      <p>${tr('افتحوا الملف وأضيفوه لتقويم الهاتف. التذكير قبل ربع ساعة.','Open the file and add it to your calendar for a 15-minute reminder.')}</p>
      <button class="btn pri">${tr('تنزيل ملف التقويم','Download calendar file')}</button></form>`);
    $('#alarm').onsubmit=e=>{
      e.preventDefault();
      const stamp=t=>t.toISOString().replace(/[-:]/g,'').slice(0,15)+'Z';
      const start=new Date(d.date+'T'+$('#alarm input').value+':00+07:00');
      const clean=x=>x.replace(/[\\,;]/g,'\\$&').replace(/\r?\n/g,'\\n');
      const notes=dayItems(d).map(({id})=>L(byId[id].name)+' '+dirUrl(byId[id])).join('\n');
      const body=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Fam-Bam//Thailand//EN','BEGIN:VEVENT',`UID:${d.date}-${d.city}@fam-bam-thailand`,'DTSTAMP:'+stamp(new Date()),'DTSTART:'+stamp(start),'DURATION:PT30M','SUMMARY:'+clean(cityName(d.city)+' · '+dayHeading(d)),'DESCRIPTION:'+clean(notes),'BEGIN:VALARM','TRIGGER:-PT15M','ACTION:DISPLAY','DESCRIPTION:Thailand','END:VALARM','END:VEVENT','END:VCALENDAR',''].map(line=>line.match(/.{1,18}/gu)?.join('\r\n ')||'').join('\r\n');
      const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([body],{type:'text/calendar;charset=utf-8'}));a.download='Thailand-'+d.date+'.ics';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);closeSheet();
    };
  }


  const suggestion={minutes:180,rain:'auto',couples:false,kind:'',offset:0};
  function vSuggest(){
    const d=currentDay();
    view.innerHTML=`${sectionTitle(tr('شو نعمل اليوم؟','Find an outing'),'plan',t('tabPlan'))}
      <div class="card"><div class="fgrid"><label class="f">${tr('التاريخ والمدينة','Day and city')}<select id="suggestDate">${allDays().map(day=>`<option value="${day.date}" ${d.date===day.date?'selected':''}>${cityName(day.city)} · ${fmtDate(day.date)}</option>`).join('')}</select></label>
      <label class="f">${tr('الوقت المتاح للتجربة','Time for one experience')}<select id="minutes">${[60,120,180,300,540,840].map(n=>`<option ${n===suggestion.minutes?'selected':''} value="${n}">${n===840?tr('يوم كامل','Full day'):fmtMin(n)}</option>`).join('')}</select></label>
      <label class="f">${t('weather')}<select id="rain">${[['auto',tr('حسب توقعات اليوم المحدد','Use selected forecast')],['in',tr('أماكن مغطاة','Sheltered places')],['any',tr('كل الأجواء','Any weather')]].map(([v,s])=>`<option value="${v}" ${suggestion.rain===v?'selected':''}>${s}</option>`).join('')}</select></label>
      <label class="f">${tr('نوع الطلعة','Interests')}<select id="kind"><option value="">${t('all')}</option>${allGroups.map(g=>`<option value="${g[0]}" ${suggestion.kind===g[0]?'selected':''}>${d.city==='bangkok'&&g[0]==='sights'?tr('ثقافة ومعابد','Culture'):tr(g[1],g[2])}</option>`).join('')}</select></label></div>
      <div class="wx" id="forecast" data-wx="${d.city}|${d.date}">${t('weather')}…</div>
      <p class="small muted" id="advice"></p><button class="btn sm" data-act="shuffle">${tr('اقترحوا غيرها','More ideas')}</button></div>
      <div class="grid" id="ideas"></div>`;
    $('#suggestDate').onchange=e=>{S.planDate=e.target.value;suggestion.offset=0;vSuggest();};
    for(const k of ['minutes','rain','kind'])$('#'+k).onchange=e=>{suggestion[k]=k==='minutes'?+e.target.value:e.target.value;suggestion.offset=0;reSuggest();};
    reSuggest();updateWeather();
  }
  function reSuggest(){
    const d=currentDay(),w=store.get('wx:'+d.city,null);showSuggestions(forecast(w,d.date),w);
  }
  function showSuggestions(f,w){
    const d=currentDay(),g=allGroups.find(g=>g[0]===suggestion.kind);
    const rain=suggestion.rain==='in'||(suggestion.rain==='auto'&&isFresh(w)&&f?.rain);
    const options=D.places.filter(p=>p.city===d.city&&!isTiger(p)&&(!g||matches(g,p)));
    const pool=options.slice(suggestion.offset).concat(options.slice(0,suggestion.offset));
    const ps=P.suggest(pool,{city:d.city,date:d.date,minutes:suggestion.minutes,rain,exclude:dayItems(d).map(x=>x.id)});
    $('#advice').textContent=(rain?tr('اخترنا أماكن مغطّاة. ','Sheltered suggestions. '):'')+tr('اختاروا تجربة واحدة. المدة تقريبية بدون الطريق. تأكدوا من الحجز والدوام.','Choose one. Estimates exclude travel. Check availability and hours.');
    $('#ideas').innerHTML=ps.length?ps.map(p=>placeCard(p)).join(''):`<p>${tr('جرّبوا وقت أطول أو نوع طلعة مختلف.','Try more time or a different interest.')}</p>`;
    $('[data-act="shuffle"]').onclick=()=>{suggestion.offset=(suggestion.offset+5)%Math.max(1,options.length);reSuggest();};
    $('#ideas').querySelectorAll('[data-act="add"]').forEach(b=>{b.dataset.act='addHere';b.textContent=tr('أضف لهذا اليوم','Add to this day');});
  }
  const outings=[
    ['phuket','p071','فطور وقهوة في البلدة القديمة','Breakfast in the Old Town','ابدأوا بالروتي قبل الظهر، وتمشّوا بشارع تالانغ. تيان تيان يفتح 12:30.','Have roti before noon, walk Thalang Road and finish at Tian Tian after 12:30.','roti-thaew-nam campus-coffee-old-town torakhan-batik tian-tian-phuket'],
    ['phuket','p010','خليج صغير وغروب للاثنين','A little bay at sunset','اطلعوا من الشاطئ بالسيارة للمطلّ قبل الغروب بنصف ساعة.','Drive from the beach to the lookout a half hour before sunset.','ya-nui-beach windmill-viewpoint'],
    ['phuket','p250','بانغ تاو وسوق الجمعة','Bang Tao on Friday','بعد الشاطئ خذوا سيارة لبورتو. خلّوا سوق بووت أفينيو للمساء.','Ride to Porto after the beach. Save Boat Avenue for the evening.','bang-tao-beach porto-de-phuket boat-avenue-friday-market'],
    ['phuket','e080','تسوّق وأكواريوم تحت سقف واحد','A rainy afternoon','ابدأوا بالأكواريوم في فلوريستا، وبعدها تسوّقوا على راحتكم.','Start at the aquarium in Floresta, then browse Central Phuket.','aquaria-phuket central-phuket'],
    ['bangkok','p111','من حديقة لحديقة','Two parks, one walk','انطلقوا من لومبيني قبل الحر. خذوا الجسر الأخضر باتجاه بنجاكيتي.','Start early in Lumphini and follow the Green Bridge towards Benjakitti.','lumphini-park green-bridge-walk benchakitti-forest-park'],
    ['bangkok','e000','مصمّمين محليين وهدايا','Thai design and gifts','ابدأوا بسيام سنتر للماركات التايلندية، واتركوا شراء الهدايا الثقيلة لآخر محطة.','Start with Thai designers in Siam Center. Buy bulky gifts at your last stop.','siam-center-designers centralworld big-c-rajdamri'],
    ['bangkok','e140','عطر للذكرى وعشاء في سيام','Make a scent in Siam','احجزوا جلسة تركيب العطر أولاً. بعدها تعشّوا في سيام سكوير.','Reserve a perfume session before dinner in Siam Square.','first-aid-kiss-siam phrigkiao-siam'],
    ['bangkok','p121','المدينة القديمة على مهل','The old city, slowly','مرّوا على حلو المانجو قبل الخامسة ثم اتجهوا لحديقة الجسر عند الغروب.','Get mango sticky rice before 17:00. End with sunset from the bridge park.','k-panich-mango old-siam-plaza chao-phraya-sky-park']
  ];
  function vOutings(){
    view.innerHTML=`<h2>${tr('طلعات جاهزة للاثنين','Dates for two')}</h2>${segment()}<div class="grid">${outings.map(([c,img,ar,en,tip,tipEn,places],i)=>{
      if(c!==S.city)return '';
      const ids=places.split(' '),ps=ids.map(id=>byId[id]);
      const choices=allDays().filter(d=>d.city===c&&ps.every(p=>P.available(p,d.date)));
      const days=choices.map(d=>`<option value="${d.date}">${fmtDate(d.date)}</option>`).join('');
      const dest=p=>pinned(p)?p.lat+','+p.lng:query(p);
      const url=nav(dest(ps.at(-1)))+'&origin='+encodeURIComponent(dest(ps[0]))+(ps.length>2?'&waypoints='+encodeURIComponent(ps.slice(1,-1).map(dest).join('|')):'');
      return `<article class="card outing"><div class="routeHero">${pic(img)}<div><small>${tr('زيارات بدون التنقّل','Visits, excluding transit')} · ${fmtMin(ps.reduce((acc,p)=>acc+p.minutes,0))}</small><h2>${tr(ar,en)}</h2></div></div><p>${tr(tip,tipEn)}</p>
      <div class="list">${ps.map((p,j)=>`<div class="outingStop"><button data-act="open" data-id="${p.id}">${j+1}. ${esc(L(p.name))} ${icon('arrow')}</button>${ext(dirUrl(p),icon('pin')+'<span class="sr">Google Maps</span>','round')}</div>`).join('')}</div>
      <p>${ext(url,icon('route')+' Google Maps')}</p>
      ${days?`<label class="f">${t('addDay')}<select id="out-${i}">${days}</select></label><div class="actions"><button class="btn pri sm" data-act="outing" data-idx="${i}">${tr('أضف المحطات','Add stops')}</button><button class="btn sm" data-act="outing" data-idx="${i}" data-replace="true">${tr('بدل برنامج اليوم','Replace day')}</button></div>`:`<p class="note">${tr('ما في يوم متوافق مع الدوام ضمن تواريخكم.','No matching opening day during this stay.')}</p>`}</article>`;
    }).join('')}</div>`;
  }
  function vMore(){
    const links=[
      ['walk',walkTitle()],['unusual',unusualName()],['outings',tr('طلعات جاهزة للاثنين','Dates for two')],['suggest',tr('شو نعمل اليوم؟','Find an outing')],['trip',t('trip')],['journal',tr('دفتر الذكريات والصور','Photo journal')],['backup',tr('نقل البيانات والنسخة الاحتياطية','Back up & restore')],['halal',t('halalPage')],['phrases',t('phrases')],['money',t('money')+tr(' والمصاريف',' & spending')],['favs',t('favs')],['info',t('info')],['info-sos',t('sos')],['credits',tr('صور الرحلة','Photo credits')]
    ];
    view.innerHTML=`<h2>${t('more')}</h2>${installButton("moreInstall")}<div class="list"><button data-act="welcome">${tr('عيدوا دخلة العرسان','Replay the wedding entrance')} ${icon('music')}</button>${links.map(([h,name])=>`<a href="#${h}">${esc(name)} ${icon('arrow')}</a>`).join('')}</div><p class="small muted">${esc(L(D.meta.notes))}</p>`;
  }

  function vHalal(focus) {
    const city = S.city;
    const food = D.places.filter(p => p.city === city && (p.halal && p.halal !== 'na'));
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
    const groups = [['phuket', D.practical.filter(x => x.city === 'phuket')], ['bangkok', D.practical.filter(x => x.city === 'bangkok')]];
    view.innerHTML = `<h2>${esc(t('info'))}</h2>
      <section class="card" id="sos"><h3>${esc(t('sos'))}</h3>
        <div class="list">${[['1155', lang === 'en' ? 'Tourist Police (English)' : 'شرطة السياحة (إنجليزي)'], ['191', lang === 'en' ? 'Police / emergency' : 'الشرطة / الطوارئ'], ['1669', lang === 'en' ? 'Ambulance' : 'الإسعاف'], ['1672', lang === 'en' ? 'TAT tourist hotline' : 'خط هيئة السياحة']].map(([n, l]) => `<a href="tel:${n}"><span>${esc(l)}</span><b dir="ltr">${n}</b></a>`).join('')}</div>
        <div class="list"><a href="tel:+96265735166"><span>${tr("مركز عمليات الخارجية الأردنية","Jordan MFA Operations Centre")}</span><b dir="ltr">+962 6 573 5166</b></a><a href="https://wa.me/962795497777" target="_blank" rel="noopener">WhatsApp · Jordan MFA <b dir="ltr">+962 79 549 7777</b></a></div></section>
      ${groups.map(([c, xs]) => `<h2>${esc(L(D.meta.cities[c].name))}</h2>${xs.map(x => `<details class="card"><summary>${esc(L(x.title))}</summary><p>${esc(L(x.body))}</p>${C.safeUrl(x.source) ? `<a class="small" href="${esc(C.safeUrl(x.source))}" target="_blank" rel="noopener">${esc(t('source'))}</a>` : ''}</details>`).join('')}`).join('')}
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
    expenseBook();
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
      if (thb.isConnected) { show(); fromThb(); showExpenses(); }
    }
  }


  function showExpenses(){
    const data=store.get('expenses',[]),total=data.reduce((s,x)=>s+x.amount,0),rate=store.get('fx',null);
    $('#ledger').innerHTML=`<p><bdi>${total.toFixed(2)} THB${rate?' ≈ '+(total*rate.JOD).toFixed(2)+' JOD':''}</bdi></p>
    ${data.map(x=>`<div class="line"><span>${esc(x.label)}<small>${fmtDate(x.date)}</small></span><bdi>${x.amount.toFixed(2)} ฿</bdi><button class="round" aria-label="${t('remove')}" data-exp="${esc(x.id)}">×</button></div>`).join('')}`;
  }
  function expenseBook(){
    view.insertAdjacentHTML('beforeend',`<h2>${tr('مصاريف الرحلة','Trip spending')}</h2><section class="card">
      <form class="fgrid" id="expense"><label class="f">${tr('شو دفعنا؟','Expense')}<input required id="label" maxlength="80"></label>
      <label class="f">${t('thb')}<input id="amount" type="number" min="0.01" step="0.01" required inputmode="decimal"></label>
      <label class="f">${tr('التاريخ','Date')}<input id="costDate" type="date" value="${C.thaiToday()}" required></label><button class="btn pri">${t('save')}</button></form>
      <div id="ledger"></div></section>`);
    showExpenses();
    $('#expense').onsubmit=e=>{
      e.preventDefault();const label=$('#label').value.trim(),amount=+$('#amount').value,date=$('#costDate').value;
      if(!label||!Number.isFinite(amount)||amount<=0||!C.isISO(date))return;
      if(store.set('expenses',[{label,amount,date,id:Date.now().toString(36)},...store.get('expenses',[])])){$('#expense').reset();showExpenses();}
    };
    $('#ledger').onclick=e=>{const id=e.target.dataset.exp;if(id&&confirm(tr('حذف المصروف؟','Delete expense?'))){store.set('expenses',store.get('expenses',[]).filter(x=>x.id!==id));showExpenses();}};
  }
  function vTrip(){
    const s=settings(),n=store.get('notes',{});
    const f=(id,label,val,type='text',ph='')=>`<label class="f">${esc(label)}<input id="${id}" type="${type}" value="${esc(val||'')}" placeholder="${esc(ph)}" ${type==='date'?'required min="2000-01-01" max="2099-12-31"':''}></label>`;
    view.innerHTML=`<h2>${t('trip')}</h2><p class="note">${s.assumed?t('assumed')+' ':''}${t('onlyDevice')}</p>
      <form id="tripForm" class="grid">${cities.map(c=>`<section class="card"><h3>${cityName(c)}</h3><div class="fgrid">
      ${f(c+'Start',t('start'),s[c].start,'date')}${f(c+'End',t('end'),s[c].end,'date')}
      ${c==='phuket'?`<div class="fixedHotel"><bdi>${esc(D.kalim.name)}</bdi>${hotelLink(c)}</div>`:f('bangkokHotel',t('hotel'),n.bangkokHotel,'text',t('hotelAddr'))}</div></section>`).join('')}
      <section class="card">${f('flight',t('flight'),n.flight,'text',t('flightPh'))}
      <label class="f">${t('notes')}<textarea id="notes" rows="4">${esc(n.notes||'')}</textarea></label></section>
      <div class="row"><button class="btn pri" type="submit">${t('save')}</button><button class="btn" type="button" id="resetTrip">${t('reset')}</button></div></form>
      <p id="tripStatus" role="status"></p><a class="btn" href="#home">${t('tabHome')}</a>`;
    const saveDates=trip=>{
      const days=P.days(trip||D.meta.defaults,D.days);
      const edits=P.remap(planEdits(),allDays(),days);
      if(!store.set('trip',trip)||!store.set('plan',edits))return false;
      clearFilters();S.planDate='';S.city=todayInfo().city;store.set('city',S.city);return true;
    };
    $('#tripForm').onsubmit=e=>{
      e.preventDefault();
      const trip=Object.fromEntries(cities.map(c=>[c,{start:$('#'+c+'Start').value,end:$('#'+c+'End').value}]));
      if(!P.validTrip(trip)){$('#tripStatus').textContent=tr('حدّدوا تواريخ صحيحة بدون تداخل، لغاية ٦٠ يوماً لكل مدينة. سجّلوا يوم الانتقال ضمن مدينة الوصول.','Use non-overlapping stays of 1–60 days per city. Assign transfer day to the arrival city.');return;}
      const unchanged=cities.every(c=>trip[c].start===s[c].start&&trip[c].end===s[c].end);
      if(!unchanged&&!saveDates(trip))return;
      if(unchanged&&s.assumed&&$('#confirmDates')?.checked&&!saveDates(trip))return;
      if(store.set('notes',{...n,bangkokHotel:$('#bangkokHotel').value.trim(),flight:$('#flight').value,notes:$('#notes').value})){
        $('#tripStatus').textContent=t('saved');toast(t('saved'));
        if(!unchanged||$('#confirmDates')?.checked)vTrip();
      }
    };
    if(s.assumed)$('#tripForm .row').insertAdjacentHTML('afterbegin',`<label><input type="checkbox" id="confirmDates"> ${tr('اعتماد التواريخ المقترحة كما هي','Confirm the suggested dates')}</label>`);
    $('#resetTrip').onclick=()=>{if(confirm(tr('نرجّع التواريخ المقترحة؟','Restore suggested dates?'))&&saveDates(null)){vTrip();toast(t('saved'));}};
  }
  const memory=mode=>window.HoneymoonMemory[mode](view,{lang,places:D.places,days:allDays(),toast});
  function vFavs(){
    const places=favs().map(id=>byId[id]).filter(Boolean);
    view.innerHTML=`${sectionTitle(t('favs'),'places',t('tabPlaces'))}<div class="grid">${places.map(p=>placeCard(p)).join('')||esc(t('emptyFavs'))}</div>`;
  }
  const routes={home:vHome,walk:vWalk,install:vInstall,unusual:vUnusual,plan:vPlan,places:()=>discover(false),map:()=>discover(true),suggest:vSuggest,outings:vOutings,more:vMore,halal:()=>vHalal(),'halal-mosques':()=>vHalal('mosques'),info:()=>vInfo(),'info-sos':()=>vInfo('sos'),phrases:vPhrases,money:vMoney,trip:vTrip,favs:vFavs,journal:()=>memory('render'),backup:()=>memory('backup'),credits:vCredits};
  const route=()=>Object.hasOwn(routes,location.hash.slice(1))?location.hash.slice(1):'home';
  function go(r){closeSheet();if(route()===r)render();else location.hash=r;}
  function render(){
    if(!D)return;const r=route();
    if(map){map.remove();map=null;}
    const selected=r==='walk'?'places':['suggest','outings'].includes(r)?'plan':['home','plan','places','map'].includes(r)?r:'more';
    document.querySelectorAll('.tabs a').forEach(a=>{const on=a.dataset.tab===selected;a.classList.toggle('on',on);if(on)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});
    window.scrollTo(0,0);routes[r]();
  }
  function applyLang(){
    document.documentElement.lang=lang;document.documentElement.dir=tr('rtl','ltr');
    document.body.classList.toggle('en',lang==='en');$('#langBtn').textContent=tr('EN','عربي');
    $('#brand').innerHTML=monogram+esc(t('brand'));document.title=t('brand');
    $('#sheetClose').setAttribute('aria-label',tr('إغلاق','Close'));$('#tabs').setAttribute('aria-label',tr('التنقّل','Navigation'));
    document.querySelectorAll('[data-t]').forEach(el=>el.textContent=t(el.dataset.t));musicState();
  }
  function locate(){
    if(S.near){S.near=null;render();return;}
    const fail=()=>toast(tr('تعذّر تحديد الموقع. اسمحوا للتطبيق باستخدام الموقع.','Location unavailable. Check location access.'));
    if(!navigator.geolocation)return fail();
    navigator.geolocation.getCurrentPosition(pos=>{
      S.near={lat:pos.coords.latitude,lng:pos.coords.longitude};
      if(['map','places'].includes(route()))render();
    },fail,{enableHighAccuracy:true,timeout:10000});
  }
  document.addEventListener('click',ev=>{
    const anchor=ev.target.closest('a');
    if(anchor?.hash==='#walk')walking.mode='walk';
    if(anchor?.dataset.select)S.planDate=anchor.dataset.select;
    if(anchor?.hash==='#places'&&route()!=='map'&&!['places'].includes(route()))clearFilters();
    if(anchor?.dataset.tab==='map'&&route()!=='places')clearFilters();
    if(anchor?.dataset.tab===route()&&['places','map'].includes(route())){clearFilters();render();}
    const b=ev.target.closest('[data-act]');if(!b||!D)return;
    const {act:a,id,date,idx}=b.dataset;
    switch(a){
      case 'nearMode':
        walking.mode=b.dataset.mode;vWalk();
        $('.nearModes [aria-pressed="true"]').focus({preventScroll:true});break;
      case 'walkFilter':
        walking.kind=b.dataset.kind;vWalk();
        $('.walkFilters [aria-pressed="true"]').focus({preventScroll:true});break;
      case 'walkMap':{
        walking.map=!walking.map;vWalk();
        $('[data-act="walkMap"]').focus({preventScroll:true});
        if(walking.map)$('#walkMap').scrollIntoView({block:'nearest'});break;
      }
      case 'nextQuip':nextQuip(b);break;
      case 'joke':jokeIndex=(jokeIndex+1)%jokes.length;$('#punchline').textContent=tr(...jokes[jokeIndex]);break;
      case 'draw':$('#punchline').textContent=Math.random()<.5?tr('القرعة اختارت علي للقهوة… وبراءة تختار المكان!','Ali buys the coffee. Baraa picks the café!'):tr('اليوم القهوة على براءة… وعلي عليه الحلو!','Baraa buys the coffee today. Ali is on dessert duty!');break;
      case 'wildCity':case 'wildKind':{
        if(a==='wildCity')choices.city=b.dataset.city;else choices.kind=b.dataset.kind;
        vUnusual();
        view.querySelector(`[data-act="${a}"][aria-pressed="true"]`)?.focus({preventScroll:true});
        break;
      }
      case 'wildPick':{
        const list=adventureList().filter(p=>!isTiger(p));
        const candidates=list.length>1?list.filter(p=>p.id!==choices.last):list;
        if(candidates.length){
          choices.last=candidates[Math.floor(Math.random()*candidates.length)].id;
          openPlace(choices.last);
        }
        break;
      }
      case 'wildMap':clearFilters();S.city=b.dataset.city;S.group='unusual';wildKind=choices.kind;go('map');break;
      case 'install':requestInstall();break;
      case 'copyInstall':copyInstall();break;
      case 'installOS':
        installOS=b.dataset.os;vInstall();
        $('#view [data-act="installOS"][aria-pressed="true"]').focus({preventScroll:true});break;
      case 'welcome':welcome();break;
      case 'open':case 'add':openPlace(id,a);break;
      case 'browse':browse(+b.dataset.index);break;
      case 'fav':{
        toggleFav(id);
        document.querySelectorAll(`[data-act="fav"][data-id="${CSS.escape(id)}"]`).forEach(x=>x.setAttribute('aria-pressed',String(isFav(id))));
        if(route()==='favs')vFavs();
        if(S.group==='saved'&&$('#plist'))drawResults(route()==='map');
        break;
      }
      case 'day':S.planDate=date;vPlan();break;
      case 'addHere':addToDay(currentDay().date,[id]);break;
      case 'daymap':clearFilters();S.city=allDays().find(d=>d.date===date).city;S.date=date;go('map');break;
      case 'pin':clearFilters();S.city=byId[id].city;S.pin=id;go('map');break;
      case 'group':clearFilters();S.group=b.dataset.group;go('places');break;
      case 'city':case 'halcity':S.city=b.dataset.city;store.set('city',S.city);clearFilters();render();break;
      case 'clear':clearFilters();render();break;
      case 'cat':S.cat=S.cat===b.dataset.cat?'all':b.dataset.cat;S.pin='';render();break;
      case 'couples':case 'indoor':S[a]=!S[a];render();break;
      case 'saved':S.group=S.group==='saved'?'':'saved';S.cat='all';render();break;
      case 'near':locate();break;
      case 'done':{
        const key=currentDay().date;
        editPlan(x=>{const ids=new Set(x.done[key]||[]);b.checked?ids.add(id):ids.delete(id);x.done[key]=[...ids];});
        drawDay();
        if(dayItems(currentDay()).every(v=>planEdits().done[key]?.includes(v.id))){
          toast(tr('خلصتوا البرنامج! ضلّت أهم محطة… سيلفي للاثنين.','Plan complete! One last stop… a selfie together.'));
          celebrate();
        }
        break;
      }
      case 'choose':editPlan(x=>{(x.choices[currentDay().date]??={})[b.dataset.key]=+idx;delete x.order[currentDay().date];});drawDay();break;
      case 'restore':if(confirm(tr('استعادة اقتراحات هذا اليوم وإزالة تعديلاته؟','Reset this day and remove its changes?'))){editPlan(x=>Object.values(x).forEach(o=>delete o[currentDay().date]));drawDay();}break;
      case 'editStop':editStop(id);break;
      case 'calendar':calendar();break;
      case 'share':shareDay();break;
      case 'outing':{
        const replace=!!b.dataset.replace,d=$('#out-'+idx).value;
        if(replace&&!confirm(tr('استبدال محطات يوم ','Replace the plan for ')+fmtDate(d)+'?'))break;
        addToDay(d,outings[idx][5].split(' '),replace);go('plan');break;
      }
      case 'say':try{const u=new SpeechSynthesisUtterance(b.dataset.th.split('/')[0].trim());u.lang='th-TH';u.rate=.85;speechSynthesis.cancel();speechSynthesis.speak(u);}catch{}break;
    }
  });
  $('#sheet').onclick=e=>{if(e.target.id==='sheet')closeSheet();};
  $('#sheetClose').onclick=closeSheet;
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#sheet').hidden)closeSheet();});
  $('#langBtn').onclick=()=>{lang=tr('en','ar');store.set('lang',lang);applyLang();render();};
  window.addEventListener('hashchange',()=>{closeSheet();render();});
  let lastDay=C.thaiToday(),lastUpdate=Date.now();
  function refresh(){
    if(!D||document.hidden)return;
    if(C.thaiToday()!==lastDay){
      lastDay=C.thaiToday();S.city=todayInfo().city;S.planDate='';clearFilters();
      if(['home','plan','halal','places','map','suggest','unusual'].includes(route())&&$('#sheet').hidden)render();
    }
    prayersNow();
    if(Date.now()-lastUpdate>=1800000){lastUpdate=Date.now();updateWeather();}
  }
  setInterval(refresh,60000);document.addEventListener('visibilitychange',refresh);
  window.addEventListener('online',()=>{if(D)updateWeather();});
  fetch('data/trip.json').then(r=>r.json()).then(d=>{
    D=d;for(const p of D.places)byId[p.id]=p;
    // Some saved shortcuts include the help fragment. Launch the wedding entrance instead.
    if(onHomeScreen()&&location.hash==='#install')history.replaceState(null,'',homeURL());
    if(!cities.includes(S.city)||store.get('browseDate',null)!==lastDay)S.city=todayInfo().city;
    store.set('city',S.city);store.set('browseDate',lastDay);applyLang();render();
    if(!location.hash)welcome();
  }).catch(e=>{console.error(e);view.innerHTML=`<p class="loading">${tr('تعذّر تحميل الرحلة. تأكدوا من الاتصال.','Could not load trip data. Check your connection.')}</p>`;});
  if('serviceWorker' in navigator && (location.protocol==='https:'||location.hostname==='localhost'))navigator.serviceWorker.register('sw.js',{scope:'./'}).catch(()=>{});
})();

