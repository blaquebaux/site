// Transparent, deterministic contract examples. Each model names the viewpoint,
// two independent axes, editable terms and signed contributions to one result.
// Curves are conditional scenarios. They do not estimate market probabilities.
import { studies } from './studies.mjs';
import { mark } from './engine.mjs';

export const SCENARIO_VERSION='bb-block/scenario-1';
export const scenarios=Object.create(null);
const variable=(label,unit,value,min,max,step,discrete=false)=>({label,unit,value,min,max,step,discrete});
const priceAxis=(label='Final price',value=110)=>variable(label,'$',value,40,160,.5);
const rateAxis=(label='Floating rate',value=5)=>variable(label,'%',value,0,10,.05);
const fxAxis=(label='Final EUR/USD',value=1.12)=>variable(label,'USD/EUR',value,.95,1.25,.001);
const localAxis=(label='Local fixing',value=7.6)=>variable(label,'LCY/USD',value,6.4,8.2,.01);
const lossAxis=(label='Portfolio loss',value=6)=>variable(label,'%',value,0,30,.1);
const returnAxis=(label='Total return',value=8)=>variable(label,'%',value,-30,30,.25);
const recovery=()=>variable('Recovery','%',40,0,100,1);
const term=(label,value,min=0,max=1e9)=>({label,value,min,max});
const whole=(...args)=>({...term(...args),integer:true});
const size=(value=1000000,label='Notional ($)')=>term(label,value,1,1e10);
const cashCost=(value=10000)=>term('Premium paid ($)',value);
const strike=(value=100)=>term('Strike ($)',value,.01,1e5);
const fixed=(value=4)=>term('Fixed rate (%)',value,-10,50);
const amount=(value=1000,label='Units')=>term(label,value,1,1e8);
const choose=(label,...options)=>({label,options,value:0,min:0,max:options.length-1});
const side=()=>choose('Option type','Call','Put');
const positive=v=>Math.max(0,v);
const clampValue=(v,a,b)=>Math.max(a,Math.min(b,v));
const intrinsic=(s,k,put=0)=>positive(put?k-s:s-k);
const fmt=(v,n=2)=>v.toFixed(n);
const pctNum=v=>fmt(v)+'%';
const half=(label='Earlier price',value=95)=>priceAxis(label,value);
const bp=(label,value=100)=>variable(label,'bp',value,0,400,1);
const elapsed=(label='Accrual days',value=90)=>variable(label,'days',value,1,360,1,true);
const principal=(value=1000000)=>size(value,'Principal ($)');
const decimalQuote=(value=1.10,label='Strike (USD/EUR)')=>term(label,value,.001,50);
const observed=(value=2)=>variable('Default count','names',value,0,5,1,true);
const flow=(note,parts)=>{
  const total=Object.values(parts).reduce((a,b)=>a+b,0);
  // A residual at floating-point noise level must not color a flat payoff.
  return {note,parts,value:Math.abs(total)<1e-8?0:total};
};
function define(id,metric,x,y,terms,basis,compute,extra={}){
  if(scenarios[id])throw Error('Duplicate model '+id);
  scenarios[id]={id,metric,x,y,terms,basis,compute,unit:'USD',...extra};
}
export function initialScenario(id){
  const m=scenarios[id]||studies[id];
  if(!m)throw Error('Unknown scenario.');
  return {x:m.x.value,y:m.y.value,terms:m.terms.map(t=>t.value)};
}
export function validateScenario(id,input){
  const m=scenarios[id]||studies[id];
  if(!m||!Array.isArray(input?.terms)||input.terms.length!==m.terms.length)throw Error('Choose a valid BLOCK scenario file.');
  if(studies[id]&&Object.keys(input).sort().join(',')!=='terms,x,y')throw Error('Unexpected study inputs.');
  const check=(v,a)=>{
    if(!Number.isFinite(v)||v<a.min||v>a.max||((a.discrete||a.options)&&!Number.isInteger(v)))
      throw Error(a.label+' must be between '+a.min+' and '+a.max+'.');
    if(a.integer&&!Number.isInteger(v))throw Error(a.label+' must be a whole number.');
    if(a.step&&Math.abs((v-a.min)/a.step-Math.round((v-a.min)/a.step))>1e-5)
      throw Error(a.label+' must use steps of '+a.step+'.');
    return v;
  };
  const terms=m.terms.map((a,i)=>check(input.terms[i],a));
  const msg=m.check?.(terms);if(msg)throw Error(msg);
  return {x:check(input.x,m.x),y:check(input.y,m.y),terms};
}
export function scenarioCases(m,p){
  const {min,max,step}=m.x;
  const at=f=>Number((min+Math.round((max-min)*f/step)*step).toFixed(7));
  return (m.cases||[at(.12),at(.5),at(.88)]).map(item=>{
    const [x,y=p.y]=Array.isArray(item)?item:[item];
    return {x,y,...m.compute(x,y,p.terms)};
  });
}

// Equity. Path-dependent payoffs use stated observation dates, never a terminal
// price as a substitute for an unobserved touch between dates.
define('eqd_autocall','Net note cash',variable('Final level','%',65,40,160,.5),variable('Year 1 level','%',92,40,160,.5),
  [principal(10000),term('Year 2 level (%)',90,0,500),term('Annual coupon (%)',10,0,100),term('Coupon barrier (%)',80,1,100),term('Maturity barrier (%)',70,1,100)],
  'Three annual closes as a percentage of the initial level. A close of 100% or higher in year 1 or 2 ends the note. Missed coupons are never recovered. Below the maturity barrier, the entire index decline applies. Issuer default is excluded.',
  (x,y,[n,second,c,bar,loss])=>{
    const levels=[y,second,x],call=levels.slice(0,2).findIndex(v=>v>=100),last=call<0?2:call;
    const paid=levels.slice(0,last+1).filter(v=>v>=bar).length;
    const redemption=last===2&&x<loss?n*x/100:n;
    return flow((last<2?'Called in year '+(last+1)+'. Later levels have no effect.':x<loss?'The final close breached the protection level. Principal falls with the index.':'The note reached maturity with principal intact.')+' The investor received '+paid+(paid===1?' coupon.':' coupons.'),
      {'Purchase':-n,'Coupons':n*c/100*paid,'Redemption':redemption});
  },{cases:[[65,92],[110,92],[65,108]],jumps:true});
define('eqd_forward','Buyer settlement',priceAxis(),priceAxis('Forward price',100),[whole('Shares',10000,1,1e8)],
  'Cash equivalent at delivery for the buyer. Each dollar above the agreed price adds one dollar per share.',
  (x,y,[n])=>flow(x===y?'The delivery price equals the agreed price. Neither side owes a cash difference.':x>y?'The locked price is below the market. The buyer receives the difference on every share.':'The obligation costs more than buying at the market.',{'Shares at delivery':x*n,'Agreed payment':-y*n}));
