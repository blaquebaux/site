// Only the seven fixed examples and the 27 institutional BLOCK contracts cross
// this boundary. Never deserialize a general-purpose research file on the server.
import {readFileSync} from 'node:fs';
import {createHash,verify} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {tools,replay,defaults} from '../../toolkit/replay/engine.mjs';
import {studies} from '../../block/builder/studies.mjs';
import {validateScenario,initialScenario} from '../../block/builder/scenarios.mjs';

const files=['scripts/review/calculate.mjs','toolkit/replay/institutional.mjs','toolkit/replay/engine.mjs',
 'toolkit/replay/labs.mjs','block/builder/institutional.mjs','block/builder/studies.mjs',
 'block/builder/scenarios.mjs','block/builder/engine.mjs','block/builder/cross.mjs','assets/quant/common.mjs',
 'scripts/review/crosscheck.py','tests/phase2/operations.py','tests/phase2/institutional.py'];
export const model=createHash('sha256').update(JSON.stringify(files.map(name=>[name,readFileSync(new URL('../../'+name,import.meta.url),'utf8')]))).digest('hex');
export const catalogue=[
 ...Object.entries(tools).filter(([,s])=>s.dataset==='institutional/1').map(([id,s])=>({id,name:s.name,app:'Replay',inputs:defaults(id),fields:s.params,fixture:s.fixture})),
 ...Object.values(studies).filter(s=>s.phase===3).map(s=>({id:s.id,name:s.name,app:'BLOCK',inputs:initialScenario(s.id),fields:{x:s.x,y:s.y,terms:s.terms}}))
];
const exact=(obj,keys)=>obj&&Object.getPrototypeOf(obj)===Object.prototype&&isDeepStrictEqual(Object.keys(obj).sort(),[...keys].sort());
export function calculate(request){
 if(!exact(request,['id','inputs']))throw Error('Choose a fixed study and its settings only.');
 const {id,inputs}=request,entry=catalogue.find(e=>e.id===id);
 if(!entry||!exact(inputs,Object.keys(entry.inputs)))throw Error('Only fixed Phase III illustrations are eligible.');
 const common={id,model,source:'Fictional March 2025 terms',name:entry.name,app:entry.app};
 if(entry.app==='Replay'){
  const s=tools[id],g=s.guide;
  const canonical=Object.fromEntries(Object.keys(entry.inputs).map(k=>[k,inputs[k]]));
  const result=replay(id,canonical);
  return {...common,inputs:canonical,dataset:s.dataset,fixture:s.fixture,fields:s.params,labels:g.metrics,
   columns:g.headings,risk:g.risk,basis:g.basis,note:g.explain(result,canonical),result};
 }
 const {x,y,terms}=validateScenario(id,inputs),s=studies[id],v=s.compute(x,y,terms);
 return {...common,inputs:{x,y,terms},dataset:'institutional-block/1',fields:{x:s.x,y:s.y,terms:s.terms},
  risk:s.guide[1],basis:s.basis,note:v.note,result:{value:v.value,parts:v.parts}};
}
// A reviewer supplies the trusted public key separately from the receipt.
export function verifyRecord(packet,publicKey){
 if(!exact(packet,['record','signature'])||!verify(null,Buffer.from(JSON.stringify(packet.record)),publicKey,Buffer.from(packet.signature,'base64')))throw Error('Signature mismatch.');
 const r=packet.record;
 if(r.version!=='bb-review/1'||r.approver===r.author||!r.approver||!r.author)throw Error('Invalid review parties.');
 if(!isDeepStrictEqual(r.study,JSON.parse(JSON.stringify(calculate({id:r.study.id,inputs:r.study.inputs})))))throw Error('The recorded model or calculation differs.');
 return r;
}
if(resolve(process.argv[1]||'')===fileURLToPath(import.meta.url)){
 try{
  const [receipt,key]=process.argv.slice(2);
  if(!key)throw Error('Provide a review JSON file and a trusted public key file.');
  const r=verifyRecord(JSON.parse(readFileSync(receipt,'utf8')),readFileSync(key));
  console.log('Verified signature and reproduced',r.study.name,'for',r.tenant,'review',r.id);
  console.log('Historical evidence only. Current access and revocation require the running service.');
 }catch(e){console.error(e.message);process.exitCode=1;}
}
