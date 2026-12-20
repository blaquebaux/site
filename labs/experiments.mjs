// Small, deliberately fictional counterexamples. No strategy code, estimates or prices.
const cases = (id, question, control, metric, threshold, setup, check, formula, why, calc, lower=false) => {
  const [lever,unit,min,max,step,initial] = control;
  const [measure,suffix] = metric;
  return {id,question,lever,unit,min,max,step,initial,measure,suffix,threshold,setup,check,formula,why,calc,lower};
};
const pct = (label,start=50) => [label,'%',0,100,5,start];
const ret = ['Portfolio return','%'], gap = ['Return advantage','pp'];

export const studies = [
  cases('base','Can trend gains cushion a loss in the base sleeve?', ['Base weight','%',10,90,1,55],ret,-7,
    'Base loses 18%. Trend gains 8%.','Base loses 12%. Trend also loses 6%.',
    'Multiply each sleeve return by its weight, then add them. Trend gets the remaining weight. Both sleeves stay fully invested.',
    'A second holding cushions losses only if it holds up better. Watch how much the mix can lose when both fall.',
    w=>[8-26*w,-6-6*w]),
  cases('brics','How much Gulf exposure survives a dollar shock?', pct('Gulf weight',65),ret,-5,
    'The dollar rises and the Gulf basket loses 7%.','The dollar reverses and the basket gains 9%.',
    'Multiply the basket move by the invested weight. The balance earns zero in cash.',
    'Less exposure can soften a fall and also miss a rebound. These paired moves assume a relationship that can change.',
    w=>[-7*w,9*w]),
  cases('bonds','Will a shift into bonds limit an equity loss?', pct('Bond weight',40),ret,-6,
    'Stocks lose 12%. Bonds gain 5%.','Stocks lose 12%. Bonds lose 8%.',
    'Start with stocks and replace the selected share with bonds. Add the two weighted moves.',
    'When both markets fall, a bond allocation can still reduce the loss without keeping it inside your limit.',
    w=>[-12+17*w,-12+4*w]),
  cases('broad','Does sizing from yesterday’s volatility contain risk?', ['Risk target','%',5,18,1,12],['Realized volatility','%'],15,
    'Estimated volatility is 16%. Realized volatility is 18%.','The estimate stays at 16%. Realized volatility jumps to 32%.',
    'Divide the target by 16% and cap exposure at 100%. Multiply by realized volatility. Cash has no volatility here.',
    'A stale estimate can leave too much exposure when risk jumps. A flat section means the exposure cap is binding.',
    (_,x)=>[18,32].map(v=>v*Math.min(1,x/16)),true),
  cases('boom','How much damage can one holding do?', ['Single-name cap','%',5,30,1,15],['Contribution','pp'],-4,
    'A stock with a 25% starting weight loses 20%.','The same stock loses 45%.',
    'Use the smaller of the cap and the 25% starting weight. Multiply by the stock move. Other holdings are flat.',
    'Above the starting weight the cap does nothing. A smaller position limits the damage from one stock, while shared sector risks remain.',
    w=>[-20,-45].map(move=>Math.min(w,.25)*move)),
  cases('benchmark','When does stepping out beat staying invested?',pct('Equity exposure',60),gap,0,
    'The index falls 8%. A full exit costs 0.30%.','The index rebounds 6%. Trading costs stay the same.',
    'Multiply the share sold by the avoided index loss or missed gain, less a 0.30% cost on the amount sold. Cash earns zero.',
    'A positive gap means the rule beats holding the index. A late exit can turn a protective move into a missed recovery.',
    w=>[7.7*(1-w),-6.3*(1-w)]),
  cases('bull','How much growth exposure can the rate hedge protect?',pct('Share hedged',35),ret,-8,
    'Growth loses 12%. A rate hedge gains 15%.','Growth loses 12%. The hedge loses 4%.',
    'Add the hedge payoff times its size to the full growth return. Deduct a 1% premium on the hedged share.',
    'The hedge needs to respond to the reason growth fell. If it fails, its premium and loss compound the decline.',
    w=>[-12+14*w,-12-5*w]),
  cases('bridgewater','Does the mix still diversify when markets move together?',pct('Equity weight',40),['Annual volatility','%'],11,
    'Stock and bond volatility are 20% and 10%. Correlation is −0.30.','Volatility stays fixed. Correlation rises to +0.80.',
    'Scale each volatility by its weight. Add their squares and twice their product times correlation, then take the square root.',
    'A lower point means less variability. When correlation rises the two holdings offset each other less, even with unchanged weights.',
    w=>[-.3,.8].map(r=>Math.sqrt((20*w)**2+(10*(1-w))**2+400*w*(1-w)*r)),true),
  cases('blackstone','How much risk remains in listed private equity?',pct('Manager stock weight',50),ret,-9,
    'The market falls 8%. Manager shares have a market beta of 1.5.','The market still falls 8%. Credit stress subtracts another 10 points from manager returns.',
    'Multiply the market move by 1.5, add the credit shock, then apply the invested weight. The rest is cash earning zero.',
    'Listed managers can fall alongside public equities. Cutting market exposure alone may leave a separate credit loss.',
    w=>[-12*w,-22*w]),
  cases('brash','Can leverage absorb a reversal after financing?', ['Exposure multiple','×',.5,6,.1,1.5],ret,-20,
    'The asset gains 6%. Borrowing costs 2% for the period.','The asset loses 16%. Borrowing costs 4%.',
    'Multiply the asset return by exposure. For exposure above one, subtract the borrowing rate times the extra exposure.',
    'Borrowing amplifies losses and still costs money in a decline. This example omits margin calls, which can end a position earlier.',
    (_,x)=>[6*x-2*Math.max(0,x-1),-16*x-4*Math.max(0,x-1)]),
  cases('bounce','When should the reversal trade sit out?', ['Efficiency ratio','',.05,.8,.01,.28],['Net trade return','%'],0,
    'Recent losers beat winners by 1.1 points. Trading costs 0.4%.','Losers lag by 1.3 points. Trading costs 0.4%.',
    'Below 0.35, take the loser minus winner spread less costs per dollar of long exposure. At 0.35 or higher, hold cash at zero.',
    'A flat zero can meet a zero floor simply by sitting out. A choppy market signal does not guarantee the spread will reverse.',
    (_,x)=>x<.35?[.7,-1.7]:[0,0]),
  cases('blue','Does the growth tilt survive a change in leadership?',pct('Growth weight',70),ret,0,
    'Growth gains 14%. Real assets lose 6%.','Growth loses 12%. Real assets gain 10%.',
    'Weight growth by your setting and real assets by the balance. Add their return contributions.',
    'A tilt can help in one market and hurt in another. Look for a mix that meets the floor in both cases before favoring the highest point.',
    w=>[-6+20*w,10-22*w]),
  cases('bitdollar','What does limiting crypto exposure buy or give up?',pct('Crypto weight',30),ret,-10,
    'A crypto basket loses 30%. Trading costs 0.5% of exposure.','The basket gains 25%. Trading costs are unchanged.',
    'Subtract the fee from the basket return before applying the weight. Uninvested cash earns zero.',
    'Cash reduces losses and also dilutes gains. A single shock cannot show how a trend rule would have traded along the way.',
    w=>[-30.5*w,24.5*w]),
  cases('brown','Can a long real-assets and short growth trade cover its costs?',pct('Size of each leg',50),['Net spread return','%'],0,
    'Real assets gain 9%. Growth gains 3%.','Real assets gain 2%. Growth gains 11%.',
    'Subtract the growth return and a 1% borrowing cost from the real-asset return. Multiply by each leg’s size relative to capital.',
    'Both sides can rise while the trade loses money. The difference between them pays the borrowing bill. Two 100% legs mean 200% gross exposure.',
    w=>[5*w,-10*w]),
  cases('bottom','How much trading friction erases the rebound?', ['Round-trip cost','bp',0,300,5,80],['Net rebound','%'],0,
    'The basket rebounds 1.8% before costs.','The rebound is only 0.6% before costs.',
    'Divide basis points by 100 to get percentage points. Subtract that cost from the gross rebound.',
    'The zero crossing marks break-even. Small, thinly traded stocks can look attractive until the cost of buying and selling is included.',
    (_,x)=>[1.8-x/100,.6-x/100]),
  cases('bore','How close to market neutral is the hedge?', ['Hedge applied','%',0,100,1,85],['Absolute market effect','pp'],.25,
    'The index moves 10% in either direction.','The index move doubles to 20%.',
    'Subtract 0.24 times the hedge fraction from a starting beta of 0.20. Multiply the absolute beta by the size of the index move.',
    'The lowest point is near neutral. Past it the exposure changes sign and risk grows again. Stock-specific losses are outside this test.',
    w=>[10,20].map(m=>Math.abs(.2-.24*w)*m),true),
  cases('blunt','How much of the refiner move is still tradable?', ['Move before entry','bp',0,150,5,30],['Net trade return','%'],0,
    'After crude rises, refiners gain 1.2% from close to close.','The next session gains only 0.5% from close to close.',
    'Subtract the move missed before entry and 10 basis points of costs from the close-to-close return. All amounts use the prior close as the base.',
    'A signal can point the right way yet lose money if the move happens before the first tradable price.',
    (_,x)=>[1.1-x/100,.4-x/100]),
  cases('bleed','How much does insurance carry eat into protection?', ['Volatility holding cost','%',0,40,1,12],['Basket return','%'],0,
    'Bonds gain 8%, gold 4%, commodities lose 12% and volatility gains 50%.','Bonds lose 15%, gold gains 3%, commodities gain 18% and volatility gains 8%.',
    'Use weights of 40%, 30%, 20% and 10% respectively. Deduct the holding cost from the volatility leg before weighting it.',
    'A short volatility spike can help in a sudden selloff. In a slow decline, the cost of maintaining protection may outweigh its payoff.',
    (_,x)=>[7-.1*x,-.7-.1*x]),
  cases('beyond','What happens when the holding period changes the trade?', ['Horizon','days',2,80,1,20],['Net spread return','%'],0,
    'Recent winners beat losers by 2 points.','Recent winners lag losers by 1 point.',
    'Buy losers and short winners through day 10. Sit out days 11 to 19. Buy winners and short losers from day 20. Active trades cost 0.2 points.',
    'Steps reflect the rule switching direction, not a prediction of when markets will turn. Zero in the middle means no trade.',
    (_,x)=>x<=10?[-2.2,.8]:x<20?[0,0]:[1.8,-1.2]),
  cases('apac','How much does a currency hedge change the dollar return?',pct('Currency hedged',50),['Dollar return','%'],3,
    'Local stocks gain 8%. The local currency loses 10% against the dollar.','Local stocks gain 8%. The currency gains 7% against the dollar.',
    'Compound the 8% return with the currency move on the unhedged share. The hedged share earns 8% less a 1% hedge cost.',
    'A hedge can cushion a weak currency and give up a gain when it strengthens. Here the underlying holdings are identical in both cases.',
    w=>[-2.8+9.8*w,15.56-8.56*w]),
  cases('bankroll','When does call income compensate for lost upside?',pct('Share covered',50),gap,0,
    'The stock gains 3%. A call struck 5% higher pays a 2% premium.','The stock gains 14% with the same strike and premium.',
    'At expiry subtract stock gains above 5% from the premium. Multiply by coverage to compare with owning the stock alone.',
    'A negative gap means the stock alone did better. Premiums cushion only part of a loss. This example excludes dividends, fees and early exercise.',
    w=>[2*w,-7*w]),
  cases('borough','At what tax rate does the exempt yield pull ahead?', ['Tax rate','%',0,50,1,37],['After-tax yield gap','pp'],0,
    'An exempt bond yields 2.1%. A taxable bond yields 3.2%.','The taxable yield rises to 4%. The exempt yield stays at 2.1%.',
    'Multiply the taxable yield by one minus the tax rate. Subtract that net yield from 2.1%. Assume full exemption and equal credit risk.',
    'A positive gap favors the exempt yield under these assumptions. Fees, different maturities and actual tax treatment can change the comparison.',
    w=>[2.1-3.2*(1-w),2.1-4*(1-w)]),
  cases('brier','Is a more confident forecast more accurate?',pct('Forecast probability',70),['Brier score',''],.25,
    'The event happens in 7 of 10 trials.','The event happens in 4 of 10 trials.',
    'Use the same probability each time. Square its difference from each result (one or zero), then average the ten errors. A 50% forecast scores 0.25.',
    'Lower scores mean smaller errors. A confident miss is costly because errors are squared. Ten fictional trials cannot establish forecasting skill.',
    p=>[.7,.4].map(q=>q*(1-p)**2+(1-q)*p*p),true),
  cases('binnacle','Will assets keep pace with what is owed?', ['Asset duration','years',0,20,1,8],['Funding ratio','%'],95,
    'Rates rise 1 point. Liabilities have 15 years of duration.','Rates fall 1 point. Liability duration stays at 15 years.',
    'Start with equal assets and liabilities. Approximate each percentage change as minus duration times the rate change. Divide ending assets by ending liabilities.',
    'Below 100% means a shortfall. Matching durations reduces sensitivity to a parallel rate move. Larger or uneven changes need more than this approximation.',
    (_,x)=>[(100-x)/.85,(100+x)/1.15]),
  cases('barbell','What does the risky end add to a defensive mix?',pct('Risky weight',15),ret,-4,
    'Bills earn 2%. The risky holding gains 24%.','Bills earn 2%. The risky holding loses 36%.',
    'Multiply each move by its weight. Bills get the balance after the risky holding. Add the two results.',
    'A small risky position can still drive the loss. Compare the extra upside with the downside before concluding that a mostly safe mix is stable.',
    w=>[2+22*w,2-38*w])
];