for(const [id,ref,spread,n] of [
  ['eqd_trs','Equity',100,1e7],['com_trs','Commodity index',90,5e6],['muni_trs','Municipal bond',70,1e7],['mmd_trs','MMD index',50,2e7],['trs','Bond',125,1e7]
]){
  define(id,'Receiver net cash',returnAxis(ref+' return'),rateAxis('Financing rate',4),[size(n),term('Funding spread (bp)',spread,-500,2000)],
    'One year for the total return receiver. Enter the full return, including income where applicable. Financing is the base rate plus the quoted spread. Resets, margin and default are excluded.',
    (x,y,[a,s])=>flow('The '+(id==='mmd_trs'?'MMD index':ref.toLowerCase())+' return must cover '+pctNum(y+s/100)+' of financing. '+(Math.abs(x-y-s/100)<1e-10?'The return exactly covers financing.':x<y+s/100?'It falls short here.':'It covers that cost here.'),{'Total return':a*x/100,'Base financing':-a*y/100,'Spread cost':-a*s/10000}));
}
for(const [id,d] of [['eqd_amort_strike_fwd',-1],['eqd_accr_strike_fwd',1]]){
  define(id,'Buyer settlement',priceAxis('Delivery price'),variable('Delivery quarter','quarter',3,1,4,1,true),
    [term('Initial strike ($)',d<0?100:95,1,1e4),term('Annual change ($)',8,0,1e4),whole('Shares',1000,1,1e8)],
    'One delivery at the selected quarter end. The strike '+(d<0?'falls':'rises')+' evenly each quarter. Compare the same share price across dates.',
    (x,y,[k,delta,n])=>{const adjusted=k+d*delta*y/4;return flow('Quarter '+y+' uses a $'+fmt(adjusted)+' strike. The buyer benefits above this level.',{'Market value':x*n,'Scheduled price':-adjusted*n})},
    {check:([k,v])=>d<0&&v>=k?'Annual reduction must be smaller than the initial strike.':''});
}
define('eqd_asian','Net option result',priceAxis('Last observation'),half('First observation'),[strike(),term('Premium per share ($)',5),whole('Shares',100,1,1e8),side()],
  'Two equally weighted closing prices determine the average. Exercise occurs at maturity. Premium is per share.',
  (x,y,[k,c,n,put])=>flow('The average is $'+fmt((x+y)/2)+'. Only half of a move in the final price reaches this average.',{'Exercise value':n*intrinsic((x+y)/2,k,put),'Premium':-n*c}));
define('eqd_asr','Share adjustment',priceAxis('Later VWAP',115),half('Earlier VWAP',110),
  [size(1e8,'Buyback budget ($)'),amount(800000,'Initial shares'),term('Earlier volume (%)',50,0,100)],
  'Company perspective. Volume-weighted average price (VWAP) uses two trading windows. Fractional shares are shown. Dealer fees and any price collar are excluded.',
  (x,y,[b,n,w])=>{const avg=(x*(100-w)+y*w)/100;return flow('The weighted price is $'+fmt(avg)+'. '+(b/avg===n?'The initial delivery was exact.':b/avg>n?'The company is due extra shares.':'Initial delivery exceeded the final share count.'),{'Budget divided by price':b/avg,'Already delivered':-n})},{unit:'shares'});
define('eqd_fwd_start_option','Net option result',priceAxis(),half('Start-date price',100),[term('Strike ratio (%)',100,1,300),term('Premium per share ($)',4),whole('Shares',100,1,1e8),side()],
  'The option begins at the later start date. The paid premium is included, with no financing adjustment.',
  (x,y,[r,c,n,put])=>flow('The start observation sets a $'+fmt(y*r/100)+' strike. Earlier market moves only affect the result through that reset.',{'Option at expiry':n*intrinsic(x,y*r/100,put),'Premium':-n*c}));
define('eqd_cliquet','Net option result',variable('Quarter 4 return','%',6,-12,12,.25),variable('Quarter 1 return','%',-4,-12,12,.25),
 [size(),term('Quarter 2 (%)',3,-100,200),term('Quarter 3 (%)',1,-100,200),term('Local floor (%)',-2,-100,0),term('Local cap (%)',4,0,200),cashCost()],
 'Four quarterly returns are individually capped and floored, then summed. This example also floors the final payout at zero before premium.',
 (x,y,[n,b,c,lo,hi,p])=>{const rs=[y,b,c,x].map(v=>clampValue(v,lo,hi));return flow('Credited quarterly returns are '+rs.map(v=>pctNum(v)).join(', ')+'. Extra gains above the local cap do not carry forward.',{'Floored annual payment':n*positive(rs.reduce((a,b)=>a+b,0))/100,'Premium':-p})});
const volAxis=(label='Realized volatility',value=25)=>variable(label,'%',value,0,60,.5);
for(const id of ['eqd_volatility_swap','eqd_variance_swap','eqd_var_contingent','eqd_conditional_var']){
  const linear=id==='eqd_volatility_swap',barrier=id==='eqd_var_contingent',put=id==='eqd_conditional_var',gated=barrier||put;
  define(id,linear?'Volatility payment':'Variance payment',volAxis(),gated?variable(barrier?'Observed low':'Final index','%',barrier?70:90,40,160,.5):volAxis('Volatility strike',20),
    [amount(linear?1000:25,linear?'$ per vol point':'$ per point squared'),...(gated?[term('Volatility strike (%)',20,0,100),term(barrier?'Barrier level (%)':'Put strike (%)',barrier?75:100,1,500)]:[])],
    'Buyer receives realized '+(linear?'volatility minus strike in percentage points.':'volatility squared less strike squared, in percentage points squared.')+' The multiplier uses these units directly. '+(barrier?'The index starts at 100%. The observed low must be strictly below the barrier. Equality leaves the exchange inactive.':put?'The index starts at 100%. The final index must be strictly below the put strike. The put only sets the condition and has no separate payout.':'Realized volatility is an input.'),
    (x,y,[n,k,level])=>{const active=!gated||y<level,v=gated?k:y,metric=a=>linear?a:a*a;
      return flow(!active?'The trigger was not met. Both payments are zero.':(gated?'The trigger was met. ':'')+'Realized volatility is '+pctNum(x)+' against '+pctNum(v)+'. '+(linear?'The difference enters directly.':'Squaring gives greater weight to large swings.'),
        {'Realized leg':active?metric(x)*n:0,'Fixed leg':active?-metric(v)*n:0})},
    gated?{cases:[[12,65],[35,65],[35,115]],jumps:true}:{});
}
define('eqd_bespoke_option','Net option result',priceAxis('Basket finish'),half('Interim basket',100),
  [strike(),term('Activation level ($)',85,1,500),term('Payout cap per unit ($)',20),term('Unit premium ($)',3),amount()],
  'One hypothetical custom contract. The basket must reach or exceed the activation level at the interim observation to earn a capped call at expiry. Terms vary by agreement.',
  (x,y,[k,b,cap,c,n])=>flow(y>=b?'The interim test passed. The call pays up to $'+fmt(cap)+' per unit.':'The interim test failed. The buyer loses the premium.',{'Conditional call':y>=b?Math.min(cap,positive(x-k))*n:0,'Premium':-c*n}),
  {jumps:true,cases:[[120,70],[100,95],[130,95]]});
define('eqd_deposit_strategy','Income at maturity',returnAxis('Equity return',12),variable('Participation','%',50,0,100,1),
  [principal(),term('Base interest (%)',3,0,30)],'One year, with principal returned in full if the bank performs. Equity losses pay no bonus. This measure excludes returned principal.',
  (x,y,[n,r])=>flow('The equity bonus adds '+pctNum(positive(x)*y/100)+' to base interest. A negative equity return leaves just the base payment in this example.',{'Base interest':n*r/100,'Participation':n*positive(x)*y/10000}));
