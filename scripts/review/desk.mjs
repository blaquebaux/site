const $=id=>document.getElementById(id);
// Static copies cannot collect a role file. Require the loopback service
// handshake before exposing or enabling any sign-in controls.
let ready=false;
if(location.protocol==='http:'&&location.hostname==='127.0.0.1'&&location.pathname==='/'){
 try{
  const res=await fetch('/api/local-desk',{redirect:'error',cache:'no-store',credentials:'omit'});
  ready=res.ok&&(await res.json()).service==='bb-local-desk/1';
 }catch{}
}
if(ready){
 $('login').hidden=$('key').disabled=$('signIn').disabled=false;
 $('feedback').textContent='The analyst submits. Risk checks the calculation. Operations manages recovery.';
}
let roleKey='',tenant='',view,requesting=false,downloadURL,session=0,expiry;
function node(tag,text){const el=document.createElement(tag);el.textContent=text;return el;}
const clock=n=>new Date(n).toISOString().slice(11,19);
const numeric=v=>typeof v==='number'?v.toLocaleString('en-US',{maximumFractionDigits:5}):v??'N/A';
function feedback(message,bad=false){
 $('feedback').textContent=message;$('feedback').classList.toggle('bad',bad);
}
function clearReport(){
 if(downloadURL)URL.revokeObjectURL(downloadURL);
 $('report').replaceChildren();$('download').replaceChildren();
}
function leave(){
 clearTimeout(expiry);session++;roleKey='';tenant='';view=undefined;clearReport();
 $('desk').hidden=$('logout').hidden=true;$('login').hidden=false;
 for(const key of ['fields','events','steps','metrics','study','version'])$(key).replaceChildren();
 for(const key of ['key','file','confirm'])$(key).value='';
 for(const key of ['identity','state','reportTitle','clock','lesson','task'])$(key).textContent='';
 feedback('Workspace closed. Open a role file to continue.');
}
function grid(parent,labels,rows){
 const box=node('div','');box.className='scroll';box.tabIndex=0;
 const table=node('table',''),head=table.createTHead().insertRow();
 for(const l of labels)head.append(node('th',l));
 const body=table.createTBody();
 for(const r of rows){const line=body.insertRow();for(const v of r)line.append(node('td',numeric(v)));}
 box.append(table);parent.append(box);
}
const fieldLabel=f=>f.unit?f.label+' ('+({bp:'basis points',pts:'price points','$':'USD'}[f.unit]||f.unit)+')':f.label;
function describe(s){
 const box=$('report');$('reportTitle').textContent=s.name;
 box.append(node('h3','Independent arithmetic matched'),node('p',s.note),node('h3','Risk to review'),node('p',s.risk),node('p',s.basis));
 const pairs=s.app==='BLOCK'?[s.fields.x,s.fields.y,...s.fields.terms].map((field,i)=>[field,[s.inputs.x,s.inputs.y,...s.inputs.terms][i]]):
  Object.entries(s.inputs).map(([k,v])=>[s.fields[k],v]);
 grid(box,['Assumption','Setting'],pairs.map(([field,v])=>[fieldLabel(field),field.choices?.[v]??v]));
 if(s.app==='BLOCK'){
  grid(box,['Cash flow','USD'],[...Object.entries(s.result.parts),['Net result',s.result.value]]);
  box.append(node('p','Add the signed amounts to get the net result. A negative number reduces the total. The total uses unrounded values.'));
 }
 else{grid(box,['Metric','Result'],s.labels.map((l,i)=>[l,s.result.stats[i]]));grid(box,s.columns,s.result.table);}
}
function button(action,label,withID=false,primary=false){
 const b=node('button',label);b.id='do-'+action;
 if(primary)b.className='gold';
 b.onclick=()=>send(action,withID?{id:view.active.id}:{});
 $('steps').append(b);
}
function render(response){
 clearTimeout(expiry);
 const old=view;view=response.view;
 if(view.rightsEnd>view.now){
  expiry=setTimeout(()=>{leave();feedback('The current session reached its illustrative data deadline.',true);},view.rightsEnd-view.now);
 }
 const v=view,r=v.role,act=v.active,signed=!!act?.approved;
 const blocked=v.deleted||v.expired||v.incident!==null||v.age>v.policy?.fresh;
 $('desk').hidden=$('logout').hidden=false;$('login').hidden=true;
 $('identity').textContent=v.tenant+' / '+r[0].toUpperCase()+r.slice(1);
 $('compose').hidden=r!=='analyst'||!v.catalogue;
 $('deletion').hidden=r!=='operations'||v.deleted;
 $('archive').hidden=!v.versions?.length;
 $('version').replaceChildren(...(v.versions||[]).map(item=>new Option('Version '+item.sequence,item.id)));
 $('eraseLabel').textContent='Type ERASE '+v.tenant+' to confirm';
 $('history').hidden=r==='affiliate';$('about').hidden=r==='affiliate';
 $('clock').textContent=r==='affiliate'?'One-use status only. Study names, values and records are withheld.':
  'UTC '+clock(v.now)+' · Rights end '+clock(v.rightsEnd)+' · Records expire '+clock(v.deleteAt)+' · Model '+v.model.slice(0,12);
 $('metrics').replaceChildren();$('steps').replaceChildren();$('events').replaceChildren();clearReport();
 function metric(label,value){const el=node('div',label);el.append(node('span',value));$('metrics').append(el);}
 $('metrics').hidden=r==='affiliate';
 if(r!=='affiliate'){
  metric('Current version',act?'No. '+act.version:'None');metric('Approval',signed?'Signed':act?'Pending':'No review');
  metric('Source age',Math.floor(v.age)+' min');metric('Approved downloads',v.reads+' of '+v.policy.quota);
 }
 $('reportTitle').textContent=act?.name||'No review selected';
 $('state').textContent=r==='affiliate'?'A permitted status response appears above. This role cannot see study data.':
   [v.deleted?'Records erased':v.expired?'Rights expired':v.incident!==null?'Outage in progress':v.age>v.policy.fresh?'Source check overdue':signed?'Approved for internal review':act?'Awaiting risk review':'Awaiting analyst submission',
    v.backupAt?'Backup at '+clock(v.backupAt)+' UTC':'No current backup',v.revoked?'Analyst access revoked':'',v.exception?'Status request '+v.exception.state.toLowerCase()+' until '+clock(v.exception.until)+' UTC':'',v.notice?'Notice '+v.notice.toLowerCase():''].filter(Boolean).join(' · ');
 const tasks={
  analyst:['Prepare a review','Change the assumptions or load an eligible export. The desk freezes a new version after Python reproduces the calculation. Downloading an approved receipt uses one of three reads.'],
  risk:['Review the evidence','Check the units, risks and assumptions before signing. A matching calculation cannot tell you whether a contract or market assumption is appropriate.'],
  operations:['Protect the approved copy','Back up the current version before an outage. Restore within 30 minutes from a copy no more than ten minutes old at failure. Escalate if either target is missed.'],
  affiliate:['Check a redacted status','The analyst must request a status check and risk must authorize it. One check consumes it. A status check never releases a position or permits training.']
 };
 $('task').textContent=tasks[r][0];$('lesson').textContent=tasks[r][1];
 if(v.notice==='Delivered')$('lesson').textContent='Workspace notice. Research is paused while operations restores the signed copy. Check status here for recovery.';
 if(r!=='affiliate'&&blocked)$('lesson').textContent+=v.deleted?' These reviews have been erased.':v.expired?' This exercise has reached the end of its data rights.':v.incident!==null?' The research record is unavailable until recovery.':' An operations source check is required.';
 if(r==='analyst'){
  if(v.catalogue&&!old?.catalogue){
   $('study').replaceChildren(...v.catalogue.map(c=>new Option(c.app+' · '+c.name,c.id)));
   $('study').value='settlement';setFields();
  }
  if(signed&&!blocked){button('read','Download signed receipt',true,true);button('request','Request redacted status',true);}
  $('submit').disabled=!!act&&!signed;
 }
 if(r==='risk'){
  if(v.draft){describe(v.draft);button('approve','Sign this version',true,true);button('reject','Reject version',true);}
  if(signed&&!blocked)button('inspect','Recheck signed calculation',true);
  if(v.exception?.state==='Pending'){button('grant','Grant one status check',true);button('decline','Decline request',true);}
  if(v.exception)button('withdraw','Withdraw permission');
  if(v.notice==='Draft')button('notice','Clear outage notice');
  if(!v.deleted)button(v.revoked?'reinstate':'revoke',v.revoked?'Reinstate analyst':'Revoke analyst access');
 }
 if(r==='affiliate'){button('status','Check status once',false,true);button('portfolio','Test portfolio denial');button('training','Test training denial');}
 if(r==='operations'&&!v.deleted){
  if(v.incident!==null){
   if(v.notice==='Cleared')button('deliver','Post internal notice');
   button('restore','Verify and restore',false,true);
  }else{
   button('refresh','Recheck source');
   if(signed){button('backup','Make signed backup',true,true);if(v.backupAt)button('incident','Run outage drill');if(v.previous)button('rollback','Restore previous review',true);}
  }
 }
 if(response.inspection)describe(response.inspection);
 if(response.historical){
  $('state').textContent='Historical evidence · Version '+response.historical.sequence+' · Signed '+new Date(response.historical.approved).toISOString();
  describe(response.historical.study);
  $('reportTitle').textContent='Historical · '+response.historical.study.name;
  // Keep approval and exception controls out of the historical view.
  $('steps').replaceChildren();$('task').textContent='Inspecting a prior decision';
  $('lesson').textContent='Check status to return to the current review before making any decision.';
 }
 if(response.receipt){
  describe(response.receipt.record.study);
  downloadURL=URL.createObjectURL(new Blob([JSON.stringify(response.receipt,null,2)],{type:'application/json'}));
  const a=node('a','Save this verified receipt again');a.href=downloadURL;a.download='bb-review-'+response.receipt.record.id+'.json';
  $('download').append(a);a.click();
 }
 for(const e of v.events){
  const row=node('tr','');
  for(const txt of [clock(e.at),e.actor,e.action,e.ok?'Allowed':'Blocked',e.reason])row.append(node('td',txt));
  $('events').append(row);
 }
}
async function send(action,payload={}){
 if(requesting||!roleKey)return;
 requesting=true;const ticket=session;
 try{
  const res=await fetch('/api/review',{method:'POST',credentials:'omit',headers:{'Content-Type':'application/json',Authorization:'Bearer '+roleKey},body:JSON.stringify({action,tenant,...payload})});
  const data=await res.json();
  if(session!==ticket)return;
  if(!res.ok){
   if(res.status===401||action==='overview')leave();
   else if(view){clearReport();$('steps').replaceChildren();$('reportTitle').textContent='Check workspace status';$('state').textContent='The last request was blocked.';}
   feedback(data.error+(view?' Check status to refresh available actions.':''),true);
   return;
  }
  render(data);feedback(data.reason);
 }catch{if(session===ticket){leave();feedback('The local service did not respond. Reopen it before continuing.',true);}}
 finally{requesting=false;}
}
function setFields(loaded){
 const entry=view.catalogue.find(c=>c.id===$('study').value);
 const values=loaded||entry.inputs;
 $('fields').replaceChildren();
 const add=(field,value,id)=>{
  const l=node('label',fieldLabel(field)),el=node(field.choices?'select':'input','');
  if(field.choices)field.choices.forEach((text,i)=>el.add(new Option(text,i)));
  else{el.type='number';el.min=field.min;el.max=field.max;el.step=field.step||(field.integer?1:'any');}
  el.value=value;el.id='setting-'+id;l.append(el);$('fields').append(l);
 };
 if(entry.app==='Replay')for(const [k,f] of Object.entries(entry.fields))add(f,values[k],k);
 else{
  add(entry.fields.x,values.x,'x');add(entry.fields.y,values.y,'y');
  entry.fields.terms.forEach((f,i)=>add(f,values.terms[i],i));
 }
}
$('study').onchange=()=>setFields();
$('submit').onclick=()=>{
 const entry=view.catalogue.find(c=>c.id===$('study').value);
 const val=k=>{const el=$('setting-'+k);if(!el.value||!el.checkValidity())throw Error();return Number(el.value);};
 try{
  const inputs=entry.app==='Replay'?Object.fromEntries(Object.keys(entry.inputs).map(k=>[k,val(k)])):
   {x:val('x'),y:val('y'),terms:entry.inputs.terms.map((_,i)=>val(i))};
  send('submit',{study:{id:entry.id,inputs}});
 }catch{feedback('Check each highlighted value and its allowed range.',true);}
};
$('file').onchange=async()=>{
 const ticket=session,f=$('file').files[0];$('file').value='';if(!f)return;
 try{
  if(f.size>256*1024)throw Error();
  const d=JSON.parse(await f.text());if(ticket!==session)return;const c=view.catalogue.find(e=>e.id===d.id);
  if(!c||d.rows||d.transfer||d.version!==(c.app==='Replay'?'bb-replay/1':'bb-block/research-1'))throw Error();
  if(c.app==='Replay'&&(d.dataset!=='institutional/1'||JSON.stringify(d.fixture)!==JSON.stringify(c.fixture)||d.review!==JSON.stringify([d.id,d.dataset,d.inputs])))throw Error();
  if(Object.keys(d.inputs).sort().join(',')!==Object.keys(c.inputs).sort().join(',')||c.app==='BLOCK'&&d.inputs.terms?.length!==c.inputs.terms.length)throw Error();
  const pairs=c.app==='Replay'?Object.entries(c.fields).map(([k,s])=>[d.inputs[k],s]):
    [[d.inputs.x,c.fields.x],[d.inputs.y,c.fields.y],...c.fields.terms.map((s,i)=>[d.inputs.terms[i],s])];
  for(const [v,s] of pairs){
   if(!Number.isFinite(v)||v<s.min||v>s.max||s.integer&&!Number.isInteger(v))throw Error();
   if(s.step&&Math.abs(Math.round((v-s.min)/s.step)-(v-s.min)/s.step)>1e-7)throw Error();
  }
  $('study').value=c.id;setFields(d.inputs);feedback('Loaded numerical settings only. Review them before submitting.');
 }catch{feedback('Select a compatible Phase III illustration. Histories and transfers are excluded. The prior settings have not changed.',true);}
};
$('signIn').onclick=async()=>{
 if(!ready)return;
 const f=$('key').files[0];$('key').value='';
 if(!f||f.size>128){feedback('Choose a local role file.',true);return;}
 tenant=$('tenant').value;roleKey=(await f.text()).trim();
 if(!/^[A-Za-z0-9_-]{43}$/.test(roleKey)){roleKey='';feedback('The selected file is not a workspace credential.',true);return;}
 await send('overview');
};
$('logout').onclick=leave;
$('reload').onclick=()=>send('overview');
$('reproduce').onclick=()=>send('historical',{id:$('version').value});
$('erase').onclick=()=>send('erase',{confirm:$('confirm').value});
window.addEventListener('pagehide',leave);
