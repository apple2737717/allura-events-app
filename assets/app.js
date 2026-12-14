/* Allura Events — shared UI + page renderers */
(function(){
const AE = window.AE;
const $ = (s,r=document)=>r.querySelector(s);
const $$ = (s,r=document)=>[...r.querySelectorAll(s)];
const qs = new URLSearchParams(location.search);
const esc = s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmtN = n=>n.toLocaleString('en-US');

/* ---------- storage (safe) ---------- */
const store = {
  get(k,d){try{const v=localStorage.getItem('ae_'+k);return v?JSON.parse(v):d}catch(e){return d}},
  set(k,v){try{localStorage.setItem('ae_'+k,JSON.stringify(v))}catch(e){}}
};
/* user-created events */
store.get('created',[]).forEach(e=>{e.date=new Date(e.date);AE.EVENTS.unshift(e)});

const user = ()=>store.get('user',null);
const saved = ()=>store.get('saved',[]);
const currentCity = ()=>{
  const slug = qs.get('c') || store.get('city','new-york');
  return AE.CITIES.find(c=>c.slug===slug) || {slug, name: slug.replace(/-/g,' ').replace(/\b\w/g,m=>m.toUpperCase()), country:'', count:0, emo:'📍', sky:'linear-gradient(180deg,#bde0fe,#4a6fa5)'};
};
const cityOf = s=>AE.CITIES.find(c=>c.slug===s);
const catOf = s=>AE.CATEGORIES.find(c=>c.slug===s) || (AE.CAT_DEFS[s]&&{slug:s,...AE.CAT_DEFS[s]}) || AE.SCENE.find(c=>c.slug===s);
/* an event disappears once it's over: after its end date (or start date when no end is known) has fully passed */
const endOfDay = d=>{const t=new Date(d);t.setHours(23,59,59,999);return t};
const isLive = e=>endOfDay(e.end||e.date) >= new Date();

/* ---------- links ---------- */
const L = {
  /* city and category pages are gone: both open the trade show search for that city */
  home:'index.html', city:c=>'tradeshows.html?city='+encodeURIComponent(((window.AE&&AE.CITIES)||[]).find(x=>x.slug===c)?.name||String(c).replace(/-/g,' ').replace(/\b\w/g,m=>m.toUpperCase())), cat:(c,cat)=>L.city(c),
  ev:id=>'event.html?id='+id, tsSrc:u=>'tradeshows.html?src='+encodeURIComponent(u), search:q=>'search.html?q='+encodeURIComponent(q), locations:'locations.html',
  create:'create.html', foryou:'recommended.html', pricing:'pricing.html', promote:'promote.html', ticketing:'ticketing.html',
  info:p=>'info.html?p='+p,
};
const EXT = '#" data-ext="1'; // external placeholder

/* ---------- date helpers ---------- */
const DAYS=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'], MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const fmtDate = d=>DAYS[d.getDay()]+', '+String(d.getDate()).padStart(2,'0')+' '+MON[d.getMonth()];
const fmtLong = d=>DAYS[d.getDay()]+', '+d.getDate()+' '+MON[d.getMonth()]+' '+d.getFullYear();
const priceTxt = e=> e.live&&!e.priced ? 'See details' :e.price ? e.currency+' '+e.price : 'Free';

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
/* Luma pictures come as the organiser's full upload (one was 2.5 MB); its image CDN serves a card-sized copy */
const smallImg=(u,w)=>/^https:\/\/images\.lumacdn\.com\/(?!cdn-cgi\/)/.test(u||'')?u.replace('images.lumacdn.com/',`images.lumacdn.com/cdn-cgi/image/format=auto,fit=cover,dpr=2,quality=75,width=${w}/`):u;
function cover(e, big){
  if(e.image) return `<div class="cover ${big?'cover-big':''}" style="padding:0;background:#ddd"><img src="${esc(smallImg(e.image,big?900:420))}" alt="" loading="lazy" style="width:100%;height:100%;object-fit:cover"></div>`;
  const [a,b,c] = e.pal;
  const words = e.title.split(' ');
  const t1 = words.slice(0,Math.ceil(words.length/2)).join(' '), t2 = words.slice(Math.ceil(words.length/2)).join(' ');
  const {ink,shadow} = coverInk(a,b,c);
  // sizes are relative to the artwork's own width (container queries), so it never forces its column wider
  return `<div class="cover ${big?'cover-big':''}" style="background:radial-gradient(70% 90% at 80% 20%,${b} 0%,transparent 70%),linear-gradient(135deg,${a},${b})">
    <div class="cover-t" style="color:${ink};${shadow?'':'text-shadow:none'}">${esc(t1)}<br><span>${esc(t2)}</span></div>
    <div class="cover-e">${e.emo}</div></div>`;
}
const faceColors=['#f4a261','#2a9d8f','#e76f51','#8ecae6','#b5838d','#ffb703'];
const faces = n=>`<span class="faces">${[0,1,2].map(i=>`<i style="background:${faceColors[(n+i)%6]}"></i>`).join('')}</span>`;

// ref: 'world' shows "City, Country" instead of the venue; 'fy' (For You) shows "Venue · City". why: optional reason line (For You).
function card(e, ref, why){
  const s = saved().includes(e.id);
  if(e.live){ // real event (collected by the scanner): open its page in our Trade Shows list, never the site it came from
    const href=L.tsSrc(e.url);
    return `<li class="ev-card">
    <a class="ev-thumb" href="${href}" aria-label="${esc(e.title)}">${cover(e)}${e.status!=='scheduled'?`<span class="ev-badge">${esc(e.status)}</span>`:''}</a>
    <div class="ev-meta">
      <div class="ev-date"><i class="fa fa-calendar-o"></i> ${fmtDate(e.date)}${e.time?' • '+e.time:''}${e.end&&+e.end!==+e.date?' – '+fmtDate(e.end):''}</div>
      <h3><a href="${href}">${esc(e.title)}</a></h3>
      <div class="ev-loc">${esc(ref==='world'?e.cityName+(e.country?', '+e.country:''):e.venue)}</div>
      <div class="ev-foot"><span class="price"><a href="${href}" style="color:inherit"><i class="fa fa-ticket"></i> ${priceTxt(e)}</a></span></div>
    </div></li>`;
  }
  const badge = e.pick?'<span class="ev-badge pick">Editor\'s pick</span>':e.featured?'<span class="ev-badge">Featured</span>':e.trending?'<span class="ev-badge">Trending</span>':'';
  return `<li class="ev-card">
    <a class="ev-thumb" href="${L.ev(e.id)}" aria-label="${esc(e.title)}">${cover(e)}${badge}${e.off?`<span class="ev-off">${e.off}% Off</span>`:''}</a>
    <button class="star-btn ${s?'on':''}" data-save="${e.id}" aria-label="Save event"><i class="fa fa-star${s?'':'-o'}"></i></button>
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
let tsPromise=null, tsCache=null;
/* compact record (tradeshows.json / bucket files) -> show object */
const tsDecode=(x,today=new Date().toISOString().slice(0,10))=>x.name?{...x,past:(x.end||x.start||'9')<today&&x.precision!=='month'}:({
  id:x.i,name:x.n,start:x.s||null,end:x.e||null,precision:x.p==='m'?'month':'day',city:x.ci||null,country:x.co||null,venue:x.v||null,
  industries:x.in||null,organizer:x.o||null,website:x.w||null,cycle:x.cy&&!/^(unknown|n\/?a|none|-)$/i.test(x.cy)?x.cy:null,status:x.st||'scheduled',past:!!x.x,firstSeen:x.f,lastSeen:x.l,
  dates:x.dt||null,dateCount:x.dn||null,schedule:x.sc||null,   // long ranges: next real dates / what the listing says about them
  sources:(x.so||[]).map(s=>({source:s[0],label:TS_LABEL[s[0]]||s[0],url:s[1],calendar:s[2]||null,calendarId:s[3]||null})),
  ...(x.description!=null&&{description:x.description}),...(x.address!=null&&{address:x.address}),
  ...(x.lat!=null&&{lat:x.lat,lng:x.lng}),...(x.image!=null&&{image:x.image}),...(x.im&&{image:x.im})});   // im: picture URL in tradeshows-first.json
/* the trade show list. data/tradeshows-first.json says how many pieces it comes in (data/tradeshows/l-000.json…, 5000 shows each)
   and which version of the data they are (generatedAt); they download side by side and onPart({events,loaded,chunks,count})
   hears each time the list grows (pieces are added in order, so the shows so far are always the start of the list).
   Older data without pieces: the single data/tradeshows.json.
   Saved copy: the pieces are kept in this browser (Cache Storage, one data version at a time). A repeat visit shows the saved
   list at once with nothing to download; the newest version is checked in the background and, once the scanner has written a
   newer one, downloaded and swapped in (the 'ae:tradeshows' event tells the page). Piece URLs carry the version (?v=), so a
   site update that leaves the data alone never makes anyone download the list again. */
let tsFirstP=null;
const tsFirstRaw=()=>tsFirstP||(tsFirstP=fetch('data/tradeshows-first.json',{cache:'no-cache'}).then(r=>r.ok?r.json():null).catch(()=>null));
const tsParts=new Set();
const TS_STORE='ae-tradeshows', TS_VER='ae.tsList';
const tsPieceUrl=(k,v)=>`data/tradeshows/l-${String(k).padStart(3,'0')}.json?v=${encodeURIComponent(v)}`;
const tsStoreOpen=()=>{ try{ return 'caches' in window?caches.open(TS_STORE).catch(()=>null):Promise.resolve(null); }catch(e){ return Promise.resolve(null); } };
// a complete version is saved: remember it, and drop every other version's pieces
const tsKept=f=>{ try{ localStorage.setItem(TS_VER,JSON.stringify({v:f.generatedAt,chunks:f.chunks})); }catch(e){ return; }
  const tag='v='+encodeURIComponent(f.generatedAt);
  tsStoreOpen().then(c=>c&&c.keys().then(ks=>ks.forEach(q=>{ if(!q.url.endsWith(tag)) c.delete(q); }))).catch(()=>{}); };
let tsSavedP=null;
// the saved list as {generatedAt, parts}, or null (none yet, incomplete, or this browser keeps no Cache Storage)
const tsSaved=()=>tsSavedP||(tsSavedP=(async()=>{
  let ver=null; try{ ver=JSON.parse(localStorage.getItem(TS_VER)||'null'); }catch(e){}
  if(!ver||!ver.v||!ver.chunks) return null;
  const c=await tsStoreOpen(); if(!c) return null;
  const rs=await Promise.all(Array.from({length:ver.chunks},(_,k)=>c.match(tsPieceUrl(k,ver.v))));
  if(rs.some(r=>!r)) return null;
  return {generatedAt:ver.v, parts:await Promise.all(rs.map(r=>r.json()))};
})().catch(()=>null));
// download every piece of version f, saving each; onGrow(events,n) hears the list grow in order. Resolves the decoded list.
function tsDownload(f,today,onGrow){
  const store=tsStoreOpen(), parts=new Array(f.chunks); let ready=0, saved=0;
  return Promise.all(Array.from({length:f.chunks},(_,k)=>{ const u=tsPieceUrl(k,f.generatedAt);
    return fetch(u).then(r=>{ if(!r.ok) throw new Error('no data');
      const copy=r.clone(); store.then(c=>c&&c.put(u,copy).then(()=>{ if(++saved===f.chunks) tsKept(f); })).catch(()=>{});
      return r.json();
    }).then(a=>{
      parts[k]=a.map(x=>tsDecode(x,today));
      let n=ready; while(n<parts.length&&parts[n]) n++;
      // the page hears the list grow once, when its first piece is in (5000 shows: far past the first screen). Telling it
      // after every piece meant copying the whole list so far each time, work that grew with every piece.
      if(n>ready){ const first=!ready; ready=n; if(onGrow&&first&&n<parts.length) onGrow(parts.slice(0,n).flat().filter(tsLive),n); }
    }); })).then(()=>parts.flat());
}
function loadTradeshows(onPart){
  if(onPart){ if(tsCache) onPart({events:tsCache.events,loaded:1,chunks:1,count:tsCache.events.length}); else tsParts.add(onPart); }
  if(tsPromise) return tsPromise;
  const today=new Date().toISOString().slice(0,10);
  const done=(generatedAt,list)=>{ const events=list.filter(tsLive); return {generatedAt,count:events.length,events,upcoming:events.length}; };
  tsPromise=tsSaved().then(s=>{
    if(s){
      // the saved copy now; a moment later, quietly fetch a newer version if there is one and hand it to the page
      setTimeout(()=>tsFirstRaw().then(f=>{ if(!f||!f.chunks||f.generatedAt===s.generatedAt) return;
        return tsDownload(f,today).then(list=>{ tsCache=done(f.generatedAt,list); document.dispatchEvent(new CustomEvent('ae:tradeshows',{detail:tsCache})); });
      }).catch(()=>{}),1500);
      return done(s.generatedAt,s.parts.flat().map(x=>tsDecode(x,today)));
    }
    return tsFirstRaw().then(f=>{
      if(!f||!f.chunks) return fetch('data/tradeshows.json',{cache:'no-cache'}).then(r=>{if(!r.ok)throw new Error('no data');return r.json()}).then(d=>done(d.generatedAt,d.events.map(x=>tsDecode(x,today))));
      return tsDownload(f,today,(events,n)=>tsParts.forEach(cb=>{try{cb({events,loaded:n,chunks:f.chunks,count:f.count})}catch(e){console.error(e)}}))
        .then(list=>done(f.generatedAt,list));
    });
  }).then(c=>{ tsCache=c; tsParts.clear(); return c; });
  tsPromise.catch(()=>{tsPromise=null;tsParts.clear()});
  return tsPromise;
}
/* the first ~400 shows in list order (data/tradeshows-first.json): enough for the Trade Shows page's first screen while the
   pieces download (or the saved copy is read). Resolves null when the file is missing (older data) or the full list is already in. */
function loadTradeshowsFirst(){
  if(tsCache) return Promise.resolve(null);
  const today=new Date().toISOString().slice(0,10);
  return tsFirstRaw().then(d=>d&&!tsCache?{count:d.count,events:d.events.map(x=>tsDecode(x,today)).filter(tsLive)}:null);
}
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
/* a single show for its own page, without downloading the whole list: the bucket first, the full list only as a fallback (older bucket files) */
const tsOne=id=>tsBucket(id).then(x=>x&&(x.i||x.name)?tsDecode(x):loadTradeshows().then(d=>{const e=d.events.find(s=>s.id===id);return e?tsDetail(id).then(det=>({...e,...det})):null}));
const decodeEnt=s=>{if(!/&[#\w]+;/.test(s))return s;const t=document.createElement('textarea');t.innerHTML=s;return t.value}; // scraped names can carry HTML entities (&rsquo;)
const tsName=s=>{s=decodeEnt(String(s));return /\p{Ll}/u.test(s)?s:s.toLowerCase().replace(/(^|[\s(\/-])(\p{Ll})/gu,(m,a,b)=>a+b.toUpperCase())};
const TS_MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
function tsRow(e){
  const s=e.start?new Date(e.start+'T00:00:00'):null;
  return `<a class="ts-row" href="event.html?id=ts-${e.id}"><div class="ts-date">${s?`<span>${TS_MON[s.getMonth()]}</span><b>${e.precision==='month'?'TBA':s.getDate()}</b>`:'<b>?</b>'}</div>
    <div class="ts-main"><h3>${esc(tsName(e.name))}</h3><div class="ts-meta"><span><i class="fa fa-map-marker"></i> ${esc([e.city,e.country].filter(Boolean).join(', '))}</span>${e.venue?`<span><i class="fa fa-building-o"></i> ${esc(e.venue)}</span>`:''}</div></div></a>`;
}
// a trade show is removed once it's over: day-precise -> after its last day; month-only -> after that month
function tsLive(e){
  if(!e.start) return true;
  if(e.precision==='month'){const [y,m]=e.start.split('-').map(Number);return new Date(y,m,0,23,59,59,999)>=new Date()}
  return endOfDay(new Date((e.end||e.start)+'T00:00:00'))>=new Date();
}
const tsMatch=(e,q)=>(e.name+' '+(e.city||'')+' '+(e.country||'')+' '+(e.industries||'')+' '+(e.venue||'')).toLowerCase().includes(q);

/* ---------- toast ---------- */
let toastT;
function toast(msg, icon='fa-check-circle'){
  $('.toast')?.remove(); clearTimeout(toastT);
  const t=document.createElement('div'); t.className='toast'; t.innerHTML=`<i class="fa ${icon}"></i>${msg}`;
  document.body.appendChild(t); toastT=setTimeout(()=>t.remove(),2600);
}

/* ---------- modal ---------- */
function modal(html, cls=''){
  closeModal();
  const bg=document.createElement('div'); bg.className='modal-bg';
  bg.innerHTML=`<div class="modal ${cls}"><button class="modal-x" aria-label="Close">×</button>${html}</div>`;
  bg.addEventListener('click',e=>{if(e.target===bg||e.target.classList.contains('modal-x'))closeModal()});
  document.body.appendChild(bg); document.body.style.overflow='hidden';
  return bg;
}
function closeModal(){ $('.modal-bg')?.remove(); document.body.style.overflow=''; }
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeModal()});

function cityModal(){
  const m = modal(`<div class="modal-h">Select your city</div><div class="modal-b">
    <div class="city-search"><i class="fa fa-search"></i><input id="cityQ" placeholder="Search for your city" autofocus></div>
    <button class="detect" id="detect"><i class="fa fa-crosshairs"></i> Detect my location</button>
    <div class="city-list" id="cityList"></div></div>`);
  const render=q=>{
    const l=AE.CITIES.filter(c=>c.name.toLowerCase().includes(q.toLowerCase()));
    /* picking a city sets it and reloads the home page, which shows that city's events */
    $('#cityList',m).innerHTML = l.map(c=>`<a href="${L.home}" data-city="${c.slug}"><i class="fa fa-map-marker"></i>${c.name}<small style="color:#999;margin-left:auto">${c.country}</small></a>`).join('')
      || (q?`<a href="${L.home}" data-city="${q.toLowerCase().trim().replace(/\s+/g,'-')}"><i class="fa fa-search"></i>Explore events in "${esc(q)}"</a>`:'');
  };
  render(''); $('#cityQ',m).oninput=e=>render(e.target.value);
  $('#cityList',m).onclick=e=>{const a=e.target.closest('[data-city]'); if(a) store.set('city',a.dataset.city)};
  $('#detect',m).onclick=()=>{toast('Location detected: New York','fa-map-marker'); store.set('city','new-york'); setTimeout(()=>location.href=L.home,500)};
}

function authModal(next){
  const m = modal(`<div class="auth"><div class="art"><div class="big">🎟️</div><h3>Discover events<br>you'll love.</h3><p style="opacity:.85;font-size:13px">Join 20M+ people who never miss out on what's happening around them.</p></div>
    <div class="form"><h3>Sign in to Allura Events</h3><p>Save events, get updates and book tickets faster.</p>
      <button class="sso" data-sso="Google"><i class="fa fa-google" style="color:#ea4335"></i> Continue with Google</button>
      <button class="sso" data-sso="Facebook"><i class="fa fa-facebook-official" style="color:#1877f2"></i> Continue with Facebook</button>
      <button class="sso" data-sso="Apple"><i class="fa fa-apple"></i> Continue with Apple</button>
      <div class="or">or</div>
      <form id="authForm"><div class="field"><label>Email address</label><input type="email" required placeholder="you@example.com" id="authEmail"></div>
      <div class="field"><label>Your name</label><input required placeholder="First and last name" id="authName"></div>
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
    <div class="copy-row"><input readonly value="${esc(url)}"><button id="copyLink">Copy</button></div></div>`);
  $('#copyLink',m).onclick=()=>{navigator.clipboard?.writeText(url).catch(()=>{});toast('Link copied to clipboard')};
}

/* ---------- header ---------- */
function renderHeader(){
  const h = $('#hdr'); if(!h) return;
  const c = currentCity(), u = user();
  const dark = document.body.dataset.page==='home' || document.body.dataset.page==='locations';
  h.className = 'hdr'+(dark?' dark':'');
  const pg = document.body.dataset.page;
  const nav = [['Trade Shows','tradeshows.html', pg==='tradeshows'], ['My Calendar','calendar.html', pg==='calendar'], ['For You', L.foryou, pg==='recommended'], ['Organisers', L.pricing, ['pricing','promote','ticketing'].includes(pg)]];
  const icons = ['fa-building-o','fa-calendar','fa-heart-o','fa-bullhorn'];
  /* desktop: logo | nav | city, search, account, eventsPro, Create event
     tablet/phone (<=980px): logo | eventsPro, account, menu button — nav, search, city and Create event move into the drawer */
  h.innerHTML = `<div class="wrap">
    <div class="hdr-left"><a class="logo" href="${L.home}" aria-label="Allura Events home"><img src="assets/brand/allura-events-logo-light.webp" alt="Allura Events" width="490" height="118"></a></div>
    <nav class="hdr-nav" id="hdrNav" aria-label="Main">${nav.map(n=>`<a href="${n[1]}" class="${n[2]?'active':''}" ${n[2]?'aria-current="page"':''}>${n[0]}</a>`).join('')}</nav>
    <div class="hdr-right">
      <button class="city-btn" id="cityBtn"><i class="fa fa-map-marker"></i> <span class="cn">${esc(c.name)}</span> <i class="fa fa-angle-down"></i></button>
      <form class="hdr-search" id="hdrSearch" role="search"><i class="fa fa-search"></i><input name="q" placeholder="Search events" autocomplete="off" aria-label="Search events"></form>
      ${window.AEPRO&&AEPRO.isPro()?`<a class="pro-pill is-pro" href="pro.html" title="eventsPro">events<b>Pro</b></a>`:`<a class="pro-pill" href="pro.html" title="Get eventsPro"><span class="pp-get">Get&nbsp;</span>events<b>Pro</b></a>`}
      <span id="hdrBell"></span>
      <div class="user-wrap">${u?`<button class="avatar-btn" id="userBtn" aria-label="Account menu"><span class="avatar">${esc(u.name[0]||'U').toUpperCase()}</span></button>`
        :`<button class="signin-btn" id="signinBtn">Sign in</button>`}</div>
      <a class="hdr-cta" href="${L.create}"><span>Create event</span> ↗</a>
      <button class="hdr-burger" id="burger" aria-label="Open menu" aria-expanded="false" aria-controls="hdrDrawer"><i class="fa fa-bars"></i></button>
    </div></div>
    <div class="hdr-drawer" id="hdrDrawer" hidden>
      <form class="hd-search" id="hdSearch" role="search"><i class="fa fa-search"></i><input name="q" placeholder="Search events, trade shows, cities…" autocomplete="off" aria-label="Search events"></form>
      <nav class="hd-nav" aria-label="Main">${nav.map((n,i)=>`<a href="${n[1]}" class="${n[2]?'active':''}" ${n[2]?'aria-current="page"':''}><i class="fa ${icons[i]}"></i>${n[0]}<i class="fa fa-angle-right hd-go"></i></a>`).join('')}</nav>
      <div class="hd-row"><button class="hd-city" id="hdCity"><i class="fa fa-map-marker"></i> ${esc(c.name)} <span>Change</span></button></div>
      <a class="btn btn-primary btn-lg hd-create" href="${L.create}">Create event ↗</a>
    </div>`;
  const drawer=$('#hdrDrawer'), burger=$('#burger');
  const setDrawer=open=>{ drawer.hidden=!open; h.classList.toggle('menu-open',open); burger.setAttribute('aria-expanded',open); burger.setAttribute('aria-label',open?'Close menu':'Open menu'); burger.innerHTML=`<i class="fa ${open?'fa-times':'fa-bars'}"></i>`; document.documentElement.classList.toggle('no-scroll',open); };
  burger.onclick=()=>setDrawer(drawer.hidden);
  $$('a',drawer).forEach(a=>a.addEventListener('click',()=>setDrawer(false)));
  $('#hdCity').onclick=()=>{setDrawer(false);cityModal()};
  if(!window.__aeEsc){ window.__aeEsc=1; addEventListener('keydown',e=>{ if(e.key==='Escape'&&!$('#hdrDrawer')?.hidden){ $('#burger').click(); } }); addEventListener('resize',()=>{ if(innerWidth>980&&!$('#hdrDrawer')?.hidden) $('#burger').click(); }); }
  attachSuggest($('#hdSearch'));
  window.AEPRO&&AEPRO.renderBell($('#hdrBell'));
  $('#cityBtn').onclick=cityModal;
  $('#signinBtn') && ($('#signinBtn').onclick=()=>authModal());
  $('#userBtn') && ($('#userBtn').onclick=e=>{e.stopPropagation();toggleUserMenu()});
  attachSuggest($('#hdrSearch'));
  const onScroll=()=>h.classList.toggle('scrolled',scrollY>(dark?260:4));
  onScroll(); window.removeEventListener('scroll',window.__aeScroll||(()=>{})); window.__aeScroll=onScroll; addEventListener('scroll',onScroll,{passive:true});
}
function toggleUserMenu(){
  const w=$('.user-wrap'); const ex=$('.user-menu',w); if(ex){ex.remove();return}
  const u=user(); const m=document.createElement('div'); m.className='user-menu';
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
document.addEventListener('click',e=>{ if(!e.target.closest('.user-wrap')) $('.user-menu')?.remove(); });

/* search suggest */
/* onSearch(term): optional in-page search (home page filters "What's on" instead of opening search.html) */
function attachSuggest(form, onSearch){
  if(!form) return; const inp=$('input',form); form.style.position='relative';
  let box;
  const close=()=>{box?.remove();box=null};
  inp.addEventListener('focus',()=>loadTradeshows().catch(()=>{}),{once:true});
  inp.addEventListener('input',()=>{
    const q=inp.value.trim().toLowerCase(); close(); if(!q) return;
    const tss=tsCache&&q.length>1?tsCache.events.filter(e=>!e.past&&tsMatch(e,q)).slice(0,4):[];
    const evs=AE.EVENTS.filter(e=>(e.title+' '+e.venue+' '+e.cityName).toLowerCase().includes(q)).slice(0,5);
    const cats=AE.CATEGORIES.filter(c=>c.name.toLowerCase().includes(q)).slice(0,3);
    const cities=AE.CITIES.filter(c=>c.name.toLowerCase().includes(q)).slice(0,3);
    box=document.createElement('div'); box.className='suggest';
    box.innerHTML=(evs.length?'<div class="s-label">Events</div>'+evs.map(e=>`<a href="${L.ev(e.id)}"><span class="s-thumb" style="background:linear-gradient(135deg,${e.pal[0]},${e.pal[1]})"></span><span>${esc(e.title)}<small>${fmtDate(e.date)} · ${esc(e.cityName)}</small></span></a>`).join(''):'')
      +(tss.length?'<div class="s-label">Trade shows</div>'+tss.map(e=>`<a href="event.html?id=ts-${e.id}"><i class="fa fa-building-o" style="width:20px;text-align:center;color:var(--accent)"></i><span>${esc(tsName(e.name))}<small>${e.start?e.start.slice(0,7):'TBA'} · ${esc([e.city,e.country].filter(Boolean).join(', '))}</small></span></a>`).join(''):'')
      +(cats.length&&onSearch?.pick?'<div class="s-label">Categories</div>'+cats.map(c=>`<a href="#whatsOn" data-pickcat="${c.slug}"><span style="font-size:20px">${c.emo}</span>${c.name}</a>`).join(''):'')
      +(cities.length?'<div class="s-label">Cities</div>'+cities.map(c=>`<a href="${L.city(c.slug)}"><i class="fa fa-map-marker" style="color:var(--brand-dark);width:20px;text-align:center"></i>${c.name}</a>`).join(''):'')
      +`<a href="${onSearch?'#whatsOn':L.search(inp.value)}" data-insearch><i class="fa fa-search" style="width:20px;text-align:center;color:#888"></i>${onSearch?'See events for':'Search for'} "<b>${esc(inp.value)}</b>"</a>`;
    if(onSearch) $('[data-insearch]',box).onmousedown=e=>{e.preventDefault();close();onSearch(inp.value.trim())};
    $$('[data-pickcat]',box).forEach(a=>a.onmousedown=e=>{e.preventDefault();close();inp.value='';onSearch.pick(a.dataset.pickcat)});
    form.appendChild(box);
  });
  inp.addEventListener('blur',()=>setTimeout(close,180));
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
    <div class="ftr-brand"><a href="${L.home}"><img src="assets/brand/allura-events-logo-light.webp" alt="Allura Events" width="490" height="118"></a>
      <p class="tag">Concerts, festivals and trade shows, from your neighbourhood to the world’s biggest convention halls.</p></div>
    <nav class="ftr-cols" aria-label="Footer">
      <div><h3>Discover</h3><ul>${li('Events for You',L.foryou)+li('Trade Shows & Expos','tradeshows.html')+li('Virtual Events','online.html')+li('My Calendar','calendar.html')+li('Get Event Updates','subscribe.html')}</ul></div>
      <div><h3>For organisers</h3><ul>${li('List Your Event',L.create)+li('Promote Your Event',L.promote)+li('Ticketing',L.ticketing)+li('Pricing',L.pricing)+li('QR Code Generator','qr-code-generator.html')+li('Trackable Link Generator','utm-builder.html')}</ul></div>
      <div><h3>Company</h3><ul>${li('About','about.html')+li('Careers','careers.html')+li('Contact','contact.html')+li('Blog',L.info('blog'))}</ul></div>
    </nav></div>
  <div class="bottom"><div class="wrap"><span>© ${new Date().getFullYear()} Allura Events</span>
    <ul class="ftr-legal">${li('Terms','terms.html')+li('Privacy','privacy.html')+li('Cookies','cookies.html')}</ul>
    <a href="#" id="toTop" class="ftr-top" aria-label="Back to top"><i class="fa fa-angle-up"></i></a></div></div>`;
  $('#toTop').onclick=e=>{e.preventDefault();scrollTo({top:0,behavior:'smooth'})};
}

/* ---------- global delegated events ---------- */
document.addEventListener('click',e=>{
  const ext=e.target.closest('[data-ext]');
  if(ext){e.preventDefault();toast('External link — placeholder','fa-external-link');return}
  const sv=e.target.closest('[data-save]');
  if(sv){e.preventDefault();requireAuth(()=>{
    const id=sv.dataset.save; let s=saved(); const on=!s.includes(id);
    s = on? [...s,id] : s.filter(x=>x!==id); store.set('saved',s);
    $$(`[data-save="${id}"]`).forEach(b=>{b.classList.toggle('on',on);const i=$('i',b); if(i&&i.className.includes('star')) i.className='fa fa-star'+(on?'':'-o')});
    toast(on?'Added to your interested events':'Removed from interested events', on?'fa-star':'fa-star-o');
  })}
});

/* ---------- reusable blocks ---------- */
const storeBadges = (ref)=>`<a class="store-badge" href="${EXT}"><i class="fa fa-play"></i><span><small>Get it on</small><b>Google Play</b></span></a>
  <a class="store-badge" href="${EXT}"><i class="fa fa-apple"></i><span><small>Download on the</small><b>App Store</b></span></a>`;
function qrSVG(seed=7,size=21){
  let s=seed, r=()=>{s=(s*9301+49297)%233280;return s/233280};
  let cells='';
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const finder=(x<7&&y<7)||(x>=size-7&&y<7)||(x<7&&y>=size-7);
    let on;
    if(finder){const fx=x<7?x:x-(size-7),fy=y<7?y:y-(size-7);on=(fx===0||fx===6||fy===0||fy===6)||(fx>=2&&fx<=4&&fy>=2&&fy<=4)}
    else on=r()>.52;
    if(on) cells+=`<rect x="${x}" y="${y}" width="1" height="1"/>`;
  }
  return `<svg viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges" style="width:100%;height:100%"><g fill="#111">${cells}</g></svg>`;
}
/* organiser call to action: one panel, one promise, one button; the three steps on the right are the real
   create / promote / ticketing pages (claims match the pricing page: free to list, organisers keep 100%) */
const hostBand = ()=>`<section class="sec host-cta"><div class="wrap"><div class="hc-panel">
  <div class="hc-copy"><div class="sec-label">For organisers</div><h2>Hosting an event? Let’s fill the room.</h2>
    <p>List it free in minutes and put it in front of people already looking in your city.</p>
    <div class="hc-act"><a class="btn btn-white btn-lg" href="${L.create}">List your event ↗</a><a class="hc-link" href="${L.pricing}">See pricing <i class="fa fa-arrow-right" aria-hidden="true"></i></a></div></div>
  <ol class="hc-steps">${[['Create','Publish your event page in minutes.',L.create],['Promote','Reach the audience most likely to attend.',L.promote],['Sell','Ticketing built in, free for organisers.',L.ticketing]].map(([t,d,h],i)=>`<li><a href="${h}"><span class="hc-n">0${i+1}</span><span class="hc-t"><b>${t}</b><small>${d}</small></span><i class="fa fa-arrow-right" aria-hidden="true"></i></a></li>`).join('')}</ol>
  </div></div></section>`;
const appSection = ()=>`<section class="app-sec"><div class="wrap"><div>
  <h3 class="a">Discover Events</h3><h3 class="b">anywhere, anytime</h3>
  <p>Download the Allura Events app to never miss out the best events near you!</p>
  <div class="qr-row"><div class="qr" title="Scan to download">${qrSVG(11)}</div>${storeBadges()}</div></div>
  <div class="phones"><div class="phone"><div class="scr"><b style="font-size:11px">What's hot in ${esc(currentCity().name)}</b><div class="bar" style="margin-top:8px"></div>${AE.EVENTS.slice(0,4).map(e=>`<div class="tile" style="background:linear-gradient(135deg,${e.pal[0]},${e.pal[1]})"></div>`).join('')}</div></div>
  <div class="phone"><div class="scr"><div class="bar"></div>${AE.EVENTS.slice(5,9).map(e=>`<div class="tile" style="background:linear-gradient(135deg,${e.pal[0]},${e.pal[1]})"></div>`).join('')}</div></div></div></div></section>`;
/* reviews: static grid (no scrolling). Photos are free Unsplash trade show images used as PLACEHOLDERS — see AE.REVIEWS in data.js */
function moments(){
  const R=AE.REVIEWS, src=(id,w)=>`https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=70`;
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
      <figure class="rv-card rv-feature"><img src="${src(f.img,1200)}" alt="${esc(f.alt)}" loading="lazy" decoding="async">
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
const cityList = c=>{const live=(AE.LIVE||{})[c.slug]; if(live&&live.length) return live; const evs=AE.EVENTS.filter(e=>e.city===c.slug);return evs.length?evs:AE.EVENTS.slice(0,12)};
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
          <div class="hs-loc"><button type="button" class="hs-locbtn" id="hsLoc" aria-haspopup="dialog" aria-expanded="false" aria-label="Location"><i class="fa fa-map-marker"></i><span id="hsLocName">${esc(c.name)}</span><i class="fa fa-angle-down"></i></button><div class="hs-pop" id="hsPop" hidden></div></div>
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
    <section class="sec bg-1"><div class="wrap">${lbl('Trade shows')}<h2 class="sec-title">Upcoming trade shows &amp; expos <a class="more" href="tradeshows.html">See all ↗</a></h2><div id="homeTs" class="ts-home"></div></div></section>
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
  const norm=x=>String(x||'').toLowerCase();
  const run=()=>{
    const t=norm(S.term), c=S.city;
    // the city's real events are still downloading (live-events.js): say so, rather than flash the demo events
    if(window.AE_READY&&!(AE.LIVE||{})[c.slug]&&c.slug===home.slug){
      $('#sceneGrid').innerHTML='<div class="empty"><i class="fa fa-spinner fa-spin"></i>Loading events…</div>'; $('#woCount').textContent=''; return; }
    let l=cityList(c);
    if(S.cat!=='all') l=l.filter(e=>AE.matchCat(e,S.cat));
    if(t) l=l.filter(e=>[e.title,e.venue,e.host,AE.CAT_DEFS[e.cat]?.name].some(v=>norm(v).includes(t)));
    l=filterEvents(l.filter(isLive),S.date,S.price,'date');
    $('#whatsOn').textContent=`What's on in ${c.name}`; $('#whatsOn').previousElementSibling.textContent=c.slug===home.slug?`${c.name} · your city`:c.name;
    $('#sceneGrid').innerHTML=l.length?grid(l.slice(0,PER)):`<div class="empty"><i class="fa fa-search"></i>No events match these filters. Try another date or category.</div>`;
    const chips=[];
    if(S.term) chips.push(['term',`“${S.term}”`]);
    if(S.date) chips.push(['date',HS_EV_DATES.find(d=>d[0]===S.date)[1]]);
    if(S.price) chips.push(['price',S.price==='free'?'Free':'Paid']);
    if(c.slug!==home.slug) chips.push(['city',c.name]);
    const base=cityList(c).filter(isLive);
    $$('#woCats [data-cat]').forEach(b=>{const k=b.dataset.cat, on=k===S.cat;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on);b.hidden=!on&&k!=='all'&&!base.some(e=>AE.matchCat(e,k))});
    $('#woCount').textContent=`${l.length} event${l.length===1?'':'s'}${chips.length?' matching':' happening now'}`;
    $('#woChips').innerHTML=chips.map(([k,v])=>`<button type="button" class="wo-chip" data-rm="${k}" aria-label="Remove filter ${esc(v)}">${esc(v)} <i class="fa fa-times"></i></button>`).join('')+(chips.length>1?'<button type="button" class="wo-reset" data-rm="all">Clear all</button>':'');
    $$('#woChips [data-rm]').forEach(b=>b.onclick=()=>{const k=b.dataset.rm; if(k==='all'||k==='term')S.term=''; if(k==='all'||k==='cat')S.cat='all'; if(k==='all'||k==='date')S.date=''; if(k==='all'||k==='price')S.price=''; if(k==='all'||k==='city')S.city=home; search.sync(S); run();});
    const more=$('#woMore'), q=new URLSearchParams({city:c.name}); if(S.term) q.set('q',S.term);
    more.href='tradeshows.html?'+q; more.textContent=S.term?`See trade shows for “${S.term}” in ${c.name} ↗`:`See trade shows in ${c.name} ↗`;
  };
  run();
  if(window.AE_READY) Promise.resolve(window.AE_READY).catch(()=>{}).then(run);   // again once the real events are in
  $$('#woCats [data-cat]').forEach(b=>b.onclick=()=>{S.cat=b.dataset.cat;run()});
  const search=(st,scroll=true)=>{Object.assign(S,st);run();scroll&&$('#whatsOn').scrollIntoView({behavior:'smooth',block:'start'})};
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
    if(type==='tradeshows'){ const p=new URLSearchParams(); if(term)p.set('q',term); if(city.slug!=='anywhere')p.set('city',city.name); location.href='tradeshows.html'+(p.toString()?'?'+p:''); return; }
    results({...S0,term,city:city.slug==='anywhere'?home:city});
  };
  results.sync=S=>{q.value=S.term;city=S.city;paint()};
  segs.forEach(b=>b.onclick=()=>{type=b.dataset.type;if(type==='events'&&city.slug==='anywhere')city=home;paint();q.focus()});  /* location popover */
  const others=AE.CITIES.filter(x=>x.slug!=='online'&&x.slug!==home.slug);
  const sameCountry=others.filter(x=>x.country===home.country), rest=others.filter(x=>x.country!==home.country);
  const item=(x,tag)=>`<button type="button" class="hs-city ${x.slug===city.slug?'on':''}" data-slug="${x.slug}"><i class="fa ${x.slug==='anywhere'?'fa-globe':'fa-map-marker'}"></i><span>${esc(x.name)}${x.country?`<small>${esc(x.country)}</small>`:''}</span>${tag?`<em>${tag}</em>`:''}</button>`;
  const renderPop=(term='')=>{
    const s=term.trim().toLowerCase();
    const list=s?others.filter(x=>(x.name+' '+x.country).toLowerCase().includes(s)):null;
    pop.innerHTML=`<div class="hs-pop-search"><i class="fa fa-search"></i><input id="hsCityQ" placeholder="Search any city" value="${esc(term)}" aria-label="Search any city" autocomplete="off"></div>
      <div class="hs-pop-list">${list?(list.slice(0,10).map(x=>item(x)).join('')||`<button type="button" class="hs-city" data-custom="${esc(term.trim())}"><i class="fa fa-search"></i><span>Search events in “${esc(term.trim())}”</span></button>`)
        :`<div class="hs-pop-h">Recommended for you</div>${item(home,'Your city')}
          ${sameCountry.length?`<div class="hs-pop-h">More in ${esc(home.country)}</div>${sameCountry.slice(0,4).map(x=>item(x)).join('')}`:''}
          <div class="hs-pop-h">Popular cities</div>${rest.slice(0,6).map(x=>item(x)).join('')}
          ${type==='tradeshows'?item({slug:'anywhere',name:'Anywhere',country:''}):''}`}</div>
      <button type="button" class="hs-pop-foot" id="hsSetHome"><i class="fa fa-crosshairs"></i> Change my recommended city</button>`;
    const inp=$('#hsCityQ',pop); inp.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('.hs-city',pop)?.click()}}; inp.oninput=()=>{renderPop(inp.value);const n=$('#hsCityQ',pop);n.focus();n.setSelectionRange(n.value.length,n.value.length)};
    $$('[data-slug]',pop).forEach(b=>b.onclick=()=>{const s=b.dataset.slug;city=s==='anywhere'?{slug:'anywhere',name:'Anywhere'}:(s===home.slug?home:AE.CITIES.find(x=>x.slug===s));closePop();paint();if(type==='events')submit()});
    $$('[data-custom]',pop).forEach(b=>b.onclick=()=>{const n=b.dataset.custom;city={slug:n.toLowerCase().replace(/\s+/g,'-'),name:n.replace(/\b\w/g,m=>m.toUpperCase()),country:''};closePop();paint();if(type==='events')submit()});
    $('#hsSetHome',pop).onclick=()=>{closePop();cityModal()};
  };
  const openPop=()=>{renderPop();pop.hidden=false;locBtn.setAttribute('aria-expanded','true');setTimeout(()=>$('#hsCityQ',pop)?.focus(),0)};
  const closePop=()=>{pop.hidden=true;locBtn.setAttribute('aria-expanded','false')};
  locBtn.onclick=e=>{e.stopPropagation();pop.hidden?openPop():closePop()};
  document.addEventListener('click',e=>{if(!pop.hidden&&!e.target.closest('.hs-loc'))closePop()});
  f.addEventListener('keydown',e=>{if(e.key==='Escape'&&!pop.hidden){e.stopPropagation();closePop();locBtn.focus()}});
    paint();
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
  const t=new Date();t.setHours(0,0,0,0); const day=864e5;
  if(date==='today') list=list.filter(e=>e.date-t<day);
  if(date==='tomorrow') list=list.filter(e=>e.date-t>=day&&e.date-t<2*day);
  if(date==='weekend') list=list.filter(e=>[0,5,6].includes(e.date.getDay())&&e.date-t<7*day);
  if(date==='week') list=list.filter(e=>e.date-t<7*day);
  if(date==='month') list=list.filter(e=>e.date-t<31*day);
  // allevents.in listings don't say what tickets cost, so they match neither price filter
  if(price==='free') list=list.filter(e=>(!e.live||e.priced)&&!e.price);
  if(price==='paid') list=list.filter(e=>(!e.live||e.priced)&&e.price);
  if(sort==='date') list=[...list].sort((a,b)=>a.date-b.date);
  if(sort==='popular') list=[...list].sort((a,b)=>b.interested-a.interested);
  return list;
}
function listingPage(title, sub, base, crumbCity){
  return `<div class="wrap"><div class="list-head"><h1>${title}</h1><p>${sub}</p></div>
    <div class="filters"><select id="fDate"><option value="">Any date</option><option value="today">Today</option><option value="tomorrow">Tomorrow</option><option value="weekend">This weekend</option><option value="week">This week</option><option value="month">This month</option></select>
    <select id="fPrice"><option value="">Any price</option><option value="free">Free</option><option value="paid">Paid</option></select>
    <select id="fSort"><option value="">Relevance</option><option value="date">Date</option><option value="popular">Popularity</option></select>
    ${crumbCity?`<select id="fCat"><option value="all">All categories</option>${Object.entries(AE.CAT_DEFS).map(([k,v])=>`<option value="${k}">${v.name}</option>`).join('')}</select>`:''}</div>
    <div id="lnote"></div><div id="lgrid"></div><div id="lts"></div></div>`;
}
// base(): either a list, or an array of [label, list] scopes tried in order until the category has results
function listingAfter(base, onCat){
  const d=$('#fDate'), p=$('#fPrice'), s=$('#fSort'), c=$('#fCat');
  if(qs.get('date')) d.value=qs.get('date'); if(c&&qs.get('cat')) c.value=qs.get('cat');
  const run=()=>{
    const scopes=base(); const tiers=Array.isArray(scopes[0])?scopes:[['',scopes]];
    let l=[],note='';
    for(const [label,list] of tiers){ l=(c&&c.value!=='all')?list.filter(e=>AE.matchCat(e,c.value)):list; l=filterEvents(l.filter(isLive),d.value,p.value,s.value); if(l.length){note=label;break} }
    $('#lnote').innerHTML=note?`<p class="lnote"><i class="fa fa-info-circle"></i> ${note}</p>`:'';
    $('#lgrid').innerHTML=grid(l);
    onCat&&onCat(c?c.value:'all');
  };
  [d,p,s,c].forEach(x=>x&&(x.onchange=run)); run();
}

