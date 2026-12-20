import {extendInstitutional} from './institutional.mjs';
import {extendResearch} from './cross.mjs';
// Research examples have their own inventory. A related catalog ID is a reading
// link, never approval of the study or a claim to observed prices.
import {mark,cdf} from './engine.mjs';
import {money} from '../../assets/quant/common.mjs';
export const studies=Object.create(null);
export const STUDY_VERSION='bb-block/research-1';
const axis=(label,unit,value,min,max,step)=>({label,unit,value,min,max,step});
const field=(label,value,min=0,max=1000,integer=false)=>({label,value,min,max,integer});
const price=(label,value)=>axis(label,'$',value,40,160,.5);
const lots=()=>field('Contracts per leg',1,1,10000,true);
const contractShares=q=>100*q;
const result=(note,parts,extra={})=>{
  const net=Object.values(parts).reduce((a,b)=>a+b,0);
  return {note,parts,value:Math.abs(net)<1e-8?0:net,...extra};
};
function study(id,name,family,parent,metric,x,y,terms,cases,lesson,compute,extra={}){
  const [dek,when,risk,reading,basis]=lesson;
  studies[id]={id,name,family,parent,metric,x,y,terms,cases,dek,guide:[when,risk,reading],basis,compute,unit:'USD',...extra};
}
study('wheel_cycle','Wheel · one assignment cycle','Equity lifecycle','eqd_covered_call','Cycle P&L',
 price('Final stock price',105),price('First expiry',90),
 [field('Put strike ($)',95,1,150),field('Put premium ($)',2),field('Call strike ($)',105,1,200),field('Call premium ($)',1.5),field('Dividend per share ($)',0),lots()],
 [[105,90],[105,100],[65,90]],[
 'Sell a cash-secured put. If assigned, buy the shares and sell a covered call for the second expiry. Otherwise the cash stays idle.',
 'Compare taking ownership after a decline with collecting only the put premium. The second premium depends on acquiring the shares.',
 'A collapse after assignment can outweigh both premiums. The call caps a rebound. Real assignment can happen early, including around dividends.',
 'Compare the first two buttons. The final stock price is identical. Ownership changes only when the first price falls below the put strike. Once shares are owned the result flattens above the call strike.',
 'One put and, only after assignment, one covered call per 100 shares. Strictly in the money at each expiry means exercise. One dividend between expiries goes to stockholders. Uncalled shares use a final market value. No repeat put, early assignment, interest or fees. Premiums are assumed available.'
 ],(x,y,[k,p,h,c,d,n])=>{
   const q=contractShares(n),assigned=y<k,called=assigned&&x>h,held=assigned&&!called?q:0;
   const security=q*k,entry=q*p,first=assigned?q*(c-k):0;
   const events=[
     ['Open put',entry,security,0,'Short '+n+' put'+(n===1?'':'s')],
     ['First expiry',first,0,assigned?q:0,assigned?'Short '+n+' covered call'+(n===1?'':'s'):'None'],
     ['Dividend',assigned?q*d:0,0,assigned?q:0,assigned?'Call outstanding':'None'],
     ['Final expiry',called?q*h:0,0,held,'None']
   ];
   const note=!assigned?'No put assignment. Only the put premium remains. There is no stock or second option.':
     'Put assigned. '+(called?'The call transfers '+q+' shares at '+money(h)+', so further upside goes to the buyer.':
       'The call expires unexercised. You still hold '+q+' shares marked at '+money(x)+' each.');
   return result(note,{'Put premium':entry,'Stock purchase':assigned?-security:0,'Call premium':assigned?q*c:0,
     'Dividend':assigned?q*d:0,'Call delivery':called?q*h:0,'Remaining stock value':held*x},
     {events,held,security,endingMark:held*x});
 },{mapOnly:true});
