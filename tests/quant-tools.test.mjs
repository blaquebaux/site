import test from 'node:test';
import { lessons,explainPosition } from '../block/builder/guides.mjs';
import { explainAudit, benchmarkDays } from '../toolkit/audit/findings.mjs';
import assert from 'node:assert/strict';
import { readCSV, audit, path, example, LIMIT } from '../toolkit/audit/engine.mjs';
import { validate, entryCash, legPL, mark, pnl, extrema } from '../block/builder/engine.mjs';
import { start, presets } from '../block/builder/presets.mjs';
import { domain } from '../block/builder/plots.mjs';

const close=(value,target,tol=1e-9)=>assert.ok(Math.abs(value-target)<tol,value+' vs '+target);
const minimal='date,return\n2026-01-02,0.1\n2026-01-05,-0.1';
test('CSV accepts quoted decimal fields, BOM, CRLF and independent column units',()=>{
  const r=readCSV('\ufeffDate,Return,benchmark,turnover\r\n"2026-02-03","5%",0.02,50%\r\n2026-02-04,-1%,.02,10%');
  assert.deepEqual(r[0],{date:'2026-02-03',return:.05,benchmark:.02,turnover:.5});
  close(audit(r,{bps:10}).adjusted.values[1],1.0495);
  close(audit(r).benchmark.net,1.02**2-1);
});
test('rejects duplicate and unknown columns, mixed units, reordered or impossible days, blanks, non-finite input and oversize uploads',()=>{
  for(const bad of [minimal.replace('date,','date,date,'),minimal.replace('date,','unknown,date,'),minimal.replace('-0.1','5%'),
    minimal.replace('01-05','01-02'),minimal.replace('01-05','01-01'),minimal.replace('01-05','02-29'),
    minimal.replace('-0.1',''),minimal.replace('-0.1','NaN'),minimal.replace('-0.1','1e999'),minimal.replace('-0.1','-1.1'),
    minimal.replace('0.1','-1'),minimal.replace('0.1','=1+1'),'x'.repeat(LIMIT+1),'date,return\n2026-01-01,0',
    'date,return,turnover\n2026-01-01,0,-0.1\n2026-01-02,0,0'])assert.throws(()=>readCSV(bad));
});
test('daily returns compound, peak follows profit, recovery remains open',()=>{
  const a=audit(readCSV(minimal),{budget:10});
  close(a.adjusted.net,-.01);close(a.adjusted.maxLoss,.1);close(a.adjusted.vol,Math.sqrt(.02*252));
  assert.equal(a.adjusted.start,1);assert.equal(a.adjusted.low,2);assert.equal(a.adjusted.recovered,-1);
  assert.equal(a.breach,2);assert.equal(a.outside,1);assert.equal(a.benchmark,null);
  assert.throws(()=>audit(readCSV(minimal),{bps:1}),/turnover/);
});
test('first period loss, zero returns and recovery use initial capital',()=>{
  const a=path([-.5,0,1]);
  assert.equal(a.start,0); assert.equal(a.recovered,3);assert.equal(a.longestWet,2);assert.equal(a.longest,1);
  assert.equal(path([.01,.01]).sharpe,null);assert.equal(path([0,0]).recovered,null);
  assert.equal(path([.4,-1]).net,-1);
  assert.throws(()=>path([-1,.5]));assert.throws(()=>path([-.2,-1.01]));
});
test('cost overrun, negative cost and empty risk budget are refused',()=>{
  const r=readCSV('date,return,turnover\n2026-01-01,0,0\n2026-01-02,-.99,4');
  for(const cfg of [{bps:500},{bps:-1},{budget:NaN},{budget:0}])assert.throws(()=>audit(r,cfg));
});
test('tail, gap, split and removal of positive dates have independent fixtures',()=>{
  const a=audit(readCSV(minimal.replace('01-05','01-12')));
  assert.equal(a.gaps,1);assert.equal(a.count,1);assert.equal(a.tail,-.1);assert.equal(a.best,1);
  close(a.noBest,-.1);close(a.first,.1);close(a.second,-.1);
  assert.equal(audit(readCSV(minimal.replace('0.1','-.2'))).best,0);
  assert.deepEqual(readCSV(example()),readCSV(example()));assert.equal(readCSV(example()).length,260);
});
test('reference Black-Scholes prices and put-call parity',()=>{
  const c=start('Long call').legs[0],p=start('Long put').legs[0];
  close(mark(c,100,365,20,5),10.45058357,2e-5);
  close(mark(p,100,365,20,5),5.57352602,2e-5);
  for (const s of [0,25,90,100,120,600])for (const d of [0,1,30,730]){
    close(mark(c,s,d,55,-1)-mark(p,s,d,55,-1),s-100*Math.exp(.01*d/365),1e-6);
  }
});
test('condor has signed entry, two exact break-evens and finite tails',()=>{
  const p=start(),a=extrema(p);
  assert.equal(entryCash(p),210);assert.equal(a.low,-290);assert.equal(a.high,210);
  assert.deepEqual(a.roots,[[92.9,92.9],[107.1,107.1]]);
  assert.equal(pnl(p,100),210);assert.equal(pnl(p,0),-290);
});
test('a short call is unlimited even when chart range appears safe',()=>{
  const p=start('Short call');assert.equal(extrema(p).low,null);assert.equal(extrema(p).high,350);
  assert.equal(extrema(start('Long call')).high,null);
  assert.equal(extrema(start('Short put')).low,-9675);
});
test('stock quantities are shares, options use 100 shares, box gives a fixed expiry payoff',()=>{
  const p=start('Covered call');
  assert.equal(entryCash(p),-9825);assert.equal(pnl(p,120),675);assert.equal(pnl(p,80),-1825);
  const box=extrema(start('Long box'));assert.equal(box.low,50);assert.equal(box.high,50);assert.deepEqual(box.roots,[]);
  const vertical=extrema(start('Bull call spread'));assert.equal(vertical.low,-480);assert.equal(vertical.high,520);
});
test('zero intervals merge and a zero-cost put breaks even over the full right tail',()=>{
  const p=start('Long call');p.legs.push({...p.legs[0],side:-1});
  assert.deepEqual(extrema(p).roots,[[0,null]]);
  const q=start('Long put');q.legs[0].premium=0;assert.deepEqual(extrema(q).roots,[[100,null]]);
  const f=start('Long call');f.legs[0].premium=0;assert.deepEqual(extrema(f).roots,[[0,100]]);
});
test('malformed or extreme position inputs rejected',()=>{
  for(const data of [{legs:[]},{legs:Array(9).fill(start().legs[0])},{days:0},{iv:0},{rate:Infinity},{left:46},{price:-1},{spot:0}])
    assert.throws(()=>validate({...start(),...data}));
  for(const leg of [{side:0},{qty:0},{qty:.2},{kind:'future'},{premium:NaN},{strike:-1}])
    assert.throws(()=>validate({...start(),legs:[{...start().legs[0],...leg}]}));
});
test('all templates reconcile with a separate expiry calculation and their component marks',()=>{
  assert.ok(Object.keys(presets).length>=20);
  for(const name of Object.keys(presets)){
    const p=validate(start(name)), {low,high,roots}=extrema(p);
    const {min,max}=domain(p);
    assert.ok(min<=p.price&&max>=p.price);
    for (const [a,b] of roots){close(pnl(p,a),0,1e-6);if(b!=null)close(pnl(p,b),0,1e-6);}
    for (let s=0;s<=300;s+=.5){
      const expected=p.legs.reduce((t,l)=>{
        const spot=l.kind==='stock'?s:l.kind==='call'?Math.max(s-l.strike,0):Math.max(l.strike-s,0);
        return t+l.side*l.qty*(l.kind==='stock'?1:100)*(spot-l.premium);
      },0);
      close(pnl(p,s),expected);
      assert.ok((low==null||expected>=low-1e-6)&&(high==null||expected<=high+1e-6));
      close(pnl(p,s,p.left),p.legs.reduce((t,l)=>t+legPL(l,s,p.left,p.iv,p.rate),0));
    }
  }
});
test('break-even fee solves compounded wealth and handles missing or insufficient turnover',()=>{
  const rows=readCSV('date,return,turnover\n2026-01-02,.01,.5\n2026-01-03,.01,.5');
  close(audit(rows).breakEven.bps,200);
  const mixed=[{return:.03,turnover:.8},{return:-.01,turnover:.2}];
  close(audit(mixed,{bps:audit(mixed).breakEven.bps}).adjusted.net,0);
  assert.equal(audit(readCSV(minimal)).breakEven.status,'Missing turnover');
  assert.equal(audit(rows.map(x=>({...x,turnover:0}))).breakEven.status,'Zero turnover');
  assert.equal(audit(rows.map(x=>({...x,return:-.1}))).breakEven.status,'Already negative');
});

