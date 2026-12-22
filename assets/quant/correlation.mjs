// All historical pairs use a single set of session intervals. An orthogonal
// residual for each proxy and 10% diagonal shrinkage keep the matrix PSD.
const MIN=20, KEEP=.9;
const sum=a=>a.reduce((x,y)=>x+y,0);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const date=d=>typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const rowOK=(a,len)=>Array.isArray(a)&&a.length===len&&a.every(x=>x===null||(Number.isInteger(x)&&Math.abs(x)<=1000000));
const varied=(row,days)=>days.some(i=>row[i]!==row[days[0]]);
function unit(row,days){
 const data=days.map(i=>row[i]),mean=sum(data)/data.length;
 const centered=data.map(x=>x-mean),length=Math.hypot(...centered);
 return centered.map(x=>x/length);
}
function check(data,asOf){
 if(!data)return 'The history file is unavailable.';
 if(data.asof!==asOf)return 'The history date does not match this portfolio.';
 const d=data.sessions;
 if(data.version!=='bb-correlation/1'||!['illustrative-v1','published-closes','adjusted-closes'].includes(data.source)||
  !Array.isArray(d)||d.length<MIN+1||d.length>64||d.at(-1)!==asOf||
  !d.every((x,i)=>date(x)&&(!i||x>d[i-1]))||!Array.isArray(data.flagged)||
  !rowOK(data.series?.SPY,d.length-1))return 'The history file failed its format checks.';
 return '';
}
export function buildRisk(file,data){
 const {records,asOf}=file,n=records.length;
 let issue=check(data,asOf),days=[],anchor;
 const eligible=[],observed=new Set(),reasons=Array(n).fill(''),rows=[],vectors=[];
 if(!issue && (data.source==='illustrative-v1')!==(file.label==='Illustrative market inputs'))issue='The portfolio and sample use different data sources.';
 if(!issue){
  const {sessions,series,flagged}=data,spy=series.SPY;
  days=spy.flatMap((v,i)=>v===null?[]:[i]);
  if(days.length<MIN||!varied(spy,days))issue='SPY has too few usable returns.';
  else {
   const flaggedSet=new Set(flagged);
   records.forEach(({ticker},i)=>{
    const row=series[ticker];
    if(flaggedSet.has(ticker))reasons[i]='A daily move of 50% or more needs review.';
    else if(!rowOK(row,sessions.length-1))reasons[i]='No usable series in this snapshot.';
    else {
     const count=days.filter(k=>row[k]!==null).length;
     rows[i]=row;eligible.push({i,count,ticker});
    }
   });
   // Prefer complete series. Never replace a missing return by a flat day.
   eligible.sort((a,b)=>b.count-a.count||a.ticker.localeCompare(b.ticker,'en'));
   const accepted=[spy];
   for(const {i} of eligible){
    const common=days.filter(k=>rows[i][k]!==null);
    if(common.length<MIN)reasons[i]='Fewer than 20 shared daily returns.';
    else if(!varied(rows[i],common)||common.length!==days.length&&accepted.some(row=>!varied(row,common)))
     reasons[i]='A series is constant on the shared dates.';
    else {days=common;accepted.push(rows[i]);observed.add(i)}
   }
   anchor=unit(spy,days);
   for(const i of observed)vectors[i]=unit(rows[i],days);
  }
 }
 if(issue){days=[];reasons.fill(issue)}
 const loading=records.map(({beta},i)=>observed.has(i)?dot(vectors[i],anchor):Math.max(-.8,Math.min(.8,.5*beta)));
 const raw=Array.from({length:n},()=>Array(n)),matrix=Array.from({length:n},()=>Array(n));
 let count=0;
 for(let i=0;i<n;i++)for(let j=0;j<=i;j++){
  const measured=observed.has(i)&&observed.has(j);
  const value=i===j?1:measured?dot(vectors[i],vectors[j]):loading[i]*loading[j];
  raw[i][j]=raw[j][i]=Math.max(-1,Math.min(1,value));
  matrix[i][j]=matrix[j][i]=i===j?1:KEEP*raw[i][j];
  if(measured&&i!==j)count++;
 }
 return {records,asOf,issue,source:issue?null:data.source,periods:days.map(k=>[data.sessions[k],data.sessions[k+1]]),
  observed:records.map((_,i)=>observed.has(i)),reasons,loading,raw,matrix,retained:KEEP,
  measuredPairs:count,totalPairs:n*(n-1)/2};
}

export function riskMetrics(records,w,model){
 if(!records.every(r=>r.volatility>0))return {volatility:null,independent:null};
 const x=w.map((q,i)=>q*records[i].volatility);
 return {volatility:Math.sqrt(sum(model.matrix.map((row,i)=>x[i]*dot(row,x)))),independent:Math.hypot(...x)};
}

// Bounded long-only quadratic minimization. Trade weight between the two
// feasible names with the largest marginal variance gap until the KKT test
// passes. A small holding floor preserves the Analysis transfer contract.
const last=new WeakMap();
export function minimumRisk(model,cap){
 const {records,matrix}=model,n=records.length;
 const prior=last.get(model);
 if(prior?.cap===cap)return prior.weights.slice();
 const w=records.map(()=>1/n);
 if(cap<=1/n+1e-14)return w;
 const floor=.05/n,vol=records.map(r=>r.volatility),scale=Math.max(...vol);
 const c=matrix.map((row,i)=>row.map((rho,j)=>rho*(vol[i]/scale)*(vol[j]/scale)));
 const g=c.map(row=>dot(row,w));
 for(let step=0;step<300*n;step++){
  let add=-1,remove=-1;
  for(let i=0;i<n;i++){
   if(w[i]<cap&&(add<0||g[i]<g[add]))add=i;
   if(w[i]>floor&&(remove<0||g[i]>g[remove]))remove=i;
  }
  if(add<0||remove<0||g[remove]-g[add]<=1e-12){
   last.set(model,{cap,weights:w.slice()});return w;
  }
  const amount=Math.min(cap-w[add],w[remove]-floor,(g[remove]-g[add])/(c[add][add]+c[remove][remove]-2*c[add][remove]));
  w[add]=Math.min(cap,w[add]+amount);w[remove]=Math.max(floor,w[remove]-amount);
  for(let i=0;i<n;i++)g[i]+=amount*(c[i][add]-c[i][remove]);
 }
 throw Error('The minimum did not converge. Try a different cap or weighting method.');
}
