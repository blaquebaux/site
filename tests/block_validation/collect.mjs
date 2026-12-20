// Observe results only. Expected values come from benchmark.py in another process.
import {references, guides} from '../../block/reference.mjs';
import {initialScenario,validateScenario,scenarios,scenarioCases} from '../../block/builder/scenarios.mjs';
import {start} from '../../block/builder/presets.mjs';
import {pnl,extrema,legPL} from '../../block/builder/engine.mjs';
import {explainPosition} from '../../block/builder/guides.mjs';
import {money} from '../../assets/quant/common.mjs';
const rows=[];
const ticks=a=>Math.round((a.max-a.min)/a.step);
const snap=(a,n)=>Number((a.min+Math.round(n)*a.step).toFixed(8));
const samples=(a,n)=>Array.from({length:Math.min(n,ticks(a))+1},(_,j)=>snap(a,ticks(a)*j/Math.min(n,ticks(a))));
for(const r of references){
  const id=r.id,out={id,name:r.name,asset:r.asset,guide:guides[id],ref:r,tests:[]};
  rows.push(out);
  if(r.template){
    const p=start(r.template);
    out.book=p;out.limits=extrema(p);out.story=explainPosition(r.template,p);
    out.examples=out.story.examples.map(e=>[e.price,0,e.expiry]);
    const run=(x,y,iv=24,rate=4)=>{
      const legs=p.legs.map(l=>legPL(l,x,y,iv,rate));
      out.tests.push([x,y,[iv,rate],pnl({...p,iv,rate},x,y),legs]);
    };
    for(let j=0;j<=600;j++)run(j/2,0);
    for(const d of [1,12,45,365,730])for(const [iv,rate] of [[1,-10],[24,4],[100,0],[300,30]])
      for(const spot of [0,1,67,89.99,90,92.9,94.99,95,98.25,99.99,100,100.01,105,107.1,110,120,165,300])run(spot,d,iv,rate);
    run(p.price,p.left);
    continue;
  }
  const m=scenarios[id],p=initialScenario(id),{x:a,y:b}=m;
  out.spec=m;
  out.examples=scenarioCases(m,p).map(c=>[c.x,c.y,c.value]);
  const run=(x,y,t=p.terms)=>{
    const v=validateScenario(id,{x,y,terms:t});
    const {value,parts}=m.compute(v.x,v.y,v.terms);
    out.tests.push([x,y,t,value,Object.values(parts)]);
  };
  run(p.x,p.y);
  for(const x of samples(a,16))for(const y of samples(b,16))run(x,y);
  // Vary every editable term and combine all categorical choices.
  let variants=[p.terms];
  for(const [i,t] of m.terms.entries()){
    if(t.options)variants=variants.flatMap(v=>t.options.map((_,j)=>v.with(i,j)));
    else {
      const changed=[t.value+1,t.value-1,t.min,t.max].find(n=>n>=t.min&&n<=t.max&&n!==t.value&&!m.check?.(p.terms.with(i,n)));
      if(changed==null)throw Error(id+' term '+i);
      for(const [x,y] of [[p.x,p.y],[a.min,b.max],[a.max,b.min]])run(x,y,p.terms.with(i,changed));
    }
  }
  for(const t of variants){
    const points=axis=>{
      const values=new Set([axis.min,axis.max,axis.value]);
      for(const threshold of [...p.terms,100,0,1,2,3,4,5,7,1.12,7.3,4.25,80,90,110]){
        for(let k=-1;k<=1;k++){
          const v=snap(axis,(threshold-axis.min)/axis.step+k);
          if(v>=axis.min&&v<=axis.max)values.add(v);
        }
      }
      return values;
    };
    for(const x of points(a))run(x,p.y,t);
    for(const y of points(b))run(p.x,y,t);
    for(const x of samples(a,4))for(const y of samples(b,4))run(x,y,t);
  }
  if(id==='eqd_calendar_spread')for(const d of [1,45,730])for(const q of [1,100000])for(const put of [0,1])
    for(const spot of [40,85,100,101,120,160])for(const iv of [1,24,80])run(spot,iv,p.terms.with(1,d).with(5,q).with(6,put));
}
console.log(JSON.stringify({rows,rounding:[-.005,-.0049,0,.005].map(x=>money(x))}));
