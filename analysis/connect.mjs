import {$,download} from '../assets/quant/common.mjs';
import {cancelTransfers,sendPortfolio} from '../assets/quant/connect.mjs';
import {hedgeInput,readPortfolio,units} from '../assets/quant/portfolio.mjs';
import {mentions} from './mentions.mjs';
const put=(id,s)=>$(id).textContent=s;
const node=(tag,text)=>{const n=document.createElement(tag);n.textContent=text;return n};
let revision=0;
const say=text=>put('bridgeStatus',text);
const senders={labs:'tryWeights',block:'tryHedge',replay:'tryStress'};
export function clearConnections(){
 revision++;cancelTransfers();$('portfolioNext').hidden=true;
 $('moreNews').onclick=null;$('moreNews').hidden=true;$('moreNews').setAttribute('aria-expanded','false');
 $('goalStudy').removeAttribute('href');
 for(const id of ['newsState','bridgeTitle','bridgeNote','goalStudy'])put(id,'');
 $('newsMatches').replaceChildren();$('weightStrip').replaceChildren();say('');
 for(const id of Object.values(senders)){$(id).disabled=true;$(id).onclick=null}
}
async function recent(tickers,ticket){
 const get=async url=>{
  const signal=AbortSignal.timeout(9000);
  const r=await fetch('/bumble/'+url+'.json',{cache:'no-store',signal});
  if(!r.ok)throw Error('Feed unavailable');
  return r.json();
 };
 put('newsState','Checking the last 14 calendar days on this device…');
 const [f,b]=await Promise.allSettled([get('feed'),get('briefings')]);
 if(ticket!==revision)return;
 const {items,signals,articles,overdue}=mentions(tickers,f.value,b.value);
 const note=[!signals?'Signals unavailable.':overdue?'Signal refresh overdue.':'',!articles?'Briefings unavailable.':''].filter(Boolean).join(' ');
 put('newsState',(!signals&&!articles?'Bumble is unavailable. You can still test the portfolio.':items.length?
  items.length+(items.length===1?' match':' matches')+' over 14 calendar days. Ticker signals come first, followed by mentions and index context.':
  'No matches in the available items over 14 calendar days. Coverage is limited, so relevant events may be missing.')+' '+note);
 const list=$('newsMatches');
 const more=$('moreNews');
 let expanded=false;
 const draw=()=>{
 list.replaceChildren();
 more.hidden=items.length<=3;
 put('moreNews',expanded?'Show fewer matches':'Show all '+items.length+' matches');
 more.setAttribute('aria-expanded',String(expanded));
 for(const item of items.slice(0,expanded?items.length:3)){
  const a=node('a','');a.href='/bumble/#'+item.key;a.target='_blank';a.rel='noopener noreferrer';
  a.append(node('span',item.match+' · '+item.kind),node('time',item.date),node('strong',item.title),node('p',item.why),node('small',item.status+' ↗'));
  list.append(a);
 }
 };
 more.onclick=()=>{expanded=!expanded;draw();if(!expanded)list.scrollIntoView({block:'center'})};
 draw();
}
export function connect(result,goal,asOf){
 const {known,unknown,weights,portfolio}=result;
 const records=known.map(([ticker,s])=>({ticker,beta:s.betaSPY,weight:weights[ticker],volatility:s.vol??null}));
 const file={version:'bb-transfer/1',from:'Analysis',asOf,label:'Illustrative market inputs',units,records,goal,
  basis:portfolio.scenario?'scenario':portfolio.basis,amount:portfolio.amount,generatedUTC:new Date().toISOString(),
  ...(portfolio.scenario?{scenario:portfolio.scenario}:{})};
 $('portfolioNext').hidden=false;
 const partial=unknown.length>0,listed=portfolio.positions.length;
 const beta=records.reduce((s,r)=>s+r.beta*r.weight,0);
 put('bridgeTitle',known.length+' of '+listed+' holdings covered');
 put('bridgeNote','Illustrative risk inputs · '+(file.scenario?(file.scenario.edited?'Edited Labs scenario':'Labs scenario')+' from '+file.scenario.asOf+' · ':'')+(partial?'Covered portion only · ':portfolio.basis==='equal'?'Equal weights · ':portfolio.basis==='value'?portfolio.amount.toLocaleString('en-US',{style:'currency',currency:'USD'})+' · ':'Your weights · ')+
   result.M.name+' · '+asOf+' · SPY beta '+beta.toFixed(3));
 const strip=$('weightStrip');
 for(const r of records.slice().sort((a,b)=>b.weight-a.weight).slice(0,6))strip.append(node('span',r.ticker+'  '+Number((r.weight*100).toPrecision(4))+'%'));
 if(known.length>6)strip.append(node('span','+'+(known.length-6)+' more'));
 const ticket=revision;
 $('goalStudy').href='/capstone/?study='+result.M.cap+'#allocators';
 put('goalStudy',goal==='balanced'?'Compare downside risk with BULKHEAD, a preservation example in Capstone ↗':'Explore the '+result.M.cap.toUpperCase()+' design for this goal in Capstone ↗');
 recent(records.map(r=>r.ticker),ticket).catch(()=>{if(revision===ticket)put('newsState','Bumble is unavailable. Your calculations are unaffected.')});
 if(partial){say('Correct the excluded symbols before opening another tool. The visible weights have been rescaled to the covered portion.');return null}
 try{readPortfolio(file)}catch(e){say(e.message);return null}
 const make=()=>({...file,generatedUTC:new Date().toISOString()});
 for(const [to,id] of Object.entries(senders)){
  if(to!=='labs')try{hedgeInput(file)}catch(e){say(e.message);continue}
  $(id).disabled=false;$(id).onclick=()=>sendPortfolio(to,make(),say);
 }
 return make;
}
$('portfolioExample').onclick=()=>download('example-holdings.csv','ticker,weight_pct\nAAPL,35\nNVDA,25\nSPY,20\nTLT,15\nGLD,5\n','text/csv');
