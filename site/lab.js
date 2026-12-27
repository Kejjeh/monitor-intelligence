'use strict';
const defaults={side:48,turn:40,bezel:0.5,weight:0,limit:0,second:"",work:30,text:25,speed:10,size:35,oled:0,space:48,distance:30,budget:500,rate:60,path:'DP',gpu:25.92,cable:25.92,kvm:0,reward:0};
let settings={...defaults},mode='Planner';
function labEvidence(a){
 return a.measure?.map(([metric,v,u,url])=>`<div>${link(url,metric)} · <b>${v} ${e(u)}</b></div>`).join('')||'No extracted results';
}
function labTable(headers,rows){
 return `<div class="matrix box"><table><thead><tr>${headers.map(x=>'<td><b>'+e(x)+'</b></td>').join('')}</tr></thead><tbody>${rows.map(r=>'<tr>'+r.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')}</tbody></table></div>`
}
function labButton(a){return `<button class="plain" data-focus="${e(a.id)}">${names(a)}</button>`}
function planRows(){
 const o=settings;
 return all.filter(a=>!a.reg&&a.price).map(a=>{
   const cost=s=>Math.round(s.price*(s.v==='Amazon'?100-o.reward:100))/100;
   const deal=a.sources.filter(current).sort((x,y)=>cost(x)-cost(y))[0];
   return {...a,deal,fit:fit(a,o),value:utility(a,o),net:cost(deal)}
 }).filter(a=>a.net<=o.budget&&a.value!=null).sort((a,b)=>Number(!!a.fit.reason)-Number(!!b.fit.reason)||b.value-a.value||a.net-b.net)
}
function planner(a){
 const o=settings;
 const range=(k,label,min,max,step=1)=>`<label>${label}<b>${o[k]}</b><input type="range" data-setting="${k}" min="${min}" max="${max}" value="${o[k]}" step="${step}"></label>`;
 const option=(k,label,values)=>`<label>${label}<select data-setting="${k}">${values.map(([v,t])=>`<option value="${v}" ${o[k]===v?'selected':''}>${t}</option>`).join('')}</select></label>`;
 const caps=[[8.64,'8.64 Gb/s'],[14.4,'14.4 Gb/s'],[17.28,'17.28 Gb/s'],[25.92,'25.92 Gb/s'],[42.67,'42.67 Gb/s'],[77.37,'77.37 Gb/s']];
 return `<div class="columns"><div class="box text"><div class="pair"><h2>What matters?</h2><button id="resetLab">Reset</button></div>
 <p>Set relative importance. Prices stay separate from preference scores.</p><div class="knobs">
 ${range('work','Workspace · pixels',0,100,5)}${range('text','Text · density',0,100,5)}${range('speed','Motion · refresh',0,100,5)}${range('size','Immersion · width',0,100,5)}${range('oled','OLED preference',0,100,5)}${range('budget','Net limit · $',100,3000,25)}${range('reward','Amazon rewards · %',0,10)}
 </div><details><summary>How scores work</summary><p>Weighted mean of native pixels, PPI, rated Hz and nominal width, each capped at 4K pixel count, 140 PPI, 240 Hz and 48 inches respectively. OLED is a yes/no preference. These proxies omit scaling, actual response times, off-axis color, HDR performance and warranty. No review scores enter the calculation. Rewards apply to the displayed offer only. Excludes tax.</p></details>
 </div><div class="box text"><h2>Desk & signal path</h2><p>Use effective payload limits for one display. Defaults illustrate one direct DP connection.</p><div class="knobs">
 ${range('space','Free width · in',16,100)}${range('distance','Viewing distance · in',14,60)}
 ${option('path','Monitor input',[['DP','DisplayPort'],['HDMI','HDMI']])}
 ${option('rate','Target Hz',[60,100,120,144,165,180,200,240,280].map(x=>[x,x]))}
 ${option('gpu','Source output',caps)}${option('cable','Cable path',caps)}${option('kvm','KVM or dock',[[0,'Direct'],...caps])}
 </div><p class="sub">Active pixels × refresh × 24 bits. Minimum RGB 8-bit payload without compression. Allow for blanking. Confirm timings, DSC, adapters, simultaneous displays and wake behavior separately.</p></div></div>
 <details class="box text" open><summary>Two-screen layout and arm check</summary><div class="knobs">
 ${option('second','Second screen',[['','Same monitor'],...all.filter(x=>!x.reg).map(x=>[e(x.id),names(x)])])}
 ${range('side','Right return · in',24,90)}${range('turn','Second screen · °',0,90)}${range('bezel','Added width per panel · in',0,3,.25)}
 ${range('weight','Panel without stand · lb',0,60,.5)}${range('limit','Arm limit · lb',0,60,.5)}
 </div></details>
 <div id="outcome"></div>`
}
function drawPlan(a){
 const o=settings,rows=planRows(),eligible=rows.filter(x=>!x.fit.reason);
 const pool=[a,...compare.map(get),...eligible].filter((x,i,l)=>l.indexOf(x)===i).filter((x,i,l)=>i===l.findIndex(y=>y.id===x.id)).slice(0,4);
 const max=Math.max(o.space,...pool.map(x=>x.x/x.ppi));
 const w=500/max;
 let y=25;
 const shapes=pool.map((x,i)=>{
 const f=fit(x,o),h=f.height*w;
 const s=`<g transform="translate(${300-f.width*w/2} ${y})"><rect width="${f.width*w}" height="${h}" rx="4" fill="${f.width>o.space?'#b14c3c':i?'#315876':'#2454e7'}"/><text x="${f.width*w/2}" y="${h/2+4}" text-anchor="middle" fill="white" font-size="13">${e(x.m)}</text></g><text x="300" y="${y+h+19}" text-anchor="middle" fill="#364d71" font-size="14">${num(f.width,1)}″ × ${num(f.height,1)}″ · ${num(f.angle,1)}° horizontal</text>`;
 y+=h+43;return s}).join('');
 const fitA=fit(a,o);
 const ranked=frontier(eligible.map(x=>({...x,price:x.net})),'value').filter(x=>!x.by).map(x=>x.x.id);
 $('outcome').innerHTML=`<div class="columns"><div class="box text"><h2>Screen size at scale</h2><p>Selected model, comparison picks and top candidates. Dashed lines show available width for each screen separately.</p>
 <svg viewBox="0 0 600 ${y}" width="100%" role="img" aria-label="Front views at common scale">${shapes}<path d="M${300-o.space*w/2} 0v${y} M${300+o.space*w/2} 0v${y}" stroke="#df8863" stroke-width="2" stroke-dasharray="4 4"/></svg>
 <small>Flat equivalents. Allow extra room for bezels, stands, shelf depth, clamps and cables. Curvature changes the actual span.</small></div>
 <div class="box text"><div class="eyebrow">Selected monitor</div><h2>${names(a)}</h2><p>${resolution(a)} at ${o.rate} Hz · ${num(fitA.payload)} Gb/s minimum</p><h3>${fitA.status}</h3><p>${e(a.note||'No verified chain test. Check native timing in the monitor manual.')}</p>
 <div class="eyebrow">Highest preference score within limits</div><h2>${eligible.length?labButton(eligible[0]):'No candidate'}</h2>
 <p>${eligible.length?num(eligible[0].value,1)+' / 100 · '+cash(eligible[0].net)+' after modeled rewards':''}</p>
 <small>${eligible.length} provisional matches. Any model without an established blocker still needs verification. Settings stay in this tab.</small></div></div>
 ${deskPlan(a)}<h2>Shortlist · ${rows.length} priced models</h2><p class="caption">Green markers show the price and preference frontier. Known conflicts appear last. Click a model to inspect its fit.</p>${labTable(['Model','Net price','Preference / 100','Screen width','Signal check'],rows.map(x=>[labButton(x),cash(x.net)+'<small>'+e(x.deal.v)+'</small>',num(x.value,1)+(ranked.includes(x.id)?' <b class="positive">●</b>':''),num(x.fit.width,1)+'″',x.fit.status]))}`
}
function historyView(a){
 const signals=drops(all,today,'ppi',frontier);
 return `<div class="box text"><h2>${names(a)} · price history</h2><p>One observation per checked day and source. Median and low use observed days only. Runs require a price at least 10% below the window median. Missing days break a run.</p>
 ${a.benchmark?`<p class="note">${link('https://keepa.com/product/1-'+a.asin,'Keepa US')} · ${a.benchmark[0]} snapshot · 90-day Buy Box mean <b>${cash(a.benchmark[1])}</b> · historical low <b>${cash(a.benchmark[2])}</b></p>`:''}
 ${a.sources.filter(s=>s.price||s.past?.length).map(s=>{
 const year=series(s,today,365);
 return `<h3>${link(s.url,s.v)} · ${tag(s)} · ${s.date}</h3>${labTable(['Window','Observed days','Median','Low','Runs / longest'],[30,90,365].map(d=>{
 const t=series(s,today,d);return [d+' days',t.n,cash(t.median),cash(t.min),t.n>=7?t.runs+' / '+t.longest+' days':'Insufficient data']
 }))}<details><summary>Daily observations</summary>${year.points.slice().reverse().map(([d,p])=>`<div class="line">${d} · ${cash(p)}</div>`).join('')}</details>`
 }).join('')||'No recorded prices.'}</div>
 <div class="box text"><h2>Daily price drops</h2><p>${today} UTC versus yesterday. Same models with observed prices on both days. A new frontier entry means the cheapest observed offer improved and the model became efficient on price and PPI. Sellers may change.</p>
 ${signals.length?labTable(['Model','Previous','Now','Change'],signals.map(x=>[labButton(x.a),cash(x.before),cash(x.a.price),num(x.change,1)+'% lower '+(x.entry?' · new frontier entry':'')])):'No qualifying drops. Two consecutive observations are required.'}
 <h3>Observed discounts · 90 days</h3><p>Current offers at least 10% below their store median, with seven or more observed days.</p>
 ${all.flatMap(x=>x.sources.filter(current).map(s=>({x,s,t:series(s,today,90)}))).filter(({s,t})=>t.n>=7&&s.price<=.9*t.median).map(({x,s,t})=>`<div>${labButton(x)} · ${e(s.v)} · ${cash(s.price)} vs ${cash(t.median)}</div>`).join('')||'No qualifying observations yet.'}</div>`
}

