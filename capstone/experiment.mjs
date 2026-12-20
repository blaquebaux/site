// Returns are decimals internally. CSV fields use percent units. The temporary
// lock is a workflow aid, not a secure or independently blinded experiment.
export const designs={
 breakthrough:['Balance risk across six strategies.','Low-volatility holdings receive more weight. If they start moving together, this protection can disappear.'],
 brilliant:['Reduce swings without forecasting returns.','The model estimates how holdings move together, then clips negative weights. Check whether calmer results persist after that estimate ages.'],
 bossy:['Increase exposure to the core portfolio by 50%.','A 1% core loss becomes roughly 1.5% before borrowing costs. A larger gain alone tells you little about efficiency.'],
 believer:['See what happens without a risk-based allocation.','Tracker uses fixed equal weights across six strategies. A true buy-and-hold portfolio lets the weights drift, so this path cannot reproduce the drift study.'],
 bemused:['Ask whether a simple mix can compete.','Tracker follows one repeatable random mix. One draw cannot tell you where a rule ranks among thousands of alternatives.'],
 brigade:['Add selected sources of risk.','Look for smaller losses when equities fall. An extra holding helps less if it repeats a risk already in the portfolio.'],
 boundless:['Test whether adding every available strategy helps.','Extra holdings can share the same exposure. Compare the largest decline and the net result after an allowance for costs.'],
 bastion:['Trade some upside for protection.','Tracker holds an 85% core and a conditional 15% short-market sleeve. In rising markets the hedge can drag. Check whether it offsets losses during a decline.'],
 balsamic:['Combine the core with a trend strategy.','Tracker scales the trend position using volatility from the final 60 observations. Earlier results depend on later data. This split cannot establish independent performance.'],
 bulkhead:['Limit losses for a preservation mandate.','A small decline can matter more than winning a rally. Compare the worst fall with the loss limit and check how much growth was given up.'],
 belligerent:['Scale a growth portfolio as volatility changes.','The leverage rule responds to past swings. A sudden gap can arrive before exposure is cut. Compare the worst five sessions with the return advantage.'],
 backstop:['Think about meeting future payments.','This path measures assets only. A pension can gain money while its liabilities grow faster. A funded-ratio test requires a matching liability series.'],
 brawl:['Compare different views of the economy.','Tracker follows one gold-heavy mix. A favorable period for gold can explain the result without proving that an economic theory works.'],
 bodega:['Collect income and examine the downside.','Repeated small gains can hide a large loss. The fund mix is a proxy for carry and cannot capture a dealer’s inventory or client flows.']
};
export const benchmarks={SPY:'S&P 500 · SPY',DIA:'Dow · DIA',QAI:'Broad hedge fund proxy · QAI',DBMF:'Managed futures · DBMF','BRK.B':'Berkshire Hathaway · BRK.B'};
export const sources={tracker:'Tracker simulation',practice:'Illustrative returns',csv:'Your daily CSV'};
export const criteria={edge:'Minimum lead (percentage points)',drawdown:'Maximum decline (%)',relative:'Minimum drawdown improvement (pp)'};
const guard=(x,message)=>{if(!x)throw Error(message)};
const validDate=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
const between=(v,a,b)=>Number.isFinite(v)&&v>=a&&v<=b;
const sum=a=>a.reduce((s,x)=>s+x,0);
const mean=a=>sum(a)/a.length;
const clone=x=>JSON.parse(JSON.stringify(x));
function freeze(x){
 if(x&&typeof x==='object'){Object.values(x).forEach(freeze);Object.freeze(x)}
 return x;
}
export function validateRows(rows,limit=40){
 guard(Array.isArray(rows)&&rows.length>=limit&&rows.length<=2500,'Use '+limit+' to 2,500 matched daily observations.');
 for(const [i,r] of rows.entries()){
  guard(Array.isArray(r)&&r.length===3&&validDate(r[0])&&(!i||r[0]>rows[i-1][0]),'Row '+(i+1)+' needs a valid date after the previous date. Check duplicates and order.');
  guard(r.slice(1).every(v=>between(v,-.99,1)),'Check daily returns in row '+(i+1)+'. Use −99% to 100%.');
 }
 return rows;
}
export function readCSV(text){
 guard(typeof text==='string'&&text.length<=300000,'Use a daily CSV under 300,000 characters.');
 const [header,...lines]=text.trim().split(/\r?\n/);
 guard(header.trim().toLowerCase()==='date,design_pct,benchmark_pct','Expected date,design_pct,benchmark_pct. Enter 1.5 for a 1.5% gain.');
 return validateRows(lines.map((line,i)=>{
  const fields=line.split(',').map(s=>s.trim());
  guard(fields.length===3&&fields.slice(1).every(s=>/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(s)),'Check CSV line '+(i+2)+'. Use three fields with two plain numbers.');
  return [fields[0],Number(fields[1])/100,Number(fields[2])/100];
 }));
}
export function fromTracker(data,slug,bench){
 const dates=data?.dates,s=data?.series;
 const fail='The Tracker snapshot is unavailable or inconsistent. Choose illustrative returns or a matched CSV.';
 guard(Object.hasOwn(designs,slug)&&Object.hasOwn(benchmarks,bench)&&s?.[slug]?.kind==='capstone'&&
  s[bench]?.kind===(['DIA','SPY'].includes(bench)?'benchmark':'hedgefund')&&Array.isArray(dates)&&
  dates[0]===data.start&&dates.at(-1)===data.asof&&data.asof<=new Date().toISOString().slice(0,10),fail);
 const curves=[s[slug].equity,s[bench].equity];
 guard(curves.every(a=>Array.isArray(a)&&a.length===dates.length&&a.every(x=>Number.isFinite(x)&&x>0)),fail);
 // Tracker builds $100,000 paths *before* the first session. Retain that return.
 return validateRows(dates.map((d,i)=>[d,...curves.map(a=>a[i]/(i?a[i-1]:100000)-1)]));
}
export function practice(slug){
 guard(Object.hasOwn(designs,slug),'Choose a design.');
 // A toy set of market moves, deliberately independent of the archived findings.
 const exposure={breakthrough:.66,brilliant:.5,bossy:.99,believer:.85,bemused:.73,brigade:.7,boundless:.81,bastion:.59,balsamic:.68,bulkhead:.4,belligerent:1.35,backstop:.53,brawl:.57,bodega:.62}[slug];
 const rows=[];
 for(let i=0;rows.length<120;i++){
  const dt=new Date(Date.UTC(2025,0,6+i));
  if([0,6].includes(dt.getUTCDay()))continue;
  const k=rows.length,b=.0005+.008*Math.sin(k*.7)+.004*Math.cos(k*.17)+(k===93?-.056:k===97?.032:0);
  const r=exposure*b+.003*Math.cos(k*.41)+(k<82?.0008:-.001)+(slug==='bodega'&&k===93?-.06:0);
  rows.push([dt.toISOString().slice(0,10),+r.toFixed(6),+b.toFixed(6)]);
 }
 return rows;
}
export function checkSettings(s){
 guard(s&&[s.slug,s.bench,s.source,s.test].every(k=>typeof k==='string')&&Object.hasOwn(designs,s.slug)&&Object.hasOwn(benchmarks,s.bench)&&Object.hasOwn(sources,s.source)&&Object.hasOwn(criteria,s.test),'Choose a design, data source, benchmark and test.');
 guard(Number.isInteger(s.reserve)&&between(s.reserve,20,50)&&Number.isInteger(s.gap)&&between(s.gap,0,10),'Reserve 20% to 50% in whole numbers. Skip 0 to 10 sessions.');
 guard(between(s.cost,0,2000)&&between(s.target,s.test==='drawdown'?0:-100,100),'Use 0 to 2,000 basis points for costs and a target between '+(s.test==='drawdown'?'0':'−100')+' and 100.');
}
export function split(rows,s){
 checkSettings(s);validateRows(rows);
 const cut=rows.length-Math.ceil(rows.length*s.reserve/100),end=cut-s.gap;
 guard(end>=15&&rows.length-cut>=8,'Keep at least 15 early and 8 reserved sessions. Reduce the gap or add rows.');
 return {early:rows.slice(0,end),late:rows.slice(cut),gap:s.gap};
}
function path(returns){
 let value=1,peak=1,dd=0,peakAt=0,trough=0,high=0,worst5=Infinity;
 const values=[100],drawdowns=[0];
 for(const [i,r] of returns.entries()){
  value*=1+r;
  guard(between(value,1e-10,1e10),'This path is outside the supported value range. Check daily return units.');
  values.push(100*value);
  if(value>peak){peak=value;high=i+1}
  const fall=100*(value/peak-1);drawdowns.push(fall);
  if(fall<dd){dd=fall;peakAt=high;trough=i+1}
  if(i>=4)worst5=Math.min(worst5,100*(values[i+1]/values[i-4]-1));
 }
 const mu=mean(returns),sd=Math.sqrt(sum(returns.map(r=>(r-mu)**2))/(returns.length-1));
 return {total:100*(value-1),drawdown:dd,peakAt,trough,worst5,volatility:100*sd*Math.sqrt(252),
  sharpe:sd<1e-12?null:Math.sqrt(252)*mu/sd,values,drawdowns};
}
function basic(rows,s){
 const drag=s.cost/10000/252,net=rows.map(r=>(1+r[1])*(1-drag)-1);
 const design=path(net),benchmark=path(rows.map(r=>r[2]));
 const lead=design.total-benchmark.total,improvement=design.drawdown-benchmark.drawdown;
 const score={edge:lead,drawdown:-design.drawdown,relative:improvement}[s.test];
 const down=rows.flatMap((r,i)=>r[2]<0?[100*(net[i]-r[2])]:[]);
 return {from:rows[0][0],to:rows.at(-1)[0],count:rows.length,design,benchmark,lead,improvement,score,
  met:(s.test==='drawdown'?s.target-score:score-s.target)>=-1e-10,
  downDays:down.length,downEdge:down.length?mean(down):null};
}
export function evaluate(rows,s){
 checkSettings(s);validateRows(rows,8);
 const result=basic(rows,s);
 // Remove the same day from both paths. Select using the chosen period only.
 const advantage=rows.map(r=>(1+r[1])*(1-s.cost/10000/252)-(1+r[2]));
 const i=advantage.indexOf(Math.max(...advantage));
 const simple=r=>({score:r.score,met:r.met});
 return {...result,costStress:simple(basic(rows,{...s,cost:s.cost+100})),
  omission:{date:rows[i][0],...simple(basic(rows.filter((_,j)=>i!==j),s))}};
}
// This binds a plan to its normalized inputs, including dates that are skipped.
// It is a local consistency check, not a signature or evidence of prior blindness.
async function fingerprint(rows,s){
 guard(globalThis.crypto?.subtle,'Use HTTPS or localhost to lock and verify this test.');
 const choices=[s.source,s.slug,s.bench,s.cost,s.test,s.target,s.gap,s.reserve];
 const bytes=new TextEncoder().encode(JSON.stringify(['capstone-plan/2',choices,rows]));
 const result=await crypto.subtle.digest('SHA-256',bytes);
 return Array.from(new Uint8Array(result),x=>x.toString(16).padStart(2,'0')).join('');
}
export async function lock(rows,s){
 const {early,late}=split(rows,s);
 const settings=clone(s),dates=rows.slice(early.length).map(r=>r[0]),first=clone(early);
 return freeze({version:'capstone-plan/2',settings,early:first,reserved:late.length,
  remainingDates:dates,fingerprint:await fingerprint(rows,settings)});
}
export async function restorePlan(saved,rows){
 guard(saved?.version==='capstone-plan/2','This older plan has no complete input check. Start a new test.');
 const verified=await lock(rows,saved.settings);
 guard(verified.fingerprint===saved.fingerprint&&verified.reserved===saved.reserved&&
  JSON.stringify(verified.remainingDates)===JSON.stringify(saved.remainingDates)&&
  JSON.stringify(verified.early)===JSON.stringify(saved.early),
  'The observations, dates or settings changed. Reopen the original data or start a new test.');
 return verified;
}
export async function reveal(plan,rows){
 const input=clone(rows),verified=await restorePlan(plan,input),s=verified.settings;
 return {version:'capstone-test/1',settings:s,rows:input,first:evaluate(verified.early,s),second:evaluate(input.slice(-verified.reserved),s)};
}
