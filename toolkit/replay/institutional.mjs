// Frozen, invented cases. No account, provider feed or agreement is implied.
export const institutional=(()=>{
 const catalog={},group='Institutional review';
 const usd=v=>(v<-.005?'−':'')+'$'+Math.abs(v).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
 const sum=a=>a.reduce((s,v)=>s+v,0);
 const field=(label,value,min,max,step=1)=>({label,value,min,max,step});
 const choice=(label,value,choices)=>({...field(label,value,0,choices.length-1),choices});
 const total=(rows,j)=>sum(rows.map(r=>r[j]));
 const output=(table,stats,x,y)=>({table,stats,path:table.map(r=>({label:String(r[0]),a:r[x],b:r[y]}))});
 function register(id,name,params,fixture,axes,metrics,units,columns,lesson,examples,compute,explain){
  const [question,what,when,risk,chart,basis]=lesson,[title,...lines]=axes.split('|');
  const guide={question,what,when,risk,chart,basis,examples,metrics:metrics.split('|'),units:units.split('|'),headings:columns.split('|'),percents:[],explain};
  catalog[id]={name,group,kind:'lab',title,lines,params,guide,fixture,dataset:'institutional/1',compute:t=>compute(t,fixture)};
 }
 register('cascade','Margin cascade',{
  cash:field('Opening cash ($)',9000,0,100000,500),cut:field('Collateral haircut (%)',12,0,50),scale:field('Shock scale (%)',100,0,200,5),
  fail:choice('Cash due on day two',1,['Arrives on time','Arrives on day four','Never arrives'])},
 {days:['Mon','Tue','Wed','Thu','Fri'],collateral:[100,98,95,90,93],variation:[2000,6000,10500,8500,-3000],receipt:7500,
  pledged:100000,secured:88000,inventory:[['Bills',12000,1],['Bonds',14000,8]]},
 'Cash available against daily calls ($)|Available before sales|Cash due','Peak gap ($)|Assets sold ($)|Unpaid at close ($)|First gap day',
 'usd|usd|usd|scalar','Day|Collateral $|Eligible $|Top-up Δ|Variation $|Receipt $|Available $|Due $|Gap $|Bills sold $|Bonds sold $|Sale cash $|Cash left $|Arrears $',[
 'When does a margin call force a sale?',
 'A lender counts only part of pledged collateral. A fall in value can require an extra cash deposit at the same time that a trading loss requires payment.',
 'Compare a late settlement with an on-time receipt. A solvent portfolio can run out of usable cash before the money arrives.',
 'These sales assume immediate execution. Real buyers can demand larger discounts, and an unpaid call can trigger termination before the next day.',
 'When gold falls below the dashed line, the desk must sell assets or leave a bill unpaid. Follow the ledger from bills to bonds. A recovery can release cash but cannot undo a sale.',
 'One fictional week starting 3 March 2025. At 16:00 UTC, haircut the repriced $100,000 pledge against $88,000 secured debt. Only the change in required top-up moves cash. Net same-day variation and bring forward arrears. The $7,500 receipt may fail. Sell up to $12,000 of bills at a 1% discount, then $14,000 of bonds at 8%. Fractional sales are allowed. First gap day counts from Monday.'],
 [['On time',{fail:0,cash:9000}],['Failed receipt',{fail:2,cash:1000}],['Cash buffer',{fail:0,cash:50000}]],
 (t,f)=>{
  let cash=t.cash,arrears=0,posted=0;
  const inventory=f.inventory.map(a=>a[1]);
  const table=f.days.map((day,i)=>{
   const pledge=f.pledged*(1+(f.collateral[i]-100)*t.scale/10000),eligible=pledge*(1-t.cut/100);
   const need=Math.max(0,f.secured-eligible),delta=need-posted,vm=f.variation[i]*t.scale/100;
   posted=need;
   const receipt=i===[1,3,-1][t.fail]?f.receipt:0;
   const available=cash+receipt+Math.max(0,-delta-vm),due=arrears+Math.max(0,delta+vm);
   const gap=Math.max(0,due-available);let proceeds=0;
   const sold=f.inventory.map(([,_,discount],j)=>{
    const rate=1-discount/100,qty=Math.min(inventory[j],Math.max(0,gap-proceeds)/rate);
    proceeds+=qty*rate;inventory[j]-=qty;return qty;
   });
   const balance=available+proceeds-due;
   cash=Math.max(0,balance);arrears=Math.max(0,-balance);
   return [day,pledge,eligible,delta,vm,receipt,available,due,gap,...sold,proceeds,cash,arrears];
  });
  const first=table.findIndex(r=>r[8]>.00001);
  return output(table,[Math.max(...table.map(r=>r[8])),total(table,9)+total(table,10),arrears,first<0?null:first+1],6,7);
 },({stats:[gap,sold,left,first],table})=>'The largest cash gap was '+usd(gap)+'. Sales used '+usd(sold)+' of face value. '+(first===null?'Cash covered every call. Try delaying the receipt to see how timing changes the cushion.':
 'The first shortfall came on '+table[first-1][0]+'. '+(left>.005?'Cash is still owed after the final close. The sale inventory was insufficient.':table.some(r=>r[13]>.005)?'Some payments were late even though the final balance cleared.':'Discounts mean more face value must be sold than the cash raised.')));
 register('netting','Counterparty concentration',{
  move:field('Market move (%)',10,-30,30,5),cut:field('Collateral haircut (%)',20,0,100,5),
  state:choice('North A agreement',0,['Confirmed','Disputed','Missing'])},
 // group, entity, agreement, status, positive mark, payable, sensitivity per 1%, collateral
 {sets:[['North','N1','A','Confirmed',90000,70000,800,18000],['North','N2','B','Disputed',32000,44000,-400,12000],
 ['East','E1','C','Confirmed',46000,21000,-900,15000],['East','E1','D','Missing',16000,35000,400,10000],
 ['West','W1','E','Confirmed',31000,9000,500,8000],['West','W1','F','Confirmed',8000,30000,150,5000]]},
 'Exposure by legal group ($)|After permitted offsets|Gross positive marks','Total exposure ($)|Gross marks ($)|Largest share (%)|Blocked sets',
 'usd|usd|scalar|scalar','Set|Group|Entity|Status|Positive $|Payable $|Eligible collateral $|Net exposure $|Group net $|Group gross $',[
 'How much depends on one counterparty group?',
 'A payable can reduce a receivable only within the same confirmed legal agreement. Add the remaining exposures across entities to see group concentration.',
 'Use this before treating two trades with related companies as protection against each other.',
 'A shared parent does not establish a legal right to offset. Disputed and missing sets receive no offset or collateral benefit. Actual enforceability requires legal review.',
 'Each point represents a group, not a date. The gap between gross and net shows the benefit of confirmed agreements. Check the ledger for a second set with the same entity.',
 'Fictional marks as of 3 March 2025 at 16:00 UTC. Apply the move to the first trade in each set. The second trade is a fixed payable. Haircut posted collateral inside each confirmed set and floor exposure at zero before group aggregation. Group totals repeat on their member rows.'],
 [['Confirmed',{state:0,cut:0}],['Disputed',{state:1,cut:20}],['No collateral credit',{state:2,cut:100}]],
 (t,f)=>{
  const table=f.sets.map(([g,e,k,s,a,b,d,c],i)=>{
   const status=i?s:['Confirmed','Disputed','Missing'][t.state],confirmed=status==='Confirmed';
   const mark=a+d*t.move,positive=Math.max(0,mark),debt=b+Math.max(0,-mark);
   const allowed=confirmed?c*(1-t.cut/100):0;
   return [k,g,e,status,positive,debt,allowed,Math.max(0,positive-allowed-(confirmed?debt:0))];
  });
  const path=['North','East','West'].map(label=>{
   const rows=table.filter(r=>r[1]===label),a=total(rows,7),b=total(rows,4);
   for(const row of rows)row.push(a,b);
   return {label,a,b};
  });
  const net=total(table,7);
  return {table,path,stats:[net,total(table,4),100*Math.max(...path.map(r=>r.a))/net,table.filter(r=>r[3]!=='Confirmed').length]};
 },({stats:[net,gross,share,n],path})=>'Permitted exposure is '+usd(net)+' against '+usd(gross)+' in gross claims. '+path.reduce((p,q)=>q.a>p.a?q:p).label+' accounts for '+share.toFixed(1)+'% of the total. '+n+' sets have unresolved terms. Combining them with confirmed trades would understate risk.');
 register('valuation','Independent valuation',{
  shift:field('Review yield shift (bp)',35,-150,150,5),reserve:field('Review adjustment ($)',125,-500,500,25),
  limit:field('Review threshold ($)',300,0,5000,50)},
 {clock:'2025-03-03T16:00:00Z',quotes:[[1,10000,3],[2,12000,3.25],[3,15000,3.5],[5,18000,4],[7,25000,4.25],[10,20000,4.5]]},
 'Zero-coupon values by maturity ($)|Review value|Desk value','Review total ($)|Desk total ($)|Break ($)|Unexplained ($)',
 'usd|usd|usd|usd','Years|Face $|Desk yield %|Review yield %|Desk $|Input Δ|Model Δ|Residual Δ|Review $|Break $',[
 'Why did two values disagree at the same close?',
 'Reprice the same future payments using the desk yield, then the review yield, then a different compounding convention. Keep any unexplained adjustment visible.',
 'Use the breakdown when an independent mark differs from the book. A changed discount rate and a changed formula need different follow-up.',
 'This is a controlled two-model comparison. A small net gap can hide offsetting errors. The adjustment has no verified explanation and must be reviewed separately.',
 'Read across maturities. A lower gold point means the reviewer assigned less value to that future payment. The ledger separates yield effects, formula changes and the unexplained balance.',
 'Same fictional USD cash flows and 3 March 2025 16:00 UTC cutoff. Desk v1 discounts annually. Review v1 uses continuous compounding after a parallel yield shock. Allocate the manual residual by face value. Flag an absolute portfolio break strictly above the threshold or any nonzero residual.'],
 [['Same yield',{shift:0,reserve:0}],['Higher yield',{shift:100,reserve:0}],['Unexplained mark',{shift:0,reserve:450}]],
 (t,f)=>{
  const table=f.quotes.map(([y,face,r])=>{
   const u=r+t.shift/100,desk=face/(1+r/100)**y,reprice=face/(1+u/100)**y;
   const model=face*Math.exp(-u*y/100),residual=t.reserve*face/total(f.quotes,1),review=model+residual;
   return [y,face,r,u,desk,reprice-desk,model-reprice,residual,review,review-desk];
  });
  return output(table,[total(table,8),total(table,4),total(table,9),total(table,7)],8,4);
 },({stats:[a,b,d,r],table},t)=>'Review value is '+usd(a)+' versus '+usd(b)+' on the desk. The rate change contributes '+usd(total(table,5))+' and compounding adds '+usd(total(table,6))+'. '+(Math.abs(d)>t.limit?'The break exceeds the review threshold. ':'The net break is within the threshold. ')+(r?'Resolve the manual adjustment before sign-off.':'There is no unexplained adjustment.'));
 register('release','Research change audit',{
  fee:field('New trading cost (bp)',12,0,100),cut:field('New entry score',50,20,80,5),
  patch:choice('Use revised returns',1,['Original file','Revised file'])},
 {clock:'2025-03-10T21:00:00Z',versions:['signals/1','signals/2'],rows:[['03-03',44,80,0],['03-04',64,-50,-20],['03-05',35,30,0],['03-06',57,110,0],['03-07',31,-95,40],['03-10',75,20,-15]]},
 'Cumulative return on fixed capital (bp)|Candidate release|Original release','Candidate (bp)|Original (bp)|Change (bp)|Unexplained (bp)',
 'scalar|scalar|scalar|scalar','Date|Score|First bp|Revised bp|Original bp|Data Δ|Code Δ|Cost Δ|Candidate bp|New total|Old total',[
 'Did the model improve, or did the inputs change?',
 'Run two versions on the same six dates. Change the return vintage first, the entry rule second and trading costs last. Each step has its own contribution.',
 'Use this when a revised research result needs to be reproduced and explained before anyone accepts the update.',
 'The order of changes matters when inputs interact. These six invented observations cannot establish better future performance. Revisions are hindsight.',
 'A widening gap between cumulative lines shows when the releases diverged. Read the data, code and cost columns on those dates to locate the cause.',
 'Locked March 2025 panel. Version one buys at scores of 40 or higher and pays 5 bp per active day. Version two changes the score threshold and cost. Each position opens and closes that day. One basis point is 0.01 percentage point. No compounding.'],
 [['Reproduce original',{fee:5,cut:40,patch:0}],['Data change only',{fee:5,cut:40,patch:1}],['Cost change only',{fee:25,cut:40,patch:0}]],
 (t,f)=>{
  let a=0,b=0;
  const table=f.rows.map(([day,s,r,d])=>{
   const revised=r+t.patch*d,old=s>=40?r-5:0,data=s>=40?revised-5:0,code=s>=t.cut?revised-5:0,current=s>=t.cut?revised-t.fee:0;
   return [day,s,r,revised,old,data-old,code-data,current-code,current,a+=current,b+=old];
  });
  return output(table,[a,b,a-b,a-b-total(table,5)-total(table,6)-total(table,7)],9,10);
 },({stats:[a,b],table})=>'The candidate earned '+a+' bp and the original earned '+b+' bp. Data revisions explain '+total(table,5)+' bp, the rule change '+total(table,6)+' bp and trading costs '+total(table,7)+' bp. '+(a===b?'The totals match. Check the daily paths for offsetting changes.':'Reproduce each contribution before attributing the difference to model quality.'));
 register('settlement','Cross-currency settlement',{
  cash:field('Opening USD',9000,0,80000,500),fx:field('USD per euro',1.1,.8,1.5,.01),
  cut:field('Bond haircut (%)',10,0,50),delay:choice('EUR receipt',1,['On Tuesday','On Thursday','Fails']),
  lag:choice('Bond sale cash',1,['Same day','Next business day']),grace:field('Days before closeout',2,1,5)},
 {days:['Mon','Tue','Wed','Thu','Fri'],calls:[5500,12500,4000,6500,2000],eur:16000,
  bonds:22,lot:1000,discount:2,fxFee:50,marks:[100,99,95,90,96],pledge:20000,loan:18000},
 'Cash at the cutoff and payments due (USD)|Settled cash|Due including arrears',
 'Peak unpaid ($)|Sale proceeds pending ($)|Bonds sold (lots)|Closeout day','usd|usd|scalar|scalar',
 'Day|EUR received|USD converted|Eligible pledge $|Top-up Δ|New call $|Prior sales settled $|Lots sold|Cash at cutoff $|Due $|Closing cash $|Arrears $|Pending $|State',[
 'Can an asset sale arrive too late to meet a call?',
 'A desk owes dollars but expects euros. It can sell bonds in whole lots. The buyer may send the dollars a day later, after the payment deadline.',
 'Compare a delayed currency receipt with a failed one. Then switch only the bond settlement time. A loss of access to cash can force a closeout even if assets cover the debt.',
 'Closeout freezes this example at the first breach of its grace period. Later receipts and liquidation recoveries are excluded. Pending sales can still be exposed to buyer failure.',
 'Gold below the dashed line means the desk missed a cutoff. A sale moves the line only when its proceeds settle. A short path ends at closeout. Check the pending column before counting cash twice.',
 'Five March 2025 business days. Receive €16,000 once, convert at USD per euro less 50 bp, then revalue a $20,000 pledge against an $18,000 loan. Pay the change in top-up plus the daily call and arrears. Sell the minimum whole $1,000 lots from 22 unpledged bonds at a 2% discount, with no second sale that day. Record the 16:00 UTC shortfall. Consecutive unpaid closes trigger termination. First day is Monday.'],
 [['Both settle today',{delay:0,lag:0,grace:2}],['No euros',{delay:2,lag:1,grace:2}],['Strict cutoff',{delay:1,lag:1,grace:1}]],
 (t,f)=>{
  let cash=t.cash,arrears=0,pending=0,posted=0,lots=f.bonds,late=0,stop=null;
  const table=[],quote=f.lot*(1-f.discount/100);
  for(const [j,day] of f.days.entries()){
   const eur=j===[1,3,-1][t.delay]?f.eur:0,receipt=eur*t.fx*(1-f.fxFee/10000);
   const eligible=f.pledge*f.marks[j]/100*(1-t.cut/100),top=Math.max(0,f.loan-eligible),change=top-posted;
   posted=top;
   const carried=pending,due=arrears+f.calls[j]+change,before=cash+carried+receipt;
   const sold=Math.min(lots,Math.max(0,Math.ceil((due-before-1e-8)/quote)));
   lots-=sold;pending=t.lag?sold*quote:0;
   const available=before+(t.lag?0:sold*quote),diff=available-due;
   cash=Math.max(0,diff);arrears=diff< -1e-8?-diff:0;late=arrears?late+1:0;
   if(late>=t.grace)stop=j+1;
   table.push([day,eur,receipt,eligible,change,f.calls[j],carried,sold,available,due,cash,arrears,pending,stop?'Closeout':late?'Unpaid':'Clear']);
   if(stop)break;
  }
  return output(table,[Math.max(...table.map(r=>r[11])),pending,f.bonds-lots,stop],8,9);
 },({stats:[peak,pending,sold,stop],table})=>'The largest missed payment was '+usd(peak)+'. Pending sales at the last cutoff total '+usd(pending)+'. '+(stop?'Closeout on '+table.at(-1)[0]+' stops the path. Later receipts cannot cure an earlier termination.':peak?'The desk missed a cutoff but stayed inside the grace period.':'Every bill cleared on time. Try a one-day settlement delay.')+' The desk sold '+sold+' whole lots.');
 register('prepayment','Mortgage cash flows',{
  coupon:field('Mortgage coupon (%)',6,0,12,.25),market:field('Refinancing rate (%)',4.5,0,12,.25),
  speed:field('Base annual prepayment (%)',6,0,40),age:field('Pool age (months)',12,0,60),
  shock:field('Rate shift after month 6 (bp)',100,-300,300,25),fee:field('Servicing fee (bp)',25,0,100,5)},
 {face:100000,term:120,months:12,slope:6,cap:60,ramp:30},
 'Mortgage principal remaining ($)|With early payments|Scheduled only',
 'Early principal ($)|Interest forgone ($)|End balance ($)|Investor cash ($)','usd|usd|usd|usd',
 'Month|Opening $|Refi rate %|Annual speed %|Monthly speed %|Gross interest $|Scheduled $|Prepayment $|Service $|Investor cash $|Closing $|Scheduled only $',[
 'How much future interest disappears when borrowers refinance?',
 'A pool of fixed-rate mortgages returns principal every month. Some borrowers also pay early. That cash arrives sooner, leaving a smaller balance to earn future interest.',
 'Change the refinancing rate after six months. Compare early principal and the interest lost against the same loans with scheduled payments only.',
 'A faster return of principal can hurt if reinvestment rates have fallen. The rate response is an invented rule. Borrower mix, defaults, delayed remittances and house prices can change the outcome.',
 'The gap between the two balances shows how much less principal remains after early payments and the resulting change in scheduled payments. Check month seven for the rate shock. The gap is not an investment loss.',
 'Start with $100,000 and 120 months remaining. Recalculate level payments on the surviving balance each month. Annual speed is the base plus six points per positive coupon minus refinancing rate point, capped at 60%, multiplied by age divided by 30 up to one. Floor refinancing rates at zero. Apply the equivalent monthly speed after scheduled principal. Service is capped at gross interest. Compare gross interest for 12 months. No sale price or reinvestment.'],
 [['No early pay',{speed:0,market:12,shock:0}],['Refinancing wave',{age:30,market:6,shock:-300}],['Rates rebound',{age:30,market:3,shock:300}]],
 (t,f)=>{
  const r=t.coupon/1200,table=[];
  let balance=f.face,scheduled=f.face,missed=0;
  for(let m=1;m<=f.months;m++){
   const market=Math.max(0,t.market+(m>6?t.shock/100:0));
   const annual=Math.min(f.cap,t.speed+f.slope*Math.max(0,t.coupon-market))*Math.min(1,(t.age+m)/f.ramp);
   const monthly=1-(1-annual/100)**(1/12),n=f.term-m+1;
   const portion=r?r/Math.expm1(n*Math.log1p(r)):1/n;
   const principal=balance*portion,interest=balance*r,extra=(balance-principal)*monthly;
   const service=Math.min(interest,balance*t.fee/120000),paid=principal+interest+extra-service;
   missed+=(scheduled-balance)*r;
   scheduled*=1-portion;
   const end=balance-principal-extra;
   table.push([m,balance,market,annual,monthly*100,interest,principal,extra,service,paid,end,scheduled]);
   balance=end;
  }
  return output(table,[total(table,7),Math.max(0,missed),balance,total(table,9)],10,11);
 },({stats:[early,lost,end,cash]})=>'Early principal totals '+usd(early)+'. Gross interest forgone is '+usd(lost)+'. '+(early>.005?'The earlier cash must earn a new return elsewhere.':'No borrower prepays in this path. The scheduled balances match.')+' The remaining balance is '+usd(end)+' after '+usd(cash)+' of investor cash.');
 // A two-regime mixture preserves each name's default probability while
 // making pairwise dependence explicit. No curve fitting to market data.
 register('dependence','Credit hedge sensitivity',{
  probability:field('Default probability (%)',8,2,30),recovery:field('Recovery (%)',40,0,100,5),
  evidence:choice('Pair observations',1,['Independent','Moderate clustering','Strong clustering']),
  hedge:field('Fixed index hedge (%)',50,0,150,5),prior:field('Names already lost',1,0,5)},
 {pool:20,face:100000,first:3,last:10,pairs:[[1000,200,40],[1000,200,80],[1000,200,136]],bump:.005},
 'Expected loss sensitivity ($ per percentage point)|Tranche|Fixed index hedge',
 'Expected slice loss ($)|Hedge payout ($)|Pair correlation (%)|Local hedge (%)','usd|usd|scalar|scalar',
 'Default %|Pair correlation %|Prior pool loss $|Prior slice loss $|Future slice loss $|Future pool loss $|Hedge payout $|Slice sensitivity $|Hedge sensitivity $|Local hedge %',[
 'How much credit protection offsets the next change in default risk?',
 'A loss slice absorbs only the portion between two thresholds. A broad index pays on all covered losses. Its best matching size can change after a default or when issuers fail together.',
 'Compare different levels of default clustering at the same individual default probability. Then change the number of names already lost. Read the hedge percentage as a local sensitivity match.',
 'The pair samples are invented. Matching sensitivity does not cancel existing losses, jumps or spread risk. This one-period example omits discounting and premiums. An exhausted slice cannot absorb more losses.',
 'The horizontal axis changes default probability. Gold above the dashed hedge means expected slice loss is rising faster than protection. A zero local hedge can mean the slice is exhausted. An undefined hedge means the index has no loss sensitivity.',
 'Twenty equal names share $100,000. The slice covers 3% to 10% of initial face. Each fictional panel gives pair count, defaults on each side and joint defaults. Estimate indicator correlation as excess joint frequency divided by marginal variance. Mix a common all-or-none event with independent defaults using this weight. Apply one recovery to prior and new defaults. Revalue survivors half a percentage point above and below each point. Divide the change in expected slice loss by the change in full index loss. Exclude prior payouts.'],
 [['No clustering',{evidence:0,prior:0}],['Clustered defaults',{evidence:2,prior:1}],['Slice exhausted',{prior:5,recovery:20}]],
 (t,f)=>{
  const [n,d,j]=f.pairs[t.evidence],q=d/n,corr=(j/n-q*q)/(q*(1-q));
  const rho=Math.max(0,corr),left=f.pool-t.prior,unit=f.face*(1-t.recovery/100)/f.pool;
  const slice=v=>Math.max(0,Math.min(v,f.face*f.last/100)-f.face*f.first/100);
  const old=unit*t.prior,realized=slice(old);
  function expected(p){
   let mass=(1-p)**left,mean=0;
   for(let i=0;i<=left;i++){
    const extra=slice(old+unit*i)-realized;
    mean+=extra*((1-rho)*mass+rho*(i===0?1-p:i===left?p:0));
    mass*=p/(1-p)*(left-i)/(i+1);
   }
   return mean;
  }
  const grid=[...new Set([1,2,4,6,8,10,15,20,25,30,35,t.probability])].sort((a,b)=>a-b);
  const table=grid.map(level=>{
   const p=level/100,loss=expected(p),all=left*unit*p;
   const delta=(expected(p+f.bump)-expected(p-f.bump))/(200*f.bump),full=left*unit/100;
   return [level,rho*100,old,realized,loss,all,all*t.hedge/100,delta,full*t.hedge/100,full?100*delta/full:null];
  });
  const selected=table.find(r=>r[0]===t.probability);
  return output(table,[selected[4],selected[6],rho*100,selected[9]],7,8);
 },({stats:[loss,hedge,rho,ratio],table},t)=>'Additional slice loss averages '+usd(loss)+'. The fixed hedge pays '+usd(hedge)+' on average. '+(ratio===null?'The local hedge is undefined because full recovery removes all loss.':table[0][3]>=7000-1e-7?'Prior losses have exhausted the slice.':Math.abs(ratio-t.hedge)<.005?'The fixed hedge matches local sensitivity.':ratio>t.hedge?'The fixed hedge is too small for the local change.':'The fixed hedge is larger than the local change requires.')+' Pair correlation is '+rho.toFixed(1)+'%.');
 return catalog;
})();
