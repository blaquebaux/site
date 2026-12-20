import {readPortfolio,units} from './portfolio.mjs';
const pages={analysis:'/analysis/',labs:'/labs/',block:'/block/builder/',replay:'/toolkit/replay/'};
const here=()=>location.origin;
const allowed=(from,to)=>from==='analysis'?['labs','block','replay'].includes(to):from==='labs'&&['analysis','block','replay'].includes(to);
const intent='bb-portfolio';
const fromPath=()=>Object.keys(pages).find(key=>pages[key]===location.pathname);
const waiting=new Set();
let newest=0;
export function cancelTransfers(){
 newest++;
 for(const cancel of [...waiting])cancel();
}
const outcomes={
 ok:'Portfolio opened in a separate tab. Changes here stay in this tab.',
 partial:'Only some holdings were recognized. Check the exclusions in the other tab.',
 superseded:'A newer input in the other tab replaced this transfer.',
 cancelled:'The transfer was canceled. No portfolio was applied.',
 failed:'The other tool could not apply this portfolio. Check its message.'
};
// Wait for the specific new tab and its intended route. No holdings in URLs or storage.
export function sendPortfolio(to,file,status){
 const ticket=++newest;
 const report=text=>{if(ticket===newest)status(text)};
 try{
  readPortfolio(file);
  const from=fromPath();
  if(!allowed(from,to)||!/^https?:$/.test(location.protocol))throw Error('Use a local portfolio file to continue.');
  const url=new URL(pages[to],here());
  url.searchParams.set('from',from);
  if(to==='block')url.searchParams.set('strategy','beta_hedge');
  if(to==='labs')url.hash='portfolio';
  if(to==='replay')url.hash='stress';
  const child=window.open(url.href,'_blank');
  if(!child)throw Error('Your browser blocked the new tab. Allow it or export the portfolio file and open it in the other tool.');
  let sent=false,cancelled=false;
  function close(){clearTimeout(timer);window.removeEventListener('message',receive);waiting.delete(cancel)}
  function cancel(){
   // A slow child may still be loading. Keep only the cancellation until it is ready.
   cancelled=true;file=null;waiting.delete(cancel);
   if(sent){child.postMessage({type:intent,to,state:'cancel'},here());close()}
  }
  const timer=setTimeout(()=>{
   if(!cancelled)report('Transfer timed out. Try again or open an exported file in the other tool.');
   cancel();close();
  },20000);
  function receive(e){
   if(e.origin!==here()||e.source!==child||e.data?.type!==intent||e.data.to!==to)return;
   const {state}=e.data;
   if(state==='ready'&&!sent){
    try{
     if(child.location.pathname!==pages[to])throw Error();
     sent=true;
     if(cancelled)cancel();
     else child.postMessage({type:intent,to,file},here());
    }catch{close();report('The other tab changed. Open a fresh tab to continue.')}
   }else if(Object.hasOwn(outcomes,state)){
    close();if(!cancelled)report(outcomes[state]);
   }
  }
  window.addEventListener('message',receive);waiting.add(cancel);report('Opening your portfolio in a new tab…');
 }catch(e){report(e.message)}
}
// Keep export interlocks independent of each calculator's input-validation state.
function guardExports(){
 const notice=document.getElementById('portfolioNotice');
 if(!notice)return ()=>{};
 const gates=['save','redact'].map(id=>{
  const button=document.getElementById(id),gate=document.createElement('fieldset');
  gate.style.display='contents';gate.disabled=true;button.before(gate);gate.append(button);
  return gate;
 });
 const choice=document.createElement('button');
 choice.id='useExample';choice.textContent='Continue with the shown inputs without a portfolio';notice.after(choice);
 const release=()=>{
  for(const gate of gates)gate.replaceWith(...gate.childNodes);
  choice.remove();notice.textContent='';
 };
 choice.onclick=()=>{useLocalInputs();notice.textContent='Using the inputs shown here. No portfolio was imported.'};
 return release;
}
let useLocalInputs=()=>{};
export function acceptLocalPortfolio(){useLocalInputs()}
export function receivePortfolio(to,apply,problem){
 const url=new URL(location.href),from=url.searchParams.get('from');
 if(!allowed(from,to)||fromPath()!==to)return;
 url.searchParams.delete('from');history.replaceState(null,'',url);
 const parent=window.opener,controller=new AbortController(),release=guardExports();
 let applying=false,done=false;
 const reply=state=>parent?.postMessage({type:intent,state,to},here());
 function finish(state,message){
  if(done)return;
  done=true;clearTimeout(timer);window.removeEventListener('message',receive);
  if(!['ok','partial'].includes(state))controller.abort();
  if(state==='ok'||state==='partial'||state==='superseded')release();
  if(message)problem(message);
  if(parent&&parent!==window)reply(state);
  window.opener=null;
 }
 useLocalInputs=()=>{if(!done)finish('superseded');else release()};
 const fail=()=>finish('failed','No portfolio arrived. Return to the original tab or open your saved file.');
 const timer=setTimeout(fail,20000);
 if(!parent||parent===window){fail();return}
 if(to==='block'||to==='replay')problem('Waiting for the portfolio. Exports are paused.');
 else if(to==='labs')problem('Waiting for the portfolio from Analysis…');
 async function receive(e){
  if(e.origin!==here()||e.source!==parent||e.data?.type!==intent||e.data.to!==to)return;
  if(e.data.state==='cancel'){finish('cancelled','Transfer canceled in the original tab. No portfolio arrived.');return}
  if(applying||e.data.file?.units!==units)return;
  try{if(parent.location.pathname!==pages[from])return}catch{return}
  applying=true;
  try{
   readPortfolio(e.data.file);
   const state=await apply(e.data.file,controller.signal);
   finish(state===undefined?'ok':Object.hasOwn(outcomes,state)?state:'failed');
  }catch(err){finish('failed',err.message)}
 }
 window.addEventListener('message',receive);reply('ready');
}
export function holdingDetails(node,file){
 node.replaceChildren();node.hidden=true;
 if(file?.units!==units)return;
 const {records,amount}=readPortfolio(file);
 const details=document.createElement('details'),summary=document.createElement('summary');
 summary.textContent='View '+records.length+' source holding'+(records.length===1?'':'s')+' and weights'+(amount===null?'':' · '+amount.toLocaleString('en-US',{style:'currency',currency:'USD'}));
 const list=document.createElement('p');
 list.textContent=records.map(r=>r.ticker+' '+Number((r.weight*100).toFixed(4))+'%').join('   ·   ');
 details.append(summary,list);node.append(details);node.hidden=false;
}
