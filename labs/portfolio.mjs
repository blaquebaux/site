import {$,download} from '../assets/quant/common.mjs';
import {allocation,goals,readPortfolio,hedgeInput} from '../assets/quant/portfolio.mjs';
import {receivePortfolio,sendPortfolio,cancelTransfers} from '../assets/quant/connect.mjs';
const put=(id,x)=>$(id).textContent=x;
const pct=n=>n==null?'Unavailable':Number((n*100).toFixed(3))+'%';
const money=n=>n.toLocaleString('en-US',{style:'currency',currency:'USD'});
const node=(tag,text)=>{const n=document.createElement(tag);n.textContent=text;return n};
const say=t=>put('labStatus',t);
let source,result,serial=0;
function clear(){
 cancelTransfers();source=null;result=null;serial++;
 $('labContent').hidden=true;$('labResults').hidden=true;
 $('labRows').replaceChildren();$('labScores').replaceChildren();put('labMeta','');put('labError','');put('labReading','');say('');
}
function change(){
 cancelTransfers();result=null;say('');put('labError','');
 $('labResults').hidden=true;
 if(!source)return;
 const method=$('labMethod').value,cap=$('labCap').valueAsNumber/100,blend=$('labBlend').valueAsNumber/100,shock=$('labShock').valueAsNumber/100;
 put('blendLabel',pct(blend));put('shockLabel',pct(shock));
 try{
  const r=allocation(source,method,cap,blend,shock);
  result=r;
  const {before:a,after:b,scenario,turnover}=r,amount=source.amount;
  const scores=[
   ['Largest position',pct(a.largest),pct(b.largest)],
   ['SPY beta',a.beta.toFixed(3),b.beta.toFixed(3)],
   ['Market effect',pct(a.shock),pct(b.shock)],
   ['Volatility if uncorrelated',pct(a.volatility),pct(b.volatility)]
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
function apply(file){
 const {records,amount}=readPortfolio(file);
 clear();source=file;
 const canUseVol=records.every(r=>r.volatility>0);
 for(const item of $('labMethod').options)item.disabled=item.value!=='equal'&&!canUseVol;
 $('labMethod').value=canUseVol?'inverse':'equal';
 $('labCap').value=100;$('labBlend').value=100;$('labShock').value=-10;
 put('labMeta',records.length+' holding'+(records.length===1?'':'s')+' · '+goals[file.goal]+' · '+file.asOf+
  (amount!==null?' · '+money(amount):'')+' · '+(file.basis==='scenario'?'Imported scenario':'Analysis snapshot')+' · Unverified');
 put('labCoverage',canUseVol?'':'Volatility is missing or zero for at least one position. Equal weighting keeps every holding in the comparison.');
 $('labContent').hidden=false;change();
 $('portfolio').scrollIntoView();$('labTitle').focus({preventScroll:true});
}
$('labOpen').onclick=()=>$('labFile').click();
$('labFile').onchange=async()=>{
 const f=$('labFile').files[0];$('labFile').value='';if(!f)return;
 clear();const ticket=serial;
 try{
  if(f.size>1024*1024)throw Error('Choose a portfolio file under 1 MiB.');
  const text=await f.text();if(ticket!==serial)return;
  apply(JSON.parse(text));
 }catch{say('Open a current portfolio JSON from Analysis or Labs. For CSV files, start in Analysis.')}
};
for(const key of ['labMethod','labCap','labShock','labBlend'])$(key).oninput=change;
$('labClear').onclick=()=>{clear();say('Cleared this portfolio from Labs.');$('labOpen').focus()};
$('labReset').onclick=()=>apply(source);
$('labSave').onclick=()=>{if(result)download('portfolio-scenario-'+source.asOf+'.json',JSON.stringify(result.scenario))};
for(const [id,page] of [['labBlock','block'],['labStress','replay'],['labAnalysis','analysis']])
 $(id).onclick=()=>{if(result)sendPortfolio(page,result.scenario,say)};
receivePortfolio('labs',apply,say);
