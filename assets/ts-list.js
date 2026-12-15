/* Allura Events — the full trade show list, kept off the page.
   The list is ~78,000 shows (19 MB of JSON). Reading, filtering and counting it on the page itself froze scrolling and
   typing for a second or more on slower devices, so it lives here, in a Web Worker: the page asks for what it is about to
   show (one page of results, a few suggestions, some shows by id) and gets only that back.
   One file, two ways in: new Worker('assets/ts-list.js'), or a plain <script> that gives the page window.TSList — the
   Trade Shows page uses that for the first cards, and a browser without workers for everything (app.js, tsConnect).
   Records stay in the compact form of data/tradeshows/l-NNN.json (written by tradeshow-scanner/lib/export.mjs);
   app.js turns the few it receives into show objects (tsDecode). */
(function(root){
'use strict';
const p2 = n => String(n).padStart(2,'0');
const dayKey = d => d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate());
const today = () => dayKey(new Date());
/* one key for every way a city is written: "São Paulo (SP)", "Sao Paulo", the old address "sao-paulo"; "St. Louis", "st-louis" */
const CITY = new Map();
const cityKey = c => { c=String(c||''); let k=CITY.get(c); if(k===undefined) CITY.set(c,k=fold(c.split(/[,(]/)[0]).replace(/[^\p{L}\p{N}]+/gu,' ').trim()||c.trim().toLowerCase()); return k; };

/* a show leaves the list once it's over: after its last day, or after the month when only the month is known */
const live = (x,tk) => !x.s || (x.p==='m' ? x.s.slice(0,7)>=tk.slice(0,7) : (x.e||x.s)>=tk);

/* Duration filter (?dur=): how many days a show runs. Any number works in the address: ?dur=60 (exactly 60 days),
   ?dur=30-60 (30 to 60), ?dur=60up (60 or more). Separate-dates listings count their next day or block;
   "multi" keeps only listings held on several separate dates. Shows with only a month known have no duration. */
const durRange = v => { let m;
  if((m=/^(\d+)$/.exec(v))) return [+m[1],+m[1]];
  if((m=/^(\d+)-(\d+)$/.exec(v))) return [Math.min(+m[1],+m[2]),Math.max(+m[1],+m[2])];
  if((m=/^(\d+)(?:up|\+)$/.exec(v))) return [+m[1],Infinity];
  return null; };
const days = x => x.p!=='m'&&x.s ? Math.round((Date.parse((x.e||x.s)+'T00:00:00Z')-Date.parse(x.s+'T00:00:00Z'))/864e5)+1 : 0;

/* categories (made by tradeshow-scanner/lib/categories.mjs): a record's "in" holds 1-3 of them, the main one first; "ev" marks a
   local event (concert, class, party...) rather than a trade show. These two filter choices cover everything that is, or is not,
   a trade show. "tp" holds the sources' own labels, which older links and alerts may still carry. */
const CAT_KIND = {'Trade shows & conferences':false,'Local events':true};
const has = (s,v) => !!s && s.split(', ').includes(v);
const inCat = (x,v) => v in CAT_KIND ? !!x.ev===CAT_KIND[v] : has(x.in,v)||has(x.tp,v);

/* words are compared without capitals, accents and the kind of apostrophe: "sao paulo" finds São Paulo, "new year's" New Year’s.
   Some names also come with HTML codes in them (&rsquo;) */
const fold = s => { s=String(s||'').toLowerCase(); return /[&\u0080-\uffff]/.test(s) ? s.replace(/&amp;/g,'&').replace(/&(?:[lr]squo|apos|#0?39|#821[67]);|[‘’]/g,"'").replace(/ø/g,'o').replace(/ł/g,'l').normalize('NFD').replace(/[\u0300-\u036f]/g,'') : s; };
/* what the search boxes look through; kept after the first search so typing on stays quick */
const HAY = new WeakMap();
const hay = x => { let h=HAY.get(x); if(h===undefined) HAY.set(x,h=fold(`${x.n} ${x.ci||''} ${x.co||''} ${x.v||''} ${x.in||''} ${x.tp||''} ${x.o||''}`)); return h; };

/* A search finds what has it word for word, or has all its words in any order: "boat miami", "automotive germany". With several words each
   has to start a word, or the "it" of "it expo" would find every capital city (Chinese, Japanese and Thai don't part their words).
   The same rule as finder() in app.js */
const words = q => fold(q).split(/[^\p{L}\p{M}\p{N}']+/u).filter(Boolean);
const atWord = (w,end='') => new RegExp((/[\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}\p{sc=Thai}]/u.test(w)?'':'(?:^|[^\\p{L}\\p{N}])')+w+end,'u');
function finder(q){
  const s=fold(q).trim().replace(/\s+/g,' '), ws=words(q), at=ws.map(w=>atWord(w)); if(!s) return null;
  return h => h.includes(s) || (ws.length>1 ? ws.every((w,i)=>h.includes(w)&&at[i].test(h)) : ws.length===1&&h.includes(ws[0]));
}
/* shows that overlap the window [from,to] at all (a month-only date counts as the whole month) */
const inWin = (x,win) => !!x.s && x.s<=win[1] && (x.p==='m'?x.s.slice(0,7)+'-31':(x.e||x.s))>=win[0];

/* f: the Trade Shows page's filters; f.rule: a saved alert, for its "View matches". win: [from,to] when a date window is set */
function matcher(f,win){
  const q=finder(f.q), ck=cityKey(f.city), range=f.dur&&f.dur!=='multi'?durRange(f.dur):null, rule=f.rule?alertOk(f.rule):null;
  return x => {
    if(win&&!inWin(x,win)) return false;
    if(ck&&cityKey(x.ci)!==ck) return false;
    if(f.country&&x.co!==f.country) return false;
    if(f.industry&&!inCat(x,f.industry)) return false;
    if(f.source&&!(x.so||[]).some(s=>s[0]===f.source)) return false;
    if(f.month&&!(x.s||'').startsWith(f.month)) return false;
    if(f.calendar&&!(x.so||[]).some(s=>s[3]===f.calendar)) return false;
    if(f.dur==='multi'){ if(!(x.dt&&x.dt.length>1||(x.dn||0)>1)) return false; }
    else if(range){ const n=days(x); if(!n||n<range[0]||n>range[1]) return false; }
    if(rule&&!rule(x)) return false;
    if(q&&!q(hay(x))) return false;
    return true;
  };
}

/* one page of the Trade Shows list. With a date window, shows that start inside it come first and the ones that began
   earlier and are still on go last; without one, shows already under way lead the list.
   cap: how many results the visitor's plan shows. boosted: ids pinned on top when they match the filters.
   whole: {count,running,local,months} of the full list, when `all` is only its beginning (the first-page file). */
function list(all,{f={},win=null,per=24,page=1,cap=Infinity,boosted=[],whole=null}){
  const tk=today(), hit=all.filter(matcher(f,win));
  const early=win?x=>!!x.s&&x.s<win[0]:x=>x.p!=='m'&&!!x.s&&x.s<tk&&(x.e||x.s)>=tk;
  const run=[], rest=[]; for(const x of hit) (early(x)?run:rest).push(x);
  const ordered=win?rest.concat(run):run.concat(rest), total=whole?whole.count:ordered.length, avail=Math.min(total,cap);
  const pages=Math.max(1,Math.ceil(avail/per)); page=Math.min(Math.max(1,Math.round(page)||1),pages);
  const month=x=>x.s?x.s.slice(0,7):'tba';
  const rows=ordered.slice((page-1)*per,Math.min(page*per,avail)).map(x=>({x,g:early(x)?'running':month(x)}));
  const months={}; for(const r of rows) if(r.g!=='running') months[r.g]=0;   // the headings on this page and how many shows each month has
  if(whole) for(const m in months) months[m]=whole.months[m]||0;
  else for(const x of rest){ const m=month(x); if(m in months) months[m]++; }
  return {total,running:whole?whole.running:run.length,local:whole?whole.local:hit.filter(x=>x.ev).length,page,pages,avail,rows,months,
    boosted:boosted.map(id=>hit.find(x=>x.i==id)).filter(Boolean),
    locked:total>cap&&page===pages?ordered.slice(cap,cap+3):[]};
}

/* the filter menus, most shows first: countries and cities [name, shows]; categories in two groups [the group's own choice, shows,
   [[category, shows]...]], what fits no category last; months in order, without the shows already under way (the same number as
   their heading in the list). tradeshow-scanner writes the same four into tradeshows-first.json (lib/first-page.mjs) */
function menus(all){
  const tk=today(), count=vs=>{ const c=new Map(); for(const v of vs) if(v) c.set(v,(c.get(v)||0)+1); return [...c].sort((a,b)=>b[1]-a[1]); };
  const cities=new Map(); for(const x of all){ if(!x.ci) continue; const k=cityKey(x.ci), n=x.ci.split(/[,(]/)[0].trim(), o=cities.get(k)||cities.set(k,[0,new Map()]).get(k); o[0]++; o[1].set(n,(o[1].get(n)||0)+1); }   // named the way most of its shows write it
  const other=([k])=>k.startsWith('Other ')?1:0;
  return {co:count(all.map(x=>x.co)), ci:[...cities.values()].map(([n,as])=>[[...as].sort((a,b)=>b[1]-a[1])[0][0],n]).sort((a,b)=>b[1]-a[1]).slice(0,400),
    in:Object.keys(CAT_KIND).map(g=>{ const l=all.filter(x=>inCat(x,g)); return [g,l.length,count(l.flatMap(x=>(x.in||'').split(', '))).sort((a,b)=>other(a)-other(b))]; }),
    mo:count(all.map(x=>x.s&&!(x.p!=='m'&&x.s<tk)&&x.s.slice(0,7)>=tk.slice(0,7)?x.s.slice(0,7):'')).sort((a,b)=>a[0]<b[0]?-1:1)};
}

/* site search and search boxes: the shows the Trade Shows page finds for q (name: only those with it in their name). First the ones
   with every word in their name, then those with a word in it that starts that way, then the rest; each in date order. sort 'date':
   all in date order. local: how many of them are local events */
function search(all,{q='',n=12,name=false,win=null,sort=''}){
  const ok=finder(q), ws=words(q), whole=ws.map(w=>atWord(w,'(?![\\p{L}\\p{N}])')), start=ws.map(w=>atWord(w)), found=[[],[],[]]; let total=0, local=0;
  for(const x of all){
    if(win&&!inWin(x,win)) continue;
    if(ok&&!ok(name?fold(x.n):hay(x))) continue;
    total++; if(x.ev) local++;
    const nm=fold(x.n), r=sort==='date'||found[0].length>=n?2:whole.every(t=>t.test(nm))?0:start.every(t=>t.test(nm))?1:2;
    if(found[r].length<n) found[r].push(x);
  }
  return {total,local,shows:found.flat().slice(0,n)};
}

/* alerts (pro.js): for each alert, how many shows match, how many of those are new since it was last looked at, and a few to show */
function alertOk(a){
  const kw=fold(a.kw).split(',').map(s=>s.trim()).filter(Boolean), city=cityKey(a.city);
  return x => {
    if(a.industries&&a.industries.length&&!a.industries.some(i=>has(x.in,i)||has(x.tp,i))) return false;
    if(a.countries&&a.countries.length&&!a.countries.includes(x.co)) return false;
    if(city&&!cityKey(x.ci).startsWith(city)) return false;
    if(kw.length){ const h=fold(x.n+' '+(x.in||'')+' '+(x.tp||'')); if(!kw.some(k=>h.includes(k))) return false; }
    return true;
  };
}
function alerts(all,{list:as=[],n=3}){
  return as.map(a=>{ const m=all.filter(alertOk(a)), since=String(a.lastChecked||a.created||'9').slice(0,10), fresh=m.filter(x=>x.f&&x.f>since);
    return {total:m.length,first:m.slice(0,n),fresh:fresh.length,news:fresh.slice(0,n),freshIds:fresh.map(x=>x.i)}; });
}

const byIds = (all,{ids=[]}) => { const want=new Set(ids.map(Number)), got=new Map(); for(const x of all) if(want.has(x.i)) got.set(x.i,x); return ids.map(i=>got.get(+i)).filter(Boolean); };

/* ---------- getting the list ----------
   It comes in pieces of 5000 shows (data/tradeshows/l-000.json…) that download side by side. Every piece is also kept in this
   browser (Cache Storage, one data version at a time), so a repeat visit has nothing to download; when the scanner has written
   a newer version since, the saved one answers right away and the newer one replaces it once it's in.
   Piece addresses carry the version (?v=), so a site update that leaves the data alone never makes anyone download it again. */
const STORE='ae-tradeshows';
let LIST=null, opening=null, tell=()=>{};
const pieceUrl = (base,k,v) => `${base}data/tradeshows/l-${String(k).padStart(3,'0')}.json?v=${encodeURIComponent(v)}`;
const openStore = async () => { try{ return root.caches?await root.caches.open(STORE):null; }catch(e){ return null; } };
async function saved(base,s){
  if(!s||!s.v||!s.chunks) return null;
  const c=await openStore(); if(!c) return null;
  const rs=await Promise.all(Array.from({length:s.chunks},(_,k)=>c.match(pieceUrl(base,k,s.v))));
  return rs.some(r=>!r)?null:(await Promise.all(rs.map(r=>r.json()))).flat();
}
async function download(base,s){
  const store=openStore(); let kept=0;
  const keep=async(u,copy)=>{ const c=await store; if(!c) return; await c.put(u,copy);
    if(++kept<s.chunks) return;
    tell({event:'saved',v:s.v,chunks:s.chunks});   // a complete version is in: the page notes which, and older pieces go
    const tag='v='+encodeURIComponent(s.v); for(const q of await c.keys()) if(!q.url.endsWith(tag)) c.delete(q); };
  const parts=await Promise.all(Array.from({length:s.chunks},async(_,k)=>{ const u=pieceUrl(base,k,s.v), r=await fetch(u);
    if(!r.ok) throw new Error('trade show list: '+r.status);
    keep(u,r.clone()).catch(()=>{}); return r.json(); }));
  return parts.flat();
}
/* ctx: {base: the site's address, now: {v,chunks} the newest version, old: {v,chunks} the one saved in this browser} */
function open(ctx){
  return opening||(opening=(async()=>{
    const use=l=>{ const tk=today(); LIST=l.filter(x=>live(x,tk)); };
    const had=await saved(ctx.base,ctx.old).catch(()=>null);
    if(had){ use(had);
      if(ctx.now&&ctx.now.v&&ctx.now.v!==ctx.old.v) download(ctx.base,ctx.now).then(l=>{ use(l); tell({event:'newer'}); }).catch(()=>{});
      return; }
    if(!ctx.now||!ctx.now.chunks) throw new Error('trade show list: no version to load');
    use(await download(ctx.base,ctx.now));
  })().catch(e=>{ opening=null; throw e; }));
}

const OPS={open:()=>({count:LIST.length}),list,menus,search,alerts,ids:byIds};
/* m: {id, op, arg, ctx} -> reply({id, result}) or reply({id, error}). Also reply({event}) when the list changes by itself */
async function handle(m,reply){
  tell=reply;
  try{ await open(m.ctx); reply({id:m.id,result:OPS[m.op](LIST,m.arg||{})}); }
  catch(e){ reply({id:m.id,error:String(e&&e.message||e)}); }
}
if(typeof document==='undefined') root.onmessage=e=>handle(e.data,r=>root.postMessage(r));
else root.TSList={handle,list,menus,live,durRange,cityKey,CAT_KIND};
})(self);