define('eqd_barrier','Net option result',priceAxis(),half('Interim price',90),[strike(),term('Down barrier ($)',80,.01,500),term('Unit premium ($)',4),whole('Shares',100,1,1e8),choose('Touch rule','Knock out','Knock in'),side()],
  'Two monitored dates, interim and final. A price at or below the barrier counts as a touch. Movements between dates are excluded. No rebate.',
  (x,y,[k,b,c,n,inside,put])=>{const touch=Math.min(x,y)<=b,active=touch===!!inside;
    const exercise=active?intrinsic(x,k,put):0;
    const why=!active?(inside?'The knock-in never activated.':'The knock-out ended the option.'):
      exercise?'Exercise pays $'+fmt(exercise)+' per share before the $'+fmt(c)+' premium.':
        'The option survived, but the '+(put?'put needs a price below':'call needs a price above')+' $'+fmt(k)+' to pay.';
    return flow((touch?'Barrier touched. ':'No observed touch. ')+why+(exercise?'':' Only the premium remains.'),{'Active payoff':exercise*n,'Premium':-c*n})},
  {jumps:true,cases:[[120,70],[120,95],[85,95]]});
define('eqd_calendar_spread','First expiry P&L',priceAxis('First expiry price',100),variable('Remaining IV','%',24,1,80,.5),
  [strike(),whole('Long days left',45,1,730),term('Long entry ($)',5),term('Short entry ($)',3),term('Risk-free rate (%)',4,-10,30),whole('Contracts',1,1,100000),side()],
  'At the first expiration, the short option settles and the longer option retains modeled value. European Black-Scholes, flat IV, no dividends and 100 shares per contract. IV means implied volatility. This is a mark at the first expiry.',
  (x,y,[k,d,b,s,r,n,put])=>{const v=mark({kind:put?'put':'call',strike:k},x,d,y,r);
    return flow('The longer option still has '+d+(d===1?' day':' days')+' left. Its estimated value is $'+fmt(v)+' per share. The short option has no time value left.',{'Long option mark':v*100*n,'Short settlement':-intrinsic(x,k,put)*100*n,'Net entry cash':(s-b)*100*n})});
define('eqd_lookback','Net option result',priceAxis('Final observation'),half('Earlier observation',120),[strike(),term('Unit premium ($)',8),whole('Shares',100,1,1e8),side()],
  'Fixed-strike option using two observed closes. A call uses the higher observation and a put uses the lower one. No continuous monitoring.',
  (x,y,[k,p,n,put])=>{const best=put?Math.min(x,y):Math.max(x,y);return flow('The qualifying extreme is $'+fmt(best)+'. A reversal after the first observation can preserve the earlier payoff.',{'Extreme-based exercise':intrinsic(best,k,put)*n,'Premium':-p*n})});

// Interest rates. Cash settlements are for the labeled period or exercise
// decision. The model never treats one coupon as the value of a swap.
define('fra','Advance settlement',rateAxis('Rate fixing'),elapsed(),[size(1e7),fixed()],
  'Borrower, one period on a 360-day basis. The interest difference is paid at the start, discounted by the observed simple period rate.',
  (x,y,[n,k])=>{const raw=n*(x-k)*y/36000;return flow('The rate gap is '+fmt((x-k)*100,1)+' basis points. '+(x===0||x===k?'There is no discount adjustment in this case.':'Paying at the start reduces the magnitude of the end-period difference.'),{'Interest difference':raw,'Advance adjustment':raw/(1+x*y/36000)-raw})});
for(const [id,title,k,n] of [
  ['irs_vanilla','Quarterly fixing',4,25e6],['irs_arrears','End fixing',4.2,1e7],['irs_onshore','Local rate',5.25,1e8],['rpa','Reference rate',4,2e7]
]){
  const local=id==='irs_onshore';
  define(id,'Period net cash',rateAxis(title),elapsed(),[size(n,local?'Notional (LCY)':'Notional ($)'),fixed(k)],
    'Fixed payer, one interest period on a 360-day basis. '+(id==='irs_arrears'?'The final fixing sets interest for the period just ended.':'The floating rate applies over the selected days.')+' The rest of the payment schedule is excluded.',
    (x,y,[a,f])=>flow((x>f?'The floating receipt exceeds the fixed payment.':x<f?'The fixed payment exceeds the floating receipt.':'The interest legs cancel.')+' Each basis point changes cash by '+fmt(a*y/3600000)+' '+(local?'LCY':'USD')+'.',{'Floating receipt':a*x*y/36000,'Fixed payment':-a*f*y/36000}),
    {unit:local?'LCY':'USD'});
}
for(const id of ['irs_average','irs_ois','irs_ois_onshore']){
  const avg=id==='irs_average',local=id==='irs_ois_onshore';
  define(id,'Period net cash',rateAxis('Later rate',5),rateAxis('Earlier rate',3.5),
    [size(local?1e8:2e7,local?'Notional (LCY)':'Notional ($)'),fixed(local?5:avg?4.1:4),whole('Days per half',45,1,180)],
    'Fixed payer, two equal windows of whole days on a 360-day basis. '+(avg?'The floating leg uses the arithmetic average of the two fixings.':'Each overnight rate repeats daily in its window. Actual holiday weights, payment lags and rounding conventions are omitted.'),
    (x,y,[n,f,d])=>{const r=avg?(x+y)*d/36000:(1+x/36000)**d*(1+y/36000)**d-1;
      return flow('The '+(avg?'average':'compounded')+' floating leg earns '+fmt(100*r,4)+'% over '+(2*d)+' days. The fixed leg uses simple interest.',{'Floating interest':r*n,'Fixed payment':-n*f*2*d/36000})},
    {unit:local?'LCY':'USD'});
}
for(const [id,a,b,s] of [
  ['irs_swap_spread','Swap rate','Treasury rate',25],['xccy_swap_spread','Cross-currency rate','Local swap rate',-30],
  ['irs_basis_swap','Index A','Index B',0],['irs_cms','Long swap fixing','Short rate',0]
]){
  define(id,'Period net cash',rateAxis(a,4.5),rateAxis(b,4),[size(15e6),term('Receipt spread (bp)',s,-1000,1000),whole('Accrual days',90,1,730)],
    'Receive '+a.toLowerCase()+' plus the adjustment and pay '+b.toLowerCase()+'. One common dollar notional and a 360-day basis. This isolates the rate gap and excludes currency conversion, convexity and curve valuation.',
    (x,y,[n,add,d])=>flow('The adjusted gap is '+fmt(100*(x-y)+add,1)+' basis points. Moving both rates equally leaves this payment unchanged.',{'First rate':n*x*d/36000,'Adjustment':n*add*d/3600000,'Second rate':-n*y*d/36000}));
}
define('irs_callable','Remaining cash',rateAxis('Later floating rate'),variable('Years after call','years',7,1,10,1,true),
 [size(2e7),fixed(4.25),choose('At the call date','Continue','Terminate'),term('Exit charge ($)',0)],
 'Fixed payer at an allowed call date. Compare ending now with continuing at a constant future floating rate. Earlier payments are excluded. This is a decision comparison with no automatic optimization.',
 (x,y,[n,k,end,fee])=>flow(end?'The swap ends now. Future interest is removed. Only the cancellation charge remains.':'Continuing keeps '+y+' years of exposure to a '+fmt((x-k)*100,1)+' bp rate gap.',{'Remaining floating':end?0:n*x*y/100,'Remaining fixed':end?0:-n*k*y/100,'Exit cost':end?-fee:0}));
