import test from 'node:test';
import assert from 'node:assert/strict';
import {catalog,references,builders,guides} from '../block/reference.mjs';
import {presets,start} from '../block/builder/presets.mjs';
import {pnl,extrema} from '../block/builder/engine.mjs';
import {useMap,axisValue} from '../block/builder/plots.mjs';
import {scenarios,initialScenario,validateScenario,scenarioCases} from '../block/builder/scenarios.mjs';

const near=(a,b,t=.000001)=>assert.ok(Math.abs(a-b)<t,a+' vs '+b);
function result(id,x,y,terms={}){
  const p=initialScenario(id);
  Object.assign(p.terms,terms);
  p.x=x??p.x;p.y=y??p.y;
  validateScenario(id,p);
  return scenarios[id].compute(p.x,p.y,p.terms).value;
}
test('One unambiguous implementation per library ID and 22 additional position templates',()=>{
  assert.deepEqual(Object.values(catalog).map(a=>a.length),[28,30,26,15,14,4,3]);
  assert.equal(new Set(references.map(s=>s.id)).size,120);
  assert.equal(Object.keys(builders).length,10);
  assert.equal(Object.keys(scenarios).length,110);
  assert.equal(Object.keys(presets).length,32);
  assert.equal(Object.values(scenarios).filter(useMap).length,23);
  for(const s of references){
    assert.equal(Number(!!s.template)+Number(!!scenarios[s.id]),1,s.id);
    if(s.template)assert.ok(presets[s.template]);
    assert.ok(guides[s.id].slice(0,3).every(t=>t.length>20));
  }
  assert.equal(new Set(references.map(s=>s.template||s.id).concat(Object.keys(presets))).size,142);
});
test('All scenario fields, three examples and chart grids give finite results with a balanced breakdown',()=>{
  for(const m of Object.values(scenarios)){
    const p=validateScenario(m.id,initialScenario(m.id));
    const cases=scenarioCases(m,p);
    assert.equal(cases.length,3,m.id);
    assert.ok(new Set(cases.map(c=>c.value.toFixed(2))).size>1,m.id);
    for(const c of cases){
      const saved=JSON.parse(JSON.stringify({...p,x:c.x,y:c.y}));
      assert.deepEqual(validateScenario(m.id,saved),saved);
      near(c.value,result(m.id,c.x,c.y));
    }
    const keys=Object.keys(m.compute(p.x,p.y,p.terms).parts);
    for(let i=0;i<=10;i++)for(let j=0;j<=10;j++){
      const x=axisValue(m.x,m.x.min+(m.x.max-m.x.min)*i/10);
      const y=axisValue(m.y,m.y.min+(m.y.max-m.y.min)*j/10);
      const r=m.compute(x,y,p.terms);
      assert.ok(Number.isFinite(r.value)&&r.note.length>15,m.id);
      assert.deepEqual(Object.keys(r.parts),keys,m.id);
      near(Object.values(r.parts).reduce((a,b)=>a+b),r.value);
    }
    for(const [i,t] of m.terms.entries()){
      for(const v of t.options?.map((_,i)=>i)||[t.value]){
        const r=result(m.id,null,null,{[i]:v});assert.ok(Number.isFinite(r),m.id);
      }
    }
  }
});
test('A call condor is bounded and has the intended four strikes',()=>{
  const p=start('Call condor'),l=extrema(p);
  assert.deepEqual(l.knots,[0,90,95,105,110]);
  near(l.low,-295);near(l.high,205);near(pnl(p,100),205);near(pnl(p,115),-295);
});
test('Thresholds, earlier exits and observations can change cash at a common final price',()=>{
  near(result('eqd_barrier',120,80),-400);near(result('eqd_barrier',120,80.5),1600);
  near(result('eqd_barrier',120,80,{4:1}),1600);
  near(result('eqd_autocall',65,92),-1500);near(result('eqd_autocall',65,100),1000);
  near(result('eqd_autocall',150,100),1000);
  near(result('eqd_autocall',70,92),2000);
  near(result('eqd_asian',100,120),500);near(result('eqd_lookback',100,120),1200);
  near(result('eqd_calendar_spread',100,24),160.43,.01);
  assert.ok(result('eqd_calendar_spread',100,35)>result('eqd_calendar_spread',100,24));
  near(result('eqd_asr',125,125),0);
  near(result('eqd_cliquet',12,-12),50000);
});
test('Volatility and variance units are distinct and conditional swaps recognize the trigger',()=>{
  near(result('eqd_volatility_swap',30,20),10000);
  near(result('eqd_variance_swap',30,20),12500);
  near(result('eqd_var_contingent',30,75),0);
  near(result('eqd_var_contingent',30,74),12500);
  near(result('eqd_conditional_var',30,100),0);
});
test('Rate cash, discounting, optional exercise, capped coupons and reset effects',()=>{
  near(result('fra',5,90),25000/1.0125);
  near(result('irs_vanilla',5,90),62500);
  near(result('irs_ois',4,4),2e7*((1+.04/360)**90-1-.01),.001);
  near(result('irs_callable',8,5,{2:1,3:200}),-200);
  near(result('irs_range_accrual',45,4),5000);
  near(result('cap_floor_spread',10,90),25500);
  near(result('cap_floor_spread',0,90,{4:1}),25500);
  near(result('collar',2,90),-25000);
  near(result('swaption_bermudan',6,2),-90000);
  near(result('swaption_bermudan',6,2,{4:1}),810000);
  near(result('xccy_mtm',1.2,5),result('xccy_mtm',1.0,5));
  assert.notEqual(result('xccy_non_mtm',1.2,5),result('xccy_non_mtm',1,5));
  near(result('inflation_swap',5,2),1e6*(1.05**2-1.025**2));
});
test('FX trigger equality, accumulator cancellation, quote direction and currency conversion',()=>{
  near(result('fx_one_touch',1.10,1.15),90000);
  near(result('fx_one_touch',1.10,1.15,{3:1}),-10000);
  near(result('fx_simple_barrier',1.13,1.15),-10000);
  near(result('fx_double_barrier',1.13,1.05),-10000);
  near(result('fx_digital',1.12,1.12),90000);
  near(result('fx_forward_accumulator',1.12,1.13),0);
  near(result('fx_forward_accumulator',1.12,1.10),3000);
  near(result('fx_nd_option',7.6,7.3),300000/7.6-12000);
  near(result('ndf_onshore',7.6,7.3),300000);
  near(result('ndf',7.6,7.3),300000/7.6);
  near(result('fx_straddle',1.10,.015),-15000);
  near(result('fx_risk_reversal',1,.01),-90000);
});
test('Default trigger, layer exhaustion, protection fees and principal losses',()=>{
  near(result('cds_nth_to_default',2,40),-75000);
  near(result('cds_nth_to_default',3,40),5925000);
  near(result('cds_nth_to_default',5,40),5925000);
  near(result('cds_first_to_default',1,40),5925000);
  near(result('cds_tranche',3,3),-8000);
  near(result('cds_tranche',5,3),192000);
  near(result('cds_tranche',8,3),392000);
  near(result('synthetic_cdo',8,3),-392000);
  near(result('credit_linked_note',40,300),-5700000);
  near(result('cds_single',40,180,{1:1}),-180000);
});
test('Commodity yield conversions, producer exposure, fees and funding',()=>{
  near(result('com_crack_spread',75,2.3),7320);
  near(result('com_crush_spread',12,360),7100);
  near(result('com_three_way_collar',35,1000),50000);
  near(result('com_collar',35,1000),69000);
  near(result('com_swing_option',90,120),1900);
  near(result('muni_fees',100,40),550000);
  near(result('deposit',5,90),62500);
  near(result('cost_of_funds',6,4),14500);
});
test('Malformed inputs, crossed strikes and invalid dates cannot enter the calculator',()=>{
  for(const m of Object.values(scenarios)){
    const p=initialScenario(m.id);
    for(const invalid of [{x:Infinity},{y:NaN},{terms:[]},{x:m.x.min-1},{y:m.y.max+1},{terms:p.terms.map(()=>null)}])
      assert.throws(()=>validateScenario(m.id,{...p,...invalid}),m.id);
  }
  assert.throws(()=>result('eqd_calendar_spread',100,24,{1:1.5}));
  assert.throws(()=>result('eqd_calendar_spread',100,24,{5:1.5}));
  assert.throws(()=>result('cds_nth_to_default',2,40,{2:2.5}));
  assert.throws(()=>result('fx_strangle',1.12,.02,{1:1.25}));
  assert.throws(()=>result('com_three_way_collar',60,500,{3:75}));
  assert.throws(()=>result('fx_double_barrier',1,1.1,{6:1.2}));
  assert.throws(()=>validateScenario('constructor',{}));
});

