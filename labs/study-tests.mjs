import {studies, design, clean, run, record, reopen} from './experiments.mjs';
import {$, download} from '../assets/quant/common.mjs';

const study=$('lxStudy'),lever=$('lxValue'),target=$('lxTarget'),chart=$('lxChart');
const set=(id,v)=>{$('lx'+id).textContent=v};
const label=(x,unit)=>String(x).replace('-','−')+(unit && !['%','×'].includes(unit)?' ':'')+unit;
const metric=(s,x)=>label(Number(x.toFixed(3)),s.suffix);
const title=id=>id==='blue'?'BLUE / BROWN':id.toUpperCase();
let spec, result, stage='edit', pending=0;
function plot(){
  if (!result) return;
  const {rows,results,value,target}=result;
  const {min,max,unit,lever,measure,lower}=spec;
  const values=rows.flatMap(row=>row.results),hi=Math.max(target,...values),lo=Math.min(target,...values);
  const w=Math.max(200,Math.floor(chart.clientWidth)),right=w-12,left=w<350?52:66;
  const X=x=>clean(left+(x-min)/(max-min)*(right-left));
  const Y=y=>clean(17+(hi-y)/(hi-lo||1)*142);
  const texts=[hi,(lo+hi)/2,lo].map(y=>
    `<path stroke="#dae1db" d="M${left} ${Y(y)}H${right}"/><text text-anchor="end" x="${left-8}" y="${Y(y)+4}">${label(Number(y.toFixed(3)),'')}</text>`);
  const lines=results.map((v,i)=>{
    const points=rows.map(({x,results})=>X(x)+','+Y(results[i])).join(' ');
    return `<polyline points="${points}" fill="none" stroke="${i?'#275d99':'#09653f'}" ${i?'stroke-dasharray="6 4"':''} stroke-width="2.5"/>
      <circle cx="${X(value)}" cy="${Y(v)}" r="4" fill="${i?'#275d99':'#09653f'}" stroke="white" stroke-width="1.5"/>`;
  });
  const labelY=Y(target);
  chart.innerHTML=`<svg aria-hidden="true" viewBox="0 0 ${w} 192">
    ${texts.join('')}
    <path d="M${X(value)} 10 V166" stroke="#77847c"/>
    <path d="M${left} ${labelY}H${right}" stroke="#884d12" stroke-width="2" stroke-dasharray="2 3"/>
    ${lines.join('')}
    <text x="${left}" y="183">${label(min,unit)}</text>
    <text x="${right}" y="183" text-anchor="end">${label(max,unit)}</text></svg>`;
  chart.setAttribute('aria-label',measure+' by '+lever+'. At '+label(value,unit)+', '+results.map((y,i)=>
    (i?'second':'first')+' scenario '+metric(spec,y)).join(', ')+'. '+(lower?'Maximum ':'Minimum ')+metric(spec,target)+'. All values follow in the table.');
}