for(const diagonal of [false,true]){
 const id=diagonal?'double_diagonal':'double_calendar';
 study(id,diagonal?'Double diagonal':'Double calendar','Equity volatility','eqd_calendar_spread','First expiry P&L',
  price('First expiry price',100),axis('Remaining IV','%',24,1,80,.5),
  [field('Near put strike ($)',95,1,150),field('Near call strike ($)',105,1,200),field('Wing offset ($)',diagonal?5:0,diagonal?.5:0,diagonal?50:0),
   field('Long days left',45,1,730,true),field('Net debit per share ($)',diagonal?1.5:3,-100,100),field('Annual rate (%)',4,-10,30),lots()],
  [[100,12],[100,36],[125,24]],[
  diagonal?'Sell a nearer put and call. Buy a later put below the short put and a later call above the short call. The offset is the distance between strikes on each side.':
    'Sell a nearer put and call. Buy a later put and call at the same respective strikes. The two later contracts are still alive when the first pair expires.',
  diagonal?'Explore how moving the long strikes outward changes the cost and protection of a calendar position. Set the entry debit to the cost you want to test.':
    'Test a view that the first close will be near a short strike and the remaining options will retain value. Compare equal prices with different implied volatility.',
  diagonal?'A move through a short strike can cost money before the farther strike protects you. Assignment, a volatility decline and wide spreads can add losses.':
    'A large move can make a short option expensive to settle. A decline in implied volatility also hurts the two remaining options. Their quoted exit prices may differ from the model.',
  diagonal?'Look for bends at the near strikes. The farther strikes leave gaps before protection builds. Compare the first two buttons to isolate the effect of remaining volatility.':
    'Follow the bends at the two short strikes. Higher remaining volatility raises the value of the long options. Height includes their modeled resale value, even though no sale has occurred.',
  'One put and one call at each expiry, 100 shares per contract. Short options settle in cash. Long options use European Black-Scholes marks with one annual implied volatility (IV), 365 days and no dividends. The signed debit covers all four legs. Negative means a credit. No fees, exercise before expiry or financing of entry cash.'
  ],(x,y,[lo,hi,w,d,c,r,n])=>{
    const q=contractShares(n),put=mark({kind:'put',strike:lo-w},x,d,y,r),call=mark({kind:'call',strike:hi+w},x,d,y,r);
    const active=x<lo?'The short put costs '+money((lo-x)*q)+'.':x>hi?'The short call costs '+money((x-hi)*q)+'.':'Both short options expire without a payment.';
    return result(active+' The two later legs are marked at '+money((put+call)*q)+' with '+d+' days left. This value is still exposed to price and volatility.',
     {'Net entry cash':-c*q,'Short put settlement':-q*Math.max(lo-x,0),'Short call settlement':-q*Math.max(x-hi,0),
      'Later put mark':put*q,'Later call mark':call*q});
  },{check:([l,h,w])=>l>=h?'Set the put strike below the call strike.':w>=l?'Keep the wing offset below the put strike.':''});
}
study('forward_straddle','Forward-start straddle','Equity volatility','eqd_fwd_start_option','Expiry P&L',
 price('Final stock price',110),price('Reset price',100),[field('Strike ratio (%)',100,50,150),field('Combined premium ($)',7),lots()],
 [[110,100],[110,110],[80,100]],[
 'Buy a call and a put. The reset price sets their common strike on a future date. Either side can pay at expiration.',
 'Study a move that happens after an event resets the starting point. A move before that date also moves the strike.',
 'If the stock finishes near the reset strike, both premiums can be lost. A move in either direction must first recover the combined cost.',
 'The bottom of the V follows the reset strike. Compare the first two examples to see how the same closing price can lead to a different payment.',
 'Reset first, exercise later. The strike is the chosen percentage of the reset price. One pair covers 100 shares. Premium per share is fixed up front. European cash settlement without funding, dividends or trading costs.'
 ],(x,y,[r,p,n])=>{
   const k=y*r/100,q=contractShares(n);
   return result('The reset sets a '+money(k)+' strike. '+(x===k?'Both legs expire worthless.':(x>k?'The call':'The put')+' pays '+money(Math.abs(x-k))+' per share before the combined premium.'),
    {'Call exercise':q*Math.max(x-k,0),'Put exercise':q*Math.max(k-x,0),'Combined premium':-p*q});
 });
const moveBp=label=>axis(label,'bp',0,-100,100,1);
const sensitivity=(label,n)=>field(label+' ($/bp)',n,1,1e6);
for(const steep of [true,false]){
 study(steep?'curve_steepener':'curve_flattener',steep?'Curve steepener':'Curve flattener','Rates','irs_swap_spread','Approximate P&L',
   moveBp('2Y yield move'),{...moveBp('10Y yield move'),value:20},
   [sensitivity('2Y DV01',500),sensitivity('10Y DV01',500),field('Total costs ($)',100)],
   [[0,20],[20,20],[20,0]],[
   steep?'Buy the two-year bond and short the ten-year bond. A wider gap between their yields helps a position with matched rate sensitivities.':
     'Short the two-year bond and buy the ten-year bond. A narrower gap between their yields helps when both sides have equal sensitivity.',
   steep?'Test whether the long yield could rise more, or fall less, than the short yield over the same period.':
     'Test whether the short yield could rise more, or fall less, than the long yield over the same period.',
   'Unequal dollar sensitivities leave exposure when both yields move together. Curvature, financing, coupons and changing hedge ratios can defeat a linear estimate.',
   'Move both yields by the same amount. With matching DV01 the two legs cancel before fees. Change one DV01 and repeat to expose the remaining risk.',
   'Simultaneous changes in benchmark yields. DV01 is the dollar price sensitivity of the entire leg per basis point. A long bond loses when yields rise. First-order approximation only. Costs apply once.'
   ],(x,y,[a,b,c])=>{
     const sign=steep?1:-1, parallel=sign*(b-a),gap=y-x;
     return result('The 10Y minus 2Y gap '+(gap?'changes by '+gap+' bp.':'is unchanged.')+' A further 1 bp rise in both yields changes the position by '+money(parallel)+' before costs.',
      {'2Y leg':-sign*a*x,'10Y leg':sign*b*y,'Costs':-c});
   });
}
study('curve_fly','DV01-neutral butterfly','Rates','irs_cms_spread_option','Approximate P&L',
 moveBp('Wings move'),{...moveBp('5Y yield move'),value:-10},[sensitivity('5Y DV01',1000),field('2Y share of wings (%)',50,0,100),field('10Y extra move (bp)',0,-100,100),field('Total costs ($)',100)],
 [[0,-15],[20,20],[0,15]],[
 'Buy the five-year bond and short two-year and ten-year bonds. Their combined dollar sensitivity matches the middle bond.',
 'Separate a change in the middle of a yield curve from a broad parallel rate move.',
 'Equal sensitivities cancel only a parallel move in this linear model. Tenors can diverge and real bond sensitivities change as rates move.',
 'Compare the middle yield with the weighted wings. A lower middle move helps the long bond. A common move cancels if the extra ten-year shock is zero.',
 'Simultaneous yield changes. The 2Y and 10Y short legs split the 5Y dollar sensitivity per basis point (DV01). Add the extra 10Y move to the wing slider. No convexity, carry or financing.'
 ],(x,y,[d,w,z,c])=>result('The weighted wing move is '+(x+z*(1-w/100)).toFixed(2)+' bp. A parallel 1 bp shift adds $0.00 before costs.',
   {'2Y short':d*w*x/100,'5Y long':-d*y,'10Y short':d*(100-w)*(x+z)/100,'Costs':-c}));
