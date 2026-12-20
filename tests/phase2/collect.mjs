// Exercise the JS implementations. The oracle in verify.py receives only
// inputs when constructing expected results, including the closing clocks.
import {tools,defaults,exampleHistory,replay} from '../../toolkit/replay/engine.mjs';
import {readings} from '../../toolkit/replay/readings.mjs';
import {studies} from '../../block/builder/studies.mjs';
import {validateScenario,scenarioCases,initialScenario} from '../../block/builder/scenarios.mjs';
const rows=exampleHistory(),blocks=[],toolkit=[];
for(const m of Object.values(studies)){
 const {id}=m,p=initialScenario(id),tests=[],spec=m;
 const run=(x,y,terms=p.terms)=>{
  validateScenario(id,{x,y,terms});
  const {value,parts,events,endingMark}=m.compute(x,y,terms);
  tests.push([x,y,terms,value,Object.values(parts),events,endingMark]);
 };
 const grid=(a,n)=>Array.from({length:n+1},(_,i)=>+(a.min+a.step*Math.round(i*(a.max-a.min)/a.step/n)).toFixed(7));
 for(const x of grid(m.x,24))for(const y of grid(m.y,24))run(x,y);
 for(const [k,t] of m.terms.entries()){
  for(const v of new Set([t.min,t.max,Math.min(t.max,t.value+1)])){
   const a=p.terms.with(k,v);
   if(m.check?.(a))continue;
   for(const [x,y] of [[p.x,p.y],[m.x.min,m.y.max],[m.x.max,m.y.min]])run(x,y,a);
  }
 }
 if(id==='wheel_cycle')for(const x of [60,104.5,105,105.5,130])for(const y of [94.5,95,95.5])run(x,y,p.terms.with(4,1.25));
 if(id.startsWith('double_'))for(const x of [90,95,100,105,110])for(const d of [1,365,730])for(const iv of [1,40,80])run(x,iv,p.terms.with(3,d));
 run(p.x,p.y);
 for(const z of scenarioCases(m,p))run(z.x,z.y);
 blocks.push({id,spec,tests});
}
for(const [id,tool] of Object.entries(tools)){
 const cases=[];
 const run=(partial={},size=rows.length)=>{
  const t={...defaults(id),...partial};
  cases.push({t,size,result:replay(id,t,rows.slice(0,size))});
 };
 run();
 // The browser resets before each example. Derive the expected matched short
 // from that starting beta independently of the application click handler.
 readings[id].examples.forEach(([,p,action])=>run(action==='matchBeta'
  ?{hedge:Math.min(200,Math.round(100*defaults(id).beta))}:p));
 for(const [key,v] of Object.entries(tool.params)){
  for(const n of new Set([v.min,v.max,Math.min(v.max,v.value+(v.step||.125))])){
   if(id==='walk'&&key==='train'&&n>250||id==='drift'&&n>200&&key!=='limit')continue;
   run({[key]:n});
  }
 }
 if(id==='walk'){run({train:2,test:1,gap:0,wait:0},7);run({},64);run({test:23,gap:5},245);}
 if(id==='settlement')for(const delay of [0,1,2])for(const lag of [0,1])for(const grace of [1,2,5])for(const cash of [0,9000,50000])run({cash,delay,lag,grace});
 if(id==='prepayment')for(const coupon of [0,.25,6,12])for(const market of [0,4.5,12])for(const shock of [-300,0,300])run({coupon,market,shock,fee:100});
 if(id==='dependence')for(const prior of [0,1,2,4,5])for(const recovery of [0,40,80,100])for(const evidence of [0,1,2])for(const probability of [2,13,30])run({prior,recovery,evidence,probability});
 if(id==='drift')run({},80);
 if(id==='stale')run({},3);
 toolkit.push({id,name:tool.name,cases});
}
console.log(JSON.stringify({rows,blocks,toolkit}));
