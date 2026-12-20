import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {studies,design,run,record,reopen,score} from '../../labs/experiments.mjs';

test('all active research entries have a distinct experiment, rationale and reproducible scenario pair',()=>{
  const catalog=JSON.parse(readFileSync(new URL('../../research-registry.json',import.meta.url)));
  const active=catalog.entries.filter(e=>e.category==='active');
  assert.equal(active.length,25);
  assert.deepEqual(studies.map(s=>s.id).sort(),active.map(e=>e.slug).sort());
  for(const key of ['question','why','formula'])assert.equal(new Set(studies.map(s=>s[key])).size,25);
  for(const s of studies){
    assert.ok(s.setup!==s.check&&s.why.length>80&&s.formula.length>50,s.id);
    const rows=run(s.id,s.initial,s.threshold,true).rows;
    assert.ok(rows.some(r=>r.results[0]!==r.results[1]));
    for(const side of [0,1])assert.ok(new Set(rows.map(r=>r.results[side])).size>1,s.id);
  }
});

test('a plan withholds second-case material and a review recalculates all derived fields',()=>{
  for(const s of studies){
    const result=run(s.id,s.initial,s.threshold,true);
    const plan=record(result,false);
    for(const key of ['results','rows','check','ranges','pass'])assert.ok(!(key in plan));
    assert.ok(!JSON.stringify(plan).includes(s.check));
    const first=reopen(plan);
    assert.ok(!first.revealed&&first.result.rows.every(r=>r.results.length===1));
    const fake={...record(result,true),results:[1000,1000],pass:!result.pass,rows:[],ranges:[]};
    assert.deepEqual(reopen(JSON.parse(JSON.stringify(fake))),{revealed:true,result});
    for(const change of [{rule:'wrong'},{setup:'different'},{check:''},{target:null},{id:'invalid'},{version:0}]){
      assert.throws(()=>reopen({...fake,...change}));
    }
  }
});

test('limits include ties, recognize no-trade bands, and handle an empty or full passing set',()=>{
  for(const s of studies){
    const x=s.initial,y=score(s,x)[0],sense=s.lower?-1:1;
    if(Number(y.toFixed(3))===y){
      assert.equal(run(s.id,x,y).pass,true);
      assert.equal(run(s.id,x,Number((y+sense*.001).toFixed(3))).pass,false);
    }
    assert.deepEqual(run(s.id,x,sense*500,true).ranges,[]);
    assert.deepEqual(run(s.id,x,-sense*500,true).ranges,[[s.min,s.max]]);
  }
  assert.deepEqual(run('beyond',20,0,true).ranges,[[11,19]]);
  assert.deepEqual(run('bounce',.35,0,true).ranges,[[.35,.8]]);
  assert.deepEqual(run('base',55,-7,true).ranges,[[10,16]]);
  assert.deepEqual(run('bore',83,.25,true).ranges,[[79,88]]);
});

test('bad inputs fail before a test or a saved review can run',()=>{
  for(const s of studies){
    for(const x of [null,'',NaN,Infinity,s.min-s.step,s.max+s.step,s.min+s.step/2])
      assert.throws(()=>run(s.id,x,s.threshold));
    for(const y of [undefined,null,NaN,Infinity,0.0001,501,-501,'3'])
      assert.throws(()=>run(s.id,s.initial,y));
  }
  for(const x of [null,[],{},'bad'])assert.throws(()=>reopen(x));
  assert.throws(()=>design('constructor'));
});

test('every displayed range agrees with passing rows under customized thresholds',()=>{
  for(const s of studies){
    for(const y of [-30,-1,0,.15,1,7,15,105]){
      for(const revealed of [false,true]){
        const {rows,ranges}=run(s.id,s.initial,y,revealed);
        for(const {x,pass,results} of rows){
          assert.equal(ranges.some(([a,b])=>a<=x&&x<=b),pass);
          assert.equal(pass,results.every(n=>s.lower?n<=y:n>=y));
        }
      }
    }
  }
});
