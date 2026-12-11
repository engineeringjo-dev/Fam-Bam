/* Fam-Bam companion: personal memories, product notes and calendar plans.
   These records stay on this device. No data is sent to the shared backend. */
(function () {
  'use strict';
  const VERSION = 1;
  const KEYS = { almond: 'fambam_v2_almond', bookings: 'fambam_v2_bookings' };
  const DB_NAME = 'fambam_v2_memories';
  const DB_STORE = 'memories';
  let ctx = null;
  let initialized = false;
  let editingNote = null;
  let editingBooking = null;
  let journalGeneration = 0;
  let memoryUrls = [];
  const t = (ar, en) => ctx && ctx.t ? ctx.t(ar, en) : ar;
  const esc = value => String(value == null ? '' : value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const say = message => { if (ctx && ctx.notify) ctx.notify(message); };
  const uid = () => typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
  const str = (value, max = 4000) => String(value == null ? '' : value).slice(0, max);
  function localDate() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
  function read(kind) {
    try { const value = JSON.parse(localStorage.getItem(KEYS[kind]) || '[]'); return Array.isArray(value) ? value : []; }
    catch (_) { say(t('تعذّر قراءة الملاحظات المحفوظة على هذا الجهاز.', 'Could not read the notes saved on this device.')); return []; }
  }
  function save(kind, value) {
    try { localStorage.setItem(KEYS[kind], JSON.stringify(value)); return true; }
    catch (_) { say(t('لم يتم الحفظ. مساحة الجهاز ممتلئة أو التخزين محظور.', 'Not saved. Device storage is full or unavailable.')); return false; }
  }
  function field(label, input) { return `<label class="fb-field"><span>${label}</span>${input}</label>`; }
  function input(name, value = '', attrs = '') { return `<input name="${name}" value="${esc(value)}" ${attrs}>`; }
  function area(name, value = '', rows = 3) { return `<textarea name="${name}" rows="${rows}" maxlength="4000">${esc(value)}</textarea>`; }
  function button(action, label, id = '', extra = '') { return `<button type="button" class="fb-button ${extra}" data-extra-action="${action}"${id ? ` data-extra-id="${esc(id)}"` : ''}>${label}</button>`; }
  function placeNames() {
    try { return (ctx.places() || []).map(p => { const name = p.name || p.nameEn || p.nameAr || (p.ar && (p.ar.n || p.ar.name)) || p.title || p.nm || p.id; return typeof name === 'object' ? t(name.ar || name.en || '', name.en || name.ar || '') : name; }).filter(Boolean); }
    catch (_) { return []; }
  }
  function placeOptions(id) { return `<datalist id="${id}">${placeNames().map(n => `<option value="${esc(typeof n === 'object' ? n.ar || n.en || '' : n)}"></option>`).join('')}</datalist>`; }
  function openDB() {
    return new Promise((resolve, reject) => {
      if (!window.indexedDB) { reject(new Error('Photo storage is not available')); return; }
      const req = indexedDB.open(DB_NAME, VERSION);
      req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains(DB_STORE)) req.result.createObjectStore(DB_STORE, { keyPath: 'id' }); };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('Could not open photo storage'));
      req.onblocked = () => reject(new Error('Photo storage is blocked by another tab'));
    });
  }
  async function dbOp(mode, operation) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      let result;
      const tx = db.transaction(DB_STORE, mode);
      const req = operation(tx.objectStore(DB_STORE));
      req.onsuccess = () => { result = req.result; };
      tx.oncomplete = () => { db.close(); resolve(result); };
      tx.onerror = () => { db.close(); reject(tx.error || req.error || new Error('Photo storage failed')); };
      tx.onabort = () => { db.close(); reject(tx.error || new Error('Photo storage aborted')); };
    });
  }
  function releaseUrls() { memoryUrls.forEach(url => URL.revokeObjectURL(url)); memoryUrls = []; }
  async function compressPhoto(file) {
    if (!file || !/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error(t('اختر صورة JPG أو PNG أو WebP.', 'Choose a JPG, PNG or WebP photo.'));
    if (file.size > 12 * 1024 * 1024) throw new Error(t('حجم الصورة أكبر من 12 ميجابايت. اختر نسخة أصغر.', 'The photo exceeds 12 MB. Choose a smaller copy.'));
    const url = URL.createObjectURL(file);
    try {
      const image = await new Promise((resolve, reject) => { const img = new Image(); img.onload = () => resolve(img); img.onerror = () => reject(new Error(t('تعذّر فتح الصورة.', 'Could not open the photo.'))); img.src = url; });
      const scale = Math.min(1, 1600 / Math.max(image.naturalWidth, image.naturalHeight));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      const drawing = canvas.getContext('2d');
      if (!drawing) throw new Error(t('تعذّر تجهيز الصورة على هذا الجهاز.', 'This device could not prepare the photo.'));
      drawing.fillStyle = '#fff'; drawing.fillRect(0, 0, canvas.width, canvas.height); drawing.drawImage(image, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.84));
      if (!blob) throw new Error(t('تعذّر ضغط الصورة.', 'Could not compress the photo.'));
      return blob;
    } finally { URL.revokeObjectURL(url); }
  }
  async function renderJournal() {
    const section = document.getElementById('s-journal'); if (!section) return;
    const generation = ++journalGeneration;
    section.innerHTML = `<div class="fb-section-heading"><span class="fb-eyebrow">OUR LITTLE MOMENTS</span><h2>${t('ذكرياتنا الحلوة', 'Our little moments')}</h2><p>${t('صورة، مكان، وحكاية نرجع نبتسم عليها.', 'A photo, a place, a story to make us smile again.')}</p></div>
      <div class="fb-note">${t('الصور محفوظة على هذا الجهاز فقط. لا تُرفع للعيلة أو للإنترنت. احتفظ بنسخة من بيانات الرحلة قبل تغيير الجهاز أو مسح المتصفح.', 'Photos stay on this device only. They are not uploaded or shared with the family. Export your trip data before changing devices or clearing your browser.')}</div>
      <details class="fb-panel fb-extra-compose"><summary>${t('أضف ذكرى جديدة', 'Add a memory')}</summary><form class="fb-form" data-extra-form="memory">
        ${field(t('الصورة', 'Photo'), '<input name="photo" type="file" accept="image/jpeg,image/png,image/webp" required>')}
        <p class="fb-note">${t('JPG أو PNG أو WebP، بحد أقصى 12 MB. نحفظ نسخة مصغّرة لتوفير المساحة.', 'JPG, PNG or WebP up to 12 MB. A resized copy is stored to save space.')}</p>
        <div class="fb-two-col">${field(t('التاريخ', 'Date'), input('date', localDate(), 'type="date" required'))}${field(t('المكان', 'Place'), input('place', '', 'maxlength="200" list="fb-memory-places"'))}</div>
        ${placeOptions('fb-memory-places')}${field(t('شو حكاية الصورة؟', 'What is the story?'), area('caption'))}
        <button class="fb-button fb-primary" type="submit">${t('احفظ الذكرى', 'Save memory')}</button><p class="fb-extra-status" role="status"></p>
      </form></details><div id="fb-memory-items" class="fb-memory-grid"><p role="status">${t('نحمّل ذكرياتك…', 'Loading your memories…')}</p></div>`;
    try {
      const records = await dbOp('readonly', store => store.getAll());
      if (generation !== journalGeneration) return;
      releaseUrls();
      const items = document.getElementById('fb-memory-items'); if (!items) return;
      items.innerHTML = records.length ? records.sort((a, b) => b.createdAt - a.createdAt).map(record => {
        const url = URL.createObjectURL(record.image); memoryUrls.push(url);
        return `<article class="fb-memory-card"><img src="${url}" alt="${esc(record.caption || record.place || t('ذكرى من رحلتنا', 'A memory from our trip'))}" loading="lazy"><div class="fb-memory-body"><span class="fb-eyebrow">${esc(record.date)}</span><h3>${esc(record.place || t('لحظة حلوة', 'A lovely moment'))}</h3><p>${esc(record.caption)}</p>${button('delete-memory', t('احذف الذكرى', 'Delete memory'), record.id)}</div></article>`;
      }).join('') : `<div class="fb-empty"><h3>${t('أول ذكرى بانتظاركم', 'Your first memory is waiting')}</h3><p>${t('صوّروا أول كورنيتو، ضحكة الأولاد، أو حارة عجبتكم… وخلوها هون.', 'Save your first cornetto, the children’s smiles, or a street you loved.')}</p></div>`;
    } catch (_) {
      if (generation !== journalGeneration) return;
      const items = document.getElementById('fb-memory-items');
      if (items) items.innerHTML = `<div class="fb-empty"><p>${t('تخزين الصور غير متاح في هذا المتصفح الآن. لم نحذف أي ذكريات.', 'Photo storage is unavailable in this browser right now. No memories have been deleted.')}</p>${button('retry-journal', t('حاول مرة ثانية', 'Try again'))}</div>`;
    }
  }
  const NOTE_FIELDS = [['taste', 'الطعم', 'Taste'], ['texture', 'القوام والطبقات', 'Texture and layers'], ['filling', 'الحشوة', 'Filling'], ['packaging', 'التغليف والعرض', 'Packaging and display'], ['idea', 'الفكرة لألموند', 'Idea for Almond'], ['next', 'الخطوة الجاية', 'Next step']];
  function renderAlmond() {
    const section = document.getElementById('s-almond'); if (!section) return;
    const notes = read('almond'); const current = notes.find(n => n.id === editingNote) || {};
    section.innerHTML = `<div class="fb-section-heading"><span class="fb-eyebrow">ALMOND DISCOVERY</span><h2>${t('أفكار نرجع فيها لألموند', 'Bring a little Italy to Almond')}</h2><p>${t('من أول قضمة لفكرة قابلة للتجربة بالمشغل.', 'Turn a first bite into an idea to try in the kitchen.')}</p></div>
      <div class="fb-note">${t('دفتر خاص على هذا الجهاز. يمكنك تنزيل ملاحظاتك أو تضمينها في نسخة بيانات الرحلة.', 'A notebook kept on this device. Download your notes or include them in a trip-data backup.')}</div>
      <div class="fb-panel"><h3>${current.id ? t('عدّل ملاحظتك', 'Edit your note') : t('سجّل اكتشاف جديد', 'Record a discovery')}</h3><form class="fb-form" data-extra-form="almond">
      ${input('id', current.id || '', 'type="hidden"')}
      <div class="fb-two-col">${field(t('اسم المنتج', 'Product name'), input('name', current.name, 'required maxlength="200"'))}${field(t('المحل أو المكان', 'Shop or place'), input('place', current.place, 'maxlength="200" list="fb-almond-places"'))}</div>${placeOptions('fb-almond-places')}
      <div class="fb-two-col">${NOTE_FIELDS.map(([key, ar, en]) => field(t(ar, en), area(key, current[key], 2))).join('')}</div>
      ${field(t('تقييمك', 'Your rating'), `<select name="rating"><option value="">${t('بدون تقييم', 'Not rated')}</option>${[1,2,3,4,5].map(n => `<option value="${n}"${Number(current.rating) === n ? ' selected' : ''}>${n} / 5</option>`).join('')}</select>`)}
      <div class="fb-extra-actions"><button class="fb-button fb-primary" type="submit">${current.id ? t('احفظ التعديل', 'Save changes') : t('احفظ الفكرة', 'Save idea')}</button>${current.id ? button('cancel-note', t('إلغاء التعديل', 'Cancel edit')) : ''}</div></form></div>
      <div class="fb-extra-actions">${notes.length ? button('export-notes', t('نزّل ملاحظاتي كنص', 'Download notes as text')) : ''}</div>
      <div class="fb-extra-notes">${notes.length ? notes.slice().sort((a, b) => b.updatedAt - a.updatedAt).map(note => `<article class="fb-panel"><div class="fb-extra-note-head"><div><span class="fb-eyebrow">${esc(note.place)}</span><h3>${esc(note.name)}</h3></div>${note.rating ? `<span class="fb-extra-rating">${esc(note.rating)} / 5</span>` : ''}</div><dl class="fb-extra-definitions">${NOTE_FIELDS.filter(([key]) => note[key]).map(([key, ar, en]) => `<div><dt>${t(ar, en)}</dt><dd>${esc(note[key])}</dd></div>`).join('')}</dl><div class="fb-extra-actions">${button('edit-note', t('تعديل', 'Edit'), note.id)}${button('delete-note', t('حذف', 'Delete'), note.id)}</div></article>`).join('') : `<div class="fb-empty"><h3>${t('أول فكرة بتبلّش بملاحظة', 'Every idea starts with a note')}</h3><p>${t('جرّبوا كورنيتو أو شوكولاتة، وسجّلوا شو عجبكم وشو ممكن نطوّره.', 'Try a cornetto or chocolate and record what you loved and what you would develop.')}</p></div>`}</div>`;
  }
  const SAVED_PLAN = [
    { id: 'saved-arrival', titleAr: 'الوصول إلى بولونيا', titleEn: 'Arrive in Bologna', start: '2027-01-12T12:20', end: '2027-01-12T12:50', location: 'Bologna Guglielmo Marconi Airport', reminder: 60 },
    { id: 'saved-apartment', titleAr: 'إقامة Corte Petroni', titleEn: 'Corte Petroni stay', start: '2027-01-12T15:00', end: '2027-01-16T10:00', location: 'Everyday Apartments Corte Petroni, Via Petroni 18/2, Bologna', reminder: 60 },
    { id: 'saved-marca', titleAr: 'معرض MARCA', titleEn: 'MARCA exhibition', start: '2027-01-13', end: '2027-01-15', allDay: true, location: 'BolognaFiere, Bologna', reminder: 1440 },
    { id: 'saved-return', titleAr: 'العودة من بولونيا', titleEn: 'Depart from Bologna', start: '2027-01-16T12:10', end: '2027-01-16T12:40', location: 'Bologna Guglielmo Marconi Airport', reminder: 180 },
    { id: 'optional-sigep', titleAr: 'زيارة SIGEP الاختيارية', titleEn: 'Optional SIGEP visit', start: '2027-01-23', end: '2027-01-28', allDay: true, location: 'Rimini Expo Centre, Rimini', reminder: 1440, optional: true }
  ];
  function planDescription(event) {
    if (event.id === 'saved-apartment') return t('استلام 12/1 الساعة 15:00، وتسليم 16/1 الساعة 10:00. التفاصيل من برنامج الرحلة المحفوظ؛ راجعوا رسالة الحجز.', 'Check-in Jan 12 at 15:00; check-out Jan 16 at 10:00. Details come from the saved itinerary; check your booking message.');
    if (event.id === 'saved-marca') return t('13–14 كانون الثاني. موعد محفوظ في البرنامج؛ التذكرة والحجز يُراجعان لدى المنظّم.', 'January 13–14. Saved itinerary dates; confirm tickets and attendance with the organizer.');
    if (event.optional) return t('23–27 كانون الثاني، رحلة منفصلة مقترحة. لم نضف طيراناً أو فندقاً لريميني.', 'January 23–27, proposed as a separate trip. No Rimini flight or hotel has been assumed.');
    if (event.id === 'saved-return') return t('16/1 الساعة 12:10 حسب البرنامج المحفوظ. الترانسفر المقترح 09:00 يحتاج ترتيباً. راجعوا تذكرة الطيران.', 'Jan 16 at 12:10 in the saved itinerary. The proposed 09:00 transfer needs arranging. Check the actual flight ticket.');
    return t('12/1 الساعة 12:20 حسب البرنامج المحفوظ. هذا موعد تخطيطي، وليس تحققاً من حالة الرحلة أو التذكرة.', 'Jan 12 at 12:20 in the saved itinerary. This is a planning record, not live flight or ticket verification.');
  }
  function displayTime(value) { return String(value || '').replace('T', ' · '); }
  function renderBookings() {
    const section = document.getElementById('s-bookings'); if (!section) return;
    const bookings = read('bookings'); const current = bookings.find(n => n.id === editingBooking) || { start: '2027-01-12T18:00', end: '2027-01-12T19:00', timezone: 'Europe/Rome', reminder: 60, status: 'tentative' };
    section.innerHTML = `<div class="fb-section-heading"><span class="fb-eyebrow">ALL IN ONE PLACE</span><h2>${t('مواعيدنا وتفاصيل الرحلة', 'Our plans and travel details')}</h2><p>${t('الطيران، الإقامة، والمعارض… وباقي اليوم إلكم.', 'Flights, the stay, the fairs… and the rest of the day is yours.')}</p></div>
      <div class="fb-note">${t('الأوقات التالية من البرنامج الموجود، وليست تأكيد حجز أو حالة طيران مباشرة. الوقت بتوقيت إيطاليا Europe/Rome. أرقام الحجوزات التي تضيفونها تبقى على هذا الجهاز فقط.', 'The following times come from the saved plan; they are not booking confirmations or live flight updates. Times use Italy’s Europe/Rome timezone. References you add stay on this device only.')}</div>
      <div class="fb-two-col">${SAVED_PLAN.map(event => `<article class="fb-panel"><span class="fb-eyebrow">${event.optional ? t('رحلة منفصلة · مقترح', 'SEPARATE TRIP · PROPOSED') : t('البرنامج المحفوظ', 'SAVED PLAN')}</span><h3>${t(event.titleAr, event.titleEn)}</h3><p dir="ltr" class="fb-extra-date">${esc(event.allDay ? event.start + ' → ' + (event.id === 'saved-marca' ? '2027-01-14' : '2027-01-27') : displayTime(event.start))}</p><p>${planDescription(event)}</p><p class="fb-note" dir="auto">${esc(event.location)}</p>${button('calendar-plan', t('أضف للتقويم كتذكير', 'Add a calendar reminder'), event.id)}</article>`).join('')}</div>
      <div class="fb-panel"><h3>${current.id ? t('عدّل الموعد', 'Edit an event') : t('أضف موعداً أو حجزاً', 'Add an event or booking')}</h3><form class="fb-form" data-extra-form="booking">${input('id', current.id || '', 'type="hidden"')}
      <div class="fb-two-col">${field(t('اسم الموعد', 'Event title'), input('title', current.title, 'required maxlength="200"'))}${field(t('المكان', 'Location'), input('location', current.location, 'maxlength="300"'))}
      ${field(t('البداية', 'Starts'), input('start', current.start, 'type="datetime-local" required'))}${field(t('النهاية', 'Ends'), input('end', current.end, 'type="datetime-local" required'))}
      ${field(t('التوقيت', 'Timezone'), `<select name="timezone"><option value="Europe/Rome"${current.timezone !== 'UTC' ? ' selected' : ''}>${t('توقيت إيطاليا · Europe/Rome', 'Italy time · Europe/Rome')}</option><option value="UTC"${current.timezone === 'UTC' ? ' selected' : ''}>UTC</option></select>`)}
      ${field(t('تذكير قبل الموعد', 'Calendar reminder'), `<select name="reminder">${[[0, t('بدون تذكير', 'No reminder')], [30, t('نصف ساعة', '30 minutes')], [60, t('ساعة', '1 hour')], [180, t('3 ساعات', '3 hours')], [1440, t('يوم', '1 day')]].map(([v, label]) => `<option value="${v}"${Number(current.reminder) === v ? ' selected' : ''}>${label}</option>`).join('')}</select>`)}
      ${field(t('حالة الموعد عندك', 'Your booking status'), `<select name="status"><option value="tentative"${current.status !== 'confirmed' ? ' selected' : ''}>${t('مقترح / قيد الترتيب', 'Proposed / to arrange')}</option><option value="confirmed"${current.status === 'confirmed' ? ' selected' : ''}>${t('أكدته بنفسي', 'I have confirmed it')}</option></select>`)}
      ${field(t('رقم المرجع (اختياري)', 'Reference (optional)'), input('reference', current.reference, 'maxlength="200" autocomplete="off"'))}</div>
      ${field(t('ملاحظات', 'Notes'), area('notes', current.notes))}<div class="fb-extra-actions"><button type="submit" class="fb-button fb-primary">${t('احفظ الموعد', 'Save event')}</button>${current.id ? button('cancel-booking', t('إلغاء التعديل', 'Cancel edit')) : ''}</div></form></div>
      <div class="fb-note">${t('للتنبيه والتطبيق مغلق: نزّل ملف التقويم وافتحه في تقويم هاتفك، ثم وافق على استيراده وتفعيل تنبيهاته. التطبيق نفسه لا يرسل تنبيهاً بالخلفية. أي تعديل لاحق يحتاج تحديث الموعد في تقويمك أيضاً.', 'For reminders while the app is closed: download the calendar file, import it into your phone’s calendar and enable calendar alerts. This app does not send background reminders. Later edits must also be updated in your calendar.')}</div>
      <div class="fb-extra-actions">${bookings.length ? button('calendar-all', t('نزّل مواعيدي للتقويم', 'Download my events for Calendar')) : ''}</div>
      <div class="fb-extra-notes">${bookings.length ? bookings.slice().sort((a, b) => a.start.localeCompare(b.start)).map(event => `<article class="fb-panel"><span class="fb-eyebrow">${event.status === 'confirmed' ? t('أكدته بنفسك', 'CONFIRMED BY YOU') : t('قيد الترتيب', 'TO ARRANGE')}</span><h3>${esc(event.title)}</h3><p class="fb-extra-date" dir="ltr">${esc(displayTime(event.start))} → ${esc(displayTime(event.end))}<br>${esc(event.timezone)}</p><p>${esc(event.location)}</p>${event.reference ? `<p>${t('المرجع:', 'Reference:')} <bdi>${esc(event.reference)}</bdi></p>` : ''}${event.notes ? `<p class="fb-extra-preline">${esc(event.notes)}</p>` : ''}<div class="fb-extra-actions">${button('calendar-booking', t('للتقويم', 'Calendar'), event.id)}${button('edit-booking', t('تعديل', 'Edit'), event.id)}${button('delete-booking', t('حذف', 'Delete'), event.id)}</div></article>`).join('') : `<div class="fb-empty"><p>${t('أضف موعد ورشة الجيلاتو أو مطعمك المفضل لما ترتّبوه.', 'Add the gelato workshop or your favourite restaurant when you arrange it.')}</p></div>`}</div>`;
  }
  // RFC 5545 escaping and UTF-8 folding; TZID preserves Italy wall-clock time.
  function icsText(value) { return String(value || '').replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r/g, ''); }
  function foldLine(line) {
    const encoder = new TextEncoder(); let result = '', segment = '', bytes = 0;
    for (const char of line) { const n = encoder.encode(char).length; if (bytes + n > 74) { result += segment + '\r\n '; segment = ''; bytes = 1; } segment += char; bytes += n; }
    return result + segment;
  }
  function validDateTime(value) {
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value || '')) return false;
    const nums = value.match(/\d+/g).map(Number); const d = new Date(Date.UTC(nums[0], nums[1] - 1, nums[2], nums[3], nums[4]));
    return d.getUTCFullYear() === nums[0] && d.getUTCMonth() === nums[1] - 1 && d.getUTCDate() === nums[2] && d.getUTCHours() === nums[3] && d.getUTCMinutes() === nums[4];
  }
  function calendarText(events) {
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Fam-Bam//Italy Companion//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
      'BEGIN:VTIMEZONE', 'TZID:Europe/Rome', 'X-LIC-LOCATION:Europe/Rome', 'BEGIN:DAYLIGHT', 'TZOFFSETFROM:+0100', 'TZOFFSETTO:+0200', 'TZNAME:CEST', 'DTSTART:19700329T020000', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU', 'END:DAYLIGHT', 'BEGIN:STANDARD', 'TZOFFSETFROM:+0200', 'TZOFFSETTO:+0100', 'TZNAME:CET', 'DTSTART:19701025T030000', 'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU', 'END:STANDARD', 'END:VTIMEZONE'];
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    for (const event of events) {
      const title = event.title || t(event.titleAr, event.titleEn); const zone = event.timezone === 'UTC' ? 'UTC' : 'Europe/Rome';
      const value = date => date.replace(/[-:]/g, '') + (event.allDay ? '' : '00' + (zone === 'UTC' ? 'Z' : ''));
      const suffix = event.allDay ? ';VALUE=DATE:' : zone === 'UTC' ? ':' : ';TZID=Europe/Rome:';
      const description = event.titleAr ? planDescription(event) : [event.notes, event.reference ? t('المرجع: ', 'Reference: ') + event.reference : '', t('أضيف من Fam-Bam. راجع الجهة المنظّمة لأي تغييرات.', 'Added from Fam-Bam. Check the provider for changes.')].filter(Boolean).join('\n');
      lines.push('BEGIN:VEVENT', 'UID:' + icsText(event.id) + '@fambam.local', 'DTSTAMP:' + stamp, 'DTSTART' + suffix + value(event.start), 'DTEND' + suffix + value(event.end), 'SUMMARY:' + icsText(title), 'LOCATION:' + icsText(event.location), 'DESCRIPTION:' + icsText(description), 'STATUS:' + (event.status === 'confirmed' ? 'CONFIRMED' : 'TENTATIVE'));
      const reminder = Number(event.reminder); if (Number.isFinite(reminder) && reminder > 0) lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + icsText(title), 'TRIGGER:-PT' + Math.round(reminder) + 'M', 'END:VALARM');
      lines.push('END:VEVENT');
    }
    lines.push('END:VCALENDAR'); return lines.map(foldLine).join('\r\n') + '\r\n';
  }
  function download(content, name, type) {
    const url = URL.createObjectURL(new Blob([content], { type })); const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
  function calendarDownload(events) {
    if (!events.length) return; download(calendarText(events), 'Fam-Bam-calendar.ics', 'text/calendar;charset=utf-8');
    say(t('افتح ملف التقويم واستورده في تقويم الهاتف لتفعيل التذكير.', 'Open and import the calendar file into your phone calendar to enable the reminder.'));
  }
  async function submitMemory(form) {
    const status = form.querySelector('.fb-extra-status'); const submit = form.querySelector('[type="submit"]'); submit.disabled = true;
    status.textContent = t('نجهّز الصورة ونحفظها على الجهاز…', 'Preparing the photo and saving it on this device…');
    try {
      const data = new FormData(form); const image = await compressPhoto(data.get('photo'));
      await dbOp('readwrite', store => store.put({ id: uid(), image, caption: str(data.get('caption')), place: str(data.get('place'), 200), date: str(data.get('date'), 10), createdAt: Date.now() }));
      say(t('انحفظت الذكرى على هذا الجهاز.', 'Memory saved on this device.')); await renderJournal();
    } catch (error) { status.textContent = error && error.message ? error.message : t('لم تُحفظ الصورة. تحقق من مساحة الجهاز وصلاحية التخزين.', 'The photo was not saved. Check device storage and browser permissions.'); submit.disabled = false; }
  }
  function submitNote(form) {
    const data = new FormData(form); const notes = read('almond'); const id = str(data.get('id'), 100) || uid(); const previous = notes.find(n => n.id === id);
    const note = { id, name: str(data.get('name'), 200).trim(), place: str(data.get('place'), 200), rating: [1,2,3,4,5].includes(Number(data.get('rating'))) ? Number(data.get('rating')) : null, createdAt: previous ? previous.createdAt : Date.now(), updatedAt: Date.now() };
    NOTE_FIELDS.forEach(([key]) => { note[key] = str(data.get(key)); });
    if (!note.name) return;
    if (save('almond', notes.filter(n => n.id !== id).concat(note))) { editingNote = null; renderAlmond(); say(t('انحفظت فكرة ألموند على هذا الجهاز.', 'Almond idea saved on this device.')); }
  }
  function normalizeBooking(raw) {
    const start = str(raw.start, 16); const end = str(raw.end, 16);
    if (!validDateTime(start) || !validDateTime(end) || end <= start || !str(raw.title, 200).trim()) throw new Error(t('اكتب اسم الموعد واختر نهاية بعد البداية.', 'Enter an event title and choose an end after the start.'));
    return { id: str(raw.id, 100) || uid(), title: str(raw.title, 200).trim(), location: str(raw.location, 300), start, end, timezone: raw.timezone === 'UTC' ? 'UTC' : 'Europe/Rome', reference: str(raw.reference, 200), notes: str(raw.notes), reminder: [0,30,60,180,1440].includes(Number(raw.reminder)) ? Number(raw.reminder) : 60, status: raw.status === 'confirmed' ? 'confirmed' : 'tentative', updatedAt: Date.now() };
  }
  function submitBooking(form) {
    try {
      const event = normalizeBooking(Object.fromEntries(new FormData(form))); const bookings = read('bookings');
      if (save('bookings', bookings.filter(n => n.id !== event.id).concat(event))) { editingBooking = null; renderBookings(); say(t('انحفظ الموعد. أضفه للتقويم إذا بدك تذكير.', 'Event saved. Add it to Calendar if you want a reminder.')); }
    } catch (error) { say(error.message); }
  }
  async function click(event) {
    const el = event.target.closest('[data-extra-action]'); if (!el) return;
    const action = el.dataset.extraAction; const id = el.dataset.extraId;
    if (action === 'retry-journal') return renderJournal();
    if (action === 'delete-memory') {
      if (!window.confirm(t('تحذف هذه الذكرى من الجهاز؟', 'Delete this memory from this device?'))) return;
      try { await dbOp('readwrite', store => store.delete(id)); await renderJournal(); say(t('تم حذف الذكرى.', 'Memory deleted.')); }
      catch (_) { say(t('تعذّر حذف الذكرى. حاول مرة ثانية.', 'Could not delete the memory. Try again.')); } return;
    }
    if (action === 'edit-note' || action === 'cancel-note') { editingNote = action === 'edit-note' ? id : null; renderAlmond(); document.querySelector('#s-almond form input[name="name"]')?.focus(); return; }
    if (action === 'delete-note') { if (window.confirm(t('تحذف ملاحظة ألموند هذه؟', 'Delete this Almond note?')) && save('almond', read('almond').filter(n => n.id !== id))) { if (editingNote === id) editingNote = null; renderAlmond(); } return; }
    if (action === 'export-notes') {
      const text = read('almond').map(note => [note.name, note.place, note.rating ? `${note.rating} / 5` : '', ...NOTE_FIELDS.filter(([key]) => note[key]).map(([key, ar, en]) => t(ar, en) + ': ' + note[key])].filter(Boolean).join('\n')).join('\n\n————————\n\n');
      download(text, 'Almond-Italy-ideas.txt', 'text/plain;charset=utf-8'); return;
    }
    if (action === 'edit-booking' || action === 'cancel-booking') { editingBooking = action === 'edit-booking' ? id : null; renderBookings(); document.querySelector('#s-bookings form input[name="title"]')?.focus(); return; }
    if (action === 'delete-booking') { if (window.confirm(t('تحذف هذا الموعد من التطبيق؟ إذا استوردته لتقويم هاتفك، احذفه من التقويم أيضاً.', 'Delete this event from the app? If you imported it into your phone calendar, delete it there too.')) && save('bookings', read('bookings').filter(n => n.id !== id))) { if (editingBooking === id) editingBooking = null; renderBookings(); } return; }
    if (action === 'calendar-plan') { const plan = SAVED_PLAN.find(n => n.id === id); if (plan) calendarDownload([plan]); return; }
    if (action === 'calendar-booking') { const booking = read('bookings').find(n => n.id === id); if (booking) calendarDownload([booking]); return; }
    if (action === 'calendar-all') calendarDownload(read('bookings'));
  }
  function blobData(blob) { return new Promise((resolve, reject) => { const r = new FileReader(); r.onload = () => resolve(r.result); r.onerror = () => reject(r.error); r.readAsDataURL(blob); }); }
  async function exportData() {
    let journal = []; let journalAvailable = true;
    try { const records = await dbOp('readonly', store => store.getAll()); journal = await Promise.all(records.map(async ({ image, ...record }) => ({ ...record, imageData: await blobData(image) }))); }
    catch (_) { journalAvailable = false; say(t('تصدير الصور غير متاح الآن؛ النسخة ستحتوي الملاحظات والمواعيد فقط.', 'Photos could not be exported; the backup will contain notes and events only.')); }
    return { version: VERSION, exportedAt: new Date().toISOString(), almond: read('almond'), bookings: read('bookings'), journal, journalAvailable };
  }
  function imageDataBlob(value) {
    const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(value || ''));
    if (!match || match[2].length > 18 * 1024 * 1024) throw new Error('Invalid backup photo');
    const decoded = atob(match[2]); const bytes = new Uint8Array(decoded.length); for (let i = 0; i < decoded.length; i++) bytes[i] = decoded.charCodeAt(i);
    return new Blob([bytes], { type: match[1] });
  }
  async function importData(data) {
    if (!data || data.version !== VERSION || !Array.isArray(data.almond) || !Array.isArray(data.bookings) || !Array.isArray(data.journal)) throw new Error(t('ملف بيانات غير متوافق.', 'This backup format is not supported.'));
    if (data.almond.length > 1000 || data.bookings.length > 1000 || data.journal.length > 300) throw new Error(t('ملف البيانات أكبر من الحد المقبول.', 'This backup is too large.'));
    // Validate everything before writing. Imports merge by id; existing records are retained.
    const notes = data.almond.map(raw => { const n = { id: str(raw.id, 100) || uid(), name: str(raw.name, 200), place: str(raw.place, 200), rating: [1,2,3,4,5].includes(Number(raw.rating)) ? Number(raw.rating) : null, createdAt: Number(raw.createdAt) || Date.now(), updatedAt: Number(raw.updatedAt) || Date.now() }; NOTE_FIELDS.forEach(([k]) => { n[k] = str(raw[k]); }); return n; });
    const bookings = data.bookings.map(normalizeBooking);
    const journal = data.journal.map(raw => ({ id: str(raw.id, 100) || uid(), image: imageDataBlob(raw.imageData), caption: str(raw.caption), place: str(raw.place, 200), date: str(raw.date, 10), createdAt: Number(raw.createdAt) || Date.now() }));
    const merge = (old, fresh) => Array.from(new Map(old.concat(fresh).map(record => [record.id, record])).values());
    if (!save('almond', merge(read('almond'), notes))) throw new Error(t('تعذّر استيراد ملاحظات ألموند.', 'Could not import Almond notes.'));
    if (!save('bookings', merge(read('bookings'), bookings))) throw new Error(t('حُفظت الملاحظات، لكن تعذّر استيراد المواعيد.', 'Notes were saved, but events could not be imported.'));
    let importedPhotos = 0;
    try { for (const record of journal) { await dbOp('readwrite', store => store.put(record)); importedPhotos++; } }
    catch (_) { throw new Error(t(`حُفظت الملاحظات والمواعيد و${importedPhotos} صور. تعذّر إكمال الصور؛ تحقق من مساحة الجهاز.`, `Notes, events and ${importedPhotos} photos were saved. Remaining photos failed; check device storage.`)); }
    return { notes: notes.length, bookings: bookings.length, photos: importedPhotos };
  }
  function init(context) {
    ctx = context;
    if (initialized) return;
    initialized = true;
    document.addEventListener('click', click);
    document.addEventListener('submit', event => { const form = event.target.closest('[data-extra-form]'); if (!form) return; event.preventDefault(); if (!form.reportValidity()) return; const kind = form.dataset.extraForm; if (kind === 'memory') submitMemory(form); if (kind === 'almond') submitNote(form); if (kind === 'booking') submitBooking(form); });
    window.addEventListener('pagehide', releaseUrls);
  }
  window.FamBamCompanion = { init, renderJournal, renderAlmond, renderBookings, exportData, importData, calendarText };
})();
