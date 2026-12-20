// Bounded teaching calculations, independent of the private research engines.
// Values in the editor use the displayed units, not Audit decimal-return units.
const check=(ok,text)=>{if(!ok)throw Error(text)};
const sum=a=>a.reduce((s,v)=>s+v,0),mean=a=>sum(a)/a.length;
const col=(a,j)=>a.map(v=>v[j]);
const varSum=a=>{const m=mean(a);return sum(a.map(v=>(v-m)**2))};
function corr(a,b){
 const u=mean(a),v=mean(b),den=Math.sqrt(varSum(a)*varSum(b));
 check(den>1e-14,'Correlation needs two series that both vary.');
 return sum(a.map((x,i)=>(x-u)*(b[i]-v)))/den;
}
const money=n=>n.toLocaleString('en-US',{style:'currency',currency:'USD'});
const round=x=>Number(x.toFixed(4)).toLocaleString('en-US',{maximumFractionDigits:4});
export const methods={};
function define(id,name,columns,example,field,value,min,max,question,use,risk,formula,compute){
 methods[id]={id,name,columns:columns.split('|'),example,field,value,min,max,question,use,risk,formula,compute};
}
const pairs=[[1,0.6],[0,-0.4],[1,1.1],[1,-0.1],[0,0.8],[1,0.2],[0,-1.2],[1,0.5],[0,-0.6],[0,0.3],[1,0.2],[0,-0.3]];
const result=(metrics,axis,rows,reading)=>({metrics,axis,rows,reading});
define('blind','BLIND','Entry (0 or 1)|Asset return (%)',pairs,'Cost per entry (bp)',2,0,500,
 'Did the timing help?','Compare a one-period entry signal, known before each return, with the same signal shifted through every possible start. Use after defining a rule and before trusting its timing.',
 'Shifting keeps the entry pattern but wraps the last observation to the first. Persistent trends can distort this comparison. This one-period test does not estimate independent multi-day trades or certify an edge.',
 'Average the selected returns after subtracting the entry cost. Shift the signal one row at a time, keeping the number of trades fixed. Count the original shift and all ties in the upper tail.',
 (a,c)=>{
 const s=col(a,0),r=col(a,1),n=sum(s);check(r.every(x=>x>=-100),'An asset return cannot be below −100%. Enter 1% as 1.');
 check(s.every(x=>x===0||x===1)&&n>0&&n<a.length,'Enter 0 or 1 with at least one trade and one skipped period.');
 const v=a.map((_,i)=>sum(s.map((x,j)=>x*r[(j+i)%a.length]))/n-c/100);
 const count=v.filter(x=>x>=v[0]-1e-12).length;
 return result([['Original mean',v[0],'%'],['All dates',mean(r)-c/100,'%'],['As good or better',100*count/v.length,'%'],['Entries',n,'']], 'Mean per entry (%)',v.map((x,i)=>[i?'Shift '+i:'Original',x]),
 count+' of '+a.length+' alignments matched or beat the original, including itself. '+(v[0]>mean(r)-c/100+1e-12?'Timing beat the all-date average in this sample.':'Trading every date did at least as well on average.')+' A small history allows few distinct shifts.');
});
define('validation','Validation','Rule A (%)|Rule B (%)|Rule C (%)',[[2,1,-1],[1,0,2],[-2,1,0],[0,1,1],[1,-1,0],[3,2,-1],[-2,1,1],[-1,2,0]],'Rows per block',2,1,250,
 'Does the winner hold up?','Split matched returns into four consecutive blocks. Pick the best average on two blocks, then check its rank on the other two.',
 'This small combinatorial exercise uses means and six related splits. It is a diagnostic of rank reversal, not a forward trading simulation or a deflated Sharpe ratio.',
 'Use exactly four equal blocks. Evaluate all six two-block training sets. Training ties favor A, then B. Count a reversal when the selected rule is strictly below the held-out median.',
 (a,n)=>{
 check(Number.isInteger(n)&&a.length===4*n,'Use exactly four times the chosen rows per block. Adjust the field or the observations.');
 const scores=[];let weak=0;
 for(let i=0;i<4;i++)for(let j=i+1;j<4;j++){
  const avg=train=>[0,1,2].map(k=>mean(col(a.filter((v,z)=>[i,j].includes(Math.floor(z/n))===train),k)));
  const x=avg(true),y=avg(false),z=x.findIndex(v=>Math.max(...x)-v<1e-10),diff=y[z]-[...y].sort((p,q)=>p-q)[1];
  if(diff< -1e-10)weak++;
  scores.push(['Train '+(i+1)+'+'+(j+1)+' · '+('ABC'[z]),diff]);
 }
 return result([['Below median',weak,' of 6'],['Reversal rate',weak/6*100,'%'],['Rules',3,'']], 'Held-out mean less median (pp)',scores,weak+' of 6 training winners fell below the typical alternative on the other blocks. Negative bars mark these reversals. More reversals suggest a less reliable selection rule.');
});
// Intercept of an ordinary least squares fit with zero, one or two controls.
function intercept(y,cols){
 const center=mean(y),r=y.map(x=>x-center),bases=[];
 for(const c of cols){
  const m=mean(c),v=c.map(x=>x-m);let offset=m;
  for(const [u,b] of bases){
   const k=sum(v.map((x,i)=>x*u[i]))/sum(u.map(x=>x*x));offset-=k*b;
   v.forEach((x,i)=>v[i]=x-k*u[i]);
  }
  check(sum(v.map(x=>x*x))>1e-12,'Use varying, independent controls. A constant or duplicate factor makes the fit ambiguous.');
  bases.push([v,offset]);
 }
 return center-sum(bases.map(([u,b])=>b*sum(r.map((x,i)=>x*u[i]))/sum(u.map(x=>x*x))));
}
define('mirage','Mirage','Strategy (%)|Factor A (%)|Factor B (%)',[[1,1,.2],[1.4,1.2,-.3],[-.3,-.4,.6],[.4,.2,.2],[1.3,1.2,1],[-.8,-.6,.5]],'Required alpha (pp)',0,-100,100,
 'Does the apparent return depend on a factor?','Compare the estimated average unexplained return with neither factor, either factor or both. Use comparable, same-period excess returns.',
 'The intercept depends on omitted factors and outliers. These are point estimates without a significance test.',
 'Fit ordinary least squares to each subset of the two controls with an intercept. Subtract the required alpha from each intercept.',
 (a,t)=>{
 check(a.length>=4,'Supply at least four matched observations.');
 const r=[[],[1],[2],[1,2]].map((k,i)=>[['Neither','A only','B only','Both'][i],intercept(col(a,0),k.map(j=>col(a,j)))-t]);
 const lo=Math.min(...col(r,1)),hi=Math.max(...col(r,1));
 return result([['Lowest gap',lo,' pp'],['Highest gap',hi,' pp'],['Fits',4,'']], 'Intercept less hurdle (pp)',r,lo>1e-10?'Every estimate clears the selected hurdle. Test unseen periods next.':hi<=1e-10?'No specification clears the hurdle.':'The choice of factors changes whether the strategy clears the hurdle. Look for a missing exposure.');
});
define('friction','Friction','Gross edge (bp)|Order ($)|Daily volume ($)|Daily volatility (%)|Borrow (bp)',[[16,5000,2000000,2,1],[16,20000,2000000,2,1],[16,150000,2000000,2,1]],'Impact multiplier',.5,0,5,
 'How much edge survives a larger order?','Stress different order sizes against average daily dollar volume. Use a borrow cost for the holding period and a gross edge after ordinary commissions.',
 'This square-root scenario omits spread changes, partial fills and intraday timing. Enter comparable orders and volume in the same currency.',
 'Impact in basis points equals the multiplier times volatility in percent times 100 times the square root of order divided by daily volume. Subtract impact and borrow from gross edge.',
 (a,k)=>{
 const r=a.map(([g,q,v,s,b],i)=>{check(q>0&&v>0&&q<=v&&s>=0&&b>=0,'Orders must be positive and at most daily volume. Volatility and borrow must be nonnegative.');return ['Order '+(i+1)+' · '+money(q),g-k*s*100*Math.sqrt(q/v)-b]});
 const n=r.filter(x=>x[1]>1e-10).length;
 return result([['Positive net',n,' of '+r.length],['Lowest edge',Math.min(...col(r,1)),' bp']], 'After impact and borrow (bp)',r,n+' orders retain a positive estimated edge. A bar below zero means estimated trading costs exceed the stated advantage.');
});
define('ledger','Ledger / FDR','Raw p-value',[[.005],[.03],[.015],[.12],[.7]],'False discovery rate (%)',5,.01,100,
 'How many results survive a larger search?','Enter every p-value in one pre-defined family of tests. Check how many meet the Benjamini–Hochberg false discovery rate threshold.',
 'Missing trials and invalid p-values can make this optimistic. The usual guarantee requires independence or suitable positive dependence. A discovery is not a probability of profit.',
 'Sort p-values. Find the last rank i with p at most i times the target rate divided by the test count. Include every earlier rank. A positive gap is the distance below that rank’s threshold.',
 (a,t)=>{
 const p=col(a,0).sort((x,y)=>x-y);check(p.every(x=>x>=0&&x<=1),'P-values must be between zero and one.');
 let k=0;const r=p.map((x,i)=>{const d=(i+1)*t/p.length-100*x;if(d>=-1e-12)k=i+1;return ['Rank '+(i+1)+' · p '+round(x),d]});
 return result([['Discoveries',k,' of '+p.length],['Largest accepted p',k?p[k-1]:null,'']], 'Rank threshold less p (pp)',r,k?'Ranks 1 through '+k+' qualify together, even if an earlier bar is negative. Repeat with the full trial ledger.':'No rank qualifies at this target. Recheck that every test in the family was included.');
});
define('breakthrough','Breakthrough','Volatility (%)|Evidence retained (%)',[[12,90],[20,30],[10,60]],'Evidence weight (%)',100,0,100,
 'How sensitive is allocation to uncertain evidence?','Compare inverse-volatility weights with weights reduced by an explicit confidence assumption for each sleeve.',
 'The retained percentage is your scenario, not a fitted probability. This example omits correlations, leverage and trading costs.',
 'Start at one divided by volatility. Scale by one minus the evidence weight times the discarded fraction. Normalize both sets to 100%.',
 (a,t)=>{
 check(a.every(([v,e])=>v>=.001&&e>=0&&e<=100),'Use volatility of at least 0.001% and retained evidence from 0 to 100%.');
 const base=a.map(([v])=>1/v),adj=a.map(([,e],i)=>base[i]*(1-t/100*(1-e/100)));
 const b=sum(base),d=sum(adj);check(d>0,'At least one sleeve must retain some weight.');
 const r=adj.map((v,i)=>['Sleeve '+(i+1)+' · from '+round(base[i]/b*100)+'%',100*v/d]);
 return result([['Largest weight',Math.max(...col(r,1)),'%'],['One-way shift',sum(r.map((v,i)=>Math.abs(v[1]-100*base[i]/b)))/2,' pp']], 'Adjusted portfolio weight (%)',r,'Larger bars receive more of the illustrative budget. Compare the new weights with their starting labels. A change comes from the evidence assumptions alone.');
});
define('sleevemap','SleeveMap','Sleeve A (%)|Sleeve B (%)|Market (%)',[[1,.9,.8],[-1,-.8,-.95],[.3,.1,.3],[1.2,1,.8],[-.6,-.7,-.3],[.7,.9,1]],'Weight in A (%)',50,0,100,
 'Do the sleeves diversify each other?','Use matched periods to compare two sleeves and their linear exposure to a market factor.',
 'An effective count near one suggests common movement. Correlations can change quickly. R² is an in-sample fit and does not identify the cause.',
 'The effective rank uses the two correlation eigenvalues and equals 2 divided by 1 plus squared correlation. Market R² is squared correlation with the weighted return.',
 (a,w)=>{
 const x=col(a,0),y=col(a,1),c=corr(x,y),b=a.map(([u,v])=>(w*u+(100-w)*v)/100),market=corr(b,col(a,2));
 return result([['Correlation',c,''],['Effective rank',2/(1+c*c),' of 2'],['Market R²',100*market*market,'%']], 'Weighted return (%)',b.map((v,i)=>['Period '+(i+1),v]),'The market explains '+round(100*market*market)+'% of the variation in the combined series. Strong negative correlation can reduce portfolio risk while still giving a low effective rank.');
});
define('stress','Stress','Strategy (%)|Prior signal (%)',[[1,.2],[-1,-.5],[.5,-.3],[.2,.8],[-.7,.1],[1.3,.4]],'Signal threshold (%)',0,-100,100,
 'What happens if you filter or invert the signal?','Use a signal already known before each return. Below the threshold, stand aside or reverse the position.',
 'Using same-day information creates hindsight. Cash earns zero, inversion is frictionless, and the figures are arithmetic period averages.',
 'Compare the unaltered mean with the mean after replacing returns below the threshold by zero or by their negative.',
 (a,t)=>{
 const below=a.filter(r=>r[1]<t).length,raw=mean(col(a,0)),filter=mean(a.map(([r,s])=>s<t?0:r)),flip=mean(a.map(([r,s])=>s<t?-r:r));
 return result([['Below threshold',below,' of '+a.length],['Change with filter',filter-raw,' pp']], 'Mean return per period (%)',[['Original',raw],['Filtered',filter],['Inverted below',flip]],below+' periods triggered the rule. A higher bar is a better average on this sample. Test delayed signals before attributing the change to prediction.');
});
define('lookahead','Lookahead bias check','As known then|After full rerun',[[0,0],[1,1],[0,1],[-1,-1],[.5,.5]],'Allowed absolute error',0,0,100,
 'Did any historical decision change?','For each date enter the output of your rule using only that prefix and the output for the same date after adding later rows.',
 'The check compares supplied decisions. It cannot rerun an uploaded strategy or detect a leak present in both files. Revisions can also explain differences.',
 'Subtract the original decision from its later value. Flag a row when the absolute difference exceeds the chosen tolerance.',
 (a,t)=>{
 const r=a.map(([x,y],i)=>['Decision '+(i+1),y-x]),bad=r.filter(v=>Math.abs(v[1])>t+1e-12);
 return result([['Changed rows',bad.length,' of '+a.length],['Largest change',Math.max(...r.map(x=>Math.abs(x[1]))),'']], 'Revised less original',r,bad.length?bad[0][0]+' is the first discrepancy. Check what became available later and whether the code used it.':'All supplied decisions agree within tolerance. Check inputs for leakage as well.');
});
define('budget','Parameter budget','Independent trades|Free parameters',[[150,2],[150,4],[150,10]],'Trades per parameter target',50,1,10000,
 'How much evidence supports each setting?','Count independent decisions and adjustable parameters for each version. Include settings chosen after inspecting the results.',
 'The target is a user-selected heuristic. Counting overlapping bars as separate trades inflates support.',
 'Divide independent trade count by adjustable parameter count. Compare each ratio with the selected target.',
 (a,t)=>{
 check(a.flat().every(n=>Number.isInteger(n)&&n>0),'Use positive whole counts for trades and parameters.');
 const r=a.map(([n,k],i)=>['Version '+(i+1),n/k]),count=r.filter(v=>v[1]<t).length;
 return result([['Below target',count,' of '+a.length],['Lowest ratio',Math.min(...col(r,1)),'']], 'Trades per parameter',r,count+' versions fall below your target. Reduce discretionary choices or obtain more independent observations before relying on a thin sample.');
});
define('plateau','Plateau score','Score at adjacent setting',[[.2],[.55],[.79],[.81],[.76],[.2]],'Allowed drop from peak',.1,0,10000,
 'Is the best setting an isolated peak?','Enter an ordered, evenly spaced sweep where higher scores are better. Move along the sequence to inspect the neighbors of the strongest result.',
 'One sweep cannot show robustness across all parameter combinations. A ridge touching the end may extend outside the tested range.',
 'Find the first maximum. Expand left and right while each adjacent score is within the allowed absolute drop. Divide this contiguous width by the total number of settings.',
 (a,t)=>{
 const x=col(a,0),peak=Math.max(...x),i=x.indexOf(peak);let l=i,h=i;
 while(l>0&&x[l-1]>=peak-t-1e-12)l--;while(h<x.length-1&&x[h+1]>=peak-t-1e-12)h++;
 return result([['Peak setting',i+1,''],['Width',h-l+1,' of '+x.length],['Plateau share',100*(h-l+1)/x.length,'%']], 'Score by setting',x.map((v,j)=>['Setting '+(j+1),v]),'Settings '+(l+1)+' through '+(h+1)+' form the contiguous band around the peak. A narrow band merits more out-of-sample testing.');
});
define('economic','Profit after costs','Gross edge ($)|Costs ($)',[[16,8],[12,5],[18,15],[-2,3]],'Minimum net per trade ($)',5,0,1000000,
 'Is the advantage large enough to matter?','Set the minimum worthwhile dollar gain in advance. Compare it with the equal-weight average after transaction costs.',
 'A profitable average can hide large losses. This calculation does not estimate uncertainty or make a position-sizing recommendation.',
 'Subtract all-in costs from each gross result, average the net values and compare with the chosen hurdle.',
 (a,t)=>{
 check(a.every(v=>v[1]>=0),'Costs cannot be negative.');
 const r=a.map(([x,c],i)=>['Trade '+(i+1),x-c]),v=mean(col(r,1));
 return result([['Mean net',v,' USD'],['Above hurdle',v-t,' USD']], 'Net result ($)',r,'The average trade earns '+money(v)+' after costs. It '+(v>=t?'meets':'falls short of')+' the '+money(t)+' hurdle. Negative bars are losing trades.');
});
define('haircut','Sharpe haircut','Annualized Sharpe|Years observed',[[.43,5],[.9,5],[1.6,5]],'Trials searched',50,1,1000000,
 'How much of the score could selection explain?','Compare observed annualized Sharpe ratios after an illustrative allowance for searching across many independent alternatives.',
 'This simple Gaussian noise allowance assumes independent years and zero true skill. It is not a Harvey–Liu haircut, a deflated Sharpe ratio or a probability of success.',
 'Subtract the square root of twice the natural logarithm of trials divided by years. Retain negative results. One trial has zero adjustment.',
 (a,t)=>{
 check(Number.isInteger(t)&&a.every(v=>v[1]>0&&v[1]<=500),'Use whole trials and positive histories of at most 500 years.');
 const r=a.map(([v,n],i)=>['Rule '+(i+1)+' · from '+round(v),v-Math.sqrt(2*Math.log(t)/n)]);
 return result([['Above zero',r.filter(x=>x[1]>0).length,' of '+r.length],['Best adjusted score',Math.max(...col(r,1)),'']], 'Adjusted Sharpe scenario',r,'After the search allowance, '+r.filter(x=>x[1]>0).length+' scores remain positive. Compare with a single trial to see how the assumption changes the result.');
});
define('encompassing','Encompassing','Actual (%)|Forecast A (%)|Forecast B (%)',[[1,.2,.8],[-.4,.1,-.3],[.6,.7,.4],[-.2,-.3,-.5]],'Forecast B weight (%)',50,0,100,
 'Does the second forecast improve the first?','Compare held-out forecasts for the same dated outcome. Choose a blend in advance and measure its errors against forecast A.',
 'This is a forecast comparison without a formal encompassing significance test. Searching for the blend on these same dates biases the result.',
 'Subtract squared blend error from squared A error for each date. Positive values mean that adding B reduced error. Compare root mean squared errors across all dates.',
 (a,t)=>{
 const x=a.map(([y,u])=>(y-u)**2),z=a.map(([y,u,v])=>(y-((100-t)*u+t*v)/100)**2),r=x.map((v,i)=>['Period '+(i+1),v-z[i]]);
 return result([['A error',Math.sqrt(mean(x)),' pp'],['Blend error',Math.sqrt(mean(z)),' pp']], 'Squared error reduction (pp²)',r,Math.abs(mean(x)-mean(z))<1e-12?'The two errors match on average.':(mean(z)<mean(x)?'The blend reduced':'The blend increased')+' average squared error. Check whether the result depends on a single large miss.');
});
define('monotone','Monotone bar','Trial count|Estimated hurdle',[[1,.1],[5,.5],[15,.35],[50,.8],[65,.75]],'Predeclared minimum',.25,0,10000,
 'Can more searches lower the hurdle?','Enter successive trial counts and the hurdle estimated at each checkpoint. Compare the raw estimate with a floor that cannot fall.',
 'This is a policy demonstration. A supplied ledger cannot establish that every trial was recorded or that the floor was chosen before testing.',
 'At each checkpoint keep the largest of the predeclared minimum and every hurdle observed so far.',
 (a,t)=>{
 check(a.every(([n,v],i)=>Number.isInteger(n)&&n>0&&v>=0&&(!i||n>a[i-1][0])),'Use increasing whole trial counts and nonnegative estimates.');
 let high=t,hits=0;const r=a.map(([n,v])=>{high=Math.max(high,v);if(high>v)hits++;return [n+' trials · raw '+round(v),high]});
 return result([['Final hurdle',high,''],['Raised above raw',hits,' times']], 'Enforced hurdle',r,'The rule retained a higher hurdle at '+hits+' checkpoints. Deleting prior trials would change this comparison.');
});
define('attribution','Attribution','Baseline (%)|Universe changed (%)|Signal changed (%)|Sized (%)',[[.2,.3,.7,.5],[-.3,-.1,-.4,-.2],[.5,.5,.7,.9],[.1,.3,.2,.15]],'Cost per period (bp)',3,0,10000,
 'Which decision added the return?','Supply matched returns at four successive stages. Change only one component at each step and use the same periods throughout.',
 'Interactions are assigned in the order shown. Reversing the order can change the contribution of each decision. These arithmetic means do not compound.',
 'Subtract consecutive stage averages. Deduct the cost once at the end. The changes sum to the final net mean less the baseline.',
 (a,t)=>{
 const m=[0,1,2,3].map(i=>mean(col(a,i))),r=[['Universe',m[1]-m[0]],['Signal',m[2]-m[1]],['Sizing',m[3]-m[2]],['Cost',-t/100]];
 return result([['Baseline',m[0],'%'],['Net result',m[3]-t/100,'%'],['Change',sum(col(r,1)),' pp']], 'Incremental mean (pp)',r,'The largest absolute change came from '+r.slice().sort((x,y)=>Math.abs(y[1])-Math.abs(x[1]))[0][0].toLowerCase()+'. Check the same decision in a different order before treating it as a separate source of return.');
});
export function run(id,rows,value){
 check(Object.hasOwn(methods,id),'Unknown method.');
 const m=methods[id];
 check(Array.isArray(rows)&&rows.length>=2&&rows.length<=1000,'Supply 2 to 1,000 observations.');
 check(rows.every(r=>Array.isArray(r)&&r.length===m.columns.length&&r.every(x=>Number.isFinite(x)&&Math.abs(x)<=1e9)),'Match the listed columns. Use finite values between −1 billion and 1 billion.');
 check(Number.isFinite(value)&&value>=m.min&&value<=m.max,'Use a setting between '+m.min+' and '+m.max+'.');
 const out=m.compute(rows,value);
 check(out.metrics.every(m=>m[1]===null||Number.isFinite(m[1]))&&out.rows.every(r=>Number.isFinite(r[1])),'Calculation outside supported range.');
 return out;
}
export function parse(text){
 check(typeof text==='string'&&text.length<=150000,'Use up to 150,000 characters.');
 return text.trim().split(/\r?\n/).map((line,i)=>line.split(/[,\t]/).map(cell=>{
  const s=cell.trim();check(/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[Ee][+-]?\d+)?$/.test(s),'Check row '+(i+1)+'. Enter numbers without headers, currency or percent signs.');
  return Number(s);
 }));
}
