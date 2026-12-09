/* Allura Events — Trade Shows page: list + Luma-style calendar, filters, organiser calendars, iCal subscribe.
   Data: data/tradeshows.json + data/scan-status.json, written daily by tradeshow-scanner/scan.mjs */
(function(){
const PAGES = window.AE_PAGES = window.AE_PAGES || {};
const U = () => window.AEUI;
const MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const MONTH_FULL = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const DOW = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const SRC_COLORS = { eventseye:'#0a74bf', allevents:'#21c0e8', luma:'#8b5cf6' };
const pd = s => new Date(s+'T00:00:00');
const PRO = () => window.AEPRO;
const isNewShow = e => e.firstSeen && (Date.now()-new Date(e.firstSeen+'T00:00:00'))<7*864e5;
const key = d => d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const titleCase = s => /[a-z]/.test(s) ? s : s.toLowerCase().replace(/\b([a-z])/g,m=>m.toUpperCase()).replace(/\b(Of|And|The|For|In|On|At|De|Du|Des)\b/g,m=>m.toLowerCase()).replace(/^./,m=>m.toUpperCase());

let ALL = [], STATUS = null, VIEW = 'list', SHOWN = 60;
let CAL = new Date(); CAL.setDate(1);
const F = { q:'', country:'', city:'', industry:'', source:'', month:'', calendar:'' };
const cityKey = c => String(c||'').toLowerCase().split(/[,(]/)[0].trim();

function dateLabel(e){
  if(!e.start) return 'Date TBA';
  const s=pd(e.start);
  if(e.precision==='month') return MONTH_FULL[s.getMonth()]+' '+s.getFullYear()+' · exact dates TBA';
  const en=e.end?pd(e.end):s;
  if(+en===+s) return `${DOW[s.getDay()]}, ${s.getDate()} ${MON[s.getMonth()]} ${s.getFullYear()}`;
  return s.getMonth()===en.getMonth() ? `${s.getDate()}–${en.getDate()} ${MON[s.getMonth()]} ${s.getFullYear()}` : `${s.getDate()} ${MON[s.getMonth()]} – ${en.getDate()} ${MON[en.getMonth()]} ${en.getFullYear()}`;
}
const place = e => [e.city, e.country].filter(Boolean).filter((v,i,a)=>a.indexOf(v)===i).join(', ');

function filtered(){
  const q=F.q.toLowerCase();
  const ck=cityKey(F.city);
  return ALL.filter(e=>{
    if(ck && cityKey(e.city)!==ck) return false;
    if(q &&!(`${e.name} ${e.city||''} ${e.country||''} ${e.venue||''} ${e.industries||''} ${e.organizer||''}`.toLowerCase().includes(q))) return false;
    if(F.country && e.country!==F.country) return false;
    if(F.industry && !(e.industries||'').split(', ').includes(F.industry)) return false;
    if(F.source && !e.sources.some(s=>s.source===F.source)) return false;
    if(F.month && !(e.start||'').startsWith(F.month)) return false;
    if(F.calendar && !e.sources.some(s=>s.calendarId===F.calendar)) return false;
    return true;
  });
}

/* ---------- single-event .ics ---------- */
function icsFor(e){
  const nd=d=>{const t=pd(d);t.setDate(t.getDate()+1);return key(t).replace(/-/g,'')};
  const esc=s=>String(s||'').replace(/[\\;,]/g,m=>'\\'+m).replace(/\n/g,'\\n');
  return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Allura Events//EN','BEGIN:VEVENT',`UID:allura-ts-${e.id}@allura-events`,
    `DTSTART;VALUE=DATE:${e.start.replace(/-/g,'')}`,`DTEND;VALUE=DATE:${nd(e.end||e.start)}`,`SUMMARY:${esc(e.name)}`,
    `LOCATION:${esc([e.venue,e.city,e.country].filter(Boolean).join(', '))}`,`DESCRIPTION:${esc(e.description||'')}`,
    (e.website||e.sources[0]?.url)?`URL:${e.website||e.sources[0].url}`:'','END:VEVENT','END:VCALENDAR'].filter(Boolean).join('\r\n');
}
function downloadIcs(e){
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([icsFor(e)],{type:'text/calendar'}));
  a.download=e.name.replace(/[^a-z0-9]+/gi,'-').slice(0,60)+'.ics';a.click();U().toast('Added — open the downloaded file to save it to your calendar');
}

/* ---------- rendering ---------- */
function badge(e){
  const s=e.start?pd(e.start):null;
  return `<div class="ts-date">${s?`<span>${MON[s.getMonth()]}</span><b>${e.precision==='month'?'TBA':s.getDate()}</b>`:'<b>?</b>'}</div>`;
}
function row(e, sponsored){
  const {esc}=U(); const cmpOn=PRO()&&PRO().compareIds().includes(e.id);
  return `<article class="ts-row ${sponsored?'is-spons':''}" data-id="${e.id}">${badge(e)}
    <div class="ts-main"><h3>${sponsored?'<span class="ts-spons">Sponsored</span> ':''}${PRO()&&PRO().isPro()&&isNewShow(e)?'<span class="ts-new">New</span> ':''}${esc(titleCase(e.name))}${e.status!=='scheduled'?` <span class="ts-flag">${esc(e.status)}</span>`:''}</h3>
      <div class="ts-meta"><span><i class="fa fa-calendar-o"></i> ${dateLabel(e)}</span>${place(e)?`<span><i class="fa fa-map-marker"></i> ${esc(place(e))}</span>`:''}${e.venue&&e.venue!=='Online'?`<span><i class="fa fa-building-o"></i> ${esc(e.venue)}</span>`:''}</div>
      ${e.industries?`<div class="ts-tags">${e.industries.split(', ').slice(0,4).map(t=>`<button class="ts-tag" data-ind="${esc(t)}">${esc(t)}</button>`).join('')}</div>`:''}
    </div>
    <div class="ts-side"><div class="ts-srcs">${e.sources.map(s=>`<span class="ts-src" style="--c:${SRC_COLORS[s.source]||'#888'}">${esc(s.label)}</span>`).join('')}</div>
      <span class="ts-btns"><button class="btn btn-outline ts-cal ${cmpOn?'on':''}" data-cmp="${e.id}" title="Compare"><i class="fa fa-exchange"></i></button><button class="btn btn-outline ts-cal" data-cal="${e.id}" ${e.precision!=='day'?'disabled title="Exact dates not announced yet"':''}><i class="fa fa-calendar-plus-o"></i> Add</button></span></div></article>`;
}
function renderList(list){
  const {esc}=U();
  if(!list.length) return `<div class="empty"><i class="fa fa-search"></i>No trade shows match these filters.</div>`;
  let html='', cur='';
  const spons=(PRO()?PRO().boostedIds('tradeshows'):[]).map(b=>list.find(e=>e.id==b.id)).filter(Boolean);
  if(spons.length) html+=`<div class="ts-spons-wrap">${spons.map(e=>row(e,true)).join('')}</div>`;
  const cap=PRO()?PRO().lim('list'):Infinity;
  for(const e of list.slice(0,Math.min(SHOWN,cap))){
    const m=e.start?e.start.slice(0,7):'tba';
    if(m!==cur){cur=m;const d=e.start?pd(e.start):null;html+=`<h2 class="ts-month">${d?MONTH_FULL[d.getMonth()]+' '+d.getFullYear():'Date to be announced'}<small>${list.filter(x=>(x.start||'tba').startsWith(m)).length} shows</small></h2>`}
    html+=row(e);
  }
  if(list.length>cap && SHOWN>=cap) html+=`<div class="ts-lock"><div class="ts-lock-fade">${list.slice(cap,cap+3).map(e=>row(e)).join('')}</div>
      <div class="ts-lock-cta"><div class="pw-badge">events<b>Pro</b></div><h3>${(list.length-cap).toLocaleString()} more trade shows match</h3><p>Free accounts see the first ${cap} results. Unlock every show, the full-year calendar, alerts and compare.</p><button class="btn btn-primary btn-lg" data-upgrade="list">Unlock all with eventsPro ↗</button></div></div>`;
  else if(list.length>SHOWN) html+=`<div class="btn-center"><button class="btn btn-outline btn-lg" id="tsMore">Show more (${(Math.min(list.length,cap)-SHOWN).toLocaleString()} left)</button></div>`;
  return html;
}
function renderCalendar(list){
  const {esc}=U();
  const y=CAL.getFullYear(), m=CAL.getMonth(), first=new Date(y,m,1), startDow=first.getDay(), days=new Date(y,m+1,0).getDate();
  const mk=`${y}-${String(m+1).padStart(2,'0')}`;
  const byDay={};
  for(const e of list){ if(e.precision!=='day'||!e.start) continue;
    const s=pd(e.start), en=e.end?pd(e.end):s;
    for(let d=new Date(Math.max(s,first)); d<=en && d.getMonth()===m && d.getFullYear()===y; d.setDate(d.getDate()+1)){ (byDay[key(d)] ||= []).push(e); } }
  const tba=list.filter(e=>e.precision==='month'&&e.start&&e.start.startsWith(mk));
  const todayK=key(new Date());
  let cells='';
  for(let i=0;i<startDow;i++) cells+='<div class="cal-cell off"></div>';
  for(let d=1;d<=days;d++){
    const k=`${mk}-${String(d).padStart(2,'0')}`, evs=byDay[k]||[];
    cells+=`<div class="cal-cell ${k===todayK?'today':''} ${evs.length?'has':''}" data-day="${k}"><span class="cal-n">${d}</span>
      ${evs.slice(0,3).map(e=>`<span class="cal-pill" style="--c:${SRC_COLORS[e.sources[0]?.source]||'#0a74bf'}" title="${esc(e.name)}">${esc(titleCase(e.name))}</span>`).join('')}
      ${evs.length>3?`<span class="cal-more">+${evs.length-3} more</span>`:''}</div>`;
  }
  const monthsAhead=(y-new Date().getFullYear())*12+(m-new Date().getMonth());
  const calLocked=PRO()&&monthsAhead>=PRO().lim('calMonths');
  return `<div class="cal-head"><button class="cal-nav" data-m="-1" aria-label="Previous month"><i class="fa fa-angle-left"></i></button><h2>${MONTH_FULL[m]} ${y}</h2><button class="cal-nav" data-m="1" aria-label="Next month"><i class="fa fa-angle-right"></i></button><button class="pill" id="calToday" style="margin-left:8px">Today</button>
      <span class="cal-count">${Object.values(byDay).length? new Set(Object.values(byDay).flat().map(e=>e.id)).size+' shows this month':'No dated shows this month'}${tba.length?` · ${tba.length} with dates TBA`:''}</span></div>
    ${tba.length?`<details class="cal-tba"><summary><i class="fa fa-clock-o"></i> ${tba.length} shows in ${MONTH_FULL[m]} without exact dates yet</summary><div>${tba.slice(0,80).map(row).join('')}</div></details>`:''}
    <div class="cal-wrap ${calLocked?'locked':''}"><div class="cal-grid">${DOW.map(d=>`<div class="cal-dow">${d}</div>`).join('')}${cells}</div>
    ${calLocked?`<div class="lock-over"><div><div class="pw-badge">events<b>Pro</b></div><h3>Plan further ahead</h3><p>Free accounts see this month and next. eventsPro unlocks the whole year and beyond.</p><button class="btn btn-primary btn-lg" data-upgrade="calendar">Unlock the full calendar ↗</button></div></div>`:''}</div>
    <div id="calDay"></div>`;
}

function draw(){
  const {$,$$}=U();
  const list=filtered();
  $('#tsCount').textContent=`${list.length.toLocaleString()} trade show${list.length===1?'':'s'}`;
  $('#tsBody').innerHTML = VIEW==='list' ? renderList(list) : renderCalendar(list);
  $$('.ts-viewbtn').forEach(b=>b.classList.toggle('on',b.dataset.view===VIEW));
  $('#tsMore')&&($('#tsMore').onclick=()=>{SHOWN+=120;draw()});
  $$('[data-cal]').forEach(b=>b.onclick=ev=>{ev.stopPropagation();downloadIcs(ALL.find(e=>e.id==b.dataset.cal))});
  $$('[data-ind]').forEach(b=>b.onclick=ev=>{ev.stopPropagation();F.industry=b.dataset.ind;$('#fInd').value=F.industry;SHOWN=60;draw()});
  $$('.ts-row').forEach(r=>r.onclick=()=>openShow(ALL.find(e=>e.id==r.dataset.id)));
  $$('.cal-nav').forEach(b=>b.onclick=()=>{CAL.setMonth(CAL.getMonth()+ +b.dataset.m);draw()});
  $('#calToday')&&($('#calToday').onclick=()=>{CAL=new Date();CAL.setDate(1);draw()});
  $$('.cal-wrap:not(.locked) .cal-cell.has').forEach(c=>c.onclick=()=>{
    $$('.cal-cell').forEach(x=>x.classList.remove('sel'));c.classList.add('sel');
    const k=c.dataset.day, evs=list.filter(e=>e.precision==='day'&&e.start<=k&&(e.end||e.start)>=k);
    const d=pd(k);
    $('#calDay').innerHTML=`<h2 class="ts-month">${DOW[d.getDay()]}, ${d.getDate()} ${MONTH_FULL[d.getMonth()]}<small>${evs.length} shows</small></h2>${evs.map(row).join('')}`;
    $$('#calDay .ts-row').forEach(r=>r.onclick=()=>openShow(ALL.find(e=>e.id==r.dataset.id)));
    $$('#calDay [data-cal]').forEach(b=>b.onclick=ev=>{ev.stopPropagation();downloadIcs(ALL.find(e=>e.id==b.dataset.cal))});
    $('#calDay').scrollIntoView({behavior:'smooth',block:'start'});
  });
  const p=new URLSearchParams(); if(VIEW!=='list')p.set('view',VIEW); for(const k in F) if(F[k]) p.set(k,F[k]);
  history.replaceState(0,'','tradeshows.html'+(p.toString()?'?'+p:''));
}

async function openShow(e){
  if(!e) return;
  const {esc,modal,tsDetail}=U();
  if(PRO() && !PRO().canView(e.id)) return PRO().paywall('views');
  if(!e._det){ Object.assign(e, await tsDetail(e.id)); e._det=1; }
  history.replaceState(0,'',location.pathname+'?id='+e.id);
  const m=modal(`<div class="modal-h" style="padding-right:56px">${esc(titleCase(e.name))}</div><div class="modal-b">
    <div class="ev-row"><i class="fa fa-calendar-o"></i><div>${dateLabel(e)}${e.cycle?`<div class="sub">Held ${esc(e.cycle)}</div>`:''}</div></div>
    ${place(e)?`<div class="ev-row"><i class="fa fa-map-marker"></i><div>${esc(e.venue||'')}<div class="sub">${esc(e.address||place(e))}</div></div></div>`:''}
    ${e.organizer?`<div class="ev-row"><i class="fa fa-user-o"></i><div>Organiser: ${esc(e.organizer)}</div></div>`:''}
    ${e.industries?`<div class="ev-row"><i class="fa fa-tags"></i><div>${esc(e.industries)}</div></div>`:''}
    ${e.description?`<p style="font-size:14px;line-height:1.6;color:#3a404a">${esc(e.description)}</p>`:''}
    <div style="display:flex;gap:10px;flex-wrap:wrap;margin:16px 0">
      ${e.website?`<a class="btn btn-primary" href="${esc(e.website)}" target="_blank" rel="noopener noreferrer"><i class="fa fa-globe"></i> Official website</a>`:''}
      <button class="btn btn-outline" id="mCal" ${e.precision!=='day'?'disabled':''}><i class="fa fa-calendar-plus-o"></i> Add to calendar</button>
      <button class="btn btn-outline ${PRO()&&PRO().compareIds().includes(e.id)?'on':''}" data-cmp="${e.id}"><i class="fa fa-exchange"></i> Compare</button>
      <button class="btn btn-outline" data-boost="${e.id}" data-boost-kind="tradeshow" data-boost-title="${esc(titleCase(e.name))}"><i class="fa fa-rocket"></i> Promote this show</button>
      ${e.lat&&e.lng?`<a class="btn btn-outline" href="https://www.openstreetmap.org/?mlat=${e.lat}&mlon=${e.lng}#map=15/${e.lat}/${e.lng}" target="_blank" rel="noopener noreferrer"><i class="fa fa-map-o"></i> Map</a>`:''}
    </div>
    <div style="font-size:12px;color:var(--muted)"><b style="color:var(--head)">Listed on:</b> ${e.sources.map(s=>`<a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer" style="color:var(--link)">${esc(s.label)}</a>${s.calendar?` (calendar: <a href="#" data-calf="${esc(s.calendarId)}" style="color:var(--link)">${esc(s.calendar)}</a>)`:''}`).join(' · ')}
      <br>First seen ${new Date(e.firstSeen).toLocaleDateString()} · last confirmed ${new Date(e.lastSeen).toLocaleDateString()}</div>
    ${PRO()&&!PRO().isPro()?`<div class="meter-note"><i class="fa fa-diamond"></i> ${PRO().viewsLeft()} of ${PRO().lim('views')} free show details left this month · <a href="#" data-upgrade="views">Go unlimited with eventsPro</a></div>`:''}</div>`);
  m.querySelector('#mCal').onclick=()=>downloadIcs(e);
  m.querySelectorAll('[data-calf]').forEach(a=>a.onclick=ev=>{ev.preventDefault();U().closeModal();F.calendar=a.dataset.calf;draw();});
}

function subscribeModal(){
  const {modal,toast}=U();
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
  m.querySelector('#cpFeed').onclick=()=>{navigator.clipboard?.writeText(feed).catch(()=>{});toast('Feed URL copied')};
}

PAGES.tradeshows = () => `
  <section class="ts-hero"><div class="wrap"><div class="ts-hero-in"><div>
    <div class="hero-eyebrow">Trade show calendar</div><h1 style="margin-top:22px">Trade shows &amp; <em>expos</em>.</h1><p>Every upcoming trade show we can find — gathered daily from EventsEye, AllEvents and Luma, de-duplicated into one list and one calendar.</p>
    <div class="ts-stats" id="tsStats"><span>Loading…</span></div></div>
    <div class="ts-hero-act"><button class="btn btn-primary btn-lg" id="tsSub"><i class="fa fa-calendar"></i> Subscribe to calendar</button></div></div></div></section>
  <div class="wrap">
    <div class="ts-bar">
      <div class="ts-search"><i class="fa fa-search"></i><input id="fQ" placeholder="Search shows, cities, industries, organisers…"></div>
      <select id="fCountry"><option value="">All countries</option></select>
      <select id="fCity"><option value="">All cities</option></select>
      <select id="fInd"><option value="">All industries</option></select>
      <select id="fMonth"><option value="">Any month</option></select>
      <select id="fSrc"><option value="">All sources</option><option value="eventseye">EventsEye</option><option value="allevents">AllEvents</option><option value="luma">Luma</option></select>
      <div class="ts-tools"><button class="pill" id="tsCsv" title="Export this list as CSV (eventsPro)"><i class="fa fa-download"></i> CSV</button><button class="pill" id="tsIcs" title="Download this list as a calendar (eventsPro)"><i class="fa fa-calendar-check-o"></i> My calendar</button></div>
      <div class="ts-views"><button class="ts-viewbtn" data-view="list"><i class="fa fa-list"></i> List</button><button class="ts-viewbtn" data-view="calendar"><i class="fa fa-calendar"></i> Calendar</button></div>
    </div>
    <div class="ts-calendars" id="tsCals"></div>
    <div class="ts-summary"><b id="tsCount"></b><button class="link-btn" id="tsClear" style="margin:0">Clear filters</button></div>
    <div id="tsBody"><div class="empty"><i class="fa fa-spinner fa-spin"></i>Loading trade shows…</div></div>
  </div>`;

PAGES.tradeshows.after = async () => {
  const {$,$$,esc,qs}=U();
  VIEW = qs.get('view')==='calendar'?'calendar':'list';
  for(const k in F) F[k]=qs.get(k)||'';
  try{
    const [d,s]=await Promise.all([U().loadTradeshows(), fetch('data/scan-status.json',{cache:'no-cache'}).then(r=>r.json()).catch(()=>null)]);
    ALL=d.events; STATUS=s;
  }catch(e){ $('#tsBody').innerHTML='<div class="empty"><i class="fa fa-exclamation-circle"></i>No trade show data yet. Run <code>node scan.mjs</code> in tradeshow-scanner.</div>'; return; }
  if(F.month){const [y,m]=F.month.split('-');CAL=new Date(+y,+m-1,1)}

  const count=(arr)=>{const c={};arr.forEach(v=>v&&(c[v]=(c[v]||0)+1));return Object.entries(c).sort((a,b)=>b[1]-a[1])};
  const cityCounts={}; ALL.forEach(e=>{if(e.past||!e.city)return;const k=cityKey(e.city);(cityCounts[k] ||= {n:0,label:e.city.split(/[,(]/)[0].trim()}).n++});
  $('#fCity').innerHTML+=Object.entries(cityCounts).sort((a,b)=>b[1].n-a[1].n).slice(0,400).map(([k,v])=>`<option value="${esc(v.label)}">${esc(v.label)} (${v.n})</option>`).join('');
  if(F.city && ![...$('#fCity').options].some(o=>o.value===F.city)) $('#fCity').insertAdjacentHTML('beforeend',`<option value="${esc(F.city)}">${esc(F.city)}</option>`);
  $('#fCountry').innerHTML+=count(ALL.filter(e=>!e.past).map(e=>e.country)).map(([k,n])=>`<option value="${esc(k)}">${esc(k)} (${n})</option>`).join('');
  $('#fInd').innerHTML+=count(ALL.flatMap(e=>(e.industries||'').split(', '))).map(([k,n])=>`<option value="${esc(k)}">${esc(k)} (${n})</option>`).join('');
  $('#fMonth').innerHTML+=[...new Set(ALL.map(e=>(e.start||'').slice(0,7)).filter(Boolean))].sort().map(k=>{const [y,m]=k.split('-');return `<option value="${k}">${MONTH_FULL[+m-1]} ${y}</option>`}).join('');
  const cals=count(ALL.flatMap(e=>e.sources.filter(s=>s.calendarId&&s.calendar&&!/^personal$/i.test(s.calendar.trim())).map(s=>s.calendarId+'|'+s.calendar))).slice(0,14);
  $('#tsCals').innerHTML=cals.length?`<span class="ts-cal-label"><i class="fa fa-calendar-check-o"></i> Organiser calendars</span>`+cals.map(([k,n])=>{const [id,name]=k.split('|');return `<button class="pill ts-calchip" data-calid="${esc(id)}">${esc(name)} <small>${n}</small></button>`}).join(''):'';

  const srcCount=count(ALL.flatMap(e=>e.sources.map(s=>s.label)));
  const dup=ALL.filter(e=>e.sources.length>1).length;
  $('#tsStats').innerHTML=`<span><b>${ALL.filter(e=>!e.past).length.toLocaleString()}</b> upcoming shows</span>${srcCount.map(([k,n])=>`<span><b>${n.toLocaleString()}</b> from ${esc(k)}</span>`).join('')}<span><b>${dup.toLocaleString()}</b> merged duplicates</span>${STATUS?`<span>Updated ${new Date(STATUS.finishedAt).toLocaleString()}</span>`:''}`;

  const bind=(id,k)=>{const el=$(id);el.value=F[k];el.oninput=el.onchange=()=>{F[k]=el.value;SHOWN=60;if(k==='month'&&F.month){const [y,m]=F.month.split('-');CAL=new Date(+y,+m-1,1)}draw()}};
  bind('#fQ','q');bind('#fCountry','country');bind('#fCity','city');bind('#fInd','industry');bind('#fMonth','month');bind('#fSrc','source');
  $$('.ts-viewbtn').forEach(b=>b.onclick=()=>{VIEW=b.dataset.view;draw()});
  $$('.ts-calchip').forEach(b=>b.onclick=()=>{F.calendar=F.calendar===b.dataset.calid?'':b.dataset.calid;$$('.ts-calchip').forEach(x=>x.classList.toggle('on',x.dataset.calid===F.calendar));draw()});
  $$('.ts-calchip').forEach(x=>x.classList.toggle('on',x.dataset.calid===F.calendar));
  $('#tsClear').onclick=()=>{for(const k in F)F[k]='';['#fQ','#fCountry','#fCity','#fInd','#fMonth','#fSrc'].forEach(s=>$(s).value='');$$('.ts-calchip').forEach(x=>x.classList.remove('on'));draw()};
  $('#tsSub').onclick=subscribeModal;
  $('#tsCsv').onclick=()=>PRO()&&PRO().exportCSV(filtered());
  $('#tsIcs').onclick=()=>PRO()&&PRO().exportICS(filtered());
  document.addEventListener('ae:boosts',draw);
  const openId=+qs.get('id');
  draw();
  if(openId) openShow(ALL.find(e=>e.id===openId));
};
})();
