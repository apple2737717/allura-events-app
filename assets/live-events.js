/* Real events from allevents.in and luma.com, collected weekly by tradeshow-scanner (sources "allevents-all"
   and "luma-all"). Loads data/events/city/{slug}.json and data/events-luma/city/{slug}.json for the current city and
   exposes them as AE.LIVE[slug] in the same shape as the demo events. AE.loadLiveCity(slug) resolves when they are in.
   Ended events are already removed by the scanner; isLive() in app.js hides anything that ends in between. */
(function () {
  const AE = window.AE = window.AE || {};
  AE.LIVE = AE.LIVE || {};
  const qs = new URLSearchParams(location.search);
  // a city as it is written in addresses: the same as slugOf() in app.js, which looks the events up by it
  const slugOf = (s) => String(s || '').toLowerCase().replace(/ø/g, 'o').replace(/ł/g, 'l').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '');
  let slug = document.body && document.body.dataset.page === 'online' ? 'online' : slugOf(qs.get('c'));   // online.html lists the online events, whatever the visitor's city
  if (!slug) { try { slug = JSON.parse(localStorage.getItem('ae_city') || 'null'); } catch (e) {} }
  slug = String(slug || 'new-york');
  let picked = null;   // name and country of the city chosen in the city window (app.js saves it)
  try { picked = JSON.parse(localStorage.getItem('ae_cityInfo') || 'null'); } catch (e) {}

  // our city -> the name its event files use when that differs
  const FILE = { washington: 'washington-dc', cologne: 'koln', belgrade: 'beograd', bucharest: 'bucuresti', 'the-hague': 'den-haag', guangzhou: 'guang-zhou-shi', shenzhen: 'shen-zhen-shi',
    chengdu: 'cheng-du-shi', antwerp: 'antwerpen', ghent: 'gent', davos: 'davos-platz', alicante: 'alacant' };
  const CO = { 'Türkiye': 'Turkey', Czechia: 'Czech Republic', USA: 'United States', UK: 'United Kingdom' };
  const nameSlug = (n) => String(n || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

  const CAT_RULES = [
    ['business', /\b(expo|trade ?show|conference|summit|networking|business|startup|founder|investor|entrepreneur|b2b|webinar|career|job fair|marketing|leadership)\b/i],
    ['comedy', /\b(comedy|comedian|stand[- ]?up|improv|open mic)\b/i],
    ['parties', /\b(party|parties|nye|new year'?s eve|rooftop|club|dj|rave|brunch party|night ?out)\b/i],
    ['festivals', /\b(festival|fest|carnival|parade|fair)\b/i],
    ['food-drinks', /\b(food|drink|wine|beer|brew|cocktail|tasting|dinner|brunch|culinary|chef|whisk(e)?y)\b/i],
    ['dance', /\b(dance|salsa|bachata|ballet|tango|swing)\b/i],
    ['crafts', /\b(craft|workshop|pottery|painting|paint & sip|knit|art class|diy)\b/i],
    ['exhibitions', /\b(exhibition|exhibit|gallery|museum|art show)\b/i],
    ['performances', /\b(theat(er|re)|musical|broadway|opera|ballet|play|show|spectacular|symphony|orchestra)\b/i],
    ['concerts', /\b(concert|live|tour|tribute|band|jazz|gospel|choir|recital)\b/i],
  ];
  const PAL = AE.PALETTES || [['#6c63ff', '#b8b3ff', '#ffffff']];
  const fmt12 = (t) => { if (!t) return ''; let [h, m] = t.split(':').map(Number); const ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12; return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')} ${ap}`; };
  const day = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };

  // src: 'ae' = allevents.in (data/events/), 'lu' = luma.com (data/events-luma/, scanner source "luma-all")
  function toEvent(x, i, city, src) {
    const lu = src === 'lu';
    const cat = (CAT_RULES.find(([, re]) => re.test(x.n)) || [lu ? 'business' : 'music'])[0];
    return {
      id: (lu ? 'lu-' : 'ae-') + x.i, live: true, source: lu ? 'Luma' : 'AllEvents', sort: x.s + ' ' + (x.t || '99'), url: x.u, image: x.im,
      srcCity: city.slug, lat: x.la || null, lng: x.lo || null, // srcCity = which city file it came from (detail page reloads it)
      title: x.n, cat, city: x.on ? 'online' : city.slug, cityName: x.ci || city.name, country: x.co || city.country || '',
      venue: x.v || x.ci || '', address: [x.v, x.a, x.ci, x.re, x.co].filter(Boolean).join(', '),
      date: day(x.s), end: x.e ? day(x.e) : null, time: fmt12(x.t), status: x.st || 'scheduled',
      // Luma tells us the price: priced = we know it (free or paid); AllEvents listings don't, so they say "See tickets"
      priced: lu && x.f != null && (x.f === 1 || x.p != null), price: lu ? x.p || 0 : 0, currency: lu ? x.cu || '' : '',
      interested: 0, more: 0, host: (lu && x.h) || (lu ? 'Luma' : 'AllEvents'),
      pal: PAL[i % PAL.length], emo: ((AE.CATEGORIES || []).find((c) => c.slug === cat) || { emo: '🎉' }).emo,
    };
  }

  // a trade show's card on "What's on": local events go under their own heading, trade shows under Business
  const SHOW_CAT = { 'Concerts & Music': 'concerts', 'Parties & Nightlife': 'parties', Comedy: 'comedy', 'Theater & Dance': 'performances', Dancing: 'dance', 'Festivals & Fairs': 'festivals',
    'Holiday Events': 'festivals', 'Food & Drink Events': 'food-drinks', 'Art & Film': 'exhibitions', 'Classes & Workshops': 'crafts' };
  const showCat = (x) => { const cat = (x.ev && SHOW_CAT[String(x.in || '').split(', ')[0]]) || 'business'; return { cat, emo: ((AE.SCENE || []).find((c) => c.slug === cat) || { emo: '💼' }).emo }; };

  /* s: city slug; info {name,country} when known: files of a same-named city in another country are left out (Athens, Georgia
     is not Athens, Greece). A city with fewer than 8 events is filled up with its own next trade shows (data/cities/<slug>.json);
     AE.LIVE_TS[s] then says how many trade shows it has in all. */
  AE.LIVE_TS = AE.LIVE_TS || {};
  const loading = {};   // each city's files are fetched once, however often it is asked for
  AE.loadLiveCity = (s, info) => loading[s] || (loading[s] = loadCity(s, info));
  function loadCity(s, info) {
    const get = (path) => fetch(path, { cache: 'no-cache', priority: 'low' }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    // one file per source; a city may have either, both or neither. The scanner already left out
    // Luma events that AllEvents also lists, so the two lists are simply merged in date order.
    // low priority: the hero (numbers, photo) comes first; these files are large (~600 KB for New York)
    const load = (file, dir, src) => get('data/' + dir + '/city/' + encodeURIComponent(file) + '.json').then((d) => {
      if (!d || !Array.isArray(d.events)) return [];
      if (info && info.country && d.country && (CO[d.country] || d.country) !== info.country) return [];
      const city = { slug: s, name: d.name, country: d.country };
      return d.events.filter((x) => x.st !== 'cancelled').map((x, i) => toEvent(x, i, city, src));
    });
    const files = [...new Set([s, FILE[s], info && nameSlug(info.name)].filter(Boolean))];
    // online events come from Luma only
    return Promise.all(files.flatMap((f) => [s === 'online' ? [] : load(f, 'events', 'ae'), load(f, 'events-luma', 'lu')])).then((lists) => {
      const out = lists.flat(), now = new Date(); now.setHours(0, 0, 0, 0);
      const done = () => (AE.LIVE[s] = out.sort((p, q) => (p.sort < q.sort ? -1 : p.sort > q.sort ? 1 : 0)));
      if (s === 'online' || out.filter((e) => (e.end || e.date) >= now).length >= 8) return done();
      return get('data/cities/' + encodeURIComponent(s) + '.json').then((d) => {
        if (d && Array.isArray(d.events)) {
          const have = new Set(out.map((e) => nameSlug(e.title)));
          const shows = d.events.filter((x) => x.st !== 'cancelled' && !have.has(nameSlug(x.n))).map((x, i) => ({
            ...toEvent({ ...x, u: '', ci: d.name, co: d.country }, i, { slug: s, name: d.name, country: d.country }, 'ae'),
            id: 'ts-' + x.i, ts: true, source: '', host: x.o || '', ...showCat(x) }));
          out.push(...shows);
          AE.LIVE_TS[s] = { n: d.n, shown: shows.length };
        }
        return done();
      });
    });
  }
  // started right away, but the page doesn't wait for it: it renders at once and fills in the events when they arrive
  AE.loadLiveCity(slug, picked && picked.slug === slug ? picked : null);
})();