for(const [id,b] of [['treasury_lock',4],['mmd_rate_lock',3]]){
  define(id,'Estimated hedge cash',rateAxis(id==='treasury_lock'?'Treasury yield':'MMD yield',b+.4),variable('DV01','$/bp',35000,1000,100000,500),
    [term('Locked yield (%)',b,-5,30)],
    'Borrower hedge. DV01 is the dollar change for a one basis point yield move. Linear estimate with constant sensitivity. A bond spread move, timing differences and curvature remain outside the hedge.',
    (x,y,[k])=>flow('The benchmark moved '+fmt((x-k)*100,1)+' basis points. '+(x===k?'The hedge has no payment at the locked yield.':x>k?'A receipt can offset higher issue costs.':'The hedge payment can offset some savings from lower rates.'),{'Benchmark hedge':(x-k)*100*y}));
}
define('irs_zero_coupon','Cash across term',rateAxis('Floating rate',4),variable('Term','years',5,1,15,1,true),[size(1e7),fixed(4.05)],
 'Fixed payer. Add annual floating receipts at the same rate and deduct one compounded fixed interest payment. These are undiscounted totals received on different dates.',
 (x,y,[n,k])=>flow('The fixed bill compounds for '+y+' years. Periodic receipts may arrive years before the bill falls due.',{'Floating coupons':n*x*y/100,'Fixed maturity interest':-n*((1+k/100)**y-1)}));
const capType=()=>choose('Protection','Cap','Floor');
for(const id of ['cap_floor','collar','cap_floor_straddle','cap_floor_spread']){
  const collar=id==='collar',straddle=id==='cap_floor_straddle',spread=id==='cap_floor_spread';
  define(id,'Net option cash',rateAxis('Rate fixing',5.5),elapsed(),
    [size(1e7),cashCost(collar?0:12000),...(straddle?[term('Strike (%)',4,-5,20)]:[term('Lower strike (%)',spread?4.5:3,-5,20),term('Upper strike (%)',spread?6:5,-5,25)]),...(!straddle&&!collar?[capType()]:[])],
    'One reset on a 360-day basis. '+(collar?'Borrower receives the cap and sells the floor. The underlying loan is separate.':straddle?'Buy a cap and floor at the same strike. Enter the combined premium.':spread?'Buy the nearer option and sell the second one to cap the benefit.':'Choose the cap at the upper strike or floor at the lower one.')+' Premium applies to this period.',
    (x,y,[n,p,l,h=l,put])=>{
      const factor=n*y/36000,cap=positive(x-h)*factor,floor=positive(l-x)*factor;
      const parts=collar?{'Cap':cap,'Sold floor':-floor}:straddle?{'Cap':cap,'Floor':floor}:spread?
        {'Purchased leg':intrinsic(x,put?h:l,put)*factor,'Sold leg':-(put?floor:cap)}:{'Exercise payment':put?floor:cap};
      const gross=Object.values(parts).reduce((a,b)=>a+b,0);
      return flow((gross===0?'The options make no net payment.':gross<0?'The sold floor creates a payment due.':'The exercised side adds cash.')+' One basis point over this period is worth $'+fmt(factor/100)+'.',{...parts,'Premium':-p});
    },{check:t=>!straddle&&t[2]>=t[3]?'Set the lower strike below the upper strike.':''});
}
for(const id of ['irs_swaption','swaption_european','swaption_bermudan','swaption_straddle']){
  const berm=id==='swaption_bermudan',both=id==='swaption_straddle';
  define(id,'Exercise less premium',rateAxis(berm?'Later swap rate':'Exercise rate',5),berm?rateAxis('Earlier swap rate',3.5):variable('Annuity factor','years',4.5,1,10,.1),
    [size(1e7),term('Strike (%)',4,0,30),cashCost(90000),...(both?[]:[choose('Exercise right','Pay fixed','Receive fixed')]),...(berm?[choose('Decision','Exercise opportunity 1','Wait for opportunity 2'),term('Annuity factor',4.5,.1,30)]:[])],
    (berm?'Pick one of two permitted exercise dates. No look-ahead or optimal stopping. ':'One exercise date. ')+
    'Exercise value equals the positive rate gap times notional and an assumed annuity factor, the present value of one unit of annual payments at exercise. No premium financing or full curve valuation.',
    (x,y,[n,k,p,put,wait,a])=>{const r=berm&&!wait?y:x,gap=both?Math.abs(r-k):intrinsic(r,k,put);
      const exercise=gap*n*(berm?a:y)/100;
      const why=!gap?'No exercise payment is due.':Math.abs(exercise-p)<1e-8?'The positive exercise value exactly covers the premium.':
        exercise>p?'The positive exercise value exceeds the premium.':'The positive exercise value falls short of the premium.';
      return flow('At the chosen date, the swap rate is '+pctNum(r)+'. '+(gap?'The exercisable gap is '+fmt(gap*100,1)+' basis points. ':'')+why,{'Exercise amount':exercise,'Premium':-p})},berm?{cases:[[2,2],[5,5],[8,8]]}:{});
}
for(const id of ['xccy_mtm','xccy_non_mtm','xccy_non_mtm_onshore']){
  const reset=id==='xccy_mtm',local=id==='xccy_non_mtm_onshore';
  define(id,'Interest difference',local?variable('Exchange rate','A/B',1.1,.95,1.25,.001):fxAxis(reset?'Reset FX':'Exchange rate',1.1),rateAxis('Foreign coupon',4),
    [size(1e7,local?'Principal (A)':'Principal ($)'),term(local?'Initial principal (B)':'Initial principal (€)',9.2e6,1,1e10),fixed(4.1),whole('Accrual days',90,1,365)],
    'Receive foreign interest, pay domestic fixed. '+(reset?'Reset the foreign principal at the selected exchange rate. This cancels the direct FX sensitivity of the translated interest.':'Both principal amounts remain fixed.')+' One period at one translation rate, 360-day basis. Principal exchanges, cash required for resets and collateral are excluded.',
    (x,y,[a,b,k,d])=>{const principalB=reset?a/x:b;return flow('Foreign principal '+fmt(principalB)+' '+(local?'B':'EUR')+'. '+(reset?'The balance changes by '+fmt(principalB-b)+' EUR from its initial amount. This adjustment is separate from interest.':'The same foreign coupon converts to a different domestic amount when FX changes.'),{'Translated receipt':(reset?a:b*x)*y*d/36000,'Domestic interest':-a*k*d/36000})},
    {unit:local?'CCY A':'USD',...(reset?{cases:[[1,2],[1.1,4],[1.2,6]]}:{})});
}
define('xccy_nd','Period net USD',localAxis(),rateAxis('USD funding rate',4),[size(),term('Agreed LCY/USD',7.3,.01,1000),whole('Accrual days',90,1,365)],
 'Long USD fixing difference, less one period of dollar interest. The rate is local currency units per dollar. Divide the local difference by the fixing to settle in dollars.',
 (x,y,[n,k,d])=>flow('Each dollar converts at '+fmt(x,3)+' local units. Only the fixing difference settles, while the funding charge remains due.',{'USD fixing difference':n*(x-k)/x,'USD interest':-n*y*d/36000}));
