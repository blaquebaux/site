import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {evaluate,fromTracker,practice,lock,split,reveal,readCSV,checkSettings,designs,benchmarks} from '../../capstone/experiment.mjs';
import {shocks,stress} from '../../capstone/stress.mjs';
const file=path=>JSON.parse(readFileSync(new URL('../../'+path,import.meta.url)));
const data=file('tracker/performance.json'),s={slug:'breakthrough',bench:'SPY',test:'relative',source:'tracker',reserve:30,gap:1,cost:50,target:2};
const daily=()=>fromTracker(data,s.slug,s.bench),near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' vs '+b);
test('Tracker, public research index and all design keys agree',()=>{
 const ids=file('research-registry.json').entries.filter(x=>x.category==='capstone').map(x=>x.slug);
 assert.deepEqual(Object.keys(designs),ids);
 assert.equal(ids.length,14);
 for(const id of ids){
  assert.equal(practice(id).length,120);
  assert.deepEqual(practice(id),practice(id));
  for(const k of Object.keys(benchmarks)){
   const series=fromTracker(data,id,k);
   assert.equal(series.length,data.dates.length);
   near(100000*(1+series[0][1]),data.series[id].equity[0]);
   near(series.reduce((z,r)=>z*(1+r[2]),100000),data.series[k].equity.at(-1));
  }
 }
});
test('unaligned, invalid, missing or future inputs cannot masquerade as Tracker',()=>{
 for(const mutate of [d=>d.start='invalid',d=>d.asof='2099-01-01',d=>d.dates[7]=d.dates[6],
  d=>d.series.SPY.equity.pop(),d=>d.series.SPY.equity[4]=0,d=>d.series.SPY.kind='capstone',
  d=>d.series.breakthrough.equity[1]=null,d=>delete d.series.breakthrough]){
  const d=structuredClone(data);mutate(d);assert.throws(()=>fromTracker(d,s.slug,s.bench));
 }
});
test('lock excludes reserved and skipped results and cannot change after settings edits',async()=>{
 const rows=daily(),opts={...s},p=await lock(rows,opts);
 const a=split(rows,s);
 assert.equal(p.reserved,Math.ceil(rows.length*.3));assert.equal(p.early.length,rows.length-1-p.reserved);
 assert.deepEqual(Object.keys(p).sort(),['early','fingerprint','remainingDates','reserved','settings','version']);
 assert.throws(()=>p.early[0][1]=.9);assert.throws(()=>p.settings.cost=0);
 opts.cost=100;assert.equal(p.settings.cost,50);
 const before=await reveal(p,rows);
 rows[p.early.length][1]=-.45;
 await assert.rejects(reveal(p,rows),/changed/);
 const fresh=await reveal(await lock(rows,s),rows);
 assert.deepEqual(fresh.second,before.second);assert.deepEqual(fresh.first,before.first);
 rows[0][1]+=.01;await assert.rejects(()=>reveal(p,rows));
 assert.equal(a.late[0][0],p.remainingDates[opts.gap]);
 assert.deepEqual(p.remainingDates,rows.slice(p.early.length).map(r=>r[0]));
 const other=daily();other.at(-2)[0]=other.at(-3)[0];await assert.rejects(()=>reveal(p,other));
});
test('every period restarts at 100 and a first-session loss counts toward drawdown',async()=>{
 const rows=practice('bossy').map(([d],i)=>[d,i===0||i===84?-.2:0,0]);
 const opts={...s,cost:0,test:'drawdown',target:20},r=await reveal(await lock(rows,opts),rows);
 for(const period of [r.first,r.second]){
  assert.equal(period.design.values[0],100);near(period.score,20);assert.equal(period.met,true);
  assert.equal(period.design.trough,1);assert.equal(period.design.peakAt,0);
  assert.equal(period.benchmark.sharpe,null);assert.equal(period.downEdge,null);
  near(period.design.worst5,-20);
 }
});
test('an investment can meet the loss rule and trail in total return',()=>{
 const rows=practice('bulkhead').map(([d],i)=>[d,0,i%2===0?-.05:.06]);
 assert.equal(evaluate(rows,{...s,cost:0}).met,true);
 assert.equal(evaluate(rows,{...s,cost:0,test:'edge',target:0}).met,false);
});
test('test exact equality, ties, constant returns, omitted best day and cost sensitivity',()=>{
 const series=practice('bodega').map(([d])=>[d,0,0]);
 const r=evaluate(series,{...s,test:'edge',target:0,cost:0});
 assert.equal(r.met,true);assert.equal(r.costStress.met,false);assert.equal(r.omission.date,series[0][0]);
 assert.equal(r.design.sharpe,null);assert.equal(r.design.trough,0);
 series[70][1]=.04;
 const q=evaluate(series,{...s,test:'edge',target:3,cost:0});
 assert.equal(q.omission.met,false);assert.equal(q.met,true);
});
test('CSV uses percentage points, real ordered dates and bounded plain numbers',()=>{
 const header='date,design_pct,benchmark_pct\n',lines=practice('brilliant').map(([d])=>d+',1.5,-0.5');
 assert.deepEqual(readCSV(header+lines.join('\r\n'))[0].slice(1),[.015,-.005]);
 for(const row of ['2025-02-29,1,2','2024-12-01,,1','2025-01-07,1,1','2024-12-01,1e1,2','2024-12-01,1,2,3','2024-12-01,-100,2','2024-12-01,101,0','2024-12-01,0%,1'])
   assert.throws(()=>readCSV(header+[row,...lines].join('\n')));
 assert.throws(()=>readCSV(header+lines.slice(0,39).join('\n')));
 assert.throws(()=>readCSV('date,return,benchmark\n'+lines.join('\n')));
});
test('reject impossible splits, extreme paths and invalid settings',()=>{
 for(const opts of [{test:'foo'},{slug:['bulkhead']},{bench:'QQQ'},{reserve:0},{reserve:30.5},{cost:Infinity},{cost:-1},{gap:11},{test:'drawdown',target:-1},{target:null}])
  assert.throws(()=>checkSettings({...s,...opts}));
 assert.throws(()=>split(daily().slice(0,40),{...s,reserve:50,gap:10}));
 assert.throws(()=>evaluate(daily().map(([d])=>[d,1,0]),s));
});
test('strikes, tranche boundaries, FX barriers and tax break-even',()=>{
 assert.equal(shocks.length,18);
 assert.deepEqual(stress(0,108),[0,0,-1]);assert.deepEqual(stress(6,15),[100,0,100*10/15]);
 assert.equal(stress(9,80)[2],0);assert.equal(stress(9,81)[2],19);
 assert.equal(stress(15,30)[0],stress(15,30)[1]);
 for(const [i,item] of shocks.entries()){
  assert.throws(()=>stress(i,item.min-1));assert.throws(()=>stress(i,item.max+1));
  assert.throws(()=>stress(i,NaN));assert.equal(item.notes.length,3);
 }
});
