/* Real events from allevents.in and luma.com, collected weekly by tradeshow-scanner (sources "allevents-all"
   and "luma-all"). Loads data/events/city/{slug}.json and data/events-luma/city/{slug}.json for the current city (AE_READY
   resolves when they are in) and exposes them as AE.LIVE[slug] in the same shape as the demo events.
   Ended events are already removed by the scanner; isLive() in app.js hides anything that ends in between. */
(function () {
  const AE = window.AE = window.AE || {};
  AE.LIVE = AE.LIVE || {};
  const qs = new URLSearchParams(location.search);
  let slug = qs.get('c');
  if (!slug) { try { slug = JSON.parse(localStorage.getItem('ae_city') || 'null'); } catch (e) {} }
  slug = String(slug || 'new-york').toLowerCase();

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

  AE.loadLiveCity = function (s) {
    if (AE.LIVE[s]) return Promise.resolve(AE.LIVE[s]);
    // one file per source; a city may have either, both or neither. The scanner already left out
    // Luma events that AllEvents also lists, so the two lists are simply merged in date order.
    // low priority: the hero (numbers, photo) comes first; these files are large (~600 KB for New York)
    const load = (dir, src) => fetch('data/' + dir + '/city/' + encodeURIComponent(s) + '.json', { cache: 'no-cache', priority: 'low' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d || !Array.isArray(d.events)) return [];
        const city = { slug: s, name: d.name, country: d.country };
        return d.events.filter((x) => x.st !== 'cancelled').map((x, i) => toEvent(x, i, city, src));
      })
      .catch(() => []);
    return Promise.all([load('events', 'ae'), load('events-luma', 'lu')])
      .then(([a, b]) => (AE.LIVE[s] = a.concat(b).sort((p, q) => (p.sort < q.sort ? -1 : p.sort > q.sort ? 1 : 0))));
  };
  // the page no longer waits for these: it renders at once and the home "What's on" fills in when they arrive (AE_READY)
  window.AE_READY = AE.loadLiveCity(slug);
})();
