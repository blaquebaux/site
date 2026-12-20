// Local policy exercise, not an identity system. No client files, network
// calls, credentials or persistent storage. State belongs to one page session.
export function controlDesk(){
 const people={analyst:{tenant:'Elm',role:'Research'},outside:{tenant:'Bay',role:'Research'},reviewer:{tenant:'Elm',role:'Risk'},operator:{tenant:'Elm',role:'Operations'}};
 const fixed=Object.freeze({tenant:'Elm',clock:'2025-03-03T16:00Z',rightsEnd:60,quota:3,stale:15,rto:30,rpo:10,retention:120});
 let minutes=0,used=0,revoked=false,delegate=false,review=null,backup=null,incident=null,notice=null,release=2,deleted=false,cutoff=0;
 const events=[];
 function request(user,action,source){
  const actor=people[user];
  function record(ok,reason){
   const row=Object.freeze({seq:events.length+1,minute:minutes,user,action,ok,reason});
   events.push(row);return row;
  }
  const deny=reason=>record(false,reason),allow=reason=>record(true,reason);
  if(!Object.hasOwn(people,user)||actor.tenant!==fixed.tenant)return deny('Wrong workspace. No Elm data was returned.');
  if(user==='analyst'&&revoked)return deny('Research access was revoked. A previous approval cannot restore it.');
  const risk=actor.role==='Risk',ops=actor.role==='Operations';
  if(action==='advance'){
   minutes+=10;
   if(minutes>=fixed.retention&&!deleted){deleted=true;backup=review=null;delegate=false;return allow('Retention expired. Review and backup cleared. The event log contains decisions only.');}
   return allow('The exercise clock moved forward ten minutes. Recheck rights and source age.');
  }
  if(action==='revoke'){
   if(!risk)return deny('Only the independent risk reviewer can revoke access.');
   revoked=true;delegate=false;return allow('Analyst access and the affiliate exception were revoked.');
  }
  if(action==='delete'){
   if(!ops)return deny('Only operations can erase the rehearsal records.');
   review=backup=null;deleted=true;delegate=false;return allow('Review and backup erased. This exercise cannot restore deleted records.');
  }
  if(deleted)return deny('The review was deleted. No content remains to restore.');
  if(action==='training')return deny('Training is prohibited. A review exception never grants model training rights.');
  if(action==='portfolio')return deny('Portfolio use is prohibited. Affiliated investment decisions are outside this license.');
  if(action==='incident'){
   if(!ops)return deny('Operations owns the incident drill.');
   if(incident!==null)return deny('An incident is already open. Its original clock is preserved.');
   incident=minutes;review=null;delegate=false;notice='Draft';
   return allow('Service paused. Operations drafted an internal status update. Risk must approve it before the exercise can record a notice.');
  }
  if(action==='approveNotice'){
   if(!risk||incident===null||notice!=='Draft')return deny('Only risk may clear an open incident draft.');
   notice='Approved';return allow('Risk cleared the status update for the affected workspace only.');
  }
  if(action==='recordNotice'){
   if(!ops||incident===null||notice!=='Approved')return deny('An operator and an approved, unused incident notice are required.');
   notice='Recorded';return allow('Simulated Elm notice recorded. Research access is paused while operations checks the backup. No message was sent.');
  }
  if(action==='rollback'){
   if(!ops)return deny('Only operations can roll back a release.');
   release=1;review=backup=null;delegate=false;
   return allow('Rolled back to release 1. Prior approvals and incompatible backups were invalidated. A new review is required.');
  }
  if(minutes>=fixed.rightsEnd)return deny('Data rights expired. No further research access or recovery is allowed.');
  if(action==='restore'){
   if(!ops||incident===null||!backup)return deny('An operator, an open incident and an eligible backup are required.');
   const downtime=minutes-incident,lost=incident-backup.minute;
   if(backup.release!==release||lost>fixed.rpo||downtime>fixed.rto)return deny('Recovery target missed or release changed. Escalate without reopening the review.');
   review=backup.review;incident=null;notice=null;
   return allow('Restored the reviewed snapshot. Downtime '+downtime+' min. Backup age at failure '+lost+' min. Affiliate access stays closed.');
  }
  if(incident!==null)return deny('Service paused. Resolve the incident before accessing research.');
  if(action==='refresh'){
   if(!ops)return deny('Only operations can refresh the simulated source.');
   cutoff=minutes;delegate=false;return allow('New fictional feed check recorded. No prices or permissions changed.');
  }
  if(!source||typeof source!=='string')return deny('Select a valid institutional illustration. Daily files are excluded.');
  if(minutes-cutoff>fixed.stale)return deny('Source older than 15 minutes. Operations must check freshness before use.');
  if(action==='submit'){
   if(user!=='analyst')return deny('The originating analyst must submit the study.');
   if(review?.source===source)return deny('This exact version is already recorded. Duplicate submission suppressed.');
   review=Object.freeze({source,author:user,approved:false,release});delegate=false;
   return allow('Review frozen. An independent risk reviewer must compare it with the open calculation.');
  }
  if(!review||review.source!==source)return deny('No matching frozen review. Changed assumptions require a new submission.');
  if(action==='approve'){
   if(!risk||user===review.author)return deny('The author cannot approve their own work. Select the independent reviewer.');
   review=Object.freeze({...review,approved:true});return allow('Approved for internal review only. Portfolio use and model training stay blocked.');
  }
  if(!review.approved)return deny('Review pending. Approval is required before downstream use.');
  if(action==='backup'){
   if(!ops)return deny('Only operations may create a recovery copy.');
   backup=Object.freeze({review,minute:minutes,release});return allow('An in-memory backup now holds the reviewed version. It disappears when this page closes.');
  }
  if(action==='exception'){
   if(!risk)return deny('Only the risk reviewer can grant the limited exception.');
   if(revoked)return deny('A revoked analyst cannot receive an exception.');
   delegate=true;return allow('One redacted affiliate review was authorized for this exact version. No portfolio or training use.');
  }
  if(action==='affiliate'){
   if(user!=='analyst')return deny('Only the originating analyst may use a redacted exception.');
   if(!delegate)return deny('Information barrier closed. Only an independent, one-use exception can release a redacted status.');
   delegate=false;return allow('Redacted status delivered inside the simulation. The one-use exception has closed. No study data was shared.');
  }
  if(action==='read'){
   if(user!=='analyst')return deny('The analyst role is required for this research request.');
   if(used>=fixed.quota)return deny('Session quota exhausted. Repeated reads cannot exceed three.');
   used++;return allow('Internal read allowed. '+(fixed.quota-used)+' simulated reads remain. No network call was made.');
  }
  return deny('Unknown action. Access denied.');
 }
 return {request,matches:source=>!!review&&review.source===source,state:()=>({minutes,used,revoked,delegate,approved:!!review?.approved,pending:!!review&&!review.approved,
  hasBackup:!!backup,incident,notice,release,deleted,age:minutes-cutoff,events:[...events],fixed})};
}
export function mountControls(getSource){
 let desk=controlDesk();
 const el=id=>document.getElementById(id);
 const names={submit:'Freeze review',approve:'Approve',read:'Read study',exception:'Grant exception',affiliate:'Affiliate review',portfolio:'Use in portfolio',training:'Train model',backup:'Back up',incident:'Simulate outage',approveNotice:'Approve status update',recordNotice:'Log simulated notice',restore:'Restore',advance:'Advance 10 min',refresh:'Check source',rollback:'Roll back',revoke:'Revoke access',delete:'Delete records'};
 for(const [k,v] of Object.entries(names))el('deskAction').add(new Option(v,k));
 function render(){
  const s=desk.state(),last=s.events.at(-1);
  el('deskTime').textContent='T + '+s.minutes+' min · Source age '+s.age+' min · Release '+s.release+' · '+s.used+' of 3 reads';
  el('deskState').textContent=s.deleted?'Records deleted':s.incident!==null?'Incident open · '+s.notice:s.minutes>=s.fixed.rightsEnd?'Data rights expired':s.revoked?'Analyst access revoked':(s.pending||s.approved)&&!desk.matches(getSource())?'Inputs changed · new review required':s.age>s.fixed.stale?'Source check required':s.approved?'Reviewed snapshot':s.pending?'Awaiting review':'No frozen study';
  const changed=(s.pending||s.approved)&&!desk.matches(getSource());
  el('deskDecision').textContent=changed&&last?.ok?'The last decision applies to a different set of inputs. Freeze this version for review.':last?(last.ok?'Allowed. ':'Blocked. ')+last.reason:'Choose an actor and action, then run a local check. No actions have been recorded.';
  el('deskDecision').dataset.status=!last||changed&&last.ok?'idle':last.ok?'allow':'deny';
  el('deskLog').replaceChildren(...s.events.slice().reverse().map(row=>{
   const tr=document.createElement('tr');
   for(const v of [row.seq,'+'+row.minute+'m',row.user,names[row.action],row.ok?'Allowed':'Blocked',row.reason]){
    const td=document.createElement('td');td.textContent=v;tr.append(td);
   }
   return tr;
  }));
 }
 el('deskRun').onclick=()=>{desk.request(el('deskActor').value,el('deskAction').value,getSource());render();};
 el('deskClear').onclick=()=>{desk=controlDesk();render();};
 const drills={
  review:[['analyst','submit'],['analyst','approve'],['reviewer','approve'],['outside','read'],['analyst','read']],
  barrier:[['analyst','submit'],['reviewer','approve'],['analyst','portfolio'],['analyst','training'],['reviewer','exception'],['analyst','affiliate'],['analyst','affiliate']],
  restore:[['analyst','submit'],['reviewer','approve'],['operator','backup'],['operator','advance'],['operator','incident'],['operator','recordNotice'],['reviewer','approveNotice'],['operator','recordNotice'],['operator','advance'],['operator','restore'],['analyst','read'],['operator','refresh'],['analyst','read']]
 };
 for(const key of Object.keys(drills))el('drill-'+key).onclick=()=>{
  desk=controlDesk();for(const pair of drills[key])desk.request(...pair,getSource());render();
 };
 render();
 return render;
}
