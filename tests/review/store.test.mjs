import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,statSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {DatabaseSync} from 'node:sqlite';
import {catalogue,verifyRecord} from '../../scripts/review/calculate.mjs';
import {openStore,Refusal} from '../../scripts/review/store.mjs';
const a='analyst',r='risk',o='operations',f='affiliate';
const input=(id='settlement',over={})=>({id,inputs:{...catalogue.find(t=>t.id===id).inputs,...over}});
const fails=(fn,code=403)=>assert.throws(fn,e=>e instanceof Refusal&&e.status===code);
function env(t,options={}){
 const dir=mkdtempSync(join(tmpdir(),'review-test-'));
 let now=Date.UTC(2025,2,3,16);
 const create=()=>openStore(dir,{clock:()=>now,...options});
 let store=create();
 t.after(()=>{store.close();rmSync(dir,{recursive:true,force:true});});
 const key=(role,tenant='Elm')=>readFileSync(join(dir,tenant+'-'+role+'.txt'),'utf8').trim();
 const run=(role,action,data={},workspace='Elm')=>store.handle(key(role,workspace),{tenant:workspace,action,...data});
 const sign=(study=input(),workspace='Elm')=>{
  const id=run(a,'submit',{study},workspace).view.active.id;
  run(r,'approve',{id},workspace);return {id};
 };
 return {get store(){return store;},dir,run,key,sign,wait:minutes=>now+=minutes*60000,reopen(){store.close();store=create();}};
}
test('All 34 illustrations agree with Python and reproduce after signing',t=>{
 const x=env(t);assert.equal(catalogue.length,34);
 for(const c of catalogue){
  const sel=x.sign(input(c.id));
  const checked=x.run(r,'inspect',sel);
  assert.equal(checked.inspection.id,c.id);
 }
});
test('Different identities, explicit workspace, exact revision, pending approval and refusal log',t=>{
 const x=env(t),{run}=x;
 fails(()=>x.store.handle('no credential',{action:'overview',tenant:'Elm'}),401);
 const id=run(a,'submit',{study:input()}).view.active.id;
 fails(()=>run(a,'approve',{id}));fails(()=>run(a,'read',{id}),409);
 fails(()=>run(r,'approve',{id:'outdated'}),409);
 fails(()=>run(a,'overview',{tenant:'Elm'},'Bay'));
 assert.equal(run(r,'overview',{},'Bay').view.active,null);
 fails(()=>run(r,'approve',{id},'Bay'),409);
 run(r,'approve',{id});fails(()=>run(r,'approve',{id}),409);
 assert.ok(run(r,'overview').view.events.some(e=>e.ok===0));
 const other=x.sign(input('repo'),'Bay');
 assert.notEqual(id,other.id);fails(()=>run(a,'read',other),409);
 assert.equal(run(a,'read',{id}).receipt.record.study.id,'settlement');
 assert.equal(run(a,'read',other,'Bay').receipt.record.study.id,'repo');
});
test('Only bounded input values are accepted. Caller-supplied outputs and clocks are denied',t=>{
 const {run}=env(t);
 for(const study of [input('repo',{terms:[]}),input('dependence',{prior:-1}),input('settlement',{fx:1.345}),
  {...input(),rows:[]},{...input(),result:5},input('release',{extra:3}),{id:'walk',inputs:{}}])fails(()=>run(a,'submit',{study}),400);
 fails(()=>run(r,'overview',{now:1}),400);fails(()=>run(a,'submit',{study:input(),role:'risk'}),400);
 assert.equal(run(r,'overview').view.active,null);
});
test('Numerical disagreement prevents freezing or signing',t=>{
 let ok=false;
 const {run}=env(t,{check:()=>{if(!ok)throw new Refusal('disagreement',409);}});
 fails(()=>run(a,'submit',{study:input()}),409);ok=true;
 const id=run(a,'submit',{study:input()}).view.active.id;
 ok=false;fails(()=>run(r,'approve',{id}),409);
 assert.equal(run(r,'overview').view.active.approved,null);
});
test('A signed file survives a restart and detects paired edits and a foreign key',t=>{
 const x=env(t),other=env(t),sel=x.sign(input('prepayment'));
 const packet=x.run(a,'read',sel).receipt,key=x.store.publicKey;
 assert.equal(verifyRecord(packet,key).study.id,'prepayment');
 x.reopen();assert.deepEqual(x.run(a,'read',sel).receipt,packet);
 assert.throws(()=>verifyRecord(packet,other.store.publicKey));
 for(const modify of [s=>s.inputs.speed++,s=>s.fixture.face++,s=>s.result.stats[0]++,s=>{s.model='edited';},s=>{s.inputs.speed++;s.result.stats[0]++;}]){
  const copy=structuredClone(packet);modify(copy.record.study);assert.throws(()=>verifyRecord(copy,key));
 }
 assert.equal(statSync(join(x.dir,'review.key')).mode&0o777,0o600);
});
test('Status has a separate audience, a one-use limit and no trading or training exception',t=>{
 const {run,sign}=env(t),s=sign();
 fails(()=>run(f,'status'));fails(()=>run(r,'grant',s),409);
 run(a,'request',s);fails(()=>run(a,'grant',s));run(r,'grant',s);
 for(const role of [a,r,o,f])for(const op of ['portfolio','training'])fails(()=>run(role,op));
 fails(()=>run(r,'status'));fails(()=>run(f,'read',s));
 const reply=run(f,'status');assert.deepEqual(Object.keys(reply.view).sort(),['events','notice','now','role','tenant']);
 assert.ok(!JSON.stringify(reply).includes(s.id));fails(()=>run(f,'status'));
 run(a,'request',s);run(r,'decline',s);fails(()=>run(f,'status'));
 run(a,'request',s);run(r,'grant',s);run(r,'withdraw');fails(()=>run(f,'status'));
});
test('Staleness, expiry, exception lifetime and deletion on restart use the server clock',t=>{
 const x=env(t),{run,wait}=x,s=x.sign();
 run(a,'request',s);run(r,'grant',s);wait(10);fails(()=>run(f,'status'));
 wait(5);run(a,'read',s);wait(.01);fails(()=>run(a,'read',s),409);
 run(o,'refresh');run(a,'read',s);wait(44.99);
 fails(()=>run(a,'read',s));fails(()=>run(o,'refresh'));
 wait(60);x.reopen();
 const v=run(r,'overview').view;assert.ok(v.deleted&&!v.active&&!v.previous);assert.ok(v.events.find(e=>e.action==='retention'));
});
test('A revoked credential and the read meter stay revoked or consumed across recovery',t=>{
 const {run,sign,wait}=env(t),s=sign();run(a,'read',s);run(o,'backup',s);
 run(a,'request',s);run(r,'grant',s);run(r,'revoke');fails(()=>run(a,'overview'),401);
 wait(10);run(o,'incident');fails(()=>run(o,'incident'),409);fails(()=>run(o,'deliver'),409);
 fails(()=>run(o,'notice'));run(r,'notice');run(o,'deliver');fails(()=>run(o,'deliver'),409);
 assert.equal(run(f,'overview').view.notice,'Delivered');
 wait(30);run(o,'restore');fails(()=>run(a,'read',s),401);run(r,'reinstate');
 fails(()=>run(a,'read',s),409);run(o,'refresh');fails(()=>run(f,'status'));
 run(a,'read',s);run(a,'read',s);fails(()=>run(a,'read',s),429);
});
test('Restore fails closed on a delayed return, a stale backup or a damaged signature',t=>{
 for(const mode of ['stale','late','damage']){
  const {dir,run,sign,wait}=env(t),s=sign();
  run(o,'backup',s);
  if(mode==='stale'){wait(10.01);fails(()=>run(o,'incident'),409);continue;}
  run(o,'incident');
  if(mode==='late')wait(30.01);
  else{const db=new DatabaseSync(join(dir,'backup.sqlite'));db.exec("UPDATE copies SET payload='{}'");db.close();}
  fails(()=>run(o,'restore'),409);assert.ok(run(o,'overview').view.incident);fails(()=>run(a,'read',s),409);
 }
});
test('Reject, version change and rollback never inherit prior sharing, old selections or backup',t=>{
 const {run,sign}=env(t),s=sign();run(o,'backup',s);run(a,'request',s);run(r,'grant',s);
 const rejected=run(a,'submit',{study:input('valuation')}).view.active.id;
 run(r,'reject',{id:rejected});assert.equal(run(a,'overview').view.active.id,s.id);
 const next=sign(input('settlement',{cash:0}));fails(()=>run(a,'read',s),409);fails(()=>run(f,'status'));
 run(o,'backup',next);run(o,'rollback',next);fails(()=>run(a,'read',next),409);
 const v=run(a,'read',s).view;assert.ok(!v.backupAt&&!v.exception);assert.equal(v.active.id,s.id);
});
test('Confirmed deletion clears primary and recovery copies while retaining decision metadata',t=>{
 const x=env(t),s=x.sign();x.run(o,'backup',s);
 fails(()=>x.run(o,'erase',{confirm:'ERASE Bay'}),400);fails(()=>x.run(a,'erase',{confirm:'ERASE Elm'}));
 x.run(o,'erase',{confirm:'ERASE Elm'});x.reopen();
 const v=x.run(o,'overview').view;
 assert.ok(v.deleted&&!v.active&&!v.backupAt);
 fails(()=>x.run(o,'restore'),410);assert.ok(!JSON.stringify(v.events).includes(s.id));
 const db=new DatabaseSync(join(x.dir,'backup.sqlite'));
 assert.equal(db.prepare('SELECT count(*) n FROM copies').get().n,0);db.close();
});

