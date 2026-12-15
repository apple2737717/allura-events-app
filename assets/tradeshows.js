/* Allura Events — Trade Shows page (list, filters, organiser calendars, iCal subscribe) + the signed-in My calendar page.
   Data: data/tradeshows-first.json (the first pages, filter menus and counts) and the full list, which lives in a Web Worker
   (assets/ts-list.js, asked through AEUI.tsAsk). Both are written daily by tradeshow-scanner/scan.mjs */
(function(){
const PAGES = window.AE_PAGES = window.AE_PAGES || {};
const U = () => window.AEUI;
const MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const MONTH_FULL = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const DOW = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const SRC_COLORS = { eventseye:'#0a74bf', allevents:'#21c0e8', luma:'#8b5cf6', auma:'#00877a', tsnn:'#e2582a', tradegov:'#b31942', bvents:'#d9488b' };
const pd = s => new Date(s+'T00:00:00');
const PRO = () => window.AEPRO;
const isNewShow = e => e.firstSeen && (Date.now()-new Date(e.firstSeen+'T00:00:00'))<7*864e5;
const key = d => d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const titleCase = s => U().tsName(s);   // names written in capitals, as title case (app.js)

const PER = 24;   // trade shows per page
let PAGE = 1;      // which page of the results is showing; any filter change goes back to 1
let FIRST = null;  // data/tradeshows-first.json for the visitor's day: the list's numbers and first pages when no filter is set
let ALL = [];      // My calendar: the shows on it. A show's own page: that show
const F = { q:'', country:'', city:'', industry:'', source:'', month:'', when:'', from:'', to:'', calendar:'', dur:'', alert:'' };   // alert: a saved alert's id ("View matches" on alerts.html)
const theAlert = () => F.alert&&U().store.get('alerts',[]).find(a=>a.id===F.alert)||null;
let VIEW = 'grid';   // 'grid' | 'list' — remembered in this browser
/* date window for the "When" filter: presets stay relative to today (app.js); "custom" uses the From / To inputs */
const whenRange = () => F.when==='custom' ? (F.from||F.to?[F.from||'0000-01-01',F.to||'9999-12-31']:null) : U().dateWin(F.when);
const cityKey = c => U().fold(String(c||'').split(/[,(]/)[0]).replace(/[^\p{L}\p{N}]+/gu,' ').trim();   // the same as in ts-list.js

const dateLabel = e => U().tsDates(e);   // "10–12 Jan 2027" (app.js)
/* A long range is rarely every day. Listings that are really separate days (AllEvents' own date list, a group that
   meets twice a year) come from the scanner already placed on their next date, with every date in e.dates; the
   rest keep their range plus what the listing says about it ("Every Friday", "Open daily throughout"). */
const slotTime = x => { const m=x.match(/ (\d\d):(\d\d)/); if(!m) return ''; const h=+m[1]; return `${h%12||12}${m[2]!=='00'?':'+m[2]:''} ${h<12?'AM':'PM'}`; };
/* a date entry is one day ("2027-01-18 08:00") or a block of days from the show's website ("2027-02-12/2027-02-14") */
const slotEnd = x => x.split('/').pop().slice(0,10);
const slotLabel = (x, yr) => { const d=pd(x.slice(0,10)), t=slotTime(x), y=yr||d.getFullYear()!==new Date().getFullYear()?' '+d.getFullYear():'';
  if(x.includes('/')){ const b=pd(slotEnd(x));
    return d.getMonth()===b.getMonth()?`${d.getDate()}–${b.getDate()} ${MON[d.getMonth()]}${y}`:`${d.getDate()} ${MON[d.getMonth()]} – ${b.getDate()} ${MON[b.getMonth()]}${y}`; }
  return `${DOW[d.getDay()]} ${d.getDate()} ${MON[d.getMonth()]}${y}${t?', '+t:''}`; };
function scheduleNote(e, days){
  if(e.dates&&e.dates.length){
    const tk=todayKey(), up=e.dates.filter(x=>slotEnd(x)>=tk), past=e.dates.length-up.length;
    const more=Math.max((e.dateCount||e.dates.length)-past, up.length)-1, parts=[];
    if(up[0]&&slotTime(up[0])) parts.push(slotTime(up[0]));
    if(more>0&&more<=2&&up.length-1===more) parts.push('Also '+up.slice(1).map(x=>slotLabel(x)).join(', '));   // a short list: name them
    else if(more>0) parts.push(`+${more} more date${more>1?'s':''}`);
    else if(e.schedule) parts.push(e.schedule);
    return parts.join(' · ');
  }
  if(e.schedule) return e.schedule;
  return days>1?`${days} days`:'';
}
/* the upcoming dates of a separate-dates listing (dates already held are left out) */
const upDates = e => (e.dates||[]).filter(x=>slotEnd(x)>=todayKey());
const slotList = e => { const {esc}=U(), up=upDates(e), past=(e.dates||[]).length-up.length;
  const more=Math.max((e.dateCount||0)-past-up.length,0), yr=new Set(up.map(x=>x.slice(0,4))).size>1;   // years on every date when they differ
  return up.map(x=>esc(slotLabel(x,yr))).join(' · ')+(more>0?` · +${more} more`:''); };
const hasSlotList = e => upDates(e).length>1 || (upDates(e).length && (e.dateCount||0)>(e.dates||[]).length);
const place = e => [e.city, e.country].filter(Boolean).filter((v,i,a)=>a.indexOf(v)===i).join(', ');

/* categories: a listing has 1-3, the main one first (made by the scanner, lib/categories.mjs). "Other ..." is only a filter choice,
   never shown as a tag. Which shows a choice covers is worked out in assets/ts-list.js (inCat) */
const catTags=e=>(e.industries||'').split(', ').filter(x=>x&&!x.startsWith('Other '));
const tagsHtml=(e,n)=>{ const {esc}=U(), t=catTags(e).slice(0,n); return t.length?`<div class="ts-tags">${t.map(x=>`<button class="ts-tag" data-ind="${esc(x)}">${esc(x)}</button>`).join('')}</div>`:''; };
/* pick a category in the menu; one the menu does not list (an old label) gets its own line */
function setCatMenu(){ const s=document.getElementById('fInd'); if(!s) return;
  if(F.industry&&![...s.options].some(o=>o.value===F.industry)) s.insertAdjacentHTML('beforeend',`<option value="${U().esc(F.industry)}">${U().esc(F.industry)}</option>`);
  s.value=F.industry; }
const anyFilter = () => Object.values(F).some(Boolean);
/* what to ask of the list: filters, date window, page, how many results this plan shows, and the promoted shows to pin on top */
const asked = () => ({f:{...F,rule:theAlert()}, win:whenRange(), per:PER, page:PAGE, cap:PRO()?PRO().lim('list'):Infinity, boosted:(PRO()?PRO().boostedIds('tradeshows'):[]).map(b=>+b.id).filter(Boolean)});
/* the answer without the full list, when the first-page file already has it: no filters, and a page its rows reach */
function fromFirst(a){
  if(!FIRST||anyFilter()||a.boosted.length) return null;
  const last=Math.min(FIRST.count,a.cap), page=Math.min(a.page,Math.max(1,Math.ceil(last/PER)));
  if(Math.min(page*PER,last)+(last<FIRST.count?3:0)>FIRST.rows) return null;
  return window.TSList.list(FIRST.events,{...a,page,whole:FIRST});
}

/* one day or block of days of a show, for a calendar: every coming date of a listing held on separate dates, else its whole run */
const showDays = e => { const d=upDates(e); return d.length?d.map(x=>({start:x.slice(0,10),end:slotEnd(x),time:slotTime(x)})):[{start:e.start,end:e.end||e.start}]; };

/* ---------- a show as a calendar file ---------- */
function downloadIcs(e){
  const l=showDays(e), name=titleCase(e.name), more=(e.dateCount||0)-(e.dates||[]).length;
  U().icsFile((U().fold(name).replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,60)||'trade-show')+'.ics', l.map(x=>({...x, uid:'allura-ts-'+e.id+(l.length>1?'-'+x.start:''), title:name,
    where:[...new Set([e.venue,e.city,e.country].filter(Boolean))].join(', '), text:[x.time&&'Starts at '+x.time,e.description].filter(Boolean).join('\n'), url:e.website||U().tsShownSources(e)[0]?.url||new URL('event.html?id=ts-'+e.id,location.href).href})));
  U().toast(l.length>1?`The next ${l.length} dates are in the downloaded file${more>0?' (more are to come)':''}. Open it to save them to your calendar`:'Open the downloaded file to save it to your calendar','fa-calendar-check-o');
}

/* ---------- My calendar (personal, per signed-in user, stored in this browser) ---------- */
const CAL_DEF = () => ({ shows:[], items:[], prefs:{ shows:true, saved:true, mine:true, weekStart:1 } });
const calKey = () => 'mycal_'+((U().user()||{}).email||'guest').toLowerCase();
const getCal = () => { const c=U().store.get(calKey(),null)||CAL_DEF(); c.prefs={...CAL_DEF().prefs,...(c.prefs||{})}; c.shows||=[]; c.items||=[]; return c; };
const setCal = c => U().store.set(calKey(), c);
const inCal = id => !!U().user() && getCal().shows.includes(+id);
/* add/remove a trade show; asks the visitor to sign in first */
function toggleShow(id, after){
  U().requireAuth(()=>{
    const c=getCal(), n=+id, on=!c.shows.includes(n);
    c.shows = on ? [...c.shows, n] : c.shows.filter(x=>x!==n); if(!on&&c.seen) delete c.seen[n]; setCal(c);
    U().toast(on?'Added to My calendar':'Removed from My calendar', on?'fa-calendar-check-o':'fa-calendar-minus-o');
    after&&after();
  });
}
const addBtnHtml = (e, cls='') => { const on=inCal(e.id);
  return `<button class="btn btn-outline ts-cal ${on?'on':''} ${cls}" data-cal="${e.id}" title="${on?'Remove from':'Add to'} My calendar"><i class="fa ${on?'fa-check':'fa-calendar-plus-o'}"></i> ${on?'Added':'Add'}</button>`; };

/* ---------- rendering ---------- */
function badge(e){
  const s=e.start?pd(e.start):null;
  return `<div class="ts-date">${s?`<span>${MON[s.getMonth()]}</span><b>${e.precision==='month'?'TBA':s.getDate()}</b>`:'<b>?</b>'}</div>`;
}
function row(e, sponsored){
  const {esc}=U(); const cmpOn=PRO()&&PRO().compareIds().includes(e.id);
  return `<article class="ts-row ${sponsored?'is-spons':''}" data-id="${e.id}">${badge(e)}
    <a class="tr-img" href="event.html?id=ts-${e.id}" tabindex="-1" aria-hidden="true"${cardPic(e)}</a>
    <div class="ts-main"><h3>${sponsored?'<span class="ts-spons">Sponsored</span> ':''}${PRO()&&PRO().isPro()&&isNewShow(e)?'<span class="ts-new">New</span> ':''}<a class="ts-link" href="event.html?id=ts-${e.id}">${esc(titleCase(e.name))}</a>${e.status!=='scheduled'?` <span class="ts-flag">${esc(e.status)}</span>`:''}</h3>
      <div class="ts-meta"><span><i class="fa fa-calendar-o"></i> ${dateLabel(e)}</span>${place(e)?`<span><i class="fa fa-map-marker"></i> ${esc(place(e))}</span>`:''}${e.venue&&e.venue!=='Online'?`<span><i class="fa fa-building-o"></i> ${esc(e.venue)}</span>`:''}</div>
      ${tagsHtml(e,4)}
    </div>
    <div class="ts-side"><div class="ts-srcs">${U().tsShownSources(e).map(s=>`<span class="ts-src" style="--c:${SRC_COLORS[s.source]||'#888'}">${esc(s.label)}</span>`).join('')}</div>
      <span class="ts-btns"><button class="btn btn-outline ts-cal ${cmpOn?'on':''}" data-cmp="${e.id}" title="Compare"><i class="fa fa-exchange"></i></button>${addBtnHtml(e)}</span></div></article>`;
}
/* ---------- show pictures ---------- */
/* generated artwork for a show (palette by id, emoji by industry), shaped like the demo events U().cover() draws */
const IND_EMO=[[/food|beverage|wine|drink|agri|hospitality/i,'🍽️'],[/medic|health|pharma|dental|bio/i,'🩺'],[/tech|software|electron|telecom|it\b|digital|ai\b/i,'💻'],
  [/auto|vehicle|transport|logistic|aero|aviation/i,'🚚'],[/build|construct|architect|real estate|home/i,'🏗️'],[/fashion|textile|apparel|beauty|cosmetic|jewel/i,'👗'],
  [/toy|game|hobb/i,'🧸'],[/art|antique|photo|design/i,'🎨'],[/energy|oil|gas|solar|environment/i,'⚡'],[/travel|tourism/i,'✈️'],[/book|publish|educat/i,'📚'],
  [/sport|outdoor|fitness/i,'🏅'],[/pet|animal/i,'🐾'],[/machin|industr|manufactur|metal|plastic|packag/i,'⚙️']];
const CAT_EMO={'Food & Beverage':'🍽️','Hotels & Restaurants':'🏨','Agriculture & Farming':'🚜','Home & Garden':'🪴','Construction & Architecture':'🏗️','Real Estate':'🏘️','Fashion & Textiles':'👗','Jewelry & Gems':'💎',
  'Beauty & Wellness':'💄','Health & Medical':'🩺','Pharma & Biotech':'🧬','Technology & AI':'💻','Electronics & Electrical':'🔌','Manufacturing & Engineering':'⚙️','Chemicals & Plastics':'🧪','Packaging & Printing':'📦',
  'Energy & Power':'⚡','Mining & Metals':'⛏️','Environment & Water':'♻️','Automotive':'🚗','Transport & Logistics':'🚚','Aerospace & Defense':'✈️','Security & Safety':'🛡️','Boating & Marine':'⛵','Travel & Tourism':'🧳',
  'Sports & Outdoors':'🏕️','Education & Careers':'🎓','Business & Finance':'💼','Marketing & Retail':'🛍️','Art & Antiques':'🏺','Crafts & Hobbies':'🧵','Toys & Pop Culture':'🧸','Family & Kids':'👶','Gifts & Stationery':'🎁',
  'Weddings':'💍','Pets & Animals':'🐾','Entertainment & Media':'🎬','Science & Research':'🔬','Government & Community':'🏛️','General Trade Fairs':'🏬',
  'Concerts & Music':'🎤','Sports':'🏟️','Parties & Nightlife':'🪩','Comedy':'😂','Theater & Dance':'🎭','Holiday Events':'🎄','Festivals & Fairs':'🎉','Food & Drink Events':'🍷','Art & Film':'🎨','Classes & Workshops':'🖌️',
  'Networking & Meetups':'🤝','Tech & AI Events':'🤖','Wellness & Fitness':'🧘','Dancing':'💃','Dating & Singles':'💘','Games & Trivia':'🎲','Family Events':'🧒','Community & Faith':'🕊️','Tours & Outings':'🗺️','Talks & Learning':'💬','Other Events':'🎟️'};
function tsArt(title, topic, id, image){
  const P=(window.AE&&window.AE.PALETTES)||[['#2a1a10','#f2884b','#fff']];
  return {title, pal:P[id%P.length], emo:CAT_EMO[String(topic||'').split(', ')[0]]||(IND_EMO.find(([re])=>re.test(topic||''))||[0,'🏢'])[1], image:image||null};
}
/* A show's picture lies over its artwork; one that isn't there any more is taken away and the artwork shows (picAt in app.js) */
const PIC = { grid:'(max-width:680px) 92vw, 320px', list:'120px', like:'(max-width:680px) 46vw, 210px' };   // how wide each kind is shown
const tsImgTag = (src, sizes) => `<img class="ts-cov-img" ${U().picSrc(src,sizes)} alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" ${U().PIC_GONE}>`;
const tsBannerUrl = src => U().picAt(src, innerWidth<=680?800:1200, true);
const tsBannerTag = src => `<img class="ts-cov-img" src="${U().esc(tsBannerUrl(src))}" alt="" fetchpriority="high" decoding="async" referrerpolicy="no-referrer" ${U().PIC_GONE}>`;
const over = (a, img, big) => U().cover({...a,image:null},big).replace(/<\/div>\s*$/, ()=>img+'</div>');
const tsCoverHtml = (a, sizes) => over(a, a.image?tsImgTag(a.image,sizes):'');
const tsBannerHtml = a => over(a, a.image?tsBannerTag(a.image):'', true);
/* a card's picture: drawn straight away when the show's image is already known (the first-page file carries them),
   otherwise artwork now and the image from data/tradeshows/img/ when the card nears the screen */
const cardPic = e => { const a=tsArt(titleCase(e.name),e.industries||e.name,e.id,e.image); return e.image ? '>'+tsCoverHtml(a,PIC[VIEW]) : ` data-img="${e.id}">`+U().cover(a); };
/* list cards: artwork first, then the real picture from data/tradeshows/img/ once the card scrolls near the screen */
let imgObs=null;
function loadCardImages(root){
  const fill=el=>{ U().tsImg(+el.dataset.img).then(src=>{ if(src&&el.isConnected&&!el.querySelector('.ts-cov-img')) el.querySelector('.cover').insertAdjacentHTML('beforeend',tsImgTag(src,PIC[VIEW])); }); };
  const els=root.querySelectorAll('[data-img]');
  if(!('IntersectionObserver' in window)) return els.forEach(fill);
  imgObs ||= new IntersectionObserver(es=>es.forEach(x=>{ if(x.isIntersecting){ imgObs.unobserve(x.target); fill(x.target); } }),{rootMargin:'400px 0px'});
  els.forEach(el=>imgObs.observe(el));
}

/* grid card: picture, date block + sources, title, where/when, a few industry tags, actions pinned to the bottom */
function card(e, sponsored){
  const {esc}=U(); const cmpOn=PRO()&&PRO().compareIds().includes(e.id);
  const s=e.start?pd(e.start):null, en=e.end?pd(e.end):s;
  const day=!s?'?':e.precision==='month'?'TBA':s.getDate();
  const sub=!s?'':e.precision==='month'?MON[s.getMonth()]:`${MON[s.getMonth()]} · ${DOW[s.getDay()]}`;
  const days=s&&en&&e.precision!=='month'?Math.round((en-s)/864e5)+1:0;
  return `<article class="ts-card ${sponsored?'is-spons':''}" data-id="${e.id}">
    <a class="tc-img" href="event.html?id=ts-${e.id}" tabindex="-1" aria-hidden="true"${cardPic(e)}</a>
    <div class="tc-top"><div class="tc-date"><b>${day}</b><span>${sub}</span></div>
      <div class="tc-srcs">${(srcs=>srcs.slice(0,2).map(x=>`<span class="ts-src" style="--c:${SRC_COLORS[x.source]||'#888'}">${esc(x.label)}</span>`).join('')+(srcs.length>2?`<span class="tc-more">+${srcs.length-2}</span>`:''))(U().tsShownSources(e))}</div></div>
    <h3>${sponsored?'<span class="ts-spons">Sponsored</span> ':''}${PRO()&&PRO().isPro()&&isNewShow(e)?'<span class="ts-new">New</span> ':''}<a class="ts-link" href="event.html?id=ts-${e.id}">${esc(titleCase(e.name))}</a>${e.status!=='scheduled'?` <span class="ts-flag">${esc(e.status)}</span>`:''}</h3>
    <div class="tc-meta"><div><i class="fa fa-calendar-o"></i><span>${dateLabel(e)}${(n=>!n?'':e.schedule||(e.dates&&e.dates.length)?`<em class="ts-sched">${U().esc(n)}</em>`:` <em>· ${U().esc(n)}</em>`)(scheduleNote(e,days))}</span></div>
      ${place(e)?`<div><i class="fa fa-map-marker"></i><span>${esc(place(e))}</span></div>`:''}
      ${e.venue&&e.venue!=='Online'&&e.venue!==e.city?`<div><i class="fa fa-building-o"></i><span>${esc(e.venue)}</span></div>`:''}</div>
    ${tagsHtml(e,3)}
    <div class="tc-foot"><button class="btn btn-outline ts-cal ${cmpOn?'on':''}" data-cmp="${e.id}" title="Compare"><i class="fa fa-exchange"></i></button>${addBtnHtml(e)}</div></article>`;
}
/* one page of results as HTML. r: the answer list() in ts-list.js gives */
const PICS = new Map();   // pictures that came with the first-page file, by show
const decode = x => { const e=U().tsDecode(x); if(!e.image&&PICS.has(e.id)) e.image=PICS.get(e.id); return e; };
function renderList(r){
  if(!r.total) return `<div class="empty"><i class="fa fa-search"></i>No trade shows match these filters.</div>`;
  const one=(x,sp)=>VIEW==='grid'?card(decode(x),sp):row(decode(x),sp), wrap=h=>VIEW==='grid'?`<div class="ts-grid">${h}</div>`:h;
  const many=(n,txt='')=>`<small>${n.toLocaleString()} show${n===1?'':'s'}${txt}</small>`;
  let html='', cur='', buf='';
  if(r.boosted.length) html+=`<div class="ts-spons-wrap">${wrap(r.boosted.map(x=>one(x,true)).join(''))}</div>`;
  for(const {x,g} of r.rows){
    if(g!==cur){ html+=buf?wrap(buf):''; buf=''; cur=g;
      const [y,m]=g.split('-');
      html+=g==='running' ? (whenRange()?`<h2 class="ts-month">Already running${many(r.running,' that started earlier and '+(r.running===1?'is':'are')+' still on')}</h2>`:`<h2 class="ts-month">Happening now${many(r.running,' already under way')}</h2>`)
        : `<h2 class="ts-month">${g==='tba'?'Date to be announced':MONTH_FULL[+m-1]+' '+y}${many(r.months[g]||0)}</h2>`; }
    buf+=one(x);
  }
  html+=buf?wrap(buf):'';
  const {page,pages,avail,total}=r; let pager='';
  if(pages>1){
    const nums=[...new Set([1,page-1,page,page+1,pages].filter(n=>n>=1&&n<=pages))].sort((a,b)=>a-b);
    let ph='', last=0;
    for(const n of nums){ if(n-last>1) ph+='<span class="ts-pg-gap">…</span>'; ph+=`<button type="button" class="ts-pg-n${n===page?' on':''}" data-pg="${n}" aria-label="Page ${n}"${n===page?' aria-current="page"':''}>${n}</button>`; last=n; }
    pager=`<nav class="ts-pager" aria-label="Trade show pages">
      <button type="button" class="ts-pg-btn" data-pg="${page-1}"${page===1?' disabled':''}><i class="fa fa-angle-left"></i> Prev</button>
      <div class="ts-pg-nums">${ph}</div>
      <button type="button" class="ts-pg-btn" data-pg="${page+1}"${page===pages?' disabled':''}>Next <i class="fa fa-angle-right"></i></button>
      <div class="ts-pg-info">Page ${page} of ${pages.toLocaleString()} · showing ${((page-1)*PER+1).toLocaleString()}–${Math.min(page*PER,avail).toLocaleString()}</div></nav>`;
  }
  if(total>avail && page===pages) html+=`<div class="ts-lock"><div class="ts-lock-fade" inert>${wrap(r.locked.map(x=>one(x)).join(''))}</div>
      <div class="ts-lock-cta"><div class="pw-badge">events<b>Pro</b></div><h3>${(total-avail).toLocaleString()} more trade shows match</h3><p>Free accounts see the first ${avail} results. Unlock every show, the full-year calendar, alerts and compare.</p><button class="btn btn-primary btn-lg" data-upgrade="list">Unlock all with eventsPro ↗</button></div></div>`;
  return html+pager;
}
/* draw the page the filters ask for. Without filters it comes straight from the first-page file; otherwise the worker answers,
   one question at a time: while one is out, further changes (typing, a second filter) only ask for the latest */
let asking=false, again=false, turn=0, slow;
async function draw(){
  const {$}=U(), mine=++turn; bar();
  const a=asked(); let r=fromFirst(a);
  if(!r){
    clearTimeout(slow); slow=setTimeout(waiting,150);   // a quick answer needs no "loading"
    if(asking){ again=true; return; }
    asking=true;
    try{ r=await U().tsAsk('list',a); }catch(e){ console.warn(e); }
    clearTimeout(slow); asking=false;
    if(!$('#tsBody')) return;
    if(mine!==turn){ if(again){ again=false; return draw(); } return; }   // the filters have changed since; when they were cleared, the first page is already back
  }
  clearTimeout(slow); again=false;
  $('#tsBody').classList.remove('ts-busy');
  if(!r){ $('#tsCount').textContent=''; $('#tsBody').innerHTML=U().tsFailed(); return; }
  if(PAGE!==r.page){ PAGE=r.page; bar(); }
  show(r);
}
/* the search bar around the list: "Clear filters" only when something is set, set menus stand out, and the address keeps the filters */
function bar(){
  const {$,$$}=U();
  $('#tsClear').style.visibility=anyFilter()?'':'hidden';
  $$('.ts-filters select').forEach(s=>s.classList.toggle('set',!!s.value));
  $$('#tsRange input').forEach(i=>i.classList.toggle('set',!!i.value));
  const al=theAlert(), chip=$('#tsAlert'); chip.hidden=!al; if(al) chip.firstElementChild.textContent=`Alert: ${al.name}`;
  const p=new URLSearchParams(); for(const k in F) if(F[k]) p.set(k,F[k]); if(PAGE>1) p.set('page',PAGE);
  history.replaceState(0,'','tradeshows.html'+(p.toString()?'?'+p:''));
}
function waiting(){ const {$}=U(); $('#tsCount').textContent=FIRST?`Looking through ${FIRST.count.toLocaleString()} trade shows & events…`:'Loading trade shows…'; if($('#tsBody .ts-card,#tsBody .ts-row')) $('#tsBody').classList.add('ts-busy'); }
function show(r){
  const {$,$$}=U(), body=$('#tsBody');
  // say what is being counted: local events are not trade shows
  const n=r.total, what=!r.local?'trade show'+(n===1?'':'s'):r.local===n?'local event'+(n===1?'':'s'):'trade shows & events';
  $('#tsCount').textContent=`${n.toLocaleString()} ${what}`;
  const paging=document.activeElement?.matches('.ts-pager button');
  U().keepFocus(body,()=>{ body.innerHTML=renderList(r); },'h2');
  if(paging){ const h=$('h2',body); if(h){ h.tabIndex=-1; h.focus({preventScroll:true}); } }   // a new page of results: on from its top
  loadCardImages(body);
  // pages: click Prev / Next / a number, then jump back to the top of the list
  $$('.ts-pager [data-pg]').forEach(b=>b.onclick=()=>{ PAGE=+b.dataset.pg; draw(); scrollTo({top:Math.max(0,body.getBoundingClientRect().top+scrollY-110),behavior:'smooth'}); });
  $$('[data-cal]',body).forEach(b=>b.onclick=ev=>{ev.stopPropagation();toggleShow(b.dataset.cal,draw)});
  $$('[data-ind]',body).forEach(b=>b.onclick=ev=>{ev.stopPropagation();F.industry=b.dataset.ind;setCatMenu();PAGE=1;draw()});
  // a show opens its own page (event.html?id=ts-<id>); the title is a real link for new-tab clicks and search engines
  $$('.ts-row,.ts-card',body).forEach(r=>r.onclick=ev=>{ if(ev.target.closest('a,button')) return; const u='event.html?id=ts-'+r.dataset.id; ev.ctrlKey||ev.metaKey?open(u,'_blank'):location.href=u; });
}

/* where a show is. Online ones have no place on a map. The map is looked up by venue and address: the coordinates in the listings are
   often just the middle of the city (over 3,000 shows), and OpenStreetMap's search misses many venues Google Maps knows by name */
const isOnline = e => e.venue==='Online'||e.city==='Online';
const streetOf = e => e.address&&!isOnline(e)&&U().fold(e.address)!==U().fold(e.country)?e.address:'';   // some listings give only the country as address
const mapOf = e => { const at=isOnline(e)?[]:[e.venue,streetOf(e)||place(e)].filter(Boolean); return at.length?U().mapLink(...at):''; };

async function openShow(e){
  if(!e) return;
  const {esc,modal,tsDetail}=U();
  if(PRO() && !PRO().canView(e.id)) return PRO().paywall('views');
  if(!e._det){ Object.assign(e, await tsDetail(e.id)); e._det=1; }
  // show details: key facts, readable description (clamped with "Read more"), actions, then a quiet "listed on" footer
  const inds=catTags(e);
  const m=modal(`<div class="modal-h ts-det-h">${esc(titleCase(e.name))}</div><div class="modal-b ts-det">
    <div class="ts-det-facts">
      <div class="ev-row"><i class="fa fa-calendar-o"></i><div>${dateLabel(e)}${e.cycle?`<div class="sub">Held ${esc(e.cycle)}</div>`:''}</div></div>
      ${place(e)?`<div class="ev-row"><i class="fa fa-map-marker"></i><div>${e.venue&&!isOnline(e)?`${esc(e.venue)}<div class="sub">${esc(streetOf(e)||place(e))}</div>`:esc(streetOf(e)||place(e))}</div></div>`:''}
      ${e.organizer?`<div class="ev-row"><i class="fa fa-user-o"></i><div><span class="ts-det-k">Organiser</span> ${esc(e.organizer)}</div></div>`:''}
    </div>
    ${inds.length?`<div class="ts-tags ts-det-tags">${inds.map(x=>`<button type="button" class="ts-tag" data-indf="${esc(x)}">${esc(x)}</button>`).join('')}</div>`:''}
    ${e.description?`<div class="ts-det-desc${e.description.length>420?' clamp':''}"><p>${esc(e.description)}</p></div>${e.description.length>420?'<button type="button" class="ts-det-more">Read more</button>':''}`:''}
    <div class="ts-det-acts">
      ${e.website?`<a class="btn btn-primary" href="${esc(e.website)}" target="_blank" rel="noopener noreferrer"><i class="fa fa-globe"></i> Official website</a>`:''}
      ${addBtnHtml(e)}
      <button class="btn btn-outline ${PRO()&&PRO().compareIds().includes(e.id)?'on':''}" data-cmp="${e.id}"><i class="fa fa-exchange"></i> Compare</button>
      ${mapOf(e)?`<a class="btn btn-outline" href="${esc(mapOf(e))}" target="_blank" rel="noopener noreferrer"><i class="fa fa-map-o"></i> Map</a>`:''}
      <button class="btn btn-outline" data-boost="${e.id}" data-boost-kind="tradeshow" data-boost-title="${esc(titleCase(e.name))}"><i class="fa fa-rocket"></i> Promote this show</button>
    </div>
    <div class="ts-det-meta">${(srcs=>srcs.length?`<div><span class="ts-det-k">Listed on</span> ${srcs.map(s=>`<a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.label)}</a>`).join(' · ')}</div>`:'')(U().tsShownSources(e))}
      ${e.firstSeen?`<div>First seen ${pd(e.firstSeen).toLocaleDateString()}${e.lastSeen?` · last confirmed ${pd(e.lastSeen).toLocaleDateString()}`:''}</div>`:''}</div>
    ${PRO()&&!PRO().isPro()?`<div class="meter-note"><i class="fa fa-diamond"></i> ${PRO().viewsLeft()} of ${PRO().lim('views')} free show details left this month · <a href="#" data-upgrade="views">Go unlimited with eventsPro</a></div>`:''}</div>`);
  const more=m.querySelector('.ts-det-more'); if(more) more.onclick=()=>{const d=m.querySelector('.ts-det-desc'), open=d.classList.toggle('clamp'); more.textContent=open?'Read more':'Show less'};
  m.querySelectorAll('[data-indf]').forEach(b=>b.onclick=()=>{location.href='tradeshows.html?industry='+encodeURIComponent(b.dataset.indf)});
  const bindAdd=()=>{const mb=m.querySelector('[data-cal]'); if(mb) mb.onclick=()=>toggleShow(e.id,()=>{ if(mb.isConnected){mb.outerHTML=addBtnHtml(e);bindAdd()} mcDraw(); });}; bindAdd();
}

function subscribeModal(){
  const {modal}=U();
  const feed=new URL('data/tradeshows.ics',location.href).href;
  const webcal=feed.replace(/^https?:/,'webcal:');
  const m=modal(`<div class="modal-h">Subscribe to the Trade Show Calendar</div><div class="modal-b">
    <p style="margin:0 0 14px;font-size:14px;line-height:1.55">Every dated trade show on this page, in one calendar feed. It updates automatically after each daily scan.</p>
    <div style="display:flex;flex-direction:column;gap:10px">
      <a class="sso" href="${webcal}"><i class="fa fa-apple"></i> Apple Calendar / Outlook (webcal)</a>
      <a class="sso" href="#" data-ext="1"><i class="fa fa-google" style="color:#ea4335"></i> Add to Google Calendar</a>
      <a class="sso" href="data/tradeshows.ics" download><i class="fa fa-download"></i> Download .ics file</a>
    </div>
    <div class="copy-row"><input readonly value="${feed}"><button id="cpFeed">Copy URL</button></div>
    <div class="fine">Google Calendar → Other calendars → “From URL” → paste the feed URL. Calendar apps need the site to be hosted at a public address to keep the subscription refreshed.</div></div>`);
  m.querySelector('#cpFeed').onclick=()=>U().copyText(feed,'Feed URL copied');
}

PAGES.tradeshows = () => `
  <section class="ts-hero"><div class="wrap"><div class="ts-hero-in"><div>
    <h1>Trade shows &amp; <em>expos</em>.</h1><p>Every upcoming trade show in one list and one calendar, gathered daily and de&#8209;duplicated.</p>
    </div>
    <div class="ts-hero-act"><button class="btn btn-primary btn-lg" id="tsSub"><i class="fa fa-calendar"></i> Subscribe to calendar</button></div></div></div></section>
  <div class="wrap">
    <div class="ts-bar">
      <div class="ts-search"><i class="fa fa-search"></i><input id="fQ" enterkeyhint="search" aria-label="Search trade shows" placeholder="Search shows, cities, categories, organisers…"></div>
      <div class="ts-tools"><a class="pill ts-mycal" href="calendar.html"><i class="fa fa-calendar"></i> My calendar</a></div>
      <div class="ts-filters">
      <select id="fCountry" aria-label="Country"><option value="">All countries</option></select>
      <select id="fCity" aria-label="City"><option value="">All cities</option></select>
      <select id="fInd" aria-label="Category"><option value="">All categories</option></select>
      <select id="fWhen" aria-label="When"><option value="">Any date</option><option value="today">Today</option><option value="tomorrow">Tomorrow</option><option value="weekend">This weekend</option><option value="week">Next 7 days</option><option value="30">Next 30 days</option><option value="custom">Pick dates…</option><optgroup label="Month" id="fWhenMonths"></optgroup></select>
      <span class="ts-range" id="tsRange" hidden><input type="date" id="fFrom" aria-label="From date"><span>to</span><input type="date" id="fTo" aria-label="To date"></span>
      <select id="fDur" aria-label="Duration"><option value="">Any length</option><option value="1">1 day</option><option value="2-3">2–3 days</option><option value="4-7">4–7 days</option><option value="8up">8+ days</option><option value="30up">30+ days</option><option value="60up">60+ days</option><option value="multi">Separate dates</option></select>
      <select id="fSrc" aria-label="Source"><option value="">All sources</option><option value="eventseye">EventsEye</option><option value="auma">AUMA</option><option value="tsnn">TSNN</option><option value="tradegov">Trade.gov</option><option value="bvents">bvents</option></select>
      </div>
    </div>
    <div class="ts-summary"><b id="tsCount" role="status"></b><button type="button" class="wo-chip" id="tsAlert" hidden><span></span> <i class="fa fa-times" aria-hidden="true"></i><span class="sr-only">Remove this filter</span></button><button class="link-btn" id="tsClear" style="margin:0">Clear filters</button>
      <div class="ts-view" role="group" aria-label="Layout"><button type="button" data-view="grid" title="Grid"><i class="fa fa-th-large"></i> Grid</button><button type="button" data-view="list" title="List"><i class="fa fa-list"></i> List</button></div></div>
    <div id="tsBody"><div class="empty"><i class="fa fa-spinner fa-spin"></i>Loading trade shows…</div></div>
  </div>`;

PAGES.tradeshows.after = async () => {
  const {$,$$,esc,qs}=U();
  if(qs.get('view')==='calendar') return location.replace('calendar.html');
  if(/^\d+$/.test(qs.get('id')||'')) return location.replace('event.html?id=ts-'+qs.get('id'));   // old tradeshows.html?id= links: straight to the show's page, without loading the full list
  for(const k in F) F[k]=qs.get(k)||'';
  if(F.from||F.to) F.when='custom';
  if(!theAlert()) F.alert='';   // deleted, or saved in another browser
  PAGE=Math.max(1,parseInt(qs.get('page'))||1);   // back from a show: the same page of results
  $('#tsAlert').onclick=()=>{ F.alert=''; PAGE=1; draw(); $('#fQ').focus(); };
  VIEW=U().store.get('tsView','grid')==='list'?'list':'grid';

  // the controls work from the start: a choice made before the list is in simply waits for it
  const bind=(id,k)=>{ const el=$(id); el.value=F[k]; el.oninput=()=>{ F[k]=el.value; PAGE=1; draw(); }; };
  bind('#fQ','q');bind('#fCountry','country');bind('#fCity','city');bind('#fInd','industry');bind('#fSrc','source');
  // a duration typed in the address that isn't a preset (?dur=60, ?dur=30-45) gets its own option, so the menu shows it
  const durRange=window.TSList.durRange;
  if(F.dur&&durRange(F.dur)&&![...$('#fDur').options].some(o=>o.value===F.dur)){ const [a,b]=durRange(F.dur);
    $('#fDur').insertAdjacentHTML('beforeend',`<option value="${esc(F.dur)}">${b===Infinity?a+'+ days':a===b?a+' day'+(a>1?'s':''):a+'–'+b+' days'}</option>`); }
  bind('#fDur','dur');
  // When: presets / a month / custom From–To
  const wSel=$('#fWhen'), rng=$('#tsRange'), fFrom=$('#fFrom'), fTo=$('#fTo');
  const syncWhen=()=>{ wSel.value=F.month?'m:'+F.month:F.when; if(wSel.value!==(F.month?'m:'+F.month:F.when)){F.month='';F.when='';wSel.value=''}
    rng.hidden=F.when!=='custom'; if(fFrom.value!==F.from) fFrom.value=F.from; if(fTo.value!==F.to) fTo.value=F.to; fTo.min=F.from||''; fFrom.max=F.to||''; };
  wSel.onchange=()=>{ const v=wSel.value; F.month=v.startsWith('m:')?v.slice(2):''; F.when=v.startsWith('m:')?'':v; if(F.when!=='custom'){F.from='';F.to=''}
    syncWhen(); PAGE=1; draw(); if(F.when==='custom') fFrom.focus(); };
  // a date being typed changes with every digit ("0002", "0020"; the 1 of 15), so it counts once the typing stops; one picked counts at once
  let typed=false, later;
  const setDates=()=>{ clearTimeout(later); if([fFrom,fTo].some(i=>i.value&&i.value<'1900')||(F.from===fFrom.value&&F.to===fTo.value)) return;
    F.from=fFrom.value; F.to=fTo.value; if(F.from&&F.to&&F.to<F.from) F.to=F.from; syncWhen(); PAGE=1; draw(); };
  [fFrom,fTo].forEach(i=>{ i.onkeydown=()=>{ typed=true; }; i.onpointerdown=()=>{ typed=false; }; i.onblur=setDates;
    i.onchange=()=>{ clearTimeout(later); if(typed) later=setTimeout(setDates,700); else setDates(); }; });
  // Grid / List
  const syncView=()=>$$('.ts-view [data-view]').forEach(b=>{b.classList.toggle('on',b.dataset.view===VIEW);b.setAttribute('aria-pressed',b.dataset.view===VIEW)});
  $$('.ts-view [data-view]').forEach(b=>b.onclick=()=>{VIEW=b.dataset.view;U().store.set('tsView',VIEW);syncView();draw()}); syncView();
  $('#tsClear').onclick=()=>{for(const k in F)F[k]='';['#fQ','#fCountry','#fCity','#fInd','#fSrc','#fDur'].forEach(s=>$(s).value='');syncWhen();PAGE=1;draw()};
  $('#tsSub').onclick=subscribeModal;

  // ?src=<listing url>: a "What's on" card. Its show is found in one small lookup file, so it opens without the whole list
  const src=qs.get('src');
  if(src){ const id=await U().tsFindBySrc(src); if(id) return location.replace('event.html?id=ts-'+id); U().toast('This event is no longer listed'); }
  /* the first cards, the filter menus and every number on screen come from one small file. The full list loads in the background
     as soon as someone starts using the page, so it's ready by the time they search, filter or page on. With a filter already in
     the address it loads right away. */
  const first=await U().tsFirst(), tk=key(new Date());
  // the file has its numbers for every day from yesterday to a week on; an older one leaves it all to the full list
  const day=first&&first.days&&first.days[Math.round((Date.parse(tk)-Date.parse(first.day))/864e5)];
  if(day) FIRST={count:day[0],running:day[1],local:day[2],months:{...Object.fromEntries(first.menus.mo),[tk.slice(0,7)]:day[3]},rows:first.rows,events:first.events.filter(x=>window.TSList.live(x,tk))};
  if(first) first.events.forEach(x=>x.im&&PICS.set(x.i,x.im));
  draw();

  // filter menus: every value with its number of shows, most first. Categories come in two groups, each starting with "all of them"
  const fillFilters=m=>{
    const opt=([k,n],name=k)=>`<option value="${esc(k)}">${esc(name)} (${n.toLocaleString()})</option>`, opts=(all,l)=>`<option value="">${all}</option>`+l.map(x=>opt(x)).join('');
    $('#fCountry').innerHTML=opts('All countries',m.co); $('#fCity').innerHTML=opts('All cities',m.ci);
    $('#fInd').innerHTML='<option value="">All categories</option>'+m.in.filter(g=>g[1]).map(([g,n,cats])=>
      `<optgroup label="${g==='Local events'?g:'Trade shows'}">${opt([g,n],'All '+g[0].toLowerCase()+g.slice(1))}${cats.map(x=>opt(x)).join('')}</optgroup>`).join('');
    // the city as the menu writes it ("sao paulo" in an old link is São Paulo); one the menu doesn't list gets its own line
    const ck=cityKey(F.city), same=F.city&&[...$('#fCity').options].find(o=>o.value&&cityKey(o.value)===ck);
    if(same) F.city=same.value; else if(F.city) $('#fCity').insertAdjacentHTML('beforeend',`<option value="${esc(F.city)}">${esc(F.city)}</option>`);
    const thisMonth=tk.slice(0,7);
    $('#fWhenMonths').innerHTML=m.mo.map(([k])=>k).filter(k=>k>=thisMonth).map(k=>{const [y,n]=k.split('-');return `<option value="m:${k}">${MONTH_FULL[+n-1]} ${y}</option>`}).join('');
    $('#fCity').value=F.city; $('#fCountry').value=F.country; setCatMenu();
    const was=JSON.stringify(F); syncWhen(); if(JSON.stringify(F)!==was) draw(); else bar();   // a stale ?month= in the address is dropped
  };
  // let the first cards paint before ~700 menu options are built (the timeout covers a background tab, where frames don't run)
  await new Promise(r=>{ const t=setTimeout(r,300); requestAnimationFrame(()=>setTimeout(()=>{ clearTimeout(t); r(); },0)); });
  const menus=first&&first.menus||await U().tsAsk('menus').catch(()=>null); if(menus) fillFilters(menus);

  document.addEventListener('ae:boosts',draw);
  document.addEventListener('ae:tradeshows',()=>{ if(!fromFirst(asked())) draw(); });   // a newer list has replaced the one saved in this browser
  // the first sign of someone here gets the full list ready
  const signs=['pointermove','pointerdown','touchstart','keydown','scroll'];
  const start=async()=>{ signs.forEach(t=>removeEventListener(t,start,true));
    try{ await U().tsAsk('open'); if(!first||!first.menus||first.today===tk) return;
      // the menus' numbers are from the day of the scan: on any other day count again, but never under an open menu
      const m=await U().tsAsk('menus'), at=document.activeElement, fill=()=>fillFilters(m);
      at&&at.matches('.ts-filters select')?at.addEventListener('blur',fill,{once:true}):fill();
    }catch(e){} };   // it's asked for again when it's needed, and the page says so if it fails then
  if(!navigator.connection?.saveData) signs.forEach(t=>addEventListener(t,start,{capture:true,passive:true}));
};
/* =====================================================================
   A trade show's own page — event.html?id=ts-<id> (app.js routes it here).
   Loads only the show's bucket file (data/tradeshows/d-XX.json, ~250 KB),
   never the full 28 MB list.
   ===================================================================== */
const tsId = () => +(U().qs.get('id')||'').replace(/^ts-/,'');
/* while its data loads the page already has its full height and the banner's place, so nothing jumps when the show appears */
PAGES.tsevent = () => `<div class="wrap ts-page" id="tsPage"><div class="ts-load"><div class="ev-banner"></div><p role="status"><i class="fa fa-spinner fa-spin" aria-hidden="true"></i> Loading trade show…</p></div></div>`;
const gone = (icon, title, text, btn) => `<div class="empty gone"><i class="fa ${icon}" aria-hidden="true"></i><h1>${title}</h1>${text?`<p>${text}</p>`:''}${btn}</div>`;
PAGES.tsevent.after = async () => {
  const {$,esc}=U(); const id=tsId();
  let e=null, offline=false; try{ e=await U().tsOne(id); }catch(err){ offline=true; }
  if(offline){ $('#tsPage').innerHTML=gone('fa-exclamation-circle','This trade show didn’t load','Check your connection and try again.','<button type="button" class="btn btn-primary" id="tsAgain">Try again</button>'); $('#tsAgain').onclick=()=>location.reload(); return; }
  if(!e){ document.title='Trade show not found | Allura Events';
    document.head.querySelector('meta[name="robots"]')?.setAttribute('content','noindex, follow');
    $('#tsPage').innerHTML=gone('fa-calendar-times-o','This trade show isn’t listed any more','It has ended, or the link is incomplete.','<a class="btn btn-primary" href="tradeshows.html">Browse upcoming trade shows</a>'); return; }
  ALL=[e];   // so My calendar helpers see it
  const online=isOnline(e), over=!U().tsLive(e);
  const name=titleCase(e.name), pl=online?'Online':place(e), at=online?' online':pl?' in '+pl:'', street=streetOf(e), inds=catTags(e), kind=e.local?'event':'trade show';
  const s=e.start?pd(e.start):null, en=e.end?pd(e.end):s;
  const days=s&&en&&e.precision!=='month'?Math.round((en-s)/864e5)+1:0;
  const t0=new Date(); t0.setHours(0,0,0,0);
  const until=s&&e.precision!=='month'?Math.round((s-t0)/864e5):null;
  const when=over?'Ended':until==null?'':until>1?`Starts in ${until} days`:until===1?'Starts tomorrow':until===0?'Starts today':en>=t0?'On now':'';
  const locked=!!(PRO()&&!PRO().canView(e.id));   // same free-views meter as the details pop-up
  const srcs=U().tsShownSources(e);
  const mapUrl=mapOf(e);
  const cityQ=(e.city||'').split(/[,(]/)[0].trim();

  /* page title + search tags, now that the show is known */
  const yr=e.start&&!/\b20\d\d\b/.test(name)?e.start.slice(0,4)+' ':'';   // no second year when the name already has one
  const t1=`${name} ${yr}| Allura Events`;
  document.title=t1.length<=65?t1:`${name} | Allura Events`;
  const desc=`${name}${e.start?' — '+dateLabel(e):''}${at}${e.venue&&!online?' at '+e.venue:''}. ${inds.length?inds.slice(0,3).map(x=>e.local?x.replace(/ Events$/,''):x).join(', ')+` ${kind}. `:''}Dates, venue and organiser on Allura Events.`.replace(/\s+/g,' ').replace(/^(.{0,157})\s.*$/,(m,a)=>m.length>158?a+'…':m);
  const setMeta=(a,k,v)=>{let m=document.head.querySelector(`meta[${a}="${k}"]`);if(!m){m=document.createElement('meta');m.setAttribute(a,k);document.head.appendChild(m)}m.setAttribute('content',v)};
  setMeta('name','description',desc); setMeta('property','og:description',desc); setMeta('name','twitter:description',desc);
  setMeta('property','og:title',document.title); setMeta('name','twitter:title',document.title);
  const url=document.querySelector('link[rel=canonical]')?.href||location.href, addLd=o=>{ const s=document.createElement('script'); s.type='application/ld+json'; s.textContent=JSON.stringify({'@context':'https://schema.org',...o}); document.head.appendChild(s); };
  addLd({'@type':'BreadcrumbList',itemListElement:[['Home',new URL('.',url).href],['Trade shows',new URL('tradeshows.html',url).href],[name,url]].map(([n,item],i)=>({'@type':'ListItem',position:i+1,name:n,item}))});
  // no Event data while only the month is known: it has to name a day
  if(e.start&&e.precision==='day') addLd({'@type':'Event',name,startDate:e.start,...(e.end&&{endDate:e.end}),
      eventStatus:'https://schema.org/Event'+(e.status==='cancelled'?'Cancelled':e.status==='postponed'?'Postponed':'Scheduled'),
      eventAttendanceMode:'https://schema.org/'+(online?'Online':'Offline')+'EventAttendanceMode',url,...(e.image&&{image:[e.image]}),...(e.description&&{description:e.description.slice(0,500)}),
      location:online?{'@type':'VirtualLocation',url:e.website||url}:{'@type':'Place',name:e.venue||e.city||'TBA',address:{'@type':'PostalAddress',...(street&&{streetAddress:street}),...(e.city&&{addressLocality:e.city}),...(e.country&&{addressCountry:e.country})}},
      ...(e.organizer&&{organizer:{'@type':'Organization',name:e.organizer,...(e.website&&{url:e.website})}})});

  /* same look as the Spotlight / event page: banner (the show's image, else generated artwork), sticky bar, pill actions, side cards */
  const art=tsArt(name,e.industries||e.name,e.id,e.image), pal=art.pal, emo=art.emo;
  const imgBg=e.image?`url('${esc(tsBannerUrl(e.image)).replace(/'/g,'%27')}') center/cover`:'';   // the banner's own picture again: nothing extra to download
  const hostName=e.organizer||'';
  const tsWhere=online?'Online':e.venue?[e.venue,street||pl].filter(Boolean).join(', '):(street||pl||'To be announced');
  const sNote=scheduleNote(e,days), sLong=!!(e.dates&&e.dates.length||e.schedule);
  // no official website on file (most listings): the listing it came from, which carries tickets / registration
  const lst=!e.website&&!locked?srcs.find(x=>x.url):null;
  const faqs=[[`When is ${name}?`,(hasSlotList(e)?`It is held on separate days, not every day in between. Next: ${slotLabel(upDates(e)[0])}. Dates: ${slotList(e)}`:upDates(e).length?slotLabel(upDates(e)[0],true):dateLabel(e)+(sLong?`. ${sNote}`:days>1?` (${days} days)`:''))+'.'],[`Where is ${name} held?`,tsWhere+'.'],
    ...(e.organizer?[[`Who organises ${name}?`,e.organizer+'.']]:[]),...(e.cycle?[[`How often is it held?`,`${name} is held ${e.cycle}.`]]:[]),
    ...(inds.length?[[e.local?`What kind of event is it?`:`Which industries does it cover?`,inds.join(', ')+'.']]:[]),
    ...(over?[]:[[`How do I register or buy tickets?`,locked?'Registration and tickets are handled by the organiser. The website and ticket links are part of eventsPro once this month’s free show details are used.':e.website?'Registration and tickets are handled by the organiser — use the official website button on this page.':lst?`Tickets and registration are on the ${lst.label} listing — use the Tickets button on this page.`:`We don’t have a ticket link for this ${kind} yet. Ask ${e.organizer?'the organiser':e.venue&&!online?'the venue':'the organiser'} how to register.`]])];
  const site=locked?'':e.website?esc(e.website):lst?esc(lst.url):'';
  const siteLbl=e.website?'Website':`View on ${esc(lst?lst.label:'')}`;
  const aiQ=`Is the ${kind} "${name}" (${dateLabel(e)}${at.replace(' in ',', ').replace(' online',', online')}) worth attending${e.local?'':' or exhibiting at'}? Who is it for?`;
  const comments=U().store.get('comments_ts'+e.id,[]);
  const FACE=['#f4a261','#2a9d8f','#e76f51','#8ecae6','#b5838d','#ffb703'];   // placeholder avatars, same as the event page
  const faces=`<span class="faces">${[0,1,2].map(i=>`<i style="background:${FACE[(e.id+i)%6]}"></i>`).join('')}</span>`;
  $('#tsPage').innerHTML=`
  <div class="sticky-ev" id="stickyEv"><div class="wrap"><div class="th" style="background:${imgBg?imgBg+',':''}linear-gradient(135deg,${pal[0]},${pal[1]})"></div><div><b>${esc(name)}</b><span><i class="fa fa-calendar-o"></i> ${dateLabel(e)}${pl?' • '+esc(pl):''}</span></div>
    <div class="right"><span class="ts-stk-cal"></span><button class="star-btn" data-tsshare aria-label="Share ${kind}" style="position:static;box-shadow:none"><i class="fa fa-share-square-o"></i></button>${site?`<a class="btn btn-ticket" href="${site}" target="_blank" rel="noopener noreferrer">${e.website?'Official website':'Tickets'}</a>`:''}</div></div></div>
  <div class="ev-banner"><div class="blur" style="background:${imgBg?imgBg+',':''}linear-gradient(135deg,${pal[0]},${pal[1]})"></div><div class="main">${tsBannerHtml(art)}</div></div>
  <div class="ev-layout"><div>
    ${over?`<div class="ended-note"><i class="fa fa-calendar-times-o"></i> This ${kind} has ended. <a href="tradeshows.html" style="color:var(--accent);margin-left:auto">See what’s coming up ↗</a></div>`:''}
    <nav class="crumbs ts-crumbs" aria-label="Breadcrumb"><a href="tradeshows.html">Trade shows</a><span>›</span>${cityQ&&cityQ!=='Online'?`<a href="tradeshows.html?city=${encodeURIComponent(cityQ)}">${esc(cityQ)}</a><span>›</span>`:''}<span aria-current="page">${esc(name)}</span></nav>
    <div class="ts-pg-flags"><span class="ev-pickbadge">${emo} ${e.local?(inds[0]?esc(inds[0].replace(/ Events$/,''))+' event':'Event'):'Trade show'}${cityQ&&cityQ!=='Online'?' in '+esc(cityQ):cityQ==='Online'?' · online':''}</span>${PRO()&&PRO().isPro()&&isNewShow(e)?'<span class="ts-new">New</span>':''}${e.status!=='scheduled'?`<span class="ts-flag">${esc(e.status)}</span>`:''}${when?`<span class="ts-when">${when}</span>`:''}</div>
    <h1 class="ev-title">${esc(name)}</h1>
    ${hostName?`<div class="ev-host"><span class="hav" style="background:${pal[1]};color:#fff">${esc(hostName[0])}</span>${esc(hostName)}</div>`:''}
    <div class="ev-actions" id="tsActs"></div>
    <div class="ev-sec"><h2>Date &amp; Location</h2>
      <div class="ev-row"><i class="fa fa-calendar-o"></i><div>${dateLabel(e)}${sNote&&!sLong?` • ${esc(sNote)}`:''}${sLong&&sNote?`<div class="sub">${esc(sNote)}</div>`:''}${hasSlotList(e)?`<div class="sub ts-slots">Dates: ${slotList(e)}</div>`:''}${e.cycle?`<div class="sub">Held ${esc(e.cycle)}</div>`:''}</div></div>
      ${e.start&&e.precision==='day'?'<button class="link-btn" data-tsics>Add to Calendar <i class="fa fa-angle-down"></i></button>':''}
      <div class="ev-row"><i class="fa fa-map-marker"></i><div>${e.venue&&!online?`<div>${esc(e.venue)}</div><div class="sub">${esc(street||pl)}</div>`:`<div>${esc(street||pl||'Venue to be announced')}</div>`}</div></div>
      ${mapUrl?`<a class="link-btn" href="${esc(mapUrl)}" target="_blank" rel="noopener noreferrer">View on map <i class="fa fa-map-o"></i></a>`:''}</div>
    <div class="ev-sec"><h2>Event photos &amp; videos</h2><div class="photos">${[0,1,2].map(i=>`<div data-photo style="background:${i===0&&imgBg?imgBg+',':''}linear-gradient(${120+i*40}deg,${pal[i%2]},${pal[(i+1)%2]})"></div>`).join('')}</div>
      <p class="muted ts-ph-note">${e.image?'More photos and videos from the organiser will appear here.':'Placeholder — photos and videos from the organiser will appear here.'}</p></div>
    <div class="ev-sec"><h2>About the event</h2>
      ${locked?`<div class="meter-note"><i class="fa fa-diamond"></i> You've used your ${PRO().lim('views')} free show details this month. <a href="#" data-upgrade="views">Go unlimited with eventsPro</a> to read the full description and organiser links.</div>`
        :`<div class="about${(e.description||'').length>420?' clamp':''}" id="about"><b>${esc(name.toUpperCase())}</b><br>${e.description?esc(e.description).replace(/\n/g,'<br>'):`${e.local?inds[0]?`${esc(inds[0].replace(/ Events$/,''))} event`:'An event':`A trade show${inds[0]?` for ${esc(inds[0])}`:''}`}${esc(at)}${e.organizer?`, organised by ${esc(e.organizer)}`:''}.`}</div>
        ${(e.description||'').length>420?'<button class="link-btn" style="margin-left:0" id="readMore">Read more <i class="fa fa-angle-down"></i></button>':''}`}
      ${inds.length?`<div class="ts-tags ts-det-tags ts-pg-tags">${inds.map(x=>`<a class="ts-tag" href="tradeshows.html?industry=${encodeURIComponent(x)}">${esc(x)}</a>`).join('')}</div>`:''}
      <div class="interest-bar">${faces}<span>Interested in this show? <b>How about you?</b></span><span style="margin-left:auto;display:flex;gap:14px"><button data-tsyes><i class="fa fa-check"></i> Yes</button><button data-tsno><i class="fa fa-times"></i> No</button></span></div></div>
    <div class="ev-sec"><h2 style="display:flex;justify-content:space-between">What's your take on this show? <small style="font-size:12px;font-weight:400;color:var(--muted)" id="rCount"></small></h2>
      <div class="reacts" id="reacts"></div>
      <form class="comment-box" id="cForm"><span class="avatar"><i class="fa fa-user"></i></span><textarea id="cText" aria-label="Your comment" placeholder="Ask a question, share your thoughts, or start discussion..."></textarea><button class="btn btn-primary" style="height:32px;font-size:13px">Post Comment</button></form>
      <div class="comments" id="comments">${comments.map(cm=>`<div class="c"><span class="avatar">${esc(cm.n[0])}</span><div><b>${esc(cm.n)}</b><small>${esc(cm.t)}</small><p>${esc(cm.x)}</p></div></div>`).join('')}</div></div>
    <div class="ev-sec faq"><h2>Frequently Asked Questions</h2>${faqs.map(f=>`<details><summary>${esc(f[0])}</summary><p>${esc(f[1])}</p></details>`).join('')}</div>
    <div class="ts-det-meta">${srcs.length?`<div><span class="ts-det-k">Listed on</span> ${srcs.map(x=>`<a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${esc(x.label)}</a>`).join(' · ')}</div>`:''}
      ${e.firstSeen?`<div>First seen ${pd(e.firstSeen).toLocaleDateString()}${e.lastSeen?` · last confirmed ${pd(e.lastSeen).toLocaleDateString()}`:''}</div>`:''}</div>
    <section class="sec" id="tsLike" hidden><h2 class="sec-title">You may also like</h2><ul class="ev-grid" id="tsLikeGrid"></ul></section>
  </div>
  <aside>
    <div class="side-card"><div class="reserve-top">${over?'This '+kind+' has ended':'Reserve your spot'}<span class="icons"><span class="ts-side-cal"></span><button data-tsshare aria-label="Share ${kind}"><i class="fa fa-share-square-o"></i></button></span></div>
      ${site?`<a class="btn btn-ticket btn-block" href="${site}" target="_blank" rel="noopener noreferrer" style="height:40px">${e.website?'Tickets':`Tickets on ${esc(lst.label)}`}</a>`:''}
      <div class="ts-side-when"><i class="fa fa-calendar-o"></i><div><b>${dateLabel(e)}</b>${sLong&&sNote?`<span>${esc(sNote)}</span>`:when?`<span>${when}</span>`:''}</div></div>
      <div class="ts-side-when"><i class="fa fa-map-marker"></i><div><b>${esc(e.venue&&!online?e.venue:pl||'Venue TBA')}</b>${e.venue&&!online&&pl?`<span>${esc(pl)}</span>`:''}</div></div>
      ${over?'':`<div class="going">${faces}<a href="#" data-tsgoing>See who's going <i class="fa fa-long-arrow-right"></i></a></div>
      <b style="color:var(--head);font-size:14px">Are you going?</b><p class="muted" style="margin:6px 0 0">Join ${esc(e.local?'others':inds[0]?inds[0].toLowerCase()+' professionals':'visitors')}${cityQ&&cityQ!=='Online'?' in '+esc(cityQ):''} attending this ${e.local?'event':'show'}</p>`}
      <div class="ask-ai"><i class="fa fa-magic"></i> Ask AI if this show suits you</div>
      <div class="ai-row"><a href="https://chatgpt.com/?q=${encodeURIComponent(aiQ)}" target="_blank" rel="noopener noreferrer"><i class="fa fa-comments-o"></i> ChatGPT</a><a href="https://www.google.com/search?udm=50&q=${encodeURIComponent(aiQ)}" target="_blank" rel="noopener noreferrer"><i class="fa fa-google"></i> Google AI</a></div></div>
    <div class="side-card"><h3>Host Details</h3>${hostName?`<div class="host-mini"><span class="hav" style="background:${pal[0]};color:#fff">${esc(hostName[0])}</span>${esc(hostName)}</div>`:'<p class="muted" style="margin:6px 0 0">The organiser hasn’t been listed yet.</p>'}
      <div class="host-btns">${site?`<a class="btn btn-outline" href="${site}" target="_blank" rel="noopener noreferrer"><i class="fa fa-globe"></i> ${siteLbl}</a>`:''}<button class="btn btn-outline" data-boost="${e.id}" data-boost-kind="tradeshow" data-boost-title="${esc(name)}"><i class="fa fa-rocket"></i> Promote</button></div></div>
    ${cityQ&&cityQ!=='Online'?`<div class="side-card"><h3>More in ${esc(cityQ)}</h3>
      <a class="btn btn-outline btn-block" href="tradeshows.html?city=${encodeURIComponent(cityQ)}" style="height:34px;font-weight:400;margin-top:10px">Trade shows in ${esc(cityQ)} ↗</a>
      ${inds[0]?`<a class="btn btn-outline btn-block" href="tradeshows.html?industry=${encodeURIComponent(inds[0])}" style="height:34px;font-weight:400;margin-top:8px">More ${esc(inds[0])}${e.local?'':' shows'} ↗</a>`:''}</div>`:''}
    <div class="small-btns"><button class="btn btn-outline" data-cmp="${e.id}" id="tsCmpSide"><i class="fa fa-exchange"></i> Compare</button><button class="btn btn-outline" data-tsreport><i class="fa fa-flag-o"></i> Report event</button></div>
  </aside></div>`;

  const st=$('#stickyEv'); addEventListener('scroll',()=>st.classList.toggle('show',scrollY>520),{passive:true});
  const share=()=>{ const url=location.href;
    if(navigator.share) return navigator.share({title:name,url}).catch(()=>{});
    U().copyText(url,'Link copied'); };
  // sticky bar: round star-btn like the event page; side card: plain icon button like its "Reserve your spot" icons
  const star=side=>{const on=inCal(e.id);return `<button class="${side?'':'star-btn '}${on?'on':''}"${side?'':' style="position:static;box-shadow:none"'} data-cal="${e.id}" aria-label="${on?'Remove from':'Add to'} My calendar" title="${on?'Remove from':'Add to'} My calendar"><i class="fa fa-calendar-${on?'check':'plus'}-o"></i></button>`};
  const acts=()=>{ const cmpOn=PRO()&&PRO().compareIds().includes(e.id), on=inCal(e.id);
    $('#tsActs').innerHTML=`<button class="btn btn-outline ${on?'on':''}" data-cal="${e.id}"><i class="fa fa-${on?'check':'calendar-plus-o'}"></i> ${on?'In My calendar':'Add to My calendar'}</button>
      <button class="btn btn-outline" data-tsshare><i class="fa fa-share-square-o"></i> Share Event</button>
      ${e.start&&e.precision==='day'?'<button class="btn btn-outline" data-tsics><i class="fa fa-plus"></i> Add to Calendar</button>':''}
      <button class="btn btn-outline ${cmpOn?'on':''}" data-cmp="${e.id}"><i class="fa fa-exchange"></i> Compare</button>`;
    document.querySelectorAll('#tsPage .ts-stk-cal').forEach(x=>x.innerHTML=star(0)); document.querySelectorAll('#tsPage .ts-side-cal').forEach(x=>x.innerHTML=star(1));
    document.querySelectorAll('#tsPage [data-cal]').forEach(b=>b.onclick=()=>{ const p=b.parentElement; toggleShow(e.id,()=>{ acts(); if(!document.activeElement||document.activeElement===document.body) p.querySelector('[data-cal]')?.focus({preventScroll:true}); }); });
    document.querySelectorAll('#tsPage [data-tsics]').forEach(b=>b.onclick=()=>downloadIcs(e));
    document.querySelectorAll('#tsPage [data-tsshare]').forEach(b=>b.onclick=share);
  };
  acts(); document.addEventListener('ae:auth',acts);
  /* placeholders that mirror the event page: photo tiles, "who's going", interested yes/no, report */
  const {modal,closeModal,toast}=U();
  document.querySelectorAll('#tsPage [data-photo]').forEach(p=>p.onclick=()=>{const m=modal(`<div class="photo-view">${tsBannerHtml(art)}</div>`);m.querySelector('.modal').style.maxWidth='820px'});
  document.querySelector('#tsPage [data-tsgoing]').onclick=ev=>{ev.preventDefault();modal(`<div class="modal-h">Who's going</div><div class="modal-b"><p class="muted" style="margin:0">Placeholder — visitors who add ${esc(name)} to their calendar will appear here.</p></div>`)};
  document.querySelector('#tsPage [data-tsyes]').onclick=()=>{ if(inCal(e.id)) return toast('Already in My calendar','fa-calendar-check-o'); toggleShow(e.id,acts); };
  document.querySelector('#tsPage [data-tsno]').onclick=()=>toast('Got it — we\'ll show you fewer shows like this','fa-thumbs-o-down');
  document.querySelector('#tsPage [data-tsreport]').onclick=()=>{const m=modal(`<div class="modal-h">Report event</div><div class="modal-b">${['Spam or misleading','Event is cancelled','Wrong date or location','Inappropriate content'].map((r,i)=>`<label style="display:flex;gap:10px;padding:8px 0;font-size:14px;color:var(--head)"><input type="radio" name="rr" ${i?'':'checked'}>${r}</label>`).join('')}<div style="display:flex;gap:10px;margin-top:14px"><button class="btn btn-outline" style="flex:1" id="repC">Cancel</button><button class="btn btn-primary" style="flex:1" id="repS">Submit</button></div></div>`);
    m.querySelector('#repC').onclick=closeModal; m.querySelector('#repS').onclick=()=>{closeModal();toast('Thanks — our team will review this event')}};

  /* reactions + comments, kept in this browser like on the event page (keys reacts_ts<id> / comments_ts<id>) */
  const {store,requireAuth,user}=U(), rk='reacts_ts'+e.id, R=[['😍','Love it'],['👍','Like'],['🤔','Hmm'],['😨','Scared']];
  const drawR=()=>{const r=store.get(rk,{c:[0,0,0,0],mine:-1}), n=r.c.reduce((a,b)=>a+b,0);
    $('#reacts').innerHTML=R.map((x,i)=>`<button class="${r.mine===i?'on':''}" data-r="${i}" title="${x[1]}"><span>${x[0]}</span>${r.c[i]}</button>`).join('');
    $('#rCount').textContent=n+' Reaction'+(n===1?'':'s');
    document.querySelectorAll('#reacts [data-r]').forEach(b=>b.onclick=()=>requireAuth(()=>{const k=+b.dataset.r;if(r.mine>-1)r.c[r.mine]--; if(r.mine===k){r.mine=-1}else{r.mine=k;r.c[k]++} store.set(rk,r);U().keepFocus($('#reacts'),drawR)}))};
  drawR();
  $('#cForm').onsubmit=ev=>{ev.preventDefault();const x=$('#cText').value.trim();if(!x)return;requireAuth(()=>{const l=store.get('comments_ts'+e.id,[]);const cm={n:user().name,t:'Just now',x};l.unshift(cm);store.set('comments_ts'+e.id,l);
    $('#comments').insertAdjacentHTML('afterbegin',`<div class="c"><span class="avatar">${esc(cm.n[0])}</span><div><b>${esc(cm.n)}</b><small>${cm.t}</small><p>${esc(cm.x)}</p></div></div>`);$('#cText').value='';U().toast('Comment posted')})};

  /* "You may also like": other shows from the same small bucket file (already cached), same city or industry first — no extra big download */
  U().tsFile(e.id).then(b=>{
    const today=key(new Date()), ck=cityKey(e.city), ind=new Set(inds);
    const pool=Object.values(b).filter(x=>x.i&&x.i!==e.id&&x.s&&(x.e||x.s)>=today&&!x.x);
    const score=x=>(cityKey(x.ci)===ck?2:0)+((x.in||'').split(', ').filter(t=>ind.has(t)).length);
    const picks=pool.map(x=>[score(x),x]).filter(p=>p[0]>0).sort((a,b2)=>b2[0]-a[0]||(a[1].s<b2[1].s?-1:1)).slice(0,4).map(p=>p[1]);
    if(!picks.length) return;
    $('#tsLikeGrid').innerHTML=picks.map(x=>{const o=tsArt(titleCase(x.n),x.in||x.n,x.i,x.image);
      const d={start:x.s,end:x.e,precision:x.p==='m'?'month':'day'}, u='event.html?id=ts-'+x.i;
      return `<li class="ev-card"><a class="ev-thumb" href="${u}"><span class="sr-only">${esc(o.title)}</span>${tsCoverHtml(o,PIC.like)}<span class="ev-badge">${x.ev?'Event':'Trade show'}</span></a>
        <div class="ev-meta"><div class="ev-date"><i class="fa fa-calendar-o"></i> ${dateLabel(d)}</div><h3><a href="${u}">${esc(o.title)}</a></h3>
        <div class="ev-loc">${esc([x.v&&x.v!=='Online'?U().decodeEnt(x.v):'',[x.ci,x.co].filter(Boolean).join(', ')].filter(Boolean).join(' · '))}</div>
        ${x.in&&!/^Other /.test(x.in)?`<div class="ev-foot"><span>${esc(x.in.split(', ').slice(0,2).join(', '))}</span></div>`:''}</div></li>`}).join('');
    $('#tsLike').hidden=false;
  }).catch(()=>{});
  const rm=$('#readMore'); if(rm) rm.onclick=function(){const a=$('#about');a.classList.toggle('clamp');this.innerHTML=a.classList.contains('clamp')?'Read more <i class="fa fa-angle-down"></i>':'Read less <i class="fa fa-angle-up"></i>'};
};

/* =====================================================================
   My calendar — calendar.html. Personal: needs sign-in. Holds the trade shows
   the user added, the events they saved, and their own plans. Stored per
   account email in this browser (localStorage) — no server yet.
   ===================================================================== */
const MC_COLORS = ['#f2884b','#8b5cf6','#22c55e','#3b82f6','#ec4899','#eab308'];
let MC_M = new Date(); MC_M.setDate(1);
let MC_SEL = '', MC_VIEW = 'month', MC_FAIL = false;
const todayKey = () => key(new Date());

function mcEntries(c){
  const {store}=U(); const P=c.prefs, out=[], tba=[];
  if(P.shows) ALL.filter(e=>c.shows.includes(e.id)).forEach(e=>{
    const x={kind:'show',id:e.id,title:titleCase(e.name),color:P.showColor||MC_COLORS[0],sub:place(e),start:e.start,end:e.end||e.start};
    if(e.precision!=='day'||!e.start) return tba.push(x);
    // held on separate dates: each one the listing names gets its own place, also those already past
    const d=e.dates||[], more=Math.max((e.dateCount||0)-d.length,0);
    if(!d.length) return out.push(x);
    d.forEach((t,i)=>out.push({...x,uid:e.id+'-'+t.slice(0,10),start:t.slice(0,10),end:slotEnd(t),sub:[slotTime(t),x.sub,more&&i===d.length-1&&`+${more} more date${more>1?'s':''} to come`].filter(Boolean).join(' · ')})); });
  if(P.saved){ const s=store.get('saved',[]); (window.AE.EVENTS||[]).filter(e=>s.includes(e.id)).forEach(e=>{const d=key(new Date(e.date));
    out.push({kind:'saved',id:e.id,title:e.title,color:P.savedColor||MC_COLORS[1],sub:[e.time,e.venue].filter(Boolean).join(' · '),start:d,end:e.end?key(new Date(e.end)):d,href:'event.html?id='+e.id}); }); }
  if(P.mine) c.items.forEach(i=>out.push({kind:'mine',id:i.id,title:i.title,color:i.color||MC_COLORS[2],sub:[i.time,i.note].filter(Boolean).join(' · '),start:i.start,end:i.end||i.start}));
  out.sort((a,b)=>a.start<b.start?-1:a.start>b.start?1:0);
  return {out,tba};
}
const mcOn = (list,k) => list.filter(e=>e.start<=k && e.end>=k);
const KIND = {show:['Trade show','fa-building-o'], saved:['Saved event','fa-star'], mine:['My plan','fa-pencil']};

function mcEntryRow(e){
  const {esc}=U(); const s=pd(e.start), en=pd(e.end);
  const when = e.start===e.end ? `${DOW[s.getDay()]} ${s.getDate()} ${MON[s.getMonth()]}` : `${s.getDate()} ${MON[s.getMonth()]} – ${en.getDate()} ${MON[en.getMonth()]}`;
  return `<div class="mc-item" style="--c:${e.color}" data-kind="${e.kind}" data-id="${e.id}">
    <span class="mc-dot"></span><div class="mc-item-t"><b>${esc(e.title)}</b><small><i class="fa ${KIND[e.kind][1]}"></i> ${KIND[e.kind][0]} · ${when}${e.sub?' · '+esc(e.sub):''}</small></div>
    <span class="mc-item-a">${e.kind==='mine'?`<button class="mc-ic" data-edit="${e.id}" title="Edit plan" aria-label="Edit plan"><i class="fa fa-pencil"></i></button>`:e.href?`<a class="mc-ic" href="${e.href}" title="Open" aria-label="Open"><i class="fa fa-external-link"></i></a>`:`<button class="mc-ic" data-open="${e.id}" title="Details" aria-label="Details"><i class="fa fa-info"></i></button>`}
      <button class="mc-ic" data-rm="${e.kind}:${e.id}" title="Remove from calendar" aria-label="Remove from calendar"><i class="fa fa-times"></i></button></span></div>`;
}

function mcGrid(list, ws){
  const {esc}=U(); const y=MC_M.getFullYear(), m=MC_M.getMonth(), days=new Date(y,m+1,0).getDate();
  const lead=(new Date(y,m,1).getDay()-ws+7)%7, tk=todayKey();
  const dows=[...DOW.slice(ws),...DOW.slice(0,ws)];
  let cells=''; for(let i=0;i<lead;i++) cells+='<div class="cal-cell off"></div>';
  for(let d=1;d<=days;d++){ const k=`${y}-${String(m+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`, ev=mcOn(list,k);
    cells+=`<button type="button" class="cal-cell mc-cell ${k===tk?'today':''} ${ev.length?'has':''} ${k===MC_SEL?'sel':''}" data-day="${k}" aria-label="${d} ${MONTH_FULL[m]}, ${ev.length} item${ev.length===1?'':'s'}"><span class="cal-n">${d}</span>
      ${ev.slice(0,3).map(e=>`<span class="cal-pill" style="--c:${e.color}">${esc(e.title)}</span>`).join('')}${ev.length>3?`<span class="cal-more">+${ev.length-3} more</span>`:''}</button>`; }
  for(let i=(lead+days)%7;i&&i<7;i++) cells+='<div class="cal-cell off"></div>';   // finish the last week so no bare grid shows
  return `<div class="cal-grid">${dows.map(d=>`<div class="cal-dow">${d}</div>`).join('')}${cells}</div>`;
}
function mcAgenda(list){
  const tk=todayKey(), up=list.filter(e=>e.end>=tk);
  if(!up.length) return `<div class="mc-empty"><i class="fa fa-calendar-o"></i><p>Nothing coming up yet.</p></div>`;
  let html='',cur=''; up.forEach(e=>{const mk=e.start<tk?tk.slice(0,7):e.start.slice(0,7); if(mk!==cur){cur=mk;const [y,m]=mk.split('-');html+=`<h3 class="mc-agm">${MONTH_FULL[+m-1]} ${y}</h3>`} html+=mcEntryRow(e)});
  return `<div class="mc-agenda">${html}</div>`;
}

function mcPlanModal(item, day){
  const {modal,closeModal,esc,toast}=U(); const c=getCal(); const it=item||{title:'',start:day||MC_SEL||todayKey(),end:'',time:'',note:'',color:MC_COLORS[2]};
  const m=modal(`<div class="modal-h">${item?'Edit plan':'Add a plan'}</div><div class="modal-b"><form id="mcForm" class="mc-form">
    <div class="field"><label for="mcT">Title</label><input id="mcT" required maxlength="80" value="${esc(it.title)}" placeholder="e.g. Booth setup, client dinner, flight to Las Vegas"></div>
    <div class="mc-form-row"><div class="field"><label for="mcS">Date</label><input id="mcS" type="date" required value="${it.start}"></div>
      <div class="field"><label for="mcE">Until (optional)</label><input id="mcE" type="date" value="${it.end&&it.end!==it.start?it.end:''}"></div>
      <div class="field"><label for="mcTm">Time (optional)</label><input id="mcTm" type="time" value="${esc(it.time||'')}"></div></div>
    <div class="field"><label>Colour</label><div class="mc-swatches">${MC_COLORS.map(col=>`<label class="mc-sw" style="--c:${col}"><input type="radio" name="mcC" value="${col}" ${col===(it.color||MC_COLORS[2])?'checked':''}><span></span></label>`).join('')}</div></div>
    <div class="field"><label for="mcN">Note (optional)</label><input id="mcN" maxlength="120" value="${esc(it.note||'')}" placeholder="Hall B, stand 42"></div>
    <div class="mc-form-act">${item?'<button type="button" class="btn btn-outline" id="mcDel"><i class="fa fa-trash-o"></i> Delete</button>':''}<button class="btn btn-primary">${item?'Save changes':'Add to calendar'}</button></div></form></div>`);
  const f=m.querySelector('#mcForm');
  f.onsubmit=ev=>{ev.preventDefault(); const s=f.querySelector('#mcS').value; let e=f.querySelector('#mcE').value; if(!e||e<s) e=s;
    const data={id:item?item.id:'p'+Date.now().toString(36),title:f.querySelector('#mcT').value.trim(),start:s,end:e,time:f.querySelector('#mcTm').value,note:f.querySelector('#mcN').value.trim(),color:f.querySelector('[name=mcC]:checked').value};
    const cc=getCal(); cc.items=item?cc.items.map(x=>x.id===item.id?data:x):[...cc.items,data]; setCal(cc);
    MC_SEL=s; MC_M=pd(s); MC_M.setDate(1); closeModal(); toast(item?'Plan updated':'Plan added','fa-calendar-check-o'); mcDraw(); };
  const del=m.querySelector('#mcDel'); del&&(del.onclick=()=>{const cc=getCal(); cc.items=cc.items.filter(x=>x.id!==item.id); setCal(cc); closeModal(); toast('Plan deleted'); mcDraw()});
}

function mcExport(list){
  U().icsFile('my-allura-calendar.ics', list.map(e=>({uid:`allura-${e.kind}-${e.uid||e.id}`,start:e.start,end:e.end,title:e.title,text:e.sub})), 'My calendar (Allura Events)');
  U().toast('Calendar exported — open the file to import it into Google, Apple or Outlook');
}

function mcDraw(){
  const {$,$$,esc,user}=U(); const u=user(); const c=getCal(); const P=c.prefs;
  const {out,tba}=mcEntries(c); const y=MC_M.getFullYear(), m=MC_M.getMonth();
  const sv=U().store.get('saved',[]), n={show:c.shows.filter(id=>MC_FAIL||ALL.some(e=>e.id===id)).length, saved:(window.AE.EVENTS||[]).filter(e=>sv.includes(e.id)).length, mine:c.items.length};   // what there is to see: a show or event we no longer know has no date to put it on
  /* one toolbar instead of a sidebar: layer chips double as the legend; rarely-used settings live in the options menu */
  const cnt={shows:n.show,saved:n.saved,mine:n.mine};
  const layer=(k,lbl,col)=>`<label class="mc-chip ${P[k]?'':'off'}"><input type="checkbox" data-layer="${k}" ${P[k]?'checked':''}><span class="mc-dot ${col?'':'mc-rain'}"${col?` style="--c:${col}"`:''}></span>${lbl}${cnt[k]?` <small>${cnt[k]}</small>`:''}</label>`;
  const colRow=(lbl,colKey,def)=>`<label class="mc-opt-row"><span>${lbl} colour</span><input type="color" class="mc-col" data-colkey="${colKey}" value="${P[colKey]||def}" aria-label="${lbl} colour"></label>`;
  const optOpen=!!($('.mc-opt')&&$('.mc-opt').open);
  U().keepFocus($('#mcBody'),()=>{ $('#mcBody').innerHTML=`
    <div class="mc-top mc-top-s"><h1 class="mc-title">${esc((u.name||'').split(' ')[0]||'Your')}’s calendar</h1>
      <div class="mc-acts"><button class="btn btn-primary" id="mcAdd"><i class="fa fa-plus"></i> Add plan</button>
        <details class="mc-opt"${optOpen?' open':''}><summary aria-label="Calendar options" title="Calendar options"><i class="fa fa-sliders"></i></summary>
          <div class="mc-opt-menu">
            <div class="mc-opt-row"><span>Week starts on</span><div class="mc-seg"><button data-ws="1" class="${P.weekStart===1?'on':''}">Mon</button><button data-ws="0" class="${P.weekStart===0?'on':''}">Sun</button></div></div>
            ${colRow('Trade shows','showColor',MC_COLORS[0])}${colRow('Saved events','savedColor',MC_COLORS[1])}
            <button class="mc-opt-btn" id="mcExp" ${out.length?'':'disabled'}><i class="fa fa-download"></i> Export .ics</button>
          </div></details></div></div>
    ${MC_FAIL?`<div class="ended-note mc-fail" role="alert"><i class="fa fa-exclamation-circle" aria-hidden="true"></i> Your trade shows didn’t load. They are still saved. <button type="button" class="link-btn" data-reload>Try again</button></div>`:''}
    <div class="mc-main">
      <div class="cal-head"><button class="cal-nav" data-m="-1" aria-label="Previous month"><i class="fa fa-angle-left"></i></button><h2>${MONTH_FULL[m]} ${y}</h2><button class="cal-nav" data-m="1" aria-label="Next month"><i class="fa fa-angle-right"></i></button><button class="pill" id="mcToday">Today</button>
        <div class="mc-chips" role="group" aria-label="Show on calendar">${layer('shows','Trade shows',P.showColor||MC_COLORS[0])}${layer('saved','Saved events',P.savedColor||MC_COLORS[1])}${layer('mine','My plans')}</div>
        <div class="mc-seg mc-views"><button data-v="month" class="${MC_VIEW==='month'?'on':''}">Month</button><button data-v="agenda" class="${MC_VIEW==='agenda'?'on':''}">Agenda</button></div></div>
      ${tba.length?`<details class="cal-tba"><summary><i class="fa fa-clock-o"></i> ${tba.length} added show${tba.length===1?'':'s'} with dates still to be announced</summary><div>${tba.map(mcEntryRow).join('')}</div></details>`:''}
      ${MC_VIEW==='month'?mcGrid(out,P.weekStart):mcAgenda(out)}
      ${n.show+n.saved+n.mine||MC_FAIL?'':`<p class="mc-hint">Nothing on your calendar yet. <a href="tradeshows.html">Find trade shows to add <i class="fa fa-arrow-right" aria-hidden="true"></i></a></p>`}
      <div id="mcDay"></div>
    </div>`; },'#mcAdd');
  if(!mcDraw.bound){ mcDraw.bound=true; // close the options menu on outside click / Escape
    document.addEventListener('click',e=>{const o=document.querySelector('.mc-opt[open]');   // composedPath: a click inside the menu may have redrawn it already
      if(o&&!e.composedPath().some(el=>el.classList&&el.classList.contains('mc-opt'))) o.open=false});
    document.addEventListener('keydown',e=>{const o=e.key==='Escape'&&document.querySelector('.mc-opt[open]'); if(o){o.open=false;o.querySelector('summary').focus()}}); }
  const day=()=>{ if(!MC_SEL||MC_VIEW!=='month'){$('#mcDay').innerHTML='';return}
    const d=pd(MC_SEL), ev=mcOn(out,MC_SEL);
    $('#mcDay').innerHTML=`<div class="mc-dayp"><div class="mc-dayh"><h3>${DOW[d.getDay()]}, ${d.getDate()} ${MONTH_FULL[d.getMonth()]}</h3><button class="btn btn-outline" id="mcAddDay"><i class="fa fa-plus"></i> Add plan this day</button></div>
      ${ev.length?ev.map(mcEntryRow).join(''):'<p class="mc-muted">Nothing planned.</p>'}</div>`;
    $('#mcAddDay').onclick=()=>mcPlanModal(null,MC_SEL); bindItems($('#mcDay')); };
  const bindItems=root=>{
    $$('[data-rm]',root).forEach(b=>b.onclick=()=>{const [k,id]=b.dataset.rm.split(':'); const cc=getCal();
      if(k==='show'){ cc.shows=cc.shows.filter(x=>x!==+id); if(cc.seen) delete cc.seen[id]; } else if(k==='mine') cc.items=cc.items.filter(x=>x.id!==id); else U().store.set('saved',U().store.get('saved',[]).filter(x=>x!==id));
      setCal(cc); U().toast('Removed from your calendar'); mcDraw(); });
    $$('[data-edit]',root).forEach(b=>b.onclick=()=>mcPlanModal(getCal().items.find(x=>x.id===b.dataset.edit)));
    $$('[data-open]',root).forEach(b=>b.onclick=()=>openShow(ALL.find(e=>e.id==b.dataset.open)));
  };
  bindItems($('#mcBody'));
  $$('.cal-nav').forEach(b=>b.onclick=()=>{MC_M.setMonth(MC_M.getMonth()+ +b.dataset.m);MC_SEL='';mcDraw()});
  $('#mcToday').onclick=()=>{MC_M=new Date();MC_M.setDate(1);MC_SEL=todayKey();mcDraw()};
  $$('.mc-cell').forEach(b=>b.onclick=()=>{MC_SEL=b.dataset.day;$$('.mc-cell').forEach(x=>x.classList.toggle('sel',x===b));day();$('#mcDay').scrollIntoView({behavior:'smooth',block:'nearest'})});
  $$('[data-layer]').forEach(i=>i.onchange=()=>{const cc=getCal();cc.prefs[i.dataset.layer]=i.checked;setCal(cc);mcDraw()});
  $$('[data-colkey]').forEach(i=>i.onchange=()=>{const cc=getCal();cc.prefs[i.dataset.colkey]=i.value;setCal(cc);mcDraw()});
  $$('[data-ws]').forEach(b=>b.onclick=()=>{const cc=getCal();cc.prefs.weekStart=+b.dataset.ws;setCal(cc);mcDraw()});
  $$('[data-v]').forEach(b=>b.onclick=()=>{MC_VIEW=b.dataset.v;mcDraw()});
  $('#mcAdd').onclick=()=>mcPlanModal();
  $('#mcExp').onclick=()=>mcExport(out);
  day();
}

/* signed-out: show what the calendar looks like, locked behind sign-in */
function mcLocked(){
  const sample={3:['Packaging Expo','#f2884b'],4:['Packaging Expo','#f2884b'],9:['Client dinner','#22c55e'],14:['Jazz on the Pier','#8b5cf6'],18:['Medical Devices Expo','#f2884b'],19:['Medical Devices Expo','#f2884b'],24:['Booth setup','#3b82f6'],27:['Retail Tech Summit','#f2884b']};
  let cells=''; for(let i=0;i<2;i++) cells+='<div class="cal-cell off"></div>';
  for(let d=1;d<=30;d++) cells+=`<div class="cal-cell ${sample[d]?'has':''}"><span class="cal-n">${d}</span>${sample[d]?`<span class="cal-pill" style="--c:${sample[d][1]}">${sample[d][0]}</span>`:''}</div>`;
  return `<div class="mc-top"><div><div class="sec-label">My calendar</div><h1 class="mc-title">Your personal event calendar</h1>
      <p class="mc-lead">Keep the trade shows you’re going to, the events you’ve saved and your own plans in one calendar you can customise.</p></div></div>
    <div class="mc-lockwrap"><div class="mc-preview" inert><div class="cal-grid">${['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(d=>`<div class="cal-dow">${d}</div>`).join('')}${cells}</div></div>
      <div class="mc-lockcard"><div class="mc-lockic"><i class="fa fa-lock"></i></div><h2>Sign in to use My calendar</h2>
        <p>Your calendar is private to your account. Sign in to start building it.</p>
        <ul><li><i class="fa fa-check"></i> Add trade shows with one tap from the trade show list</li><li><i class="fa fa-check"></i> See the events you’ve saved on their dates</li><li><i class="fa fa-check"></i> Add your own plans, notes and colours</li><li><i class="fa fa-check"></i> Export to Google, Apple or Outlook Calendar</li></ul>
        <div class="mc-lockact"><button class="btn btn-primary btn-lg" id="mcSign">Sign in to continue</button><a class="btn btn-outline btn-lg" href="tradeshows.html">Browse trade shows</a></div></div></div>`;
}

/* the shows on this calendar. The list drops a show once it has ended, but on a calendar it stays on its days: what's needed for that
   (name, dates, place) is kept with the calendar, in this browser */
async function mcLoad(){
  const {tsAsk,tsDecode,tsFile}=U(), ids=getCal().shows; MC_FAIL=false;
  if(!ids.length){ ALL=[]; return; }
  let recs=[], failed=false; try{ recs=await tsAsk('ids',{ids}); }catch(e){ failed=true; }
  const seen={...getCal().seen}, have=new Set(recs.map(x=>x.i));
  for(const id of ids) if(!have.has(id)&&!seen[id]&&!failed){ const x=(await tsFile(id).catch(()=>({})))[id]; if(x) recs.push(x); }   // ended since the last scan: still in its detail file
  for(const {i,n,s,e,p,ci,co,v,dt,dn} of recs) seen[i]={i,n,s,e,p,ci,co,v,dt,dn};
  const got=new Set(recs.map(x=>x.i));
  ALL=[...recs,...ids.filter(id=>!got.has(id)&&seen[id]).map(id=>seen[id])].map(x=>tsDecode(x));
  MC_FAIL=failed&&ids.some(id=>!seen[id]);
  const c=getCal(), keep=Object.fromEntries(Object.entries(seen).filter(([id])=>c.shows.includes(+id)));   // read again: something may have been added or removed meanwhile
  if(JSON.stringify(keep)!==JSON.stringify(c.seen||{})){ c.seen=keep; setCal(c); }
}

PAGES.calendar = () => `<section class="mc-page"><div class="wrap" id="mcBody"><div class="empty"><i class="fa fa-spinner fa-spin"></i>Loading your calendar…</div></div></section>`;
PAGES.calendar.after = async () => {
  const {$,user,authModal,qs}=U();
  document.title='My calendar | Allura Events';
  const start=async()=>{
    if(!user()){ $('#mcBody').innerHTML=mcLocked(); $('#mcSign').onclick=()=>authModal(start); return; }
    await mcLoad();
    const d=qs.get('d'); if(/^\d{4}-\d{2}-\d{2}$/.test(d||'')){MC_SEL=d;MC_M=pd(d);MC_M.setDate(1)}
    mcDraw();
  };
  document.addEventListener('ae:auth', start);   // header sign-in / log out redraws the page
  document.addEventListener('ae:tradeshows', async()=>{ if(user()){ await mcLoad(); mcDraw(); } });   // a newer list has replaced the one saved in this browser
  start();
};
})();
