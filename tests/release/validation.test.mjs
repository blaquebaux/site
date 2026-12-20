import test from 'node:test';
import assert from 'node:assert/strict';
import {methods,run} from '../../toolkit/tests/engine.mjs';
import {version,criteria,criterion,lock,evaluate,restore,attach,splitDated,influence,omitIds,timing} from '../../toolkit/tests/validation.mjs';

const first=(id='blind',override={})=>lock({id,rows:structuredClone(methods[id].example),
  setting:methods[id].value,target:criterion(id).target,mode:'practice',source:'Illustrative',...override});

for(const id of Object.keys(methods)){
 test(id+' locks independent data and recomputes both scores on restore',()=>{
  const rows=structuredClone(methods[id].example);
  const plan=first(id,{rows}),before=structuredClone(plan.rows);
  rows[0][0]=12345;
  assert.deepEqual(plan.rows,before);
  assert.throws(()=>{plan.target=21},TypeError);
  assert.throws(()=>{plan.rows[0][0]=21},TypeError);
  assert.ok(!Object.hasOwn(plan,'second'));
  const result=evaluate(plan);
  assert.equal(result.second.length,criteria[id].example.length);
  assert.equal(result.result.reading,run(id,criteria[id].example,plan.setting).reading);
  const saved={version,kind:'review',plan:{...plan,baseline:1e8},second:result.second,
    verdict:'Accepted',result:{metrics:[],reading:'tampered'}};
  assert.deepEqual(restore(saved).review,result);
  assert.equal(restore({...saved,kind:'plan'}).review,null);
  assert.throws(()=>first(id,{target:NaN}));
  assert.throws(()=>first(id,{setting:methods[id].max+1}));
  const separate=first(id,{mode:'separate'});
  assert.throws(()=>evaluate(separate,plan.rows),/exactly match/);
  assert.deepEqual(evaluate(separate,result.second).result,result.result);
  if(!omitIds.has(id))assert.throws(()=>influence(id,plan.rows,plan.setting,plan.target));
 });
}
test('date rounding, gap exclusion, reattachment and withheld outcome isolation',async()=>{
 const csv='date,entry,return_pct\n'+[1,0,1,0,1,1,0,1,0,1,0].map((x,i)=>'2025-02-'+String(i+1).padStart(2,'0')+','+x+','+(i+1)).join('\n');
 const s=await splitDated(csv,30,2);
 assert.deepEqual(s.first.map(r=>r[1]),[1,2,3,4,5]);
 assert.deepEqual(s.second.map(r=>r[1]),[8,9,10,11]);
 const plan=first('blind',{rows:s.first,mode:'dated',window:s.window,source:'Imported · unverified'});
 assert.equal(plan.window.last,'2025-02-05');assert.equal(plan.window.start,'2025-02-08');
 const restored=restore({version,kind:'plan',plan}).plan;
 assert.deepEqual(attach(restored,s),s.second);
 const other=await splitDated(csv.replace(',10\n',',71\n'),30,2);
 assert.deepEqual(other.first,s.first);assert.notEqual(other.window.digest,s.window.digest);
 assert.throws(()=>attach(plan,other),/does not match/);
 assert.throws(()=>attach(plan,null),/does not match/);
 assert.throws(()=>lock({...plan,window:{...s.window,reserve:5}}));
 assert.throws(()=>evaluate(plan,s.second.slice(1)));
 assert.equal(evaluate(plan,s.second).value,8.98);
 for(const [pct,gap] of [[0,1],[51,1],[35.5,2],[30,9],[30,-1],[30,1.1]])await assert.rejects(splitDated(csv,pct,gap));
 for(const bad of [csv.replace('02-01','02-30'),csv.replace('02-02','02-01'),csv.replace('02-03','01-01'),
  csv.replace('entry','weight'),csv.replace(',1,1\n',',1,-101\n'),csv.replace(',1,10',',2,10'),csv.replace(',10\n',',10%\n'),
  csv.replace(',1,10',',1,1e500'),csv.replace(',0,2\n',',0,2,\n')])await assert.rejects(splitDated(bad,30,2));
});
test('invalid plans, leakage, identical files, mismatched sets and unsuitable domains',()=>{
 assert.throws(()=>restore({version,kind:'review',plan:{}}));
 assert.throws(()=>first('invalid'));
 assert.throws(()=>first('blind',{rows:[[1,1],[0,3]]}));
 assert.throws(()=>first('blind',{mode:'dated'}));
 assert.throws(()=>first('validation',{mode:'dated'}));
 assert.throws(()=>first('ledger',{target:1.5}));
 assert.throws(()=>first('ledger',{target:6}));
 assert.throws(()=>first('sleevemap',{target:.99}));
 assert.throws(()=>first('lookahead',{target:-1}));
 assert.throws(()=>first('blind',{mode:'separate',rows:[[1,-101],[0,0]]}));
 assert.throws(()=>evaluate(first('monotone',{mode:'separate'}),[[2,.25],[5,.39],[15,.47],[50,.6],[65,.79]]));
 assert.throws(()=>evaluate(first('budget',{mode:'separate'}),[[100,1],[100,2]]));
 assert.throws(()=>evaluate(first('blind',{mode:'separate'}),[[0,0],[0,0]]));
 assert.equal(evaluate(first('blind',{target:.03})).met,true);
 assert.equal(evaluate(first('lookahead',{target:0})).met,true);
});
test('delay has no wraparound, ties include original and costs are charged once',()=>{
 const r=timing([[1,1],[0,4],[1,80]],25);
 assert.equal(r.matched,1);assert.equal(r.onTime,.75);assert.equal(r.delayed,3.75);
 assert.equal(r.original,40.25);assert.equal(r.doubleCost,40);
 const last=timing([[0,-1],[1,2]],0);
 assert.equal(last.delayed,null);assert.equal(last.delayChange,null);
 const tie=timing([[1,1],[0,1],[0,1]],0);
 assert.equal(tie.ties,3);assert.equal(tie.atLeast,3);
});
test('insufficient omissions do not count as successes or failures',()=>{
 const r=influence('blind',[[1,.3],[0,0]],0,.2);
 assert.deepEqual([r.valid,r.flips,r.low,r.high,r.biggest],[0,0,null,null,null]);
 const input=[[1,.4],[1,-.8],[0,.4]];
 const x=influence('blind',input,0,0);
 assert.equal(x.valid,2);assert.equal(x.flips,1);assert.equal(x.runs[2].value,null);
 assert.equal(influence('validation',methods.validation.example,2,25).runs.length,2);
});

test('mismatch counts require the same number of decision dates',()=>{
 const plan=first('lookahead',{mode:'separate'});
 assert.throws(()=>evaluate(plan,criterion('lookahead').example.slice(1)),/same number of rows/);
});
