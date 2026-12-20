import {receivePortfolio,holdingDetails,acceptLocalPortfolio} from '../../assets/quant/connect.mjs';
import {exchange} from '../../assets/quant/exchange.mjs';
import { studies,STUDY_VERSION } from './studies.mjs';
import { references,referenceById,catalog } from '../reference.mjs';
import { SCENARIO_VERSION,validateScenario,initialScenario } from './scenarios.mjs';
import { mountContract } from './contract.mjs';
import { $,money,download,panel,pct } from '../../assets/quant/common.mjs';
import { VERSION,validate,extrema,pnl,legPL,mark,entryCash } from './engine.mjs';
import { explainPosition } from './guides.mjs';
import { presets,start } from './presets.mjs';
import { domain,surface,slice } from './plots.mjs';

const option=(value,text)=>new Option(text,value);
const extraPositions=Object.keys(presets).filter(name=>!references.some(item=>item.template===name));
const institutionalLabel=$('institutionalLabel').textContent.trim();
const allChoices=[...references.map(s=>({name:s.name,id:s.id,asset:s.asset,key:s.template||s.id,kind:s.family})),
  ...extraPositions.map(name=>({name,key:name,id:null,asset:'Additional options',kind:'Options'})),
  ...Object.values(studies).map(s=>({name:s.name,key:s.id,study:s.id,asset:'Research previews',kind:s.family,collection:s.phase===3?institutionalLabel:''}))];
