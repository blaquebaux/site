import test from 'node:test';
import assert from 'node:assert/strict';
import {audit,readCSV} from '../../toolkit/audit/engine.mjs';
import {defaults,replay} from '../../toolkit/replay/engine.mjs';
import {studies} from '../../block/builder/studies.mjs';
import {exchange} from '../../assets/quant/exchange.mjs';
import {methods,run,parse} from '../../toolkit/tests/engine.mjs';

for(const delta of [0,-1e-7,1e-7]){
  test('Walk-forward, 110 × 1.10 vs 121, first return change '+delta,()=>{
    const rows=readCSV('date,return,benchmark\n2026-01-05,0.10,0.21\n2026-01-06,0.10,0\n2026-01-07,0.50,-0.50');
    rows[0].return+=delta;
    const r=replay('walk',{...defaults('walk'),train:2,gap:0,cost:0},rows);
    assert.deepEqual([r.windows[0].pick,r.stats[0],r.stats[2]],delta>0?['Portfolio',.5,1]:['Benchmark',-.5,0]);
  });
}
test('Excluding five winning days from 8,000 flat pairs leaves 0.9^5',()=>{
  const rows=Array.from({length:16000},(_,i)=>({date:new Date(Date.UTC(1960,0,1+i)).toISOString().slice(0,10),return:i%2?1/9:-.1}));
  const r=audit(rows);
  assert.ok(Math.abs(r.noBest+.40951)<1e-9);
  assert.ok(r.noBest<=r.adjusted.net);
  for(const n of [10,31,505,2048,13089]){
    const out=audit(rows.slice(0,n));
    assert.ok(out.noBest<=out.adjusted.net+1e-12);
  }
});
for(const [quote,bond,amount] of [[100,'A',0],[100.25,'B',250],[99.75,'A',0]]){
  test('Equal delivery costs at 100 and 105.50, quote '+quote,()=>{
    const r=studies.delivery_choice.compute(quote,105.5,[110,.88,.93,100000]);
    assert.ok(r.note.includes('Deliver '+bond+'.'));
    assert.ok(Math.abs(r.value-amount)<1e-7);
  });
}
test('Source days are UTC observation dates and cannot be projections',()=>{
  const d={version:exchange.version,from:'Analysis',label:'Recognized holdings',units:'equal-weight SPY beta',
    asOf:'2025-01-01',generatedUTC:'2025-01-02T00:00:00.000Z',records:[{ticker:'AAA',beta:1}]};
  const t={...d,from:'Tracker',label:'Test',units:'simulated decimal returns vs SPY',records:[
    {date:'2024-12-31',return:.1,benchmark:0},{date:d.asOf,return:0,benchmark:.1}]};
  for(const data of [t,d]){
    assert.doesNotThrow(()=>exchange.read(data));
    assert.doesNotThrow(()=>exchange.read({...data,generatedUTC:'2025-01-01T00:00:00.000Z'}));
    assert.throws(()=>exchange.read({...data,generatedUTC:'2024-12-31T23:59:59.999Z'}),/dates/);
    assert.throws(()=>exchange.read({...data,generatedUTC:new Date(Date.now()+360000).toISOString()}),/dates/);
  }
});
test('Tool inputs reject malformed or unusable observations',()=>{
  for(const s of ['0x10,2','n/a,3','3,','5%,2','1\n\n2'])assert.throws(()=>parse(s));
  for(const m of Object.values(methods)){
    assert.throws(()=>run(m.id,m.example,m.max+1));
    assert.throws(()=>run(m.id,[...m.example,[NaN]],m.value));
    assert.throws(()=>run(m.id,m.example.slice(0,1),m.value));
  }
  for(const [id,a,v] of [['blind',[[0,1],[0,3]],0],['ledger',[[-.1],[.9]],5],['breakthrough',[[1,0],[2,0]],100],
    ['mirage',[[0,1,2],[1,2,4],[1,3,6],[1,4,8]],0],['sleevemap',[[1,2,1],[2,1,2]],50],
    ['monotone',[[1,.2],[1,.1]],0],['validation',Array(6).fill([1,2,3]),1.5]])assert.throws(()=>run(id,a,v),id);
});
