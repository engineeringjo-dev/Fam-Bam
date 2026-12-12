/* Fam-Bam 2 · Italy, together. Progressive enhancement of the original trip. */
(function () {
  'use strict';
  const C = window.FamBamCore;
  const KEY = 'fambam.explorer.v2';
  const MAX_BACKUP_BYTES = 30 * 1024 * 1024;
  const $ = id => document.getElementById(id);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, x => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
  let state;
  try { state = C.safeLocalState(JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (_) { state = C.safeLocalState({}); }
  let places = [], images = {}, shoppingNotes = [], gfResearch = {}, loaded = false, loadError = false, active = 'home', modalPlace = null, toastTimer, restoreRoute = null;
  const filters = {city:'all',category:'all',environment:'all',query:'',gf:false,halal:false,family:false,saved:false,sort:'recommended',gfArea:'all',gfPreparation:'all',gfMeal:'all'};
  const APARTMENT={name:{en:'Everyday Apartments - Corte Petroni'},address:'Via Giuseppe Petroni 18/2, Bologna',googlePlaceId:'ChIJyYP5kBrVf0cRc4Gi79pBH3A'};
  const planner = {city:'bologna',weather:'auto',mood:'family',hours:3,date:'2027-01-15',gf:false,dayTrips:false};
  let weather = {status:'idle',data:null,city:'bologna',fetchedAt:null}, weatherSeq = 0;
  const WEATHER_KEY='fambam.weather.v1', WEATHER_REFRESH=30*60*1000, WEATHER_MAX_AGE=12*60*60*1000;
  let weatherCache={};try{weatherCache=JSON.parse(localStorage.getItem(WEATHER_KEY)||'{}')||{};if(typeof weatherCache!=='object'||Array.isArray(weatherCache))weatherCache={};}catch(_){}
  const t = (ar, en) => state.language === 'en' ? en : ar;
  const name = p => p.name[state.language] || p.name.en;
  const desc = (p,k) => p[k] ? (p[k][state.language] || p[k].en || '') : '';
  const paths = {
    home:'M3 10 12 3l9 7v11h-6v-7H9v7H3Z',
    compass:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM16 8l-3 5-5 3 3-5Z',
    map:'m9 3-6 3v15l6-3 6 3 6-3V3l-6 3-6-3Zm0 0v15m6-12v15',
    heart:'M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z',
    calendar:'M5 5h14a2 2 0 0 1 2 2v13H3V7a2 2 0 0 1 2-2Zm3-3v6m8-6v6M3 11h18m-14 4h3m4 0h3',
    arrow:'M5 12h14m-6-6 6 6-6 6',
    pin:'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Zm-5 0a3 3 0 1 0-6 0 3 3 0 0 0 6 0Z',
    coffee:'M3 7h13v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V7Zm13 1h2a3 3 0 1 1 0 6h-2M6 3v1m5-1v1M2 23h16',
    bag:'M4 7h16l1 14H3L4 7Zm4 0V5a4 4 0 0 1 8 0v2',
    spark:'m12 2 2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5L12 2Z',
    users:'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm9 14v-2a4 4 0 0 0-3-3.9M17 3.1a4 4 0 0 1 0 7.8',
    clock:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9-5v5l3 2',
    rain:'M7 16H6a4 4 0 1 1 .6-8A6 6 0 0 1 18 7a4.5 4.5 0 0 1 0 9m-8 2-1 3m5-3-1 3m5-3-1 3',
    sun:'M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
    search:'M20 20l-5-5M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z',
    close:'m6 6 12 12M6 18 18 6',
    check:'m5 12 4 4L19 6',
    plus:'M12 4v16M4 12h16',
    leaf:'M20 3C5 1 1 9 5 16s17 6 15-13ZM5 20 16 9',
    book:'M12 6C9 3 5 3 2 4v16c3-1 7-1 10 2 3-3 7-3 10-2V4c-3-1-7-1-10 2Zm0 0v16',
    camera:'M4 7h3l2-3h6l2 3h3a2 2 0 0 1 2 2v11H2V9a2 2 0 0 1 2-2Zm12 6a4 4 0 1 0-8 0 4 4 0 0 0 8 0Z',
    wallet:'M3 5h16v15H3V5Zm0 0V3h14m-1 8h5v5h-5v-5Z',
    more:'M5 11h2v2H5Zm6 0h2v2h-2Zm6 0h2v2h-2Z',
    download:'M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4',
    globe:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM3 12h18M12 3c4 5 4 13 0 18-4-5-4-13 0-18Z',
    shield:'m12 2 9 4v6c0 5-9 10-9 10S3 17 3 12V6l9-4Zm-4 9 3 3 5-5',
    walk:'M14 4a1 1 0 1 1-2 0 1 1 0 0 1 2 0Zm-8 8 4-4 4 1 3 4h4M10 8l-2 7-3 6m6-7 4 3 1 5',
    train:'M5 3h14v15H5V3Zm0 8h14M9 3v8m6 0V3M7 22l2-4m8 4-2-4M8 14v1m8-1v1'
  };
  const icon = (key, cls='') => `<svg class="fb-icon ${cls}" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[key] || paths.compass}"/></svg>`;
  const categoryNames = () => ({all:t('كل الأماكن','All places'),walk:t('حارات وتمشيات','Pretty walks'),taste:t('تذوّق إيطاليا','Taste Italy'),shopping:t('مولات وتسوق','Shopping'),kids:t('للأولاد','For the kids'),museum:t('متاحف وتجارب','Museums'),gf:t('جلوتين فري','Gluten free')});
  const cityName = city => ({bologna:t('بولونيا','Bologna'),rimini:t('ريميني','Rimini'),modena:t('مودينا ومارانيلو','Modena & Maranello'),all:t('كل المدن','All cities')})[city] || city;
  const environmentName = env => ({indoor:t('داخلي','Indoors'),covered:t('مسقوف · مفتوح الجوانب','Covered · open sides'),outdoor:t('خارجي','Outdoors')})[env];
  function notify(message) {
    let el=$('fb-toast'); if (!el) {el=document.createElement('div');el.id='fb-toast';el.className='fb-toast';el.setAttribute('role','status');document.body.append(el);}
    el.textContent=message;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),3800);
  }
  function persist() { try {localStorage.setItem(KEY,JSON.stringify(state));return true;} catch (_) {notify(t('تعذّر الحفظ على الجهاز. مساحة التخزين قد تكون ممتلئة.','Could not save on this device. Storage may be full.'));return false;} }
  function currentUser() { return typeof USER !== 'undefined' ? USER : null; }
  function button(action,label,ico='',extra='',cls='') { return `<button type="button" class="fb-button ${cls}" data-fb-action="${action}" ${extra}>${ico?icon(ico):''}<span>${label}</span></button>`; }
  function link(url,label,ico='arrow',cls='') {return `<a class="fb-button ${cls}" href="${esc(C.safeURL(url))}" target="_blank" rel="noopener noreferrer">${icon(ico)}<span>${label}</span></a>`;}
  function mapURL(p, directions=false) {const query=encodeURIComponent(p.address?`${p.name.en}, ${p.address}`:p.name.en);return `https://www.google.com/maps/${directions?'dir/?api=1&destination=':'search/?api=1&query='}${query}${p.googlePlaceId?'&'+(directions?'destination_place_id':'query_place_id')+'='+encodeURIComponent(p.googlePlaceId):''}`;}
  const isGFView=()=>filters.category==='gf'||filters.gf;
  const prepNames=()=>({dedicated:t('مخصّص بالكامل بحسب المشغّل','Dedicated, per operator'),separate:t('فصل موثّق في التحضير','Published separation controls'),options:t('خيارات GF · أكّدوا الإجراءات','GF menu · confirm procedures'),community:t('مذكور في المراجعات · يحتاج تأكيد','Guest reports · confirm first')});
  const mealNames=()=>({all:t('كل أنواع الأكل','All food'),breakfast:t('فطور وكورنيتو','Breakfast & cornetti'),pizza:t('بيتزا','Pizza'),pasta:t('باستا ولازانيا','Pasta & lasagna'),meal:t('غدا وعشا','Lunch & dinner'),dessert:t('حلويات وشوكولاتة','Desserts & chocolate'),gelato:t('جيلاتو','Gelato'),groceries:t('مونة للشقة','Apartment groceries')});
  function gfBadge(p){return p.gfEvidence?`<span class="fb-gf-badge fb-gf-${esc(p.gfEvidence.preparation)}">${icon('leaf')}${prepNames()[p.gfEvidence.preparation]||''}</span>`:'';}
  function gfIntroHTML(){
    const eligible=places.filter(C.hasGF),dedicated=eligible.filter(p=>p.gfEvidence?.preparation==='dedicated').length,separate=eligible.filter(p=>p.gfEvidence?.preparation==='separate').length;
    return `<div class="fb-gf-hero"><div><span class="fb-kicker">RAYA’S GLUTEN-FREE BOLOGNA</span><h1>${t('إلكِ مكان عالسفرة، يا راية.','A seat at every table, Raya.')}</h1><p>${t('بيتزا، باستا، فطور وحلو. أماكن مخصّصة ومطاعم للعيلة كلها، مع تفاصيل التحضير والمصادر بكل بطاقة.','Pizza, pasta, breakfast and sweet stops. Dedicated venues and restaurants for the whole family, with preparation evidence on every card.')}</p><div class="fb-card-actions">${button('gf-card',t('كرت السيلياك بالإيطالي','Italian coeliac card'),'book')}${button('gf-area',t('حول الشقة','Near the apartment'),'home','data-area="apartment"')}${button('gf-area',t('حول المعرض','Near the fair'),'pin','data-area="fair"')}</div></div><div class="fb-gf-stats"><div><b>${eligible.length}</b><span>${t('مكان وخيار مدروس','researched places')}</span></div><div><b>${dedicated}</b><span>${t('مخصّص بحسب المشغّل','operator says dedicated')}</span></div><div><b>${separate}</b><span>${t('يشرح إجراءات فصل','published separation')}</span></div></div></div>`;
  }
  function gfFiltersHTML(){return `<div class="fb-gf-filters"><div class="fb-filters"><label>${t('قريب من وين؟','Near which stop?')}<select data-filter="gfArea">${opt('all',t('كل بولونيا وضواحيها','Bologna & surroundings'),filters.gfArea)}${opt('apartment',t('الشقة · ضمن 1.5 كم','Apartment · within 1.5 km'),filters.gfArea)}${opt('fair',t('المعرض · ضمن 2.5 كم','Fair · within 2.5 km'),filters.gfArea)}</select></label><label>${t('شو بدنا ناكل؟','What shall we eat?')}<select data-filter="gfMeal">${Object.entries(mealNames()).map(([k,v])=>opt(k,v,filters.gfMeal)).join('')}</select></label><label>${t('طريقة التحضير','Preparation evidence')}<select data-filter="gfPreparation">${opt('all',t('كل الخيارات مع توضيح الدليل','All options, with evidence'),filters.gfPreparation)}${Object.entries(prepNames()).map(([k,v])=>opt(k,v,filters.gfPreparation)).join('')}</select></label></div><p class="fb-source">${t('المسافات خط مستقيم من Corte Petroni أو مدخل Costituzione للمعرض، وليست مدة المشي. فلتر القرب يعرض المواقع ذات الإحداثيات فقط؛ Google Maps يحسب الطريق الفعلي.','Distances are straight lines from Corte Petroni or the fair’s Costituzione entrance, not walking times. Nearby filters include mapped coordinates only; Google Maps calculates the actual route.')}</p></div>`;}
  function gfEvidenceHTML(p){
    const g=p.gfEvidence;if(!g)return '';
    return `<section class="fb-gf-evidence"><span class="fb-kicker">GLUTEN-FREE · ${esc(g.checkedOn||'2026-12-11')}</span><h3>${t('شو تأكّدنا منه؟','What did we verify?')}</h3>${gfBadge(p)}<p>${esc(desc(g,'process'))}</p><div class="fb-gf-food"><b>${t('شو بتقدروا تطلبوا؟','What can you order?')}</b><p>${esc(desc(g,'food'))}</p></div>${g.practical?`<p class="fb-note">${esc(desc(g,'practical'))}</p>`:''}<div class="fb-gf-aic"><b>AIC / AFC</b><p>${esc(desc(g,'aic'))}</p></div>${g.community?`<div class="fb-gf-reviews"><h4>${t('شو بتحكي المراجعات؟','What do guests report?')}</h4><p>${esc(desc(g,'community'))}</p><small>${t('تجارب شخصية وليست فحصاً للمطبخ أو ضماناً لعدم التلوث.','Personal experiences, not a kitchen inspection or a cross-contact guarantee.')}</small></div>`:''}<details class="fb-gf-sources"><summary>${t('المصادر وتفاصيل التحقق','Sources & verification details')} (${(g.sources||[]).length})</summary><ul>${(g.sources||[]).map(s=>`<li><a href="${esc(C.safeURL(s.url))}" target="_blank" rel="noopener noreferrer">${esc(typeof s.label==='object'?desc(s,'label'):s.label||C.safeURL(s.url)||t('المصدر','Source'))}</a><small>${esc(({official:t('المطعم','Venue'),community:t('تجارب الزوّار','Guest reports'),social:t('منشور عام','Public post'),association:t('جمعية السيلياك','Coeliac association'),registry:t('سجل صحي','Health register')})[s.kind]||s.kind||'')}</small></li>`).join('')}</ul><p>${t('تمت مراجعة المصادر العامة؛ لم نتصل بالمطعم ولم نفحص مطبخه. أكّدوا السيلياك، الفصل وتوفّر الصنف عند الحجز.','Public sources reviewed; we did not contact or inspect the kitchen. Confirm coeliac handling, separation and availability when booking.')}</p></details></section>`;
  }
  function gfResearchHTML(){return `<div class="fb-gf-research"><details class="fb-panel"><summary>${t('جمعية السيلياك الإيطالية: كيف نتحقق؟','Italian coeliac association: how to check')}</summary><p>${t('AIC هي الجمعية الإيطالية للسيلياك، وAFC برنامج الأكل خارج البيت. دليل العضوية الحالي يحتاج دخولاً؛ المتاح للسياح الأجانب AIC Mobile Welcome لمدة 15 يوماً. لذلك ميّزنا ادعاء المطعم بعضوية AIC عن تأكيد إدراجه اليوم. السجل الصحي الإقليمي والملصق على الباب ليسا بديلين عن الدليل الحالي.','AIC is the Italian coeliac association; AFC is its eating-out programme. Its current directory needs access. Foreign visitors can use AIC Mobile Welcome for 15 days. An operator’s AIC claim is therefore labelled separately from a verified current listing. A regional notification or window sticker does not replace the current directory.')}</p>${link('https://www.celiachia.it/dieta-senza-glutine/alimentazione-fuori-casa/ricerca-esercizi/',t('دليل AIC الرسمي','Official AIC directory'),'globe')}${link('https://emiliaromagna.celiachia.it/',t('AIC إيميليا رومانيا','AIC Emilia-Romagna'),'globe')}</details><details class="fb-panel"><summary>${t('المراجعات والسوشال: شو اعتمدنا؟','Reviews & social sources: what we used')}</summary><p>${t('راجعنا صفحات المطاعم ومنيوهاتها، Google Maps المتاح للعامة، مجتمع Gluto وFind Me Gluten Free، وتغطيات متخصصة ومنشورات عامة. التقييم العام أو الإعلان المدفوع لا يثبت ملاءمة السيلياك. البحث الكامل داخل مراجعات Google طلب تسجيل دخول، وبعض صفحات التواصل لم تُتح بالكامل؛ ما نسبنا لها معلومات لم نقرأها.','We reviewed venue sites and menus, public Google Maps, Gluto and Find Me Gluten Free, specialist reports and public posts. Overall star ratings and paid ads do not establish coeliac suitability. Full Google review search required sign-in and some social pages were not fully accessible; unread content was not used as evidence.')}</p>${(gfResearch.sources||[]).map(s=>link(s.url,esc(desc(s,'label')),'globe')).join('')}</details><details class="fb-panel"><summary>${t('أماكن استبعدناها أو تحتاج إعادة تأكيد','Places excluded or needing rechecking')}</summary><ul>${(gfResearch.exclusions||[]).map(x=>`<li><b>${esc(x.name)}</b> — ${esc(desc(x,'reason'))}${x.source?` <a href="${esc(C.safeURL(x.source))}" target="_blank" rel="noopener noreferrer">${t('المصدر','Source')}</a>`:''}</li>`).join('')}</ul></details></div>`;}
  const coeliacItalian='Sono celiaca. Non è una preferenza alimentare. Potete preparare il mio pasto senza glutine evitando contaminazioni? Usate una zona e utensili dedicati? La pasta viene cotta in acqua separata? Il forno e l’olio per friggere sono dedicati? Per favore confermate anche gli ingredienti di salse e condimenti. Grazie.';
  function coeliacCard(){showDialog(`<div class="fb-dialog-content"><span class="fb-kicker">SHOW THIS AT THE RESTAURANT</span><h2>${t('كرت راية بالإيطالي','Raya’s Italian coeliac card')}</h2><p class="fb-coeliac-italian" lang="it" dir="ltr">${coeliacItalian}</p><p>${t('أنا عندي سيلياك. هل يمكن تحضير وجبتي بدون جلوتين ومنع التلوث؟ هل تستخدمون منطقة وأدوات مخصّصة، وماء طبخ منفصلاً للباستا، وفرناً وزيت قلي مخصّصين؟ تأكدوا أيضاً من مكونات الصلصات والتتبيلات.','I have coeliac disease. Can you prepare my meal without gluten and avoid cross-contact? Do you use dedicated preparation and utensils, separate pasta water, and dedicated oven and frying oil? Please also check sauces and seasonings.')}</p>${button('gf-copy',t('انسخ النص الإيطالي','Copy Italian text'),'book','', 'primary')}<p>${t('للحجز: أكّدوا اسم الفرع نفسه، واذكروا السيلياك قبل الوصول. وجود طعام عادي في المكان يستدعي سؤالاً عن الإجراءات، ولا يثبت وحده أنه غير مناسب.','When booking, confirm the exact branch and mention coeliac disease. A mixed menu calls for checking procedures; it does not by itself establish unsuitability.')}</p></div>`,t('كرت السيلياك','Coeliac card'));}
  function connectMapLinks() {
    if(!map)return;
    const bindLocationPopup=layer=>{
      if(layer instanceof L.Marker&&!layer.getPopup()){
        layer.bindPopup(()=>{const title=document.createElement('b');title.textContent=t('الموقع المحدد','Selected location');return title;});
      }
    };
    map.on('layeradd',event=>bindLocationPopup(event.layer));
    map.eachLayer(bindLocationPopup);
    map.on('popupopen',event=>{
      const popup=event.popup,content=popup.getElement()?.querySelector('.leaflet-popup-content');
      if(!content)return;
      const existing=content.querySelector('a[href*="google.com/maps"]');
      if(existing&&!existing.hasAttribute('data-fb-map-coordinates'))return;
      const point=popup.getLatLng();
      if(!point||!Number.isFinite(point.lat)||!Number.isFinite(point.lng)||Math.abs(point.lat)>90||Math.abs(point.lng)>180)return;
      const action=existing||document.createElement('a');
      action.href='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(point.lat+','+point.lng);
      action.target='_blank';action.rel='noopener noreferrer';action.className='fb-button primary';action.style.marginTop='10px';
      action.textContent=t('افتح في Google Maps','Open in Google Maps');
      if(!existing){
        action.setAttribute('data-fb-map-coordinates','');
        const wrapper=document.createElement('div');
        while(content.firstChild)wrapper.append(content.firstChild);
        const row=document.createElement('div');row.append(action);wrapper.append(row);
        popup.setContent(wrapper);
      }
    });
  }
  function photo(p) {
    if(images[p.id] && C.safeURL(images[p.id].url))return {url:images[p.id].url,label:images[p.id].label?.[state.language]||t('صورة من مصدر الوجهة','Photo from venue source'),source:images[p.id].source};
    const exact={piazza:'bologna',stefano:'walk',sanluca:'porticoes',ferrari:'ferrari',salaborsa:'library',sangiuliano:'rimini'};
    const k=exact[p.id] || (p.city==='rimini'?'rimini':({taste:(p.tags||[]).includes('cheese')?'cheese':(p.tags||[]).includes('chocolate')?'chocolate':'pastry',gf:'pastry',shopping:'shopping',walk:'porticoes',museum:'library',kids:'gelato'})[p.category]) || 'bologna';
    return {url:`assets/${k}.webp`,label:exact[p.id]?t('صورة الوجهة','Destination photo'):t('صورة لأجواء التجربة','Experience mood photo'),source:null};
  }
  function distanceLabel(p) {
    if(p.city!=='bologna')return cityName(p.city);
    const reference=isGFView()&&filters.gfArea!=='all'?filters.gfArea:filters.sort==='fair'?'fair':'apartment',d=C.distance(C.anchors[reference],p);
    return d===null?cityName(p.city):`${d<1?Math.round(d*1000)+' '+t('م','m'):d.toFixed(1)+' '+t('كم','km')} ${reference==='fair'?t('عن المعرض · خط مستقيم','from fair · straight line'):t('عن الشقة · خط مستقيم','from apartment · straight line')}`;
  }
  function card(p, compact=false) {
    const saved=state.favorites.includes(p.id),ph=photo(p);
    return `<article class="fb-place-card${compact?' fb-compact':''}" data-place="${esc(p.id)}">
      <div class="fb-place-photo"><button class="fb-photo-open" data-fb-action="detail" data-id="${esc(p.id)}" aria-label="${esc(t('تفاصيل ','Details of ')+name(p))}"><img src="${ph.url}" alt="${esc(ph.label)}" loading="lazy" width="640" height="420"><span class="fb-photo-label">${ph.label}</span></button><button class="fb-save-button${saved?' saved':''}" data-fb-action="favorite" data-id="${esc(p.id)}" aria-label="${esc(t(saved?'إزالة من المفضلة: ':'حفظ في المفضلة: ',saved?'Unsave: ':'Save: ')+name(p))}" aria-pressed="${saved}">${icon('heart')}</button><span class="fb-env-badge">${icon(p.environment==='indoor'?'home':p.environment==='covered'?'shield':'sun')}${environmentName(p.environment)}</span></div>
      <div class="fb-place-body"><div class="fb-meta"><span>${categoryNames()[p.category] || ''}</span><span>${cityName(p.city)}</span></div><h3 class="fb-place-title"><button data-fb-action="detail" data-id="${esc(p.id)}">${esc(name(p))}</button></h3>${gfBadge(p)}<p class="fb-place-desc">${esc(desc(p,'description'))}</p>${p.gfEvidence?`<p class="fb-gf-card-food">${esc(desc(p.gfEvidence,'food'))}</p>`:''}
      <div class="fb-card-footer"><span>${icon('clock')}${p.minutes} ${t('دقيقة تقريباً','min approx.')}</span>${p.booking?`<span>${t('حجز مسبق','Reserve ahead')}</span>`:''}</div><p class="fb-distance">${icon('pin')}${distanceLabel(p)}</p>
      <div class="fb-card-actions">${button('detail',t('اكتشف المكان','Explore'),'arrow',`data-id="${esc(p.id)}"`,'primary')}${button('add',t('أضف ليومنا','Add to day'),'plus',`data-id="${esc(p.id)}"`,'subtle')}</div></div></article>`;
  }
  function empty(text,reset=false) {return `<div class="fb-empty">${icon('compass')}<h3>${text}</h3><p>${t('غيّر الفلاتر أو جرّب وقتاً أطول؛ بنلاقي شيئاً يناسبكم.','Try different filters or a little more time to find your next stop.')}</p>${reset?button('reset',t('مسح الفلاتر','Reset filters'),'close'):''}</div>`;}
  function setLanguage() {
    document.documentElement.lang=state.language;document.documentElement.dir=state.language==='ar'?'rtl':'ltr';
    document.body.classList.toggle('fb-en',state.language==='en');
  }
  function header() {
    const u=currentUser();
    $('fb-top').innerHTML=`<button class="fb-brand" data-fb-action="go" data-tab="home" aria-label="Fam-Bam home"><span class="fb-brand-mark">${icon('compass')}</span><span><b dir="ltr">fam bam<span class="fb-brand-dot">.</span></b><small>ITALY, TOGETHER</small></span></button><div class="fb-header-actions"><span class="fb-header-trip">${t('إيطاليا · كانون الثاني 2027','Italy · January 2027')}</span><button class="fb-icon-button" data-fb-action="language" aria-label="${t('Switch to English','التبديل إلى العربية')}"><span>${state.language==='ar'?'EN':'ع'}</span></button><button class="fb-icon-button" data-fb-action="saved" aria-label="${t('المفضلة','Saved places')}">${icon('heart')}<small>${state.favorites.length||''}</small></button><button class="fb-avatar" data-fb-action="profile" aria-label="${t('اختيار فرد من العائلة','Choose family profile')}">${u?esc((state.language==='ar'?u.ar:u.tr).slice(0,1)):icon('users')}</button></div>`;
    if($('fb-return-home'))$('fb-return-home').innerHTML=link(mapURL(APARTMENT,true),t('رجعنا عالشقة','Back to our apartment'),'home','primary');
    const nav=[['home','home',t('الرئيسية','Home')],['discover','compass',t('اكتشف','Explore')],['planner','calendar',t('يومنا','Our day')],['map','map',t('الخريطة','Map')],['more','more',t('المزيد','More')]];
    $('fb-bottom').innerHTML=nav.map(([id,ic,lab])=>`<button class="fb-nav-item tab${active===id?' active':''}" data-t="${id}" data-fb-action="go" data-tab="${id}" ${active===id?'aria-current="page"':''}>${icon(ic)}<span>${lab}</span></button>`).join('');
  }
  function weatherText() {
    if(weather.status==='loading')return t('جاري تحديث الطقس…','Updating weather…');
    if(weather.status==='error')return t('الطقس غير متاح الآن','Weather unavailable');
    if(!weather.data)return t('جاري ربط الطقس…','Connecting weather…');
    const c=weather.data.current;return `${Math.round(c.temperature_2m)}° · ${cityName(weather.city)}${weather.status==='cached'?' · '+t('محفوظ','cached'):''}`;
  }
  function home() {
    const u=currentUser();const days=Math.max(0,Math.ceil((Date.parse('2027-01-12T11:20:00Z')-Date.now())/86400000));
    const picks=['majanishop','granreno','carpigiani'].map(id=>places.find(p=>p.id===id)).filter(Boolean);
    const quick=[['planner','calendar',t('خطّط يومنا','Plan our day')],['shopping','bag',t('مولات وتسوق','Shopping')],['taste','coffee',t('تذوق إيطاليا','Taste Italy')],['kids','spark',t('نشاطات الأولاد','Kids & fun')],['walk','walk',t('حارات حلوة','Lovely walks')],['gf','leaf',t('جلوتين فري','Gluten free')],['discount','bag',t('عارضو MARCA','MARCA exhibitors')]];
    $('s-home').innerHTML=`<div class="fb-welcome"><div><span class="fb-kicker">${t('رحلتنا العائلية','OUR FAMILY ADVENTURE')}</span><h2>${t('أهلاً '+(u?u.ar:'بالعيلة')+'، وين نروح؟','Ciao '+(u?u.tr:'family')+', where to?')}</h2></div><button class="fb-weather" data-fb-action="weather">${icon('sun')}<span>${weatherText()}<small>${t('تحديث تلقائي · طقس اليوم','Automatic updates · today’s weather')}</small></span></button></div>
    <div class="fb-hero"><img class="fb-hero-image" src="assets/bologna.webp" alt="${t('ساحة ماجوري في بولونيا','Piazza Maggiore in Bologna')}" width="1400" height="850" fetchpriority="high"><div class="fb-hero-shade"></div><div class="fb-hero-content"><span class="fb-eyebrow">LA DOLCE VITA, IN FAMIGLIA</span><h1>${t('إيطاليا،<br>أحلى مع بعض.','Italy is better<br>together.')}</h1><p>${t('حارات نتمشّى فيها، شوكولاتة تدفّينا،<br>وذكريات إلنا كلنا.','Little streets, warm chocolate,<br>and memories for all of us.')}</p><div class="fb-hero-tags"><span>${icon('calendar')}${t('بولونيا · 12–16 كانون الثاني','Bologna · 12–16 January')}</span><span>${days?`${days} ${t('يوم وتبدأ الحكاية','days to our adventure')}`:t('كل رحلة إلها حكاية','Every trip has a story')}</span></div>${button('go',t('نكتشف إيطاليا','Let’s explore Italy'),'arrow','data-tab="discover"','primary')}</div><span class="fb-hero-caption">BOLOGNA · EMILIA-ROMAGNA</span></div>
    <div class="fb-quick-grid">${quick.map(([id,ic,lab])=>`<button class="fb-quick-link" data-fb-action="${['planner','discount'].includes(id)?'go':'category'}" data-${['planner','discount'].includes(id)?'tab':'category'}="${id}"><span class="fb-quick-icon">${icon(ic)}</span><span>${lab}</span></button>`).join('')}</div>
    <div class="fb-section-heading"><div><span class="fb-kicker">${t('على مزاج العيلة','MAKE IT YOUR DAY')}</span><h2>${t('شو نعمل اليوم؟','What shall we do today?')}</h2><p>${t('اختاروا الجو والوقت، وبنرتّب لكم خيارات مناسبة.','Choose the weather and your time. Find something that fits.')}</p></div></div>${plannerBox(true)}
    <div class="fb-section-heading"><div><span class="fb-kicker">${t('لحظات إيطالية','LITTLE ITALIAN MOMENTS')}</span><h2>${t('كل مشوار، إله طعم','Find your kind of adventure')}</h2></div></div>
    <div class="fb-feature-grid">${feature('walk','porticoes',t('تحت الأروقة','Under the porticoes'),t('حارات جميلة ومشي على مهلكم','Beautiful lanes. At your own pace.'))}${feature('taste','pastry',t('قهوة، كورنيتو وشوكولاتة','Coffee, cornetti & chocolate'),t('استراحة دافية بين المشاوير','A warm pause between adventures.'))}${feature('shopping','shopping',t('يوم دافي بالمول','A cosy shopping day'),t('تسوّق واستراحة لما الدنيا تمطر','Shopping and a break from the rain.'))}</div>
    <div class="fb-section-heading"><div><span class="fb-kicker">${t('مختارة إلكم','CURATED FOR YOUR FAMILY')}</span><h2>${t('حطّوها على قائمتكم','Make room for these')}</h2></div><button class="fb-text-button" data-fb-action="go" data-tab="discover">${t('كل الأماكن','All places')}${icon('arrow')}</button></div>
    <div class="fb-grid">${picks.length?picks.map(p=>card(p)).join(''):loaded?empty(t('ابدؤوا من صفحة اكتشف','Start exploring')):`<div class="fb-panel">${loadError?t('تعذّر تحميل الأماكن. جرّب إعادة التحميل.','Could not load places. Try again.'):t('بنحضّر الأماكن…','Loading your places…')}</div>`}</div>
    <div class="fb-two-col fb-home-extras"><div class="fb-panel"><span class="fb-kicker">ALMOND DISCOVERY</span><h2>${t('فكرة حلوة تبدأ من هون','A delicious idea starts here')}</h2><p>${t('دوّن الحشوة، القوام، التغليف والفكرة اللي بدك ترجع فيها لألموند.','Capture the filling, texture, packaging and the idea to bring home to Almond.')}</p>${button('go',t('دفتر أفكار ألموند','Open Almond notebook'),'book','data-tab="almond"','primary')}</div><div class="fb-panel"><span class="fb-kicker">FAMILY MEMORIES</span><h2>${t('أحلى إشي؟ ذكرياتنا','The best part? Our memories')}</h2><p>${t('صورة وكلمتين عن كل يوم. ألبومكم يبقى محفوظاً على جهازكم.','A photo and a few words from every day, saved on your device.')}</p>${button('go',t('ألبوم الرحلة','Our travel journal'),'camera','data-tab="journal"')}</div></div>`;
    renderPlanResults('fb-home-results');imageFallbacks($('s-home'));
  }
  function feature(category,img,title,subtitle) {return `<button class="fb-feature" data-fb-action="category" data-category="${category}"><img src="assets/${img}.webp" alt="" loading="lazy" width="640" height="500"><span class="fb-feature-content"><b>${title}</b><small>${subtitle}</small>${icon('arrow')}</span></button>`;}
  function opt(value,label,selected) {return `<option value="${esc(value)}" ${value===selected?'selected':''}>${label}</option>`;}
  function plannerBox(homeMode=false) {
    const prefix=homeMode?'home':'day';
    return `<div class="fb-planner-box"><div class="fb-planner-heading">${icon('spark')}<span>${t('اختيارات صغيرة، يوم أحلى','Small choices. A lovelier day.')}</span><span class="fb-chip">${t('اقتراحات حسب اختياراتك','Based on your choices')}</span></div><div class="fb-planner-controls">
    <label for="fb-${prefix}-city">${t('وين؟','Where?')}<select id="fb-${prefix}-city" data-plan="city">${['bologna','rimini'].map(c=>opt(c,cityName(c),planner.city)).join('')}</select></label>
    <label for="fb-${prefix}-weather">${t('كيف الجو؟','Weather?')}<select id="fb-${prefix}-weather" data-plan="weather">${[['auto',t('تلقائي من الطقس','Automatic weather')],['cold',t('بارد · اختيار يدوي','Cold · manual')],['rain',t('مطر · داخلي فقط','Rain · indoors only')],['sun',t('مشمس','Sunny')]].map(([v,l])=>opt(v,l,planner.weather)).join('')}</select></label>
    <label for="fb-${prefix}-mood">${t('شو مزاجكم؟','In the mood for?')}<select id="fb-${prefix}-mood" data-plan="mood">${[['family',t('وقت للعيلة','Family time')],['kids',t('نشاط للأولاد','Kids’ activities')],['taste',t('تذوق ومخابز','Food & pastry')],['shopping',t('تسوق','Shopping')],['walk',t('تمشية وتصوير','Walking & photos')]].map(([v,l])=>opt(v,l,planner.mood)).join('')}</select></label>
    <label for="fb-${prefix}-hours">${t('معكم وقت؟','Time available?')}<select id="fb-${prefix}-hours" data-plan="hours">${[2,3,6].map(v=>opt(String(v),v+' '+t('ساعات','hours'),String(planner.hours))).join('')}</select></label></div>
    ${homeMode?'':`<div class="fb-planner-options"><label>${t('التاريخ المقترح','Planned date')}<input type="date" value="${planner.date}" data-plan="date"></label><label class="fb-checkbox"><input type="checkbox" data-plan="gf" ${planner.gf?'checked':''}>${t('خيارات جلوتين فري فقط','Gluten-free options only')}</label><label class="fb-checkbox"><input type="checkbox" data-plan="dayTrips" ${planner.dayTrips?'checked':''}>${t('تشمل رحلة مودينا / مارانيلو','Include Modena / Maranello day trips')}</label></div>`}
    <div id="fb-${homeMode?'home':'day'}-results" class="fb-plan-results" aria-live="polite"></div><p class="fb-source">${t('كل اقتراح بديل مستقل. مدته تشمل الزيارة، التنقل ذهاباً وإياباً واستراحة قصيرة. تحقّق من الحجز والمواعيد قبل الانطلاق.','Each suggestion is a separate alternative. Its estimate includes the visit, return travel and a short break. Check booking and opening times before leaving.')}</p></div>`;
  }
  function renderPlanResults(target) {
    const el=$(target);if(!el)return;
    if(!loaded){el.innerHTML=`<p>${t('تحميل الاقتراحات…','Loading suggestions…')}</p>`;return;}
    const planned=automaticPlanWeather();
    const list=C.planCandidates(places,{...planner,weather:planned.mode},state.favorites);
    el.innerHTML=`<p class="fb-note fb-plan-weather">${icon(planned.mode==='rain'?'rain':'sun')}${esc(planned.note)}</p>`+(list.length?list.map(({place:p,totalMinutes})=>`<div class="fb-list-row"><div class="fb-result-icon">${icon(p.category==='taste'||p.category==='gf'?'coffee':p.category==='shopping'?'bag':'compass')}</div><div><b>${esc(name(p))}</b><small>${environmentName(p.environment)} · ${Math.ceil(totalMinutes/15)*15} ${t('دقيقة إجمالاً تقريباً','min total, approx.')}${p.booking?' · '+t('حجز مسبق','Reserve ahead'):''}</small></div>${button('detail',t('شوفه','Details'),'arrow',`data-id="${esc(p.id)}"`,'subtle')}</div>`).join(''):empty(t('ما في خيار مطابق لهالاختيارات','No exact match for these choices')));
  }
  function discover() {
    const cats=categoryNames();
    $('s-discover').innerHTML=`${isGFView()?gfIntroHTML():''}<div class="fb-page-title${isGFView()?' fb-gf-page-title':''}"><span class="fb-kicker">DISCOVER ITALY</span><h1>${isGFView()?t('دليل راية للجلوتين فري','Raya’s gluten-free guide'):filters.saved?t('أماكن بدنا نجربها','Places we’re dreaming of'):t('كل يوم، اكتشاف جديد','A new discovery every day')}</h1><p>${t('أروقة بولونيا، نكهات إيطالية، ووقت حلو للعيلة.','Bologna’s arcades, Italian flavours, and time together.')}</p></div>
      <div class="fb-search-wrap">${icon('search')}<input id="fb-search" type="search" value="${esc(filters.query)}" placeholder="${isGFView()?t('بيتزا، كرواسان، باستا، اسم مطعم…','Pizza, cornetti, pasta, a restaurant…'):t('شوكولاتة، أجبان، كورنيتو، مول…','Chocolate, cheese, cornetti, a mall…')}" aria-label="${t('البحث عن مكان','Search places')}">${button('reset',t('مسح','Clear'),'close','','subtle')}</div>
      <div class="fb-chip-row">${Object.entries(cats).map(([k,l])=>`<button class="fb-chip-button${filters.category===k?' active':''}" data-fb-action="category" data-category="${k}" aria-pressed="${filters.category===k}">${l}</button>`).join('')}</div>
      <div class="fb-filters"><label>${t('المدينة','City')}<select data-filter="city">${['all','bologna','rimini','modena'].map(v=>opt(v,cityName(v),filters.city)).join('')}</select></label><label>${t('الجو والمكان','Setting')}<select data-filter="environment">${opt('all',t('كل الأجواء','Any setting'),filters.environment)}${['indoor','covered','outdoor'].map(v=>opt(v,environmentName(v),filters.environment)).join('')}</select></label><label>${t('الترتيب','Sort')}<select data-filter="sort">${opt('recommended',t('اختياراتنا','Curated order'),filters.sort)}${opt('distance',t('الأقرب للشقة','Near the apartment'),filters.sort)}${opt('fair',t('الأقرب للمعرض','Near the fair'),filters.sort)}${opt('time',t('الأقصر وقتاً','Shortest visit'),filters.sort)}</select></label></div>
      <div class="fb-chip-row fb-filter-toggles">${[['gf','leaf',t('جلوتين فري','Gluten free')],['family','users',t('مناسب للعيلة','Family friendly')],['saved','heart',t('المفضلة','Saved')],['halal','shield',t('حلال موثّق','Documented halal')]].map(([k,ic,l])=>`<button class="fb-chip-button${filters[k]||(k==='gf'&&filters.category==='gf')?' active':''}" data-fb-action="toggle-filter" data-filter="${k}" aria-pressed="${!!filters[k]||(k==='gf'&&filters.category==='gf')}">${icon(ic)}${l}</button>`).join('')}</div>
      ${isGFView()?gfFiltersHTML():''}<div id="fb-discovery-count" class="fb-result-count" aria-live="polite"></div><div id="fb-discovery-grid" class="fb-grid"></div><p class="fb-source">${t('مصادر الأماكن راجعتها بتاريخ 11 كانون الأول 2026. المواعيد والتذاكر قد تتغير. الصور التوضيحية معنونة داخل البطاقة.','Place sources checked on 11 December 2026. Hours and tickets may change. Mood photos are labelled on each card.')}</p>`;
    renderDiscoveryResults();
    if(filters.category==='shopping')$('s-discover').insertAdjacentHTML('beforeend',shoppingHTML());
    if(isGFView())$('s-discover').insertAdjacentHTML('beforeend',gfResearchHTML());
  }
  function renderDiscoveryResults() {
    const grid=$('fb-discovery-grid');if(!grid)return;
    let list=C.filterPlaces(places,filters,state.favorites);
    const reference=C.anchors[isGFView()&&filters.gfArea!=='all'?filters.gfArea:filters.sort==='fair'?'fair':'apartment'];
    if(filters.sort==='distance'||filters.sort==='fair'||(isGFView()&&filters.gfArea!=='all'))list.sort((a,b)=>(C.distance(reference,a)??Infinity)-(C.distance(reference,b)??Infinity));
    else if(isGFView()&&filters.sort==='recommended')list.sort((a,b)=>(a.gfEvidence?.priority??50)-(b.gfEvidence?.priority??50));
    if(filters.sort==='time')list.sort((a,b)=>a.minutes-b.minutes);
    $('fb-discovery-count').textContent=`${list.length} ${t('مكان يناسب اختياراتكم','places match your choices')}`;
    grid.innerHTML=list.length?list.map(p=>card(p)).join(''):empty(t(filters.halal?'لا يوجد مكان موثّق بالحلال ضمن هذه الفلاتر':'ما في نتائج لهالفلاتر',filters.halal?'No documented halal places match these filters':'No places match these filters'),true);
    if(isGFView())grid.insertAdjacentHTML('beforebegin', $('fb-gf-note')?'':`<p id="fb-gf-note" class="fb-note">${t('مخصّص للجلوتين فري يختلف عن مطبخ يقدم خيارات. تفاصيل كل بطاقة توضّح الفرق؛ اسألوا عن منع التلوث المتبادل.','A dedicated gluten-free kitchen differs from one offering options. Read each card and ask about cross-contact procedures.')}</p>`);
    else $('fb-gf-note')?.remove();imageFallbacks(grid);
  }
  function showDialog(html,label) {
    const dialog=$('fb-dialog');dialog.innerHTML=`<div class="fb-dialog-sheet"><button class="fb-dialog-close fb-icon-button" data-fb-action="close" aria-label="${t('إغلاق','Close')}">${icon('close')}</button>${html}</div>`;dialog.setAttribute('aria-label',label);
    if(!dialog.open)dialog.showModal();document.body.classList.add('fb-modal-open');imageFallbacks(dialog);
  }
  function closeDialog() {$('fb-dialog').close();document.body.classList.remove('fb-modal-open');modalPlace=null;}
  function detail(id) {
    const p=places.find(x=>x.id===id);if(!p)return;modalPlace=id;
    const ph=photo(p),gf=p.gf==='dedicated'?t('مطبخ / مخبز مخصّص للجلوتين فري بحسب المصدر. أكّدوا التعامل مع السيلياك عند الطلب.','Dedicated gluten-free kitchen / bakery according to its source. Confirm coeliac handling when ordering.'):p.gf==='options'?t('يوفّر خيارات جلوتين فري. تفاصيل فصل التحضير تختلف؛ راجعوا الأدلة أدناه وأكّدوا الإجراءات.','Offers gluten-free options. Preparation separation varies; read the evidence below and confirm procedures.'):t('لم نثبت ملاءمته للسيلياك. اسألوا قبل الطلب.','Coeliac suitability has not been verified. Ask before ordering.');
    showDialog(`<div class="fb-dialog-photo"><img src="${ph.url}" alt="${esc(ph.label)}" width="900" height="500"><span class="fb-photo-label">${ph.label}</span></div><div class="fb-dialog-content"><div class="fb-meta">${categoryNames()[p.category]} · ${cityName(p.city)}</div><h2>${esc(name(p))}</h2><div class="fb-chip-row"><span class="fb-chip">${environmentName(p.environment)}</span><span class="fb-chip">${p.minutes} ${t('دقيقة تقريباً','min approx.')}</span>${p.booking?`<span class="fb-chip">${t('الحجز مطلوب / موصى به','Booking required / recommended')}</span>`:''}</div><p>${esc(desc(p,'description'))}</p><div class="fb-note">${esc(desc(p,'tip'))}</div><p>${icon('pin')}${esc(p.address)}</p><p class="fb-source">${distanceLabel(p)}</p>${gfEvidenceHTML(p)}${['taste','gf'].includes(p.category)?`<div class="fb-panel"><h3>${t('حتى نختار أكلنا صح','Choose food with confidence')}</h3>${p.gfEvidence?'':`<p>${gf}</p>`}<p>${p.halal==='confirmed'?t('الحلال موثّق في المصدر؛ تحقّق من الصنف الذي تطلبه.','Halal documented by the source; confirm the item you order.'):t('الحلال غير موثّق: اسألوا عن الخنزير والكحول والجيلاتين والمنفحة حسب الصنف.','Halal is unverified: ask about pork, alcohol, gelatine or rennet as relevant.')}</p></div>`:''}<div class="fb-dialog-actions">${link(mapURL(p,true),t('افتح الطريق','Get directions'),'pin','primary')}${button('add',t('أضفه ليومنا','Add to our day'),'plus',`data-id="${esc(id)}"`)}${button('favorite',state.favorites.includes(id)?t('محفوظ بالمفضلة','Saved'):t('احفظه للمرة الجاية','Save for later'),'heart',`data-id="${esc(id)}"`)}${p.phone&&/^[+0-9 ()-]+$/.test(p.phone)?`<a class="fb-button" href="tel:${esc(p.phone.replace(/[^+0-9]/g,''))}">${icon('users')}<span>${t('اتصل لتأكيد الحجز','Call to confirm')}</span></a>`:''}${button('vote',t('رأي العيلة','Ask the family'),'users',`data-id="${esc(id)}"`)}${button('onmap',t('خريطة التطبيق','App map'),'map',`data-id="${esc(id)}"`)}</div><div class="fb-source"><a href="${esc(C.safeURL(p.source))}" target="_blank" rel="noopener noreferrer">${t('المصدر ومعلومات الزيارة','Source & visiting information')}</a> · ${t('تمت المراجعة: 11 كانون الأول 2026','Checked: 11 December 2026')}</div><p class="fb-source">${t('اختيار المكان لا يُنشئ حجزاً. راجع الموقع الرسمي لتأكيد الزيارة.','Adding a place does not make a booking. Confirm your visit with the official venue.')}</p></div>`,name(p));
  }
  function addToDay(id) {
    const p=places.find(x=>x.id===id);if(!p)return;
    showDialog(`<div class="fb-dialog-content"><span class="fb-kicker">OUR DAY, OUR WAY</span><h2>${t('وين نحط '+esc(name(p))+'؟','Make time for '+esc(name(p)))}</h2><p>${t('اختاروا اليوم؛ بتقدروا ترجعوا تغيّروه من «يومنا».','Choose a day. You can change it later in Our day.')}</p><form id="fb-add-form" class="fb-form" data-id="${esc(id)}"><label>${t('يوم الزيارة','Visit date')}<input name="date" type="date" required value="${planner.date}"></label><button class="fb-button primary" type="submit">${icon('plus')}${t('أضف ليومنا','Add to our day')}</button></form></div>`,t('أضف نشاطاً','Add an activity'));
  }
  function imageFallbacks(root) {root?.querySelectorAll('img').forEach(img=>{img.addEventListener('error',()=>{if(!img.dataset.failed){img.dataset.failed='1';img.src='assets/bologna.webp';img.alt=t('صورة من بولونيا','A view of Bologna');const caption=img.parentElement.querySelector('.fb-photo-label')||img.closest('.fb-place-photo')?.querySelector('.fb-photo-label');if(caption)caption.textContent=t('أجواء بولونيا · صورة بديلة','Bologna mood · fallback photo');}else img.style.visibility='hidden';});});}
  function shoppingHTML(){return `<div class="fb-section-heading"><div><span class="fb-kicker">SHOP SMART</span><h2>${t('قبل جولة التسوق','Before you shop')}</h2></div></div><div class="fb-two-col">${shoppingNotes.map(n=>`<article class="fb-panel"><h3>${esc(n.title[state.language])}</h3><p>${esc(n.body[state.language])}</p><a class="fb-source" href="${esc(C.safeURL(n.source))}" target="_blank" rel="noopener noreferrer">${t('المصدر الرسمي','Official source')} · ${esc(n.verifiedOn)}</a></article>`).join('')}</div>`;}
  function ourDay() {
    const dayPlans=state.plans.filter(p=>p.date===planner.date && !p.deleted);
    $('s-planner').innerHTML=`<div class="fb-page-title"><span class="fb-kicker">OUR DAY, OUR WAY</span><h1>${t('يومنا، على مزاجنا','Our day, our way')}</h1><p>${t('نختار نشاطاً أساسياً، ونترك وقتاً للقهوة والراحة.','One main adventure, with room for coffee and a little rest.')}</p></div>${plannerBox()}
    <div class="fb-section-heading"><div><h2>${t('أماكن اخترناها','Places we picked')}</h2><p>${t('إضافاتكم الشخصية بجانب البرنامج الأصلي','Your choices alongside the original itinerary')}</p></div>${button('go',t('برنامج الرحلة الأصلي','Original itinerary'),'calendar','data-tab="days"')}</div>
    <div class="fb-chip-row">${['2027-01-12','2027-01-13','2027-01-14','2027-01-15','2027-01-16'].map(date=>`<button class="fb-chip-button${date===planner.date?' active':''}" data-fb-action="date" data-date="${date}">${date.slice(8)} ${t('كانون الثاني','Jan')}</button>`).join('')}</div>
    <div class="fb-timeline">${dayPlans.length?dayPlans.map(entry=>{const p=places.find(x=>x.id===entry.id);if(!p)return '';return `<article class="fb-timeline-item${entry.done?' done':''}"><div class="fb-timeline-time">${icon(entry.done?'check':'pin')}</div><div class="fb-timeline-body"><h3>${esc(name(p))}</h3><p>${environmentName(p.environment)} · ${p.minutes} ${t('دقيقة تقريباً','min approx.')}</p><div class="fb-card-actions">${button('detail',t('التفاصيل','Details'),'arrow',`data-id="${esc(p.id)}"`)}${button('done',entry.done?t('زرناه','Visited'):t('علّم زرناه','Mark visited'),'check',`data-id="${esc(p.id)}" data-date="${entry.date}"`)}${button('remove-plan',t('إزالة','Remove'),'close',`data-id="${esc(p.id)}" data-date="${entry.date}"`)}</div></div></article>`;}).join(''):empty(t('لسّا ما اخترنا أماكن لهذا اليوم','No places picked for this day yet'))}</div>
    <div class="fb-card-actions">${button('share-plan',t('شارك برنامج اليوم','Share day plan'),'users','', 'primary')}${button('sync',t('زامن خطة العائلة','Sync family plan'),'globe')}${button('go',t('الحجوزات والتذكيرات','Bookings & reminders'),'calendar','data-tab="bookings"')}</div><p id="fb-sync-state" class="fb-source">${t('المفضلة محفوظة على هذا الجهاز. زر المزامنة يدمج إضافات «يومنا» مع مساحة العائلة الموجودة.','Favorites are saved on this device. Sync merges Our day additions with the existing family workspace.')}</p>
    <div class="fb-section-heading"><div><span class="fb-kicker">SLOW DAYS, GOOD DAYS</span><h2>${t('مشاوير على مهلكم','Easy little itineraries')}</h2></div></div>${routesHTML()}`;
    renderPlanResults('fb-day-results');
  }
  const routes=[
    {id:'old-town',title:['قلب بولونيا، على مهلكم','A slow afternoon in old Bologna'],ids:['quadrilatero','tamburini','majanishop','stefano'],tip:['مشوار خارجي مع محطات داخل المحلات. اختاروا 2–3 محطات، وادخلوا لمشروب دافي بين كل تمشية.','An outdoor stroll with indoor shop stops. Pick 2–3 stops and warm up between walks.'],time:['ساعتان إلى 3 تقريباً','Around 2–3 hours']},
    {id:'rainy',title:['لما الدنيا تمطر','When the rain arrives'],ids:['salaborsa','erbe','granreno'],tip:['Salaborsa والسوق خيار للوسط؛ Gran Reno بديل مستقل لنصف يوم، وليس محطة قريبة مشياً.','The library and market work for the centre; Gran Reno is a separate half-day alternative, not a nearby walking stop.'],time:['اختاروا مساراً واحداً','Choose one option']},
    {id:'rimini',title:['ريميني بألوانها','Rimini in colour'],ids:['sangiuliano','fellini','lebefane'],tip:['الحارة للمشمس، المتحف للبرد، والمول للمطر. راجعوا دوام المتحف يوم الاثنين.','The neighbourhood for sun, the museum for cold, the mall for rain. Check Monday museum closure.'],time:['بدائل ليوم ريميني','Options for a Rimini day']}
  ];
  function routesHTML(){return `<div class="fb-collection-grid">${routes.map(r=>`<article class="fb-route-card"><span class="fb-kicker">${t(...r.time)}</span><h3>${t(...r.title)}</h3><div class="fb-route-steps">${r.ids.map((id,i)=>{const p=places.find(x=>x.id===id);return p?`<button data-fb-action="detail" data-id="${id}"><span>${i+1}</span>${esc(name(p))}</button>`:'';}).join('')}</div><p>${t(...r.tip)}</p></article>`).join('')}</div>`;}
  async function syncPlan() {
    if(!currentUser()){profile();notify(t('اختار اسمك أولاً للمزامنة','Choose your family profile to sync'));return;}
    if(typeof SB==='undefined'||!SB||!navigator.onLine){notify(t('المزامنة غير متاحة الآن؛ خطتك باقية على الجهاز.','Sync unavailable; your plan is still saved on this device.'));return;}
    const status=$('fb-sync-state');if(status)status.textContent=t('جاري مزامنة خطة العائلة…','Syncing the family plan…');
    try {
      const prefix='bologna:explorer2:plan:';
      const result=await SB.from('fb_state').select('k,val').eq('room',ROOM).like('k',prefix+'%');
      if(result.error)throw result.error;
      const merged=new Map(state.plans.map(p=>[p.date+':'+p.id,p]));
      for(const row of result.data||[]){const p=C.safeLocalState({plans:[row.val]}).plans[0];if(!p||!places.some(x=>x.id===p.id))continue;const k=p.date+':'+p.id,local=merged.get(k);if(!local||(p.updatedAt||0)>(local.updatedAt||0))merged.set(k,p);}
      const records=[...merged.values()];
      if(records.length){const write=await SB.from('fb_state').upsert(records.map(p=>({room:ROOM,k:prefix+p.date+':'+p.id,val:p})));if(write.error)throw write.error;}
      state.plans=records;persist();if(active==='planner')ourDay();
      if($('fb-sync-state'))$('fb-sync-state').textContent=t('تمت مزامنة خطة العائلة الآن. الصور والحجوزات الشخصية تبقى على الجهاز.','Family plan synced now. Photos and personal bookings stay on the device.');
      notify(t('تمت المزامنة مع العائلة','Family plan synced'));
    }catch(_){if(status)status.textContent=t('تعذّرت المزامنة؛ لم نفقد إضافاتك المحلية.','Sync failed; your local choices are preserved.');notify(t('تعذّرت المزامنة. جرّب لاحقاً.','Sync failed. Please try again later.'));}
  }
  async function sharePlan() {
    const entries=state.plans.filter(x=>x.date===planner.date&&!x.deleted).map(x=>places.find(p=>p.id===x.id)).filter(Boolean);
    if(!entries.length){notify(t('أضف مكاناً ليومك أولاً','Add a place to your day first'));return;}
    const text=`Fam-Bam · ${planner.date}\n`+entries.map((p,i)=>`${i+1}. ${name(p)}\n${mapURL(p,true)}`).join('\n\n');
    try {if(navigator.share)await navigator.share({title:'Fam-Bam · Our day',text});else if(navigator.clipboard){await navigator.clipboard.writeText(text);notify(t('تم نسخ البرنامج','Day plan copied'));}else download(text,'FamBam_Day.txt','text/plain');}catch(e){if(e.name!=='AbortError')notify(t('تعذّرت المشاركة','Could not share'));}
  }
  function profile() {
    showDialog(`<div class="fb-dialog-content"><span class="fb-kicker">CIAO, FAMIGLIA</span><h2>${t('مين معنا اليوم؟','Who’s joining us today?')}</h2><p>${t('اختار اسمك للتصويت وأدوات العيلة. تصفّح الأماكن متاح للجميع.','Choose a profile for voting and family tools. Everyone can browse the guide.')}</p><div class="fb-family-grid">${ROSTER.map((u,i)=>`<button class="fb-person" data-fb-action="login" data-user="${u.id}"><span class="fb-person-initial" style="--person-color:${['#54654a','#b56b4e','#7f7c9b','#698d9a','#c28f68'][i%5]}">${esc((state.language==='ar'?u.ar:u.tr).slice(0,1))}</span><b>${esc(state.language==='ar'?u.ar:u.tr)}</b><small>${t(['أفكار جديدة','تفاصيل حلوة','رفيقة المغامرة','استكشاف ومرح','كل يوم حكاية'][i]||'مع العيلة',['New ideas','Lovely details','Adventure companion','Curious explorer','A story every day'][i]||'Family')}</small></button>`).join('')}</div><p class="fb-source">${t('هذا اختيار اسم داخل تطبيق العائلة، وليس تسجيل دخول بكلمة سر.','This is a family profile selector, not password-protected sign-in.')}</p>${button('close',t('نتفرج أولاً','Just browsing'),'arrow')}</div>`,t('اختيار العائلة','Family profiles'));
  }
  function more() {
    const items=[['family','users',t('العائلة والتصويت','Family & voting'),t('رأي العيلة وشات الرحلة','Family choices and trip chat')],['bookings','calendar',t('الحجوزات والتذكيرات','Bookings & reminders'),t('معلومات الرحلة وتقويم الهاتف','Your trip information and calendar')],['journal','camera',t('ألبوم الرحلة','Travel journal'),t('صورنا وقصصنا الصغيرة','Photos and little stories')],['almond','book',t('دفتر أفكار ألموند','Almond notebook'),t('نكهات تستاهل نرجع فيها','Flavours worth bringing home')],['money','wallet',t('المصاريف والعملات','Expenses & currency'),t('دفتر العيلة وتقسيم المصاريف','Family expense ledger and splits')],['sup','bag',t('الموردون','Suppliers'),t('الموردون ونماذج اللقاءات','Suppliers and meeting forms')],['discount','calendar',t('معرض MARCA','MARCA fair'),t('ألموند، Evora، ومواد البناء','Almond, Evora & building materials')],['travel','shield',t('نصائح التنقل والشتاء','Winter & transport'),t('الأروقة، التدفئة ومناطق ZTL','Porticoes, warm stops and ZTL')],['xlate','globe',t('عبارات وترجمة','Useful phrases'),t('خلّينا نحكي إيطالي','A little Italian goes a long way')],['pray','sun',t('أوقات الصلاة','Prayer times'),t('الحسابات الموجودة للرحلة','Existing trip calculations')],['backup','download',t('حفظ ونقل بياناتنا','Save & move our data'),t('نسخة من خطتنا وذكرياتنا','A copy of plans and memories')]];
    $('s-more').innerHTML=`<div class="fb-page-title"><span class="fb-kicker">THE LITTLE DETAILS</span><h1>${t('كل إشي بمكانه','Everything in its place')}</h1><p>${t('المغامرة أحلى لما التفاصيل مرتّبة.','Good adventures start with the little details.')}</p></div><div class="fb-quick-grid fb-more-grid">${items.map(([id,ic,title,sub])=>`<button class="fb-quick-link" data-fb-action="go" data-tab="${id}"><span class="fb-quick-icon">${icon(ic)}</span><b>${title}</b><small>${sub}</small></button>`).join('')}</div><div class="fb-two-col"><div class="fb-panel"><h2>${t('رفيقك بدون إنترنت','Your companion, even offline')}</h2><p>${t('بعد ظهور «جاهز بدون إنترنت»، تبقى الواجهة ودليل الأماكن والخطة متاحة. الخرائط والطقس والمزامنة وصور الجهات الخارجية تحتاج اتصالاً؛ تظهر صور بديلة محفوظة عند غيابه.','Once the status reads “Ready offline”, the interface, place guide and plan remain available. Maps, weather, sync and external venue photos need a connection; bundled fallback photos appear offline.')}</p>${button('install',t('ثبّت التطبيق','Install the app'),'download','', 'primary')}<p id="fb-offline-state" class="fb-source"></p></div><div class="fb-panel"><h2>${t('رحلاتنا الثانية','Our other adventures')}</h2><p>${t('رحلات العائلة السابقة تبقى قريبة.','Keep the family’s other journeys close.')}</p><div class="fb-card-actions"><a class="fb-button" href="../dubai/">${t('دبي','Dubai')}${icon('arrow')}</a><a class="fb-button" href="../">${t('رحلتنا السابقة','Our earlier trip')}${icon('arrow')}</a></div><button class="fb-text-button" data-fb-action="credits">${t('مصادر الصور','Photo credits')}</button></div></div>`;
    const guides=[['days',t('برنامج الرحلة الأصلي','Original itinerary')],['food',t('دليل المطاعم','Restaurant guide')],['coffee',t('القهوة والكافيهات','Coffee guide')],['gf',t('دليل راية','Raya’s guide')],['kids',t('دليل ليث وتارا','Laith & Tara’s guide')],['vibes',t('كل المعالم والتمشيات','All sights & walks')],['honey',t('دليل الحلال','Halal guide')],['fine',t('الغرامات والقيادة','Driving & fines')],['know',t('معلومات المدينة','City guide')]];
    $('s-more').insertAdjacentHTML('beforeend',`<details class="fb-panel fb-legacy-guides"><summary>${t('دليل الرحلة التفصيلي','Detailed trip guide')}</summary><p>${t('كل الأدوات والمعلومات الموجودة في رحلتكم، مع وصول مباشر.','Direct access to your existing detailed trip tools.')}</p><div class="fb-card-actions">${guides.map(([id,label])=>button('go',label,'arrow',`data-tab="${id}"`)).join('')}${button('music',t('أغنية الرحلة','Trip soundtrack'),'spark')}</div></details>`);
    offlineStatus();
  }
  function family() {
    const u=currentUser();
    $('s-family').innerHTML=`<div class="fb-page-title"><span class="fb-kicker">FAMILY FIRST</span><h1>${t('القرار، قرار العيلة','A day everyone gets to choose')}</h1><p>${u?t('أنت داخل باسم '+u.ar,'You are using '+u.tr+'’s profile'):t('اختار اسمك لتشارك العيلة','Choose your profile to join the family')}</p></div><div class="fb-panel"><div class="fb-card-actions">${button('profile',t('اختيار الاسم','Choose profile'),'users')}${button('go',t('التصويت العائلي','Family voting'),'heart','data-tab="vote"','primary')}${button('chat',t('شات العائلة','Family chat'),'users')}${button('sync',t('مزامنة برنامجنا','Sync our plan'),'globe')}</div><p>${t('من بطاقة أي مكان، اضغط «رأي العيلة» لطرحه للتصويت الموجود في التطبيق.','Open any place and choose Ask the family to use the app’s shared voting.')}</p></div><div class="fb-panel"><h2>${t('موقعنا لما نحتاجه','Location when we need it')}</h2><p>${t('افتحوا الخريطة واختاروا «شارك موقعي» فقط لما بدكم مشاركة الموقع. بدء التصفح لا يشارك موقعكم.','Open the map and select Share my location when you want to share. Browsing does not start location sharing.')}</p>${button('go',t('افتح الخريطة','Open map'),'map','data-tab="map"')}</div>`;
  }
  function travel() {
    $('s-travel').innerHTML=`<div class="fb-page-title"><span class="fb-kicker">A LITTLE LOCAL KNOW-HOW</span><h1>${t('مشوار أخف، ووقت أحلى','Less rushing. More enjoying.')}</h1></div><div class="fb-two-col"><div class="fb-panel"><h2>${t('أروقة بولونيا','Bologna’s porticoes')}</h2><p>${t('الأروقة بتحمي من المطر جزئياً، لكنها مفتوحة للهواء. اختاروا تمشيات قصيرة مع استراحة بمقهى. طريق San Luca رحلة فيها صعود ودرج؛ ابدؤوا بمقطع قصير عند Via Saragozza.','Porticoes offer some rain cover but stay open to the air. Choose short walks with a café break. San Luca includes climbs and steps; try a short section on Via Saragozza first.')}</p>${link('https://portici.comune.bologna.it/mappe',t('دليل البلدية للأروقة','City porticoes guide'),'arrow')}</div><div class="fb-panel"><h2>${t('السيارة وZTL','Driving & ZTL')}</h2><p>${t('مركز بولونيا فيه مناطق دخول مقيّد وكاميرات. لا تعتبر مسار الخرائط إذن دخول. راجع حدود ZTL واللوحات واسأل السكن قبل الدخول أو تنزيل الشنط. التطبيق لا يعطي إذن قيادة ولا ينبهك تلقائياً عند عبور الحدود.','Central Bologna has restricted traffic areas and cameras. A map route is not entry permission. Check official boundaries and signs, and ask your accommodation before driving in or unloading. This app does not provide driving authorisation or automatic boundary alerts.')}</p>${link('https://www.comune.bologna.it/servizi-informazioni/zona-traffico-limitato-ztl',t('معلومات ZTL الرسمية','Official ZTL information'),'shield')}</div><div class="fb-panel"><h2>${t('خطة شتوية واقعية','A realistic winter plan')}</h2><p>${t('نشاط رئيسي واحد + وجبة + تمشية قصيرة عادة أريح مع الأولاد. المولات الداخلية للمطر، والحارات للمشمس. احملوا طبقات ملابس وكفوف وحذاء مناسب للمطر.','One main activity, a meal and a short walk leave room for the kids’ pace. Indoor malls suit rain; old lanes suit sunny breaks. Bring layers, gloves and rain-friendly shoes.')}</p>${button('go',t('رتّب يومنا','Plan our day'),'calendar','data-tab="planner"')}</div><div class="fb-panel"><h2>${t('لراية عند الطلب','When ordering gluten free')}</h2><p dir="ltr" lang="it">Sono celiaca. Avete una preparazione separata per evitare la contaminazione da glutine?</p><p>${t('عندي سيلياك. هل عندكم تحضير منفصل لمنع التلوث بالجلوتين؟','I have coeliac disease. Do you prepare food separately to avoid gluten cross-contact?')}</p><p dir="ltr" lang="it">Senza maiale e senza alcol, per favore.</p>${button('category',t('شوف خيارات الجلوتين فري','Explore gluten-free places'),'leaf','data-category="gf"')}</div></div>`;
  }
  function backup() {
    $('s-backup').innerHTML=`<div class="fb-page-title"><span class="fb-kicker">KEEP THE MEMORIES</span><h1>${t('خطتنا معنا، وين ما رحنا','Take your memories with you')}</h1></div><div class="fb-panel"><p>${t('نزّل نسخة تتضمن المفضلة، إضافات البرنامج، الحجوزات، دفتر ألموند، قائمة المعرض وملاحظات الموردين وصور الألبوم. بتقدر تستوردها على جهازك الثاني. الملف قد يحتوي ملاحظات وحجوزات شخصية؛ شاركه فقط مع من تختار.','Download favorites, plan additions, bookings, Almond notes, exhibitor selections and meeting notes, and journal photos. Import them on another device. Your backup may contain personal notes and booking references; share it only with people you choose.')}</p><div class="fb-card-actions">${button('export',t('تنزيل نسخة كاملة','Download full backup'),'download','','primary')}<label class="fb-button">${icon('plus')}${t('استيراد نسخة','Import backup')}<input id="fb-import" type="file" accept="application/json,.json" class="fb-sr-only"></label></div><p id="fb-backup-result" role="status"></p></div>`;
  }
  function download(content,filename,mime){const url=URL.createObjectURL(new Blob([content],{type:mime}));const a=document.createElement('a');a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),10000);}
  async function exportAll(includePhotos=true) {
    try {
      const companion=await FamBamCompanion.exportData();
      if(!includePhotos)companion.journal=[];
      const marca=await FamBamMarca.exportData();
      const content=JSON.stringify({app:'FamBam',version:2,createdAt:new Date().toISOString(),state,companion,marca},null,2);
      if(new Blob([content]).size>MAX_BACKUP_BYTES){
        showDialog(`<div class="fb-dialog-content"><h2>${t('الألبوم كبير على ملف واحد','This album is too large for one file')}</h2><p>${t('حد الاستيراد والتصدير 30 MB لحماية ذاكرة الهاتف. تقدر تنزّل الخطة والمواعيد والملاحظات بدون الصور؛ صور الألبوم تبقى على هذا الجهاز.','Backup files are limited to 30 MB to protect phone memory. Download plans, events and notes without photos; album photos remain on this device.')}</p>${button('export-no-photos',t('تنزيل النسخة بدون صور','Download without photos'),'download','','primary')}</div>`,t('حجم النسخة','Backup size'));
        return;
      }
      download(content,includePhotos?'FamBam_Italy_Backup.json':'FamBam_Italy_Backup_Without_Photos.json','application/json');
      notify(!includePhotos||companion.journalAvailable===false?t('تم تنزيل البيانات بدون الصور.','Data downloaded without photos.'):t('نسختك جاهزة للتنزيل','Your backup is ready'));
    }catch(_){notify(t('تعذّر إنشاء النسخة','Could not create backup'));}
  }
  async function importAll(file) {
    if(!file)return;
    let data;
    try{
      if(file.size>MAX_BACKUP_BYTES)throw Error();
      data=JSON.parse(await file.text());
      if(data.app!=='FamBam'||data.version!==2||!data.state)throw Error();
      if(data.marca&&(data.marca.version!==1||!data.marca.records||typeof data.marca.records!=='object'||Array.isArray(data.marca.records)))throw Error();
    }catch(_){notify(t('اختر نسخة Fam-Bam صالحة، بحجم لا يتجاوز 30 MB.','Choose a valid Fam-Bam backup no larger than 30 MB.'));return;}
    if(!confirm(t('دمج هذه النسخة مع البيانات الموجودة؟ لن نحذف ذكرياتك الحالية.','Merge this backup with your current data? Existing memories will be kept.')))return;
    const report=message=>{if($('fb-backup-result'))$('fb-backup-result').textContent=message;notify(message);};
    try{
      const incoming=C.safeLocalState(data.state);
      const extras=await FamBamCompanion.importData(data.companion||{version:1,almond:[],bookings:[],journal:[]});
      if(data.marca)await FamBamMarca.importData(data.marca);
      const previous=JSON.parse(JSON.stringify(state));
      state.favorites=[...new Set([...state.favorites,...incoming.favorites])];
      const plans=new Map(state.plans.map(p=>[p.date+':'+p.id,p]));
      incoming.plans.forEach(p=>{const key=p.date+':'+p.id,old=plans.get(key);if(!old||(p.updatedAt||0)>(old.updatedAt||0))plans.set(key,p);});
      state.plans=[...plans.values()];
      if(!persist()){state=previous;report(t('حُفظت الملاحظات والمواعيد والصور، لكن تعذّر حفظ المفضلة والخطة. جرّب بعد إفراغ مساحة.','Notes, events and photos were imported, but favorites and the plan could not be saved. Free device space and try again.'));return;}
      header();
      report(t(`تم الدمج: ${extras.notes} ملاحظات، ${extras.bookings} مواعيد، ${extras.photos} صور.`,`Merged ${extras.notes} notes, ${extras.bookings} events and ${extras.photos} photos.`));
    }catch(error){report(error.message||t('تعذّر إكمال الاستيراد؛ راجع مساحة الجهاز.','Import could not finish; check device storage.'));}
  }
  async function credits(){
    try{
      const res=await fetch('assets/credits.json');if(!res.ok)throw Error();const credits=await res.json();
      const official=Object.entries(images).map(([id,c])=>`<div class="fb-panel"><b>${esc(places.find(p=>p.id===id)?.name[state.language]||id)}</b><p>${esc(c.credit||t('المصدر الرسمي للوجهة','Official venue source'))}</p><a href="${esc(C.safeURL(c.source))}" target="_blank" rel="noopener">${t('مصدر الصورة','Photo source')}</a></div>`).join('');
      showDialog(`<div class="fb-dialog-content"><h2>${t('صور بتحكي الحكاية','Photos that tell the story')}</h2><p>${t('صور من مصادر الوجهات وصور مرخّصة من Wikimedia Commons. صور أجواء التجربة موضّحة على بطاقاتها.','Photographs from venue sources and licensed Wikimedia Commons images. Experience mood photos are labelled on their cards.')}</p><h3>${t('صور الوجهات','Venue photographs')}</h3>${official}<h3>Wikimedia Commons</h3>${credits.map(c=>`<div class="fb-panel"><b>${esc(c.title)}</b><p>${esc(c.author)} · ${esc(c.license)}</p><a href="${esc(C.safeURL(c.page))}" target="_blank" rel="noopener">${t('المصدر والترخيص','Source & licence')}</a></div>`).join('')}</div>`,t('مصادر الصور','Photo credits'));
    }catch(_){notify(t('تعذّر عرض مصادر الصور الآن','Photo credits are unavailable right now'));}
  }
  async function offlineStatus() {
    const el=$('fb-offline-state');if(!el)return;
    if(!('serviceWorker'in navigator)){el.textContent=t('الحفظ دون إنترنت غير مدعوم في هذا المتصفح.','Offline storage is not supported by this browser.');return;}
    el.textContent=t('جاري التحقق من الملفات المحفوظة…','Checking saved files…');
    try{
      const reg=await navigator.serviceWorker.getRegistration();
      if(!reg?.active)throw Error();
      const status=await new Promise(resolve=>{
        const channel=new MessageChannel();
        const timeout=setTimeout(()=>{channel.port1.close();resolve(null);},2200);
        channel.port1.onmessage=e=>{clearTimeout(timeout);channel.port1.close();resolve(e.data);};
        reg.active.postMessage({type:'FAMBAM_OFFLINE_STATUS'},[channel.port2]);
      });
      if(status?.ready)el.textContent=t('جاهز بدون إنترنت · تم حفظ ملفات التطبيق الأساسية.','Ready offline · all essential app files are saved.');
      else el.textContent=t('لم يكتمل حفظ الملفات بعد. أبقِ الاتصال ثم أعد فتح هذه الصفحة.','Files are still being prepared. Stay connected, then reopen this screen.');
    }catch(_){el.textContent=t('لم يكتمل الحفظ بعد. افتح التطبيق مع اتصال ثم جرّب مجدداً.','Offline preparation is not complete. Open the app while connected and try again.');}
  }
  function usableWeather(city) {
    const item=weatherCache[city];
    if(!item?.data?.current||!Number.isFinite(item.data.current.temperature_2m))return null;
    const age=Date.now()-Date.parse(item.fetchedAt);
    return Number.isFinite(age)&&age>=0&&age<WEATHER_MAX_AGE?item:null;
  }
  function automaticPlanWeather() {
    if(planner.weather!=='auto')return {mode:planner.weather,note:t('الجو حسب اختيارك اليدوي؛ تقدر ترجع للتحديث التلقائي من القائمة.','Weather follows your manual choice. Select automatic weather to reconnect the planner.')};
    const item=usableWeather(planner.city), forecast=item?C.weatherForDate(item.data,planner.date):null;
    if(forecast){const modeText=forecast.mode==='rain'?t('هطول متوقع؛ اقتراحات داخلية','Precipitation expected; indoor suggestions'):forecast.mode==='cold'?t('جو بارد؛ أماكن دافية أو مسقوفة','Cold weather; warm or covered stops'):t('جو ألطف؛ خيارات للتمشية','Milder weather; walking options');return {mode:forecast.mode,note:`${t('تلقائي','Automatic')} · ${planner.date} · ${Math.round(forecast.min)}° – ${Math.round(forecast.max)}° · ${modeText}${weather.status==='cached'?' · '+t('آخر قراءة محفوظة','last saved reading'):''}`};}
    const note=weather.status==='loading'?t('عم نتحقق من توقع يومكم. الخيارات حالياً على سيناريو شتوي مؤقت.','Checking your date’s forecast. Suggestions currently use a temporary winter setting.'):weather.status==='error'?t('تعذّر تحديث الطقس. نستخدم سيناريو شتوياً مؤقتاً، وسنحاول تلقائياً عند عودة الاتصال.','Weather could not refresh. A temporary winter setting is used; updates retry when connected.'):t('توقع '+planner.date+' لسا غير متاح. نستخدم سيناريو شتوياً مؤقتاً؛ يتحول لتوقع اليوم تلقائياً لما يقرب الموعد.','The forecast for '+planner.date+' is not available yet. A temporary winter setting will switch to that day’s forecast when it enters range.');
    return {mode:'cold',note};
  }
  function refreshWeatherUI() {
    if(active==='home')home();
    else {renderPlanResults('fb-home-results');renderPlanResults('fb-day-results');}
  }
  async function loadWeather(city=planner.city,reveal=false,force=false) {
    if(weather.status==='loading'&&weather.city===city){if(reveal)notify(t('جاري تحميل الطقس…','Weather is loading…'));return;}
    const seq=++weatherSeq,cached=usableWeather(city);
    if(!force&&cached&&Date.now()-Date.parse(cached.fetchedAt)<WEATHER_REFRESH){weather={...cached,status:navigator.onLine===false?'cached':'ready',city};refreshWeatherUI();if(reveal)showWeather();return;}
    weather={status:'loading',data:cached?.data||null,city,fetchedAt:cached?.fetchedAt||null};refreshWeatherUI();
    const coords=city==='rimini'?[44.0678,12.5695]:[44.4949,11.3426];const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),10000);
    try{
      const url=`https://api.open-meteo.com/v1/forecast?latitude=${coords[0]}&longitude=${coords[1]}&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min,weather_code&timezone=Europe%2FRome&forecast_days=16`;
      const r=await fetch(url,{signal:controller.signal});if(!r.ok)throw Error();const j=await r.json();
      if(!j.current||!Number.isFinite(j.current.temperature_2m)||typeof j.current.time!=='string'||!Array.isArray(j.daily?.time))throw Error();
      if(seq!==weatherSeq)return;
      weather={status:'ready',data:j,city,fetchedAt:new Date().toISOString()};weatherCache[city]={data:j,city,fetchedAt:weather.fetchedAt};
      try{localStorage.setItem(WEATHER_KEY,JSON.stringify(weatherCache));}catch(_){}
      if(city==='bologna'&&typeof WX!=='undefined'){WX.now={t:Math.round(j.current.temperature_2m),c:j.current.weather_code};WX.fail=false;j.daily.time.forEach(date=>{const f=C.weatherForDate(j,date);if(f)WX.daily[date]={mn:Math.round(f.min),mx:Math.round(f.max),c:f.code};});updateDateWx();if(active==='days')renderDays();}
      if(reveal)showWeather();
    }catch(_){if(seq!==weatherSeq)return;weather=cached?{...cached,status:'cached',city}:{status:'error',data:null,city,fetchedAt:null};if(reveal){if(cached)showWeather();else notify(t('تعذّر جلب الطقس الآن. سنحاول تلقائياً لاحقاً.','Weather is unavailable. Automatic updates will retry.'));}}
    finally{clearTimeout(timeout);if(seq===weatherSeq)refreshWeatherUI();}
  }
  function showWeather(){
    const j=weather.data;if(!j)return;const plan=automaticPlanWeather();
    const stamp=new Date(weather.fetchedAt).toLocaleString(state.language==='ar'?'ar-JO':'en-GB',{timeZone:'Europe/Rome',hour:'2-digit',minute:'2-digit',day:'numeric',month:'short'});
    showDialog(`<div class="fb-dialog-content"><span class="fb-kicker">${cityName(weather.city)}</span><h2>${weatherText()}</h2><p>${t('متصل بالطقس تلقائياً. المخطط يستخدم توقع تاريخ يومكم متى كان متاحاً، مع تحديث كل نصف ساعة أثناء استخدام التطبيق.','Weather connects automatically. The planner uses your selected date’s forecast when available, refreshing every half hour while the app is in use.')}</p><p>${t('آخر تحديث','Last update')}: ${esc(stamp)} · ${t('توقيت إيطاليا','Italy time')}</p><div class="fb-note">${esc(plan.note)}</div><div class="fb-card-actions">${button('weather-refresh',t('تحديث الآن','Refresh now'),'sun')}${button('weather-use',t('خلّينا نخطط لليوم','Plan for today'),'calendar')}${link('https://open-meteo.com/',t('مصدر الطقس: Open-Meteo','Weather by Open-Meteo'),'globe')}</div></div>`,t('الطقس','Weather'));
  }
  const oldGo = window.go;
  const oldApplyLang = window.applyLang;
  const oldLogin = window.login;
  const oldRenderAll = window.renderAll;
  const oldInitMap = window.initMap;
  const views = {home,discover,planner:ourDay,more,family,travel,backup,discount:()=>FamBamMarca.render(),
    journal:()=>FamBamCompanion.renderJournal(),almond:()=>FamBamCompanion.renderAlmond(),bookings:()=>FamBamCompanion.renderBookings()};
  function go(view, history=true) {
    if(restoreRoute!==null){view=restoreRoute||view;history=false;}
    if(view==='gf'){Object.assign(filters,{category:'gf',gf:false,saved:false,city:'bologna',query:'',environment:'all',halal:false,family:false,gfArea:'all',gfPreparation:'all',gfMeal:'all',sort:'recommended'});view='discover';}
    if(!Object.prototype.hasOwnProperty.call(secOf,view)||typeof secOf[view]!=='string')view='home';
    active=view;
    if($('fb-dialog')?.open)closeDialog();
    document.querySelectorAll('main > section').forEach(s=>s.classList.remove('show'));
    document.querySelectorAll('.tab').forEach(b=>b.classList.toggle('active',b.dataset.t===view));
    if(views[view]){views[view]();$(secOf[view]).classList.add('show');}
    else {
      const renderLegacy={days:()=>renderDays(),fine:()=>renderFine(),pray:()=>renderPray(),gf:()=>renderGF(),coffee:()=>renderList('s-coffee',()=>catSection(['coffee'])),kids:()=>renderKids(curKid),discount:()=>renderDiscount(),sup:()=>renderSup(),honey:()=>renderHoney(),vibes:()=>renderList('s-vibes',()=>catSection(['view','walk','vibe','nat'])),know:()=>renderKnow(),money:()=>renderMoney(),xlate:()=>renderXlate(),vote:()=>renderVote(),food:()=>renderFood()};
      if(renderLegacy[view])renderLegacy[view]();
      oldGo(view);$(secOf[view]).querySelectorAll('.fb-legacy-language').forEach(n=>n.remove());if(state.language==='en'&&!$(secOf[view]).querySelector('.fb-legacy-language'))$(secOf[view]).insertAdjacentHTML('afterbegin','<p class="fb-note fb-legacy-language" lang="en">The original detailed trip tools below are preserved in Arabic. Explore and the new planning tools are available in English.</p>');
    }
    if(view==='map'&&$('fb-map-title'))$('fb-map-title').innerHTML=`<span class="fb-kicker">FIND YOUR NEXT STOP</span><h1>${t('كل الأماكن، على الخريطة','Every stop, on the map')}</h1><p>${t('ابحث عن المكان وافتح طريق الوصول. مشاركة موقعك اختيارية من أدوات العائلة.','Find a place and open directions. Location sharing is optional in the family tools.')}</p>`;
    header();setLanguage();
    if(history){try{window.history.pushState({view},'', '#'+(view==='discover'&&isGFView()?'gf':view));}catch(_){}}
    window.scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
    document.title=t('Fam-Bam · رحلتنا إلى إيطاليا','Fam-Bam · Italy, together');
  }
  async function votePlace(id) {
    const p=places.find(x=>x.id===id);if(!p)return;
    if(!currentUser()){profile();return;}
    if(typeof SB==='undefined'||!SB||!navigator.onLine){notify(t('الاتصال مطلوب لطرح التصويت للعائلة','Connect to the internet to ask the family'));return;}
    try {
      const result=await SB.from('fb_state').select('val').eq('room',ROOM).eq('k','bologna:poll').maybeSingle();if(result.error)throw result.error;
      const current=result.data?.val;
      if(current&&!current.closed){closeDialog();go('vote');notify(t('في تصويت مفتوح؛ خلّصوه قبل طرح مكان جديد.','There is an open vote. Finish it before starting another.'));return;}
      const u=currentUser(),poll={id:Date.now(),q:t('نروح على «'+name(p)+'»؟','Shall we visit '+name(p)+'?'),opts:[t('نعم','Yes'),t('لا','No'),t('اقتراح ثاني','Another idea')],closed:false,by:u.ar};
      const write=await SB.from('fb_state').upsert({room:ROOM,k:'bologna:poll',val:poll});if(write.error)throw write.error;
      POLL=poll;VOTES={};go('vote');notify(t('انطرح المكان لتصويت العيلة','The family can now vote on this place'));
    }catch(_){notify(t('تعذّر إرسال التصويت؛ جرّب لاحقاً','Could not create the vote. Try again later'));}
  }
  function setupHandlers(){
    document.addEventListener('click',async e=>{
      const el=e.target.closest('[data-fb-action]');if(!el)return;
      const a=el.dataset.fbAction,id=el.dataset.id;
      if(a==='go'){go(el.dataset.tab);return;}
      if(a==='close'){closeDialog();return;}
      if(a==='detail'){detail(id);return;}
      if(a==='add'){addToDay(id);return;}
      if(a==='category'){if(el.dataset.category==='gf'){go('gf');return;}filters.category=el.dataset.category;filters.saved=false;filters.gf=false;Object.assign(filters,{gfArea:'all',gfMeal:'all',gfPreparation:'all'});if(filters.category==='gf')filters.city='bologna';go('discover');return;}
      if(a==='gf-area'){filters.gfArea=el.dataset.area;filters.city='bologna';filters.sort=el.dataset.area==='fair'?'fair':'distance';discover();return;}
      if(a==='gf-card'){coeliacCard();return;}
      if(a==='gf-copy'){try{await navigator.clipboard.writeText(coeliacItalian);notify(t('تم نسخ كرت السيلياك','Coeliac card copied'));}catch(_){notify(t('اضغط مطولاً على النص لنسخه','Press and hold the text to copy it'));}return;}
      if(a==='toggle-filter'){if(el.dataset.filter==='gf'&&filters.category==='gf'){filters.category='all';filters.gf=false;}else filters[el.dataset.filter]=!filters[el.dataset.filter];go('discover');return;}
      if(a==='reset'){Object.assign(filters,{city:'all',category:'all',environment:'all',query:'',gf:false,halal:false,family:false,saved:false,sort:'recommended',gfArea:'all',gfPreparation:'all',gfMeal:'all'});go('discover');return;}
      if(a==='saved'){filters.saved=true;filters.category='all';filters.city='all';filters.environment='all';filters.query='';filters.gf=false;filters.halal=false;filters.family=false;go('discover');return;}
      if(a==='favorite'){
        state.favorites=state.favorites.includes(id)?state.favorites.filter(x=>x!==id):[...state.favorites,id];const ok=persist();header();
        document.querySelectorAll(`.fb-save-button[data-id="${CSS.escape(id)}"]`).forEach(b=>{b.classList.toggle('saved',state.favorites.includes(id));b.setAttribute('aria-pressed',String(state.favorites.includes(id)));});
        if(active==='discover'&&filters.saved)renderDiscoveryResults();if(modalPlace===id)detail(id);
        if(ok)notify(t(state.favorites.includes(id)?'انضاف للمفضلة':'انشال من المفضلة',state.favorites.includes(id)?'Saved for later':'Removed from saved places'));return;
      }
      if(a==='language'){state.language=state.language==='ar'?'en':'ar';persist();setLanguage();go(active,false);return;}
      if(a==='profile'){profile();return;}
      if(a==='login'){closeDialog();oldLogin(el.dataset.user,true);header();setLanguage();go('home');return;}
      if(a==='date'){planner.date=el.dataset.date;ourDay();return;}
      if(a==='done'||a==='remove-plan'){
        const p=state.plans.find(x=>x.id===id&&x.date===el.dataset.date);if(!p)return;
        if(a==='done')p.done=!p.done;else p.deleted=true;p.updatedAt=Date.now();persist();ourDay();return;
      }
      if(a==='share-plan'){await sharePlan();return;}
      if(a==='sync'){await syncPlan();return;}
      if(a==='weather'){await loadWeather(planner.city,true);return;}
      if(a==='weather-refresh'){await loadWeather(planner.city,true,true);return;}
      if(a==='weather-use'){
        const c=weather.data?.current;if(!c)return;
        planner.weather='auto';planner.date=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Rome'}).format(new Date());planner.city=weather.city;closeDialog();go('planner');return;
      }
      if(a==='vote'){await votePlace(id);return;}
      if(a==='onmap'){
        const p=places.find(x=>x.id===id);if(!p)return;
        if(Number.isFinite(p.lat)&&Number.isFinite(p.lng)){closeDialog();go('map');setTimeout(()=>{if(map){map.setView([p.lat,p.lng],16);L.popup().setLatLng([p.lat,p.lng]).setContent(`<b>${esc(name(p))}</b><p>${esc(p.address)}</p>${link(mapURL(p),t('افتح في Google Maps','Open in Google Maps'),'map','primary')}`).openOn(map);$('map')?.scrollIntoView({block:'center',behavior:'smooth'});}},200);}else{showDialog(`<div class="fb-dialog-content"><h2>${esc(name(p))}</h2><p>${esc(p.address)}</p><p>${t('عنوان الوجهة موثّق. افتح الملاحة للوصول لموقعها الدقيق.','The address is verified. Open navigation for its exact location.')}</p>${link(mapURL(p,true),t('افتح الملاحة','Open directions'),'pin','primary')}</div>`,name(p));}return;
      }
      if(a==='chat'){go('map');setTimeout(()=>$('chatcard')?.scrollIntoView({behavior:'smooth',block:'center'}),200);return;}
      if(a==='install'){installApp();return;}
      if(a==='export'||a==='export-no-photos'){el.disabled=true;await exportAll(a==='export');el.disabled=false;return;}
      if(a==='music'){await loadLocalSong();openSongSheet();return;}
      if(a==='credits'){await credits();return;}
    });
    document.addEventListener('input',e=>{if(e.target.id==='fb-search'){filters.query=e.target.value;renderDiscoveryResults();}});
    document.addEventListener('change',e=>{
      const el=e.target;
      if(el.dataset.plan){planner[el.dataset.plan]=el.type==='checkbox'?el.checked:el.value;renderPlanResults('fb-home-results');renderPlanResults('fb-day-results');if(el.dataset.plan==='date')ourDay();if(el.dataset.plan==='city')loadWeather(planner.city);}
      if(el.dataset.filter){filters[el.dataset.filter]=el.value;renderDiscoveryResults();}
      if(el.id==='fb-import')importAll(el.files[0]);
    });
    document.addEventListener('submit',e=>{if(e.target.id!=='fb-add-form')return;e.preventDefault();const f=e.target,id=f.dataset.id,date=f.elements.date.value;if(!C.isoDate(date))return;const old=state.plans.find(p=>p.id===id&&p.date===date);if(old){old.deleted=false;old.updatedAt=Date.now();}else state.plans.push({id,date,done:false,deleted:false,updatedAt:Date.now()});planner.date=date;if(persist()){closeDialog();notify(t('انضاف لبرنامج يومكم','Added to your day'));if(active==='planner')ourDay();}});
    $('fb-dialog').addEventListener('click',e=>{if(e.target===$('fb-dialog'))closeDialog();});
    $('fb-dialog').addEventListener('cancel',()=>{document.body.classList.remove('fb-modal-open');modalPlace=null;});
    window.addEventListener('popstate',()=>go(location.hash.slice(1)||'home',false));
    window.addEventListener('offline',()=>notify(t('صار التطبيق بدون اتصال؛ الأماكن وخطتك المحفوظة متاحة.','You are offline. Saved places and your plan remain available.')));
    window.addEventListener('online',()=>{notify(t('رجع الاتصال بالإنترنت','You are back online'));loadWeather(planner.city,false,true);});
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)loadWeather(planner.city);});
    setInterval(()=>{if(!document.hidden)loadWeather(planner.city);},WEATHER_REFRESH);
  }
  async function loadPlaces(){
    try{const r=await fetch('places.json?v=marca20261212r2');if(!r.ok)throw Error();const data=await r.json();if(!Array.isArray(data.places))throw Error();places=data.places;gfResearch=data.gfResearch||{};loaded=true;
      // Keep original IDs and saved itineraries; one reviewed GF catalogue feeds every view.
      for(const p of places){let old=PLACES.find(x=>x.id===p.id);
        if(!old){if(!Number.isFinite(p.lat)||!Number.isFinite(p.lng))continue;old={id:p.id,c:({shopping:'mall',taste:'food',walk:'view',kids:'vibe',museum:'vibe',gf:'gf'})[p.category],lat:p.lat,lng:p.lng,ar:{n:p.name.ar,d:p.description.ar},en:{n:p.name.en,d:p.description.en},tr:{n:p.name.en,d:p.description.en},gq:p.name.en+', '+p.address,k:p.environment==='indoor'?'indoor':undefined};PLACES.push(old);}
        if(p.gfEvidence){old.gf=p.gf==='dedicated'?'yes':p.gfEvidence.preparation==='community'?'careful':'ok';old.ar={n:p.name.ar,d:p.description.ar+' '+p.gfEvidence.process.ar};old.en={n:p.name.en,d:p.description.en+' '+p.gfEvidence.process.en};old.tr=old.en;old.src={lvl:p.gfEvidence.preparation==='community'?'med':'high',ar:p.gfEvidence.process.ar,en:p.gfEvidence.process.en,tr:p.gfEvidence.process.en};if(p.unavailable)old.gf='careful';}
        else old.en=old.en||{n:p.name.en,d:p.description.en};
      }
      if(views[active])views[active]();header();
    }catch(_){loadError=true;if(active==='home')home();notify(t('تعذّر تحميل دليل الأماكن. جرّب إعادة فتح الصفحة مع اتصال.','Could not load the place guide. Reopen the page when connected.'));}
  }
  function boot(){
    document.body.classList.add('fb-v2');setLanguage();
    const top=document.createElement('div');top.id='fb-top';top.className='fb-header';document.body.prepend(top);
    const bottom=document.createElement('nav');bottom.id='fb-bottom';bottom.className='fb-nav';bottom.setAttribute('aria-label',t('التنقل الرئيسي','Main navigation'));document.body.append(bottom);
    const returnHome=document.createElement('div');returnHome.id='fb-return-home';returnHome.className='fb-return-home';document.body.append(returnHome);
    const dialog=document.createElement('dialog');dialog.id='fb-dialog';dialog.className='fb-dialog';document.body.append(dialog);
    const main=document.querySelector('main');main.id='fb-main';
    const skip=document.createElement('a');skip.href='#fb-main';skip.className='fb-skip-link';skip.textContent=t('انتقل للمحتوى','Skip to content');document.body.prepend(skip);
    for(const view of Object.keys(views)){secOf[view]='s-'+view;if(!$(secOf[view])){const s=document.createElement('section');s.id=secOf[view];main.append(s);}}
    $('login').classList.add('hide');
    window.renderHome=home;
    window.applyLang=function(){oldApplyLang();setLanguage();};
    window.renderAll=function(){oldRenderAll();header();setLanguage();};
    window.go=go;
    window.initMap=function(){oldInitMap();connectMapLinks();};
    window.login=function(id,quiet){restoreRoute=quiet?location.hash.slice(1):null;try{oldLogin(id,true);}finally{restoreRoute=null;}header();setLanguage();};
    window.fetchWeather=()=>loadWeather(planner.city);
    window.injectPWA=function(){}; // Real manifest and icons are linked in the document head.
    window.firstRunPerms=function(){}; // Location and notification permissions stay behind explicit controls.
    window.showAd=function(){}; // No delayed interruption while browsing or planning.
    FamBamCompanion.init({t,esc,icon,notify,go,places:()=>places});
    FamBamMarca.init({t,esc,icon,notify,go,showDialog,closeDialog});
    window.renderDiscount=()=>FamBamMarca.render();
    if(!$('map'))buildMapSection();
    const mapSection=$('s-map'),chat=$('chatcard');
    if(chat){while(mapSection.firstElementChild&&mapSection.firstElementChild!==chat)mapSection.firstElementChild.remove();mapSection.append(chat);}
    const mapTitle=document.createElement('div');mapTitle.className='fb-page-title';mapTitle.id='fb-map-title';mapSection.prepend(mapTitle);
    setupHandlers();header();home();go(location.hash.slice(1)||'home',false);loadPlaces();loadWeather(planner.city);
    if('serviceWorker'in navigator){navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).catch(()=>{});navigator.serviceWorker.addEventListener('controllerchange',()=>{if(active==='more')offlineStatus();});}
    Promise.allSettled([fetch('place-images.json?v=marca20261212r2').then(r=>r.ok?r.json():{}),fetch('shopping-notes.json').then(r=>r.ok?r.json():{})]).then(results=>{if(results[0].status==='fulfilled')images=results[0].value.images||results[0].value;if(results[1].status==='fulfilled')shoppingNotes=results[1].value.facts||[];if(active==='home')home();if(active==='discover')discover();});
    // Legacy load can finish after profile restoration; keep the chosen new shell language.
    window.addEventListener('load',()=>{setLanguage();header();});
    window.FamBamExplorer={version:'2.2.0',go,refresh:()=>go(active,false)};
  }
  boot();
})();