define('irs_cms_spread_option','Period option cash',rateAxis('Long swap rate',5),rateAxis('Short swap rate',3),
  [size(),term('Strike gap (bp)',100,-1000,1000),cashCost(1000),whole('Days',90,1,360)],
  'One payment on a steepening yield curve. Apply the positive excess of the long minus short swap rate over the strike to the accrual period.',
  (x,y,[n,k,p,d])=>flow('The curve gap is '+fmt(100*(x-y),1)+' bp. The option pays only the part above '+k+' bp.',{'Spread payment':n*positive((x-y)*100-k)*d/3600000,'Premium':-p}));
define('irs_range_accrual','Accrued coupon',variable('Days in range','days',60,0,90,1,true),rateAxis('Coupon rate',6),[size()],
  'One 90-day period, 360-day basis. Supply the number of qualifying days from the observation schedule. No coupon accrues on other days.',
  (x,y,[n])=>flow(x+' of 90 days qualified. That earns '+pctNum(x/90*100)+' of the full period coupon.',{'Full coupon':n*y/400,'Excluded days':-n*y*(90-x)/36000}));
for(const id of ['inflation_swap','inflation_cap_floor']){
  const option=id==='inflation_cap_floor';
  define(id,option?'Net inflation option':'Net inflation cash',variable('Annual inflation','%',3,-4,12,.1),variable('Term','years',5,1,20,1,true),
    [size(),term('Fixed growth (%)',2.5,-10,30),...(option?[capType(),cashCost()]:[])],
    'Constant annual inflation over the term with one cumulative payment. Index lags and seasonality are omitted. '+(option?'The payoff uses a single cumulative cap or floor.':'Receive inflation and pay fixed growth.'),
    (x,y,[n,r,put,c])=>{const a=(1+x/100)**y-1,b=(1+r/100)**y-1;return flow('Over '+y+' years the index changes by '+pctNum(a*100)+' against '+pctNum(b*100)+' of compounded fixed growth.',option?{'Option payment':n*intrinsic(a,b,put),'Premium':-c}:{'Index change':a*n,'Fixed growth':-b*n})});
}

// Foreign exchange. Quotes state numerator and denominator so that the
// settlement currency and the amount being bought are never implicit.
const euro=()=>size(1e6,'Euro amount (€)');
const fxCost=()=>variable('Premium','$/EUR',.015,0,.06,.001);
const euroStrike=()=>decimalQuote();
const localStrike=()=>term('Strike (LCY/USD)',7.30,.01,1e4);
for(const local of [false,true]){
  const unit=local?'LCY':'USD',qty=local?size():euro(),quote=local?localAxis:fxAxis;
  const orientation=local?'Buy dollars at local units per dollar. ':'Buy euros at dollars per euro. ';
  define(local?'fx_spot_onshore':'fx_spot','Cash required',quote('Exchange rate'),variable('Amount',local?'USD':'EUR',100000,10000,1000000,1000),
    [term('Transfer fee ('+unit+')',20)],
    orientation+'The output is the required payment including an assumed flat fee. A larger value means a higher cost. Settlement delays are excluded.',
    (x,y,[fee])=>flow('The exchange requires '+fmt(x,4)+' '+unit+' for each '+(local?'dollar':'euro')+' purchased, plus the transfer fee.',{'Purchase cost':x*y,'Fee':fee}),{unit,cost:true});
  define(local?'fx_outright_onshore':'fx_outright_forward','Buyer advantage',quote('Delivery spot'),quote('Locked rate',local?7.3:1.105),
    [qty],orientation+'Compare the binding forward price with the price at delivery. This is the gross cost difference for the buyer.',
    (x,y,[n])=>flow(x>y?'The lock saves money compared with buying at delivery.':x<y?'The buyer is committed above the delivery price.':'The two purchase costs agree.',{'Spot purchase avoided':x*n,'Contract cost':-y*n}),{unit});
  define(local?'fx_swap_onshore':'fx_swap','Net quote cash',quote('Far exchange'),quote('Near exchange',local?7.25:1.1),
    [qty],orientation+'Reverse that exchange on the far date. Only the two cash amounts in the quote currency are compared. The other currency, time value and borrowing costs matter for overall profitability.',
    (x,y,[n])=>flow('The far rate differs by '+fmt(x-y,4)+' per unit. The cash flows occur on two dates and carry different financing costs.',{'Near outflow':-n*y,'Far inflow':n*x}),{unit});
  for(const type of ['option','forward','swap']){
    const opt=type==='option',swap=type==='swap';
    const id=(opt?'fx_nd_option':swap?'ndf_fx_swap':'ndf')+(local?'_onshore':'');
    define(id,'Net fixing cash',localAxis(swap?'Far fixing':'Official fixing'),localAxis(swap?'Near fixing':'Agreed rate',7.3),
      [size(),...(opt?[term('Premium ('+unit+')',12000),side()]:swap?[term('Near rate (LCY/USD)',7.25,.01),term('Far rate (LCY/USD)',7.3,.01)]:[])],
      'Quote is local units per USD. '+(swap?'Short USD near, long USD far. Compute each difference at its own fixing. ':opt?'Exercise only on the favorable side of the fixing. ':'The buyer receives the difference for a stronger dollar and pays for a weaker one. ')+(local?'Settle in local currency.':'Divide each local difference by the fixing for dollar settlement.'),
      (x,y,[n,a,b])=>{
        const convert=(v,r)=>n*v/(local?1:r);
        return flow(swap?'The near leg sells dollars and the far leg buys dollars. The two cash settlements can have the same sign.':(x===y?'The fixing equals the agreed rate. There is no exercise or settlement difference. ':'The fixing is '+fmt(Math.abs(x-y),3)+' local units '+(x>y?'above':'below')+' the agreed rate. ')+(local?'The difference stays in local currency.':'Dollar settlement uses the fixing as the conversion rate.'),
          swap?{'Near settlement':convert(a-y,y),'Far settlement':convert(x-b,x)}:opt?{'Exercise':convert(intrinsic(x,y,b),x),'Premium':-a}:{'Cash settlement':convert(x-y,x)});
      },{unit});
  }
}
for(const opt of [true,false]){
  define(opt?'fx_avg_rate_option':'fx_avg_rate_forward',opt?'Net option cash':'Forward cash',fxAxis('Last fixing'),fxAxis('Earlier fixing',1.13),
    [euro(),euroStrike(),...(opt?[term('Premium ($/EUR)',.01),side()]:[])],
    'Two equally weighted USD per EUR fixings determine the average. '+(opt?'The buyer pays a per-euro premium.':'The euro buyer is bound to the contracted rate.'),
    (x,y,[n,k,p,put])=>{const avg=(x+y)/2;return flow('The average fixing is '+fmt(avg,4)+' USD per euro. The last observation supplies only half the final rate.',
      opt?{'Option value':intrinsic(avg,k,put)*n,'Premium':-p*n}:{'Average market cost':avg*n,'Locked purchase':-k*n})});
}
define('fx_target_forward','Buyer advantage',fxAxis('Delivery FX'),fxAxis('Earlier FX',1.08),
  [euro(),decimalQuote(1.115,'Normal rate'),decimalQuote(1.17,'Breach rate'),decimalQuote(1.05,'Low barrier')],
  'Illustrative two-observation target forward for a euro buyer. A touch at or below the barrier replaces the contracted rate. Quantity stays fixed. Other agreements may change the quantity.',
  (x,y,[n,k,w,b])=>{const hit=Math.min(x,y)<=b,r=hit?w:k;return flow((hit?'The barrier was hit. ':'The barrier held. ')+'The applicable price is '+fmt(r,4)+' dollars per euro.',{'Market cost avoided':x*n,'Binding purchase':-r*n})},
  {cases:[[1.14,1.03],[1.14,1.08],[1.02,1.08]],jumps:true,check:t=>t[2]<=t[1]?'The breach rate must exceed the normal purchase rate.':''});
