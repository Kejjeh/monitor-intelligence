'use strict';
function stats(s,prior=50) {
  const c=s.counts, n=c?c.reduce((a,b)=>a+b):s.n;
  if(!n)return null;
  const raw=c?c.reduce((a,x,i)=>a+x*(5-i),0)/n:s.mean;
  const pct=c?c.map(x=>100*x/n):s.pct;
  const score=(n*raw+prior*4.3)/(n+prior);
  if(!pct)return {n,raw,score};
  const p=(pct[0]+pct[1])/100,z=1.64485;
  const low=100*(p+z*z/(2*n)-z*Math.sqrt(p*(1-p)/n+z*z/(4*n*n)))/(1+z*z/n);
  return {n,raw,score,pct,positive:p*100,negative:pct[3]+pct[4],low};
}
// One sample per store. Cap influence to avoid large, mixed listings swamping others.
function blend(sources,prior=50){
  const chosen=new Map();
  for(const s of sources){
    if(s.subset||!stats(s)||s.failed)continue;
    const old=chosen.get(s.v);
    if(!old||old.written&&!s.written)chosen.set(s.v,s);
  }
  const parts=[...chosen.values()].map(s=>({...stats(s,prior),v:s.v,w:Math.sqrt(Math.min(400,stats(s).n))}));
  if(!parts.length)return {};
  const weight=parts.reduce((a,x)=>a+x.w,0);
  for(const a of parts)a.share=a.w/weight;
  const score=parts.reduce((a,x)=>a+x.score*x.share,0);
  // A single, labeled source for Wilson. Never pool rounded percentages.
  const ref=parts.find(x=>x.low!=null);
  return {score,parts,low:ref?.low,ref};
}
function dominate(a,b,metric){
  return a.price<=b.price&&a[metric]>=b[metric]&&(a.price<b.price||a[metric]>b[metric]);
}
function frontier(rows,metric){
  const usable=rows.filter(x=>x.price>0&&x[metric]>0);
  return usable.map(x=>({x,by:usable.find(y=>dominate(y,x,metric))}));
}
if(typeof module!=='undefined')module.exports={stats,blend,frontier};
