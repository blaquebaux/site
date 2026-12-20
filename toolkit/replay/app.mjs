import {exchange} from '../../assets/quant/exchange.mjs';
import {receivePortfolio,holdingDetails,acceptLocalPortfolio} from '../../assets/quant/connect.mjs';
import {mountControls} from './controls.mjs';
import {tape} from './fixtures.mjs';
import {$,money,pct,download,panel,context,line,label,dot} from '../../assets/quant/common.mjs';
import {tools,replay,matchBeta,defaults,exampleHistory,parseHistory,loadResearch,REPLAY_VERSION,PANEL_VERSION,PANEL} from './engine.mjs';
import {readings,points,bpText} from './readings.mjs';

const put=(id,value)=>{$(id).textContent=value;};
const formats={usd:v=>money(v),scalar:v=>Number(v.toFixed(3)).toLocaleString("en-US",{maximumFractionDigits:3}),pct,pp:points,bp:bpText,n:String,percent:n=>n.toFixed(3)+'%',shock:n=>n+'%'};
const node=(tag,text)=>{const n=document.createElement(tag);n.textContent=text;return n;};
let historyFile=null,stressFile=null,stressSource='',omitted=false,current,inputs,result,source='Fictional sample · includes seven flat rows',historyRows=exampleHistory(),origin='example',page=0,request=0,defaultCost=5;
const historyStudy=()=>tools[current].kind==='history';
const starting=id=>({...defaults(id),...(id==='stress'&&stressFile?loadResearch(stressFile).inputs:{}),...(id==='walk'?{cost:defaultCost}:{})});
const selected=()=>readings[current];
const exampleInputs=([,preset,action])=>action==='matchBeta'?matchBeta(inputs):{...starting(current),...preset};
function describePosition(){
 const stress=current==='stress',unknown=historyStudy()&&defaultCost===null;
 show('positionNote',stress||unknown);
 if(!stress){
  put('positionNote',unknown?'This history has no saved trading cost. Enter the cost in Walk-forward before comparing results. Enter 0 only if you intend to exclude costs.':'');
  return;
 }
 const {beta,hedge}=inputs;
 if(!Number.isFinite(beta)||!Number.isFinite(hedge)){put('positionNote','Set a valid beta and index short to compare exposures.');return}
 const residual=Number((beta-hedge/100).toFixed(5));
 const amount=stressFile?.amount;
 const example=amount!=null?' ('+money(amount*hedge/100)+')':'';
 const limit=beta>2?' Matching requires '+Math.round(beta*100)+'% of wealth. The 200% limit leaves at least '+Number((beta-2).toFixed(5))+' beta exposed.':'';
 put('positionNote',(stressFile?'Source beta '+Number(exchange.read(stressFile).beta.toFixed(6))+' · ':'')+'Modeled beta '+beta.toFixed(2)+' · Index short '+hedge+'% of starting wealth'+example+' · Remaining beta '+residual+'.'+limit+
  ' BLOCK measures coverage as a share of beta exposure. Reset inputs restores '+(stressFile?'the imported beta and example hedge settings.':'the example settings.'));
}
const show=(id,visible)=>{$(id).hidden=!visible;};
function problem(message){
 result=null;renderDesk();put('error',message);show('error',true);
 $('save').disabled=true;$('keep').disabled=true;$('redact').disabled=true;
 for(const k of ['metrics','folds','evidence','graphic'])show(k,false);
}
function timeline(){
 const i=Number($('fold').value),w=result.windows[i],row=result.table[i];
 const lens=[w.lo,w.hi-w.lo,w.start-w.hi,w.end-w.start,w.next-w.end];
 $('strip').replaceChildren(...lens.map(len=>{
  const span=node('span','');span.style.width=(100*len/historyRows.length)+'%';return span;
 }));
 put('foldText','Train on '+row[0]+'. Purge '+inputs.gap+' rows. Test '+w.pick.toLowerCase()+' on '+row[2]+', then skip '+(w.next-w.end)+' rows. This test '+(row[6]<0?'lost ':'returned ')+pct(Math.abs(row[6]))+' versus '+pct(row[7])+' for the benchmark.');
}
function tableView(printing=false){
 const g=selected(),n=result.table.length,start=20*page;
 show('paging',n>20);put('page',String(page+1)+' / '+Math.ceil(n/20));
 $('previous').disabled=!page;$('next').disabled=start+20>=n;
 $('columns').replaceChildren(...g.headings.map(t=>node('th',t)));
 const renderCell=(v,j)=>v==null?'N/A':g.percents.includes(j)?pct(v):typeof v==='number'?Number(v.toFixed(5)):v;
 $('rows').replaceChildren(...(printing?result.table:result.table.slice(start,start+20)).map(row=>{
   const tr=node('tr','');tr.append(...row.map((v,j)=>node('td',renderCell(v,j))));return tr;
 }));
 show('empty',n===0);put('empty',current==='stale'?'No zero-return runs in these rows.':'No alerts at this threshold.');
 $('rows').closest('.scroll-ledger').scrollTop=0;
}
// Probability knots are deliberately uneven. Keep hover and the drawn
// coordinates on the same scale when a selected point is inserted.
function horizontal(i,data){
 if(data.length===1)return .5;
 if(current!=='dependence')return i/(data.length-1);
 return (Number(data[i].label)-Number(data[0].label))/(Number(data.at(-1).label)-Number(data[0].label));
}
function plot(){
 if(!result)return;
 const chart=$('history'),{ctx,w,h}=context(chart);
 const data=result.path,idx=Number($('cursor').value),point=data[idx],n=data.length;
 const wealthChart=['walk','members','actions','vintage'].includes(current),stale=current==='stale',stress=current==='stress';
 const L=74,R=w-15,T=15,B=h-31;
 const all=data.flatMap(p=>[p.a,p.b]);
 if(stress)all.push(inputs.floor);
 if(current==='monitor')all.push(-inputs.limit);
 if(current==='drift')all.push(result.stats[0]-inputs.limit);
 if(!wealthChart)all.push(0);
 const lo=Math.min(...all),hi=Math.max(...all),pad=Math.max(.01,(hi-lo)*.1);
 const X=i=>L+(R-L)*horizontal(i,data),Y=v=>B-(v-lo+pad)/(hi-lo+2*pad)*(B-T);
 const measure=v=>tools[current].kind==='lab'?v.toFixed(2):wealthChart?money(v):current==='drift'?bpText(v):v.toFixed(stress?3:2)+'%';
 function tick(v){
   const str=measure(v);
   return ctx.measureText(str).width>L-8?v.toExponential(1):str;
 }
 for(let i=0;i<=4;i++){
   const v=lo-pad+(hi-lo+2*pad)*i/4;
   line(ctx,[[L,Y(v)],[R,Y(v)]],'#324240');label(ctx,tick(v),L-7,Y(v)+4,'right');
 }
 const xLabel=p=>p.label+(current==='dependence'?'%':'');
 label(ctx,xLabel(data[0]),n===1?X(0):L,B+21,n===1?'center':'left');
 if(n>1)label(ctx,xLabel(data.at(-1)),R,B+21,'right');
 if(n>3&&w>540)label(ctx,xLabel(data[Math.floor(n/2)]),X(Math.floor(n/2)),B+21,'center');
 if(stress||current==='drift'||current==='monitor'){
   const y=Y(stress?inputs.floor:current==='monitor'?-inputs.limit:result.stats[0]-inputs.limit);
   line(ctx,[[L,y],[R,y]],'#f39983',1.5,[2,5]);
 }
 if(!stale)line(ctx,data.map((p,i)=>[X(i),Y(p.b)]),'#79d5bc',1.8,[6,4]);
 line(ctx,data.map((p,i)=>[X(i),Y(p.a)]),'#e5c184',2.25);
 if(stale||n===1)data.forEach((p,i)=>{if(p.flag||n===1)dot(ctx,X(i),Y(p.b),'#79d5bc');});
 line(ctx,[[X(idx),T],[X(idx),B]],'#bea77b',1,[2,4]);dot(ctx,X(idx),Y(point.a));
 const [a,b]=tools[current].lines;
 const text=point.label+(current==='dependence'?'% default probability':'')+' · '+a+' '+measure(point.a)+' · '+b+' '+(stale?point.flag?'yes':'no':measure(point.b));
 put('focusText',text);$('cursor').setAttribute('aria-valuetext',text);chart.setAttribute('aria-label',tools[current].title+'. '+text);
}
function refresh(){
 request++;
 show('resume',false);
 const holds=current==='stress'&&!!stressFile;
 holdingDetails($('portfolioSource'),holds?stressFile:null);
 show('redact',holds);
 put('privacy',holds?'Full export includes the original file, including any weights and supplied value. The smaller copy retains the tested beta and settings only, without source records.':
 historyStudy()?'Export includes every dated input row. Audit imports start a new study without the loss budget. Only Walk-forward applies additional trading costs.':'Export includes the example assumptions and calculated results.');
 const spec=tools[current],g=selected(),history=historyStudy();
 const gaps=history?historyRows.filter((r,i)=>i&&Date.parse(r.date)-Date.parse(historyRows[i-1].date)>4*86400000).length:0;
 const warning=history?(gaps?' · '+gaps+' gaps over four days':'')+(historyRows.length<60?' · Short sample':''):'';
 put('stamp',history?source+' · '+historyRows.length+' rows · '+historyRows[0].date+' to '+historyRows.at(-1).date+warning:
    spec.dataset?'Illustrative records · March 2025 · Institutional review v1 · No live feed':spec.kind==='lab'?'Illustrative data · Fictional 2025 records · v1 · No live feed'+(current==='monitor'&&tape.daily[inputs.asof-1]?' · Review through '+tape.daily[inputs.asof-1].date+' 21:00 UTC':''):spec.kind==='panel'?'Fictional panel · 6 closes · March 2025':stressSource||'Modeled shocks · No market data');
 describePosition();
 if(current==='walk'&&inputs.cost===null){problem('Enter a trading cost in basis points to run Walk-forward.');return}
 try{result=replay(current,inputs,historyRows);}
 catch(err){problem(err.message);return;}
 $('save').disabled=false;$('keep').disabled=false;$('redact').disabled=false;show('error',false);
 for(const k of ['metrics','graphic','evidence'])show(k,true);
 result.stats.forEach((v,i)=>panel('s'+i,g.metrics[i],v==null?(current==='stress'?'No breach':'N/A'):formats[g.units[i]](v)));
 put('result',g.explain(result,inputs));put('plotTitle',spec.title);put('keyA',spec.lines[0]);put('keyB',spec.lines[1]);
 $('keyIcon').className=current==='stale'?'flag':'green dash';
 put('chartText',g.chart+(['stress','drift','monitor'].includes(current)?' The dotted line marks the alert threshold.':''));
 put('basis',g.basis);
 put('tableHeading',current==='chain'?'Daily ledger · Scroll for cash and inventory':'Check the numbers');
 $('cursor').max=result.path.length-1;
 $('cursor').value=current==='dependence'?result.table.findIndex(r=>r[0]===inputs.probability):result.path.length-1;
 const fold=current==='walk';show('folds',fold);
 if(fold){
  $('fold').replaceChildren(...result.windows.map((w,i)=>new Option('Test '+(i+1)+' · '+w.pick,i)));
  timeline();
 }
 for(const [j,item] of g.examples.entries()){
  $('examples').children[j].setAttribute('aria-pressed',Object.entries(exampleInputs(item)).every(([k,v])=>inputs[k]===v));
 }
 page=0;tableView();plot();if(spec.dataset)renderDesk();
}
const vocabulary={
 settlement:'Settlement is the moment money is available to spend. A lot is a fixed trading unit. A haircut reduces borrowing credit. Our €16,000 receipt converts at the selected exchange rate less a fee of 0.5%. Closeout ends the example before any later recovery.',
 prepayment:'A principal payment reduces the amount owed. The annual prepayment rate estimates the share that would pay early over a year. Monthly speed is its monthly equivalent. A servicer keeps a fee for collecting and forwarding the payments.',
 dependence:'A tranche absorbs a band of losses. Here the first $3,000 falls outside the band. The next $7,000 consumes it. Pair correlation describes how often two borrowers fail together relative to independent defaults. A local hedge matches a small change in expected losses at the selected probability.',
 cascade:'A haircut is the portion of an asset’s value the lender ignores. A 10% haircut leaves $90 of credit for every $100 pledged. A top-up is the extra deposit needed to cover the loan. Variation is the daily cash payment for a change in value. Arrears are payments still owed. Face value is the amount printed on a security. Selling at a discount raises less cash than that amount.',
 netting:'A positive mark is money owed to you at today’s assumed prices. A payable is what you owe. Netting lets the parties offset those amounts under one enforceable agreement. Collateral is the security available if payment fails. A large share in one group means a single failure can affect several contracts at once.',
 valuation:'A zero-coupon bond makes a single payment at maturity. Discounting estimates its value today. Compounding sets how often interest builds up. A basis point is 0.01 percentage point. The break is the review value minus the desk value. A residual is the portion that the recorded assumptions do not explain.',
 release:'A vintage is a copy of the data as it existed at a particular time. The entry score determines whether the rule takes a position. One basis point (bp) means $1 on $10,000 of starting capital. Each change column measures one step toward the candidate release. A negative number means that step reduced the result.'
};
function activate(id,settings=starting(id)){
 current=id;inputs={...settings};show('controls',!!tools[id].dataset);$('researchList').value=id;show('archive',id==='monitor');
 for(const el of $('tools').children)el.setAttribute('aria-pressed',id===el.dataset.tool);
 const g=selected();
 show('vocab',!!vocabulary[id]);put('definitions',vocabulary[id]||'');
 if(id==='monitor')put('savedState','');
 for(const k of ['question','what','when','risk'])put(k,g[k]);
 put('limits',historyStudy()?'Daily files can contain gaps. The supplied dates determine the clock. No missing dates are filled. Exports include the original input rows.':
   'This study uses '+(id==='stress'?'a declared set of modeled shocks.':'a frozen fictional panel. External histories do not replace this panel.')+' Results are illustrative. Your daily history stays separate.');
 $('params').replaceChildren(...Object.entries(tools[id].params).map(([key,f])=>{
   const l=node('label',f.label),field=document.createElement(f.choices?'select':'input');
   field.id='param-'+key;
   if(f.choices)f.choices.forEach((s,i)=>field.add(new Option(s,i)));
   else{field.type='number';field.min=f.min;field.max=f.max;field.step=f.step||'any';}
   field.value=inputs[key]??'';
   field.oninput=()=>{
    inputs[key]=f.choices?Number(field.value):field.valueAsNumber;
    if(id==='walk'&&key==='cost'&&field.value!==''&&field.validity.valid)defaultCost=inputs.cost;
    refresh();
   };
   l.append(field);return l;
 }));
 put('presetNote',id==='stress'?'Match beta adjusts only the short, up to 200% of wealth. The other examples restore starting assumptions before applying the change.':'Each example resets all assumptions for this study and keeps the current source.');
 $('examples').replaceChildren(...g.examples.map(item=>{
   const button=node('button',item[0]);
   button.onclick=()=>{
    let next;
    try{next=exampleInputs(item)}catch(e){problem(e.message);return}
    for(const [k,v] of Object.entries(next)){inputs[k]=v;$('param-'+k).value=v??'';}
    refresh();
   };
   return button;
 }));
 refresh();
}
for(const [key,s] of Object.entries(tools)){
 const category=s.group||'Core studies';
 let group=Array.from($('researchList').children).find(n=>n.label===category);
 if(!group){group=document.createElement('optgroup');group.label=category;$('researchList').append(group);}
 group.append(new Option(s.name,key));
 if(s.kind==='lab')continue;
 const b=node('button',s.name);b.dataset.tool=key;
 b.onclick=()=>{activate(key);location.hash=key;};$('tools').append(b);
}
$('researchList').onchange=()=>{activate($('researchList').value);location.hash=current;};
window.addEventListener('beforeprint',()=>{if(result)tableView(true);});
window.addEventListener('afterprint',()=>{if(result)tableView();});
$('previous').onclick=()=>{page--;tableView();};$('next').onclick=()=>{page++;tableView();};
$('cursor').oninput=plot;$('fold').onchange=timeline;
$('history').onpointermove=ev=>{
 if(!result||ev.pointerType==='touch')return;
 const w=ev.currentTarget.clientWidth;
 const fraction=(ev.offsetX-74)/(w-89),data=result.path;
 $('cursor').value=current==='dependence'?data.reduce((best,_,i)=>Math.abs(horizontal(i,data)-fraction)<Math.abs(horizontal(best,data)-fraction)?i:best,0):Math.round(fraction*(data.length-1));
 plot();
};
$('explain').onchange=()=>document.body.classList.toggle('compact',!$('explain').checked);
$('resume').onclick=()=>refresh();
$('reset').onclick=()=>activate(current);
$('sample').onclick=()=>{
 historyFile=stressFile=null;stressSource='';omitted=false;source='Fictional sample · includes seven flat rows';origin='example';historyRows=exampleHistory();defaultCost=5;activate(historyStudy()?current:'walk');location.hash=current;
};
$('downloadSample').onclick=()=>download('replay-example.csv',['date,return,benchmark,turnover',...exampleHistory().map(r=>[r.date,r.return,r.benchmark,r.turnover].join(','))].join('\n'),'text/csv');
$('print').onclick=()=>window.print();
$('save').onclick=()=>exportStudy(false);
$('redact').onclick=()=>exportStudy(true);
function exportStudy(redacted){
 if(!result)return;
 const id=current,kind=tools[id].kind,history=historyStudy(),g=selected();
 const data={version:REPLAY_VERSION,id,dataset:history?'daily/1':kind==='lab'?tools[id].dataset||'illustrative/1':kind==='panel'?PANEL_VERSION:'shock-grid/1',
  generatedUTC:new Date().toISOString(),origin:history?origin:id==='stress'&&stressFile?'imported':'example',
  historyCost:history?(id==='walk'?inputs.cost:defaultCost):undefined,source:$('stamp').textContent,inputs,
  transfer:history?historyFile||undefined:id==='stress'?stressFile||undefined:undefined,definitions:tools[id],review:tools[id].dataset?JSON.stringify([id,tools[id].dataset,inputs]):undefined,fixture:kind==='lab'?tools[id].fixture||tape:undefined,rows:history?historyRows:undefined,panel:kind==='panel'?PANEL:undefined,
  units:'Returns are decimals. Displayed percent, percentage points and basis points follow the column headings. Chart values use the displayed axis units.',
  result,guide:{...g,explanation:g.explain(result,inputs)}};
 if(redacted||(id==='stress'&&omitted)){
  if(id!=='stress'||(!stressFile&&!omitted))return;
  delete data.transfer;data.source='Modeled stress · source holdings removed';data.origin='redacted';
 }
 download('bb-replay-'+id+(redacted?'-redacted':'')+'.json',JSON.stringify(data));
};
$('open').onclick=()=>$('input').click();
$('input').onchange=async e=>{
 const file=e.target.files[0];e.target.value='';if(!file)return;
 const ticket=++request;
 show('resume',false);problem('Reading locally…');
 try{
  const csv=/\.csv$/i.test(file.name);
  if(!csv&&!/\.json$/i.test(file.name))throw Error('Select CSV or JSON.');
  if(file.size>(csv?2:16)*1024*1024)throw Error('File exceeds the '+(csv?2:16)+' MiB limit.');
  const text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
  if(ticket!==request)return;
  let loaded;
  if(csv){
   const rows=parseHistory(text);
   loaded={rows,source:'User CSV · unverified',id:'benchmark' in rows[0]&&rows.length>63?'walk':'stale',cost:0};
  }else loaded=loadResearch(JSON.parse(text));
  applyResearch(loaded);acceptLocalPortfolio();
 }catch(err){
  if(ticket===request){
   problem((err instanceof SyntaxError?'Invalid JSON.':err.message)+' No data was replaced. Return to your previous inputs or open another file.');
   show('resume',true);
  }
 }
};
new ResizeObserver(plot).observe($('history'));
const route=()=>location.hash==='#controls'?(tools[current]?.dataset?current:'cascade'):Object.hasOwn(tools,location.hash.slice(1))?location.hash.slice(1):'walk';
function navigate(){
 if(route()!==current)activate(route());
 if(location.hash==='#controls')$('controls').scrollIntoView();
}
window.onhashchange=navigate;
const renderDesk=mountControls(()=>result&&tools[current].dataset?JSON.stringify([current,tools[current].dataset,inputs]):null);
navigate();

