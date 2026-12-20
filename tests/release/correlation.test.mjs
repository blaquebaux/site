import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildRisk,minimumRisk,riskMetrics} from '../../assets/quant/correlation.mjs';
const sessions=Array.from({length:26},(_,i)=>'2025-01-'+String(i+1).padStart(2,'0'));
const holding=(ticker,beta=1)=>({ticker,volatility:.2,beta});
const file={asOf:sessions.at(-1),records:[holding('A'),holding('B'),holding('C',-4)]};
const spy=sessions.slice(1).map((_,i)=>100*i-1200);
const data={version:'bb-correlation/1',source:'adjusted-closes',asof:file.asOf,sessions,
 series:{SPY:spy,A:spy,B:spy.map(x=>-x)},flagged:[]};
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,a+' vs '+b);
test('correlation sign, regularization, signed proxy and same-weight comparison',()=>{
 const m=buildRisk(file,data);
 near(m.raw[0][1],-1);near(m.matrix[0][1],-.9);
 near(m.matrix[1][2],.72);near(m.matrix[0][2],-.72);
 const v=riskMetrics(file.records,[.5,.5,0],m);
 near(v.volatility,Math.sqrt(.002));near(v.independent,Math.sqrt(.02));
 const common=buildRisk(file,{...data,series:{...data.series,B:spy}});
 near(common.matrix[0][1],.9);
 assert.ok(riskMetrics(file.records,[.5,.5,0],common).volatility>v.independent);
});
test('stale, future, invalid and unavailable histories never appear measured',()=>{
 for(const h of [null,{...data,asof:'2025-01-25'},{...data,asof:'2025-01-27'},
  {...data,version:1},{...data,sessions:[...sessions].reverse()},
  {...data,sessions:sessions.map((d,i)=>i===2?sessions[1]:d)}, {...data,series:{SPY:spy.map(()=>0)}},
  {...data,series:{SPY:spy.map((x,i)=>i===1?NaN:x)}}]){
  const m=buildRisk(file,h);
  assert.ok(m.issue);assert.equal(m.measuredPairs,0);assert.deepEqual(m.periods,[]);
  near(m.matrix[0][1],.225);near(m.matrix[0][2],-.36);
 }
});
test('exact overlap threshold, flagged, constant and nonnumeric series',()=>{
 const cut=n=>spy.map((x,i)=>i<n?x:null);
 for(const b of [cut(19),spy.map(()=>1),[...spy,0],spy.map((v,i)=>i===0?'0':v)]){
  const m=buildRisk(file,{...data,series:{...data.series,B:b}});
  assert.equal(m.measuredPairs,0);assert.ok(m.reasons[1]);
 }
 const m=buildRisk(file,{...data,series:{...data.series,B:cut(20)},flagged:['C']});
 assert.equal(m.periods.length,20);assert.equal(m.measuredPairs,1);assert.match(m.reasons[2],/50%/);
});
test('changing the input order leaves common dates and estimates intact',()=>{
 const s={...data,series:{...data.series,A:spy.map((x,i)=>i<3?null:x),B:spy.map((x,i)=>i>21?null:x)}};
 const a=buildRisk(file,s),b=buildRisk({...file,records:[...file.records].reverse()},s);
 assert.equal(a.periods.length,22);assert.deepEqual(a.periods,b.periods);
 assert.deepEqual(a.observed,[true,false,false]);assert.deepEqual(a.observed,b.observed.reverse());
 assert.deepEqual(a.matrix,b.matrix.reverse().map(row=>row.reverse()));
});
test('500 holdings respect floors, bounds, total and marginal risk conditions',()=>{
 const records=Array.from({length:500},(_,i)=>({...holding('X'+i,Math.sin(i)*2),volatility:.05+(i%39)/50}));
 const m=buildRisk({records,asOf:file.asOf},null),w=minimumRisk(m,.005);
 near(w.reduce((x,y)=>x+y),1);assert.ok(w.every(v=>v>=.0001-1e-12&&v<=.005+1e-12));
 const g=records.map((r,i)=>r.volatility*w.reduce((s,v,j)=>s+v*records[j].volatility*m.matrix[i][j],0));
 assert.ok(Math.max(...g.filter((_,i)=>w[i]>.0001+1e-12))-Math.min(...g.filter((_,i)=>w[i]<.005-1e-12))<1e-9);
});