P.search = ()=>{const q=qs.get('q')||''; document.title=`Search "${q}" | Allura Events`;
  return listingPage(`Results for "${esc(q)}"`,`Showing events matching your search across all cities.`,null,true)};
P.search.after=()=>{const q=(qs.get('q')||'').toLowerCase();listingAfter(()=>AE.EVENTS.filter(e=>(e.title+' '+e.venue+' '+e.cityName+' '+e.cat+' '+e.country).toLowerCase().includes(q)));
  $('#app .wrap').insertAdjacentHTML('beforeend','<section class="sec" id="tsResults" style="padding-top:20px"></section>');
  loadTradeshows().then(d=>{const m=d.events.filter(e=>!e.past&&tsMatch(e,q));
    $('#tsResults').innerHTML=m.length?`<div class="sec-label">Trade shows</div><h2 class="sec-title">${fmtN(m.length)} trade show${m.length===1?'':'s'} matching "${esc(qs.get('q')||'')}" <a class="more" href="tradeshows.html?q=${encodeURIComponent(qs.get('q')||'')}">See all ↗</a></h2>${m.slice(0,12).map(tsRow).join('')}`:''}).catch(()=>{})};

P.online = ()=>{document.title='Virtual Events | Allura Events';return listingPage('Virtual Events','Join live-streamed workshops, talks, concerts and more from anywhere.',null,false)};
P.online.after=()=>listingAfter(()=>AE.EVENTS.filter(e=>e.city==='online'));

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
    const cat=p.interests.includes(e.cat) ? 3+Math.min(1.5,(p.catN[e.cat]||0)*.5)+(p.interests[0]===e.cat?.5:0) : 0;
    const place=here?3:(online||been)?1:0;
    const soon=days<=2?1.5:days<=7?1:days<=14?.5:0;
    const pop=1.5*Math.log(1+e.interested)/Math.log(1+maxI);
    const edit=e.pick?.75:(e.featured||e.trending)?.5:0;
    const why = cat&&here ? ['fa-heart-o',`${name(e.cat)} in ${p.city.name}`]
      : cat ? ['fa-heart-o',`Because you like ${name(e.cat)}`]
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
      const like=ic?take(e=>e.cat===ic):[];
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
P.event = ()=>{
  const e=AE.EVENTS.find(x=>x.id===qs.get('id'))||AE.EVENTS[0];
  document.title=`Attend ${e.title} in ${e.cityName} on ${fmtLong(e.date)} | Allura Events`;
  const comments=store.get('comments_'+e.id,[]);
  const s=saved().includes(e.id);
  const related=AE.EVENTS.filter(x=>x.id!==e.id&&(x.city===e.city||x.cat===e.cat)).slice(0,4);
  const C=catOf(e.cat)||{name:'Events'};
  return `<div class="sticky-ev" id="stickyEv"><div class="wrap"><div class="th" style="background:linear-gradient(135deg,${e.pal[0]},${e.pal[1]})"></div><div><b>${esc(e.title)}</b><span><i class="fa fa-calendar-o"></i> ${fmtDate(e.date)} • ${e.time} to 10:00 PM</span></div>
    <div class="right"><button class="star-btn ${s?'on':''}" data-save="${e.id}" aria-label="Save event" style="position:static;box-shadow:none"><i class="fa fa-star${s?'':'-o'}"></i></button><button class="star-btn" data-share aria-label="Share event" style="position:static;box-shadow:none"><i class="fa fa-share-square-o"></i></button><button class="btn btn-ticket" data-tickets>Tickets</button></div></div></div>
  <div class="wrap">
    <div class="ev-banner"><div class="blur" style="background:linear-gradient(135deg,${e.pal[0]},${e.pal[1]})"></div><div class="main">${cover(e,true)}</div></div>
    <div class="ev-layout"><div>
      ${!isLive(e)?`<div class="ended-note"><i class="fa fa-calendar-times-o"></i> This event has ended and no longer appears in listings. <a href="${L.home}" style="color:var(--accent);margin-left:auto">See what's on now ↗</a></div>`:''}
      ${e.pick?`<span class="ev-pickbadge">🏆 Editor's pick in ${esc(e.cityName)}</span>`:''}
      <h1 class="ev-title">${esc(e.title)}</h1>
      <div class="ev-host"><span class="hav" style="background:${e.pal[1]};color:#fff">${e.host[0]}</span>${esc(e.host)} <i class="fa fa-check-circle ver"></i></div>
      <div class="ev-actions"><button class="btn btn-outline ${s?'on':''}" data-save="${e.id}" id="intBtn"><i class="fa fa-star${s?'':'-o'}"></i> I'm Interested</button><button class="btn btn-outline" data-share><i class="fa fa-share-square-o"></i> Share Event</button><button class="btn btn-outline" id="calBtn"><i class="fa fa-plus"></i> Add to Calendar</button></div>
      <div class="ev-sec"><h3>Date & Location</h3>
        <div class="ev-row"><i class="fa fa-calendar-o"></i><div>${fmtLong(e.date)} • ${e.time} to 10:00 PM (Local time)</div></div>
        <button class="link-btn" id="calBtn2">Add to Calendar <i class="fa fa-angle-down"></i></button>
        <div class="ev-row"><i class="fa fa-map-marker"></i><div><div>${esc(e.venue)}</div><div class="sub">${esc(e.address)}</div></div></div>
        <button class="link-btn" data-ext="1">View on map <i class="fa fa-map-o"></i></button></div>
      <div class="ev-sec"><h3>Event photos & videos</h3><div class="photos">${[0,1,2].map(i=>`<div data-photo style="background:linear-gradient(${120+i*40}deg,${e.pal[i%2]},${e.pal[(i+1)%2]})"></div>`).join('')}</div></div>
      <div class="ev-sec"><h2>About the event</h2><div class="about clamp" id="about"><b>${esc(e.title.toUpperCase())}</b><br>A ${esc(C.name.toLowerCase())} experience in the heart of ${esc(e.cityName)}.<br><br>
        Join ${esc(e.host)} for an unforgettable ${e.time.includes('PM')?'evening':'day'} at ${esc(e.venue)}. Expect great company, a buzzing atmosphere and plenty of moments worth sharing.<br><br>
        🎉 Doors open 30 minutes before start<br>🎟️ ${e.price?`Tickets from ${e.currency} ${e.price}`:'Free entry — RSVP recommended'}<br>📍 ${esc(e.address)}<br><br>
        Whether you're coming with friends or flying solo, this is one of ${esc(e.cityName)}'s most-loved ${esc(C.name.toLowerCase())} events this season. Spaces are limited, so save your spot early!<br><br>
        Also check out <a href="${L.home}" style="color:var(--link)">what's on</a> and <a href="${L.city(e.city)}" style="color:var(--link)">trade shows in ${esc(e.cityName)}</a>.</div>
        <button class="link-btn" style="margin-left:0" id="readMore">Read more <i class="fa fa-angle-down"></i></button>
        <div class="interest-bar">${faces(+e.id)}<span>${e.interested}+ people are Interested in this event, <b>How about you?</b></span><span style="margin-left:auto;display:flex;gap:14px"><button data-save="${e.id}"><i class="fa fa-check"></i> Yes</button><button id="noBtn"><i class="fa fa-times"></i> No</button></span></div></div>
      <div class="ev-sec"><h2 style="display:flex;justify-content:space-between">What's your take on this event? <small style="font-size:12px;font-weight:400;color:var(--muted)" id="rCount"></small></h2>
        <div class="reacts" id="reacts"></div>
        <form class="comment-box" id="cForm"><span class="avatar"><i class="fa fa-user"></i></span><textarea id="cText" placeholder="Ask a question, share your thoughts, or start discussion..."></textarea><button class="btn btn-primary" style="height:32px;font-size:13px">Post Comment</button></form>
        <div class="comments" id="comments">${comments.map(cm=>`<div class="c"><span class="avatar">${esc(cm.n[0])}</span><div><b>${esc(cm.n)}</b><small>${esc(cm.t)}</small><p>${esc(cm.x)}</p></div></div>`).join('')}</div></div>
      <div class="ev-sec faq"><h3>Frequently Asked Questions</h3>${[['When is '+e.title+'?',fmtLong(e.date)+' at '+e.time+'.'],['Where is it happening?',e.address],['How much are tickets?',e.price?`Tickets start at ${e.currency} ${e.price}.`:'This is a free event.'],['Is there an age limit?','All ages welcome unless stated otherwise by the host.']].map(f=>`<details><summary>${esc(f[0])}</summary><p>${esc(f[1])}</p></details>`).join('')}</div>
      <section class="sec"><h2 class="sec-title">You may also like</h2>${grid(related)}</section>
    </div>
    <aside>
      <div class="side-card"><div class="reserve-top">Reserve your spot<span class="icons"><button data-save="${e.id}" aria-label="Save event" class="${s?'on':''}"><i class="fa fa-star${s?'':'-o'}"></i></button><button data-share aria-label="Share event"><i class="fa fa-share-square-o"></i></button></span></div>
        <button class="btn btn-ticket btn-block" data-tickets style="height:40px">Tickets</button>
        <div class="going">${faces(+e.id+2)}<a href="#" id="whoGoing">See who's going <i class="fa fa-long-arrow-right"></i></a></div>
        <b style="color:var(--head);font-size:14px">${e.interested}+ people are going</b><p class="muted" style="margin:6px 0 0">Join ${esc(C.name.toLowerCase())} fans from ${esc(e.cityName)} attending this event</p>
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
  const e=AE.EVENTS.find(x=>x.id===qs.get('id'))||AE.EVENTS[0];
  const st=$('#stickyEv'); addEventListener('scroll',()=>st.classList.toggle('show',scrollY>520),{passive:true});
  $$('[data-share]').forEach(b=>b.onclick=()=>shareModal(e));
  $$('[data-tickets]').forEach(b=>b.onclick=()=>ticketModal(e));
  const cal=()=>{const m=modal(`<div class="modal-h">Add to Calendar</div><div class="modal-b"><div class="explore-list">${['Google Calendar','Outlook','Yahoo Calendar'].map(x=>`<a href="${EXT}"><i class="fa fa-calendar"></i>${x}</a>`).join('')}<a href="#" id="ics"><i class="fa fa-download"></i>Download .ics file</a></div></div>`);
    $('#ics',m).onclick=ev=>{ev.preventDefault();const d=e.date.toISOString().replace(/[-:]/g,'').slice(0,8);
      const blob=new Blob([`BEGIN:VCALENDAR\nVERSION:2.0\nBEGIN:VEVENT\nSUMMARY:${e.title}\nDTSTART;VALUE=DATE:${d}\nLOCATION:${e.address}\nEND:VEVENT\nEND:VCALENDAR`],{type:'text/calendar'});
      const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='event.ics';a.click();closeModal();toast('Calendar file downloaded')}};
  $('#calBtn').onclick=cal; $('#calBtn2').onclick=cal;
  $('#readMore').onclick=function(){const a=$('#about');a.classList.toggle('clamp');this.innerHTML=a.classList.contains('clamp')?'Read more <i class="fa fa-angle-down"></i>':'Read less <i class="fa fa-angle-up"></i>'};
  $('#noBtn').onclick=()=>toast('Got it — we\'ll show you fewer events like this','fa-thumbs-o-down');
  const R=[['😍','Love it'],['👍','Like'],['🤔','Hmm'],['😨','Scared']];
  const drawR=()=>{const r=store.get('reacts_'+e.id,{c:[0,1,0,0],mine:-1});
    $('#reacts').innerHTML=R.map((x,i)=>`<button class="${r.mine===i?'on':''}" data-r="${i}"><span>${x[0]}</span>${r.c[i]}</button>`).join('');
    $('#rCount').textContent=r.c.reduce((a,b)=>a+b,0)+' Reaction'+(r.c.reduce((a,b)=>a+b,0)===1?'':'s');
    $$('[data-r]').forEach(b=>b.onclick=()=>requireAuth(()=>{const k=+b.dataset.r;if(r.mine>-1)r.c[r.mine]--; if(r.mine===k){r.mine=-1}else{r.mine=k;r.c[k]++} store.set('reacts_'+e.id,r);drawR()}))};
  drawR();
  $('#cForm').onsubmit=ev=>{ev.preventDefault();const x=$('#cText').value.trim();if(!x)return;requireAuth(()=>{const l=store.get('comments_'+e.id,[]);const cm={n:user().name,t:'Just now',x};l.unshift(cm);store.set('comments_'+e.id,l);
    $('#comments').insertAdjacentHTML('afterbegin',`<div class="c"><span class="avatar">${esc(cm.n[0])}</span><div><b>${esc(cm.n)}</b><small>Just now</small><p>${esc(x)}</p></div></div>`);$('#cText').value='';toast('Comment posted')})};
  $('#followBtn').onclick=function(){requireAuth(()=>{const on=this.classList.toggle('on');this.innerHTML=on?'<i class="fa fa-check"></i> Following':'<i class="fa fa-plus"></i> Follow';toast(on?'You are now following '+e.host:'Unfollowed '+e.host)})};
  $('#msgBtn').onclick=()=>requireAuth(()=>{const m=modal(`<div class="modal-h">Message ${esc(e.host)}</div><div class="modal-b"><div class="field"><textarea id="msgT" placeholder="Write your message..."></textarea></div><button class="btn btn-primary btn-block" id="msgS">Send</button></div>`);$('#msgS',m).onclick=()=>{const inbox=store.get('inbox',[]);inbox.unshift({to:e.host,x:$('#msgT',m).value,ev:e.title});store.set('inbox',inbox);closeModal();toast('Message sent to '+e.host)}});
  $('#curBtn').onclick=()=>requireAuth(()=>toast('Added to your curated list'));
  $('#repBtn').onclick=()=>{const m=modal(`<div class="modal-h">Report event</div><div class="modal-b">${['Spam or misleading','Event is cancelled','Wrong date or location','Inappropriate content'].map((r,i)=>`<label style="display:flex;gap:10px;padding:8px 0;font-size:14px;color:var(--head)"><input type="radio" name="rr" ${i?'':'checked'}>${r}</label>`).join('')}<div style="display:flex;gap:10px;margin-top:14px"><button class="btn btn-outline" style="flex:1" onclick="document.querySelector('.modal-bg').remove();document.body.style.overflow=''">Cancel</button><button class="btn btn-primary" style="flex:1" id="repS">Submit</button></div></div>`);$('#repS',m).onclick=()=>{closeModal();toast('Thanks — our team will review this event')}};
  $('#whoGoing').onclick=ev=>{ev.preventDefault();modal(`<div class="modal-h">${e.interested}+ people are interested</div><div class="modal-b">${['Maya R.','Jordan T.','Priya S.','Leo M.','Chris D.','Ana P.'].map((n,i)=>`<div class="host-mini" style="padding:8px 0;font-weight:500"><span class="avatar" style="width:36px;height:36px;background:${faceColors[i]}">${n[0]}</span>${n}</div>`).join('')}</div>`)};
  $$('[data-photo]').forEach(p=>p.onclick=()=>{const m=modal(`<div class="photo-view">${cover(e,true)}</div>`);m.querySelector('.modal').style.maxWidth='820px'});
};

