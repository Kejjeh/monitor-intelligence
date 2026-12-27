'use strict';
const dayNum=d=>Date.parse(d)/86400000;
function series(s,end,days){
 const points=[...(s.past||[]),[s.date,s.price]].filter(([d,p])=>p>0&&d<=end&&dayNum(end)-dayNum(d)<days);
 const sorted=points.map(p=>p[1]).sort((a,b)=>a-b), n=sorted.length;
 if(!n)return {n,points};
 const median=(sorted[Math.floor(n/2)]+sorted[Math.floor((n-1)/2)])/2;
 let runs=0,longest=0,len=0,last=-2;
 for(const [d,p] of points){
   if(p<=median*.9){
     if(dayNum(d)!==last+1){len=0;runs++}
     last=dayNum(d);longest=Math.max(longest,++len);
   }
 }
 return {points,n,median,min:sorted[0],runs,longest};
}
function fit(a,o){
 const width=a.x/a.ppi,height=a.y/a.ppi;
 const angle=360/Math.PI*Math.atan(width/(2*o.distance));
 const payload=a.x*a.y*o.rate*24/1e9;
 const cap=Math.min(o.gpu,o.cable,o.kvm||Infinity);
 const port=a.ports?.[o.path];
 let reason=width>o.space?'Screen too wide':a.h<o.rate?'Refresh above spec':
   port===0?'No dedicated input':port<o.rate?'Input limit':
   payload>cap?'Exceeds link payload':null;
 const status=reason||(port==null?'Verify monitor input':'Verify full chain');
 return {width,height,angle,payload,status,reason};
}
function utility(a,o){
 const sat=(x,t)=>Math.min(x/t,1);
 const f=fit(a,o);
 const values=[sat(a.x*a.y,8294400),sat(a.ppi,140),sat(a.h,240),sat(f.width,48),a.p.includes('OLED')?1:0];
 const weights=[o.work,o.text,o.speed,o.size,o.oled];
 const total=weights.reduce((a,b)=>a+b,0);
 if(!total||!a.h||(o.oled&&a.p==='-'))return null;
 return 100*values.reduce((v,x,i)=>v+x*weights[i],0)/total;
}
function snapshot(rows,d){
 return rows.flatMap(a=>{
   const prices=a.sources.flatMap(s=>{
     if(s.failed||s.end&&d>s.end)return [];
     return series(s,d,1).points.map(p=>p[1]);
   });
   return prices.length?[{...a,price:Math.min(...prices)}]:[];
 });
}
function drops(rows,day,axis,front){
 const prev=new Date(Date.parse(day)-86400000).toISOString().slice(0,10);
 const now=snapshot(rows,day),old=snapshot(rows,prev);
 const common=now.filter(a=>old.some(b=>a.id===b.id));
 const earlier=old.filter(a=>common.some(b=>a.id===b.id));
 const boundary=list=>front(list,axis).filter(o=>!o.by).map(o=>o.x.id);
 const current=boundary(common),past=boundary(earlier);
 return common.map(a=>{
  const before=earlier.find(b=>b.id===a.id).price;
  return {a,before,change:100*(before-a.price)/before,entry:current.includes(a.id)&&!past.includes(a.id)};
 }).filter(x=>x.change>0).sort((a,b)=>b.change-a.change);
}
if(typeof module!=='undefined')module.exports={series,fit,utility,drops};