const insights = (rows,options) => explainAudit(rows,audit(rows,options));
const daily = (returns,benchmarks,turnover) => returns.map((value,i)=>({
  date:'2025-01-'+String(i+1).padStart(2,'0'),return:value,
  ...(benchmarks?{benchmark:benchmarks[i]}:{}),...(turnover?{turnover:turnover[i]}:{})
}));
test('all nine interpretations use the current series and include an explanation',()=>{
  const rows=readCSV(example());
  const findings=insights(rows,{bps:5,budget:10});
  assert.equal(findings.length,9);
  for(const f of findings)assert.ok(f.detail&&f.why&&f.value);
  assert.match(findings[0].why,/\$2.55 lower/);
  assert.match(findings[1].value,/15.84 bp/);
  assert.equal(findings[2].value,'12.89 percentage points ahead');
  assert.match(findings[2].why,/\$105.32.*\$92.43/);
  assert.match(findings[2].why,/lost less on down days but lagged on up days/);
  assert.equal(findings[2].daily.down.count,121);
  assert.match(findings[3].value,/13 days/);
  assert.match(findings[5].why,/erased the gain/);
  const higher=insights(rows,{bps:20,budget:25});
  assert.match(higher[0].why,/turned a gain into a loss/);
  assert.match(higher[1].why,/exceeds/);
  assert.match(higher[2].why,/Both lost money/);
  assert.equal(higher[3].value,'Within budget');
});
test('benchmark averages match dates and apply trading costs to the portfolio only',()=>{
  const rows=daily([.02,-.03,.01,.05],[.01,-.02,0,.03],[.5,.2,.8,.1]);
  const b=benchmarkDays(rows,10);
  close(b.up.portfolio,(.02-.0005+.05-.0001)/2);
  close(b.up.benchmark,.02);
  close(b.down.portfolio,-.0302);close(b.flat.portfolio,.0092);
  assert.deepEqual([b.up.count,b.down.count,b.flat.count],[2,1,1]);
  assert.equal(benchmarkDays(daily([.02,.03]),0),null);
});
test('relative gains and losses are interpreted independently of absolute gains',()=>{
  const compare=(p,b)=>insights(daily([p,0],[b,0]))[2];
  assert.match(compare(-.03,-.1).why,/preserved more/);
  assert.match(compare(-.1,-.03).why,/fell further/);
  assert.match(compare(.03,.1).why,/earned less/);
  assert.match(compare(.1,.03).why,/earned more/);
  assert.equal(compare(.03,.03).value,'Even');
  assert.match(compare(0,0).why,/never moved/);
  assert.match(compare(.01,.02).why,/never fell/);
  assert.equal(compare(.02,.01).daily.down.portfolio,null);
  assert.match(compare(.03,-.1).caution,/cannot establish a bull or bear market/);
  assert.match(insights(daily([0,.1],[-.1,.2]))[2].why,/held up better/);
});
test('explanations respect missing fields, flat paths, first-day loss and open recovery',()=>{
  const flat=insights(daily([0,0]));
  assert.equal(flat[0].value,'Untested');assert.equal(flat[2].value,'Untested');
  assert.ok(!flat[2].daily);assert.equal(flat[4].value,'No decline');
  assert.equal(flat[5].value,'No gains');assert.match(flat[6].why,/Only one day/);
  const lost=insights(daily([-.2,0],null,[0,0]));
  assert.equal(lost[1].value,'No trades');assert.match(lost[4].detail,/starting balance/);
  assert.match(lost[4].detail,/yet to recover/);
  assert.match(insights(daily([0,-.2],null,[1,1]))[1].why,/cost-free/);
  assert.match(insights(daily([.01,-.02]))[8].why,/One part gained/);
});

