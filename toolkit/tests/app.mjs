import {methods,run,parse} from './engine.mjs';
import {$,download} from '../../assets/quant/common.mjs';
import {version as validationVersion,criterion,lock,evaluate,restore,splitDated,attach,exposureLedger,compareOriginal,timing,omitIds,influence} from './validation.mjs';

const put=(id,t)=>$(id).textContent=t;
const show=(id,visible)=>$(id).hidden=!visible;
const make=(name,t,cls)=>{const el=document.createElement(name);if(t!=null)el.textContent=t;if(cls)el.className=cls;return el};
const format=v=>v==null?'N/A':Math.abs(v)>0&&Math.abs(v)<.00005?v.toExponential(2):v.toLocaleString('en-US',{maximumFractionDigits:4});
const signed=v=>Math.abs(v)<1e-12?'0':(v>0?'+':'')+format(v);
const ids=Object.keys(methods),version='bb-method/1';
let current,source,report,serial=0,plan=null,review=null,split=null,pending=null,blindMode=false,restored=false;
const exposures=exposureLedger();
const seen=new Set(),viewedFiles=new Set(),firstRowsSeen=new Map();
let lockedAtUTC=null,reviewDates=null;
// A later split must not move already displayed rows into the reserve.
function rememberWindow(w){
 if(w)firstRowsSeen.set(w.digest,Math.max(firstRowsSeen.get(w.digest)||0,w.total-w.reserve-w.gap));
}
function checkReserve(w){
 if(w&&w.total-w.reserve<(firstRowsSeen.get(w.digest)||0))
   throw Error('This reserve includes rows already shown in the first sample. Use a smaller reserve or a fresh file.');
}
const controls=['method','values','tune','reset','open','mode','target','percent','gap','takeDated','explore'];
ids.forEach((key,i)=>$('method').add(new Option(String(i+1).padStart(2,'0')+'  '+methods[key].name,key)));
const localCSV=rows=>rows.map(r=>r.join(', ')).join('\n');
const rule=c=>(c.direction==='min'?'at least ':'at most ');
const deltaUnit=c=>['%',' pp'].includes(c.unit)?' percentage points':c.unit===' bp'?' basis points':c.unit;
const target=()=>blindMode?$('target').valueAsNumber:criterion(current.id).target;
const jump=id=>$(id).scrollIntoView({block:'start'});
const msg=(text='')=>{put('trialError',text);show('trialError',!!text)};
const state=(text='')=>put('trialStatus',text);
function drawBars(id,rows){
 const top=Math.max(...rows.map(r=>Math.abs(r[1])))||1;
 $(id).replaceChildren(...rows.map(([name,v])=>{
  const row=make('div',null,'bar'),track=make('div',null,'track'),bar=make('span',null,'fill'+(v<0?' negative':''));
  row.setAttribute('role','listitem');track.setAttribute('aria-hidden','true');
  bar.style.width=50*Math.abs(v)/top+'%';bar.style[v<0?'right':'left']='50%';
  track.append(bar);row.append(make('span',name),track,make('span',format(v),'value'));return row;
 }));
}
function timingNotes(container,rows,setting){
 container.replaceChildren();
 if(current.id!=='blind'){container.hidden=true;return;}
 container.hidden=false;
 const t=timing(rows,setting);
 const items=[
  [container.id==='secondReading'?'Second sample timing':'Did timing help?',t.atLeast+' of '+t.alignments+' shifts did as well or better, including the original. '+t.ties+' tied at calculation precision. '+
    (t.original>t.all+1e-12?'Entries beat the all-date mean by '+format(t.original-t.all)+' percentage points. A rising market could still explain some gains.':
     'Entry timing did not improve on the all-date mean. Compare the cost and risk of trading more often.')],
  ['What if entry came late?',t.matched?
    'On '+t.matched+' comparable '+(t.matched===1?'entry':'entries')+', the mean moved from '+format(t.onTime)+'% to '+format(t.delayed)+'% one row later ('+signed(t.delayChange)+' percentage points). '+
    (t.delayChange< -1e-10?'A delay eroded the result. Check how quickly the signal could be traded.':'This delay did not reduce the average. Other delays can behave differently.'):
    'No entry has a later observation. Add more periods before testing a delay.'],
  ['What if costs doubled?',format(2*setting)+' bp per entry leaves '+format(t.doubleCost)+'% on average. '+
    (setting===0?'Twice zero is still zero. Enter a realistic fee to test cost sensitivity.':t.doubleCost<=1e-12?'Trading costs would absorb any average gain at this rate.':'A positive average can still include large individual losses.')]
 ];
 for(const [title,text] of items){
  const el=make('section');el.append(make('h3',title),make('p',text));container.append(el);
 }
}
function clearImpact(){
 show('sensitivity',false);$('impactRows').replaceChildren();put('impact','');
}
function checks(){
 clearImpact();show('checks',!!report);
 if(!report)return;
 const c=criterion(current.id),supported=omitIds.has(current.id);
 put('whyCheck',c.why);put('whatNext',c.action+(current.id==='blind'?' For the delay check, compare the same entries on their original and following rows. An entry on the last row has no next return and is left out of both averages. Each trade pays the fee once.':'') );
 timingNotes($('timingChecks'),report.rows,report.setting);
 show('omit',supported);
 if(supported){
  const omission=current.id==='validation'?'Drop the same row position in each of the four blocks, keeping the blocks equal in size.':'Remove one row at a time, then recalculate the first sample.';
  put('omitHelp',omission+' Count how often that changes whether '+c.label.toLowerCase()+' reaches '+rule(c)+format(target())+c.unit+'. '+
    (blindMode?'This uses your chosen target.':'This uses an illustrative target. Change it in Blind test.')+' A reversal can signal dependence on a few observations. This check cannot establish statistical significance.');
 }
}
$('measure').onclick=()=>{
 try{
  const c=criterion(current.id),r=influence(current.id,report.rows,report.setting,target());
  const label=current.id==='validation'?'Position ':'Row ';
  put('impactUnit',c.label+c.unit);
  put('impact',r.valid?r.flips+' of '+r.valid+' usable omissions changed the decision. The range was '+format(r.low)+c.unit+' to '+format(r.high)+c.unit+'. '+
    (Math.abs(r.biggest.value-r.full)<=1e-10?'No omission materially moved this score.':label+r.biggest.row+' moved the score most, from '+format(r.full)+c.unit+' to '+format(r.biggest.value)+c.unit+'. ')+
    (r.valid<r.runs.length?' '+(r.runs.length-r.valid)+' omissions left insufficient or invalid data. These are excluded from the count.':''):
    'No omission left enough usable data. Try a larger sample with more variation.');
  $('impactRows').replaceChildren(...r.runs.map(a=>{
   const tr=make('tr');tr.append(make('th',label+a.row),make('td',format(a.value)),make('td',a.flips==null?'Unavailable':a.flips?'Yes':'No'));return tr;
  }));
  show('sensitivity',true);
 }catch(e){put('impact',e.message);$('impactRows').replaceChildren();show('sensitivity',true)}
};
function fail(message){
 report=null;$('save').disabled=true;$('error').hidden=false;put('error',message);
 $('stats').hidden=$('lesson').hidden=true;
 checks();updatePlan();
}
function render(){
 serial++;
 try{
  const rows=parse($('values').value),setting=$('tune').valueAsNumber;
  const result=run(current.id,rows,setting);
  report={version,id:current.id,columns:current.columns,source,rows,setting,unit:current.field,formula:current.formula,limitations:current.risk,result};
  $('save').disabled=false;
  $('error').hidden=true;$('stats').hidden=$('lesson').hidden=false;
  put('stamp',source+' · '+rows.length+' rows · Local');
  put('axis',result.axis);put('units',result.axis);put('read',result.reading);
  $('stats').replaceChildren(...result.metrics.map(([name,v,suffix])=>{
   const item=make('div');item.append(make('dt',name),make('dd',(v==null?'None':format(v))+suffix));return item;
  }));
  drawBars('chart',result.rows);
  $('rows').replaceChildren(...result.rows.map(([name,v])=>{const row=make('tr');row.append(make('th',name),make('td',String(v)));return row;}));
  checks();updatePlan();
 }catch(e){fail(e.message)}
}
function resetTrial(){
 serial++;plan=review=split=pending=null;restored=false;lockedAtUTC=null;
 $('compareDetails').open=false;$('omit').open=false;
 for(const id of ['allMetrics','otherChart','secondInputs','testRead','secondReading','next'])$(id).replaceChildren();
 msg();state();clearImpact();
}
function activate(id,rows,setting){
 resetTrial();
 const m=current=methods[id],c=criterion(id);
 source=rows?'Imported · unverified':'Illustrative';
 $('method').value=id;put('code',(ids.indexOf(id)+1)+' of '+ids.length);
 for(const [key,val] of Object.entries({name:m.name,question:m.question,setting:m.field,cols:m.columns.join('  /  '),use:m.use,limit:m.risk,formula:m.formula}))put(key,val);
 $('tune').min=m.min;$('tune').max=m.max;$('tune').value=setting??m.value;
 $('values').value=localCSV(rows||m.example);
 $('mode').querySelector('[value="dated"]').disabled=id!=='blind';
 $('mode').querySelector('[value="practice"]').disabled=!!rows;
 $('mode').value=rows?'separate':'practice';
 $('target').min=c.min;$('target').max=c.max;$('target').step=c.whole?'1':'any';$('target').value=c.target;
 $('chart').scrollTop=0;render();
}
function setMode(on){
 if(plan)return;
 serial++;blindMode=on;
 if(!on&&$('mode').value==='dated'){
   if(split)$('mode').value='separate';else $('mode').value=source==='Illustrative'?'practice':'separate';
   split=null;
 }
 show('trial',on);show('firstHeader',on);
 $('challenge').setAttribute('aria-pressed',String(on));$('explore').setAttribute('aria-pressed',String(!on));
 put('modeHelp',on?'Set your rule before seeing the second result.':'Change the inputs to see the result update.');
 msg();state();checks();updatePlan();
}
function chartCompare(first,second,c,t){
 const values=[first,t,...(second===null?[]:[second])];
 const lo=Math.min(0,...values),hi=Math.max(0,...values),span=hi-lo||1;
 const x=v=>5+90*(v-lo)/span;
 $('comparison').replaceChildren(...[first,second].map((v,i)=>{
  const row=make('div',null,'compare-row'+(i&&review&&!review.met?' missed':''));
  row.setAttribute('role','listitem');
  const track=make('div',null,'compare-track'+(v===null?' pending':''));
  track.setAttribute('aria-hidden','true');
  if(v!==null){
   const start=make('b'),bar=make('i'),line=make('em');
   start.style.left=x(0)+'%';line.style.left=x(t)+'%';
   bar.style.left=Math.min(x(0),x(v))+'%';bar.style.width=Math.abs(x(v)-x(0))+'%';
   track.append(bar,start,line);
  }
  row.append(make('span',i?'Second sample':'First sample'),track,make('strong',v===null?'Hidden':format(v)+c.unit));return row;
 }));
}
function comparisonDetail(){
 const c=criterion(current.id),r=review;
 put('next',c.action+' Once you have seen a result, testing the same sample again is exploratory.');
 const list=r.result.metrics.map(([key,v,u],i)=>{
  const tr=make('tr'),first=report.result.metrics[i];
  tr.append(make('th',key),make('td',first[1]===null?'None':format(first[1])+first[2]),make('td',v===null?'None':format(v)+u));return tr;
 });
 $('allMetrics').replaceChildren(...list);put('testAxis',r.result.axis);drawBars('otherChart',r.result.rows);
 put('testRead',r.result.reading);put('secondInputs',current.columns.join(' / ')+'\n'+localCSV(r.second));
 timingNotes($('secondReading'),r.second,r.plan.setting);
}
function updatePlan(){
 const locked=!!plan,done=!!review,c=criterion(current.id);
 $('measure').disabled=false;
 for(const id of controls)$(id).disabled=locked;
 const dated=blindMode&&$('mode').value==='dated';
 $('values').disabled=locked||dated;
 $('open').disabled=locked||dated;
 const waiting=dated&&!plan?.window&&!split?.window;
 $('save').disabled=waiting||!report;
 show('firstSample',!waiting);show('checks',!!report&&!waiting);show('jump',!waiting);
 show('resume',!locked);
 put('stamp',waiting?'Awaiting dated CSV · Local':report?source+' · '+report.rows.length+' rows · Local':'Check inputs');
 $('mode').querySelector('[value="practice"]').disabled=source!=='Illustrative';
 if(!blindMode)return;
 show('dates',dated);show('locked',locked);show('lock',!locked);show('after',done);
 $('savePlan').disabled=!locked||done;
 show('savePlan',locked&&!done);show('saveReview',done);show('reveal',!done);
 const mode=$('mode').value,w=plan?.window||split?.window;
 show('checkOriginal',!!(done&&dated));
 if(!done||!dated)put('originalStatus','');
 show('takeSecond',!done&&mode!=='practice'&&!pending);
 $('reveal').disabled=mode!=='practice'&&!pending;
 put('takeSecond',dated?'Reopen original CSV':'Load second CSV');
 put('lockState',done?'Reviewed':locked?'Locked':'Editable');
 put('planHeading',locked?'Locked plan':'Your test plan');
 const reuse=seen.has(current.id)||(w&&viewedFiles.has(w.digest));
 show('researchNote',!!reuse);
 put('researchNote',reuse?'You have already reviewed this method or file in this session. Reusing observations is exploratory.':'');
 put('sampleTip',mode==='practice'?'Use the example below and a fixed second example. Choose a different source to test your own data.':dated?
  'Set the share to reserve and the number of rows to skip. Open a CSV before viewing any returns. Only the first sample will appear.':
  'Edit or import the first sample below. After locking, open a separate CSV with the same columns and no header. '+c.second);
 put('dateInfo',w?w.first+' to '+w.last+' · '+(w.total-w.reserve-w.gap)+' first rows. '+w.gap+' skipped. '+w.reserve+' reserved from '+w.start+' to '+w.end+'.':'Open a dated CSV to see the first sample.');
 put('criterion',c.label+' · '+(c.direction==='min'?'minimum':'maximum')+(c.unit?' ('+c.unit.trim()+')':''));
 put('ruleHelp',Number.isFinite(target())?'The second score must be '+rule(c)+format(target())+c.unit+'. Equality counts. '+(c.whole?'Use a whole number.':''):'Enter a target to continue.');
 put('frozenSetting',current.field+' · '+$('tune').value);
 put('scoreLabel',c.label);put('scoreUnit',c.unit==='%'?'Percent':c.unit===' pp'?'Percentage points':c.unit===' bp'?'Basis points':c.unit===' USD'?'Dollars':c.whole?'Count':'Score');
 [...$('steps').children].forEach((el,i)=>{
  if(i===(done?2:locked?1:0))el.setAttribute('aria-current','step');else el.removeAttribute('aria-current');
 });
 put('meaning',c.why);
 $('lock').disabled=true;
 let p;
 try{
  if(dated&&!w)throw Error('Open a dated file to set aside later rows.');
  if(!report)throw Error('Correct the first sample below before locking.');
  p=plan||lock({...report,mode,target:target(),window:w});
 }catch(e){
  put('verdict',dated&&!w?'Choose your history':'Check the inputs');
  $('comparison').replaceChildren();put('decision',e.message);put('compareGuide','');
  $('measure').disabled=true;return;
 }
 $('measure').disabled=false;$('lock').disabled=false;
 const first=p.baseline,met=c.direction==='min'?first>=p.target-1e-10:first<=p.target+1e-10;
 chartCompare(first,done?review.value:null,c,p.target);
 put('compareGuide','The thin gold line marks your target of '+format(p.target)+c.unit+'. Bars start at zero. '+(c.direction==='min'?'A value at or to the right of the target qualifies.':'A value at or to the left of the target qualifies.'));
 put('verdict',done?review.verdict:locked?'Plan locked. Ready to test.':'Set the rule before you look');
 put('decision',done?'The first sample had '+p.rows.length+' rows and the second had '+review.second.length+'. The score changed by '+signed(review.change)+deltaUnit(c)+'. '+
   (Math.abs(review.margin)<=1e-10?'The second score landed on your target.':'The second score '+(review.met?'cleared':'missed')+' the target by '+format(Math.abs(review.margin))+deltaUnit(c)+'. ')+
   (review.met?'One comparison can still reflect chance or market conditions.':'Keep this result on record before revising your rule.'):
   'The first sample '+(met?'meets':'misses')+' this target. '+(locked?'Changing the rule requires a new plan.':'Choose a target that matters in practice. A target tuned to this example can give false confidence.'));
 put('secondState',done?(restored?'Recalculated from an imported comparison. ':mode==='practice'?'Illustrative result. ':'Unverified local sample. ')+'The comparison file includes both samples.':
   mode==='practice'?'Illustrative example ready.':pending?'Second sample loaded. Its score is hidden.':dated?'Reopen the original file to verify the split.':'Choose a fresh sample with the same columns.');
 if(done)comparisonDetail();
}
function restorePlan(data){
 const saved=restore(data),p=saved.plan;
 if(!saved.review)checkReserve(p.window);
 rememberWindow(p.window);exposures.remember(p.window?.firstDates,p.rows);
 activate(p.id,p.rows,p.setting);
 if(p.mode==='practice'){source='Illustrative';$('mode').querySelector('[value="practice"]').disabled=false;}
 $('mode').value=p.mode;$('target').value=p.target;
 if(p.window){$('percent').value=p.window.percent;$('gap').value=p.window.gap;}
 plan=p;review=saved.review;restored=true;
 reviewDates=saved.secondDates;
 if(reviewDates)exposures.remember(reviewDates,review.second);
 lockedAtUTC=typeof data.lockedAtUTC==='string'&&Number.isFinite(Date.parse(data.lockedAtUTC))?new Date(data.lockedAtUTC).toISOString():null;
 blindMode=true;show('trial',true);show('firstHeader',true);
 $('challenge').setAttribute('aria-pressed','true');$('explore').setAttribute('aria-pressed','false');
 put('modeHelp','Imported record · Recalculated locally · Unverified');
 render();state(review?'Saved comparison reopened. Stored answers were ignored.':'Saved plan reopened. Its origin and lock time cannot be independently verified.');
 if(review){seen.add(current.id);if(p.window)viewedFiles.add(p.window.digest);}
 location.hash=p.id;jump('trial');
}
function route(){
 const id=location.hash.slice(1);
 if(plan&&id!==current.id){
  history.replaceState(null,'','#'+current.id);state('Start a new plan before switching tests.');return;
 }
 if(id==='methods'){$('methods').open=true;if(!current)activate('blind');$('methods').scrollIntoView();return;}
 const next=Object.hasOwn(methods,id)?id:'blind';
 if(current?.id!==next)activate(next);
}
$('method').onchange=()=>{const id=$('method').value;activate(id);location.hash=id};
$('reset').onclick=()=>activate(current.id);
$('values').oninput=()=>{
 source='Edited · unverified';
 if($('mode').value==='practice')$('mode').value='separate';
 msg();render();
};
$('tune').oninput=()=>{msg();render()};
$('save').onclick=()=>{if(report)download('bb-test-'+current.id+'.json',JSON.stringify({...report,generatedUTC:new Date().toISOString()}))};
$('open').onclick=()=>$('file').click();
$('resume').onclick=()=>$('savedFile').click();
$('savedFile').onchange=()=>{
 if(plan||!$('savedFile').files.length)return;
 msg();load($('savedFile'),text=>restorePlan(JSON.parse(text)));
};
async function load(input,callback){
 const f=input.files[0];input.value='';if(!f)return;
 const ticket=++serial;
 try{
  if(f.size>1024*1024)throw Error('Use a file under 1 MiB.');
  const text=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer());
  if(ticket!==serial)return;
  await callback(text,f.name,ticket);
 }catch(err){
  if(ticket!==serial)return;
  if(input===$('originalCSV'))put('originalStatus','The file could not be checked. The comparison remains unverified.');
  state('');
  const why=err instanceof SyntaxError?'Invalid JSON.':err.message;
  if(input===$('file'))fail(why+' Previous inputs retained. Edit an input to recalculate.');
  else{msg(why);jump('trialError');}
 }
}
$('file').onchange=()=>{
 if(plan||!$('file').files.length)return;
 fail('Reading file locally…');
 load($('file'),(text,name)=>{
  const data=/\.csv$/i.test(name)?{version,id:current.id,rows:parse(text),setting:$('tune').valueAsNumber}:JSON.parse(text);
  if(data?.version===validationVersion){restorePlan(data);return;}
  if(data?.version!==version||typeof data.id!=='string')throw Error('Choose a saved test, plan, comparison or CSV.');
  run(data.id,data.rows,data.setting);
  activate(data.id,data.rows,data.setting);location.hash=data.id;
 });
};
$('explore').onclick=()=>setMode(false);
$('challenge').onclick=()=>{if(!blindMode)setMode(true)};
$('mode').onchange=()=>{
 serial++;split=null;msg();state();checks();updatePlan();
};
$('firstLink').onclick=e=>{e.preventDefault();jump('firstSample');$('firstHeading').tabIndex=-1;$('firstHeading').focus({preventScroll:true})};
$('backPlan').onclick=()=>{jump('trial');$('verdict').focus({preventScroll:true})};
$('target').oninput=()=>{msg();checks();updatePlan()};
for(const id of ['percent','gap'])$(id).oninput=()=>{
 serial++;split=null;msg();state('Open the CSV again to apply this split.');checks();updatePlan();
};
$('template').onclick=()=>download('blind-example.csv','date,entry,return_pct\n'+[...methods.blind.example,...criterion('blind').example]
 .map((r,i)=>'2025-01-'+String(i+1).padStart(2,'0')+','+r.join(',')).join('\n')+'\n','text/csv');
