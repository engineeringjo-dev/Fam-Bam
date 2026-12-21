/* Ali & Baraa's private journal. Photos and trip data never leave this browser
   unless the user explicitly downloads and transfers a backup. */
(() => {
  'use strict';
  const C = window.ThaiCore;
  const isDate = value => C.isISO(value) && C.addDays(value, 0) === value;
  const keys = ['lang', 'city', 'trip', 'notes', 'favs', 'plan', 'expenses'];
  const format = 'fam-bam-thailand-1';
  const uid = () => crypto.randomUUID ? crypto.randomUUID() :
    Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');
  const words = lang => (ar, en) => lang === 'en' ? en : ar;

  // Resolve only after commit, including the quota check.
  function journal(mode, operation) {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open('fbth:journal', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('entries', { keyPath: 'id' });
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const db = request.result;
        let tx;
        try {
          tx = db.transaction('entries', mode);
          tx.onabort = () => reject(tx.error);
          const result = operation(tx.objectStore('entries'));
          tx.oncomplete = () => resolve(result?.result);
        } catch (e) { tx?.abort(); reject(e); }
        finally { db.close(); }
      };
    });
  }
  const read = () => journal('readonly', s => s.getAll());

  async function photoCopy(file) {
    if (file.size > 24 * 1024 ** 2 || !/^image\/(jpeg|png|webp|heic|heif|avif)$/i.test(file.type)) throw Error();
    const img = new Image(), url = URL.createObjectURL(file);
    try {
      img.src = url;
      await img.decode();
      const canvas = document.createElement('canvas');
      const scale = Math.min(1, 1440 / Math.max(img.naturalWidth, img.naturalHeight));
      canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = 'white';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const data = canvas.toDataURL('image/jpeg', .82);
      if (!data.startsWith('data:image/jpeg;base64,')) throw Error();
      return data;
    } finally { URL.revokeObjectURL(url); }
  }

  async function render(view, { lang, days, toast, places }) {
    const t = words(lang), today = C.thaiToday();
    const initial = days.find(d => d.date >= today)?.date || days.at(-1)?.date || today;
    view.innerHTML = `<section class="memories">
      <div class="mem-head"><h2>${t('ذكرياتنا', 'Our journal')}</h2>
        <a href="#backup">${t('نسخة احتياطية', 'Back up')}</a></div>
      <p class="small muted">${t('الصور والملاحظات محفوظة في هذا المتصفح فقط. احفظوا نسخة قبل تغيير الجهاز أو مسح البيانات.', 'Photos and notes stay in this browser. Back up before changing devices or clearing data.')}</p>
      <form class="card mem-form">
        <div class="mem-fields">
          <label class="f">${t('التاريخ', 'Date')}<input name="date" type="date" required></label>
          <label class="f">${t('المكان', 'Place')}<input name="place" dir="auto" maxlength="160" list="mem-places" placeholder="${t('اكتبوا أو اختاروا', 'Type or pick a place')}"></label>
          <datalist id="mem-places"></datalist>
        </div>
        <label class="f">${t('قصة اليوم', 'A moment from today')}<textarea name="caption" dir="auto" rows="3" maxlength="1500" placeholder="${t('شو أحلى لحظة عشتوها مع بعض؟', 'What made you both smile today?')}"></textarea></label>
        <img class="mem-preview" hidden alt="${t('معاينة الصورة', 'Photo preview')}">
        <div class="row">
          <label class="btn mem-picker">
            <svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" stroke-width="1.7" fill="none" aria-hidden="true"><path d="M3 6h4l2-3h6l2 3h4v14H3Z"/><circle cx="12" cy="13" r="4"/></svg>
            ${t('اختيار صورة', 'Choose photo')}<input type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif,image/avif">
          </label>
          <button type="button" class="btn mem-clear" hidden>${t('إزالة الصورة', 'Remove photo')}</button>
          <button type="submit" class="btn pri">${t('احفظوا الذكرى', 'Save memory')}</button>
          <button type="reset" class="btn" hidden>${t('إلغاء التعديل', 'Cancel edit')}</button>
        </div>
        <span class="small muted" role="status"></span>
      </form>
      <div class="mem-wall"></div>
    </section>`;
    const root = view.querySelector('.memories');
    const $ = selector => root.querySelector(selector);
    const form = $('form'), fields = form.elements, picker = $('input[type=file]'), preview = $('.mem-preview');
    const status = $('[role=status]'), clear = $('.mem-clear'), save = $('button[type=submit]'), cancel = $('button[type=reset]');
    const wall = $('.mem-wall'), suggestions = $('datalist');
    const error = t('تعذّر الوصول للذكريات. تأكدوا من مساحة الجهاز والسماح بتخزين بيانات الموقع.', 'Could not access the journal. Check device space and browser storage permissions.');
    fields.date.defaultValue = initial;
    let editing = null, photo = '', generation = 0;
    function updatePlaces() {
      const city = days.find(d => d.date === fields.date.value)?.city;
      suggestions.replaceChildren(...places.filter(p => !city || p.city === city).map(p => new Option('', p.name[lang])));
    }
    fields.date.onchange = updatePlaces;
    updatePlaces();
    function setPhoto(data) {
      generation++;
      picker.value = '';
      photo = data;
      if (photo) preview.src = photo;
      else preview.removeAttribute('src');
      preview.hidden = clear.hidden = !photo;
      save.disabled = false;
      status.textContent = '';
    }
    picker.onchange = async () => {
      const file = picker.files[0];
      if (!file) return;
      const job = ++generation;
      save.disabled = true;
      status.textContent = t('نجهّز صورة مصغّرة…', 'Preparing a smaller copy…');
      try {
        const data = await photoCopy(file);
        if (job === generation) setPhoto(data);
      } catch {
        if (job !== generation) return;
        setPhoto(photo);
        status.textContent = t('تعذّرت قراءة الصورة. اختاروا صورة JPEG أو PNG بحجم أقل من 24 ميغابايت.', 'Could not read this photo. Try a JPEG or PNG under 24 MB.');
      }
    };
    clear.onclick = () => setPhoto('');
    form.onreset = () => {
      editing = null;
      cancel.hidden = true;
      setPhoto('');
      queueMicrotask(updatePlaces);
    };
    form.onsubmit = async e => {
      e.preventDefault();
      if (save.disabled) return;
      const date = fields.date.value, caption = fields.caption.value.trim(), place = fields.place.value.trim();
      if (!isDate(date) || (!photo && !caption)) {
        status.textContent = t('اختاروا التاريخ وأضيفوا صورة أو اكتبوا سطراً.', 'Pick a date and add a photo or a note.');
        return;
      }
      const item = { id: editing?.id || uid(), created: editing?.created || Date.now(), date, place, caption, photo };
      save.disabled = true;
      try {
        await journal('readwrite', s => s.put(item));
        form.reset();
        toast(t('انحفظت الذكرى', 'Memory saved'));
        await refresh();
      } catch { status.textContent = error; }
      finally { save.disabled = false; }
    };
    async function refresh() {
      const entries = await read();
      if (!root.isConnected) return;
      entries.sort((a, b) => b.date.localeCompare(a.date) || b.created - a.created);
      wall.replaceChildren();
      for (const entry of entries) {
        const article = document.createElement('article');
        article.className = 'card mem-entry';
        article.innerHTML = `<time></time><h3 dir="auto"></h3><p dir="auto"></p>
          <div class="row"><button class="btn sm">${t('تعديل', 'Edit')}</button>
          <button class="btn sm">${t('حذف', 'Delete')}</button></div>`;
        if (entry.photo) {
          const img = new Image();
          img.loading = 'lazy';
          img.alt = entry.place || t('صورة من الرحلة', 'Travel photo');
          img.src = entry.photo;
          article.prepend(img);
        }
        const date = article.querySelector('time');
        date.dateTime = entry.date;
        date.textContent = new Date(entry.date + 'T12:00:00Z').toLocaleDateString(lang === 'ar' ? 'ar-JO' : 'en-GB', { dateStyle: 'long', timeZone: 'UTC' });
        article.querySelector('h3').textContent = entry.place;
        article.querySelector('p').textContent = entry.caption;
        const [edit, remove] = article.querySelectorAll('button');
        edit.onclick = () => {
          if ((photo || fields.caption.value || fields.place.value) && !confirm(t('تجاهل التعديلات غير المحفوظة؟', 'Discard unsaved changes?'))) return;
          editing = entry;
          cancel.hidden = false;
          fields.date.value = entry.date;
          updatePlaces();
          fields.place.value = entry.place;
          fields.caption.value = entry.caption;
          setPhoto(entry.photo);
          form.scrollIntoView({ block: 'start' });
          fields.caption.focus({ preventScroll: true });
        };
        remove.onclick = async () => {
          if (!confirm(t('حذف هذه الذكرى من الجهاز؟', 'Delete this memory from this device?'))) return;
          try {
            await journal('readwrite', s => s.delete(entry.id));
            if (editing?.id === entry.id) form.reset();
            article.remove();
          } catch { toast(error); }
        };
        wall.append(article);
      }
    }
    try { await refresh(); } catch { status.textContent = error; }
  }

  // Use an allowlist for both keys and values. No external photo URL or
  // arbitrary localStorage name is ever taken from the imported file.
  function validate(file, places) {
    const obj = v => v && typeof v === 'object' && !Array.isArray(v);
    const only = (o, allowed) => obj(o) && Object.keys(o).every(k => allowed.includes(k));
    const str = (v, n) => typeof v === 'string' && v.length <= n;
    const validID = v => str(v, 128) && /^[a-zA-Z0-9._:-]+$/.test(v);
    const ids = new Set(places.map(p => p.id));
    const refs = a => Array.isArray(a) && a.every(id => ids.has(id));
    const range = r => only(r, ['start', 'end']) && isDate(r.start) && isDate(r.end) &&
      r.start <= r.end && C.diffDays(r.start, r.end) < 60;
    const validPlan = x => only(x, ['added','hidden','done','choices','order']) &&
      ['added','hidden','done'].every(k => obj(x[k])) &&
      Object.entries(x).every(([k, dates]) => obj(dates) && Object.entries(dates).every(([day, list]) => isDate(day) &&
        (k === 'choices' ? obj(list) && Object.entries(list).every(([group, n]) =>
          ['bay', 'islands', 'outing', 'evening'].includes(group) && [0, 1].includes(n)) : refs(list))));
    const valid = {
      lang: v => ['ar','en'].includes(v),
      city: v => ['phuket','bangkok'].includes(v),
      trip: v => v === null || (only(v, ['phuket','bangkok','assumed']) && range(v.phuket) && range(v.bangkok) &&
        (!('assumed' in v) || typeof v.assumed === 'boolean') &&
        (v.phuket.end < v.bangkok.start || v.bangkok.end < v.phuket.start)),
      notes: v => only(v, ['phuketHotel','bangkokHotel','flight','notes']) && Object.values(v).every(x => str(x, 100000)),
      favs: refs, plan: validPlan,
      expenses: v => Array.isArray(v) && v.every(x => only(x, ['id','date','amount','label']) &&
        validID(x.id) && isDate(x.date) && Number.isFinite(x.amount) && x.amount > 0 && str(x.label, 1000))
    };
    const entry = x => only(x, ['id','created','date','caption','place','photo']) &&
      validID(x.id) && Number.isSafeInteger(x.created) && isDate(x.date) &&
      str(x.place, 160) && str(x.caption, 1500) && str(x.photo, 5e6) &&
      (x.photo === '' || /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(x.photo));
    if (file?.format !== format || !only(file, ['format', 'settings', 'journal']) || !only(file.settings, keys) ||
        !Object.entries(file.settings).every(([k,v]) => valid[k](v)) ||
        !Array.isArray(file.journal) || !file.journal.every(entry) ||
        new Set(file.journal.map(x => x.id)).size !== file.journal.length) throw Error('Invalid backup');
  }

  function backup(view, { lang, places }) {
    const t = words(lang);
    view.innerHTML = `<section class="memories">
      <div class="mem-head"><h2>${t('نقل بيانات الرحلة', 'Transfer trip data')}</h2>
        <a href="#journal">${t('ذكرياتنا', 'Journal')}</a></div>
      <div class="card mem-backup">
        <h3>${t('احفظوا نسخة على الجهاز', 'Save a copy')}</h3>
        <p>${t('الملف يحتوي على الصور والملاحظات وبيانات الفنادق والبرنامج والمفضلة والمصاريف. احتفظوا به في مكان خاص لأنه غير مشفّر.', 'The file includes photos, notes, hotels, plans, favourites and expenses. Keep it private. It is unencrypted.')}</p>
        <button class="btn pri">${t('تنزيل النسخة', 'Download backup')}</button>
      </div>
      <div class="card mem-backup">
        <h3>${t('استعادة نسخة من ملف', 'Restore from a file')}</h3>
        <p>${t('اختاروا ملف رحلة تايلاند. ستُضاف الذكريات الجديدة وتُستبدل الإعدادات والقوائم الموجودة في الملف بعد موافقتكم. احفظوا نسخة من هذا الجهاز أولاً.', 'Select a Thailand backup. New memories are added. Settings and lists in the file replace the corresponding ones after confirmation. Back up this device first.')}</p>
        <label class="btn mem-picker">${t('اختيار ملف', 'Choose file')}<input type="file" accept=".json,application/json"></label>
      </div>
      <p role="status"></p>
    </section>`;
    const root = view.querySelector('.memories');
    const status = root.querySelector('[role=status]'), download = root.querySelector('button'), picker = root.querySelector('input');
    const busy = flag => { download.disabled = picker.disabled = flag; };
    download.onclick = async () => {
      busy(true);
      status.textContent = t('نجهّز النسخة…', 'Preparing backup…');
      try {
        const settings = {};
        for (const k of keys) {
          const raw = localStorage.getItem('fbth:' + k);
          if (raw !== null) settings[k] = JSON.parse(raw);
        }
        const file = { format, settings, journal: await read() };
        validate(file, places);
        if (!root.isConnected) return;
        const url = URL.createObjectURL(new Blob([JSON.stringify(file)], { type: 'application/json' }));
        const a = document.createElement('a');
        a.href = url;
        a.download = 'Ali-Baraa-Thailand-' + C.thaiToday() + '.json';
        root.append(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 60000);
        status.textContent = t('تأكدوا من حفظ الملف في التنزيلات. عدد الذكريات ', 'Check your downloads for the file. Memories included: ') + file.journal.length;
      } catch { status.textContent = t('تعذّر تجهيز الملف. تأكدوا من صحة التواريخ وتوفّر التخزين.', 'Could not prepare a backup. Check trip dates and browser storage.'); }
      finally { busy(false); }
    };
    picker.onchange = async () => {
      const selected = picker.files[0];
      if (!selected) return;
      busy(true);
      status.textContent = t('نتحقّق من الملف…', 'Checking file…');
      try {
        const file = JSON.parse(await selected.text());
        validate(file, places);
        const entries = await read();
        const existing = new Map(entries.map(e => [e.id, e]));
        const additions = [];
        for (const e of file.journal) {
          const old = existing.get(e.id);
          // A conflicting revision is preserved once under a new ID.
          if (old && entries.some(saved => saved.created === e.created &&
            Object.keys(e).every(k => k === 'id' || e[k] === saved[k]))) continue;
          if (e.photo) {
            const img = new Image();
            img.src = e.photo;
            await img.decode();
            if (Math.max(img.naturalWidth, img.naturalHeight) > 1440) throw Error('Bad photo');
          }
          additions.push(old ? { ...e, id: uid() } : e);
        }
        if (!root.isConnected || !confirm(t(
          `سيُضاف إلى الذكريات ${additions.length}. هل توافقون على استبدال بيانات الرحلة المتطابقة بما في الملف؟`,
          `Add ${additions.length} memories and replace matching trip settings and lists from this file?`))) {
          status.textContent = t('لم يتغيّر شيء.', 'No changes made.');
          return;
        }
        const previous = new Map();
        try {
          for (const [k, v] of Object.entries(file.settings)) {
            const name = 'fbth:' + k;
            previous.set(name, localStorage.getItem(name));
            localStorage.setItem(name, JSON.stringify(v));
          }
          await journal('readwrite', s => { for (const item of additions) s.add(item); });
        } catch (err) {
          for (const [k,v] of Array.from(previous).reverse()) v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v);
          throw err;
        }
        status.textContent = t('اكتملت الاستعادة. ', 'Restore complete. ');
        const link = document.createElement('a');
        link.href = '#home';
        link.textContent = t('افتحوا الرحلة بالتحديثات', 'Open restored trip');
        link.onclick = e => { e.preventDefault(); location.replace('#home'); location.reload(); };
        status.append(link);
      } catch {
        status.textContent = t('تعذّرت الاستعادة. تأكدوا من ملف رحلة تايلاند ومساحة الجهاز.', 'Restore failed. Check the Thailand backup and available device space.');
      } finally { picker.value = ''; busy(false); }
    };
  }

  window.HoneymoonMemory = { render, backup };
})();
