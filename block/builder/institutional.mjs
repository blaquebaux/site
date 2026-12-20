// Educational cash flows for the institutional review. The model takes assumed
// settlements, not exchange data. All signed components feed the common ledger.
export function extendInstitutional({axis,field,study,result,money}){
 const vol='Volatility contracts',credit='Credit and convertibles',fund='Treasury and funding',muni='Municipal and structured',rates='Inflation and mortgages';
 const pc=(s,v=0,a=-30,b=30,h=.5)=>axis(s,'%',v,a,b,h),bp=(s,v=0)=>axis(s,'bp',v,-150,150,1);
 const points=(s,v=100,a=75,b=125)=>axis(s,'pts',v,a,b,.25);
 const yieldRate=(s,v=5)=>pc(s,v,0,15,.1),stock=(s,v)=>axis(s,'$',v,20,180,.5);
 const face=field('Face amount ($)',100000,100,5000000),cost=field('Total fees ($)',50,0,5000),days=field('Term (days)',30,1,360,true);
 const recovery=field('Recovery (%)',40,0,100),haircut=field('Opening haircut (%)',5,0,60);
 const dv=(s,v=75)=>field(s+' ($/bp)',v,1,2500);
 const pos=x=>Math.max(x,0),cap=(v,m)=>Math.min(pos(v),m);
 const note=' Fictional USD terms at a common 16:00 UTC cutoff on 3 March 2025. No interim funding, taxes, fees or defaults beyond those specified.';
 const vocabulary={
  [vol]:'Volatility measures the size of fluctuations. Variance squares that measure, so doubling volatility quadruples variance. A correlation of zero means no linear relationship. A positive correlation means returns tend to move together.',
  [credit]:'A credit spread is the extra yield associated with taking credit risk. A CDS is a credit default swap that pays after a covered credit event. Recovery is the share of face value paid back after default. A tranche is a slice of losses. The slice from 3% to 10% starts paying only after the pool has lost 3%.',
  [fund]:'Carry is income after financing costs. A haircut reduces how much can be borrowed against an asset. A 5% haircut on $100 leaves a $95 loan. A roll replaces financing when it comes due. A price point is $1 for each $100 of face value.',
  [muni]:'A municipal bond finances a public borrower. A senior claim is paid before a residual claim. A buffer absorbs an initial part of a decline. A barrier can switch the entire payoff when crossed. The issuer must still be able to pay.',
  [rates]:'A real yield measures purchasing power after inflation. A nominal yield is quoted before adjusting for inflation. A mortgage paydown returns principal early. A payer swaption gives its holder the right to pay a fixed rate in an interest rate swap.'
 };
 function add(id,name,group,parent,metric,x,y,terms,cases,what,when,risk,chart,basis,model,extra={}){
  study(id,name,group,parent,metric,x,y,terms,cases,[what,when,risk,chart,basis+note],(x,y,t)=>{
   const [parts,reason]=model(x,y,t),r=result('',parts);
   r.note=money(r.value)+' net. '+reason;
   return r;
  },{phase:3,plain:vocabulary[group],...extra});
 }
 const vs=field('USD per variance point',5,.1,500);
 const vBasis=' Daily close-to-close log returns, annualized on 252 sessions. A missing fixing suspends the calculation until a replacement is agreed. No static option replication or jump correction.';
 add('correlation_swap','Correlation swap',vol,'eqd_variance_swap','Settlement',pc('Realized pair',35,-100,100),pc('Fixed level',45,-100,100),
 [field('USD per point',100,1,5000),cost],[[20,45],[45,45],[75,45]],
 'Receive the realized correlation between two assets and pay a fixed correlation. Correlation describes how closely their returns move together.',
 'Test a view that two holdings will start moving together even if their individual volatility barely changes.',
 'Correlation can jump in stressed markets. A constant series has undefined correlation. Without both valid histories the fixing must be withheld.',
 'The zero line moves with the fixed level. A one percentage point increase in realized correlation adds the stated dollar amount before fees.',
 'Assume a valid 60-session Pearson correlation fixing on matched daily log returns, entered in percent. This is a settlement calculator. Disruption defers fixing. No constituent or option replication.',
 (x,y,[m,c])=>[{'Floating':m*x,'Fixed':-m*y,'Fees':-c},'Realized correlation is '+(x-y)+' percentage points relative to the fixed level. Fees shift the break-even point.']);
 add('corridor_variance','Corridor variance swap',vol,'eqd_conditional_var','Settlement',pc('Inside volatility',30,0,90),pc('Eligible closes',60,0,100,5),
 [field('Strike volatility (%)',20,0,100),vs,cost],[[30,0],[30,50],[30,100]],
 'Receive squared returns only on days when the previous close was inside an agreed band. Every scheduled day stays in the denominator.',
 'Separate ordinary fluctuations from moves that begin outside the price range of interest.',
 'A jump from inside to outside still counts. The actual observation path and the treatment of disrupted prices matter.',
 'At the same volatility, fewer eligible days reduce the floating payment. With no qualifying closes the entire fixed leg is still due.',
 'Twenty sessions. Include prior closes from $90 through $110. The inside volatility input summarizes only eligible returns. Multiply its square by their share of all scheduled closes.'+vBasis,
 (x,y,[k,m,c])=>[{'Eligible variance':m*x*x*y/100,'Strike':-m*k*k,'Fees':-c},y/5+' of 20 observations contribute. The rest dilute the floating payment.']);
 add('forward_variance','Forward variance swap',vol,'eqd_variance_swap','Settlement',pc('Later volatility',27,0,90),pc('Near IV',20,0,35),
 [field('Full-window IV (%)',28,25,80),vs,cost],[[20,20],[35,20],[35,30]],
 'Lock in a variance price for the second of two equal periods. Subtract the near period’s implied total variance from the longer window.',
 'Explore a later risk event while excluding fluctuations before the forward start.',
 'The two input tenors must share a calendar and valuation time. Implied variance can differ substantially from the later realized result.',
 'Higher near implied volatility, or IV, leaves a lower strike for the later period when the longer quote stays fixed. The upward curve reflects squaring.',
 'Two 30-session blocks. Forward strike variance equals twice the 60-session IV squared less the 30-session IV squared. The ranges keep forward variance nonnegative. Later volatility is an assumed realized fixing.'+vBasis,
 (x,y,[v,m,c])=>[{'Later realized':m*x*x,'Long-window strike':-2*m*v*v,'Near offset':m*y*y,'Fees':-c},'The implied forward volatility is '+Math.sqrt(2*v*v-y*y).toFixed(2)+'%. Compare the later realized fixing with that hurdle.']);
 add('bond_cds','Bond and CDS basis',credit,'cds_single','Hedged carry',axis('Bond spread','bp',180,0,500,5),axis('CDS premium','bp',130,0,500,5),
 [face,field('Funding spread (bp)',25,0,500),field('Bond recovery (%)',40,0,100),field('CDS recovery (%)',40,0,100),cost],[[180,100],[180,180],[100,230]],
 'Own a bond and buy credit default swap protection on its issuer. Compare the bond spread collected with insurance and funding costs.',
 'Test whether extra bond income survives the cost of insuring default and financing the holding.',
 'The protected obligation, seniority and auction recovery may differ from the bond. A mismatch can dominate a small carry advantage.',
 'The spread gap controls the slope. Change one recovery assumption to see why equal quoted spreads do not assure a flat result.',
 'One year of carry followed by a modeled default at year end. Equal face amounts on a senior bond and CDS. The bond loses par less its recovery and the swap pays par less auction recovery.',
 (x,y,[n,f,a,b,c])=>[{'Bond carry':n*x/1e4,'CDS premium':-n*y/1e4,'Funding':-n*f/1e4,'Bond default':n*(a-100)/100,'CDS settlement':n*(100-b)/100,'Fees':-c},'After funding, annual carry is '+(x-y-f)+' bp. Recovery mismatch adds '+money(n*(a-b)/100)+'.']);
 add('capital_structure','Capital structure arbitrage',credit,'cds_single','Net P&L',pc('Stock return',-10,-100,80),points('Senior bond',92,0,130),
 [face,field('Equity short (%)',30,0,150),field('Borrow rate (%)',6,0,80),cost],[[0,100],[-40,85],[-100,35]],
 'Buy senior debt at par and short some equity of the same issuer. Debt and shares can react differently to company stress.',
 'Examine a thesis that the stock will fall further than senior debt after a deterioration in credit.',
 'The short can lose without limit on a rally. Shares can be recalled and the hedge may be too small in default.',
 'A lower stock price helps the short. A lower bond price hurts the long. Compare the collapse case to see which amount dominates.',
 'One year, no coupon. Terminal senior bond points include any recovery. At default set stock return to minus 100% and use the bond recovery price. Static share borrow is charged on opening short value.',
 (x,y,[n,h,r,c])=>[{'Senior debt':n*(y-100)/100,'Short stock':-n*h*x/10000,'Stock borrow':-n*h*r/10000,'Fees':-c},'The short contributes '+money(-n*h*x/10000)+' before borrow. It cannot pay more than the opening short value on a collapse.']);
 add('credit_curve','Credit curve steepener',credit,'cds_single','Spread P&L',bp('Short spread',10),bp('Long spread',35),
 [dv('Short sensitivity'),dv('Long sensitivity'),field('Net premium ($)',200,-5000,5000),cost],[[25,25],[10,60],[60,10]],
 'Buy longer-dated default protection and sell short-dated protection on the same borrower. A widening spread increases the value of protection.',
 'Test a change in the difference between short and long credit spreads while holding the issuer constant.',
 'This linear estimate applies before default. Equal spread sensitivities can hide different default notionals and recovery exposures.',
 'The long spread must widen more than the short spread when sensitivities match. A parallel move reveals any remaining exposure.',
 'Two- and five-year senior CDS at one close. Enter dollar sensitivity per basis point of spread change. Premium is a signed net payment over the holding period. No default or roll during the period.',
 (x,y,[a,b,p,c])=>[{'Sold protection':-x*a,'Bought protection':y*b,'Premium':-p,'Fees':-c},'A parallel widening of one basis point contributes '+money(b-a)+' before premium and fees.']);
 add('convertible_arb','Convertible arbitrage',credit,'eqd_long_call','Net P&L',stock('Stock price',115),points('Debt floor',90,0,120),
 [field('Purchase ($)',102,1,250),field('Conversion ratio',1,.1,3),field('Short shares',.5,0,3),field('Stock borrow (%)',6,0,100)],[[40,90],[100,90],[160,70]],
 'Buy a bond convertible into stock and short part of the underlying shares. At maturity take whichever is worth more, the debt payment or conversion.',
 'Test how the stock hedge behaves above and below the point where conversion pays more than the debt.',
 'A credit shock can reduce the debt floor. The short needs borrow and can be recalled. This example omits issuer calls and forced conversion.',
 'The bend appears where conversion value reaches the debt floor. To its left the short hedge can cushion stock declines. To its right excess shorting can erase upside.',
 'One $100 face senior unsecured convertible held a year. Opening stock $100. Debt floor points are dollars of final recovery or repayment per bond. No coupon. Hedge borrow on initial short proceeds.',
 (x,y,[p,m,h,r])=>[{'Debt value':y,'Conversion uplift':pos(x*m-y),'Purchase':-p,'Stock hedge':h*(100-x),'Borrow':-h*r},'Conversion is worth '+money(x*m)+'. '+(x*m>y?'Conversion wins.':'The debt payment is at least as valuable.')]);
 add('convertible_hedge','Convertible hedge reset',credit,'eqd_trs','Hedge P&L',stock('Reset stock',115),stock('Final stock',95),
 [field('Opening short shares',40,0,200),field('Reset short shares',70,0,200),field('Annual borrow (%)',8,0,100),field('Trade fee (bp)',5,0,200)],[[115,95],[85,95],[115,135]],
 'Measure the stock hedge separately from the convertible. Change the short at the midpoint and trace the cost of borrowing the shares.',
 'Compare paths with the same final stock price but different prices at the hedge reset.',
 'This is only the hedge contribution. Bond default, changes in conversion rights and failed stock locates could overwhelm the result.',
 'Compare a high and a low reset at the same endpoint. Selling more shares at a higher price helps if the price then reverses.',
 'Stock starts at $100. Two 30-day periods, actual/360 borrow on the opening value of each period. Fees apply to opening, absolute reset and closing turnover. No dividends, recalls or convertible cash flows.',
 (x,y,[a,b,r,f])=>[{'First short':a*(100-x),'Reset short':b*(x-y),'Borrow':-(100*a+x*b)*r/1200,'Turnover':-(100*a+x*Math.abs(b-a)+y*b)*f/10000},'The reset changes the short by '+(b-a)+' shares. Read this hedge alongside the bond return.']);
 add('treasury_basis','Treasury basis',fund,'treasury_lock','Delivery P&L',points('Cash price',100),points('Futures quote',112,85,145),
 [face,field('Conversion factor',.9,.5,1.5),field('Net carry (pts)',.25,-10,10),cost],[[100,110],[100,115],[106,115]],
 'Buy a Treasury and sell its future for delivery. The conversion factor turns a standardized futures quote into a delivery invoice.',
 'Compare the cash purchase with the amount locked in for delivery after coupon income and funding.',
 'The seller can often choose among deliverable bonds. A change in the cheapest bond or settlement timing changes the hedge.',
 'Higher cash price hurts the purchase. A higher futures quote lifts the invoice after scaling by the conversion factor.',
 'One eligible issue and one assumed delivery date in 30 days. Prices per $100 face. Net carry includes income less funding and accrual adjustments. No extra delivery option or margin effect.',
 (x,y,[n,k,c,f])=>[{'Invoice':n*y*k/100,'Purchase':-n*x/100,'Net carry':n*c/100,'Fees':-f},'Cash less the converted invoice is '+(x-y*k).toFixed(3)+' points. Positive carry helps offset a purchase premium.']);
 add('delivery_choice','Cheapest to deliver',fund,'treasury_lock','Delivery advantage',points('Bond A',100),points('Bond B',105),
 [field('Future (pts)',110,50,160),field('Factor A',.9,.5,1.5),field('Factor B',.95,.5,1.5),face],[[99,108],[106,103],[100,105.5]],
 'A short futures holder can choose which eligible security to deliver. Compare the two cash costs after subtracting each converted invoice.',
 'Identify when moving relative bond prices makes the other issue cheaper to deliver.',
 'Borrow availability, accrued interest and timing can change delivery economics. The lowest cost can still be a loss.',
 'The kink is the switch between bonds. The advantage is measured against always delivering A, so it cannot be negative.',
 'Same delivery date, equal par amounts and zero net carry for both issues. Net cost equals cash quote minus futures quote times conversion factor. Ties favor A. No timing option.',
 (x,y,[p,a,b,n])=>{const u=x-p*a,v=y-p*b;
 const tie=4*Number.EPSILON*Math.max(x,y,p*a,p*b);
 const deliverA=u-v<=tie,chosen=deliverA?u:v;
 return [{'Always A cost':n*u/100,'Chosen cost':-n*chosen/100},'Deliver '+(deliverA?'A':'B')+'. The lower net cost is '+chosen.toFixed(3)+' points per hundred.'];});
 for(const lender of [false,true]){
 add(lender?'reverse_repo':'repo',lender?'Reverse repo':'Repo funding',fund,'cost_of_funds','Net P&L',yieldRate('Repo rate',5),pc('Collateral move',-8,-50,30),
 [face,haircut,days,field('Replacement rate (%)',7,0,40),field('Roll days',5,0,90,true),cost],[[4,0],[6,-8],[10,-25]],
 lender?'Lend cash against securities. At a modeled borrower failure, apply liquidation proceeds to the amount owed and return any excess.':'Raise cash against securities, pay interest and refinance the same principal for an additional period. A haircut reduces the opening advance.',
 lender?'Stress whether collateral still covers the loan after interest and a price decline.':'Test how a higher renewal rate and a falling collateral price affect a financing plan.',
 lender?'Recovery can be delayed and sale proceeds uncertain. The example assumes no further claim after collateral liquidation.':'The lender may demand more collateral before renewal. A funding gap must be met even though posting cash is not a trading loss.',
 lender?'Above the coverage boundary the lender keeps only interest. Below it the recovery falls dollar for dollar with collateral.':'The price slope comes from holding the asset. The rate slope reflects borrowing cost. Check the cash top-up separately from the plotted profit.',
 'Opening collateral at par. Advance equals face less haircut. Simple actual/360 for the initial and roll periods on fixed principal. '+(lender?'Borrower defaults at the final close. Sale proceeds are capped at principal plus both interest amounts.':'The asset stays with the borrower economically. Top-up restores the haircut at the final mark. No forced sale.'),
 (x,y,[n,h,d,r,w,c])=>{const loan=n*(1-h/100),i=loan*x*d/36000,j=loan*r*w/36000,mark=n*(1+y/100),loss=pos(loan+i+j-mark);
 return lender?[{'Term interest':i,'Roll interest':j,'Uncovered claim':-loss,'Fees':-c},'The collateral leaves '+money(loss)+' of the claim unpaid. Additional sale costs would reduce available recovery.']:
 [{'Asset move':n*y/100,'Term interest':-i,'Roll interest':-j,'Fees':-c},'Maintaining the haircut requires '+money(pos(loan-mark*(1-h/100)))+' in additional cash collateral.'];});
 }
 add('stock_lending','Securities lending',fund,'deposit','Lender P&L',pc('Stock move',8,-50,70),yieldRate('Lending fee',4),
 [face,field('Cash buffer (%)',5,0,50),days,field('Buy-in cost (bp)',20,0,500),cost],[[0,4],[5,4],[25,8]],
 'Lend shares against cash and collect a fee. If the borrower fails to return them, buy replacements using the collateral.',
 'Stress the effect of a price jump between the last collateral update and the buy-in.',
 'A gap can exceed the initial buffer. The fee can be hard to recover and settlement may take longer than assumed.',
 'The flat section means cash covers replacement. Past the bend a higher stock price creates a shortfall for the lender.',
 'One assumed default at maturity. Cash equals opening stock value plus the buffer, with no interim margin. Assume the fee is prepaid on actual/360. Replacement includes a buy-in charge. Surplus collateral is returned.',
 (x,y,[n,b,d,f,c])=>{const loss=pos(n*((1+x/100)*(1+f/10000)-1-b/100));return [{'Lending fee':n*y*d/36000,'Replacement gap':-loss,'Costs':-c},'The uncovered replacement cost is '+money(loss)+'. The lending fee has to cover any gap.'];});
 add('box_financing','Box spread financing',fund,'eqd_bull_call_spread','Financing saving',axis('Box credit','$',97,85,102,.25),yieldRate('Loan rate',6),
 [field('Box width ($)',100,50,150),days,field('Fees ($)',.2,0,5)],[[97,3],[99,6],[100,10]],
 'Borrow through a short European box. Opposite call and put spreads create a fixed payment at expiry in exchange for cash today.',
 'Compare the box repayment with a conventional loan raising the same spendable cash after fees.',
 'American exercise, mismatched expiries or funding restrictions can break the fixed repayment. Margin and taxes are excluded.',
 'The crossing shows where the alternative loan and the box have the same cost. A higher credit lowers the box’s implied rate.',
 'One unit, same underlying, same European cash settlement and strike width. Upfront fees reduce cash raised. Loan and box rates use simple actual/360. A positive value is a saving versus the loan.',
 (x,y,[w,d,c])=>[{'Cash raised':x-c,'Loan interest avoided':(x-c)*y*d/36000,'Box due':-w},'The implied annual box rate is '+((w/(x-c)-1)*36000/d).toFixed(2)+'% after fees.']);
 add('muni_relative','Municipal versus Treasury',muni,'mmd_rate_lock','Hedged P&L',bp('Muni yield',25),bp('Treasury yield',20),
 [dv('Muni'),dv('Treasury',65),field('Net income ($)',100,-5000,5000),cost],[[20,20],[50,10],[-30,-10]],
 'Own a municipal bond and short Treasuries. The two legs respond to benchmark rates and to changes in municipal credit and liquidity.',
 'Check whether a rate hedge leaves exposure to a local funding shock.',
 'A municipal call, downgrade or default can overwhelm a small rate hedge. No tax equivalence is assumed.',
 'Rising municipal yields hurt the long. Higher Treasury yields help the short. Compare equal moves before testing divergence.',
 'Noncallable senior municipal and Treasury positions at a common 30-day horizon. Fixed dollar value of one basis point per leg. Net income includes financing. Ignore defaults and convexity.',
 (x,y,[a,b,i,c])=>[{'Municipal bond':-a*x,'Treasury short':b*y,'Income':i,'Fees':-c},'A common one basis point rise changes value by '+money(b-a)+'. Diverging yields add separate risk.']);
 add('tender_bond','Tender option bond residual',muni,'muni_trs','Residual P&L',points('Bond proceeds',96,45,125),yieldRate('Floater cost',4),
 [face,field('Senior funding (%)',70,10,95),field('Bond coupon (%)',5,0,12),field('Trust costs ($)',300,0,5000)],[[100,3],[95,7],[60,9]],
 'A trust finances a municipal bond by issuing senior floating-rate certificates. The residual holder receives what remains after costs and senior payments.',
 'Explore how financing a large bond with a smaller equity contribution changes downside exposure.',
 'A tender can force an early unwind. Real trusts may impose recourse, liquidity or termination obligations beyond this example.',
 'The residual falls as the floater rate rises. The flat lower region means the residual is exhausted and the senior claim can be impaired.',
 'One-year unwind, no earlier call. Proceeds include any principal recovery. Pay the full assumed coupon, then trust costs, then senior principal plus annual interest, then any positive remainder to the residual holder. Nonrecourse residual.',
 (x,y,[n,h,r,c])=>{const available=n*(x+r)/100-c,senior=n*h*(1+y/100)/100,res=pos(available-senior);
 return [{'Residual proceeds':res,'Equity invested':-n*(1-h/100)},'The residual receives '+money(res)+' after the waterfall. Unpaid senior claims total '+money(pos(senior-Math.max(0,available)))+'.'];});
 add('muni_curve','Municipal curve spread',muni,'mmd_trs','Curve P&L',bp('Two-year yield',20),bp('Ten-year yield',40),
 [dv('Two-year'),dv('Ten-year'),field('Long-end spread (bp)',10,-100,100),cost],[[10,10],[40,0],[-20,50]],
 'Hold the shorter municipal maturity and hedge with a short longer maturity. The trade benefits from a steeper yield curve when sensitivities match.',
 'Separate a general rate move from a change specific to longer municipal borrowing.',
 'Different issuers can have different repayment sources. An embedded call or default changes the assumed rate sensitivities.',
 'Moving both benchmark yields together tests the hedge. The longer maturity also carries a separate spread shock.',
 'Fictional two- and ten-year noncallable senior municipal obligations. Fixed dollar sensitivities at one close. Spread shock applies to the longer yield only. No default, carry or tax adjustment.',
 (x,y,[a,b,z,c])=>[{'Short maturity':-a*x,'Long maturity short':b*y,'Extra spread':b*z,'Fees':-c},'The effective long minus short yield change is '+(y+z-x)+' bp including the extra spread.']);
 const creditTerm=field('Issuer payment (%)',100,0,100);
 const maturity=' One year, senior unsecured issuer, no interim call, no dividends. Issuer payment is the fraction of the entire contractual amount actually recovered at maturity. No discounting.';
 add('reverse_convertible','Reverse convertible',muni,'eqd_barrier','Investor P&L',stock('Final stock',85),pc('Promised coupon',9,0,25),
 [face,field('Final barrier ($)',70,30,99),creditTerm],[[69,9],[70,9],[130,9]],
 'Accept a coupon and take the downside of a stock if its final price breaches the contract barrier. Upside is limited to the coupon.',
 'Examine how a high advertised coupon can coexist with a sudden loss near the barrier.',
 'Below the final barrier the whole stock decline matters. The issuer can also fail to honor the payment. Other contracts observe the barrier continuously.',
 'The vertical step sits immediately below the barrier. At equality this contract returns full principal. Just below it, protection disappears.',
 'Opening stock $100. A strictly lower final fixing than the barrier converts principal into shares at the opening price. Otherwise principal is repaid. Coupon is paid in either case.'+maturity,
 (x,y,[n,k,r])=>{const redemption=n*(x<k?x/100:1),gross=redemption+n*y/100;
 return [{'Principal change':redemption-n,'Coupon':n*y/100,'Issuer shortfall':gross*(r/100-1)},(x<k?'Conversion applies. ':'Principal survives the barrier. ')+'Contractual principal is '+money(redemption)+' before issuer risk.'];},{jumps:true});
 for(const protect of [false,true]){
 add(protect?'protected_note':'buffered_note',protect?'Principal-protected note':'Buffered participation note',muni,'eqd_bespoke_option','Investor P&L',pc('Index return',-20,-100,80),pc('Issuer payment',100,0,100),
 [face,field('Participation (%)',80,0,200),...(protect?[]:[field('Loss buffer (%)',15,0,50)])],[[-35,100],[25,100],[25,60]],
 protect?'Combine a promise to repay face value with a share of positive index returns. Both payments depend on the issuer.':'Absorb the first portion of an index loss and participate in gains. Beyond the buffer each extra point of decline reduces principal.',
 protect?'Stress the difference between index protection and the credit quality of the institution making the promise.':'Compare a moderate downturn with a decline that goes beyond the protection band.',
 'The issuer can default even when the index rises. A sale before maturity can realize a loss. Real products can include caps, calls or exclusions.',
 protect?'At full issuer payment the line is flat for negative index returns. Lowering payment moves that floor below zero.':'The flat section ends when the loss exceeds the buffer. Lower issuer payment reduces the whole promised payoff.',
 'One-year fixed maturity. Upside participation applies only to positive index returns.'+maturity,
 (x,y,[n,h,b=100])=>{const gain=n*h*pos(x)/10000,loss=n*pos(-x-b)/100,gross=n+gain-loss;
 return [{'Participation':gain,'Beyond protection':-loss,'Issuer shortfall':gross*(y/100-1)},'The issuer promises '+money(gross)+' before credit loss. The modeled shortfall is '+money(gross*(1-y/100))+'.'];});
 }
 add('worst_basket','Worst-of basket note',muni,'eqd_bespoke_option','Investor P&L',pc('Asset A',-15,-100,60),pc('Asset B',10,-100,60),
 [face,field('Coupon (%)',8,0,30),field('Loss buffer (%)',10,0,50),creditTerm],[[-25,30],[30,-25],[5,5]],
 'Receive a fixed coupon and absorb the weaker asset’s loss beyond a buffer. The stronger asset cannot offset the weaker one.',
 'Contrast a basket average with a contract controlled entirely by its weakest member.',
 'A single severe decline can consume most principal. Low correlation increases the chance of divergent outcomes. Issuer failure adds another loss.',
 'The crease runs where the two returns are equal below the buffer. Raising only the stronger asset leaves the payoff unchanged.',
 'Two equally based indices with final-only observation. The lower return determines losses beyond the buffer. No upside beyond the coupon.'+maturity,
 (x,y,[n,c,b,r])=>{const loss=n*pos(-Math.min(x,y)-b)/100;return [{'Coupon':n*c/100,'Worst name':-loss,'Issuer shortfall':(n*(1+c/100)-loss)*(r/100-1)},'The weaker return is '+Math.min(x,y)+'%. Loss beyond the buffer is '+money(loss)+' before the coupon.'];});
 add('inflation_be','Inflation breakeven',rates,'inflation_swap','Relative carry',yieldRate('Nominal yield',4),pc('Real yield',1.5,-3,8,.1),
 [face,field('Inflation (%)',3,-5,15),field('Index lag (bp)',-12,-200,200),field('Seasonality (bp)',5,-150,150)],[[4,1],[4,2],[6,1]],
 'Compare one year of inflation-linked carry with nominal carry. Their yield difference is the simple inflation hurdle.',
 'Explore whether inflation credited to an indexed position covers the nominal yield forgone.',
 'Breakeven can contain liquidity and risk premiums. Index publication lags matter. This simple spread omits compounding and principal floors.',
 'A higher nominal yield raises the hurdle. A higher real yield lowers it. The zero line uses credited inflation after both timing adjustments.',
 'One-year linear approximation on equal initial par. Credited inflation adds the lag and seasonal adjustments once in basis points. No duration revaluation or default.',
 (x,y,[n,i,l,s])=>[{'Real less nominal':n*(y-x)/100,'Inflation':n*i/100,'Index lag':n*l/1e4,'Seasonality':n*s/1e4},'The simple breakeven is '+(x-y).toFixed(2)+'%. Credited inflation is '+(i+(l+s)/100).toFixed(2)+'%.']);
 add('inflation_curve','Inflation curve spread',rates,'inflation_swap', 'Curve P&L',bp('Two-year shift',15),bp('Ten-year shift',30),
 [dv('Near'),dv('Far'),field('Near lag (bp)',-5,-100,100),field('Far seasonal (bp)',2,-100,100),cost],[[30,30],[10,50],[50,10]],
 'Receive inflation on the longer swap and pay inflation on the shorter one. Compare how the market prices different horizons.',
 'Distinguish a parallel inflation repricing from a change concentrated in one tenor.',
 'Lag and seasonal assumptions can imitate a curve shift. This first-order approximation excludes discounting changes and convexity.',
 'Equal sensitivities cancel a parallel shift before timing adjustments. Move just the later rate to see its independent contribution.',
 'Two- and ten-year inflation swaps. Fixed dollar value per basis point of breakeven change. Add the near publication lag and far seasonal adjustment as distinct shocks.',
 (x,y,[a,b,l,s,c])=>[{'Short near':-x*a,'Long far':y*b,'Lag':-l*a,'Seasonal':s*b,'Fees':-c},'Timing adjustments alone contribute '+money(s*b-l*a)+'. Compare that amount with the curve result.']);
 add('mortgage_roll','Mortgage dollar roll',rates,'com_calendar_spread','Roll advantage',axis('Price drop','pts',.5,-1,2,.025),pc('Pool paydown',3,0,30),
 [face,field('Coupon (%)',5,0,15),field('Reinvestment (%)',4,0,15),field('Delivery cost (bp)',8,0,200),cost],[[.25,0],[.5,10],[1,20]],
 'Sell a mortgage pool now and buy similar collateral for later delivery. Compare that roll with retaining the original pool.',
 'Estimate whether the price concession and interest on sale proceeds cover the cash flows and pool quality given up.',
 'A different pool may prepay faster. Delivery quality, settlement failure and payment delays can overturn the modeled advantage.',
 'The price drop helps only on the principal still outstanding. A faster paydown reduces the amount rolled and changes coupon income.',
 'One 30-day month, near sale at par. Paydown occurs halfway through the month. Reserve paydown cash at par and buy the remaining principal at par less the drop. Compare coupon and reinvestment on average outstanding principal using 30/360. Delivery cost applies to remaining principal.',
 (x,y,[n,c,r,d,f])=>{const remain=n*(1-y/100),avg=(remain+n)/2;return [{'Price drop':remain*x/100,'Interest':avg*r/1200,'Coupon forgone':-avg*c/1200,'Delivery quality':-remain*d/1e4,'Fees':-f},'Remaining principal is '+money(remain)+'. Only this balance receives the delivery price advantage.'];});
 add('mortgage_convexity','Mortgage convexity hedge',rates,'swaption_straddle','Hedged P&L',bp('Rate move',75),pc('Paydown',8,0,60),
 [dv('Opening exposure',100),field('Curvature ($/bp²)',.15,0,1),field('Payer strike gap (bp)',25,0,150),dv('Payer',70),field('Premium ($)',900,0,20000)],[[100,3],[100,40],[-100,40]],
 'Combine a mortgage exposure with a payer swaption that pays when rates rise past its strike. Prepayment reduces the mortgage balance at risk.',
 'See how faster principal repayment changes the size of a hedge needed against rising rates.',
 'Mortgage cash flows depend on borrower behavior. The simple negative curvature term can misstate losses in a large move. The premium is lost if the payer expires unused.',
 'The bend at the strike shows where the payer begins to help. At higher paydown the same option covers a larger share of the remaining exposure.',
 'One 90-day horizon. Apply assumed paydown before the shock. Multiply the linear duration and negative quadratic term by remaining share. Cash-settle a payer on the same rate shock. Curvature coefficient includes the half factor.',
 (x,y,[d,g,k,m,p])=>[{'Duration':-d*x*(1-y/100),'Curvature':-g*x*x*(1-y/100),'Payer':m*pos(x-k),'Premium':-p},'The payer contributes '+money(m*pos(x-k)-p)+' after premium. Its fixed size can overshoot a smaller mortgage balance.']);
 add('cds_constituents','CDS index versus constituents',credit,'cds_index','Basis P&L',bp('Index widening',40),bp('Names widening',30),
 [dv('Index',100),dv('Names',100),field('Defaulted weight (%)',10,0,100),recovery,field('Auction recovery (%)',40,0,100),cost],[[25,25],[50,10],[10,50]],
 'Buy protection on a credit index and sell matched protection on the individual issuers. Compare price changes after one issuer defaults.',
 'Examine how a difference between index and single-name spreads survives a credit event.',
 'Auction terms, restructuring clauses, seniority and timing can leave different losses. A real index may roll or change composition.',
 'Only the surviving portion responds to spread moves. Change default weight to see those slopes shrink and settlement differences take over.',
 'Same $100,000 senior notional on both legs. Defaulted weight is a single constituent share. Index uses the auction recovery and sold names use the separate recovery. Apply fixed spread sensitivities to survivors only. Net premium carry set to zero.',
 (x,y,[i,s,w,r,a,c])=>[{'Index survivors':x*i*(1-w/100),'Sold names':-y*s*(1-w/100),'Index default':10*w*(100-a),'Name default':-10*w*(100-r),'Fees':-c},'Default settlements differ by '+money(10*w*(r-a))+'. The remaining '+(100-w)+'% of the book still has spread risk.']);
 add('tranche_hedge','Tranche delta hedge',credit,'cds_tranche','Hedged P&L',pc('Defaulted pool',12,0,50),pc('Joint shock',20,0,100),
 [face,recovery,field('Index hedge (%)',50,0,150),field('Premium received ($)',500,0,15000)],[[5,0],[15,0],[15,80]],
 'Sell protection on a slice of portfolio losses and buy broad index protection. A fixed hedge cannot follow the changing loss rate inside the slice.',
 'Stress a single group of defaults followed by a cluster among surviving names. Compare index recovery with the tranche loss.',
 'The joint shock is an assumed conditional share of surviving names that also default. It describes clustering. No correlation has been estimated from market data. Actual hedge ratios and recoveries can change.',
 'Loss reaches the tranche after the first 3% of pool losses and stops increasing at 10%. The index hedge continues paying beyond that point.',
 'Equal senior recoveries, one settlement date. Pool default fraction equals first wave plus conditional defaults among survivors. Sell the 3% to 10% slice of pool face and buy index protection on the selected fraction of pool face. Premium is net of hedge cost.',
 (x,y,[n,r,h,p])=>{const loss=Number(((x+(100-x)*y/100)*(1-r/100)).toFixed(12));return [{'Net premium':p,'Tranche payment':-n*cap(loss-3,7)/100,'Index protection':n*h*loss/10000},'Pool loss is '+loss.toFixed(2)+'%. '+(loss<=3?'The tranche is untouched.':loss>=10?'The tranche is exhausted.':'The tranche is absorbing losses.')];});
}
