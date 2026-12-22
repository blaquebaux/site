import {buildRisk,minimumRisk,riskMetrics} from './correlation.mjs';
// All weights are fractions on the wire. CSV weight_pct is in percentage points.
export const goals={balanced:'Balanced',aggressive:'Aggressive growth',preservation:'Capital preservation',income:'Income / carry',liability:'Liability-matched'};
export const units='portfolio weights and SPY beta';
export const symbol=s=>s.trim().toUpperCase().replace(/-/g,'.');
const ticker=/^[A-Z0-9]+(?:\.[A-Z0-9]+)*$/;
const ensure=(ok,message)=>{if(!ok)throw Error(message)};
const sum=a=>a.reduce((s,v)=>s+v,0);
const exact=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).sort().join(',')===keys;
const validTicker=s=>typeof s==='string'&&s.length<=20&&ticker.test(s);
export function parsePortfolio(text,requireCSV=false){
 ensure(typeof text==='string'&&text.length<=100000,'Use a portfolio file under 100,000 characters.');
 const lines=text.trim().split(/\r?\n/),head=lines[0].toLowerCase().split(',').map(s=>s.trim()).join(',');
 const weighted=['ticker,weight_pct','ticker,value_usd'].includes(head);
 const dollars=head==='ticker,value_usd';
 ensure(!requireCSV||weighted||head==='ticker','Choose a CSV with a ticker, ticker,weight_pct or ticker,value_usd header.');
 let input;
 if(weighted||head==='ticker'){
  input=lines.slice(1).map((line,i)=>{
   const cells=line.split(',').map(x=>x.trim().replace(/^"([^"]*)"$/,'$1'));
   const n=weighted?Number(cells[1]):1;
   ensure(cells.length===(weighted?2:1)&&(!weighted||/^(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(cells[1]))&&
    Number.isFinite(n)&&n>0&&n<=1e12,'Check row '+(i+2)+'. Use a ticker and positive numbers without currency or percent signs.');
   return {ticker:symbol(cells[0]),n};
  });
 }else{
  ensure(!/^ticker\s*[,\t]/i.test(lines[0])&&!/\d+\s*%|[\s,;]\s*[+-]?(?:\d*\.)?\d+(?=[\s,;]|$)/.test(text),
   'Use a CSV with the header ticker,weight_pct or ticker,value_usd. For equal weights use a ticker list.');
  input=[...new Set(text.split(/[\s,;]+/).filter(Boolean).map(symbol))].map(ticker=>({ticker,n:1}));
 }
 ensure(input.length&&input.length<=500,'Enter 1 to 500 long holdings.');
 ensure(input.every(x=>validTicker(x.ticker)),'Check each ticker. Use letters, numbers, dots or hyphens.');
 ensure(new Set(input.map(x=>x.ticker)).size===input.length,'Duplicate CSV ticker. Combine each holding into one row first.');
 const total=sum(input.map(x=>x.n));
 ensure(!weighted||dollars||Math.abs(total-100)<=.000001,'Percentage weights must add up to 100. Check the file, including any missing holdings.');
 ensure(!dollars||total<=1e12,'Total portfolio value exceeds the supported range.');
 const positions=input.map(({ticker,n})=>({ticker,weight:n/total}));
 ensure(positions.every(p=>p.weight>0),'A holding is too small to represent.');
 return {positions,basis:dollars?'value':weighted?'percent':'equal',amount:dollars?total:null};
}
// Saved portfolios can still contain a retired symbol or a withdrawn estimate.
export function securityNotice(ticker,asOf){
 if(ticker==='OMH'&&asOf>='2026-12-08')return 'OMH changed to OMSW on December 8, 2026. Check your holding before entering OMSW. Do not count both symbols.';
 if(ticker==='CRACU'&&asOf<='2026-12-18')return 'CRACU is a unit, separate from CRAC shares. Its price history could not be verified for this snapshot. No substitute was used.';
 return '';
}
export class SecurityNotice extends Error {}
export function checkSecurities(records,asOf){
 for(const row of records){
  const message=securityNotice(row.ticker,asOf);
  if(message)throw new SecurityNotice(message+' Create a new export in Analysis.');
 }
}
export function readPortfolio(file){
 const bad='Invalid Analysis portfolio. Check the date, holdings, weights and units.';
 const hasScenario=file&&Object.hasOwn(file,'scenario');
 ensure(exact(file,'amount,asOf,basis,from,generatedUTC,goal,label,records,'+(hasScenario?'scenario,':'')+'units,version')&&file.version==='bb-transfer/1'&&file.from==='Analysis'&&file.units===units&&
  ['Recognized holdings','Illustrative market inputs'].includes(file.label)&&typeof file.goal==='string'&&Object.hasOwn(goals,file.goal)&&['equal','percent','value','scenario'].includes(file.basis),bad);
 const {records,amount,asOf,generatedUTC,basis}=file;
 const stamp=s=>typeof s==='string'&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString()===s;
 ensure(typeof asOf==='string'&&stamp(asOf+'T00:00:00.000Z')&&stamp(generatedUTC)&&asOf<=generatedUTC.slice(0,10)&&Date.parse(generatedUTC)<=Date.now()+300000,'Invalid portfolio dates. Use a dated Analysis export.');
 if(hasScenario){
  const detail=file.scenario;
  ensure(basis==='scenario'&&exact(detail,'asOf,edited,inputBasis')&&typeof detail.edited==='boolean'&&
    ['equal','percent','value','unknown'].includes(detail.inputBasis)&&typeof detail.asOf==='string'&&
    stamp(detail.asOf+'T00:00:00.000Z')&&detail.asOf<=generatedUTC.slice(0,10),bad);
 }
 ensure((amount===null?basis!=='value':['value','scenario'].includes(basis)&&Number.isFinite(amount)&&amount>0&&amount<=1e12),bad);
 ensure(Array.isArray(records)&&records.length>0&&records.length<=500&&records.every(r=>
  exact(r,'beta,ticker,volatility,weight')&&validTicker(r.ticker)&&Number.isFinite(r.weight)&&r.weight>0&&r.weight<=1&&
  Number.isFinite(r.beta)&&Math.abs(r.beta)<=100&&(r.volatility===null||Number.isFinite(r.volatility)&&r.volatility>=0&&r.volatility<=100)&&
  (basis!=='equal'||Math.abs(r.weight-1/records.length)<1e-12))&&
  new Set(records.map(r=>r.ticker)).size===records.length&&Math.abs(sum(records.map(r=>r.weight))-1)<1e-9,bad);
 checkSecurities(records,asOf);
 const beta=sum(records.map(r=>r.beta*r.weight));
 const source='Analysis · '+(file.label==='Illustrative market inputs'?'Illustrative market inputs · ':'')+records.length+' '+(basis==='equal'?'equal-weight':basis==='scenario'?(file.scenario?.edited?'edited scenario':'scenario'):'weighted')+' holdings · '+(file.scenario?'Labs '+file.scenario.asOf+' · '+(file.scenario.inputBasis==='unknown'?'original input convention unknown':'original '+file.scenario.inputBasis+' inputs')+' · ':'')+goals[file.goal]+' · SPY beta '+Number(beta.toFixed(6))+' · '+asOf+' · exported '+generatedUTC+' · unverified';
 return {records,beta,source,amount};
}
export function hedgeInput(file){
 const p=readPortfolio(file);
 ensure(p.beta>=0&&p.beta<=3,'This market beta is outside the 0 to 3 range supported by the hedge and shock tools. You can still compare weights in Labs.');
 return p;
}
export function portfolioText(file){
 readPortfolio(file);
 const dollars=file.amount!==null;
 return 'ticker,'+(dollars?'value_usd':'weight_pct')+'\n'+file.records.map(r=>r.ticker+','+Number((r.weight*(dollars?file.amount:100)).toPrecision(14))).join('\n');
}
export function allocation(file,method,cap,blend,shock,model){
 const {records}=readPortfolio(file),n=records.length;
 ensure(['equal','inverse','variance','minimum'].includes(method),'Select an allocation method.');
 ensure(Number.isFinite(cap)&&cap>=1/n-1e-12&&cap<=1,'This cap leaves part of the portfolio unallocated. Choose at least '+Math.ceil(100/n)+'%.');
 ensure(Number.isFinite(blend)&&blend>=0&&blend<=1&&Number.isFinite(shock)&&Math.abs(shock)<=.4,'Check the adjustment and market move.');
 ensure(method==='equal'||records.every(r=>r.volatility>0),'A holding lacks positive volatility. Choose equal weights to compare all holdings.');
 model??=buildRisk(file,null);
 ensure(model.records===records&&model.asOf===file.asOf,'Reload this portfolio to update the correlations.');
 let target;
 if(method==='minimum')target=minimumRisk(model,cap);
 else {
  const relative=records.map(r=>method==='equal'?1:1/(r.volatility**(method==='inverse'?1:2)));
  ensure(relative.every(Number.isFinite),'Volatility is too small for a stable comparison.');
  // Capped proportional allocation. Freeze bound names and redistribute the rest.
  let pool=relative.map((_,i)=>i),residual=1;
  target=Array(n);
  while(pool.length){
   const total=sum(pool.map(i=>relative[i]));
   ensure(total>0&&Number.isFinite(total),'Unstable volatility inputs. Try equal weights.');
   const high=pool.filter(i=>residual*relative[i]/total>cap+1e-13);
   if(!high.length){for(const i of pool)target[i]=residual*relative[i]/total;break}
   for(const i of high)target[i]=cap;
   residual-=high.length*cap;pool=pool.filter(i=>target[i]===undefined);
  }
 }
 const now=records.map(r=>r.weight),next=now.map((x,i)=>(1-blend)*x+blend*target[i]);
 function metrics(w){
  const beta=sum(w.map((v,i)=>v*records[i].beta));
  return {beta,shock:beta*shock,largest:Math.max(...w),count:1/sum(w.map(x=>x*x)),
   ...riskMetrics(records,w,model)};
 }
 const scenario={...file,basis:'scenario',
  scenario:file.scenario||{inputBasis:file.basis==='scenario'?'unknown':file.basis,asOf:file.asOf,edited:false},
  generatedUTC:new Date().toISOString(),records:records.map((r,i)=>({...r,weight:next[i]}))};
 readPortfolio(scenario);
 return {before:metrics(now),after:metrics(next),target,scenario,turnover:sum(next.map((w,i)=>Math.abs(w-now[i])))/2};
}
