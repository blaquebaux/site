import test from 'node:test';
import assert from 'node:assert/strict';
import {controlDesk} from '../../toolkit/replay/controls.mjs';
import {tools,defaults,replay,loadResearch,REPLAY_VERSION} from '../../toolkit/replay/engine.mjs';
import {initialScenario} from '../../block/builder/scenarios.mjs';
import {studies} from '../../block/builder/studies.mjs';

const base='illustration A',a='analyst',r='reviewer',o='operator';
function exercise(approved=true){
 const {request,state,matches}=controlDesk();
 const expect=(user,action,ok=true,source=base)=>{
  const row=request(user,action,source);
  assert.equal(row.ok,ok,action+' by '+user+' returned '+row.reason);
  return row.reason;
 };
 const wait=n=>{for(let i=0;i<n;i++)expect(o,'advance');};
 if(approved){expect(a,'submit');expect(r,'approve');}
 return {expect,state,matches,wait};
}
test('Default deny, separation of duties and an immutable decision sequence',()=>{
 const {expect,state,matches}=exercise(false);
 for(const user of ['outside','unknown','constructor','__proto__'])expect(user,'submit',false);
 expect(o,'submit',false);expect(a,'submit',false,null);expect(a,'read',false);
 expect(a,'submit');expect(a,'submit',false);expect(a,'approve',false);expect(o,'approve',false);
 expect(a,'read',false);expect(r,'approve',false,'edited');expect(r,'approve');
 assert.ok(matches(base));assert.ok(!matches('edited'));expect(a,'read',false,'edited');
 expect(a,'other',false);expect('outside','read',false);expect(a,'read');
 const log=state().events;
 log.forEach((row,i)=>{assert.equal(row.seq,i+1);assert.ok(Object.isFrozen(row));assert.ok(!JSON.stringify(row).includes(base));});
 log.pop();assert.equal(state().events.length,log.length+1);
});
test('Quota is per session even across new submissions',()=>{
 const {expect,state}=exercise();
 for(let i=0;i<3;i++)expect(a,'read');
 expect(a,'read',false);expect(a,'submit',true,'B');expect(r,'approve',true,'B');
 expect(a,'read',false,'B');assert.equal(state().used,3);
});
test('An exception permits one analyst status only and cannot override prohibitions',()=>{
 const {expect,state}=exercise();
 expect(a,'affiliate',false);expect(a,'exception',false);expect(r,'exception');
 for(const user of [a,r,o,'outside'])for(const act of ['training','portfolio'])expect(user,act,false);
 expect(r,'affiliate',false);expect(o,'affiliate',false);expect(a,'affiliate',false,'wrong');
 expect(a,'affiliate');expect(a,'affiliate',false);assert.ok(!state().delegate);
 expect(r,'exception');expect(a,'submit',true,'B');assert.ok(!state().delegate);
 expect(r,'approve',true,'B');expect(a,'affiliate',false,'B');
});
test('Revocation survives a recovery and closes affiliate access',()=>{
 const {expect,state}=exercise();
 expect(o,'backup');expect(r,'exception');expect(a,'revoke',false);expect(r,'revoke');
 expect(o,'incident');expect(o,'restore');expect(r,'exception',false);expect(a,'read',false);expect(a,'affiliate',false);
 assert.ok(state().revoked&&!state().delegate);
});
test('Freshness and rights expiration are separate gates',()=>{
 const {expect,wait}=exercise();
 wait(1);expect(a,'read');wait(1);assert.match(expect(a,'read',false),/older/);
 expect(a,'refresh',false);expect(o,'refresh');expect(a,'read');wait(3);expect(o,'refresh');
 wait(1);assert.match(expect(a,'read',false),/expired/);expect(o,'refresh',false);
});
test('Recovery at both limits, no reset of clock or exception, stale access blocked',()=>{
 const {expect,state,wait}=exercise();
 expect(a,'backup',false);expect(o,'backup');expect(r,'exception');wait(1);expect(o,'incident');
 expect(a,'read',false);expect(o,'refresh',false);wait(1);expect(o,'incident',false);
 assert.equal(state().incident,10);wait(2);expect(o,'restore');expect(o,'restore',false);
 assert.ok(!state().delegate);expect(a,'read',false);expect(o,'refresh');expect(a,'read');
});
test('Missing, old or late recovery copies cannot reopen a review',()=>{
 for(const [backup,before,after] of [[false,0,1],[true,2,1],[true,0,4],[true,0,6]]){
  const {expect,state,wait}=exercise();
  if(backup)expect(o,'backup');
  wait(before);expect(o,'incident');wait(after);expect(o,'restore',false);
  assert.equal(state().incident,before*10);assert.ok(!state().approved);
 }
});
test('Each simulated incident notice requires independent clearance and can be recorded once',()=>{
 const {expect,state}=exercise();
 expect(o,'backup');expect(r,'approveNotice',false);
 for(let i=0;i<2;i++){
  expect(o,'incident');expect(o,'recordNotice',false);expect(o,'approveNotice',false);
  expect(r,'approveNotice');expect(r,'recordNotice',false);expect(o,'recordNotice');
  assert.equal(state().notice,'Recorded');expect(o,'recordNotice',false);expect(o,'restore');
 }
});
test('Rollback invalidates evidence and forces review of the new version',()=>{
 const {expect,state}=exercise();expect(o,'backup');expect(r,'exception');expect(r,'rollback',false);expect(o,'rollback');
 const s=state();assert.equal(s.release,1);assert.ok(!s.hasBackup&&!s.approved&&!s.delegate);
 expect(a,'read',false);expect(a,'submit');expect(r,'approve');expect(a,'read');
});
test('Manual and automatic deletion clear both copies and keep only local decisions',()=>{
 for(const automatic of [false,true]){
  const {expect,state,wait}=exercise();expect(o,'backup');expect(r,'exception');
  if(automatic){wait(11);assert.ok(!state().deleted);wait(1);}
  else{expect(r,'delete',false);expect(o,'delete');}
  const s=state();assert.ok(s.deleted&&!s.hasBackup&&!s.approved&&!s.delegate);
  expect(o,'restore',false);expect(a,'read',false);expect(a,'submit',false);
 }
});
for(const id of ['cascade','netting','valuation','release','settlement','prepayment','dependence'])test(id+' reloads only matching records and settings',()=>{
 const inputs=defaults(id),{dataset,fixture}=tools[id];
 const data=JSON.parse(JSON.stringify({version:REPLAY_VERSION,id,inputs,dataset,fixture,
  review:JSON.stringify([id,dataset,inputs]),result:{stats:[-99999]}}));
 const restored=loadResearch(data);
 assert.deepEqual(replay(id,restored.inputs,restored.rows),replay(id,inputs,[]));
 for(const edit of [{fixture:{}},{inputs:{...inputs,[Object.keys(inputs)[0]]:0}},{review:null},{rows:[]},{dataset:'daily/1'}]){
  assert.throws(()=>loadResearch({...data,...edit}));
 }
});
test('Funding stress consumes bills first and never sells the same assets twice',()=>{
 const x=replay('cascade',{...defaults('cascade'),cut:50,scale:200,fail:2,cash:0},[]);
 assert.equal(x.stats[1],26000);assert.ok(x.stats[2]>0);
 let bills=0,bonds=0;
 for(const row of x.table){bills+=row[9];bonds+=row[10];if(bonds>0)assert.equal(bills,12000);}
 assert.equal(bonds,14000);
});
test('Netting stays inside each set and the original research release can be reproduced',()=>{
 const x=replay('netting',{...defaults('netting'),state:2},[]);
 for(const row of x.table.filter(r=>r[3]!=='Confirmed')){assert.equal(row[6],0);assert.equal(row[7],row[4]);}
 const y=replay('release',{fee:5,cut:40,patch:0},[]);assert.deepEqual(y.stats,[140,140,0,0]);
 for(const row of y.table)assert.equal(row[9],row[10]);
});
test('Reverse convertible retains full principal exactly at the terminal barrier',()=>{
 const id='reverse_convertible',t=initialScenario(id).terms,[n,b,r]=t;
 const value=x=>studies[id].compute(x,5,t).value;
 assert.equal(value(b),value(b+1));assert.ok(Math.abs(value(b)-value(b-1)-n*(101-b)*r/10000)<1e-7);
});
