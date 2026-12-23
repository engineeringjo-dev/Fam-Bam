/* MARCA 2027 · local exhibition research and meeting notebook. */
(function () {
  'use strict';
  const KEY = 'fambam.marca.v1';
  // Private company replies live on this device only: never in the site, the backup export or family sync.
  const REPLIES_KEY = 'fambam.marca.replies.v1', REPLIES_MAX = 600000;
  const DATA_URL = 'marca-exhibitors.json?v=marca20261223';
  const SCHEDULE_URL = 'marca-visit-schedule.json?v=marca20261223';
  const CATALOGUE = 'https://www.marcabybolognafiere.com/en/exhibitors/exhibitor-catalogue-2027/11384.html';
  const FAIR_MAP = 'https://www.google.com/maps/search/?api=1&query=BolognaFiere%20Ingresso%20Costituzione%20Bologna';
  const PAGE_SIZE = 24;
  const defaults = () => ({ business: 'all', scope: 'selected', category: 'all', priority: 'all', day: 'all', sort: 'priority', query: '' });
  let ctx, core, data = null, schedule = null, scheduleLoading = null, loading = null, loadError = false, storageError = '', readBlocked = false, initialized = false;
  let replies = null, replyByKey = Object.create(null), repliesMessage = '', clearArmed = false;
  let records = Object.create(null), filters = defaults(), limit = PAGE_SIZE;
  const $ = id => document.getElementById(id);
  const t = (ar, en) => ctx && ctx.t ? ctx.t(ar, en) : ar;
  const esc = value => String(value == null ? '' : value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const text = value => value && typeof value === 'object' ? t(value.ar || value.en || '', value.en || value.ar || '') : String(value || '');
  const icon = key => ctx && ctx.icon ? ctx.icon(key) : '';
  const notify = message => { if (ctx && ctx.notify) ctx.notify(message); };
  const active = () => !!$('s-discount')?.classList.contains('show');
  const companies = () => data?.companies || [];
  const record = id => core.record(records[id] || {});
  const businessName = id => ({ all: t('كل الأعمال', 'All businesses'), almond: 'Almond', evora: 'Evora', building: t('مواد البناء', 'Building materials') })[id] || id;
  const statusName = id => ({ new: t('لم أزُر بعد', 'Not visited'), visited: t('تمت الزيارة', 'Visited'), followup: t('متابعة مطلوبة', 'Follow-up') })[id] || '';
  const priorityName = id => ({ A: t('ابدأ بها', 'Start here'), B: t('الزيارة التالية', 'Visit next'), C: t('للاستكشاف', 'Explore') })[id] || t('للاستكشاف', 'Explore');
  const dayName = day => day === '2027-01-13' ? t('13 يناير · الأربعاء', '13 January · Wednesday') : day === '2027-01-14' ? t('14 يناير · الخميس', '14 January · Thursday') : t('دون يوم محدد', 'No day assigned');
  const action = (a, label, id = '', cls = '') => `<button type="button" class="marca-button ${cls}" data-marca-action="${a}"${id ? ` data-marca-id="${esc(id)}"` : ''}>${label}</button>`;
  function link(url, label, cls = '') { const safe = core.safeURL(url); return safe ? `<a class="marca-button ${cls}" href="${esc(safe)}" target="_blank" rel="noopener noreferrer">${label}${icon('arrow')}</a>` : ''; }
  function read() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (!saved || saved.version !== 1 || !saved.records || typeof saved.records !== 'object' || Array.isArray(saved.records)) throw new Error('Unsupported records');
      records = core.safeRecords(saved.records);
    } catch (_) { storageError = 'read'; readBlocked = true; }
  }
  function errorMessage() {
    return storageError === 'read' ? t('تعذّر قراءة سجل المعرض على هذا الجهاز. لن نحفظ فوق البيانات غير المقروءة؛ احتفظ بنسخة من بيانات المتصفح أولاً.', 'The exhibition record on this device could not be read. Unreadable data will not be overwritten; preserve a browser-data copy first.') : t('لم تُحفظ التغييرات: التخزين محظور أو المساحة ممتلئة. أبقِ ملاحظاتك مفتوحة وحاول الحفظ مجدداً.', 'Changes were not saved: storage is blocked or full. Keep your notes open and try saving again.');
  }
  function setReplies(value) { replies = value; replyByKey = Object.create(null); (value ? value.companies : []).forEach(c => { replyByKey[c.key] = c; }); }
  function readReplies() { try { const raw = localStorage.getItem(REPLIES_KEY); setReplies(raw ? core.safeReplies(JSON.parse(raw)) : null); } catch (_) { setReplies(null); } }
  async function openReplies(file) {
    clearArmed = false;
    let clean = null;
    try { if (file.size <= REPLIES_MAX) clean = core.safeReplies(JSON.parse((await file.text()).replace(/^\uFEFF/, ''))); } catch (_) { clean = null; }
    if (!clean) repliesMessage = t('هاد مش ملف ردود الشركات. اختار الملف اللي وصلك بالمحادثة واسمه بيبلّش بـ marca-replies.', 'This is not the company replies file. Pick the one from your chat; its name starts with marca-replies.');
    else {
      try { localStorage.setItem(REPLIES_KEY, JSON.stringify(clean)); setReplies(clean); repliesMessage = ''; notify(t('انحفظت الردود على هذا الجهاز', 'Replies saved on this device')); }
      catch (_) { repliesMessage = t('ما انحفظت الردود: مساحة المتصفح ممتلئة أو التخزين مقفول.', 'Replies were not saved: browser storage is full or blocked.'); }
    }
    render(); $('fb-marca-replies')?.scrollIntoView({ behavior: 'auto', block: 'start' });
  }
  function clearReplies() {
    if (!clearArmed) { clearArmed = true; render(); return; }
    clearArmed = false;
    try { localStorage.removeItem(REPLIES_KEY); setReplies(null); repliesMessage = ''; notify(t('انمسحت الردود من هذا الجهاز', 'Replies removed from this device')); }
    catch (_) { repliesMessage = t('ما قدرنا نمسح الردود. جرّب مرة ثانية.', 'Could not remove the replies. Try again.'); }
    render();
  }
  function updateError() { const el = $('fb-marca-storage-error'); if (el) { el.hidden = !storageError; el.textContent = storageError ? errorMessage() : ''; } }
  function persist(next) {
    if (readBlocked) { updateError(); return false; }
    try { localStorage.setItem(KEY, JSON.stringify({ version: 1, records: next })); records = next; storageError = ''; updateError(); return true; }
    catch (_) { storageError = 'write'; updateError(); return false; }
  }
  function load(retry = false) {
    if (data && !retry) return Promise.resolve(data);
    if (loading) return loading;
    loadError = false;
    loading = fetch(DATA_URL).then(response => { if (!response.ok) throw new Error('Catalogue download failed'); return response.json(); }).then(value => {
      if (!value || value.version !== 1 || !Array.isArray(value.companies) || !Array.isArray(value.categories)) throw new Error('Catalogue format');
      const ids = new Set();
      data = { ...value, companies: value.companies.filter(c => c && core.validId(c.id) && typeof c.name === 'string' && !ids.has(c.id) && ids.add(c.id)), categories: value.categories.filter(c => c && core.validId(c.id)) };
      return data;
    }).catch(() => { loadError = true; return null; }).finally(() => { loading = null; if (active()) render(); });
    return loading;
  }
  function loadSchedule() {
    if (schedule || scheduleLoading) return scheduleLoading || Promise.resolve(schedule);
    scheduleLoading = fetch(SCHEDULE_URL).then(response => { if (!response.ok) throw new Error('Schedule download failed'); return response.json(); }).then(value => {
      if (!value || value.version !== 1 || !Array.isArray(value.groups)) throw new Error('Schedule format');
      const str = v => typeof v === 'string' ? v : '';
      const groups = value.groups.filter(g => g && core.validId(g.id)).map(g => ({ id: g.id, title: str(g.title), intro: str(g.intro), day: str(g.day), items: (Array.isArray(g.items) ? g.items : []).filter(i => i && typeof i.name === 'string').map(i => ({ rank: Number.isFinite(i.rank) ? i.rank : 0, name: i.name, hall: str(i.hall), stand: str(i.stand), what: str(i.what), see: str(i.see), ask: str(i.ask), where: str(i.where), compare: str(i.compare), halal: core.halal(i.halal), key: core.validId(i.key) ? i.key : '', companyId: core.validId(i.companyId) ? i.companyId : '', catalogueURL: core.safeURL(i.catalogueURL) })) }));
      schedule = { title: str(value.title), updated: str(value.updated), order: str(value.order), halalNote: str(value.halalNote), docURL: core.safeURL(value.docURL), days: (Array.isArray(value.days) ? value.days : []).filter(d => d && typeof d.label === 'string'), questions: (Array.isArray(value.questions) ? value.questions : []).filter(q => typeof q === 'string'), notes: (Array.isArray(value.notes) ? value.notes : []).filter(n => typeof n === 'string'), groups };
      return schedule;
    }).catch(() => null).finally(() => { scheduleLoading = null; if (schedule && active() && data) render(); });
    return scheduleLoading;
  }
  const halalName = id => ({ certified: t('شهادة سارية', 'Valid certificate'), claimed: t('بيقولوا حلال، بدنا الشهادة', 'Company says halal, certificate needed'), expired: t('شهادة منتهية', 'Certificate expired'), mentioned: t('مذكور بس، بدون شهادة', 'Mentioned only, no certificate'), unconfirmed: t('مش مؤكد', 'Not confirmed') })[id] || '';
  const priceName = c => c.state === 'dropped' ? t('شلتها', 'Dropped') : c.price.status === 'quoted' ? t('وصل سعر', 'Prices received') : c.price.status === 'pending' ? t('وعدوا بالأسعار', 'Prices promised') : t('ما أعطوا سعر', 'No prices yet');
  const priceClass = c => c.state === 'dropped' ? 'is-dropped' : 'is-' + c.price.status;
  function replyBody(c) {
    const ar = 'lang="ar" dir="rtl"', list = items => `<ul>${items.map(i => `<li>${esc(i)}</li>`).join('')}</ul>`;
    const row = (label, html) => html ? `<div><dt>${label}</dt><dd ${ar}>${html}</dd></div>` : '';
    const who = c.contacts.map(p => `<p><b><bdi>${esc(p.name)}</bdi></b>${p.role ? ` · <bdi>${esc(p.role)}</bdi>` : ''}${p.date ? ` <small>${esc(p.date)}</small>` : ''}</p>`).join('');
    const price = c.price.lines.length ? list(c.price.lines) : c.price.status === 'none' ? esc('ما وصل سعر لحد الآن.') : '';
    return `<dl class="marca-reply-body">${row(t('مين تواصل معك', 'Who contacted you'), who)}${row(t('شو عرضوا', 'What they offered'), c.offer.length ? list(c.offer) : '')}${row(t('الأسعار', 'Prices'), price)}${row(t('أقل كمية', 'Minimum order'), esc(c.minimum))}${row(t('الحلال، حسب إيميلهم', 'Halal, from their email'), esc(c.halal))}${row(t('اسألهم على الجناح', 'Ask at the stand'), c.ask.length ? list(c.ask) : '')}${row(t('ملاحظة', 'Note'), esc(c.note))}</dl>`;
  }
  function replyBlock(key) {
    const c = key && replyByKey[key]; if (!c) return '';
    return `<details class="marca-reply-inline" open><summary>${icon('users')}<span>${t('ردهم عليك', 'Their reply to you')}</span><span class="marca-price-chip ${priceClass(c)}">${priceName(c)}</span></summary>${replyBody(c)}</details>`;
  }
  function repliesSection() {
    const file = label => `<label class="marca-button marca-primary marca-reply-file">${icon('book')}<span>${label}</span><input type="file" accept=".json,application/json,text/plain" data-marca-replies-file class="fb-sr-only"></label>`;
    const message = repliesMessage ? `<p class="marca-error" role="alert">${esc(repliesMessage)}</p>` : '';
    if (!replies) return `<section class="marca-replies is-empty" id="fb-marca-replies"><h2>${t('ردود الشركات والأسعار', 'Company replies and prices')}</h2><p>${t('الأسماء والأسعار انبعتت إلك لحالك، فما حطيناها بالموقع لأنه مفتوح للكل. افتح ملف الردود مرة وحدة من هون، وبتضل محفوظة على جهازك وبتشتغل بدون نت.', 'Names and prices were sent to you alone, so they are not on this public site. Open the replies file here once; it stays on your device and works offline.')}</p>${message}${file(t('افتح ملف الردود', 'Open the replies file'))}</section>`;
    const order = c => c.state === 'dropped' ? 3 : c.state === 'away' ? 2 : c.price.status === 'quoted' ? 0 : 1;
    const groups = [[0, t('أعطوك أسعار', 'Gave you prices')], [1, t('ردوا بدون أسعار', 'Replied without prices')], [2, t('مش بالمعرض', 'Not at the fair')], [3, t('شلتها من القائمة', 'You dropped these')]];
    const day = d => d === '2027-01-13' ? '13 شهر 1 (كانون الثاني)' : '14 شهر 1 (كانون الثاني)';
    return `<section class="marca-replies" id="fb-marca-replies" aria-labelledby="fb-marca-replies-title"><h2 id="fb-marca-replies-title">${t('ردود الشركات والأسعار', 'Company replies and prices')}</h2><p>${t(`${replies.companies.length} شركة. الكلام هون كلام الشركات نفسها، ومحفوظ على هذا الجهاز بس.`, `${replies.companies.length} companies. These are the companies’ own claims, kept on this device only.`)}${replies.updated ? ` ${t('آخر تحديث', 'Updated')} <bdi>${esc(replies.updated)}</bdi>` : ''}</p>${message}
      ${replies.meetings.length ? `<div class="marca-meetings"><h3>${t('مواعيدك المؤكدة، بتوقيت إيطاليا', 'Your confirmed meetings, Italy time')}</h3><ol>${replies.meetings.map(m => `<li><time datetime="${m.date}T${m.time}"><b>${m.time}</b><small lang="ar">${day(m.date)}</small></time><div lang="ar" dir="rtl"><b><bdi>${esc(m.company)}</bdi></b><span>${esc([m.place, m.with ? 'مع ' + m.with : ''].filter(Boolean).join(' · '))}</span></div></li>`).join('')}</ol></div>` : ''}
      ${replies.notes.length ? `<ul class="marca-reply-notes" lang="ar" dir="rtl">${replies.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
      ${groups.map(([id, title]) => { const list = replies.companies.filter(c => order(c) === id); return list.length ? `<div class="marca-reply-group"><h3>${title} <span>${list.length}</span></h3>${list.map(c => `<details class="marca-reply" data-marca-reply="${esc(c.key)}"><summary><span class="marca-reply-name"><b><bdi>${esc(c.name)}</bdi></b><small lang="ar" dir="rtl">${esc([c.contacts[0]?.name, c.place].filter(Boolean).join(' · '))}</small></span><span class="marca-price-chip ${priceClass(c)}">${priceName(c)}</span></summary>${replyBody(c)}</details>`).join('')}</div>` : ''; }).join('')}
      <div class="marca-reply-actions">${file(t('حدّث من ملف جديد', 'Update from a new file'))}${action('replies-clear', clearArmed ? t('متأكد؟ امسحها', 'Sure? Remove') : t('امسح الردود من هذا الجهاز', 'Remove replies from this device'), '', 'marca-text-button')}</div></section>`;
  }
  function scheduleItem(it) {
    const known = it.companyId && companies().some(c => c.id === it.companyId), r = known ? record(it.companyId) : null;
    const where = [it.hall ? t('قاعة ', 'Hall ') + it.hall : '', it.stand ? t('جناح ', 'Stand ') + it.stand : ''].filter(Boolean).join(' · ');
    const row = (label, value) => value ? `<div><dt>${label}</dt><dd lang="ar" dir="rtl">${esc(value)}</dd></div>` : '';
    return `<article class="marca-schedule-item" data-marca-schedule-rank="${esc(it.rank)}">
      <div class="marca-schedule-head"><span class="marca-schedule-rank">${esc(it.rank)}</span><div><h3><bdi>${esc(it.name)}</bdi></h3>${where ? `<p class="marca-location">${icon('pin')}<bdi>${esc(where)}</bdi></p>` : ''}</div>${r && r.status !== 'new' ? `<span class="marca-record-status status-${r.status}">${icon('check')}${statusName(r.status)}</span>` : ''}</div>
      ${it.halal ? `<div class="marca-halal halal-${it.halal.status}"><b>${halalName(it.halal.status)}</b>${it.halal.text ? `<p lang="ar" dir="rtl">${esc(it.halal.text)}</p>` : ''}</div>` : ''}
      ${replyBlock(it.key)}
      <dl class="marca-schedule-form">${row(t('شو بيعملوا', 'What they make'), it.what)}${row(t('شو تشوف عندهم', 'What to look at'), it.see)}${row(t('اسأل كمان', 'Also ask'), it.ask)}${row(t('قارنهم مع', 'Compare with'), it.compare)}${row(t('وين تلاقيهم', 'Where to find them'), it.where)}</dl>
      <div class="marca-schedule-actions">${known ? action('detail', t('سجّل الزيارة', 'Log the visit') + icon('arrow'), it.companyId, 'marca-text-button') : ''}${it.catalogueURL ? link(it.catalogueURL, t('صفحة الكتالوج', 'Catalogue page'), 'marca-text-button') : ''}</div>
    </article>`;
  }
  function scheduleSection() {
    if (!schedule || !schedule.groups.length) return '';
    const total = schedule.groups.reduce((n, g) => n + g.items.length, 0);
    return `<section class="marca-schedule" id="fb-marca-schedule" aria-labelledby="fb-marca-schedule-title">
      <div class="marca-schedule-heading"><span class="marca-kicker">VISIT SCHEDULE · RANKED FOR ALMOND</span><h2 id="fb-marca-schedule-title" lang="ar">${esc(schedule.title)}</h2><p><span lang="ar">${esc(schedule.order)}</span> · ${t(`${total} شركة`, `${total} companies`)}${schedule.updated ? ` · ${t('آخر تحديث', 'Updated')} <bdi>${esc(schedule.updated)}</bdi>` : ''}</p></div>
      ${schedule.days.length ? `<ul class="marca-schedule-days" lang="ar" dir="rtl">${schedule.days.map(d => `<li><b>${esc(d.label)}:</b> ${esc(d.text)}</li>`).join('')}</ul>` : ''}
      ${schedule.halalNote ? `<p class="marca-schedule-intro marca-halal-note" lang="ar" dir="rtl">${esc(schedule.halalNote)}</p>` : ''}
      ${schedule.questions.length ? `<details class="marca-question-checklist"><summary>${icon('book')}${t('أسئلة لكل شركة', 'Questions for every company')}</summary><ol lang="ar" dir="rtl">${schedule.questions.map(q => `<li>${esc(q)}</li>`).join('')}</ol></details>` : ''}
      <div class="marca-schedule-groups">${schedule.groups.map((g, i) => `<details class="marca-schedule-group" data-marca-schedule-group="${esc(g.id)}"${i === 0 ? ' open' : ''}><summary><span class="marca-schedule-title" lang="ar">${esc(g.title)}</span>${g.day ? `<small>${g.day === '2027-01-13' ? t('يوم 13', 'Day 13') : t('يوم 14', 'Day 14')}</small>` : ''}<b>${g.items.length}</b></summary>${g.intro ? `<p class="marca-schedule-intro" lang="ar" dir="rtl">${esc(g.intro)}</p>` : ''}${g.items.length ? `<div class="marca-schedule-list">${g.items.map(scheduleItem).join('')}</div>` : ''}</details>`).join('')}</div>
      ${schedule.notes.length ? `<ul class="marca-schedule-notes" lang="ar" dir="rtl">${schedule.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
      ${schedule.docURL ? `<div class="marca-schedule-doc">${link(schedule.docURL, t('النسخة اللي بتتحدث كل يوم', 'The daily-updated copy'), 'marca-text-button')}</div>` : ''}
    </section>`;
  }
  function counts() {
    const all = companies();
    return { all: all.length, selected: all.filter(c => c.curated).length, saved: all.filter(c => records[c.id]?.saved).length, visited: all.filter(c => records[c.id]?.status === 'visited').length, followup: all.filter(c => records[c.id]?.status === 'followup').length };
  }
  function catalogueBadge(c) {
    const status = c.catalogue?.status, verified = status === 'verified', announced = status === 'announced';
    const label = verified ? t('مطابق للكتالوج الحالي', 'Current catalogue match') : announced ? t('إعلان رسمي عن المشاركة', 'Official participation announcement') : t('ورد في الملف المرفق', 'Reported in supplied list');
    return `<span class="marca-evidence ${verified ? 'is-verified' : announced ? 'is-announced' : ''}">${icon(verified ? 'check' : announced ? 'calendar' : 'book')}${label}</span>`;
  }
  function location(c) {
    const planned = !c.catalogue?.hall && !c.catalogue?.stand && schedule ? schedule.groups.flatMap(g => g.items).find(i => i.companyId === c.id) : null;
    const hall = planned ? planned.hall : c.catalogue?.hall, stand = planned ? planned.stand : c.catalogue?.stand;
    return [hall ? t('قاعة ', 'Hall ') + String(hall) : '', stand ? t('جناح ', 'Stand ') + String(stand) : ''].filter(Boolean).join(' · ');
  }
  function categoryName(id) { return text((data?.categories || []).find(c => c.id === id)?.label) || id; }
  function categoryChips(c, maximum = 3) { return (c.categories || []).slice(0, maximum).map(id => `<span class="marca-category">${esc(categoryName(id))}</span>`).join(''); }
  function card(c) {
    const r = record(c.id), p = ['A', 'B', 'C'].includes(c.priority) ? c.priority : 'C';
    const where = location(c);
    return `<article class="marca-card" data-marca-company="${esc(c.id)}">
      <div class="marca-card-top"><span class="marca-priority priority-${p}"><b>${p}</b>${priorityName(p)}</span><button type="button" class="marca-save ${r.saved ? 'is-saved' : ''}" data-marca-action="save" data-marca-id="${esc(c.id)}" aria-pressed="${r.saved}" aria-label="${esc(t(r.saved ? 'أزل من المحفوظات: ' : 'احفظ الشركة: ', r.saved ? 'Unsave company: ' : 'Save company: ') + c.name)}">${icon('heart')}</button></div>
      <div class="marca-business-labels">${(c.businesses || []).map(id => `<span>${esc(businessName(id))}</span>`).join('') || `<span>${t('مرجع تجاري', 'Business reference')}</span>`}${c.buildingFit === 'direct' ? `<span class="marca-building-direct">${t('عدد وصحي · مباشر', 'Tools & plumbing · direct')}</span>` : c.buildingFit === 'adjacent' ? `<span>${t('تشغيل وصيانة · مجال مجاور', 'Operations & care · adjacent')}</span>` : ''}</div>
      <h3><bdi>${esc(c.name)}</bdi></h3>
      <div class="marca-categories">${categoryChips(c)}</div><p class="marca-fit">${esc(text(c.fit))}</p>
      <div class="marca-card-evidence">${catalogueBadge(c)}${where ? `<span class="marca-location">${icon('pin')}<bdi>${esc(where)}</bdi></span>` : ''}</div>
      <div class="marca-card-bottom"><span class="marca-record-status status-${r.status}">${r.status !== 'new' ? icon('check') : ''}${statusName(r.status)}${r.day ? ` <small>· ${r.day.slice(-2)} ${t('يناير', 'Jan')}</small>` : ''}</span>${action('detail', t('ملف الزيارة', 'Visit brief') + icon('arrow'), c.id, 'marca-text-button')}</div>
    </article>`;
  }
  function select(name, label, choices) { return `<label class="marca-field"><span>${label}</span><select data-marca-filter="${name}" aria-label="${label}">${choices.map(([value, title]) => `<option value="${esc(value)}"${filters[name] === value ? ' selected' : ''}>${esc(title)}</option>`).join('')}</select></label>`; }
  function render() {
    const host = $('s-discount'); if (!host || !core) return;
    if (!data) {
      host.innerHTML = `<div class="fb-marca"><div class="marca-loading"><span class="marca-kicker">MARCA 2027</span><h1>${t('دليل فرصك في المعرض', 'Your exhibition opportunity guide')}</h1><p role="status">${loadError ? t('تعذّر تحميل دليل الشركات. تحقق من الاتصال وحاول مجدداً.', 'The company guide could not load. Check your connection and retry.') : t('نجهّز الشركات وخطة الزيارات…', 'Preparing companies and visit plans…')}</p>${loadError ? action('retry', t('حاول مرة ثانية', 'Try again'), '', 'marca-primary') : '<div class="marca-loader" aria-hidden="true"></div>'}</div></div>`;
      if (!loading && !loadError) load();
      return;
    }
    const n = counts();
    host.innerHTML = `<div class="fb-marca">
      <div class="marca-hero"><div class="marca-hero-copy"><span class="marca-kicker">BOLOGNA · 13—14 JANUARY 2027</span><h1><span>MARCA 2027</span>${t('فرص نرجع فيها', 'Bring good opportunities home')}</h1><p>${t('شركات تستحق وقتك، أسئلة تفتح الحوار، ومكان لكل ملاحظة قبل ما نرجع للأردن.', 'Companies worth your time, questions that start a conversation, and a place for every note before heading home.')}</p><div class="marca-hero-actions">${link(data.catalogueURL || CATALOGUE, t('الكتالوج الرسمي', 'Official catalogue'), 'marca-hero-link')}${schedule ? action('schedule', t('جدول زيارة المعرض', 'Visit schedule') + icon('arrow'), '', 'marca-hero-link') : ''}${action('suppliers', t('أدوات الموردين', 'Supplier tools') + icon('arrow'), '', 'marca-hero-link secondary')}</div></div><div class="marca-pass" aria-hidden="true"><div class="marca-pass-top"><span>FAM-BAM</span><span>BOLOGNA</span></div><div class="marca-pass-mark">M<span>27</span></div><div class="marca-pass-line"></div><p>ALMOND · EVORA<br>BUILDING & TRADE</p><div class="marca-pass-bottom"><span>13 / 14</span><span>JANUARY</span></div></div></div>
      <div class="marca-summary"><div><b>${n.all}</b><span>${t('شركة من ملفك', 'companies from your file')}</span></div><div><b>${n.selected}</b><span>${t('أولوية زيارة مدروسة', 'curated visit candidates')}</span></div><div><b id="fb-marca-saved-count">${n.saved}</b><span>${t('شركة حفظتها', 'companies you saved')}</span></div></div>
      <p class="marca-origin">${esc(text(data.sourceNote))}</p>
      <div id="fb-marca-storage-error" class="marca-error" role="alert"${storageError ? '' : ' hidden'}>${storageError ? esc(errorMessage()) : ''}</div>
      ${repliesSection()}
      ${scheduleSection()}
      <div class="marca-business-nav" role="group" aria-label="${t('اختر مجال عملك', 'Choose your business')}">${['all', 'almond', 'evora', 'building'].map(id => `<button type="button" data-marca-action="business" data-marca-value="${id}" aria-pressed="${filters.business === id}" class="${filters.business === id ? 'active' : ''}">${icon(id === 'building' ? 'home' : id === 'almond' ? 'coffee' : id === 'evora' ? 'leaf' : 'compass')}<span>${esc(businessName(id))}</span></button>`).join('')}</div>
      <div class="marca-directory" id="fb-marca-directory"><div class="marca-directory-heading"><div><span class="marca-kicker">YOUR NEXT CONVERSATION</span><h2>${t('مع مين نبدأ؟', 'Who do we start with?')}</h2></div><span class="marca-selection-note">${t('أولوية بحث وزيارة · الشروط التجارية تُناقش', 'Research & visit priorities · terms to discuss')}</span></div>
      <div class="marca-search"><label for="fb-marca-search" class="fb-sr-only">${t('ابحث عن شركة أو منتج', 'Search company or product')}</label>${icon('search')}<input id="fb-marca-search" type="search" value="${esc(filters.query)}" placeholder="${t('اسم شركة، زبدة، حشوات، تغليف…', 'Company, butter, fillings, packaging…')}" autocomplete="off"><button type="button" data-marca-action="clear-search" aria-label="${t('امسح البحث', 'Clear search')}">${icon('close')}</button></div>
      <div class="marca-scope-row" role="group" aria-label="${t('اعرض الشركات', 'Show companies')}">${[['selected',t('المختارة', 'Curated')],['all',t('كل القائمة', 'Full list')],['saved',t('محفوظاتي', 'Saved')],['visited',t('زرتها', 'Visited')],['followup',t('للمتابعة', 'Follow-up')]].map(([id,label]) => `<button type="button" data-marca-action="scope" data-marca-value="${id}" aria-pressed="${filters.scope === id}" class="${filters.scope === id ? 'active' : ''}">${label}<span data-marca-count="${id}">${n[id]}</span></button>`).join('')}</div>
      <div class="marca-filter-grid">${select('category',t('المجموعة', 'Category'),[['all',t('كل المجموعات', 'All categories')],...data.categories.map(c=>[c.id,text(c.label)])])}${select('priority',t('الأولوية', 'Priority'),[['all',t('كل الأولويات', 'All priorities')],['A',t('A · ابدأ بها', 'A · Start here')],['B',t('B · الزيارة التالية', 'B · Visit next')],['C',t('C · للاستكشاف', 'C · Explore')]])}${select('day',t('يوم زيارتي', 'My visit day'),[['all',t('اليومان / دون تخصيص', 'Both days / unassigned')],['2027-01-13',dayName('2027-01-13')],['2027-01-14',dayName('2027-01-14')]])}${select('sort',t('الترتيب', 'Sort by'),[['priority',t('الأولوية', 'Priority')],['name',t('اسم الشركة', 'Company name')],['hall',t('القاعة الموثقة', 'Documented hall')]])}</div>
      <div class="marca-results-line"><p id="fb-marca-result-count" aria-live="polite"></p>${action('reset',t('إعادة الفلاتر', 'Reset filters'),'','marca-text-button')}</div><div id="fb-marca-grid" class="marca-grid"></div><div id="fb-marca-pagination" class="marca-pagination"></div>
      <details class="marca-priority-help"><summary>${t('كيف أقرأ الأولوية والشارات؟', 'How do priorities and badges work?')}</summary><p>${t('A: ابدأ بالمحادثة، B: مرشح تالٍ، C: استكشاف. هذه أولوية بحث مبنية على الملاءمة، وليست تأكيداً للأسعار أو MOQ أو الحصرية أو قابلية التصدير. «مطابق للكتالوج» يخص إدراج الشركة، و«إعلان رسمي» يعني أن الشركة أعلنت المشاركة. الأسماء التي وردت في الملف فقط تحتاج تحققاً.', 'A: start a conversation; B: next candidate; C: explore. These research priorities reflect fit, not confirmed prices, MOQ, exclusivity or export eligibility. A catalogue match verifies the listing; an official announcement confirms the supplier’s participation statement. Names reported only in your supplied file need checking.')}</p></details></div>
      <div class="marca-visit-plan"><div class="marca-plan-heading"><span class="marca-kicker">TWO DAYS, GOOD CONVERSATIONS</span><h2>${t('يومين، وكل زيارة إلها هدف', 'Two days, a purpose for every visit')}</h2><p>${t('ترتيب مقترح للمشي والبحث، وليس مواعيد محجوزة.', 'Suggested visit themes, not booked appointments.')}</p></div><div class="marca-plan-days"><article><span class="marca-day-number">13<span>JAN</span></span><div><h3>${t('المصنّعين أولاً', 'Manufacturers first')}</h3><p>${t('ألبان وزبدة وكريمة، ثم الحشوات والشوكولاتة. ابدأ بالملاءمة المهنية، العبوات، والجهة التي تصنّع فعلياً.', 'Dairy, butter and cream, then fillings and chocolate. Start with professional fit, pack formats and who actually manufactures.')}</p>${action('day',t('اعرض برنامج يوم 13', 'Show my day 13'), '2027-01-13', 'marca-text-button')}</div></article><article><span class="marca-day-number">14<span>JAN</span></span><div><h3>${t('عينات وخطوات واضحة', 'Samples and clear next steps')}</h3><p>${t('ارجع لأفضل المرشحين للعينات، ثم التغليف وفرص البناء والتجارة. اخرج باسم مسؤول وخطوة متابعة متفق عليها.', 'Revisit strong candidates for samples, then packaging and building/trade opportunities. Leave with a contact and an agreed next step.')}</p>${action('day',t('اعرض برنامج يوم 14', 'Show my day 14'), '2027-01-14', 'marca-text-button')}</div></article></div></div>
      ${(data.cautions || []).length ? `<details class="marca-cautions"><summary>${icon('shield')}<span>${t('تفاصيل مهمة قبل الزيارة', 'Useful distinctions before visiting')}</span><b>${data.cautions.length}</b></summary><ul>${data.cautions.map(c=>`<li>${esc(text(c))}</li>`).join('')}</ul></details>` : ''}
      <details class="marca-question-checklist"><summary>${icon('book')}${t('أسئلة الموردين · قبل ما نغادر الجناح', 'Supplier checklist · before leaving the stand')}</summary><ol>${[
        [t('MOQ والخلط بين الأصناف والطبليات؟', 'MOQ and mixed-SKU/pallet options?')],
        [t('شروط الشحن للأردن وIncoterms والتكلفة؟', 'Shipping to Jordan, Incoterms and cost?')],
        [t('الصلاحية المتبقية عند الوصول أو الضمان وقطع الغيار؟', 'Shelf life remaining on arrival, or warranty and spare parts?')],
        [t('ملف المنتج والمواصفات ومتطلبات التسجيل الأردني؟', 'Product documents, specifications and Jordanian registration requirements?')],
        [t('ملصق عربي أو علامة خاصة على العبوة؟', 'Arabic labelling or private-label packaging?')],
        [t('شهادات الصنف: حلال ومكونات وحساسيات، أو مواصفات فنية حسب المنتج؟', 'SKU certificates: halal, ingredients/allergens or relevant technical standards?')],
        [t('العينات وطريقة إرسالها والمسؤول عنها؟', 'Samples, delivery method and responsible contact?')],
        [t('السعر حسب الكمية وطريقة الدفع والخطوة التالية؟', 'Volume pricing, payment terms and the next step?')]
      ].map(([q])=>`<li>${q}</li>`).join('')}</ol><p>${t('دوّن الإجابات داخل سجل كل شركة؛ أدوات الموردين القديمة ما زالت متاحة من الزر بالأعلى.', 'Keep answers in each company’s record; the previous supplier tools remain available from the button above.')}</p></details>
      <div class="marca-utility"><p>${icon('book')}${t('سجل الزيارات محفوظ على هذا الجهاز. احفظ تعديلاتك وخذ نسخة احتياطية قبل تغيير الجهاز.', 'Visit records stay on this device. Save edits and back up before changing devices.')}</p><div>${action('backup',t('نسخة احتياطية', 'Back up records'),'','marca-text-button')}${link(FAIR_MAP,t('طريق المعرض', 'Fair directions'),'marca-text-button')}</div></div>
    </div>`;
    results();
  }
  function results() {
    const grid = $('fb-marca-grid'); if (!grid || !data) return;
    const list = core.filterCompanies(companies(), filters, records), visible = list.slice(0, limit), n = counts();
    $('fb-marca-result-count').textContent = t(`${list.length} شركة · نعرض ${visible.length}`, `${list.length} companies · showing ${visible.length}`);
    grid.innerHTML = visible.length ? visible.map(card).join('') : `<div class="marca-empty">${icon('compass')}<h3>${t('خلّينا نوسّع الاختيار', 'Let’s broaden the search')}</h3><p>${filters.scope === 'selected' && !n.selected ? t('الملفات المختارة لم تصل بعد. تقدر تتصفح القائمة الأصلية كاملة.', 'Curated profiles are not available yet. You can browse the full supplied list.') : t('لا توجد شركات بهذه الفلاتر. جرّب مجموعة أخرى أو احفظ الشركات التي تريد زيارتها.', 'No companies match these filters. Try another category or save companies you want to visit.')}</p>${action('show-all',t('اعرض كل القائمة', 'Browse full list'),'','marca-primary')}</div>`;
    $('fb-marca-pagination').innerHTML = list.length > limit ? action('more', t(`اعرض ${Math.min(PAGE_SIZE,list.length-limit)} شركة أخرى`, `Show ${Math.min(PAGE_SIZE,list.length-limit)} more companies`) + icon('plus')) : visible.length ? `<span>${t('وصلت لنهاية النتائج', 'You have reached the end')}</span>` : '';
    if ($('fb-marca-saved-count')) $('fb-marca-saved-count').textContent = n.saved;
    document.querySelectorAll('[data-marca-count]').forEach(el => { el.textContent = n[el.dataset.marcaCount] || 0; });
    document.querySelectorAll('[data-marca-action="business"],[data-marca-action="scope"]').forEach(el => { const selected = filters[el.dataset.marcaAction] === el.dataset.marcaValue; el.classList.toggle('active',selected); el.setAttribute('aria-pressed',String(selected)); });
  }
  function details(id) {
    const c = companies().find(c => c.id === id); if (!c || !ctx.showDialog) return;
    const r = record(id), where = location(c), p = ['A','B','C'].includes(c.priority) ? c.priority : 'C';
    const questions = (Array.isArray(c.questions) ? c.questions : []).slice(0,3);
    const fallback = [
      {ar:'ما الأصناف المهنية والعبوات وMOQ المتاحة للتصدير للأردن؟',en:'Which professional SKUs, packs and MOQ are available for export to Jordan?'},
      {ar:'من جهة التصنيع، وهل لديكم موزع أو اتفاق حصري قائم في الأردن؟',en:'Who manufactures the products, and is there an existing distributor or exclusivity agreement in Jordan?'},
      {ar:'هل نستطيع أخذ عينة وورقة مواصفات، ومع من نتابع العرض بعد المعرض؟',en:'Can we obtain a sample and specification sheet, and who handles the quotation after the fair?'}
    ];
    while (questions.length < 3) questions.push(fallback[questions.length]);
    const cautions = Array.isArray(c.caution) ? c.caution : c.caution ? [c.caution] : Array.isArray(c.cautions) ? c.cautions : [];
    const sources = (c.sources || []).filter(s => core.safeURL(typeof s === 'string' ? s : s.url));
    const option = (value,label,current) => `<option value="${value}"${value===current?' selected':''}>${label}</option>`;
    ctx.showDialog(`<div class="fb-marca-detail"><div class="marca-detail-header"><span class="marca-kicker">YOUR VISIT BRIEF</span><div class="marca-detail-badges"><span class="marca-priority priority-${p}"><b>${p}</b>${priorityName(p)}</span>${catalogueBadge(c)}</div><h2><bdi>${esc(c.name)}</bdi></h2><div class="marca-categories">${categoryChips(c, Infinity)}</div>${where ? `<p class="marca-location">${icon('pin')}<bdi>${esc(where)}</bdi></p>` : `<p class="marca-muted">${t('القاعة والجناح غير مثبتين هنا؛ راجع الكتالوج قبل المشي.', 'Hall and stand are not established here; check the catalogue before walking over.')}</p>`}</div>
      <div class="marca-detail-body">${replyBlock(schedule?.groups.flatMap(g => g.items).find(i => i.companyId === id)?.key || id)}<div class="marca-brief-grid"><div><span class="marca-detail-label">${t('شو عندهم؟', 'What they offer')}</span><p>${esc(text(c.products))}</p></div><div><span class="marca-detail-label">${t('ليش يستحقوا وقتك؟', 'Why spend time here?')}</span><p>${esc(text(c.fit))}</p></div></div>
      ${cautions.length ? `<div class="marca-detail-caution">${icon('shield')}<div>${cautions.map(s=>`<p>${esc(text(s))}</p>`).join('')}</div></div>` : ''}
      <div class="marca-questions"><h3>${t('ثلاث أسئلة تفتح الحوار', 'Three questions to start the conversation')}</h3><ol>${questions.map(q=>`<li>${esc(text(q))}</li>`).join('')}</ol></div>
      <details id="fb-marca-sources" class="marca-source-panel"><summary>${t('المصادر وما تم التحقق منه', 'Sources and verification')}</summary><p>${t('مطابقة الكتالوج تعني إدراج الشركة، ولا تؤكد شروط التوريد أو شهادات كل صنف. أعد مراجعة الجناح قبل الزيارة.', 'Catalogue verification concerns the listing, not supply terms or every SKU’s certifications. Recheck the stand before visiting.')}</p><ul>${sources.map(s=>{const url=typeof s==='string'?s:s.url;const label=typeof s==='string'?url:text(s.label||s.title||s.name)||url;return `<li><a href="${esc(core.safeURL(url))}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>${s.checkedOn?` <small>${esc(s.checkedOn)}</small>`:''}</li>`;}).join('') || `<li>${t('هذا الاسم ورد في الملف المرفق؛ لا يوجد مصدر منتج مستقل مضاف بعد.', 'This name was reported in the supplied file; no independent product source has been added yet.')}</li>`}</ul>${link(c.catalogue?.url || data.catalogueURL || CATALOGUE,c.catalogue?.status==='announced'?t('راجع إعلان المشاركة', 'Check participation announcement'):t('راجع الكتالوج الحالي', 'Check current catalogue'),'marca-text-button')}</details>
      <form id="fb-marca-meeting" class="marca-meeting" data-marca-form data-marca-id="${esc(id)}"><div class="marca-meeting-heading"><div><span class="marca-kicker">MY NEXT STEP</span><h3>${t('سجل الزيارة والمتابعة', 'Visit & follow-up record')}</h3></div><label class="marca-check"><input type="checkbox" name="saved"${r.saved?' checked':''}><span>${t('ضمن محفوظاتي', 'Save company')}</span></label></div><p class="marca-muted">${t('اليوم المقترح لا يحجز موعداً. اضغط «احفظ» لتثبيت تعديلاتك على هذا الجهاز.', 'Assigning a day does not book a meeting. Press Save to keep your edits on this device.')}</p>
      <div class="marca-form-grid"><label class="marca-field"><span>${t('اليوم', 'Day')}</span><select name="day">${option('',dayName(''),r.day)}${option('2027-01-13',dayName('2027-01-13'),r.day)}${option('2027-01-14',dayName('2027-01-14'),r.day)}</select></label><label class="marca-field"><span>${t('الحالة', 'Status')}</span><select name="status">${['new','visited','followup'].map(s=>option(s,statusName(s),r.status)).join('')}</select></label></div>
      <label class="marca-field"><span>${t('المنتجات، الأسعار، وملاحظات الحوار', 'Products, prices and conversation notes')}</span><textarea name="notes" rows="4" maxlength="6000" dir="auto" placeholder="${t('العبوة، السعر المبدئي، MOQ، العينة المطلوبة…', 'Pack, indicative price, MOQ, requested sample…')}">${esc(r.notes)}</textarea></label><label class="marca-field"><span>${t('اسم المسؤول ووسيلة التواصل', 'Contact person & details')}</span><input name="contact" maxlength="500" dir="auto" value="${esc(r.contact)}" placeholder="${t('الاسم، البريد أو رقم التواصل', 'Name, email or phone')}"></label><label class="marca-field"><span>${t('الخطوة التالية', 'Next step')}</span><textarea name="next" rows="2" maxlength="1500" dir="auto" placeholder="${t('مثلاً: إرسال مواصفات العبوة وطلب عرض سعر', 'For example: send pack specifications and request a quote')}">${esc(r.next)}</textarea></label><div class="marca-form-footer"><button type="submit" class="marca-button marca-primary">${icon('check')}${t('احفظ سجل الزيارة', 'Save visit record')}</button><span class="marca-form-status" role="status">${t('لا تُحفظ التعديلات حتى تضغط حفظ.', 'Edits are kept only when you press Save.')}</span></div></form></div></div>`, c.name);
  }
  function saveRecord(form) {
    const id = form.dataset.marcaId; if (!core.validId(id) || !form.reportValidity()) return;
    const f = form.elements, next = core.safeRecords(records);
    next[id] = core.record({ saved:f.saved.checked, day:f.day.value, status:f.status.value, notes:f.notes.value, contact:f.contact.value, next:f.next.value, updatedAt:Math.max(Date.now(),record(id).updatedAt+1) });
    const status = form.querySelector('.marca-form-status');
    if (!persist(next)) { status.textContent = errorMessage(); status.setAttribute('role','alert'); return; }
    form.dataset.dirty = 'false'; status.setAttribute('role','status'); status.textContent = t('تم الحفظ على هذا الجهاز.', 'Saved on this device.');
    if (active()) results(); notify(t('انحفظ سجل الزيارة', 'Visit record saved'));
  }
  function click(event) {
    const el = event.target.closest('[data-marca-action]'); if (!el) return;
    const a = el.dataset.marcaAction, id = el.dataset.marcaId;
    if (a === 'detail') return details(id);
    if (a === 'save') {
      if (!companies().some(c=>c.id===id)) return;
      const next = core.safeRecords(records), current = record(id); next[id] = { ...current, saved:!current.saved, updatedAt:Math.max(Date.now(),current.updatedAt+1) };
      if (persist(next)) { results(); notify(t(next[id].saved?'انضافت لمحفوظات المعرض':'انشالت من محفوظات المعرض',next[id].saved?'Company saved':'Company removed from saved')); }
      else notify(errorMessage());
      return;
    }
    if (a === 'retry') { loadError=false;load(true);render();return; }
    if (a === 'business' || a === 'scope') { filters[a]=el.dataset.marcaValue;limit=PAGE_SIZE;results();return; }
    if (a === 'more') { limit+=PAGE_SIZE;results();return; }
    if (a === 'clear-search') { filters.query='';$('fb-marca-search').value='';limit=PAGE_SIZE;results();$('fb-marca-search').focus();return; }
    if (a === 'reset' || a === 'show-all') { filters=defaults();if(a==='show-all')filters.scope='all';limit=PAGE_SIZE;render();return; }
    if (a === 'day') { filters={...defaults(),scope:'all',day:id};limit=PAGE_SIZE;render();$('fb-marca-directory')?.scrollIntoView({behavior:'auto',block:'start'});return; }
    if (a === 'schedule') { $('fb-marca-schedule')?.scrollIntoView({behavior:'auto',block:'start'}); return; }
    if (a === 'replies-clear') return clearReplies();
    if (a === 'suppliers' && ctx.go) ctx.go('sup');
    if (a === 'backup' && ctx.go) ctx.go('backup');
  }
  function exportData() { return { version:1, records:core.safeRecords(records) }; }
  function importData(value) {
    if (!core) throw new Error('MARCA is not initialized');
    if (!value || value.version !== 1 || !value.records || typeof value.records !== 'object' || Array.isArray(value.records)) throw new Error(t('نسخة بيانات المعرض غير متوافقة.', 'Unsupported exhibition backup.'));
    const clean=core.safeRecords(value.records),next=core.mergeRecords(records,value.records);
    if (!persist(next)) throw new Error(errorMessage());
    if (active()) render();
    return { records:Object.keys(clean).length, total:Object.keys(next).length };
  }
  function init(context) {
    ctx=context;core=window.FamBamMarcaCore;
    if (!core) return Promise.reject(new Error('MARCA core is missing'));
    if (!initialized) {
      initialized=true;read();readReplies();document.addEventListener('click',click);
      document.addEventListener('input',event=>{
        if(event.target.id==='fb-marca-search'){filters.query=event.target.value;limit=PAGE_SIZE;results();}
        const form=event.target.closest('[data-marca-form]');if(form){form.dataset.dirty='true';const status=form.querySelector('.marca-form-status');status.setAttribute('role','status');status.textContent=t('تعديلات غير محفوظة — اضغط حفظ.', 'Unsaved edits — press Save.');}
      });
      document.addEventListener('change',event=>{
        if(event.target.matches('[data-marca-replies-file]')){const file=event.target.files&&event.target.files[0];if(file)openReplies(file);return;}
        const key=event.target.dataset.marcaFilter;
        if(key&&['category','priority','day','sort'].includes(key)){filters[key]=event.target.value;limit=PAGE_SIZE;results();}
        const form=event.target.closest('[data-marca-form]');if(form){form.dataset.dirty='true';form.querySelector('.marca-form-status').textContent=t('تعديلات غير محفوظة — اضغط حفظ.', 'Unsaved edits — press Save.');}
      });
      document.addEventListener('submit',event=>{if(event.target.matches('[data-marca-form]')){event.preventDefault();saveRecord(event.target);}});
    }
    loadSchedule();
    return load();
  }
  window.FamBamMarca={init,render,exportData,importData};
})();
