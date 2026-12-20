import {presets,start} from '../../block/builder/presets.mjs';
import {references} from '../../block/reference.mjs';
import {validate,pnl,extrema,entryCash} from '../../block/builder/engine.mjs';
import {scenarios,initialScenario,validateScenario} from '../../block/builder/scenarios.mjs';
import {studies} from '../../block/builder/studies.mjs';
import {example,audit,readCSV} from '../../toolkit/audit/engine.mjs';
import {join} from 'node:path';
import {defaults,replay} from '../../toolkit/replay/engine.mjs';
import {writeFileSync} from 'node:fs';
let seed=45591;const rnd=()=> (seed=seed*16807%2147483647)/2147483647;
const save=(k,data)=>writeFileSync(join(process.argv[2],k+'.json'),JSON.stringify(data));
const books=[],audits=[],cases=[],errors=[],badLinks=[];
for(const name of Object.keys(presets)){
 const standard=references.some(r=>r.template===name);
 for(let k=0;k<=3;k++){
  const p=start(name);
  if(k===1)p.legs.forEach((l,i)=>{l.qty*=i+2;l.premium=Number((l.premium*.84).toFixed(5))});
  if(k===2)p.legs.forEach((l,i)=>{l.side=-l.side;if(l.kind!=='stock')l.strike+=(i-1)*1.25;});
  if(k===3){p.legs=p.legs.slice(0,4);p.legs=p.legs.concat(p.legs.map(l=>({...l,side:-l.side})))}
  validate(p);
  const prices=[...new Set([0,1,55,80,90,95,100,105,110,125,150,1000,...p.legs.filter(l=>l.kind!=='stock').flatMap(l=>[l.strike-.01,l.strike,l.strike+.01])])].sort((a,b)=>a-b);
  const tests=prices.flatMap(s=>[[0,24,4],[1,1,-10],[12,24,4],[45,300,30],[730,75,-2]].map(([d,iv,rate])=>[s,d,iv,rate,pnl({...p,days:Math.max(45,d),iv,rate},s,d)]));
  books.push({name,standard,k,p,limits:extrema(p),entry:entryCash(p),tests});
 }
}
save('books',books);
for(let i=0;i<100;i++){
 const rows=i===0?readCSV(example()):Array.from({length:i<12?2+i:Math.round(50+rnd()*450)},(_,j)=>({date:new Date(Date.UTC(2004,0,j+1)).toISOString().slice(0,10),return:i===1?0:+((rnd()-.46)/12).toFixed(7),benchmark:+((rnd()-.48)/10).toFixed(7),turnover:+(rnd()*.9).toFixed(6)}));
 if(i===2)rows.at(-1).return=-1;
 if(i===3)rows.forEach(r=>r.turnover=0);
 if(i===4)rows.forEach(r=>{delete r.benchmark;delete r.turnover});
 const bps=i<5?0:Math.round(rnd()*3000)/10,budget=1+Math.floor(rnd()*50);
 const r=audit(rows,{bps,budget});
 const {gross,benchmark,adjusted,...stats}=r;
 const {values,drawdown,...net}=adjusted;
 audits.push({i,rows,bps,budget,stats,net,gross:gross.net,benchmark:benchmark?.net})
}
save('audits',audits);
const models=Object.values({...scenarios,...studies});
for(const m of models){
 const pick=(a,k)=>{const n=k===0?a.min:k===1?a.max:k===2?a.value:a.min+(a.max-a.min)*rnd();return a.step?+(a.min+Math.round((n-a.min)/a.step)*a.step).toFixed(7):a.integer||a.options?Math.round(n):+n.toFixed(4)};
 let passed=0,skipped=0;
 const linked=m.parent&&references.find(x=>x.id===m.parent);
 if(m.parent&&!linked)badLinks.push(m.id);
 for(let j=0;j<400;j++){
  const v={x:pick(m.x,j),y:pick(m.y,j),terms:m.terms.map(a=>pick(a,j))};
  try{validateScenario(m.id,v)}catch(e){skipped++;continue}
  try{
   const z=m.compute(v.x,v.y,v.terms);
   const sum=Object.values(z.parts).reduce((a,b)=>a+b,0);
   if(!Number.isFinite(z.value)||!Number.isFinite(sum)||Math.abs(z.value-sum)>.00001||/Infinity|NaN|undefined/.test(z.note))throw Error(JSON.stringify(z));
   passed++;
  }catch(e){if(errors.length<20)errors.push({id:m.id,v,msg:e.message.slice(0,250)})}
 }
 cases.push({id:m.id,passed,skipped});
}
const tie=readCSV('date,return,benchmark\n2026-01-05,0.10,0.21\n2026-01-06,0.10,0\n2026-01-07,0.50,-0.50');
const training=replay('walk',{...defaults('walk'),train:2,gap:0,cost:0},tie);
const summary={nModels:models.length,success:cases.reduce((s,r)=>s+r.passed,0),skips:cases.reduce((s,r)=>s+r.skipped,0),errors,badLinks,training,cases};
save('edges',summary);
console.log(books.length,audits.length,summary.nModels,summary.success,summary.skips,errors.length,badLinks.length,JSON.stringify(errors.slice(0,1)).slice(0,300));

if(errors.length||badLinks.length||cases.some(x=>!x.passed))throw Error("Ledger consistency failure");
