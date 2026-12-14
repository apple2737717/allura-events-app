/* eventsPro — Allura Events' paid tier.
   Free vs Pro limits, paywall, demo checkout (no real payments), front-page boosts, personalised alerts
   with an in-site bell + browser notifications, side-by-side compare, CSV / calendar-feed export.
   State lives in localStorage (per browser) until a real backend + payment provider is connected. */
(function(){
const PAGES = window.AE_PAGES = window.AE_PAGES || {};
const U = () => window.AEUI;
const S = { get:(k,d)=>U().store.get(k,d), set:(k,v)=>U().store.set(k,v) };

const PLANS = {
  free:     { name:'Free',               m:0,  y:0,   blurb:'Browse events and trade shows.' },
  pro:      { name:'eventsPro',          m:9,  y:86,  blurb:'For people who go to a lot of shows.' },
  business: { name:'eventsPro Business', m:49, y:470, blurb:'For exhibitors, buyers and organisers.' },
};
const LIMITS = {
  free:     { list:50,       views:10,       alerts:1,        calMonths:2,        compare:false, export:false, instant:false, boosts:0 },
  pro:      { list:Infinity, views:Infinity, alerts:Infinity, calMonths:Infinity, compare:true,  export:true,  instant:true,  boosts:0 },
  business: { list:Infinity, views:Infinity, alerts:Infinity, calMonths:Infinity, compare:true,  export:true,  instant:true,  boosts:2 },
};
const BOOSTS = [
  { id:'spot7',  name:'Front-page Spotlight',          days:7,  price:29, place:'home',       desc:'Your event in the Spotlight row right under the homepage hero.' },
  { id:'spot30', name:'Front-page Spotlight · 30 days',days:30, price:89, place:'home',       desc:'A full month on the homepage — best value for big launches.' },
  { id:'top7',   name:'Top of Trade Shows',            days:7,  price:19, place:'tradeshows', desc:'Pinned above every trade-show search and filter result.' },
  { id:'both14', name:'Spotlight + Top of Trade Shows',days:14, price:59, place:'both',       desc:'Both placements for two weeks.' },
];
const monthKey = () => new Date().toISOString().slice(0,7);

/* ---------- plan state ---------- */
/* test account: always eventsPro while signed in with this email */
const PRO_EMAILS = ['test@gmail.com'];
const isProEmail = () => { const u=S.get('user',null); return !!(u&&u.email&&PRO_EMAILS.includes(String(u.email).trim().toLowerCase())); };
const sub = () => S.get('pro', null) || (isProEmail() ? {plan:'pro',billing:'m',since:new Date().toISOString(),renews:'2099-12-31T00:00:00.000Z',trial:false} : null);
const tier = () => { const s=sub(); if(isProEmail() && (!s || s.plan==='free')) return 'pro'; return s && new Date(s.renews) > new Date() ? s.plan : 'free'; };
const isPro = () => tier() !== 'free';
const lim = k => LIMITS[tier()][k];
const planName = () => PLANS[tier()].name;

/* detail-view meter (free: N unique shows per calendar month) */
function meter(){ const m=S.get('proViews',{m:'',ids:[]}); return m.m===monthKey()?m:{m:monthKey(),ids:[]}; }
function canView(id){
  if(isPro()) return true;
  const m=meter(); id=String(id);
  if(m.ids.includes(id)) return true;
  if(m.ids.length>=lim('views')) return false;
  m.ids.push(id); S.set('proViews',m); return true;
}
const viewsLeft = () => isPro()?Infinity:Math.max(0,lim('views')-meter().ids.length);

/* ---------- paywall ---------- */
const REASONS = {
  list:    ['See every trade show', 'Free accounts see the first 50 results of any search. eventsPro unlocks all of them.'],
  views:   ['You’ve used your free show details for this month', 'Free accounts can open 10 trade-show detail pages a month. Go unlimited with eventsPro.'],
  calendar:['Plan further ahead', 'Free accounts see this month and next on the calendar. eventsPro unlocks the full year and beyond.'],
  compare: ['Compare shows side by side', 'Line up to 4 trade shows — dates, venues, industries, organisers — in one table.'],
  export:  ['Export & sync your shortlist', 'Download any filtered list as CSV, or subscribe to it as a live calendar feed.'],
  alerts:  ['Unlimited personalised alerts', 'Free accounts get 1 weekly alert. eventsPro gives you unlimited alerts with instant notifications.'],
  instant: ['Instant alerts', 'Get notified the moment a matching show is added — available on eventsPro.'],
};
function paywall(reason){
  const {modal}=U(); const r=REASONS[reason]||REASONS.list;
  const m=modal(`<div class="pw"><div class="pw-badge">events<b>Pro</b></div><h3>${r[0]}</h3><p>${r[1]}</p>
    <ul class="pw-list">${['Unlimited trade shows & detail pages','Full-year calendar + live calendar feeds','Unlimited instant alerts for the shows you care about','Compare up to 4 shows side by side','CSV export of any list','“New this week” early-access badges'].map(x=>`<li><i class="fa fa-check"></i>${x}</li>`).join('')}</ul>
    <div class="pw-price"><b>$${PLANS.pro.m}</b>/month <span>or $${PLANS.pro.y}/year (save 20%)</span></div>
    <div class="pw-act"><button class="btn btn-primary btn-lg" id="pwGo">Start 7-day free trial ↗</button><a class="btn btn-outline btn-lg" href="pro.html">Compare plans</a></div></div>`,'pw-modal');
  m.querySelector('#pwGo').onclick=()=>checkout('pro','m');
}
const requirePro = (feature, fn) => (lim(feature) ? fn() : paywall(feature));

/* ---------- demo checkout ---------- */
function checkout(plan, billing='m', after){
  const {requireAuth,modal,toast,closeModal,renderHeader}=U();
  requireAuth(()=>{
    const P=PLANS[plan];
    const m=modal(`<div class="modal-h">Start ${P.name}</div><div class="modal-b">
      <div class="seg-toggle" id="bill"><button data-b="m" class="${billing==='m'?'on':''}">Monthly · $${P.m}</button><button data-b="y" class="${billing==='y'?'on':''}">Yearly · $${P.y} <small>save 20%</small></button></div>
      <div class="co-row"><span>${P.name}</span><b id="coPrice">$${billing==='y'?P.y:P.m}</b></div>
      <div class="co-row"><span>7-day free trial</span><b>−100% today</b></div>
      <div class="co-row total"><span>Due today</span><b>$0.00</b></div>
      <div class="demo-pay"><i class="fa fa-info-circle"></i> <span><b>Demo mode.</b> Payments aren’t connected yet, so no card is needed and nothing is charged. Activating unlocks eventsPro in this browser. Connect a payment provider (e.g. Stripe) to take real subscriptions.</span></div>
      <button class="btn btn-primary btn-lg btn-block" id="coGo">Activate ${P.name} (demo)</button></div>`);
    let b=billing;
    m.querySelectorAll('[data-b]').forEach(x=>x.onclick=()=>{b=x.dataset.b;m.querySelectorAll('[data-b]').forEach(y=>y.classList.toggle('on',y===x));m.querySelector('#coPrice').textContent='$'+(b==='y'?P.y:P.m)});
    m.querySelector('#coGo').onclick=()=>{
      const now=new Date(), renews=new Date(now); renews.setDate(renews.getDate()+(b==='y'?365:30));
      S.set('pro',{plan,billing:b,since:now.toISOString(),renews:renews.toISOString(),trial:true});
      closeModal(); toast(`Welcome to ${P.name}! Everything is unlocked.`,'fa-diamond'); renderHeader();
      after?after():setTimeout(()=>location.reload(),700);
    };
  });
}
function cancelPlan(){ S.set('pro',null); U().toast('Plan cancelled — you’re on Free now'); setTimeout(()=>location.reload(),600); }

/* ---------- boosts (front-page advertising) ---------- */
const boosts = () => S.get('boosts',[]).filter(b=>new Date(b.until)>new Date());
const boostedIds = place => boosts().filter(b=>b.place===place||b.place==='both');
function boostsUsedThisMonth(){ return S.get('boosts',[]).filter(b=>b.included&&b.created.slice(0,7)===monthKey()).length; }
function boostModal(item){ // item: {kind:'event'|'tradeshow', id, title}
  const {requireAuth,modal,toast,closeModal,esc}=U();
  requireAuth(()=>{
    const freeLeft=Math.max(0,lim('boosts')-boostsUsedThisMonth());
    const m=modal(`<div class="modal-h">Advertise “${esc(item.title)}”</div><div class="modal-b">
      <p style="margin:0 0 16px;font-size:14px;color:var(--muted)">Put your event in front of everyone who opens Allura Events. Sponsored placements are clearly labelled.</p>
      <div class="boost-opts">${BOOSTS.map((o,i)=>`<label class="boost-opt"><input type="radio" name="bo" value="${o.id}" ${i?'':'checked'}><span><b>${o.name}</b><small>${o.desc}</small></span><em>${freeLeft?'<s>$'+o.price+'</s> included':'$'+o.price}</em></label>`).join('')}</div>
      ${freeLeft?`<div class="demo-pay"><i class="fa fa-gift"></i><span>Your eventsPro Business plan includes <b>${freeLeft}</b> free boost${freeLeft>1?'s':''} this month.</span></div>`:''}
      <div class="demo-pay"><i class="fa fa-info-circle"></i><span><b>Demo mode.</b> No payment is taken; the placement goes live in this browser right away.</span></div>
      <button class="btn btn-primary btn-lg btn-block" id="boGo">Launch boost ↗</button></div>`);
    m.querySelector('#boGo').onclick=()=>{
      const o=BOOSTS.find(x=>x.id===m.querySelector('[name=bo]:checked').value);
      const until=new Date(); until.setDate(until.getDate()+o.days);
      const l=S.get('boosts',[]); l.push({...item,pkg:o.id,place:o.place,until:until.toISOString(),created:new Date().toISOString(),included:!!freeLeft}); S.set('boosts',l);
      closeModal(); toast(`Boost live until ${until.toLocaleDateString()} 🚀`,'fa-rocket');
      document.dispatchEvent(new CustomEvent('ae:boosts'));
    };
  });
}

/* home Spotlight row: paid boosts first, then editor's picks, then an "advertise here" tile */
async function renderSpotlight(el){
  if(!el) return;
  const {esc,card,cover,fmtDate,loadTradeshows,tsName,L}=U();
  const AE=window.AE, active=boostedIds('home');
  const items=[];
  for(const b of active){
    if(b.kind==='event'){const e=AE.EVENTS.find(x=>x.id===b.id); if(e) items.push({sponsored:true,html:card(e).replace('<li class="ev-card">','<li class="ev-card spons">')})}
    else { try{const d=await loadTradeshows();const t=d.events.find(x=>x.id==b.id);if(t)items.push({sponsored:true,html:`<li class="ev-card spons"><a class="ev-thumb" href="event.html?id=ts-${t.id}"><div class="cover ts-cover"><span>🏢</span><b>${esc(tsName(t.name))}</b></div><span class="ev-badge">Sponsored</span></a><div class="ev-meta"><div class="ev-date"><i class="fa fa-calendar-o"></i> ${t.start||'Date TBA'}</div><h3><a href="event.html?id=ts-${t.id}">${esc(tsName(t.name))}</a></h3><div class="ev-loc">${esc([t.city,t.country].filter(Boolean).join(', '))}</div></div></li>`})}catch(e){} }
  }
  const sponsoredCount=items.length;
  AE.EVENTS.filter(e=>e.pick&&U().isLive(e)).slice(0,Math.max(0,3-items.length)).forEach(e=>items.push({html:card(e)}));
  el.innerHTML=`<div class="wrap"><div class="sec-label">${sponsoredCount?'Sponsored':'Spotlight'}</div><h2 class="sec-title">Spotlight <a class="more" href="pro.html#boost">Advertise your event ↗</a></h2>
    <ul class="ev-grid spot-grid">${items.slice(0,3).map(i=>i.html.replace(/<span class="ev-badge[^"]*">[^<]*<\/span>/, i.sponsored?'<span class="ev-badge">Sponsored</span>':'$&')).join('')}
      <li class="spot-cta"><a href="pro.html#boost"><span class="sec-label" style="margin:0">Your event here</span><b>Get on the front page.</b><span>Spotlight placements from $29/week. Seen by everyone who opens Allura Events.</span><em>Boost an event ↗</em></a></li></ul></div>`;
}
document.addEventListener('ae:boosts',()=>{const s=document.getElementById('spotlight');s&&renderSpotlight(s)});

/* ---------- compare tray ---------- */
const cmp = { get:()=>S.get('compare',[]), set:v=>{S.set('compare',v);renderTray()} };
function toggleCompare(id){
  id=+id; let l=cmp.get();
  if(l.includes(id)) l=l.filter(x=>x!==id);
  else { if(l.length>=4){U().toast('You can compare up to 4 shows','fa-info-circle');return} l=[...l,id]; }
  cmp.set(l); document.querySelectorAll(`[data-cmp="${id}"]`).forEach(b=>b.classList.toggle('on',l.includes(id)));
}
function renderTray(){
  let t=document.getElementById('cmpTray'); const l=cmp.get();
  if(!l.length){t&&t.remove();return}
  if(!t){t=document.createElement('div');t.id='cmpTray';t.className='cmp-tray';document.body.appendChild(t)}
  t.innerHTML=`<span><i class="fa fa-columns"></i> ${l.length} show${l.length>1?'s':''} selected</span><button class="btn btn-outline" id="cmpClear">Clear</button><a class="btn btn-primary" href="compare.html?ids=${l.join(',')}">Compare ${l.length>1?'now':''} ↗</a>`;
  t.querySelector('#cmpClear').onclick=()=>{cmp.set([]);document.querySelectorAll('[data-cmp].on').forEach(b=>b.classList.remove('on'))};
}

/* ---------- alerts ---------- */
const alerts = () => S.get('alerts',[]);
function alertMatches(a, events){
  const kw=(a.kw||'').toLowerCase().split(',').map(s=>s.trim()).filter(Boolean);
  return events.filter(e=>{
    if(a.industries?.length && !a.industries.some(i=>(e.industries||'').split(', ').includes(i))) return false;
    if(a.countries?.length && !a.countries.includes(e.country)) return false;
    if(a.city && !String(e.city||'').toLowerCase().startsWith(a.city.toLowerCase())) return false;
    if(kw.length && !kw.some(k=>(e.name+' '+(e.industries||'')).toLowerCase().includes(k))) return false;
    return true;
  });
}
const isNew = (e,a) => e.firstSeen && e.firstSeen > (a.lastChecked||a.created).slice(0,10);
async function alertSummary(){
  const list=alerts(); if(!list.length) return {total:0,items:[]};
  const d=await U().loadTradeshows();
  const items=list.map(a=>{const m=alertMatches(a,d.events);return {a,matches:m,fresh:m.filter(e=>isNew(e,a))}});
  return {total:items.reduce((n,x)=>n+x.fresh.length,0),items};
}
async function renderBell(el){
  if(!el) return;
  if(!alerts().length){el.innerHTML='';return}
  el.innerHTML=`<button class="bell" id="bellBtn" aria-label="Alerts"><i class="fa fa-bell-o"></i><span class="bell-n" hidden></span></button>`;
  try{
    const s=await alertSummary();
    const n=el.querySelector('.bell-n'); if(s.total){n.hidden=false;n.textContent=s.total>99?'99+':s.total}
    el.querySelector('#bellBtn').onclick=e=>{e.stopPropagation();
      let d=document.getElementById('bellMenu'); if(d){d.remove();return}
      const {esc,tsName}=U(); d=document.createElement('div');d.id='bellMenu';d.className='user-menu bell-menu';
      d.innerHTML=`<div class="um-head"><b>Your alerts</b><span>${s.total} new matching show${s.total===1?'':'s'}</span></div>`+
        s.items.map(x=>`<div class="bm-a"><b>${esc(x.a.name)}</b> <small>${x.fresh.length} new · ${x.matches.length} upcoming</small>${x.fresh.slice(0,3).map(e=>`<a href="event.html?id=ts-${e.id}"><i class="fa fa-building-o"></i>${esc(tsName(e.name))}</a>`).join('')}</div>`).join('')+
        `<a href="alerts.html"><i class="fa fa-cog"></i>Manage alerts</a>`;
      el.style.position='relative'; el.appendChild(d);
    };
    // instant browser notifications (Pro), once per batch of new matches
    if(lim('instant') && 'Notification' in window && Notification.permission==='granted'){
      const key=s.items.map(x=>x.fresh.map(e=>e.id).join('.')).join('|');
      if(s.total && S.get('notifiedKey','')!==key){ S.set('notifiedKey',key); new Notification('Allura Events — new trade shows',{body:`${s.total} new show${s.total>1?'s':''} match your alerts`,icon:'assets/brand/apple-touch-icon.png'}); }
    }
  }catch(e){}
}
document.addEventListener('click',e=>{if(!e.target.closest('#hdrBell'))document.getElementById('bellMenu')?.remove()});

/* ---------- export helpers (used by the trade shows page) ---------- */
function exportCSV(list){
  requirePro('export',()=>{
    const cols=['name','start','end','city','country','venue','industries','organizer','website','cycle','status'];
    const q=v=>`"${String(v??'').replace(/"/g,'""')}"`;
    const csv=[cols.join(','),...list.map(e=>cols.map(c=>q(e[c])).join(',')).concat()].join('\r\n');
    dl(new Blob(['﻿'+csv],{type:'text/csv'}),'allura-trade-shows.csv'); U().toast(`Exported ${list.length.toLocaleString()} shows`);
  });
}
function exportICS(list){
  requirePro('export',()=>{
    const nd=d=>{const t=new Date(d+'T00:00:00Z');t.setUTCDate(t.getUTCDate()+1);return t.toISOString().slice(0,10).replace(/-/g,'')};
    const esc=s=>String(s||'').replace(/[\\;,]/g,m=>'\\'+m);
    const ev=list.filter(e=>e.precision==='day'&&e.start).map(e=>['BEGIN:VEVENT',`UID:allura-ts-${e.id}@allura-events`,`DTSTART;VALUE=DATE:${e.start.replace(/-/g,'')}`,`DTEND;VALUE=DATE:${nd(e.end||e.start)}`,`SUMMARY:${esc(e.name)}`,`LOCATION:${esc([e.venue,e.city,e.country].filter(Boolean).join(', '))}`,'END:VEVENT'].join('\r\n'));
    dl(new Blob([['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Allura Events//eventsPro//EN','X-WR-CALNAME:My trade shows (eventsPro)',...ev,'END:VCALENDAR'].join('\r\n')],{type:'text/calendar'}),'allura-my-trade-shows.ics');
    U().toast(`Calendar with ${ev.length.toLocaleString()} shows downloaded`);
  });
}
function dl(blob,name){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click()}

/* global click hooks */
document.addEventListener('click',e=>{
  const c=e.target.closest('[data-cmp]'); if(c){e.preventDefault();e.stopPropagation();toggleCompare(c.dataset.cmp);return}
  const b=e.target.closest('[data-boost]'); if(b){e.preventDefault();e.stopPropagation();boostModal({kind:b.dataset.boostKind||'event',id:b.dataset.boost,title:b.dataset.boostTitle||'your event'});return}
  const u=e.target.closest('[data-upgrade]'); if(u){e.preventDefault();paywall(u.dataset.upgrade||'list')}
},true);
document.addEventListener('DOMContentLoaded',renderTray);

/* =================== PAGES =================== */
const tick = ok => ok?'<i class="fa fa-check ok"></i>':'<i class="fa fa-minus no"></i>';
PAGES.pro = () => {
  const t=tier(), s=sub();
  const row=(label,f,p,b)=>`<tr><td>${label}</td><td>${f}</td><td>${p}</td><td>${b}</td></tr>`;
  return `<section class="pro-hero"><div class="wrap"><div class="hero-eyebrow">Allura Events</div>
      <h1>events<em>Pro</em>.</h1><p>Every trade show on earth, unlocked. Alerts the moment a show in your industry is announced, side-by-side comparisons, a full-year calendar, and the front page for your own events.</p>
      ${t!=='free'?`<div class="pro-status"><i class="fa fa-diamond"></i> You’re on <b>${PLANS[t].name}</b>${s.trial?' (trial)':''} · renews ${new Date(s.renews).toLocaleDateString()} <button class="link-btn" id="cancelPlan" style="margin:0 0 0 12px">Cancel</button></div>`:''}
    </div></section>
    <div class="wrap">
    <section class="sec"><div class="sec-label">Plans</div><h2 class="sec-title">Pick your plan <span class="seg-toggle" id="billT"><button data-b="m" class="on">Monthly</button><button data-b="y">Yearly <small>−20%</small></button></span></h2>
      <div class="plans">${Object.entries(PLANS).map(([k,p])=>`<div class="plan ${k==='pro'?'hot':''} ${k===t?'current':''}">${k==='pro'?'<span class="plan-tag">Most popular</span>':''}
        <h3>${k==='free'?'Free':k==='pro'?'events<b>Pro</b>':'events<b>Pro</b> Business'}</h3><p>${p.blurb}</p>
        <div class="plan-price"><b data-m="$${p.m}" data-y="$${p.y}">$${p.m}</b><span data-m="/month" data-y="/year">/month</span></div>
        <ul>${(k==='free'?['50 results per search','10 show detail pages / month','This month + next on the calendar','1 weekly alert','Save events & add to calendar']
              :k==='pro'?['Unlimited trade shows & details','Full-year calendar','Unlimited instant alerts','Compare up to 4 shows','CSV & calendar-feed export','“New this week” early access']
              :['Everything in eventsPro','2 front-page boosts every month','Sponsored pin on Trade Shows','Organiser analytics (views, saves)','Verified organiser badge','Priority support']).map(x=>`<li><i class="fa fa-check"></i>${x}</li>`).join('')}</ul>
        ${k===t?'<button class="btn btn-outline btn-block" disabled>Current plan</button>':k==='free'?'<a class="btn btn-outline btn-block" href="tradeshows.html">Keep browsing</a>':`<button class="btn ${k==='pro'?'btn-primary':'btn-outline'} btn-block" data-buy="${k}">Start 7-day free trial ↗</button>`}</div>`).join('')}</div></section>
    <section class="sec" style="padding-top:0"><div class="sec-label">Compare</div><h2 class="sec-title">What’s included</h2>
      <div class="tbl-wrap"><table class="pro-tbl"><thead><tr><th></th><th>Free</th><th>events<b>Pro</b></th><th>Business</th></tr></thead><tbody>
      ${row('Trade shows you can see per search','50','Unlimited','Unlimited')}${row('Show detail pages','10 / month','Unlimited','Unlimited')}${row('Calendar range','2 months','Full year+','Full year+')}
      ${row('Personalised alerts','1 · weekly','Unlimited · instant','Unlimited · instant')}${row('Compare shows side by side',tick(0),tick(1),tick(1))}${row('CSV + calendar-feed export',tick(0),tick(1),tick(1))}
      ${row('Front-page boosts included','—','—','2 / month')}${row('Organiser analytics',tick(0),tick(0),tick(1))}</tbody></table></div></section>
    <section class="sec tone-light boost-sec" id="boost"><div class="wrap"><div class="sec-label">Advertise</div><h2 class="sec-title">Put your event on the front page</h2>
      <p class="lead-p">Boost any event you’ve created — or a trade show you exhibit at — into the homepage Spotlight or to the top of every trade-show search. Placements are labelled “Sponsored”.</p>
      <div class="boost-cards">${BOOSTS.map(o=>`<div class="boost-card"><b>$${o.price}</b><h3>${o.name}</h3><p>${o.desc}</p><span>${o.days} days</span></div>`).join('')}</div>
      <div id="boostPick" class="boost-pick"></div></div></section>
    <section class="sec faq"><div class="sec-label">FAQ</div><h2 class="sec-title">Questions</h2>
      ${[['Can I cancel anytime?','Yes. Cancel from this page and you keep Pro until the end of the period you paid for.'],['What counts as a “show detail page”?','Opening a trade show’s full page (description, website, organiser). Browsing lists and the calendar doesn’t count.'],['How do alerts reach me?','In the bell at the top of the site, and as browser notifications if you allow them. Email delivery switches on once a mail service is connected.'],['How are boosts shown?','In the Spotlight row under the homepage hero and pinned above trade-show results, always marked “Sponsored”.'],['Is payment live?','Not yet — this is demo mode. Activating a plan unlocks it in this browser without charging anything. Connect Stripe (or similar) to bill for real.']].map(f=>`<details><summary>${f[0]}</summary><p>${f[1]}</p></details>`).join('')}</section></div>`;
};
PAGES.pro.after = async () => {
  const {$,$$,esc,store,L}=U();
  let bill='m';
  $$('#billT [data-b]').forEach(b=>b.onclick=()=>{bill=b.dataset.b;$$('#billT [data-b]').forEach(x=>x.classList.toggle('on',x===b));$$('[data-m]').forEach(x=>x.textContent=x.dataset[bill])});
  $$('[data-buy]').forEach(b=>b.onclick=()=>checkout(b.dataset.buy,bill));
  $('#cancelPlan')&&($('#cancelPlan').onclick=cancelPlan);
  const mine=store.get('created',[]);
  const act=boosts();
  $('#boostPick').innerHTML=`<div class="bp-head"><b>Boost one of your events</b>${act.length?`<span>${act.length} boost${act.length>1?'s':''} running</span>`:''}</div>
    ${mine.length?mine.map(e=>`<div class="ticket-row"><div><b>${esc(e.title)}</b><span>${esc(e.cityName)} · ${new Date(e.date).toLocaleDateString()}</span></div><button class="btn btn-primary" data-boost="${e.id}" data-boost-title="${esc(e.title)}">Boost ↗</button></div>`).join('')
      :`<p style="margin:0;color:rgba(11,11,11,.6)">You haven’t created an event yet. <a href="${L.create}" style="color:var(--accent)">Create one</a>, then boost it here — or open any trade show and choose “Promote this show”.</p>`}
    ${act.map(b=>`<div class="ticket-row"><div><b>🚀 ${esc(b.title)}</b><span>${BOOSTS.find(o=>o.id===b.pkg)?.name} · until ${new Date(b.until).toLocaleDateString()}</span></div></div>`).join('')}`;
  if(location.hash==='#boost') setTimeout(()=>$('#boost').scrollIntoView(),50);
};

PAGES.alerts = () => `<div class="page-hero"><div class="wrap"><h1>My alerts</h1><p>Tell us what you’re looking for — industries, places, keywords — and we’ll flag every new trade show that matches as soon as the daily scan finds it.</p></div></div>
  <div class="wrap" style="padding-bottom:80px"><div class="alerts-grid"><form class="card-box" id="alertForm">
    <h3 style="font-size:20px;margin-bottom:16px">New alert</h3>
    <div class="field"><label>Name</label><input id="aName" required placeholder="e.g. Packaging shows in Europe"></div>
    <div class="field"><label>Industries</label><select id="aInd" multiple size="6"></select><small style="color:var(--muted)">Ctrl/⌘-click to pick several. Leave empty for all.</small></div>
    <div class="row2"><div class="field"><label>Country</label><select id="aCountry"><option value="">Any country</option></select></div><div class="field"><label>City</label><input id="aCity" placeholder="Any city"></div></div>
    <div class="field"><label>Keywords (comma separated)</label><input id="aKw" placeholder="expo, robotics, food"></div>
    <div class="row2"><div class="field"><label>How often</label><select id="aFreq"><option value="weekly">Weekly digest</option><option value="daily">Daily</option><option value="instant">Instant (eventsPro)</option></select></div>
      <div class="field"><label>Deliver to</label><div class="chk"><label><input type="checkbox" checked disabled> In-site bell</label><label><input type="checkbox" id="aBrowser"> Browser notifications</label><label><input type="checkbox" id="aEmail"> Email <small>(needs mail service)</small></label></div></div></div>
    <div id="aPreview" class="a-preview"></div>
    <button class="btn btn-primary btn-lg">Save alert</button></form>
    <div id="alertList"></div></div></div>`;
PAGES.alerts.after = async () => {
  const {$,esc,toast,loadTradeshows,tsRow,requireAuth}=U();
  const d=await loadTradeshows().catch(()=>({events:[]}));
  const cnt={},ccnt={}; d.events.forEach(e=>{(e.industries||'').split(', ').filter(Boolean).forEach(i=>cnt[i]=(cnt[i]||0)+1); e.country&&(ccnt[e.country]=(ccnt[e.country]||0)+1)});
  $('#aInd').innerHTML=Object.entries(cnt).sort((a,b)=>b[1]-a[1]).map(([k,n])=>`<option value="${esc(k)}">${esc(k)} (${n})</option>`).join('')||'<option disabled>Industries appear as the scan enriches shows</option>';
  $('#aCountry').innerHTML+=Object.entries(ccnt).sort((a,b)=>b[1]-a[1]).map(([k,n])=>`<option value="${esc(k)}">${esc(k)} (${n})</option>`).join('');
  const read=()=>({name:$('#aName').value.trim()||'My alert',industries:[...$('#aInd').selectedOptions].map(o=>o.value),countries:$('#aCountry').value?[$('#aCountry').value]:[],city:$('#aCity').value.trim(),kw:$('#aKw').value.trim(),freq:$('#aFreq').value,channels:{inapp:true,browser:$('#aBrowser').checked,email:$('#aEmail').checked}});
  const preview=()=>{const m=alertMatches(read(),d.events);$('#aPreview').innerHTML=`<b>${m.length.toLocaleString()}</b> upcoming shows match right now${m.length?':':''}${m.slice(0,3).map(tsRow).join('')}`};
  ['#aInd','#aCountry','#aCity','#aKw'].forEach(s=>$(s).addEventListener('input',preview)); preview();
  $('#aFreq').onchange=()=>{if($('#aFreq').value==='instant'&&!lim('instant')){$('#aFreq').value='weekly';paywall('instant')}};
  $('#aBrowser').onchange=async()=>{if($('#aBrowser').checked&&'Notification' in window&&Notification.permission!=='granted'){const p=await Notification.requestPermission();if(p!=='granted'){$('#aBrowser').checked=false;toast('Browser notifications were blocked','fa-info-circle')}}};
  const draw=()=>{const l=alerts();
    $('#alertList').innerHTML=`<h3 style="font-size:20px;margin-bottom:14px">Your alerts <small style="color:var(--muted);font-size:13px">${l.length} of ${lim('alerts')===Infinity?'unlimited':lim('alerts')}</small></h3>`+(l.length?l.map(a=>{const m=alertMatches(a,d.events),f=m.filter(e=>isNew(e,a));return `<div class="alert-card"><div class="ac-top"><b>${esc(a.name)}</b><span class="ac-freq">${a.freq}</span></div>
      <div class="ac-meta">${[a.industries?.join(', '),a.countries?.join(', '),a.city,a.kw&&'“'+a.kw+'”'].filter(Boolean).map(esc).join(' · ')||'All trade shows'}</div>
      <div class="ac-stats"><span><b>${m.length.toLocaleString()}</b> upcoming</span><span><b>${f.length}</b> new since last check</span></div>
      ${f.slice(0,3).map(tsRow).join('')}
      <div class="ac-act"><a class="btn btn-outline" href="tradeshows.html?q=${encodeURIComponent(a.kw||'')}${a.countries?.[0]?'&country='+encodeURIComponent(a.countries[0]):''}${a.city?'&city='+encodeURIComponent(a.city):''}${a.industries?.[0]?'&industry='+encodeURIComponent(a.industries[0]):''}">View matches</a><button class="btn btn-outline" data-seen="${a.id}">Mark seen</button><button class="btn btn-outline" data-del="${a.id}"><i class="fa fa-trash-o"></i></button></div></div>`}).join(''):'<div class="empty"><i class="fa fa-bell-slash-o"></i>No alerts yet.</div>');
    document.querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>{S.set('alerts',alerts().filter(a=>a.id!==b.dataset.del));draw();U().renderHeader()});
    document.querySelectorAll('[data-seen]').forEach(b=>b.onclick=()=>{S.set('alerts',alerts().map(a=>a.id===b.dataset.seen?{...a,lastChecked:new Date().toISOString()}:a));draw();U().renderHeader()});
  };
  draw();
  $('#alertForm').onsubmit=e=>{e.preventDefault();requireAuth(()=>{
    if(alerts().length>=lim('alerts')) return paywall('alerts');
    const a={...read(),id:'a'+Date.now(),created:new Date().toISOString()}; S.set('alerts',[...alerts(),a]);
    toast('Alert saved — we’ll flag new matches in the bell'); e.target.reset(); preview(); draw(); U().renderHeader();
  })};
};

PAGES.compare = () => `<div class="page-hero"><div class="wrap"><h1>Compare shows</h1><p>Line up to four trade shows side by side — dates, venues, industries, organisers and where each is listed.</p></div></div>
  <div class="wrap" style="padding-bottom:80px"><div class="cmp-add"><div class="ts-search"><i class="fa fa-search"></i><input id="cmpQ" placeholder="Add a trade show to compare…" autocomplete="off"></div><div id="cmpSug" class="cmp-sug"></div></div><div id="cmpBody"></div></div>`;
PAGES.compare.after = async () => {
  const {$,esc,qs,loadTradeshows,tsName,tsDetail}=U();
  const d=await loadTradeshows().catch(()=>({events:[]}));
  if(qs.get('ids')) cmp.set(qs.get('ids').split(',').map(Number).filter(Boolean).slice(0,4));
  const draw=async()=>{
    const ids=cmp.get(); history.replaceState(0,'','compare.html'+(ids.length?'?ids='+ids.join(','):''));
    const list=ids.map(id=>d.events.find(e=>e.id===id)).filter(Boolean);
    if(!list.length){$('#cmpBody').innerHTML='<div class="empty"><i class="fa fa-columns"></i>Pick shows with the <b>⇄ Compare</b> button on the Trade Shows page, or search above.</div>';return}
    await Promise.all(list.map(async e=>{if(!e._det){Object.assign(e,await tsDetail(e.id));e._det=1}}));
    const days=e=>e.precision==='day'&&e.start?Math.round((new Date((e.end||e.start)+'T00:00:00')-new Date(e.start+'T00:00:00'))/864e5)+1:null;
    const until=e=>e.start?Math.max(0,Math.ceil((new Date(e.start+'T00:00:00')-new Date())/864e5)):null;
    const rows=[['Dates',e=>e.precision==='month'?e.start.slice(0,7)+' (exact dates TBA)':`${e.start}${e.end&&e.end!==e.start?' → '+e.end:''}`],['Length',e=>days(e)?days(e)+' day'+(days(e)>1?'s':''):'—'],['Starts in',e=>until(e)!=null?until(e)+' days':'—'],
      ['City',e=>esc(e.city||'—')],['Country',e=>esc(e.country||'—')],['Venue',e=>esc(e.venue||'—')],['Industries',e=>esc(e.industries||'—')],['Held',e=>esc(e.cycle||'—')],['Organiser',e=>esc(e.organizer||'—')],
      ['About',e=>esc((e.description||'—').slice(0,180))],['Website',e=>e.website?`<a href="${esc(e.website)}" target="_blank" rel="noopener noreferrer" style="color:var(--accent)">Visit ↗</a>`:'—'],['Listed on',e=>U().tsShownSources(e).map(s=>`<a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.label)}</a>`).join(', ')||'—']];
    $('#cmpBody').innerHTML=`<div class="tbl-wrap ${lim('compare')?'':'locked'}"><table class="pro-tbl cmp-tbl"><thead><tr><th></th>${list.map(e=>`<th><a href="event.html?id=ts-${e.id}">${esc(tsName(e.name))}</a><button class="cmp-x" data-rm="${e.id}" aria-label="Remove">×</button></th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr><td>${r[0]}</td>${list.map(e=>`<td>${r[1](e)}</td>`).join('')}</tr>`).join('')}</tbody></table>
      ${lim('compare')?'':`<div class="lock-over"><div><div class="pw-badge">events<b>Pro</b></div><h3>Compare is an eventsPro feature</h3><p>See every detail side by side and decide which shows are worth the trip.</p><button class="btn btn-primary btn-lg" data-upgrade="compare">Unlock with eventsPro ↗</button></div></div>`}</div>`;
    document.querySelectorAll('[data-rm]').forEach(b=>b.onclick=()=>{cmp.set(cmp.get().filter(x=>x!==+b.dataset.rm));draw()});
  };
  const q=$('#cmpQ'); q.oninput=()=>{const v=q.value.trim().toLowerCase();$('#cmpSug').innerHTML=v.length<2?'':d.events.filter(e=>e.name.toLowerCase().includes(v)).slice(0,8).map(e=>`<button data-add="${e.id}">${esc(tsName(e.name))}<small>${e.start||''} · ${esc(e.city||'')}</small></button>`).join('');
    document.querySelectorAll('[data-add]').forEach(b=>b.onclick=()=>{const l=cmp.get();if(l.length>=4)return U().toast('You can compare up to 4 shows','fa-info-circle');if(!l.includes(+b.dataset.add))cmp.set([...l,+b.dataset.add]);q.value='';$('#cmpSug').innerHTML='';draw()})};
  draw();
};

window.AEPRO = { PLANS, LIMITS, BOOSTS, tier, isPro, lim, planName, canView, viewsLeft, paywall, requirePro, checkout, boostModal, boostedIds, renderSpotlight, toggleCompare, compareIds:()=>cmp.get(), renderTray, renderBell, exportCSV, exportICS, alertMatches };
})();
