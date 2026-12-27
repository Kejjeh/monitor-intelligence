'use strict';
const $=id=>document.getElementById(id);
const fmt=n=>n.toLocaleString('en-US');
const e=x=>String(x??'').replace(/[&<>"']/g,t=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[t]));
const cash=n=>n?'$'+n.toFixed(2):'—';
const num=(n,d=2)=>n==null?'—':n.toFixed(d);
const pct=n=>n==null?'—':num(n,1)+'%';
const link=(url,label)=>/^https:\/\//.test(url)?`<a target="_blank" rel="noopener noreferrer" href="${e(url)}">${e(label)} ↗</a>`:'';
const today=new Date().toISOString().slice(0,10);
const age=s=>(Date.parse(today)-Date.parse(s.date))/86400000;
const current=s=>s.price&&!s.failed&&(!s.end||s.end>=today)&&age(s)<=(s.feed?3:7)&&age(s)>=-1;
const tag=s=>s.missing?'Missing from feed':s.failed?'Last good check':s.end&&s.end<today?'Expired':s.stock===false?'Out of stock':s.price&&!current(s)?'Historical':s.feed?'Automatic':s.price?'Snapshot':'Review source';
const date=d=>new Date(d+'T00:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'UTC'});
const norm=s=>s.toLowerCase().replace(/[^a-z0-9]/g,'');
const names=a=>e(a.b+' '+a.m);
const resolution=a=>e(a.r.replace('x',' × '));
const rate=a=>a.h?e(a.h)+' Hz':'—';
let db,all,view='explore',selected,tab='Prices',compare=[],filtered=[],page=0,chart=false,metric='score',prior=50,artId=0;
const get=id=>all.find(a=>a.id===id);
const pageSize=12;
const keys=['q','size','panel','res','cost','hz','kind','wide','labtest','multi','priced','sort'];
const read=k=>$(k).type==='checkbox'?$(k).checked:$(k).value;
function set(k,v){if($(k).type==='checkbox')$(k).checked=!!v;else $(k).value=v||''}
function setup(a){
  a.sources??=[];a.links??=[];
  [a.x,a.y]=a.r.split('x').map(Number);
  a.ppi=Math.hypot(a.x,a.y)/a.s;
  a.deal=a.sources.filter(current).sort((x,y)=>x.price-y.price)[0];
  a.price=a.deal?.price;
  a.tests=a.links.filter(x=>x[0]==='Test').length;
  a.search=[a.b,a.m,a.b+a.m,a.asin,a.alias,a.upc,...(a.codes||[]),...(a.related||[]).map(id=>db.models.find(t=>t.id===id)?.upc),a.id,a.p,a.r,...a.sources.map(s=>s.url.split('/').pop())].filter(Boolean).map(norm);
  Object.assign(a,blend(a.sources,prior));
  return a;
}
function picture(a,large=false){
  const id='s'+ ++artId;
  const color=[['#2739a1','#f0708b','#ffd49e','#7c5cb2','#2c3689','#101d53'],['#003457','#009cae','#abf8dd','#36869a','#125577','#09254b'],['#321768','#ad52bc','#ffbd98','#8441b1','#471f87','#260e57'],['#153c9b','#3888ea','#baf4fa','#507fc7','#1a4994','#102957'],['#792c56','#ef604d','#ffdf83','#bb4742','#6e2a49','#311936']][a.i%5];
  const [top,mid,light,far,near,front]=color;
  const width=Math.min(large?278:67,(large?123:38)*a.x/a.y);
  return `<div class="device" aria-hidden="true" style="width:${width}px;max-width:100%"><div class="display" style="aspect-ratio:${a.x}/${a.y}"><svg viewBox="0 0 360 150" preserveAspectRatio="none"><defs><linearGradient id="${id}" x2="0" y2="1"><stop stop-color="${top}"/><stop offset=".53" stop-color="${mid}"/><stop offset=".74" stop-color="${light}"/><stop offset="1" stop-color="${near}"/></linearGradient></defs><path fill="url(#${id})" d="M0 0H360V150H0Z"/><ellipse cx="228" cy="76" rx="${24*2.4*a.y/a.x}" ry="24" fill="${light}"/><path fill="${far}" d="M0 86L42 55 72 62 81 57 160 92 194 81 214 87 249 67 270 73 310 51 360 76V107H0Z"/><path fill="${near}" d="M0 58L61 76 101 89 135 92 173 107H0ZM220 108L258 93 274 92 325 69 360 63V108Z"/><path fill="${front}" d="M0 78L74 101 99 103 122 112 171 119 84 124 0 150ZM360 86L295 103 258 112 304 115 230 124 146 127 120 132 0 138V150H360Z"/><path stroke="${light}" opacity=".75" stroke-width="2" d="M152 109h89m-70 4h39m-14 4h43m-52 5h27"/></svg></div><div class="stem"></div><div class="base"></div></div>`;
}
function matches(a){
  const [min,max]=read('size').split(',').map(Number);
  return read('q').trim().split(/\s+/).every(q=>a.search.some(t=>t.includes(norm(q))))&&
    (!max||a.s>=min&&a.s<=max)&&(!read('panel')||a.p.toLowerCase().includes(read('panel').toLowerCase()))&&
    (!read('res')||a.r===read('res'))&&(!read('cost')||a.price<= +read('cost'))&&
    (!read('hz')||a.h>= +read('hz'))&&(!read('kind')||(a.reg||'Curated')===read('kind'))&&
    (!read('wide')||a.x/a.y>2)&&(!read('labtest')||a.tests)&&(!read('multi')||a.parts?.length>1)&&(!read('priced')||a.price);
}
function saveState(){
  const p=new URLSearchParams();
  if(view==='market'&&new URLSearchParams(location.search).has('term'))p.set('term',new URLSearchParams(location.search).get('term'));
  if(view==='market')p.set('section',new URLSearchParams(location.search).get('section')||'Offers');
  for(const k of keys)if(read(k))p.set(k,read(k));
  if(selected)p.set('model',selected.id);
  if(compare.length)p.set('compare',JSON.stringify(compare));
  if(view==='lab')p.set('mode',mode);
  if(view!=='explore')p.set('view',view);
  if(chart)p.set('map',metric);
  if(prior!==50)p.set('prior',prior);
  if(tab!=='Prices')p.set('tab',tab);
  if(page)p.set('page',page);
  history.replaceState(null,'',location.pathname+'?'+p);
}
function update(reset=true){
  if(reset)page=0;
  filtered=all.filter(matches);
  const key=read('sort');
  if(key)filtered.sort((a,b)=>a[key]==null?b[key]==null?0:1:b[key]==null?-1:(a[key]-b[key])*(key==='price'?1:-1));
  page=Math.max(0,Math.min(page,Math.ceil(filtered.length/pageSize)-1));
  if(!filtered.includes(selected)){selected=filtered[0];tab='Prices'}
  render();
}
function render(){
  for(const k of ['explore','compare','lab','market','sources'])$(k).hidden=view!==k;
  document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('on',b.dataset.page===view));
  $('count').textContent=compare.length;
  if(view==='explore'){list();detail()}
  if(view==='compare')matrix();
  if(view==='market')marketView();
  if(view==='lab')labView();
  if(view==='sources')sources();
  saveState();
}
function list(){
  $('found').textContent=fmt(filtered.length)+' records';
  $('tableView').classList.toggle('on',!chart);$('plotView').classList.toggle('on',chart);
  $('pager').hidden=chart||filtered.length<=pageSize;
  const slice=filtered.slice(page*pageSize,(page+1)*pageSize);
  $('table').innerHTML=!slice.length?'<div class="empty">No matching models. Try fewer filters.</div>':chart?plot():`<div class="row head"><span></span><div>Monitor</div><div>Display</div><div>Refresh</div><div>Price seen</div><div title="Weighted adjusted rating out of five">Adjusted ★</div><span></span></div>`+slice.map(a=>`<div class="row ${a===selected?'active':''}" data-id="${e(a.id)}">
    <input type="checkbox" data-pick="${e(a.id)}" aria-label="Compare ${names(a)}" ${compare.includes(a.id)?'checked':compare.length>=4?'disabled':''}>
    <div class="name"><div class="thumb">${picture(a)}</div><div><button class="plain">${e(a.m)}</button><small>${e(a.b)}</small></div></div>
    <div><b>${a.s}″ · ${e(a.p==='-'?'Unknown':a.p)}</b><small>${resolution(a)}</small></div>
    <div>${rate(a)}<small>${Math.round(a.ppi)} PPI</small></div>
    <div><b class="amount">${cash(a.price)}</b><small>${a.deal?e(a.deal.v)+' · '+date(a.deal.date):a.reg?'Registry':'No recent quote'}</small></div>
    <div>${a.score?`<b>${num(a.score)}</b> <span class="star">★</span><small>${read('sort')==='low'&&a.low!=null?'Wilson '+pct(a.low):a.parts.length>1?a.parts.length+' stores':fmt(a.parts[0].n)+(a.sources.find(x=>x.written)&&!a.sources.some(x=>x.mean)?' written':' ratings')}</small>`:'—<small>'+(a.tests?'Test linked':'No ratings')+'</small>'}</div>
    <span class="chev">›</span></div>`).join('');
  $('pager').innerHTML=`Page ${page+1} of ${Math.ceil(filtered.length/pageSize)} <button data-move="-1" ${!page?'disabled':''}>Previous</button><button data-move="1" ${(page+1)*pageSize>=filtered.length?'disabled':''}>Next</button>`;
}
function plot(){
  const opts={score:'Adjusted stars',ppi:'Pixel density',s:'Diagonal in inches',h:'Refresh rate'};
  const f=frontier(filtered,metric).sort((a,b)=>a.x.price-b.x.price);
  const controls=`<div class="pair"><h3>Price vs.</h3><select aria-label="Chart metric" id="metric">${Object.entries(opts).map(([k,v])=>`<option value="${k}" ${metric===k?'selected':''}>${v}</option>`).join('')}</select></div>`;
  if(!f.length)return '<div class="pad">'+controls+'<p class="empty">No paired observations. Change metric or filters.</p></div>';
  const min=Math.max(0,Math.min(...f.map(o=>o.x[metric]))-(metric==='score'?.1:5)),max=Math.max(...f.map(o=>o.x[metric]))+(metric==='score'?.1:5);
  const end=Math.ceil(Math.max(...f.map(o=>o.x.price))/100)*100;
  const X=x=>55+x.price/end*575,Y=x=>300-(x[metric]-min)/(max-min)*265;
  const here=f.find(o=>o.x===selected);
  return `<div class="pad">${controls}<svg viewBox="0 0 660 350" class="chart" aria-label="Price versus ${opts[metric]}">
    ${[0,1,2,3,4].map(i=>`<path stroke="#d6e1ed" d="M55 ${300-66.25*i}H630"/><text x="44" y="${304-66.25*i}" text-anchor="end">${num(min+(max-min)*i/4,metric==='score'?2:0)}</text><text x="${55+575*i/4}" y="328" text-anchor="middle">$${end*i/4}</text>`).join('')}
    <polyline points="${f.filter(o=>!o.by).map(({x})=>X(x)+','+Y(x)).join(' ')}" stroke="#078476" stroke-width="2" stroke-dasharray="5 4" fill="none"/>
    ${f.map(({x,by})=>`<g class="point" data-id="${e(x.id)}" tabindex="0" role="button" aria-label="${names(x)}"><title>${names(x)} · ${cash(x.price)} · ${num(x[metric])}</title><circle cx="${X(x)}" cy="${Y(x)}" r="${x===selected?8:6}" stroke="${x===selected?'#172b55':'white'}" stroke-width="2" fill="${by?'#829feb':'#078476'}"/></g>`).join('')}</svg>
    <b class="positive">● Pareto frontier</b> · ${f.length} complete pairs · ${filtered.length-f.length} omitted
    <p class="note">${here?names(selected)+' · '+cash(selected.price)+' · '+num(selected[metric])+(here.by?' — '+names(here.by)+' matches or improves both axes, with at least one strict improvement.':' is on this frontier.'):'Choose a point.'} Lower prices and higher ${opts[metric].toLowerCase()} are favored. Only these two criteria count.</p>
    ${f.filter(o=>!o.by).map(({x})=>`<button class="plain" data-id="${e(x.id)}">${e(x.m)} · ${cash(x.price)}</button>`).join('')}</div>`;
}
function offers(a){
  const offers=a.sources.filter(s=>!s.written&&!s.subset);
  return (a.reg?`<h3>${e(a.reg)} record</h3><p>${e(a.alias)} · ${e(a.certified)}</p>
    ${a.ports?'<p>'+e(a.ports)+'</p>':''}${a.w?'<p>On mode · '+e(a.w)+' W</p>':''}
    ${a.upc?'<p>UPC · '+e(a.upc)+'</p>':''}${a.conflict?'<div class="note">Shared UPC across records. Verify the exact suffix.</div>':''}
    ${link(a.url,'Source record')}`:offers.length?offers.map(s=>`<div class="line"><div class="pair"><b>${link(s.url,s.v)}</b><b class="amount">${cash(s.price)}</b></div><small>${tag(s)} · ${s.date}${s.availability?` · ${e(s.availability)}`:""}${s.v==='Amazon'?' · '+e(a.asin):''}</small>
    ${s.past?.length?`<details><summary class="sub">${s.past.length} earlier price checks</summary>${s.past.slice().reverse().map(([d,p])=>`<small>${d} · ${cash(p)}</small>`).join('')}</details>`:''}</div>`).join(''):'<p>No linked offers yet.</p>')+
    (a.asin?`<p class="line">${link('https://keepa.com/product/1-'+a.asin,'Amazon price history on Keepa')}</p>`:'')+
    `<small>Check stock, seller, variant and final price at the store.</small>`+lookup(a);
}
function ratings(a){
  return (a.parts?`<div class="pair"><h3>Adjusted rating</h3><b>${num(a.score)} / 5</b></div>
    <small>${a.parts.map(p=>e(p.v)+' '+pct(100*p.share)).join(' · ')}</small>`:'<p>No buyer evidence linked.</p>')+
    a.sources.map(s=>{
      const t=stats(s,prior);
      if(!t)return '';
      return `<div class="line"><div class="pair"><b>${link(s.url,s.v)}</b>${num(t.raw)} ★ · n = ${fmt(t.n)}</div>
      <small>${e(s.scope)} · ${s.date}${s.failed?' · refresh failed':''}</small>
      ${t.pct?`<div class="rating">${t.pct.map((x,i)=>`<div style="width:${x}%;background:${['#08766b','#58b6a2','#b5c0d1','#efad62','#d85146'][i]}"></div>`).join('')}</div><small>5 → 1 ★ &nbsp; ${s.counts?s.counts.join(' / ')+' counts':t.pct.join(' / ')+' %'}</small>
      <small>4–5 ★ ${pct(t.positive)} · 1–2 ★ ${pct(t.negative)}</small>`:'<small>No distribution available</small>'}
      <b>Adjusted ${num(t.score)}</b> · Wilson ${pct(t.low)}${s.pct?' ≈':''}
      <small>Prior 0 / 50 / 100 &nbsp; ${[0,50,100].map(k=>num(stats(s,k).score)).join(' / ')}</small></div>`;
    }).join('')+`<button class="plain" data-page="sources">How weighting works →</button>`;
}
function tests(a){
  return (a.links.length?a.links.map(([k,n,u])=>`<div class="link"><small>${e(k)}</small> ${link(u,n)}</div>`).join(''):'<p>No selected reviews for this record yet.</p>')+`<p class="note">Video links are discovery leads. Check the exact suffix and test setup.</p><div class="line">${link('https://www.youtube.com/results?search_query='+encodeURIComponent(a.b+' "'+a.m+'" review'),'Search YouTube for this model')}</div>`;
}
function detail(){
  const a=selected;
  $('detail').hidden=!a;
  if(!a)return;
  const picked=compare.includes(a.id);
  $('detail').innerHTML=`<div class="art">${picture(a,true)}</div><div class="pad">
    <div class="pair"><div><div class="eyebrow">${e(a.b)}</div><h2>${e(a.m)}</h2></div>
    <button class="primary" data-pick="${e(a.id)}" ${!picked&&compare.length>=4?'disabled':''}>${picked?'✓ Added':compare.length>=4?'4 selected':'+ Compare'}</button></div>
    <div class="spec"><div><small>Display</small><b>${a.s}″ · ${e(a.p)}</b></div><div><small>Resolution</small><b>${resolution(a)}</b></div><div><small>Refresh</small><b>${rate(a)}</b></div><div><small>Density</small><b>${Math.round(a.ppi)} PPI</b></div></div>
    </div><div class="tabs">${['Prices','Reviews','Tests & video'].map(k=>`<button data-tab="${k}" class="${k===tab?'on':''}">${k}</button>`).join('')}</div>
    <div class="pad">${tab==='Prices'?offers(a):tab==='Reviews'?ratings(a):tests(a)}
    ${a.note?'<p class="note">'+e(a.note)+'</p>':''}
    <button class="plain" data-page="lab">Open research lab →</button><div class="pair"><button class="plain" id="share">Copy link</button><button class="plain" id="back">Back to list ↑</button></div></div>`;
}

function matrix(){
 const items=compare.map(get);
 const tr=(title,cell)=>`<tr><th>${title}</th>${items.map(x=>`<td>${cell(x)}</td>`).join('')}</tr>`;
 $('compare').innerHTML=`<div class="title"><div><h1>Compare monitors</h1><p>Up to four records · prices in USD</p></div><button class="primary" data-page="explore">Choose models</button></div>`+
 (items.length?`<div class="box matrix"><table>
 ${tr('Model',a=>`<div class="thumb">${picture(a)}</div><button class="plain" data-id="${e(a.id)}">${names(a)}</button><br><button class="plain" data-pick="${e(a.id)}">Remove</button>`)}
 ${tr('Price seen',a=>`<b class="amount">${cash(a.price)}</b><small>${a.deal?e(a.deal.v)+' · '+a.deal.date:'No recent quote'}</small>`)}
 ${tr('Panel',a=>a.s+'″ · '+e(a.p))}
 ${tr('Resolution',a=>resolution(a)+'<small>'+num(a.x*a.y/1e6,1)+' MP · '+Math.round(a.ppi)+' PPI</small>')}
 ${tr('Screen width',a=>num(a.x/a.ppi,1)+'″ nominal')}
 ${tr('Refresh',rate)}
 ${tr('Adjusted stars',a=>num(a.score)+'<small>'+(a.parts?.map(t=>e(t.v)+' '+num(t.raw)+' ('+fmt(t.n)+')').join('<br>')||'')+'</small>')}
 ${tr('Wilson · 4–5 ★',a=>pct(a.low)+(a.ref?'<small>'+e(a.ref.v)+' · n = '+fmt(a.ref.n)+'</small>':''))}
 ${tr('1–2 ★',a=>pct(a.ref?.negative))}
 ${tr('Lab evidence',labEvidence)}
 ${tr('Research notes',a=>e(a.note||'—'))}
 ${tr('Prices & history',offers)}
 ${tr('Tests & video',tests)}
 </table></div><p class="caption">Wilson uses one distribution per model. See the Reviews tab for all cohorts. Nominal screen width excludes bezels and curvature.</p><button id="share">Copy comparison link</button>`:
 `<div class="box empty"><h2>Start a comparison</h2><p class="caption">Choose models in the explorer or try this selection.</p><button id="example">Compare AOC, AMZFAST and Dell</button></div>`);
}
function sources(){
 $('sources').innerHTML=`<div class="title"><div><h1>Sources & method</h1><p>Coverage, uncertainty and scoring choices</p></div><button data-page="explore">Return to explorer</button></div>
 <div class="columns"><div class="box text"><h2>How to read the numbers</h2>
 <p>Each record keeps its full model code. Registry entries are separate from curated listings. A UPC shared by two records is flagged. Region, color and revision can change the hardware. Check the manufacturer manual for input-specific timings.</p>
 <h3>Adjusted stars</h3><p>For each store, we start with its mean R and sample size n. The estimate is (n × R + m × 4.3) / (n + m). The 4.3 prior is a convention. Change its strength to test sensitivity throughout the site.</p>
 <label>Prior weight <select id="prior">${[0,50,100].map(i=>`<option ${i===prior?'selected':''}>${i}</option>`).join('')}</select></label>
 <p>Across vendors, weight each adjusted mean by √min(n, 400), then normalize. This heuristic limits very large stores. One cohort per store. Listing totals take priority over written-only samples. Verified subsets are separate. Incentives, variant pooling, duplicate reviews and syndication may bias estimates. No common customer count is implied.</p>
 <h3>Wilson lower score</h3><p>One-sided 95% Wilson lower bound on the share of four and five stars, z = 1.64485. The table uses the first eligible distribution, Amazon first where available. Amazon percentages are weighted and rounded, so the result is approximate. Missing distributions stay blank. Stars and Wilson reuse evidence. We do not add them. Negative reviews cannot establish failure rates.</p>
 <h3>Price map</h3><p>A point is efficient when no other eligible model costs the same or less and delivers at least as much on the chosen axis with one strict improvement. Missing pairs are excluded. Panel quality, warranties and device compatibility require separate checks.</p>
 <h3>Independent evidence</h3><p>Tests link to instrumented publications. Articles include editorial guides and owner reports. Videos are linked by title or description. No model inherits results from its siblings. Display illustrations are schematic. PPI uses nominal diagonal and native resolution.</p></div>
 <div class="box text"><h2>Refresh status</h2>
 <p>Automatic feeds are checked daily in UTC. Amounts are recent posted prices before shipping, coupons and tax. Automatic prices age out after three days, dated manual observations after seven. Failed feeds retain history and drop out of pricing. Last observed ratings remain in the index with their dates, including after failed checks.</p>
 ${Object.entries(db.status).map(([k,v])=>`<div class="line pair"><div><b>${e(k)}</b><small>${v.date||'No successful check'} · ${v.count} records</small></div><b class="${v.ok?'positive':''}">${v.ok?'Imported':'Unavailable'}</b></div>`).join('')}
 <div class="line"><b>Amazon, Best Buy and Sam’s Club</b><small>Manual observations · dates on each record. Amazon history opens on Keepa. Member prices may require a paid plan.</small></div>
 <p>${link('https://data.energystar.gov/Active-Specifications/ENERGY-STAR-Certified-Displays/qbg3-d468','ENERGY STAR displays')} · US certified monitors, excluding signage. Certification does not establish current availability.</p>
 <p>Monitor data by ${link('https://www.monitorpicks.com/','monitorpicks.com')}, ${link('https://creativecommons.org/licenses/by/4.0/','CC BY 4.0')} when present. Selected fields normalized for display.</p>
 <p>${link('https://github.com/Kejjeh/monitor-intelligence','Code, observations and tests')}</p></div></div>`;
}
function choose(a){
 selected=a;tab='Prices';view='explore';
 if(!filtered.includes(a)){keys.forEach(k=>set(k,''));filtered=all}
 page=Math.floor(filtered.indexOf(a)/pageSize);
 render();
 if(matchMedia('(max-width:960px)').matches)$('detail').scrollIntoView();
 else if($('detail').getBoundingClientRect().top<0||$('detail').getBoundingClientRect().top>300)scrollTo(0,0);
}
document.addEventListener('click',async ev=>{
 const t=ev.target.closest('button,[data-id],[data-pick]');
 if(!t||t.disabled)return;
 const d=t.dataset;
 if(d.page){view=d.page;render();scrollTo(0,0);return}
 if(d.pick){
   if(compare.includes(d.pick))compare=compare.filter(id=>id!==d.pick);
   else if(compare.length<4)compare.push(d.pick);
   render();return
 }
 if(d.tab){tab=d.tab;detail();saveState();return}
 if(d.move){page+=Number(d.move);selected=filtered[page*pageSize];tab='Prices';render();$('explore').scrollIntoView();return}
 if(t.closest('[data-id]')){choose(get(t.closest('[data-id]').dataset.id));return}
 switch(t.id){
  case 'example':compare=['CU34G4H','AMZG49C7U','S3225QS'];render();break;
  case 'tableView':case 'plotView':chart=t.id==='plotView';render();break;
  case 'more':$('advanced').hidden=!$('advanced').hidden;t.textContent=$('advanced').hidden?'+ Filters':'− Filters';break;
  case 'reset':keys.forEach(k=>set(k,''));selected=null;update();break;
  case 'back':$('explore').scrollIntoView();break;
  case 'share':try{await navigator.clipboard.writeText(location.href);t.textContent='Link copied'}catch{prompt('Copy this link',location.href)}break;
 }
});
document.addEventListener('keydown',ev=>{if(ev.target.matches('.point')&&ev.key==='Enter')choose(get(ev.target.dataset.id))});
document.addEventListener('change',ev=>{
 if(ev.target.id==='prior'){prior=+ev.target.value;all.forEach(setup);update(false)}
 if(ev.target.id==='metric'){metric=ev.target.value;render()}
});
async function start(){
 const p=new URLSearchParams(location.search);
 db=await (await fetch('catalog.json')).json();
 if([0,50,100].includes(Number(p.get('prior')??50)))prior=Number(p.get('prior')??50);
 all=db.models.map((a,i)=>setup({...a,i}));
 selected=get(p.get('model'));
 try{compare=[...new Set(JSON.parse(p.get('compare')||'[]'))].filter(get).slice(0,4)}catch{}
 if(['Planner','Price history','Evidence'].includes(p.get('mode')))mode=p.get('mode');
 if(['compare','lab','market','sources'].includes(p.get('view')))view=p.get('view');
 if(['score','s','ppi','h'].includes(p.get('map'))){chart=true;metric=p.get('map')}
 if(['Reviews','Tests & video'].includes(p.get('tab')))tab=p.get('tab');
 page=parseInt(p.get('page'))||0;
 for(const k of keys){if(p.has(k))set(k,p.get(k));$(k).addEventListener('input',()=>update())}
 if(keys.slice(5,-1).some(read)){$('advanced').hidden=false;$('more').textContent='− Filters'}
 $('totals').textContent=fmt(all.length)+' records · '+all.filter(a=>a.price).length+' recently priced · '+all.filter(a=>a.tests).length+' with independent tests';
 update(false);$('loading').hidden=true;
}
start().catch(err=>{console.error(err);$('loading').textContent='Could not read the catalog. Reload the page or check the refresh log.'});
