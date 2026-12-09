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
  home:'index.html', city:c=>'city.html?c='+c, cat:(c,cat)=>'category.html?c='+c+'&cat='+cat,
  ev:id=>'event.html?id='+id, search:q=>'search.html?q='+encodeURIComponent(q), locations:'locations.html',
  create:'create.html', foryou:'recommended.html', pricing:'pricing.html', promote:'promote.html', ticketing:'ticketing.html',
  info:p=>'info.html?p='+p,
};
const EXT = '#" data-ext="1'; // external placeholder

/* ---------- date helpers ---------- */
const DAYS=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'], MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const fmtDate = d=>DAYS[d.getDay()]+', '+String(d.getDate()).padStart(2,'0')+' '+MON[d.getMonth()];
const fmtLong = d=>DAYS[d.getDay()]+', '+d.getDate()+' '+MON[d.getMonth()]+' '+d.getFullYear();
const priceTxt = e=> e.price ? e.currency+' '+e.price : 'Free';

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
function cover(e, big){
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

function card(e, ref){
  const s = saved().includes(e.id);
  const badge = e.pick?'<span class="ev-badge pick">Editor\'s pick</span>':e.featured?'<span class="ev-badge">Featured</span>':e.trending?'<span class="ev-badge">Trending</span>':'';
  return `<li class="ev-card">
    <a class="ev-thumb" href="${L.ev(e.id)}">${cover(e)}${badge}${e.off?`<span class="ev-off">${e.off}% Off</span>`:''}</a>
    <button class="star-btn ${s?'on':''}" data-save="${e.id}" aria-label="Save event"><i class="fa fa-star${s?'':'-o'}"></i></button>
    <div class="ev-meta">
      <div class="ev-date"><i class="fa fa-calendar-o"></i> ${fmtDate(e.date)} • ${e.time}${e.more?` <span class="more">+ ${e.more} more</span>`:''}</div>
      <h3><a href="${L.ev(e.id)}">${esc(e.title)}</a></h3>
      <div class="ev-loc">${ref==='world'?esc(e.cityName+', '+e.country):esc(e.venue)}</div>
      <div class="ev-foot">${ref==='world'&&e.interested>50?faces(+e.id):''}${e.interested?`<span>${fmtN(e.interested)}+ Interested</span><span class="sep">|</span>`:''}<span class="price"><i class="fa fa-ticket"></i> ${priceTxt(e)}</span></div>
    </div></li>`;
}
const grid = (list, ref)=> (list=list.filter(isLive)).length ? `<ul class="ev-grid">${list.map(e=>card(e,ref)).join('')}</ul>` : `<div class="empty"><i class="fa fa-calendar-times-o"></i>No events found. Try a different filter or city.</div>`;

/* ---------- trade show data (written daily by tradeshow-scanner) ---------- */
const TS_LABEL={eventseye:'EventsEye',allevents:'AllEvents',luma:'Luma'};
let tsPromise=null, tsCache=null;
function loadTradeshows(){
  if(tsPromise) return tsPromise;
  const today=new Date().toISOString().slice(0,10);
  tsPromise=fetch('data/tradeshows.json',{cache:'no-cache'}).then(r=>{if(!r.ok)throw new Error('no data');return r.json()}).then(d=>{
    const events=d.events.map(x=>x.name?{...x,past:(x.end||x.start||'9')<today&&x.precision!=='month'}:({
      id:x.i,name:x.n,start:x.s||null,end:x.e||null,precision:x.p==='m'?'month':'day',city:x.ci||null,country:x.co||null,venue:x.v||null,
      industries:x.in||null,organizer:x.o||null,website:x.w||null,cycle:x.cy||null,status:x.st||'scheduled',past:!!x.x,firstSeen:x.f,lastSeen:x.l,
      sources:(x.so||[]).map(s=>({source:s[0],label:TS_LABEL[s[0]]||s[0],url:s[1],calendar:s[2]||null,calendarId:s[3]||null}))})).filter(tsLive);
    tsCache={...d,events,upcoming:events.length}; return tsCache;
  });
  tsPromise.catch(()=>{tsPromise=null});
  return tsPromise;
}
const tsDetail=id=>fetch('data/tradeshows/d-'+String(id%100).padStart(2,'0')+'.json').then(r=>r.json()).then(b=>b[id]||{}).catch(()=>({}));
const tsName=s=>/[a-z]/.test(s)?s:String(s).toLowerCase().replace(/\b([a-z])/g,m=>m.toUpperCase());
const TS_MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
function tsRow(e){
  const s=e.start?new Date(e.start+'T00:00:00'):null;
  return `<a class="ts-row" href="tradeshows.html?id=${e.id}"><div class="ts-date">${s?`<span>${TS_MON[s.getMonth()]}</span><b>${e.precision==='month'?'TBA':s.getDate()}</b>`:'<b>?</b>'}</div>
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
    $('#cityList',m).innerHTML = l.map(c=>`<a href="${L.city(c.slug)}" data-city="${c.slug}"><i class="fa fa-map-marker"></i>${c.name}<small style="color:#999;margin-left:auto">${c.country}</small></a>`).join('')
      || (q?`<a href="${L.city(q.toLowerCase().trim().replace(/\s+/g,'-'))}" data-city="${q.toLowerCase().trim().replace(/\s+/g,'-')}"><i class="fa fa-search"></i>Explore events in "${esc(q)}"</a>`:'');
  };
  render(''); $('#cityQ',m).oninput=e=>render(e.target.value);
  $('#cityList',m).onclick=e=>{const a=e.target.closest('[data-city]'); if(a) store.set('city',a.dataset.city)};
  $('#detect',m).onclick=()=>{toast('Location detected: New York','fa-map-marker'); store.set('city','new-york'); setTimeout(()=>location.href=L.city('new-york'),500)};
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
  const done=(name,email)=>{store.set('user',{name,email});closeModal();toast('Welcome, '+esc(name.split(' ')[0])+'!');renderHeader();next&&next();};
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
  const pg = document.body.dataset.page, view = qs.get('view');
  const nav = [['Explore', L.city(c.slug), ['city','category','event','search'].includes(pg)], ['Trade Shows','tradeshows.html', pg==='tradeshows' && view!=='calendar'], ['Calendar','tradeshows.html?view=calendar', pg==='tradeshows' && view==='calendar'], ['For You', L.foryou, pg==='recommended'], ['Organisers', L.pricing, ['pricing','promote','ticketing'].includes(pg)]];
  h.innerHTML = `<div class="wrap">
    <div class="hdr-left"><a class="logo" href="${L.home}" aria-label="Allura Events home"><img src="assets/brand/allura-events-logo-light.png" alt="Allura Events"></a>
      <button class="hdr-burger" id="burger" aria-label="Menu"><i class="fa fa-bars"></i></button></div>
    <nav class="hdr-nav" id="hdrNav">${nav.map(n=>`<a href="${n[1]}" class="${n[2]?'active':''}">${n[0]}</a>`).join('')}</nav>
    <div class="hdr-right">
      <button class="city-btn" id="cityBtn"><i class="fa fa-map-marker"></i> <span class="cn">${esc(c.name)}</span> <i class="fa fa-angle-down"></i></button>
      <form class="hdr-search" id="hdrSearch"><i class="fa fa-search"></i><input name="q" placeholder="Search events" autocomplete="off"></form>
      <div class="user-wrap">${u?`<button class="avatar-btn" id="userBtn"><span class="avatar">${esc(u.name[0]||'U').toUpperCase()}</span></button>`
        :`<button class="signin-btn" id="signinBtn">Sign in</button>`}</div>
      <span id="hdrBell"></span>
      <a class="pro-pill ${window.AEPRO&&AEPRO.isPro()?'is-pro':''}" href="pro.html" title="eventsPro">events<b>Pro</b></a>
      <a class="hdr-cta" href="${L.create}"><span>Create event</span> ↗</a>
    </div></div>`;
  $('#burger').onclick=()=>$('#hdrNav').classList.toggle('open');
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
  m.innerHTML=`<div class="um-head"><b>${esc(u.name)}</b><span>${store.get('tickets',[]).length} events attended</span></div>
    <a href="account.html?tab=tickets"><i class="fa fa-ticket"></i>My tickets</a>
    <a href="account.html?tab=inbox"><i class="fa fa-inbox"></i>Inbox</a>
    <a href="account.html?tab=interested"><i class="fa fa-star-o"></i>Interested events & Plans</a>
    <a href="${L.create}"><i class="fa fa-plus-square-o"></i>Create an event</a>
    <a href="account.html?tab=manage"><i class="fa fa-th-list"></i>Manage events</a>
    <a href="pro.html"><i class="fa fa-diamond"></i>eventsPro<span class="new">${window.AEPRO&&AEPRO.isPro()?AEPRO.planName():'Upgrade'}</span></a>
    <a href="alerts.html"><i class="fa fa-bell-o"></i>My alerts</a>
    <a href="compare.html"><i class="fa fa-columns"></i>Compare shows</a>
    <a href="app.html"><i class="fa fa-mobile"></i>Get the Allura Events App<span class="new">New</span></a>
    <a href="contact.html"><i class="fa fa-question-circle-o"></i>Need help?</a>
    <a href="account.html?tab=settings"><i class="fa fa-cog"></i>Account settings</a>
    <a href="#" id="logout"><i class="fa fa-sign-out"></i>Log out</a>`;
  w.appendChild(m);
  $('#logout').onclick=e=>{e.preventDefault();store.set('user',null);toast('Logged out');renderHeader()};
}
document.addEventListener('click',e=>{ if(!e.target.closest('.user-wrap')) $('.user-menu')?.remove(); });

/* search suggest */
function attachSuggest(form){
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
      +(tss.length?'<div class="s-label">Trade shows</div>'+tss.map(e=>`<a href="tradeshows.html?id=${e.id}"><i class="fa fa-building-o" style="width:20px;text-align:center;color:var(--accent)"></i><span>${esc(tsName(e.name))}<small>${e.start?e.start.slice(0,7):'TBA'} · ${esc([e.city,e.country].filter(Boolean).join(', '))}</small></span></a>`).join(''):'')
      +(cats.length?'<div class="s-label">Categories</div>'+cats.map(c=>`<a href="${L.cat(currentCity().slug,c.slug)}"><span style="font-size:20px">${c.emo}</span>${c.name}</a>`).join(''):'')
      +(cities.length?'<div class="s-label">Cities</div>'+cities.map(c=>`<a href="${L.city(c.slug)}"><i class="fa fa-map-marker" style="color:var(--brand-dark);width:20px;text-align:center"></i>${c.name}</a>`).join(''):'')
      +`<a href="${L.search(inp.value)}"><i class="fa fa-search" style="width:20px;text-align:center;color:#888"></i>Search for "<b>${esc(inp.value)}</b>"</a>`;
    form.appendChild(box);
  });
  inp.addEventListener('blur',()=>setTimeout(close,180));
  form.addEventListener('submit',e=>{e.preventDefault(); if(inp.value.trim()) location.href=L.search(inp.value.trim())});
}

/* ---------- footer ---------- */
function renderFooter(){
  const f=$('#ftr'); if(!f) return;
  const li=(t,h)=>`<li><a href="${h}">${t}</a></li>`;
  f.className='ftr';
  f.innerHTML=`<div class="wrap"><div class="ftr-head"><a href="${L.home}"><img src="assets/brand/allura-events-logo-light.png" alt="Allura Events"></a><a class="hdr-cta" href="${L.create}">Create event ↗</a></div><div class="top">
    <div><p class="tag">The go-to place to discover concerts, trade shows and everything happening — for more than 20M people worldwide.</p>
      <div class="awards">${[['Momentum','Leader'],['High','Performer'],['Best','Relationship'],['Grid','Leader']].map(a=>`<div class="award"><small>WINTER 2026</small>${a[0]}<br>${a[1]}</div>`).join('')}</div></div>
    <div><h3>Discover Events</h3><ul>${li('Events for You',L.foryou)+li('Trade Shows & Expos','tradeshows.html')+li('Trade Show Calendar','tradeshows.html?view=calendar')+li('Virtual Events','online.html')+li('Get Event Updates','subscribe.html')+li('Event Discovery App','app.html')}</ul></div>
    <div><h3>For Organizers</h3><ul>${li('List Your Event',L.info('event-listing'))+li('Promote Your Event',L.promote)+li('Pricing Plans',L.pricing)+li('Event Ticketing Software',L.ticketing)+li('Event Manager App',L.info('event-manager-app'))+li('Host Recorded Events',L.info('events-on-demand'))}</ul></div>
    <div><h3>Host Better Events</h3><ul>${li('QR Code Generator','qr-code-generator.html')+li('Trackable Link Generator','utm-builder.html')+li('Blog',L.info('blog'))+li('Learn Event Marketing',L.info('event-promotion'))}</ul></div>
    <div><h3>Explore</h3><ul>${li('Event Listing Plugin',L.info('events-listing-plugin'))+li('Media Kit',L.info('media-kit'))+li('Affiliate Program',L.info('affiliate-program'))+li('Events API',L.info('events-api'))+li('Support Center',EXT)+li('Write for Us',L.info('write-for-us'))}</ul>
      <a class="join-us" href="careers.html">JOIN US</a></div>
  </div>
  <div class="countries"><b>Country</b><ul>${AE.FOOTER_COUNTRIES.map(c=>li(c,'locations.html#'+encodeURIComponent(c))).join('')}</ul></div>
  <div class="trend"><h3>Trending in Worldwide</h3><ul>${AE.EVENTS.filter(e=>e.interested>400).slice(0,8).map(e=>li(esc(e.title),L.ev(e.id))).join('')}</ul></div>
  <div class="ftr-word" aria-hidden="true">allura <span>events</span></div>
  <div class="links"><ul>${li('About','about.html')+li('Careers','careers.html')+li('Support',EXT)+li('Media Coverage',L.info('media-coverage'))+li('Terms of Service','terms.html')+li('Privacy','privacy.html')+li('Contact Us','contact.html')}</ul></div></div>
  <div class="bottom"><div class="wrap"><span>© Copyright ${new Date().getFullYear()}. All Rights Reserved</span>
    <div class="socials"><a href="${L.home}" aria-label="Home"><i class="fa fa-home"></i></a><a href="${EXT}" aria-label="Facebook"><i class="fa fa-facebook"></i></a><a href="${EXT}" aria-label="X"><i class="fa fa-twitter"></i></a><a href="${EXT}" aria-label="Instagram"><i class="fa fa-instagram"></i></a><a href="${EXT}" aria-label="YouTube"><i class="fa fa-youtube-play"></i></a><a href="${EXT}" aria-label="Pinterest"><i class="fa fa-pinterest"></i></a><a href="#" id="toTop" aria-label="Back to top"><i class="fa fa-angle-up"></i></a></div></div></div>`;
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
const hostBand = ()=>`<section class="host-band"><span class="bubble" style="width:16px;height:16px;left:45%;top:22px"></span><span class="bubble" style="width:30px;height:30px;left:52%;bottom:60px"></span>
  <div class="wrap"><div><div class="sec-label">For organisers</div><h2>Do you host events?</h2><p>Let’s make the world #Happening together.</p>
  <div class="row"><a class="btn btn-white btn-lg" href="${L.create}">Create an event ↗</a><a href="${L.create}">Create</a><span class="dot">•</span><a href="${L.promote}">Promote</a><span class="dot">•</span><a href="${L.ticketing}">Sell</a></div></div>
  <div class="host-art"><div class="ig"><i class="fa fa-instagram"></i><div><b>@standup_sam</b><br><span style="color:#888">Comedian, San Francisco</span></div></div><div class="person">🎙️</div></div></div></section>`;
const appSection = ()=>`<section class="app-sec"><div class="wrap"><div>
  <h3 class="a">Discover Events</h3><h3 class="b">anywhere, anytime</h3>
  <p>Download the Allura Events app to never miss out the best events near you!</p>
  <div class="qr-row"><div class="qr" title="Scan to download">${qrSVG(11)}</div>${storeBadges()}</div></div>
  <div class="phones"><div class="phone"><div class="scr"><b style="font-size:11px">What's hot in ${esc(currentCity().name)}</b><div class="bar" style="margin-top:8px"></div>${AE.EVENTS.slice(0,4).map(e=>`<div class="tile" style="background:linear-gradient(135deg,${e.pal[0]},${e.pal[1]})"></div>`).join('')}</div></div>
  <div class="phone"><div class="scr"><div class="bar"></div>${AE.EVENTS.slice(5,9).map(e=>`<div class="tile" style="background:linear-gradient(135deg,${e.pal[0]},${e.pal[1]})"></div>`).join('')}</div></div></div></div></section>`;
function moments(){
  const cols=[]; let col=[];
  const items=[...AE.MOMENTS,...AE.MOMENTS];
  items.forEach((m,i)=>{
    col.push(m.quote?`<div class="m-quote"><div class="stars">★★★★★</div><p>"${esc(m.quote.slice(0,62))}..."</p><div class="who"><i>${m.name[0]}</i>${esc(m.name)}</div></div>`
      :`<div class="m-card" style="--h:${m.h}px"><div class="ph" style="background:linear-gradient(160deg,${AE.PALETTES[m.pal][1]},${AE.PALETTES[m.pal][0]})"></div><div class="who"><i style="background:${faceColors[i%6]}">${m.name[0]}</i><span>${esc(m.name)}<small>Today · ${esc(m.ev)}</small></span></div></div>`);
    if(col.length===2){cols.push(col);col=[]}
  });
  return `<section class="moments"><h2 class="moments-h">Loved by millions. Lived on Allura Events</h2><p class="lead">Join the people turning moments into memories.</p><span class="chip">✨ 10 new moments added</span>
    <div class="m-track">${cols.map(c=>`<div class="m-col">${c.join('')}</div>`).join('')}</div></section>`;
}
const catTiles = (city)=>`<div class="cat-tiles">${AE.CATEGORIES.map(c=>`<a class="cat-tile" href="${L.cat(city,c.slug)}" style="background:${c.bg}"><span>${c.name}</span><span class="emo">${c.emo}</span></a>`).join('')}<a class="cat-tile all" href="category.html?c=${city}&cat=all"><span style="max-width:none">View All<br><b>Categories</b></span></a></div>`;

/* =================== PAGES =================== */
const P = {};

P.home = ()=>{
  const c=currentCity();
  const near = AE.CITIES.filter(x=>x.country===c.country && x.slug!=='online').slice(0,4);
  const us = AE.EVENTS.filter(e=>e.country==='United States').sort((a,b)=>(b.pick-a.pick)).slice(0,12);
  const world = AE.EVENTS.filter(e=>e.country!=='United States'||e.more).slice(0,12);
  const strip=[['Concerts & Music',L.cat(c.slug,'concerts')],['Trade Shows & Expos','tradeshows.html'],['Parties & Nightlife',L.cat(c.slug,'parties')],['Food & Drinks',L.cat(c.slug,'food-drinks')],['Comedy & Arts',L.cat(c.slug,'comedy')]];
  const lbl=t=>`<div class="sec-label">${t}</div>`;
  return `<section class="hero"><div class="hero-slides">${['hero-street','slide-skyline','slide-capital'].map((s,i)=>`<div class="hero-slide ${i?'':'is-active'}" style="background-image:url(assets/media/${s}.webp)"></div>`).join('')}</div><div class="hero-scrim"></div>
    <div class="hero-inner"><div class="hero-copy">
      <div class="hero-eyebrow">Allura Events</div>
      <h1>Live. Don't just exist. Find what's <em>happening</em>.</h1>
      <p class="hero-sub">Concerts, parties, trade shows and expos, from your neighbourhood to the world's biggest convention halls, all in one place.</p>
      <form class="hero-search" id="heroSearch"><i class="fa fa-search"></i><input name="q" placeholder="Search events, categories, locations…" autocomplete="off"><span class="sep"></span><button type="button" class="loc" id="heroCity"><i class="fa fa-map-marker"></i> ${esc(c.name)} <i class="fa fa-angle-down"></i></button><button class="go">Search ↗</button></form>
      <div class="hero-ctas"><a class="btn-ghost" href="tradeshows.html">Browse trade shows</a><a class="btn-ghost" href="tradeshows.html?view=calendar">Open the calendar</a><span class="app-row">${storeBadges()}</span></div></div>
      <ul class="hero-strip">${strip.map((s,i)=>`<li class="${i?'':'is-active'}"><a href="${s[1]}"><span class="n">0${i+1}</span><strong>${s[0]}</strong></a></li>`).join('')}</ul></div></section>
    <section class="sec spotlight-sec" id="spotlight"></section>
    <section class="sec tone-light"><div class="wrap">${lbl('Near you')}<h2 class="sec-title">Explore cities near you</h2>
      <div class="city-cards">${(near.length?near:AE.CITIES.slice(0,4)).map(x=>`<a class="city-card" href="${L.city(x.slug)}"><span class="ic"><i class="fa fa-map-marker"></i></span><span><b>${x.name}</b><span>${fmtN(x.count)}+ Events</span></span></a>`).join('')}
      <a class="city-card" href="${L.locations}"><span class="ic"><i class="fa fa-search"></i></span><span><b>Search City</b><span>30,000+ cities</span></span></a></div></div></section>
    <section class="sec tone-light" style="padding-top:0"><div class="wrap">${lbl('Categories')}<h2 class="sec-title">${esc(c.name)}'s most-loved</h2>${catTiles(c.slug)}</div></section>
    <section class="sec"><div class="wrap">${lbl('Trending')}<h2 class="sec-title">Trending events in the United States <a class="more" href="${L.city('new-york')}">View all ↗</a></h2>${grid(us)}</div></section>
    <section class="sec" style="padding-top:0"><div class="wrap">${lbl('Trade shows')}<h2 class="sec-title">Upcoming trade shows &amp; expos <a class="more" href="tradeshows.html">See all ↗</a></h2><div id="homeTs" class="ts-home"></div></div></section>
    <section class="sec tone-light"><div class="wrap">${lbl('Worldwide')}<h2 class="sec-title"><a href="${L.locations}">Explore events across the globe</a></h2>
      <div class="globe-grid">${['london','new-york','toronto','chicago'].map(s=>{const x=cityOf(s);return `<a class="globe-card" href="${L.city(s)}"><span class="sky" style="background:${x.sky}"></span><span style="position:absolute;right:16px;top:12px;font-size:70px">${x.emo}</span><span>${x.name}</span></a>`}).join('')}</div>
      <ul class="flags">${AE.FLAGS.map(f=>`<li><a href="locations.html#${encodeURIComponent(f[1])}" title="${f[1]}">${f[0]}</a></li>`).join('')}<li><a class="more" href="${L.locations}">more cities</a></li></ul></div></section>
    ${moments()}
    <section class="sec"><div class="wrap">${lbl('Global')}<h2 class="sec-title">Events trending worldwide</h2>${grid(world,'world')}</div></section>
    ${hostBand()}${appSection()}`;
};
P.home.after=()=>{
  window.AEPRO&&AEPRO.renderSpotlight($('#spotlight'));
  attachSuggest($('#heroSearch'));$('#heroCity').onclick=cityModal;
  // hero slideshow + numbered strip, same rhythm as the Allura Media hero (6 s per slide)
  const sl=$$('.hero-slide'), st=$$('.hero-strip li'); let i=0;
  setInterval(()=>{i=(i+1)%st.length;sl.forEach((s,k)=>s.classList.toggle('is-active',k===i%sl.length));st.forEach((s,k)=>{s.classList.remove('is-active');void s.offsetWidth;s.classList.toggle('is-active',k===i)})},6000);
  // upcoming trade shows teaser from the daily scan
  loadTradeshows().then(d=>{
    const t=new Date().toISOString().slice(0,10);
    const list=d.events.filter(e=>e.precision==='day'&&e.start>=t).slice(0,6);
    $('#homeTs').innerHTML=list.map(tsRow).join('')||'<div class="empty">Trade show data appears after the first scan.</div>';
    $('#homeTs').closest('section').querySelector('.sec-title').firstChild.textContent=`${fmtN(d.upcoming||d.events.filter(e=>!e.past).length)} upcoming trade shows & expos `;
  }).catch(()=>{$('#homeTs').closest('section').remove()});
};

function subnav(city, active){
  active=active||'';
  const item=s=>{const d=AE.CAT_DEFS[s];return `<a href="${L.cat(city,s)}" class="${s===active?'on':''}" role="menuitem"><span class="dd-emo">${d.emo}</span>${d.name}</a>`};
  return `<nav class="subnav" aria-label="Categories"><div class="wrap"><div class="subnav-track">${AE.NAV_CATS.map((n,i)=>n.dd
    ?`<div class="dd ${n.dd.includes(active)?'has-active':''}"><button type="button" class="dd-btn" aria-haspopup="true" aria-expanded="false" data-dd="${i}">${n.name} <i class="fa fa-angle-down"></i></button><div class="dd-menu" role="menu" id="dd-${i}">${n.dd.map(item).join('')}</div></div>`
    :`<a href="${n.slug==='trade-shows'?'tradeshows.html?city='+encodeURIComponent((cityOf(city)||currentCity()).name):n.slug?L.cat(city,n.slug):L.city(city)}" class="${n.slug===active?'active':''}">${n.slug==='trade-shows'?'🏢 ':''}${n.name}</a>`).join('')}</div></div></nav>`;
}
function subnavAfter(){
  const closeAll=()=>$$('.subnav .dd.open').forEach(d=>{d.classList.remove('open');$('.dd-btn',d).setAttribute('aria-expanded','false')});
  const place=dd=>{const r=$('.dd-btn',dd).getBoundingClientRect(),m=$('.dd-menu',dd);m.style.left=Math.min(r.left,innerWidth-m.offsetWidth-12)+'px';m.style.top=(r.bottom+4)+'px'};
  const open=dd=>{closeAll();dd.classList.add('open');$('.dd-btn',dd).setAttribute('aria-expanded','true');place(dd)};
  $$('.subnav .dd').forEach(dd=>{
    const btn=$('.dd-btn',dd);
    btn.onclick=e=>{e.stopPropagation();dd.classList.contains('open')?closeAll():open(dd)};
    if(matchMedia('(hover:hover) and (pointer:fine)').matches){let t;dd.addEventListener('mouseenter',()=>{clearTimeout(t);open(dd)});dd.addEventListener('mouseleave',()=>{t=setTimeout(()=>dd.classList.remove('open'),180)})}
    btn.addEventListener('keydown',e=>{if(e.key==='ArrowDown'){e.preventDefault();open(dd);$('.dd-menu a',dd)?.focus()}});
    $('.dd-menu',dd).addEventListener('keydown',e=>{const a=$$('.dd-menu a',dd),i=a.indexOf(document.activeElement);if(e.key==='ArrowDown'){e.preventDefault();a[(i+1)%a.length].focus()}if(e.key==='ArrowUp'){e.preventDefault();a[(i-1+a.length)%a.length].focus()}if(e.key==='Escape'){closeAll();btn.focus()}});
  });
  document.addEventListener('click',e=>{if(!e.target.closest('.subnav .dd'))closeAll()});
  addEventListener('scroll',closeAll,{passive:true}); $('.subnav-track')?.addEventListener('scroll',closeAll,{passive:true});
  const act=$('.subnav .active, .subnav .has-active'); act&&act.scrollIntoView({inline:'center',block:'nearest'});
}

P.city = ()=>{
  const c=currentCity(); store.set('city',c.slug);
  const evs=AE.EVENTS.filter(e=>e.city===c.slug);
  const list = evs.length?evs:AE.EVENTS.filter(e=>e.country===c.country||true).slice(0,12);
  const feats=list.filter(e=>e.pick||e.featured).slice(0,6); const slides=feats.length?feats:list.slice(0,4);
  document.title=`Things to Do & Events in ${c.name} | Allura Events`;
  const near=AE.CITIES.filter(x=>x.slug!==c.slug&&x.slug!=='online').slice(0,8);
  return subnav(c.slug,'')+`<div class="wrap">
    <section class="feat-car" id="car"><button class="car-arrow l" data-car="-1" aria-label="Previous"><i class="fa fa-angle-left"></i></button><button class="car-arrow r" data-car="1" aria-label="Next"><i class="fa fa-angle-right"></i></button>
      ${slides.map((e,i)=>`<div class="feat-slide ${i?'':'on'}"><a class="img" href="${L.ev(e.id)}">${cover(e,true)}</a><div>
        <span class="pick">🏅 ${e.pick?'Editor\'s pick':'Featured'}</span><h2>${esc(e.title)}</h2><div class="when">${fmtDate(e.date)} • ${e.time}</div>
        <div class="act"><a class="btn btn-dark" href="${L.ev(e.id)}" style="border-radius:3px">Find Tickets</a>${faces(+e.id)}<span>${e.interested}+ Interested</span><span class="ft"><i class="fa fa-info-circle"></i> Featured</span></div></div></div>`).join('')}
      <div class="dots">${slides.map((_,i)=>`<button class="${i?'':'on'}" data-dot="${i}" aria-label="Slide ${i+1}"></button>`).join('')}</div></section>
    <section class="city-intro"><div><h1>All Events in <b>${esc(c.name)}</b></h1><p>${esc(c.name)} offers a rich mix of events, from intimate community workshops to large-scale concerts and festivals. Whether you're seeking a quiet art class or a night out dancing, there's always something happening here.</p>
      <button class="join" id="joinComm">Join the community <i class="fa fa-plus"></i></button></div><div class="landmark">${c.emo}</div></section>
    <section class="sec"><h2 class="sec-title">${esc(c.name)}'s Most-Loved</h2>
      <div class="toggle-pills"><button class="pill on" data-mode="events"><i class="fa fa-calendar"></i> Events</button><button class="pill" data-mode="things"><i class="fa fa-lightbulb-o"></i> Things to do <span class="badge-new">New</span></button></div>
      <div id="mlBody">${catTiles(c.slug)}</div></section>
    <section class="sec"><h2 class="sec-title">${esc(c.name)}'s Scene 🤩</h2>
      <div class="scene-tabs">${AE.SCENE.map((s,i)=>`<button class="${i?'':'on'}" data-scene="${s.slug}"><span>${s.emo}</span>${s.name}</button>`).join('')}</div>
      <div id="sceneGrid"></div><div class="btn-center"><a class="btn btn-outline" href="category.html?c=${c.slug}&cat=all" style="border-radius:3px;min-width:160px">View all Events</a></div></section>
    <section class="sec"><h2 class="sec-title">Explore events by date</h2><div class="date-chips">
      ${[['today','Today'],['tomorrow','Tomorrow'],['weekend','This Weekend'],['week','This Week'],['month','This Month']].map(([k,t],i)=>`<a class="date-chip" href="category.html?c=${c.slug}&cat=all&date=${k}"><b>${t}</b><span>${[0,1,2,3,4].map(()=>'')[i]||''}${fmtN(Math.max(3,Math.round(c.count/(40-i*7))))} events</span></a>`).join('')}</div></section>
    ${['concerts','parties','comedy','food-drinks'].map(cat=>{const l=list.filter(e=>e.cat===cat).slice(0,4); if(!l.length) return ''; const C=catOf(cat);
      return `<section class="sec" style="padding-top:10px"><h2 class="sec-title">${C.name} in ${esc(c.name)} <a class="more" href="${L.cat(c.slug,cat)}">View all <i class="fa fa-angle-right"></i></a></h2>${grid(l)}</section>`}).join('')}
    <section class="sec" id="cityTs" style="display:none"></section>
    <section class="sec"><h2 class="sec-title">Explore Events around you</h2><div class="city-cards">${near.slice(0,5).map(x=>`<a class="city-card" href="${L.city(x.slug)}"><span class="ic"><i class="fa fa-map-marker"></i></span><span><b>${x.name}</b><span>${fmtN(x.count)}+ Events</span></span></a>`).join('')}</div></section>
    <section class="sec"><h2 class="sec-title">Must Visit Places of ${esc(c.name)}!</h2><div class="places">${[['🏛️','City Museum','Art & history'],['🌳','Central Gardens','Parks & nature'],['🎭','Grand Theatre','Performing arts'],['🍜','Night Market','Food & drinks']].map(p=>`<div class="place"><div class="ph" style="background:${c.sky}">${p[0]}</div><div class="t"><b>${p[1]}</b><span>${p[2]}</span></div></div>`).join('')}</div></section>
    <section class="sec faq"><h2 class="sec-title">Frequently Asked Questions</h2>${AE.FAQ(c.name).map(f=>`<details><summary>${esc(f[0])}</summary><p>${esc(f[1])}</p></details>`).join('')}</section>
  </div>${moments()}${hostBand()}${appSection()}`;
};
P.city.after=()=>{
  subnavAfter();
  const c=currentCity(); const evs=AE.EVENTS.filter(e=>e.city===c.slug); const base=evs.length?evs:AE.EVENTS.slice(0,12);
  const scene=s=>{$('#sceneGrid').innerHTML=grid((s==='all'?base:base.filter(e=>e.cat===s)).slice(0,8))};
  scene('all');
  $$('[data-scene]').forEach(b=>b.onclick=()=>{$$('[data-scene]').forEach(x=>x.classList.remove('on'));b.classList.add('on');scene(b.dataset.scene)});
  let i=0; const sl=$$('.feat-slide'), dots=$$('[data-dot]');
  const go=n=>{i=(n+sl.length)%sl.length;sl.forEach((s,k)=>s.classList.toggle('on',k===i));dots.forEach((d,k)=>d.classList.toggle('on',k===i))};
  $$('[data-car]').forEach(b=>b.onclick=()=>go(i+ +b.dataset.car)); dots.forEach(d=>d.onclick=()=>go(+d.dataset.dot));
  setInterval(()=>go(i+1),6000);
  $('#joinComm').onclick=()=>requireAuth(()=>toast('You joined the '+c.name+' community!'));
  loadTradeshows().then(d=>{
    const cn=c.name.toLowerCase(), m=d.events.filter(e=>!e.past&&e.city&&(e.city.toLowerCase()===cn||e.city.toLowerCase().startsWith(cn+',')||e.city.toLowerCase().startsWith(cn+' (')));
    if(!m.length) return;
    const box=$('#cityTs'); box.style.display='';
    box.innerHTML=`<div class="sec-label">Trade shows</div><h2 class="sec-title">Trade shows &amp; expos in ${esc(c.name)} <a class="more" href="tradeshows.html?city=${encodeURIComponent(c.name)}">All ${fmtN(m.length)} ↗</a></h2>${m.slice(0,6).map(tsRow).join('')}`;
  }).catch(()=>{});
  $$('[data-mode]').forEach(b=>b.onclick=()=>{$$('[data-mode]').forEach(x=>x.classList.remove('on'));b.classList.add('on');
    $('#mlBody').innerHTML=b.dataset.mode==='events'?catTiles(c.slug):`<div class="cat-tiles">${[['Sightseeing','🗺️'],['Tours','🚌'],['Workshops','🛠️'],['Wellness','🧘'],['Kids & Family','🧸'],['Nightlife','🌃'],['Sports','⚽'],['Outdoors','🏕️'],['Classes','📚']].map(t=>`<a class="cat-tile" href="category.html?c=${c.slug}&cat=all" style="background:linear-gradient(90deg,#f1fbf6,#c8f0db)"><span>${t[0]}</span><span class="emo">${t[1]}</span></a>`).join('')}</div>`});
};

function filterEvents(list, date, price, sort){
  const t=new Date();t.setHours(0,0,0,0); const day=864e5;
  if(date==='today') list=list.filter(e=>e.date-t<day);
  if(date==='tomorrow') list=list.filter(e=>e.date-t>=day&&e.date-t<2*day);
  if(date==='weekend') list=list.filter(e=>[0,5,6].includes(e.date.getDay())&&e.date-t<7*day);
  if(date==='week') list=list.filter(e=>e.date-t<7*day);
  if(date==='month') list=list.filter(e=>e.date-t<31*day);
  if(price==='free') list=list.filter(e=>!e.price);
  if(price==='paid') list=list.filter(e=>e.price);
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
  [d,p,s,c].forEach(x=>x&&(x.onchange=()=>{if(x===c){history.replaceState(0,'','category.html?c='+currentCity().slug+'&cat='+c.value);const n=c.value==='all'?'All Events':AE.CAT_DEFS[c.value].name;$('.list-head h1').textContent=n+' in '+currentCity().name;$$('.subnav a,.subnav .dd').forEach(a=>a.classList.remove('active','on','has-active'))}run()})); run();
}

P.category = ()=>{
  const c=currentCity(), cat=qs.get('cat')||'all', C=catOf(cat);
  const name = cat==='all'?'All Events':(C?C.name:cat.replace(/-/g,' ').replace(/\b\w/g,m=>m.toUpperCase()));
  document.title=`${name} in ${c.name} | Allura Events`;
  return subnav(c.slug,cat==='all'?'':cat)+listingPage(`${name} in ${esc(c.name)}`,`Discover the best ${name.toLowerCase()} happening in ${esc(c.name)}. Save the ones you like and get reminders.`,null,true);
};
P.category.after=()=>{subnavAfter();const c=currentCity();
  listingAfter(()=>[['',AE.EVENTS.filter(e=>e.city===c.slug)],[`Nothing in this category in ${esc(c.name)} right now — showing ${esc(c.country||'nearby')} instead.`,AE.EVENTS.filter(e=>c.country&&e.country===c.country)],[`Nothing in this category near ${esc(c.name)} yet — showing worldwide picks.`,AE.EVENTS]],
  cat=>{ // trade shows from the daily scan on Business / Exhibitions / Trade Shows
    const box=$('#lts'); box.innerHTML=''; if(!(AE.CAT_DEFS[cat]||{}).tradeshows) return;
    loadTradeshows().then(d=>{const cn=c.name.toLowerCase();const m=d.events.filter(e=>tsLive(e)&&e.city&&e.city.toLowerCase().split(/[,(]/)[0].trim()===cn);
      if(m.length) box.innerHTML=`<section class="sec" style="padding-top:30px"><div class="sec-label">Trade shows</div><h2 class="sec-title">${fmtN(m.length)} trade shows &amp; expos in ${esc(c.name)} <a class="more" href="tradeshows.html?city=${encodeURIComponent(c.name)}">See all ↗</a></h2>${m.slice(0,8).map(tsRow).join('')}</section>`}).catch(()=>{});
  });
};

P.search = ()=>{const q=qs.get('q')||''; document.title=`Search "${q}" | Allura Events`;
  return listingPage(`Results for "${esc(q)}"`,`Showing events matching your search across all cities.`,null,true)};
P.search.after=()=>{const q=(qs.get('q')||'').toLowerCase();listingAfter(()=>AE.EVENTS.filter(e=>(e.title+' '+e.venue+' '+e.cityName+' '+e.cat+' '+e.country).toLowerCase().includes(q)));
  $('#app .wrap').insertAdjacentHTML('beforeend','<section class="sec" id="tsResults" style="padding-top:20px"></section>');
  loadTradeshows().then(d=>{const m=d.events.filter(e=>!e.past&&tsMatch(e,q));
    $('#tsResults').innerHTML=m.length?`<div class="sec-label">Trade shows</div><h2 class="sec-title">${fmtN(m.length)} trade show${m.length===1?'':'s'} matching "${esc(qs.get('q')||'')}" <a class="more" href="tradeshows.html?q=${encodeURIComponent(qs.get('q')||'')}">See all ↗</a></h2>${m.slice(0,12).map(tsRow).join('')}`:''}).catch(()=>{})};

P.online = ()=>{document.title='Virtual Events | Allura Events';return listingPage('Virtual Events','Join live-streamed workshops, talks, concerts and more from anywhere.',null,false)};
P.online.after=()=>listingAfter(()=>AE.EVENTS.filter(e=>e.city==='online'));

P.recommended = ()=>{document.title='Events for You | Allura Events';const u=user();
  return listingPage('Events for You',u?`Hand-picked for you, ${esc(u.name.split(' ')[0])}, based on what you\'ve saved and where you are.`:'Personalised picks based on your city and interests. <a href="#" id="sgn" style="color:var(--link)">Sign in</a> to improve recommendations.',null,false)};
P.recommended.after=()=>{$('#sgn')&&($('#sgn').onclick=e=>{e.preventDefault();authModal(()=>location.reload())});
  listingAfter(()=>{const s=saved(); const cats=AE.EVENTS.filter(e=>s.includes(e.id)).map(e=>e.cat); return [...AE.EVENTS].sort((a,b)=>(cats.includes(b.cat)-cats.includes(a.cat))||(b.interested-a.interested)).slice(0,16)})};

/* ---------- event page ---------- */
P.event = ()=>{
  const e=AE.EVENTS.find(x=>x.id===qs.get('id'))||AE.EVENTS[0];
  document.title=`Attend ${e.title} in ${e.cityName} on ${fmtLong(e.date)} | Allura Events`;
  const comments=store.get('comments_'+e.id,[]);
  const s=saved().includes(e.id);
  const related=AE.EVENTS.filter(x=>x.id!==e.id&&(x.city===e.city||x.cat===e.cat)).slice(0,4);
  const C=catOf(e.cat)||{name:'Events'};
  return subnav(e.city,'')+`<div class="sticky-ev" id="stickyEv"><div class="wrap"><div class="th" style="background:linear-gradient(135deg,${e.pal[0]},${e.pal[1]})"></div><div><b>${esc(e.title)}</b><span><i class="fa fa-calendar-o"></i> ${fmtDate(e.date)} • ${e.time} to 10:00 PM</span></div>
    <div class="right"><button class="star-btn ${s?'on':''}" data-save="${e.id}" aria-label="Save event" style="position:static;box-shadow:none"><i class="fa fa-star${s?'':'-o'}"></i></button><button class="star-btn" data-share aria-label="Share event" style="position:static;box-shadow:none"><i class="fa fa-share-square-o"></i></button><button class="btn btn-ticket" data-tickets>Tickets</button></div></div></div>
  <div class="wrap">
    <div class="ev-banner"><div class="blur" style="background:linear-gradient(135deg,${e.pal[0]},${e.pal[1]})"></div><div class="main">${cover(e,true)}</div></div>
    <div class="ev-layout"><div>
      ${!isLive(e)?`<div class="ended-note"><i class="fa fa-calendar-times-o"></i> This event has ended and no longer appears in listings. <a href="${L.city(e.city)}" style="color:var(--accent);margin-left:auto">See what's on now ↗</a></div>`:''}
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
        Also check out other <a href="${L.cat(e.city,e.cat)}" style="color:var(--link)">${esc(C.name)} in ${esc(e.cityName)}</a> and <a href="${L.city(e.city)}" style="color:var(--link)">events in ${esc(e.cityName)}</a>.</div>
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
      <div class="side-card"><h3>Explore more in ${esc(e.cityName)}</h3><div class="explore-list">${['concerts','music','festivals','crafts','comedy'].map(k=>`<a href="${L.cat(e.city,k)}"><i class="fa fa-external-link"></i>${catOf(k).name} Events in ${esc(e.cityName)}</a>`).join('')}</div>
        <a class="btn btn-outline btn-block" href="${L.city(e.city)}" style="height:34px;font-weight:400;margin-top:10px">View all in ${esc(e.cityName)}</a></div>
      <div class="small-btns"><button class="btn btn-outline" id="curBtn"><i class="fa fa-list"></i> Add to Curated List</button><button class="btn btn-outline" id="repBtn"><i class="fa fa-flag-o"></i> Report event</button></div>
    </aside></div></div>`;
};
P.event.after=()=>{
  subnavAfter();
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
  <form class="loc-form" id="locForm"><input id="locQ" placeholder="Enter your city here"><select id="locCat"><option value="all">All Events</option>${AE.CATEGORIES.map(c=>`<option value="${c.slug}">${c.name}</option>`).join('')}</select><button>Explore</button></form></section>
  <div class="wrap"><div class="countries-grid">${Object.entries(AE.COUNTRIES).map(([k,v])=>`<div id="${encodeURIComponent(k)}"><h3>${k}</h3><ul>${v.map(c=>`<li><a href="${L.city(c.toLowerCase().replace(/\s+/g,'-'))}">${c}</a></li>`).join('')}<li><a href="#" data-more="${k}">View more ›</a></li></ul></div>`).join('')}</div></div>`;
P.locations.after=()=>{$('#locForm').onsubmit=e=>{e.preventDefault();const c=$('#locQ').value.trim().toLowerCase().replace(/\s+/g,'-');if(!c)return toast('Please enter a city','fa-info-circle');const cat=$('#locCat').value;location.href=cat==='all'?L.city(c):L.cat(c,cat)};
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
  <p>Listing, ticketing, and website integration are free on every standard event. Attendees cover a flat $1 ticket fee while you keep 100% of the price you set.</p>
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
const mkNav=(extra)=>`<header class="mk-nav"><div class="wrap"><a class="logo" href="${L.home}"><img src="assets/brand/allura-events-logo-light.png" alt="Allura Events"></a><nav>${extra}</nav></div></header>`;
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
const legal=(t,secs)=>hero(t,'Last updated: '+fmtLong(new Date()))+`<div class="wrap"><div class="prose">${secs.map(s=>`<h2>${s[0]}</h2><p>${s[1]}</p>`).join('')}</div></div>`;
P.terms=()=>legal('Terms of Service',[['1. Acceptance of terms','By accessing Allura Events you agree to these terms. If you do not agree, please do not use the service.'],['2. Accounts','You are responsible for keeping your account secure and for all activity under it.'],['3. Events & tickets','Organisers are responsible for the accuracy of their listings and for delivering their events. Ticket refunds follow the organiser\'s refund policy.'],['4. Fees','Listing is free for standard events. A flat platform fee applies to paid tickets and is shown before checkout.'],['5. Acceptable use','Do not post unlawful, misleading or harmful content, or attempt to disrupt the service.'],['6. Liability','The service is provided "as is". To the extent permitted by law we are not liable for indirect damages.'],['7. Changes','We may update these terms; continued use means you accept the updated terms.']]);
P.privacy=()=>legal('Privacy Policy',[['Information we collect','Account details you provide, events you interact with, and basic device and usage data.'],['How we use it','To personalise event recommendations, process tickets, send updates you opt into, and keep the service secure.'],['Sharing','When you buy a ticket, the organiser receives the details needed to deliver the event. We never sell your personal data.'],['Your choices','You can update your preferences, unsubscribe from emails, or request deletion of your account at any time.'],['Cookies','We use essential cookies to run the site and optional analytics cookies you can decline.'],['Contact','Questions about privacy? Reach us via the Contact page.']]);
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
window.AEUI = { $, $$, esc, fmtN, modal, closeModal, toast, store, qs, EXT, loadTradeshows, tsDetail, tsName, tsRow, tsLive, isLive,
  requireAuth, authModal, user, L, grid, card, cover, fmtDate, currentCity, cityOf, renderHeader };

/* ---------- boot ---------- */
function boot(){
  const page=document.body.dataset.page; const fn=P[page]||(window.AE_PAGES||{})[page];
  if(!['promote','ticketing'].includes(page)) renderHeader(); else $('#hdr')?.remove();
  const app=$('#app'); if(fn) app.innerHTML=fn();
  fn&&fn.after&&fn.after();
  renderFooter();
}
document.readyState==='loading'?document.addEventListener('DOMContentLoaded',boot):boot();
})();