test('Every starting position has distinct guidance and three reproducible expiry scenarios',()=>{
  const names=Object.keys(presets);
  assert.deepEqual(Object.keys(lessons).sort(),names.sort());
  for(const key of ['what','when','risk','chart'])assert.equal(new Set(names.map(name=>lessons[name][key])).size,names.length);
  for(const name of names){
    const p=start(name),g=explainPosition(name,p);
    assert.equal(g.custom,false);
    assert.equal(g.examples.length,3);
    for(const {price,expiry} of g.examples){
      assert.ok(price>=domain(p).min&&price<=domain(p).max);
      close(expiry,pnl(p,price));
    }
    assert.match(g.axes,/Depth/);
    assert.match(explainPosition(name,p,false).axes,/gold curve/);
    p.left=0;
    assert.doesNotMatch(explainPosition(name,p,false).axes,/gold curve/);
    assert.doesNotMatch(explainPosition(name,p).scenario,/days left/);
  }
});
test('Guidance recalculates the current risk and does not trust the starting label after a structural edit',()=>{
  const p=start(),name='Iron condor';
  assert.deepEqual(explainPosition(name,p).examples.map(x=>Math.round(x.expiry)),[-290,210,-290]);
  p.legs[3].premium+=1;
  const priced=explainPosition(name,p);
  assert.equal(priced.custom,false);assert.match(priced.bound,/390.00/);close(priced.examples[1].expiry,110);
  for(const k of ['qty','side','kind','strike']){
    const q=start();q.legs[3][k]=({qty:2,side:-1,kind:'put',strike:119})[k];
    assert.equal(explainPosition(name,q).custom,true);
  }
  p.legs.pop();
  const edited=explainPosition(name,p);
  assert.equal(edited.name,'Custom position');assert.match(edited.bound,/no upper limit/);
  assert.doesNotMatch(edited.risk,/outer options/);
  assert.match(edited.chart,/reduces.*100.00/);
  assert.match(explainPosition('Long box',start('Long box')).bound,/Verify/);
  const jade=start('Jade lizard');jade.legs[2].premium=2;
  assert.ok(explainPosition('Jade lizard',jade).examples[2].expiry<0);
});
test('Expiry guide uses the current inputs for custom shares, time, narrow domains and break-even',()=>{
  const p=start('Long call');
  p.price=103.50;p.left=1;
  assert.match(explainPosition('Long call',p).scenario,/1 day left.*break-even/);
  p.legs=[{kind:'stock',qty:100,side:-1,premium:100,strike:0}];p.spot=0.01;
  const g=explainPosition('Long call',p);
  assert.match(g.bound,/no upper limit/);
  assert.ok(g.examples.every(x=>x.price>=0&&x.price<=domain(p).max));
  assert.match(g.chart,/Across this price range/);
});

test('Scenario commentary distinguishes expired options, prior marks, offsetting legs and implausible prices',()=>{
  const p=start();
  assert.match(explainPosition('Iron condor',p).drivers,/Leg/);
  p.left=0;
  assert.match(explainPosition('Iron condor',p).drivers,/zero exercise value.*210.00/);
  p.price=115;
  const outside=explainPosition('Iron condor',p);
  assert.match(outside.drivers,/Leg 4.*adds.*Leg 3.*subtracts/);
  p.legs[0].premium=10;
  const expensive=explainPosition('Iron condor',p);
  assert.match(expensive.bound,/best modeled expiry result is a loss/);
  assert.doesNotMatch(expensive.chart,/flat top/);
  const call=start('Long call');call.left=0;
  assert.match(explainPosition('Long call',call).drivers,/350.00.*lost/);
});
