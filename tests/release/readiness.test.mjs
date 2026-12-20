import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {lock,restorePlan,reveal,readCSV} from '../../capstone/experiment.mjs';
import {defaults,loadResearch,REPLAY_VERSION,matchBeta,replay} from '../../toolkit/replay/engine.mjs';
import {splitDated,attach,exposureLedger,lock as blindPlan,evaluate,compareOriginal} from '../../toolkit/tests/validation.mjs';
const day=i=>new Date(Date.UTC(2025,0,i+1)).toISOString().slice(0,10);
const s={source:'csv',slug:'bulkhead',bench:'SPY',test:'edge',target:0,cost:0,gap:1,reserve:30};
const fixture='date,design_pct,benchmark_pct\n'+Array.from({length:80},(_,i)=>day(i)+','+(i<56?i%2?.1:-.05:-1)+',0').join('\n');
test('Capstone checks both dated columns and the gap before restoring or revealing',async()=>{
 const rows=readCSV(fixture),p=await lock(rows,s);
 const digest=createHash('sha256').update(JSON.stringify(['capstone-plan/2',['csv','bulkhead','SPY',0,'edge',0,1,30],rows])).digest('hex');
 assert.equal(p.fingerprint,digest);assert.equal(p.early.length,55);assert.equal(p.reserved,24);
 assert.deepEqual(await restorePlan(p,readCSV(fixture.replaceAll('\n','\r\n'))),p);
 assert.ok(Math.abs((await reveal(p,rows)).second.score-100*(.99**24-1))<1e-10);
 for(const [index,column] of [[0,1],[55,2],[56,1],[79,2],[79,0]]){
  const copy=structuredClone(rows);
  copy[index][column]=column?.01:'2025-03-25';
  await assert.rejects(restorePlan(p,copy),/changed/);await assert.rejects(reveal(p,copy),/changed/);
 }
 await assert.rejects(restorePlan({...p,version:'capstone-plan/1'},rows),/older plan/);
 await assert.rejects(restorePlan({...p,settings:{...s,cost:1}},rows),/changed/);
});
test('Match beta changes only the short, respecting the wealth limit',()=>{
 for(const [beta,hedge] of [[0,0],[.5,50],[1.2,120],[2,200],[2.05,200],[3,200]]){
  const t={...defaults('stress'),beta,cost:25,basis:-8,cap:40,floor:16};
  const m=matchBeta(t);
  assert.deepEqual(m,{...t,hedge});
  assert.ok(Math.abs(replay('stress',m).path[10].a-(10*(beta-hedge/100)+8+hedge*25/1e4))<1e-9);
 }
 assert.throws(()=>matchBeta({beta:.501}));assert.throws(()=>matchBeta({beta:NaN}));
});
test('daily file costs remain independent of the selected diagnostic and zero is explicit',()=>{
 const rows=Array.from({length:36},(_,i)=>({date:day(i),return:i%2?.002:-.001,benchmark:.0001,turnover:.5}));
 const file={version:REPLAY_VERSION,id:'stale',dataset:'daily/1',inputs:defaults('stale'),rows};
 for(const [fee,pick] of [[33,'Benchmark'],[0,'Portfolio']]){
  const loaded=loadResearch({...file,historyCost:fee});
  const w=replay('walk',{...defaults('walk'),cost:loaded.cost,train:20},loaded.rows);
  assert.equal(w.windows[0].pick,pick);
  assert.equal(loaded.cost,fee);
 }
 assert.equal(loadResearch(file).cost,null);
 for(const historyCost of [-1,501,'0'])assert.throws(()=>loadResearch({...file,historyCost}));
});
const dated=(flag=i=>i%2,start=0)=>'date,entry,return_pct\n'+Array.from({length:20},(_,i)=>day(i+start)+','+flag(i)+','+i+'.00').join('\n');
test('exposure is compared by normalized observation, including partial file overlap',async()=>{
 const ledger=exposureLedger(),a=await splitDated(dated(),20,1);
 ledger.remember(a.window.firstDates,a.first);
 for(const text of [dated().replaceAll('\n','\r\n'),dated().replaceAll('.00',''),dated().replaceAll(',',', '),dated().split('\n').slice(0,17).join('\n')]){
  const b=await splitDated(text,50,1);
  assert.throws(()=>ledger.check(b),/already shown/);
 }
 ledger.check(await splitDated(dated(undefined,20),50,1));
});
test('unusable periods are refused before locking, without disclosing scores',async()=>{
 for(const bit of [0,1]){
  await assert.rejects(splitDated(dated(i=>i>=14?bit:i%2),30,1),/reserved sample/);
  await assert.rejects(splitDated(dated(i=>i<13?bit:i%2),30,1),/first sample/);
 }
 const a=await splitDated(dated(),10,1);
 assert.equal(a.second.length,2);
 const plan=blindPlan({id:'blind',rows:a.first,mode:'dated',target:0,source:'Imported · unverified',setting:0,window:a.window});
 const review=evaluate(plan,attach(plan,a));
 compareOriginal(review,a);
 assert.throws(()=>compareOriginal({...review,second:[[0,100],[1,100]]},a),/differ/);
});
