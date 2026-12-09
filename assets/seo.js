/* Allura Events — runtime SEO tags.
   Runs after app.js has rendered the page, so document.title and the <h1> are final.
   Keeps description, canonical, Open Graph / Twitter and robots in step with the dynamic page,
   and adds JSON-LD (WebSite + Organization on the home page, BreadcrumbList elsewhere). */
(function(){
function run(){
const SITE = 'https://apple2737717.github.io/allura-events-app';   // production URL (GitHub Pages project site) — change here and in sitemap.xml / robots.txt
const NAME = 'Allura Events';
const LOGO = SITE + '/assets/brand/allura-events-logo.png';
const IMG  = SITE + '/assets/media/hero-street.webp';

const page = document.body.dataset.page;
const qs = new URLSearchParams(location.search);
const file = location.pathname.split('/').pop() || 'index.html';

/* pages that are personal, transactional or endless search permutations: keep out of the index */
const NOINDEX = ['account','alerts','create','recommended','search','compare'];
/* query params that change the page's content (everything else — utm, view, filters — is dropped from the canonical) */
const KEEP = {city:['c'], category:['c','cat'], event:['id'], info:['p'], tradeshows:[]};

const clean = s => String(s||'').replace(/\s+/g,' ').trim();
const cut = (s,n=158) => (s=clean(s)).length<=n ? s : s.slice(0,n-1).replace(/\s+\S*$/,'')+'…';

function meta(attr, key, val){
  if(!val) return;
  let m = document.head.querySelector(`meta[${attr}="${key}"]`);
  if(!m){ m=document.createElement('meta'); m.setAttribute(attr,key); document.head.appendChild(m); }
  m.setAttribute('content', val);
}
function link(rel, href){
  let l = document.head.querySelector(`link[rel="${rel}"]`);
  if(!l){ l=document.createElement('link'); l.rel=rel; document.head.appendChild(l); }
  l.href = href;
}
function ld(obj){
  const s=document.createElement('script'); s.type='application/ld+json'; s.textContent=JSON.stringify(obj);
  document.head.appendChild(s);
}

/* canonical URL */
const keep = KEEP[page] || [];
const p = new URLSearchParams(); keep.forEach(k=>qs.get(k)&&p.set(k,qs.get(k)));
const path = file==='index.html' ? '/' : '/'+file;
const canonical = SITE + path + (p.toString()?'?'+p:'');

/* description: static one from the HTML, refined for data-driven pages */
const h1 = clean(document.querySelector('#app h1')?.textContent);
let desc = document.head.querySelector('meta[name="description"]')?.content || '';
const AE = window.AE || {};
if(page==='city' || page==='category'){
  const city = (AE.CITIES||[]).find(c=>c.slug===qs.get('c'));
  const where = city ? (city.country?`${city.name}, ${city.country}`:city.name) : '';
  if(h1 && page==='city') desc = `${h1}: concerts, festivals, parties, workshops and things to do${where?` in ${where}`:''}. Browse dates, venues and tickets on ${NAME}.`;
  if(h1 && page==='category') desc = `${h1}: the best upcoming events${where?` in ${where}`:''}, with dates, venues and tickets. Save favourites and get reminders on ${NAME}.`;
}else if(page==='event'){
  const e = (AE.EVENTS||[]).find(x=>x.id===qs.get('id'));
  if(e){
    const when = new Date(e.date).toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric',year:'numeric'});
    desc = `${e.title} at ${e.venue}, ${e.cityName} on ${when} at ${e.time}. ${e.price?'Get tickets':'Free entry'} and event details on ${NAME}.`;
  }
}else if(page==='info' && h1){
  desc = `${h1}. ${desc}`;
}
desc = cut(desc);

/* event titles: keep under ~60 chars so search results don't truncate them */
if(page==='event'){
  const e=(AE.EVENTS||[]).find(x=>x.id===qs.get('id'));
  if(e){ const t1=`${e.title} in ${e.cityName} | ${NAME}`; document.title = t1.length<=60 ? t1 : `${e.title} | ${NAME}`; }
}
const title = clean(document.title);
meta('name','description',desc);
link('canonical',canonical);
meta('name','robots', NOINDEX.includes(page) ? 'noindex, follow' : 'index, follow, max-image-preview:large');
meta('property','og:title',title);
meta('property','og:description',desc);
meta('property','og:url',canonical);
meta('name','twitter:title',title);
meta('name','twitter:description',desc);
meta('property','og:image:width','2500');
meta('property','og:image:height','1667');
meta('property','og:image:alt',NAME+' – events, festivals and trade shows near you');
meta('name','twitter:image:alt',NAME+' – events, festivals and trade shows near you');

/* schema.org Event for a demo event */
function eventLd(e, url){
  const off={'@type':'Offer',url,price:String(e.price||0),priceCurrency:e.currency||'USD',availability:'https://schema.org/InStock'};
  return {'@type':'Event',name:e.title,url,startDate:e.date,eventStatus:'https://schema.org/EventScheduled',
    eventAttendanceMode:'https://schema.org/OfflineEventAttendanceMode',image:[IMG],
    description:`${e.title} at ${e.venue}, ${e.cityName}.`,
    location:{'@type':'Place',name:e.venue,address:{'@type':'PostalAddress',streetAddress:e.address||e.venue,addressLocality:e.cityName,addressCountry:e.country}},
    organizer:{'@type':'Organization',name:e.host||NAME,url:SITE+'/'},offers:off};
}
/* schema.org Event for a trade show from data/tradeshows.json */
function showLd(t){
  const url=SITE+'/tradeshows.html?id='+t.id;
  const o={'@type':'Event',name:t.name,url,startDate:t.start,eventStatus:'https://schema.org/EventScheduled',
    eventAttendanceMode:'https://schema.org/OfflineEventAttendanceMode',image:[IMG],
    location:{'@type':'Place',name:t.venue||t.city||'TBA',address:{'@type':'PostalAddress',addressLocality:t.city||undefined,addressCountry:t.country||undefined}}};
  if(t.end) o.endDate=t.end;
  if(t.organizer) o.organizer={'@type':'Organization',name:t.organizer,url:t.website||undefined};
  return o;
}

/* structured data */
if(page==='home'){
  ld({'@context':'https://schema.org','@graph':[
    {'@type':'Organization','@id':SITE+'/#org',name:NAME,url:SITE+'/',logo:LOGO},
    {'@type':'WebSite','@id':SITE+'/#website',name:NAME,url:SITE+'/',publisher:{'@id':SITE+'/#org'},
     potentialAction:{'@type':'SearchAction',target:{'@type':'EntryPoint',urlTemplate:SITE+'/search.html?q={search_term_string}'},'query-input':'required name=search_term_string'}}
  ]});
}else if(!NOINDEX.includes(page)){
  const crumbs=[{name:'Home',url:SITE+'/'}];
  const city=(AE.CITIES||[]).find(c=>c.slug===qs.get('c'));
  if((page==='category') && city) crumbs.push({name:city.name,url:SITE+'/city.html?c='+city.slug});
  if(page==='event'){
    const e=(AE.EVENTS||[]).find(x=>x.id===qs.get('id'));
    if(e) crumbs.push({name:e.cityName,url:SITE+'/city.html?c='+e.city});
  }
  crumbs.push({name:h1||title.replace(/\s*\|\s*Allura Events$/,''),url:canonical});
  ld({'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:crumbs.map((c,i)=>({'@type':'ListItem',position:i+1,name:c.name,item:c.url}))});

  /* rich-result data for the page's main content */
  const live=e=>new Date(e.date)>=new Date(Date.now()-864e5);
  if(page==='event'){
    const e=(AE.EVENTS||[]).find(x=>x.id===qs.get('id'));
    if(e) ld({'@context':'https://schema.org',...eventLd(e,canonical)});
  }else if(page==='city' || page==='category'){
    const c=qs.get('c'), cat=qs.get('cat');
    const list=(AE.EVENTS||[]).filter(e=>live(e)&&(!c||e.city===c)&&(page!=='category'||!cat||e.cat===cat||(AE.matchCat&&AE.matchCat(e,cat)))).slice(0,20);
    if(list.length) ld({'@context':'https://schema.org','@type':'ItemList',name:h1||title,itemListElement:list.map((e,i)=>({'@type':'ListItem',position:i+1,url:SITE+'/event.html?id='+e.id}))});
  }else if(page==='tradeshows' && window.AEUI && window.AEUI.loadTradeshows){
    window.AEUI.loadTradeshows().then(d=>{
      const today=new Date().toISOString().slice(0,10);
      const list=d.events.filter(t=>!t.past&&t.start&&t.precision!=='month'&&t.start>=today).sort((a,b)=>a.start<b.start?-1:1).slice(0,20);
      if(list.length) ld({'@context':'https://schema.org','@type':'ItemList',name:'Upcoming trade shows and expos',
        itemListElement:list.map((t,i)=>({'@type':'ListItem',position:i+1,item:showLd(t)}))});
    }).catch(()=>{});
  }
}
}
/* app.js renders on DOMContentLoaded; registering after it means we run once the page is built */
document.readyState==='loading'?document.addEventListener('DOMContentLoaded',run):run();
})();