function auditView(a){
 const samples=all.filter(x=>x.parts?.length>1).map(x=>({x,gap:Math.max(...x.parts.map(p=>p.raw))-Math.min(...x.parts.map(p=>p.raw))})).sort((a,b)=>b.gap-a.gap);
 return `<div class="columns"><div class="box text"><h2>${names(a)} · identity</h2>
 <p>${a.asin?'US ASIN · '+e(a.asin):'No linked ASIN'}<br>${a.codes?.length?'Store or variant codes · '+a.codes.map(e).join(' · '):''}</p>
 ${a.sources.filter(s=>!s.written&&!s.subset).map(s=>link(s.url,s.v)).join(' · ')}
 ${a.reg?offers(a):a.related.length?a.related.map(id=>{const b=get(id);return `<p class="note">Possible certification match · ${labButton(b)} · UPC ${e(b.upc)} ${b.conflict?'· shared code':''}</p>`}).join(''):'<p>No certification match established.</p>'}
 <small>Candidate matches require the same brand, alias, resolution and diagonal within 0.6″. Verify region and suffix before treating records as equivalent. Ratings never transfer.</small></div>
 <div class="box text"><h2>Buyer evidence</h2>${ratings(a)}</div></div>
 <div class="box text"><h2>Where stores disagree</h2><p>Spread between highest and lowest raw mean. A large gap warrants a cohort check. Written-only and all-rating samples may differ.</p>
 ${labTable(['Model','Spread ★','Store means and samples'],samples.map(({x,gap})=>[labButton(x),num(gap),x.parts.map(p=>e(p.v)+' '+num(p.raw)+' · n='+p.n).join('<br>')]))}</div>
 <div class="box text"><h2>Complaint log</h2><p>Manual coding of previously reviewed Amazon feedback. Counts are reports, not confirmed failures. Coverage is partial. Unlisted categories are unknown.</p>
 ${labTable(['Model','Category','Reports','Evidence'],all.filter(x=>x.issues).flatMap(x=>x.issues.map(([k,n,t])=>[labButton(x),e(k),n,e(t)+' · '+link(x.sources[0].url,'Listing')])))} </div>
 <div class="box text"><h2>Bench measurements</h2><p>Selected results from Tom’s Hardware. Follow each metric for the test protocol. Compare like modes and window sizes only. An absent value is unknown.</p>
 ${labTable(['Model','Measured results','More evidence'],all.filter(x=>x.measure||x.tests||x.links.some(l=>l[0]==='Video')).sort((a,b)=>Number(!!b.measure)-Number(!!a.measure)).map(x=>[labButton(x),labEvidence(x),x.links.map(([k,n,u])=>link(u,k+' · '+n)).join('<br>')]))}</div>`
}
function labView(){
 const a=selected||all[0];
 $('lab').innerHTML=`<div class="title"><div><h1>Research lab</h1><p>${names(a)} · ${resolution(a)} · ${rate(a)}</p></div>
 <select id="labModel" aria-label="Research monitor">${(a.reg?[a]:[]).concat(all.filter(x=>!x.reg)).map(x=>`<option value="${e(x.id)}" ${a===x?'selected':''}>${names(x)}</option>`).join('')}</select></div>
 <div class="toggle">${['Planner','Price history','Evidence'].map(k=>`<button data-mode="${k}" class="${mode===k?'on':''}">${k}</button>`).join('')}</div>
 ${mode==='Planner'?planner(a):mode==='Evidence'?auditView(a):historyView(a)}`;
 if(mode==='Planner')drawPlan(a)
}
function focusLab(id){
 selected=get(id);
 if(!filtered.includes(selected)){keys.forEach(k=>set(k,''));filtered=all}
 page=Math.floor(filtered.indexOf(selected)/pageSize);
 render();scrollTo(0,0)
}
document.addEventListener('click',ev=>{
 const t=ev.target;
 if(t.dataset.focus)focusLab(t.dataset.focus);
 if(t.dataset.mode){mode=t.dataset.mode;render()}
 if(t.id==='resetLab'){settings={...defaults};labView()}
});
document.addEventListener('input',ev=>{
 const t=ev.target,k=t.dataset.setting;
 if(t.id==='labModel')focusLab(t.value);
 if(k){
 settings[k]=['path','second'].includes(k)?t.value:Number(t.value);
 if(t.type==='range')t.previousElementSibling.textContent=t.value;
 drawPlan(selected||all[0]);
 }
});function deskPlan(a){
 const o=settings, b=get(o.second)||a;
 const width=x=>x.x/x.ppi+o.bezel;
 const theta=o.turn*Math.PI/180;
 const w=width(a),v=width(b);
 const span=w+v*Math.cos(theta),depth=v*Math.sin(theta);
 const scale=500/Math.max(o.space,span,o.side,depth);
 const L=o.space*scale,R=o.side*scale,D=Math.min(24,o.space,o.side)*scale;
 const joint=45+w*scale,end=45+span*scale,dy=55+depth*scale;
 return `<div class="box text"><h2>Two screens · overhead</h2>
 <p>The first panel starts at the left edge. The second pivots inward at the seam. Adjust overall width above and the right return below.</p>
 <svg viewBox="0 0 600 ${Math.max(R+95,dy+50)}" width="100%" role="img" aria-label="Top view of two angled monitors on a desk with right return">
 <path d="M45 35h${L}v${R}h${-D}V${35+D}H45Z" fill="#eef2fa" stroke="#9badca"/>
 <path d="M45 55H${joint}" stroke="#2454e7" stroke-width="11"/>
 <path d="M${joint} 55L${end} ${dy}" stroke="#088576" stroke-width="11"/>
 <text x="45" y="21" font-size="14">${o.space}″</text></svg>
 <b>${num(span,1)}″ span · ${num(depth,1)}″ inward projection</b>
 <p>${span>o.space||depth+20/scale>o.side?'Extends beyond the outer rectangle.':'Within the outer rectangle. Check the inside corner and stand locations.'} Combined native workspace · ${num((a.x*a.y+b.x*b.y)/1e6,1)} MP.</p>
 <p>${o.weight&&o.limit?(o.weight>o.limit?'Panel exceeds rated arm capacity.':'Within the entered weight rating. Verify mounting pattern, depth and tilt limits.'):'Enter both weights to check a single arm.'}</p>
 <small>Illustration uses a nominal 24″ desktop depth, straight panels and a small rear offset. Verify stand footprints, shelf load, VESA pattern, curvature and clamp access separately. No structural approval implied.</small></div>`
}