define('fx_forward_accumulator','Purchase difference',fxAxis('Last fixing'),fxAxis('First fixing',1.12),
  [size(50000,'Euros per fixing'),decimalQuote(1.09,'Purchase rate'),decimalQuote(1.13,'Stop barrier'),decimalQuote(1.11,'Middle fixing')],
  'Three scheduled purchases at one locked price. The first observation at or above the barrier cancels that purchase and all future ones. Compare each executed trade with spot on its own date.',
  (x,y,[n,k,b,m])=>{let total=0,c=0;for(const v of [y,m,x]){if(v>=b)break;total+=n*v;c++}
    return flow(c+' of 3 purchases occurred, totaling €'+fmt(n*c,0)+'. '+(c<3?'A barrier touch stopped accumulation.':'All three fixings stayed below the barrier.'),{'Spot cost avoided':total,'Agreed purchases':-k*n*c})},
  {cases:[[1,1.1],[1.12,1.1],[1.12,1.16]],jumps:true});
define('fx_time_option','Buyer advantage',fxAxis('Spot on chosen day'),variable('Delivery day','day',17,1,30,1,true),
  [euro(),decimalQuote(1.105,'Locked rate'),term('USD funding (%)',4,0,50)],
  'The euro buyer chooses a delivery day in a 30-day window. Compare spot with the locked rate and carry the difference to day 30 at simple dollar interest on a 360-day basis.',
  (x,y,[n,k,r])=>flow('Delivery on day '+y+' leaves '+(30-y)+' days of carry. The exchange price itself stays fixed.',{'Delivery difference':n*(x-k),'Carry to day 30':n*(x-k)*r*(30-y)/36000}));
for(const id of ['fx_risk_reversal','fx_straddle','fx_strangle','fx_vanilla','fx_quanto']){
  const rev=id==='fx_risk_reversal',same=id==='fx_straddle',pair=rev||same||id==='fx_strangle',quanto=id==='fx_quanto';
  define(id,'Net option cash',fxAxis(),rev?variable('Net cost','$/EUR',0,-.04,.04,.001):fxCost(),
    [euro(),...(pair&&!same?[decimalQuote(rev?1.08:1.07,'Put strike'),decimalQuote(rev?1.12:1.13,'Call strike')]:[euroStrike()]),...(!pair?[side()]:[]),...(quanto?[term('Fixed payout multiplier',1.2,.01,100)]:[])],
    'USD per euro at expiry. '+(rev?'Buy the upper call and sell the lower put. A negative net cost is a credit.':same?'Both options use the same strike. Enter the total premium.':pair?'Buy both options at separate strikes. Enter their combined cost.':quanto?'Apply a fixed contractual conversion multiplier to exercise value only. This is a settlement example.':'The call buys euros and the put sells euros.'),
    (x,y,[n,k,a,m])=>{
      const parts=pair?{'Long call':positive(x-(same?k:a))*n,[rev?'Short put':'Long put']:positive(k-x)*n*(rev?-1:1)}:{'Exercise cash':intrinsic(x,k,a)*n*(quanto?m:1)};
      return flow('At '+fmt(x,4)+' USD per euro, '+(pair?(x>(same?k:a)?'the call pays.':x<k?(rev?'the sold put creates a liability.':'the put pays.'):'both options expire with no exercise value.'):intrinsic(x,k,a)>0?'the right has exercise value.':'the right expires unused.')+' The entry cash also counts.',{...parts,'Entry cash':-y*n});
    },{check:t=>pair&&!same&&t[1]>=t[2]?'Put strike must be below call strike.':''});
}
define('fx_one_touch','Net binary cash',fxAxis('Final FX',1.10),fxAxis('Interim FX',1.11),
  [decimalQuote(1.15,'Upper barrier'),size(100000,'Fixed payout ($)'),cashCost(),choose('Condition','One-touch','No-touch')],
  'Two monitored USD per euro observations. Reaching the upper barrier on either date counts as a touch. Cash is paid at the end. Intraday moves are excluded.',
  (x,y,[b,n,c,no])=>{const hit=Math.max(x,y)>=b,win=hit!==!!no;return flow((hit?'The rate touched the barrier. ':'Neither observation touched the barrier. ')+(win?'The condition pays the fixed amount.':'The premium is lost.'),{'Binary payout':win?n:0,'Premium':-c})},
  {cases:[[1.1,1.12],[1.1,1.18],[1.2,1.12]],jumps:true});
for(const two of [false,true]){
  define(two?'fx_double_barrier':'fx_simple_barrier','Net barrier cash',fxAxis('Final FX',1.13),fxAxis('Earlier FX',1.11),
    [euro(),euroStrike(),decimalQuote(1.15,'Upper barrier'),cashCost(),choose('Touch rule','Knock out','Knock in'),side(),...(two?[decimalQuote(1.05,'Lower barrier')]:[])],
    'USD per euro, two observations including expiry. A touch counts at '+(two?'either boundary.':'the upper boundary.')+' No monitoring between observations and no rebate.',
    (x,y,[n,k,h,p,inside,put,l])=>{const hit=Math.max(x,y)>=h||(two&&Math.min(x,y)<=l),ok=hit===!!inside;
      return flow((hit?'A monitored price touched a boundary. ':'Both observations stayed clear of the barrier. ')+(ok?'The option remains eligible to pay.':'The barrier rule cancels exercise value.'),{'Eligible exercise':ok?intrinsic(x,k,put)*n:0,'Premium':-p})},
    {cases:[[1.13,1.17],[1.13,1.1],[1.13,1.02]],jumps:true,check:t=>two&&t[6]>=t[2]?'Lower barrier must be below the upper barrier.':''});
}
define('fx_digital','Net digital cash',fxAxis('Final fixing'),fxAxis('Strike',1.12),[size(100000,'Payout ($)'),cashCost(),choose('Pay when','At or above','Below')],
  'One final fixing. The selected side pays a fixed dollar amount. The at-or-above side includes equality.',
  (x,y,[n,p,below])=>{const win=(x>=y)!==!!below;return flow(win?'The fixing qualified. A larger move pays no more.':'The fixing missed the selected condition. Only the premium remains.',{'Payout':win?n:0,'Premium':-p})},{jumps:true});