test('Prior approvals remain immutable across changes, rollback and restart until erasure',t=>{
 const x=env(t),{run,sign}=x;
 const first=sign(),second=sign(input('repo')),last=sign(input('prepayment'));
 run(o,'rollback',last);x.reopen();
 const historical=run(r,'historical',first);
 assert.equal(historical.view.active.id,second.id);
 assert.equal(historical.historical.study.id,'settlement');
 assert.equal(historical.view.versions.length,3);
 assert.ok(!run(a,'overview').view.versions);
 fails(()=>run(a,'historical',first));fails(()=>run(r,'historical',first,'Bay'),404);
 const db=new DatabaseSync(join(x.dir,'review.sqlite'));
 assert.throws(()=>db.exec("UPDATE archive SET packet='{}'"),/immutable version/);
 assert.throws(()=>db.exec('DELETE FROM log'),/append only/);
 run(o,'erase',{confirm:'ERASE Elm'});
 assert.equal(db.prepare("SELECT count(*) n FROM archive WHERE tenant='Elm'").get().n,0);
 db.close();fails(()=>run(r,'historical',first),410);
});
test('Held exception closes on source refresh, new submission and at rights expiry',t=>{
 const {run,sign,wait}=env(t),s=sign();
 run(a,'request',s);run(r,'grant',s);run(o,'refresh');fails(()=>run(f,'status'));
 run(a,'request',s);run(r,'grant',s);const v=sign(input('repo'));fails(()=>run(f,'status'));
 wait(55);run(o,'refresh');run(a,'request',v);run(r,'grant',v);wait(5);
 fails(()=>run(f,'status'));fails(()=>run(r,'historical',s));
});
