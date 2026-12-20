import {methods,run,parse} from './engine.mjs';
import {$,download} from '../../assets/quant/common.mjs';
const put=(id,t)=>$(id).textContent=t;
const make=(name,t,cls)=>{const el=document.createElement(name);if(t!=null)el.textContent=t;if(cls)el.className=cls;return el};
const format=v=>v===null?'None':Math.abs(v)>0&&Math.abs(v)<.00005?v.toExponential(2):v.toLocaleString('en-US',{maximumFractionDigits:4});
const ids=Object.keys(methods),version='bb-method/1';
let current,source,report,serial=0;
ids.forEach((key,i)=>$('method').add(new Option(String(i+1).padStart(2,'0')+'  '+methods[key].name,key)));
function fail(message){
 report=null;$('save').disabled=true;$('error').hidden=false;put('error',message);
 $('stats').hidden=$('lesson').hidden=true;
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
   const item=make('div');item.append(make('dt',name),make('dd',format(v)+suffix));return item;
  }));
  const top=Math.max(...result.rows.map(r=>Math.abs(r[1])))||1;
  $('chart').replaceChildren(...result.rows.map(([name,v])=>{
   const row=make('div',null,'bar'),track=make('div',null,'track'),bar=make('span',null,'fill'+(v<0?' negative':''));
   row.setAttribute('role','listitem');track.setAttribute('aria-hidden','true');
   bar.style.width=50*Math.abs(v)/top+'%';bar.style[v<0?'right':'left']='50%';
   track.append(bar);row.append(make('span',name),track,make('span',format(v),'value'));return row;
  }));
  $('rows').replaceChildren(...result.rows.map(([name,v])=>{const row=make('tr');row.append(make('th',name),make('td',String(v)));return row;}));
 }catch(e){fail(e.message)}
}
function activate(id,rows,setting){
 const m=current=methods[id];
 source=rows?'Imported · unverified':'Illustrative';
 $('method').value=id;put('code',(ids.indexOf(id)+1)+' of '+ids.length);
 for(const [key,val] of Object.entries({name:m.name,question:m.question,setting:m.field,cols:m.columns.join('  /  '),use:m.use,limit:m.risk,formula:m.formula}))put(key,val);
 $('tune').min=m.min;$('tune').max=m.max;$('tune').value=setting??m.value;
 $('values').value=(rows||m.example).map(r=>r.join(', ')).join('\n');
 $('chart').scrollTop=0;render();
}
function route(){
 const id=location.hash.slice(1);
 if(id==='methods'){$('methods').open=true;if(!current)activate('blind');$('methods').scrollIntoView();return;}
 if(current?.id!==id)activate(Object.hasOwn(methods,id)?id:'blind');
}
$('method').onchange=()=>{const id=$('method').value;activate(id);location.hash=id};
$('reset').onclick=()=>activate(current.id);
$('values').oninput=()=>{source='Edited · unverified';render()};
$('tune').oninput=render;
$('save').onclick=()=>{if(report)download('bb-test-'+current.id+'.json',JSON.stringify({...report,generatedUTC:new Date().toISOString()}))};
$('open').onclick=()=>$('file').click();
$('file').onchange=async e=>{
 const f=e.target.files[0];e.target.value='';if(!f)return;
 const ticket=++serial;fail('Reading file locally…');
 try{
  if(f.size>1024*1024)throw Error('Use a file under 1 MiB.');
  const text=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer());
  if(ticket!==serial)return;
  const data=/\.csv$/i.test(f.name)?{version,id:current.id,rows:parse(text),setting:$('tune').valueAsNumber}:JSON.parse(text);
  if(data?.version!==version||typeof data.id!=='string')throw Error('Choose a saved test or a CSV for the current method.');
  run(data.id,data.rows,data.setting);
  activate(data.id,data.rows,data.setting);location.hash=data.id;
 }catch(err){if(ticket===serial)fail((err instanceof SyntaxError?'Invalid JSON.':err.message)+' Previous inputs retained. Edit an input to recalculate.');}
};
window.onhashchange=route;route();
