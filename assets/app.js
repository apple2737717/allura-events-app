/* Allura Events — shared UI + page renderers */
(function(){
const AE = window.AE;
const $ = (s,r=document)=>r.querySelector(s);
const $$ = (s,r=document)=>[...r.querySelectorAll(s)];
const qs = new URLSearchParams(location.search);
const esc = s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmtN = n=>n.toLocaleString('en-US');

/* ---------- text ---------- */
/* for comparing words: small letters, no accents, plain quotes. The same as in ts-list.js */
const fold = s => { s=String(s||'').toLowerCase(); return /[&\u0080-￿]/.test(s) ? s.replace(/&amp;/g,'&').replace(/&(?:[lr]squo|apos|#0?39|#821[67]);|[‘’]/g,"'").replace(/ø/g,'o').replace(/ł/g,'l').normalize('NFD').replace(/[̀-ͯ]/g,'') : s; };
/* "São Paulo" -> "sao-paulo": how a city is written in addresses and in what this browser keeps. The same as in live-events.js */
const slugOf = s => fold(s).replace(/[^\p{L}\p{N}]+/gu,'-').replace(/^-|-$/g,'');
const titled = s => s.replace(/(^|[\s-])\p{Ll}/gu,m=>m.toUpperCase());   // "são paulo" -> "São Paulo"
/* the search rule of ts-list.js (explained there), for the events on these pages */
const words = q => fold(q).split(/[^\p{L}\p{M}\p{N}']+/u).filter(Boolean);
const atWord = w => new RegExp((/[\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}\p{sc=Thai}]/u.test(w)?'':'(?:^|[^\\p{L}\\p{N}])')+w,'u');
function finder(q){
  const s=fold(q).trim().replace(/\s+/g,' '), ws=words(q), at=ws.map(atWord); if(!s) return null;
  return h => h.includes(s) || (ws.length>1 ? ws.every((w,i)=>h.includes(w)&&at[i].test(h)) : ws.length===1&&h.includes(ws[0]));
}
/* what searching looks through in an event */
const evText = e => fold([e.title,e.venue,e.cityName,e.country,e.host==='AllEvents'||e.host==='Luma'?'':e.host,...(e.cats||[e.cat]).map(k=>AE.CAT_DEFS[k]?.name)].filter(Boolean).join(' '));

/* ---------- storage (safe) ---------- */
const store = {
  get(k,d){try{const v=localStorage.getItem('ae_'+k);return v?JSON.parse(v):d}catch(e){return d}},
  set(k,v){try{localStorage.setItem('ae_'+k,JSON.stringify(v))}catch(e){}}
};
/* user-created events. One with several dates (e.dates, 'YYYY-MM-DD') shows its next date and "+ n more", and stays listed until the last */
const ymd=d=>new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,10), dayOf=s=>new Date(s+'T00:00');   // the visitor's own calendar day <-> "2026-12-15"
const datesLeft=e=>(e.dates||[]).filter(d=>d>=ymd(new Date()));
const hydrate=e=>{e.date=new Date(e.date);if(e.dates&&e.dates.length){const left=datesLeft(e);e.end=dayOf(e.dates[e.dates.length-1]);e.date=left.length?dayOf(left[0]):e.end;e.more=Math.max(0,left.length-1)}return e};
store.get('created',[]).forEach(e=>AE.EVENTS.unshift(hydrate(e)));

const user = ()=>store.get('user',null);
const saved = ()=>store.get('saved',[]);
const currentCity = ()=>{
  const slug = slugOf(qs.get('c')) || store.get('city') || 'new-york';
  const b=AE.CITIES.find(c=>c.slug===slug), i=store.get('cityInfo',null);   // cityInfo: name and country of the city last picked (the full list loads only when it's needed)
  return (i&&i.slug===slug?{count:0,...b,...i}:b) || {slug, name: titled(slug.replace(/-/g,' ')), country:'', count:0, emo:'📍', sky:'linear-gradient(180deg,#bde0fe,#4a6fa5)'};
};
const cityOf = s=>AE.CITIES.find(c=>c.slug===s);
/* every city with 5+ coming trade shows (data/cities.json, built by the scanner), most shows first. Loaded when a city picker opens */
let PLACES=null, placesP=null;
const loadPlaces = ()=>placesP||(placesP=fetch('data/cities.json').then(r=>{if(!r.ok) throw 0; return r.json()}).then(l=>{
  const a=l.map(([slug,name,country,n,la,lo,amb])=>({slug,name,country,n,ll:la==null?null:[la,lo],amb:!!amb})), have=new Set(a.map(c=>c.slug));
  return PLACES=[...a,...AE.CITIES.filter(c=>c.slug!=='online'&&!have.has(c.slug)).map(c=>({slug:c.slug,name:c.name,country:c.country,n:0,ll:c.ll}))];
}).catch(()=>{placesP=null; return places()}));
const topPerCountry = l=>{const seen=new Set(); return l.filter(c=>!seen.has(c.country)&&seen.add(c.country))};   // each country's biggest city
const places = ()=>PLACES||AE.CITIES.filter(c=>c.slug!=='online');
const placeOf = s=>places().find(c=>c.slug===s)||cityOf(s);
const setCity = s=>{const c=placeOf(s); store.set('city',s); store.set('cityInfo',c&&s!=='online'?{slug:s,name:c.name,country:c.country,amb:!!c.amb}:null)};
/* the other name people know a city by ("Lisboa", "Bengaluru"): pickers and searches find it under both */
const ALSO = {'new-york':'nyc','los-angeles':'la','san-francisco':'sf',washington:'dc',lisbon:'lisboa',milan:'milano',rome:'roma',turin:'torino',florence:'firenze',venice:'venezia',munich:'munchen',cologne:'koln',nuremberg:'nurnberg',hannover:'hanover',vienna:'wien',prague:'praha',warsaw:'warszawa',brussels:'bruxelles',antwerp:'antwerpen','the-hague':'den haag',copenhagen:'kobenhavn',gothenburg:'goteborg',geneva:'geneve',kyiv:'kiev',bangalore:'bengaluru','new-delhi':'delhi',mumbai:'bombay','ho-chi-minh-city':'saigon',bucharest:'bucuresti',belgrade:'beograd',seville:'sevilla',beijing:'peking'};
const findPlaces = t=>{const s=fold(t).trim(); if(!s) return [];
  return places().map(c=>{const n=fold(c.name), a=ALSO[c.slug]||'', co=fold(c.country); return {c,r:n===s||a===s?0:n.startsWith(s)?1:s.length>2&&a.startsWith(s)?1:(' '+n).includes(' '+s)?2:co.startsWith(s)?3:(n+' '+co).includes(s)?4:9}})
    .filter(x=>x.r<9).sort((x,y)=>x.r-y.r).map(x=>x.c)};   // equal matches stay in order of most shows
const catOf = s=>AE.CATEGORIES.find(c=>c.slug===s) || (AE.CAT_DEFS[s]&&{slug:s,...AE.CAT_DEFS[s]}) || AE.SCENE.find(c=>c.slug===s);
/* an event disappears once it's over: after its end date (or start date when no end is known) has fully passed */
const endOfDay = d=>{const t=new Date(d);t.setHours(23,59,59,999);return t};
const isLive = e=>endOfDay(e.end||e.date) >= new Date();

/* ---------- links ---------- */
const L = {
  /* city and category pages are gone: both open the trade show search for that city */
  home:'index.html', city:c=>{const i=store.get('cityInfo',null), p=PLACES&&PLACES.find(x=>x.slug===c)||(i&&i.slug===c?i:cityOf(c));   // a name used in two countries also needs its country
    return 'tradeshows.html?city='+encodeURIComponent(p?.name||titled(String(c).replace(/-/g,' ')))+(p?.amb?'&country='+encodeURIComponent(p.country):'')}, cat:(c,cat)=>L.city(c),
  ev:id=>'event.html?id='+id, tsSrc:u=>'tradeshows.html?src='+encodeURIComponent(u), search:q=>'search.html?q='+encodeURIComponent(q), locations:'locations.html',
  create:'create.html', foryou:'recommended.html', pricing:'pricing.html', promote:'promote.html', ticketing:'ticketing.html',
  info:p=>'info.html?p='+p,
};
const EXT = '#" data-ext="1'; // external placeholder

/* ---------- date helpers ---------- */
const DAYS=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'], MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const fmtDate = d=>DAYS[d.getDay()]+', '+String(d.getDate()).padStart(2,'0')+' '+MON[d.getMonth()];
const fmtLong = d=>DAYS[d.getDay()]+', '+d.getDate()+' '+MON[d.getMonth()]+' '+d.getFullYear();
const MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
/* when a trade show is on: "Sat, 9 Jan 2027", "10–12 Jan 2027", "30 Jan – 2 Feb 2027", "December 2026 · exact dates TBA" */
function tsDates(e){
  if(!e.start) return 'Date TBA';
  const day=x=>new Date(x+'T00:00:00'), s=day(e.start), t=day(e.end||e.start), dm=d=>d.getDate()+' '+MON[d.getMonth()];
  if(e.precision==='month') return `${MONTHS[s.getMonth()]} ${s.getFullYear()} · exact dates TBA`;
  if(+s===+t) return fmtLong(s);
  if(s.getFullYear()!==t.getFullYear()) return `${dm(s)} ${s.getFullYear()} – ${dm(t)} ${t.getFullYear()}`;
  return `${s.getMonth()===t.getMonth()?s.getDate()+'–':dm(s)+' – '}${dm(t)} ${t.getFullYear()}`;
}
/* the days a "When" choice stands for, [first,last]: on the Trade Shows page and for the trade shows in the site search */
function dateWin(k){
  const t=new Date(), on=n=>ymd(new Date(t.getFullYear(),t.getMonth(),t.getDate()+n)), dw=t.getDay();
  return {today:[on(0),on(0)], tomorrow:[on(1),on(1)], weekend:dw?[on(dw===6?0:6-dw),on(7-dw)]:[on(0),on(0)], week:[on(0),on(6)], 30:[on(0),on(29)]}[k]||null;
}
const money = (e,n)=>e.currency+' '+(n%1?n.toFixed(2):n);
const priceTxt = e=> e.live&&!e.priced ? 'See details' :e.price ? money(e,e.price) : 'Free';

/* ---------- generated artwork ---------- */
/* colour helpers: pick a readable text colour for whatever background the artwork gets */
const hexRgb = h=>{h=h.replace('#','');if(h.length===3)h=h.split('').map(x=>x+x).join('');return [0,2,4].map(i=>parseInt(h.slice(i,i+2),16))};
const lum = ([r,g,b])=>{const f=v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)};return .2126*f(r)+.7152*f(g)+.0722*f(b)};
const contrast = (x,y)=>{const [h,l]=[lum(x),lum(y)].sort((p,q)=>q-p);return (h+.05)/(l+.05)};
const mix = (x,y,t)=>x.map((v,i)=>Math.round(v+(y[i]-v)*t));
function coverInk(a,b,c){
  const bg=mix(hexRgb(a),hexRgb(b),.45);              // what's actually behind the title (left/middle of the gradient)
  const want=hexRgb(c);
  if(contrast(want,bg)>=4.5) return {ink:c,shadow:lum(bg)<.35};
  return lum(bg)>.3 ? {ink:'#141414',shadow:false} : {ink:'#ffffff',shadow:true};
}
/* Pictures from other sites, at the size they are shown. Organisers put huge ones on their own sites (one is 7500×3765 px, 10 MB) and
   Luma keeps the full upload (one was 2.5 MB): wsrv.nl serves a WebP copy at the width asked for, Luma's image CDN does the same for
   its own. AllEvents' pictures are already small.
   No picture at that address any more: wsrv.nl sends the browser on to NO_PIC, one dot of its own sample picture, so nothing turns up as
   an error in the console; PIC_GONE takes the dot (or a picture that failed) away again and the artwork under it shows. With orig it is
   sent on to the original instead, which can be megabytes: only for the one picture at the top of a show's own page. */
const NO_PIC=encodeURIComponent('https://wsrv.nl/?url=wsrv.nl/lichtenstein.jpg&w=1&h=1&output=gif');
const PIC_GONE='onload="this.naturalWidth<2?this.remove():this.classList.add(\'in\')" onerror="this.remove()"';
const picAt=(u,w,orig)=>/^https:\/\/images\.lumacdn\.com\/(?!cdn-cgi\/)/.test(u||'')?u.replace('images.lumacdn.com/',`images.lumacdn.com/cdn-cgi/image/format=auto,fit=scale-down,quality=75,width=${w}/`)
  :/^https?:\/\/(?!(?:cdn-ip\.allevents\.in|images\.lumacdn\.com|wsrv\.nl)\/)/.test(u||'')?`https://wsrv.nl/?url=${encodeURIComponent(u)}&w=${w}&output=webp&q=75&we&default=${orig?1:NO_PIC}`:u;
/* src and srcset for an <img>; sizes says how wide it is shown, and the browser takes the copy that fits the screen */
const picSrc=(u,sizes)=>picAt(u,320)===u?`src="${esc(u)}"`:`src="${esc(picAt(u,480))}" srcset="${[320,480,640].map(w=>esc(picAt(u,w))+' '+w+'w').join(', ')}" sizes="${sizes}"`;
const CARD_PIC='(max-width:680px) 46vw, (max-width:980px) 31vw, 310px';   // the .ev-grid cards: 2, 3 or 4 in a row
function cover(e, big){
  if(e.image&&!e.ts) return `<div class="cover ${big?'cover-big':''}" aria-hidden="true" style="padding:0;background:#ddd"><img ${picSrc(e.image,CARD_PIC)} alt="" loading="lazy" decoding="async" style="width:100%;height:100%;object-fit:cover"></div>`;
  const [a,b,c] = e.pal;
  const words = e.title.split(' ');
  const t1 = words.slice(0,Math.ceil(words.length/2)).join(' '), t2 = words.slice(Math.ceil(words.length/2)).join(' ');
  const {ink,shadow} = coverInk(a,b,c);
  // sizes are relative to the artwork's own width (container queries), so it never forces its column wider
  return `<div class="cover ${big?'cover-big':''}" aria-hidden="true" style="background:radial-gradient(70% 90% at 80% 20%,${b} 0%,transparent 70%),linear-gradient(135deg,${a},${b})">
    <div class="cover-t" style="color:${ink};${shadow?'':'text-shadow:none'}">${esc(t1)}<br><span>${esc(t2)}</span></div>
    <div class="cover-e">${e.emo}</div>${e.ts&&e.image?`<img class="ts-cov-img" ${picSrc(e.image,CARD_PIC)} alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" ${PIC_GONE}>`:''}</div>`;   // trade shows: the picture lies over the artwork, so a slow or dead one leaves no empty box
}
const faceColors=['#f4a261','#2a9d8f','#e76f51','#8ecae6','#b5838d','#ffb703'];
const faces = n=>`<span class="faces">${[0,1,2].map(i=>`<i style="background:${faceColors[(n+i)%6]}"></i>`).join('')}</span>`;

// ref: 'world' shows "City, Country" instead of the venue; 'fy' (For You) shows "Venue · City". why: optional reason line (For You).
function card(e, ref, why){
  const s = saved().includes(e.id);
  if(e.live){ // real event (collected by the scanner): open its page in our Trade Shows list, never the site it came from
    const href=e.ts?L.ev(e.id):L.tsSrc(e.url), yr=e.ts&&e.date.getFullYear()!==new Date().getFullYear()?' '+e.date.getFullYear():'';
    e={...e,title:e.ts?tsName(e.title):decodeEnt(e.title),venue:decodeEnt(e.venue)};
    return `<li class="ev-card">
    <a class="ev-thumb" href="${href}"><span class="sr-only">${esc(e.title)}</span>${cover(e)}${e.status!=='scheduled'?`<span class="ev-badge">${esc(e.status)}</span>`:''}</a>
    <div class="ev-meta">
      <div class="ev-date"><i class="fa fa-calendar-o"></i> ${fmtDate(e.date)}${e.time?' • '+e.time:''}${e.end&&+e.end!==+e.date?' – '+fmtDate(e.end):''}${yr}</div>
      <h3><a href="${href}">${esc(e.title)}</a></h3>
      <div class="ev-loc">${esc(ref==='world'?e.cityName+(e.country?', '+e.country:''):e.venue)}</div>
      <div class="ev-foot"><span class="price"><a href="${href}" style="color:inherit"><i class="fa fa-ticket"></i> ${priceTxt(e)}</a></span></div>
    </div></li>`;
  }
  const badge = e.pick?'<span class="ev-badge pick">Editor\'s pick</span>':e.featured?'<span class="ev-badge">Featured</span>':e.trending?'<span class="ev-badge">Trending</span>':'';
  return `<li class="ev-card">
    <a class="ev-thumb" href="${L.ev(e.id)}"><span class="sr-only">${esc(e.title)}</span>${cover(e)}${badge}${e.off?`<span class="ev-off">${e.off}% Off</span>`:''}</a>
    <button class="star-btn ${s?'on':''}" data-save="${e.id}" aria-label="Save event" aria-pressed="${s}"><i class="fa fa-star${s?'':'-o'}"></i></button>
    <div class="ev-meta">${why||''}
      <div class="ev-date"><i class="fa fa-calendar-o"></i> ${fmtDate(e.date)} • ${e.time}${e.more?` <span class="more">+ ${e.more} more</span>`:''}</div>
      <h3><a href="${L.ev(e.id)}">${esc(e.title)}</a></h3>
      <div class="ev-loc">${ref==='world'?esc(e.cityName+', '+e.country):ref==='fy'?esc(e.venue+' · '+e.cityName):esc(e.venue)}</div>
      <div class="ev-foot">${ref==='world'&&e.interested>50?faces(+e.id):''}${e.interested?`<span>${fmtN(e.interested)}+ Interested</span><span class="sep">|</span>`:''}<span class="price"><i class="fa fa-ticket"></i> ${priceTxt(e)}</span></div>
    </div></li>`;
}
const grid = (list, ref)=> (list=list.filter(isLive)).length ? `<ul class="ev-grid">${list.map(e=>card(e,ref)).join('')}</ul>` : `<div class="empty"><i class="fa fa-calendar-times-o"></i>No events found. Try a different filter or city.</div>`;

/* ---------- trade show data (written daily by tradeshow-scanner) ---------- */
const TS_LABEL={eventseye:'EventsEye',auma:'AUMA',allevents:'AllEvents',luma:'Luma',tsnn:'TSNN',tradegov:'Trade.gov',bvents:'bvents'};
/* sites the "What's on" events come from: kept in the data (to match cards to shows) but never named or linked on the site */
const TS_HIDDEN_SRC=new Set(['allevents','luma']);
const tsShownSources=e=>(e.sources||[]).filter(s=>!TS_HIDDEN_SRC.has(s.source));
/* how often a show is held, in words that fit "is held …" (some listings have only a label) */
const TS_CYCLE={annual:'once a year',biennial:'every 2 years',irregular:'irregularly','several a year':'several times a year',unknown:null,none:null,'n/a':null,'-':null};
const tsCycle=c=>{ const k=String(c||'').trim().toLowerCase(); return k in TS_CYCLE?TS_CYCLE[k]:c||null; };
/* compact record (tradeshows.json / bucket files) -> show object */
const decodeEnt=s=>{ if(!s||!/&[#\w]+;/.test(s)) return s; const t=document.createElement('textarea'); t.innerHTML=s; return t.value; };
const tsDecode=(x,today=new Date().toISOString().slice(0,10))=>x.name?{...x,past:(x.end||x.start||'9')<today&&x.precision!=='month'}:({
  id:x.i,name:decodeEnt(x.n),start:x.s||null,end:x.e||null,precision:x.p==='m'?'month':'day',city:x.ci||null,country:x.co||null,venue:decodeEnt(x.v)||null,
  industries:x.in||null,topics:x.tp||null,local:!!x.ev,organizer:decodeEnt(x.o)||null,website:x.w||null,cycle:tsCycle(x.cy),status:x.st||'scheduled',past:!!x.x,firstSeen:x.f,lastSeen:x.l,
  dates:x.dt||null,dateCount:x.dn||null,schedule:x.sc||null,   // long ranges: next real dates / what the listing says about them
  sources:(x.so||[]).map(s=>({source:s[0],label:TS_LABEL[s[0]]||s[0],url:s[1],calendar:s[2]||null,calendarId:s[3]||null})),
  ...(x.description!=null&&{description:decodeEnt(x.description)}),...(x.address!=null&&{address:decodeEnt(x.address)}),
  ...(x.lat!=null&&{lat:x.lat,lng:x.lng}),...(x.image!=null&&{image:x.image}),...(x.im&&{image:x.im})});   // im: picture URL in tradeshows-first.json
/* data/tradeshows-first.json: the list's version and size (generatedAt, chunks, count), the filter menus with their counts (menus),
   how many shows are already under way (running), the next shows to start (next) and the first shows in list order with their
   pictures (events): all the Trade Shows page needs until someone searches, filters or pages on. */
let tsFirstP=null;
const tsFirst=()=>tsFirstP||(tsFirstP=fetch('data/tradeshows-first.json',{cache:'no-cache'}).then(r=>r.ok?r.json():null).catch(()=>null).then(f=>{ if(!f) tsFirstP=null; return f; }));
/* The full list (~78,000 shows, 4 MB to download) lives in a Web Worker, assets/ts-list.js, so reading and filtering it never holds
   up the page. tsAsk(question, details) resolves with the answer; the first question makes the worker get the list:
     'open'                                                get it ready ahead of the first real question
     'list' {f,win,per,page,cap,boosted}                   one page of the Trade Shows list
     'menus' · 'search' {q,n,name} · 'alerts' {list,n} · 'ids' {ids}
   Answers carry compact records; tsDecode turns them into shows. When a newer list has replaced the one saved in this browser,
   the page hears 'ae:tradeshows' and can ask again. */
const TS_VER='ae.tsList';   // the version saved in this browser (its pieces are in Cache Storage)
let tsPort=null, tsSeq=0; const tsWait=new Map();
function tsHeard(m){
  if(m.event==='saved'){ try{ localStorage.setItem(TS_VER,JSON.stringify({v:m.v,chunks:m.chunks})); }catch(e){} return; }
  if(m.event==='newer'){ document.dispatchEvent(new Event('ae:tradeshows')); return; }
  const w=tsWait.get(m.id); if(!w) return; tsWait.delete(m.id);
  m.error?w.no(new Error(m.error)):w.ok(m.result);
}
// without workers (an old browser, or one that blocks them) the same file answers on the page itself
const tsInPage=()=>new Promise((ok,no)=>{ if(window.TSList) return ok(); const s=document.createElement('script'); s.src='assets/ts-list.js'; s.onload=ok; s.onerror=()=>no(new Error('ts-list.js did not load')); document.head.appendChild(s); })
  .then(()=>({postMessage:m=>window.TSList.handle(m,tsHeard)}));
function tsConnect(){
  if(tsPort) return tsPort;
  try{
    const w=new Worker('assets/ts-list.js'); w.onmessage=e=>tsHeard(e.data);
    w.onerror=e=>{ e.preventDefault(); w.terminate(); tsPort=tsInPage();
      tsPort.then(p=>tsWait.forEach(x=>p.postMessage(x.m)),err=>{ tsPort=null; tsWait.forEach(x=>x.no(err)); tsWait.clear(); }); };
    return tsPort=Promise.resolve(w);
  }catch(e){ return tsPort=tsInPage(); }
}
// (connected again after the wait: a worker that failed to load meanwhile has been replaced)
const tsAsk=(op,arg)=>Promise.all([tsConnect(),tsFirst()]).then(([,f])=>tsConnect().then(port=>new Promise((ok,no)=>{
  let old=null; try{ old=JSON.parse(localStorage.getItem(TS_VER)||'null'); }catch(e){}
  const m={id:++tsSeq,op,arg,ctx:{base:new URL('.',document.baseURI).href,now:f&&{v:f.generatedAt,chunks:f.chunks},old}};
  tsWait.set(m.id,{ok,no,m}); port.postMessage(m); })));
/* shown where the trade shows should be when the list can't be loaded */
const tsFailed=()=>'<div class="empty" role="alert"><i class="fa fa-exclamation-circle" aria-hidden="true"></i><p>The trade shows didn’t load. Check your connection and try again.</p><button type="button" class="btn btn-outline" data-reload>Try again</button></div>';
/* which show a listing URL belongs to (a "What's on" card links tradeshows.html?src=<url>): one small bucket, not the whole list */
const tsUrlHash=u=>{let x=0;for(let i=0;i<u.length;i++)x=(x*31+u.charCodeAt(i))>>>0;return x%100};   // same hash in tradeshow-scanner/lib/export.mjs
const tsFindBySrc=u=>fetch(`data/tradeshows/u-${String(tsUrlHash(u)).padStart(2,'0')}.json`).then(r=>r.ok?r.json():{}).then(b=>b[u]||null).catch(()=>null);
/* one show's bucket file (~250 KB of the 100): long fields, plus the full record once the scanner has written it */
const tsFiles={};   // each bucket file is fetched once per page
const tsFile=id=>tsFiles[id%100]||(tsFiles[id%100]=fetch('data/tradeshows/d-'+String(id%100).padStart(2,'0')+'.json').then(r=>{if(!r.ok)throw new Error('no data');return r.json()}).catch(e=>{delete tsFiles[id%100];throw e}));
const tsBucket=id=>tsFile(id).then(b=>b[id]||null).catch(()=>null);
/* a show's picture: data/tradeshows/img/i-XXX.json (1000 buckets of ~14 KB, id -> URL), each fetched once per page */
const tsImgFiles={};
const tsImg=id=>(tsImgFiles[id%1000]||(tsImgFiles[id%1000]=fetch('data/tradeshows/img/i-'+String(id%1000).padStart(3,'0')+'.json').then(r=>r.ok?r.json():{}).catch(()=>({})))).then(b=>b[id]||null);
const tsDetail=id=>tsBucket(id).then(x=>{if(!x)return{};const{description,address,lat,lng,image}=x;
  return Object.fromEntries(Object.entries({description,address,lat,lng,image}).filter(([,v])=>v!=null))});
/* a single show for its own page. Every listed show is in its detail file, so one that isn't there has ended: null. A file that
   can't be fetched rejects instead, so the page can offer to try again */
const tsOne=id=>tsFile(id).then(b=>b[id]?tsDecode(b[id]):null);
/* names written in capitals, as title case: "SÃO PAULO BOAT SHOW" -> "São Paulo Boat Show", "NEW YEAR'S FAIR" -> "New Year's Fair",
   "FOIRE DE L'ART" -> "Foire de L'Art". A name that already has small letters stays as its source wrote it */
const tsName=s=>{ s=decodeEnt(String(s)); if(/\p{Ll}/u.test(s)) return s;
  return s.toLowerCase().replace(/(^|[^\p{L}\p{N}'’])(\p{Ll})|(['’])(\p{Ll})(?=\p{L}{2})/gu,(m,a,b,c,d)=>b?a+b.toUpperCase():c+d.toUpperCase())
    .replace(/(?<![\p{L}\p{N}'’])(Of|And|The|For|In|On|At|De|Du|Des)(?![\p{L}\p{N}'’])/gu,m=>m.toLowerCase()).replace(/^\p{Ll}/u,m=>m.toUpperCase()); };
const TS_MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
function tsRow(e){
  const s=e.start?new Date(e.start+'T00:00:00'):null;
  return `<a class="ts-row" href="event.html?id=ts-${e.id}"><div class="ts-date">${s?`<span>${TS_MON[s.getMonth()]}</span><b>${e.precision==='month'?'TBA':s.getDate()}</b>`:'<b>?</b>'}</div>
    <div class="ts-main"><h3>${esc(tsName(e.name))}</h3><div class="ts-meta">${s&&s.getFullYear()!==new Date().getFullYear()?`<span><i class="fa fa-calendar-o"></i> ${TS_MON[s.getMonth()]} ${s.getFullYear()}</span>`:''}<span><i class="fa fa-map-marker"></i> ${esc([e.city,e.country].filter(Boolean).join(', '))}</span>${e.venue?`<span><i class="fa fa-building-o"></i> ${esc(e.venue)}</span>`:''}</div></div></a>`;
}
// a trade show is removed once it's over: day-precise -> after its last day; month-only -> after that month
function tsLive(e){
  if(!e.start) return true;
  if(e.precision==='month'){const [y,m]=e.start.split('-').map(Number);return new Date(y,m,0,23,59,59,999)>=new Date()}
  return endOfDay(new Date((e.end||e.start)+'T00:00:00'))>=new Date();
}

/* ---------- toast ---------- */
/* what a screen reader says: one place that is on the page from the start, as text that arrives together with a new element is often skipped */
let liveT;
function say(text){
  let l=$('#live'); if(!l){ l=document.createElement('div'); l.id='live'; l.className='sr-only'; l.setAttribute('role','status'); document.body.appendChild(l); }
  l.textContent=''; clearTimeout(liveT); if(text) liveT=setTimeout(()=>{ l.textContent=text; },50);
}
let toastT;
function toast(msg, icon='fa-check-circle'){
  $('.toast')?.remove(); clearTimeout(toastT);
  const t=document.createElement('div'); t.className='toast'; t.innerHTML=`<i class="fa ${icon}"></i>${msg}`;
  document.body.appendChild(t); say(t.textContent); toastT=setTimeout(()=>t.remove(),2600);
}
/* copies a link and says so once that worked. Without the clipboard API, or where it is blocked: the old way, through a text field */
async function copyText(text, msg='Link copied', icon='fa-link'){
  let ok=false;
  try{ await navigator.clipboard.writeText(text); ok=true; }catch(e){
    const was=document.activeElement, t=document.createElement('textarea'); t.value=text; t.className='sr-only'; ($('.modal')||document.body).appendChild(t); t.select();
    try{ ok=document.execCommand('copy'); }catch(e){} t.remove(); was&&was.focus({preventScroll:true}); }
  toast(ok?msg:'Couldn’t copy. Select the link and copy it yourself.', ok?icon:'fa-info-circle');
}

/* ---------- calendar files and maps ---------- */
/* downloads a calendar file. list: whole-day entries {uid,title,start,end,where,text,url}; days as YYYY-MM-DD, end is the last day */
function icsFile(file, list, name){
  const txt=s=>String(s??'').replace(/[\\,;]/g,'\\$&').replace(/\r?\n/g,'\\n'), day=(s,n=0)=>new Date(Date.parse(s+'T00:00:00Z')+n*864e5).toISOString().slice(0,10).replace(/-/g,'');
  // a line holds at most 75 bytes; what is left goes on the next one, after a space
  const enc=new TextEncoder(), line=s=>{ let out='', n=0; for(const c of s){ const b=enc.encode(c).length; if(n+b>75){ out+='\r\n '; n=1; } out+=c; n+=b; } return out; };
  const l=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Allura Events//Calendar//EN','CALSCALE:GREGORIAN',name&&'X-WR-CALNAME:'+txt(name),
    ...list.flatMap(x=>['BEGIN:VEVENT',`UID:${x.uid}@allura-events`,'DTSTAMP:'+new Date().toISOString().replace(/[-:]|\.\d+/g,''),'DTSTART;VALUE=DATE:'+day(x.start),'DTEND;VALUE=DATE:'+day(x.end||x.start,1),
      'SUMMARY:'+txt(x.title),x.where&&'LOCATION:'+txt(x.where),x.text&&'DESCRIPTION:'+txt(x.text),x.url&&'URL:'+x.url,'END:VEVENT']),'END:VCALENDAR'];
  const a=document.createElement('a'), u=URL.createObjectURL(new Blob([l.filter(Boolean).map(line).join('\r\n')+'\r\n'],{type:'text/calendar;charset=utf-8'}));
  a.href=u; a.download=file; a.click(); setTimeout(()=>URL.revokeObjectURL(u),9000);
}
const mapLink = (...at)=>'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(at.filter(Boolean).join(', '));

/* ---------- keyboard focus ---------- */
/* redrawing part of a page throws its buttons away: this puts the focus back on the one that was used (the button with the same id or
   data attribute), or on `other` when that one is gone */
function keepFocus(root, redraw, other){
  const a=document.activeElement, was=a&&a!==root&&root.contains(a)?a:null, d=was&&[...was.attributes].find(x=>/^data-/.test(x.name));
  const same=!was?'':was.id?'#'+CSS.escape(was.id):d?`[${d.name}="${CSS.escape(d.value)}"]`:'';
  redraw();
  if(was&&!was.isConnected) ((same&&root.querySelector(same))||(other&&root.querySelector(other)))?.focus({preventScroll:true});
}

/* ---------- modal ---------- */
/* while a dialog is open the page behind it is out of reach (inert), so Tab and screen readers stay inside; closing it puts the
   focus back on what opened it. [data-close] inside a dialog closes it */
let dlgBack=null;
function modal(html, cls=''){
  const back=dlgBack||document.activeElement; dlgBack=null; closeModal(); dlgBack=back;
  const bg=document.createElement('div'); bg.className='modal-bg';
  bg.innerHTML=`<div class="modal ${cls}" role="dialog" aria-modal="true" tabindex="-1"><button class="modal-x" aria-label="Close">×</button>${html}</div>`;
  bg.addEventListener('click',e=>{if(e.target===bg||e.target.closest('.modal-x,[data-close]'))closeModal()});
  [...document.body.children].forEach(x=>{ if(!x.inert&&!x.matches('script,style,.toast,#live')){ x.inert=true; x.dataset.behind=''; } });
  document.body.appendChild(bg); document.body.style.overflow='hidden';
  const box=bg.firstElementChild, h=$('.modal-h',box)||$('.form h3',box)||$('h3',box);
  if(h){ h.id||='dlgT'; box.setAttribute('aria-labelledby',h.id); } else box.setAttribute('aria-label','Picture');
  box.focus({preventScroll:true});
  return bg;
}
function closeModal(){
  $('.modal-bg')?.remove(); document.body.style.overflow='';
  $$('[data-behind]').forEach(x=>{ x.inert=false; delete x.dataset.behind; });
  const b=dlgBack; dlgBack=null; if(b&&b!==document.body&&b.isConnected) b.focus({preventScroll:true});
}
document.addEventListener('keydown',e=>{if(e.key==='Escape') $('.modal-bg')?closeModal():closeMenu(true)});

/* the city for a position (great-circle distance). Within 40 km the place with the most shows wins, so a suburb gives its big
   city, unless a city with 100+ shows is right there (Brooklyn). The position is only used here: never stored or sent anywhere */
function nearestCity(lat,lng){
  const r=Math.PI/180, km=([a,b])=>{const h=Math.sin((a-lat)*r/2)**2+Math.cos(lat*r)*Math.cos(a*r)*Math.sin((b-lng)*r/2)**2; return 12742*Math.asin(Math.sqrt(h))};
  const l=places().filter(c=>c.ll).map(city=>({city,km:km(city.ll)})).sort((a,b)=>a.km-b.km);
  return l.find(x=>x.km<=6&&x.city.n>=100) || l.filter(x=>x.km<=40).sort((a,b)=>b.city.n-a.city.n)[0] || l[0];
}
/* "Select your city": every city with trade shows coming up. First the biggest in the visitor's own country, then the biggest
   elsewhere, then every country to open. Picking a city sets it and opens the home page, which shows that city's events. */
function cityModal(){
  const cur=currentCity(), home=cur.country&&cur.slug!=='online'?cur.country:'United States', TOP=12;
  const m = modal(`<div class="modal-h" id="cityT">Select your city</div><p class="cp-now">Now showing <b>${esc(cur.name)}</b></p><div class="modal-b">
    <div class="cp-search"><i class="fa fa-search" aria-hidden="true"></i><input id="cityQ" placeholder="Search city or country" aria-label="Search city or country" autocomplete="off"></div>
    <div class="cp-quick"><button type="button" id="detect"><i class="fa fa-crosshairs" aria-hidden="true"></i>Detect my location</button><a href="${L.home}" data-city="online"${cur.slug==='online'?' class="on" aria-current="true"':''}><i class="fa fa-globe" aria-hidden="true"></i>Online events</a></div>
    <p class="cp-msg" id="detectMsg" role="status" hidden></p>
    <div class="cp-list" id="cityList"></div></div>`,'cp');
  const list=$('#cityList',m);
  const shows=c=>c.n?`${fmtN(c.n)} trade show${c.n===1?'':'s'}`:'';
  const item=(c,sub)=>{const on=c.slug===cur.slug;return `<a href="${L.home}" data-city="${esc(c.slug)}"${on?' class="on" aria-current="true"':''}><span>${esc(c.name)}${sub?`<small>${esc(sub)}</small>`:''}</span>${on?'<i class="fa fa-check" aria-hidden="true"></i>':''}</a>`};
  const cells=(l,sub)=>`<div class="cp-grid">${l.map(c=>item(c,sub(c))).join('')}</div>`;
  const group=(t,l,sub)=>l.length?`<h3>${esc(t)}</h3>${cells(l,sub)}`:'';
  const render=q=>{
    const t=q.trim(), all=places();
    if(!t){
      const mine=all.filter(c=>c.country===home), by={};
      all.forEach(c=>(by[c.country] ||= []).push(c));
      mine.sort((a,b)=>(b.slug===cur.slug)-(a.slug===cur.slug));   // the current city first, the rest stay in order of most shows
      list.innerHTML=group(home,mine.slice(0,TOP),shows)+group('Around the world',topPerCountry(all.filter(c=>c.country!==home)).slice(0,TOP),c=>c.country)
        +(PLACES?`<h3>All ${fmtN(all.length)} cities by country</h3>${Object.keys(by).sort((a,b)=>a.localeCompare(b)).map(k=>`<details class="cp-co" data-co="${esc(k)}"><summary><span>${esc(k)}</span><small>${by[k].length}</small><i class="fa fa-angle-down" aria-hidden="true"></i></summary></details>`).join('')}`:'');
      $$('details',list).forEach(d=>d.addEventListener('toggle',()=>{if(d.open&&!$('.cp-grid',d)) d.insertAdjacentHTML('beforeend',cells([...by[d.dataset.co]].sort((a,b)=>a.name.localeCompare(b.name)),shows))}));
      return;
    }
    const l=findPlaces(t);
    list.innerHTML=l.length?group(l.length===1?'1 city':l.length+' cities',l.slice(0,60),c=>c.country)+(l.length>60?'<p class="cp-none">Type more letters to narrow this down.</p>':'')
      :`<p class="cp-none">“${esc(t)}” isn't in our city list.</p><div class="cp-grid one"><a href="${L.home}" data-city="${esc(slugOf(t))}"><span>Explore events in “${esc(t)}”</span><i class="fa fa-arrow-right" aria-hidden="true"></i></a></div>`;
  };
  const q=$('#cityQ',m); render('');
  if(!PLACES) loadPlaces().then(()=>{if(m.isConnected) render(q.value)});
  q.oninput=()=>{render(q.value); list.scrollTop=0};
  q.onkeydown=e=>{ if(e.key==='Enter'&&q.value.trim()){e.preventDefault();$('#cityList [data-city]',m)?.click()} };   // Enter takes the first match
  if(matchMedia('(hover: hover)').matches) q.focus();   // not on phones: the keyboard would cover the cities
  m.addEventListener('click',e=>{const a=e.target.closest('[data-city]'); if(a) setCity(a.dataset.city)});
  const det=$('#detect',m), msg=$('#detectMsg',m), say=h=>{msg.innerHTML=h;msg.hidden=!h};
  det.onclick=()=>{
    if(!navigator.geolocation) return say('This browser can’t share a location. Pick a city below.');
    det.disabled=true; det.lastChild.textContent='Finding you…'; say('');
    const done=h=>{det.disabled=false;det.lastChild.textContent='Detect my location';say(h)};
    navigator.geolocation.getCurrentPosition(async pos=>{
      await loadPlaces();
      if(!m.isConnected) return;   // the window was closed while the browser was asking
      const {city,km}=nearestCity(pos.coords.latitude,pos.coords.longitude);
      if(km<=150){ setCity(city.slug); done(''); toast(`Your city is set to ${esc(city.name)}`,'fa-map-marker'); setTimeout(()=>location.href=L.home,700); return; }
      const mi=/^en-US/i.test(navigator.language), d=Math.round((mi?km/1.609:km)/10)*10;
      done(`The closest city we list is ${esc(city.name)}, about ${fmtN(d)} ${mi?'miles':'km'} away. <a href="${L.home}" data-city="${city.slug}">Use ${esc(city.name)}</a>`);
    },err=>done(err.code===1?'Location is blocked for this site. Allow it in your browser’s site settings, or pick a city below.'
      :'Couldn’t find your location. Try again, or pick a city below.'),{timeout:10000,maximumAge:600000});
  };
}

function authModal(next){
  const m = modal(`<div class="auth"><div class="art"><div class="big">🎟️</div><h3>Discover events<br>you'll love.</h3><p style="opacity:.85;font-size:13px">Join 20M+ people who never miss out on what's happening around them.</p></div>
    <div class="form"><h3>Sign in to Allura Events</h3><p>Save events, get updates and book tickets faster.</p>
      <button class="sso" data-sso="Google"><i class="fa fa-google" style="color:#ea4335"></i> Continue with Google</button>
      <button class="sso" data-sso="Facebook"><i class="fa fa-facebook-official" style="color:#1877f2"></i> Continue with Facebook</button>
      <button class="sso" data-sso="Apple"><i class="fa fa-apple"></i> Continue with Apple</button>
      <div class="or">or</div>
      <form id="authForm"><div class="field"><label for="authEmail">Email address</label><input type="email" required placeholder="you@example.com" id="authEmail" autocomplete="email"></div>
      <div class="field"><label for="authName">Your name</label><input required placeholder="First and last name" id="authName" autocomplete="name"></div>
      <button class="btn btn-primary btn-block btn-lg">Continue</button></form>
      <div class="fine">By continuing you agree to our <a href="terms.html">Terms of Service</a> and <a href="privacy.html">Privacy Policy</a>.</div>
    </div></div>`,'auth-modal');
  m.querySelector('.modal').style.maxWidth='760px';
  const done=(name,email)=>{store.set('user',{name,email});closeModal();toast('Welcome, '+esc(name.split(' ')[0])+'!');renderHeader();document.dispatchEvent(new Event('ae:auth'));next&&next();};
  $$('[data-sso]',m).forEach(b=>b.onclick=()=>toast(b.dataset.sso+' sign-in is an external placeholder','fa-external-link'));
  $('#authForm',m).onsubmit=e=>{e.preventDefault();done($('#authName',m).value.trim(),$('#authEmail',m).value.trim())};
}
const requireAuth = fn => user()? fn() : authModal(fn);

function shareModal(e){
  const url = location.href.split('#')[0];
  const m = modal(`<div class="modal-h">Share ${e?'Event':'Page'}</div><div class="modal-b">
    <div class="share-grid">
      <a href="${EXT}"><i class="fa fa-facebook" style="background:#1877f2"></i>Facebook</a>
      <a href="${EXT}"><i class="fa fa-twitter" style="background:#111"></i>X</a>
      <a href="${EXT}"><i class="fa fa-whatsapp" style="background:#25d366"></i>WhatsApp</a>
      <a href="${EXT}"><i class="fa fa-linkedin" style="background:#0a66c2"></i>LinkedIn</a>
    </div>
    <div class="copy-row"><input readonly value="${esc(url)}" aria-label="Link to this page"><button id="copyLink">Copy</button></div></div>`);
  $('#copyLink',m).onclick=()=>copyText(url,'Link copied to clipboard');
}

/* ---------- header ---------- */
const LOGO='<img src="assets/brand/logo-light-282.webp" srcset="assets/brand/logo-light-141.webp 1x, assets/brand/logo-light-282.webp 2x, assets/brand/logo-light-423.webp 3x" alt="Allura Events" width="141" height="34">';   // shown 141 x 34
function renderHeader(){
  const h = $('#hdr'); if(!h) return;
  const c = currentCity(), u = user();
  const dark = document.body.dataset.page==='home' || document.body.dataset.page==='locations';
  h.className = 'hdr'+(dark?' dark':'');
  const pg = document.body.dataset.page;
  const nav = [['Trade Shows','tradeshows.html', pg==='tradeshows'], ['My Calendar','calendar.html', pg==='calendar'], ['For You', L.foryou, pg==='recommended'], ['Organisers', L.pricing, ['pricing','promote','ticketing'].includes(pg)]];
  const icons = ['fa-building-o','fa-calendar','fa-heart-o','fa-bullhorn'];
  /* desktop: logo | nav | city, search, account, eventsPro, Create event
     981–1380px: a search button instead of the search box (.hdr-find)
     tablet/phone (<=980px): logo | eventsPro, account, menu button — nav, search, city and Create event move into the drawer */
  // signing in or out redraws it: the keyboard focus goes to the button that takes the old one's place
  keepFocus(h,()=>{ h.innerHTML = `<div class="wrap">
    <div class="hdr-left"><a class="logo" href="${L.home}" aria-label="Allura Events home">${LOGO}</a></div>
    <nav class="hdr-nav" id="hdrNav" aria-label="Main">${nav.map(n=>`<a href="${n[1]}" class="${n[2]?'active':''}" ${n[2]?'aria-current="page"':''}>${n[0]}</a>`).join('')}</nav>
    <div class="hdr-right">
      <button class="city-btn" id="cityBtn" title="City: ${esc(c.name)}. Change city" aria-label="City: ${esc(c.name)}. Change city"><i class="fa fa-map-marker"></i> <span class="cn">${esc(c.name)}</span> <i class="fa fa-angle-down"></i></button>
      <a class="hdr-find" href="search.html" title="Search events" aria-label="Search events"><i class="fa fa-search"></i></a>
      <form class="hdr-search" id="hdrSearch" role="search"><i class="fa fa-search"></i><input name="q" placeholder="Search events" autocomplete="off" aria-label="Search events"></form>
      ${window.AEPRO&&AEPRO.isPro()?`<a class="pro-pill is-pro" href="pro.html" title="eventsPro">events<b>Pro</b></a>`:`<a class="pro-pill" href="pro.html" title="Get eventsPro"><span class="pp-get">Get&nbsp;</span>events<b>Pro</b></a>`}
      <span id="hdrBell"></span>
      <div class="user-wrap">${u?`<button class="avatar-btn" id="userBtn" aria-label="Account menu" aria-expanded="false"><span class="avatar">${esc(u.name[0]||'U').toUpperCase()}</span></button>`
        :`<button class="signin-btn" id="signinBtn">Sign in</button>`}</div>
      <a class="hdr-cta" href="${L.create}"><span>Create event</span> ↗</a>
      <button class="hdr-burger" id="burger" aria-label="Open menu" aria-expanded="false" aria-controls="hdrDrawer"><i class="fa fa-bars"></i></button>
    </div></div>
    <div class="hdr-drawer" id="hdrDrawer" hidden>
      <form class="hd-search" id="hdSearch" role="search"><i class="fa fa-search"></i><input name="q" placeholder="Search events, trade shows, cities…" autocomplete="off" aria-label="Search events"></form>
      <nav class="hd-nav" aria-label="Main">${nav.map((n,i)=>`<a href="${n[1]}" class="${n[2]?'active':''}" ${n[2]?'aria-current="page"':''}><i class="fa ${icons[i]}"></i>${n[0]}<i class="fa fa-angle-right hd-go"></i></a>`).join('')}</nav>
      <div class="hd-row"><button class="hd-city" id="hdCity"><i class="fa fa-map-marker"></i> ${esc(c.name)} <span>Change</span></button></div>
      <a class="btn btn-primary btn-lg hd-create" href="${L.create}">Create event ↗</a>
    </div>`; },'#userBtn,#signinBtn');
  const drawer=$('#hdrDrawer'), burger=$('#burger');
  const setDrawer=open=>{ drawer.hidden=!open; h.classList.toggle('menu-open',open); burger.setAttribute('aria-expanded',open); burger.setAttribute('aria-label',open?'Close menu':'Open menu'); burger.innerHTML=`<i class="fa ${open?'fa-times':'fa-bars'}"></i>`; document.documentElement.classList.toggle('no-scroll',open); };
  burger.onclick=()=>setDrawer(drawer.hidden);
  $$('a',drawer).forEach(a=>a.addEventListener('click',()=>setDrawer(false)));
  $('#hdCity').onclick=()=>{setDrawer(false);burger.focus();cityModal()};   // the focus comes back to a button that is still there
  if(!window.__aeEsc){ window.__aeEsc=1; addEventListener('keydown',e=>{ if(e.key==='Escape'&&!$('#hdrDrawer')?.hidden){ $('#burger').click(); } }); addEventListener('resize',()=>{ if(innerWidth>980&&!$('#hdrDrawer')?.hidden) $('#burger').click(); }); }
  attachSuggest($('#hdSearch'));
  window.AEPRO&&AEPRO.renderBell($('#hdrBell'));
  $('#cityBtn').onclick=cityModal;
  $('#signinBtn') && ($('#signinBtn').onclick=()=>authModal());
  $('#userBtn') && ($('#userBtn').onclick=toggleUserMenu);
  attachSuggest($('#hdrSearch'));
  const onScroll=()=>h.classList.toggle('scrolled',scrollY>(dark?260:4));
  onScroll(); window.removeEventListener('scroll',window.__aeScroll||(()=>{})); window.__aeScroll=onScroll; addEventListener('scroll',onScroll,{passive:true});
}
/* the account menu and the bell's list (pro.js): opening one closes the other, a click anywhere else or Escape closes both, and Escape
   puts the focus back on their button */
function closeMenu(refocus){
  const m=$('.user-menu'); if(!m) return; const b=$('[aria-expanded]',m.parentNode); m.remove();
  if(b){ b.setAttribute('aria-expanded','false'); if(refocus) b.focus({preventScroll:true}); }
}
function toggleUserMenu(){
  const w=$('.user-wrap'), open=$('.user-menu',w); closeMenu(); if(open) return;
  const u=user(); const m=document.createElement('div'); m.className='user-menu'; $('#userBtn').setAttribute('aria-expanded','true');
  /* only links that aren't already in the header (nav, Create event, eventsPro pill) or the footer */
  m.innerHTML=`<div class="um-head"><b>${esc(u.name)}</b>${u.email?`<span>${esc(u.email)}</span>`:''}</div>
    <a href="account.html?tab=tickets"><i class="fa fa-ticket"></i>My tickets</a>
    <a href="account.html?tab=interested"><i class="fa fa-star-o"></i>Saved events</a>
    <a href="account.html?tab=manage"><i class="fa fa-th-list"></i>My events</a>
    <a href="alerts.html"><i class="fa fa-bell-o"></i>Alerts</a>
    <a href="account.html?tab=settings"><i class="fa fa-cog"></i>Settings</a>
    <a href="#" id="logout" class="um-out"><i class="fa fa-sign-out"></i>Log out</a>`;
  w.appendChild(m);
  $('#logout').onclick=e=>{e.preventDefault();store.set('user',null);toast('Logged out');renderHeader();document.dispatchEvent(new Event('ae:auth'))};
}
document.addEventListener('click',e=>{ if(!e.target.closest('.user-wrap,#hdrBell')) closeMenu(); });

/* search suggest */
/* onSearch(term): optional in-page search (home page filters "What's on" instead of opening search.html) */
function attachSuggest(form, onSearch){
  if(!form) return; const inp=$('input',form); form.style.position='relative';
  let box=null, typed=0;
  const close=()=>{box?.remove();box=null};
  inp.addEventListener('focus',()=>tsAsk('open').catch(()=>{}),{once:true});
  inp.addEventListener('input',()=>{
    const q=inp.value.trim(), n=++typed, ok=finder(q); close(); if(!ok) return;
    const evs=AE.EVENTS.filter(e=>isLive(e)&&ok(evText(e))).slice(0,5);
    const cats=AE.CATEGORIES.filter(c=>fold(c.name).includes(fold(q))).slice(0,3);
    const cities=findPlaces(q).slice(0,3);
    box=document.createElement('div'); box.className='suggest';
    box.innerHTML=(evs.length?'<div class="s-label">Events</div>'+evs.map(e=>`<a href="${L.ev(e.id)}"><span class="s-thumb" style="background:linear-gradient(135deg,${e.pal[0]},${e.pal[1]})"></span><span>${esc(e.title)}<small>${fmtDate(e.date)} · ${esc(e.cityName)}</small></span></a>`).join(''):'')
      +'<div data-tss></div>'
      +(cats.length&&onSearch?.pick?'<div class="s-label">Categories</div>'+cats.map(c=>`<a href="#whatsOn" data-pickcat="${c.slug}"><span style="font-size:20px">${c.emo}</span>${c.name}</a>`).join(''):'')
      +(cities.length?'<div class="s-label">Cities</div>'+cities.map(c=>`<a href="${esc(L.city(c.slug))}"><i class="fa fa-map-marker" style="color:var(--brand-dark);width:20px;text-align:center"></i><span>${esc(c.name)}<small>${esc(c.country)}</small></span></a>`).join(''):'')
      +`<a href="${onSearch?'#whatsOn':esc(L.search(q))}" data-insearch><i class="fa fa-search" style="width:20px;text-align:center;color:#888"></i><span>${onSearch?'See events for':'Search for'} "<b>${esc(q)}</b>"</span></a>`;
    if(onSearch) $('[data-insearch]',box).onclick=e=>{e.preventDefault();close();onSearch(q)};
    $$('[data-pickcat]',box).forEach(a=>a.onclick=e=>{e.preventDefault();close();inp.value='';onSearch.pick(a.dataset.pickcat)});
    box.onmousedown=e=>e.preventDefault();   // the cursor stays in the search box, so the list is still there for the click
    inp.after(box);   // right behind the search box, so Tab goes to the suggestions first
    // trade shows come from the worker a moment later (the first time, once the list is in)
    if(q.length>1) tsAsk('search',{q,n:4}).then(({shows})=>{ const at=n===typed&&box&&$('[data-tss]',box); if(!at||!shows.length) return;
      at.innerHTML='<div class="s-label">Trade shows</div>'+shows.map(x=>tsDecode(x)).map(e=>`<a href="event.html?id=ts-${e.id}"><i class="fa fa-building-o" style="width:20px;text-align:center;color:var(--accent)"></i><span>${esc(tsName(e.name))}<small>${tsDates(e)} · ${esc([e.city,e.country].filter(Boolean).join(', '))}</small></span></a>`).join(''); }).catch(()=>{});
  });
  // Tab and the arrow keys go through the suggestions; they close once the focus is somewhere else
  form.addEventListener('focusout',()=>setTimeout(()=>{ if(box&&![inp,box].some(x=>x.contains(document.activeElement))) close(); },180));
  form.addEventListener('keydown',e=>{ if(!box) return; const step={ArrowDown:1,ArrowUp:-1}[e.key];
    if(e.key==='Escape'){ e.stopPropagation(); close(); inp.focus(); }
    else if(step){ const l=[inp,...$$('a',box)], i=l.indexOf(document.activeElement); if(i<0) return; e.preventDefault(); l[(i+step+l.length)%l.length].focus(); } });
  form.addEventListener('submit',e=>{e.preventDefault(); close();
    if(onSearch) onSearch(inp.value.trim()); else if(inp.value.trim()) location.href=L.search(inp.value.trim())});
}

/* ---------- footer ---------- */
function renderFooter(){
  const f=$('#ftr'); if(!f) return;
  const li=(t,h)=>`<li><a href="${h}">${t}</a></li>`;
  f.className='ftr';
  /* footer as the page's last section: brand + three link columns on the page background, then one slim bar.
     No second logo row, no repeat of the header's Create button, no giant wordmark. Every link from the old
     footer is still here: tools sit with the organiser links, company pages get their own column. */
  f.innerHTML=`<div class="wrap ftr-in">
    <div class="ftr-brand"><a href="${L.home}">${LOGO}</a>
      <p class="tag">Concerts, festivals and trade shows, from your neighbourhood to the world’s biggest convention halls.</p></div>
    <nav class="ftr-cols" aria-label="Footer">
      <div><h2>Discover</h2><ul>${li('Events for You',L.foryou)+li('Trade Shows & Expos','tradeshows.html')+li('Virtual Events','online.html')+li('My Calendar','calendar.html')+li('Get Event Updates','subscribe.html')}</ul></div>
      <div><h2>For organisers</h2><ul>${li('List Your Event',L.create)+li('Promote Your Event',L.promote)+li('Ticketing',L.ticketing)+li('Pricing',L.pricing)+li('QR Code Generator','qr-code-generator.html')+li('Trackable Link Generator','utm-builder.html')}</ul></div>
      <div><h2>Company</h2><ul>${li('About','about.html')+li('Careers','careers.html')+li('Contact','contact.html')+li('Blog',L.info('blog'))}</ul></div>
    </nav></div>
  <div class="bottom"><div class="wrap"><span>© ${new Date().getFullYear()} Allura Events</span>
    <ul class="ftr-legal">${li('Terms','terms.html')+li('Privacy','privacy.html')+li('Cookies','cookies.html')}</ul>
    <a href="#" id="toTop" class="ftr-top" aria-label="Back to top"><i class="fa fa-angle-up"></i></a></div></div>`;
  $('#toTop').onclick=e=>{e.preventDefault();scrollTo({top:0,behavior:'smooth'})};
}

/* ---------- global delegated events ---------- */
document.addEventListener('click',e=>{
  if(e.target.closest('[data-reload]')) return location.reload();   // "Try again" where something didn't load
  const ext=e.target.closest('[data-ext]');
  if(ext){e.preventDefault();toast('External link — placeholder','fa-external-link');return}
  const sv=e.target.closest('[data-save]');
  if(sv){e.preventDefault();requireAuth(()=>{
    const id=sv.dataset.save; let s=saved(); const on=!s.includes(id);
    s = on? [...s,id] : s.filter(x=>x!==id); store.set('saved',s);
    $$(`[data-save="${id}"]`).forEach(b=>{b.classList.toggle('on',on);if(b.hasAttribute('aria-pressed'))b.setAttribute('aria-pressed',on);const i=$('i',b); if(i&&i.className.includes('star')) i.className='fa fa-star'+(on?'':'-o')});
    toast(on?'Added to your interested events':'Removed from interested events', on?'fa-star':'fa-star-o');
  })}
});

/* ---------- reusable blocks ---------- */
const storeBadges = (ref)=>`<a class="store-badge" href="${EXT}"><i class="fa fa-play"></i><span><small>Get it on</small><b>Google Play</b></span></a>
  <a class="store-badge" href="${EXT}"><i class="fa fa-apple"></i><span><small>Download on the</small><b>App Store</b></span></a>`;
/* organiser call to action: one panel, one promise, one button; the three steps on the right are the real
   create / promote / ticketing pages (claims match the pricing page: free to list, organisers keep 100%) */
const hostBand = ()=>`<section class="sec host-cta"><div class="wrap"><div class="hc-panel">
  <div class="hc-copy"><div class="sec-label">For organisers</div><h2>Hosting an event? Let’s fill the room.</h2>
    <p>List it free in minutes and put it in front of people already looking in your city.</p>
    <div class="hc-act"><a class="btn btn-white btn-lg" href="${L.create}">List your event ↗</a><a class="hc-link" href="${L.pricing}">See pricing <i class="fa fa-arrow-right" aria-hidden="true"></i></a></div></div>
  <ol class="hc-steps">${[['Create','Publish your event page in minutes.',L.create],['Promote','Reach the audience most likely to attend.',L.promote],['Sell','Ticketing built in, free for organisers.',L.ticketing]].map(([t,d,h],i)=>`<li><a href="${h}"><span class="hc-n">0${i+1}</span><span class="hc-t"><b>${t}</b><small>${d}</small></span><i class="fa fa-arrow-right" aria-hidden="true"></i></a></li>`).join('')}</ol>
  </div></div></section>`;
const appSection = ()=>`<section class="app-sec"><div class="wrap"><div>
  <h2><span class="a">Discover Events</span> <span class="b">anywhere, anytime</span></h2>
  <p>Download the Allura Events app to never miss out the best events near you!</p>
  <div class="qr-row"><div class="qr" title="Scan to open this site on your phone"><img src="assets/brand/site-qr.svg" width="78" height="78" alt="QR code that opens Allura Events on your phone"></div>${storeBadges()}</div></div>
  <div class="phones"><div class="phone"><div class="scr"><b style="font-size:11px">What's hot in ${esc(currentCity().name)}</b><div class="bar" style="margin-top:8px"></div>${AE.EVENTS.slice(0,4).map(e=>`<div class="tile" style="background:linear-gradient(135deg,${e.pal[0]},${e.pal[1]})"></div>`).join('')}</div></div>
  <div class="phone"><div class="scr"><div class="bar"></div>${AE.EVENTS.slice(5,9).map(e=>`<div class="tile" style="background:linear-gradient(135deg,${e.pal[0]},${e.pal[1]})"></div>`).join('')}</div></div></div></div></section>`;
/* reviews: static grid (no scrolling). Photos are free Unsplash trade show images used as PLACEHOLDERS — see AE.REVIEWS in data.js */
function moments(){
  const R=AE.REVIEWS, src=(id,w)=>`https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=60`;
  const who=(r,i)=>`<div class="rv-who"><i style="background:${faceColors[i%6]}">${esc(r.name[0])}</i><span><b>${esc(r.name)}</b><small>${esc(r.ev)}</small></span></div>`;
  const stars='<div class="rv-stars" role="img" aria-label="Rated 5 out of 5">★★★★★</div>';
  const photo=(r,i)=>`<figure class="rv-card rv-photo"><img src="${src(r.img,600)}" alt="${esc(r.alt)}" loading="lazy" decoding="async"><figcaption>${who(r,i)}</figcaption></figure>`;
  const quote=(r,i)=>`<blockquote class="rv-card rv-quote">${stars}<p>“${esc(r.quote)}”</p>${who(r,i+3)}</blockquote>`;
  const f=R.featured, P=R.photos, Q=R.quotes;
  const cells=[photo(P[0],0),quote(Q[0],0),quote(Q[1],1),photo(P[1],1),photo(P[2],2),quote(Q[2],2),photo(P[3],3),quote(Q[3],3)];
  return `<section class="moments rv" aria-labelledby="rvTitle"><div class="wrap">
    <div class="rv-head"><h2 class="moments-h" id="rvTitle">Loved by millions. Lived on Allura Events</h2><p class="lead">Exhibitors, visitors and organisers on finding their next show.</p>
      <div class="rv-score"><span class="rv-stars">★★★★★</span><b>4.9</b><small>average from attendee reviews</small></div></div>
    <div class="rv-grid">
      <figure class="rv-card rv-feature"><img src="${src(f.img,960)}" srcset="${src(f.img,640)} 640w, ${src(f.img,960)} 960w" sizes="(max-width:900px) 92vw, 60vw" alt="${esc(f.alt)}" loading="lazy" decoding="async">
        <figcaption>${stars}<p>“${esc(f.quote)}”</p>${who(f,4)}</figcaption></figure>
      ${cells.join('')}
    </div></div></section>`;
}

/* =================== PAGES =================== */
const P = {};

/* home = hero + the current city's events (city.html is gone; it redirects to the trade show search). Lean on purpose:
   find an event ("What's on" search with category/date/price filters, trade shows, other cities),
   see what others say (reviews) or list one (host band). */
/* real allevents.in events (assets/live-events.js) win; demo events are the fallback when a city has no data file */
const cityList = c=>{const live=(AE.LIVE||{})[c.slug]; if(live) return [...AE.EVENTS.filter(e=>e.mine&&e.city===c.slug),...live];   /* loaded: real events and the visitor's own only, even when there are none */  const evs=AE.EVENTS.filter(e=>e.city===c.slug);return evs.length?evs:AE.EVENTS.slice(0,12)};
P.home = ()=>{
  const c=currentCity();
  const others = AE.CITIES.filter(x=>x.slug!=='online' && x.slug!==c.slug);
  const near = [...others.filter(x=>x.country===c.country),...others.filter(x=>x.country!==c.country)].slice(0,4);
  const near6 = [...others.filter(x=>x.country===c.country),...others.filter(x=>x.country!==c.country)].slice(0,6);
  const lbl=t=>`<div class="sec-label">${t}</div>`;
  const SLIDES=['hero-street','slide-skyline','slide-capital'];
  return `<section class="hero hero-v2"><div class="hero-slides">${SLIDES.map((s,i)=>{const u=`assets/media/${s}${matchMedia('(max-width: 900px)').matches?'-m':''}.webp`;return i?`<div class="hero-slide" data-bg="${u}"></div>`:`<div class="hero-slide is-active" style="background-image:url(${u})"></div>`}).join('')}</div><div class="hero-scrim"></div>
    <div class="hero-inner"><div class="hero-copy">
      <h1>Find your next <br><em>great event</em>, anywhere.</h1>
      <form class="hs" id="heroSearch" role="search" aria-label="Search events and trade shows">
        <div class="hs-main"><i class="fa fa-search" aria-hidden="true"></i><input name="q" id="hsQ" placeholder="Search concerts, trade shows, venues…" autocomplete="off" aria-label="What are you looking for?">
          <div class="hs-loc"><button type="button" class="hs-locbtn" id="hsLoc" aria-haspopup="dialog" aria-expanded="false"><i class="fa fa-map-marker" aria-hidden="true"></i><span class="sr-only">Location: </span><span id="hsLocName">${esc(c.name)}</span><i class="fa fa-angle-down"></i></button><div class="hs-pop" id="hsPop" hidden></div></div>
          <button class="hs-go" type="submit" aria-label="Search"><span>Search</span> <i class="fa fa-arrow-right"></i></button></div>      </form>
      </div>
      <div class="hero-foot">
        <ul class="hero-stats" id="heroStats" aria-label="Allura Events in numbers">${[['tsN','Upcoming trade shows'],['ctyN','Countries'],['cityN','Cities'],['indN','Industries']].map(([id,l])=>`<li><b id="${id}">—</b><span>${l}</span></li>`).join('')}</ul>
        <div class="hero-dots" role="group" aria-label="Background photo">${SLIDES.map((s,i)=>`<button type="button" class="${i?'':'is-active'}" aria-label="Show photo ${i+1} of ${SLIDES.length}"></button>`).join('')}</div>
      </div></div></section>
    <section class="sec spotlight-sec" id="spotlight"></section>
    <section class="sec wo bg-2"><div class="wrap">${lbl(esc(c.name))}<h2 class="sec-title" id="whatsOn">What's on in ${esc(c.name)}</h2>
      <div class="wo-cats" id="woCats" role="group" aria-label="Category">${AE.SCENE.map(x=>`<button type="button" class="wo-cat${x.slug==='all'?' on':''}" data-cat="${x.slug}" aria-pressed="${x.slug==='all'}"><span aria-hidden="true">${x.emo}</span>${esc(x.name)}</button>`).join('')}</div>
      <div class="wo-meta"><p class="wo-count" id="woCount" aria-live="polite"></p><div class="wo-chips" id="woChips"></div></div>
      <div id="sceneGrid"></div>
      <div class="btn-center"><a class="btn btn-outline" id="woMore" href="${L.city(c.slug)}" style="border-radius:3px;min-width:180px">See trade shows in ${esc(c.name)} ↗</a></div></div></section>
    <section class="sec bg-1 home-ts"><div class="wrap">${lbl('Trade shows')}<h2 class="sec-title">Upcoming trade shows &amp; expos <a class="more" href="tradeshows.html">See all ↗</a></h2><div id="homeTs" class="ts-home"></div></div></section>
    <section class="sec cities-sec"><div class="wrap">${lbl('Explore')}<h2 class="sec-title">Explore cities &amp; countries</h2>
      <div class="cx-grid">
        <div class="cx-panel"><div class="cx-ph"><span class="cx-ic"><i class="fa fa-map-marker" aria-hidden="true"></i></span><h3>Cities</h3><a href="${L.locations}">Search all cities <i class="fa fa-arrow-right" aria-hidden="true"></i></a></div>
          <ol class="cx-list" id="homeCityList">${near6.map((x,i)=>`<li><a href="${L.city(x.slug)}"><span class="cx-n">${String(i+1).padStart(2,'0')}</span><span class="cx-name">${esc(x.name)}<small>${esc(x.country)}</small></span><span class="cx-c">${fmtN(x.count)}+ events</span><i class="fa fa-angle-right" aria-hidden="true"></i></a></li>`).join('')}</ol></div>
        <div class="cx-panel" id="homeCountries" hidden><div class="cx-ph"><span class="cx-ic"><i class="fa fa-globe" aria-hidden="true"></i></span><h3>Countries</h3><a href="tradeshows.html" id="homeCountryAll">All countries <i class="fa fa-arrow-right" aria-hidden="true"></i></a></div>
          <ol class="cx-list" id="homeCountryList"></ol></div>
      </div></div></section>
    ${moments()}
    ${hostBand()}`;
};
/* home "What's on" = results for the hero search. Filters live in the hero bar (type, location, category, date, price);
   this section only shows what's active as removable chips, so nothing is repeated. Returns search(state). */
const HS_EV_DATES=[['','Any date'],['today','Today'],['tomorrow','Tomorrow'],['weekend','This weekend'],['week','This week'],['month','This month']];
const HS_TS_MONTHS=()=>{const o=[['','Any month']],d=new Date();d.setDate(1);for(let i=0;i<9;i++){o.push([d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0'),MON[d.getMonth()]+' '+d.getFullYear()]);d.setMonth(d.getMonth()+1)}return o};
function whatsOn(home){
  const PER=8, S={term:'',cat:'all',date:'',price:'',city:home};
  // what was searched is kept with this visit to the page: there again after Back or a reload, gone on a fresh visit or with another home city
  // (the browser also keeps it when someone on this page clicks the logo: that is a fresh visit)
  const was=performance.getEntriesByType('navigation')[0]?.type!=='navigate'&&history.state?.wo; if(was&&was.home===home.slug) Object.assign(S,was.S);
  const keep=()=>history.replaceState({...history.state,wo:{home:home.slug,S:{...S,city:{slug:S.city.slug,name:S.city.name,country:S.city.country,amb:S.city.amb}}}},'');
  const count=n=>`${fmtN(n)} trade show${n===1?'':'s'}`;
  const run=()=>{
    const c=S.city, ok=finder(S.term);
    $('#whatsOn').textContent=`What's on in ${c.name}`; $('#whatsOn').previousElementSibling.textContent=c.slug===home.slug?`${c.name} · your city`:c.name;
    const more=$('#woMore'), p=new URLSearchParams({city:c.name}); if(S.term) p.set('q',S.term);
    if(c.amb) p.set('country',c.country);
    more.href='tradeshows.html?'+p; more.textContent=S.term?`See trade shows for “${S.term}” in ${c.name} ↗`:`See trade shows in ${c.name} ↗`;
    // the city's real events are still downloading (live-events.js): say so, rather than flash the demo events
    if(AE.loadLiveCity&&!AE.LIVE[c.slug]){
      AE.loadLiveCity(c.slug,c.country?c:null).then(()=>{if(S.city===c) run()});
      $('#sceneGrid').innerHTML='<div class="empty"><i class="fa fa-spinner fa-spin"></i>Loading events…</div>'; $('#woCount').textContent=''; return; }
    const base=cityList(c).filter(isLive); let l=base;
    if(S.cat!=='all') l=l.filter(e=>AE.matchCat(e,S.cat));
    if(ok) l=l.filter(e=>ok(evText(e)));
    l=filterEvents(l,S.date,S.price,'date');
    const chips=[];
    if(S.term) chips.push(['term',`“${S.term}”`]);
    if(S.date) chips.push(['date',HS_EV_DATES.find(d=>d[0]===S.date)[1]]);
    if(S.price) chips.push(['price',S.price==='free'?'Free':'Paid']);
    if(c.slug!==home.slug) chips.push(['city',c.name]);
    const plain=!S.term&&!S.date&&!S.price&&S.cat==='all', ts=plain&&(AE.LIVE_TS||{})[c.slug];
    const only=ts&&l.length&&l.every(e=>e.ts), tba=ts&&!l.length&&ts.n>0;   // a city with no other events: its next trade shows; or only shows whose dates aren't out yet
    $('#sceneGrid').innerHTML=l.length?grid(l.slice(0,PER)):`<div class="empty"><i class="fa fa-${tba?'calendar-o':'search'}"></i>${
      tba?`<a href="${esc(more.href)}">${count(ts.n)}</a> ${ts.n===1?'is':'are'} coming up in ${esc(c.name)}. The exact dates are still to be announced.`
      :base.length?'No events match these filters. Try another date or category.':`Nothing listed in ${esc(c.name)} yet. Try a city nearby.`}</div>`;
    $$('#woCats [data-cat]').forEach(b=>{const k=b.dataset.cat, on=k===S.cat;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on);b.hidden=!on&&k!=='all'&&!base.some(e=>AE.matchCat(e,k))});
    $('#woCount').textContent=only?`Next ${Math.min(PER,l.length)} of ${count(ts.n)}`:tba?`${count(ts.n)} coming up`:`${fmtN(l.length)} event${l.length===1?'':'s'}${plain?' coming up':' matching'}`;
    $('#woChips').innerHTML=chips.map(([k,v])=>`<button type="button" class="wo-chip" data-rm="${k}" aria-label="Remove filter ${esc(v)}">${esc(v)} <i class="fa fa-times"></i></button>`).join('')+(chips.length>1?'<button type="button" class="wo-reset" data-rm="all">Clear all</button>':'');
    $$('#woChips [data-rm]').forEach(b=>b.onclick=()=>{const k=b.dataset.rm, i=$$('#woChips [data-rm]').indexOf(b); if(k==='all'||k==='term')S.term=''; if(k==='all')S.cat='all'; if(k==='all'||k==='date')S.date=''; if(k==='all'||k==='price')S.price=''; if(k==='all'||k==='city')S.city=home;
      search.sync(S); keep(); run(); const l=$$('#woChips [data-rm]'); (l[i]||l[l.length-1]||$('#woCats .on')).focus({preventScroll:true}); });   // on to the next chip
  };
  run();
  $$('#woCats [data-cat]').forEach(b=>b.onclick=()=>{S.cat=b.dataset.cat;keep();run()});
  const search=(st,scroll=true)=>{Object.assign(S,st);keep();run();scroll&&$('#whatsOn').scrollIntoView({behavior:'smooth',block:'start'})};
  search.sync=()=>{}; search.state=S;
  return search;
}

/* hero search bar: one focused input, filters you can see, and a location picker
   (your recommended city first, then other cities, or search any city) */
function heroSearch(home, results){
  const f=$('#heroSearch'), q=$('#hsQ'), pop=$('#hsPop'), locBtn=$('#hsLoc'), segs=$$('.hero-copy [data-type]');
  let type='events', city=home;
  const S0={cat:'all',date:'',price:''};
  const paint=()=>{
    segs.forEach(b=>{const on=b.dataset.type===type;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)});
    $('#hsLocName').textContent=city.name; locBtn.classList.toggle('set',city.slug!==home.slug);
    q.placeholder=type==='events'?'Search concerts, parties, venues…':'Search trade shows, industries, organisers…';
  };
  const submit=()=>{
    const term=q.value.trim();
    if(type==='tradeshows'){ const p=new URLSearchParams(); if(term)p.set('q',term); if(city.slug!=='anywhere'){p.set('city',city.name);if(city.amb)p.set('country',city.country)} location.href='tradeshows.html'+(p.toString()?'?'+p:''); return; }
    results({...S0,term,city:city.slug==='anywhere'?home:city});
  };
  results.sync=S=>{q.value=S.term;city=S.city;paint()};
  segs.forEach(b=>b.onclick=()=>{type=b.dataset.type;if(type==='events'&&city.slug==='anywhere')city=home;paint();q.focus()});  /* location popover */
  const item=(x,tag)=>`<button type="button" class="hs-city ${x.slug===city.slug?'on':''}" data-slug="${esc(x.slug)}"><i class="fa ${x.slug==='anywhere'?'fa-globe':'fa-map-marker'}"></i><span>${esc(x.name)}${x.country?`<small>${esc(x.country)}</small>`:''}</span>${tag?`<em>${tag}</em>`:''}</button>`;
  const renderPop=(term='')=>{
    const others=places().filter(x=>x.slug!==home.slug), sameCountry=others.filter(x=>x.country===home.country), rest=others.filter(x=>x.country!==home.country);
    const list=term.trim()?findPlaces(term):null;
    pop.innerHTML=`<div class="hs-pop-search"><i class="fa fa-search"></i><input id="hsCityQ" placeholder="Search any city" value="${esc(term)}" aria-label="Search any city" autocomplete="off"></div>
      <div class="hs-pop-list">${list?(list.slice(0,10).map(x=>item(x)).join('')||`<button type="button" class="hs-city" data-custom="${esc(term.trim())}"><i class="fa fa-search"></i><span>Search events in “${esc(term.trim())}”</span></button>`)
        :`<div class="hs-pop-h">Recommended for you</div>${item(home,'Your city')}
          ${sameCountry.length?`<div class="hs-pop-h">More in ${esc(home.country)}</div>${sameCountry.slice(0,4).map(x=>item(x)).join('')}`:''}
          <div class="hs-pop-h">Popular cities</div>${topPerCountry(rest).slice(0,6).map(x=>item(x)).join('')}
          ${type==='tradeshows'?item({slug:'anywhere',name:'Anywhere',country:''}):''}`}</div>
      <button type="button" class="hs-pop-foot" id="hsSetHome"><i class="fa fa-crosshairs"></i> Change my recommended city</button>`;
    const inp=$('#hsCityQ',pop); inp.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('.hs-city',pop)?.click()}}; inp.oninput=()=>{renderPop(inp.value);const n=$('#hsCityQ',pop);n.focus();n.setSelectionRange(n.value.length,n.value.length)};
    $$('[data-slug]',pop).forEach(b=>b.onclick=()=>{const s=b.dataset.slug;city=s==='anywhere'?{slug:'anywhere',name:'Anywhere'}:(s===home.slug?home:placeOf(s));closePop();paint();if(type==='events')submit()});
    $$('[data-custom]',pop).forEach(b=>b.onclick=()=>{const n=b.dataset.custom;city={slug:slugOf(n),name:titled(n),country:''};closePop();paint();if(type==='events')submit()});
    $('#hsSetHome',pop).onclick=()=>{closePop();cityModal()};
  };
  const openPop=()=>{renderPop();if(!PLACES)loadPlaces().then(()=>{if(!pop.hidden){renderPop($('#hsCityQ',pop)?.value||'');$('#hsCityQ',pop)?.focus()}});pop.hidden=false;locBtn.setAttribute('aria-expanded','true');setTimeout(()=>$('#hsCityQ',pop)?.focus(),0)};
  const closePop=()=>{pop.hidden=true;locBtn.setAttribute('aria-expanded','false')};
  locBtn.onclick=e=>{e.stopPropagation();pop.hidden?openPop():closePop()};
  document.addEventListener('click',e=>{if(!pop.hidden&&!e.target.closest('.hs-loc'))closePop()});
  f.addEventListener('keydown',e=>{if(e.key==='Escape'&&!pop.hidden){e.stopPropagation();closePop();locBtn.focus()}});
  results.sync(results.state);   // what "What's on" shows, also after Back or a reload
  /* typing suggestions stay on the main input; Enter / Search runs the filtered search */
  attachSuggest(f,()=>submit());
}

P.home.after=()=>{
  const home=currentCity(), results=whatsOn(home);
  window.AEPRO&&AEPRO.renderSpotlight($('#spotlight'));
  heroSearch(home,results);
  // background slideshow (6 s per slide); the progress bars in the hero foot jump to a photo and restart the timer
  const sl=$$('.hero-slide'), dots=$$('.hero-dots button'); let i=0, timer;
  const go=n=>{i=(n+sl.length)%sl.length;sl.forEach((s,k)=>s.classList.toggle('is-active',k===i));dots.forEach((d,k)=>{d.classList.toggle('is-active',k===i);d.setAttribute('aria-pressed',k===i)});clearInterval(timer);timer=setInterval(()=>go(i+1),6000)};
  const later=()=>sl.forEach(s=>{if(s.dataset.bg){s.style.backgroundImage=`url(${s.dataset.bg})`;delete s.dataset.bg}});
  if(document.readyState==='complete') setTimeout(later,1500); else addEventListener('load',()=>setTimeout(later,1500),{once:true});
  dots.forEach((d,k)=>d.onclick=()=>{later();go(k)}); go(0);
  // hero numbers: written straight in. (They used to count up over 1.4 s; the trade show number is the page's largest
  // text, so the browser counted its load as finished only when the count stopped.)
  const countUp=(el,n)=>{ el.textContent=fmtN(n); };
  // upcoming trade shows teaser from the daily scan
  /* data/tradeshows-home.json (~15 KB): the numbers, top countries and cities and the next shows, precomputed by the scanner,
     so the home page doesn't download the full 6 MB list (that held the hero numbers, the page's largest paint, for ~50 s on mobile) */
  // index.html preloads this file, so it is usually here already (no cache option: that would skip the preloaded copy)
  fetch('data/tradeshows-home.json').then(r=>{if(!r.ok)throw new Error('no data');return r.json()}).then(d=>{
    const t=new Date().toISOString().slice(0,10), list=d.next.map(x=>tsDecode(x,t)).filter(e=>tsLive(e)&&e.start>=t).slice(0,6);
    const setN=(id,n)=>{const el=$('#'+id); if(el) countUp(el,n)};
    setN('tsN',d.count); setN('ctyN',d.countries); setN('cityN',d.cities); setN('indN',d.industries);
    const cc=d.cc||{};
    /* popular = most upcoming trade shows; both lists lead with the USA */
const US='USA', row=(href,i,name,sub,n)=>`<li><a href="${href}"><span class="cx-n">${String(i+1).padStart(2,'0')}</span><span class="cx-name">${esc(name)}${sub?`<small>${esc(sub)}</small>`:''}</span><span class="cx-c">${fmtN(n)} trade shows</span><i class="fa fa-angle-right" aria-hidden="true"></i></a></li>`;
    const isUSn=k=>/^(usa|united states)$/i.test(k), topC=Object.entries(cc).sort((a,b)=>isUSn(b[0])-isUSn(a[0])||b[1]-a[1]).slice(0,6);
    const cities=d.topCities||[], usC=cities.filter(x=>x.country===US).slice(0,3), intl=cities.filter(x=>x.country!==US).slice(0,6-usC.length);
    const topCity=[...usC,...intl];
    if(topCity.length) $('#homeCityList').innerHTML=topCity.map((x,i)=>row(`tradeshows.html?city=${encodeURIComponent(x.label)}${x.country&&x.country!==US?`&country=${encodeURIComponent(x.raw)}`:''}`,i,x.label,x.country,x.n)).join('');
    if(topC.length){ $('#homeCountryList').innerHTML=topC.map(([k,n],i)=>row(`tradeshows.html?country=${encodeURIComponent(k)}`,i,k,'',n)).join(''); $('#homeCountryAll').firstChild.textContent=`All ${fmtN(Object.keys(cc).length)} countries `; $('#homeCountries').hidden=false; }
    $('#homeTs').innerHTML=list.map(tsRow).join('')||'<div class="empty">Trade show data appears after the first scan.</div>';
    $('#homeTs').closest('section').querySelector('.sec-title').firstChild.textContent=`${fmtN(d.count)} upcoming trade shows & expos `;
  }).catch(()=>{$('#homeTs').closest('section').remove();$('#heroStats')?.remove()});
};
function filterEvents(list, date, price, sort){
  const t=new Date().setHours(0,0,0,0), day=d=>Math.round((new Date(d).setHours(0,0,0,0)-t)/864e5), dw=new Date().getDay();   // 0 = today; below 0: already under way
  // the days each choice stands for; an event of several days, or with several dates, is in when one of them is. This weekend: Friday to Sunday
  const on={today:[0,0],tomorrow:[1,1],week:[0,6],month:[0,29],weekend:dw?[Math.max(0,5-dw),7-dw]:[0,0]}[date];
  if(on) list=list.filter(e=>e.dates?e.dates.some(d=>{ const n=day(dayOf(d)); return n>=on[0]&&n<=on[1]; }):day(e.date)<=on[1]&&day(e.end||e.date)>=on[0]);
  // allevents.in listings don't say what tickets cost, so they match neither price filter
  if(price==='free') list=list.filter(e=>(!e.live||e.priced)&&!e.price);
  if(price==='paid') list=list.filter(e=>(!e.live||e.priced)&&e.price);
  if(sort==='date') list=[...list].sort((a,b)=>a.date-b.date);
  if(sort==='popular') list=[...list].sort((a,b)=>b.interested-a.interested);
  return list;
}
/* a page with a list of events and filters above it. top: what goes between the title and the filters, below: under the list;
   sort: with a menu for the order */
function listingPage(title, sub, {top='',below='',sort=true}={}){
  return `<div class="wrap"><div class="list-head"><h1>${title}</h1><p>${sub}</p></div>${top}
    <div class="filters"><select id="fDate" aria-label="Filter by date"><option value="">Any date</option><option value="today">Today</option><option value="tomorrow">Tomorrow</option><option value="weekend">This weekend</option><option value="week">This week</option><option value="month">This month</option></select>
    <select id="fPrice" aria-label="Filter by price"><option value="">Any price</option><option value="free">Free</option><option value="paid">Paid</option></select>
    <select id="fCat" aria-label="Filter by category"><option value="">All categories</option>${Object.entries(AE.CAT_DEFS).map(([k,v])=>`<option value="${k}">${v.name}</option>`).join('')}</select>
    ${sort?'<select id="fSort" aria-label="Sort by"><option value="">Relevance</option><option value="date">Date</option><option value="popular">Popularity</option></select>':''}</div>
    <h2 class="sr-only">Events</h2><p class="wo-count" id="lcount" role="status"></p><div id="lgrid"></div>${below}</div>`;
}
/* base(): the events to list, or null while they are still loading. per: how many at a time. none: what to show when nothing matches.
   onDraw(filters, number of events): after every change. The filters are kept in the address, for Back and for sharing */
function listingAfter(base, {per=Infinity,none=grid([]),onDraw}={}){
  const F={date:$('#fDate'),price:$('#fPrice'),cat:$('#fCat'),sort:$('#fSort')}, keys=Object.keys(F).filter(k=>F[k]), out=$('#lgrid'); let shown=per;
  keys.forEach(k=>{ const v=qs.get(k); if(v&&[...F[k].options].some(o=>o.value===v)) F[k].value=v; });
  const run=()=>{
    const all=base(), f=Object.fromEntries(keys.map(k=>[k,F[k].value]));
    if(!all){ out.innerHTML='<div class="empty" role="status"><i class="fa fa-spinner fa-spin" aria-hidden="true"></i>Loading events…</div>'; return; }
    // only the categories that make a difference here
    const live=all.filter(isLive); [...F.cat.options].forEach(o=>{ if(!o.value) return; const n=live.filter(e=>AE.matchCat(e,o.value)).length; o.hidden=o.disabled=!o.selected&&(!n||n===live.length); });
    const l=filterEvents(f.cat?live.filter(e=>AE.matchCat(e,f.cat)):live,f.date,f.price,f.sort);
    out.innerHTML=(l.length?grid(l.slice(0,shown)):none)+(l.length>shown?'<div class="btn-center"><button type="button" class="btn btn-outline" id="lMore">Show more events</button></div>':'');
    if(per<Infinity) $('#lcount').textContent=l.length?`${fmtN(l.length)} event${l.length===1?'':'s'}`:'';
    const more=$('#lMore'); if(more) more.onclick=()=>{ const n=shown; shown+=per; run(); $$('.ev-card h3 a',out)[n]?.focus({preventScroll:true}); };   // on with the first new one
    onDraw&&onDraw(f,l.length);
  };
  keys.forEach(k=>F[k].onchange=()=>{ const u=new URL(location.href); keys.forEach(x=>F[x].value?u.searchParams.set(x,F[x].value):u.searchParams.delete(x)); history.replaceState(history.state,'',u); shown=per; run(); });
  run(); return run;
}

P.search = ()=>{ const q=(qs.get('q')||'').trim(); document.title=q?`Search “${q}” | Allura Events`:'Search | Allura Events';
  const form=`<form class="hd-search pg-search" id="pgSearch" role="search" aria-label="Events and trade shows" action="search.html"><i class="fa fa-search" aria-hidden="true"></i><input name="q" value="${esc(q)}" placeholder="Search events, trade shows, cities…" autocomplete="off" aria-label="Search events and trade shows"></form>`;
  return q?listingPage(`Results for “${esc(q)}”`,'Events, trade shows and expos in every city.',{top:form,below:'<section id="tsResults"></section>'})
    :`<div class="wrap"><div class="list-head"><h1>Search</h1><p>Find events, trade shows and expos in every city.</p></div>${form}</div>`; };
P.search.after=()=>{
  attachSuggest($('#pgSearch'));
  const q=(qs.get('q')||'').trim(), ok=finder(q), at=$('#tsResults'); if(!at){ if(matchMedia('(hover: hover)').matches) $('#pgSearch input').focus(); return; }
  const evs=AE.EVENTS.filter(e=>isLive(e)&&ok&&ok(evText(e)));
  // trade shows have no prices and other categories: those menus are only there when events match as well
  if(!evs.length){ $('#fPrice').remove(); $('#fCat').hidden=true; $('#fSort [value=popular]').remove(); }
  let asked='', turn=0, found=-1;   // found: how many trade shows, -1 until the answer is in
  const nothing=(f,n)=>{ if(!found) at.innerHTML=n?'':`<div class="empty"><i class="fa fa-calendar-times-o" aria-hidden="true"></i>Nothing found. Try another word${evs.length||f.date?' or other filters':''}.</div>`; };
  /* the trade shows: asked again only when the date or the order changes */
  const shows=async(f,n)=>{
    $('#app h2.sr-only').hidden=!n;
    const when=f.date==='month'?'30':f.date, sort=f.sort==='date'?'date':'', key=when+'|'+sort; if(key===asked) return nothing(f,n);
    asked=key; found=-1; const mine=++turn; at.innerHTML='<p class="empty"><i class="fa fa-spinner fa-spin" aria-hidden="true"></i>Looking through the trade shows…</p>';
    let r=null; try{ r=await tsAsk('search',{q,n:12,win:dateWin(when),sort}); }catch(e){ console.warn(e); } if(mine!==turn) return;
    if(!r){ asked=''; at.innerHTML=tsFailed(); return; }
    found=r.total; const of=r.local, what=!of?'trade show'+(found===1?'':'s'):of===found?'local event'+(found===1?'':'s'):'trade shows & events', all=new URLSearchParams({q}); if(when) all.set('when',when);
    say(`${fmtN(found)} ${what} found`);
    if(!found) return nothing(f,$('#lgrid .ev-card'));
    at.innerHTML=`<div class="sec-label">${of===found?'Local events':'Trade shows'}</div><h2 class="sec-title">${fmtN(found)} ${esc(what)} matching “${esc(q)}” <a class="more" href="tradeshows.html?${esc(all)}">See all ↗</a></h2>${r.shows.map(x=>tsRow(tsDecode(x))).join('')}`;
  };
  listingAfter(()=>evs,{none:'',onDraw:shows});
};

/* the real online events (live-events.js loads them on this page), with the visitor's own */
P.online = ()=>{document.title='Virtual Events | Allura Events';return listingPage('Virtual Events','Join live-streamed workshops, talks, concerts and more from anywhere.',{sort:false})};
P.online.after=()=>{ const run=listingAfter(()=>AE.loadLiveCity&&!AE.LIVE.online?null:cityList({slug:'online'}),{per:24}); if(AE.loadLiveCity&&!AE.LIVE.online) AE.loadLiveCity('online').then(run); };

/* ---------- For You: scored picks ----------
   Signals: interests (ticked on the page, else inferred from saved + booked events), your city, how soon it is,
   popularity and editor flags. Saved, booked and your own events are left out. Each card says why it was picked. */
const FY_TOP=9, FY_ROW=4;   // rendered counts; CSS trims them to whole rows (see .fy-top / .fy-row)
function fyProfile(){
  const ids=new Set([...saved(), ...store.get('tickets',[]).map(t=>String(t.id))]);
  const liked=AE.EVENTS.filter(e=>ids.has(e.id)), catN={};
  liked.forEach(e=>catN[e.cat]=(catN[e.cat]||0)+1);
  const ticked=store.get('interests',null);
  return {city:currentCity(), ids, catN, ticked, likedN:liked.length, likedCities:new Set(liked.map(e=>e.city)),
    interests:ticked||Object.keys(catN).sort((a,b)=>catN[b]-catN[a])};
}
function fyRank(pool,p){
  const t0=new Date(); t0.setHours(0,0,0,0);
  const maxI=Math.max(1,...AE.EVENTS.map(e=>e.interested)), name=c=>(catOf(c)||{name:c}).name;
  const byI=pool.map(e=>e.interested).sort((a,b)=>b-a), hot=byI[Math.floor(byI.length/4)]||Infinity;   // top quarter counts as "popular"
  return pool.map(e=>{
    const days=Math.max(0,Math.round((e.date-t0)/864e5));
    const here=e.city===p.city.slug, online=e.city==='online', been=p.likedCities.has(e.city);
    const ec=(e.cats||[]).find(c=>p.interests.includes(c))||e.cat, cat=p.interests.includes(ec) ? 3+Math.min(1.5,(p.catN[ec]||0)*.5)+(p.interests[0]===ec?.5:0) : 0;
    const place=here?3:(online||been)?1:0;
    const soon=days<=2?1.5:days<=7?1:days<=14?.5:0;
    const pop=1.5*Math.log(1+e.interested)/Math.log(1+maxI);
    const edit=e.pick?.75:(e.featured||e.trending)?.5:0;
    const why = cat&&here ? ['fa-heart-o',`${name(ec)} in ${p.city.name}`]
      : cat ? ['fa-heart-o',`Because you like ${name(ec)}`]
      : here ? ['fa-map-marker',`${days===0?'Today in':days===1?'Tomorrow in':e.interested>=hot?'Popular in':'In'} ${p.city.name}`]
      : online ? ['fa-globe','Online, join from anywhere']
      : been ? ['fa-map-marker',`You saved events in ${e.cityName}`]
      : days<=2 ? ['fa-clock-o','Happening soon'] : ['fa-fire','Popular right now'];
    return {e, score:cat+place+soon+pop+edit, why:`<div class="ev-why"><i class="fa ${why[0]}" aria-hidden="true"></i> ${esc(why[1])}</div>`};
  }).sort((a,b)=>b.score-a.score);
}
// greedy pick: every repeat of a category costs 0.8, so the top picks aren't one category deep
function fyDiverse(ranked,n){
  const out=[], seen={}, rest=[...ranked];
  while(out.length<n&&rest.length){
    let bi=0, bs=-Infinity; rest.forEach((r,i)=>{const s=r.score-.8*(seen[r.e.cat]||0); if(s>bs){bs=s;bi=i}});
    const [r]=rest.splice(bi,1); seen[r.e.cat]=(seen[r.e.cat]||0)+1; out.push(r);
  }
  return out;
}
P.recommended = ()=>{document.title='Events for You | Allura Events';
  return `<div class="wrap fy"><div class="list-head"><h1>Events for You</h1><p id="fyLead"></p><div class="fy-int" id="fyInt"></div></div><div id="fyBody"></div></div>`};
P.recommended.after=()=>{
  const F={date:qs.get('date')||'',price:'',sort:''};
  const sel=(k,opts)=>`<select data-f="${k}" aria-label="${k==='sort'?'Sort by':'Filter by '+k}">${opts.map(([v,t])=>`<option value="${v}" ${F[k]===v?'selected':''}>${t}</option>`).join('')}</select>`;
  const filters=()=>`<div class="filters">${sel('date',[['','Any date'],['today','Today'],['tomorrow','Tomorrow'],['weekend','This weekend'],['week','This week'],['month','This month']])}${sel('price',[['','Any price'],['free','Free'],['paid','Paid']])}${sel('sort',[['','Relevance'],['date','Date'],['popular','Popularity']])}</div>`;
  const sec=(title,sub,items,cls,right)=>items.length?`<section class="fy-sec"><div class="fy-h"><div><h2>${title}</h2>${sub?`<p>${sub}</p>`:''}</div>${right||''}</div><ul class="ev-grid ${cls||''}">${items.map(r=>card(r.e,'fy',r.why)).join('')}</ul></section>`:'';
  const run=()=>{
    const p=fyProfile(), u=user(), city=esc(p.city.name), first=u?esc((u.name||'').split(' ')[0]):'';
    const basis=[p.likedN?`the ${p.likedN} event${p.likedN===1?'':'s'} you saved or booked`:'', p.ticked&&p.ticked.length?'your interests':'', city].filter(Boolean);
    $('#fyLead').innerHTML = !u ? `Picks for ${city}. <a href="#" id="sgn">Sign in</a> to save events and sharpen them.`
      : basis.length>1 ? `Picked for you${first?', '+first:''}, from ${basis.slice(0,-1).join(', ')} and ${basis.at(-1)}.`
      : `Picked for ${city}${first?', '+first:''}. Tick a few interests or save events to sharpen these.`;
    $('#sgn')&&($('#sgn').onclick=e=>{e.preventDefault();authModal(()=>location.reload())});
    $('#fyInt').innerHTML=`<span class="fy-int-l" id="fyIntL">Your interests</span>${AE.CATEGORIES.map(c=>{const on=p.interests.includes(c.slug);return `<button type="button" class="pill ${on?'on':''}" data-int="${c.slug}" aria-pressed="${on}">${c.emo} ${esc(c.name)}</button>`}).join('')}${p.ticked?'<button type="button" class="fy-reset" id="fyReset">Reset</button>':''}`;
    const ranked=fyRank(filterEvents(AE.EVENTS.filter(e=>isLive(e)&&!p.ids.has(e.id)&&!e.mine),F.date,F.price,''),p);
    let html;
    if(!ranked.length) html=`<section class="fy-sec"><div class="fy-h"><div><h2>${F.date||F.price?'No picks match':'You’re all caught up'}</h2></div>${filters()}</div><div class="empty"><i class="fa fa-calendar-times-o"></i>${F.date||F.price?'Nothing fits these filters. <button type="button" class="fy-reset" id="fyClear">Clear filters</button>':'You’ve saved or booked everything we have right now. New events are added regularly.'}</div></section>`;
    else if(F.sort){
      const l=[...ranked].sort(F.sort==='date'?(a,b)=>a.e.date-b.e.date:(a,b)=>b.e.interested-a.e.interested).slice(0,24);
      html=sec(F.sort==='date'?'Your picks, soonest first':'Your picks, most popular first','',l,'',filters());
    } else {
      const top=fyDiverse(ranked,FY_TOP), used=new Set(top.map(r=>r.e.id)), ic=p.interests[0];
      // a row needs at least 2 cards; a lone leftover stays available for the next row (and under Date / Popularity)
      const take=(f,by)=>{const l=ranked.filter(r=>!used.has(r.e.id)&&f(r.e)).sort(by||(()=>0)).slice(0,FY_ROW); if(l.length<2) return []; l.forEach(r=>used.add(r.e.id)); return l};
      const near=take(e=>e.city===p.city.slug,(a,b)=>a.e.date-b.e.date);
      const like=ic?take(e=>(e.cats||[e.cat]).includes(ic)):[];
      const pop=take(e=>e.city!==p.city.slug,(a,b)=>b.e.interested-a.e.interested);
      html=sec('Top picks',p.interests.length?'Ranked by your interests, your city and what’s on soon.':'Ranked by your city, what’s on soon and what’s popular.',top,'fy-top',filters())
        +sec(`More in ${city}`,'Soonest first.',near,'fy-row')
        +(ic?sec(`More ${esc((catOf(ic)||{name:ic}).name)}`,'Your top interest.',like,'fy-row'):'')
        +sec(`Popular beyond ${city}`,'The biggest draws in other cities.',pop,'fy-row');
    }
    $('#fyBody').innerHTML=html;
    $$('#fyBody [data-f]').forEach(x=>x.onchange=()=>{F[x.dataset.f]=x.value; run(); $(`#fyBody [data-f="${x.dataset.f}"]`)?.focus()});
    $('#fyClear')&&($('#fyClear').onclick=()=>{F.date=F.price=F.sort='';run()});
    $$('#fyInt [data-int]').forEach(b=>b.onclick=()=>{const k=b.dataset.int, cur=fyProfile().interests;
      store.set('interests',cur.includes(k)?cur.filter(x=>x!==k):[...cur,k]); run(); $(`#fyInt [data-int="${k}"]`)?.focus()});
    $('#fyReset')&&($('#fyReset').onclick=()=>{store.set('interests',null);run()});
  };
  run();
};

/* ---------- event page ---------- */
// an address without an id, or with one we don't have (an old or mistyped link, or an event created in someone else's browser),
// says so instead of showing a different event
const evOf=()=>AE.EVENTS.find(x=>x.id===qs.get('id'));
P.event = ()=>{
  const e=evOf();
  if(!e){ document.title='Event not found | Allura Events';
    return `<div class="wrap"><div class="empty gone"><i class="fa fa-calendar-times-o" aria-hidden="true"></i><h1>This event isn’t listed any more</h1><p>It may have ended, the link may be incomplete, or it was created in another browser.</p><a class="btn btn-primary" href="${L.home}">See what’s on</a></div></div>`; }
  document.title=`Attend ${e.title} in ${e.cityName} on ${fmtLong(e.date)} | Allura Events`;
  const comments=store.get('comments_'+e.id,[]);
  const s=saved().includes(e.id);
  const related=AE.EVENTS.filter(x=>x.id!==e.id&&(x.city===e.city||x.cat===e.cat)).slice(0,4);
  const C=e.cats&&e.cats.length>1?{name:e.cats.map(k=>(catOf(k)||{name:k}).name).join(', ').replace(/, ([^,]*)$/,' and $1')}:catOf(e.cat)||{name:'Events'};
  const left=datesLeft(e), mine=e.mine, when=e.time+(mine||/^1[01]:\d\d PM/.test(e.time)?'':' to 10:00 PM');   // mine: made with "Create an event" in this browser
  return `<div class="sticky-ev" id="stickyEv"><div class="wrap"><div class="th" style="background:linear-gradient(135deg,${e.pal[0]},${e.pal[1]})"></div><div><b>${esc(e.title)}</b><span><i class="fa fa-calendar-o"></i> ${fmtDate(e.date)} • ${when}</span></div>
    <div class="right"><button class="star-btn ${s?'on':''}" data-save="${e.id}" aria-label="Save event" aria-pressed="${s}" style="position:static;box-shadow:none"><i class="fa fa-star${s?'':'-o'}"></i></button><button class="star-btn" data-share aria-label="Share event" style="position:static;box-shadow:none"><i class="fa fa-share-square-o"></i></button><button class="btn btn-ticket" data-tickets>Tickets</button></div></div></div>
  <div class="wrap">
    <div class="ev-banner"><div class="blur" style="background:linear-gradient(135deg,${e.pal[0]},${e.pal[1]})"></div><div class="main">${cover(e,true)}</div></div>
    <div class="ev-layout"><div>
      ${!isLive(e)?`<div class="ended-note"><i class="fa fa-calendar-times-o"></i> This event has ended and no longer appears in listings. <a href="${L.home}" style="color:var(--accent);margin-left:auto">See what's on now ↗</a></div>`:''}
      ${mine?`<div class="demo-pay"><i class="fa fa-info-circle"></i><span><b>Demo mode.</b> This event is saved in this browser only, so other people can’t open this page yet.</span></div>`:''}
      ${e.pick?`<span class="ev-pickbadge">🏆 Editor's pick in ${esc(e.cityName)}</span>`:''}
      <h1 class="ev-title">${esc(e.title)}</h1>
      <div class="ev-host"><span class="hav" style="background:${e.pal[1]};color:#fff">${e.host[0]}</span>${esc(e.host)} <i class="fa fa-check-circle ver"></i></div>
      <div class="ev-actions"><button class="btn btn-outline ${s?'on':''}" data-save="${e.id}" id="intBtn"><i class="fa fa-star${s?'':'-o'}"></i> I'm Interested</button><button class="btn btn-outline" data-share><i class="fa fa-share-square-o"></i> Share Event</button><button class="btn btn-outline" id="calBtn"><i class="fa fa-plus"></i> Add to Calendar</button></div>
      <div class="ev-sec"><h2>Date & Location</h2>
        <div class="ev-row"><i class="fa fa-calendar-o"></i><div><div>${fmtLong(e.date)} • ${when} ${esc(mine&&e.zone||'(Local time)')}</div>${left.length>1?`<div class="sub">All dates</div><div class="ev-dates">${left.map(d=>`<span>${fmtDate(dayOf(d))}</span>`).join('')}</div>`:''}</div></div>
        <button class="link-btn" id="calBtn2">Add to Calendar <i class="fa fa-angle-down"></i></button>
        <div class="ev-row"><i class="fa fa-map-marker"></i><div><div>${esc(e.venue)}</div><div class="sub">${esc(e.address)}</div></div></div>
        ${e.city==='online'?'':mine?`<a class="link-btn" href="${esc(mapLink(e.venue==='TBA'?'':e.venue,e.cityName,e.country))}" target="_blank" rel="noopener noreferrer">View on map <i class="fa fa-map-o"></i></a>`:`<button class="link-btn" data-ext="1">View on map <i class="fa fa-map-o"></i></button>`}</div>
      <div class="ev-sec"><h2>Event photos & videos</h2><div class="photos">${[0,1,2].map(i=>`<div data-photo style="background:linear-gradient(${120+i*40}deg,${e.pal[i%2]},${e.pal[(i+1)%2]})"></div>`).join('')}</div></div>
      <div class="ev-sec"><h2>About the event</h2><div class="about clamp" id="about"><b>${esc(e.title.toUpperCase())}</b><br>${mine?`${e.desc?esc(e.desc).replace(/\n/g,'<br>'):'The organiser hasn’t added a description yet.'}<br><br>🎟️ ${e.price?`Tickets from ${money(e,e.price)}`:'Free entry'}`:`A ${esc(C.name.toLowerCase())} experience in the heart of ${esc(e.cityName)}.<br><br>
        Join ${esc(e.host)} for an unforgettable ${e.time.includes('PM')?'evening':'day'} at ${esc(e.venue)}. Expect great company, a buzzing atmosphere and plenty of moments worth sharing.<br><br>
        🎉 Doors open 30 minutes before start<br>🎟️ ${e.price?`Tickets from ${money(e,e.price)}`:'Free entry — RSVP recommended'}<br>📍 ${esc(e.address)}<br><br>
        Whether you're coming with friends or flying solo, this is one of ${esc(e.cityName)}'s most-loved ${esc(C.name.toLowerCase())} events this season. Spaces are limited, so save your spot early!<br><br>
        Also check out <a href="${L.home}" style="color:var(--link)">what's on</a> and <a href="${L.city(e.city)}" style="color:var(--link)">trade shows in ${esc(e.cityName)}</a>.`}</div>
        <button class="link-btn" style="margin-left:0" id="readMore">Read more <i class="fa fa-angle-down"></i></button>
        <div class="interest-bar">${faces(+e.id)}<span>${e.interested?`${e.interested}+ people are Interested in this event,`:'Interested in this event?'} <b>How about you?</b></span><span style="margin-left:auto;display:flex;gap:14px"><button data-save="${e.id}"><i class="fa fa-check"></i> Yes</button><button id="noBtn"><i class="fa fa-times"></i> No</button></span></div></div>
      <div class="ev-sec"><h2 style="display:flex;justify-content:space-between">What's your take on this event? <small style="font-size:12px;font-weight:400;color:var(--muted)" id="rCount"></small></h2>
        <div class="reacts" id="reacts"></div>
        <form class="comment-box" id="cForm"><span class="avatar"><i class="fa fa-user"></i></span><textarea id="cText" aria-label="Your comment" placeholder="Ask a question, share your thoughts, or start discussion..."></textarea><button class="btn btn-primary" style="height:32px;font-size:13px">Post Comment</button></form>
        <div class="comments" id="comments">${comments.map(cm=>`<div class="c"><span class="avatar">${esc(cm.n[0])}</span><div><b>${esc(cm.n)}</b><small>${esc(cm.t)}</small><p>${esc(cm.x)}</p></div></div>`).join('')}</div></div>
      <div class="ev-sec faq"><h2>Frequently Asked Questions</h2>${[['When is '+e.title+'?',left.length>1?`On ${left.length} dates, the next one is ${fmtLong(e.date)} at ${e.time}.`:fmtLong(e.date)+' at '+e.time+'.'],['Where is it happening?',e.address],['How much are tickets?',e.price?`Tickets start at ${money(e,e.price)}.`:'This is a free event.'],...(mine?[]:[['Is there an age limit?','All ages welcome unless stated otherwise by the host.']])].map(f=>`<details><summary>${esc(f[0])}</summary><p>${esc(f[1])}</p></details>`).join('')}</div>
      <section class="sec"><h2 class="sec-title">You may also like</h2>${grid(related)}</section>
    </div>
    <aside>
      <div class="side-card"><div class="reserve-top">Reserve your spot<span class="icons"><button data-save="${e.id}" aria-label="Save event" class="${s?'on':''}"><i class="fa fa-star${s?'':'-o'}"></i></button><button data-share aria-label="Share event"><i class="fa fa-share-square-o"></i></button></span></div>
        <button class="btn btn-ticket btn-block" data-tickets style="height:40px">Tickets</button>
        ${e.interested?`<div class="going">${faces(+e.id+2)}<a href="#" id="whoGoing">See who's going <i class="fa fa-long-arrow-right"></i></a></div>
        <b style="color:var(--head);font-size:14px">${e.interested}+ people are going</b><p class="muted" style="margin:6px 0 0">Join ${esc(C.name.toLowerCase())} fans from ${esc(e.cityName)} attending this event</p>`:'<p class="muted" style="margin:14px 0 0">Be the first to reserve a spot.</p>'}
        <div class="ask-ai"><i class="fa fa-magic"></i> Ask AI if this event suits you</div>
        <div class="ai-row"><button data-ext="1"><i class="fa fa-comments-o"></i> ChatGPT</button><button data-ext="1"><i class="fa fa-google"></i> Google AI</button></div></div>
      <div class="side-card"><h3>Host Details</h3><div class="host-mini"><span class="hav" style="background:${e.pal[0]};color:#fff">${e.host[0]}</span>${esc(e.host)} <i class="fa fa-check-circle" style="color:var(--link)"></i><i class="fa fa-angle-right chev"></i></div>
        <div class="host-btns"><button class="btn btn-outline" id="followBtn"><i class="fa fa-plus"></i> Follow</button><button class="btn btn-outline" id="msgBtn"><i class="fa fa-comment-o"></i> Message</button></div></div>
      <div class="side-card"><h3>More in ${esc(e.cityName)}</h3>
        <a class="btn btn-outline btn-block" href="${L.city(e.city)}" style="height:34px;font-weight:400;margin-top:10px">Trade shows in ${esc(e.cityName)} ↗</a></div>
      <div class="small-btns"><button class="btn btn-outline" id="curBtn"><i class="fa fa-list"></i> Add to Curated List</button><button class="btn btn-outline" id="repBtn"><i class="fa fa-flag-o"></i> Report event</button></div>
    </aside></div></div>`;
};
P.event.after=()=>{
  const e=evOf(); if(!e) return;
  const st=$('#stickyEv'); addEventListener('scroll',()=>st.classList.toggle('show',scrollY>520),{passive:true});
  $$('[data-share]').forEach(b=>b.onclick=()=>shareModal(e));
  $$('[data-tickets]').forEach(b=>b.onclick=()=>ticketModal(e));
  const cal=()=>{const m=modal(`<div class="modal-h">Add to Calendar</div><div class="modal-b"><div class="explore-list">${['Google Calendar','Outlook','Yahoo Calendar'].map(x=>`<a href="${EXT}"><i class="fa fa-calendar"></i>${x}</a>`).join('')}<a href="#" id="ics"><i class="fa fa-download"></i>Download .ics file</a></div></div>`);
    $('#ics',m).onclick=ev=>{ ev.preventDefault(); closeModal();
      icsFile((slugOf(e.title).replace(/[^a-z0-9-]/g,'').slice(0,60)||'event')+'.ics',(datesLeft(e).length>1?datesLeft(e):[null]).map(d=>({uid:'event-'+e.id+(d?'-'+d:''),title:e.title,start:d||ymd(e.date),end:d||ymd(e.end||e.date),where:e.address,text:'Starts at '+e.time,url:e.mine?'':new URL(L.ev(e.id),location.href).href})));
      toast('Calendar file downloaded'); }};
  $('#calBtn').onclick=cal; $('#calBtn2').onclick=cal;
  const ab=$('#about'); if(ab.scrollHeight<=ab.clientHeight+4){ ab.classList.remove('clamp'); $('#readMore').hidden=true; }   // short enough to show whole
  $('#readMore').onclick=function(){const a=$('#about');a.classList.toggle('clamp');this.innerHTML=a.classList.contains('clamp')?'Read more <i class="fa fa-angle-down"></i>':'Read less <i class="fa fa-angle-up"></i>'};
  $('#noBtn').onclick=()=>toast('Got it — we\'ll show you fewer events like this','fa-thumbs-o-down');
  const R=[['😍','Love it'],['👍','Like'],['🤔','Hmm'],['😨','Scared']];
  const drawR=()=>{const r=store.get('reacts_'+e.id,{c:[0,1,0,0],mine:-1});
    $('#reacts').innerHTML=R.map((x,i)=>`<button class="${r.mine===i?'on':''}" data-r="${i}"><span>${x[0]}</span>${r.c[i]}</button>`).join('');
    $('#rCount').textContent=r.c.reduce((a,b)=>a+b,0)+' Reaction'+(r.c.reduce((a,b)=>a+b,0)===1?'':'s');
    $$('[data-r]').forEach(b=>b.onclick=()=>requireAuth(()=>{const k=+b.dataset.r;if(r.mine>-1)r.c[r.mine]--; if(r.mine===k){r.mine=-1}else{r.mine=k;r.c[k]++} store.set('reacts_'+e.id,r);keepFocus($('#reacts'),drawR)}))};
  drawR();
  $('#cForm').onsubmit=ev=>{ev.preventDefault();const x=$('#cText').value.trim();if(!x)return;requireAuth(()=>{const l=store.get('comments_'+e.id,[]);const cm={n:user().name,t:'Just now',x};l.unshift(cm);store.set('comments_'+e.id,l);
    $('#comments').insertAdjacentHTML('afterbegin',`<div class="c"><span class="avatar">${esc(cm.n[0])}</span><div><b>${esc(cm.n)}</b><small>Just now</small><p>${esc(x)}</p></div></div>`);$('#cText').value='';toast('Comment posted')})};
  $('#followBtn').onclick=function(){requireAuth(()=>{const on=this.classList.toggle('on');this.innerHTML=on?'<i class="fa fa-check"></i> Following':'<i class="fa fa-plus"></i> Follow';toast(on?'You are now following '+esc(e.host):'Unfollowed '+esc(e.host))})};
  $('#msgBtn').onclick=()=>requireAuth(()=>{const m=modal(`<div class="modal-h">Message ${esc(e.host)}</div><div class="modal-b"><div class="field"><textarea id="msgT" aria-label="Your message" placeholder="Write your message..."></textarea></div><button class="btn btn-primary btn-block" id="msgS">Send</button></div>`);$('#msgS',m).onclick=()=>{const inbox=store.get('inbox',[]);inbox.unshift({to:e.host,x:$('#msgT',m).value,ev:e.title});store.set('inbox',inbox);closeModal();toast('Message sent to '+esc(e.host))}});
  $('#curBtn').onclick=()=>requireAuth(()=>toast('Added to your curated list'));
  $('#repBtn').onclick=()=>{const m=modal(`<div class="modal-h">Report event</div><div class="modal-b">${['Spam or misleading','Event is cancelled','Wrong date or location','Inappropriate content'].map((r,i)=>`<label style="display:flex;gap:10px;padding:8px 0;font-size:14px;color:var(--head)"><input type="radio" name="rr" ${i?'':'checked'}>${r}</label>`).join('')}<div style="display:flex;gap:10px;margin-top:14px"><button class="btn btn-outline" style="flex:1" data-close>Cancel</button><button class="btn btn-primary" style="flex:1" id="repS">Submit</button></div></div>`);$('#repS',m).onclick=()=>{closeModal();toast('Thanks — our team will review this event')}};
  $('#whoGoing')&&($('#whoGoing').onclick=ev=>{ev.preventDefault();modal(`<div class="modal-h">${e.interested}+ people are interested</div><div class="modal-b">${['Maya R.','Jordan T.','Priya S.','Leo M.','Chris D.','Ana P.'].map((n,i)=>`<div class="host-mini" style="padding:8px 0;font-weight:500"><span class="avatar" style="width:36px;height:36px;background:${faceColors[i]}">${n[0]}</span>${n}</div>`).join('')}</div>`)});
  $$('[data-photo]').forEach(p=>p.onclick=()=>{const m=modal(`<div class="photo-view">${cover(e,true)}</div>`);m.querySelector('.modal').style.maxWidth='820px'});
};

function ticketModal(e){
  const tiers = e.price? [['General Admission',e.price],['VIP Experience',Math.round(e.price*2.2)]] : [['Free RSVP',0]];
  const q=tiers.map(()=>0); q[0]=1;
  const m=modal(`<div class="modal-h">${esc(e.title)}</div><div class="modal-b"><p style="margin:0 0 16px;font-size:13px"><i class="fa fa-calendar-o"></i> ${fmtLong(e.date)} • ${e.time} &nbsp; <i class="fa fa-map-marker"></i> ${esc(e.venue)}</p>
    <div id="tiers"></div><div class="total-row"><span>Total</span><b id="tot"></b></div><button class="btn btn-ticket btn-block btn-lg" id="checkout">Checkout</button>
    <div class="fine">A flat $1 platform fee applies per paid ticket. Payments shown here are a demo placeholder — no real charge is made.</div></div>`);
  const draw=()=>{$('#tiers',m).innerHTML=tiers.map((t,i)=>`<div class="ticket-row"><div><b>${t[0]}</b><span>${t[1]?money(e,t[1]):'Free'}</span></div><div class="qty"><button data-q="${i}" data-d="-1" aria-label="One ticket fewer: ${t[0]}">−</button><b>${q[i]}</b><button data-q="${i}" data-d="1" aria-label="One ticket more: ${t[0]}">+</button></div></div>`).join('');
    const n=q.reduce((a,b)=>a+b,0), sum=tiers.reduce((a,t,i)=>a+t[1]*q[i],0)+(e.price?n:0);
    $('#tot',m).textContent=sum?e.currency+' '+sum.toFixed(2):'Free'; $('#checkout',m).disabled=!n;
    $$('[data-q]',m).forEach(b=>b.onclick=()=>{const i=+b.dataset.q;q[i]=Math.max(0,Math.min(10,q[i]+ +b.dataset.d));draw()})};
  draw();
  $('#checkout',m).onclick=()=>requireAuth(()=>{
    const t=store.get('tickets',[]); t.unshift({id:e.id,title:e.title,date:e.date,qty:q.reduce((a,b)=>a+b,0),code:'AE-'+Math.random().toString(36).slice(2,8).toUpperCase()});store.set('tickets',t);
    const mm=modal(`<div class="modal-b success"><i class="fa fa-check-circle big"></i><h3>You're going! 🎉</h3><p>Your tickets for <b>${esc(e.title)}</b> are confirmed.<br>Booking code: <b>${t[0].code}</b></p><a class="btn btn-primary" href="account.html?tab=tickets" style="margin-top:12px">View my tickets</a></div>`);
  });
}

/* ---------- locations ---------- */
/* what people also type for a country, and its name in the trade show list */
const CO_ALSO={usa:'United States',us:'United States',america:'United States',uk:'United Kingdom',england:'United Kingdom',britain:'United Kingdom','great britain':'United Kingdom',uae:'United Arab Emirates',
  czechia:'Czech Republic',holland:'Netherlands','the netherlands':'Netherlands',korea:'South Korea',turkiye:'Turkey',deutschland:'Germany',espana:'Spain',italia:'Italy',brasil:'Brazil'};
P.locations=()=>`<section class="loc-hero"><h1>Explore Local Events</h1><div class="stats"><span>200M+ Events</span><span>30,000 Cities</span><span>4M People Exploring Events every month</span></div>
  <form class="loc-form" id="locForm"><input id="locQ" placeholder="Enter your city here" aria-label="City"><button>Find trade shows</button></form></section>
  <div class="wrap"><div class="countries-grid">${Object.entries(AE.COUNTRIES).map(([k,v])=>`<div id="${encodeURIComponent(k)}"><h2>${k}</h2><ul>${v.map(c=>`<li><a href="tradeshows.html?city=${encodeURIComponent(c)}&amp;country=${encodeURIComponent(k)}">${c}</a></li>`).join('')}<li><a href="tradeshows.html?country=${encodeURIComponent(k)}" aria-label="View more in ${k}">View more ›</a></li></ul></div>`).join('')}</div></div>`;
P.locations.after=()=>{
  $('#locForm').onsubmit=async e=>{ e.preventDefault(); const t=$('#locQ').value.trim(), s=fold(t); if(!t) return toast('Please enter a city','fa-info-circle');
    const [,f]=await Promise.all([loadPlaces(),tsFirst()]), at=n=>places().find(x=>fold(x.name)===n||ALSO[x.slug]===n), c=at(s)||at(s.replace(/ city$/,''));
    // a country opens that country's list; anything else is looked up as a city, the way it was typed
    const co=!c&&(CO_ALSO[s]||(f?.menus?.co||[]).map(x=>x[0]).find(x=>fold(x)===s));
    location.href=c?L.city(c.slug):'tradeshows.html?'+new URLSearchParams(co?{country:co}:{city:t}); };
  if(location.hash){const el=document.getElementById(location.hash.slice(1)); el&&setTimeout(()=>el.scrollIntoView({block:'center'}),50)}};

/* ---------- create event ---------- */
// the 20 big cities, and the visitor's own city when it is another one
const cityOpts=()=>{ const c=currentCity(); return (cityOf(c.slug)?'':`<option value="${esc(c.slug)}" selected>${esc(c.name)}</option>`)+AE.CITIES.map(x=>`<option value="${x.slug}" ${x.slug===c.slug?'selected':''}>${x.name}</option>`).join(''); };
P.create=()=>`<div class="wrap"><div class="create"><form id="createForm">
  <div class="create-head"><h1>Create an event</h1><button type="button" class="ai-btn" id="aiFill"><i class="fa fa-magic"></i> Quick Start with AI</button></div>
  <div class="field"><label for="cName">Event Name *</label><input id="cName" required placeholder="Enter the name of your event"></div>
  <div class="c-sec"><h2>Location</h2><p>Choose where your event will take place.</p><div id="cLocQ" style="font-size:13px;font-weight:600;color:var(--head);margin-bottom:10px">Where will your event take place?</div>
    <div class="opt-grid" data-group="loc" role="radiogroup" aria-labelledby="cLocQ">${[['venue','fa-map-marker','Venue','Host in-person events with check-in management.'],['online','fa-desktop','Online','Host virtual events, sharing access with ticket buyers.'],['recorded','fa-play-circle-o','Recorded Events','Provide buyers access to pre-recorded content after purchase.']].map((o,i)=>`<div class="opt ${i?'':'on'}" data-v="${o[0]}" role="radio" aria-checked="${!i}" tabindex="${i?-1:0}"><i class="fa ${o[1]} ic"></i><b>${o[2]}</b><span>${o[3]}</span></div>`).join('')}</div>
    <div id="locFields" style="margin-top:16px"><div class="row2"><div class="field"><label for="cVenue">Venue name</label><input id="cVenue" placeholder="e.g. The Grand Hall"></div><div class="field"><label for="cCity">City</label><select id="cCity">${cityOpts()}</select></div></div></div></div>
  <div class="c-sec"><h2>Date and time</h2><p>Select the event date, time, and timezone.</p><div id="cFreqQ" style="font-size:15px;font-weight:600;color:var(--head);margin-bottom:4px">How often does your event happen?</div><p style="font-size:13px;margin:0 0 14px">Select your schedule format. Single Event tickets cover the whole event; Recurring Event tickets are set per slot.</p>
    <div class="opt-grid two" data-group="freq" role="radiogroup" aria-labelledby="cFreqQ"><div class="opt left on" data-v="single" role="radio" aria-checked="true" tabindex="0"><span class="radio"></span><b style="margin-top:0"><i class="fa fa-calendar-o" style="color:var(--link)"></i> Single</b><span>Happens once - one day or across multiple days.</span></div><div class="opt left" data-v="recurring" role="radio" aria-checked="false" tabindex="-1"><span class="radio"></span><b style="margin-top:0"><i class="fa fa-repeat" style="color:var(--muted)"></i> Recurring</b><span>Repeats frequently in time slots - daily, weekly or monthly.</span></div></div>
    <div class="cd"><div><div class="cd-l" id="cdQ">Choose your dates</div><div class="cd-cal" id="cdCal" role="group" aria-labelledby="cdQ"></div></div>
      <div><div class="cd-l" id="cdN" aria-live="polite"></div><div class="cd-picked" id="cdPicked"></div>
        <div class="row2" id="cdRep" hidden><div class="field"><label for="cEvery">Repeat</label><select id="cEvery"><option value="week">Every week</option><option value="day">Every day</option><option value="month">Every month</option></select></div><div class="field"><label for="cTimes">How many times</label><input type="number" id="cTimes" min="2" max="52" value="8"></div></div></div></div>
    <div class="row2"><div class="field"><label for="cTime">Start time</label><input type="time" id="cTime" value="19:00" required></div><div class="field"><label for="cZone">Timezone</label><select id="cZone"><option>(GMT-05:00) Eastern Time</option><option>(GMT+00:00) London</option><option>(GMT+05:30) India</option></select></div></div></div>
  <div class="c-sec"><h2>Details</h2><p>Help people understand what your event is about.</p>
    <div class="field"><div class="cd-l" id="cCatQ">Categories <small>choose one or more</small></div><div class="cd-cats" id="cCats" role="group" aria-labelledby="cCatQ">${AE.CATEGORIES.map(c=>`<button type="button" class="pill" data-c="${c.slug}" aria-pressed="false">${c.name}</button>`).join('')}</div><small class="cd-err" id="cCatErr" role="alert"></small></div>
    <div class="field" style="max-width:320px"><label for="cPrice">Ticket price (0 for free)</label><input type="number" id="cPrice" min="0" step="0.01" value="0"></div>
    <div class="field"><label for="cDesc">Description</label><textarea id="cDesc" placeholder="Tell attendees what to expect..."></textarea></div></div>
  <div class="demo-pay"><i class="fa fa-info-circle"></i><span><b>Demo mode.</b> Your event is saved in this browser only, so other people can’t open it yet.</span></div>
  <div style="display:flex;gap:12px;justify-content:flex-end;padding-top:10px"><button type="button" class="btn btn-outline btn-lg" id="saveDraft">Save draft</button><button class="btn btn-primary btn-lg">Publish event</button></div>
  </form>
  <aside><div class="side-help"><div class="vid"><span class="logo" style="color:#fff"><span class="logo-mark">ae</span>allura</span><span class="play"><i class="fa fa-play"></i></span></div><h2>Here's a video to help you get started!</h2><p>Check out this guide to learn how to make the most of Allura Events.</p></div>
    <div><h2 style="font-size:15px;margin-bottom:6px">Import your events from other platforms.</h2><p style="font-size:13px;line-height:1.5;margin:0 0 12px">Have you already published your event on another platform like Facebook, Eventbrite or your own website?</p><button class="btn btn-outline" id="importBtn" style="height:34px;font-weight:400">Import now</button></div></aside></div></div>`;
P.create.after=()=>{
  /* categories: the first one chosen is the main one */
  let cats=[]; const paintCats=()=>{$$('#cCats [data-c]').forEach(b=>{const on=cats.includes(b.dataset.c);b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)});if(cats.length)$('#cCatErr').textContent=''};
  $$('#cCats [data-c]').forEach(b=>b.onclick=()=>{const k=b.dataset.c;cats=cats.includes(k)?cats.filter(x=>x!==k):[...cats,k];paintCats()});
  /* dates: click a day to add it, click it again to take it off */
  const MAXD=60, today=ymd(new Date()), d0=new Date();d0.setDate(d0.getDate()+7);
  let picks=[ymd(d0)], view=new Date(d0.getFullYear(),d0.getMonth(),1), rep=false;
  const drawCal=()=>{
    const y=view.getFullYear(),m=view.getMonth(),n=new Date(y,m+1,0).getDate(), first=today.slice(0,7)>=ymd(view).slice(0,7);
    $('#cdCal').innerHTML=`<div class="cd-h"><button type="button" data-mv="-1" aria-label="Previous month" ${first?'disabled':''}><i class="fa fa-angle-left"></i></button><b>${MONTHS[m]} ${y}</b><button type="button" data-mv="1" aria-label="Next month"><i class="fa fa-angle-right"></i></button></div>
      <div class="cd-g">${[...DAYS.slice(1),DAYS[0]].map(x=>`<span>${x}</span>`).join('')}${Array.from({length:n},(_,i)=>{const s=ymd(new Date(y,m,i+1)),on=picks.includes(s);return `<button type="button" data-day="${s}" class="${on?'on':''} ${s===today?'now':''}" ${i?'':`style="grid-column:${(view.getDay()+6)%7+1}"`} ${s<today?'disabled':''} aria-pressed="${on}" aria-label="${fmtLong(dayOf(s))}">${i+1}</button>`}).join('')}</div>`;
    $('#cdN').innerHTML=picks.length?`${picks.length} date${picks.length>1?'s':''} chosen`:'<span class="cd-err">Click a day on the calendar</span>';
    $('#cdPicked').innerHTML=picks.map(s=>`<button type="button" class="pill" data-off="${s}" aria-label="Remove ${fmtLong(dayOf(s))}">${fmtDate(dayOf(s))}${s.slice(0,4)!==today.slice(0,4)?' '+s.slice(0,4):''} <i class="fa fa-times"></i></button>`).join('')+(picks.length>1?'<button type="button" class="cd-clear" data-clear>Clear all</button>':'');
  };
  const repeat=()=>{const a=dayOf(picks[0]||ymd(d0)),n=Math.max(2,Math.min(52,+$('#cTimes').value||2)),ev=$('#cEvery').value,out=[];
    for(let i=0;out.length<n;i++){const t=ev==='month'?new Date(a.getFullYear(),a.getMonth()+i,a.getDate()):new Date(a.getFullYear(),a.getMonth(),a.getDate()+i*(ev==='week'?7:1));if(ev!=='month'||t.getDate()===a.getDate())out.push(ymd(t))}   // a 31st is skipped in shorter months
    picks=out;$('#cTimes').value=n;drawCal()};
  const toggleDay=s=>{if(!picks.includes(s)&&picks.length>=MAXD)return toast(`You can choose up to ${MAXD} dates`,'fa-info-circle');picks=picks.includes(s)?picks.filter(x=>x!==s):[...picks,s].sort();drawCal()};
  const setRep=on=>{rep=on;$('#cdRep').hidden=!on};
  $('#cdCal').onclick=ev=>{const b=ev.target.closest('button');if(!b)return;
    if(b.dataset.mv){view=new Date(view.getFullYear(),view.getMonth()+ +b.dataset.mv,1);drawCal();const f=$(`#cdCal [data-mv="${b.dataset.mv}"]`);(f.disabled?$('#cdCal [data-mv="1"]'):f).focus();say($('#cdCal b').textContent)}
    else{toggleDay(b.dataset.day);$(`#cdCal [data-day="${b.dataset.day}"]`).focus()}};
  // after taking a date off, the focus goes on to the next one, or to the calendar when that was the last
  $('#cdPicked').onclick=ev=>{const b=ev.target.closest('button');if(!b)return;const i=$$('#cdPicked [data-off]').indexOf(b);if('clear' in b.dataset){picks=[];drawCal()}else toggleDay(b.dataset.off);
    const l=$$('#cdPicked [data-off]');(l[i<0?0:Math.min(i,l.length-1)]||$('#cdCal [data-day]:not(:disabled)')||$('#cdCal [data-mv="1"]')).focus()};
  $('#cEvery').onchange=repeat;$('#cTimes').onchange=repeat;
  $$('[data-group]').forEach(g=>{ const opts=$$('.opt',g);
    const pick=o=>{ opts.forEach(x=>{ const on=x===o; x.classList.toggle('on',on); x.setAttribute('aria-checked',on); x.tabIndex=on?0:-1; });
      if(g.dataset.group==='freq'&&rep!==(o.dataset.v==='recurring')){ setRep(!rep); if(rep) repeat(); else{ picks=picks.slice(0,1); drawCal(); } }
      if(g.dataset.group==='loc') $('#cVenue').placeholder=o.dataset.v==='venue'?'e.g. The Grand Hall':o.dataset.v==='online'?'Streaming link (Zoom, YouTube...)':'Content title'; };
    opts.forEach((o,i)=>{ o.onclick=()=>pick(o);
      o.onkeydown=e=>{ const step={ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1}[e.key]; if(!step&&e.key!==' '&&e.key!=='Enter') return;
        e.preventDefault(); const to=step?opts[(i+step+opts.length)%opts.length]:o; pick(to); to.focus(); }; }); });
  $('#aiFill').onclick=()=>{$('#cName').value='Sunset Rooftop Acoustic Night';$('#cVenue').value='Skyline Terrace';cats=['music','concerts'];paintCats();$('#cPrice').value=15;$('#cDesc').value='An intimate evening of acoustic sets from local artists as the sun sets over the skyline. Drinks available at the bar.';toast('Draft generated — review and publish','fa-magic')};
  $('#importBtn').onclick=()=>toast('Import from other platforms is an external placeholder','fa-external-link');
  // "Save draft" keeps the form in this browser until the event is published
  const FIELDS=['cName','cVenue','cCity','cEvery','cTimes','cTime','cZone','cPrice','cDesc'], picked=g=>$(`[data-group=${g}] .opt.on`).dataset.v, draft=store.get('draft',null);
  if(draft){
    FIELDS.forEach(k=>{ const el=$('#'+k), was=el.value; if(draft[k]==null) return; el.value=draft[k]; if(el.tagName==='SELECT'&&!el.value) el.value=was; });
    ['loc','freq'].forEach(g=>$(`[data-group=${g}] [data-v="${draft[g]}"]`)?.click());
    cats=(draft.cats||[]).filter(k=>$(`#cCats [data-c="${k}"]`)); paintCats();
    if(draft.dates){ picks=draft.dates.filter(d=>d>=today); if(picks.length){ const a=dayOf(picks[0]); view=new Date(a.getFullYear(),a.getMonth(),1); } }   // days that have passed since are dropped
  }
  drawCal();
  $('#saveDraft').onclick=()=>{ store.set('draft',{...Object.fromEntries(FIELDS.map(k=>[k,$('#'+k).value])),cats,dates:picks,loc:picked('loc'),freq:picked('freq')}); toast('Draft saved in this browser','fa-floppy-o'); };
  $('#createForm').onsubmit=ev=>{ev.preventDefault();
    if(!$('#cName').value.trim()){ $('#cName').value=''; $('#cName').reportValidity(); return; }
    if(!picks.length){ $('#cdCal').scrollIntoView({block:'center'}); $('#cdCal [data-day]:not(:disabled)')?.focus({preventScroll:true}); return toast('Choose at least one date','fa-info-circle'); }
    if(!cats.length){ $('#cCatErr').textContent='Choose at least one category'; $('#cCats').scrollIntoView({block:'center'}); $('#cCats button').focus({preventScroll:true}); return; }
    requireAuth(()=>{
    const city=$('#cCity').value, c=cityOf(city)||currentCity(), [hh,mm]=$('#cTime').value.split(':');const h=+hh;
    const loc=picked('loc');
    const e={id:'u'+Date.now(),title:$('#cName').value.trim(),cat:cats[0],cats,city:loc==='venue'?city:'online',cityName:loc==='venue'?c.name:'Online',country:loc==='venue'?c.country:'Worldwide',
      venue:$('#cVenue').value||(loc==='venue'?'TBA':'Online'),date:dayOf(picks[0]),dates:picks,time:`${String(h%12||12).padStart(2,'0')}:${mm} ${h<12?'AM':'PM'}`,price:+$('#cPrice').value||0,currency:'USD',interested:0,
      pick:false,featured:false,trending:false,off:0,more:0,host:user().name,pal:AE.PALETTES[Date.now()%12],emo:(catOf(cats[0])||{emo:'🎉'}).emo,address:($('#cVenue').value||'TBA')+', '+(loc==='venue'?c.name:'Online'),desc:$('#cDesc').value.trim(),zone:$('#cZone').value,mine:true};
    const l=store.get('created',[]);l.unshift(e);store.set('created',l);store.set('draft',null);location.href=L.ev(e.id);
  })};
};

/* ---------- pricing ---------- */
P.pricing=()=>`<section class="pr-hero"><span class="cur-pill">🇺🇸 US ($) <i class="fa fa-angle-down"></i></span><h1>Free for organisers. <i>Always.</i></h1>
  <p>Listing, ticketing, and website integration are free on every standard event. Attendees cover a flat $1 ticket fee while you keep 100% of the price you set.</p>
  <a class="btn btn-primary btn-lg" href="${L.create}" style="min-width:250px;border-radius:4px">Create event <i class="fa fa-long-arrow-right"></i></a>
  <div class="pr-stats"><div><b>$0</b>To <b>create</b> event</div><div><b>$0</b>To <b>list & sell</b> the tickets<br>on our platform with 20M+ users</div><div><b>$1</b>What <b>Attendees</b> pay per ticket</div></div></section>
  <div class="wrap"><div class="calc-wrap"><h2>Let’s keep it transparent</h2><p>What you earn, what we keep, and nothing hidden in between.</p>
    <div class="calc"><div class="l"><label for="tpn">Ticket Price</label><div class="slide"><input type="range" id="tp" min="0" max="500" value="50" aria-label="Ticket price in dollars"><input type="number" id="tpn" min="0" value="50"></div>
      <label for="tsn">Expected tickets sold</label><div class="slide"><input type="range" id="ts" min="0" max="5000" value="1000" aria-label="Expected tickets sold"><input type="number" id="tsn" min="0" value="1000"></div>
      <span class="seg"><button class="on" data-x="ex" aria-pressed="true">Exclusive</button><button data-x="nx" aria-pressed="false">Non - Exclusive</button></span></div>
      <div class="r"><small>WHAT YOU KEEP</small><div class="big" id="keep">$50,000</div><p><b>What we get : <span id="get">$1,000</span></b></p><p>$1 per ticket paid by attendees</p><p style="font-size:11px">*Stripe or PayPal processing fees apply to each transaction.</p></div></div>
    <div class="btn-center"><a class="btn btn-primary" href="${L.create}">Create an event <i class="fa fa-long-arrow-right"></i></a></div></div>
  <section class="sec" style="padding:70px 0"><div class="center-h"><h2>Built to help your event grow</h2><p>Get discovered, track sales live and manage check-ins, all included from the day you publish.</p></div>
    <div class="feat-grid">${[['fa-search','Get discovered','Reach 20M+ event-goers browsing Allura Events every month.'],['fa-line-chart','Live sales dashboard','Track ticket sales, payouts and attendee data in real time.'],['fa-users','Keep attendees engaged','Send updates, reminders and follow-ups automatically.'],['fa-qrcode','Fast check-in','Scan QR tickets at the door with the Event Manager app.'],['fa-code','Website integration','Embed ticket widgets on your own site in minutes.'],['fa-life-ring','24/7 organiser support','Real humans ready to help whenever you need it.']].map(f=>`<div class="feat"><i class="fa ${f[0]}"></i><h3>${f[1]}</h3><p>${f[2]}</p></div>`).join('')}</div></section></div>`;
P.pricing.after=()=>{
  const sync=(r,n)=>{r.oninput=()=>{n.value=r.value;calc()};n.oninput=()=>{r.value=n.value;calc()}};
  const calc=()=>{const p=Math.max(0,+$('#tpn').value||0),s=Math.max(0,+$('#tsn').value||0), ex=$('[data-x].on').dataset.x==='ex';$('#keep').textContent='$'+fmtN(Math.round(p*s*(ex?1:.98)));$('#get').textContent='$'+fmtN(p?s:0)};
  sync($('#tp'),$('#tpn'));sync($('#ts'),$('#tsn'));
  $$('[data-x]').forEach(b=>b.onclick=()=>{$$('[data-x]').forEach(x=>{x.classList.toggle('on',x===b);x.setAttribute('aria-pressed',x===b)});calc()});calc();
};

/* ---------- marketing pages ---------- */
const mkNav=(extra)=>`<header class="mk-nav"><div class="wrap"><a class="logo" href="${L.home}">${LOGO}</a><nav>${extra}</nav></div></header>`;
P.promote=()=>mkNav(`<a href="#" data-signin>Sign In</a><a href="${L.create}">Create Events</a><a class="btn btn-primary" href="contact.html">Schedule a Free Call</a>`)+
 `<section class="mk-hero"><div class="wrap"><div><h1>Get Your Event Seen by the Right People.</h1><p>We don't just list — we ensure your event reaches the audience most likely to attend.</p>
   <div style="display:flex;gap:14px;align-items:center"><a class="btn btn-dark btn-lg" href="${L.create}" style="border-radius:3px">Boost Visibility</a>${faces(3)}<span style="font-size:12px">10k+ success stories</span></div></div>
   <div class="mk-visual"><div class="photo">📱</div><div class="card" style="left:4%;top:60px"><i class="fa fa-music"></i> Social Ads</div><div class="card" style="right:0;top:20px;color:#5ab4ec"><i class="fa fa-bullhorn"></i> 70% Paid Reach</div><div class="card" style="right:4%;top:150px">72,461 <span style="color:#2fb36b;font-weight:400;font-size:11px">views ↗</span></div><div class="card" style="left:20%;top:-14px;background:#1c5ea8;color:#fff">EVENT DISCOVERY</div></div></div></section>
  <div class="trust">Trusted by 10,000+ organizers · 20M+ people · 4.8/5 rating</div>
  <div class="wrap"><section class="sec"><div class="center-h"><h2>Everything you need to <span class="blue">sell out</span></h2><p>Targeted promotion across our discovery platform, email, push notifications and social channels.</p></div>
   <div class="feat-grid">${[['fa-bullseye','Audience targeting','Reach people by city, interests and past attendance.'],['fa-envelope-o','Email & push campaigns','Land in the inbox of people who love events like yours.'],['fa-star','Featured placements','Get top spots on city and category pages.'],['fa-share-alt','Social amplification','We run and optimise social ads for you.'],['fa-bar-chart','Performance reports','See impressions, clicks and ticket sales in one place.'],['fa-handshake-o','Dedicated manager','A promotion expert to plan your campaign with you.']].map(f=>`<div class="feat"><i class="fa ${f[0]}"></i><h3>${f[1]}</h3><p>${f[2]}</p></div>`).join('')}</div></section>
   <section class="sec"><div class="stats-band"><div><b>20M+</b><span>Monthly event-goers</span></div><div><b>3.2x</b><span>Average ticket uplift</span></div><div><b>30K</b><span>Cities covered</span></div><div><b>4.8/5</b><span>Organizer rating</span></div></div></section>
   <section class="sec" style="padding-bottom:70px"><div class="cta-band"><h2>Ready to fill every seat?</h2><p>Talk to our team and get a free promotion plan for your next event.</p><a class="btn btn-white btn-lg" href="contact.html">Schedule a Free Call</a></div></section></div>`;

P.promote.after=()=>{$('[data-signin]').onclick=e=>{e.preventDefault();authModal()}};
P.ticketing=()=>mkNav(`<a href="${L.promote}">Promote Events</a><a class="btn btn-primary" href="${L.create}">Get Started</a>`)+
 `<section class="mk-hero"><div class="wrap"><div><div class="crumbs"><a href="${L.home}">Allura Events</a> › <a href="${L.create}">Host Events</a> › <span aria-current="page">Event Ticketing</span></div>
   <h1 style="font-weight:600"><span class="blue">Sell Thousands of Tickets Online</span> With Leading Event Ticketing Software</h1><p>Trusted by worldwide event organizers for years! Whether it's sports, concerts, charity events, or private gatherings, Allura Events' ticketing software is the go-to platform to sell tickets online.</p>
   <a class="btn btn-primary btn-lg" href="${L.create}">Start Selling Tickets</a><p style="font-size:11px;margin-top:10px">Allura Events: Where events & tickets meet</p></div>
   <div class="mk-visual"><div class="photo" style="background:linear-gradient(160deg,#21c0e8,#0a74bf)">🎟️</div><div class="card" style="left:2%;top:80px"><i class="fa fa-check-circle" style="color:#2fb36b"></i> Ticket sold!</div><div class="card" style="right:2%;top:200px">$12,480 <span style="font-weight:400;font-size:11px;color:#888">this week</span></div></div></div></section>
  <div class="wrap"><section class="sec"><div class="center-h"><h2>#1 Event Ticketing Software to <span class="blue">Launch Events</span></h2><p>Event ticketing is a crucial part of event management which involves selling and managing tickets online. Allura Events makes ticket purchasing easier and connects thousands of event creators with millions of event seekers.</p></div>
   <div class="feat-grid">${[['fa-ticket','Multiple ticket types','Early bird, VIP, group and donation tickets.'],['fa-percent','Discounts & promo codes','Reward loyal fans and drive early sales.'],['fa-credit-card','Fast payouts','Get paid via Stripe or PayPal directly.'],['fa-qrcode','QR check-in','Scan tickets at the door from any phone.'],['fa-file-text-o','Custom forms','Collect the attendee info you need.'],['fa-globe','Sell anywhere','Multi-currency support in 100+ countries.']].map(f=>`<div class="feat"><i class="fa ${f[0]}"></i><h3>${f[1]}</h3><p>${f[2]}</p></div>`).join('')}</div></section>
   <section class="sec" style="padding-bottom:70px"><div class="cta-band"><h2>Start selling tickets in minutes</h2><p>Free for organisers. Always.</p><a class="btn btn-white btn-lg" href="${L.create}">Create an Event</a></div></section></div>`;

/* ---------- account ---------- */
P.account=()=>{
  const tab=qs.get('tab')||'tickets', u=user();
  if(!u) return `<div class="wrap"><div class="empty gone"><i class="fa fa-lock" aria-hidden="true"></i><h1>Your account</h1><p>Please sign in to view your account.</p><button class="btn btn-primary" id="acSign">Sign in</button></div></div>`;
  const tabs=[['tickets','My tickets'],['interested','Interested'],['manage','Manage events'],['inbox','Inbox'],['settings','Account settings']];
  let body='';
  if(tab==='tickets'){const t=store.get('tickets',[]);body=t.length?t.map(x=>`<div class="ticket-row"><div><b>${esc(x.title)}</b><span>${fmtLong(new Date(x.date))} · ${x.qty} ticket(s) · Code ${x.code}</span></div><a class="btn btn-outline" href="${L.ev(x.id)}">View event</a></div>`).join(''):'<div class="empty"><i class="fa fa-ticket"></i>No tickets yet. Find something fun to do!</div>'}
  if(tab==='interested') body=grid(AE.EVENTS.filter(e=>saved().includes(e.id)));
  if(tab==='manage'){const l=store.get('created',[]).map(hydrate);body=(l.length?l.map(x=>`<div class="ticket-row"><div><b>${esc(x.title)}</b><span>${fmtLong(new Date(x.date))}${x.more?` + ${x.more} more`:''} · ${esc(x.cityName)}</span></div><div class="tk-acts"><button class="btn btn-primary" data-boost="${x.id}" data-boost-title="${esc(x.title)}"><i class="fa fa-rocket"></i> Boost to front page</button><a class="btn btn-outline" href="${L.ev(x.id)}">View</a><button class="btn btn-outline" data-del="${x.id}">Delete</button></div></div>`).join(''):'<div class="empty"><i class="fa fa-calendar-plus-o"></i>You haven\'t created any events yet.</div>')+`<div class="btn-center"><a class="btn btn-primary" href="${L.create}">Create an event</a></div>`}
  if(tab==='inbox'){const l=store.get('inbox',[]);body=l.length?l.map(x=>`<div class="ticket-row"><div><b>To: ${esc(x.to)}</b><span>${esc(x.ev)} — ${esc(x.x)}</span></div></div>`).join(''):'<div class="empty"><i class="fa fa-inbox"></i>Your inbox is empty.</div>'}
  if(tab==='settings') body=`<form class="card-box" id="setForm" style="max-width:520px"><div class="field"><label for="sName">Name</label><input id="sName" required autocomplete="name" value="${esc(u.name)}"></div><div class="field"><label for="sEmail">Email</label><input id="sEmail" type="email" required autocomplete="email" value="${esc(u.email)}"></div><div class="field"><label for="sCity">Home city</label><select id="sCity">${cityOpts()}</select></div><button class="btn btn-primary">Save changes</button></form>`;
  return `<div class="page-hero"><div class="wrap"><h1>Hi, ${esc(u.name.split(' ')[0])} 👋</h1><p>Manage your tickets, saved events and the events you host.</p></div></div>
    <div class="wrap" style="padding-top:20px;padding-bottom:70px"><div class="tabs">${tabs.map(t=>`<a href="account.html?tab=${t[0]}"${t[0]===tab?' class="on" aria-current="page"':''}>${t[1]}</a>`).join('')}</div>${body}</div>`;
};
P.account.after=()=>{
  $('#acSign')&&($('#acSign').onclick=()=>authModal(()=>location.reload()));
  $$('[data-del]').forEach(b=>b.onclick=()=>{if(!confirm('Delete this event?'))return;store.set('created',store.get('created',[]).filter(x=>x.id!==b.dataset.del));location.reload()});
  const on=$('.tabs .on'); if(on) on.parentNode.scrollLeft=on.offsetLeft-on.parentNode.offsetLeft-40;   // on a phone the open tab can lie past the edge
  $('#setForm')&&($('#setForm').onsubmit=e=>{ e.preventDefault();
    const was=user()||{}, name=$('#sName').value.trim(), email=$('#sEmail').value.trim(), city=$('#sCity').value; if(!name){ $('#sName').value=''; $('#sName').reportValidity(); return; }
    // My calendar is kept under the email address (tradeshows.js, calKey): it comes along to a new one
    const key=m=>'mycal_'+(m||'guest').toLowerCase(), cal=store.get(key(was.email),null); if(cal&&!store.get(key(email),null)) store.set(key(email),cal);
    store.set('user',{...was,name,email}); if(city!==currentCity().slug) setCity(city);
    toast('Settings saved'); renderHeader(); });
};

/* ---------- simple content pages ---------- */
const hero=(t,s)=>`<div class="page-hero"><div class="wrap"><h1>${t}</h1><p>${s}</p></div></div>`;
P.subscribe=()=>hero('Get Event Updates','Never miss out. Get a weekly digest of the best events in your city, straight to your inbox.')+`<div class="wrap" style="padding-top:40px;padding-bottom:70px"><form class="card-box" id="subForm" style="max-width:520px"><div class="field"><label for="subEmail">Email address</label><input id="subEmail" type="email" required placeholder="you@example.com" autocomplete="email"></div><div class="field"><label for="subCity">City</label><select id="subCity">${cityOpts()}</select></div><div class="field" role="group" aria-labelledby="subInt"><label id="subInt">Interests</label><div style="display:flex;flex-wrap:wrap;gap:8px">${AE.CATEGORIES.map(c=>`<button type="button" class="pill" data-pill aria-pressed="false">${c.emo} ${c.name}</button>`).join('')}</div></div><button class="btn btn-primary btn-lg btn-block">Subscribe</button></form></div>`;
P.subscribe.after=()=>{const set=(p,on)=>{p.classList.toggle('on',on);p.setAttribute('aria-pressed',on)};$$('[data-pill]').forEach(p=>p.onclick=()=>set(p,!p.classList.contains('on')));$('#subForm').onsubmit=e=>{e.preventDefault();toast('You\'re subscribed! Check your inbox every Thursday.');e.target.reset();$$('[data-pill]').forEach(p=>set(p,false))}};


P.app=()=>hero('The Allura Events App','Discover events anywhere, anytime. Personalised picks, instant tickets and reminders — right in your pocket.')+appSection()+`<div class="wrap"><section class="sec" style="padding-bottom:70px"><div class="feat-grid">${[['fa-compass','Discover nearby','See what\'s happening around you right now.'],['fa-bell-o','Smart reminders','Never forget an event you\'re interested in.'],['fa-ticket','Tickets in your pocket','All your tickets in one place, even offline.']].map(f=>`<div class="feat"><i class="fa ${f[0]}"></i><h3>${f[1]}</h3><p>${f[2]}</p></div>`).join('')}</div></section></div>`;
P.about=()=>hero('About Allura Events','We help people discover the most happening events around them and help organisers reach the right audience.')+`<div class="wrap"><div class="prose"><h2>Our mission</h2><p>Live. Don't just exist. We believe real-world experiences bring people together, and we're building the easiest way to find them — from neighbourhood workshops to stadium concerts.</p><h2>What we do</h2><p>Allura Events lists millions of events across 30,000+ cities. Our discovery engine learns what you love and surfaces the events you'd never want to miss. For organisers, we provide free ticketing, promotion tools and analytics.</p><div class="stats-band" style="margin:30px 0"><div><b>20M+</b><span>People</span></div><div><b>30K+</b><span>Cities</span></div><div><b>200M+</b><span>Events listed</span></div><div><b>100+</b><span>Countries</span></div></div><h2>Get in touch</h2><p>Questions, partnerships or press? <a href="contact.html" style="color:var(--link)">Contact us</a>.</p></div></div>`;
P.contact=()=>hero('Contact Us','We usually respond within one business day.')+`<div class="wrap"><div class="tool-grid"><form class="card-box" id="ctForm"><div class="row2"><div class="field"><label for="ctName">Name</label><input id="ctName" required autocomplete="name"></div><div class="field"><label for="ctEmail">Email</label><input id="ctEmail" type="email" required autocomplete="email"></div></div><div class="field"><label for="ctTopic">Topic</label><select id="ctTopic"><option>I'm attending an event</option><option>I'm organising an event</option><option>Partnerships</option><option>Press</option><option>Other</option></select></div><div class="field"><label for="ctMsg">Message</label><textarea id="ctMsg" required></textarea></div><button class="btn btn-primary btn-lg">Send message</button></form>
  <div><div class="card-box" style="margin-bottom:16px"><h2 style="font-size:16px;margin-bottom:6px"><i class="fa fa-life-ring" style="color:var(--link)"></i> Support Center</h2><p style="margin:0;font-size:14px">Browse help articles for attendees and organisers.</p><a href="${EXT}" style="color:var(--link);font-size:14px;display:inline-block;margin-top:8px">Visit Support Center →</a></div><div class="card-box"><h2 style="font-size:16px;margin-bottom:6px"><i class="fa fa-calendar-plus-o" style="color:var(--link)"></i> Organisers</h2><p style="margin:0;font-size:14px">Want help promoting your event? Book a free call with our team.</p><a href="${L.promote}" style="color:var(--link);font-size:14px;display:inline-block;margin-top:8px">Promote your event →</a></div></div></div></div>`;
P.contact.after=()=>{$('#ctForm').onsubmit=e=>{e.preventDefault();toast('Thanks! Your message has been sent.');e.target.reset()}};
/* ---------- legal pages: Terms, Privacy, Cookies ----------
   Written to match how the site works today: accounts, saved items, My calendar and eventsPro
   live in the visitor's browser (localStorage) and payments are a demo. Update these texts when a
   real backend, payment provider or analytics is added. Have them reviewed by a lawyer before relying on them. */
const LEGAL_UPDATED = {terms:'15 December 2026', privacy:'15 December 2026', cookies:'15 December 2026'};
const LEGAL_PAGES = [['Terms of Service','terms.html','terms'],['Privacy Policy','privacy.html','privacy'],['Cookie Policy','cookies.html','cookies']];
function legal(key, title, intro, summary, secs){
  const slug=s=>s.toLowerCase().replace(/^\d+\.\s*/,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
  return `<section class="lg-hero"><div class="wrap"><div class="sec-label">Legal</div><h1>${title}</h1><p>${intro}</p>
      <div class="lg-meta"><span><i class="fa fa-clock-o"></i> Last updated ${LEGAL_UPDATED[key]}</span><button class="link-btn" id="lgPrint" style="margin:0"><i class="fa fa-print"></i> Print</button></div>
      <nav class="lg-tabs" aria-label="Legal pages">${LEGAL_PAGES.map(([t,h,k])=>`<a href="${h}" class="${k===key?'on':''}" ${k===key?'aria-current="page"':''}>${t}</a>`).join('')}</nav></div></section>
    <div class="wrap lg-layout">
      <aside class="lg-toc"><h2>On this page</h2><ol>${secs.map(s=>`<li><a href="#${slug(s[0])}">${s[0].replace(/^\d+\.\s*/,'')}</a></li>`).join('')}</ol></aside>
      <article class="lg-body">
        <div class="lg-summary"><h2><i class="fa fa-info-circle"></i> The short version</h2><ul>${summary.map(x=>`<li>${x}</li>`).join('')}</ul><p>This summary is for convenience. The full text below is what applies.</p></div>
        ${secs.map(s=>`<section class="lg-sec" id="${slug(s[0])}"><h2>${s[0]}</h2>${s[1]}</section>`).join('')}
        <div class="lg-contact"><div><h2>Questions?</h2><p>Get in touch and we’ll reply as soon as we can.</p></div><a class="btn btn-primary" href="contact.html">Contact us ↗</a></div>
      </article></div>`;
}
const legalAfter=()=>{ $('#lgPrint')&&($('#lgPrint').onclick=()=>print());
  const links=$$('.lg-toc a'), secs=links.map(a=>$(a.getAttribute('href'))).filter(Boolean);
  if(!('IntersectionObserver' in window)||!secs.length) return;
  const io=new IntersectionObserver(es=>es.forEach(e=>{ if(e.isIntersecting) links.forEach(a=>a.classList.toggle('on',a.getAttribute('href')==='#'+e.target.id)); }),{rootMargin:'-20% 0px -70% 0px'});
  secs.forEach(s=>io.observe(s)); };

P.terms=()=>{document.title='Terms of Service | Allura Events'; return legal('terms','Terms of Service',
  'The rules for using Allura Events, whether you’re looking for events, planning trade show visits or listing your own events.',
  ['Allura Events helps you find events and trade shows. Organisers run the events, not us.',
   'Trade show details come from public sources. Always confirm dates and venues with the organiser before you travel or book.',
   'Be honest in what you post and don’t misuse the site.',
   'Paid plans renew until you cancel. Payments are not switched on yet, so nothing is charged today.',
   'You can stop using the site and delete your data at any time.'],[
  ['1. About these terms',`<p>These Terms of Service (“Terms”) apply to the Allura Events website and related services (the “Service”), operated by Allura Events (“we”, “us”, “our”). By using the Service you agree to these Terms. If you don’t agree, please don’t use the Service.</p><p>Our <a href="privacy.html">Privacy Policy</a> and <a href="cookies.html">Cookie Policy</a> explain how we handle personal data and browser storage, and form part of these Terms.</p>`],
  ['2. Who can use the Service',`<p>You must be at least 16 years old, or the age of digital consent where you live, to create an account. If you use the Service for a company or organisation, you confirm you’re allowed to accept these Terms on its behalf.</p>`],
  ['3. Your account',`<p>Some features, such as My calendar, saved events, alerts and eventsPro, need you to sign in. Give accurate details and keep your sign-in secure. You are responsible for activity on your account.</p><p>At the moment account information is stored in your own browser. If you clear your browser data or switch device, your account details, saved events and calendar may not carry over.</p>`],
  ['4. Events and organisers',`<p>Events on Allura Events are run by independent organisers. The organiser, not Allura Events, is responsible for the event itself, its content, safety, accessibility, any changes or cancellations, and refunds.</p><p>Event times, prices and line-ups can change. Check the details with the organiser before you go.</p>`],
  ['5. Trade show listings',`<p>Our trade show list is gathered automatically from public sources, including EventsEye, AUMA, TSNN, AllEvents, Luma, Trade.gov and bvents, and from organiser calendars. We merge duplicates and refresh the list regularly, but we don’t verify every listing and can’t guarantee it is complete, current or correct.</p><p>Before you book travel, a stand or tickets, confirm the dates, venue and entry requirements on the organiser’s official website. Trade show names and logos belong to their owners. A listing doesn’t mean the show endorses us or we endorse it.</p>`],
  ['6. My calendar, saved events and alerts',`<p>My calendar lets you keep trade shows, saved events and your own plans in one place and export them as a calendar file. These tools are for your personal planning. We aren’t responsible for missed events, double bookings or changes the organiser makes after you add an event.</p>`],
  ['7. Tickets',`<p>Where a ticket option is shown, the organiser sets the price, availability and refund policy. A platform fee may be added and will be shown before you pay. Ticket checkout on the Service is currently a demonstration: no payment is taken and no ticket is issued.</p>`],
  ['8. eventsPro and paid plans',`<p>eventsPro and eventsPro Business give extra features, such as unlimited trade show details, full-year calendar access, alerts, compare and export. Prices and what each plan includes are shown on the <a href="pro.html">eventsPro page</a>.</p><ul><li><b>Free trial.</b> New subscribers may get a 7-day free trial. Cancel before it ends and you won’t be charged.</li><li><b>Renewal.</b> Paid plans renew automatically each month or year until you cancel.</li><li><b>Cancelling.</b> You can cancel at any time from the eventsPro page. You keep access until the end of the period you’ve paid for.</li><li><b>Price changes.</b> We’ll tell you before a price change applies to your plan.</li><li><b>Refunds.</b> Payments are non-refundable except where the law says otherwise.</li></ul><p><b>Current status:</b> payments are not connected yet. Starting a plan or trial today unlocks features in your browser only and nothing is charged.</p>`],
  ['9. Listing and promoting events',`<p>If you create, list or promote an event, you confirm that you have the right to do so, that the details are accurate, and that the event complies with the law. You’re responsible for your event and for dealing with your attendees.</p><p>You keep ownership of what you upload. You give us a non-exclusive, worldwide, royalty-free licence to host, display and promote it on the Service and in our marketing for as long as it’s listed. Paid placements, such as front-page boosts and sponsored pins, are labelled as sponsored.</p>`],
  ['10. Acceptable use',`<p>You must not:</p><ul><li>post false, misleading, unlawful, hateful or infringing content, or fake events or reviews;</li><li>sell or promote tickets you aren’t authorised to sell;</li><li>harass, spam or defraud other users;</li><li>scrape or copy the Service or its data in bulk, or reuse it commercially, without our written permission;</li><li>try to break, overload or get around the security or usage limits of the Service.</li></ul><p>We may remove content or suspend access if these rules are broken.</p>`],
  ['11. Our content and third-party links',`<p>The Allura Events name, logo, design and software belong to us or our licensors. You may use the Service for your own personal or internal business use.</p><p>The Service links to other websites, such as organiser sites, maps and ticket sellers. We don’t control them and aren’t responsible for their content or practices.</p>`],
  ['12. Disclaimers',`<p>The Service is provided “as is” and “as available”. We work to keep it accurate and running, but we don’t promise that it will be error-free, uninterrupted, or that any event will take place as listed.</p>`],
  ['13. Limitation of liability',`<p>To the extent the law allows, we are not liable for indirect or consequential losses, or for loss of profit, business, data or opportunity, arising from your use of the Service. Our total liability to you is limited to the greater of the amount you paid us in the 12 months before the claim or US$100.</p><p>Nothing in these Terms limits liability that cannot be limited by law, or takes away rights you have as a consumer.</p>`],
  ['14. Ending your use',`<p>You can stop using the Service at any time and delete your data as described in the <a href="privacy.html">Privacy Policy</a>. We may suspend or end access if you seriously or repeatedly break these Terms.</p>`],
  ['15. Changes to these terms',`<p>We may update these Terms as the Service changes. We’ll change the “last updated” date above and, for important changes, tell you on the site. If you keep using the Service after a change, the updated Terms apply.</p>`],
  ['16. Governing law',`<p>These Terms are governed by the laws of the place where Allura Events is established, without affecting any mandatory consumer protection laws where you live. Disputes will be handled by the courts of that place, unless the law gives you the right to bring a claim where you live.</p>`],
  ['17. Contact',`<p>Questions about these Terms? Reach us through the <a href="contact.html">Contact page</a>.</p>`]
])};
P.terms.after=legalAfter;

P.privacy=()=>{document.title='Privacy Policy | Allura Events'; return legal('privacy','Privacy Policy',
  'What information Allura Events uses, where it’s kept, and the choices you have.',
  ['Your account, saved events, My calendar, alerts and plan are stored in your own browser, not on our servers.',
   'We don’t sell your personal data, and we don’t use advertising or analytics trackers.',
   'Some page parts, such as fonts, icons and photos, load from other providers who can see your IP address.',
   'You can delete everything at any time by signing out and clearing this site’s data in your browser.'],[
  ['1. Who we are',`<p>Allura Events (“we”, “us”) runs this website. This policy explains how we handle personal data when you use it. For questions or requests, use the <a href="contact.html">Contact page</a>.</p>`],
  ['2. Information we use',`<ul><li><b>Account details:</b> the name and email address you enter when you sign in.</li><li><b>Your activity and preferences:</b> your chosen city, saved and interested events, events you create, trade shows you add to My calendar, your own calendar plans and settings, alerts, compared shows and your eventsPro plan status.</li><li><b>Messages and forms:</b> what you type into forms such as Contact, Careers, Create event or newsletter sign-up.</li><li><b>Technical data:</b> like every website, the services that deliver our pages receive your IP address, browser type and the pages requested.</li></ul><p>We don’t ask for, and you shouldn’t enter, sensitive information such as health data or government ID numbers.</p>`],
  ['3. Where your information is kept',`<p>Today, Allura Events has no user database. Your account details, saved items, calendar, alerts and plan are stored in your browser’s local storage on your device. They are not sent to us, and they aren’t shared between your devices. A copy of the public trade show list is kept in your browser’s cache, so it opens faster.</p><p>Form messages (Contact, Careers, newsletter) are not sent anywhere yet: you’ll see a confirmation, but we don’t receive the message.</p><p>Payments are not connected. eventsPro checkout and ticket checkout are demonstrations and don’t collect card details.</p>`],
  ['4. How we use it',`<ul><li>to show events and trade shows for your city and interests;</li><li>to run features you choose, such as My calendar, saved events, alerts, compare and export;</li><li>to remember your settings between visits;</li><li>to keep the Service working and secure.</li></ul><p>Because this information stays on your device, this processing happens in your browser. Where data protection law applies, our legal basis is that it’s needed to provide the features you ask for, or our legitimate interest in running a working and secure website.</p>`],
  ['5. Services that load parts of our pages',`<p>Some parts of our pages come from other providers. When your browser loads them, those providers receive your IP address and basic browser information under their own privacy policies:</p><ul><li><b>GitHub Pages</b> hosts the website and may keep server logs.</li><li><b>Google Fonts</b> provides the typeface.</li><li><b>cdnjs (Cloudflare)</b> provides icons and the part that draws QR codes.</li><li><b>Unsplash</b> provides some of the photos.</li><li><b>Event pictures</b> come from AllEvents, Luma and organisers’ own websites. Pictures from organisers’ websites normally reach you as a smaller copy through the image service <b>wsrv.nl</b>.</li></ul><p>Links to organiser websites, Google Maps, Google Calendar and similar services take you to sites with their own policies.</p>`],
  ['6. Sharing',`<p>We don’t sell or rent your personal data, and we don’t share it with advertisers. If ticketing or payments are switched on in future, we’d share only what an organiser or payment provider needs to deliver your order, and we’d update this policy first.</p>`],
  ['7. How long it’s kept',`<p>Information in your browser stays until you sign out, delete it in the app, or clear this site’s data in your browser settings. Signing out removes your sign-in but keeps your calendar in that browser, so it’s there if you sign in again with the same email.</p>`],
  ['8. Your rights and choices',`<p>Depending on where you live, you may have the right to access, correct, delete or export your personal data, and to object to or restrict how it’s used. Because your data is stored on your device, you can do most of this yourself:</p><ul><li><b>See or change it:</b> use Account settings, My calendar and your saved events.</li><li><b>Export it:</b> use “Export .ics” on My calendar.</li><li><b>Delete it:</b> remove items in the app, sign out, or clear this site’s data in your browser.</li></ul><p>For anything else, or to complain, contact us. You can also contact your local data protection authority.</p>`],
  ['9. Children',`<p>The Service is not aimed at children under 16, and we don’t knowingly collect their personal data.</p>`],
  ['10. Security',`<p>The site is served over HTTPS. Data in your browser’s local storage can be read by anyone with access to your device and browser profile, so don’t sign in on shared computers you don’t trust, and sign out when you’re done.</p>`],
  ['11. International transfers',`<p>The services that host and deliver our pages may process technical data in other countries, including the United States, under their own safeguards.</p>`],
  ['12. Changes to this policy',`<p>We’ll update this policy when the Service changes, for example if we add accounts stored on our servers, payments or analytics. We’ll change the “last updated” date and, for important changes, tell you on the site before they apply.</p>`]
])};
P.privacy.after=legalAfter;

P.cookies=()=>{document.title='Cookie Policy | Allura Events'; return legal('cookies','Cookie Policy',
  'How Allura Events uses cookies and browser storage. Spoiler: only what’s needed to make the site work.',
  ['We don’t use advertising or analytics cookies.',
   'We use your browser’s local storage to remember your sign-in, city, saved events, calendar and settings, and its cache for a copy of the trade show list.',
   'Because it’s all needed for features you choose, there’s no cookie banner to accept.',
   'You can clear it at any time in your browser settings.'],[
  ['1. Cookies and similar technologies',`<p>Cookies are small text files that websites save in your browser. Local storage is a similar feature that lets a site keep information on your device, and the browser’s cache holds copies of files so they don’t have to be downloaded again. This policy covers all three.</p>`],
  ['2. What we use',`<p>Allura Events does not set its own cookies. We use local storage and the cache on your device for these purposes, all of which are needed for features you use:</p>
    <div class="lg-table-wrap" tabindex="0" role="region" aria-label="What we keep in your browser"><table class="lg-table"><thead><tr><th>Name</th><th>What it does</th><th>How long</th></tr></thead><tbody>
    <tr><td><code>ae_user</code></td><td>Keeps you signed in (your name and email)</td><td>Until you sign out</td></tr>
    <tr><td><code>ae_city</code>, <code>ae_cityInfo</code></td><td>Remembers the city you picked, with its name and country</td><td>Until you clear it</td></tr>
    <tr><td><code>ae_interests</code>, <code>ae_tsView</code></td><td>The topics you picked on For You, and how you like the trade shows shown (grid or list)</td><td>Until you clear it</td></tr>
    <tr><td><code>ae.tsList</code> and the cache <code>ae-tradeshows</code></td><td>A copy of the public trade show list (about 20 MB), so it opens faster</td><td>Until a newer list is out, or you clear it</td></tr>
    <tr><td><code>ae_saved</code></td><td>Events you’ve saved or marked as interested</td><td>Until you clear it</td></tr>
    <tr><td><code>ae_mycal_…</code></td><td>Your My calendar: added trade shows, plans and settings, one per account email</td><td>Until you clear it</td></tr>
    <tr><td><code>ae_created</code>, <code>ae_draft</code>, <code>ae_tickets</code>, <code>ae_inbox</code></td><td>Events you created or saved as a draft, demo tickets and your inbox messages</td><td>Until you clear it</td></tr>
    <tr><td><code>ae_comments_…</code>, <code>ae_reacts_…</code></td><td>Comments and reactions you leave on event pages</td><td>Until you clear it</td></tr>    <tr><td>eventsPro keys (<code>ae_pro</code>, alerts, compare, boosts, usage counts)</td><td>Your plan, alerts, shows you’re comparing, promotions and free-plan limits</td><td>Until you clear it</td></tr>
    </tbody></table></div>`],
  ['3. Cookies from other services',`<p>Some parts of our pages load from other providers: Google Fonts (typeface), cdnjs by Cloudflare (icons, QR codes), Unsplash (photos), AllEvents, Luma, organisers’ websites and wsrv.nl (event pictures) and GitHub Pages (hosting). These providers may receive your IP address and may use their own cookies or similar technology for security and performance. See the <a href="privacy.html">Privacy Policy</a> for more.</p>`],
  ['4. Analytics and advertising',`<p>We don’t use analytics, advertising or social media tracking cookies. If we add any, we’ll update this policy and ask for your consent first where the law requires it.</p>`],
  ['5. How to control or delete it',`<p>You can delete this site’s stored data at any time:</p><ul><li><b>Chrome / Edge:</b> click the icon to the left of the address bar, then Site settings → Delete data.</li><li><b>Safari:</b> Settings → Privacy → Manage Website Data, then remove this site.</li><li><b>Firefox:</b> click the padlock in the address bar, then Clear cookies and site data.</li></ul><p>Deleting it signs you out and removes your saved events, calendar and settings in that browser.</p>`],
  ['6. Changes',`<p>We’ll update this policy if the way we use cookies or storage changes, and change the “last updated” date above.</p>`]
])};
P.cookies.after=legalAfter;
P.careers=()=>hero('Join Us','Help millions of people discover experiences they love. We\'re a remote-friendly team that ships fast.')+`<div class="wrap" style="padding-top:40px;padding-bottom:70px"><div class="jobs">${[['Senior Frontend Engineer','Engineering · Remote'],['Product Designer','Design · Remote'],['Growth Marketing Manager','Marketing · New York'],['Partnerships Lead','Sales · London'],['Customer Success Associate','Support · Remote']].map(j=>`<div class="job"><div><b>${j[0]}</b><span>${j[1]}</span></div><button class="btn btn-outline" data-apply="${j[0]}">Apply</button></div>`).join('')}</div></div>`;
P.careers.after=()=>$$('[data-apply]').forEach(b=>b.onclick=()=>{const m=modal(`<div class="modal-h">Apply: ${b.dataset.apply}</div><div class="modal-b"><form id="apF"><div class="field"><label for="apName">Name</label><input id="apName" required autocomplete="name"></div><div class="field"><label for="apEmail">Email</label><input id="apEmail" type="email" required autocomplete="email"></div><div class="field"><label for="apUrl">Portfolio / LinkedIn URL</label><input id="apUrl"></div><button class="btn btn-primary btn-block">Submit application</button></form></div>`);$('#apF',m).onsubmit=e=>{e.preventDefault();closeModal();toast('Application submitted!')}});

P.qr=()=>hero('Free QR Code Generator','Create a QR code for your event page, ticket link or flyer in seconds.')+`<div class="wrap"><div class="tool-grid"><form class="card-box" id="qrForm"><div class="field"><label for="qrIn">URL or text</label><input id="qrIn" value="${esc(new URL('.',location.href).href)}" autocapitalize="off" autocomplete="off" spellcheck="false"></div><div class="field"><label for="qrSize">Size</label><select id="qrSize"><option value="200">Small</option><option value="260" selected>Medium</option><option value="320">Large</option></select></div><button class="btn btn-primary" id="qrGo">Generate QR code</button> <button type="button" class="btn btn-outline" id="qrDl">Download PNG</button></form><div class="qr-out" id="qrOut"></div></div></div>`;
/* the code is made by qrcode-generator (cdnjs), which takes every alphabet and emoji, and drawn here: with the white edge a scanner needs,
   and three times as large as it is shown, so it stays sharp in print */
P.qr.after=()=>{
  const out=$('#qrOut'), tell=t=>{ out.innerHTML=`<p class="qr-msg">${t}</p>`; }; let failed=false;
  const draw=()=>{
    const t=$('#qrIn').value.trim(), size=+$('#qrSize').value, lib=window.qrcode;
    if(!t) return tell('Type a link or some text to get its QR code.');
    if(!lib) return failed?tell('The QR code generator didn’t load. Check your connection, then <button type="button" class="link-btn" data-reload>try again</button>.'):tell('Loading…');
    lib.stringToBytes=s=>[...new TextEncoder().encode(s)];
    let q; try{ q=lib(0,'M'); q.addData(t); q.make(); }catch(e){ return tell('This text is too long for a QR code. Use a shorter one, or a link to it.'); }
    const n=q.getModuleCount(), px=Math.floor(size*3/(n+8)), c=document.createElement('canvas'), x=c.getContext('2d'); c.width=c.height=px*(n+8);
    x.fillStyle='#fff'; x.fillRect(0,0,c.width,c.height); x.fillStyle='#000';
    for(let r=0;r<n;r++) for(let k=0;k<n;k++) if(q.isDark(r,k)) x.fillRect((k+4)*px,(r+4)*px,px,px);
    c.style.width=size+'px'; c.setAttribute('role','img'); c.setAttribute('aria-label','QR code for '+t); out.replaceChildren(c);
  };
  $('#qrIn').oninput=$('#qrSize').onchange=draw;   // what is shown, and downloaded, is always what is in the box
  $('#qrForm').onsubmit=e=>{ e.preventDefault(); draw(); if($('canvas',out)) toast('Your QR code is ready','fa-qrcode'); };
  $('#qrDl').onclick=()=>{ const c=$('canvas',out); if(!c) return toast($('#qrIn').value.trim()?'There is no QR code to download yet':'Type a link or some text first','fa-info-circle');
    const a=document.createElement('a'); a.href=c.toDataURL('image/png'); a.download='allura-qr.png'; a.click(); };
  draw();
  const s=document.createElement('script'); s.src='https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js'; s.crossOrigin='anonymous';
  s.integrity='sha512-ZDSPMa/JM1D+7kdg2x3BsruQ6T/JpJo3jWDWkCZsP+5yVyp1KfESqLI+7RqB5k24F7p2cV7i2YHh/890y6P6Sw=='; s.onload=draw; s.onerror=()=>{ failed=true; draw(); }; document.head.appendChild(s);
};
P.utm=()=>hero('Trackable Link Generator','Build UTM-tagged links to see exactly which channels drive your ticket sales.')+`<div class="wrap"><div class="tool-grid"><form class="card-box" id="utmF">${[['url','Event URL *','https://'],['source','Campaign source *','facebook'],['medium','Campaign medium','social'],['campaign','Campaign name','summer_launch'],['content','Campaign content','banner_a']].map(f=>`<div class="field"><label for="utm-${f[0]}">${f[1]}</label><input id="utm-${f[0]}" data-u="${f[0]}" placeholder="${f[2]}" autocapitalize="off" autocomplete="off" spellcheck="false"${f[0]==='url'?' inputmode="url"':''}></div>`).join('')}</form>
  <div><div class="card-box"><h2 style="font-size:16px;margin-bottom:12px">Your trackable link</h2><div class="utm-out" id="utmOut"></div><button class="btn btn-primary" id="utmCopy" style="margin-top:14px"><i class="fa fa-copy"></i> Copy link</button></div></div></div></div>`;
P.utm.after=()=>{
  const ASK='Fill in the URL and source to generate your link.', BAD='Please enter a valid web address, like https://example.com/event.'; let link='';
  /* the web address in t, with https:// put in front where it's missing; null for anything else (an email address, ftp:, words) */
  const web=t=>{ if(/\s/.test(t)||(!/^https?:\/\//i.test(t)&&/^[a-z][a-z0-9+.-]*:(?!\d)/i.test(t))) return null;
    try{ const u=new URL(/^https?:\/\//i.test(t)?t:'https://'+t); return !u.username&&(u.hostname.includes('.')||u.hostname==='localhost')?u:null; }catch(e){ return null; } };
  const run=()=>{
    const v={}; $$('[data-u]').forEach(i=>v[i.dataset.u]=i.value.trim()); const u=v.url&&web(v.url), was=link; link='';
    if(u&&v.source){ ['source','medium','campaign','content'].forEach(k=>v[k]&&u.searchParams.set('utm_'+k,v[k])); link=u.href; }
    $('#utmOut').textContent=link||(v.url&&!u?BAD:ASK); $('#utmCopy').disabled=!link; if(link&&!was) say('Your trackable link is ready to copy');
  };
  $$('[data-u]').forEach(i=>i.oninput=run); $('#utmF').onsubmit=e=>{ e.preventDefault(); link?$('#utmCopy').focus():toast($('#utmOut').textContent,'fa-info-circle'); };
  $('#utmCopy').onclick=()=>copyText(link); run();
};

const INFO={
  'event-listing':['List Your Event for Free','Publish your event in minutes and reach millions of people looking for things to do.',[['fa-bolt','Ready in minutes','Your event page is there right after publishing.'],['fa-globe','Reach 20M+ people','Appear on city, category and search pages.'],['fa-ticket','Free ticketing','Sell tickets with zero organiser fees.']],'Create an Event',L.create],
  'event-manager-app':['Event Manager App','Manage events, check in attendees and track sales — all from your phone.',[['fa-qrcode','QR check-in','Scan tickets in under a second.'],['fa-line-chart','Live sales','Watch sales roll in on the go.'],['fa-bell','Instant alerts','Get notified for every order.']],'Get the App','app.html'],
  'events-on-demand':['Host Recorded Events','Sell access to pre-recorded workshops, classes and performances.',[['fa-play-circle-o','Upload once','Sell your recording forever.'],['fa-lock','Secure access','Only ticket buyers can watch.'],['fa-money','Passive income','Earn while you sleep.']],'Create a Recorded Event',L.create],
  'blog':['Allura Events Blog','Tips, trends and stories for event-goers and organisers.',[['fa-pencil','Organiser guides','Plan, promote and sell out.'],['fa-fire','Trending events','What everyone is talking about.'],['fa-users','Community stories','Real people, real moments.']],'Promote your event',L.promote],
  'event-promotion':['Learn Event Marketing','Free lessons on promoting events and selling more tickets.',[['fa-graduation-cap','Beginner course','The essentials of event promotion.'],['fa-bullhorn','Social media playbooks','Templates that convert.'],['fa-envelope','Email marketing','Fill seats with your list.']],'Start learning',L.promote],
  'events-listing-plugin':['Event Listing Plugin','Show your events on your own website with a beautiful, embeddable widget.',[['fa-code','Copy & paste','One snippet, any website.'],['fa-paint-brush','Match your brand','Customise colours and layout.'],['fa-refresh','Always in sync','New events appear automatically.']],'Get the plugin',L.create],
  'media-kit':['Media Kit','Logos, brand guidelines and press resources.',[['fa-picture-o','Logos','Light and dark versions.'],['fa-font','Typography','We use Outfit across the product.'],['fa-tint','Colours','Brand orange #F2884B on near-black #171717.']],'Contact press','contact.html'],
  'affiliate-program':['Affiliate Program','Earn commission by sharing events you love.',[['fa-link','Share links','Get a unique link for any event.'],['fa-percent','Earn per ticket','Get paid for every sale you drive.'],['fa-bar-chart','Track earnings','Real-time affiliate dashboard.']],'Join the program','contact.html'],
  'events-api':['Events API','Access millions of events programmatically for your app or website.',[['fa-database','Rich data','Titles, dates, venues, categories and more.'],['fa-tachometer','Fast & reliable','Built for scale.'],['fa-key','Simple auth','Start with a free API key.']],'Request API access','contact.html'],
  'write-for-us':['Write for Us','Share your expertise on events, marketing and community building.',[['fa-lightbulb-o','Pitch an idea','Tell us what you want to write about.'],['fa-pencil-square-o','Draft & edit','We help polish your piece.'],['fa-rocket','Get published','Reach our readers worldwide.']],'Pitch a story','contact.html'],
  'media-coverage':['Media Coverage','Allura Events in the news.',[['fa-newspaper-o','Press releases','Our latest announcements.'],['fa-microphone','Interviews','Conversations with our team.'],['fa-trophy','Awards','Recognition from the industry.']],'Press enquiries','contact.html'],
};
// an address without a topic, or with one we don't have, is the blog's: seo.js reads the corrected address
P.info=()=>{let k=qs.get('p'); if(!Object.hasOwn(INFO,k)){ k='blog'; history.replaceState(history.state,'','info.html?p=blog'); } const d=INFO[k];document.title=d[0]+' | Allura Events';
  return hero(d[0],d[1])+`<div class="wrap"><section class="sec"><div class="feat-grid">${d[2].map(f=>`<div class="feat"><i class="fa ${f[0]}"></i><h2>${f[1]}</h2><p>${f[2]}</p></div>`).join('')}</div></section>
  ${k==='blog'?`<section class="sec"><h2 class="sec-title">Latest posts</h2><div class="places">${['10 ways to sell out your next event','How to price your tickets','The rise of micro-festivals','Building a loyal event community'].map((t,i)=>`<div class="place"><div class="ph" style="background:linear-gradient(135deg,${AE.PALETTES[i][0]},${AE.PALETTES[i][1]})">${['📈','💸','🎪','🤝'][i]}</div><div class="t"><b>${t}</b><span>${4+i} min read</span></div></div>`).join('')}</div></section>`:''}
  <section class="sec" style="padding-bottom:70px"><div class="cta-band"><h2>${d[0]}</h2><p>${d[1]}</p><a class="btn btn-white btn-lg" href="${d[4]}">${d[3]}</a></div></section></div>`};

/* expose shared helpers for page modules (tradeshows.js) */
window.AEUI = { $, $$, esc, fmtN, picAt, picSrc, PIC_GONE, modal, closeModal, closeMenu, toast, store, qs, EXT, fold, dateWin, tsDates, icsFile, mapLink, copyText, keepFocus, tsFailed, tsFirst, tsAsk, tsDecode, tsFindBySrc, tsDetail, tsOne, tsFile, tsImg, tsName, decodeEnt, tsRow, tsLive, isLive, tsShownSources, TS_HIDDEN_SRC,
  requireAuth, authModal, user, L, grid, card, cover, fmtDate, currentCity, cityOf, renderHeader };

/* ---------- boot ---------- */
function boot(){
  let page=document.body.dataset.page;
  if(page==='event'&&/^ts-\d+$/.test(qs.get('id')||'')) page='tsevent';   // event.html?id=ts-<id>: a trade show's own page (tradeshows.js)
  const fn=P[page]||(window.AE_PAGES||{})[page];
  if(!['promote','ticketing'].includes(page)) renderHeader(); else $('#hdr')?.remove();
  say('');   // the place for spoken messages is there before the first one
  const app=$('#app'); if(fn) app.innerHTML=fn();
  fn&&fn.after&&fn.after();
  renderFooter();
}
// render at once; the home "What's on" fills in when the city's real events arrive (live-events.js)
document.readyState==='loading'?document.addEventListener('DOMContentLoaded',boot):boot();
})();
