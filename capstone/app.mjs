import {$,download} from '../assets/quant/common.mjs';
import {designs,benchmarks,readCSV,fromTracker,practice,split,evaluate,lock,restorePlan,reveal} from './experiment.mjs';
import {shocks,stress} from './stress.mjs';
const put=(id,t)=>$(id).textContent=t;
const el=(tag,t)=>{const n=document.createElement(tag);n.textContent=t;return n};
const fmt=(v,d=2)=>v==null?'N/A':Number(v.toFixed(d)).toFixed(d).replace('-','−');
const pct=v=>fmt(v)+'%',signed=v=>(v>=.005?'+':'')+fmt(v),pp=v=>signed(v)+' pp';
const group=(id,entries)=>$(id).replaceChildren(...Object.entries(entries).map(([k,v])=>new Option(v,k)));
const tick=n=>n.toLocaleString('en-US',{maximumFractionDigits:6});
const settings=()=>({slug:$('ctSlug').value,source:$('ctSource').value,bench:$('ctBench').value,test:$('ctTest').value,
 target:$('ctTarget').valueAsNumber,cost:$('ctCost').valueAsNumber,reserve:$('ctReserve').valueAsNumber,gap:$('ctGap').valueAsNumber});
const states=['Slug','Source','Bench','Test','Target','Cost','Reserve','Gap'];
const timing=new Set(['breakthrough','brilliant','bossy','believer','bemused','brigade','boundless','bastion','balsamic']);
let archive=null,archived=false;
let tracker=null,loadError=false,csv=null,rows=null,plan=null,outcome=null,view=null,early=null,readId=0,complete=false;
const sourceName=s=>s.source==='tracker'?s.bench:s.source==='practice'?'Illustrative market':'CSV benchmark';
const mode=s=>s.source==='tracker'?'Retrospective · simulated':s.source==='practice'?'Illustrative · practice':'Uploaded · unverified';
const score=(x,s)=>s.test==='drawdown'?pct(x):pp(x);
const decision=r=>r.met?'Met the rule':'Missed the rule';
const setButtons=()=>{
 $('ctSettings').disabled=!!plan;
 $('ctLock').hidden=!!plan;$('ctLock').disabled=!early;
 $('ctReveal').hidden=!plan||!!outcome;
 $('ctPlan').hidden=!plan||!!outcome;
 $('ctSave').hidden=!outcome;
 $('ctReset').textContent=plan?'Start over':'Reset';
 $('ctSecond').disabled=!outcome;
 $('ctUse').disabled=!!plan;
 $('ctUse').textContent=plan?'Test locked · Start over above':'Test '+capstones[capIndex].name+' ↑';
};
function context(s){
 const [thesis,note]=designs[s.slug],real=s.source==='tracker';
 put('ctThesis',thesis);
 put('ctMode',mode(s));put('ctName',s.slug.toUpperCase()+' vs '+sourceName(s));
 $('ctIndex').hidden=!real;$('ctUpload').hidden=s.source!=='csv';
 put('ctTargetLabel',s.test==='drawdown'?'Loss limit (%)':'Minimum lead (pp)');
 $('ctTarget').min=s.test==='drawdown'?0:-100;
 const what={edge:'Net return minus benchmark return',relative:'Benchmark loss from peak minus the design’s loss from peak',drawdown:'Largest decline from a previous high'}[s.test];
 put('ctRule',what+(s.test==='drawdown'?' must stay at or below ':' must be at least ')+(Number.isFinite(s.target)?tick(s.target)+(s.test==='drawdown'?'%.':' percentage points.'):'your target.')+' One percentage point (pp) is the difference between 4% and 5%.');
 put('ctScope',real?'One simulated Tracker path for this design. The saved alternatives below use separate research periods and assumptions.':
  s.source==='practice'?'A made-up market path and a simplified exposure illustrate the test. These are not the actual design rules.':
  'The test uses the two columns you provide. The design name is a label. Check that your series represents the intended portfolio.');
 put('ctWatch',(real?'':'Design context only. ')+note+(real&&timing.has(s.slug)?' The trend signal can use the same close as the return it affects. Treat both periods as retrospective.':''));
 put('ctData',real?'Tracker starts each curve at $100,000 before its first session. Both paths use the same dated observations before trading costs. The test includes the first session. A split of a published simulation cannot recreate a genuinely unseen trial.':
  s.source==='practice'?'These examples use 120 fictional weekdays, a fixed market exposure for each design, a repeating return pattern and a sharp fall. The dates and outcomes are illustrative.':
  'Both CSV columns are daily percentage returns. Enter the design before extra costs. Verify the calendar and any fees already in your data. No missing dates are filled.');
}
function invalidate(message=''){
 rows=early=view=null;complete=false;
 $('ctDay').oninput=null;$('ctDay').removeAttribute('aria-valuetext');$('ctAll').removeAttribute('data-current');$('ctResults').hidden=true;$('ctAll').hidden=true;$('ctAll').open=false;$('ctAllRows').replaceChildren();
 for(const id of ['ctPeriods','ctPlot','ctRows','ctChecks','ctDown','ctConclusion','ctInterpret','ctCursor','ctStage','ctStatus','ctCriterion','ctChartHelp','ctAllNote'])$(id).replaceChildren();
 put('ctError',message);setButtons();
}
function dismissArchive(){
 archive=null;$('ctArchived').hidden=true;
}
function setup(){
 if(plan)return;
 dismissArchive();
 invalidate();const s=settings();context(s);
 try{
  if(s.source==='tracker'&&!tracker){
   if(loadError)throw Error('Tracker is unavailable. Choose illustrative returns or upload daily data.');
   put('ctStatus','Reading the Tracker snapshot…');return;
  }
  if(s.source==='csv'&&!csv){put('ctStatus','Choose a CSV with matched dates to begin.');return}
  rows=s.source==='tracker'?fromTracker(tracker,s.slug,s.bench):s.source==='practice'?practice(s.slug):csv;
  const periods=split(rows,s);
  early=evaluate(periods.early,s);
  put('ctStatus',periods.early.length+' early · '+s.gap+' skipped · '+periods.late.length+' reserved. Lock to keep these settings.');
  present(false);
 }catch(e){invalidate(e.message)}
}
function compareAll(s){
 const body=$('ctAllRows');
 let count=0,matched=0;
 const list=Object.keys(designs).map(slug=>{
  const name=slug.toUpperCase(),tr=el('tr','');tr.append(el('th',name));
  tr.className=slug===s.slug?'ct-chosen':'';
  try{
   const config={...s,slug},series=fromTracker(tracker,slug,s.bench),period=split(series,config);
   const a=evaluate(period.early,config),b=evaluate(period.late,config);
   for(const v of [score(a.score,s),score(b.score,s),a.met&&b.met?'Yes':'No'])tr.append(el('td',v));
   count+=Number(a.met&&b.met);matched++;
  }catch{const td=el('td','Series unavailable');td.colSpan=3;tr.append(td)}
  return tr;
 });
 body.replaceChildren(...list);$('ctAll').setAttribute('data-current','');
 put('ctAllNote',count+' of '+matched+' designs met this rule in both periods against '+s.bench+'. Each uses the same dates and '+tick(s.cost)+' bp annual cost assumption. These paths share holdings and can move together. Choosing a winner after seeing this table requires a fresh test.');
}
function present(later){
 const s=plan?.settings||settings(),b=outcome?.second;
 view=later?b:early;complete=later;
 if(b&&!archived&&s.source==='tracker'&&!$('ctAll').hasAttribute('data-current'))compareAll(s);
 $('ctAll').hidden=archived||!b||s.source!=='tracker';
 const chosen=later?outcome.rows.slice(-plan.reserved):plan?.early||rows.slice(0,early.count);
 setButtons();
 $('ctResults').hidden=false;
 put('ctStage',b?'03 / Reviewed':plan?'02 / Locked':'01 / Set up');
 const card=(name,r)=>{
  const div=el('div','');
  div.append(el('span',name),el('strong',r?score(r.score,s):'Reserved'),el('b',r?decision(r):'Hidden until reveal'),
   el('small',r?r.from+' to '+r.to+' · '+r.count+' sessions':(plan?.reserved||Math.ceil(rows.length*s.reserve/100))+' later sessions'));
  if(r)div.dataset.met=String(r.met);
  return div;
 };
 $('ctPeriods').replaceChildren(card('First period',early),card('Later period',b));
 const label={relative:'Drawdown advantage',edge:'Return advantage',drawdown:'Largest loss'}[s.test];
 $('ctPeriods').setAttribute('aria-label',label);put('ctCriterion',label+' · '+(s.test==='drawdown'?'at most ':'at least ')+tick(s.target)+(s.test==='drawdown'?'%':' pp'));
 const message=!b?'The first result gives you a starting point. Keep the same rule for the second period, even if the market changes.':
  early.met&&b.met?'Both periods met your rule. Two samples can still share the same market conditions. Try a different period before drawing a conclusion.':
  early.met?'The early result did not hold up. Check whether the market changed or a few unusually strong days drove the first result.':
  b.met?'Only the later period met your rule. A change in the market may have favored this design. The result was not consistent.':
  'Neither period met your rule. Check how much of the shortfall came from costs and how much came from the portfolio itself.';
 const flip=view.omission.met!==view.met?' Removing the strongest relative day changes the decision. See the sensitivity check below.':view.costStress.met!==view.met?' Higher costs change the decision. See the sensitivity check below.':'';
 put('ctConclusion',message+flip);
 $('ctFirst').setAttribute('aria-pressed',String(!later));$('ctSecond').setAttribute('aria-pressed',String(later));
 put('ctLineA',s.slug.toUpperCase()+' after costs');put('ctLineB',sourceName(s));
 const {design:d,benchmark:m,lead,improvement,downDays,downEdge,omission:o,costStress:c}=view;
 const relative=Math.abs(lead)<.005?'The returns were nearly identical.':lead>0?(d.total<0?'The design lost less money, but still ended below $100.':'The design finished ahead of the benchmark.'):(d.total>=0?'The design gained, but the benchmark gained more.':'The design fell behind the benchmark.');
 const loss=Math.abs(improvement)<.005?'Their worst declines were almost identical.':'The design’s worst decline was '+fmt(Math.abs(improvement))+' percentage points '+(improvement>0?'shallower.':'deeper.');
 put('ctInterpret','The design returned '+pct(d.total)+' after costs versus '+pct(m.total)+' for the benchmark. '+relative+' '+loss+' Their worst declines may have happened on different dates.');
 const desc=[['Period return','total',pct],['Maximum drawdown','drawdown',pct],['Worst five sessions','worst5',pct],['Annual volatility','volatility',pct],['Sharpe at 0% cash','sharpe',x=>fmt(x)]];
 $('ctRows').replaceChildren(...desc.map(([name,key,f])=>{
  const tr=el('tr','');tr.append(el('th',name),el('td',f(d[key])),el('td',f(m[key])));return tr;
 }));
 const peak=d.trough?'The worst decline ran from the '+(d.peakAt?chosen[d.peakAt-1][0]+' high':'starting value')+' to '+chosen[d.trough-1][0]+'.':'The design did not fall below a prior peak.';
 put('ctDown',peak+' '+(downDays?'On the '+downDays+' days the benchmark fell, the design’s average daily lead was '+pp(downEdge)+'.':'There were no falling benchmark days to compare.'));
 const change=r=>score(r.score,s)+'. '+(r.met===view.met?'The decision holds.':'The decision changes.');
 $('ctChecks').replaceChildren(el('p','Add 100 basis points of annual costs. The result becomes '+change(c)+' A slim advantage may disappear after financing or trading expenses.'),
  el('p','Remove '+o.date+', the strongest day relative to the benchmark, from both paths. The result becomes '+change(o)+' This checks dependence on one day, even when every day lagged. The remaining rows are compounded together.'));
 $('ctDay').max=view.count;$('ctDay').value=view.count;
 draw();
}
const vector=(name,attrs,text='')=>{
 const node=document.createElementNS('http://www.w3.org/2000/svg',name);
 for(const [k,v] of Object.entries(attrs))node.setAttribute(k,v);
 node.textContent=text;return node;
};
function draw(){
 if(!view)return;
 const key=$('ctView').value,a=view.design[key],b=view.benchmark[key];
 const W=Math.max(224,$('ctPlot').clientWidth),H=W<370?185:222,L=55,R=W-9;
 const max=Math.max(...a,...b),min=Math.min(...a,...b),pad=Math.max(.1,.09*(max-min));
 const hi=key==='values'?max+pad:0,lo=min-pad;
 const x=i=>L+(R-L)*i/view.count,y=v=>10+(hi-v)/(hi-lo)*(H-40);
 put('ctChartHelp',key==='values'?'A line above $100 shows a gain since this period began. The gap at the right shows the difference in ending wealth.':'Zero marks a previous high. Dips show how far each line fell below its own high. A return to zero means the loss has been recovered.');
 const chart=vector('svg',{viewBox:'0 0 '+W+' '+H,role:'img','aria-label':(key==='values'?'Value of $100. Higher means more growth.':'Decline from peak. Closer to zero means a smaller loss.')+' '+$('ctInterpret').textContent});
 for(let i=0;i<5;i++){
  const z=lo+(hi-lo)*i/4;
  chart.append(vector('line',{x1:L,x2:R,y1:y(z),y2:y(z),stroke:'#d1e0e6'}),vector('text',{x:L-7,y:y(z)+4,'text-anchor':'end'},Math.abs(z)>=10000?z.toExponential(1):key==='values'?'$'+fmt(z,hi-lo<1?2:1):fmt(z,hi-lo<1?2:1)+'%'));
 }
 chart.append(vector('text',{x:L,y:H-5},'Start'),vector('text',{x:R,y:H-5,'text-anchor':'end'},view.to));
 for(const [values,color,dash] of [[b,'#956019','6 4'],[a,'#00647a','none']]){
  chart.append(vector('polyline',{points:values.map((v,i)=>x(i)+','+y(v)).join(' '),stroke:color,fill:'none','stroke-width':2.4,'stroke-dasharray':dash,'stroke-linejoin':'round'}));
 }
 const cursor=vector('g',{id:'ctPoint'});
 chart.append(cursor);$('ctPlot').replaceChildren(chart);
 $('ctDay').oninput=()=>{
  const i=$('ctDay').valueAsNumber;
  const day=i?rows[(complete?rows.length-plan.reserved:0)+i-1][0]:'Start';
  const format=v=>key==='values'?'$'+fmt(v):pct(v);
  const desc=day+' · Design '+format(a[i])+' · Benchmark '+format(b[i]);
  cursor.replaceChildren(vector('line',{x1:x(i),x2:x(i),y1:3,y2:H-26,stroke:'#405d6a'}),
   ...[a,b].map((v,j)=>vector('circle',{cx:x(i),cy:y(v[i]),r:4,fill:j?'#956019':'#00647a',stroke:'white'})));
  put('ctCursor',desc);$('ctDay').setAttribute('aria-valuetext',desc);
 };
 $('ctDay').oninput();
}
let plotWidth=0;
new ResizeObserver(([entry])=>{
 const w=Math.round(entry.contentRect.width);
 if(w&&w!==plotWidth){plotWidth=w;requestAnimationFrame(draw)}
}).observe($('ctPlot'));
$('ctView').onchange=draw;
$('ctFirst').onclick=()=>present(false);$('ctSecond').onclick=()=>present(true);
async function busy(action){
 const ticket=++readId;
 dismissArchive();put('ctError','');
 $('ctSettings').disabled=$('ctUse').disabled=$('ctOpen').disabled=$('ctReveal').disabled=$('ctLock').disabled=true;
 try{await action(()=>ticket===readId)}
 catch(e){if(ticket===readId)put('ctError',e.message)}
 finally{if(ticket===readId){$('ctOpen').disabled=$('ctReveal').disabled=false;setButtons()}}
}
$('ctLock').onclick=()=>busy(async current=>{
 if(!early||plan)return;
 const next=await lock(rows,settings());
 if(!current())return;
 plan=next;present(false);$('ctReveal').disabled=false;
 put('ctStatus','Choices locked. The plan checks both return series and all dates. Later returns stay hidden until reveal.');$('ctReveal').focus();
});
$('ctReveal').onclick=()=>busy(async current=>{
 if(!plan||outcome)return;
 const next=await reveal(plan,rows);
 if(!current())return;
 outcome=next;present(true);
 put('ctStatus','Review both periods. A saved review includes all returns. Keep it private.');$('ctSecond').focus();
});
function reset(){
 readId++;archived=false;dismissArchive();$('ctOpen').disabled=$('ctReveal').disabled=false;plan=outcome=csv=null;$('ctFile').value='';
 $('ctFigures').open=$('ctSensitivity').open=false;
 $('ctView').value='values';
 for(const key of ['Cost','Gap','Reserve','Target'])$('ct'+key).value=$('ct'+key).defaultValue;
 $('ctTest').value='relative';$('ctSource').value=loadError?'practice':'tracker';$('ctBench').value='SPY';
 $('ctSlug').value=capstones[capIndex].slug;setup();
}
$('ctReset').onclick=()=>{reset();$('ctSlug').focus()};
$('ctUse').onclick=()=>{if(!plan){$('ctSlug').value=capstones[capIndex].slug;setup();$('test-design').scrollIntoView();$('testTitle').focus({preventScroll:true})}};
for(const id of states)$('ct'+id).oninput=()=>{
 dismissArchive();
 if(id==='Test')$('ctTarget').value={relative:2,edge:0,drawdown:10}[$('ctTest').value];
 if(id==='Source'){readId++;csv=null;$('ctFile').value=''}
 setup();
};
$('ctExample').onclick=()=>download('capstone-daily.csv','date,design_pct,benchmark_pct\n'+practice(settings().slug).map(([d,a,b])=>[d,+(100*a).toFixed(6),+(100*b).toFixed(6)].join(',')).join('\n'),'text/csv');
$('ctFile').onchange=async()=>{
 const f=$('ctFile').files[0];if(!f||plan)return;
 dismissArchive();const n=++readId;csv=null;invalidate();
 try{
  if(f.size>300000)throw Error('Choose a CSV under 300,000 bytes.');
  const text=await f.text();if(n!==readId)return;
  csv=readCSV(text);setup();
 }catch(e){if(n===readId)invalidate(e.message)}
};
$('ctPlan').onclick=()=>{if(plan&&!outcome)download('capstone-'+plan.settings.slug+'-plan.json',JSON.stringify(plan))};
$('ctSave').onclick=()=>{if(outcome)download('capstone-'+plan.settings.slug+'-review.json',JSON.stringify(outcome))};
$('ctOpen').onclick=()=>$('ctReview').click();
async function openRecord(data,current,frozen=false){
 if(!data||typeof data!=='object')throw Error('Choose a Capstone plan or review.');
 const s=data.settings;
 if(data.version==='capstone-plan/1')throw Error('This older plan cannot verify the hidden observations. Start a new test with the original series.');
 if(!['capstone-test/1','capstone-plan/2'].includes(data.version)||!s||Object.keys(s).sort().join()!=='bench,cost,gap,reserve,slug,source,target,test')throw Error('Choose a Capstone plan or review.');
 const pending=data.version==='capstone-plan/2';
 let expected=s.source==='practice'?practice(s.slug):csv;
 if(s.source==='tracker'){
  try{expected=fromTracker(tracker,s.slug,s.bench)}catch{expected=null}
 }
 if(pending&&!expected)throw Error(s.source==='csv'?'Choose Your daily CSV, load the matching observations, then open this plan again.':'This snapshot is unavailable. Reopen the original snapshot or start a new test.');
 const input=pending?expected:data.rows;
 let restored;
 try{restored=pending?await restorePlan(data,input):await lock(input,s)}
 catch(e){
  if(pending&&s.source==='tracker'&&Array.isArray(data.remainingDates)){
   const savedThrough=data.remainingDates.at(-1);
   throw Error(e.message+' The plan ends on '+savedThrough+' and Tracker ends on '+input.at(-1)[0]+'. A plan alone cannot recover the withheld returns.');
  }
  throw e;
 }
 if(!current())return;
 const mismatch=!pending&&s.source!=='csv'&&JSON.stringify(expected)!==JSON.stringify(input);
 if(mismatch&&!frozen){
  if(s.source!=='tracker')throw Error('This example changed. Start a new test.');
  archive=data;$('ctArchived').hidden=false;
  put('ctError','Cannot open as current. The saved series through '+input.at(-1)[0]+
   ' differs from '+(expected?'the Tracker series through '+expected.at(-1)[0]:'the unavailable Tracker snapshot')+
   '. Recalculate the saved rows separately or start a new test with current inputs.');
  return;
 }
 const reviewed=pending?null:await reveal(restored,input);
 if(!current())return;
 const initial=pending?evaluate(restored.early,s):reviewed.first;
 $('ctAll').removeAttribute('data-current');$('ctAll').open=false;$('ctAllRows').replaceChildren();
 archived=frozen;plan=restored;rows=input;outcome=reviewed;early=initial;csv=null;$('ctFile').value='';
 for(const k of states)$('ct'+k).value=s[k.toLowerCase()];
 context(s);put('ctError','');present(!pending);
 if(frozen){
  put('ctMode','Archived simulation · Unverified');
  put('ctScope','Saved rows through '+input.at(-1)[0]+'. The current Tracker series has not been used to calculate these results.');
  put('ctData','This file supplies both daily return series. Its dates and values may have been edited. Compare the original records before relying on a result.');
 }
 put('ctStatus',pending?'Plan restored. All dates and observations match. Later returns stay hidden until reveal.':
  frozen?'Recalculated from unverified archived inputs. Start over to use current data.':'Recalculated from saved inputs. File contents are unverified.');
 $('ctReveal').disabled=false;$(pending?'ctReveal':'ctSecond').focus();
}
$('ctArchived').onclick=()=>{
 const saved=archive;
 if(saved)busy(current=>openRecord(saved,current,true));
};
$('ctReview').onchange=()=>{
 const f=$('ctReview').files[0];$('ctReview').value='';if(!f)return;
 busy(async current=>{
  if(f.size>2000000)throw Error('Use a Capstone file under 2 MB.');
  let data;
  try{data=JSON.parse(await f.text())}catch{throw Error('Cannot open this file. Choose a saved Capstone plan or review.')}
  if(current())await openRecord(data,current);
 });
};
group('ctSlug',Object.fromEntries(capstones.map(c=>[c.slug,c.name])));
group('ctBench',benchmarks);
$('ctSlug').value=capstones[capIndex].slug;
setup();
(async()=>{
 try{
  const response=await fetch('../tracker/performance.json',{credentials:'omit',signal:AbortSignal.timeout(8000)});
  if(!response.ok)throw Error();
  tracker=await response.json();
 }catch{loadError=true}
 if(!plan&&settings().source==='tracker')setup();
})();