function render(){
  const s=spec,edit=stage==='edit',shown=stage==='review';
  study.disabled=lever.disabled=target.disabled=!edit;
  $('lxLock').hidden=shown;
  set('Lock',edit?'Lock settings':'Reveal second scenario');
  set('Reset',edit?'Reset':'New test');
  set('Hint',edit?(s.lower?'Lower is better here. Your maximum is the most you will accept.':
    s.threshold<0?'A negative minimum sets the largest loss you will accept.':'Choose the lowest result you would accept. A result exactly at the limit counts.'):
    shown?'To try a different rule, start a new test. The second scenario stays the same.':
    'Your settings are fixed for this comparison. Save a copy now or reveal the second scenario.');
  set('Save',shown?'Save review':'Save plan');
  $('lxSave').disabled=edit;
  try{
    result=run(s.id,lever.valueAsNumber,target.valueAsNumber,shown);
  } catch(error){
    result=null;
    set('Error',error.message);
    set('Live','Waiting for valid settings');
    $('lxBody').hidden=$('lxLock').disabled=true;
    return;
  }
  $('lxBody').hidden=$('lxLock').disabled=false;
  set('Error','');
  const {value,results,pass,ranges,rows}=result;
  const input=x=>label(x,s.unit),out=x=>metric(s,x);
  const rule=(s.lower?'at most ':'at least ')+out(result.target);
  const first=results[0],second=results[1];
  set('One',out(first));
  set('Two',shown?out(second):edit?'Hidden':'Ready');
  const margin=y=>clean((s.lower?-1:1)*(y-result.target));
  const explain=y=>{
    const diff=margin(y);
    const n=Math.abs(diff);
    const delta=n>0&&n<.0005?'less than 0.001':Number(n.toFixed(3));
    const units=s.suffix==='%'||s.suffix==='pp'?n===1?' percentage point':' percentage points':'';
    return diff===0?'Exactly at your limit.':(diff>0?'Clears your limit by ':'Misses your limit by ')+delta+units+'.';
  };
  set('Setup',s.setup+' '+explain(first));
  set('Check',shown?s.check+' '+explain(second):edit?'Set your rule first. The second scenario changes the assumptions.':'Reveal to compare the same setting under different conditions.');
  const outcome=shown?(pass?'Both meet your limit':margin(first)<0&&margin(second)<0?'Both miss your limit':margin(first)<0?'Only the second meets your limit':'Only the first meets your limit'):
    (pass?'First scenario meets your limit':'First scenario misses your limit');
  set('Live',outcome+' · '+rule);
  $('lxLive').classList.toggle('lx-miss',!pass);
  set('Axis',s.measure+(s.suffix?' ('+s.suffix+')':'')+' by '+s.lever.toLowerCase());
  $('lxKey').innerHTML='<span>First</span>'+(shown?'<span class="lx-second">Second</span>':'')+'<span class="lx-threshold">Limit</span>';
  const list=ranges.map(([a,b])=>a===b?input(a):input(a)+' to '+input(b)).join(' or ');
  set('Range',(list?'Your limit is met '+(shown?'in both scenarios':'in the first scenario')+' at '+list+'.':'No tested setting meets your limit '+(shown?'in both scenarios.':'in the first scenario.'))+
    ' Moving across the chart changes only '+s.lever.toLowerCase()+'.');
  set('Why',s.why);
  set('Guide','Read across from '+input(s.min)+' to '+input(s.max)+' in steps of '+input(s.step)+'. The dots mark your setting. Values '+(s.lower?'on or below':'on or above')+' the dotted limit meet the rule. Lines connect tested settings only. The scores use unrounded inputs and the display rounds to three decimals.'+(s.suffix==='pp'?' The unit pp means percentage points.':''));
  set('Formula',s.formula);
  $('lxTable').innerHTML=`<caption>Illustrative results · ${rows.length} settings</caption><thead><tr><th scope="col">${s.lever}</th><th scope="col">First</th>${shown?'<th scope="col">Second</th>':''}<th scope="col">Meets limit</th></tr></thead><tbody>`+
    rows.map(r=>`<tr${r.x===value?' class="lx-pick"':''}><th scope="row">${input(r.x)}</th>${r.results.map(y=>'<td>'+out(y)+'</td>').join('')}<td>${r.pass?'Yes':'No'}</td></tr>`).join('')+'</tbody>';
  plot();
}
function choose(id,loaded){
  pending++;
  const s=spec=design(id);
  stage=loaded?(loaded.revealed?'review':'locked'):'edit';
  study.value=id;
  set('Question',s.question);
  set('Lever',s.lever+(s.unit?' ('+(s.unit==='bp'?'basis points':s.unit)+')':''));
  set('Limit',(s.lower?'Maximum':'Minimum')+(s.suffix?' ('+s.suffix+')':''));
  set('Metric',s.measure+(s.suffix==='pp'?' in percentage points':''));
  set('Bounds',s.min+' to '+s.max+' · step '+s.step);
  $('lxStudyLink').textContent='View '+title(id)+' ↓';
  Object.assign(lever,{min:s.min,max:s.max,step:s.step,value:loaded?.result.value??s.initial});
  target.value=loaded?.result.target??s.threshold;
  $('lxStudyLink').href='#'+id+'-explorer';
  $('lxEvidence').href=$(id+'-explorer').querySelector('a[href*="#research-'+id+'"]').href;
  $('lxDetails').open=false;
  set('Status',loaded?'Recalculated locally from the saved settings.':'');
  render();
}
for(const s of studies){
  const panel=$(s.id+'-explorer');
  const name=title(s.id);
  study.add(new Option(name+' · '+s.lever,s.id));
  const link=document.createElement('a');
  link.className='btn lx-open';
  link.href='#study-tests';
  link.textContent='Test '+name+' ↑';
  link.addEventListener('click',e=>{
    if(stage!=='edit'&&s.id!==spec.id){
      e.preventDefault();
      $('study-tests').scrollIntoView();
      $('lxReset').focus({preventScroll:true});
      set('Status','Start a new test to leave '+title(spec.id)+' and select another study.');
      return;
    }
    if(s.id!==spec.id) choose(s.id);
    (stage==='edit'?lever:$('lxReset')).focus({preventScroll:true});
  });
  panel.querySelector('.buttons').append(link);
}
study.addEventListener('change',()=>choose(study.value));
for(const el of [lever,target]) el.addEventListener('input',render);
$('lxReset').onclick=()=>{choose(spec.id);study.focus({preventScroll:true})};
$('lxLock').onclick=()=>{
  if(!result||stage==='review')return;
  stage=stage==='edit'?'locked':'review';
  set('Status','');
  render();
  if(stage==='review') $('lxLive').focus({preventScroll:false});
};
$('lxLive').tabIndex=-1;
$('lxSave').onclick=()=>{
  if(!result||stage==='edit')return;
  const doc=record(result,stage==='review');
  download('labs-'+spec.id+'-'+doc.type+'.json',JSON.stringify(doc,null,2));
  set('Status',stage==='review'?'Saved settings, both scenarios and every tested value.':'Saved settings and the first scenario only.');
};
$('lxLoad').onclick=()=>$('lxFile').click();
$('lxFile').onchange=async e=>{
  const file=e.target.files[0];e.target.value='';
  if(!file)return;
  const token=++pending;
  try{
    if(file.size>100000)throw Error();
    const loaded=reopen(JSON.parse(await file.text()));
    if(token===pending)choose(loaded.result.id,loaded);
  }catch{
    if(token===pending)set('Status','Could not open this file. Choose an unchanged Labs JSON plan or review under 100 KB. Your test is unchanged.');
  }
};
$('study-tests').hidden=$('lxJump').hidden=false;
choose('base');
new ResizeObserver(plot).observe(chart);