export function design(id) {
  const s=studies.find(s=>s.id===id);
  if(!s) throw Error('Choose one of the listed studies.');
  return s;
}
export const clean = n => Number(n.toFixed(9));
export function score(s,x) {
  return s.calc(x/100,x).map(clean);
}
export function run(id,value,target,revealed=false) {
  const s=design(id);
  if (!Number.isFinite(value) || value<s.min || value>s.max ||
      Math.abs((value-s.min)/s.step-Math.round((value-s.min)/s.step))>1e-7)
    throw Error('Enter '+s.lever.toLowerCase()+' from '+s.min+' to '+s.max+' in steps of '+s.step+'.');
  if (!Number.isFinite(target)||Math.abs(target)>500||Number(target.toFixed(3))!==target)
    throw Error('Use a threshold between −500 and 500 with up to three decimals.');
  const passes=y=>s.lower?y<=target:y>=target;
  const rows=[],ranges=[];
  for(let i=0;i<=Math.round((s.max-s.min)/s.step);i++){
    const x=clean(s.min+i*s.step);
    const results=score(s,x).slice(0,revealed?2:1);
    const pass=results.every(passes);
    if(pass){
      if(rows.at(-1)?.pass) ranges.at(-1)[1]=x;
      else ranges.push([x,x]);
    }
    rows.push({x,results,pass});
  }
  const selected=rows[Math.round((value-s.min)/s.step)];
  return {id,value:selected.x,target,results:selected.results,pass:selected.pass,ranges,rows};
}
export function record(result,revealed){
  const {id,value,target}=result,s=design(id);
  const data={version:'labs-example-1',type:revealed?'review':'plan',source:'Illustrative scenarios only',
    id,value,target,lever:s.lever,unit:s.unit,measure:s.measure,suffix:s.suffix,rule:s.lower?'maximum':'minimum',setup:s.setup};
  if(revealed) Object.assign(data,{check:s.check,method:s.formula,results:result.results,pass:result.pass,ranges:result.ranges,rows:result.rows});
  return data;
}
export function reopen(data){
  if(!data||data.version!=='labs-example-1'||!['review','plan'].includes(data.type))
    throw Error('Choose a Labs plan or review saved by this version.');
  const revealed=data.type==='review',result=run(data.id,data.value,data.target,revealed);
  const current=record(result,revealed);
  // Ignore any cached display values. A changed rule or scenario is a different test.
  for(const k of Object.keys(current)){
    if(typeof current[k]==='string'&&current[k]!==data[k]) throw Error('This file uses a different test definition.');
  }
  return {result,revealed};
}