// One reading per reported alternative. No historical figure is inferred
// from a differently specified Tracker proxy.
const readings={
 breakthrough:['SPY grew faster here but fell twice as far from its peak as risk parity.','The single strategy had the shallowest loss here, with less growth.','Sharing risk improved return per unit of volatility in this study. It did not prevent a double-digit loss.'],
 brilliant:['The optimizer relied on estimated returns. Small errors can push too much money into one holding.','The smallest drawdown came at the cost of lower growth than the other choices.','Risk parity had the strongest Sharpe here. The minimum-variance alternative still fell less.'],
 bossy:['A strong view can leave too much dependent on one outcome.','Two holdings can still share a loss. This pair had the deepest drop of the three.','Borrowing amplified both growth and losses. Check how the result changes after financing.'],
 believer:['Leaving winners untouched can concentrate the portfolio over time.','Rebalancing reduced the worst loss here, but it can also sell winners early and generate costs.'],
 bemused:['Even weaker random mixes can benefit from well-chosen ingredients. The 99% figure describes the whole group.','The middle random mix is a check on what the ingredients deliver without a special weighting rule.','The 96th percentile is a rank among the mixes tested. It is not a probability of future success.'],
 brigade:['The smaller collection had a slightly lower Sharpe and a shallower fall.','The added strategies raised Sharpe slightly while the worst loss grew. Check costs before relying on the difference.'],
 boundless:['Few holdings can be enough when they respond to different risks.','This group had the strongest reported Sharpe, with a deeper fall than the six-strategy group.','Three more strategies did not improve the worst decline. Overlapping exposures can dilute a benefit.'],
 bastion:['Without a hedge the portfolio grew fastest but suffered its largest fall.','The smaller hedge softened losses and left more growth than the larger hedge.','The largest hedge had the mildest decline and slowest growth. The cost of protection matters in quiet years.'],
 balsamic:['The core sets the reference for judging what trend adds.','Trend was weaker alone. Its value in a mix depends on when it gains or loses.','A blended annual figure depends on the sizing and measurement method. These summary rates alone cannot reconstruct the result.'],
 bulkhead:['A 60/40 split can still suffer a large decline when stocks and bonds fall together.','Many holdings can share sensitivity to interest rates. This control had the largest fall.','The preservation design fell least here. That does not set a floor on future losses.'],
 belligerent:['The unlevered market provides the growth comparison. Its loss figure is absent from this study row.','The reported growth came with a 30% decline. A volatility target can react too late to a sudden fall.','A 77% fall requires more than a fourfold increase from the low to recover.'],
 backstop:['A falling funded ratio means assets cover a smaller share of promised payments.','Matching interest-rate sensitivity can soften a funding gap even when asset values fall.','The smaller decline refers to the funded ratio. It cannot be checked from an asset-only return series.'],
 brawl:['An equity-heavy book can lead during a rally without confirming the economic theory.','Similar market exposure can produce similar outcomes despite different explanations.','A strong period for gold may favor this allocation. Try a period with rising real yields as a separate check.'],
 bodega:['The balanced portfolio is the reference for judging whether extra income paid for the downside.','Negative skew means the adverse side of the return distribution was more pronounced. A stable average can hide abrupt losses.']
};
function note(){
 const slug=capstones[capIndex].slug;
 put('ctAlternative',readings[slug][+$('capControl').value]);
 setButtons();
}
// Only offer a related template where the instrument has a clear counterpart.
const relatedBuilders={
 0:['Long straddle','Short straddle','Long strangle'],
 1:[null,'gamma_scalp','gamma_scalp'],
 2:[null,'eqd_calendar_spread','double_diagonal'],
 3:[null,'double_diagonal','double_diagonal'],
 4:['eqd_variance_swap','eqd_volatility_swap'],
 5:['swaption_european','swaption_european','swaption_straddle'],
 6:'cds_tranche',7:'irs_cms',
 8:['com_crack_spread','com_asian_option','com_three_way_collar'],
 9:['fx_outright_forward','fx_target_forward','fx_simple_barrier'],
 13:'carry_basket',14:['com_calendar_spread','com_calendar_spread'],16:'repo'
};
let family=-1;
function renderShock(reset=false){
 const i=blockIndex,s=shocks[i],j=+$('blockControl').value,input=$('ctShockInput');
 if(family!==i||reset===true){
  family=i;input.min=s.min;input.max=s.max;input.step=s.step;input.value=s.start;
 }
 const x=input.valueAsNumber,values=stress(i,x),peak=Math.max(.01,...values.map(Math.abs));
 const related=relatedBuilders[i],strategy=Array.isArray(related)?related[j]:related;
 $('ctBuilderHelp').hidden=!strategy;
 if(strategy){
  $('ctBuilder').href='/block/builder/?strategy='+encodeURIComponent(strategy);
  put('ctBuilder','Open a related starting example in BLOCK Strategy Builder ↗');
 }else $('ctBuilder').removeAttribute('href');
 put('ctShockName',blocks[i].n+' · '+blocks[i].o[j]);
 put('ctShockWhy',s.why);put('ctShockLabel',s.label);put('ctShockValue',tick(x));
 put('ctMin',tick(s.min));put('ctMax',tick(s.max));put('ctUnits',s.units);
 $('ctBars').replaceChildren(...values.map((v,k)=>{
  const row=el('div',''),track=el('div',''),bar=el('i','');
  row.className='ct-bar';row.dataset.selected=String(j===k);
  bar.style.width=Math.abs(v)*50/peak+'%';bar.className=v<0?'ct-left':'ct-right';
  track.append(bar);row.append(el('span',blocks[i].o[k]),track,el('b',fmt(v)));return row;
 }));
 const displayed=s.units.includes('(%)')?pct(values[j]):s.units.includes('(bp)')?fmt(values[j])+' bp':s.units.includes('$')?(values[j]<0?'−$':'$')+fmt(Math.abs(values[j])):fmt(values[j])+' per 100 units';
 put('ctShockRead',blocks[i].o[j]+' · '+displayed+'. '+s.notes[j]);
}
document.addEventListener('design-choice',note);
document.addEventListener('variant-choice',renderShock);
$('ctShockInput').oninput=renderShock;$('ctShockReset').onclick=()=>renderShock(true);
note();renderShock();
