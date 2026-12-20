// Scenario marks on an invented synchronized tape, distinct from the catalog.
// Each study decomposes net USD into signed amounts for the on-screen ledger.
export function extendResearch({axis,field,study,price,result,mark,money,cdf,lots}){
 const pct=(s,v=0,l=-30,h=30)=>axis(s,'%',v,l,h,.5),bp=(s,v=0)=>axis(s,'bp',v,-100,100,1);
 const vol=(s,v=25)=>pct(s,v,5,85),usd=(s,v,a=0,b=100)=>axis(s,'$',v,a,b,.5);
 const fee=field('Total costs ($)',10,0,10000),size=field('Notional ($)',10000,100,10000000);
 const pos=v=>Math.max(0,v),call=(s,k,d,v)=>mark({kind:'call',strike:k},s,d,v,0),straddle=(s,d,v)=>2*call(s,100,d,v)-s+100;
 const V='Volatility',E='Equity overlays',F='FX and commodities',R='Interest rates',C='Digital assets';
 const clocks=' Fictional synchronized marks at 20:00 UTC on March 3, 2025. Day counts run from that instant. Any hedge reset uses the same UTC hour. No early exercise, margin cash flows or interest unless specified.';
 const venue=' Fictional venue D, USD collateral. Funding clocks are 00:00, 08:00 and 16:00 UTC where applicable. An outage charge stresses a delayed exit. No liquidation engine or credit recovery.';
 const add=(id,name,group,parent,x,y,terms,cases,what,when,risk,chart,basis,calc)=>{
  study(id,name,group,parent,id==='equity_roll'?'Relative value':id==='clean_dark'?'Generation margin':'Net P&L',x,y,terms,cases,[what,when,risk,chart,basis+clocks+(group===C?venue:'')],(x,y,t)=>{
   const [parts,reason]=calc(x,y,t),r=result('',parts);
   r.note=money(r.value)+' net. '+reason;
   return r;
  });
 };
 const vs=field('USD per variance point',2,.01,100);
 add('dispersion','Index dispersion',V,'eqd_variance_swap',vol('Component vol',30),pct('Correlation',50,-100,100),[vs,fee],[[30,0],[30,90],[15,50]],
 'Buy variance on two equal-weight names and sell variance on their index. Variance is volatility squared.',
 'Test whether large individual moves can cancel inside a diversified index.',
 'Shared shocks raise correlation and can erase the gap. Real portfolios have unequal weights, changing constituents and jumps.',
 'At fixed component volatility, greater correlation shrinks the gap. At 100% the index moves with both stocks.',
 'Matched 30-day realized volatility in annual percent. Both names have the same volatility. The component basket pays above 25² and the index leg pays below 20². Constant weights, equal variance notionals.',
 (x,y,[n,c])=>[{'Components':n*(x*x-625),'Short index':n*(400-x*x*(1+y/100)/2),'Costs':-c},'The realized variance gap is '+(x*x*(1-y/100)/2).toFixed(2)+' points. It must exceed 225 points plus costs per unit.']);
 add('gamma_scalp','Gamma scalping',V,'eqd_long_call',usd('Day 1 spot',108,65,135),usd('Day 2 spot',100,65,135),
 [volField(),field('Hedge cost (bp)',5,0,200),lots()],[[110,100],[100,100],[90,80]],
 'Buy a 30-day call and offset its price sensitivity, called delta, with shares. Recalculate the hedge after one day.',
 'Compare a round trip with a flat path ending at the same price. A hedge reset can lock in part of a large move.',
 'Trading and time decay can consume the gains. Overnight jumps and continuous rebalancing would produce different results.',
 'The horizontal axis changes the intermediate price. Compare two paths at the same final price to isolate the effect of resetting the hedge.',
 'Spot and strike start at $100. European call at constant implied volatility (IV), zero rates and no dividends. Trade the exact share delta at entry and day one. Close option and hedge on day two. Pay costs on absolute share turnover.',
 (x,y,[v,b,q])=>{const n=100*q,d=s=>v/100*Math.sqrt(s/365),a=cdf(d(30)/2),h=cdf(Math.log(x/100)/d(29)+d(29)/2);
 return [{'Call change':n*(call(y,100,28,v)-call(100,100,30,v)),'First hedge':-n*a*(x-100),'Reset hedge':-n*h*(y-x),'Trading costs':-n*b/1e4*(100*a+x*Math.abs(h-a)+y*h)},'The short hedge resets from '+(a*n).toFixed(2)+' to '+(h*n).toFixed(2)+' shares. A reversal changes what that trade earns.'];});
 function volField(){return field('Implied volatility (%)',25,5,100);}
 add('vol_arb','Volatility arbitrage',V,'eqd_variance_swap',vol('Realized vol',26),vol('Strike vol',22),[vs,fee],[[30,20],[20,20],[15,30]],
 'Buy a variance swap that settles on the square of realized volatility relative to its strike.',
 'Stress a view that future fluctuations will exceed the price built into the contract.',
 'The word arbitrage gives no guarantee. A quiet market can lose the fixed variance payment and jumps can dominate the fixing.',
 'The zero crossing sits above the strike when costs are positive. Squaring volatility makes equal changes worth more at higher levels.',
 'One matched 30-day realized window. Annualized volatility in percent, variance in squared percentage points. Uncapped settlement.',
 (x,y,[n,c])=>[{'Realized leg':x*x*n,'Strike leg':-y*y*n,'Costs':-c},'Realized variance is '+(x*x-y*y).toFixed(2)+' points relative to the strike before cost.']);
 add('skew','Skew reversal',V,'eqd_bespoke_option',vol('Put IV',35),vol('Call IV',25),[field('Net debit ($/share)',1,-20,20),lots()],[[45,20],[25,25],[20,45]],
 'Buy a downside put and sell an upside call. Compare their prices when implied volatility differs by strike.',
 'Explore a market that prices downside insurance more richly than upside participation.',
 'A short call can lose without bound if the stock rallies. Holding spot fixed hides that risk in this view.',
 'Higher put volatility raises the mark. Higher call volatility makes the short leg more expensive to close. Equal volatility need not mean equal premiums.',
 'Spot $100, 30 days remaining, $90 put and $110 call, European marks at zero rates. IV inputs are two nodes only. Net debit includes entry charges.',
 (x,y,[p,q])=>[{'Long put':100*q*(call(100,90,30,x)-10),'Short call':-100*q*call(100,110,30,y),'Entry':-100*q*p},'Put volatility minus call volatility is '+(x-y)+' percentage points. Strike distance also affects the two marks.']);
 add('term_vol','Volatility term structure',V,'eqd_variance_swap',vol('Near realized',22),vol('Later realized',28),[vs,fee],[[20,35],[25,25],[40,20]],
 'Buy 60-day variance and sell 30-day variance. The longer contract contains both the near and later windows.',
 'Compare changes in volatility timing without treating overlapping tenors as independent months.',
 'The two contracts share the first month. Annualization, jumps and settlement rules can change the hedge.',
 'Raising later volatility helps the long leg alone. Raising near volatility helps only half of the long leg while hurting the whole short leg.',
 'Equal 30-day blocks of annualized realized variance. Long 60-day strike 25%, short 30-day strike 22%. Equal dollar variance weights.',
 (x,y,[n,c])=>[{'Long 60 days':n*((x*x+y*y)/2-625),'Short 30 days':n*(484-x*x),'Costs':-c},'The full-window volatility is '+Math.sqrt((x*x+y*y)/2).toFixed(2)+'%. The near month enters both legs.']);
 add('vix_calendar','VIX futures calendar',V,'eqd_volatility_swap',axis('Front future','pts',19,5,65,.5),axis('Back future','pts',23,5,65,.5),[field('USD per point',1000,1,10000),fee],[[18,24],[23,25],[32,22]],
 'Buy the later volatility future and sell the nearer one. Profit depends on how their price difference changes.',
 'Examine a temporary jump concentrated in the nearest expiry, or a steepening volatility curve.',
 'The futures can move differently from spot volatility. A near-term spike can cause a large loss and a margin call.',
 'The spread breaks even before cost when the later price is two points above the front. Moving both prices equally preserves the spread.',
 'Illustrative 30-day and 60-day contracts entered at 20 and 22 points. Both are marked before either expires. No spot index replication or roll.',
 (x,y,[m,c])=>[{'Long back':m*(y-22),'Short front':m*(20-x),'Costs':-c},'The back minus front spread is '+(y-x)+' points versus two at entry.']);
 add('earnings_vol','Earnings volatility',V,'eqd_volatility_swap',pct('Event move',6,-25,25),usd('Straddle debit',5,0,20),[lots(),fee],[[10,5],[0,5],[-10,5]],
 'Buy a call and put at the same strike before an announcement. Both expire just after it.',
 'Compare the magnitude of a single earnings move with the total premium paid for movement in either direction.',
 'Getting the direction right can still lose money. A small move may leave most of the premium unrecovered.',
 'The V-shaped trough is the strike. Each side must recover both premiums and fees before showing a profit.',
 'One-day $100 straddle, $100 initial stock. Only the announcement moves the price. Both options cash settle at expiry.',
 (x,y,[q,c])=>[{'Call':pos(x)*100*q,'Put':pos(-x)*100*q,'Premium':-100*q*y,'Costs':-c},'The absolute move of $'+Math.abs(x)+' per share must cover $'+(y+c/(100*q)).toFixed(2)+' including fees.']);
 add('tail_hedge','Tail hedge',V,'eqd_protective_put',price('Expiry price',85),usd('Put cost',2,0,20),[field('Put strike ($)',90,20,150),lots()],[[60,2],[100,2],[130,2]],
 'Pair shares with one protective put per hundred shares to set a terminal floor.',
 'Estimate how much of a sharp loss insurance offsets and how the premium reduces a rally.',
 'Protection lasts only to expiry. Premiums recur when protection is renewed. Shares and hedge must match.',
 'Below the strike the combined line flattens. Above it the portfolio tracks the shares less the premium.',
 'Stock entered at $100. Matched 30-day European put and stock marked at expiry, premium includes fees.',
 (x,y,[k,q])=>[{'Stock':100*q*(x-100),'Put':100*q*pos(k-x),'Premium':-100*q*y},'The insured value after premium cannot fall below '+money((k-y)*100*q)+' at this expiry under these assumptions.']);
 add('delta_book','Delta-hedged book',V,'eqd_long_call',price('Next spot',106),vol('Next IV',30),[volField(),lots(),fee],[[100,15],[100,35],[115,25]],
 'Buy a call and put, then hedge their combined initial sensitivity with shares for one day.',
 'Separate the first-order stock exposure from time decay, changes in volatility and larger price moves.',
 'The initial hedge goes stale as prices move. A delta-neutral start does not remove volatility or jump risk.',
 'Curvature remains after the initial slope is hedged. At unchanged spot the difference comes from time passing, volatility and costs.',
 'Spot and strike $100. Matched 30-day European straddle repriced with 29 days left, zero rates and no dividends. Hold the entry hedge through the next close.',
 (x,y,[v,q,c])=>{const delta=100*q*(2*cdf(v/200*Math.sqrt(30/365))-1);return [{'Option book':100*q*(straddle(x,29,y)-straddle(100,30,v)),'Share hedge':-delta*(x-100),'Costs':-c},'The opening short hedge is '+delta.toFixed(2)+' shares. Subsequent price changes alter the option sensitivity.'];});
 add('swaption_calendar','Swaption calendar',R,'swaption_european',bp('Swap move',20),axis('Normal vol','bp',75,5,200,1),[field('Annuity ($/bp)',50,1,5000),field('Debit ($)',400,0,50000),fee],[[0,40],[0,120],[80,75]],
 'Sell a near payer option on a swap and buy a later payer. A payer benefits when its swap rate rises above the strike.',
 'Test how much time value remains after the first exercise date.',
 'Different forward swap rates and changing annuities can break this offset. Parallel shifts do not eliminate curvature.',
 'Near the common strike the later option retains the most time value. Large parallel moves in either direction diminish the difference.',
 'Both forwards start at the same strike and shift together. First expiry in 30 days. Later expiry has 90 days remaining. Normal Bachelier mark with fixed equal dollar annuity per bp. Residual parallel delta equals later payer delta less the exercised near delta.',
 (x,y,[m,p,c])=>{const s=y*Math.sqrt(90/365),z=x/s;return [{'Later payer':m*(x*cdf(z)+s*Math.exp(-z*z/2)/Math.sqrt(2*Math.PI)),'Near settlement':-m*pos(x),'Debit':-p,'Costs':-c},x===0?'The short payer is at the exercise boundary. Parallel sensitivity differs on the two sides.':'Local parallel sensitivity is '+money(m*(cdf(z)-Number(x>0)))+' per bp.'];});
 add('futures_hedge','Bond futures hedge',R,'treasury_lock',bp('Bond yield',25),bp('Futures yield',25),[field('Bond DV01 ($)',525,0,50000),field('Future DV01 ($)',80,1,2000),field('Short contracts',6,0,500,true),fee],[[30,30],[30,10],[-30,-30]],
 'Short futures against a bond portfolio. DV01 measures the approximate dollar change for one basis point of yield movement.',
 'Check whether rounding to whole contracts leaves a material exposure to interest rates.',
 'The deliverable bond can change and yields can diverge. The linear estimate ignores convexity.',
 'Move both yields together to test the residual hedge. Move just one to see the cost of a mismatch.',
 'Same daily close, one futures expiry. Fixed positive DV01 magnitudes. A rise in yield reduces the cash bond value and benefits a short future.',
 (x,y,[a,b,q,c])=>[{'Cash bonds':-x*a,'Short futures':y*q*b,'Costs':-c},'A parallel one bp rise changes the book by '+money(q*b-a)+' before fees.']);
 add('carry_basket','Currency carry basket',F,'fx_outright_forward',pct('Currency A',2),pct('Currency B',-1),[size,field('Annual carry A (%)',5,-30,30),field('Annual carry B (%)',3,-30,30),fee],[[0,0],[3,-3],[-5,-5]],
 'Hold equal dollar exposures to two foreign currencies financed in dollars. Positive carry is the rate advantage earned while holding them.',
 'Test whether interest income can absorb a simultaneous fall in both exchange rates.',
 'Funding costs and exchange rates can change together. Currency weakness can exceed a year of carry in days.',
 'The flat-price case isolates the interest differential. Opposing moves partly offset while joint declines compound the loss across positions.',
 'USD per foreign unit. Fixed-notional 90-day simple carry on 360, additive currency returns. No reinvestment or carry translation.',
 (x,y,[n,a,b,c])=>[{'Currency A':n*x/200,'Currency B':n*y/200,'Carry':n*(a+b)/800,'Costs':-c},'The basket earns '+money(n*(a+b)/800)+' of carry before exchange-rate moves and costs.']);
 add('triangle','Triangular cross rates',F,'fx_spot',axis('EUR/USD ask','USD',1.1,.9,1.3,.005),axis('EUR/JPY bid','JPY',165,130,200,.5),[size,field('USD/JPY ask',150,80,250),fee],[[1.1,165],[1.1,167],[1.12,165]],
 'Convert dollars to euros, sell euros for yen, then buy dollars with the yen. Compare the round trip with the original amount.',
 'Check the direction of quotes and whether a cross-rate discrepancy survives fees.',
 'All three prices must be available at the same size and instant. A stale quote or partial fill leaves currency exposure.',
 'The zero contour follows the synthetic cross plus fees. A higher euro ask reduces the euros the same dollars buy.',
 'Synchronized executable-side assumptions at one fictional venue. EUR/USD is dollars per euro, EUR/JPY is yen per euro and USD/JPY is yen per dollar. No rounding or latency.',
 (x,y,[n,r,c])=>[{'Starting USD':-n,'Round trip':n*y/(x*r),'Costs':-c},'The synthetic cross is '+(x*r).toFixed(3)+' yen per euro. A higher direct bid must still pay for fees.']);
 add('clean_dark','Clean dark spread',F,'com_swap',axis('Power','$/MWh',90,0,200,1),axis('Coal','$/t',100,20,250,1),[field('Coal tonnes/MWh',.4,.1,2),field('CO₂ tonnes/MWh',.9,0,3),field('Carbon ($/t)',45,0,250),field('Output (MWh)',100,1,5000),fee],[[90,100],[60,120],[130,90]],
 'Subtract delivered coal and emissions allowances from power revenue to estimate generation margin.',
 'Test how a fuel shock or emissions price could make running the plant uneconomic.',
 'Transport, outages, startup constraints and coal quality can materially change the margin.',
 'Higher coal prices push up the power price required to break even. Changing carbon cost shifts that whole boundary.',
 'One matched delivery hour at a fictional hub. Delivered coal and carbon in USD per metric tonne. Fixed tonnes per megawatt-hour and fixed generation.',
 (x,y,[h,e,p,q,c])=>[{'Power':q*x,'Coal':-q*h*y,'Emissions':-q*e*p,'Costs':-c},'Power must cover '+money(h*y+e*p+c/q)+' per MWh including the stated costs.']);
 add('intercommodity','Intercommodity spread',F,'com_crush_spread',usd('Wheat per bushel',6,2,14),usd('Corn per bushel',4,1,12),[field('Bushels per leg',5000,1,50000),fee],[[6,4],[8,5],[5,6]],
 'Buy wheat futures and sell corn futures. The trade gains when the wheat price rises relative to corn.',
 'Study substitution between grains for a matched delivery month.',
 'Equal bushels are different physical weights and dollar exposures. Quality and transport can break the relationship.',
 'A parallel dollar move leaves the spread unchanged. The trade loses when corn gains more per bushel than wheat.',
 'Same fictional inland hub and June delivery. Entry wheat $6 and corn $4 per standard bushel of each crop. Equal bushel quantities. No delivery costs.',
 (x,y,[q,c])=>[{'Wheat':q*(x-6),'Corn':q*(4-y),'Costs':-c},'The spread is '+money(x-y)+' per bushel versus $2 at entry.']);
 const outage=field('Outage cost ($)',0,0,50000);
 add('perp_funding','Perpetual funding',C,'cost_of_funds',axis('Funding / 8h','bp',2,-20,20,.5),pct('Basis change',0,-5,5),[size,field('Settled intervals',9,0,90,true),fee,outage],[[3,0],[-3,0],[3,2]],
 'Buy the asset and short an equal perpetual contract. Positive funding transfers cash to the short at each scheduled fixing.',
 'Measure how a change in funding direction or a widening futures premium affects a hedged holding.',
 'An exchange outage can block an exit. Collateral can be liquidated before offsetting positions converge.',
 'At zero basis change the slope shows funding income across settled intervals. A rising premium hurts the short.',
 'Static USD notional. Only completed eight-hour intervals accrue. Basis change is the increase in the perpetual premium as a percentage of opening spot. Spot exposure cancels by assumption.',
 (x,y,[n,h,c,o])=>[{'Funding':n*h*x/10000,'Basis':-n*y/100,'Costs':-c,'Outage':-o},'The '+h+' settled intervals transfer '+money(n*h*x/10000)+' to the hedged book before the basis change.']);
 add('crypto_carry','Digital cash and carry',C,'com_future',pct('Entry premium',4,-10,20),pct('Exit premium',0,-10,20),[size,field('Annual funding (%)',8,0,100),field('Holding days',30,1,90,true),fee,outage],[[4,0],[4,4],[4,8]],
 'Buy a spot asset with borrowed cash and short a dated future against it. Realize the reduction in the price gap.',
 'Test whether the initial premium pays for borrowing and a delayed close.',
 'A forced early exit can leave a wide gap. Borrowing availability, collateral and venue credit risk matter.',
 'The result improves when the entry premium exceeds the exit premium by more than financing and costs.',
 'Both premiums are USD spreads divided by initial spot. Close on or before day 90. Financing uses actual days/365. Exit premium is a stress input, normally zero at common settlement. No periodic perpetual funding.',
 (x,y,[n,r,d,c,o])=>[{'Basis convergence':n*(x-y)/100,'Financing':-n*r*d/36500,'Costs':-c,'Outage':-o},'Borrowing costs '+money(n*r*d/36500)+' over the holding period. The spread must cover this and other costs.']);
 add('crypto_vol','Digital volatility calendar',C,'eqd_calendar_spread',price('Spot at expiry',104),vol('Remaining IV',65),[field('Debit ($/unit)',4,-20,100),field('Asset units',10,.1,10000),fee,outage],[[100,70],[130,70],[100,30]],
 'Sell a seven-day straddle and own a 35-day straddle on the same digital asset. Close the later pair at the first expiry.',
 'Study a short-lived volatility spike versus a sustained repricing of the later options.',
 'Continuous trading does not guarantee continuous access. Gaps and venue-specific settlement marks can overwhelm the residual value.',
 'Near the strike the remaining options have substantial time value. Large moves can leave less time value after paying the expiring leg.',
 'European strike $100, zero rates and 28 days remaining. USD per asset unit. Both legs use the same settlement price. No perpetual position or funding accrual.',
 (x,y,[p,q,c,o])=>[{'Long pair':q*straddle(x,28,y),'Short expiry':-q*Math.abs(x-100),'Debit':-q*p,'Costs':-c,'Outage':-o},'The surviving time value is '+money(q*(straddle(x,28,y)-Math.abs(x-100)))+' before debit and exit costs.']);
 for(const side of [1,-1]){
 const up=side===1;
 add(up?'call_ladder':'put_ladder',up?'Call ladder':'Put ladder',E,up?'eqd_bull_call_spread':'eqd_bear_put_spread',price('Expiry price',105),usd('Net debit',1,-5,10),[field('Wing spacing ($)',10,2,25),lots()],up?[[100,1],[115,1],[150,1]]:[[100,1],[85,1],[50,1]],
 'Buy one at-the-money '+(up?'call and sell two calls at successively higher strikes.':'put and sell two puts at successively lower strikes.'),
 'Test a moderate '+(up?'rise':'decline')+' that reaches the first sold strike without running through the second.',
 up?'Beyond the upper strike an uncovered short call creates unlimited upside loss. The chart ends before the risk does.':'Below the lowest strike the excess short put loses as the stock falls. A zero stock price bounds that loss, which can still be large.',
 'The first bend ends the profitable slope. The second bend reverses it as the extra short option begins to pay its buyer.',
 'One 30-day expiry. Long strike $100. Sold strikes are one and two equal spacings '+(up?'above':'below')+' $100. Signed net debit includes fees. Standard 100-share contracts.',
 (x,y,[w,q])=>{const z=side*(x-100),n=100*q;return [{'Long option':n*pos(z),'First short':-n*pos(z-w),'Extra short':-n*pos(z-2*w),'Entry':-y*n},'The extra short starts losing '+(up?'above ':'below ')+money(100+2*w*side)+'. '+(z>2*w?'That strike has been crossed.':'It has no intrinsic value here.')];});
 }
 add('capped_put_write','Capped put-write',E,'eqd_bear_put_spread',price('Expiry price',85),usd('Protection cost',1,0,10),[field('Short credit ($)',3,0,20),field('Floor strike ($)',80,10,94),lots()],[[60,1],[90,1],[110,1]],
 'Sell a $95 put and spend part of the premium on a lower-strike put to limit losses.',
 'Compare the protection cost with the reduction in a deep downside loss.',
 'Premium income is limited. The position can still lose most of the strike difference. Early assignment can change cash needs.',
 'Below the floor the long put offsets further losses. Above $95 only the net premium remains.',
 'Matched 30-day cash settlement on 100 shares per contract. Quoted premiums include costs. The floor strike is below the short strike.',
 (x,y,[p,k,q])=>[{'Premium in':p*100*q,'Protection':-y*100*q,'Short put':-100*q*pos(95-x),'Long put':100*q*pos(k-x)},'The difference from a bare short put is '+money((pos(k-x)-y)*100*q)+' including premium.']);
 add('buy_write','Laddered buy-write',E,'eqd_covered_call',price('Final stock',110),price('First expiry',102),[field('Strike ($)',105,50,150),field('Initial credits ($/share total)',4,0,30),field('Roll credit ($)',1,0,20),lots()],[[115,95],[115,115],[65,100]],
 'Own two stock lots and sell calls on staggered dates. Cash settle the first call, then write a replacement for the final date.',
 'Compare two paths with the same final price but different prices when the first contract rolls.',
 'Covered calls still absorb stock losses. A rally followed by a reversal can leave a large first settlement and a stock loss.',
 'Raise the first price past the strike to see the roll cost. At the final date both calls cap further gains on the two lots.',
 'Two lots of 100 shares bought at $100 per unit of size. Day 15 and day 30 expiries. All calls share a strike and cash settle. Initial credits sum both calls. Replacement credit is assumed available, net of costs.',
 (x,y,[k,p,r,q])=>[{'Shares':200*q*(x-100),'Premiums':100*q*(p+r),'First expiry':-100*q*pos(y-k),'Final calls':-200*q*pos(x-k)},'The early settlement costs '+money(100*q*pos(y-k))+'. A later fall cannot reverse that payment.']);
 add('earnings_calendar','Earnings calendar',V,'eqd_calendar_spread',price('Event close',105),vol('Post-event IV',22),[field('Net debit ($)',1,0,20),field('Event move SD (%)',6,0,30),lots()],[[100,20],[115,20],[100,45]],
 'Sell an announcement-week call and own a later call across the same earnings release. Mark the survivor after the news.',
 'Compare what remains after a one-off event disappears from both maturities.',
 'The event move can be much larger than its assumed standard deviation. The later volatility can drop as well.',
 'At the strike the remaining call has the most time value. The gap between actual and anticipated movement is separate from the net debit.',
 'Strike and entry spot $100. Near expiry on day 7 at release. Far option has 30 days left at zero rates. The event adds its squared percentage move to pre-event total variance. That diagnostic sets no cash flow. Actual assumed debit includes costs.',
 (x,y,[p,s,q])=>[{'Far mark':100*q*call(x,100,30,y),'Near expiry':-100*q*pos(x-100),'Debit':-100*q*p},'The event adds '+(s*s).toFixed(2)+' squared percentage points of variance before release. The realized move was '+Math.abs(x-100)+'%.']);
 for(const sector of [false,true]){
 add(sector?'sector_hedge':'beta_hedge',sector?'Sector-matched basket hedge':'Beta-weighted index hedge',E,'eqd_trs',pct('Index move',-8),pct('Sector gap',-5),[size,field('Portfolio beta',1.2,0,3),field('Sector tilt (%)',60,0,100),field(sector?'Coverage of both legs (%)':'Coverage of beta exposure (%)',100,0,200),...(sector?[field('Sector tracking (%)',85,-100,100)]:[]),fee],[[-10,0],[-10,-8],[5,10]],
 'Offset a stock portfolio using '+(sector?'an index short and a second hedge against the sector’s excess move.':'an index short scaled to its market sensitivity, or beta.'),
 sector?'Examine whether a sector hedge still works when its response diverges from the portfolio.':'Check how much sector risk survives even a perfectly sized index hedge.',
 'Beta and sector co-movement can change abruptly. Tracking describes how much of a sector shock reaches the hedge. It is an assumption.',
 sector?'At full coverage and full tracking both slopes vanish. Reduce tracking to see sector exposure reappear.':'At full coverage the market slope vanishes. The sector gap still changes profit because the index lacks that tilt.',
 'One matched close. Portfolio return equals beta times market plus sector weight times excess return. Hedge coverage scales '+(sector?'both short legs. Tracking scales only the sector short.':'the market short only. The sector tilt is a separate illustrative assumption.'),
 (x,y,[n,b,w,h,r,c])=>[{'Market':n*b*x/100,'Sector tilt':n*w*y/1e4,'Index hedge':-n*b*x*h/1e4,...(sector?{'Sector hedge':-n*w*y*h*r/1e8}:{}),'Costs':-(sector?c:r)},'Residual sector exposure is '+money(n*w/100*(1-(sector?h*r/1e4:0)))+'. A one point sector gap moves one percent of that amount.']);
 }
 add('equity_roll','Equity futures roll',E,'eqd_forward',pct('Funding rate',5,-5,15),axis('Dividends','pts',10,0,60,.5),[field('Spot index',4000,100,10000),field('Roll paid (pts)',30,-200,300),field('USD per point',50,1,500),fee],[[5,10],[2,15],[8,0]],
 'Compare the market price paid to extend a long index future with the financing and dividends over the extra term.',
 'Check how much a quoted roll departs from an assumed fair spread.',
 'A theoretical discount can disappear before the trade is closed. Dividend forecasts and actual funding can change.',
 'Higher financing raises fair carry. More dividend points reduce it. Zero shows where the quoted roll and costs consume the modeled advantage.',
 'Near contract converges to spot. Add 90 days of simple financing on 360 and subtract cash dividends expressed as index points. USD per point converts fair spread less paid spread to a relative mark.',
 (x,y,[s,p,m,c])=>[{'Financing':s*m*x/400,'Distributions':-y*m,'Roll paid':-p*m,'Costs':-c},'The fair extension is '+(s*x/400-y).toFixed(2)+' index points. This is a value comparison before convergence.']);
 add('dividend_strip','Dividend futures strip',E,'eqd_forward',axis('Year one','pts',50,0,100,1),axis('Year two','pts',55,0,100,1),[field('USD per point',100,1,500),field('Funding rate (%)',4,0,20),fee],[[50,55],[30,60],[65,40]],
 'Buy two dividend futures that settle on separate annual distribution totals. Discount the two differences to today.',
 'Identify whether an apparent dividend shortfall is concentrated in one year or persists.',
 'Dividend cuts can affect both years. Daily futures margin cash flows differ from the simplified discounted settlements.',
 'Both higher totals help. At positive rates a later point contributes less to today’s value.',
 'Two annual windows, fixed entry levels of 50 and 55 dividend points. Discount once for year one and twice for year two at the stated effective annual rate.',
 (x,y,[m,r,c])=>[{'Year one':m*(x-50)/(1+r/100),'Year two':m*(y-55)/(1+r/100)**2,'Costs':-c},'Relative to entry, year one differs by '+(x-50)+' points and year two by '+(y-55)+' before discounting.']);
 add('grain_fly','Grain calendar butterfly',F,'com_calendar_spread',usd('Middle month',6,1,12),usd('Near month',5,1,12),[field('Far month ($/bu)',7,0,25),field('Bushels per unit',5000,1,50000),fee],[[6,5],[7,5],[5,6]],
 'Buy one near and one far grain future and sell two in the middle month.',
 'Test whether a delivery bottleneck affects one harvest month more than adjacent months.',
 'Storage, grade and delivery constraints can drive the middle month far away from its neighbors.',
 'The position gains when the wings rise relative to the middle. A common increase across all three months cancels.',
 'Same grain grade, inland hub and USD per bushel. May, July and September entry prices are $5, $6 and $7. All three contracts are marked at one close.',
 (x,y,[z,q,c])=>[{'May':q*(y-5),'July':-2*q*(x-6),'September':q*(z-7),'Costs':-c},'The middle contract is '+money(x-(y+z)/2)+' relative to the wing average. Its weight is twice that of either wing.']);
 add('power_hours','Peak and off-peak power',F,'com_swap',axis('Peak','$/MWh',80,-50,200,1),axis('Off-peak','$/MWh',40,-50,200,1),[field('Peak hours',16,1,23,true),field('Peak MW',1,.1,100),field('Off-peak MW',2,.1,100),fee],[[80,40],[100,60],[60,70]],
 'Buy peak-hour power and sell off-peak power. Multiply each price move by the actual hours and load for that block.',
 'Check whether megawatts that appear offsetting still leave unequal daily energy exposure.',
 'Weather, holiday definitions and 23 or 25 hour days can change the hour counts and realized load.',
 'A common price move cancels only if peak and off-peak megawatt-hours match. Compare the two slopes.',
 'One fictional 24-hour day at a single node. Peak entered at $80 per MWh and off-peak at $40. No losses or balancing charges beyond the fee.',
 (x,y,[h,p,q,c])=>[{'Peak':h*p*(x-80),'Off-peak':(24-h)*q*(40-y),'Costs':-c},'The net energy exposure is '+(h*p-(24-h)*q).toFixed(2)+' MWh. That is the dollar effect of a common $1 price move.']);
}
