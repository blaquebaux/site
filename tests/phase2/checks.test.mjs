import test from 'node:test';
import assert from 'node:assert/strict';
import {studies} from '../../block/builder/studies.mjs';
import {initialScenario,validateScenario} from '../../block/builder/scenarios.mjs';
import {referenceById} from '../../block/reference.mjs';
import {tools,defaults,replay,loadResearch,exampleHistory,REPLAY_VERSION} from '../../toolkit/replay/engine.mjs';
const run=(id,changes={},rows=exampleHistory())=>replay(id,{...defaults(id),...changes},rows);
const close=(x,y)=>assert.ok(Math.abs(x-y)<1e-8,x+' vs '+y);
const price=(id,x,y,updates={})=>{
 const p=initialScenario(id);
 Object.assign(p.terms,updates);validateScenario(id,{...p,x,y});
 return studies[id].compute(x,y,p.terms);
};
test('All 66 research previews have parent entries, boundaries, notes and three choices',()=>{
 assert.equal(Object.keys(studies).length,66);
 for(const m of Object.values(studies)){
  assert.ok(referenceById[m.parent]&&!referenceById[m.id]);
  assert.equal(m.cases.length,3);assert.ok(m.guide.every(s=>s.length>35));
  const p=initialScenario(m.id);
  for(const inputs of [{...p,x:NaN},{...p,y:m.y.max+1},{...p,terms:[]},{...p,bad:1}])assert.throws(()=>validateScenario(m.id,inputs));
  for(const [i,f] of m.terms.entries())assert.throws(()=>validateScenario(m.id,{...p,terms:p.terms.with(i,f.max+1)}));
 }
});
test('Wheel reconciles reserved cash, both strict exercise boundaries and inventory',()=>{
 for(const [x,y,shares,amount] of [[105,90,100,1350],[105,95,0,200],[105.5,94.5,0,1350],[65,90,100,-2650]]){
  const r=price('wheel_cycle',x,y);
  assert.equal(r.held,shares);assert.equal(r.value,amount);assert.equal(r.security,9500);
  close(r.events.reduce((s,e)=>s+e[1],0)+r.endingMark,r.value);
 }
 close(price('wheel_cycle',105,90,{4:1.25}).value,1475);
 close(price('wheel_cycle',105,95,{4:1.25}).value,200);
});
test('Two expiry structures retain time value and reject crossing strikes',()=>{
 for(const k of ['double_calendar','double_diagonal']){
  assert.ok(price(k,100,36).value>price(k,100,12).value);
  assert.throws(()=>price(k,100,25,{0:105}));
 }
 assert.throws(()=>price('double_diagonal',100,25,{2:0}));
 assert.throws(()=>price('double_calendar',100,25,{2:1}));
 close(price('forward_straddle',110,110).value,-700);
});
test('Rates neutral parallel move, FX interaction and fuel units',()=>{
 for(const id of ['curve_steepener','curve_flattener','curve_fly'])close(price(id,25,25).value,-100);
 close(price('curve_steepener',25,25,{1:600}).value,2400);
 close(price('hedged_equity',8,-10).value,7150);
 close(price('spark',60,4).value-price('clean_spark',60,4).value,2600);
});
test('Walk-forward only scores unseen rows, retains incomplete test and ignores purged information',()=>{
 const rows=exampleHistory().slice(0,70),before=run('walk',{},rows);
 assert.equal(before.partial,true);assert.equal(before.stats[3],7);
 rows[61].return=3;assert.deepEqual(run('walk',{},rows),before);
 rows[64].return=1;assert.equal(run('walk',{},rows).windows[0].pick,before.windows[0].pick);
 assert.throws(()=>run('walk',{train:70},rows));
 assert.throws(()=>run('walk',{},rows.map(({benchmark,...r})=>r)));
 assert.throws(()=>run('walk',{},rows.map(({turnover,...r})=>r)));
});
test('Clock equality, final exit and no-action control',()=>{
 const v=run('vintage');
 assert.equal(v.table[2][6],'Invest');assert.equal(run('vintage',{cutoff:13}).table[2][6],'Unreleased');
 assert.equal(run('vintage',{threshold:.3}).table[2][6],'Cash');
 close(run('members',{loss:-100}).table[3][5],-1.03/3);
 assert.equal(run('members').table[4][4],null);
 close(run('actions',{split:1,dividend:0}).stats[2],0);
});
test('Alerts retain an open spell, combine repeats and clear on recovery',()=>{
 const rows=exampleHistory().slice(0,8).map((r,i)=>({...r,return:[0,0,-.01,-.01,-.01,0,0,-.01][i]}));
 const d=run('drift',{base:2,span:2,limit:50},rows);
 assert.equal(d.table.length,2);assert.equal(d.active,true);assert.equal(d.table[0][1],rows[6].date);
 assert.equal(run('stale',{run:2,block:6},rows).stats[1],null);
 assert.equal(run('stale',{run:2},rows).stats[3],2);
});
test('Reverse stress includes zero and exact target, respects protective and infeasible cases',()=>{
 assert.equal(run('stress',{hedge:120}).stats[0],null);
 assert.equal(run('stress',{basis:-18}).stats[0],0);
 assert.equal(run('stress',{beta:1,hedge:0,basis:0,cap:15}).stats[0],15);
 assert.equal(run('stress',{beta:1,hedge:0,basis:0,cap:14}).stats[0],null);
});
test('Versioned input, malformed schemas, duplicate dates and tampering',()=>{
 const rows=exampleHistory();
 const original={version:REPLAY_VERSION,dataset:'daily/1',id:'walk',inputs:defaults('walk'),rows};
 const loaded=loadResearch({...original,result:{stats:[1e8]},guide:{note:'injected'}});
 assert.deepEqual(replay('walk',loaded.inputs,loaded.rows),run('walk'));
 for(const bad of [{id:'constructor'},{version:'bb-block/research-1'},{rows:[rows[0],rows[0]]},{rows:[...rows,{spot:2}]},{dataset:'other'},{inputs:{...original.inputs,gap:-1}}])assert.throws(()=>loadResearch({...original,...bad}));
 for(const key of Object.keys(tools))assert.throws(()=>replay(key,{...defaults(key),extra:1},rows));
});
test('Every Phase II illustration round-trips and rejects missing terms',()=>{
 assert.equal(Object.keys(tools).length,31);
 for(const [id,s] of Object.entries(tools))if(s.kind==='lab'&&!s.dataset){
  const file={id,version:REPLAY_VERSION,dataset:'illustrative/1',inputs:defaults(id)};
  const {inputs}=loadResearch({...file,result:{stats:[999]},fixture:{invalid:true}});
  assert.deepEqual(replay(id,inputs),run(id));
  assert.throws(()=>loadResearch({...file,inputs:{}}));
  assert.throws(()=>loadResearch({...file,dataset:'daily/1',rows:exampleHistory()}));
 }
});
test('Fill rules, split cash and daily changes reconcile even without model marks',()=>{
 for(const model of [0,1]){
  const r=run('chain',{model,rate:0,fee:0});
  assert.deepEqual(r.stats,[398,390,2,0]);
  assert.match(r.table[2][6],/Stale/);assert.match(r.table[3][6],/Missing/);
  assert.equal(r.table[4][12],2);assert.equal(r.table[4][7],50);
  for(let i=0;i<2;i++)close(r.table.reduce((a,v)=>a+v[18+i],0),r.stats[i]);
 }
});
test('Clock alignment and abstentions are sensitive to event and release times',()=>{
 const table=run('calendar',{delay:180}).table;
 assert.equal(table[0][2],21);assert.equal(table[1][2],20);assert.equal(table[2][1],15.5);
 assert.equal(table[3][5],'Closed');
 assert.equal(run('events',{hour:9}).stats[2],0);
 assert.equal(run('placebo',{band:0}).stats[2],0);
 assert.equal(run('stops',{stop:8}).stats[3],0);
 const c=run('calibration',{shrink:100});close(c.stats[0],c.stats[1]);
 assert.equal(run('regime',{cut:36}).stats[3],1);
});
test('Calendar, counterfactual and release controls',()=>{
 for(const id of ['rebalance','threshold'])for(const r of run(id,{cost:0}).table)close(r[3],r.at(id==='threshold'?4:5));
 for(const row of run('monitor',{asof:11}).table)close(row[4],row[5]);
 assert.ok(run('monitor').table.some(r=>r[4]!==r[5]));
 const [a,b]=run('interaction',{weight:0}).stats;close(a,b);
 assert.equal(run('liquidity',{volume:100}).stats[0],run('liquidity',{volume:100}).stats[1]);
});
test('Cloned market hedge and option limits have the expected signs',()=>{
 close(price('sector_hedge',6,-9,{4:100}).value,-10);
 close(price('triangle',1.1,165).value,-10);
 close(price('perp_funding',0,0).value,-10);
 close(price('grain_fly',6,5).value,-10);
 for(const key of ['call_ladder','put_ladder']){
  const s=key==='call_ladder'?1:-1;
  close(price(key,100+15*s,1).value,900);close(price(key,100+40*s,1).value,-1100);
 }
});
