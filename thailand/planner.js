/* Ali & Baraa's itinerary. Dates are Thai calendar days. Durations are visit estimates. */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const C = node ? require('./core.js') : root.ThaiCore;
  const cities = ['phuket', 'bangkok'];
  const sunday = 'sunday-walking-street-lard-yai';
  const countdown = 'nye-iconsiam-countdown';
  const nye = '2026-12-31';
  const similan = 'similan-islands';
  const label = (ar, en) => ({ ar, en });
  const realDate = value => C.isISO(value) && C.addDays(value, 0) === value;

  function validTrip(trip) {
    for (const city of cities) {
      const range = trip?.[city];
      if (!range || !realDate(range.start) || !realDate(range.end) ||
          range.start > range.end || C.diffDays(range.start, range.end) >= 60) return false;
    }
    return trip.phuket.end < trip.bangkok.start || trip.bangkok.end < trip.phuket.start;
  }

  // Only apply restrictions described by the guide. A pass is not a live opening check.
  function available(place, date) {
    if (!place || !realDate(date)) return false;
    const { id, tags = [] } = place, wd = C.weekday(date);
    if (Array.isArray(place.openDays) && !place.openDays.includes(wd)) return false;
    if (id === sunday || tags.includes('sunday')) return wd === 0;
    if (tags.includes('weekend-only')) return wd === 6 || wd === 0;
    if (tags.includes('closed-' + ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'][wd])) return false;
    if (id === 'roti-chaofa') return wd !== 1;
    if (id === 'chillva-market') return wd !== 0;
    if (id === 'phuket-fantasea') return [0,2,5].includes(wd);
    if (id === 'bangkok-art-culture-centre' && ['2026-12-31','2027-01-01'].includes(date)) return false;
    if (id === 'grand-palace-wat-phra-kaew') return date < '2026-12-12' || date > '2026-12-20';
    if (id === similan) return date >= '2026-10-15' && date <= '2027-05-15';
    if (id === countdown || id === 'nye-centralworld-countdown') return date === nye;
    return true;
  }

  // Keep each city's original day indices stable so personal edits follow the same activities.
  function days(settings, templates) {
    if (!validTrip(settings)) return [];
    const result = C.buildDays({ ...settings, order: cities }, templates);
    for (const day of result) {
      if (!day.template) continue;
      const { date, city, index } = day;
      const tpl = day.template = { ...day.template, items: day.template.items.filter(id => available({ id }, date)) };
      if (city === 'phuket') {
        if (index === 0) tpl.note = label('خذوا وقتكم على الشاطئ واختتموا اليوم بعشاء في كارون.', 'Allow time for the beach, then dinner in Karon.');
        if (index === 2) tpl.note = label('صلاة الظهر قرب البلدة القديمة. غطّوا الأكتاف والركب عند زيارة التمثال.', 'Plan Dhuhr near the Old Town. Cover shoulders and knees to visit Big Buddha.');
        if (index === 3) {
          tpl.title = label('يوم في خليج فانغ نغا', 'A day in Phang Nga Bay');
          tpl.note = label('اختاروا جولة بحرية أو اطلعوا قبل الفجر لإطلالة الشروق ثم وجبة على الماء.', 'Choose the boat tour or leave before dawn for sunrise followed by a meal on the water.');
        }
        if (index === 4) tpl.note = label('اتركوا وقتاً للانتقال من الشاطئ إلى السبا.', 'Allow time to get from the beach to the spa.');
        if (index === 5) {
          const inSeason = tpl.items.includes(similan);
          tpl.title = inSeason ? label('يوم بين الجزر', 'An island escape') : label('راتشا وكورال والتسوّق', 'Racha, Coral and shopping');
          tpl.note = inSeason
            ? label('سيميلان رحلة يوم كامل. إذا اخترتم راتشا، في وقت للتسوّق بعد العودة.', 'Similan takes a full day. Racha leaves time for shopping after the tour.')
            : label('تأكدوا من موعد العودة مع منظّم الرحلة قبل ترتيب المساء.', 'Confirm the return time with your tour operator before planning the evening.');
        }
        if (index === 6 && !tpl.items.includes(sunday)) {
          tpl.title = label('بانغ تاو وسنترال فوكيت', 'Bang Tao and Central Phuket');
          tpl.note = label('صباح على الشاطئ وتسوّق بعد الظهر.', 'A morning at the beach and shopping in the afternoon.');
        }
      } else if (index === 1) {
        const palace = tpl.items.includes('grand-palace-wat-phra-kaew');
        tpl.note = palace
          ? label('ابدأوا بالقصر الكبير الساعة 8:30 وتحققوا من الدوام قبل الذهاب. غطّوا الأكتاف والركب.', 'Start at the Grand Palace at 08:30 and check opening hours before leaving. Cover shoulders and knees.')
          : label('ابدأوا بوات فو واتركوا وقتاً للنهر قبل الغروب.', 'Start at Wat Pho and allow time for the river before sunset.');
      } else if (index === 3 && !tpl.items.includes(countdown)) {
        tpl.title = label('بيت جيم تومسون والتسوّق على النهر', 'Jim Thompson House and riverside shopping');
        tpl.note = label('ابدأوا بزيارة البيت ثم براتونام واختتموا اليوم في آيكون سيام.', 'Start at the house, visit Pratunam and finish the day at ICONSIAM.');
      }
    }
    return result;
  }

  const option = (ar, en, ...ids) => ({ label: label(ar, en), ids });
  function groups(day) {
    if (!day.template) return [];
    if (day.city === 'phuket' && day.index === 3) return [{ key: 'bay', options: [
      option('جزيرة جيمس بوند', 'James Bond Island', 'james-bond-island-phang-nga-bay'),
      option('شروق ومطعم عائم', 'Sunrise & floating restaurant', 'samet-nangshe-viewpoint', 'bang-mud-floating-restaurant')
    ] }];
    if (day.city === 'phuket' && day.index === 5 && day.template.items.includes(similan)) return [{ key: 'islands', options: [
      option('راتشا وكورال ثم المول', 'Racha, Coral & mall', 'racha-coral-islands', 'jungceylon'),
      option('جزر سيميلان', 'Similan Islands', similan)
    ] }];
    if (day.city === 'bangkok' && day.index === 2) return [
      { key: 'outing', options: [
        option('السوق العائم والقطار', 'Floating & railway markets', 'damnoen-saduak-floating-market', 'maeklong-railway-market'),
        option('أيوتايا', 'Ayutthaya', 'ayutthaya-day-trip')
      ] },
      { key: 'evening', options: [
        option('السوق الليلي', 'Night market', 'jodd-fairs-ratchada'),
        option('عشاء على النهر', 'Dinner cruise', 'riverside-faraya-halal-cruise')
      ] }
    ];
    return [];
  }

  const read = (edits, key, date) => Array.isArray(edits?.[key]?.[date]) ? edits[key][date] : [];

  function selected(day, edits, group) {
    const choice = edits?.choices?.[day.date]?.[group.key];
    if (Number.isInteger(choice) && group.options[choice]) return choice;
    // Prior versions let travellers add a tour manually before choices existed.
    const hidden = read(edits, 'hidden', day.date), added = read(edits, 'added', day.date);
    for (let i = added.length - 1; i >= 0; i--) {
      const index = group.options.findIndex(op => op.ids.includes(added[i]));
      if (index >= 0 && !hidden.includes(added[i])) return index;
    }
    return 0;
  }

  function items(day, edits, byId) {
    const date = day.date;
    const skip = new Set(read(edits, 'hidden', date)), additions = read(edits, 'added', date);
    for (const group of groups(day)) {
      const choice = selected(day, edits, group);
      group.options.forEach((op, i) => { if (i !== choice) op.ids.forEach(id => skip.add(id)); });
    }
    const base = new Set((day.template?.items || []).filter(id => !skip.has(id)));
    const ids = new Set([...base, ...additions.filter(id => !skip.has(id))]);
    const ordered = new Set([...read(edits, 'order', date), ...ids]);
    return [...ordered].filter(id => ids.has(id) && byId[id]?.city === day.city)
      .map(id => ({ id, added: !base.has(id) }));
  }

  // Restrict rainy-day picks to indoor activities, shops and restaurants.
  function covered(place) {
    const tags = place.tags || [];
    return tags.includes('indoor') || tags.includes('mall') || tags.includes('rainy-day') ||
      place.category === 'wellness' || (place.category === 'halal_food' && !tags.includes('night-market'));
  }

  function suggest(places, { city, date, minutes = Infinity, rain = false, couples = false, exclude = [] }) {
    const skip = new Set(exclude);
    // Keep errands available to add manually without suggesting them as outings.
    const options = places.filter(p => p.city === city && !skip.has(p.id) && !p.tags?.includes('errand') && p.minutes > 0 &&
      p.minutes <= minutes && available(p, date) && (!rain || covered(p)) && (!couples || p.honeymoon));
    function score(p) {
      const special = p.id === sunday || p.id.startsWith('nye-');
      return (special ? 10 : 0) + (p.honeymoon ? 4 : 0) + (p.category === 'mosque' ? -1 : 0) +
        (Number.isFinite(minutes) ? p.minutes / minutes : 0);
    }
    options.sort((a, b) => score(b) - score(a));
    // Put different kinds of outings first instead of filling every slot with similar stops.
    const categories = new Set(), first = [], rest = [];
    for (const place of options) {
      (categories.has(place.category) ? rest : first).push(place);
      categories.add(place.category);
    }
    return first.concat(rest).slice(0, 6);
  }

  function remap(edits, oldDays, newDays) {
    const out = { added: {}, done: {}, hidden: {}, choices: {}, order: {} };
    for (const old of oldDays) {
      const sameCity = newDays.filter(d => d.city === old.city);
      const target = sameCity.find(d => d.index === old.index);
      if (target) {
        for (const key of Object.keys(out)) {
          const value = edits?.[key]?.[old.date];
          if (key === 'choices' && value) out.choices[target.date] = { ...value };
          else if (Array.isArray(value)) out[key][target.date] = [...value];
        }
      } else if (sameCity.length && edits?.added?.[old.date]?.length) {
        // If a stay shrinks, keep extra stops on its last day without carrying completion flags.
        const date = sameCity[sameCity.length - 1].date;
        out.added[date] = [...new Set([...(out.added[date] || []), ...edits.added[old.date]])];
      }
    }
    return out;
  }

  const api = { validTrip, days, groups, selected, items, available, covered, suggest, remap };
  if (node) module.exports = api;
  else root.ThaiPlan = api;
})(typeof self !== 'undefined' ? self : this);