// Credit. A count is a realized event count, never a probability. Concrete
// event and portfolio-loss scenarios avoid any hidden correlation calibration.
for(const id of ['cds_single','cds_loan','credit_linked_note']){
  const note=id==='credit_linked_note',loan=id==='cds_loan';
  define(id,note?'Note net cash':'Buyer net cash',recovery(),bp(note?'Note coupon':'Protection fee',note?300:180),
    [size(1e7),choose('Credit event','Qualifying default','No default'),...(loan?[term('Principal outstanding (%)',75,0,100)]:[])],
    'One year. '+(note?'Investor receives one coupon before any loss of principal. Issuer risk is excluded.':'The protection buyer pays one annual fee and receives any covered loss at year-end.')+(loan?' Apply both legs to the outstanding loan balance.':'')+' Default timing, auction and accrual adjustments are excluded.',
    (x,y,[n,no,share=100])=>{const a=n*share/100;return flow(no?'No qualifying event occurred. Changing recovery has no effect.':'Recovery leaves '+pctNum(100-x)+' of the balance lost. '+(x===100?'Full recovery leaves no loss payment.':note?'This reduces principal.':'This determines the protection payment.'),
      note?{'Coupon':a*y/10000,'Principal loss':no?0:-a*(1-x/100)}:{'Protection payment':no?0:a*(1-x/100),'Premium':-a*y/10000})});
}
for(const id of ['cds_index','cds_bespoke_basket','cds_first_to_default','cds_nth_to_default']){
  const first=id==='cds_first_to_default',nth=id==='cds_nth_to_default',custom=id==='cds_bespoke_basket',event=first||nth;
  define(id,'Protection buyer cash',observed(nth?3:2),recovery(),
    [size(1e7),term('Annual fee (bp)',75,0,5000),...(nth?[whole('Trigger count',3,1,5)]:custom?[term('First name weight (%)',40,0,100)]:[])],
    'Five names. One full annual premium then year-end events. '+(event?'Pay one loss on the contract notional when the required count is reached. Later events add nothing.':custom?'Assume the specified borrower defaults first, then the other four equally weighted names.':'Equal weights. The premium is charged before defaults. Next period’s surviving balance is shown separately in the explanation.'),
    (x,y,[n,b,k])=>{const share=event?Number(x>=(nth?k:1)):custom?(x?(k+(x-1)*(100-k)/4)/100:0):x/5;
      return flow(event?(share?'The required event occurred. Only one loss settles.':'The trigger count has not been reached. The fee is still due.'):'Defaulted weight is '+pctNum(100*share)+'. The surviving balance is '+pctNum(100*(1-share))+'.',
        {'Covered default loss':share*n*(1-y/100),'Annual fee':-b*n/10000})},
    {cases:nth?[2,3,5]:[0,2,5],jumps:true});
}
for(const id of ['cds_tranche','synthetic_cdo']){
  const buyer=id==='cds_tranche';
  define(id,buyer?'Net protection cash':'Investor net cash',lossAxis(),variable('Layer starts','%',3,0,15,.25),
    [size(1e7,'Pool principal ($)'),term('Layer width (points)',4,.01,50),term(buyer?'Fee (bp)':'Coupon (bp)',200,0,5000)],
    'One year, with one fee or coupon on the full layer before losses at year-end. The lower boundary is the attachment point. Add the width to get detachment. '+(buyer?'The buyer pays an annual fee for protection.':'The investor receives a coupon and bears losses allocated to the layer.')+' Loss input is after recovery. No probability model.',
    (x,y,[n,w,b])=>{const loss=clampValue(x-y,0,w);return flow('The layer runs from '+pctNum(y)+' to '+pctNum(y+w)+'. This pool loss uses '+pctNum(100*loss/w)+' of its capacity.',
      buyer?{'Loss covered':n*loss/100,'Fee on layer':-n*w*b/1e6}:{'Coupon on layer':n*w*b/1e6,'Allocated loss':-n*loss/100})},{cases:[1,5,12]});
}
for(const id of ['cds_index_option','credit_spread_option']){
  define(id,'Net exercise value',bp('Market spread',180),bp('Spread strike',80),[size(1e7),term('Risky annuity (years)',4,.1,30),cashCost(150000),choose('Exercise side','Widening','Tightening')],
    'Approximation at exercise. Multiply the favorable spread difference by notional and an assumed risky annuity, the value of a unit premium stream. No default before expiry or recovery adjustment.',
    (x,y,[n,a,p,put])=>flow('The favorable part of the gap is '+fmt(intrinsic(x,y,put),1)+' bp. A spread can change without a borrower defaulting.',{'Exercise estimate':n*a*intrinsic(x,y,put)/1e4,'Premium':-p}));
}
define('credit_recovery_swap','Recovery cash',recovery(),variable('Fixed recovery','%',35,0,100,1),[size(),choose('Event','Default','No default')],
  'Receive realized recovery, pay fixed recovery on the same balance if a qualifying default occurs. No upfront fee.',
  (x,y,[n,no])=>flow(no?'No credit event means no exchange.':'The recovery difference is '+fmt(x-y)+' percentage points. Higher recovery helps the floating receiver.',{'Actual recovery':no?0:n*x/100,'Contract recovery':no?0:-n*y/100}));
define('credit_asset_swap','Annual income',rateAxis('Floating index'),bp('Asset spread',125),[size(),term('Bond coupon (%)',5,0,50)],
  'Par bond holder receives a coupon, pays the same coupon into a swap and receives floating plus spread. One year of income excluding principal, default, funding and price movements.',
  (x,y,[n,k])=>flow('The bond coupon cancels the swap’s fixed leg. The remaining income rate is '+pctNum(x+y/100)+'. Bond default risk remains.',{'Bond coupon':n*k/100,'Fixed payment':-n*k/100,'Floating plus spread':n*(x+y/100)/100}));

// Commodities. Quantities and output units belong to the particular example.
const barrel=(label='Final oil price',value=85)=>variable(label,'$/bbl',value,15,135,.5);
const barrels=()=>amount(1000,'Barrels');
for(const id of ['com_future','com_forward','com_swap']){
  const swap=id==='com_swap',fut=id==='com_future';
  define(id,swap?'Swap payment':fut?'Cumulative result':'Delivery result',barrel(swap?'Period average':'Settlement'),barrel(swap?'Fixed price':'Entry price',75),
    [barrels(),choose('Side','Buy / receive floating','Sell / pay floating')],
    fut?'Long or short oil futures. Net change from entry to settlement across all daily marks. Margin calls along the way are excluded.':
    swap?'One reset on the entered average oil price. The physical purchase or sale is separate.':'One oil shipment with cash-equivalent settlement. Delivery quality and location differences are excluded.',
    (x,y,[n,short])=>{const diff=(x-y)*(short?-1:1);return flow(diff===0?'The market and contract prices match. There is no payment for the price difference.':'The selected side '+(diff<0?'loses':'receives')+' $'+fmt(Math.abs(diff))+' per barrel before costs.',{'Market leg':x*n*(short?-1:1),'Contract leg':y*n*(short?1:-1)})});
}
for(const asian of [false,true]){
  define(asian?'com_asian_option':'com_option','Net option cash',barrel(),asian?barrel('First observation',70):barrel('Exercise price',75),
    [barrels(),term('Cost ($/bbl)',3),side(),...(asian?[strike(75)]:[])],
    (asian?'Average two equally weighted prices before exercise. ':'Use the expiry price for exercise. ')+'Buyer pays a premium for each barrel covered. The physical oil trade is separate.',
    (x,y,[n,p,put,k])=>{const price=asian?(x+y)/2:x;return flow('The price used for exercise is $'+fmt(price)+' per barrel. It must clear the strike by more than $'+fmt(p)+' in the favorable direction to earn a profit.',
      {'Option exercise':intrinsic(price,asian?k:y,put)*n,'Premium':-n*p})});
}
for(const three of [false,true]){
  define(three?'com_three_way_collar':'com_collar','Hedged proceeds',barrel('Sale price',65),variable('Volume','bbl',1000,100,5000,100,true),
    [term('Put floor ($)',70,.01),term('Call cap ($)',90,.01),term('Net cost ($/bbl)',three?0:1,-100,100),...(three?[term('Lower sold put ($)',55,0)]:[])],
    'Producer sells physical barrels, buys a put and sells a call. '+(three?'The extra sold put reopens losses below its strike. ':'The put floors the sale price before premium. ')+'Total sale proceeds exclude production expenses.',
    (x,y,[l,h,p,b])=>{const v=x+positive(l-x)-positive(x-h)-(three?positive(b-x):0)-p;
      return flow('Effective sale price is $'+fmt(v)+' per barrel. '+(three&&x<b?'The second put leaves the producer exposed again.':x>h?'The call gives up gains above the cap.':x<l?'The purchased put cushions the decline.':'The sale follows the market inside the band.'),
        {'Physical sale':x*y,'Bought put':positive(l-x)*y,'Sold call':-positive(x-h)*y,...(three?{'Sold put':-positive(b-x)*y}:{}),'Premium cash':-p*y})},
    {check:t=>t[0]>=t[1]||three&&t[3]>=t[0]?'Order the put strikes below the call cap, with the sold put lowest.':'',cases:[35,65,110]});
}
define('com_crack_spread','Gross refining margin',barrel('Crude input',75),variable('Gasoline','$/gal',2.3,1,4,.01),
  [term('Distillate ($/gal)',2.5,0,10),amount(100,'Three-barrel batches')],
  'Illustrative 3-2-1 crack. Three crude barrels yield two gasoline barrels and one distillate barrel at 42 US gallons each. No refining, freight or energy expenses.',
  (x,y,[d,n])=>flow('Each input barrel contributes $'+fmt((84*y+42*d)/3-x)+' before processing expenses. Higher crude costs squeeze the margin.',{'Gasoline':84*y*n,'Distillate':42*d*n,'Crude cost':-3*x*n}));
