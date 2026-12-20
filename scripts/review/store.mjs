// Local review service. The server owns the identity, clock and policy.
// No identity, approval, time advance or client result is accepted in a study.
import {DatabaseSync} from 'node:sqlite';
import {mkdirSync,writeFileSync,readFileSync,statSync,realpathSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {createHash,generateKeyPairSync,randomBytes,randomUUID,sign,verify} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {catalogue,calculate,verifyRecord,model} from './calculate.mjs';

const minute=60000,root=fileURLToPath(new URL('../../',import.meta.url));
const hash=s=>createHash('sha256').update(s).digest('hex');
const token=()=>randomBytes(32).toString('base64url');
const tenants=['Elm','Bay'];
const roles=['analyst','risk','operations','affiliate'];
const verbRoles={
 submit:'analyst',approve:'risk',reject:'risk',read:'analyst',request:'analyst',grant:'risk',withdraw:'risk',status:'affiliate',
 backup:'operations',incident:'operations',notice:'risk',deliver:'operations',restore:'operations',refresh:'operations',
 rollback:'operations',erase:'operations',revoke:'risk',reinstate:'risk',decline:'risk',historical:'risk'
};
const actions=new Set([...Object.keys(verbRoles),'overview','inspect','portfolio','training']);
const locked=new Set(['read','approve','reject','backup','grant','request','submit','status','historical']);
const defaults=Object.freeze({quota:3,fresh:15,exception:10,rights:60,retain:120,rto:30,rpo:10});
export class Refusal extends Error{
 constructor(message,status=403){super(message);this.status=status;}
}
function insist(ok,message,status){if(!ok)throw new Refusal(message,status);}
function checkNumerics(study){
 const r=spawnSync('python3',['-B',fileURLToPath(new URL('./crosscheck.py',import.meta.url))],{
   input:JSON.stringify(study)+'\n',encoding:'utf8',timeout:6000,maxBuffer:65536});
 insist(r.status===0&&r.stdout.trim()==='matched','Python could not independently reproduce this calculation. Review is blocked.',409);
}
function initial(now){
 return {id:null,seq:0,issued:now,observed:now,used:0,incident:null,revoked:false,exception:null,
  current:null,prior:null,deleted:false,notice:null,expired:false,backupAt:null};
}
const clean=s=>JSON.parse(JSON.stringify(s));
const brief=p=>p?{id:p.record.id,name:p.record.study.name,version:p.record.sequence,approved:p.record.approved}:null;
export function openStore(directory,{clock=Date.now,check=checkNumerics}={}){
 const path=resolve(directory);
 mkdirSync(path,{recursive:true,mode:0o700});
 const real=realpathSync(path),info=statSync(path);
 if(real===realpathSync(root)||real.startsWith(realpathSync(root)+'/')||(info.mode&0o077)||info.uid!==process.getuid())
  throw Error('Choose a private, owner-only directory outside the application tree.');
 const file=name=>join(real,name);
 const db=new DatabaseSync(file('review.sqlite'));
 db.exec(`PRAGMA secure_delete=ON; PRAGMA busy_timeout=4000;
 CREATE TABLE IF NOT EXISTS actors(digest TEXT PRIMARY KEY,tenant TEXT,role TEXT, UNIQUE(tenant,role));
 CREATE TABLE IF NOT EXISTS desks(tenant TEXT PRIMARY KEY, payload TEXT NOT NULL, signature TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS archive(tenant TEXT, id TEXT, sequence INTEGER, packet TEXT NOT NULL, PRIMARY KEY(tenant,id), UNIQUE(tenant,sequence));
 CREATE TRIGGER IF NOT EXISTS fixed_version BEFORE UPDATE ON archive BEGIN SELECT RAISE(ABORT,'immutable version'); END;
 CREATE TABLE IF NOT EXISTS log(seq INTEGER PRIMARY KEY,tenant TEXT,actor TEXT,action TEXT,at INTEGER,ok INTEGER,reason TEXT);
 CREATE TRIGGER IF NOT EXISTS no_update BEFORE UPDATE ON log BEGIN SELECT RAISE(ABORT,'append only'); END;
 CREATE TRIGGER IF NOT EXISTS no_delete BEFORE DELETE ON log BEGIN SELECT RAISE(ABORT,'append only'); END;`);
 // A second database keeps recoverable, signed copies in a separate file.
 db.prepare('ATTACH DATABASE ? AS vault').run(file('backup.sqlite'));
 db.exec('PRAGMA vault.secure_delete=ON; CREATE TABLE IF NOT EXISTS vault.copies(tenant TEXT PRIMARY KEY, payload TEXT, signature TEXT);');
 const fresh=!db.prepare('SELECT count(*) AS n FROM actors').get().n;
 const put=(name,value)=>writeFileSync(file(name),value,{flag:'wx',mode:0o600});
 if(fresh){
  const {publicKey,privateKey}=generateKeyPairSync('ed25519');
  put('review.key',privateKey.export({format:'pem',type:'pkcs8'}));
  put('review.pub',publicKey.export({format:'pem',type:'spki'}));
 }
 const privateKey=readFileSync(file('review.key')),publicKey=readFileSync(file('review.pub'),'utf8');
 const seal=s=>sign(null,Buffer.from(s),privateKey).toString('base64');
 const valid=(s,sig)=>verify(null,Buffer.from(s),publicKey,Buffer.from(sig,'base64'));
 if(!valid('ownership',seal('ownership')))throw Error('Workspace signing keys do not match.');
 function save(tenant,state){
  const payload=JSON.stringify(state);
  db.prepare('INSERT OR REPLACE INTO desks VALUES(?,?,?)').run(tenant,payload,seal(tenant+payload));
 }
 function load(tenant){
  const {payload,signature}=db.prepare('SELECT payload,signature FROM desks WHERE tenant=?').get(tenant);
  insist(valid(tenant+payload,signature),'Stored review failed its integrity check. Escalate to operations.',409);
  return JSON.parse(payload);
 }
 if(fresh){
  db.exec('BEGIN IMMEDIATE');
  try{
   for(const tenant of tenants){
    save(tenant,initial(clock()));
    for(const role of roles){
     const key=token();
     put(tenant+'-'+role+'.txt',key+'\n');
     db.prepare('INSERT INTO actors VALUES(?,?,?)').run(hash(key),tenant,role);
    }
   }
   db.exec('COMMIT');
  }catch(err){db.exec('ROLLBACK');throw err;}
 }
 const policy=defaults;
 const log=(tenant,role,action,at,ok,reason)=>db.prepare('INSERT INTO log(tenant,actor,action,at,ok,reason) VALUES(?,?,?,?,?,?)').run(tenant,role,action,at,+ok,reason);
 function discard(tenant,s){
  db.prepare('DELETE FROM vault.copies WHERE tenant=?').run(tenant);
  s.backupAt=null;
 }
 function wipe(tenant,s){
  discard(tenant,s);
  db.prepare('DELETE FROM archive WHERE tenant=?').run(tenant);
  s.current=s.prior=s.exception=s.incident=s.notice=s.id=null;s.deleted=true;
 }
 function expire(tenant,s,now){
  if(s.deleted)return;
  if(now>=s.issued+policy.retain*minute){
   wipe(tenant,s);log(tenant,'system','retention',now,true,'Review versions and backup removed. Decision metadata remains.');
  }else if(s.exception&&now>=s.exception.until)s.exception=null;
  if(!s.expired&&now>=s.issued+policy.rights*minute){s.expired=true;s.exception=null;}
 }
 function verifyPacket(packet,tenant){
  try{
   const rec=verifyRecord(packet,publicKey);
   insist(rec.tenant===tenant,'Wrong review workspace.');
   check(rec.study);
   return rec;
  }catch{throw new Refusal('Review failed signature, ownership or independent recalculation. Access stays closed.',409);}
 }
 function view(tenant,role,s,now){
  const age=(now-s.observed)/minute;
  const basic={tenant,role,now,policy,model,deleted:s.deleted,expired:s.expired,revoked:s.revoked,
   reads:s.used,age,rightsEnd:s.issued+policy.rights*minute,deleteAt:s.issued+policy.retain*minute,
   incident:s.incident,notice:s.notice,events:[]};
  if(role==='affiliate')return {tenant,role,now,notice:s.notice==='Delivered'?'Delivered':null,events:[]};
  basic.events=db.prepare('SELECT seq,actor,action,at,ok,reason FROM log WHERE tenant=? ORDER BY seq DESC LIMIT 100').all(tenant);
  basic.active=brief(s.current);basic.previous=brief(s.prior);basic.backupAt=s.backupAt;
  basic.exception=s.exception;
  if(!s.deleted&&!s.expired&&s.incident===null&&age>=0&&age<=policy.fresh){
   if(role==='analyst')basic.catalogue=catalogue;
   if(role==='risk')basic.versions=db.prepare('SELECT id,sequence FROM archive WHERE tenant=? ORDER BY sequence DESC').all(tenant);
   if(role==='risk'&&s.current&&!s.current.record.approved)basic.draft=s.current.record.study;
  }
  return basic;
 }
 function actionFor(tenant,role,s,now,act,args){
  const allow=(reason,extra={})=>({reason,...extra});
  insist(!s.revoked||role!=='analyst','Analyst credential revoked.',401);
  if(act==='overview')return allow(role==='risk'&&s.current&&!s.current.record.approved&&!s.expired&&now-s.observed<=policy.fresh*minute?'Pending review opened for risk.':'Workspace status loaded.');
  if(act==='inspect'){
   insist(role==='risk'&&!s.expired&&!s.incident&&!s.deleted&&now-s.observed<=policy.fresh*minute,'Fresh rights and a risk reviewer are required.');
   insist(s.current&&args.id===s.id&&s.current.record.approved,'Select a signed review first.',409);
   verifyPacket(s.current,tenant);
   return allow('Review signature and Python comparison passed.',{inspection:s.current.record.study});
  }
  if(act==='training'||act==='portfolio')throw new Refusal('Affiliate investment use and model training are prohibited. An exception covers status only.');
  insist(verbRoles[act]===role,'This role cannot perform that action.');
  if(act==='erase'){
   insist(!s.deleted&&args.confirm==='ERASE '+tenant,'Type ERASE followed by this workspace name.',400);
   wipe(tenant,s);return allow('Current and prior reviews and the backup were erased. The decision log remains.');
  }
  insist(!s.deleted,'This workspace reached the end of retention or was erased.',410);
  if(act==='revoke'||act==='reinstate'){
   s.revoked=act==='revoke';s.exception=null;
   return allow(s.revoked?'Analyst access revoked. All sharing requests closed.':'Analyst access reinstated. No sharing permission was restored.');
  }
  if(act==='withdraw'){s.exception=null;return allow('Sharing request and any unused status permission withdrawn.');}
  if(act==='incident'){
   insist(!s.expired,'Rights have expired. The outage exercise is unavailable.');
   insist(s.backupAt!==null&&s.current?.record.approved,'Back up the current approved version before the outage drill.',409);
   insist(now-s.backupAt<=policy.rpo*minute,'Create a newer backup before the drill. The existing copy is older than ten minutes.',409);
   insist(s.incident===null,'An incident is already open. The first failure time still applies.',409);
   s.incident=now;s.current=s.prior=s.exception=null;s.notice='Draft';
   return allow('The local live copies were dropped. Research reads are paused. Risk can clear the internal outage notice.');
  }
  if(act==='notice'||act==='deliver'){
   insist(s.incident!==null&&s.notice===(act==='notice'?'Draft':'Cleared'),'An open incident and the preceding approval step are required.',409);
   s.notice=act==='notice'?'Cleared':'Delivered';
   return allow(act==='notice'?'Risk cleared the fixed notice for this workspace.':'Posted to the internal workspace only. No email or external message was sent.');
  }
  insist(!s.expired,'The 60-minute illustrative data rights have expired.',403);
  if(act==='restore'){
   insist(s.incident!==null,'Open an incident before restoring.',409);
   const row=db.prepare('SELECT * FROM vault.copies WHERE tenant=?').get(tenant);
   insist(row&&valid(row.payload,row.signature),'A valid signed backup is required. Escalate to operations.',409);
   const copy=JSON.parse(row.payload),age=s.incident-copy.at,down=now-s.incident;
   insist(copy.tenant===tenant&&copy.at===s.backupAt&&copy.model===model&&copy.current.record.id===s.id,'The backup is for another version or workspace.',409);
   insist(age>=0&&age<=policy.rpo*minute&&down>=0&&down<=policy.rto*minute,'Recovery target missed. Keep service paused and escalate to operations.',409);
   verifyPacket(copy.current,tenant);
   if(copy.prior)verifyPacket(copy.prior,tenant);
   s.current=copy.current;s.prior=copy.prior;s.incident=s.exception=s.notice=null;
   discard(tenant,s);
   return allow('Signed copy restored and recalculated. Recovery took '+Math.ceil(down/1000)+' seconds. The source age and read count were preserved.');
  }
  insist(s.incident===null,'Research is paused during recovery.',409);
  if(act==='refresh'){
   if(s.current){
    const frozen=s.current.record.study;
    insist(isDeepStrictEqual(frozen,clean(calculate({id:frozen.id,inputs:frozen.inputs}))),'The recorded source changed. Keep the review closed.',409);
    check(frozen);
   }
   s.observed=now;s.exception=null;
   return allow('Fictional source availability rechecked. Terms and rights have not changed.');
  }
  if(locked.has(act))insist(now>=s.observed&&now-s.observed<=policy.fresh*minute,'Source check required after 15 minutes. Ask operations to recheck.',409);
  if(act==='historical'){
   insist(typeof args.id==='string','Choose an approved version.',400);
   const stored=db.prepare('SELECT * FROM archive WHERE tenant=? AND id=?').get(tenant,args.id);
   insist(stored,'No such approval in this workspace.',404);
   const rec=verifyPacket(JSON.parse(stored.packet),tenant);
   insist(rec.id===stored.id&&rec.sequence===stored.sequence,'Mismatched evidence version.',409);
   return allow('Reproduced signed version '+rec.sequence+'. Current access and approvals are unchanged.',{historical:rec});
  }
  if(act==='submit'){
   insist(!s.current||s.current.record.approved,'Resolve the pending version before submitting another.',409);
   let study;
   try{study=clean(calculate(args.study));}catch{throw new Refusal('Choose a valid illustration. Only its ID and bounded numerical inputs are accepted.',400);}
   insist(!isDeepStrictEqual(s.current?.record.study,study),'The approved inputs already match this submission.',409);
   check(study);
   s.prior=s.current;s.id=randomUUID();s.seq++;s.exception=null;discard(tenant,s);
   s.current={record:{version:'bb-review/1',tenant,id:s.id,sequence:s.seq,supersedes:s.prior?.record.id??null,
    author:role,submitted:now,study,approved:null,approver:null}};
   return allow('Independent calculation matched. This version is frozen for a separate risk review.');
  }
  if(act==='status'){
   insist(s.exception?.state==='Granted'&&s.exception.id===s.id&&!s.revoked&&s.current?.record.approved,'No current redacted status permission.');
   s.exception=null;return allow('Internal review approved. No study content is shared. This status permission is now spent.');
  }
  insist(s.current&&args.id===s.id,'Select the current version. Stale selections cannot act on a different review.',409);
  if(act==='reject'||act==='approve'){
   insist(!s.current.record.approved,'A signed version cannot be approved twice.',409);
   if(act==='reject'){
    s.current=s.prior;s.id=s.prior?.record.id??null;s.prior=null;s.exception=null;
    return allow('Rejected the pending version. The preceding signed version, if any, is current.');
   }
   const study=s.current.record.study;
   insist(isDeepStrictEqual(study,clean(calculate({id:study.id,inputs:study.inputs}))),'Calculation changed. Resubmit the version.',409);
   check(study);
   const record={...s.current.record,approved:now,approver:role};
   s.current={record,signature:seal(JSON.stringify(record))};
   db.prepare('INSERT INTO archive VALUES(?,?,?,?)').run(tenant,record.id,record.sequence,JSON.stringify(s.current));
   return allow('Signed for internal review. The analyst can now retrieve the exact calculation.');
  }
  insist(s.current.record.approved,'A separate risk approval is required.',409);
  if(act==='read'){
   insist(s.used<policy.quota,'The workspace has used its three approved downloads.',429);
   verifyPacket(s.current,tenant);s.used++;
   return allow('Approved evidence released. This read counts toward the workspace limit.',{receipt:s.current});
  }
  if(act==='request'){
   insist(!s.exception,'A sharing request already exists.',409);
   s.exception={id:s.id,state:'Pending',until:now+policy.exception*minute};
   return allow('A one-use redacted status request is waiting for independent review.');
  }
  if(act==='grant'||act==='decline'){
   insist(s.exception?.state==='Pending'&&s.exception.id===s.id&&!s.revoked,'A current request from an authorized analyst is required.',409);
   if(act==='decline')s.exception=null;
   else s.exception.state='Granted';
   return allow(act==='grant'?'One status check is allowed before the original deadline. No research data can be sent.':'Status request declined.');
  }
  if(act==='backup'){
   verifyPacket(s.current,tenant);
   const payload=JSON.stringify({tenant,model,at:now,current:s.current,prior:s.prior});
   db.prepare('INSERT OR REPLACE INTO vault.copies VALUES(?,?,?)').run(tenant,payload,seal(payload));
   s.backupAt=now;return allow('A signed copy is in the separate local backup file. A new version will invalidate it.');
  }
  if(act==='rollback'){
   insist(s.prior,'There is no previous approved version.',409);
   verifyPacket(s.prior,tenant);
   s.current=s.prior;s.prior=null;s.id=s.current.record.id;s.exception=null;discard(tenant,s);
   return allow('Restored the preceding signed version. Backup and exceptions were cleared. The meter was preserved.');
  }
  throw new Refusal('Action unavailable.');
 }
 function transaction(run){
  db.exec('BEGIN IMMEDIATE');
  try{const out=run();db.exec('COMMIT');return out;}
  catch(e){db.exec('ROLLBACK');throw e;}
 }
 function handle(credential,body){
  const out=transaction(()=>{
   const now=clock(),actor=db.prepare('SELECT tenant,role FROM actors WHERE digest=?').get(hash(credential));
   const act=actions.has(body?.action)?body.action:'unknown';
   let reason;
   if(!actor){
    reason='A valid workspace credential is required.';
    log('unassigned','unknown',act,now,false,reason);return new Refusal(reason,401);
   }
   const {tenant,role}=actor;
   const s=load(tenant);expire(tenant,s,now);
   const before=clean(s);
   db.exec('SAVEPOINT action');
   try{
    insist(body?.tenant===tenant,'This credential belongs to another workspace.');
    insist(act!=='unknown','Unknown action.',400);
    const fields=['action','tenant',...(act==='submit'?['study']:act==='erase'?['confirm']:['overview','revoke','reinstate','refresh','withdraw','status','incident','notice','deliver','restore','training','portfolio'].includes(act)?[]:['id'])];
    insist(Object.keys(body).every(k=>fields.includes(k)),'Unexpected request field.',400);
    const reply=actionFor(tenant,role,s,now,act,body);
    if(act!=='overview'||reply.reason==='Pending review opened for risk.')log(tenant,role,act,now,true,reply.reason);
    save(tenant,s);
    const response={...reply,view:view(tenant,role,s,now)};
    db.exec('RELEASE action');
    return response;
   }catch(e){
    if(!(e instanceof Refusal))throw e;
    // A denial cannot discard a pending retention or expiration transition.
    db.exec('ROLLBACK TO action; RELEASE action');
    save(tenant,before);
    log(tenant,role,act,now,false,e.message);return e;
   }
  });
  if(out instanceof Refusal)throw out;
  return out;
 }
 function sweep(){
  transaction(()=>{for(const tenant of tenants){
   const s=load(tenant),before=JSON.stringify(s);expire(tenant,s,clock());
   if(JSON.stringify(s)!==before)save(tenant,s);
  }});
 }
 sweep();
 return {handle,sweep,publicKey,close:()=>db.close()};
}
