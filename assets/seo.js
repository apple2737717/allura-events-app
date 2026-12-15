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
const NOINDEX = ['calendar','account','alerts','create','recommended','search','compare'];
/* query params that change the page's content (everything else — utm, view, filters — is dropped from the canonical) */
const KEEP = {event:['id'], info:['p'], tradeshows:[]};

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
if(page==='event'){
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
const gone = page==='event' && document.querySelector('#app .gone');   // an event that isn't listed any more
meta('name','robots', NOINDEX.includes(page) || gone ? 'noindex, follow' : 'index, follow, max-image-preview:large');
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
  // local date and time, as on the page ("2026-12-18T19:00"): the date alone in UTC can be a day off
  const d=new Date(e.date), [,h,m,ap]=String(e.time||'').match(/^(\d+):(\d\d) ?(AM|PM)/i)||[], two=n=>String(n).padStart(2,'0');
  const start=`${d.getFullYear()}-${two(d.getMonth()+1)}-${two(d.getDate())}`+(h?`T${two(h%12+(/pm/i.test(ap)?12:0))}:${m}`:'');
  return {'@type':'Event',name:e.title,url,startDate:start,eventStatus:'https://schema.org/EventScheduled',
    eventAttendanceMode:'https://schema.org/OfflineEventAttendanceMode',image:[IMG],
    description:`${e.title} at ${e.venue}, ${e.cityName}.`,
    location:{'@type':'Place',name:e.venue,address:{'@type':'PostalAddress',streetAddress:e.address||e.venue,addressLocality:e.cityName,addressCountry:e.country}},
    organizer:{'@type':'Organization',name:e.host||NAME,url:SITE+'/'},offers:off};
}
/* schema.org Event for a trade show from data/tradeshows.json */
function showLd(t){
  const url=SITE+'/event.html?id=ts-'+t.id;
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
  /* the home page also carries the city page: its event list and FAQ */
  const evUrls=[...new Set([...document.querySelectorAll('#sceneGrid a[href*="event.html?id="]')].map(a=>a.getAttribute('href')))].slice(0,20);
  if(evUrls.length) ld({'@context':'https://schema.org','@type':'ItemList',name:clean(document.querySelector('#whatsOn')?.firstChild?.textContent)||'Events',
    itemListElement:evUrls.map((u,i)=>({'@type':'ListItem',position:i+1,url:SITE+'/'+u.replace(/^\.?\//,'')}))});
  const faqs=[...document.querySelectorAll('#app .faq details')].map(d=>[clean(d.querySelector('summary')?.textContent),clean(d.querySelector('p')?.textContent)]).filter(f=>f[0]&&f[1]);
  if(faqs.length) ld({'@context':'https://schema.org','@type':'FAQPage',mainEntity:faqs.map(f=>({'@type':'Question',name:f[0],acceptedAnswer:{'@type':'Answer',text:f[1]}}))});
}else if(!NOINDEX.includes(page)){
  /* city and category pages are gone, so every crumb trail is Home > this page. A trade show's page adds its own (tradeshows.js) */
  const crumbs=[{name:'Home',url:SITE+'/'}];
  crumbs.push({name:h1||title.replace(/\s*\|\s*Allura Events$/,''),url:canonical});
  if(!/^ts-\d+$/.test(qs.get('id')||'')) ld({'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:crumbs.map((c,i)=>({'@type':'ListItem',position:i+1,name:c.name,item:c.url}))});

  /* rich-result data for the page's main content */
  const live=e=>new Date(e.date)>=new Date(Date.now()-864e5);
  if(page==='event'){
    const e=(AE.EVENTS||[]).find(x=>x.id===qs.get('id'));
    if(e) ld({'@context':'https://schema.org',...eventLd(e,canonical)});
  }else if(page==='tradeshows' && window.AEUI && window.AEUI.tsFirst){
    /* 20 coming trade shows, from the small file the page itself is drawn from (not the 4 MB list) */
    window.AEUI.tsFirst().then(f=>{
      const d=new Date(), today=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
      const list=f?(f.soon||f.events).filter(x=>x.s&&x.p!=='m'&&x.s>=today).slice(0,20).map(x=>window.AEUI.tsDecode(x)):[];
      if(list.length) ld({'@context':'https://schema.org','@type':'ItemList',name:'Upcoming trade shows and expos',
        itemListElement:list.map((t,i)=>({'@type':'ListItem',position:i+1,item:showLd(t)}))});
    }).catch(()=>{});
  }
}
}
/* app.js renders on DOMContentLoaded; registering after it means we run once the page is built */
document.readyState==='loading'?document.addEventListener('DOMContentLoaded',run):run();
})();