const checkpoint='bb-replay/monitor/v1';
for(const action of ['keep','recall','erase'])$(action).onclick=()=>{
 try{
  if(action==='erase'){localStorage.removeItem(checkpoint);put('savedState','Checkpoint deleted. The open review stays in this tab.');return;}
  if(action==='keep'&&current==='monitor'&&result){
   localStorage.setItem(checkpoint,JSON.stringify({version:REPLAY_VERSION,id:current,dataset:'illustrative/1',generatedUTC:new Date().toISOString(),inputs}));
   put('savedState','Saved the review settings and cutoff on this device.');return;
  }
  const saved=localStorage.getItem(checkpoint);
  if(!saved){put('savedState','No saved review on this device.');return;}
  const data=JSON.parse(saved);
  if(data.id!=='monitor'||!Number.isFinite(Date.parse(data.generatedUTC)))throw Error();
  activate('monitor',loadResearch(data).inputs);put('savedState','Recalculated from checkpoint saved '+data.generatedUTC+'.');
 }catch{put('savedState','Local storage is unavailable or the checkpoint is invalid. Use the file export instead.');}
};

function applyResearch(loaded){

  if(loaded.rows.length){
   historyFile=loaded.transfer??null;historyRows=loaded.rows;source=loaded.source;origin='imported';defaultCost=loaded.cost;
  }
  if(loaded.id==='stress'){
   stressFile=loaded.transfer??null;
   omitted=!stressFile&&loaded.omitted===true;
   stressSource=stressFile?loaded.source:omitted?'Imported settings · source holdings omitted · unverified':'';
  }
  activate(loaded.id,loaded.inputs);location.hash=current;
}
receivePortfolio('replay',data=>applyResearch(loadResearch(data)),text=>put('portfolioNotice',text+' The current example has no imported portfolio.'));