function ticketModal(e){
  const tiers = e.price? [['General Admission',e.price],['VIP Experience',Math.round(e.price*2.2)]] : [['Free RSVP',0]];
  const q=tiers.map(()=>0); q[0]=1;
  const m=modal(`<div class="modal-h">${esc(e.title)}</div><div class="modal-b"><p style="margin:0 0 16px;font-size:13px"><i class="fa fa-calendar-o"></i> ${fmtLong(e.date)} • ${e.time} &nbsp; <i class="fa fa-map-marker"></i> ${esc(e.venue)}</p>
    <div id="tiers"></div><div class="total-row"><span>Total</span><b id="tot"></b></div><button class="btn btn-ticket btn-block btn-lg" id="checkout">Checkout</button>
    <div class="fine">A flat $1 platform fee applies per paid ticket. Payments shown here are a demo placeholder — no real charge is made.</div></div>`);
  const draw=()=>{$('#tiers',m).innerHTML=tiers.map((t,i)=>`<div class="ticket-row"><div><b>${t[0]}</b><span>${t[1]?e.currency+' '+t[1]:'Free'}</span></div><div class="qty"><button data-q="${i}" data-d="-1">−</button><b>${q[i]}</b><button data-q="${i}" data-d="1">+</button></div></div>`).join('');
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
P.locations=()=>`<section class="loc-hero"><h1>Explore Local Events</h1><div class="stats"><span>200M+ Events</span><span>30,000 Cities</span><span>4M People Exploring Events every month</span></div>
  <form class="loc-form" id="locForm"><input id="locQ" placeholder="Enter your city here" aria-label="City"><button>Find trade shows</button></form></section>
  <div class="wrap"><div class="countries-grid">${Object.entries(AE.COUNTRIES).map(([k,v])=>`<div id="${encodeURIComponent(k)}"><h3>${k}</h3><ul>${v.map(c=>`<li><a href="${L.city(c.toLowerCase().replace(/\s+/g,'-'))}">${c}</a></li>`).join('')}<li><a href="#" data-more="${k}">View more ›</a></li></ul></div>`).join('')}</div></div>`;
P.locations.after=()=>{$('#locForm').onsubmit=e=>{e.preventDefault();const c=$('#locQ').value.trim().toLowerCase().replace(/\s+/g,'-');if(!c)return toast('Please enter a city','fa-info-circle');location.href=L.city(c)};
  $$('[data-more]').forEach(a=>a.onclick=e=>{e.preventDefault();toast('Showing all cities in '+a.dataset.more,'fa-map-marker')});
  if(location.hash){const el=document.getElementById(location.hash.slice(1)); el&&setTimeout(()=>el.scrollIntoView({block:'center'}),50)}};

/* ---------- create event ---------- */
P.create=()=>`<div class="wrap"><div class="create"><form id="createForm">
  <div class="create-head"><h1>Create an event</h1><button type="button" class="ai-btn" id="aiFill"><i class="fa fa-magic"></i> Quick Start with AI</button></div>
  <div class="field"><label>Event Name *</label><input id="cName" required placeholder="Enter the name of your event"></div>
  <div class="c-sec"><h2>Location</h2><p>Choose where your event will take place.</p><label style="font-size:13px;font-weight:600;color:var(--head);display:block;margin-bottom:10px">Where will your event take place?</label>
    <div class="opt-grid" data-group="loc">${[['venue','fa-map-marker','Venue','Host in-person events with check-in management.'],['online','fa-desktop','Online','Host virtual events, sharing access with ticket buyers.'],['recorded','fa-play-circle-o','Recorded Events','Provide buyers access to pre-recorded content after purchase.']].map((o,i)=>`<div class="opt ${i?'':'on'}" data-v="${o[0]}"><i class="fa ${o[1]} ic"></i><b>${o[2]}</b><span>${o[3]}</span></div>`).join('')}</div>
    <div id="locFields" style="margin-top:16px"><div class="row2"><div class="field"><label>Venue name</label><input id="cVenue" placeholder="e.g. The Grand Hall"></div><div class="field"><label>City</label><select id="cCity">${AE.CITIES.map(c=>`<option value="${c.slug}" ${c.slug===currentCity().slug?'selected':''}>${c.name}</option>`).join('')}</select></div></div></div></div>
  <div class="c-sec"><h2>Date and time</h2><p>Select the event date, time, and timezone.</p><label style="font-size:15px;font-weight:600;color:var(--head);display:block;margin-bottom:4px">How often does your event happen?</label><p style="font-size:13px;margin:0 0 14px">Select your schedule format. Single Event tickets cover the whole event; Recurring Event tickets are set per slot.</p>
    <div class="opt-grid two" data-group="freq"><div class="opt left on" data-v="single"><span class="radio"></span><b style="margin-top:0"><i class="fa fa-calendar-o" style="color:var(--link)"></i> Single</b><span>Happens once - one day or across multiple days.</span></div><div class="opt left" data-v="recurring"><span class="radio"></span><b style="margin-top:0"><i class="fa fa-repeat" style="color:var(--muted)"></i> Recurring</b><span>Repeats frequently in time slots - daily, weekly or monthly.</span></div></div>
    <div class="row3" style="margin-top:16px"><div class="field"><label>Start date</label><input type="date" id="cDate" required></div><div class="field"><label>Start time</label><input type="time" id="cTime" value="19:00"></div><div class="field"><label>Timezone</label><select><option>(GMT-05:00) Eastern Time</option><option>(GMT+00:00) London</option><option>(GMT+05:30) India</option></select></div></div></div>
  <div class="c-sec"><h2>Details</h2><p>Help people understand what your event is about.</p>
    <div class="row2"><div class="field"><label>Category</label><select id="cCat">${AE.CATEGORIES.map(c=>`<option value="${c.slug}">${c.name}</option>`).join('')}</select></div><div class="field"><label>Ticket price (0 for free)</label><input type="number" id="cPrice" min="0" value="0"></div></div>
    <div class="field"><label>Description</label><textarea id="cDesc" placeholder="Tell attendees what to expect..."></textarea></div></div>
  <div style="display:flex;gap:12px;justify-content:flex-end;padding-top:24px"><button type="button" class="btn btn-outline btn-lg" id="saveDraft">Save draft</button><button class="btn btn-primary btn-lg">Publish event</button></div>
  </form>
  <aside><div class="side-help"><div class="vid"><span class="logo" style="color:#fff"><span class="logo-mark">ae</span>allura</span><span class="play"><i class="fa fa-play"></i></span></div><h4>Here's a video to help you get started!</h4><p>Check out this guide to learn how to make the most of Allura Events.</p></div>
    <div><h4 style="font-size:15px;margin-bottom:6px">Import your events from other platforms.</h4><p style="font-size:13px;line-height:1.5;margin:0 0 12px">Have you already published your event on another platform like Facebook, Eventbrite or your own website?</p><button class="btn btn-outline" id="importBtn" style="height:34px;font-weight:400">Import now</button></div></aside></div></div>`;
P.create.after=()=>{
  const d=new Date();d.setDate(d.getDate()+7);$('#cDate').value=d.toISOString().slice(0,10);
  $$('[data-group]').forEach(g=>$$('.opt',g).forEach(o=>o.onclick=()=>{$$('.opt',g).forEach(x=>x.classList.remove('on'));o.classList.add('on');
    if(g.dataset.group==='loc'){$('#cVenue').placeholder=o.dataset.v==='venue'?'e.g. The Grand Hall':o.dataset.v==='online'?'Streaming link (Zoom, YouTube...)':'Content title'}}));
  $('#aiFill').onclick=()=>{$('#cName').value='Sunset Rooftop Acoustic Night';$('#cVenue').value='Skyline Terrace';$('#cCat').value='music';$('#cPrice').value=15;$('#cDesc').value='An intimate evening of acoustic sets from local artists as the sun sets over the skyline. Drinks available at the bar.';toast('Draft generated — review and publish','fa-magic')};
  $('#importBtn').onclick=()=>toast('Import from other platforms is an external placeholder','fa-external-link');
  $('#saveDraft').onclick=()=>toast('Draft saved','fa-floppy-o');
  $('#createForm').onsubmit=ev=>{ev.preventDefault();requireAuth(()=>{
    const city=$('#cCity').value, c=cityOf(city), [hh,mm]=$('#cTime').value.split(':');const h=+hh;
    const loc=$('[data-group=loc] .opt.on').dataset.v;
    const e={id:'u'+Date.now(),title:$('#cName').value.trim(),cat:$('#cCat').value,city:loc==='venue'?city:'online',cityName:loc==='venue'?c.name:'Online',country:loc==='venue'?c.country:'Worldwide',
      venue:$('#cVenue').value||(loc==='venue'?'TBA':'Online'),date:new Date($('#cDate').value+'T00:00'),time:`${String(h%12||12).padStart(2,'0')}:${mm} ${h<12?'AM':'PM'}`,price:+$('#cPrice').value||0,currency:'USD',interested:0,
      pick:false,featured:false,trending:false,off:0,more:0,host:user().name,pal:AE.PALETTES[Date.now()%12],emo:(catOf($('#cCat').value)||{emo:'🎉'}).emo,address:($('#cVenue').value||'TBA')+', '+(loc==='venue'?c.name:'Online'),mine:true};
    const l=store.get('created',[]);l.unshift(e);store.set('created',l);location.href=L.ev(e.id);
  })};
};

/* ---------- pricing ---------- */
P.pricing=()=>`<section class="pr-hero"><span class="cur-pill">🇺🇸 US ($) <i class="fa fa-angle-down"></i></span><h1>Free for organisers. <i>Always.</i></h1>
  <p>Placeholder text</p>
  <a class="btn btn-primary btn-lg" href="${L.create}" style="min-width:250px;border-radius:4px">Create event <i class="fa fa-long-arrow-right"></i></a>
  <div class="pr-stats"><div><b>$0</b>To <b>create</b> event</div><div><b>$0</b>To <b>list & sell</b> the tickets<br>on our platform with 20M+ users</div><div><b>$1</b>What <b>Attendees</b> pay per ticket</div></div></section>
  <div class="wrap"><div class="calc-wrap"><h2>Let’s keep it transparent</h2><p>What you earn, what we keep, and nothing hidden in between.</p>
    <div class="calc"><div class="l"><label>Ticket Price</label><div class="slide"><input type="range" id="tp" min="0" max="500" value="50"><input type="number" id="tpn" value="50"></div>
      <label>Expected tickets sold</label><div class="slide"><input type="range" id="ts" min="0" max="5000" value="1000"><input type="number" id="tsn" value="1000"></div>
      <span class="seg"><button class="on" data-x="ex">Exclusive</button><button data-x="nx">Non - Exclusive</button></span></div>
      <div class="r"><small>WHAT YOU KEEP</small><div class="big" id="keep">$50,000</div><p><b>What we get : <span id="get">$1,000</span></b></p><p>$1 per ticket paid by attendees</p><p style="font-size:11px">*Stripe or PayPal processing fees apply to each transaction.</p></div></div>
    <div class="btn-center"><a class="btn btn-primary" href="${L.create}">Create an event <i class="fa fa-long-arrow-right"></i></a></div></div>
  <section class="sec" style="padding:70px 0"><div class="center-h"><h2>Built to help your event grow</h2><p>Get discovered, track sales live and manage check-ins, all included from the day you publish.</p></div>
    <div class="feat-grid">${[['fa-search','Get discovered','Reach 20M+ event-goers browsing Allura Events every month.'],['fa-line-chart','Live sales dashboard','Track ticket sales, payouts and attendee data in real time.'],['fa-users','Keep attendees engaged','Send updates, reminders and follow-ups automatically.'],['fa-qrcode','Fast check-in','Scan QR tickets at the door with the Event Manager app.'],['fa-code','Website integration','Embed ticket widgets on your own site in minutes.'],['fa-life-ring','24/7 organiser support','Real humans ready to help whenever you need it.']].map(f=>`<div class="feat"><i class="fa ${f[0]}"></i><h3>${f[1]}</h3><p>${f[2]}</p></div>`).join('')}</div></section></div>`;
P.pricing.after=()=>{
  const sync=(r,n)=>{r.oninput=()=>{n.value=r.value;calc()};n.oninput=()=>{r.value=n.value;calc()}};
  const calc=()=>{const p=+$('#tpn').value||0,s=+$('#tsn').value||0, ex=$('[data-x].on').dataset.x==='ex';$('#keep').textContent='$'+fmtN(Math.round(p*s*(ex?1:.98)));$('#get').textContent='$'+fmtN(p?s:0)};
  sync($('#tp'),$('#tpn'));sync($('#ts'),$('#tsn'));
  $$('[data-x]').forEach(b=>b.onclick=()=>{$$('[data-x]').forEach(x=>x.classList.remove('on'));b.classList.add('on');calc()});calc();
};

/* ---------- marketing pages ---------- */
const mkNav=(extra)=>`<header class="mk-nav"><div class="wrap"><a class="logo" href="${L.home}"><img src="assets/brand/allura-events-logo-light.webp" alt="Allura Events" width="490" height="118"></a><nav>${extra}</nav></div></header>`;
P.promote=()=>mkNav(`<a href="#" data-signin>Sign In</a><a href="${L.create}">Create Events</a><a class="btn btn-primary" href="contact.html" style="height:36px;font-size:13px">Schedule a Free Call</a>`)+
 `<section class="mk-hero"><div class="wrap"><div><h1>Get Your Event Seen by the Right People.</h1><p>We don't just list — we ensure your event reaches the audience most likely to attend.</p>
   <div style="display:flex;gap:14px;align-items:center"><a class="btn btn-dark btn-lg" href="${L.create}" style="border-radius:3px">Boost Visibility</a>${faces(3)}<span style="font-size:12px">10k+ success stories</span></div></div>
   <div class="mk-visual"><div class="photo">📱</div><div class="card" style="left:4%;top:60px"><i class="fa fa-music"></i> Social Ads</div><div class="card" style="right:0;top:20px;color:#0a74bf"><i class="fa fa-bullhorn"></i> 70% Paid Reach</div><div class="card" style="right:4%;top:150px">72,461 <span style="color:#2fb36b;font-weight:400;font-size:11px">views ↗</span></div><div class="card" style="left:20%;top:-14px;background:#1c5ea8;color:#fff">EVENT DISCOVERY</div></div></div></section>
  <div class="trust">Trusted by 10,000+ organizers · 20M+ people · 4.8/5 rating</div>
  <div class="wrap"><section class="sec"><div class="center-h"><h2>Everything you need to <span class="blue">sell out</span></h2><p>Targeted promotion across our discovery platform, email, push notifications and social channels.</p></div>
   <div class="feat-grid">${[['fa-bullseye','Audience targeting','Reach people by city, interests and past attendance.'],['fa-envelope-o','Email & push campaigns','Land in the inbox of people who love events like yours.'],['fa-star','Featured placements','Get top spots on city and category pages.'],['fa-share-alt','Social amplification','We run and optimise social ads for you.'],['fa-bar-chart','Performance reports','See impressions, clicks and ticket sales in one place.'],['fa-handshake-o','Dedicated manager','A promotion expert to plan your campaign with you.']].map(f=>`<div class="feat"><i class="fa ${f[0]}"></i><h3>${f[1]}</h3><p>${f[2]}</p></div>`).join('')}</div></section>
   <section class="sec"><div class="stats-band"><div><b>20M+</b><span>Monthly event-goers</span></div><div><b>3.2x</b><span>Average ticket uplift</span></div><div><b>30K</b><span>Cities covered</span></div><div><b>4.8/5</b><span>Organizer rating</span></div></div></section>
   <section class="sec" style="padding-bottom:70px"><div class="cta-band"><h2>Ready to fill every seat?</h2><p>Talk to our team and get a free promotion plan for your next event.</p><a class="btn btn-white btn-lg" href="contact.html">Schedule a Free Call</a></div></section></div>`;

P.promote.after=()=>{$('[data-signin]').onclick=e=>{e.preventDefault();authModal()}};
P.ticketing=()=>mkNav(`<a href="${L.promote}">Promote Events</a><a class="btn btn-primary" href="${L.create}" style="height:36px;font-size:13px">Get Started</a>`)+
 `<section class="mk-hero"><div class="wrap"><div><div class="crumbs"><a href="${L.home}">Allura Events</a> › <a href="${L.create}">Host Events</a> › <a href="#">Event Ticketing</a></div>
   <h1 style="font-weight:600"><span class="blue">Sell Thousands of Tickets Online</span> With Leading Event Ticketing Software</h1><p>Trusted by worldwide event organizers for years! Whether it's sports, concerts, charity events, or private gatherings, Allura Events' ticketing software is the go-to platform to sell tickets online.</p>
   <a class="btn btn-primary btn-lg" href="${L.create}">Start Selling Tickets</a><p style="font-size:11px;margin-top:10px">Allura Events: Where events & tickets meet</p></div>
   <div class="mk-visual"><div class="photo" style="background:linear-gradient(160deg,#21c0e8,#0a74bf)">🎟️</div><div class="card" style="left:2%;top:80px"><i class="fa fa-check-circle" style="color:#2fb36b"></i> Ticket sold!</div><div class="card" style="right:2%;top:200px">$12,480 <span style="font-weight:400;font-size:11px;color:#888">this week</span></div></div></div></section>
  <div class="wrap"><section class="sec"><div class="center-h"><h2>#1 Event Ticketing Software to <span class="blue">Launch Events</span></h2><p>Event ticketing is a crucial part of event management which involves selling and managing tickets online. Allura Events makes ticket purchasing easier and connects thousands of event creators with millions of event seekers.</p></div>
   <div class="feat-grid">${[['fa-ticket','Multiple ticket types','Early bird, VIP, group and donation tickets.'],['fa-percent','Discounts & promo codes','Reward loyal fans and drive early sales.'],['fa-credit-card','Fast payouts','Get paid via Stripe or PayPal directly.'],['fa-qrcode','QR check-in','Scan tickets at the door from any phone.'],['fa-file-text-o','Custom forms','Collect the attendee info you need.'],['fa-globe','Sell anywhere','Multi-currency support in 100+ countries.']].map(f=>`<div class="feat"><i class="fa ${f[0]}"></i><h3>${f[1]}</h3><p>${f[2]}</p></div>`).join('')}</div></section>
   <section class="sec" style="padding-bottom:70px"><div class="cta-band"><h2>Start selling tickets in minutes</h2><p>Free for organisers. Always.</p><a class="btn btn-white btn-lg" href="${L.create}">Create an Event</a></div></section></div>`;

/* ---------- account ---------- */
P.account=()=>{
  const tab=qs.get('tab')||'tickets', u=user();
  if(!u) return `<div class="wrap"><div class="empty" style="padding:120px 0"><i class="fa fa-lock"></i>Please sign in to view your account.<br><br><button class="btn btn-primary" id="acSign">Sign in</button></div></div>`;
  const tabs=[['tickets','My tickets'],['interested','Interested'],['manage','Manage events'],['inbox','Inbox'],['settings','Account settings']];
  let body='';
  if(tab==='tickets'){const t=store.get('tickets',[]);body=t.length?t.map(x=>`<div class="ticket-row"><div><b>${esc(x.title)}</b><span>${fmtLong(new Date(x.date))} · ${x.qty} ticket(s) · Code ${x.code}</span></div><a class="btn btn-outline" href="${L.ev(x.id)}">View event</a></div>`).join(''):'<div class="empty"><i class="fa fa-ticket"></i>No tickets yet. Find something fun to do!</div>'}
  if(tab==='interested') body=grid(AE.EVENTS.filter(e=>saved().includes(e.id)));
  if(tab==='manage'){const l=store.get('created',[]);body=(l.length?l.map(x=>`<div class="ticket-row"><div><b>${esc(x.title)}</b><span>${fmtLong(new Date(x.date))} · ${esc(x.cityName)}</span></div><div style="display:flex;gap:8px"><button class="btn btn-primary" data-boost="${x.id}" data-boost-title="${esc(x.title)}"><i class="fa fa-rocket"></i> Boost to front page</button><a class="btn btn-outline" href="${L.ev(x.id)}">View</a><button class="btn btn-outline" data-del="${x.id}">Delete</button></div></div>`).join(''):'<div class="empty"><i class="fa fa-calendar-plus-o"></i>You haven\'t created any events yet.</div>')+`<div class="btn-center"><a class="btn btn-primary" href="${L.create}">Create an event</a></div>`}
  if(tab==='inbox'){const l=store.get('inbox',[]);body=l.length?l.map(x=>`<div class="ticket-row"><div><b>To: ${esc(x.to)}</b><span>${esc(x.ev)} — ${esc(x.x)}</span></div></div>`).join(''):'<div class="empty"><i class="fa fa-inbox"></i>Your inbox is empty.</div>'}
  if(tab==='settings') body=`<form class="card-box" id="setForm" style="max-width:520px"><div class="field"><label>Name</label><input id="sName" value="${esc(u.name)}"></div><div class="field"><label>Email</label><input id="sEmail" value="${esc(u.email)}"></div><div class="field"><label>Home city</label><select id="sCity">${AE.CITIES.map(c=>`<option value="${c.slug}" ${c.slug===currentCity().slug?'selected':''}>${c.name}</option>`).join('')}</select></div><button class="btn btn-primary">Save changes</button></form>`;
  return `<div class="page-hero"><div class="wrap"><h1>Hi, ${esc(u.name.split(' ')[0])} 👋</h1><p>Manage your tickets, saved events and the events you host.</p></div></div>
    <div class="wrap" style="padding-top:20px;padding-bottom:70px"><div class="tabs">${tabs.map(t=>`<a href="account.html?tab=${t[0]}" class="${t[0]===tab?'on':''}">${t[1]}</a>`).join('')}</div>${body}</div>`;
};
P.account.after=()=>{
  $('#acSign')&&($('#acSign').onclick=()=>authModal(()=>location.reload()));
  $$('[data-del]').forEach(b=>b.onclick=()=>{if(!confirm('Delete this event?'))return;store.set('created',store.get('created',[]).filter(x=>x.id!==b.dataset.del));location.reload()});
  $('#setForm')&&($('#setForm').onsubmit=e=>{e.preventDefault();store.set('user',{name:$('#sName').value,email:$('#sEmail').value});store.set('city',$('#sCity').value);toast('Settings saved');renderHeader()});
};

/* ---------- simple content pages ---------- */
const hero=(t,s)=>`<div class="page-hero"><div class="wrap"><h1>${t}</h1><p>${s}</p></div></div>`;
P.subscribe=()=>hero('Get Event Updates','Never miss out. Get a weekly digest of the best events in your city, straight to your inbox.')+`<div class="wrap" style="padding-top:40px;padding-bottom:70px"><form class="card-box" id="subForm" style="max-width:520px"><div class="field"><label>Email address</label><input type="email" required placeholder="you@example.com"></div><div class="field"><label>City</label><select>${AE.CITIES.map(c=>`<option ${c.slug===currentCity().slug?'selected':''}>${c.name}</option>`).join('')}</select></div><div class="field"><label>Interests</label><div style="display:flex;flex-wrap:wrap;gap:8px">${AE.CATEGORIES.map(c=>`<button type="button" class="pill" data-pill>${c.emo} ${c.name}</button>`).join('')}</div></div><button class="btn btn-primary btn-lg btn-block">Subscribe</button></form></div>`;
P.subscribe.after=()=>{$$('[data-pill]').forEach(p=>p.onclick=()=>p.classList.toggle('on'));$('#subForm').onsubmit=e=>{e.preventDefault();toast('You\'re subscribed! Check your inbox every Thursday.');e.target.reset()}};


P.app=()=>hero('The Allura Events App','Discover events anywhere, anytime. Personalised picks, instant tickets and reminders — right in your pocket.')+appSection()+`<div class="wrap"><section class="sec" style="padding-bottom:70px"><div class="feat-grid">${[['fa-compass','Discover nearby','See what\'s happening around you right now.'],['fa-bell-o','Smart reminders','Never forget an event you\'re interested in.'],['fa-ticket','Tickets in your pocket','All your tickets in one place, even offline.']].map(f=>`<div class="feat"><i class="fa ${f[0]}"></i><h3>${f[1]}</h3><p>${f[2]}</p></div>`).join('')}</div></section></div>`;
P.about=()=>hero('About Allura Events','We help people discover the most happening events around them and help organisers reach the right audience.')+`<div class="wrap"><div class="prose"><h2>Our mission</h2><p>Live. Don't just exist. We believe real-world experiences bring people together, and we're building the easiest way to find them — from neighbourhood workshops to stadium concerts.</p><h2>What we do</h2><p>Allura Events lists millions of events across 30,000+ cities. Our discovery engine learns what you love and surfaces the events you'd never want to miss. For organisers, we provide free ticketing, promotion tools and analytics.</p><div class="stats-band" style="margin:30px 0"><div><b>20M+</b><span>People</span></div><div><b>30K+</b><span>Cities</span></div><div><b>200M+</b><span>Events listed</span></div><div><b>100+</b><span>Countries</span></div></div><h2>Get in touch</h2><p>Questions, partnerships or press? <a href="contact.html" style="color:var(--link)">Contact us</a>.</p></div></div>`;
P.contact=()=>hero('Contact Us','We usually respond within one business day.')+`<div class="wrap"><div class="tool-grid"><form class="card-box" id="ctForm"><div class="row2"><div class="field"><label>Name</label><input required></div><div class="field"><label>Email</label><input type="email" required></div></div><div class="field"><label>Topic</label><select><option>I'm attending an event</option><option>I'm organising an event</option><option>Partnerships</option><option>Press</option><option>Other</option></select></div><div class="field"><label>Message</label><textarea required></textarea></div><button class="btn btn-primary btn-lg">Send message</button></form>
  <div><div class="card-box" style="margin-bottom:16px"><h3 style="font-size:16px;margin-bottom:6px"><i class="fa fa-life-ring" style="color:var(--link)"></i> Support Center</h3><p style="margin:0;font-size:14px">Browse help articles for attendees and organisers.</p><a href="${EXT}" style="color:var(--link);font-size:14px;display:inline-block;margin-top:8px">Visit Support Center →</a></div><div class="card-box"><h3 style="font-size:16px;margin-bottom:6px"><i class="fa fa-calendar-plus-o" style="color:var(--link)"></i> Organisers</h3><p style="margin:0;font-size:14px">Want help promoting your event? Book a free call with our team.</p><a href="${L.promote}" style="color:var(--link);font-size:14px;display:inline-block;margin-top:8px">Promote your event →</a></div></div></div></div>`;
P.contact.after=()=>{$('#ctForm').onsubmit=e=>{e.preventDefault();toast('Thanks! Your message has been sent.');e.target.reset()}};
/* ---------- legal pages: Terms, Privacy, Cookies ----------
   Written to match how the site works today: accounts, saved items, My calendar and eventsPro
   live in the visitor's browser (localStorage) and payments are a demo. Update these texts when a
   real backend, payment provider or analytics is added. Have them reviewed by a lawyer before relying on them. */
const LEGAL_UPDATED = '12 December 2026';
const LEGAL_PAGES = [['Terms of Service','terms.html','terms'],['Privacy Policy','privacy.html','privacy'],['Cookie Policy','cookies.html','cookies']];
function legal(key, title, intro, summary, secs){
  const slug=s=>s.toLowerCase().replace(/^\d+\.\s*/,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
  return `<section class="lg-hero"><div class="wrap"><div class="sec-label">Legal</div><h1>${title}</h1><p>${intro}</p>
      <div class="lg-meta"><span><i class="fa fa-clock-o"></i> Last updated ${LEGAL_UPDATED}</span><button class="link-btn" id="lgPrint" style="margin:0"><i class="fa fa-print"></i> Print</button></div>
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
  ['5. Trade show listings',`<p>Our trade show list is gathered automatically from public sources, including EventsEye, AUMA, AllEvents, Luma, Trade.gov and bvents, and from organiser calendars. We merge duplicates and refresh the list regularly, but we don’t verify every listing and can’t guarantee it is complete, current or correct.</p><p>Before you book travel, a stand or tickets, confirm the dates, venue and entry requirements on the organiser’s official website. Trade show names and logos belong to their owners. A listing doesn’t mean the show endorses us or we endorse it.</p>`],
  ['6. My calendar, saved events and alerts',`<p>My calendar lets you keep trade shows, saved events and your own plans in one place and export them as a calendar file. These tools are for your personal planning. We aren’t responsible for missed events, double bookings or changes the organiser makes after you add an event.</p>`],
  ['7. Tickets',`<p>Where a ticket option is shown, the organiser sets the price, availability and refund policy. A platform fee may be added and will be shown before you pay. Ticket checkout on the Service is currently a demonstration: no payment is taken and no ticket is issued.</p>`],
  ['8. eventsPro and paid plans',`<p>eventsPro and the Organiser plan give extra features, such as unlimited trade show details, full-year calendar access, alerts, compare and export. Prices and what each plan includes are shown on the <a href="pro.html">eventsPro page</a>.</p><ul><li><b>Free trial.</b> New subscribers may get a 7-day free trial. Cancel before it ends and you won’t be charged.</li><li><b>Renewal.</b> Paid plans renew automatically each month or year until you cancel.</li><li><b>Cancelling.</b> You can cancel at any time from the eventsPro page. You keep access until the end of the period you’ve paid for.</li><li><b>Price changes.</b> We’ll tell you before a price change applies to your plan.</li><li><b>Refunds.</b> Payments are non-refundable except where the law says otherwise.</li></ul><p><b>Current status:</b> payments are not connected yet. Starting a plan or trial today unlocks features in your browser only and nothing is charged.</p>`],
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
  ['3. Where your information is kept',`<p>Today, Allura Events has no user database. Your account details, saved items, calendar, alerts and plan are stored in your browser’s local storage on your device. They are not sent to us, and they aren’t shared between your devices.</p><p>Form messages (Contact, Careers, newsletter) are not sent anywhere yet: you’ll see a confirmation, but we don’t receive the message. To reach us, use the details on the Contact page.</p><p>Payments are not connected. eventsPro checkout and ticket checkout are demonstrations and don’t collect card details.</p>`],
  ['4. How we use it',`<ul><li>to show events and trade shows for your city and interests;</li><li>to run features you choose, such as My calendar, saved events, alerts, compare and export;</li><li>to remember your settings between visits;</li><li>to keep the Service working and secure.</li></ul><p>Because this information stays on your device, this processing happens in your browser. Where data protection law applies, our legal basis is that it’s needed to provide the features you ask for, or our legitimate interest in running a working and secure website.</p>`],
  ['5. Services that load parts of our pages',`<p>Some parts of our pages come from other providers. When your browser loads them, those providers receive your IP address and basic browser information under their own privacy policies:</p><ul><li><b>GitHub Pages</b> hosts the website and may keep server logs.</li><li><b>Google Fonts</b> provides the typeface.</li><li><b>cdnjs (Cloudflare)</b> provides icons.</li><li><b>Unsplash</b> provides placeholder photos.</li></ul><p>Links to organiser websites, OpenStreetMap, Google Calendar and similar services take you to sites with their own policies.</p>`],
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
   'We use your browser’s local storage to remember your sign-in, city, saved events, calendar and settings.',
   'Because it’s all needed for features you choose, there’s no cookie banner to accept.',
   'You can clear it at any time in your browser settings.'],[
  ['1. Cookies and similar technologies',`<p>Cookies are small text files that websites save in your browser. Local storage is a similar feature that lets a site keep information on your device. This policy covers both.</p>`],
  ['2. What we use',`<p>Allura Events does not set its own cookies. We use local storage on your device for these purposes, all of which are needed for features you use:</p>
    <div class="lg-table-wrap"><table class="lg-table"><thead><tr><th>Name</th><th>What it does</th><th>How long</th></tr></thead><tbody>
    <tr><td><code>ae_user</code></td><td>Keeps you signed in (your name and email)</td><td>Until you sign out</td></tr>
    <tr><td><code>ae_city</code></td><td>Remembers the city you picked</td><td>Until you clear it</td></tr>
    <tr><td><code>ae_saved</code></td><td>Events you’ve saved or marked as interested</td><td>Until you clear it</td></tr>
    <tr><td><code>ae_mycal_…</code></td><td>Your My calendar: added trade shows, plans and settings, one per account email</td><td>Until you clear it</td></tr>
    <tr><td><code>ae_created</code>, <code>ae_tickets</code>, <code>ae_inbox</code></td><td>Events you created, demo tickets and your inbox messages</td><td>Until you clear it</td></tr>
    <tr><td><code>ae_comments_…</code>, <code>ae_reacts_…</code></td><td>Comments and reactions you leave on event pages</td><td>Until you clear it</td></tr>    <tr><td>eventsPro keys (<code>ae_pro</code>, alerts, compare, boosts, usage counts)</td><td>Your plan, alerts, shows you’re comparing, promotions and free-plan limits</td><td>Until you clear it</td></tr>
    </tbody></table></div>`],
  ['3. Cookies from other services',`<p>Some parts of our pages load from other providers: Google Fonts (typeface), cdnjs by Cloudflare (icons), Unsplash (photos) and GitHub Pages (hosting). These providers may receive your IP address and may use their own cookies or similar technology for security and performance. See the <a href="privacy.html">Privacy Policy</a> for more.</p>`],
  ['4. Analytics and advertising',`<p>We don’t use analytics, advertising or social media tracking cookies. If we add any, we’ll update this policy and ask for your consent first where the law requires it.</p>`],
  ['5. How to control or delete it',`<p>You can delete this site’s stored data at any time:</p><ul><li><b>Chrome / Edge:</b> click the icon to the left of the address bar, then Site settings → Delete data.</li><li><b>Safari:</b> Settings → Privacy → Manage Website Data, then remove this site.</li><li><b>Firefox:</b> click the padlock in the address bar, then Clear cookies and site data.</li></ul><p>Deleting it signs you out and removes your saved events, calendar and settings in that browser.</p>`],
  ['6. Changes',`<p>We’ll update this policy if the way we use cookies or storage changes, and change the “last updated” date above.</p>`]
])};
P.cookies.after=legalAfter;
P.careers=()=>hero('Join Us','Help millions of people discover experiences they love. We\'re a remote-friendly team that ships fast.')+`<div class="wrap" style="padding-top:40px;padding-bottom:70px"><div class="jobs">${[['Senior Frontend Engineer','Engineering · Remote'],['Product Designer','Design · Remote'],['Growth Marketing Manager','Marketing · New York'],['Partnerships Lead','Sales · London'],['Customer Success Associate','Support · Remote']].map(j=>`<div class="job"><div><b>${j[0]}</b><span>${j[1]}</span></div><button class="btn btn-outline" data-apply="${j[0]}">Apply</button></div>`).join('')}</div></div>`;
P.careers.after=()=>$$('[data-apply]').forEach(b=>b.onclick=()=>{const m=modal(`<div class="modal-h">Apply: ${b.dataset.apply}</div><div class="modal-b"><form id="apF"><div class="field"><label>Name</label><input required></div><div class="field"><label>Email</label><input type="email" required></div><div class="field"><label>Portfolio / LinkedIn URL</label><input></div><button class="btn btn-primary btn-block">Submit application</button></form></div>`);$('#apF',m).onsubmit=e=>{e.preventDefault();closeModal();toast('Application submitted!')}});

P.qr=()=>hero('Free QR Code Generator','Create a QR code for your event page, ticket link or flyer in seconds.')+`<div class="wrap"><div class="tool-grid"><div class="card-box"><div class="field"><label>URL or text</label><input id="qrIn" value="${esc(location.origin+location.pathname.replace(/[^/]*$/,'index.html'))}"></div><div class="field"><label>Size</label><select id="qrSize"><option value="200">Small</option><option value="260" selected>Medium</option><option value="320">Large</option></select></div><button class="btn btn-primary" id="qrGo">Generate QR code</button> <button class="btn btn-outline" id="qrDl">Download PNG</button></div><div class="qr-out" id="qrOut"></div></div></div>`;
P.qr.after=()=>{
  const go=()=>{$('#qrOut').innerHTML='';if(window.QRCode){new QRCode($('#qrOut'),{text:$('#qrIn').value||' ',width:+$('#qrSize').value,height:+$('#qrSize').value})}else{$('#qrOut').innerHTML=`<div style="width:240px;height:240px">${qrSVG($('#qrIn').value.length+3,29)}</div>`}};
  $('#qrGo').onclick=go; go();
  $('#qrDl').onclick=()=>{const c=$('#qrOut canvas');if(!c)return toast('Generate a code first','fa-info-circle');const a=document.createElement('a');a.href=c.toDataURL('image/png');a.download='allura-qr.png';a.click()};
};
P.utm=()=>hero('Trackable Link Generator','Build UTM-tagged links to see exactly which channels drive your ticket sales.')+`<div class="wrap"><div class="tool-grid"><form class="card-box" id="utmF">${[['url','Event URL *','https://'],['source','Campaign source *','facebook'],['medium','Campaign medium','social'],['campaign','Campaign name','summer_launch'],['content','Campaign content','banner_a']].map(f=>`<div class="field"><label>${f[1]}</label><input data-u="${f[0]}" placeholder="${f[2]}"></div>`).join('')}</form>
  <div><div class="card-box"><h3 style="font-size:16px;margin-bottom:12px">Your trackable link</h3><div class="utm-out" id="utmOut">Fill in the URL and source to generate your link.</div><button class="btn btn-primary" id="utmCopy" style="margin-top:14px"><i class="fa fa-copy"></i> Copy link</button></div></div></div></div>`;
P.utm.after=()=>{const run=()=>{const v={};$$('[data-u]').forEach(i=>v[i.dataset.u]=i.value.trim());if(!v.url||!v.source){$('#utmOut').textContent='Fill in the URL and source to generate your link.';return}
  try{const u=new URL(v.url.match(/^https?:/)?v.url:'https://'+v.url);['source','medium','campaign','content'].forEach(k=>v[k]&&u.searchParams.set('utm_'+k,v[k]));$('#utmOut').textContent=u.toString()}catch(e){$('#utmOut').textContent='Please enter a valid URL.'}};
  $$('[data-u]').forEach(i=>i.oninput=run);$('#utmCopy').onclick=()=>{navigator.clipboard?.writeText($('#utmOut').textContent).catch(()=>{});toast('Link copied')}};

const INFO={
  'event-listing':['List Your Event for Free','Publish your event in minutes and reach millions of people looking for things to do.',[['fa-bolt','Go live instantly','Your event is visible right after publishing.'],['fa-globe','Reach 20M+ people','Appear on city, category and search pages.'],['fa-ticket','Free ticketing','Sell tickets with zero organiser fees.']],'Create an Event',L.create],
  'event-manager-app':['Event Manager App','Manage events, check in attendees and track sales — all from your phone.',[['fa-qrcode','QR check-in','Scan tickets in under a second.'],['fa-line-chart','Live sales','Watch sales roll in on the go.'],['fa-bell','Instant alerts','Get notified for every order.']],'Get the App','app.html'],
  'events-on-demand':['Host Recorded Events','Sell access to pre-recorded workshops, classes and performances.',[['fa-play-circle-o','Upload once','Sell your recording forever.'],['fa-lock','Secure access','Only ticket buyers can watch.'],['fa-money','Passive income','Earn while you sleep.']],'Create a Recorded Event',L.create],
  'blog':['Allura Events Blog','Tips, trends and stories for event-goers and organisers.',[['fa-pencil','Organiser guides','Plan, promote and sell out.'],['fa-fire','Trending events','What everyone is talking about.'],['fa-users','Community stories','Real people, real moments.']],'Promote your event',L.promote],
  'event-promotion':['Learn Event Marketing','Free lessons on promoting events and selling more tickets.',[['fa-graduation-cap','Beginner course','The essentials of event promotion.'],['fa-bullhorn','Social media playbooks','Templates that convert.'],['fa-envelope','Email marketing','Fill seats with your list.']],'Start learning',L.promote],
  'events-listing-plugin':['Event Listing Plugin','Show your events on your own website with a beautiful, embeddable widget.',[['fa-code','Copy & paste','One snippet, any website.'],['fa-paint-brush','Match your brand','Customise colours and layout.'],['fa-refresh','Always in sync','New events appear automatically.']],'Get the plugin',L.create],
  'media-kit':['Media Kit','Logos, brand guidelines and press resources.',[['fa-picture-o','Logos','Light and dark versions.'],['fa-font','Typography','We use Inter across the product.'],['fa-tint','Colours','Brand cyan #21C0E8 and teal #10819E.']],'Contact press','contact.html'],
  'affiliate-program':['Affiliate Program','Earn commission by sharing events you love.',[['fa-link','Share links','Get a unique link for any event.'],['fa-percent','Earn per ticket','Get paid for every sale you drive.'],['fa-bar-chart','Track earnings','Real-time affiliate dashboard.']],'Join the program','contact.html'],
  'events-api':['Events API','Access millions of events programmatically for your app or website.',[['fa-database','Rich data','Titles, dates, venues, categories and more.'],['fa-tachometer','Fast & reliable','Built for scale.'],['fa-key','Simple auth','Start with a free API key.']],'Request API access','contact.html'],
  'write-for-us':['Write for Us','Share your expertise on events, marketing and community building.',[['fa-lightbulb-o','Pitch an idea','Tell us what you want to write about.'],['fa-pencil-square-o','Draft & edit','We help polish your piece.'],['fa-rocket','Get published','Reach our readers worldwide.']],'Pitch a story','contact.html'],
  'media-coverage':['Media Coverage','Allura Events in the news.',[['fa-newspaper-o','Press releases','Our latest announcements.'],['fa-microphone','Interviews','Conversations with our team.'],['fa-trophy','Awards','Recognition from the industry.']],'Press enquiries','contact.html'],
};
P.info=()=>{const k=qs.get('p');const d=INFO[k]||INFO['blog'];document.title=d[0]+' | Allura Events';
  return hero(d[0],d[1])+`<div class="wrap"><section class="sec"><div class="feat-grid">${d[2].map(f=>`<div class="feat"><i class="fa ${f[0]}"></i><h3>${f[1]}</h3><p>${f[2]}</p></div>`).join('')}</div></section>
  ${k==='blog'?`<section class="sec"><h2 class="sec-title">Latest posts</h2><div class="places">${['10 ways to sell out your next event','How to price your tickets','The rise of micro-festivals','Building a loyal event community'].map((t,i)=>`<div class="place"><div class="ph" style="background:linear-gradient(135deg,${AE.PALETTES[i][0]},${AE.PALETTES[i][1]})">${['📈','💸','🎪','🤝'][i]}</div><div class="t"><b>${t}</b><span>${4+i} min read</span></div></div>`).join('')}</div></section>`:''}
  <section class="sec" style="padding-bottom:70px"><div class="cta-band"><h2>${d[0]}</h2><p>${d[1]}</p><a class="btn btn-white btn-lg" href="${d[4]}">${d[3]}</a></div></section></div>`};

/* expose shared helpers for page modules (tradeshows.js) */
window.AEUI = { $, $$, esc, fmtN, modal, closeModal, toast, store, qs, EXT, loadTradeshows, loadTradeshowsFirst, tsFindBySrc, tsDetail, tsOne, tsFile, tsImg, tsName, tsRow, tsLive, isLive, tsShownSources, TS_HIDDEN_SRC,
  requireAuth, authModal, user, L, grid, card, cover, fmtDate, currentCity, cityOf, renderHeader };

/* ---------- boot ---------- */
function boot(){
  let page=document.body.dataset.page;
  if(page==='event'&&/^ts-\d+$/.test(qs.get('id')||'')) page='tsevent';   // event.html?id=ts-<id>: a trade show's own page (tradeshows.js)
  const fn=P[page]||(window.AE_PAGES||{})[page];
  if(!['promote','ticketing'].includes(page)) renderHeader(); else $('#hdr')?.remove();
  const app=$('#app'); if(fn) app.innerHTML=fn();
  fn&&fn.after&&fn.after();
  renderFooter();
}
// render at once; the home "What's on" fills in when the city's real events arrive (AE_READY, live-events.js)
document.readyState==='loading'?document.addEventListener('DOMContentLoaded',boot):boot();
})();