test('Reference directions, thresholds and rate sensitivities agree with the illustrated trades',()=>{
  const entry=id=>references.find(r=>r.id===id);
  for(const id of ['eqd_trs','trs','com_trs','mmd_trs','muni_trs']){
    const s=entry(id);
    assert.equal(s.parties[0],'Total Return Receiver');
    assert.match(s.scenarios[0][3],/^\+/);
    assert.match(s.scenarios[2][3],/^−/);
    assert.ok(result(id,12,4)>0 && result(id,-15,4)<0);
  }
  for(const [id,rate] of [['treasury_lock',4],['mmd_rate_lock',3]]){
    assert.doesNotMatch(entry(id).formula,/DV01 × Notional/);
    near(result(id,rate+.4,35000),1400000);
    near(result(id,rate-.3,35000),-1050000);
  }
  assert.equal(references.filter(r=>r.builderExample).length,39);
  assert.doesNotMatch(entry('swaption_bermudan').formula,/max across/);
  for(const id of ['eqd_var_contingent','eqd_conditional_var']){
    assert.equal(scenarios[id].y.unit,'%');
    assert.match(scenarios[id].terms[2].label,/%/);
  }
  near(result('irs_swap_spread',4.25,4,{1:-25}),0);
});

test('Pre-expiry accuracy, half-step sampling and sign-sensitive rounding',async()=>{
  const {money}=await import('../assets/quant/common.mjs');
  assert.equal(money(-.005),'−$0.01');
  assert.equal(money(-.0049),'$0.00');
  assert.equal(axisValue(scenarios.fx_spot.x,.9505),.951);
  near(result('eqd_calendar_spread',55,65),-197.52484337243428);
  near(result('eqd_calendar_spread',160,24,{1:730,5:100000,6:1}),-10962812.415251328,.00001);
  for(const id of ['ndf','ndf_onshore','fx_nd_option','fx_nd_option_onshore']){
    assert.match(scenarios[id].compute(7.3,7.3,initialScenario(id).terms).note,/equals/);
  }
  for(const id of ['com_forward','com_future','com_swap']){
    assert.match(scenarios[id].compute(75,75,initialScenario(id).terms).note,/no payment/);
  }
});