define('com_crush_spread','Gross crush margin',variable('Soybeans','$/bu',12,6,21,.1),variable('Meal','$/ton',360,200,600,5),
  [term('Oil ($/lb)',.5,0,10),amount(5000,'Bushels')],
  'Illustrative bushel yields 44 lb meal and 11 lb oil. Meal is quoted per 2,000 lb short ton. Processing costs, hulls and yield changes are omitted.',
  (x,y,[oil,n])=>flow('One bushel yields $'+fmt(44*y/2000+11*oil)+' of products before subtracting the input cost.',{'Meal revenue':n*44*y/2000,'Oil revenue':n*11*oil,'Bean cost':-n*x}));
for(const basis of [false,true]){
  define(basis?'com_basis_swap':'com_calendar_spread','Net spread change',barrel(basis?'Local price':'Near month',80),barrel(basis?'Benchmark':'Far month',75),
    [barrels(),term('Entry gap ($/bbl)',2,-500,500)],
    basis?'Receive local oil minus benchmark and pay the agreed basis on one volume. No physical delivery.':'Long near month and short far month, equal barrels. Compare the current gap with the gap at entry. Excludes carry and margin.',
    (x,y,[n,k])=>flow('The current gap is $'+fmt(x-y)+' per barrel. The position gains if that exceeds the $'+fmt(k)+' entry gap.',{'Current spread':n*(x-y),'Entry spread':-n*k}));
}
define('com_swing_option','Flexible volume value',variable('Spot energy','$/MWh',90,10,150,1),variable('Demand','MWh',120,0,300,1,true),
  [term('Contract ($/MWh)',60,0,500),term('Minimum MWh',50,0,500),term('Maximum MWh',150,0,500),term('Remaining MWh',125,0,500),cashCost(200)],
  'One delivery decision. Relative to mandatory minimum volume, take extra energy only if cheaper than spot and needed. Remaining allowance includes the minimum. Longer-term scheduling and penalties are excluded.',
  (x,y,[k,l,h,r,p])=>{const q=x>k?positive(Math.min(y,h,r)-l):0;return flow('The buyer takes '+q+' extra MWh above the minimum. '+(x<=k?'Market supply is no more expensive.':'Demand and remaining volume both constrain savings.'),{'Extra purchase savings':q*(x-k),'Flexibility fee':-p})},
  {check:t=>t[1]>Math.min(t[2],t[3])?'Maximum and remaining volume must cover the minimum.':''});
define('com_weather_derivative','Net weather cash',variable('Observed index','degree days',650,0,1200,5,true),variable('Trigger','degree days',550,100,1100,5,true),
  [amount(500,'$ per degree day'),term('Payment cap ($)',100000),cashCost(5000),choose('Condition','Above trigger','Below trigger')],
  'Capped option on an accumulated degree-day index from a named station in a hypothetical contract. Weather payments can differ from actual business losses.',
  (x,y,[n,limit,p,put])=>flow('The contract counts '+intrinsic(x,y,put)+' degree days beyond the trigger.'+(intrinsic(x,y,put)*n>=limit?' The maximum payment applies.':' Each additional degree day beyond the trigger increases payment up to the cap.'),{'Weather payout':Math.min(limit,n*intrinsic(x,y,put)),'Premium':-p}));

// Municipal issuance and funding. Costs have neutral coloring and explicit signs.
define('muni_fees','Total issue fees',variable('Bond issue','$m',100,1,300,1),bp('Takedown',40),[term('Management (bp)',10,0,500),term('Expenses (bp)',5,0,500)],
  'Issuer perspective. The three fees are distinct charges on face value. A separate underwriting fee is assumed to be zero. A basis point is one hundredth of one percent. Higher values are more expensive.',
  (x,y,[m,e])=>flow('The issue costs '+fmt(m+y+e,1)+' bp in total. Every additional basis point costs $'+fmt(100*x,0)+' at this issue size.',{'Management':100*x*m,'Takedown':100*x*y,'Expenses':100*x*e}),{cost:true});
define('deposit','Interest earned',rateAxis('Deposit rate'),elapsed('Days held'),[principal(5e6)],
  'Depositor, simple annual interest on actual days over 360. Assumes full repayment. Early withdrawals and bank default are excluded.',
  (x,y,[n])=>flow('Total due including original principal is $'+fmt(n*(1+x*y/36000))+'. Only the interest is income.',{'Interest':n*x*y/36000}));
define('interaffiliate_loan','Borrowing cost',rateAxis('Base rate',4),variable('Quarters','periods',4,1,12,1,true),
  [principal(2e7),term('Transfer spread (bp)',100,0,5000)],
  'Borrowing company. Fixed principal, constant index and quarterly interest with no compounding. No transfer-pricing, legal or tax determination.',
  (x,y,[n,s])=>flow('The annual borrowing rate is '+pctNum(x+s/100)+'. Each quarter costs $'+fmt(n*(x+s/100)/400)+' at this rate.',{'Base interest':n*x*y/400,'Affiliate spread':n*s*y/40000}),{cost:true});
define('cost_of_funds','Annual net interest',rateAxis('Asset yield',6),rateAxis('Base funding',4),
  [size(),term('Liquidity add-on (bp)',35,0,1000),term('Term add-on (bp)',20,0,1000)],
  'One year. Subtract the complete funding rate from asset income on the same amount. Credit losses, overhead and capital costs are excluded.',
  (x,y,[n,l,t])=>flow('All-in funding costs '+pctNum(y+(l+t)/100)+'. The remaining margin is '+fmt((x-y)*100-l-t,1)+' bp before losses and expenses.',{'Asset income':n*x/100,'Base cost':-n*y/100,'Liquidity cost':-n*l/10000,'Term cost':-n*t/10000}));
