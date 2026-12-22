import {buildRisk} from '../assets/quant/correlation.mjs';
import {$,download} from '../assets/quant/common.mjs';
import {allocation,goals,readPortfolio,hedgeInput,SecurityNotice} from '../assets/quant/portfolio.mjs';
import {receivePortfolio,sendPortfolio,cancelTransfers,acceptLocalPortfolio} from '../assets/quant/connect.mjs';
const put=(id,x)=>$(id).textContent=x;
const pct=n=>n==null?'Unavailable':Number((n*100).toFixed(3))+'%';
const money=n=>n.toLocaleString('en-US',{style:'currency',currency:'USD'});
const node=(tag,text)=>{const n=document.createElement(tag);n.textContent=text;return n};
const say=t=>put('labStatus',t);
let source,result,model,serial=0,controller;
function clear(){
 cancelTransfers();controller?.abort();source=null;result=null;model=null;serial++;
 $('labContent').hidden=true;$('labResults').hidden=true;
 for(const id of ['labRows','labScores','labMeta','labError','labReading','labRiskReading','labPairReading','labPairValue','labLeft','labRight','labReasons','labMissing','labCoverage','labBaseline','labBasis','labDates','labWindow','labMethodNote'])$(id).replaceChildren();
 $('labDetails').open=$('labExceptions').open=false;say('');
}
function pair(changed){
 if(!model||!model.totalPairs)return;
 const left=$('labLeft'),right=$('labRight');
 if(left.value===right.value){
  const other=changed===left?right:left;
  other.selectedIndex=(other.selectedIndex+1)%model.records.length;
 }
 const i=+left.value,j=+right.value,{matrix,raw,observed,records}=model;
 const value=matrix[i][j],known=observed[i]&&observed[j];
 const fmt=x=>Math.abs(x)<.0005?'0.000':(x>0?'+':'')+x.toFixed(3);
 put('labPairValue',(known?'Simulated ':'Illustrative proxy ')+fmt(raw[i][j])+' · Used '+fmt(value));
 $('labMarker').style.left=(value+1)*50+'%';
 const names=records[i].ticker+' and '+records[j].ticker;
 const strength=Math.abs(value)<.3?'weak':Math.abs(value)<.7?'moderate':'strong';
 const direction=Math.abs(value)<.1?'show little linear connection':'show a '+strength+(value>0?' tendency to move together':' tendency to move in opposite directions');
 put('labPairReading',names+' '+direction+(known?' in this simulation.':' in this illustration. No joint history was used for this pair.')+
  ' The dot marks the value used after the 10% adjustment.');
}
function describe(){
 const {records,issue,observed,periods,reasons,measuredPairs:h,totalPairs:n}=model;
 const gaps=records.filter((r,i)=>!observed[i]),missing=n-h;
 $('labPairs').hidden=!n;
 $('labBasis').parentElement.dataset.warning=String(missing>0);
 put('labBasis',!n?'One holding · No pair to estimate':!missing?'Simulated correlations':h?'Simulated correlations and proxies':'Illustrative correlations only');
 put('labDates',!n?'':observed.some(Boolean)?periods.length+' shared daily returns · '+periods[0][0]+' to '+periods.at(-1)[1]:'No measured holding pairs');
 const part=n?h+' of '+n+(n===1?' pair from simulated returns. ':' pairs from simulated returns. ')+(missing?missing+' estimated by proxy. '+(issue||'See the holdings without a usable history.'):'All holdings share the same sample dates.'):'';
 const vol=records.every(r=>r.volatility>0)?'':' A holding lacks positive volatility. Only equal weights are available and portfolio volatility is unknown.';
 put('labCoverage',(part+vol).trim());
 $('labExceptions').hidden=!missing;
 if(missing){
  put('labMissing','Illustrative inputs for '+gaps.length+' holding'+(gaps.length===1?'':'s'));
  $('labReasons').replaceChildren(...records.flatMap((r,i)=>observed[i]?[]:[node('li',r.ticker+' · '+reasons[i])]));
 }
 if(!n)return;
 put('labWindow',model.source?'Each sample uses computer-generated prices for real tickers. We use consecutive simulated returns only.':'The simulation is unavailable. Every pair uses an illustrative proxy.');
 for(const id of ['labLeft','labRight'])$(id).replaceChildren(...records.map((r,i)=>new Option(r.ticker,String(i))));
 $('labRight').selectedIndex=1;pair();
}
function explain(method,a,b){
 const methodNotes={
  equal:'Equal weights give each holding the same share regardless of volatility or correlation.',
  inverse:'Inverse volatility gives less weight to holdings with larger swings. It ignores correlations when setting weights. The risk estimate still uses them.',
  variance:'Inverse variance uses the square of each holding’s volatility. It favors steadier holdings more heavily and ignores correlations when setting weights.',
  minimum:'Minimum variance uses correlations to seek the smallest estimated swings. In the full target, each holding keeps at least '+pct(.05/model.records.length)+' (5% of an equal share). Check the resulting concentration and any illustrative inputs.'
 };
 put('labMethodNote',methodNotes[method]);
 if(b.volatility===null){put('labRiskReading','');put('labBaseline','Volatility needs a positive estimate for every holding.');return}
 const diff=(b.volatility-a.volatility)*100,impact=(b.volatility-b.independent)*100;
 const compare=v=>Math.abs(v)<.0005?'about the same as':Math.abs(v).toFixed(3)+' percentage points '+(v>0?'above':'below');
 put('labRiskReading','Estimated annual volatility is '+pct(b.volatility)+', '+compare(diff)+' the current mix.'+
  (model.totalPairs?' '+(impact>.0005?'Shared moves raise it above the zero-correlation estimate.':impact<-.0005?'Offsetting moves lower it relative to the zero-correlation estimate.':'The net effect of correlations is close to zero.'):''));
 put('labBaseline','If all correlations were zero, volatility would be '+pct(a.independent)+' now and '+pct(b.independent)+' in this scenario. With the same scenario weights, the model is '+compare(impact)+' that baseline.');
}
function change(){
 cancelTransfers();result=null;say('');put('labError','');
 $('labResults').hidden=true;
 if(!model)return;
 const method=$('labMethod').value,cap=$('labCap').valueAsNumber/100,blend=$('labBlend').valueAsNumber/100,shock=$('labShock').valueAsNumber/100;
 put('blendLabel',pct(blend));put('shockLabel',pct(shock));
 try{
  const r=allocation(source,method,cap,blend,shock,model);
  result={...r,settings:{method,cap,blend,shock}};
  const {before:a,after:b,scenario,turnover}=r,amount=source.amount;
  explain(method,a,b);
  const scores=[
   ['Largest position',pct(a.largest),pct(b.largest)],
   ['SPY beta',a.beta.toFixed(3),b.beta.toFixed(3)],
   ['Market effect',pct(a.shock),pct(b.shock)],
   ['Annual volatility',pct(a.volatility),pct(b.volatility)]
  ];
  $('labScores').replaceChildren(...scores.map(([name,x,y])=>{
   const m=node('div','');m.append(node('span',name),node('b',y),node('small','Current '+x));return m;
  }));
  const rows=source.records.map((v,i)=>({v,w:scenario.records[i].weight})).sort((x,y)=>y.v.weight-x.v.weight);
  const peak=Math.max(a.largest,b.largest);
  $('labRows').replaceChildren(...rows.map(({v,w})=>{
   const tr=node('tr',''),chart=node('td','');
   for(const value of [v.weight,w]){
    const bar=node('i','');bar.style.width=100*value/peak+'%';chart.append(bar);
   }
   tr.append(node('th',v.ticker),node('td',pct(v.weight)),chart,node('td',pct(w)),node('td',(w-v.weight>1e-10?'+':'')+Number(((w-v.weight)*100).toFixed(3))+' pp'));
   if(amount!==null)tr.append(node('td',money(amount*w)));
   return tr;
  }));
  $('dollarHead').hidden=amount===null;
  const moved=turnover<1e-10?'These weights are unchanged.':'Moving to this mix would reallocate '+pct(turnover)+(amount===null?'':' ('+money(amount*turnover)+')')+' before fees and taxes.';
  const exposure=Math.abs(b.beta-a.beta)<1e-9?'Market sensitivity is unchanged.':Math.abs(b.beta)>Math.abs(a.beta)?
    'The scenario is more sensitive to a market move.':'The scenario is less sensitive to a market move. Other risks may rise.';
  const current=amount===null?'':' The market move alone implies '+money(a.shock*amount)+' now and '+money(b.shock*amount)+' in the scenario.';
  put('labReading',moved+' '+exposure+current+(b.largest>cap+1e-9?' This is a partial move. The full target respects the cap, but the scenario is still above it.':'')+
   (rows.length===1?' A single holding has no alternative allocation. Add a second holding in Analysis.':''));
  $('labResults').hidden=false;
  let message='';
  try{hedgeInput(scenario)}catch(e){message=e.message}
  $('labBlock').disabled=$('labStress').disabled=!!message;
  say(message);
 }catch(e){put('labError',e.message)}
}
async function apply(file,signal){
 const {records,amount}=readPortfolio(file);
 if(file.label!=='Illustrative market inputs')throw new SecurityNotice('This file predates the illustrative dataset. Re-enter the holdings in Analysis to avoid mixing sources.');
 clear();source=file;
 const ticket=serial;
 controller=new AbortController();
 const active=controller,timeout=setTimeout(()=>active.abort(),8000);
 const cancel=()=>{if(ticket===serial)clear()};
 signal?.addEventListener('abort',cancel,{once:true});
 let data=null;
 say(signal?'Receiving the portfolio and checking shared return dates…':'Checking shared return dates…');
 try{
  const response=await fetch('./history.json',{signal:controller.signal,credentials:'omit'});
  if(response.ok){const sample=await response.json();if(sample.source==='illustrative-v1')data=sample}
 }catch{/* A missing history must be visible as an illustrative estimate. */}
 finally{clearTimeout(timeout);signal?.removeEventListener('abort',cancel)}
 if(ticket!==serial||signal?.aborted)return 'superseded';
 model=buildRisk(file,data);describe();
 const canUseVol=records.every(r=>r.volatility>0);
 for(const item of $('labMethod').options)item.disabled=item.value!=='equal'&&!canUseVol;
 $('labMethod').value=canUseVol?'inverse':'equal';
 $('labCap').value=100;$('labBlend').value=100;$('labShock').value=-10;
 put('labMeta',records.length+' holding'+(records.length===1?'':'s')+' · '+goals[file.goal]+' · '+file.asOf+
  (amount!==null?' · '+money(amount):'')+' · '+(file.basis==='scenario'?'Imported scenario':'Analysis snapshot')+' · Illustrative market inputs');

 $('labContent').hidden=false;change();
 if(!result)return 'failed';
 $('portfolio').scrollIntoView();$('labTitle').focus({preventScroll:true});
}
$('labOpen').onclick=()=>$('labFile').click();
$('labFile').onchange=async()=>{
 const f=$('labFile').files[0];$('labFile').value='';if(!f)return;
 acceptLocalPortfolio();clear();const ticket=serial;
 try{
  if(f.size>1024*1024)throw Error('Choose a portfolio file under 1 MiB.');
  const text=await f.text();if(ticket!==serial)return;
  await apply(JSON.parse(text));
 }catch(e){say(e instanceof SecurityNotice?e.message:'Open a current portfolio JSON from Analysis or Labs. For CSV files, start in Analysis.')}
};
for(const key of ['labMethod','labCap','labShock','labBlend'])$(key).oninput=change;
$('labClear').onclick=()=>{acceptLocalPortfolio();clear();say('Cleared this portfolio from Labs.');$('labOpen').focus()};
$('labReset').onclick=()=>apply(source);
for(const id of ['labLeft','labRight'])$(id).onchange=()=>pair($(id));
$('labReport').onclick=()=>{
 if(!result)return;
 const {records,...correlations}=model;
 const {settings,before,after,turnover,target,scenario}=result;
 download('portfolio-risk-'+source.asOf+'.json',JSON.stringify({
  version:'bb-risk-review/1',portfolio:source,settings,before,after,turnover,target,
  scenarioWeights:scenario.records.map(r=>r.weight),correlations,
  methodology:'Illustrative data only. Correlations come from synthetic returns or proxy estimates. Fractional weights, annual volatility and decimal shocks. Rows and columns follow portfolio order. Raw is Pearson on shared intervals for two simulated paths, otherwise a product of SPY loadings. Missing histories use half beta bounded at ±0.8. Matrix retains 90% of off-diagonals. Minimum variance retains at least 5% of equal weight per name. Estimates are unverified.'
 }));
};
$('labSave').onclick=()=>{if(result)download('portfolio-scenario-'+source.asOf+'.json',JSON.stringify(result.scenario))};
for(const [id,page] of [['labBlock','block'],['labStress','replay'],['labAnalysis','analysis']])
 $(id).onclick=()=>{if(result)sendPortfolio(page,result.scenario,say)};
receivePortfolio('labs',apply,say);
