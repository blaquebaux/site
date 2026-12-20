import {institutional} from './institutional.mjs';
import {tape} from './fixtures.mjs';
export const labs=(()=>{
const book={},D=tape.daily,range=n=>Array.from({length:n},(_,i)=>i);
const sum=a=>a.reduce((x,y)=>x+y,0),mean=a=>sum(a)/a.length;
const sd=a=>Math.sqrt(sum(a.map(x=>(x-mean(a))**2))/(a.length-1));
const fix=x=>x==null?'N/A':Number(x.toFixed(3)).toString();
const cash=value=>(value<-.004999?'−':'')+'$'+Math.abs(value).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const series=(table,i,j)=>table.map(r=>({label:String(r[0]),a:r[i],b:r[j]}));
const out=(table,stats,i,j)=>({table,stats,path:series(table,i,j)});
const cols=s=>s.split('|');
const cost=['One-way cost (bp)',5,0,100];
const categories={model:['Carry prior value','Use model value'],kind:['All events','Earnings','Macro','Index changes']};
const examples=(k,...pairs)=>pairs.map(([label,v])=>[label,{[k]:v}]);
// Start with the comparison in the reader's units. Follow with its implication.
function compareResult(id,[a,b,c,d]){
 const x=fix(a),y=fix(b);
 switch(id){
  case 'regime':return 'High-stress days contributed '+x+' bp and quieter days contributed '+y+' bp.';
  case 'crowding':return 'The queue peaked at '+(a*1000).toLocaleString('en-US')+' shares. At the last close, '+(b*1000).toLocaleString('en-US')+' remained.';
  case 'dna':return 'On the unseen dates the strategy earned '+x+' bp versus '+y+' bp for the market copy after costs.';
  case 'liquidity':return 'This sale takes '+x+(a===1?' session':' sessions')+' at stressed volume and '+y+' at normal volume. The assumed price impact costs '+cash(d)+'.';
  case 'capital':return 'The same profit is '+x+'% of cash or '+y+'% of initial margin. After the cash call it is '+fix(c)+'% of the reserve.';
  case 'interaction':return 'Average loss on the worst three days is '+x+' bp with the sleeve and '+y+' bp without it.';
  case 'calendar':return x+' dates can be joined at the decision time. '+y+' must be skipped.';
  case 'borrow':return 'The short book ended at '+cash(a)+' after restrictions versus '+cash(b)+' without them. Fees alone cost '+cash(d)+'.';
  case 'rebalance':return 'The best and worst schedules differ by '+x+' bp. Starting on the first session earned '+y+' bp.';
  case 'events':return 'Selected news days contributed '+x+' bp. The other days contributed '+y+' bp.';
  case 'placebo':return c?'On matched dates the selection earned '+x+' bp versus '+y+' bp for similar randomly chosen names.':'Matched observations total '+x+' for the selection and '+y+' for peers.';
  case 'threshold':return 'The center rule earned '+x+' bp after '+y+' trades.';
  case 'stops':return a===b?'Both order assumptions give '+cash(a)+' per share. The upper bound is also '+cash(b)+'.':'The same daily prices support outcomes from '+cash(a)+' to '+cash(b)+' per share.';
  case 'challenger':return 'The new rule earned '+x+' bp against '+y+' bp for the original rule on identical dates.';
  case 'calibration':return 'Average squared error was '+x+' for the model and '+y+' for the constant forecast.';
  case 'chain':return 'The fictional trades earned '+cash(a)+' compared with '+cash(b)+' buying at the ask and selling at the bid.';
  case 'monitor':return 'Original history triggered '+x+(a===1?' alert.':' alerts.')+' Corrected history triggered '+y+'.';
 }
}
function add(id,name,group,params,axes,metrics,columns,story,presets,explain,compute){
 const [question,what,when,risk,chart,basis]=story;
 const [title,...lines]=cols(axes);
 const guide={question,what,when,risk,chart,basis:basis+(axes.includes('bp')?' One basis point (bp) equals 0.01 percentage point.':''),metrics:cols(metrics),units:cols(metrics).map(k=>k.includes('($)')?'usd':'scalar'),headings:cols(columns),percents:[],examples:presets,
  explain:(r,t)=>compareResult(id,r.stats)+' '+explain(r.stats,t,r.table)};
 book[id]={name,kind:'lab',group,title,lines,guide,compute,params:Object.fromEntries(Object.entries(params).map(([k,[label,value,min,max,step=1]])=>[k,{label,value,min,max,step,choices:categories[k]}]))};
}
const risk='Execution & capital',model='Signal quality',clock='Timing & evidence';
add('regime','Regime dependency',model,{cut:['Stress cutoff',25,15,36],minimum:['Minimum days',6,2,12]},
 'Cumulative contribution in bp|High stress|Low stress','High stress (bp)|Low stress (bp)|High days|Small groups',
 'Date|Prior stress|State|Return bp|High bp|Low bp',[
 'Would a different market change the result?','Sort each day by the stress reading available before the position was taken. Count days at risk and add the gains in each state.',
 'Use this when a strong average could hide losses during turbulent periods. Compare time spent in each state before comparing totals.',
 'One unusual day can dominate a small group. A cutoff chosen after seeing the outcomes can make a fragile rule look reliable.',
 'Only the line for the active state moves. A flat line can mean that the strategy spent no time in that state.',
 'March 2025. Prior stress at 13:00 UTC, position at 14:00, close at 21:00. Equal daily exposure. One basis point (bp) is 0.01 percentage point. Totals use fixed capital.'],
 examples('cut',['Broader stress',20],['Rare stress',32],['No stress',36]),
 ([a,b,n,k])=>n+' of 21 days met the cutoff. '+(k?k+(k===1?' group falls':' groups fall')+' below the sample minimum. Treat the split as tentative.':'Both groups clear the day minimum. Check the returns per day before attributing an advantage to either state.'),
 t=>{let a=0,b=0,n=0;const rows=D.map(r=>{const high=r.stress>=t.cut;if(high){a+=r.pnl;n++;}else b+=r.pnl;return [r.date,r.stress,high?'High':'Low',r.pnl,a,b];});return out(rows,[a,b,n,[n,21-n].filter(k=>k<t.minimum).length],4,5);});
add('crowding','Crowded exits',risk,{lag:['Release lag (sessions)',2,0,5],exit:['Owners exiting (%)',30,0,100],cap:['Daily capacity (k shares)',60,10,200]},
 'Shares waiting to sell (thousands)|Known reports|With hindsight','Peak queue (k)|Final queue (k)|Blocked days|Release lag',
 'Date|Report as of|Held k|New sales k|Queue k|Revised queue k',[
 'Could other sellers crowd out your exit?','Model a line of sellers sharing limited capacity. A report enters the calculation only after its publication lag.',
 'Use this to test whether a crowded position can be unwound at the pace in a backtest.',
 'Reported ownership is delayed and cannot tell you who will sell. A queue is a stress assumption and says nothing about an executable price.',
 'Gold adds orders when each report becomes available. The dashed line acts as if holdings were known immediately. A rising queue means sell orders exceed capacity.',
 'Separate cohorts of 400k, 650k, 280k and 520k shares report on rows 1, 5, 9 and 13. Each sends one sell order. Your 120k order joins on row 5. Daily volume clears both queues separately.'],
 examples('exit',['No peers',0],['Half leave',50],['All leave',100]),
 ([p,q])=>q?'Some sales remain at the end. Longer waits expose sellers to additional price moves.':p?'The queue clears by the last close. Interim delays still matter if cash was needed earlier.':'Capacity absorbs these orders immediately. Smaller daily volume could change that.',
 t=>{let a=0,b=0;const reports=[400,650,280,520];const rows=D.map((r,i)=>{const k=i-t.lag,h=reports[k/4]||0,f=(i===4?120:0)-t.cap;
 a=Math.max(0,a+h*t.exit/100+f);b=Math.max(0,b+(reports[i/4]||0)*t.exit/100+f);return [r.date,h?D[k].date:null,h,h*t.exit/100,a,b];});
 return out(rows,[Math.max(...rows.map(r=>r[4])),a,rows.filter(r=>r[4]>0).length,t.lag],4,5);});
add('dna','Strategy DNA',model,{train:['Training sessions',12,6,16],cost:['Clone cost (bp/day)',2,0,20]},
 'Holdout gains in bp|Strategy|Market clone','Strategy (bp)|Net clone (bp)|Market beta|Residual SD (bp)',
 'Date|Market bp|Strategy bp|Clone bp|Gap bp|Strategy total|Clone total',[
 'How much could a simple market position explain?','Fit a market exposure called beta and an intercept on the first rows. Freeze beta and trade only the market exposure on later days.',
 'Compare a complex strategy with a cheaper alternative when both seem to move with the market.',
 'One factor can miss sector and style risk. The unexplained part could reflect missing factors, luck or costs. It cannot establish skill.',
 'Similar slopes mean similar daily moves. Widening distance means the simple position is missing part of the return. Residual SD measures how uneven the daily gaps are.',
 'Ordinary least squares on prior daily bp with intercept. The intercept is excluded from tradable returns. Subtract fixed daily replication costs. Sample standard deviation uses only later daily gaps.'],
 examples('cost',['Free clone',0],['5 bp daily',5],['High friction',15]),
 ([a,b])=>a>b?'The original earned more over the holdout. Test whether the gap survives other windows and fees.':a<b?'The clone earned more here. Added complexity did not pay for itself in this window.':'The totals tie. The day-to-day paths can still differ.',
 t=>{const train=D.slice(0,t.train),m=mean(train.map(r=>r.market));const beta=sum(train.map(r=>(r.market-m)*r.pnl))/sum(train.map(r=>(r.market-m)**2));
 let a=0,b=0;const rows=D.slice(t.train).map(r=>{const v=r.market*beta-t.cost;return [r.date,r.market,r.pnl,v,r.pnl-v,a+=r.pnl,b+=v];});return out(rows,[a,b,beta,sd(rows.map(r=>r[4]))],5,6);});
add('liquidity','Liquidity stress',risk,{size:['Order (k shares)',240,20,1000],volume:['Volume retained (%)',40,5,100,5],cap:['Participation cap (%)',10,1,30]},
 'Sessions to liquidate by participation|Stressed volume|Normal volume','Stress days|Normal days|Stress impact (bp)|Impact cost ($)',
 'Cap %|Stress k/day|Stress days|Normal days|Impact bp|Cost USD',[
 'How long might a sale take?','Limit sales to a fraction of daily volume. Estimate the extra price concession from each daily slice using a square-root stress rule.',
 'Try this before assuming a large portfolio can leave a position in a single session.',
 'Real trading volume and market impact vary through the day. This assumed curve ignores spreads, delay risk and the final smaller slice.',
 'Read left to right as the permitted participation rises. Shorter waits can come at a higher impact cost. Check the last two columns before preferring the faster route.',
 'Normal volume is one million shares per day at $25. Sessions round up. Impact is 60 bp times the square root of daily participation divided by retained volume as a fraction. Apply that rate to all shares.'],
 examples('volume',['Normal',100],['Half volume',50],['Thin tape',10]),
 ([a,b])=>a>b?'The exit takes longer under stress. A strategy needing cash sooner could be forced to accept worse prices.':'Both exits fit the same number of whole sessions. Compare the price concession as well.',
 t=>{const rows=range(t.cap).map(i=>{const p=i+1,capacity=t.volume*p/10,impact=60*Math.sqrt(p/t.volume);return [p,capacity,Math.ceil(t.size/capacity),Math.ceil(t.size/(10*p)),impact,t.size*2.5*impact];});return out(rows,rows.at(-1).slice(2),2,3);});
add('capital','Capital efficiency',risk,{cash:['Cash backing ($k)',100,10,500],margin:['Initial margin ($k)',20,1,100],addon:['Extra collateral ($k)',30,0,200]},
 'Gain as % of committed capital|Initial margin|Stressed collateral','Cash return (%)|Margin return (%)|Stress return (%)|Net P&L ($)',
 'Date|Net USD|Cash %|Margin %|Stress %',[
 'Does a high return come from a small denominator?','Take the same dollar profit and divide it by cash backing, initial margin and collateral after a stress call.',
 'Use this when comparing a cash holding with a leveraged contract that posts less money up front.',
 'Margin can change before liquidation. A small deposit can magnify the displayed return and leave a cash shortfall during a drawdown.',
 'Where the lines separate, the same gain or loss looks different because more collateral is committed. Check dollar profit in the ledger.',
 'A fixed $100,000 position earns $10 per bp. Collateral after stress equals initial margin plus the extra cash call. Cash backing is an independent comparison. No interest or forced close.'],
 examples('addon',['No call',0],['$50k call',50],['$100k call',100]),
 ([a,b,c])=>Math.abs(b)>Math.abs(c)?'The margin figure magnifies the result. The larger reserve changes the percentage without changing a dollar of profit.':'Both collateral measures give the same percentage here. Check the actual dollars at risk.',
 t=>{let p=0;const rows=D.map(r=>{p+=10*r.pnl;return [r.date,p,p/(10*t.cash),p/(10*t.margin),p/(10*(t.margin+t.addon))];});return out(rows,[...rows.at(-1).slice(2),p],3,4);});
add('interaction','Strategy interaction',risk,{weight:['New allocation (%)',35,0,100,5],beta:['Sleeve beta',.6,-2,2,.1],cost},
 'Cumulative portfolio change in bp|With sleeve|Original','Mixed tail loss (bp)|Original tail loss (bp)|Mixed beta|Turnover change (pp)',
 'Date|Sleeve bp|Mixed bp|Original bp|Mixed total|Original total|Mixed turnover %|Original turnover %',[
 'Does this allocation soften the worst days?','Move a share of an index portfolio into a second strategy. Compare market sensitivity, trading activity and losses on the three worst net days of each mix.',
 'Use this when two positions look different in isolation but could fail at the same time.',
 'The worst three days may be different across portfolios. A short sample can miss joint crashes and cannot establish a reliable tail probability.',
 'Compare the two lines through declines. A smaller worst-day loss may come at the price of lower gains or higher turnover. Check the dates in the ledger.',
 'Original beta is 1 with 2% daily turnover. Sleeve earns beta times market plus half the strategy residual versus market. Turnover is 15% on positive scores and 5% otherwise. Costs apply to traded fractions. Tail loss is minus the mean of the three lowest net returns.'],
 examples('weight',['No sleeve',0],['Half sleeve',50],['Full sleeve',100]),
 ([a,b,c,d])=>(Math.abs(a-b)<1e-8?'Tail losses tie.':a<b?'The worst three days are milder on average.':'The new mix deepens the average tail loss.')+(d>0?' The mix also trades more, which can erode the benefit.':' Turnover is unchanged.'),
 t=>{let a=0,b=0;const w=t.weight/100,rows=D.map(r=>{const sleeve=r.market*t.beta+(r.pnl-r.market)/2,turn=2+w*(r.score>0?13:3),u=(1-w)*r.market+w*sleeve-turn*t.cost/100,v=r.market-.02*t.cost;return [r.date,sleeve,u,v,a+=u,b+=v,turn,2];});
 const tail=k=>-mean(rows.map(r=>r[k]).sort((a,b)=>a-b).slice(0,3));
 return out(rows,[tail(2),tail(3),1+w*(t.beta-1),mean(rows.map(r=>r[6]))-2],4,5);});
add('calendar','Calendar alignment',clock,{delay:['London delay (minutes)',30,0,360,15],lead:['Minutes before NY close',60,0,240,15]},
 'Time of day in UTC hours|London available|New York decision','Eligible joins|Blocked joins|Holiday rows|Late reports',
 '2025 date|London close UTC|NY close UTC|London ready UTC|NY decision UTC|Status',[
 'Was the overseas close actually available?','Convert local venue closes into UTC, add a publication delay and test whether a same-day join was feasible.',
 'Check this before lining up two price histories on a shared date, especially around clock changes or shortened sessions.',
 'Missing prices on a holiday cannot be treated as fresh. Real venue calendars and publication delays must be checked separately.',
 'Gold above the dashed line means the London report came too late. Only paired trading days appear in the plot. Inspect skipped dates in the ledger.',
 'Selected 2025 sessions, fictional closures and local hours. New York and London use their named time zones. Decimal 16.5 means 16:30 UTC. Equality at the cutoff is allowed.'],
 examples('delay',['Immediate',0],['Two hours',120],['Four hours',240]),
 ([a,b,h,l])=>h+' dates have a closure. Late reports account for '+l+' more exclusions. Filling those gaps with future prices would give the model information it could not have used.',
 t=>{
 const utc=(d,local,zone)=>{if(local===null)return null;
 const hour=Number(new Intl.DateTimeFormat('en-GB',{hour:'2-digit',hourCycle:'h23',timeZone:zone}).format(new Date('2025-'+d+'T12:00Z')));
 return local+12-hour;};
 const rows=tape.calendar.map(([d,l,n])=>{const u=utc(d,l,'Europe/London'),v=utc(d,n,'America/New_York'),a=u===null?null:u+t.delay/60,b=v===null?null:v-t.lead/60;
 return [d,u,v,a,b,a===null||b===null?'Closed':a<=b?'Ready':'Late'];});
 const open=rows.filter(r=>r[5]!=='Closed'),a=open.filter(r=>r[5]==='Ready').length;
 return {table:rows,stats:[a,rows.length-a,rows.length-open.length,open.length-a],path:series(open,3,4)};});
add('borrow','Borrow availability',risk,{fee:['Annual fee (%)',8,0,60],spike:['Extra fee (%)',45,0,150],size:['Short size ($k)',100,1,500]},
 'Cumulative short P&L in USD|After restrictions|Unrestricted gross','Net P&L ($)|Frictionless ($)|Blocked ($ days)|Borrow fee ($)',
 'Date|Locate|Blocked USD|Annual %|Fee USD|Net USD|Gross USD',[
 'Could the short position have been opened?','Replay a daily short after checking that shares are available to borrow. A failed locate blocks entry and a recall removes the position at the open.',
 'Use this to challenge a short strategy whose gains depend on a handful of hard-to-borrow names.',
 'A blocked short can prevent a loss as well as miss a gain. A real recall can force a costly buy-in after prices move.',
 'A flat gold segment while the dashed line moves indicates missing exposure. A widening gap on active days can also reflect fees.',
 'One new short each session. Borrow is charged on active notional for one day on a 360-day basis. Stress of 30 or higher adds the fee spike. Blocked dollar-days sum the desired daily exposure denied.'],
 examples('spike',['No spike',0],['50% spike',50],['100% spike',100]),
 ([a,b])=>a>b?'Restrictions improved this path because some blocked shorts would have lost money. That benefit may reverse in another window.':a<b?'The combined effect of blocked trades and fees reduced the result. Use the ledger to see which trades were possible.':'The two totals match, though the paths may differ.',
 t=>{let a=0,b=0;const rows=D.map(r=>{const held=r.locate===1,f=t.fee+(r.stress>=30?t.spike:0),fee=held?t.size*f/36:0,p=-r.market*t.size/10;
 return [r.date,['Denied','Located','Recalled'][r.locate],held?0:t.size*1000,f,fee,a+=held?p-fee:0,b+=p];});return out(rows,[a,b,sum(rows.map(r=>r[2])),sum(rows.map(r=>r[4]))],5,6);});
add('rebalance','Rebalance timing',clock,{period:['Sessions per cycle',5,2,10],cost},
 'Gain by execution offset in bp|After costs|Before costs','Net spread (bp)|Earliest (bp)|Lowest (bp)|Highest (bp)',
 'Offset|Decision dates in March|Trades|Gross bp|Cost bp|Net bp',[
 'Did a lucky rebalance date help?','Shift the first permitted decision date and then keep the same spacing between decisions. Hold the chosen position until the next date.',
 'Try this when judging how sensitive a strategy is to the day it trades.',
 'The last holding period can be short. Selecting the most profitable date after seeing this chart risks fitting noise.',
 'Each point is a separate schedule. A wide vertical range in gold means the calendar matters. The gap below the dashed line is trading cost.',
 'March 2025. Use the 13:00 score at 14:00 on selected sessions. Positive means long the market, otherwise cash. Start in cash, count changes and liquidate at the end. Fixed daily capital.'],
 examples('period',['Every other day',2],['Weekly',5],['Ten sessions',10]),
 ([d])=>d?'Small calendar shifts change the outcome. Compare the range with the profit you expected before picking a schedule.':'These offsets produced the same total after costs. Other months could still differ.',
 t=>{const rows=range(t.period).map(j=>{let h=0,p=0,n=0;const dates=[];
 D.forEach((r,i)=>{if(i%t.period===j){const z=+(r.score>0);n+=Math.abs(z-h);h=z;dates.push(r.date.slice(-2));}p+=h*r.market;});n+=h;return [j,dates.join(', '),n,p,n*t.cost,p-n*t.cost];});
 const v=rows.map(r=>r[5]),lo=Math.min(...v),hi=Math.max(...v);return out(rows,[hi-lo,v[0],lo,hi],5,3);});
add('events','Event dependence',clock,{hour:['Decision hour UTC',14,9,18],kind:['Event group',0,0,3]},
 'Cumulative contributions in bp|Isolated events|Events removed','Event gain (bp)|Other gain (bp)|Eligible days|Too late',
 'Date|Release|UTC|Known & selected|Event bp|Other bp|All bp',[
 'How much came from news days?','Separate returns after selected announcements from all remaining sessions. Only releases known by the decision hour qualify.',
 'Use this to see whether repeating a strategy would require catching a few specific announcements.',
 'An event can coincide with a move without causing it. Moving the cutoff changes membership only. It cannot reconstruct intraday execution.',
 'A jump in gold concentrates the result on one known event. The dashed line shows what survives when those days are removed. Their sum is the whole sample.',
 'March 2025. Fixed 19:00 to 21:00 UTC returns for this study. Release timestamps are on the same date. Late releases stay in the comparison group. Events have no overlapping windows.'],
 examples('kind',['Earnings',1],['Macro',2],['Index',3]),
 ([a,b,n])=>!n?'No selected release was known in time. There is no event sample to judge.':n+(n===1?' eligible day ':' eligible days ')+(a<0?'reduced':a>0?'lifted':'did not change')+' total gains. A few dates can make a broad strategy look more repeatable than it is.',
 t=>{let a=0,b=0,n=0,l=0;const rows=D.map((r,i)=>{const [,k,h]=tape.events.find(e=>e[0]===i)||[i,'None',null],selected=h!==null&&(!t.kind||k===['','Earnings','Macro','Index'][t.kind]),yes=selected&&h<=t.hour;
 if(yes){n++;a+=r.pnl;}else{b+=r.pnl;if(selected)l++;}return [r.date,k,h,yes?'Yes':'No',a,b,a+b];});return out(rows,[a,b,n,l],4,5);});
add('placebo','Exposure-matched placebo',model,{seed:['Random seed',17,1,9999],band:['Beta tolerance',.15,0,.5,.01],turn:['Turnover band (pp)',3,0,10]},
 'Matched cumulative gains in bp|Selected|Random peer','Matched gain (bp)|Peer gain (bp)|Matched days|Unmatched',
 'Date|Sector|Target beta|Target turn %|Eligible|Peer|Peer beta|Peer turn %|Selected bp|Peer bp',[
 'Would a similar random selection have worked?','Choose a random peer in the same sector within the declared beta and turnover bands. Score both sides only when a peer exists.',
 'Compare a stock picker with a simple control carrying similar broad risks. Vary the seed to test dependence on one draw.',
 'Six fictional candidates are too few for statistical inference. Missing peers can systematically exclude the hardest days.',
 'Compare the cumulative paths on matched dates. Both lines freeze when no peer qualifies. A wider band can admit more peers that differ from your selection.',
 'Each morning alternates Tech and Banks. Target beta is 1 except every seventh session at 1.6. Turnover is 20%. Sample uniformly by a seeded Park-Miller sequence over eligible rows. Peer return is market times peer beta plus its fixed residual in bp.'],
 examples('band',['Tight match',.01],['Moderate',.2],['Wide match',.5]),
 ([a,b,n,k])=>!n?'No comparable peers exist at these settings. Abstain from ranking the strategy.':k+(k===1?' date was omitted. ':' dates were omitted. ')+(a>b?'The selection beat this draw. Try other seeds before inferring skill.':'This control matched or beat the selection. Market exposure may explain some of the result.'),
 t=>{let a=0,b=0,n=0,s=t.seed;const rows=D.map((r,i)=>{const sector=i%2?'Banks':'Tech',beta=i%7===6?1.6:1;
 const candidates=tape.peers.map((p,j)=>[...p,j+1]).filter(([k,x,v])=>k===sector&&Math.abs(x-beta)<=t.band+1e-9&&Math.abs(v-20)<=t.turn);
 s=s*16807%2147483647;const peer=candidates[Math.floor(s/2147483647*candidates.length)];
 if(peer){a+=r.pnl;b+=r.market*peer[1]+peer[3];n++;}
 return [r.date,sector,beta,20,candidates.length,peer?.[4]??null,peer?.[1]??null,peer?.[2]??null,a,b];});return out(rows,[a,b,n,D.length-n],8,9);});
add('threshold','Threshold sensitivity',model,{entry:['Entry score',40,15,70],gap:['Exit below entry by',25,1,50],cost},
 'Results by entry score in bp|Net gain|Gross gain','Center net (bp)|Center trades|Largest step (bp)|Trade count changes',
 'Entry ≥|Exit ≤|Trades|Gross bp|Net bp|Change bp',[
 'Can one score point change the trade?','Move entry and exit levels together, keeping the gap fixed. Positions remain unchanged between the two thresholds.',
 'Use this near a proposed signal cutoff to see whether rounding or small data revisions change the result.',
 'Searching for the best point in a short sample overstates confidence. A jump can reflect a single missed trade.',
 'Look for a sharp step in gold and compare the trade counts on either side. The gap below the dashed line is total trading cost.',
 'Test every integer within ten points of the center. Use the pre-trade score each day. Long earns market bp. Cash earns zero. Count entry and exit separately and flatten the last position.'],
 examples('gap',['Tight exits',5],['15-point gap',15],['Slow exits',40]),
 ([a,b,d])=>d?'A one-point move changed net gain by as much as '+d+' bp. Check these jumps before trusting a precise cutoff.':'The tested range is flat. Sensitivity could appear outside this interval.',
 t=>{let previous;const rows=range(21).map(i=>{const entry=t.entry+i-10;let h=0,n=0,p=0;
 for(const r of D){const next=r.score>=entry?1:r.score<=entry-t.gap?0:h;n+=Math.abs(next-h);h=next;p+=h*r.market;}
 n+=h;const net=p-n*t.cost,d=previous===undefined?null:net-previous;previous=net;return [entry,entry-t.gap,n,p,net,d];});
 return out(rows,[rows[10][4],rows[10][2],Math.max(...rows.map(r=>Math.abs(r[5]))),rows.filter((r,i)=>i&&r[2]!==rows[i-1][2]).length],4,3);});
add('stops','Stop-order ambiguity',risk,{stop:['Stop distance ($)',3,1,8],target:['Target distance ($)',4,1,8],slip:['Stop slippage ($)',.25,0,2,.25]},
 'Cumulative bounds in USD per share|Stop first|Target first','Lower bound ($)|Upper bound ($)|Ambiguous bars|Range ($)',
 'Date|Open|High|Low|Close|Trigger|Low path $|High path $',[
 'Which order filled first?','Replay a long share with a protective stop and a profit target. When both levels trade inside a bar, calculate both possible orders of events.',
 'Use these bounds when a daily backtest assumes a favorable fill without knowing the intraday sequence.',
 'Finer timestamped trades and order records are required to resolve ambiguous bars. Prices can gap through a stop. These bounds apply only under the stated fill assumptions.',
 'Gold assumes the stop fired first. The upper path gives the target priority. Every widening marks uncertainty that daily prices cannot resolve.',
 'Eight independent sessions. Open, high, low and close describe each daily bar. Buy one share at the $100 open. Target fills at its level. Stop fills at its level less fixed slippage. Cancel the other order and close any survivor at the close. No gaps or fees.'],
 examples('stop',['Tight stop',1],['Wide stop',6],['No stop hit',8]),
 ([a,b,n])=>n?n+(n===1?' bar needs':' bars need')+' finer records. Reporting only the higher path would hide the cost of an unfavorable order.':'No bar touched both levels. Execution price and slippage still need evidence.',
 t=>{let a=0,b=0,n=0;const rows=[[5,4,1],[2,4,-2],[6,2,4],[1,2,0],[7,7,-1],[3,1,1],[4,5,0],[2,2,1]].map(([h,l,c],i)=>{
 const s=l>=t.stop,u=h>=t.target,loss=-t.stop-t.slip,gain=t.target;if(s&&u)n++;
 return [D[i].date,100,100+h,100-l,100+c,s&&u?'Unresolved':s?'Stop':u?'Target':'Close',a+=s?loss:u?gain:c,b+=u?gain:s?loss:c];});return out(rows,[a,b,n,b-a],6,7);});
add('challenger','Model disagreement',model,{cut:['Challenger score ≥',40,-20,80],cost},
 'Holdout gains in bp|Challenger|Frozen baseline','Challenger (bp)|Baseline (bp)|Disagreements|Net gap (bp)',
 'Date|Challenger|Baseline|Market bp|Challenger net|Baseline net|Challenger total|Baseline total',[
 'Do different decisions improve the result?','Replay a challenger against a fixed decision file. Both see the same later sessions and pay the same cost when positions change.',
 'Compare an alternative model before replacing an existing rule. Look at dates when they disagree and what those decisions cost.',
 'Reusing this holdout to tune the challenger can make a weak rule look strong. A few differences cannot establish an improvement.',
 'When the lines separate, check whether exposure differed that day or whether one rule simply traded more. Compare both totals after the last exit.',
 'March panel v1. Freeze baseline v1 after 10 sessions. Evaluate both from cash on sessions 11 to 21. At 14:00 use the 13:00 score or fixed binary file. Long earns market bp, cash zero. Charge one-way cost v1 on each change including final close.'],
 examples('cut',['Frequent trades',5],['Selective',55],['Very selective',75]),
 ([a,b,n])=>n+(n===1?' decision differed. ':' decisions differed. ')+(a>b?'The challenger earned more here. Test a fresh period before promoting it.':a<b?'The existing rule earned more after costs. Revisit which changes hurt.':'The net results tie. Compare turnover and exposure before drawing conclusions.'),
 t=>{let a=0,b=0,h=0,k=0;const rows=D.slice(10).map((r,i)=>{const u=+(r.score>=t.cut),v=r.baseline,net=(w,z)=>w*r.market-t.cost*(Math.abs(w-z)+(i===10?w:0)),p=net(u,h),q=net(v,k);h=u;k=v;return [r.date,u,v,r.market,p,q,a+=p,b+=q];});return out(rows,[a,b,rows.filter(r=>r[1]!==r[2]).length,a-b],6,7);});
add('calibration','Forecast calibration',model,{bins:['Probability bins',5,2,6],shrink:['Pull to base (%)',10,0,100,5]},
 'Positive outcomes by probability bin (%)|Observed %|Mean forecast %','Brier score|Base score|Base rate (%)|Scored rows',
 'Bin %|Count|Mean forecast %|Observed %|Positive outcomes',[
 'When a model says 70%, how often is it right?','Group later forecasts by probability and compare predictions with the frequency of positive returns. A Brier score averages squared probability errors.',
 'Use this before using a model’s confidence to size positions. Lower scores indicate smaller errors.',
 'Small bins can look perfect by chance. Empty bins are omitted from the chart and listed in the ledger. Repeated tuning on these outcomes biases the result.',
 'Gold above the dashed line means positive outcomes occurred more often than predicted. Close lines alone do not prove the model improves on a constant forecast.',
 'Prior ten market returns set a fixed positive base rate. Blend each subsequent probability toward that rate before scoring the next eleven outcomes. Bins include the left edge and exclude the right edge except at 100%.'],
 examples('shrink',['Raw forecasts',0],['Halfway',50],['Base only',100]),
 ([a,b,c,n],t,rows)=>(Math.abs(a-b)<1e-10?'The scores tie.':a<b?'The forecasts reduce squared error versus the base rate.':'A constant forecast has lower error here.')+' '+'Bins with fewer than five outcomes total '+rows.filter(r=>r[1]<5).length+'. Treat gaps cautiously.',
 t=>{const base=D.slice(0,10).filter(r=>r.market>0).length*10;
 const data=D.slice(10).map(r=>[(r.probability*(100-t.shrink)+base*t.shrink)/100,r.market>0?100:0]);
 const rows=range(t.bins).map(i=>{const pairs=data.filter(([p])=>Math.min(t.bins-1,Math.floor(p*t.bins/100))===i),n=pairs.length;
 return [fix(i*100/t.bins)+'–'+fix((i+1)*100/t.bins),n,n?mean(pairs.map(r=>r[0])):null,n?mean(pairs.map(r=>r[1])):null,pairs.filter(r=>r[1]).length];});
 return {table:rows,stats:[mean(data.map(([p,v])=>((p-v)/100)**2)),mean(data.map(([,v])=>((base-v)/100)**2)),base,data.length],path:series(rows.filter(r=>r[1]),3,2)};});
add('chain','Options chain replay',risk,{age:['Maximum quote age (min)',5,3,60],model:['Missing quote policy',1,0,1],rate:['Annual financing (%)',5,0,20],fee:['Fee per contract ($)',1,0,10,.5]},
 'Daily option book P&L in USD|Illustrative tape fills|Assumed bid/ask fills','Tape P&L ($)|Assumed P&L ($)|Rejected quotes|Final contracts',
 'March day|Spot|Listed K|Bid|Ask|Age min|Source|Held K|Mark|Action|Tape fill|Assumed fill|Qty|Tape cash|Assumed cash|Inventory $|Tape P&L|Assumed P&L|Daily tape Δ|Daily assumed Δ',[
 'How do fills and marks change option P&L?','Replay a call through a split. Keep the example fill record separate from a rule that buys at the ask and sells at the bid. Add open inventory to cash each day.',
 'Use this to audit whether the gain came from a fill, a valuation assumption or a contract adjustment.',
 'A theoretical value or carried mark cannot be used as a fill. The tape is fictional. Exercise, dividends, margin calls, quote depth and settlement delays are excluded.',
 'The two lines differ because the trades receive different fills. The horizontal axis shows March trading dates. A stale or missing strike can change both valuations without creating tradable cash. Check the source column.',
 'March 2025 at 20:00 UTC. One $100 call becomes two $50 calls on March 7 after a 2-for-1 split. Sell one on March 10, settle the other on March 11 at intrinsic value. Each covers 100 shares. Finance negative cash on actual days/365, charge fees per trade. Valid midpoint first, then model or prior adjusted mark.'],
 examples('age',['Strict quotes',3],['30 minutes',30],['Accept 45 minutes',45]),
 ([a,b,n])=>n+(n===1?' quote was unusable. ':' quotes were unusable. ')+(a>b?'More favorable tape fills lifted the result.':'The assumed fills matched or beat the tape.')+' Check both final cash balances before attributing the difference to trading skill.',
 t=>{let a=0,b=0,q=0,strike=100,price=0,bad=0,last=3,priorA=0,priorB=0;
 const rows=tape.chain.map(([day,s,k,bid,ask,age,fair,fill],i)=>{
  const interest=t.rate*(day-last)/36500;last=day;a+=Math.min(a,0)*interest;b+=Math.min(b,0)*interest;
  if(day===7){strike/=2;q*=2;price/=2;}
  const reason=k!==strike?'Missing':age>t.age?'Stale':'',expiry=day===11;
  if(reason)bad++;
  price=expiry?Math.max(0,s-strike):reason?t.model?fair:price:(bid+ask)/2;
  const action=expiry?'Settle':day===7?'Split':i===0?'Buy':day===10?'Sell':'Hold';
  const side=day===3?1:day===10?-1:0,assumed=side===1?ask:side===-1?bid:null;
  if(side){if(reason)throw Error('A trade requires an eligible quote.');a-=side*100*fill+t.fee;b-=side*100*assumed+t.fee;q+=side;}
  if(expiry){a+=q*100*price;b+=q*100*price;q=0;}
  const value=q*price*100,na=a+value,nb=b+value;
  const row=[day,s,k,bid,ask,age,expiry?'Intrinsic':reason?reason+(t.model?' · model':' · carry'):'Mid',strike,price,action,fill,assumed,q,a,b,value,na,nb,na-priorA,nb-priorB];
  priorA=na;priorB=nb;return row;
 });return out(rows,[a,b,bad,q],16,17);});
add('monitor','Alert review & revisions',clock,{limit:['Drop alert (bp)',20,5,150,5],window:['Trailing sessions',3,2,5],asof:['Review through row',21,11,21]},
 'Change from frozen mean in bp|Original prints|As revised by cutoff','Original alerts|Revised alerts|False alarms|Unresolved',
 'Date|First bp|Revised bp|Revision date|Original gap|Revised gap|Original state|Revised state|Original outcome',[
 'Would a correction have changed the alert?','Keep the first five sessions as a fixed baseline. Replay later rolling returns using both original and corrected observations available by your review date.',
 'Review old alerts before changing a live threshold. A correction can erase an old alert or create a new one in hindsight.',
 'A false alarm here means that the next two original sessions did not confirm weakness. That definition is illustrative and can miss a slower decline.',
 'A line at or below the negative drop threshold opens one alert. More weak days extend it. A recovery clears it. Revised results are hindsight as of the selected review date.',
 'The first five observations are never revised. Each review closes at 21:00 UTC. Add corrections only after their publication row. An alert is confirmed when the next two original prints average below the frozen mean. Incomplete follow-up stays pending. No alerts are sent.'],
 examples('asof',['Before updates',11],['Partial updates',15],['All updates',21]),
 ([a,b,c,n])=>'False alarms total '+c+'. Pending reviews total '+n+'. '+(a===b?'Equal counts can hide different dates.':'Revisions changed the episode count. Keep the original record for accountability.'),
 t=>{const v=D.slice(0,t.asof).map(r=>r.pnl),w=v.slice(),base=mean(v.slice(0,5)),updates={};
 for(const [i,j,d] of tape.revisions)if(j<t.asof){w[i]+=d;updates[i]=D[j].date;}
 const state=[false,false],counts=[0,0,0,0],rows=[];
 for(let i=4+t.window;i<v.length;i++){
 const gaps=[v,w].map(s=>mean(s.slice(i+1-t.window,i+1))-base);
 const flags=gaps.map((x,k)=>{const prev=state[k],on=x<=-t.limit;state[k]=on;if(on&&!prev)counts[k]++;return on?prev?'Open':'Alert':prev?'Clear':'Quiet';});
 let outcome='';if(flags[0]==='Alert'){outcome=i+2>=v.length?'Pending':mean(v.slice(i+1,i+3))<base?'Confirmed':'False alarm';if(outcome==='Pending')counts[3]++;if(outcome==='False alarm')counts[2]++;}
 rows.push([D[i].date,v[i],w[i],updates[i]||null,...gaps,...flags,outcome]);}
 return out(rows,counts,4,5);});
return Object.assign(book,institutional);
})();
