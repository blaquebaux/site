import {labs} from './labs.mjs';
import {money,pct} from '../../assets/quant/common.mjs';
export const points=n=>(n*100).toFixed(2)+' pp';
export const bpText=n=>n.toFixed(2)+' bp';
const gapText=n=>Math.abs(n)<.0000001?'The two returns agree.':'The difference is '+(Math.abs(n)*100).toFixed(2)+' percentage points, with the first result'+(n>0?' above':' below')+' the second.';
const gain=x=>Math.abs(x)<.0000001?'finishes flat':(x<0?'loses ':'gains ')+pct(Math.abs(x));
export const readings={
 walk:{
  question:'Would a rule chosen on earlier dates still help later?',
  what:'At each cutoff, compare the portfolio after costs with its benchmark over the training rows. One basis point (bp) is 0.01 percentage point. Hold the better performer through the next test window. A tie selects the benchmark. Differences within floating-point rounding over the training window count as ties.',
  when:'Use this to challenge a rule picked from a full-period chart. The withheld returns show what happened after the choice was made. A percentage point (pp) is the difference between two percentages.',
  risk:'Both candidates may already reflect hindsight. Trying many window lengths can also overfit this history. A lead may simply mean a smaller loss.',
  chart:'Gold compounds only the chosen returns on test dates. The dashed line holds the benchmark on those same dates. If the lines coincide, the two choices produced the same wealth at that point. Dates between tests are left out. Inspect a fold to see which dates were eligible.',
  basis:'Daily, one-row outcomes. Purge leaves a gap before each test. Embargo skips rows after each test. Later training can reuse past observations once known. No label crosses into its own test. Costs apply to portfolio turnover only. The benchmark and switching between candidates incur no additional cost. A short final test is included. One row is one observation. A fold is one training and test cycle. The schedule allows up to 2,500 folds.',
  metrics:['Selected rule','Benchmark','Relative result','Scored rows'],units:['pct','pct','pp','n'],
  headings:['Training','Purge','Test','Embargo','Chosen','Training return','Test return','Benchmark'],percents:[5,6,7],
  examples:[['Short training',{train:20}],['Longer gap',{gap:10}],['No extra fees',{cost:0}]],
  explain:({stats:[a,b,d,n],windows,skipped,partial})=>'Across '+windows.length+' tests, the rule '+gain(a)+' and the benchmark '+gain(b)+'. '+gapText(d)+' The portfolio was chosen '+windows.filter(w=>w.pick==='Portfolio').length+' times. '+n+' dates count toward growth and '+skipped+' were skipped after tests.'+(partial?' The last test is shorter.':'')
 },
 vintage:{
  question:'Would the signal have existed at decision time?',
  what:'Compare the first published number available at the cutoff with the revision published in April. Invest in A only when the signal strictly exceeds the threshold. Otherwise hold cash.',
  when:'Use this before relying on economic releases. A later correction can change whether a trade would have been made at all.',
  risk:'An economic observation date can precede its publication. The revised series can make a rule look better or worse using information no trader had.',
  chart:'Gold uses the information available by the chosen UTC hour, including exact equality. The dashed line deliberately uses later revisions. A flat segment can mean cash while the release is still unavailable.',
  basis:'Six fictional independent decisions. Each signal is for one day only. A return runs from the assumed fill at 22:30 UTC to 23:00 UTC. Cash earns zero. Changing the cutoff changes eligibility only. First and revised signals are in percentage points. There are no trading costs.',
  metrics:['At the cutoff','With hindsight','Difference','Decisions changed'],units:['pct','pct','pp','n'],
  headings:['Date','Decision UTC','First release','First (%)','Revision UTC','Final (%)','At cutoff','Revised','As known','Hindsight'],percents:[8,9],
  examples:[['Before releases',{cutoff:8}],['At 14 UTC',{cutoff:14}],['After releases',{cutoff:18}]],
  explain:({stats:[a,b,d,n],missed})=>n+' of 6 decisions change with revised data. '+missed+' releases arrived after the cutoff. The rule as known '+gain(a)+', while the hindsight version '+gain(b)+'. '+gapText(d)
 },
 members:{
  question:'What disappeared when the losing company left?',
  what:'Rebalance equally each day. Compare A, B and C with a version that always owns only the two names that survive. C exits after the fourth close.',
  when:'Use historical membership when testing an index. Today’s list is missing companies that merged, failed or left for other reasons.',
  risk:'Dropping a failed stock can erase a loss. Removing a successful takeover can hide a gain. The effect can run either way.',
  chart:'Gold includes C through its final payment. The dashed series excludes it throughout. After exit, both hold A and B but start from different wealth levels.',
  basis:'Six fictional closes. The selected return is C’s entire fourth-day return including exit proceeds. Apply it once. Daily equal weighting, no costs. A blank after exit means no holding.',
  metrics:['Historical basket','Survivors only','Difference','Days with C'],units:['pct','pct','pp','n'],
  headings:['Date','Members','A','B','C','Historical','Survivors'],percents:[2,3,4,5,6],
  examples:[['Failure',{loss:-100}],['Flat exit',{loss:0}],['Takeover',{loss:35}]],
  explain:({stats:[a,b,d]},t)=>'C exits on March 6 at '+t.loss+'%. Including its history, the basket '+gain(a)+'. With survivors alone it '+gain(b)+'. '+gapText(d)+' The comparison also includes the three earlier days of C’s returns.'
 },
 actions:{
  question:'Did the investment lose value or did the share count change?',
  what:'Rebuild wealth from unadjusted closes, adding new shares at the split and reinvesting one cash dividend. Compare that with simply dividing each close by yesterday’s.',
  when:'Check a large price drop against the corporate action record before treating it as investment risk.',
  risk:'Applying the split or dividend twice can create a fictional gain. The correct treatment depends on how a data provider adjusted its prices.',
  chart:'The raw line drops at the split as one old share becomes multiple cheaper shares. Gold tracks total value. Turn off the dividend and set the share ratio to one to reconcile both paths.',
  basis:'Start with one $100 share. The split occurs before the third close. Cash is per share held at the fourth close and reinvested at the fifth close. The post-split series scales inversely with the ratio. No taxes or fees.',
  metrics:['Total return','Raw close only','Difference','Shares per old'],units:['pct','pct','pp','n'],
  headings:['Date','Prior close ($)','Raw close ($)','Shares per old','Cash ($)','Corrected','Raw'],percents:[5,6],
  examples:[['No actions',{split:1,dividend:0}],['Split only',{split:2,dividend:0}],['Both events',{split:2,dividend:2}]],
  explain:({stats:[a,b,d]},t)=>'The adjusted investment '+gain(a)+' and the price-only series '+gain(b)+'. '+gapText(d)+' A '+t.split+'-for-1 exchange leaves the position value unchanged at the split itself. Cash paid per eligible share is '+money(t.dividend)+'.'
 },
 stale:{
  question:'Could unchanged prices be hiding risk?',
  what:'Find runs of exactly zero daily returns. Then compound non-overlapping blocks and compare annualized volatility at two sampling frequencies.',
  when:'Investigate thinly traded assets or a file that may be repeating yesterday’s price. A run alone cannot identify the cause.',
  risk:'Genuine flat days and rounded returns can look stale. A handful of longer blocks makes the volatility comparison unreliable.',
  chart:'Gold shows the size of each daily move, ignoring its sign. Circles on the zero line flag each date from the chosen streak length onward. Inspect the dates and verify the original marks.',
  basis:'Sample standard deviation scaled by the square root of 252 divided by rows per observation. Complete blocks begin at the first date. A trailing partial block is dropped only from the block estimate. At least two blocks are required.',
  metrics:['Daily volatility','Block volatility','Longest flat run','Flagged runs'],units:['pct','pct','n','n'],
  headings:['First date','Last date','Rows','Assessment'],percents:[],
  examples:[['Two flat days',{run:2}],['Five flat days',{run:5}],['Longer blocks',{block:10}]],
  explain:({stats:[a,b,n,c],blocks,remaining},t)=>c+(c===1?' run reached ':' runs reached ')+t.run+' flat observations. The longest lasted '+n+' rows. '+(b===null?'Too few complete blocks to estimate block risk.':blocks+' complete blocks give '+pct(b)+' annualized volatility versus '+pct(a)+' using daily rows. '+remaining+' rows fall outside the complete blocks.')
 },
 drift:{
  question:'Has performance slipped below its original baseline?',
  what:'Freeze the average daily return of the first block. Compare later rolling averages with that fixed value. Consecutive crossings count as one alert.',
  when:'Look for a change in behavior after selecting a model. Check whether costs, exposures or market conditions changed around the same date.',
  risk:'Overlapping windows can produce long runs of false alarms. The threshold is a review rule and gives no probability that the model failed.',
  chart:'Gold is the later rolling mean. The dashed line is the frozen mean. An alert opens when the fall reaches the chosen threshold and closes on the first smaller gap.',
  basis:'One basis point is 0.01 percentage point. Both means use daily arithmetic returns before any extra costs. Only complete windows strictly after the baseline qualify. Alerts are local and never sent. Reopening a file rebuilds them from the supplied rows.',
  metrics:['Baseline mean','Latest mean','Drop from baseline','Alert episodes'],units:['bp','bp','bp','n'],
  headings:['Opened','Cleared','First drop (bp)','Windows below'],percents:[],
  examples:[['Tighter alert',{limit:5}],['Longer window',{span:40}],['Wider alert',{limit:50}]],
  explain:({stats:[b,a,d,n],active,hits},t)=>'The latest mean is '+bpText(Math.abs(d))+(d>=0?' below':' above')+' the original daily mean. '+hits+' windows reached a drop of '+t.limit+' bp, grouped into '+n+' episodes. '+(active?'The last alert is still open.':'No alert is open now.')
 },
 stress:{
  question:'How far must the market fall to reach a loss limit?',
  what:'Search index declines from zero to the maximum in one-point steps. Beta multiplies the market move. Add a separate sector return and a short index hedge with a one-time cost.',
  when:'Use this to test whether a hedge still protects the portfolio if its sector moves differently from the index.',
  risk:'No breach inside this grid leaves larger shocks, liquidity problems and changing correlations untested. Losses can exceed the initial capital in a linear exposure model.',
  chart:'Higher means a larger loss. Negative loss means a gain. Compare gold with the unhedged dashed line. The first tested point to reach the target is the reported shock.',
  basis:'All results are percentages of opening wealth. An index short of 50% here means half your starting wealth. In BLOCK, 50% coverage means half your beta exposure. The hedge earns the index decline times hedge size and incurs basis points on the hedged amount. Zero market movement still includes the sector shock and hedge cost. This is a finite deterministic grid without probabilities.',
  metrics:['First breach','Worst hedged loss','Unhedged at limit','Shocks tried'],units:['shock','percent','percent','n'],
  headings:['Decline (%)','Unhedged loss (%)','Hedge gain (%)','Fee (%)','Net loss (%)','Status'],percents:[],
  examples:[['No hedge',{hedge:0}],['Match beta',{},'matchBeta'],['Sector falls',{basis:-20}]],
  explain:({stats:[hit,worst]},t)=>(hit===null?'No tested shock reaches the '+t.floor+'% loss target.':hit===0?'The sector move and fee reach the loss limit even at a flat index.':'The first breach occurs at a '+hit+'% index decline.')+' The largest loss measure on this grid is '+worst.toFixed(3)+'%. Only the listed shocks were tested.'
 }
};

for(const [key,lab] of Object.entries(labs))readings[key]=lab.guide;