const lookup=new Map(allChoices.map(item=>[item.key,item]));
$('asset').options[0].textContent='All strategies · '+allChoices.length;
for(const asset of [...Object.keys(catalog),'Additional options','Research previews']){
  const count=allChoices.filter(x=>x.asset===asset).length;
  $('asset').add(option(asset,asset+' · '+count));
}
let activeChoice,contractMode=false;
const contracts=mountContract(()=>{request++;});
function filterChoices(){
  const needle=$('search').value.trim().toLowerCase().split(/\s+/),asset=$('asset').value;
  const items=allChoices.filter(c=>(!asset||asset===c.asset)&&needle.every(word=>
    [c.name,c.id,c.key,c.asset,c.kind,c.collection].join(' ').toLowerCase().includes(word)));
  const select=$('template');select.replaceChildren();
  $('matches').textContent='· '+items.length+' shown';
  const found=items.includes(activeChoice);
  if(!found){
    const prompt=option('',items.length?'Choose a match…':'No matches. Clear filters to see all.');
    prompt.disabled=true;prompt.selected=true;select.add(prompt);
  }
  const groups=new Map();
  for(const item of items){
    if(!groups.has(item.asset)){
      const group=document.createElement('optgroup');group.label=item.asset;select.append(group);
      groups.set(item.asset,group);
    }
    const itemOption=option(item.key,item.name);
    if(item.id)itemOption.dataset.entry=item.id;
    if(item.study)itemOption.dataset.study=item.study;
    groups.get(item.asset).append(itemOption);
  }
  select.disabled=!items.length;
  select.value=found?activeChoice.key:'';
  $('clearFilter').disabled=!asset&&!$('search').value;
}
function clearFilters(){
  $('asset').value='';$('search').value='';filterChoices();
}
$('search').oninput=filterChoices;
$('asset').onchange=filterChoices;
$('clearFilter').onclick=clearFilters;
$('browseInstitutional').onclick=()=>{
  $('search').value=institutionalLabel;$('asset').value='Research previews';
  activate('repo');$('template').focus();
};
$('browseStudies').onclick=()=>{
  $('search').value='';$('asset').value='Research previews';
  activate('wheel_cycle');$('template').focus();
};
$('search').onkeydown=e=>{
  if(e.key==='Enter'){
    const pick=$('template').querySelector('option:not(:disabled)');
    if(pick){e.preventDefault();activate(pick.value);$('template').focus();}
  }
};
function displayChoice(key){
  const next=lookup.get(key);
  if(location.protocol!=='file:'&&!routing){
    const url=new URL(location.href),id=next.id||next.key;
    if(url.searchParams.get('strategy')!==id){
      url.search='';url.searchParams.set('strategy',id);
      history.pushState(null,'',url);
    }
  }
  $('redact').hidden=true;
  $('privacy').textContent='Links open starting assumptions. Exports include all edited terms, amounts and calculated results.'+
   (key==='Long call'?' The catalog uses a $6 premium. This template starts at $3.50, so the break-even is $103.50 before edits.':'');
  activeChoice=lookup.get(key);
  contractMode=!Object.hasOwn(presets,key);
  $('positionMode').hidden=contractMode;
  $('scenarioMode').hidden=!contractMode;
  $('activeName').textContent=activeChoice.name;
  $('modeLabel').textContent=activeChoice.study?'Research preview / '+activeChoice.kind:activeChoice.asset+' / '+(contractMode?'Contract scenario':'Editable legs');
  const link=$('referenceLink');
  const related=studies[key]?.parent||activeChoice.id;
  link.hidden=!related;
  link.textContent=activeChoice.study?'Related reference ↗':'Reference ↗';
  if(related)link.href='/block/?entry='+encodeURIComponent(related)+'#catalog-review';
  filterChoices();
}
function activate(key,data,wide=true,transfer=null,omitted=false){
  holdingDetails($('portfolioSource'),transfer);
  $('lineage').textContent=transfer?exchange.read(transfer).source+(transfer.amount!=null&&transfer.amount>=100&&transfer.amount<=10000000?' · Starting beta and portfolio value supplied.':transfer.amount!=null?' · Value outside the $100 to $10 million model range. Using the illustrative $10,000 notional.':' · Starting beta only. Using an illustrative $10,000 notional.')+' Other hedge terms are illustrative and editable.':'Open a saved position or an Analysis beta file to test an illustrative index hedge.';
  if(!lookup.has(key))return;
  if(Object.hasOwn(presets,key)){init(data||start(key),key);return;}
  request++;state=null;displayChoice(key);contracts.open(key,data,wide,transfer,omitted);
  if(omitted)$('lineage').textContent='Imported hedge settings · source holdings omitted · unverified.';
  if(transfer){
   $('redact').hidden=false;
   $('privacy').textContent='Full export includes the complete source file, including any weights and portfolio value. Export without holdings to keep the hedge settings, including notional, and calculated results.';
  }
}
const initialAngle=32;
let book, state, origin, rotation=initialAngle, is3d=true, request=0, pending=false;
function draw(){
  if(pending)return;
  pending=true;
  requestAnimationFrame(()=>{
    pending=false;
    if(!state)return;
    if(is3d)surface($('surface'),state,rotation);else slice($('surface'),state);
  });
}
function legsUI(){
  $('count').textContent=book.legs.length+' / 8';
  $('add').disabled=book.legs.length===8;
  const head=document.createElement('div');
  head.className='leg';
  for(const title of ['Side','Asset','Units','Strike','Entry','']){
    const x=document.createElement('span');x.className='tag';x.textContent=title;head.append(x);
  }
  $('legs').replaceChildren(head);
  book.legs.forEach((l,i)=>{
    const row=document.createElement('div');
    row.className='leg';
    const prefix='Leg '+(i+1)+' ';
    for(const [k,title] of [['side','side'],['kind','instrument'],['qty','units'],['strike','strike'],['premium','entry price']]){
      const isSelect=k==='side'||k==='kind';
      const input=document.createElement(isSelect?'select':'input');
      input.setAttribute('aria-label',prefix+title);
      if(isSelect){
        for(const [v,t] of (k==='side'?[[1,'Buy'],[-1,'Sell']]:[['call','Call'],['put','Put'],['stock','Stock']]))input.add(option(v,t));
        input.className=k+(k==='side'&&l.side<0?' sell':'');
        row.append(input);
      }else{
        const wrapper=document.createElement('label');
        wrapper.className=k==='qty'?'quantity':k;
        input.type='number';input.min=k==='qty'?1:k==='strike'?.01:0;
        input.max=100000;input.step=k==='qty'?1:'any';
        if(k==='strike'&&l.kind==='stock')input.disabled=true;
        wrapper.append(input);row.append(wrapper);
      }
      input.value=Number.isNaN(l[k])||input.disabled?'':l[k];
      input.oninput=()=>{
        request++;
        if(k==='kind'){
          const changedStock=(l.kind==='stock')!==(input.value==='stock');
          l.kind=input.value;
          if(changedStock){
            const spot=Number.isFinite(book.spot)?book.spot:100;
            l.strike=l.kind==='stock'?0:spot;
            l.qty=l.kind==='stock'?100:1;
            l.premium=l.kind==='stock'?spot:1;
          }
          legsUI();
          $('legs').querySelectorAll('.kind')[i].focus();
        }else{
          l[k]=isSelect?Number(input.value):input.valueAsNumber;
          if(k==='side')input.classList.toggle('sell',l.side<0);
        }
        refresh();
      };
    }
    const del=document.createElement('button');del.className='remove';del.type='button';
    del.textContent='×';del.setAttribute('aria-label','Remove leg '+(i+1));del.disabled=book.legs.length===1;
    del.onclick=()=>{request++;book.legs.splice(i,1);legsUI();refresh();$('add').focus();};
    row.append(del);$('legs').append(row);
  });
}
function init(input,name){
  request++;
  origin=name;
  state=book=validate(input);
  for(const k of ['spot','days','rate','iv'])$(k).value=book[k];
  holdingDetails($('portfolioSource'),null);
  $('lineage').textContent='Open a saved position or an Analysis beta file to test an illustrative index hedge.';
  displayChoice(name);
  legsUI();refresh();
}
function showError(e){
  $('error').hidden=false;$('error').textContent=e.message;
}
function renderExplanation(){
  if(!state)return;
  const g=explainPosition(origin,state,is3d);
  $('custom').hidden=!g.custom;
  for(const key of ['what','when','risk','bound','axes'])$(key).textContent=g[key];
  $('chartReading').textContent=g.chart;
  if($('exampleText').textContent!==g.scenario)$('exampleText').textContent=g.scenario;
  if($('drivers').textContent!==g.drivers)$('drivers').textContent=g.drivers;
  const row=$('examples');
  // Keep the same controls mounted when a user steps through scenarios by keyboard.
  while(row.children.length>g.examples.length)row.lastElementChild.remove();
  g.examples.forEach(({price,expiry},i)=>{
    const button=row.children[i]||document.createElement('button');
    if(!button.parentNode){
      button.type='button';
      button.append(document.createElement('span'),document.createElement('span'));
      row.append(button);
    }
    button.firstChild.textContent=money(price);
    button.lastChild.textContent=(expiry>=.005?'+':'')+money(expiry);
    button.lastChild.className=expiry<-.004999?'down':expiry>=.005?'up':'';
    button.setAttribute('aria-label','Set expiry price to '+money(price)+', profit or loss '+money(expiry));
    button.setAttribute('aria-pressed',state.left===0&&state.price===price);
    button.onclick=()=>{request++;book.price=price;book.left=0;refresh();};
  });
}
$('explain').onchange=()=>document.body.classList.toggle('compact',!$('explain').checked);
function refresh(){
  try{
    state=validate(book);
    const {min,max}=domain(state);
    const price=Math.max(min,Math.min(max,state.price));
    $('price').min=min;$('price').max=max;$('price').value=price;
    state.price=book.price=$('price').valueAsNumber;
    $('left').max=state.days;$('left').value=state.left;
  }catch(e){
    showError(e);
    state=null;
    $('custom').hidden=true;
    $('save').disabled=true;
    for (const id of ['plot','summary','cashflows','positionGuide'])$(id).hidden=true;
    return;
  }
  $('error').hidden=true;
  $('save').disabled=false;
  for (const id of ['plot','summary','cashflows','positionGuide'])$(id).hidden=false;
  const p=state, limits=extrema(p), cash=entryCash(p);
  const roots=limits.roots.map(([a,b])=>a===b?money(a):b===null?money(a)+' and above':money(a)+' to '+money(b));
  panel('cash','Entry cash flow',money(cash),Math.abs(cash)<1e-7?'No net transfer':cash<0?'Net debit':'Net credit');
  panel('high','Best expiry P&L',limits.high===null?'Unbounded':money(limits.high),'Across all prices ≥ $0');
  panel('low','Worst expiry P&L',limits.low===null?'Unbounded':money(limits.low),limits.low===null?'Unlimited loss potential':'Assumes intact legs');
  $('high').className=limits.high===null||limits.high>0?'up':limits.high<0?'down':'';
  $('low').className=limits.low===null||limits.low<0?'down':limits.low>0?'up':'';
  panel('roots','Break-even at expiry',roots.join(' · ')||'None','Underlying price in USD');
  $('roots').className=roots.join('').length>16?'many':'';
  renderExplanation();
  $('positionNote').textContent=origin==='Cash-secured put'&&$('custom').hidden?'Cash collateral is separate. This model does not check that funds are available.':'One expiry, no dividends. Entry prices stay fixed when assumptions change.';
  $('spotLabel').textContent=money(p.price);$('daysLabel').textContent=p.left+'d';
  const value=pnl(p,p.price,p.left);
  $('pl').textContent=money(value);
  if(!is3d)$('key').lastElementChild.hidden=p.left===0;
  $('pl').className='readout '+(value<0?'down':'up');
  $('surface').setAttribute('aria-label','At '+money(p.price)+' with '+p.left+' days left, profit or loss '+money(value)+'.');
  $('result-state').textContent=(p.left?'European model':'Intrinsic value')+' · '+p.left+' days remaining';
  $('spotMove').textContent=pct(p.price/p.spot-1)+' from reference spot';
  $('endValue').textContent='At expiry  '+money(pnl(p,p.price));
  $('contributions').replaceChildren();
  for (const l of p.legs){
    const tr=document.createElement('tr');
    const entry=-l.side*l.qty*(l.kind==='stock'?1:100)*l.premium;
    const contribution=legPL(l,p.price,p.left,p.iv,p.rate);
    const desc=(l.side===1?'Long ':'Short ')+l.qty+(l.kind==='stock'?' shares':' × '+money(l.strike)+' '+l.kind);
    for(const txt of [desc,money(entry),money(mark(l,p.price,p.left,p.iv,p.rate)),money(contribution)]){
      const cell=document.createElement('td');cell.textContent=txt;tr.append(cell);
    }
    tr.lastChild.className=contribution<0?'down':'up';
    $('contributions').append(tr);
  }
  draw();
}
function view(three){
  is3d=three;
  $('view3').setAttribute('aria-pressed',three);
  $('view2').setAttribute('aria-pressed',!three);
  $('rotate').hidden=!three;
  $('title').textContent=three?'Profit and loss surface':'Payoff by price';
  $('key').innerHTML=three?'<span><i class="green"></i>Gain</span><span><i class="red"></i>Loss</span><span><i></i>Selected day</span>':'<span><i class="green"></i>Expiry</span><span><i></i>Before expiry</span>';
  $('gesture').textContent=three?'Drag or use the arrow keys to rotate. Height shows P&L in USD.':'The dashed line shows expiration. Move the price slider to inspect a scenario.';
  if(!three)$('key').lastElementChild.hidden=state?.left===0;
  $('surface').style.cursor=three?'grab':'default';
  renderExplanation();
  draw();
}
$('view2').onclick=()=>view(false);$('view3').onclick=()=>view(true);
const rotate=a=>{rotation=Math.max(15,Math.min(65,a));draw();};
$('homeView').onclick=()=>rotate(initialAngle);
$('leftTurn').onclick=()=>rotate(rotation-6);$('rightTurn').onclick=()=>rotate(rotation+6);
let drag;
const canvas=$('surface');
canvas.onpointerdown=e=>{
  if(!is3d)return;
  drag={start:e.clientX,rotation};canvas.setPointerCapture(e.pointerId);
};
canvas.onpointermove=e=>{if(drag)rotate(drag.rotation+(drag.start-e.clientX)*.24);};
canvas.onpointercancel=canvas.onlostpointercapture=canvas.onpointerup=()=>{drag=null;};
canvas.onkeydown=e=>{
  if(is3d&&['ArrowLeft','ArrowRight','Home'].includes(e.key)){
    e.preventDefault();rotate(e.key==='Home'?initialAngle:rotation+(e.key==='ArrowRight'?5:-5));
  }
};
$('add').onclick=()=>{
  if(book.legs.length>=8)return;
  request++;
  book.legs.push({kind:'call',side:1,qty:1,strike:book.spot||100,premium:1});
  legsUI();refresh();$('legs').querySelectorAll('select.side')[book.legs.length-1].focus();
};
$('template').onchange=()=>activate($('template').value);
$('reset').onclick=()=>{clearFilters();activate(activeChoice.key);};
for(const k of ['spot','days','iv','rate','price','left']){
  $(k).oninput=()=>{
    request++;
    book[k]=$(k).valueAsNumber;
    if(k==='days'&&Number.isInteger(book.days)&&book.days>=1)book.left=Math.min(book.left,book.days);
    refresh();
  };
}
$('expiry').onclick=()=>{request++;book.left=0;refresh();};
$('center').onclick=()=>{request++;book.price=book.spot;refresh();};
$('redact').onclick=()=>{if(contractMode)contracts.save(true);};
$('save').onclick=()=>{
  if(contractMode){contracts.save();return;}
  if(!state)return;
  const limits=extrema(state);
  download('blaque-baux-position.json',JSON.stringify({
    version:VERSION,template:origin,inputs:state,
    explanation:explainPosition(origin,state,is3d),
    units:'USD per share, quantity in shares for stock and 100-share contracts for options, days remaining, annual IV and rate in percent',
    model:'Illustrative European Black-Scholes, 365 days, no dividends, single expiry, no assignment, funding, margin or transaction costs.',
    results:{entryCash:entryCash(state),scenario:pnl(state,state.price,state.left),expiry:pnl(state,state.price),...limits},
    convention:'Null high or low means unbounded. Root pairs include both endpoints. A null right endpoint extends to infinity.'
  },null,2));
};
$('load').onclick=()=>$('saved').click();
$('saved').onchange=async e=>{
  const f=e.target.files[0];e.target.value='';if(!f)return;
  const id=++request;
  try{
    if(f.size>65536)throw new Error('Position files must be at most 64 KiB.');
    const text=await f.text();
    if(id!==request)return;
    const data=JSON.parse(text);
    if(data?.version===exchange.version){
      openAnalysis(data);acceptLocalPortfolio();return;
    }
    if(data?.version===STUDY_VERSION){
      if(typeof data.id!=='string'||!Object.hasOwn(studies,data.id))throw Error('Unknown research study.');
      const v=validateScenario(data.id,data.inputs);
      if(data.transfer&&(data.id!=='beta_hedge'||exchange.read(data.transfer).beta===undefined))throw Error('Incompatible source record.');
      const omitted=data.sourceOmitted===true;
      if(omitted&&(data.id!=='beta_hedge'||data.transfer))throw Error('Inconsistent omitted-source label.');
      clearFilters();activate(data.id,v,data.wide!==false,data.transfer,omitted);acceptLocalPortfolio();return;
    }
    if(data?.version===SCENARIO_VERSION){
      if(typeof data.id!=='string'||!Object.hasOwn(referenceById,data.id)||referenceById[data.id].template)
        throw Error('Unknown contract example.');
      const v=validateScenario(data.id,data.inputs);
      clearFilters();activate(data.id,v,data.wide!==false);acceptLocalPortfolio();return;
    }
    if(data?.version!==VERSION||typeof data.template!=='string'||!Object.hasOwn(presets,data.template))throw new Error('Choose an exported BLOCK position file.');
    const input=validate(data.inputs);
    const {min,max}=domain(input);
    if(input.price<min||input.price>max||Math.abs(input.price*100-Math.round(input.price*100))>1e-6)throw new Error('Unsupported scenario price.');
    clearFilters();init(input,data.template);acceptLocalPortfolio();
  }catch(e){if(id===request)showError(new Error('Position unchanged. '+(e instanceof SyntaxError?'Invalid JSON.':e.message)));}
};
new ResizeObserver(draw).observe(canvas);
let routing=false;
function routeChoice(){
 routing=true;
 try{
  const requested=new URLSearchParams(location.search).get('strategy');
  const fromLink=requested&&allChoices.find(c=>c.id===requested||c.key===requested||c.name===requested);
  clearFilters();activate(fromLink?.key||'Iron condor');
  if(requested&&!fromLink)showError(Error('That strategy was unavailable. The iron condor example is open.'));
 }finally{routing=false;}
}
window.addEventListener('popstate',routeChoice);
routeChoice();

function openAnalysis(data){
 const record=exchange.read(data);
 if(record.beta===undefined)throw Error('Open simulated return histories in Research Replay. No hedge inferred.');
 const p=initialScenario('beta_hedge');
 p.terms[1]=record.beta;
 if(record.amount>=100&&record.amount<=10000000)p.terms[0]=record.amount;
 validateScenario('beta_hedge',p);clearFilters();activate('beta_hedge',p,true,data);
}
receivePortfolio('block',openAnalysis,message=>{$('portfolioNotice').textContent=message+' The current example has no imported portfolio.'});
