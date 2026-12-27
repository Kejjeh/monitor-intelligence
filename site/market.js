'use strict';
const discussions=[
 ['1ygn4mc','Development versus shooters','A developer liked the space of 49 plus 34 inches for code and terminals but preferred a narrower field for shooters. Keeping a smaller display connected is one way to split those jobs.','Monitors'],
 ['1wlwyrd','OLED and desktop text','One AW3426DW owner reported clean text. Other participants described discomfort with OLED screens. Test a full work session at normal font size before drawing conclusions from gaming footage.','OLED_Gaming'],
 ['1vuw694','Gaming at 32:9','Reports range from excellent immersion to preferring a narrower viewport. Check specific games for HUD positioning and a fallback resolution.'],
 ['1w0nv42','Two 34-inch displays','One owner centers the primary 3440 × 1440 and uses the angled second panel for appointments and reference material. Try keeping the webcam on the main display.'],
 ['1lk9pdo','Moving from 34 to 49 inches','Some developers appreciated more width for adjacent windows. Others missed the extra height on 38-inch screens. Compare lines of code visible at comfortable scaling.'],
 ['17k5pqh','Presenting a 49-inch desktop','Participants reported unreadable full-desktop shares. Resize an app to a 16:9 zone and share its window. FancyZones handles positioning.'],
 ['1j9k807','Reading text on ultrawides','The discussion favors more vertical pixels for spreadsheets and documents. Compare 1440, 1600 and 2160 rows before choosing by diagonal.'],
 ['1fop3gn','Stacking versus side by side','Owners disagreed about comfort. Some leaned back to see the upper panel. Try the upper viewing angle from your normal standing posture.'],
 ['1ymb4hp','AOC CU34G4H shopping discussion','The question names the CU34G4H, but replies describe the CU34G4 and CU34G4ZCA. Treat overdrive suggestions as tests to try. No exact-model failure estimate.']
];
let marketData,marketPage=0;
const marketKey=x=>x.b.toLowerCase()+' '+(x.b.toLowerCase()==='dell'?x.m.replace(/^DELL-/,''):x.m);
const marketActive=x=>!x.unchecked&&!x.missing&&age(x)<=3&&age(x)>=-1;
const prettyUrl=u=>u.split('/').filter(Boolean).at(-1).replaceAll('-',' ');
const marketSearch=s=>s.toLowerCase().replace(/[^a-z0-9]/g,'');
async function marketView(){
 if(!marketData){
   $('market').innerHTML='<p class="empty">Reading retailer listings…</p>';
   try{
    const [data,pubs]=await Promise.all(['market','publications'].map(async x=>(await fetch(x+'.json')).json()));
    const docs=[...data.reviews.map(url=>({url,v:'RTINGS'})),...Object.entries(pubs).flatMap(([v,d])=>d.urls.map(url=>({url,v})))];
    const rows=Object.values(data.stores).flatMap(s=>Object.values(s));
    for(const x of all){
      for(const source of x.sources){
        if(!source.feed||!['Dell','CDW'].includes(source.v)||source.feed.endsWith('category')||!current(source))continue;
        if(rows.some(r=>r.v===source.v&&marketActive(r)&&marketKey(r)===marketKey(x)))continue;
        const v=source.v+' direct';
        data.stores[v]??={};
        const check=data.status[v]??={planned:0,pages:0,checked:source.date,accepted:0,complete:true};
        check.accepted++;
        rows.push({...source,modelId:x.id,v,b:x.b,m:x.m,sku:source.url.split('/').at(-1),title:x.b+' '+x.m,
          past:(source.past||[]).map(([d,p])=>[d,p,source.rating_past?.find(z=>z[0]===d)?.[2]])});
      }
    }
    marketData={data,docs,rows};
   }catch{$('market').innerHTML='<p class="empty">Index unavailable. Please reload.</p>';return}
 }
 const {data,docs,rows}=marketData;
 const active=rows.filter(marketActive);
 const counts=new Set(active.filter(x=>x.m).map(marketKey)).size;
 const stores=Object.keys(data.stores);
 const stats=[[active.length,'Recent offers'],[counts,'Brand + code pairs'],[active.filter(x=>x.n).length,'With ratings'],[docs.length,'Review links']];
 $('market').innerHTML=`<div class="title"><div><h1>US market watch</h1><p>Retail listings and review research · USD before tax</p></div>${link('https://github.com/Kejjeh/monitor-intelligence/actions','Daily checks')}</div>
 <div class="counters">${stats.map(([n,k])=>`<div class="box pad"><h2>${fmt(n)}</h2><small>${k}</small></div>`).join('')}</div>
 <div class="toggle" id="mtabs">${['Offers','Publications','Reddit','Coverage'].map(t=>`<button data-market="${t}">${t}</button>`).join('')}</div>
 <div id="marketFilter" class="filters"><input id="mq" type="search" placeholder="Model, SKU, brand or keyword" aria-label="Search market"><select id="mv" aria-label="Source"></select><select id="ms" aria-label="Sort offers"><option value="name">Brand</option><option value="price">Lowest price</option><option value="n">Most ratings</option><option value="score">Adjusted stars</option></select>
 <label id="desktopOnly"><input type="checkbox" id="md">Hide portable titles</label><label id="archive"><input type="checkbox" id="ma">Include previous listings</label></div>
 <div id="mresults"></div>`;
 function draw(){
 const params=new URLSearchParams(location.search);
 const section=params.get('section')||'Offers',pub=section==='Publications';
 document.querySelectorAll('[data-market]').forEach(t=>t.classList.toggle('on',t.dataset.market===section));
 $('marketFilter').hidden=!['Offers','Publications'].includes(section);
 for(const k of ['desktopOnly','archive','ms'])$(k).hidden=pub;
 if(section==='Reddit'){
 $('mresults').innerHTML=`<p class="note">Editorial sample · r/ultrawidemasterrace, r/Monitors and r/OLED_Gaming · December 2026. Anecdotes guide hands-on checks. No votes or comments enter the buyer scores.</p><div class="columns">${discussions.map(([id,t,n,sub='ultrawidemasterrace'])=>`<div class="box text"><h3>${link('https://www.reddit.com/r/'+sub+'/comments/'+id,t)}</h3><p>${e(n)}</p></div>`).join('')}</div>`;return
 }
 if(section==='Coverage'){
 $('mresults').innerHTML=`<div class="box text"><h2>What the scan covers</h2><p>US retail category pages and USD brand storefronts. No nationwide census exists in this dataset. A SKU can be a color, bundle or regional variant. Counts overlap the explorer. Brand and code pairs only collapse identical reported identifiers and the Dell prefix.</p>
 ${labTable(['Source','Scan date UTC','Pages read','Category results','Accepted','With ratings'],stores.map(v=>{const s=data.status[v];return [e(v),e(s.checked),s.planned?s.pages+' / '+s.planned+(s.complete?'':' · partial'):'Individual',s.expected||'—',s.accepted,active.filter(x=>x.v===v&&x.n).length]}))}
 <p>Category totals can include unavailable items and accessories. Offers require a posted price and store availability signal. A US checkout, ZIP-specific stock, seller eligibility and exact variant remain unverified. Unchecked listings leave the active set. Archived records keep the last observation. Storefront data is limited to the first 250 products per brand.</p>
 <h3>Exact matches</h3><p>${Object.entries(db.audit).filter(([k])=>k!=='pooled').map(([k,v])=>Object.values(v).filter(id=>get(id)).length+' of '+Object.keys(v).length+' '+k).join(' · ')}. Excluded ${db.audit.pooled.length} cross-model rating distributions from model scores. Includes archived offers in the denominator. Retail rows use full seller part codes. Publication links require a curated URL or a matching brand and model in the path. Check the review before applying test results. Each store contributes one current category offer per model.</p><h3>Additional sources</h3><p>Amazon and Best Buy are dated observations in Explorer. Newegg and Micro Center have no active price feed. No automated access to these four retailers is counted here. Dell and CDW direct offers supplement the category scans. An unavailable feed is a coverage gap.</p>
 <p>Review links come from publication sitemaps. They can include legacy, regional, portable or adjacent products. Editorial links are leads. Only selected model matches enter Explorer.</p>
 <a href="market.json" download>Storefront data ↓</a> · <a href="catalog.json" download>Direct listings ↓</a> · <a href="publications.json" download>Download publication links ↓</a></div>`;return
 }
 const term=marketSearch($('mq').value),vendor=$('mv').value;
 const result=(pub?docs:rows).filter(x=>(!vendor||x.v===vendor)&&(pub||(($('ma').checked||marketActive(x))&&(!$('md').checked||!/portable|attachable/i.test(x.title))))&&marketSearch(pub?x.url:x.b+x.m+x.title+x.sku).includes(term));
 const key=$('ms').value;
 if(!pub)result.sort((a,b)=>key==='name'?a.b.localeCompare(b.b):key==='price'?a.price-b.price:key==='score'?(windowScore(b)-windowScore(a)):(b.n||0)-(a.n||0));
 function windowScore(x){return db.audit.pooled.includes(x.v+':'+x.sku)?0:statsFn(x,prior)?.score||0}
 const pageRows=result.slice(marketPage*30,marketPage*30+30);
 const pager=`<div class="pair pad"><b>${fmt(result.length)} matches</b><div><button data-mstep="-1" ${marketPage?'':'disabled'}>Previous</button> <button data-mstep="1" ${(marketPage+1)*30>=result.length?'disabled':''}>Next</button></div></div>`;
 $('mresults').innerHTML=pager+(pub?labTable(['Source','Review link · search titles by code'],pageRows.map(x=>[e(x.v),link(x.url,prettyUrl(x.url))+resolutionLink(db.audit.reviews[x.url])])):labTable(['Store / code','Listing','Price','Buyer evidence','History'],pageRows.map(x=>{
 const pooled=db.audit.pooled.includes(x.v+':'+x.sku),t=statsFn(x,prior),history=x.past||[];
 return [`<b>${e(x.v)}</b><small>${e(x.m||'No code')}</small>`,link(x.url,x.title)+resolutionLink(x.modelId||db.audit.offers[x.v+':'+x.sku])+lookup(x)+`<small>SKU ${e(x.sku)} · ${e(x.date)}${marketActive(x)?'':' · historical'}</small>`,
 cash(x.price),pooled?'Shared ratings excluded':t?`<b>${num(t.score)} adjusted</b><small>${num(x.mean)} displayed · ${fmt(x.n)} ratings</small>${t.low!=null?`<small>Wilson ${pct(t.low)} · 5→1 ★ ${x.counts.join('/')}</small>`:''}`:'—',
 history.length?`<details><summary>${history.length} checks</summary>${history.slice().reverse().map(([d,p,n])=>`<small>${e(d)} · ${cash(p)} · n=${n??'—'}</small>`).join('')}</details>`:'First check']
 })))+pager;
 }
 function change(section){
 const p=new URLSearchParams(location.search);
 p.set('section',section);history.replaceState(null,'',location.pathname+'?'+p);
 const vendors=section==='Publications'?[...new Set(docs.map(x=>x.v))]:stores;
 $('mv').innerHTML='<option value="">All sources</option>'+vendors.map(v=>'<option>'+e(v)+'</option>').join('');
 $('mq').value=p.get('term')||'';marketPage=0;draw();
 }
 $('mtabs').onclick=ev=>{if(ev.target.dataset.market)change(ev.target.dataset.market)};
 $('marketFilter').oninput=()=>{
  const p=new URLSearchParams(location.search);
  if($('mq').value)p.set('term',$('mq').value);else p.delete('term');
  history.replaceState(null,'',location.pathname+'?'+p);
  marketPage=0;draw()
 };
 $('mresults').onclick=ev=>{if(ev.target.dataset.mstep){marketPage+=Number(ev.target.dataset.mstep);draw();$('mtabs').scrollIntoView()}};
 change(new URLSearchParams(location.search).get('section')||'Offers');
}
const statsFn=stats;
function resolutionLink(id){
 return get(id)?'<small><a href="?model='+encodeURIComponent(id)+'">Compare · '+names(get(id))+'</a></small>':'<small>'+e(id)+'</small>'
}
function lookup(a){
 const code=encodeURIComponent(a.m||a.sku);
 const query=encodeURIComponent((a.b||'')+' '+(a.m||a.sku));
 return '<details class="line"><summary style="cursor:pointer">Search other sources</summary><small>Confirm the exact revision, condition and seller.</small>'+
 [['?view=market&section=Offers&term=','Market offers'],['?view=market&section=Publications&term=','Technical reviews']].map(([p,t])=>'<a href="'+p+code+'">'+t+'</a>').join(' · ')+'<br>'+
 [['https://www.amazon.com/s?k=','Amazon'],['https://www.bestbuy.com/site/searchpage.jsp?st=','Best Buy'],['https://www.newegg.com/p/pl?d=','Newegg'],['https://www.microcenter.com/search/search_results.aspx?Ntt=','Micro Center']].map(([p,t])=>link(p+query,t)).join(' · ')+'</details>'
}