study('hedged_equity','Currency-hedged equity','FX attribution','fx_outright_forward','Base currency P&L',
 axis('Local equity return','%',8,-40,40,.5),axis('Currency return','%',-10,-30,30,.5),
 [field('Opening value ($)',100000,1,1e8),field('Hedge ratio (%)',100,0,150),field('Forward points (%)',0,-20,20),field('Costs ($)',50,0,1e6)],
 [[8,-10],[0,-10],[8,10]],[
 'Own foreign shares and sell a fixed amount of foreign currency forward. A stronger foreign currency increases the dollar value of the shares and hurts the short forward.',
 'Separate a company’s local return from currency translation, then test whether hedging the original investment reduces that exposure.',
 'A full opening hedge leaves the gains or losses on the shares exposed to currency. An oversized hedge can reverse the exposure. Costs and forward pricing also matter.',
 'Set the hedge to zero, then to 100%. The direct currency term disappears after the hedge at zero forward points, but the interaction of the two returns remains.',
 'One period ending at the forward settlement date. Currency is USD per foreign unit. Forward points are a percentage of opening spot. Hedge size uses starting exposure. Cash settlement, no resets or dividends beyond local total return.'
 ],(x,y,[a,h,f,c])=>{
  const unhedged=a*((1+x/100)*(1+y/100)-1),forward=a*h*(f-y)/10000;
  return result('Without a hedge or costs the change is '+money(unhedged)+'. The forward contributes '+money(forward)+' before costs. The interaction is '+money(a*x*y/10000)+'.',
   {'Local equity':a*x/100,'Currency translation':a*y/100,'Interaction':a*x*y/10000,'Forward':forward,'Costs':-c});
 });
for(const clean of [false,true]){
 study(clean?'clean_spark':'spark',clean?'Clean spark spread':'Spark spread','Power and gas','com_swap','Generation margin',
  axis('Power','$/MWh',60,-50,200,1),axis('Gas','$/MMBtu',4,0,20,.1),
  [field('Heat rate (MMBtu/MWh)',7,.1,30),field('Output (MWh)',100,1,100000),field('Other costs ($/MWh)',2,0,500),
   ...(clean?[field('CO₂ (tonnes/MWh)',.4,0,5),field('Carbon ($/tonne)',65,0,500)]:[])],
  [[60,4],[60,8],[100,4]],[
  clean?'Compare the value of electricity with the natural gas, carbon allowances and other variable costs required to generate it.':
    'Compare electricity revenue with the cost of natural gas consumed and other variable costs. Heat rate measures how much fuel a unit of output requires.',
  clean?'Test how an emissions price could turn an apparently profitable fuel spread into a loss. Set the carbon price to zero to see the difference.':
    'Test how a change in fuel efficiency or a gas price shock changes the margin for a given delivery hour.',
  'A positive margin can disappear if delivery hours, locations or fuel quality differ. Startup costs, outages, transmission limits and fixed costs are excluded.',
  clean?'The zero line is the power price needed to cover gas, carbon and other costs. A higher carbon price moves that threshold up.':
    'Move gas higher and watch the power price needed to cover costs rise. A larger heat rate steepens the effect of gas prices.',
  'Matched one-hour delivery at an assumed hub. Power uses USD per megawatt-hour. Gas uses USD per million British thermal units. Output is fixed even when margin is negative. '+(clean?'Carbon uses metric tonnes of CO₂.':'Carbon costs are excluded.')
  ],(x,y,[h,q,c,e=0,p=0])=>result('Break-even power is '+money(y*h+c+e*p)+' per MWh. The margin is '+money(x-y*h-c-e*p)+' per MWh before fixed costs.',
    {'Power revenue':q*x,'Gas cost':-q*h*y,'Other costs':-q*c,...(clean?{'Carbon cost':-q*e*p}:{})}));
}
extendResearch({axis,field,study,price,result,mark,money,cdf,lots});
extendInstitutional({axis,field,study,result,money});