$('takeDated').onclick=()=>$('datedFile').click();
$('datedFile').onchange=()=>{
 if(!$('datedFile').files.length)return;
 split=null;msg();state('Reading dates on this device…');updatePlan();
 load($('datedFile'),async(text,name,ticket)=>{
  const value=await splitDated(text,$('percent').valueAsNumber,$('gap').valueAsNumber);
  if(ticket!==serial||plan||!blindMode||$('mode').value!=='dated')return;
  checkReserve(value.window);exposures.check(value);rememberWindow(value.window);
  exposures.remember(value.window.firstDates,value.first);
  split=value;source='Imported · unverified';$('values').value=localCSV(split.first);
  state('Only the first sample is visible. Changing the split after inspection can bias the result.');render();
 });
};
$('lock').onclick=()=>{
 try{
  if(!report||plan)return;
  plan=lock({...report,mode:$('mode').value,target:target(),window:split?.window});
  lockedAtUTC=new Date().toISOString();
  serial++;pending=plan.mode==='dated'?attach(plan,split):null;
  msg();state('Plan locked. Save it before revealing if you want a copy without the second sample.');
  updatePlan();$('verdict').focus();
 }catch(e){msg(e.message)}
};
$('takeSecond').onclick=()=>$('secondFile').click();
$('secondFile').onchange=()=>{
 if(!plan||review)return;
 pending=null;msg();state('Reading the second sample locally…');updatePlan();
 load($('secondFile'),async(text,name,ticket)=>{
  const p=plan;
  const dated=p.mode==='dated'?await splitDated(text,p.window.percent,p.window.gap):null;
  const rows=dated?attach(p,dated):parse(text);
  if(ticket!==serial||p!==plan)return;
  if(dated){
   exposures.check(dated);exposures.remember(dated.window.firstDates,dated.first);split=dated;
  }
  pending=rows;state('File loaded. Reveal to calculate the result.');updatePlan();
 });
};
$('reveal').onclick=()=>{
 if(!plan||review)return;
 try{
  review=evaluate(plan,pending);
  reviewDates=split?.secondDates;
  if(plan.window)exposures.remember(reviewDates,review.second);
  pending=null;msg();updatePlan();
  state(restored?'Result calculated from an imported plan. Treat it as unverified.':'Result revealed. Export the comparison to keep the evidence and assumptions.');
  seen.add(current.id);if(plan.window)viewedFiles.add(plan.window.digest);$('verdict').focus();
 }catch(e){
  pending=null;updatePlan();msg(e.message+' The result is unavailable.');state('');jump('trialError');
 }
};
$('checkOriginal').onclick=()=>$('originalCSV').click();
$('originalCSV').onchange=()=>{
 if(!review?.plan.window||!$('originalCSV').files.length)return;
 msg();put('originalStatus','Comparing both samples with this file…');
 const saved=review,w=saved.plan.window;
 load($('originalCSV'),async(text,name,ticket)=>{
  try{
   const data=await splitDated(text,w.percent,w.gap);
   if(ticket!==serial||review!==saved)return;
   compareOriginal(saved,data,reviewDates);reviewDates=data.secondDates;
   exposures.remember(data.window.firstDates,data.first);exposures.remember(data.secondDates,data.second);
   put('originalStatus','Both samples and dates match this CSV. This local comparison cannot establish when the data was first seen.');
  }catch(e){if(ticket===serial)put('originalStatus',e.message)}
 });
};
$('restart').onclick=()=>{
 resetTrial();setMode(true);render();
 state('New plan. Already viewed data can only support exploration. Reserve fresh observations for another blind test.');
};
function saveFile(kind){
 if(!plan||kind==='review'&&!review)return;
 const file={version:validationVersion,kind,plan,lockedAtUTC,columns:current.columns,criterion:criterion(current.id).label,
   direction:criterion(current.id).direction,units:criterion(current.id).unit,settingLabel:current.field,
   generatedUTC:new Date().toISOString(),scope:'Local record, unverified. Recalculate from inputs. No certification of unseen data.'};
 if(kind==='review'){
  if(plan.window&&reviewDates)file.secondDates=reviewDates;
  Object.assign(file,{second:review.second,result:review.result,decision:review.verdict,change:review.change,
    margin:review.margin,score:review.value,method:current.formula,limitations:current.risk});
  if(plan.id==='blind')file.timing={first:timing(plan.rows,plan.setting),second:timing(review.second,plan.setting)};
  if(omitIds.has(plan.id)&&!$('sensitivity').hidden)file.sensitivity=influence(plan.id,plan.rows,plan.setting,plan.target);
 }
 download('bb-'+current.id+'-'+kind+'.json',JSON.stringify(file));
}
$('savePlan').onclick=()=>saveFile('plan');$('saveReview').onclick=()=>saveFile('review');
window.onhashchange=route;route();
setMode(new URLSearchParams(location.search).get('mode')==='blind');
