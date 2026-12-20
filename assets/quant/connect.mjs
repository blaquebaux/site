import {readPortfolio,units} from './portfolio.mjs';
const pages={analysis:'/analysis/',labs:'/labs/',block:'/block/builder/',replay:'/toolkit/replay/'};
const here=()=>location.origin;
const allowed=(from,to)=>from==='analysis'?['labs','block','replay'].includes(to):from==='labs'&&['analysis','block','replay'].includes(to);
const intent='bb-portfolio';
const fromPath=()=>Object.keys(pages).find(key=>pages[key]===location.pathname);
const waiting=new Set();
export function cancelTransfers(){for(const cancel of [...waiting])cancel()}
// No holdings in URLs or persistent storage. A click opens one destination.
// Wait for that exact same-origin tab to confirm its route before sending.
export function sendPortfolio(to,file,status){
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
  const close=()=>{clearTimeout(timer);window.removeEventListener('message',receive);waiting.delete(close)};
  const timer=setTimeout(()=>{close();status('Transfer timed out. Try again or open an exported file in the other tool.')},20000);
  function receive(e){
   if(e.origin!==here()||e.source!==child||e.data?.type!==intent||e.data.to!==to)return;
   if(e.data.state==='ready'){
    try{if(child.location.pathname===pages[to])child.postMessage({type:intent,to,file},here())}catch{close();status('The other tab changed. Open a fresh tab to continue.')}
   }else if(['ok','failed'].includes(e.data.state)){
    close();status(e.data.state==='ok'?'Portfolio opened in a separate tab. Changes here stay in this tab.':'The other tool could not apply this portfolio. Check its message.');
   }
  }
  window.addEventListener('message',receive);waiting.add(close);status('Opening your portfolio in a new tab…');
 }catch(e){status(e.message)}
}
export function receivePortfolio(to,apply,problem){
 const url=new URL(location.href),from=url.searchParams.get('from');
 if(!allowed(from,to)||fromPath()!==to)return;
 url.searchParams.delete('from');history.replaceState(null,'',url);
 const parent=window.opener;
 const fail=()=>problem('No portfolio arrived. Return to the original tab or open your saved file.');
 if(!parent||parent===window){fail();return}
 const reply=state=>parent.postMessage({type:intent,state,to},here());
 const finish=()=>{clearTimeout(timer);window.removeEventListener('message',receive);window.opener=null};
 const timer=setTimeout(()=>{finish();fail()},20000);
 async function receive(e){
  if(e.origin!==here()||e.source!==parent||e.data?.type!==intent||e.data.to!==to||e.data.file?.units!==units)return;
  try{if(parent.location.pathname!==pages[from])return}catch{return}
  finish();
  try{readPortfolio(e.data.file);await apply(e.data.file);reply('ok')}
  catch(err){problem(err.message);reply('failed')}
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
